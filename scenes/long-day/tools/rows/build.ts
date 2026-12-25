// The last step of the scene's build (Makefile FINISH): moves the street buildings' designs out of the flattened
// scene into row tables (docs/building-tables.md), and writes the scene that is left without comments, types or
// spare spaces, its names kept. The tables go into the designs asset, build/world/designs_<hash>, named after its
// contents as the world asset is; the scene is given its name and what the tables' numbers stand for (src/rows.ts).
//
//   node tools/rows/build.ts <flattened scene.ts> <out scene.ts> [<asset folder>]
//
// A design is a drawer: a function in a street file (src/street*.ts) that a table of building types names, or a
// city's own drawing file calls. What only one design uses goes with it, function or constant. A function used in
// more places than one is kit and stays in the scene, as does any design that close.ts or encode.ts has no form for.
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import * as path from "node:path";
import { deflateRawSync } from "node:zlib";
import { transformSync } from "esbuild";
import ts from "typescript";
import { inflate } from "../../src/inflate.ts";
import { ROW_BARRED } from "../../src/rowcodes.ts";
import { close, Open, parseJs } from "./close.ts";
import { encode } from "./encode.ts";
import type { ListName, Mark } from "./encode.ts";

// Designs that draw something else once rewritten, because they change a record that a kit function still holds.
// test/rows.ts finds them.
const KEPT_AS_CODE = new Set([
  "ersGallerycourt", "ersMotorlodge", "ersPorchshops", "ersRammedshops", "ersTradingpost", "fghMolderFlats", "fghSlopeFlats",
  "oahAdobe", "oahDateranch", "oahSpanish", "pgsMill", "rlCottage", "ychWaves", "ycsLit",
]);

const [from, to, assetDir = "build/world"] = process.argv.slice(2);
if (!from || !to) { console.error("usage: node tools/rows/build.ts <flattened scene.ts> <out scene.ts> [<asset folder>]"); process.exit(2); }
const source = fs.readFileSync(from, "utf8");

// ---- every top-level name, the file it came from and what it is used by ----
const file = ts.createSourceFile("scene.ts", source, ts.ScriptTarget.ESNext, true);
interface Item { name: string; file: string; node: ts.FunctionDeclaration | ts.VariableDeclaration; code: ts.Expression | ts.FunctionDeclaration; isFn: boolean; usedBy: (Item | null)[] }   // (usedBy: once for each use, null for one outside any item)
const fileOf = new Map<string, string>();
{
  const banners = [...source.matchAll(/^\/\/ ==== (\S+) =+$/gm)]; let i = 0;
  for (const s of file.statements) {
    while (i + 1 < banners.length && banners[i + 1].index <= s.getStart()) i++;
    if (ts.isFunctionDeclaration(s) && s.name) fileOf.set(s.name.text, banners[i][1]);
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name)) fileOf.set(d.name.text, banners[i][1]);
  }
}
const items = new Map<string, Item>(), atLoad = new Set<Item>();   // (atLoad: functions called as the scene loads, before there is an asset)
for (const s of file.statements) {
  const put = (name: string, node: Item["node"], code: Item["code"]) => items.set(name, { name, file: fileOf.get(name) ?? "", node, code, isFn: ts.isFunctionLike(code), usedBy: [] });
  if (ts.isFunctionDeclaration(s) && s.name && s.body) put(s.name.text, s, s);
  if (ts.isVariableStatement(s) && s.declarationList.flags & ts.NodeFlags.Const) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) put(d.name.text, d, d.initializer);
}
{
  const itemAt = new Map<ts.Node, Item>([...items.values()].map((o) => [o.node, o]));
  const isUse = (n: ts.Identifier) => { const p = n.parent; return !((ts.isPropertyAccessExpression(p) || ts.isPropertyAssignment(p) || ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p) || ts.isMethodDeclaration(p)) && p.name === n); };
  const walk = (n: ts.Node, by: Item | null, inFn: boolean) => {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    const o = itemAt.get(n) ?? by, inner = inFn || ts.isFunctionLike(n);
    if (ts.isIdentifier(n) && isUse(n)) {
      const used = items.get(n.text);
      if (used && used !== o) { used.usedBy.push(o); if (!inner && ts.isCallExpression(n.parent) && n.parent.expression === n) atLoad.add(used); }
    }
    ts.forEachChild(n, (c) => walk(c, o, inner));
  };
  walk(file, null, false);
}

// ---- the designs, and what goes with them ----
const isStreet = (o: Item) => /^street(?!build|doors)\w+\.ts$/.test(o.file), isTypes = (o: Item | null) => !!o && isStreet(o) && /_TYPES$/.test(o.name);
const designs = new Set([...items.values()].filter((o) => isStreet(o) && o.isFn && !atLoad.has(o) && o.usedBy.length && o.usedBy.every((u) => isTypes(u) || !u || !/^street/.test(u.file))));
const marks = new Map<Item, Mark[]>(), stays = new Map<string, string>();
const convert = (o: Item): Mark[] | null => {
  if (KEPT_AS_CODE.has(o.name)) { stays.set(o.name, "draws something else once rewritten"); return null; }
  try {
    // (Node takes the types out and leaves the rest as it was. esbuild would rename a local that some other name of
    // the scene matches, and a design would then differ from one build to another.)
    const text = stripTypeScriptTypes(o.node === o.code ? o.node.getText() : `const ${o.node.getText()}`);
    return encode((parseJs(o.isFn ? close(text) : text).statements[0] as ts.VariableStatement).declarationList.declarations[0].initializer!);
  } catch (e) { if (!(e instanceof Open)) { console.error(`rows: ${o.file} ${o.name}`); throw e; } stays.set(o.name, e.message); return null; }
};
const moved = new Set(designs);
for (let more = true; more;) {
  more = false;
  for (const o of items.values()) if (!moved.has(o) && isStreet(o) && !isTypes(o) && o.usedBy.length && o.usedBy.every((u) => u && moved.has(u)) && (!o.isFn || o.usedBy.length === 1)) { moved.add(o); more = true; }
}
// (In the order of their files' names, so every build that has the same designs writes the same asset.)
for (const o of [...moved].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.node.pos - b.node.pos))) { const m = convert(o); if (m) marks.set(o, m); else moved.delete(o); }
// (A constant that code still reads stays, since code reads it as the scene loads, before there is an asset.)
for (let more = true; more;) { more = false; for (const o of moved) if (!o.isFn && !o.usedBy.every((u) => u && moved.has(u))) { moved.delete(o); marks.delete(o); more = true; } }

// ---- the tables: one for each street file, so a city unpacks those it draws from ----
const files = new Map<string, Item[]>();
for (const o of marks.keys()) files.set(o.file, [...(files.get(o.file) ?? []), o]);
const all = [...files.values()].flat(), numberOf = new Map(all.map((o, i) => [o.name, i]));
// Each list's entries, the most used first, and each one's place.
function ranked(lists: ListName[], from: Iterable<Mark[]>) {
  const uses = new Map<string | number, number>();
  for (const m of from) for (const k of m) if ("list" in k && lists.includes(k.list)) uses.set(k.of, (uses.get(k.of) ?? 0) + 1);
  const order = [...uses].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return { order, at: new Map(order.map((k, i) => [k, i])) };
}
const fields = ranked(["field"], marks.values()), methods = ranked(["method"], marks.values()), kit = ranked(["kit"], marks.values());
const kitNames = kit.order.filter((k) => !numberOf.has(k as string)) as string[], kitAt = new Map(kitNames.map((k, i) => [k, i]));
for (const k of [...fields.order, ...methods.order, ...kitNames]) if (ROW_BARRED.test(k as string)) throw new Error(`rows: a table would name ${k}`);
const tables: { at: number; packed: number; size: number; json: number; first: number }[] = [], chunks: Uint8Array[] = []; let at = 0, first = 0;
for (const own of files.values()) {
  const mine = own.map((o) => marks.get(o)!), num = ranked(["num"], mine), text = ranked(["text"], mine), out = ranked(["kit"], mine), code: number[] = [], starts: number[] = [];
  const place = { num, text, kit: out, field: fields, method: methods };
  for (const m of mine) {
    starts.push(code.length);
    for (const k of m) {
      const v = "n" in k ? k.n : place[k.list].at.get(k.of)!;
      if (v < 224) code.push(v); else { if (v - 224 >= 1 << 13) throw new Error(`rows: ${v} is past what two bytes hold`); code.push(224 + ((v - 224) >> 8), (v - 224) & 255); }
    }
  }
  const outside = out.order.map((k) => { const u = numberOf.get(k as string); return u === undefined ? kitAt.get(k as string)! : -1 - (u * 2 + (all[u].isFn ? 0 : 1)); });
  const json = Buffer.from(JSON.stringify({ num: num.order, text: text.order, kit: outside, starts })), raw = Buffer.concat([json, Uint8Array.from(code)]), packed = deflateRawSync(raw, { level: 9, memLevel: 9 });
  if (!raw.equals(inflate(packed, raw.length))) throw new Error("rows: a table did not unpack as it was packed");
  tables.push({ at, packed: packed.length, size: raw.length, json: json.length, first }); chunks.push(packed); at += packed.length; first += own.length;
}
const bytes = Buffer.concat(chunks), asset = `designs_${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;

// ---- the scene that is left ----
const cuts: [number, number, string][] = [];
for (const s of file.statements) {
  if (ts.isFunctionDeclaration(s) && s.name && numberOf.has(s.name.text)) cuts.push([s.getStart(), s.end, ""]);
  if (!ts.isVariableStatement(s)) continue;
  const D = s.declarationList.declarations, left = D.filter((d) => !(ts.isIdentifier(d.name) && numberOf.has(d.name.text)));
  if (left.length < D.length) cuts.push([s.getStart(), s.end, left.length ? `const ${left.map((d) => d.getText()).join(", ")};` : ""]);
}
const pieces: string[] = []; let kept = 0;
for (const [a, b, t] of cuts) { pieces.push(source.slice(kept, a), t); kept = b; }
let scene = pieces.join("") + source.slice(kept);
const set = (name: string, v: string) => { const was = new RegExp(`^(const ${name}: .* = )(?:""|\\[\\]);$`, "m"); if (!was.test(scene)) throw new Error(`rows: the scene has no empty ${name}`); scene = scene.replace(was, (_, to) => `${to}${v};`); };
set("ROW_ASSET", JSON.stringify(asset)); set("ROW_TABLES", JSON.stringify(tables)); set("ROW_FIELDS", JSON.stringify(fields.order)); set("ROW_METHODS", JSON.stringify(methods.order));
set("ROW_KIT", `[${kitNames.map((k) => `() => ${k}`).join(", ")}]`);
// (What code still names, a table of types or a design that stayed. These are hoisted, as the functions they stand for were.)
const named = all.filter((o) => o.usedBy.some((u) => !u || !marks.has(u)));
scene += named.map((o) => `function ${o.name}(...a) { return rowDesign(${numberOf.get(o.name)})(...a); }\n`).join("");
const small = transformSync(scene, { loader: "ts", target: "esnext", minifyWhitespace: true }).code;

const move = (f: string, data: string | Uint8Array) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, data); fs.renameSync(tmp, f); };
fs.mkdirSync(assetDir, { recursive: true });
for (const f of fs.readdirSync(assetDir)) if (f.startsWith("designs_") && f !== asset && !f.includes(".tmp")) fs.rmSync(path.join(assetDir, f));
move(path.join(assetDir, asset), bytes);
move(to, `// @ts-nocheck\n// Built from scenes/long-day/src/ (scripts/flatten.ts, tools/rows/build.ts): edit the modules, not this file.\n${small}`);
const drawers = [...designs], left = drawers.filter((o) => !marks.has(o)).length;
console.error(`${path.join(assetDir, asset)}: ${drawers.length - left} of ${drawers.length} drawers and ${all.length - drawers.length + left} of their parts and constants in ${tables.length} tables, ${(bytes.length / 1e6).toFixed(2)} MB; the scene's source is ${(Buffer.byteLength(small) / 1e6).toFixed(2)} MB`);
if (process.env.ROWS_LOG) fs.writeFileSync(process.env.ROWS_LOG, JSON.stringify({ stays: [...stays], moved: all.map((o) => o.name), fields: fields.order, methods: methods.order, kit: kitNames }, null, 1));
