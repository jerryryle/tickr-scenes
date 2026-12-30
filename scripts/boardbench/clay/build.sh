#!/bin/sh
# Builds the clay prototype into build/ (README.md beside this file).
# It takes the sculpted models from build/claypack.{bin,json}, which models/build.sh makes.
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../../.." && pwd); out=${OUT:-$here/build}; pack=$here/build
[ -f "$pack/claypack.bin" ] || { echo "no $pack/claypack.bin: run models/build.sh first" >&2; exit 1; }

# The board's bundle, with three.js in it.
mkdir -p "$out/board" "$out/assets" "$out/scene/assets"
NODE_PATH="$root/node_modules" "$root/node_modules/.bin/esbuild" "$here/clay.ts" --bundle --format=esm --platform=neutral --log-level=warning \
  --main-fields=module,main --legal-comments=none --minify-whitespace --minify-syntax \
  --outfile="$out/board/clay.js"

# The assets, named without extensions (an asset's name in the scene is its file's name).
cp "$pack/claypack.bin" "$out/assets/claypack_bin"; cp "$pack/claypack.json" "$out/assets/claypack_json"

# The same as a scene folder for the tickr-scene toolkit.
{ echo "// @ts-nocheck"; cat "$out/board/clay.js"; } > "$out/scene/scene.ts"
cp "$out/assets/"* "$out/scene/assets/"
node -e '
const fs = require("fs"), out = process.argv[1];
const env = ["VERSION", "CAMERA", "NIGHT", "LAMPS", "TWOS", "HOLD", "LOD", "BENCH", "ONLY", "SHADERS"].map((name) => ({ name, configurable: true, default: "", type: "string" }));
const assets = fs.readdirSync(out + "/assets").sort().map((name) => ({ name, content_type: "application/octet-stream", size: fs.statSync(out + "/assets/" + name).size, type: "binary", configurable: false }));
fs.writeFileSync(out + "/scene/scene.json", JSON.stringify({ id: "00000000000000000000000000000000", name: "Clay prototype", env_schema: env, secret_keys: [], assets }, null, 2));
' "$out"
ls -la "$out/board/clay.js" "$out/assets"
