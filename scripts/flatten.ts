// Flatten a scene's ES modules into the single scene.ts that tickr runs, keeping it TypeScript.
//
//   node scripts/flatten.ts <entry.ts> [--root <dir>] [--first <file.ts>] [--define NAME=VALUE ...] [--define-file <file>] [--strip-comments] > scene.ts
//
// tickr stores a scene as one source file that may import only npm packages, and every standard
// bundler emits JavaScript. This does the one thing they don't: starting at the entry, it
// follows relative imports in the order ES modules run (each module after the modules it
// imports for values; modules imported for types only come last), drops relative imports and `export` modifiers, and joins the modules under one
// `// ==== <file> ====` banner each. Package imports are hoisted to the top, unchanged.
//
// Because the modules end up in one scope, the rules are: no two modules declare the same
// top-level name; local imports name things as declared (no `as`, `* as` or default imports);
// only the entry has `export default`. --define replaces the value of a top-level
// `const NAME = ...;` (for test builds); --define-file reads one NAME=VALUE a line from a file, for
// values a shell would mangle (JSON). --first names a module that runs before the entry, with what it
// imports, as if the entry imported it first. --root sets the directory banners are relative to.
// --strip-comments leaves the modules' comments out, and the lines that held nothing else, for a
// scene that must fit tickr's cap on its source; the banners stay. Sources
// a build step writes (long-day's packed world) are the Makefile's to have written first.
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import ts from "typescript";

const fail = (msg: string): never => {
  console.error(`flatten: ${msg}`);
  process.exit(1);
};

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: { root: { type: "string" }, first: { type: "string" }, define: { type: "string", multiple: true, default: [] }, "define-file": { type: "string" }, "strip-comments": { type: "boolean", default: false } },
});
if (positionals.length !== 1) fail("usage: node scripts/flatten.ts <entry.ts> [--root dir] [--first file.ts] [--define NAME=VALUE] [--define-file file]");
if (opts["define-file"]) opts.define.push(...fs.readFileSync(opts["define-file"], "utf8").split("\n").filter((l) => l.trim()));
const entry = path.resolve(positionals[0]);
const root = path.resolve(opts.root ?? path.dirname(entry));

interface Module { file: string; body: string }
const order: Module[] = [];
const state = new Map<string, "visiting" | "done">();
const packageImports = new Map<string, string>();   // import line -> first module using it
const declaredBy = new Map<string, string>();       // top-level name -> module
// Modules imported for types only: ES modules don't run them for that import, so they don't order
// the modules here either. Each is visited after everything imported for values (types are
// declared before use wherever they are in the file).
const typeOnly: [string, string][] = [];

const where = (sf: ts.SourceFile, node: ts.Node) =>
  `${path.relative(process.cwd(), sf.fileName)}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

function visit(file: string, from?: string) {
  if (state.get(file) === "done") return;
  if (state.get(file) === "visiting") return;   // a cycle: like ES modules, the first visit wins
  if (!fs.existsSync(file)) fail(`${from ?? "entry"} imports ${file}, which does not exist`);
  state.set(file, "visiting");
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const lineOf = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line;
  const dropLines = new Set<number>();
  const cuts: [number, number][] = [];

  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s)) {
      const spec = (s.moduleSpecifier as ts.StringLiteral).text;
      for (let l = lineOf(s.getStart()); l <= lineOf(s.getEnd()); l++) dropLines.add(l);
      if (!spec.startsWith(".")) {
        const line = s.getText();
        if (!packageImports.has(line)) packageImports.set(line, file);
        continue;
      }
      const c = s.importClause;
      const nb = c?.namedBindings;
      if (c?.name || (nb && ts.isNamespaceImport(nb)) || (nb && nb.elements.some((e) => e.propertyName)))
        fail(`${where(sf, s)}: local imports must name things as declared (no default, \`* as\` or \`as\`)`);
      const target = path.resolve(path.dirname(file), spec), by = path.relative(process.cwd(), file);
      const types = !!c && (c.isTypeOnly || (!!nb && ts.isNamedImports(nb) && nb.elements.length > 0 && nb.elements.every((e) => e.isTypeOnly)));
      if (types) typeOnly.push([target, by]); else visit(target, by);
      continue;
    }
    if (ts.isExportAssignment(s) && !s.isExportEquals) {
      if (file !== entry) fail(`${where(sf, s)}: only the entry module may \`export default\``);
      continue;
    }
    if (ts.isExportDeclaration(s) || ts.isExportAssignment(s))
      fail(`${where(sf, s)}: export declarations directly instead of \`${s.getText().split("\n")[0]}\``);
    const mods = (ts.canHaveModifiers(s) && ts.getModifiers(s)) || [];
    const exp = mods.find((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (exp && mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
      if (file !== entry) fail(`${where(sf, s)}: only the entry module may \`export default\``);
    } else if (exp) {
      let end = exp.getEnd();
      while (text[end] === " ") end++;
      cuts.push([exp.getStart(), end]);
    }
    for (const name of declaredNames(s)) {
      const prev = declaredBy.get(name);
      if (prev && prev !== file) fail(`${where(sf, s)}: top-level ${name} is also declared in ${path.relative(process.cwd(), prev)}`);
      declaredBy.set(name, file);
    }
  }

  let out = opts["strip-comments"] ? blankComments(sf, text) : text;
  for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b);
  const lines = out.split("\n");
  for (const l of [...dropLines].filter((l) => !dropLines.has(l + 1)))
    if (lines[l + 1] === "") dropLines.add(l + 1);   // the blank line after an import block
  let kept = lines.filter((_, i) => !dropLines.has(i));
  if (opts["strip-comments"]) {
    // (A line a string or template literal spans is part of its text, so it stays as it is.)
    const inLiteral = literalLines(kept.join("\n"));
    kept = kept.map((l, i) => inLiteral.has(i) ? l : l.trimEnd()).filter((l, i) => l || inLiteral.has(i));
  }
  order.push({ file, body: kept.join("\n").trimEnd() });
  state.set(file, "done");
}

// blankComments turns every comment in a module into spaces, keeping its line breaks, so that
// positions and line numbers stay as parsed. The comments are the trivia before each token, those
// ending the previous token's line and those on the lines after, as the parser found them (so a
// `//` in a string, a template or a regex is left alone).
function blankComments(sf: ts.SourceFile, text: string): string {
  const ranges = new Map<number, number>();
  const leaf = (n: ts.Node) => {
    if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const kids = n.getChildren(sf);
    if (kids.length) { kids.forEach(leaf); return; }
    for (const r of [...ts.getTrailingCommentRanges(text, n.pos) ?? [], ...ts.getLeadingCommentRanges(text, n.pos) ?? []]) ranges.set(r.pos, r.end);
  };
  leaf(sf);
  let out = "", at = 0;
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    out += text.slice(at, a) + text.slice(a, b).replace(/[^\n]/g, " ");
    at = b;
  }
  return out + text.slice(at);
}

// literalLines gives the numbers of the lines that a string or template literal spanning more than
// one line covers, from its first line to its last.
function literalLines(text: string): Set<number> {
  const sf = ts.createSourceFile("lines.ts", text, ts.ScriptTarget.Latest, true), lines = new Set<number>();
  const literal = new Set([ts.SyntaxKind.StringLiteral, ts.SyntaxKind.NoSubstitutionTemplateLiteral, ts.SyntaxKind.TemplateHead,
    ts.SyntaxKind.TemplateMiddle, ts.SyntaxKind.TemplateTail]);
  const visit = (n: ts.Node) => {
    if (literal.has(n.kind)) {
      const a = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line, b = sf.getLineAndCharacterOfPosition(n.end).line;
      for (let l = a; l <= b && b > a; l++) lines.add(l);
    }
    n.getChildren(sf).forEach(visit);
  };
  visit(sf);
  return lines;
}

function declaredNames(s: ts.Statement): string[] {
  const binding = (n: ts.BindingName): string[] => ts.isIdentifier(n) ? [n.text]
    : n.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : binding(e.name)));
  if (ts.isVariableStatement(s)) return s.declarationList.declarations.flatMap((d) => binding(d.name));
  if (ts.isFunctionDeclaration(s) && s.name && !s.body) return [];   // overload signatures
  if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isInterfaceDeclaration(s) ||
       ts.isTypeAliasDeclaration(s) || ts.isEnumDeclaration(s)) && s.name) return [s.name.text];
  return [];
}

if (opts.first) visit(path.resolve(opts.first), "--first");
visit(entry);
for (let i = 0; i < typeOnly.length; i++) visit(...typeOnly[i]);

let code = [
  `// Generated from ${path.relative(process.cwd(), root) || "."}/ by scripts/flatten.ts: edit the modules, not this file.`,
  ...packageImports.keys(),
  "",
  ...order.map((m) => `// ==== ${path.relative(root, m.file)} `.padEnd(79, "=") + "\n" + m.body + "\n"),
].join("\n");

for (const d of opts.define) {
  const eq = d.indexOf("=");
  if (eq < 1) fail(`--define needs NAME=VALUE, got ${d}`);
  const name = d.slice(0, eq), raw = d.slice(eq + 1);
  const value = /^(-?\d+(\.\d+)?|true|false|".*")$/.test(raw) ? raw : JSON.stringify(raw);
  const re = new RegExp(`^(const ${name}\\b(?:\\s*:[^=]+)?\\s*=\\s*)[^;]*;`, "gm");
  const hits = code.match(re)?.length ?? 0;
  if (hits !== 1) fail(`--define ${name}: expected one top-level \`const ${name} = ...;\`, found ${hits}`);
  code = code.replace(re, (_, head: string) => `${head}${value};`);   // (a function: a `$` in the value stays as it is)
}
process.stdout.write(code);
