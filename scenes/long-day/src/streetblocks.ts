// Apartment buildings, offices and towers on street fronts (streetbuild.ts).
//
// Each building is a few solid boxes (sbBody, through facadeBox so that they hide what is behind them) with a
// skin on each face that shows: a wall quad, strips of windows cropped from the facade atlas's tiles, and piers,
// bands, balconies and cornices standing in front of the box. A **face** (SbFace) is one side of a box in a frame
// of its own: `t` runs along it from 0 to L, and `o` runs out from it towards the viewer, so the same skin is drawn
// on a front, on a corner building's other front and on a tower's sides.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingDrawer, Material } from "./streetbuild.ts";
import { FACE_OF, frontRect } from "./citykit.ts";
import { SNOW } from "./climate.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { facadeBox } from "./facade.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { CURB_H } from "./grid.ts";
import { CS } from "./palette.ts";
import { solidMass } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { FRONT_NODE, frontPt, FWD } from "./shapes.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";

export const SB_G = CURB_H, SB_LOW = CURB_H + 3.6;   // the ground, and the height under which nothing passes the back of the pavement
export const SB_OVER = 0.86;   // m a cornice or a bay may pass it, higher up
export const SB_DARK = 0x23262b, SB_METAL = 0x8d9296, SB_TILE = 0xa4553a;
// A stretch of a lot in its block side's frame: from a0 to a1 along it and n0 to n1 in.
export interface SbRect { a0: number; a1: number; n0: number; n1: number }
export interface SbFace {
  s: Batch; side: number; a: number; n: number; da: number; dn: number; oa: number; on: number; L: number;
  which: number;      // 0 the front, 1 the side at a0, 2 the side at a1, 3 the back
  low: number;        // how far a piece under SB_LOW may stand out from it
  high: number;       // and one over it
  c0: boolean; c1: boolean;   // whether the building turns a corner to another front at t = 0 and at t = L
}
// A picture cropped from a tile: the tile, and the crop's left, top, right and bottom in its 128 pixels.
export type SbCrop = readonly [tile: number, x0: number, y0: number, x1: number, y1: number];
export const sbVar = (kind: number, v: number) => kind + FACADE_KINDS * v;
// The windows' crops: panes of small steel lights, dark-framed glass in two, three and four lights, pale casements
// and sashes, an arched sash, shop windows and doors.
export const SB_STEEL: SbCrop = [FACADE.VICT_MILL, 24, 38, 104, 100], SB_TWO: SbCrop = [FACADE.OFFICE, 6, 10, 122, 94], SB_THREE: SbCrop = [sbVar(FACADE.OFFICE, 2), 6, 10, 122, 94];
export const SB_FOUR: SbCrop = [sbVar(FACADE.OFFICE, 3), 6, 10, 122, 102], SB_CASE: SbCrop = [sbVar(FACADE.PUNCHED, 3), 32, 20, 96, 92], SB_SASH: SbCrop = [FACADE.VICT_SASH, 41, 21, 87, 106];
export const SB_ARCHED: SbCrop = [sbVar(FACADE.VICT_GRAND, 2), 38, 10, 90, 113], SB_GLASS: SbCrop = [sbVar(FACADE.CURTAIN, 3), 0, 0, 128, 104];
export const SB_LOBBY: SbCrop = [FACADE.LOBBY, 34, 30, 94, 128];
export const sbWoodDoor = (v: number): SbCrop => [sbVar(FACADE.DOOR, v % 4), 40, 20, 88, 128], sbFanDoor = (v: number): SbCrop => [sbVar(FACADE.VICT_DOOR, v % 2), 34, 6, 94, 128];
export const sbShopGlass = (v: number): SbCrop => [sbVar(FACADE.STOREFRONT, v % 4), 4, 34, 90, 118];
const sbShopDoor = (v: number): SbCrop => [sbVar(FACADE.STOREFRONT, v % 4), 96, 34, 124, 128];
export const sbOldShop = (v: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, v % 4), 6, 26, 122, 128];
// The model's choices: M(k) is its k-th number in [0, 1), and Mi(k, n) one of n.
export const sbModel = (b: Building) => { const M = (k: number) => hash2(b.model, k, 0x5b, 0xb10c); return { M, Mi: (k: number, n: number) => Math.floor(M(k) * n) }; };
export const sbRound = (v: number, lo: number, hi = 99) => Math.max(lo, Math.min(hi, Math.round(v)));
export function sbFace(b: Building, s: Batch, R: SbRect, which: number): SbFace {
  const w = R.a1 - R.a0, d = R.n1 - R.n0, room = b.n0 < 0.1 ? 0.03 : b.n0;
  const base = { s, side: b.side, which, c0: false, c1: false };
  if (which === 0) { const back = R.n0 - b.n0; return { ...base, a: R.a0, n: R.n0, da: 1, dn: 0, oa: 0, on: -1, L: w, low: room + back, high: b.n0 + back + SB_OVER, c0: b.flank[0] === "street", c1: b.flank[1] === "street" }; }
  if (which === 3) return { ...base, a: R.a0, n: R.n1, da: 1, dn: 0, oa: 0, on: 1, L: w, low: 0.3, high: 0.3 };
  // (A side over a neighbour or a gap keeps inside the lot.)
  const in0 = which === 1 ? R.a0 - b.a0 : b.a1 - R.a1, street = b.flank[which - 1] === "street";
  return { ...base, a: which === 1 ? R.a0 : R.a1, n: R.n0, da: 0, dn: 1, oa: which === 1 ? -1 : 1, on: 0, L: d, low: in0 + 0.03, high: in0 + (street ? SB_OVER : -0.02), c0: true };
}
export const sbPt = (F: SbFace, t: number, o: number) => frontPt(F.side, F.a + F.da * t + F.oa * o, F.n + F.dn * t + F.on * o);
// Puts down a box whose four walls a kit draws itself as one that hides what is behind it (chunkcull.ts), as facadeBox does for the walls it draws. It runs from t0 to t1 along the
// front F and from n0 to n1 back from it, with its walls from y0 to y1. It counts from `e` inside the walls, and on every storey from behind a recessed entrance, so that a room over the
// recess stands on the ground floor's box. A box under 2 m wide or deep is left out, for it hides next to nothing.
export function sbHides(b: Building, F: SbFace, t0: number, t1: number, n0: number, n1: number, y0: number, y1: number, e = 0.05) {
  const C = entryCut(b), n = Math.max(n0, C ? C.d + b.n0 - F.n + 0.06 : n0) + e; if (t1 - t0 < 2 || n1 - n < 2) return;
  const [ax, az] = sbPt(F, t0 + e, -n), [bx, bz] = sbPt(F, t1 - e, e - n1), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz); solidMass([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y0, y1);
}
export const sbWalled = (parts: string) => [..."fblr"].every((q) => parts.includes(q));   // (whether a kit draws all four walls)

// ---- pieces on a face ------------------------------------------------------------------------------
// An upright quad from (t0, o0) to (t1, o1), facing the way (ht, ho) points.
export function sbWall(F: SbFace, t0: number, o0: number, t1: number, o1: number, ht: number, ho: number, y0: number, y1: number, c: number, tile = -1, u0 = 0, uLen = 0, v0 = 0, vLen = 0) {
  let [px, pz] = sbPt(F, t0, o0), [qx, qz] = sbPt(F, t1, o1);
  const [mx, mz] = sbPt(F, t0 + ht, o0 + ho);
  if (-(qz - pz) * (mx - px) + (qx - px) * (mz - pz) < 0) [px, pz, qx, qz] = [qx, qz, px, pz];
  F.s.wall(px, pz, qx, qz, y0, y1, c, tile, u0, uLen, v0, vLen);
}
// Closes the slit between the top of a wall and the roof or the storey that starts a little over it: the wall itself goes on `up` past its top
// (Batch.closeSeams, once the whole building is drawn). The line from (t0, o0) to (t1, o1) lies at the wall, which faces (ht, ho) and whose top is
// at y0 at its one end and at y1 at the other. Its top is tucked in by `tuck`, a depth that no trim of the kit shares, so the two do not flicker.
export function sbSeam(F: SbFace, t0: number, o0: number, t1: number, o1: number, ht: number, ho: number, y0: number, up: number, y1 = y0, tuck = 0.0236) {
  const [ax, az] = sbPt(F, t0, o0), [bx, bz] = sbPt(F, t1, o1), [mx, mz] = sbPt(F, t0 + ht, o0 + ho), l = Math.hypot(ht, ho);
  if (Math.hypot(bx - ax, bz - az) > 0.05) F.s.seams.push({ at: [ax, az, bx, bz], nx: (mx - ax) / l, nz: (mz - az) / l, ya: y0, yb: y1, up, tuck });
}
export const sbQ = (F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, tile = -1, u0 = 0, uLen = 0, v0 = 0, vLen = 0) => sbWall(F, t0, o, t1, o, 0, 1, y0, y1, c, tile, u0, uLen, v0, vLen);
// A crop on it. (`cell` moves it to another room of the tile, which is lit after dark or not by its own number.)
export function sbPic(F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, k: SbCrop, c: number, cell = 0, vcell = 0) {
  sbQ(F, t0, t1, o, y0, y1, c, k[0], cell + k[1] / 128, (k[3] - k[1]) / 128, vcell + 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A level quad over t0..t1 and o0..o1, seen from above or (`up` -1) from below.
export function sbFlat(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number, up = 1) {
  const p = sbPt(F, t0, o0), q = sbPt(F, t1, o0), r = sbPt(F, t1, o1), v = sbPt(F, t0, o1);
  F.s.tri(p[0], y, p[1], q[0], y, q[1], r[0], y, r[1], c, [0, up, 0]); F.s.tri(p[0], y, p[1], r[0], y, r[1], v[0], y, v[1], c, [0, up, 0]);
}
// A triangle or a sloped quad by its corners [t, o, y], facing roughly (ht, ho, hy).
export type SbP3 = readonly [t: number, o: number, y: number];
export function sbTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), R = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]]);
}
export const sbSlope = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number) => { sbTri(F, p, q, r, h, c); sbTri(F, p, r, v, h, c); };
// A bar standing `out` proud of the face (or of `back`): its front, ends, top and underside. It turns a corner of the
// building, and keeps 1.5 cm inside the lot at a neighbour's end. `parts`: "f" front, "e" ends, "t" top, "u" underside,
// "b" its back, for one that rises over a roof.
export function sbBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  out = Math.min(out, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low));
  if (out - back < 0.01) return;
  if (t0 < 0.02) t0 = F.c0 ? -out : 0.015;
  if (t1 > F.L - 0.02) t1 = F.c1 ? F.L + out : F.L - 0.015;
  if (parts.includes("f")) sbQ(F, t0, t1, out, y0, y1, c);
  if (parts.includes("e")) { sbWall(F, t0, back, t0, out, -1, 0, y0, y1, c); sbWall(F, t1, back, t1, out, 1, 0, y0, y1, c); }
  if (parts.includes("t")) sbFlat(F, t0, t1, back, out, y1, c);
  if (parts.includes("b")) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.85));
  if (parts.includes("u")) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.8), -1);
}
// The wall over an arched opening from t0 to t1: from its curve, springing at ys and `rise` tall, up to yt.
export function sbArch(F: SbFace, t0: number, t1: number, ys: number, rise: number, yt: number, o: number, c: number, n = 6) {
  const at = (i: number): SbP3 => { const f = Math.PI * i / n; return [(t0 + t1) / 2 - Math.cos(f) * (t1 - t0) / 2, o, ys + Math.sin(f) * rise]; };
  for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); sbSlope(F, p, q, [q[0], o, yt], [p[0], o, yt], [0, 1, 0], c); }
}
// A strip of `floors` storeys of one of a tile's window columns, x0..x1 of its pixels, across t0..t1.
export function sbStrip(F: SbFace, t0: number, t1: number, o: number, y0: number, fh: number, floors: number, tile: number, x0: number, x1: number, c: number, cell = 0) {
  sbQ(F, t0, t1, o, y0, y0 + fh * floors, c, tile, cell + x0 / 128, (x1 - x0) / 128, 0, floors);
}
// A whole wall of a tile: `bays` across, `floors` up.
export const sbTiled = (F: SbFace, t0: number, t1: number, o: number, y0: number, fh: number, floors: number, tile: number, c: number, bays: number, cell = 0) => sbQ(F, t0, t1, o, y0, y0 + fh * floors, c, tile, cell, bays, 0, floors);

// ---- boxes and roofs -------------------------------------------------------------------------------
// A skin this far in front of its box draws its own end at the back of the lot (see sbBody).
export const SB_DEEP = 0.6;
export const sbToBack = (b: Building, R: SbRect) => R.n1 > b.n0 + b.d / 2;   // (whether a box over R is the one whose back wall sbBody runs out to a side street's skin, so that the skin draws no end there)
// A solid box over R from y0 to y1, drawn in from the planes of the faces in `skins` by `rec` so that their skins stand
// clear of it. `win` is the tile on its other sides that may have windows: its back and a side on a gap.
export function sbBody(b: Building, s: Batch, R: SbRect, y0: number, y1: number, c: number, skins: readonly number[], rec = 0.06, win = -1, floors = 1) {
  const has = (k: number) => (skins.includes(k) ? rec : 0);
  const r = frontRect(b.side, R.a0 + has(1), R.a1 - has(2), R.n0 + has(0), R.n1 - has(3)), tiles = [-1, -1, -1, -1], [fx, fz] = FWD[FRONT_NODE[b.side][2]];
  const a1 = fx === 1 ? 1 : fx === -1 ? 3 : fz === 1 ? 0 : 2;   // (the facadeBox side that looks along the frontage)
  if (!skins.includes(3)) tiles[(FACE_OF[b.side] + 2) % 4] = win;
  if (b.flank[0] === "gap" && !skins.includes(1)) tiles[(a1 + 2) % 4] = win;
  if (b.flank[1] === "gap" && !skins.includes(2)) tiles[a1] = win;
  // (Its back wall runs out past the box to a side street's skin, or, where that stands SB_DEEP or more in front of it, to the end that the skin draws for itself, 10 cm short of the box. A piece at the front alone, such as the one beside a recessed corner door, has the skin going on past it and keeps its own corners.)
  const e = (k: number) => (skins.includes(k) ? (rec < SB_DEEP ? 0 : rec - 0.1) : 0), wide = rec > 0.02 && !skins.includes(3) && sbToBack(b, R) && (skins.includes(1) || skins.includes(2));
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, y0, [{ tile: tiles, floors, floorH: (y1 - y0) / floors }], c, -1, -1, -1, wide ? { side: (FACE_OF[b.side] + 2) % 4, ...frontRect(b.side, R.a0 + e(1), R.a1 - e(2), R.n0 + has(0), R.n1) } : undefined);
}
// sbBody for a ground floor. A recessed entrance (streetdoors.ts) deeper than `rec` parts it into what stands either
// side of the recess and what is behind it. The front's skin and the floor above close it over the recess.
export function sbGround(b: Building, s: Batch, R: SbRect, y0: number, y1: number, c: number, skins: readonly number[], rec: number, win = -1) {
  const C = entryCut(b); if (!C || C.d + 0.06 <= rec || C.a1 < R.a0 || C.a0 > R.a1) { sbBody(b, s, R, y0, y1, c, skins, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, y0, y1, c, skins, rec, win);
  for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (skins.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, y0, y1, c, skins.filter((q) => q === 0 || q === end), rec);
}
// A block standing on something: a box without its underside.
export function sbBlock(b: Building, s: Batch, a0: number, a1: number, n0: number, n1: number, y0: number, y1: number, c: number) {
  const r = frontRect(b.side, a0, a1, n0, n1);
  s.boxOpen(3, (r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, y1 - y0, r.z1 - r.z0, c);
}
// A flat roof on R at y inside a parapet `ph` tall (none: the roof alone).
export function sbRoof(b: Building, s: Batch, R: SbRect, y: number, ph: number, c: number) {
  const F0 = sbFace(b, s, R, 0), cap = shade(c, 0.86), i = ph ? 0.012 : 0;
  sbFlat(F0, i, F0.L - i, -(R.n1 - R.n0) + i, -i, ph ? y + 0.02 : y - 0.004, b.roof);   // (Its edge stays behind the parapet's face, or lies a hair under the walls' tops.)
  if (ph) for (let k = 0; k < 4; k++) {
    const F = sbFace(b, s, R, k), e = [0, 0.009, 0.009, 0.006][k];   // (The sides and the back stand a hair in, for their caps cross, and start under the wall's top to leave no slit.)
    sbQ(F, e, F.L - e, -e, e ? y - 0.1 : y, y + ph, c); sbWall(F, 0.25, -0.25, F.L - 0.25, -0.25, 0, -1, y, y + ph, shade(c, 0.8)); sbFlat(F, e, F.L - e, -0.25, 0, y + ph - e, cap);
  }
  DC.roofs.push({ r: frontRect(b.side, R.a0, R.a1, R.n0, R.n1), top: y });
}
// What stands on a roof: a lift and stair house (`house`), `units` of plant, and what the owners have added.
export function sbRoofTop(b: Building, s: Batch, R: SbRect, y: number, rnd: Rand, o: { house?: boolean; units?: number; c?: number; tank?: boolean } = {}) {
  const w = R.a1 - R.a0, d = R.n1 - R.n0, { M } = sbModel(b), solar = b.done.includes("solar"), deck = b.done.includes("deck");
  if (w < 6 || d < 7) return;
  const ha = R.a0 + 1.5 + M(90) * (w - 6.5), hn = R.n1 - 5.5 - M(91) * Math.max(0, d - 13);
  if (o.house) sbBlock(b, s, ha, ha + 3.5, hn, hn + 4, y, y + 2.7, shade(o.c ?? b.wall, 0.8));
  if (o.tank) {
    const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1), th = CS.tankHeights ?? [12, 22];
    if (y - CURB_H > th[0]) DC.tankRoofs.push({ pts: [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]], spot: [r.x0 + 2.4, y, r.z1 - 2.4], rolled: rnd() < CS.waterTanks * Math.min(1, (y - CURB_H - th[0]) / (th[1] - th[0])) });
  }
  const from = s.mark(), at = R.n0 + (deck ? 7 : 2), units: number[][] = o.house ? [[ha, ha + 3.5, hn, hn + 4]] : [];   // (what stands on the roof: a unit that would touch it is left out)
  if (!solar) for (let i = 0; i < (o.units ?? 0) && at < R.n1 - 3; i++) { const a = R.a0 + 1 + rnd() * (w - 3.5), n = at + rnd() * Math.max(0, R.n1 - 3 - at), wide = 1.2 + rnd() * 1.1, tall = 0.9 + rnd() * 0.5; if (units.every(([a0, a1, n0, n1]) => a + wide < a0 - 0.2 || a > a1 + 0.2 || n + 1.5 < n0 - 0.2 || n > n1 + 0.2)) { units.push([a, a + wide, n, n + 1.5]); sbBlock(b, s, a, a + wide, n, n + 1.5, y, y + tall, SB_METAL); } }
  s.fineFrom(from);
  const F = sbFace(b, s, { ...R, n0: R.n0 }, 0);
  if (solar) {   // rows of panels tilted to the street
    const rows = Math.min(3, Math.floor((d - (deck ? 8 : 2.5)) / 2.6), o.house ? Math.floor((hn - R.n0 - (deck ? 7.5 : 2)) / 2.6) : 9);
    for (let i = 0; i < rows; i++) { const n = -(deck ? 7.5 : 2) - i * 2.6; sbSlope(F, [1.2, n, y + 0.25], [w - 1.2, n, y + 0.25], [w - 1.2, n - 1.7, y + 1.15], [1.2, n - 1.7, y + 1.15], [0, 0.5, 1], 0x22355a); sbWall(F, 1.2, n - 1.72, w - 1.2, n - 1.72, 0, -1, y, y + 1.15, SB_METAL); }
  }
  if (deck) {   // a boarded deck at the front, with planters and a parasol
    sbFlat(F, 0.6, w - 0.6, -5.6, -0.6, y + 0.12, 0x9a7650);
    sbBlock(b, s, R.a0 + 0.7, R.a0 + Math.min(4, w * 0.4), R.n0 + 0.5, R.n0 + 1.1, y + 0.1, y + 1.25, 0x4d7a40);
    const [x, z] = sbPt(F, w * 0.66, -2.6);
    s.cone(x, y + 2.5, z, 1.5, 0.7, b.accent, 6); s.tubeSeg(x, y + 1.2, z, 0.05, 2.4, 0xd8d4c8, 3);
  }
}

// ---- walls by what they are made of ------------------------------------------------------------------
export const sbPlain = (mat: Material, v = 0) => mat === "brick" ? sbVar(FACADE.VICT_PLAIN, v % 2) : mat === "stone" || mat === "tile" ? sbVar(FACADE.VICT_PLAIN, 2) : mat === "concrete" ? sbVar(FACADE.BLANK, 1) : FACADE.BLANK;
export const sbSkin = (F: SbFace, y0: number, y1: number, c: number, mat: Material, o = 0, t0 = 0, t1 = F.L) => sbQ(F, t0, t1, o, y0, y1, c, sbPlain(mat), 0, Math.max(1, Math.round((t1 - t0) / 3.4)), 0, Math.max(1, Math.round((y1 - y0) / 3.4)));
// A front wall from t0 to t1 with the opening of a recessed entrance through it, if the building has one. (The opening is
// a centimetre inside its lining all round.) A plain colour without `mat`.
export function sbCutWall(b: Building, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat?: Material) {
  const C = entryCut(b), nu = Math.max(1, Math.round((t1 - t0) / 3.4)) / (t1 - t0), nv = Math.max(1, Math.round((y1 - y0) / 3.4)) / (y1 - y0);
  const q = (p0: number, p1: number, ya: number, yb: number) => { if (p1 - p0 > 0.01 && yb - ya > 0.01) sbQ(F, p0, p1, 0, ya, yb, c, mat ? sbPlain(mat) : -1, (p0 - t0) * nu, (p1 - p0) * nu, (ya - y0) * nv, (yb - ya) * nv); };
  if (!C) { q(t0, t1, y0, y1); return; }
  const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; q(t0, p, y0, y1); q(z, t1, y0, y1); q(p, z, C.y1 - 0.01, y1);
}
// A masonry window column: its tile, the pixels it takes, and how wide it is drawn (m).
export type SbWin = readonly [tile: number, x0: number, x1: number, w: number];

// ---- cornices ---------------------------------------------------------------------------------------
// Brackets under one.
export function sbBrackets(F: SbFace, y: number, h: number, out: number, n: number, c: number) {
  const m = F.s.mark();
  for (let i = 0; i < n; i++) { const t = 0.35 + (F.L - 0.7) * i / (n - 1); sbBar(F, t - 0.12, t + 0.12, y - h, y, out, c, 0, "feu"); }
  F.s.fineFrom(m);
}

// ---- ground floors --------------------------------------------------------------------------------
// The front door in its surround, on a wall already standing in the face's own plane and `y1` tall.
export type SbEntry = "stone" | "arch" | "glass" | "deco" | "plain";
export function sbEntry(b: Building, F: SbFace, t: number, kind: SbEntry, y1: number) {
  const { Mi } = sbModel(b), old = b.year < 1946, y = SB_G;
  const m = F.s.mark();
  if (kind === "arch") sbPic(F, t - 1.05, t + 1.05, 0.02, y, Math.min(y1 - 0.15, y + 3.3), sbFanDoor(Mi(70, 2)), b.trim);
  else if (kind === "stone") { sbQ(F, t - 1.1, t + 1.1, 0.02, y, y + 3.2, b.trim); sbQ(F, t - 0.78, t + 0.78, 0.027, y, y + 2.75, SB_DARK); sbPic(F, t - 0.68, t + 0.68, 0.034, y, y + 2.65, sbWoodDoor(Mi(70, 4)), b.accent); }
  else if (kind === "deco") { sbQ(F, t - 1.2, t + 1.2, 0.02, y, y + 2.9, b.accent); sbQ(F, t - 0.8, t + 0.8, 0.024, y, y + 3.4, b.accent); sbQ(F, t - 0.35, t + 0.35, 0.028, y + 2.7, Math.min(y1, y + 3.9), b.trim); sbPic(F, t - 0.8, t + 0.8, 0.034, y, y + 2.6, SB_LOBBY, 0xffffff); }
  else if (kind === "glass") { sbPic(F, t - 1.2, t + 1.2, 0.02, y, y + 2.75, SB_LOBBY, 0xffffff); }
  else sbPic(F, t - 0.65, t + 0.65, 0.02, y, y + 2.4, old ? sbWoodDoor(Mi(70, 4)) : SB_LOBBY, 0xffffff);
  F.s.fineFrom(m);
  if (kind !== "plain" && y1 > SB_LOW + 0.2) sbBar(F, t - 1.35, t + 1.35, SB_LOW + 0.03, SB_LOW + (kind === "glass" ? 0.2 : 0.35), kind === "glass" ? 0.74 : 0.45, kind === "glass" ? b.accent : b.trim);
}
// A building's own entrance (Building.entry) in place of that door, with the wall round it from d0 to d1 and up to y1, in
// colour c. An old front has a case of its trim round the door, in the wall's plane.
export function sbOwnEntry(b: Building, F: SbFace, d0: number, d1: number, y1: number, c: number, kind: SbEntry) {
  const E = entryOf(b)!, yk = E.top + 0.5, set = E.kind !== ENTRY.side && y1 > yk + 0.2 ? (kind === "stone" || kind === "arch" ? shade(b.trim, 0.86) : kind === "deco" ? lerpColor(b.accent, c, 0.35) : 0) : 0;
  if (set) {
    const k0 = Math.max(d0, E.keep[0] - F.a - 0.1), k1 = Math.min(d1, E.keep[1] - F.a + 0.1);
    if (k0 - d0 > 0.01) sbQ(F, d0, k0, 0, SB_G, yk, c); if (d1 - k1 > 0.01) sbQ(F, k1, d1, 0, SB_G, yk, c);
    sbQ(F, d0, d1, 0, yk, y1, c); sbCutWall(b, F, k0, k1, SB_G, yk, set);
  } else sbCutWall(b, F, d0, d1, SB_G, y1, c);
  drawEntry(F.s, b, { hood: kind !== "plain", wall: shade(c, 0.75), wood: b.year < 1946 ? b.trim : 0x3a4046 });
}
// What fills an opening of a ground floor, from t0 to t1, `y0` to `y1` tall, `o` behind the piers.
export type SbFill = "shop" | "oldshop" | "lobby" | "window" | "roller" | "carport" | "tall" | "steel";
export interface SbBase {
  y1: number;            // its top
  head: number;          // the height over the ground of its openings' heads
  pitch: number; pier: number; rec: number;   // m: an opening and its pier, the pier, and how far back the glass is
  c: number;             // the piers and the wall over them
  fill: (i: number, n: number, seg: number) => SbFill;
  arch?: boolean; entry?: SbEntry; sign?: boolean; hw?: number; mat?: Material;
}
// A ground floor on a face: piers, openings between them, and on the front the door's bay. It wants a body `rec` + 0.06
// back. The openings are laid out from each end to the door's bay.
export function sbBase(b: Building, F: SbFace, K: SbBase) {
  const door = F.which === 0 ? b.door - F.a : null, hw = K.hw ?? 1.25, yh = SB_G + K.head, o = -K.rec, segs: [number, number][] = [];
  if (door === null) segs.push([0, F.L]);
  else {
    const E = entryOf(b);
    let d0 = Math.max(0, E ? E.keep[0] - F.a - 0.1 : door - hw), d1 = Math.min(F.L, E ? E.keep[1] - F.a + 0.1 : door + hw);
    if (d0 < 1.5) d0 = 0; if (F.L - d1 < 1.5) d1 = F.L;   // (A scrap beside the door joins its bay.)
    if (d0 > 0) segs.push([0, d0]); if (d1 < F.L) segs.push([d1, F.L]);
    if (E) sbOwnEntry(b, F, d0, d1, K.y1, K.c, K.entry ?? "stone");
    else { sbQ(F, d0, d1, 0, SB_G, K.y1, K.c); sbEntry(b, F, door, K.entry ?? "stone", K.y1); }
    if (d0 <= 0 && !F.c0) sbWall(F, 0, o, 0, 0, -1, 0, SB_G, K.y1, K.c); if (d1 >= F.L && !F.c1) sbWall(F, F.L, o, F.L, 0, 1, 0, SB_G, K.y1, K.c);   // (the end of a bay beside a neighbour)
    if (d0 > 0) sbWall(F, d0, o, d0, 0, -1, 0, SB_G, yh, K.c); if (d1 < F.L) sbWall(F, d1, o, d1, 0, 1, 0, SB_G, yh, K.c);
  }
  segs.forEach(([s0, s1], si) => {
    const len = s1 - s0, n = sbRound(len / K.pitch, 1, K.arch ? 6 : 8), p = len / n, pw = Math.min(K.pier, p * 0.4), byDoor0 = s0 > 0, byDoor1 = s1 < F.L, solid = K.rec > K.pier + 0.1 ? Math.min(K.rec, p - 0.2) : 0, w0 = F.c0 ? Math.max(pw, solid) : pw, w1 = F.c1 ? Math.max(pw, solid) : pw;   // (Glass set further back than its corner pier is wide would cross the other front's, so there the pier is as wide as the glass is deep.)
    sbQ(F, s0, s1, 0, K.arch ? yh + 0.001 : yh, K.y1, K.c, sbPlain(K.mat ?? b.mat), 0, Math.max(1, Math.round(len / 3.4)), 0, 0.4);
    if (!K.arch) sbFlat(F, s0, s1, o, 0, yh, shade(K.c, 0.6), -1);
    for (let i = 0; i <= n; i++) {   // the piers (the door's bay is one where it stands beside)
      if ((i === 0 && byDoor0) || (i === n && byDoor1)) continue;
      const m = s0 + p * i, t0 = i === 0 ? s0 : i === n && w1 > pw ? s1 - w1 : m - pw / 2, t1 = i === n ? s1 : i === 0 && w0 > pw ? s0 + w0 : m + pw / 2;
      sbQ(F, t0, t1, 0, SB_G, yh, K.c); sbWall(F, t0, o, t0, 0, -1, 0, SB_G, t0 <= 0 && !F.c0 ? K.y1 : yh, K.c); const back = F.which > 0 && t1 >= F.L && !F.c1; if (!back || K.rec + 0.06 >= SB_DEEP) sbWall(F, t1, back ? o + 0.04 : o, t1, 0, 1, 0, SB_G, t1 >= F.L && !F.c1 ? K.y1 : yh, K.c);   // (An end that turns no corner closes the wall over the openings too. On a side street the body's back wall does that, unless the glass is too far back for it: SB_DEEP.)
      if (i === 0 && t1 < s0 + pw) sbQ(F, t1, s0 + pw, o, SB_G, yh, shade(K.c, 0.9)); if (i === n && t0 > s1 - pw) sbQ(F, s1 - pw, t0, o, SB_G, yh, shade(K.c, 0.9));   // (beside an end's pier the glass starts further in)
    }
    for (let i = 0; i < n; i++) {
      const t0 = s0 + p * i + (i === 0 && byDoor0 ? 0 : i ? pw / 2 : w0), t1 = s0 + p * (i + 1) - (i === n - 1 ? (byDoor1 ? 0 : w1) : pw / 2), fill = K.fill(i, n, si), cell = i + si * 7;
      const cut = Math.max(F.which ? 99 : 0, b.door - F.a), clear = (t: number) => Math.abs(t - cut) > 2.6;
      if (K.arch) sbArch(F, t0, t1, yh - (t1 - t0) * 0.42, (t1 - t0) * 0.42, yh, 0, K.c, F.which ? 4 : 6);
      if (fill === "shop" || fill === "oldshop") {
        const v = b.shop + si + (i >> 1), dw = 1.05, dr = i === (n >> 1) && t1 - t0 > 2.8 && clear(t1 - dw / 2) ? dw : 0;
        if (dr) sbPic(F, t1 - dr, t1, o, SB_G, yh, sbShopDoor(v), 0xffffff, cell);
        sbPic(F, t0, t1 - dr, o, SB_G, yh, fill === "shop" ? sbShopGlass(v) : sbOldShop(v), fill === "shop" ? 0xffffff : K.c, cell);
      } else if (fill === "lobby") sbPic(F, t0, t1, o, SB_G, yh, SB_GLASS, 0xffffff, cell);
      else if (fill === "tall") sbPic(F, t0, t1, o, SB_G, yh, [SB_TWO, SB_THREE, SB_GLASS][b.model % 3], 0xffffff, cell);
      else if (fill === "steel") { sbQ(F, t0, t1, o, SB_G, SB_G + 0.85, shade(K.c, 0.8)); sbPic(F, t0, t1, o, SB_G + 0.85, yh, SB_STEEL, 0xffffff, cell); }
      else if (fill === "roller") sbPic(F, t0, t1, o, SB_G, yh, [sbVar(FACADE.DOCK, b.model % 2), 18, 12, 110, 114], 0xffffff);
      else if (fill === "carport") sbQ(F, t0, t1, o, SB_G, yh, 0x1c1e21);
      else { sbQ(F, t0, t1, o, SB_G, yh, shade(K.c, 0.9)); const m = (t0 + t1) / 2, w = Math.min(t1 - t0 - 0.3, b.year < 1946 ? 1.3 : 2.4); sbPic(F, m - w / 2, m + w / 2, o + 0.02, SB_G + 1, yh - 0.25, b.year < 1946 ? SB_SASH : SB_TWO, K.c, cell); }
    }
    if (K.sign && len > 3) {   // the shops' fascias: a painted board the length of an old front, or a sign over each new shop's window
      const m = F.s.mark(), h1 = Math.min(K.y1 - 0.08, yh + (b.year < 1946 ? 0.72 : 0.62));
      if (b.year < 1946) sbBar(F, s0 + 0.35, s1 - 0.35, yh + 0.06, h1, 0.09, si ? shade(b.accent, 0.8) : b.accent, 0, "ftu");
      else for (let i = 0; i < n; i++) if (K.fill(i, n, si) === "shop") sbBar(F, s0 + p * (i + 0.22), s0 + p * (i + 0.78), yh + 0.1, h1, 0.09, (i >> 1) + si & 1 ? 0xe8e4da : b.accent, 0, "ftu");
      F.s.fineFrom(m);
    }
    if (b.done.includes("awning") && len > 3 && K.head >= 3 && !K.arch) for (let i = 0; i < n; i++) {   // canvas over each window, where there is room for it under the next floor
      const t0 = s0 + p * i + 0.3, t1 = s0 + p * (i + 1) - 0.3, y = Math.max(SB_LOW, yh), out = Math.min(1.1, F.high), up = Math.min(0.75, K.y1 - 0.17 - y); if (up < 0.3) break;
      sbSlope(F, [t0, out, y], [t1, out, y], [t1, 0.03, y + up], [t0, 0.03, y + up], [0, 1, 1], si ? shade(b.accent, 1.25) : b.accent);
      sbSlope(F, [t0, out, y], [t1, out, y], [t1, 0.03, y + up - 0.03], [t0, 0.03, y + up - 0.03], [0, -1, -1], shade(b.accent, 0.55));
    }
  });
}
// The faces that get a front's skin: the front, and a side on a street.
export const sbFronts = (b: Building) => [0, ...(b.flank[0] === "street" ? [1] : []), ...(b.flank[1] === "street" ? [2] : [])];

// ---- the types ---------------------------------------------------------------------------------------
export const sbLot = (b: Building): SbRect => ({ a0: b.a0, a1: b.a1, n0: b.n0, n1: b.n0 + b.d });

// ---- towers ------------------------------------------------------------------------------------------
// A drawer of buildings whose roofs are steep, so lying snow only dusts them.
export const sbDusted = (draw: BuildingDrawer): BuildingDrawer => (b, g, s, rnd) => draw(DC.plan?.climate?.snowCover ? { ...b, roof: lerpColor(b.roof, SNOW, 0.42) } : b, g, s, rnd);
