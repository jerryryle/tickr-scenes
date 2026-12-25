// Playhouses, hotels, lofts and small shop buildings of a dense city, on street fronts (streetbuild.ts).
//
// They are put together with the kit of streetblocks.ts: a solid box (sbBody) a little behind each street front, and a
// skin of wall, windows and ornament on a face (SbFace) in front of it. What this file adds to the kit is walls with
// arched openings through them, shaped parapets, mansards with dormers, balustrades and awnings.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE, panelTile } from "./facadetiles.ts";
import { ENTRY, drawEntry, entryCut, entryOf } from "./streetdoors.ts";
import {
  SB_ARCHED, SB_BRICK_WIN, SB_DARK, SB_FOUR, SB_G, SB_GLASS, SB_IRON, SB_LOW, SB_METAL, SB_SASH, SB_SMOOTH_WIN, SB_STEEL, SB_THREE, SB_TILE, SB_TWO,
  sbAdded, sbArch, sbBar, sbBase, sbBay, sbBehind, sbBlock, sbBody, sbBrackets, sbColumns, sbCornice, sbCutWall, sbEntry, sbEscape, sbFace, sbFlat, sbFronts, sbGround, sbHip,
  sbLot, sbModel, sbOldShop, sbOwnEntry, sbPic, sbPlain, sbPt, sbQ, sbReface, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSkirt, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbVault, sbWall, sbWins,
} from "./streetblocks.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbP3, SbRect, SbWin } from "./streetblocks.ts";

// ---- near and far -------------------------------------------------------------------------------------
// What a building keeps past Batch.fineFrom's distance is its boxes, its glass, its roof line and its broad bands. A wall with
// openings through it goes, since the box behind it has its colour and the glass stands before that. These draw the kit's pieces that way.
// sbBar: its front stays, unless it is a line under about 0.55 m, a pixel there. It takes one more part, "k", its back.
function avBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); if (parts.includes("k")) avBack(F, y0, y1, shade(c, 0.8), back, t0, t1);
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// sbCornice: the fronts of its two members stay, which close the wall up to a roof that starts above it.
export function avCornice(F: SbFace, y: number, h: number, out: number, c: number) {
  const m = F.s.mark(); sbBar(F, 0, F.L, y - h * 0.42, y, out, c, 0, "f"); sbBar(F, 0, F.L, y - h, y - h * 0.42, out * 0.5, shade(c, 0.92), 0, "f"); const n = h > 0.59 ? F.s.mark() : m;
  sbBar(F, 0, F.L, y - h * 0.42, y, out, c, 0, "etu"); sbBar(F, 0, F.L, y - h, y - h * 0.42, out * 0.5, shade(c, 0.92), 0, "eu");
  sbWall(F, F.c0 ? 0.003 : 0.015, -0.003, F.L - (F.c1 ? 0.003 : 0.015), -0.003, 0, -1, y - h, y, shade(c, 0.8)); F.s.fineFrom(n);   // (Its back shows from a roof that lies lower.)
}
// The back of what stands over a roof's edge, at `o`: a plain wall from t0 to t1 that faces away from the street. It ends where the other front's back at a corner starts.
export function avBack(F: SbFace, y0: number, y1: number, c: number, o = 0, t0 = 0, t1 = F.L) {
  const m = F.s.mark(), e = Math.max(0, -o); sbWall(F, t0 < 0.02 ? (F.c0 ? e : 0.015) : t0, o, t1 > F.L - 0.02 ? (F.c1 ? F.L - e : F.L - 0.015) : t1, o, 0, -1, y0, y1, c); if (y1 - y0 < 0.55) F.s.fineFrom(m);
}
// avCornice with its back, for one that rises over the roof behind it.
export function avCrown(F: SbFace, y: number, h: number, out: number, c: number) { avCornice(F, y, h, out, c); avBack(F, y - h, y, shade(c, 0.8)); }
// The flat over the space between a front's skin and the box `rec` behind it, for a roof that is the box's alone.
export function avLid(F: SbFace, y: number, rec: number, c: number) { sbFlat(F, F.which ? rec + 0.07 : 0.01, F.L - 0.01, -rec - 0.07, 0, y, shade(c, 0.85)); }
// sbRoof: the roof itself and its parapet's front stay.
function avRoof(b: Building, s: Batch, R: SbRect, y: number, ph: number, c: number) { const m = s.mark(); sbRoof(b, s, R, y, ph, c); s.fineFrom(m + (ph > 0.3 ? 12 : 6)); }
// sbBay: its walls and its front's windows stay.
export function avBay(F: SbFace, t: number, w: number, y0: number, fh: number, floors: number, c: number, trim: number, win: SbWin, cell: number) {
  const m = F.s.mark(), k = Math.min(0.78, F.high - 0.03, w * 0.26); sbBay(F, t, w, y0, fh, floors, c, trim, win, cell); F.s.fineFrom(m + 18 + (w - 2 * k > 2 ? 12 : 6));
}
// A plain sheet in colour c just behind a ground floor's glass, `rec` back and up to y1, which shows once the ground floor
// before it has gone. A deeper entrance's recess has a dark one of its own, behind its back. `glass` lays a band of shop windows or panes on it, up to `head`.
export function avFar(b: Building, F: SbFace, y0: number, y1: number, rec: number, c: number, glass: SbCrop | null = null, head = 0, end = 0.02) {
  const o = -rec - 0.035, C = F.which ? null : entryCut(b), e0 = Math.max(end, F.c0 ? rec + 0.035 : 0), e1 = F.L - Math.max(end, F.c1 ? rec + 0.035 : 0), g = glass ? SB_G + head : y0;
  const cut = y0 < SB_G + 0.01 && C && C.d > rec; if (cut) sbQ(F, C.a0 - F.a, C.a1 - F.a, -C.d - 0.055, SB_G, C.y1, shade(c, 0.55));
  for (const [p, q] of cut ? [[e0, C.a0 - F.a - 0.03], [C.a1 - F.a + 0.03, e1]] : [[e0, e1]]) {
    if (q - p < 0.4) continue; if (y1 - g > 0.05) sbQ(F, p, q, o, g, y1, c);
    if (glass) for (let i = 0, n = sbRound((q - p) / 5.5, 1); i < n; i++) sbPic(F, p + (q - p) * i / n, p + (q - p) * (i + 1) / n, o, SB_G, g, glass, 0xffffff, i);
  }
}
// sbBase, with that sheet behind it. The sheet starts past the end piers, since sbBase leaves a slot beside each that shows the box.
export function avBase(b: Building, F: SbFace, K: SbBase) {
  const k = K.fill(0, 2, 0); avFar(b, F, SB_G, K.y1, K.rec, K.c, k === "shop" ? sbShopGlass(b.shop) : k === "oldshop" ? sbOldShop(b.shop) : SB_TWO, K.head, K.pier + 0.05); const m = F.s.mark(); sbBase(b, F, K); F.s.fineFrom(m);
}
// The ends of a skin that stands `rec` proud of its box, where they show over a neighbour or behind a corner building.
export function avEnds(F: SbFace, y0: number, y1: number, rec: number, c: number) {
  const m = F.s.mark(); if (!F.c0) sbWall(F, 0.004, -rec - 0.07, 0.004, 0, -1, 0, y0, y1, c); if (!F.c1) sbWall(F, F.L - 0.004, -rec - 0.07, F.L - 0.004, 0, 1, 0, y0, y1, c); F.s.fineFrom(m);
}

// ---- pieces ------------------------------------------------------------------------------------------
const AV_COPPER = 0x6f9c88, AV_BRASS = 0xb08d4a;
// A wall's texture over t0..t1 and y0..y1. It is laid in upright strips that each keep inside the tile's edges, since the
// next tile of the atlas shows through as a pale streak wherever a tile repeats along a dark wall.
function avSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") { sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4); return; }
  const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// An opening in a wall: y1 is its crown, and `rise` how much of its height is an arch (0: a flat head).
interface AvHole { t0: number; t1: number; y0: number; y1: number; rise: number }
// A wall at `o` with openings side by side through it (listed from the left), and their reveals `deep`. What fills them is the caller's.
function avHoles(F: SbFace, t0: number, t1: number, y0: number, y1: number, holes: AvHole[], c: number, mat: Material, deep: number, o = 0, reveal = shade(c, 0.74), n = 6) {
  let at = t0; const from = F.s.mark();
  for (const h of holes) {
    const ys = h.y1 - h.rise, m = (h.t0 + h.t1) / 2, r = (h.t1 - h.t0) / 2;
    avSkin(F, at, h.t0, y0, y1, o, c, mat); avSkin(F, h.t0, h.t1, y0, h.y0, o, c, mat); avSkin(F, h.t0, h.t1, h.y1, y1, o, c, mat); at = h.t1;
    sbWall(F, h.t0, o - deep, h.t0, o, 1, 0, h.y0, ys, reveal); sbWall(F, h.t1, o - deep, h.t1, o, -1, 0, h.y0, ys, reveal);
    if (h.y0 > y0 + 0.02) sbFlat(F, h.t0, h.t1, o - deep, o, h.y0, shade(reveal, 1.2));
    if (!h.rise) { sbFlat(F, h.t0, h.t1, o - deep, o, h.y1, shade(reveal, 0.8), -1); continue; }
    sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, o, shade(c, 0.95), n);
    const P = (i: number, e: number): SbP3 => [m - Math.cos(Math.PI * i / n) * r, e, ys + Math.sin(Math.PI * i / n) * h.rise];
    for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n; sbSlope(F, P(i, o), P(i + 1, o), P(i + 1, o - deep), P(i, o - deep), [Math.cos(a), 0, -Math.sin(a)], shade(reveal, 0.85)); }
  }
  avSkin(F, at, t1, y0, y1, o, c, mat); F.s.fineFrom(from);
}
// A flat band `w` wide round the head of an arch rx across its half and ry tall, springing at ys.
function avRing(F: SbFace, m: number, ys: number, rx: number, ry: number, w: number, o: number, c: number, n = 6) {
  const P = (i: number, e: number): SbP3 => [m - Math.cos(Math.PI * i / n) * (rx + e), o, ys + Math.sin(Math.PI * i / n) * (ry + e)];
  const from = F.s.mark(); for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c); F.s.fineFrom(from);
}
// A round or oval plaque.
function avDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, k = 1, n = 8, face = 1) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * i / n) * r, o, y + Math.sin(2 * Math.PI * i / n) * r * k];
  const from = F.s.mark(); for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, face, 0], c); if (r < 0.9) F.s.fineFrom(from);
}
// A shaped parapet: the wall over yb under the outline `pts` ([t, y] from left to right), edged in `cope`.
function avShape(F: SbFace, pts: [number, number][], yb: number, c: number, cope: number, o = 0, th = 0.3) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.03) { const m = F.s.mark(); sbWall(F, t0, o - th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), cope); F.s.fineFrom(m); continue; }
    const over = Math.max(h0, h1) > yb + 0.01; if (over) sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, h1], [t0, o, h0], [0, 1, 0], c); const m = F.s.mark();
    if (over) sbSlope(F, [t0, o - th, yb - 0.55], [t1, o - th, yb - 0.55], [t1, o - th, h1], [t0, o - th, h0], [0, -1, 0], shade(c, 0.85));   // (its back goes down behind what the parapet stands on)
    sbSlope(F, [t0, o + 0.06, h0], [t1, o + 0.06, h1], [t1, o - th, h1], [t0, o - th, h0], [0, 0, 1], shade(cope, 1.05));
    sbSlope(F, [t0, o + 0.06, h0 - 0.2], [t1, o + 0.06, h1 - 0.2], [t1, o + 0.06, h1], [t0, o + 0.06, h0], [0, 1, 0], cope); F.s.fineFrom(m);
  }
  const m = F.s.mark(); for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) if (h > yb + 0.05) sbWall(F, t, o - th, t, o, d, 0, yb, h, shade(c, 0.9));   // (its ends)
  F.s.fineFrom(m);
}
const avCurve = (t0: number, t1: number, y: number, h: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, y + h * (1 - (2 * i / n - 1) ** 2)]);
const avSteps = (t0: number, t1: number, y: number, h: number, n: number): [number, number][] => {
  const l: [number, number][] = [], w = (t1 - t0) / 2 * 0.72;
  for (let i = 0; i <= n; i++) { l.push([t0 + w * i / n, y + h * i / n]); if (i < n) l.push([t0 + w * (i + 1) / n, y + h * i / n]); }
  return [...l, ...l.slice().reverse().map(([t, q]): [number, number] => [t0 + t1 - t, q])];
};
// A pediment standing on a wall's top or a frieze: a triangle in a raking cornice.
function avPediment(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, c: number, field: number) {
  const m = (t0 + t1) / 2, e = Math.min(o + 0.25, F.high); avBar(F, t0 - 0.1, t1 + 0.1, y, y + 0.24, e, c, -0.3, "fetuk");
  sbTri(F, [t0, o, y + 0.2], [t1, o, y + 0.2], [m, o, y + h], [0, 1, 0], field); sbTri(F, [t0 - 0.1, -0.3, y + 0.24], [t1 + 0.1, -0.3, y + 0.24], [m, -0.3, y + h + 0.1], [0, -1, 0], shade(field, 0.8));
  for (const k of [-1, 1]) {
    const a = k < 0 ? t0 - 0.1 : t1 + 0.1;
    sbSlope(F, [a, e, y + 0.24], [m, e, y + h + 0.1], [m, e, y + h - 0.2], [a - k * 0.3, e, y + 0.24], [0, 1, 0], c); sbSlope(F, [a, e, y + 0.24], [m, e, y + h + 0.1], [m, -0.3, y + h + 0.1], [a, -0.3, y + 0.24], [0, 0, 1], shade(c, 1.05));
  }
}
// A balustrade along a wall's top: a plinth, a rail and posts, with daylight between the balusters.
function avBalustrade(F: SbFace, t0: number, t1: number, y: number, c: number, o = 0, h = 1) {
  const n = sbRound((t1 - t0) / 2.6, 1, 9), k = sbRound((t1 - t0) / n / 0.42, 2, 5), from = F.s.mark();
  avBar(F, t0, t1, y, y + 0.22, o, c, o - 0.26, "ftk"); avBar(F, t0, t1, y + h - 0.16, y + h, o, c, o - 0.26, "ftu"); sbWall(F, Math.max(0.3, t0), o - 0.26, Math.min(F.L - 0.3, t1), o - 0.26, 0, -1, y + h - 0.16, y + h, shade(c, 0.8));
  for (let i = 0; i <= n; i++) { const t = t0 + 0.2 + (t1 - t0 - 0.4) * i / n; avBar(F, t - 0.17, t + 0.17, y + 0.2, y + h - 0.1, o + 0.01, c, o - 0.25, "fek"); }
  for (let i = 0; i < n; i++) for (let j = 1; j <= k; j++) { const t = t0 + 0.2 + (t1 - t0 - 0.4) * (i + j / (k + 1)) / n; sbQ(F, t - 0.07, t + 0.07, o - 0.1, y + 0.22, y + h - 0.16, shade(c, 0.86)); sbWall(F, t - 0.07, o - 0.1, t + 0.07, o - 0.1, 0, -1, y + 0.22, y + h - 0.16, shade(c, 0.8)); }
  F.s.fineFrom(from);
}
// A pinnacle on a pier's top: a small block and a point.
function avFinial(F: SbFace, t: number, y: number, h: number, w: number, c: number) {
  const m = F.s.mark(), [x, z] = sbPt(F, Math.max(w, Math.min(F.L - w, t)), -w); F.s.box(x, y + h * 0.25, z, w * 1.4, h * 0.5, w * 1.4, c); F.s.cone(x, y + h * 0.75, z, w * 0.75, h * 0.5, shade(c, 1.05), 4, 0, Math.PI / 4); if (w < 0.5) F.s.fineFrom(m);
}
// Canvas over an opening from t0 to t1, its hem at y (never under SB_LOW). `round` gives it a bowed top.
function avAwning(F: SbFace, t0: number, t1: number, y: number, c: number, o: { out?: number; h?: number; stripe?: number; round?: boolean } = {}) {
  y = Math.max(SB_LOW, y); const e = Math.min(o.out ?? 1.05, F.high), h = o.h ?? 0.8, S: [number, number][] = o.round ? [[e, 0.18], [e * 0.86, h * 0.62], [e * 0.45, h * 0.94], [0.03, h]] : [[e, 0.18], [0.03, h]], under = shade(c, 0.5);
  const n = o.stripe === undefined ? 1 : sbRound((t1 - t0) / 0.5, 3, 9) | 1, plain = n === 1 && !o.round, from = F.s.mark();
  for (let j = 0; j < n; j++) for (let i = 0; i + 1 < S.length; i++) { const a = t0 + (t1 - t0) * j / n, z = t0 + (t1 - t0) * (j + 1) / n, [p, u] = S[i], [q, v] = S[i + 1]; sbSlope(F, [a, p, y + u], [z, p, y + u], [z, q, y + v], [a, q, y + v], [0, 1, 1], j % 2 ? o.stripe! : c); }
  if (!plain && t1 - t0 > 2) { F.s.fineFrom(from); sbSlope(F, [t0 + 0.03, e - 0.03, y + 0.1], [t1 - 0.03, e - 0.03, y + 0.1], [t1 - 0.03, 0.03, y + h - 0.08], [t0 + 0.03, 0.03, y + h - 0.08], [0, 1, 1], c); }   // (a plain sheet under a striped or bowed one, for afar)
  const m = t1 - t0 > 2 ? F.s.mark() : from; sbQ(F, t0, t1, e, y, y + 0.18, shade(c, 0.9));
  for (const [t, k] of [[t0, -1], [t1, 1]]) { sbSlope(F, [t, e, y], [t, e, y + 0.18], [t, 0.03, y + h * (o.round ? 0.94 : 0.98)], [t, 0.03, y], [k, 0, 0], shade(c, 0.78)); if (o.round) sbTri(F, [t, e, y + 0.18], [t, e * 0.5, y + h * 0.92], [t, 0.03, y + h * 0.94], [k, 0, 0], shade(c, 0.78)); }
  sbSlope(F, [t0, e - 0.01, y + 0.02], [t1, e - 0.01, y + 0.02], [t1, 0.03, y + 0.3], [t0, 0.03, y + 0.3], [0, 0, -1], under); F.s.fineFrom(m);
}
// A canopy hung over a door on two rods.
function avCanopy(F: SbFace, t: number, half: number, c: number, y = SB_LOW + 0.05, edge = AV_BRASS) {
  const e = Math.min(1.25, F.high), t0 = Math.max(0.03, t - half), t1 = Math.min(F.L - 0.03, t + half);
  const m = F.s.mark(); avBar(F, t0, t1, y, y + 0.34, e, c, 0, "fetu"); sbQ(F, t0, t1, e + 0.014, y + 0.02, y + 0.1, edge);
  for (const u of [t0 + 0.2, t1 - 0.2]) sbSlope(F, [u - 0.025, e - 0.1, y + 0.34], [u + 0.025, e - 0.1, y + 0.34], [u + 0.025, 0.02, y + 1.5], [u - 0.025, 0.02, y + 1.5], [0, 1, 1], SB_IRON);
  F.s.fineFrom(m);
}
// A mansard on R from y to y + h, drawn in by `inn` on every side that is not a neighbour's. It returns its flat top. `foot` is how far below y the
// roof it stands on is: a plain wall goes down to it at the back and at the ends that are not on a street.
function avMansard(b: Building, s: Batch, R: SbRect, y: number, h: number, inn: number, c: number, foot = 0): SbRect {
  const open = (k: 0 | 1) => b.flank[k] !== "party" && (k ? b.a1 - R.a1 : R.a0 - b.a0) < 2, T: SbRect = { a0: R.a0 + (open(0) ? inn : 0), a1: R.a1 - (open(1) ? inn : 0), n0: R.n0 + inn, n1: R.n1 };
  sbBody(b, s, T, y, y + h, shade(b.wall, 0.9), []);
  if (foot) for (const q of [1, 2, 3]) if (q === 3 || b.flank[q - 1] !== "street") { const F = sbFace(b, s, R, q); sbQ(F, 0, F.L, 0, y - foot, y, shade(b.wall, 0.9)); }
  for (const q of [0, ...(open(0) ? [1] : []), ...(open(1) ? [2] : [])]) {
    const F = sbFace(b, s, R, q), i0 = q || open(0) ? inn : 0, i1 = !q && open(1) ? inn : 0;
    sbSlope(F, [0, 0, y], [F.L, 0, y], [F.L - i1, -inn, y + h], [i0, -inn, y + h], [0, 1, 0.3], c);
    if (!i0) sbTri(F, [0, 0, y], [0, -inn, y], [0, -inn, y + h], [-1, 0, 0], shade(b.wall, 0.9)); if (!i1) sbTri(F, [F.L, 0, y], [F.L, -inn, y], [F.L, -inn, y + h], [1, 0, 0], shade(b.wall, 0.9));
    const G = sbFace(b, s, T, q); avBar(G, 0, G.L, y + h - 0.12, y + h + 0.2, 0.12, shade(c, 0.8), -0.3, "ftuk");
  }
  avRoof(b, s, T, y + h - 0.024, 0, b.wall);   // (a hair under the tops of its walls)
  return T;
}
// A dormer on a mansard, its front `o` behind the wall below and its back in the slope: a flat, pointed or bowed head.
function avDormer(F: SbFace, t: number, w: number, y: number, h: number, inn: number, o: number, c: number, roof: number, kind: number, cell: number, win: SbCrop = SB_SASH) {
  const t0 = t - w / 2, t1 = t + w / 2;
  sbQ(F, t0, t1, o, y, y + h, c); sbPic(F, t0 + w * 0.17, t1 - w * 0.17, o + 0.02, y + 0.12, y + h - 0.14, win, 0xffffff, cell); const m = F.s.mark();
  sbWall(F, t0, -inn, t0, o, -1, 0, y, y + h, shade(c, 0.85)); sbWall(F, t1, -inn, t1, o, 1, 0, y, y + h, shade(c, 0.85));
  if (kind === 1) { const r = w * 0.42, e = 0.1; sbTri(F, [t0, o, y + h], [t1, o, y + h], [t, o, y + h + r], [0, 1, 0], c); for (const k of [-1, 1]) sbSlope(F, [t + k * (w / 2 + e), o + e, y + h - 0.06], [t, o + e, y + h + r + 0.03], [t, -inn, y + h + r + 0.03], [t + k * (w / 2 + e), -inn, y + h - 0.06], [k, 0, 1], roof); }
  else if (kind === 2) {
    const P = [[-1, 0], [-0.6, 0.72], [0, 1], [0.6, 0.72], [1, 0]].map(([u, v]) => [t + u * (w / 2 + 0.06), y + h + v * w * 0.32] as const);
    for (let i = 0; i < 4; i++) { const [p, u] = P[i], [q, v] = P[i + 1]; if (i) sbTri(F, [P[0][0], o, P[0][1]], [p, o, u], [q, o, v], [0, 1, 0], c); sbSlope(F, [p, o + 0.08, u], [q, o + 0.08, v], [q, -inn, v], [p, -inn, u], [(p + q) / 2 - t, 0, 0.6], roof); }
  }
  else { sbFlat(F, t0 - 0.08, t1 + 0.08, -inn, o + 0.12, y + h + 0.16, roof); avBar({ ...F, high: 9 }, t0 - 0.08, t1 + 0.08, y + h, y + h + 0.16, o + 0.12, shade(c, 0.95), o - 0.1, "fe"); }
  F.s.fineFrom(m);
}
// The edges of a front's bays, `pitch` or so each. `kind` 1 makes the end bays narrower than the rest, and 2 has narrow bays between wide ones. On
// the front an edge that would cross the entrance moves beside it.
function avEdges(b: Building, F: SbFace, pitch: number, kind = 0, lo = 1, hi = 9): number[] {
  const n = sbRound(F.L / pitch, lo, hi), wide = (i: number) => (n < 3 ? 1 : kind === 1 ? (i === 0 || i === n - 1 ? 0.62 : 1) : kind === 2 ? (i % 2 ? 0.55 : 1) : 1), l = [0];
  for (let i = 0; i < n; i++) l.push(l[i] + wide(i));
  const k = F.L / l[n], out = l.map((v) => v * k);
  if (F.which === 0) { const E = entryOf(b), p = (E ? E.keep[0] : b.door - 1.1) - F.a - 0.12, q = (E ? E.keep[1] : b.door + 1.1) - F.a + 0.12; for (let i = 1; i < n; i++) if (out[i] > p - 0.4 && out[i] < q + 0.4) out[i] = out[i] - p < q - out[i] ? p - 0.4 : q + 0.4; }
  return out;
}
// The bay of those edges that holds the front door, or -1.
const avDoorBay = (b: Building, F: SbFace, E: number[]) => (F.which ? -1 : E.findIndex((e, i) => i + 1 < E.length && b.door - F.a >= e && b.door - F.a < E[i + 1]));
// The entrance in the wall's own plane from t0 to t1 and up to y1, and the wall's returns to the glass `rec` behind it.
function avDoorWall(b: Building, F: SbFace, t0: number, t1: number, y1: number, rec: number, c: number, kind: "stone" | "arch" | "glass" | "deco" | "plain") {
  const m = F.s.mark(); if (entryOf(b)) sbOwnEntry(b, F, t0, t1, y1, c, kind); else { sbQ(F, t0, t1, 0, SB_G, y1, c); sbEntry(b, F, b.door - F.a, kind, y1); }
  sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, y1, c); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, y1, c); sbFlat(F, t0, t1, -rec, 0, y1, shade(c, 1.1)); F.s.fineFrom(m);
}
// The entrance in a glazed opening: a narrow wall in the front's own plane round the door, and the glass goes on beside it.
function avDoorIn(b: Building, F: SbFace, t0: number, t1: number, y1: number, rec: number, c: number, kind: "stone" | "glass" | "plain" = "plain") {
  const E = entryOf(b), p0 = (E ? E.keep[0] : b.door - 1.05) - F.a - 0.14, p1 = (E ? E.keep[1] : b.door + 1.05) - F.a + 0.14;
  avDoorWall(b, F, p0 - t0 < 0.5 ? t0 : p0, t1 - p1 < 0.5 ? t1 : p1, y1, rec, c, kind);
}
// A picture on the glass `o` behind the wall, left out where a recessed entrance is cut through it.
function avPane(b: Building, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, k: SbCrop, cell: number) {
  const C = F.which ? null : entryCut(b), p = C ? Math.max(t0, C.a0 - F.a) : 0, q = C ? Math.min(t1, C.a1 - F.a) : 0, X = (t: number) => k[1] + (k[3] - k[1]) * (t - t0) / (t1 - t0);
  if (!C || q - p < 0.01) { sbPic(F, t0, t1, o, y0, y1, k, 0xffffff, cell); return; }
  if (p - t0 > 0.05) sbPic(F, t0, p, o, y0, y1, [k[0], k[1], k[2], X(p), k[4]], 0xffffff, cell); if (t1 - q > 0.05) sbPic(F, q, t1, o, y0, y1, [k[0], X(q), k[2], k[3], k[4]], 0xffffff, cell);
}
// Flags on poles leaning out from a wall, or standing on a roof's edge.
function avFlags(F: SbFace, ts: number[], y: number, h: number, c: number, c2: number) {
  ts.forEach((t, i) => { const [x, z] = sbPt(F, t, -0.35); F.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xd9d6cc, 4); const k = i % 2 ? c2 : c; for (const e of [1, -1]) sbSlope(F, [t + 0.05, -0.35, y + h - 0.1], [t + 2.1, -0.2, y + h - 0.35], [t + 2.1, -0.2, y + h - 1.5], [t + 0.05, -0.35, y + h - 1.4], [0, e, 0], k); });
}

// ---- playhouses --------------------------------------------------------------------------------------
export const AV_PLAY_GROUND = 4.35;   // m: a playhouse's ground floor, whose front is flat for its marquee and posters
// The walls of an old theatre. Its marquee, signs and posters are a piece of their own (city-metro/midtown-dress.ts midFront), so the ground floor
// is plain, dark and flat within 5 cm. The model picks the wall over it (blind arches, a loggia, a temple front, a horseshoe arch, a
// curved gable round a tall window, or a tower beside a blank wall), the roof line, and the stage house behind.
const avPlayhouse: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), W = R.a1 - R.a0, fr = sbFronts(b), gy = SB_G + AV_PLAY_GROUND, top = gy + 1.6 + (b.floors - 1) * (3.7 + M(1) * 0.5), rec = 0.5, H = top - gy;
  const dark = [0x2b2529, 0x3a2f2c, 0x26302f][Mi(2, 3)], trim = lerpColor(b.trim, 0xd8cdb4, 0.35), deep = lerpColor(b.accent, b.wall, 0.35), cell = Math.floor(rnd() * 40);
  const kind = (["arches", "loggia", "temple", "moor", "adam", "tower"] as const)[Mi(3, 6)];
  sbGround(b, s, R, SB_G, gy, dark, fr, 0.06); sbBody(b, s, R, gy, top, b.wall, fr, rec + 0.06);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L;
    // The ground floor: dark stone in shallow panels, and glass doors either side of the entrance.
    if (q === 0) { sbCutWall(b, F, 0, L, SB_G, gy, dark); if (b.entry) drawEntry(s, b, { wall: shade(dark, 0.8), wood: AV_BRASS }); else sbEntry(b, F, b.door - F.a, "plain", SB_G + 3); } else sbQ(F, 0, L, 0, SB_G, gy, dark);
    { const E = q ? null : entryOf(b), n = sbRound(L / 3.4, 2, 12), p0 = (E ? E.keep[0] : b.door - 1) - F.a - 2.6, p1 = (E ? E.keep[1] : b.door + 1) - F.a + 2.6; for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; if (q || t < p0 || t > p1) sbQ(F, t - 0.18, t + 0.18, 0.025, SB_G + 0.02, gy - 0.4, shade(dark, 1.5)); } }
    sbQ(F, 0.02, L - 0.02, 0.03, gy - 0.32, gy - 0.02, lerpColor(dark, trim, 0.45));
    if (q === 0) { const E = entryOf(b), p = (E ? E.keep[0] : b.door - 1) - F.a - 0.25, z = (E ? E.keep[1] : b.door + 1) - F.a + 0.25; for (const [t0, t1] of [[p - 1.9, p], [z, z + 1.9]]) if (t0 > 0.4 && t1 < L - 0.4) { sbQ(F, t0 - 0.1, t1 + 0.1, 0.014, SB_G + 0.02, SB_G + 2.95, AV_BRASS); sbPic(F, t0, t1, 0.028, SB_G + 0.02, SB_G + 2.85, [FACADE.LOBBY, 40, 42, 88, 128], 0xffffff, cell); } }
    avEnds(F, gy, top, rec, b.wall); avLid(F, top, rec, b.wall);
    if (q) {   // the side street: tall blind panels between flat piers
      const E = avEdges(b, F, 4.2); avHoles(F, 0, L, gy, top, E.slice(0, -1).map((e, i) => ({ t0: e + 0.55, t1: E[i + 1] - 0.55, y0: gy + 1.2, y1: top - 1.2, rise: kind === "arches" || kind === "moor" ? 1 : 0 })), b.wall, b.mat, 0.25); avSkin(F, 0.1, L - 0.1, gy + 1, top - 1, -0.25, shade(b.wall, 0.86), b.mat); avCrown(F, top + 0.3, 0.7, 0.4, trim); continue;
    }
    if (kind === "arches") {
      const E = avEdges(b, F, 3.6 + M(4) * 1.6, 0, 1, 7).map((e, i, l) => L * i / (l.length - 1)), n = E.length - 1, p = L / n, ya = top - 1.3, h: AvHole[] = [], pw = Math.min(0.6, p * 0.14);
      for (let i = 0; i < n; i++) h.push({ t0: p * i + pw, t1: p * (i + 1) - pw, y0: gy + 1.5, y1: ya, rise: Math.min((p - 2 * pw) / 2, H * 0.5) });
      avHoles(F, 0, L, gy, top, h, b.wall, b.mat, 0.35); avSkin(F, 0.05, L - 0.05, gy + 1.3, top - 0.8, -0.35, M(5) < 0.5 ? deep : shade(b.wall, 0.8), b.mat);
      h.forEach((o, i) => { const m = (o.t0 + o.t1) / 2, r = (o.t1 - o.t0) / 2; avRing(F, m, o.y1 - o.rise, r, o.rise, 0.28, 0.05, trim); if (H > 5) { if ((i + Mi(6, 2)) % 2) avDisc(F, m, o.y1 - o.rise - 0.1, r * 0.42, -0.32, trim); else sbPic(F, m - r * 0.5, m + r * 0.5, -0.32, o.y0 + 0.5, o.y1 - o.rise + 0.2, SB_ARCHED, b.wall, cell + i); } });
      for (let i = 0; i <= n; i++) avBar(F, Math.max(0.02, p * i - 0.3), Math.min(L - 0.02, p * i + 0.3), h[0].y1 - h[0].rise - 0.12, h[0].y1 - h[0].rise + 0.12, 0.1, trim, 0, "ftu");
      avCrown(F, top + 0.3, 0.8, 0.6, trim); if (M(7) < 0.6) avBalustrade(F, 0, L, top + 0.3, trim); else avShape(F, avCurve(L * 0.25, L * 0.75, top + 0.5, 1.7, 8), top + 0.3, b.wall, trim);
    } else if (kind === "loggia") {
      const e = Math.max(1.3, L * (0.14 + M(4) * 0.08)), n = sbRound((L - 2 * e) / 2.9, 1, 7), p = (L - 2 * e) / n, y0 = gy + 1.5, ya = Math.min(top - 1.5, y0 + 6.5), round = M(5) < 0.65, h: AvHole[] = [];
      for (let i = 0; i < n; i++) h.push({ t0: e + p * i + 0.2, t1: e + p * (i + 1) - 0.2, y0, y1: ya, rise: round ? Math.min(p / 2 - 0.2, 1.4) : 0 });
      avHoles(F, 0, L, gy, top, h, b.wall, b.mat, rec, 0, shade(b.wall, 0.6)); sbQ(F, e, L - e, -rec, y0, ya, shade(deep, 0.6));
      for (let i = 0; i < n; i++) sbPic(F, e + p * (i + 0.2), e + p * (i + 0.8), -rec + 0.02, y0 + 0.1, ya - (round ? 0.9 : 0.5), SB_ARCHED, trim, cell + i);
      for (let i = 0; i <= n; i++) { const [x, z] = sbPt(F, e + p * i, 0.08), yc = ya - (round ? h[0].rise : 0); s.tubeSeg(x, (y0 + yc) / 2, z, 0.2, yc - y0, trim, 6); avBar(F, e + p * i - 0.3, e + p * i + 0.3, yc - 0.15, yc + 0.12, 0.34, trim, 0, "feu"); }
      avBar(F, e - 0.4, L - e + 0.4, y0 - 0.3, y0, 0.35, trim); for (const t of [e / 2, L - e / 2]) { avDisc(F, t, ya - 1, Math.min(0.75, e * 0.3), 0.03, trim); if (H > 6) sbQ(F, t - e * 0.22, t + e * 0.22, 0.03, y0 + 0.4, ya - 2.4, deep); }
      if (M(6) < 0.55) { avBar(F, 0, L, top - 0.5, top - 0.1, 0.14, trim, 0, "ftu"); const tc = M(7) < 0.5 ? SB_TILE : shade(b.roof, 0.9), o = Math.min(0.8, F.high); sbSkirt(F, 0, L, top, 1.5, 0.8, tc);
        // (At a corner the skirt ends in a hip.)
        for (const [on, e, k] of [[F.c0, 0, -1], [F.c1, L, 1]] as const) if (on) { const p: SbP3 = [e + k * o, -0.3, top], v: SbP3 = [e - k * 0.3, -0.3, top + 1.5]; sbTri(F, [e + k * o, o, top], p, v, [k, 0, 1], tc); sbTri(F, [e - k * 0.3, -0.3, top], p, v, [0, -1, 0], shade(tc, 0.75)); } } else { avCrown(F, top + 0.35, 1, 0.7, trim); sbBrackets(F, top - 0.05, 0.5, 0.5, sbRound(L / 1.6, 4, 14), trim); avBalustrade(F, e, L - e, top + 0.35, trim); }
    } else if (kind === "temple") {
      const cw = Math.min(L - 0.6, Math.max(8, L * (0.5 + M(4) * 0.4))), c0 = (L - cw) / 2, n = sbRound(cw / 3, 3, 7), p = cw / n, y0 = gy + 1.1, ya = top - 1.4, ph = Math.min(3, cw * 0.17), order = M(5) < 0.55;
      avSkin(F, 0, L, gy, top, 0, b.wall, b.mat); avBar(F, 0, L, y0 - 0.35, y0, 0.3, trim);
      for (let i = 0; i < n; i++) { const m = c0 + p * (i + 0.5), w = Math.min(1.7, p * 0.52); const lo = H < 7; sbQ(F, m - w / 2 - 0.15, m + w / 2 + 0.15, 0.02, y0 + (lo ? 0.02 : 0.3), ya - (lo ? 0.45 : 1.1), trim); sbPic(F, m - w / 2, m + w / 2, 0.035, y0 + (lo ? 0.15 : 0.5), ya - (lo ? 0.6 : 1.3), lo ? SB_SASH : SB_FOUR, 0xffffff, cell + i); if (M(6) < 0.5 && !lo) avPediment({ ...F, high: 0.3 }, m - w / 2 - 0.2, m + w / 2 + 0.2, ya - 1.1, 0.5, 0.04, trim, trim); }
      for (let i = 0; i <= n; i++) { const t = c0 + p * i, a = Math.max(0.03, t - 0.33), z = Math.min(L - 0.03, t + 0.33); if (order) { const [x, zz] = sbPt(F, Math.max(0.35, Math.min(L - 0.35, t)), 0.12); s.tubeSeg(x, (y0 + ya) / 2, zz, 0.32, ya - y0, trim, 7); } else avBar(F, a, z, y0, ya, 0.22, trim, 0, "fe"); avBar(F, a - 0.08, z + 0.08, ya - 0.3, ya, 0.48, trim, 0, "feu"); }
      avBar(F, c0 - 0.3, L - c0 + 0.3, ya, top + 0.1, 0.42, trim); avCrown(F, top + 0.4, 0.5, 0.65, trim);
      if (M(7) < 0.7) avPediment(F, c0 - 0.2 < 0.14 ? 0.14 : c0 - 0.2, Math.min(L - 0.14, L - c0 + 0.2), top + 0.4, ph, 0.3, trim, shade(b.wall, 1.05)); else avShape(F, avSteps(c0, L - c0, top + 0.8, ph * 0.7, 2), top + 0.4, b.wall, trim);
      if (c0 > 2.6) for (const [t0, t1] of [[0.02, c0 - 0.5], [L - c0 + 0.5, L - 0.02]]) avBalustrade(F, t0, t1, top + 0.4, trim);
    } else if (kind === "moor") {
      const r = Math.min(L * 0.3, H * 0.42, 4.6), m = L / 2, ys = Math.min(top - r - 0.9, gy + 1.4 + H * 0.35), e = Math.min(1.9, L * 0.13), alt = lerpColor(b.trim, 0xc98a4a, 0.4), n = 8;
      const big: AvHole = { t0: m - r, t1: m + r, y0: gy + 1.2, y1: ys + r, rise: r }, free = m - r - 0.9 - e, sr = Math.min(1.7, free * 0.3, H * 0.22), small = free > 4 ? [-1, 1].map((k): AvHole => { const t = m + k * (r + 0.9 + free / 2); return { t0: t - sr, t1: t + sr, y0: gy + 1.2, y1: ys + sr, rise: sr }; }) : [];
      avHoles(F, 0, L, gy, top, small.length ? [small[0], big, small[1]] : [big], b.wall, b.mat, rec, 0, alt, n);
      small.forEach((o, i) => { const t = (o.t0 + o.t1) / 2; sbQ(F, o.t0, o.t1, -rec, o.y0, o.y1, shade(deep, 0.75)); sbPic(F, t - sr * 0.55, t + sr * 0.55, -rec + 0.02, o.y0 + 0.1, ys + sr * 0.3, SB_ARCHED, trim, cell + 4 + i); avRing(F, t, ys, sr, sr, 0.3, 0.05, trim, n); });
      sbQ(F, m - r, m + r, -rec, gy + 1.2, ys + r, shade(deep, 0.75)); sbPic(F, m - r * 0.8, m + r * 0.8, -rec + 0.02, gy + 1.3, ys + r * 0.4, SB_THREE, 0xffffff, cell); for (const k of [-0.27, 0.27]) avBar(F, m + k * r - 0.09, m + k * r + 0.09, gy + 1.2, ys + r * 0.8, -rec + 0.2, trim, -rec, "fe");
      avRing(F, m, ys, r, r, 0.35, 0.04, trim, n); avRing(F, m, ys, r + 0.35, r + 0.35, 0.3, 0.05, deep, n); avRing(F, m, ys, r + 0.65, r + 0.65, 0.16, 0.06, trim, n); for (const k of [-1, 1]) avBar(F, m + k * (r + 0.4) - 0.4, m + k * (r + 0.4) + 0.4, gy + 1.2, ys, 0.12, trim, 0, "fet");
      for (let y = gy + 1; y < top - 0.6; y += 1.3) for (const [t0, t1] of small.length ? [[e + 0.1, small[0].t0 - 0.35], [small[0].t1 + 0.35, m - r - 0.85], [m + r + 0.85, small[1].t0 - 0.35], [small[1].t1 + 0.35, L - e - 0.1]] : [[e + 0.1, m - r - 0.85], [m + r + 0.85, L - e - 0.1]]) if (t1 - t0 > 0.5 && (!small.length || y < ys)) sbQ(F, t0, t1, 0.02, y, y + 0.5, lerpColor(b.wall, alt, 0.5));
      const th = 1.4 + M(4) * 1.8, dome = M(5) < 0.6;
      for (const t0 of [0.03, L - e - 0.015]) { avBar(F, t0, t0 + e - 0.015, gy, top + th, 0.22, shade(b.wall, 1.08), -1.5); sbWall(F, t0 + e - 0.015, -1.5, t0, -1.5, 0, -1, top, top + th, b.wall); sbPic(F, t0 + e * 0.28, t0 + e * 0.72, 0.24, top - 1.6, top + th - 0.5, SB_ARCHED, trim, cell + 3); const [x, z] = sbPt(F, t0 + e / 2, -0.6); if (dome) { s.lathe("avonion", [[0.72, 0], [1, 0.26], [0.8, 0.52], [0.28, 0.76], [0, 1]], x, top + th, z, e * 0.47, e * 1.1, M(6) < 0.5 ? AV_COPPER : alt, 8); } else s.cone(x, top + th + e * 0.45, z, e * 0.72, e * 0.9, SB_TILE, 4, 0, Math.PI / 4); }
      const k = sbRound((L - 2 * e) / 1.1, 3, 18), p = (L - 2 * e) / k; avBar(F, e, L - e, top - 0.35, top + 0.35, 0.16, trim, -0.3, "fetuk"); for (let i = 0; i < k; i++) avBar(F, e + p * (i + 0.2), e + p * (i + 0.8), top + 0.35, top + 1, 0.02, b.wall, -0.25, "fetk");
    } else if (kind === "adam") {
      const m = L / 2, w = Math.min(L * 0.24, 3), y0 = gy + 1.4, ya = Math.min(top - 1.8, y0 + 6), rise = Math.min(w * 0.9, 1.9), side = Math.max(0.8, w * 0.5), rr = 1.3 + M(4) * 1.6;
      avHoles(F, 0, L, gy, top, [{ t0: m - w / 2, t1: m + w / 2, y0, y1: ya + rise * 0.5, rise: Math.min(w / 2, rise) }], b.wall, b.mat, 0.3, 0, trim, 8); sbPic(F, m - w / 2, m + w / 2, -0.3, y0, ya + rise * 0.5, SB_THREE, 0xffffff, cell); avRing(F, m, ya + rise * 0.5 - Math.min(w / 2, rise), w / 2, Math.min(w / 2, rise), 0.3, 0.05, trim, 8);
      for (const k of [-1, 1]) { const t = m + k * (w / 2 + 0.45 + side / 2); if (Math.abs(t - m) + side / 2 < m - 0.3) sbPic(F, t - side / 2, t + side / 2, 0.02, y0, ya - 0.5, SB_SASH, 0xffffff, cell + 2 + k); }
      const f0 = w / 2 + side + 1.1; if (m - f0 > 1) for (const k of [-1, 1]) { const span = m - f0 - 0.6, n = sbRound(span / 4.4, 1, 3); for (let i = 0; i < n; i++) { const t = m + k * (f0 + span * (i + 0.5) / n), hw = Math.min(1.5, span / n * 0.36); sbQ(F, t - hw, t + hw, 0.02, y0, ya - 0.2, trim); sbQ(F, t - hw + 0.12, t + hw - 0.12, 0.034, y0 + 0.12, ya - 0.32, shade(b.wall, 0.92)); avDisc(F, t, (y0 + ya) / 2 + 0.5, Math.min(hw * 0.5, (ya - y0) * 0.22), 0.048, trim, 1.4); } }
      for (const t of [0.02, L - 0.62]) avBar(F, t, t + 0.6, gy + 0.6, top - 0.7, 0.14, trim, 0, "fe");
      avBar(F, 0, L, top - 0.7, top - 0.1, 0.12, deep, 0, "ftu"); avCrown(F, top + 0.35, 0.5, 0.5, trim);
      avShape(F, [[0.02, top + 1], [L * 0.2, top + 1], ...avCurve(L * 0.2, L * 0.8, top + 1.2, rr, 8), [L * 0.8, top + 1], [L - 0.02, top + 1]], top + 0.35, b.wall, trim); avDisc(F, m, top + 0.8 + rr * 0.55, Math.min(0.8, rr * 0.36), 0.03, trim);
    } else {
      const left = b.door - R.a0 < W / 2, tw = Math.max(3.6, Math.min(7, L * 0.3)), t0 = left ? 0.03 : L - tw, t1 = left ? tw : L - 0.03, e0 = left ? tw : 0, e1 = left ? L : L - tw, th = 2.5 + M(4) * 3.5, m = (t0 + t1) / 2, n = sbRound((e1 - e0) / 3.4, 1, 8), p = (e1 - e0) / n;
      avSkin(F, e0, e1, gy, top, 0, b.wall, b.mat);
      if (M(5) < 0.5) for (let i = 0; i < n; i++) { const c = e0 + p * (i + 0.5), y = (gy + top) / 2 + 0.6, r = Math.min(p * 0.36, H * 0.3); sbSlope(F, [c - r, 0.02, y], [c, 0.02, y + r * 1.2], [c + r, 0.02, y], [c, 0.02, y - r * 1.2], [0, 1, 0], shade(b.wall, 0.74)); sbSlope(F, [c - r * 0.5, 0.032, y], [c, 0.032, y + r * 0.6], [c + r * 0.5, 0.032, y], [c, 0.032, y - r * 0.6], [0, 1, 0], trim); }
      else { sbQ(F, e0 + 0.7, e1 - 0.7, 0.02, gy + 1.5, top - 1.1, trim); avSkin(F, e0 + 0.9, e1 - 0.9, gy + 1.7, top - 1.3, 0.032, shade(b.wall, 0.86), b.mat); if (H > 6) for (let i = 0; i < n; i++) sbPic(F, e0 + p * (i + 0.3), e0 + p * (i + 0.7), 0.046, top - 3, top - 1.7, SB_SASH, b.trim, cell + i); }
      avBar(F, e0, e1, top - 0.2, top + 0.5, 0.25, trim, -0.3, "fetuk");
      avBar(F, t0, t1, gy, top + th - 0.5, 0.25, shade(b.wall, 1.06), -tw * 0.8, "feu"); sbWall(F, t0, -tw * 0.8, t1, -tw * 0.8, 0, -1, top, top + th, b.wall);
      sbQ(F, m - tw * 0.24, m + tw * 0.24, 0.27, gy + 1.3, top + th - 1.5, trim); for (let i = 0, k = sbRound((top + th - gy - 3.2) / 3, 2, 8), h = (top + th - gy - 3.2) / k; i < k; i++) sbPic(F, m - tw * 0.2, m + tw * 0.2, 0.285, gy + 1.5 + h * i, gy + 1.5 + h * (i + 1) - 0.16, SB_STEEL, 0xffffff, cell, i);
      for (const k of [t0 + 0.02, t1 - 0.5]) avBar(F, k, k + 0.48, gy + 0.5, top + th - 0.7, 0.36, trim, 0.25, "fe"); avBar(F, t0, t1, top + th - 0.5, top + th, 0.5, trim, -tw * 0.8);
      const T: SbRect = { a0: R.a0 + t0, a1: R.a0 + t1, n0: R.n0 - 0.2, n1: R.n0 + tw * 0.8 }; if (M(6) < 0.4) sbHip(b, s, T, top + th, tw * (0.4 + M(7) * 0.4), M(8) < 0.5 ? AV_COPPER : SB_TILE); else { sbFlat(F, t0, t1, -tw * 0.8, 0.2, top + th + 0.015, b.roof); avShape(F, avSteps(t0 + 0.2, t1 - 0.2, top + th + 0.3, 1.2, 2), top + th, b.wall, trim, 0.2); }
    }
  }
  avRoof(b, s, sbBehind(b, R, rec + 0.06), top, 0.5, b.wall);
  // The stage house at the back: a plain block, sometimes gabled, with a loading door high up and a vent for smoke.
  const k = Mi(10, 4); if (b.d < 9) return;
  if (k || W < 14) {
    const sd = Math.min(7, b.d * 0.42), all = M(11) < 0.5, sw = all ? W - 0.1 : W * (0.55 + M(12) * 0.3), a0 = R.a0 + 0.05 + (all ? 0 : (W - 0.1 - sw) * [0, 0.5, 1][Mi(13, 3)]), T: SbRect = { a0, a1: a0 + sw, n0: R.n1 - sd, n1: R.n1 - 0.05 }, h = Math.min(9, 3 + M(14) * 5 + b.floors * 0.5), c = shade(b.wall, 0.82);
    sbBody(b, s, T, top, top + h, c, [0]); const F = sbFace(b, s, T, 0); avSkin(F, 0, F.L, top, top + h, 0, c, b.mat); avEnds(F, top, top + h, 0, c);
    if (k === 2) sbVault(b, s, T, top + h, Math.min(3, sw * 0.16), b.roof, c, false); else { avRoof(b, s, T, top + h, 0.5, c); avBar(F, 0, F.L, top + h - 0.1, top + h + 0.5, 0.12, shade(c, 0.8)); if (k === 3) sbBlock(b, s, a0 + sw * 0.38, a0 + sw * 0.62, T.n0 + sd * 0.25, T.n0 + sd * 0.75, top + h, top + h + 1.8, SB_METAL); }
    for (let i = 1, n = sbRound(sw / 5, 2, 6); i < n; i++) avBar(F, sw * i / n - 0.25, sw * i / n + 0.25, top, top + h - 0.1, 0.1, c, 0, "fe");
  } else sbRoofTop(b, s, R, top, rnd, { house: true, units: 1 });
};

// ---- small buildings behind signs ----------------------------------------------------------------------
// How high over the ground (m) signs may hang on a sign house's front, from 5.2 m up: its cornice starts above.
export const avSignTop = (b: Building) => 4.3 + (b.floors - 1) * 3.2;
// A small old building whose upper front is a flat wall for signs: only its ends keep their windows and stonework. The
// model picks the ends (quoins, piers or a column of windows) and the roof line.
const avSignhouse: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), y1 = SB_G + 4.75, top = SB_G + avSignTop(b) + 0.45, up = b.floors - 1, fh = (top - y1) / up, trim = b.trim, cell = Math.floor(rnd() * 40), head = Mi(1, 6), end = Mi(2, 3), win = sbWins(b.mat)[Mi(3, 3)];
  sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.36); sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, old = M(4) < 0.5;
    avBase(b, F, { y1, head: 3.4, pitch: 3.4, pier: 0.4, rec: 0.3, c: M(5) < 0.4 ? trim : shade(b.wall, 0.72), entry: "plain", sign: true, fill: () => (old ? "oldshop" : "shop") });
    avBar(F, 0, L, y1 - 0.26, y1 - 0.02, 0.2, trim); avSkin(F, 0, L, y1, top, 0, b.wall, b.mat); avEnds(F, SB_G, top, 0.3, b.wall);
    if (q) sbColumns(b, F, 0, L, sbRound(L / 3, 2), 0.02, y1, fh, up, win, b.wall, rnd);
    else {
      // (The old windows, filled in, show faintly where no sign hangs.)
      const n = sbRound(L * 0.76 / 2.6, 2, 4); for (let i = 0; i < n; i++) for (let f = 0; f < up; f++) { const t = L * (0.12 + 0.76 * (i + 0.5) / n); sbQ(F, t - 0.6, t + 0.6, 0.016, y1 + fh * f + 0.7, y1 + fh * f + 2.5, shade(b.wall, i + f & 1 ? 0.8 : 0.87)); }
      const e = L * 0.1; if (end === 0) for (let f = 0, k = up * 4, h = (top - y1) / k; f < k; f++) for (const [t0, t1] of f % 2 ? [[0.02, e * 0.55], [L - e * 0.55, L - 0.02]] : [[0.02, e * 0.85], [L - e * 0.85, L - 0.02]]) sbQ(F, t0, t1, 0.05, y1 + h * f + 0.05, y1 + h * (f + 1) - 0.05, trim);
      else if (end === 1) for (const t of [0.015, L - e * 0.8]) { avBar(F, t, t + e * 0.8 - 0.015, y1, top - [0.3, 0, 0, 0.2, 0.3, 0][head], 0.16, shade(b.wall, 0.9), 0, "fe"); avBar(F, t, t + e * 0.8 - 0.015, top - 1.1, top - 0.8, 0.24, trim, 0.16, "feu"); }
      else for (const t of [e * 0.5, L - e * 0.5]) sbStrip(F, t - e * 0.4, t + e * 0.4, 0.03, y1, fh, up, win[0], win[1] + 6, win[2] - 6, b.wall, cell + 3);
    }
    if (head === 0) { avCrown(F, top + 0.9, 1.2, 0.8, trim); sbBrackets(F, top + 0.4, 0.6, 0.5, sbRound(L / 1.3, 3, 9), shade(trim, 0.9)); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.5, b.wall); }
    else if (head === 1) avShape(F, avSteps(0.02, L - 0.02, top + 0.5, 1.1 + M(9) * 1.2, 1 + Mi(10, 3)), top, b.wall, trim);
    else if (head === 2) avShape(F, [[0.02, top + 0.6], [L * 0.22, top + 0.6], ...avCurve(L * 0.22, L * 0.78, top + 0.8, 1.5, 6), [L * 0.78, top + 0.6], [L - 0.02, top + 0.6]], top, b.wall, trim);
    else if (head === 3) { avCrown(F, top + 0.5, 0.7, 0.55, trim); }
    else if (head === 4) { avCrown(F, top + 0.5, 0.8, 0.6, trim); avPediment(F, L * 0.2, L * 0.8, top + 0.5, Math.min(1.8, L * 0.16), 0.1, trim, b.wall); }
    else sbSkirt(F, F.c0 ? 0 : 0.03, F.c1 ? L : L - 0.03, top + 0.05, 1.4, 0.7, M(6) < 0.5 ? SB_TILE : AV_COPPER);
  }
  let y = top;
  if (head === 3) {
    const h = 2.6, T = avMansard(b, s, R, top, h, 1.2, shade(b.roof, 0.8)), F = sbFace(b, s, R, 0), n = sbRound(F.L / 3, 2, 5); y = top + h;
    for (let i = 0; i < n; i++) avDormer(F, F.L * (i + 0.5) / n, 1.35, top + 0.45, 1.6, 1.2, -0.1, trim, shade(b.roof, 0.7), Mi(7, 3), cell + i); sbRoofTop(b, s, T, y, rnd, { house: true });
  } else { avRoof(b, s, R, top, 0.42, b.wall); const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey") && M(8) < 0.6, units: 1, tank: true }); }
};

// ---- hotels --------------------------------------------------------------------------------------------
// A great hotel: a stone base of tall windows, a shaft of rooms in one, two or three wings with light courts between them,
// and a crown. The model picks the courts, the windows, the balconies and the crown (a copper mansard, a
// balustrade over arches, pavilions with roofs of their own, or a steep château roof).
const avGrandhotel: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), W = R.a1 - R.a0, fr = sbFronts(b), fh = 3.25 + M(1) * 0.2, y1 = SB_G + 5 + 3.5, trim = b.trim, cell = Math.floor(rnd() * 40), base = M(2) < 0.7 ? lerpColor(trim, 0xcfc3aa, 0.5) : shade(b.wall, 0.8);
  const crown = Mi(3, 4), capF = 1 + (b.floors > 11 ? 1 : 0), shaft = b.floors - 2 - capF, y2 = y1 + shaft * fh, top = y2 + capF * 3.4, copper = [AV_COPPER, shade(b.roof, 0.75), 0x4f6f66][Mi(4, 3)], rec = 0.42;
  const courts = W < 19 ? (M(5) < 0.35 && W > 17 ? 1 : 0) : W < 29 ? [0, 1, 1][Mi(5, 3)] : 1 + Mi(5, 2), cw = Math.max(3.4, W * (courts === 2 ? 0.13 : 0.18)), cd = Math.min(b.d - 7, 4 + M(6) * 4), ww = (W - courts * cw) / (courts + 1);
  const win = b.mat === "brick" ? SB_BRICK_WIN[Mi(7, 3)] : ([SB_SMOOTH_WIN[0], SB_SMOOTH_WIN[1], SB_SMOOTH_WIN[3], [sbVar(FACADE.VICT_GRAND, 3), 28, 100, 2.1]] as SbWin[])[Mi(7, 4)], pitch = 2.7 + M(8) * 0.9, crownC = M(9) < 0.5 ? lerpColor(trim, b.wall, 0.15) : b.wall;
  sbGround(b, s, R, SB_G, y1, base, fr, rec + 0.06);
  const wings: SbRect[] = Array.from({ length: courts + 1 }, (_, i) => ({ a0: R.a0 + i * (ww + cw), a1: R.a0 + i * (ww + cw) + ww, n0: R.n0, n1: courts ? R.n0 + cd : R.n1 })), rear: SbRect = { ...R, n0: R.n0 + cd };
  if (courts) sbBody(b, s, rear, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, shaft + capF);
  wings.forEach((P, i) => sbBody(b, s, P, y1, top, b.wall, [0, ...(fr.includes(1) && i === 0 ? [1] : []), ...(fr.includes(2) && i === courts ? [2] : [])], 0.06, FACADE.PUNCHED, shaft + capF));
  // The base: tall openings over two storeys, or arches, with awnings, and a canopy over the door.
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, arch = M(10) < 0.5, E = avEdges(b, F, 4 + M(11) * 1.2), di = avDoorBay(b, F, E), n = E.length - 1, yh = y1 - 1.3, h: AvHole[] = [];
    for (let i = 0; i < n; i++) { const t0 = E[i] + 0.5, t1 = E[i + 1] - 0.5; h.push({ t0, t1, y0: SB_G, y1: yh, rise: arch ? Math.min((t1 - t0) / 2, 1.9) : 0 }); }
    avHoles(F, 0, L, SB_G, y1, h, base, "stone", rec, 0, shade(base, 0.74), n > 5 ? 4 : 6); avEnds(F, SB_G, y1, rec, base);
    h.forEach((o, i) => {
      sbPic(F, o.t0, o.t1, -rec, SB_G + 4.4, yh, SB_THREE, 0xffffff, cell + i, 1); avBar(F, o.t0, o.t1, SB_G + 3.75, SB_G + 4.4, -rec + 0.2, shade(base, 0.7), -rec, "ftu");
      if (i === di) { avPane(b, F, o.t0, o.t1, -rec, SB_G, SB_G + 3.75, SB_TWO, cell); avDoorIn(b, F, o.t0, o.t1, SB_G + 3.5, rec, shade(base, 0.88), "stone"); }
      else { sbPic(F, o.t0, o.t1, -rec, SB_G + 0.6, SB_G + 3.75, b.shop ? sbShopGlass(b.shop + i) : SB_TWO, 0xffffff, cell + i); avBar(F, o.t0, o.t1, SB_G, SB_G + 0.6, -rec + 0.12, shade(base, 0.8), -rec, "ft"); if (M(12) < 0.7 || b.done.includes("awning")) avAwning(F, o.t0 - 0.05, o.t1 + 0.05, SB_LOW, b.accent, { round: M(13) < 0.4, out: 0.9, h: 1 }); }
    });
    if (di >= 0) avCanopy(F, b.door - F.a, Math.min(2.1, (h[di].t1 - h[di].t0) / 2 + 0.25), shade(b.accent, 0.8));
    avBar(F, 0, L, y1 - 0.55, y1, 0.2, trim, 0, "ftu"); avBar(F, 0, L, y1 - 0.12, y1 + 0.24, 0.45, trim);
    if (courts && q === 0) { const G = { ...F }; for (let i = 0; i < courts; i++) { const t0 = (i + 1) * ww + i * cw; sbFlat(G, t0, t0 + cw, -cd, 0, y1 + 0.03, b.roof); avBalustrade(G, t0 + 0.02, t0 + cw - 0.02, y1 + 0.24, trim); } }
  }
  // The shaft and the top floors, on each wing's front, the courts' sides and backs, and the streets.
  const bal = Mi(14, 4), every = 3 + Mi(15, 3), quoin = M(16) < 0.5;
  const skin = (F: SbFace, plain: boolean) => {
    const L = F.L, n = sbRound(L / pitch, 1), p = L / n; avSkin(F, 0, L, y1, y2, 0, b.wall, b.mat); avSkin(F, 0, L, y2, top, 0, crownC, b.mat); avEnds(F, y1, top, 0, b.wall);
    sbColumns(b, F, 0, L, n, 0.02, y1, fh, shaft, win, b.wall, rnd, p > 3.4 && win[3] < 1.9 ? 1.6 : 0);
    const cwn: SbWin = M(17) < 0.55 ? [SB_ARCHED[0], 30, 98, 2] : [sbVar(FACADE.VICT_GRAND, 1), 26, 102, 2]; sbColumns(b, F, 0, L, n, 0.02, y2 + 0.1, 3.3, capF, cwn, crownC, rnd);
    if (plain) return;
    if (quoin) for (const t of [0.015, L - 0.85]) avBar(F, t, t + 0.835, y1 + 0.24, y2 - 0.12, 0.07, lerpColor(b.wall, trim, 0.7), 0, "fe");
    for (let f = every; f < shaft - 1; f += every) avBar(F, 0, L, y1 + fh * f - 0.1, y1 + fh * f + 0.1, 0.09, trim, 0, "ftu");
    avBar(F, 0, L, y2 - 0.12, y2 + 0.26, 0.3, trim);
    for (const f of bal === 0 ? [shaft - 1] : bal === 1 ? [0] : bal === 2 ? [2] : []) if (f >= 0 && f < shaft) for (let i = bal === 1 ? 0 : 1; i < n; i += bal === 1 ? 1 : 2) { const m = p * (i + 0.5), y = y1 + fh * f + (f ? 0 : 0.24); avBar(F, m - 1, m + 1, y, y + 0.2, 0.55, trim, 0, "fetu"); avBar(F, m - 0.95, m + 0.95, y + 0.72, y + 0.82, 0.52, 0x4c5052, 0.45, "f"); for (const u of [-0.9, 0.9]) avBar(F, m + u - 0.04, m + u + 0.04, y + 0.2, y + 0.72, 0.52, 0x4c5052, 0.45, "f"); }
  };
  wings.forEach((P, i) => {
    const own = (F: SbFace, q: number) => { F.c0 = q ? F.c0 : F.c0 && i === 0; F.c1 = q ? false : F.c1 && i === courts; return F; };
    skin(own(sbFace(b, s, P, 0), 0), false);
    if (courts) for (const q of [1, 2]) if (q === 1 ? i > 0 : i < courts) { const F = { ...sbFace(b, s, P, q), which: 3 }; sbColumns(b, F, 0, F.L, sbRound(F.L / 3, 1), 0.02, y1, fh, shaft, win, b.wall, rnd); }
  });
  for (const q of fr.slice(1)) skin(sbFace(b, s, R, q), false);
  for (let i = 0; i < courts; i++) { const a0 = R.a0 + (i + 1) * ww + i * cw, F = { ...sbFace(b, s, { ...rear, a0, a1: a0 + cw }, 0), c0: false, c1: false }; avSkin(F, 0, cw, y1, top, 0, shade(b.wall, 0.94), b.mat); sbColumns(b, F, 0, cw, 1, 0.02, y1, fh, shaft, win, b.wall, rnd); avBar(F, 0.02, cw - 0.02, top - 0.2, top + 0.5, 0.2, trim, -0.3, "ftuk"); }
  // The crown.
  const corn = (P: SbRect, i: number, h: number, out: number) => { const q0 = sbFace(b, s, P, 0); q0.c0 &&= i === 0; q0.c1 &&= i === courts; avCrown(q0, top + 0.4, h, out, trim); sbQ(q0, 0.02, q0.L - 0.02, 0, top, top + 0.3, crownC); return q0; };
  const sides = (h: number, out: number) => { for (const q of fr.slice(1)) { const F = sbFace(b, s, R, q); avCrown(F, top + 0.4, h, out, trim); sbQ(F, 0, F.L, 0, top, top + 0.3, crownC); } };
  sides(1, 0.8);
  let roof = { R: courts ? rear : R, y: top };
  if (crown === 0 || (crown === 3 && !courts)) {   // a mansard over each wing, with one or two rows of dormers
    const tall = crown === 3, h = tall ? 7 : b.floors > 11 ? 5.6 : 3.6, inn = tall ? 3.4 : 1.7;
    if (courts) avRoof(b, s, rear, top, 0.4, b.wall);
    const parts = courts ? wings : [R];
    parts.forEach((P, i) => {
      const F = corn(P, i, 1.1, 0.8), T: SbRect = courts ? { ...P, n1: P.n1 + 3 } : P, n = sbRound(F.L / 3.3, 1, 8);
      const top2 = courts ? avMansard({ ...b, flank: [i ? "gap" : b.flank[0], i < courts ? "gap" : b.flank[1]], a0: T.a0, a1: T.a1 }, s, T, top + 0.4, h, Math.min(inn, F.L * 0.3), copper, 0.4) : avMansard(b, s, T, top + 0.4, h, inn, copper, 0.4);
      if (tall) { sbHip(b, s, avInset(top2, 0.3), top + 0.4 + h, 1.8, shade(copper, 0.9), 0.55); for (const e of [0.12, 0.88]) sbBlock(b, s, P.a0 + F.L * e - 0.6, P.a0 + F.L * e + 0.6, P.n0 + 2.6, P.n0 + 4, top + 2, top + h + 3.2, crownC); }
      for (let k = 0; k < n; k++) { const t = F.L * (k + 0.5) / n; if (t < 1.1 || t > F.L - 1.1) continue; const big = tall && Math.abs(t - F.L / 2) < F.L / n * 0.6; avDormer(F, t, big ? 2.1 : 1.5, top + 0.75, big ? 2.9 : 1.9, 1.6, -0.12, trim, shade(copper, 0.85), M(18) < 0.4 ? 2 : M(18) < 0.7 ? 1 : 0, cell + k); if (h > 5) { const u = 3.1; avDisc(F, t, top + 0.4 + u + 0.8, 0.5, -inn * (u + 0.5) / h + 0.25, trim); if (t < inn || t > F.L - inn) avDisc(F, t, top + 0.4 + u + 0.8, 0.5, -inn * (u + 0.5) / h + 0.25, shade(trim, 0.8), 1, 8, -1); avDisc(F, t, top + 0.4 + u + 0.8, 0.34, -inn * (u + 0.5) / h + 0.27, SB_DARK); } }
      if (!courts) roof = { R: top2, y: top + 0.4 + h + (tall ? 2 : 0) };
    });
  } else {
    if (courts) avRoof(b, s, rear, top, 0.4, b.wall); wings.forEach((P) => avRoof(b, s, sbBehind(b, P, 0.02), top, 0.35, b.wall));
    wings.forEach((P, i) => {
      const F = corn(P, i, 1.2, 0.86); sbBrackets(F, top - 0.1, 0.6, 0.55, sbRound(F.L / 1.6, 3, 10), shade(trim, 0.92));
      if (crown === 1) avBalustrade(F, 0, F.L, top + 0.4, trim, 0, 1.1);
      else if (crown === 2) {   // pavilions
        const list = courts ? [[0, F.L]] : [[0, Math.max(5, F.L * 0.24)], [F.L - Math.max(5, F.L * 0.24), F.L]]; if (!courts) avBalustrade(F, list[0][1], list[1][0], top + 0.4, trim);
        for (const [t0, t1] of list) { const D = Math.min(cd + 1, 6), Q: SbRect = { a0: P.a0 + t0 + 0.1, a1: P.a0 + t1 - 0.1, n0: P.n0 + 0.1, n1: P.n0 + D }, h = 3; sbBody(b, s, Q, top, top + 0.4 + h, crownC, [0]); avEnds({ ...sbFace(b, s, Q, 0), c0: false, c1: false }, top, top + 0.4 + h, 0, crownC); const G = { ...sbFace(b, s, Q, 0), c0: true, c1: true }; avSkin(G, 0, G.L, top + 0.4, top + 0.4 + h, 0, crownC, b.mat); for (let k = 0, m = sbRound(G.L / 2.4, 1, 4); k < m; k++) sbPic(G, G.L * (k + 0.5) / m - 0.55, G.L * (k + 0.5) / m + 0.55, 0.02, top + 0.8, top + 3, SB_ARCHED, trim, cell + k); sbHip(b, s, { a0: Q.a0 - 0.05, a1: Q.a1 + 0.05, n0: Q.n0 - 0.35, n1: Q.n1 + 0.2 }, top + 0.4 + h, 2.6 + M(19) * 2.6, copper, M(20) < 0.5 ? 0.3 : 0); }
      } else { for (const e of [1, F.L - 1]) avFinial(F, e, top + 0.4, 2.6, 0.7, trim); avShape(F, avCurve(1.6, F.L - 1.6, top + 0.6, Math.min(2.6, F.L * 0.18), 8), top + 0.4, crownC, trim); avDisc(F, F.L / 2, top + 1.3, 0.7, 0.03, trim); }
    });
  }
  sbRoofTop(b, s, roof.R, roof.y, rnd, { house: crown !== 3 || courts > 0, units: 1, tank: true, c: b.wall });
  if (M(21) < 0.45 && crown === 1) avFlags(sbFace(b, s, wings[0], 0), [ww / 2], top + 0.4, 5, b.accent, trim);
};
const avInset = (R: SbRect, x: number): SbRect => ({ a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + x, n1: R.n1 - x });

// ---- garment lofts --------------------------------------------------------------------------------------
// A loft building for the garment trade: broad windows between piers over a shop or a freight door, and a heavier top. The
// model picks the bays, plain, arcaded, banded or finned fronts, and the head; one of after 1916 has its upper floors set back.
const avLoftworks: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), shop = b.shop > 0, gh = 4.9, fh = 3.55 + M(1) * 0.3, y1 = SB_G + gh, rec = 0.36, trim = b.trim, cell = Math.floor(rnd() * 40);
  const back = b.year > 1916 && b.floors > 6 && b.d > 12 && M(2) < 0.8 ? 2 + Mi(3, 3) : 0, up = b.floors - 1 - back, top = y1 + up * fh, kind = (b.year > 1910 ? ["plain", "arcade", "banded", "fins"] : ["plain", "arcade", "banded", "arcade"])[Mi(4, 4)];
  const span = [shade(b.wall, 0.82), trim, lerpColor(b.accent, b.wall, 0.45), 0x4a4f50][Mi(5, 4)], glass = [FACADE.OFFICE, sbVar(FACADE.OFFICE, 2), sbVar(FACADE.OFFICE, 3)][Mi(6, 3)], pitch = kind === "fins" ? 2.5 : 3.6 + M(7) * 1.5, rhythm = Mi(8, 3), low = [b.wall, trim, shade(b.wall, 0.72)][Mi(9, 3)];
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, sbVar(FACADE.OFFICE, 3), up);
  // One front's skin from y0 up, `n` storeys.
  const skin = (F: SbFace, y0: number, n: number, main: boolean, r: number) => {
    const L = F.L, E = avEdges({ ...b, door: -99, entry: undefined }, F, pitch, F.L > 10 ? rhythm : 0, kind === "fins" ? 3 : 2, 9), k = E.length - 1, y = y0 + n * fh, pw = kind === "fins" ? 0.4 : 0.62, end = Math.min(kind === "plain" ? 1.3 : 0.8, L * 0.11);
    const t0 = (i: number) => (i ? E[i] + pw / 2 : end), t1 = (i: number) => (i < k - 1 ? E[i + 1] - pw / 2 : L - end);
    if (kind === "arcade" && main && n > 2) {   // the bays run up into arches under the top storey, whose windows come in pairs
      const h = Array.from({ length: k }, (_, i): AvHole => ({ t0: t0(i), t1: t1(i), y0: y0 + 0.35, y1: y - fh - 0.1, rise: Math.min((t1(i) - t0(i)) / 2, 1.7) }));
      h.forEach((o, i) => { sbStrip(F, o.t0, o.t1, -r, y0, fh, n - 1, glass, 4, 124, span, cell + i); avRing(F, (o.t0 + o.t1) / 2, o.y1 - o.rise, (o.t1 - o.t0) / 2, o.rise, 0.24, 0.05, trim); });
      avHoles(F, 0, L, y0, y - fh + 0.3, h, b.wall, b.mat, r); avSkin(F, 0, L, y - fh + 0.3, y, 0, b.wall, b.mat); avBar(F, 0, L, y - fh + 0.3, y - fh + 0.55, 0.2, trim, 0, "ftu");
      for (let i = 0; i < k; i++) for (const e of [0.3, 0.7]) { const t = t0(i) + (t1(i) - t0(i)) * e, w = Math.min(0.75, (t1(i) - t0(i)) * 0.2); sbPic(F, t - w, t + w, 0.02, y - fh + 0.95, y - 0.5, SB_ARCHED, trim, cell + i); }
      return;
    }
    for (let i = 0; i < k; i++) sbStrip(F, t0(i), t1(i), -r, y0, fh, n, glass, 4, 124, span, cell + i);
    for (let i = 0; i <= k; i++) { const a = i === 0 ? (kind === "fins" && !F.c0 ? 0.03 : 0.015) : E[i] - pw / 2, z = i === k ? L - (kind === "fins" && !F.c1 ? 0.03 : 0.015) : i ? E[i] + pw / 2 : end; avBar(F, i === k ? L - end : a, z, y0, y + (kind === "fins" && main ? (i % 2 ? 1.1 : 1.9) : 0), kind === "fins" && i % 2 === 0 ? 0.14 : 0, kind === "fins" ? shade(b.wall, 1.06) : b.wall, -r, "fet"); if (kind === "fins" && main) avBack(F, y, y + (i % 2 ? 1.1 : 1.9), shade(b.wall, 0.85), -r - 0.015, i === k ? L - end : a, z); if (kind === "fins" && main && i % 2 === 0) avFinial(F, i === k ? L - end / 2 : i ? E[i] : end / 2, y + 1.9, 1.5, 0.2, trim); }
    if (kind === "banded") for (let f = main ? 0 : 1; f < n; f++) { avBar(F, 0, L, y0 + fh * f - 0.42, y0 + fh * f + 0.42, 0.07, f % 2 ? b.wall : lerpColor(b.wall, trim, 0.45), -r, "ftu"); }
    if (kind === "plain" && main && n > 4) avBar(F, 0, L, y0 + fh - 0.25, y0 + fh + 0.12, 0.2, trim, -r, "ftu");
    if (kind === "plain" && main && n > 4) avBar(F, 0, L, y - fh - 0.25, y - fh + 0.12, 0.2, trim, -r, "ftu");
    avBar(F, 0, L, y - 0.4, y + 0.02, kind === "fins" ? 0.02 : 0.05, b.wall, -r, "fu");
  };
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L;
    avBase(b, F, { y1, head: 3.75, pitch: 3.9, pier: 0.7, rec: rec, c: low, entry: "stone", sign: shop, mat: "stone", fill: (i, n, g) => (shop && (i + g) % 3 !== 2 ? (M(10) < 0.5 ? "oldshop" : "shop") : g === 1 && i === n - 1 && !shop ? "roller" : "tall") });
    avBar(F, 0, L, y1 - 0.18, y1 + 0.2, 0.26, trim, 0, "ftu"); skin(F, y1, up, true, rec); avEnds(F, SB_G, top, rec, b.wall); avLid(F, top - 0.012, rec, b.wall);
    const hd = Mi(11, 5);   // the head of the wall
    if (kind === "fins") { avBar(F, 0, L, top, top + 0.8, -0.05, span, -rec, "ftk"); }
    else if (hd === 0 && b.year < 1918) { avCrown(F, top + 0.9, 1.4, 0.86, trim); sbBrackets(F, top + 0.32, 0.7, 0.6, sbRound(L / 1.5, 4, 12), shade(trim, 0.9)); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.4, b.wall); }
    else if (hd === 1) avShape(F, avSteps(0.02, L - 0.02, top + 0.7, 1.7, 2), top, b.wall, trim);
    else if (hd === 2) { avSkin(F, 0.015, L - 0.015, top, top + 0.5, 0, b.wall, b.mat); avBack(F, top, top + 0.5, shade(b.wall, 0.8), -0.26); avEnds(F, top, top + 0.7, 0.19, b.wall); avBar(F, 0, L, top + 0.1, top + 0.35, 0.2, trim); avBalustrade(F, 0, L, top + 0.5, trim); }
    else if (hd === 3) { const n = sbRound(L / 1.1, 5, 16), p = L / n; avBar(F, 0, L, top + 0.3, top + 1.2, 0.28, b.wall, -0.3); avBack(F, top, top + 1.4, shade(b.wall, 0.8), -0.35); for (let i = 0; i < n; i++) avBar(F, p * i + p * 0.25, p * i + p * 0.75, top - 0.5, top + 0.3, 0.2, trim, 0, "fe"); avBar(F, 0, L, top + 1.2, top + 1.4, 0.36, trim, -0.35); }
    else { avCrown(F, top + 0.55, 0.9, 0.6, trim); if (L > 9) avShape(F, avCurve(L * 0.3, L * 0.7, top + 0.8, 1.2, 6), top + 0.55, b.wall, trim); }
  }
  avRoof(b, s, sbBehind(b, R, rec + 0.06), top, 0.5, b.wall);
  let T = R, y = top, left = back;
  while (left > 0) {   // the floors set back, in one step or two
    const n = left > 2 ? 2 : left, U: SbRect = { a0: T.a0 + (b.flank[0] === "party" ? 0 : 1.6), a1: T.a1 - (b.flank[1] === "party" ? 0 : 1.6), n0: T.n0 + 2 + M(12) * 0.8, n1: T.n1 - (left === back ? 0 : 1) };
    sbBody(b, s, U, y, y + n * fh, b.wall, [0, ...(b.flank[0] === "party" ? [] : [1]), ...(b.flank[1] === "party" ? [] : [2])], 0.2, sbVar(FACADE.OFFICE, 3), n);
    for (const q of [0, 1, 2]) if (!q || b.flank[q - 1] !== "party") { const F = sbFace(b, s, U, q); skin(F, y, n, false, 0.14); avEnds(F, y, y + n * fh, 0.14, b.wall); avBar(F, 0, F.L, y + n * fh, y + n * fh + 0.55, 0.05, b.wall, -0.25); avBar(F, 0, F.L, y + n * fh + 0.55, y + n * fh + 0.75, 0.16, trim, -0.3); avBack(F, y + n * fh, y + n * fh + 0.75, shade(b.wall, 0.8), -0.3); }
    y += n * fh; T = U; left -= n; avRoof(b, s, U, y, 0.4, b.wall);
  }
  if (b.done.includes("storey") && !back) { const A = sbAdded(b, s, R, top); sbRoofTop(b, s, A.R, A.y, rnd, { units: 1, tank: true }); } else sbRoofTop(b, s, T, y, rnd, { house: true, units: 1, tank: true });
};

// ---- the owner who never sold ----------------------------------------------------------------------------
// A small old house over a shop, faded and patched. The model picks the windows and the top: a bracketed or a stepped
// cornice, a mansard, a gable to the street, or a pitched roof with dormers.
const avHoldout: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), gh = 3.85, fh = 2.85 + M(1) * 0.3, y1 = SB_G + gh, head = Mi(2, 6), loft = head > 2, up = Math.max(1, b.floors - 1 - (loft && b.floors > 2 ? 1 : 0)), top = y1 + up * fh, wall = lerpColor(b.wall, 0xb9ada0, 0.12 + M(3) * 0.3), trim = shade(lerpColor(b.trim, wall, 0.2), 0.95), cell = Math.floor(rnd() * 40);
  const B = { ...b, wall }, back = b.mat === "wood" ? FACADE.SIDING : FACADE.BRICK, slate = shade(b.roof, 0.85);
  sbGround(B, s, R, SB_G, y1, wall, fr, 0.29, back); sbBody(B, s, R, y1, top, wall, fr, 0.06, back, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, sign = lerpColor(b.accent, 0xd6a13a, M(4) < 0.4 ? 0.7 : 0);
    // (On a side street the city may stand a service door at the middle, whose lamp would share a pier's front: an odd number of bays has glass there. The glass is over 20 cm back, as far as that lamp stands out.)
    avBase(B, F, { y1, head: 2.95, pitch: q ? L / (2 * Math.floor((L / 3.2 + 0.5 - 1) / 2) + 1) : 3.2, pier: q ? 0.21 : 0.18, rec: 0.23, c: M(5) < 0.5 ? 0x4a4c4e : shade(wall, 0.7), entry: "plain", fill: () => "shop" });
    avBar(F, 0.12, L - 0.12, SB_G + 3.1, y1 - 0.06, 0.12, sign, 0, "fteu"); if (M(6) < 0.5 || b.done.includes("awning")) avAwning(F, 0.2, L - 0.2, SB_LOW, M(7) < 0.5 ? b.accent : 0x2c5a48, { out: 0.95, h: 0.62 });
    const y0 = y1 + 0.02; avSkin(F, 0, L, y1, top, 0, wall, b.mat); avEnds(F, SB_G, top, 0.23, wall);
    if (b.done.includes("reface") && q === 0) sbReface(B, F, y0, (top - y0) / up, up, rnd);
    else {
      const n = q ? sbRound(L / 3, 2) : L < 6.4 ? 2 + Mi(8, 2) : 3, p = L / n, w = Math.min(1.05, p * 0.55), lintel = Mi(9, 3);
      for (let i = 0; i < n; i++) for (let f = 0; f < up; f++) {
        const m = p * (i + 0.5), a = y1 + fh * f + 0.75, z = y1 + fh * (f + 1) - 0.42, shut = rnd() < (b.done.includes("bricked") ? 0.2 : 0.05);
        sbQ(F, m - w / 2 - 0.09, m + w / 2 + 0.09, 0.016, a - 0.08, z + 0.09, trim); if (shut) avSkin(F, m - w / 2, m + w / 2, a, z, 0.03, shade(wall, 0.8), b.mat); else sbPic(F, m - w / 2, m + w / 2, 0.03, a, z, SB_SASH, trim, cell + i, f);
        if (lintel === 0) avBar(F, m - w / 2 - 0.2, m + w / 2 + 0.2, z + 0.06, z + 0.28, 0.12, trim, 0, "ftu"); else if (lintel === 1) avRing(F, m, z, w / 2 - 0.04, 0.16, 0.2, 0.05, trim, 4); avBar(F, m - w / 2 - 0.14, m + w / 2 + 0.14, a - 0.2, a - 0.07, 0.1, trim, 0, "ft");
        if (!shut && rnd() < 0.1) avBar(F, m - 0.32, m + 0.32, a, a + 0.45, 0.35, 0xc9ccca, 0, "fetu");
      }
    }
    if (head === 0) { const h = 0.9 + M(10) * 0.5; avCrown(F, top + 0.5, h, 0.65, trim); sbBrackets(F, top + 0.05, 0.5, 0.45, sbRound(L / 1.2, 3, 7), trim); if (M(11) < 0.5) avPediment(F, L * 0.28, L * 0.72, top + 0.5, 0.95, 0.12, trim, trim); }
    else if (head === 1) avShape(F, avSteps(0.02, L - 0.02, top + 0.37, 0.8 + M(20) * 0.9, 1 + Mi(21, 3)), top, wall, trim);
    else if (head === 2) avShape(F, [[0.02, top + 0.42], [L * 0.25, top + 0.42], ...avCurve(L * 0.25, L * 0.75, top + 0.6, 1, 6), [L * 0.75, top + 0.42], [L - 0.02, top + 0.42]], top, wall, trim);
    else { const out = head === 3 ? 0.45 : 0.25; sbBar(F, 0, L, top - 0.12, top + 0.16, out, trim, 0, "f"); avBar(F, 0, L, top - 0.12, top + 0.16, out, trim, 0, "etu"); }   // (its front closes the slot under the roof from afar)
    if (M(12) < 0.3 && head < 4 && up > 1 && q === 0 && L > 5.6) sbEscape(F, Math.max(1.75, Math.min(L - 1.75, L * (M(13) < 0.5 ? 0.35 : 0.65))), y1, fh, up);
  }
  const F = sbFace(b, s, R, 0), L = F.L, y = top + 0.16;
  if (head < 3) { avRoof(b, s, R, top, 0.28, wall); const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; if (T.R === R) for (let i = 0; i < 2; i++) { const a = i ? R.a0 + 0.1 : R.a1 - 0.95; if (M(14 + i) < 0.6) sbBlock(b, s, a, a + 0.85, R.n0 + 3 + i, R.n0 + 3.7 + i, top, top + 2, shade(wall, 0.85)); } sbRoofTop(b, s, T.R, T.y, rnd, { units: 1 }); }
  else if (head === 3) { const h = 2.7, T = avMansard(B, s, R, y, h, 1.1, slate, 0.16), n = L < 6.6 ? 2 : 3; for (let i = 0; i < n; i++) avDormer(F, L * (i + 0.5) / n, 1.2, y + 0.4, 1.55, 1.1, -0.08, trim, shade(slate, 0.8), Mi(16, 3), cell + i); sbRoofTop(b, s, T, y + h, rnd, { units: 1 }); }
  else if (head === 4) {   // a gable to the street
    const h = Math.min(4, L * 0.62); sbVault(B, s, R, top, h, slate, wall, false); sbPic(F, L / 2 - 0.5, L / 2 + 0.5, 0.03, top + 0.5, top + 0.5 + Math.min(1.7, h * 0.45), SB_SASH, trim, cell);
    for (const k of [-1, 1]) { const e = k < 0 ? 0.02 : L - 0.02; sbSlope(F, [e, 0.12, top + 0.05], [L / 2, 0.12, top + h + 0.1], [L / 2, 0.12, top + h - 0.24], [e, 0.12, top - 0.2], [0, 1, 0], trim); sbSlope(F, [e, 0.12, top + 0.05], [L / 2, 0.12, top + h + 0.1], [L / 2, -0.1, top + h + 0.1], [e, -0.1, top + 0.05], [k * 0.3, 0, 1], shade(slate, 0.9)); }
  } else {   // a pitched roof along the street, between chimneyed end walls
    const D = Math.min(b.d, 9), h = 2.6 + M(17) * 0.6, P = (t: number, o: number, u: number): SbP3 => [t, o, y + u];
    for (const [o, k] of [[0.2, 1], [-D, -1]]) sbSlope(F, P(0.005, o, 0), P(L - 0.005, o, 0), P(L - 0.005, -D / 2, h), P(0.005, -D / 2, h), [0, k, 1], slate);
    for (const [t, k] of [[0.01, -1], [L - 0.01, 1]]) { sbTri(F, P(t, 0.2, 0), P(t, -D, 0), P(t, -D / 2, h), [k, 0, 0], shade(wall, 0.9)); sbWall(F, t, 0, t, -D, k, 0, top - 0.1, y, wall); }
    if (b.d - D > 0.3) avRoof(b, s, { ...R, n0: R.n0 + D }, top, 0.2, wall); sbWall(F, 0, -D, L, -D, 0, -1, top, y, wall);
    const n = L > 6.8 ? 2 : 1 + Mi(18, 2); for (let i = 0; i < n; i++) avDormer(F, L * (i + 0.5) / n, 1.15, y + 0.42, 1.25, 2.4, -0.45, trim, shade(slate, 0.85), 1, cell + i);
    const a = M(19) < 0.5 ? R.a0 + 0.05 : R.a1 - 1; sbBlock(b, s, a, a + 0.95, R.n0 + D / 2 - 0.5, R.n0 + D / 2 + 0.5, y + h - 1.1, y + h + 1.1, shade(wall, 0.8));
  }
};

// ---- automats and banking halls ----------------------------------------------------------------------------
// A pavilion for quick meals or quick money: one tall room behind a great window, sometimes with offices over it. The model
// picks a single round arch, three of them, a stepped portal, a bowed and banded front, or a temple of piers.
const avAutomat: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), W = R.a1 - R.a0, hall = b.floors < 2 ? 6 : 8 + M(1), over = Math.max(0, b.floors - 2), fh = 3.4, yh = SB_G + hall, top = yh + over * fh, rec = 0.5, trim = b.trim, cell = Math.floor(rnd() * 40), late = b.year > 1924;
  const kind = (["arch", "three", "portal", "banded", "piers"] as const)[late ? [0, 1, 2, 3, 2, 3][Mi(2, 6)] : [0, 1, 4, 0, 4, 1][Mi(2, 6)]], gold = M(3) < 0.5 ? AV_BRASS : shade(trim, 0.85), frame = [0x2c3133, 0x6a5436, 0x2f4a44][Mi(4, 3)], pale = lerpColor(b.wall, trim, 0.35);
  sbGround(b, s, R, SB_G, yh, b.wall, fr, rec + 0.06); if (over) sbBody(b, s, R, yh, top, b.wall, fr, 0.08, FACADE.PUNCHED, over);
  // The room behind the glass: panes in a metal frame, a band of light at the height of the door's head, and the shop below it.
  const fill = (F: SbFace, o: AvHole, i: number, door: boolean) => {
    const n = sbRound((o.t1 - o.t0) / 1.9, 1, 9), p = (o.t1 - o.t0) / n, yt = SB_G + 3.3; sbTiled(F, o.t0, o.t1, -rec, yt, (o.y1 - yt) / 2, 2, sbVar(FACADE.CURTAIN, 3), 0xffffff, Math.max(1, n >> 1), cell + i);
    if (o.y0 < yt) for (let j = 0, m = Math.max(1, n >> 1), w = (o.t1 - o.t0) / m; j < m; j++) avPane(b, F, o.t0 + w * j, o.t0 + w * (j + 1), -rec, SB_G + 0.05, yt, sbShopGlass(b.shop + j), cell + j);
    for (let j = 1; j < n; j++) avBar(F, o.t0 + p * j - 0.05, o.t0 + p * j + 0.05, yt, o.y1 - 0.05, -rec + 0.14, frame, -rec, "fe"); avBar(F, o.t0, o.t1, yt, yt + 0.42, -rec + 0.24, gold, -rec, "ftu"); if (o.y1 - yt > 3) avBar(F, o.t0, o.t1, (yt + o.y1) / 2, (yt + o.y1) / 2 + 0.12, -rec + 0.14, frame, -rec, "ft");
    if (door) avDoorIn(b, F, o.t0, o.t1, SB_G + 3.35, rec, lerpColor(frame, b.wall, 0.15));
  };
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, E = entryOf(b), k0 = (E ? E.keep[0] : b.door - 1.05) - F.a - 0.12, k1 = (E ? E.keep[1] : b.door + 1.05) - F.a + 0.12, D = b.door - F.a; let h: AvHole[] = [];
    if (kind === "three" || q) {
      const e = avEdges(b, F, q ? 4.4 : L / (L > 12 ? 3 : 2), 0, 1, q ? 5 : 3), pw = 0.55; for (let i = 0; i + 1 < e.length; i++) { const t0 = e[i] + (i ? pw / 2 : pw), t1 = e[i + 1] - (i + 2 < e.length ? pw / 2 : pw); h.push({ t0, t1, y0: SB_G, y1: yh - 0.9, rise: kind === "portal" || kind === "piers" || kind === "banded" ? 0 : Math.min((t1 - t0) / 2, hall - 4.6) }); }
    } else if (kind === "piers") { const e = avEdges(b, F, 3 + M(5), 0, 3, 7); for (let i = 0; i + 1 < e.length; i++) h.push({ t0: e[i] + (i ? 0.38 : 0.7), t1: e[i + 1] - (i + 2 < e.length ? 0.38 : 0.7), y0: SB_G, y1: yh - 1.3, rise: 0 }); }
    else { const aw = L * (kind === "banded" ? 0.84 : 0.6 + M(5) * 0.18); let t0 = (L - aw) / 2, t1 = t0 + aw; if (k0 < t0 && D > t0 - 0.6) t0 = Math.max(0.35, k0); if (k1 > t1 && D < t1 + 0.6) t1 = Math.min(L - 0.35, k1); h = [{ t0, t1, y0: SB_G, y1: yh - (kind === "banded" ? 1.5 : 0.8), rise: kind === "arch" ? Math.min((t1 - t0) / 2, hall - 4.5) : kind === "portal" ? 1.1 : 0 }]; }
    const inHole = (o: AvHole) => !q && D > o.t0 && D < o.t1;
    // (Door in the wall beside the window: the wall is cut for it, and its opening is not one of the holes.)
    if (!q && !h.some(inHole)) { const o = h[0]; if (D < o.t0) { h = [{ ...o, t0: Math.max(k1 + 0.2, o.t0) }]; avHoles(F, k1, L, SB_G, yh, h, b.wall, b.mat, rec, 0, pale, 8); avSkin(F, 0, k1, SB_G + 3.35, yh, 0, b.wall, b.mat); avDoorWall(b, F, 0, k1, SB_G + 3.35, rec, b.wall, "plain"); } else { h = [{ ...o, t1: Math.min(k0 - 0.2, o.t1) }]; avHoles(F, 0, k0, SB_G, yh, h, b.wall, b.mat, rec, 0, pale, 8); avSkin(F, k0, L, SB_G + 3.35, yh, 0, b.wall, b.mat); avDoorWall(b, F, k0, L, SB_G + 3.35, rec, b.wall, "plain"); } }
    else avHoles(F, 0, L, SB_G, yh, h, b.wall, b.mat, rec, 0, pale, h.length > 1 ? 6 : 10);
    h.forEach((o, i) => fill(F, o, i, inHole(o))); avEnds(F, SB_G, yh, rec, b.wall); if (over) avEnds(F, yh, top, 0.02, b.wall); else avLid(F, top, rec, b.wall); if (kind !== "piers") { avBar(F, 0, h[0].t0, SB_G, SB_G + 0.6, 0.04, shade(b.wall, 0.7), 0, "ft"); if (q) avBar(F, h[h.length - 1].t1, L, SB_G, SB_G + 0.6, 0.04, shade(b.wall, 0.7), 0, "ft"); }
    for (const o of h) if (o.rise > 1.2) { const m = (o.t0 + o.t1) / 2, r = (o.t1 - o.t0) / 2; avRing(F, m, o.y1 - o.rise, r, o.rise, 0.42, 0.06, pale, h.length > 1 ? 6 : 10); if (h.length === 1) { avRing(F, m, o.y1 - o.rise, r + 0.42, o.rise + 0.42, 0.14, 0.09, gold, 10); for (const a of [0.2, 0.4, 0.6, 0.8]) { const c = -Math.cos(a * Math.PI), v = Math.sin(a * Math.PI), ys = o.y1 - o.rise; sbSlope(F, [m + c * r * 0.3 - v * 0.05, -rec + 0.16, ys + v * o.rise * 0.3 - c * 0.05], [m + c * r * 0.3 + v * 0.05, -rec + 0.16, ys + v * o.rise * 0.3 + c * 0.05], [m + c * r + v * 0.05, -rec + 0.16, ys + v * o.rise + c * 0.05], [m + c * r - v * 0.05, -rec + 0.16, ys + v * o.rise - c * 0.05], [0, 1, 0], frame); } } }
    if (kind === "portal" && !q) { const o = h[0]; for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const e = k < 0 ? o.t0 - 0.12 - i * 0.42 : o.t1 + 0.12 + i * 0.42; if (e > 0.5 && e < L - 0.5) avBar(F, e - 0.13, e + 0.13, SB_G, o.y1 + 0.5 - i * 1.3, 0.2 - i * 0.05, i % 2 ? gold : pale, 0, "fet"); } }
    if (kind === "banded") for (let i = 0; i < 4; i++) avBar(F, 0, L, yh - 1.25 + i * 0.32, yh - 1.13 + i * 0.32, 0.12, i % 2 ? gold : trim, 0, "ftu");
    if (kind === "piers") { for (let i = 0; i <= h.length; i++) { const a = i ? h[i - 1].t1 : 0.02, z = i < h.length ? h[i].t0 : L - 0.02; if (!q && z > k0 && a < k1) continue; avBar(F, a + 0.06, z - 0.06, SB_G, yh - 1.2, 0.26, trim, 0, "fe"); avBar(F, a, z, yh - 1.5, yh - 1.2, 0.34, trim, 0, "feu"); } avBar(F, 0, L, yh - 1.2, yh - 0.35, 0.3, trim); }
    // Offices over it, and the head. (A banded front's upright sign stands between the offices' windows.)
    const sign = kind === "banded" && !q ? Math.max(1, Math.min(L - 1, D < L / 2 ? L * 0.8 : L * 0.2)) : -1;
    if (over) { avSkin(F, 0, L, yh, top, 0, b.wall, b.mat); avBar(F, 0, L, yh - 0.12, yh + 0.2, 0.22, trim, 0, "ftu"); if (kind === "banded") for (const [a, z] of sign < 0 ? [[0.5, L - 0.5]] : [[0.5, sign - 0.75], [sign + 0.75, L - 0.5]]) { if (z - a > 1) for (let f = 0; f < over; f++) sbQ(F, a, z, 0.02, yh + fh * f + 0.9, yh + fh * f + 2.5, 0xffffff, sbVar(FACADE.OFFICE, 3), cell, sbRound((z - a) / 3, 1), 26 / 128, 90 / 128); } else sbColumns(b, F, 0, L, sbRound(L / (2.6 + M(6)), 2), 0.02, yh + 0.1, fh, over, SB_SMOOTH_WIN[Mi(7, 5)], b.wall, rnd); }
    const hd = kind === "piers" ? (M(8) < 0.6 ? 0 : 1) : kind === "banded" ? 2 : kind === "portal" ? 3 : [1, 3, 4][Mi(8, 3)];
    if (hd === 0) { avCrown(F, top + 0.35, 0.6, 0.6, trim); if (q) avBalustrade(F, 0, L, top + 0.35, trim); else avPediment(F, 0.14, L - 0.14, top + 0.35, Math.min(2.8, L * 0.17), 0.28, trim, b.wall); }
    else if (hd === 1) { avCrown(F, top + 0.45, 0.8, 0.5, trim); avBalustrade(F, 0, L, top + 0.45, trim, 0, 0.9); }
    else if (hd === 2) { avBar(F, 0, L, top, top + 0.7, 0.03, b.wall, -0.3); avBar(F, 0, L, top + 0.7, top + 0.95, 0.35, trim, -0.3); avBack(F, top, top + 0.95, shade(b.wall, 0.8), -0.3); if (!q) { for (const e of [-0.45, 0, 0.45]) avBar(F, sign + e - 0.11, sign + e + 0.11, yh - 1.5, top + 2.4 - Math.abs(e) * 1.6, 0.5 - Math.abs(e) * 0.4, e ? trim : gold, -0.2, "fetk"); } }
    else if (hd === 3) { avShape(F, avSteps(0.02, L - 0.02, top + 0.5, 1.9, 3), top, b.wall, trim); if (!q) for (const e of [-0.9, 0, 0.9]) avBar(F, L / 2 + e - 0.16, L / 2 + e + 0.16, top - 0.4, top + (e ? 1.7 : 2.2), 0.14, gold, 0, "fet"); }
    else { avBar(F, 0, L, top + 0.1, top + 0.4, 0.4, trim); avShape(F, [[0.02, top + 0.7], ...avCurve(L * 0.12, L * 0.88, top + 0.7, 1.6, 8), [L - 0.02, top + 0.7]], top, b.wall, trim); if (!q) avDisc(F, L / 2, top + 1.25, 0.6, 0.03, gold); }
  }
  avRoof(b, s, sbBehind(b, R, over ? 0.1 : rec + 0.06), top, 0.4, b.wall);
  if (kind !== "piers" && !over && W > 9 && M(9) < 0.6) { const c = Math.min(2.6, W * 0.2), m = (R.a0 + R.a1) / 2, L: SbRect = { a0: m - c, a1: m + c, n0: R.n0 + 4, n1: R.n0 + Math.min(b.d - 2, 9) }; sbBlock(b, s, L.a0, L.a1, L.n0, L.n1, top, top + 1.1, pale); sbHip(b, s, L, top + 1.1, 1.3, 0x7f979c, 0.4); } else sbRoofTop(b, s, R, top, rnd, { house: b.floors > 1, units: 2 });
};

// ---- restaurant row --------------------------------------------------------------------------------------------
// An old town house made a restaurant: a shopfront under an awning, a broad window or a bay on the parlour floor, flower boxes
// and rooms over it. The model picks the parlour's window, the windows above, the colour of the ground floor and the roof.
const avEatery: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), y1 = SB_G + 3.95, fh = 3.05 + M(1) * 0.3, head = Mi(2, 5), up = b.floors - 1 - (head === 3 && b.floors > 3 ? 1 : 0), top = y1 + up * fh, trim = b.trim, cell = Math.floor(rnd() * 40), par = Mi(3, 5), win = SB_BRICK_WIN[Mi(4, 3)], cloth = M(5) < 0.7 ? b.accent : lerpColor(b.accent, 0x2c3e36, 0.8);
  sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.36, FACADE.BRICK); sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.BRICK, up);
  const plants = (F: SbFace, t0: number, t1: number, y: number, o = 0.3) => { avBar(F, t0, t1, y, y + 0.22, o, 0x4a3a2c, 0.01, "fetu"); avBar(F, t0 + 0.03, t1 - 0.03, y + 0.22, y + 0.44, o - 0.04, 0x4d7a3c, 0.03, "fet"); const m = F.s.mark(), n = sbRound((t1 - t0) / 0.4, 2, 9); for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; sbQ(F, t - 0.09, t + 0.09, o - 0.025, y + 0.27, y + 0.43, i % 2 ? 0xd8405a : 0xf0c8d0); } F.s.fineFrom(m); };
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, front = M(6) < 0.4 ? shade(b.accent, 0.75) : M(6) < 0.7 ? trim : 0x2c2a2a;
    avBase(b, F, { y1, head: 3.05, pitch: 3, pier: 0.22, rec: 0.3, c: front, entry: "plain", fill: () => (M(7) < 0.6 ? "oldshop" : "shop") }); avBar(F, 0, L, y1 - 0.2, y1 + 0.1, 0.22, trim, 0, "ftu");
    if (M(8) < 0.8 || b.done.includes("awning")) { avAwning(F, 0.02, L - 0.02, SB_LOW, cloth, { out: 1.15, h: 0.95, stripe: M(9) < 0.4 ? 0xf0e8d6 : undefined, round: M(9) > 0.75 }); }
    avSkin(F, 0, L, y1, top, 0, b.wall, b.mat); avEnds(F, SB_G, top, 0.3, b.wall); const yp = y1 + fh, n = q ? sbRound(L / 2.8, 2) : L < 6.6 ? 2 : 3; let f0 = 0;
    if (!q) {   // the parlour floor
      f0 = 1; const a = y1 + 0.98, z = yp - 0.42;
      if (par === 0) { const w = Math.min(4.2, L * 0.62), t = L / 2; avHoles({ ...F }, t - w / 2 - 0.25, t + w / 2 + 0.25, a - 0.2, yp + 0.2, [{ t0: t - w / 2, t1: t + w / 2, y0: a, y1: z + 0.2, rise: 0.75 }], trim, "stucco", 0.1, 0.12); sbPic(F, t - w / 2, t + w / 2, 0.025, a, z + 0.2, SB_THREE, 0xffffff, cell); plants(F, t - w / 2, t + w / 2, a - 0.42, 0.42); }
      else if (par === 1) { avBay(F, L / 2, Math.min(4.4, L * 0.66), y1 + 0.95, fh * Math.max(1, Math.min(up, 1 + Mi(10, 3))) - 0.95, 1, trim, shade(trim, 0.9), [sbVar(FACADE.OFFICE, 2), 4, 124, 3], cell); f0 = Math.max(1, Math.min(up, 1 + Mi(10, 3))); }
      else if (par === 2) for (const t of [L * 0.27, L * 0.73]) { const w = L * 0.36; avBar(F, t - w / 2, t + w / 2, a - 0.2, z + 0.25, 0.5, front, 0, "fetu"); sbPic(F, t - w / 2 + 0.12, t + w / 2 - 0.12, 0.515, a, z + 0.08, SB_TWO, 0xffffff, cell + (t > L / 2 ? 1 : 0)); }
      else if (par === 3) { sbQ(F, 0.35, L - 0.35, 0.02, a - 0.35, z + 0.3, front); for (let i = 0; i < n; i++) { const p = (L - 0.9) / n; sbPic(F, 0.45 + p * (i + 0.05), 0.45 + p * (i + 0.95), 0.035, a - 0.2, z + 0.15, SB_FOUR, 0xffffff, cell + i); } plants(F, 0.4, L - 0.4, y1 + 0.16); }
      else for (let i = 0; i < n; i++) { const t = L * (i + 0.5) / n, w = Math.min(1.3, L / n * 0.62); avHoles(F, t - w / 2 - 0.16, t + w / 2 + 0.16, a - 0.1, yp + 0.12, [{ t0: t - w / 2, t1: t + w / 2, y0: a, y1: z + 0.25, rise: w / 2 }], trim, "stucco", 0.06, 0.08); sbPic(F, t - w / 2, t + w / 2, 0.025, a, z + 0.25, SB_FOUR, 0xffffff, cell + i); plants(F, t - w / 2, t + w / 2, a - 0.4); }
    }
    if (up > f0) { sbColumns(b, F, 0, L, n, 0.02, y1 + fh * f0, fh, up - f0, win, b.wall, rnd); if (M(11) < 0.5) for (let i = 0; i < n; i++) if (rnd() < 0.7) plants(F, L * (i + 0.5) / n - 0.55, L * (i + 0.5) / n + 0.55, y1 + fh * f0 + 0.32); if (M(12) < 0.5) avBar(F, 0, L, y1 + fh * f0 - 0.08, y1 + fh * f0 + 0.12, 0.12, trim, 0, "ftu"); }
    if (M(13) < 0.3 && !q && up - f0 > 1 && head !== 3) sbEscape(F, L * 0.5, y1 + fh * f0, fh, up - f0);
    if (head === 0) { avCrown(F, top + 0.6, 1, 0.75, trim); sbBrackets(F, top + 0.1, 0.55, 0.5, sbRound(L / 1.4, 3, 7), trim); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.3, b.wall); }
    else if (head === 1) avShape(F, avSteps(0.02, L - 0.02, top + 0.5, 1.2 + M(16) * 1.2, 2 + Mi(17, 3)), top, b.wall, trim);
    else if (head === 2) sbSkirt(F, F.c0 ? 0 : 0.03, F.c1 ? L : L - 0.03, top + 0.05, 1.3, 0.65, M(14) < 0.5 ? SB_TILE : AV_COPPER);
    else if (head === 3) avCrown(F, top + 0.25, 0.6, 0.5, trim);
    else { avSkin(F, 0.015, L - 0.015, top, top + 0.9, 0, b.wall, b.mat); avBack(F, top, top + 1, shade(b.wall, 0.8), -0.3); avEnds(F, top, top + 0.8, 0.23, b.wall); for (let i = 0, k = sbRound(L / 1.3, 4, 7); i < k; i++) sbQ(F, L * (i + 0.2) / k, L * (i + 0.8) / k, 0.02, top + 0.15, top + 0.6, shade(b.wall, 0.72)); avBar(F, 0, L, top + 0.8, top + 1, 0.14, trim, -0.3); }
  }
  if (head === 3) { const h = 2.7, T = avMansard(b, s, R, top + 0.25, h, 1.1, shade(b.roof, 0.8), 0.25), F = sbFace(b, s, R, 0), n = F.L < 6.8 ? 2 : 3; for (let i = 0; i < n; i++) avDormer(F, F.L * (i + 0.5) / n, 1.25, top + 0.6, 1.6, 1.1, -0.08, trim, shade(b.roof, 0.7), Mi(15, 3), cell + i); sbRoofTop(b, s, T, top + 0.25 + h, rnd, { units: 1 }); }
  else { avRoof(b, s, R, top, 0.4, b.wall); const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { units: 2 }); }
};

// ---- department stores -------------------------------------------------------------------------------------------
// A great store: show windows between piers that run the height of the front, and a crown floor under a deep cornice.
// The model picks arches, a colonnade, broad banded windows or an iron grid, and what stands on the roof: a clock, a corner
// dome, flags or a pavilion.
const avDepartmentstore: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), W = R.a1 - R.a0, fr = sbFronts(b), gh = 5.4, fh = 3.9 + M(1) * 0.3, y1 = SB_G + gh, trim = b.trim, rec = 0.45, cell = Math.floor(rnd() * 40), kind = Mi(2, 4), feat = Mi(3, 4), attic = b.floors > 6 ? 2 : 1, up = b.floors - 1 - attic, y2 = y1 + up * fh, top = y2 + attic * fh, base = M(4) < 0.5 ? shade(b.wall, 0.86) : lerpColor(trim, b.wall, 0.3), metal = [0x3d4a45, 0x4a4038, lerpColor(b.accent, 0x3a3a3a, 0.5)][Mi(5, 3)], pitch = [5.2, 4.6, 6.4, 4.2][kind];
  sbGround(b, s, R, SB_G, y1, base, fr, rec + 0.06); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, FACADE.PUNCHED, up + attic);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, E = avEdges(b, F, pitch + M(6), kind === 1 ? 1 : 0, 3, 8), n = E.length - 1, di = avDoorBay(b, F, E), pw = kind === 3 ? 0.55 : 1, yh = SB_G + 3.5, t0 = (i: number) => (i ? E[i] + pw / 2 : pw), t1 = (i: number) => (i < n - 1 ? E[i + 1] - pw / 2 : L - pw);
    avEnds(F, SB_G, top, rec, b.wall); avLid(F, top, rec, b.wall); const hs = Array.from({ length: n }, (_, i): AvHole => ({ t0: t0(i), t1: t1(i), y0: SB_G, y1: y1 - 0.75, rise: 0 })); avHoles(F, 0, L, SB_G, y1, hs, base, "stone", rec);
    hs.forEach((o, i) => {
      if (i === di) { avPane(b, F, o.t0, o.t1, -rec, SB_G, SB_G + 3.5, SB_GLASS, cell); sbPic(F, o.t0, o.t1, -rec, SB_G + 3.5, o.y1, SB_THREE, 0xffffff, cell); avDoorIn(b, F, o.t0, o.t1, SB_G + 3.45, rec, metal); }
      else { sbQ(F, o.t0, o.t1, -rec, SB_G, SB_G + 0.45, shade(base, 0.6)); sbPic(F, o.t0, o.t1, -rec, SB_G + 0.45, yh, sbShopGlass(b.shop + i), 0xffffff, cell + i); sbPic(F, o.t0, o.t1, -rec, yh + 0.3, o.y1, SB_THREE, 0xffffff, cell + i, 1); avBar(F, o.t0, o.t1, yh, yh + 0.3, -rec + 0.2, metal, -rec, "ftu"); if (M(7) < 0.5 || b.done.includes("awning")) avAwning(F, o.t0, o.t1, SB_LOW, b.accent, { h: 0.75, out: 0.9 }); }
    });
    if (di >= 0) avCanopy(F, b.door - F.a, Math.min(2.6, (hs[di].t1 - hs[di].t0) / 2), metal);
    avBar(F, 0, L, y1 - 0.4, y1 + 0.12, 0.34, trim);
    // The great order.
    const strips = (deep: number, y: number, k: number, tile: number, x0 = 4, x1 = 124) => { for (let i = 0; i < n; i++) sbStrip(F, t0(i), t1(i), -deep, y, fh, k, tile, x0, x1, metal, cell + i); };
    if (kind === 0) {
      strips(rec, y1, up, sbVar(FACADE.OFFICE, 2)); const h = Array.from({ length: n }, (_, i): AvHole => ({ t0: t0(i), t1: t1(i), y0: y1 + 0.12, y1: y2 - 0.35, rise: Math.min((t1(i) - t0(i)) / 2, 2.3) })); avHoles(F, 0, L, y1 + 0.12, y2, h, b.wall, b.mat, rec);
      for (const o of h) { avRing(F, (o.t0 + o.t1) / 2, o.y1 - o.rise, (o.t1 - o.t0) / 2, o.rise, 0.34, 0.07, trim); const m = (o.t0 + o.t1) / 2; avBar(F, m - 0.22, m + 0.22, o.y1 - 0.15, o.y1 + 0.5, 0.2, trim, 0, "fe"); avBar(F, m - 0.09, m + 0.09, y1 + 0.1, o.y1 - 0.1, -rec + 0.18, metal, -rec, "fe"); }
    } else if (kind === 1) {
      strips(rec, y1, up, sbVar(FACADE.OFFICE, 3)); avBar(F, 0, L, y2 - 0.9, y2, 0.1, b.wall, -rec, "fu");
      for (let i = 0; i <= n; i++) { const a = i ? (i === n ? L - pw : E[i] - pw / 2) : 0.015, z = i === n ? L - 0.015 : i ? E[i] + pw / 2 : pw; if (i === 0 || i === n) avBar(F, a, z, y1 + 0.12, y2 - 0.1, 0.14, b.wall, -rec, "fe"); else { avBar(F, a, z, y1 + 0.1, y2, -0.2, shade(b.wall, 0.9), -rec, "fe"); const [x, zz] = sbPt(F, E[i], 0.02); s.tubeSeg(x, (y1 + y2) / 2, zz, pw * 0.42, y2 - y1 - 0.3, trim, 8); avBar(F, a - 0.05, z + 0.05, y2 - 1.25, y2 - 0.85, 0.5, trim, 0, "feu"); avBar(F, a, z, y1 + 0.1, y1 + 0.6, 0.45, trim, -0.2, "fet"); } }
    } else if (kind === 2) {
      strips(0.25, y1, up, FACADE.OFFICE); for (let f = 0; f < up; f++) avBar(F, 0, L, y1 + fh * f - (f ? 0.5 : 0), y1 + fh * f + 0.5, 0, b.wall, -rec, "ftu"); avBar(F, 0, L, y2 - 0.5, y2, 0, b.wall, -rec, "fu");
      // (Every other bay stands out as a shallow glazed box.)
      if (M(11) < 0.6) for (let i = n % 2 ? 1 : 0; i < n; i += 2) { const a = t0(i) + 0.15, z = t1(i) - 0.15, o = 0.62; avBar(F, a, z, y1 + 0.12, y2 - 0.3, o, metal, 0, "etu"); sbStrip(F, a, z, o, y1 + 0.12, (y2 - y1 - 0.42) / up, up, sbVar(FACADE.OFFICE, 2), 4, 124, metal, cell + i); for (const t of [a, z - 0.16]) sbQ(F, t, t + 0.16, o + 0.014, y1 + 0.12, y2 - 0.3, trim); }
      for (let i = 0; i <= n; i++) avBar(F, i ? (i === n ? L - pw : E[i] - 0.32) : 0.015, i === n ? L - 0.015 : i ? E[i] + 0.32 : pw, y1 + 0.12, y2 - 0.1, 0.08, shade(b.wall, 1.05), -rec, "fe");
    } else {
      strips(rec, y1, up, sbVar(FACADE.OFFICE, 2)); for (let i = 0; i < n; i++) for (let f = 1; f < up; f++) avBar(F, t0(i), t1(i), y1 + fh * f - 0.45, y1 + fh * f + 0.3, -rec + 0.2, f % 2 ? metal : shade(metal, 1.25), -rec, "ft");
      for (let i = 0; i <= n; i++) { const a = i ? (i === n ? L - pw : E[i] - pw / 2) : 0.015, z = i === n ? L - 0.015 : i ? E[i] + pw / 2 : pw; avBar(F, a, z, y1 + 0.12, y2 - 0.1, i % 2 ? 0.02 : 0.2, i % 2 ? b.wall : shade(b.wall, 1.05), -rec, "fe"); } avBar(F, 0, L, y2 - 0.6, y2, 0.06, b.wall, -rec, "fu");
    }
    // The attic and the cornice.
    avSkin(F, 0, L, y2, top, 0, b.wall, b.mat); avBar(F, 0, L, y2 - 0.1, y2 + 0.35, 0.42, trim);
    for (let i = 0; i < n; i++) { const k = kind === 2 ? 3 : 2, w = (t1(i) - t0(i)) / k; for (let j = 0; j < k; j++) sbStrip(F, t0(i) + w * (j + 0.14), t0(i) + w * (j + 0.86), 0.02, y2 + 0.25, fh - 0.12, attic, kind === 0 ? sbVar(FACADE.VICT_GRAND, 3) : FACADE.PUNCHED, 34, 94, b.wall, cell + i * 3 + j); }
    const ch = 1.2 + M(8) * 0.5; sbQ(F, 0.02, L - 0.02, 0, top, top + 0.5, b.wall); avCrown(F, top + 0.6, ch, 0.86, trim); sbBrackets(F, top + 0.6 - ch * 0.42, 0.65, 0.6, sbRound(L / 2, 6, 14), shade(trim, 0.92)); if (M(9) < 0.6 || kind === 0) avBalustrade(F, 0, L, top + 0.6, trim, 0, 1.1);
    if (feat === 0 && !q) {   // a clock in an aedicule over the door's bay
      const m = di >= 0 ? Math.max(3, Math.min(L - 3, (E[di] + E[di + 1]) / 2)) : L / 2; avBar(F, m - 2.2, m + 2.2, top + 0.6, top + 4, 0.1, b.wall, -1); sbWall(F, m - 2.2, -1, m + 2.2, -1, 0, -1, top + 0.6, top + 4, b.wall); for (const k of [-1, 1]) avBar(F, m + k * 1.95 - 0.25, m + k * 1.95 + 0.25, top + 0.6, top + 4, 0.3, trim, 0.1, "fe"); avPediment(F, m - 2.4, m + 2.4, top + 4, 1.4, 0.2, trim, b.wall);
      avDisc(F, m, top + 2.4, 1.32, 0.12, metal, 1, 12); avDisc(F, m, top + 2.4, 1.1, 0.14, 0xf4efdc, 1, 12); sbQ(F, m - 0.05, m + 0.05, 0.16, top + 2.4, top + 3.3, SB_DARK); sbSlope(F, [m, 0.16, top + 2.46], [m, 0.16, top + 2.34], [m + 0.65, 0.16, top + 2.12], [m + 0.65, 0.16, top + 2.22], [0, 1, 0], SB_DARK);
    }
    if (feat === 2 && !q) avFlags(F, [0.15, 0.38, 0.62, 0.85].map((k) => k * L), top + 0.6, 5, b.accent, trim);
  }
  avRoof(b, s, sbBehind(b, R, 0.05), top, 0.4, b.wall);
  if (feat === 1) {   // a domed turret at the corner, or at one end
    const end = b.flank[0] === "street" ? 0 : b.flank[1] === "street" ? 1 : Mi(10, 2), r = 2.7, [x, z] = sbPt(sbFace(b, s, R, 0), end ? W - r - 0.15 : r + 0.15, -r - 0.15);
    s.tubeSeg(x, top + 2.65, z, r, 4.5, b.wall, 8, 0, 0, Math.PI / 8); s.cyl(x, top + 5, z, r + 0.35, 0.4, trim, 8, 0, 0, Math.PI / 8); s.lathe("avdome", [[1, 0], [0.95, 0.3], [0.76, 0.62], [0.42, 0.9], [0, 1]], x, top + 5.2, z, r, 3, AV_COPPER, 8, Math.PI / 8); s.tubeSeg(x, top + 9.1, z, 0.28, 1.8, trim, 5); s.cone(x, top + 10.5, z, 0.4, 1, AV_COPPER, 5);
    const F = sbFace(b, s, R, 0), f = end ? W - r - 0.15 : r + 0.15; sbQ(F, f - 0.6, f + 0.6, r * (Math.cos(Math.PI / 8) - 1) - 0.13, top + 2.2, top + 4.4, SB_DARK);   // (on the turret's flat face, over the balustrade)
  }
  if (feat === 3) { const T: SbRect = { a0: R.a0 + W * 0.2, a1: R.a1 - W * 0.2, n0: R.n0 + 3, n1: R.n1 - 1.5 }, F = sbFace(b, s, T, 0), h = 3.6; sbBody(b, s, T, top, top + h, b.wall, [0]); avSkin(F, 0, F.L, top, top + h, 0, b.wall, b.mat); avEnds({ ...F, c0: false, c1: false }, top, top + h, 0, b.wall); const n = sbRound(F.L / 2.8, 3); for (let i = 0; i < n; i++) sbPic(F, F.L * (i + 0.2) / n, F.L * (i + 0.8) / n, 0.02, top + 0.5, top + h - 0.5, SB_ARCHED, trim, cell + i); avBar(F, 0, F.L, top + h - 0.1, top + h + 0.3, 0.3, trim); avMansard({ ...b, flank: ["gap", "gap"], a0: T.a0, a1: T.a1 }, s, T, top + h + 0.3, 2.2, 1.4, AV_COPPER, 0.3); }
  else sbRoofTop(b, s, { ...R, n0: R.n0 + 5 }, top, rnd, { house: true, units: 2, tank: true });
};

// ---- new stores ---------------------------------------------------------------------------------------------------------
// A flagship shop of our time, calm and mostly glass. The model picks a framed portal, boxes shifted over each other, a stone block
// with one tall cut, a veil of fins, a screen over the entrance, or a floating metal volume.
const avRetailbox: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), fr = sbFronts(b), W = R.a1 - R.a0, dbl = b.floors > 2, gh = dbl ? 7.8 : 4.6, up = b.floors - (dbl ? 2 : 1), fh = 4, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.8, cell = Math.floor(rnd() * 40), stone = b.mat === "glass" ? lerpColor(b.trim, 0xd8d6d0, 0.6) : b.wall, dark = [0x2c3034, 0x6d5a44, 0x9a9d9c][Mi(6, 3)];
  const kind = (["frame", "boxes", "cut", "fins", "float", "frame", "boxes", "cut", "fins", "float", b.year > 1996 && b.floors > 2 && W < 24 ? "screen" : "frame"] as const)[Mi(1, 11)], pane = [sbVar(FACADE.CURTAIN, 0), sbVar(FACADE.CURTAIN, 3), sbVar(FACADE.CURTAIN, 1)][Mi(2, 3)];
  sbGround(b, s, R, SB_G, y1, shade(stone, 0.85), fr, rec + 0.06); sbBody(b, s, R, y1, top, stone, fr, rec + 0.06);
  // Glass from t0 to t1 with slim fins, and the entrance as a box of its own in the pavement's line.
  const glaze = (F: SbFace, t0: number, t1: number, y0: number, yt: number, o: number, tile = pane) => { const n = sbRound((t1 - t0) / 3.4, 1), k = sbRound((yt - y0) / 3.8, 1); sbTiled(F, t0, t1, o, y0, (yt - y0) / k, k, tile, 0xffffff, n, cell + F.which * 7); for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; avBar(F, Math.max(t0, t - 0.05), Math.min(t1, t + 0.05), y0, yt, o + 0.16, dark, o, "fe"); } };
  const shopGlass = (F: SbFace, t0: number, t1: number, yt: number, o = -rec) => {   // the ground floor's glass, a storey or two tall
    const whole = t0 < 0.1, E = F.which ? null : entryOf(b); if (whole && F.c0) t0 = Math.min(-o, E ? E.keep[0] - F.a - 0.14 : b.door - F.a - 1.2 + (F.which ? 99 : 0)); if (whole && F.c1) t1 = Math.max(F.L + o, E ? E.keep[1] - F.a + 0.14 : F.which ? 0 : b.door - F.a + 1.2);   // (at a corner it meets the other front's)
    if (yt > SB_G + 3.6) glaze(F, t0, t1, SB_G + 3.5, yt, o); const n = sbRound((t1 - t0) / 3, 1), p = (t1 - t0) / n; for (let i = 0; i < n; i++) avPane(b, F, t0 + p * i, t0 + p * (i + 1), o, SB_G + 0.02, SB_G + 3.5, sbShopGlass(b.shop + (i >> 1)), cell + i); avBar(F, t0, t1, SB_G + 3.4, SB_G + 3.55, o + 0.18, dark, o, "ftu");
    if (!F.which) avDoorIn(b, F, t0, t1, SB_G + 3.3, -o, shade(dark, 0.9));
    // Glass that runs the whole front is in a recess, whose end walls face in.
    if (whole) for (const [turns, t, d] of [[F.c0, t0, 1], [F.c1, t1, -1]] as const) if (!turns) sbWall(F, t, o, t, 0, d, 0, SB_G, yt, shade(stone, 0.8));
  };
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, D = b.door - F.a, left = D < L / 2; avEnds(F, SB_G, top, rec, stone);
    const frame = (t0: number, t1: number, y0: number, yt: number, w: number, o: number, c: number) => { avBar(F, t0, t0 + w, y0, yt, o, c, -rec, "fe"); avBar(F, t1 - w, t1, y0, yt, o, c, -rec, "fe"); avBar(F, t0 + w, t1 - w, yt - w, yt, o, c, -rec, "ftu"); };
    if (kind === "frame" || kind === "screen") {
      const w = 0.55 + M(3) * 0.6, yt = top + 0.9; frame(0.01, L - 0.01, SB_G, yt, w, F.low > 0.2 ? 0.2 : 0, stone); sbFlat(F, 0.01, L - 0.01, -rec, 0.2, yt + 0.01, shade(stone, 1.05)); sbWall(F, 0, -rec, L, -rec, 0, -1, top, yt, shade(stone, 0.8)); shopGlass(F, w, L - w, kind === "screen" ? SB_G + 4.4 : y1);
      if (kind === "frame") { avBar(F, w, L - w, y1 - 0.3, y1 + 0.5, -rec + 0.3, M(4) < 0.4 ? b.accent : dark, -rec, "ftu"); glaze(F, w, L - w, y1 + 0.5, yt - w, -rec, M(4) < 0.5 ? pane : sbVar(FACADE.CURTAIN, 3)); }
      else { const y0 = SB_G + 4.4; sbQ(F, w, L - w, -rec, y0, yt - w, shade(stone, 0.6)); avBar(F, w, L - w, y0, y0 + 0.3, -rec + 0.5, dark, -rec, "ftu"); const sw = Math.min(L - 2 * w - 0.6, (yt - w - y0 - 0.9) * 1.68), sh = sw / 1.68, m = L / 2, y = (y0 + 0.3 + yt - w) / 2; if (sw > 3 && !q) { avBar(F, m - sw / 2 - 0.12, m + sw / 2 + 0.12, y - sh / 2 - 0.12, y + sh / 2 + 0.12, -0.3, 0x15171a, -rec, "fetu"); sbQ(F, m - sw / 2, m + sw / 2, -0.28, y - sh / 2, y + sh / 2, 0xffffff, panelTile("metro-midtown", "video", Mi(5, 4)), 0, 1, 0, 1); } else glaze(F, w, L - w, y0 + 0.3, yt - w, -rec + 0.02); }
    } else if (kind === "boxes") {
      const c = L * (left ? 0.58 : 0.42), a = lerpColor(b.accent, stone, 0.25), yb = y1 + 0.02, hi = top + 1; shopGlass(F, 0.02, L - 0.02, y1);
      for (const [t0, t1, col, o, y0, yt, k] of [[0.015, c, stone, 0.55, yb - (dbl ? 0.8 : 0), hi, 0], [c, L - 0.015, M(4) < 0.5 ? dark : a, 0.05, yb, hi - 1.3 - M(5), 1]] as const) { avBar(F, t0, t1, y0, yt, o, col, -rec - 0.06, "fetu"); const w = 0.5; if ((k === 0) === left) glaze(F, t0 + w, t1 - w, y0 + w, yt - w, o + 0.015); else for (let j = 0, n = sbRound((t1 - t0) / 1.6, 2, 7); j < n; j++) sbQ(F, t0 + (t1 - t0) * (j + 0.42) / n, t0 + (t1 - t0) * (j + 0.58) / n, o + 0.015, y0 + 0.7, yt - 0.7, shade(col, 0.7)); if (yt > top) sbWall(F, t0 < 0.02 && F.c0 ? -o : t0, -rec, t1 > L - 0.02 && F.c1 ? L + o : t1, -rec, 0, -1, top, yt, shade(col, 0.8));
        if (q === 2 && !k) sbWall(F, -o, 0.012 - rec, rec + 0.07, 0.012 - rec, 0, -1, y0, top, shade(col, 0.8));   // (the back of what stands out past the front's lower box)
        if (k && !F.c1 && yt < top) sbWall(F, L - 0.02, -rec - 0.06, L - 0.02, 0, -1, 0, yt, top, shade(stone, 0.9)); }   // (the inner side of the end wall over the lower box)
    } else if (kind === "cut") {
      const cw = Math.max(3.4, L * (0.3 + M(3) * 0.2)), c0 = q ? L * 0.1 : Math.max(0.5, Math.min(L - cw - 0.5, D - cw / 2)), hi = top + 0.8, sl = M(4) < 0.5 ? 1.6 : 0, hs: AvHole[] = [{ t0: c0, t1: c0 + cw, y0: SB_G, y1: hi - 0.9, rise: 0 }], low: [number, number][] = [[0.6, c0 - 0.7], [c0 + cw + 0.7, L - 0.6]];
      avHoles(F, 0, L, SB_G + 3.4, hi, [{ ...hs[0], y0: SB_G + 3.4 }], stone, "stone", rec); avEnds(F, top, hi, rec, stone); shopGlass(F, c0, c0 + cw, hi - 0.9); sbWall(F, c0, -rec, c0, 0, 1, 0, SB_G, SB_G + 3.4, stone); sbWall(F, c0 + cw, -rec, c0 + cw, 0, -1, 0, SB_G, SB_G + 3.4, stone);
      low.forEach(([t0, t1], i) => { const e0 = i ? c0 + cw : 0, e1 = i ? L : c0; if (t1 - t0 < 1.4) { avSkin(F, e0, e1, SB_G, SB_G + 3.4, 0, stone, "stone"); return; } avHoles(F, e0, e1, SB_G, SB_G + 3.4, [{ t0, t1, y0: SB_G + 0.5, y1: SB_G + 2.9, rise: 0 }], stone, "stone", 0.4); sbPic(F, t0, t1, -0.4, SB_G + 0.5, SB_G + 2.9, sbShopGlass(b.shop + i), 0xffffff, cell + i); if (up && t1 - t0 > 3 && M(5) < 0.7) { const y = top - 3; sbQ(F, t0 + 0.4, t1 - 0.4, 0.015, y, y + 1.5, dark); sbPic(F, t0 + 0.5, t1 - 0.5, 0.03, y + 0.1, y + 1.4, SB_FOUR, 0xffffff, cell + 9 + i); } });
      if (sl) avShape(F, left ? [[0.02, hi + 0.1], [L - 0.02, hi + sl]] : [[0.02, hi + sl], [L - 0.02, hi + 0.1]], hi, stone, dark); else avBar(F, 0, L, hi, hi + 0.12, 0.04, dark, -0.4); sbWall(F, 0, -rec, L, -rec, 0, -1, top, hi, shade(stone, 0.8)); sbFlat(F, 0.01, L - 0.01, -rec, 0, hi, shade(stone, 0.95));
    } else if (kind === "fins") {
      const hi = top + 1.2, y0 = SB_G + 4.1, n = sbRound(L / (0.9 + M(3) * 0.7), 6, 22), c = M(4) < 0.5 ? stone : lerpColor(b.accent, 0xc8b48c, 0.6); shopGlass(F, 0.02, L - 0.02, y0); avBar(F, 0, L, y0 - 0.1, y0 + 0.35, 0.45, dark, -rec - 0.06, "fetu"); glaze(F, 0.02, L - 0.02, y0 + 0.35, hi - 0.3, -0.1);
      for (let i = 0; i <= n; i++) { const t = 0.12 + (L - 0.24) * i / n, w = 0.08, lift = M(5) < 0.5 ? Math.abs(i / n - 0.5) * 3 : 0; avBar(F, t - w, t + w, y0 + 0.35 + lift, hi + (M(5) < 0.5 ? 0 : (i % 2) * 0.5), 0.45, c, -0.1, "fe"); } avBar(F, 0, L, hi - 0.3, hi, 0.1, dark, -rec); avBack(F, top, hi, shade(stone, 0.8), -rec); avEnds(F, top, hi, rec, stone);
    } else {
      const hi = top + 0.8, y0 = SB_G + (dbl ? 5 : 4.1), c = b.mat === "metal" ? b.wall : stone, m = sbRound(L / 2, 3, 12), h = (hi - y0), rows = sbRound(h / 1.7, 2, 6); shopGlass(F, 0.02, L - 0.02, y0); avBar(F, 0, L, y0, hi, 0.75, c, -rec - 0.06, "fetu"); avBack(F, top, hi, shade(c, 0.8), -rec); sbQ(F, 0.05, L - 0.05, 0.765, y0 + 0.02, y0 + 0.16, 0xf4e6c0, -6);
      for (let r = 1; r < rows; r++) sbQ(F, 0.02, L - 0.02, 0.765, y0 + h * r / rows - 0.025, y0 + h * r / rows + 0.025, shade(c, 0.7)); const a = Mi(5, m), wide = Math.max(1, Math.round(m * 0.4)); sbPic(F, Math.min(a, m - wide) * L / m + 0.2, (Math.min(a, m - wide) + wide) * L / m - 0.2, 0.775, y0 + h * 0.22, y0 + h * 0.8, SB_GLASS, 0xffffff, cell); for (let i = 1; i < m; i++) sbQ(F, L * i / m - 0.025, L * i / m + 0.025, 0.768, y0 + 0.16, hi, shade(c, 0.78));
    }
  }
  avRoof(b, s, sbBehind(b, R, rec + 0.06), top, 0.3, stone); sbRoofTop(b, s, W > 12 ? { ...R, n0: R.n0 + 4 } : R, top, rnd, { house: W > 11, units: 2, c: dark });
};

const AV_SHOP_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 1 }, { e: [ENTRY.flush, 5], w: 1 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 1 }];
export const AVENUE_TYPES: Record<string, BuildingType> = {
  playhouse: { draw: avPlayhouse, years: [1900, 1930], width: [12, 42], depth: [13, 20], floors: [2, 4], mats: ["brick", "stone", "tile"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.recess, 4, 0, 1], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 1 }], done: [] },
  signhouse: { draw: avSignhouse, years: [1895, 1935], width: [6.5, 16], depth: [13, 20], floors: [3, 6], mats: ["brick", "stone"], shop: "always", corner: "may", entries: AV_SHOP_DOORS, done: ["storey"] },
  grandhotel: { draw: avGrandhotel, years: [1902, 1931], width: [16, 42], depth: [14, 20], floors: [8, 18], mats: ["brick", "stone", "tile"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.1], w: 3 }, { e: [ENTRY.recess, 5, 1, 1.1], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }], done: ["awning"] },
  loftworks: { draw: avLoftworks, years: [1890, 1931], width: [7.5, 24], depth: [13, 20], floors: [6, 14], mats: ["brick", "stone", "tile"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2 }, { e: [ENTRY.flush, 6], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 1 }], done: ["storey", "awning"] },
  holdout: { draw: avHoldout, years: [1868, 1910], width: [5.4, 8.5], depth: [12, 20], floors: [2, 4], mats: ["brick", "wood", "stone"], shop: "always", corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.7], w: 1 }], done: ["storey", "reface", "awning", "bricked"] },
  automat: { draw: avAutomat, years: [1912, 1948], width: [8, 22], depth: [13, 20], floors: [1, 3], mats: ["tile", "stone", "metal"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }], done: [] },
  eatery: { draw: avEatery, years: [1880, 1935], width: [5.6, 9.5], depth: [12, 20], floors: [3, 5], mats: ["brick"], shop: "always", corner: "may", entries: AV_SHOP_DOORS, done: ["storey", "awning", "bricked"] },
  departmentstore: { draw: avDepartmentstore, years: [1896, 1930], width: [22, 42], depth: [14, 20], floors: [5, 9], mats: ["stone", "tile"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 1 }], done: ["awning"] },
  retailbox: { draw: avRetailbox, years: [1986, 2022], width: [10, 30], depth: [13, 20], floors: [2, 4], mats: ["glass", "metal", "stone"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }], done: [] },
};
