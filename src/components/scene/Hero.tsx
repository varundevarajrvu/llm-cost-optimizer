"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SceneHandle, SceneState } from "./create-scene";

export interface HeroScenario {
  id: string;
  label: string;
  monthly: string;
  note: string;
  scene: SceneState;
}

/**
 * The landing hero. A still image paints first; the live scene fades in over it once the page is
 * idle, and only where it can run smoothly. Words and numbers are always real text on top.
 */
export function Hero({ scenarios, title }: { scenarios: HeroScenario[]; title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLElement>(null);
  const tag = useRef<HTMLParagraphElement>(null);
  const handle = useRef<SceneHandle | null>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const s = scenarios[active];

  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get("scene") === "force";
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if ((calm || saver) && !force) return;
    let cancelled = false;
    const start = async () => {
      if (cancelled || !canvas.current) return;
      // Ask first, so three.js is only downloaded where it can run. Software rendering would
      // stutter; those visitors keep the still image.
      const context = canvas.current.getContext("webgl2", {
        antialias: false,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: !force,
      });
      if (!context) return;
      try {
        const { createScene } = await import("./create-scene");
        const h = await createScene(canvas.current, {
          context,
          onCloud: (x, y) => {
            if (tag.current)
              tag.current.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
          },
        });
        if (cancelled) return h.dispose();
        handle.current = h;
        h.set(scenarios[activeRef.current].scene);
        h.still();
        setLive(true);
      } catch {
        // Something in the scene failed to load: the still stays.
      }
    };
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
    idle(() => void start());
    return () => {
      cancelled = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [scenarios]);

  // Run only while it's on screen, the tab is open and nobody pressed pause.
  useEffect(() => {
    const el = box.current;
    if (!live || !el) return;
    let seen = true;
    const update = () => {
      const h = handle.current;
      if (seen && !document.hidden && !paused) h?.play();
      else h?.pause();
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      update();
    });
    const ro = new ResizeObserver(() => handle.current?.resize());
    io.observe(el);
    ro.observe(el);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [live, paused]);

  function choose(i: number) {
    setActive(i);
    activeRef.current = i;
    handle.current?.set(scenarios[i].scene);
    if (paused) handle.current?.still();
  }

  return (
    <section
      ref={box}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        handle.current?.pointer(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          ((e.clientY - r.top) / r.height) * 2 - 1,
        );
      }}
      className="on-sky relative isolate flex h-[max(880px,min(100svh,940px))] sm:h-[max(680px,min(100svh,940px))] flex-col overflow-hidden bg-[#075aaa] text-white"
    >
      <picture>
        <source media="(max-width: 767px)" srcSet="/scene/poster-mobile.webp" />
        <img
          src="/scene/poster.webp"
          alt=""
          fetchPriority="high"
          className="absolute inset-0 -z-20 size-full object-cover object-[70%_100%]"
        />
      </picture>
      <canvas
        ref={canvas}
        aria-hidden
        className={`absolute inset-0 -z-10 size-full transition-opacity duration-700 ${live ? "opacity-100" : "opacity-0"}`}
      />

      {live && (
        <p
          ref={tag}
          aria-hidden
          className="num pointer-events-none absolute left-0 top-0 hidden whitespace-nowrap text-center leading-tight sm:block"
        >
          <span className="font-display block text-2xl sm:text-4xl">{s.monthly}</span>
          <span className="text-sm text-white/85">a month</span>
        </p>
      )}

      <div className="page pt-24 sm:pt-32 lg:pt-36">
        <h1 className="font-display max-w-[11ch] text-[44px] leading-[1.02] sm:text-6xl lg:text-7xl">
          {title}
        </h1>
        <p className="mt-5 max-w-[42ch] text-lg text-white/90">
          See where your LLM bill goes, what would lower it, and how to check that quality holds.
          Free, with no login.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-2 sm:gap-3">
          <Link
            href="/optimize"
            className="lift inline-flex min-h-12 items-center rounded-control bg-gold px-4 font-semibold sm:px-6 text-ink hover:bg-gold-hover"
          >
            Start optimizing
          </Link>
          <Link
            href="/optimize?start=sample"
            // Its own dark background: on short windows the grass, not the sky, is behind it.
            className="lift inline-flex min-h-12 items-center rounded-control bg-[#0b2c5c] px-3 font-medium text-white hover:bg-[#123d7a] sm:px-6"
          >
            See an example plan
          </Link>
        </div>
      </div>

      <div className="page mt-auto pb-4 sm:pb-6">
        <div className="flex flex-col gap-3 rounded-panel bg-[#0b2c5c]/88 p-3 sm:flex-row sm:items-center sm:p-2 sm:pl-5">
          <p className="min-w-0 flex-1 text-[15px]" aria-live="polite">
            <strong className="num font-semibold">{s.monthly} a month.</strong>{" "}
            <span className="text-white/85">{s.note}</span>
          </p>
          <div
            role="group"
            aria-label="Example scenario"
            className="grid grid-cols-2 gap-1 sm:flex"
          >
            {scenarios.map((x, i) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={active === i}
                onClick={() => choose(i)}
                className="min-h-11 rounded-control px-3 text-[15px] font-medium text-white/85 hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-ink"
              >
                {x.label}
              </button>
            ))}
          </div>
          {live && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play the animation" : "Pause the animation"}
              className="absolute right-4 top-20 flex size-11 items-center justify-center rounded-full text-white/85 hover:bg-white/15 sm:static"
            >
              {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
