#!/usr/bin/env bash
# Assemble the captioned demo video from the raw recordings made by
# scripts/record-demo.mjs and caption cards rendered from the app's /caption
# route. Output: .localnet/video/teexas-demo.mp4
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/.localnet/demo"
OUT="$ROOT/.localnet/video"
SEG="$OUT/segments"
mkdir -p "$SEG"

V="-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30 -an"
SCALE="scale=1440:900:force_original_aspect_ratio=decrease,pad=1440:900:(ow-iw)/2:(oh-ih)/2:color=0x04170f"

card() { # card <n> <seconds> <out>
  ffmpeg -v error -y -loop 1 -t "$2" -i "$OUT/card-$1.png" \
    -vf "$SCALE,fade=in:st=0:d=0.35,fade=out:st=$(echo "$2 - 0.35" | bc):d=0.35" $V "$SEG/$3.mp4"
}
clip() { # clip <src> <from> <to> <speed> <out> [hold-last-seconds]
  local hold="${6:-0}"
  # Trim on the input side so the speed-up compresses the clip instead of extending it.
  ffmpeg -v error -y -ss "$2" -t "$(echo "$3 - $2" | bc)" -i "$SRC/$1.webm" \
    -vf "setpts=PTS/$4,$SCALE,tpad=stop_mode=clone:stop_duration=$hold,fade=in:st=0:d=0.25" $V "$SEG/$5.mp4"
}

card 00 3.0 s01
card 01 3.5 s02
clip landing 0.0 9.6 1 s03
card 02 3.0 s04
clip landing 9.6 13.6 1 s05
card 03 3.0 s06
clip landing 13.6 19.4 1 s07 2.0
card 04 3.0 s08
clip player 0 60 2 s09
card 05 3.0 s10
clip player 60 74 1 s11 1.0
clip player 74 145 4 s12
card 06 3.0 s13
clip player 398 445 2 s14 1.5
card 07 4.0 s15

ls "$SEG"/s*.mp4 | sort | sed "s/^/file '/; s/$/'/" > "$SEG/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$SEG/list.txt" -c copy "$OUT/teexas-demo.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/teexas-demo.mp4"
echo "wrote $OUT/teexas-demo.mp4"
