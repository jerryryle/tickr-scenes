// What the alpine style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/alpine/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSlope, sbTri, sbVar, sbWall, sbWalled, sbWoodDoor } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";
import { hillLit, hillMix, hillPt, hillSide } from "./hill.ts";
import { HOUSE_AMBER, houseEnd, houseInset, houseLess, houseOut, houseTop } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitClamp, kitFine, kitLight } from "./kit.ts";

export type LgkSkin = "board" | "lap" | "shingle" | "rubble" | "ashlar" | "plain";
export type LgkPt = readonly [p: number, n: number, y: number];
export type LgkLine = readonly (readonly [x: number, y: number])[];
export interface LgkPane { a: number; z: number; u: number; v: number; k: string }
interface LgkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface LgkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the first upper floor (over a shop, a metre of flat wall lies between them), and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: LgkPlane[]; big: boolean; many: boolean; skin: LgkSkin; shakes: boolean;
  wall: number; trim: number; hue: number; roof: number;            // the building's own four colours
  wood: number; dark: number; rock: number; pale: number; border: number; post: number; iron: number;   // boards, dark timber, rubble, plaster, a window's painted border, posts and rails, and iron
}
// `wrap` sets the body back from a street end wider than 10.5 m, so that a porch can turn the corner. `big` draws fewer lines on a long front, and `high` lifts the first upper floor
// to where a balcony may hang over the pavement, as a shop's always is.
export function lgkStart(b: Building, s: Batch, rnd: Rand, o: { wrap?: boolean; big?: boolean; high?: boolean } = {}): LgkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : o.wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), light = kitLight(b.trim) > 0.5, rock = lerpColor(0x98948c, b.mat === "stone" ? b.wall : 0xa8a094, 0.6), wood = b.mat === "wood" ? b.wall : lerpColor(0x6a4a34, b.trim, light ? 0 : 0.3), big = o.big ?? w > 18;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.036, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N: open ? E!.n - b.n0 : 0, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: b.shop || o.high ? Math.max(ky + (b.shop ? 0.8 : 0.24), SB_LOW + 0.22) : ky + 0.24, fh: 2.85, ends, left, room, planes: [], big, many: b.floors * w > 19, skin: b.mat === "wood" ? (Mi(60, 3) ? "board" : "lap") : b.mat === "stone" ? "rubble" : "plain", shakes: b.year < 1950 || b.model % 3 === 0,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, wood, dark: lerpColor(wood, 0x3a2820, 0.62), rock, pale: b.mat === "stucco" ? b.wall : 0xeadfc4, border: kitLight(b.wall) > 0.5 ? b.accent : 0xf0e4cc, post: light ? lerpColor(wood, 0x3a2820, 0.3) : b.trim, iron: 0x3a3c40 };
}
export const lgkLo = (K: LgkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.052), lgkHi = (K: LgkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.052));

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by, or LGK_ROOM + i for the glass of room i, which is lit after dark as a window is.
export const LGK_ROOM = 100;
export function lgkTri(K: LgkKit, P: LgkPt, Q: LgkPt, R: LgkPt, h: LgkPt, c: number, tag?: number) {
  const g = (v: LgkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) { if (tag >= LGK_ROOM) K.s.aux.set(tag - LGK_ROOM + 57 / 128, 1 - 46 / 128, KIT_LIGHT[0]); else K.s.aux.set(0, 0, tag); } K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const lgkQuad = (K: LgkKit, P: LgkPt, Q: LgkPt, R: LgkPt, S: LgkPt, h: LgkPt, c: number, tag?: number) => { lgkTri(K, P, Q, R, h, c, tag); lgkTri(K, P, R, S, h, c, tag); };
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const lgkGlow = (K: LgkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (n0 < -0.01) { p0 = lgkLo(K, p0, 0); p1 = lgkHi(K, p1, 0); } if (p1 - p0 > 0.2 && n1 - n0 > 0.1) lgkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], HOUSE_AMBER, KIT_SHINE); };
// The wall whose face is at `at`, over a..z with its top at y, leans in at its top by the `off` m by which the wall on it stands behind it, so that no ledge is left open between them. `k` is its letter of lgkBox's `parts`.
export function lgkLean(K: LgkKit, k: string, at: number, a: number, z: number, y: number, off: number) {
  if (K.planes.some((q) => q.k === k + "+" && Math.abs(q.at - at) < 0.15 && Math.abs(q.u - y) < 0.01 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004)) return;
  K.planes.push({ k: k + "+", at, a, z, u: y, v: y });
  if (k === "b") sbSeam(K.F, a, -at, z, -at, 0, -1, y, 0.03, y, off + 0.0236); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03, y, off + 0.0236);
}
// The height a wall over y starts at, to stand behind the top of the one under it: `dip` lower. Where another drawn before it lies in its own plane it starts at y, and the wall under it goes on a little past the joint, to keep daylight out of it. The wall under it leans in by the `off` m by which it stands in, once for each side and height.
export function lgkFoot(K: LgkKit, k: string, at: number, a: number, z: number, y: number, c: number, dip = 0.12, off = 0) {
  if (off > 0.004 && off < 0.5) lgkLean(K, k, k === "l" ? at - off : at + off, k === "b" ? a : Math.max(a, -0.02), z, y, off);
  const u = y - dip; if (K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, y) - Math.max(q.u, u) > 0.004)) {
    const F = K.F; if (k === "l" || k === "r") sbSeam(F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); else if (k === "b") sbSeam(F, a, -at, z, -at, 0, -1, y, 0.03); return y;
  }
  K.planes.push({ k, at, a, z, u, v: y }); return u;
}
// The seam at the foot of a wall that stands on the one under it in the same plane: the lower one goes on a little behind it, so that no daylight shows between two edges whose ends differ.
export const lgkLip = (K: LgkKit, k: string, at: number, a: number, z: number, y: number) => { if (y < 1.5) return; if (k === "f" || k === "b") sbSeam(K.F, a, -at, z, -at, 0, k === "f" ? 1 : -1, y, 0.03); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function lgkBox(K: LgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = lgkLo(K, p0, y0); p1 = lgkHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
  // (A slab or a wall over most of a side that stops just short of a neighbour or of the back line reaches down behind the top of the wall under it, and leaves no slit there.)
  if (y0 > 2 && n1 - n0 > K.d * 0.3) kitFine(K, () => {
    for (const [q, p, k, off] of [["l", p0, -1, p0], ["r", p1, 1, K.w - p1]] as const) if (parts.includes(q) && K.ends[k < 0 ? 0 : 1] !== "street" && off > 0.004 && off < 0.14) { const u = lgkFoot(K, q, p, n0, n1, y0, c, 0.12, off); if (u < y0) sbWall(F, p, -Math.max(n0, 0.06), p, -n1, k, 0, u, y0, shade(c, 0.95)); }
    if (parts.includes("b") && K.d - n1 > 0.004 && K.d - n1 < 0.12) { const u = lgkFoot(K, "b", n1, p0, p1, y0, c, 0.12, K.d - n1); if (u < y0) sbWall(F, p0, -n1, p1, -n1, 0, -1, u, y0, shade(c, 0.94)); }
  });
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function lgkClad(K: LgkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: LgkSkin, H: readonly LgkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "ashlar" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of houseLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  kitFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "board") { const n = sbRound(L / (side ? 3 * far : 0.95 * big), 1, 14); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.74)); }
    if (k === "lap") { const q = 0.62 * (side ? 2.4 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.76)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, Math.min(y1 - 0.02, y + (side ? 0.6 : 0.38)), 0.014, shade(c, 0.86));
    if (k === "rubble") { const n = Math.min(side ? 3 : 8, Math.floor(L * (y1 - y0) / (side ? 7 : 2.6))); for (let i = 0; i < n; i++) { const g = (j: number) => hash2(i, j, Math.round(t0 * 40 + y0 * 9), 0x5c1), t = t0 + 0.4 + (L - 0.8) * ((i * 0.618 + g(1) * 0.2) % 1), y = y0 + 0.2 + (y1 - y0 - 0.5) * g(2), w = 0.17 + 0.22 * g(3), h = 0.1 + 0.12 * g(4); if (y + h > Math.min(top(t - w), top(t + w)) - 0.1 || H.some((q) => q.a < t + w + 0.2 && q.z > t - w - 0.2 && q.u < y + h + 0.25 && q.v > y - h - 0.2)) continue; sbQ(F, t - w, t + w, o + 0.014 + 0.0018 * i, y - h, y + h, shade(c, [0.8, 1.14, 0.9, 1.06][i % 4])); } }
  });
}
// A cut heart: a pierced hole that shows light, in three triangles.
export function lgkHeart(F: SbFace, t: number, y: number, o: number, h: number, c: number) { const w = h * 0.5; sbTri(F, [t - w, o, y], [t + w, o, y], [t, o, y - h * 0.6], [0, 1, 0], c); for (const k of [-1, 1]) sbTri(F, [t + k * w, o, y], [t, o, y], [t + k * w * 0.55, o, y + h * 0.36], [0, 1, 0], c); }
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between timbers, "x" a sash between shutters, "b" one in a broad painted border, "a" one under a round head, "c" a wide one under a low arch, "l" a louvred or boarded opening.
export function lgkPane(K: LgkKit, F: SbFace, o: number, h: LgkPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h", round = k === "a" || k === "c", e = big ? 0.09 : k === "b" ? 0.22 : 0.12, c = big ? K.dark : k === "b" ? K.border : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  kitFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (round ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); kitFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  if (round) { const r = (z - a) / 2, sq = k === "c" ? Math.min(1, 0.8 / r) : 1, on = (q: number, i: number): [number, number] => { const f = Math.PI * i / 4; return [m - Math.cos(f) * (r + q), v + Math.sin(f) * (r * sq + q)]; }, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); for (const [q, out, col] of [[e, 0.03, c], [0, 0.045, 0xffffff]] as const) { const draw = () => { if (!q) K.s.aux.set(K.cell - 1 + 57 / 128, 1 - 46 / 128, KIT_LIGHT[0]); for (let i = 0; i < 4; i++) { const A = on(q, i), B = on(q, i + 1), w = (t: readonly [number, number]) => sbPt(F, t[0], o + out), [x0, z0] = w([m, v]), [x1, z1] = w(A), [x2, z2] = w(B); K.s.tri(x0, v, z0, x1, A[1], z1, x2, B[1], z2, col, [H[0] - O[0], 0, H[1] - O[1]], !q); } K.s.aux.set(0, 0, -1); }; if (q) kitFine(K, draw); else draw(); } }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) { sbQ(F, p, q, o + 0.04, u, v, K.hue); if (!K.many) kitFine(K, () => lgkHeart(F, (p + q) / 2, (u + v) / 2 + 0.25, o + 0.055, 0.24, 0xf0dcb0)); }
  if (plain) return; if (K.big && !big) { kitFine(K, () => sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.045, (u + v) / 2 + 0.045, c)); return; } kitFine(K, () => {
    const lip = (p: number, q: number, y0: number, y1: number, out: number, parts: string) => { if (F === K.F) { p = Math.max(p, 0.055); q = Math.min(q, K.w - 0.055); } sbQ(F, p, q, o + out, y0, y1, c); if (!K.many) sbFlat(F, p, q, o + 0.03, o + out, parts === "t" ? y1 : y0, shade(c, parts === "t" ? 1.05 : 0.7), parts === "t" ? 1 : -1); };
    const low = Math.abs(u - 0.04 - K.sill) < 0.03 || Math.abs(u - 0.07 - SB_G) < 0.03 ? 0.04 : 0; if (big && F === K.F && lips) lip(a - e - 0.04, z + e + 0.04, v + 0.06, v + 0.18, 0.12, "u"); if (lips) lip(a - e - 0.03, z + e + 0.03, u - 0.14 - low, u - 0.04 - low, 0.12, "t");
    if (big) { const n = sbRound((z - a) / (K.big ? 2.2 : 1.25), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.055, a + (z - a) * i / n + 0.055, o + 0.075, u, v, c); if (v - u > 1.9) sbQ(F, a, z, o + 0.065, v - 0.72, v - 0.62, c); }
    else { sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.035, (u + v) / 2 + 0.035, c); if (z - a > (K.many ? 1.1 : 0.7)) sbQ(F, m - (z - a > 1.4 ? 0.09 : 0.025), m + (z - a > 1.4 ? 0.09 : 0.025), o + 0.07, u, v, c); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, and lgkPane's "x", "b", "a", "c" and "l". On the door's wall they leave the entrance clear.
function lgkPanes(K: LgkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): LgkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: LgkPane[] = [], keep: LgkPane = { a: K.q0 - 0.24, z: K.q1 + 0.24, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.33), u = y0 + 0.92, v = y1 - Math.max(0.42, Math.min(0.75, H * 0.2));
    if (k === "t" || k === "a") { u = y0 + 0.55; if (k === "a") v -= e * 0.8; } else if (k === "c") { e = Math.min(1.5, W * 0.4); u = y0 + 0.4; v -= Math.min(e, 0.8) * 0.75; } else if (k === "p") { e = Math.min(1, W * 0.4); v = Math.min(v, u + 1.8); } else if (k === "w" || k === "b") v = Math.min(v, u + 1.7); else if (k === "s") { e = Math.min(0.42, W * 0.3); u = Math.max(u, v - 0.9); } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.24; v = y1 - 0.24; } else if (k === "x") { e = Math.min(0.45, (W - 1.25) / 2); v = Math.min(v, u + 1.8); } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.2; v = y1 - 0.5; }
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : k === "b" ? 0.24 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// (clear: stretches along the front, and from one height to another where they give it, that another part covers and that get no windows. blank: the letters of `parts` whose walls get none.)
export type LgkGap = readonly [p0: number, p1: number, y0?: number, y1?: number];
interface LgkSpec { clear?: readonly LgkGap[]; blank?: string; k?: LgkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// The panes H without those that a gap covers. A wall of glass keeps what stands clear of it.
const lgkUncover = (H: LgkPane[], gaps: readonly LgkGap[] = []): LgkPane[] => gaps.reduce((l, [p0, p1, y0 = 0, y1 = 99]) => l.flatMap((h) => (h.z < p0 - 0.1 || h.a > p1 + 0.1 || h.v < y0 || h.u > y1 ? [h] : h.k !== "g" && h.k !== "h" ? [] : houseLess(h.a, h.z, [{ ...h, a: p0 - 0.2, z: p1 + 0.2 }], h.u, h.v).filter(([a, z]) => z - a > 0.7).map(([a, z]) => ({ ...h, a, z })))), H);
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function lgkMass(K: LgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: LgkSpec = {}) {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "rubble" || k === "ashlar" ? FACADE.VICT_PLAIN : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: LgkPane[] = []; for (let r = 0; r < rows; r++) H.push(...lgkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  // (A wall that stands a little in from the one under it starts lower, behind its top, and leaves no slit there.)
  const foot = (e: number, off: number, k: string, at: number, a: number, z: number) => (e || (off > 0.004 && off < 0.13) ? lgkFoot(K, k, at, a, z, y0, c, 0.12, off < 0.13 ? off : 0) : (lgkLip(K, k, at, a, z, y0), y0)), e0 = parts.includes("f") ? houseInset(K, "f", n0, p0, p1, y0, y1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = lgkUncover(all(o.fr ?? ".", p0, p1, door), o.clear), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, foot(e0, 0, "f", n0, p0, p1), y1, c, tile, 0, sbRound((p1 - p0) / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1));
    if (!o.bare) lgkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) lgkPane(K, F, -n0, h, o.trim); if (!o.bare && (k === "board" || k === "lap" || k === "shingle") && tall) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge || o.blank?.includes(e ? "r" : "l") ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, foot(x - q, party ? (e ? K.w - q : q) : 0, e ? "r" : "l", x, n0, n1), y1, shade(c, 0.95), tile, 0, sbRound(len / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1)); if (!party && !o.bare) lgkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") lgkPane(K, S, at, h, o.trim); else kitFine(K, () => lgkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { const e = houseInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, foot(e, K.d - n1, "b", n1, p0, p1), y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1)); if ((y1 - y0) / rows > 2.3 && !o.blank?.includes("b")) kitFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  // ("L" and "R" are plain side walls, for an end that stands against a tower or a wing which is lower or less deep.)
  for (const [q, t, h] of [["L", p0 + 0.015, -1], ["R", p1 - 0.015, 1]] as const) if (parts.includes(q)) lgkQuad(K, [t, n0, y0], [t, n1, y0], [t, n1, y1], [t, n0, y1], [h, 0, 0], shade(c, 0.93));
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface LgkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: LgkSkin; wins?: LgkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; trim?: number; base?: number; under?: number; stones?: boolean; lace?: number }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
export function lgkRoof(K: LgkKit, ax: "N" | "P", line: LgkLine, l0: number, l1: number, o: LgkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): LgkPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : lgkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : lgkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? lgkLo(K, x - e, y - 0.3) : lgkHi(K, x + e, y - 0.3)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && ((x2 - x) * k > 0 || front)) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; lgkQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...houseEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; lgkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); lgkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    lgkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    kitFine(K, () => { lgkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); lgkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), o.under ?? lerpColor(K.dark, 0xa87c50, 0.45)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.stones && len > 1.5) kitFine(K, () => { const r = sbRound(len / 2.4, 1, 2), q = sbRound(G / 2.6, 2, 4); for (let j = 0; j < r; j++) for (let e = 0; e < q; e++) { const u0 = (dy > 0 ? j + 0.16 : j + 0.62) / r, l = f + G * (e + 0.3 + 0.4 * K.M(300 + e * 3 + j)) / q, v = 0.2 / len, a = 0.2 + 0.09 * K.M(320 + e + j), P0 = at(u0 - v, l - a, 0.01), P1 = at(u0 - v, l + a, 0.01), P2 = at(u0 + v, l + a, 0.01), P3 = at(u0 + v, l - a, 0.01), T = at(u0, l, 0.24), gc = shade(K.rock, 0.95 + 0.1 * (e % 3)); for (const [A, B] of [[P0, P1], [P1, P2], [P2, P3], [P3, P0]]) lgkTri(K, A, B, T, [(A[0] + B[0]) / 2 - T[0], (A[1] + B[1]) / 2 - T[1], 0.2], gc); } });
    if (o.lace !== undefined && len > 0.8) kitFine(K, () => { const n = sbRound(len / (K.big ? 1.1 : 0.7), 2, 7); for (let j = 0; j < n; j++) { const a = P(x0 + dx * j / n, f - 0.012, y0 + dy * j / n), b = P(x0 + dx * (j + 1) / n, f - 0.012, y0 + dy * (j + 1) / n), t2 = P(x0 + dx * (j + 0.5) / n, f - 0.012, y0 + dy * (j + 0.5) / n - 0.36); lgkTri(K, a, b, t2, P(0, -1, 0), o.lace!); } });
    if (len > 0.9 && lines !== "none") kitFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; lgkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const n = sbRound(len / 1.05, 2, 5), e = 0.05 / len; for (let j = 1; j < n; j++) lgkQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.8)); }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], off = !front ? (k > 0 ? K.d - x : 0) : K.ends[k < 0 ? 0 : 1] === "street" ? 0 : k < 0 ? x : K.w - x, w = (line[i][0] - x) * k > 0.004 ? line[i][1] : y, u = off > 0.004 && off < 0.2 ? lgkFoot(K, front ? (k < 0 ? "l" : "r") : "b", x, f, g, Math.min(w, y), o.end ?? K.wall, 0.12, off) : y; lgkQuad(K, P(x, f, u), P(x, g, u), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  // (An end wall stays under its roof: where the roof's edge had to move in, the wall follows it.)
  if (o.end === null) return; const end = o.end ?? K.wall;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), at0 = l + houseInset(K, k, l, line[0][0], line[m][0], yb, hi), at = q < 0 ? Math.max(at0, f + 0.036) : Math.min(at0, g - 0.036), col = shade(end, front && q < 0 ? 1 : 0.95);
    const off = !front ? (q < 0 ? at : K.w - at) : q > 0 ? K.d - at : 0, u = at === l && !(off > 0.004 && off < 0.14) ? (lgkLip(K, k, at, line[0][0], line[m][0], yb), yb) : lgkFoot(K, k, at, line[0][0], line[m][0], yb, end, 0.25, off);
    for (let i = 0; i < m; i++) { let [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (front && l < -0.01) { x0 = lgkLo(K, x0, 0); x1 = lgkHi(K, x1, 0); } if (x1 - x0 < 0.02) continue; if ((y0 < u) !== (y1 < u)) { const x = x0 + (x1 - x0) * (u - y0) / (y1 - y0); if (y0 < u) { x0 = x; y0 = u; } else { x1 = x; y1 = u; } } if (y0 - u > 0.01) lgkTri(K, P(x0, at, u), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - u > 0.01) lgkTri(K, P(x0, at, u), P(x1, at, u), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      lgkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) lgkPane(K, K.F, -at, h, o.trim);
    }
  }
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back.
export function lgkBar(K: LgkKit, P: LgkPt, Q: LgkPt, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: LgkPt, i: number, j: number): LgkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as LgkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as LgkPt; if (th < 0.2 && h[1] > 1.2) continue; lgkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
export function lgkPost(K: LgkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  lgkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flr" : "f"); kitFine(K, () => { lgkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "b" : "lr"); if (turned) lgkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "flr"); });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function lgkBay(K: LgkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = houseOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = houseInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) lgkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; lgkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) lgkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { lgkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); lgkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: LgkPt[] = [[a - e, n, y1], [a + k - e * 0.5, houseOut(K, y1, N - e), y1], [z - k + e * 0.5, houseOut(K, y1, N - e), y1], [z + e, n, y1]], T: LgkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; lgkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); lgkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); lgkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); kitFine(K, () => lgkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// The front door, with its steps and its path.
export function lgkDoor(K: LgkKit, wall = K.wall) {
  const { b, s, E, F } = K, m = s.mark(), stone = shade(K.rock, 0.92);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.post, wall: shade(wall, 0.8), hood: true }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.post, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) lgkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); kitFine(K, () => { if (b.n0 - E.out > 0.4) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
}

// ---- alpine roofs ----------------------------------------------------------------------------------------
const lgkSub = (P: LgkPt, Q: LgkPt): LgkPt => [P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]], lgkCross = (a: LgkPt, b: LgkPt): LgkPt => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lgkDot = (a: LgkPt, b: LgkPt) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lgkLen = (a: LgkPt) => Math.hypot(a[0], a[1], a[2]);
// A flat sheet of roof over a convex outline `q` (its underside, in order round), `th` thick, its upper side facing roughly `h`. The edges listed in `edge` get a fascia (all of them without a list), of which those
// in `near` go from afar with the underside. `lines` is how many battens cross it, each at a share of the way from its first edge (q0 to q1) to its opposite one (q3 to q2).
export function lgkSheet(K: LgkKit, q: readonly LgkPt[], h: LgkPt, th: number, c: number, o: { edge?: readonly number[]; near?: readonly number[]; fascia?: number; lines?: number; under?: number; glow?: boolean } = {}) {
  const up = (P: LgkPt): LgkPt => [P[0], P[1], P[2] + th], m = q.length, mid: LgkPt = [0, 1, 2].map((k) => q.reduce((s, P) => s + P[k], 0) / m) as unknown as LgkPt, f = o.fascia ?? K.trim; houseTop(K, Math.max(...q.map((P) => P[2])) + th);
  for (let i = 1; i + 1 < m; i++) lgkTri(K, up(q[0]), up(q[i]), up(q[i + 1]), h, c);
  const side = (i: number) => { const A = q[i], B = q[(i + 1) % m], out = lgkSub(hillMix(A, B, 0.5), mid), e = lgkSub(B, A), l = lgkDot(out, e) / (lgkDot(e, e) || 1); lgkQuad(K, A, B, up(B), up(A), [out[0] - e[0] * l, out[1] - e[1] * l, 0], f); };
  for (const i of o.edge ?? q.map((_, j) => j)) if (!o.near?.includes(i)) side(i);
  kitFine(K, () => { for (const i of o.near ?? []) side(i); for (let i = 1; i + 1 < m; i++) lgkTri(K, q[0], q[i], q[i + 1], [-h[0], -h[1], -h[2]], o.glow ? HOUSE_AMBER : o.under ?? lerpColor(K.dark, 0xa87c50, 0.45), o.glow ? KIT_SHINE : undefined);
    if (m === 4) for (let i = 1; i < (o.lines ?? 0); i++) { const u = i / o.lines!, A = hillMix(q[0], q[3], u), B = hillMix(q[1], q[2], u), g = hillMix(q[0], q[3], u + 0.05 / Math.max(0.5, lgkLen(lgkSub(q[3], q[0])))), j = hillMix(q[1], q[2], u + 0.05 / Math.max(0.5, lgkLen(lgkSub(q[2], q[1])))), l = (P: LgkPt): LgkPt => [P[0], P[1], P[2] + th + 0.03]; lgkQuad(K, l(A), l(B), l(j), l(g), h, shade(c, 0.78)); } });
}

// ---- alpine walls ----------------------------------------------------------------------------------------
// Glass over any flat convex outline whose first edge (q0 to q1) is its foot, facing h: `bars` panes between upright bars, a cross bar at the share `cross` of its height, and an edge of the frame's colour.
// The panes are lit after dark as rooms are, two or three to an outline.
export function lgkGlass(K: LgkKit, q: readonly LgkPt[], h: LgkPt, o: { bars?: number; cross?: number; c?: number; tint?: number; w?: number } = {}) {
  const e = lgkSub(q[1], q[0]), l = lgkLen(e) || 1, U = e.map((v) => v / l) as unknown as LgkPt, hn = lgkLen(h), k0 = lgkDot(h, U) / hn, raw: LgkPt = [h[0] / hn - U[0] * k0, h[1] / hn - U[1] * k0, h[2] / hn - U[2] * k0];
  // (The outline's own normal, turned to the side h points to.)
  let H = lgkCross(U, lgkSub(q[q.length - 1], q[0])); { const b = lgkLen(H) || 1, s = lgkDot(H, raw) < 0 ? -1 : 1; H = [H[0] / b * s, H[1] / b * s, H[2] / b * s]; } const V0 = lgkCross(H, U), V: LgkPt = lgkDot(V0, lgkSub(q[q.length - 1], q[0])) < 0 ? [-V0[0], -V0[1], -V0[2]] : V0;
  const uv = q.map((P) => { const v = lgkSub(P, q[0]); return [lgkDot(v, U), lgkDot(v, V)] as const; }), at = (u: number, v: number, out: number): LgkPt => [0, 1, 2].map((k) => q[0][k] + U[k] * u + V[k] * v + H[k] * out) as unknown as LgkPt, c = o.c ?? K.dark, w = (o.w ?? 0.1) / 2;
  const room = LGK_ROOM + K.cell++; for (let i = 1; i + 1 < q.length; i++) lgkTri(K, q[0], q[i], q[i + 1], H, o.tint ?? 0xffffff, room);
  const reach = (t: number, ax: 0 | 1): [number, number] => { let a = Infinity, z = -Infinity; for (let i = 0; i < uv.length; i++) { const A = uv[i], B = uv[(i + 1) % uv.length], d = B[ax] - A[ax]; if (Math.abs(d) < 1e-6 || (t - A[ax]) * (t - B[ax]) > 1e-9) continue; const y = A[1 - ax] + (B[1 - ax] - A[1 - ax]) * (t - A[ax]) / d; a = Math.min(a, y); z = Math.max(z, y); } return [a, z]; };
  const us = uv.map((v) => v[0]), vs = uv.map((v) => v[1]), u0 = Math.min(...us), u1 = Math.max(...us), v1 = Math.max(...vs), n = o.bars ?? 0;
  kitFine(K, () => {
    for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n, [a, z] = reach(u, 0); if (z - a > 0.3) lgkQuad(K, at(u - w, a, 0.04), at(u + w, a, 0.04), at(u + w, z - 0.02, 0.04), at(u - w, z - 0.02, 0.04), H, c); }
    if (o.cross) { const v = v1 * o.cross, [a, z] = reach(v, 1); if (z - a > 0.4) lgkQuad(K, at(a, v - w, 0.055), at(z, v - w, 0.055), at(z, v + w, 0.055), at(a, v + w, 0.055), H, c); }
    lgkQuad(K, at(0, 0, 0.07), at(l, 0, 0.07), at(l, w * 2.4, 0.07), at(0, w * 2.4, 0.07), H, c);
  });
}
// The windows of a shop between p0 and p1 in the wall at n, `y1` their head: plate glass between timber posts over a low sill wall, clear of the entrance. `arch` gives each bay a round head cut from the wall's stone,
// and `small` breaks the panes up with bars. The wall itself is lgkMass's.
export function lgkShop(K: LgkKit, p0: number, p1: number, n: number, o: { y1?: number; bay?: number; arch?: boolean; small?: boolean; c?: number; base?: number; sill?: number } = {}) {
  const y1 = Math.min(o.y1 ?? K.ky - 0.12, K.ky + 0.02), y0 = SB_G + (o.sill ?? 0.55), c = o.c ?? K.trim, gap = K.E ? 0.12 : 0.2; if (p1 - p0 < 0.6) return;
  for (const [a, z] of Math.abs(n - K.N) < 1.2 || n < K.N ? houseLess(p0 + 0.12, p1 - 0.12, [{ a: K.q0 - gap, z: K.q1 + gap, u: 0, v: 9, k: "" }], y0, y1) : [[p0 + 0.12, p1 - 0.12]] as [number, number][]) {
    if (z - a < 0.7) continue; const m = sbRound((z - a) / (o.bay ?? (K.big ? 4.4 : 2.9)), 1, 9), w = (z - a) / m;
    for (let i = 0; i < m; i++) { const t0 = a + w * i + 0.1, t1 = a + w * (i + 1) - 0.1; if (o.arch) { const e = Math.min(0.75, (t1 - t0) / 2); lgkPane(K, K.F, -n, { a: t0 + 0.12, z: t1 - 0.12, u: y0, v: y1 - e, k: "c" }, c); continue; }
      sbPic(K.F, t0, t1, -n + 0.045, y0, y1, [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 26, 6 + Math.round(116 * Math.min(3, Math.max(1, Math.round((t1 - t0) / 1.2))) / 3), 70], 0xffffff, K.cell++);
      kitFine(K, () => { sbQ(K.F, t0 - 0.09, t1 + 0.09, -n + 0.03, y0 - 0.09, y1 + 0.12, c); if (o.small) { const k = sbRound((t1 - t0) / 0.8, 2, 5); for (let j = 1; j < k; j++) sbQ(K.F, t0 + (t1 - t0) * j / k - 0.03, t0 + (t1 - t0) * j / k + 0.03, -n + 0.06, y0, y1, c); sbQ(K.F, t0, t1, -n + 0.072, y1 - 0.62, y1 - 0.55, c); } }); }
    if (!o.arch) kitFine(K, () => sbQ(K.F, a - 0.02, z + 0.02, -n + 0.018, SB_G, y0 - 0.1, o.base ?? shade(c, 0.8)));
  }
}

// ---- what the types share -----------------------------------------------------------------------------------
// How far a roof's overhangs may go: under SB_LOW it keeps within the lot, and an eave along the street stays over the door's head.
export function lghRoof(K: LgkKit, ax: "N" | "P", line: LgkLine, l0: number, l1: number, o: LgkLid = {}) {
  const m = line.length - 1, q = { ...o, e0: o.e0 ?? 0.4, e1: o.e1 ?? 0.4, fo: o.fo ?? (ax === "N" ? 0.5 : 0.35), bo: o.bo ?? 0.3 }, slope = (i: number, j: number) => { const dx = Math.abs(line[j][0] - line[i][0]); return dx < 0.02 ? 0 : (line[j][1] - line[i][1]) / dx; }, low = (i: number, j: number, e: number) => line[i][1] - e * slope(i, j) < SB_LOW + 0.03;
  if (ax === "P" && l0 < K.q1 && l1 > K.q0 && line[0][0] < K.N + 0.5) { const s = slope(0, 1); const c = line[0][1] - K.ky; if (s > 0.05) q.e0 = kitClamp((c + (s * (0.3 + Math.max(0, line[0][0])) < c + 0.02 ? 0.38 : 0.02)) / s, 0.04, q.e0); }
  const L = [low(0, 1, q.e0), low(m, m - 1, q.e1)], st = [K.ends[0] === "street", K.ends[1] === "street"];
  if (ax === "N") { if (L[0] || L[1]) q.fo = kitClamp(l0 + K.room, 0.04, q.fo); if (L[0] && st[0]) q.e0 = kitClamp(line[0][0] - 0.07, 0, q.e0); if (L[1] && st[1]) q.e1 = kitClamp(K.w - 0.07 - line[m][0], 0, q.e1); }
  else { if (L[0]) q.e0 = kitClamp(line[0][0] + K.room, 0.04, q.e0); if (L[0] || L[1]) { if (st[0]) q.fo = kitClamp(l0 - 0.07, 0, q.fo); if (st[1]) q.bo = kitClamp(K.w - 0.07 - l1, 0, q.bo); } }
  // (Before the front line a wall keeps a little off a neighbour's side.)
  lgkRoof(K, ax, ax === "N" && l0 < -0.01 ? line.map(([p, y]) => [lgkHi(K, lgkLo(K, p, 0), 0), y] as const) : line, l0, l1, q);
}

// ---- what the shops share --------------------------------------------------------------------------------
type LgsShape = "point" | "oct" | "lean" | "trap" | "slant" | "tomb" | "kite";
export type LgsStyle = "plate" | "small" | "arch" | "bow" | LgsShape;
export interface LgsKit { K: LgkKit; x: (t: number) => number; f: number; top: number; m: number; box?: number; lace?: number }
// The outline of a shaped pane over a..z and u..v, its foot first.
export function lgsOutline(k: LgsShape, a: number, z: number, u: number, v: number): [number, number][] {
  const w = z - a, m = (a + z) / 2, c = Math.min(0.62, w * 0.27), h = Math.min(0.95, w * 0.42), e = Math.min(0.55, w * 0.22);
  return k === "point" ? [[a, u], [z, u], [z, v - h], [m, v], [a, v - h]] : k === "oct" ? [[a + c, u], [z - c, u], [z, u + c], [z, v - c], [z - c, v], [a + c, v], [a, v - c], [a, u + c]] : k === "lean" ? [[a, u], [z - e, u], [z, v], [a + e, v]] : k === "trap" ? [[a, u], [z, u], [z - e, v], [a + e, v]]
    : k === "slant" ? [[a, u], [z, u], [z, v], [a, v - h]] : k === "kite" ? [[a + e, u], [z - e, u], [z, u + (v - u) * 0.62], [m, v], [a, u + (v - u) * 0.62]] : [[a, u], [z, u], [z, v - c], [z - c * 0.45, v - c * 0.28], [m, v], [a + c * 0.45, v - c * 0.28], [a, v - c]];
}
// A flat pane of any convex outline in a wall at n, on a casing a little larger.
export function lgsLite(K: LgkKit, P: readonly (readonly [p: number, y: number])[], n: number, c = K.trim, bars = 0, cross = 0) {
  const ps = P.map((q) => q[0]), ys = P.map((q) => q[1]), p0 = Math.min(...ps), p1 = Math.max(...ps), y0 = Math.min(...ys), y1 = Math.max(...ys), sp = (p1 - p0 + 0.22) / (p1 - p0), sy = (y1 - y0 + 0.24) / (y1 - y0), O = P.map(([p, y]): LgkPt => [(p0 + p1) / 2 + (p - (p0 + p1) / 2) * sp, n - 0.03, (y0 + y1) / 2 + (y - (y0 + y1) / 2) * sy]);
  kitFine(K, () => { for (let i = 1; i + 1 < O.length; i++) lgkTri(K, O[0], O[i], O[i + 1], [0, -1, 0], c); }); lgkGlass(K, P.map(([p, y]): LgkPt => [p, n - 0.045, y]), [0, -1, 0], { bars, cross: cross || undefined, c });
}
// The bays of a ground floor between p0 and p1 that the entrance leaves free.
function lgsBays(K: LgkKit, p0: number, p1: number, n: number, pitch: number, f: (a: number, z: number, i: number, m: number) => void) {
  const free = Math.abs(n - K.N) < 1.2 || n < K.N ? houseLess(p0 + 0.14, p1 - 0.14, [{ a: K.q0 - 0.2, z: K.q1 + 0.2, u: 0, v: 9, k: "" }], 0.5, 1) : [[p0 + 0.14, p1 - 0.14] as [number, number]];
  for (const [a, z] of free) { if (z - a < 0.75) continue; const m = sbRound((z - a) / pitch, 1, 9), w = (z - a) / m; for (let i = 0; i < m; i++) f(a + w * i + 0.12, a + w * (i + 1) - 0.12, i, m); }
}
export interface LgsFront { style?: LgsStyle; pitch?: number; sill?: number; trim?: number; y1?: number; base?: number }
// The shop windows in the wall at n, in the shape of their type.
export function lgsWindows(S: LgsKit, p0: number, p1: number, n: number, o: LgsFront) {
  const { K } = S, k = o.style ?? "plate", c = o.trim ?? K.trim, y0 = SB_G + (o.sill ?? 0.5), y1 = o.y1 ?? K.ky - 0.12, pitch = (o.pitch ?? 2.8) * (K.big ? 1.5 : 1);
  if (k === "plate" || k === "small" || k === "arch") { lgkShop(K, p0, p1, n, { bay: pitch, arch: k === "arch", small: k === "small", c, sill: o.sill, y1: o.y1, base: o.base }); return; }
  if (k === "bow") { lgsBays(K, p0, p1, n, pitch * 1.15, (a, z) => { if (z - a > 1.7) lgkBay(K, (a + z) / 2, Math.min(3.4, z - a), n, 0.7, SB_G + 0.05, y1 - 0.42, c, 1, 0.4); else lgsLite(K, lgsOutline("tomb", a, z, y0, y1), n, c, 2, 0.6); }); return; }
  lgsBays(K, p0, p1, n, pitch, (a, z, i) => { const P = lgsOutline(k, a, z, y0, y1); if (k === "slant" && i % 2) for (const q of P) q[0] = a + z - q[0]; if (k === "slant" && i % 2) { [P[0], P[1]] = [P[1], P[0]]; [P[2], P[3]] = [P[3], P[2]]; } lgsLite(K, P, n, c, z - a > 1.3 ? sbRound((z - a) / 1.1, 2, 4) : 0, k === "oct" || k === "lean" ? 0.5 : 0.62); });
}

// ---- walls -----------------------------------------------------------------------------------------------
export interface LgtKit extends LgkKit { cut: readonly [p0: number, p1: number, y1: number, n: number] | null; low: number; b1: number }   // the opening of a shallow recess in a ground floor that stands at the front line, the height above which walls may stand forward, and the first floor that may have a balcony

// ---- crystal blocks -----------------------------------------------------------------------------------------------------
// A flat facet of glass over a convex outline. A pale one mirrors the sky, and the others show the rooms behind them.
export function lgtFacet(K: LgtKit, q: readonly LgkPt[], h: LgkPt, pale: number, o: { bars?: number; cross?: number; c?: number } = {}) {
  if (!pale) { const cell = K.cell++; lgkGlass({ ...K, get cell() { return cell; }, set cell(_) { /* The whole pane is one room. */ } }, q, h, o); return; } const c = [0x9dbcc4, 0x7499a6, 0xb8cfd0][pale % 3]; for (let i = 1; i + 1 < q.length; i++) lgkTri(K, q[0], q[i], q[i + 1], h, c);
  const l = Math.hypot(...h), g = (P: LgkPt): LgkPt => [P[0] + h[0] / l * 0.03, P[1] + h[1] / l * 0.03, P[2] + h[2] / l * 0.03], n = o.bars ?? 0, top = q[q.length - 1], far = q.length > 3 ? q[2] : top; kitFine(K, () => { for (let i = 1; i < n; i++) lgkBar(K, g(hillMix(q[0], q[1], i / n)), g(q.length > 3 ? hillMix(top, far, i / n) : hillMix(hillMix(q[0], q[1], i / n), top, 0.96)), 0.06, o.c ?? K.dark); });
}
export type LglP = readonly [p: number, n: number, y: number];
export type LglR = readonly [p0: number, p1: number, n0: number, n1: number];
export type LglLine = readonly (readonly [at: number, y: number])[];
export type LglSkin = "plain" | "laps" | "stone";
export interface LglKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; n1: number;   // (n1: where the back wall stands)
  S: number; G: number; E: number; m: number;   // the full storeys, the floor and the walls' top of the rooms in the roof, and the middle along p
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;        // the middles of the front's door and the back's, and whether the front has one
  f: number;                                    // the outer edge of a terrace: before the front where the foundation is tall
  wall: number; roof: number; trim: number; hue: number; rock: number; wood: number; dark: number; pale: number; frame: number;
  stony: boolean; plaster: boolean;             // what the wall's colour is a paint for (else it is for boards)
}
const LGL_WARM = 0xc08a48;
export const LGL_IRON = 0x34383a;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const LGL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// The height of a line of points at t.
export const lglAt = (l: LglLine, t: number) => { for (let i = 0; i + 1 < l.length; i++) if (t <= l[i + 1][0]) return l[i][1] + (l[i + 1][1] - l[i][1]) * (t - l[i][0]) / Math.max(0.001, l[i + 1][0] - l[i][0]); return l[l.length - 1][1]; };
// How far a piece at height y may go: the least n before the front, and how far past an end. Nothing passes the foundation low down, so that paths and neighbours keep their room.
export const lglFore = (K: LglKit, y: number) => (y > K.P + 2.22 ? -1.1 : y > K.P - 1 && K.f < 0 ? -0.78 : 0.03);
const lglPast = (K: LglKit, y: number) => (y > K.P + 2.22 ? 0.33 : y > K.P ? 0.12 : -0.08);
// A box over `r`. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `skin` lays boards or coursed stone from the atlas on its walls.
export function lglBox(K: LglKit, r: LglR, y0: number, y1: number, c: number, parts = "fblr", skin: LglSkin = "plain", top = c) {
  const F = K.F, [p0, p1, n0, n1] = r; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  const wall = (t0: number, o0: number, t1: number, o1: number, ht: number, ho: number, k: number) => {
    const l = Math.abs(t1 - t0) + Math.abs(o1 - o0), C = shade(c, k);
    if (skin === "laps") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, C, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
    else if (skin === "stone") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, C, sbVar(FACADE.VICT_PLAIN, 2), 0, Math.max(1, Math.round(l / 1.6)), 0, (y1 - y0) / 1.6);
    else sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, C);
  };
  for (const q of parts) {
    if (q === "f") wall(p0, -n0, p1, -n0, 0, 1, 1); else if (q === "b") wall(p0, -n1, p1, -n1, 0, -1, 0.95); else if (q === "l") wall(p0, -n0, p0, -n1, -1, 0, 0.96); else if (q === "r") wall(p1, -n0, p1, -n1, 1, 0, 0.96);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const lglSlim = (K: LglKit, r: LglR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { if (far) lglBox(K, r, y0, y1, c, far, "plain", top); kitFine(K, () => lglBox(K, r, y0, y1, c, near, "plain", top)); };
export function lglCeil(K: LglKit, p0: number, p1: number, n0: number, n1: number, y: number, keep = false) {
  if (p1 - p0 < 0.05 || n1 - n0 < 0.05) return;
  const draw = () => { K.s.aux.set(0, 0, -6); hillLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], LGL_WARM); hillLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], LGL_WARM); K.s.aux.set(0, 0, -1); }; if (keep) draw(); else kitFine(K, draw);
}
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and a bar across at each share `cross` of its height. Its top may slope, down to its foot too.
export function lglGlass(K: LglKit, A: LglP, B: LglP, C: LglP, D: LglP, n: number, h: SbP3, cross: readonly number[] = [], bar = K.trim) {
  const l = Math.hypot(...h), off = (q: LglP, k: number): LglP => [q[0] + h[0] / l * k, q[1] - h[1] / l * k, q[2] + h[2] / l * k], m = Math.min(2, Math.ceil(n / 3));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = LGL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.7 ? 0 : 1], a = off(hillMix(A, B, i / m), 0.02), b = off(hillMix(A, B, (i + 1) / m), 0.02), c = off(hillMix(D, C, (i + 1) / m), 0.02), e = off(hillMix(D, C, i / m), 0.02);
    K.s.aux.set(K.cell++ + gu, gv, gt); if (c[2] - b[2] > 0.05) hillLit(K, a, b, c, h, 0xffffff); if (e[2] - a[2] > 0.05) hillLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1);
  const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: LglP, b: LglP, c: LglP, e: LglP, o: number) => sbSlope(K.F, hillPt(off(a, o)), hillPt(off(b, o)), hillPt(off(c, o)), hillPt(off(e, o)), h, bar);
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = hillMix(A, B, u), e = hillMix(D, C, u); if (e[2] - a[2] > 0.3) q(a, hillMix(A, B, v), hillMix(D, C, v), e, 0.05); }
    for (const x of cross) { const u = x + 0.1 / Math.max(1, D[2] - A[2], C[2] - B[2]); q(hillMix(A, D, x), hillMix(B, C, x), hillMix(B, C, u), hillMix(A, D, u), 0.07); }
  });
}
// The line of a round arch from (a, y) to (b, y).
export const lglBow = (a: number, b: number, y: number, rise = (b - a) / 2): [number, number][] => [0, 1, 2, 3, 4].map((i) => [(a + b) / 2 - Math.cos(i * Math.PI / 4) * (b - a) / 2, y + Math.sin(i * Math.PI / 4) * rise]);
// An upright shape on a side from y0 up to such a line, `o` proud of it: a flat colour, or (null) glass, whose round head goes from afar.
export function lglPanel(K: LglKit, F: SbFace, y0: number, line: LglLine, o: number, c: number | null) {
  const [t0, y] = line[0], t1 = line[line.length - 1][0], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([t0, o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = LGL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => { K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1); });
}
// A window on a side: "w" a sash in a casing, "x" one between painted shutters, "b" one in a broad painted border with a peak over it, "a" one with a round head, "h" a wide one of several panes. It is 2 triangles from afar.
export type LglWin = "w" | "x" | "b" | "a" | "h";
export function lglWin(K: LglKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, k: LglWin = "w") {
  const F = hillSide(K, side, pos), w = t1 - t0, front = side === 0; if (w < 0.3 || y1 - y0 < 0.3) return;
  const top = k === "a" ? y1 - w / 2 : y1, edge = k === "b" ? K.hue : K.frame;
  if (k === "a") lglPanel(K, F, y0, lglBow(t0, t1, top), 0.055, null); else { const [gu, gv, gt] = LGL_PANES[1]; sbQ(F, t0, t1, 0.055, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); }
  kitFine(K, () => {
    if (k === "a") lglPanel(K, F, y0 - 0.1, lglBow(t0 - 0.13, t1 + 0.13, top), 0.036, edge); else { const e = k === "b" ? 0.2 : 0.1; sbQ(F, t0 - e, t1 + e, 0.036, y0 - e, y1 + e, edge); if (k === "b") sbTri(F, [t0 - e, 0.036, y1 + e], [t1 + e, 0.036, y1 + e], [(t0 + t1) / 2, 0.036, y1 + e + 0.3], [0, 1, 0], edge); }
    if (!front) return;
    const n = k === "h" ? Math.max(2, Math.round(w / 0.8)) : w < 0.75 ? 1 : 2, y = y0 + (top - y0) * 0.55; for (let i = 1; i < n; i++) sbQ(F, t0 + w * i / n - 0.035, t0 + w * i / n + 0.035, 0.068, y0, top, K.frame);
    if (k !== "h" && y1 - y0 > 1) sbQ(F, t0, t1, 0.08, y, y + 0.07, K.frame); if (k === "x") for (const t of [t0 - 0.14 - w * 0.4, t1 + 0.14]) sbQ(F, t, t + w * 0.4, 0.05, y0 - 0.02, y1 + 0.02, K.hue);
  });
}
// `n` windows evenly over p0..p1 of the front at n0, each `half` to either side of its middle.
export function lglRow(K: LglKit, p0: number, p1: number, n0: number, n: number, y0: number, y1: number, half = 0.42, k: LglWin = "w") { for (let i = 0; i < n; i++) { const q = (p1 - p0) / n, m = p0 + q * (i + 0.5), h = Math.min(half, q * (k === "x" ? 0.24 : 0.38)); lglWin(K, 0, n0, m - h, m + h, y0, y1, k); } }
// A door: the pathway's, with a cap on it, or a glazed one from a room to its terrace, which is seen from afar.
export function lglDoor(K: LglKit, side: number, pos: number, t: number, y: number) {
  const F = hillSide(K, side, pos); kitFine(K, () => { sbQ(F, t - 0.7, t + 0.7, 0.04, y, y + 2.34, K.trim); sbQ(F, t - 0.8, t + 0.8, 0.075, y + 2.18, y + 2.4, K.hue); sbPic(F, t - 0.52, t + 0.52, 0.06, y, y + 2.12, sbWoodDoor(Math.floor(K.M(9) * 4)), K.hue); });
}

// ---- roofs and rooms -----------------------------------------------------------------------------------
// A flat sheet over a convex outline of points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from. Its underside shines after dark as a lamplit soffit does if `lit`, and is seen from afar if `keep`.
interface LglSheet { far?: string; near?: string; edge?: number; lit?: boolean; keep?: boolean }
export function lglSheet(K: LglKit, q: readonly LglP[], th: number, c: number, o: LglSheet = {}) {
  const F = K.F, k = q.length, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = lo.reduce((s, v) => s + v[0], 0) / k, mo = lo.reduce((s, v) => s + v[1], 0) / k, edge = o.edge ?? K.trim;
  const rim = (e: string) => { for (const g of e) { const i = Number(g), j = (i + 1) % k; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], edge); } };
  for (let i = 1; i + 1 < k; i++) sbTri(F, hi[0], hi[i], hi[i + 1], [0, 0, 1], c); rim(o.far ?? "");
  kitFine(K, () => { rim(o.near ?? ""); if (!o.keep) below(); }); if (o.keep) below();
  function below() { for (let i = 1; i + 1 < k; i++) if (o.lit) { K.s.aux.set(0, 0, -6); hillLit(K, q[0], q[i], q[i + 1], [0, 0, -1], LGL_WARM); K.s.aux.set(0, 0, -1); } else sbTri(F, lo[0], lo[i], lo[i + 1], [0, 0, -1], lerpColor(c, 0xb89a74, 0.6)); }
}
export const lglPitch = (a: number, b: number, E: number, rise: number, m = (a + b) / 2, E1 = E): [number, number][] => [[a, E], [m, E + rise], [b, E1]];
// A roof of sheets under a line, drawn out from a0 to a1: along n when the line runs over p (its gable to the front), or along p when the line runs over n. The line goes from wall to wall, and the roof passes it by `e` at either end.
// `prow` runs the first gable's ridge out before its eaves, and `clip` and `clip1` cut the tips of the first and second gables off with a small hip, at that share of the rise from the top. `rows` lays courses of shakes on it.
export interface LglRoofOpts { c?: number; th?: number; edge?: number; rows?: number; lit?: boolean; small?: boolean; prow?: number; clip?: number; clip1?: number }
export function lglTips(K: LglKit, along: "n" | "p", wall: LglLine, e: readonly [number, number]): [number, number][] {
  const k = wall.length - 1, slope = (i: number) => (wall[i + 1][1] - wall[i][1]) / (wall[i + 1][0] - wall[i][0]), end = (t: number, y: number, s: number, x: number, dir: number): [number, number] => {
    let u = t + dir * x; for (let i = 0; i < 2; i++) { const z = y + (u - t) * s; u = dir < 0 ? Math.max(u, Math.min(t, along === "n" ? -lglPast(K, z) : lglFore(K, z))) : Math.min(u, Math.max(t, along === "n" ? K.w + lglPast(K, z) : K.d + 0.3)); } return [u, y + (u - t) * s]; };
  return wall.map(([t, y], i): [number, number] => i === 0 ? end(t, y, slope(0), e[0], -1) : i === k ? end(t, y, slope(k - 1), e[1], 1) : [t, y]);
}
export function lglRoof(K: LglKit, along: "n" | "p", a0: number, a1: number, wall: LglLine, e: readonly [number, number], o: LglRoofOpts = {}) {
  const line = lglTips(K, along, wall, e), k = line.length - 1, c = o.c ?? K.roof, lo = Math.min(line[0][1], line[k][1]), hi = Math.max(...line.map((q) => q[1])), steep = Math.max(...line.slice(1).map(([t, y], i) => Math.abs(y - line[i][1]) / (t - line[i][0]))), th = o.th ?? 0.17 * Math.min(2.4, Math.hypot(1, steep)) * (o.small ? 0.8 : 1);
  if (along === "n") { a0 = Math.max(a0, lglFore(K, lo)); a1 = Math.min(a1, K.d + 0.3); } else { a0 = Math.max(a0, -lglPast(K, lo)); a1 = Math.min(a1, K.w + lglPast(K, lo)); }
  const P = (t: number, a: number, y: number): LglP => (along === "n" ? [t, a, y] : [a, t, y]), first = (y: number) => a0 - (o.prow ?? 0) * (y - lo) / (hi - lo), half = k === 2 ? (line[2][0] - line[0][0]) / 2 : 0, runs = [o.clip ?? 0, o.clip1 ?? 0].map((q) => q * half * 0.62);
  for (let i = 0; i < k; i++) {
    const [t, y] = line[i], [u, z] = line[i + 1], C = shade(c, z > y ? 1.07 : 0.93), pts: LglP[] = []; let far = "", near = ""; const put = (q: LglP, kind: string) => { if (kind === "f") far += pts.length; else if (kind === "n") near += pts.length; pts.push(q); };
    const v0 = o.small ? "n" : "f", v1 = o.small ? "" : along === "n" ? "n" : "f", eave = o.small ? "n" : along === "n" || i === 0 ? "f" : "n";
    if (runs[0] || runs[1]) {   // (Only a plain pitch is clipped: each of its slopes loses the corners at its ridge.)
      const cut = (q: number): [number, number] => { const g = hi - (hi - (i ? z : y)) * q; return i ? [t + (u - t) * (hi - g) / (hi - z), g] : [u - (u - t) * (hi - g) / (hi - y), g]; }, [A, B] = [cut(o.clip ?? 0), cut(o.clip1 ?? 0)], R = line[1];
      if (i === 0) { put(P(t, a0, y), v0); put(P(A[0], a0, A[1]), ""); if (runs[0]) put(P(R[0], a0 + runs[0], hi), ""); put(P(R[0], a1 - runs[1], hi), runs[1] ? "" : v1); if (runs[1]) put(P(B[0], a1, B[1]), v1); put(P(t, a1, y), eave); }
      else { if (runs[0]) put(P(R[0], a0 + runs[0], hi), ""); put(P(A[0], a0, A[1]), v0); put(P(u, a0, z), eave); put(P(u, a1, z), v1); if (runs[1]) put(P(B[0], a1, B[1]), ""); put(P(R[0], a1 - runs[1], hi), ""); }
      if (i === 0) for (const [q, n, r] of [[o.clip ?? 0, a0, a0 + runs[0]], [o.clip1 ?? 0, a1, a1 - runs[1]]]) if (q) { const at = (j: number): LglP => { const g = hi - (hi - line[j][1]) * q; return P(R[0] + (line[j][0] - R[0]) * q, n, g); }; lglSheet(K, [at(0), at(2), P(R[0], r, hi)], th, shade(c, n === a0 ? 1.1 : 0.95), { far: "0", edge: o.edge, lit: o.lit }); }
    } else { put(P(t, first(y), y), v0); put(P(u, first(z), z), i === k - 1 ? eave : ""); put(P(u, a1, z), v1); put(P(t, a1, y), i === 0 ? eave : ""); }
    lglSheet(K, pts, th, C, { far, near, edge: o.edge, lit: o.lit, keep: along === "n" && !o.small });
    if (o.rows !== 0 && !o.small) kitFine(K, () => {
      const L = Math.hypot(u - t, z - y), n = Math.round(L / (o.rows ?? 1.9)), h = 0.12 / L, up = th + 0.03 * L / (u - t), most = Math.max(o.clip ?? 0, o.clip1 ?? 0), on = (g: number, a: number, s: number) => hillPt(P(t + (u - t) * g, a < 0.5 ? first(y + (z - y) * g) + s : a1 - s, y + (z - y) * g + up));
      for (let j = 1; j < n; j++) { const g = j / n; if ((i ? 1 - g : g) < 1 - most - 0.02 || !most) if (!most || (i === 0 ? g + h < 1 - most : g - h > most)) sbSlope(K.F, on(g - h, 0, 0.02), on(g + h, 0, 0.02), on(g + h, 1, 0.02), on(g - h, 1, 0.02), [0, 0, 1], shade(C, 0.82)); }
    });
  }
}
// The wall under such a line on a side, from y0 up.
export function lglEnd(K: LglKit, side: number, pos: number, y0: number, line: LglLine, c: number) {
  const F = hillSide(K, side, pos), H: SbP3 = [0, 1, 0];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, y] = line[i], [b, z] = line[i + 1]; if (b - a < 0.01) continue;
    if (y - y0 < 0.01) { if (z - y0 > 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [b, 0, z], H, c); } else if (z - y0 < 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [a, 0, y], H, c); else sbSlope(F, [a, 0, y0], [b, 0, y0], [b, 0, z], [a, 0, y], H, c);
  }
}
// A straight timber between two points, square to the front, whose sides show.
export function lglBar(K: LglKit, A: LglP, B: LglP, k: number, c: number) {
  const l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, u = (B[2] - A[2]) / l * k / 2, v = (B[0] - A[0]) / l * k / 2, F = K.F; sbSlope(F, [A[0] - u, -A[1], A[2] + v], [A[0] + u, -A[1], A[2] - v], [B[0] + u, -B[1], B[2] - v], [B[0] - u, -B[1], B[2] + v], [0, 1, 0], c);
}
export const lglEven = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

// ---- balconies and what a house stands on --------------------------------------------------------------
// A balcony or a terrace over p0..p1 from the wall at nw out to `no`, its floor at y, with lamplit boards beneath. "slots" and "hearts" have a parapet of boards with holes cut in it, "sticks" and "cross" a rail, "twigs" a rail of crooked branches, and "wire" thin rails.
export type LglRail = "slots" | "hearts" | "sticks" | "cross" | "twigs" | "wire" | "none";
export function lglBalcony(K: LglKit, p0: number, p1: number, nw: number, no: number, y: number, rail: LglRail, o: { c?: number; ends?: string; brace?: boolean; lit?: boolean } = {}) {
  const F = K.F, c = o.c ?? K.wood, dark = rail === "twigs" ? K.dark : rail === "wire" ? LGL_IRON : c, ends = o.ends ?? "lr", L = p1 - p0, z = y + 0.95, solid = rail === "slots" || rail === "hearts"; no = Math.max(no, lglFore(K, y - 0.25)); if (nw - no < 0.15 || L < 0.5) return;
  sbQ(F, p0, p1, -no, y - 0.22, y + 0.02, shade(c, 0.8));
  kitFine(K, () => { sbFlat(F, p0, p1, -nw, -no, y + 0.02, lerpColor(c, 0xb09878, 0.45)); for (const [p, k] of [[p0, -1], [p1, 1]] as const) sbWall(F, p, -no, p, -nw, k, 0, y - 0.22, y + 0.02, shade(c, 0.75)); }); if (o.lit !== false) lglCeil(K, p0, p1, no, nw, y - 0.22);
  if (o.brace !== false && nw - no > 0.5) kitFine(K, () => { const m = Math.max(2, Math.round(L / 3.4)); for (const p of lglEven(p0 + 0.16, p1 - 0.16, m)) { if (y < K.P + 1 && K.walk && Math.abs(p - K.dn) < 0.95) continue; const g = Math.min(0.75, nw - no - 0.1), foot = y < K.P + 1 ? Math.max(nw, 0.16) > 0.2 ? 0.17 : nw : nw, tip = Math.max(no + 0.08, foot - g); if (foot - tip < 0.2) continue; for (const k of [-1, 1]) sbTri(F, [p + k * 0.07, -foot + 0.01, y - 0.95], [p + k * 0.07, -foot + 0.01, y - 0.22], [p + k * 0.07, -tip, y - 0.22], [k, 0, 0], K.dark); sbSlope(F, [p - 0.07, -foot + 0.01, y - 0.95], [p + 0.07, -foot + 0.01, y - 0.95], [p + 0.07, -tip, y - 0.22], [p - 0.07, -tip, y - 0.22], [0, 1, -1], shade(K.dark, 1.2)); } });
  if (rail === "none") return;
  if (solid) {
    sbQ(F, p0, p1, -no, y + 0.02, z, c); kitFine(K, () => {
      lglBox(K, [p0 - 0.05, p1 + 0.05, no - 0.02, no + 0.12], z, z + 0.09, K.trim, "ft"); sbWall(F, p0, -no - 0.09, p1, -no - 0.09, 0, -1, y + 0.02, z, shade(c, 0.85)); for (const [p, k, e] of [[p0, -1, "l"], [p1, 1, "r"]] as const) if (ends.includes(e)) { sbWall(F, p, -no, p, -nw, k, 0, y + 0.02, z, shade(c, 0.92)); sbWall(F, p - k * 0.05, -no - 0.09, p - k * 0.05, -nw, -k, 0, y + 0.02, z, shade(c, 0.8)); }
      const m = Math.max(2, Math.round(L / 1.25)), q = L / m; for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), o0 = 0.014 - no, k = shade(c, 0.42); if (rail === "slots") sbQ(F, t - 0.09, t + 0.09, o0, y + 0.26, y + 0.72, k); else { sbTri(F, [t - 0.2, o0, y + 0.56], [t + 0.2, o0, y + 0.56], [t, o0, y + 0.26], [0, 1, 0], k); for (const g of [-1, 1]) sbTri(F, [t + g * 0.2, o0, y + 0.56], [t, o0, y + 0.56], [t + g * 0.1, o0, y + 0.7], [0, 1, 0], k); } }
    }); return;
  }
  const bar = K.dark, k = rail === "wire" ? 0.05 : 0.1; lglSlim(K, [p0, p1, no, no + k], z - k, z, dark, "f", "tb"); kitFine(K, () => {
    for (const [p, e] of [[p0, "l"], [p1 - k, "r"]] as const) if (ends.includes(e)) lglBox(K, [p, p + k, no + k, nw], z - k, z, dark, e + "t");
    if (rail === "wire") { for (const h of [0.3, 0.56]) { sbQ(F, p0, p1, -no - 0.01, y + h, y + h + 0.05, dark); sbWall(F, p0, -no - 0.03, p1, -no - 0.03, 0, -1, y + h, y + h + 0.05, dark); } for (const p of [p0 + 0.04, p1 - 0.04]) sbWall(F, p - 0.04, -no - 0.04, p + 0.04, -no - 0.04, 0, -1, y + 0.02, z - k, dark); for (const p of lglEven(p0 + 0.04, p1 - 0.04, Math.max(3, Math.round(L / 1.8)))) sbQ(F, p - 0.04, p + 0.04, -no - 0.02, y + 0.02, z - k, dark); return; }
    const m = Math.max(2, Math.round(L / (rail === "sticks" ? 0.85 : 1.75))), q = L / m, n = no + 0.03; sbQ(F, p0, p1, -no - 0.01, y + 0.14, y + 0.2, dark);
    if (rail === "sticks") for (let i = 0; i <= m; i++) { const t = Math.min(p1 - 0.05, Math.max(p0 + 0.05, p0 + q * i)); sbQ(F, t - 0.035, t + 0.035, -no - 0.02, y + 0.02, z - k, dark); }
    else for (let i = 0; i < m; i++) { const a = p0 + q * i + 0.05, b = p0 + q * (i + 1) - 0.05, u = rail === "twigs" ? 0.14 * (hash2(i, K.seed, 5, 5) - 0.5) : 0; lglBar(K, [a, n, y + 0.18], [b + u, n, z - 0.12], 0.075, bar); lglBar(K, [b, n + 0.012, y + 0.18], [a + u, n + 0.012, z - 0.12], 0.075, bar); if (rail === "twigs") lglBar(K, [(a + b) / 2 + u, n + 0.024, y + 0.04], [(a + b) / 2 - u, n + 0.024, z - 0.1], 0.085, shade(bar, 1.25)); }
  });
}
