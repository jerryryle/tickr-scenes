// Building types: Seacliff's arcaded harbour offices, domed hotels, stepped white terraces, hotels behind sun screens, glass offices under white slabs, and bell-walled halls.
// White is the rule, so each building is told from the next by its outline and by the depth of its shadows: tiers of arches with a walk behind them, domes on drums, cubes that climb, screens and cut-outs.
// A building's model picks its massing and its roof.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. whtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. whtMass draws storeys over a rectangle and whtPoly over any outline, with a skin (whtWalls, whtGreat, whtHoles, whtSea) on each side that shows. whtTiers puts tiers of arches (whtArches) before them.
// 3. whtDome, whtBarrel, whtCross (a pediment with its roof), whtLong and whtHip draw the roofs, and whtFlat a terrace, which whtLive furnishes.
// 4. whtBellWall, whtBelfry and whtClock draw what a hall or an office is known by, and whtSlab a floor's edge of any outline.
//
// What stays past Batch.fineFrom's distance is the masses, the arches, the windows' columns and bands, the screens and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { seamRing } from "./streetcablehouses.ts";
import { SB_G, SB_OVER, sbArch, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSlope, sbToBack, sbTri, sbVar, sbWall } from "./streetblocks.ts";

// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const WHT_SHINE = -6, WHT_LAMP = -5;
const WHT_LEAF = 0x5f8a4c, WHT_AMBER = 0xffb860, WHT_IRON = 0x2b2c2e, WHT_GOLD = 0xd0a040, WHT_PANE = 0x3d5468, WHT_BLOOM = 0xd6317e, WHT_WATER = 0x46b8cc;

// A window is a column of a tile, `w` m wide, one to a storey, which is all that shows from afar. Close by, a sash with small white panes (`crop`) covers it, from `foot` to `top` of the storey.
// (The sashes are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
interface WhtWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
const WHT_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 37, 17, 91, 102];
const WHT_SIX: WhtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 37, x1: 91, w: 1.26, crop: WHT_PANES, foot: 0.255, top: 0.875 };
const WHT_STONE: WhtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 35, x1: 92, w: 1.4, crop: WHT_PANES, foot: 0.18, top: 0.91 };
const WHT_WIDE: WhtWin = { tile: sbVar(FACADE.VICT_MILL, 2), x0: 16, x1: 112, w: 2.7, foot: 0.2, top: 0.92 };
const WHT_ROUND: WhtWin = { tile: sbVar(FACADE.VICT_GRAND, 2), x0: 32, x1: 96, w: 1.6, foot: 0.12, top: 0.9 };
const WHT_STEEL_TILE = sbVar(FACADE.VICT_SHOPWIN, 3), WHT_STEEL: SbCrop = [WHT_STEEL_TILE, 10, 26, 118, 62], WHT_LONE: SbCrop = [WHT_STEEL_TILE, 10, 26, 46, 62];
const WHT_PLATE: WhtWin = { tile: sbVar(FACADE.VICT_MILL, 2), x0: 16, x1: 112, w: 2.5, crop: [WHT_STEEL[0], 10, 26, 82, 62], foot: 0.2, top: 0.92 };   // (for ground floors since the forties)

type WhtR = readonly [t0: number, t1: number, back: number, front: number];
type WhtPt = readonly [number, number];
type WhtMat = "stone" | "plain";
interface WhtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  stairs: number[][];                // [side, t0, t1]: where a flight of steps stands against a side of the mass being drawn, so that no window goes behind it
  mat: WhtMat; wall: number; white: number; dark: number; roof: number; base: number; two: number; dome: number; wash: number; deck: number; tiled: boolean;   // (`white`: the paint of the edges. `dark`: window frames and iron. `base`: the stone foot. `two`: the doors and shutters. `dome`: the domes' blue. `wash`: the walls in the shade of a loggia. `deck`: a terrace. `tiled`: whether its sloping roofs are of red tile)
}
const whtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const whtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const whtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const whtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };
// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function whtStart(b: Building, s: Batch, rnd: Rand): WhtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const mat: WhtMat = b.mat === "stone" ? "stone" : "plain", blue = (c: number) => (c & 255) > (c >> 16 & 255) + 40 && whtGrey(c) < 160, dome = blue(b.trim) ? b.trim : blue(b.accent) ? b.accent : [0x1f5fae, 0x2f86c8][Mi(97, 2)];
  const white = lerpColor(0xfffaf0, b.wall, 0.1), two = whtGrey(b.trim) < 165 ? b.trim : dome, pale = whtGrey(b.wall) > 235 && mat === "plain", wash = pale ? lerpColor(b.wall, [0xf2c890, 0x9cc8e0, 0xeca890, 0xd8ccb0][Mi(96, 4)], 0.55) : lerpColor(b.wall, 0x8a5a40, 0.14);
  return {
    b, s, M, Mi, R, G, stairs: [], F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.08 : -0.02)), mat, wall: b.wall, white, dark: lerpColor(shade(two, 0.6), 0x2b3338, 0.4), roof: b.roof, tiled: (b.roof & 255) < 110, base: mat === "stone" ? shade(b.wall, 0.86) : lerpColor(0xc8b89c, b.wall, 0.4), two, dome, wash,
    deck: lerpColor(0xe2d6c0, b.wall, 0.25),
  };
}
const whtRect = (K: WhtKit, A: WhtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function whtSide(K: WhtKit, A: WhtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const whtFull = (K: WhtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether t0..t1 of a face is clear of the steps against it.
const whtClear = (K: WhtKit, F: SbFace, t0: number, t1: number) => !K.stairs.some(([k, a, z]) => k === F.which && t1 > a && t0 < z);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const whtParty = (K: WhtKit, A: WhtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const whtCorner = (K: WhtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.045 : 0.1);
const whtGrow = (A: WhtR, e: number, o = e): WhtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const whtOff = (K: WhtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const whtFit = (K: WhtKit, A: WhtR, x = 0): WhtR => [Math.max(A[0], -K.e[0] + whtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - whtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

const whtLid = (F: SbFace, A: WhtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function whtFrus(F: SbFace, A: WhtR, y0: number, B: WhtR, y1: number, c: number, sides = "fblr") {
  const P = (R: WhtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as whtFrus's sides with "t" its top and "u" its underside.
function whtBox(F: SbFace, A: WhtR, y0: number, y1: number, c: number, parts = "fblrt") {
  whtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) whtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) whtLid(F, A, y0, shade(c, 0.55), -1);
}
// sbTri and sbSlope, with a tag, so that they shine after dark.
function whtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const whtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { whtTri(F, p, q, r, h, c, tag); whtTri(F, p, r, v, h, c, tag); };
const whtWarm = (F: SbFace, A: WhtR, y: number) => whtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], WHT_AMBER, WHT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower.
function whtCornice(K: WhtKit, A: WhtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0) {
  for (const q of [0, 1, 2]) {
    if (q && K.fl[q - 1] === "party") continue;
    const F = whtSide(K, A, q), o = Math.min(out, F.high); if (o < 0.05) continue;
    sbBar(F, 0, F.L, y - h * 0.45, y, o, c, 0, "ftu"); whtFine(K.s, () => sbBar(F, 0, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fu"));
    if (brackets && whtFull(K, F)) whtFine(K.s, () => { const a = q ? 0 : from, l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); whtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h * 1.25, y - h * 0.45 - 0.004, o * 0.8, c, 0, "fe"); }); });
  }
}
// A round or square column with a base and a capital. 10 triangles from afar, or 6.
function whtColumn(F: SbFace, t: number, o: number, y0: number, y1: number, r: number, c: number, round = true) {
  const [x, z] = sbPt(F, t, o), cap = r * 1.32;
  if (round) F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, 5); else whtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "flr");
  whtFine(F.s, () => { if (r >= 0.2) whtBox(F, [t - cap, t + cap, o - cap, o + cap], y0, y0 + 0.22, c, "flrt"); if (r >= 0.2 && round) whtBox(F, [t - cap, t + cap, o - cap, o + cap], y1 - 0.24, y1 - 0.004, c, "flr"); });
}
// A flag on a pole.
const whtFlag = (K: WhtKit, t: number, o: number, y: number, h: number, c: number) => whtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o), v = y + h - 0.1; K.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xe0dccc, 3);
  for (const k of [1, -1]) sbSlope(F, [t + 0.07, o, v], [t + 1.6, o + 0.12, v - 0.1], [t + 1.6, o + 0.12, v - 1], [t + 0.07, o, v - 0.92], [0, k, 0], c);
});
// A disc on a wall, and a clock, whose face shines after dark.
function whtDisc(F: SbFace, t: number, o: number, y: number, r: number, c: number, tag = -1, n = 8) {
  const P = (i: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o, y + Math.sin(a) * r]; };
  for (let i = 1; i + 1 < n; i++) whtTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c, tag);
}
function whtClock(F: SbFace, t: number, y: number, r: number, rim: number, o = 0) {
  whtFine(F.s, () => whtDisc(F, t, o + 0.035, y, r * 1.2, rim)); whtDisc(F, t, o + 0.055, y, r, 0xf6ecd0, WHT_SHINE);
  whtFine(F.s, () => { for (const [a, l, z] of [[0.9, 0.5, 0.072], [-1.2, 0.76, 0.088]]) { const x = Math.sin(a), v = Math.cos(a), g = r * 0.07; sbSlope(F, [t - v * g, o + z, y + x * g], [t + v * g, o + z, y - x * g], [t + x * l * r + v * g, o + z, y + v * l * r - x * g], [t + x * l * r - v * g, o + z, y + v * l * r + x * g], [0, 1, 0], 0x2a2622); } });
}
// A tall window under a round head that rises by `rise` from ys: glass, bars, a white ring and a sill. 8 triangles from afar.
interface WhtArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
function whtArch(K: WhtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: WhtArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point || r < 1.25 ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : WHT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, WHT_PANE, tag);
  whtEach(S, (i) => whtTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], WHT_PANE, tag));
  const edge = () => whtEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else whtFine(F.s, edge);
  whtFine(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 4); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}

// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, WHT_EAVE tall.
const WHT_EAVE = 0.26;
const WHT_SHAPES: Record<string, WhtPt[]> = {
  gable: [[0, 0], [1, 1]],
  gambrel: [[0, 0], [0.34, 0.66], [1, 1]],
  round: [[0, 0], [0.1, 0.44], [0.32, 0.74], [0.62, 0.93], [1, 1]],
  arc: [[0, 0], [0.12, 0.44], [0.44, 0.84], [1, 1]],
};
function whtOutline(shape: string, x0: number, x1: number, y: number, rise: number, at = 0.5): WhtPt[] {
  const m = x0 + (x1 - x0) * at, S = WHT_SHAPES[shape], v = y + WHT_EAVE, up = (e: number) => S.map(([u, h]): WhtPt => [e + (m - e) * u, v + h * rise]);
  return [[x0, y], ...up(x0), ...up(x1).reverse().slice(1), [x1, y]];
}
interface WhtPrism { c?: number; end?: number | [number, number]; trim?: number; along?: boolean; rake?: number; ends?: [boolean, boolean]; glass?: boolean }
// A solid roof over an outline, from e0 to e1. `along`: its ridge runs along the front, the outline is in o from the front back, and e0 and e1 are places t. Else its ridge runs back, the outline is in t and
// its front end, at e1, is a gable with white boards along its rakes. `glass`: an upright stretch in it is a row of windows. `ends`: which ends have rakes.
function whtPrism(K: WhtKit, P: WhtPt[], e0: number, e1: number, q: WhtPrism = {}) {
  const F = K.F, al = !!q.along, c = q.c ?? K.roof, trim = q.trim ?? K.white, n = P.length, m = (P[0][0] + P[n - 1][0]) / 2, y = P[0][1], at = (p: WhtPt, e: number): SbP3 => (al ? [e, p[0], p[1]] : [p[0], e, p[1]]);
  const end = typeof q.end === "object" ? q.end : [q.end ?? K.wall, q.end ?? K.wall], base = Math.min(P[0][0], P[n - 1][0]), wide = Math.abs(P[n - 1][0] - P[0][0]), top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p = P[i], r = P[i + 1], dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) < 0.01) continue;
    const nx = -dy * Math.sign(P[n - 1][0] - P[0][0]), ny = Math.abs(dx), h: SbP3 = al ? [0, nx, ny] : [nx, 0, ny];   // (the first side climbs and the second falls)
    const eave = i === 0 || i === n - 2, tone = al ? (nx > 0 ? 1.04 : 0.86) : (nx > 0) === (F.da > 0) ? 0.92 : 1.05;
    if (q.glass && al && !eave && Math.abs(dx) < 0.01) { const o = p[0], [a, z] = [Math.min(p[1], r[1]), Math.max(p[1], r[1])]; sbWall(F, e0, o, e1, o, 0, nx, a, z, nx > 0 ? 0xffffff : 0xb8b8b8, WHT_STEEL[0], K.cell + 3, sbRound((e1 - e0) / 2.6, 1), 1 - 62 / 128, 36 / 128); continue; }
    sbSlope(F, at(p, e0), at(p, e1), at(r, e1), at(r, e0), h, eave ? shade(trim, nx > 0 || !al ? 1 : 0.86) : shade(c, tone));
  }
  // (An inner outline, for the rakes' lower edges.)
  const k = q.rake ?? 0.32, inner = P.map(([x, v]): WhtPt => [m + (x - m) * (1 - 2 * k / wide), Math.max(y, y + (v - y) * (1 - k * 1.15 / (top - y)))]);
  for (const [i, e, s] of [[0, e0, -1], [1, e1, 1]] as const) {
    const h: SbP3 = al ? [s, 0, 0] : [0, s, 0], foot: SbP3 = al ? [e, m, y] : [m, e, y], col = shade(end[i], s < 0 && !al ? 0.84 : 0.97), party = al && K.fl[i] === "party" && (i ? e1 > K.w - 0.3 : e0 < 0.3);
    for (let j = 0; j + 1 < n; j++) if (Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) > 0.01) sbTri(F, foot, at(P[j], e), at(P[j + 1], e), h, col);
    if (party || (!al && s < 0) || q.ends?.[i] === false || k <= 0) continue;
    const rakes = () => { for (let j = 0; j + 1 < n; j++) sbSlope(F, at(P[j], e + s * 0.03), at(P[j + 1], e + s * 0.03), at(inner[j + 1], e + s * 0.03), at(inner[j], e + s * 0.03), h, trim); }; if (al) whtFine(F.s, rakes); else rakes();
  }
  whtFine(F.s, () => whtLid(F, al ? [e0, e1, base, base + wide] : [base, base + wide, e0, e1], y, shade(trim, 0.6), -1));
}
// The usual two: a roof whose ridge runs along the front over a plan, and a gable that faces the street with its roof running back. They return the ridge's height.
interface WhtRoof extends WhtPrism { shape?: string; at?: number; eave?: number; side?: number }
function whtLong(K: WhtKit, A: WhtR, y: number, rise: number, q: WhtRoof = {}): number {
  const E = whtFit(K, whtGrow(A, q.side ?? 0.28, q.eave ?? 0.42)); whtPrism(K, whtOutline(q.shape ?? "gable", E[3], E[2], y, rise, q.at), E[0], E[1], { ...q, along: true }); return y + WHT_EAVE + rise;
}
function whtCross(K: WhtKit, A: WhtR, y: number, rise: number, q: WhtRoof = {}): number {
  const E = whtFit(K, [A[0] - (q.side ?? 0.3), A[1] + (q.side ?? 0.3), A[2], A[3] + (q.eave ?? 0.3)]); whtPrism(K, whtOutline(q.shape ?? "gable", E[0], E[1], y, rise, q.at), E[2], E[3], q); return y + WHT_EAVE + rise;
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright. It returns the deck's or the ridge's plan.
function whtHip(K: WhtKit, A: WhtR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number } = {}): WhtR {
  const F = K.F, E = whtFit(K, whtGrow(A, q.eave ?? 0.45), 0.03), v = y + WHT_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => whtParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: WhtR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  whtFrus(F, E, y, E, v, trim); whtFine(F.s, () => whtLid(F, E, y, shade(trim, 0.6), -1));
  whtFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) whtFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) whtLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function whtRings(F: SbFace, t: number, o: number, P: WhtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? WHT_LAMP : -1;
    if (r < 0.02) whtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) whtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else whtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// An open top to a square tower: four white posts, a bell, and lamplight under its ceiling. It returns the posts' top.
function whtBelfry(K: WhtKit, A: WhtR, y: number, h: number, q: { bell?: boolean; c?: number; arch?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.white, x = Math.min(0.5, (A[1] - A[0]) * 0.17), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.2;
  for (const a of [A[0], A[1] - x]) for (const e of [A[2], A[3] - x]) { const P: WhtR = [a, a + x, e, e + x]; whtBox(F, P, y, y + h, c, a < t ? "fr" : "fl"); whtFine(F.s, () => whtBox(F, P, y, y + h, c, a < t ? "bl" : "br")); }
  whtFine(F.s, () => {
    const B = whtGrow(A, 0.05); whtBox(F, B, y + h * 0.92, y + h - 0.004, shade(c, 1.05), "fblr"); whtBox(F, B, y + 0.02, y + 0.16, c); whtWarm(F, whtGrow(A, -0.02), y + h - 0.02);
    if (q.arch !== false) { const w = whtSide(K, A, 0), g = Math.min((w.L - 2 * x) / 2, h * 0.4); for (const [q, k] of [[w, 1], [whtSide(K, [A[0], A[1], A[3] - 0.07, A[3]], 3), 0.8]] as const) sbArch(q, x, w.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, k < 1 ? 0 : -0.04, shade(c, k), 4); }
    sbQ(F, A[0] + x, A[1] - x, A[3] - 0.1, y + 0.16, y + 0.75, shade(c, 0.95)); sbWall(F, A[0] + x, A[3] - 0.12, A[1] - x, A[3] - 0.12, 0, -1, y + 0.16, y + 0.75, shade(c, 0.76));
    if (q.bell !== false) { const [px, pz] = sbPt(F, t, o); whtRings(F, t, o, [[r, y + h * 0.34], [r * 0.4, y + h * 0.78]], () => 0xb08c3e, 5); K.s.tubeSeg(px, y + h * 0.87, pz, 0.06, h * 0.22, WHT_IRON, 3); }
  });
  return y + h;
}
// A flat top with a parapet, `ph` tall, on every side.
function whtFlat(K: WhtKit, A: WhtR, y: number, ph: number, c: number, cap = K.white) {
  whtLid(K.F, A, y + 0.02, K.deck);
  for (const q of [0, 1, 2, 3]) {
    const E = whtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; const wall = () => sbQ(E, e, E.L - e, side ? -e : 0, y, y + ph, q ? shade(c, 0.94) : c); if (q === 3) whtFine(K.s, wall); else wall();
    whtFine(K.s, () => { sbWall(E, 0.24, -0.24, E.L - 0.24, -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

type WhtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
// A wall of one material, in one quad.
function whtCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: WhtMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c); else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. `l`, `r`: the height over which a side inside the lot shows over what stands against it. It returns its top.
function whtMass(K: WhtKit, A: WhtR, y0: number, n: number, fh: number, c: number, skin: WhtSkin, q: { l?: number; r?: number; seed?: number } = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined);
  sbBody(K.b, K.s, whtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, WHT_SIX.tile, n);
  for (const k of skins) {
    const F = whtSide(K, A, k), hid = k ? whtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
    if (k && !sbToBack(K.b, whtRect(K, A))) whtFine(K.s, () => sbWall(F, F.L, -0.06, F.L, 0, 1, 0, y0, y, c));   // (the skin's end at the back, past the solid behind it)
  }
  for (const k of [1, 2]) if (!skins.includes(k)) sbWall(K.F, A[k - 1], A[3] - 0.06, A[k - 1], A[3], k > 1 ? 1 : -1, 0, y0, y, c);   // (the front skin's ends at a neighbour)
  seamRing(K.F, A[0], A[1], A[2], A[3], y); return y;
}
// A wall with a column of windows to a bay. `n`: how many columns the front has, between `in` and `out` from its ends, or either side of a middle `gap`. `back`: the colour of what stands behind each sash
// close by: shutters, or (`lintel`) a stone lintel and sill. `at`: the front's columns, one by one. `cut`: how much of each side, from the front back, a tower stands over. `corner`: boards or quoins down its ends. `belt`: a band between storeys. `pier`: piers of that width between bays.
interface WhtWall { win: WhtWin; pitch: number; at?: number[]; mat?: WhtMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
// (`cut`: that of the side.)
const whtCut = (K: WhtKit, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
const whtCols = (L: number, W: WhtWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
const whtSash = (K: WhtKit, F: SbFace, t: number, x: number, y: number, h: number, win: WhtWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else if (win.crop) sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); else for (const [p, q] of [[t - x / 2 - 0.4, t - x * 0.42], [t + x * 0.42, t + x / 2 + 0.4]]) sbQ(F, p, q, 0.05, a + 0.12, z - 0.42, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
const whtWalls = (K: WhtKit, W: WhtWall): WhtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, full = whtFull(K, F), front = F.which === 0, mat = W.mat ?? K.mat, w = W.win; whtCover(F, 0, L, y0, top, c, mat);
  const cut = whtCut(K, F, W.cut), cols = (full ? whtCols(L, W, front, cut) : whtCols(L, { win: w, pitch: 5 }, false, cut)).filter((t) => whtClear(K, F, t - w.w / 2 - 0.1, t + w.w / 2 + 0.1)), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), at = W.pair && full && p > 2 * w.w + 0.9 ? cols.flatMap((t) => [t - W.pair! / 2, t + W.pair! / 2]) : cols, x = Math.min(w.w, p * 0.8);
  at.forEach((t, i) => sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, w.tile, K.cell + i + seed + w.x0 / 128, (w.x1 - w.x0) / 128, 0, n));
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) if (full || t < 1) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, top, W.corner);
  if (!full) return;
  whtFine(F.s, () => { if (w.crop || W.back !== undefined) at.forEach((t, i) => whtEach(n, (f) => whtSash(K, F, t, x, y0 + f * fh, fh, w, { ...W, back: p < x + 1 && !W.lintel ? undefined : W.back }, K.cell + i * 3 + f + seed))); });
  if (W.belt !== undefined) whtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.078, y0 + f * fh - 0.14, y0 + f * fh + 0.12, W.belt!); });
  if (W.pier) { const u = W.pier / 2, col = W.pc ?? shade(c, 1.06), a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0); for (let i = 0; i <= cols.length; i++) { const t = whtClamp(i ? i < cols.length ? (cols[i - 1] + cols[i]) / 2 : z : a, a + u + 0.02, z - u - 0.02); sbQ(F, t - u, t + u, 0.14, y0, top, col); whtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, t + k * u, 0, t + k * u, 0.14, k, 0, y0, top, shade(col, 0.84)); }); } }
};
// Tall round-headed windows through the first `h` storeys, one to a bay, and a row of small windows in each storey over them. `lit`: the share of them lit after dark.
interface WhtHall extends WhtArchO { h: number; n?: number; pitch?: number; in?: number; out?: number; cut?: number[]; gap?: number; most?: number; mat?: WhtMat; corner?: number; pier?: number; pc?: number; flat?: number; back?: number; share?: number; win?: WhtWin }
const whtGreat = (K: WhtKit, W: WhtHall): WhtSkin => (F, y0, n, fh, c, seed) => {
  if (!whtFull(K, F)) { whtWalls(K, { win: W.win ?? WHT_ROUND, pitch: 4, mat: W.mat, corner: W.corner, cut: W.cut })(F, y0, n, fh, c, seed); return; }
  const L = F.L, front = F.which === 0, h = Math.min(W.h, n), a0 = front ? W.in ?? 0.4 : 0.4 + whtCut(K, F, W.cut), gap = front ? W.gap ?? 0 : 0, room = L - a0 - (front ? W.out ?? a0 : 0.4) - gap, m = front && W.n ? W.n : sbRound(room / Math.max(W.pitch ?? 3.4, room / 5), 1), p = room / m, x = Math.min(p * 0.6, W.most ?? 2.3, h * fh * 0.5);
  whtCover(F, 0, L, y0, y0 + n * fh, c, W.mat ?? K.mat); const ye = y0 + h * fh - 0.7, r = W.flat ?? (W.point ? x * 0.8 : x / 2);
  whtEach(m, (i) => {
    const t = a0 + p * (i + 0.5) + (gap && i >= m / 2 ? gap : 0); if (W.back !== undefined) whtFine(F.s, () => sbQ(F, t - x / 2 - 0.62, t + x / 2 + 0.62, 0.02, y0 + 0.7, ye - r, W.back!));
    whtArch(K, F, t - x / 2, t + x / 2, y0 + 0.6, ye - r, r, { ...W, lit: K.M(60 + i + seed) < (W.share ?? 0.7) });
    for (let f = h; f < n; f++) { const w = W.win ?? WHT_SIX, u = Math.min(w.w, p * 0.6); sbQ(F, t - u / 2, t + u / 2, 0.026, y0 + f * fh, y0 + (f + 1) * fh, c, w.tile, K.cell + i + f + w.x0 / 128, (w.x1 - w.x0) / 128, 0, 1); whtFine(F.s, () => whtSash(K, F, t, u, y0 + f * fh, fh, w, {}, K.cell + i + f)); }
    if (W.pier && i < m - 1 && !(gap && i === m / 2 - 1)) { const q = t + p / 2, u = W.pier / 2, col = W.pc ?? K.white; sbQ(F, q - u, q + u, 0.13, y0, y0 + n * fh, col); whtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, q + k * u, 0, q + k * u, 0.13, k, 0, y0, y0 + n * fh, shade(col, 0.84)); }); }
  });
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, y0 + n * fh, W.corner);
};

// Points round a middle: an arc from angle a0 to a1 (0 along t, a quarter turn out of the front) in `n` stretches, and a whole drum.
const whtArc = (t: number, o: number, r: number, a0: number, a1: number, n: number): WhtPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; });
const whtNgon = (t: number, o: number, r: number, n = 8, turn = 0.5): WhtPt[] => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 * (i + turn) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; });
const whtMid = (P: WhtPt[]): WhtPt => [P.reduce((v, p) => v + p[0], 0) / P.length, P.reduce((v, p) => v + p[1], 0) / P.length];
// An outline grown by `e` m round its middle, and one kept inside what the lot allows high up.
const whtSwell = (P: WhtPt[], e: number): WhtPt[] => { const m = whtMid(P); return P.map((p) => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1; return [p[0] + (p[0] - m[0]) / l * e, p[1] + (p[1] - m[1]) / l * e]; }); };
const whtKeep = (K: WhtKit, P: WhtPt[], x = 0): WhtPt[] => P.map((p) => [whtClamp(p[0], -K.e[0] + 0.02 + x, K.w + K.e[1] - 0.02 - x), whtClamp(p[1], -K.d - 0.02 + x, K.F.high - 0.03 - x)]);
const whtTurn = (P: WhtPt[]) => Math.sign(P.reduce((v, p, i) => { const q = P[(i + 1) % P.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0));
// A level face over any outline, cut into triangles ear by ear.
function whtDeck(F: SbFace, P: WhtPt[], y: number, c: number, up = 1, tag = -1) {
  const L = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; }), turn = whtTurn(L), side = (a: WhtPt, b: WhtPt, p: WhtPt) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * turn;
  const put = (a: WhtPt, b: WhtPt, e: WhtPt) => whtTri(F, [a[0], a[1], y], [b[0], b[1], y], [e[0], e[1], y], [0, 0, up], c, tag);
  while (L.length > 3) {
    const n = L.length; let i = L.findIndex((b, k) => { const a = L[(k + n - 1) % n], e = L[(k + 1) % n]; return side(a, b, e) > 1e-4 && !L.some((p) => p !== a && p !== b && p !== e && side(a, b, p) >= -1e-6 && side(b, e, p) >= -1e-6 && side(e, a, p) >= -1e-6); });
    if (i < 0) i = 0; put(L[(i + n - 1) % n], L[i], L[(i + 1) % n]); L.splice(i, 1);
  }
  put(L[0], L[1], L[2]);
}
// The side of an outline from p to q as a face, looking out. `which` is 4 for one against a neighbour, 3 for one that looks to the back or over a gap, and else 0.
function whtEdge(K: WhtKit, p: WhtPt, q: WhtPt, turn: number): SbFace {
  const F = K.F, l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], nt = u[1] * turn, no = -u[0] * turn, k = nt < 0 ? 0 : 1, end = Math.abs(nt) > 0.9, edge = k ? Math.min(p[0], q[0]) > K.w - 0.3 : Math.max(p[0], q[0]) < 0.3;
  const which = end && edge && K.fl[k] === "party" ? 4 : no < -0.6 || (end && edge && K.fl[k] === "gap") ? 3 : 0, room = Math.min(no > 0.05 ? F.high - Math.max(p[1], q[1]) : 1, nt < -0.05 ? Math.min(p[0], q[0]) + K.e[0] : 1, nt > 0.05 ? K.w - Math.max(p[0], q[0]) + K.e[1] : 1, no < -0.05 ? Math.min(p[1], q[1]) + K.d + 0.02 : 1);
  return { ...F, a: F.a + F.da * p[0], n: F.n - p[1], da: F.da * u[0], dn: -u[1], oa: F.da * nt, on: -no, L: l, which, low: room, high: room, c0: false, c1: false };
}
// `n` storeys over any outline, hollow, with a skin on each side. `lid`: its roof's colour. It returns its top.
function whtPoly(K: WhtKit, P: WhtPt[], y0: number, n: number, fh: number, c: number, skin: WhtSkin, q: { seed?: number; lid?: number; mat?: WhtMat } = {}): number {
  const y = y0 + n * fh, turn = whtTurn(P);
  P.forEach((p, i) => { const r = P[(i + 1) % P.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = whtEdge(K, p, r, turn); if (F.which === 4) whtCover(F, 0, F.L, y0, y, c, q.mat ?? K.mat); else skin(F, y0, n, fh, c, (q.seed ?? 0) + i * 3); });
  whtSwell(P, -0.05).forEach((p, i, Q) => { const r = Q[(i + 1) % Q.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 1) return; const F = whtEdge(K, p, r, turn); sbSeam(F, 0, 0, F.L, 0, 0, 1, y, 0.03); });   // (the seam under the roof, as seamRing)
  whtDeck(K.F, P, y + 0.012, q.lid ?? K.deck); return y;
}
// A parapet round an outline.
function whtRim(K: WhtKit, P: WhtPt[], y: number, h: number, c: number, cap = K.white) {
  const I = whtSwell(P, -0.3), turn = whtTurn(P);
  P.forEach((p, i) => { const j = (i + 1) % P.length, r = P[j]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = whtEdge(K, p, r, turn); sbQ(F, 0, F.L, 0, y, y + h, c); whtFine(K.s, () => { sbSlope(K.F, [p[0], p[1], y + h], [r[0], r[1], y + h], [I[j][0], I[j][1], y + h], [I[i][0], I[i][1], y + h], [0, 0, 1], cap); const G = whtEdge(K, I[i], I[j], -turn); if (G.L > 0.1) sbQ(G, 0, G.L, 0, y, y + h, shade(c, 0.74)); }); });
}
// A slab of any outline from y0 to y1, with a top, and an underside that is lamplit (`lit`) or dark.
function whtSlab(K: WhtKit, P: WhtPt[], y0: number, y1: number, c: number, q: { top?: number; lit?: boolean; x?: number } = {}): WhtPt[] {
  const Q = whtKeep(K, P, q.x), turn = whtTurn(Q); Q.forEach((p, i) => { const r = Q[(i + 1) % Q.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = whtEdge(K, p, r, turn); sbQ(F, 0, F.L, 0, y0, y1, shade(c, 1 - 0.08 * Math.abs(F.oa))); });
  whtDeck(K.F, Q, y1, q.top ?? shade(c, 1.06)); whtFine(K.s, () => whtDeck(K.F, Q, y0, q.lit ? WHT_AMBER : shade(c, 0.5), -1, q.lit ? WHT_SHINE : -1)); return Q;
}
// A front with one rounded corner at t = 0, `r` round, over a plan.
const whtRounded = (A: WhtR, r: number, n = 5): WhtPt[] => [[A[0], A[2]], ...whtArc(A[0] + r, A[3] - r, r, Math.PI, Math.PI / 2, n), [A[1], A[3]], [A[1], A[2]]];
const whtBox4 = (A: WhtR): WhtPt[] => [[A[0], A[2]], [A[0], A[3]], [A[1], A[3]], [A[1], A[2]]];

// A terrace before a wall at `back`: a deck behind a coloured board `h` tall, with shrubs along it. 8 triangles from afar.
function whtTray(K: WhtKit, A: WhtR, y: number, c: number, q: { h?: number; green?: boolean; lit?: boolean; th?: number } = {}) {
  const F = K.F, h = q.h ?? 0.85, th = q.th ?? 0.3; if (A[3] - A[2] < 0.25) return; whtBox(F, A, y - th, y + h, c, "flr"); whtLid(F, A, y + 0.05, K.deck);
  whtFine(K.s, () => { if (q.lit !== false) whtWarm(F, A, y - th); else whtLid(F, A, y - th, shade(c, 0.5), -1); sbWall(F, A[0] + 0.08, A[3] - 0.12, A[1] - 0.08, A[3] - 0.12, 0, -1, y + 0.05, y + h, shade(c, 0.75)); sbFlat(F, A[0], A[1], A[3] - 0.12, A[3], y + h, shade(c, 1.05)); });
  if (q.green !== false && A[1] - A[0] > 1.2) whtBox(F, [A[0] + 0.25, A[1] - 0.25, A[3] - 0.62, A[3] - 0.16], y + h - 0.12, y + h + 0.34, WHT_LEAF, "f"), whtFine(K.s, () => whtLid(F, [A[0] + 0.25, A[1] - 0.25, A[3] - 0.62, A[3] - 0.16], y + h + 0.34, WHT_LEAF));
}
// A timber or concrete pergola on posts, and a parasol.
function whtPergola(K: WhtKit, A: WhtR, y: number, h: number, c: number) {
  const F = K.F, n = sbRound((A[1] - A[0]) / 1.4, 2, 5), g = (A[1] - A[0] - 0.16) / n; whtFine(K.s, () => { whtBox(F, [A[0], A[1], A[3] - 0.19, A[3] - 0.01], y + h - 0.24, y + h, c, "fbt");
  for (const t of [A[0] + 0.12, A[1] - 0.12]) whtBox(F, [t - 0.08, t + 0.08, A[3] - 0.17, A[3] - 0.03], y, y + h - 0.23, shade(c, 0.9), "fblr");
  whtBox(F, [A[0], A[1], A[2] + 0.01, A[2] + 0.19], y + h - 0.24, y + h, c, "fbt"); for (const t of [A[0] + 0.12, A[1] - 0.12]) whtBox(F, [t - 0.08, t + 0.08, A[2] + 0.09, A[2] + 0.1], y, y + h - 0.23, shade(c, 0.9), "fb"); for (let i = 0; i <= n; i++) { const t = A[0] + 0.08 + g * i; whtBox(F, [t - 0.07, t + 0.07, A[2] - 0.12, A[3] + 0.12], y + h + 0.004, y + h + 0.14, shade(c, 1.05), "ft"); } });
}
const whtParasol = (K: WhtKit, t: number, o: number, y: number, r: number, c: number) => whtFine(K.s, () => { const [x, z] = sbPt(K.F, t, o); K.s.tubeSeg(x, y + 1.1, z, 0.05, 2.2, 0xd8d4c8, 3); whtRings(K.F, t, o, [[r, y + 2.1], [0, y + 2.75]], () => c, 5); whtRings(K.F, t, o, [[0.02, y + 2.5], [r, y + 2.09]], () => shade(c, 0.6), 5); });
// A wall of colour with windows of two widths scattered over it.
const whtHoles = (K: WhtKit): WhtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L; whtCover(F, 0, L, y0, y0 + n * fh, c, K.mat); if (!whtFull(K, F) && L < 3) return; const m = sbRound(L / (whtFull(K, F) ? 3.3 : 6), 1, 6), p = L / m;
  whtEach(n, (f) => whtEach(m, (i) => { const u = K.M(200 + seed * 3 + f * 7 + i); if (m > 1 && u < 0.24) return; const x = Math.min(u < 0.62 ? 1.1 : 2.2, p * 0.8) / 2, t = whtClamp(p * (i + 0.3 + 0.4 * K.M(300 + f * 5 + i)), x + 0.2, L - x - 0.2), a = y0 + f * fh + (u > 0.8 ? 0.35 : 0.85), z = y0 + (f + 1) * fh - 0.55; if (!whtClear(K, F, t - x - 0.1, t + x + 0.1)) return; whtFine(F.s, () => sbQ(F, t - x - 0.09, t + x + 0.09, 0.026, a - 0.09, z + 0.09, K.white)); sbPic(F, t - x, t + x, 0.04, a, z, x < 0.8 ? WHT_LONE : WHT_STEEL, 0xffffff, K.cell + f * 3 + i + seed, f); }));
};

// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function whtCore(K: WhtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = WHT_SIX.tile; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  whtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall. Without a shop it is a wall like those over it, on a stone foot, whose windows keep to `cols` (places t in the design's frame). With one it is glass between posts under a plain
// band for a sign. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface WhtGround { gh: number; c?: number; mat?: WhtMat; win?: WhtWin; cols?: number[]; back?: number; lintel?: boolean; thin?: boolean; pc?: number; arch?: boolean; corner?: number; band?: number; tall?: boolean; }
function whtGround(K: WhtKit, A: WhtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh) : A.gh, y1 = SB_G + gh, c = A.c ?? K.wall, mat = A.mat ?? K.mat, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0;
  const rise = deep && A.arch !== false ? 0.6 : 0, yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 + rise : 0, Math.min(3.2 + rise, gh - (b.shop ? 1.05 : 0.7))), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, pc = A.pc ?? K.white, rec = 0.32, dim = shade(c, 0.76), band = A.band ?? c;
  const glass: SbCrop = b.year < 1975 ? sbOldShop(b.shop) : [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 28, 122, 128], win = A.win ?? (WHT_STONE), cols = (A.cols ?? whtCols(w, { win, pitch: 3 })).map((t) => (K.flip ? w - t : t)).sort((p, q) => p - q);
  // Shop glass over t0..t1 of a face, `n` panes with their posts in front.
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / 3.1, 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, o: number, thick: number) => whtFine(s, () => { sbQ(H, t - x / 2, t + x / 2, o, SB_G, yh, pc); for (const k of [-1, 1]) sbWall(H, t + k * x / 2, o - thick, t + k * x / 2, o, k, 0, SB_G, yh, shade(pc, 0.82)); });
  const shopBay = (H: SbFace, t0: number, t1: number, seed: number) => { if (t1 - t0 < 0.05) return; const x = 0.42; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; } const { n, p } = panes(H, t0 + x, t1 - x, -rec, seed); whtFine(s, () => sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1)); if (A.arch) whtFine(s, () => { for (let i = 0; i < n; i++) sbArch(H, t0 + x + p * i + (i ? 0.15 : 0), t0 + x + p * (i + 1) - (i < n - 1 ? 0.15 : 0), yh - 0.7, 0.7, yh, -0.012, pc, 4); }); for (let i = 0; i <= n; i++) post(H, whtClamp(t0 + x + p * i, t0 + x / 2, t1 - x / 2), i % n ? 0.3 : x, 0, rec); };
  // One window of a plain wall, and the wall itself with its stone foot.
  const sash = (H: SbFace, t: number, i: number) => {
    const x = Math.min(win.w, 2.5), h = yh - SB_G + 0.35;
    if (!win.crop) { sbQ(H, t - x / 2, t + x / 2, 0.026, SB_G + 0.52, SB_G + 0.42 + h, c, win.tile, K.cell + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, 1); return; }
    const a = SB_G + (A.tall ? 0.75 : 1), z = yh + 0.12; sbPic(H, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, K.white, K.cell + i * 3); if (A.back !== undefined) whtFine(s, () => (A.lintel ? sbQ(H, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, A.back!) : sbQ(H, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, A.back!)));
  };
  const foot = (H: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.05) whtFine(s, () => sbQ(H, t0, t1, Math.min(0.08, H.low - 0.004), SB_G, SB_G + 0.5, K.base)); };
  const plain = (H: SbFace, t0: number, t1: number) => { whtCover(H, t0, t1, SB_G, y1, c, mat); foot(H, t0 + 0.012, t1 - 0.012); if (A.corner !== undefined) for (const t of [0.2, H.L - 0.2]) if (t > t0 + 0.19 && t < t1 - 0.19) sbQ(H, t - 0.18, t + 0.18, 0.062, SB_G + 0.52, y1, A.corner); };
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, WHT_SIX.tile); sbBody(b, s, R, yh, y1, band, fr, 0.06); const a = fr.includes(1) ? 0.06 : 0, z = w - (fr.includes(2) ? 0.06 : 0), H = { ...F, n: F.n + g };
    whtCover(H, a, z, SB_G, yh, c, mat); whtFine(s, () => { whtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.base); });
    if (b.shop) { for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i); } else cols.forEach((t, i) => { if ((t < k0 - 0.2 - win.w / 2 || t > k1 + 0.2 + win.w / 2) && t > 0.9 && t < w - 0.9) { const x = Math.min(win.w, 2.2) / 2; sbPic(H, t - x, t + x, 0.03, SB_G + 0.7, yh - 0.2, win.crop ?? WHT_PANES, K.white, K.cell + i); } });
    whtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.white, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = A.thin ? 0.17 : 0.29, ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.2, w / 6), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    const us = ts.filter((t) => t + r * 1.32 < k0 + 0.06 || t - r * 1.32 > k1 - 0.06).sort((p, q) => p - q); for (const t of us) whtColumn(F, t, -r * 1.32 - 0.02, SB_G, yh, r, pc, !!A.thin);
    if (rise) us.slice(1).forEach((q, i) => { const p = us[i] + r, z = q - r; if (z - p > 0.7 && (z < k0 || p > k1)) sbArch(F, p, z, yh - rise, rise, yh, -0.03, pc, 4); });
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; whtCover(V, 0, V.L, SB_G, yh, c, mat); foot(V, 0.02, V.L - 0.02); whtFine(s, () => sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim)); whtCols(V.L, { win, pitch: 3.4 }, false).forEach((t, i) => sash(V, t, 9 + i)); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
    sbQ(F, 0, w, 0, yh, y1, band);
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), shop = b.shop > 0; whtCore(K, y1, c, shop ? rec + 0.06 : 0.06);
    const middle = (p: number, q: number, ya: number, yb: number) => { if (q - p > 0.01 && yb - ya > 0.01) whtCover(F, p, q, ya, yb, c, shop ? "plain" : mat); }, ym = shop ? yh : y1;   // (the wall round the door)
    if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; middle(t0, p, SB_G, ym); middle(z, t1, SB_G, ym); middle(p, z, C.y1 - 0.01, ym); } else middle(t0, t1, SB_G, ym);
    if (shop) { shopBay(F, 0, t0, 1); shopBay(F, t1, w, 31); whtFine(s, () => { sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, yh, dim); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, yh, dim); }); sbQ(F, 0, w, 0, yh, y1, band); }
    else { plain(F, 0, t0); plain(F, t1, w); cols.forEach((t, i) => { if (t < k0 - 0.3 - win.w / 2 || t > k1 + 0.3 + win.w / 2) sash(F, t, i); }); }
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: K.white, stone: K.base }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, K.white); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); whtFine(s, () => { for (const [u, v, q] of [[SB_G, yh, c], [yh, y1, band]]) sbWall(H, H.L, shop ? -rec - 0.06 : -0.06, H.L, 0, 1, 0, u, v, q); }); if (shop) { shopBay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); } else { plain(H, 0, H.L); whtCols(H.L, { win, pitch: 3 }, false).forEach((t, i) => sash(H, t, 20 + i)); } }
    if (shop) for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, h, 0, SB_G, y1, shade(c, 0.92));
  }
  if (b.shop || deep) for (const q of fr) sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.2, y1 - 0.02, 0.14, K.white, 0, "ftu");
  whtLid(K.F, [0.025, w - 0.025, 0.025 - K.d, -0.025], y1 + 0.004, K.deck); seamRing(K.F, 0, w, -K.d, 0, y1, 0); return y1;
}
// ---- arches, domes and vaults -------------------------------------------------------------------------------------
// One tier of an arcade on a face, from t0 to t1 and y0 to y1: `n` openings between piers `pier` wide, cut through a wall `th` thick. `shape`: "round", "broad" (a low curve) or "point". `rail`: 0 none,
// 1 a white wall, 2 iron. `seg`: an even number of straight pieces to a curve. `lean`: without the curves' undersides. `flat`: a face alone, whose openings have two corners of two pieces each, for tiers high over the street. `open`: without its piers.
// With 4 pieces a bay is 6 triangles from afar, and a flat one 2.
interface WhtArcade { n: number; pier?: number; shape?: string; rail?: number; c?: number; over?: number; seg?: number; lean?: boolean; flat?: boolean; th?: number; open?: boolean }
function whtArches(K: WhtKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, q: WhtArcade) {
  const c = q.c ?? K.wall, n = q.n, p = (t1 - t0) / n, pw = Math.min(q.pier ?? 0.6, p * 0.36), shape = q.shape ?? "round", yt = y1 - (q.over ?? 0.5), h = yt - y0, S = q.seg ?? 4, th = q.th ?? 0.4;
  const up = (u: number) => (shape === "point" ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));
  sbQ(F, t0, t1, 0, yt, y1, c); if (!q.open) for (let i = 0; i <= n; i++) sbQ(F, i ? t0 + p * i - pw / 2 : t0, i < n ? t0 + p * i + pw / 2 : t1, 0, y0, yt, c);
  whtEach(n, (i) => {
    const a = t0 + p * i + pw / 2, z = a + p - pw, m = (a + z) / 2, r = (z - a) / 2, rise = Math.min(shape === "broad" ? r * 0.5 : shape === "point" ? r * 1.35 : r, h * 0.55), at = (j: number, o: number): SbP3 => { const u = shape === "point" ? -1 + 2 * j / S : -Math.cos(Math.PI * j / S); return [m + u * r, o, yt - rise + up(u) * rise]; };
    if (q.flat) whtFine(F.s, () => { const g = shape === "point" ? 0.98 : shape === "broad" ? 0.62 : 0.7, v = rise * (shape === "round" ? 0.8 : 1); for (const [e, k] of [[a, 1], [z, -1]]) { const C: SbP3 = [e, 0, yt], M: SbP3 = [e + k * r * g * 0.36, 0, yt - v * 0.36]; sbTri(F, C, [e + k * r * g * 1.15, 0, yt], M, [0, 1, 0], c); sbTri(F, C, M, [e, 0, yt - v * 1.1], [0, 1, 0], c); } });
    else whtEach(S, (j) => sbTri(F, at(j, 0), at(j + 1, 0), [j < S / 2 ? a : z, 0, yt], [0, 1, 0], c));   // (the wall's corners over the curve, each a fan)
    whtFine(F.s, () => {
      if (q.rail === 1) sbQ(F, a, z, -0.1, y0, y0 + 0.9, shade(c, 0.95)); else if (q.rail === 2) for (const [u, k] of [[0.84, 0.13], [0.12, 0.08]]) sbQ(F, a, z, -0.1, y0 + u, y0 + u + k, K.two);
      if (q.flat) return; for (const [t, k] of [[a, 1], [z, -1]]) sbWall(F, t, -th, t, 0, k, 0, y0, yt - rise, shade(c, 0.84));
      if (!q.lean) whtEach(S, (j) => { const e = at(j, 0), g = at(j + 1, 0); sbSlope(F, e, g, at(j + 1, -th), at(j, -th), [m - (e[0] + g[0]) / 2, 0, -r], shade(c, 0.72)); });
    });
  });
}
// Storeys with a walk `g` deep behind tiers of arches along their front, lamplit under each ceiling. The wall behind is in the wash's colour, with `skin` on it. It returns its top, which wants a roof.
interface WhtTier extends WhtArcade { back?: number; skin?: WhtSkin; l?: number; r?: number; seed?: number }
function whtTiers(K: WhtKit, A: WhtR, g: number, y0: number, n: number, fh: number, c: number, q: WhtTier): number {
  const B: WhtR = [A[0], A[1], A[2], A[3] - g], y = whtMass(K, B, y0, n, fh, c, (F, ya, m, h, col, seed) => (F.which === 0 ? (q.skin ?? whtWalls(K, { win: WHT_ROUND, pitch: Math.max(3.6, F.L / 7) }))(F, ya, m, h, q.back ?? K.wash, seed) : whtWalls(K, { win: WHT_ROUND, pitch: 3.2 })(F, ya, m, h, col, seed)), q), P: WhtR = [A[0], A[1], A[3] - g, A[3]], F = whtSide(K, A, 0), L = F.L;
  for (const k of [1, 2]) { const E = whtSide(K, P, k); sbQ(E, -0.001, E.L + 0.02, 0, y0, y, c); }
  const m = q.n, p = L / m, pw = Math.min(q.pier ?? 0.6, p * 0.36), one = n > 1; if (one) for (let i = 0; i <= m; i++) sbQ(F, i ? p * i - pw / 2 : 0, i < m ? p * i + pw / 2 : L, 0.015, y0, y - (q.over ?? 0.5), c);   // (each pier runs up through every tier)
  whtEach(n, (f) => { const a = y0 + f * fh; whtArches(K, F, 0, L, a, a + fh, { rail: f ? 1 : 2, c, lean: q.n > 3, flat: f > 0, open: one, ...q }); whtFine(K.s, () => { whtWarm(F, [0.02, L - 0.02, -g + 0.01, -0.02], a + fh - 0.4); if (f) whtLid(F, [0.02, L - 0.02, -g + 0.01, -0.02], a + 0.03, K.deck); }); });
  whtFine(K.s, () => { for (const [t, k] of [[0.056, 1], [L - 0.056, -1]]) sbWall(F, t, -g, t, -0.02, k, 0, y0, y - 0.4, shade(c, 0.86)); });
  return y;
}
// A dome on a drum round (t, o): the drum `h` tall with arched lights in it, a white lip, and a finial. A wide one is 60 to 70 triangles from afar and a small one 35. It returns its top.
function whtDome(K: WhtKit, t: number, o: number, r: number, y: number, h: number, q: { c?: number; wall?: number; tall?: number; lit?: boolean } = {}): number {
  const F = K.F, s = K.s, big = r > 1.7, n = r > 4.2 ? 10 : big ? 8 : 7, wall = q.wall ?? K.wall, [x, z] = sbPt(F, t, o), c = q.c ?? K.dome, up = r * (q.tall ?? 0.95), v = y + h;
  if (h > 0.05) { const drum = () => whtRings(F, t, o, [[r, y], [r, v]], () => wall, n); if (big || q.lit !== false) drum(); else whtFine(s, drum); if (q.lit !== false && h > 0.9) for (let i = 0; i < n; i++) { const a = Math.PI * 2 * (i + 1) / n; if (Math.sin(a) < -0.1 || (!big && i % 2)) continue; const e = r * Math.cos(Math.PI / n) + 0.03, m = Math.min(0.42, r * 0.2), C = Math.cos(a), S = Math.sin(a), put = (j: number, H: number, k: number) => whtQuad(F, [t + C * e - S * j, o + S * e + C * j, y + h * H], [t + C * e + S * j, o + S * e - C * j, y + h * H], [t + C * e + S * j, o + S * e - C * j, y + h * k], [t + C * e - S * j, o + S * e + C * j, y + h * k], [C, S, 0], WHT_PANE, WHT_LAMP); whtFine(s, () => { put(m, 0.2, 0.6); if (big) put(m * 0.6, 0.6, 0.76); }); } }
  whtFine(s, () => { whtRings(F, t, o, [[r * 1.08, v - 0.14], [r * 0.97, v + 0.1]], () => K.white, n); });
  if (big) s.lathe("whtdome", [[1, 0], [0.88, 0.47], [0.52, 0.85], [0, 1]], x, v, z, r * 0.99, up, c, n); else s.lathe("whtdomelet", [[1, 0], [0.76, 0.65], [0, 1]], x, v, z, r * 0.99, up, c, n);
  whtFine(s, () => { if (big) s.tubeSeg(x, v + up + r * 0.1, z, Math.max(0.07, r * 0.09), r * 0.32, K.white, 4); s.cone(x, v + up + (big ? r * 0.26 : 0) + 0.24, z, Math.max(0.1, r * 0.1), 0.6, WHT_GOLD, 3); }); return v + up;
}
// A barrel vault over a plan, its foot at y. It runs back from the front, or `along` it. Its ends are walls in `end`, and `lit` puts a half-round window in the one to the street. 24 triangles, and 6 for the window.
function whtBarrel(K: WhtKit, A: WhtR, y: number, rise: number, q: { c?: number; end?: number; along?: boolean; lit?: boolean; n?: number } = {}): number {
  const F = K.F, c = q.c ?? K.wall, N = q.n ?? 5, al = !!q.along, [x0, x1, e0, e1] = al ? [A[2], A[3], A[0], A[1]] : A, m = (x0 + x1) / 2, r = (x1 - x0) / 2, end = q.end ?? c, P = (i: number, k: number, e: number): SbP3 => { const f = Math.PI * i / N, x = m - Math.cos(f) * r * k, v = y + Math.sin(f) * rise * k; return al ? [e, x, v] : [x, e, v]; }, M = (e: number): SbP3 => (al ? [e, m, y] : [m, e, y]);
  whtEach(N, (i) => {
    const f = Math.PI * (i + 0.5) / N, h: SbP3 = al ? [0, -Math.cos(f), Math.sin(f)] : [-Math.cos(f), 0, Math.sin(f)]; sbSlope(F, P(i, 1, e0), P(i + 1, 1, e0), P(i + 1, 1, e1), P(i, 1, e1), h, shade(c, 0.9 + 0.14 * Math.sin(f)));
    for (const [e, k] of [[e0, -1], [e1, 1]]) { const wall = () => sbTri(F, M(e), P(i, 1, e), P(i + 1, 1, e), al ? [k, 0, 0] : [0, k, 0], k < 0 && !al ? shade(end, 0.86) : end); if (k < 0 && !al) whtFine(K.s, wall); else wall(); }
    if (q.lit && !al) { const g = (v: SbP3): SbP3 => [v[0], v[1] + 0.03, v[2] + 0.12]; whtTri(F, g(M(e1)), g(P(i, 0.6, e1)), g(P(i + 1, 0.6, e1)), [0, 1, 0], WHT_PANE, WHT_LAMP); whtFine(K.s, () => sbSlope(F, g(P(i, 0.6, e1 + 0.02)), g(P(i + 1, 0.6, e1 + 0.02)), g(P(i + 1, 0.7, e1 + 0.02)), g(P(i, 0.7, e1 + 0.02)), [0, 1, 0], K.two)); }
  });
  if (q.lit && !al) whtFine(K.s, () => { for (const u of [-0.2, 0.2]) sbQ(F, m + r * u - 0.05, m + r * u + 0.05, e1 + 0.045, y + 0.13, y + 0.13 + rise * 0.59 * Math.sqrt(1 - (u / 0.6) ** 2), K.two); });
  return y + rise;
}
// A shape cut from a slab: pts from its left foot over its top to its right foot, `th` thick behind o, with a back. Every point is in sight from the middle of its foot.
function whtPlate(F: SbFace, pts: readonly WhtPt[], o: number, th: number, c: number) {
  const n = pts.length, m: SbP3 = [(pts[0][0] + pts[n - 1][0]) / 2, 0, (pts[0][1] + pts[n - 1][1]) / 2], at = (i: number, q: number): SbP3 => [pts[i][0], q, pts[i][1]];
  for (let i = 0; i + 1 < n; i++) { const dt = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1]; if (Math.hypot(dt, dy) < 0.01) continue; sbTri(F, [m[0], o, m[2]], at(i, o), at(i + 1, o), [0, 1, 0], c); whtFine(F.s, () => sbTri(F, [m[0], o - th, m[2]], at(i, o - th), at(i + 1, o - th), [0, -1, 0], shade(c, 0.8))); sbSlope(F, at(i, o), at(i + 1, o), at(i + 1, o - th), at(i, o - th), [-dy, 0, dt || 0.001], shade(c, 0.92)); }
}
// A stick of a wall in a face's plane, x wide, from p to q, its front at o and `th` thick, with its own back.
function whtStick(F: SbFace, p: WhtPt, q: WhtPt, x: number, o: number, th: number, c: number, ends = false) {
  const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy) || 1, nt = -dy / l * x / 2, ny = dt / l * x / 2, at = (v: WhtPt, k: number, e: number): SbP3 => [v[0] + nt * k, e, v[1] + ny * k];
  sbSlope(F, at(p, 1, o), at(q, 1, o), at(q, -1, o), at(p, -1, o), [0, 1, 0], c); sbSlope(F, at(p, 1, o - th), at(q, 1, o - th), at(q, -1, o - th), at(p, -1, o - th), [0, -1, 0], shade(c, 0.8)); for (const k of [1, -1]) sbSlope(F, at(p, k, o), at(q, k, o), at(q, k, o - th), at(p, k, o - th), [nt * k, 0, ny * k], shade(c, ny * k > 0 ? 1.04 : 0.8));
  if (ends) for (const [v, k] of [[p, -1], [q, 1]] as const) sbSlope(F, at(v, 1, o), at(v, -1, o), at(v, -1, o - th), at(v, 1, o - th), [dt * k, 0, dy * k], shade(c, 0.88));
}
// A bell wall, `x` thick and whole behind: tiers of arched openings, `rows` from the bottom up, each narrower than the last, with a bell in each and a gable on top. It returns its top.
function whtBellWall(K: WhtKit, t: number, wide: number, o: number, y: number, rows: number[], h: number, c: number): number {
  const F = K.F, th = 0.84, most = rows[0]; let v = y;
  rows.forEach((n, j) => {
    const x = wide * (0.25 + 0.75 * n / most), P: WhtR = [t - x / 2, t + x / 2, o - th, o]; whtArches(K, whtSide(K, P, 0), 0, x, v, v + h, { n, pier: 0.55, c, over: 0.45, th: th - 0.02, lean: n > 1 }); whtFine(K.s, () => whtArches(K, whtSide(K, P, 3), 0, x, v, v + h, { n, pier: 0.55, c: shade(c, 0.9), over: 0.45, flat: true })); whtFrus(F, P, v, P, v + h, c, "lr");
    whtFine(K.s, () => whtBox(F, whtGrow(P, 0.12), v + h - 0.2, v + h - 0.02, K.white, "flrt")); whtLid(F, P, v + h, c);
    whtEach(n, (i) => { const m = P[0] + x * (i + 0.5) / n, r = Math.min(0.42, x / n * 0.24); whtFine(K.s, () => whtRings(F, m, o - th / 2, [[r, v + h * 0.34], [r * 0.3, v + h * 0.76]], () => WHT_GOLD, 5)); }); v += h;
  });
  const x = wide * (0.25 + 0.75 * rows[rows.length - 1] / most), g = Math.min(1.3, x * 0.42); whtPlate(F, [[t - x / 2, v], [t, v + g], [t + x / 2, v]], o - 0.02, th - 0.04, c); whtFine(K.s, () => { const [px, pz] = sbPt(F, t, o - th / 2); K.s.ico(px, v + g + 0.2, pz, 0.24, K.white); }); return v + g;
}

// ---- what stands on a terrace -------------------------------------------------------------------------------------
// A chimney like a little tower.
const whtChimney = (K: WhtKit, t: number, o: number, y: number, h = 1.7) => { const A: WhtR = [t - 0.34, t + 0.34, o - 0.34, o + 0.34]; whtBox(K.F, A, y, y + h, K.white, "fblrt"); sbQ(whtSide(K, A, 0), 0.2, 0.48, 0.02, y + h * 0.82, y + h * 0.95, WHT_IRON); };
// A pool in a white rim, whose water shines a little after dark.
function whtPool(K: WhtKit, A: WhtR, y: number) { const F = K.F, B = whtGrow(A, -0.26); if (B[1] - B[0] < 0.8 || B[3] - B[2] < 0.6) return; whtBox(F, A, y, y + 0.34, K.white, "fblr"); whtLid(F, A, y + 0.34, K.white); whtQuad(F, [B[0], B[2], y + 0.36], [B[1], B[2], y + 0.36], [B[1], B[3], y + 0.36], [B[0], B[3], y + 0.36], [0, 0, 1], WHT_WATER, -1); }
// The stair's white cube on a roof, with a blue door.
const whtHead = (K: WhtKit, t: number, o: number, y: number, c = K.wall) => { const A: WhtR = [t - 1.3, t + 1.3, o - 1.5, o + 1.5]; whtFine(K.s, () => { whtBox(K.F, A, y, y + 2.4, c); sbPic(whtSide(K, A, 0), 0.7, 1.6, 0.03, y, y + 2, [FACADE.DOOR, 40, 20, 88, 128], K.two); }); };
// A flat roof with its parapet, and what the season brings: 0 a pergola, 1 parasols, 2 a pool, 3 a small dome on the stair's head, 4 the chimneys and the head alone.
function whtLive(K: WhtKit, A: WhtR, y: number, kind: number, c = K.wall, ph = 0.85) {
  whtFlat(K, A, y, ph, c); const w = A[1] - A[0], d = A[3] - A[2], m = (A[0] + A[1]) / 2, v = y + 0.03; if (w < 2.8 || d < 3.2) return; const back = A[2] + Math.min(2.2, d * 0.3);
  if (kind === 0) whtPergola(K, [A[0] + 0.6, Math.min(A[1] - 0.6, A[0] + 6.6), A[3] - Math.min(3.6, d * 0.5), A[3] - 0.6], v, 2.3, K.white);
  else if (kind === 1) whtEach(sbRound(w / 6, 1, 3), (i) => whtParasol(K, A[0] + w * (i + 0.5) / sbRound(w / 6, 1, 3), A[3] - Math.min(1.9, d * 0.35), v, 1.25, [K.two, K.white, WHT_BLOOM][i % 3]));
  else if (kind === 2) { whtPool(K, [m - Math.min(3.4, w * 0.36), m + Math.min(3.4, w * 0.36), A[3] - Math.min(3.4, d * 0.5), A[3] - 0.55], v); if (w > 9) whtParasol(K, A[0] + 1.2, A[3] - 1.5, v, 1.1, K.two); }
  if (d > 6.5 && w > 5) { if (kind === 3) { whtHead(K, A[0] + w * 0.3, back, v, c); whtDome(K, A[0] + w * 0.3, back, 1.12, v + 2.4, 0, {}); } else whtHead(K, A[0] + w * 0.68, back, v, c); whtFine(K.s, () => { for (const u of [kind === 3 ? 0.9 : 0.14]) whtChimney(K, A[0] + w * u, back - 0.3, v); }); }
}
// Buildings of one front side by side, each with its own height and its own place back from the front: a side shows over a lower neighbour, and past one that stands further back.
// (`steps`: [side, o] of each flight that climbs to it, 1 m wide behind o.)
interface WhtSeg { t0: number; t1: number; n: number; o?: number; c?: number; steps?: number[][] }
function whtRow(K: WhtKit, y0: number, S: WhtSeg[], fh: number, skin: (i: number) => WhtSkin, top: (P: WhtR, y: number, i: number) => void) {
  S.forEach((g, i) => {
    const o = g.o ?? 0, P: WhtR = [g.t0, g.t1, -K.d + 0.045 * (i % 3), o - 0.045 * (i % 2)], side = (e?: WhtSeg) => (!e ? undefined : (e.o ?? 0) < o - 0.25 ? y0 : e.n < g.n ? y0 + e.n * fh : undefined); if (g.n < 1) return; K.stairs = (g.steps ?? []).map(([q, at]) => [K.flip ? 3 - q : q, P[3] - at, P[3] - at + 1]); top(P, whtMass(K, P, y0, g.n, fh, g.c ?? K.wall, skin(i), { l: side(S[i - 1]), r: side(S[i + 1]), seed: i * 9 }), i); K.stairs = [];
    if (o < -0.2) whtLid(K.F, [g.t0, g.t1, P[3], 0], y0 + 0.012, K.deck); else if (o > 0.1) whtFine(K.s, () => whtLid(K.F, [g.t0, g.t1, 0, P[3]], y0 + 0.012, shade(K.white, 0.6), -1));
  });
}
// A stair up a wall from (t0, y0) to (t1, y1), between o0 and o1: a solid white flight with its parapet.
function whtFlight(K: WhtKit, t0: number, y0: number, t1: number, y1: number, o0: number, o1: number, c: number) {
  const F = K.F, k = t1 > t0 ? 1 : -1, r = 0.9; sbTri(F, [t0, o1, y0], [t1, o1, y0], [t1, o1, y1], [0, 1, 0], c); sbSlope(F, [t0, o1, y0], [t1, o1, y1], [t1, o1, y1 + r], [t0, o1, y0 + r], [0, 1, 0], c); sbSlope(F, [t0, o1, y0 + r], [t1, o1, y1 + r], [t1, o1 - 0.2, y1 + r], [t0, o1 - 0.2, y0 + r], [0, 0, 1], K.white);
  sbSlope(F, [t0, o1 - 0.2, y0], [t1, o1 - 0.2, y1], [t1, o0, y1], [t0, o0, y0], [0, 0, 1], shade(c, 0.86)); sbWall(F, t1, o0, t1, o1, k, 0, y0, y1, shade(c, 0.9));
  whtFine(K.s, () => { sbTri(F, [t0, o0, y0], [t1, o0, y0], [t1, o0, y1], [0, -1, 0], shade(c, 0.8)); sbSlope(F, [t0, o1 - 0.2, y0], [t1, o1 - 0.2, y1], [t1, o1 - 0.2, y1 + r], [t0, o1 - 0.2, y0 + r], [0, -1, 0], shade(c, 0.76)); const n = sbRound(Math.abs(t1 - t0) / 0.7, 3, 9); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n, y = y0 + (y1 - y0) * i / n; sbWall(F, t, o0, t, o1 - 0.2, -k, 0, y, y + 0.2, shade(c, 1.02)); } });
}

// ---- glass and screens --------------------------------------------------------------------------------------------
// Sea glass along a face, from y0 to y1: up to four rooms wide, each a little bluer or greener than the next, one in three of them lit after dark. 2 triangles a room.
function whtRooms(K: WhtKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, seed: number, wide = 5) {
  const n = sbRound((t1 - t0) / wide, 1, 4), p = (t1 - t0) / n; whtEach(n, (i) => { const u = K.M(120 + seed * 5 + i), c = lerpColor(0x4f9fb4, 0x86c8c4, u); K.s.aux.set(0, 0, K.M(160 + seed * 3 + i) < 0.34 ? WHT_LAMP : -1); const [a, z] = [t0 + p * i, t0 + p * (i + 1)], P = sbPt(F, a, o), Q = sbPt(F, z, o), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h: [number, number, number] = [H[0] - O[0], 0, H[1] - O[1]]; K.s.tri(P[0], y0, P[1], Q[0], y0, Q[1], Q[0], y1, Q[1], c, h, true); K.s.tri(P[0], y0, P[1], Q[0], y1, Q[1], P[0], y1, P[1], shade(c, 1.07), h, true); K.s.aux.set(0, 0, -1); });
}
// Storeys of sea glass from `sill` to `head` under the next, over a wall of colour c, with white posts close by.
const whtSea = (K: WhtKit, q: { sill?: number; head?: number; m?: number; post?: number; gap?: number; wide?: number } = {}): WhtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = whtFull(K, F), m = Math.min(q.m ?? 0.25, L * 0.1); if (!full || L < 0.8) { whtWalls(K, { win: WHT_SIX, pitch: 4 })(F, y0, n, fh, c, seed); return; } sbQ(F, 0, L, 0, y0, y0 + n * fh, c);
  const steps = K.stairs.find(([k]) => k === F.which), parts = steps ? [[m, steps[1] - 0.2], [steps[2] + 0.2, L - m]].filter(([a, z]) => z - a > 0.8) : [[m, L - m]];
  for (const [a, z] of parts) whtEach(n, (f) => whtRooms(K, F, a, z, 0.026, y0 + f * fh + (q.sill ?? 0.35), y0 + (f + 1) * fh - (q.head ?? 0.4), seed + f * 4, L > 20 ? L / 4 : q.wide ?? 5));
  whtFine(F.s, () => { const k = sbRound((L - 2 * m) / (q.gap ?? 1.9), 1, 13); for (let i = 1; i < k; i++) { const t = m + (L - 2 * m) * i / k; if (whtClear(K, F, t - 0.3, t + 0.3)) sbQ(F, t - 0.045, t + 0.045, 0.05, y0 + 0.02, y0 + n * fh - 0.02, q.post ?? K.white); } });
};

// ---- 1842 to 1926: harbour stoas ----------------------------------------------------------------------------------
// Offices and stores of the shipping firms, on arcades. Its model picks tiers of arches under a pediment; a clock turret in the middle; two pavilions either side of a terrace; a portico of giant columns; a corner
// clock tower with a gallery beside it; a row of pedimented fronts; one great arch as tall as the front; or a rounded corner with a little round temple on its roof.
export const whtStoa: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.6 + 0.2 * M(2), A: WhtR = [0, w, -K.d, 0], g = Math.min(2.1, d * 0.16), T = K.white, e = Math.min(0.42, F.high - 0.36), tile = K.tiled ? K.roof : lerpColor(0xc8683f, K.roof, 0.25);
  const W: WhtWall = { win: M(3) < 0.55 ? WHT_ROUND : WHT_STONE, pitch: 3, back: K.two }, bays = (x: number, p: number) => sbRound(x / p / 1.2, 1, 5), y1 = whtGround(K, { gh: 4.6, win: WHT_ROUND, arch: true }), sash = whtWalls(K, W);
  if (kind === 0) {
    const y = whtTiers(K, A, g, y1, up, fh, c, { n: bays(w, 3.4) }), x = whtClamp(w * 0.44, 6, 14); whtFlat(K, A, y, 0.75, c); whtCornice(K, A, y + 0.1, 0.5, 0.36, T); const v = whtCross(K, [w / 2 - x / 2, w / 2 + x / 2, -K.d * 0.7, 0.05], y + 0.13, x * 0.21, { c: tile, end: K.wash, side: 0.3, eave: 0.36 });
    whtFine(s, () => { whtDisc(F, w / 2, 0.45, y + 0.4 + x * 0.085, x * 0.055, K.two); for (const t of [w / 2 - x / 2, w / 2, w / 2 + x / 2]) { const [px, pz] = sbPt(F, t, 0.1); s.cone(px, (t === w / 2 ? v : y + 0.5) + 0.45, pz, 0.3, 0.95, T, 4); } for (const t of [0.4, w - 0.4]) whtBox(F, [t - 0.34, t + 0.34, -0.7, 0.03], y + 0.76, y + 1.5, T); });
  } else if (kind === 1) {
    const y = whtTiers(K, A, g, y1, up, fh, c, { n: bays(w, 3.1), shape: "broad" }), h = Math.min(2.6, d * 0.18), x = whtClamp(w * 0.2, 2.8, 4.2), o = -d * 0.3; whtCornice(K, A, y, 0.5, 0.36, T); whtHip(K, A, y, h, tile, { eave: 0.5 });
    const P: WhtR = [w / 2 - x / 2, w / 2 + x / 2, o - x / 2, o + x / 2], v = y + 5.1; whtBox(F, P, y + 0.3, v, c, "fblr"); whtBox(F, whtGrow(P, 0.16), v, v + 0.28, T, "fblrtu"); for (const q of [0, 1, 2]) { const S = whtSide(K, P, q); whtClock(S, x / 2, v - 1.35, x * 0.27, K.two); } const Q = whtGrow(P, -0.3), z = whtBelfry(K, Q, v + 0.28, 2.3, { c: T }); whtDome(K, w / 2, o, x * 0.45, z, 0.3);
  } else if (kind === 2) {
    const x = whtClamp(w * 0.26, 3.2, 7.4), n = Math.max(1, up - 1), B: WhtR = [x, w - x, -K.d + 0.09, -0.5], lo = y1 + n * fh, sk = whtWalls(K, { ...W, pitch: 2.5, corner: T, belt: T });
    [[0, x, -K.d, 0], [w - x, w, -K.d + 0.045, -0.03]].forEach((q, i) => { const Q = q as unknown as WhtR, y = whtMass(K, Q, y1, Math.max(up, 2), up > 1 ? fh : 2.9, i ? c : c, sk, { l: i ? lo : undefined, r: i ? undefined : lo, seed: i * 9 }); whtCornice(K, Q, y, 0.45, 0.34, T); whtHip(K, Q, y, Math.min(2.7, x * 0.42), tile, { eave: 0.5 }); });
    const y = whtTiers(K, B, Math.min(1.8, g), y1, n, fh, c, { n: bays(w - 2 * x, 3), seed: 5 }); whtLid(F, [x, w - x, -0.5, 0], y1 + 0.012, K.deck); whtFlat(K, B, y, 0.8, c); if (w - 2 * x > 4) whtPergola(K, [x + 0.8, w - x - 0.8, -4, -1.3], y + 0.03, 2.4, K.two); whtFlag(K, w / 2, -5, y, 5.5, K.two);
  } else if (kind === 3) {
    const x = whtClamp(w * 0.62, 7, 17), t = (w - x) / 2, B: WhtR = [t, w - t, -K.d, -g], y = whtMass(K, B, y1, up, fh, K.wash, whtWalls(K, { ...W, win: WHT_ROUND }), { l: y1 + fh * Math.max(1, up - 1), r: y1 + fh * Math.max(1, up - 1) }), n = sbRound(x / 2.9, 3, 5), low = up > 1 ? up - 1 : 1;
    if (t > 0.6) [[0, t, -K.d + 0.05, -0.05], [w - t, w, -K.d + 0.09, -0.08]].forEach((q, i) => { const Q = q as unknown as WhtR, v = whtMass(K, Q, y1, low, up > 1 ? fh : fh * 0.82, c, sash, { seed: 20 + i }); whtFlat(K, Q, v, 0.8, c); whtFine(s, () => whtEach(sbRound(t / 2.6, 1, 4), (j) => { const [px, pz] = sbPt(F, Q[0] + t * (j + 0.5) / sbRound(t / 2.6, 1, 4), -0.35); s.ico(px, v + 1.1, pz, 0.34, WHT_LEAF); })); });
    whtLid(F, [t, w - t, -g, 0], y1 + 0.013, K.deck); whtEach(n + 1, (i) => whtColumn(F, t + 0.5 + (x - 1) * i / n, -0.42, y1 + 0.013, y - 0.55, 0.33, T)); whtBox(F, [t + 0.01, w - t - 0.01, -g - 0.05, 0], y - 0.55, y - 0.02, T, "flr"); whtFine(s, () => whtWarm(F, [t + 0.02, w - t - 0.02, -g + 0.01, -0.02], y - 0.56));
    const h = whtClamp(x * 0.2, 1.5, 3.2); whtCross(K, [t, w - t, -K.d + 0.02, 0.02], y, h, { c: tile, end: K.two, side: 0.3, eave: 0.4 }); whtFine(s, () => whtDisc(F, w / 2, 0.44, y + 0.35 + h * 0.36, h * 0.2, WHT_GOLD));
  } else if (kind === 4) {
    const a = whtCorner(K), p = w / sbRound(w / 3.3, 2, 6), near = whtClamp(w * 0.22, 3, 4.8), tw = Math.max(1, Math.round((near + a) / p)) * p - a < 2.6 ? near : Math.round((near + a) / p) * p - a, P: WhtR = [a, a + tw, -tw + e, e], n = Math.max(1, up - 1); let y = y1; if (up > 1) y = whtMass(K, A, y1, n, fh, c, whtWalls(K, { ...W, win: WHT_STONE, in: tw + 0.4, out: 0.2, cut: [tw, 0] }));
    y = whtTiers(K, [0, w, -K.d, 0], g, y, up > 1 ? 1 : up, fh, c, { n: sbRound(w / 3.3, 2, 6), pier: 0.42, rail: 2 }); whtCornice(K, A, y, 0.45, 0.4, T); whtLong(K, A, y, Math.min(3, d * 0.22), { c: tile, eave: 0.55, side: 0.2 });
    const v = whtMass(K, P, y1, up + 2, fh, c, whtWalls(K, { win: WHT_ROUND, pitch: 4, n: 1, belt: T }), { l: y, r: y1, seed: 40 }); whtFine(s, () => whtLid(F, P, y1 + 0.012, shade(T, 0.6), -1)); whtClock(whtSide(K, P, 0), tw / 2, v - fh * 0.5, tw * 0.27, K.two, 0.02); whtSlab(K, whtBox4(whtGrow(P, 0.3)), v, v + 0.3, T, { x: 0.03 }); const Q = whtGrow(P, -0.3), z = whtBelfry(K, Q, v + 0.3, 2.5, { c }); whtDome(K, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, tw * 0.42, z, 0.35, { tall: 1.1 });
  } else if (kind === 5) {
    const m = sbRound(w / 6.4, 2, 5), x = w / m, col = [c, K.wash, T, lerpColor(K.wash, c, 0.5)]; whtRow(K, y1, Array.from({ length: m }, (_, i) => ({ t0: x * i, t1: x * (i + 1), n: Math.max(1, up - (up > 1 && (i + Mi(5, 2)) % 3 === 2 ? 1 : 0)), o: i % 2 ? -0.12 : 0, c: col[(i + Mi(6, 2)) % 4] })), fh, (i) => whtWalls(K, { win: i % 2 ? WHT_STONE : WHT_ROUND, pitch: x / 2.02, back: K.two, corner: T }), (P, y, i) => {
      whtCornice(K, P, y, 0.4, 0.26, T); const h = x * (i % 2 ? 0.24 : 0.34); whtCross(K, [P[0] + 0.05, P[1] - 0.05, P[2] + 0.02, P[3]], y + 0.004, h, { c: i % 2 ? shade(tile, 1.1) : tile, end: col[(i + Mi(6, 2)) % 4], side: -0.02, eave: 0.24, rake: 0.36 }); whtFine(s, () => { whtDisc(F, (P[0] + P[1]) / 2, P[3] + 0.3, y + 0.3 + h * 0.36, h * 0.15, i % 2 ? K.two : WHT_IRON); const a = (P[0] + P[1]) / 2; if (i % 2) whtTray(K, [a - x * 0.32, a + x * 0.32, P[3], Math.min(0.72, F.high - 0.06)], y1 + 0.12, K.two, { h: 0.95, green: true, th: 0.2 }); });
    });
  } else if (kind === 6) {
    const x = whtClamp(w * 0.44, 6.5, 12), t = (w - x) / 2, top = up * fh + 1.9, H: WhtR = [t, w - t, -K.d, 0.1], lo = y1 + fh * up, n = bays(t, 3.2); if (t > 2.2) [[0, t, -K.d + 0.045, -0.12], [w - t, w, -K.d + 0.09, -0.16]].forEach((q, i) => { const Q = q as unknown as WhtR, v = whtTiers(K, Q, Math.min(1.7, g), y1, up, fh, c, { n, seed: i * 9 }); whtFlat(K, Q, v, 0.8, c); whtLid(F, [Q[0], Q[1], Q[3], 0], y1 + 0.012, K.deck); });
    const y = whtTiers(K, H, 2.2, y1, 1, top, c, { n: 1, pier: x * 0.24, over: 0.75, seg: 8, rail: 0, l: t > 2.2 ? lo : undefined, r: t > 2.2 ? lo : undefined, skin: (G, ya, _n, h, col) => { sbQ(G, 0, G.L, 0, ya, ya + h, col); whtArch(K, G, G.L * 0.2, G.L * 0.8, ya + 0.3, ya + h - 1.2 - G.L * 0.3, G.L * 0.3, { ring: K.two, k: 0.14 }); } });
    whtCornice(K, H, y, 0.6, 0.36, T); whtFlat(K, H, y, 0.7, c); const B = whtGrow(H, -x * 0.12, -1.4); whtBox(F, [B[0], B[1], -5, B[3]], y, y + 1.9, c); whtFine(s, () => { whtBox(F, whtGrow([B[0], B[1], -5, B[3]], 0.12), y + 1.9, y + 2.1, T, "fblrt"); whtDisc(whtSide(K, [B[0], B[1], -5, B[3]], 0), (B[1] - B[0]) / 2, 0.02, y + 1, 0.55, WHT_GOLD); }); for (const u of t > 2.2 ? [t * 0.5, w - t * 0.5] : []) whtDome(K, u, -d * 0.4, Math.min(1.5, t * 0.3), lo + 0.03, 1);
  } else {
    const r = whtClamp(Math.min(w * 0.26, d * 0.34), 2.5, 4.4), P = whtRounded(A, r), y = whtPoly(K, P, y1, up, fh, c, sash), o = -r - 0.1, t = r + 0.1; whtSlab(K, whtSwell(P, 0.4), y - 0.3, y + 0.012, T, { top: K.deck }); whtRim(K, whtRounded([0.06, w - 0.06, -K.d + 0.06, -0.06], r, 5), y + 0.012, 0.6, c);
    whtRings(F, t, o, [[r * 0.8, y + 0.02], [r * 0.8, y + 0.4], [r * 0.02, y + 0.41]], () => T, 8); const n = 6; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, [px, pz] = sbPt(F, t + Math.cos(a) * r * 0.66, o + Math.sin(a) * r * 0.66); s.tubeSeg(px, y + 1.75, pz, 0.19, 2.7, T, 5); } whtRings(F, t, o, [[r * 0.8, y + 3.1], [r * 0.8, y + 3.6]], () => T, 8); whtFine(s, () => whtRings(F, t, o, [[0.01, y + 3.12], [r * 0.79, y + 3.1]], () => WHT_AMBER, 8)); whtDome(K, t, o, r * 0.76, y + 3.6, 0, {});
    if (w - 2 * r > 6) { const x = whtClamp(w * 0.3, 4, 9), m = 2 * r + 0.6 + (w - 2 * r - 0.6) / 2; whtCross(K, [m - x / 2, m + x / 2, -K.d * 0.75, 0.03], y + 0.014, x * 0.25, { c: tile, end: K.wash, side: 0.2, eave: 0.34 }); }
  }
};

// ---- 1886 to 1950: domed hotels -----------------------------------------------------------------------------------
// Hotels for the first summer guests. Its model picks one great dome in the middle; two domed stair towers; a round corner tower under a dome; three setbacks with little domes on their shoulders; two wings round a court
// with a tall arch; a row of barrel vaults; a scooped half dome over the door; or a slim eight-sided stair tower beside terraces of pointed arches.
export const whtDomes: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.4 + 0.15 * M(2), A: WhtR = [0, w, -K.d, 0], g = Math.min(1.9, d * 0.15), T = K.white, e = Math.min(0.42, F.high - 0.36), shape = kind === 7 ? "point" : ["round", "broad", "point"][Mi(3, 3)];
  const bays = (x: number, p: number) => sbRound(x / p / 1.3, 1, up > 2 ? 4 : 5), y1 = whtGround(K, { gh: 4.5, win: WHT_ROUND, arch: true }), sash = whtWalls(K, { win: WHT_ROUND, pitch: Math.max(3, w / 8), back: K.two }), W = whtWalls(K, { win: WHT_ROUND, pitch: 4, n: 1 });
  if (kind === 0) {
    const n = Math.max(1, up - 1), y = whtTiers(K, A, g, y1, n, fh, c, { n: bays(w, 3.3), shape }), B: WhtR = [w * 0.13, w * 0.87, -K.d + 0.08, -g - 0.5], r = whtClamp(Math.min(w * 0.2, d * 0.32), 2, 4.6); whtFlat(K, A, y, 0.8, c); const v = whtMass(K, B, y + 0.03, 1, fh, c, sash, { l: y, r: y, seed: 20 }); whtFlat(K, B, v, 0.6, c);
    whtDome(K, w / 2, -d * 0.52, r, v + 0.02, r * 0.55); for (const t of [w * 0.065, w * 0.935]) whtDome(K, t, -Math.min(2, w * 0.065) - 0.2, Math.min(1.5, w * 0.055), y + 0.02, 1.2, { lit: false });
  } else if (kind === 1) {
    const x = whtClamp(w * 0.2, 3, 5), a = whtCorner(K) * 1.2, z = w - whtCorner(K, 1) * 1.2, y = whtTiers(K, A, g, y1, up, fh, c, { n: bays(w - 2 * x, 3), shape, seed: 3 }); whtLive(K, A, y, Mi(5, 2) ? 0 : 1);
    for (const P of [[a, a + x, -x + e, e], [z - x, z, -x + e - 0.03, e - 0.03]] as WhtR[]) { const v = whtMass(K, P, y1, up + 1, fh, c, W, { l: P[0] > 1 ? y1 : y, r: P[0] > 1 ? y : y1, seed: P[0] > 1 ? 50 : 40 }); whtFine(s, () => { whtLid(F, P, y1 + 0.012, shade(T, 0.6), -1); }); whtFine(s, () => { whtSlab(K, whtBox4(whtGrow(P, 0.24)), v, v + 0.26, T, { x: 0.03 }); }); whtDome(K, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, x * 0.44, v, 1.56, { tall: 1.05 }); }
  } else if (kind === 2) {
    const r = whtClamp(Math.min(w * 0.19, d * 0.28), 2, 3.6), t = r + (K.fl[0] === "party" ? 0.1 : 0.02), o = e - r, y = whtTiers(K, A, g, y1, up, fh, c, { n: bays(w - 2 * r, 3), shape, rail: 2 }), D = whtNgon(t, o, r, 8), v = whtPoly(K, D, y1 + 0.012, up + 1, fh, c, W, { seed: 40 }); whtLive(K, [2 * r + 0.2, w, -K.d, 0], y, Mi(5, 3)); whtLid(F, [0, 2 * r + 0.2, -K.d, 0], y + 0.014, K.deck);
    whtSlab(K, D, y1 - 0.27, y1 + 0.013, T); whtFine(s, () => whtEach(up, (f) => { if (f % 2 < 1) whtRings(F, t, o, [[r + 0.06, y1 + (f + 1) * fh - 0.12], [r + 0.06, y1 + (f + 1) * fh + 0.1]], () => T, 8); })); whtFine(s, () => { whtSlab(K, whtNgon(t, o, r + 0.3, 8), v, v + 0.28, T, { x: 0.02 }); }); whtDome(K, t, o, r * 0.96, v, 0.78, { lit: false, tall: 1.05 });
  } else if (kind === 3) {
    const n1 = up > 3 ? 2 : 1, tiers = [n1, up > 2 ? 1 : 0, up - n1 - (up > 2 ? 1 : 0)], ins = [0, Math.min(3, w * 0.13), Math.min(6.4, w * 0.27)]; let y = y1, under = 0;
    tiers.forEach((n, i) => { if (n < 1) return; const x = ins[i], P: WhtR = [x, w - x, -K.d + 0.05 * i, -i * 1.15]; y = i ? whtMass(K, P, y + 0.03, n, fh, c, sash, { l: y, r: y, seed: i * 11 }) : whtTiers(K, P, g, y, n, fh, c, { n: bays(w, 3.3), shape }); whtFlat(K, P, y, 0.7, c); under = i; const q = tiers.slice(i + 1).findIndex((v) => v > 0); if (q >= 0) { const gap = ins[i + 1 + q] - x, r = Math.min(1.7, gap * 0.36); for (const t of [x + gap / 2, w - x - gap / 2]) whtDome(K, t, -i * 1.15 - r - 0.5, r, y + 0.02, 1, { lit: false }); } });
    whtDome(K, w / 2, -d * 0.5, whtClamp(Math.min((w - 2 * ins[under]) * 0.27, d * 0.25), 1.2, 3.6), y + 0.02, 1.7);
  } else if (kind === 4) {
    const x = whtClamp(w * 0.3, 3.6, 10), n = Math.max(1, up - 1), lo = y1 + n * fh, m = w - 2 * x, B: WhtR = [x, w - x, -K.d + 0.09, -2.6]; [[0, x, -K.d, 0], [w - x, w, -K.d + 0.045, -0.04]].forEach((q, i) => { const Q = q as unknown as WhtR, y = whtMass(K, Q, y1, up, fh, c, whtWalls(K, { win: WHT_ROUND, pitch: 2.8, back: K.two }), { l: i ? y1 : undefined, r: i ? undefined : y1, seed: i * 9 }); whtFlat(K, Q, y, 0.8, c); whtFine(s, () => whtCornice(K, Q, y + 0.02, 0.35, 0.24, T)); whtDome(K, (Q[0] + Q[1]) / 2, Q[3] - Math.min(x * 0.42, 3) - 0.3, Math.min(x * 0.36, 2.9), y + 0.02, 1.3); });
    const y = whtTiers(K, B, 1.6, y1, 1, n * fh + 0.02, c, { n: m > 9 ? 3 : 1, pier: m > 9 ? 0.9 : m * 0.16, over: 0.6, seg: 6, rail: 0, seed: 5, skin: whtWalls(K, { win: WHT_WIDE, pitch: 3 }) }); whtLid(F, [x, w - x, -2.6, 0], y1 + 0.012, K.deck); whtFlat(K, B, y, 0.8, c); whtPool(K, [x + 0.7, w - x - 0.7, -1.9, -0.35], y1 + 0.013); if (m > 3.4 && lo) whtPergola(K, [x + 0.5, w - x - 0.5, -6, -3.3], y + 0.03, 2.4, K.two);
  } else if (kind === 5) {
    const m = sbRound(w / 6.2, 2, 5), x = w / m, h = Math.min(up, 2), y = whtMass(K, A, y1, up, fh, c, whtGreat(K, { h: up > 2 ? 1 : h, n: m, pitch: x, in: 0.001, most: 2.4, ring: T, win: WHT_ROUND, share: 0.5 })), flat = Mi(5, 2) > 0;
    whtEach(m, (i) => whtBarrel(K, [x * i + 0.08, x * (i + 1) - 0.08, -K.d + 0.04, i % 2 ? -0.05 : 0.1], y, x * (flat && i % 2 ? 0.3 : 0.44), { c, lit: true, end: c })); whtFine(s, () => { sbBar(F, 0, w, y - 0.26, y - 0.06, 0.2, T); whtEach(m, (i) => i % 2 < 1 && whtTray(K, [x * i + 0.7, x * (i + 1) - 0.7, 0, Math.min(0.74, F.high - 0.05)], y1 + (up > 2 ? fh : 0) + 0.12, c, { h: 0.9, th: 0.24 })); }); whtDome(K, w / 2, -d * 0.62, Math.min(1.9, x * 0.36), y + x * 0.2, x * 0.3 + 0.7);
  } else if (kind === 6) {
    const r = whtClamp(Math.min(w * 0.24, d * 0.32), 2.4, 4.6), x = 2 * r + 1.6, t = (w - x) / 2, top = up * fh + r * 0.62, H: WhtR = [t, w - t, -K.d, 0.12], ys = y1 + top - r - 0.7, o = 0.12; const n = Math.max(1, up - 1), lo = y1 + n * fh;
    if (t > 1.5) [[0, t, -K.d + 0.045, -0.1], [w - t, w, -K.d + 0.09, -0.14]].forEach((q, i) => { const Q = q as unknown as WhtR, v = whtTiers(K, Q, 1.5, y1, n, fh, c, { n: bays(t, 3), shape: "round", seed: i * 9 }); whtLive(K, Q, v, i ? 1 : 0); });
    whtMass(K, [H[0], H[1], H[2], -r - 0.1], y1, 1, top, c, (G, ya, _n, h, col) => { if (G.which === 0) return; sbQ(G, 0, G.L, 0, ya, ya + h, col); }, { l: t > 1.5 ? lo : undefined, r: t > 1.5 ? lo : undefined }); for (const k of [1, 2]) { const E = whtSide(K, [H[0], H[1], -r - 0.1, o], k); sbQ(E, 0, E.L, 0, y1, y1 + top, c); }
    const m = w / 2, N = 8, S = (i: number, j: number): SbP3 => { const a = Math.PI * i / N, f = Math.PI / 2 * j / 3; return [m - Math.cos(a) * r * Math.cos(f), o - 0.02 - Math.sin(a) * r * Math.cos(f), ys + Math.sin(f) * r]; };   // (the scoop: a half drum under a quarter of a ball)
    whtEach(N, (i) => { const p = S(i, 0), q = S(i + 1, 0), h: SbP3 = [m - (p[0] + q[0]) / 2, 1, 0], col = shade(K.wash, 0.8 + 0.2 * Math.sin(Math.PI * (i + 0.5) / N)); sbSlope(F, [p[0], p[1], y1 + 0.02], [q[0], q[1], y1 + 0.02], q, p, h, col); whtEach(3, (j) => { const u = S(i, j), v = S(i + 1, j), k = S(i + 1, j + 1), z = S(i, j + 1), H2: SbP3 = [m - (u[0] + v[0]) / 2, 0.6, -0.8]; if (j < 2) sbSlope(F, u, v, k, z, H2, shade(col, 0.96 - 0.05 * j)); else sbTri(F, u, v, z, H2, shade(col, 0.86)); }); });
    for (const [a, z] of [[t, m - r], [m + r, w - t]]) sbQ({ ...F, n: F.n - o }, a, z, 0, y1, y1 + top, c); sbArch({ ...F, n: F.n - o }, m - r, m + r, ys, r, y1 + top, 0, c, 8); whtLid(F, [t, w - t, -r - 0.1, o], y1 + 0.013, K.deck); whtWarm(F, [t, w - t, -r, o], y1 + 0.002); whtFlat(K, H, y1 + top, 0.6, c); whtFine(s, () => whtEach(5, (i) => { const a = Math.PI * (i + 1) / 6, C = Math.cos(a), Z = Math.sin(a), q = r * 0.95, h = Math.min(2.4, ys - y1 - 0.3); whtQuad(F, [m - C * q - Z * 0.45, o - Z * q + C * 0.45, y1 + 0.1], [m - C * q + Z * 0.45, o - Z * q - C * 0.45, y1 + 0.1], [m - C * q + Z * 0.45, o - Z * q - C * 0.45, y1 + h], [m - C * q - Z * 0.45, o - Z * q + C * 0.45, y1 + h], [C, Z, 0], WHT_PANE, WHT_LAMP); }));
    whtDome(K, m, -r - 2.4, Math.min(1.5, r * 0.4), y1 + top + 0.02, 1.2);
  } else {
    const r = whtClamp(w * 0.1, 1.3, 1.9), t = r + 0.12, n = Math.max(1, up - 1), step = up > 1 ? 1 : 0; let y = whtTiers(K, A, g, y1, n, fh, c, { n: bays(w, 2.9), shape, pier: 0.45 }); whtFlat(K, A, y, 0.8, c); if (step) { const B: WhtR = [2 * r + 0.8, w - 0.05, -K.d + 0.05, -g - 1.4]; whtPergola(K, [2 * r + 1, w - 0.6, -g - 1.2, -0.6], y + 0.03, 2.3, K.two); y = whtTiers(K, B, 0.9, y + 0.03, 1, fh, c, { n: bays(w - 2 * r, 2.4), shape, pier: 0.4, l: y, seed: 20 }); whtFlat(K, B, y, 0.7, c); }
    const D = whtNgon(t, e - r, r, 8), v = whtPoly(K, D, y1 + 0.012, up + 2, fh, c, whtWalls(K, { win: { ...WHT_ROUND, w: 0.8 }, pitch: 4, n: 1 }), { seed: 40 }); whtSlab(K, D, y1 - 0.27, y1 + 0.013, T); whtFine(s, () => { whtSlab(K, whtNgon(t, e - r, r + 0.32, 8), v, v + 0.26, T, { x: 0.02 }); }); whtDome(K, t, e - r, r * 0.8, v, 1.86, { tall: 1.5 }); whtDome(K, w * 0.66, -d * 0.6, Math.min(1.7, w * 0.13), y + 0.02, 0.9, { lit: false });
  }
};

// ---- 1950 to 2023: white stairs -----------------------------------------------------------------------------------
// Hotels and flats piled up from white cubes, with a terrace on every roof. Its model picks cubes that climb to one side, to both, or to the middle; a loose pile; terraces that step back from the street; a giant stair
// before a wall of glass; boxes pushed in and out; or round terraces like a cake.
export const whtCubes: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.15 + 0.15 * M(2), T = K.white, A: WhtR = [0, w, -K.d, 0], y1 = whtGround(K, { gh: 4.2, win: WHT_PLATE, arch: Mi(3, 2) > 0, tall: true }), tone = (i: number) => [c, lerpColor(c, T, 0.6), shade(c, 0.97)][i % 3];
  const skin = (i: number) => [whtHoles(K), whtSea(K, { m: 0.7, sill: 0.3, head: 0.6 }), whtHoles(K), whtWalls(K, { win: WHT_PLATE, pitch: 3.6 })][(i + Mi(4, 4)) % 4], live = (P: WhtR, y: number, i: number) => whtLive(K, P, y, (i + Mi(5, 4)) % 5, tone(i));
  if (kind < 4) {
    const m = kind === 2 ? sbRound(w / 5.6, 3, 5) | 1 : sbRound(w / 5.4, kind === 1 ? 4 : 3, 5), x = w / m, mid = (m - 1) / 2, S = Array.from({ length: m }, (_, i): WhtSeg => {
      const u = kind === 0 ? 1 - i / (m - 1) : kind === 1 ? Math.abs(i - mid) / mid : 1 - Math.abs(i - mid) / mid, n = kind === 3 ? sbRound(up * (0.35 + 0.65 * ((i * 5 + Mi(6, 5)) % 7) / 6), 1, up) : sbRound(1 + (up - 1) * u, 1, up); return { t0: x * i, t1: x * (i + 1), n, o: kind === 3 ? [0, -1.3, 0.3, -0.7][(i + Mi(7, 4)) % 4] : -0.9 * (kind === 1 ? 1 - u : 0) - (i % 2) * 0.55, c: tone(i) }; });
    if (kind === 3 && !S.some((g) => g.n === up)) S[Mi(8, m)].n = up;
    // (Steps climb from one terrace up to the next where the two are one storey apart.)
    const flights: (() => void)[] = []; S.forEach((g, i) => { const h = S[i + 1]; if (!h || g.n === h.n || Math.abs(g.n - h.n) > 1 || x < 3.2) return; const lowR = h.n < g.n, q = lowR ? h : g, y = y1 + q.n * fh, o = (q.o ?? 0) - 3.6; if (d + o < 2.4) return; const [t, z] = lowR ? [h.t0 + Math.min(x - 0.5, 3), h.t0] : [g.t1 - Math.min(x - 0.5, 3), g.t1]; const tall = lowR ? g : h; (tall.steps ??= []).push([lowR ? 2 : 1, o]); flights.push(() => whtFlight(K, t, y + 0.03, z, y + fh, o - 1, o, c)); });
    whtRow(K, y1, S, fh, skin, live); whtFine(s, () => { for (const f of flights) f(); });
    if (kind === 2) whtDome(K, w / 2, -d * 0.62, Math.min(1.7, x * 0.32), y1 + up * fh + 0.03, 1.1); if (kind === 1 && x > 2.6) { const g = S[m >> 1]; whtPool(K, [g.t0 + 0.4, g.t1 - 0.4, (g.o ?? 0) - 3, (g.o ?? 0) - 0.5], y1 + g.n * fh + 0.03); }
  } else if (kind === 4) {
    const back = Math.max(0.5, Math.min(1.7, (d - 5.5) / up)), side = K.fl[1] === "party" ? 0 : 1; let y = y1; whtEach(up, (f) => { const x = f * Math.min(1.5, w * 0.05), P: WhtR = [f ? 0.03 * f : 0, w - (side || f ? Math.max(x, 0.04 * f) : 0), -K.d + 0.03 * f, -f * back]; const v = whtMass(K, P, y, 1, fh, tone(f), f % 2 ? whtSea(K, { m: 0.8, sill: 0.25, head: 0.55 }) : whtTierSkin(K), { l: y, r: y, seed: f * 5 }); if (f < up - 1) { whtFlat(K, P, v, 0.8, tone(f)); if (f % 2 < 1) whtFine(s, () => whtBox(F, [P[0] + 0.4, P[1] - 0.4, P[3] - 0.7, P[3] - 0.28], v + 0.5, v + 1.05, WHT_LEAF, "fbt")); else whtFine(s, () => whtBox(F, [P[0] + 0.4, P[1] - 0.4, P[3] - 0.7, P[3] - 0.28], v + 0.5, v + 1.05, WHT_BLOOM, "fbt")); y = v + 0.012; } else live(P, v, 0); });
  } else if (kind === 5) {
    const m = whtClamp(up, 2, 6), g = Math.min(2.4, d * 0.19), B: WhtR = [0, w, -K.d, -g], y = whtMass(K, B, y1, up, fh, K.wash, whtSea(K, { sill: 0.25, head: 0.35, m: 0.4, post: K.two })), x = w / m; live(B, y, 1);
    whtEach(m, (i) => { const P: WhtR = [x * i, x * (i + 1), -g, -0.03 * (i % 2)], v = y1 + (up - 0.35) * fh * (i + 1) / m; for (const q of [0, 1, 2]) { const G = whtSide(K, P, q), prev = q === 1 && i ? y1 + (up - 0.35) * fh * i / m : y1; sbQ(G, 0, G.L, 0, prev, v, tone(i)); } whtLid(F, P, v, K.deck); const G = whtSide(K, P, 0); if (v - y1 > 2.5) { const h = v - y1, r = Math.min(x * 0.3, 1.5); whtArch(K, G, x / 2 - r, x / 2 + r, y1 + 0.3, y1 + Math.max(0.6, h - r - 0.9), r, { ring: T, lit: i % 2 < 1, m: Math.max(1, Math.round(h / fh)) }); } whtFine(s, () => { whtBox(F, [P[0] + 0.5, P[1] - 0.5, P[3] - 0.75, P[3] - 0.25], v, v + 0.7, i % 2 ? WHT_LEAF : WHT_BLOOM, "flrt"); }); });
  } else if (kind === 6) {
    const m = sbRound(w / 4.4, 2, 7), x = w / m, B: WhtR = [0, w, -K.d, -0.75], y = whtMass(K, B, y1, up, fh, K.wash, whtSea(K, { sill: 0.2, head: 0.3, m: 0.3 })), o = Math.min(0.5, F.high - 0.1); whtLid(F, [0, w, -0.75, 0], y1 + 0.012, K.deck); live(B, y, 3);
    whtEach(up, (f) => whtEach(m, (i) => { if ((i + f) % 2) return; const P: WhtR = [x * i + (i ? 0.1 : 0.02), x * (i + 1) - (i < m - 1 ? 0.1 : 0.02), -0.78, o - 0.12 * ((i >> 1) % 2)], a = y1 + f * fh + 0.08, z = a + fh - 0.16, G = whtSide(K, P, 0), k = 0.3; whtFrus(F, P, a, P, z, tone(i), "lr"); whtLid(F, P, z, T); whtFine(s, () => { whtLid(F, P, a, shade(T, 0.6), -1); sbQ(G, k, G.L - k, -0.55, a + k * 0.6, a + 1.05, shade(T, 0.94)); for (const [t, h] of [[k, 1], [G.L - k, -1]]) sbWall(G, t, -0.62, t, 0, h, 0, a + 0.22, z - 0.3, shade(tone(i), 0.86)); sbFlat(G, k, G.L - k, -0.62, 0, a + 0.22, shade(tone(i), 1.02)); sbFlat(G, k, G.L - k, -0.62, 0, z - 0.3, shade(tone(i), 0.62), -1); }); sbQ(G, 0, k, 0, a, z, tone(i)); sbQ(G, G.L - k, G.L, 0, a, z, tone(i)); sbQ(G, k, G.L - k, 0, a, a + 0.22, tone(i)); sbQ(G, k, G.L - k, 0, z - 0.3, z, tone(i)); sbQ(G, k, G.L - k, -0.62, a + 0.22, z - 0.3, i % 4 ? 0x6fb0bc : 0x5aa0b4); }));
  } else {
    const r0 = whtClamp(Math.min(w * 0.3, d * 0.5), 3.2, 6.6), t = K.fl[0] === "party" ? r0 + 0.1 : r0 + 0.02, step = Math.min(1.5, (r0 - 1.7) / Math.max(1, up - 1)), o = Math.min(0.3, F.high - 0.2) - r0, low = Math.max(1, up >> 1); if (w - 2 * r0 > 2.4) { const Q: WhtR = [t, w, -K.d, -0.4], v = whtMass(K, Q, y1, low, fh, c, skin(1), { l: undefined, seed: 9 }); whtLive(K, [t + 1, w, -K.d + 0.04, -0.44], v, 2); whtLid(F, [t, t + 1, -K.d, -0.4], v + 0.01, K.deck); } whtLid(F, [0, w, -K.d, 0], y1 + 0.012, K.deck);
    let y = y1 + 0.02; const N = 8; whtSlab(K, whtNgon(t, o, r0, N), y1 - 0.3, y1 + 0.02, T);
    whtEach(up, (f) => { const r = r0 - step * f - 0.25, h = fh - 0.25, z = y + h; whtRings(F, t, o, [[r, y], [r, z]], () => (f % 2 ? 0x4f9fb4 : 0x74bcc0), N, () => (f + Mi(9, 3)) % 3 === 0); whtFine(s, () => whtEach(N, (i) => { const a = Math.PI * 2 * (i + 0.5) / N; if (Math.sin(a) < -0.1) return; const [px, pz] = sbPt(F, t + Math.cos(a) * r, o + Math.sin(a) * r); s.tubeSeg(px, y + h / 2, pz, 0.13, h, tone(f), 3); })); whtSlab(K, whtNgon(t, o, r + 0.42, N), z, z + 0.25, T, { lit: true, x: 0.02, top: K.deck }); y = z + 0.25; whtFine(s, () => whtRings(F, t, o, [[r + 0.3, y], [r + 0.3, y + 0.75]], () => tone(f), N)); });
    whtDome(K, t, o, Math.max(1.1, r0 - step * up - 0.4), y, 0.6, {});
  }
};
// Wide openings between white fins, for a terrace's front.
const whtTierSkin = (K: WhtKit): WhtSkin => (F, y0, n, fh, c, seed) => { whtWalls(K, { win: WHT_PLATE, pitch: 4.6 })(F, y0, n, fh, c, seed); if (whtFull(K, F)) { const m = sbRound(F.L / 4.6, 1, 6); whtFine(F.s, () => { for (let i = 1; i < m; i++) { const t = F.L * i / m; whtBox(F, [t - 0.14, t + 0.14, 0, Math.min(0.5, F.high)], y0 + 0.01, y0 + n * fh - 0.02, K.white, "flr"); } }); } };

// ---- 1952 to 1986: hotels behind sun screens ----------------------------------------------------------------------
// Concrete hotels that keep the sun off their glass. Its model picks tall fins under a roof of sculptures; a bowed front with a balcony the length of each floor; a screen of pierced blocks in a frame; fins whose colour
// runs from one end to the other; bays folded like a paper fan; a deep grid with coloured cells under a row of thin vaults; or rows of shell arches that grow smaller as they go up.
export const whtBrise: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.1 + 0.12 * M(2), T = K.white, A: WhtR = [0, w, -K.d, 0], out = Math.min(0.72, F.high - 0.06), pop = [K.two, 0x4f9fb4, 0xe0b050, 0xd87a5a];
  const deep = [0, 4].includes(kind) ? 0 : 1.1, y1 = whtGround(K, { gh: 4.4, win: WHT_PLATE, tall: true, thin: true, c: b.shop ? undefined : lerpColor(K.dome, 0x40586a, 0.6), band: c, arch: false }), B: WhtR = [0, w, -K.d, -deep], glass = whtSea(K, { sill: 0.3, head: 0.35, m: 0.3 });
  const ends = (y: number, o0: number, o1: number, x = 0.3) => { for (const [a, z] of [[0, x], [w - x, w]]) whtBox(F, [a, z, o0, o1], y1 + 0.01, y, c, "flrt"); };   // (the walls that close a screen at either end)
  if (kind === 0) {
    const y = whtMass(K, A, y1, up, fh, c, glass), n = sbRound(w / 1.7, 7, 17), p = (w - 0.3) / n; whtEach(n + 1, (i) => { const t = 0.15 + p * i, P: WhtR = [t - 0.09, t + 0.09, 0.03, out - (i % 2) * 0.16]; whtBox(F, P, y1 + 0.3, y + 0.5, i % 4 === 1 ? pop[0] : T, "f"); whtFine(s, () => whtBox(F, P, y1 + 0.3, y + 0.5, i % 4 === 1 ? pop[0] : T, "lr")); }); whtFine(s, () => whtEach(up, (f) => sbQ(F, 0.02, w - 0.02, 0.06, y1 + f * fh - 0.02, y1 + f * fh + 0.24, T)));
    whtFlat(K, A, y, 0.9, c); const r = whtClamp(w * 0.1, 1.4, 2.4), [px, pz] = sbPt(F, w * 0.22, -d * 0.45); s.lathe("whtfunnel", [[1, 0], [0.72, 0.3], [0.62, 0.62], [0.86, 1]], px, y, pz, r, r * 1.5, T, 10); whtDeck(F, whtNgon(w * 0.22, -d * 0.45, r * 0.8, 8), y + r * 1.42, shade(T, 0.7)); whtBarrel(K, [w * 0.46, w * 0.86, -d * 0.62, -2.2], y + 2.5, 1.3, { c: T, along: true, end: K.two }); whtGlass(K, [w * 0.49, w * 0.83, -d * 0.6, -2.5], y, 2.5);
  } else if (kind === 1) {
    const bow = Math.min(2.4, d * 0.2), N = 6, front = (e: number, x: number): WhtPt[] => Array.from({ length: N + 1 }, (_, i) => { const u = -1 + 2 * i / N; return [w / 2 + u * (w / 2 - x), e - bow * u * u] as WhtPt; }), P: WhtPt[] = [[0, -K.d], [0, -bow - 1.15], ...front(-1.15, 0).slice(1, -1), [w, -bow - 1.15], [w, -K.d]], y = whtPoly(K, P, y1 + 0.012, up, fh, c, whtSea(K, { sill: 0.2, head: 0.4, m: 0.1 }), { lid: K.deck }); whtLid(F, [0, w, -bow - 1.2, 0], y1 + 0.008, K.deck);
    whtEach(up, (f) => { const v = y1 + f * fh, O = front(out, 0.05), I = front(-1.2, 0.05), Q: WhtPt[] = [...O, ...I.reverse()]; whtEach(N, (i) => { const [p, q] = [O[i], O[i + 1]], h: SbP3 = [p[1] - q[1], q[0] - p[0], 0]; sbSlope(F, [p[0], p[1], v - 0.1], [q[0], q[1], v - 0.1], [q[0], q[1], v + 0.82], [p[0], p[1], v + 0.82], h, (f + i) % 3 === 0 && Mi(5, 2) ? pop[0] : T); }); whtFine(s, () => { whtDeck(F, Q, v + 0.05, K.deck); whtDeck(F, Q, v - 0.1, WHT_AMBER, -1, WHT_SHINE); whtEach(N, (i) => { const [p, q] = [O[i], O[i + 1]]; sbSlope(F, [p[0], p[1] - 0.14, v], [q[0], q[1] - 0.14, v], [q[0], q[1] - 0.14, v + 0.82], [p[0], p[1] - 0.14, v + 0.82], [q[1] - p[1], p[0] - q[0], 0], shade(T, 0.75)); }); for (const [t, k] of [[0.04, -1], [w - 0.04, 1]]) { sbWall(F, t, -bow - 1.15, t, -bow + out, k, 0, v - 0.1, v + 0.82, shade(T, 0.86)); sbWall(F, t - k * 0.03, -bow - 1.15, t - k * 0.03, -bow + out - 0.12, -k, 0, v + 0.05, v + 0.82, shade(T, 0.75)); } }); });
    whtSlab(K, [...front(out, 0.05), ...front(-1.6, 0.05).reverse()], y + 0.02, y + 0.3, T); whtRim(K, [[0.06, -K.d + 0.06], [0.06, -bow - 1.3], [w - 0.06, -bow - 1.3], [w - 0.06, -K.d + 0.06]], y + 0.014, 0.8, c); const r = whtClamp(w * 0.14, 1.8, 3.4), v = y + 2.7; whtRings(F, w * 0.7, -d * 0.6, [[r, y], [r, v]], () => 0x5fa6b4, 8); whtFine(s, () => whtEach(8, (i) => { const a = Math.PI * 2 * (i + 0.5) / 8, [px, pz] = sbPt(F, w * 0.7 + Math.cos(a) * r, -d * 0.6 + Math.sin(a) * r); s.tubeSeg(px, (y + v) / 2, pz, 0.08, 2.7, T, 3); })); whtSlab(K, whtNgon(w * 0.7, -d * 0.6, r + 0.8, 8), v, v + 0.24, T); whtHead(K, w * 0.25, -d * 0.62, y);
  } else if (kind === 2) {
    const y = whtMass(K, B, y1, up, fh, c, glass), n = sbRound(w / 1.05, 9, 20), a = 0.42, p = (w - 2 * a) / n, H = up * fh, m = sbRound(H / 1.25, 4, 15), g = H / m, dia = Mi(5, 2) > 0; whtLid(F, [0, w, -deep, 0], y1 + 0.012, K.deck); ends(y + 0.6, -deep, 0.14, a); whtBox(F, [a, w - a, -deep, 0.13], y, y + 0.6, c, "fbt"); whtBox(F, [a, w - a, -0.26, 0.12], y1 + 0.012, y1 + 0.34, c, "ft");
    const q = p * 0.24, bar = lerpColor(T, K.wash, 0.25); if (dia) { const k = sbRound(w / 2.4, 4, 8), x = (w - 2 * a) / k, R = sbRound(H / x, 2, 6), z = (H - 0.4) / R; whtEach(R, (j) => whtEach(k, (i) => { const t = a + x * (i + 0.5), v = y1 + 0.36 + z * (j + 0.5); for (const [u, h] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) sbTri(F, [t + u * x / 2, 0.02, v + h * z / 2], [t + u * x * 0.02, 0.02, v + h * z / 2], [t + u * x / 2, 0.02, v + h * z * 0.02], [0, 1, 0], bar); if (K.M(300 + i + j * 13) < 0.12) whtFine(s, () => whtDisc(F, t, 0.03, v, x * 0.14, pop[(i + j) % 4])); })); } else { for (let i = 1; i < n; i++) sbQ(F, a + p * i - q / 2 - 0.05, a + p * i + q / 2 + 0.05, 0.02, y1 + 0.3, y, bar); for (let j = 1; j < m; j++) sbQ(F, a, w - a, 0.034, y1 + g * j - 0.13, y1 + g * j + 0.13, bar); }
    sbWall(F, a, -0.12, w - a, -0.12, 0, -1, y1 + 0.3, y1 + 0.31, bar); whtLive(K, B, y + 0.001, 0); whtFine(s, () => { const P: WhtR = [w * 0.1, w * 0.5, -d * 0.5, -deep - 0.4]; whtBox(F, P, y + 3.1, y + 3.34, T, "fblrtu"); for (const t of [P[0] + 0.3, P[1] - 0.3]) for (const o of [P[2] + 0.3, P[3] - 0.3]) whtBox(F, [t - 0.1, t + 0.1, o - 0.1, o + 0.1], y, y + 3.1, T, "fblr"); });
  } else if (kind === 3) {
    const y = whtMass(K, B, y1, up, fh, c, glass), n = sbRound(w / 1.3, 8, 22), p = (w - 0.8) / n, two = pop[Mi(5, 4)]; whtLid(F, [0, w, -deep, 0], y1 + 0.012, K.deck); ends(y + 0.3, -deep, 0.05); whtEach(up, (f) => { if (f) whtBox(F, [0.3, w - 0.3, -deep, -0.36], y1 + f * fh - 0.13, y1 + f * fh + 0.1, T, "ft"); }); whtBox(F, [0.3, w - 0.3, -deep, 0.06], y, y + 0.3, T, "fbt"); whtFine(s, () => whtWarm(F, [0.3, w - 0.3, -deep, 0.05], y));
    whtEach(n, (i) => { const t = 0.4 + p * (i + 0.5), col = lerpColor(two, T, Math.abs(1 - 2 * (i + 0.5) / n) ** 0.8), x = p * 0.34, wave = 0.12 * Math.sin(i * 0.9); sbSlope(F, [t - x, -0.3 + wave, y1 + 0.014], [t + x, 0.02 + wave, y1 + 0.014], [t + x, 0.02 + wave, y - 0.002], [t - x, -0.3 + wave, y - 0.002], [-0.3, 1, 0], col); whtFine(s, () => sbSlope(F, [t - x, -0.3 + wave, y1 + 0.014], [t + x, 0.02 + wave, y1 + 0.014], [t + x, 0.02 + wave, y - 0.002], [t - x, -0.3 + wave, y - 0.002], [0.3, -1, 0], shade(col, 0.72))); });
    whtFlat(K, B, y + 0.002, 0.7, c); const h = 2.7, P: WhtR = [w * 0.24, w * 0.76, -d * 0.66, -deep - 1.6]; whtGlass(K, P, y + 0.02, h); const R: WhtR = whtGrow(P, 1.1, 0.9), m = 6, W = (i: number): SbP3[] => { const t = R[0] + (R[1] - R[0]) * i / m, v = y + 0.05 + h + 0.55 + 0.5 * Math.sin(i / m * Math.PI * 2.5); return [[t, R[3], v], [t, R[2], v]]; }; whtEach(m, (i) => { const [p0, q0] = W(i), [p1, q1] = W(i + 1), low = (v: SbP3): SbP3 => [v[0], v[1], v[2] - 0.2]; sbSlope(F, p0, p1, q1, q0, [0, 0, 1], T); sbSlope(F, p0, p1, low(p1), low(p0), [0, 1, 0], pop[0]); sbSlope(F, low(p0), low(p1), low(q1), low(q0), [0, 0, -1], shade(T, 0.6)); sbSlope(F, q0, q1, low(q1), low(q0), [0, -1, 0], shade(T, 0.8)); }); whtFine(s, () => { for (const t of [R[0] + 0.5, w / 2, R[1] - 0.5]) for (const o of [R[3] - 0.3, R[2] + 0.3]) { const [px, pz] = sbPt(F, t, o); s.tubeSeg(px, y + 1.4, pz, 0.08, 2.8, T, 4); } });
  } else if (kind === 4) {
    const m = sbRound(w / 3.9, 3, 6), x = w / m, bend = Math.min(1.7, x * 0.42), P: WhtPt[] = [[0, -K.d], ...Array.from({ length: m }, (_, i): WhtPt[] => [[x * i, -bend], [x * (i + 0.62), 0]]).flat(), [w, -bend], [w, -K.d]], top0 = up > 3 ? up - 1 : up, long = (G: SbFace) => G.L > x * 0.66; whtLid(F, [0, w, -bend, 0], y1 + 0.006, K.deck);
    const y = whtPoly(K, P, y1 + 0.012, top0, fh, c, (G, y0, n, h, col, seed) => { if (G.which === 3) { whtWalls(K, { win: WHT_SIX, pitch: 4 })(G, y0, n, h, col, seed); return; } if (G.which !== 0 || G.L > x * 1.4) { sbQ(G, 0, G.L, 0, y0, y0 + n * h, col); return; } if (long(G)) whtSea(K, { sill: 0.3, head: 0.35, m: 0.2, wide: 9 })(G, y0, n, h, col, seed); else { sbQ(G, 0, G.L, 0, y0, y0 + n * h, lerpColor(pop[Mi(5, 4)], col, 0.5)); } });
    whtSlab(K, whtSwell(P, 0.02).map(([t, o]): WhtPt => [whtClamp(t, 0.02, w - 0.02), o > -K.d / 2 ? o + 0.34 : o]), y, y + 0.3, T, { top: K.deck }); whtFine(s, () => { for (let f = 1; f < top0; f++) for (let i = 0; i < m; i++) whtTray(K, [x * i + 0.15, x * (i + 0.5), -bend * 0.55, Math.min(0.15, F.high - 0.1)], y1 + f * fh + 0.05, T, { h: 0.85, th: 0.18, green: (i + f) % 3 === 0 }); });
    if (top0 < up) { const Q: WhtR = [w * 0.14, w * 0.86, -K.d + 0.06, -bend - 1.6], v = whtMass(K, Q, y + 0.31, 1, fh, c, glass, { l: y, r: y, seed: 30 }); whtFlat(K, Q, v, 0.6, c); whtEach(3, (i) => { const t = Q[0] + (Q[1] - Q[0]) * (i + 0.5) / 3; whtBarrel(K, [t - 1.4, t + 1.4, -d * 0.7, -d * 0.4], v + 0.03, 1.2, { c: T, end: K.two, lit: true, n: 5 }); }); } else whtHead(K, w * 0.5, -d * 0.6, y + 0.3);
  } else if (kind === 5) {
    const y = whtMass(K, B, y1, up, fh, c, glass), m = sbRound(w / 3.4, 3, 9), x = (w - 0.24) / m, o = 0.1; whtLid(F, [0, w, -deep, 0], y1 + 0.012, K.deck); for (let i = 0; i <= m; i++) { const t = 0.12 + x * i; whtBox(F, [t - 0.11, t + 0.11, -deep, o], y1 + 0.013, y + 0.3, T, "f"); sbWall(F, t - 0.11, -deep, t - 0.11, o, -1, 0, y1 + 0.013, y, shade(lerpColor(T, pop[(i + Mi(5, 4)) % 4], 0.75), 0.95)); sbWall(F, t + 0.11, -deep, t + 0.11, o, 1, 0, y1 + 0.013, y, shade(lerpColor(T, pop[(i + Mi(5, 4)) % 4], 0.5), 0.95)); }
    for (let f = 1; f <= up; f++) { whtBox(F, [0.24, w - 0.24, -deep, o - 0.04], y1 + f * fh - 0.13, y1 + f * fh + 0.12, T, f === up ? "ft" : "f"); whtFine(s, () => { whtWarm(F, [0.24, w - 0.24, -deep, o - 0.05], y1 + f * fh - 0.13); if (f < up) whtLid(F, [0.24, w - 0.24, -deep, o - 0.05], y1 + f * fh + 0.12, K.deck); }); } whtFine(s, () => whtEach(up, (f) => whtEach(m, (i) => { const k = K.M(200 + f * 11 + i); if (k < 0.55) sbQ(F, 0.24 + x * i, x * (i + 1), o - 0.12, y1 + f * fh + 0.12, y1 + f * fh + 0.95, k < 0.2 ? pop[(i + f) % 4] : shade(T, 0.96)); })));
    whtFlat(K, B, y + 0.002, 0.5, c); const k = sbRound(w / 4.4, 2, 6), z = w / k; whtEach(k, (i) => { const P: WhtR = [z * i + 0.15, z * (i + 1) - 0.15, -d * 0.6, -0.3]; whtVault(K, P, y + 2.3, z * 0.2, T); for (const t of [P[0] + 0.12, P[1] - 0.12]) for (const q of [P[3] - 0.4, P[2] + 0.4]) whtBox(F, [t - 0.08, t + 0.08, q - 0.08, q + 0.08], y, y + 2.32, T, "flr"); });
  } else {
    const y = whtMass(K, B, y1, up, fh, c, glass), n0 = sbRound(w / 6, 1, 4); whtLid(F, [0, w, -deep, 0], y1 + 0.012, K.deck); for (const k of [1, 2]) { const E = whtSide(K, [0, w, -deep, 0], k); sbQ(E, 0, E.L, 0, y1, y, c); whtFine(s, () => sbWall(F, k < 2 ? 0.03 : w - 0.03, -deep, k < 2 ? 0.03 : w - 0.03, -0.02, k < 2 ? 1 : -1, 0, y1 + 0.012, y, shade(c, 0.86))); }
    whtEach(up, (f) => { const n = Math.min(7, n0 + ((f + 1) >> 1)); whtArches(K, F, 0, w, y1 + f * fh, y1 + (f + 1) * fh, { n, pier: 0.3, shape: "broad", over: 0.2, seg: n > 4 ? 4 : 6, lean: true, rail: f ? 1 : 0, c: f % 2 ? lerpColor(c, T, 0.5) : c }); whtFine(s, () => { whtWarm(F, [0.02, w - 0.02, -deep + 0.01, -0.02], y1 + (f + 1) * fh - 0.1); if (f) whtLid(F, [0.02, w - 0.02, -deep, -0.02], y1 + f * fh + 0.03, K.deck); }); });
    whtLid(F, [0, w, -deep - 0.02, 0], y + 0.01, K.deck); whtFlat(K, B, y, 0.5, c); const n = Math.min(5, n0 + 2), x = w / n; whtEach(n, (i) => whtVault(K, [x * i + 0.05, x * (i + 1) - 0.05, -Math.min(5, d * 0.4), Math.min(0.5, F.high - 0.1)], y + 0.02, x * 0.24, T, 4)); whtHead(K, w * 0.62, -d * 0.75, y);
  }
};
// A pavilion of sea glass, and a thin shell of a vault that runs back from the front, with its underside.
function whtGlass(K: WhtKit, A: WhtR, y: number, h: number) { for (const q of [0, 1, 2, 3]) { const G = whtSide(K, A, q); whtRooms(K, G, 0, G.L, 0, y, y + h, 30 + q, q % 3 ? 20 : 8); if (q < 3) whtFine(K.s, () => { const n = sbRound(G.L / 1.8, 1, 7); for (let i = 0; i <= n; i++) { const t = whtClamp(G.L * i / n, 0.06, G.L - 0.06); sbQ(G, t - 0.05, t + 0.05, 0.03, y, y + h, K.white); } }); } }
function whtVault(K: WhtKit, A: WhtR, y: number, rise: number, c: number, N = 5) {
  const F = K.F, [t0, t1, back, front] = A, m = (t0 + t1) / 2, r = (t1 - t0) / 2, at = (i: number, k: number, e: number): SbP3 => { const f = Math.PI * i / N; return [m - Math.cos(f) * (r - k), e, y + Math.sin(f) * (rise - k)]; };
  whtEach(N, (i) => { const f = Math.PI * (i + 0.5) / N, h: SbP3 = [-Math.cos(f) * rise, 0, Math.sin(f) * r]; sbSlope(F, at(i, 0, front), at(i + 1, 0, front), at(i + 1, 0, back), at(i, 0, back), h, shade(c, 0.88 + 0.16 * Math.sin(f))); sbSlope(F, at(i, 0, front), at(i + 1, 0, front), at(i + 1, 0.16, front), at(i, 0.16, front), [0, 1, 0], c); whtFine(K.s, () => { sbSlope(F, at(i, 0.16, front), at(i + 1, 0.16, front), at(i + 1, 0.16, back), at(i, 0.16, back), [-h[0], 0, -h[2]], shade(c, 0.66)); sbSlope(F, at(i, 0, back), at(i + 1, 0, back), at(i + 1, 0.16, back), at(i, 0.16, back), [0, -1, 0], shade(c, 0.85)); }); });
}

// ---- 1988 to 2023: glass under white slabs --------------------------------------------------------------------------
// Offices and hotels of sea glass. Its model picks floors whose white edges run in waves; a block with a great opening through it; leaning white portals round glass; stacked frames pushed this way and that; a white
// sail that sweeps up over the roof; a glass drum between two walls; a white sheet cut by tall arches; or one long roof that climbs from end to end.
export const whtCliff: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), T = K.white, c = b.mat === "glass" ? T : K.wall, up = b.floors - 1, fh = 3.4 + 0.15 * M(2), A: WhtR = [0, w, -K.d, 0], out = Math.min(0.74, F.high - 0.06);
  const y1 = whtGround(K, { gh: 4.6, win: WHT_PLATE, tall: true, thin: true, c, arch: false }), glass = whtSea(K, { sill: 0.14, head: 0.16, m: 0.1 });
  if (kind === 0) {
    const B: WhtR = [0, w, -K.d, -1.5], y = whtMass(K, B, y1, up, fh, c, glass), N = sbRound(w / 2.4, 6, 10), amp = 0.85, turns = w / whtClamp(w * 0.55, 8, 14); whtLid(F, [0, w, -1.5, 0], y1 + 0.006, K.deck);
    for (let f = 0; f <= up; f++) { const v = y1 + f * fh, O: WhtPt[] = Array.from({ length: N + 1 }, (_, i) => [0.03 + (w - 0.06) * i / N, out - amp + amp * Math.sin(i / N * turns * Math.PI * 2 + f * 0.75 + M(5) * 6)]), h = f === up ? 0.4 : 0.32, th = f ? 0.06 : 0; whtEach(N, (i) => { const [p, q] = [O[i], O[i + 1]], n: SbP3 = [p[1] - q[1], q[0] - p[0], 0]; sbSlope(F, [p[0], p[1], v + 0.02 - th], [q[0], q[1], v + 0.02 - th], [q[0], q[1], v + h], [p[0], p[1], v + h], n, T); const m0 = s.mark(); sbSlope(F, [p[0], p[1], v + h], [q[0], q[1], v + h], [q[0], -1.52, v + h], [p[0], -1.52, v + h], [0, 0, 1], K.deck); if (f < up) s.fineFrom(m0); whtFine(s, () => { if (f) sbSlope(F, [p[0], p[1], v - 0.04], [q[0], q[1], v - 0.04], [q[0], -1.5, v - 0.04], [p[0], -1.5, v - 0.04], [0, 0, -1], shade(T, 0.62)); if (f < up) sbSlope(F, [p[0], p[1] - 0.08, v + h], [q[0], q[1] - 0.08, v + h], [q[0], q[1] - 0.08, v + 1.1], [p[0], p[1] - 0.08, v + 1.1], n, 0x9fd0d0); }); }); for (const [t, i] of [[0.03, 0], [w - 0.03, N]]) sbWall(F, t, -1.5, t, O[i][1], i ? 1 : -1, 0, v + 0.02 - th, v + h, shade(T, 0.9)); }
    whtLive(K, B, y + 0.41, 2, c, 0.5); whtFrus(F, B, y, B, y + 0.41, c);
  } else if (kind === 1) {
    const x = whtClamp(w * 0.4, 3.6, 14), t = (w - x) * [0.5, 0.38, 0.62][Mi(5, 3)], low = 1, over = up > 3 ? Math.max(1, up - 3) : 1, hole = up - low - over; if (hole < 1 || w < 11) { whtFrames(K, y1, up, fh, c); return; } const ya = y1 + low * fh, yb = ya + hole * fh, sk = whtSea(K, { sill: 0.2, head: 0.3, m: 0.45 });
    const L = whtMass(K, [0, t, -K.d, 0], y1, up, fh, c, sk, { r: ya }); whtMass(K, [t + x, w, -K.d + 0.045, -0.03], y1, up, fh, c, sk, { l: ya, seed: 9 }); const m = whtMass(K, [t, t + x, -K.d + 0.09, -0.06], y1, low, fh, c, sk, { seed: 4 }); whtMass(K, [t, t + x, -K.d + 0.09, -0.06], yb, over, fh, c, sk, { seed: 6 }); whtLid(F, [t, t + x, -K.d + 0.09, -0.06], yb, WHT_AMBER, -1); whtFine(s, () => { whtWarm(F, [t + 0.01, t + x - 0.01, -K.d + 0.1, -0.07], yb - 0.012); });
    whtLid(F, [t, t + x, -K.d + 0.09, -0.06], m + 0.01, K.deck); sbQ({ ...F, n: F.n + 0.4 }, t, t + x, 0, m, m + 0.9, 0xa8d4d0); whtPool(K, [t + 0.6, t + x - 0.6, -Math.min(4.4, d * 0.36), -1], m + 0.012); whtFine(s, () => { for (const u of [0.2, 0.8]) { const [px, pz] = sbPt(F, t + x * u, -d * 0.6); s.tubeSeg(px, m + 1, pz, 0.12, 2, 0x8a7058, 4); s.ico(px, m + 2.4, pz, 1.1, WHT_LEAF, 0.8); } }); for (const [a, z] of [[t - 0.22, t + 0.12], [t + x - 0.12, t + x + 0.22]]) whtBox(F, [a, z, 0.03, 0.2], ya, yb + 0.16, K.two, "flr"); whtBox(F, [t - 0.22, t + x + 0.22, 0.03, 0.22], yb - 0.12, yb + 0.22, K.two, "fblrtu"); whtFlat(K, A, L + 0.004, 0.7, c); whtHead(K, w * 0.2 + 0.4, -d * 0.6, L, c);
  } else if (kind === 2) {
    const B: WhtR = [0.3, w - 0.3, -K.d, -1], y = whtMass(K, B, y1, up, fh, c, glass, { l: y1, r: y1 }), m = sbRound(w / 9, 1, 3), x = w / m, o = Math.min(0.45, F.high - 0.05); whtLid(F, [0, w, -K.d, 0], y1 + 0.012, K.deck); whtFlat(K, B, y, 0.5, c);
    whtEach(m, (i) => { const lean = (i % 2 ? -1 : 1) * Math.min(1.8, x * 0.16), a = x * i + 0.5, z = x * (i + 1) - 0.5, r = Math.abs(lean), p0: WhtPt = [a + (lean < 0 ? r : 0), y1 + 0.3], p1: WhtPt = [a + (lean > 0 ? r : 0), y + 1.2 + (i % 2) * 0.7], q1: WhtPt = [z - (lean < 0 ? r : 0), y + 1.9 - (i % 2) * 0.5], q0: WhtPt = [z - (lean > 0 ? r : 0), y1 + 0.3], k = o - 0.05 * (i % 2); whtStick(F, p0, p1, 0.62, k, 1.4, T); whtStick(F, q0, q1, 0.62, k - 0.02, 1.36, T); whtStick(F, [p1[0] - 0.3, p1[1]], [q1[0] + 0.3, q1[1]], 0.62, k + 0.02, 1.44, T, true); whtStick(F, [p0[0] - 0.3, p0[1]], [q0[0] + 0.3, q0[1]], 0.56, k + 0.03, 1.46, i % 2 ? K.two : T, true); });
    whtFine(s, () => whtEach(up, (f) => { if (f) whtTray(K, [0.5, w - 0.5, -1.02, -0.42], y1 + f * fh, 0x9fd0d0, { h: 0.9, th: 0.2, green: false }); })); whtHead(K, w * 0.5, -d * 0.65, y, c);
  } else if (kind === 3) whtFrames(K, y1, up, fh, c);
  else if (kind === 4) {
    const B: WhtR = [0, w, -K.d, -0.9], y = whtMass(K, B, y1, up, fh, c, glass), H = up * fh, N = 7, x = whtClamp(w * 0.5, 6, 15), rise = Math.min(4.2, H * 0.28); whtLid(F, [0, w, -0.9, 0], y1 + 0.012, K.deck); whtLive(K, B, y, 0, c, 0.5); const o = Math.min(0.42, F.high - 0.08);
    const O: WhtPt[] = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [0.12 + x * (1 - (1 - u) ** 2.1), y1 + 0.02 + (H + rise) * (1 - u ** 2.3)] as WhtPt; }).reverse(), base: WhtPt = [0.12, y1 + 0.02], at = (p: WhtPt, e: number): SbP3 => [p[0], e, p[1]];   // (the sail's edge falls from its peak at the building's own end to its foot)
    whtEach(N, (i) => { const p = O[i], q = O[i + 1]; sbTri(F, at(base, o), at(p, o), at(q, o), [0, 1, 0], T); sbTri(F, at(base, o - 0.45), at(p, o - 0.45), at(q, o - 0.45), [0, -1, 0], shade(T, 0.8)); sbSlope(F, at(p, o), at(q, o), at(q, o - 0.45), at(p, o - 0.45), [1, 0, 0.6], shade(T, 0.93)); }); sbWall(F, 0.12, o - 0.45, 0.12, o, -1, 0, base[1], O[N][1], shade(T, 0.92)); whtFine(s, () => { for (const u of [0.3, 0.55, 0.78]) whtEach(N, (i) => { const g = (p: WhtPt): WhtPt => [base[0] + (p[0] - base[0]) * u, base[1] + (p[1] - base[1]) * u], p = g(O[i]), q = g(O[i + 1]); sbSlope(F, [p[0], o + 0.015, p[1]], [q[0], o + 0.015, q[1]], [q[0], o + 0.015, q[1] + 0.14], [p[0], o + 0.015, p[1] + 0.14], [0, 1, 0], shade(T, 0.86)); }); });
    whtFine(s, () => { whtEach(up, (f) => { if (f) whtTray(K, [x * 0.9, w - 0.4, -0.95, -0.1 - 0.12 * f], y1 + f * fh, T, { h: 0.85, th: 0.24, green: f % 2 > 0 }); }); }); whtFlag(K, 1.4, -2.4, y, 4, K.two);
  } else if (kind === 5) {
    const r = whtClamp(Math.min(w * 0.27, d * 0.46), 2.7, 6), m = w * [0.5, 0.42][Mi(5, 2)], o = out - r - 0.35, n = Math.max(1, up - 1), B: WhtR = [0, w, -K.d, -1.6]; const y = whtMass(K, B, y1, n, fh, c, whtSea(K, { sill: 0.9, head: 0.5, m: 0.6 })); whtFlat(K, B, y, 0.7, c); whtLid(F, [0, w, -1.6, 0], y1 + 0.007, K.deck);
    const D = whtNgon(m, o, r, 10), v = whtPoly(K, D, y1 + 0.012, up, fh, c, (G, y0, k, h, _c, seed) => { whtEach(k, (f) => whtRooms(K, G, 0, G.L, 0, y0 + f * h, y0 + (f + 1) * h, seed + f * 5, 9)); }); whtSlab(K, D, y1 - 0.27, y1 + 0.013, T); whtEach(up, (f) => whtRings(F, m, o, f % 2 ? [[r + 0.05, y1 + f * fh + fh - 0.14], [r + 0.05, y1 + f * fh + fh + 0.12]] : [[r + 0.02, y1 + f * fh + fh - 0.3], [r + 0.34, y1 + f * fh + fh + 0.12]], () => T, 10)); whtSlab(K, whtNgon(m, o, r + 0.34, 10), v + 0.15, v + 0.4, T, { x: 0.02, top: K.deck });
    for (const k of [-1, 1]) { const t = m + k * (r + 0.7), P: WhtR = [t - 0.22, t + 0.22, -K.d + 0.3, Math.min(0.4, F.high - 0.1)]; if (P[0] < 0.1 || P[1] > w - 0.1) continue; whtBox(F, P, y1 + 0.013, y1 + (up + (k > 0 ? 0.9 : 0.35)) * fh, k > 0 ? T : lerpColor(T, K.wash, 0.6)); } whtDome(K, m, o - r * 0.2, r * 0.36, v + 0.4, 0.5, { lit: false, c: 0x7fc4c4, tall: 0.8 });
  } else if (kind === 6) {
    const g = 1.5, B: WhtR = [0, w, -K.d, -g], y = whtMass(K, B, y1, up, fh, c, glass), m = sbRound(w / 5.4, 1, 5); whtLid(F, [0, w, -g, 0], y1 + 0.012, K.deck); const x = w / m, one = Mi(5, 2) > 0;
    whtArches(K, F, 0, w, y1, y + 0.9, { n: m, pier: 0.8, over: 0.7, seg: 6, shape: one ? "round" : "point", rail: 0, c }); for (const k of [1, 2]) { const E = whtSide(K, [0, w, -g, 0], k); sbQ(E, 0, E.L, 0, y1, y, c); sbWall(E, 0, 0, 0.4, 0, 0, 1, y, y + 0.9, c); } sbWall(F, 0, -0.4, w, -0.4, 0, -1, y, y + 0.9, shade(c, 0.8)); whtLid(F, [0, w, -0.4, 0], y + 0.9, c); whtLid(F, [0, w, -g, -0.4], y + 0.02, K.deck); whtLid(F, [0, w, -g, -0.41], y + 0.008, shade(c, 0.62), -1); sbQ(F, 0, w, -0.41, y + 0.008, y + 0.22, shade(c, 0.7)); whtFine(s, () => { whtEach(up, (f) => { if (f) whtBox(F, [0.5, w - 0.5, -g + 0.01, -0.62], y1 + f * fh - 0.1, y1 + f * fh + 0.14, T, "ftu"); }); whtEach(m, (i) => { const [px, pz] = sbPt(F, x * (i + 0.5), -0.75); s.ico(px, y1 + 0.75, pz, 0.62, i % 2 ? WHT_BLOOM : WHT_LEAF); }); }); whtLive(K, [0, w, -K.d, -g], y + 0.001, 1, c, 0.5);
  } else {
    const n = Math.max(1, up - 2), y = whtMass(K, A, y1, n, fh, c, glass), rise = (up - n) * fh + 1, a = y + 0.7, z = y + 0.7 + rise, E: WhtR = [0, w, -K.d, 0], H = (t: number) => a + (z - a) * (1 - t / w), Q = (A2: WhtR, dy: number): SbP3[] => [[A2[0], A2[3], H(A2[0]) + dy], [A2[1], A2[3], H(A2[1]) + dy], [A2[1], A2[2], H(A2[1]) + dy], [A2[0], A2[2], H(A2[0]) + dy]]; whtFine(s, () => sbBar(F, 0.02, w - 0.02, y - 0.12, y + 0.14, 0.16, T));
    const m = sbRound(w / 4.5, 2, 6); whtEach(m, (i) => { const t = w * i / m, u = w * (i + 1) / m; whtQuad(F, [t, 0, y], [u, 0, y], [u, 0, H(u)], [t, 0, H(t)], [0, 1, 0], lerpColor(0x4f9fb4, 0x86c8c4, K.M(130 + i)), i % 3 === 1 ? WHT_LAMP : -1); sbSlope(F, [t, -K.d, y], [u, -K.d, y], [u, -K.d, H(u)], [t, -K.d, H(t)], [0, -1, 0], shade(c, 0.85)); whtFine(s, () => { if (i) whtStick(F, [t, y + 0.14], [t, H(t)], 0.16, 0.12, 0.1, T); }); }); for (const [t, k] of [[0, -1], [w, 1]]) { sbWall(F, t, -K.d, t, 0, k, 0, y, H(t), c); sbWall(F, t - k * 0.05, -K.d + 0.05, t - k * 0.05, -0.05, k, 0, H(t) - 0.12, H(t) + 0.03, c); }
    const R = whtFit(K, whtGrow(E, 0.6, 0.72)), up2 = Q(R, 0.36), dn = Q(R, 0); sbSlope(F, up2[0], up2[1], up2[2], up2[3], [0, 0, 1], T); sbSlope(F, dn[0], dn[1], dn[2], dn[3], [0, 0, -1], shade(T, 0.6)); whtEach(4, (i) => { const j = (i + 1) % 4; sbSlope(F, dn[i], dn[j], up2[j], up2[i], ([[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]] as SbP3[])[i], shade(T, [1, 0.9, 0.82, 0.94][i])); });
    whtEach(3, (i) => { const u = w * (0.2 + 0.26 * i), x = Math.min(2.4, w * 0.13), k = H(u) + 0.36; const P: WhtR = [u - x / 2, u + x / 2, -d * 0.62, -d * 0.36]; whtBox(F, P, H(P[1]) + 0.3, k + 0.75, T, "fblr"); whtQuad(F, [P[0], P[2], k + 0.75], [P[1], P[2], k + 0.75], [P[1], P[3], k + 0.75], [P[0], P[3], k + 0.75], [0, 0, 1], 0x7fc4c4, i % 2 ? WHT_LAMP : -1); });
  }
};
// Glass boxes in thick white frames, one or two storeys each, pushed out, in and along.
function whtFrames(K: WhtKit, y1: number, up: number, fh: number, c: number) {
  const { F, M, w, s } = K, out = Math.min(0.62, F.high - 0.08); let y = y1, f = 0, i = 0, on: WhtR = [0, w, 0, 0];
  while (f < up) {
    const n = Math.min(up - f, up > 3 && (i + K.Mi(6, 2)) % 2 ? 2 : 1), k = (i + K.Mi(7, 2)) % 2, cut = Math.min(3.4, w * 0.18) * (0.6 + 0.6 * M(30 + i)), P: WhtR = [i && k ? cut : 0.03 * i, w - (i && !k ? cut : 0.03 * i), -K.d + 0.04 * i, k ? out : -0.5], v = whtMass(K, P, y, n, fh, c, whtSea(K, { sill: 0.35, head: 0.4, m: 0.5 }), { l: y, r: y, seed: i * 11 }), G = whtSide(K, P, 0), x = 0.42;
    const high = Math.min(0.2, F.high - P[3]); for (const [a, z, ya, yb] of [[0.01, x, y, v], [G.L - x, G.L - 0.01, y, v], [x, G.L - x, y, y + x * 0.8], [x, G.L - x, v - x * 0.8, v]]) sbQ(G, a, z, high, ya, yb, i % 3 === 1 ? lerpColor(K.white, K.two, 0.85) : K.white); whtFine(s, () => { sbWall(G, 0.01, 0, 0.01, high, -1, 0, y, v, shade(K.white, 0.9)); sbWall(G, G.L - 0.01, 0, G.L - 0.01, high, 1, 0, y, v, shade(K.white, 0.9)); sbFlat(G, 0.01, G.L - 0.01, 0, high, v, K.white); });
    if (P[3] > 0.05) whtFine(s, () => whtWarm(F, [P[0], P[1], -0.52, P[3]], y - 0.004)); else whtLid(F, [0.05, w - 0.05, P[3], i ? -0.05 : 0], y + 0.012, K.deck); whtLid(F, P, v + 0.006, K.deck); if (i) { const a = k ? [0.1, cut - 0.1] : [w - cut + 0.1, w - 0.1]; if (a[1] - a[0] > 1) whtFine(s, () => { const [px, pz] = sbPt(F, (a[0] + a[1]) / 2, -1.6); s.ico(px, y + 0.7, pz, 0.6, WHT_LEAF); }); }
    y = v + 0.02; f += n; i++; on = P;
  }
  const P: WhtR = [w * 0.12, w * 0.88, -K.d + 0.4, -1]; whtLive(K, P, y, 2, c, 0.6); for (const [a, z] of [[P[0], on[0]], [on[1], P[1]]]) if (z - a > 0.02) whtLid(F, [a, z, P[2], P[3]], y, shade(c, 0.6), -1);   // (its underside, where the last frame stops short of it)
}

// ---- 1790 to 1976: halls ------------------------------------------------------------------------------------------
// The town's schools, library, hospital and concert hall. Its model picks a wall of bells over a vaulted hall; a dome on a cross of vaults; a court behind arches with a bell gate; a row of vaults; a tall bell tower in
// three steps beside a long hall; a round library with columns; a high vault between low aisles with buttresses; or two wings under gables round a clock.
export const whtHall: SbDraw = (b, _g, s, rnd) => {
  const K = whtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = Math.max(1, b.floors - 1), fh = 3.5 + 0.3 * M(2), A: WhtR = [0, w, -K.d, 0], T = K.white, e = Math.min(0.4, F.high - 0.36), tile = K.tiled ? K.roof : lerpColor(0xc8683f, K.roof, 0.3);
  const y1 = whtGround(K, { gh: 4.2, win: WHT_ROUND, arch: true, back: K.two }), sash = whtWalls(K, { win: WHT_ROUND, pitch: 3, back: K.two }), great = (n?: number): WhtSkin => whtGreat(K, { h: up, n, pitch: 3.2, ring: T, win: WHT_ROUND });
  if (kind === 0) {
    const x = whtClamp(w * 0.5, 6, 11), t = (w - x) * 0.5, H: WhtR = [t, w - t, -K.d, 0.08], y = whtMass(K, H, y1, up, fh, c, great(x > 8 ? 3 : 1), { l: y1 + 0.5, r: y1 + 0.5 }); whtBarrel(K, [t + 0.05, w - t - 0.05, -K.d + 0.04, -0.98], y, x * 0.36, { c });
    if (t > 1) [[0, t, -K.d + 0.045, -0.12], [w - t, w, -K.d + 0.09, -0.16]].forEach((q, i) => { const Q = q as unknown as WhtR, v = whtMass(K, Q, y1, 1, fh * 0.62 * up, c, whtWalls(K, { win: WHT_WIDE, pitch: 3.4 }), { seed: 9 + i }); whtFlat(K, Q, v, 0.6, c); if (t > 4) whtDome(K, (Q[0] + Q[1]) / 2, -d * 0.45, 1.3, v + 0.03, 0.9); });
    whtBox(F, [t + 0.01, w - t - 0.01, -0.72, 0.06], y - 0.01, y + 1.2, c, "fblrt"); whtFine(s, () => whtBox(F, [t - 0.08, w - t + 0.08, -0.8, 0.16], y + 1.2, y + 1.42, T, "fblrtu")); whtBellWall(K, w / 2, x * 0.86, 0.02, y + 1.21, x > 7.5 ? [3, 2, 1] : [2, 1], 2.4, c);
  } else if (kind === 1) {
    const y = whtMass(K, A, y1, up, fh, c, great()), x = whtClamp(Math.min(w * 0.36, d * 0.5), 3.4, 6.4), m = w / 2, o = -d * 0.5, h = x * 0.42; whtFlat(K, A, y, 0.6, c); const v = y + 0.9; whtBox(F, [m - x / 2, m + x / 2, -K.d + 0.3, 0.09], y, v, c, "fblr"); whtBarrel(K, [m - x / 2, m + x / 2, -K.d + 0.3, 0.09], v, h, { c, lit: true });
    const arm = Math.min(w - 0.5, x * 3.4); whtBox(F, [m - arm / 2, m + arm / 2, o - x * 0.4, o + x * 0.4], y, v - 0.05, c, "fblr"); whtBarrel(K, [m - arm / 2, m + arm / 2, o - x * 0.4, o + x * 0.4], v - 0.05, h * 0.8, { c, along: true }); whtDome(K, m, o, x * 0.5, v + h * 0.72, x * 0.34 + 0.4, { tall: 1.02 }); if (w > 13) for (const t of [1.7, w - 1.7]) whtDome(K, t, -1.7, 1.15, y + 0.03, 1.5, {});
  } else if (kind === 2) {
    const x = whtClamp(w * 0.24, 3, 8), B: WhtR = [x, w - x, -K.d + 0.09, -d * 0.48], m = w - 2 * x; [[0, x, -K.d, 0], [w - x, w, -K.d + 0.045, -0.04]].forEach((q, i) => { const Q = q as unknown as WhtR, y = whtMass(K, Q, y1, up, fh, c, great(sbRound(x / 3.4, 1, 2)), { l: i ? y1 : undefined, r: i ? undefined : y1, seed: i * 9 }); whtHip(K, Q, y, Math.min(2.6, x * 0.4), tile, { eave: 0.4 }); });
    const y = whtTiers(K, B, 1.6, y1, up, fh, c, { n: sbRound(m / 3.2, 1, 4), seed: 4 }); whtFlat(K, B, y, 0.7, c); whtLid(F, [x, w - x, -d * 0.48, 0], y1 + 0.012, K.deck); const P: WhtR = [x, w - x, -0.66, -0.06]; for (const q of [0, 3]) whtArches(K, whtSide(K, P, q), 0, m, y1 + 0.013, y1 + 2.7, { n: sbRound(m / 3, 1, 4), pier: 0.45, over: 0.3, rail: q ? 0 : 2, lean: true, flat: q > 0, c }); whtLid(F, P, y1 + 2.7, T); whtBellWall(K, w / 2, Math.min(3.2, m * 0.6), -0.07, y1 + 2.7, [1], 2.3, c); const [px, pz] = sbPt(F, w / 2, -d * 0.26); s.tubeSeg(px, y1 + 1.2, pz, 0.16, 2.4, 0x8a7058, 5); s.ico(px, y1 + 3, pz, Math.min(1.7, m * 0.2), WHT_LEAF, 0.85);
  } else if (kind === 3) {
    const m = sbRound(w / 5.4, 2, 5), x = w / m, y = whtMass(K, A, y1, up, fh, c, great(m)); whtEach(m, (i) => { const hi = (i + Mi(5, 2)) % 3 === 1; whtBarrel(K, [x * i + 0.04, x * (i + 1) - 0.04, -K.d + 0.05, hi ? 0.14 : -0.06], y, x * 0.42, { c: i % 2 ? lerpColor(c, K.wash, 0.25) : c, end: hi ? K.wash : c, lit: true }); }); whtFine(s, () => { for (let i = 1; i < m; i++) whtBox(F, [x * i - 0.16, x * i + 0.16, 0, 0.16], y1 + 0.01, y + 0.1, c, "flrt"); }); const a = whtClamp(x * (Mi(6, 2) ? 1 : m - 1), 1.6, w - 1.6); whtBellWall(K, a, 2.1, -1.2, y + 0.02, [1], x * 0.42 + 2, c);
  } else if (kind === 4) {
    const x = whtClamp(w * 0.24, 3.2, 4.8), a = whtCorner(K), P: WhtR = [a, a + x, -x + e, e], y = whtMass(K, A, y1, up, fh, c, whtGreat(K, { h: up, pitch: 3.2, in: x + 0.4, out: 0.3, cut: [x, 0], ring: T, back: K.two })); whtCornice(K, A, y, 0.4, 0.3, T); whtLong(K, A, y, Math.min(3.4, d * 0.24), { c: tile, eave: 0.5, side: 0.15 }); const W = whtWalls(K, { win: { ...WHT_ROUND, w: 1.1 }, pitch: 5, n: 1 }); let v = whtMass(K, P, y1, up + 1, fh, c, W, { l: y1, r: y1, seed: 40 }); whtFine(s, () => whtLid(F, P, y1 + 0.012, shade(T, 0.6), -1));
    const t = (P[0] + P[1]) / 2, o = (P[2] + P[3]) / 2; whtSlab(K, whtBox4(whtGrow(P, 0.26)), v, v + 0.26, T, { x: 0.03 }); let Q = whtGrow(P, -0.32); v = whtBelfry(K, Q, v + 0.26, 2.9, { c }); whtSlab(K, whtBox4(whtGrow(Q, 0.2)), v, v + 0.22, T, { x: 0.03 }); Q = whtGrow(P, -0.8); v = whtBelfry(K, Q, v + 0.22, 2.3, { c, bell: false }); whtDome(K, t, o, (Q[1] - Q[0]) * 0.52, v, 0.3, { tall: 1.15 });
  } else if (kind === 5) {
    const r = whtClamp(Math.min(w * 0.24, d * 0.36), 2.6, 4.8), m = w / 2, o = Math.min(0.2, F.high - 0.3) - r, B: WhtR = [0, w, -K.d, -r * 0.62], y = whtMass(K, B, y1, up, fh, c, sash); whtFlat(K, B, y, 0.7, c); whtLid(F, [0, w, -r * 0.62, 0], y1 + 0.007, K.deck); const D = whtNgon(m, o, r - 0.75, 9), h = up * fh + 1.3, v = whtPoly(K, D, y1 + 0.012, 1, h, K.wash, (G, ya, _n, H, col) => { sbQ(G, 0, G.L, 0, ya, ya + H, col); if (G.on < 0) whtArch(K, G, G.L * 0.2, G.L * 0.8, ya + 0.4, ya + H - 1.6, G.L * 0.3, { ring: T, k: 0.1, n: 2 }); });
    whtSlab(K, whtNgon(m, o, r, 10), y1 - 0.27, y1 + 0.013, T); whtEach(10, (i) => { const a = Math.PI * 2 * (i + 0.5) / 10; if (o + Math.sin(a) * (r - 0.3) < 0.27 - r * 0.62) return; const [px, pz] = sbPt(F, m + Math.cos(a) * (r - 0.3), o + Math.sin(a) * (r - 0.3)); s.tubeSeg(px, y1 + h / 2, pz, 0.21, h, T, 5); }); whtSlab(K, whtNgon(m, o, r + 0.1, 10), v, v + 0.55, T, { lit: true, x: 0.02 }); whtDome(K, m, o, r * 0.8, v + 0.55, r * 0.3, { tall: 0.8 });
  } else if (kind === 6) {
    const x = whtClamp(w * 0.42, 4.6, 9), t = (w - x) / 2, top = up * fh + 1.6, H: WhtR = [t, w - t, -K.d, 0.08], y = whtMass(K, H, y1, 1, top, c, (G, ya, _n, h, col, seed) => { sbQ(G, 0, G.L, 0, ya, ya + h, col); if (G.which === 0) whtArch(K, G, G.L * 0.24, G.L * 0.76, ya + 0.4, ya + h - 0.5, G.L * 0.26, { ring: K.two, k: 0.2, keep: true, n: 4, o: 0.02 }); else whtWalls(K, { win: WHT_ROUND, pitch: 3 })(G, ya + h - 2.6, 1, 2.6, col, seed); }, { l: y1 + fh * 0.7 * up, r: y1 + fh * 0.7 * up }); whtBarrel(K, H, y, x * 0.48, { c, n: 8 });
    whtFine(s, () => { const v = y + x * 0.48; whtBellWall(K, w / 2, 1.5, -0.4, v - 0.12, [1], 1.7, c); }); if (t > 1.2) [[0, t, -K.d + 0.045, -0.5], [w - t, w, -K.d + 0.09, -0.54]].forEach((q, i) => { const Q = q as unknown as WhtR, lo = fh * 0.7 * up, v = whtMass(K, Q, y1, 1, lo, c, sash, { seed: 5 + i }); whtLid(F, [Q[0], Q[1], Q[3], 0], y1 + 0.012, K.deck); const inn = i ? Q[0] : Q[1], far = i ? Q[1] : Q[0], z = Math.min(1.8, t * 0.4); sbSlope(F, [far, Q[3], v], [far, Q[2], v], [inn, Q[2], v + z], [inn, Q[3], v + z], [i ? 1 : -1, 0, 2], tile); for (const [o, k] of [[Q[3], 1], [Q[2], -1]]) sbTri(F, [far, o, v], [inn, o, v], [inn, o, v + z], [0, k, 0], c);
      const m = sbRound(d / 4, 2, 3); whtEach(m, (j) => { const o = Q[3] - 0.5 - (d - 1.4) * j / (m - 1 || 1) * 0.86, k = i ? 1 : -1, a = inn, g = Math.min(1.7, t * 0.6); for (const [u, h] of [[o + 0.22, 1], [o - 0.22, -1]]) sbTri(F, [a, u, v + 0.05], [a + k * g, u, v + 0.05], [a, u, y - 0.3], [0, h, 0], shade(c, h > 0 ? 1 : 0.85)); sbSlope(F, [a, o + 0.22, y - 0.3], [a, o - 0.22, y - 0.3], [a + k * g, o - 0.22, v + 0.05], [a + k * g, o + 0.22, v + 0.05], [k, 0, 1], T); }); });
  } else {
    const x = whtClamp(w * 0.3, 3.8, 9), B: WhtR = [x, w - x, -K.d + 0.09, -1.5], m = w - 2 * x; [[0, x, -K.d, 0], [w - x, w, -K.d + 0.045, -0.04]].forEach((q, i) => { const Q = q as unknown as WhtR, y = whtMass(K, Q, y1, up, fh, i && Mi(5, 2) ? K.wash : c, whtWalls(K, { win: WHT_ROUND, pitch: 2.8, back: K.two, corner: T }), { l: i ? y1 : undefined, r: i ? undefined : y1, seed: i * 9 }), g = Math.min(2.6, x * 0.36); whtLid(F, Q, y + 0.004, K.deck); const S: WhtPt[] = [[Q[0], y], [Q[0], y + g * 0.45], [Q[0] + x * 0.18, y + g * 0.5], [Q[0] + x * 0.26, y + g * 0.92], [Q[0] + x * 0.5, y + g * 1.25], [Q[1] - x * 0.26, y + g * 0.92], [Q[1] - x * 0.18, y + g * 0.5], [Q[1], y + g * 0.45], [Q[1], y]]; whtPlate(F, S, Q[3], 0.4, i && Mi(5, 2) ? K.wash : c); whtBarrel(K, [Q[0] + 0.15, Q[1] - 0.15, Q[2] + 0.04, Q[3] - 0.42], y, g * 0.9, { c: tile, end: c }); whtFine(s, () => whtDisc(F, (Q[0] + Q[1]) / 2, Q[3] + 0.03, y + g * 0.5, g * 0.2, K.two)); });
    const y = whtTiers(K, B, Math.min(1.7, d * 0.14), y1, up, fh, c, { n: sbRound(m / 2.8, 1, 5), seed: 5, rail: 2 }); whtLid(F, [x, w - x, -1.5, 0], y1 + 0.012, K.deck); whtFlat(K, B, y, 0.8, c); const q = whtClamp(m * 0.4, 2, 3), P: WhtR = [w / 2 - q / 2, w / 2 + q / 2, -3.6 - q, -3.6], v = y + 3.4; whtBox(F, P, y, v, c, "fblr"); whtClock(whtSide(K, P, 0), q / 2, v - 0.5 - q * 0.36, q * 0.32, K.two); whtFine(s, () => whtBox(F, whtGrow(P, 0.14), v, v + 0.24, T, "fblrtu")); whtDome(K, w / 2, -3.6 - q / 2, q * 0.44, v + 0.02, 0.9, { lit: false });
  }
};

// The towers' entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open arcade.
const whtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), { e: [ENTRY.recess, look, 0, 1.9], w: walk },
];
export const WHITETOWER_TYPES: Record<string, BuildingType> = {
  harbourstoa: { draw: whtStoa, years: [1842, 1926], width: [12, 42], depth: [12, 17], floors: [2, 4], mats: ["stucco", "stone"], shop: "may", mid: true, entries: whtDoors(5, 5, 1) },
  domehotel: { draw: whtDomes, years: [1886, 1950], width: [12, 42], depth: [12, 17], floors: [3, 6], mats: ["stucco"], shop: "may", mid: true, entries: whtDoors(5, 4, 1) },
  whitestair: { draw: whtCubes, years: [1950, 2023], width: [12, 42], depth: [12, 17], floors: [3, 7], mats: ["stucco"], shop: "may", mid: true, entries: whtDoors(4, 3, 0) },
  brisehotel: { draw: whtBrise, years: [1952, 1986], width: [12, 42], depth: [12, 17], floors: [3, 7], mats: ["concrete", "stucco"], shop: "may", mid: true, entries: whtDoors(4, 5, 0) },
  glasscliff: { draw: whtCliff, years: [1988, 2023], width: [12, 42], depth: [12, 17], floors: [3, 7], mats: ["glass", "stucco"], shop: "may", mid: true, entries: whtDoors(4, 3, 0) },
  belfryhall: { draw: whtHall, years: [1790, 1976], width: [12, 40], depth: [12, 17], floors: [2, 3], mats: ["stucco", "stone"], shop: "may", mid: true, entries: whtDoors(5, 2, 3) },
};
