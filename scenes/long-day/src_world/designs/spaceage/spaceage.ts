// The drawing kit of Pleasantville, the town that 1955 built: what its houses (houses.ts), its shops and works
// (shops.ts) and its halls and hotels (towers.ts) share.
//
// Everything is placed by [p, n, y] in metres. `p` runs along the front from the end that is farther from the door, so the door is always in the
// farther half and a design written once mirrors itself. `n` runs in from the front wall's line (b.n0), and is negative in front of it. `y` is the height
// over the pavement. Every corner is kept inside what a building may take (pvkFit): the lot, its forecourt under 3.6 m, and SB_OVER over the pavement above.
//
// A building is **masses** (pvkMass: walls whose windows are a row of letters), **outlines** drawn out into solids (pvkCut a shape that faces the street,
// pvkPlan one seen from above, pvkFin one seen from along the street), **roofs** drawn along a line of points (pvkRoof), and turned shapes (pvkTurn).
// What goes inside kitFine is left out from Batch.fineFrom's distance.
import type { PvkCut, PvkKit, PvkLine, PvkPt, PvkXY } from "../../../src/kit/spaceage.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import type { BuildingType } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { houseEnd } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { pvkBox, pvkBreeze, pvkDraw, pvkFace, pvkFit, pvkLean, pvkMid, pvkStreets, pvkTop, pvkTurn } from "../../../src/kit/spaceage.ts";
import { sbRound } from "../../../src/streetblocks.ts";
import { ENTRY } from "../../../src/streetdoors.ts";

export const PVK_LAMP = -2;

// ---- outlines drawn out into solids ----------------------------------------------------------------------
// An outline of [p, y] that faces the street, from n0 back to n1.
export const pvkCut = (K: PvkKit, pts: readonly PvkXY[], n0: number, n1: number, c: number, o: PvkCut = {}) => pvkDraw(K, (u, v, l) => [u, l, v], [0, 1, 0], "fb", pts, n0, n1, c, o);
// An outline of [p, n] seen from above, from y0 up to y1: "f" is its underside and "b" its top.
export function pvkPlan(K: PvkKit, pts: readonly PvkXY[], y0: number, y1: number, c: number, o: PvkCut = {}) {
  pvkDraw(K, (u, v, l) => [u, v, l], [0, 0, 1], "ut", pts, y0, y1, c, { ...o, back: o.back ?? shade(c, 1.05) });
  const P = pts.map((q) => q[0]), N = pts.map((q) => q[1]), n1 = Math.max(...N); if (Math.min(...N) < -0.005 && n1 > 1) for (const p of [Math.min(...P), Math.max(...P)]) pvkLean(K, p, n1, y0, Math.max(0, Math.min(...pts.filter((q) => Math.abs(q[0] - p) < 0.01).map((q) => q[1]))));   // (from where a rounded corner ends)
}
// An outline of [n, y] seen from along the street, from p0 to p1.
export const pvkFin = (K: PvkKit, pts: readonly PvkXY[], p0: number, p1: number, c: number, o: PvkCut = {}) => pvkDraw(K, (u, v, l) => [l, u, v], [1, 0, 0], "lr", pts, p0, p1, c, o);
// The outline of a box from above whose front corners are rounded by rl and rr, each in k steps, from its back left corner along the front to its back right one.
export function pvkRound(p0: number, p1: number, n0: number, n1: number, rl: number, rr: number, k = 4): PvkXY[] {
  const arc = (p: number, n: number, r: number, f: number): PvkXY[] => (r < 0.05 ? [[f ? p + r : p - r, n - r]] : Array.from({ length: k + 1 }, (_, i) => { const q = Math.PI / 2 * i / k; return f ? [p + Math.sin(q) * r, n - Math.cos(q) * r] : [p - Math.cos(q) * r, n - Math.sin(q) * r]; }));
  return [[p0, n1], ...arc(p0 + rl, n0 + rl, rl, 0), ...arc(p1 - rr, n0 + rr, rr, 1), [p1, n1]];
}
// Points round an ellipse from angle a0 to a1 (0 is towards +p, and a quarter turn is up).
export const pvkArc = (p: number, y: number, rp: number, ry: number, n: number, a0 = 0, a1 = Math.PI * 2): PvkXY[] => Array.from({ length: Math.abs(a1 - a0) > 6.2 ? n : n + 1 }, (_, i) => { const q = a0 + (a1 - a0) * i / n; return [p + Math.cos(q) * rp, y + Math.sin(q) * ry]; });
// A boomerang's outline round [p, y]: its bend up, `w` across, `h` tall and `t` thick.
export const pvkBoomerang = (p: number, y: number, w: number, h: number, t: number): PvkXY[] => [[p - w / 2, y - h * 0.5], [p - w * 0.2, y + h * 0.28], [p, y + h * 0.5], [p + w * 0.2, y + h * 0.28], [p + w / 2, y - h * 0.5], [p + w / 2 - t * 0.9, y - h * 0.5 - t * 0.1], [p + w * 0.12, y + h * 0.28 - t], [p - w * 0.12, y + h * 0.28 - t], [p - w / 2 + t * 0.9, y - h * 0.5 - t * 0.1]];

// ---- roofs --------------------------------------------------------------------------------------------
export const pvkGambrel = (a: number, z: number, y: number, rise: number, in0 = 0.17, k = 0.62): PvkLine => [[a, y], [a + (z - a) * in0, y + rise * k], [(a + z) / 2, y + rise], [z - (z - a) * in0, y + rise * k], [z, y]];
export const pvkButterfly = (a: number, z: number, y: number, ha: number, hz: number, at = 0.5): PvkLine => [[a, y + ha], [a + (z - a) * at, y], [z, y + hz]];
export const pvkFolds = (a: number, z: number, y: number, rise: number, n: number, first = 0): PvkLine => Array.from({ length: 2 * n + 1 }, (_, i) => [a + (z - a) * i / (2 * n), y + ((i + first) % 2 ? rise : 0)] as const);
// A solid whose walls lean, over `lo` at y0 and `hi` at y1, each [p0, p1, n0, n1]: a hipped roof, a mansard, a funnel or a raked front. `tags` lights its front ("f"), or makes it glass.
type PvkR = readonly [p0: number, p1: number, n0: number, n1: number];
export function pvkTaper(K: PvkKit, lo: PvkR, y0: number, hi: PvkR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; front?: number } = {}) {
  const V = (R: PvkR, y: number): PvkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]].map((q) => pvkFit(K, q as unknown as PvkPt)), A = V(lo, y0), B = V(hi, y1), H: PvkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; pvkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) { const j = (i + 1) % 4, ax = i % 2 ? 0 : 1, lean = (B[i][ax] - A[i][ax]) * (i === 0 || i === 3 ? 1 : -1) / (y1 - y0), h: PvkPt = [H[i][0], H[i][1], lean]; pvkFace(K, [A[i], A[j], B[j], B[i]], h, shade(c, [1, 0.95, 0.92, 0.97][i]), i ? -1 : o.front); }
  if (o.top !== undefined) pvkFace(K, B, [0, 0, 1], o.top); if (o.under !== undefined) pvkFace(K, A, [0, 0, -1], o.under);
}
// A hipped roof over R with eaves `e` wide. `cut` under 1 stops it short with a flat top.
export function pvkHip(K: PvkKit, R: PvkR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1, b0 = -9): PvkR {   // (from b0 on it is drawn: what lies before that is inside a taller part)
  const [p0, n0] = pvkFit(K, [R[0] - e, R[2] - e, y]), [p1, n1] = pvkFit(K, [R[1] + e, R[3] + e, y]), r = Math.min(p1 - p0, n1 - n0) / 2 * cut, hi: PvkR = [p0 + r, p1 - r, n0 + r, n1 - r], t = 0.17; const q: [number, number, number, number] = [Math.max(p0, n0 < 0 ? 0.05 : 0), p1, n0, n1];
  if (b0 > q[0] && b0 < hi[0] && cut === 1) {
    const u = (b0 - p0) / r, Y = y + t, T = Y + rise, m = Y + rise * u, i = n0 + r * u, j = n1 - r * u; q[0] = b0;
    for (const [e0, e1, f0, h, s] of [[n0, i, hi[2], -1, 1], [n1, j, hi[3], 1, 0.92]] as const) pvkFace(K, [[b0, e0, Y], [p1, e0, Y], [hi[1], f0, T], [hi[0], f0, T], [b0, e1, m]], [0, h, r / rise], shade(c, s));
    pvkFace(K, [[p1, n0, Y], [p1, n1, Y], [hi[1], hi[3], T], [hi[1], hi[2], T]], [1, 0, r / rise], shade(c, 0.95)); pvkFace(K, [[b0, i, m], [hi[0], hi[2], T], [hi[0], hi[3], T], [b0, j, m]], [-1, 0, r / rise], shade(c, 0.97));
  } else pvkTaper(K, q, y + t, hi, y + t + rise, c, { top: cut < 1 ? shade(c, 0.9) : undefined });
  pvkBox(K, q[0], q[1], q[2], q[3], y, y + t, edge, "flr"); kitFine(K, () => pvkBox(K, q[0], q[1], q[2], q[3], y, y + t, edge, "ub")); return hi;
}
// A flat roof at y inside a low parapet of colour c, on top of walls that end at y.
export function pvkFlat(K: PvkKit, p0: number, p1: number, n0: number, n1: number, y: number, ph: number, c: number, cap = shade(c, 0.86)) {
  const Y = y + (ph < 0.05 ? 0 : 0.02); pvkFace(K, [[p0, n0, Y], [p1, n0, Y], [p1, n1, Y], [p0, n1, Y]], [0, 0, 1], K.roof); if (ph < 0.05) return; const t = 0.2, i: PvkR = [p0 + t, p1 - t, n0 + t, n1 - t];
  pvkBox(K, p0, p1, n0, n1, y, y + ph, c, "fblr"); const o: PvkPt[] = [[p0, n0, y + ph], [p1, n0, y + ph], [p1, n1, y + ph], [p0, n1, y + ph]], q: PvkPt[] = [[i[0], i[2], y + ph], [i[1], i[2], y + ph], [i[1], i[3], y + ph], [i[0], i[3], y + ph]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; pvkFace(K, [o[k], o[j], q[j], q[k]], [0, 0, 1], cap); pvkFace(K, [q[k], q[j], [q[j][0], q[j][1], y], [q[k][0], q[k][1], y]], [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]][k] as unknown as PvkPt, shade(c, 0.8)); }
}
// A sheet by its upper corners, `th` thick: a tilted plane or a twisted sail.
export function pvkSheet(K: PvkKit, pts: readonly PvkPt[], th: number, c: number, edge = K.trim, etag = -1) {
  pvkFace(K, pts, [0, 0, 1], c); const m = pts.reduce((q, v) => [q[0] + v[0] / pts.length, q[1] + v[1] / pts.length], [0, 0]);
  pts.forEach((P, i) => { const Q = pts[(i + 1) % pts.length], x = Q[1] - P[1], y = P[0] - Q[0], s = x * ((P[0] + Q[0]) / 2 - m[0]) + y * ((P[1] + Q[1]) / 2 - m[1]) < 0 ? -1 : 1; pvkFace(K, [P, Q, [Q[0], Q[1], Q[2] - th], [P[0], P[1], P[2] - th]], [x * s, y * s, 0], edge, etag); }); kitFine(K, () => pvkFace(K, pts.map(([p, n, y]) => [p, n, y - th]), [0, 0, -1], shade(c, 0.62)));
}

// ---- turned and round things ----------------------------------------------------------------------------
export const PVK_DOME: readonly PvkXY[] = [[1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]], PVK_BALL: readonly PvkXY[] = [[0, 0], [0.74, 0.16], [1, 0.5], [0.74, 0.84], [0, 1]], PVK_DRUM: readonly PvkXY[] = [[1, 0], [1, 1], [1, 1], [0, 1]], PVK_TUBE: readonly PvkXY[] = [[1, 0], [1, 1]];
const PVK_SAUCER: readonly PvkXY[] = [[0.22, 0], [0.96, 0.42], [1, 0.5], [0.94, 0.58], [0.45, 0.86], [0, 1]];
export const PVK_CONE: readonly PvkXY[] = [[1, 0], [0, 1]];
export const pvkBall = (K: PvkKit, p: number, n: number, y: number, r: number, c: number, seg = 7, tag = -1) => pvkTurn(K, "ball", PVK_BALL, p, n, y - r, r, 2 * r, c, seg, tag);   // (y is its middle)
// A round rod between two points.
export function pvkRod(K: PvkKit, P: PvkPt, Q: PvkPt, r: number, c: number, seg = 4, tag = -1, caps = false) {
  P = pvkFit(K, P); Q = pvkFit(K, Q); const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: PvkPt, i: number): PvkPt => { const f = Math.PI * 2 * (i + 0.5) / seg; return [0, 1, 2].map((k) => A[k] + (u[k] * Math.cos(f) + w[k] * Math.sin(f)) * r) as unknown as PvkPt; }, dir = (i: number): PvkPt => { const f = Math.PI * 2 * (i + 1) / seg; return [0, 1, 2].map((k) => u[k] * Math.cos(f) + w[k] * Math.sin(f)) as unknown as PvkPt; };
  for (let i = 0; i < seg; i++) { const h = dir(i); pvkFace(K, [at(P, i), at(Q, i), at(Q, i + 1), at(P, i + 1)], h, shade(c, 0.92 + 0.1 * h[2]), tag); }
  if (caps) for (const [A, s] of [[P, -1], [Q, 1]] as const) pvkFace(K, Array.from({ length: seg }, (_, i) => at(A, i)), [e[0] * s, e[1] * s, e[2] * s], c, tag);
}
// A star of `n` thin spikes that faces the street, r long, seen from both sides. Every other spike is shorter.
export function pvkStar(K: PvkKit, p: number, n: number, y: number, r: number, spikes: number, c: number, tag = KIT_SHINE) {
  const [q, m] = pvkMid(K, p, n, r * 0.8, y), at = (a: number, l: number): PvkPt => [q + Math.cos(a) * l, m, y + Math.sin(a) * l];
  for (let i = 0; i < spikes; i++) { const a = Math.PI / 2 + Math.PI * 2 * i / spikes, l = r * (i % 2 ? 0.62 : 1), e = Math.PI / spikes; for (const s of [-1, 1]) pvkFace(K, [at(a, l), at(a - e * 1.1, r * 0.17), at(a + e * 1.1, r * 0.17)].map((v) => [v[0], v[1] + (i % 2 ? 0.012 : 0), v[2]] as const), [0, s, 0], c, tag); }
}
// A line of light on the front: a thin bar that shines in colour c after dark.
export function pvkNeon(K: PvkKit, P: PvkXY, Q: PvkXY, n: number, c: number, w = 0.07) {
  const dx = Q[0] - P[0], dy = Q[1] - P[1], l = Math.hypot(dx, dy) || 1, ex = -dy / l * w / 2, ey = dx / l * w / 2; pvkFace(K, [[P[0] - ex, n, P[1] - ey], [Q[0] - ex, n, Q[1] - ey], [Q[0] + ex, n, Q[1] + ey], [P[0] + ex, n, P[1] + ey]], [0, -1, 0], c, KIT_SHINE);
}

// ---- the entrance ----------------------------------------------------------------------------------------
// A chimney or a slab of wall that runs up through the roof.
export const pvkSlab = (K: PvkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number) => { pvkBox(K, p0, p1, n0, n1, y0, y1, c, "fblrt"); pvkTop(K, y1); };
// A box of plants on the ground from p0 to p1, left out where the way to the door runs. Its shrubs are out of sight from afar.
export function pvkPlanter(K: PvkKit, p0: number, p1: number, n0: number, n1: number, h: number, c: number, green = 0x4f8a4a) {
  const lo = K.pd - K.lane - 0.16, hi = K.pd + K.lane + 0.16; for (const [a, z] of p1 < lo || p0 > hi ? [[p0, p1]] : [[p0, lo], [hi, p1]]) {
    if (z - a < 0.5) continue; pvkBox(K, a, z, n0, n1, -0.02, h, c, "fblrt", shade(green, 0.7)); const m = sbRound((z - a) / 1.1, 1, 6), r = Math.min(0.34, (n1 - n0) * 0.6);
    kitFine(K, () => { for (let i = 0; i < m; i++) { const [q, n] = pvkMid(K, a + (z - a) * (i + 0.5) / m, (n0 + n1) / 2, r, h); pvkTurn(K, "bush", [[0.7, 0], [1, 0.45], [0, 1]], q, n, h - 0.02, r, r * (1.3 + 0.7 * K.M(60 + i)), shade(green, 0.9 + 0.25 * K.M(70 + i)), 5); } });
  }
}
// A screen of breeze blocks that stands free at n, clear of the way to the door.
export function pvkScreen(K: PvkKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number, hole = K.dark) {
  const lo = K.pd - K.lane - 0.2, hi = K.pd + K.lane + 0.2; if (y0 < K.ky && n < K.N + 0.05 && p1 > lo && p0 < hi) { if (lo - p0 > p1 - hi) p1 = lo; else p0 = hi; } if (p1 - p0 < 0.7) return; pvkBox(K, p0, p1, n, n + 0.14, y0, y1, c, "fblrt"); const [q0, m] = pvkFit(K, [p0, n, y0]), [q1] = pvkFit(K, [p1, n, y0]); pvkBreeze(K, K.F, -m + 0.004, q0 + 0.08, q1 - 0.08, y0 + 0.08, y1 - 0.08, c, hole);
}
// The street end's face as a place to stand a second front on: f gets the end (0 or 1), its face, and how far that face stands from p = 0 or w.
export const pvkSides = (K: PvkKit, f: (e: 0 | 1, S: SbFace) => void) => { for (const e of pvkStreets(K)) f(e, houseEnd(K, e)); };
export const PVK_HOME = (r: number, looks: readonly number[]): BuildingType["entries"] => looks.flatMap((l, i) => [{ e: [ENTRY.recess, l, 0, r], w: 3 - i * 0.5 }, { e: [ENTRY.recess, l, 1, Math.round(r * 10 + 1) / 10], w: 2 - i * 0.4 }]);   // a door back under a porch r deep
export const PVK_FLUSH = (looks: readonly number[], w = 2): NonNullable<BuildingType["entries"]> => looks.map((l) => ({ e: [ENTRY.flush, l], w }));
