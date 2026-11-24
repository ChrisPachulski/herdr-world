#!/bin/bash
# Matched pairs: for each board frame NN, the reference frame left and our shot right, both
# 600 px high, each half labelled. Frames with nothing in our ship to match are labelled missing.
#   bash pairs.sh [<ship dir>]      (default: $HOME/herdr-ships/falcon)
set -euo pipefail
DIR="${1:-$HOME/herdr-ships/falcon}"
REFS="$(cd "$DIR/../refs/falcon/frames" && pwd)"
FONT=/System/Library/Fonts/Supplemental/Arial.ttf
[ -f "$FONT" ] || FONT=DejaVu-Sans
mkdir -p "$DIR/pairs"
declare -A MISSING=(
  [42]="missing: no top hatch shaft; nearest, the ladder well looking up"
)
for ref in "$REFS"/[0-9][0-9]-*.jpg; do
  base="$(basename "$ref" .jpg)"
  nn="${base:0:2}"
  ours="$DIR/ours/$nn.png"
  [ -f "$ours" ] || { echo "FAILED: no $ours"; continue; }
  note="ours $nn"
  [ -n "${MISSING[$nn]:-}" ] && note="ours $nn -- ${MISSING[$nn]}"
  magick \
    \( "$ref" -resize x600 -gravity NorthWest -font "$FONT" -pointsize 26 -fill white -undercolor '#000000B0' -annotate +12+10 " reference $base " \) \
    \( "$ours" -resize x600 -gravity NorthWest -font "$FONT" -pointsize 26 -fill white -undercolor '#000000B0' -annotate +12+10 " $note " \) \
    -background '#111' +append -quality 88 "$DIR/pairs/$nn.jpg"
  echo "pair $DIR/pairs/$nn.jpg"
done
