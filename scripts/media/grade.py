"""grade.py <in> <out> [x:y:w:h:t0:t1 ...] - apply hald_main to every pixel, hald_stone only inside the given boxes/times.
Tables are read from $HALD_DIR (default: current directory)."""
import os, subprocess, sys
import numpy as np
from PIL import Image

src, dst, regions = sys.argv[1], sys.argv[2], [tuple(map(float, r.split(":"))) for r in sys.argv[3:]]
main = np.asarray(Image.open(os.path.join(os.environ.get("HALD_DIR", "."), "hald_main.png")).convert("RGB")).reshape(-1, 3)
stone = np.asarray(Image.open(os.path.join(os.environ.get("HALD_DIR", "."), "hald_stone.png")).convert("RGB")).reshape(-1, 3)
w, h, rate = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
    "stream=width,height,r_frame_rate", "-of", "csv=p=0", src], text=True).strip().split(",")
w, h = int(w), int(h)
num, den = map(int, rate.split("/"))
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", rate,
    "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv420p", dst], stdin=subprocess.PIPE)
size = w * h * 3
i = 0
while True:
    buf = dec.stdout.read(size)
    if len(buf) < size:
        break
    f = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    idx = f[..., 0].astype(np.int32) | (f[..., 1].astype(np.int32) << 8) | (f[..., 2].astype(np.int32) << 16)
    out = main[idx]
    t = i * den / num
    for x, y, rw, rh, t0, t1 in regions:
        if t0 <= t <= t1:
            x, y, rw, rh = int(x), int(y), int(rw), int(rh)
            # the stone table only knows stone; elsewhere in the box keep the main grade
            st = stone[idx[y:y + rh, x:x + rw]]
            moved = (st != f[y:y + rh, x:x + rw]).any(-1)
            out[y:y + rh, x:x + rw][moved] = st[moved]
    enc.stdin.write(out.tobytes())
    i += 1
enc.stdin.close(); enc.wait(); dec.wait()
print(dst, i, "frames")
