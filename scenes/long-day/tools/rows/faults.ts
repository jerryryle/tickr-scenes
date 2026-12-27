// Finds the street functions that draw something else from a table than as code. It builds the drawing check
// (tools/rows/draw.ts) with both forms of every street function the rows have a form for, and a switch on each. A
// building whose hash changes with every switch on is drawn again with one on at a time, which names the function.
//
//   node tools/rows/faults.ts [--jobs <n>] [<city> ...]     (every city; prints the functions, and fails if there are any)
//
// A function fails because the rewrite (close.ts) makes a new record or list in place of changing the old one,
// which something else still holds.
import { execFile, execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import ts from "typescript";
import { Open } from "./close.ts";
import { marksOf, pack } from "./table.ts";
import type { Design } from "./table.ts";

const { values: opts, positionals } = parseArgs({ allowPositionals: true, options: { jobs: { type: "string", default: "4" } } });
process.chdir(path.join(import.meta.dirname, "../.."));
const dir = "build/faults"; fs.mkdirSync(`${dir}/world`, { recursive: true });
const source = execFileSync("node", ["../../scripts/flatten.ts", "tools/rows/draw.ts", "--root", "src"], { maxBuffer: 1 << 30 }).toString(), file = ts.createSourceFile("scene.ts", source, ts.ScriptTarget.ESNext, true);
const banners = [...source.matchAll(/^\/\/ ==== (\S+) =+$/gm)], designs = new Map<string, Design[]>(), refused: string[] = [], cuts: [number, string][] = [], names: string[] = [];

// ---- every street function that nothing calls as the scene loads ----
const atLoad = new Set<string>();
{ const walk = (n: ts.Node) => { if (ts.isFunctionLike(n)) return; if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) atLoad.add(n.expression.text); ts.forEachChild(n, walk); }; file.statements.forEach(walk); }
let at = 0;
for (const s of file.statements) {
  while (at + 1 < banners.length && banners[at + 1].index <= s.getStart()) at++;
  const from = banners[at][1]; if (!/street(?!build)\w+\.ts$|designs\//.test(from)) continue;
  const one = (id: ts.Identifier, text: string) => {
    if (atLoad.has(id.text)) return;
    try { const d = { name: id.text, isFn: true, marks: marksOf(text, true) }; designs.set(from, [...(designs.get(from) ?? []), d]); cuts.push([id.end, "$code"]); names.push(id.text); } catch (e) { if (!(e instanceof Open)) { console.error(`${from} ${id.text}`); throw e; } refused.push(`${from} ${id.text}: ${e.message}`); }
  };
  if (ts.isFunctionDeclaration(s) && s.name && s.body) one(s.name, s.getText());
  if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && ts.isFunctionLike(d.initializer)) one(d.name, `const ${d.getText()}`);
}
const P = pack(designs.values(), true);
let scene = "", kept = 0; for (const [p, t] of cuts) { scene += source.slice(kept, p) + t; kept = p; } scene += source.slice(kept);
const set = (name: string, v: string) => { const was = new RegExp(`^(const ${name}: .* = )(?:""|\\[\\]);$`, "m"); if (!was.test(scene)) throw new Error(`the scene has no empty ${name}`); scene = scene.replace(was, (_, to) => `${to}${v};`); };
set("ROW_ASSET", JSON.stringify(P.asset)); set("ROW_TABLES", JSON.stringify(P.tables)); set("ROW_FIELDS", JSON.stringify(P.fields)); set("ROW_METHODS", JSON.stringify(P.methods)); set("ROW_KIT", `[${P.kit.map((k) => `() => ${k}`).join(", ")}]`);
scene += `var ROWS_ON = new Uint8Array(${names.length}), ROWS_CALLED = new Set(), ROWS_OF = [];\nglobalThis.rowSwitches = { on: ROWS_ON, called: ROWS_CALLED };\n`;
scene += names.map((k) => { const i = P.numberOf.get(k)!; return `function ${k}(...a) { ROWS_CALLED.add(${i}); return ROWS_ON[${i}] ? (ROWS_OF[${i}] ??= rowDesign(${i}))(...a) : ${k}$code(...a); }\n`; }).join("");
// (The switches come first: the modules below them run as they load.)
{ const i = scene.indexOf("var ROWS_ON"), j = scene.indexOf("\n// ===="), k = scene.indexOf("function ", i); scene = scene.slice(0, j + 1) + scene.slice(i, k) + scene.slice(j + 1, i) + scene.slice(k); }
fs.writeFileSync(`${dir}/scene.ts`, `// @ts-nocheck\n${scene}`); fs.writeFileSync(`${dir}/world/${P.asset}`, P.bytes);
execFileSync("../../node_modules/.bin/esbuild", [`${dir}/scene.ts`, "--bundle", "--platform=node", "--format=esm", "--log-level=error", "--alias:three@0.187.0=three", `--outfile=${dir}/draw.mjs`]);
fs.writeFileSync(`${dir}/refused.txt`, refused.join("\n") + "\n");
console.log(`${names.length} functions with both forms; ${refused.length} have no form in the rows (${dir}/refused.txt)`);

// ---- every city ----
const world = fs.readFileSync("build/world/world-packed.ts", "utf8"), ids = positionals.length ? positionals : Object.keys(JSON.parse(/WORLD_INDEX.* = (\{.*\});/.exec(world)![1]).contents), jobs = [...ids];
const byNumber = new Map([...P.numberOf].map(([k, i]) => [i, k])), guilty = new Map<string, number>(), odd = new Set<string>(); let drawn = 0;
await Promise.all(Array.from({ length: +opts.jobs }, async () => {
  for (let id; (id = jobs.shift());) {
    const out = JSON.parse(await new Promise<string>((ok, no) => execFile("node", [`${dir}/draw.mjs`, id!, "hash"], { maxBuffer: 1 << 30, env: { ...process.env, ROWS_DIR: `${dir}/world` } }, (e, o, err) => (e ? no(new Error(`${id}: ${err.slice(0, 2000)}`)) : ok(o))))) as { drawn: number; guilty: [number, number][]; unexplained: string[] };
    drawn += out.drawn; for (const [i, n] of out.guilty) guilty.set(byNumber.get(i)!, (guilty.get(byNumber.get(i)!) ?? 0) + n); for (const t of out.unexplained) odd.add(`${id} ${t}`);
  }
}));
for (const [k, n] of [...guilty].sort((a, b) => b[1] - a[1])) console.log(`${k} draws ${n} buildings differently from its table`);
if (odd.size) console.log(`drawn differently, but by no one function: ${[...odd].join(", ")}`);
console.log(`${drawn} buildings of ${ids.length} cities, ${guilty.size} functions at fault`);
if (guilty.size || odd.size) process.exitCode = 1;
