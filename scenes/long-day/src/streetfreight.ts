// Freight houses, merchants' houses and corner shops of a railway city, on street fronts (streetbuild.ts): shops under
// mansards, commercial blocks with oriels and turrets, station taverns, produce merchants' houses, round-arched
// warehouses, freight sheds, warehouses made into homes, dining cars, and new shops under roofs like a train shed's.
//
// They are put together with the kit of streetblocks.ts: a solid box (sbBody) a little behind each street front, and a
// skin on a face (SbFace) in front of it. This file adds the roofs: a mansard by its profile (fzMansard), a roof pushed
// back from an outline on the front (fzShed), a long roof on brackets (fzEaves), dormers, turrets and cupolas.
//
// A front's wall is at o = 0, bands lie up to 0.016 over it, window frames at 0.022 and glass at 0.034. A steep roof takes
// FzKit.roof and a flat or shallow one FzKit.b.roof, which is whiter under snow.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbEntry, SbFace, SbP3, SbRect, SbWin } from "./streetblocks.ts";
import { SNOW } from "./climate.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { SHUTTER } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { avBack, avBay, avCornice, avFar, avLid } from "./streetavenues.ts";
import {
  SB_ARCHED, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_IRON, SB_LOW, SB_SASH, SB_STEEL, SB_THREE, SB_TWO, sbArch, sbBar, sbBehind, sbBlock, sbBody, sbEntry, sbFace, sbFlat, sbFronts,
  sbGround, sbHip, sbLot, sbModel, sbOldShop, sbOwnEntry, sbPic, sbPlain, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const fzLoad = (v: number): SbCrop => [sbVar(FACADE.VICT_WAREHOUSE, v % 4), 31, 20, 97, 124];   // a loading door's leaves

interface FzKit { b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; R: SbRect; fr: number[]; w: number; E: Entry | null; cell: number; stone: number; roof: number }
function fzStart(b0: Building, s: Batch, rnd: Rand): FzKit {
  const snow = DC.plan?.climate?.snowCover, b = snow ? { ...b0, roof: lerpColor(b0.roof, SNOW, 0.82) } : b0, R = sbLot(b);
  return { ...sbModel(b), b, s, rnd, R, fr: sbFronts(b), w: R.a1 - R.a0, E: entryOf(b), cell: Math.floor(rnd() * 40), stone: lerpColor(b.trim, 0xcdc2a8, 0.68), roof: snow ? lerpColor(b0.roof, SNOW, 0.42) : b0.roof };
}
const fzFine = (F: SbFace, from: number) => F.s.fineFrom(from);   // (what was drawn since `from` is fine work)
const fzClamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---- walls ---------------------------------------------------------------------------------------------
// sbBar with its ends, top and underside as fine work, and its front too where it is a thin line.
function fzBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); fzFine(F, n);
}
// A wall's texture, in upright strips that each keep inside the tile's edges, where the atlas's next tile would show.
function fzSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, o = 0) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") { sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4); return; }
  const n = Math.ceil((t1 - t0) / 5.6), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// An opening in a wall: y1 is its crown, `rise` how much of its height is an arch (0: a flat head), and what fills it (left out: the caller's own).
interface FzHole { t0: number; t1: number; y0: number; y1: number; rise: number; crop?: SbCrop; tint?: number; cell?: number }
// A wall from t0 to t1 with openings side by side through it, listed from the left, each `deep`. From afar the glass stands
// before the box, which has the wall's colour, and with `keep` the arches' heads do too.
function fzHoles(F: SbFace, t0: number, t1: number, y0: number, y1: number, holes: FzHole[], c: number, mat: Material, deep: number, n = 4, keep = false) {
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
function fzRing(F: SbFace, m: number, ys: number, rx: number, ry: number, w: number, c: number, o = 0.02, n = 4) {
  const P = (i: number, e: number): SbP3 => [m - Math.cos(Math.PI * i / n) * (rx + e), o, ys + Math.sin(Math.PI * i / n) * (ry + e)];
  const f = F.s.mark(); for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c); fzFine(F, f);
}
// Half an ellipse standing on y, and a round plaque.
function fzFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number) {
  const P = [[-1, 0], [-0.7, 0.71], [0, 1], [0.7, 0.71], [1, 0]].map(([u, v]): SbP3 => [t + u * r, o, y + v * h]); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c);
}
function fzDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * (i + 0.5) / n) * r, o, y + Math.sin(2 * Math.PI * (i + 0.5) / n) * r]; for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
const fzRound = (F: SbFace, t: number, y: number, r: number, o: number, frame: number) => { fzDisc(F, t, y, r, o + 0.012, 0x2f3c4a, 6); const m = F.s.mark(); fzDisc(F, t, y, r * 1.28, o, frame, 6); fzFine(F, m); };   // a round window
// A window's look: its picture, what is over it (a lintel 1, a low arch 2, a hood on the wall 3, a pediment 4, a round arch 5), and the tile's own
// column that stands for it where there are too many to draw one by one.
interface FzWin { crop: SbCrop; head: number; col: SbWin }
const FZ_WINS: FzWin[] = [
  { crop: SB_SASH, head: 1, col: [FACADE.VICT_SASH, 36, 92, 1.55] }, { crop: SB_SASH, head: 2, col: [sbVar(FACADE.VICT_SASH, 1), 36, 92, 1.65] }, { crop: SB_ARCHED, head: 5, col: [sbVar(FACADE.VICT_GRAND, 2), 34, 94, 1.6] },
  { crop: SB_SASH, head: 3, col: [sbVar(FACADE.VICT_GRAND, 3), 34, 94, 1.6] }, { crop: SB_SASH, head: 4, col: [FACADE.VICT_GRAND, 34, 94, 1.6] },
];
const FZ_MILLWIN: FzWin = { crop: SB_STEEL, head: 2, col: [sbVar(FACADE.VICT_MILL, 2), 32, 96, 1.7] };
function fzPane(K: FzKit, F: SbFace, t: number, y: number, w: number, h: number, W: FzWin, hc = K.stone, frame = K.b.trim) {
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
// `up` storeys of `n` windows across t0..t1: panes, or where that would be more than 12 (5 on a side street) the tile's columns over
// a sill line. `all` counts the front's windows in a row where a call draws only some of them.
function fzWins(K: FzKit, F: SbFace, t0: number, t1: number, n: number, y0: number, fh: number, up: number, W: FzWin, w = 1.15, c = K.b.wall, hc = K.stone, pair = false, all = n) {
  const p = (t1 - t0) / n, k = pair ? 2 : 1;
  if (all * up * k > (F.which ? 5 : 12)) {
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const m = t0 + p * (i + 0.5) + (pair ? (j - 0.5) * Math.min(1.5, p * 0.46) : 0), h = Math.min(W.col[3], p / k * 0.94) / 2; sbStrip(F, m - h, m + h, 0.02, y0, fh, up, W.col[0], W.col[1], W.col[2], c, K.cell + i + j); }
    const m = F.s.mark(); for (let f = 0; f < up; f++) sbQ(F, t0 + 0.03, t1 - 0.03, 0.028, y0 + fh * f + 0.42, y0 + fh * f + 0.58, hc); fzFine(F, m);
  } else for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) fzPane(K, F, t0 + p * (i + 0.5) + (pair ? (j - 0.5) * (Math.min(w, p / 2 - 0.3) + 0.35) : 0), y0 + fh * f + 0.8, Math.min(w, p / k - 0.4), fh - 1.35 + (W.head === 5 ? 0.1 : 0), W, hc);
}
// A side street's storeys as seen from afar, once its windows and wall have gone: one sheet of the tile's windows, `back` behind the front,
// where the wall before it hides it from near by.
function fzAfar(F: SbFace, back: number, y0: number, fh: number, up: number, tile: number, c: number, n: number, cell: number) {
  sbTiled(F, F.c0 ? back + 0.03 : 0.02, F.L - (F.c1 ? back + 0.03 : 0.02), -back, y0, fh, up, tile, c, n, cell);
}
// A shaped parapet: the wall over y0 under the outline `pts` ([t, y] from left to right; two points at one t are a step), edged in `cope`.
type FzLine = [number, number][];
function fzCrest(F: SbFace, pts: FzLine, y0: number, c: number, cope: number, th = 0.4, o = 0.012) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1], m0 = F.s.mark();
    if (t1 - t0 < 0.02) { sbWall(F, t0, -th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.86)); fzFine(F, m0); continue; }
    if (Math.max(h0, h1) > y0 + 0.01) sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, h1], [t0, o, h0], [0, 1, 0], c);
    const m = F.s.mark(); sbSlope(F, [t0, o + 0.07, h0 - 0.2], [t1, o + 0.07, h1 - 0.2], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 1, 0], cope); sbSlope(F, [t0, -th, y0], [t1, -th, y0], [t1, -th, h1], [t0, -th, h0], [0, -1, 0], shade(c, 0.8)); sbSlope(F, [t0, o + 0.07, h0], [t1, o + 0.07, h1], [t1, -th, h1], [t0, -th, h0], [0, 0, 1], shade(cope, 1.05)); fzFine(F, m);
  }
  const m = F.s.mark(), a = pts[0], z = pts[pts.length - 1]; if (a[1] > y0 + 0.01) sbWall(F, a[0], -th, a[0], o, -1, 0, y0, a[1], shade(c, 0.86)); if (z[1] > y0 + 0.01) sbWall(F, z[0], -th, z[0], o, 1, 0, y0, z[1], shade(c, 0.86)); fzFine(F, m);
}
// Outlines over t0..t1 at y, h high.
type FzShape = "step" | "gable" | "curve" | "round" | "gambrel" | "ogee";
function fzLine(k: FzShape, t0: number, t1: number, y: number, h: number): FzLine {
  const half: Record<FzShape, FzLine> = {
    step: [[0, 0.22], [0.13, 0.22], [0.13, 0.48], [0.26, 0.48], [0.26, 0.74], [0.38, 0.74], [0.38, 1], [0.5, 1]], gable: [[0, 0], [0.5, 1]], curve: [[0, 0.1], [0.1, 0.16], [0.2, 0.5], [0.3, 0.6], [0.34, 0.86], [0.5, 1]],
    round: [[0, 0], [0.07, 0.5], [0.2, 0.8], [0.35, 0.95], [0.5, 1]], gambrel: [[0, 0], [0.17, 0.62], [0.5, 1]], ogee: [[0, 0], [0.14, 0.1], [0.27, 0.36], [0.38, 0.76], [0.5, 1]],
  };
  const at = (u: number, v: number): [number, number] => [t0 + (t1 - t0) * u, y + h * v], P = half[k], side = P.slice(0, -1), level = P[P.length - 1][1] === side[side.length - 1][1];   // (a level top is one piece)
  return [...(level ? side : P).map(([u, v]) => at(u, v)), ...side.reverse().map(([u, v]) => at(1 - u, v))];
}
// The ends of a skin that stands `rec` proud of its box, where they show over a neighbour.
function fzEnds(F: SbFace, y0: number, y1: number, rec: number, c: number) {
  const m = F.s.mark(); if (!F.c0) sbWall(F, 0.004, -rec - 0.07, 0.004, 0, -1, 0, y0, y1, c); if (!F.c1) sbWall(F, F.L - 0.004, -rec - 0.07, F.L - 0.004, 0, 1, 0, y0, y1, c); fzFine(F, m);
}
// The edges of a face's bays, `pitch` or so each: even, narrower at the ends (1), or narrow between wide (2).
function fzEdges(F: SbFace, pitch: number, kind = 0, lo = 1, hi = 8): number[] {
  const n = sbRound(F.L / pitch, lo, hi), wide = (i: number) => (n < 3 ? 1 : kind === 1 ? (i === 0 || i === n - 1 ? 0.66 : 1) : kind === 2 ? (i % 2 ? 0.6 : 1) : 1), l = [0];
  for (let i = 0; i < n; i++) l.push(l[i] + wide(i)); return l.map((v) => v * F.L / l[n]);
}
// Blocks of stone up a front's two ends.
function fzQuoins(F: SbFace, y0: number, y1: number, c: number) {
  const m = F.s.mark(), n = sbRound((y1 - y0) / 1.1, 2, 10), p = (y1 - y0) / n; for (let i = 0; i < n; i++) { const w = i % 2 ? 0.34 : 0.56; sbQ(F, 0.02, w, 0.014, y0 + p * i + 0.04, y0 + p * (i + 1) - 0.04, c); sbQ(F, F.L - w, F.L - 0.02, 0.014, y0 + p * i + 0.04, y0 + p * (i + 1) - 0.04, c); } fzFine(F, m);
}
// Brackets under an eave or a cornice at y: `n` of them, `h` tall, cut back to the wall below. None stands where a beam is, at one of `beams`.
function fzBrackets(F: SbFace, t0: number, t1: number, n: number, y: number, h: number, out: number, c: number, w = 0.16, beams: number[] = []) {
  const m = F.s.mark(); out = Math.min(out, F.high);
  for (let i = 0; i < n; i++) {
    const t = n < 2 ? (t0 + t1) / 2 : t0 + (t1 - t0) * i / (n - 1), a = t - w / 2, e = t + w / 2; if (beams.some((x) => Math.abs(x - t) < 0.3)) continue;
    for (const [x, d] of [[a, -1], [e, 1]] as const) sbTri(F, [x, 0, y], [x, out, y], [x, 0, y - h], [d, 0, 0], shade(c, 0.85)); sbSlope(F, [a, out, y], [e, out, y], [e, 0, y - h], [a, 0, y - h], [0, 1, -0.5], c);
  }
  fzFine(F, m);
}

// ---- ground floors ---------------------------------------------------------------------------------------
interface FzOpen { crop: SbCrop; sill?: number; head: number; rise?: number; tint?: number }
interface FzGround { y1: number; c: number; mat: Material; rec: number; pitch: number; pier: number; end?: number; entry: SbEntry; panel?: number; open: (i: number, n: number, seg: number) => FzOpen }
// A ground floor as one wall with openings through it, laid out from each end to the front door's own stretch. (A side street
// gets an odd number of them, since the city may stand a service door at its middle, over glass.) `panel` colours a sunk panel under each sill.
function fzGround(K: FzKit, F: SbFace, Q: FzGround) {
  const { b, E } = K, D = b.door - F.a, end = Q.end ?? Q.pier, segs: [number, number][] = [];
  if (Q.c !== b.wall) avFar(b, F, SB_G, Q.y1, Q.rec, Q.c); const m1 = F.s.mark();
  if (F.which) segs.push([0, F.L]);
  else {
    let d0 = Math.max(0, E ? E.keep[0] - F.a - 0.12 : D - 1.2), d1 = Math.min(F.L, E ? E.keep[1] - F.a + 0.12 : D + 1.2);
    if (d0 < end + 1.1) d0 = 0; if (F.L - d1 < end + 1.1) d1 = F.L;
    if (d0) segs.push([0, d0]); if (d1 < F.L) segs.push([d1, F.L]);
    if (E) sbOwnEntry(b, F, d0, d1, Q.y1, Q.c, Q.entry); else { sbQ(F, d0, d1, 0, SB_G, Q.y1, Q.c); sbEntry(b, F, D, Q.entry, Q.y1); }
  }
  fzFine(F, m1);
  segs.forEach(([s0, s1], g) => {
    const a = s0 > 0 ? s0 + 0.1 : end, z = s1 < F.L ? s1 - 0.1 : F.L - end; let n = sbRound((z - a) / Q.pitch, 1, 7); if (F.which && n % 2 === 0) n--;
    const p = (z - a + Q.pier) / n, l: FzHole[] = [];
    for (let i = 0; i < n; i++) { const o = Q.open(i, n, g), t0 = a + p * i, t1 = t0 + p - Q.pier; if (t1 - t0 > 0.5) l.push({ t0, t1, y0: SB_G + (o.sill ?? 0), y1: SB_G + o.head, rise: Math.min(o.rise ?? 0, (t1 - t0) / 2), crop: o.crop, tint: o.tint, cell: K.cell + i + g * 7 }); }
    fzHoles(F, s0, s1, SB_G, Q.y1, l, Q.c, Q.mat, Q.rec);
    if (Q.panel !== undefined) { const m = F.s.mark(); for (const h of l) if (h.y0 > SB_G + 0.45) sbQ(F, h.t0 + 0.08, h.t1 - 0.08, 0.014, SB_G + 0.16, h.y0 - 0.14, Q.panel); fzFine(F, m); }
  });
}
// The plain band over a shop's windows, where its sign goes, under a small cornice.
function fzFascia(F: SbFace, y0: number, y1: number, c: number, cap: number) { const m = F.s.mark(); fzBar(F, 0.02, F.L - 0.02, y0, y1 - 0.18, 0.08, c, 0, "fu"); fzBar(F, 0, F.L, y1 - 0.18, y1 + 0.06, 0.32, cap); fzFine(F, m); }
// The boxes of a building with a front `rec` deep below and `up` deep above.
function fzShell(K: FzKit, y1: number, top: number, rec: number, up: number, win: number, floors: number, ends = K.b.wall) {
  sbGround(K.b, K.s, K.R, SB_G, y1, K.b.wall, K.fr, rec + 0.06, win); if (top > y1 + 0.1) sbBody(K.b, K.s, K.R, y1, top, K.b.wall, K.fr, up + 0.06, win, Math.max(1, floors));
  for (const q of K.fr) { const F = sbFace(K.b, K.s, K.R, q); fzEnds(F, SB_G, y1, rec, ends); if (top > y1 + 0.1) fzEnds(F, y1, top, up, ends); }
}

// ---- roofs -----------------------------------------------------------------------------------------------
// The flat roof behind a front `rec` deep, and what is on it.
function fzFlatRoof(K: FzKit, top: number, rec: number, o: { house?: boolean; units?: number; tank?: boolean; ph?: number } = {}) {
  const { b, s } = K, B = sbBehind(b, K.R, rec + 0.06), m = s.mark(); sbRoof(b, s, B, top, o.ph ?? 0.5, b.wall); s.fineFrom(m + 6); sbRoofTop(b, s, B, top, K.rnd, { units: 1, ...o });
}
// A mansard's profile from the eave up: how far in it is at each height.
type FzProf = "straight" | "concave" | "convex" | "kicked";
const fzProf = (k: FzProf, inn: number, h: number): [number, number][] => ({
  straight: [[0, 0], [1, 1]], concave: [[0, 0], [0.52, 0.22], [0.82, 0.56], [1, 1]], convex: [[0, 0], [0.08, 0.42], [0.36, 0.78], [1, 1]], kicked: [[0, 0], [0.4, 0.13], [1, 1]],
} as Record<FzProf, [number, number][]>)[k].map(([a, u]) => [a * inn, u * h]);
// A steep roof over the street fronts of R, `h` tall and `inn` in at its top. It returns the flat top's box.
function fzMansard(K: FzKit, R: SbRect, y: number, kind: FzProf, inn: number, h: number, curb = K.b.trim): SbRect {
  const { b, s } = K, P = fzProf(kind, inn, h), I = sbBehind(b, R, inn), side = shade(b.wall, 0.85);
  sbBody(b, s, I, y, y + h, side, []);
  for (const q of K.fr) {
    const F = sbFace(b, s, R, q), a = (x: number) => (F.c0 ? x : 0.004), z = (x: number) => (F.c1 ? F.L - x : F.L - 0.004);
    for (let i = 0; i + 1 < P.length; i++) { const [p, u] = P[i], [r, v] = P[i + 1]; sbSlope(F, [a(p), -p, y + u], [z(p), -p, y + u], [z(r), -r, y + v], [a(r), -r, y + v], [0, 1, 0.4], shade(K.roof, i % 2 ? 1.05 : 1)); }
    for (const [t, d, on] of [[0.004, -1, F.c0], [F.L - 0.004, 1, F.c1]] as const) if (!on) for (let i = 0; i + 1 < P.length; i++) sbTri(F, [t, -inn, y], [t, -P[i][0], y + P[i][1]], [t, -P[i + 1][0], y + P[i + 1][1]], [d, 0, 0], side);
    const m = s.mark(); sbBar({ ...F, high: 9 }, a(inn - 0.1), z(inn - 0.1), y + h - 0.1, y + h + 0.16, 0.1 - inn, curb, -inn - 0.2, "ft"); fzFine(F, m);
  }
  sbRoof(b, s, I, y + h, 0, b.wall); return I;
}
// A dormer whose face is at `o` and whose back runs `deep` in: its head flat (0), pointed (1), bowed (2), hipped (3), or the whole of it round (4).
function fzDormer(K: FzKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, deep: number, kind: number, c: number, crop: SbCrop = SB_SASH) {
  const a = t - w / 2, e = t + w / 2, r = K.roof, y2 = y + h, back = -deep;
  if (kind === 4) {   // a round window in a hood
    const R = w / 2, m0 = F.s.mark(), P = (i: number, k: number, u: number): SbP3 => [t - Math.cos(Math.PI * i / 4) * R * k, u, y + R + Math.sin(Math.PI * i / 4) * R * k];
    sbQ(F, a, e, o, y, y + R, c); fzFan(F, t, y + R, R, R, o, c); fzFine(F, m0); fzDisc(F, t, y + R, R * 0.68, o + 0.02, 0x2f3c4a, 6); const m1 = F.s.mark();
    for (let i = 0; i < 4; i++) { const g = Math.PI * (i + 0.5) / 4; sbSlope(F, P(i, 1.12, o + 0.1), P(i + 1, 1.12, o + 0.1), P(i + 1, 1.12, back), P(i, 1.12, back), [-Math.cos(g), 0, Math.sin(g)], shade(r, 0.92)); } fzFine(F, m1);
    return;
  }
  sbQ(F, a, e, o, y, y2, c); sbPic(F, a + w * 0.16, e - w * 0.16, o + 0.02, y + 0.12, y2 - 0.12, crop, 0xffffff, K.cell++); const m = F.s.mark();
  sbWall(F, a, back, a, o, -1, 0, y, y2, shade(c, 0.82)); sbWall(F, e, back, e, o, 1, 0, y, y2, shade(c, 0.82));
  if (kind === 1) { const u = w * 0.5, g = 0.12; sbTri(F, [a, o, y2], [e, o, y2], [t, o, y2 + u], [0, 1, 0], c); for (const k of [-1, 1]) sbSlope(F, [t + k * (w / 2 + g), o + g, y2 - 0.08], [t, o + g, y2 + u + 0.05], [t, back, y2 + u + 0.05], [t + k * (w / 2 + g), back, y2 - 0.08], [k, 0, 1], shade(r, 0.92)); }
  else if (kind === 2) { const P = [[-1.1, 0], [-0.6, 0.72], [0, 1], [0.6, 0.72], [1.1, 0]].map(([u, v]) => [t + u * w / 2, y2 + v * w * 0.34] as const); for (let i = 0; i < 4; i++) { const [p, u] = P[i], [q, v] = P[i + 1]; if (i) sbTri(F, [P[0][0], o, P[0][1]], [p, o, u], [q, o, v], [0, 1, 0], c); sbSlope(F, [p, o + 0.1, u], [q, o + 0.1, v], [q, back, v], [p, back, u], [p + q - 2 * t, 0, w], shade(r, 0.92)); } }
  else if (kind === 3) { const g = 0.1, u = w * 0.55, d = Math.min(deep * 0.7, w * 0.4); sbTri(F, [a - g, o + g, y2 - 0.03], [e + g, o + g, y2 - 0.03], [t, o - d, y2 + u], [0, 1, 1], shade(r, 1.06)); for (const k of [-1, 1]) sbSlope(F, [t + k * (w / 2 + g), o + g, y2 - 0.03], [t, o - d, y2 + u], [t, back - 0.3, y2 + u], [t + k * (w / 2 + g), back - 0.3, y2 - 0.03], [k, 0, 1], shade(r, 0.92)); }
  else { const G = { ...F, high: 9 }; sbFlat(F, a - 0.1, e + 0.1, back, o + 0.14, y2 + 0.15, r); sbBar(G, a - 0.1, e + 0.1, y2, y2 + 0.15, o + 0.14, shade(c, 0.95), o - 0.1, "fe"); }
  fzFine(F, m);
}
// A roof pushed back from the outline `pts` on the front: its front filled down to yb with `wall`, its ends likewise, and its edge `over` out before the wall.
function fzShed(K: FzKit, F: SbFace, pts: FzLine, yb: number, deep: number, over: number, c: number, wall: number, edge = K.b.trim, step: SbCrop | null = null) {
  pts = pts.map(([t, h]) => [t < 0.03 ? 0 : t > F.L - 0.03 ? F.L : t, h] as const);   // (Its ends reach the walls below, which leaves no slit between them.)
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.02) { const y0 = Math.min(h0, h1), y1 = Math.max(h0, h1), d = h1 > h0 ? -1 : 1; if (step) sbWall(F, t0, -deep, t0, 0, d, 0, y0, y1, 0xffffff, step[0], step[1] / 128, Math.round(deep / 3), 1 - step[4] / 128, (step[4] - step[2]) / 128); else sbWall(F, t0, -deep, t0, 0, d, 0, y0, y1, wall); continue; }
    if (Math.max(h0, h1) > yb + 0.01) { sbSlope(F, [t0, 0, yb], [t1, 0, yb], [t1, 0, h1], [t0, 0, h0], [0, 1, 0], wall); const m = F.s.mark(); sbSlope(F, [t0, -deep, yb], [t1, -deep, yb], [t1, -deep, h1], [t0, -deep, h0], [0, -1, 0], shade(wall, 0.85)); fzFine(F, m); }
    sbSlope(F, [t0, over, h0], [t1, over, h1], [t1, -deep - 0.012, h1], [t0, -deep - 0.012, h0], [h0 - h1, 0, t1 - t0], c);
    const m = F.s.mark(); sbSlope(F, [t0, over + 0.012, h0 - 0.26], [t1, over + 0.012, h1 - 0.26], [t1, over + 0.012, h1 + 0.02], [t0, over + 0.012, h0 + 0.02], [0, 1, 0], edge); if (over > 0.1) sbSlope(F, [t0, over, h0 - 0.2], [t1, over, h1 - 0.2], [t1, 0, h1 - 0.2], [t0, 0, h0 - 0.2], [0, 0, -1], shade(edge, 0.6)); fzFine(F, m);
  }
  const a = pts[0], z = pts[pts.length - 1]; if (a[1] > yb + 0.02) sbWall(F, a[0], -deep, a[0], 0, -1, 0, yb, a[1], wall); if (z[1] > yb + 0.02) sbWall(F, z[0], -deep, z[0], 0, 1, 0, yb, z[1], wall);
}
// A pitched roof with its ridge along the street, `h` over the eaves at y, which stand `over` out. An end on a street is hipped.
function fzEaves(K: FzKit, R: SbRect, y: number, h: number, over: number, c: number): { m: number; e0: number; e1: number } {
  const { b, s } = K, F = sbFace(b, s, R, 0), D = R.n1 - R.n0, m = D / 2, L = F.L, o = Math.min(over, F.high), hip = Math.min(m * 0.8, L * 0.35), e0 = F.c0 ? hip : 0, e1 = F.c1 ? L - hip : L, a = F.c0 ? -o : 0, z = F.c1 ? L + o : L, wall = shade(b.wall, 0.85);
  sbSlope(F, [a, o, y], [z, o, y], [e1, -m, y + h], [e0, -m, y + h], [0, 1, 1], c); sbSlope(F, [a, -D - 0.012, y - 0.01], [z, -D - 0.012, y - 0.01], [e1, -m, y + h], [e0, -m, y + h], [0, -1, 1], c);
  for (const [on, t, e, d] of [[F.c0, a, e0, -1], [F.c1, z, e1, 1]] as const) if (on) sbTri(F, [t, o, y], [t, -D, y], [e, -m, y + h], [d, 0, 1], shade(c, 0.96)); else { sbTri(F, [t, o, y], [t, -D, y], [e, -m, y + h], [d, 0, 0], wall); if (o > 0.05 && K.fr.length) { const n = s.mark(); sbWall(F, t, 0, t, o + 0.012, d, 0, y - 0.22, y, shade(b.trim, 0.85)); fzFine(F, n); } }
  for (const q of K.fr) { const G = sbFace(b, s, R, q), n = s.mark(); sbBar(G, 0, G.L, y - 0.22, y + 0.03, o + 0.012, b.trim, 0, "fu"); fzFine(G, n); }
  return { m, e0, e1 };
}
// Shapes turned about an upright line, by [radius, height].
const FZ_TURNED = {
  cone: [[1, 0], [0, 1]], witch: [[1, 0], [0.7, 0.14], [0, 1]], bell: [[1, 0], [0.84, 0.14], [0.52, 0.38], [0.36, 0.64], [0, 1]], dome: [[1, 0], [0.94, 0.34], [0.68, 0.7], [0, 1]], onion: [[0.86, 0], [1, 0.2], [0.8, 0.46], [0.26, 0.74], [0, 1]],
} as const;
type FzTurn = keyof typeof FZ_TURNED;
function fzTurned(F: SbFace, k: FzTurn, t: number, o: number, y: number, r: number, h: number, c: number, seg = 8) { const [x, z] = sbPt(F, t, o); F.s.lathe("fz" + k, FZ_TURNED[k], x, y, z, r, h, c, seg, Math.PI / 8); const m = F.s.mark(); F.s.cone(x, y + h + 0.35, z, 0.09, 1.1, shade(c, 0.8), 3); fzFine(F, m); }
// A louvred box on a roof under a point or a small dome: its middle at (t, o), its foot at y.
function fzCupola(K: FzKit, F: SbFace, t: number, o: number, y: number, w: number, h: number, kind: "point" | FzTurn, c: number, slats = 0x39413f) {
  const [x, z] = sbPt(F, t, o), e = w / 2; F.s.boxOpen(3, x, y + h / 2, z, w, h, w, c); const m = F.s.mark();
  sbQ(F, t - e * 0.66, t + e * 0.66, o + e + 0.015, y + h * 0.36, y + h * 0.88, slats); for (const k of [-1, 1]) sbWall(F, t + k * (e + 0.015), o - e * 0.66, t + k * (e + 0.015), o + e * 0.66, k, 0, y + h * 0.36, y + h * 0.88, slats); fzFine(F, m);
  if (kind === "point") F.s.cone(x, y + h + w * 0.42, z, w * 0.88, w * 0.84, K.roof, 4, 0, Math.PI / 4); else fzTurned(F, kind, t, o, y + h, w * 0.68, w * 0.95, K.roof);
}
// A round turret at a corner of the building (at t = 0 or L of the front), from y0 to y1 and a storey more over the roof line at `wall`, on a corbel.
function fzTurret(K: FzKit, k: 0 | 1, r: number, y0: number, fh: number, wall: number, y1: number, c: number, W: SbWin, roof: FzTurn, h: number) {
  const { b, s } = K, F = sbFace(b, s, K.R, 0), e0 = 0.05 + r * 0.35, ct = k ? F.L - (r - e0) : r - e0, co = -(r - e0), [x, z] = sbPt(F, ct, co), n = sbRound((wall - y0) / fh, 1), D = b.d;
  const P = (i: number, e = 0): [number, number] => [ct + Math.cos(Math.PI * (i + 0.5) / 4) * (r + e), co + Math.sin(Math.PI * (i + 0.5) / 4) * (r + e)];
  const m0 = s.mark(); s.lathe("fzcorbel", [[0.12, 0], [0.55, 0.4], [1, 1]], x, y0 - 0.85, z, r, 0.87, K.stone, 8, Math.PI / 8); s.fineFrom(m0);
  for (let i = 0; i < 8; i++) {
    const p = P(i), q = P(i + 1), g = Math.PI * (i + 1) / 4, u = Math.cos(g), v = Math.sin(g), mt = (p[0] + q[0]) / 2, mo = (p[1] + q[1]) / 2, out = mt < 0.05 || mt > F.L - 0.05 || mo > -0.05 || mo < -D;
    const col = shade(c, 1 - 0.05 * (i % 2)), ya = out ? y0 : wall; sbWall(F, ...p, ...q, u, v, ya, y1, col);
    const at = (f: number): [number, number] => [p[0] + (q[0] - p[0]) * f + u * 0.02, p[1] + (q[1] - p[1]) * f + v * 0.02], pic = (a: number, e: number, fl: number) => sbWall(F, ...at(0.08), ...at(0.92), u, v, a, e, c, W[0], K.cell + i + W[1] / 128, (W[2] - W[1]) / 128, 0, fl);
    if (out && Math.abs(mt - ct) + Math.abs(mo - co) > 0.2) { pic(y0, wall, n); pic(wall + 0.1, Math.min(y1, wall + fh), 1); }
  }
  const m = s.mark(); for (const [ya, yb, e] of [[wall - 0.12, wall + 0.14, 0.1], [y1 - 0.22, y1 + 0.02, 0.18]] as const) for (let i = 0; i < 8; i++) { const g = Math.PI * (i + 1) / 4; sbWall(F, ...P(i, e), ...P(i + 1, e), Math.cos(g), Math.sin(g), ya, yb, K.stone); } s.fineFrom(m);
  fzTurned(F, roof, ct, co, y1, r + 0.2, h, K.roof);
}
// An oriel: a canted bay of windows on a corbel, `n` storeys from y0, under a roof of its own: none (0), a point (1) or a gable (2).
function fzOriel(K: FzKit, F: SbFace, t: number, w: number, y0: number, fh: number, n: number, c: number, W: SbWin, cap: number, tall = 2.2) {
  avBay(F, t, w, y0, fh, n, c, K.stone, W, K.cell); const out = Math.min(0.78, F.high - 0.03), k = Math.min(out, w * 0.26), y = y0 + fh * n, a = t - w / 2, e = t + w / 2, m = F.s.mark();
  sbSlope(F, [a + k, out, y0], [e - k, out, y0], [e - k * 1.4, 0, y0 - 0.55], [a + k * 1.4, 0, y0 - 0.55], [0, 1, -1], shade(c, 0.8)); fzFine(F, m);
  if (cap === 1) { const A: SbP3[] = [[a - 0.08, 0, y], [a + k - 0.05, out + 0.06, y], [e - k + 0.05, out + 0.06, y], [e + 0.08, 0, y]], T: SbP3 = [t, -0.35, y + tall]; sbTri(F, A[0], A[1], T, [-1, 1, 0.5], shade(K.roof, 0.94)); sbTri(F, A[1], A[2], T, [0, 1, 0.5], K.roof); sbTri(F, A[2], A[3], T, [1, 1, 0.5], shade(K.roof, 0.94)); sbTri(F, A[0], A[3], T, [0, -1, 0], shade(K.roof, 0.85)); sbWall(F, a, 0, e, 0, 0, -1, y - 1.2, y, shade(c, 0.8)); }
}
function fzChimney(K: FzKit, u: number, n: number, y: number, h: number) { const { b, s, R } = K, a = R.a0 + 0.12 + u * (K.w - 1.3), m = s.mark(); sbBlock(b, s, a, a + 1.05, R.n0 + n, R.n0 + n + 0.7, y, y + h, shade(b.wall, 0.82)); sbBlock(b, s, a - 0.07, a + 1.12, R.n0 + n - 0.07, R.n0 + n + 0.77, y + h, y + h + 0.2, K.stone); s.fineFrom(m); }

// ---- shops under a mansard -----------------------------------------------------------------------------------
// A narrow shop with homes over it. The model picks the roof (a straight, hollow, swelling or two-storey mansard, a pavilion over one side of
// it, or a gambrel's gable to the street), its dormers, the windows' heads, a timber oriel, and a timber, iron or masonry shopfront.
const fzMansardshop: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form = (["straight", "concave", "convex", "pavilion", "gambrel", "tall"] as const)[Mi(1, 6)], loft = form === "tall" && b.floors > 3 ? 2 : 1;
  const gh = 4.3 + M(2) * 0.3, fh = 3.05 + M(3) * 0.3, up = Math.max(1, b.floors - 1 - loft), y1 = SB_G + gh, top = y1 + up * fh, W = FZ_WINS[Mi(4, 5)], front = Mi(5, 4), rec = 0.26, low = [b.accent, b.trim, b.wall, stone][front];
  const oriel = M(6) < 0.34 && w > 6, bays = w > 7.8 ? 3 : w > 6.4 && M(7) < 0.5 ? 3 : 2, dk = [1, 2, 0, 3][Mi(8, 4)], dc = M(9) < 0.6 ? stone : b.trim;
  fzShell(K, y1, form === "gambrel" ? top : top + 0.3, rec, 0, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    // The shopfront: panelled timber, slender iron columns under arched lights, or broad glass between masonry piers.
    fzGround(K, F, { y1, c: low, mat: front === 2 ? b.mat : "stucco", rec, pitch: [2.5, 1.75, 3.4, 2.9][front], pier: [0.26, 0.2, 0.6, 0.45][front], end: [0.3, 0.3, 0.6, 0.5][front], entry: "plain", panel: front < 2 ? shade(low, 0.78) : undefined,
      open: () => ({ crop: front === 1 ? SB_TWO : front === 0 ? sbOldShop(b.shop) : sbShopGlass(b.shop), sill: [0, 0.7, 0.4, 0.4][front], head: 3.25, rise: front === 1 ? 0.7 : front === 3 ? 0.55 : 0 }) });
    fzFascia(F, SB_G + 3.42, y1, front === 2 ? b.trim : front === 3 ? b.accent : shade(low, 0.9), front === 2 ? stone : shade(low, 1.12));
    fzSkin(F, 0, L, y1, top, b.wall, b.mat); if (M(10) < 0.45 && b.mat !== "wood") fzQuoins(F, y1 + 0.1, top - 0.5, stone);
    if (side) fzWins(K, F, 0.3, L - 0.3, sbRound(L / 3, 2, 6), y1, fh, up, W); else if (oriel) { const ow = Math.min(3, w * 0.46), t = w > 7 && M(11) < 0.5 ? w * 0.32 : w / 2; fzOriel(K, F, t, ow, y1 + 0.35, (top - y1 - 0.85) / up, up, M(12) < 0.6 ? b.trim : b.accent, FZ_WINS[3].col, 0); for (const [a, e] of [[0.25, t - ow / 2], [t + ow / 2, w - 0.25]]) if (e - a > 1.45) fzWins(K, F, a, e, 1, y1, fh, up, W); } else fzWins(K, F, 0.2, L - 0.2, bays, y1, fh, up, W, bays === 2 && w > 7 ? 1.4 : 1.1);
    if (form !== "gambrel" || side) { avCornice(F, top + 0.3, 0.75, 0.55, M(13) < 0.5 ? stone : b.trim); if (M(14) < 0.6) fzBrackets(F, 0.35, L - 0.35, sbRound(L / 1.1, 4, 12), top - 0.02, 0.45, 0.4, stone); }
  }
  const y = top + 0.3, F0 = sbFace(b, s, R, 0), dorm = (inn: number, h: number, yy: number, kind: number, n: number, dw: number) => {
    for (const q of fr) { const F = sbFace(b, s, R, q), k = q ? sbRound(F.L / 3.6, 2, 5) : n, lo = F.c0 ? inn * 0.6 : 0, hi = F.L - (F.c1 ? inn * 0.6 : 0); for (let i = 0; i < k; i++) fzDormer(K, F, lo + (hi - lo) * (i + 0.5) / k, yy, q ? 1.15 : dw, h, form === "convex" ? 0.04 : -0.1, inn, kind, dc); }   // (clear of a corner's other slope)
  };
  if (form === "gambrel") {   // the gable is the front itself
    const h = Math.min(5.2, w * 0.68), l = fzLine("gambrel", 0.01, w - 0.01, top, h); sbBody(b, s, { ...R, a0: R.a0 + w * 0.2, a1: R.a1 - w * 0.2, n0: R.n0 + 0.1, n1: R.n1 - 0.1 }, top, top + h * 0.55, b.wall, []);
    fzShed(K, F0, l, top, b.d, 0.42, K.roof, b.wall, dc); fzWins(K, F0, w * 0.2, w * 0.8, bays - 1, top - 0.15, 3, 1, W); if (h > 4.2) fzRound(F0, w / 2, top + h * 0.77, 0.38, 0.03, stone); fzBar(F0, 0, w, top - 0.12, top + 0.12, 0.16, stone);
    fzChimney(K, M(15) < 0.5 ? 0 : 1, 4, top + 0.6, h * 0.95); return;
  }
  const inn = form === "tall" ? 1.7 : form === "convex" ? 1.5 : form === "concave" ? 1.35 : 0.95, h = form === "tall" ? 5.4 : form === "convex" ? 3.3 : 3.1 + M(16) * 0.5, T = fzMansard(K, R, y, form === "tall" ? (M(17) < 0.5 ? "straight" : "kicked") : form === "pavilion" ? "straight" : form, inn, h);
  if (form === "pavilion") {   // a taller block of roof over one side of the front, or its middle
    const pw = Math.min(3.8, w * 0.52), t = [0.25, w / 2 - pw / 2, w - pw - 0.25][Mi(18, 3)], ph = h + 2.4; fzBar(F0, t, t + pw, y - 0.02, y + 0.3, 0.5, stone); sbHip(b, s, { a0: R.a0 + t, a1: R.a0 + t + pw, n0: R.n0 - 0.06, n1: R.n0 + pw * 0.95 }, y + 0.3, ph, K.roof, 0.46);
    const m = s.mark(), G = { ...F0, high: 9 }; sbBar(G, t + pw * 0.25, t + pw * 0.75, y + ph + 0.3, y + ph + 0.6, -pw * 0.23, SB_IRON, -pw * 0.27, "fetb"); fzFine(F0, m); fzDormer(K, F0, t + pw / 2, y + 0.45, 1.35, 1.95, 0.12, 1, dk || 2, dc);
    for (const [a, e] of [[0, t], [t + pw, w]]) if (e - a > 1.7) fzDormer(K, F0, (a + e) / 2, y + 0.35, 1.05, 1.6, -0.1, inn, 4, dc);
  } else if (form === "convex") dorm(inn, 1.9, y + 0.55, 4, bays, 1.5); else if (form === "tall" && loft === 2) { dorm(inn * 0.6, 1.75, y + 0.35, dk, bays, 1.2); for (let i = 0; i < bays - 1; i++) fzDormer(K, F0, w * (i + 1) / bays, y + 3.1, 1, 1, -1, inn + 0.3, 4, dc); } else if (form === "tall") dorm(inn * 0.7, 2.6, y + 0.4, dk, Math.max(1, bays - 1), 1.7); else dorm(inn, 1.75, y + 0.35, dk, bays, bays === 2 ? 1.4 : 1.15);
  fzChimney(K, (form === "pavilion" && Mi(18, 3) !== 1 ? Mi(18, 3) === 2 : M(15) < 0.5) ? 0 : 1, inn + 0.5, y + h, 1.5); sbRoofTop(b, s, T, y + h, rnd, {});
};

// ---- late-Victorian commercial blocks ------------------------------------------------------------------------------
// An ornate block of brick and stone over shops. The model picks oriels under points, a row of shaped gables, one great arch through its
// storeys, or striped walls with paired arches. On a corner it has a turret, and a steep roof with dormers stands behind most of them.
const fzCornerblock: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form = (["oriels", "gables", "grandarch", "bands"] as const)[Mi(1, 4)], steep = form === "gables" || M(2) < (form === "bands" ? 0.45 : 0.75), attic = steep && b.floors > 3 ? 1 : 0;
  const gh = 4.6 + M(3) * 0.4, fh = 3.35 + M(4) * 0.3, up = b.floors - 1 - attic, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.32, W = FZ_WINS[[2, 1, 3, 2, 0][Mi(5, 5)]], arch = M(6) < 0.5, low = [stone, b.wall, shade(b.wall, 0.78)][Mi(7, 3)], light = b.mat === "brick" ? stone : shade(b.wall, 1.14);
  const cr = fr.includes(1) ? 0 : fr.includes(2) ? 1 : -1, tr = cr >= 0 ? fzClamp(w * 0.13, 1.55, 2.2) : 0, y = top + 0.55, spires: [number, number][] = [];   // (the face and the place of each oriel)
  fzShell(K, y1, y, rec, form === "grandarch" ? 0.3 : 0, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, E = fzEdges(F, 3.1 + M(8) * 0.7, side ? 0 : Mi(9, 3), 2, 7), n = E.length - 1, mid = (i: number) => (E[i] + E[i + 1]) / 2;
    fzGround(K, F, { y1, c: low, mat: "stone", rec, pitch: arch ? 3.4 : 4.1, pier: 0.7, end: 0.75, entry: "stone", open: (i, m, g) => ({ crop: (i + g) % 2 && M(10) < 0.5 ? sbOldShop(b.shop + g) : sbShopGlass(b.shop + g + i), sill: 0.35, head: arch ? 3.75 : 3.35, rise: arch ? 1.35 : 0 }) });
    if (!arch) { const m = s.mark(); fzBar(F, 0.4, L - 0.4, SB_G + 3.5, y1 - 0.3, 0.09, b.accent, 0, "ftu"); fzFine(F, m); }
    fzBar(F, 0, L, y1 - 0.22, y1 + 0.14, 0.3, light);
    // The turret's stretch of the wall stays plain, and the wall ends in a cornice that the oriels and gables stand before.
    const c0 = F.c0 && cr >= 0 && (q ? q === cr + 1 : cr === 0) ? tr * 1.5 : 0, c1 = !q && cr === 1 ? L - tr * 1.5 : L, on = (t: number, h: number) => t - h >= c0 && t + h <= c1;
    if (form === "grandarch" && !side) {
      const half = Math.min(L * 0.24, 3.4), D = fzClamp(L / 2, c0 + half + 0.8, c1 - half - 0.8), rise = Math.min(half, 2.4), ya = y1 + 0.5, yt = top - 0.35;
      sbStrip(F, D - half, D + half, -0.3, y1, fh, up, sbVar(FACADE.OFFICE, 3), 4, 124, shade(b.trim, 0.9), K.cell); fzHoles(F, 0, L, y1, top, [{ t0: D - half, t1: D + half, y0: ya, y1: yt, rise }], b.wall, b.mat, 0.3, 8, true);
      fzRing(F, D, yt - rise, half, rise, 0.45, light, 0.05, 8); { const m = s.mark(); for (const k of [-1, 1]) sbQ(F, D + k * (half + 0.22) - 0.22, D + k * (half + 0.22) + 0.22, 0.05, ya, yt - rise, light); for (const k of [-0.33, 0.33]) fzBar(F, D + half * k - 0.09, D + half * k + 0.09, ya, yt - rise * 0.12, -0.12, light, -0.3, "fe"); fzFine(F, m); }
      for (const [a, e] of [[c0 + 0.15, D - half - 0.55], [D + half + 0.55, c1 - 0.15]]) if (e - a > 1.5) fzWins(K, F, a, e, sbRound((e - a) / 2.4, 1), y1, fh, up, W, 1.15, b.wall, light);
    } else {   // (from afar a side street shows one sheet of windows, and its oriels)
      const m0 = s.mark(); fzSkin(F, 0, L, y1, top, b.wall, b.mat);
      if (form === "bands") for (let f = 0; f < up; f++) for (const h of [0.55, 1.75, 2.95]) sbQ(F, 0.02, L - 0.02, 0.014, y1 + fh * f + h, y1 + fh * f + h + 0.36, light);
      if (side) { fzFine(F, m0); fzAfar(F, 0.03, y1, fh, up, W.col[0], b.wall, sbRound(L / 2.2, 2), K.cell); }
      const or = form === "oriels" ? E.slice(0, -1).map((_, i) => i).filter((i) => (n < 3 ? i === (M(11) < 0.5 ? 0 : n - 1) : side ? i % 3 === 1 : n === 3 ? (M(11) < 0.5 ? i === 1 : i !== 1) : i % 2 === 1) && on(mid(i), 1.4)) : [];
      for (let i = 0; i < n; i++) {
        if (or.includes(i)) { const ow = Math.min(2.9, E[i + 1] - E[i] - 0.3); spires.push([q, mid(i)]); fzOriel(K, F, mid(i), ow, y1 + 0.75, (top + 1.1 - y1 - 0.75) / up, up, M(12) < 0.5 ? light : M(12) < 0.8 ? b.trim : b.wall, FZ_WINS[3].col, 1, 2 + M(13) * 1.6); continue; }
        const a = Math.max(E[i], c0), e = Math.min(E[i + 1], c1), m = s.mark(); if (e - a > 1.5) fzWins(K, F, a, e, 1, y1, fh, up, W, 1.3, b.wall, light, e - a > 2.7 && (form === "bands" || M(14) < 0.4), n - or.length); if (side) fzFine(F, m);
      }
      if (form !== "bands") { const m = s.mark(); for (let f = 1; f < up; f++) fzBar(F, 0, L, y1 + fh * f - 0.05, y1 + fh * f + 0.2, 0.1, light, 0, "ft"); fzFine(F, m); }
    }
    avCornice(F, y, 0.85, form === "gables" ? 0.35 : cr >= 0 ? 0.44 : 0.62, light); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.2, b.wall); fzBrackets(F, 0.4, L - 0.4, sbRound(L / 1.4, 4, 10), y - 0.36, 0.45, 0.42, shade(light, 0.92));
    if (form === "gables") {   // shaped gables, one on each pair of bays or in the middle
      const k = side ? 2 : L > 15 ? 3 : L > 11 ? 2 : 1, shape = (["step", "curve", "ogee", "gable"] as const)[Mi(15, 4)], gw = Math.min(5.2, (c1 - c0) / k * 0.8);
      for (let i = 0; i < k; i++) { const t = c0 + (c1 - c0) * (i + 0.5) / k, big = k === 3 && i === 1 ? 1.25 : 1, h = Math.min(4.6, gw * 0.85) * big, g = gw * big; fzCrest(F, fzLine(shape, t - g / 2, t + g / 2, y, h), y - 0.02, b.wall, light, 0.45); fzPane(K, F, t, y + 0.35, Math.min(1.3, g * 0.3), Math.min(1.75, h * 0.45), W, light); if (h > 3.6) fzRound(F, t, y + h * 0.76, 0.3, 0.03, light); }
    } else if (!steep) { const m = s.mark(); if (form === "bands") { fzCrest(F, [[0.02, y + 0.5], [L - 0.02, y + 0.5]], y - 0.02, b.wall, light); } else fzCrest(F, [[0.02, y + 0.75], [L - 0.02, y + 0.75]], y - 0.02, b.wall, light); if (form !== "bands") fzFine(F, m); }
  }
  if (steep) {
    const inn = 1.3, h = 3.3 + M(16) * 0.6, T = fzMansard(K, R, y, (["straight", "kicked", "convex"] as const)[Mi(17, 3)], inn, h), kind = [1, 3, 2, 0][Mi(18, 4)];
    if (form !== "gables") for (const q of fr) { const F = sbFace(b, s, R, q), k = sbRound(F.L / 3.6, 2, 6), lo = F.c0 ? tr * 1.8 : 0, hi = !q && cr === 1 ? F.L - tr * 1.8 : F.L; for (let i = 0; i < k; i++) { const t = lo + (hi - lo) * (i + 0.5) / k; if (form === "oriels" && ((!q && i % 2) || spires.some(([g, x]) => g === q && Math.abs(x - t) < 2.2))) continue; fzDormer(K, F, t, y + 0.3, 1.35, 1.85, Mi(17, 3) === 2 ? 0.04 : -0.12, inn, kind, light); } }
    fzChimney(K, cr === 0 ? 1 : 0, inn + 0.6, y + h, 1.7); sbRoofTop(b, s, T, y + h, rnd, {});
  } else {
    fzFlatRoof(K, y, 0.1, { house: w > 11, ph: 0.4 });
    if (form === "bands") {   // steep little roofs at the ends of the front, or over its middle
      const F = sbFace(b, s, R, 0), pw = Math.min(3.6, w * 0.27), ends = M(21) < 0.55, h = pw * (1 + M(22) * 0.5);
      for (const t of ends ? [0.03, w - pw - 0.03] : [w / 2 - pw / 2]) { if ((cr === 0 && t < 1) || (cr === 1 && t > w - pw - 1)) continue; const P: SbRect = { a0: R.a0 + t, a1: R.a0 + t + pw, n0: R.n0 - 0.16, n1: R.n0 + pw }; sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y - 0.02, y + 2, b.wall); fzPane(K, { ...F, n: F.n - 0.16 }, t + pw / 2, y + 0.4, 1.1, 1.2, FZ_WINS[1], light); fzBar(F, t - 0.02, t + pw + 0.02, y + 1.8, y + 2.05, 0.36, light, 0, "ftu"); sbHip(b, s, P, y + 2.05, h, K.roof, M(23) < 0.5 ? 0 : 0.35); }
    }
  }
  if (cr >= 0) { const roof = (["witch", "dome", "bell", "cone", "onion"] as const)[Mi(19, 5)]; fzTurret(K, cr as 0 | 1, tr, y1 + 0.7, fh, y, y + (steep ? 3 : 2.3), M(20) < 0.6 ? light : b.wall, FZ_WINS[3].col, roof, tr * (roof === "cone" || roof === "witch" ? 3 : roof === "bell" ? 2.4 : 1.7)); }
};

// ---- taverns by the station -------------------------------------------------------------------------------------------
// A saloon behind panelled timber and small panes, with rooms over it. The model picks its top: a hipped roof on deep brackets, one gable or two
// to the street, a cupola behind a cornice, or a round-fronted bay under a cone.
const fzStationtavern: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form0 = (["eaves", "gable", "twins", "cupola", "bow", "front"] as const)[Mi(1, 6)], form = form0 === "twins" && w < 7 ? "gable" : form0, gh = 3.9 + M(2) * 0.35, fh = 2.95 + M(3) * 0.25, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh + 0.25, rec = 0.22;
  const joinery = [b.accent, b.trim, shade(b.accent, 0.8)][Mi(4, 3)], timber = M(5) < 0.5, round = M(6) < 0.45, W = FZ_WINS[[1, 0, 3, 2][Mi(7, 4)]], beams = (form === "gable" || form === "twins") && b.mat !== "brick" && M(8) < 0.7, dark = shade(b.trim, 0.55), bays = sbRound(w / 2.7, 2, 4);
  fzShell(K, y1, top, rec, 0, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    fzGround(K, F, { y1, c: joinery, mat: "stucco", rec, pitch: timber ? 1.55 : 2.4, pier: timber ? 0.24 : 0.4, end: 0.34, entry: "plain", panel: shade(joinery, 1.3), open: () => ({ crop: timber ? SB_STEEL : SB_TWO, tint: timber ? 0xffffff : 0xf0e0b0, sill: 1.05, head: 3.02, rise: round ? (timber ? 0.62 : 0.9) : 0 }) });
    { const m = s.mark(); sbQ(F, 0.12, L - 0.12, 0.014, SB_G + 3.2, y1 - 0.25, shade(joinery, 0.72)); fzFine(F, m); fzBar(F, 0, L, y1 - 0.2, y1 + 0.1, 0.4, shade(joinery, 1.15)); fzBrackets(F, 0.2, L - 0.2, sbRound(L / 1.6, 3, 8), y1 - 0.2, 0.4, 0.3, shade(joinery, 1.15), 0.2); }
    fzSkin(F, 0, L, y1, top, b.wall, b.mat); const ow = Math.min(3, w * 0.42), t = M(9) < 0.5 ? w * 0.29 : w * 0.71;
    if (form === "bow" && !side) {
      fzOriel(K, F, t, ow, y1 + 0.55, (top + 1 - y1 - 0.55) / up, up, M(10) < 0.5 ? b.trim : b.wall, W.col, 1, 3.1); const [a, e] = t < w / 2 ? [t + ow / 2 + 0.1, w - 0.2] : [0.2, t - ow / 2 - 0.1]; fzWins(K, F, a, e, sbRound((e - a) / 2.4, 1), y1, fh, up, W, 1.2);
    } else fzWins(K, F, 0.2, L - 0.2, side ? sbRound(L / 3.2, 2, 6) : bays, y1, fh, up, W, 1.15);
    if (beams) { const m = s.mark(), o = side ? 0.03 : 0.014; for (let i = 0; i <= bays; i++) { const x = fzClamp(L * i / bays, 0.12, L - 0.12); sbQ(F, x - 0.1, x + 0.1, o, y1 + 0.1, top, dark); } for (let f = 0; f <= up; f++) sbQ(F, 0.02, L - 0.02, o + 0.004, y1 + fh * f + 0.12, y1 + fh * f + 0.32, dark); fzFine(F, m); }
  }
  const F = sbFace(b, s, R, 0), deep = Math.min(b.d, 12), edge = M(11) < 0.6 ? stone : b.trim;
  if (form === "eaves") {
    const h = 2.6 + M(12), E = fzEaves(K, R, top, h, 0.84, K.roof); for (const q of fr) { const G = sbFace(b, s, R, q); fzBrackets(G, 0.25, G.L - 0.25, sbRound(G.L / 1.25, 4, 11), top - 0.2, 0.75, 0.74, edge, 0.18); }
    if (M(13) < 0.5) fzCupola(K, F, (E.e0 + E.e1) / 2, -E.m, top + h - 0.55, 1.7, 1.6, M(14) < 0.5 ? "point" : "bell", edge); else fzDormer(K, F, w * 0.5, top + 0.45, 2, 1.3, -0.35, E.m * 0.8, [1, 3, 0][Mi(15, 3)], edge, SB_FOUR); fzChimney(K, 0.02, b.d * 0.6, top + 1, h + 0.6); return;
  }
  if (form === "gable" || form === "twins") {
    const k = form === "twins" ? 2 : 1, gw = w / k, h = Math.min(5, gw * (k === 2 ? 0.8 : 0.62)), clip = k === 1 && M(12) < 0.45;
    const l: FzLine = Array.from({ length: k }, (_, i): FzLine => clip ? [[0.01, top], [w * 0.34, top + h * 0.72], [w * 0.66, top + h * 0.72], [w - 0.01, top]] : [[gw * i + (i ? 0 : 0.01), top], [gw * (i + 0.5), top + h], [gw * (i + 1) - (i === k - 1 ? 0.01 : 0), top]]).flatMap((p, i) => (i ? p.slice(1) : p));
    fzShed(K, F, l, top, b.d, 0.55, K.roof, b.wall, beams ? dark : edge); if (clip) { sbTri(F, [w * 0.34 - 0.04, 0.6, top + h * 0.72 + 0.03], [w * 0.66 + 0.04, 0.6, top + h * 0.72 + 0.03], [w / 2, -1.6, top + h * 1.12], [0, 1, 1], shade(K.roof, 1.06)); sbTri(F, [w * 0.34 - 0.04, -b.d, top + h * 0.72 + 0.03], [w * 0.66 + 0.04, -b.d, top + h * 0.72 + 0.03], [w / 2, -b.d, top + h * 1.12], [0, -1, 0], shade(b.wall, 0.85)); for (const d of [-1, 1]) sbSlope(F, [w / 2 + d * (w * 0.16 + 0.04), 0.6, top + h * 0.72 + 0.03], [w / 2, -1.6, top + h * 1.12], [w / 2, -b.d, top + h * 1.12], [w / 2 + d * (w * 0.16 + 0.04), -b.d, top + h * 0.72 + 0.03], [d, 0, 1], K.roof); }
    for (let i = 0; i < k; i++) { const t = gw * (i + 0.5); fzPane(K, F, t, top + (k === 2 ? 0.25 : 0.4), k === 2 ? 0.85 : 1.5, k === 2 ? h * 0.33 : Math.min(1.6, h * 0.42), k === 2 ? W : FZ_WINS[1]); if (beams) { const m = s.mark(); for (const d of [-1, 1]) sbSlope(F, [t + d * gw * 0.36, 0.016, top + 0.05], [t + d * (gw * 0.36 - 0.24), 0.016, top + 0.05], [t + d * gw * 0.16, 0.016, top + h * 0.6], [t + d * Math.min(gw * 0.16 + 0.2, gw * 0.19), 0.016, top + h * 0.6], [0, 1, 0], dark); fzFine(F, m); } }
    fzBar(F, 0, w, top - 0.1, top + 0.12, 0.1, edge, 0, "ftu"); if (k === 1) fzBrackets(F, 0.25, w - 0.25, 2, top + 0.02, 0.7, 0.5, edge, 0.2); fzChimney(K, M(13) < 0.5 ? 0 : 1, deep * 0.45, top + 0.3, h * 1.05); return;
  }
  if (form === "front") {   // a shaped front standing up before a pitched roof
    const h = Math.min(3.4, w * 0.36), shape = (["curve", "step", "round"] as const)[Mi(12, 3)], a = w * 0.12, e = w - a, l = fzLine(shape, a, e, top + 0.75, h); fzCrest(F, [[0.02, top + 0.75], [a, top + 0.75], ...l, [e, top + 0.75], [w - 0.02, top + 0.75]], top - 0.02, b.wall, edge, 0.35); fzBar(F, 0, w, top + 0.05, top + 0.32, 0.26, edge); fzBrackets(F, 0.3, w - 0.3, sbRound(w / 1.2, 4, 9), top + 0.05, 0.45, 0.24, edge);
    fzRound(F, w / 2, top + 0.75 + h * 0.5, 0.42, 0.03, edge); fzEaves({ ...K, fr: [] }, { ...R, n0: R.n0 + 0.33 }, top, 2.3, 0, K.roof); for (const q of fr) if (q) { const G = sbFace(b, s, R, q); fzBar(G, 0.4, G.L, top - 0.2, top + 0.06, 0.2, edge); } fzChimney(K, 0.02, b.d * 0.55, top + 0.8, 2.6); return;
  }
  for (const q of fr) { const G = sbFace(b, s, R, q); avCornice(G, top + 0.5, 0.95, 0.7, edge); fzBrackets(G, 0.25, G.L - 0.25, sbRound(G.L / 0.95, 5, 13), top + 0.1, 0.6, 0.62, edge, 0.18); }
  if (form === "cupola") {   // a square lantern over a hipped roof behind the cornice
    const m = Math.min(w, 8) / 2, h = 1.9, c = fr.includes(1) ? 1.5 : fr.includes(2) ? w - 1.5 : w / 2, corner = fr.length > 1 && M(13) < 0.6; sbBody(b, s, sbBehind(b, R, 0.06), top, top + 0.5, b.wall, []); fzEaves({ ...K, fr: [] }, R, top + 0.5, h, 0, K.roof);
    fzCupola(K, F, corner ? c : w / 2, corner ? -1.5 : -Math.max(1.6, m * 0.55), top + 0.45, corner ? 2.2 : 1.7, corner ? 2.2 : 2.5, (["bell", "point", "dome", "onion"] as const)[Mi(14, 4)], edge, 0x2f3c4a);
  } else { sbBody(b, s, sbBehind(b, R, 0.06), top, top + 0.5, b.wall, []); fzFlatRoof(K, top + 0.5, -0.04, { ph: 0.35 }); }
};

// ---- produce merchants' houses -------------------------------------------------------------------------------------------
// A merchant's house: wide openings under a flat iron canopy on rods, and a stack of loading doors under a hoist beam. The model picks where the stack
// stands, what it ends in, and whether the wall round it is plain, in piers, in one tall arch or striped.
const fzCommissionhouse: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, gh = 4.75 + M(1) * 0.3, fh = 3.3 + M(2) * 0.3, y1 = SB_G + gh, wall = (["plain", "piers", "tall", "striped"] as const)[Mi(3, 4)], head = (["gablet", "wide", "steep", "step", "eave"] as const)[Mi(4, 5)], attic = head === "steep" && b.floors > 3 ? 1 : 0;
  const up = b.floors - 1 - attic, top = y1 + up * fh, rec = 0.34, dk = shade(b.wall, 0.78), light = M(5) < 0.6 ? stone : dk, two = w > 11 && M(6) < 0.6, half = 0.95, at = two ? [w * 0.27, w * 0.73] : [head === "wide" ? w / 2 : [w / 2, Math.max(1.7, w * 0.27), Math.min(w - 1.7, w * 0.73)][Mi(7, 3)]], iron = [SB_IRON, shade(b.trim, 0.7), shade(b.accent, 0.8)][Mi(8, 3)], W = M(9) < 0.5 ? FZ_MILLWIN : FZ_WINS[1];
  const yh = top + (head === "eave" || head === "steep" ? 0.2 : 0.35); fzShell(K, y1, yh, rec, 0.16, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, arch = M(10) < 0.45;
    fzGround(K, F, { y1, c: M(11) < 0.4 ? stone : b.wall, mat: b.mat, rec, pitch: 3.3, pier: 0.5, entry: "plain", open: (i, n, g) => (b.shop || side ? { crop: i % 2 && !side ? sbOldShop(b.shop) : sbShopGlass(b.shop + g), sill: 0.35, head: 3.3, rise: arch ? 0.45 : 0 } : { crop: (i + g) % 2 ? SB_STEEL : fzLoad(Mi(12, 3)), sill: (i + g) % 2 ? 0.9 : 0, head: 3.3, rise: arch ? 0.45 : 0 }) });
    // The canopy: a thin iron sheet, its edge, and the rods it hangs on.
    const yc = SB_LOW + 0.06, out = Math.min(fr.length > 1 ? 0.84 : 1.2, F.high), k = sbRound(L / 2.8, 2, 6); fzBar(F, 0, L, yc, yc + 0.22, out, iron); { const m = s.mark(); for (let i = 0; i < k; i++) { const t = 0.4 + (L - 0.8) * i / (k - 1); sbSlope(F, [t - 0.03, out - 0.06, yc + 0.2], [t + 0.03, out - 0.06, yc + 0.2], [t + 0.03, 0.02, y1 + 0.35], [t - 0.03, 0.02, y1 + 0.35], [0, 1, 1], iron); } fzFine(F, m); }
    const st = side ? [] : at, holes = (f: number): FzHole[] => st.map((t) => ({ t0: t - half, t1: t + half, y0: y1 + fh * f + 0.2, y1: y1 + fh * f + 2.75, rise: 0.36, crop: fzLoad(Mi(12, 3)) }));
    for (let f = 0; f < up; f++) fzHoles(F, 0, L, y1 + fh * f, y1 + fh * (f + 1), holes(f), b.wall, b.mat, 0.16);
    if (wall === "striped") for (let f = 0; f < up; f++) for (const [a, e] of [[0.02, (st[0] ?? L + half) - half], ...(st.length ? st.map((t, i) => [t + half, (st[i + 1] ?? L - 0.02 + half) - half]) : [])]) if (e - a > 0.1) sbQ(F, a, e, 0.014, y1 + fh * f + 0.1, y1 + fh * f + 0.62, light);
    for (const t of st) {
      const m = s.mark(); for (let f = 0; f < up; f++) { fzRing(F, t, y1 + fh * f + 2.39, half, 0.36, 0.26, light); sbBar(F, t - half - 0.15, t + half + 0.15, y1 + fh * f + 0.05, y1 + fh * f + 0.2, 0.3, iron, 0, "ftu"); }
      const yb = top - 0.12, e = Math.min(1.1, F.high); sbBar(F, t - 0.11, t + 0.11, yb, yb + 0.24, e, SB_IRON, 0, "fetu"); const [x, z] = sbPt(F, t, e - 0.14); s.tubeSeg(x, yb - 0.8, z, 0.035, 1.6, 0x9a8a68, 3); fzFine(F, m);
      if (wall === "tall") { const x0 = half + 0.4; fzBar(F, t - x0 - 0.3, t - x0, y1 + 0.1, top - 0.6, 0.18, light, 0, "fe"); fzBar(F, t + x0, t + x0 + 0.3, y1 + 0.1, top - 0.6, 0.18, light, 0, "fe"); }
    }
    const g = wall === "tall" ? 0.8 : 0.25, seg = st.length ? [[0.2, st[0] - half - g], ...(st[1] ? [[st[0] + half + g, st[1] - half - g]] : []), [st[st.length - 1] + half + g, L - 0.2]] : [[0.2, L - 0.2]];
    for (const [a, e] of seg) if (e - a > 1.2) fzWins(K, F, a, e, sbRound((e - a) / 2.3, 1), y1, fh, up, W, 1.3, b.wall, light);
    if (wall === "piers") { const E = [0.3, ...st.flatMap((t) => [t - half - 0.28, t + half + 0.28]), L - 0.3]; for (const t of E) if (t >= 0.29 && t <= L - 0.29) fzBar(F, t - 0.26, t + 0.26, y1, top, 0.13, dk, 0, "fe"); fzBar(F, 0, L, top - 0.5, top + 0.05, 0.13, dk, 0, "fu"); }
    if (head === "gablet" || head === "step") {
      const pts: FzLine = [[0.02, yh + 0.35]]; for (const t of st) { const g2 = head === "step" ? 1.75 : 1.6; pts.push([Math.max(0.03, t - g2), yh + 0.35], ...fzLine(head === "step" ? "step" : "gable", Math.max(0.03, t - g2), Math.min(L - 0.03, t + g2), yh + 0.35, head === "step" ? 1.9 : 1.7), [Math.min(L - 0.03, t + g2), yh + 0.35]); } pts.push([L - 0.02, yh + 0.35]);
      fzBar(F, 0, L, yh - 0.35, yh, 0.22, light); fzCrest(F, pts, yh - 0.02, b.wall, light); for (const t of st) fzRound(F, t, yh + 0.95, 0.3, 0.03, light);
    } else if (head !== "wide" || side) { avCornice(F, yh, 0.6, head === "eave" ? 0.3 : 0.45, light); }
  }
  const F = sbFace(b, s, R, 0);
  if (head === "wide") {   // the whole front ends in one gable
    const h = Math.min(5, w * 0.48), l = fzLine(M(13) < 0.6 ? "gable" : "gambrel", 0.01, w - 0.01, yh, h); fzShed(K, F, l, yh, b.d, 0.5, K.roof, b.wall, light); fzHoles(F, w / 2 - half - 0.02, w / 2 + half + 0.02, yh + 0.2, yh + Math.min(2.5, h * (1 - 1.94 / w) - 0.05), [], b.wall, b.mat, 0.1); sbPic(F, w / 2 - 0.85, w / 2 + 0.85, 0.034, yh + 0.2, yh + Math.min(2.3, h * 0.55), fzLoad(Mi(12, 3)), 0xffffff); for (const d of [-1, 1]) if (w > 8) fzPane(K, F, w / 2 + d * w * 0.22, yh + 0.55, 0.9, 1.1, W, light); fzBar(F, 0, w, yh - 0.1, yh + 0.14, 0.12, light, 0, "ftu"); return;
  }
  if (head === "steep") {   // a steep roof, and the stack goes on up through it
    const T = fzMansard(K, R, yh, M(13) < 0.5 ? "straight" : "kicked", 1.5, 3.5); for (const t of at) fzDormer(K, F, t, yh + 0.02, 2.3, 2.2, 0.06, 1.4, M(14) < 0.6 ? 1 : 3, b.wall, fzLoad(Mi(12, 3))); for (const q of fr) { const G = sbFace(b, s, R, q), k = sbRound(G.L / 3, 2, 5); for (let i = 0; i < k; i++) { const t = G.L * (i + 0.5) / k; if (q || at.every((x) => Math.abs(x - t) > 1.9)) fzDormer(K, G, t, yh + 0.4, 1.1, 1.5, -0.15, 1.4, 0, light); } } sbRoofTop(b, s, T, yh + 3.5, rnd, {}); return;
  }
  if (head === "eave") {   // a hipped roof on brackets, broken by a gable over the stack
    const h = 2.4 + M(13) * 0.8, E = fzEaves(K, R, yh, h, 0.8, K.roof); for (const q of fr) { const G = sbFace(b, s, R, q); fzBrackets(G, 0.25, G.L - 0.25, sbRound(G.L / 1.4, 4, 9), yh - 0.2, 0.7, 0.68, light, 0.2, q ? [] : at); }
    for (const t of at) { const g = Math.min(1.5, t - 0.05, w - t - 0.05); fzShed(K, F, [[t - g, yh + 0.9], [t, yh + 0.9 + g], [t + g, yh + 0.9]], yh - 0.1, E.m * 0.9, F.high - 0.03, shade(K.roof, 0.94), b.wall, light); sbPic(F, t - 0.6, t + 0.6, 0.03, yh + 0.48, yh + 0.15 + g, SB_STEEL, 0xffffff); } return;
  }
  fzFlatRoof(K, yh, 0.335, { ph: 0.33 });   // (its side walls end just under the crest they run into)
};

// ---- round-arched warehouses ---------------------------------------------------------------------------------------------
// Tall glass in a row of arches: `n` storeys from y0 between the edges E, in a wall that goes on from t0 to t1. `ring` colours the arch stones,
// and with `keep` a front of few arches has their round heads from afar too.
function fzArches(K: FzKit, F: SbFace, E: number[], y0: number, fh: number, n: number, pier: number, end: number, c: number, spc: number, ring: number, rec: number, glass: number, keep = true) {
  const k = E.length - 1, yt = y0 + fh * n - 0.25, H = Array.from({ length: k }, (_, i): FzHole => { const t0 = i ? E[i] + pier / 2 : end, t1 = i < k - 1 ? E[i + 1] - pier / 2 : F.L - end; return { t0, t1, y0: y0 + 0.45, y1: yt, rise: Math.min((t1 - t0) / 2, fh * 0.85, n * fh * 0.45) }; });
  H.forEach((h, i) => { sbStrip(F, h.t0, h.t1, -rec, y0, fh, n, glass, 4, 124, spc, K.cell + i); fzRing(F, (h.t0 + h.t1) / 2, h.y1 - h.rise, (h.t1 - h.t0) / 2, h.rise, Math.min(0.42, pier * 0.55), ring, 0.03, k > 4 ? 4 : 6); });
  fzHoles(F, 0, F.L, y0, y0 + fh * n, H, c, K.b.mat, rec, k > 4 ? 4 : 6, keep && k < 6 && !F.which);
}
// A corbel table: a band at the wall's head on a row of small blocks.
function fzCorbels(F: SbFace, y: number, h: number, c: number, c2: number, back = -0.3) { fzBar(F, 0, F.L, y, y + h, 0.3, c, back); avBack(F, y, y + h, shade(c, 0.8), back - 0.003); fzBrackets(F, 0.3, F.L - 0.3, sbRound(F.L / 1.2, 4, 12), y, 0.6, 0.28, c2, 0.4); }
// A great warehouse. The model picks one order of giant arches under small windows, two orders of them, corner pavilions under pyramids, or a gabled
// middle, and a corbelled head or a hipped roof with dormers.
const fzArchwarehouse: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form = (["giant", "tiers", "pavilions", "gabled"] as const)[Mi(1, 4)], hip = M(2) < (form === "pavilions" ? 0.5 : 0.68) ? 1 : 0, gh = 4.9 + M(3) * 0.4, fh = 3.45 + M(4) * 0.25, y1 = SB_G + gh, up = b.floors - 1 - hip, top = y1 + up * fh, rec = 0.5;
  const rock = b.mat === "stone" ? shade(b.wall, 0.82) : M(5) < 0.6 ? shade(stone, 0.86) : shade(b.wall, 0.72), ring = M(6) < 0.55 ? stone : shade(b.wall, 0.74), spc = [shade(b.wall, 0.6), shade(b.trim, 0.8), 0x4a4a46][Mi(7, 3)], glass = [FACADE.OFFICE, sbVar(FACADE.OFFICE, 2), sbVar(FACADE.OFFICE, 3)][Mi(8, 3)], pitch = 3.9 + M(9) * 2, low = M(10) < 0.6, yh = top + 0.9;
  fzShell(K, y1, yh, rec, rec, FACADE.BRICK, up);
  const pw = form === "pavilions" ? fzClamp(w * 0.2, 2.4, 4) : 0, slim: FzWin = M(11) < 0.6 ? { crop: SB_ARCHED, head: 5, col: FZ_WINS[2].col } : { crop: SB_SASH, head: 1, col: FZ_WINS[0].col };
  const small = (F: SbFace, t0: number, t1: number, y: number, k: number, h = fh - 1.3) => { const p = (t1 - t0) / k; for (let i = 0; i < k; i++) { sbPic(F, t0 + p * (i + 0.5) - Math.min(0.42, p * 0.34), t0 + p * (i + 0.5) + Math.min(0.42, p * 0.34), 0.03, y, y + h, slim.crop, ring, K.cell + i); } const m = s.mark(); sbQ(F, t0, t1, 0.02, y - 0.24, y - 0.04, ring); fzFine(F, m); };   // a group of narrow windows on one sill
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, k = side ? 0 : Mi(12, 3), E = fzEdges(F, side ? 5.2 : pitch, form === "pavilions" ? 0 : k, 2, 6), n = E.length - 1, group = (E[1] - E[0]) > 3.3 ? 3 : 2;
    fzGround(K, F, { y1, c: rock, mat: "stone", rec, pitch: low ? 3.7 : 4.4, pier: low ? 0.95 : 0.8, end: 1, entry: "stone", open: (i, m, g) => ({ crop: b.shop ? sbShopGlass(b.shop + g) : !side && (i + g) % 3 === 1 ? fzLoad(Mi(13, 3)) : SB_FOUR, sill: b.shop ? 0.4 : (i + g) % 3 === 1 && !side ? 0 : 0.7, head: low ? 3.95 : 3.6, rise: low ? 1.5 : 0 }) });
    { const m = s.mark(); for (let i = 0; i < 2; i++) sbQ(F, 0.02, L - 0.02, 0.014, y1 - 0.75 + i * 0.36, y1 - 0.55 + i * 0.36, shade(rock, i ? 1.12 : 0.88)); fzFine(F, m); } fzBar(F, 0, L, y1 - 0.02, y1 + 0.32, 0.24, ring);
    if (form === "pavilions" && !side) {
      const G = { ...F, L: L - 2 * pw, a: F.a + pw, c0: false, c1: false }, E2 = fzEdges(G, pitch, 0, 1, 4); fzArches(K, G, E2, y1, fh, up - 1, 0.8, 0.4, b.wall, spc, ring, rec, glass); fzSkin(G, 0, G.L, top - fh, yh, b.wall, b.mat); for (let i = 0; i + 1 < E2.length; i++) small(G, E2[i] + 0.35, E2[i + 1] - 0.35, top - fh + 0.75, 3);
      for (const [a, e] of [[0.022, pw], [L - pw, L - 0.022]]) { fzBar(F, a, e, y1 + 0.32, yh + 2.4, 0.2, b.wall, -rec - 0.06, "fe"); for (let f = 0; f < up; f++) { const m = (a + e) / 2; sbPic(F, m - 0.42, m + 0.42, 0.23, y1 + fh * f + 0.95, y1 + fh * f + 2.75, slim.crop, ring, K.cell + f); } const m = s.mark(); fzBar(F, a, e, yh + 0.2, yh + 0.5, 0.32, ring, 0.2, "ftu"); fzFine(F, m); }
    } else if (form === "tiers" && up > 2) {
      const n1 = Math.ceil(up / 2), n2 = up - n1, y2 = y1 + n1 * fh; fzArches(K, F, E, y1, fh, n1, 0.9, 0.95, b.wall, spc, ring, rec, glass); const E3 = n > 3 ? E : E.flatMap((e, i) => (i < n ? [e, (e + E[i + 1]) / 2] : [e])); fzArches(K, F, E3, y2, fh, n2, 0.55, 0.8, b.wall, spc, ring, rec, glass, false); fzBar(F, 0, L, y2 - 0.12, y2 + 0.26, 0.2, ring, 0, "ftu"); fzSkin(F, 0, L, top, yh, b.wall, b.mat);
    } else {
      const n1 = Math.max(1, up - 1); fzArches(K, F, E, y1, fh, n1, 0.95, 1.05, b.wall, spc, ring, rec, glass); const m = s.mark(); fzSkin(F, 0, L, y1 + n1 * fh, yh, b.wall, b.mat); if (up > 1) { fzBar(F, 0, L, top - fh + 0.05, top - fh + 0.38, 0.18, ring, 0, "ftu"); for (let i = 0; i < n; i++) small(F, Math.max(E[i], 0.6) + 0.3, Math.min(E[i + 1], L - 0.6) - 0.3, top - fh + 0.95, group); } if (side) { fzFine(F, m); fzAfar(F, rec + 0.03, y1 + n1 * fh, fh, 1, slim.col[0], b.wall, n * group, K.cell); }
    }
    if (hip) { avCornice(F, yh, 0.8, 0.6, ring); fzBrackets(F, 0.4, L - 0.4, sbRound(L / 1.5, 4, 10), yh - 0.34, 0.5, 0.45, ring); } else fzCorbels(F, yh - 0.3, 0.95, b.wall, ring, -rec - 0.07);
    if (form === "gabled") {   // the middle bays go up into one gable
      const g = side ? 0 : Math.min(L * 0.3, 4.6), h = hip ? Math.min(g * 1.05, 2.55) : g * 1.05;   // (its ridge ends in the steep roof, or short of the stair house on a flat one)
      if (g) { const m = L / 2; fzShed(K, F, [[m - g, yh + 0.65], [m, yh + 0.65 + h], [m + g, yh + 0.65]], yh - 0.3, hip ? 2.6 : 5.5, 0.34, K.roof, b.wall, ring); fzRound(F, m, yh + 0.55 + h * 0.42, Math.min(1.1, g * 0.27), 0.04, ring); const m1 = s.mark(); for (const d of [-1, 1]) if (g > 3) sbPic(F, m + d * g * 0.5 - 0.3, m + d * g * 0.5 + 0.3, 0.03, yh + 0.5, yh + 1.8, slim.crop, ring); fzFine(F, m1); }
    }
  }
  const F = sbFace(b, s, R, 0), T = hip ? fzMansard(K, R, yh, M(14) < 0.5 ? "kicked" : "straight", 2.07, 3.4, ring) : null;
  if (T) { const kind = [1, 3, 4, 2][Mi(15, 4)]; for (const q of fr) { const G = sbFace(b, s, R, q), k = sbRound((G.L - (q ? 0 : 2 * pw)) / 3.8, 1, 5), lo = pw && !q ? pw : G.c0 ? Math.max(1.1, pw) : 0, hi = G.L - (pw && !q ? pw : G.c1 ? 1.1 : 0); for (let i = 0; i < k; i++) { const t = lo + (hi - lo) * (i + 0.5) / k; if (form !== "gabled" || q || Math.abs(t - G.L / 2) > Math.min(G.L * 0.3, 4.6) + 0.9) fzDormer(K, G, t, yh + 0.35, 1.6, 1.75, -0.2, 1.9, kind, ring); } } sbRoofTop(b, s, T, yh + 3.4, rnd, { units: 1 }); } else fzFlatRoof(K, yh, rec, { house: true, tank: true, ph: 0.6, units: form === "gabled" ? 0 : 1 });
  if (pw) for (const a of [R.a0 + 0.02, R.a1 - pw - 0.02]) { const P: SbRect = { a0: a, a1: a + pw, n0: R.n0 - 0.18, n1: R.n0 + pw }; sbBlock(b, s, P.a0, P.a1, R.n0 + 0.02, P.n1, yh, yh + 2.4, b.wall); sbHip(b, s, P, yh + 2.4, pw * (1.1 + M(16) * 0.5), K.roof); fzRound(F, a - R.a0 + pw / 2, yh + 1.45, 0.42, 0.21, ring); const m = s.mark(); fzBar(F, a - R.a0, a - R.a0 + pw, yh + 2.15, yh + 2.42, 0.4, ring, 0, "fu"); fzFine(F, m); }
};

// ---- freight sheds on the street -------------------------------------------------------------------------------------------
// A long low railway shed: a row of wide arched doors under a deep roof on brackets. The model picks a clerestory along the ridge, cupolas, a stepped
// gable in the middle, a gable at each end, or a bowed roof behind a low front.
const fzFreighthouse: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form = (["monitor", "cupola", "stepped", "ends", "bowed"] as const)[Mi(1, 5)], gh = 4.7 + M(2) * 0.5, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * 2.9, rec = 0.36, ring = M(3) < 0.6 ? stone : shade(b.wall, 0.72), doors = Mi(4, 4), pitch = 3.7 + M(5) * 1.2, arch = M(6) < 0.7, low = M(7) < 0.35 ? shade(stone, 0.9) : b.wall, mid = w / 2, edge = M(8) < 0.5 ? stone : b.trim, h = 2.9 + Math.min(1.6, b.d * 0.06) + M(9) * 0.6;
  const hw = form === "stepped" ? Math.min(3.9, w * 0.2) : Math.min(3, w * 0.15), gables = (form === "stepped" ? [mid] : form === "ends" ? [0.16 * w, 0.84 * w] : []).map((t): [number, number] => [Math.max(0.02, t - hw), Math.min(w - 0.02, t + hw)]);   // (where the front's gables stand, 0.14 before the wall)
  fzShell(K, y1, top, rec, 0.02, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    fzGround(K, F, { y1, c: low, mat: low === b.wall ? b.mat : "stone", rec, pitch, pier: 0.95, end: 0.8, entry: "plain", open: (i, n, g) => ({ crop: b.shop && (i + g) % 3 !== 2 ? sbShopGlass(b.shop + i) : (i + g + Mi(10, 2)) % 2 || side ? SB_FOUR : fzLoad(doors), sill: b.shop ? 0.3 : (i + g + Mi(10, 2)) % 2 || side ? 0.6 : 0, head: gh - 1.1, rise: arch ? 1.35 : 0.4 }) });
    { const m = s.mark(), n = sbRound(L / pitch, 2, 8); fzBar(F, 0, L, y1 - 0.75, y1 - 0.5, 0.1, ring, 0, "ftu"); sbQ(F, 0.02, L - 0.02, 0.012, y1 - 0.5, y1 - 0.02, low); fzFine(F, m); if (up) { fzSkin(F, 0, L, y1, top, b.wall, b.mat); const wide = M(11) < 0.5, wins = (G: SbFace, t0: number, t1: number, k: number) => fzWins(K, G, t0, t1, k, y1 - 0.1, 2.9, 1, FZ_MILLWIN, wide ? 1.9 : 1.1, b.wall, ring);
      if (side || !gables.length) wins(F, 0.3, L - 0.3, n * (wide ? 1 : 2)); else { let at = 0.3; for (const [a, e] of [...gables, [L - 0.3, L]]) { if (a - at > 1.3) wins(F, at, a, sbRound((a - at) / (wide ? pitch : pitch / 2), 1)); at = e; } for (const [a, e] of gables) wins({ ...F, n: F.n - 0.14 }, a, e, e - a > 4.5 ? 2 : 1); } } }
    if (form !== "bowed") fzBrackets(F, 0.3, L - 0.3, sbRound(L / (1.9 + M(12) * 0.8), 4, 12), top - 0.2, 0.95, 0.82, edge, 0.2);
  }
  const F = sbFace(b, s, R, 0);
  if (form === "bowed") {   // the ends of one or two barrels behind the front's low arches
    const k = w > 19 ? 2 : 1, bw = w / k, bh = Math.min(3.4, bw * 0.24), l = Array.from({ length: k }, (_, i) => fzLine("round", bw * i + 0.01, bw * (i + 1) - 0.01, top + 0.35, bh)).flat(); sbBody(b, s, R, top, top + 0.35, b.wall, [0], 0.02); sbQ(F, 0.015, w - 0.015, 0, top, top + 0.36, b.wall); fzShed(K, F, l, top + 0.34, b.d, 0.4, b.roof, b.wall, edge);
    for (let i = 0; i < k; i++) { const t = bw * (i + 0.5), n = 5, p = bw * 0.62 / n; for (let j = 0; j < n; j++) { const x = t + (j - 2) * p, hh = bh * (0.72 - Math.abs(j - 2) * 0.13); sbPic(F, x - p * 0.4, x + p * 0.4, 0.03, top + 0.5, top + 0.42 + hh, SB_STEEL, 0xffffff, j); } } fzBar(F, 0, w, top + 0.1, top + 0.36, 0.14, ring, 0, "ftu"); return;
  }
  const E = fzEaves(K, R, top, h, 0.84, b.roof), slope = (o: number) => top + h * (0.84 + o) / (0.84 + E.m);   // (the roof's height `o` behind the wall)
  if (form === "monitor") {   // a glazed clerestory along the ridge under a roof of its own
    const a = E.e0 + w * 0.07, z = E.e1 - w * 0.07, d = Math.min(1.7, E.m * 0.4), y0 = slope(E.m - d) - 0.1, y2 = top + h + 0.95, G = { ...sbFace(b, s, { ...R, a0: R.a0 + a, a1: R.a0 + z, n0: R.n0 + E.m - d, n1: R.n0 + E.m + d }, 0), high: 0.5 };
    sbBlock(b, s, R.a0 + a, R.a0 + z, R.n0 + E.m - d, R.n0 + E.m + d, y0, y2, edge); const n = sbRound((z - a) / 3, 2, 6); for (let i = 0; i < n; i++) sbPic(G, G.L * (i + 0.08) / n, G.L * (i + 0.92) / n, 0.02, y2 - 1.05, y2 - 0.18, SB_FOUR, 0xffffff, i);
    sbSlope(G, [-0.3, 0.4, y2], [G.L + 0.3, 0.4, y2], [G.L + 0.3, -d, y2 + 0.85], [-0.3, -d, y2 + 0.85], [0, 1, 1], b.roof); sbSlope(G, [-0.3, -2 * d - 0.4, y2], [G.L + 0.3, -2 * d - 0.4, y2], [G.L + 0.3, -d, y2 + 0.85], [-0.3, -d, y2 + 0.85], [0, -1, 1], b.roof); for (const [t, k] of [[-0.28, -1], [G.L + 0.28, 1]]) sbTri(G, [t, 0.4, y2], [t, -2 * d - 0.4, y2], [t, -d, y2 + 0.85], [k, 0, 0], edge);
  } else if (form === "cupola") { const n = w > 20 ? 3 : w > 15 && M(13) < 0.5 ? 2 : 1, kind = (["point", "dome", "bell"] as const)[Mi(14, 3)]; for (let i = 0; i < n; i++) { const big = n === 1 || (n === 3 && i === 1); fzCupola(K, F, E.e0 + (E.e1 - E.e0) * (i + 0.5) / n, -E.m, top + h - 0.6, big ? 2.4 : 1.6, big ? 2.4 : 1.7, kind, edge); } }
  else {   // gables through the eaves
    const o = 0.14;
    for (const [a, e] of gables) {
      const m = (a + e) / 2, gt = top + (form === "stepped" ? 0.2 : 0.5), gh2 = (e - a) * (form === "stepped" ? 0.62 : 0.55); fzBar(F, a, e, y1 - 0.02, gt, o, b.wall, 0, "fe");
      if (form === "stepped") { fzCrest(F, fzLine((["step", "curve", "step"] as const)[Mi(13, 3)], a, e, gt, gh2), gt - 0.02, b.wall, ring, 0.4, o); sbSlope(F, [a + 0.3, 0, gt], [m, 0, gt + gh2 * 0.8], [m, -E.m, gt + gh2 * 0.8], [a + 0.3, -E.m, gt], [-1, 0, 1], b.roof); sbSlope(F, [e - 0.3, 0, gt], [m, 0, gt + gh2 * 0.8], [m, -E.m, gt + gh2 * 0.8], [e - 0.3, -E.m, gt], [1, 0, 1], b.roof); }
      else fzShed(K, F, [[a, gt], [m, gt + gh2], [e, gt]], gt - 0.02, E.m, Math.min(0.84, F.high - 0.03), b.roof, b.wall, edge);
      if (form !== "stepped") sbQ(F, a, e, o, gt - 0.03, gt + 0.05, b.wall); const r = Math.min(0.75, (e - a) * 0.15); fzRound(F, m, gt + gh2 * 0.36, r, form === "stepped" ? 0.17 : 0.03, ring);
    }
  }
};

// ---- warehouses made into homes ---------------------------------------------------------------------------------------------
// A balcony hung on a wall: its floor, a sheet of glass or iron bars before it, and its ends. A glass end is seen from inside too.
function fzBalcony(F: SbFace, t: number, w: number, y: number, c: number, glass: boolean, back = 0) {
  const e = Math.min(1.1, F.high - 0.02), m = F.s.mark(); sbBar(F, t - w / 2, t + w / 2, y - 0.14, y, e, c, back, "fetu"); const col = glass ? 0x9fb8bc : c;
  if (glass) sbQ(F, t - w / 2, t + w / 2, e - 0.02, y + 0.08, y + 0.98, col); else { sbQ(F, t - w / 2, t + w / 2, e - 0.02, y + 0.9, y + 0.98, c); for (let i = 0; i <= 4; i++) { const x = t - w / 2 + (w - 0.05) * i / 4; sbQ(F, x, x + 0.05, e - 0.02, y, y + 0.9, c); } }
  for (const [x, d] of [[t - w / 2, -1], [t + w / 2, 1]]) { sbWall(F, x, back, x, e - 0.02, d, 0, y + (glass ? 0.08 : 0.86), y + 0.98, col); if (glass) sbWall(F, x - d * 0.012, back, x - d * 0.012, e - 0.02, -d, 0, y + 0.08, y + 0.98, shade(col, 0.9)); } fzFine(F, m);
}
// An old warehouse with new glass in its openings, balconies hung on it, and a storey or two on top, set back from the front. The model picks the old wall
// (tall arches, low arches floor by floor, or broad openings in a frame), where the balconies hang, and the new top.
const fzFreightlofts: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, set = b.floors > 5 && M(1) < 0.6 ? 2 : 1, gh = 4.5 + M(2) * 0.4, fh = 3.35 + M(3) * 0.2, up = b.floors - 1 - set, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.42, old = (["tall", up > 3 ? "frame" : "low", "frame", "low"] as const)[Mi(4, up > 3 ? 3 : 4)], crown = (["vault", "glass", "steep", "houses", "wing"] as const)[Mi(5, 5)], hang = Mi(6, 3), ring = M(7) < 0.5 ? stone : shade(b.wall, 0.74), steel = [0x2e3336, shade(b.trim, 0.8), 0x5a4a3c][Mi(8, 3)], clear = M(9) < 0.6, pitch = (old === "low" ? 4.4 : 3.7) + M(10) * 1.4, G2 = [SB_TWO, SB_THREE, SB_GLASS][Mi(11, 3)];
  fzShell(K, y1, top, rec, rec, FACADE.BRICK, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, E = fzEdges(F, side ? 5 : pitch, side ? 0 : Mi(12, 3), 2, old === "low" ? (up > 3 ? 4 : 5) : 6), n = E.length - 1;
    fzGround(K, F, { y1, c: M(13) < 0.45 ? shade(stone, 0.9) : b.wall, mat: b.mat, rec, pitch: 3.8, pier: 0.75, entry: "glass", open: (i, m, g) => ({ crop: b.shop ? sbShopGlass(b.shop + g) : G2, sill: b.shop ? 0.2 : 0.5, head: 3.5, rise: old === "frame" ? 0 : old === "tall" ? 1.2 : 0.45 }) }); fzBar(F, 0, L, y1 - 0.12, y1 + 0.2, 0.16, ring, 0, "ftu");
    const mw = s.mark(), bal = (i: number) => !side && (hang === 0 ? i === (n > 2 ? 1 : 0) || (n > 4 && i === n - 2) : hang === 1 ? i === 0 || i === n - 1 : i === n >> 1);
    if (old === "tall") fzArches(K, F, E, y1, fh, up, 0.9, 0.9, b.wall, steel, ring, rec, sbVar(FACADE.OFFICE, 3)); else if (old === "frame") {   // piers from top to bottom, with a panel under each window
      const pc = M(16) < 0.5 ? shade(b.wall, 0.74) : steel;
      for (let f = 0; f < up; f++) { const y = y1 + fh * f; sbQ(F, 0.4, L - 0.4, -0.2, y, y + 0.72, pc); for (let i = 0; i < n; i++) sbPic(F, i ? E[i] : 0.5, i < n - 1 ? E[i + 1] : L - 0.5, -rec, y + 0.72, y + fh, G2, 0xffffff, K.cell + i, f); const m = s.mark(); sbFlat(F, 0.4, L - 0.4, -rec, -0.2, y + 0.72, shade(pc, 1.15)); fzFine(F, m); }
      for (let i = 0; i <= n; i++) { const pw = i === 0 || i === n ? 0.9 : 0.62, a = i === 0 ? 0 : i === n ? L - pw : E[i] - pw / 2; fzBar(F, a, a + pw, y1, top, 0, b.wall, -rec, "fe"); if (i && i < n) { const m = s.mark(); fzBar(F, a - 0.1, a + pw + 0.1, top - 0.42, top - 0.1, 0.08, ring, 0, "fu"); fzFine(F, m); } }
    } else if (side) { fzSkin(F, 0, L, y1, top, b.wall, b.mat); fzWins(K, F, 0.4, L - 0.4, n + 1, y1, fh, up, { ...FZ_MILLWIN, col: [FACADE.VICT_MILL, 14, 114, 2.9] }, 2.9, b.wall, ring); }
    else for (let f = 0; f < up; f++) {
      const y = y1 + fh * f, H = Array.from({ length: n }, (_, i): FzHole => ({ t0: i ? E[i] + 0.45 : 0.8, t1: i < n - 1 ? E[i + 1] - 0.45 : L - 0.8, y0: y + (bal(i) ? 0.25 : 0.75), y1: y + fh - 0.4, rise: 0.5, crop: G2, cell: K.cell + i + f * 5 })); fzHoles(F, 0, L, y, y + fh, H, b.wall, b.mat, rec, 4);
      const m = s.mark(); if (n * up < 12 || f === up - 1) for (const h of H) fzRing(F, (h.t0 + h.t1) / 2, h.y1 - 0.5, (h.t1 - h.t0) / 2, 0.5, 0.26, ring); fzFine(F, m);
    }
    if (side && old !== "tall") { fzFine(F, mw); fzAfar(F, rec + 0.03, y1, fh, up, old === "frame" ? G2[0] : FACADE.VICT_MILL, b.wall, old === "frame" ? n : n + 1, K.cell); }
    // A front of many bays hangs balconies on every other floor only.
    if (!side) for (let f = 0; f < up; f += n * up > 11 ? 2 : 1) for (let i = 0; i < n; i++) if (bal(i)) fzBalcony(F, (E[i] + E[i + 1]) / 2, Math.min(3.2, (E[i + 1] - E[i]) * 0.78), y1 + fh * f + 0.24, steel, clear, old === "tall" ? 0.01 - rec : old === "frame" ? -0.21 : 0);   // (its floor runs back to a tall arch's glass, or to the panel in a frame)
    avLid(F, top + 0.01, rec, b.wall); if (M(14) < 0.5) { avBack(F, top, top + 0.75, shade(b.wall, 0.8), -0.3); fzSkin(F, 0, L, top, top + 0.55, b.wall, b.mat); fzCorbels(F, top + 0.1, 0.65, b.wall, ring); } else { avCornice(F, top + 0.6, 0.75, 0.45, ring); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.3, b.wall); fzWall0(F, top, 0.6, b.wall); }
  }
  // The new top.
  const f0 = b.flank[0] !== "party" ? 1.5 : 0.02, f1 = b.flank[1] !== "party" ? 1.5 : 0.02, m0 = s.mark(); sbRoof(b, s, sbBehind(b, R, rec + 0.07), top, 0, b.wall); s.fineFrom(m0 + 6);
  const T: SbRect = { a0: R.a0 + f0, a1: R.a1 - f1, n0: R.n0 + 1.9 + M(15) * 0.6, n1: R.n1 - 0.5 }, tw = T.a1 - T.a0, F = sbFace(b, s, T, 0), fs = [0, ...(f0 > 1 ? [1] : []), ...(f1 > 1 ? [2] : [])], cop = K.roof, hb = crown === "steep" || crown === "houses" || crown === "vault" ? (set - 1) * 3.1 + 0.9 : set * 3.1, y = top + hb; F.c0 = f0 > 1; F.c1 = f1 > 1;
  const full = Math.round(hb / 3.1 - 0.29), ym = top + full * 3.1; if (full) sbBody(b, s, T, top, ym, shade(cop, 0.8), fs, 0.05, FACADE.PUNCHED, full); if (y > ym + 0.1) sbBody(b, s, T, ym, y, shade(cop, 0.8), fs, 0.05);   // (whole storeys have windows at the back, and what is over them has none)
  const band = (Q: SbFace, y0: number, y2: number, c = steel) => { const n = sbRound(Q.L / 3, 2, 8), h = (y2 - y0); sbQ(Q, 0, Q.L, 0, y0, y2, c); for (let f = 0; f < Math.max(1, Math.round(h / 3.1)); f++) sbQ(Q, 0.25, Q.L - 0.25, 0.02, y0 + 3.1 * f + 0.2, Math.min(y2 - 0.15, y0 + 3.1 * f + 2.75), 0xffffff, G2[0], K.cell, n, 1 - 104 / 128, 88 / 128); };
  for (const q of fs) { const Q = sbFace(b, s, T, q); if (q) fzEnds(Q, top, y, 0.05, shade(cop, 0.8)); if (hb > 2) band(Q, top, y); else { sbQ(Q, 0, Q.L, 0, top, y, cop); } }
  if (crown === "vault") { const k = tw > 15 ? 2 : 1, bw = tw / k, h = Math.min(4, bw * 0.4), l = Array.from({ length: k }, (_, i) => fzLine("round", bw * i + 0.01, bw * (i + 1) - 0.01, y, h)).flat(); fzShed(K, F, l, y, T.n1 - T.n0, 0.7, cop, shade(cop, 0.72), shade(cop, 0.85)); for (let i = 0; i < k; i++) for (let j = 0; j < 4; j++) { const p = bw * 0.7 / 4, x = bw * (i + 0.5) + (j - 1.5) * p; sbPic(F, x - p * 0.45, x + p * 0.45, 0.03, y - 0.6, y + h * (j === 1 || j === 2 ? 0.86 : 0.66), SB_GLASS4, 0xffffff, j); } }
  else if (crown === "houses") { const k = sbRound(tw / 4.4, 2, 5), bw = tw / k, h = bw * 0.62, l: FzLine = [[0.01, y + 1.5]]; for (let i = 0; i < k; i++) l.push([bw * (i + 0.5), y + 1.5 + h], [bw * (i + 1) - (i === k - 1 ? 0.01 : 0), y + 1.5]); fzShed(K, F, l, y, T.n1 - T.n0, 0.25, cop, shade(cop, 0.88), shade(cop, 0.75)); for (let i = 0; i < k; i++) sbPic(F, bw * (i + 0.5) - bw * 0.3, bw * (i + 0.5) + bw * 0.3, 0.03, y - 0.6, y + 1.7, SB_TWO, 0xffffff, i); }
  else if (crown === "steep") { const U = fzMansard({ ...K, fr: fs, b: { ...b, wall: cop, flank: [f0 > 1 ? "street" : "party", f1 > 1 ? "street" : "party"] } }, T, y, "straight", 1.1, 3, shade(cop, 0.7)), k = sbRound(tw / 3.6, 2, 6), lo = F.c0 ? 0.5 : 0, hi = tw - (F.c1 ? 0.5 : 0); for (let i = 0; i < k; i++) fzDormer(K, F, lo + (hi - lo) * (i + 0.5) / k, y + 0.1, 1.9, 2.3, 0.05, 1, 0, shade(cop, 0.8), SB_TWO); sbRoofTop(b, s, U, y + 3, rnd, { units: 1 }); }
  else {   // a glass storey under a thin flat roof, or under one that tips up to the street
    const o = 1.1, u = crown === "wing" ? 1.7 : 0.25, a = f0 > 1 ? -o : 0.01, z = f1 > 1 ? tw + o : tw - 0.01, D = T.n1 - T.n0; if (crown === "wing") { const up = 0.24 + (u - 0.13) * D / (D + o);   // (as high as the roof is over the front wall)
      sbSlope(F, [0.01, 0.01, y], [tw - 0.01, 0.01, y], [tw - 0.01, 0.01, y + up], [0.01, 0.01, y + up], [0, 1, 0], shade(cop, 0.7)); sbPic(F, 0.3, tw - 0.3, 0.03, y - 0.1, y + u * 0.8, SB_GLASS, 0xffffff, 3); for (const [t, d] of [[0.01, -1], [tw - 0.01, 1]]) sbSlope(F, [t, 0, y], [t, -D, y], [t, -D, y + 0.24], [t, 0, y + up], [d, 0, 0], shade(cop, 0.72)); }
    sbSlope(F, [a, o, y + u + (crown === "wing" ? 0.12 : 0)], [z, o, y + u + (crown === "wing" ? 0.12 : 0)], [z, -D, y + 0.25], [a, -D, y + 0.25], [0, 0, 1], b.roof); const m = s.mark(); sbSlope(F, [a, o, y + u - 0.15], [z, o, y + u - 0.15], [z, -D, y + 0.08], [a, -D, y + 0.08], [0, 0, -1], shade(cop, 0.6)); fzFine(F, m); sbQ(F, a, z, o + 0.01, y + u - 0.16, y + u + 0.14, cop); sbWall(F, a, -D, z, -D, 0, -1, y, y + 0.25, shade(cop, 0.8)); if (crown === "glass") for (const [t, d] of [[a, -1], [z, 1]]) sbWall(F, t, -D, t, o, d, 0, y + u - 0.16, y + u, cop); }
};
function fzWall0(F: SbFace, y: number, h: number, c: number) { const m = F.s.mark(); sbWall(F, F.c0 ? 0.3 : 0.015, -0.45, F.L - (F.c1 ? 0.3 : 0.015), -0.45, 0, -1, y, y + h, shade(c, 0.8)); if (!F.c0) sbWall(F, 0.015, -0.45, 0.015, 0, -1, 0, y, y + h, c); if (!F.c1) sbWall(F, F.L - 0.015, -0.45, F.L - 0.015, 0, 1, 0, y, y + h, c); sbFlat(F, 0.02, F.L - 0.02, -0.45, 0, y + h, shade(c, 0.9)); fzFine(F, m); }

// ---- dining cars ------------------------------------------------------------------------------------------------------------
// A dining car set down on a lot with a brick kitchen behind it. The model and the year pick a railway coach with square ends and a clerestory, a
// streamlined car with round ends, or one of the fifties with a broad window and a flared eave.
const fzDinercar: SbDraw = (b0, g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, w, E } = K, form = b.year < 1936 ? (M(1) < 0.65 ? "coach" : "stream") : b.year < 1947 ? (M(1) < 0.8 ? "stream" : "coach") : M(1) < 0.65 ? "flared" : "stream", D = b.door - R.a0, keep = E ? [E.keep[0] - R.a0 - 0.12, E.keep[1] - R.a0 + 0.12] : [D - 0.95, D + 0.95];
  const F = sbFace(b, s, R, 0), len = Math.min(w - 0.7, 11 + M(2) * 4), dc = 4.4, side = 0.35 + (w - 0.7 - len) * M(3), x0 = Math.max(0.06, Math.min(side, keep[0] - 0.1)), x1 = Math.min(w - 0.06, Math.max(side + len, keep[1] + 0.1)), rd = (k: number) => (form === "coach" ? 0 : Math.max(0, Math.min(form === "stream" ? 1.9 : 0.8, k))), r0 = rd(keep[0] - x0), r1 = rd(x1 - keep[1]);
  const metal = b.mat === "metal" ? lerpColor(b.wall, 0xc3c7c4, 0.62) : lerpColor(b.wall, 0xe6dfca, 0.35), cream = lerpColor(K.stone, 0xe9e0c6, 0.6), steel = form === "coach" ? [shade(b.accent, 1.15), cream, shade(b.trim, 0.95)][Mi(4, 3)] : form === "stream" ? [cream, metal][Mi(4, 2)] : metal, stripe = form === "coach" ? (steel === cream ? b.accent : cream) : [b.accent, b.trim, b.accent][Mi(4, 3)], low = form === "stream" ? stripe : shade(steel, 0.86), y0 = SB_G + 0.42, yw = SB_G + 1.18, yt = SB_G + 2.38, y1 = Math.max(SB_G + 3.1, E ? E.top + 0.58 : 0), base = lerpColor(b.accent, 0x8a6a58, 0.72);
  g.boxTop(...fzMid(b, R, 0, w, 0.02, R.n1 - R.n0), 0xa29a8c);
  // The car: its middle is a box, and its ends are walls along a curve.
  sbBody(b, s, { a0: R.a0 + x0 + r0, a1: R.a0 + x1 - r1, n0: R.n0, n1: R.n0 + dc }, SB_G, y1, steel, [0], 0.06);
  type P2 = [number, number]; const n = form === "stream" ? 4 : 2, end = (k: 0 | 1): P2[] => { const r = k ? r1 : r0, x = k ? x1 : x0, d = k ? -1 : 1; if (r < 0.15) return [[x, -dc], [x, 0]]; return [[x, -dc], ...Array.from({ length: n + 1 }, (_, i): P2 => { const a = Math.PI / 2 * i / n; return [x + d * r * (1 - Math.cos(a)), i === n ? 0 : -r * (1 - Math.sin(a))]; })]; };
  const left = end(0), right = end(1).reverse(), T0 = left[left.length - 1][0], T1 = right[0][0];
  const seg = (p: P2, q: P2, ya: number, yb: number, c: number, e: number, crop: SbCrop | null = null) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = (p[1] - q[1]) / L, v = (q[0] - p[0]) / L; sbWall(F, p[0] + u * e, p[1] + v * e, q[0] + u * e, q[1] + v * e, u, v, ya, yb, c, crop ? crop[0] : -1, crop ? crop[1] / 128 : 0, crop ? (crop[3] - crop[1]) / 128 * Math.max(1, Math.round(L / 1.5)) : 0, crop ? 1 - crop[4] / 128 : 0, crop ? (crop[4] - crop[2]) / 128 : 0); };
  for (const [x, z] of [[x0, r0], [x1 - r1, r1]]) if (z >= 0.15) sbWall(F, x, -dc, x + z, -dc, 0, -1, SB_G, y1, shade(steel, 0.85));   // (the back of each round end)
  for (const l of [left, right]) for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], long = Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.1; if (!long) continue; seg(p, q, SB_G, y1, steel, 0); seg(p, q, yw, yt, 0xffffff, 0.02, form === "coach" ? SB_TWO : SB_GLASS4); const m = s.mark(); seg(p, q, yw - 0.42, yw - 0.14, stripe, 0.02); seg(p, q, SB_G, yw - (form === "stream" ? 0.14 : 0.42), low, 0.012); seg(p, q, SB_G, y0 - 0.2, shade(base, 0.7), 0.024); seg(p, q, yt + 0.1, yt + 0.26, stripe, 0.02); fzFine(F, m); }
  // Its long side: the door's stretch, and windows either side of it.
  const m0 = s.mark(), c0 = fzClamp(keep[0], T0, T1), c1 = fzClamp(keep[1], T0, T1), C = { ...F }; if (E) sbOwnEntry(b, C, c0, c1, y1, steel, "plain"); else { sbQ(F, c0, c1, 0, SB_G, y1, steel); sbEntry(b, F, D, "plain", y1); } fzFine(F, m0);
  for (const [a, e] of [[T0, c0], [c1, T1]]) {
    if (e - a < 0.05) continue; sbQ(F, a, e, 0, SB_G, y1, steel); sbQ(F, a, e, 0.018, yw - 0.42, yw - 0.14, form === "stream" ? metal : stripe); const p = form === "flared" ? 2.1 : form === "coach" ? 1.05 : 1.45, k = sbRound((e - a) / p, 1, 12), q = (e - a) / k, gap = form === "coach" ? 0.16 : 0.05;
    if (e - a > 0.6) { if (form === "coach") for (let i = 0; i < k; i++) sbPic(F, a + q * i + gap, a + q * (i + 1) - gap, 0.03, yw, yt, SB_TWO, 0xffffff, K.cell + i); else { sbQ(F, a, e, 0.018, yw, yt, 0xffffff, SB_GLASS4[0], K.cell, k, 1 - 104 / 128, 104 / 128); const m = s.mark(); for (let i = 1; i < k; i++) sbQ(F, a + q * i - 0.05, a + q * i + 0.05, 0.03, yw, yt, steel); fzFine(F, m); } }
    const m = s.mark(); sbQ(F, a, e, 0.012, SB_G, yw - (form === "stream" ? 0.14 : 0.42), low); sbQ(F, a, e, 0.024, SB_G, y0 - 0.2, shade(base, 0.7)); sbQ(F, a, e, 0.018, yt + 0.1, yt + 0.26, stripe); if (form !== "coach") for (const h of [0.45, 0.62]) sbQ(F, a, e, 0.02, SB_G + h - 0.03, SB_G + h + 0.03, metal); fzFine(F, m);
  }
  // The roof: a rim along the car's outline, and a shallow crown inside it.
  const path: P2[] = [...left, ...right], cx = (x0 + x1) / 2, cy = -dc / 2, over = form === "flared" ? 0.32 : 0.1, crown = form === "coach" ? 0.45 : form === "stream" ? 0.8 : 0.35, inn = form === "stream" ? 1.1 : 0.7, grow = ([t, o]: P2, e: number): P2 => [fzClamp(t + Math.sign(t - cx) * Math.min(e, Math.abs(t - cx)), 0.02, w - 0.02), Math.min(o + (o > cy ? e : -e), F.low)];
  const lip = form === "flared" ? stripe : shade(steel, 0.92), top = form === "flared" ? b.roof : form === "coach" ? K.roof : lerpColor(steel, b.roof, 0.25), yr = y1 + 0.3;
  for (let i = 0; i < path.length; i++) {
    const p = path[i], q = path[(i + 1) % path.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.1) continue; const a = grow(p, over), e = grow(q, over), a2 = grow(p, -inn), e2 = grow(q, -inn), h: SbP3 = [(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy, 0]; const hx = Math.abs(h[0]) > (x1 - x0) / 2 - 1.95 ? h[0] / 3 : 0;
    sbSlope(F, [a[0], a[1], yr], [e[0], e[1], yr], [q[0], q[1], y1 - 0.02], [p[0], p[1], y1 - 0.02], [p[1] - q[1], q[0] - p[0], 0], lip); sbSlope(F, [a[0], a[1], yr], [e[0], e[1], yr], [e2[0], e2[1], yr + crown], [a2[0], a2[1], yr + crown], [hx, h[1] * 0.3, 2], top); sbTri(F, [a2[0], a2[1], yr + crown], [e2[0], e2[1], yr + crown], [cx, cy, yr + crown + 0.05], [0, 0, 1], top);
  }
  if (form === "coach") { const a = x0 + 1.1, e = x1 - 1.1, G = { ...F, high: 9 }; sbBlock(b, s, R.a0 + a, R.a0 + e, R.n0 + dc / 2 - 0.8, R.n0 + dc / 2 + 0.8, yr + 0.3, yr + 1.05, steel); sbPic(G, a + 0.2, e - 0.2, -dc / 2 + 0.82, yr + 0.55, yr + 0.9, [FACADE.RIBBON, 4, 40, 124, 80], 0xffffff); sbSlope(F, [a - 0.15, -dc / 2 + 1, yr + 1.07], [e + 0.15, -dc / 2 + 1, yr + 1.07], [e + 0.15, -dc / 2 - 1, yr + 1.07], [a - 0.15, -dc / 2 - 1, yr + 1.07], [0, 0, 1], top); sbQ(G, a - 0.15, e + 0.15, -dc / 2 + 1, yr + 0.95, yr + 1.07, shade(top, 0.8)); }
  if (form === "stream" && M(7) < 0.7) for (const [hw, h] of [[1.5, 0.75], [0.95, 1.2], [0.4, 1.65]]) { const a = fzClamp(D - hw, x0, w), e = fzClamp(D + hw, 0, x1); fzBar({ ...F, high: 9 }, a, e, y1 + 0.02, y1 + 0.3 + h, 0.09 + hw * 0.02 - (hw > 1 ? 0.03 : 0), hw > 1 ? stripe : hw > 0.5 ? metal : b.accent, -0.35 - hw * 0.02, "fetb"); }
  if (form === "flared") { const k = D < w / 2 ? 1 : -1, t = fzClamp(D + k * 1.9, 0.5, w - 0.5), h = 2.1 + M(7) * 1.2, G = { ...F, high: 9 }; for (const d of [-1, 1]) sbSlope(G, [t, 0.06, y1 + 0.1], [t, -1.5, y1 + 0.1], [t, -1.1, y1 + h], [t, 0.3, y1 + h + 0.35], [d, 0, 0], shade(stripe, d < 0 ? 1.2 : 1)); sbSlope(G, [t - 0.14, 0.07, y1 + 0.1], [t + 0.14, 0.07, y1 + 0.1], [t + 0.14, 0.31, y1 + h + 0.35], [t - 0.14, 0.31, y1 + h + 0.35], [0, 1, 0], metal); }
  // The kitchen behind it, with its flue, and planters on the paving beside the car.
  const kd = Math.min(b.d - dc - 0.4, 5.5), kw = Math.min(x1 - x0 - 1, 7 + M(5) * 4), ka = R.a0 + (M(6) < 0.5 ? x0 + 0.5 : x1 - 0.5 - kw), Q: SbRect = { a0: ka, a1: ka + kw, n0: R.n0 + dc - 0.02, n1: R.n0 + dc + kd }, kh = SB_G + 4.3;
  if (kd > 1.5) { sbBody(b, s, Q, SB_G, kh, base, []); sbRoof(b, s, Q, kh, 0.35, base); const [x, z] = sbPt(F, ka - R.a0 + kw * 0.7, -dc - 1.4); s.cyl(x, kh + 0.8, z, 0.28, 1.6, 0x9a9d9c, 6); const m = s.mark(); s.cone(x, kh + 1.8, z, 0.42, 0.3, 0x85898a, 6); s.fineFrom(m); }
  for (const [a, e] of [[0.15, x0 - 0.25], [x1 + 0.25, w - 0.15]]) if (e - a > 0.9) { sbBlock(b, s, R.a0 + a, R.a0 + e, R.n0 + 0.1, R.n0 + 0.65, SB_G, SB_G + 0.55, base); const m = s.mark(); sbBlock(b, s, R.a0 + a + 0.06, R.a0 + e - 0.06, R.n0 + 0.14, R.n0 + 0.6, SB_G + 0.5, SB_G + 1.05, 0x4c7340); s.fineFrom(m); }
};
// The middle and size of a slab over t0..t1 and d0..d1 of a lot, as Batch.boxTop takes them.
function fzMid(b: Building, R: SbRect, t0: number, t1: number, d0: number, d1: number): [number, number, number, number, number, number] { const F = { side: b.side, a: R.a0, n: R.n0, da: 1, dn: 0, oa: 0, on: -1 } as SbFace, p = sbPt(F, t0, -d0), q = sbPt(F, t1, -d1); return [(p[0] + q[0]) / 2, SB_G + 0.012, (p[1] + q[1]) / 2, Math.abs(q[0] - p[0]), 0.02, Math.abs(q[1] - p[1])]; }

// ---- new shops under a train shed's roof -------------------------------------------------------------------------------------
// Shops and small offices of the last forty years. The model picks the roof (one or more barrels to the street, saw teeth, folds of copper, a long roof
// that curves back from the street, or a thin one on props), and brick piers, copper fins, or a grid under it.
const fzNewdepot: SbDraw = (b0, _g, s, rnd) => {
  const K = fzStart(b0, s, rnd), { b, M, Mi, R, fr, w, stone } = K, form = (["vault", "saw", "fold", "long", "wing"] as const)[Mi(1, 5)], gh = 4.7 + M(2) * 0.4, fh = 3.6, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.3, skin = (["piers", "fins", "grid"] as const)[Mi(3, 3)], cop = K.roof, frame = [0x3a4043, shade(cop, 0.6), 0x55524c][Mi(4, 3)], pitch = 3.4 + M(5) * 1.6, glass = [SB_GLASS, SB_GLASS4, SB_THREE][Mi(6, 3)], c = b.mat === "glass" || b.mat === "metal" ? lerpColor(b.wall, stone, 0.5) : b.wall;
  fzShell(K, y1, top + 0.3, rec, rec, sbVar(FACADE.OFFICE, 2), up, c);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, E = fzEdges(F, pitch, side ? 0 : Mi(7, 2) * 2, 2, 7), n = E.length - 1;
    fzGround(K, F, { y1, c, mat: b.mat === "brick" ? "brick" : "stone", rec, pitch: pitch * 1.15, pier: 0.5, entry: "glass", open: (i, m, g) => ({ crop: sbShopGlass(b.shop + g + (i >> 1)), sill: 0.12, head: 3.4 }) }); fzBar(F, 0, L, y1 - 0.1, y1 + 0.18, 0.12, frame, 0, "ftu");
    for (let f = 0; f < up; f++) { const y = y1 + fh * f; for (let i = 0; i < n; i++) sbPic(F, i ? E[i] : 0.05, i < n - 1 ? E[i + 1] : L - 0.05, -rec + 0.02, y + (skin === "grid" ? 0.3 : 0.55), y + fh - 0.12, glass, 0xffffff, K.cell + i, f); sbQ(F, 0.02, L - 0.02, skin === "fins" ? -0.2 : -0.12, y - 0.12, y + (skin === "grid" ? 0.3 : 0.55), skin === "piers" ? shade(c, 0.86) : frame); }
    if (skin === "fins") { const k = sbRound(L / 1.5, 4, 16), m = s.mark(); if (up) for (let i = 1; i < k; i++) fzBar(F, L * i / k - 0.07, L * i / k + 0.07, y1 + 0.18, top + 0.1, 0.16, cop, -rec, "fe"); fzFine(F, m); for (const [a, e] of [[0, 0.4], [L - 0.4, L]]) fzBar(F, a, e, y1, top + 0.3, 0, c, -rec, "fe"); }
    else for (let i = 0; i <= n; i++) if (up) { const pw = skin === "piers" ? 0.75 : 0.36, a = i === 0 ? 0 : i === n ? L - pw : E[i] - pw / 2; fzBar(F, a, a + pw, y1, top + 0.3, 0, c, -rec, "fe"); }
    fzBar(F, 0, L, top - 0.1, top + 0.32, 0.03, form === "wing" ? frame : c, -rec, "ftu");
  }
  const F = sbFace(b, s, R, 0), y = top + 0.3, D = b.d, o = Math.min(0.7, F.high), trim = shade(cop, 0.72), pane = (x0: number, x1: number, h: number, j: number) => { if (h > 0.5) sbPic(F, x0, x1, 0.03, y + 0.1, y + h, glass, 0xffffff, K.cell + j); };
  if (form === "vault") {
    const k = w > 20 ? 3 : w > 14 ? 2 : 1, bw = w / k, h = Math.min(4.6, bw * (0.32 + M(8) * 0.14)); fzShed(K, F, Array.from({ length: k }, (_, i) => fzLine("round", bw * i + 0.01, bw * (i + 1) - 0.01, y + 0.3, h)).flat(), y, D, o, cop, frame, trim); for (let i = 0; i < k; i++) { const m = 6, p = (bw - 0.9) / m; for (let j = 0; j < m; j++) { const u = Math.abs((j + (j < m / 2 ? 0 : 1)) / m - 0.5) * 2; pane(bw * i + 0.45 + p * j + 0.06, bw * i + 0.45 + p * (j + 1) - 0.06, 0.2 + h * Math.sqrt(Math.max(0, 1 - u * u)) * 0.92, j); } }
  } else if (form === "saw") {
    const k = sbRound(w / 5, 2, 5), bw = w / k, h = Math.min(3, bw * 0.55), flip = M(8) < 0.5, l: FzLine = []; for (let i = 0; i < k; i++) { const a = bw * i + (i ? 0 : 0.01), e = bw * (i + 1) - (i === k - 1 ? 0.01 : 0); l.push([a, y + (flip ? h : 0.2)], [e, y + (flip ? 0.2 : h)]); } fzShed(K, F, l, y, D, 0.3, cop, M(9) < 0.5 ? shade(cop, 0.85) : c, trim, SB_GLASS4); for (let i = 0; i < k; i++) { const a = flip ? bw * i + 0.4 : bw * (i + 0.5), e = flip ? bw * (i + 0.5) : bw * (i + 1) - 0.4; pane(a, e, h * 0.52, i); }
  } else if (form === "fold") {
    const k = sbRound(w / 6.5, 1, 4), bw = w / k, u = [0.5, 0.3, 0.7][Mi(8, 3)], h = Math.min(4.8, bw * 0.6), l: FzLine = [[0.01, y + 0.5]]; for (let i = 0; i < k; i++) { const v = i % 2 && u !== 0.5 ? 1 - u : u, big = k > 1 && i === Mi(9, k) ? 1.35 : 1; l.push([bw * (i + v), y + 0.5 + h * big], [bw * (i + 1) - (i === k - 1 ? 0.01 : 0), y + 0.5]); } fzShed(K, F, l, y, D, 0.12, cop, shade(cop, 0.9), trim); for (let i = 0; i < k; i++) { const v = i % 2 && u !== 0.5 ? 1 - u : u, m = bw * (i + v), p = bw * 0.14; for (let j = -1; j < 1; j++) pane(m + j * p + 0.05, m + (j + 1) * p - 0.05, h * 0.68, i + j); }
  } else if (form === "long") {   // copper that rises from the wall's head and curls back from the street, with long lights in it
    const P: [number, number][] = [[-0.25, 0], [0, 1.4], [1.1, 3], [3.2, 4], [D * 0.55, 4]], T = Math.min(1, 0.7 + w / 60); for (let i = 0; i + 1 < P.length; i++) { const [p, u] = P[i], [r, v] = P[i + 1]; for (const q of fr) { const G = sbFace(b, s, R, q), a = (x: number) => (G.c0 ? x : 0.01), z = (x: number) => (G.c1 ? G.L - x : G.L - 0.01), x = (d: number) => Math.min(d, 3.2); if (q && i === 3) continue; sbSlope(G, [a(x(p)), -p, y + u * T], [z(x(p)), -p, y + u * T], [z(x(r)), -r, y + v * T], [a(x(r)), -r, y + v * T], [0, 1, 0.6], cop); if (!G.c0) sbTri(G, [0.01, -(q ? 3.2 : D * 0.55), y], [0.01, -p, y + u * T], [0.01, -r, y + v * T], [-1, 0, 0], shade(cop, 0.8)); if (!G.c1) sbTri(G, [G.L - 0.01, -(q ? 3.2 : D * 0.55), y], [G.L - 0.01, -p, y + u * T], [G.L - 0.01, -r, y + v * T], [1, 0, 0], shade(cop, 0.8)); } }
    for (const q of fr) { const G = sbFace(b, s, R, q), n = sbRound(G.L / (3.6 + M(8) * 2), 2, 6), lo = G.c0 ? 1.2 : 0, p = (G.L - lo - (G.c1 ? 1.2 : 0)) / n; for (let i = 0; i < n; i++) { const t = lo + p * (i + 0.5), hw = Math.min(1.1, p * 0.34); if (M(9) < 0.5) fzDormer(K, G, t, y + 0.35, hw * 2, 2.2 * T, 0.12, 1.6, 0, trim, glass); else { fzBar({ ...G, high: 1 }, t - hw - 0.1, t + hw + 0.1, y + 0.2, y + 1.4 * T + 0.1, 0.27, trim, -0.1); sbPic(G, t - hw, t + hw, 0.29, y + 0.3, y + 1.4 * T, glass, 0xffffff, i); } }   // (a light in a shallow box, clear of the curve)
      sbBar({ ...G, high: 1 }, 0, G.L, y - 0.16, y + 0.06, 0.4, trim, 0, "fu"); } const back = { ...R, n0: R.n0 + D * 0.55 }; sbBlock(b, s, back.a0 + (fr.includes(1) ? 3.2 : 0.01), back.a1 - (fr.includes(2) ? 3.2 : 0.01), back.n0, back.n1, y, y + 4 * T, c); sbFlat(F, F.c0 ? 3.2 : 0.01, w - (F.c1 ? 3.2 : 0.01), -D, -D * 0.55, y + 4 * T + 0.012, shade(cop, 0.94));
  } else {   // a thin roof floating on props over a glass attic
    const U = 2 + M(8) * 0.7, over = 0.84, Q = sbBehind(b, R, 1.1); sbFlat(F, 0.01, w - 0.01, -D, -0.01, y, b.roof); sbBody(b, s, Q, y, y + U, frame, fr, 0.04); for (const q of fr) { const G = sbFace(b, s, Q, q); sbQ(G, 0.05, G.L - 0.05, 0, y + 0.1, y + U, 0xffffff, glass[0], K.cell, sbRound(G.L / 3, 2), 1 - 104 / 128, 104 / 128); }
    const a = F.c0 ? -over : 0.01, z = F.c1 ? w + over : w - 0.01, m = M(9) < 0.5 ? w / 2 : w * 0.3, rise = 0.5 + M(10) * 1.2, yy = y + U, e0 = F.c0 ? 1.12 : 0.02, e1 = F.c1 ? w - 1.12 : w - 0.02, up2 = (t: number) => (t < m ? rise * (m - t) / (m - a) : rise * (t - m) / (z - m)) - 0.02; for (const [p, r, u, v] of [[a, m, rise, 0], [m, z, 0, rise]]) { sbSlope(F, [p, over, yy + u], [r, over, yy + v], [r, -D, yy + v], [p, -D, yy + u], [v - u ? (u - v) * 0.2 : 0, 0, 1], b.roof); sbSlope(F, [p, over - 0.02, yy + u - 0.24], [r, over - 0.02, yy + v - 0.24], [r, -D, yy + v - 0.24], [p, -D, yy + u - 0.24], [0, 0, -1], shade(stone, 0.8)); sbSlope(F, [p, over, yy + u - 0.26], [r, over, yy + v - 0.26], [r, over, yy + v], [p, over, yy + u], [0, 1, 0], cop); for (const [o1, d] of [[-1.09, 1], [-D + 0.01, -1]]) { const p1 = Math.max(p, e0), r1 = Math.min(r, e1); sbSlope(F, [p1, o1, yy - 0.05], [r1, o1, yy - 0.05], [r1, o1, yy + up2(r1)], [p1, o1, yy + up2(p1)], [0, d, 0], frame); } }
    for (const [t, d] of [[a, -1], [z, 1]]) sbWall(F, t, -D, t, over, d, 0, yy + rise - 0.26, yy + rise, cop); for (const [t, d] of [[e0, -1], [e1, 1]]) sbWall(F, t, -D, t, -1.1, d, 0, yy - 0.02, yy + up2(t), frame); const k = sbRound(w / 4.5, 2, 6), m1 = s.mark(); for (let i = 0; i < k; i++) { const t = 0.4 + (w - 0.8) * i / (k - 1), hh = up2(t); fzBar({ ...F, high: 1 }, t - 0.07, t + 0.07, y, yy + hh - 0.2, -0.15, trim, -0.3, "fe"); } fzFine(F, m1);
  }
};

const FZ_SHOP_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 2, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 1.5 }, { e: [ENTRY.flush, 5], w: 1 }];
const FZ_GOODS_DOORS = [{ e: [ENTRY.flush, SHUTTER], w: 3 }, { e: [ENTRY.flush, 0], w: 2.5 }, { e: [ENTRY.flush, 5], w: 2.5 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 1 }];
export const FREIGHT_TYPES: Record<string, BuildingType> = {
  mansardshop: { draw: fzMansardshop, years: [1864, 1896], width: [5.6, 10], depth: [10, 18], floors: [3, 4], mats: ["brick", "stone"], shop: "always", corner: "may", entries: FZ_SHOP_DOORS, done: ["bricked"] },
  cornerblock: { draw: fzCornerblock, years: [1884, 1910], width: [9, 22], depth: [12, 20], floors: [3, 5], mats: ["brick", "stone"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 1.5 }, { e: [ENTRY.stoop, 5, 1, 0.35], w: 1 }], done: ["bricked"] },
  stationtavern: { draw: fzStationtavern, years: [1870, 1916], width: [5.6, 11], depth: [10, 18], floors: [2, 4], mats: ["brick", "stucco", "wood"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 3, 0, 0.8], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.8], w: 1 }], done: ["bricked"] },
  commissionhouse: { draw: fzCommissionhouse, years: [1872, 1912], width: [6, 13], depth: [11, 20], floors: [3, 5], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: FZ_GOODS_DOORS, done: ["bricked"] },
  archwarehouse: { draw: fzArchwarehouse, years: [1884, 1910], width: [10, 24], depth: [13, 20], floors: [5, 7], mats: ["stone", "brick"], shop: "may", corner: "may", mid: true, entries: FZ_GOODS_DOORS, done: [] },
  freighthouse: { draw: fzFreighthouse, years: [1862, 1912], width: [12, 30], depth: [10, 20], floors: [1, 2], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: FZ_GOODS_DOORS, done: [] },
  freightlofts: { draw: fzFreightlofts, years: [1884, 1912], width: [10, 24], depth: [12, 20], floors: [4, 7], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 2 }], done: [] },
  dinercar: { draw: fzDinercar, years: [1926, 1956], width: [9, 18], depth: [10, 20], floors: [1, 1], mats: ["metal", "tile"], shop: "always", corner: "may", mid: true, entries: [{ e: [ENTRY.flush, 1], w: 4 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.stoop, 1, 1, 0.35], w: 2 }], done: [] },
  newdepot: { draw: fzNewdepot, years: [1986, 2023], width: [10, 28], depth: [12, 20], floors: [2, 5], mats: ["brick", "stone", "metal"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }], done: [] },
};
