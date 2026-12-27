// Draws the street buildings from tables (docs/building-tables.md). The designs are written as TypeScript in
// src_world/designs/. The packer turns each into rows in the designs asset, and the drawing functions that designs
// share, the kit, are the scene's own code (src/kit/). This file reads the rows.
//
// A design is read once, the first time a building of it is drawn, into functions made of the fixed ones below,
// which are kept for the next building until forgetRows. Nothing in a table is ever compiled. A row holds only
// numbers, and what they stand for is listed in the scene (PackedDesigns).
import { setDesigns } from "./designs.ts";
import { inflate } from "./inflate.ts";
import { ROW, ROW_BARRED, ROW_MATH } from "./rowcodes.ts";

export interface RowPlace { at: number; packed: number; size: number; json: number; first: number }   // where a table lies in the asset, its size there and unpacked, the length of its lists' JSON, and its first design's number
// What the packer writes for the scene beside the asset (tools/rows/designs.ts, build/world/designs-packed.ts).
export interface PackedDesigns {
  asset: string; tables: RowPlace[];
  fields: string[]; methods: string[];   // the fields and methods a row may name
  kit: (() => unknown)[];                // what a design uses of the scene's code
  designs: Record<string, number>;       // each design's number by its name: a function's, or below 0 a constant's (-1 - the number)
}
let packed: PackedDesigns = { asset: "", tables: [], fields: [], methods: [], kit: [], designs: {} }, rowBytes: Uint8Array = new Uint8Array();
export function openRows(P: PackedDesigns, bytes: Uint8Array) { packed = P; rowBytes = bytes; forgetRows(); }
// Has every design drawn from its table, as the scene does (main.ts, when it starts).
export function useRows(P: PackedDesigns, bytes: Uint8Array) {
  openRows(P, bytes);
  const all = new Map(Object.entries(P.designs)), drawers = new Map([...all].filter(([, n]) => n >= 0).map(([name, n]) => [name, rowDesign(n)]));
  setDesigns((name) => drawers.get(name) ?? (all.has(name) ? rowConstant(-1 - all.get(name)!) : undefined));
}

type RowFrame = any[];                     // a part's values: place 0 is the frame outside it, then its inputs and names
type RowValue = (f: RowFrame) => any;
type RowStep = (f: RowFrame) => 0 | 1 | 2 | 3;   // 1 to leave the loop, 2 to go on to its next turn, 3 once the part has returned
type RowTaker = (f: RowFrame, v: any) => void;   // a pattern: puts a value's pieces in their places
type RowFn = (...a: any[]) => any;

const rowTables = new Map<RowPlace, RowTable>(), rowParts = new Map<number, RowFn>(), rowConstants = new Map<number, unknown>();
// Lets go of every design read so far, for when the scene moves to another city. The next building of one reads it again.
export function forgetRows() { rowTables.clear(); rowParts.clear(); rowConstants.clear(); }
function rowTableOf(design: number): RowTable {
  let place = packed.tables[0]; for (const p of packed.tables) if (p.first <= design) place = p;
  let T = rowTables.get(place); if (!T) rowTables.set(place, T = new RowTable(place));
  return T;
}
// A design's drawing function: it reads the design when it is first called.
export const rowDesign = (design: number): RowFn => (...a) => {
  try { let f = rowParts.get(design); if (!f) rowParts.set(design, f = rowTableOf(design).read(design) as RowFn); return f(...a); } catch (e) { throw rowFault(e, design); }
};
// What a design throws, with the number of the innermost design it came from. build/world/designs-names.ts says which design that is.
const rowFault = (e: unknown, design: number) => {
  if (e instanceof Error && !e.message.startsWith("design ")) { const said = `design ${design}: `; e.message = said + e.message; e.stack = said + e.stack; }
  return e;
};
function rowConstant(design: number): unknown {
  if (!rowConstants.has(design)) try { rowConstants.set(design, rowTableOf(design).read(design)); } catch (e) { throw rowFault(e, design); }
  return rowConstants.get(design);
}

// ---- what a table calls to change a field, or a few characters of a text (tools/rows/encode.ts) ----
const rowKey = (k: unknown): any => { if (typeof k === "number" || (typeof k === "string" && !ROW_BARRED.test(k))) return k; throw new Error("rows: no such key"); };
export const rowSet = (o: any, k: unknown, v: any) => (o[rowKey(k)] = v);
export const rowBump = (o: any, k: unknown, by: number) => { const key = rowKey(k), v = o[key]; o[key] = v + by; return v; };
export const rowSwap = (s: string, from: string, to: string) => [...s].map((c) => (from.includes(c) ? to : c)).join("");

// A place in a list or a text by number, or a record's own entry by name. What an object inherits is out of reach.
// (Any other key is made a text once, since one with a toString of its own could name something else at each use.)
// (The engine's own check, kept as the scene loads: Object is in the kit, so a table could put another in its place.)
const rowOwns = Object.hasOwn;
const rowItem = (o: any, by: any) => {
  if (typeof by === "number") return o[by];
  const k = typeof by === "string" ? by : String(by);
  if (typeof o === "object" && o !== null && rowOwns(o, k)) return o[k];
  if (o === null || o === undefined || k in Object(o)) throw new Error("rows: no such item");
  return undefined;
};
const ROW_TURNS = 1e6;   // the most turns of a counted loop: the longest, New Harbor City's great halo, makes 18,252
const ROW_PAIRS: ((a: RowValue, b: RowValue) => RowValue)[] = [
  (a, b) => (f) => a(f) + b(f), (a, b) => (f) => a(f) - b(f), (a, b) => (f) => a(f) * b(f), (a, b) => (f) => a(f) / b(f), (a, b) => (f) => a(f) % b(f), (a, b) => (f) => a(f) ** b(f),
  (a, b) => (f) => a(f) < b(f), (a, b) => (f) => a(f) > b(f), (a, b) => (f) => a(f) <= b(f), (a, b) => (f) => a(f) >= b(f),
  (a, b) => (f) => a(f) === b(f), (a, b) => (f) => a(f) !== b(f), (a, b) => (f) => a(f) == b(f), (a, b) => (f) => a(f) != b(f),
  (a, b) => (f) => a(f) & b(f), (a, b) => (f) => a(f) | b(f), (a, b) => (f) => a(f) ^ b(f), (a, b) => (f) => a(f) << b(f), (a, b) => (f) => a(f) >> b(f), (a, b) => (f) => a(f) >>> b(f),
  (a, b) => (f) => (a(f), b(f)),
];
interface RowList { of: RowValue[]; spread: boolean[] | null }   // `spread`: which of them are lists to be joined in, where any is

export class RowTable {
  private readonly code: Uint8Array;
  private readonly num: number[];
  private readonly text: string[];
  private readonly kit: number[];   // outside names: a place in the kit, or below 0 another design's number (rowKitOf)
  private readonly starts: number[];
  private readonly first: number;
  private p = 0;
  constructor(place: RowPlace) {
    const all = inflate(rowBytes.subarray(place.at, place.at + place.packed), place.size), lists = JSON.parse(new TextDecoder().decode(all.subarray(0, place.json)));
    this.code = all.subarray(place.json); this.num = lists.num; this.text = lists.text; this.kit = lists.kit; this.starts = lists.starts; this.first = place.first;
  }
  read(design: number): unknown {
    const was = this.p; this.p = this.starts[design - this.first];   // (one design may read another's constant half way through)
    const v = this.value()([]); this.p = was;
    return v;
  }
  private n() { const b = this.code[this.p++]; return b < 224 ? b : 224 + ((b - 224) << 8) + this.code[this.p++]; }
  private at<T>(list: readonly T[]): T { const i = this.n(); if (i >= list.length) throw new Error("rows: no such name"); return list[i]; }
  private next(code: number) { if (this.code[this.p] !== code) return false; this.p++; return true; }
  private outside(): unknown {
    const e = this.at(this.kit);
    if (e >= 0) return packed.kit[e]();
    const u = -1 - e; return u & 1 ? rowConstant(u >> 1) : rowDesign(u >> 1);
  }

  // ---- lists and calls ----
  private list(): RowList {
    const n = this.n(), of: RowValue[] = [], spread: boolean[] = [];
    for (let i = 0; i < n; i++) { spread.push(this.next(ROW.SPREAD)); of.push(this.value()); }
    return { of, spread: spread.includes(true) ? spread : null };
  }
  private made({ of, spread }: RowList): (f: RowFrame) => any[] {
    const n = of.length, [a, b, c] = of;
    if (spread) return (f) => { const o: any[] = []; for (let i = 0; i < n; i++) if (spread[i]) o.push(...of[i](f)); else o.push(of[i](f)); return o; };
    if (n === 0) return () => []; if (n === 1) return (f) => [a(f)]; if (n === 2) return (f) => [a(f), b(f)]; if (n === 3) return (f) => [a(f), b(f), c(f)];
    return (f) => { const o: any[] = []; for (let i = 0; i < n; i++) o.push(of[i](f)); return o; };
  }
  // (Each length of a call has a function of its own: most of a building's time goes into calls, and a list of
  // what each is given would be made only to be thrown away.)
  private call(g: RowValue, L: RowList): RowValue {
    const [a, b, c, d, e, h, i, j, k, l] = L.of;
    if (!L.spread) switch (L.of.length) {
      case 0: return (f) => g(f)();
      case 1: return (f) => g(f)(a(f));
      case 2: return (f) => g(f)(a(f), b(f));
      case 3: return (f) => g(f)(a(f), b(f), c(f));
      case 4: return (f) => g(f)(a(f), b(f), c(f), d(f));
      case 5: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f));
      case 6: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f), h(f));
      case 7: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f), h(f), i(f));
      case 8: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f), h(f), i(f), j(f));
      case 9: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f), h(f), i(f), j(f), k(f));
      case 10: return (f) => g(f)(a(f), b(f), c(f), d(f), e(f), h(f), i(f), j(f), k(f), l(f));
    }
    const all = this.made(L); return (f) => g(f)(...all(f));
  }
  private method(): RowValue {
    const k = this.at(packed.methods), o = this.value(), L = this.list(), [a, b, c] = L.of;
    if (!L.spread) switch (L.of.length) {
      case 0: return (f) => o(f)[k]();
      case 1: return (f) => o(f)[k](a(f));
      case 2: return (f) => o(f)[k](a(f), b(f));
      case 3: return (f) => o(f)[k](a(f), b(f), c(f));
    }
    const all = this.made(L); return (f) => { const t = o(f); return t[k](...all(f)); };
  }
  private place(): [(f: RowFrame) => RowFrame, number] {
    const out = this.n(), at = this.n();
    return [out === 0 ? (f) => f : out === 1 ? (f) => f[0] : (f) => { for (let i = 0; i < out; i++) f = f[0]; return f; }, at];
  }

  // ---- values ----
  private value(): RowValue {
    const code = this.code[this.p++];
    if (code >= ROW.PAIR) { const a = this.value(), b = this.value(); return ROW_PAIRS[code - ROW.PAIR](a, b); }
    switch (code) {
      case ROW.NUM: { const v = this.at(this.num); return () => v; }
      case ROW.INT: { const v = this.n(); return () => v; }
      case ROW.TEXT: { const v = this.at(this.text); return () => v; }
      case ROW.TRUE: return () => true;
      case ROW.FALSE: return () => false;
      case ROW.NULL: return () => null;
      case ROW.UNDEFINED: return () => undefined;
      case ROW.LOCAL: { const s = this.n(); return (f) => f[s]; }
      case ROW.OUTER: { const [o, s] = this.place(); return (f) => o(f)[s]; }
      case ROW.KIT: { const v = this.outside(); return () => v; }
      case ROW.FIELD: { const k = this.at(packed.fields), o = this.value(); return (f) => o(f)[k]; }
      case ROW.FIELD_IF: { const k = this.at(packed.fields), o = this.value(); return (f) => o(f)?.[k]; }
      case ROW.ITEM: { const o = this.value(), k = this.value(); return (f) => rowItem(o(f), k(f)); }
      case ROW.ITEM_IF: { const o = this.value(), k = this.value(); return (f) => { const v = o(f); return v === null || v === undefined ? undefined : rowItem(v, k(f)); }; }
      case ROW.CHOICE: { const q = this.value(), a = this.value(), b = this.value(); return (f) => (q(f) ? a(f) : b(f)); }
      case ROW.AND: { const a = this.value(), b = this.value(); return (f) => a(f) && b(f); }
      case ROW.OR: { const a = this.value(), b = this.value(); return (f) => a(f) || b(f); }
      case ROW.ELSE: { const a = this.value(), b = this.value(); return (f) => a(f) ?? b(f); }
      case ROW.CALL: { const g = this.value(); return this.call(g, this.list()); }
      case ROW.CALL_IF: { const g = this.value(), all = this.made(this.list()); return (f) => g(f)?.(...all(f)); }
      case ROW.METHOD: return this.method();
      case ROW.METHOD_IF: {
        const how = this.n(), k = this.at(packed.methods), o = this.value(), all = this.made(this.list());
        return how === 1 ? (f) => o(f)?.[k](...all(f)) : (f) => { const t = o(f); return t[k] === undefined || t[k] === null ? undefined : t[k](...all(f)); };
      }
      case ROW.MATH: { const g = Math[this.at(ROW_MATH)] as RowFn; return this.call(() => g, this.list()); }
      case ROW.MATH_FN: { const v = Math[this.at(ROW_MATH)]; return () => v; }
      case ROW.LIST: return this.made(this.list());
      case ROW.RECORD: return this.record();
      case ROW.WORDS: {
        const n = this.n(), first = this.at(this.text), e: RowValue[] = [], after: string[] = [];
        for (let i = 0; i < n; i++) { e.push(this.value()); after.push(this.at(this.text)); }
        return (f) => { let o = first; for (let i = 0; i < n; i++) o += `${e[i](f)}` + after[i]; return o; };
      }
      case ROW.PART: return this.part();
      case ROW.PUT: { const [o, s] = this.place(), v = this.value(); return (f) => (o(f)[s] = v(f)); }
      case ROW.STEP: {
        const [o, s] = this.place(), how = this.n(), by = how & 1 ? -1 : 1;
        return how & 2 ? (f) => { const t = o(f), was = t[s]; t[s] = was + by; return was; } : (f) => (o(f)[s] += by);
      }
      case ROW.TYPE_OF: { const a = this.value(); return (f) => typeof a(f); }
      case ROW.MINUS: { const a = this.value(); return (f) => -a(f); }
      case ROW.NOT: { const a = this.value(); return (f) => !a(f); }
      case ROW.PLUS: { const a = this.value(); return (f) => +a(f); }
      case ROW.FLIP: { const a = this.value(); return (f) => ~a(f); }
    }
    throw new Error(`rows: ${code} is no value`);
  }
  private record(): RowValue {
    const put: ((o: any, f: RowFrame) => void)[] = [];
    for (let n = this.n(); n > 0; n--) {
      if (this.next(ROW.SPREAD)) { const v = this.value(); put.push((o, f) => { Object.assign(o, v(f)); }); }
      else if (this.next(ROW.KEY_OF)) { const k = this.value(), v = this.value(); put.push((o, f) => { o[rowKey(k(f))] = v(f); }); }
      else { if (!this.next(ROW.KEY)) throw new Error("rows: no such entry"); const k = this.at(packed.fields), v = this.value(); put.push((o, f) => { o[k] = v(f); }); }
    }
    return (f) => { const o = {}; for (const p of put) p(o, f); return o; };
  }

  // ---- parts: a design, a formula, or anything else with inputs ----
  private part(): RowValue {
    const inputs = this.n(), size = this.n(), open: ((f: RowFrame) => void)[] = []; let rest = -1;
    for (let i = 0; i < inputs; i++) {
      if (this.next(ROW.REST)) { rest = i; continue; }
      if (this.next(ROW.NONE)) continue;
      const t = this.pattern(); open.push((f) => t(f, f[i + 1]));
    }
    const sum = this.next(ROW.RETURN) ? this.value() : null, body = sum ? null : this.row();
    if (sum && !open.length && rest < 0) {   // (a formula of plain inputs)
      if (inputs === 0) return (up) => () => { const f = new Array(size); f[0] = up; return sum(f); };
      if (inputs === 1) return (up) => (a: any) => { const f = new Array(size); f[0] = up; f[1] = a; return sum(f); };
      if (inputs === 2) return (up) => (a: any, b: any) => { const f = new Array(size); f[0] = up; f[1] = a; f[2] = b; return sum(f); };
    }
    return (up) => (...a: any[]) => {
      const f = new Array(size); f[0] = up;
      for (let i = 0; i < inputs; i++) f[i + 1] = i === rest ? a.slice(i) : a[i];
      for (const o of open) o(f);
      if (sum) return sum(f);
      if (body!(f) !== 3) return undefined;
      const v = this.returned; this.returned = undefined; return v;
    };
  }
  private returned: any = undefined;
  private pattern(): RowTaker {
    if (this.next(ROW.NAME)) { const s = this.n(); return (f, v) => { f[s] = v; }; }
    if (this.next(ROW.DEFAULT)) { const t = this.pattern(), d = this.value(); return (f, v) => t(f, v === undefined ? d(f) : v); }
    if (this.next(ROW.FIELDS)) {
      const each: [string, RowTaker][] = []; for (let n = this.n(); n > 0; n--) { const k = this.at(packed.fields); each.push([k, this.pattern()]); }
      return (f, v) => { for (const [k, t] of each) t(f, v[k]); };
    }
    if (!this.next(ROW.ITEMS)) throw new Error("rows: no such pattern");
    const n = this.n(), each: (RowTaker | null)[] = []; let rest = -1;
    for (let i = 0; i < n; i++) { if (this.next(ROW.HOLE)) { each.push(null); continue; } if (this.next(ROW.REST)) rest = i; each.push(this.pattern()); }
    return (f, v) => { const l = Array.isArray(v) ? v : [...v]; for (let i = 0; i < n; i++) each[i]?.(f, i === rest ? l.slice(i) : l[i]); };
  }

  // ---- rows ----
  private rows(): RowStep[] { const a: RowStep[] = []; for (let n = this.n(); n > 0; n--) a.push(this.row()); return a; }
  private row(): RowStep {
    const code = this.code[this.p++];
    switch (code) {
      case ROW.DO: { const e = this.value(); return (f) => { e(f); return 0; }; }
      case ROW.LET: { const s = this.n(), e = this.value(); return (f) => { f[s] = e(f); return 0; }; }
      case ROW.TAKE: { const e = this.value(), t = this.pattern(); return (f) => { t(f, e(f)); return 0; }; }
      case ROW.GROUP: {
        const a = this.rows(), n = a.length, [r, q] = a;
        if (n === 1) return r; if (n === 2) return (f) => r(f) || q(f);
        return (f) => { for (let i = 0; i < n; i++) { const how = a[i](f); if (how) return how; } return 0; };
      }
      case ROW.IF: { const q = this.value(), a = this.row(); return (f) => (q(f) ? a(f) : 0); }
      case ROW.IF_ELSE: { const q = this.value(), a = this.row(), b = this.row(); return (f) => (q(f) ? a(f) : b(f)); }
      case ROW.COUNT: {
        const lets = this.rows(), go = this.value(), step = this.value(), body = this.turn();
        return (f) => {
          for (const l of lets) l(f);
          for (let turns = 0; go(f); step(f)) { if (++turns > ROW_TURNS) throw new Error("rows: a loop that does not end"); const how = body(f); if (how === 1) break; if (how === 3) return 3; }
          return 0;
        };
      }
      case ROW.EACH: {
        const list = this.value(), size = this.next(ROW.SCOPE) ? this.n() : (this.p++, 0), t = this.pattern(), body = this.row();
        return (f) => { for (const v of list(f)) { let g = f; if (size) { g = new Array(size); g[0] = f; } t(g, v); const how = body(g); if (how === 1) break; if (how === 3) return 3; } return 0; };
      }
      case ROW.RETURN: { const e = this.value(); return (f) => { this.returned = e(f); return 3; }; }
      case ROW.BREAK: return () => 1;
      case ROW.CONTINUE: return () => 2;
      case ROW.RETURN_NONE: return () => { this.returned = undefined; return 3; };
    }
    throw new Error(`rows: ${code} is no row`);
  }
  // A counted loop's body. One with parts in it gets a frame a turn, with the count's value of that turn, since a part may outlive the turn. What the turn makes of the count goes back.
  private turn(): RowStep {
    if (this.next(ROW.NONE)) return this.row();
    if (!this.next(ROW.SCOPE)) throw new Error("rows: no such loop");
    const size = this.n(), from: number[] = []; for (let n = this.n(); n > 0; n--) from.push(this.n());
    const body = this.row();
    return (f) => { const g = new Array(size); g[0] = f; for (let i = 0; i < from.length; i++) g[i + 1] = f[from[i]]; const how = body(g); for (let i = 0; i < from.length; i++) f[from[i]] = g[i + 1]; return how; };
  }
}
