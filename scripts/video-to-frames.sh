#!/usr/bin/env bash
# Turn an AI generated story video into scroll frames for FrameScrub.
# Usage: scripts/video-to-frames.sh path/to/story.mp4 [fps=24] [width=1600]
# Then set storyVideo in src/data/profile.ts to { path: "/story/frame_", count: <N>, ext: "webp" }.
set -euo pipefail
IN="$1"; FPS="${2:-24}"; W="${3:-1600}"
OUT="$(dirname "$0")/../public/story"
mkdir -p "$OUT" && rm -f "$OUT"/frame_*.webp
ffmpeg -v error -i "$IN" -vf "fps=${FPS},scale=${W}:-2" -c:v libwebp -quality 72 "$OUT/frame_%04d.webp"
echo "frames: $(ls "$OUT"/frame_*.webp | wc -l | tr -d ' ')  size: $(du -sh "$OUT" | cut -f1)"
