#!/bin/sh
# Sculpts one file of buildings alone and draws its sheets, so that several can be worked on at once.
#   try.sh <file without .ts> [<model>]     into the scene's build/clay/try/<file>/, with <model> drawn large
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../../../.." && pwd); out="$here/../../build/clay/try/$1"; mkdir -p "$out"
cat > "$out/entry.ts" <<T
import { Pack, ready } from "$here/../tool/pack"; import { buildings } from "$here/$1";
await ready; const pack = new Pack(); for (const [n, b] of Object.entries(buildings)) pack.add(n, b()); pack.save("$out");
T
b() { NODE_PATH="$root/node_modules" "$root/node_modules/.bin/esbuild" "$1" --bundle --platform=node --format=esm --log-level=warning --outfile="$2"; }
b "$out/entry.ts" "$out/entry.mjs"; b "$here/sheet.ts" "$out/sheet.mjs"
node "$out/entry.mjs"; node "$out/sheet.mjs" "$out" $2; ls "$out"/*.png
