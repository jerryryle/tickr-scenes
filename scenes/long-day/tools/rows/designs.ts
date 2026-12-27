// Packs the building designs into the designs asset (docs/building-tables.md). It reads the design files,
// src_world/designs/<style>/*.ts, as they are written. Every type of building and of hill house in their tables
// (`export const <NAME>_TYPES`) is packed: its drawer, and whatever of the design files that uses, function or
// constant. A constant `<NAME>_BUILD`, `<NAME>_DRESS` or `<NAME>_SET` is packed whole, and has its file's name: a city's dressing is in dress/<city id>.ts. What a design imports from src/ is the scene's own code, which a table names by a number.
//
// It writes build/world/designs_<hash>, named after its contents as the world asset is, and beside it
// designs-packed.ts, which tells the scene the asset's name and what the numbers stand for (src/rows.ts
// PackedDesigns). A design that the rows have no form for (encode.ts) fails the build with its file, line and reason.
import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";
import { Open } from "./encode.ts";
import { marksOf, pack } from "./table.ts";
import type { Design } from "./table.ts";

const sceneDir = path.resolve(import.meta.dirname, "../.."), dir = path.join(sceneDir, "src_world/designs"), assetDir = path.join(sceneDir, "build/world"), outFile = path.join(assetDir, "designs-packed.ts");
const GLOBALS = new Set(["Array", "Boolean", "Infinity", "Math", "NaN", "Number", "Object", "String", "rowBump", "rowSet", "rowSwap"]);   // (names a design may use without importing them: rows.ts has the last three, which encode.ts writes)

interface Item extends Design { file: string; at: number; text: string }   // (at: where its text begins in the file)

export function packDesigns() {
  const files = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && f !== "all.ts").sort().map((f) => path.join(dir, f));
  const listed = `// From ${JSON.stringify(files.map((f) => path.relative(sceneDir, f)))}`, last = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8") : "", lastAsset = /asset: "([^"]+)"/.exec(last)?.[1];
  const inputs = [...files, ...["src/rowcodes.ts", "src/inflate.ts", "tools/rows/encode.ts", "tools/rows/table.ts", "tools/rows/designs.ts"].map((f) => path.join(sceneDir, f))], newest = Math.max(...inputs.map((f) => fs.statSync(f).mtimeMs));
  if (last.startsWith(`${listed}\n`) && lastAsset && fs.existsSync(path.join(assetDir, lastAsset)) && newest <= Number(/^\/\/ Newest input: (.+)$/m.exec(last)?.[1])) return;

  // ---- what the files declare ----
  const items = new Map<string, Item>(), imports = new Map<string, Map<string, string>>(), sources = new Map<string, ts.SourceFile>(), drawers = new Map<string, { name: string; file: string; at: number }>(), faults: string[] = [];   // (drawers: each type's item, by its name, and each constant that is packed whole by its file's)
  const fault = (file: string, at: number, why: string) => { faults.push(`${path.relative(sceneDir, file)}:${sources.get(file)!.getLineAndCharacterOfPosition(at).line + 1}: ${why}`); };
  for (const file of files) {
    const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.ESNext, true), from = new Map<string, string>(); sources.set(file, sf); imports.set(file, from);
    const put = (name: string, node: ts.Node, text: string, at: number, isFn: boolean) => { if (items.has(name)) fault(file, node.getStart(), `${name} is also in ${path.relative(sceneDir, items.get(name)!.file)}`); items.set(name, { name, isFn, marks: [], file, at, text }); };
    for (const s of sf.statements) {
      if (ts.isImportDeclaration(s)) {
        const names = s.importClause?.namedBindings, to = (s.moduleSpecifier as ts.StringLiteral).text;
        if (names && ts.isNamedImports(names)) for (const e of names.elements) from.set(e.name.text, path.resolve(path.dirname(file), to));
      } else if (ts.isFunctionDeclaration(s) && s.name) put(s.name.text, s, s.getText().replace(/^export /, "       "), s.getStart(), true);
      else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) {
        if (!(s.declarationList.flags & ts.NodeFlags.Const) || !ts.isIdentifier(d.name) || !d.initializer) { fault(file, d.getStart(), "a design file holds only functions and constants"); continue; }
        const name = d.name.text; if (/_(BUILD|DRESS|SET)$/.test(name)) drawers.set(path.basename(file, ".ts"), { name, file, at: d.getStart() });
        if (!/_TYPES$/.test(name)) {
          // (A function written in a constant's lists is packed by itself, and the constant names it, so it is read when it is first called.)
          const at = d.getStart(); let text = d.getText();
          const lift = (n: ts.Node): void => {
            if (ts.isObjectLiteralExpression(n)) n.properties.forEach((q) => { if (ts.isMethodDeclaration(q)) apart(q, `function ${q.getText()}`, `${q.name.getText()}: `); else if (ts.isPropertyAssignment(q)) lift(q.initializer); });
            else if (ts.isArrayLiteralExpression(n)) n.elements.forEach(lift);
            else if (ts.isArrowFunction(n)) apart(n, `const v = ${n.getText()}`, "");
          };
          const apart = (n: ts.Node, own: string, key: string) => {
            const part = `${name}$${n.getStart() - at}`, call = key + part, long = n.getText(); if (call.length > long.length) return;
            put(part, n, own, n.getStart() - (own.length - long.length), true);
            text = text.slice(0, n.getStart() - at) + call.padEnd(long.length) + text.slice(n.getEnd() - at);   // (as long as it was, so a fault keeps its line)
          };
          if (!ts.isFunctionLike(d.initializer)) lift(d.initializer);
          put(name, d, `const ${text}`, at - 6, ts.isFunctionLike(d.initializer)); continue;
        }
        if (!ts.isObjectLiteralExpression(d.initializer)) { fault(file, d.getStart(), `${d.name.text} is not a plain list of types`); continue; }
        for (const p of d.initializer.properties) {
          const draw = ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && ts.isObjectLiteralExpression(p.initializer) ? p.initializer.properties.find((q) => q.name?.getText() === "draw") : undefined;
          if (!draw || !ts.isPropertyAssignment(draw)) { fault(file, p.getStart(), "a type is written { draw: <its drawer>, ... }"); continue; }
          const type = (p.name as ts.Identifier).text, e = draw.initializer; if (drawers.has(type)) fault(file, p.getStart(), `two designs are called ${type}`);
          const own = !ts.isIdentifier(e), name = own ? `${type}.draw` : e.text;
          if (own) put(name, e, `const v = ${e.getText()}`, e.getStart() - 10, ts.isFunctionLike(e));
          drawers.set(type, { name, file, at: e.getStart() });
        }
      } else if (!ts.isInterfaceDeclaration(s) && !ts.isTypeAliasDeclaration(s) && !ts.isEmptyStatement(s)) fault(file, s.getStart(), "a design file holds only imports, types, functions and constants");
    }
  }

  // ---- the drawers, and all they use ----
  const used = new Set<Item>(), shared = new Map<string, string>();   // (shared: the scene's code that a design uses, and its file)
  const use = (name: string, by: string): string | undefined => {
    const from = imports.get(by)!.get(name), own = items.get(name);
    if (from?.startsWith(path.join(sceneDir, "src") + path.sep)) { shared.set(name, from); return undefined; }
    if (!own || (own.file !== by && own.file !== from)) { if (!GLOBALS.has(name)) return `uses ${name}, which it neither declares nor imports`; if (name.startsWith("row")) shared.set(name, path.join(sceneDir, "src/rows.ts")); return undefined; }
    take(own); return undefined;
  };
  const take = (own: Item) => {
    if (used.has(own)) return;
    used.add(own);
    try { own.marks = marksOf(own.text); } catch (e) { if (!(e instanceof Open)) throw e; fault(own.file, own.at + e.at, `${own.name}: ${e.message}`); return; }
    for (const m of own.marks) if ("list" in m && m.list === "kit") { const why = use(m.of as string, own.file); if (why) fault(own.file, own.at + Math.max(0, own.text.search(new RegExp(`\\b${m.of}\\b`))), `${own.name} ${why}`); }
  };
  for (const [type, d] of drawers) {
    const own = items.get(d.name), why = d.name === `${type}.draw` ? (take(own!), undefined) : use(d.name, d.file);
    if (why || !own) fault(d.file, d.at, `${type} ${why ?? `is drawn by ${d.name}, which is not a design`}`);
  }
  if (faults.length) { console.error(`${faults.join("\n")}\n${faults.length} designs cannot be packed (docs/building-tables.md, "Writing a design")`); process.exit(1); }

  // ---- the asset: one table for each file, so a city unpacks those it draws from ----
  const lists = files.map((f) => [...used].filter((o) => o.file === f).sort((a, b) => a.at - b.at)).filter((l) => l.length), { asset, bytes, tables, fields, methods, kit, numberOf } = pack(lists);
  const move = (f: string, data: string | Uint8Array) => { const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, data); fs.renameSync(tmp, f); };   // (two makes at once may each run this)
  fs.mkdirSync(assetDir, { recursive: true });
  for (const f of fs.readdirSync(assetDir)) if (f.startsWith("designs_") && f !== asset && !f.includes(".tmp")) fs.rmSync(path.join(assetDir, f));
  move(path.join(assetDir, asset), bytes);
  const from = new Map<string, string[]>(); for (const k of kit) if (shared.has(k)) from.set(shared.get(k)!, [...(from.get(shared.get(k)!) ?? []), k]);
  const numbers = Object.fromEntries([...drawers].map(([type, { name }]) => { const n = numberOf.get(name)!; return [type, items.get(name)!.isFn ? n : -1 - n]; }));
  move(outFile, [
    listed, `// Newest input: ${newest}`,
    "// What the designs asset holds, and what the numbers in its tables stand for (tools/rows/designs.ts). Build output: edit src_world/designs/, not this.",
    'import type { PackedDesigns } from "../../src/rows.ts";',
    ...[...from].sort().map(([f, l]) => `import { ${l.sort().join(", ")} } from "${path.relative(assetDir, f)}";`),
    `export const PACKED_DESIGNS: PackedDesigns = { asset: ${JSON.stringify(asset)},`, `  tables: ${JSON.stringify(tables)},`, `  fields: ${JSON.stringify(fields)},`, `  methods: ${JSON.stringify(methods)},`,
    `  kit: [${kit.map((k) => `(): unknown => ${k}`).join(", ")}],`, `  designs: ${JSON.stringify(numbers)} };`, "",
  ].join("\n"));
  // (For a person who reads a number in an error: rows.ts rowFault. Nothing imports it.)
  move(path.join(assetDir, "designs-names.ts"), `// The number of each design, and where it is written.\n${[...numberOf].map(([name, n]) => { const { file, at } = items.get(name)!; return `// ${n} ${name} ${path.relative(sceneDir, file)}:${sources.get(file)!.getLineAndCharacterOfPosition(at).line + 1}\n`; }).join("")}`);
  console.error(`${path.relative(process.cwd(), outFile)} and ${asset}: ${drawers.size} designs with ${used.size - new Set([...drawers.values()].map((d) => d.name)).size} of their parts and constants in ${tables.length} tables, ${(bytes.length / 1e6).toFixed(2)} MB`);
}
