// What the houses of several styles are drawn with.
// A function's K is the style's own record of the building it draws. It names the fields the function reads, so any style's fits.
import type { Batch } from "../geom.ts";
import type { SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import { shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbFace, sbFlat, sbPt, sbQ, sbRound, sbTri, sbWall } from "../streetblocks.ts";
import { KIT_SHINE, kitFine } from "./kit.ts";

export interface HousePlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface HousePane { a: number; z: number; u: number; v: number; k: string }
export type HouseLine = readonly (readonly [x: number, y: number])[];
export type HousePt = readonly [p: number, n: number, y: number];
export interface HouseHole { a: number; z: number; u: number; v: number; k: string }
export interface HouseWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: HouseHole[]; side?: boolean }
export type HouseRectP = readonly [p0: number, p1: number, n0: number, n1: number];
export type HouseQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
export interface HouseHoleB { a: number; z: number; u: number; v: number; k: string; s?: number }

export const HOUSE_AMBER = 0xf0b060;
export const HOUSE_GLASS = 0x6f8b98;
export const houseTop = (K: {  }, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const houseEnd = (K: { b: Building; s: Batch; R: SbRect; left: boolean }, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const houseOut = (K: { b: Building; room: number }, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const houseY = (K: { h1: number; fh: number }, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of a box's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function houseInset(K: { planes: HousePlane[] }, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// What is left of t0..t1 without the holes that cross u..v.
export function houseLess(t0: number, t1: number, H: readonly HousePane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
export const houseGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): HouseLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const houseBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): HouseLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
// A pane in the middle of a gable.
export const houseLoft = (m: number, w: number, u: number, v: number, k = "w"): HousePane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
// Upright posts, clear of the way to the door: one that would stand in it moves to its edge.
export function housePostsAt(K: { w: number; lane: number; ky: number; pd: number }, ps: readonly number[], th: number, y0: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.03, Math.min(K.w - th / 2 - 0.03, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.02 && p < K.w - th / 2 - 0.02 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export function housePipe(K: { F: SbFace; s: Batch }, p: number, n: number, y0: number, y1: number, r = 0.12) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, 0x5a5650, 5); kitFine(K, () => K.s.cone(x, y1 + 0.16, z, r * 2.3, 0.22, 0x6a5a4c, 5)); houseTop(K, y1); }
// The number of a shop pane. The shader gives a run of three numbers one kind of window (facade.ts), so all of a shop's panes are numbered inside one run.
export function houseShopCell(K: { b: Building; cell: number }, tile: number): number { const c = Math.floor(tile * 7.13) % 3; return 3 * (1 + K.b.model % 997) + (3 - c) % 3 + K.cell++ % 3; }
export const houseLo = (K: { ends: readonly [Flank, Flank] }, p: number, y = 9, n = 0) => Math.max(p, K.ends[0] === "street" ? (y >= SB_LOW ? -SB_OVER + 0.02 : 0.013) : n < -0.01 ? 0.055 : 0.013);
export const houseHi = (K: { w: number; ends: readonly [Flank, Flank] }, p: number, y = 9, n = 0) => Math.min(p, K.w - (K.ends[1] === "street" ? (y >= SB_LOW ? 0.02 - SB_OVER : 0.013) : n < -0.01 ? 0.055 : 0.013));
// A place to part the front, `t` of the way along: off the door, `lo` from the near end and `hi` from the far one. Where the far part would be narrower than `hi`, it is the near side of the door.
export function houseCut(K: { a: number; W: number; near: number; q1: number; pd: number; z: number }, t: number, lo = 2, hi = 1.6): number { let p = K.a + K.W * t; if (p > K.near - 0.04 && p < K.q1 + 0.2) p = p > K.pd && K.z - K.q1 - 0.2 >= hi ? K.q1 + 0.2 : K.near - 0.04; if (p > K.z - hi) p = Math.min(K.near - 0.04, K.z - hi); return Math.max(p, Math.min(K.a + lo, K.near - 0.04)); }
// A triangle and a quad by corners [p, n, y], facing roughly h.
export function houseTriTag(K: { F: SbFace; s: Batch }, P: HousePt, Q: HousePt, R: HousePt, h: HousePt, c: number, tag = 0) {
  const g = (v: HousePt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag < 0); if (tag) K.s.aux.set(0, 0, -1);
}
export const houseQuadTag = (K: { F: SbFace; s: Batch }, P: HousePt, Q: HousePt, R: HousePt, S: HousePt, h: HousePt, c: number, tag = 0) => { houseTriTag(K, P, Q, R, h, c, tag); houseTriTag(K, P, R, S, h, c, tag); };
// The same on a face, by corners [t, y], `o` out from it. Glass (`lit`) is a point of the sash's own tile, so a pane of any shape is lit as the others are.
export function houseFlat(K: { s: Batch; cell: number }, F: SbFace, o: number, P: readonly (readonly [number, number])[], c: number, lit = false, tag = 0) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h = [H[0] - O[0], 0, H[1] - O[1]] as const, q = P.map(([t, y]) => { const [x, z] = sbPt(F, t, o); return [x, y, z] as const; }); if (lit) K.s.aux.set(K.cell++ + 57 / 128, 1 - 46 / 128, FACADE.VICT_SASH); if (tag) K.s.aux.set(0, 0, tag);
  for (let i = 2; i < q.length; i++) K.s.tri(...q[0], ...q[i - 1], ...q[i], c, h, lit || tag < 0); if (lit || tag) K.s.aux.set(0, 0, -1);
}
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of a box's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function houseInsetPast(K: { planes: { k: string; at: number; a: number; z: number; u: number; v: number }[] }, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.0125 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// n places evenly over a..z, the ends included, or (`mid`) the middles of n bays.
export const houseEven = (a: number, z: number, n: number, mid = false) => Array.from({ length: n + (mid ? 0 : 1) }, (_, i) => a + (z - a) * (i + (mid ? 0.5 : 0)) / n);
// A board across a wall. `far` keeps it from afar. It stops either side of the door.
export function houseBand(K: { ends: readonly [Flank, Flank]; w: number; s: Batch }, W: HouseWall, y0: number, y1: number, c: number, far = false, a = W.a, z = W.z, e = 0.016) {
  y0 = Math.max(y0, W.u); y1 = Math.min(y1, W.v); if (y1 - y0 < 0.05) return; if (W.o > 0.01 && !W.side) { a = Math.max(a, houseLo(K, 0, 0, -1)); z = Math.min(z, houseHi(K, K.w, 0, -1)); }
  const m = K.s.mark(); for (const [p, q] of houseLess(a, z, W.H.filter((h) => h.k === "door"), y0, y1)) sbQ(W.F, p, q, W.o + e, y0, y1, c); if (!far) K.s.fineFrom(m);
}
// After dark four great panes in five glow a lantern's gold (facade.ts, aux.z -5).
export const houseGlow = (K: { cell: number; b: Building }) => (hash2(K.cell++, K.b.model, 0x91, 7) < 0.8 ? -5 : -1);
export const houseArc = (m: number, r: number, y: number, h: number, n: number, q = 0): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [m + Math.cos(f) * (r + q), y + Math.sin(f) * (h + q)]; });
// A polygon of glass, over its frame, with upright bars `n` across. `P` is anticlockwise or clockwise, and `head` gives its top at t.
export function housePeak(K: { s: Batch; cell: number; b: Building; bar: number }, F: SbFace, o: number, P: readonly (readonly [number, number])[], n: number, u: number, head: (t: number) => number) {
  const ts = P.map((q) => q[0]), a = Math.min(...ts), z = Math.max(...ts); houseFlat(K, F, o + 0.044, P, HOUSE_GLASS, false, houseGlow(K));
  kitFine(K, () => { for (let i = 1; i < n; i++) { const t = a + (z - a) * i / n; if (head(t) - u > 0.2) sbQ(F, t - 0.04, t + 0.04, o + 0.058, u, head(t), K.bar); } });
}
// A row of letters for a wall `len` long: `pat` over and over, one letter to about `step` m.
export const houseRow = (len: number, pat: string, step = 2.3) => Array.from({ length: sbRound(len / step, 1, 18) }, (_, i) => pat[i % pat.length]).join("");
// The row `r` over `len` metres without the windows that a tower reaching to `to` metres would cover.
export const houseBlank = (r: string, len: number, to: number) => [...r].map((c, i) => ((i + 0.5) * len / r.length - 0.75 < to ? "." : c)).join("");
export const houseUp = (n: number, low: string, up: string, last = up) => Array.from({ length: n }, (_, i) => (i === 0 ? low : i === n - 1 ? last : up)).join("/");
export const houseHoleW = (m: number, w: number, u: number, v: number, k = "W"): HouseHole => ({ a: m - w / 2, z: m + w / 2, u, v, k });
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a spire or a leaning shaft.
export function houseTaperPlain(K: { ends: readonly [Flank, Flank]; w: number; F: SbFace; s: Batch }, lo: HouseRectP, y0: number, hi: HouseRectP, y1: number, c: number, o: { parts?: string; top?: number; rows?: number } = {}) {
  const V = (R: HouseRectP, y: number): HousePt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V([houseLo(K, lo[0], y0, lo[2]), houseHi(K, lo[1], y0, lo[2]), lo[2], lo[3]], y0), B = V(hi, y1), H: HousePt[] = [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.3], [-1, 0, 0.3]], parts = o.parts ?? "frbl"; houseTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.95, 0.92, 0.97][i]), wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03; houseTriTag(K, A[i], A[j], B[j], H[i], col); if (wide) houseTriTag(K, A[i], B[j], B[i], H[i], col);
    if (o.rows && i !== 2) kitFine(K, () => { const run = i % 2 ? Math.abs(B[i][0] - A[i][0]) : Math.abs(B[i][1] - A[i][1]), l = Math.hypot(run, y1 - y0), n = o.rows!, nx = H[i][0] * (y1 - y0) / l * 0.02, nn = H[i][1] * (y1 - y0) / l * 0.02, ny = run / l * 0.02, mix = (P: HousePt, Q: HousePt, u: number): HousePt => [P[0] + (Q[0] - P[0]) * u + nx, P[1] + (Q[1] - P[1]) * u + nn, P[2] + (Q[2] - P[2]) * u + ny]; for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / l; houseQuadTag(K, mix(A[i], B[i], u - w), mix(A[j], B[j], u - w), mix(A[j], B[j], u + w), mix(A[i], B[i], u + w), H[i], shade(col, 0.82)); } });
  }
  if (o.top !== undefined) houseQuadTag(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top);
}
// A rail of two bars on posts, h tall, seen from both sides.
export const houseRail = (K: { trim: number; s: Batch; ends: readonly [Flank, Flank]; w: number; F: SbFace }, p0: number, p1: number, n: number, y: number, c = K.trim, h = 0.9) => kitFine(K, () => { p0 = houseLo(K, p0, y, n); p1 = houseHi(K, p1, y, n); if (p1 - p0 < 0.4) return; for (const q of [0.45, 1]) for (const e of [1, -1]) sbWall(K.F, p0, -n, p1, -n, 0, e, y + h * q - 0.07, y + h * q, c); const k = sbRound((p1 - p0) / 1.5, 1, 7); for (let i = 0; i <= k; i++) { const t = Math.max(p0 + 0.05, Math.min(p1 - 0.05, p0 + (p1 - p0) * i / k)); sbQ(K.F, t - 0.05, t + 0.05, -n + 0.014, y, y + h + 0.06, c); } });
// Brackets at the heads of posts, which make an arch of each bay.
export const houseBraces = (K: { s: Batch; ky: number; q0: number; q1: number; cell: number; F: SbFace }, ps: readonly number[], n: number, y: number, q: number, c: number) => kitFine(K, () => { for (let i = 1; i < ps.length; i++) { const e = Math.min(q, (ps[i] - ps[i - 1]) * 0.4); if (y - e < K.ky && ps[i] > K.q0 && ps[i - 1] < K.q1) continue; houseFlat(K, K.F, -n, [[ps[i - 1], y], [ps[i - 1] + e, y], [ps[i - 1], y - e]], c); houseFlat(K, K.F, -n, [[ps[i], y], [ps[i] - e, y], [ps[i], y - e]], c); } });
// The underside of a deck whose floor is at y: over the door it is thinner.
export const houseUnder = (K: { ky: number }, y: number) => Math.max(y - 0.24, Math.min(y - 0.1, K.ky - 0.02));
export const houseHole = (m: number, w: number, u: number, v: number, k = "w"): HouseHole => ({ a: m - w / 2, z: m + w / 2, u, v, k });
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by.
export function houseTri(K: { F: SbFace; s: Batch }, P: HousePt, Q: HousePt, R: HousePt, h: HousePt, c: number, tag?: number) {
  const g = (v: HousePt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const houseQuad = (K: { F: SbFace; s: Batch }, P: HousePt, Q: HousePt, R: HousePt, S: HousePt, h: HousePt, c: number, tag?: number) => { houseTri(K, P, Q, R, h, c, tag); houseTri(K, P, R, S, h, c, tag); };
export const houseGambrel = (a: number, z: number, y: number, rise: number): HouseLine => [[a, y], [a + (z - a) * 0.17, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.17, y + rise * 0.62], [z, y]];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function houseTaper(K: { F: SbFace; s: Batch; big: boolean; many: boolean }, lo: HouseQuadR, y0: number, hi: HouseQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: HouseQuadR, y: number): HousePt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: HousePt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; houseTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: HousePt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) houseTri(K, A[i], A[j], B[j], h, col); if (wide) houseTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) kitFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: HousePt): HousePt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: HousePt, Q: HousePt, u: number): HousePt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); houseQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): HousePt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; houseQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) houseQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) houseQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? HOUSE_AMBER : o.under, o.glow ? KIT_SHINE : undefined);
}
// Curved brackets either side of a post's head.
export function houseKnees(K: { w: number; s: Batch; F: SbFace }, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { kitFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) houseTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// Its roof: a cone or, with `bell`, one that flares at the foot, with a dark underside and a spike.
export function houseCone(K: { F: SbFace; s: Batch }, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; bell?: boolean; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = o.bell ? [[r, 0], [r * 0.5, h * 0.34], [0, h]] : [[r, 0], [0, h]], at = (i: number, k: number): HousePt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; houseTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: HousePt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { houseTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) houseTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) kitFine(K, () => houseTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
export function houseCrest(K: { s: Batch; F: SbFace }, P: HousePt, Q: HousePt, h = 0.5) { kitFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): HousePt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) houseTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], 0x33302c); } }); }
// The face along a line on F from (ta, oa) to (tb, ob).
export function houseSeg(F: SbFace, ta: number, oa: number, tb: number, ob: number): SbFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L, m = Math.max(oa, ob);
  return { ...F, a: F.a + F.da * ta + F.oa * oa, n: F.n + F.dn * ta + F.on * oa, da: F.da * ct + F.oa * co, dn: F.dn * ct + F.on * co, oa: F.oa * ct - F.da * co, on: F.on * ct - F.dn * co, L, low: F.low - m, high: F.high - m, c0: false, c1: false };
}
export function houseDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * (i + 0.5) / n) * r, o, y + Math.sin(2 * Math.PI * (i + 0.5) / n) * r]; for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. Those in `near` go when far off.
export function houseBox(K: { F: SbFace; b: Building; room: number; ends: readonly [Flank, Flank]; w: number; rear: number; planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; s: Batch }, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", near = "", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const all = parts + near, e = (k: string, at: number, a: number, z: number, u: number, v: number) => (all.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  const draw = (q: string) => {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  };
  for (const q of parts) draw(q); if (near) kitFine(K, () => { for (const q of near) draw(q); });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash with shutters where the house has them, "W" one without, "t" a tall one, "p" a pair, "q" a wide one, "e" a low one under the eaves, "a" one under a round head,
// "l" one under a pointed head, "o" a round one, "f" a half-round fan, "n" a slit, "D" a door, "G" a great window, and "g" glass from floor to ceiling, which runs together. On the door's wall they leave the entrance clear.
export function houseHoles(K: { q0: number; q1: number; ky: number; sh: boolean; pd: number }, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): HouseHoleB[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: HouseHoleB[] = [], keep: HouseHoleB = { a: K.q0 - 0.16, z: K.q1 + 0.16, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    const sh = K.sh && (k === "w" || k === "t"); let e = Math.min(0.48, W * (sh ? 0.27 : 0.33)), u = y0 + 0.85, v = Math.min(y1 - 0.42, u + 1.6);
    if (k === "t") { u = y0 + 0.4; v = y1 - 0.45; } else if (k === "p") { e = Math.min(0.92, W * 0.4); } else if (k === "q") { e = Math.min(1.3, W * 0.41); u = y0 + 0.75; v = Math.min(y1 - 0.42, u + 1.5); } else if (k === "e") { e = Math.min(0.55, W * 0.34); v = y1 - 0.42; u = Math.max(y0 + 0.12, v - 0.5); } else if (k === "a" || k === "l") { e = Math.min(0.46, W * 0.32); v = y1 - 0.4 - e * (k === "l" ? 1.6 : 1); u = Math.max(y0 + 0.5, v - 1.5); }
    else if (k === "o") { e = Math.min(0.5, W * 0.36, H * 0.3); const y = y0 + H * 0.54; u = y - e; v = y + e; } else if (k === "f") { e = Math.min(0.9, W * 0.4); u = y0 + H * 0.4; v = u + e * 0.95; } else if (k === "n") { e = 0.18; u = y0 + 0.4; v = y1 - 0.45; } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.2; v = y1 - 0.26; } else if (k === "G") { e = Math.min(2.4, W * 0.42); u = y0 + 0.4; v = y1 - 0.36; }
    else if (k === "D") { e = Math.min(0.48, W * 0.33); u = SB_G + 0.17; v = Math.min(y1 - 0.4, u + 2.5); }
    if (k !== "g") e = Math.min(e, W / 2 - (k === "n" ? 0.1 : 0.2)); const s = sh ? Math.min(0.3, W / 2 - e - 0.14) : 0, S = s > 0.13 ? s : 0;
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (S ? S + 0.12 : 0.12); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.12 || c + r > t1 - 0.12 || out.some((q) => q.z + 0.12 + (q.s ?? 0) > c - r && q.a - 0.12 - (q.s ?? 0) < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k, s: S }); continue; }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k, s: S });
  }
  return out;
}
// A gambrel's line over a..z: steep to `q` of the way in, then shallow.
export const houseGambrelAt = (a: number, z: number, y: number, r: number, q = 0.16, k = 0.62): HouseLine => [[a, y], [a + (z - a) * q, y + r * k], [(a + z) / 2, y + r], [z - (z - a) * q, y + r * k], [z, y]];
// A chimney: a shaft, a head that steps out, and its pots.
export function houseStack(K: { brick: number; w: number; F: SbFace; b: Building; room: number; ends: readonly [Flank, Flank]; rear: number; planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; s: Batch }, p: number, n: number, w: number, l: number, y0: number, y1: number, c = K.brick) {
  p = Math.max(0.2 + w / 2, Math.min(K.w - 0.2 - w / 2, p)); const a = p - w / 2, z = p + w / 2, n0 = n - l / 2, n1 = n + l / 2; houseBox(K, a, z, n0, n1, y0, y1, c, "flr", "b"); houseBox(K, a - 0.09, z + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.24, shade(c, 0.82), "t", "flrb", 0x2f2a28);
}
