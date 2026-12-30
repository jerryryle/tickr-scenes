# mk.sh <name> <run spec>: the board's bundle of a run spec, instrumented
set -e; B=$(dirname "$0"); mkdir -p $B/$1; R=$PWD/../..
printf 'RUN_SPEC=%s\n' "$2" > $B/$1/defines.txt
node ../../scripts/flatten.ts tools/run.ts --root src --define-file $B/$1/defines.txt > $B/$1/scene.ts
printf 'import createScene from "./scene.ts";\nimport { instrument } from "%s/scripts/boardbench/instrument.ts";\nexport default instrument(createScene);\n' "$R" > $B/$1/entry.ts
NODE_PATH=$R/node_modules $R/node_modules/.bin/esbuild $B/$1/entry.ts --bundle --format=esm --platform=neutral --alias:three@0.187.0=three --log-level=error --outfile=$B/$1.js
