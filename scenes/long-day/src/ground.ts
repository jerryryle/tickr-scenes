// The ground of a hill town (a format-2 city file, cityfile.ts): one height object per plan,
// CityPlan.ground, which answers the height of the datum anywhere in the city's land. Every other
// city is flat and holds FLAT. Each hill town's drafting tool (docs/long-day-cities.md, "The drafting
// tools") draws it with its junctions' heights and bakes its height field.
//
// The datum is the height that is 0 in a flat city: the road's surface on a street or junction, a
// lot's door base on its pad, the block base elsewhere in a block. Everything the code puts at a
// fixed height today (0.02 on the road, CURB_H on the pavement, LOT_TOP on a lot) stays an offset
// added to it.
//
// The heights come from the graph and the file's height field alone, so a headless journey, a probe
// build and a drawn chunk all read the same ground:
//
// 1. Each junction has the height its file gives (CNode.y), flat over its whole plate.
// 2. A street is flat at its first junction's height out to that junction's mouth, flat at its
//    second's from its own mouth there, and eased between: a parabolic vertical curve of length
//    c from grade 0 to grade g, a straight grade g, and a parabola back to 0, with E the length
//    between the mouths and g = (y1 - y0) / (E - c). The curve is min(VERT_CURVE, E / 2) long, or
//    longer on a steep grade, so none bends tighter than VERT_RADIUS (easeOf). The profile is C1 and
//    its steepest grade is g. Across the street it is flat.
//    A winding road, a chain of streets joined at joints (citygraph.ts CNode.joint), has one such
//    profile over its whole length, from the junction at one end to the one at the other, so its
//    grade runs on through its bends. A joint's height is the profile's there, whatever its file
//    gives.
// 3. A block whose junctions share one height is level at it (its base).
// 4. A sloped block, a land block whose junctions differ in height or whose file marks it `field`, is
//    the height field's (FieldGrid, HillGround.field): a grid of heights the drafting tool bakes, which holds every lot's open area and the
//    land behind every pavement's back level with them and runs free between. It is flat across
//    each triangle of its grid, cut as city.ts fieldGround draws it.
// 5. Outside the town it is the countryside ring's (HillGround.ring): hills that rise from the
//    town's rim and fall back to 0 before the country road's own land begins.
//
// The field and the ring are drawn as triangles over a square grid of world points, and the ground
// there is that same surface. What stands on the ground (Ground.at) therefore stands on what is drawn.
//
// `at(x, z)` finds which of these holds a point through an index of its own, built once with the
// plan: each 60 m tile lists the streets whose bands cross it and the junctions whose plates reach
// it. A call looks in its own tile, makes no object and keeps no cache.
import { angleDiff, TILE } from "./citygraph.ts";
import type { CityGraph } from "./citygraph.ts";
import type { CityFileField } from "./cityfile.ts";
import { hash2 } from "./rng.ts";
import { BLOCK, LOT_TOP, RING } from "./grid.ts";
import { gateEnd } from "./citylimits.ts";
import type { Steps } from "./slices.ts";

export interface Ground {
  readonly flat: boolean;                      // true for every format-1 city
  readonly peak: number;                       // the highest ground in the town: its highest junction or field sample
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
  sloped(b: number): boolean;                  // whether block b is the height field's (header item 4)
  field(x: number, z: number): number;         // the height field's surface, in or out of a sloped block (0 off the grid)
  slope(x: number, z: number): number;         // the steepness of the field's triangle there, rise over run
  readonly grid: FieldGrid | null;             // the height field's samples (null in a town without one)
}

export const FLAT: Ground = {
  flat: true, peak: 0,
  at: () => 0, street: () => 0, streetAt: () => 0, grade: () => 0, cuts: () => [], node: () => 0, face: () => 0,
  levelFace: () => true, blockBase: () => 0, ring: () => 0, sloped: () => false, field: () => 0, slope: () => 0, grid: null,
};

// The countryside ring's grid (m), a tenth of a tile, so neighbouring chunks share their edges.
export const RING_CELL = 6;
// The steepest the land of a sloped block may be between neighbouring field samples (rise over
// run): tools/hilldraft.ts limits every triangle of the field to it.
export const FIELD_STEEP = 1 / 1.5;
// A rock face, which a town's drafting tool lets the field climb inside the zones it names
// (tools/hilltown.ts HillTown.cliff), may climb as steeply as 2.5 in 1. The camera's confine
// (longday.ts) and the director's raisedAt take the ground as no steeper than 1:1, so near a face
// they lift the camera early or drop the shot. The scene draws a triangle steeper than FIELD_STEEP
// as bare rock (city.ts fieldGround).
export const CLIFF_STEEP = 2.5;
// How far over the field its grass is drawn (city.ts fieldGround): the top of a block's ground slab
// elsewhere, so the grass lies 3 cm under every pavement's top as it does in a flat city.
export const FIELD_TOP = LOT_TOP - 0.01;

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
// The winding roads of a graph, each a chain of dedges from one junction to another joined at
// joints (citygraph.ts CNode.joint). A street with no joint at either end is in none.
export function roadChains(G: CityGraph): number[][] {
  const out: number[][] = [], seen = new Set<number>(), joint = (n: number) => G.nodes[n].joint;
  for (const st of G.streets) for (const d0 of [st.id * 2, st.id * 2 + 1]) {
    if (seen.has(d0 >> 1) || joint(G.dedgeFrom(d0)) || !joint(G.dedgeTo(d0))) continue;
    const ch = [d0];
    for (let d = d0; joint(G.dedgeTo(d));) { const a = G.nodes[G.dedgeTo(d)].arms.find((q) => q.street !== d >> 1)!; d = a.street * 2 + a.end; ch.push(d); }
    for (const d of ch) seen.add(d >> 1);
    out.push(ch);
  }
  return out;
}
const CHORD = 0.02;             // how far a drape's straight piece may miss a vertical curve, at most (m: cuts)

// What a hill town's ground is made from beside its graph: the junctions' heights when not the
// graph's own (the drafting tool tries heights out on a flat plan's graph), the city's seed (the
// shapes of its ring's hills) and its height field, decoded.
export interface GroundData {
  heights?: ArrayLike<number>;
  seed?: number;
  field?: FieldGrid;
  coast?: GroundCoast | null;
}
// A town's sea, as the ring asks it (outline.ts CityOutline.coastIn): how far a point lies inland
// of it.
export interface GroundCoast { coastIn(x: number, z: number): number }

// A hill town's height field, decoded (decodeField): (n + 1) by (n + 1) samples `cell` m apart from
// (x0, z0), row by row along x, z growing from row to row. Sample q is (q - FIELD_ZERO) centimetres
// above the datum, so every height from -10 m to 645 m is a whole centimetre.
export interface FieldGrid { x0: number; z0: number; cell: number; n: number; h: Uint16Array }
export const FIELD_ZERO = 1000;
// The field's text (cityfile.ts CityFileField `h`), one sample after another in the grid's order.
// Each sample is coded as its residual: its height in centimetres less the planar prediction from
// its neighbours, left + up - up-left, a neighbour off the grid counting as 0. A plane, a level
// block and a street's straight grade therefore code as runs of zero residuals.
// 1. A letter of FIELD_ALPHA at index i < 63 is the residual i - 31 (-31 to 31 cm).
// 2. FIELD_ALPHA's last letter, the escape, is followed by three letters, a base-64 number b, and
//    the residual is b - FIELD_ESC.
// 3. FIELD_RUN is followed by two letters, a base-64 number b, and stands for b + 2 zero residuals.
// The text needs no escaping in a JSON or TypeScript string. tools/cityfiles.ts fieldText writes it.
export const FIELD_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", FIELD_RUN = "~", FIELD_ESC = 131072;
// The field decoded from its text, in four pieces of rows (slices.ts). It throws on text that does
// not fill the grid exactly.
export function* decodeField(F: CityFileField): Steps<FieldGrid> {
  const W = F.n + 1, h = new Uint16Array(W * W), t = F.h, digit = new Int8Array(128).fill(-1), run = FIELD_RUN.charCodeAt(0);
  for (let i = 0; i < 64; i++) digit[FIELD_ALPHA.charCodeAt(i)] = i;
  const read = (at: number) => { const d = at < t.length ? digit[t.charCodeAt(at)] : -1; if (d < 0) throw new Error(`height field: no letter at ${at}`); return d; };
  // (v holds the signed centimetres of the row before and of this one, so the prediction needs no
  // offset; zeros counts the zero residuals of a run still to be laid.)
  const v = new Int32Array(W * 2);
  let p = 0, zeros = 0;
  for (let j = 0; j < W; j++) {
    const cur = (j & 1) * W, up = W - cur;
    for (let i = 0; i < W; i++) {
      let r = 0;
      if (zeros > 0) zeros--;
      else {
        const c = p < t.length ? t.charCodeAt(p) : -1;
        if (c === run) { zeros = read(p + 1) * 64 + read(p + 2) + 1; p += 3; }
        else {
          const d = read(p++);
          r = d < 63 ? d - 31 : read(p) * 4096 + read(p + 1) * 64 + read(p + 2) - FIELD_ESC;
          if (d === 63) p += 3;
        }
      }
      const left = i > 0 ? v[cur + i - 1] : 0, above = j > 0 ? v[up + i] : 0, diag = i > 0 && j > 0 ? v[up + i - 1] : 0;
      const y = r + left + above - diag;
      v[cur + i] = y;
      h[j * W + i] = y + FIELD_ZERO;
    }
    if ((j + 1) % Math.ceil(W / 4) === 0) yield;
  }
  if (p !== t.length || zeros) throw new Error(`height field: ${t.length - p} letters and ${zeros} zeros left over`);
  return { x0: F.x0, z0: F.z0, cell: F.cell, n: F.n, h };
}

// The countryside ring's ground (HillGround.ring) is the higher of two shapes: the town's own edge
// falling away, and the ring's hills. The edge is the rim's height, the town's ground at the nearest
// point of the rim (rimH), eased down to 0 at RING_OUT less RING_SLOP; within RING_CELL inside the
// rim the ground is the rim's height too, so the ring's cells that cross the rim meet the town's
// edge. A town whose rim is all at 0 has no edge, and its ring is its hills alone. A town keeps its
// rim at 0 within CORR_HOLD + RING_SLOP of each gate's and river mouth's axis, so the corridors
// below stay at 0 (tools/hilltown.ts check F5).
// The ring's hills: out from the rim, the box round the backs of the
// town's outermost pavements, the ground is 0 for RING_IN, rises to a crest A(θ) high and falls back
// to 0 at RING_OUT, which is LAND_SEAM in country.ts, where the country road's land begins (that
// module imports this one's, so the value is repeated here). A(θ), round the town's middle, is
// between RING_LO and RING_HI. A corridor out of each gate and each river mouth is held at 0 within
// CORR_HOLD of its axis (past the river's half width) and rises to the full hill by CORR_FULL. The
// drawn ground at a point is its triangle's corners' heights, each within RING_SLOP of it, so the hill
// itself is held at 0 that much further: the drawn ring is 0 exactly where these say.
// Off a town on the sea the ring, its hills and its edge alike, is held at 0 within COAST_HOLD of
// the sea (outline.ts coastIn), where outskirts.ts draws the coast's flat cells down to the water,
// and rises to its full height by COAST_FULL inland. The town keeps its own ground at 0 that near
// the sea too (tools/hilltown.ts check F5).
const COAST_HOLD = 25, COAST_FULL = 150;
const RING_SLOP = RING_CELL * Math.SQRT2;
const RING_IN = 25, RING_OUT = (RING - 1) * BLOCK, RING_LO = 6, RING_HI = 16, CORR_HOLD = 25, CORR_FULL = 90;
const groundEase = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export class HillGround implements Ground {
  readonly flat = false;
  readonly peak: number;
  private readonly ny: Float64Array;
  // (Per street: its profile's y0, y1, first mouth m0, eased length E, curve c and grade g; and its
  // line for projecting a point onto it: straight, its start and direction; an arc, its centre, its
  // start's angle round it, its radius and curvature.)
  // (A street's profile is its chain's, read at co + cd s: cy0 and cy1 are the chain's ends' heights.)
  private readonly cy0: Float64Array; private readonly cy1: Float64Array; private readonly co: Float64Array; private readonly cd: Float64Array;
  private readonly y0: Float64Array; private readonly y1: Float64Array; private readonly m0: Float64Array;
  private readonly E: Float64Array; private readonly c: Float64Array; private readonly g: Float64Array;
  private readonly sx: Float64Array; private readonly sz: Float64Array; private readonly sc: Float64Array; private readonly ss: Float64Array;
  private readonly sk: Float64Array; private readonly sr: Float64Array; private readonly sa: Float64Array;
  protected readonly len: Float64Array; protected readonly band: Float64Array; private readonly mEnd: Float64Array;
  private readonly base: Float64Array;
  // (Each block: 1 where it is sloped and the field answers it.)
  private readonly sl: Uint8Array;
  // (The index: tiles from (tx0, tz0), tw across; tile t's streets are tStreet[tsAt[t]..tsAt[t + 1]]
  // and its nodes tNode[tnAt[t]..tnAt[t + 1]], each node with its plate's squared radius.)
  private readonly tx0: number; private readonly tz0: number; private readonly tw: number; private readonly th: number;
  private readonly tsAt: Int32Array; private readonly tStreet: Int32Array; private readonly tnAt: Int32Array; private readonly tNode: Int32Array;
  private readonly plate2: Float64Array;
  // (The last projection's station and offset: scratch, so a projection makes no object.)
  protected ps = 0; protected po = 0;
  // (The ring: the rim's box (x0, z0, x1, z1) and its middle; A(θ)'s three waves, each its count
  // round the town, its phase and its weight; and each corridor's axis, its start, its direction
  // out and its half width.)
  private readonly rim = new Float64Array(4); private readonly mx: number; private readonly mz: number;
  private readonly waves = new Float64Array(9); private readonly corr: Float64Array;
  private readonly coast: GroundCoast | null;
  // (The rim's height along each side, west, north, east and south, every RING_CELL from its low
  // end, sampled from the town's ground half a metre inside the rim; null where the rim is all at 0.)
  private readonly rimSide: Float64Array[] | null;
  // The file's height field, decoded (decodeField), or null; and its grid's corner, cell and cells
  // across (n, or -1 with no field) and samples, which `field` reads.
  readonly grid: FieldGrid | null;
  private readonly fx0: number; private readonly fz0: number; private readonly fc: number; private readonly fn: number; private readonly fh: Uint16Array;

  constructor(protected readonly G: CityGraph, D: GroundData) {
    const N = G.nodes.length, S = G.streets.length, F = D.field ?? null;
    this.grid = F; this.coast = D.coast ?? null;
    this.fx0 = F?.x0 ?? 0; this.fz0 = F?.z0 ?? 0; this.fc = F?.cell ?? 1; this.fn = F ? F.n : -1; this.fh = F?.h ?? new Uint16Array(0);
    this.ny = Float64Array.from({ length: N }, (_, i) => D.heights ? D.heights[i] : G.nodes[i].y);
    this.y0 = new Float64Array(S); this.y1 = new Float64Array(S); this.m0 = new Float64Array(S);
    this.E = new Float64Array(S); this.c = new Float64Array(S); this.g = new Float64Array(S);
    this.sx = new Float64Array(S); this.sz = new Float64Array(S); this.sc = new Float64Array(S); this.ss = new Float64Array(S);
    this.sk = new Float64Array(S); this.sr = new Float64Array(S); this.sa = new Float64Array(S);
    this.len = new Float64Array(S); this.band = new Float64Array(S); this.mEnd = new Float64Array(S);
    this.cy0 = new Float64Array(S); this.cy1 = new Float64Array(S); this.co = new Float64Array(S); this.cd = new Float64Array(S).fill(1);
    for (const st of G.streets) {
      const i = st.id, m0 = G.faceA0(i * 2), m1 = G.faceEndMouth(i * 2), E = Math.max(0, st.len - m0 - m1), y0 = this.ny[st.n0], y1 = this.ny[st.n1];
      const { c, g } = easeOf(E, y1 - y0);
      this.y0[i] = y0; this.y1[i] = y1; this.m0[i] = m0; this.E[i] = E; this.c[i] = c; this.g[i] = g;
      this.cy0[i] = y0; this.cy1[i] = y1; this.co[i] = -m0;
      this.len[i] = st.len; this.band[i] = st.half + 1; this.mEnd[i] = st.len - m1;
      this.sk[i] = st.k; this.sc[i] = Math.cos(st.h0); this.ss[i] = Math.sin(st.h0);
      if (Math.abs(st.k) < 1e-9) { this.sx[i] = st.x0; this.sz[i] = st.z0; this.sk[i] = 0; }
      else {
        const r = 1 / st.k;
        this.sx[i] = st.x0 - Math.sin(st.h0) * r; this.sz[i] = st.z0 - Math.cos(st.h0) * r;
        this.sr[i] = Math.abs(r); this.sa[i] = Math.atan2(st.z0 - this.sz[i], st.x0 - this.sx[i]);
      }
    }
    for (const ch of roadChains(G)) {
      const a = ch[0], b = ch[ch.length - 1], y0 = this.ny[G.dedgeFrom(a)], y1 = this.ny[G.dedgeTo(b)], m0 = G.faceA0(a);
      const E = Math.max(0, ch.reduce((t, d) => t + G.faceLen(d), 0) - m0 - G.faceEndMouth(b)), { c, g } = easeOf(E, y1 - y0);
      let at = -m0;
      for (const d of ch) {
        const i = d >> 1, L = G.faceLen(d);
        this.E[i] = E; this.c[i] = c; this.g[i] = g; this.cy0[i] = y0; this.cy1[i] = y1;
        this.cd[i] = d & 1 ? -1 : 1; this.co[i] = d & 1 ? at + L : at;
        at += L;
      }
      for (const d of ch) {
        const i = d >> 1;
        this.y0[i] = this.street(i, 0); this.y1[i] = this.street(i, this.len[i]);
        if (d !== b) this.ny[G.dedgeTo(d)] = d & 1 ? this.y0[i] : this.y1[i];
      }
    }
    // Each block's base, and whether it is sloped: a land block whose junctions differ in height, or
    // that its file marks (CBlock.field), answered by the field where the field's grid holds the whole
    // block (tools/hilldraft.ts refuses a block outside it, its check F6).
    this.base = new Float64Array(G.blocks.length); this.sl = new Uint8Array(G.blocks.length);
    const gx1 = this.fx0 + this.fn * this.fc, gz1 = this.fz0 + this.fn * this.fc;
    for (const B of G.blocks) {
      let lo = Infinity, hi = -Infinity;
      for (const f of B.faces) { const st = G.streets[f >> 1]; lo = Math.min(lo, this.ny[st.n0], this.ny[st.n1]); hi = Math.max(hi, this.ny[st.n0], this.ny[st.n1]); }
      this.base[B.id] = Number.isFinite(lo) ? lo : 0;
      this.sl[B.id] = F && !B.water && (hi > lo || B.field) && B.poly.every(([x, z]) => x >= this.fx0 && x <= gx1 && z >= this.fz0 && z <= gz1) ? 1 : 0;
    }
    let peak = 0;
    for (let i = 0; i < N; i++) peak = Math.max(peak, this.ny[i]);
    for (let k = 0; k < this.fh.length; k++) peak = Math.max(peak, (this.fh[k] - FIELD_ZERO) / 100);
    this.peak = peak;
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
    this.rimSide = null;
    const sides: Float64Array[] = [];
    let high = false;
    for (let sd = 0; sd < 4; sd++) {
      const alongX = sd % 2 === 1, lo = alongX ? rx0 : rz0, hi = alongX ? rx1 : rz1, n = Math.ceil((hi - lo) / RING_CELL) + 1, a = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const t = Math.min(hi, lo + i * RING_CELL);
        a[i] = alongX ? this.at(t, sd === 1 ? rz0 + 0.5 : rz1 - 0.5) : this.at(sd === 0 ? rx0 + 0.5 : rx1 - 0.5, t);
        if (Math.abs(a[i]) > 0.005) high = true;
      }
      sides.push(a);
    }
    if (high) this.rimSide = sides;
  }
  // The rim's height at (x, z), a point on the rim: its side's samples, interpolated.
  private rimH(x: number, z: number): number {
    const r = this.rim, S = this.rimSide!;
    const dW = Math.abs(x - r[0]), dN = Math.abs(z - r[1]), dE = Math.abs(r[2] - x), dS = Math.abs(r[3] - z), m = Math.min(dW, dN, dE, dS);
    const sd = m === dW ? 0 : m === dN ? 1 : m === dE ? 2 : 3, a = S[sd], u = (sd % 2 ? x - r[0] : z - r[1]) / RING_CELL;
    const i = Math.max(0, Math.min(a.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - i));
    return a[i] + (a[i + 1] - a[i]) * f;
  }
  private tileOf(tx: number, tz: number) {
    const i = tx - this.tx0, j = tz - this.tz0;
    return i < 0 || j < 0 || i >= this.tw || j >= this.th ? -1 : j * this.tw + i;
  }
  // (x, z) projected onto street i's centre line: ps its station (unclamped), po its offset to the right.
  protected project(i: number, x: number, z: number) {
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
    // In a block: the field in a sloped one, else its base.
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
  protected inBlock(b: number, x: number, z: number): number { return this.sl[b] ? this.field(x, z) : this.base[b]; }
  street(i: number, s: number): number {
    const u = this.co[i] + this.cd[i] * s, E = this.E[i], c = this.c[i], g = this.g[i], y0 = this.cy0[i];
    if (g === 0) return y0;
    if (u <= 0) return y0;
    if (u >= E) return this.cy1[i];
    if (u < c) return y0 + g * u * u / (2 * c);
    if (u <= E - c) return y0 + g * (u - c / 2);
    return this.cy1[i] - g * (E - u) * (E - u) / (2 * c);
  }
  // (Past either end, the junction's height there: street clamps.)
  streetAt(i: number, x: number, z: number): number { this.project(i, x, z); return this.street(i, this.ps); }
  grade(i: number, s: number): number {
    const u = this.co[i] + this.cd[i] * s, E = this.E[i], c = this.c[i], g = this.g[i] * this.cd[i];
    if (g === 0 || u <= 0 || u >= E) return 0;
    if (u < c) return g * u / c;
    if (u <= E - c) return g;
    return g * (E - u) / c;
  }
  // (Each vertical curve is cut into n equal chords, as few as keep each within CHORD of the
  // parabola: a chord l long misses it by g l^2 / (8 c) at most.)
  cuts(i: number, s0: number, s1: number): number[] {
    if (this.g[i] === 0) return [];
    const E = this.E[i], c = this.c[i], n = Math.max(1, Math.ceil(Math.sqrt(Math.abs(this.g[i]) * c / (8 * CHORD)))), all: number[] = [];
    for (let k = 0; k <= n; k++) all.push(c * k / n);
    for (let k = n; k >= 0; k--) all.push(E - c * k / n);
    // (The chain's stations as the street's own, in its own order.)
    const out: number[] = [], own = all.map((u) => (u - this.co[i]) * this.cd[i]);
    if (this.cd[i] < 0) own.reverse();
    for (const s of own) if (s >= s0 && s <= s1 && out[out.length - 1] !== s) out.push(s);
    return out;
  }
  node(id: number): number { return this.ny[id]; }
  face(f: number, a: number): number { const i = f >> 1; return this.street(i, f & 1 ? this.len[i] - a : a); }
  levelFace(f: number): boolean { const i = f >> 1; return this.y0[i] === this.y1[i]; }
  blockBase(b: number): number { return this.base[b]; }
  sloped(b: number): boolean { return this.sl[b] === 1; }
  // The field's surface at (x, z): each cell cut from its corner (X, Z) to (X + cell, Z + cell), the
  // height flat across each half between its corners' samples, as city.ts fieldGround draws it; 0
  // off the grid. (Summed in centimetres and divided last, so a level cell answers its samples'
  // height exactly, as a lot's pad or a level face's datum has it.)
  field(x: number, z: number): number {
    const n = this.fn, u = (x - this.fx0) / this.fc, v = (z - this.fz0) / this.fc;
    if (!(u >= 0 && v >= 0 && u <= n && v <= n)) return 0;
    const i = u < n ? Math.floor(u) : n - 1, j = v < n ? Math.floor(v) : n - 1, fu = u - i, fv = v - j, h = this.fh, k = j * (n + 1) + i, a = h[k];
    if (fu >= fv) return (a - FIELD_ZERO + (h[k + 1] - a) * fu + (h[k + n + 2] - h[k + 1]) * fv) / 100;
    return (a - FIELD_ZERO + (h[k + n + 2] - h[k + n + 1]) * fu + (h[k + n + 1] - a) * fv) / 100;
  }
  // The rise over run of the field's triangle at (x, z) (`field`'s cut), 0 off the grid.
  slope(x: number, z: number): number {
    const n = this.fn, u = (x - this.fx0) / this.fc, v = (z - this.fz0) / this.fc;
    if (!(u >= 0 && v >= 0 && u <= n && v <= n)) return 0;
    const i = u < n ? Math.floor(u) : n - 1, j = v < n ? Math.floor(v) : n - 1, h = this.fh, k = j * (n + 1) + i;
    const up = u - i >= v - j, dx = up ? h[k + 1] - h[k] : h[k + n + 2] - h[k + n + 1], dz = up ? h[k + n + 2] - h[k + 1] : h[k + n + 1] - h[k];
    return Math.sqrt(dx * dx + dz * dz) / (100 * this.fc);
  }
  // The countryside ring's ground: its hill (ringHill) at the corners of the RING_CELL grid, flat
  // across each triangle as outskirts.ts draws it. (Well inside the rim and past RING_OUT, 0 at once.)
  ring(x: number, z: number): number {
    const r = this.rim, dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]), d2 = dx * dx + dz * dz;
    if (d2 > (RING_OUT + 2 * RING_CELL) ** 2) return 0;
    if (!this.rimSide ? d2 < (RING_IN - 2 * RING_CELL) ** 2 : d2 === 0 && Math.min(x - r[0], z - r[1], r[2] - x, r[3] - z) > 2 * RING_CELL) return 0;
    const c = RING_CELL, gx = Math.floor(x / c), gz = Math.floor(z / c), u = x / c - gx, v = z / c - gz, X = gx * c, Z = gz * c, H = this.hy;
    this.ringHill(X, Z, 0);
    if (u === 0 && v === 0) return H[0];
    this.ringHill(X + c, Z + c, 1);
    if (u >= v) { this.ringHill(X + c, Z, 2); return H[0] + u * (H[2] - H[0]) + v * (H[1] - H[2]); }
    this.ringHill(X, Z + c, 2);
    return H[0] + v * (H[2] - H[0]) + u * (H[1] - H[2]);
  }
  // (The ring's grid corners' heights go through hy, which keeps V8 from boxing each one it returns.
  // A grid corner itself is its own height, which outskirts.ts asks for each cell's corners.)
  private readonly hy = new Float64Array(3);
  // The ring's hill (the comment at RING_IN): A(θ) sin² of π across the span from RING_IN to
  // RING_OUT, less RING_SLOP at each end, at d, the distance out from the rim; times each corridor's
  // rise; or the town's edge falling away (the comment at RING_IN), where that is higher. It is
  // written to hy[k].
  private ringHill(x: number, z: number, k: number): void {
    const r = this.rim, dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]), d = Math.sqrt(dx * dx + dz * dz);
    let edge = 0;
    if (this.rimSide) {
      if (d === 0) edge = Math.min(x - r[0], z - r[1], r[2] - x, r[3] - z) <= RING_CELL ? this.rimH(x, z) : 0;
      else edge = this.rimH(Math.min(r[2], Math.max(r[0], x)), Math.min(r[3], Math.max(r[1], z))) * (1 - groundEase(d / (RING_OUT - RING_SLOP)));
    }
    // (Near the sea, everything held down to 0: the comment at COAST_HOLD.)
    const sea = this.coast ? groundEase((this.coast.coastIn(x, z) - COAST_HOLD - RING_SLOP) / (COAST_FULL - COAST_HOLD - RING_SLOP)) : 1;
    edge *= sea;
    this.hy[k] = edge;
    if (sea === 0 || d <= RING_IN + RING_SLOP || d >= RING_OUT - RING_SLOP) return;
    const C = this.corr;
    let m = sea;
    for (let i = 0; i < C.length; i += 5) {
      const ax = x - C[i], az = z - C[i + 1];
      if (ax * C[i + 2] + az * C[i + 3] < -BLOCK) continue;   // (behind its start: the town, or the far side of it)
      const across = Math.abs(az * C[i + 2] - ax * C[i + 3]) - C[i + 4];
      if (across <= CORR_HOLD + RING_SLOP) return;   // (hy[k] keeps the edge)
      m *= groundEase((across - CORR_HOLD - RING_SLOP) / (CORR_FULL - CORR_HOLD - RING_SLOP));
    }
    const W = this.waves, t = Math.atan2(z - this.mz, x - this.mx);
    let w = 0, ws = 0;
    for (let k = 0; k < 9; k += 3) { w += W[k + 2] * Math.cos(W[k] * t + W[k + 1]); ws += W[k + 2]; }
    const s = Math.sin(Math.PI * (d - RING_IN - RING_SLOP) / (RING_OUT - RING_IN - 2 * RING_SLOP));
    this.hy[k] = Math.max(edge, ((RING_LO + RING_HI) / 2 + (RING_HI - RING_LO) / 2 * w / ws) * s * s * m);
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
