// How large each part of the built scene's source is, and how alike the helpers left in it are.
//
//   node tools/rows/size.ts [--by module] [--alike] [<flattened scene.ts> <built scene.ts>]
//
// It matches each top-level name of the built source to its module through the `// ==== <file>` banners that
// scripts/flatten.ts writes. Without files it flattens src/main.ts and reads build/scene/scene.ts, which `make`
// writes. --by module lists every module instead of every part. --alike says how much merging copied helpers
// could save: each helper is cut into tokens, with its numbers and its style's prefix taken out, and two helpers are
// as alike as their sets of five-token runs (what the sets share over what they hold together).
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import ts from "typescript";

const { values: opts, positionals } = parseArgs({ allowPositionals: true, options: { by: { type: "string", default: "part" }, alike: { type: "boolean", default: false } } });
process.chdir(path.join(import.meta.dirname, "../.."));
const flat = positionals[0] ? fs.readFileSync(positionals[0], "utf8") : execFileSync("node", ["../../scripts/flatten.ts", "src/main.ts", "--root", "src"], { maxBuffer: 1 << 30 }).toString();
const built = fs.readFileSync(positionals[1] ?? "build/scene/scene.ts", "utf8");

const namesOf = (s: ts.Statement): string[] => ts.isVariableStatement(s) ? s.declarationList.declarations.map((d) => (ts.isIdentifier(d.name) ? d.name.text : "")) : (ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) && s.name ? [s.name.text] : [];
const fileOf = new Map<string, string>();
{
  const file = ts.createSourceFile("flat.ts", flat, ts.ScriptTarget.ESNext), banners = [...flat.matchAll(/^\/\/ ==== (\S+) =+$/gm)]; let i = 0;
  for (const s of file.statements) { while (i + 1 < banners.length && banners[i + 1].index <= s.getStart(file)) i++; for (const n of namesOf(s)) fileOf.set(n, banners[i][1]); }
}
const partOf = (f: string) => (/^street|designs\//.test(f) ? "street buildings" : /^kit\//.test(f) ? "building kit" : /-dress\.ts$/.test(f) ? "city dressing" : /^city-/.test(f) ? "other city code" : f === "" ? "no module" : "engine");
const sizes = new Map<string, number>(), helpers: { name: string; file: string; text: string }[] = [];
const file = ts.createSourceFile("built.ts", built, ts.ScriptTarget.ESNext, true);
const add = (k: string, n: number) => sizes.set(k, (sizes.get(k) ?? 0) + n);
for (const s of file.statements) {
  const names = namesOf(s), decls = ts.isVariableStatement(s) ? s.declarationList.declarations : null;
  if (!names.length) { add(opts.by === "module" ? "" : "no module", Buffer.byteLength(s.getText())); continue; }
  names.forEach((name, i) => {
    const from = fileOf.get(name) ?? "", text = decls ? decls[i].getText() : s.getText();
    add(opts.by === "module" ? from : partOf(from), Buffer.byteLength(text) + (decls ? 1 : 0));
    const isFn = !decls || (decls[i].initializer && ts.isFunctionLike(decls[i].initializer!));
    if (isFn && /street|^kit/.test(partOf(from))) helpers.push({ name, file: from, text });
  });
}
const mb = (n: number) => `${(n / 1e6).toFixed(3)} MB`;
for (const [k, n] of [...sizes].sort((a, b) => b[1] - a[1])) console.log(`${mb(n)}  ${k || "(no module)"}`);
console.log(`${mb(Buffer.byteLength(built))}  in all; ${helpers.length} street functions, ${mb(helpers.reduce((n, h) => n + Buffer.byteLength(h.text), 0))}`);

if (opts.alike) {
  const scan = ts.createScanner(ts.ScriptTarget.ESNext, true), ids = new Map<string, number>(), id = (k: string) => { let v = ids.get(k); if (v === undefined) ids.set(k, v = ids.size); return v; };
  const all = helpers.map((h) => {
    const pre = /^[a-z]+(?=[A-Z])|^[A-Z]+(?=_)/.exec(h.name)?.[0] ?? "", tokens: string[] = []; scan.setText(h.text);
    for (let t = scan.scan(); t !== ts.SyntaxKind.EndOfFileToken; t = scan.scan()) tokens.push(t === ts.SyntaxKind.NumericLiteral ? "0" : pre && scan.getTokenText().toLowerCase().startsWith(pre.toLowerCase()) ? scan.getTokenText().slice(pre.length) : scan.getTokenText());
    const runs = new Set<number>(); for (let i = 0; i + 5 <= tokens.length; i++) runs.add(id(tokens.slice(i, i + 5).join(" ")));
    return { ...h, runs, bytes: Buffer.byteLength(h.text) };
  }).sort((a, b) => b.bytes - a.bytes);
  for (const at of [0.8, 0.6, 0.45, 0.3]) {   // (each helper joins the first group whose largest member it is that much like)
    const heads: number[] = [], within: number[][] = [], both = new Int32Array(all.length); let saved = 0;   // (heads: each one's number of runs; within: the heads that hold a run)
    for (const h of all) {
      const near: number[] = []; for (const r of h.runs) for (const g of within[r] ?? []) if (!both[g]++) near.push(g);
      const found = near.some((g) => both[g] >= at * (heads[g] + h.runs.size - both[g])); for (const g of near) both[g] = 0;
      if (found) { saved += h.bytes; continue; }
      for (const r of h.runs) (within[r] ??= []).push(heads.length); heads.push(h.runs.size);
    }
    console.log(`at least ${at * 100}% alike: saves up to ${mb(saved)}, ${heads.length} functions left`);
  }
}
