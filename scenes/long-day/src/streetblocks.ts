// Apartment buildings, offices and towers on street fronts (streetbuild.ts).
//
// Each building is a few solid boxes (sbBody, through facadeBox so that they hide what is behind them) with a
// skin on each face that shows: a wall quad, strips of windows cropped from the facade atlas's tiles, and piers,
// bands, balconies and cornices standing in front of the box. A **face** (SbFace) is one side of a box in a frame
// of its own: `t` runs along it from 0 to L, and `o` runs out from it towards the viewer, so the same skin is drawn
// on a front, on a corner building's other front and on a tower's sides.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import { hash2 } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import { FACE_OF, frontRect } from "./citykit.ts";
import { FRONT_NODE, FWD, frontPt } from "./shapes.ts";
import { DC } from "./decor.ts";
import { CS } from "./palette.ts";
import { lerpColor, shade } from "./colour.ts";
import { facadeBox } from "./facade.ts";
import { solidMass } from "./placed.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { carKindAt, carPaintAt, parkedCar } from "./cars.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";

export const SB_G = CURB_H, SB_LOW = CURB_H + 3.6;   // the ground, and the height under which nothing passes the back of the pavement
export const SB_OVER = 0.86;   // m a cornice or a bay may pass it, higher up
export const SB_IRON = 0x26282b, SB_DARK = 0x23262b, SB_METAL = 0x8d9296, SB_TILE = 0xa4553a;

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
export const SB_ARCHED: SbCrop = [sbVar(FACADE.VICT_GRAND, 2), 38, 10, 90, 113], SB_GLASS: SbCrop = [sbVar(FACADE.CURTAIN, 3), 0, 0, 128, 104], SB_GLASS4: SbCrop = [sbVar(FACADE.CURTAIN, 1), 0, 0, 128, 104];
export const SB_LOBBY: SbCrop = [FACADE.LOBBY, 34, 30, 94, 128];
export const sbWoodDoor = (v: number): SbCrop => [sbVar(FACADE.DOOR, v % 4), 40, 20, 88, 128], sbFanDoor = (v: number): SbCrop => [sbVar(FACADE.VICT_DOOR, v % 2), 34, 6, 94, 128];
export const sbShopGlass = (v: number): SbCrop => [sbVar(FACADE.STOREFRONT, v % 4), 4, 34, 90, 118], sbShopDoor = (v: number): SbCrop => [sbVar(FACADE.STOREFRONT, v % 4), 96, 34, 124, 128];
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
// R drawn in by `x` from the front and from each side on a street, where a skin stands that far proud of the roof.
export const sbBehind = (b: Building, R: SbRect, x: number): SbRect => ({ ...R, n0: R.n0 + x, a0: R.a0 + (b.flank[0] === "street" ? x : 0), a1: R.a1 - (b.flank[1] === "street" ? x : 0) });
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
// A thin roof on F's box, `D` deep and `out` past its front: its top in `c` at y1, and a rim `h` tall in `rim`. It is as wide as the box, whose sides have no overhang.
function sbLid(F: SbFace, D: number, y1: number, h: number, out: number, c: number, rim: number) {
  out = Math.min(out, F.high);
  sbFlat(F, -0.01, F.L + 0.01, -D - 0.01, out, y1, c); sbBar({ ...F, c0: false, c1: false }, 0, F.L, y1 - h, y1, out, rim, 0, "feu");
  sbWall(F, -0.01, -D, -0.01, 0, -1, 0, y1 - h, y1, rim); sbWall(F, F.L + 0.01, -D, F.L + 0.01, 0, 1, 0, y1 - h, y1, rim); sbWall(F, 0, -D - 0.01, F.L, -D - 0.01, 0, -1, y1 - h, y1, rim);   // (its edges at the sides and the back)
}
// A storey added on top, set back from the front, in metal and glass. It returns the box it stands on.
export function sbAdded(b: Building, s: Batch, R: SbRect, y: number): { R: SbRect; y: number } {
  const T: SbRect = { a0: R.a0 + 0.4, a1: R.a1 - 0.4, n0: R.n0 + 2.6, n1: R.n1 - 1 }, h = 3.2, { Mi } = sbModel(b), c = [0x4a5056, 0xb9bdbd, 0x7b5a40][Mi(95, 3)];
  sbBody(b, s, T, y, y + h + 0.14, c, [0], 0.06);   // (up to the roof, which stands on it)
  const F = sbFace(b, s, T, 0), n = sbRound(F.L / 3.4, 2);
  sbQ(F, 0, F.L, 0, y, y + h, c);
  sbQ(F, 0.5, F.L - 0.5, 0.02, y + 0.35, y + h - 0.45, 0xffffff, SB_GLASS[0], 3, n, 1 - 104 / 128, 104 / 128);
  sbLid(F, T.n1 - T.n0, y + h + 0.16, 0.16, 0.7, 0xa9a9a2, shade(c, 0.8));
  return { R: T, y: y + h + 0.16 };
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
export const SB_BRICK_WIN: SbWin[] = [[FACADE.VICT_SASH, 36, 92, 1.55], [sbVar(FACADE.VICT_SASH, 1), 36, 92, 1.65], [FACADE.BRICK, 36, 92, 1.8], [sbVar(FACADE.BRICK, 2), 12, 116, 2.9], [sbVar(FACADE.BRICK, 1), 34, 94, 1.7]];
export const SB_SMOOTH_WIN: SbWin[] = [[sbVar(FACADE.VICT_SASH, 2), 34, 94, 1.6], [FACADE.PUNCHED, 34, 94, 1.8], [sbVar(FACADE.PUNCHED, 2), 14, 114, 3], [sbVar(FACADE.PUNCHED, 1), 40, 88, 1.45], [sbVar(FACADE.PUNCHED, 3), 28, 100, 2.3]];
export const sbWins = (mat: Material) => (mat === "brick" ? SB_BRICK_WIN : SB_SMOOTH_WIN);
// Columns of windows, `n` of them evenly over t0..t1, some of whose windows owners have bricked in.
export function sbColumns(b: Building, F: SbFace, t0: number, t1: number, n: number, o: number, y0: number, fh: number, floors: number, win: SbWin, c: number, rnd: Rand, pair = 0) {
  const p = (t1 - t0) / n, cell = Math.floor(rnd() * 40), put = (m: number, i: number) => {
    const w = Math.min(win[3], p * 0.92); sbStrip(F, m - w / 2, m + w / 2, o, y0, fh, floors, win[0], win[1], win[2], c, cell + i);
    if (F.which !== 3 && b.done.includes("bricked")) for (let f = 0; f < floors; f++) if (rnd() < 0.12) sbQ(F, m - w * 0.46, m + w * 0.46, o + 0.02, y0 + fh * (f + 0.14), y0 + fh * (f + 0.86), shade(c, rnd() < 0.5 ? 0.72 : 0.85));
  };
  for (let i = 0; i < n; i++) { const m = t0 + p * (i + 0.5); if (pair) { put(m - pair / 2, 2 * i); put(m + pair / 2, 2 * i + 1); } else put(m, i); }
}
// A front redone in the fifties to the seventies: smooth panels over the old wall, with ribbons of windows, wide metal
// ones or a screen of glass and coloured panels.
export function sbReface(b: Building, F: SbFace, y0: number, fh: number, floors: number, rnd: Rand, o = 0.03) {
  const { Mi } = sbModel(b), k = Mi(80, 3), c = [0xd9d6cb, 0x9fb0ac, 0xc9bba0, 0x8f9aa2][Mi(81, 4)], n = sbRound(F.L / 3.2, 2), y1 = y0 + fh * floors, cell = Math.floor(rnd() * 40);
  if (k === 0) sbTiled(F, 0, F.L, o, y0, fh, floors, sbVar(FACADE.RIBBON, Mi(82, 4)), c, n, cell);
  else if (k === 1) { sbSkin(F, y0, y1, c, "concrete", o); for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) { const p = F.L / n; sbPic(F, p * (i + 0.12), p * (i + 0.88), o + 0.02, y0 + fh * (f + 0.32), y0 + fh * (f + 0.84), SB_TWO, 0xffffff, cell + i, f); } }
  else { sbTiled(F, 0, F.L, o, y0, fh, floors, sbVar(FACADE.OFFICE, Mi(82, 2) * 2), lerpColor(b.accent, 0xbfc4c2, 0.4), n, cell); for (let i = 0; i <= n; i += 2) { const t = Math.min(F.L - 0.2, Math.max(0.2, F.L * i / n)); sbBar(F, t - 0.09, t + 0.09, y0, y1, o + 0.16, 0xc9cbc8, o, "fe"); } }
  sbBar(F, 0, F.L, y1, y1 + 0.35, 0.2, shade(c, 0.75), 0, "ftu");
}

// ---- cornices ---------------------------------------------------------------------------------------
// A cornice of `h` up to y: a deep upper member on a shallower one.
export function sbCornice(F: SbFace, y: number, h: number, out: number, c: number) {
  sbBar(F, 0, F.L, y - h, y - h * 0.42, out * 0.5, shade(c, 0.92), 0, "feu"); sbBar(F, 0, F.L, y - h * 0.42, y, out, c);
  sbWall(F, 0.015, -0.003, F.L - 0.015, -0.003, 0, -1, y - 0.16, y, shade(c, 0.8));   // (its back, over a lower parapet)
}
// Brackets under one.
export function sbBrackets(F: SbFace, y: number, h: number, out: number, n: number, c: number) {
  const m = F.s.mark();
  for (let i = 0; i < n; i++) { const t = 0.35 + (F.L - 0.7) * i / (n - 1); sbBar(F, t - 0.12, t + 0.12, y - h, y, out, c, 0, "feu"); }
  F.s.fineFrom(m);
}
// A skirt of roof tiles along the top of a wall: from y at `out` proud up to y + h at the wall.
export function sbSkirt(F: SbFace, t0: number, t1: number, y: number, h: number, out: number, c: number, back = 0.3) {
  out = Math.min(out, F.high); const e0 = t0 < 0.02 ? (F.c0 ? -out : 0.015) : t0, e1 = t1 > F.L - 0.02 ? (F.c1 ? F.L + out : F.L - 0.015) : t1, i0 = e0 < 0 ? back : e0, i1 = e1 > F.L ? F.L - back : e1;
  sbSlope(F, [e0, out, y], [e1, out, y], [i1, -back, y + h], [i0, -back, y + h], [0, 1, 1], c);
  sbFlat(F, e0, e1, 0, out, y, 0x5a4030, -1); if (back > 0.05) sbWall(F, i0, -back, i1, -back, 0, -1, y, y + h, shade(c, 0.75));   // (its back, seen over the roof)
  if (!F.c0) sbTri(F, [e0, out, y], [e0, -back, y], [e0, -back, y + h], [-1, 0, 0], shade(c, 0.8));
  if (!F.c1) sbTri(F, [e1, out, y], [e1, -back, y], [e1, -back, y + h], [1, 0, 0], shade(c, 0.8));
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
export type SbDraw = BuildingType["draw"];
export const sbLot = (b: Building): SbRect => ({ a0: b.a0, a1: b.a1, n0: b.n0, n1: b.n0 + b.d });

// A fire escape on a face: landings from the second storey up, with rails and a stair between them.
export function sbEscape(F: SbFace, t: number, y0: number, fh: number, floors: number) {
  const m = F.s.mark(), out = Math.min(0.95, F.high - 0.02), hw = 1.45;
  for (let f = 0; f < floors; f++) {
    const y = y0 + fh * f + 0.35;
    sbBar(F, t - hw, t + hw, y, y + 0.1, out, SB_IRON, 0, "ftu");
    sbQ(F, t - hw, t + hw, out, y + 0.85, y + 0.93, SB_IRON); sbQ(F, t - hw, t + hw, out, y + 0.45, y + 0.51, SB_IRON);
    for (const e of [-hw, hw - 0.07]) sbQ(F, t + e, t + e + 0.07, out, y, y + 0.93, SB_IRON);
    if (f) { const k = f % 2 ? 1 : -1; for (const h of [1, -1]) sbSlope(F, [t - k * 1.1, out * 0.7, y - fh + 0.1], [t + k * 0.9, out * 0.7, y], [t + k * 0.9, out * 0.7, y + 0.28], [t - k * 1.1, out * 0.7, y - fh + 0.38], [0, h, 0], SB_IRON); }
  }
  F.s.fineFrom(m);
}
// A canted bay of windows: `out` proud, from y0 up `floors` storeys.
export function sbBay(F: SbFace, t: number, w: number, y0: number, fh: number, floors: number, c: number, trim: number, win: SbWin, cell: number) {
  const out = Math.min(0.78, F.high - 0.03), k = Math.min(out, w * 0.26), t0 = t - w / 2, t1 = t + w / 2, y1 = y0 + fh * floors;
  sbQ(F, t0 + k, t1 - k, out, y0, y1, c); sbWall(F, t0, 0, t0 + k, out, -1, 1, y0, y1, c); sbWall(F, t1 - k, out, t1, 0, 1, 1, y0, y1, c);
  const fw = w - 2 * k, n = fw > 2 ? 2 : 1;
  for (let i = 0; i < n; i++) sbStrip(F, t0 + k + fw * (i + 0.05) / n, t0 + k + fw * (i + 0.95) / n, out + 0.02, y0, fh, floors, win[0], win[1], win[2], c, cell + i);
  const e = 0.018;
  sbWallTiled(F, t0 + k * 0.1 - e, out * 0.1 + e, t0 + k * 0.9 - e, out * 0.9 + e, -1, y0, fh, floors, win, c, cell + 3); sbWallTiled(F, t1 - k * 0.9 + e, out * 0.9 + e, t1 - k * 0.1 + e, out * 0.1 + e, 1, y0, fh, floors, win, c, cell + 4);
  for (const [y, up, col] of [[y1, 1, trim], [y0, -1, shade(c, 0.7)]] as const) { sbTri(F, [t0, 0, y], [t0 + k, out, y], [t1 - k, out, y], [0, 0, up], col); sbTri(F, [t0, 0, y], [t1 - k, out, y], [t1, 0, y], [0, 0, up], col); }
}
export const sbWallTiled = (F: SbFace, t0: number, o0: number, t1: number, o1: number, ht: number, y0: number, fh: number, floors: number, win: SbWin, c: number, cell: number) =>
  sbWall(F, t0, o0, t1, o1, ht, 1, y0, y0 + fh * floors, c, win[0], cell + win[1] / 128, (win[2] - win[1]) / 128, 0, floors);

// Walk-up flats: brick or stucco under a cornice. Its model picks flat fronts, columns of canted bays, a light well
// between two wings or a tiled skirt over stucco, and the windows, their spacing and the fire escape.
export const sbWalkup: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), shop = b.shop > 0, gh = shop ? 4.2 : 3.75, fh = 3.05 + M(1) * 0.3, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh;
  const k = M(2), style = k < 0.3 && w >= 14 ? "well" : k < 0.58 ? "bays" : k < 0.76 && b.mat !== "brick" ? "tiled" : "flat", win = sbWins(b.mat)[Mi(3, 5)], back = FACADE.PUNCHED, re = b.done.includes("reface");
  const low = Mi(4, 3) === 0 ? b.wall : Mi(4, 3) === 1 ? b.trim : shade(b.wall, 0.78), rec = shop ? 0.3 : 0.12;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, back);
  const wd = 3.2 + M(5) * 1.2, wl = Math.min(b.d - 5, 5 + M(6) * 3), m0 = (R.a0 + R.a1) / 2 - wd / 2;
  const parts: SbRect[] = style === "well" ? [{ ...R, a1: m0, n1: R.n0 + wl }, { ...R, a0: m0 + wd, n1: R.n0 + wl }, { ...R, n0: R.n0 + wl }] : [R];
  if (style === "well") {
    sbBody(b, s, parts[2], y1, top, b.wall, fr, 0.06, back, up);
    parts.slice(0, 2).forEach((P, i) => {
      sbBody(b, s, { ...P, n1: P.n1 + 0.06 }, y1, top, b.wall, [0, ...(fr.includes(i + 1) ? [i + 1] : [])]);   // (as far as the range's box, which stands back behind its skin)
      const W = sbFace(b, s, P, 2 - i); sbColumns(b, { ...W, which: 3 }, 0, W.L, wl > 6 ? 2 : 1, 0.02, y1, fh, up, win, b.wall, rnd);   // the windows on the well
    });
    const W = { ...sbFace(b, s, parts[2], 0), which: 3 }; sbSkin(W, y1, top, b.wall, b.mat, 0, m0 - R.a0, m0 - R.a0 + wd); sbColumns(b, W, m0 - R.a0, m0 - R.a0 + wd, 1, 0.02, y1, fh, up, win, b.wall, rnd);
    const f = sbFace(b, s, R, 0); sbFlat(f, m0 - R.a0, m0 - R.a0 + wd, -wl, 0, y1 + 0.02, b.roof);
  } else sbBody(b, s, R, y1, top, b.wall, fr, 0.06, back, up);
  const esc = M(7) < 0.6 && style !== "bays" && !re;
  for (const q of fr) {
    const G = sbFace(b, s, R, q);
    sbBase(b, G, { y1, head: shop ? 3.45 : 3.1, pitch: shop ? 3.6 : 3, pier: shop ? 0.5 : 0.35, rec, c: low, mat: b.mat, sign: shop, entry: shop ? "plain" : M(8) < 0.5 ? "stone" : "arch",
      fill: (i, n, g) => shop ? (M(9) < 0.5 ? "shop" : "oldshop") : g === 1 && i === n - 1 && b.year > 1922 && q === 0 ? "roller" : "window" });
    sbBar(G, 0, G.L, y1 - 0.16, y1 + 0.12, 0.12, b.trim, 0, "ftu");
    const wings = style === "well" && q === 0 ? parts.slice(0, 2) : style === "well" ? [{ ...R }] : [R];
    wings.forEach((P, wi) => {
      const F = sbFace(b, s, P, q);
      if (style === "well" && q === 0) { F.c0 = wi === 0 && F.c0; F.c1 = wi === 1 && F.c1; }
      if (re) { sbReface(b, F, y1 + 0.12, (top - y1 - 0.12) / up, up, rnd); return; }
      sbSkin(F, y1, top, b.wall, b.mat);
      const n = sbRound(F.L / (2.7 + M(10) * 1.1), 1), p = F.L / n;
      if (style === "bays") {
        const bw = Math.min(3.4, 2.5 + M(11)), nb = F.L > 15 ? 3 : F.L > 8.5 ? 2 : 1, sp = F.L / nb;
        for (let i = 0; i < nb; i++) sbBay(F, sp * (i + 0.5), bw, y1 + 0.14, fh, up, M(13) < 0.4 ? b.trim : b.wall, b.trim, win[3] > 2.5 ? sbWins(b.mat)[0] : win, 5 * i);
        const gap = sp - bw; if (gap > 1.9) for (let i = 1; i < nb; i++) sbColumns(b, F, sp * i - 0.8, sp * i + 0.8, 1, 0.02, y1, fh, up, SB_SMOOTH_WIN[3], b.wall, rnd);
      } else {
        sbColumns(b, F, 0, F.L, n, 0.02, y1, fh, up, win, b.wall, rnd, win[3] < 1.7 && p > 3.3 && M(14) < 0.6 ? 1.55 : 0);
        if (M(15) < 0.45) for (let f = 1; f < up; f++) sbQ(F, 0.02, F.L - 0.02, 0.03, y1 + fh * f - 0.12, y1 + fh * f + 0.06, b.trim);   // string courses
        if (esc && q === 0 && (wi === 1 || wings.length === 1)) { const i = wings.length === 1 ? Mi(16, n) : n >> 1; sbEscape(F, Math.max(1.6, Math.min(F.L - 1.6, p * (i + 0.5))), y1, fh, up); }
      }
    });
    wings.forEach((P, wi) => {
      const F = sbFace(b, s, P, q); if (style === "well" && q === 0) { F.c0 = wi === 0 && F.c0; F.c1 = wi === 1 && F.c1; }
      if (re) return;
      if (style === "tiled") sbSkirt(F, 0, F.L, top + 0.1, 1.15, 0.8, SB_TILE);
      else { const h = 0.65 + M(17) * 0.2, o = 0.45 + M(18) * 0.4, out = style === "bays" ? 0.83 : o; /* (its foot stays over the top windows' heads) */ sbCornice(F, top + 0.45, h, out, M(19) < 0.6 ? b.trim : shade(b.wall, 0.7)); if (M(20) < 0.5 && !q) sbBrackets(F, top + 0.45 - h * 0.42, h * 0.5, out * 0.5 + 0.12, sbRound(F.L / 2, 3, 8), b.trim); }
    });
  }
  let T = { R: style === "well" ? parts[2] : R, y: top };
  if (style === "well") { sbRoof(b, s, parts[2], top, 0.55, b.wall); for (const P of parts.slice(0, 2)) sbRoof(b, s, P, top, 0.5, b.wall); }
  else sbRoof(b, s, R, top, style === "flat" && M(21) < 0.4 ? 0.95 : 0.55, b.wall);
  if (style === "flat" && !re && M(21) < 0.4) { const F = sbFace(b, s, R, 0); sbBar(F, w * 0.32, w * 0.68, top + 0.4, top + 1.6, 0.05, b.wall, -0.3, "feb"); sbBar(F, w * 0.3, w * 0.7, top + 1.6, top + 1.78, 0.14, b.trim, -0.4, "fetub"); }   // a raised middle to the parapet
  if (b.done.includes("storey")) T = sbAdded(b, s, T.R, top);
  sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey") && M(22) < 0.6, units: 1, tank: true });
};

// Flats round a forecourt: two wings and a back range (U), or one wing and a range (L), stucco or brick, under tiled
// skirts or plain parapets, with a gate or a door in the wing on the pavement.
export const sbCourt: SbDraw = (b, g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), gh = 3.35, fh = 2.95 + M(1) * 0.2, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, tiled = M(2) < 0.6;
  const win = b.mat === "brick" ? SB_BRICK_WIN[Mi(3, 5)] : SB_SMOOTH_WIN[Mi(3, 5)], L = w < 20 || M(4) < 0.25, flip = M(5) < 0.5;
  const cw = Math.max(5, w * (L ? 0.42 + M(6) * 0.1 : 0.32 + M(6) * 0.14)), cd = Math.min(b.d - 6, 5.5 + M(7) * 5), E = entryOf(b), gw = E ? E.keep[1] - b.door + 0.15 : 1.3;
  let c0 = L ? (flip ? 0 : w - cw) : (w - cw) / 2 + (M(8) - 0.5) * 1.5, c1 = c0 + cw;
  if (E) {   // an edge of the court that would cross the entrance stands clear of it
    const D = b.door - R.a0;
    if (c0 > 1 && Math.abs(D - c0) < gw + 0.05) { c0 = D < c0 ? Math.min(c1 - 3.5, D + gw + 0.05) : D - gw - 0.05; if (c0 < 1) c0 = 0; }
    if (c1 < w - 1 && Math.abs(D - c1) < gw + 0.05) { c1 = D > c1 ? Math.max(c0 + 3.5, D - gw - 0.05) : D + gw + 0.05; if (c1 > w - 1) c1 = w; }
  }
  const boxes: { R: SbRect; skins: number[]; wing: number }[] = [{ R: { ...R, n0: R.n0 + cd }, skins: [0, ...fr.slice(1)], wing: 0 }];
  if (c0 > 1) boxes.push({ R: { ...R, a1: R.a0 + c0, n1: R.n0 + cd }, skins: [0, 2, ...(fr.includes(1) ? [1] : [])], wing: 1 });
  if (c1 < w - 1) boxes.push({ R: { ...R, a0: R.a0 + c1, n1: R.n0 + cd }, skins: [0, 1, ...(fr.includes(2) ? [2] : [])], wing: 2 });
  const door = b.door - R.a0, inCourt = E ? door > c0 && door < c1 : door > c0 - 0.6 && door < c1 + 0.6, wainscot = shade(b.wall, 0.8), skirt = M(9) < 0.7 ? SB_TILE : b.roof;
  for (const B of boxes) {
    const P = B.R, own = E && B.wing && !inCourt && b.door > P.a0 && b.door < P.a1 ? E : null;   // (the wing whose front has the entrance)
    if (own?.kind === ENTRY.recess) { sbGround(b, s, { ...P, n1: P.n1 + 0.06 }, SB_G, y1, b.wall, B.skins, 0.06, FACADE.PUNCHED); sbBody(b, s, { ...P, n1: P.n1 + 0.06 }, y1, top, b.wall, B.skins, 0.06, FACADE.PUNCHED, up); } else sbBody(b, s, B.wing ? { ...P, n1: P.n1 + 0.06 } : P, SB_G, top, b.wall, B.skins, 0.06, FACADE.PUNCHED, b.floors);
    for (const q of B.skins) {
      const F = sbFace(b, s, P, q), court = (B.wing === 1 && q === 2) || (B.wing === 2 && q === 1) || (!B.wing && q === 0);
      if (court) F.which = 3; if (B.wing) { F.c0 = q === 0 ? B.wing === 2 || F.c0 : true; F.c1 = q === 0 && (B.wing === 1 || F.c1); }
      if (court && B.wing) F.high = 0.8;
      const r0 = !B.wing && q === 0 ? c0 : 0, r1 = !B.wing && q === 0 ? c1 : F.L, n = sbRound((r1 - r0) / 3.1, 1);
      if (own && q === 0) { sbCutWall(b, F, 0, F.L, SB_G, top, b.wall, b.mat); for (const [t0, t1] of [[0, own.keep[0] - F.a - 0.02], [own.keep[1] - F.a + 0.02, F.L]]) if (t1 - t0 > 0.03) sbQ(F, t0, t1, 0.012, SB_G, SB_G + 0.9, wainscot); }
      else { sbSkin(F, SB_G, top, b.wall, b.mat, 0, r0, r1); sbQ(F, r0, r1, 0.012, SB_G, SB_G + 0.9, wainscot); }
      if (!court && b.done.includes("reface")) sbReface(b, F, y1, fh, up, rnd); else sbColumns(b, F, r0, r1, n, 0.02, y1, fh, up, win, b.wall, rnd);
      const bay = B.wing && q === 0 && !inCourt && door > P.a0 - R.a0 && door < P.a1 - R.a0 ? b.door - P.a0 : -9, dt = !B.wing && q === 0 ? (c0 + c1) / 2 : -9;
      for (let i = 0; i < n; i++) { const m = r0 + (r1 - r0) * (i + 0.5) / n; const ww = Math.min(win[3], (r1 - r0) / n * 0.92) / 2; if (Math.abs(m - bay) > (own ? gw : 1.2) + ww && Math.abs(m - dt) > 1.05 + ww) sbStrip(F, m - ww, m + ww, 0.025, SB_G + 0.2, 3.1, 1, win[0], win[1], win[2], b.wall, 50 + i); }
      if (own && q === 0) drawEntry(s, b, { hood: true }); else if (bay > -9) sbEntry(b, { ...F, which: 0 }, Math.max(1.3, Math.min(F.L - 1.3, bay)), M(10) < 0.5 ? "arch" : "stone", y1);
      if (dt > -9) { sbPic(F, dt - 1, dt + 1, 0.03, SB_G, SB_G + 3.1, sbFanDoor(Mi(11, 2)), b.trim); if (up > 1) sbBar(F, dt - 1.7, dt + 1.7, y1 + fh - 0.1, y1 + fh + 0.85, 0.9, b.trim, 0); }
      const e1 = q === 0 && !B.wing;
      if (tiled) sbSkirt(F, e1 ? c0 : 0, e1 ? c1 : F.L, top + 0.05, 1.1, 0.7, skirt, 0.35); else { sbBar(F, r0, r1, top + 0.35, top + 0.62, 0.22, b.trim, 0, "ftu"); sbQ(F, r0, r1, 0, top, top + 0.4, b.wall); }
    }
    sbRoof(b, s, P, top, tiled ? 0 : 0.5, b.wall);
    if (tiled) { const F = sbFace(b, s, P, 0); sbFlat(F, 0.35, F.L - 0.35, -(P.n1 - P.n0), -0.35, top + 1.1, b.roof); for (const q of [1, 2, 3]) { const E = sbFace(b, s, P, q); if (!B.skins.includes(q)) sbQ(E, 0.02, E.L, -0.01, top, top + 1.1, b.wall); } }
    if (!tiled && B.wing && M(12) < 0.6) { const F = sbFace(b, s, P, 0), W = F.L; sbBar(F, W * 0.25, W * 0.75, top + 0.5, top + 1.5, 0.03, b.wall, -0.3); for (const e of [0, 1]) { const x = (f: number) => (e ? W - f * W : f * W); sbTri(F, [x(0.08), 0.02, top + 0.55], [x(0.25), 0.02, top + 0.55], [x(0.25), 0.02, top + 1.3], [0, 1, 0], b.wall); } }   // a shaped gable on each wing
  }
  // The court: paving and lawn, a hedge along the pavement and a gate.
  const F = sbFace(b, s, R, 0), mid = inCourt ? E ? door : Math.max(c0 + 1.3, Math.min(c1 - 1.3, door)) : (c0 + c1) / 2, gd = inCourt && E ? (entryCut(b)?.d ?? 0.25) + 0.3 : 0, r = frontRect(b.side, R.a0 + c0, R.a0 + c1, R.n0 + gd, R.n0 + cd), p = frontRect(b.side, R.a0 + mid - 0.9, R.a0 + mid + 0.9, R.n0 + gd, R.n0 + cd);   // (behind a gatehouse as deep as `gd`)
  g.boxTop((r.x0 + r.x1) / 2, SB_G + 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0, 0x5f8a4a); g.boxTop((p.x0 + p.x1) / 2, SB_G + 0.03, (p.z0 + p.z1) / 2, p.x1 - p.x0, 0.02, p.z1 - p.z0, 0xb9a48c);
  const wall = M(13) < 0.5, gh2 = wall ? 1.1 : 0.9, gate = inCourt ? gw : 0.9;
  for (const [t0, t1] of [[c0, mid - gate], [mid + gate, c1]]) if (t1 - t0 > 0.6) sbBlock(b, s, R.a0 + t0, R.a0 + t1, R.n0 + 0.02, R.n0 + (wall ? 0.3 : 0.8), SB_G, SB_G + gh2, wall ? b.wall : 0x3f6b38);
  if (inCourt && E) {   // a gatehouse round the entrance
    const C = entryCut(b), a0 = Math.max(R.a0 + c0, b.door - gw), a1 = Math.min(R.a0 + c1, b.door + gw), n1 = R.n0 + gd, yg = Math.max(SB_G + 3.2, E.top + 0.6), W = a1 - a0, dg = gd;
    if (C) { sbBlock(b, s, a0, C.a0 + 0.01, R.n0, n1, SB_G, yg, b.wall); sbBlock(b, s, C.a1 - 0.01, a1, R.n0, n1, SB_G, yg, b.wall); sbBlock(b, s, C.a0 + 0.01, C.a1 - 0.01, R.n0 + C.d + 0.06, n1, SB_G, yg, b.wall); sbBlock(b, s, C.a0 + 0.01, C.a1 - 0.01, R.n0, R.n0 + C.d + 0.06, C.y1 - 0.01, yg, b.wall); }
    else sbBlock(b, s, a0, a1, R.n0, n1, SB_G, yg, b.wall);
    const G = sbFace(b, s, { ...R, a0, a1 }, 0), m = -dg / 2, yr = yg + 0.5 + dg * 0.1;
    if (tiled) { sbSlope(G, [-0.1, 0.03, yg], [W + 0.1, 0.03, yg], [W + 0.1, m, yr], [-0.1, m, yr], [0, 1, 1], skirt); sbSlope(G, [-0.1, -dg - 0.05, yg], [W + 0.1, -dg - 0.05, yg], [W + 0.1, m, yr], [-0.1, m, yr], [0, -1, 1], skirt); for (const [x, d] of [[0, -1], [W, 1]]) sbTri(G, [x, 0, yg], [x, -dg, yg], [x, m, yr - 0.03], [d, 0, 0], b.wall); }
    else sbBlock(b, s, a0 - 0.1, a1 + 0.1, R.n0 + 0.01, n1 + 0.05, yg, yg + 0.25, b.trim);
    drawEntry(s, b, { wall: shade(b.wall, 0.75) });
  } else if (inCourt) {
    const G = sbFace(b, s, { ...R, a0: R.a0 + mid - 1.3, a1: R.a0 + mid + 1.3 }, 0); G.c0 = G.c1 = true;
    sbBlock(b, s, R.a0 + mid - 1.3, R.a0 + mid + 1.3, R.n0, R.n0 + 0.55, SB_G, SB_G + 3.2, b.wall); sbPic(G, 0.3, 2.3, 0.02, SB_G, SB_G + 2.95, sbFanDoor(Mi(11, 2)), b.trim);
    if (tiled) { sbSlope(G, [-0.1, 0.03, SB_G + 3.2], [2.7, 0.03, SB_G + 3.2], [2.7, -0.28, SB_G + 3.75], [-0.1, -0.28, SB_G + 3.75], [0, 1, 1], skirt); sbSlope(G, [-0.1, -0.6, SB_G + 3.2], [2.7, -0.6, SB_G + 3.2], [2.7, -0.28, SB_G + 3.75], [-0.1, -0.28, SB_G + 3.75], [0, -1, 1], skirt); } else sbBlock(b, s, R.a0 + mid - 1.4, R.a0 + mid + 1.4, R.n0 + 0.01, R.n0 + 0.6, SB_G + 3.2, SB_G + 3.45, b.trim);
  }
  for (const e of [0.22, 0.8]) { const t = c0 + cw * e; if (Math.abs(t - mid) > 1.6 && cd > 4) { const [x, z] = sbPt(F, t, -cd * 0.55); s.lathe("column", [[0.55, 0], [1, 0.22], [0.86, 0.62], [0, 1]], x, SB_G, z, 0.7, 3.4 + M(14) * 2, 0x3f6b3a, 5); } }
  sbRoofTop(b, s, { ...R, n0: R.n0 + cd }, top + (tiled ? 1.1 : 0), rnd, { units: 1 });
};

// Art deco flats: piers rising past a stepped parapet, or the later streamlined kind with banded walls, corner windows and a fin.
export const sbDeco: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), shop = b.shop > 0, gh = 4.5, fh = 3.05 + M(1) * 0.25, stream = M(2) < 0.35, y1 = SB_G + gh;
  const set = b.floors > 5 && !stream && M(3) < 0.65 ? 1 + Mi(4, 2) : 0, mainF = b.floors - 1 - set, top = y1 + mainF * fh, re = b.done.includes("reface"), rec = 0.32;
  const pc = M(5) < 0.5 ? b.trim : shade(b.wall, 1.08), sp = M(6) < 0.45 ? b.accent : shade(b.wall, 0.72), v = [0, 1, 3, 2][Mi(7, 4)];
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.PUNCHED); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.02, FACADE.PUNCHED, mainF);
  sbRoof(b, s, sbBehind(b, R, rec), top, 0.5, b.wall);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, n = sbRound(L / (2.9 + M(8) * 0.8), 3), odd = n % 2 ? n : n + 1, k = stream ? n : odd, p = L / k;
    sbBase(b, F, { y1, head: 3.5, pitch: shop ? 3.8 : 3, pier: 0.6, rec, c: M(9) < 0.5 ? shade(b.wall, 0.7) : pc, sign: shop, entry: "deco", fill: () => shop ? "shop" : "window" });
    sbBar(F, 0, L, y1 - 0.12, y1 + 0.16, 0.14, sp, 0, "ftu");
    if (re) { sbReface(b, F, y1 + 0.16, (top - y1 - 0.16) / mainF, mainF, rnd, 0.02); sbWall(F, 0.02, -rec, 0.02, 0, -1, 0, y1, top, b.wall); sbWall(F, L - 0.02, -rec, L - 0.02, 0, 1, 0, y1, top, b.wall); sbFlat(F, 0.02, L - 0.02, -rec - 0.02, 0.02, top + 0.01, b.roof); continue; }
    if (stream) {
      // Bands of wall and window wrap the corners, with a plain middle and a fin over the door.
      const e = Math.min(4.6, L * 0.32), ft = q ? L * 0.5 : Math.max(e + 1, Math.min(L - e - 1, b.door - F.a));
      sbSkin(F, y1, top, b.wall, "stucco"); const cw = Math.floor(rnd() * 40), W = SB_SMOOTH_WIN[1];
      for (const [t0, t1, c] of [[e - 0.1, ft - 0.5, cw], [ft + 0.5, L - e + 0.1, cw + 5]]) for (let i = 0, m = sbRound((t1 - t0) / 3.2, 1), p = (t1 - t0) / m; i < m; i++) { const hw = Math.min(W[3], p * 0.88) / 2; if (hw > 0.5) sbStrip(F, t0 + p * (i + 0.5) - hw, t0 + p * (i + 0.5) + hw, 0.02, y1, fh, mainF, W[0], W[1], W[2], b.wall, c + i); }   // (clear of the fin)
      for (let f = 0; f < mainF; f++) { const y = y1 + f * fh; for (const [t0, t1] of [[0.02, e - 0.3], [L - e + 0.3, L - 0.02]]) sbPic(F, t0, t1, 0.02, y + 0.95, y + 2.45, SB_FOUR, 0xffffff, f * 3 + q, f); for (const h of [0.72, 2.55]) sbBar(F, 0, L, y + h, y + h + 0.13, 0.1, pc, 0, "ftu"); }
      sbBar(F, ft - 0.4, ft + 0.4, y1 + 0.1, top + 2.6, 0.6, M(6) < 0.45 ? shade(b.trim, 0.95) : sp, -0.02, "fetb"); sbQ(F, 0.02, L - 0.02, 0.02, top, top + 0.62, pc); sbWall(F, 0.02, -rec, 0.02, 0, -1, 0, y1, top + 0.6, b.wall); sbWall(F, L - 0.02, -rec, L - 0.02, 0, 1, 0, y1, top + 0.6, b.wall);
      sbFlat(F, 0.02, L - 0.02, -rec, 0.02, top + 0.62, pc); sbWall(F, 0.02, -rec, L - 0.02, -rec, 0, -1, top, top + 0.62, shade(pc, 0.8));
      continue;
    }
    const cell = Math.floor(rnd() * 40), mid = (k - 1) / 2, wide = M(10) < 0.5 ? 1 : 0;
    for (let i = 0; i < k; i++) sbStrip(F, p * i + 0.2, p * (i + 1) - 0.2, -rec + 0.02, y1, fh, mainF, sbVar(FACADE.DECO, v), v === 2 ? 26 : 34, v === 2 ? 102 : 94, sp, cell + i);
    for (let i = 0; i <= k; i++) {   // the piers, taller to the middle
      const far = Math.min(Math.abs(i - mid), Math.abs(i - mid - 1)), big = far <= wide && k > 3, h = big ? 1.9 : far === wide + 1 ? 1.15 : 0.65, pw = i === 0 || i === k ? 1.1 : big ? 0.8 : 0.55;
      const t0 = i === 0 ? 0.015 : i === k ? L - pw : p * i - pw / 2, t1 = i === k ? L - 0.015 : t0 + pw; sbBar(F, t0, t1, y1, top + h, big ? 0.12 : 0, pc, -rec, "fetb");
    }
    for (let i = 0; i < k; i++) { const far = Math.abs(i - mid), h = far <= wide ? 1.35 : far === wide + 1 ? 0.8 : 0.35; sbBar(F, i || F.c0 ? p * i : 0.027, i < k - 1 || F.c1 ? p * (i + 1) : L - 0.027, top - 0.18, top + h, -0.08, far <= wide ? sp : shade(b.wall, 0.95), -rec - 0.3, far === wide || far === wide + 1 || i === 0 || i === k - 1 ? "fetub" : "ftub"); }   // (its ends show where it steps)
  }
  if (set) {
    const T: SbRect = { a0: R.a0 + 2.2, a1: R.a1 - 2.2, n0: R.n0 + 2.6, n1: R.n1 - 2 }, y2 = top + set * fh; sbBody(b, s, T, top, y2, b.wall, [0, 1, 2, 3]);
    for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, T, q); sbTiled(F, 0, F.L, 0, top, fh, set, sbVar(FACADE.DECO, v), b.wall, sbRound(F.L / 3, 1), 4); sbBar(F, 0, F.L, y2 + 0.2, y2 + 0.55, 0.12, pc, -0.2, "ft"); }
    sbRoof(b, s, T, y2, 0.5, b.wall); sbRoofTop(b, s, T, y2, rnd, { house: true });
  } else { const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey"), units: 1 }); }
};

// A warehouse or a factory now lofts: piers, wide windows of small steel panes in every bay, a loading door or two.
// Its model picks brick with flat or arched heads or a concrete frame, the bays, the parapet and what the roof carries.
export const sbLoft: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), shop = b.shop > 0, frame = b.mat === "concrete", gh = 4.7, fh = 3.7 + M(1) * 0.5, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.38;
  const arched = !frame && M(2) < 0.35, re = b.done.includes("reface"), pw = frame ? 0.55 : 0.85 + M(3) * 0.3, pitch = arched ? 3.9 : 4.6 + M(4) * 1.2, span = frame ? shade(b.wall, 0.88) : b.wall, yb = top - (frame ? 0.24 : 0.32), band = M(5) < 0.5 ? b.trim : shade(b.wall, 0.75);
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.PUNCHED); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.02, sbVar(FACADE.VICT_MILL, 0), up);
  const T0 = { R, y: top }, painted = M(6) < 0.45;
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, n = sbRound(L / pitch, 2, 7), p = L / n, cell = Math.floor(rnd() * 40);
    sbBase(b, F, { y1, head: 3.85, pitch: p > 5 ? p : 4.4, pier: pw, rec, c: M(7) < 0.3 ? b.trim : b.wall, sign: shop && M(8) < 0.6, entry: "plain", arch: arched && M(9) < 0.6, fill: (i, m, g) => shop && (i + g) % 3 !== 2 ? (M(15) < 0.5 ? "shop" : "tall") : (i + g + b.model) % 3 === 0 ? "roller" : "steel" });
    if (re) { sbReface(b, F, y1, fh, up, rnd, 0.02); sbWall(F, 0.02, -rec, 0.02, 0, -1, 0, y1, top, b.wall); sbWall(F, L - 0.02, -rec, L - 0.02, 0, 1, 0, y1, top, b.wall); sbFlat(F, 0.02, L - 0.02, -rec - 0.02, 0.02, top + 0.01, b.roof); continue; }
    sbSkin(F, y1, top, span, frame ? "concrete" : "brick", -rec);
    for (let i = 0; i < n; i++) {
      const t0 = p * i + (i ? pw / 2 : pw), t1 = p * (i + 1) - (i < n - 1 ? pw / 2 : pw);
      if (arched) sbStrip(F, t0, t1, -rec + 0.02, y1, fh, up, FACADE.VICT_MILL, 14, 114, b.wall, cell + i);
      else for (let f = 0; f < up; f++) {
        const y = y1 + fh * f, fill = b.done.includes("bricked") && rnd() < 0.15;
        if (fill) sbQ(F, t0, t1, -rec + 0.03, y + 0.75, y + fh - 0.4, shade(b.wall, 0.84)); else sbPic(F, t0 + 0.05, t1 - 0.05, -rec + 0.02, y + (frame ? 0.6 : 0.8), y + fh - (frame ? 0.25 : 0.45), M(10) < 0.75 ? SB_STEEL : SB_GLASS4, 0xffffff, cell + i, f);
      }
    }
    for (let i = 0; i <= n; i++) { const t0 = i === 0 ? 0.015 : i === n ? L - pw : p * i - pw / 2; sbBar(F, t0, i === n ? L - 0.015 : t0 + pw, y1, yb + 0.02, 0, b.wall, -rec, "fe"); }
    if (frame) for (let f = 0; f < up; f++) sbBar(F, 0.02, L - 0.02, y1 + fh * f - 0.28, y1 + fh * f + 0.1, -0.05, shade(b.wall, 1.06), -rec, "ftu"); else sbBar(F, 0, L, y1 - 0.1, y1 + 0.2, 0.1, band, 0, "ftu");
    // The head of the wall: a deep band, corbelled out or stepped up over the middle, perhaps with a painted name.
    const h = 0.9 + M(11) * 0.6; sbQ(F, 0.015, L - 0.015, 0, yb, top + h, b.wall); sbFlat(F, 0.02, L - 0.02, -rec, 0, yb, SB_DARK, -1); sbFlat(F, 0.02, L - 0.02, -0.3, 0, top + h, shade(b.wall, 0.8)); sbWall(F, 0.3, -0.3, L - 0.3, -0.3, 0, -1, top, top + h, shade(b.wall, 0.8));
    for (const [t, d] of [[0.015, -1], [L - 0.015, 1]]) sbWall(F, t, -rec - 0.1, t, 0, d, 0, yb, top + h, b.wall);
    if (painted && q === 0) sbQ(F, L * 0.12, L * 0.88, 0.012, top - 0.12, top + h - 0.25, M(12) < 0.5 ? b.trim : b.accent); else sbBar(F, 0, L, top + h - 0.35, top + h + 0.04, 0.22, band);
    if (M(13) < 0.4 && !painted) { sbBar(F, L * 0.34, L * 0.66, top + h, top + h + 1, 0.02, b.wall, -0.3, "feb"); sbBar(F, L * 0.33, L * 0.67, top + h + 1, top + h + 1.2, 0.16, band, -0.35, "fetub"); }
  }
  sbRoof(b, s, sbBehind(b, R, 0.31), top, 0.6, b.wall);
  const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : T0;
  if (!b.done.includes("storey") && M(14) < 0.4 && b.d > 13) {   // north lights along the roof
    const F = sbFace(b, s, R, 0); for (let i = 0; i < 2; i++) { const o = -4.5 - i * 4.2; sbSlope(F, [1.5, o - 3.4, top], [w - 1.5, o - 3.4, top], [w - 1.5, o, top + 1.9], [1.5, o, top + 1.9], [0, -0.4, 1], SB_METAL); sbQ(F, 1.5, w - 1.5, o, top, top + 1.9, 0xffffff, SB_STEEL[0], 2, 0, 0, 0); sbPic(F, 1.5, w - 1.5, o + 0.02, top + 0.4, top + 1.85, SB_STEEL, 0xffffff, i); for (const [t, d] of [[1.5, -1], [w - 1.5, 1]]) sbTri(F, [t, o, top], [t, o - 3.4, top], [t, o, top + 1.9], [d, 0, 0], shade(b.wall, 0.8)); }
  } else sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey"), units: 2, tank: true });
};

// Concrete flats of the fifties to the seventies. Its model picks balconies across the whole front, access galleries with a
// stair tower, scattered balconies on a plain wall, or a frame filled with coloured panels, over parking or a lobby.
export const sbSlab: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), gh = 3.65 + (b.floors > 7 ? 0.6 : 0), fh = 2.75 + M(1) * 0.15, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh;
  const kind = (["balcony", "gallery", "scatter", "panel"] as const)[Mi(2, 4)], deep = kind === "balcony" || kind === "gallery", rec = deep ? 1.5 : 0.1, slab = shade(b.wall, 1.1), tone = M(3) < 0.4 ? lerpColor(b.accent, b.wall, 0.35) : b.trim, park = b.floors < 9 && M(4) < 0.65, brec = 1.3;
  sbGround(b, s, R, SB_G, y1, shade(b.wall, 0.8), fr, brec + 0.06); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, FACADE.PUNCHED, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, n = sbRound(L / (3.4 + M(5) * 0.6), 2), p = L / n, cell = Math.floor(rnd() * 40), gr = b.door - R.a0 < F.L / 2 ? L : 0;
    sbBase(b, F, { y1, head: gh - 0.45, pitch: park ? 3.2 : 4.6, pier: 0.35, rec: brec, c: b.wall, entry: "glass", mat: "concrete", hw: 1.6, fill: (i, _n, g) => (park && !(q && i < 1) ? ((i + g + b.model) % 5 === 0 ? "roller" : "carport") : "lobby") });
    if (deep) {
      const gal = kind === "gallery", tw = gal ? 3.4 : 0, D = b.door - R.a0, w = R.a1 - R.a0, next0 = q === 0 ? D >= b.d / 2 : q === 1 ? D >= w / 2 : D < w / 2;   // (whether the other front's stair tower stands at this one's t = 0)
      const t0 = gal && gr === 0 ? tw : gal && F.c0 && next0 ? rec + 1 : 0, t1 = gal && gr ? L - tw : gal && F.c1 && D >= b.d / 2 ? L - rec - 1 : L, g0 = F.c0 && t0 === 0 ? rec : t0, g1 = F.c1 && t1 === L ? L - rec : t1, m = sbRound((g1 - g0) / 3.6, 1), pp = (g1 - g0) / m, solid = M(6) < 0.6;   // (A corner without one is solid as deep as the balconies.)
      sbTiled(F, g0, g1, -rec, y1, fh, up, gal ? sbVar(FACADE.APARTMENT, 3) : [FACADE.CURTAIN, sbVar(FACADE.OFFICE, 3), sbVar(FACADE.OFFICE, 0)][Mi(7, 3)], b.wall, m, cell);
      for (let f = 0; f < up; f++) {
        const y = y1 + fh * f; sbFlat(F, t0, t1, -rec, 0, y - 0.18, shade(b.wall, 0.62), -1); if (!f) sbFlat(F, t0, t1, -rec, 0, y + 0.02, shade(b.wall, 0.8));   // (the lowest one's floor, which shows from above)
        if (solid) sbQ(F, t0, t1, 0.012, y - 0.18, y + 0.92, (f + Mi(8, 2)) % 2 && M(9) < 0.35 ? tone : slab); else { sbQ(F, t0, t1, 0.012, y - 0.18, y + 0.12, slab); sbQ(F, t0, t1, -0.03, y + 0.12, y + 0.95, gal ? SB_METAL : shade(tone, 0.8)); }
      }
      sbBar(F, t0, t1, top - 0.18, top + 0.5, 0, slab, -rec, "fetub");
      const fins = gal ? 1 : M(10) < 0.5 ? 1 : 2;
      for (let i = 0; i <= m; i += fins) { const p0 = i === 0 ? t0 + 0.02 : i + fins > m ? Math.min(g1 - 0.012, t1 - 0.24) : g0 + pp * i - 0.1, p1 = i === 0 ? Math.max(g0 + 0.012, t0 + 0.24) : i + fins > m ? t1 - 0.02 : p0 + 0.22; sbBar(F, p0, p1, y1 - 0.18, top, 0.02, b.wall, -rec - 0.1, "fe"); }
      if (gal) { const a = gr ? L - tw : 0.02; sbBar(F, a, a + tw - 0.02, y1 - 0.2, top + 2.4, 0.03, shade(b.wall, 0.9), -rec - 1, "fetub"); sbStrip(F, a + tw * 0.36, a + tw * 0.64, 0.05, y1, fh, up, sbVar(FACADE.BRUTALIST, 1), 24, 54, tone, cell); }
    } else if (kind === "scatter") {
      sbSkin(F, y1, top, b.wall, b.mat); const win = SB_SMOOTH_WIN[[4, 2, 1][Mi(7, 3)]];
      sbColumns(b, F, 0, L, n, 0.02, y1, fh, up, win, b.wall, rnd); const step = Math.max(2 + Mi(8, 2), Math.ceil(up * n / 24)), blind = M(9) < 0.4;
      for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) if ((i + (blind ? 0 : f)) % step === Mi(10, 2)) { const y = y1 + fh * f; if (y > SB_LOW - 0.2) sbBar(F, p * i + 0.15, p * (i + 1) - 0.15, Math.max(SB_LOW, y - 0.1), y + 0.95, 0.85, tone, 0, "feu"); if (y > SB_LOW - 0.2) sbFlat(F, p * i + 0.16, p * (i + 1) - 0.16, 0, Math.min(0.84, F.high), Math.max(SB_LOW, y - 0.1) + 0.12, shade(tone, 0.75)); }
      sbBar(F, 0, L, top - 0.1, top + 0.55, 0.15, slab, 0, "ftu");
    } else {
      sbTiled(F, 0, L, 0, y1, fh, up, sbVar(FACADE.RIBBON, [0, 1, 3][Mi(7, 3)]), tone, n, cell);
      for (let f = 0; f <= up; f++) sbBar(F, 0, L, Math.max(SB_LOW, y1 + fh * f - 0.14), y1 + fh * f + 0.12, 0.14, slab, 0, "ftu");
      for (let i = 0; i <= n; i += 2) { const t = Math.max(0.17, Math.min(L - 0.17, p * i)); sbBar(F, t - 0.15, t + 0.15, y1, top, 0.17, slab, 0, "fe"); }
      const e = M(9) < 0.5 ? p : 0; if (e) sbBar(F, L - e, L, y1, top + 0.3, 0.2, shade(b.wall, 0.85), 0, "fet");   // a blind stair bay at one end
    }
    if (b.done.includes("reface") && !deep) for (let i = 0; i < n; i += 2) sbQ(F, p * i + p * 0.02, p * i + p * 0.17, 0.19, Math.max(SB_LOW, y1 + 0.2), top - 0.2, 0xc7713a);
  }
  sbRoof(b, s, sbBehind(b, R, rec), top, 0.45, b.wall); sbRoofTop(b, s, R, top, rnd, { house: kind !== "gallery", units: 2 });
};

// New flats, broken into upright planes of different material, depth and height, with balconies, big dark-framed windows
// and a set-back top floor.
export const SB_CLAD = [0x8a6242, 0x43484d, 0xe6e4dd, 0x9a5a44, 0x6f7a78, 0xc6b294];
export const sbCondo: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), shop = b.shop > 0, gh = shop ? 4.6 : 3.9, fh = 2.95 + M(1) * 0.15, up = b.floors - 2, y1 = SB_G + gh, top = y1 + up * fh;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.36, FACADE.PUNCHED);
  const k = sbRound(w / (6 + M(2) * 3), 2, 4), cut = [0]; for (let i = 0; i < k; i++) cut.push(cut[i] + 0.7 + M(10 + i) * 0.8); for (let i = 1; i <= k; i++) cut[i] *= w / cut[k];
  const two = [b.wall, SB_CLAD[Mi(3, 6)], M(4) < 0.5 ? b.trim : SB_CLAD[Mi(5, 6)]], glass = [SB_GLASS, SB_TWO, SB_FOUR, SB_THREE][Mi(6, 4)], bal = Mi(7, 3);
  const back: SbRect = { ...R, n0: R.n0 + 2.4 }; sbFlat(sbFace(b, s, R, 0), 0, w, -2.4, 0, y1 - 0.004, b.roof);   // (the ground floor's roof before the planes that stand back)
  sbBody(b, s, back, y1, top, b.wall, fr.slice(1), 0.06, sbVar(FACADE.APARTMENT, 2), up); sbRoof(b, s, back, top, 0, b.wall);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: gh - 0.75, pitch: shop ? 4.4 : 3.6, pier: 0.4, rec: 0.3, c: M(8) < 0.5 ? two[1] : shade(b.wall, 0.75), entry: "glass", sign: shop, mat: "stucco", fill: (i, n, g) => (shop ? "shop" : g === 1 && i === n - 1 && q === 0 ? "roller" : i % 2 ? "window" : "lobby") }); if (M(9) < 0.5) sbBar(F, 0, F.L, y1 - 0.05, y1 + 0.2, 0.5, two[2]); }
  for (let i = 0; i < k; i++) {
    const kind = (i + Mi(20, 3)) % 3, off = [0, 0.7, 1.5][(i * (1 + Mi(21, 2)) + Mi(22, 3)) % 3], more = kind === 0 ? 1.1 : kind === 1 ? 0.5 : 0, c = two[kind], P: SbRect = { ...R, a0: R.a0 + cut[i], a1: R.a0 + cut[i + 1], n0: R.n0 + off, n1: R.n0 + 2.4 };
    sbBody(b, s, P, y1, top + more, c, [0]);
    const F = sbFace(b, s, P, 0), L = F.L, n = kind === 2 ? 1 : sbRound(L / 3.2, 1), p = L / n, cell = Math.floor(rnd() * 40); F.c0 &&= i === 0; F.c1 &&= i === k - 1;
    sbQ(F, 0, L, 0, y1, top + more, c); sbFlat(F, 0, L, -(P.n1 - P.n0), 0, top + more - 0.004, shade(c, 0.8));
    for (let f = 0; f < up; f++) {
      const y = y1 + fh * f;
      if (kind === 2) sbPic(F, 0.35, L - 0.35, 0.02, y + 0.2, y + fh - 0.25, glass, 0xffffff, cell, f);
      else for (let j = 0; j < n; j++) { const g = p * (0.1 + ((j + f * Mi(23, 2)) % 2) * 0.12), ww = p * (kind ? 0.55 : 0.68); sbPic(F, p * j + g, p * j + g + ww, 0.02, y + (kind ? 0.75 : 0.3), y + fh - 0.35, glass, 0xffffff, cell + j, f); }
      // (Balconies stand in a plane set back, or hang from one a storey up.)
      if (kind === 2 || (bal === 1 && kind === 0 && (f + i) % 2 === 0)) { const t0 = kind === 2 ? 0.1 : p * 0.05, t1 = kind === 2 ? L - 0.1 : Math.min(L, p) - 0.1, bc = bal === 2 ? c : bal ? 0x9fb3ba : 0x54595d; const yb = Math.max(SB_LOW, y - 0.16); sbBar(F, t0, t1, yb, y + 0.1, Math.min(1.35, off + 0.8), two[2], 0, "fetu"); sbBar(F, t0, t1, y + 0.1, y + 1.05, Math.min(1.33, off + 0.78), bc, 0, "fe"); }
    }
    sbBar(F, 0, L, top + more, top + more + 0.16, 0.06, shade(c, 0.7), -0.3, "ft");
  }
  for (const q of fr.slice(1)) { const F = sbFace(b, s, { ...back }, q), n = sbRound(F.L / 3.4, 2), m = Math.floor(n / 2) * F.L / n; sbQ(F, 0, m, 0, y1, top, two[1]); sbQ(F, m, F.L, 0, y1, top + 0.5, two[0]); sbBar(F, m, F.L, top, top + 0.5, 0, shade(two[0], 0.85), -0.2, "etb"); for (let i = 0; i < n; i++) for (let f = 0; f < up; f++) sbPic(F, F.L * (i + 0.15) / n, F.L * (i + 0.85) / n, 0.02, y1 + fh * f + 0.4, y1 + fh * (f + 1) - 0.35, glass, 0xffffff, i, f); }
  // The top floor, back from every street, under a thin roof.
  const T: SbRect = { a0: R.a0 + (b.flank[0] === "party" ? 0.3 : 2), a1: R.a1 - (b.flank[1] === "party" ? 0.3 : 2), n0: R.n0 + 3.6, n1: R.n1 - 2 }, y2 = top + 3.1, tc = two[1 + Mi(24, 2)];
  sbBody(b, s, T, top, y2, tc, [0, 1, 2]); for (const q of [0, 1, 2]) { const F = sbFace(b, s, T, q); sbQ(F, 0, F.L, 0, top, y2, tc); if (!q || b.flank[q - 1] !== "party") sbQ(F, 0.4, F.L - 0.4, 0.02, top + 0.3, y2 - 0.35, 0xffffff, SB_GLASS[0], 5, sbRound(F.L / 3, 1), 24 / 128, 104 / 128); }
  { const F = sbFace(b, s, T, 0), e = M(25) < 0.5 ? 1.3 : 0.4; sbLid(F, T.n1 - T.n0, y2 + 0.2, 0.2, e, b.roof, two[2]); }
  sbRoofTop(b, s, T, y2 + 0.2, rnd, { units: 2 });
};

// A masonry office building in three parts: a tall base of big openings, a shaft of windows in columns, and a richer top
// under a heavy cornice. Its model picks arched or square openings, single, paired or wide windows, and the top.
export const sbOffice: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), tall = b.floors > 6 && M(1) < 0.6, cap = b.floors > 8 && M(2) < 0.5 ? 2 : 1, gh = 4.9, fh = 3.45 + M(3) * 0.25, mez = tall ? 1 : 0, shaft = b.floors - 1 - mez - cap;
  const y1 = SB_G + gh + mez * 3.4, y2 = y1 + shaft * fh, ch = 3.9, top = y2 + cap * ch - (cap - 1) * 0.3, rec = 0.45, re = b.done.includes("reface"), base = M(4) < 0.55 ? b.trim : shade(b.wall, 0.8), wide = M(5) < 0.35 && b.year > 1896, arched = M(6) < 0.45;
  const crown = M(7) < 0.5 ? b.trim : b.wall, win: SbWin = b.mat === "brick" ? SB_BRICK_WIN[Mi(8, 3)] : [SB_SMOOTH_WIN[0], SB_SMOOTH_WIN[1], SB_SMOOTH_WIN[3], [sbVar(FACADE.VICT_GRAND, 3), 28, 100, 2.1] as const][Mi(8, 4)], pitch = wide ? 4.6 + M(9) : 2.7 + M(9) * 1.5;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.PUNCHED); sbBody(b, s, R, y1, top, b.wall, fr, 0.2, FACADE.PUNCHED, shaft + cap);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, n = sbRound(L / pitch, 2), p = L / n, cell = Math.floor(rnd() * 40), pier = Math.min(1.5, p * 0.3 + 0.2);
    sbBase(b, F, { y1, head: gh + mez * 3.4 - 1.25, pitch: Math.max(3.6, p > 3.6 ? p : p * 2), pier: 0.95, rec, c: base, arch: arched, entry: "stone", hw: 1.5, sign: b.shop > 0 && !arched, fill: (i) => (tall ? "tall" : b.shop ? (i % 2 ? "oldshop" : "shop") : "lobby") });
    if (tall && !arched) sbBar(F, 0.95, L - 0.95, SB_G + 4.15, SB_G + 4.6, -rec + 0.3, shade(base, 0.7), -rec + 0.02, "ftu");
    sbBar(F, 0, L, y1 - 0.1, y1 + 0.3, 0.28, b.trim);
    if (re) { sbReface(b, F, y1 + 0.3, (top - y1 - 0.3) / (shaft + cap), shaft + cap, rnd, 0.02); for (const [t, d] of [[0.02, -1], [L - 0.02, 1]]) sbWall(F, t, -0.2, t, 0.02, d, 0, y1, top, b.wall); continue; }
    sbSkin(F, y1, y2, b.wall, b.mat, -0.14); sbSkin(F, y2, top, crown, b.mat, 0);
    if (wide) for (let i = 0; i < n; i++) for (let f = 0; f < shaft; f++) sbPic(F, p * i + pier / 2 + 0.05, p * (i + 1) - pier / 2 - 0.05, -0.12, y1 + fh * f + 0.75, y1 + fh * (f + 1) - 0.4, [SB_FOUR, SB_THREE, SB_TWO][Mi(10, 3)], 0xffffff, cell + i, f);
    else sbColumns(b, F, 0, L, n, -0.12, y1, fh, shaft, win, b.wall, rnd, p > 3.5 && win[3] < 1.9 ? Math.min(1.9, win[3] * 0.98) : 0);
    // Piers run up the shaft, broader at the ends.
    const every = M(11) < 0.3 ? n : 1, ww = wide ? 0 : p > 3.5 && win[3] < 1.9 ? Math.min(1.9, win[3] * 0.98) + win[3] : Math.min(win[3], p * 0.92), end = wide ? 9 : Math.max(0.12, (p - ww) / 2 - 0.05);   // (and an end one stops short of the first window)
    for (let i = 0; i <= n; i += every) { const pw = i === 0 || i === n ? Math.min(1.1, pier, end) : Math.min(0.7, pier * 0.6, end * 2); const t0 = i === 0 ? 0.015 : i === n ? L - pw : p * i - pw / 2; sbBar(F, t0, i === n ? L - 0.015 : t0 + pw, y1 + 0.3, y2, 0, b.wall, -0.14, "fe"); }
    sbBar(F, 0, L, y2 - 0.1, y2 + 0.22, 0.2, b.trim, -0.14, "ftu"); for (const [t, d] of [[0.02, -1], [L - 0.02, 1]]) sbWall(F, t, -0.2, t, 0, d, 0, y1, top, b.wall);
    const kinds: SbWin[] = [[SB_ARCHED[0], 30, 98, 2.1], [sbVar(FACADE.VICT_GRAND, 1), 26, 102, 2.2], [sbVar(FACADE.PUNCHED, 2), 14, 114, 3]], cw = kinds[Mi(12, 3)], cn = wide ? n * 2 : p > 3.5 && win[3] < 1.9 ? n * 2 : n;
    for (let f = 0; f < cap; f++) sbColumns(b, F, 0, L, cn, 0.02, y2 + 0.15 + f * (ch - 0.4), ch - 0.4, 1, [cw[0], cw[1], cw[2], Math.min(cw[3], L / cn * 0.85)], crown, rnd);
    const h = Math.min(1.1 + M(13) * 0.6, [1.2, 1.3, 1.6][Mi(12, 3)]); /* (its foot stays over these windows' heads) */ sbCornice(F, top + 0.7, h, 0.86, M(14) < 0.6 ? b.trim : shade(b.wall, 0.78)); if (M(15) < 0.6 && !q) sbBrackets(F, top + 0.7 - h * 0.42, h * 0.55, 0.62, sbRound(L / 1.8, 4, 10), shade(b.trim, 0.9));
  }
  sbRoof(b, s, R, top, 0.6, b.wall);
  const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey"), units: 1, tank: true });
};

// ---- towers ------------------------------------------------------------------------------------------
// The lot's box drawn in: `side` from each end, `front` and `back`.
export const sbIn = (R: SbRect, front: number, side: number, back = side): SbRect => ({ a0: R.a0 + side, a1: R.a1 - side, n0: R.n0 + front, n1: R.n1 - back });
// The faces of a tower's box that have windows: all but one against a neighbour.
export const sbOpen = (b: Building, R: SbRect) => [0, 3, ...(b.flank[0] !== "party" || R.a0 - b.a0 > 1.1 ? [1] : []), ...(b.flank[1] !== "party" || b.a1 - R.a1 > 1.1 ? [2] : [])];
// One tier of a tower: its solid box, and `skin` on each open face.
export function sbTier(b: Building, s: Batch, R: SbRect, y0: number, y1: number, c: number, skin: (F: SbFace) => void, rec = 0.06) {
  const open = sbOpen(b, R); sbBody(b, s, R, y0, y1, c, open, rec);
  for (const q of open) skin(sbFace(b, s, R, q));
}
// A four-sided roof on R from y to y + h, its top drawn in to `f` of the plan (0: a point).
export function sbHip(b: Building, s: Batch, R: SbRect, y: number, h: number, c: number, f = 0) {
  const F = sbFace(b, s, R, 0), W = F.L, D = R.n1 - R.n0, x0 = W * (1 - f) / 2, x1 = W - x0, z0 = -D * (1 - f) / 2, z1 = -D - z0;
  const e: SbP3[] = [[0, 0, y], [W, 0, y], [W, -D, y], [0, -D, y]], t: SbP3[] = [[x0, z0, y + h], [x1, z0, y + h], [x1, z1, y + h], [x0, z1, y + h]], o: SbP3[] = [[0, 1, 0.5], [1, 0, 0.5], [0, -1, 0.5], [-1, 0, 0.5]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (f) sbSlope(F, e[i], e[j], t[j], t[i], o[i], c); else sbTri(F, e[i], e[j], t[i], o[i], c); }
  if (f) sbFlat(F, x0, x1, z1, z0, y + h, shade(c, 0.9));
}
// A gable or a barrel over R whose ends face the street, `h` tall: roof `c`, ends `wall`.
export function sbVault(b: Building, s: Batch, R: SbRect, y: number, h: number, c: number, wall: number, round: boolean) {
  const F = sbFace(b, s, R, 0), W = F.L, D = R.n1 - R.n0, n = round ? 8 : 2, at = (i: number) => { const a = Math.PI * i / n; return round ? [W / 2 - Math.cos(a) * W / 2, y + Math.sin(a) * h] : [W * i / 2, y + (i === 1 ? h : 0)]; };
  for (let i = 0; i < n; i++) {
    const [t0, h0] = at(i), [t1, h1] = at(i + 1); sbSlope(F, [t0, 0, h0], [t1, 0, h1], [t1, -D, h1], [t0, -D, h0], [(h0 - h1) || 0, 0, Math.abs(t1 - t0)], c);
    for (const [o, d] of [[0, 1], [-D, -1]]) sbTri(F, [W / 2, o, y], [t0, o, h0], [t1, o, h1], [0, d, 0], wall);
  }
}
export const sbMast = (b: Building, s: Batch, R: SbRect, y: number, h: number, c = 0xb9bdc0) => { const [x, z] = frontPt(b.side, (R.a0 + R.a1) / 2, (R.n0 + R.n1) / 2); s.tubeSeg(x, y + h / 2, z, 0.16, h, c, 4); };
// How tall a storey can be for the tower to stay under `max` with `n` of them over y.
export const sbStorey = (want: number, y: number, n: number, max = 84) => Math.min(want, (max - y) / Math.max(1, n));

// A stepped tower of the late twenties: a base on the lot, tiers drawn in one after another, piers running up past each,
// and a crown (a stepped block, a pyramid, a lantern or tall fins).
export const sbStepped: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), gh = 5.4, y1 = SB_G + gh, rest = b.floors - 1, pf = sbRound(2 + M(1) * 3, 2, Math.floor(rest * 0.4)), fh = sbStorey(3.5, y1, rest, 80);
  const v = [0, 1, 3, 2][Mi(2, 4)], pc = M(3) < 0.55 ? b.trim : shade(b.wall, 1.1), dark = M(4) < 0.3 ? shade(lerpColor(b.accent, b.wall, 0.55), 0.8) : shade(b.wall, 0.86), rec = 0.32, bay = v === 2 ? 3.6 : 2.7, cell = Math.floor(rnd() * 40);
  const skin = (y0: number, n: number, end: number, every: number) => (F: SbFace) => {
    const ew = F.which === 3 ? 0 : Math.min(1.6, F.L * 0.13), e = ew && ew - 0.15, k = sbRound((F.L - 2 * e) / bay, 2), y = y0 + n * fh; sbTiled(F, e, F.L - e, 0, y0, fh, n, sbVar(FACADE.DECO, v), dark, k, cell + F.which * 11);
    if (F.which === 3) return;
    // (Only the lowest tier's piers have sides: the others are too high up for them to show.)
    const part = y0 === y1 ? "fetb" : "ftb", step = Math.max(every, Math.ceil(k / 6), F.which ? k >> 1 : 1);
    for (const t of [0.015, F.L - ew]) sbBar(F, t, t + ew - 0.015, y0, y + end, 0.16, pc, 0, part);
    for (let i = step; i < k; i += step) sbBar(F, e + (F.L - 2 * e) * i / k - 0.22, e + (F.L - 2 * e) * i / k + 0.22, y0, y + end * 0.6, 0.16, pc, 0, part);
    sbBar(F, ew, F.L - ew, y - 0.18, y + 0.45, 0.06, shade(b.wall, 0.92), -0.3, "ftb");
  };
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: 4.4, pitch: 5, pier: 1, rec, c: M(5) < 0.5 ? pc : shade(b.wall, 0.75), entry: "deco", hw: 1.9, sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop && i % 3 !== 1 ? "shop" : "lobby") }); sbBar(F, 0, F.L, y1 - 0.15, y1 + 0.25, 0.16, pc); }
  // The tiers: what is left of the lot at each, and how many storeys it takes.
  const inA = Math.max(1.6, Math.min(4, w * 0.12)), tiers: [SbRect, number][] = [[R, pf]]; let T = sbIn(R, 1 + M(6) * 2, inA, 1.5), left = rest - pf;
  const cuts = left > 9 ? 3 : left > 5 ? 2 : 1, shares = [[1], [0.68, 0.32], [0.56, 0.27, 0.17]][cuts - 1];
  for (let i = 0; i < cuts; i++) { const n = i === cuts - 1 ? left : Math.max(1, Math.round((rest - pf) * shares[i])); tiers.push([T, n]); left -= n; if (Math.min(T.a1 - T.a0, T.n1 - T.n0) < 9) { tiers[tiers.length - 1][1] += left; break; } T = sbIn(T, 1.2 + M(7), 1.3 + M(8) * 0.8, 1.2); }
  let y = y1;
  tiers.forEach(([P, n], i) => { sbTier(b, s, P, y, y + n * fh, b.wall, skin(y, n, i ? 1.3 : 0.9, i ? 1 + Mi(9, 2) : 2)); y += n * fh; sbRoof(b, s, P, y, i === tiers.length - 1 ? 0.6 : 0, b.wall); });
  let P = tiers[tiers.length - 1][0]; const cw = P.a1 - P.a0, cd = P.n1 - P.n0, green = [0x5f8f7c, b.roof, shade(b.trim, 0.9)][Mi(10, 3)], k = Mi(11, 4), sq = Math.min(cw, cd) - 3; P = { a0: (P.a0 + P.a1 - sq) / 2, a1: (P.a0 + P.a1 + sq) / 2, n0: (P.n0 + P.n1 - sq) / 2, n1: (P.n0 + P.n1 + sq) / 2 };
  const four = (Q: SbRect, y0: number, h: number, crop: SbCrop | null) => { sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y0, y0 + h, b.wall); if (crop) for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, Q, q); sbPic(F, F.L * 0.18, F.L * 0.82, 0.03, y0 + h * 0.12, y0 + h * 0.86, crop, b.wall, 9 + q); } };
  if (k === 0) { four(P, y, 3.2, SB_THREE); const Q = sbIn(P, sq * 0.16, sq * 0.16); four(Q, y + 3.2, 2.4, null); sbMast(b, s, Q, y + 5.6, 5); }
  else if (k === 1) { four(P, y, 2.6, SB_THREE); sbHip(b, s, P, y + 2.6, Math.min(7.5, sq * 0.8), green); }
  else if (k === 2) { four(P, y, 1.6, null); const Q = sbIn(P, sq * 0.2, sq * 0.2); four(Q, y + 1.6, 4, SB_ARCHED); sbHip(b, s, Q, y + 5.6, 2.2, green, 0.25); sbMast(b, s, Q, y + 7.8, 3.5); }
  else { four(P, y, 3, null); for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, P, q); F.high = 1; for (let i = 0; i < 2; i++) sbBar(F, F.L * (0.3 + 0.4 * i) - 0.4, F.L * (0.3 + 0.4 * i) + 0.4, y, y + 5.4, 0.35, pc, -0.5, "fetb"); sbQ(F, F.L * 0.4, F.L * 0.6, 0.02, y, y + 2.6, SB_DARK); } }
  if (tiers.length > 1) sbRoofTop(b, s, { ...R, n0: tiers[1][0].n1 - 1 }, y1 + pf * fh, rnd, {});
};

// A modern tower: a slab or a square block of ribbons, a glass and steel grid, or precast frames, behind a small plaza with
// a low lobby on the pavement, or lifted over a recessed glass one.
export const sbModern: SbDraw = (b, g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, plaza = b.d > 17 && M(1) < 0.55, gh = plaza ? 5.2 : 5.6, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.65, y1, n, 88), top = y1 + n * fh;
  const inA = Math.max(1.4, w * (0.05 + M(2) * 0.08)), front = plaza ? Math.min(b.d * 0.3, 5 + M(3) * 3) : 0, T = sbIn(R, front, inA, b.d > 24 ? 3 : 0.6), kind = Mi(4, 5), rec = plaza ? 0.5 : 2.4, cell = Math.floor(rnd() * 40);
  const re = b.done.includes("reface"), gable = kind !== 2 && M(5) < 0.55, metal = M(6) < 0.5 ? 0x3a3530 : 0xb9bcbc, tone = kind === 2 ? shade(b.accent, 0.7) : b.wall;
  const tile = re ? sbVar(FACADE.CURTAIN, Mi(7, 2) * 3) : [sbVar(FACADE.RIBBON, Mi(7, 4)), sbVar(FACADE.OFFICE, Mi(7, 4)), sbVar(FACADE.OFFICE, [0, 2, 1][Mi(7, 3)]), sbVar(FACADE.BRUTALIST, 1), sbVar(FACADE.BRUTALIST, 2 * Mi(7, 2))][kind], bay = [6, 3.6, 3.2, 3.8, 3.8][kind];
  // (The tower's shell hangs past its lobby, so a core inside it, which stands on the ground, is what hides things.)
  const core = { ...T, n0: T.n0 + rec, a0: T.a0 + (plaza ? 0.3 : 1.2), a1: T.a1 - (plaza ? 0.3 : 1.2), n1: T.n1 - 0.4 };
  sbBody(b, s, core, SB_G, top - 0.1, shade(b.wall, 0.85), [0, 1, 2]);
  for (const q of [0, 1, 2]) { const F = sbFace(b, s, core, q); sbTiled(F, 0, F.L, 0, SB_G, gh, 1, FACADE.LOBBY, 0xffffff, sbRound(F.L / 4.5, 1), q); }
  { const F = sbFace(b, s, T, 0); sbFlat(F, 0, F.L, -(T.n1 - T.n0), 0, y1, 0xb9b6ac, -1); }
  for (const q of [0, 1, 2, 3]) {
    const F = sbFace(b, s, T, q), L = F.L, k = sbRound(L / bay, 2);
    if ((q === 1 || q === 2) && gable) { sbSkin(F, y1, top, shade(b.wall, 1.05), "concrete"); if (M(8) < 0.6) sbStrip(F, L * 0.42, L * 0.58, 0.02, y1, fh, n, sbVar(FACADE.BRUTALIST, 1), 20, 108, shade(b.wall, 0.8), cell); }
    else {
      sbTiled(F, 0, L, 0, y1, fh, n, tile, tone, k, cell + q * 9);
      if (q !== 3 && !re) {
        const at = (m: number, i: number, e: number) => e + (L - 2 * e) * Math.round(k * i / m) / k;   // (each pier or mullion stands where two bays of the tile meet)
        if (kind === 2) { const m = k > 9 ? k >> 1 : k; for (let i = 0; i <= m; i++) { const t = at(m, i, 0.12); sbBar(F, t - 0.1, t + 0.1, y1, top, 0.3, metal, 0, "fe"); } }
        else if (kind === 1 || kind === 3) { const m = sbRound(L / (bay * 2), 2, 5); for (let i = 0; i <= m; i++) { const t = at(m, i, 0.35); sbBar(F, t - 0.34, t + 0.34, y1, top, 0.35, shade(b.wall, 1.08), 0, gable && i % m === 0 ? "feb" : "fe"); } }   // (one at a corner stands out past a blank side)
        else for (const t of [0.015, L - 0.5]) sbBar(F, t, t + 0.485, y1, top, 0.14, shade(b.wall, 1.05), 0, gable ? "feb" : "fe");
      }
    }
    sbQ(F, 0, L, 0.03, y1 - 0.25, y1 + 0.35, shade(b.wall, 0.95)); sbWall(F, 0, 0.01, L, 0.01, 0, -1, y1 - 0.25, y1, shade(b.wall, 0.8)); sbQ(F, 0, L, 0.025, top - 0.2, top + 1.7, kind === 2 ? metal : shade(b.wall, 0.95)); if (M(9) < 0.5) sbQ(F, L * 0.06, L * 0.94, 0.035, top + 0.25, top + 1.3, SB_DARK);   // a louvred plant floor
  }
  sbRoof(b, s, T, top + 1.68, 0, b.wall); sbBlock(b, s, T.a0 + inA + 2, T.a1 - inA - 2, T.n0 + 3, T.n1 - 3, top + 1.68, top + 4.6, shade(b.wall, 0.75)); if (M(10) < 0.35) sbMast(b, s, T, top + 4.6, Math.min(7, 94 - top - 4.6));
  // The columns, the lobby or shops on the pavement round the door, and the plaza before the tower.
  const F0 = sbFace(b, s, R, 0), D = b.door - R.a0, lw = plaza ? w * (0.32 + M(11) * 0.2) : 4.4, l0 = Math.max(0.02, Math.min(w - lw - 0.02, D - lw * (0.35 + M(12) * 0.3)));
  if (!plaza) { const F = sbFace(b, s, T, 0), m = sbRound(F.L / 6.5, 2, 5); for (let i = 0; i <= m; i++) { const t = 0.5 + (F.L - 1) * i / m; if (t + inA + 0.6 < l0 || t + inA - 0.6 > l0 + lw) { sbQ(F, t - 0.4, t + 0.4, 0.01, SB_G, y1, shade(b.wall, 1.08)); for (const [e, d] of [[-0.4, -1], [0.4, 1]]) sbWall(F, t + e, 0.01, t + e, -0.7, d, 0, SB_G, y1, b.wall); sbWall(F, t - 0.4, -0.7, t + 0.4, -0.7, 0, -1, SB_G, y1, b.wall); } } }
  const lh = plaza ? 3.9 : 3.3, W: SbRect = { a0: R.a0 + l0, a1: R.a0 + l0 + lw, n0: R.n0, n1: T.n0 + rec };
  sbGround(b, s, W, SB_G, SB_G + lh, b.wall, [0, 1, 2], 0.06); const own = entryOf(b);
  for (const q of [0, 1, 2]) { const F = sbFace(b, s, W, q), glass = b.shop && !q ? sbShopGlass(b.shop) : SB_GLASS;
    if (own && !q) {   // glass either side of the entrance
      sbOwnEntry(b, F, 0, F.L, SB_G + lh, shade(b.wall, 0.9), "glass"); for (const [t0, t1] of [[0.3, own.keep[0] - F.a - 0.05], [own.keep[1] - F.a + 0.05, F.L - 0.3]]) if (t1 - t0 > 0.4) sbPic(F, t0, t1, 0.012, SB_G + 0.15, SB_G + lh - 0.75, glass, 0xffffff, q);
      continue;
    }
    sbQ(F, 0, F.L, 0, SB_G, SB_G + lh, shade(b.wall, 0.9)); if (F.L > 2.2) sbPic(F, 0.3, F.L - 0.3, 0.012, SB_G + 0.15, SB_G + lh - 0.75, glass, 0xffffff, q); if (!q) sbEntry(b, F, D - l0, "glass", SB_G + lh); }
  { const F = sbFace(b, s, W, 0); sbFlat(F, 0, F.L, -(W.n1 - W.n0), 0, SB_G + lh, b.roof); }
  const C = entryCut(b), pave = (a0: number, a1: number, n0: number) => { const r = frontRect(b.side, a0, a1, n0, R.n1); g.boxTop((r.x0 + r.x1) / 2, SB_G + 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0, 0xb8b1a2); };
  if (C) { pave(R.a0, C.a0, R.n0); pave(C.a1, R.a1, R.n0); pave(C.a0, C.a1, R.n0 + C.d + 0.06); } else pave(R.a0, R.a1, R.n0);
  if (plaza) {
    const right = l0 + lw / 2 < w / 2, p0 = right ? l0 + lw + 1.2 : 1, p1 = right ? w - 1 : l0 - 1.2, pm = (p0 + p1) / 2;
    if (p1 - p0 > 3) {
      sbBlock(b, s, R.a0 + p0, R.a0 + p1, R.n0 + 1.6, R.n0 + 3.2, SB_G, SB_G + 0.55, shade(b.wall, 1.05)); sbBlock(b, s, R.a0 + p0 + 0.2, R.a0 + p1 - 0.2, R.n0 + 1.8, R.n0 + 3, SB_G + 0.5, SB_G + 1.1, 0x4d7a40);
      const [x, z] = sbPt(F0, pm, -2.4 - (front > 6 ? 2.2 : 0)); if (M(13) < 0.5) { s.ico(x, SB_G + 3.7, z, 1.5, 0x4a7a3c, 1.1, b.model); s.tubeSeg(x, SB_G + 1.4, z, 0.13, 2.8, 0x6a5540, 5); } else { s.boxR(x, SB_G + 2.2, z, 0.5, 4, 0.5, b.accent, 0.25, b.model, 0.35); s.boxR(x, SB_G + 2.4, z, 0.45, 3, 0.45, b.accent, -0.5, b.model + 1, -0.4); }
    }
  }
};

// A stone tower of the eighties: a tall base with an arch or a colonnade, small square windows about a broad glazed middle,
// corners cut in, and a shaped top (a gable, a barrel, a hipped or a stepped one).
export const sbPostmodern: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), gh = 7.4, y1 = SB_G + gh, n = b.floors - 2, fh = sbStorey(3.5, y1, n, 78), top = y1 + n * fh, rec = 0.7, cell = Math.floor(rnd() * 40), two = b.trim, green = [0x5b8d80, b.accent, b.roof][Mi(1, 3)];
  const v = Mi(2, 3), tile = [FACADE.PUNCHED, sbVar(FACADE.PUNCHED, 2), sbVar(FACADE.BRUTALIST, 0)][v], bay = [2.5, 3.6, 3][v], mid = M(3) < 0.75, stripes = M(4) < 0.4;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: gh - 1.3, pitch: 5.2, pier: 1.3, rec, c: M(5) < 0.6 ? two : shade(b.wall, 0.82), arch: M(6) < 0.45, entry: "glass", hw: 2.1, mat: "stone", fill: () => "tall" }); sbBar(F, 0, F.L, y1 - 0.35, y1 + 0.35, 0.3, two, 0, "fetub"); if (q === 0) { const t = b.door - R.a0; sbPic(F, t - 1.3, t + 1.3, 0.02, SB_G + 4.4, y1 - 1.1, SB_FOUR, 0xffffff, 1); } }
  { const F = sbFace(b, s, R, 0); sbFlat(F, 0, w, -b.d, 0, y1 - 0.004, b.roof); }
  const inA = Math.max(1.5, w * 0.07), nk = 1.4 + M(7), T = sbIn(R, 0.8 + M(8) * 1.6, inA, b.d > 24 ? 3 : 1.2), notch = Math.max(2, Math.floor(n * (0.5 + M(9) * 0.25))), yn = y1 + notch * fh, U = sbIn(T, nk, nk, nk);
  const skin = (y0: number, k: number) => (F: SbFace) => {
    const L = F.L, glazed = mid && L > 9 && F.which !== 3, mw = L * (0.24 + M(10) * 0.14), c = L / 2, side = glazed ? c - mw / 2 - 0.5 : L, m = sbRound(side / bay, glazed ? 1 : 2);
    for (const t of glazed ? [0, L - side] : [0]) sbTiled(F, t, t + side, 0, y0, fh, k, tile, b.wall, m, cell + F.which * 7 + (t ? m : 0)); if (F.which === 3) return;
    if (glazed) { sbTiled(F, c - mw / 2, c + mw / 2, 0.03, y0, fh, k, sbVar(FACADE.OFFICE, [0, 2, 3][Mi(11, 3)]), two, sbRound(mw / 2.6, 1), cell + 3); for (const e of [-1, 1]) sbBar(F, c + e * (mw / 2 + 0.3) - 0.3, c + e * (mw / 2 + 0.3) + 0.3, y0, y0 + k * fh, 0.22, two, 0, "fe"); }
    if (stripes) for (let f = 2; f < k; f += 3) { const y = y0 + f * fh; sbBar(F, 0, L, y - 0.3, y + 0.25, 0.05, two, 0, "f"); }
  };
  const flat = Mi(12, 5);
  sbTier(b, s, T, y1, yn, b.wall, skin(y1, notch)); sbRoof(b, s, T, yn, 0.7, two); sbTier(b, s, U, yn, top, b.wall, skin(yn, n - notch));
  for (const q of sbOpen(b, U)) if (q !== 3) { const F = sbFace(b, s, U, q); sbBar(F, 0, F.L, top - 0.3, top + 0.7, 0.45, two); }
  sbRoof(b, s, U, top, 0.7, b.wall);
  const Q = sbIn(U, 0.6, 0.6), qw = Q.a1 - Q.a0, h = Math.min(9, qw * 0.38);
  const front = (hh: number) => { const F = sbFace(b, s, Q, 0); for (let i = 0; i < 8; i++) { const a0 = i * Math.PI / 4, a1 = a0 + Math.PI / 4, rr = hh * 0.26, pt = (a: number): SbP3 => [qw / 2 + Math.cos(a) * rr, 0.06, top + 0.7 + hh * 0.4 + Math.sin(a) * rr]; sbTri(F, [qw / 2, 0.06, top + 0.7 + hh * 0.4], pt(a0), pt(a1), [0, 1, 0], SB_DARK); } };
  if (flat === 0 || flat === 1) { sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, top + 0.7, b.wall); sbVault(b, s, Q, top + 0.7, flat ? h * 0.95 : h, green, b.wall, flat === 1); front(h); }
  else if (flat === 2) { sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, top + 1.6, b.wall); sbHip(b, s, Q, top + 1.6, h, green, 0.12); sbMast(b, s, Q, top + 1.6 + h, 4); }
  else if (flat === 3) { let P = Q, y = top; for (let i = 0; i < 3; i++) { sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y, y + 2.3, i % 2 ? two : b.wall); y += 2.3; P = sbIn(P, qw * 0.13, qw * 0.13); } }
  else { const F = sbFace(b, s, Q, 0), pw = qw * 0.2; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, top + 1.4, b.wall); for (const e of [0, 1]) { sbBlock(b, s, Q.a0 + e * (qw - pw), Q.a0 + e * (qw - pw) + pw, Q.n0, Q.n0 + pw, top + 1.4, top + 5.2, two); sbHip(b, s, { a0: Q.a0 + e * (qw - pw), a1: Q.a0 + e * (qw - pw) + pw, n0: Q.n0, n1: Q.n0 + pw }, top + 5.2, pw * 0.7, green); } sbArch(F, pw, qw - pw, top + 1.4, 2.6, top + 4.8, -0.3, b.wall, 8); sbFlat(F, pw, qw - pw, -1.2, -0.3, top + 4.8, two); for (const d of [-1, 1]) sbWall(F, pw, -1.2, qw - pw, -1.2, 0, d, top + 1.4, top + 4.8, shade(b.wall, 0.8)); }   // two turrets with an arch between
};

// A glass tower of the last decades over a low podium. Its model picks a tapering shaft, one cut away high on a corner, two
// slabs of different height side by side, or boxes shifted over each other.
export const sbGlass: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), pf = 1 + Mi(1, 3), gh = 5.4, py = SB_G + gh + (pf - 1) * 4, n = b.floors - pf, fh = sbStorey(3.4, py, n, 87), top = py + n * fh, cell = Math.floor(rnd() * 40);
  const pale = shade(b.wall, 1.35), skins: [number, number, number][] = [[sbVar(FACADE.CURTAIN, 0), 0xffffff, 3.2], [sbVar(FACADE.CURTAIN, 3), 0xffffff, 3.4], [sbVar(FACADE.RIBBON, 1), pale, 5], [sbVar(FACADE.OFFICE, 0), pale, 2.6], [sbVar(FACADE.OFFICE, 2), pale, 3.4], [sbVar(FACADE.CURTAIN, 1), 0xffffff, 3.6], [sbVar(FACADE.RIBBON, 3), pale, 4], [FACADE.RIBBON, pale, 3]], A = skins[Mi(2, 8)], B = skins[(Mi(2, 8) + 1 + Mi(3, 7)) % 8], fin = M(4) < 0.4 ? b.trim : shade(b.wall, 1.15);
  const pod = M(5) < 0.5 ? b.trim : shade(b.wall, 0.8);
  sbGround(b, s, R, SB_G, py, pod, fr, 0.56);
  for (const q of fr) {
    const F = sbFace(b, s, R, q); sbBase(b, F, { y1: SB_G + gh, head: 4.5, pitch: 5, pier: 0.45, rec: 0.5, c: pod, entry: "glass", hw: 1.8, sign: b.shop > 0, mat: "stone", fill: (i, _n, g) => (b.shop && (i + g) % 2 === 0 ? "shop" : "tall") });
    if (pf > 1) { sbQ(F, 0, F.L, 0, SB_G + gh, py, pod); sbQ(F, 0.5, F.L - 0.5, 0.02, SB_G + gh + 0.4, py - 0.5, 0xffffff, M(6) < 0.5 ? SB_GLASS4[0] : SB_THREE[0], 2, sbRound(F.L / 3.6, 2), 0, pf - 1); for (const [t, d] of [[0.025, -1], [F.L - 0.025, 1]]) sbWall(F, t, -0.56, t, 0, d, 0, SB_G + gh, py, pod); }
    sbBar(F, 0, F.L, py - 0.05, py + 0.5, 0.12, fin, -0.56, "fetub");
  }
  sbRoof(b, s, R, py, 0, pod);
  const inA = Math.max(1.4, w * 0.06), T = sbIn(R, 1.5 + M(7) * 2.5, inA, b.d > 24 ? 3 : 1.2), tw = T.a1 - T.a0, kind = Mi(8, 4), flip = M(9) < 0.5;
  const skin = (y0: number, k: number, S: [number, number, number], ribs = 0) => (F: SbFace) => { sbTiled(F, 0, F.L, 0, y0, fh, k, S[0], S[1], sbRound(F.L / S[2], 2), cell + F.which * 9); if (ribs && F.which !== 3) for (let i = 0; i <= ribs; i++) { const t = 0.12 + (F.L - 0.24) * i / ribs; sbBar(F, t - 0.09, t + 0.09, y0, y0 + k * fh + 1, 0.4, fin, 0, "fe"); } };
  const crown = (P: SbRect, y: number, h: number, c: number) => { for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, P, q); sbQ(F, 0, F.L, 0, y, y + h, c); sbWall(F, 0, -0.05, F.L, -0.05, 0, -1, y, y + h, shade(c, 0.7)); } sbRoof(b, s, P, y, 0, b.wall); };
  if (kind === 0) {   // tapering, on a core that hides things
    const f = 0.62 + M(10) * 0.2, D = T.n1 - T.n0, F = sbFace(b, s, T, 0), lean = M(11) < 0.5 ? 0 : 0.5, x0 = tw * (1 - f) * (lean ? (flip ? 0.05 : 0.95) : 0.5), z0 = -D * (1 - f) * 0.5;
    const e: SbP3[] = [[0, 0, py], [tw, 0, py], [tw, -D, py], [0, -D, py]], t: SbP3[] = [[x0, z0, top], [x0 + tw * f, z0, top], [x0 + tw * f, z0 - D * f, top], [x0, z0 - D * f, top]];
    sbBody(b, s, { a0: T.a0 + x0 + 0.3, a1: T.a0 + x0 + tw * f - 0.3, n0: T.n0 - z0 + 0.3, n1: T.n0 - z0 + D * f - 0.3 }, py, top - 0.2, SB_DARK, [0, 1, 2, 3]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, P = (q: SbP3) => { const [x, z] = sbPt(F, q[0], q[1]); return [x, q[2], z]; }, a = P(e[i]), c = P(e[j]), nx = -(c[2] - a[2]), nz = c[0] - a[0], [ix, iz] = sbPt(F, tw / 2, -D / 2), out = nx * (a[0] - ix) + nz * (a[2] - iz) > 0, k = sbRound((i % 2 ? D : tw) / A[2], 2);   // (wound to face out on every block side)
      if (out) s.quad(a, c, P(t[j]), P(t[i]), A[1], A[0], k, n); else s.quad(c, a, P(t[i]), P(t[j]), A[1], A[0], k, n); }
    sbFlat(F, t[0][0], t[1][0], t[2][1], t[0][1], top, b.roof); const C: SbRect = { a0: T.a0 + t[0][0], a1: T.a0 + t[1][0], n0: T.n0 - t[0][1], n1: T.n0 - t[2][1] }; crown(C, top, 2.4, fin); if (M(12) < 0.5) sbMast(b, s, C, top, 7);
  } else if (kind === 1) {   // cut away high on one corner
    const k = Math.round(n * (0.55 + M(10) * 0.2)), yk = py + k * fh, cw = tw * (0.36 + M(11) * 0.16), U = sbIn(flip ? { ...T, a0: T.a0 + cw } : { ...T, a1: T.a1 - cw }, 0.15, 0.15);
    sbTier(b, s, T, py, yk, b.wall, skin(py, k, A, M(12) < 0.4 ? 6 : 0)); sbRoof(b, s, T, yk, 0.9, fin); sbTier(b, s, U, yk, top, b.wall, skin(yk, n - k, A, M(12) < 0.4 ? 4 : 0)); crown(U, top, 1.8, fin);
    const t0 = flip ? 0.8 : tw - cw + 0.8; sbBlock(b, s, T.a0 + t0, T.a0 + t0 + cw - 1.6, T.n0 + 0.8, T.n0 + 2.4, yk, yk + 1.3, 0x4d7a40);   // (a terrace, planted)
  } else if (kind === 2) {   // two slabs, one higher and nearer the street
    const c = tw * (0.42 + M(10) * 0.16), k = Math.round(n * (0.62 + M(11) * 0.22)), P: SbRect = { ...T, a1: T.a0 + c }, Q: SbRect = { ...T, a0: T.a0 + c }, [H, Lw] = flip ? [P, Q] : [Q, P], Lb = { ...Lw, n0: Lw.n0 + 2.2 };
    sbTier(b, s, H, py, top, b.wall, skin(py, n, A)); crown(H, top, 2.2, fin); sbTier(b, s, Lb, py, py + k * fh, b.wall, skin(py, k, B)); crown(Lb, py + k * fh, 1.4, fin);
    const F = sbFace(b, s, H, 0); sbBar(F, flip ? F.L - 0.5 : 0, flip ? F.L : 0.5, py, top + 3.4, 0.35, fin, -0.3, "fetb");
  } else {   // boxes shifted over each other: the shells overhang a core that stands on the podium
    const m = 3, sh = Math.min(2.2, inA + 0.5), C = sbIn(T, sh, sh, sh); let y = py; sbBody(b, s, C, py, top - 0.1, SB_DARK, [0, 1, 2, 3]);
    for (let i = 0; i < m; i++) {
      const k = i === m - 1 ? n - Math.floor(n / m) * (m - 1) : Math.floor(n / m), d = ((i + (flip ? 1 : 0)) % 2 ? 1 : -1) * sh * 0.5, P: SbRect = { a0: C.a0 - sh * 0.5 + d, a1: C.a1 + sh * 0.5 + d, n0: C.n0 - sh * 0.5 + (i % 2 ? -sh * 0.45 : sh * 0.45), n1: C.n1 + sh * 0.5 };
      const F0 = sbFace(b, s, P, 0), D = P.n1 - P.n0; for (const q of [0, 1, 2, 3]) skin(y, k, i % 2 ? B : A)(sbFace(b, s, P, q));
      if (i) sbFlat(F0, 0, F0.L, -D, 0, y, fin, -1); for (const q of [0, 1, 2]) { const F = sbFace(b, s, P, q); sbBar(F, 0, F.L, y, y + 0.7, 0.05, fin, 0, "f"); }
      y += k * fh; sbFlat(F0, 0, F0.L, -D, 0, y, b.roof); if (i === m - 1) crown(P, y, 1.6, fin);
    }
  }
};

// A small car park on an empty lot: asphalt and bays, a kiosk or a low wall with planting, and a few cars.
export const sbParking: SbDraw = (b, g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, F = sbFace(b, s, R, 0), r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1), d = b.d, gate = 3.6, gt = M(1) < 0.5 ? 0.6 : w - gate - 0.6;
  g.boxTop((r.x0 + r.x1) / 2, SB_G + 0.005, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.01, r.z1 - r.z0, M(2) < 0.5 ? 0x3f4246 : 0x55565a);
  for (const [t0, t1] of [[0.02, gt], [gt + gate, w - 0.02]]) if (t1 - t0 > 1) { if (M(3) < 0.6) sbBlock(b, s, R.a0 + t0, R.a0 + t1, R.n0 + 0.1, R.n0 + 0.35, SB_G, SB_G + 0.8, b.wall); else sbBlock(b, s, R.a0 + t0, R.a0 + t1, R.n0 + 0.1, R.n0 + 1, SB_G, SB_G + 0.7, 0x4a7540); }
  // Bays along the back, and along the front too on a deep lot, with the nose of each car to the wall.
  const n = Math.max(2, Math.floor((w - 0.6) / 2.6)), yaw = Math.atan2(...((): [number, number] => { const [x0, z0] = sbPt(F, 0, 0), [x1, z1] = sbPt(F, 0, 1); return [-(z1 - z0), x1 - x0]; })()), t0 = (w - n * 2.6) / 2, rows = d > 16 ? [-d + 2.9, -4] : [-d + 2.9];
  let cars = 0; const m0 = s.mark();
  rows.forEach((o, i) => {
    for (let k = 0; k <= n; k++) { const t = t0 + k * 2.6; if (i && t > gt - 0.3 && t < gt + gate + 0.3) continue; const p = frontRect(b.side, R.a0 + t - 0.05, R.a0 + t + 0.05, R.n0 - o - 2.4, R.n0 - o + 2.4); g.boxTop((p.x0 + p.x1) / 2, SB_G + 0.02, (p.z0 + p.z1) / 2, p.x1 - p.x0, 0.01, p.z1 - p.z0, 0xd8d8d0); }
    for (let k = 0; k < n && cars < (w < 20 ? 2 : 3); k++) { const t = t0 + (k + 0.5) * 2.6; if ((i && t > gt - 1.6 && t < gt + gate + 1.6) || rnd() > 0.5) continue; const [x, z] = sbPt(F, t, o), h = rnd(); parkedCar(s, carKindAt(h * 7 % 1, false), x, SB_G + 0.01, z, yaw + (rnd() < 0.3 ? Math.PI : 0), carPaintAt(h)); cars++; }
  });
  s.fineFrom(m0);   // (a car is some 470 triangles)
  if (w > 13) {   // the kiosk by the way in, and its sign
    const a = gt < w / 2 ? gt + gate + 0.4 : gt - 2.4, K: SbRect = { a0: R.a0 + a, a1: R.a0 + a + 2, n0: R.n0 + 1.6, n1: R.n0 + 3.4 }; sbBlock(b, s, K.a0, K.a1, K.n0, K.n1, SB_G, SB_G + 2.4, b.trim); sbBlock(b, s, K.a0 - 0.3, K.a1 + 0.3, K.n0 - 0.4, K.n1 + 0.3, SB_G + 2.4, SB_G + 2.6, b.accent);
    for (const q of [0, 1, 2]) { const E = sbFace(b, s, K, q); sbPic(E, 0.25, E.L - 0.25, 0.02, SB_G + 1, SB_G + 2.1, SB_TWO, 0xffffff, q); }
  }
  const st = gt < w / 2 ? gt - 0.25 : gt + gate + 0.25, [x, z] = sbPt(F, Math.max(0.3, Math.min(w - 0.3, st)), -0.3); s.tubeSeg(x, SB_G + 1.9, z, 0.07, 3.8, 0x55585c, 4); sbBlock(b, s, b.a0 + Math.max(0.05, Math.min(w - 1.15, st - 0.55)), b.a0 + Math.max(1.15, Math.min(w - 0.05, st + 0.55)), R.n0 + 0.2, R.n0 + 0.4, SB_G + 3.1, SB_G + 4.3, Mi(4, 2) ? 0x2a5fa8 : b.accent);
};

export const BLOCK_TYPES: Record<string, BuildingType> = {
  walkup: { draw: sbWalkup, years: [1903, 1930], width: [9, 22], depth: [14, 21], floors: [3, 5], mats: ["brick", "stucco"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.stoop, 2, 2, 0.5], w: 3 }, { e: [ENTRY.stoop, 5, 3, 0.5], w: 2 }, { e: [ENTRY.recess, 5, 1, 1], w: 3 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 2 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.side, 0, 4], w: 0.4 }],
    done: ["storey", "reface", "awning", "bricked", "solar", "deck"] },
  courtapts: { draw: sbCourt, years: [1915, 1940], width: [16, 32], depth: [15, 21], floors: [2, 4], mats: ["stucco", "brick"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 5, 0, 0.9], w: 3 }, { e: [ENTRY.recess, 5, 1, 1], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 2], w: 1 }, { e: [ENTRY.stoop, 5, 2, 0.4], w: 2 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 1 }],
    done: ["reface", "solar"] },
  decoapts: { draw: sbDeco, years: [1926, 1941], width: [12, 24], depth: [14, 21], floors: [5, 9], mats: ["stucco", "concrete", "brick"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 3 }, { e: [ENTRY.recess, 4, 1, 1], w: 2 }, { e: [ENTRY.flush, 1], w: 1 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 1 }, { e: [ENTRY.stoop, 4, 1, 0.4], w: 1 }],
    done: ["storey", "reface", "awning", "deck", "solar"] },
  slabapts: { draw: sbSlab, years: [1955, 1980], width: [14, 36], depth: [14, 21], floors: [4, 14], mats: ["concrete", "stucco"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.1], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 2 }, { e: [ENTRY.stoop, 4, 1, 0.6], w: 1 }],
    done: ["reface", "solar"] },
  condos: { draw: sbCondo, years: [1992, 2024], width: [14, 40], depth: [16, 21], floors: [4, 8], mats: ["stucco", "metal", "brick", "wood"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }],
    done: ["awning", "solar", "deck"] },
  loft: { draw: sbLoft, years: [1898, 1932], width: [12, 32], depth: [15, 42], floors: [3, 6], mats: ["brick", "concrete"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 2 }, { e: [ENTRY.stoop, 5, 2, 0.4], w: 1 }, { e: [ENTRY.flush, 6], w: 1 }],
    done: ["storey", "reface", "awning", "bricked", "solar", "deck"] },
  officeblock: { draw: sbOffice, years: [1890, 1928], width: [10, 26], depth: [15, 21], floors: [4, 12], mats: ["stone", "brick", "tile"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 4, 1, 1], w: 3 }, { e: [ENTRY.recess, 5, 0, 1.2], w: 2 }, { e: [ENTRY.stoop, 5, 2, 0.4], w: 1 }],
    done: ["storey", "reface", "awning", "bricked", "deck"] },
  setback: { draw: sbStepped, years: [1925, 1937], width: [16, 42], depth: [17, 42], floors: [12, 26], mats: ["stone", "brick", "tile"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 1 }, { e: [ENTRY.flush, 5], w: 1 }],
    done: ["awning"] },
  slabtower: { draw: sbModern, years: [1957, 1982], width: [18, 42], depth: [17, 42], floors: [9, 24], mats: ["concrete", "metal", "stone"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 1 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1.4], w: 1 }],
    done: ["reface"] },
  postmodern: { draw: sbPostmodern, years: [1981, 1998], width: [16, 42], depth: [17, 42], floors: [8, 24], mats: ["stone", "tile"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 4, 0, 1.4], w: 3 }, { e: [ENTRY.recess, 4, 1, 1.2], w: 1 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.flush, 1], w: 1 }],
    done: [] },
  glasstower: { draw: sbGlass, years: [1998, 2024], width: [16, 42], depth: [17, 42], floors: [12, 30], mats: ["glass", "metal"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 1 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 2 }, { e: [ENTRY.recess, 1, 0, 1], w: 1 }],
    done: ["awning"] },
  parkinglot: { draw: sbParking, years: [1950, 2000], width: [10, 30], depth: [12, 21], floors: [0, 0], mats: ["concrete", "brick"], shop: "never", corner: "may", done: [] },
};
