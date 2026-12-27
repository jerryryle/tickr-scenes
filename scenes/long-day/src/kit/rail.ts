// What the rail style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/rail/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect, SbWin } from "../streetblocks.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { SNOW } from "../climate.ts";
import { lerpColor, shade } from "../colour.ts";
import { DC } from "../decor.ts";
import { FACADE } from "../facadetiles.ts";
import { SB_G, sbArch, sbBar, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbPic, sbPlain, sbQ, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { entryOf } from "../streetdoors.ts";
import { houseDisc, houseSeg } from "./house.ts";
import { kitFineIn, kitGrey } from "./kit.ts";
import { towerFlush } from "./tower.ts";

export interface RlKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];   // the stretch of the front (t) and the height the entrance takes
  right: boolean;                   // whether the wider side of the entrance is the right one
  y: number[];                      // each storey's floor, the first at the door's sill, then the top of the wall
  frame: number; cell: number;      // the window frames' colour, and the next window's room
}
// The stretches of the ground floor beside the entrance that have room for a window.
export const rlRooms = (K: RlKit, e = 0.3, min = 1.1) => ([[e, K.keep[0] - 0.16], [K.keep[1] + 0.16, K.w - e]] as [number, number][]).filter(([a, c]) => c - a > min);
// Draws t0..t1 of something along the front's foot, from y0 to y1, in the pieces that leave the entrance's stretch free.
export function rlSplit(K: RlKit, F: SbFace, y0: number, y1: number, draw: (t0: number, t1: number, y0: number, y1: number) => void) {
  const k0 = K.keep[0] - 0.01, k1 = K.keep[1] + 0.01, ky = K.keep[2];
  if (F.which || y0 >= ky) { draw(0.012, F.L - 0.012, y0, y1); return; }
  if (k0 > 0.1) draw(0.012, k0, y0, Math.min(y1, ky)); if (K.w - k1 > 0.1) draw(k1, K.w - 0.012, y0, Math.min(y1, ky));
  if (y1 > ky + 0.01) draw(0.012, K.w - 0.012, ky, y1);
}

// ---- walls and windows -----------------------------------------------------------------------------------
// F moved out by o.
export const rlOut = (F: SbFace, o: number): SbFace => ({ ...houseSeg(F, 0, o, F.L, o), c0: F.c0, c1: F.c1 });
// A wall over y0..y1 and t0..t1 in the texture of what it is made of. It is laid in upright strips that keep inside the tile's edges, since
// the next tile of the atlas shows through as a pale streak where a tile repeats along a dark wall.
export function rlSkin(F: SbFace, y0: number, y1: number, c: number, mat: Material, o = 0, t0 = 0, t1 = F.L) {
  const n = Math.ceil((t1 - t0) / 5), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// Half an ellipse standing on y, `n` pieces to it.
export function rlFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, n = 4) {
  const P = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * h];
  for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
const RL_SASH: SbCrop[] = [[FACADE.VICT_SASH, 44, 24, 84, 98], [sbVar(FACADE.VICT_SASH, 1), 44, 24, 84, 98], [FACADE.BRICK, 42, 30, 86, 92], [sbVar(FACADE.VICT_SASH, 2), 48, 24, 80, 96]];
export const RL_PANE = 0x2c3b52;
// `head`: over it nothing (0), a flat lintel (1), a hood on the wall (2), a low arch (3) or a pediment (4). `round`: it is round-topped.
export interface RlWin { head?: number; hc?: number; sill?: boolean; frame?: number; crops?: SbCrop[]; round?: boolean; pair?: number }
export function rlWin(K: RlKit, F: SbFace, t: number, y: number, w: number, h: number, q: RlWin = {}) {
  const s = K.s, a = t - w / 2, e = t + w / 2, f = 0.09, hc = q.hc ?? K.b.trim, c = q.frame ?? K.frame, C = q.crops ?? RL_SASH, n = q.pair ?? 1, r = w / 2, yt = y + h;
  kitFineIn(s, () => { sbQ(F, a - f, e + f, 0.022, y - f, yt + (q.round ? 0 : f), c); if (q.round) { rlFan(F, t, yt, r + f + 0.15, r + f + 0.15, 0.018, hc); rlFan(F, t, yt, r + f, r + f, 0.026, c); } });
  if (q.round) { const m = s.mark(); rlFan(F, t, yt, r, r, 0.034, RL_PANE); if (w < 1.2) s.fineFrom(m); }
  for (let i = 0; i < n; i++) sbPic(F, a + (w * i) / n + (i ? 0.05 : 0), a + (w * (i + 1)) / n - (i < n - 1 ? 0.05 : 0), 0.034, y, yt, C[Math.floor(K.rnd() * C.length)], 0xffffff, K.cell++, Math.floor(y / 2.7));
  const y2 = yt + f; kitFineIn(s, () => {
    if (q.sill) sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y - f - 0.17, y - f, hc);
    if (q.round || !q.head) return;
    if (q.head === 1) sbQ(F, a - f - 0.14, e + f + 0.14, 0.028, y2, y2 + 0.3, hc);
    else if (q.head === 2) sbBar(F, a - f - 0.145, e + f + 0.145, y2 + 0.05, y2 + 0.32, 0.2, hc, 0, "fu");
    else if (q.head === 3) rlFan(F, t, y2, r + f + 0.14, Math.min(0.5, w * 0.36), 0.028, hc);
    else { sbBar(F, a - f - 0.16, e + f + 0.16, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - f - 0.16, 0.13, y2 + 0.14], [e + f + 0.16, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.52], [0, 1, 0], hc); }
  });
}
export const rlRow = (K: RlKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: RlWin = {}) => { for (let i = 0; i < n; i++) rlWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, Math.min(w, (t1 - t0) / n - 0.34), h, q); };
export const rlBand = (F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") => kitFineIn(F.s, () => sbBar(F, t0, t1, y0, y1, out, c, back, parts));

// ---- roofs ---------------------------------------------------------------------------------------------
// A dormer whose face stands at `o`, its cheeks and roof running `deep` back into the slope. An oculus is a round window in an arched face.
export type RlDormer = "gable" | "arch" | "flat" | "oculus" | "hip";
export function rlDormer(K: RlKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, deep: number, kind: RlDormer, c: number, pair = 1) {
  const a = t - w / 2, e = t + w / 2, s = K.s, G = rlOut(F, o), round = kind === "arch" || kind === "oculus", r = round ? w * 0.34 : kind === "gable" ? w * 0.46 : 0.42, y1 = y + h, roof = K.b.roof, d = o - deep, p = w * 0.27;
  sbQ(F, a, e, o, y, y1, c); if (kind === "oculus") houseDisc(G, t, y + h * 0.72, w * 0.33, 0.02, RL_PANE, 6); else rlWin(K, G, t, y + 0.2, w - 0.42, h - 0.36, { pair, frame: K.frame });
  if (round) sbSlope(F, [a, o, y1], [e, o, y1], [t + p, o, y1 + r], [t - p, o, y1 + r], [0, 1, 0], c); else if (kind === "gable") sbTri(F, [a, o, y1], [e, o, y1], [t, o, y1 + r], [0, 1, 0], c);
  const m = w > 1.8 ? s.mark() : 0, O = o + 0.1, from = s.mark();
  for (const [x, k] of [[a, -1], [e, 1]] as const) {
    const X = x + k * 0.12; if (kind === "gable") sbSlope(F, [X, O, y1 - 0.1], [t, O, y1 + r + 0.02], [t, d, y1 + r + 0.02], [X, d, y1 - 0.1], [k, 0, 1], roof);
    else if (kind === "hip") sbSlope(F, [X, O, y1], [t, o - w * 0.4, y1 + r], [t, d, y1 + r], [X, d, y1], [k, 0, 1], roof); else if (round) sbSlope(F, [X, O, y1 - 0.02], [t + k * p, O, y1 + r + 0.07], [t + k * p, d, y1 + r + 0.07], [X, d, y1 - 0.02], [k, 0, 0.6], roof);
  }
  if (kind === "hip") sbTri(F, [a - 0.12, o + 0.1, y1], [e + 0.12, o + 0.1, y1], [t, o - w * 0.4, y1 + r], [0, 1, 1], roof); if (round) sbSlope(F, [t - p, O, y1 + r + 0.07], [t + p, O, y1 + r + 0.07], [t + p, d, y1 + r + 0.07], [t - p, d, y1 + r + 0.07], [0, 0, 1], roof);
  if (kind === "flat") sbSlope(F, [a - 0.1, o + 0.14, y1 + 0.02], [e + 0.1, o + 0.14, y1 + 0.02], [e + 0.1, d, y1 + 0.24], [a - 0.1, d, y1 + 0.24], [0, 0, 1], roof);
  if ((F.c0 && a < 2.4) || (F.c1 && e > F.L - 2.4)) {   // (by a corner the other slope falls away behind it)
    const u = round ? p : 0; sbWall(F, a, d, e, d, 0, -1, y, y1, shade(c, 0.8)); if (kind !== "flat") sbSlope(F, [a, d, y1], [e, d, y1], [t + u, d, y1 + r], [t - u, d, y1 + r], [0, -1, 0], shade(c, 0.8));
  }
  const near = m ? s.mark() : from; for (const [x, k] of [[a, -1], [e, 1]] as const) sbWall(F, x, d, x, o, k, 0, y, y1, shade(c, 0.82)); if (kind === "flat" || kind === "hip") sbQ(F, a - 0.1, e + 0.1, o + 0.11, y1 - 0.14, y1 + 0.03, K.frame); s.fineFrom(near);
}
export interface FzKit { b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; R: SbRect; fr: number[]; w: number; E: Entry | null; cell: number; stone: number; roof: number }
export function fzStart(b0: Building, s: Batch, rnd: Rand): FzKit {
  const snow = DC.plan?.climate?.snowCover, b = snow ? { ...b0, roof: lerpColor(b0.roof, SNOW, 0.82) } : b0, R = sbLot(b);
  return { ...sbModel(b), b, s, rnd, R, fr: sbFronts(b), w: R.a1 - R.a0, E: entryOf(b), cell: Math.floor(rnd() * 40), stone: lerpColor(b.trim, 0xcdc2a8, 0.68), roof: snow ? lerpColor(b0.roof, SNOW, 0.42) : b0.roof };
}
export const fzFine = (F: SbFace, from: number) => F.s.fineFrom(from);   // (what was drawn since `from` is fine work)

// ---- walls ---------------------------------------------------------------------------------------------
// sbBar with its ends, top and underside as fine work, and its front too where it is a thin line.
export function fzBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); fzFine(F, n);
}
// A wall's texture, in upright strips that each keep inside the tile's edges, where the atlas's next tile would show.
export function fzSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, o = 0) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") { sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4); return; }
  const n = Math.ceil((t1 - t0) / 5.6), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// An opening in a wall: y1 is its crown, `rise` how much of its height is an arch (0: a flat head), and what fills it (left out: the caller's own).
export interface FzHole { t0: number; t1: number; y0: number; y1: number; rise: number; crop?: SbCrop; tint?: number; cell?: number }
// A wall from t0 to t1 with openings side by side through it, listed from the left, each `deep`. From afar the glass stands
// before the box, which has the wall's colour, and with `keep` the arches' heads do too.
export function fzHoles(F: SbFace, t0: number, t1: number, y0: number, y1: number, holes: FzHole[], c: number, mat: Material, deep: number, n = 4, keep = false) {
  let at = t0; const reveal = shade(c, 0.72);
  for (const h of holes) {
    const ys = h.y1 - h.rise;
    if (h.crop) sbPic(F, h.t0, h.t1, -deep, h.y0, h.y1, h.crop, h.tint ?? 0xffffff, h.cell ?? 0); if (keep && h.rise) sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, 0, shade(c, 0.95), n); const m = F.s.mark();
    fzSkin(F, at, h.t0, y0, y1, c, mat); fzSkin(F, h.t0, h.t1, y0, h.y0, c, mat); fzSkin(F, h.t0, h.t1, h.y1, y1, c, mat); at = h.t1;
    if (h.rise && !keep) sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, 0, shade(c, 0.95), n);
    sbWall(F, h.t0, -deep, h.t0, 0, 1, 0, h.y0, ys, reveal); sbWall(F, h.t1, -deep, h.t1, 0, -1, 0, h.y0, ys, reveal);
    if (h.y0 > SB_G + 0.02) sbFlat(F, h.t0, h.t1, -deep, 0, h.y0, shade(c, 1.1));
    if (!h.rise) sbFlat(F, h.t0, h.t1, -deep, 0, h.y1, shade(reveal, 0.8), -1);
    fzFine(F, m);
  }
  const m = F.s.mark(); fzSkin(F, at, t1, y0, y1, c, mat); fzFine(F, m);
}
// A band `w` wide round the head of an arch rx across its half and ry tall, springing at ys.
export function fzRing(F: SbFace, m: number, ys: number, rx: number, ry: number, w: number, c: number, o = 0.02, n = 4) {
  const P = (i: number, e: number): SbP3 => [m - Math.cos(Math.PI * i / n) * (rx + e), o, ys + Math.sin(Math.PI * i / n) * (ry + e)];
  const f = F.s.mark(); for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c); fzFine(F, f);
}
// Half an ellipse standing on y, and a round plaque.
export function fzFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number) {
  const P = [[-1, 0], [-0.7, 0.71], [0, 1], [0.7, 0.71], [1, 0]].map(([u, v]): SbP3 => [t + u * r, o, y + v * h]); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c);
}
// A window's look: its picture, what is over it (a lintel 1, a low arch 2, a hood on the wall 3, a pediment 4, a round arch 5), and the tile's own
// column that stands for it where there are too many to draw one by one.
export interface FzWin { crop: SbCrop; head: number; col: SbWin }
export function fzPane(K: FzKit, F: SbFace, t: number, y: number, w: number, h: number, W: FzWin, hc = K.stone, frame = K.b.trim) {
  const a = t - w / 2, e = t + w / 2, f = 0.08, y2 = y + h + f, round = W.head === 5, A = (x: number) => Math.max(0.02, a - x), Z = (x: number) => Math.min(F.L - 0.02, e + x);
  if (K.b.done.includes("bricked") && K.rnd() < 0.1) { sbQ(F, a, e, 0.022, y, y + h, shade(K.b.wall, 0.78)); return; }
  sbPic(F, a, e, 0.034, y, y + h, W.crop, round ? hc : 0xffffff, K.cell++, Math.floor(y / 3));
  const m = F.s.mark(); if (!round) sbQ(F, A(f), Z(f), 0.022, y - f, y2, frame); sbQ(F, A(0.2), Z(0.2), 0.028, y - f - 0.17, y - f, hc);
  if (W.head === 1) sbQ(F, A(0.22), Z(0.22), 0.028, y2, y2 + 0.28, hc);
  else if (W.head === 2) fzFan(F, t, y2, Math.min(w / 2 + 0.2, t - 0.02, F.L - t - 0.02), Math.min(0.5, w * 0.3), 0.028, hc);
  else if (W.head === 3) fzBar(F, A(0.24), Z(0.24), y2 + 0.05, y2 + 0.3, 0.2, hc, 0, "ftu");
  else if (W.head === 4) { fzBar(F, A(0.24), Z(0.24), y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [A(0.24), 0.13, y2 + 0.14], [Z(0.24), 0.13, y2 + 0.14], [t, 0.13, y2 + 0.55], [0, 1, 0], hc); }
  else if (round) fzRing(F, t, y + h - w * 0.5, w * 0.5, w * 0.5, Math.min(0.2, a - 0.02, F.L - e - 0.02), hc, 0.028);
  fzFine(F, m);
}
// The ends of a skin that stands `rec` proud of its box, where they show over a neighbour.
export function fzEnds(F: SbFace, y0: number, y1: number, rec: number, c: number) {
  const m = F.s.mark(); if (!F.c0) sbWall(F, 0.004, -rec - 0.07, 0.004, 0, -1, 0, y0, y1, c); if (!F.c1) sbWall(F, F.L - 0.004, -rec - 0.07, F.L - 0.004, 0, 1, 0, y0, y1, c); fzFine(F, m);
}
export interface TcKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[];
  cu: number;                  // the steep roofs' colour
  pale: number; dark: number;  // the building's light stone or paint, and its dark
  cell: number;
  lean: boolean;               // whether it is so wide, or has so many fronts, that more of it goes afar
}
// (`b` in the kit is the building with its flat roofs' colour. Snow whitens a flat roof, and dusts a steep one.)
export function tcStart(o: Building, s: Batch, rnd: Rand): TcKit {
  const { M, Mi } = sbModel(o), snow = DC.plan?.climate?.snowCover, R = sbLot(o), lit = kitGrey(o.trim) > 128;
  const b = { ...o, roof: snow ? 0xdde5ea : lerpColor(0x65645f, o.roof, 0.12) };
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, d: o.d, fr: sbFronts(o), cu: snow ? lerpColor(o.roof, 0xe8eef2, 0.55) : o.roof, pale: lit ? o.trim : lerpColor(o.wall, 0xf0e6d0, 0.55), dark: lit ? o.accent : o.trim, cell: Math.floor(rnd() * 40), lean: sbFronts(o).length > 1 || o.a1 - o.a0 > 20 };
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only the front stays afar, and that only when it is 0.55 m or more both ways.
export function tcBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// A face of a box, whose bars turn each corner that is clear of a neighbour.
export function tcFace(K: TcKit, R: SbRect, q: number): SbFace {
  const F = sbFace(K.b, K.s, R, q); if (q === 0 || q === 3) { F.c0 = !towerFlush(K.b, R, 0); F.c1 = !towerFlush(K.b, R, 1); } return F;
}
