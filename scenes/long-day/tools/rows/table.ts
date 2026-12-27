// Writes designs as row tables: each design's marks (close.ts, encode.ts), and the asset that holds them all.
import * as crypto from "node:crypto";
import { stripTypeScriptTypes } from "node:module";
import { deflateRawSync } from "node:zlib";
import ts from "typescript";
import { inflate } from "../../src/inflate.ts";
import { ROW_BARRED } from "../../src/rowcodes.ts";
import { close, parseJs } from "./close.ts";
import { encode } from "./encode.ts";
import type { ListName, Mark } from "./encode.ts";

// A function or a constant of the designs, by its declaration's text. Throws close.ts Open where the rows have no form for it.
// (Node takes the types out and leaves the rest as it was. esbuild would rename a local that some other name of
// the scene matches, and a design would then differ from one build to another.)
export function marksOf(text: string, isFn: boolean): Mark[] {
  const js = stripTypeScriptTypes(text);
  return encode((parseJs(isFn ? close(js) : js).statements[0] as ts.VariableStatement).declarationList.declarations[0].initializer!);
}

export interface Design { name: string; isFn: boolean; marks: Mark[] }
export interface Place { at: number; packed: number; size: number; json: number; first: number }   // (src/rows.ts RowPlace)
export interface Packed { asset: string; bytes: Buffer; tables: Place[]; fields: string[]; methods: string[]; kit: string[]; numberOf: Map<string, number> }

// Each list's entries, the most used first, and each one's place.
function ranked(lists: ListName[], from: Iterable<Mark[]>) {
  const uses = new Map<string | number, number>();
  for (const m of from) for (const k of m) if ("list" in k && lists.includes(k.list)) uses.set(k.of, (uses.get(k.of) ?? 0) + 1);
  const order = [...uses].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return { order, at: new Map(order.map((k, i) => [k, i])) };
}

// One table for each file's designs, so a city unpacks those it draws from. A name that is no design's is the kit's.
// `apart`: a design reaches every other through the kit list too (tools/rows/faults.ts).
export function pack(files: Iterable<Design[]>, apart = false): Packed {
  const groups = [...files], all = groups.flat(), marks = all.map((o) => o.marks), numberOf = new Map(all.map((o, i) => [o.name, i])), inside = (k: string) => (apart ? undefined : numberOf.get(k));
  const fields = ranked(["field"], marks), methods = ranked(["method"], marks), kit = ranked(["kit"], marks);
  const kitNames = kit.order.filter((k) => inside(k as string) === undefined) as string[], kitAt = new Map(kitNames.map((k, i) => [k, i]));
  for (const k of [...fields.order, ...methods.order, ...kitNames]) if (ROW_BARRED.test(k as string)) throw new Error(`rows: a table would name ${k}`);
  const tables: Place[] = [], chunks: Uint8Array[] = []; let at = 0, first = 0;
  for (const own of groups) {
    const mine = own.map((o) => o.marks), num = ranked(["num"], mine), text = ranked(["text"], mine), out = ranked(["kit"], mine), code: number[] = [], starts: number[] = [];
    const place = { num, text, kit: out, field: fields, method: methods };
    for (const m of mine) {
      starts.push(code.length);
      for (const k of m) {
        const v = "n" in k ? k.n : place[k.list].at.get(k.of)!;
        if (v < 224) code.push(v); else { if (v - 224 >= 1 << 13) throw new Error(`rows: ${v} is past what two bytes hold`); code.push(224 + ((v - 224) >> 8), (v - 224) & 255); }
      }
    }
    const outside = out.order.map((k) => { const u = inside(k as string); return u === undefined ? kitAt.get(k as string)! : -1 - (u * 2 + (all[u].isFn ? 0 : 1)); });
    const json = Buffer.from(JSON.stringify({ num: num.order, text: text.order, kit: outside, starts })), raw = Buffer.concat([json, Uint8Array.from(code)]), packed = deflateRawSync(raw, { level: 9, memLevel: 9 });
    if (!raw.equals(inflate(packed, raw.length))) throw new Error("rows: a table did not unpack as it was packed");
    tables.push({ at, packed: packed.length, size: raw.length, json: json.length, first }); chunks.push(packed); at += packed.length; first += own.length;
  }
  const bytes = Buffer.concat(chunks);
  return { asset: `designs_${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`, bytes, tables, fields: fields.order as string[], methods: methods.order as string[], kit: kitNames, numberOf };
}
