#!/bin/sh
# Regrade the three source films into the site palette and rebuild every file in public/media.
# Run from the repo root: sh scripts/media/build_media.sh <dir with the tokenfloor_*.mp4 sources>
# Needs ffmpeg and uv. Building the two colour tables takes ~5 minutes each; they're cached in $WORK.
set -e
SRC=${1:-..}; D=public/media; WORK=${WORK:-.media-work}; HERE=scripts/media
mkdir -p "$WORK"; export HALD_DIR="$WORK"
U="uv run --with numpy --with pillow python"
[ -f "$WORK/hald_main.png" ] || $U $HERE/make_lut.py "$WORK/hald_main.png" &
[ -f "$WORK/hald_stone.png" ] || $U $HERE/make_lut.py "$WORK/hald_stone.png" --stone &
wait
# Stone is only graded inside the boxes where stone objects appear (x:y:w:h:t0:t1); see make_lut.py.
$U $HERE/grade.py "$SRC/tokenfloor_hero_8s.mp4" "$WORK/m_hero.mp4" 640:412:98:56:4.5:8 &
$U $HERE/grade.py "$SRC/tokenfloor_vertical_22s_9x16.mp4" "$WORK/m_vert.mp4" 398:1392:194:82:7.5:17.5 88:222:34:32:7.5:17.5 &
$U $HERE/grade.py "$SRC/tokenfloor_full_35s_16x9.mp4" "$WORK/m_full.mp4" 964:590:140:110:26.5:35 110:88:36:34:17.5:22.5 340:510:250:180:17.5:23.5 &
wait
X="-c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart -an"
# the story films get a keyframe every 6 frames so scroll-scrubbing can seek cheaply
ffmpeg -v error -y -i "$WORK/m_full.mp4" -vf "scale=1280:-2" $X -crf 26 -g 6 -keyint_min 6 -sc_threshold 0 $D/story-16x9.mp4 &
ffmpeg -v error -y -i "$WORK/m_vert.mp4" -vf "scale=720:-2" $X -crf 26 -g 6 -keyint_min 6 -sc_threshold 0 $D/story-9x16.mp4 &
ffmpeg -v error -y -i "$WORK/m_hero.mp4" $X -crf 25 $D/hero.mp4 &
# lever clips: the scene only, cropped below the burned-in caption
CROP="crop=1520:784:200:208,scale=760:-2"
for spec in "switch 8.8 4.7" "caching 14.0 3.5" "batch 18.6 3.2" "route 22.6 3.4"; do set -- $spec
  ffmpeg -v error -y -ss $2 -t $3 -i "$WORK/m_full.mp4" -vf "$CROP" $X -crf 27 $D/lever-$1.mp4
  ffmpeg -v error -y -ss $(python -c "print($2+$3-0.3)") -i "$WORK/m_full.mp4" -frames:v 1 -vf "$CROP" -q:v 4 $D/lever-$1.jpg
done
i=0; for t in 2.5 6 11.5 15.5 19.5 24 29 33.5; do
  ffmpeg -v error -y -ss $t -i "$WORK/m_full.mp4" -frames:v 1 -vf "scale=960:-2" -q:v 4 $D/story-$i.jpg; i=$((i+1))
done
# hero poster: the finished chart, not the fade-out at the loop point
ffmpeg -v error -y -ss 7 -i "$WORK/m_hero.mp4" -frames:v 1 -q:v 3 $D/hero-poster.jpg
ffmpeg -v error -y -ss 29 -i "$WORK/m_full.mp4" -frames:v 1 -vf "scale=1280:-2" -q:v 4 $D/story-16x9-poster.jpg
ffmpeg -v error -y -ss 0.2 -i "$WORK/m_vert.mp4" -frames:v 1 -vf "scale=720:-2" -q:v 4 $D/story-9x16-poster.jpg
wait
