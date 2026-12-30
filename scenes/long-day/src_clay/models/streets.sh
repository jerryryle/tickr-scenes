#!/bin/sh
# Joins the quarters' street views (sheet.ts), day beside night, into one labelled sheet: streets.sh <out.png>
set -e
here=$(cd "$(dirname "$0")/../../build/clay" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; i=0
while IFS='|' read -r k title; do
  i=$((i + 1))
  magick \( "$here/quarter-$k-day.png" "$here/quarter-$k-night.png" +append -resize 1920x \) -background '#fffaf0' -gravity northwest -splice 0x40 \
    -font /System/Library/Fonts/Helvetica.ttc -pointsize 28 -fill '#2c2440' -annotate +12+4 "$title" "$tmp/$i.png"
done <<T
wheel|The Wheel: thrown and marbled
slabside|Slabside: rolled sheets, blues
pinchbeck|Pinchbeck: pinched lumps, yellows and oranges
coilham|Coilham: wound coils, reds and pinks
canes|The Canes: patterned sticks, purples
presses|The Presses: moulds and extruders, terracotta
brownend|Brownend: whatever is left, brown
T
magick "$tmp"/[1-7].png -append "$1"
