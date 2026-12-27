// What the log style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/log/.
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
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSlope, sbTiled, sbVar, sbWall, sbWalled } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";
import { hillLit, hillPt, hillSide, hillSlim } from "./hill.ts";
import { houseEnd, houseInset, houseLess, houseOut, houseTop } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine, kitLight } from "./kit.ts";

export type LdkSkin = "batten" | "lap" | "iron" | "shingle" | "log" | "brick" | "stone" | "plain";
export type LdkPt = readonly [p: number, n: number, y: number];
export type LdkLine = readonly (readonly [x: number, y: number])[];
export interface LdkPane { a: number; z: number; u: number; v: number; k: string }
interface LdkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface LdkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the house's body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number; deep: boolean;   // (deep: whether there is room for a porch before the door's wall)
  // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: LdkPlane[]; big: boolean; many: boolean; skin: LdkSkin; shakes: boolean;
  wall: number; trim: number; hue: number; roof: number; alt: number; dark: number; post: number; stone: number; log: number; iron: number; rust: number;
}
const LDK_FLATS = new Set(["loggersrow", "trestleflats", "timberdecks"]);   // (their patterns are drawn coarser, as they have many times a house's wall)
export const LDK_AMBER = 0xd89a50, LDK_PEEL = 0xb98a56;   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
export function ldkStart(b: Building, s: Batch, rnd: Rand, wrap = false): LdkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12), flats = LDK_FLATS.has(b.type);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), pale = kitLight(b.wall) > 0.55, N = open ? E!.n - b.n0 : 0, metal = b.mat === "metal";
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.036, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G, deep: open ? N > 0.8 : room > 0.75,
    ky, h1: ky + 0.24, fh: 2.85, ends, left, room, planes: [], big: flats, many: b.floors * w > 24, skin: metal ? "iron" : b.mat === "brick" ? "brick" : b.mat === "stone" ? "stone" : b.mat === "shingle" ? "shingle" : (["batten", "lap", "batten"] as const)[Mi(60, 3)], shakes: b.year < 1930 || M(61) < 0.5,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, pale ? 0.42 : 0.3), dark: lerpColor(b.wall, 0x4a3626, 0.72), post: kitLight(b.wall) > 0.42 ? lerpColor(b.trim, 0x5a3f2a, 0.7) : LDK_PEEL, stone: [0x9a9488, 0xa89c84, 0x8a8a84][Mi(62, 3)], log: lerpColor(b.wall, 0x9a6a40, 0.62), iron: 0x8d9296, rust: 0xa05634 };
}
export const ldkLo = (K: LdkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02  : 0.05), ldkHi = (K: LdkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.05));
// A stretch of something before the wall line, 5 cm inside a neighbour's end or a gap's.
export const ldkClear = (K: LdkKit, p0: number, p1: number): [number, number] => [K.ends[0] === "street" ? p0 : Math.max(0.05, p0), K.ends[1] === "street" ? p1 : Math.min(K.w - 0.05, p1)];

// ---- faces -------------------------------------------------------------------------------------------
// Where a corner stands along the front, kept inside the lot at a neighbour or a gap: 5 cm inside before the wall line.
const ldkIn = (K: LdkKit, [p, n, y]: LdkPt) => { const e = n < -0.02 ? 0.05 : 0, o = y >= SB_LOW ? SB_OVER - 0.02 : 0.05; return Math.max(K.ends[0] === "street" ? -o : e, Math.min(K.w + (K.ends[1] === "street" ? o : -e), p)); };
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by.
export function ldkTri(K: LdkKit, P: LdkPt, Q: LdkPt, R: LdkPt, h: LdkPt, c: number, tag?: number) {
  const g = (v: LdkPt) => sbPt(K.F, ldkIn(K, v), -v[1]), p = g(P), q = g(Q), r = g(R), O = sbPt(K.F, 0, 0), H = sbPt(K.F, h[0], -h[1]);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const ldkQuad = (K: LdkKit, P: LdkPt, Q: LdkPt, R: LdkPt, S: LdkPt, h: LdkPt, c: number, tag?: number) => { ldkTri(K, P, Q, R, h, c, tag); ldkTri(K, P, R, S, h, c, tag); };
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const ldkGlow = (K: LdkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) ldkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], LDK_AMBER, KIT_SHINE); };
// The wall whose face is at `at`, over a..z with its top at y, leans in at its top by the `off` m by which the wall on it stands behind it, so that no ledge is left open between them. `k` is its letter of ldkBox's `parts`.
function ldkLean(K: LdkKit, k: string, at: number, a: number, z: number, y: number, off: number) {
  if (K.planes.some((q) => q.k === k + "+" && Math.abs(q.at - at) < 0.15 && Math.abs(q.u - y) < 0.01 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004)) return;
  K.planes.push({ k: k + "+", at, a, z, u: y, v: y });
  if (k === "b") sbSeam(K.F, a, -at, z, -at, 0, -1, y, 0.03, y, off + 0.0236); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03, y, off + 0.0236);
}
// The height a wall over y starts at, to stand behind the top of the one under it: `dip` lower. Where another drawn before it lies in its own plane it starts at y, and the wall under it goes on a little past the joint, to keep daylight out of it. The wall under it leans in by the `off` m by which it stands in, once for each side and height.
export function ldkFoot(K: LdkKit, k: string, at: number, a: number, z: number, y: number, c: number, dip = 0.12, off = 0) {
  if (off > 0.004 && off < 0.2) ldkLean(K, k, k === "l" ? at - off : at + off, k === "b" ? a : Math.max(a, -0.02), z, y, off);
  const u = y - dip; if (K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, y) - Math.max(q.u, u) > 0.004)) {
    const F = K.F; if (k === "l" || k === "r") sbSeam(F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); else if (k === "b") sbSeam(F, a, -at, z, -at, 0, -1, y, 0.03); return y;
  }
  K.planes.push({ k, at, a, z, u, v: y }); return u;
}
// The seam at the foot of a wall that stands on the one under it in the same plane: the lower one goes on a little behind it, so that no daylight shows between two edges whose ends differ.
const ldkLip = (K: LdkKit, k: string, at: number, a: number, z: number, y: number) => { if (y < 1.5) return; if (k === "f" || k === "b") sbSeam(K.F, a, -at, z, -at, 0, k === "f" ? 1 : -1, y, 0.03); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function ldkBox(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = ldkLo(K, p0, y0); p1 = ldkHi(K, p1, y0); if (n0 < -0.01) [p0, p1] = ldkClear(K, p0, p1); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
  // (A slab over a whole building that stops just short of a neighbour or of the back line reaches down behind the top of the wall under it, and leaves no slit there.)
  if (y0 > 2 && n1 - n0 > K.d * 0.6) kitFine(K, () => {
    for (const [q, p, k, off] of [["l", p0, -1, p0], ["r", p1, 1, K.w - p1]] as const) if (parts.includes(q) && K.ends[k < 0 ? 0 : 1] !== "street" && off > 0.004 && off < 0.14) { const u = ldkFoot(K, q, p, n0, n1, y0, c, 0.12, off); if (u < y0) sbWall(F, p, -Math.max(n0, 0.06), p, -n1, k, 0, u, y0, shade(c, 0.95)); }
    if (parts.includes("b") && K.d - n1 > 0.004 && K.d - n1 < 0.12) { const u = ldkFoot(K, "b", n1, p0, p1, y0, c, 0.12, K.d - n1); if (u < y0) sbWall(F, p0, -n1, p1, -n1, 0, -1, u, y0, shade(c, 0.94)); }
  });
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function ldkClad(K: LdkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: LdkSkin, H: readonly LdkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "brick" || t1 - t0 < 0.5) return; if (k === "stone") { if (F === K.F) kitFine(K, () => ldkRubble(K, F, t0, t1, y0, Math.min(y1, top(t0), top(t1)), o + 0.014, c, H)); return; } const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of houseLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  kitFine(K, () => {
    const L = t1 - t0, big = K.big ? 3.8 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : 0.78 * big), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "iron") { const n = sbRound(L / (side ? 3.2 * far : 1.05 * big), 1, 16); for (let i = 0; i < n; i++) up(t0 + L * (i + 0.5) / n, L / n * 0.17, 0.014, shade(c, 0.9)); if (!K.big) for (let y = y0 + 1.9; y < y1 - 0.6; y += 1.9) row(y - 0.025, y + 0.025, 0.021, shade(c, 0.7)); }
    if (k === "lap" || k === "log") { const q = (k === "log" ? 0.42 : 0.5) * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - (k === "log" ? 0.045 : 0.025), y + (k === "log" ? 0.045 : 0.025), 0.014, shade(c, k === "log" ? 0.64 : 0.78)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 2)) row(y, Math.min(y1 - 0.04, y + (side ? 0.6 : 0.38)), 0.014, shade(c, 0.86));
  });
}
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between timbers, "x" a sash between shutters, "a" one under a round head, "l" a louvred or boarded opening.
export function ldkPane(K: LdkKit, F: SbFace, o: number, h: LdkPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h", e = big ? 0.09 : 0.12, c = big ? K.dark : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  kitFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (k === "a" ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); kitFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  if (k === "a") { const r = (z - a) / 2, on = (s: number, q: number, i: number): [number, number] => { const f = Math.PI * i / 4; return [m - Math.cos(f) * (r + q), v + Math.sin(f) * (r + q) * s]; }; for (const [q, out, col] of [[e, 0.03, c], [0, 0.045, 0x33404a]] as const) for (let i = 0; i < 4; i++) { const A = on(1, q, i), B = on(1, q, i + 1), P = [m, v] as const, w = (t: readonly [number, number]) => sbPt(F, t[0], o + out), [x0, z0] = w(P), [x1, z1] = w(A), [x2, z2] = w(B), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); K.s.tri(x0, v, z0, x1, A[1], z1, x2, B[1], z2, col, [H[0] - O[0], 0, H[1] - O[1]]); } }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) sbQ(F, p, q, o + 0.04, u, v, K.hue);
  if (plain) return; if (K.big && !big) { if (z - a > 1.2) kitFine(K, () => sbQ(F, m - 0.07, m + 0.07, o + 0.06, u, v, c)); return; } kitFine(K, () => {
    const lip = (p: number, q: number, y0: number, y1: number, out: number, parts: string) => { if (F === K.F) { if (K.ends[0] !== "street") p = Math.max(p, 0.055); if (K.ends[1] !== "street") q = Math.min(q, K.w - 0.055); } sbQ(F, p, q, o + out, y0, y1, c); if (!K.many && !K.big) sbFlat(F, p, q, o + 0.03, o + out, parts === "t" ? y1 : y0, shade(c, parts === "t" ? 1.05 : 0.7), parts === "t" ? 1 : -1); };
    const low = Math.abs(u - 0.04 - K.sill) < 0.03 || Math.abs(u - 0.07 - SB_G) < 0.03 ? 0.04 : 0; if (big && F === K.F && lips && !K.big) lip(a - e - 0.04, z + e + 0.04, v + 0.06, v + 0.18, 0.12, "u"); if (lips) lip(a - e - 0.03, z + e + 0.03, u - 0.14 - low, u - 0.04 - low, 0.12, "t");
    if (big) { const n = sbRound((z - a) / (K.big ? 2.6 : 1.25), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.055, a + (z - a) * i / n + 0.055, o + 0.075, u, v, c); if (v - u > 1.9) sbQ(F, a, z, o + 0.065, v - 0.72, v - 0.62, c); }
    else { sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.035, (u + v) / 2 + 0.035, c); if (z - a > (K.many ? 1.1 : 0.7)) sbQ(F, m - (z - a > 1.4 ? 0.09 : 0.025), m + (z - a > 1.4 ? 0.09 : 0.025), o + 0.07, u, v, c); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, and ldkPane's "x", "a" and "l". On the door's wall they leave the entrance clear.
export function ldkPanes(K: LdkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): LdkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: LdkPane[] = [], keep: LdkPane = { a: K.q0 - 0.24, z: K.q1 + 0.24, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.33), u = y0 + 0.92, v = y1 - Math.max(0.42, Math.min(0.75, H * 0.2));
    if (k === "t" || k === "a") { u = y0 + 0.55; if (k === "a") v -= e * 0.8; } else if (k === "p") { e = Math.min(1, W * 0.4); v = Math.min(v, u + 1.8); } else if (k === "w") v = Math.min(v, u + 1.75); else if (k === "s") { e = Math.min(0.42, W * 0.3); u = Math.max(u, v - 0.9); } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.24; v = y1 - 0.24; } else if (k === "x") { e = Math.min(0.45, (W - 1.25) / 2); v = Math.min(v, u + 1.8); } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.2; v = y1 - 0.5; }
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// (clear: stretches along the front, and from one height to another where they give it, that another part covers and that get no windows. blank: the letters of `parts` whose walls get none.)
export type LdkGap = readonly [p0: number, p1: number, y0?: number, y1?: number];
interface LdkSpec { clear?: readonly LdkGap[]; blank?: string; k?: LdkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// The panes H without those that a gap covers. A wall of glass keeps what stands clear of it.
const ldkUncover = (H: LdkPane[], gaps: readonly LdkGap[] = []): LdkPane[] => gaps.reduce((l, [p0, p1, y0 = 0, y1 = 99]) => l.flatMap((h) => (h.z < p0 - 0.1 || h.a > p1 + 0.1 || h.v < y0 || h.u > y1 ? [h] : h.k !== "g" && h.k !== "h" ? [] : houseLess(h.a, h.z, [{ ...h, a: p0 - 0.2, z: p1 + 0.2 }], h.u, h.v).filter(([a, z]) => z - a > 0.7).map(([a, z]) => ({ ...h, a, z })))), H);
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function ldkMass(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: LdkSpec = {}) {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "brick" ? FACADE.VICT_PLAIN : k === "stone" ? sbVar(FACADE.VICT_PLAIN, 2) : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: LdkPane[] = []; for (let r = 0; r < rows; r++) H.push(...ldkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  // (A wall that stands a little in from the one under it starts lower, behind its top, and leaves no slit there.)
  // (A front that stands back over a balcony starts a little under the balcony's floor.)
  const foot = (e: number, off: number, k: string, at: number, a: number, z: number) => (e || (off > 0.004 && off < 0.09) ? ldkFoot(K, k, at, a, z, y0, c, 0.12, off < 0.09 ? off : 0) : (ldkLip(K, k, at, a, z, y0), k === "f" && at > 0.3 && y0 > 1.5 ? y0 - 0.06 : y0)), e0 = parts.includes("f") ? houseInset(K, "f", n0, p0, p1, y0, y1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = ldkUncover(all(o.fr ?? ".", p0 + (k === "log" ? 0.32 : 0), p1 - (k === "log" ? 0.32 : 0), door), o.clear), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, foot(e0, 0, "f", n0, p0, p1), y1, c, tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1));
    if (!o.bare) ldkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) ldkPane(K, F, -n0, h, o.trim); if (!o.bare && (k === "batten" || k === "lap" || k === "shingle") && tall) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && (fl === "party" || (fl === "gap" && (e ? K.w - q : q) < 0.15)), len = n1 - n0;
    const fr = !edge || o.blank?.includes(e ? "r" : "l") ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, foot(x - q, party ? (e ? K.w - q : q) : 0, e ? "r" : "l", x, n0, n1), y1, shade(c, 0.95), tile, 0, sbRound(len / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (!party && !o.bare) ldkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") ldkPane(K, S, at, h, o.trim); else kitFine(K, () => ldkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { const e = houseInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, foot(e, K.d - n1, "b", n1, p0, p1), y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (tall && !o.blank?.includes("b")) kitFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = K.big ? rows - 1 : 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; if (q < 1.5) continue; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
interface LdkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: LdkSkin; wins?: LdkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
export function ldkRoof(K: LdkKit, ax: "N" | "P", line: LdkLine, l0: number, l1: number, o: LdkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): LdkPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : ldkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : ldkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? ldkLo(K, x - e, y - 0.3) : ldkHi(K, x + e, y - 0.3)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && ((x2 - x) * k > 0 || (front && Math.abs(x2 - x) > 0.001 && Math.abs(x2 - x) < 0.06))) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; ldkQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...houseEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; ldkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); ldkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    ldkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    kitFine(K, () => { ldkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); ldkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) kitFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); ldkQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") kitFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; ldkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const n = sbRound(len / 0.75, 2, 7), e = 0.045 / len; for (let j = 1; j < n; j++) ldkQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.8)); }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], off = !front ? (k > 0 ? K.d - x : 0) : K.ends[k < 0 ? 0 : 1] === "street" ? (k < 0 ? x - K.a : K.z - x) : k < 0 ? x : K.w - x, w = (line[i][0] - x) * k > 0.004 ? line[i][1] : y, u = off > 0.004 && off < 0.2 ? ldkFoot(K, front ? (k < 0 ? "l" : "r") : "b", x, f, g, Math.min(w, y), o.end ?? K.wall, 0.12, off) : y; ldkQuad(K, P(x, f, u), P(x, g, u), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  // (An end wall stays under its roof: where the roof's edge had to move in, the wall follows it.)
  if (o.end === null) return; const end = o.end ?? K.wall;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), at0 = l + houseInset(K, k, l, line[0][0], line[m][0], yb, hi), at = q < 0 ? Math.max(at0, f + 0.036) : Math.min(at0, g - 0.036), col = shade(end, front && q < 0 ? 1 : 0.95);
    const off = !front ? (q < 0 ? at : K.w - at) : q > 0 ? K.d - at : 0, u = at === l && !(off > 0.004 && off < 0.14) ? (ldkLip(K, k, at, line[0][0], line[m][0], yb), yb) : ldkFoot(K, k, at, line[0][0], line[m][0], yb, end, 0.25, off); for (let i = 0; i < m; i++) { let [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if ((y0 < u) !== (y1 < u)) { const x = x0 + (x1 - x0) * (u - y0) / (y1 - y0); if (y0 < u) { x0 = x; y0 = u; } else { x1 = x; y1 = u; } } if (y0 - u > 0.01) ldkTri(K, P(x0, at, u), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - u > 0.01) ldkTri(K, P(x0, at, u), P(x1, at, u), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } if (top((a + z) / 2) < y) return [a, a]; return [Math.max(a + 0.03, K.ends[0] === "street" ? -9 : 0.055), Math.min(z - 0.03, K.ends[1] === "street" ? 99 : K.w - 0.055)]; };
      ldkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) ldkPane(K, K.F, -at, h, o.trim);
    }
  }
}
export type LdkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function ldkTaper(K: LdkKit, lo: LdkQuadR, y0: number, hi: LdkQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: LdkQuadR, y: number): LdkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: LdkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; houseTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: LdkPt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) ldkTri(K, A[i], A[j], B[j], h, col); if (wide) ldkTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) kitFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: LdkPt): LdkPt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: LdkPt, Q: LdkPt, u: number): LdkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); ldkQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): LdkPt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; ldkQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) ldkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) ldkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? LDK_AMBER : o.under, o.glow ? KIT_SHINE : undefined);
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back.
export function ldkBar(K: LdkKit, P: LdkPt, Q: LdkPt, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: LdkPt, i: number, j: number): LdkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as LdkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as LdkPt; if (th < 0.2 && h[1] > 1.2) continue; ldkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Upright posts, clear of the way to the door: one that would stand in it moves to its edge.
export function ldkPostsAt(K: LdkKit, ps: readonly number[], th: number, y0: number): number[] {
  const out: number[] = []; if (y0 < K.ky && !K.deep) ps = ps.length > 1 ? [ps[0], ps[ps.length - 1]] : []; for (const q of ps) { let p = Math.max(th / 2 + 0.03, Math.min(K.w - th / 2 - 0.03, q)); const g = th / 2 + 0.03, lo = Math.min(K.q0, K.pd - K.lane - 0.12) - g, hi = Math.max(K.q1, K.pd + K.lane + 0.12) + g; if (y0 < K.ky && p > lo && p < hi) p = p < K.pd ? lo : hi; if (p > th / 2 + 0.02 && p < K.w - th / 2 - 0.02 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export function ldkPost(K: LdkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  ldkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flr" : "f"); kitFine(K, () => { ldkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "b" : K.ends.includes("street") ? "blr" : "lr"); if (turned) ldkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "flr"); });
}
// Curved brackets either side of a post's head.
export function ldkKnees(K: LdkKit, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { kitFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) ldkTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// The front door, with its steps, path and a lamp beside it.
export function ldkDoor(K: LdkKit, wall = K.wall) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, K.dark, 0.25);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.trim, wall: shade(wall, 0.8), hood: true }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) ldkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); kitFine(K, () => { if (b.n0 - E.out > 0.4) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
  kitFine(K, () => { const t = K.q0 - 0.22, o = -K.N, y = K.sill + 1.7; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, o + 0.1, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); ldkBox(K, t - 0.12, t + 0.12, -o - 0.18, -o, y + 0.3, y + 0.38, 0x33302c, "fltru"); });
}

// ---- what the town is made of ---------------------------------------------------------------------------
// Field stones in a wall over t0..t1, a few lighter and darker than the rest, clear of the holes.
export function ldkRubble(K: LdkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, H: readonly LdkPane[] = [], most = 16) {
  const w = t1 - t0, h = y1 - y0; if (w < 0.6 || h < 0.5) return; const n = sbRound(w / Math.max(1.05, Math.sqrt(w * h / most)), 1), m = sbRound(h / Math.max(0.6, w * h / most / (w / n)), 1), q = w / n, v = h / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const r = (k: number) => hash2(K.b.model, i + 31 * j, 0x3f, k), a = t0 + q * (i + 0.08 + 0.25 * r(1)), z = a + q * (0.38 + 0.26 * r(2)), u = y0 + v * (j + 0.1 + 0.2 * r(3)), x = u + v * (0.38 + 0.25 * r(4)); if (!H.some((g) => g.a - 0.16 < z && g.z + 0.16 > a && g.u - 0.1 < x && g.v + 0.16 > u)) sbQ(F, a, z, o, u, x, shade(c, [0.8, 1.14, 0.88, 1.2][Math.floor(r(5) * 4)])); }
}
// A flat timber in a front plane from (p0, y0) to (p1, y1), `th` wide.
export function ldkStick(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n: number, th: number, c: number) { const l = Math.hypot(p1 - p0, y1 - y0) || 1, dx = -(y1 - y0) / l * th / 2, dy = (p1 - p0) / l * th / 2; ldkQuad(K, [p0 + dx, n, y0 + dy], [p1 + dx, n, y1 + dy], [p1 - dx, n, y1 - dy], [p0 - dx, n, y0 - dy], [0, -1, 0], c); }
// The points of a line [x, y] between x = p0 and x = p1, with its height at both.
export function ldkCut(line: LdkLine, p0: number, p1: number): [number, number][] {
  const at = (x: number) => { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, u] = line[i - 1], [z, v] = line[i]; return z - a < 1e-6 ? v : u + (v - u) * (x - a) / (z - a); } return line[line.length - 1][1]; };
  return [[p0, at(p0)], ...line.filter((q) => q[0] > p0 + 0.01 && q[0] < p1 - 0.01).map((q) => [q[0], q[1]] as [number, number]), [p1, at(p1)]];
}

// ---- the shop kit ----------------------------------------------------------------------------------------
export interface LdsKit extends LdkKit { f: number; y1: number; top: number; up: number; old: boolean; near: number; x: (t: number) => number }   // (f: storeys. y1: the ground floor's head. up: the first upper storey's floor, over the band. top: the walls' top. near: the last p clear of the entrance)
// A row's letters for a wall `w` m wide: `k` over and over, about `per` m to each letter.
export const ldsRow = (k: string, w: number, per: number) => { const n = sbRound(w / per, 1, 24); return Array.from({ length: n }, (_, i) => k[i % k.length]).join(""); };
// A long row of like windows, drawn as one strip of a facade tile between a sill and a head that run the whole way.
function ldsStrip(K: LdsKit, t0: number, t1: number, o: number, u: number, v: number, c: number, trim: number, k: LdkSkin | undefined, n: number) {
  const i = K.b.model % 2; sbTiled(K.F, t0, t1, o + 0.03, u + 0.42, v - u - 0.42, 1, k === "brick" ? [FACADE.BRICK, sbVar(FACADE.VICT_SASH, 1)][i] : [sbVar(FACADE.VICT_SASH, 2), FACADE.PUNCHED][i], c, n, K.cell); K.cell += n;
  kitFine(K, () => { ldkBox(K, t0, t1, -o - 0.1, -o, u + 0.66, u + 0.8, trim, "ft"); sbQ(K.F, t0, t1, o + 0.05, v - 0.36, v - 0.2, trim); });
}
// (span: the stretch of the front that its windows spread over, where something covers the rest)
interface LdsUpSpec { span?: readonly [number, number]; k?: LdkSkin; rows?: [string, number, number][]; sd?: string; trim?: number; parts?: string; bare?: boolean }
// A wall over the ground floor, a mass from y0 to y1 with rows of windows [letters, foot, head], and the same windows as `sd` round a corner.
export function ldsUp(K: LdsKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: LdsUpSpec = {}) {
  ldkMass(K, p0, p1, n0, n1, y0, y1, c, { k: o.k, fr: ".", sd: ".", trim: o.trim, parts: o.parts, bare: o.bare }); const parts = o.parts ?? "fblr", [s0, s1] = o.span ?? [p0, p1];
  for (const [fr, u, v] of o.rows ?? []) {
    if (parts.includes("f")) { if (K.many && fr.length > 5 && /^(w+|t+)$/.test(fr)) ldsStrip(K, s0 + 0.16, s1 - 0.16, -n0, u, v, c, o.trim ?? K.trim, o.k, sbRound(fr.length * 0.85, 1)); else for (const h of ldkPanes(K, fr, s0 + 0.05, s1 - 0.05, u, v, false)) ldkPane(K, K.F, -n0, h, o.trim); }
    for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l") && K.ends[e] === "street" && (e ? p1 > K.z - 0.3 : p0 < K.a + 0.3)) for (const h of ldkPanes(K, o.sd ?? ldsRow("w", n1 - n0, 3.1), n0, n1, u, v, false)) ldkPane(K, houseEnd(K, e), e ? p1 - K.w : -p0, h, o.trim);
  }
}
export type LdlP = readonly [p: number, n: number, y: number];
export interface LdlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; n1: number;   // (n1: where the back wall stands)
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number; f: number;                  // how far a deck may stand out over the slope, and the n of its edge
  wall: number; roof: number; log: number; stone: number; trim: number; paint: number; frame: number;   // (wall: railway paint or cedar. log: peeled logs)
}
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const LDL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and a bar across at the share `cross` of its height.
export function ldlGlass(K: LdlKit, A: LdlP, B: LdlP, C: LdlP, D: LdlP, n: number, h: SbP3, cross = 0, bar = K.frame) {
  const l = Math.hypot(...h), mix = (a: LdlP, b: LdlP, u: number): LdlP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], off = (q: LdlP, k: number): LdlP => [q[0] + h[0] / l * k, q[1] - h[1] / l * k, q[2] + h[2] / l * k], m = Math.min(3, Math.ceil(n / 2));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = LDL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1], a = mix(A, B, i / m), b = mix(A, B, (i + 1) / m), c = mix(D, C, (i + 1) / m), e = mix(D, C, i / m); K.s.aux.set(K.cell++ + gu, gv, gt);
    if (c[2] - b[2] > 0.05) hillLit(K, a, b, c, h, 0xffffff); if (e[2] - a[2] > 0.05) hillLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1); const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: LdlP, b: LdlP, c: LdlP, e: LdlP, o: number) => sbSlope(K.F, hillPt(off(a, o)), hillPt(off(b, o)), hillPt(off(c, o)), hillPt(off(e, o)), h, bar);
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = mix(A, B, u), e = mix(D, C, u); if (e[2] - a[2] > 0.3) q(a, mix(A, B, v), mix(D, C, v), e, 0.03); }
    if (cross) { const u = cross + 0.1 / Math.max(1, D[2] - A[2]); q(mix(A, D, cross), mix(B, C, cross), mix(B, C, u), mix(A, D, u), 0.05); }
  });
}
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from.
export function ldlSlab(K: LdlKit, q: readonly LdlP[], th: number, c: number, far = "02", near = "13", under = shade(c, 0.5)) {
  const F = K.F, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2, edge = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], shade(c, 0.76)); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); edge(far); kitFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], under); edge(near); });
}
export function ldlWin(K: LdlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, n = 2, trim = K.trim) {
  const F = hillSide(K, side, pos), w = t1 - t0; if (w < 0.3 || y1 - y0 < 0.3) return; if (w < 0.85) n = 1;
  const [gu, gv, gt] = LDL_PANES[1], u = K.cell++ + gu; sbQ(F, t0, t1, 0.055, y0, y1, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => {
    sbQ(F, t0 - 0.12, t1 + 0.12, 0.04, y0 - 0.12, y1 + 0.12, trim); for (let i = 1; i < n; i++) { const t = t0 + w * i / n; sbQ(F, t - 0.04, t + 0.04, 0.068, y0, y1, K.frame); }
    if (side === 0 && n < 4 && y1 - y0 > 1) { const m = y0 + (y1 - y0) * 0.6; sbQ(F, t0, t1, 0.08, m, m + 0.08, K.frame); }
  });
}

// ---- timber -------------------------------------------------------------------------------------------
// An upright post, and a rail or beam between any two points, `th` thick. Only a face to the front is seen from afar.
export const ldlPost = (K: LdlKit, p: number, n: number, y0: number, y1: number, th = 0.26, c = K.log, back = true) => hillSlim(K, p - th / 2, p + th / 2, n - th / 2, n + th / 2, y0, y1, c, "f", back ? "lrb" : "lr");
export function ldlBeam(K: LdlKit, A: LdlP, B: LdlP, th = 0.24, c = K.log, far = true, back = true) {
  const D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...D), flat = Math.hypot(D[0], D[2]), h = th / 2, u = flat > 0.05 * l ? [-D[2] / flat * h, 0, D[0] / flat * h] : [h, 0, 0], v = [(D[1] * u[2] - D[2] * u[1]) / l, (D[2] * u[0] - D[0] * u[2]) / l, (D[0] * u[1] - D[1] * u[0]) / l];
  const at = (q: LdlP, i: number, j: number): SbP3 => hillPt([q[0] + u[0] * i + v[0] * j, q[1] + u[1] * i + v[1] * j, q[2] + u[2] * i + v[2] * j]), t = v[1] > 0 ? -1 : 1;
  const face = (i0: number, j0: number, i1: number, j1: number, k: number) => { const x = [u[0] * (i0 + i1) + v[0] * (j0 + j1), u[1] * (i0 + i1) + v[1] * (j0 + j1), u[2] * (i0 + i1) + v[2] * (j0 + j1)]; sbSlope(K.F, at(A, i0, j0), at(A, i1, j1), at(B, i1, j1), at(B, i0, j0), [x[0], -x[1], x[2]], shade(c, k)); };
  if (far) face(-1, t, 1, t, 1); kitFine(K, () => { if (!far) face(-1, t, 1, t, 1); face(1, -1, 1, 1, 0.94); face(-1, -1, -1, 1, 0.82); if (back) face(-1, -t, 1, -t, 0.75); });
}
// A flat stick on a side from one point to another, `o` m out, and a pair of them crossed.
export function ldlStick(K: LdlKit, F: SbFace, a: number, y: number, b: number, z: number, th: number, o: number, c: number) { const l = Math.hypot(b - a, z - y) || 1, x = -(z - y) / l * th / 2, q = (b - a) / l * th / 2; sbSlope(F, [a + x, o, y + q], [b + x, o, z + q], [b - x, o, z - q], [a - x, o, y - q], [0, 1, 0], c); }
export function ldlCross(K: LdlKit, F: SbFace, a: number, b: number, y0: number, y1: number, th: number, o: number, c: number) { if (b - a < 0.5 || y1 - y0 < 0.3) return; ldlStick(K, F, a, y0, b, y1, th, o, c); ldlStick(K, F, a, y1, b, y0, th, o + 0.016, shade(c, 0.92)); }
// Boards or logs on a wall, drawn near by: "log" chinks between round logs, "lap" and "shake" shadow lines, "batten" upright strips.
export type LdlSkin = "log" | "lap" | "shake" | "batten" | "none";
export function ldlSkin(K: LdlKit, k: LdlSkin, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c: number) {
  if (k === "none") return; const F = hillSide(K, side, pos), L = t1 - t0;
  kitFine(K, () => {
    if (k === "batten") { const n = Math.max(2, Math.round(L / 1.3)); for (let i = 1; i < n; i++) { const t = t0 + L * i / n; sbQ(F, t - 0.05, t + 0.05, 0.02, y0, y1, shade(c, 0.82)); } return; }
    const step = k === "log" ? 0.56 : k === "lap" ? 0.72 : 0.85, h = k === "log" ? 0.09 : 0.055, n = Math.max(1, Math.round((y1 - y0) / step)); for (let i = 1; i < n; i++) { const y = y0 + (y1 - y0) * i / n; sbQ(F, t0, t1, 0.014, y - h, y, k === "log" ? lerpColor(shade(c, 0.6), 0xd8c8a0, 0.18) : shade(c, 0.78)); }
  });
}

// ---- stone --------------------------------------------------------------------------------------------
// Field stones of a few shades set in a wall, at most `most`.
export function ldlRubble(K: LdlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c = K.stone, most = 14) {
  const F = hillSide(K, side, pos), L = t1 - t0, H = y1 - y0; if (L < 0.5 || H < 0.4) return;
  const q = Math.min(0.9, Math.max(0.62, Math.sqrt(L * H / most / 1.7))), nx = Math.max(1, Math.floor(L / (q * 1.7))), ny = Math.max(1, Math.floor(H / q)), a = L / nx, b = H / ny, gap = Math.max(0.2, 1 - most / (nx * ny));
  kitFine(K, () => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const r = (g: number) => hash2(i + 40 * side, j, K.seed, g); if (nx * ny > 2 && r(1) < gap) continue; const x = t0 + a * (i + 0.06 + 0.2 * r(2)), y = y0 + b * (j + 0.08 + 0.2 * r(3)), u = a * (0.5 + 0.2 * r(4)), v = b * (0.5 + 0.2 * r(5)), s = b * 0.12 * (r(6) - 0.5); sbSlope(F, [x, 0.024, y], [x + u, 0.024, y + s], [x + u * (0.82 + 0.3 * r(8)), 0.024, y + v], [x + u * 0.25 * (r(9) - 0.3), 0.024, y + v - s], [0, 1, 0], shade(c, [0.8, 1.14, 0.9, 1.24][Math.floor(r(7) * 4)])); } });
}
