#!/bin/sh
# Writes a folder that make can use in place of the toolkit's (TICKR_HOME): sh setup.sh <folder>
set -e
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1/node_modules/.bin" "$1/tools"
printf '#!/bin/sh\nexec node "%s/render.mjs" "$@"\n' "$here" > "$1/node_modules/.bin/tickr-scene"
chmod +x "$1/node_modules/.bin/tickr-scene"
# ImageMagick 6 has no `magick`, which the sheets call: pass its commands on, without fonts this machine lacks.
if ! command -v magick > /dev/null; then cp "$here/magick.sh" "$1/tools/magick"; chmod +x "$1/tools/magick"; fi
