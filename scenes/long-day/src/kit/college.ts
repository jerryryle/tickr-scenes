// What the college style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/college/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry, EntryInk } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbStrip, sbVar, sbWall, sbWalled } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";
import { HOUSE_AMBER, houseEnd, houseLess, houseOut, houseQuad, houseTop, houseTri, houseY } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine, kitLight } from "./kit.ts";

export type ChkSkin = "brick" | "stone" | "lap" | "shingle" | "batten" | "iron" | "plain";
export type ChkPt = readonly [p: number, n: number, y: number];
export type ChkLine = readonly (readonly [x: number, y: number])[];
export interface ChkPane { a: number; z: number; u: number; v: number; k: string }   // (a window: from a to z along its face and u to v up, and its letter)
interface ChkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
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
// `porch`: a recessed entrance of 1.2 m or more puts the whole ground floor back at its door, for a porch before it. Without it the recess is an opening in the front wall.
// `tight`: the walls stand on the lot's ends, as a town building's do. `wrap`: a porch may turn the corner. `h1`: the least height of the ground floor's ceiling over the ground.
export function chkStart(b: Building, s: Batch, rnd: Rand, o: { porch?: boolean; wrap?: boolean; tight?: boolean; h1?: number; fh?: number; big?: boolean } = {}): ChkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.9, door + 0.9];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!o.porch && !!E && E.kind === ENTRY.recess && E.n - b.n0 > 1.15, room = Math.max(0, b.n0 - 0.12);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? (o.tight ? 0.06 : 0.34) : o.wrap && w > 10.5 ? 1.55 : o.tight ? 0 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), N = open ? E!.n - b.n0 : 0, pale = kitLight(b.wall) > 0.6;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: Math.max(ky + 0.24, SB_G + (o.h1 ?? 0)), fh: o.fh ?? 3, ends, left, room, planes: [], big: o.big ?? w > 18, many: b.floors * w > 24, skin: b.mat === "brick" ? "brick" : b.mat === "stone" ? "stone" : b.mat === "wood" ? "lap" : b.mat === "metal" ? "iron" : "plain", shakes: true, sash: Mi(61, 2),
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.trim, 0.5), dark: 0x4a3428, post: pale ? shade(b.trim, 1.04) : lerpColor(b.trim, 0xf6f0e0, 0.55), stone: lerpColor(b.trim, 0xd8cdb4, 0.35), red: b.mat === "brick" ? shade(b.wall, 0.86) : 0x9c4a36, iron: 0x2a2e30 };
}
// (A piece before the front line, at n, keeps 5 cm in from a neighbour's end.)
export const chkLo = (K: ChkKit, p: number, y = 9, n = 0) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : n < -0.02 ? 0.055 : 0.013), chkHi = (K: ChkKit, p: number, y = 9, n = 0) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : n < -0.02 ? -0.055 : -0.013));

// ---- faces -------------------------------------------------------------------------------------------
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const chkGlow = (K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { p0 = chkLo(K, p0, y, n0); p1 = chkHi(K, p1, y, n0); if (p1 - p0 > 0.2 && n1 - n0 > 0.1) houseQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], HOUSE_AMBER, KIT_SHINE); };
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
  const F = K.F, A = p0, Z = p1; n0 = houseOut(K, y0, n0); p0 = chkLo(K, p0, y0, n0); p1 = chkHi(K, p1, y0, n0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const T: Record<string, number> = {}; const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + chkInset(K, k, at, a, z, u - (T[k] = chkTuck(K, k, at, a, z, u)), v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1); const y = (at: number, end: number, own: number) => (y0 > 1 && n0 > -0.02 && Math.abs(own - end) < 0.02 && Math.abs(at - end) > 0.004 ? y0 - 0.1 : y0);   // (A side held in at a neighbour reaches down behind the wall below it.)
  if (y0 > 1 && n0 < -0.02 && n1 > K.N + 0.6) kitFine(K, () => { for (const [u, v, q] of [[Math.max(0, A), p0, "l"], [p1, Math.min(K.w, Z), "r"]] as const) if (parts.includes(q) && v - u > 0.004 && v - u < 0.2) sbFlat(F, u, v, -n1, -Math.max(n0, K.N), y0 - 0.01, shade(c, 0.9)); });   // (One that overhangs the front has a ledge there.)
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0 - T.f, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, Math.min(y(p0, 0, A), y0 - T.l), y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, Math.min(y(p1, K.w, Z), y0 - T.r), y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
function chkClad(K: ChkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: ChkSkin, H: readonly ChkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "brick" || k === "stone" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of houseLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  kitFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : 0.78 * big), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "iron") { const n = sbRound(L / (side ? 3.2 * far : 1.05 * big), 1, 16); for (let i = 0; i < n; i++) up(t0 + L * (i + 0.5) / n, L / n * 0.17, 0.014, shade(c, 0.9)); if (!K.big) for (let y = y0 + 1.9; y < y1 - 0.6; y += 1.9) row(y - 0.025, y + 0.025, 0.021, shade(c, 0.7)); }
    if (k === "lap") { const q = 0.5 * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.78)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, Math.min(y1 - 0.02, y + (side ? 0.6 : 0.38)), 0.014, shade(c, 0.86));
  });
}

// ---- what is seen in the windows ---------------------------------------------------------------------------
export const CHK_GOODS = (v: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, v), 8, 24, 120, 104];
export const chkRolls = (K: ChkKit, at: number) => (i: number) => K.M(300 + at * 41 + i);
// The displays: books open on stands, gowns, a globe, cafe tables, pennants, plants, and balls under a jersey. One shop in three has one, in every other
// bay, and it is the same one throughout the shop.
const CHK_SHOWS = 7;
export const chkShows = (K: ChkKit, j: number) => { const k = K.Mi(91, CHK_SHOWS * 3); return k < CHK_SHOWS && j % 2 === 0 ? k : -1; };
// A box of flowers under the sill of one window in ten of a small house. `m` is the window's middle, `e` half its width and `at` its number.
function chkHome(K: ChkKit, F: SbFace, m: number, e: number, o: number, u: number, v: number, at: number) {
  const R = chkRolls(K, 90 + at), n = Math.min(o + 0.2, F.high - 0.02); if (K.many || K.big || R(0) > 0.1 || v - u < 1 || u < SB_LOW + 0.35 || n < o + 0.12) return;
  sbQ(F, m - e, m + e, n, u - 0.16, u + 0.06, 0x6a4a34); sbQ(F, m - e, m + e, n - 0.014, u + 0.06, u + 0.26, 0x4f7f48); for (const s of [-0.6, 0.05, 0.65]) sbQ(F, m + e * s - 0.09, m + e * s + 0.09, n + 0.012, u + 0.08, u + 0.24, R(1) < 0.5 ? 0xd84a50 : 0xf0c850);
}

// ---- windows and walls ---------------------------------------------------------------------------------
// A window is a picture cropped from the facade atlas, its frame and its lintel in it. By letter: "w" a sash, "t" a tall one, "c" small panes under a pediment, "a" a round head, "o" a lancet,
// "O" two lancets under one head, "p" a pair, "s" a small one, "e" a wide arch of steel panes. These are drawn by chkPane: "m" a stone cross with leaded lights, "q" a round window, "h" a band of
// glass under the ceiling, "g" glass from floor to ceiling, "b" the same as a window of its own beside a "g", "y" a tall slot of glass, "l" louvres, "x" a sash between shutters.
type ChkPic = readonly [crop: SbCrop, half: number, foot: number, head: number];   // (its half width, and how far it stands from the floor and under the ceiling, for a storey of 3 m)
const chkCrops = (K: ChkKit): Record<string, ChkPic> => {
  const red = K.skin === "brick", sash: SbCrop = red ? [[FACADE.VICT_SASH, 37, 14, 91, 106], [sbVar(FACADE.VICT_SASH, 1), 37, 4, 91, 106]][K.sash] as unknown as SbCrop : [[sbVar(FACADE.VICT_SASH, 2), 37, 10, 91, 105], [sbVar(FACADE.VICT_GRAND, 3), 34, 17, 94, 110]][K.sash] as unknown as SbCrop;
  return { w: [sash, 0.6, 0.7, 0.35], t: [sash, 0.64, 0.4, 0.3], c: [[sbVar(FACADE.VICT_GRAND, 1), 33, 3, 95, 109], 0.72, 0.6, 0.22], a: [[sbVar(FACADE.VICT_GRAND, 2), 38, 8, 92, 110], 0.64, 0.55, 0.25], o: [[sbVar(FACADE.VICT_GOTHIC, 2), 38, 9, 90, 114], 0.6, 0.45, 0.2],
    O: [[FACADE.VICT_GOTHIC, 28, 16, 98, 111], 0.98, 0.5, 0.22], p: [red ? [sbVar(FACADE.BRICK, 2), 12, 24, 116, 98] : [sbVar(FACADE.PUNCHED, 2), 14, 24, 114, 98], 1.15, 0.75, 0.45], s: [sash, 0.44, 1.05, 0.5], e: [[FACADE.VICT_MILL, 17, 7, 111, 106], 1.35, 0.5, 0.2] };
};
export function chkPane(K: ChkKit, F: SbFace, o: number, h: ChkPane, trim = K.trim, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  const crop = chkCrops(K)[k === "x" ? "w" : k];
  if (crop) {
    sbPic(F, a, z, o + 0.03, u, v, crop[0], K.wall, K.cell++); if (plain) return; const at = K.cell;
    kitFine(K, () => { const c = shade(trim, 1.02), e = u - 0.1 < SB_LOW ? Math.max(o + 0.042, Math.min(o + 0.1, F.low)) : o + 0.1; sbQ(F, a - 0.06, z + 0.06, e, u - 0.1, u + 0.03, c); if (!K.many) sbFlat(F, a - 0.06, z + 0.06, o, e, u + 0.03, shade(c, 1.06)); if (k === "w" || k === "t") { sbQ(F, a - 0.1, z + 0.1, o + 0.05, v - 0.1, v + 0.12, c); if (!K.many) sbQ(F, m - 0.1, m + 0.1, o + 0.062, v - 0.14, v + 0.2, shade(c, 1.06)); }
      if (k === "x") for (const [p, q] of [[a - 0.46, a - 0.04], [z + 0.04, z + 0.46]]) sbQ(F, p, q, o + 0.045, u + 0.1, v - 0.12, K.hue); if ("wtx".includes(k)) chkHome(K, F, m, (z - a) / 2, o + 0.03, u, v, at); });
    return;
  }
  if (k === "q") {   // a round window
    const r = Math.min(z - a, v - u) / 2, y = (u + v) / 2, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), disc = (R: number, e: number, c: number, tag?: number) => { const P = (i: number): [number, number, number] => { const f = (i + 0.5) / 8 * Math.PI * 2, [x, q] = sbPt(F, m + Math.cos(f) * R, o + e); return [x, y + Math.sin(f) * R, q]; }; if (tag) K.s.aux.set(0, 0, tag); for (let i = 1; i < 7; i++) K.s.tri(...P(0), ...P(i), ...P(i + 1), c, [H[0] - O[0], 0, H[1] - O[1]], !!tag); K.s.aux.set(0, 0, -1); };
    kitFine(K, () => disc(r + 0.16, 0.03, trim)); disc(r, 0.045, 0x4a5a6c, K.cell++ % 3 ? KIT_SHINE : undefined); kitFine(K, () => { sbQ(F, m - 0.04, m + 0.04, o + 0.06, y - r * 0.92, y + r * 0.92, trim); sbQ(F, m - r * 0.92, m + r * 0.92, o + 0.072, y - 0.04, y + 0.04, trim); }); return;
  }
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, shade(K.dark, 0.8)); kitFine(K, () => { for (let y = u + 0.2; y < v - 0.1; y += Math.max(0.3, (v - u) / 7)) sbQ(F, a + 0.04, z - 0.04, o + 0.058, y, y + 0.1, shade(K.dark, 1.3)); }); return; }
  const glass = k === "g" || k === "h" || k === "b" || k === "y", c = glass ? 0x2f3436 : trim, rooms = glass && k !== "y" ? sbRound((z - a) / (K.big ? 5 : 3.6), 1) : 1; kitFine(K, () => sbQ(F, a - 0.1, z + 0.1, o + 0.03, u - 0.08, v + 0.1, c));
  for (let i = 0; i < rooms; i++) { const t0 = a + (z - a) * i / rooms, t1 = a + (z - a) * (i + 1) / rooms; sbPic(F, t0, t1, o + 0.045, u, v, KIT_LIGHT, 0xffffff, K.cell++); } K.cell++;
  if (!plain) kitFine(K, () => {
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
    if (door && u < K.ky) { if (run.includes(k)) { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let g = m; const r = e + (k === "x" ? 0.5 : 0.1); if (g + r > keep.a && g - r < keep.z) g = g < K.pd ? keep.a - r : keep.z + r; if (g - r < t0 + 0.05 || g + r > t1 - 0.05 || out.some((q) => q.z + 0.2 > g - r && q.a - 0.2 < g + r)) continue; out.push({ a: g - e, z: g + e, u, v, k }); continue; }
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
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { const A = p0, Z = p1; if (K.ends[0] !== "street") p0 = Math.max(p0, 0.06); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.06); if (y0 > 1) for (const [u, v, x, i, k] of [[A, p0, A, p0, -1], [p1, Z, Z, p1, 1]] as const) if (v - u > 0.01 && K.planes.some((q) => q.k === (k < 0 ? "l" : "r") && Math.abs(q.at - x) < 0.015 && Math.abs(q.v - y0) < 0.1 && q.z > K.N + 1)) kitFine(K, () => { const n = Math.max(n0, K.N), y = Math.min(y1, y0 + 0.6); houseQuad(K, [x, n, y0 - 0.02], [x, n1, y0 - 0.02], [i, n1, y], [i, n, y], [k, 0, 0], shade(c, 0.905)); houseTri(K, [x, n1, y0 - 0.02], [i, n1, y0 - 0.02], [i, n1, y], [0, 1, 0], shade(c, 0.93)); }); }   // (It keeps off a neighbour. Where the wall below does not, a steep strip in the wall's own colour joins the two.)
  if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = chkTile(k), F = K.F, rows = o.rows ?? 1, H = (y1 - y0) / rows, tu = (L: number) => sbRound(L / 3.4, 1), tv = sbRound((y1 - y0) / 3.4, 1);
  const set = (f: SbFace, at: number, fr: string, t0: number, t1: number, door: boolean, plain: boolean): ChkPane[] => {   // the windows of one face
    const own = (L: ChkPane[]) => (f !== F || !o.past ? L : L.flatMap((h) => { const v = houseLess(h.a, h.z, o.past!.map(([a, z]) => ({ a: a - 0.12, z: z + 0.12, u: 0, v: 99, k: "" })), h.u, h.v); return v.length === 1 && v[0][0] === h.a && v[0][1] === h.z ? [h] : "ghb".includes(h.k) ? v.filter(([a, z]) => z - a > 1.1).map(([a, z]) => ({ ...h, a, z })) : []; })), first = own(chkPanes(K, fr, t0, t1, y0, y0 + H, door)), C = chkCrops(K), up = rows > 1 ? own(chkPanes(K, fr, t0, t1, y0 + H, y0 + 2 * H, false)) : [], all = [...first]; for (const h of first) if (rows < 2 || door || !C[h.k] || plain) chkPane(K, f, at, h, o.trim, plain);
    if (rows > 1) for (const h of door || plain ? up : up.filter((q) => C[q.k])) { const q = C[h.k]; if (q) { const n = door || plain ? rows - 1 : rows, e = (h.z - h.a) / 2 + 0.04, m = (h.a + h.z) / 2, y = y1 - n * H; sbStrip(f, m - e, m + e, at + 0.03, y, H, n, q[0][0], q[0][1] - 1, q[0][3] + 1, c, K.cell++); if (!plain) kitFine(K, () => { for (let i = 0; i < n; i++) { const v = y + H * (i + 1 - (q[0][2] - 2) / 128), l = y + H * (i + 1 - q[0][4] / 128); if ("wtx".includes(h.k)) chkHome(K, f, m, e, at + 0.03, l, v, K.cell * 7 + i); if ("wt".includes(h.k)) sbQ(f, m - e - 0.06, m + e + 0.06, at + Math.min(0.07, v < SB_LOW + 0.16 ? Math.max(0.05, f.low) : 1), v - 0.16, v + 0.06, o.trim ?? K.trim); sbQ(f, m - e - 0.04, m + e + 0.04, at + (l < SB_LOW + 0.08 ? Math.max(0.05, Math.min(0.09, f.low)) : 0.09), l - 0.08, l + 0.05, o.trim ?? K.trim); } }); for (let i = 0; i < n; i++) all.push({ ...h, u: y + H * i + 0.3, v: y + H * (i + 1) - 0.2 }); } }
    if (rows > 1) for (let r = 1; r < rows; r++) for (const h of up) if (!C[h.k]) { const g = { ...h, u: h.u + (r - 1) * H, v: h.v + (r - 1) * H }; chkPane(K, f, at, g, o.trim, plain); all.push(g); }
    return all;
  };
  const T: Record<string, number> = {}, own = (k: string, at: number, u: number, v: number) => { if (!parts.includes(k)) return 0; const t = chkTuck(K, k, at, u, v, y0, 0.004), in0 = k === "f" ? n0 > K.N + 0.1 : k === "b" && n1 < K.d - 0.1, [e, d] = chkSink(K, k, at, u, v, y0, y1, (p) => (y0 < 1 ? 0 : Math.max(t, p !== at ? 0.1 : in0 ? 0.05 : 0))); T[k] = d; return e; }, e0 = own("f", n0, p0, p1); n0 += e0; const e1 = own("b", n1, p0, p1); n1 += e1; const X = [p0 + own("l", p0, n0, n1), p1 + own("r", p1, n0, n1)];   // (A wall that steps in from the wall below it reaches down behind that wall, so no crack shows.)
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1 && p0 < K.pd && p1 > K.pd, cut = door && !K.open ? entryCut(K.b) : null, ns = door ? K.N : n0, q = (t0: number, t1: number, u: number, v: number) => { if (t1 - t0 > 0.01 && v - u > 0.01) sbQ(F, t0, t1, -ns, u, v, c, tile, (t0 - p0) / 3.4, (t1 - t0) / 3.4, (u - y0) / 3.4, (v - u) / 3.4); };
    if (cut) { const l = K.pd - (cut.a1 - cut.a0) / 2 + 0.01, r = K.pd + (cut.a1 - cut.a0) / 2 - 0.01, v = Math.min(y1, cut.y1 - 0.01); q(X[0], l, y0, y1); q(r, X[1], y0, y1); q(l, r, v, y1); } else sbQ(F, X[0], X[1], -ns, y0 - T.f, y1, c, tile, 0, tu(p1 - p0), 0, tv);
    const all = set(F, -ns, o.fr ?? ".", o.lay?.[0] ?? p0, o.lay?.[1] ?? p1, door, false), holes = door ? [...all, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : all; if (!o.bare) chkClad(K, F, X[0], X[1], y0, y1, -ns, c, k, holes);
    if (o.band) for (let r = 1; r <= rows; r++) if (y0 + H * r < y1 + 0.01) chkCourse(K, p0, p1, n0, y0 + H * r - 0.12, 0.24, 0.07, o.trim ?? K.trim);
    if (!o.bare && (k === "lap" || k === "batten" || k === "shingle") && tall) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -ns + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), x = X[e], at = e ? x - K.w : -x, by = o.by ?? 0.3, edge = e ? p1 > K.z - by : p0 < K.a + by, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0, w0 = Math.max(n0, o.from?.[e] ?? n0), wl = n1 - w0;
    const fr = !edge ? "." : fl === "street" ? o.sd ?? (tall ? chkRep("w", sbRound(wl / 3.6, 1, 4)) : ".") : !party && tall && wl > 4 ? ".w.w." : ".";
    sbWall(S, n0, at, n1, at, 0, 1, y0 - T[e ? "r" : "l"], y1, shade(c, 0.95), tile, 0, tu(len), 0, tv); const all = fr === "." ? [] : fl === "street" ? set(S, at, fr, w0, n1, false, false) : []; if (fl !== "street" && fr !== ".") kitFine(K, () => all.push(...set(S, at, fr, w0, n1, false, true)));
    if (!party && !o.bare) chkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, all); if (o.band && fl === "street" && edge) for (let r = 1; r <= rows; r++) sbQ(S, n0, n1, at + 0.055, y0 + H * r - 0.12, y0 + H * r + 0.12, o.trim ?? K.trim);
  }
  if (parts.includes("b")) { sbWall(F, X[0], -n1, X[1], -n1, 0, -1, y0 - T.b, y1, shade(c, 0.93), tile, 0, tu(p1 - p0), 0, tv); if (tall && n1 > K.d - 1) kitFine(K, () => { const B: SbFace = { ...F, n: F.n + n1, on: 1, which: 3 }, q = sbRound((p1 - p0) / (K.big ? 6 : 4), 1, 6); set(B, 0, o.bk ?? "w".repeat(q), p0, p1, false, true); }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}
// A course of stone along a front at y, `h` tall and `out` proud, kept off the entrance.
export function chkCourse(K: ChkKit, p0: number, p1: number, n: number, y: number, h: number, out: number, c = K.trim, far = false) {
  const f = () => { for (const [a, z] of y < K.ky ? houseLess(p0, p1, [{ a: K.q0 - 0.05, z: K.q1 + 0.05, u: 0, v: K.ky, k: "" }], y, y + h) : [[p0, p1]]) if (z - a > 0.15) chkBox(K, a, z, n - out, n, y, y + h, c, K.many ? "ft" : "ftu"); }; if (far) f(); else kitFine(K, f);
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
  const eave = Math.min(...line.map((q) => q[1])); if (front) { const at = houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)), q = [chkLo(K, line[0][0], eave, at), chkHi(K, line[m][0], eave, at)]; line = line.map(([x, y], i) => [i ? (i === m ? Math.min(x, q[1]) : x) : Math.max(x, q[0]), y] as const); L[0][0] = line[0][0]; L[m][0] = line[m][0]; } else { l0 = chkLo(K, l0, eave, line[0][0]); l1 = chkHi(K, l1, eave, line[0][0]); } let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : chkLo(K, l0 - (o.fo ?? 0.35), eave, line[0][0] - (o.e0 ?? 0.4)), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : chkHi(K, l1 + (o.bo ?? 0.35), eave, line[0][0] - (o.e0 ?? 0.4));
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? chkLo(K, x - e, y - 0.3, f) : chkHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && (x2 - x) * k > 0) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  const drop = [0, 0]; { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += chkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += chkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const t = chkTuck(K, k, x, f, g, y), [e, d] = chkSink(K, k, x, f, g, y, y + th, (p) => (p === x ? t : Math.max(t, 0.1))); drop[i ? 1 : 0] = d; L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; for (const q of [1, -1]) houseQuad(K, P(x0, f, lo), P(x0, g, lo), P(x0, g, hi), P(x0, f, hi), P(-dy * q, 0, 0), o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...houseEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; chkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); houseQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    houseQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    kitFine(K, () => { houseQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) kitFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); houseQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") kitFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; houseQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const u0 = (line[i][0] - x0) / dx, u1 = (line[i + 1][0] - x0) / dx, n = sbRound(len * (u1 - u0) / 0.75, 2, 7), e = 0.045 / len; for (let j = 0; j <= n; j++) { const u = u0 + (u1 - u0) * j / n; if (u * len > 0.2 && (1 - u) * len > 0.2) houseQuad(K, at(u - e, f, 0.02), at(u + e, f, 0.02), at(u + e, g, 0.02), at(u - e, g, 0.02), h, shade(col, 0.8)); } }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], strip = () => houseQuad(K, P(x, f, y - drop[i ? 1 : 0]), P(x, g, y - drop[i ? 1 : 0]), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if (front) kitFine(K, strip); else strip();
    const q = X[i ? 1 : 0], ledge = (x - q) * k < -0.004 && Math.abs(x - q) < 0.2, foot = (ledge && line[i][1] - yb < 0.3 ? yb : line[i][1]) - 0.02; if (y - foot > 0.021 || ledge) kitFine(K, () => { houseQuad(K, P(q, l0 + 0.02, foot), P(q, l1 - 0.02, foot), P(x, l1 - 0.02, y), P(x, l0 + 0.02, y), P(k, 0, 0.5), o.end ?? K.wall); }); }   // A steep eave held in at a party side starts above the wall's top, and wall closes the gap.
  if (o.tail && front && m === 2) { const [A, B, C] = L, q = (y: number) => g + o.tail! * (B[1] - y) / (B[1] - Math.min(line[0][1], line[2][1])), R = P(B[0], g, B[1] + th); for (const [E, k] of [[A, -1], [C, 1]] as const) houseTri(K, P(E[0], g, E[1] + th), P(E[0], q(E[1]), E[1] + th), R, P(k, 0, 1), shade(c, k < 0 ? 1.03 : 0.95)); houseTri(K, P(A[0], q(A[1]), A[1] + th), P(C[0], q(C[1]), C[1] + th), R, P(0, 1, 1), shade(c, 0.92)); }
  if (o.end === null) return; const end = o.end ?? K.wall, W = [l0, l1];
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), was = Z[q < 0 ? 0 : 1], reach = (p: number) => (Math.abs(p - was) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - was)), [e, d0] = chkSink(K, k, l, line[0][0], line[m][0], yb, hi, reach), at = q < 0 ? Math.max(l + e, f + 0.01) : Math.min(l + e, g - 0.01), d = Math.max(d0, reach(at)), col = shade(end, front && q < 0 ? 1 : 0.95), lo = yb - d; W[q < 0 ? 0 : 1] = at;   // (It stays inside the roof's edge. Where it steps in from the wall below, it reaches down behind that wall, so no crack shows.)
    for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - lo > 0.01) houseTri(K, P(x0, at, lo), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - lo > 0.01) houseTri(K, P(x0, at, lo), P(x1, at, lo), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      const wins = chkFit(line, o.wins); chkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, wins, top, span); for (const h of wins) chkPane(K, K.F, -at, h, o.trim);
    }
  }
  if (o.sides !== false) for (const [i, k] of [[0, -1], [m, 1]]) { const y = line[i][1]; if (y - yb > 0.06 && (front || k < 0 || o.back !== false)) { const was = X[i ? 1 : 0], [e, d] = chkSink(K, front ? (k < 0 ? "l" : "r") : k < 0 ? "f" : "b", line[i][0], l0, l1, yb, y, (p) => (Math.abs(p - was) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - was))), x = line[i][0] + e, u = yb - d, v = Math.abs(x - L[i][0]) < 0.002 ? Math.min(y, L[i][1] - drop[i ? 1 : 0]) : y; houseQuad(K, P(x, W[0], u), P(x, W[1], u), P(x, W[1], v), P(x, W[0], v), P(k, 0, 0), shade(end, 0.95)); } }
}
// The windows `wins` made to fit under a roof's profile: each is lowered, and then made narrower, until its corners are inside.
export const chkFit = (line: ChkLine, wins: readonly ChkPane[] = []): ChkPane[] => wins.flatMap((h) => {
  const at = (t: number) => { for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; if (t <= x1 && x1 - x0 > 0.02) return y0 + (y1 - y0) * Math.max(0, t - x0) / (x1 - x0); } return line[line.length - 1][1]; }, m = (h.a + h.z) / 2;
  for (let w = (h.z - h.a) / 2; w > 0.24; w -= 0.08) { const v = Math.min(h.v, at(m - w - 0.08) - 0.14, at(m + w + 0.08) - 0.14); if (v - h.u > (h.v - h.u) * 0.7) return [{ ...h, a: m - w, z: m + w, v }]; } return [];
});

// ---- posts, porches, chimneys and turrets ----------------------------------------------------------------
export function chkPost(K: ChkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  chkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.23 ? "flr" : "f"); kitFine(K, () => { chkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.23 ? "b" : "lr"); if (turned) chkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "fblr"); });
}
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function chkRail(K: ChkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; chkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  kitFine(K, () => { chkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); chkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); houseQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.2 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function chkStack(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); chkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); chkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  kitFine(K, () => { chkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "lrb"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.many ? 1 : 2); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big || K.many ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.14, 0.46, 0x8a4a34, 4); } });
}
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house, which one plain wall closes from the height `shut` up. `under` is the colour of its underside where that shows.
export function chkDrum(K: ChkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; hoops?: number; trim?: number; half?: boolean; shut?: number; under?: number; lid?: number; every?: boolean; hid?: readonly [p0: number, p1: number, n: number] } = {}) {   // `lid` closes its top. It has no windows that the wall at n over p0..p1 would cut or hide (`hid`).
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): ChkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }; houseTop(K, y1);
  if (o.lid !== undefined) for (let i = 1; i < m - 1; i++) houseTri(K, at(0, 0, 1), at(i, 0, 1), at(i + 1, 0, 1), [0, 0, 1], o.lid); if (o.under !== undefined) for (let i = 1; i < m - 1; i++) houseTri(K, at(0), at(i), at(i + 1), [0, 0, -1], o.under); if (o.shut !== undefined) { let i = 0; while (Math.cos((i + 1) / m * Math.PI * 2) >= -0.3) i++; const A = at(-i - 1, 0, 1), B = at(i, 0, 1); houseQuad(K, [A[0], A[1], o.shut], [B[0], B[1], o.shut], B, A, [0, 1, 0], shade(c, 0.88)); }
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: ChkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half && face < -0.3) continue; const A = at(i - 1), B = at(i), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); houseQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) kitFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): ChkPt => { const v = at(s, q, t); return v; }; houseQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v] of o.wins ?? []) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), g = (w + 0.12) / L, H = o.hid; if (!H || Math.max(A[1], B[1]) - Math.abs(B[1] - A[1]) * (0.5 - g) < H[2] || Math.min(A[0], B[0]) + Math.abs(B[0] - A[0]) * (0.5 - g) > H[1] || Math.max(A[0], B[0]) - Math.abs(B[0] - A[0]) * (0.5 - g) < H[0]) chkPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}

// ---- the college's own pieces ------------------------------------------------------------------------------
// A round column with its base and capital: its middle at n.
export function chkColumn(K: ChkKit, p: number, n: number, y0: number, y1: number, r = 0.2, c = K.post, seg = 6) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, seg); kitFine(K, () => { const e = r * 1.35; chkBox(K, p - e, p + e, n - e, n + e, y0, y0 + 0.16, shade(c, 1.03), "flrt"); chkBox(K, p - e, p + e, n - e, n + e, y1 - 0.18, y1, shade(c, 1.03), K.many ? "f" : "flr"); }); houseTop(K, y1); }
// The steps, the door and what stands round it. `head` 1 is a stone case, 2 a round stone arch.
export function chkDoor(K: ChkKit, o: EntryInk = {}) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0x9a948a, 0.3);
  if (!E) { sbEntry(b, { ...sbFace(b, s, K.R, 0), n: b.n0 + K.N }, b.door - b.a0, "plain", SB_G + 3); return; }
  if (!K.open) { drawEntry(s, b, { stone, wood: K.post, wall: shade(K.wall, 0.8), hood: true, headC: K.stone, ...o }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.post, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) chkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); if (E.steps > 1) chkBox(K, K.pd - E.lane + 0.01, K.pd + E.lane - 0.01, 0.02, K.N, SB_G - 0.05, K.sill - 0.012, shade(stone, 1.05), "flrt");   // (A landing joins the steps to a door that stands back, and a porch's deck covers it.)
    kitFine(K, () => { if (b.n0 - E.out > 0.4 || E.steps < 2) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.steps < 2 ? 0.02 - K.N : E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
}
// The walls of a house of `f` storeys over p0..p1 and n0..n1: the ground floor's windows by `lo`, the others' by `hi`, up to `top`.
export function chhBody(K: ChkKit, p0: number, p1: number, n0: number, n1: number, lo: string, hi: string, top: number, o: ChkSpec & { c?: number; c2?: number; f?: number; low?: ChkSpec } = {}) {
  const f = o.f ?? K.b.floors, c = o.c ?? K.wall; chkMass(K, p0, p1, n0, n1, SB_G, f > 1 ? K.h1 : top, c, { ...o, ...o.low, fr: lo }); if (f > 1) chkMass(K, p0, p1, n0, n1, K.h1, top, o.c2 ?? c, { ...o, fr: hi, rows: f - 1 });
}
// Chimneys at the places `at`, each [p, n], from y0 to y1.
export const chhStacks = (K: ChkKit, at: readonly (readonly [number, number])[], y0: number, y1: number, w = 0.95, pots = 2, c = K.red) => { for (const [p, n] of at) chkStack(K, p, p + w, n, n + w * 0.9, y0, y1, c, { pots, cap: K.stone }); };
// A letter for each `pitch` metres of a wall `L` long, from `lo` to `hi` times.
export const chhRow = (L: number, k: string, pitch = 2.5, lo = 1, hi = 6) => k.repeat(sbRound(L / pitch, lo, hi));

// ---- pieces ------------------------------------------------------------------------------------------------
// The storeys over the ground floor, from y0 up to y1. An end on a street takes the letter of the front's windows.
export function chsUp(K: ChkKit, fr: string, o: ChkSpec & { p0?: number; p1?: number; n?: number; d?: number; y0?: number; y1?: number; c?: number } = {}) {
  const y0 = o.y0 ?? K.h1, y1 = o.y1 ?? houseY(K, K.b.floors); const n = o.n ?? 0, d = o.d ?? K.d, k = /[a-zO]/.exec(fr)?.[0] ?? "w"; if (y1 - y0 > 0.3) chkMass(K, o.p0 ?? K.a, o.p1 ?? K.z, n, d, y0, y1, o.c ?? K.wall, { fr, sd: y1 - y0 < 2 ? "." : chkRep(k, sbRound((d - n) / 4, 1, 4)), rows: Math.max(1, Math.round((y1 - y0) / K.fh)), ...o });
}
// Where the piers of a row stand so that the door is in the middle of a bay: the bays are about `q` wide, and those at the ends take what is left.
export function chsBays(K: ChkKit, p0: number, p1: number, q: number): number[] {
  const g = Math.max(q, 2 * K.lane + 1), l = K.pd - g / 2, r = K.pd + g / 2, out = [p0, p1], fill = (a: number, z: number) => { const n = sbRound((z - a) / q, 1, 7); if (z - a > 0.9) for (let i = 0; i <= n; i++) out.push(a + (z - a) * i / n); }; fill(p0, l); fill(r, p1); if (l - p0 <= 0.9 && l > p0) out.push(p0); return [...new Set(out)].sort((x, y) => x - y).filter((v, i, A) => !i || v - A[i - 1] > 0.05);
}
// Glass on a wall at n that fills an outline from y0 up to `drop` under it, in panes about `every` metres wide between bars of colour c.
export function chsGlaze(K: ChkKit, line: ChkLine, n: number, y0: number, drop: number, every: number, c: number) {
  const a = line[0][0] + 0.12, z = line[line.length - 1][0] - 0.12, m = sbRound((z - a) / every, 2, 12), top = (t: number) => { for (let i = 1; i < line.length; i++) if (t <= line[i][0]) { const [p, q] = [line[i - 1], line[i]]; return p[1] + (q[1] - p[1]) * (t - p[0]) / Math.max(0.001, q[0] - p[0]) - drop; } return line[line.length - 1][1] - drop; };
  const at = [...new Set([...Array.from({ length: m + 1 }, (_, i) => a + (z - a) * i / m)])];
  for (let i = 1; i < at.length; i++) { const [p, q] = [at[i - 1], at[i]], u = top(p + 0.02), v = top(q - 0.02), lo = Math.min(u, v), hi = Math.max(u, v); if (lo - y0 > 0.35) { sbPic(K.F, p, q, -n + 0.03, y0, lo, KIT_LIGHT, 0xffffff, K.cell + (i >> 1)); } const b0 = Math.max(lo, y0); if (hi - b0 > 0.08) houseTri(K, [p, n - 0.03, b0], [q, n - 0.03, b0], [u > v ? p : q, n - 0.03, hi], [0, -1, 0], 0x33485c); }
  K.cell += m; kitFine(K, () => { for (const t of at.slice(1, -1)) if (top(t) - y0 > 0.2) sbQ(K.F, t - 0.05, t + 0.05, -n + 0.055, y0, top(t), c); chkBox(K, a, z, n - 0.1, n, y0 - 0.12, y0 + 0.02, c, "ftu"); });
}
export interface ChtKit extends ChkKit { f: number; top: number; m: number; x: (t: number) => number; base: boolean; pale: number }   // (`f`: storeys; `top`: the main walls' top; `m`: the front's middle; `pale`: the wall mixed with stone)
// A part of the building from p0 to p1 and n0 to n1, up to `top`: its ground floor's windows by `lo` where it has no base, and the others' by `hi`.
export function chtWing(K: ChtKit, p0: number, p1: number, n0: number, n1: number, top: number, lo: string, hi: string, o: ChkSpec & { c?: number; c2?: number; n?: number } = {}) {
  if (p1 - p0 < 0.3) return; if (p1 - p0 < 2) lo = hi = "."; const c = o.c ?? K.wall, r = o.n ?? sbRound((top - K.h1) / K.fh, 1), door = p0 < K.pd && p1 > K.pd;
  if (!K.base) { const g = door ? 0 : Math.max(0, n0), shelf = Math.abs(g - n0) > 0.04; chkMass(K, p0, p1, g, n1, SB_G, K.h1, o.c2 ?? c, { ...o, fr: lo, rows: 1, top: shelf ? shade(K.stone, 0.95) : undefined }); }
  const leads = r > 1 && /^m+$/.test(hi); chkMass(K, p0, p1, n0, n1, K.h1, top, c, { ...o, fr: leads ? "." : hi, rows: r }); if (leads) chtLeads(K, o.lay?.[0] ?? p0, o.lay?.[1] ?? p1, n0, K.h1, top, r, hi.length, o.past); if (n0 < -0.03) chkBox(K, p0, p1, n0, 0, K.h1 - 0.02, K.h1 + 0.1, K.stone, "u");
}
// Leaded windows of `rows` storeys over each other in m stone panels, whose mullions run from the first storey's sill to the last one's head.
function chtLeads(K: ChtKit, p0: number, p1: number, n: number, y0: number, y1: number, rows: number, m: number, past: ChkSpec["past"] = []) {
  const q = (p1 - p0) / m, h = (y1 - y0) / rows, e = Math.min(1.3, q * 0.38, q / 2 - 0.3), u = 0.85, v = h - 0.42; for (const p of chtMid(p0, p1, m)) {
    if (past.some(([a, z]) => p + e + 0.2 > a && p - e - 0.2 < z)) continue; kitFine(K, () => sbQ(K.F, p - e - 0.14, p + e + 0.14, -n + 0.03, y0 + u - 0.16, y1 - 0.26, K.stone)); for (let i = 0; i < rows; i++) sbPic(K.F, p - e, p + e, -n + 0.045, y0 + h * i + u, y0 + h * i + v, KIT_LIGHT, 0xffffff, K.cell++);
    kitFine(K, () => { const k = sbRound(e / 0.42, 2, 3); for (let i = 1; i < k; i++) { const t = p - e + 2 * e * i / k; sbQ(K.F, t - 0.05, t + 0.05, -n + 0.06, y0 + u, y1 - 0.42, K.stone); } if (rows * m < 13) for (let i = 0; i < rows; i++) sbQ(K.F, p - e, p + e, -n + 0.072, y0 + h * i + u + (v - u) * 0.62, y0 + h * i + u + (v - u) * 0.62 + 0.1, K.stone); });
  }
}
// Points spread evenly over p0..p1, one in the middle of each of n bays.
export const chtMid = (p0: number, p1: number, n: number) => Array.from({ length: n }, (_, i) => p0 + (p1 - p0) * (i + 0.5) / n);
