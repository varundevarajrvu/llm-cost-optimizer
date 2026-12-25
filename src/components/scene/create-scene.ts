import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  Data3DTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  CylinderGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * The landing scene: one cloud over a golden hill, and a small train. The cloud's volume is the
 * monthly bill and the train pulls one wagon per level of spend, so choosing a scenario changes
 * the picture by the same numbers the page shows. Colours are authored in display space.
 */

export interface SceneState {
  /** Planned bill as a share of today's, 0–1. The cloud's volume follows it. */
  billShare: number;
  /** Wagons still needed, 0–4. */
  wagons: number;
  /** 0 = main line, 1 = the branch line (another provider). */
  branch: number;
}

export interface SceneHandle {
  set(state: SceneState): void;
  pointer(x: number, y: number): void;
  play(): void;
  pause(): void;
  resize(): void;
  /** Draw one finished frame, for a still. */
  still(): void;
  dispose(): void;
}

const SUN = new Vector3(-0.62, 0.5, 0.6).normalize();
const MAX_WAGONS = 4;

// ── Ground ──────────────────────────────────────────────────────────────────────────────────

/** The same hill in JS and GLSL, so grass, flowers and rails sit on it exactly. */
function hill(x: number, z: number): number {
  const ridge = Math.exp(-((z + 6) ** 2) / 15);
  const rise = 1.05 + 0.75 * Math.exp(-((x - 5) ** 2) / 34) - 0.02 * x;
  const near = 0.5 * Math.exp(-((z - 4.5) ** 2) / 5) * (0.55 + 0.45 * Math.sin(x * 0.42 + 2.2));
  return ridge * rise + near + 0.05 * Math.sin(x * 0.9 + z * 0.7) - 0.02 * Math.max(0, -z - 6) ** 2;
}
const HILL_GLSL = /* glsl */ `
float hill(vec2 p){
  float ridge = exp(-pow(p.y+6.,2.)/15.);
  float rise = 1.05 + .75*exp(-pow(p.x-5.,2.)/34.) - .02*p.x;
  float near = .5*exp(-pow(p.y-4.5,2.)/5.)*(.55+.45*sin(p.x*.42+2.2));
  return ridge*rise + near + .05*sin(p.x*.9+p.y*.7) - .02*pow(max(0.,-p.y-6.),2.);
}`;
const NOISE_GLSL = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }`;
/** Sunlit gold on the far slope, cool blue shade close to the camera. */
const FIELD_GLSL = /* glsl */ `
vec3 field(vec2 p, float lit){
  float n = fbm2(p*vec2(.55,1.1)), fine = fbm2(p*vec2(3.,7.));
  vec3 gold = mix(vec3(.90,.60,.26), vec3(1.,.80,.38), n*.75+fine*.45);
  gold = mix(gold, vec3(.80,.43,.33), smoothstep(.55,.2,lit)*.75);
  vec3 shade = mix(vec3(.10,.19,.36), vec3(.36,.37,.44), fine*.9);
  float s = smoothstep(-1.6,3.4,p.y + (n-.5)*3.2 - p.x*.12);
  return mix(gold, shade, s*.9);
}`;

const trackZ = (x: number) => -3.9 + 0.75 * Math.sin(x * 0.2 + 0.6);
/** The branch leaves the main line right of centre and climbs over the ridge. */
const branchZ = (x: number) => {
  const t = Math.min(1, Math.max(0, (x - 1) / 9));
  return trackZ(x) - 2.6 * t * t * (3 - 2 * t);
};
const RAIL_Y = 0.07;

// ── Helpers ─────────────────────────────────────────────────────────────────────────────────

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paint every vertex of a part, so a whole vehicle is one mesh and one draw call. */
function part(geo: BufferGeometry, hex: string, x: number, y: number, z: number, gloss = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  g.translate(x, y, z);
  const n = g.attributes.position.count;
  const c = new Color(hex);
  const colors = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b, gloss], i * 4);
  g.setAttribute("tint", new BufferAttribute(colors, 4));
  return g;
}

function wheels(xs: number[]) {
  return xs.flatMap((x) =>
    [-0.2, 0.2].map((z) => {
      const w = new CylinderGeometry(0.085, 0.085, 0.05, 20);
      w.rotateX(Math.PI / 2);
      return part(w, "#22344f", x, 0.085, z, 0.3);
    }),
  );
}

function engineGeometry() {
  const boiler = new CylinderGeometry(0.2, 0.2, 0.72, 32);
  boiler.rotateZ(Math.PI / 2);
  const nose = new SphereGeometry(0.2, 24, 16);
  nose.scale(0.35, 1, 1);
  const funnel = new CylinderGeometry(0.075, 0.05, 0.2, 20);
  const dome = new SphereGeometry(0.075, 20, 12);
  return mergeGeometries([
    part(new RoundedBoxGeometry(1.15, 0.1, 0.42, 3, 0.03), "#22344f", 0, 0.17, 0, 0.2),
    part(boiler, "#1d5bb0", 0.17, 0.42, 0, 0.8),
    part(nose, "#f4b83b", 0.53, 0.42, 0, 0.8),
    part(funnel, "#22344f", 0.36, 0.68, 0, 0.4),
    part(dome, "#f4b83b", 0.06, 0.62, 0, 0.8),
    part(new RoundedBoxGeometry(0.42, 0.5, 0.44, 4, 0.05), "#1d5bb0", -0.33, 0.46, 0, 0.6),
    part(new RoundedBoxGeometry(0.52, 0.06, 0.52, 3, 0.03), "#f7f9fc", -0.33, 0.74, 0, 0.5),
    part(new RoundedBoxGeometry(0.2, 0.18, 0.46, 3, 0.03), "#ffe3a0", -0.33, 0.55, 0, 0.9),
    ...wheels([-0.36, -0.02, 0.32]),
  ])!;
}

function wagonGeometry() {
  return mergeGeometries([
    part(new RoundedBoxGeometry(0.92, 0.08, 0.4, 3, 0.03), "#22344f", 0, 0.17, 0, 0.2),
    part(new RoundedBoxGeometry(0.88, 0.3, 0.46, 4, 0.06), "#f3f5fa", 0, 0.36, 0, 0.5),
    part(new RoundedBoxGeometry(0.9, 0.05, 0.48, 3, 0.02), "#1d5bb0", 0, 0.33, 0, 0.5),
    part(new RoundedBoxGeometry(0.2, 0.035, 0.06, 2, 0.015), "#22344f", 0.53, 0.18, 0, 0.1),
    ...wheels([-0.27, 0.27]),
  ])!;
}

const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// ── Scene ───────────────────────────────────────────────────────────────────────────────────

export async function createScene(
  canvas: HTMLCanvasElement,
  opts: {
    context: WebGL2RenderingContext;
    /** Called every frame with where the bottom of the cloud is, in canvas pixels. */
    onCloud?: (x: number, y: number) => void;
  },
): Promise<SceneHandle> {
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, context: opts.context, antialias: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;

  const loader = new TextureLoader();
  const load = async (name: string): Promise<Texture> => {
    const t = await loader.loadAsync(`/scene/${name}.webp`);
    t.anisotropy = 4;
    return t;
  };
  let tex: Texture[];
  try {
    tex = await Promise.all(["blossoms", "blossoms-soft", "tree", "moon"].map(load));
  } catch (e) {
    renderer.dispose();
    throw e;
  }
  const [blossoms, blossomsSoft, treeTex, moonTex] = tex;

  const small = window.innerWidth < 768;
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 80);
  const time = { value: 0 };
  const sun = { value: SUN };
  const rand = mulberry(11);

  // Sky
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      vertexShader: QUAD_VERT,
      fragmentShader: /* glsl */ `varying vec2 vUv; ${NOISE_GLSL}
        void main(){
          float y=vUv.y;
          vec3 c=mix(vec3(.10,.47,.84),vec3(.03,.37,.73),smoothstep(.28,.6,y));
          c=mix(c,vec3(.02,.25,.52),smoothstep(.55,1.,y));
          c+=vec3(.55,.32,.08)*exp(-pow((y-.33)/.10,2.))*.22;
          gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.012,1.);
        }`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // Ground
  const groundGeo = new PlaneGeometry(44, 22, 160, 110);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, 0, -2.5);
  const train = { value: new Vector3(0, 0, 0) }; // head x, tail x, branch
  scene.add(
    new Mesh(
      groundGeo,
      new ShaderMaterial({
        uniforms: { uSun: sun, uTrain: train },
        vertexShader: /* glsl */ `${HILL_GLSL} varying vec3 vP; varying vec3 vN;
          void main(){ vec3 p=position; p.y=hill(p.xz); float e=.08;
            vN=normalize(vec3(hill(p.xz-vec2(e,0))-hill(p.xz+vec2(e,0)),2.*e,hill(p.xz-vec2(0,e))-hill(p.xz+vec2(0,e))));
            vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: /* glsl */ `${NOISE_GLSL}${FIELD_GLSL} varying vec3 vP; varying vec3 vN;
          uniform vec3 uSun; uniform vec3 uTrain;
          float trackZ(float x){ return -3.9+.75*sin(x*.2+.6); }
          void main(){
            float lit=clamp(dot(normalize(vN),uSun)*1.15+.12,0.,1.);
            vec3 c=field(vP.xz,lit)*(.70+.42*lit);
            float t=clamp((vP.x-1.)/9.,0.,1.); float zb=trackZ(vP.x)-2.6*t*t*(3.-2.*t);
            float d=min(abs(vP.z-trackZ(vP.x)),abs(vP.z-zb));
            c=mix(c,vec3(.62,.45,.36),smoothstep(.42,.18,d)*.65);
            float z0=mix(trackZ(vP.x),zb,uTrain.z);
            float along=smoothstep(uTrain.y-.35,uTrain.y+.1,vP.x)*smoothstep(uTrain.x+.45,uTrain.x,vP.x);
            c=mix(c,vec3(.24,.17,.25),along*smoothstep(.55,.1,abs(vP.z-z0+.12))*.72);
            gl_FragColor=vec4(c,1.);
          }`,
      }),
    ),
  );

  // Rails and sleepers
  const solid = new ShaderMaterial({
    uniforms: { uSun: sun },
    vertexShader: /* glsl */ `attribute vec4 tint; varying vec4 vT; varying vec3 vN; varying vec3 vV;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vT=tint; vN=normalize(mat3(modelMatrix)*normal);
        vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `varying vec4 vT; varying vec3 vN; varying vec3 vV; uniform vec3 uSun;
      void main(){ vec3 n=normalize(vN);
        float d=max(0.,dot(n,uSun)*.85+.15);
        vec3 c=vT.rgb*(vec3(.34,.42,.58)*(.65+.35*n.y)+vec3(1.02,.88,.66)*d);
        c+=vec3(.55,.36,.14)*vT.rgb*max(0.,-n.y)*.5;
        c+=vT.a*vec3(1.,.93,.78)*pow(max(0.,dot(n,normalize(uSun+vV))),48.)*.7;
        c+=vT.a*vec3(.2,.38,.62)*pow(1.-max(0.,dot(n,vV)),4.)*.6;
        gl_FragColor=vec4(c,1.); }`,
  });
  const trackParts: BufferGeometry[] = [];
  for (const line of [trackZ, branchZ]) {
    const from = line === trackZ ? -15 : 1.2;
    for (const side of [-0.17, 0.17]) {
      const pts: Vector3[] = [];
      for (let x = from; x <= 15; x += 0.5)
        pts.push(new Vector3(x, hill(x, line(x)) + RAIL_Y, line(x) + side));
      trackParts.push(
        part(
          new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 3, 0.018, 5),
          "#8fa3bd",
          0,
          0,
          0,
          1,
        ),
      );
    }
    for (let x = from; x <= 15; x += 0.36)
      trackParts.push(
        part(
          new RoundedBoxGeometry(0.12, 0.05, 0.56, 1, 0.01),
          "#7a4c3c",
          x,
          hill(x, line(x)) + 0.02,
          line(x),
        ),
      );
  }
  scene.add(new Mesh(mergeGeometries(trackParts)!, solid));

  // Train
  const cars: { group: Group; scale: number }[] = [];
  const engine = new Group();
  engine.add(new Mesh(engineGeometry(), solid));
  scene.add(engine);
  cars.push({ group: engine, scale: 1 });
  const wagonGeo = wagonGeometry();

  // Flowers: real heads on camera-facing cards, coloured by their own light and shade.
  const TINTS = ["#ffc04a", "#ff9a3d", "#fff6e6", "#2f6fd0", "#f7c4a6", "#e4573c"];
  const flowerMaterial = (map: Texture, soft: boolean) =>
    new ShaderMaterial({
      transparent: soft,
      depthWrite: !soft,
      side: DoubleSide,
      uniforms: { uMap: { value: map }, uTime: time },
      vertexShader: /* glsl */ `attribute vec3 at; attribute vec4 look; attribute vec4 paint; uniform float uTime;
        varying vec2 vUv; varying vec4 vPaint; varying float vShade;
        void main(){ float a=look.y; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*look.x;
          vec4 w=modelMatrix*vec4(at,1.);
          w.x+=sin(uTime*.9+at.x*1.7+at.z)*.02*step(.5,look.w);
          vec4 v=viewMatrix*w; v.xy+=q*vec2(1.,.86);
          vUv=vec2((uv.x+mod(look.z,4.))/4.,(uv.y+floor(look.z/4.))/2.);
          vPaint=paint; vShade=.72+.28*(position.y+.5); gl_Position=projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vPaint; varying float vShade;
        void main(){ vec4 t=texture2D(uMap,vUv); ${soft ? "if(t.a<.01) discard;" : "if(t.a<.42) discard;"}
          vec3 b=t.rgb/max(t.a,.001); ${soft ? "" : "b=t.rgb;"}
          float l=dot(b,vec3(.35,.5,.15));
          vec3 c=mix(b,vPaint.rgb*(.25+l*1.35),vPaint.a);
          gl_FragColor=vec4(c*vShade,${soft ? "t.a*.92" : "1."}); }`,
    });
  interface Flower {
    at: [number, number, number];
    size: number;
    tint: number;
    sway: number;
    dim: number;
  }
  const flowerMesh = (list: Flower[], map: Texture, soft: boolean) => {
    const g = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    const at = new Float32Array(list.length * 3);
    const look = new Float32Array(list.length * 4);
    const paint = new Float32Array(list.length * 4);
    list.forEach((f, i) => {
      at.set(f.at, i * 3);
      look.set([f.size, rand() * 6.28, Math.floor(rand() * 8), f.sway], i * 4);
      const c = new Color(TINTS[f.tint]);
      paint.set([c.r * f.dim, c.g * f.dim, c.b * f.dim, 0.82], i * 4);
    });
    g.setAttribute("at", new InstancedBufferAttribute(at, 3));
    g.setAttribute("look", new InstancedBufferAttribute(look, 4));
    g.setAttribute("paint", new InstancedBufferAttribute(paint, 4));
    g.instanceCount = list.length;
    const m = new Mesh(g, flowerMaterial(map, soft));
    m.frustumCulled = false;
    return m;
  };

  for (let i = 0; i < MAX_WAGONS; i++) {
    const group = new Group();
    group.add(new Mesh(wagonGeo, solid));
    const cargo: Flower[] = Array.from({ length: 26 }, () => {
      const x = (rand() - 0.5) * 0.74;
      const z = (rand() - 0.5) * 0.36;
      return {
        at: [x, 0.55 + 0.2 * (1 - (x / 0.42) ** 2) * rand(), z],
        size: 0.2 + rand() * 0.1,
        tint: [0, 1, 0, 2][Math.floor(rand() * 4)],
        sway: 0,
        dim: 1.05,
      };
    });
    group.add(flowerMesh(cargo, blossoms, false));
    scene.add(group);
    cars.push({ group, scale: 1 });
  }

  const flowers: Flower[] = [];
  const wanted = small ? 900 : 2200;
  for (let tries = 0; flowers.length < wanted && tries < wanted * 12; tries++) {
    const z = 6.4 - rand() ** 0.8 * 12.5;
    const x = (rand() - 0.5) * (9 + (7 - z) * 1.5);
    // Grow in drifts, and never on the line.
    const drift = Math.sin(x * 0.8 + z * 0.5) + Math.sin(x * 0.31 - z * 0.9 + 1.4) + rand() * 1.4;
    if (drift < 0.55 || Math.abs(z - trackZ(x)) < 0.55 || Math.abs(z - branchZ(x)) < 0.5) continue;
    const near = z > 2.4;
    const r = rand();
    const tint = near
      ? r < 0.42
        ? 3
        : r < 0.62
          ? 2
          : r < 0.82
            ? 0
            : r < 0.93
              ? 4
              : 5
      : r < 0.55
        ? 0
        : r < 0.8
          ? 1
          : r < 0.92
            ? 2
            : r < 0.97
              ? 4
              : 3;
    const size = 0.09 + rand() * (near ? 0.2 : 0.09);
    flowers.push({
      at: [x, hill(x, z) + 0.1 + rand() * (near ? 0.24 : 0.12), z],
      size,
      tint,
      sway: 1,
      dim: near ? 0.86 : 1,
    });
  }
  scene.add(flowerMesh(flowers, blossoms, false));

  // A few very close ones, out of focus.
  const close: Flower[] = Array.from({ length: small ? 12 : 26 }, () => {
    const x = (rand() - 0.5) * 7.5;
    return {
      at: [x, 0.52 + rand() * 0.3, 7.3 + rand() * 0.5],
      size: 0.24 + rand() * 0.24,
      tint: [3, 3, 2, 0, 1][Math.floor(rand() * 5)],
      sway: 1,
      dim: 0.85,
    };
  });
  close.sort((a, b) => a.at[2] - b.at[2]);
  const closeMesh = flowerMesh(close, blossomsSoft, true);
  closeMesh.renderOrder = 20;
  scene.add(closeMesh);

  // Grass
  const blades = small ? 20_000 : 64_000;
  const grass = new InstancedBufferGeometry();
  grass.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0]), 3),
  );
  const root = new Float32Array(blades * 4);
  for (let i = 0; i < blades;) {
    const z = 6.9 - rand() ** 0.75 * 14.5;
    const x = (rand() - 0.5) * (7 + (7 - z) * 1.75);
    if (Math.abs(z - trackZ(x)) < 0.36 || Math.abs(z - branchZ(x)) < 0.34) continue;
    root.set([x, hill(x, z), z, rand()], i * 4);
    i++;
  }
  grass.setAttribute("root", new InstancedBufferAttribute(root, 4));
  grass.instanceCount = blades;
  const grassMesh = new Mesh(
    grass,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { uTime: time },
      vertexShader: /* glsl */ `${NOISE_GLSL}${FIELD_GLSL} attribute vec4 root; uniform float uTime; varying vec3 vC;
        void main(){ float r=root.w; float h=.10+.20*r*r+.05*noise(root.xz*1.3);
          float gust=noise(root.xz*.45+vec2(uTime*.35,0.));
          vec3 p=root.xyz; float side=fract(r*7.31)-.5; float bend=position.y*(side*1.5+gust*.35)*h;
          p.x+=position.x*(.010+.009*r)*(1.+max(0.,-root.z)*.10)+bend; p.y+=position.y*h; 
          vC=field(root.xz,.8)*mix(.70,1.10+.14*gust,position.y)*(.92+.16*fract(r*17.));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }`,
    }),
  );
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  // Tree and daytime moon
  const card = (map: Texture, w: number, h: number, frag: string) =>
    new Mesh(
      new PlaneGeometry(w, h),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: map } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main(){ vec4 t=texture2D(uMap,vUv); ${frag} }`,
      }),
    );
  const img = treeTex.image as { width: number; height: number };
  const treeH = 2.7;
  const tree = card(
    treeTex,
    (treeH * img.width) / img.height,
    treeH,
    "if(t.a<.02) discard; gl_FragColor=vec4(t.rgb*vec3(1.08,1.,.95),t.a);",
  );
  scene.add(tree);
  const moon = card(
    moonTex,
    1.5,
    1.5,
    "float d=length(vUv-.5); if(d>.5) discard; float l=dot(t.rgb,vec3(.33)); gl_FragColor=vec4(mix(vec3(.35,.6,.9),vec3(1.,.98,.93),l),smoothstep(.5,.47,d)*(.10+l*.8));",
  );
  moon.renderOrder = -5;
  scene.add(moon);

  // ── Cloud: marched at low resolution every other frame, then drawn on a card ───────────────
  const N = 32;
  const data = new Uint8Array(N ** 3);
  for (let i = 0; i < data.length; i++) data[i] = rand() * 255;
  const noise3 = new Data3DTexture(data, N, N, N);
  noise3.format = RedFormat;
  noise3.minFilter = noise3.magFilter = LinearFilter;
  noise3.wrapS = noise3.wrapT = noise3.wrapR = RepeatWrapping;
  noise3.unpackAlignment = 1;
  noise3.needsUpdate = true;
  const cloudRT = new WebGLRenderTarget(small ? 330 : 528, small ? 220 : 352, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const cloudSize = { value: 1 };
  const cloudMat = new ShaderMaterial({
    depthTest: false,
    uniforms: { uNoise: { value: noise3 }, uTime: time, uSize: cloudSize, uSun: sun },
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `precision highp sampler3D; varying vec2 vUv;
      uniform sampler3D uNoise; uniform float uTime; uniform float uSize; uniform vec3 uSun;
      float n3(vec3 p){ return texture(uNoise,p/32.).r; }
      float fbm(vec3 p){ return n3(p)*.44+n3(p*2.2+7.)*.27+n3(p*4.7+3.)*.17+n3(p*9.7)*.12; }
      float puff(vec3 p,vec3 c,float r){ return length(p-c)-r; }
      float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      float shape(vec3 p){
        float d=puff(p,vec3(-.1,.02,0.),.56);
        d=smin(d,puff(p,vec3(.52,-.10,.05),.42),.16);
        d=smin(d,puff(p,vec3(-.68,-.14,.02),.38),.16);
        d=smin(d,puff(p,vec3(.16,.36,-.04),.38),.14);
        d=smin(d,puff(p,vec3(-.38,.22,.06),.33),.14);
        d=smin(d,puff(p,vec3(1.0,-.24,0.),.25),.16);
        d=smin(d,puff(p,vec3(-1.08,-.26,0.),.22),.16);
        return max(d,-(p.y+.46+.05*sin(p.x*5.)));
      }
      float dens(vec3 p){ vec3 q=p/uSize; float d=shape(q);
        if(d>.34) return 0.;
        float f=fbm(q*4.4+vec3(uTime*.10,-uTime*.03,uTime*.05));
        return clamp((-d+(f-.5)*.60)*11.,0.,1.); }
      void main(){
        vec2 uv=(vUv*2.-1.)*vec2(1.5,1.); vec3 ro=vec3(uv,1.15), rd=vec3(0.,0.,-1.);
        float T=1.; vec3 col=vec3(0.); const int S=48; float st=2.1/float(S);
        ro.z-=st*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);
        for(int i=0;i<S;i++){ vec3 p=ro+rd*st*float(i); float a=dens(p);
          if(a>.01){
            float s=dens(p+uSun*.10*uSize)*.6+dens(p+uSun*.24*uSize)*.8+dens(p+uSun*.46*uSize);
            float l=exp(-s*1.5);
            float up=clamp(p.y/uSize*.75+.55,0.,1.);
            vec3 amb=mix(vec3(.36,.49,.76),vec3(.62,.76,.95),up);
            vec3 c=mix(amb,vec3(.99,.965,.925),l);
            c+=vec3(.16,.09,.02)*(1.-up)*.9;
            float k=1.-exp(-a*st*22.); col+=T*k*c; T*=1.-k; if(T<.02) break; } }
        gl_FragColor=vec4(col,1.-T);
      }`,
  });
  const cloudScene = new Scene();
  const cloudQuad = new Mesh(new PlaneGeometry(2, 2), cloudMat);
  cloudQuad.frustumCulled = false;
  cloudScene.add(cloudQuad);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const cloud = new Mesh(
    new PlaneGeometry(4.8, 3.2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      uniforms: {
        uMap: { value: cloudRT.texture },
        uPx: { value: new Vector2(1 / cloudRT.width, 1 / cloudRT.height) },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      // A small blur hides the marching noise.
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx;
        void main(){ vec4 c=texture2D(uMap,vUv)*.28;
          c+=(texture2D(uMap,vUv+uPx*vec2(1.2,.4))+texture2D(uMap,vUv+uPx*vec2(-1.2,-.4))+texture2D(uMap,vUv+uPx*vec2(-.4,1.2))+texture2D(uMap,vUv+uPx*vec2(.4,-1.2)))*.18;
          gl_FragColor=c; }`,
      blending: 5, // CustomBlending: the target holds premultiplied colour
      blendSrc: 201,
      blendDst: 205,
    }),
  );
  cloud.renderOrder = -2;
  scene.add(cloud);

  // ── Lens: soft foreground, a little bloom, grain and vignette ────────────────────────────
  const frameRT = new WebGLRenderTarget(4, 4, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    samples: small ? 2 : 4,
  });
  const lensRes = new Vector2(1, 1);
  const lens = new ShaderMaterial({
    depthTest: false,
    uniforms: { uMap: { value: frameRT.texture }, uRes: { value: lensRes }, uTime: time },
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uRes; uniform float uTime; ${NOISE_GLSL}
      void main(){
        float near=smoothstep(.17,.0,vUv.y);
        float r=near*near*.009*uRes.y; vec2 px=1./uRes;
        float lod=log2(max(1.,r*.55));
        vec3 c=vec3(0.); float w=0.;
        for(int i=0;i<14;i++){ float a=float(i)*2.39996; float d=sqrt((float(i)+.5)/14.);
          vec3 t=textureLod(uMap,vUv+vec2(cos(a),sin(a))*d*r*px,lod).rgb;
          float k=1.+3.*smoothstep(.6,1.,dot(t,vec3(.33))); c+=t*k; w+=k; }
        c/=w;
        vec3 glow=textureLod(uMap,vUv,4.5).rgb*.5+textureLod(uMap,vUv,6.).rgb*.5;
        c+=max(glow-.6,0.)*.22;
        c=mix(c,c*c*(3.-2.*c),.18);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
        c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.034;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const lensScene = new Scene();
  const lensQuad = new Mesh(new PlaneGeometry(2, 2), lens);
  lensQuad.frustumCulled = false;
  lensScene.add(lensQuad);

  // ── State and loop ────────────────────────────────────────────────────────────────────────
  const volume = (share: number) => Math.max(0.3, Math.cbrt(Math.max(0, share)));
  const target = { size: 1, wagons: MAX_WAGONS, branch: 0 };
  let branch = 0;
  let head = 5.2;
  let look = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let portrait = false;
  let raf = 0;
  let last = 0;
  let frame = 0;
  const tmp = new Vector3();

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(lensRes);
    frameRT.setSize(lensRes.x, lensRes.y);
    camera.aspect = w / h;
    portrait = camera.aspect < 0.95;
    camera.fov = portrait ? 46 : camera.aspect < 1.5 ? 38 : 34;
    camera.updateProjectionMatrix();
    cloud.position.set(
      portrait ? 0.15 : Math.min(3.2, 1.85 * camera.aspect),
      portrait ? 2.75 : 4.2,
      -3,
    );
    cloud.scale.setScalar(portrait ? 0.62 : 1);
    moon.position.set(portrait ? 3.4 : 5.6 * camera.aspect, portrait ? 10.9 : 8.5, -14);
    const tx = portrait ? 3.1 : Math.min(9.4, 4.85 * camera.aspect);
    tree.position.set(tx, hill(tx, -6.4) + treeH / 2 - 0.12, -6.4);
  }

  function place(dt: number) {
    const k = 1 - Math.exp(-dt * 2.6);
    cloudSize.value += (target.size - cloudSize.value) * k;
    branch += (target.branch - branch) * k;
    head += dt * 0.32;
    const end = portrait ? 5.5 : 12;
    if (head > end + 5) head = -end;
    let x = head;
    cars.forEach((c, i) => {
      const want = i === 0 || i <= target.wagons ? 1 : 0;
      c.scale += (want - c.scale) * k;
      c.group.visible = c.scale > 0.02;
      const zAt = (v: number) => trackZ(v) + (branchZ(v) - trackZ(v)) * branch;
      const yAt = (v: number) => hill(v, zAt(v));
      const e = 0.25;
      c.group.position.set(x, yAt(x) + RAIL_Y, zAt(x));
      c.group.rotation.set(
        0,
        -Math.atan2(zAt(x + e) - zAt(x - e), 2 * e),
        Math.atan2(yAt(x + e) - yAt(x - e), 2 * e),
      );
      c.group.scale.setScalar(Math.max(0.001, c.scale) * 1.12);
      const next = cars[i + 1];
      x -= (i === 0 ? 1.24 : 1.14) * 1.02 * (next ? 0.5 * c.scale + 0.5 * next.scale : 1);
    });
    train.value.set(head + 0.6, x + 0.55, branch);
    eased.x += (look.x - eased.x) * k;
    eased.y += (look.y - eased.y) * k;
    const drift = Math.sin(time.value * 0.12) * 0.12;
    camera.position.set(eased.x * 0.55 + drift, 2.0 - eased.y * 0.18, 10.2);
    camera.lookAt(eased.x * 0.12, portrait ? 3.05 : 2.75, -2);
    cloud.quaternion.copy(camera.quaternion);
    tree.rotation.y = camera.rotation.y;
    moon.quaternion.copy(camera.quaternion);
  }

  function draw(everyCloud: boolean) {
    if (everyCloud || frame % 2 === 0) {
      renderer.setRenderTarget(cloudRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(cloudScene, flat);
      renderer.setRenderTarget(null);
    }
    renderer.setRenderTarget(frameRT);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(lensScene, flat);
    frame += 1;
    if (opts.onCloud) {
      tmp
        .set(0, -0.62 * cloudSize.value * 1.6 * cloud.scale.y, 0)
        .applyQuaternion(cloud.quaternion)
        .add(cloud.position)
        .project(camera);
      opts.onCloud(((tmp.x + 1) / 2) * canvas.clientWidth, ((1 - tmp.y) / 2) * canvas.clientHeight);
    }
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time.value += dt;
    place(dt);
    draw(false);
  }

  function still() {
    cloudSize.value = target.size;
    cars.forEach((c, i) => (c.scale = i === 0 || i <= target.wagons ? 1 : 0));
    branch = target.branch;
    place(0);
    draw(true);
  }

  resize();
  if (portrait) head = 2;
  place(0);

  return {
    set(s) {
      target.size = volume(s.billShare);
      target.wagons = s.wagons;
      target.branch = s.branch;
    },
    pointer(x, y) {
      look = { x, y };
    },
    play() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    resize() {
      resize();
      if (!raf) still();
    },
    still,
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as ShaderMaterial).dispose();
        }
      });
      cloudQuad.geometry.dispose();
      cloudMat.dispose();
      cloudRT.dispose();
      frameRT.dispose();
      lens.dispose();
      lensQuad.geometry.dispose();
      noise3.dispose();
      tex.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
