#!/bin/sh
# Matched pairs for the Ebon Hawk: each board frame left, our shot of the same view right, both
# 600 px high, each half labelled. Frames with nothing of ours to match are labelled "missing".
#   sh pairs-ebonhawk.sh [refs frames dir] [ours dir] [pairs dir]
set -e
here=$(cd "$(dirname "$0")" && pwd)
frames=${1:-$here/../../refs/ebonhawk/frames}
ours=${2:-$here/../ours}
pairs=${3:-$here/../pairs}
mkdir -p "$pairs"
# A font ImageMagick can read: FONT if given, else the first of a few common ones found.
font=${FONT:-}
for f in /System/Library/Fonts/Supplemental/Arial.ttf /System/Library/Fonts/Geneva.ttf /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf; do
  [ -n "$font" ] && break
  [ -f "$f" ] && font=$f
done
missing=" "                                         # every room has its place aboard
nearest=" 04 17 18 42 45 "                          # views the berth or the bay can only come near
for ref in "$frames"/[0-9][0-9]-*.jpg; do
  name=$(basename "$ref" .jpg)
  nn=${name%%-*}
  [ -f "$ours/$nn.png" ] || { echo "FAILED: no $ours/$nn.png"; continue; }
  tag="ours"
  case "$missing" in *" $nn "*) tag="ours: missing, nearest place" ;; esac
  case "$nearest" in *" $nn "*) tag="ours: nearest view" ;; esac
  magick "$ref" -resize x600 -gravity North -background '#111' -splice 0x34 -font "$font" -fill white -pointsize 22 -annotate +0+6 "$nn reference: ${name#*-}" "$pairs/.l.png"
  magick "$ours/$nn.png" -resize x600 -gravity North -background '#111' -splice 0x34 -font "$font" -fill white -pointsize 22 -annotate +0+6 "$nn $tag" "$pairs/.r.png"
  magick "$pairs/.l.png" "$pairs/.r.png" -background '#111' +append -quality 88 "$pairs/$nn.jpg"
done
rm -f "$pairs/.l.png" "$pairs/.r.png"
ls "$pairs" | wc -l
