// The ground of a hill town (a format-2 city file, cityfile.ts): one height object per plan,
// CityPlan.ground, which answers the height of the datum anywhere in the city's land. Every other
// city is flat and holds FLAT. Millbrook is the only hill town, and tools/hilldraft.ts draws it with
// its junctions' heights.
//
// The datum is the height that is 0 in a flat city: the road's surface on a street or junction, a
// lot's door base on its pad, the block base elsewhere in a block. Everything the code puts at a
// fixed height today (0.02 on the road, CURB_H on the pavement, LOT_TOP on a lot) stays an offset
// added to it.
//
// The heights come from the graph alone, so a headless journey, a probe build and a drawn chunk all
// read the same ground:
//
// 1. Each junction has the height its file gives (CNode.y), flat over its whole plate.
// 2. A street is flat at its first junction's height out to that junction's mouth, flat at its
//    second's from its own mouth there, and eased between: a parabolic vertical curve of length
//    c from grade 0 to grade g, a straight grade g, and a parabola back to 0, with E the length
//    between the mouths and g = (y1 - y0) / (E - c). The curve is min(VERT_CURVE, E / 2) long, or
//    longer on a steep grade, so none bends tighter than VERT_RADIUS (easeOf). The profile is C1 and
//    its steepest grade is g. Across the street it is flat.
// 3. A lot (groundLots) stands on level ground at its face's height: every lot fronts a level face,
//    and item 4 holds its ground level at that face's height.
// 4. A block whose junctions share one height is level at it (its base). A park block (CBlock.park)
//    is draped (HillGround.park): a blend of its pavement's heights with a seeded roll, and level
//    over its pads (cityfile.ts CityFilePad). Every other land block, a tier block whose junctions
//    differ in height, is draped as a bank (HillGround.bankHill). Its rows of lots hold their
//    streets' heights, the ground between them is a grass bank, and the bank meets each climbing
//    street's pavement through a blend.
// 5. Outside the town it is the countryside ring's (HillGround.ring): hills that rise from the
//    town's rim and fall back to 0 before the country road's own land begins.
//
// The park, the bank and the ring are drawn as triangles over a square grid of world points, and the
// ground there is that same surface: each grid point's height from its formula, flat across each triangle.
// What stands on the ground (Ground.at) therefore stands on what is drawn.
//
// `at(x, z)` finds which of these holds a point through an index of its own, built once with the
// plan: each 60 m tile lists the streets whose bands cross it and the junctions whose plates reach
// it. A call looks in its own tile, allocates nothing and keeps no cache.
import { angleDiff, TILE } from "./citygraph.ts";
import type { CityGraph } from "./citygraph.ts";
import type { CityFileLot, CityFilePad } from "./cityfile.ts";
import { lotFace } from "./cityfile.ts";
import { hash2 } from "./rng.ts";
import { BLOCK, RING } from "./grid.ts";
import { gateEnd } from "./citylimits.ts";

export interface Ground {
  readonly flat: boolean;                      // true for every format-1 city
  at(x: number, z: number): number;            // the datum anywhere in the city's land
  street(id: number, s: number): number;       // street id's profile at s from its first node
  streetAt(id: number, x: number, z: number): number;   // its profile at the station (x, z) faces
  grade(id: number, s: number): number;        // its slope there, dy/ds
  cuts(id: number, s0: number, s1: number): number[];   // the stations in [s0, s1] where its profile bends
  node(id: number): number;
  face(f: number, a: number): number;          // the pavement's datum along face f at a
  levelFace(f: number): boolean;               // whether face f's junctions are at one height
  blockBase(b: number): number;                // block b's lowest junction
  ring(x: number, z: number): number;          // the countryside ring's ground (0 inside the town)
  park(b: number, x: number, z: number): number;   // park block b's ground, its lots left out
  draped(b: number): boolean;                  // whether block b is a bank (HillGround.bankHill)
  bank(b: number, x: number, z: number): number;   // draped block b's ground on its grid, in or out of it
}

export const FLAT: Ground = {
  flat: true,
  at: () => 0, street: () => 0, streetAt: () => 0, grade: () => 0, cuts: () => [], node: () => 0, face: () => 0,
  levelFace: () => true, blockBase: () => 0, ring: () => 0, park: () => 0, draped: () => false, bank: () => 0,
};

// A park block's grid: 2 m squares up to PARK_FINE m² of block, else 4 m (HillGround.park).
const PARK_FINE = 2500;
export const parkCell = (area: number) => area <= PARK_FINE ? 2 : 4;
// The countryside ring's grid (m), a tenth of a tile, so neighbouring chunks share their edges.
export const RING_CELL = 6;

export const VERT_CURVE = 10;   // the length of a street's vertical curve at each end of its grade, at least where it fits (m)
// The tightest vertical curve's radius (m): a 15% grade eased over VERT_CURVE. A vehicle's rigid
// wheelbase lies within a few centimetres of the street on it (test/hills.ts).
export const VERT_RADIUS = VERT_CURVE / 0.15;
// A street's vertical curve length c and grade g for a rise over the E m between its mouths: c is
// min(VERT_CURVE, E / 2), or g VERT_RADIUS where that is longer, and at most E / 2.
export function easeOf(E: number, rise: number): { c: number; g: number } {
  const c0 = Math.min(VERT_CURVE, E / 2), r = Math.abs(rise);
  if (r === 0 || E - c0 <= 0) return { c: c0, g: 0 };
  let g = r / (E - c0), c = c0;
  if (g * VERT_RADIUS > c0) {
    // (r = g (E - g R), at its smaller root; past E / (2 R) no curve fits, and the curve is E / 2.)
    const d = E * E - 4 * VERT_RADIUS * r;
    if (d >= 0) { g = (E - Math.sqrt(d)) / (2 * VERT_RADIUS); c = g * VERT_RADIUS; } else { c = E / 2; g = r / c; }
  }
  return { c, g: Math.sign(rise) * g };
}
// The most a street E m between its mouths may rise at grade gmax with its curves no tighter than
// VERT_RADIUS (easeOf).
export function maxRise(E: number, gmax: number): number {
  const g = Math.min(gmax, E / (2 * VERT_RADIUS));
  return Math.max(0, g * (E - Math.max(Math.min(VERT_CURVE, E / 2), g * VERT_RADIUS)));
}
const CHORD = 0.02;             // how far a drape's straight piece may miss a vertical curve, at most (m: cuts)

// A lot as the ground holds it: along face f from a0 to a1, d deep from the pavement's back.
export interface GroundLot { f: number; a0: number; a1: number; d: number }

// A draped block's bank (HillGround.bankHill). It is drawn over a BANK_CELL grid, as a park is over
// its own. Each row of lots holds its street's height BANK_HOLD past its back and past each end,
// which is wider than a grid cell's diagonal (4.24 m), so no triangle that touches a lot slopes.
// The bank between two holds is a straight slope of at most
// BANK_SLOPE eased over BANK_CURVE at each end, the street profile's shape, so it needs bankMin(rise)
// m between them (tools/hilldraft.ts lays the rows to leave that). A climbing street's pavement
// back meets the bank through a blend bankBlend(delta, g) wide, delta the street's height there
// less the bank's and g the bank's slope there, so the blend's and the bank's grades together stay
// within BANK_STEEP, less a twentieth for the grid's triangles. BANK_SLOPE leaves the blend room:
// at 1:1.6 a blend beside the steepest bank had to be twelve times the difference wide.
export const BANK_CELL = 3, BANK_HOLD = 4.5, BANK_CURVE = 4, BANK_SLOPE = 1 / 1.75, BANK_STEEP = 1 / 1.5;
export const bankMin = (rise: number) => rise / BANK_SLOPE + BANK_CURVE;
// A climbing face's blend widths (HillGround.bankHill): set every BLEND_STEP m along it from the
// section at BLEND_IN m in from its back and BLEND_NEAR stations either side, and changing by at
// most BLEND_EASE a metre along it.
const BLEND_STEP = 2, BLEND_IN = [0.5, 2, 4, 6, 9, 12, 16, 20], BLEND_NEAR = 2, BLEND_EASE = 0.25;
export const bankBlend = (delta: number, g: number) => Math.min(40, Math.max(4, Math.abs(delta) / Math.sqrt(Math.max(1e-4, (0.95 * BANK_STEEP) ** 2 - g * g))));

// Each hand-shaped block's lots (cityfile.ts CityFileLot), by block id, as the ground holds them.
// Only a draped block's lots shape the ground (HillGround.bankHill), and every draped block's lots
// are its file's.
export function groundLots(G: CityGraph, file: (b: number) => readonly CityFileLot[] | undefined): Map<number, GroundLot[]> {
  const out = new Map<number, GroundLot[]>();
  for (const B of G.blocks) {
    const own = file(B.id);
    if (own?.length) out.set(B.id, own.map((L) => ({ f: lotFace(L), a0: L.a0, a1: L.a1, d: L.depth })));
  }
  return out;
}

// What a hill town's ground is made from beside its graph: each block's lots (groundLots) and each
// park's pads (by block id), and the junctions' heights when not the graph's own (the drafting tool
// tries heights out on a flat plan's graph).
export interface GroundData {
  lots: ReadonlyMap<number, readonly GroundLot[]>;
  pads: ReadonlyMap<number, readonly CityFilePad[]>;
  heights?: ArrayLike<number>;
  seed?: number;   // (the city's: the shapes of its ring's hills and its parks' rolls)
}

// The countryside ring's hills (HillGround.ring). Out from the rim, the box round the backs of the
// town's outermost pavements, the ground is 0 for RING_IN, rises to a crest A(θ) high and falls back
// to 0 at RING_OUT, which is LAND_SEAM in country.ts, where the country road's land begins (that
// module imports this one's, so the value is repeated here). A(θ), round the town's middle, is
// between RING_LO and RING_HI. A corridor out of each gate and each river mouth is held at 0 within
// CORR_HOLD of its axis (past the river's half width) and rises to the full hill by CORR_FULL. The
// drawn ground at a point is its triangle's corners' heights, each within RING_SLOP of it, so the hill
// itself is held at 0 that much further: the drawn ring is 0 exactly where these say.
const RING_SLOP = RING_CELL * Math.SQRT2;
const RING_IN = 25, RING_OUT = (RING - 1) * BLOCK, RING_LO = 6, RING_HI = 16, CORR_HOLD = 25, CORR_FULL = 90;
// A park's roll (HillGround.park) is up to ROLL m high, 0 within ROLL_IN of its pavement and full from
// ROLL_FULL in. A pad holds its height out to PAD_HOLD grid squares past its radius, so every
// triangle drawn over the pad is level, and blends back to the park over PAD_SKIRT.
const ROLL = 1.5, ROLL_IN = 3, ROLL_FULL = 12, PAD_HOLD = 1.5, PAD_SKIRT = 4;
const groundEase = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export class HillGround implements Ground {
  readonly flat = false;
  private readonly ny: Float64Array;
  // (Per street: its profile's y0, y1, first mouth m0, eased length E, curve c and grade g; and its
  // line for projecting a point onto it: straight, its start and direction; an arc, its centre, its
  // start's angle round it, its radius and curvature.)
  private readonly y0: Float64Array; private readonly y1: Float64Array; private readonly m0: Float64Array;
  private readonly E: Float64Array; private readonly c: Float64Array; private readonly g: Float64Array;
  private readonly sx: Float64Array; private readonly sz: Float64Array; private readonly sc: Float64Array; private readonly ss: Float64Array;
  private readonly sk: Float64Array; private readonly sr: Float64Array; private readonly sa: Float64Array;
  private readonly len: Float64Array; private readonly band: Float64Array; private readonly mEnd: Float64Array;
  private readonly base: Float64Array;
  // (Each draped block's faces, dfAt[b] to dfAt[b + 1] in dfF, each with its kind in dfK (0 at the
  // block's top height yU[b], 1 at its bottom yL[b], 2 climbing); and each level face's rows of lots
  // as holds, drAt[j] to drAt[j + 1]: from drA0 to drA1 along the face, drH deep from its pavement
  // back. No faces for a block that is not draped.)
  private readonly dfAt: Int32Array; private readonly dfF: Int32Array; private readonly dfK: Uint8Array;
  private readonly drAt: Int32Array; private readonly drA0: Float64Array; private readonly drA1: Float64Array; private readonly drH: Float64Array;
  private readonly yU: Float64Array; private readonly yL: Float64Array;
  // (Each climbing face of a draped block's blend widths at its stations, dcAt[j] to dcAt[j + 1] in dcW.)
  private readonly dcAt: Int32Array; private readonly dcW: Float64Array;
  private readonly pads: ReadonlyMap<number, readonly CityFilePad[]>;
  // (The index: tiles from (tx0, tz0), tw across; tile t's streets are tStreet[tsAt[t]..tsAt[t + 1]]
  // and its nodes tNode[tnAt[t]..tnAt[t + 1]], each node with its plate's squared radius.)
  private readonly tx0: number; private readonly tz0: number; private readonly tw: number; private readonly th: number;
  private readonly tsAt: Int32Array; private readonly tStreet: Int32Array; private readonly tnAt: Int32Array; private readonly tNode: Int32Array;
  private readonly plate2: Float64Array;
  // (The last projection's station and offset: scratch, so a projection allocates nothing.)
  private ps = 0; private po = 0;
  // (The ring: the rim's box (x0, z0, x1, z1) and its middle; A(θ)'s three waves, each its count
  // round the town, its phase and its weight; and each corridor's axis, its start, its direction
  // out and its half width.)
  private readonly rim = new Float64Array(4); private readonly mx: number; private readonly mz: number;
  private readonly waves = new Float64Array(9); private readonly corr: Float64Array;
  // (Each park block's roll, 5 to a block: its height, its two waves' numbers along x and z, and
  // their phases; 0 high off the parks.)
  private readonly roll: Float64Array;

  constructor(private readonly G: CityGraph, D: GroundData) {
    const N = G.nodes.length, S = G.streets.length;
    this.ny = Float64Array.from({ length: N }, (_, i) => D.heights ? D.heights[i] : G.nodes[i].y);
    this.y0 = new Float64Array(S); this.y1 = new Float64Array(S); this.m0 = new Float64Array(S);
    this.E = new Float64Array(S); this.c = new Float64Array(S); this.g = new Float64Array(S);
    this.sx = new Float64Array(S); this.sz = new Float64Array(S); this.sc = new Float64Array(S); this.ss = new Float64Array(S);
    this.sk = new Float64Array(S); this.sr = new Float64Array(S); this.sa = new Float64Array(S);
    this.len = new Float64Array(S); this.band = new Float64Array(S); this.mEnd = new Float64Array(S);
    for (const st of G.streets) {
      const i = st.id, m0 = G.faceA0(i * 2), m1 = G.faceEndMouth(i * 2), E = Math.max(0, st.len - m0 - m1), y0 = this.ny[st.n0], y1 = this.ny[st.n1];
      const { c, g } = easeOf(E, y1 - y0);
      this.y0[i] = y0; this.y1[i] = y1; this.m0[i] = m0; this.E[i] = E; this.c[i] = c; this.g[i] = g;
      this.len[i] = st.len; this.band[i] = st.half + 1; this.mEnd[i] = st.len - m1;
      this.sk[i] = st.k; this.sc[i] = Math.cos(st.h0); this.ss[i] = Math.sin(st.h0);
      if (Math.abs(st.k) < 1e-9) { this.sx[i] = st.x0; this.sz[i] = st.z0; this.sk[i] = 0; }
      else {
        const r = 1 / st.k;
        this.sx[i] = st.x0 - Math.sin(st.h0) * r; this.sz[i] = st.z0 - Math.cos(st.h0) * r;
        this.sr[i] = Math.abs(r); this.sa[i] = Math.atan2(st.z0 - this.sz[i], st.x0 - this.sx[i]);
      }
    }
    this.base = new Float64Array(G.blocks.length);
    for (const B of G.blocks) {
      let lo = Infinity;
      for (const f of B.faces) { const st = G.streets[f >> 1]; lo = Math.min(lo, this.ny[st.n0], this.ny[st.n1]); }
      this.base[B.id] = Number.isFinite(lo) ? lo : 0;
    }
    this.pads = D.pads;
    // The index: each street under every tile its band crosses (sampled every 4 m), each node under
    // every tile its plate reaches.
    const { x0, z0, x1, z1 } = G.bounds, M = 3 * 27 + 10;
    this.tx0 = Math.floor((x0 - M) / TILE); this.tz0 = Math.floor((z0 - M) / TILE);
    this.tw = Math.floor((x1 + M) / TILE) - this.tx0 + 1; this.th = Math.floor((z1 + M) / TILE) - this.tz0 + 1;
    const T = this.tw * this.th, sl: number[][] = Array.from({ length: T }, () => []), nl: number[][] = Array.from({ length: T }, () => []);
    const mark = (lists: number[][], id: number, x: number, z: number, r: number) => {
      for (let tx = Math.floor((x - r) / TILE); tx <= Math.floor((x + r) / TILE); tx++) for (let tz = Math.floor((z - r) / TILE); tz <= Math.floor((z + r) / TILE); tz++) {
        const t = this.tileOf(tx, tz);
        if (t >= 0 && lists[t][lists[t].length - 1] !== id) { if (!lists[t].includes(id)) lists[t].push(id); }
      }
    };
    for (const st of G.streets) {
      const n = Math.max(1, Math.ceil(st.len / 4)), r = st.half + 1 + st.len / n;
      for (let j = 0; j <= n; j++) { const p = G.streetPt(st.id, st.len * j / n, 0); mark(sl, st.id, p.x, p.z, r); }
    }
    this.plate2 = new Float64Array(N);
    for (const nd of G.nodes) {
      let r = 0;
      for (const a of nd.arms) r = Math.max(r, Math.hypot(a.mouth, G.streets[a.street].half));
      r += 1; this.plate2[nd.id] = r * r;
      mark(nl, nd.id, nd.x, nd.z, r);
    }
    const csr = (lists: number[][]): [Int32Array, Int32Array] => {
      const at = new Int32Array(T + 1); let k = 0;
      for (let t = 0; t < T; t++) { at[t] = k; k += lists[t].length; }
      at[T] = k;
      return [at, Int32Array.from(lists.flat())];
    };
    [this.tsAt, this.tStreet] = csr(sl); [this.tnAt, this.tNode] = csr(nl);
    // The ring: the rim (the town's outer edge less the gate streets' spikes out to their gates),
    // its hills' waves, and the corridors out of its gates and river mouths.
    const seed = D.seed ?? 0, gates = G.gates.filter((g) => !!g);
    let rx0 = Infinity, rz0 = Infinity, rx1 = -Infinity, rz1 = -Infinity;
    for (const [x, z] of G.outer ?? []) {
      if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < 2)) continue;
      rx0 = Math.min(rx0, x); rz0 = Math.min(rz0, z); rx1 = Math.max(rx1, x); rz1 = Math.max(rz1, z);
    }
    if (!Number.isFinite(rx0)) ({ x0: rx0, z0: rz0, x1: rx1, z1: rz1 } = G.bounds);
    this.rim.set([rx0, rz0, rx1, rz1]); this.mx = (rx0 + rx1) / 2; this.mz = (rz0 + rz1) / 2;
    [2, 3, 5].forEach((k, i) => this.waves.set([k, 2 * Math.PI * hash2(i, 1, seed, 0x41a6), 0.5 + hash2(i, 2, seed, 0x41a6)], i * 3));
    const cs: number[] = [];
    for (const g of gates) { const e = gateEnd(g); cs.push(e.x, e.z, Math.cos(e.h), -Math.sin(e.h), 0); }
    // (A river mouth: a water block's points within RING_IN of one side of the rim, across that
    // side from the first to the last.)
    for (const B of G.blocks) {
      if (!B.water) continue;
      for (const [side, ux, uz] of [[rx0, -1, 0], [rz0, 0, -1], [rx1, 1, 0], [rz1, 0, 1]] as const) {
        let lo = Infinity, hi = -Infinity;
        for (const [x, z] of B.poly) if (Math.abs((ux ? x : z) - side) < RING_IN) { const t = ux ? z : x; lo = Math.min(lo, t); hi = Math.max(hi, t); }
        if (hi - lo > 1) cs.push(ux ? side : (lo + hi) / 2, ux ? (lo + hi) / 2 : side, ux, uz, (hi - lo) / 2);
      }
    }
    this.corr = Float64Array.from(cs);
    // The draped blocks: every land block whose junctions differ in height and which has a level
    // face at its top height and one at its bottom. Each level face's lots run on in one row while
    // the gap to the next is under a metre, and each row's hold is the strip from BANK_HOLD before
    // its first lot to BANK_HOLD past its last, BANK_HOLD deeper than its deepest.
    const dfAt = new Int32Array(G.blocks.length + 1), dF: number[] = [], dK: number[] = [], drAt: number[] = [0], rA0: number[] = [], rA1: number[] = [], rH: number[] = [];
    this.yU = new Float64Array(G.blocks.length); this.yL = new Float64Array(G.blocks.length);
    for (const B of G.blocks) {
      dfAt[B.id] = dF.length;
      if (B.park || B.water) continue;
      let hi = -Infinity, lo = Infinity;
      for (const f of B.faces) { const st = G.streets[f >> 1]; hi = Math.max(hi, this.ny[st.n0], this.ny[st.n1]); lo = Math.min(lo, this.ny[st.n0], this.ny[st.n1]); }
      const kind = (f: number) => { const i = f >> 1; return this.y0[i] !== this.y1[i] ? 2 : this.y0[i] === hi ? 0 : this.y0[i] === lo ? 1 : 2; };
      if (!(hi > lo) || !B.faces.some((f) => kind(f) === 0) || !B.faces.some((f) => kind(f) === 1)) continue;
      this.yU[B.id] = hi; this.yL[B.id] = lo;
      for (const f of B.faces) {
        dF.push(f); dK.push(kind(f));
        const ks = (D.lots.get(B.id) ?? []).filter((L) => L.f === f).sort((p, q) => p.a0 - q.a0);
        for (let i = 0; i < ks.length;) {
          let j = i, d = ks[i].d;
          while (j + 1 < ks.length && ks[j + 1].a0 - ks[j].a1 < 1) { j++; d = Math.max(d, ks[j].d); }
          rA0.push(ks[i].a0 - BANK_HOLD); rA1.push(ks[j].a1 + BANK_HOLD); rH.push(d + BANK_HOLD);
          i = j + 1;
        }
        drAt.push(rA0.length);
      }
    }
    dfAt[G.blocks.length] = dF.length;
    this.dfAt = dfAt; this.dfF = Int32Array.from(dF); this.dfK = Uint8Array.from(dK);
    this.drAt = Int32Array.from(drAt); this.drA0 = Float64Array.from(rA0); this.drA1 = Float64Array.from(rA1); this.drH = Float64Array.from(rH);
    // Each climbing face's blend widths, by station (bankHill).
    const dcAt = new Int32Array(dF.length + 1), W: number[] = [], P = { x: 0, z: 0, h: 0 };
    for (const B of G.blocks) for (let j = dfAt[B.id]; j < dfAt[B.id + 1]; j++) {
      dcAt[j] = W.length;
      if (this.dfK[j] !== 2) continue;
      const f = this.dfF[j], L = G.faceLen(f), m = Math.max(1, Math.ceil(L / BLEND_STEP)), o = W.length, ds: number[] = [], gs: number[] = [];
      for (let q = 0; q <= m; q++) {
        const a = Math.min(L, q * BLEND_STEP), cy = this.face(f, a);
        let d = 0, g = Math.abs(this.grade(f >> 1, f & 1 ? L - a : a));
        for (const n of BLEND_IN) { G.facePt(f, a, n, P); this.section(B.id, P.x, P.z); d = Math.max(d, Math.abs(cy - this.sy)); g = Math.max(g, this.sg); }
        ds.push(d); gs.push(g);
      }
      for (let q = 0; q <= m; q++) {
        let g = 0;
        for (let r = Math.max(0, q - BLEND_NEAR); r <= Math.min(m, q + BLEND_NEAR); r++) g = Math.max(g, gs[r]);
        W.push(bankBlend(ds[q], g));
      }
      for (let q = o + 1; q < W.length; q++) W[q] = Math.max(W[q], W[q - 1] - BLEND_EASE * BLEND_STEP);
      for (let q = W.length - 2; q >= o; q--) W[q] = Math.max(W[q], W[q + 1] - BLEND_EASE * BLEND_STEP);
    }
    dcAt[dF.length] = W.length;
    this.dcAt = dcAt; this.dcW = Float64Array.from(W);
    this.roll = new Float64Array(G.blocks.length * 5);
    for (const B of G.blocks) {
      if (!B.park || B.water) continue;
      const h = (k: number) => hash2(B.id, k, seed, 0x9a7c);
      this.roll.set([ROLL * (0.5 + 0.5 * h(0)), 2 * Math.PI / (40 + 30 * h(1)), 2 * Math.PI / (40 + 30 * h(2)), 2 * Math.PI * h(3), 2 * Math.PI * h(4)], B.id * 5);
    }
  }
  private tileOf(tx: number, tz: number) {
    const i = tx - this.tx0, j = tz - this.tz0;
    return i < 0 || j < 0 || i >= this.tw || j >= this.th ? -1 : j * this.tw + i;
  }
  // (x, z) projected onto street i's centre line: ps its station (unclamped), po its offset to the right.
  private project(i: number, x: number, z: number) {
    const k = this.sk[i];
    if (k === 0) {
      const dx = x - this.sx[i], dz = z - this.sz[i];
      this.ps = dx * this.sc[i] - dz * this.ss[i]; this.po = dx * this.ss[i] + dz * this.sc[i];
    } else {
      const dx = x - this.sx[i], dz = z - this.sz[i];
      this.ps = -angleDiff(Math.atan2(dz, dx) - this.sa[i]) / k;
      this.po = (k > 0 ? 1 : -1) * (Math.sqrt(dx * dx + dz * dz) - this.sr[i]);
    }
  }

  at(x: number, z: number): number {
    const G = this.G, tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
    // In a block: its lots' pads, a park's pads, else its base.
    const bl = G.blocksOver(tx, tz);
    for (let i = 0; i < bl.length; i++) if (groundInPoly(G.blocks[bl[i]].poly, x, z)) return this.inBlock(bl[i], x, z);
    const t = this.tileOf(tx, tz);
    if (t < 0) return this.ring(x, z);
    // On a street between its junctions' mouths: its profile.
    for (let j = this.tsAt[t]; j < this.tsAt[t + 1]; j++) {
      const i = this.tStreet[j];
      this.project(i, x, z);
      if (this.po <= this.band[i] && this.po >= -this.band[i] && this.ps >= this.m0[i] && this.ps <= this.mEnd[i]) return this.street(i, this.ps);
    }
    // On a junction's plate: its height. In a hole inside the rim, on no block, street or plate,
    // the nearest listed plate's height: the ring's 0 there would be a pit on a high tier.
    let best = -1, bd = Infinity, near = -1, nd = Infinity;
    for (let j = this.tnAt[t]; j < this.tnAt[t + 1]; j++) {
      const n = this.tNode[j], N = G.nodes[n], d = (N.x - x) * (N.x - x) + (N.z - z) * (N.z - z);
      if (d <= this.plate2[n] && d < bd) { bd = d; best = n; }
      if (d < nd) { nd = d; near = n; }
    }
    if (best >= 0) return this.ny[best];
    const r = this.rim;
    return near >= 0 && x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] ? this.ny[near] : this.ring(x, z);
  }
  private inBlock(b: number, x: number, z: number): number {
    if (this.dfAt[b + 1] > this.dfAt[b]) return this.onGrid(b, BANK_CELL, x, z);
    return this.G.blocks[b].park ? this.park(b, x, z) : this.base[b];
  }
  street(i: number, s: number): number {
    const u = s - this.m0[i], E = this.E[i], c = this.c[i], g = this.g[i];
    if (g === 0) return this.y0[i];
    if (u <= 0) return this.y0[i];
    if (u >= E) return this.y1[i];
    if (u < c) return this.y0[i] + g * u * u / (2 * c);
    if (u <= E - c) return this.y0[i] + g * (u - c / 2);
    return this.y1[i] - g * (E - u) * (E - u) / (2 * c);
  }
  // (Past either end, the junction's height there: street clamps.)
  streetAt(i: number, x: number, z: number): number { this.project(i, x, z); return this.street(i, this.ps); }
  grade(i: number, s: number): number {
    const u = s - this.m0[i], E = this.E[i], c = this.c[i], g = this.g[i];
    if (g === 0 || u <= 0 || u >= E) return 0;
    if (u < c) return g * u / c;
    if (u <= E - c) return g;
    return g * (E - u) / c;
  }
  // (Each vertical curve is cut into n equal chords, as few as keep each within CHORD of the
  // parabola: a chord l long misses it by g l^2 / (8 c) at most.)
  cuts(i: number, s0: number, s1: number): number[] {
    if (this.g[i] === 0) return [];
    const m = this.m0[i], E = this.E[i], c = this.c[i], n = Math.max(1, Math.ceil(Math.sqrt(Math.abs(this.g[i]) * c / (8 * CHORD)))), all: number[] = [];
    for (let k = 0; k <= n; k++) all.push(m + c * k / n);
    for (let k = n; k >= 0; k--) all.push(m + E - c * k / n);
    const out: number[] = [];
    for (const s of all) if (s >= s0 && s <= s1 && out[out.length - 1] !== s) out.push(s);
    return out;
  }
  node(id: number): number { return this.ny[id]; }
  face(f: number, a: number): number { const i = f >> 1; return this.street(i, f & 1 ? this.len[i] - a : a); }
  levelFace(f: number): boolean { const i = f >> 1; return this.y0[i] === this.y1[i]; }
  blockBase(b: number): number { return this.base[b]; }
  draped(b: number): boolean { return this.dfAt[b + 1] > this.dfAt[b]; }
  // The countryside ring's ground: its hill (ringHill) at the corners of the RING_CELL grid, flat
  // across each triangle as outskirts.ts draws it. (Well inside the rim and past RING_OUT, 0 at once.)
  ring(x: number, z: number): number {
    const r = this.rim, dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]), d2 = dx * dx + dz * dz;
    if (d2 < (RING_IN - 2 * RING_CELL) ** 2 || d2 > (RING_OUT + 2 * RING_CELL) ** 2) return 0;
    return this.onGrid(-1, RING_CELL, x, z);
  }
  // Park block b's ground: its hill (parkHill) at the corners of its grid (parkCell), flat across
  // each triangle as city.ts parkGround draws it.
  park(b: number, x: number, z: number): number { return this.onGrid(b, parkCell(this.G.blocks[b].area), x, z); }
  // Draped block b's ground: its bank (bankHill) at the corners of its BANK_CELL grid, flat across
  // each triangle as city.ts parkGround draws it, at any point whether in the block or not.
  bank(b: number, x: number, z: number): number { return this.onGrid(b, BANK_CELL, x, z); }
  // A grid's surface at (x, z): each c-square cut from its corner (X, Z) to (X + c, Z + c), the
  // height flat across each half between its corners' heights. b is the park or draped block, or -1
  // for the ring.
  // (The corners' heights go through hy, which keeps V8 from boxing each one it returns. A grid
  // corner itself is its own height, which parkGround asks for each cell's corners.)
  private onGrid(b: number, c: number, x: number, z: number): number {
    const gx = Math.floor(x / c), gz = Math.floor(z / c), u = x / c - gx, v = z / c - gz, X = gx * c, Z = gz * c, H = this.hy;
    this.hill(b, X, Z, 0);
    if (u === 0 && v === 0) return H[0];
    this.hill(b, X + c, Z + c, 1);
    if (u >= v) { this.hill(b, X + c, Z, 2); return H[0] + u * (H[2] - H[0]) + v * (H[1] - H[2]); }
    this.hill(b, X, Z + c, 2);
    return H[0] + v * (H[2] - H[0]) + u * (H[1] - H[2]);
  }
  private readonly hy = new Float64Array(3);
  private hill(b: number, x: number, z: number, k: number) { if (b < 0) this.ringHill(x, z, k); else if (this.dfAt[b + 1] > this.dfAt[b]) this.bankHill(b, x, z, k); else this.parkHill(b, x, z, k); }
  // Draped block b's bank (the comment at BANK_CELL), written to hy[k]. A is the point's distance
  // from the nearest of the block's top faces' pavement backs and their rows' holds (each a strip
  // along its face in from its pavement back: `outside`), less than 0 inside a hold; B is the same
  // over its bottom faces, so round a row's end the bank turns on a circle about its hold's corner.
  // Where A is 0 or less the ground is the top height yU, where B is, the bottom height yL, and
  // elsewhere the eased profile (the street profile's shape, with BANK_CURVE in place of its curve)
  // A m down a bank A + B wide (`section`). Then each climbing face pulls it to its own profile's
  // height at its pavement back: the ground runs linearly from that height there to the bank's, the
  // face's blend width in (past either end of the street, from the back's nearer end). That distance
  // is signed and unclamped, so a grid triangle across the back is planar across it. The width is
  // set at stations BLEND_STEP m apart along the face: bankBlend of the largest difference between
  // the street and the section at points BLEND_IN in from the back there, against the steepest of
  // the street's grade and the section's slope at those points and BLEND_NEAR stations either side,
  // since the blend's grade along the street mixes the two. No station's width is narrower than its
  // neighbour's less BLEND_EASE a metre: a width that followed each point's own section would change
  // fast along the face where the bank is steep, and the blend with it.
  private bankHill(b: number, x: number, z: number, k: number): void {
    this.section(b, x, z);
    const j0 = this.dfAt[b], j1 = this.dfAt[b + 1], y = this.sy;
    let t = 1, out = y;
    for (let j = j0; j < j1; j++) {
      if (this.dfK[j] !== 2) continue;
      const f = this.dfF[j], i = f >> 1, L = this.len[i];
      this.project(i, x, z);
      const a = f & 1 ? L - this.ps : this.ps, over = a < 0 ? -a : a > L ? a - L : 0;
      let n = (f & 1 ? -this.po : this.po) - (this.band[i] - 1);
      if (over > 0) n = Math.sqrt((n > 0 ? n * n : 0) + over * over);
      if (n >= 40) continue;
      // (The blend's width at a: between its stations' widths, each BLEND_STEP m apart.)
      const o = this.dcAt[j], m = this.dcAt[j + 1] - o - 1, q = Math.min(m, Math.max(0, a / BLEND_STEP)), q0 = Math.min(m - 1, Math.floor(q));
      const u = n / (this.dcW[o + q0] + (this.dcW[o + q0 + 1] - this.dcW[o + q0]) * (q - q0));
      if (u < t) { t = u; out = this.street(i, this.ps) + (y - this.street(i, this.ps)) * u; }
    }
    this.hy[k] = Math.min(this.yU[b], Math.max(this.yL[b], out));   // (a grid point past a climbing back extrapolates its blend)
  }
  // The bank's section at (x, z) in draped block b, before the climbing streets' blends: its height
  // to sy and its slope to sg.
  private sy = 0; private sg = 0;
  private section(b: number, x: number, z: number): void {
    const j0 = this.dfAt[b], j1 = this.dfAt[b + 1], yU = this.yU[b], yL = this.yL[b], R = yU - yL;
    let A = Infinity, Bd = Infinity;
    for (let j = j0; j < j1; j++) {
      const kd = this.dfK[j];
      if (kd === 2) continue;
      const f = this.dfF[j], i = f >> 1;
      this.project(i, x, z);
      const a = f & 1 ? this.len[i] - this.ps : this.ps, n = (f & 1 ? -this.po : this.po) - (this.band[i] - 1);
      let d = this.outside(a, n, 0, this.len[i], 0);
      for (let r = this.drAt[j]; r < this.drAt[j + 1]; r++) { const e = this.outside(a, n, this.drA0[r], this.drA1[r], this.drH[r]); if (e < d) d = e; }
      if (kd === 0) { if (d < A) A = d; } else if (d < Bd) Bd = d;
    }
    let y = yU, g = 0;
    if (A > 0) {
      if (Bd <= 0) y = yL;
      else {
        const w = A + Bd, c = Math.min(BANK_CURVE, w / 2), s = R / (w - c);
        if (A < c) { y = yU - s * A * A / (2 * c); g = s * A / c; }
        else if (A <= w - c) { y = yU - s * (A - c / 2); g = s; }
        else { y = yL + s * (w - A) * (w - A) / (2 * c); g = s * (w - A) / c; }
      }
    }
    this.sy = y; this.sg = g;
  }
  // How far the point (a, n) of a face's frame lies outside the strip from a0 to a1 along it and
  // from its pavement back to h in: its distance to the strip, or less than 0 inside it, by its
  // distance in from the far side.
  private outside(a: number, n: number, a0: number, a1: number, h: number): number {
    const ea = a < a0 ? a0 - a : a > a1 ? a - a1 : 0, en = n - h;
    return ea > 0 ? Math.sqrt(ea * ea + (en > 0 ? en * en : 0)) : en;
  }
  // The ring's hill (the comment at RING_IN): A(θ) sin² of π across the span from RING_IN to
  // RING_OUT, less RING_SLOP at each end, at d, the distance out from the rim; times each corridor's
  // rise. It is written to hy[k].
  private ringHill(x: number, z: number, k: number): void {
    const r = this.rim, dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]), d = Math.sqrt(dx * dx + dz * dz);
    this.hy[k] = 0;
    if (d <= RING_IN + RING_SLOP || d >= RING_OUT - RING_SLOP) return;
    const C = this.corr;
    let m = 1;
    for (let i = 0; i < C.length; i += 5) {
      const ax = x - C[i], az = z - C[i + 1];
      if (ax * C[i + 2] + az * C[i + 3] < -BLOCK) continue;   // (behind its start: the town, or the far side of it)
      const across = Math.abs(az * C[i + 2] - ax * C[i + 3]) - C[i + 4];
      if (across <= CORR_HOLD + RING_SLOP) return;
      m *= groundEase((across - CORR_HOLD - RING_SLOP) / (CORR_FULL - CORR_HOLD - RING_SLOP));
    }
    const W = this.waves, t = Math.atan2(z - this.mz, x - this.mx);
    let w = 0, ws = 0;
    for (let k = 0; k < 9; k += 3) { w += W[k + 2] * Math.cos(W[k] * t + W[k + 1]); ws += W[k + 2]; }
    const s = Math.sin(Math.PI * (d - RING_IN - RING_SLOP) / (RING_OUT - RING_IN - 2 * RING_SLOP));
    this.hy[k] = ((RING_LO + RING_HI) / 2 + (RING_HI - RING_LO) / 2 * w / ws) * s * s * m;
  }
  // Park block b's hill: its faces' pavement heights blended by the inverse square of the distance
  // to each face's back, which is each face's own height on its edge, plus a roll that is 0 within
  // ROLL_IN of the edges, and level over each pad out past its radius (PAD_HOLD, PAD_SKIRT). It is
  // written to hy[k].
  private parkHill(b: number, x: number, z: number, k: number): void {
    const B = this.G.blocks[b], fs = B.faces;
    let sw = 0, sh = 0, dm = Infinity, y = NaN;
    for (let j = 0; j < fs.length; j++) {
      const i = fs[j] >> 1, L = this.len[i];
      this.project(i, x, z);
      const s = this.ps < 0 ? 0 : this.ps > L ? L : this.ps, over = this.ps - s, n = Math.max(0, Math.abs(this.po) - (this.band[i] - 1));
      const d2 = n * n + over * over, h = this.street(i, s);
      if (d2 < 1e-12) { y = h; break; }
      sw += 1 / d2; sh += h / d2; if (d2 < dm) dm = d2;
    }
    if (y !== y) {
      const R = this.roll, o = 5 * b;
      y = sh / sw + R[o] * (0.5 + 0.25 * Math.cos(R[o + 1] * x + R[o + 3]) + 0.25 * Math.cos(R[o + 2] * z + R[o + 4])) * groundEase((Math.sqrt(dm) - ROLL_IN) / (ROLL_FULL - ROLL_IN));
    }
    const pads = this.pads.get(b);
    this.hy[k] = y;
    if (!pads) return;
    const hold = PAD_HOLD * parkCell(B.area);
    let w = 0, py = 0;
    for (let q = 0; q < pads.length; q++) {
      const p = pads[q], d = Math.sqrt((x - p[0]) * (x - p[0]) + (z - p[1]) * (z - p[1])) - p[2] - hold;
      if (d <= 0) { this.hy[k] = p[3]; return; }
      const e = 1 - groundEase(d / PAD_SKIRT);
      if (e > w) { w = e; py = p[3]; }
    }
    this.hy[k] = y + (py - y) * w;
  }
}

// Whether (x, z) is inside a polygon (citygraph.ts inPoly, without destructuring).
function groundInPoly(poly: [number, number][], x: number, z: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i], pj = poly[j], zi = pi[1], zj = pj[1];
    if ((zi > z) !== (zj > z) && x < ((pj[0] - pi[0]) * (z - zi)) / (zj - zi) + pi[0]) c = !c;
  }
  return c;
}

// The ground under street life drawn about one face f (crowd.ts, vignettes.ts), as Figures drapes
// it (figure.ts Drape). The rule is:
//
// 1. On f's own street, from the back of its pavement across the road, and from node to node
//    along it, the ground is f's profile at the point's station (Ground.face), flat across the street
//    and level over its junctions. The drape samples the profile at whole metres along f and
//    interpolates, which misses a vertical curve by under 2 mm, and its slope shears each part.
// 2. Anywhere else (past the pavement's back on a lot or in a park, round a corner, across a
//    junction onto the next street) it is Ground.at at the part's centre, unsheared, or the height
//    `hold` gives when the caller holds the vignette's parts there at one height.
//
// A draw sets the drape to a face, which empties its samples; a person takes 2 or 3 samples, a
// vignette 10 to 30. It allocates nothing.
export class FaceDrape {
  private gr: Ground = FLAT;
  private f = -1;
  // (f's street's line: its start, direction cos and sin, curvature, and an arc's centre and
  // radius; its length and half width; whether f runs against it.)
  private x0 = 0; private z0 = 0; private c = 1; private s = 0; private k = 0; private cx = 0; private cz = 0;
  private len = 0; private half = 0; private odd = false;
  private readonly tags = new Int32Array(16).fill(-1);
  private readonly vals = new Float64Array(16);
  // (The last projection: a and n in f's frame, and the way a grows across x and z.)
  private pa = 0; private pn = 0; private gax = 0; private gaz = 0;
  hold = NaN;   // (the one height every part past f's street stands at, when the caller holds them; NaN: none)

  set(gr: Ground, G: CityGraph, f: number): this {
    const st = G.streets[f >> 1];
    this.gr = gr; this.f = f; this.hold = NaN;
    this.x0 = st.x0; this.z0 = st.z0; this.c = Math.cos(st.h0); this.s = Math.sin(st.h0); this.k = Math.abs(st.k) < 1e-9 ? 0 : st.k;
    if (this.k !== 0) { this.cx = st.x0 - this.s / this.k; this.cz = st.z0 - this.c / this.k; }
    this.len = st.len; this.half = st.half; this.odd = (f & 1) === 1;
    this.tags.fill(-1);
    return this;
  }

  private project(x: number, z: number) {
    let s: number, o: number, gx: number, gz: number;
    if (this.k === 0) {
      const dx = x - this.x0, dz = z - this.z0;
      s = dx * this.c - dz * this.s; o = dx * this.s + dz * this.c; gx = this.c; gz = -this.s;
    } else {
      // (An arc: the point's angle round its centre gives its station, its distance its offset.)
      const sg = this.k > 0 ? 1 : -1, ux = (x - this.cx) * sg, uz = (z - this.cz) * sg, h = Math.atan2(ux, uz);
      s = angleDiff(h - Math.atan2(this.s, this.c)) / this.k; o = sg * Math.hypot(ux, uz) - 1 / this.k; gx = Math.cos(h); gz = -Math.sin(h);
    }
    if (this.odd) { this.pa = this.len - s; this.pn = -o - this.half; this.gax = -gx; this.gaz = -gz; }
    else { this.pa = s; this.pn = o - this.half; this.gax = gx; this.gaz = gz; }
  }
  private onStreet() { return this.pn <= 0 && this.pn >= -2 * this.half && this.pa >= 0 && this.pa <= this.len; }
  private sample(k: number) {
    const i = k & 15;
    if (this.tags[i] !== k) { this.tags[i] = k; this.vals[i] = this.gr.face(this.f, k); }
    return this.vals[i];
  }
  at(x: number, z: number, out: [number, number, number]) {
    this.project(x, z);
    if (this.onStreet()) {
      const k = Math.floor(this.pa), y0 = this.sample(k), sl = this.sample(k + 1) - y0;
      out[0] = y0 + sl * (this.pa - k); out[1] = sl * this.gax; out[2] = sl * this.gaz;
      return;
    }
    out[0] = this.hold === this.hold ? this.hold : this.gr.at(x, z); out[1] = 0; out[2] = 0;
  }
  // The rule itself at (x, z), unsampled.
  exact(x: number, z: number): number {
    this.project(x, z);
    return this.onStreet() ? this.gr.face(this.f, this.pa) : this.gr.at(x, z);
  }
}
