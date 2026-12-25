// The kit that Elm Grove's buildings are put together with (streetcollegehouses.ts, streetcollegeshops.ts, streetcollegetowers.ts): a college town of
// brick with pale stone, under slate.
//
// A building is a few **masses** (chkMass: a box whose windows are written as a row of letters) under roofs that are **profiles** (chkRoof: a line of points drawn out along the
// lot's depth or along the street, which makes a gable, a gambrel, a saw roof, a butterfly or a folded plate alike). The college's own pieces stand on them: gables with raised stone
// copings (chkCoped), buttresses, pinnacles, columns, turrets, cupolas with a lamp in them, domes and chimneys. A shop's ground floor is chkGround's.
//
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a porch as deep as its entrance's recess the whole ground floor stands back at the door's plane (ChkKit.N).
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the columns, and the windows' pictures.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry, EntryInk } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbStrip, sbVar, sbWall, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type ChkSkin = "brick" | "stone" | "lap" | "shingle" | "batten" | "iron" | "plain";
export type ChkPt = readonly [p: number, n: number, y: number];
export type ChkLine = readonly (readonly [x: number, y: number])[];
export interface ChkPane { a: number; z: number; u: number; v: number; k: string }   // (a window: from a to z along its face and u to v up, and its letter)
export interface ChkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface ChkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: ChkPlane[]; big: boolean; many: boolean; skin: ChkSkin; shakes: boolean; sash: number;   // (`sash`: which of the sashes the "w" and "t" windows are)
  wall: number; trim: number; hue: number; roof: number; alt: number; dark: number; post: number; stone: number; red: number; iron: number;
}
export const CHK_GLOW = -6, CHK_AMBER = 0xf0b060, CHK_GOLD = 0xe3b23c, CHK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
export const chkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

// `porch`: a recessed entrance of 1.2 m or more puts the whole ground floor back at its door, for a porch before it. Without it the recess is an opening in the front wall.
// `tight`: the walls stand on the lot's ends, as a town building's do. `wrap`: a porch may turn the corner. `h1`: the least height of the ground floor's ceiling over the ground.
export function chkStart(b: Building, s: Batch, rnd: Rand, o: { porch?: boolean; wrap?: boolean; tight?: boolean; h1?: number; fh?: number; big?: boolean } = {}): ChkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.9, door + 0.9];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!o.porch && !!E && E.kind === ENTRY.recess && E.n - b.n0 > 1.15, room = Math.max(0, b.n0 - 0.12);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? (o.tight ? 0.06 : 0.34) : o.wrap && w > 10.5 ? 1.55 : o.tight ? 0 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), N = open ? E!.n - b.n0 : 0, pale = chkLum(b.wall) > 0.6;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: Math.max(ky + 0.24, SB_G + (o.h1 ?? 0)), fh: o.fh ?? 3, ends, left, room, planes: [], big: o.big ?? w > 18, many: b.floors * w > 24, skin: b.mat === "brick" ? "brick" : b.mat === "stone" ? "stone" : b.mat === "wood" ? "lap" : b.mat === "metal" ? "iron" : "plain", shakes: true, sash: Mi(61, 2),
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.trim, 0.5), dark: 0x4a3428, post: pale ? shade(b.trim, 1.04) : lerpColor(b.trim, 0xf6f0e0, 0.55), stone: lerpColor(b.trim, 0xd8cdb4, 0.35), red: b.mat === "brick" ? shade(b.wall, 0.86) : 0x9c4a36, iron: 0x2a2e30 };
}
export const chkFine = (K: ChkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const chkTop = (K: ChkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const chkEnd = (K: ChkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const chkOut = (K: ChkKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
// (A piece before the front line, at n, keeps 5 cm in from a neighbour's end.)
export const chkLo = (K: ChkKit, p: number, y = 9, n = 0) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : n < -0.02 ? 0.055 : 0.013), chkHi = (K: ChkKit, p: number, y = 9, n = 0) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : n < -0.02 ? -0.055 : -0.013));
export const chkY = (K: ChkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by.
export function chkTri(K: ChkKit, P: ChkPt, Q: ChkPt, R: ChkPt, h: ChkPt, c: number, tag?: number) {
  const g = (v: ChkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}


export const chkQuad = (K: ChkKit, P: ChkPt, Q: ChkPt, R: ChkPt, S: ChkPt, h: ChkPt, c: number, tag?: number) => { chkTri(K, P, Q, R, h, c, tag); chkTri(K, P, R, S, h, c, tag); };
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const chkGlow = (K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { p0 = chkLo(K, p0, y, n0); p1 = chkHi(K, p1, y, n0); if (p1 - p0 > 0.2 && n1 - n0 > 0.1) chkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], CHK_AMBER, CHK_GLOW); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of chkBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function chkInset(K: ChkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05, taken = (e: number) => K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); let e = 0;
  for (let i = 0; i < 9 && taken(e); i++) e += s; if (k === "f" && at < -0.02 && e > 0.06 && !taken(-s)) e = -s;   // (A front that would step in through the wall behind it steps out.)
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// How far a side of a box from y up reaches down behind a wall that ends there and stands level with it or a little outside it, so that no sky shows between them.
const chkTuck = (K: ChkKit, k: string, at: number, a: number, z: number, y: number, least = -0.035): number => {
  const s = k === "f" || k === "l" ? 1 : -1; let d = 0; if (y > 1 && "fblr".includes(k)) for (const q of K.planes) { const g = (at - q.at) * s; if (q.k === k && g > least && g < 0.12 && q.v < y + 0.04 && q.v > y - 0.12 && Math.min(q.z, z) - Math.max(q.a, a) > 0.3) d = Math.max(d, 0.2 + 2 * Math.max(0, g) + y - q.v); } return d;
};
// A side of a solid from y up to v that reaches down behind the wall below it: `reach` gives how far for the plane it ends up in. Returns how far it steps in, as chkInset does, and how far it reaches down.
const chkSink = (K: ChkKit, k: string, at: number, a: number, z: number, y: number, v: number, reach: (at: number) => number): [number, number] => {
  let d = reach(at), e = chkInset(K, k, at, a, z, y - d, v); for (let i = 0; i < 5 && reach(at + e) > d + 0.001; i++) { K.planes.pop(); d = reach(at + e); e += chkInset(K, k, at + e, a, z, y - d, v); } return [e, d];
};
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function chkBox(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F, A = p0, Z = p1; n0 = chkOut(K, y0, n0); p0 = chkLo(K, p0, y0, n0); p1 = chkHi(K, p1, y0, n0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; chkTop(K, y1);
  const T: Record<string, number> = {}; const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + chkInset(K, k, at, a, z, u - (T[k] = chkTuck(K, k, at, a, z, u)), v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1); const y = (at: number, end: number, own: number) => (y0 > 1 && n0 > -0.02 && Math.abs(own - end) < 0.02 && Math.abs(at - end) > 0.004 ? y0 - 0.1 : y0);   // (A side held in at a neighbour reaches down behind the wall below it.)
  if (y0 > 1 && n0 < -0.02 && n1 > K.N + 0.6) chkFine(K, () => { for (const [u, v, q] of [[Math.max(0, A), p0, "l"], [p1, Math.min(K.w, Z), "r"]] as const) if (parts.includes(q) && v - u > 0.004 && v - u < 0.2) sbFlat(F, u, v, -n1, -Math.max(n0, K.N), y0 - 0.01, shade(c, 0.9)); });   // (One that overhangs the front has a ledge there.)
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0 - T.f, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, Math.min(y(p0, 0, A), y0 - T.l), y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, Math.min(y(p1, K.w, Z), y0 - T.r), y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// What is left of t0..t1 without the holes that cross u..v.
export function chkLess(t0: number, t1: number, H: readonly ChkPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function chkClad(K: ChkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: ChkSkin, H: readonly ChkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "brick" || k === "stone" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of chkLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  chkFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : 0.78 * big), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "iron") { const n = sbRound(L / (side ? 3.2 * far : 1.05 * big), 1, 16); for (let i = 0; i < n; i++) up(t0 + L * (i + 0.5) / n, L / n * 0.17, 0.014, shade(c, 0.9)); if (!K.big) for (let y = y0 + 1.9; y < y1 - 0.6; y += 1.9) row(y - 0.025, y + 0.025, 0.021, shade(c, 0.7)); }
    if (k === "lap") { const q = 0.5 * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.78)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, Math.min(y1 - 0.02, y + (side ? 0.6 : 0.38)), 0.014, shade(c, 0.86));
  });
}

// ---- what is seen in the windows ---------------------------------------------------------------------------
// The material sets each room's blind, curtains and goods (facade.ts). A shop with a display of its own has a plain piece of
// the glass, above the height where the material stands goods, and the display is drawn before it.
const CHK_GLASS = (v: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, v), 8, 24, 120, 59], CHK_GOODS = (v: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, v), 8, 24, 120, 104], CHK_PAINTS = [0x8c1f30, 0xe3b23c, 0x1f5a44, 0x2f4468, 0xefe4c8, 0xb8643c, 0x5a7f8c, 0x6a4058, 0xc9b48e];
const chkRolls = (K: ChkKit, at: number) => (i: number) => K.M(300 + at * 41 + i);
// The displays: books open on stands, gowns, a globe, cafe tables, pennants, plants, and balls under a jersey. One shop in three has one, in every other
// bay, and it is the same one throughout the shop.
const CHK_SHOWS = 7;
const chkShows = (K: ChkKit, j: number) => { const k = K.Mi(91, CHK_SHOWS * 3); return k < CHK_SHOWS && j % 2 === 0 ? k : -1; };
// Display `kind` over a..z and u..v before the glass at o.
function chkShow(K: ChkKit, F: SbFace, a: number, z: number, o: number, u: number, v: number, kind: number) {
  const W = z - a, H = v - u, m = (a + z) / 2, R = chkRolls(K, K.cell), c = (i: number) => CHK_PAINTS[Math.floor(R(i) * 9)], flip = R(0) < 0.5; if (W < 0.7 || H < 1) return;
  // (A piece that crosses one drawn before it stands a step farther out.)
  const set: [number, number, number, number, number][] = [], out = (A: number, B: number, C: number, D: number) => { let e = 0; while (set.some((q) => q[4] === e && q[0] < B && q[1] > A && q[2] < D && q[3] > C)) e++; set.push([A, B, C, D, e]); return o + 0.02 + e * 0.014; };
  const box = (p: number, q: number, y0: number, y1: number, col: number) => { const A = flip ? a + z - q : p, B = flip ? a + z - p : q, A2 = Math.max(a, A), B2 = Math.min(z, B), v1 = Math.min(v, y1); if (B2 - A2 > 0.03 && v1 - y0 > 0.02) sbQ(F, A2, B2, out(A2, B2, y0, v1), y0, v1, col); };
  const fan = (P: readonly (readonly [number, number])[], col: number) => { const X = P.map(([p]) => Math.max(a, Math.min(z, flip ? a + z - p : p))), Y = P.map((q) => q[1]), at = out(Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)), O = sbPt(F, 0, 0), N = sbPt(F, 0, 1), g = P.map(([, y], i): [number, number, number] => { const [x, q] = sbPt(F, X[i], at); return [x, y, q]; }); for (let i = 2; i < g.length; i++) K.s.tri(...g[0], ...g[i - 1], ...g[i], col, [N[0] - O[0], 0, N[1] - O[1]]); };
  const disc = (p: number, y: number, r: number, col: number) => fan(Array.from({ length: 7 }, (_, i) => [p + Math.cos(i / 7 * Math.PI * 2) * r, y + Math.sin(i / 7 * Math.PI * 2) * r] as const), col);
  const row = (w: number, hi: number, f: (p: number, i: number) => void) => { const n = sbRound(W / w, 1, hi); for (let i = 0; i < n; i++) f(a + W * (i + 0.5) / n, i); };
  chkFine(K, () => {
    if (kind === 0) row(1.5, 3, (p, i) => { const y = u + 0.45 + 0.35 * R(i + 1); box(p - 0.04, p + 0.04, u, y, 0x4a3428); fan([[p, y], [p, y + 0.52], [p - 0.48, y + 0.66], [p - 0.48, y + 0.14]], 0xf4ecd8); fan([[p, y], [p + 0.48, y + 0.14], [p + 0.48, y + 0.66], [p, y + 0.52]], 0xd8ccb0); });
    else if (kind === 1) row(1.6, 3, (p, i) => { const col = i ? c(i + 1) : K.hue, y = u + 0.1; fan([[p - 0.42, y], [p + 0.42, y], [p + 0.2, y + 1.25], [p - 0.2, y + 1.25]], col); box(p - 0.36, p + 0.36, y + 0.95, y + 1.2, shade(col, 0.8)); disc(p, y + 1.44, 0.14, 0xd8b898); });
    else if (kind === 2) { const p = a + W * (0.3 + 0.4 * R(1)), y = u + 0.95; box(p - 0.32, p + 0.32, u, u + 0.12, 0x4a3428); box(p - 0.06, p + 0.06, u + 0.12, y - 0.4, 0xe3b23c); disc(p, y, 0.5, 0x5a9ab0); fan([[p - 0.3, y - 0.1], [p + 0.1, y - 0.25], [p + 0.22, y + 0.2], [p - 0.15, y + 0.32]], 0x7a9a58); }
    else if (kind === 3) row(2, 3, (p, i) => { box(p - 0.5, p + 0.5, u + 0.6, u + 0.68, 0xd8b070); box(p - 0.04, p + 0.04, u, u + 0.6, 0x2a2e30); box(p - 0.92, p - 0.62, u, u + 0.42, K.hue); box(p + 0.62, p + 0.92, u, u + 0.42, K.hue); box(p - 0.015, p + 0.015, v - H * 0.24, v, 0x2a2e30); fan([[p - 0.26, v - H * 0.24 - 0.2], [p + 0.26, v - H * 0.24 - 0.2], [p, v - H * 0.24 + 0.08]], i % 2 ? 0xe3b23c : 0x8c1f30); });
    else if (kind === 4) row(0.62, 7, (p, i) => fan([[p - 0.25, v - 0.32], [p + 0.25, v - 0.32], [p, v - 0.95]], [K.hue, 0xe3b23c, 0xefe4c8][i % 3]));
    else if (kind === 5) row(1.6, 3, (p, i) => { const h = 0.7 + 0.6 * R(i + 1), g = i % 2 ? 0x5a8a4a : 0x3f7048; fan([[p - 0.24, u + 0.38], [p + 0.24, u + 0.38], [p + 0.17, u], [p - 0.17, u]].reverse() as [number, number][], 0xb8643c); fan([[p - 0.1, u + 0.38], [p + 0.1, u + 0.38], [p + 0.5, u + 0.4 + h * 0.6], [p + 0.12, u + 0.4 + h], [p - 0.42, u + 0.4 + h * 0.75]], g); });
    else { row(1.1, 4, (p, i) => { const r = 0.2 + 0.1 * R(i + 1); disc(p, u + r + 0.02, r, [0xb8643c, 0xf4ecd8, 0x8a5a30, 0xe3b23c][(i + Math.floor(R(7) * 4)) % 4]); }); fan([[m - 0.42, v - 0.35], [m - 0.6, v - 0.75], [m - 0.34, v - 0.82], [m - 0.34, v - 1.25], [m + 0.34, v - 1.25], [m + 0.34, v - 0.82], [m + 0.6, v - 0.75], [m + 0.42, v - 0.35]], K.hue); }
  });
}
// A box of flowers under the sill of one window in ten of a small house. `m` is the window's middle, `e` half its width and `at` its number.
function chkHome(K: ChkKit, F: SbFace, m: number, e: number, o: number, u: number, v: number, at: number) {
  const R = chkRolls(K, 90 + at), n = Math.min(o + 0.2, F.high - 0.02); if (K.many || K.big || R(0) > 0.1 || v - u < 1 || u < SB_LOW + 0.35 || n < o + 0.12) return;
  sbQ(F, m - e, m + e, n, u - 0.16, u + 0.06, 0x6a4a34); sbQ(F, m - e, m + e, n - 0.014, u + 0.06, u + 0.26, 0x4f7f48); for (const s of [-0.6, 0.05, 0.65]) sbQ(F, m + e * s - 0.09, m + e * s + 0.09, n + 0.012, u + 0.08, u + 0.24, R(1) < 0.5 ? 0xd84a50 : 0xf0c850);
}

// ---- windows and walls ---------------------------------------------------------------------------------
// A window is a picture cropped from the facade atlas, its frame and its lintel in it. By letter: "w" a sash, "t" a tall one, "c" small panes under a pediment, "a" a round head, "o" a lancet,
// "O" two lancets under one head, "p" a pair, "s" a small one, "e" a wide arch of steel panes. These are drawn by chkPane: "m" a stone cross with leaded lights, "q" a round window, "h" a band of
// glass under the ceiling, "g" glass from floor to ceiling, "b" the same as a window of its own beside a "g", "y" a tall slot of glass, "l" louvres, "x" a sash between shutters.
export type ChkPic = readonly [crop: SbCrop, half: number, foot: number, head: number];   // (its half width, and how far it stands from the floor and under the ceiling, for a storey of 3 m)
export const chkCrops = (K: ChkKit): Record<string, ChkPic> => {
  const red = K.skin === "brick", sash: SbCrop = red ? [[FACADE.VICT_SASH, 37, 14, 91, 106], [sbVar(FACADE.VICT_SASH, 1), 37, 4, 91, 106]][K.sash] as unknown as SbCrop : [[sbVar(FACADE.VICT_SASH, 2), 37, 10, 91, 105], [sbVar(FACADE.VICT_GRAND, 3), 34, 17, 94, 110]][K.sash] as unknown as SbCrop;
  return { w: [sash, 0.6, 0.7, 0.35], t: [sash, 0.64, 0.4, 0.3], c: [[sbVar(FACADE.VICT_GRAND, 1), 33, 3, 95, 109], 0.72, 0.6, 0.22], a: [[sbVar(FACADE.VICT_GRAND, 2), 38, 8, 92, 110], 0.64, 0.55, 0.25], o: [[sbVar(FACADE.VICT_GOTHIC, 2), 38, 9, 90, 114], 0.6, 0.45, 0.2],
    O: [[FACADE.VICT_GOTHIC, 28, 16, 98, 111], 0.98, 0.5, 0.22], p: [red ? [sbVar(FACADE.BRICK, 2), 12, 24, 116, 98] : [sbVar(FACADE.PUNCHED, 2), 14, 24, 114, 98], 1.15, 0.75, 0.45], s: [sash, 0.44, 1.05, 0.5], e: [[FACADE.VICT_MILL, 17, 7, 111, 106], 1.35, 0.5, 0.2] };
};
export function chkPane(K: ChkKit, F: SbFace, o: number, h: ChkPane, trim = K.trim, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  const crop = chkCrops(K)[k === "x" ? "w" : k];
  if (crop) {
    sbPic(F, a, z, o + 0.03, u, v, crop[0], K.wall, K.cell++); if (plain) return; const at = K.cell;
    chkFine(K, () => { const c = shade(trim, 1.02), e = u - 0.1 < SB_LOW ? Math.max(o + 0.042, Math.min(o + 0.1, F.low)) : o + 0.1; sbQ(F, a - 0.06, z + 0.06, e, u - 0.1, u + 0.03, c); if (!K.many) sbFlat(F, a - 0.06, z + 0.06, o, e, u + 0.03, shade(c, 1.06)); if (k === "w" || k === "t") { sbQ(F, a - 0.1, z + 0.1, o + 0.05, v - 0.1, v + 0.12, c); if (!K.many) sbQ(F, m - 0.1, m + 0.1, o + 0.062, v - 0.14, v + 0.2, shade(c, 1.06)); }
      if (k === "x") for (const [p, q] of [[a - 0.46, a - 0.04], [z + 0.04, z + 0.46]]) sbQ(F, p, q, o + 0.045, u + 0.1, v - 0.12, K.hue); if ("wtx".includes(k)) chkHome(K, F, m, (z - a) / 2, o + 0.03, u, v, at); });
    return;
  }
  if (k === "q") {   // a round window
    const r = Math.min(z - a, v - u) / 2, y = (u + v) / 2, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), disc = (R: number, e: number, c: number, tag?: number) => { const P = (i: number): [number, number, number] => { const f = (i + 0.5) / 8 * Math.PI * 2, [x, q] = sbPt(F, m + Math.cos(f) * R, o + e); return [x, y + Math.sin(f) * R, q]; }; if (tag) K.s.aux.set(0, 0, tag); for (let i = 1; i < 7; i++) K.s.tri(...P(0), ...P(i), ...P(i + 1), c, [H[0] - O[0], 0, H[1] - O[1]], !!tag); K.s.aux.set(0, 0, -1); };
    chkFine(K, () => disc(r + 0.16, 0.03, trim)); disc(r, 0.045, 0x4a5a6c, K.cell++ % 3 ? CHK_GLOW : undefined); chkFine(K, () => { sbQ(F, m - 0.04, m + 0.04, o + 0.06, y - r * 0.92, y + r * 0.92, trim); sbQ(F, m - r * 0.92, m + r * 0.92, o + 0.072, y - 0.04, y + 0.04, trim); }); return;
  }
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, shade(K.dark, 0.8)); chkFine(K, () => { for (let y = u + 0.2; y < v - 0.1; y += Math.max(0.3, (v - u) / 7)) sbQ(F, a + 0.04, z - 0.04, o + 0.058, y, y + 0.1, shade(K.dark, 1.3)); }); return; }
  const glass = k === "g" || k === "h" || k === "b" || k === "y", c = glass ? 0x2f3436 : trim, rooms = glass && k !== "y" ? sbRound((z - a) / (K.big ? 5 : 3.6), 1) : 1; chkFine(K, () => sbQ(F, a - 0.1, z + 0.1, o + 0.03, u - 0.08, v + 0.1, c));
  for (let i = 0; i < rooms; i++) { const t0 = a + (z - a) * i / rooms, t1 = a + (z - a) * (i + 1) / rooms; sbPic(F, t0, t1, o + 0.045, u, v, CHK_LIGHT, 0xffffff, K.cell++); } K.cell++;
  if (!plain) chkFine(K, () => {
    const n = k === "y" ? 1 : sbRound((z - a) / (glass ? (K.big ? 2.2 : 1.3) : 0.62), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.045, a + (z - a) * i / n + 0.045, o + 0.075, u, v, c); if (k === "m") sbQ(F, a, z, o + 0.065, u + (v - u) * 0.62, u + (v - u) * 0.62 + 0.09, c); else if (k !== "h" && v - u > 1.9) for (let y = v - 0.75, i = 0; y > u + 0.9 && i < 4; y -= k === "y" ? 1.5 : 2.4, i++) sbQ(F, a, z, o + 0.065, y, y + 0.08, c);
    if (k === "m") { const e = u < SB_LOW ? Math.max(o + 0.08, Math.min(o + 0.12, F.low)) : o + 0.12; sbQ(F, a - 0.16, z + 0.16, e, v + 0.08, v + 0.2, trim); for (const t of [a - 0.16, z + 0.06]) sbQ(F, t, t + 0.1, e, v - 0.2, v + 0.08, trim); sbQ(F, a - 0.12, z + 0.12, e - 0.005, u - 0.16, u - 0.04, trim); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay, "." for none; "g", "h" and "b" run on over their neighbours of the same letter. On the door's wall they leave the entrance clear.
export function chkPanes(K: ChkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): ChkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: ChkPane[] = [], keep: ChkPane = { a: K.q0 - 0.2, z: K.q1 + 0.2, u: 0, v: K.ky, k: "" }, C = chkCrops(K), run = "ghb";
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i], c = C[k === "x" ? "w" : k]; if (run.includes(k)) while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = 0.5, u = y0 + 0.9, v = y1 - 0.5;
    if (c) { const q = H > 4.2 ? 1.25 : 1; e = Math.min(c[1] * q, W * 0.46 - (k === "x" ? 0.48 : 0), W / 2 - 0.16); u = y0 + c[2]; v = y1 - c[3]; const tall = e * 2 * (k === "p" ? 0.85 : k === "e" ? 1.15 : k === "t" || k === "a" || k === "c" ? 2 : k === "o" ? 2.4 : k === "O" ? 1.65 : 1.75); if (v - u > tall) u = Math.max(u, Math.min(y0 + (H - tall) * 0.5, v - tall)), v = u + tall; }
    else if (k === "m") { e = Math.min(1.25, W * 0.42, W / 2 - 0.22); u = y0 + 0.8; v = Math.min(y1 - 0.45, u + 2); } else if (k === "q") { e = Math.min(0.62, W * 0.4, H * 0.3); const y = y0 + H * 0.55; u = y - e; v = y + e; } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.26; u = Math.max(y0 + 0.25, v - 1); } else if (k === "g" || k === "b") { e = W / 2 - 0.12; u = y0 + 0.2; v = y1 - 0.24; } else if (k === "y") { e = Math.min(0.42, W * 0.4); u = y0 + 0.2; v = y1 - 0.2; } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.3; v = y1 - 0.4; }
    if (door && u < K.ky) { if (run.includes(k)) { for (const [a, z] of chkLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let g = m; const r = e + (k === "x" ? 0.5 : 0.1); if (g + r > keep.a && g - r < keep.z) g = g < K.pd ? keep.a - r : keep.z + r; if (g - r < t0 + 0.05 || g + r > t1 - 0.05 || out.some((q) => q.z + 0.2 > g - r && q.a - 0.2 < g + r)) continue; out.push({ a: g - e, z: g + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
export const chkRep = (k: string, n: number, gap = ".") => Array.from({ length: Math.max(1, n) }, () => k).join(gap);   // `n` windows with a blank bay between them
export const chkTile = (k: ChkSkin) => (k === "brick" ? FACADE.VICT_PLAIN : k === "stone" ? sbVar(FACADE.VICT_PLAIN, 2) : -1);
export interface ChkSpec { k?: ChkSkin; fr?: string; sd?: string; bk?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number; band?: boolean; lip?: number; by?: number; past?: readonly (readonly [number, number])[]; lay?: readonly [number, number]; from?: readonly [number, number] }   // (`by` is how far inside the lot an end wall may stand and still count as its end: 0.3 m if not given)
// `past` holds the stretches that a tower or a bay stands before, where the front has no windows, `lay` the stretch its windows are spread over where that is not the whole front, and `from` how far in
// from the front line the windows of the left and the right end begin.
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd` (left out, a sash a bay), and small ones on an end over a gap and on its back. `rows` storeys share the letters, each
// column of theirs one tiled strip. `band` puts a stone course on every floor line.
export function chkMass(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: ChkSpec = {}) {
  n0 = chkOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { const A = p0, Z = p1; if (K.ends[0] !== "street") p0 = Math.max(p0, 0.06); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.06); if (y0 > 1) for (const [u, v, x, i, k] of [[A, p0, A, p0, -1], [p1, Z, Z, p1, 1]] as const) if (v - u > 0.01 && K.planes.some((q) => q.k === (k < 0 ? "l" : "r") && Math.abs(q.at - x) < 0.015 && Math.abs(q.v - y0) < 0.1 && q.z > K.N + 1)) chkFine(K, () => { const n = Math.max(n0, K.N), y = Math.min(y1, y0 + 0.6); chkQuad(K, [x, n, y0 - 0.02], [x, n1, y0 - 0.02], [i, n1, y], [i, n, y], [k, 0, 0], shade(c, 0.905)); chkTri(K, [x, n1, y0 - 0.02], [i, n1, y0 - 0.02], [i, n1, y], [0, 1, 0], shade(c, 0.93)); }); }   // (It keeps off a neighbour. Where the wall below does not, a steep strip in the wall's own colour joins the two.)
  if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; chkTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = chkTile(k), F = K.F, rows = o.rows ?? 1, H = (y1 - y0) / rows, tu = (L: number) => sbRound(L / 3.4, 1), tv = sbRound((y1 - y0) / 3.4, 1);
  const set = (f: SbFace, at: number, fr: string, t0: number, t1: number, door: boolean, plain: boolean): ChkPane[] => {   // the windows of one face
    const own = (L: ChkPane[]) => (f !== F || !o.past ? L : L.flatMap((h) => { const v = chkLess(h.a, h.z, o.past!.map(([a, z]) => ({ a: a - 0.12, z: z + 0.12, u: 0, v: 99, k: "" })), h.u, h.v); return v.length === 1 && v[0][0] === h.a && v[0][1] === h.z ? [h] : "ghb".includes(h.k) ? v.filter(([a, z]) => z - a > 1.1).map(([a, z]) => ({ ...h, a, z })) : []; })), first = own(chkPanes(K, fr, t0, t1, y0, y0 + H, door)), C = chkCrops(K), up = rows > 1 ? own(chkPanes(K, fr, t0, t1, y0 + H, y0 + 2 * H, false)) : [], all = [...first]; for (const h of first) if (rows < 2 || door || !C[h.k] || plain) chkPane(K, f, at, h, o.trim, plain);
    if (rows > 1) for (const h of door || plain ? up : up.filter((q) => C[q.k])) { const q = C[h.k]; if (q) { const n = door || plain ? rows - 1 : rows, e = (h.z - h.a) / 2 + 0.04, m = (h.a + h.z) / 2, y = y1 - n * H; sbStrip(f, m - e, m + e, at + 0.03, y, H, n, q[0][0], q[0][1] - 1, q[0][3] + 1, c, K.cell++); if (!plain) chkFine(K, () => { for (let i = 0; i < n; i++) { const v = y + H * (i + 1 - (q[0][2] - 2) / 128), l = y + H * (i + 1 - q[0][4] / 128); if ("wtx".includes(h.k)) chkHome(K, f, m, e, at + 0.03, l, v, K.cell * 7 + i); if ("wt".includes(h.k)) sbQ(f, m - e - 0.06, m + e + 0.06, at + Math.min(0.07, v < SB_LOW + 0.16 ? Math.max(0.05, f.low) : 1), v - 0.16, v + 0.06, o.trim ?? K.trim); sbQ(f, m - e - 0.04, m + e + 0.04, at + (l < SB_LOW + 0.08 ? Math.max(0.05, Math.min(0.09, f.low)) : 0.09), l - 0.08, l + 0.05, o.trim ?? K.trim); } }); for (let i = 0; i < n; i++) all.push({ ...h, u: y + H * i + 0.3, v: y + H * (i + 1) - 0.2 }); } }
    if (rows > 1) for (let r = 1; r < rows; r++) for (const h of up) if (!C[h.k]) { const g = { ...h, u: h.u + (r - 1) * H, v: h.v + (r - 1) * H }; chkPane(K, f, at, g, o.trim, plain); all.push(g); }
    return all;
  };
  const T: Record<string, number> = {}, own = (k: string, at: number, u: number, v: number) => { if (!parts.includes(k)) return 0; const t = chkTuck(K, k, at, u, v, y0, 0.004), in0 = k === "f" ? n0 > K.N + 0.1 : k === "b" && n1 < K.d - 0.1, [e, d] = chkSink(K, k, at, u, v, y0, y1, (p) => (y0 < 1 ? 0 : Math.max(t, p !== at ? 0.1 : in0 ? 0.05 : 0))); T[k] = d; return e; }, e0 = own("f", n0, p0, p1); n0 += e0; const e1 = own("b", n1, p0, p1); n1 += e1; const X = [p0 + own("l", p0, n0, n1), p1 + own("r", p1, n0, n1)];   // (A wall that steps in from the wall below it reaches down behind that wall, so no crack shows.)
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1 && p0 < K.pd && p1 > K.pd, cut = door && !K.open ? entryCut(K.b) : null, ns = door ? K.N : n0, q = (t0: number, t1: number, u: number, v: number) => { if (t1 - t0 > 0.01 && v - u > 0.01) sbQ(F, t0, t1, -ns, u, v, c, tile, (t0 - p0) / 3.4, (t1 - t0) / 3.4, (u - y0) / 3.4, (v - u) / 3.4); };
    if (cut) { const l = K.pd - (cut.a1 - cut.a0) / 2 + 0.01, r = K.pd + (cut.a1 - cut.a0) / 2 - 0.01, v = Math.min(y1, cut.y1 - 0.01); q(X[0], l, y0, y1); q(r, X[1], y0, y1); q(l, r, v, y1); } else sbQ(F, X[0], X[1], -ns, y0 - T.f, y1, c, tile, 0, tu(p1 - p0), 0, tv);
    const all = set(F, -ns, o.fr ?? ".", o.lay?.[0] ?? p0, o.lay?.[1] ?? p1, door, false), holes = door ? [...all, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : all; if (!o.bare) chkClad(K, F, X[0], X[1], y0, y1, -ns, c, k, holes);
    if (o.band) for (let r = 1; r <= rows; r++) if (y0 + H * r < y1 + 0.01) chkCourse(K, p0, p1, n0, y0 + H * r - 0.12, 0.24, 0.07, o.trim ?? K.trim);
    if (!o.bare && (k === "lap" || k === "batten" || k === "shingle") && tall) chkFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -ns + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = chkEnd(K, e), x = X[e], at = e ? x - K.w : -x, by = o.by ?? 0.3, edge = e ? p1 > K.z - by : p0 < K.a + by, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0, w0 = Math.max(n0, o.from?.[e] ?? n0), wl = n1 - w0;
    const fr = !edge ? "." : fl === "street" ? o.sd ?? (tall ? chkRep("w", sbRound(wl / 3.6, 1, 4)) : ".") : !party && tall && wl > 4 ? ".w.w." : ".";
    sbWall(S, n0, at, n1, at, 0, 1, y0 - T[e ? "r" : "l"], y1, shade(c, 0.95), tile, 0, tu(len), 0, tv); const all = fr === "." ? [] : fl === "street" ? set(S, at, fr, w0, n1, false, false) : []; if (fl !== "street" && fr !== ".") chkFine(K, () => all.push(...set(S, at, fr, w0, n1, false, true)));
    if (!party && !o.bare) chkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, all); if (o.band && fl === "street" && edge) for (let r = 1; r <= rows; r++) sbQ(S, n0, n1, at + 0.055, y0 + H * r - 0.12, y0 + H * r + 0.12, o.trim ?? K.trim);
  }
  if (parts.includes("b")) { sbWall(F, X[0], -n1, X[1], -n1, 0, -1, y0 - T.b, y1, shade(c, 0.93), tile, 0, tu(p1 - p0), 0, tv); if (tall && n1 > K.d - 1) chkFine(K, () => { const B: SbFace = { ...F, n: F.n + n1, on: 1, which: 3 }, q = sbRound((p1 - p0) / (K.big ? 6 : 4), 1, 6); set(B, 0, o.bk ?? "w".repeat(q), p0, p1, false, true); }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}
// A course of stone along a front at y, `h` tall and `out` proud, kept off the entrance.
export function chkCourse(K: ChkKit, p0: number, p1: number, n: number, y: number, h: number, out: number, c = K.trim, far = false) {
  const f = () => { for (const [a, z] of y < K.ky ? chkLess(p0, p1, [{ a: K.q0 - 0.05, z: K.q1 + 0.05, u: 0, v: K.ky, k: "" }], y, y + h) : [[p0, p1]]) if (z - a > 0.15) chkBox(K, a, z, n - out, n, y, y + h, c, K.many ? "ft" : "ftu"); }; if (far) f(); else chkFine(K, f);
}

// ---- ground floors with shops ----------------------------------------------------------------------------
export type ChkHead = "flat" | "round" | "point" | "low";   // (the openings' heads; "low" is a flat arch)
export interface ChkGroundSpec { head?: ChkHead; pitch?: number; pier?: number; rec?: number; c?: number; k?: ChkSkin; fill?: "old" | "new" | "glass" | "steel" | "roller" | "lobby" | "plain"; stall?: number; y0?: number; keystone?: boolean; max?: number; ends?: boolean; n1?: number; skip?: (i: number, n: number) => boolean; under?: number }
// The front wall of a ground floor from p0 to p1 at n, up to `top`, opened by bays of glass that stand `rec` behind its piers, their heads at `yh`; and the same on an end on a street, back to n1. The bay the
// entrance is in is wall. Over a shop yh is 1 m or more under `top`, for its sign. The caller draws the body behind it from n + rec + 0.06 in (chkMass without its "f").
export function chkGround(K: ChkKit, p0: number, p1: number, n: number, yh: number, top: number, o: ChkGroundSpec = {}) {
  const c = o.c ?? K.wall, rec = o.rec ?? 0.24, kind = o.head ?? "flat", pier = o.pier ?? 0.5, tile = chkTile(o.k ?? K.skin), pitch = o.pitch ?? 3.6, y0 = o.y0 ?? SB_G, E = K.E, v0 = K.b.shop + K.Mi(97, 4), stall = o.stall ?? (o.fill === "old" || o.fill === undefined ? 0 : 0.35);
  const wall = (F: SbFace, at: number, t0: number, t1: number, u: number, v: number, col = c) => { if (t1 - t0 > 0.01 && v - u > 0.01) sbQ(F, t0, t1, at, u, v, col, tile, t0 / 3.4, (t1 - t0) / 3.4, u / 3.4, (v - u) / 3.4); };
  const bays = (F: SbFace, at: number, t0: number, t1: number, tag: number, c0 = false, c1 = false) => {   // (c0 and c1: its pier at t0 or t1 stands on a corner of two arcades, and is as thick as they are deep)
    const len = t1 - t0, m = sbRound(len / pitch, 1, o.max ?? 7), q = len / m, pw = Math.min(pier, q * 0.36), back = at - rec, e0 = c0 ? Math.max(pw / 2, rec + 0.02) : pw / 2, e1 = c1 ? Math.max(pw / 2, rec + 0.02) : pw / 2; if (len < 1.3) { wall(F, at, t0, t1, y0, top); return; }
    for (let i = 0; i <= m; i++) { const x = t0 + q * i, a = i ? x - (i < m ? pw / 2 : e1) : t0, z = i < m ? x + (i ? pw / 2 : e0) : t1; wall(F, at, i ? a : t0, i < m ? z : t1, y0, top); chkFine(K, () => { if (i) sbWall(F, a, back, a, at, -1, 0, y0, yh, shade(c, 0.8)); if (i < m) sbWall(F, z, back, z, at, 1, 0, y0, yh, shade(c, 0.86)); }); }
    for (let i = 0; i < m; i++) {
      const a = t0 + q * i + (i ? pw / 2 : e0), z = t0 + q * (i + 1) - (i < m - 1 ? pw / 2 : e1), w = z - a, cell = K.cell++, v = (v0 + i + tag) % 4, fill = o.fill ?? "old"; if (o.skip?.(i, m)) { wall(F, at, a, z, y0, top); chkPane(K, F, at, { a: (a + z) / 2 - Math.min(0.6, w * 0.4), z: (a + z) / 2 + Math.min(0.6, w * 0.4), u: y0 + 1, v: yh - 0.2, k: "t" }); continue; }
      const rise = kind === "flat" ? 0 : Math.min(kind === "low" ? w * 0.2 : kind === "point" ? w * 0.72 : w * 0.5, yh - y0 - 1.7), ys = yh - rise, P = kind === "flat" ? [] : kind === "point" ? [[0, 0], [0.13, 0.46], [0.3, 0.8], [0.5, 1], [0.7, 0.8], [0.87, 0.46], [1, 0]] : [[0, 0], [0.147, 0.707], [0.5, 1], [0.853, 0.707], [1, 0]];
      if (!P.length) wall(F, at, a, z, yh, top); else { const up = Math.min(top, yh + 0.02), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h: [number, number, number] = [H[0] - O[0], 0, H[1] - O[1]]; for (let j = 1; j < P.length; j++) { const [x0, z0] = sbPt(F, a + w * P[j - 1][0], at), [x1, z1] = sbPt(F, a + w * P[j][0], at), h0 = ys + rise * P[j - 1][1], h1 = ys + rise * P[j][1]; K.s.tri(x0, h0, z0, x1, h1, z1, x1, up, z1, c, h); K.s.tri(x0, h0, z0, x1, up, z1, x0, up, z0, c, h); } wall(F, at, a, z, up, top);
        chkFine(K, () => { const g = 0.16; for (let j = 1; j < P.length; j++) { const A = P[j - 1], B = P[j], f = (q: number[], e: number): [number, number, number] => { const [x, y] = sbPt(F, a + w * q[0] + (q[0] - 0.5) * 2 * e, at + 0.02); return [x, ys + rise * q[1] + q[1] * e, y]; }; K.s.tri(...f(A, 0), ...f(B, 0), ...f(B, g), K.trim, h); K.s.tri(...f(A, 0), ...f(B, g), ...f(A, g), K.trim, h); } if (o.keystone) sbQ(F, (a + z) / 2 - 0.13, (a + z) / 2 + 0.13, at + 0.05, yh - 0.05, yh + 0.42, K.trim); }); }
      if (stall && fill !== "roller") sbQ(F, a, z, back, y0, y0 + stall, o.under ?? shade(c, 0.8)); const u = y0 + (fill === "roller" ? 0 : stall);
      if (fill === "old" || fill === "new") { const e = fill === "old" ? 0.55 : 0; if (e) { sbQ(F, a, z, back, u, u + e, CHK_PAINTS[K.Mi(93, 4)]); chkFine(K, () => sbQ(F, a, z, back + 0.05, u + e - 0.06, u + e, 0xc9b48e)); } const show = chkShows(K, i + tag); sbPic(F, a, z, back, u + e, yh, (show < 0 ? CHK_GOODS : CHK_GLASS)(e ? K.Mi(94, 4) : 3), 0xffffff, cell); if (show >= 0) chkShow(K, F, a, z, back, u + e, yh - (kind === "flat" ? 0.05 : rise * 0.8), show); }
      else sbPic(F, a, z, back, u, yh, fill === "steel" ? [FACADE.VICT_MILL, 24, 30, 104, 100] : fill === "roller" ? [sbVar(FACADE.DOCK, v % 2), 18, 12, 110, 114] : fill === "lobby" ? [FACADE.OFFICE, 6, 10, 122, 94] : CHK_LIGHT, 0xffffff, cell);
      if (fill === "plain" || fill === "glass") chkFine(K, () => { const k = sbRound(w / 1.5, 1, 4); for (let j = 1; j < k; j++) sbQ(F, a + w * j / k - 0.05, a + w * j / k + 0.05, back + 0.02, u, yh - (kind === "flat" ? 0 : rise * 0.5), 0x39444a); });   // (glass that is lit in warm light alone)
      if (kind === "flat") chkFine(K, () => sbFlat(F, a, z, back, at, yh, shade(c, 0.6), -1));
      if (K.b.done.includes("awning") && kind === "flat" && w > 1.6) { const y = Math.max(SB_LOW, yh), out = Math.min(1.05, F.high), O2 = [a + 0.08, z - 0.08]; for (const k of [1, -1]) { const A = sbPt(F, O2[0], out), B = sbPt(F, O2[1], out), C = sbPt(F, O2[1], at + 0.03), D = sbPt(F, O2[0], at + 0.03), H = sbPt(F, 0, k), O = sbPt(F, 0, 0), h: [number, number, number] = [H[0] - O[0], k, H[1] - O[1]], col = k > 0 ? K.hue : shade(K.hue, 0.55); K.s.tri(A[0], y, A[1], B[0], y, B[1], C[0], y + 0.72, C[1], col, h); K.s.tri(A[0], y, A[1], C[0], y + 0.72, C[1], D[0], y + 0.72, D[1], col, h); } }
    }
  };
  const has = Math.abs(n - K.N) < 0.02 && p0 < K.pd && p1 > K.pd, k0 = has ? Math.max(p0, K.q0 - 0.12) : p1, k1 = has ? Math.min(p1, K.q1 + 0.12) : p1, near = (t: number, e: number) => Math.abs(t - e) < 1.3, d0 = near(k0, p0) ? p0 : k0, d1 = near(k1, p1) ? p1 : k1;
  const turn = (e: 0 | 1) => o.ends !== false && K.ends[e] === "street" && (e ? p1 > K.w - 0.4 : p0 < 0.4);
  if (d0 > p0) bays(K.F, -n, p0, d0, 0, turn(0), !has && turn(1)); if (has) { if (d1 < p1) bays(K.F, -n, d1, p1, 3, false, turn(1)); const C = K.open ? null : entryCut(K.b); if (C && E) { const l = K.pd - (C.a1 - C.a0) / 2 + 0.01, r = K.pd + (C.a1 - C.a0) / 2 - 0.01; wall(K.F, -n, d0, l, y0, top); wall(K.F, -n, r, d1, y0, top); wall(K.F, -n, l, r, C.y1 - 0.01, top); } else wall(K.F, -n, d0, d1, y0, top); chkFine(K, () => { if (d0 > p0) sbWall(K.F, d0, -n - rec, d0, -n, -1, 0, y0, yh, shade(c, 0.8)); if (d1 < p1) sbWall(K.F, d1, -n - rec, d1, -n, 1, 0, y0, yh, shade(c, 0.8)); }); }
  for (const e of [0, 1] as const) if (turn(e)) bays(chkEnd(K, e), e ? p1 - K.w : -p0, n, o.n1 ?? K.d, 5 + e, true);
}


// ---- roofs -------------------------------------------------------------------------------------------
export interface ChkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: ChkSkin; wins?: ChkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number; sides?: boolean; wall?: number; gap?: readonly (readonly [number, number])[]; tail?: number }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave, and a wall closes the side whose eave stands above that, unless `sides` is false.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
// A gable over a part that stands before a body whose own wall is at `wall` keeps its eaves up to there. Further back its slopes start inside the lot's ends, since the body's roof goes on from there.
// `tail` ends a gable's back in a slope of that length, for one that rises over a hipped roof.
// A roof along the street has no front eave over the stretches `gap`, where gables stand up through it.
export function chkRoof(K: ChkKit, ax: "N" | "P", line: ChkLine, l0: number, l1: number, o: ChkLid = {}) {
  if (o.wall !== undefined && ax === "N") { const { wall, ...q } = o, w = Math.max(wall, l0 + 0.15), e = 0.3, k = line.length - 1, a = line[0][0] < K.a + 0.3, z = line[k][0] > K.z - 0.3, up = (i: number, j: number, x: number): readonly [number, number] => [x, line[i][1] + (line[j][1] - line[i][1]) * (x - line[i][0]) / (line[j][0] - line[i][0] || 1)];
    if ((a || z) && l1 > w + 0.1) { chkRoof(K, ax, line, l0, w, { ...q, back: false, bo: 0, tail: undefined }); chkRoof(K, ax, line.map((v, i) => (i === 0 && a ? up(0, 1, v[0] + e) : i === k && z ? up(k, k - 1, v[0] - e) : v)), w, l1, { ...q, wins: [], k: "plain", fo: 0.16, edge: q.c ?? K.roof, base: q.base ?? Math.min(line[0][1], line[k][1]), ...(a ? { e0: 0 } : {}), ...(z ? { e1: 0 } : {}) }); return; } }
  if (o.gap?.length && ax === "P") { const { gap, ...q } = o, cut = gap.map(([u, v]) => [Math.max(l0, u), Math.min(l1, v)] as const).filter(([u, v]) => v - u > 0.05).sort((u, v) => u[0] - v[0]), run = (u: number, v: number, own: boolean) => { if (v - u > 0.05) chkRoof(K, ax, line, u, v, { ...q, ...(own ? {} : { e0: 0 }), ...(u > l0 ? { fo: 0.04 } : {}), ...(v < l1 ? { bo: 0.04 } : {}), end: u > l0 && v < l1 ? null : q.end }); }; let t = l0; for (const [u, v] of cut) { run(t, u, true); run(Math.max(t, u), v, false); t = Math.max(t, v); } run(t, l1, true); return; }
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): ChkPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N", X = [line[0][0], line[m][0]], Z = [l0, l1];
  const eave = Math.min(...line.map((q) => q[1])); if (front) { const at = chkOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)), q = [chkLo(K, line[0][0], eave, at), chkHi(K, line[m][0], eave, at)]; line = line.map(([x, y], i) => [i ? (i === m ? Math.min(x, q[1]) : x) : Math.max(x, q[0]), y] as const); L[0][0] = line[0][0]; L[m][0] = line[m][0]; } else { l0 = chkLo(K, l0, eave, line[0][0]); l1 = chkHi(K, l1, eave, line[0][0]); } let f = front ? chkOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : chkLo(K, l0 - (o.fo ?? 0.35), eave, line[0][0] - (o.e0 ?? 0.4)), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : chkHi(K, l1 + (o.bo ?? 0.35), eave, line[0][0] - (o.e0 ?? 0.4));
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? chkLo(K, x - e, y - 0.3, f) : chkHi(K, x + e, y - 0.3, f)) : k < 0 ? chkOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && (x2 - x) * k > 0) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  const drop = [0, 0]; { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += chkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += chkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const t = chkTuck(K, k, x, f, g, y), [e, d] = chkSink(K, k, x, f, g, y, y + th, (p) => (p === x ? t : Math.max(t, 0.1))); drop[i ? 1 : 0] = d; L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  chkTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; for (const q of [1, -1]) chkQuad(K, P(x0, f, lo), P(x0, g, lo), P(x0, g, hi), P(x0, f, hi), P(-dy * q, 0, 0), o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...chkEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; chkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); chkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    chkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    chkFine(K, () => { chkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); chkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) chkFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); chkQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") chkFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; chkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const u0 = (line[i][0] - x0) / dx, u1 = (line[i + 1][0] - x0) / dx, n = sbRound(len * (u1 - u0) / 0.75, 2, 7), e = 0.045 / len; for (let j = 0; j <= n; j++) { const u = u0 + (u1 - u0) * j / n; if (u * len > 0.2 && (1 - u) * len > 0.2) chkQuad(K, at(u - e, f, 0.02), at(u + e, f, 0.02), at(u + e, g, 0.02), at(u - e, g, 0.02), h, shade(col, 0.8)); } }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], strip = () => chkQuad(K, P(x, f, y - drop[i ? 1 : 0]), P(x, g, y - drop[i ? 1 : 0]), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if (front) chkFine(K, strip); else strip();
    const q = X[i ? 1 : 0], ledge = (x - q) * k < -0.004 && Math.abs(x - q) < 0.2, foot = (ledge && line[i][1] - yb < 0.3 ? yb : line[i][1]) - 0.02; if (y - foot > 0.021 || ledge) chkFine(K, () => { chkQuad(K, P(q, l0 + 0.02, foot), P(q, l1 - 0.02, foot), P(x, l1 - 0.02, y), P(x, l0 + 0.02, y), P(k, 0, 0.5), o.end ?? K.wall); }); }   // A steep eave held in at a party side starts above the wall's top, and wall closes the gap.
  if (o.tail && front && m === 2) { const [A, B, C] = L, q = (y: number) => g + o.tail! * (B[1] - y) / (B[1] - Math.min(line[0][1], line[2][1])), R = P(B[0], g, B[1] + th); for (const [E, k] of [[A, -1], [C, 1]] as const) chkTri(K, P(E[0], g, E[1] + th), P(E[0], q(E[1]), E[1] + th), R, P(k, 0, 1), shade(c, k < 0 ? 1.03 : 0.95)); chkTri(K, P(A[0], q(A[1]), A[1] + th), P(C[0], q(C[1]), C[1] + th), R, P(0, 1, 1), shade(c, 0.92)); }
  if (o.end === null) return; const end = o.end ?? K.wall, W = [l0, l1];
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), was = Z[q < 0 ? 0 : 1], reach = (p: number) => (Math.abs(p - was) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - was)), [e, d0] = chkSink(K, k, l, line[0][0], line[m][0], yb, hi, reach), at = q < 0 ? Math.max(l + e, f + 0.01) : Math.min(l + e, g - 0.01), d = Math.max(d0, reach(at)), col = shade(end, front && q < 0 ? 1 : 0.95), lo = yb - d; W[q < 0 ? 0 : 1] = at;   // (It stays inside the roof's edge. Where it steps in from the wall below, it reaches down behind that wall, so no crack shows.)
    for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - lo > 0.01) chkTri(K, P(x0, at, lo), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - lo > 0.01) chkTri(K, P(x0, at, lo), P(x1, at, lo), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      const wins = chkFit(line, o.wins); chkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, wins, top, span); for (const h of wins) chkPane(K, K.F, -at, h, o.trim);
    }
  }
  if (o.sides !== false) for (const [i, k] of [[0, -1], [m, 1]]) { const y = line[i][1]; if (y - yb > 0.06 && (front || k < 0 || o.back !== false)) { const was = X[i ? 1 : 0], [e, d] = chkSink(K, front ? (k < 0 ? "l" : "r") : k < 0 ? "f" : "b", line[i][0], l0, l1, yb, y, (p) => (Math.abs(p - was) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - was))), x = line[i][0] + e, u = yb - d, v = Math.abs(x - L[i][0]) < 0.002 ? Math.min(y, L[i][1] - drop[i ? 1 : 0]) : y; chkQuad(K, P(x, W[0], u), P(x, W[1], u), P(x, W[1], v), P(x, W[0], v), P(k, 0, 0), shade(end, 0.95)); } }
}
export const chkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): ChkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const chkGambrel = (a: number, z: number, y: number, rise: number): ChkLine => [[a, y], [a + (z - a) * 0.17, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.17, y + rise * 0.62], [z, y]];
export const chkBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): ChkLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
// The windows `wins` made to fit under a roof's profile: each is lowered, and then made narrower, until its corners are inside.
export const chkFit = (line: ChkLine, wins: readonly ChkPane[] = []): ChkPane[] => wins.flatMap((h) => {
  const at = (t: number) => { for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; if (t <= x1 && x1 - x0 > 0.02) return y0 + (y1 - y0) * Math.max(0, t - x0) / (x1 - x0); } return line[line.length - 1][1]; }, m = (h.a + h.z) / 2;
  for (let w = (h.z - h.a) / 2; w > 0.24; w -= 0.08) { const v = Math.min(h.v, at(m - w - 0.08) - 0.14, at(m + w + 0.08) - 0.14); if (v - h.u > (h.v - h.u) * 0.7) return [{ ...h, a: m - w, z: m + w, v }]; } return [];
});
// A pane in the middle of a gable.
export const chkLoft = (m: number, w: number, u: number, v: number, k = "w"): ChkPane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
export type ChkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function chkTaper(K: ChkKit, lo: ChkQuadR, y0: number, hi: ChkQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: ChkQuadR, y: number): ChkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: ChkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; chkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: ChkPt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) chkTri(K, A[i], A[j], B[j], h, col); if (wide) chkTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) chkFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: ChkPt): ChkPt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: ChkPt, Q: ChkPt, u: number): ChkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); chkQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): ChkPt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; chkQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) chkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) chkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? CHK_AMBER : o.under, o.glow ? CHK_GLOW : undefined);
}
export const chkGrow = (R: ChkQuadR, e: number): ChkQuadR => [R[0] - e, R[1] + e, R[2] - e, R[3] + e];
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function chkHip(K: ChkKit, R: ChkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): ChkQuadR {
  const lo: ChkQuadR = [chkLo(K, R[0] - e, y, R[2] - e), chkHi(K, R[1] + e, y, R[2] - e), chkOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: ChkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  chkTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); chkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); chkFine(K, () => { chkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu"); for (const [u, v] of [[R[0], lo[0] + 0.07], [lo[1] - 0.07, R[1]]]) if (v - u < 0.15 && v > u) sbFlat(K.F, u, v, -R[3], -R[2], y - 0.004, K.wall); }); return hi;   // (Where an eave is held in at a neighbour, a ledge joins it to the wall.)
}

// ---- posts, porches, chimneys and turrets ----------------------------------------------------------------
// A square timber between two points. A thin one has no back, unless it is `full`.
export function chkBar(K: ChkKit, P: ChkPt, Q: ChkPt, th: number, c: number, full = false) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: ChkPt, i: number, j: number): ChkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as ChkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as ChkPt; if (th < 0.2 && h[1] > 1.2 && !full) continue; chkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Upright posts, clear of the way to the door: one that would stand in it moves to its edge.
export function chkPostsAt(K: ChkKit, ps: readonly number[], th: number, y0: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.03, Math.min(K.w - th / 2 - 0.03, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.02 && p < K.w - th / 2 - 0.02 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export function chkPost(K: ChkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  chkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.23 ? "flr" : "f"); chkFine(K, () => { chkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.23 ? "b" : "lr"); if (turned) chkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "fblr"); });
}
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function chkRail(K: ChkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; chkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  chkFine(K, () => { chkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); chkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); chkQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.2 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function chkRails(K: ChkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { const way: ChkPane = { a: K.pd - K.lane - 0.14, z: K.pd + K.lane + 0.14, u: 0, v: K.ky, k: "" }; for (const [a, z] of chkLess(p0, p1, [way], y + 0.1, y + 0.9)) chkRail(K, a, z, n, y, c, x); }
// Curved brackets either side of a post's head.
export function chkKnees(K: ChkKit, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { chkFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) chkTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function chkDeck(K: ChkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: ChkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? chkLess(p0, p1, [way], 0, 1) : []) chkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) chkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? chkLess(p0, p1, [way], 0, 1) : []) { chkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flrt", c); }
  chkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
export interface ChkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function chkPorch(K: ChkKit, o: ChkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = chkOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], q0 = chkLo(K, o.p0, y, no), q1 = chkHi(K, o.p1, y, no), p0 = W[0] ? 0.08 : q0 + chkInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + chkInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  const beam = c === K.post ? K.trim : c; for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    chkQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); for (const [w, P] of [[W[0], P0], [W[1], P1]] as const) if (w) chkQuad(K, [P(u), nb, y + t], [P(v), nb, y + t], [P(v), nb, z], [P(u), nb, a], [0, 1, 0], beam); if (W[0]) chkQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) chkQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) chkQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  chkFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; chkQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  chkBox(K, p0, p1, no, nw, y, y + t, beam, "flr"); if (o.lit !== false) chkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { chkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); chkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = chkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { chkPost(K, p, at, foot, y, th, c, o.turned); chkKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) chkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) chkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { chkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) chkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) chkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function chkGallery(K: ChkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = chkOut(K, y - 0.2, no), a = chkLo(K, p0, y - 0.2, f), z = chkHi(K, p1, y - 0.2, f), at = f + 0.07; chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); chkFine(K, () => chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "t", lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) chkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { chkPost(K, p, at, y + 0.02, head, th, c); chkKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = chkPostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { chkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); chkKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  chkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function chkStack(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); chkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); chkBox(K, p0 - 0.1, p1 + 0.1, chkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  chkFine(K, () => { chkBox(K, p0 - 0.1, p1 + 0.1, chkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "lrb"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.many ? 1 : 2); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big || K.many ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.14, 0.46, 0x8a4a34, 4); } });
}
export function chkPipe(K: ChkKit, p: number, n: number, y0: number, y1: number, r = 0.12) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, 0x5a5650, 5); chkFine(K, () => K.s.cone(x, y1 + 0.16, z, r * 2.3, 0.22, 0x6a5a4c, 5)); chkTop(K, y1); }
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house, which one plain wall closes from the height `shut` up. `under` is the colour of its underside where that shows.
export function chkDrum(K: ChkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; hoops?: number; trim?: number; half?: boolean; shut?: number; under?: number; lid?: number; every?: boolean; hid?: readonly [p0: number, p1: number, n: number] } = {}) {   // `lid` closes its top. It has no windows that the wall at n over p0..p1 would cut or hide (`hid`).
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): ChkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }; chkTop(K, y1);
  if (o.lid !== undefined) for (let i = 1; i < m - 1; i++) chkTri(K, at(0, 0, 1), at(i, 0, 1), at(i + 1, 0, 1), [0, 0, 1], o.lid); if (o.under !== undefined) for (let i = 1; i < m - 1; i++) chkTri(K, at(0), at(i), at(i + 1), [0, 0, -1], o.under); if (o.shut !== undefined) { let i = 0; while (Math.cos((i + 1) / m * Math.PI * 2) >= -0.3) i++; const A = at(-i - 1, 0, 1), B = at(i, 0, 1); chkQuad(K, [A[0], A[1], o.shut], [B[0], B[1], o.shut], B, A, [0, 1, 0], shade(c, 0.88)); }
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: ChkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half && face < -0.3) continue; const A = at(i - 1), B = at(i), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); chkQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) chkFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): ChkPt => { const v = at(s, q, t); return v; }; chkQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v] of o.wins ?? []) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), g = (w + 0.12) / L, H = o.hid; if (!H || Math.max(A[1], B[1]) - Math.abs(B[1] - A[1]) * (0.5 - g) < H[2] || Math.min(A[0], B[0]) + Math.abs(B[0] - A[0]) * (0.5 - g) > H[1] || Math.max(A[0], B[0]) - Math.abs(B[0] - A[0]) * (0.5 - g) < H[0]) chkPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// Its roof: a cone or, with `bell`, one that flares at the foot, with a dark underside and a spike.
export function chkCone(K: ChkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; bell?: boolean; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = o.bell ? [[r, 0], [r * 0.5, h * 0.34], [0, h]] : [[r, 0], [0, h]], at = (i: number, k: number): ChkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; chkTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: ChkPt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { chkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) chkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) chkFine(K, () => chkTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1. `back` closes its rear where it stands clear of the roof behind.
export function chkDormer(K: ChkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; chkBox(K, a, z, n, n1, y, y + h, c, o.back ? "fblr" : "flr"); chkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) chkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, back: o.back ?? false, lines: "none" }); else chkRoof(K, "N", chkGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", back: o.back ?? false, lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function chkBay(K: ChkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = chkOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = chkInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) chkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; chkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) chkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { chkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); chkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: ChkPt[] = [[a - e, n, y1], [a + k - e * 0.5, chkOut(K, y1, N - e), y1], [z - k + e * 0.5, chkOut(K, y1, N - e), y1], [z + e, n, y1]], T: ChkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; chkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); chkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); chkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); chkFine(K, () => chkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
export function chkCrest(K: ChkKit, P: ChkPt, Q: ChkPt, h = 0.5) { chkFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): ChkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) chkTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], 0x33302c); } }); }

// ---- the college's own pieces ------------------------------------------------------------------------------
// A gable whose front wall stands up past the slates under a stone coping, over the wall from a to z that ends at y. `kneel` puts a block on each shoulder, and `tip` a finial. `ax` "P" is a gable at an end of the building.
export interface ChkCopeSpec { wall?: number; k?: ChkSkin; wins?: ChkPane[]; kneel?: number; tip?: number; c?: number; back?: boolean; e0?: number; e1?: number; lift?: number; stone?: number; lines?: "seam" | "rows" | "none"; body?: number }
export function chkCoped(K: ChkKit, a: number, z: number, n0: number, n1: number, y: number, rise: number, o: ChkCopeSpec = {}) {
  const up = o.lift ?? 0.34, m = (a + z) / 2, wall = o.wall ?? K.wall, c = o.stone ?? K.stone, F = K.F, n = n0 + chkInset(K, "f", n0, a, z, y, y + rise + up), t = 0.32, sl = Math.hypot((z - a) / 2, rise) / ((z - a) / 2), h = up + 0.02, w = Math.min(0.24 * sl, h - 0.02), A = chkLo(K, a, y, n - 0.05), Z = chkHi(K, z, y, n - 0.05);
  chkRoof(K, "N", chkGable(a, z, y, rise), n + t - 0.02, n1, { fo: 0, e0: o.e0 ?? 0.2, e1: o.e1 ?? 0.2, end: wall, back: o.back ?? true, c: o.c, th: 0.12, lines: o.lines, k: "plain", wall: o.body }); chkTop(K, y + rise + up);
  chkQuad(K, [A, n, y], [A, n, y + h - w], [m, n, y + rise + h - w], [Z, n, y + h - w], [0, -1, 0], wall); chkTri(K, [A, n, y], [Z, n, y + h - w], [Z, n, y], [0, -1, 0], wall);
  for (const [e, k] of [[A, -1], [Z, 1]] as const) { chkQuad(K, [e, n - 0.05, y + h], [m, n - 0.05, y + rise + h], [m, n + t, y + rise + h], [e, n + t, y + h], [k, 0, 1], shade(c, 1.05)); chkQuad(K, [e, n - 0.05, y + h - w], [m, n - 0.05, y + rise + h - w], [m, n - 0.05, y + rise + h], [e, n - 0.05, y + h], [0, -1, 0], c);
    chkFine(K, () => { chkQuad(K, [e, n + t, y], [m, n + t, y + rise], [m, n + t, y + rise + h], [e, n + t, y + h], [0, 1, 0], shade(wall, 0.85)); if (!o.kneel) chkQuad(K, [e, n - 0.05, y - 0.02], [e, n + t, y - 0.02], [e, n + t, y + h], [e, n - 0.05, y + h], [k, 0, 0], shade(c, 0.9)); }); if (o.kneel) chkBox(K, k < 0 ? e - 0.08 : e - o.kneel + 0.08, k < 0 ? e + o.kneel - 0.08 : e + 0.08, n - 0.12, n + t + 0.04, y - 0.15, y + h + 0.16, c, "flrt"); }
  if (o.tip) chkPinnacle(K, m, n + 0.13, y + rise + h - 0.1, o.tip, 0.17, c); for (const q of chkFit(chkGable(a, z, y + 0.2, rise), o.wins)) chkPane(K, F, -n, q, K.trim);
}
// A small spire of stone on a square block.
export function chkPinnacle(K: ChkKit, p: number, n: number, y: number, h: number, r = 0.2, c = K.stone) { const [x, z] = sbPt(K.F, Math.max(r + 0.05, Math.min(K.w - r - 0.05, p)), -n); chkBox(K, p - r, p + r, n - r, n + r, y, y + h * 0.4, c, "fblr"); K.s.cone(x, y + h * 0.7, z, r * 1.75, h * 0.62, shade(c, 1.05), 4, 0, Math.PI / 4); chkTop(K, y + h); }
// A buttress of two stages with sloped stone heads, before a wall at n, `out` deep at the foot. It keeps off the entrance and out of the pavement.
export function chkButtress(K: ChkKit, p: number, n: number, y0: number, y1: number, out = 0.5, w = 0.5, c = K.wall, stone = K.stone) {
  if (y0 < K.ky && p + w / 2 > K.q0 - 0.12 && p - w / 2 < K.q1 + 0.12) return; p = Math.max(w / 2 + 0.06, Math.min(K.w - w / 2 - 0.06, p)); const ym = y0 + (y1 - y0) * 0.55, a = p - w / 2, z = p + w / 2;
  const tier = (u: number, v: number, o: number, last: boolean) => { const f = chkOut(K, u, n - o); if (n - f < 0.05) return; chkBox(K, a, z, f, n, u, v, c, "flr"); const g = last ? n : Math.min(n, f + (n - f) * 0.5), e = f - 0.04; chkQuad(K, [a - 0.03, Math.max(e, chkOut(K, v, e)), v], [z + 0.03, Math.max(e, chkOut(K, v, e)), v], [z + 0.03, g, v + 0.42], [a - 0.03, g, v + 0.42], [0, -1, 1], shade(stone, 1.05)); chkFine(K, () => { for (const k of [-1, 1]) chkTri(K, [p + k * (w / 2 + 0.03), e, v], [p + k * (w / 2 + 0.03), g, v], [p + k * (w / 2 + 0.03), g, v + 0.42], [k, 0, 0], stone); }); };
  tier(y0, ym, out, false); tier(ym, y1, out * 0.5, true);
}
// Long and short stones up a corner at p, running in by `k` (1 to the right of it, -1 to the left).
export function chkQuoins(K: ChkKit, p: number, k: 1 | -1, n: number, y0: number, y1: number, c = K.stone) { chkFine(K, () => { const h = K.big ? 0.8 : 0.56, m = sbRound((y1 - y0) / h, 2, 16); for (let i = 0; i < m; i++) { const y = y0 + (y1 - y0) * i / m, w = i % 2 ? 0.34 : 0.56, a = k > 0 ? p + 0.012 : p - w, z = k > 0 ? p + w : p - 0.012; if (y < K.ky && a < K.q1 && z > K.q0) continue; sbQ(K.F, a, z, -n + 0.026, y + 0.03, y + (y1 - y0) / m - 0.03, i % 2 ? shade(c, 0.94) : c); } }); }
// A round column with its base and capital: its middle at n.
export function chkColumn(K: ChkKit, p: number, n: number, y0: number, y1: number, r = 0.2, c = K.post, seg = 6) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, seg); chkFine(K, () => { const e = r * 1.35; chkBox(K, p - e, p + e, n - e, n + e, y0, y0 + 0.16, shade(c, 1.03), "flrt"); chkBox(K, p - e, p + e, n - e, n + e, y1 - 0.18, y1, shade(c, 1.03), K.many ? "f" : "flr"); }); chkTop(K, y1); }
// Columns evenly from p0 to p1, clear of the way to the door.
export function chkColonnade(K: ChkKit, p0: number, p1: number, m: number, n: number, y0: number, y1: number, r = 0.2, c = K.post, seg = 6) { for (const p of chkPostsAt(K, Array.from({ length: m }, (_, i) => p0 + (p1 - p0) * (m < 2 ? 0.5 : i / (m - 1))), r * 2.8, y0)) chkColumn(K, p, n, y0, y1, r, c, seg); }
// A classical gable from n0 back to n1 over an entablature at y: `h` tall, with a pale face and a round window or a blank shield.
export function chkPediment(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, o: { c?: number; face?: number; eye?: "q" | "shield" | "none"; roof?: number; beam?: number; back?: boolean } = {}) {
  const c = o.c ?? K.post, b = o.beam ?? 0.42, m = (p0 + p1) / 2; chkBox(K, p0, p1, n0, n1, y, y + b, c, o.back ? "fblru" : "flru"); chkFine(K, () => chkBox(K, p0 - 0.1, p1 + 0.1, n0 - 0.12, n1, y + b * 0.62, y + b + 0.02, shade(c, 1.04), "flrtu"));
  chkRoof(K, "N", chkGable(p0, p1, y + b, h), n0, n1, { fo: 0.16, bo: 0, e0: 0.16, e1: 0.16, th: 0.16, c: o.roof, edge: c, end: o.face ?? shade(c, 0.94), k: "plain", back: o.back ?? false, lines: "none" });
  if (o.eye === "q") chkPane(K, K.F, -n0, { a: m - h * 0.24, z: m + h * 0.24, u: y + b + h * 0.18, v: y + b + h * 0.66, k: "q" }); if (o.eye === "shield") chkShield(K, m, n0, y + b + h * 0.4, h * 0.26);
}
// A blank crest: a shield of the accent on gilt.
export function chkShield(K: ChkKit, p: number, n: number, y: number, r: number, c = K.hue) { chkFine(K, () => { for (const [e, o, col] of [[1, 0.03, CHK_GOLD], [0.76, 0.045, c]] as const) { const w = r * e, P: ChkPt[] = [[p - w, n - o, y + w], [p + w, n - o, y + w], [p + w * 0.9, n - o, y - w * 0.3], [p, n - o, y - w * 1.15], [p - w * 0.9, n - o, y - w * 0.3]]; for (let i = 1; i < 4; i++) chkTri(K, P[0], P[i], P[i + 1], [0, -1, 0], col); } }); }
// A lantern on a roof: a square or an eight-sided drum whose openings glow after dark, under a small dome, a spire or a pyramid.
export function chkCupola(K: ChkKit, p: number, n: number, y: number, r: number, o: { h?: number; cap?: "dome" | "spire" | "hip"; c?: number; roof?: number; sides?: 4 | 8; foot?: number } = {}) {
  const c = o.c ?? K.post, h = o.h ?? r * 2, m = o.sides ?? 8, cap = o.cap ?? "dome", roof = o.roof ?? 0x6fa090, f = o.foot ?? 0.5, R = m === 4 ? r * 1.2 : r; chkBox(K, p - r * 1.12, p + r * 1.12, n - r * 1.12, n + r * 1.12, y - f, y + 0.12, c, "fblrt"); chkDrum(K, p, n, R, y + 0.12, y + h, c, { sides: m });
  const [x, z] = sbPt(K.F, p, -n), A = Array.from({ length: m }, (_, i) => i / m * Math.PI * 2 + (m === 4 ? 0 : 0)); for (const [i, t] of A.entries()) { if (m === 8 && i % 2) continue; const g = R * Math.cos(Math.PI / m) + 0.03, w = R * Math.sin(Math.PI / m) * 0.62, s = Math.sin(t), q = Math.cos(t), P = (e: number, v: number): ChkPt => [p + s * g + q * e, n - q * g + s * e, v]; chkQuad(K, P(-w, y + h * 0.24), P(w, y + h * 0.24), P(w, y + h * 0.88), P(-w, y + h * 0.88), [s, -q, 0], CHK_AMBER, CHK_GLOW); }
  chkFine(K, () => chkDrum(K, p, n, R * 1.14, y + h - 0.06, y + h + 0.1, c, { sides: m })); const top = y + h + 0.1; if (cap === "dome") { K.s.lathe("chkCap", [[1, 0], [0.74, 0.67], [0, 1]], x, top, z, R * 1.1, R * 1.05, roof, 8); K.s.cone(x, top + R * 1.05 + 0.3, z, 0.07, 0.8, CHK_GOLD, 4); chkTop(K, top + R + 0.8); } else chkCone(K, p, n, R * 1.18, top, cap === "spire" ? R * 3.2 : R * 1.1, roof, { sides: m, spike: 0.6, under: false });
}
// A dome of copper or slate on a low drum, smooth, `h` tall.
export function chkDome(K: ChkKit, p: number, n: number, r: number, y: number, h: number, c: number, seg = 12) { const [x, z] = sbPt(K.F, p, -n); K.s.lathe("chkDome", [[1, 0], [0.95, 0.31], [0.81, 0.59], [0.45, 0.89], [0, 1]], x, y, z, r, h, c, seg); chkTop(K, y + h); }
// A clock on a wall at n, which glows after dark.
export function chkClock(K: ChkKit, p: number, n: number, y: number, r: number, rim = K.stone) {
  const disc = (R: number, o: number, c: number, tag?: number) => { const P = (i: number): ChkPt => { const f = (i + 0.5) / 8 * Math.PI * 2; return [p + Math.cos(f) * R, n - o, y + Math.sin(f) * R]; }; for (let i = 1; i < 7; i++) chkTri(K, P(0), P(i), P(i + 1), [0, -1, 0], c, tag); };
  chkFine(K, () => disc(r * 1.22, 0.03, rim)); disc(r, 0.05, 0xfff0c8, CHK_GLOW); chkFine(K, () => { sbQ(K.F, p - r * 0.07, p + r * 0.07, -n + 0.065, y - r * 0.1, y + r * 0.8, 0x2a2420); sbQ(K.F, p - r * 0.1, p + r * 0.55, -n + 0.078, y - r * 0.08, y + r * 0.08, 0x2a2420); });
}
// A flat top on the body from p0 to p1 and n0 to n1 behind a parapet `ph` tall with a stone cap: its front, the ends that show and its back. `teeth` cuts battlements in the front.
export function chkFlat(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number, ph: number, o: { c?: number; cap?: number; roof?: number; teeth?: boolean; k?: ChkSkin; out?: number } = {}) {
  const c = o.c ?? K.wall, cap = o.cap ?? K.stone, t = 0.28, e = o.out ?? 0.08; sbFlat(K.F, p0, p1, -n1, -n0, ph < 0.05 ? y : y + 0.03, o.roof ?? shade(K.roof, 1.1)); if (ph < 0.05) return; chkMass(K, p0, p1, n0, n0 + t, y, y + ph, c, { parts: "fblr", bare: true, k: o.k }); chkBox(K, p0 - e, p1 + e, n0 - e, n0 + t + 0.03, y + ph, y + ph + 0.14, cap, "flrt"); chkFine(K, () => chkBox(K, p0 - e, p1 + e, n0 - e, n0 + t + 0.03, y + ph, y + ph + 0.14, cap, "bu"));
  for (const [a, z] of [[p0, p0 + t], [p1 - t, p1]]) { chkBox(K, a, z, n0 + t + 0.03, n1, y, y + ph - 0.05, c, "lrbt", cap); } chkBox(K, p0 + t, p1 - t, n1 - t, n1, y, y + ph - 0.09, c, "fbt", cap);
  if (o.teeth) { const m = sbRound((p1 - p0) / 1.5, 2, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) chkBox(K, p0 + q * (i + 0.22), p0 + q * (i + 0.78), n0, n0 + t, y + ph + 0.14, y + ph + 0.62, c, "fblrt", cap); }
}
// Dark timbers on a plaster wall from p0 to p1 between two heights, as a grid with crossed braces; or in a gable with its foot at y0 and `rise` tall.
export function chkTimbers(K: ChkKit, p0: number, p1: number, n: number, y0: number, y1: number, o: { rise?: number; every?: number; clear?: readonly ChkPane[]; c?: number } = {}) {
  chkFine(K, () => { const c = o.c ?? K.dark, m = sbRound((p1 - p0) / (o.every ?? 0.95), 2, 12), mid = (p0 + p1) / 2, top = (p: number) => (o.rise ? y0 + o.rise * (1 - Math.abs(p - mid) / ((p1 - p0) / 2)) : y1), H = o.clear ?? [], bar = (a: number, z: number, u: number, v: number, e: number) => { if (!H.some((h) => h.a - 0.04 < z && h.z + 0.04 > a && h.u - 0.04 < v && h.v + 0.04 > u) && v - u > 0.12) sbQ(K.F, a, z, -n + e, u, v, c); };
    sbQ(K.F, p0, p1, -n + 0.03, y0, y0 + 0.18, c); if (!o.rise) sbQ(K.F, p0, p1, -n + 0.03, y1 - 0.18, y1, c); for (let i = 0; i <= m; i++) { const p = Math.max(p0 + 0.08, Math.min(p1 - 0.08, p0 + (p1 - p0) * i / m)), v = Math.min(top(p - 0.08), top(p + 0.08)) - (o.rise ? 0.05 : 0.18), hit = H.filter((h) => h.a - 0.04 < p + 0.08 && h.z + 0.04 > p - 0.08); if (hit.length) { bar(p - 0.08, p + 0.08, y0 + 0.18, Math.min(...hit.map((h) => h.u)) - 0.06, 0.03); bar(p - 0.08, p + 0.08, Math.max(...hit.map((h) => h.v)) + 0.06, v, 0.03); } else bar(p - 0.08, p + 0.08, y0 + 0.18, v, 0.03); }
    if (o.rise && o.rise > 2) { const y = y0 + o.rise * 0.45, w = (p1 - p0) / 2 * 0.52; if (!H.some((h) => h.u < y + 0.1 && h.v > y)) sbQ(K.F, mid - w, mid + w, -n + 0.045, y, y + 0.16, c); } });
}
// The steps, the door and what stands round it. `head` 1 is a stone case, 2 a round stone arch.
export function chkDoor(K: ChkKit, o: EntryInk = {}) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0x9a948a, 0.3);
  if (!E) { sbEntry(b, { ...sbFace(b, s, K.R, 0), n: b.n0 + K.N }, b.door - b.a0, "plain", SB_G + 3); return; }
  if (!K.open) { drawEntry(s, b, { stone, wood: K.post, wall: shade(K.wall, 0.8), hood: true, headC: K.stone, ...o }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.post, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) chkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); if (E.steps > 1) chkBox(K, K.pd - E.lane + 0.01, K.pd + E.lane - 0.01, 0.02, K.N, SB_G - 0.05, K.sill - 0.012, shade(stone, 1.05), "flrt");   // (A landing joins the steps to a door that stands back, and a porch's deck covers it.)
    chkFine(K, () => { if (b.n0 - E.out > 0.4 || E.steps < 2) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.steps < 2 ? 0.02 - K.N : E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
}
