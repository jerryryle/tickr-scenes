// Test: what is drawn from the row tables (src/rows.ts, docs/building-tables.md) is what the designs draw. Three tools
// are built twice, with the designs as they are written and with the tables that the packer made of them, as in the
// scene, and all they draw must come out the same from both:
//   1. tools/rows/draw.ts draws the street buildings of every city, at most EACH of a type in a city, a few cities under snow
//      too. (make same ARGS="--rows ..." compares every one.)
//   2. tools/rows/chunks.ts draws whole chunks and dressings, for the cities in WHOLE: the themed ones and two others.
//   3. tools/rows/models.ts draws the goods, the themed cities' vehicles and what stands by the country roads.
//
// Then the packer must refuse the code that would do something else as rows, an error in a design must give the
// design's number, and tables written by hand to reach the engine's compiler, or a prototype, must all be refused.
//
//   make run TEST=rows [ARGS="port-ferryport ..."]     (all the buildings and the chunks of the cities named)
import { inflate } from "../src/inflate.ts";
import { ROW, ROW_MATH, ROW_PAIR } from "../src/rowcodes.ts";
import { openRows, RowTable, rowBump, rowDesign, rowSet } from "../src/rows.ts";
import type { CityHead } from "../src/cityfile.ts";
import { worldHeads } from "../src/worlddata.ts";

const proc = (globalThis as any).process, load = (m: string) => proc.getBuiltinModule(m);
const { execFile } = load("node:child_process"), fs = load("node:fs"), os = load("node:os"), zlib = load("node:zlib");
const DIR = "build/test/rows", EACH = 20, SNOWY = ["metro-empire-point", "metro-grand-central", "metro-new-harbor-city", "port-puget-point", "port-ferryport"];
const WHOLE = ["whimsy-fizzlebury", "victorian-ravensgate", "fair-futura", "popup-storybrook", "sketch-inkwell", "metro-new-harbor-city", "port-puget-point"];
let failed = false;
const fail = (s: string) => { failed = true; console.error(s); };

const run = (cmd: string, args: string[], env = {}): Promise<string> => new Promise((ok, no) => execFile(cmd, args, { maxBuffer: 1 << 30, env: { ...proc.env, ...env } }, (e: Error | null, out: string, err: string) => (e ? no(new Error(`${cmd} ${args.join(" ")}: ${err.slice(0, 2000) || e.message}`)) : ok(out))));

// ---- both ways ----
{
  const TOOLS = ["draw", "chunks", "models"];
  for (const d of ["code", "rows"]) for (const t of TOOLS) fs.mkdirSync(`${DIR}/${d}/${t}`, { recursive: true });
  for (const t of TOOLS) await Promise.all([["code", "--first", "src_world/designs/all.ts"], ["rows"]].map(async ([d, ...first]) => {
    const at = `${DIR}/${d}/${t}`;
    fs.writeFileSync(`${at}/scene.ts`, await run("node", ["../../scripts/flatten.ts", `tools/rows/${t}.ts`, "--root", "src", ...first]));
    await run("../../node_modules/.bin/esbuild", [`${at}/scene.ts`, "--bundle", "--platform=node", "--format=esm", "--log-level=error", "--alias:three@0.187.0=three", `--outfile=${at}/draw.mjs`]);
  }));
  const named: string[] = proc.argv.slice(2), ids = named.length ? named : Object.keys(worldHeads<CityHead>("cities"));
  const jobs = [["models", "none", "summer"], ...(named.length ? named : WHOLE).map((id) => ["chunks", id, "summer"]), ...ids.map((id) => ["draw", id, "summer"]), ...ids.filter((id) => SNOWY.includes(id)).map((id) => ["draw", id, "snow"])];
  const drawn: Record<string, number> = { draw: 0, chunks: 0, models: 0 };
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      const [tool, id, season] = job, [a, b] = (await Promise.all(["code", "rows"].map((d) => run("node", [`${DIR}/${d}/${tool}/draw.mjs`, id, "hash", season, ...(tool === "draw" && !named.length ? [String(EACH)] : [])])))).map((s) => JSON.parse(s) as [string, number, string][]);
      const off = new Map<string, number>(); a.forEach((x, i) => { if (x[2] !== b[i]?.[2]) off.set(x[0], (off.get(x[0]) ?? 0) + 1); });
      drawn[tool] += a.length;
      if (a.length !== b.length) fail(`${tool} ${id}, ${season}: ${a.length} drawn from the code and ${b.length} from the tables`);
      for (const [type, n] of off) fail(tool === "draw" ? `${id}, ${season}: ${n} buildings of type ${type} are drawn differently from their table` : `${id}, ${season}: ${type} is drawn differently from its table`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length >> 1)) }, work));
  for (const [t, what] of [["draw", "buildings"], ["chunks", "chunks and pieces of dressing"], ["models", "models"]]) if (!drawn[t] && !(t === "draw" && named.length)) fail(`no ${what} were drawn`);
  console.log(`${drawn.draw} buildings, ${drawn.chunks} chunks and pieces of dressing, and ${drawn.models} models drawn both ways`);
}

// ---- what the packer refuses: code that would do something else as rows ----
{
  const REFUSED = {
    "a var": "function f() { for (let i = 0; i < 3; i++) { var a = i; } return a; }",
    "a part in a loop's head that uses its count": "function f() { const o = []; for (let i = 0, g = () => i; i < 3; i++) o.push(g()); return o; }",
    "a field found by a call and changed by another": "function f(a, b) { a().x += b(); }",
    "a number past what a table holds": "const v = 1e999",
    "an enum": "function f() { enum E { A } return E.A; }",
  };
  const plain = "function f(l) { let n = 0; for (const [a, b = () => a] of l) for (let i = 0; i < a; i++) n += b(); return n; }";
  const said = JSON.parse(await run("node", ["--no-warnings", "--input-type=module", "-e", `import { marksOf } from "./tools/rows/table.ts"; import { Open } from "./tools/rows/encode.ts";
    console.log(JSON.stringify(${JSON.stringify([...Object.values(REFUSED), plain])}.map((t) => { try { marksOf(t); return "packed"; } catch (e) { return e instanceof Open ? "refused" : String(e); } })))`])) as string[];
  Object.keys(REFUSED).forEach((name, i) => { if (said[i] !== "refused") fail(`the packer does not refuse ${name}: ${said[i]}`); });
  if (said.at(-1) !== "packed") fail(`the packer refuses a plain design: ${said.at(-1)}`);
}

// ---- tables that mean harm ----
{
  const BAD = ["constructor", "__proto__", "prototype", "call", "apply", "bind", "__defineGetter__", "__lookupGetter__"], TEXT = ["a", "return 6 * 7", ...BAD, "const", "ructor", "__pro", "to__", "toString", "hasOwn"];
  const names = { fields: ["x", "length"], methods: ["join", "map", "assign"], kit: [() => Array, () => Object, () => String, () => (v: unknown) => v, () => rowSet] };
  const text = (s: string) => [ROW.TEXT, TEXT.indexOf(s)], int = (n: number) => [ROW.INT, n], call = (g: number[], ...a: number[][]) => [ROW.CALL, ...g, a.length, ...a.flat()], item = (o: number[], k: number[]) => [ROW.ITEM, ...o, ...k];
  const join = (a: string, b: string) => [ROW.PAIR, ...text(a), ...text(b)], list = (...a: number[][]) => [ROW.LIST, a.length, ...a.flat()], record = (k: number[], v: number[]) => [ROW.RECORD, 1, ROW.KEY_OF, ...k, ...v], kit = (i: number) => [ROW.KIT, i];
  const part = [ROW.PART, 0, 1, ROW.RETURN, ...int(1)], compile = (f: number[]) => call(call(f, text("return 6 * 7")));
  const method = (o: number[], m: number, ...a: number[][]) => [ROW.METHOD, m, ...o, a.length, ...a.flat()];
  // A key that turns into the text "a" the first time it is used and into `then` from the second on.
  const turning = (then: string) => call([ROW.PART, 1, 2, ROW.NONE, ROW.RETURN, ...record(text("toString"), [ROW.PART, 0, 1, ROW.RETURN, ROW.CHOICE, ROW.PAIR + ROW_PAIR.indexOf(">"), ROW.PUT, 1, 1, ROW.PAIR, ROW.OUTER, 1, 1, ...int(1), ...int(1), ...text(then), ...text("a")])], int(0));
  const cases: Record<string, number[]> = {
    "a text's constructor's constructor": compile(item(item(text("a"), text("constructor")), text("constructor"))),
    "the same, joined as it runs": compile(item(item(text("a"), join("const", "ructor")), join("const", "ructor"))),
    "a name joined by a list": compile(item(part, method(list(text("const"), text("ructor")), 0, [ROW.TEXT, TEXT.length]))),
    "a part's constructor": compile(item(part, text("constructor"))),
    "a kit function's constructor": compile(item(kit(3), text("constructor"))),
    "a name in a list, which turns to text": compile(item(part, list(text("constructor")))),
    "Array's prototype": item(kit(0), text("prototype")),
    "a list's __proto__": item(list(), text("__proto__")),
    "a record's __proto__, joined": item([ROW.RECORD, 0], join("__pro", "to__")),
    "a record made with a __proto__": record(text("__proto__"), kit(0)),
    "a record's own entry called constructor": record(text("constructor"), int(1)),
    "?.[] with constructor": compile([ROW.ITEM_IF, ...part, ...text("constructor")]),
    "a part's call": call(item(part, text("call"))),
    "a part's bind": call(item(part, text("bind"))),
    "a part's apply": call(item(part, text("apply"))),
    "rowSet on a prototype": call(kit(4), list(), text("__proto__"), kit(0)),
    "a field past the list": [ROW.FIELD, 200, ...list()],
    "a method past the list": [ROW.METHOD, 200, ...list(), 0],
    "an outside name past the list": [ROW.KIT, 99],
    "a Math name past the list": [ROW.MATH_FN, ROW_MATH.length],
    "a code there is none for": [79, 0],
    "a row for a value": [ROW.COUNT, 0],
    "a value for a row": [ROW.PART, 0, 1, ROW.TRUE],
    "a count that never ends": call([ROW.PART, 0, 1, ROW.COUNT, 0, ROW.TRUE, ROW.TRUE, ROW.NONE, ROW.DO, ROW.TRUE]),
  };
  const open = (code: number[]) => {
    const json = new TextEncoder().encode(JSON.stringify({ num: [0.5], text: TEXT, kit: [0, 1, 2, 3, 4], starts: [0] })), raw = Uint8Array.from([...json, ...code]), packed = new Uint8Array(zlib.deflateRawSync(raw));
    if (inflate(packed, raw.length).some((b, i) => b !== raw[i])) fail("a table did not unpack as it was packed");
    openRows({ asset: "", tables: [], designs: {}, ...names }, packed);
    return new RowTable({ at: 0, packed: packed.length, size: raw.length, json: json.length, first: 0 }).read(0);
  };
  const refused = (name: string, go: () => unknown) => { let got: unknown; try { got = go(); } catch { return; } fail(`not refused: ${name} gave ${typeof got === "function" ? "a function" : JSON.stringify(got)}`); };
  if (open(call([ROW.PART, 2, 3, ROW.NONE, ROW.NONE, ROW.RETURN, ROW.PAIR, ROW.LOCAL, 1, ROW.LOCAL, 2], int(3), int(4))) !== 7) fail("a plain table does not add 3 and 4");
  // (A part that reads a field of nothing, called as a design is.)
  {
    const json = new TextEncoder().encode(JSON.stringify({ num: [], text: [], kit: [], starts: [0] })), raw = Uint8Array.from([...json, ROW.PART, 0, 1, ROW.RETURN, ROW.FIELD, 0, ROW.UNDEFINED]), bytes = new Uint8Array(zlib.deflateRawSync(raw));
    openRows({ asset: "", tables: [{ at: 0, packed: bytes.length, size: raw.length, json: json.length, first: 0 }], designs: {}, ...names }, bytes);
    let said = "nothing"; try { rowDesign(0)(); } catch (e) { said = (e as Error).message; }
    if (!said.startsWith("design 0: ")) fail(`an error in a design does not give its number: ${said}`);
  }
  // Counts to 9: goes on at 1, leaves the inner loop at 2 and returns from inside it at 3, having added up what is left.
  {
    const name = (i: number) => [ROW.LOCAL, i], is = (n: number) => [ROW.PAIR + ROW_PAIR.indexOf("==="), ...name(1), ...int(n)], when = (n: number, ...row: number[]) => [ROW.IF, ...is(n), ...row];
    const loop = [ROW.COUNT, 1, ROW.LET, 1, ...int(0), ROW.PAIR + ROW_PAIR.indexOf("<"), ...name(1), ...int(9), ROW.STEP, 0, 1, 0, ROW.NONE, ROW.GROUP, 4, ...when(1, ROW.CONTINUE), ROW.EACH, ...list(int(5), int(6)), ROW.NONE, ROW.NAME, 3, ROW.GROUP, 3, ...when(2, ROW.BREAK), ...when(3, ROW.RETURN, ...name(2)), ROW.DO, ROW.PUT, 0, 2, ROW.PAIR, ...name(2), ...name(3), ...when(8, ROW.BREAK), ROW.DO, ROW.TRUE];
    const got = open(call([ROW.PART, 0, 4, ROW.GROUP, 2, ROW.LET, 2, ...int(0), ...loop])); if (got !== 11) fail(`a table's loops leave off at ${got}, not at 11`);
  }
  // (Such a key names the record's own entry, whatever it would turn into next.)
  for (const k of ["constructor", "__proto__"]) if (open(item(record(text("a"), kit(0)), turning(k))) !== Array) fail(`a key that turns into ${k} once it is checked reaches past the record's own entry`);
  for (const [name, code] of Object.entries(cases)) refused(name, () => open(code));
  // Tables that put a check of their own in place of the reader's, then read what a record inherits.
  {
    const owns = Object.hasOwn, yes = [ROW.PART, 0, 1, ROW.RETURN, ROW.TRUE], then = (first: number[]) => [ROW.PAIR + ROW_PAIR.indexOf(","), ...first, ...item([ROW.RECORD, 0], text("constructor"))];
    const swaps = { rowSet: call(kit(4), kit(1), text("hasOwn"), yes), "Object.assign": method(kit(1), 2, kit(1), record(text("hasOwn"), yes)) };
    for (const [how, code] of Object.entries(swaps)) { try { refused(`Object.hasOwn replaced by ${how}`, () => open(then(code))); if (Object.hasOwn === owns) fail(`${how} did not replace Object.hasOwn, so nothing was tried`); } finally { Object.hasOwn = owns; } }
  }
  for (const k of BAD) { refused(`rowSet ${k}`, () => rowSet({}, k, 1)); refused(`rowBump ${k}`, () => rowBump({}, k, 1)); }
  refused("rowSet by a list", () => rowSet({}, ["constructor"], 1));
  console.log(`${Object.keys(cases).length} tables that mean harm`);
}
if (failed) proc.exit(1);
