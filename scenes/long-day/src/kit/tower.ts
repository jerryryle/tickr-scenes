// What the towers and halls of several styles are drawn with. A piece's plan is [t0, t1, back, front] in the front's frame.
// A function's K is the style's own record of the building it draws. It names the fields the function reads, so any style's fits.
import type { Batch } from "../geom.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, BuildingType, Flank } from "../streetbuild.ts";
import { shade } from "../colour.ts";
import { FACADE } from "../facadetiles.ts";
import { SB_G, sbBody, sbFace, sbFlat, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar } from "../streetblocks.ts";
import { ENTRY, entryCut } from "../streetdoors.ts";
import { KIT_LAMP, KIT_SHINE, kitFineIn } from "./kit.ts";

export type TowerR = readonly [t0: number, t1: number, back: number, front: number];
export interface TowerArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
export type TowerPt = readonly [number, number];
export interface TowerWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
export type TowerMat = "lap" | "board" | "shingle" | "stone" | "brick" | "plain";
export interface TowerWall { win: TowerWin; pitch: number; at?: number[]; mat?: TowerMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
export type TowerPlan = readonly (readonly [t: number, o: number])[];
export type TowerSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;

export const TOWER_AMBER = 0xffb860;
export const TOWER_GOLD = 0xd0a040;
export const TOWER_PANE = 0x3d5468;
export const TOWER_RIB = sbVar(FACADE.VICT_SHOPWIN, 3);
// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, TOWER_EAVE tall.
export const TOWER_EAVE = 0.26;
export const TOWER_STEEL: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 26, 118, 62];
export const towerWithin = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
export const towerEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };
export const towerRect = (K: { flip: boolean; R: SbRect; w: number; F: SbFace }, A: TowerR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
export function towerSide(K: { F: SbFace; fl: Flank[]; w: number; flip: boolean; e: number[] }, A: TowerR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
export const towerFull = (K: { fr: number[] }, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
export const towerParty = (K: { fl: Flank[]; w: number }, A: TowerR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
export const towerGrow = (A: TowerR, e: number, o = e): TowerR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
export const towerScale = (A: TowerR, f: number): TowerR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
export const towerOff = (K: { fl: Flank[] }, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
export const towerFit = (K: { e: number[]; fl: Flank[]; w: number; d: number; F: SbFace }, A: TowerR, x = 0): TowerR => [Math.max(A[0], -K.e[0] + towerOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - towerOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];
export const towerLid = (F: SbFace, A: TowerR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
export function towerFrus(F: SbFace, A: TowerR, y0: number, B: TowerR, y1: number, c: number, sides = "fblr") {
  const P = (R: TowerR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as towerFrus's sides with "t" its top and "u" its underside.
export function towerBox(F: SbFace, A: TowerR, y0: number, y1: number, c: number, parts = "fblrt") {
  towerFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) towerLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) towerLid(F, A, y0, shade(c, 0.55), -1);
}
// sbTri and sbSlope, with a tag, so that they shine after dark.
export function towerTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
export const towerQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { towerTri(F, p, q, r, h, c, tag); towerTri(F, p, r, v, h, c, tag); };
export const towerWarm = (F: SbFace, A: TowerR, y: number) => towerQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], TOWER_AMBER, KIT_SHINE);   // lamplight on a ceiling
// A gilded weathervane.
export const towerVane = (K: { s: Batch; F: SbFace }, t: number, o: number, y: number, h = 1.7) => kitFineIn(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o); K.s.tubeSeg(x, y + h / 2, z, 0.05, h, TOWER_GOLD, 3);
  for (const k of [1, -1]) { towerTri(F, [t - 0.55, o, y + h * 0.62], [t - 0.55, o, y + h * 0.9], [t + 0.6, o, y + h * 0.76], [0, k, 0], TOWER_GOLD); towerTri(F, [t + 0.35, o, y + h * 0.6], [t + 0.35, o, y + h * 0.92], [t + 0.75, o, y + h * 0.76], [0, k, 0], TOWER_GOLD); }
});
// A flag on a pole.
export const towerFlag = (K: { s: Batch; F: SbFace }, t: number, o: number, y: number, h: number, c: number) => kitFineIn(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o), v = y + h - 0.1; K.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xe0dccc, 3);
  for (const k of [1, -1]) sbSlope(F, [t + 0.07, o, v], [t + 1.6, o + 0.12, v - 0.1], [t + 1.6, o + 0.12, v - 1], [t + 0.07, o, v - 0.92], [0, k, 0], c);
});
// A disc on a wall, and a clock, whose face shines after dark.
export function towerDisc(F: SbFace, t: number, o: number, y: number, r: number, c: number, tag = -1, n = 8) {
  const P = (i: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o, y + Math.sin(a) * r]; };
  for (let i = 1; i + 1 < n; i++) towerTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c, tag);
}
export function towerClock(F: SbFace, t: number, y: number, r: number, rim: number, o = 0) {
  kitFineIn(F.s, () => towerDisc(F, t, o + 0.035, y, r * 1.2, rim)); towerDisc(F, t, o + 0.055, y, r, 0xf6ecd0, KIT_SHINE);
  kitFineIn(F.s, () => { for (const [a, l, z] of [[0.9, 0.5, 0.072], [-1.2, 0.76, 0.088]]) { const x = Math.sin(a), v = Math.cos(a), g = r * 0.07; sbSlope(F, [t - v * g, o + z, y + x * g], [t + v * g, o + z, y - x * g], [t + x * l * r + v * g, o + z, y + v * l * r - x * g], [t + x * l * r - v * g, o + z, y + v * l * r + x * g], [0, 1, 0], 0x2a2622); } });
}
export function towerArch(K: { white: number }, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: TowerArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : KIT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, TOWER_PANE, tag);
  towerEach(S, (i) => towerTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], TOWER_PANE, tag));
  const edge = () => towerEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else kitFineIn(F.s, edge);
  kitFineIn(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 5); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright. It returns the deck's or the ridge's plan.
export function towerHip(K: { F: SbFace; e: number[]; fl: Flank[]; w: number; d: number; white: number; wall: number }, A: TowerR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number } = {}): TowerR {
  const F = K.F, E = towerFit(K, towerGrow(A, q.eave ?? 0.45), 0.03), v = y + TOWER_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => towerParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: TowerR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  towerFrus(F, E, y, E, v, trim); kitFineIn(F.s, () => towerLid(F, E, y, shade(trim, 0.6), -1));
  towerFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) towerFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) towerLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
export function towerRings(F: SbFace, t: number, o: number, P: TowerPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? KIT_LAMP : -1;
    if (r < 0.02) towerTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) towerTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else towerQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// (`cut`: that of the side.)
export const towerCut = (K: { flip: boolean }, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
export const towerCols = (L: number, W: TowerWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
export const towerSash = (K: { white: number }, F: SbFace, t: number, x: number, y: number, h: number, win: TowerWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
// A shelter of boards, `th` thick, round a plan and `out` past it, with lamplight under it. 4 triangles from afar.
export const towerSpread = (L: number, pitch: number, e = 0.4) => { const n = sbRound((L - 2 * e) / pitch, 1, 9); return Array.from({ length: n + 1 }, (_, i) => e + (L - 2 * e) * i / n); };
// The towers' entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open porch.
export const towerDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const towerWalk = (look: number, w: number, g = 2): NonNullable<BuildingType["entries"]> => [{ e: [ENTRY.recess, look, 0, g], w }, { e: [ENTRY.recess, look, 0, g - 0.4], w: w * 0.6 }];   // (an entrance at the back of a covered walk)
export const towerRep = (n: number, h: number) => Array.from({ length: Math.max(0, n) }, () => h);
export const towerFitPlain = (K: { e: number[]; w: number; d: number; F: SbFace }, A: TowerR): TowerR => [Math.max(A[0], -K.e[0]), Math.min(A[1], K.w + K.e[1]), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];
export const towerWarmBoards = (F: SbFace, A: TowerR, y: number) => {   // lamplight on the boards of a ceiling
  const p = sbPt(F, A[0], A[2]), q = sbPt(F, A[1], A[2]), r = sbPt(F, A[1], A[3]), v = sbPt(F, A[0], A[3]); F.s.aux.set(0, 0, KIT_SHINE); F.s.tri(p[0], y, p[1], q[0], y, q[1], r[0], y, r[1], TOWER_AMBER, [0, -1, 0], true); F.s.tri(p[0], y, p[1], r[0], y, r[1], v[0], y, v[1], TOWER_AMBER, [0, -1, 0], true); F.s.aux.set(0, 0, -1);
};
export const towerCurve = (t0: number, t1: number, y: number, h: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(t0 + t1) / 2 - Math.cos(f) * (t1 - t0) / 2, y + Math.sin(f) * h]; });
// A ribbon of glass in dark frames, a room every 3.2 m or so.
export const towerRibbon = (F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, cell: number, v = 0) => { if (t1 - t0 > 0.3 && y1 - y0 > 0.2) sbQ(F, t0, t1, o, y0, y1, 0xffffff, TOWER_RIB, cell, sbRound((t1 - t0) / 3.2, 1), v + 1 - 62 / 128, 36 / 128); };
// Where a tower at the design's own end, or at the other, begins: a little past a street corner, and 6 cm in from a neighbour.
export const towerEdgeStreet = (K: { fl: Flank[] }, k = 0) => (K.fl[k] === "street" ? -0.32 : 0.1);
export const towerStair = (K: { s: Batch; F: SbFace }, t: number, o: number, y: number, c: number) => kitFineIn(K.s, () => towerBox(K.F, [t, t + 2.6, o - 3, o], y, y + 2.2, c));   // the stair's house on a flat roof
// Whether R stands against a neighbour's side of the lot at end k.
export const towerFlush = (b: Building, R: SbRect, k: number) => b.flank[k] !== "street" && (k ? b.a1 - R.a1 : R.a0 - b.a0) < 1.1;
export const towerSpan = (R: SbRect) => [R.a1 - R.a0, R.n1 - R.n0] as const;
export const towerCap = (F: SbFace, P: TowerPlan, y: number, c: number, up = 1) => { for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, up], c); };
export function towerFace({ b, s }: { b: Building; s: Batch }, P: SbRect, q: number): SbFace { const F = sbFace(b, s, P, q); if (q % 3 === 0) { F.c0 = !towerFlush(b, P, 0); F.c1 = !towerFlush(b, P, 1); } return F; }
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
export const towerEdge = (K: { fl: Flank[] }, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.1 : 0.1);
// A chimney with a cap.
export const towerChimney = (K: { F: SbFace; s: Batch }, t: number, o: number, y0: number, y1: number, c: number, x = 0.95) => {
  towerBox(K.F, [t - x / 2, t + x / 2, o - 0.4, o + 0.4], y0, y1, c); kitFineIn(K.s, () => towerBox(K.F, [t - x / 2 - 0.09, t + x / 2 + 0.09, o - 0.49, o + 0.49], y1 - 0.34, y1 - 0.12, shade(c, 1.15), "fblrtu"));
};
// A wall of one material, in one quad: clapboards and upright boards are crops of tiles, whose lines run on however wide it is.
export function towerCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: TowerMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "lap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.02, 0.1, 0, Math.max(0.2, h / 3.4)); else if (mat === "board") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, l / 3.4, 0.06, 0.6); else if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c);
  else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, mat === "stone" ? 2 : 0), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// Bands of steel-framed glass, a storey each, between `m` of wall at either end, with posts every `pier` m.
export const towerBands = (K: { fr: number[]; cell: number; dark: number }, q: { mat?: TowerMat; m?: number; pier?: number; pc?: number; sill?: number } = {}): TowerSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = towerFull(K, F), m = full ? q.m ?? 0.5 : L * 0.28, k = sbRound((L - 2 * m) / 2.7, 1); towerCover(F, 0, L, y0, y0 + n * fh, c, q.mat ?? "board");
  towerEach(n, (f) => sbQ(F, m, L - m, 0.026, y0 + f * fh + (q.sill ?? 0.8), y0 + (f + 1) * fh - 0.45, 0xffffff, TOWER_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128));
  if (q.pier && full) { const i1 = sbRound((L - 2 * m) / q.pier, 1); for (let i = 0; i <= i1; i++) { const t = m + (L - 2 * m) * i / i1; sbQ(F, t - 0.14, t + 0.14, 0.09, y0, y0 + n * fh, q.pc ?? K.dark); } }
};
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
export function towerCore(K: { b: Building; s: Batch; R: SbRect; fr: number[]; mat: TowerMat }, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  kitFineIn(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
