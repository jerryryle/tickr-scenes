// The avenue and workshop buildings of an uptown district, on street fronts (streetbuild.ts): workshops, clothing and
// piano works, works made into homes, brownstones with shops let into them, avenue apartment houses, civic halls,
// new infill and garages.
//
// They are put together with the kit of streetblocks.ts: a solid box (sbBody) a little behind each street front, and a
// skin on a face (SbFace) in front of it. This file adds a wall with openings through it (uwHoles), a frame of piers with
// glass behind (uwFrame), shaped parapets (uwCrest) and walls along a curve for turrets, bows and rounded corners (uwArc).
//
// A front's wall is at o = 0, bands lie up to 0.016 over it, window frames at 0.022 and glass at 0.034.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbEntry, SbFace, SbP3, SbRect, SbWin } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import { avBack, avBase, avBay, avCornice, avCrown, avFar, avLid } from "./streetavenues.ts";
import {
  SB_ARCHED, SB_BRICK_WIN, SB_CASE, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_IRON, SB_LOW, SB_SASH, SB_SMOOTH_WIN, SB_STEEL, SB_THREE, SB_TWO, sbAdded, sbArch, sbBar, sbBehind,
  sbBlock, sbBody, sbBrackets, sbColumns, sbCutWall, sbEntry, sbEscape, sbFace, sbFlat, sbFronts, sbGround, sbHip, sbLot, sbModel, sbOldShop, sbOwnEntry, sbPic, sbPlain, sbPt, sbQ,
  sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSlope, sbStrip, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const UW_SLATE = 0x4b505a, UW_COPPER = 0x6b9a86, UW_STEELC = 0x34393d;
// Crops of the atlas: a loft's loading doors and a roller shutter.
const uwLoad = (v: number): SbCrop => [sbVar(FACADE.VICT_WAREHOUSE, v % 4), 31, 20, 97, 124], uwRoll = (v: number): SbCrop => [sbVar(FACADE.DOCK, v % 2), 18, 12, 110, 114];

interface UwKit { b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; R: SbRect; fr: number[]; w: number; D: number; E: Entry | null; cell: number; stone: number }
function uwStart(b: Building, s: Batch, rnd: Rand): UwKit {
  const R = sbLot(b); return { ...sbModel(b), b, s, rnd, R, fr: sbFronts(b), w: R.a1 - R.a0, D: b.door - b.a0, E: entryOf(b), cell: Math.floor(rnd() * 40), stone: lerpColor(b.trim, 0xcbc1aa, 0.62) };
}
const uwTop = (F: SbFace, from: number) => F.s.fineFrom(from);   // (what was drawn since `from` is fine work)

// sbBar with its ends, top and underside as fine work, and its front too where it is a thin line. A "k" in `parts` is its back.
function uwBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); if (parts.includes("k")) avBack(F, y0, y1, shade(c, 0.8), back, t0, t1);
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); uwTop(F, n);
}

// ---- walls ---------------------------------------------------------------------------------------------
// A wall's texture, in upright strips that each keep inside the tile's edges, where the atlas's next tile would show.
function uwSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  const n = Math.ceil((t1 - t0) / 5.6), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// An opening in a wall: y1 is its crown, `rise` how much of its height is an arch (0: a flat head), and what fills it.
interface UwHole { t0: number; t1: number; y0: number; y1: number; rise: number; crop: SbCrop; tint?: number; cell?: number }
// A wall from t0 to t1 with openings side by side through it, listed from the left, each `deep`. From afar the glass alone stands
// before the box, which has the wall's colour.
function uwHoles(F: SbFace, t0: number, t1: number, y0: number, y1: number, holes: UwHole[], c: number, mat: Material, deep: number, n = 4) {
  let at = t0; const reveal = shade(c, 0.72);
  for (const h of holes) {
    const ys = h.y1 - h.rise;
    sbPic(F, h.t0, h.t1, -deep, h.y0, h.y1, h.crop, h.tint ?? 0xffffff, h.cell ?? 0); const m = F.s.mark();
    uwSkin(F, at, h.t0, y0, y1, 0, c, mat); uwSkin(F, h.t0, h.t1, y0, h.y0, 0, c, mat); uwSkin(F, h.t0, h.t1, h.y1, y1, 0, c, mat); at = h.t1;
    if (h.rise) sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, 0, shade(c, 0.95), n);
    sbWall(F, h.t0, -deep, h.t0, 0, 1, 0, h.y0, ys, reveal); sbWall(F, h.t1, -deep, h.t1, 0, -1, 0, h.y0, ys, reveal);
    if (h.y0 > SB_G + 0.02) sbFlat(F, h.t0, h.t1, -deep, 0, h.y0, shade(c, 1.1));
    if (!h.rise) sbFlat(F, h.t0, h.t1, -deep, 0, h.y1, shade(reveal, 0.8), -1);
    uwTop(F, m);
  }
  const m = F.s.mark(); uwSkin(F, at, t1, y0, y1, 0, c, mat); uwTop(F, m);
}
// A band `w` wide round the head of an arch rx across its half and ry tall, springing at ys.
function uwRing(F: SbFace, m: number, ys: number, rx: number, ry: number, w: number, o: number, c: number, n = 4) {
  const P = (i: number, e: number): SbP3 => [m - Math.cos(Math.PI * i / n) * (rx + e), o, ys + Math.sin(Math.PI * i / n) * (ry + e)];
  const f = F.s.mark(); for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c); uwTop(F, f);
}
// Half an ellipse standing on y, and a round plaque.
function uwFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, to = 1) {
  const P = [[-1, 0], [-0.7, 0.71], [0, 1], [0.7, 0.71], [1, 0]].map(([u, v]): SbP3 => [t + u * r, o, y + v * h]); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, to, 0], c);
}
function uwDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * i / n) * r, o, y + Math.sin(2 * Math.PI * i / n) * r]; const f = F.s.mark(); for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c); if (r < 0.6) uwTop(F, f);
}
// A window on a wall. `head`: over it nothing (0), a lintel (1), a low arch (2), a hood on the wall (3) or a pediment (4).
interface UwPane { head?: number; hc?: number; frame?: number; sill?: boolean; cell?: number }
function uwPane(K: UwKit, F: SbFace, t: number, y: number, w: number, h: number, crop: SbCrop, q: UwPane = {}) {
  const a = t - w / 2, e = t + w / 2, hc = q.hc ?? K.stone, f = 0.08, y2 = y + h + f;
  if (K.b.done.includes("bricked") && K.rnd() < 0.1) { sbQ(F, a, e, 0.022, y, y + h, shade(K.b.wall, 0.78)); return; }
  sbPic(F, a, e, 0.034, y, y + h, crop, 0xffffff, q.cell ?? K.cell++, Math.floor(y / 3));
  const m = F.s.mark(); sbQ(F, a - f, e + f, 0.022, y - f, y2, q.frame ?? K.b.trim); if (q.sill !== false) sbQ(F, a - 0.2, e + 0.2, 0.028, y - f - 0.17, y - f, hc);
  if (q.head === 1) sbQ(F, a - 0.22, e + 0.22, 0.028, y2, y2 + 0.28, hc);
  if (q.head === 2) uwFan(F, t, y2, w / 2 + 0.2, Math.min(0.5, w * 0.3), 0.028, hc);
  else if (q.head === 3) uwBar(F, a - 0.24, e + 0.24, y2 + 0.05, y2 + 0.3, 0.2, hc, 0, "ftu");
  else if (q.head === 4) { uwBar(F, a - 0.24, e + 0.24, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - 0.24, 0.13, y2 + 0.14], [e + 0.24, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.55], [0, 1, 0], hc); }
  uwTop(F, m);
}
const uwRow = (K: UwKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, crop: SbCrop, q: UwPane = {}) => { const p = (t1 - t0) / n; for (let i = 0; i < n; i++) uwPane(K, F, t0 + p * (i + 0.5), y, Math.min(w, p - 0.35), h, crop, q); };
// A shaped parapet: the wall over y0 under the outline `pts` ([t, y] from left to right; two points at one t are a step), edged in `cope`.
function uwCrest(F: SbFace, pts: readonly (readonly [number, number])[], y0: number, c: number, cope: number, th = 0.4, o = 0.012) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.02) { sbWall(F, t0, -th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.86)); continue; }
    sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, h1], [t0, o, h0], [0, 1, 0], c);
    const m = F.s.mark(); sbSlope(F, [t0, o + 0.07, h0 - 0.2], [t1, o + 0.07, h1 - 0.2], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 1, 0], cope); sbSlope(F, [t0, -th, y0], [t1, -th, y0], [t1, -th, h1], [t0, -th, h0], [0, -1, 0], shade(c, 0.8)); sbSlope(F, [t0, o + 0.07, h0], [t1, o + 0.07, h1], [t1, -th, h1], [t0, -th, h0], [0, 0, 1], shade(cope, 1.05)); uwTop(F, m);
  }
  const a = pts[0], z = pts[pts.length - 1]; sbWall(F, a[0], -th, a[0], o, -1, 0, y0, a[1], shade(c, 0.86)); sbWall(F, z[0], -th, z[0], o, 1, 0, y0, z[1], shade(c, 0.86));
}
// Outlines for it over t0..t1 at y, h high.
type UwShape = "flat" | "step" | "gable" | "curve" | "raised" | "arch" | "ends" | "scoop";
function uwLine(k: UwShape, t0: number, t1: number, y: number, h: number): [number, number][] {
  const half: Record<UwShape, [number, number][]> = {
    flat: [[0, 0.4], [0.5, 0.4]], step: [[0, 0.3], [0.16, 0.3], [0.16, 0.64], [0.32, 0.64], [0.32, 1], [0.5, 1]], gable: [[0, 0.22], [0.07, 0.22], [0.5, 1]],
    curve: [[0, 0.3], [0.15, 0.3], [0.24, 0.42], [0.32, 0.78], [0.41, 0.96], [0.5, 1]], raised: [[0, 0.42], [0.27, 0.42], [0.27, 1], [0.5, 1]], arch: [[0, 0.2], [0.1, 0.52], [0.24, 0.83], [0.38, 0.97], [0.5, 1]],
    ends: [[0, 1], [0.13, 1], [0.13, 0.4], [0.5, 0.4]], scoop: [[0, 1], [0.1, 1], [0.14, 0.72], [0.24, 0.42], [0.36, 0.3], [0.5, 0.26]],
  };
  const P = half[k], at = (u: number, v: number): [number, number] => [t0 + (t1 - t0) * u, y + h * v];
  if (k === "flat") return [at(0, 0.4), at(1, 0.4)];
  const side = P.slice(0, -1), level = P[P.length - 1][1] === side[side.length - 1][1];   // (a level top is one piece)
  return [...(level ? side : P).map(([u, v]) => at(u, v)), ...side.reverse().map(([u, v]) => at(1 - u, v))];
}
// A corner building's outline: one whose ends are its highest points would stand there as a thin fin over the side street.
const uwCorner = (k: UwShape, fr: readonly number[]): UwShape => (fr.length > 1 && (k === "ends" || k === "scoop") ? "raised" : k);
// The ends of a skin that stands `rec` proud of its box, where they show over a neighbour.
function uwEnds(F: SbFace, y0: number, y1: number, rec: number, c: number) {
  const m = F.s.mark(); if (!F.c0) sbWall(F, 0.004, -rec - 0.07, 0.004, 0, -1, 0, y0, y1, c); if (!F.c1) sbWall(F, F.L - 0.004, -rec - 0.07, F.L - 0.004, 0, 1, 0, y0, y1, c); uwTop(F, m);
}
// The edges of a face's bays, `pitch` or so each: even, narrower at the ends (1), or narrow between wide (2).
function uwEdges(F: SbFace, pitch: number, kind = 0, lo = 1, hi = 8): number[] {
  const n = sbRound(F.L / pitch, lo, hi), wide = (i: number) => (n < 3 ? 1 : kind === 1 ? (i === 0 || i === n - 1 ? 0.66 : 1) : kind === 2 ? (i % 2 ? 0.6 : 1) : 1), l = [0];
  for (let i = 0; i < n; i++) l.push(l[i] + wide(i)); return l.map((v) => v * F.L / l[n]);
}
// Storeys of broad windows: glass `rec` behind piers on the edges E, over a spandrel `sp` tall. `arch` curves the bays' heads under the top.
interface UwFrame { y0: number; fh: number; n: number; E: number[]; rec: number; crop: SbCrop; pw: number; end: number; sp: number; spc: number; pc: number; so?: number; po?: number; arch?: number; tint?: number }
function uwFrame(K: UwKit, F: SbFace, Q: UwFrame) {
  const k = Q.E.length - 1, y1 = Q.y0 + Q.fh * Q.n, t0 = (i: number) => (i ? Q.E[i] + Q.pw / 2 : Q.end), t1 = (i: number) => (i < k - 1 ? Q.E[i + 1] - Q.pw / 2 : F.L - Q.end), so = Q.so ?? -Q.rec * 0.4, po = Q.po ?? 0;
  for (let f = 0; f < Q.n; f++) {
    const y = Q.y0 + Q.fh * f; sbQ(F, Q.end * 0.5, F.L - Q.end * 0.5, so, y, y + Q.sp, Q.spc);
    for (let i = 0; i < k; i++) sbPic(F, t0(i), t1(i), -Q.rec, y + Q.sp, y + Q.fh, Q.crop, Q.tint ?? 0xffffff, K.cell + i, f);
    const m = F.s.mark(); sbFlat(F, Q.end * 0.5, F.L - Q.end * 0.5, -Q.rec, so, y + Q.sp, shade(Q.spc, 1.12)); if (f) sbFlat(F, Q.end * 0.5, F.L - Q.end * 0.5, -Q.rec, so, y, shade(Q.spc, 0.6), -1); uwTop(F, m);
  }
  for (let i = 0; i <= k; i++) {
    const a = i === 0 ? 0 : i === k ? F.L - Q.end : Q.E[i] - Q.pw / 2, z = i === 0 ? Q.end : i === k ? F.L : Q.E[i] + Q.pw / 2;
    if (po > 0.02) uwBar(F, a, z, Q.y0, y1, po, Q.pc, -Q.rec, "fe"); else { const m = F.s.mark(); uwSkin(F, a, z, Q.y0, y1, 0, Q.pc, K.b.mat); if (i) sbWall(F, a, -Q.rec, a, 0, -1, 0, Q.y0, y1, shade(Q.pc, 0.75)); if (i < k) sbWall(F, z, -Q.rec, z, 0, 1, 0, Q.y0, y1, shade(Q.pc, 0.75)); uwTop(F, m); }
  }
  const m = F.s.mark(); if (Q.arch) for (let i = 0; i < k; i++) sbArch(F, t0(i), t1(i), y1 - Q.arch, Q.arch - 0.05, y1, po, Q.pc, 4); uwTop(F, m);
}

// ---- ground floors ---------------------------------------------------------------------------------------
interface UwOpen { crop: SbCrop; sill?: number; head: number; rise?: number; tint?: number }
interface UwGround { y1: number; c: number; mat: Material; rec: number; pitch: number; pier: number; end?: number; entry: SbEntry; head?: 0 | 1 | 2; open: (i: number, n: number, seg: number) => UwOpen }
// A ground floor as one wall with openings through it, laid out from each end to the front door's own stretch. (A side street
// gets an odd number of them, since the city may stand a service door at its middle, over glass.)
function uwGround(K: UwKit, F: SbFace, Q: UwGround) {
  const { b, E, D } = K, end = Q.end ?? Q.pier, segs: [number, number][] = [], m = F.s.mark();
  if (Q.c !== b.wall) { uwTop(F, m); avFar(b, F, SB_G, Q.y1, Q.rec, Q.c); } const m1 = F.s.mark();
  if (F.which) segs.push([0, F.L]);
  else {
    let d0 = Math.max(0, E ? E.keep[0] - F.a - 0.12 : D - 1.2), d1 = Math.min(F.L, E ? E.keep[1] - F.a + 0.12 : D + 1.2);
    if (d0 < end + 1.1) d0 = 0; if (F.L - d1 < end + 1.1) d1 = F.L;
    if (d0) segs.push([0, d0]); if (d1 < F.L) segs.push([d1, F.L]);
    if (E && Q.head) { sbCutWall(b, F, d0, d1, SB_G, Q.y1, Q.c, Q.mat); drawEntry(F.s, b, { head: Q.head, headC: K.stone, wall: shade(Q.c, 0.75) }); }
    else if (E) sbOwnEntry(b, F, d0, d1, Q.y1, Q.c, Q.entry); else { sbQ(F, d0, d1, 0, SB_G, Q.y1, Q.c); sbEntry(b, F, D, Q.entry, Q.y1); }
  }
  uwTop(F, m1);
  segs.forEach(([s0, s1], g) => {
    const a = s0 > 0 ? s0 + 0.1 : end, z = s1 < F.L ? s1 - 0.1 : F.L - end; let n = sbRound((z - a) / Q.pitch, 1, 7); if (F.which && n % 2 === 0) n--;
    const p = (z - a + Q.pier) / n, l: UwHole[] = [];
    for (let i = 0; i < n; i++) { const o = Q.open(i, n, g), t0 = a + p * i, t1 = t0 + p - Q.pier; if (t1 - t0 > 0.5) l.push({ t0, t1, y0: SB_G + (o.sill ?? 0), y1: SB_G + o.head, rise: Math.min(o.rise ?? 0, (t1 - t0) / 2), crop: o.crop, tint: o.tint, cell: K.cell + i + g * 7 }); }
    uwHoles(F, s0, s1, SB_G, Q.y1, l, Q.c, Q.mat, Q.rec);
  });
}
// The plain band over a shop's windows, where its sign goes.
function uwFascia(F: SbFace, y0: number, y1: number, c: number) { const m = F.s.mark(); uwBar(F, 0.2, F.L - 0.2, y0, y1, 0.08, c, 0, "ftu"); uwTop(F, m); }
// The boxes of a building with a front `rec` deep below and `up` deep above.
function uwShell(K: UwKit, y1: number, top: number, c: number, rec: number, up: number, win: number) {
  sbGround(K.b, K.s, K.R, SB_G, y1, c, K.fr, rec + 0.06, win); if (top > y1 + 0.1) sbBody(K.b, K.s, K.R, y1, top, c, K.fr, up + 0.06, win, K.b.floors - 1);
}
// The flat roof behind a front `rec` deep, what is on it, and a storey added over it. What is on it starts `from` metres back.
function uwRoof(K: UwKit, top: number, rec: number, c: number, o: { house?: boolean; units?: number; tank?: boolean } = {}, from = 0) {
  const { b, s } = K, B = sbBehind(b, K.R, rec + 0.06), m = s.mark(); sbRoof(b, s, B, top, 0.5, c); s.fineFrom(m + 6);
  const T = b.done.includes("storey") ? sbAdded(b, s, K.R, top) : { R: B, y: top }; sbRoofTop(b, s, { ...T.R, n0: Math.max(T.R.n0, K.R.n0 + from) }, T.y, K.rnd, { units: 1, tank: true, ...o, house: o.house && !b.done.includes("storey") });
}
// Whether a roof has room for a works chimney: it takes the place of the stair house and the plant.
const uwOpen = (b: Building) => !b.done.includes("storey") && !b.done.includes("solar");
// A works chimney standing `h` over a roof at y, near the back.
function uwStack(K: UwKit, y: number, h: number, u: number, c: number) {
  const F = sbFace(K.b, K.s, K.R, 0), [x, z] = sbPt(F, 1.4 + (K.w - 2.8) * u, -Math.min(K.b.d - 1.5, 9)); K.s.tubeSeg(x, y + h / 2, z, 0.72, h, c, 7); K.s.cyl(x, y + h + 0.2, z, 0.95, 0.5, shade(c, 0.82), 7);
}

// ---- curves ----------------------------------------------------------------------------------------------
// A line of points (t, o) along a face, from left to right as the viewer sees it, outside to the front.
type UwPath = readonly (readonly [t: number, o: number])[];
const uwArc = (ct: number, co: number, r: number, from: number, to: number, n: number): UwPath => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [ct - Math.cos(a) * r, co + Math.sin(a) * r] as const; });
// `n` storeys of wall along a path, with a column of windows on each piece of it wider than 0.8 m.
function uwCurve(F: SbFace, P: UwPath, y0: number, fh: number, n: number, c: number, win: SbWin | null, cell: number) {
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, p] = P[i], [z, q] = P[i + 1], L = Math.hypot(z - a, q - p), x = (p - q) / L, u = (z - a) / L; sbWall(F, a, p, z, q, x, u, y0, y0 + fh * n, shade(c, 1 - 0.05 * (i % 2)));
    if (!win || L < 0.8) continue; const w = Math.min(win[3], L * 0.86) / L, e = (k: number, v: number, s: number) => k + s * v * 0.02 + 0;
    const A = [a + (z - a) * (1 - w) / 2, p + (q - p) * (1 - w) / 2], Z = [a + (z - a) * (1 + w) / 2, p + (q - p) * (1 + w) / 2];
    sbWall(F, e(A[0], x, 1), e(A[1], u, 1), e(Z[0], x, 1), e(Z[1], u, 1), x, u, y0, y0 + fh * n, c, win[0], cell + i + win[1] / 128, (win[2] - win[1]) / 128, 0, n);
  }
}
// A band or a cornice along a path, `proj` out from it, its corners mitred, and its top and underside.
function uwBand(F: SbFace, P: UwPath, y0: number, y1: number, proj: number, c: number, lids = true) {
  const n = P.length - 1, N = P.slice(1).map(([t, o], i) => { const L = Math.hypot(t - P[i][0], o - P[i][1]); return [(P[i][1] - o) / L, (t - P[i][0]) / L]; });
  const Q = P.map(([t, o], i): [number, number] => { const [a, d] = N[Math.max(0, i - 1)], [e, f] = N[Math.min(n - 1, i)], k = proj / (1 + a * e + d * f); return [t + (a + e) * k, o + (d + f) * k]; });
  for (let i = 0; i < n; i++) sbWall(F, ...Q[i], ...Q[i + 1], N[i][0], N[i][1], y0, y1, c);
  if (lids) for (let i = 0; i < n; i++) { const m = F.s.mark(); sbSlope(F, [...Q[i], y1], [...Q[i + 1], y1], [...P[i + 1], y1], [...P[i], y1], [0, 0, 1], shade(c, 1.05)); sbSlope(F, [...Q[i], y0], [...Q[i + 1], y0], [...P[i + 1], y0], [...P[i], y0], [0, 0, -1], shade(c, 0.6)); uwTop(F, m); }
}
// A turned roof about (ct, co) by its profile [radius, y] from the bottom up.
function uwTurned(F: SbFace, ct: number, co: number, prof: readonly (readonly [number, number])[], n: number, c: number) {
  const P = (i: number, [r, y]: readonly [number, number]): SbP3 => [ct - Math.cos(2 * Math.PI * i / n) * r, co + Math.sin(2 * Math.PI * i / n) * r, y];
  for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * (i + 0.5) / n, h: SbP3 = [-Math.cos(a), Math.sin(a), 0.2], col = shade(c, 1 - 0.06 * (i % 2));
    if (prof[k + 1][0] < 0.02) sbTri(F, P(i, prof[k]), P(i + 1, prof[k]), P(i, prof[k + 1]), h, col); else sbSlope(F, P(i, prof[k]), P(i + 1, prof[k]), P(i + 1, prof[k + 1]), P(i, prof[k + 1]), prof[k + 1][0] > prof[k][0] ? [h[0], h[1], -0.2] : h, col);
  }
}

// ---- small workshops and laundries -------------------------------------------------------------------------
// A small brick workshop with a cart door. The model picks wide low arches, steel sash between piers, a column of loading
// doors under a hoist beam, one or two arches through all the upper floors, or a laundry's banded front under a chimney.
const uwWorkshop: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, stone } = K, rec = 0.3, gh = 4.2 + M(1) * 0.4, fh = 3.45 + M(2) * 0.35, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, form = (["arches", "steel", "hoist", "giant", "laundry"] as const)[Mi(3, 5)];
  const brick = shade(b.wall, 0.8), rise = form === "steel" ? 0 : 0.5, low = form === "laundry" ? stone : M(4) < 0.4 ? brick : b.wall, shape = { arches: ["scoop", "flat", "raised"], steel: ["step", "raised", "ends"], hoist: ["gable", "step", "gable"], giant: ["arch", "ends", "curve"], laundry: ["raised", "curve", "step"] }[form][Mi(5, 3)] as UwShape, line = uwCorner(shape, fr);
  uwShell(K, y1, top, b.wall, rec, rec, FACADE.BRICK);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    uwGround(K, F, { y1, c: low, mat: form === "laundry" ? "stone" : b.mat, rec, pitch: 2.9, pier: 0.5, entry: "plain", open: (i, n, g) => b.shop ? { crop: sbShopGlass(b.shop + g), sill: 0.25, head: 3.2 } : !side && g && i === n - 1 && M(6) < 0.4 ? { crop: uwRoll(Mi(7, 2)), head: 3.1, rise } : { crop: SB_STEEL, sill: 1, head: 3.2, rise } });
    uwBar(F, 0, L, y1 - 0.2, y1 + 0.08, 0.12, form === "steel" ? 0x4c5154 : stone, 0, "ftu"); if (b.shop) uwFascia(F, SB_G + 3.42, y1 - 0.22, b.accent);
    const wide = side ? sbRound(L / 3.2, 2, 6) : 0;
    if (side && form !== "steel" && form !== "laundry") { uwSkin(F, 0, L, y1, top, 0, b.wall, b.mat); for (let f = 0; f < up; f++) uwRow(K, F, 0.2, L - 0.2, wide, y1 + fh * f + 0.9, 2, fh - 1.7, SB_STEEL, { head: 2, hc: M(8) < 0.5 ? stone : brick, frame: brick }); }
    else if (form === "arches") {
      const n = L > 9 ? 3 : L > 6.6 ? 2 : 1, p = L / n;
      for (let f = 0; f < up; f++) {
        const y = y1 + fh * f, l = Array.from({ length: n }, (_, i): UwHole => { const h = Math.min(n === 1 ? 4.6 : 3.1, p - 0.9) / 2, m = p * (i + 0.5); return { t0: m - h, t1: m + h, y0: y + 0.85, y1: y + fh - 0.4, rise: 0.55, crop: SB_STEEL, cell: K.cell + i + f * 3 }; });
        uwHoles(F, 0, L, y, y + fh, l, b.wall, b.mat, rec); for (const h of l) { uwRing(F, (h.t0 + h.t1) / 2, h.y1 - 0.55, (h.t1 - h.t0) / 2, 0.55, 0.26, 0.02, M(8) < 0.5 ? stone : brick); const m = s.mark(); uwBar(F, h.t0 - 0.12, h.t1 + 0.12, h.y0 - 0.2, h.y0, 0.1, stone, 0, "ft"); uwTop(F, m); }
      }
    } else if (form === "steel") uwFrame(K, F, { y0: y1, fh, n: up, E: uwEdges(F, 3.9, 0, 1, 6), rec, crop: SB_STEEL, pw: 0.55, end: 0.6, sp: 0.85, spc: M(8) < 0.5 ? brick : stone, pc: b.wall });
    else if (form === "hoist") {
      const h = 1.05, n = L > 8.6 ? 2 : 1, e = L / 2 - h - 0.25;
      for (let f = 0; f < up; f++) {
        const y = y1 + fh * f; uwHoles(F, 0, L, y, y + fh, [{ t0: L / 2 - h, t1: L / 2 + h, y0: y + 0.12, y1: y + 2.75, rise: 0.35, crop: uwLoad(Mi(9, 3)), cell: 0 }], b.wall, b.mat, 0.16);
        uwRing(F, L / 2, y + 2.4, h, 0.35, 0.24, 0.02, stone); for (const a of [0.2, L / 2 + h + 0.05]) uwRow(K, F, a, a + e, n, y + 0.95, 1.25, 1.75, SB_STEEL, { head: 2, hc: brick, frame: 0x3c4043 });
      }
      const y = top + 0.1; uwBar(F, L / 2 - 0.13, L / 2 + 0.13, y, y + 0.28, 1.15, SB_IRON, 0, "fetu"); const [x, z] = sbPt(F, L / 2, Math.min(F.high, 1.15) - 0.12), m = s.mark(); s.tubeSeg(x, y - 0.7, z, 0.035, 1.4, 0x9a8a68, 3); uwTop(F, m);
    } else if (form === "giant") {
      const n = L > 9.5 ? 3 : L > 6.8 ? 2 : 1, p = L / n, r = Math.min(p / 2 - 0.45, 2.2), a = Math.min(r, up > 1 ? 2.2 : 1.3), yt = top - 0.45;
      uwHoles(F, 0, L, y1, top, Array.from({ length: n }, (_, i): UwHole => ({ t0: p * (i + 0.5) - r, t1: p * (i + 0.5) + r, y0: y1 + 0.55, y1: yt, rise: a, crop: SB_FOUR, tint: 0x5a6165 })), b.wall, b.mat, rec, 6);
      for (let i = 0; i < n; i++) { const m = p * (i + 0.5); for (let f = 0; f < up; f++) { const y = y1 + fh * f + (f ? 0.45 : 0.6), z = Math.min(yt, y1 + fh * (f + 1) - 0.25); sbPic(F, m - r, m + r, -rec + 0.03, y, z, SB_STEEL, 0xffffff, K.cell + i + f * 4); } uwRing(F, m, yt - a, r, a, 0.3, 0.02, stone, 6); }
    } else {
      const n = wide || (L > 8.4 ? 3 : 2), p = L / n; uwSkin(F, 0, L, y1, top, 0, b.wall, b.mat);
      for (let f = 0; f < up; f++) { const y = y1 + fh * f; for (const v of [0.5, 1.45, 2.4]) sbQ(F, 0.015, L - 0.015, 0.013, y + v, y + v + 0.28, stone); uwRow(K, F, 0.2, L - 0.2, n, y + 0.95, Math.min(2.5, p - 0.8), 1.8, f % 2 ? SB_THREE : SB_TWO, { head: 1, frame: stone }); }
    }
    uwEnds(F, SB_G, top, rec, b.wall);
    const ph = side ? 1 : shape === "gable" ? 1.4 + L * 0.13 : 1.5 + L * 0.05; uwCrest(F, uwLine(side ? "flat" : line, 0.015, L - 0.015, top, ph), top - (form === "hoist" ? 0 : 0.01), b.wall, form === "steel" ? 0xb9b4a8 : stone, rec + 0.07);
    if (form === "arches" || form === "giant") { const m = s.mark(), n = sbRound(L / 1.1, 5, 8), p = L / n; uwBar(F, 0, L, top - 0.05, top + 0.2, 0.14, brick, 0, "fu"); for (let i = 0; i < n; i++) uwBar(F, p * (i + 0.28), p * (i + 0.72), top - 0.32, top - 0.05, 0.12, brick, 0, "fe"); uwTop(F, m); }
    if (form === "laundry" && !side) { uwDisc(F, L / 2, top + ph * 0.55, 0.42, 0.03, stone); uwDisc(F, L / 2, top + ph * 0.55, 0.27, 0.042, b.accent, 6); }
    if (form === "hoist" && !side) uwDisc(F, L / 2, top + ph * 0.6, 0.34, 0.03, 0x2f3c4a);
  }
  const stack = (form === "laundry" || M(10) < 0.2) && uwOpen(b); uwRoof(K, top, rec, b.wall, stack ? { units: 0, tank: false } : {}); if (stack) uwStack(K, top, 5 + M(11) * 2.5, M(12), shade(b.wall, 0.85));
};

// ---- clothing and piano works ------------------------------------------------------------------------------
// A works of broad brick piers and steel sash. The model picks a stair tower at one end, bays of paired windows in sunk
// panels, a parapet of sawteeth, or a pale daylight frame, and a chimney behind.
const uwClothworks: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, stone } = K, rec = 0.34, gh = 4.6, fh = 3.55 + M(1) * 0.25, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, form = (["tower", "panels", "saw", "daylight"] as const)[Mi(2, 4)], dark = shade(b.wall, 0.8), day = form === "daylight", pale = lerpColor(stone, b.wall, 0.12);
  uwShell(K, y1, top, b.wall, rec, rec, FACADE.VICT_MILL);
  const tw = Math.max(2.5, Math.min(3.9, w * 0.23)), right = b.flank[1] === "street" ? false : b.flank[0] === "street" ? true : M(3) < 0.5, low = day ? pale : M(4) < 0.5 ? dark : b.wall;
  for (const q of fr) {
    const F0 = sbFace(b, s, R, q), L = F0.L, side = q > 0, tower = form === "tower" && !side;
    uwGround(K, F0, { y1, c: low, mat: b.mat, rec, pitch: 3.5, pier: 0.75, entry: "plain", open: (i, n, g) => b.shop ? { crop: M(5) < 0.5 ? sbOldShop(b.shop + g) : sbShopGlass(b.shop + i), sill: 0.05, head: 3.4 } : !side && i === n - 1 && g && M(6) < 0.45 ? { crop: uwRoll(Mi(7, 2)), head: 3.2 } : { crop: SB_STEEL, sill: 1, head: 3.4, rise: day || form === "saw" ? 0 : 0.5 } });
    if (b.shop) uwFascia(F0, SB_G + 3.52, y1 - 0.26, b.accent); uwBar(F0, 0, L, y1 - 0.2, y1 + 0.12, 0.14, stone, 0, "ftu");
    // (The windows of a front with a tower are laid out over what the tower leaves.)
    const F: SbFace = tower ? { ...F0, a: F0.a + (right ? 0 : tw), L: L - tw, c0: right && F0.c0, c1: !right && F0.c1 } : F0, E = uwEdges(F, day ? 4.6 : form === "panels" ? 3.9 : 3.6, day ? 0 : Mi(8, 2), 1, 7), k = E.length - 1;
    if (form === "panels") {
      for (let i = 0; i < k; i++) { sbQ(F, E[i] + 0.3, E[i + 1] - 0.3, -0.16, y1, top, shade(b.wall, 0.93), sbPlain("brick"), 0.06, 0.85, 0, up); const p = E[i + 1] - E[i] - 0.7, two = p > 2.5; for (const e of two ? [0.26, 0.74] : [0.5]) { const t = E[i] + 0.35 + p * e, x = Math.min(1.9, p * (two ? 0.47 : 0.95)) / 2; sbStrip(F, t - x, t + x, -0.13, y1 + 0.1, fh, up, sbVar(FACADE.VICT_MILL, 2), 32, 96, lerpColor(b.wall, stone, 0.25), K.cell + i); } sbArch(F, E[i] + 0.3, E[i + 1] - 0.3, top - 0.65, 0.55, top, 0, b.wall, 4); }
      for (let i = 0; i <= k; i++) { const a = i ? E[i] - 0.3 : 0, z = i < k ? E[i] + 0.3 : F.L; uwSkin(F, a, z, y1, top, 0, b.wall, b.mat); const m = s.mark(); if (i) sbWall(F, a, -0.4, a, 0, -1, 0, y1, top, dark); if (i < k) sbWall(F, z, -0.4, z, 0, 1, 0, y1, top, dark); uwTop(F, m); }
    } else uwFrame(K, F, { y0: y1, fh, n: up, E, rec, crop: day ? [FACADE.VICT_MILL, 24, 48, 104, 100] : SB_STEEL, pw: day ? 0.5 : 0.8, end: day ? 0.5 : 0.9, sp: day ? 0.95 : 0.85, spc: day ? (M(9) < 0.5 ? b.wall : dark) : dark, pc: day ? pale : b.wall, arch: form === "tower" ? 0.7 : 0 });
    uwEnds(F0, SB_G, top, rec, day ? pale : b.wall);
    if (day) for (let f = 1; f <= up; f++) sbQ(F, 0.015, F.L - 0.015, 0.013, y1 + fh * f - 0.32, y1 + fh * f + 0.02, pale);
    if (form === "saw") {   // a tooth to every bay, glazed on its steep side
      const P: [number, number][] = [], h = 1.9, d = M(10) < 0.5; for (let i = 0; i < k; i++) { const a = i ? E[i] : 0.015, z = i < k - 1 ? E[i + 1] : F.L - 0.015; P.push(...(d ? [[a, top + 0.35 + h], [z, top + 0.35]] : [[a, top + 0.35], [z, top + 0.35 + h]]) as [number, number][]); }
      uwCrest(F, side ? uwLine("flat", 0.015, F.L - 0.015, top, 0.9) : P, top, b.wall, stone, rec + 0.07);
      if (!side) for (let i = 0; i < k; i++) { const e = E[i + 1] - E[i], t = d ? E[i] + e * 0.24 : E[i + 1] - e * 0.24; uwPane(K, F, t, top + 0.35, e * 0.24, 0.95, SB_STEEL, { frame: stone, sill: false }); }
    } else if (day) { avCornice(F, top + 0.35, 0.5, 0.3, pale); uwCrest(F, uwLine(side ? "flat" : M(11) < 0.5 ? "step" : "raised", 0.015, F.L - 0.015, top + 0.35, side ? 0.9 : 2), top + 0.3, side ? pale : b.wall, pale, rec + 0.07); if (!side) for (const e of [-1, 0, 1]) sbQ(F, F.L / 2 + e * 0.9 - 0.3, F.L / 2 + e * 0.9 + 0.3, 0.03, top + 1.1, top + 1.7, pale); }
    else {   // corbelled brick
      const n = sbRound(F.L / 1.3, 5, 12), p = F.L / n; uwBar(F, 0, F.L, top, top + 1, 0.2, b.wall, -rec - 0.07); uwBar(F, 0, F.L, top + 1, top + 1.18, 0.3, stone, -rec - 0.07); avBack(F, top, top + 1.18, shade(b.wall, 0.8), -rec - 0.07); const m = s.mark(); for (let i = 0; i < n; i++) uwBar(F, p * (i + 0.25), p * (i + 0.75), top - 0.4, top, 0.17, dark, 0, "fe"); uwTop(F, m);
    }
    if (tower) {   // the stair tower, with slit windows that climb it
      const a = right ? L - tw : 0.03, z = right ? L - 0.03 : tw, yt = top + 2.6 + M(12) * 1.6, m = (a + z) / 2, c = M(13) < 0.35 ? dark : b.wall, T: SbRect = { a0: R.a0 + a, a1: R.a0 + z, n0: R.n0, n1: R.n0 + 3.6 }, G = { ...F0, c0: false, c1: false };
      uwBar(G, a, z, y1 + 0.12, yt, 0.2, c, -rec, "fe"); sbBlock(b, s, T.a0, T.a1, T.n0 + 0.02, T.n1, top, yt, c);
      for (let f = 0; f < up; f++) for (const e of [-1, 1]) { const t = m + e * (tw * 0.2), y = y1 + fh * (f + (e > 0 ? 0.45 : 0.05)) + 0.5; sbPic(G, t - 0.32, t + 0.32, 0.23, y, y + 1.6, SB_ARCHED, 0xffffff, 2, f); }
      const cap = Mi(14, 3), H: SbRect = { a0: T.a0 - (right ? 0.1 : 0), a1: T.a1 + (right ? 0 : 0.1), n0: T.n0 - 0.36, n1: T.n1 + 0.1 };
      for (const e of [-0.3, 0, 0.3]) sbPic(G, m + e * tw - 0.36, m + e * tw + 0.36, 0.23, top + 0.7, yt - 0.7, SB_ARCHED, 0xffffff, 5);
      if (cap === 0) { uwBar(G, a, z, yt - 0.3, yt, 0.36, stone, 0, "fu"); sbHip(b, s, H, yt, 2.6, M(15) < 0.5 ? UW_SLATE : UW_COPPER); }
      else if (cap === 1) { sbBlock(b, s, H.a0, H.a1, H.n0, H.n1, yt, yt + 0.9, c); const n = 4, p = (z - a) / (n * 2 - 1); for (let i = 0; i < n; i++) sbBlock(b, s, T.a0 + p * 2 * i, T.a0 + p * (2 * i + 1), H.n0, H.n0 + 0.4, yt + 0.9, yt + 1.5, stone); }
      else { sbBlock(b, s, H.a0, H.a1, H.n0, H.n1, yt, yt + 0.35, stone); const [x, zz] = sbPt(G, m, -1.6); s.cyl(x, yt + 1.7, zz, Math.min(1.3, tw * 0.42), 2.4, 0x7d6248, 9); s.cone(x, yt + 3.35, zz, Math.min(1.45, tw * 0.46), 0.9, UW_SLATE, 9); }
    }
  }
  const stack = M(16) < 0.4 && uwOpen(b); uwRoof(K, top, rec, b.wall, stack ? { units: 0, tank: false } : { house: form !== "tower" }, form === "tower" ? 3.6 : 0); if (stack) uwStack(K, top, 7 + M(17) * 3, right ? 0.2 : 0.8, dark);
};

// ---- works made into homes -----------------------------------------------------------------------------------
// A balcony on a face: a slab, and a rail of bars or a solid panel.
function uwBalcony(F: SbFace, t0: number, t1: number, y: number, out: number, c: number, solid: boolean) {
  out = Math.min(out, F.high); uwBar(F, t0, t1, y - 0.16, y, out, shade(c, 1.1), 0, "ftu");
  if (solid) { uwBar(F, t0, t1, y, y + 0.95, out, c, 0, "fe"); sbQ(F, t0, t1, 0.05, y, y + 0.02, c); return; }
  sbQ(F, t0, t1, out, y + 0.88, y + 0.97, c); const m = F.s.mark(), n = sbRound((t1 - t0) / 0.8, 2, 4); for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0 - 0.05) * i / n; sbQ(F, t, t + 0.05, out, y, y + 0.9, c); }
  for (const [t, d] of [[t0, -1], [t1, 1]]) sbWall(F, t, 0, t, out, d, 0, y + 0.88, y + 0.97, c); uwTop(F, m);
}
// An old brick frame with new windows in it. The model picks what the builders added (balconies, metal boxes round the
// windows, open loggias, or nothing but great panes) and whether the top storey is a glass one, set back.
const uwFactoryflats: SbDraw = (b0, _g, s, rnd) => {
  const paint = sbModel(b0).M(20), b = paint < 0.25 ? { ...b0, wall: lerpColor(b0.wall, lerpColor(b0.trim, 0xcbc1aa, 0.62), 0.72) } : b0;   // (some have been painted pale)
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, stone } = K, form = (["panes", "balconies", "boxes", "loggias"] as const)[Mi(1, 4)], rec = form === "loggias" ? 0.75 : 0.34, gh = 4.3, fh = 3.5 + M(2) * 0.2, pent = b.floors > 4 && M(3) < 0.6 ? 1 : 0, up = b.floors - 1 - pent, y1 = SB_G + gh, top = y1 + up * fh;
  const steel = [UW_STEELC, 0x59483c, 0x6a7276][Mi(4, 3)], dark = shade(b.wall, 0.78), glass = [SB_TWO, SB_GLASS, SB_GLASS4][Mi(5, 3)], old = Mi(6, 4), foot = M(7) < 0.5 ? steel : b.wall;
  uwShell(K, y1, top, b.wall, 0.34, rec, FACADE.VICT_MILL);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, kind = form === "loggias" ? 2 : Mi(8, 3), E = uwEdges(F, form === "boxes" ? 3.4 : 3.9, kind, form === "loggias" ? 3 : 2, 6), k = E.length - 1;
    uwGround(K, F, { y1, c: foot, mat: foot === b.wall ? b.mat : "metal", rec: 0.34, pitch: 3.7, pier: 0.7, entry: "glass", open: (i, _n, g) => b.shop ? { crop: sbShopGlass(b.shop + i + g), sill: 0.05, head: 3.3 } : { crop: i % 2 ? SB_GLASS : SB_TWO, sill: M(9) < 0.5 ? 0.1 : 0.75, head: 3.3, rise: old === 0 && foot === b.wall ? 0.5 : 0 } });
    if (b.shop) uwFascia(F, SB_G + 3.42, y1 - 0.26, b.accent); uwBar(F, 0, L, y1 - 0.2, y1 + 0.08, 0.12, stone, 0, "ftu");
    uwFrame(K, F, { y0: y1, fh, n: up, E, rec, crop: glass, pw: 0.75, end: 0.85, sp: form === "loggias" ? 0.3 : 0.62, spc: form === "loggias" ? steel : dark, pc: b.wall, arch: old === 0 ? 0.6 : 0, so: form === "loggias" ? -0.1 : -0.08 });
    const at = (i: number): [number, number] => [i ? E[i] + 0.375 : 0.85, i < k - 1 ? E[i + 1] - 0.375 : L - 0.85];
    const m = s.mark(); for (let f = 0; f < up; f++) for (let i = 0; i < k; i++) { const [a, z] = at(i); if (z - a > 2.1) sbQ(F, (a + z) / 2 - 0.05, (a + z) / 2 + 0.05, -rec + 0.03, y1 + fh * f + 0.6, y1 + fh * (f + 1), steel); } uwTop(F, m);
    if (form === "loggias") { for (let i = 0; i < k; i++) for (let f = 0; f < up; f++) { const [a, z] = at(i), y = y1 + fh * f + 0.3; if (i % 2 === 0) sbQ(F, a, z, -0.08, y, y + 0.85, b.accent === b.wall ? steel : lerpColor(b.accent, steel, 0.55)); else { const m = s.mark(); sbQ(F, a, z, -0.08, y + 0.85, y + 0.93, steel); sbQ(F, a, z, -0.08, y + 0.45, y + 0.5, steel); uwTop(F, m); } } }
    if (form === "balconies" && !side) { const solid = M(10) < 0.4, odd = Mi(11, 2); for (let i = 0; i < k; i++) if (k < 3 ? i === odd % k : i % 2 === odd || (k < 5 && M(12) < 0.3)) for (let f = 0; f < up; f++) { const [a, z] = at(i); uwBalcony(F, a - 0.12, z + 0.12, y1 + fh * f + 0.62, 0.95, steel, solid); } }
    if (form === "boxes" && !side) for (let i = 0; i < k; i++) for (let f = 0; f < up; f++) if ((i + f * (1 + Mi(13, 2))) % 3 === Mi(14, 3) % 3) { const [a, z] = at(i), y = y1 + fh * f, tall = f + 1 < up && M(15) < 0.4 && i === 1 ? fh : 0; uwBar(F, a - 0.15, z + 0.15, y + 0.4, y + fh + 0.1 + tall, 0.55, steel, 0, "fetu"); sbPic(F, a + 0.05, z - 0.05, 0.57, y + 0.6, y + fh - 0.1 + tall, SB_GLASS, 0xffffff, K.cell + i, f); }
    uwEnds(F, SB_G, top, rec, b.wall); if (old === 1 || rec > 0.4) avLid(F, top + 0.01, rec, b.wall); if (rec > 0.4) sbFlat(F, side ? rec : 0.01, L - 0.01, -rec, 0, top, shade(b.wall, 0.6), -1);
    if (old === 1) { avCrown(F, top + 0.7, 1.1, 0.6, b.trim); sbBrackets(F, top + 0.2, 0.5, 0.42, sbRound(L / 1.4, 4, 12), shade(b.trim, 0.9)); sbQ(F, 0.02, L - 0.02, 0, top, top + 0.4, b.wall); }
    else uwCrest(F, uwLine(side ? "flat" : old === 0 ? uwCorner("ends", fr) : old === 2 ? "step" : "flat", 0.015, L - 0.015, top, side || old === 3 ? 1.5 : 1.7), top, b.wall, old === 3 ? steel : stone, 0.41);
  }
  const B = sbBehind(b, R, rec + 0.06), m = s.mark(); sbRoof(b, s, B, top, 0.5, b.wall); s.fineFrom(m + 6);
  if (!pent) { sbRoofTop(b, s, B, top, rnd, { house: true, units: 1, tank: true }); return; }
  // The glass storey, back from the front, with a rail along its terrace.
  const T: SbRect = { a0: R.a0 + (b.flank[0] === "party" ? 0.3 : 1.4), a1: R.a1 - (b.flank[1] === "party" ? 0.3 : 1.4), n0: R.n0 + 1.9, n1: R.n1 - 1 }, F = sbFace(b, s, T, 0), n = sbRound(F.L / 2.4, 2, 9), h = 3.1; sbBody(b, s, T, top, top + h, steel, [0, 1, 2], 0.06);
  for (const q of [0, 1, 2]) { const G = sbFace(b, s, T, q), g = q ? sbRound(G.L / 2.6, 2, 7) : n; sbQ(G, 0, G.L, 0, top, top + h, steel); if (!q || b.flank[q - 1] !== "party") sbQ(G, 0.25, G.L - 0.25, 0.02, top + 0.2, top + h - 0.3, 0xffffff, SB_GLASS[0], 3, g, 1 - 104 / 128, 104 / 128); }
  sbFlat(F, 0, F.L, -(T.n1 - T.n0), 0.9, top + h + 0.18, 0xa9a9a2); uwBar({ ...F, high: 1 }, 0, F.L, top + h, top + h + 0.18, 0.9, steel, 0, "feu"); for (const [on, a, z] of [[F.c0, -0.9, 0], [F.c1, F.L, F.L + 0.9]] as const) if (on) { sbFlat(F, a, z, 0, 0.9, top + h + 0.18, 0xa9a9a2); sbWall(F, a, 0, z, 0, 0, -1, top + h, top + h + 0.18, steel); }
  sbRoofTop(b, s, T, top + h + 0.18, rnd, { units: 1, tank: true });
};

// ---- brownstones with shops let into them ----------------------------------------------------------------------
// An old row house whose two lowest floors were cut out for shops: one at the pavement or a few steps under it, and one over
// it, at the head of the stoop where it still has one. The house above keeps its bays, hoods and cornice, by model.
const uwStoopshop: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, D, E } = K, high = E && E.steps > 3 ? E.sill : 0, y1 = high || Math.max(SB_G + 3, (E?.top ?? 0) + 0.67), y2 = y1 + 3.75, fh = 3.05 + M(1) * 0.2, up = b.floors - 2, top = y2 + up * fh, rec = 0.26, mansard = up > 1 && M(2) < 0.25, wallTop = mansard ? top - fh : top, n = up - (mansard ? 1 : 0);
  const body = (["bay", "flat", "bow", "oriel"] as const)[Mi(3, 4)], hood = 1 + Mi(4, 4), hc = M(5) < 0.6 ? shade(b.wall, 1.12) : K.stone, paint = [b.accent, lerpColor(b.accent, 0x20262a, 0.5), b.trim][Mi(6, 3)], paint2 = M(7) < 0.25 ? paint : [0x2b3138, b.wall, b.wall, lerpColor(b.accent, b.wall, 0.6)][Mi(8, 4)], cor = M(9) < 0.6 ? b.trim : shade(b.wall, 0.7);
  sbGround(b, s, R, SB_G, y2, b.wall, fr, rec + 0.06, FACADE.BRICK); sbBody(b, s, R, y2, wallTop, b.wall, fr, 0.06, FACADE.BRICK, n);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    const k0 = E ? E.keep[0] - F.a - 0.1 : D - 0.95, k1 = E ? E.keep[1] - F.a + 0.1 : D + 0.95, ky = Math.max(y1, E ? E.top + 0.58 : 0), v = b.shop + (side ? 1 : 0);
    if (side) {   // the shops turn the corner for one window each, and the rest is the old wall
      const x = Math.min(3.4, L * 0.3), t = q === 1 || q === 2 ? 0.3 : 0; uwHoles(F, 0, L, SB_G, y1, [{ t0: t, t1: t + x, y0: SB_G + 0.1, y1: y1 - 0.4, rise: 0, crop: sbShopGlass(v) }], b.wall, b.mat, rec);
      uwHoles(F, 0, L, y1, y2, [{ t0: t, t1: t + x, y0: y1 + 0.4, y1: y2 - 0.75, rise: 0, crop: sbOldShop(v), tint: paint2 }], b.wall, b.mat, rec); uwRow(K, F, x + 1, L - 0.2, sbRound((L - x - 1.2) / 3, 1, 4), y1 + 0.9, 1.05, 1.95, SB_SASH, { head: hood, hc });
    } else {
      if (!high) avFar(b, F, SB_G, y1, rec, paint); avFar(b, F, y1, y2, rec, paint2); const m0 = s.mark();
      sbCutWall(b, F, Math.max(0, k0), Math.min(L, k1), SB_G, ky, high ? b.wall : paint, high ? b.mat : undefined); if (E) drawEntry(s, b, { wood: high ? b.trim : shade(paint, 1.2), wall: shade(paint, 0.75), hood: false }); else sbEntry(b, F, D, "plain", y1); uwTop(F, m0);
      for (const [a, z] of [[0, k0], [k1, L]]) if (z - a > 0.02) {   // beside the door: the lower shop's window, down to the pavement and under it
        const g = z - a > 1.1, e0 = a ? 0.02 : 0.25, e1 = z < L ? 0.02 : 0.25; if (!g) { sbQ(F, a, z, 0, SB_G, y1, high ? b.wall : paint); if (ky > y1 + 0.01) uwSkin(F, a, z, y1, y2, 0, b.wall, b.mat); continue; }
        uwHoles(F, a, z, SB_G, y1, [{ t0: a + e0, t1: z - e1, y0: SB_G + 0.02, y1: y1 - (high ? 0.16 : 0.5), rise: 0, crop: high ? [sbShopGlass(v)[0], 4, 34, 90, 84] : sbShopGlass(v) }], paint, "wood", rec);
        // The sunk way down to it, along the wall: dark, with its steps, inside a railing.
        const m = s.mark(), o = Math.min(F.low - 0.05, 1.1); if (o > 0.2) { sbFlat(F, a + 0.1, z - 0.1, 0.02, o, SB_G + 0.014, 0x1b1d20); for (let i = 0; i < 3; i++) sbFlat(F, a + 0.1 + i * 0.3, a + 0.34 + i * 0.3, 0.02, o, SB_G + 0.028, shade(K.stone, 0.85 - i * 0.2)); if (z - a > 1.2) sbQ(F, a + 1.05, z - 0.1, o, SB_G + 0.8, SB_G + 0.86, SB_IRON); for (let t = a + 1.05; t < z - 0.1; t += 0.5) sbQ(F, t, t + 0.04, o, SB_G, SB_G + 0.8, SB_IRON); } uwTop(F, m);
        if (ky > y1 + 0.01) {   // (the head of the stoop's stretch reaches into the upper shop)
          uwHoles(F, a, z, y1, y2, [{ t0: a + e0 + 0.05, t1: z - e1 - 0.05, y0: y1 + 0.45, y1: y2 - 0.7, rise: 0, crop: sbOldShop(v + 1), tint: paint2 }], paint2, "wood", rec);
        }
      }
      if (ky <= y1 + 0.01) {   // the upper shop's window runs over the door too, in one wide opening or two, or stands out as a show window
        const two = L > 6.6 || M(10) < 0.4, x = L / 2; uwHoles(F, 0, L, y1, y2, two ? [{ t0: 0.35, t1: x - 0.15, y0: y1 + 0.45, y1: y2 - 0.7, rise: 0, crop: sbOldShop(v + 1), tint: paint2 }, { t0: x + 0.15, t1: L - 0.35, y0: y1 + 0.45, y1: y2 - 0.7, rise: 0, crop: sbOldShop(v + 1), tint: paint2, cell: 1 }] : [{ t0: 0.4, t1: L - 0.4, y0: y1 + 0.45, y1: y2 - 0.7, rise: 0, crop: SB_THREE }], paint2, "wood", rec);
        if (y1 + 0.9 > SB_LOW && M(11) < 0.45) { const a = two ? 0.35 : L * 0.2, z = two ? x - 0.15 : L * 0.8; uwBar(F, a, z, y1 + 0.9, y2 - 0.7, 0.5, paint, 0, "fetu"); sbPic(F, a + 0.1, z - 0.1, 0.515, y1 + 1.05, y2 - 0.85, sbOldShop(v + 1), 0xffffff); }
      } else { const a = Math.max(0, k0), z = Math.min(L, k1); uwSkin(F, a, z, ky, y2, 0, paint2, "wood"); }
    }
    uwBar(F, 0, L, y2 - 0.16, y2 + 0.1, 0.22, cor, 0, "ftu"); if (!high) { const m = s.mark(); uwBar(F, 0, L, y1 - 0.1, y1 + 0.08, 0.14, shade(paint, 0.8), 0, "ftu"); uwTop(F, m); }
    // The house above.
    uwSkin(F, 0, L, y2, wallTop, 0, b.wall, b.mat); const nw = side ? sbRound(L / 3.1, 2, 5) : L < 6.3 && M(12) < 0.5 ? 2 : 3, x = body === "oriel" ? 0.5 : M(13) < 0.5 ? 0.36 : 0.64, bw = Math.min(3.5, L * 0.52), m0 = L * x, wins: SbWin = b.mat === "brick" ? SB_BRICK_WIN[0] : SB_SMOOTH_WIN[0];
    if (!side && body !== "flat") {
      const t = Math.max(bw / 2 + 0.15, Math.min(L - bw / 2 - 0.15, m0)), bn = body === "oriel" ? 1 : n;
      if (body === "bow") { const r = (bw * bw / 4 + 0.72 * 0.72) / 1.44, th = Math.asin(bw / 2 / r), P = uwArc(t, 0.72 - r, r, Math.PI / 2 - th, Math.PI / 2 + th, 4); uwCurve(F, P, y2 + 0.1, fh, bn, b.wall, [wins[0], wins[1], wins[2], 1.15], K.cell); if (bn * fh + y2 < wallTop - 0.3) uwBand(F, P, y2 + fh * bn, y2 + fh * bn + 0.25, 0.1, hc); else for (let i = 0; i < 4; i++) sbTri(F, [...P[i], y2 + 0.1 + fh * bn], [...P[i + 1], y2 + 0.1 + fh * bn], [t, 0, y2 + 0.1 + fh * bn], [0, 0, 1], hc); for (let i = 0; i < 4; i++) sbTri(F, [...P[i], y2 + 0.1], [...P[i + 1], y2 + 0.1], [t, 0, y2 + 0.1], [0, 0, -1], shade(b.wall, 0.6)); }
      else avBay(F, t, bw, y2 + 0.12, fh, bn, body === "oriel" ? cor : b.wall, body === "oriel" ? cor : hc, wins, K.cell);
      const side0: [number, number] = t - bw / 2 > L - t - bw / 2 ? [0.1, t - bw / 2] : [t + bw / 2, L - 0.1];
      for (let f = 0; f < n; f++) { if (body === "oriel" && f >= bn) uwRow(K, F, 0.15, L - 0.15, nw, y2 + fh * f + 0.75, 1.05, 1.85, SB_SASH, { head: hood, hc }); else if (body === "oriel") { for (const m of [(t - bw / 2) / 2, L - (t - bw / 2) / 2]) if (t - bw / 2 > 1.35) uwPane(K, F, m, y2 + 0.75, 0.75, 1.85, SB_SASH, { hc }); } else if (side0[1] - side0[0] > 1.3) uwRow(K, F, ...side0, 1, y2 + fh * f + 0.75, 1, 1.85, SB_SASH, { head: hood, hc }); }
    } else for (let f = 0; f < n; f++) uwRow(K, F, 0.15, L - 0.15, nw, y2 + fh * f + 0.75, 1.05, 1.95 - (f === n - 1 ? 0.2 : 0), SB_SASH, { head: f === n - 1 ? 1 : hood, hc });
    const h = 0.75 + M(14) * 0.45, kind = Mi(15, 3); avCrown(F, wallTop + 0.42, h, 0.84, cor); uwEnds(F, SB_G, wallTop, rec, b.wall); sbBrackets(F, wallTop + 0.42 - h * 0.42, Math.abs(h * 0.58 - 0.5) < 0.02 ? 0.45 : 0.5, 0.6, kind ? sbRound(L / 1.3, 3, 8) : 2, shade(cor, 0.9)); if (kind === 2 && !side && !mansard) { const y = wallTop + 0.42; uwBar(F, L * 0.32, L * 0.68, y, y + 0.4, 0.3, cor, -0.1, "fetuk"); const m = s.mark(); uwFan(F, L / 2, y + 0.4, L * 0.17, 0.55, 0.3, cor); uwFan(F, L / 2, y + 0.4, L * 0.17, 0.55, 0.28, shade(cor, 0.8), -1); uwFan(F, L / 2, y + 0.4, L * 0.1, 0.3, 0.315, b.accent); uwTop(F, m); }
    if (!side && body === "flat" && M(16) < 0.35 && n > 1) sbEscape(F, Math.max(1.6, Math.min(L - 1.6, L / 2)), y2, fh, n);
  }
  if (mansard) {   // a slate storey behind the cornice
    const F = sbFace(b, s, R, 0), L = F.L, y = wallTop + 0.42, h = fh - 0.2, inn = 0.9, o0 = b.flank[0] === "street", o1 = b.flank[1] === "street", T: SbRect = { a0: R.a0 + (o0 ? inn : 0), a1: R.a1 - (o1 ? inn : 0), n0: R.n0 + inn, n1: R.n1 }, slate = lerpColor(b.roof, UW_SLATE, 0.6);
    sbBody(b, s, T, wallTop, y + h, shade(b.wall, 0.9), []);
    for (const q of fr) { const G = sbFace(b, s, R, q), i0 = q || o0 ? inn : 0, i1 = !q && o1 ? inn : 0; sbSlope(G, [0, 0, y], [G.L, 0, y], [G.L - i1, -inn, y + h], [i0, -inn, y + h], [0, 1, 0.3], slate); if (!i0) sbTri(G, [0.004, 0, y], [0.004, -inn, y], [0.004, -inn, y + h], [-1, 0, 0], shade(b.wall, 0.9)); if (!i1) sbTri(G, [G.L - 0.004, 0, y], [G.L - 0.004, -inn, y], [G.L - 0.004, -inn, y + h], [1, 0, 0], shade(b.wall, 0.9)); uwEnds(G, wallTop, y, inn - 0.07, shade(b.wall, 0.9)); }
    for (let i = 0; i < 2; i++) { const t = L * (0.28 + 0.44 * i); sbQ(F, t - 0.6, t + 0.6, -0.06, y + 0.25, y + 1.85, cor); sbPic(F, t - 0.42, t + 0.42, -0.04, y + 0.35, y + 1.75, SB_SASH, 0xffffff, K.cell + i); for (const k of [-1, 1]) { sbWall(F, t + k * 0.6, -inn, t + k * 0.6, -0.06, k, 0, y + 0.25, y + 1.85, shade(cor, 0.85)); sbSlope(F, [t + k * 0.72, 0, y + 1.8], [t, 0, y + 2.35], [t, -inn, y + 2.35], [t + k * 0.72, -inn, y + 1.8], [k, 0, 1], shade(slate, 0.85)); } sbTri(F, [t - 0.6, -0.06, y + 1.85], [t + 0.6, -0.06, y + 1.85], [t, -0.06, y + 2.3], [0, 1, 0], cor); }
    sbRoof(b, s, T, y + h, 0, b.wall); sbRoofTop(b, s, T, y + h, rnd, { units: 0 });
  } else { const m = s.mark(); sbRoof(b, s, R, top, 0.4, b.wall); s.fineFrom(m + 6); const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { units: 1 }); }
  // The chimney stands at one end. A mansard slopes away over a street, so there it takes the other end.
  const left = mansard && b.flank[0] === "street" ? false : mansard && b.flank[1] === "street" ? true : M(17) < 0.5, cs = left ? R.a0 + 0.06 : R.a1 - 0.96; const mc = s.mark(); const cn = R.n0 + (b.done.includes("storey") ? 0.95 : 3.2); sbBlock(b, s, cs, cs + 0.9, cn, cn + 1, top, top + (mansard ? 2.6 : 1.9), shade(b.wall, 0.75)); s.fineFrom(mc);
};

// ---- avenue apartment houses -----------------------------------------------------------------------------------
// Flats over shops from the years of the subway. The model picks light courts that part the front into wings with bays, a round
// turret at the corner or at an end, a corner rounded off, or a pair of broad bows, and the base, the windows and the cornice.
const uwAvenueflats: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, stone } = K, rec = 0.3, gh = 4.4, fh = 3.05 + M(1) * 0.15, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, corner = b.flank[0] === "street" ? 0 : b.flank[1] === "street" ? 1 : -1, r0 = M(2);
  const form = corner >= 0 ? (r0 < 0.45 ? "turret" : r0 < 0.85 ? "round" : "court") : r0 < 0.4 ? "court" : r0 < 0.7 ? "bows" : "turret", court = form === "court" && w >= 12;
  const wins: SbWin[] = b.mat === "brick" ? [SB_BRICK_WIN[[0, 1, 4][Mi(3, 3)]], SB_BRICK_WIN[3]] : [SB_SMOOTH_WIN[[0, 1][Mi(3, 2)]], SB_SMOOTH_WIN[2]], base = 1 + Mi(4, 2), crown = up > 5 ? Mi(5, 3) : Mi(5, 2), cor = [stone, UW_COPPER, shade(b.trim, 0.95), shade(b.wall, 0.62)][Mi(6, 4)], orn = Mi(7, 4), bk = FACADE.BRICK, soft = lerpColor(b.wall, stone, 0.8);
  // The upper floors' boxes.
  const nc = court && w >= 21 && M(8) < 0.6 ? 2 : 1, cw = Math.min(4.2, 2.6 + M(9) * 1.4), cd = Math.min(b.d - 6, 4 + M(10) * 3), ww = (w - cw * nc) / (nc + 1), Z: SbRect = { ...R, n0: R.n0 + cd }, wings: SbRect[] = court ? Array.from({ length: nc + 1 }, (_, i) => ({ ...R, a0: R.a0 + (ww + cw) * i, a1: R.a0 + (ww + cw) * i + ww, n1: R.n0 + cd })) : [];
  const rr = 2.5 + M(11) * 0.8, street = corner + 1;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, bk);
  if (court) {
    sbBody(b, s, Z, y1, top, b.wall, fr, 0.06, bk, up); sbRoof(b, s, Z, top, 0.5, b.wall);
    wings.forEach((P, i) => {
      sbBody(b, s, P, y1, top, b.wall, [0, ...(i === 0 && fr.includes(1) ? [1] : []), ...(i === nc && fr.includes(2) ? [2] : [])]); const m = s.mark(); sbRoof(b, s, P, top, 0.5, b.wall); s.fineFrom(m + 6);
      for (const k of [...(i < nc ? [2] : []), ...(i ? [1] : [])]) { const W = { ...sbFace(b, s, P, k), which: 3 }; sbColumns(b, W, 0.2, W.L, 1, 0.02, y1, fh, up, wins[0], b.wall, rnd); }
      if (i < nc) { const W = { ...sbFace(b, s, Z, 0), which: 3 }, t = P.a1 - R.a0; sbColumns(b, W, t, t + cw, 1, 0.02, y1, fh, up, wins[0], b.wall, rnd); sbFlat(sbFace(b, s, R, 0), t, t + cw, -cd, 0, y1 + 0.02, b.roof); uwBar({ ...sbFace(b, s, R, 0), c0: false, c1: false }, t, t + cw, y1, y1 + 0.95, 0, stone, -0.25, "ft"); }
    });
  } else if (form === "round") {
    const A: SbRect = corner ? { ...R, a1: R.a1 - rr } : { ...R, a0: R.a0 + rr }, B: SbRect = corner ? { ...R, a0: R.a1 - rr, n0: R.n0 + rr } : { ...R, a1: R.a0 + rr, n0: R.n0 + rr };
    sbBody(b, s, A, y1, top, b.wall, fr.filter((q) => q !== street), 0.06, bk, up); sbBody(b, s, B, y1, top, b.wall, [street], 0.06, bk, up); sbRoof(b, s, A, top, 0, b.wall); sbRoof(b, s, B, top, 0, b.wall);
  } else { sbBody(b, s, R, y1, top, b.wall, fr, 0.06, bk, up); const m = s.mark(); sbRoof(b, s, R, top, 0.6, b.wall); s.fineFrom(m + 6); }
  for (const q of fr) {
    const F = sbFace(b, s, R, q);
    avBase(b, F, { y1, head: 3.4, pitch: q ? F.L / (2 * Math.floor((F.L / 4 + 0.5 - 1) / 2) + 1) : 3.9, pier: 0.45, rec, c: M(12) < 0.6 ? stone : shade(b.wall, 0.75), mat: "stone", sign: true, entry: "stone", fill: (i, _n, g) => ((i + g + b.shop) % 3 ? "oldshop" : "shop") });
    uwBar(F, 0, F.L, y1 - 0.18, y1 + 0.1, 0.2, stone, 0, "ftu"); uwEnds(F, SB_G, top, rec, b.wall);
  }
  // A column of windows, in the base's stone up to its top and in the wall's colour over it.
  const strip = (F: SbFace, m: number, x: number, W: SbWin, cell: number) => { const k = base > 1 || orn === 3 ? base : 0; if (k) sbStrip(F, m - x, m + x, 0.02, y1, fh, k, W[0], W[1], W[2], stone, cell); sbStrip(F, m - x, m + x, 0.02, y1 + fh * k, fh, up - k, W[0], W[1], W[2], b.wall, cell); };
  // The same for a turret or a bow in colour c.
  const curve = (F: SbFace, P: UwPath, c: number, wide: number, cell: number) => { const k = base > 1 || orn === 3 ? base : 0, W: SbWin = [wins[0][0], wins[0][1], wins[0][2], wide]; if (k) uwCurve(F, P, y1, fh, k, stone, W, cell); uwCurve(F, P, y1 + fh * k, fh, up - k, c, W, cell); };
  // One stretch of a front, from t0 to t1: its skin, its windows and its bays.
  const wall = (F: SbFace, t0: number, t1: number, bays: number, side: boolean) => {
    const L = t1 - t0; uwSkin(F, t0, t1, y1, top, 0, b.wall, b.mat); if (base > 1 || orn === 3) sbQ(F, t0 + 0.012, t1 - 0.012, 0.012, y1, y1 + fh * base, stone);
    const bw = bays ? Math.min(3.3, L / bays * 0.62) : 0, gap = bays ? L / bays - bw : 0;
    if (!bays) { const n = Math.max(1, sbRound(L / (side ? 3.2 : 2.8 + M(13) * 0.6), 1, 12)); for (let i = 0; i < n; i++) { const big = !side && n > 2 && wins[1][3] < L / n && (orn % 2 ? i === 0 || i === n - 1 : i % 2 === 1), W = big ? wins[1] : wins[0], m = t0 + L * (i + 0.5) / n, x = Math.min(W[3], L / n * 0.92) / 2; strip(F, m, x, W, K.cell + i); } }
    for (let i = 0; i < bays; i++) { const m = t0 + L * (i + 0.5) / bays; avBay(F, m, bw, y1 + 0.14, fh, up - (crown ? 1 : 0), M(14) < 0.5 || base > 1 ? soft : b.wall, cor, wins[0], K.cell + 5 * i); if (crown) sbColumns(b, F, m - bw / 2, m + bw / 2, bw > 2.6 ? 2 : 1, 0.02, top - fh, fh, 1, wins[0], b.wall, rnd); }
    if (gap > 1.5 && bays) for (let i = 1; i < bays; i++) { const m = t0 + L * i / bays; strip(F, m, 0.7, wins[0], K.cell + 20 + i); }
    const m = s.mark(), l: number[] = []; if (crown) l.push(up - 1); if (crown > 1) l.push(up - 2); if (!bays && orn < 3) l.push(base); if (orn === 1 && !bays) for (let f = base + 1; f < up - 1; f += 2) l.push(f);
    for (const f of l) uwBar(F, t0, t1, y1 + fh * f - 0.14, y1 + fh * f + 0.12, f === up - 1 ? 0.26 : 0.1, f === up - 1 ? cor : stone, 0, "ftu"); uwTop(F, m);
    if (orn === 2 && !bays) { const m = s.mark(); const n = Math.max(1, sbRound(L / (side ? 3.2 : 2.8 + M(13) * 0.6), 1, 12)), x = Math.min(0.735, L / n / 2 - Math.min(Math.max(wins[0][3], side ? 0 : wins[1][3]), L / n * 0.92) / 2 - 0.05); if (x > 0.3) for (const t of [t0 + 0.015, t1 - 0.015 - x]) for (let y = y1 + 0.2; y < top - 0.8; y += 1.5) sbQ(F, t, t + x, 0.016, y, y + 0.8, stone); uwTop(F, m); }
  };
  const lid = top + 0.75, heavy = (F: SbFace, t0: number, t1: number) => {   // the cornice
    uwBar(F, t0, t1, top - 0.45, top + 0.2, 0.32, shade(cor, 0.9), 0, "feu"); uwBar(F, t0, t1, top + 0.2, lid, 0.86, cor); avBack(F, top, lid, shade(cor, 0.8), 0, t0, t1); const m = s.mark(), n = sbRound((t1 - t0) / 1.25, 2, 14), p = (t1 - t0) / n; for (let i = 0; i < n; i++) uwBar(F, t0 + p * (i + 0.5) - 0.14, t0 + p * (i + 0.5) + 0.14, top - 0.35, top + 0.2, 0.7, shade(cor, 0.85), 0, "fe"); uwTop(F, m);
  };
  const head = Mi(15, 3), F0 = sbFace(b, s, R, 0);
  if (court) {
    wings.forEach((P, i) => { const F = sbFace(b, s, P, 0); F.c0 = i > 0 || F.c0; F.c1 = i < nc || F.c1; wall(F, 0, F.L, F.L > 9 ? 2 : F.L > 3.8 && orn < 3 ? 1 : 0, false); heavy(F, 0, F.L); const E = { ...F, c0: !i, c1: i === nc }, o = Math.min(0.86, F.high); uwEnds(E, y1, top, 0, b.wall); for (const [on, t, d] of [[i, 0, -1], [i < nc, F.L, 1]] as const) if (on) for (const [x, y0, y2] of [[0.32, top - 0.45, top + 0.2], [o, top + 0.2, lid]]) sbWall(F, t, 0, t + d * x, 0, 0, -1, y0, y2, shade(cor, 0.8)); if (head) uwCrest(F, uwLine(head === 1 ? "arch" : "raised", F.L * 0.2, F.L * 0.8, lid, 1.3), lid, b.wall, cor, 0.35); });
    for (const q of fr.slice(1)) { const F = sbFace(b, s, R, q); wall(F, 0, F.L, 0, true); heavy(F, 0, F.L); }
  } else if (form === "round") {
    const t = (v: number) => (corner ? w - v : v), arc = uwArc(t(rr), -rr, rr, corner ? Math.PI / 2 : 0, corner ? Math.PI : Math.PI / 2, 3);
    wall(F0, corner ? 0 : rr, corner ? w - rr : w, w - rr > 13 ? 2 : w - rr > 8 && orn < 2 ? 1 : 0, false); { const S = sbFace(b, s, R, street); wall(S, rr, S.L, 0, true); }
    for (const q of fr) if (q && q !== street) { const S = sbFace(b, s, R, q); wall(S, 0, S.L, 0, true); heavy(S, 0, S.L); }
    curve(F0, arc, b.wall, 1.3, K.cell); for (let i = 0; i < 3; i++) sbTri(F0, [...arc[i], top + 0.02], [...arc[i + 1], top + 0.02], [t(rr), -rr, top + 0.02], [0, 0, 1], b.roof); sbFlat(F0, corner ? w - rr : 0, corner ? w : rr, -rr, 0, y1 + 0.02, stone);
    // The cornice turns the corner in one piece.
    const S = b.d, P: UwPath = corner ? [[b.flank[0] === "street" ? 0 : 0.015, 0], ...arc, [w, -S]] : [[0, -S], ...arc, [w - 0.015, 0]];
    uwBand(F0, P, top - 0.45, top + 0.2, 0.3, shade(cor, 0.9), false); uwBand(F0, P, top + 0.2, lid, 0.85, cor); const I = P.map(([a, o], i): readonly [number, number] => (i === (corner ? P.length - 1 : 0) ? [corner ? a - 0.35 : a + 0.35, o] : i === (corner ? 0 : P.length - 1) ? [a, o - 0.35] : [a + (t(rr) - a) * 0.14, o + (-rr - o) * 0.14]));
    for (const [i, j] of [[0, 1], [P.length - 1, P.length - 2]]) {   // (its ends)
      const h = P[i][0] - P[j][0], v = P[i][1] - P[j][1], k = Math.hypot(h, v) / 0.85, Q = [P[i][0] + Math.abs(v) / k * (corner ? 1 : -1), P[i][1] + Math.abs(h) / k] as const;
      sbWall(F0, ...I[i], ...Q, h, v, top + 0.2, lid, shade(cor, 0.85)); sbWall(F0, ...P[i], P[i][0] + (Q[0] - P[i][0]) * 0.35, P[i][1] + (Q[1] - P[i][1]) * 0.35, h, v, top - 0.45, top + 0.2, shade(cor, 0.8)); sbWall(F0, ...I[i], ...P[i], h, v, top, top + 0.2, shade(cor, 0.8));
    }
    for (let i = 0; i + 1 < P.length; i++) { sbSlope(F0, [...P[i], lid], [...P[i + 1], lid], [...I[i + 1], lid], [...I[i], lid], [0, 0, 1], cor); const m = s.mark(); sbSlope(F0, [...I[i], top], [...I[i + 1], top], [...I[i + 1], lid], [...I[i], lid], [t(rr) - I[i][0], -rr - I[i][1], 0], shade(b.wall, 0.7)); uwTop(F0, m); }
    if (head) { const c = corner ? 0.22 : 0.78; uwCrest(F0, uwLine(head === 1 ? "arch" : "step", w * c - 2, w * c + 2, lid, 1.4), lid, b.wall, cor, 0.35); }
  } else {
    const tr = form === "turret" ? 1.75 : 0, end = corner >= 0 ? corner : M(16) < 0.5 ? 0 : 1, ct = corner >= 0 ? 1.05 : tr + 0.16, tt = end ? w - ct : ct, co = corner >= 0 ? -1.05 : 0.72 - tr, reach = ct + Math.sqrt(tr * tr - co * co);
    for (const q of fr) {
      const F = sbFace(b, s, R, q), L = F.L; if (q) { const x = tr && q === street ? reach : 0; wall(F, x, L, 0, true); heavy(F, x, L); if (x) { uwSkin(F, 0, x, y1, top, 0, b.wall, b.mat); } continue; }
      if (form === "turret") {
        const a = end ? 0 : reach, z = end ? L - reach : L; wall(F, a, z, z - a > 14 && orn === 0 ? 2 : 0, false); heavy(F, a, z); uwSkin(F, end ? z : 0, end ? L : a, y1, top, 0, b.wall, b.mat);
        const A0 = Math.asin(-co / tr), from = corner >= 0 ? (end ? A0 : A0 - Math.PI / 2) : A0, to = corner >= 0 ? (end ? Math.PI * 1.5 - A0 : Math.PI - A0) : Math.PI - A0, n = corner >= 0 ? 6 : 4, P = uwArc(tt, co, tr, from, to, n), c = M(17) < 0.55 ? soft : b.wall, yd = lid + 1.5 + M(18);
        curve(F, P, c, 1.1, K.cell); uwBand(F, P, y1 - 0.02, y1 + 0.3, 0.09, stone); uwBand(F, P, top - 0.3, lid, 0.11, cor);
        const u0 = s.mark(); for (let i = 0; i < n; i++) sbTri(F, [...P[i], y1], [...P[i + 1], y1], [tt, Math.min(0, co + 0.2), y1 - 0.4], [P[i][0] - tt, 0.4, -1], shade(stone, 0.7)); uwTop(F, u0);
        uwTurned(F, tt, co, [[tr - 0.12, lid - 0.02], [tr - 0.12, yd]], 9, c); const m = s.mark(); for (let i = 1; i < 9; i += 1) { const g = 2 * Math.PI * (i + 0.5) / 9, x = tt - Math.cos(g) * (tr - 0.17), o = co + Math.sin(g) * (tr - 0.17), u = [Math.sin(g) * 0.3, Math.cos(g) * 0.3]; sbWall(F, x - u[0], o - u[1], x + u[0], o + u[1], -Math.cos(g), Math.sin(g), lid + 0.3, yd - 0.3, 0x2c3b52); } uwTop(F, m);
        const e = tr + 0.09, cap = Mi(19, 3), h = 3 + M(20) * 1.2, rc = M(21) < 0.5 ? UW_COPPER : lerpColor(b.roof, UW_SLATE, 0.4);
        uwTurned(F, tt, co, cap === 0 ? [[e, yd], [0, yd + h]] : cap === 1 ? [[e, yd], [e * 0.86, yd + h * 0.32], [e * 0.5, yd + h * 0.58], [0, yd + h * 0.72]] : [[e, yd], [e * 0.55, yd + h * 0.24], [e * 0.3, yd + h * 0.6], [0, yd + h * 1.15]], 9, rc); const [x, y] = sbPt(F, tt, co), g = s.mark(), p1 = yd + h * (cap ? 1 : 1.15) + 0.7, p0 = Math.min(p1 - 1.4, yd + h * 0.7); s.tubeSeg(x, (p0 + p1) / 2, y, 0.05, p1 - p0, SB_IRON, 3); uwTop(F, g);
      } else {   // broad bows, one or two
        const n = L > 16 ? 2 : 1, bw = Math.min(5.6, L / n * 0.5), r = (bw * bw / 4 + 0.72 * 0.72) / 1.44, th = Math.asin(bw / 2 / r); uwSkin(F, 0, L, y1, top, 0, b.wall, b.mat); if (base > 1 || orn === 3) sbQ(F, 0.012, L - 0.012, 0.012, y1, y1 + fh * base, stone);
        for (let i = 0; i < n; i++) {
          const m = L * (n > 1 ? (i ? 0.76 : 0.24) : 0.5), P = uwArc(m, 0.72 - r, r, Math.PI / 2 - th, Math.PI / 2 + th, 4), c = M(17) < 0.5 ? soft : b.wall; curve(F, P, c, 1.35, K.cell + i * 9); uwBand(F, P, top - 0.4, lid + 0.25, 0.13, cor);
          for (let j = 0; j < 4; j++) { sbTri(F, [...P[j], lid + 0.25], [...P[j + 1], lid + 0.25], [m, -0.4, lid + 0.25], [0, 0, 1], cor); sbTri(F, [...P[j], y1], [...P[j + 1], y1], [m, 0, y1 - 0.4], [0, 1, -1], shade(stone, 0.7)); }
          for (const d of [-1, 1]) sbWall(F, m + d * bw / 2, 0, m, -0.4, d * 0.4, -bw / 2, top, lid + 0.25, shade(cor, 0.8));
          if (head) uwCrest(F, uwLine(head === 1 ? "arch" : "curve", m - bw * 0.45, m + bw * 0.45, lid + 0.25, 1.6), lid, c, cor, 0.35);
        }
        const gaps: [number, number][] = n > 1 ? [[0, L * 0.24 - bw / 2], [L * 0.24 + bw / 2, L * 0.76 - bw / 2], [L * 0.76 + bw / 2, L]] : [[0, L / 2 - bw / 2], [L / 2 + bw / 2, L]];
        for (const [a, z] of gaps) { if (z - a > 1.2) { const k = sbRound((z - a) / 2.7, 1), p = (z - a) / k; for (let j = 0; j < k; j++) strip(F, a + p * (j + 0.5), Math.min(wins[0][3], p * 0.92) / 2, wins[0], K.cell + 20 + j); } if (z - a > 0.4) heavy(F, a, z); }
      }
    }
  }
  sbRoofTop(b, s, court ? { ...R, n0: R.n0 + cd + 1 } : form === "round" ? { ...R, n0: R.n0 + rr } : { ...R, n0: R.n0 + 3.5 }, top, rnd, { house: true, units: 1, tank: true });
};

// ---- civic halls -------------------------------------------------------------------------------------------------
// A branch library, a public bath, a school or a clinic, about a middle portal at the front door. The model picks columns
// under a pediment, a row of tall arches, a high middle hall between low wings, a school with a hipped roof and a cupola,
// or, from 1924 on, a stepped front of fluted piers.
const uwCivichall: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, D } = K, form = b.year > 1924 && M(1) < 0.5 ? "moderne" : (["temple", "library", "bath", "school"] as const)[Mi(2, 4)], brick = b.mat === "brick", stone = brick ? K.stone : shade(b.wall, 1.08), c = b.wall;
  const gh = 4.35, fh = b.floors > 2 ? 3.9 : 5.1, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, rec = 0.36, hall = form === "bath", lift = hall ? 1.7 : 0, m0 = Math.abs(D - w / 2) < 1.3 && !fr.slice(1).length ? D : w / 2;
  uwShell(K, y1, top, c, rec, rec, FACADE.PUNCHED);
  const win: SbCrop = form === "school" ? SB_STEEL : SB_CASE;
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, mid = side ? L / 2 : m0;
    uwGround(K, F, { y1, c: form === "school" || form === "moderne" ? c : stone, mat: form === "school" ? b.mat : "stone", rec, pitch: 2.6, pier: 1, end: 0.9, entry: form === "moderne" ? "deco" : "stone", head: form === "moderne" ? 0 : form === "library" || hall ? 2 : 1, open: () => ({ crop: win, sill: 1.1, head: 3.1, rise: hall || form === "library" ? 0.6 : 0 }) });
    const m = s.mark(); if (form !== "school") for (const v of [3.35, 3.8]) sbQ(F, 0.015, L - 0.015, 0.012, SB_G + v, SB_G + v + 0.1, shade(stone, 0.82)); uwTop(F, m); uwBar(F, 0, L, y1 - 0.18, y1 + 0.14, 0.2, stone, 0, "ftu");
    if (form === "temple") {
      const n = side ? sbRound(L / 2.6, 3, 7) : L > 14 ? 5 : 3, x0 = side ? 0 : Math.max(0.5, mid - L * 0.42), x1 = side ? L : Math.min(L - 0.5, mid + L * 0.42), p = (x1 - x0) / n, yt = top - 0.9;
      uwHoles(F, 0, L, y1, top, Array.from({ length: n }, (_, i): UwHole => ({ t0: x0 + p * (i + 0.5) - Math.min(0.8, p * 0.3), t1: x0 + p * (i + 0.5) + Math.min(0.8, p * 0.3), y0: y1 + 0.7, y1: yt - 0.5, rise: M(3) < 0.5 ? 0.7 : 0, crop: win, cell: K.cell + i })), brick ? c : shade(c, 0.95), b.mat, rec);
      for (let i = 0; i <= n; i++) { const t = x0 + p * i, [x, z] = sbPt(F, Math.max(0.4, Math.min(L - 0.4, t)), side ? 0 : 0.1); if (side) { uwBar(F, Math.max(0, t - 0.3), Math.min(L, t + 0.3), y1, yt, 0.12, stone, 0, "fe"); continue; } s.tubeSeg(x, (y1 + yt) / 2 + 0.1, z, 0.34, yt - y1, stone, 8); const m = s.mark(); const u = Math.max(0.45, Math.min(L - 0.45, t)); for (const v of [yt - 0.26, y1 + 0.14]) uwBar(F, u - 0.44, u + 0.44, v, v + 0.25, 0.55, shade(stone, 1.04), 0, "fe"); uwTop(F, m); }
      uwBar(F, 0, L, yt, top, 0.5, stone, 0, "feu"); uwBar(F, 0, L, top, top + 0.3, 0.75, stone, -0.42); uwEnds(F, SB_G, top, rec, c);
      if (!side) { const a = x0 - 0.35, z = x1 + 0.35, h = (z - a) * 0.16 + 0.4, y = top + 0.3, o = Math.min(0.7, F.high); sbTri(F, [a, o - 0.2, y], [z, o - 0.2, y], [(a + z) / 2, o - 0.2, y + h - 0.15], [0, 1, 0], brick ? c : shade(c, 0.9)); for (const k of [-1, 1]) { const e = k < 0 ? a : z, m = (a + z) / 2; sbSlope(F, [e, o, y], [m, o, y + h], [m, o, y + h - 0.32], [e - k * 0.9, o, y], [0, 1, 0], stone); sbSlope(F, [e, o, y], [m, o, y + h], [m, -2.4, y + h], [e, -2.4, y], [k * 0.3, 0, 1], b.roof); } sbTri(F, [a, -2.4, y], [z, -2.4, y], [(a + z) / 2, -2.4, y + h], [0, -1, 0], c); uwDisc(F, (a + z) / 2, y + h * 0.42, 0.36, o - 0.17, stone); }
      else uwBar(F, 0, L, top + 0.3, top + 0.8, 0, stone, -0.42, "fetk");
    } else if (form === "library") {
      const n = side ? sbRound(L / 3, 2, 6) : (sbRound(L / 3, 3, 5) | 1), p = L / n, h = Math.min(0.95, p * 0.33), yt = top - 0.75;
      const l = Array.from({ length: n }, (_, i): UwHole => ({ t0: p * (i + 0.5) - h, t1: p * (i + 0.5) + h, y0: y1 + 0.75, y1: yt, rise: h, crop: SB_CASE, cell: K.cell + i })); uwHoles(F, 0, L, y1, top, l, c, b.mat, rec, 6); for (const o of l) uwRing(F, (o.t0 + o.t1) / 2, yt - h, h, h, 0.28, 0.025, stone, 6);
      const m = s.mark(); for (const o of l) { sbQ(F, o.t0 - 0.28, o.t0, 0.025, y1 + 0.75, yt - h, stone); sbQ(F, o.t1, o.t1 + 0.28, 0.025, y1 + 0.75, yt - h, stone); sbQ(F, (o.t0 + o.t1) / 2 - 0.14, (o.t0 + o.t1) / 2 + 0.14, 0.04, yt - 0.03, yt + 0.42, shade(stone, 1.05)); } if (up > 1) for (const o of l) sbQ(F, o.t0, o.t1, -rec + 0.03, y1 + fh - 0.3, y1 + fh + 0.5, shade(stone, 0.8)); uwTop(F, m); uwEnds(F, SB_G, top, rec, c);
      avCornice(F, top + 0.4, 0.7, 0.7, stone); if (M(4) >= 0.65) continue; avLid(F, top + 0.01, rec, c); if (M(4) < 0.35) uwCrest(F, uwLine(side ? "flat" : "raised", 0.015, L - 0.015, top + 0.4, side ? 1.6 : 1.5), top + 0.4, stone, stone, 0.42);
      else { uwBar(F, 0, L, top, top + 0.62, 0, stone, -0.3, "fetk"); uwBar(F, 0, L, top + 1.2, top + 1.38, 0.05, stone, -0.3, "fetuk"); const m = s.mark(), k = sbRound(L / 0.8, 8, 16); for (let i = 0; i <= k; i++) { const t = 0.05 + (L - 0.3) * i / k; sbQ(F, t, t + 0.2, -0.08, top + 0.62, top + 1.2, stone); sbWall(F, t, -0.08, t + 0.2, -0.08, 0, -1, top + 0.62, top + 1.2, shade(stone, 0.85)); } uwTop(F, m); }   // (Its posts show from behind too, under their rail.)
    } else if (hall) {
      const hw = side ? 0 : Math.min(L * 0.3, 3.6), a = mid - hw, z = mid + hw, r = hw - 0.75, yt = top + 0.55;
      if (side) uwSkin(F, 0, L, y1, top, 0, c, b.mat); else for (const [p, u] of [[0, a], [z, L]]) uwSkin(F, p, u, y1, top, 0, c, b.mat);
      for (const [p, u] of side ? [[0.3, L - 0.3]] : [[0.25, a - 0.1], [z + 0.1, L - 0.25]]) for (let f = 0; f < up; f++) uwRow(K, F, p, u, sbRound((u - p) / 2.3, 1, 6), y1 + fh * f + 0.9, 1.15, fh - 1.9, SB_CASE, { head: 2, hc: stone, frame: stone });
      avCornice(F, top + 0.3, 0.55, 0.5, stone); uwBar(F, 0, L, top, top + 0.75, 0, c, -0.42, "fetk"); uwEnds(F, SB_G, top, rec, c); if (side) continue;
      // The hall: a great round window under a gable or a curve of its own.
      const G: SbFace = { ...F, c0: false, c1: false, on: F.on, n: F.n - 0.24, high: F.high - 0.24, low: 0.03 }, T = top + lift; for (const [t, d] of [[a, -1], [z, 1]]) sbWall(G, t, -0.32, t, 0, d, 0, y1 + 0.14, T, c);
      uwHoles(G, a, z, y1 + 0.14, T, [{ t0: mid - r, t1: mid + r, y0: y1 + 0.8, y1: yt, rise: Math.min(r, fh * up * 0.6), crop: SB_FOUR }], c, b.mat, 0.22, 8); uwRing(G, mid, yt - Math.min(r, fh * up * 0.6), r, Math.min(r, fh * up * 0.6), 0.34, 0.025, stone, 8); const m = s.mark(); for (const e of [-0.34, 0.34]) sbQ(G, mid + r * e - 0.1, mid + r * e + 0.1, -0.19, y1 + 0.8, yt - 0.3, stone); sbQ(G, mid - r, mid + r, -0.185, y1 + 0.75 + (yt - y1) * 0.42, y1 + 0.95 + (yt - y1) * 0.42, stone); uwTop(F, m);
      sbBlock(b, s, R.a0 + a, R.a0 + z, R.n0 - 0.2, R.n0 + 5, top, T, c); uwCrest(G, uwLine((["curve", "gable", "arch"] as const)[Mi(5, 3)], a, z, T, 1.9), T, c, stone, 0.4);
    } else if (form === "school") {
      const n = side ? sbRound(L / 3.6, 2, 5) : 3, p = L / n; uwSkin(F, 0, L, y1, top, 0, c, b.mat); const g = M(6) < 0.5;
      for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) uwPane(K, F, p * (i + 0.5), y1 + fh * f + 0.95, Math.min(2.6, p - 1), fh - 1.75, SB_STEEL, { head: 1, frame: stone, hc: stone });
      const m = s.mark(); for (const t of [0.015, L - 0.6]) for (let y = SB_G + 0.3; y < top - 0.7; y += 0.95) if (side || !K.E || y > K.E.top + 0.55 || t + 0.6 < K.E.keep[0] - F.a || t > K.E.keep[1] - F.a) sbQ(F, t, t + 0.585, 0.016, y, y + 0.55, stone);   // (none beside a door near the front's end)
      uwTop(F, m); uwEnds(F, SB_G, top, rec, c);
      if (!side && g) { uwCrest(F, uwLine(M(7) < 0.5 ? "curve" : "step", mid - 2.4, mid + 2.4, top + 0.25, 2.5), top + 0.25, c, stone, 0.5); uwDisc(F, mid, top + 1.5, 0.55, 0.03, stone); uwDisc(F, mid, top + 1.5, 0.4, 0.042, 0x2c3b52); }
    } else {   // fluted piers, higher towards the middle
      const n = side ? sbRound(L / 2.6, 3, 6) : sbRound(L / 2.3, 5, 7) | 1, p = L / n, hi = (i: number) => (side ? 0.6 : 0.7 + 1.1 * Math.max(0, 1 - Math.abs(i - (n - 1) / 2) / (n / 2)) * 1.6);
      for (let i = 0; i < n; i++) { sbStrip(F, p * i + 0.3, p * (i + 1) - 0.3, -rec, y1, fh, up, sbVar(FACADE.OFFICE, 2), 6, 122, shade(b.accent, 0.8), K.cell + i); const y = top + hi(i); sbQ(F, p * i + 0.28, p * (i + 1) - 0.28, -0.12, top - 0.35, y - 0.35, c); uwBar(F, p * i, p * (i + 1), y - 0.35, y, 0.03, stone, -0.42, "fet"); avBack(F, top - 0.02, y, shade(c, 0.8), -0.42, p * i, p * (i + 1)); }
      for (let i = 0; i <= n; i++) { const t = p * i, y = top + Math.max(hi(Math.max(0, i - 1)), hi(Math.min(n - 1, i))) - 0.35; uwBar(F, Math.max(0, t - 0.3), Math.min(L, t + 0.3), y1 + 0.14, y, 0.05, c, -rec, "fe"); avBack(F, top, y, shade(c, 0.8), -rec, Math.max(0, t - 0.3), Math.min(L, t + 0.3)); const m = s.mark(); if (i && i < n) uwBar(F, t - 0.1, t + 0.1, y1 + 0.14, y + 0.2, 0.16, stone, 0, "fe"); uwTop(F, m); } uwEnds(F, SB_G, top, rec, c);
    }
  }
  if (form === "library" && M(4) >= 0.65) { const h = 2 + M(8) * 1.2, T = sbBehind(b, R, 0.1); sbBody(b, s, T, top, top + 0.4, c, []); sbHip(b, s, T, top + 0.4, h, M(9) < 0.5 ? UW_COPPER : lerpColor(b.roof, UW_SLATE, 0.4), 0.6); }
  else if (form === "school") {
    const h = 2.6 + M(8), B = { ...R, n0: R.n0 + 0.1 }, y = top + 0.3, slate = lerpColor(b.roof, UW_SLATE, 0.5); sbBody(b, s, B, top, y, c, []); sbHip(b, s, B, y, h, slate, 0.42); if (b.d > 0) { const F = sbFace(b, s, R, 0), [x, z] = sbPt(F, w / 2, -b.d / 2), t = y + h; s.box(x, t + 0.5, z, 1.5, 1.1, 1.5, stone); s.tubeSeg(x, t + 1.7, z, 0.6, 1.4, lerpColor(stone, 0x2c3b52, 0.45), 8); s.cone(x, t + 3, z, 0.9, 1.3, UW_COPPER, 8); }
  } else uwRoof(K, top, rec, c, {}, hall ? 5 : 0);
};

// ---- infill of our own time ----------------------------------------------------------------------------------------
// Thoughtful modern flats that keep their neighbours' scale. The model picks deep openings that shift from floor to floor,
// metal boxes round some windows, tall brick fins, or sunk loggias beside a plain wall, and how the top ends.
const uwInfill: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w } = K, form = (["shift", "boxes", "fins", "loggias"] as const)[Mi(1, 4)], glassy = b.mat === "glass", skin = glassy ? lerpColor(b.wall, 0x23282c, 0.65) : b.wall, mat: Material = glassy ? "metal" : b.mat, bronze = [0x5d4a39, 0x34393d, 0x8b7a5e, 0x7c4a34][Mi(2, 4)], rec = form === "loggias" ? 0.7 : 0.34;
  const gh = 3.9, fh = 3.1 + M(3) * 0.15, back = b.floors > 4 && M(4) < 0.55 ? 1 : 0, up = b.floors - 1 - back, y1 = SB_G + gh, top = y1 + up * fh, right = M(5) < 0.5, foot = [skin, shade(skin, 0.7), bronze][Mi(6, 3)];
  uwShell(K, y1, top, skin, 0.3, rec, sbVar(FACADE.PUNCHED, 2));
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0;
    uwGround(K, F, { y1, c: foot, mat, rec: 0.3, pitch: 3.4, pier: 0.35, entry: "glass", open: (i, _n, g) => ({ crop: b.shop ? sbShopGlass(b.shop + g + i) : SB_GLASS, sill: b.shop ? 0.05 : 0.5, head: 3.15 }) });
    if (b.shop) uwFascia(F, SB_G + 3.25, y1 - 0.2, bronze); const m1 = s.mark(); uwBar(F, 0, L, y1 - 0.12, y1 + 0.06, 0.05, bronze, 0, "ftu"); uwTop(F, m1);
    if (form === "shift" && side) { uwSkin(F, 0, L, y1, top, 0, skin, mat); for (let f = 0; f < up; f++) uwRow(K, F, (f % 2) * 0.7, L - 0.7 + (f % 2) * 0.7, sbRound(L / 3.4, 2, 6), y1 + fh * f + 0.45, 1.8, 2.2, f % 2 ? SB_TWO : SB_GLASS, { frame: bronze, sill: false }); }
    else if (form === "shift") {
      const n = sbRound(L / 2.8, 2, 4), p = L / n;
      for (let f = 0; f < up; f++) { const y = y1 + fh * f, odd = (f + Mi(7, 2)) % 2, l = Array.from({ length: n }, (_, i): UwHole => { const x = p * (i + 0.5) + (odd ? 1 : -1) * p * 0.13, h = p * ((i + f) % 3 ? 0.3 : 0.36); return { t0: Math.max(0.3, x - h), t1: Math.min(L - 0.3, x + h), y0: y + 0.45, y1: y + fh - 0.4, rise: 0, crop: (i + f) % 2 ? SB_TWO : SB_GLASS, cell: K.cell + i + f * 5 }; }); uwHoles(F, 0, L, y, y + fh, l, skin, mat, rec); const m = s.mark(); for (const h of l) sbQ(F, h.t0, h.t0 + 0.3, -rec + 0.03, h.y0, h.y1, bronze); uwTop(F, m); }
    } else if (form === "boxes") {
      const E = uwEdges(F, 2.7, 0, 2, 6), k = E.length - 1; uwFrame(K, F, { y0: y1, fh, n: up, E, rec, crop: SB_GLASS4, pw: 0.35, end: 0.4, sp: 0.5, spc: shade(skin, 0.85), pc: skin });
      if (!side) for (let f = 0; f < up; f++) { if (k < 4 && (f + Mi(9, 2)) % 3 === 0) continue; const i = (f * (1 + Mi(8, 2)) + Mi(9, 3)) % k, j = k > 4 ? (i + 2) % k : -1; for (const u of j < 0 ? [i] : [i, j]) { const a = E[u] + 0.12, z = E[u + 1] - 0.12, y = y1 + fh * f; uwBar(F, a, z, y + 0.22, y + fh - 0.02, 0.62, bronze, 0, "fetu"); sbPic(F, a + 0.14, z - 0.14, 0.635, y + 0.38, y + fh - 0.18, SB_GLASS, 0xffffff, K.cell + u, f); } }
    } else if (form === "fins") {
      const n = sbRound(L / 1.6, 3, 9), p = L / n; for (let i = 0; i < n; i++) if (i % 2 === 0 || n < 6) sbStrip(F, p * i, Math.min(L, p * (i + (n < 6 ? 1 : 2))), -rec, y1, fh, up, SB_GLASS[0], 0, 128, 0xffffff, K.cell + i);
      const x = (up > 3 ? Math.ceil(up / 2) : up) * fh + y1; for (let i = 0; i <= n; i++) { const t = Math.max(0.25, Math.min(L - 0.25, p * i)); sbBar(F, t - 0.24, t + 0.24, y1, top, 0.02, skin, -rec, "f"); const m = s.mark(); sbBar(F, t - 0.24, t + 0.24, y1, top, 0.02, skin, -rec, "e"); uwTop(F, m); }
      for (let f = 1; f <= up; f++) { const y = y1 + fh * f; if (y === x || f === up) uwBar(F, 0, L, y - 0.5, y, 0.05, skin, -rec, "ftu"); else uwBar(F, 0, L, y - 0.7, y, -0.16, M(12) < 0.5 ? bronze : shade(skin, 0.8), -rec, "ftu"); }
    } else {   // a plain wall with a slot of windows, and a column of loggias beside it
      const lw = side ? 0 : Math.max(2.3, Math.min(5.2, L * 0.48)), a = side ? 0 : right ? L - lw - 0.45 : 0.45, z = a + lw, P: [number, number][] = side ? [[0, L]] : [[0, a], [z, L]];
      for (const [p, u] of P) { uwSkin(F, p, u, y1, top, 0, skin, mat); const e = u - p, n = side ? sbRound(e / 3, 2, 6) : e > 5 ? 2 : e > 1.7 ? 1 : 0; for (let f = 0; f < up; f++) uwRow(K, F, p, u, n, y1 + fh * f + 0.4, 1.7, 2.3, f % 2 ? SB_GLASS : SB_TWO, { frame: bronze, sill: false }); }
      if (!side) { for (let f = 0; f < up; f++) { const y = y1 + fh * f; sbPic(F, a, z, -rec, y, y + fh, SB_GLASS, 0xffffff, K.cell, f); uwBar({ ...F, c0: false, c1: false }, a, z, y - 0.12, y + 0.18, 0.05, bronze, -rec, "ftu"); const m = s.mark(); if (M(10) < 0.5) sbQ(F, a, z, -0.05, y + 0.18, y + 1.05, lerpColor(bronze, skin, 0.25)); else { sbQ(F, a, z, -0.05, y + 1, y + 1.07, SB_IRON); for (let t = a + 0.05; t < z; t += 0.45) sbQ(F, t, t + 0.04, -0.05, y + 0.18, y + 1, SB_IRON); } uwTop(F, m); } for (const [t, d] of [[a, 1], [z, -1]]) sbWall(F, t, -rec, t, 0, d, 0, y1, top, bronze); }
    }
    uwEnds(F, SB_G, top, rec, skin);
    const hd = Mi(11, 4);   // the top: a coping, a metal echo of the row's cornice, a frame against the sky, or a wall that steps up
    if (hd === 1) { uwBar(F, 0, L, top, top + 0.5, 0, skin, -rec - 0.07, "fetk"); uwBar(F, 0, L, top + 0.5, top + 0.68, 0.7, bronze, -0.3, "fetuk"); const m = s.mark(), n = sbRound(L / 0.7, 6, 18); for (let i = 0; i < n; i++) uwBar(F, L * (i + 0.42) / n, L * (i + 0.58) / n, top + 0.05, top + 0.5, 0.45, bronze, 0, "fe"); uwTop(F, m); }
    else if (hd === 2 && !side) { uwSkin(F, 0.015, L - 0.015, top, top + 0.35, 0, skin, mat); avBack(F, top, top + 0.35, shade(skin, 0.8), -0.02); avLid(F, top + 0.01, rec, skin); const n = L > 9 ? 3 : 2; for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; uwBar(F, t - 0.18, t + 0.18, top + 0.35, top + 2, 0, bronze, -0.3, "fek"); } uwBar(F, 0, L, top + 2, top + 2.3, 0.05, bronze, -0.35, "fetuk"); }
    else if (hd === 3 && !side) uwCrest(F, right ? [[0.015, top + 1.9], [L * 0.45, top + 1.9], [L * 0.45, top + 0.5], [L - 0.015, top + 0.5]] : [[0.015, top + 0.5], [L * 0.55, top + 0.5], [L * 0.55, top + 1.9], [L - 0.015, top + 1.9]], top, skin, bronze, rec + 0.07);
    else uwCrest(F, uwLine("flat", 0.015, L - 0.015, top, 1.6), top, skin, bronze, rec + 0.07);
  }
  const B = sbBehind(b, R, rec + 0.06), m = s.mark(); sbRoof(b, s, B, top, 0.4, skin); s.fineFrom(m + 6); if (!back) { sbRoofTop(b, s, B, top, rnd, { house: true, units: 1 }); return; }
  const T: SbRect = { a0: R.a0 + (b.flank[0] === "party" ? 0.02 : 1.5), a1: R.a1 - (b.flank[1] === "party" ? 0.02 : 1.5), n0: R.n0 + 2.4, n1: R.n1 - 0.5 }, F = sbFace(b, s, T, 0), h = 3; sbBody(b, s, T, top, top + h, bronze, [0]); sbQ(F, 0, F.L, 0, top, top + h, bronze); sbQ(F, 0.35, F.L - 0.35, 0.02, top + 0.25, top + h - 0.3, 0xffffff, SB_GLASS[0], 3, sbRound(F.L / 2.6, 2, 6), 24 / 128, 104 / 128); uwBar({ ...F, high: 0.8, c0: false, c1: false }, 0, F.L, top + h, top + h + 0.2, 0.8, bronze, -0.1); sbRoof(b, s, T, top + h, 0, bronze); sbRoofTop(b, s, T, top + h, rnd, { units: 1 });
};

// ---- stables and garages ---------------------------------------------------------------------------------------------
// An old livery stable or motor garage. The model picks a stable with a hay door, a front under one low arch, a steel-sashed
// workroom, or a banded motor garage, and the shape of the parapet over it.
const uwGaragerow: SbDraw = (b, _g, s, rnd) => {
  const K = uwStart(b, s, rnd), { M, Mi, R, fr, w, stone } = K, rec = 0.3, two = b.floors > 1, gh = two ? 4.3 : 4.6 + M(1) * 0.5, fh = 3.7, y1 = SB_G + gh, top = y1 + (two ? fh : 0), form = (b.year < 1922 ? ["stable", "arch", "steel", "stable"] as const : ["motor", "arch", "steel", "motor"] as const)[Mi(2, 4)], shape = uwCorner((["step", "curve", "gable", "raised", "arch", "ends", "scoop"] as const)[Mi(3, 7)], fr);
  const band = M(4) < 0.5 ? stone : lerpColor(b.accent, stone, 0.3), dark = shade(b.wall, 0.78), door = uwRoll(Mi(5, 2)), v = b.shop, mat = b.mat;
  uwShell(K, y1, top, b.wall, rec, rec, FACADE.BRICK);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, side = q > 0, arched = form === "stable" || form === "arch", head = 3.4;
    uwGround(K, F, { y1, c: b.wall, mat, rec, pitch: form === "steel" ? 4 : 3.4, pier: 0.7, entry: "plain", open: (i, _n, g) => v ? { crop: (i + g) % 2 ? SB_THREE : sbShopGlass(v + g), sill: 0.1, head, rise: arched ? 0.6 : 0 } : !side && (i + g + Mi(6, 2)) % 2 === 0 ? { crop: form === "stable" ? uwLoad(Mi(7, 3)) : door, head, rise: arched ? 0.5 : 0, tint: form === "stable" ? 0xffffff : shade(b.accent, 1.5) } : { crop: SB_STEEL, sill: 1.1, head, rise: arched ? 0.5 : 0 } });
    if (v) uwFascia(F, SB_G + head + 0.14, SB_G + head + 0.72, b.accent);
    if (two) {
      const y = y1; uwBar(F, 0, L, y - 0.14, y + 0.12, 0.14, band, 0, "ftu");
      if (form === "steel" || (form === "motor" && M(8) < 0.5)) uwFrame(K, F, { y0: y, fh, n: 1, E: uwEdges(F, 3.6, Mi(9, 3), 2, 5), rec, crop: SB_STEEL, pw: 0.5, end: 0.7, sp: 0.95, spc: dark, pc: b.wall });
      else if (form === "arch" && !side) { const r = Math.min(L / 2 - 0.9, 4); uwHoles(F, 0, L, y, top, [{ t0: L / 2 - r, t1: L / 2 + r, y0: y + 0.8, y1: top - 0.35, rise: Math.min(r, 1.9), crop: SB_STEEL, cell: K.cell }], b.wall, mat, rec, 8); uwRing(F, L / 2, top - 0.35 - Math.min(r, 1.9), r, Math.min(r, 1.9), 0.32, 0.02, band, 8); }
      else if (form === "stable" && !side) {   // a hay door under its beam, between round-headed windows
        const h = 0.95, e = L / 2 - h - 0.3; uwHoles(F, 0, L, y, top, [{ t0: L / 2 - h, t1: L / 2 + h, y0: y + 0.12, y1: y + 2.85, rise: 0.5, crop: uwLoad(Mi(7, 3)) }], b.wall, mat, 0.16); uwRing(F, L / 2, y + 2.35, h, 0.5, 0.26, 0.02, band); for (const a of [0.25, L / 2 + h + 0.05]) uwRow(K, F, a, a + e, sbRound(e / 2.1, 1, 3), y + 0.95, 1.2, 1.65, SB_SASH, { head: 2, hc: band }); uwBar(F, L / 2 - 0.12, L / 2 + 0.12, y + 3.2, y + 3.45, 1.1, 0x4a3a2c, 0, "fetu");
      } else { uwSkin(F, 0, L, y, top, 0, b.wall, mat); uwRow(K, F, 0.3, L - 0.3, sbRound(L / 3.1, 2, 5), y + 0.95, 2, 1.8, SB_THREE, { head: 1, hc: band, frame: band }); }
    }
    uwEnds(F, SB_G, top, rec, b.wall);
    if (form === "motor") for (const k of [0, 1, 2]) sbQ(F, 0.015, L - 0.015, 0.014, top - 0.12 - k * 0.24, top - k * 0.24, k % 2 ? stone : band);
    const h = side ? 1.4 : 1.5 + L * 0.06 + (two ? 0 : 0.35); uwCrest(F, uwLine(side ? "flat" : shape, 0.015, L - 0.015, top, h), top, b.wall, band, rec + 0.07);
    if (side) continue;
    // What is set in the parapet: a plaque, a panel or tall piers.
    const o = Mi(10, 3), up = shape === "ends" || shape === "scoop" ? 0.2 : 0.52, y = top + h * up; if (o === 0 && up > 0.5) { uwDisc(F, L / 2, y, 0.55, 0.026, band); uwDisc(F, L / 2, y, 0.38, 0.04, b.accent, 8); } else if (o === 1 || up < 0.5) { sbQ(F, L * 0.3, L * 0.7, 0.026, top + 0.12, top + 0.12 + h * 0.36 * (up > 0.5 ? 1.3 : 0.5), band); sbQ(F, L * 0.3 + 0.12, L * 0.7 - 0.12, 0.038, top + 0.22, top + h * 0.36 * (up > 0.5 ? 1.3 : 0.5), dark); }
    if (o === 2 || form === "motor") for (const t of [0.03, L - 0.615]) { uwBar(F, t, t + 0.585, y1 - (two ? -0.12 : 1), top + h * 0.5 + 0.5, 0.16, b.wall, -0.4, "fet"); uwBar(F, t, t + 0.585, top + h * 0.5 + 0.5, top + h * 0.5 + 0.75, 0.22, band, -0.45); avBack(F, top, top + h * 0.5 + 0.75, shade(b.wall, 0.8), -0.45, t, t + 0.585); }
  }
  const sky = form !== "stable" && b.d > 9 && uwOpen(b) && !b.done.includes("deck"); uwRoof(K, top, rec, b.wall, sky ? { units: 0 } : {});
  if (sky) { const F = sbFace(b, s, R, 0), a = w * 0.25, z = w * 0.75, n0 = -4.5, n1 = -b.d + 2, y = top, m = (a + z) / 2, P = s.mark(); for (const [t, k] of [[a, -1], [z, 1]]) sbSlope(F, [t, n0, y + 0.3], [t, n1, y + 0.3], [m, n1, y + 1.5], [m, n0, y + 1.5], [k, 0, 1], 0x8fb0bd); sbTri(F, [a, n0, y + 0.3], [z, n0, y + 0.3], [m, n0, y + 1.5], [0, 1, 0], 0x5a6166); sbTri(F, [a, n1, y + 0.3], [z, n1, y + 0.3], [m, n1, y + 1.5], [0, -1, 0], 0x5a6166); sbQ(F, a, z, n0, y, y + 0.3, 0x5a6166); sbWall(F, a, n1, z, n1, 0, -1, y, y + 0.3, 0x5a6166); for (const [t, k] of [[a, -1], [z, 1]]) sbWall(F, t, n0, t, n1, k, 0, y, y + 0.3, 0x5a6166); s.fineFrom(P); }   // a skylight
};

const UW_WORK_DOORS = [{ e: [ENTRY.flush, 6], w: 3 }, { e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.35], w: 1 }, { e: [ENTRY.recess, 2, 1, 0.8], w: 1 }];
export const UPTOWN_TYPES: Record<string, BuildingType> = {
  workshop: { draw: uwWorkshop, years: [1880, 1928], width: [5.6, 12], depth: [10, 20], floors: [2, 4], mats: ["brick"], shop: "may", corner: "may", mid: true, entries: UW_WORK_DOORS, done: ["storey", "solar", "bricked"] },
  clothworks: { draw: uwClothworks, years: [1895, 1930], width: [9, 22], depth: [11, 20], floors: [4, 7], mats: ["brick"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 6], w: 3 }, { e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 2 }, { e: [ENTRY.stoop, 5, 1, 0.35], w: 1 }], done: ["storey", "solar"] },
  factoryflats: { draw: uwFactoryflats, years: [1890, 1930], width: [9, 22], depth: [11, 20], floors: [4, 7], mats: ["brick"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 1, 1], w: 2 }], done: ["solar", "deck"] },
  stoopshop: { draw: uwStoopshop, years: [1870, 1905], width: [5.4, 8], depth: [10, 16], floors: [3, 5], mats: ["stone", "brick"], shop: "always", corner: "may",
    entries: [{ e: [ENTRY.stoop, 2, 6, 0.4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.8], w: 2 }, { e: [ENTRY.stoop, 1, 5, 0.4], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.7], w: 1 }], done: ["storey", "bricked"] },
  avenueflats: { draw: uwAvenueflats, years: [1901, 1931], width: [11, 28], depth: [12, 21], floors: [6, 9], mats: ["brick", "stone"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 3 }, { e: [ENTRY.recess, 5, 1, 1], w: 2 }, { e: [ENTRY.flush, 4], w: 1.5 }, { e: [ENTRY.stoop, 5, 1, 0.35], w: 1 }], done: ["solar"] },
  civichall: { draw: uwCivichall, years: [1895, 1938], width: [9, 18], depth: [11, 20], floors: [2, 3], mats: ["stone", "brick"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.stoop, 5, 3, 0.5], w: 3 }, { e: [ENTRY.recess, 5, 1, 1], w: 3 }, { e: [ENTRY.stoop, 5, 1, 0.35], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 1, y: [1922, 1938] }], done: [] },
  uptowninfill: { draw: uwInfill, years: [1984, 2022], width: [5.6, 15], depth: [10, 18], floors: [4, 7], mats: ["brick", "metal", "glass", "stone"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 3 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 1, 1, 0.9], w: 1.5 }], done: ["solar", "deck"] },
  garagerow: { draw: uwGaragerow, years: [1908, 1950], width: [6, 15], depth: [10, 20], floors: [1, 2], mats: ["brick", "stucco", "concrete"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 6], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }], done: ["storey", "solar", "deck"] },
};
