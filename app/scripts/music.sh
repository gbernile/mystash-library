#!/usr/bin/env bash
# Makes the museum's music files from the original recordings (see src/music/credits.json for their sources).
# Usage: scripts/music.sh <folder with reception.ogg, philosophy.ogg, ...>
# Every file comes out at the same quiet loudness (-30 LUFS), so the rooms are always background, never loud,
# even where a browser won't let the page set the volume (Safari on iPhones). Mono, 80 kb/s: about 0.6 MB a minute.
set -euo pipefail
from=${1:?folder of originals}
to="$(dirname "$0")/../assets/music"
mkdir -p "$to"
for room in reception philosophy science literature history economics psychology strategy; do
  src=$(ls "$from/$room".* 2>/dev/null | head -1) || true
  [ -n "$src" ] || { echo "$room: missing"; continue; }
  length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
  # It plays in a loop, so it fades in and out at the seam
  ffmpeg -v error -y -i "$src" -af "loudnorm=I=-30:TP=-6:LRA=11,afade=t=in:d=1.5,afade=t=out:st=$(echo "$length - 3" | bc):d=3" -ac 1 -ar 44100 -c:a libmp3lame -b:a 80k "$to/$room.mp3"
  # One pass of loudnorm can land a dB or two off on quiet piano, so measure and correct once
  got=$(ffmpeg -nostats -i "$to/$room.mp3" -af ebur128 -f null - 2>&1 | awk '/^ +I:/ {i=$2} END {print i}')
  ffmpeg -v error -y -i "$to/$room.mp3" -af "volume=$(echo "-31.5 - ($got)" | bc)dB" -ac 1 -c:a libmp3lame -b:a 80k "$to/$room.tmp.mp3"
  mv "$to/$room.tmp.mp3" "$to/$room.mp3"
  echo "$room: $(du -h "$to/$room.mp3" | cut -f1), was $got LUFS, now about -31.5"
done
