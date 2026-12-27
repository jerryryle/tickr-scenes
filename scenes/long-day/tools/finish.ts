// The last step of the scene's build (Makefile FINISH): writes the flattened scene without its comments, types and
// spare spaces, its names kept, to fit under tickr's cap on a scene's source.
//
//   node tools/finish.ts <flattened scene.ts> <out scene.ts>
import * as fs from "node:fs";
import { transformSync } from "esbuild";

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error("usage: node tools/finish.ts <flattened scene.ts> <out scene.ts>"); process.exit(2); }
const source = fs.readFileSync(from, "utf8"), design = /^\/\/ ==== (\S*src_world\/designs\/\S+) =+$/m.exec(source);
if (design) { console.error(`finish: the scene imports ${design[1]}. A design reaches the scene through the designs asset, and code they share goes in src/kit/ (docs/building-tables.md)`); process.exit(1); }
const small = transformSync(source, { loader: "ts", target: "esnext", minifyWhitespace: true }).code;
fs.writeFileSync(to, `// @ts-nocheck\n// Built from scenes/long-day/src/ (scripts/flatten.ts, tools/finish.ts): edit the modules, not this file.\n${small}`);
