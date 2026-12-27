// Test: the street buildings drawn from their row tables (src/rows.ts, docs/building-tables.md) are the ones their
// designs draw. The drawing check (tools/rows/draw.ts) is built twice, from the designs as they are written and
// with the designs moved into tables as in the finished scene, and every such building of every city must come out
// the same from both, a few cities under snow too. Where one differs, tools/rows/faults.ts names the function.
//
// Then tables written by hand to reach the engine's compiler, or a prototype, must all be refused.
//
//   make run TEST=rows [ARGS="port-ferryport ..."]     (the cities named, or all of them)
import { inflate } from "../src/inflate.ts";
import { ROW, ROW_MATH, ROW_PAIR } from "../src/rowcodes.ts";
import { ROW_FIELDS, ROW_KIT, ROW_METHODS, RowTable, rowBump, rowSet, setRowBytes } from "../src/rows.ts";
import type { CityHead } from "../src/cityfile.ts";
import { worldHeads } from "../src/worlddata.ts";

const proc = (globalThis as any).process, load = (m: string) => proc.getBuiltinModule(m);
const { execFile, execFileSync } = load("node:child_process"), fs = load("node:fs"), os = load("node:os"), zlib = load("node:zlib");
const DIR = "build/test/rows", SNOWY = ["metro-empire-point", "metro-grand-central", "metro-new-harbor-city", "port-puget-point", "port-ferryport"];
let failed = false;
const fail = (s: string) => { failed = true; console.error(s); };

// ---- both ways ----
{
  const run = (cmd: string, args: string[], env = {}): Promise<string> => new Promise((ok, no) => execFile(cmd, args, { maxBuffer: 1 << 30, env: { ...proc.env, ...env } }, (e: Error | null, out: string, err: string) => (e ? no(new Error(`${cmd} ${args.join(" ")}: ${err.slice(0, 2000) || e.message}`)) : ok(out))));
  for (const d of ["code", "rows"]) fs.mkdirSync(`${DIR}/${d}`, { recursive: true });
  const flat = `${DIR}/code/scene.ts`, bundle = (d: string) => run("../../node_modules/.bin/esbuild", [`${DIR}/${d}/scene.ts`, "--bundle", "--platform=node", "--format=esm", "--log-level=error", "--alias:three@0.187.0=three", `--outfile=${DIR}/${d}/draw.mjs`]);
  fs.writeFileSync(flat, execFileSync("node", ["../../scripts/flatten.ts", "tools/rows/draw.ts", "--root", "src"], { maxBuffer: 1 << 30 }));
  await Promise.all([bundle("code"), run("node", ["--no-warnings", "tools/rows/build.ts", flat, `${DIR}/rows/scene.ts`, `${DIR}/rows/world`]).then(() => bundle("rows"))]);
  const named: string[] = proc.argv.slice(2), ids = named.length ? named : Object.keys(worldHeads<CityHead>("cities"));
  const jobs = [...ids.map((id) => [id, "summer"]), ...ids.filter((id) => SNOWY.includes(id)).map((id) => [id, "snow"])];
  let drawn = 0;
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      const [id, season] = job, [a, b] = (await Promise.all(["code", "rows"].map((d) => run("node", [`${DIR}/${d}/draw.mjs`, id, "hash", season], { ROWS_DIR: `${DIR}/rows/world` })))).map((s) => JSON.parse(s) as [string, number, string][]);
      const off = new Map<string, number>(); a.forEach((x, i) => { if (x[2] !== b[i]?.[2]) off.set(x[0], (off.get(x[0]) ?? 0) + 1); });
      drawn += a.length;
      for (const [type, n] of off) fail(`${id}, ${season}: ${n} buildings of type ${type} are drawn differently from their table`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length >> 1)) }, work));
  if (!drawn) fail("no buildings were drawn");
  console.log(`${drawn} buildings drawn both ways`);
}

// ---- tables that mean harm ----
{
  const BAD = ["constructor", "__proto__", "prototype", "call", "apply", "bind", "__defineGetter__", "__lookupGetter__"], TEXT = ["a", "return 6 * 7", ...BAD, "const", "ructor", "__pro", "to__", "toString", "hasOwn"];
  ROW_FIELDS.push("x", "length"); ROW_METHODS.push("join", "map", "assign"); ROW_KIT.push(() => Array, () => Object, () => String, () => (v: unknown) => v, () => rowSet);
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
    setRowBytes(packed);
    return new RowTable({ at: 0, packed: packed.length, size: raw.length, json: json.length, first: 0 }).read(0);
  };
  const refused = (name: string, go: () => unknown) => { let got: unknown; try { got = go(); } catch { return; } fail(`not refused: ${name} gave ${typeof got === "function" ? "a function" : JSON.stringify(got)}`); };
  if (open(call([ROW.PART, 2, 3, ROW.NONE, ROW.NONE, ROW.RETURN, ROW.PAIR, ROW.LOCAL, 1, ROW.LOCAL, 2], int(3), int(4))) !== 7) fail("a plain table does not add 3 and 4");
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
