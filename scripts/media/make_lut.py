"""Exact colour regrade of the Tokenfloor films into the Spruce & Saffron palette, as a level-16 Hald CLUT
(every one of the 256^3 sRGB colours mapped, no interpolation).

Each material is a set of sampled face colours (lit -> shaded). A face maps to the target base colour
plus its own lightness offset, with its hue rotated and chroma rescaled. Pixels between a face and the
paper (anti-aliasing, soft shadow) or between a face and ink (outlines) move along the same segment, so
edges don't keep a fringe of the old colour. Ink, paper, grey text and shadows are left alone.

usage: python make_lut.py out.png [--stone]   (Hald level 16, 4096x4096)
"""
import sys
import numpy as np
from PIL import Image


def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
MI = np.linalg.inv(M)
WP = np.array([0.95047, 1.0, 1.08883])


def rgb_to_lab(rgb):
    xyz = srgb_to_lin(rgb) @ M.T / WP
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def lab_to_rgb(lab):
    fy = (lab[..., 0] + 16) / 116
    f = np.stack([fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200], -1)
    xyz = np.where(f**3 > 0.008856, f**3, (f - 16 / 116) / 7.787) * WP
    return lin_to_srgb(xyz @ MI.T)


def hexc(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255.0


PAPER = rgb_to_lab(hexc("#fafaf7"))
INK = rgb_to_lab(hexc("#1a1814"))

# name: (source base, target base, faces, L tolerance, a/b tolerance, min t from paper, min t from ink)
MATERIALS = {
    # the last three teal faces are the coin stack as it turns into the cheaper model
    "teal->emerald": ("#0e756e", "#0e7a56", ["#378d87", "#1d7e77", "#0e756e", "#0f766e", "#3c514f", "#15312d", "#1b322f"], 4, 4, 0.08, 0.35),
    "amber->saffron": ("#d87605", "#f2a93b", ["#d87605", "#ce7204", "#c66b01", "#d97706"], 4, 5, 0.06, 0.5),
    "slate->sky": ("#45536a", "#6cc3e0", ["#637081", "#535f75", "#45536a", "#475569"], 4, 2.5, 0.3, 0.85),
}
# Stone is nearly neutral: by colour alone it can't be told from warm grey text edges and coin shadows.
# So it lives in its own table, applied only inside the boxes where stone objects actually appear.
if "--stone" in sys.argv:
    MATERIALS = {"stone->lavender": ("#a7a19c", "#a99bf5", ["#a7a19c", "#a09a95", "#99938e", "#a8a29e", "#989390", "#837e7b"], 4, 1.8, 0.72, 0.6)}
    TT_MAX = 1.0  # no extrapolation past the faces: lighter warm greys (coin shadow rings) stay grey
else:
    TT_MAX = 1.12


def face_target(f, s, t):
    """Move face f (Lab) the way base s moves to t: keep f's offset from s in L, rotate hue, rescale chroma."""
    cs, ct = np.hypot(*s[1:]), np.hypot(*t[1:])
    hs, ht = np.arctan2(s[2], s[1]), np.arctan2(t[2], t[1])
    cf, hf = np.hypot(*f[1:]), np.arctan2(f[2], f[1])
    c = cf * ct / max(cs, 1e-6)
    h = hf + (ht - hs) if cs > 8 else ht  # stone has almost no chroma: just take the target hue
    return np.array([t[0] + (f[0] - s[0]), c * np.cos(h), c * np.sin(h)])


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def regrade(lab):
    out = lab.copy()
    for src, tgt, faces, tol_l, tol_ab, lo_paper, lo_ink in MATERIALS.values():
        s, t = rgb_to_lab(hexc(src)), rgb_to_lab(hexc(tgt))
        num = np.zeros_like(lab)
        den = np.zeros(len(lab))
        wmax = np.zeros(len(lab))
        for fh in faces:
            f = rgb_to_lab(hexc(fh))
            g = face_target(f, s, t)
            for end, lo in ((PAPER, lo_paper), (INK, lo_ink)):
                seg = f - end
                tt = np.clip(((lab - end) @ seg) / (seg @ seg), 0, TT_MAX)
                q = end + tt[:, None] * seg
                r = lab - q
                d = np.sqrt((r[:, 0] / tol_l) ** 2 + (r[:, 1] ** 2 + r[:, 2] ** 2) / tol_ab**2)
                # flat inside tolerance, gone by 2x; only near the face end of the segment
                w = smooth(2 - d) * smooth((tt - lo) / 0.1)
                delta = (end + tt[:, None] * (g - end)) - q
                num += w[:, None] * delta
                den += w
                wmax = np.maximum(wmax, w)
        out += wmax[:, None] * (num / np.maximum(den, 1e-9)[:, None])
    return out


if __name__ == "__main__":
    n = 256
    idx = np.arange(n**3)
    res = np.empty((n**3, 3), np.uint8)
    step = 1 << 20
    for i in range(0, n**3, step):
        j = idx[i : i + step]
        rgb = np.stack([j % n, (j // n) % n, j // (n * n)], -1) / 255.0  # Hald order: R fastest
        res[i : i + step] = np.round(np.clip(lab_to_rgb(regrade(rgb_to_lab(rgb))), 0, 1) * 255)
    Image.fromarray(res.reshape(4096, 4096, 3)).save(sys.argv[1])
    for name, (src, tgt, faces, *_) in MATERIALS.items():
        rgb = np.array([hexc(h) for h in faces])
        got = np.round(np.clip(lab_to_rgb(regrade(rgb_to_lab(rgb))), 0, 1) * 255).astype(int)
        print(name, [f"{h}->#{r:02x}{g:02x}{b:02x}" for h, (r, g, b) in zip(faces, got)])
