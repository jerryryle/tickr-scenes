// The banks Millbrook's drafting tool lays its tier rows by (tools/hilldraft.ts hdTierLots and
// hdUnlevel): the ground model the scene drew before the height field (src/ground.ts), kept here
// only so the tool drafts the same town. hdTierLots spaces each block's two rows by the bank
// between them (bankMin) and keeps each lot clear of a climbing street's blend (bankBlend), and the
// tool drops a lot this ground does not hold level (hdUnlevel). The scene reads none of it.
//
// A draped block, a tier block with a level face at its top height and one at its bottom, is
// drawn over a BANK_CELL grid. Each row of lots holds its street's height BANK_HOLD past its back
// and past each end, which is wider than a grid cell's diagonal (4.24 m), so no triangle that
// touches a lot slopes. The bank between two holds is a straight slope of at most BANK_SLOPE eased
// over BANK_CURVE at each end, the street profile's shape, so it needs bankMin(rise) m between
// them. A climbing street's pavement back meets the bank through a blend bankBlend(delta, g) wide,
// delta the street's height there less the bank's and g the bank's slope there, so the blend's and
// the bank's grades together stay within BANK_STEEP, less a twentieth for the grid's triangles.
import { HillGround } from "../src/ground.ts";
import type { GroundData } from "../src/ground.ts";
import type { CityGraph } from "../src/citygraph.ts";
import type { CityFileLot } from "../src/cityfile.ts";
import { lotFace } from "../src/cityfile.ts";

export const BANK_CELL = 3, BANK_HOLD = 4.5, BANK_CURVE = 4, BANK_SLOPE = 1 / 1.75, BANK_STEEP = 1 / 1.5;
export const bankMin = (rise: number) => rise / BANK_SLOPE + BANK_CURVE;
// A climbing face's blend widths (BankGround.bankHill): set every BLEND_STEP m along it from the
// section at BLEND_IN m in from its back and BLEND_NEAR stations either side, and changing by at
// most BLEND_EASE a metre along it.
const BLEND_STEP = 2, BLEND_IN = [0.5, 2, 4, 6, 9, 12, 16, 20], BLEND_NEAR = 2, BLEND_EASE = 0.25;
export const bankBlend = (delta: number, g: number) => Math.min(40, Math.max(4, Math.abs(delta) / Math.sqrt(Math.max(1e-4, (0.95 * BANK_STEEP) ** 2 - g * g))));

// A lot as the banks hold it: along face f from a0 to a1, d deep from the pavement's back.
export interface GroundLot { f: number; a0: number; a1: number; d: number }
// Each hand-shaped block's lots (cityfile.ts CityFileLot), by block id, as the banks hold them.
export function groundLots(G: CityGraph, file: (b: number) => readonly CityFileLot[] | undefined): Map<number, GroundLot[]> {
  const out = new Map<number, GroundLot[]>();
  for (const B of G.blocks) {
    const own = file(B.id);
    if (own?.length) out.set(B.id, own.map((L) => ({ f: lotFace(L), a0: L.a0, a1: L.a1, d: L.depth })));
  }
  return out;
}

// A hill town's ground with its draped blocks answered by their banks (the header) in place of the
// height field.
export class BankGround extends HillGround {
  // (Each draped block's faces, dfAt[b] to dfAt[b + 1] in dfF, each with its kind in dfK (0 at the
  // block's top height yU[b], 1 at its bottom yL[b], 2 climbing); and each level face's rows of lots
  // as holds, drAt[j] to drAt[j + 1]: from drA0 to drA1 along the face, drH deep from its pavement
  // back. No faces for a block that is not draped.)
  private readonly dfAt: Int32Array; private readonly dfF: Int32Array; private readonly dfK: Uint8Array;
  private readonly drAt: Int32Array; private readonly drA0: Float64Array; private readonly drA1: Float64Array; private readonly drH: Float64Array;
  private readonly yU: Float64Array; private readonly yL: Float64Array;
  // (Each climbing face of a draped block's blend widths at its stations, dcAt[j] to dcAt[j + 1] in dcW.)
  private readonly dcAt: Int32Array; private readonly dcW: Float64Array;

  constructor(G: CityGraph, lots: ReadonlyMap<number, readonly GroundLot[]>, D: GroundData) {
    super(G, D);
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
      for (const f of B.faces) { const st = G.streets[f >> 1]; hi = Math.max(hi, this.node(st.n0), this.node(st.n1)); lo = Math.min(lo, this.node(st.n0), this.node(st.n1)); }
      const kind = (f: number) => { const y = this.node(G.streets[f >> 1].n0); return !this.levelFace(f) ? 2 : y === hi ? 0 : y === lo ? 1 : 2; };
      if (!(hi > lo) || !B.faces.some((f) => kind(f) === 0) || !B.faces.some((f) => kind(f) === 1)) continue;
      this.yU[B.id] = hi; this.yL[B.id] = lo;
      for (const f of B.faces) {
        dF.push(f); dK.push(kind(f));
        const ks = (lots.get(B.id) ?? []).filter((L) => L.f === f).sort((p, q) => p.a0 - q.a0);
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
  }
  protected inBlock(b: number, x: number, z: number): number { return this.draped(b) ? this.bank(b, x, z) : super.inBlock(b, x, z); }
  draped(b: number): boolean { return this.dfAt[b + 1] > this.dfAt[b]; }
  // Draped block b's ground: its bank (bankHill) at the corners of its BANK_CELL grid, flat across
  // each triangle, at any point whether in the block or not. (The corners' heights go through by,
  // which keeps V8 from boxing each one it returns.)
  bank(b: number, x: number, z: number): number {
    const c = BANK_CELL, gx = Math.floor(x / c), gz = Math.floor(z / c), u = x / c - gx, v = z / c - gz, X = gx * c, Z = gz * c, H = this.by;
    this.bankHill(b, X, Z, 0);
    if (u === 0 && v === 0) return H[0];
    this.bankHill(b, X + c, Z + c, 1);
    if (u >= v) { this.bankHill(b, X + c, Z, 2); return H[0] + u * (H[2] - H[0]) + v * (H[1] - H[2]); }
    this.bankHill(b, X, Z + c, 2);
    return H[0] + v * (H[2] - H[0]) + u * (H[1] - H[2]);
  }
  private readonly by = new Float64Array(3);
  // Draped block b's bank (this file's header), written to by[k]. A is the point's distance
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
    this.by[k] = Math.min(this.yU[b], Math.max(this.yL[b], out));   // (a grid point past a climbing back extrapolates its blend)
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
}
