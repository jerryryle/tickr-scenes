// The kit the drawers of Cedar Junction share: a railway and timber town cut from the trees round it (streetloghouses.ts, streetlogshops.ts, streetlogtowers.ts).
//
// A building is a few **masses** (ldkMass: a box whose windows are written as a row of letters) under roofs that are **profiles** (ldkRoof: a line of points drawn out along
// the lot's depth or along the street), with **porches** and **galleries** on posts before them. The town's own pieces follow those: crossed log ends, brackets under an eave,
// trusses, glass that fills a gable, field-stone chimneys, signal lamps and railway carriages.
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (LdkKit.N), and the porch is what lies before it.
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the posts, and the windows' panes.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbVar, sbWall, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type LdkSkin = "batten" | "lap" | "iron" | "shingle" | "log" | "brick" | "stone" | "plain";
export type LdkPt = readonly [p: number, n: number, y: number];
export type LdkLine = readonly (readonly [x: number, y: number])[];
export interface LdkPane { a: number; z: number; u: number; v: number; k: string }
export interface LdkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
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
export const LDK_GLOW = -6, LDK_AMBER = 0xd89a50, LDK_PEEL = 0xb98a56, LDK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
export const ldkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

export function ldkStart(b: Building, s: Batch, rnd: Rand, wrap = false): LdkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12), flats = LDK_FLATS.has(b.type);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), pale = ldkLum(b.wall) > 0.55, N = open ? E!.n - b.n0 : 0, metal = b.mat === "metal";
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.036, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G, deep: open ? N > 0.8 : room > 0.75,
    ky, h1: ky + 0.24, fh: 2.85, ends, left, room, planes: [], big: flats, many: b.floors * w > 24, skin: metal ? "iron" : b.mat === "brick" ? "brick" : b.mat === "stone" ? "stone" : b.mat === "shingle" ? "shingle" : (["batten", "lap", "batten"] as const)[Mi(60, 3)], shakes: b.year < 1930 || M(61) < 0.5,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, pale ? 0.42 : 0.3), dark: lerpColor(b.wall, 0x4a3626, 0.72), post: ldkLum(b.wall) > 0.42 ? lerpColor(b.trim, 0x5a3f2a, 0.7) : LDK_PEEL, stone: [0x9a9488, 0xa89c84, 0x8a8a84][Mi(62, 3)], log: lerpColor(b.wall, 0x9a6a40, 0.62), iron: 0x8d9296, rust: 0xa05634 };
}
export const ldkFine = (K: LdkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const ldkTop = (K: LdkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const ldkEnd = (K: LdkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const ldkOut = (K: LdkKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const ldkLo = (K: LdkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02  : 0.05), ldkHi = (K: LdkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.05));
// A stretch of something before the wall line, 5 cm inside a neighbour's end or a gap's.
export const ldkClear = (K: LdkKit, p0: number, p1: number): [number, number] => [K.ends[0] === "street" ? p0 : Math.max(0.05, p0), K.ends[1] === "street" ? p1 : Math.min(K.w - 0.05, p1)];
export const ldkY = (K: LdkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor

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
export const ldkGlow = (K: LdkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) ldkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], LDK_AMBER, LDK_GLOW); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of ldkBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function ldkInset(K: LdkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// A level ledge at h from the wall face at `at` to e, over a..z, in the wall's colour and lit as the wall is, so that it shows no line across the wall. `k` is the wall's letter of ldkBox's `parts`.
export const ldkLedge = (K: LdkKit, k: string, at: number, e: number, a: number, z: number, h: number, c: number) => ldkFine(K, () => {
  const m = K.s.mark(), [p, q, r, s]: LdkPt[] = k === "b" ? [[a, at, h], [z, at, h], [z, e, h], [a, e, h]] : [[at, a, h], [e, a, h], [e, z, h], [at, z, h]]; ldkQuad(K, p, q, r, s, [0, 0, 1], shade(c, k === "b" ? 0.93 : 0.95));
  const O = sbPt(K.F, 0, 0), H = k === "b" ? sbPt(K.F, 0, -1) : sbPt(K.F, k === "l" ? -1 : 1, 0), N = K.s["nrm"]; for (let i = m * 3; i < K.s.mark() * 3; i += 3) { N[i] = H[0] - O[0]; N[i + 1] = 0; N[i + 2] = H[1] - O[1]; }
});
// The height a wall over y starts at, to stand behind the top of the one under it: `dip` lower. Where another drawn before it lies in its own plane it starts at y, and the wall under it goes on a little past the joint, to keep daylight out of it. A narrow ledge covers the `off` m by which it stands in, once for each side and height.
export function ldkFoot(K: LdkKit, k: string, at: number, a: number, z: number, y: number, c: number, dip = 0.12, off = 0) {
  if (off > 0.004 && off < 0.2 && !K.planes.some((q) => q.k === k + "+" && Math.abs(q.at - at) < 0.15 && Math.abs(q.u - y) < 0.01 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004)) { K.planes.push({ k: k + "+", at, a, z, u: y, v: y }); ldkLedge(K, k, at, k === "l" ? at - off : at + off, k === "b" ? a : Math.max(a, -0.02), z, y - 0.006, c); }
  const u = y - dip; if (K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, y) - Math.max(q.u, u) > 0.004)) {
    const F = K.F; if (k === "l" || k === "r") sbSeam(F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); else if (k === "b") sbSeam(F, a, -at, z, -at, 0, -1, y, 0.03); return y;
  }
  K.planes.push({ k, at, a, z, u, v: y }); return u;
}
// The seam at the foot of a wall that stands on the one under it in the same plane: the lower one goes on a little behind it, so that no daylight shows between two edges whose ends differ.
export const ldkLip = (K: LdkKit, k: string, at: number, a: number, z: number, y: number) => { if (y < 1.5) return; if (k === "f" || k === "b") sbSeam(K.F, a, -at, z, -at, 0, k === "f" ? 1 : -1, y, 0.03); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function ldkBox(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = ldkOut(K, y0, n0); p0 = ldkLo(K, p0, y0); p1 = ldkHi(K, p1, y0); if (n0 < -0.01) [p0, p1] = ldkClear(K, p0, p1); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; ldkTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + ldkInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
  // (A slab over a whole building that stops just short of a neighbour or of the back line reaches down behind the top of the wall under it, and leaves no slit there.)
  if (y0 > 2 && n1 - n0 > K.d * 0.6) ldkFine(K, () => {
    for (const [q, p, k, off] of [["l", p0, -1, p0], ["r", p1, 1, K.w - p1]] as const) if (parts.includes(q) && K.ends[k < 0 ? 0 : 1] !== "street" && off > 0.004 && off < 0.14) { const u = ldkFoot(K, q, p, n0, n1, y0, c, 0.12, off); if (u < y0) sbWall(F, p, -Math.max(n0, 0.06), p, -n1, k, 0, u, y0, shade(c, 0.95)); }
    if (parts.includes("b") && K.d - n1 > 0.004 && K.d - n1 < 0.12) { const u = ldkFoot(K, "b", n1, p0, p1, y0, c, 0.12, K.d - n1); if (u < y0) sbWall(F, p0, -n1, p1, -n1, 0, -1, u, y0, shade(c, 0.94)); }
  });
}
// What is left of t0..t1 without the holes that cross u..v.
export function ldkLess(t0: number, t1: number, H: readonly LdkPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function ldkClad(K: LdkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: LdkSkin, H: readonly LdkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "brick" || t1 - t0 < 0.5) return; if (k === "stone") { if (F === K.F) ldkFine(K, () => ldkRubble(K, F, t0, t1, y0, Math.min(y1, top(t0), top(t1)), o + 0.014, c, H)); return; } const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of ldkLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  ldkFine(K, () => {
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
  ldkFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (k === "a" ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); ldkFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, LDK_LIGHT, 0xffffff, K.cell++);
  if (k === "a") { const r = (z - a) / 2, on = (s: number, q: number, i: number): [number, number] => { const f = Math.PI * i / 4; return [m - Math.cos(f) * (r + q), v + Math.sin(f) * (r + q) * s]; }; for (const [q, out, col] of [[e, 0.03, c], [0, 0.045, 0x33404a]] as const) for (let i = 0; i < 4; i++) { const A = on(1, q, i), B = on(1, q, i + 1), P = [m, v] as const, w = (t: readonly [number, number]) => sbPt(F, t[0], o + out), [x0, z0] = w(P), [x1, z1] = w(A), [x2, z2] = w(B), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); K.s.tri(x0, v, z0, x1, A[1], z1, x2, B[1], z2, col, [H[0] - O[0], 0, H[1] - O[1]]); } }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) sbQ(F, p, q, o + 0.04, u, v, K.hue);
  if (plain) return; if (K.big && !big) { if (z - a > 1.2) ldkFine(K, () => sbQ(F, m - 0.07, m + 0.07, o + 0.06, u, v, c)); return; } ldkFine(K, () => {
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
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of ldkLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// (clear: stretches along the front, and from one height to another where they give it, that another part covers and that get no windows. blank: the letters of `parts` whose walls get none.)
export type LdkGap = readonly [p0: number, p1: number, y0?: number, y1?: number];
export interface LdkSpec { clear?: readonly LdkGap[]; blank?: string; k?: LdkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// The panes H without those that a gap covers. A wall of glass keeps what stands clear of it.
export const ldkUncover = (H: LdkPane[], gaps: readonly LdkGap[] = []): LdkPane[] => gaps.reduce((l, [p0, p1, y0 = 0, y1 = 99]) => l.flatMap((h) => (h.z < p0 - 0.1 || h.a > p1 + 0.1 || h.v < y0 || h.u > y1 ? [h] : h.k !== "g" && h.k !== "h" ? [] : ldkLess(h.a, h.z, [{ ...h, a: p0 - 0.2, z: p1 + 0.2 }], h.u, h.v).filter(([a, z]) => z - a > 0.7).map(([a, z]) => ({ ...h, a, z })))), H);
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function ldkMass(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: LdkSpec = {}) {
  n0 = ldkOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; ldkTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "brick" ? FACADE.VICT_PLAIN : k === "stone" ? sbVar(FACADE.VICT_PLAIN, 2) : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: LdkPane[] = []; for (let r = 0; r < rows; r++) H.push(...ldkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  // (A wall that stands a little in from the one under it starts lower, behind its top, and leaves no slit there.)
  // (A front that stands back over a balcony starts a little under the balcony's floor.)
  const foot = (e: number, off: number, k: string, at: number, a: number, z: number) => (e || (off > 0.004 && off < 0.09) ? ldkFoot(K, k, at, a, z, y0, c, 0.12, off < 0.09 ? off : 0) : (ldkLip(K, k, at, a, z, y0), k === "f" && at > 0.3 && y0 > 1.5 ? y0 - 0.06 : y0)), e0 = parts.includes("f") ? ldkInset(K, "f", n0, p0, p1, y0, y1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = ldkUncover(all(o.fr ?? ".", p0 + (k === "log" ? 0.32 : 0), p1 - (k === "log" ? 0.32 : 0), door), o.clear), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, foot(e0, 0, "f", n0, p0, p1), y1, c, tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1));
    if (!o.bare) ldkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) ldkPane(K, F, -n0, h, o.trim); if (!o.bare && (k === "batten" || k === "lap" || k === "shingle") && tall) ldkFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = ldkEnd(K, e), q = e ? p1 : p0, x = q + ldkInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && (fl === "party" || (fl === "gap" && (e ? K.w - q : q) < 0.15)), len = n1 - n0;
    const fr = !edge || o.blank?.includes(e ? "r" : "l") ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, foot(x - q, party ? (e ? K.w - q : q) : 0, e ? "r" : "l", x, n0, n1), y1, shade(c, 0.95), tile, 0, sbRound(len / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (!party && !o.bare) ldkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") ldkPane(K, S, at, h, o.trim); else ldkFine(K, () => ldkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { const e = ldkInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, foot(e, K.d - n1, "b", n1, p0, p1), y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (tall && !o.blank?.includes("b")) ldkFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = K.big ? rows - 1 : 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; if (q < 1.5) continue; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, LDK_LIGHT, 0xffffff, K.cell++); } }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface LdkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: LdkSkin; wins?: LdkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
export function ldkRoof(K: LdkKit, ax: "N" | "P", line: LdkLine, l0: number, l1: number, o: LdkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): LdkPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? ldkOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : ldkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : ldkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? ldkLo(K, x - e, y - 0.3) : ldkHi(K, x + e, y - 0.3)) : k < 0 ? ldkOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && ((x2 - x) * k > 0 || (front && Math.abs(x2 - x) > 0.001 && Math.abs(x2 - x) < 0.06))) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += ldkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += ldkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = ldkInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  ldkTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; ldkQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...ldkEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; ldkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); ldkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    ldkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    ldkFine(K, () => { ldkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); ldkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) ldkFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); ldkQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") ldkFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; ldkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const n = sbRound(len / 0.75, 2, 7), e = 0.045 / len; for (let j = 1; j < n; j++) ldkQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.8)); }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], off = !front ? (k > 0 ? K.d - x : 0) : K.ends[k < 0 ? 0 : 1] === "street" ? (k < 0 ? x - K.a : K.z - x) : k < 0 ? x : K.w - x, w = (line[i][0] - x) * k > 0.004 ? line[i][1] : y, u = off > 0.004 && off < 0.2 ? ldkFoot(K, front ? (k < 0 ? "l" : "r") : "b", x, f, g, Math.min(w, y), o.end ?? K.wall, 0.12, off) : y; ldkQuad(K, P(x, f, u), P(x, g, u), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  // (An end wall stays under its roof: where the roof's edge had to move in, the wall follows it.)
  if (o.end === null) return; const end = o.end ?? K.wall;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), at0 = l + ldkInset(K, k, l, line[0][0], line[m][0], yb, hi), at = q < 0 ? Math.max(at0, f + 0.036) : Math.min(at0, g - 0.036), col = shade(end, front && q < 0 ? 1 : 0.95);
    const off = !front ? (q < 0 ? at : K.w - at) : q > 0 ? K.d - at : 0, u = at === l && !(off > 0.004 && off < 0.14) ? (ldkLip(K, k, at, line[0][0], line[m][0], yb), yb) : ldkFoot(K, k, at, line[0][0], line[m][0], yb, end, 0.25, off); for (let i = 0; i < m; i++) { let [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if ((y0 < u) !== (y1 < u)) { const x = x0 + (x1 - x0) * (u - y0) / (y1 - y0); if (y0 < u) { x0 = x; y0 = u; } else { x1 = x; y1 = u; } } if (y0 - u > 0.01) ldkTri(K, P(x0, at, u), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - u > 0.01) ldkTri(K, P(x0, at, u), P(x1, at, u), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } if (top((a + z) / 2) < y) return [a, a]; return [Math.max(a + 0.03, K.ends[0] === "street" ? -9 : 0.055), Math.min(z - 0.03, K.ends[1] === "street" ? 99 : K.w - 0.055)]; };
      ldkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) ldkPane(K, K.F, -at, h, o.trim);
    }
  }
}
export const ldkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): LdkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const ldkGambrel = (a: number, z: number, y: number, rise: number): LdkLine => [[a, y], [a + (z - a) * 0.17, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.17, y + rise * 0.62], [z, y]];
export const ldkBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): LdkLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
// A pane in the middle of a gable.
export const ldkLoft = (m: number, w: number, u: number, v: number, k = "w"): LdkPane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
export type LdkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function ldkTaper(K: LdkKit, lo: LdkQuadR, y0: number, hi: LdkQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: LdkQuadR, y: number): LdkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: LdkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; ldkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: LdkPt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) ldkTri(K, A[i], A[j], B[j], h, col); if (wide) ldkTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) ldkFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: LdkPt): LdkPt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: LdkPt, Q: LdkPt, u: number): LdkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); ldkQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): LdkPt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; ldkQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) ldkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) ldkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? LDK_AMBER : o.under, o.glow ? LDK_GLOW : undefined);
}
export const ldkGrow = (R: LdkQuadR, e: number): LdkQuadR => [R[0] - e, R[1] + e, R[2] - e, R[3] + e];
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function ldkHip(K: LdkKit, R: LdkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): LdkQuadR {
  const lo: LdkQuadR = [ldkLo(K, R[0] - e, y), ldkHi(K, R[1] + e, y), ldkOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: LdkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  ldkTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); ldkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); ldkFine(K, () => ldkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu")); return hi;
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
  ldkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flr" : "f"); ldkFine(K, () => { ldkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "b" : K.ends.includes("street") ? "blr" : "lr"); if (turned) ldkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "flr"); });
}
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function ldkRail(K: LdkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; ldkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  ldkFine(K, () => { ldkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); ldkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); ldkQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.9 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function ldkRails(K: LdkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { if (y < K.ky && !K.deep) return; const way: LdkPane = { a: Math.min(K.q0, K.pd - K.lane - 0.12) - 0.03, z: Math.max(K.q1, K.pd + K.lane + 0.12) + 0.03, u: 0, v: K.ky, k: "" }; for (const [a, z] of ldkLess(p0, p1, [way], y + 0.1, y + 0.9)) ldkRail(K, a, z, n, y, c, x); }
// Curved brackets either side of a post's head.
export function ldkKnees(K: LdkKit, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { ldkFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) ldkTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function ldkDeck(K: LdkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: LdkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room); if (f < -0.01) [p0, p1] = ldkClear(K, p0, p1);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? ldkLess(p0, p1, [way], 0, 1) : []) ldkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) ldkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? ldkLess(p0, p1, [way], 0, 1) : []) { ldkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, a, z, 0, -f, y, c); }
  ldkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
export interface LdkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function ldkPorch(K: LdkKit, o: LdkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = ldkOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], [q0, q1] = no < -0.01 ? ldkClear(K, ldkLo(K, o.p0, y), ldkHi(K, o.p1, y)) : [ldkLo(K, o.p0, y), ldkHi(K, o.p1, y)], p0 = W[0] ? 0.08 : q0 + ldkInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + ldkInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    ldkQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); if (W[0]) ldkQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) ldkQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) ldkQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  ldkFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; ldkQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  const beam = c === K.post ? K.trim : c; ldkBox(K, p0, p1, no, nw, y, y + t, beam, `f${W[0] ? "" : "l"}${W[1] ? "" : "r"}`); if (o.lit !== false) ldkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { ldkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); ldkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = ldkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { ldkPost(K, p, at, foot, y, th, c, o.turned); ldkKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) ldkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) ldkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { ldkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) ldkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) ldkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function ldkGallery(K: LdkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = ldkOut(K, y - 0.2, no), [a, z] = f < -0.01 ? ldkClear(K, ldkLo(K, p0, y - 0.2), ldkHi(K, p1, y - 0.2)) : [ldkLo(K, p0, y - 0.2), ldkHi(K, p1, y - 0.2)], at = f + 0.07; ldkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); ldkFine(K, () => ldkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); sbFlat(K.F, a, z, -nw, -f, y + 0.02, lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) ldkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { ldkPost(K, p, at, y + 0.02, head, th, c); ldkKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = ldkPostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { ldkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); ldkKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  ldkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function ldkStair(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = true) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.36, 2, 12), dp = (p1 - p0) / n, dy = (y1 - y0) / n; for (const [q, h] of [[n0, -1], [n1, 1]]) ldkQuad(K, [p0, q, y0 - 0.12], [p1, q, y1 - 0.3], [p1, q, y1 + 0.02], [p0, q, y0 + 0.2], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); ldkQuad(K, [p0, n0, y0 - 0.12], [p1, n0, y1 - 0.3], [p1, n1, y1 - 0.3], [p0, n1, y0 - 0.12], [k, 0, -1], shade(c, 0.6));
  ldkQuad(K, [p0, n0 + 0.02, y0 + 0.05], [p1, n0 + 0.02, y1 - 0.12], [p1, n1 - 0.02, y1 - 0.12], [p0, n1 - 0.02, y0 + 0.05], [-k, 0, 1], shade(c, 0.8)); ldkFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); ldkQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.15)); } });
  if (rail) { ldkBar(K, [p0, n0 + 0.05, y0 + 1.05], [p1, n0 + 0.05, y1 + 0.93], 0.09, c); ldkFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; ldkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y, y + 1, c, "flr"); } }); }
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function ldkStack(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); ldkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); ldkBox(K, p0 - 0.1, p1 + 0.1, ldkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  ldkFine(K, () => { ldkBox(K, p0 - 0.1, p1 + 0.1, ldkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "blr"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.big ? 1 : 3); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.13, 0.46, 0x8a4a34, 5); } });
}
export function ldkPipe(K: LdkKit, p: number, n: number, y0: number, y1: number, r = 0.12) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, 0x5a5650, 5); ldkFine(K, () => K.s.cone(x, y1 + 0.16, z, r * 2.3, 0.22, 0x6a5a4c, 5)); ldkTop(K, y1); }
// The windows of a turret with its head at `y1`, where the edge of the roof it stands in meets it at `top`. Each one keeps clear of that edge: it ends 0.6 m under it, or is left out where that makes it too low.
// A turret tall enough gets one window over the edge.
function ldkTurretWins(wins: readonly (readonly [number, number])[], top: number, y1: number): (readonly [number, number])[] {
  const over = wins.filter((q) => q[0] >= top + 0.5); if (!over.length && y1 - top > 1.7) over.push([top + 0.55, Math.min(y1 - 0.35, top + 2)]);
  return [...wins.filter((q) => q[0] < top + 0.5).map((q) => [q[0], Math.min(q[1], top - 0.6)] as const).filter((q) => q[1] - q[0] > 0.8), ...over];
}
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house. `wall` is the plane and the top of the wall it stands in: a window there keeps to the part of its side before that plane.
export function ldkDrum(K: LdkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; hoops?: number; trim?: number; half?: boolean | number; every?: boolean; wall?: readonly [n: number, top: number] } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): LdkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }, wins = o.wall ? ldkTurretWins(o.wins ?? [], o.wall[1], y1) : o.wins ?? []; ldkTop(K, y1);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: LdkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half === true && face < -0.3) continue; const e = typeof o.half === "number" && face < -0.3 ? (o.half - y0) / (y1 - y0) : 0, A = at(i - 1, 0, e), B = at(i, 0, e), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); ldkQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) ldkFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): LdkPt => { const v = at(s, q, t); return v; }; ldkQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v] of wins) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), dn = (B[1] - A[1]) / L, cut = o.wall && u < o.wall[1] && Math.abs(dn) > 0.1 ? (o.wall[0] - 0.05 - A[1]) / dn : dn > 0 ? L : 0, t0 = dn < 0 ? Math.max(0, cut) : 0, t1 = dn > 0 ? Math.min(L, cut) : L, m = (t0 + t1) / 2; if (t1 - t0 > 2 * w + 0.24) ldkPane(K, G, 0, { a: m - w, z: m + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// Its roof: a cone with a dark underside and a spike.
export function ldkCone(K: LdkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = [[r, 0], [0, h]], at = (i: number, k: number): LdkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; ldkTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: LdkPt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { ldkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) ldkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) ldkFine(K, () => ldkTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// A round tank of staves on a stage of posts: its floor at y.
export function ldkTank(K: LdkKit, p: number, n: number, r: number, y: number, h: number, c: number, roof = K.roof) { ldkDrum(K, p, n, r, y, y + h, c, { hoops: 3, r1: r * 0.94 }); ldkCone(K, p, n, r * 1.12, y + h, r * 0.8, roof, { spike: 0.4 }); const u = r * 1.02; ldkBox(K, p - u, p + u, n - u, n + u, y - 0.22, y, K.dark, "fblrtu"); }
// Four legs from the square `lo` at y0 to `hi` at y1, with crossed braces on the front and the two ends.
export function ldkLegs(K: LdkKit, lo: LdkQuadR, y0: number, hi: LdkQuadR, y1: number, th: number, c: number, tiers = 1) {
  const V = (i: number, u: number): LdkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }, X = (i: number, j: number, u: number, v: number, e: number) => { const s = (q: LdkPt): LdkPt => (i + j === 1 ? [q[0], q[1] + e, q[2]] : [q[0] + e, q[1], q[2]]); ldkBar(K, s(V(i, u)), s(V(j, v)), th * 0.5, shade(c, 0.9)); };
  for (let i = 0; i < 4; i++) ldkBar(K, V(i, 0), V(i, 1), th, c); for (let t = 0; t < tiers; t++) { const u = t / tiers + 0.03, v = (t + 1) / tiers - 0.04; if (th > 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } ldkFine(K, () => { if (th <= 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } X(0, 3, u, v, 0); X(1, 2, u, v, 0); X(3, 0, u, v, 0.06); X(2, 1, u, v, 0.06); }); if (t) X(0, 1, t / tiers, t / tiers, -0.04); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1.
export function ldkDormer(K: LdkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; ldkBox(K, a, z, n, n1, y, y + h, c, o.back ? "fblr" : "flr"); ldkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) ldkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, lines: "none" }); else ldkRoof(K, "N", ldkGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", back: o.back ?? false, lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function ldkBay(K: LdkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = ldkOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = ldkInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) ldkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; ldkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) ldkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { ldkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); ldkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: LdkPt[] = [[a - e, n, y1], [a + k - e * 0.5, ldkOut(K, y1, N - e), y1], [z - k + e * 0.5, ldkOut(K, y1, N - e), y1], [z + e, n, y1]], T: LdkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; ldkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); ldkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); ldkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); ldkFine(K, () => ldkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
export function ldkCrest(K: LdkKit, P: LdkPt, Q: LdkPt, h = 0.5) { ldkFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): LdkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) ldkTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], 0x33302c); } }); }
// A boxed conveyor gallery that climbs from (p0, y0) to (p1, y1), `h` tall, between n0 and n1, with a strip of small windows.
export function ldkConveyor(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, h: number, c: number, roof: number) {
  for (const [q, k] of [[n0, -1], [n1, 1]]) ldkQuad(K, [p0, q, y0], [p1, q, y1], [p1, q, y1 + h], [p0, q, y0 + h], [0, k, 0], k < 0 ? c : shade(c, 0.92)); const s = Math.sign(p1 - p0); ldkQuad(K, [p0, n0, y0], [p1, n0, y1], [p1, n1, y1], [p0, n1, y0], [s, 0, -1], shade(c, 0.55)); ldkQuad(K, [p0, n0 - 0.12, y0 + h], [p1, n0 - 0.12, y1 + h], [p1, n1 + 0.12, y1 + h], [p0, n1 + 0.12, y0 + h], [-s, 0, 1], roof); ldkQuad(K, [p0, n0 - 0.12, y0 + h - 0.14], [p1, n0 - 0.12, y1 + h - 0.14], [p1, n0 - 0.12, y1 + h], [p0, n0 - 0.12, y0 + h], [0, -1, 0], shade(roof, 0.8)); for (const [p, y, k] of [[p0, y0, -s], [p1, y1, s]]) ldkQuad(K, [p, n0, y], [p, n1, y], [p, n1, y + h], [p, n0, y + h], [k, 0, 0], shade(c, 0.85)); ldkTop(K, Math.max(y0, y1) + h);
  const m = sbRound(Math.abs(p1 - p0) / 1.3, 1, 9), at = (u: number) => y0 + (y1 - y0) * u; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, p = p0 + (p1 - p0) * u, w = Math.min(0.36, Math.abs(p1 - p0) / m * 0.32); sbPic(K.F, p - w, p + w, -n0 + 0.02, at(u) + h * 0.34, at(u) + h * 0.72, LDK_LIGHT, 0xffffff, K.cell++); }
}
// The front door, with its steps, path and a lamp beside it.
export function ldkDoor(K: LdkKit, wall = K.wall) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, K.dark, 0.25);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.trim, wall: shade(wall, 0.8), hood: true }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) ldkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); ldkFine(K, () => { if (b.n0 - E.out > 0.4) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
  ldkFine(K, () => { const t = K.q0 - 0.22, o = -K.N, y = K.sill + 1.7; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, o + 0.1, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); ldkBox(K, t - 0.12, t + 0.12, -o - 0.18, -o, y + 0.3, y + 0.38, 0x33302c, "fltru"); });
}
// Galleries over one another before the wall at nw, out to `no`: a deck and posts on the ground floor, and a gallery to each storey above, the last one's posts up to `top`.
export function ldkTiers(K: LdkKit, p0: number, p1: number, nw: number, no: number, f: number, top: number, o: { posts?: number; x?: boolean; turned?: boolean; rail?: boolean; c?: number; th?: number } = {}) {
  const th = o.th ?? 0.18, c = o.c ?? K.post, foot = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G, at = Math.max(no + 0.08, K.open ? 0.03 : -K.room); ldkDeck(K, p0 + 0.02, p1 - 0.02, no, nw); if (o.rail !== false) ldkRails(K, p0 + 0.2, p1 - 0.2, at + 0.06, foot + 0.02, c, o.x);
  for (let i = 1; i < f; i++) ldkGallery(K, p0, p1, nw, no, ldkY(K, i), i === f - 1 ? top : ldkY(K, i + 1) - 0.2, { ...o, th, c, under: i === 1 ? foot : undefined });
  if (f < 2) { const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9); for (const p of ldkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.05 + (p1 - p0 - th - 0.1) * i / m), th, foot)) { ldkPost(K, p, at, foot, top, th, c, o.turned); ldkKnees(K, p, at + th * 0.4, top, 0.6, c, p0, p1); } }
}
// A moulding round a many-sided tower.
export const ldkRing = (K: LdkKit, p: number, n: number, r: number, y: number, c = K.trim, h = 0.22) => ldkFine(K, () => ldkDrum(K, p, n, r + 0.07, y - h / 2, y + h / 2, c, { half: true }));


// ---- what the town is made of ---------------------------------------------------------------------------
// Field stones in a wall over t0..t1, a few lighter and darker than the rest, clear of the holes.
export function ldkRubble(K: LdkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, H: readonly LdkPane[] = [], most = 16) {
  const w = t1 - t0, h = y1 - y0; if (w < 0.6 || h < 0.5) return; const n = sbRound(w / Math.max(1.05, Math.sqrt(w * h / most)), 1), m = sbRound(h / Math.max(0.6, w * h / most / (w / n)), 1), q = w / n, v = h / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const r = (k: number) => hash2(K.b.model, i + 31 * j, 0x3f, k), a = t0 + q * (i + 0.08 + 0.25 * r(1)), z = a + q * (0.38 + 0.26 * r(2)), u = y0 + v * (j + 0.1 + 0.2 * r(3)), x = u + v * (0.38 + 0.25 * r(4)); if (!H.some((g) => g.a - 0.16 < z && g.z + 0.16 > a && g.u - 0.1 < x && g.v + 0.16 > u)) sbQ(F, a, z, o, u, x, shade(c, [0.8, 1.14, 0.88, 1.2][Math.floor(r(5) * 4)])); }
}
// The crossed ends of the logs at a corner of a wall whose face is at n, which stand out of the front past the corner at p: `k` is -1 at the end where p is least and 1 at the other. One post of end grain is seen from afar.
export function ldkLogEnds(K: LdkKit, p: number, n: number, y0: number, y1: number, k: 1 | -1, out = 0.3) {
  const [a, z] = k < 0 ? [p, p + 0.3] : [p - 0.3, p], f = Math.max(n - out, -K.room), H = 0.44, m = sbRound((y1 - y0) / H, 2, 14), h = (y1 - y0) / m, c = lerpColor(K.log, 0xe0b880, 0.35); if (n - f < 0.05 || (y0 < K.ky && z > Math.min(K.q0, K.pd - K.lane - 0.14) && a < Math.max(K.q1, K.pd + K.lane + 0.14))) return;
  sbQ(K.F, Math.max(0.02, a) + 0.02, Math.min(K.w - 0.02, z) - 0.02, -n + 0.022, y0, y1, shade(c, 0.72)); ldkFine(K, () => { for (let i = 0; i < m; i++) { const u = y0 + h * i + 0.05; ldkBox(K, a, z, f, n, u, u + h * 0.72, i % 2 ? c : shade(c, 0.88), K.big || K.many ? "f" : i % 2 ? "ft" : k < 0 ? "fr" : "fl"); } });
}
// Both corners of a log wall.
export const ldkLogs = (K: LdkKit, p0: number, p1: number, n: number, y0: number, y1: number, out = 0.3) => { ldkLogEnds(K, p0 + 0.05, n, y0, y1, -1, out); ldkLogEnds(K, p1 - 0.05, n, y0, y1, 1, out); };
// Big sawn brackets that carry an eave at y, `out` deep and `h` tall, from the wall at n. They go from afar unless `far`.
export function ldkBrackets(K: LdkKit, p0: number, p1: number, n: number, y: number, out: number, h: number, c: number, count = sbRound((p1 - p0) / 2.2, 2, 12), far = false) {
  const draw = () => { for (let i = 0; i < count; i++) { const p = p0 + 0.2 + (p1 - p0 - 0.4) * i / Math.max(1, count - 1), f = ldkOut(K, y - h, n - out), t = 0.075; if (y - h < K.ky && p > K.q0 - 0.1 && p < K.q1 + 0.1) continue;
    for (const k of [-1, 1]) ldkTri(K, [p + k * t, n, y - h], [p + k * t, n, y], [p + k * t, f, y], [k, 0, 0], c); ldkQuad(K, [p - t, n, y - h], [p + t, n, y - h], [p + t, f, y], [p - t, f, y], [0, -1, -0.8], shade(c, 1.12)); } };
  if (far) draw(); else ldkFine(K, draw);
}
// A flat timber in a front plane from (p0, y0) to (p1, y1), `th` wide.
export function ldkStick(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n: number, th: number, c: number) { const l = Math.hypot(p1 - p0, y1 - y0) || 1, dx = -(y1 - y0) / l * th / 2, dy = (p1 - p0) / l * th / 2; ldkQuad(K, [p0 + dx, n, y0 + dy], [p1 + dx, n, y1 + dy], [p1 - dx, n, y1 - dy], [p0 - dx, n, y0 - dy], [0, -1, 0], c); }
// A truss in the front plane n under a gable from (a, y) up `rise` to its ridge at `at` of the span: a king post with struts, a queen post pair, crossed scissors, a sunburst of sticks, or an arch between hammer beams. Its tie stands over the line a..z. It has a back only where it is `free`.
export type LdkTrussKind = "king" | "queen" | "scissor" | "sun" | "arch";
export function ldkTruss(K: LdkKit, a: number, z: number, y: number, rise: number, n: number, kind: LdkTrussKind, c: number, o: { at?: number; th?: number; tie?: boolean; free?: boolean } = {}) {
  const w = z - a, th = o.th ?? 0.2, m = a + w * (o.at ?? 0.5), top = y + rise, on = (t: number) => (t < m ? y + rise * (t - a) / (m - a) : y + rise * (z - t) / (z - m)) - th * 0.6; n = ldkOut(K, y, n);
  const stick = (p0: number, y0: number, p1: number, y1: number, e = 0, k = 1) => { ldkStick(K, p0, y0, p1, y1, n - e, th * k, c); if (o.free) ldkFine(K, () => { const l = Math.hypot(p1 - p0, y1 - y0) || 1, dx = -(y1 - y0) / l * th * k / 2, dy = (p1 - p0) / l * th * k / 2; ldkQuad(K, [p0 + dx, n - e + 0.012, y0 + dy], [p1 + dx, n - e + 0.012, y1 + dy], [p1 - dx, n - e + 0.012, y1 - dy], [p0 - dx, n - e + 0.012, y0 - dy], [0, 1, 0], shade(c, 0.8)); }); };
  if (o.tie !== false) stick(a + th * 0.3, y + th * 0.4, z - th * 0.3, y + th * 0.4, 0.03);
  if (kind === "king") { stick(m, y + th, m, top - th, 0.06); for (const k of [-1, 1]) { const t = m + k * (k < 0 ? m - a : z - m) * 0.5; stick(m, y + th * 1.2, t, on(t), 0.045, 0.8); } }
  else if (kind === "queen") { const u = y + rise * 0.55; for (const k of [-1, 1]) { const q = m + k * (k < 0 ? m - a : z - m) * 0.42; stick(q, y + th, q, on(q), 0.06); stick(q + k * w * 0.02, y + th, m + k * (k < 0 ? m - a : z - m) * 0.72, on(m + k * (k < 0 ? m - a : z - m) * 0.72), 0.045, 0.7); } stick(m - (m - a) * 0.42, u, m + (z - m) * 0.42, u, 0.075, 0.9); }
  else if (kind === "scissor") { stick(a + (m - a) * 0.12, y + th * 0.5, m + (z - m) * 0.5, on(m + (z - m) * 0.5), 0.045); stick(z - (z - m) * 0.12, y + th * 0.5, m - (m - a) * 0.5, on(m - (m - a) * 0.5), 0.075); }
  else if (kind === "sun") for (const f of [0.12, 0.31, 0.5, 0.69, 0.88]) { const t = a + w * f; stick(m, y + th, t, on(t), 0.045 + 0.012 * Math.round(f * 5), 0.55); }
  else { const P = Array.from({ length: 7 }, (_, i) => { const f = Math.PI * i / 6; return [m - Math.cos(f) * w * 0.36, y - 0.1 + Math.sin(f) * rise * 0.62] as const; }); for (let i = 0; i < 6; i++) stick(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 0.045 + (i % 2) * 0.014); stick(m, y + rise * 0.56, m, top - th, 0.075, 0.8); }
}
// The points of a line [x, y] between x = p0 and x = p1, with its height at both.
export function ldkCut(line: LdkLine, p0: number, p1: number): [number, number][] {
  const at = (x: number) => { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, u] = line[i - 1], [z, v] = line[i]; return z - a < 1e-6 ? v : u + (v - u) * (x - a) / (z - a); } return line[line.length - 1][1]; };
  return [[p0, at(p0)], ...line.filter((q) => q[0] > p0 + 0.01 && q[0] < p1 - 0.01).map((q) => [q[0], q[1]] as [number, number]), [p1, at(p1)]];
}
// Glass on a face (the front's when left out) from y0 up to `gap` under the line, over p0..p1, lit in rooms after dark: panes `every` m wide between bars, and a bar across at each height in `cross`.
export function ldkGlaze(K: LdkKit, line: LdkLine, p0: number, p1: number, n: number, y0: number, o: { gap?: number; every?: number; cross?: number[]; c?: number; F?: SbFace } = {}) {
  const F = o.F ?? K.F, gap = o.gap ?? 0.25, c = o.c ?? K.dark, top = ldkCut(line, p0, p1).map(([x, y]) => [x, y - gap] as [number, number]), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h: [number, number, number] = [H[0] - O[0], 0, H[1] - O[1]], e = -n + 0.03, s = K.s, L = p1 - p0; if (L < 0.4) return;
  const tri = (a: readonly [number, number], b: readonly [number, number], d: readonly [number, number]) => { const P = [a, b, d].map((q) => [sbPt(F, q[0], e), q[1]] as const); s.tri(P[0][0][0], P[0][1], P[0][0][1], P[1][0][0], P[1][1], P[1][0][1], P[2][0][0], P[2][1], P[2][0][1], 0xffffff, h, true); };
  const rooms = sbRound(L / 3.6, 1, 6), lit = (k: number) => s.aux.set(K.cell + k + 0.445, 0.63, FACADE.VICT_SASH);
  for (let r = 0; r < rooms; r++) { lit(r); const Q = ldkCut(top, p0 + L * r / rooms, p0 + L * (r + 1) / rooms); for (let i = 1; i < Q.length; i++) { const [a, u] = Q[i - 1], [z, v] = Q[i]; if (u > y0 + 0.02) tri([a, y0], [a, u], [z, Math.max(y0, v)]); if (v > y0 + 0.02) tri([a, y0], [z, y0], [z, v]); } }
  s.aux.set(0, 0, -1); K.cell += rooms;
  ldkFine(K, () => { const m = sbRound(L / (o.every ?? 1.4), 1, 14); for (let i = 0; i <= m; i++) { const x = p0 + L * i / m, a = Math.max(p0, x - 0.055), z = Math.min(p1, x + 0.055), v = Math.min(ldkCut(top, a, z)[0][1], ldkCut(top, a, z).at(-1)![1]); if (v - y0 > 0.3) sbQ(F, a, z, e + 0.035, y0, v, c); } for (const y of o.cross ?? []) { const inside = Array.from({ length: 25 }, (_, i) => p0 + L * i / 24).filter((x) => ldkCut(top, x, p1)[0][1] > y + 0.12); if (inside.length > 2) sbQ(F, inside[0], inside.at(-1)!, e + 0.02, y, y + 0.1, c); } });
}
// A railway signal lamp: a black hood over a red, green or amber eye, on the front at n.
export const LDK_SIGNALS = [0xd83a2a, 0x35b06a, 0xf0a030];
export function ldkSignal(K: LdkKit, p: number, n: number, y: number, k: number, r = 0.14) { ldkBox(K, p - r - 0.05, p + r + 0.05, n - 0.2, n, y - r - 0.1, y + r + 0.12, 0x26282a, "flrt"); const o = -ldkOut(K, y - r - 0.1, n - 0.2) + 0.015; sbQ(K.F, p - r, p + r, o, y - r, y + r, LDK_SIGNALS[k % 3], LDK_GLOW); }
// Crossed braces in a frame at n over a..z and y0..y1.
export function ldkCross(K: LdkKit, a: number, z: number, n: number, y0: number, y1: number, th: number, c: number) { if (z - a < 0.4) return; ldkStick(K, a, y0, z, y1, n, th, c); ldkStick(K, a, y1, z, y0, n - 0.02, th, c); }
// A wheel of a railway carriage, facing the front.
export function ldkWheel(K: LdkKit, p: number, n: number, y: number, r: number, c = 0x2c2a28) { const P = Array.from({ length: 8 }, (_, i): LdkPt => [p + Math.cos(i * Math.PI / 4 + 0.39) * r, n, y + Math.sin(i * Math.PI / 4 + 0.39) * r]); for (let i = 1; i < 7; i++) ldkTri(K, P[0], P[i], P[i + 1], [0, -1, 0], c); ldkFine(K, () => sbQ(K.F, p - r * 0.32, p + r * 0.32, -n + 0.014, y - r * 0.32, y + r * 0.32, 0x8a4a34)); }
// A railway carriage along the street from p0 to p1 and n0 to n1, its floor at y: painted below and above a strip of `win` m wide windows, under a round roof with a clerestory (`deck`) or a caboose's cupola (`cupola`, its middle as a share of the length). `wheels` hangs its trucks under it.
export interface LdkCarSpec { blank?: string; c: number; band?: number; roof?: number; h?: number; deck?: boolean; cupola?: number; wheels?: boolean; win?: number; door?: number; steps?: boolean }
export function ldkCar(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y: number, o: LdkCarSpec) {
  const h = o.h ?? 2.5, L = p1 - p0, D = n1 - n0, c = o.c, band = o.band ?? shade(c, 0.8), roof = o.roof ?? 0x4a4640, top = y + h, F = K.F, u = y + h * 0.42, v = y + h * 0.78;
  ldkMass(K, p0, p1, n0, n1, y, top, c, { k: "plain", bare: true, fr: ".", sd: "w", blank: o.blank }); const holes: LdkPane[] = n0 <= K.N + 0.2 && y < 2 ? [{ a: K.q0 - 0.02, z: K.q1 + 0.02, u: 0, v: 9, k: "" }] : [];
  for (const [a, z] of ldkLess(p0 + 0.1, p1 - 0.1, holes, y, top)) { sbQ(F, a, z, -n0 + 0.02, y + 0.12, u - 0.18, band); const m = sbRound((z - a) / (o.win ?? 1.15), 1, 14), q = (z - a) / m; for (let i = 0; i < m; i++) { const x = a + q * i; sbPic(F, x + q * 0.14, x + q * 0.86, -n0 + 0.03, u, v, LDK_LIGHT, 0xffffff, K.cell++); } ldkFine(K, () => { sbQ(F, a, z, -n0 + 0.02, u - 0.1, v + 0.12, shade(c, 1.18)); }); }
  ldkFine(K, () => { for (const [a, z] of ldkLess(p0, p1, holes, y, top)) { ldkBox(K, a, z, n0 - 0.05, n0, Math.max(SB_G, y - 0.1), y + 0.1, 0x33302c, "ftu"); sbQ(F, a + 0.05, z - 0.05, -n0 + 0.024, v + 0.2, v + 0.3, lerpColor(band, 0xf0d890, 0.6)); } });
  if (o.deck) { ldkRoof(K, "P", [[n0, top], [n0 + D * 0.24, top + 0.5], [n1 - D * 0.24, top + 0.5], [n1, top]], p0, p1, { fo: 0.25, bo: 0.25, e0: 0.16, e1: 0.16, th: 0.1, c: roof, end: c, lines: "none", edge: shade(roof, 0.8) }); const a = p0 + 0.35, z = p1 - 0.35, f = n0 + D * 0.27, g = n1 - D * 0.27, t = top + 0.6; ldkBox(K, a, z, f, g, t, t + 0.5, band, "fblr"); const m = sbRound(L / 1.6, 2, 12), q = (z - a) / m; for (let i = 0; i < m; i++) sbPic(F, a + q * (i + 0.15), a + q * (i + 0.85), -f + 0.014, t + 0.12, t + 0.42, LDK_LIGHT, 0xffffff, K.cell++); ldkRoof(K, "P", [[f, t + 0.5], [(f + g) / 2, t + 0.68], [g, t + 0.5]], a, z, { fo: 0.2, bo: 0.2, e0: 0.15, e1: 0.15, th: 0.08, c: shade(roof, 1.12), end: null, lines: "none", edge: shade(roof, 0.8) }); }
  else ldkRoof(K, "P", [[n0, top], [n0 + D * 0.25, top + 0.36], [n1 - D * 0.25, top + 0.36], [n1, top]], p0, p1, { fo: 0.3, bo: 0.3, e0: 0.18, e1: 0.18, th: 0.1, c: roof, end: c, lines: "none", edge: shade(roof, 0.8) });
  if (o.cupola !== undefined) { const m = p0 + L * o.cupola, a = Math.max(p0 + 0.2, m - 1.15), z = Math.min(p1 - 0.2, m + 1.15), f = n0 + 0.12, t = top + 1.42; ldkBox(K, a, z, f, n1 - 0.12, top + 0.05, t, c, "fblr"); for (const [x0, x1] of [[a + 0.16, (a + z) / 2 - 0.08], [(a + z) / 2 + 0.08, z - 0.16]]) sbPic(F, x0, x1, -f + 0.02, t - 0.72, t - 0.18, LDK_LIGHT, 0xffffff, K.cell++); ldkRoof(K, "P", [[f, t], [(f + n1 - 0.12) / 2, t + 0.22], [n1 - 0.12, t]], a, z, { fo: 0.22, bo: 0.22, e0: 0.2, e1: 0.2, th: 0.1, c: roof, end: null, lines: "none", edge: shade(roof, 0.8) }); }
  if (o.wheels && y > SB_G + 0.5) { const r = Math.min(0.42, (y - SB_G) * 0.46), f = n0 + 0.14; ldkBox(K, p0 + 0.3, p1 - 0.3, n0 + 0.3, n1 - 0.3, y - 0.26, y, 0x2c2a28, "fblr"); for (const m of [p0 + L * 0.2, p1 - L * 0.2]) { for (const k of [-1, 1]) ldkWheel(K, m + k * r * 1.25, f, SB_G + 0.14 + r, r); ldkFine(K, () => ldkBox(K, m - r * 1.9, m + r * 1.9, f - 0.05, f + 0.1, SB_G + 0.06 + r, SB_G + 0.24 + r, 0x4a4440, "ftu")); } }
}
// A field-stone chimney whose shoulders draw in: `w` m wide at its foot and 0.62 of that over y1, up to y2. Over n0..n1.
export function ldkChimney(K: LdkKit, p: number, w: number, n0: number, n1: number, y0: number, y1: number, y2: number, c = K.stone) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = w / 2 + 0.12; if (p > K.q0 - g && p < K.q1 + g) p = K.q0 - g; } p = Math.max(w / 2 + 0.06, Math.min(K.w - w / 2 - 0.06, p)); const v = w * 0.31, m = Math.min(w * 0.4, y1 - y0 - 0.1), k = (n1 - n0) * 0.14;
  ldkBox(K, p - w / 2, p + w / 2, n0, n1, y0, y1 - m, c, "fblr"); ldkTaper(K, [p - w / 2, p + w / 2, n0, n1], y1 - m, [p - v, p + v, n0 + k, n1 - k], y1, shade(c, 1.05)); ldkBox(K, p - v, p + v, n0 + k, n1 - k, y1, y2, c, "fblr"); ldkBox(K, p - v - 0.12, p + v + 0.12, n0 + k - 0.12, n1 - k + 0.12, y2, y2 + 0.2, shade(c, 0.82), "flrtb");
  ldkFine(K, () => { ldkRubble(K, K.F, p - w / 2 + 0.06, p + w / 2 - 0.06, y0 + 0.05, y1 - m - 0.05, -n0 + 0.014, c, [], K.big ? 5 : 8); ldkRubble(K, K.F, p - v + 0.04, p + v - 0.04, y1 + 0.05, y2 - 0.05, -n0 - k + 0.014, c, [], K.big ? 3 : 5); });
}
