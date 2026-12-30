#!/bin/sh
# Sculpts the models into the scene's build/clay/claypack.{bin,json} and draws the contact sheets beside them.
# Pass "pack" or "sheet" to run one half, and
# "sheet <model>" to draw one model large.
set -e
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for entry in sculpt sheet; do
  NODE_PATH="$root/node_modules" "$root/node_modules/.bin/esbuild" "$here/$entry.ts" --bundle --platform=node \
    --format=esm --log-level=warning --outfile="$tmp/$entry.mjs"
done
out="${OUT:-$here/../../build/clay}"; mkdir -p "$out"
[ "$1" = sheet ] || node "$tmp/sculpt.mjs" "$out"
[ "$1" = pack ] || node "$tmp/sheet.mjs" "$out" $2
