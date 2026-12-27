// What the moss style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/moss/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry, EntryInk } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { BARE } from "../climate.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { CS } from "../palette.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbHides, sbLot, sbModel, sbOldShop, sbPlain, sbRound, sbSeam, sbWalled } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { KIT_LIGHT, kitClamp, kitFine, kitLight } from "./kit.ts";

export type PgkP = readonly [p: number, n: number, y: number];
export type PgkSkin = "board" | "shingle" | "bark" | "plank" | "stone" | "brick" | "plain";
interface PgkTurn { p: number; n: number; y: number; c: number; s: number }
export interface PgkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; rnd: Rand;
  w: number; d: number; R: SbRect; left: boolean;       // the lot's width and depth, and whether p runs with the block side's own `a`
  a: number; z: number; W: number;                      // where its walls may begin and end along p, clear of a gap or a street for what stands out of them
  room: number; out: number;                            // how far a piece may come out before the front wall near the ground, and above SB_LOW
  E: Entry | null; pd: number; q0: number; q1: number; lane: number; ky: number; sill: number;   // the door's middle, the stretch of wall its entrance takes, its lane's half width, the height nothing hangs under there, and its floor
  ends: readonly [Flank, Flank]; f: number; y: (i: number) => number; top: number;   // the storeys, storey i's floor, and the top of the last
  id: number; cell: number; panes: number; T: PgkTurn | null; snow: boolean; big: boolean;
  solids: PgkSolid[]; panesDue: PgkDue[];   // what may cover a window, and the windows, which are drawn last (pgkWindows)
  wall: number; trim: number; hue: number; roof: number; moss: number; bark: number; log: number; stone: number; dark: number; pale: number; skin: PgkSkin;
}
// A room, a roof or a round shape as what it holds: its bounds in the turn it was drawn in, and within them `has`.
interface PgkSolid { T: PgkTurn | null; p0: number; p1: number; n0: number; n1: number; y0: number; y1: number; has?: (p: number, n: number, y: number) => boolean }
interface PgkDue { T: PgkTurn | null; F: PgkFace; h: PgkPane; trim: number; plain: boolean; id: number; cell: number; panes: number }
export const PGK_GLASS = 0x33424c;   // (a plain piece of a sash, lit in warm light alone)
// `ground` and `storey` are the heights of the ground floor and of one above. The ground floor grows where its entrance needs it.
export function pgkStart(b: Building, s: Batch, rnd: Rand, ground = 3.1, storey = 2.8): PgkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = b.a1 - b.a0, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85], [q0, q1] = left ? k : [w - k[1], w - k[0]];
  const ky = E ? E.top + 0.57 : SB_G + 3.05, g = Math.max(ground, ky + 0.1 - SB_G), ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.3 : 0.24, (e ? w - q1 : q0) - 0.1));
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: SB_G + g };
  const snow = BARE.includes(CS.trees.greens[0]), a = set(0), z = w - set(1), y = (i: number) => (i > 0 ? SB_G + g + (i - 1) * storey : SB_G), wood = b.mat === "wood" || b.mat === "shingle";
  return { b, s, M, Mi, rnd, w, d: b.d, R, left, a, z, W: z - a, room: Math.max(0, b.n0 - 0.04), out: b.n0 + SB_OVER - 0.04, E, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, ky, sill: E ? E.sill : SB_G, ends, f: Math.max(1, b.floors), y, top: y(Math.max(1, b.floors)), id: 0, cell: Math.floor(rnd() * 40), panes: 0, T: null, solids: [], panesDue: [], snow, big: w * b.floors > 34,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, moss: snow ? 0xdfe8ee : lerpColor(b.roof, 0x6f9c46, 0.4), bark: lerpColor(0x6b4a33, wood ? shade(b.wall, 0.7) : 0x6b4a33, 0.25), log: 0xb98850, stone: b.mat === "stone" ? b.wall : lerpColor(0x98a094, b.wall, 0.12), dark: lerpColor(0x3c2c22, wood ? b.wall : 0x5a4434, 0.22), pale: lerpColor(0xe2bd80, b.wall, wood ? 0.3 : 0.1), skin: b.mat === "shingle" ? "shingle" : b.mat === "stone" ? "stone" : b.mat === "brick" ? "brick" : b.mat === "stucco" ? "plain" : "board" };
}
export const pgkTurned = (T: PgkTurn, P: PgkP): PgkP => [T.p + P[0] * T.c - P[1] * T.s, T.n + P[0] * T.s + P[1] * T.c, T.y + P[2]];
export const pgkSolid = (K: PgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, has?: PgkSolid["has"]) => { if (Math.max(p1 - p0, n1 - n0) > 0.7) K.solids.push({ T: K.T, p0, p1, n0, n1, y0, y1, has }); };   // (A post leaves the window behind it whole.)
// A point of the lot in a turn's own frame.
const pgkInto = (T: PgkTurn, [P, N, Y]: PgkP): PgkP => { const u = P - T.p, v = N - T.n; return [u * T.c + v * T.s, v * T.c - u * T.s, Y - T.y]; };
// Those of them whose bounds reach the bounds of some points.
const pgkNear = (K: PgkKit, P: readonly PgkP[]) => K.solids.filter(({ T, p0, p1, n0, n1, y0, y1 }) => {
  const Q = T ? P.map((q) => pgkInto(T, q)) : P, e = 1e-6, apart = (k: number, lo: number, hi: number) => Q.every((q) => q[k] < lo - e) || Q.every((q) => q[k] > hi + e);
  return !apart(0, p0, p1) && !apart(1, n0, n1) && !apart(2, y0, y1);
});
// Whether a point of the lot is inside one of them.
export const pgkBuried = (K: PgkKit, [P, N, Y]: PgkP) => K.solids.some(({ T, p0, p1, n0, n1, y0, y1, has }) => { const [p, n, y] = T ? pgkInto(T, [P, N, Y]) : [P, N, Y]; return p > p0 && p < p1 && n > n0 && n < n1 && y > y0 && y < y1 && (!has || has(p, n, y)); });
// How far a place may go along p and n at a height, and the point itself, held to that.
// (`back`: so much further in, for a piece that has others standing out of it.)
export function pgkHold(K: PgkKit, P: PgkP, back = 0): PgkP {
  let [p, n, y] = P; const high = y >= SB_LOW - 0.001, e = 0.014 * (K.id % 7) + back, front = -(high ? K.out : K.room) + e; if (n < front) n = front; if (n > K.d - e) n = K.d - e;
  const lim = (k: 0 | 1) => (K.ends[k] === "street" ? (high ? SB_OVER - 0.04 - e : 0.07 - e) : n < -0.004 ? -0.052 - e : -e); if (p < -lim(0)) p = -lim(0); if (p > K.w + lim(1)) p = K.w + lim(1); return [p, n, y];
}
function pgkAt(K: PgkKit, P: PgkP): [number, number, number] {
  const [p, n, y] = pgkHold(K, K.T ? pgkTurned(K.T, P) : P), [x, z] = frontPt(K.b.side, K.left ? K.b.a0 + p : K.b.a1 - p, K.b.n0 + n); return [x, y, z];
}
function pgkDir(K: PgkKit, h: PgkP): [number, number, number] {
  const p = K.T ? h[0] * K.T.c - h[1] * K.T.s : h[0], n = K.T ? h[0] * K.T.s + h[1] * K.T.c : h[1], [ox, oz] = frontPt(K.b.side, 0, 0), [x, z] = frontPt(K.b.side, K.left ? p : -p, n); return [x - ox, h[2], z - oz];
}
// A triangle facing roughly `h`, and a flat quad by its corners in order. `tag` is how it shines after dark (facade.ts aux.z): -6 in its own colour, -2 as a warm lamp.
export function pgkTri(K: PgkKit, P: PgkP, Q: PgkP, R: PgkP, h: PgkP, c: number, tag?: number) {
  const p = pgkAt(K, P), q = pgkAt(K, Q), r = pgkAt(K, R), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) < 0.0004) return;
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(...p, ...q, ...r, c, pgkDir(K, h), tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
  if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, p[1], q[1], r[1]);
}
export const pgkQuad = (K: PgkKit, P: PgkP, Q: PgkP, R: PgkP, S: PgkP, h: PgkP, c: number, tag?: number) => { pgkTri(K, P, Q, R, h, c, tag); pgkTri(K, P, R, S, h, c, tag); };
// A box: "f" its front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. Each box draws in a few millimetres more than the one before, so that boxes set flush do not share planes.
export function pgkBox(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "flrt", top = shade(c, 1.08), tag?: number) {
  const e = 0.006 * (1 + K.id++ % 6); p0 += e; p1 -= e; n0 += e; n1 -= e; y1 -= e; if (p1 - p0 < 0.02 || n1 - n0 < 0.02) return; pgkSolid(K, p0, p1, n0, n1, y0, y1);
  const q = (P: PgkP, Q: PgkP, R: PgkP, S: PgkP, h: PgkP, col: number) => pgkQuad(K, P, Q, R, S, h, col, tag);
  if (parts.includes("f")) q([p0, n0, y0], [p1, n0, y0], [p1, n0, y1], [p0, n0, y1], [0, -1, 0], c); if (parts.includes("b")) q([p0, n1, y0], [p1, n1, y0], [p1, n1, y1], [p0, n1, y1], [0, 1, 0], shade(c, 0.94));
  if (parts.includes("l")) q([p0, n0, y0], [p0, n1, y0], [p0, n1, y1], [p0, n0, y1], [-1, 0, 0], shade(c, 0.92)); if (parts.includes("r")) q([p1, n0, y0], [p1, n1, y0], [p1, n1, y1], [p1, n0, y1], [1, 0, 0], shade(c, 0.92));
  if (parts.includes("t")) q([p0, n0, y1], [p1, n0, y1], [p1, n1, y1], [p0, n1, y1], [0, 0, 1], top); if (parts.includes("u")) q([p0, n0, y0], [p1, n0, y0], [p1, n1, y0], [p0, n1, y0], [0, 0, -1], shade(c, 0.6));
}

// ---- lofts ---------------------------------------------------------------------------------------------
// `seg` points round (p, n) at y, rp by rn across, the first at `rot`. `wob` moves each in or out by up to that share, which `seed` picks.
export const pgkRing = (p: number, n: number, rp: number, rn: number, y: number, seg = 6, rot = 0, wob = 0, seed = 0): PgkP[] => Array.from({ length: seg }, (_, i) => { const a = rot + i / seg * Math.PI * 2, k = 1 + wob * (2 * hash2(i, seed, 5, 311) - 1); return [p + Math.cos(a) * rp * k, n + Math.sin(a) * rn * k, y]; });
export const pgkRect = (p0: number, p1: number, n0: number, n1: number, y: number): PgkP[] => [[p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y]];
const pgkCross = (u: PgkP, v: PgkP): PgkP => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], pgkSub = (a: PgkP, b: PgkP): PgkP => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// A skin over rings of equally many points, from the lowest up. A ring drawn into a point closes it, and a ring that starts under the rim and inside it makes the underside. `c` is a colour, or a colour for band i and side j. `skip` leaves out sides, and `cap` and `base` close its top and its foot.
export function pgkLoft(K: PgkKit, rings: readonly (readonly PgkP[])[], c: number | ((i: number, j: number) => number), o: { cap?: number; base?: number; tag?: number; skip?: (i: number, j: number) => boolean } = {}) {
  K.id++; if (!o.skip) pgkRound(K, rings); const m = rings[0].length, col = typeof c === "number" ? (_: number, j: number) => shade(c, 0.92 + 0.14 * hash2(j, m, 7, 312)) : c;
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) { if (o.skip?.(i, j)) continue; const A = rings[i][j], B = rings[i][(j + 1) % m], C = rings[i + 1][(j + 1) % m], D = rings[i + 1][j], u = pgkCross(pgkSub(C, A), pgkSub(D, B)); pgkQuad(K, A, B, C, D, u, col(i, j), o.tag); }
  if (o.cap !== undefined) { const T = rings[rings.length - 1]; for (let j = 1; j + 1 < m; j++) pgkTri(K, T[0], T[j], T[j + 1], [0, 0, 1], o.cap, o.tag); }
  if (o.base !== undefined) for (let j = 1; j + 1 < m; j++) pgkTri(K, rings[0][0], rings[0][j], rings[0][j + 1], [0, 0, -1], o.base);
}
// The solid inside level rings.
export function pgkRound(K: PgkKit, rings: readonly (readonly PgkP[])[]) {
  const all = rings.flat(), of = (k: 0 | 1 | 2, f: (...v: number[]) => number) => f(...all.map((P) => P[k])), p0 = of(0, Math.min), p1 = of(0, Math.max), n0 = of(1, Math.min), n1 = of(1, Math.max), y0 = of(2, Math.min), y1 = of(2, Math.max); if (p1 - p0 < 0.3 || n1 - n0 < 0.3 || y1 - y0 < 0.1 || rings.some((r) => r.some((P) => Math.abs(P[2] - r[0][2]) > 0.01))) return;
  pgkSolid(K, p0, p1, n0, n1, y0, y1, (p, n, y) => rings.some((A, i) => {
    const B = rings[i + 1], u = B && B[0][2] > A[0][2] ? (y - A[0][2]) / (B[0][2] - A[0][2]) : -1; if (u < 0 || u > 1) return false; const at = (j: number, k: 0 | 1) => A[j][k] + (B[j][k] - A[j][k]) * u; let odd = false;
    for (let j = 0, l = A.length - 1; j < A.length; l = j++) if (at(j, 1) > n !== at(l, 1) > n && p < at(l, 0) + (at(j, 0) - at(l, 0)) * (n - at(l, 1)) / (at(j, 1) - at(l, 1))) odd = !odd; return odd;
  }));
}
// A round limb from P to Q, r0 thick at P and r1 at Q (its half width). `cut` closes its far end in that colour, and `both` its near end too. A post or a beam is one of 4 sides, a twig one of 3.
export function pgkLimb(K: PgkKit, P: PgkP, Q: PgkP, r0: number, r1: number, c: number, seg = 5, cut?: number, both = false) {
  const ax = pgkSub(Q, P), l = Math.hypot(...ax) || 1, e: PgkP = [ax[0] / l, ax[1] / l, ax[2] / l], u0 = pgkCross(Math.abs(e[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], e), m = Math.hypot(...u0), u: PgkP = [u0[0] / m, u0[1] / m, u0[2] / m], v = pgkCross(e, u);
  const ring = (C: PgkP, r: number): PgkP[] => Array.from({ length: seg }, (_, i) => { const a = (i + 0.5) / seg * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; return [C[0] + u[0] * x + v[0] * z, C[1] + u[1] * x + v[1] * z, C[2] + u[2] * x + v[2] * z]; });
  const A = ring(P, r0), B = ring(Q, r1); pgkLoft(K, [A, B], c); if (cut !== undefined) for (let j = 1; j + 1 < seg; j++) { pgkTri(K, B[0], B[j], B[j + 1], e, cut); if (both) pgkTri(K, A[0], A[j], A[j + 1], [-e[0], -e[1], -e[2]], cut); }
}
// Where a post r thick may stand before the door's wall near p: out of the lane to the door, inside the lot.
export function pgkClear(K: PgkKit, p: number, r: number, n = -1): number {
  p = Math.max(r + 0.07, Math.min(K.w - r - 0.07, p)); const g = Math.max(K.lane + 0.12, K.q1 - K.pd, K.pd - K.q0) + 0.04 + r; if (n - r < 0.02 && Math.abs(p - K.pd) < g) { p = p < K.pd ? K.pd - g : K.pd + g; if (p > K.w - r - 0.06) p = K.pd - g; } return p;
}
// An upright trunk from the ground or `y0` to `y1`, with a foot that spreads. It keeps out of the lane to the door. `cut` shows its sawn top.
export function pgkTrunk(K: PgkKit, p: number, n: number, y0: number, y1: number, r: number, c = K.bark, o: { seg?: number; flare?: number; cut?: number; lean?: readonly [number, number]; taper?: number } = {}): number {
  const seg = o.seg ?? 6, fl = o.flare ?? (y0 < 1 ? 1.45 : 1); if (y0 < K.ky && !K.T) p = pgkClear(K, p, r * fl, n); n = Math.max(n, -(y1 > SB_LOW && y0 < SB_LOW ? K.room : K.out) + r * fl); const [lp, ln] = o.lean ?? [0, 0], t = o.taper ?? 0.8, seed = Math.floor(p * 97 + n * 31), h = Math.min(0.9, (y1 - y0) * 0.3), at = (y: number, k: number) => pgkRing(p + lp * (y - y0) / (y1 - y0), n + ln * (y - y0) / (y1 - y0), r * k, r * k, y, seg, 0.4 + (seed % 7) * 0.2, 0.08, seed);
  pgkLoft(K, fl > 1.02 ? [at(y0, fl), at(y0 + h, 1), at(y1, t)] : [at(y0, 1), at(y1, t)], (_i, j) => shade(c, 0.84 + 0.3 * hash2(j, seed, 6, 313)), { cap: o.cut }); return p;
}

// ---- walls ----------------------------------------------------------------------------------------------
// A **face**: an upright wall line from (p0, n0) to (p1, n1), whose `t` runs from 0 to L along it and whose `o` runs out of it. Going round a building from the front's left, front, right, back and left, every face looks outward.
export interface PgkFace { p: number; n: number; tp: number; tn: number; L: number }
export const pgkFace = (p0: number, n0: number, p1: number, n1: number): PgkFace => { const L = Math.hypot(p1 - p0, n1 - n0) || 1; return { p: p0, n: n0, tp: (p1 - p0) / L, tn: (n1 - n0) / L, L }; };
export const pgkOn = (F: PgkFace, t: number, o: number, y: number): PgkP => [F.p + F.tp * t + F.tn * o, F.n + F.tn * t - F.tp * o, y];
const pgkOutOf = (F: PgkFace): PgkP => [F.tn, -F.tp, 0];
export const pgkFq = (K: PgkKit, F: PgkFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, tag?: number) => { if (t1 - t0 > 0.01 && y1 - y0 > 0.01) pgkQuad(K, pgkOn(F, t0, o, y0), pgkOn(F, t1, o, y0), pgkOn(F, t1, o, y1), pgkOn(F, t0, o, y1), pgkOutOf(F), c, tag); };
// A flat convex shape on it, by its corners [t, y].
export const pgkFlat = (K: PgkKit, F: PgkFace, o: number, pts: readonly (readonly [number, number])[], c: number, tag?: number) => { for (let i = 1; i + 1 < pts.length; i++) pgkTri(K, pgkOn(F, pts[0][0], o, pts[0][1]), pgkOn(F, pts[i][0], o, pts[i][1]), pgkOn(F, pts[i + 1][0], o, pts[i + 1][1]), pgkOutOf(F), c, tag); };
// A piece of an atlas tile on it.
function pgkTile(K: PgkKit, F: PgkFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, tile: number, u0: number, uLen: number, v0: number, vLen: number) {
  let P = pgkAt(K, pgkOn(F, t0, o, y0)), Q = pgkAt(K, pgkOn(F, t1, o, y0)); const [hx, , hz] = pgkDir(K, pgkOutOf(F)); if (Math.hypot(P[0] - Q[0], P[2] - Q[2]) < 0.05) return; if (-(Q[2] - P[2]) * hx + (Q[0] - P[0]) * hz < 0) [P, Q] = [Q, P]; K.s.wall(P[0], P[2], Q[0], Q[2], P[1], P[1] + y1 - y0, c, tile, u0, uLen, v0, vLen);
}
export const pgkCrop = (K: PgkKit, F: PgkFace, t0: number, t1: number, o: number, y0: number, y1: number, k: SbCrop, c = 0xffffff, cell = K.cell++) => pgkTile(K, F, t0, t1, o, y0, y1, c, k[0], cell + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
// A pane of its shop's window. The facade shader gives one kind of window to a run of three cells of one tile (facade.ts), so all of a building's
// panes are numbered inside one such run.
function pgkShopPane(K: PgkKit, F: PgkFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number) { const k = sbOldShop(K.b.shop); pgkCrop(K, F, t0, t1, o, y0, y1, k, c, 3 * (K.b.shop % 97) + 300 - Math.floor(k[0] * 7.13) % 3 + K.panes++ % 3); }
// Whether a room that has no tile of its own is lit after dark, as the tag of its pane.
export const pgkRoom = (K: PgkKit, odds = 0.6) => (hash2(K.b.model, K.cell++, 9, 314) < odds ? -5 : -1);
// The windows, a letter to each equal bay of a wall: "." none, "w" a sash, "t" a tall one, "p" a wide pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, "o" a round one, "a" one with a pointed head, "k" a crooked one,
// "e" a low eyebrow, "v" a louvred vent, and "S" a shop's window, over which a metre of wall stays plain.
interface PgkPane { a: number; z: number; u: number; v: number; k: string }
function pgkPanes(K: PgkKit, fr: string, t0: number, t1: number, y0: number, y1: number, top: (t: number) => number, keep: PgkPane | null): PgkPane[] {
  const B = (t1 - t0) / fr.length, out: PgkPane[] = [];
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if ("ghS".includes(k)) while (j < fr.length && fr[j] === k) j++; let m = t0 + B * (i + j) / 2; const W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.55, W * 0.36), u = y0 + 0.85, v = Math.min(y1 - 0.4, u + 1.6);
    if (k === "t" || k === "a") { u = y0 + 0.4; v = y1 - 0.45; } else if (k === "p") { e = Math.min(1.15, W * 0.42); } else if (k === "s") { e = Math.min(0.42, W * 0.3); v = y1 - 0.45; u = v - 0.9; } else if (k === "h") { e = W / 2 - 0.15; v = y1 - 0.22; u = Math.max(y0 + 0.3, v - 0.85); } else if (k === "g") { e = W / 2 - 0.12; u = y0 + 0.22; v = y1 - 0.24; }
    else if (k === "S") { e = W / 2 - 0.2; u = y0 + 0.5; v = Math.min(y1 - 1.05, y0 + 2.95); } else if (k === "o") { e = Math.min(0.8, W * 0.4, (y1 - y0) * 0.33); u = (y0 + y1) / 2 - e + 0.1; v = u + 2 * e; } else if (k === "e") { e = Math.min(1.1, W * 0.42); u = y0 + 0.9; v = u + e * 0.75; } else if (k === "k") { e = Math.min(0.7, W * 0.38); v = Math.min(y1 - 0.35, u + 1.5); } else if (k === "v") { e = Math.min(0.8, W * 0.36); }
    const add = (a: number, z: number) => { const lim = Math.min(top(a), top(z), top((a + z) / 2)) - 0.28; let v1 = v; if (k === "o") { if (v > lim) return; } else v1 = Math.min(v, lim); if (z - a > 0.35 && v1 - u > (v1 < v && !"gS".includes(k) ? 0.65 : 0.35) && a > t0 + 0.04 && z < t1 - 0.04 && !out.some((q) => q.z + 0.1 > a && q.a - 0.1 < z)) out.push({ a, z, u, v: v1, k }); };
    if (keep && u < keep.v && m + e > keep.a - 0.24 && m - e < keep.z + 0.24) {   // (By the door: a run of glass stops there, and a window moves over or goes.)
      if ("ghS".includes(k)) { if (keep.a - 0.2 - (m - e) > 0.7) add(m - e, keep.a - 0.2); if (m + e - keep.z - 0.2 > 0.7) add(keep.z + 0.2, m + e); continue; }
      m = m < (keep.a + keep.z) / 2 ? keep.a - 0.25 - e : keep.z + 0.25 + e; if (out.some((q) => q.z + 0.25 > m - e && q.a - 0.25 < m + e)) continue;
    }
    add(m - e, m + e);
  }
  return out;
}
function pgkPane(K: PgkKit, F: PgkFace, h: PgkPane, trim: number, plain: boolean) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, r = (z - a) / 2, big = "gS".includes(k), o = 0.045, e = big ? 0.08 : 0.13;
  if (k === "o" || k === "e") {
    const n = k === "o" ? 8 : 4, y = k === "o" ? (u + v) / 2 : u, at = (q: number): [number, number][] => (k === "o" ? Array.from({ length: n }, (_, i) => [m - Math.cos((i + 0.5) / n * Math.PI * 2) * q, y + Math.sin((i + 0.5) / n * Math.PI * 2) * q]) : Array.from({ length: n + 1 }, (_, i) => [m - Math.cos(i / n * Math.PI) * q, y + Math.sin(i / n * Math.PI) * q * 0.75]));
    pgkFlat(K, F, o, at(r), PGK_GLASS, pgkRoom(K, 0.75)); kitFine(K, () => { pgkFlat(K, F, 0.028, at(r + 0.14), trim); if (!plain) { pgkFq(K, F, m - 0.04, m + 0.04, o + 0.02, u, v, trim); if (k === "o") pgkFq(K, F, a, z, o + 0.014, y - 0.04, y + 0.04, trim); } }); return;
  }
  if (k === "a" || k === "k") {
    const s = k === "k" ? (hash2(K.b.model, Math.floor(m * 10), 4, 315) - 0.5) * 0.7 : 0, H = v - u, at = (q: number): [number, number][] => (k === "a" ? [[a - q, u - q], [z + q, u - q], [z + q, v - r * 1.1 + q * 0.4], [m, v + q * 1.3], [a - q, v - r * 1.1 + q * 0.4]] : [[a - q + s * 0.3, u - q], [z + q + s * 0.3, u - q + s * 0.25], [z + q - s * 0.3, v + q - s * 0.3], [a - q - s * 0.3, v + q + s * 0.3]]);
    pgkFlat(K, F, o, at(0), PGK_GLASS, pgkRoom(K)); kitFine(K, () => { pgkFlat(K, F, 0.028, at(e), trim); if (!plain) { pgkFq(K, F, m - 0.035, m + 0.035, o + 0.02, u + 0.1, v - 0.15, trim); pgkFq(K, F, a + 0.08, z - 0.08, o + 0.013, u + H * 0.45, u + H * 0.45 + 0.07, trim); } }); return;
  }
  if (k === "v") { pgkFq(K, F, a, z, o, u, v, K.dark); kitFine(K, () => { for (let y = u + 0.2; y < v - 0.1; y += 0.34) pgkFq(K, F, a + 0.06, z - 0.06, o + 0.02, y, y + 0.1, K.wall); }); return; }
  if (k === "S") { const n = pgkLights(K, h); for (let i = 0; i < n; i++) pgkShopPane(K, F, a + (z - a) * i / n, a + (z - a) * (i + 1) / n, o, u, v, shade(trim, 0.9)); }
  else { const n = pgkLights(K, h); for (let i = 0; i < n; i++) pgkCrop(K, F, a + (z - a) * i / n, a + (z - a) * (i + 1) / n, o, u, v, KIT_LIGHT); }
  if (plain && K.big) return;
  kitFine(K, () => {
    pgkFq(K, F, a - e, z + e, 0.028, u - e * 0.8, v + e, trim); if (plain) return;
    if (big || k === "h") { const n = sbRound((z - a) / (k === "S" ? 2.4 : K.big ? 2 : 1.3), 1, 9); for (let i = 1; i < n; i++) pgkFq(K, F, a + (z - a) * i / n - 0.05, a + (z - a) * i / n + 0.05, o + 0.02, u, v, trim); if (k === "g" && v - u > 1.8) pgkFq(K, F, a, z, o + 0.014, v - 0.7, v - 0.6, trim); }
    else { pgkFq(K, F, m - (k === "p" ? 0.08 : 0.03), m + (k === "p" ? 0.08 : 0.03), o + 0.02, u, v, trim); if (!K.big || u < 4) pgkFq(K, F, a, z, o + 0.013, (u + v) / 2 - 0.03, (u + v) / 2 + 0.03, trim); }
    if (!K.big && k !== "h" && u < 8) pgkFq(K, F, a - e - (big ? 0.02 : 0.08), z + e + (big ? 0.02 : 0.08), 0.07, u - e * 0.8 - 0.1, u - e * 0.8 + 0.02, shade(trim, 0.85));
  });
}
// How many rooms a window looks into.
const pgkLights = (K: PgkKit, { a, z, k }: PgkPane) => (k === "S" ? sbRound((z - a) / 3.4, 1, 4) : "gh".includes(k) ? sbRound((z - a) / (K.big ? 4.6 : 3), 1, 6) : 1);
// The largest part of a window that no roof, room or trunk covers, or null when that is too small. A window of a set shape is whole or gone.
function pgkFree(K: PgkKit, T: PgkTurn | null, F: PgkFace, h: PgkPane): PgkPane | null {
  const { a, z, u, v } = h, e = 0.08, step = 0.13, m = Math.ceil((z - a + 2 * e) / step), q = Math.ceil((v - u + 2 * e) / step), t = (i: number) => a - e + (z - a + 2 * e) * i / m, y = (j: number) => u - e + (v - u + 2 * e) * j / q;
  const at = (i: number, j: number) => { const P = pgkOn(F, t(i), e, y(j)); return T ? pgkTurned(T, P) : P; }, near = pgkNear(K, [at(0, 0), at(m, 0), at(0, q), at(m, q)]); if (!near.length) return h;   // (The four corners bound the flat pane.)
  // (Along a column only the height changes, so each solid's bounds along p and n are asked once a column.)
  const shut = Array.from({ length: q + 1 }, () => new Array<boolean>(m + 1).fill(false)), ys = shut.map((_, j) => at(0, j)[2]);
  for (const S of near) for (let i = 0; i <= m; i++) {
    const [P, N] = at(i, 0), [p, n] = S.T ? pgkInto(S.T, [P, N, 0]) : [P, N]; if (!(p > S.p0 && p < S.p1 && n > S.n0 && n < S.n1)) continue;
    for (let j = 0; j <= q; j++) { const o = S.T ? ys[j] - S.T.y : ys[j]; if (!shut[j][i] && o > S.y0 && o < S.y1 && (!S.has || S.has(p, n, o))) shut[j][i] = true; }
  }
  if (!shut.some((r) => r.includes(true))) return h; if ("oea".includes(h.k)) return null;
  const w = Math.min(0.55, z - a) - 0.001, l = Math.min(0.65, v - u) - 0.001; let best: PgkPane | null = null, most = 0;
  // (A row like the one before it adds nothing, and an opening that can take in one more row like its last is never the largest.)
  const like = shut.map((r, j) => j > 0 && r.every((x, i) => x === shut[j - 1][i]));
  for (let j0 = 0; j0 < q; j0++) {
    if (like[j0]) continue;
    const col = shut[j0].slice(); for (let j1 = j0 + 1; j1 <= q; j1++) {
      if (!like[j1]) for (let i = 0; i <= m; i++) col[i] ||= shut[j1][i]; if (like[j1 + 1]) continue; const u1 = y(j0) + e, v1 = y(j1) - e; if (v1 - u1 < l) continue;
      for (let i = 0, from = 0; i <= m + 1; i++) if (i > m || col[i]) { const a1 = t(from) + e, z1 = t(i - 1) - e, size = (z1 - a1) * (v1 - u1); if (z1 - a1 >= w && size > most) { most = size; best = { ...h, a: a1, z: z1, u: u1, v: v1 }; } from = i + 1; }
    }
  }
  return best;
}
// Draws the walls' windows, once everything that may cover one stands.
function pgkWindows(K: PgkKit) {
  const { T, id, cell, panes } = K; for (const q of K.panesDue) { const h = pgkFree(K, q.T, q.F, q.h); if (!h) continue; K.T = q.T; K.id = q.id; K.cell = q.cell; K.panes = q.panes; if (q.plain) kitFine(K, () => pgkPane(K, q.F, h, q.trim, true)); else pgkPane(K, q.F, h, q.trim, false); }
  K.panesDue = []; K.T = T; K.id = id; K.cell = cell; K.panes = panes;
}
export interface PgkWallSpec { head?: number; fr?: string; from?: number; skin?: PgkSkin; trim?: number; plain?: boolean; door?: boolean; cuts?: readonly number[]; bare?: boolean; hem?: number }
// A wall on a face from y0 up to `top`, a height or a height for each t, bent at `cuts`. `fr` is its windows, a row of letters for each storey from `from` up, with "/" between them. `door` marks the wall the building's entrance stands in, which is cut for a recess and kept clear.
export function pgkWall(K: PgkKit, F: PgkFace, y0: number, top: number | ((t: number) => number), c: number, o: PgkWallSpec = {}) {
  K.id++; const H = typeof top === "number" ? () => top : top, L = F.L, skin = o.skin ?? K.skin, trim = o.trim ?? K.trim, cuts = [0, ...(o.cuts ?? []).filter((t) => t > 0.05 && t < L - 0.05).sort((p, q) => p - q), L], C = o.door ? entryCut(K.b) : null, tile = skin === "stone" || skin === "brick" ? sbPlain(skin) : -1; if (L < 0.12) return;
  const strip = (t0: number, t1: number, y: number) => {   // (from y up to its top, cut at the bends)
    const T = [t0, ...cuts.filter((t) => t > t0 + 0.03 && t < t1 - 0.03), t1]; if (tile >= 0) { const lo = Math.min(...T.map(H)); if (lo - y > 0.3) { pgkTile(K, F, t0, t1, 0, y, lo, c, tile, t0 / 3.4, (t1 - t0) / 3.4, (y - y0) / 3.4, (lo - y) / 3.4); y = lo; } }
    for (let i = 0; i + 1 < T.length; i++) { const [p, q] = [T[i], T[i + 1]], h0 = H(p + 0.001), h1 = H(q - 0.001); if (Math.max(h0, h1) - y > 0.01) { pgkTri(K, pgkOn(F, p, 0, y), pgkOn(F, q, 0, y), pgkOn(F, q, 0, Math.max(y, h1)), pgkOutOf(F), c); pgkTri(K, pgkOn(F, p, 0, y), pgkOn(F, q, 0, Math.max(y, h1)), pgkOn(F, p, 0, Math.max(y, h0)), pgkOutOf(F), c); } }
  };
  if (C) { const g = (C.a1 - C.a0) / 2 - 0.01, m = K.pd - F.p; strip(0, m - g, y0); strip(m + g, L, y0); strip(m - g, m + g, C.y1 - 0.01); } else strip(0, L, y0);
  // (Its head goes on up by `head` into the roof, so that no slit shows between the two. It ends 2 mm over a flat deck laid 2 cm up, and 4 cm over a wall that already reaches into the roof.)
  const front: SbFace = { ...sbFace(K.b, K.s, sbLot(K.b), 0), a: K.left ? K.b.a0 : K.b.a1, n: K.b.n0, da: K.left ? 1 : -1, dn: 0, oa: 0, on: -1 };
  const head = o.head ?? 0.1; if (!K.T) for (let i = 0; i + 1 < cuts.length; i++) {
    const [p, q] = [cuts[i], cuts[i + 1]], u = H(p + 0.001), v = H(q - 0.001), out = pgkOutOf(F), A = pgkHold(K, pgkOn(F, p, 0, u)), B = pgkHold(K, pgkOn(F, q, 0, v)); sbSeam(front, A[0], -A[1], B[0], -B[1], out[0], -out[1], u, head, v);
  }
  const keep: PgkPane | null = o.door ? { a: K.q0 - F.p, z: K.q1 - F.p, u: 0, v: K.ky, k: "" } : null, from = o.from ?? 0;
  if (!o.bare && skin !== "plain" && tile < 0 && L > 0.6) kitFine(K, () => {
    const n = sbRound(L / (skin === "bark" ? 0.62 : 1.15) / (K.big ? 1.9 : 1), 1, o.plain ? 3 : skin === "bark" ? 12 : 9), foot = (t: number) => (keep && t > keep.a - 0.1 && t < keep.z + 0.1 ? Math.max(y0, K.ky) : y0);
    if (skin === "board" || skin === "bark") for (let i = skin === "bark" ? 0 : 1; i < n; i++) { const r = hash2(i, Math.floor(L * 50), K.b.model, 316), t = L * (skin === "bark" ? i + 0.2 + 0.6 * r : i) / n, x = skin === "bark" ? 0.06 + 0.13 * r : 0.035, u = foot(t), v = Math.min(H(t - x), H(t + x)) - 0.06; if (t > x + 0.02 && t < L - x - 0.02 && v - u > 0.3) pgkFq(K, F, t - x, t + x, 0.0145 + 0.0045 * (i % 2), u, v, shade(c, skin === "bark" ? (i % 3 ? 0.7 : 1.16) : 0.76)); }
    else { const hi = Math.max(...cuts.map((t) => H(Math.min(L - 0.001, t + 0.001)))), m = sbRound((hi - y0) / (skin === "shingle" ? 0.85 : 0.6) / (K.big ? 1.6 : 1), 1, o.plain ? 3 : 8); for (let i = 1; i < m; i++) { const y = y0 + (hi - y0) * i / m, x = skin === "shingle" ? 0.1 : 0.03; const runs: number[][] = []; for (let q = 0, on = false; q <= 16; q++) { const t = L * q / 16; if (H(Math.max(0.001, Math.min(L - 0.001, t))) <= y + x) on = false; else if (on) runs[runs.length - 1][1] = t; else { runs.push([t, t]); on = true; } }
      for (const [a, z] of runs) for (const [p, q] of keep && y - x < keep.v ? [[a, Math.min(z, keep.a)], [Math.max(a, keep.z), z]] : [[a, z]]) if (q - p > 0.3) pgkFq(K, F, p + 0.015, q - 0.015, 0.014, y - x, y + x, shade(c, skin === "shingle" ? 0.84 : 0.76)); } }
  });
  (o.fr ?? "").split("/").forEach((row, i) => { if (!row) return; const u = Math.max(y0, K.y(from + i)), v = from + i + 1 <= K.f ? K.y(from + i + 1) : u + 2.7; for (const h of pgkPanes(K, row, 0, L, u, v, H, keep)) { K.panesDue.push({ T: K.T, F, h, trim, plain: !!o.plain, id: K.id, cell: K.cell, panes: K.panes }); if (h.k === "S") K.panes += pgkLights(K, h); else if (h.k !== "v") K.cell += pgkLights(K, h); } });
  if (o.hem) kitFine(K, () => { const h = o.hem!; if (!keep) pgkFq(K, F, 0.02, L - 0.02, 0.05, y0, y0 + h, K.stone); else for (const [p, q] of [[0.02, keep.a], [keep.z, L - 0.02]]) pgkFq(K, F, p, q, 0.05, y0, y0 + h, K.stone); });
}

// ---- roofs ------------------------------------------------------------------------------------------------
// A roof's under side: its height over a grid of places along p and in n, its overhangs included.
// `live`: its formula reads a value that changes after the roof is drawn, so its heights cannot be kept.
export interface PgkTop { ps: readonly number[]; ns: readonly number[]; h: (p: number, n: number) => number; live?: boolean }
const PGK_HEIGHTS = new WeakMap<PgkTop, number[]>();   // each roof's heights at its grid's corners, as they are first asked for
const pgkHeights = (T: PgkTop) => { let G = PGK_HEIGHTS.get(T); if (!G) PGK_HEIGHTS.set(T, G = []); return G; };
// Its lowest and highest place.
const pgkSpan = (T: PgkTop): [number, number] => { if (T.live) return [-99, 999]; const ys = T.ps.flatMap((p) => T.ns.map((n) => pgkOver(T, p, n))); return [Math.min(...ys) - 1e-6, Math.max(...ys) + 1e-6]; };
// Its height at a place, on the flat pieces it is drawn from.
export function pgkOver(T: PgkTop, p: number, n: number): number {
  const cell = (v: readonly number[], x: number) => { let i = 0; while (i < v.length - 2 && x > v[i + 1]) i++; return [i, Math.max(0, Math.min(1, (x - v[i]) / (v[i + 1] - v[i] || 1)))]; }, [i, u] = cell(T.ps, p), [j, v] = cell(T.ns, n), G = T.live ? [] : pgkHeights(T), w = T.ns.length, g = (a: number, b: number) => (G[a * w + b] ??= T.h(T.ps[a], T.ns[b]));
  return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
}
// The height at x on a line of points, and lines for a gable, a bow of n pieces (`sharp` under 1 is fuller), and any other by hand.
export type PgkLine = readonly (readonly [x: number, y: number])[];
export function pgkLineAt(L: PgkLine, x: number): number { let i = 0; while (i < L.length - 2 && x > L[i + 1][0]) i++; const [x0, y0] = L[i], [x1, y1] = L[i + 1]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); }
// Tops from a line drawn out along the depth (its x is p) or along the front (its x is n), over n0..n1 or p0..p1. `bend` adds to its height at each place, and `more` are further places to bend it at.
export const pgkAlongN = (L: PgkLine, n0: number, n1: number, bend: (p: number, n: number) => number = () => 0, more: readonly number[] = []): PgkTop => ({ ps: L.map((q) => q[0]), ns: [n0, ...more, n1], h: (p, n) => pgkLineAt(L, p) + bend(p, n) });
export const pgkAlongP = (L: PgkLine, p0: number, p1: number, bend: (p: number, n: number) => number = () => 0, more: readonly number[] = []): PgkTop => ({ ps: [p0, ...more, p1], ns: L.map((q) => q[0]), h: (p, n) => pgkLineAt(L, n) + bend(p, n) });
export interface PgkLidSpec { th?: number; c?: number; edge?: number; soft?: number; under?: number; drip?: boolean; shakes?: boolean; tag?: number }
// A lid over a top: its upper side, which stops `soft` short of the edge and rolls down over it, a board along the edge, and its underside. Moss hangs over the edge here and there (`drip`). `shakes` makes a thin roof of wood instead.
export function pgkLid(K: PgkKit, T: PgkTop, o: PgkLidSpec = {}) {
  K.id++; const th = o.th ?? (o.shakes ? 0.2 : 0.42), c = o.c ?? (o.shakes ? (K.snow ? 0xdfe8ee : K.roof) : K.moss), edge = o.edge ?? K.dark, m = T.ps.length - 1, q = T.ns.length - 1, soft = o.soft ?? (o.shakes ? 0.05 : 0.32), up = th * (o.shakes ? 0.75 : 0.42), seed = K.b.model;
  const H = (P: PgkP): PgkP => (K.T ? P : pgkHold(K, P, 0.03)), low = (i: number, j: number): PgkP => { const p = T.ps[i], n = T.ns[j], P = H([p, n, T.h(p, n)]); return [P[0], P[1], pgkOver(T, P[0], P[1])]; };
  const G = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: q + 1 }, (_, j) => low(i, j))), rim = (P: PgkP, y: number): PgkP => [P[0], P[1], P[2] + y];
  const crest = (i: number, j: number): PgkP => { const P = G[i][j], x = i === 0 ? G[1][j][0] : i === m ? G[m - 1][j][0] : P[0], z = j === 0 ? G[i][1][1] : j === q ? G[i][q - 1][1] : P[1], p = P[0] + Math.sign(x - P[0]) * Math.min(soft, Math.abs(x - P[0]) * 0.4), n = P[1] + Math.sign(z - P[1]) * Math.min(soft, Math.abs(z - P[1]) * 0.4); return [p, n, pgkOver(T, p, n) + th]; };
  const [lo, hi] = pgkSpan(T); pgkSolid(K, T.ps[0], T.ps[m], T.ns[0], T.ns[q], lo, hi + th, (p, n, y) => { const v = y - pgkOver(T, p, n); return v > 0 && v < th * 0.8; });
  const tone = (i: number, j: number) => shade(c, K.snow ? 0.97 + 0.05 * hash2(i, j, seed, 317) : 0.9 + 0.22 * hash2(i, j, seed, 317));
  for (let i = 0; i < m; i++) for (let j = 0; j < q; j++) {
    const A = crest(i, j), B = crest(i + 1, j), C = crest(i + 1, j + 1), D = crest(i, j + 1); if ((i + j) % 2) { pgkTri(K, A, B, C, [0, 0, 1], tone(i, j), o.tag); pgkTri(K, A, C, D, [0, 0, 1], tone(i, j + 9), o.tag); } else { pgkTri(K, A, B, D, [0, 0, 1], tone(i, j), o.tag); pgkTri(K, B, C, D, [0, 0, 1], tone(i, j + 9), o.tag); }
    if (j === 0 || j === q - 1 || i === 0 || i === m - 1) { const U = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], t = (i + j + 1) % 2; kitFine(K, () => pgkQuad(K, U[t], U[t + 1], U[t + 2], U[(t + 3) % 4], [0, 0, -1], o.under ?? shade(edge, 0.8))); }   // (The walls hide the rest. It bends on the same line as the upper side.)
  }
  const side = (i: number, j: number, k: number, l: number, h: PgkP, back: boolean) => {
    const A = G[i][j], B = G[k][l], g = shade(c, K.snow ? 0.95 : 0.82 + 0.16 * hash2(i * 7 + k, j * 5 + l, seed, 318)); if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 0.03) return;
    const f = () => pgkQuad(K, rim(A, up), rim(B, up), crest(k, l), crest(i, j), [h[0], h[1], 1], g); if (back) kitFine(K, f); else f(); kitFine(K, () => pgkQuad(K, A, B, rim(B, up), rim(A, up), h, o.shakes ? edge : lerpColor(edge, c, 0.35)));
    const bare = !K.T && h[0] !== 0 && K.ends[h[0] < 0 ? 0 : 1] === "party" && (h[0] < 0 ? T.ps[0] < 0.1 : T.ps[m] > K.w - 0.1);   // (No moss hangs down a neighbour's wall.)
    if (o.drip !== false && !o.shakes && !back && !bare) kitFine(K, () => { const L = Math.hypot(A[0] - B[0], A[1] - B[1]), n = Math.min(K.big ? 3 : 4, Math.floor(L / 1.1)); for (let e = 0; e < n; e++) { const r = hash2(e, i * 11 + j * 3 + l, seed, 319), u = (e + 0.2 + 0.4 * r) / n, v = Math.min(1, u + (0.35 + 0.35 * r) / n), mix = (x: number, y: number): PgkP => [A[0] + (B[0] - A[0]) * x + h[0] * 0.02, A[1] + (B[1] - A[1]) * x + h[1] * 0.02, A[2] + (B[2] - A[2]) * x + y]; if (!K.T && mix(u, 0)[2] < K.ky + 0.6 && Math.abs(mix((u + v) / 2, 0)[0] - K.pd) < K.lane + 0.6) continue; pgkTri(K, mix(u, up), mix(v, up), mix((u + v) / 2, -0.12 - 0.3 * r), h, shade(g, 1.04)); } });
  };
  for (let i = 0; i < m; i++) { side(i, 0, i + 1, 0, [0, -1, 0], false); side(i, q, i + 1, q, [0, 1, 0], true); } for (let j = 0; j < q; j++) { side(0, j, 0, j + 1, [-1, 0, 0], false); side(m, j, m, j + 1, [1, 0, 0], false); }
}
export interface PgkMassSpec extends PgkWallSpec { sd?: string; bk?: string; parts?: string; flat?: number; cs?: number; sideSkin?: PgkSkin }
// A room or a whole house: four walls (`parts`: "f", "r", "b", "l") from y0 up to a height or a top. `fr` is its front's windows and `sd` those of a side on a street or, turned on its own place, of its sides.
// A side against a neighbour is bare, as is a wall named by a capital, which only closes the mass and leaves the insets of what follows as they are, and one over a gap has small windows. The front at n = 0 on the ground holds the entrance. `flat` closes a level top in that colour, and `cs` is the sides' colour.
export function pgkMass(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, top: number | PgkTop, c: number, o: PgkMassSpec = {}) {
  K.id++; const free = !!K.T, e = 0.002 + 0.006 * (K.id % 5), door = !free && Math.abs(n0) < 0.02 && y0 < 1 && p0 < K.pd && p1 > K.pd; if (door) { p0 = Math.min(p0, K.q0 - 0.04); p1 = Math.max(p1, K.q1 + 0.04); } if (!free) { p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); n1 = Math.min(K.d, n1); } if (door) n0 = 0; else n0 += e; n1 -= e; if (p0 > 0.02 || free) p0 += e; if (p1 < K.w - 0.02 || free) p1 -= e; if (p1 - p0 < 0.3 || n1 - n0 < 0.3) return;
  const T = typeof top === "number" ? null : top, H = (p: number, n: number) => (T ? pgkOver(T, p, n) + 0.05 : (top as number)), parts = o.parts ?? "frbl", id = K.id;
  if (/f/i.test(parts)) pgkSolid(K, p0, p1, n0, n1, y0, T ? pgkSpan(T)[1] + 0.05 : (top as number), (p, n, y) => y < H(p, n));
  // (`up`: how far in to look for the height of a wall against a neighbour, whose roof stops that much short of it.)
  const run = (F: PgkFace, spec: PgkWallSpec, col: number, up = 0) => { const was = K.id; K.id = id + 0.3 + 0.2 * (Math.floor(id / 7) % 3); pgkWall(K, F, y0, T ? (t) => { const p = F.p + F.tp * t, n = F.n + F.tn * t, y = H(p, n); return up ? Math.max(y, Math.min(y + 0.6, H(p + up, n))) + 0.06 : y; } : (top as number), col, { ...o, ...spec, head: T && up ? 0.022 : o.flat !== undefined ? 0.022 : 0.1, cuts: T ? (Math.abs(F.tp) > 0.5 ? T.ps.map((p) => (p - F.p) * F.tp) : T.ns.map((n) => (n - F.n) * F.tn)) : [] }); K.id = was + 1; };   // (Its walls share one offset, so that they meet at the corners. The fraction keeps it off the offsets of the roofs and of the mass seven pieces on.)
  if (parts.includes("f")) run(pgkFace(p0, n0, p1, n0), { door }, c);
  { const was = K.id; for (const [k, F, u] of [["R", pgkFace(p1, n0, p1, n1), 0.93], ["B", pgkFace(p1, n1, p0, n1), 0.92], ["L", pgkFace(p0, n1, p0, n0), 0.97]] as const) if (parts.includes(k)) run(F, { fr: "", bare: true, plain: true, skin: "plain" }, shade(o.cs ?? c, u)); K.id = was; }
  for (const k of [1, 0] as const) if (parts.includes(k ? "r" : "l")) {
    const p = k ? p1 : p0, edge = !free && (k ? p > K.w - 0.8 : p < 0.8), fl = edge ? K.ends[k] : "gap", F = k ? pgkFace(p, n0, p, n1) : pgkFace(p, n1, p, n0), len = n1 - n0, rows = (o.fr ?? "").split("/").length, col = shade(o.cs ?? c, k ? 0.93 : 0.97);
    if (edge && fl === "party") run(F, { fr: "", bare: true }, col, k ? -0.16 : 0.16); else if (free || fl === "street") run(F, { fr: o.sd ?? (free ? "" : Array(rows).fill("w.".repeat(sbRound(len / 3, 1, 4)) + "w").join("/")), skin: o.sideSkin ?? o.skin }, col); else run(F, { fr: o.sd !== undefined && !edge ? o.sd : len > 3.5 ? Array(Math.min(rows, K.f)).fill(".w..w.").join("/") : "", plain: true, skin: o.sideSkin ?? o.skin }, col);
  }
  if (parts.includes("b")) run(pgkFace(p1, n1, p0, n1), { fr: o.bk ?? (p1 - p0 > 3 ? Array(Math.min((o.fr ?? "").split("/").length, K.f)).fill(".w".repeat(sbRound((p1 - p0) / 5, 1, 4)) + ".").join("/") : ""), plain: true, bare: true, skin: K.skin === "stone" ? o.skin : "plain" }, shade(c, 0.92));
  // (It hides what is behind it up to its lowest eave. A turned piece hides nothing.)
  if (!free && sbWalled(parts)) {
    const ps = [p0, ...(T?.ps ?? []).filter((p) => p > p0 && p < p1), p1], ns = [n0, ...(T?.ns ?? []).filter((n) => n > n0 && n < n1), n1], y1 = Math.min(...ps.flatMap((p) => [H(p, n0), H(p, n1)]), ...ns.flatMap((n) => [H(p0, n), H(p1, n)]));
    sbHides(K.b, sbFace(K.b, K.s, K.R, 0), K.left ? p0 : K.w - p1, K.left ? p1 : K.w - p0, n0, n1, y0, y1, 0.1);
  }
  if (o.flat !== undefined) { const y = typeof top === "number" ? top : T!.h(p0, n0); pgkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, 1], o.flat); }
}
// The windows, and the building's own entrance, or a plain door, in the front wall at n = 0. It comes after every room and roof.
export function pgkDoor(K: PgkKit, ink: EntryInk = {}) {
  pgkWindows(K); const { b, s } = K; if (b.entry) drawEntry(s, b, { stone: lerpColor(K.stone, 0x7f8a78, 0.4), wood: kitLight(K.trim) > 0.5 ? K.dark : K.trim, wall: shade(K.wall, 0.8), ...ink }); else sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
}

// ---- what stands about ---------------------------------------------------------------------------------------
// A rock on the ground, a clump of fern, a small fir (on a roof, say), a tuft of moss, a lantern that hangs with its top at y, and a stack of stones for a chimney.
export function pgkRock(K: PgkKit, p: number, n: number, y: number, r: number, c = K.stone, tall = 0.75) { const s = Math.floor(p * 53 + n * 17); pgkLoft(K, [pgkRing(p, n, r, r * 0.85, y - 0.05, 5, s, 0.12, s), pgkRing(p, n, r * 0.72, r * 0.6, y + r * tall, 5, s + 0.3, 0.15, s + 1)], (_, j) => shade(c, 0.84 + 0.3 * hash2(j, s, 4, 322)), { cap: shade(K.snow ? 0xdfe8ee : lerpColor(c, 0x7a9a58, 0.45), 1.05) }); }
export function pgkRocks(K: PgkKit, p0: number, p1: number, n: number, r: number, every = 1.5, c = K.stone) { kitFine(K, () => { const m = Math.min(4, Math.floor((p1 - p0) / every)); for (let i = 0; i < m; i++) { const h = hash2(i, K.b.model, 8, 323), q = r * (0.6 + 0.4 * h), p = pgkClear(K, p0 + (p1 - p0) * (i + 0.3 + 0.4 * h) / m, q, n); pgkRock(K, p, Math.max(n, -K.room + q), SB_G, q, c); } }); }
export function pgkFern(K: PgkKit, p: number, n: number, y: number, r: number, c = K.snow ? 0xb8c8b8 : 0x5c9a48) { kitFine(K, () => { K.id++; const s = Math.floor(p * 71 + n * 29); for (let i = 0; i < 5; i++) { const a = (i + 0.6 * hash2(i, s, 2, 324)) / 5 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), h = r * (0.75 + 0.35 * hash2(i, s, 3, 324)); for (const k of [1, -1]) pgkTri(K, [p, n, y], [p + x * r * 0.5 - z * r * 0.2, n + z * r * 0.5 + x * r * 0.2, y + h], [p + x * r, n + z * r, y + h * 0.55], [-x * 0.2 * k, -z * 0.2 * k, k], shade(c, 0.85 + 0.3 * hash2(i, s, 4, 324))); } }); }
export function pgkFerns(K: PgkKit, p0: number, p1: number, n: number, r: number, every = 1.3) { const m = Math.min(4, Math.floor((p1 - p0) / every)); if (K.room < r * 0.9) return; for (let i = 0; i < m; i++) { const h = hash2(i, K.b.model, 9, 325); pgkFern(K, pgkClear(K, p0 + (p1 - p0) * (i + 0.2 + 0.6 * h) / m, r + 0.05), Math.max(n, -K.room + r), SB_G, r * (0.75 + 0.35 * h)); } }
export function pgkTufts(K: PgkKit, T: PgkTop, count: number, th = 0.42) { kitFine(K, () => { const [p0, p1, n0, n1] = [T.ps[0], T.ps[T.ps.length - 1], T.ns[0], T.ns[T.ns.length - 1]]; for (let i = 0; i < count; i++) { const h = (k: number) => hash2(i, k, K.b.model, 326), p = p0 + (p1 - p0) * (0.14 + 0.72 * h(1)), n = n0 + (n1 - n0) * (0.1 + 0.6 * h(2)), r = 0.35 + 0.35 * h(3), y = pgkOver(T, p, n) + th; pgkLoft(K, [pgkRing(p, n, r, r, y - 0.1, 5, i), pgkRing(p, n, 0, 0, y + r * 0.6, 5, i)], shade(K.moss, 1.12)); } }); }

// ---- shapes that the later houses share --------------------------------------------------------------------
// A mass whose walls reach well into its roof, so that no light shows under one that twists.
export const pghRoom: typeof pgkMass = (K, p0, p1, n0, n1, y0, top, c, o) => pgkMass(K, p0, p1, n0, n1, y0, typeof top === "number" ? top : { ...top, h: (p, n) => top.h(p, n) + 0.1 }, c, o);

// ---- the domes ---------------------------------------------------------------------------------------------------
// Where the front of a shell stands at a height over the ground, `dx` to the side of its middle.
export function pghSkin(n: number, rp: number, rn: number, prof: PgkLine, dx: number, y: number): number { let k = 0; for (let i = 0; i + 1 < prof.length; i++) if (y >= prof[i][1] && y <= prof[i + 1][1]) k = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * (y - prof[i][1]) / (prof[i + 1][1] - prof[i][1] || 1); return n - rn * k * Math.sqrt(Math.max(0, 1 - (dx / Math.max(0.1, rp * k)) ** 2)) * 0.97; }

// ---- what they share ---------------------------------------------------------------------------------------
// A row of window letters for a wall L long: `pat` over and over, one letter to about `each` metres, `most` at most.
export const pgsRow = (L: number, pat: string, each = 2.2, most = 9) => Array.from({ length: sbRound(L / each, 1, most) }, (_, i) => pat[i % pat.length]).join("");
// The kit's roofs with boards of light wood under their eaves, which would look black there otherwise.
export const pgsEave = (K: PgkKit) => lerpColor(K.pale, K.wall, 0.35);
export const pgsRoof = (K: PgkKit, T: PgkTop, o: PgkLidSpec = {}) => pgkLid(K, T, { under: pgsEave(K), ...o });
// A mass whose sides are bare inside the lot and have windows of their own along a street: a shop's glass on the ground floor where its front has some, and sashes above.
export function pgsRoom(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, top: number | PgkTop, c: number, o: PgkMassSpec & { street?: string } = {}) {
  const parts = o.parts ?? "frbl", at = (k: 0 | 1) => K.ends[k] === "street" && (k ? p1 > K.w - 0.8 : p0 < 0.8); if (!at(0) && !at(1)) { pgkMass(K, p0, p1, n0, n1, y0, top, c, { sd: "", ...o }); return; }
  const sd = o.sd ?? o.street ?? (o.fr ?? "w").split("/").map((r) => (r.includes("S") ? "SS.w.w" : r.includes("g") ? "ggg.w." : pgsRow(n1 - n0, "w.", 2.4, 5))).join("/"), id = K.id, bare = parts.split("").filter((k) => (k === "l" && !at(0)) || (k === "r" && !at(1))).join("");
  pgkMass(K, p0, p1, n0, n1, y0, top, c, { ...o, sd, parts: parts.split("").filter((k) => !bare.includes(k)).join("") }); if (bare) { const was = K.id; K.id = id; pgkMass(K, p0, p1, n0, n1, y0, top, c, { ...o, sd: "", parts: bare, flat: undefined }); K.id = was; }
}

// ---- the stump houses ----------------------------------------------------------------------------------------------
// A sawn end or any other flat ring of points that looks towards h.
export const pgsDisc = (K: PgkKit, R: readonly PgkP[], h: PgkP, c: number, tag?: number) => { for (let i = 1; i + 1 < R.length; i++) pgkTri(K, R[0], R[i], R[i + 1], h, c, tag); };

// ---- the mushroom cafes -----------------------------------------------------------------------------------------------
// A room with its corners taken off, from p0 to p1 and as deep as n1: its flat front holds the door and the shop's glass, and a cap over it reads as round. `e` is how much each corner gives up.
export function pgsRound(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, e: number, o: { fr?: string; sl?: string; from?: number; skin?: PgkSkin } = {}) {
  if (K.ends[0] === "party" && p0 < 0.2) p0 += 0.06; if (K.ends[1] === "party" && p1 > K.w - 0.2) p1 -= 0.06;   // (A party wall stands clear of the cap, which is cut off at the lot's edge.)
  const skin = o.skin ?? "plain", from = o.from ?? 0, door = n0 === 0 && y0 < 1 && p0 < K.pd && p1 > K.pd, e0 = door ? kitClamp(K.q0 - 0.06 - p0, 0.02, e) : e, e1 = door ? kitClamp(p1 - K.q1 - 0.06, 0.02, e) : e; pgkMass(K, p0 + e0, p1 - e1, n0, n0 + 2.2, y0, y1, c, { fr: o.fr ?? "S", parts: "f", skin, from }); const V: [number, number][] = [[p1 - e1, n0], [p1, n0 + e1], [p1, n1 - e], [p1 - e, n1], [p0 + e, n1], [p0, n1 - e], [p0, n0 + e0], [p0 + e0, n0]];
  pgsDisc(K, V.map(([p, n]) => [p, n, y1 - 0.02] as PgkP), [0, 0, 1], K.moss); for (let i = 0; i < 7; i++) { const slant = i === 0 || i === 6, A = V[i], B = V[i + 1], side = pgkFace(A[0], A[1], B[0], B[1]); if (side.L < 1) { pgkFq(K, side, 0, side.L, 0, y0, y1, shade(c, 0.97)); continue; } const k = i === 1 ? 1 : i === 5 ? 0 : -1, end = k < 0 ? "" : K.ends[k as 0 | 1], open = end === "street"; if (end === "party" && (k ? p1 > K.w - 0.3 : p0 < 0.3)) { pgkWall(K, side, y0, y1, shade(c, 0.94), { bare: true, skin: "plain" }); continue; } pgkWall(K, side, y0, y1, shade(c, slant ? 0.97 : 0.93), { fr: slant ? o.sl ?? "p" : open ? (o.sl ?? "p").replace(/[wpg]+/g, "p.p") : "", from, skin, plain: !slant && !open }); }
}

// ---- what these buildings share ------------------------------------------------------------------------------
export const pgtLeafy = (u: number) => Math.max(0.06, Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.85) ** 0.62);
