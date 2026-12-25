// Building types: Twin Peaks Bay's customs houses, wedge-shaped offices, tiled hotels, terraced flats, mosaic towers, lookout towers and harbour halls.
// The town's big buildings stand on the level quarter by the water, and every one is shaped to see the bay or to be seen from the hills over it: clock turrets, drums and prows, glass-roofed hotels, stepped
// terraces with planting, walls of tile mosaic, and a lit lookout on top. A building's model picks its massing and its roof.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. cbtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. cbtMass draws storeys over a rectangle and cbtPoly over any outline, with a skin (cbtWalls, cbtGreat, cbtBands, cbtTiles, cbtScreen) on each side that shows.
// 3. cbtPrism draws any roof with a ridge from its outline (cbtOutline), and cbtHip, cbtMansard, cbtCap and cbtRings the others. cbtSlab draws a deck or a canopy of any outline.
// 4. cbtGlow and cbtLantern draw the lookouts, cbtGallery the galleries, cbtTray a planted terrace and cbtMosaic a picture in tile.
//
// What stays past Batch.fineFrom's distance is the masses, their windows, the coloured panels and the roofs.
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
import { SB_G, SB_OVER, sbArch, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const CBT_SHINE = -6, CBT_LAMP = -5;
const CBT_LEAF = 0x5f8a4c, CBT_AMBER = 0xffb860, CBT_IRON = 0x2b2c2e, CBT_GOLD = 0xd0a040, CBT_PANE = 0x3d5468;

// ---- windows ------------------------------------------------------------------------------------------------------
// A window is a column of a tile, `w` m wide, one to a storey, which is all that shows from afar. Close by, a sash with small white panes (`crop`) covers it, from `foot` to `top` of the storey.
// (The sashes are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
interface CbtWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
const CBT_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 37, 17, 91, 102];
const CBT_SIX: CbtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 37, x1: 91, w: 1.26, crop: CBT_PANES, foot: 0.255, top: 0.875 };
const CBT_STONE: CbtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 35, x1: 92, w: 1.4, crop: CBT_PANES, foot: 0.18, top: 0.91 };
const CBT_WIDE: CbtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.7, foot: 0.2, top: 0.92 };
const CBT_ROUND: CbtWin = { tile: sbVar(FACADE.VICT_GRAND, 2), x0: 32, x1: 96, w: 1.6, foot: 0.12, top: 0.9 };
const CBT_STEEL_TILE = sbVar(FACADE.VICT_SHOPWIN, 3), CBT_STEEL: SbCrop = [CBT_STEEL_TILE, 10, 26, 118, 62], CBT_LONE: SbCrop = [CBT_STEEL_TILE, 10, 26, 46, 62];
const CBT_PLATE: CbtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.5, crop: [CBT_STEEL[0], 10, 26, 82, 62], foot: 0.2, top: 0.92 };   // (for ground floors since the forties)

// ---- the frame ----------------------------------------------------------------------------------------------------
type CbtR = readonly [t0: number, t1: number, back: number, front: number];
type CbtPt = readonly [number, number];
type CbtMat = "board" | "stone" | "plain";   // (`board`: ribbed iron)
interface CbtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  mat: CbtMat; wall: number; white: number; dark: number; roof: number; granite: number; two: number; three: number; deck: number; pop: number[];   // (`white`: the paint of the edges. `dark`: window frames and iron. `two` and `three`: ships' paint to go with the wall. `deck`: a flat roof. `pop`: all the paints in turn)
}
const cbtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const cbtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const cbtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const cbtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function cbtStart(b: Building, s: Batch, rnd: Rand): CbtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const mat: CbtMat = b.mat === "stone" ? "stone" : b.mat === "metal" ? "board" : "plain", pale = cbtGrey(b.trim) > 165, white = pale ? b.trim : lerpColor(0xf6f1e6, b.wall, 0.08);
  const near = (p: number, q: number) => Math.abs((p >> 16 & 255) - (q >> 16 & 255)) + Math.abs((p >> 8 & 255) - (q >> 8 & 255)) + Math.abs((p & 255) - (q & 255)) < 110;   // (whether two paints look alike)
  const dark = pale ? lerpColor(shade(b.accent, Math.min(1, 62 / Math.max(1, cbtGrey(b.accent)))), 0x2b2f33, 0.5) : lerpColor(shade(b.trim, Math.min(1, 70 / Math.max(1, cbtGrey(b.trim)))), 0x2b2f33, 0.3), two = near(b.accent, b.wall) ? (near(b.trim, b.wall) ? shade(b.wall, 0.55) : b.trim) : b.accent;
  const three = !near(b.trim, two) && !near(b.trim, b.wall) ? b.trim : near(b.roof, b.wall) ? shade(two, 0.6) : lerpColor(b.roof, two, 0.25);
  return {
    b, s, M, Mi, R, G, F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.08 : -0.02)), mat, wall: b.wall, white, dark, roof: b.roof, granite: mat === "stone" ? shade(b.wall, 0.86) : lerpColor(0xa09e98, b.wall, 0.15), two, three,
    deck: lerpColor(b.roof, 0xa89c8a, 0.6), pop: [two, b.wall, three, white],
  };
}
const cbtRect = (K: CbtKit, A: CbtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function cbtSide(K: CbtKit, A: CbtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const cbtFull = (K: CbtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const cbtParty = (K: CbtKit, A: CbtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const cbtCorner = (K: CbtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.045 : 0.1);
const cbtGrow = (A: CbtR, e: number, o = e): CbtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
const cbtScale = (A: CbtR, f: number): CbtR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const cbtOff = (K: CbtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const cbtFit = (K: CbtKit, A: CbtR, x = 0): CbtR => [Math.max(A[0], -K.e[0] + cbtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - cbtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

// ---- pieces -------------------------------------------------------------------------------------------------------
const cbtLid = (F: SbFace, A: CbtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function cbtFrus(F: SbFace, A: CbtR, y0: number, B: CbtR, y1: number, c: number, sides = "fblr") {
  const P = (R: CbtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as cbtFrus's sides with "t" its top and "u" its underside.
function cbtBox(F: SbFace, A: CbtR, y0: number, y1: number, c: number, parts = "fblrt") {
  cbtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) cbtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) cbtLid(F, A, y0, shade(c, 0.55), -1);
}
// sbTri and sbSlope, with a tag, so that they shine after dark.
function cbtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const cbtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { cbtTri(F, p, q, r, h, c, tag); cbtTri(F, p, r, v, h, c, tag); };
const cbtWarm = (F: SbFace, A: CbtR, y: number) => cbtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], CBT_AMBER, CBT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower.
function cbtCornice(K: CbtKit, A: CbtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0) {
  for (const q of [0, 1, 2]) {
    if (q && K.fl[q - 1] === "party") continue;
    const F = cbtSide(K, A, q), o = Math.min(out, F.high); if (o < 0.05) continue;
    sbBar(F, 0, F.L, y - h * 0.45, y, o, c, 0, "ftu"); cbtFine(K.s, () => sbBar(F, 0, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fu"));
    if (brackets && cbtFull(K, F)) cbtFine(K.s, () => { const a = q ? 0 : from, l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); cbtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h * 1.25, y - h * 0.45 - 0.004, o * 0.8, c, 0, "fe"); }); });
  }
}
// A round or square column with a base and a capital. 10 triangles from afar, or 6.
function cbtColumn(F: SbFace, t: number, o: number, y0: number, y1: number, r: number, c: number, round = true) {
  const [x, z] = sbPt(F, t, o), cap = r * 1.32;
  if (round) F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, 5); else cbtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "flr");
  cbtFine(F.s, () => { if (r >= 0.2) cbtBox(F, [t - cap, t + cap, o - cap, o + cap], y0, y0 + 0.22, c, "flrt"); cbtBox(F, [t - cap, t + cap, o - cap, o + cap], y1 - 0.24, y1 - 0.004, c, "flr"); });
}
// A gilded weathervane.
const cbtVane = (K: CbtKit, t: number, o: number, y: number, h = 1.7) => cbtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o); K.s.tubeSeg(x, y + h / 2, z, 0.05, h, CBT_GOLD, 3);
  for (const k of [1, -1]) { cbtTri(F, [t - 0.55, o, y + h * 0.62], [t - 0.55, o, y + h * 0.9], [t + 0.6, o, y + h * 0.76], [0, k, 0], CBT_GOLD); cbtTri(F, [t + 0.35, o, y + h * 0.6], [t + 0.35, o, y + h * 0.92], [t + 0.75, o, y + h * 0.76], [0, k, 0], CBT_GOLD); }
});
// A flag on a pole.
const cbtFlag = (K: CbtKit, t: number, o: number, y: number, h: number, c: number) => cbtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o), v = y + h - 0.1; K.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xe0dccc, 3);
  for (const k of [1, -1]) sbSlope(F, [t + 0.07, o, v], [t + 1.6, o + 0.12, v - 0.1], [t + 1.6, o + 0.12, v - 1], [t + 0.07, o, v - 0.92], [0, k, 0], c);
});
// A disc on a wall, and a clock, whose face shines after dark.
function cbtDisc(F: SbFace, t: number, o: number, y: number, r: number, c: number, tag = -1, n = 8) {
  const P = (i: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o, y + Math.sin(a) * r]; };
  for (let i = 1; i + 1 < n; i++) cbtTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c, tag);
}
function cbtClock(F: SbFace, t: number, y: number, r: number, rim: number, o = 0) {
  cbtFine(F.s, () => cbtDisc(F, t, o + 0.035, y, r * 1.2, rim)); cbtDisc(F, t, o + 0.055, y, r, 0xf6ecd0, CBT_SHINE);
  cbtFine(F.s, () => { for (const [a, l, z] of [[0.9, 0.5, 0.072], [-1.2, 0.76, 0.088]]) { const x = Math.sin(a), v = Math.cos(a), g = r * 0.07; sbSlope(F, [t - v * g, o + z, y + x * g], [t + v * g, o + z, y - x * g], [t + x * l * r + v * g, o + z, y + v * l * r - x * g], [t + x * l * r - v * g, o + z, y + v * l * r + x * g], [0, 1, 0], 0x2a2622); } });
}
// A tall window under a round head that rises by `rise` from ys: glass, bars, a white ring and a sill. 8 triangles from afar.
interface CbtArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
function cbtArch(K: CbtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: CbtArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : CBT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, CBT_PANE, tag);
  cbtEach(S, (i) => cbtTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], CBT_PANE, tag));
  const edge = () => cbtEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else cbtFine(F.s, edge);
  cbtFine(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 5); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}

// ---- roofs --------------------------------------------------------------------------------------------------------
// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, CBT_EAVE tall.
const CBT_EAVE = 0.26;
const CBT_SHAPES: Record<string, CbtPt[]> = {
  gable: [[0, 0], [1, 1]],
  gambrel: [[0, 0], [0.34, 0.66], [1, 1]],
  round: [[0, 0], [0.1, 0.44], [0.32, 0.74], [0.62, 0.93], [1, 1]],
  arc: [[0, 0], [0.12, 0.44], [0.44, 0.84], [1, 1]],
};
function cbtOutline(shape: string, x0: number, x1: number, y: number, rise: number, at = 0.5): CbtPt[] {
  const m = x0 + (x1 - x0) * at, S = CBT_SHAPES[shape], v = y + CBT_EAVE, up = (e: number) => S.map(([u, h]): CbtPt => [e + (m - e) * u, v + h * rise]);
  return [[x0, y], ...up(x0), ...up(x1).reverse().slice(1), [x1, y]];
}
interface CbtPrism { c?: number; end?: number | [number, number]; trim?: number; along?: boolean; rake?: number; ends?: [boolean, boolean]; glass?: boolean }
// A solid roof over an outline, from e0 to e1. `along`: its ridge runs along the front, the outline is in o from the front back, and e0 and e1 are places t. Else its ridge runs back, the outline is in t and
// its front end, at e1, is a gable with white boards along its rakes. `glass`: an upright stretch in it is a row of windows. `ends`: which ends have rakes.
function cbtPrism(K: CbtKit, P: CbtPt[], e0: number, e1: number, q: CbtPrism = {}) {
  const F = K.F, al = !!q.along, c = q.c ?? K.roof, trim = q.trim ?? K.white, n = P.length, m = (P[0][0] + P[n - 1][0]) / 2, y = P[0][1], at = (p: CbtPt, e: number): SbP3 => (al ? [e, p[0], p[1]] : [p[0], e, p[1]]);
  const end = typeof q.end === "object" ? q.end : [q.end ?? K.wall, q.end ?? K.wall], base = Math.min(P[0][0], P[n - 1][0]), wide = Math.abs(P[n - 1][0] - P[0][0]), top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p = P[i], r = P[i + 1], dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) < 0.01) continue;
    const nx = -dy * Math.sign(P[n - 1][0] - P[0][0]), ny = Math.abs(dx), h: SbP3 = al ? [0, nx, ny] : [nx, 0, ny];   // (the first side climbs and the second falls)
    const eave = i === 0 || i === n - 2, tone = al ? (nx > 0 ? 1.04 : 0.86) : (nx > 0) === (F.da > 0) ? 0.92 : 1.05;
    if (q.glass && al && !eave && Math.abs(dx) < 0.01) { const o = p[0], [a, z] = [Math.min(p[1], r[1]), Math.max(p[1], r[1])]; sbWall(F, e0, o, e1, o, 0, nx, a, z, nx > 0 ? 0xffffff : 0xb8b8b8, CBT_STEEL[0], K.cell + 3, sbRound((e1 - e0) / 2.6, 1), 1 - 62 / 128, 36 / 128); continue; }
    sbSlope(F, at(p, e0), at(p, e1), at(r, e1), at(r, e0), h, eave ? shade(trim, nx > 0 || !al ? 1 : 0.86) : shade(c, tone));
  }
  // (An inner outline, for the rakes' lower edges.)
  const k = q.rake ?? 0.32, inner = P.map(([x, v]): CbtPt => [m + (x - m) * (1 - 2 * k / wide), Math.max(y, y + (v - y) * (1 - k * 1.15 / (top - y)))]);
  for (const [i, e, s] of [[0, e0, -1], [1, e1, 1]] as const) {
    const h: SbP3 = al ? [s, 0, 0] : [0, s, 0], foot: SbP3 = al ? [e, m, y] : [m, e, y], col = shade(end[i], s < 0 && !al ? 0.84 : 0.97), party = al && K.fl[i] === "party" && (i ? e1 > K.w - 0.3 : e0 < 0.3);
    for (let j = 0; j + 1 < n; j++) if (Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) > 0.01) sbTri(F, foot, at(P[j], e), at(P[j + 1], e), h, col);
    if (party || (!al && s < 0) || q.ends?.[i] === false || k <= 0) continue;
    const rakes = () => { for (let j = 0; j + 1 < n; j++) sbSlope(F, at(P[j], e + s * 0.03), at(P[j + 1], e + s * 0.03), at(inner[j + 1], e + s * 0.03), at(inner[j], e + s * 0.03), h, trim); }; if (al) cbtFine(F.s, rakes); else rakes();
  }
  cbtFine(F.s, () => cbtLid(F, al ? [e0, e1, base, base + wide] : [base, base + wide, e0, e1], y, shade(trim, 0.6), -1));
}
// The usual two: a roof whose ridge runs along the front over a plan, and a gable that faces the street with its roof running back. They return the ridge's height.
interface CbtRoof extends CbtPrism { shape?: string; at?: number; eave?: number; side?: number }
function cbtLong(K: CbtKit, A: CbtR, y: number, rise: number, q: CbtRoof = {}): number {
  const E = cbtFit(K, cbtGrow(A, q.side ?? 0.28, q.eave ?? 0.42)); cbtPrism(K, cbtOutline(q.shape ?? "gable", E[3], E[2], y, rise, q.at), E[0], E[1], { ...q, along: true }); return y + CBT_EAVE + rise;
}
function cbtCross(K: CbtKit, A: CbtR, y: number, rise: number, q: CbtRoof = {}): number {
  const E = cbtFit(K, [A[0] - (q.side ?? 0.3), A[1] + (q.side ?? 0.3), A[2], A[3] + (q.eave ?? 0.3)]); cbtPrism(K, cbtOutline(q.shape ?? "gable", E[0], E[1], y, rise, q.at), E[2], E[3], q); return y + CBT_EAVE + rise;
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright. It returns the deck's or the ridge's plan.
function cbtHip(K: CbtKit, A: CbtR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number } = {}): CbtR {
  const F = K.F, E = cbtFit(K, cbtGrow(A, q.eave ?? 0.45), 0.03), v = y + CBT_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => cbtParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: CbtR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  cbtFrus(F, E, y, E, v, trim); cbtFine(F.s, () => cbtLid(F, E, y, shade(trim, 0.6), -1));
  cbtFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) cbtFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) cbtLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// A mansard over a plan: a steep skirt of slate with a paler band across it, and a curb round a flat top. `kind`: 0 straight, 1 flared at its foot, 2 rounded. It returns the plan of its top, whose lid is at y + h + 0.3.
function cbtMansard(K: CbtKit, A: CbtR, y: number, h: number, run: number, kind: number, c = K.roof, trim = K.white): CbtR {
  const F = K.F, E = cbtFit(K, cbtGrow(A, 0.34), 0.045), g = [0, 1].map((k) => cbtParty(K, A, k)), sides = `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`, L = [[[0.33, 0.34], [0.66, 0.67], [1, 1]], [[0.5, 0.26], [0.78, 0.62], [1, 1]], [[0.14, 0.38], [0.42, 0.74], [1, 1]]][kind], full = run + 0.34;
  const at = (u: number): CbtR => [E[0] + (g[0] ? 0 : full * u), E[1] - (g[1] ? 0 : full * u), E[2] + full * u, E[3] - full * u]; let P = E, v = y + 0.2;
  cbtFrus(F, E, y, E, v, trim); cbtFine(F.s, () => cbtLid(F, E, y, shade(trim, 0.6), -1));
  L.forEach(([u, k], i) => { const Q = at(u), z = y + 0.2 + (h - 0.2) * k; cbtFrus(F, P, v, Q, z, i === 1 ? lerpColor(c, 0xb8b0a8, 0.3) : c, sides); cbtEach(2, (e) => { if (g[e]) cbtFrus(F, P, v, Q, z, K.wall, e ? "r" : "l"); }); P = Q; v = z; });
  const T = cbtFit(K, cbtGrow(P, 0.1)); cbtFrus(F, T, v, T, v + 0.3, trim); cbtLid(F, T, v + 0.3, shade(c, 0.82)); return P;
}
// A cap on a tower: "pyramid", "flare" (a spire with a flared foot), "bell" (a square dome that turns out at its foot), "needle", or "cut" (a steep roof cut off flat inside an iron rail). It returns its top.
function cbtCap(K: CbtKit, A: CbtR, y: number, h: number, kind: string, c = K.roof, eave = 0.36): number {
  const F = K.F, E = cbtFit(K, cbtGrow(A, eave), 0.04), v = y + 0.24; cbtFrus(F, E, y, E, v, K.white); cbtFine(F.s, () => cbtLid(F, E, y, shade(K.white, 0.6), -1));
  const L: Record<string, CbtPt[]> = { pyramid: [[1, 0], [0, 1]], flare: [[1, 0], [0.58, 0.2], [0, 1]], needle: [[1, 0], [0.46, 0.12], [0, 1]], bell: [[1, 0], [0.8, 0.16], [0.7, 0.5], [0.36, 0.86], [0, 1]], cut: [[1, 0], [0.72, 0.4], [0.56, 1]] }, P = L[kind];
  for (let i = 0; i + 1 < P.length; i++) cbtFrus(F, cbtScale(E, P[i][0]), v + h * P[i][1], cbtScale(E, P[i + 1][0]), v + h * P[i + 1][1], shade(c, i % 2 ? 0.94 : 1.04));
  const m = (E[0] + E[1]) / 2, o = (E[2] + E[3]) / 2;
  if (kind === "cut") { const B = cbtScale(E, 0.56); cbtLid(F, B, v + h, shade(c, 0.75)); cbtCrest(K, B, v + h); } else cbtVane(K, m, o, v + h - 0.2, 1.4 + h * 0.06);
  return v + h;
}
// An iron cresting along the front of a flat top, and a white railing round one.
const cbtCrest = (K: CbtKit, A: CbtR, y: number) => cbtFine(K.s, () => { const n = sbRound((A[1] - A[0]) / 0.7, 2, 12), p = (A[1] - A[0]) / n; for (const u of [0.18, 0.44]) sbQ(K.F, A[0], A[1], A[3] - 0.03, y + u, y + u + 0.07, CBT_IRON); cbtEach(n, (i) => sbTri(K.F, [A[0] + p * i, A[3] - 0.02, y], [A[0] + p * (i + 1), A[3] - 0.02, y], [A[0] + p * (i + 0.5), A[3] - 0.02, y + 0.8], [0, 1, 0], CBT_IRON)); });
function cbtRailing(K: CbtKit, A: CbtR, y: number, h = 0.95) {
  const F = K.F, c = K.white, x = 0.13;
  for (const t of [A[0], A[1] - 2 * x]) for (const o of [A[2], A[3] - 2 * x]) cbtBox(F, [t, t + 2 * x, o, o + 2 * x], y, y + h + 0.18, c, o > A[2] ? "flr" : "lrb");
  const B = cbtGrow(A, -x); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) cbtFrus(F, B, y + k, B, y + k + u, c, "flr");
  cbtFine(F.s, () => { const n = sbRound((A[1] - A[0]) / 0.55, 2, 18), p = (B[1] - B[0]) / n; cbtFrus(F, B, y + h - 0.14, B, y + h, c, "b"); const u = y + h - 0.14, v = y + h; sbWall(F, B[0], B[3] - 0.03, B[1], B[3] - 0.03, 0, -1, u, v, shade(c, 0.85)); for (const [t, k] of [[B[0] + 0.02, 1], [B[1] - 0.02, -1]]) sbWall(F, t, B[2], t, B[3], k, 0, u, v, shade(c, 0.85)); for (let i = 1; i < n; i++) sbQ(F, B[0] + p * i - 0.05, B[0] + p * i + 0.05, B[3] - 0.012, y + 0.2, y + h - 0.1, c); });
}
// A dormer on a slope, its front at o, `back` deep: "gable", "round" or "shed", whose roof falls to the front. 14 to 18 triangles from afar.
interface CbtDormer { kind?: string; roof?: number; wall?: number; crop?: SbCrop; panes?: number; cell?: number; F?: SbFace }
function cbtDormer(K: CbtKit, t: number, x: number, o: number, y: number, h: number, back: number, q: CbtDormer = {}) {
  const F = q.F ?? K.F, s = F.s, kind = q.kind ?? "gable", roof = q.roof ?? K.roof, wall = q.wall ?? K.white, a = t - x / 2, z = t + x / 2, e = 0.2, y1 = y + h, up = kind === "shed" ? 0.6 : kind === "round" ? x * 0.34 : x * 0.5;
  sbQ(F, a, z, o, y, y1, wall);
  for (const [u, k] of [[a, -1], [z, 1]] as const) cbtFine(s, () => sbSlope(F, [u, o, y], [u, o - back, y], [u, o - back, y1 + (kind === "shed" ? up - 0.12 : 0)], [u, o, y1], [k, 0, 0], shade(wall, 0.88)));
  if (kind === "shed") {
    const p: SbP3 = [a - e, o + 0.34, y1 - 0.04], r: SbP3 = [z + e, o + 0.34, y1 - 0.04]; sbSlope(F, p, r, [z + e, o - back, y1 + up], [a - e, o - back, y1 + up], [0, 0, 1], roof);
    cbtFine(s, () => { sbQ(F, a - e, z + e, o + 0.34, y1 - 0.22, y1 - 0.04, K.white); sbFlat(F, a - e, z + e, o, o + 0.34, y1 - 0.22, shade(K.white, 0.6), -1); for (const [u, k] of [[a - e, -1], [z + e, 1]] as const) sbSlope(F, [u, o + 0.34, y1 - 0.22], [u, o + 0.34, y1 - 0.04], [u, o - back, y1 + up], [u, o - back, y1 + up - 0.18], [k, 0, 0], K.white); });
  } else {
    const P: CbtPt[] = kind === "round" ? [0, 1, 2, 3].map((i) => { const f = Math.PI * i / 3; return [t - Math.cos(f) * (x / 2 + e), y1 + Math.sin(f) * up]; }) : [[a - e, y1 - 0.14], [t, y1 + up], [z + e, y1 - 0.14]];
    for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1], dt = r[0] - p[0], dy = r[1] - p[1]; sbSlope(F, [p[0], o + 0.2, p[1]], [r[0], o + 0.2, r[1]], [r[0], o - back, r[1]], [p[0], o - back, p[1]], [-dy, 0, dt], shade(roof, dy < 0 ? 0.92 : 1.06)); }
    sbTri(F, [a, o + 0.004, y1 - 0.1], [z, o + 0.004, y1 - 0.1], [t, o + 0.004, y1 + up * 0.93], [0, 1, 0], wall);
    cbtFine(s, () => { for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1]; sbSlope(F, [p[0], o + 0.2, p[1]], [r[0], o + 0.2, r[1]], [r[0], o + 0.2, r[1] - 0.2], [p[0], o + 0.2, p[1] - 0.2], [0, 1, 0], K.white); } });
  }
  const n = q.panes ?? 1, p = x / n; cbtEach(n, (i) => sbPic(F, a + p * (i + 0.13), a + p * (i + 0.87), o + 0.024, y + h * 0.1, y1 - 0.08, q.crop ?? CBT_PANES, 0xffffff, K.cell + (q.cell ?? 0) + i));
}

// ---- what stands on a roof ----------------------------------------------------------------------------------------
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function cbtRings(F: SbFace, t: number, o: number, P: CbtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? CBT_LAMP : -1;
    if (r < 0.02) cbtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) cbtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else cbtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// An open top to a square tower: four white posts, a bell, and lamplight under its ceiling. It returns the posts' top.
function cbtBelfry(K: CbtKit, A: CbtR, y: number, h: number, q: { bell?: boolean; c?: number; arch?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.white, x = Math.min(0.5, (A[1] - A[0]) * 0.17), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.2;
  for (const a of [A[0], A[1] - x]) for (const e of [A[2], A[3] - x]) { const P: CbtR = [a, a + x, e, e + x]; cbtBox(F, P, y, y + h, c, a < t ? "fr" : "fl"); cbtFine(F.s, () => cbtBox(F, P, y, y + h, c, a < t ? "bl" : "br")); }
  cbtFine(F.s, () => {
    const B = cbtGrow(A, 0.05); cbtBox(F, B, y + h * 0.92, y + h - 0.004, shade(c, 1.05), "fblr"); cbtBox(F, B, y + 0.02, y + 0.16, c); cbtWarm(F, cbtGrow(A, -0.02), y + h - 0.02);
    if (q.arch !== false) { const w = cbtSide(K, A, 0), g = Math.min((w.L - 2 * x) / 2, h * 0.4); sbArch(w, x, w.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, -0.04, c, 4); }
    sbQ(F, A[0] + x, A[1] - x, A[3] - 0.1, y + 0.16, y + 0.75, shade(c, 0.95)); sbWall(F, A[0] + x, A[3] - 0.13, A[1] - x, A[3] - 0.13, 0, -1, y + 0.16, y + 0.75, shade(c, 0.85));
    if (q.bell !== false) cbtRings(F, t, o, [[r, y + h * 0.34], [r * 0.8, y + h * 0.42], [r * 0.6, y + h * 0.7], [0, y + h * 0.8]], () => 0xb08c3e, 6), cbtBox(F, [t - 0.06, t + 0.06, o - 0.06, o + 0.06], y + h * 0.77, y + h - 0.02, K.dark, "fblr");
  });
  return y + h;
}
// An eight-sided lantern of white posts and lit panes under a dome ("dome"), a bell-shaped roof ("bell") or a spire ("spire"). It returns its top.
function cbtLantern(K: CbtKit, t: number, o: number, r: number, y: number, h: number, roof: string, c = K.roof, n = 8): number {
  const F = K.F, v = y + h, top = roof === "spire" ? r * 4.4 : roof === "bell" ? r * 1.7 : r * 1.15;
  cbtFine(F.s, () => cbtRings(F, t, o, [[r, y], [r, y + h * 0.24], [r * 0.9, y + h * 0.25]], () => K.white, n)); cbtRings(F, t, o, [[r * 0.93, y], [r * 0.93, v - 0.02]], () => CBT_PANE, n, () => true);
  cbtFine(F.s, () => {
    cbtEach(n, (i) => { const a = Math.PI * 2 * (i + 0.5) / n; if (Math.sin(a) < -0.7) return; const [x, z] = sbPt(F, t + Math.cos(a) * r * 0.97, o + Math.sin(a) * r * 0.97); K.s.tubeSeg(x, y + h * 0.62, z, r * 0.12, h * 0.76, K.white, 3); });
    cbtRings(F, t, o, [[r * 0.9, v - 0.1], [r * 1.2, v - 0.06], [r * 1.2, v + 0.1]], () => K.white, n);
  });
  const P: CbtPt[] = roof === "spire" ? [[1.2, 0], [0.62, 0.12], [0, 1]] : roof === "bell" ? [[1.2, 0], [0.76, 0.2], [0.56, 0.58], [0, 1]] : [[1.2, 0], [0.92, 0.42], [0.5, 0.85], [0, 1]];
  cbtRings(F, t, o, P.map(([u, k]): CbtPt => [u * r, v + 0.1 + top * k]), () => c, n); cbtVane(K, t, o, v + top - 0.1, 1.2 + r * 0.4); return v + top;
}
// A long monitor on a roof, with panes along its front and back, under a low roof of its own. It returns its top.
function cbtMonitor(K: CbtKit, A: CbtR, y: number, h: number, rise: number, c = K.roof): number {
  const F = K.F, W = cbtSide(K, A, 0), n = sbRound(W.L / 2.6, 1); cbtBox(F, A, y, y + h, K.wall, "flrb"); sbQ(W, 0.2, W.L - 0.2, 0.03, y + 0.3, y + h - 0.12, 0xffffff, CBT_STEEL[0], K.cell + 5, n, 1 - 62 / 128, 36 / 128);
  cbtFine(F.s, () => { for (let i = 0; i <= n; i++) { const t = 0.2 + (W.L - 0.4) * i / n; sbQ(W, t - 0.1, t + 0.1, 0.05, y + 0.12, y + h, K.white); } }); return cbtLong(K, A, y + h, rise, { c, end: K.wall, side: 0.24, eave: 0.3 });
}
// A flat top with a parapet, `ph` tall, on every side.
function cbtFlat(K: CbtKit, A: CbtR, y: number, ph: number, c: number, cap = K.white) {
  cbtLid(K.F, A, y + 0.02, K.deck);
  for (const q of [0, 1, 2, 3]) {
    const E = cbtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; sbQ(E, e, E.L - e, side ? -e : 0, y, y + ph, q ? shade(c, 0.94) : c);
    cbtFine(K.s, () => { sbWall(E, 0.24, -0.24, E.L - 0.24, -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

// ---- storeys ------------------------------------------------------------------------------------------------------
type CbtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
// A wall of one material, in one quad: ribbed iron is a crop of a tile, whose lines run on however wide it is.
function cbtCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: CbtMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "board") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, l / 3.4, 0.06, 0.6); else if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c); else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. `l`, `r`: the height over which a side inside the lot shows over what stands against it. It returns its top.
// The back of the strip between a side's skin, from t to q at the lot's or a mass's back o, and the body behind it.
const cbtHeel = (F: SbFace, t: number, q: number, o: number, y0: number, y1: number, c: number) => cbtFine(F.s, () => sbWall(F, t, o + 0.01, q, o + 0.01, 0, -1, y0, y1, shade(c, 0.95)));
function cbtMass(K: CbtKit, A: CbtR, y0: number, n: number, fh: number, c: number, skin: CbtSkin, q: { l?: number; r?: number; seed?: number } = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined);
  sbBody(K.b, K.s, cbtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, CBT_SIX.tile, n);
  for (const k of skins) {
    const F = cbtSide(K, A, k), hid = k ? cbtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    if (k) cbtHeel(K.F, k > 1 ? A[1] - 0.06 : A[0], k > 1 ? A[1] : A[0] + 0.06, A[2], y0, y, c); if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
  }
  for (const k of [1, 2]) if (!skins.includes(k)) sbWall(K.F, A[k - 1], A[3] - 0.06, A[k - 1], A[3], k > 1 ? 1 : -1, 0, y0, y, c);   // (the front skin's ends at a neighbour)
  seamRing(K.F, A[0], A[1], A[2], A[3], y); return y;
}
// A wall with a column of windows to a bay. `n`: how many columns the front has, between `in` and `out` from its ends, or either side of a middle `gap`. `back`: the colour of what stands behind each sash
// close by: shutters, or (`lintel`) a stone lintel and sill. `at`: the front's columns, one by one. `cut`: how much of each side, from the front back, a tower stands over. `corner`: boards or quoins down its ends. `belt`: a band between storeys. `pier`: piers of that width between bays.
interface CbtWall { win: CbtWin; pitch: number; at?: number[]; mat?: CbtMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
// (`cut`: that of the side.)
const cbtCut = (K: CbtKit, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
const cbtCols = (L: number, W: CbtWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
const cbtSash = (K: CbtKit, F: SbFace, t: number, x: number, y: number, h: number, win: CbtWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
const cbtWalls = (K: CbtKit, W: CbtWall): CbtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, full = cbtFull(K, F), front = F.which === 0, mat = W.mat ?? K.mat, w = W.win; cbtCover(F, 0, L, y0, top, c, mat);
  const cut = cbtCut(K, F, W.cut), cols = full ? cbtCols(L, W, front, cut) : cbtCols(L, { win: w, pitch: 5 }, false, cut), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), at = W.pair && full && p > 2 * w.w + 0.9 ? cols.flatMap((t) => [t - W.pair! / 2, t + W.pair! / 2]) : cols, x = Math.min(w.w, p * 0.8);
  at.forEach((t, i) => sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, w.tile, K.cell + i + seed + w.x0 / 128, (w.x1 - w.x0) / 128, 0, n));
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) if (full || t < 1) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, top, W.corner);
  if (!full) return;
  cbtFine(F.s, () => { if (w.crop || W.back !== undefined) at.forEach((t, i) => cbtEach(n, (f) => cbtSash(K, F, t, x, y0 + f * fh, fh, w, { ...W, back: p < x + 1 && !W.lintel ? undefined : W.back }, K.cell + i * 3 + f + seed))); });
  if (W.belt !== undefined) cbtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.078, y0 + f * fh - 0.14, y0 + f * fh + 0.12, W.belt!); });
  if (W.pier) { const u = W.pier / 2, col = W.pc ?? shade(c, 1.06), a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0); for (let i = 0; i <= cols.length; i++) { const t = cbtClamp(i ? i < cols.length ? (cols[i - 1] + cols[i]) / 2 : z : a, a + u + 0.02, z - u - 0.02); sbQ(F, t - u, t + u, 0.14, y0, top, col); cbtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, t + k * u, 0, t + k * u, 0.14, k, 0, y0, top, shade(col, 0.84)); }); } }
};
// Tall round-headed windows through the first `h` storeys, one to a bay, and a row of small windows in each storey over them. `lit`: the share of them lit after dark.
interface CbtHall extends CbtArchO { h: number; n?: number; pitch?: number; in?: number; out?: number; cut?: number[]; gap?: number; most?: number; mat?: CbtMat; corner?: number; pier?: number; pc?: number; flat?: number; back?: number; share?: number; win?: CbtWin }
const cbtGreat = (K: CbtKit, W: CbtHall): CbtSkin => (F, y0, n, fh, c, seed) => {
  if (!cbtFull(K, F)) { cbtWalls(K, { win: W.win ?? CBT_ROUND, pitch: 4, mat: W.mat, corner: W.corner, cut: W.cut })(F, y0, n, fh, c, seed); return; }
  const L = F.L, front = F.which === 0, h = Math.min(W.h, n), a0 = front ? W.in ?? 0.4 : 0.4 + cbtCut(K, F, W.cut), gap = front ? W.gap ?? 0 : 0, room = L - a0 - (front ? W.out ?? a0 : 0.4) - gap, m = front && W.n ? W.n : sbRound(room / Math.max(W.pitch ?? 3.4, room / 6), 1), p = room / m, x = Math.min(p * 0.6, W.most ?? 2.3, h * fh * 0.5);
  cbtCover(F, 0, L, y0, y0 + n * fh, c, W.mat ?? K.mat); const ye = y0 + h * fh - 0.7, r = W.flat ?? (W.point ? x * 0.8 : x / 2);
  cbtEach(m, (i) => {
    const t = a0 + p * (i + 0.5) + (gap && i >= m / 2 ? gap : 0); if (W.back !== undefined) cbtFine(F.s, () => sbQ(F, t - x / 2 - 0.62, t + x / 2 + 0.62, 0.02, y0 + 0.7, ye - r, W.back!));
    cbtArch(K, F, t - x / 2, t + x / 2, y0 + 0.6, ye - r, r, { ...W, lit: K.M(60 + i + seed) < (W.share ?? 0.7) });
    for (let f = h; f < n; f++) { const w = W.win ?? CBT_SIX, u = Math.min(w.w, p * 0.6); sbQ(F, t - u / 2, t + u / 2, 0.026, y0 + f * fh, y0 + (f + 1) * fh, c, w.tile, K.cell + i + f + w.x0 / 128, (w.x1 - w.x0) / 128, 0, 1); cbtFine(F.s, () => cbtSash(K, F, t, u, y0 + f * fh, fh, w, {}, K.cell + i + f)); }
    if (W.pier && i < m - 1 && !(gap && i === m / 2 - 1)) { const q = t + p / 2, u = W.pier / 2, col = W.pc ?? K.white; sbQ(F, q - u, q + u, 0.13, y0, y0 + n * fh, col); cbtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, q + k * u, 0, q + k * u, 0.13, k, 0, y0, y0 + n * fh, shade(col, 0.84)); }); }
  });
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, y0 + n * fh, W.corner);
};
// Bands of steel-framed glass, a storey each, between `m` of wall at either end, with posts every `pier` m.
const cbtBands = (K: CbtKit, q: { mat?: CbtMat; m?: number; pier?: number; pc?: number; sill?: number } = {}): CbtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = cbtFull(K, F), m = full ? q.m ?? 0.5 : L * 0.28, k = sbRound((L - 2 * m) / 2.7, 1); cbtCover(F, 0, L, y0, y0 + n * fh, c, q.mat ?? "board");
  cbtEach(n, (f) => sbQ(F, m, L - m, 0.026, y0 + f * fh + (q.sill ?? 0.8), y0 + (f + 1) * fh - 0.45, 0xffffff, CBT_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128));
  if (q.pier && full) { const i1 = sbRound((L - 2 * m) / q.pier, 1); for (let i = 0; i <= i1; i++) { const t = m + (L - 2 * m) * i / i1; sbQ(F, t - 0.14, t + 0.14, 0.09, y0, y0 + n * fh, q.pc ?? K.dark); } }
};

// ---- porches and bays ---------------------------------------------------------------------------------------------
// Porches in front of a wall at `back`, `n` storeys up from y0 to columns at `front`: decks, railings, and lamplight on their ceilings. `board`: boarded rails in place of balusters. It returns the columns' places.
interface CbtGallery { posts: number; c?: number; r?: number; round?: boolean; board?: boolean; arch?: boolean; decks?: boolean }
function cbtGallery(K: CbtKit, t0: number, t1: number, back: number, front: number, y0: number, n: number, fh: number, q: CbtGallery): number[] {
  const F = K.F, s = K.s, c = q.c ?? K.white, r = q.r ?? 0.2, y1 = y0 + n * fh, a = t0 + r * 1.4 + 0.04, z = t1 - r * 1.4 - 0.04, o = front - r * 1.4 - 0.05, k = Math.max(1, q.posts - 1), ts = Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k);
  const posts = () => { for (const t of ts) cbtColumn(F, t, o, y0 + 0.01, y1 - 0.36, r, c, q.round); }; if (r < 0.2) cbtFine(s, posts); else posts();
  cbtBox(F, [t0 + 0.03, t1 - 0.03, back - 0.05, front - 0.03], y1 - 0.4, y1 - 0.006, c, "flr"); cbtFine(s, () => cbtWarm(F, [t0 + 0.04, t1 - 0.04, back + 0.01, front - 0.05], y1 - 0.38));
  if (q.decks !== false) for (let f = 1; f < n; f++) { const y = y0 + f * fh; cbtBox(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y - 0.24, y + 0.03, c, "flr"); cbtLid(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y + 0.03, lerpColor(K.roof, 0xa89880, 0.55)); cbtFine(s, () => cbtWarm(F, [t0 + 0.06, t1 - 0.06, back + 0.01, front - 0.1], y - 0.25)); }
  cbtEach(q.decks === false ? 1 : n, (f) => {
    const y = y0 + f * fh + 0.03, e = o + r * 0.3; if (q.board) { sbQ(F, t0 + 0.06, t1 - 0.06, e, y, y + 0.95, shade(c, 0.95)); cbtFine(s, () => { sbWall(F, t0 + 0.06, e - 0.05, t1 - 0.06, e - 0.05, 0, -1, y, y + 0.95, shade(c, 0.8)); sbFlat(F, t0 + 0.06, t1 - 0.06, e - 0.05, e + 0.05, y + 0.95, c); }); return; }
    sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.84, y + 0.96, c);
    cbtFine(s, () => { sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.12, y + 0.2, c); const m = sbRound((t1 - t0) / 0.95, 3, 11); for (let i = 1; i < m; i++) { const t = t0 + (t1 - t0) * i / m; sbQ(F, t - 0.04, t + 0.04, e - 0.012, y + 0.18, y + 0.86, c); } });
  });
  if (q.arch) cbtFine(s, () => { for (let i = 0; i + 1 < ts.length; i++) { const p = ts[i] + r, u = ts[i + 1] - r, g = Math.min(0.8, (u - p) / 2); cbtEach(q.decks === false ? 1 : n, (f) => sbArch(F, p, u, y0 + (f + 1) * fh - 0.36 - g, g, y0 + (f + 1) * fh - 0.22, o + 0.02, c, 3)); } });
  return ts;
}
// ---- timber and glass -----------------------------------------------------------------------------------------------
// A stick of timber, x wide, from p to q on a face, its front at o and its sides back to `back`. 2 triangles from afar.
function cbtStick(F: SbFace, p: CbtPt, q: CbtPt, x: number, o: number, c: number, back = 0) {
  const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy) || 1, nt = -dy / l * x / 2, ny = dt / l * x / 2, at = (v: CbtPt, k: number, e: number): SbP3 => [v[0] + nt * k, e, v[1] + ny * k];
  sbSlope(F, at(p, 1, o), at(q, 1, o), at(q, -1, o), at(p, -1, o), [0, 1, 0], c); cbtFine(F.s, () => { for (const k of [1, -1]) sbSlope(F, at(p, k, o), at(q, k, o), at(q, k, back), at(p, k, back), [nt * k, 0, ny * k], shade(c, ny * k > 0 ? 1.1 : 0.7)); });
}
// A shelter of boards, `th` thick, round a plan and `out` past it, with lamplight under it. 4 triangles from afar.
const cbtSpread = (L: number, pitch: number, e = 0.4) => { const n = sbRound((L - 2 * e) / pitch, 1, 9); return Array.from({ length: n + 1 }, (_, i) => e + (L - 2 * e) * i / n); };
// A room of lamplit glass under a slab. 10 triangles from afar.
function cbtGlow(K: CbtKit, A: CbtR, y: number, h: number, c = K.dark, slab = 0.3): number {
  const F = K.F; for (const q of [0, 1, 2, 3]) { const S = cbtSide(K, A, q); sbQ(S, 0, S.L, 0, y, y + h, CBT_AMBER, CBT_LAMP); cbtFine(F.s, () => { if (q === 3) return; for (const t of cbtSpread(S.L, 1.5, 0.09)) sbQ(S, t - 0.05, t + 0.05, 0.03, y, y + h, c); }); }
  if (slab) { const E = cbtFit(K, cbtGrow(A, slab), 0.02); cbtBox(F, E, y + h, y + h + 0.22, c, "fblrt"); cbtFine(F.s, () => cbtWarm(F, E, y + h - 0.003)); } return y + h + 0.22;
}
// Buildings side by side on one front, each with its own height: a side shows over a lower neighbour. `top` draws what stands on each.
interface CbtSeg { t0: number; t1: number; n: number; o?: number; c?: number }
function cbtRow(K: CbtKit, y0: number, S: CbtSeg[], fh: number, skin: (i: number) => CbtSkin, top: (P: CbtR, y: number, i: number) => void) {
  S.forEach((g, i) => {
    const P: CbtR = [g.t0, g.t1, -K.d + 0.045 * i, (g.o ?? 0) - 0.045 * (i % 2)], side = (e?: CbtSeg) => (e && e.n < g.n ? y0 + e.n * fh : undefined); top(P, cbtMass(K, P, y0, g.n, fh, g.c ?? K.wall, skin(i), { l: side(S[i - 1]), r: side(S[i + 1]), seed: i * 9 }), i);
    if ((g.o ?? 0) < -0.2) cbtLid(K.F, [g.t0, g.t1, P[3], 0], y0 + 0.012, K.granite);
  });
}
// ---- any outline --------------------------------------------------------------------------------------------------
// Points round a middle: an arc from angle a0 to a1 (0 along t, a quarter turn out of the front) in `n` stretches, and a whole drum.
const cbtArc = (t: number, o: number, r: number, a0: number, a1: number, n: number): CbtPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; });
const cbtNgon = (t: number, o: number, r: number, n = 8, turn = 0.5): CbtPt[] => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 * (i + turn) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; });
const cbtMid = (P: CbtPt[]): CbtPt => [P.reduce((v, p) => v + p[0], 0) / P.length, P.reduce((v, p) => v + p[1], 0) / P.length];
// An outline grown by `e` m round its middle, and one kept inside what the lot allows high up.
const cbtSwell = (P: CbtPt[], e: number): CbtPt[] => { const m = cbtMid(P); return P.map((p) => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1; return [p[0] + (p[0] - m[0]) / l * e, p[1] + (p[1] - m[1]) / l * e]; }); };
const cbtKeep = (K: CbtKit, P: CbtPt[], x = 0): CbtPt[] => P.map((p) => [cbtClamp(p[0], -K.e[0] + 0.02 + x, K.w + K.e[1] - 0.02 - x), cbtClamp(p[1], -K.d - 0.02 + x, K.F.high - 0.03 - x)]);
const cbtTurn = (P: CbtPt[]) => Math.sign(P.reduce((v, p, i) => { const q = P[(i + 1) % P.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0));
// A level face over any outline, cut into triangles ear by ear.
function cbtDeck(F: SbFace, P: CbtPt[], y: number, c: number, up = 1, tag = -1) {
  const L = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; }), turn = cbtTurn(L), side = (a: CbtPt, b: CbtPt, p: CbtPt) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * turn;
  const put = (a: CbtPt, b: CbtPt, e: CbtPt) => cbtTri(F, [a[0], a[1], y], [b[0], b[1], y], [e[0], e[1], y], [0, 0, up], c, tag);
  while (L.length > 3) {
    const n = L.length; let i = L.findIndex((b, k) => { const a = L[(k + n - 1) % n], e = L[(k + 1) % n]; return side(a, b, e) > 1e-4 && !L.some((p) => p !== a && p !== b && p !== e && side(a, b, p) >= -1e-6 && side(b, e, p) >= -1e-6 && side(e, a, p) >= -1e-6); });
    if (i < 0) i = 0; put(L[(i + n - 1) % n], L[i], L[(i + 1) % n]); L.splice(i, 1);
  }
  put(L[0], L[1], L[2]);
}
// The side of an outline from p to q as a face, looking out. `which` is 4 for one against a neighbour, 3 for one that looks to the back or over a gap, and else 0.
function cbtEdge(K: CbtKit, p: CbtPt, q: CbtPt, turn: number): SbFace {
  const F = K.F, l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], nt = u[1] * turn, no = -u[0] * turn, k = nt < 0 ? 0 : 1, end = Math.abs(nt) > 0.9, edge = k ? Math.min(p[0], q[0]) > K.w - 0.3 : Math.max(p[0], q[0]) < 0.3;
  const which = end && edge && K.fl[k] === "party" ? 4 : no < -0.6 || (end && edge && K.fl[k] === "gap") ? 3 : 0, room = Math.min(no > 0.05 ? F.high - Math.max(p[1], q[1]) : 1, nt < -0.05 ? Math.min(p[0], q[0]) + K.e[0] : 1, nt > 0.05 ? K.w - Math.max(p[0], q[0]) + K.e[1] : 1, no < -0.05 ? Math.min(p[1], q[1]) + K.d + 0.02 : 1);
  return { ...F, a: F.a + F.da * p[0], n: F.n - p[1], da: F.da * u[0], dn: -u[1], oa: F.da * nt, on: -no, L: l, which, low: room, high: room, c0: false, c1: false };
}
// `n` storeys over any outline, hollow, with a skin on each side. `lid`: its roof's colour. It returns its top.
function cbtPoly(K: CbtKit, P: CbtPt[], y0: number, n: number, fh: number, c: number, skin: CbtSkin, q: { seed?: number; lid?: number; mat?: CbtMat } = {}): number {
  const y = y0 + n * fh, turn = cbtTurn(P);
  P.forEach((p, i) => { const r = P[(i + 1) % P.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = cbtEdge(K, p, r, turn); if (F.which === 4) cbtCover(F, 0, F.L, y0, y, c, q.mat ?? K.mat); else skin(F, y0, n, fh, c, (q.seed ?? 0) + i * 3); });
  cbtSwell(P, -0.05).forEach((p, i, Q) => { const r = Q[(i + 1) % Q.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 1) return; const F = cbtEdge(K, p, r, turn); sbSeam(F, 0, 0, F.L, 0, 0, 1, y, 0.03); });   // (the seam under the roof, as seamRing)
  cbtDeck(K.F, P, y + 0.012, q.lid ?? K.deck); return y;
}
// A parapet round an outline.
function cbtRim(K: CbtKit, P: CbtPt[], y: number, h: number, c: number, cap = K.white) {
  const I = cbtSwell(P, -0.3), turn = cbtTurn(P);
  P.forEach((p, i) => { const j = (i + 1) % P.length, r = P[j]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = cbtEdge(K, p, r, turn); sbQ(F, 0, F.L, 0, y, y + h, c); cbtFine(K.s, () => { sbSlope(K.F, [p[0], p[1], y + h], [r[0], r[1], y + h], [I[j][0], I[j][1], y + h], [I[i][0], I[i][1], y + h], [0, 0, 1], cap); const G = cbtEdge(K, I[i], I[j], -turn); if (G.L > 0.1) sbQ(G, 0, G.L, 0, y, y + h, shade(c, 0.74)); }); });
}
// A slab of any outline from y0 to y1, with a top, and an underside that is lamplit (`lit`) or dark.
function cbtSlab(K: CbtKit, P: CbtPt[], y0: number, y1: number, c: number, q: { top?: number; lit?: boolean; x?: number } = {}): CbtPt[] {
  const Q = cbtKeep(K, P, q.x), turn = cbtTurn(Q); Q.forEach((p, i) => { const r = Q[(i + 1) % Q.length]; if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.05) return; const F = cbtEdge(K, p, r, turn); sbQ(F, 0, F.L, 0, y0, y1, shade(c, 1 - 0.08 * Math.abs(F.oa))); });
  cbtDeck(K.F, Q, y1, q.top ?? shade(c, 1.06)); cbtFine(K.s, () => cbtDeck(K.F, Q, y0, q.lit ? CBT_AMBER : shade(c, 0.5), -1, q.lit ? CBT_SHINE : -1)); return Q;
}
// A front with one rounded corner at t = 0, `r` round, over a plan.
const cbtRounded = (A: CbtR, r: number, n = 5): CbtPt[] => [[A[0], A[2]], ...cbtArc(A[0] + r, A[3] - r, r, Math.PI, Math.PI / 2, n), [A[1], A[3]], [A[1], A[2]]];
const cbtBox4 = (A: CbtR): CbtPt[] => [[A[0], A[2]], [A[0], A[3]], [A[1], A[3]], [A[1], A[2]]];
// Where a tower at most `most` wide stands on the lot (at the design's own end, or `mid`: in the middle), and what is left beside it. A strip under 3.4 m goes to the tower.
function cbtPlace(K: CbtKit, most: number, mid = false): { a: number; z: number; rest: [number, number][] } {
  const over = K.w - most; if (over < 3.4) return { a: 0, z: K.w, rest: [] };
  if (mid && over > 7) return { a: over / 2, z: K.w - over / 2, rest: [[0, over / 2], [K.w - over / 2, K.w]] };
  return { a: 0, z: most, rest: [[most, K.w]] };
}

// ---- tile, ribs and concrete --------------------------------------------------------------------------------------
// A wall of glazed tile in two colours round columns of windows. `pat`: 0 a band between storeys with diamonds in it, 1 a chequer of panels, 2 stripes up the piers, 3 diamonds between the windows, 4 a zigzag band.
interface CbtTile { win: CbtWin; pitch: number; pat: number; two: number; three?: number; at?: number[]; in?: number; out?: number; n?: number; cut?: number[]; gap?: number; corner?: number; mat?: CbtMat }
const cbtTiles = (K: CbtKit, W: CbtTile): CbtSkin => (F, y0, n, fh, c, seed) => {
  cbtWalls(K, { win: W.win, pitch: W.pitch, at: W.at, in: W.in, out: W.out, n: W.n, cut: W.cut, gap: W.gap, corner: W.corner, mat: W.mat })(F, y0, n, fh, c, seed); if (!cbtFull(K, F)) return;
  const L = F.L, front = F.which === 0, cut = cbtCut(K, F, W.cut), cols = cbtCols(L, W, front, cut), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), x = Math.min(W.win.w, p * 0.8), edge = [0.02, ...cols.slice(1).map((t, i) => (t + cols[i]) / 2), L - 0.02], three = W.three ?? K.white, top = y0 + n * fh;
  const dia = (t: number, y: number, a: number, b: number, col: number, o = 0.045) => { sbTri(F, [t - a, o, y], [t + a, o, y], [t, o, y + b], [0, 1, 0], col); sbTri(F, [t - a, o, y], [t + a, o, y], [t, o, y - b], [0, 1, 0], col); };
  if (W.pat === 0 || W.pat === 4) cbtEach(n, (f) => {
    const y = y0 + f * fh; sbQ(F, 0.02, L - 0.02, 0.034, y + 0.06, y + fh * 0.17, W.two);
    cbtFine(F.s, () => { const m = sbRound(L / 1.1, 2, 14), g = (L - 0.04) / m; cbtEach(m, (i) => { const t = 0.02 + g * (i + 0.5); if (W.pat) sbTri(F, [t - g / 2, 0.047, y + 0.06], [t + g / 2, 0.047, y + 0.06], [t, 0.047, y + fh * 0.17], [0, 1, 0], three); else dia(t, y + 0.06 + (fh * 0.17 - 0.06) / 2, g * 0.34, fh * 0.055, three, 0.047); }); });
  });
  else if (W.pat === 1) cols.forEach((t, i) => cbtEach(n, (f) => { if ((i + f) % 2) return; const y = y0 + f * fh; for (const [a, z] of [[edge[i], t - x / 2 - 0.05], [t + x / 2 + 0.05, edge[i + 1]]]) if (z - a > 0.1) sbQ(F, a, z, 0.034, y + 0.03, y + fh - 0.03, W.two); }));
  else if (W.pat === 2) edge.forEach((t, i) => { const u = Math.min(0.42, (p - x) / 2 - 0.04); if (u < 0.08) return; const a = i ? t - u : 0.02, z = i < cols.length ? t + u : L - 0.02; if (!i || i === cols.length) sbQ(F, i ? t - u * 0.8 : 0.02, i ? L - 0.02 : t + u * 0.8, 0.034, y0, top, W.two); else { sbQ(F, a, z, 0.034, y0, top, W.two); cbtFine(F.s, () => sbQ(F, t - u * 0.35, t + u * 0.35, 0.046, y0, top, three)); } });
  else edge.slice(1, -1).forEach((t) => { const u = (p - x) / 2 - 0.06; if (u > 0.1) cbtEach(n, (f) => dia(t, y0 + (f + 0.5) * fh, Math.min(u, 0.8), fh * 0.44, f % 2 ? three : W.two)); });
};
// Bands of glass behind shelves and fins of concrete, which keep the sun off: a crate of `pitch` m by a storey, standing `out` before the wall.
const cbtScreen = (K: CbtKit, q: { pitch?: number; out?: number; c?: number; back?: number; every?: number } = {}): CbtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, out = Math.min(q.out ?? 0.55, F.high - 0.04), k = q.c ?? K.white, top = y0 + n * fh; if (!cbtFull(K, F) || out < 0.1) { cbtBands(K, { mat: "plain", m: 0.6 })(F, y0, n, fh, c, seed); return; }
  cbtBands(K, { mat: "plain", m: 0.12, sill: 0.5 })(F, y0, n, fh, q.back ?? shade(c, 0.6), seed); const m = sbRound(L / (q.pitch ?? 2.4), 1, 12), e = q.every ?? 1;
  for (let f = 0; f <= n; f += e) { const y = Math.min(top - 0.16, y0 + f * fh); sbQ(F, 0, L, out, y, y + 0.32, k); cbtFine(F.s, () => { sbFlat(F, 0, L, 0, out, y + 0.32, k); sbFlat(F, 0, L, 0, out, y, shade(k, 0.55), -1); for (const [t, h] of [[0, -1], [L, 1]]) sbWall(F, t, 0, t, out, h, 0, y, y + 0.32, shade(k, 0.85)); }); }
  for (let i = 0; i <= m; i++) { const t = 0.09 + (L - 0.18) * i / m; const o = out - 0.03; sbQ(F, t - 0.07, t + 0.07, o, y0 + 0.01, top - 0.01, shade(k, 0.94)); cbtFine(F.s, () => { for (const h of [-1, 1]) sbWall(F, t + h * 0.07, 0, t + h * 0.07, o, h, 0, y0 + 0.01, top - 0.01, shade(k, 0.72)); }); }
};
// A picture in tile over part of a wall, in big shapes that read across the bay. `kind`: 0 a sun over waves, 1 rays, 2 a shoal of diamonds, 3 quarter rounds, 4 a patchwork, 5 a sail. `C`: its colours, the ground first.
function cbtMosaic(F: SbFace, t0: number, t1: number, y0: number, y1: number, kind: number, C: number[], M: (k: number) => number, o = 0.03) {
  const w = t1 - t0, h = y1 - y0, col = (i: number) => C[1 + i % (C.length - 1)], T = (u: number) => t0 + w * u, Y = (v: number) => y0 + h * v, lay = (i: number) => o + 0.016 * i; if (w < 0.6 || h < 0.6) return; sbQ(F, t0, t1, o, y0, y1, C[0]);
  if (kind === 0) {
    const r = Math.min(w * 0.36, h * 0.2), v = Y(0.74); cbtDisc(F, T(0.5), lay(1), v, r, col(0), -1, 10); cbtFine(F.s, () => cbtDisc(F, T(0.5), lay(2), v, r * 0.6, shade(col(0), 1.2), -1, 8));
    [0.5, 0.36, 0.22].forEach((e, j) => { const m = Math.max(2, Math.round(w / 2.4)) * 2, dip = Math.min(0.9, h * 0.05); cbtEach(m, (i) => { const u = i / m, x = (i + 1) / m, a = Y(e) + ((i + j) % 2 ? dip : 0), b = Y(e) + ((i + j) % 2 ? 0 : dip); sbSlope(F, [T(u), lay(2 + j), y0], [T(x), lay(2 + j), y0], [T(x), lay(2 + j), b], [T(u), lay(2 + j), a], [0, 1, 0], col(j + 1)); }); });
  } else if (kind === 1) {
    const x = M(41) < 0.5 ? 0 : 1, H: SbP3 = [T(x), lay(1), y0], E: SbP3[] = []; for (const u of [0.25, 0.5, 0.78, 1]) E.push([T(x ? 0 : 1), lay(1), Y(u)]); E.push([T(0.5), lay(1), y1], [T(x), lay(1), y1]); E.unshift([T(x ? 0 : 1), lay(1), y0]); for (let i = 0; i + 1 < E.length; i++) sbTri(F, H, E[i], E[i + 1], [0, 1, 0], col(i));
    cbtDisc(F, T(x ? 0.68 : 0.32), lay(2), Y(0.72), Math.min(w * 0.2, h * 0.1), C[0], -1, 8);
  } else if (kind === 2) {
    const m = Math.max(1, Math.round(w / 2.6)), g = w / m, k = Math.max(2, Math.min(8, Math.round(h / (g * 1.4)))), v = h / k;
    cbtEach(k, (j) => cbtEach(m, (i) => { const t = t0 + g * (i + 0.5), y = y0 + v * (j + 0.5), e = lay(1); sbTri(F, [t - g / 2, e, y], [t + g / 2, e, y], [t, e, y + v / 2], [0, 1, 0], col(i + j)); sbTri(F, [t - g / 2, e, y], [t + g / 2, e, y], [t, e, y - v / 2], [0, 1, 0], col(i + j + 1)); }));
  } else if (kind === 3) {
    const m = Math.max(1, Math.round(w / 4.4)), g = w / m, k = Math.max(1, Math.min(8, Math.round(h / g))), v = h / k;
    cbtEach(k, (j) => cbtEach(m, (i) => { const q = Math.floor(M(50 + j * 3 + i) * 4), sx = q % 2 ? -1 : 1, sy = q > 1 ? -1 : 1, a = t0 + g * (i + (sx < 0 ? 1 : 0)), b = y0 + v * (j + (sy < 0 ? 1 : 0)), arc = (r: number, e: number, c: number) => { const P = [0, 1, 2, 3].map((f): SbP3 => { const z = Math.PI / 2 * f / 3; return [a + sx * Math.cos(z) * g * r, e, b + sy * Math.sin(z) * v * r]; }); cbtEach(3, (f) => sbTri(F, [a, e, b], P[f], P[f + 1], [0, 1, 0], c)); }; arc(0.98, lay(1), col(i + j)); cbtFine(F.s, () => arc(0.55, lay(2), col(i + j + 1))); }));
  } else if (kind === 4) {
    const k = Math.max(3, Math.min(12, Math.round(h / 2.4))), v = h / k; cbtEach(k, (j) => { const x = 0.2 + 0.6 * M(60 + j), z = x + (1 - x) * (0.3 + 0.5 * M(80 + j)); sbQ(F, T(0), T(x), lay(1), Y(0) + v * j, Y(0) + v * (j + 1), col(j)); if (j % 3 < 2) sbQ(F, T(x), T(z), lay(1), Y(0) + v * j, Y(0) + v * (j + 1), col(j + 2)); });
  } else {
    const k = Math.max(1, Math.round(h / (w * 1.7))), v = h / k; cbtEach(k, (j) => { const e = lay(1), g = j % 2 ? 1 : 0, X = (u: number) => T(g ? 1 - u : u), V = (u: number) => y0 + v * (j + u); sbTri(F, [X(0.44), e, V(0.24)], [X(0.44), e, V(0.96)], [X(0.04), e, V(0.24)], [0, 1, 0], col(j)); sbTri(F, [X(0.5), e, V(0.24)], [X(0.5), e, V(0.86)], [X(0.96), e, V(0.24)], [0, 1, 0], col(j + 1)); sbSlope(F, [X(0.06), e, V(0.2)], [X(0.94), e, V(0.2)], [X(0.76), e, V(0.08)], [X(0.2), e, V(0.08)], [0, 1, 0], col(j + 2)); });
  }
}
// A terrace before a wall at `back`: a deck behind a coloured board `h` tall, with shrubs along it. 8 triangles from afar.
function cbtTray(K: CbtKit, A: CbtR, y: number, c: number, q: { h?: number; green?: boolean; lit?: boolean; th?: number } = {}) {
  const F = K.F, h = q.h ?? 0.85, th = q.th ?? 0.3; if (A[3] - A[2] < 0.25) return; cbtBox(F, A, y - th, y + h, c, "flr"); cbtLid(F, A, y + 0.05, K.deck);
  cbtFine(K.s, () => { if (q.lit !== false) cbtWarm(F, A, y - th); else cbtLid(F, A, y - th, shade(c, 0.5), -1); sbWall(F, A[0] + 0.08, A[3] - 0.12, A[1] - 0.08, A[3] - 0.12, 0, -1, y + 0.05, y + h, shade(c, 0.75)); sbFlat(F, A[0], A[1], A[3] - 0.12, A[3], y + h, shade(c, 1.05)); });
  if (q.green !== false && A[1] - A[0] > 1.2) cbtBox(F, [A[0] + 0.25, A[1] - 0.25, A[3] - 0.62, A[3] - 0.16], y + h - 0.12, y + h + 0.34, CBT_LEAF, "f"), cbtFine(K.s, () => cbtLid(F, [A[0] + 0.25, A[1] - 0.25, A[3] - 0.62, A[3] - 0.16], y + h + 0.34, CBT_LEAF));
}
// A timber or concrete pergola on posts, and a parasol.
function cbtPergola(K: CbtKit, A: CbtR, y: number, h: number, c: number) {
  const F = K.F, n = sbRound((A[1] - A[0]) / 1.1, 2, 9), g = (A[1] - A[0] - 0.16) / n; for (const o of [A[3] - 0.1, A[2] + 0.1]) cbtBox(F, [A[0], A[1], o - 0.09, o + 0.09], y + h - 0.24, y + h, c, "fbt");
  for (const t of [A[0] + 0.12, A[1] - 0.12]) for (const o of [A[3] - 0.1, A[2] + 0.1]) cbtBox(F, [t - 0.08, t + 0.08, o - 0.07, o + 0.07], y, y + h - 0.23, shade(c, 0.9), "flr");
  cbtFine(K.s, () => { for (let i = 0; i <= n; i++) { const t = A[0] + 0.08 + g * i; cbtBox(F, [t - 0.05, t + 0.05, A[2] - 0.12, A[3] + 0.12], y + h + 0.004, y + h + 0.14, shade(c, 1.05), "flrt"); } });
}
const cbtParasol = (K: CbtKit, t: number, o: number, y: number, r: number, c: number) => cbtFine(K.s, () => { const [x, z] = sbPt(K.F, t, o); K.s.tubeSeg(x, y + 1.1, z, 0.05, 2.2, 0xd8d4c8, 3); cbtRings(K.F, t, o, [[r, y + 2.1], [0, y + 2.75]], () => c, 6); cbtRings(K.F, t, o, [[0.02, y + 2.5], [r, y + 2.09]], () => shade(c, 0.6), 6); });
// A roof of lamplit glass over an outline (cbtOutline) along the front, between e0 and e1, with ribs.
function cbtGlassRoof(K: CbtKit, A: CbtR, y: number, rise: number, shape: string, rib: number): number {
  const P = cbtOutline(shape, A[3], A[2], y, rise), F = K.F, n = P.length; for (let i = 0; i + 1 < n; i++) { const p = P[i], r = P[i + 1], dy = r[1] - p[1], front = i < (n - 1) / 2, h: SbP3 = [0, front ? Math.abs(dy) + 0.01 : -Math.abs(dy) - 0.01, Math.abs(r[0] - p[0])]; if (Math.hypot(r[0] - p[0], dy) < 0.02) continue; const eave = i === 0 || i === n - 2; cbtQuad(F, [A[0], p[0], p[1]], [A[1], p[0], p[1]], [A[1], r[0], r[1]], [A[0], r[0], r[1]], h, eave ? rib : CBT_PANE, eave ? -1 : CBT_LAMP); }
  const m = (A[2] + A[3]) / 2; for (const [t, h] of [[A[0], -1], [A[1], 1]]) for (let i = 0; i + 1 < n; i++) cbtTri(F, [t, m, y], [t, P[i][0], P[i][1]], [t, P[i + 1][0], P[i + 1][1]], [h, 0, 0], CBT_PANE, CBT_LAMP);
  cbtFine(K.s, () => { const k = sbRound((A[1] - A[0]) / 1.7, 2, 10); for (let j = 0; j <= k; j++) { const t = A[0] + 0.05 + (A[1] - A[0] - 0.1) * j / k; for (let i = 1; i < (n - 1) / 2; i++) { const p = P[i], r = P[i + 1]; sbSlope(F, [t - 0.05, p[0] + 0.03, p[1] + 0.03], [t + 0.05, p[0] + 0.03, p[1] + 0.03], [t + 0.05, r[0] + 0.03, r[1] + 0.03], [t - 0.05, r[0] + 0.03, r[1] + 0.03], [0, 1, 1], rib); } } });
  cbtBox(F, [A[0], A[1], m - 0.12, m + 0.12], y + CBT_EAVE + rise - 0.03, y + CBT_EAVE + rise + 0.12, rib, "fbt"); return y + CBT_EAVE + rise;
}

// ---- more skins ---------------------------------------------------------------------------------------------------
// Part of a face, from t0 to t1.
const cbtPart = (F: SbFace, t0: number, t1: number): SbFace => ({ ...F, a: F.a + F.da * t0, n: F.n + F.dn * t0, L: t1 - t0, c0: F.c0 && t0 < 0.01, c1: F.c1 && t1 > F.L - 0.01 });
// Glass in every storey from `sill` to `head` below the next, over a wall of colour c, with a painted belt under it (`belt`) and posts (`post`). A side under 3.2 m wide is one strip of windows from afar.
interface CbtGlass { belt?: number; post?: number; sill?: number; head?: number; mat?: CbtMat; tint?: number; gap?: number }
const cbtGlassy = (K: CbtKit, q: CbtGlass): CbtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = cbtFull(K, F), sill = q.sill ?? 0.9, head = q.head ?? 0.4, m = Math.min(0.16, L * 0.06), top = y0 + n * fh, tint = q.tint ?? 0xffffff, k = sbRound((L - 2 * m) / 2.7, 1); cbtCover(F, 0, L, y0, top, c, q.mat ?? "plain"); if (L < 0.7) return;
  if (!full) { if (L > 3) for (let i = 0, j = sbRound(L / 5, 1); i < j; i++) { const t = L * (i + 0.5) / j; sbQ(F, t - 0.7, t + 0.7, 0.026, y0, top, c, CBT_SIX.tile, K.cell + i + seed + CBT_SIX.x0 / 128, (CBT_SIX.x1 - CBT_SIX.x0) / 128, 0, n); } return; }
  const pane = (f: number) => sbQ(F, m, L - m, 0.026, y0 + f * fh + sill, y0 + (f + 1) * fh - head, tint, CBT_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128);
  if (L < 3.2) { sbQ(F, m, L - m, 0.022, y0, top, c, FACADE.VICT_MILL, K.cell + seed + 16 / 128, 96 / 128, 0, n); } else cbtEach(n, pane);
  if (q.belt !== undefined) { const belts = () => cbtEach(n, (f) => sbQ(F, 0.005, L - 0.005, 0.06, y0 + f * fh + 0.02, y0 + f * fh + Math.min(0.6, sill - 0.12), q.belt!)); if (L < 3.2) cbtFine(F.s, belts); else belts(); }
  if (q.post !== undefined && L > 1.4) cbtFine(F.s, () => { const j = sbRound(L / (q.gap ?? 1.4), 1, 14); for (let i = 0; i <= j; i++) { const t = cbtClamp(L * i / j, 0.06, L - 0.06); sbQ(F, t - 0.05, t + 0.05, 0.085, y0 + 0.01, top - 0.01, q.post!); } });
};
const cbtBelts = (K: CbtKit, belt: number) => cbtGlassy(K, { belt, sill: 0.95, head: 0.55 });                                                         // ribbon windows over painted belts
const cbtGlazed = (K: CbtKit, belt: number) => cbtGlassy(K, { belt, post: K.white, sill: 0.8, head: 0.2, gap: 1.1 });                                    // a glazed gallery
const cbtPanes = (K: CbtKit) => cbtGlassy(K, { sill: 0.22, head: 0.2, post: lerpColor(K.dark, K.wall, 0.3), gap: 2.6, tint: lerpColor(K.wall, 0xffffff, 0.6) });   // a glass wall
// A wall of colour with windows of two widths scattered over it.
const cbtHoles = (K: CbtKit): CbtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L; cbtCover(F, 0, L, y0, y0 + n * fh, c, K.mat); if (!cbtFull(K, F) && L < 3) return; const m = sbRound(L / (cbtFull(K, F) ? 3.3 : 6), 1, 4), p = L / m;
  cbtEach(n, (f) => cbtEach(m, (i) => { const u = K.M(200 + seed * 3 + f * 7 + i); if (m > 1 && u < 0.24) return; const x = Math.min(u < 0.62 ? 1.1 : 2.2, p * 0.8) / 2, t = cbtClamp(p * (i + 0.3 + 0.4 * K.M(300 + f * 5 + i)), x + 0.2, L - x - 0.2), a = y0 + f * fh + (u > 0.8 ? 0.35 : 0.85), z = y0 + (f + 1) * fh - 0.55; cbtFine(F.s, () => sbQ(F, t - x - 0.09, t + x + 0.09, 0.026, a - 0.09, z + 0.09, K.white)); sbPic(F, t - x, t + x, 0.04, a, z, x < 0.8 ? CBT_LONE : CBT_STEEL, 0xffffff, K.cell + f * 3 + i + seed, f); }));
};
// A wall whose first `share` (or `x` m) is a picture in tile and whose rest is bands of glass.
const cbtPicture = (K: CbtKit, kind: number, C: number[], share: number, x?: number): CbtSkin => (F, y0, n, fh, c, seed) => {
  const rest = cbtBands(K, { mat: "plain", m: 0.25, sill: 0.85, pier: 5.4, pc: K.white }); if (!cbtFull(K, F)) { rest(F, y0, n, fh, c, seed); return; } const L = F.L, X = Math.min(L, x ?? L * share), all = L - X < 1.6 ? L : X, H = cbtPart(F, 0, all);
  sbQ(H, 0, all, 0, y0, y0 + n * fh, c); cbtMosaic(H, 0.1, all - 0.1, y0 + 0.12, y0 + n * fh - 0.12, kind % 6, C, K.M); if (all < L) rest(cbtPart(F, all, L), y0, n, fh, c, seed);
};

// ---- decks, shells and small roofs --------------------------------------------------------------------------------
// A tray of any outline before a wall: a coloured board from y0 to y1 with a planted deck behind it. The sides that look back stand against the wall and are left out.
function cbtShelf(K: CbtKit, P: CbtPt[], y0: number, y1: number, c: number, th: number) {
  const Q = cbtKeep(K, P), turn = cbtTurn(Q), sides = Q.map((p, i) => [p, Q[(i + 1) % Q.length]] as const).filter(([p, r]) => Math.hypot(p[0] - r[0], p[1] - r[1]) > 0.05).map(([p, r]) => cbtEdge(K, p, r, turn)).filter((F) => F.on < 0.6);
  for (const F of sides) sbQ(F, 0, F.L, 0, y0, y1, shade(c, 1 - 0.1 * Math.abs(F.oa))); cbtFine(K.s, () => { cbtDeck(K.F, Q, y0 + th, K.deck); cbtDeck(K.F, Q, y0, CBT_AMBER, -1, CBT_SHINE); for (const F of sides) if (F.L > 0.5) { sbWall(F, 0.1, -0.12, F.L - 0.1, -0.12, 0, -1, y0 + th, y1, shade(c, 0.72)); sbFlat(F, 0.05, F.L - 0.05, -0.12, 0, y1, shade(c, 1.05)); } });
  cbtFine(K.s, () => { for (const F of sides) if (F.on < -0.5 && F.L > 1.4) cbtBox(F, [0.3, F.L - 0.3, -0.5, -0.17], y1 - 0.1, y1 + 0.3, CBT_LEAF, "ft"); });
}
// The head of a stair on a flat roof, and a mast.
const cbtRoom = (K: CbtKit, t0: number, t1: number, o0: number, o1: number, y: number) => { cbtBox(K.F, [t0, t1, o0, o1], y, y + 2.5, K.two); cbtFine(K.s, () => { cbtBox(K.F, [t0 - 0.14, t1 + 0.14, o0 - 0.14, o1 + 0.5], y + 2.5, y + 2.66, K.white); sbPic(K.F, t0 + 0.4, t0 + 1.3, o1 + 0.03, y, y + 2.1, [FACADE.DOOR, 40, 20, 88, 128], K.white); }); };
const cbtMast = (K: CbtKit, t: number, o: number, y: number, h: number) => { const [x, z] = sbPt(K.F, t, o); cbtFine(K.s, () => { K.s.tubeSeg(x, y + h / 2, z, 0.09, h, 0xc9cdcf, 4); K.s.tubeSeg(x, y + h * 0.62, z, 0.3, 0.12, K.two, 5); }); };
// A roof of folded plates over an outline, high in the middle of each side, with lamplit glass under each fold.
function cbtFold(K: CbtKit, P: CbtPt[], y: number, h: number, c: number, trim: number) {
  const F = K.F, m = cbtMid(P), hub: SbP3 = [m[0], m[1], y + h * 0.55]; P.forEach((p, i) => { const r = P[(i + 1) % P.length], e: SbP3 = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2, y + h], a: SbP3 = [p[0], p[1], y + 0.12], z: SbP3 = [r[0], r[1], y + 0.12], n: SbP3 = [e[0] - m[0], e[1] - m[1], 0]; sbTri(F, a, e, hub, [0, 0, 1], c); sbTri(F, e, z, hub, [0, 0, 1], shade(c, 0.84)); sbTri(F, a, z, [e[0], e[1], e[2] - 0.004], n, trim); const s = (v: SbP3): SbP3 => { const u: SbP3 = [e[0] + (v[0] - e[0]) * 0.7, e[1] + (v[1] - e[1]) * 0.7, (v === e ? y + h * 0.8 : y + 0.2)], l = Math.hypot(n[0], n[1]) || 1; return [u[0] + n[0] / l * 0.03, u[1] + n[1] / l * 0.03, u[2]]; }; cbtTri(F, s(a), s(z), s(e), n, CBT_PANE, CBT_LAMP); });
}
// A small vault that runs back from the front.
function cbtVaultlet(K: CbtKit, t0: number, t1: number, back: number, front: number, y: number, rise: number, c: number) {
  const F = K.F, N = 4, at = (i: number, k: number): CbtPt => { const f = Math.PI * i / N; return [(t0 + t1) / 2 - Math.cos(f) * ((t1 - t0) / 2 - k), y + Math.sin(f) * (rise - k)]; };
  for (let i = 0; i < N; i++) { const p = at(i, 0), q = at(i + 1, 0), a = at(i, 0.16), b = at(i + 1, 0.16), h: SbP3 = [p[1] - q[1], 0, q[0] - p[0]]; sbSlope(F, [p[0], front, p[1]], [q[0], front, q[1]], [q[0], back, q[1]], [p[0], back, p[1]], h, shade(c, i < N / 2 ? 1 : 0.88)); sbSlope(F, [p[0], front, p[1]], [q[0], front, q[1]], [b[0], front, b[1]], [a[0], front, a[1]], [0, 1, 0], shade(c, 1.05)); cbtFine(K.s, () => { sbSlope(F, [a[0], front, a[1]], [b[0], front, b[1]], [b[0], back, b[1]], [a[0], back, a[1]], [-h[0], 0, -h[2]], shade(c, 0.6)); sbSlope(F, [p[0], back, p[1]], [q[0], back, q[1]], [b[0], back, b[1]], [a[0], back, a[1]], [0, -1, 0], c); }); }
}
// A concrete shell on two feet: a tall arch at the front that falls to a low one at the back, over lamplit glass.
function cbtShellRoof(K: CbtKit, t0: number, t1: number, back: number, front: number, foot: number, y: number, rise: number, c: number, tint: number) {
  const F = K.F, N = 6, m = (t0 + t1) / 2, x = (t1 - t0) / 2, at = (i: number, r: number, h: number): CbtPt => { const f = Math.PI * i / N; return [m - Math.cos(f) * r, y + Math.sin(f) * h]; };
  for (let i = 0; i < N; i++) {
    const p = at(i, x, rise), q = at(i + 1, x, rise), a = at(i, x - 0.34, rise - 0.3), b = at(i + 1, x - 0.34, rise - 0.3), u = at(i, x * 0.96, rise * 0.3), v = at(i + 1, x * 0.96, rise * 0.3), g = at(i, x - 0.4, rise * 0.8), k = at(i + 1, x - 0.4, rise * 0.8), h: SbP3 = [p[1] - q[1], -rise * 0.15, Math.abs(q[0] - p[0]) + 0.05], s: SbP3 = [0, 1, 0];
    sbSlope(F, [p[0], front, p[1]], [q[0], front, q[1]], [v[0], back, v[1]], [u[0], back, u[1]], h, shade(c, i < N / 2 ? 1 : 0.86)); sbSlope(F, [p[0], front, p[1]], [q[0], front, q[1]], [b[0], front, b[1]], [a[0], front, a[1]], s, tint); cbtTri(F, [m, front - 1.5, y], [g[0], front - 1.5, g[1]], [k[0], front - 1.5, k[1]], s, CBT_PANE, CBT_LAMP);
    cbtFine(K.s, () => { sbSlope(F, [a[0], front, a[1]], [b[0], front, b[1]], [k[0], front - 1.52, k[1]], [g[0], front - 1.52, g[1]], [-h[0], 0, -1], shade(c, 0.7)); if (i) sbSlope(F, [m - 0.05, front - 1.46, y], [m + 0.05, front - 1.46, y], [g[0] + 0.05, front - 1.46, g[1]], [g[0] - 0.05, front - 1.46, g[1]], s, K.dark); }); sbTri(F, [m, back + 0.01, y], [u[0], back + 0.01, u[1]], [v[0], back + 0.01, v[1]], [0, -1, 0], shade(c, 0.8));
  }
  for (const [a, k] of [[t0, 1], [t1, -1]]) { const p = a + k * 0.5, A: CbtR = [Math.min(a, p) + 0.01, Math.max(a, p) - 0.01, front - 1.45, front - 0.02]; cbtBox(F, A, foot, y + 0.02, c, "flrt"); cbtFine(K.s, () => cbtBox(F, A, foot, y, c, "b")); }
}
// The winding wheel of a cable line, upright and facing the street.
function cbtWheel(K: CbtKit, t: number, o: number, y: number, r: number, c: number, trim: number) {
  const F = K.F, N = 12, at = (i: number, k: number, e: number): SbP3 => { const a = Math.PI * 2 * i / N; return [t + Math.cos(a) * r * k, e, y + Math.sin(a) * r * k]; };
  for (let i = 0; i < N; i++) { sbSlope(F, at(i, 1, o), at(i + 1, 1, o), at(i + 1, 0.8, o), at(i, 0.8, o), [0, 1, 0], c); cbtFine(K.s, () => { const a = Math.PI * 2 * (i + 0.5) / N; sbSlope(F, at(i, 1, o), at(i + 1, 1, o), at(i + 1, 1, o - 0.3), at(i, 1, o - 0.3), [Math.cos(a), 0, Math.sin(a)], shade(c, 0.8)); sbSlope(F, at(i, 0.8, o), at(i + 1, 0.8, o), at(i + 1, 0.8, o - 0.3), at(i, 0.8, o - 0.3), [-Math.cos(a), 0, -Math.sin(a)], shade(c, 0.65)); }); }
  cbtEach(3, (i) => { const p = at(i * 2 + 1, 0.84, 0), q = at(i * 2 + 7, 0.84, 0); cbtStick(F, [p[0], p[2]], [q[0], q[2]], r * 0.1, o - 0.06 - i * 0.012, trim, o - 0.2); }); cbtFine(K.s, () => cbtDisc(F, t, o + 0.01, y, r * 0.17, K.dark, -1, 8));
}

// ---- the ground floor ---------------------------------------------------------------------------------------------
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function cbtCore(K: CbtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = CBT_SIX.tile; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  cbtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall. Without a shop it is a wall like those over it, on a granite foot, whose windows keep to `cols` (places t in the design's frame). With one it is glass between posts under a plain
// band for a sign. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface CbtGround { gh: number; c?: number; mat?: CbtMat; win?: CbtWin; cols?: number[]; back?: number; lintel?: boolean; post?: "granite" | "wood"; pc?: number; corner?: number; band?: number; tall?: boolean; round?: boolean }
function cbtGround(K: CbtKit, A: CbtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh) : A.gh, y1 = SB_G + gh, c = A.c ?? K.wall, mat = A.mat ?? K.mat, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0;
  const yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 : 0, Math.min(3.2, gh - (b.shop ? 1.15 : 0.7))), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, granite = A.post !== "wood", pc = A.pc ?? (granite ? K.granite : K.white), rec = 0.32, dim = shade(c, 0.76), band = A.band ?? (granite ? pc : K.dark);
  const glass: SbCrop = b.year < 1975 ? sbOldShop(b.shop) : [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 28, 122, 128], win = A.win ?? (CBT_STONE), cols = (A.cols ?? cbtCols(w, { win, pitch: 3 })).map((t) => (K.flip ? w - t : t)).sort((p, q) => p - q);
  // Shop glass over t0..t1 of a face, `n` panes with their posts in front.
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / 3.1, 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, o: number, thick: number) => cbtFine(s, () => { sbQ(H, t - x / 2, t + x / 2, o, SB_G, yh, pc); for (const k of [-1, 1]) sbWall(H, t + k * x / 2, o - thick, t + k * x / 2, o, k, 0, SB_G, yh, shade(pc, 0.82)); });
  const shopBay = (H: SbFace, t0: number, t1: number, seed: number) => { if (t1 - t0 < 0.05) return; const x = 0.42; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; } const { n, p } = panes(H, t0 + x, t1 - x, -rec, seed); cbtFine(s, () => sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1)); for (let i = 0; i <= n; i++) post(H, cbtClamp(t0 + x + p * i, t0 + x / 2, t1 - x / 2), i % n ? 0.3 : x, 0, rec); };
  // One window of a plain wall, and the wall itself with its granite foot.
  const sash = (H: SbFace, t: number, i: number) => {
    const x = Math.min(win.w, 2.5), h = yh - SB_G + 0.35; if (A.round) { cbtArch(K, H, t - x / 2, t + x / 2, SB_G + 1, yh - x / 2, x / 2, { lit: K.M(40 + i) < 0.6 }); return; }
    if (!win.crop) { sbQ(H, t - x / 2, t + x / 2, 0.026, SB_G + 0.52, SB_G + 0.42 + h, c, win.tile, K.cell + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, 1); return; }
    const a = SB_G + (A.tall ? 0.75 : 1), z = yh + 0.12; sbPic(H, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, K.white, K.cell + i * 3); if (A.back !== undefined) cbtFine(s, () => (A.lintel ? sbQ(H, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, A.back!) : sbQ(H, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, A.back!)));
  };
  const foot = (H: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.05) sbQ(H, t0, t1, Math.min(0.08, H.low - 0.004), SB_G, SB_G + 0.5, K.granite); };
  const plain = (H: SbFace, t0: number, t1: number) => { cbtCover(H, t0, t1, SB_G, y1, c, mat); foot(H, t0 + 0.012, t1 - 0.012); if (A.corner !== undefined) for (const t of [0.2, H.L - 0.2]) if (t > t0 + 0.19 && t < t1 - 0.19) sbQ(H, t - 0.18, t + 0.18, 0.062, SB_G + 0.52, y1, A.corner); };
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, CBT_SIX.tile); sbBody(b, s, R, yh, y1, band, fr, 0.06); const a = fr.includes(1) ? 0.06 : 0, z = w - (fr.includes(2) ? 0.06 : 0), H = { ...F, n: F.n + g };
    cbtCover(H, a, z, SB_G, yh, c, mat); cbtFine(s, () => { cbtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.granite); });
    if (b.shop) { for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i); } else cols.forEach((t, i) => { if ((t < k0 - 0.2 - win.w / 2 || t > k1 + 0.2 + win.w / 2) && t > 0.9 && t < w - 0.9) { const x = Math.min(win.w, 2.2) / 2; sbPic(H, t - x, t + x, 0.03, SB_G + 0.7, yh - 0.2, win.crop ?? CBT_PANES, K.white, K.cell + i); } });
    cbtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.white, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = granite ? 0.24 : 0.17, ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.2, w / 7), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    for (const t of ts) if (t + r * 1.32 < k0 + 0.06 || t - r * 1.32 > k1 - 0.06) cbtColumn(F, t, -r * 1.32 - 0.02, SB_G, yh, r, granite ? pc : K.white, !granite && !!K.Mi(77, 2));
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; cbtCover(V, 0, V.L, SB_G, yh, c, mat); foot(V, 0.02, V.L - 0.02); cbtFine(s, () => sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim)); cbtCols(V.L, { win, pitch: 3.4 }, false).forEach((t, i) => sash(V, t, 9 + i)); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
    sbQ(F, 0, w, 0, yh, y1, band);
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), shop = b.shop > 0; cbtCore(K, y1, c, shop ? rec + 0.06 : 0.06);
    const middle = (p: number, q: number, ya: number, yb: number) => { if (q - p > 0.01 && yb - ya > 0.01) cbtCover(F, p, q, ya, yb, c, shop ? "plain" : mat); }, ym = shop ? yh : y1;   // (the wall round the door)
    if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; middle(t0, p, SB_G, ym); middle(z, t1, SB_G, ym); middle(p, z, C.y1 - 0.01, ym); } else middle(t0, t1, SB_G, ym);
    if (shop) { shopBay(F, 0, t0, 1); shopBay(F, t1, w, 31); cbtFine(s, () => { sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, yh, dim); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, yh, dim); }); sbQ(F, 0, w, 0, yh, y1, band); }
    else { plain(F, 0, t0); plain(F, t1, w); cols.forEach((t, i) => { if (t < k0 - 0.3 - win.w / 2 || t > k1 + 0.3 + win.w / 2) sash(F, t, i); }); }
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: K.white, stone: K.granite }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, K.white); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); if (shop) { shopBay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); } else { plain(H, 0, H.L); cbtCols(H.L, { win, pitch: 3 }, false).forEach((t, i) => sash(H, t, 20 + i)); } }
    if (shop) for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, h, 0, SB_G, y1, shade(c, 0.92));
  }
  if (b.shop || deep) for (const q of fr) sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.2, y1 - 0.02, 0.14, K.white, 0, "ftu");
  { const x = b.shop && !deep ? rec + 0.06 : 0.06; for (const q of fr) if (q) { const t = q > 1 ? w - x : 0, o = R.n0 - R.n1; cbtHeel(F, t, t + x, o, SB_G, y1, c); if (x > 0.1) cbtFine(F.s, () => sbQ(F, t, t + x, o + 0.02, SB_G, y1, shade(c, 0.8))); } }
  cbtLid(K.F, [0.025, w - 0.025, 0.025 - K.d, -0.025], y1 + 0.004, K.deck); seamRing(K.F, 0, w, -K.d, 0, y1, 0); return y1;
}

// ---- 1852 to 1916: customs blocks ---------------------------------------------------------------------------------
// Merchants' offices and customs houses of stone or plaster, on arcades, under low tiled roofs. Its model picks a clock turret with a dome; two pavilions with steep caps either side of a terrace; a corner drum
// under a dome; an open loggia under a broad lid with a lookout on it; a signal tower with a time ball; a portico of giant columns; or a great barrel-roofed hall between low wings.
export const cbtCustoms: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.5 + 0.15 * M(2), A: CbtR = [0, w, -K.d, 0], win = M(3) < 0.5 ? CBT_ROUND : CBT_STONE, trim = K.white, e = Math.min(0.42, F.high - 0.36);
  const W: CbtWall = { win, pitch: 2.9, corner: trim, belt: trim }, tw = cbtClamp(w * 0.24, 3, 4.8);
  if (kind === 0) { W.gap = tw + 0.3; W.n = 2 * sbRound((w - tw) / 2 / 2.9, 1, 5); W.in = 0.3; } else if (kind === 4) { W.in = tw + 0.3; W.out = 0.3; W.cut = [tw, 0]; }
  const y1 = cbtGround(K, { gh: 4.6, win: CBT_ROUND, round: true, cols: cbtCols(w, kind === 0 || kind === 4 ? W : { win, pitch: 3 }), band: b.shop ? K.two : undefined, corner: trim });
  if (kind === 0) {
    const y = cbtMass(K, A, y1, up, fh, c, cbtWalls(K, W)), t = (w - tw) / 2, T: CbtR = [t, t + tw, -tw + e, e], v = cbtMass(K, T, y1, up + 1, fh, c, cbtWalls(K, { win: CBT_ROUND, pitch: 3, n: 1, corner: trim }), { l: y1, r: y1, seed: 40 }); cbtFine(s, () => cbtLid(F, T, y1 + 0.012, shade(trim, 0.6), -1));
    cbtCornice(K, A, y, 0.6, 0.4, trim); cbtHip(K, A, y, Math.min(3.2, d * 0.24), K.roof, { eave: 0.6 }); cbtBox(F, cbtGrow(T, 0.1), v, v + 0.3, trim); const Q = cbtGrow(T, -0.12); cbtBox(F, Q, v + 0.3, v + 2.9, c, "fblr"); cbtClock(F, w / 2, v + 1.6, Math.min(1.05, tw * 0.3), K.two, Q[3]); cbtBox(F, cbtGrow(T, 0.14), v + 2.9, v + 3.2, trim); cbtLantern(K, w / 2, (T[2] + T[3]) / 2, tw * 0.36, v + 3.2, 1.9, M(5) < 0.5 ? "dome" : "bell", K.roof);
  } else if (kind === 1) {
    const x = cbtClamp(w * 0.27, 3.1, 6.2), n = Math.max(1, up - 1), L: CbtR = [0, x, -K.d, 0], R: CbtR = [w - x, w, -K.d + 0.05, -0.03], B: CbtR = [x, w - x, -K.d + 0.1, -0.45], sk = cbtWalls(K, { ...W, pitch: 2.6, pier: undefined }), lo = y1 + n * fh;
    const y = cbtMass(K, L, y1, up, fh, c, sk, { r: lo }); cbtMass(K, R, y1, up, fh, c, sk, { l: lo, seed: 9 }); const v = cbtMass(K, B, y1, n, fh, lerpColor(c, K.two, 0.5), cbtGreat(K, { h: n, pitch: 2.9 }), { seed: 5 });
    for (const Q of [L, R]) { cbtCornice(K, Q, y, 0.5, 0.36, trim); cbtCap(K, Q, y, Math.min(5.4, x * 0.95), M(5) < 0.5 ? "pyramid" : "cut", K.roof, 0.46); } sbBar(cbtSide(K, B, 0), 0.02, w - 2 * x - 0.02, v - 0.4, v - 0.05, 0.3, trim); cbtRailing(K, [x + 0.12, w - x - 0.12, -d * 0.6, -0.5], v, 0.95); cbtLid(F, B, v + 0.01, K.deck); cbtFlag(K, w / 2, -1.4, v, 5, K.two);
  } else if (kind === 2) {
    const r = cbtClamp(Math.min(w * 0.26, d * 0.34), 2.5, 4.2), P = cbtRounded(A, r), y = cbtPoly(K, P, y1, up, fh, c, cbtWalls(K, { ...W, corner: undefined })), D = cbtNgon(r + 0.03, -r - 0.03, r - 0.06, 10); cbtSlab(K, cbtSwell(P, 0.42), y - 0.32, y + 0.012, trim, { top: K.deck });
    cbtRim(K, cbtRounded([2 * r + 0.2, w - 0.1, -K.d + 0.1, -0.1], 0.3, 1), y + 0.012, 0.95, trim); const v = cbtPoly(K, D, y + 0.012, 1, 3.4, c, cbtWalls(K, { win: CBT_ROUND, pitch: 2, corner: undefined })); cbtSlab(K, cbtNgon(r + 0.03, -r - 0.03, r + 0.3, 10), v, v + 0.3, trim, { x: 0.02 });
    cbtRings(F, r + 0.03, -r - 0.03, ([[0.96, 0], [0.9, 0.4], [0.62, 0.82], [0.3, 0.98]] as CbtPt[]).map(([u, k]): CbtPt => [u * r, v + 0.3 + k * r * 0.95]), () => K.roof, 10); cbtLantern(K, r + 0.03, -r - 0.03, r * 0.27, v + 0.22 + r * 0.93, 1.5, "dome", K.roof, 6);
  } else if (kind === 3) {
    const n = Math.max(1, up - 1), g = Math.min(2, d * 0.16), y = cbtMass(K, A, y1, n, fh, c, cbtWalls(K, W)), B: CbtR = [0.04, w - 0.04, -K.d + 0.04, -g]; cbtMass(K, B, y + 0.03, 1, fh, lerpColor(c, K.two, 0.55), cbtWalls(K, { win: CBT_ROUND, pitch: 2.6 }), { l: y, r: y, seed: 9 }); cbtLid(F, [0, w, -g, 0], y + 0.01, K.deck);
    cbtGallery(K, 0, w, -g, 0, y, 1, fh, { posts: sbRound(w / 2.6, 4, 13), r: 0.2, arch: true, c: trim }); const v = y + fh + 0.036, h = Math.min(2.8, d * 0.2); cbtHip(K, A, v, h, K.roof, { eave: 0.8, flat: 0.3 }); const m = Math.min(w * 0.3, 5.5); cbtGlow(K, [w / 2 - m / 2, w / 2 + m / 2, -d * 0.62, -d * 0.38], v + CBT_EAVE + h, 2, K.two, 0.35);
  } else if (kind === 4) {
    const T: CbtR = [cbtCorner(K), cbtCorner(K) + tw, -tw + e, e], y = cbtMass(K, A, y1, up, fh, c, cbtWalls(K, W)); cbtLong(K, A, y, Math.min(3.4, d * 0.24), { eave: 0.6 }); const v = cbtMass(K, T, y1, up + 2, fh, c, cbtWalls(K, { win: CBT_ROUND, pitch: 3, n: 1, corner: trim, belt: trim }), { l: y, r: y, seed: 40 }); cbtFine(s, () => cbtLid(F, T, y1 + 0.012, shade(trim, 0.6), -1));
    cbtSlab(K, cbtBox4(cbtGrow(T, 0.34)), v, v + 0.3, trim, { x: 0.03 }); const P = cbtGrow(T, -0.2), z = cbtBelfry(K, P, v + 0.3, 2.5, { c }), t = (T[0] + T[1]) / 2, o = (T[2] + T[3]) / 2; cbtCap(K, P, z, tw * 0.55, "pyramid", K.roof, 0.4); const u = z + tw * 0.55; cbtRings(F, t, o, [[0.09, u], [0.09, u + 3.4]], () => trim, 4); cbtRings(F, t, o, [[0.05, u + 1.5], [0.62, u + 1.85], [0.62, u + 2.35], [0.05, u + 2.7]], () => K.two, 6);
  } else if (kind === 5) {
    const x = cbtClamp(w * 0.2, 1.7, 7), g = Math.min(2.3, d * 0.18), L: CbtR = [0, x, -K.d, 0], R: CbtR = [w - x, w, -K.d + 0.05, -0.03], B: CbtR = [x, w - x, -K.d + 0.1, -g], sk = cbtWalls(K, { ...W, pitch: 2.6 }), y = cbtMass(K, L, y1, up, fh, c, sk, { r: y1 }); cbtMass(K, R, y1, up, fh, c, sk, { l: y1, seed: 9 }); cbtMass(K, B, y1, up, fh, lerpColor(c, K.two, 0.6), cbtWalls(K, { win, pitch: 2.8 }), { seed: 5 });
    for (const Q of [L, R]) { cbtFlat(K, Q, y, 0.9, c); cbtCornice(K, Q, y + 0.12, 0.5, 0.34, trim); } const k = sbRound((w - 2 * x) / 2.7, 2, 6), p = (w - 2 * x) / k; cbtLid(F, [x, w - x, -g, 0], y1 + 0.012, K.deck); cbtEach(k + 1, (i) => cbtColumn(F, cbtClamp(x + p * i, x + 0.42, w - x - 0.42), -0.42, y1 + 0.012, y - 0.5, 0.31, trim));
    cbtBox(F, [x + 0.01, w - x - 0.01, -g - 0.05, -0.06], y - 0.5, y - 0.02, trim, "f"); cbtFine(s, () => cbtWarm(F, [x + 0.02, w - x - 0.02, -g + 0.01, -0.08], y - 0.51)); const h = Math.min(4.6, (w - 2 * x) * 0.26); cbtCross(K, [x + 0.02, w - x - 0.02, -K.d + 0.12, -0.06], y, h, { side: 0.3, eave: 0.42, end: K.two }); cbtFine(s, () => cbtDisc(F, w / 2, 0.42, y + 0.5 + h * 0.36, h * 0.2, trim, CBT_SHINE)); cbtLantern(K, w / 2, -d * 0.55, 1.1, y + h - 0.2, 1.9, "dome", K.roof, 6);
  } else {
    const m = Math.min(w * 0.6, 12), t = (w - m) / 2, n = Math.max(1, up - 1), H: CbtR = [t, w - t, -K.d, 0.12], lo = y1 + n * fh, y = cbtMass(K, H, y1, up, fh, c, cbtGreat(K, { h: up, pitch: 3, corner: trim }), { l: lo, r: lo });
    for (const Q of [[0, t, -K.d + 0.05, -0.25], [w - t, w, -K.d + 0.09, -0.28]] as CbtR[]) { const v = cbtMass(K, Q, y1, n, fh, lerpColor(c, K.two, 0.45), cbtWalls(K, { ...W, pitch: 2.5, corner: undefined }), { seed: Q[0] ? 20 : 10 }); cbtFlat(K, Q, v, 0.9, trim); }
    cbtCross(K, H, y, m * 0.46, { shape: "round", side: 0.1, eave: 0.36, rake: 0.5, end: lerpColor(c, K.two, 0.45) }); cbtArch(K, F, w / 2 - m * 0.3, w / 2 + m * 0.3, y + 0.5, y + 0.55, m * 0.27, { o: 0.485, keep: true, n: 6 }); cbtLantern(K, w / 2, -d * 0.4, Math.min(1.1, m * 0.1), y + m * 0.46 + 0.1, 1.5, "dome", K.roof, 6);
  }
};

// ---- 1896 to 1944: wedge towers -----------------------------------------------------------------------------------
// Offices and flats that turn a prow, a drum or a slant to the bay. Its model picks a ship's prow with a bridge on top; a rounded corner under a tall banded drum; twin drums; a front of saw teeth, each turned to the
// view; one long slant with a fin; a stepped crown of three octagons and a dome; a slim eight-sided tower with a belvedere; or one great bow under a ring of posts.
export const cbtWedge: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = (0.1 * M(2) + 3.3), trim = K.white, late = b.year > 1918, two = K.two, top = Math.min(0.6, F.high - 0.2);
  const y1 = cbtGround(K, { gh: 4.3, win: late ? CBT_PLATE : CBT_STONE, tall: true, c: lerpColor(c, two, 0.12), band: b.shop ? two : undefined }), skin: CbtSkin = late ? cbtBelts(K, two) : b.mat === "tile" ? cbtTiles(K, { win: CBT_SIX, pitch: 2.5, pat: Mi(4, 5), two }) : cbtWalls(K, { win: CBT_SIX, pitch: 2.4, belt: trim }), plain = cbtWalls(K, { win: CBT_SIX, pitch: 2.8, belt: trim });
  const wing = (R: [number, number][], n: number, tall: number) => R.forEach(([p, q], i) => { const Q: CbtR = [p, q, -K.d + 0.05 + 0.03 * i, -0.35], v = cbtMass(K, Q, y1, n, fh, lerpColor(c, two, 0.4), plain, { l: p > 0 ? y1 : undefined, r: q < w ? y1 : undefined, seed: 30 + i }); cbtFlat(K, Q, v, 0.8, c); if (tall > n + 1) cbtFine(s, () => { cbtPergola(K, [p + 0.6, q - 0.6, -d * 0.5, -1.2], v + 0.03, 2.4, trim); }); });
  if (kind === 0) {
    const { a, z, rest } = cbtPlace(K, 15, M(5) < 0.5), n = Math.max(2, up - 1), m = (a + z) / 2, x = Math.min(1.5, (z - a) * 0.11), back = -d * 0.52, prow = (i: number, e: number): CbtPt[] => [[a + i, -K.d + e], [a + i, back], [m - x, top - 0.45 - e], [m - x * 0.5, top - e], [m + x * 0.5, top - e], [m + x, top - 0.45 - e], [z - i, back], [z - i, -K.d + e]];
    const P = prow(0.03, 0), y = cbtPoly(K, P, y1, n, fh, c, skin); cbtRim(K, P, y, 0.8, trim); wing(rest, Math.max(1, up >> 1), up); const Q = prow((z - a) * 0.15, 1.5), v = cbtPoly(K, Q, y + 0.02, 1, fh, two, cbtBelts(K, trim)); cbtSlab(K, cbtSwell(Q, 0.6), v, v + 0.26, trim, { lit: true, x: 0.02 });
    cbtRings(F, m, -d * 0.62, [[1.5, v + 0.26], [1.5, v + 2.7]], () => CBT_PANE, 8, () => true); cbtSlab(K, cbtNgon(m, -d * 0.62, 2), v + 2.7, v + 2.94, two); cbtMast(K, m, -d * 0.62, v + 2.94, 4); cbtFlag(K, m, -2.2, v + 0.26, 3.4, two);
  } else if (kind === 1) {
    const r = cbtClamp(Math.min(w * 0.3, d * 0.36), 2.6, 4.6), n = Math.max(2, up - 1), P = cbtRounded([0, w, -K.d, 0], r, 6), y = cbtPoly(K, P, y1, n, fh, c, skin); cbtRim(K, P, y, 0.75, trim); const o = -r - 0.05, t = r + 0.05, D = cbtNgon(t, o, r - 0.12, 10); let v = cbtPoly(K, D, y + 0.02, 2, fh, two, cbtBelts(K, trim));
    cbtSlab(K, cbtNgon(t, o, r + 0.35, 10), v, v + 0.3, trim, { lit: true, x: 0.02 }); v += 0.3; if (M(6) < 0.5) { cbtRings(F, t, o, ([[0.7, 0], [0.7, 0.34], [0.5, 0.36], [0.5, 0.66], [0.3, 0.68], [0.3, 1], [0, 1.001]] as CbtPt[]).map(([u, k]): CbtPt => [u * r, v + k * r * 1.3]), (j) => (j % 2 ? trim : c), 8); cbtMast(K, t, o, v + r * 1.3, 4); } else cbtRings(F, t, o, ([[0.92, 0], [0.84, 0.4], [0.5, 0.82], [0, 1]] as CbtPt[]).map(([u, k]): CbtPt => [u * r, v + k * r]), () => K.roof, 10);
    if (w > 2 * r + 4) cbtRoom(K, w - 3.4, w - 0.9, -d * 0.7, -d * 0.4, y + 0.02);
  } else if (kind === 2) {
    const r = cbtClamp(w * 0.18, 1.9, 3.5), n = up, o = top - r, ta = r + 0.1, tb = w - r - 0.1, B: CbtR = [0.12, w - 0.12, -K.d, o + 0.05], y = cbtMass(K, B, y1, Math.max(1, n - 1), fh, lerpColor(c, two, 0.55), late ? cbtBands(K, { mat: "plain", m: 2 * r - 0.1 }) : cbtWalls(K, { win: CBT_SIX, pitch: 2.4, in: 2 * r - 0.1 }), { l: y1, r: y1 }); cbtFlat(K, B, y, 0.8, trim);
    for (const [t, k] of [[ta, 0], [tb, 1]]) { const D = cbtNgon(t, o, r), v = cbtPoly(K, D, y1 + 0.02, n + (k && M(7) < 0.6 ? 1 : 0), fh, c, skin, { seed: k * 9 }); cbtSlab(K, cbtNgon(t, o, r + 0.4), v, v + 0.28, trim, { lit: true, x: 0.02 }); cbtRings(F, t, o, ([[0.6, 0], [0.6, 0.5], [0.82, 0.52], [0.5, 0.86], [0, 1]] as CbtPt[]).map(([u, j]): CbtPt => [u * r, v + 0.28 + j * r * 1.35]), (j) => (j === 0 ? CBT_PANE : two), 6, (j) => j === 0); }
    if (tb - ta - 2 * r > 1.6) for (let f = 0; f < Math.max(1, n - 1); f++) cbtTray(K, [ta + r * 0.7, tb - r * 0.7, o + 0.05, o + Math.min(1.3, r * 0.6)], y1 + 0.35 + f * fh, two, { green: f % 2 === 0, h: 0.8 });
  } else if (kind === 3) {
    const k = sbRound(w / 4.2, 2, 7), p = w / k, g = Math.min(2.3, p * 0.5), P: CbtPt[] = [[0.07, -K.d], [0.07, top - g]]; cbtEach(k, (i) => P.push([p * (i + 0.8), top], [Math.min(w - 0.07, p * (i + 1)), top - g])); P.push([w - 0.07, -K.d]);
    const y = cbtPoly(K, P, y1, up, fh, c, (H, y0, n, h, col, seed) => { if (seed % 6 === 0 && seed && H.L < 3) cbtGlassy(K, { sill: 0.3, head: 0.3 })(H, y0, n, h, two, seed); else skin(H, y0, n, h, col, seed); }); cbtFine(s, () => cbtDeck(F, P, y1 + 0.3, shade(c, 0.5), -1));
    cbtSlab(K, [[0, -K.d], [0, F.high], [w, F.high], [w, -K.d]], y + 0.02, y + 0.34, trim, { lit: true }); const m = Math.min(w * 0.4, 7), v = cbtGlow(K, [w * 0.12 + 0.2, w * 0.12 + 0.2 + m, -d * 0.62, -d * 0.22], y + 0.34, 2.5, two, 0.5); cbtFlag(K, w * 0.12 + 1, -d * 0.4, v, 3, two); cbtRoom(K, w - 3.4, w - 0.8, -d * 0.8, -d * 0.45, y + 0.34);
  } else if (kind === 4) {
    const { a, z, rest } = cbtPlace(K, 19), x = Math.min(2.2, (z - a) * 0.16), n = up, P: CbtPt[] = [[a, -K.d], [a, -0.6], [a + x, -0.05], [z, -d * 0.48], [z, -K.d]], y = cbtPoly(K, P, y1, n, fh, c, skin); wing(rest, Math.max(1, up >> 1), up); cbtRim(K, P, y, 0.8, trim);
    const e = K.fl[0] === "street" ? -0.07 : K.fl[0] === "gap" ? -0.05 : 0.13, T: CbtR = [e, e + Math.max(0.9, x * 0.6), -d * 0.5, top], v = y + fh * 1.6; cbtBox(F, T, y1 + 0.03, v, two); cbtFine(s, () => { cbtLid(F, T, y1 + 0.04, shade(two, 0.5), -1); cbtEach(3, (i) => cbtBox(F, cbtGrow(T, 0.07), v - 0.9 - i * 0.7, v - 0.62 - i * 0.7, trim, "fr")); });
    cbtFine(s, () => { cbtPergola(K, [z - (z - a) * 0.4, z - 0.4, -2.3, -0.3], y1 + 0.02, 2.5, trim); }); cbtParasol(K, z - (z - a) * 0.52, -1, y1, 1, two); cbtGlow(K, [a + x + 1, a + x + 1 + Math.min(5, (z - a) * 0.35), -d * 0.8, -d * 0.45], y + 0.02, 2.4, two, 0.4);
  } else if (kind === 5) {
    const { a, z, rest } = cbtPlace(K, 17, M(5) < 0.5), n1 = Math.max(1, Math.round(up * 0.45)), n2 = Math.max(1, Math.round((up - n1) * 0.6)), n3 = Math.max(1, up - n1 - n2), oct = (e: number, k: number): CbtPt[] => { const l = a + e, r = z - e, f = -e * 0.55, g = -K.d + e * 0.3, x = Math.min(k, (r - l) * 0.3); return [[l, g], [l, f - x], [l + x, f], [r - x, f], [r, f - x], [r, g]]; };
    let y = y1; const e1 = (z - a) * 0.13; [[n1, 0.03, 1.4], [n2, e1, 1.8], [n3, e1 * 2.1, 1.9]].forEach(([n, e, k], i) => { const P = oct(e, k); y = cbtPoly(K, P, y + (i ? 0.02 : 0), n, fh, [c, c, lerpColor(c, two, 0.6)][i], skin, { seed: i * 9 }); cbtRim(K, P, y, 0.8, i === 2 ? trim : two); }); wing(rest, Math.max(1, n1 - 1), n1);
    const t = (a + z) / 2, o = -d * 0.42, r = cbtClamp((z - a) * 0.17, 1.3, 2.6); cbtRings(F, t, o, [[r, y + 0.02], [r, y + 1.9]], () => CBT_PANE, 8, () => true); cbtSlab(K, cbtNgon(t, o, r + 0.35), y + 1.9, y + 2.14, trim); cbtRings(F, t, o, ([[0.98, 0], [0.86, 0.46], [0.5, 0.86], [0, 1]] as CbtPt[]).map(([u, k]): CbtPt => [u * r, y + 2.14 + k * r * 1.1]), () => K.roof, 8); cbtVane(K, t, o, y + 2.1 + r * 1.1, 2);
  } else if (kind === 6) {
    const r = cbtClamp(Math.min(w * 0.3, d * 0.36), 2.8, 4.7), lo = Math.min(2, up - 1), A: CbtR = [0, w, -K.d, 0], y = cbtMass(K, A, y1, lo, fh, c, skin), t = K.fl[0] === "street" ? r + 0.7 : w / 2, o = -r - 0.8; cbtFlat(K, A, y, 0.9, trim); const D = cbtNgon(t, o, r), v = cbtPoly(K, D, y + 0.03, up - lo + 1, fh, lerpColor(c, two, 0.3), skin, { seed: 5 });
    cbtSlab(K, cbtNgon(t, o, r + 0.85), v, v + 0.28, trim, { lit: true, x: 0.02 }); cbtRings(F, t, o, [[r * 0.7, v + 0.28], [r * 0.7, v + 2.8]], () => CBT_PANE, 8, () => true); cbtRings(F, t, o, [[r * 0.98, v + 2.78], [r * 0.98, v + 3], [r * 0.62, v + 3 + r * 0.34], [0, v + 3 + r * 0.55]], (j) => (j ? K.roof : trim), 8); cbtFine(s, () => cbtRings(F, t, o, [[r * 0.68, v + 2.79], [r * 0.98, v + 2.78]], () => shade(trim, 0.7), 8)); cbtMast(K, t, o, v + 2.9 + r * 0.55, 3);
    if (w - t - r > 4.5) cbtFine(s, () => cbtPergola(K, [t + r + 0.8, w - 0.6, -d * 0.5, -0.7], y + 0.03, 2.4, trim));
  } else {
    const { a, z, rest } = cbtPlace(K, 21), m = (a + z) / 2, h = Math.min(4, (z - a) * 0.27), N = 7, bow = (e: number, top2: number): CbtPt[] => [[a + e, -K.d + e], ...Array.from({ length: N + 1 }, (_, i): CbtPt => { const u = -1 + 2 * i / N; return [m + (m - a - e) * u, top2 - h * u * u]; }), [z - e, -K.d + e]], P = bow(0.03, top - 0.05), y = cbtPoly(K, P, y1, up, fh, c, skin); wing(rest, Math.max(1, up - 2), up); cbtFine(s, () => cbtDeck(F, P, y1 + 0.3, shade(c, 0.5), -1));
    cbtRim(K, P, y, 0.7, trim); const Q = bow(0.7, top - 0.9), v = y + 2.9; for (let i = 0; i <= N; i++) { const [t, o] = Q[i + 1]; cbtColumn(F, cbtClamp(t, a + 1, z - 1), o - 0.25, y + 0.02, v, 0.13, trim, false); } cbtSlab(K, Q, v, v + 0.3, two, { lit: true, top: trim }); cbtGlow(K, [m - (z - a) * 0.22, m + (z - a) * 0.22, -d * 0.75, -d * 0.4], y + 0.02, 2.6, two, 0);
  }
};

// ---- 1888 to 1940: tiled hotels -----------------------------------------------------------------------------------
// Hotels in glazed tile or painted iron, with glazed galleries for the view. Its model picks galleries between two capped pavilions; a winter garden under a glass roof; a turret of glass on the corner; a great
// round gable over loggias; two wings and a court; rooms that step down to one side; a row of small gables; or a tall gallery tower between low wings.
export const cbtHotel: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = (0.1 * M(2) + 3.25), A: CbtR = [0, w, -K.d, 0], trim = K.white, two = K.two, iron = K.mat === "board", pat = Mi(4, 5);
  const T0 = { win: CBT_SIX, pitch: 2.6, pat, two }, skin = (q: Partial<CbtTile> = {}): CbtSkin => (iron ? cbtWalls(K, { win: CBT_SIX, pitch: 2.5, belt: two, corner: trim, ...q }) : cbtTiles(K, { ...T0, corner: trim, ...q })), glass = cbtGlazed(K, two);
  const y1 = cbtGround(K, { gh: 4.3, win: CBT_STONE, tall: true, cols: cbtCols(w, { win: CBT_STONE, pitch: 2.8 }), back: iron ? undefined : two, corner: trim, band: b.shop ? two : undefined, post: "wood" });
  if (kind === 0) {
    const x = cbtClamp(w * 0.26, 3, 5.4), L: CbtR = [0, x, -K.d, 0], R: CbtR = [w - x, w, -K.d + 0.05, -0.03], B: CbtR = [x, w - x, -K.d + 0.1, -0.7], n = Math.max(1, up - 1), lo = y1 + n * fh, y = cbtMass(K, L, y1, up, fh, c, skin(), { r: lo - 0.1 }); cbtMass(K, R, y1, up, fh, c, skin(), { l: lo - 0.1, seed: 9 }); const v = cbtMass(K, B, y1, n, fh, two, glass, { seed: 5 });
    for (const Q of [L, R]) cbtCap(K, Q, y, Math.min(5.5, x), "bell", K.roof, 0.5); cbtGlassRoof(K, [x + 0.05, w - x - 0.05, -d * 0.7, -0.75], v, 1.9, "arc", trim); cbtLid(F, B, v + 0.01, K.deck);
  } else if (kind === 1) {
    const n = Math.max(1, up - 1), y = cbtMass(K, A, y1, n, fh, c, skin()); sbBar(F, 0, w, y - 0.3, y, 0.4, trim); cbtLid(F, A, y + 0.01, K.deck); const Q: CbtR = [0.3, w - 0.3, -K.d + 0.3, -0.5]; cbtGlassRoof(K, Q, y + 0.02, Math.min(5, d * 0.38), M(5) < 0.5 ? "round" : "gambrel", trim);
    for (const u of w > 15 ? [0.27, 0.73] : [0.5]) { const t = w * u, x = Math.min(2.1, w * 0.13), G: CbtR = [t - x, t + x, -d * 0.35, -0.3]; const v = cbtMass(K, G, y + 0.03, 1, 2.9, c, skin({ n: 1, pat: 0 }), { l: y, r: y, seed: 9 }); cbtCross(K, G, v, x * 1.1, { side: 0.25, eave: 0.36, end: two, shape: "round" }); }
  } else if (kind === 2) {
    const r = cbtClamp(w * 0.15, 1.7, 2.8), n = Math.max(1, up), x = r * 1.35, P: CbtPt[] = [[0, -K.d], [0, -x], [x, -x], [x, 0], [w, 0], [w, -K.d]], y = cbtPoly(K, P, y1, n, fh, c, skin({ corner: undefined })), t = Math.max(r + 0.12, x * 0.8), o = 0.3 - r * Math.cos(Math.PI / 8); cbtMansard(K, [x + 0.1, w, -K.d + 0.05, -0.05], y + 0.02, 2.8, 1.2, 2);
    const v = cbtPoly(K, cbtNgon(t, o, r), y1 + 0.03, n + 1, fh, two, cbtGlazed(K, two)); cbtRings(F, t, o, [[r + 0.36, v], [r + 0.36, v + 0.24], [r * 0.86, v + r * 0.5], [r * 0.7, v + r * 1.1], [r * 0.24, v + r * 1.7], [0, v + r * 2.5]], (j) => (j ? K.roof : trim), 8); cbtFine(s, () => cbtRings(F, t, o, [[r * 0.96, v - 0.004], [r + 0.36, v]], () => CBT_AMBER, 8)); cbtVane(K, t, o, v + r * 2.3, 1.8);
    const k = sbRound((w - x) / 4, 1, 5); cbtEach(k, (i) => cbtDormer(K, x + 0.1 + (w - x) * (i + 0.5) / k, 1.5, -0.35, y + 0.5, 1.5, 1.5, { kind: "round", wall: two, cell: i }));
  } else if (kind === 3) {
    const m = Math.min(w * 0.56, 11), t = (w - m) / 2, n = up, H: CbtR = [t, w - t, -K.d, Math.min(0.3, F.high - 0.5)], lo = Math.max(1, up - 1), v = y1 + lo * fh; const y = cbtMass(K, H, y1, n, fh, c, skin({ corner: trim }), { l: v, r: v }); cbtFine(s, () => cbtLid(F, H, y1 + 0.012, shade(c, 0.5), -1));
    for (const [i, Q] of ([[0, t, -K.d + 0.05, -1.5], [w - t, w, -K.d + 0.09, -1.53]] as CbtR[]).entries()) { cbtMass(K, Q, y1, lo, fh, lerpColor(c, two, 0.6), cbtWalls(K, { win: CBT_ROUND, pitch: 2.2 }), { seed: 9 + i }); if (Q[1] - Q[0] > 1.2) { cbtGallery(K, Q[0] + (i ? 0.02 : 0), Q[1] - (i ? 0 : 0.02), Q[3], -0.02, y1, lo, fh, { posts: sbRound(t / 2.2, 2, 5), r: 0.15, arch: true, c: trim }); cbtLong(K, [Q[0], Q[1], -K.d + 0.12, 0], v, 1.7, { at: 0.8, side: 0, eave: 0.4 }); } }
    cbtCross(K, H, y, m * 0.44, { shape: "round", side: 0.12, eave: 0.34, rake: 0.55, end: two }); const e = H[3] + 0.365; cbtArch(K, F, w / 2 - m * 0.2, w / 2 + m * 0.2, y + 0.5, y + 1, m * 0.2, { o: e, keep: true, n: 4 }); cbtVane(K, w / 2, -0.4, y + m * 0.44 + 0.2, 2.2);
  } else if (kind === 4) {
    const x = w < 15 ? w * 0.4 : cbtClamp(w * 0.29, 4.2, 9), g = Math.min(4.4, d * 0.34), one = w < 15, L: CbtR = [0, x, -K.d, 0], R: CbtR = [w - x, w, -K.d + 0.05, -0.03], z = one ? w : w - x, B: CbtR = [x, z, -K.d + 0.1, -g], y = cbtMass(K, L, y1, up, fh, c, skin(), { r: y1 }), h = Math.min(3, x * 0.42);
    cbtHip(K, L, y, h, K.roof, { eave: 0.6 }); if (!one) { cbtMass(K, R, y1, Math.max(1, up - (M(6) < 0.5 ? 1 : 0)), fh, c, skin(), { l: y1, seed: 9 }); cbtHip(K, R, y1 + Math.max(1, up - (M(6) < 0.5 ? 1 : 0)) * fh, h, K.roof, { eave: 0.6 }); } const n = Math.max(1, up - 1), v = cbtMass(K, B, y1, n, fh, two, glass, { r: one ? undefined : y1, seed: 5 }); cbtFlat(K, B, v, 0.9, trim);
    cbtFine(s, () => cbtPergola(K, [x + 0.3, z - 0.3, -g + 0.1, -0.2], y1 + 0.02, 2.5, trim)); cbtTray(K, [x + 0.02, z - 0.02, -0.5, -0.02], y1 + 0.32, two, { h: 0.6 }); cbtGlow(K, [x + 0.4, Math.min(z - 0.4, x + 5), -d * 0.85, -g - 1.2], v + 0.03, 2.3, two, 0.3);
  } else if (kind === 5) {
    const k = w > 24 ? 4 : 3, S = Array.from({ length: k }, (_, i): CbtSeg => ({ t0: w * i / k, t1: w * (i + 1) / k, n: Math.max(1, up - Math.round(i * Math.max(1, up / k))), c: i % 2 ? lerpColor(c, two, 0.75) : c })); cbtRow(K, y1, S, fh, () => skin(), (P, y, i) => {
      if (!i) { cbtHip(K, P, y, 2.4, K.roof, { eave: 0.55 }); cbtGlow(K, [(P[0] + P[1]) / 2 - 1.3, (P[0] + P[1]) / 2 + 1.3, -d * 0.5 - 1.2, -d * 0.5 + 1.2], y + 2.1, 2, two, 0.3); return; }
      cbtFlat(K, P, y, 0.9, trim); const Q: CbtR = [P[0] + 0.03, P[1] - 1, -K.d + 0.5, -d * 0.45]; if (i % 2) cbtGlassRoof(K, Q, y + 0.03, 2, "arc", trim); else cbtPergola(K, [P[0] + 0.4, P[1] - 0.5, -d * 0.6, -0.6], y + 0.03, 2.5, trim); cbtParasol(K, P[1] - 1.2, -1.6, y, 1, two); });
  } else if (kind === 6) {
    const k = sbRound(w / 4.6, 2, 7), p = w / k, S = Array.from({ length: k }, (_, i): CbtSeg => ({ t0: p * i, t1: p * (i + 1), n: Math.max(1, up - Math.floor(M(20 + i) * 2.4) + (i === k >> 1 ? 1 : 0)), c: K.pop[i % 3] })); S.forEach((g, i) => { if (i && g.n === S[i - 1].n) g.n = g.n > 1 ? g.n - 1 : g.n + 1; });
    cbtRow(K, y1, S, fh, (i) => (i % 2 ? skin({ pitch: 2.2 }) : cbtWalls(K, { win: CBT_SIX, pitch: 2.2, belt: trim })), (P, y, i) => { if (i === k >> 1) { cbtLid(F, P, y + 0.004, K.deck); cbtGlow(K, cbtGrow(P, -0.25), y + 0.01, 2.6, trim, 0.5); } else cbtCross(K, P, y, p * (0.5 + 0.2 * (i % 2)), { side: 0, eave: 0.36 - 0.04 * (i % 2), end: P[0] < 0.1 ? two : shade(S[i].c!, 0.9), shape: i % 3 === 1 ? "round" : "gable" }); });
  } else {
    const m = cbtClamp(w * 0.36, 4.4, 8), t = (w - m) / 2, n = Math.max(1, Math.round(up * 0.5)), H: CbtR = [t, w - t, -K.d, Math.min(0.4, F.high - 0.4)], v = y1 + n * fh, y = cbtMass(K, H, y1, up, fh, two, glass, { l: v, r: v }); cbtFine(s, () => cbtLid(F, H, y1 + 0.012, shade(c, 0.5), -1));
    for (const [i, Q] of ([[0, t, -K.d + 0.05, 0], [w - t, w, -K.d + 0.09, -0.03]] as CbtR[]).entries()) { cbtMass(K, Q, y1, n, fh, c, skin({ pitch: 2.4 }), { seed: 9 + i }); cbtLong(K, Q, v, Math.min(3, d * 0.22), { side: 0, eave: 0.45 }); }
    cbtSlab(K, cbtBox4(cbtGrow(H, 0.5)), y, y + 0.28, trim, { lit: true, x: 0.02 }); cbtRailing(K, cbtGrow(H, 0.05, -0.2), y + 0.28, 0.9); const P = cbtGrow(H, -m * 0.2, -d * 0.24), z = cbtGlow(K, P, y + 0.29, 2.5, trim, 0.4); cbtCap(K, P, z, 2.4, "pyramid", K.roof, 0.3);
  }
};

// ---- 1950 to 1988: terraces over the bay --------------------------------------------------------------------------
// Concrete flats whose terraces are planted. Its model picks floors that step back from the street; floors that climb to one side; bowed trays, wide and narrow in turn; zigzag trays; a valley between two peaks;
// blocks that lean out one over another beside a lift tower with a disc; or a pyramid with a parasol roof.
export const cbtTerraces: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = (0.1 * M(2) + 3.05), trim = K.white, two = K.two, out = F.high - 0.06, glass = cbtBands(K, { mat: "plain", m: 0.3, sill: 0.3 }), ends = cbtBands(K, { mat: "plain", m: 1.2 });
  const y1 = cbtGround(K, { gh: 4.1, win: CBT_PLATE, cols: cbtCols(w, { win: CBT_PLATE, pitch: 3.8 }), band: two, pc: trim }), wall = lerpColor(c, two, 0.55);
  if (kind === 0) {
    const st = Math.min(1.25, (d - 5.4) / up); let y = y1; cbtEach(up, (f) => { const o = -st * f, P: CbtR = [0.03 * (f % 2), w - 0.03 * (f % 2), -K.d + 0.03 * (f % 2), o - 1.35]; cbtMass(K, P, y + (f ? 0.02 : 0), 1, fh - 0.02, f % 3 === 2 ? wall : c, glass, { seed: f * 5 }); cbtTray(K, [0.05, w - 0.05, o - 1.36, Math.min(0.5, out) + o], y + (f ? 0.34 : 0.32), f % 2 ? trim : c, { h: 0.72 }); y += fh; });
    const x = cbtClamp(w * 0.16, 2, 3), t = w * (0.2 + 0.5 * M(5)); cbtLid(F, [0, w, -K.d, -st * (up - 1) - 1.36], y + 0.02, K.deck); cbtBox(F, [t, t + x, -K.d + 0.2, -K.d + 3.2], y, y + 3, two); cbtFine(s, () => cbtSlab(K, cbtBox4([t - 0.3, t + x + 2.4, -K.d + 0.1, -K.d + 3.6]), y + 3, y + 3.2, trim, { lit: true }));
  } else if (kind === 1) {
    const x = cbtClamp(w * 0.24, 2.6, 5), st = (w - x - 2) / Math.max(1, up - 1); cbtEach(up, (f) => { const y = y1 + f * fh, z = w - st * f, P: CbtR = [0.03 * (f % 2), z, -K.d + 0.03 * (f % 2), -1.2]; cbtMass(K, P, y + (f ? 0.02 : 0), 1, fh - 0.02, c, glass, { r: y, seed: f * 5 }); cbtTray(K, [0.05, z - 0.02, -1.21, -0.03 - 0.03 * (f % 2)], y + 0.34, f % 2 ? two : trim, { h: 0.72, green: f % 2 === 0 }); if (f < up) { const q = f ? z + st : w; if (f && q - z > 0.8) { cbtLid(F, [z, q, -K.d, 0], y + 0.03, K.deck); cbtFine(s, () => { cbtLid(F, [z, q, -1.2, 0], y + 0.02, shade(K.deck, 0.6), -1); cbtBox(F, [q - 0.62, q - 0.1, -K.d + 0.3, -0.3], y + 0.03, y + 0.95, CBT_LEAF, "fblrt"); }); } } });
    const y = y1 + up * fh, T: CbtR = [0.4, x, -d * 0.72, -d * 0.3]; cbtLid(F, [0, w - st * (up - 1), -K.d, -1.2], y + 0.01, K.deck); cbtBox(F, T, y, y + 3.4, two); cbtSlab(K, cbtNgon((T[0] + T[1]) / 2, (T[2] + T[3]) / 2, x * 0.95), y + 3.4, y + 3.7, trim, { lit: true });
  } else if (kind === 2 || kind === 3) {
    const { a, z, rest } = cbtPlace(K, kind === 2 ? 19 : 42), B: CbtR = [a, z, -K.d, -2.1], y = cbtMass(K, B, y1, up, fh, wall, glass, { r: z < w ? y1 : undefined }), m = (a + z) / 2, h = (z - a) / 2; cbtLid(F, B, y + 0.01, K.deck);
    rest.forEach(([p, q]) => { const n = Math.max(1, up >> 1), Q: CbtR = [p, q, -K.d + 0.05, -0.4], v = cbtMass(K, Q, y1, n, fh, c, cbtScreen(K, { c: trim, out: 0.4 }), { seed: 40 }); cbtFlat(K, Q, v, 0.8, trim); cbtFine(s, () => cbtPergola(K, [p + 0.5, q - 0.5, -d * 0.6, -1], v + 0.03, 2.4, two)); });
    cbtEach(up + 1, (f) => {
      const v = y1 + f * fh, big = f % 2 === 0, k = sbRound((z - a) / 6, 2, 5), p = (z - a - 0.1) / k; let P: CbtPt[];
      if (kind === 2) { const u = h * (big ? 0.98 : 0.74); P = [[m - u, -2.12], [m - u, big ? -1.5 : -1.8], [m - u * 0.62, big ? 0.1 : -0.7], [m, big ? out : -0.1], [m + u * 0.62, big ? 0.1 : -0.7], [m + u, big ? -1.5 : -1.8], [m + u, -2.12]]; } else { P = [[a + 0.05, -2.12], [a + 0.05, big ? -1.4 : 0.1]]; cbtEach(k, (i) => { P.push([a + 0.05 + p * (i + 0.5), big ? 0.35 : -1.3], [a + 0.05 + p * (i + 1), big ? -1.4 : 0.1]); }); P.push([z - 0.05, -2.12]); }
      if (f === up) { cbtSlab(K, P, v + 0.02, v + 0.3, trim, { lit: true }); return; } cbtShelf(K, P, v + 0.05, v + 1.05, big ? trim : f % 4 === 1 ? two : c, 0.32);
    });
    const v = cbtGlow(K, kind === 2 ? [m - h * 0.45, m + h * 0.45, -d * 0.75, -d * 0.35] : [a + 1, a + 1 + Math.min(6, (z - a) * 0.4), -d * 0.75, -d * 0.35], y + 0.3, 2.5, two, kind === 2 ? 0 : 0.4); if (kind === 2) cbtSlab(K, cbtNgon(m, -d * 0.55, Math.min(h * 0.75, d * 0.34), 10), v, v + 0.26, trim, { lit: true }); else cbtRoom(K, z - 3.6, z - 1, -d * 0.8, -d * 0.45, y + 0.02);
  } else if (kind === 4) {
    const k = w > 27 ? 7 : 5, H = k === 7 ? [1, 0.72, 0.42, 0.18, 0.36, 0.6, 0.84] : [1, 0.62, 0.22, 0.5, 0.8], S = H.map((u, i): CbtSeg => ({ t0: w * i / k, t1: w * (i + 1) / k, n: Math.max(1, Math.round(up * u)), c: i % 2 ? c : lerpColor(c, trim, 0.3) }));
    cbtRow(K, y1, S, fh, () => cbtBands(K, { mat: "plain", m: 0.35, sill: 0.35 }), (P, y, i) => {
      const n = S[i].n; cbtEach(n, (f) => { if (f % (up > 6 ? 3 : 2) === i % 2) cbtTray(K, [P[0] + 0.08, P[1] - 0.08, P[3] - 0.02, P[3] + Math.min(0.75, out - P[3])], y1 + f * fh + 0.33, (i + f) % 3 ? trim : two, { h: 0.72, green: f === n - 1 }); }); cbtFlat(K, P, y, 0.8, i % 2 ? trim : c);
      if (i === 0) { cbtGlow(K, [P[0] + 0.3, P[1] - 0.1, -d * 0.7, -d * 0.3], y + 0.03, 2.5, two, 0.4); } else cbtBox(F, [P[0] + 0.3, P[1] - 0.3, -1.15 + P[3], -0.3 + P[3]], y + 0.3, y + 1.15, CBT_LEAF, "fbt"); if (i % 2 === 0 && i) cbtParasol(K, (P[0] + P[1]) / 2, -d * 0.4, y, 1.1, two); });
  } else if (kind === 5) {
    const x = cbtClamp(w * 0.2, 2.6, 4), k = Math.max(2, Math.round(up / 2)), g = Math.min(3.2, d * 0.24), T: CbtR = [0.1, x, -K.d + 0.04, -g - 0.3], top = y1 + up * fh; let f0 = 0;
    cbtEach(k, (i) => { const n = Math.round(up * (i + 1) / k) - f0; if (n < 1) return; const o = -g + (g + Math.min(0.6, out)) * i / Math.max(1, k - 1), P: CbtR = [x + 0.02 * i, w - 0.03 * (i % 2), -K.d + 0.03 * i, o], y = y1 + f0 * fh; cbtMass(K, P, y + (i ? 0.01 : 0), n, fh - 0.01, i % 2 ? two : c, cbtBands(K, { mat: "plain", m: 0.4, sill: 0.75 }), { l: y, seed: i * 7 }); if (i) cbtFine(s, () => cbtWarm(F, [P[0], P[1], P[3] - g, P[3]], y - 0.004)); f0 += n; });
    cbtFlat(K, [x + 0.12, w - 0.05, -K.d + 0.2, Math.min(0.6, out) - 0.04], top, 0.8, trim); cbtBox(F, T, y1, top + 4, c); cbtMosaic(cbtSide(K, T, 0), 0.3, x - 0.4, y1 + 0.4, top + 3.6, Mi(5, 6), [trim, two, K.three, shade(two, 0.6)], M); const t = Math.max((T[0] + T[1]) / 2, x * 0.62 + 0.12), o = -d * 0.55; cbtSlab(K, cbtNgon(t, o, x * 1.05, 10), top + 4, top + 4.3, two, { lit: true }); cbtRings(F, t, o, [[x * 0.62, top + 4.3], [x * 0.62, top + 6.2]], () => CBT_PANE, 8, () => true); cbtSlab(K, cbtNgon(t, o, x * 0.85, 10), top + 6.2, top + 6.45, trim);
  } else {
    const st = Math.min((w - 3.6) / 2 / up, 2.4), bk = Math.min(0.5, d * 0.25 / up); let y = y1; cbtEach(up, (f) => { const P: CbtR = [st * f, w - st * f, -K.d + 0.03 * (f % 2), -1.1 - bk * f]; cbtMass(K, P, y + (f ? 0.02 : 0), 1, fh - 0.02, f % 2 ? wall : c, f ? glass : ends, { l: y, r: y, seed: f * 5 }); cbtTray(K, [Math.max(0.05, P[0] - st * 0.7), Math.min(w - 0.05, P[1] + st * 0.7), P[3] - 0.01, P[3] + 1.05], y + 0.34, f % 3 === 1 ? two : trim, { h: 0.72, green: f % 2 === 0 });
      if (f) { for (const [p, q] of [[P[0] - st, P[0]], [P[1], P[1] + st]]) { cbtLid(F, [p, q, -K.d, P[3] + bk], y + 0.03, K.deck); if (st > 0.8) cbtFine(s, () => cbtBox(F, [p + 0.15, p + 0.6 + (st - 0.8) * 0.3, -K.d + 0.4, P[3] - 0.2], y + 0.03, y + 0.9, CBT_LEAF, "flrt")); } } y += fh; });
    const P: CbtR = [st * (up - 1), w - st * (up - 1), -K.d, -1.1 - bk * (up - 1)], m = w / 2, r = cbtClamp((P[1] - P[0]) * 0.55, 2, 4.2); cbtLid(F, P, y + 0.01, K.deck); cbtGlow(K, [m - r * 0.55, m + r * 0.55, -d * 0.72, -d * 0.36], y + 0.02, 2.5, two, 0); cbtRings(F, m, -d * 0.54, [[r, y + 2.55], [r, y + 2.8], [0.2, y + 3.9]], (j) => (j ? two : trim), 8); cbtFine(s, () => cbtRings(F, m, -d * 0.54, [[0.2, y + 3.2], [r, y + 2.55]], () => CBT_AMBER, 8));
  }
};

// ---- 1954 to 1986: mosaic towers ----------------------------------------------------------------------------------
// Slabs and points of concrete that carry a picture in tile as tall as themselves, made to be seen from the ships. Its model picks a slab with its picture down one end and a butterfly canopy; a point tower with the
// picture up its middle; a crate of sun shelves beside a taller lift tower of tile; two slabs with a tiled shaft between; a bent slab under a round restaurant; a six-sided tower; or floors whose
// boards make one great wave, under a row of small vaults.
export const cbtMosaics: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = (0.1 * M(2) + 3.15), trim = K.white, two = K.two, out = F.high - 0.06, pic = Mi(4, 6);
  const paints = [M(5) < 0.5 ? trim : lerpColor(K.dark, two, 0.25), two, K.three, lerpColor(two, trim, 0.55), lerpColor(K.three, 0xe8b040, 0.4), shade(two, 0.62)], sheet = b.mat === "tile" ? lerpColor(c, trim, 0.35) : c, bands = cbtBands(K, { mat: "plain", m: 0.25, sill: 0.85, pier: 5.4, pc: trim });
  const y1 = cbtGround(K, { gh: 4.3, win: CBT_PLATE, cols: cbtCols(w, { win: CBT_PLATE, pitch: 3.8 }), band: two, pc: trim }), top = y1 + up * fh;
  const low = (R: [number, number][], n: number, mos = true) => R.forEach(([p, q], i) => { const Q: CbtR = [p, q, -K.d + 0.05 + 0.03 * i, 0], v = cbtMass(K, Q, y1, n, fh, sheet, mos && q - p > 3 ? cbtPicture(K, pic + 1, paints, 0.5) : bands, { l: p > 0 ? y1 : undefined, r: q < w ? y1 : undefined, seed: 30 }); cbtFlat(K, Q, v, 0.7, trim); });
  const canopy = (P: CbtR, y: number) => { const m = (P[0] + P[1]) / 2, v = y + 2.6, E = cbtFit(K, cbtGrow(P, 0.2, 0.1)); for (const t of cbtSpread(P[1] - P[0], 4, 0.8)) for (const o of [P[2] + 1, P[3] - 0.7]) cbtFine(s, () => cbtColumn(F, P[0] + t, o, y, v + 0.6, 0.12, trim, false)); for (const [p, k] of [[E[0], -1], [E[1], 1]]) { sbSlope(F, [m, E[3], v], [p, E[3], v + 1.5], [p, E[2], v + 1.5], [m, E[2], v], [-k * 0.4, 0, 1], trim); sbSlope(F, [m, E[3], v - 0.22], [p, E[3], v + 1.28], [p, E[2], v + 1.28], [m, E[2], v - 0.22], [k * 0.4, 0, -1], shade(two, 0.8)); sbSlope(F, [m, E[3], v - 0.22], [p, E[3], v + 1.28], [p, E[3], v + 1.5], [m, E[3], v], [0, 1, 0], two); cbtFine(s, () => { sbSlope(F, [m, E[2], v - 0.22], [p, E[2], v + 1.28], [p, E[2], v + 1.5], [m, E[2], v], [0, -1, 0], two); sbSlope(F, [p, E[2], v + 1.28], [p, E[3], v + 1.28], [p, E[3], v + 1.5], [p, E[2], v + 1.5], [k, 0, 0], two); }); } };
  if (kind === 0) {
    const x = cbtClamp(w * 0.32, 3.4, 9), P: CbtR = [0, w, -K.d, 0], y = cbtMass(K, P, y1, up, fh, sheet, cbtPicture(K, pic, paints, 0, x)); cbtFlat(K, P, y, 0.6, trim); canopy([x * 0.4, w - 0.5, -d * 0.8, -1], y + 0.03);
  } else if (kind === 1) {
    const { a, z, rest } = cbtPlace(K, 15, M(6) < 0.6), P: CbtR = [a + (a ? 0 : 0.02), z - 0.02, -K.d, -0.4], x = (z - a) * 0.36, L = z - a, n = Math.max(1, Math.min(2, up - 3)), y = cbtMass(K, P, y1, up, fh, sheet, (H, y0, m, h, col, seed) => { if (!cbtFull(K, H) || H.which) { bands(H, y0, m, h, col, seed); return; } cbtBands(K, { mat: "plain", m: 0.25, sill: 0.85 })(H, y0, m, h, col, seed); cbtMosaic(H, L / 2 - x / 2, L / 2 + x / 2, y0, y0 + m * h, pic, paints, M, 0.06); }, { l: a > 0 ? y1 + n * fh : undefined, r: z < w ? y1 + n * fh : undefined }); low(rest, n, false); cbtLid(F, P, y + 0.01, K.deck);
    const v = cbtGlow(K, cbtGrow(P, -1.5), y + 0.02, 2.6, trim, 0); cbtSlab(K, cbtBox4(cbtGrow(P, 0.55, 0.3)), v, v + 0.34, two, { lit: true, x: 0.02 }); cbtMast(K, (a + z) / 2, -d / 2, v + 0.34, 5);
  } else if (kind === 2) {
    const x = cbtClamp(w * 0.24, 2.9, 5), T: CbtR = [0.02, x, -d * 0.62, Math.min(0.3, out)], S: CbtR = [x, w, -K.d, -0.6], B: CbtR = [0.05, x + 0.05, -K.d + 0.05, -d * 0.62 + 0.1], n = Math.max(1, up - 1), y = cbtMass(K, S, y1, n, fh, sheet, cbtScreen(K, { c: trim, out: 1, pitch: w > 26 ? 3.4 : 2.6 }), { l: y1 + n * fh - 0.1 }); cbtMass(K, B, y1, n, fh, sheet, bands, { seed: 9 });
    cbtFlat(K, S, y, 0.8, trim); const v = cbtMass(K, T, y1 + 0.01, 1, top - y1 + 3.6, paints[0], (H, y0, _n, h, col) => { sbQ(H, 0, H.L, 0, y0, y0 + h, col); if (H.which === 0) cbtMosaic(H, 0.25, H.L - 0.25, y0 + 0.4, y0 + h - 0.4, pic, paints, M); else if (cbtFull(K, H)) cbtMosaic(H, 0.25, H.L - 0.25, y0 + 0.4, y0 + h - 0.4, 2, paints, M); }, { l: y1, r: y }); cbtSlab(K, cbtBox4(cbtGrow(T, 0.3)), v, v + 0.3, trim, { x: 0.02 }); cbtLid(F, B, y + 0.02, K.deck);
    cbtFine(s, () => cbtPergola(K, [x + 1, w - 1, -d * 0.7, -1.6], y + 0.03, 2.5, two));
  } else if (kind === 3) {
    const x = cbtClamp(w * 0.18, 2.6, 4), p = (w - x) * 0.55, L: CbtR = [0, p, -K.d, -0.3], R: CbtR = [p + x, w, -K.d + 0.05, -0.9], T: CbtR = [p, p + x, -d * 0.66, Math.min(0.25, out)], n = Math.max(1, Math.round(up * 0.66)), y = cbtMass(K, L, y1, up, fh, sheet, bands, { r: y1 }), v = cbtMass(K, R, y1, n, fh, lerpColor(sheet, two, 0.6), cbtScreen(K, { c: trim, out: 0.7 }), { l: y1, seed: 9 });
    cbtFlat(K, L, y, 0.7, trim); cbtFlat(K, R, v, 0.8, trim); const z = cbtMass(K, T, y1 + 0.01, 1, top - y1 + 2.4, paints[0], (H, y0, _n, h, col) => { sbQ(H, 0, H.L, 0, y0, y0 + h, col); if (H.which === 0) cbtMosaic(H, 0.2, H.L - 0.2, y0 + 0.3, y0 + h - 0.3, pic === 0 ? 2 : pic, paints, M); }, { l: y1, r: y1 }); cbtLid(F, T, z + 0.004, trim); cbtFine(s, () => cbtBox(F, [p + 0.05, p + x - 0.05, -K.d + 0.4, -d * 0.66 + 0.1], y1, v, sheet, "bt"));
    cbtGlow(K, [0.8, Math.max(3.4, p * 0.7), -d * 0.75, -d * 0.3], y + 0.03, 2.5, two, 0.6); cbtParasol(K, w - 2, -d * 0.4, v, 1.2, two); cbtParasol(K, w - 4.4, -d * 0.55, v, 1.2, K.three);
  } else if (kind === 4) {
    const { a, z, rest } = cbtPlace(K, 24), m = (a + z) / 2, g = Math.min(2.6, d * 0.2), N = 4, P: CbtPt[] = [[a + 0.02, -K.d], ...Array.from({ length: N + 1 }, (_, i): CbtPt => { const u = -1 + 2 * i / N; return [m + (m - a - 0.02) * u, -0.05 - g * (1 - u * u)]; }), [z - 0.02, -K.d]], y = cbtPoly(K, P, y1, up, fh, sheet, (H, y0, n, h, col, seed) => { if (!cbtFull(K, H)) { bands(H, y0, n, h, col, seed); return; } if (H.on > -0.5 || seed === 3 || seed === 12) cbtPicture(K, pic, paints, 1)(H, y0, n, h, col, seed); else cbtBands(K, { mat: "plain", m: 0.12, sill: 0.8, pier: 9, pc: trim })(H, y0, n, h, col, seed); });
    low(rest, Math.max(1, Math.min(3, up - 2))); cbtRim(K, P, y, 0.6, trim); const r = Math.min(4.4, (z - a) * 0.3), o = -d * 0.52; cbtFine(s, () => cbtRings(F, m, o, [[r * 0.4, y], [r * 0.4, y + 1.6]], () => trim, 8)); cbtRings(F, m, o, [[r * 0.55, y + 1.4], [r, y + 1.9], [r, y + 2.4]], () => two, 10); cbtRings(F, m, o, [[r * 0.94, y + 2.4], [r * 0.94, y + 4.2]], () => CBT_PANE, 10, () => true); cbtRings(F, m, o, [[r * 1.12, y + 4.18], [r * 1.12, y + 4.45], [0, y + 5.1]], (j) => (j ? trim : two), 10);
  } else if (kind === 5) {
    const { a, z, rest } = cbtPlace(K, 16, M(6) < 0.6), m = (a + z) / 2, h = (z - a) / 2 - 0.05, P: CbtPt[] = [[m - h * 0.62, -K.d], [m - h, -d / 2], [m - h * 0.5, Math.min(0.3, out)], [m + h * 0.5, Math.min(0.3, out)], [m + h, -d / 2], [m + h * 0.62, -K.d]]; cbtFine(s, () => cbtDeck(F, P, y1 + 0.3, shade(c, 0.5), -1));
    const y = cbtPoly(K, P, y1, up, fh, sheet, (H, y0, n, f, col, seed) => { if (seed === 6 || !cbtFull(K, H)) bands(H, y0, n, f, col, seed); else cbtPicture(K, seed === 3 ? pic : pic + 2, paints, 0.72)(H, y0, n, f, col, seed); }); low(rest, Math.max(1, Math.min(2, up - 3)), false); const Q = cbtSwell(P, 0.5);
    cbtFold(K, cbtKeep(K, Q), y + 0.02, 1.7, two, trim); cbtMast(K, m, -d / 2, y + 1.7, 6);
  } else {
    const P: CbtR = [0, w, -K.d, -0.5], y = cbtMass(K, P, y1, up, fh, sheet, cbtBands(K, { mat: "plain", m: 0.2, sill: 0.9 })), k = sbRound(w / 2.6, 4, 9), p = (w - 0.1) / k, e = Math.min(0.5, out) + 0.5, G = cbtSide(K, P, 0);
    cbtEach(up, (f) => { const v = y1 + f * fh + 0.02; const tone = (i: number) => { const u = (i + 0.5) / k, q = f - up * (0.42 + 0.22 * Math.sin(u * Math.PI * 2 * (w > 24 ? 1.6 : 1) + M(7) * 6)); return q < -up * 0.3 ? paints[5] : q < -0.4 ? two : q < up * 0.14 ? paints[3] : q < up * 0.34 ? paints[4] : trim; };
      for (let i = 0, j = 0; i < k; i = j) { while (j < k && tone(j) === tone(i)) j++; sbQ(G, 0.05 + p * i, 0.05 + p * j, e, v, v + 1.02, tone(i)); } cbtFine(s, () => { sbFlat(G, 0.05, w - 0.05, 0, e, v + 0.1, K.deck); sbFlat(G, 0.05, w - 0.05, 0, e, v, shade(trim, 0.6), -1); for (const [t, x] of [[0.05, -1], [w - 0.05, 1]]) sbWall(G, t, 0, t, e, x, 0, v, v + 1.02, trim); sbWall(G, 0.05, e - 0.08, w - 0.05, e - 0.08, 0, -1, v + 0.1, v + 1.02, shade(trim, 0.7)); }); });
    cbtLid(F, P, y + 0.01, K.deck); const q = sbRound(w / 3.4, 3, 8), g = (w - 0.2) / q; cbtEach(q, (i) => cbtVaultlet(K, 0.1 + g * i, 0.1 + g * (i + 1), -d * 0.8, Math.min(0.2, out - 0.1), y + 2.3, g * 0.36, i % 2 ? trim : two)); cbtGlow(K, [0.9, w - 0.9, -d * 0.7, -1.6], y + 0.02, 2.26, trim, 0);
  }
};

// ---- 1994 to 2023: lookout towers ---------------------------------------------------------------------------------
// Towers of glass and painted metal with a lit lookout on top. Its model picks boxes shifted one over another; a stack of turned blocks; a slim tower with a coloured box hung high on it; a wedge of glass; a pair
// joined by a bridge; a drum with a ring; a painted frame round a hole; or a heap of coloured cabins with a hut on stilts.
export const cbtLookout: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = (0.1 * M(2) + 3.2), trim = K.white, two = K.two, three = K.three, out = F.high - 0.06, metal = b.mat === "metal", dim = lerpColor(c, 0x33424c, 0.35);
  const y1 = cbtGround(K, { gh: 4.4, win: CBT_PLATE, c: metal ? undefined : lerpColor(c, 0xffffff, 0.2), cols: cbtCols(w, { win: CBT_PLATE, pitch: 3.6 }), band: two, pc: K.dark, mat: metal ? "board" : "plain" }), top = y1 + up * fh;
  const pane = cbtPanes(K), box = metal ? cbtBands(K, { mat: "board", m: 0.5, sill: 0.8 }) : pane, holes = cbtHoles(K);
  if (kind === 0) {
    const k = Math.max(2, sbRound(up / 2.2, 2, 5)), x = Math.min(2.6, w * 0.13), C = [c, two, trim, three, c]; let f0 = 0; cbtEach(k, (i) => { const n = Math.round(up * (i + 1) / k) - f0, l = i % 2 ? x : 0.1 * (i % 3), r = i % 2 ? 0.1 : x * (i ? 1 : 0), o = i ? (i % 2 ? Math.min(0.7, out) : -0.9) : -0.05, P: CbtR = [l + 0.02, w - r - 0.02, -K.d + 0.04 * i, o], y = y1 + f0 * fh; cbtMass(K, P, y + 0.03, n, fh - 0.03 / n, C[i], i % 2 ? holes : box, { l: y, r: y, seed: i * 7 }); cbtLid(F, P, y + n * fh + 0.01, K.deck); if (i) cbtFine(s, () => cbtWarm(F, P, y + 0.02)); f0 += n; });
    const L: CbtR = [w * 0.34, w * 0.86, -d * 0.7, -d * 0.2]; cbtGlow(K, L, top + 0.02, 3, K.dark, 0.6); cbtMast(K, w * 0.4, -d * 0.5, top + 3.2, 4);
  } else if (kind === 1) {
    const { a, z, rest } = cbtPlace(K, 16), m = (a + z) / 2, o = -d / 2, r = Math.min((z - a) / 2, d / 2), k = Math.max(3, sbRound(up / 1.6, 3, 7)); low(rest); let f0 = 0; cbtEach(k, (i) => { const n = Math.round(up * (i + 1) / k) - f0; if (n < 1) return; const q = Math.PI / 4 + (i - k / 2) * 0.2, sx = (z - a) / 2 / r, P = [0, 1, 2, 3].map((j): CbtPt => { const t = q + j * Math.PI / 2; return [m + Math.cos(t) * r * 1.16 * Math.min(1.25, sx), o + Math.sin(t) * r * 1.16]; }), Q = cbtKeep(K, P, 0.05).map(([t, e]): CbtPt => [cbtClamp(t, a + 0.05, z - 0.05), Math.max(e, -K.d + 0.05)]), y = y1 + f0 * fh; cbtPoly(K, Q, y + 0.03, n, fh - 0.03 / n, i % 2 ? two : c, i % 2 ? holes : pane, { seed: i * 5 }); cbtFine(s, () => cbtDeck(F, Q, y + 0.02, CBT_AMBER, -1, CBT_SHINE)); f0 += n; });
    cbtRings(F, m, o, [[r * 0.6, top + 0.02], [r * 0.6, top + 2.8]], () => CBT_PANE, 8, () => true); cbtSlab(K, cbtNgon(m, o, r * 0.82), top + 2.8, top + 3.1, trim, { lit: true });
  } else if (kind === 2) {
    const x = cbtClamp(w * 0.42, 5, 10), P: CbtR = [0.02, x, -K.d, -0.5], n = Math.max(2, up - 3), hi = Math.max(2, up - 3), y = cbtMass(K, P, y1, up, fh, dim, pane, { r: y1 }); cbtLid(F, P, y + 0.01, K.deck); const lo = Math.max(1, Math.min(2, n - 2)); { const Q: CbtR = [x, w, -K.d + 0.05, 0], v = cbtMass(K, Q, y1, lo, fh, c, box, { seed: 9 }); cbtFlat(K, Q, v, 0.9, trim); if (w - x > 3) { cbtFine(s, () => cbtPergola(K, [x + 0.6, w - 0.5, -d * 0.6, -0.8], v + 0.03, 2.4, two)); } }
    const B: CbtR = [x * 0.5, Math.min(w - 0.1, x + (w - x) * 0.72), -d * 0.8, Math.min(0.66, out)], v = y1 + hi * fh - fh * 0.5; cbtMass(K, B, v, 2, fh * 0.98, two, holes, { l: y1, r: y1, seed: 21 }); cbtBox(F, B, v - 0.02, v, two, "u"); cbtLid(F, B, v + 2 * fh * 0.98 + 0.01, K.deck); cbtFine(s, () => { cbtRailing(K, cbtGrow([Math.max(B[0], x + 0.1), B[1], B[2], B[3]], -0.1), v + 2 * fh * 0.98 + 0.02, 0.9); for (const t of [x + 0.3]) cbtStick(F, [t, v - 3], [Math.min(B[1] - 0.4, t + 3), v], 0.22, -1.2, K.dark, -1.42); });
    cbtGlow(K, cbtGrow(P, -0.7), y + 0.02, 3, K.dark, 0.7);
  } else if (kind === 3) {
    const { a, z, rest } = cbtPlace(K, 17), n = Math.max(2, up - 2), P: CbtR = [a + 0.02, z - 0.02, -K.d, -0.3], y = cbtMass(K, P, y1, n, fh, c, pane, { r: z < w ? y1 : undefined }); low(rest); const h = Math.min(3.6 * fh * 0.75, (z - a) * 0.62), O: CbtPt[] = [[P[0], y], [P[1], y], [P[1], y + 1.2], [P[0], y + h]];
    for (const [o, k] of [[P[3], 1], [P[2], -1]]) { sbSlope(F, [O[0][0], o, y], [O[1][0], o, y], [O[2][0], o, O[2][1]], [O[3][0], o, O[3][1]], [0, k, 0], c); if (k > 0) { cbtQuad(F, [P[0] + 0.5, o + 0.03, y + 0.5], [P[1] - 0.5, o + 0.03, y + 0.5], [P[1] - 0.5, o + 0.03, y + 0.95], [P[0] + 0.5, o + 0.03, y + h - 0.75], [0, 1, 0], CBT_PANE, CBT_LAMP); cbtFine(s, () => { const q = sbRound((z - a) / 1.8, 3, 9); for (let i = 1; i < q; i++) { const u = i / q, t = P[0] + 0.5 + (P[1] - P[0] - 1) * u; sbQ(F, t - 0.05, t + 0.05, o + 0.05, y + 0.5, y + h - 0.75 - (h - 1.7) * u, trim); } }); } }
    sbSlope(F, [P[0], P[3], y + h], [P[1], P[3], y + 1.2], [P[1], P[2], y + 1.2], [P[0], P[2], y + h], [0.5, 0, 1], two); sbSlope(F, [P[0], P[2], y], [P[0], P[3], y], [P[0], P[3], y + h], [P[0], P[2], y + h], [-1, 0, 0], two); sbSlope(F, [P[1], P[2], y], [P[1], P[3], y], [P[1], P[3], y + 1.2], [P[1], P[2], y + 1.2], [1, 0, 0], c);
    if (z - a > 7) { const x = (z - a) * 0.16; cbtMass(K, [a + x, a + 2 * x, -1, Math.min(0.5, out)], y1 + fh, n - 1, fh, two, holes, { l: y1, r: y1, seed: 9 }); cbtLid(F, [a + x, a + 2 * x, -1, Math.min(0.5, out)], y1 + n * fh + 0.01, trim); cbtFine(s, () => cbtLid(F, [a + x, a + 2 * x, -1, Math.min(0.5, out)], y1 + fh - 0.01, shade(two, 0.5), -1)); }
  } else if (kind === 4) {
    const g = cbtClamp(w * 0.2, 2.4, 7), x = (w - g) / 2, n = Math.max(2, up - 1 - Mi(5, 2)), L: CbtR = [0.02, x, -K.d, 0], R: CbtR = [x + g, w - 0.02, -K.d + 0.05, -0.5], y = cbtMass(K, L, y1, up, fh, c, pane, { r: y1 }), v = cbtMass(K, R, y1, n, fh, two, metal ? holes : box, { l: y1, seed: 9 }); cbtLid(F, L, y + 0.01, K.deck); cbtLid(F, R, v + 0.01, K.deck);
    const f = Math.max(1, n - 2), B: CbtR = [x - 0.03, x + g + 0.03, -d * 0.7, -1.4], u = y1 + f * fh + 0.4, q = cbtGlow(K, B, u, 2.6, trim, 0); cbtBox(F, cbtGrow(B, 0, 0.12), u - 0.3, u, trim, "fbt"); cbtFine(s, () => cbtLid(F, cbtGrow(B, 0, 0.12), u - 0.3, shade(trim, 0.6), -1)); cbtLid(F, cbtGrow(B, 0, 0.1), q - 0.2, two);
    cbtGlow(K, cbtGrow(L, -0.6, -1.6), y + 0.02, 2.8, K.dark, 0.9); cbtFlat(K, R, v + 0.02, 0.9, trim); cbtParasol(K, w - x / 2, -d * 0.35, v, 1.2, three); cbtFine(s, () => cbtBox(F, [x + 0.3, x + g - 0.3, -2, -1.4], y1 + 0.02, y1 + 0.8, CBT_LEAF));
  } else if (kind === 5) {
    const { a, z, rest } = cbtPlace(K, 13.6), m = (a + z) / 2, r = Math.min((z - a) / 2 - 0.1, d / 2 - 0.1), o = Math.min(0.2, out) - r * Math.cos(Math.PI / 12), N = 12; low(rest); const y = cbtPoly(K, cbtNgon(m, o, r, N), y1 + 0.02, up, fh, c, pane);
    if (z === w && a === 0 && (z - a) / 2 - r > 0.6) cbtLid(F, [0, w, -K.d, 0], y1 + 0.012, K.deck); for (let i = 0; i <= 6; i++) { const g = Math.PI * i / 6, t = m + Math.cos(g) * r * 0.97, e = o + Math.sin(g) * r * 0.97; cbtBox(F, [t - 0.14, t + 0.14, e - 0.3, e + 0.16], y1 + 0.02, y + 1, i % 2 ? two : trim, "flr"); }
    cbtRings(F, m, o, [[r * 0.72, y + 0.02], [r * 0.72, y + 3]], () => CBT_PANE, 10, () => true); cbtSlab(K, cbtNgon(m, o, r + 0.7, N), y + 3, y + 3.35, two, { lit: true, x: 0.02 }); cbtRings(F, m, o, [[r * 0.42, y + 3.35], [r * 0.42, y + 4.6], [0, y + 5.1]], () => trim, 8); cbtMast(K, m, o, y + 5, 4);
  } else if (kind === 6) {
    const x = cbtClamp(w * 0.13, 1, 2.4), th = 0.9, lo = Math.max(1, Math.round(up * 0.34)), gap = up > 5 ? 2 : 1, hi = up - lo - gap, P: CbtR = [x, w - x, -K.d + 0.1, -0.9], y = cbtMass(K, P, y1, lo, fh, c, pane), v = y + gap * fh, H: CbtR = [0.02, w - 0.02, -K.d, Math.min(0.4, out)];
    cbtBox(F, [H[0], x, H[2], H[3]], y1 + 0.02, top + th, two, "fblr"); cbtBox(F, [w - x, H[1], H[2], H[3]], y1 + 0.02, top + th, two, "fblr"); cbtBox(F, [x, w - x, H[2] + 0.03, H[3] - 0.03], top, top + th - 0.02, two, "fb"); cbtLid(F, H, top + th, shade(two, 1.08)); cbtFine(s, () => { cbtLid(F, [0.02, x, 0, H[3]], y1 + 0.02, shade(two, 0.5), -1); cbtLid(F, [w - x, w - 0.02, 0, H[3]], y1 + 0.02, shade(two, 0.5), -1); cbtWarm(F, [x, w - x, -0.9, H[3] - 0.03], top - 0.004); });
    cbtLid(F, P, y + 0.01, K.deck); cbtTray(K, [x + 0.02, w - x - 0.02, -0.91, -0.1], y + 0.02, trim, { h: 0.8 }); cbtFine(s, () => { cbtEach(3, (i) => cbtParasol(K, x + (w - 2 * x) * (i + 0.5) / 3, -2.4, y, 1, i % 2 ? trim : two)); }); cbtGlow(K, [x + (w - 2 * x) * 0.2, w - x - (w - 2 * x) * 0.2, -K.d + 1, -d * 0.45], y + 0.02, gap * fh - 0.24, K.dark, 0);
    if (hi > 0) { cbtMass(K, P, v, hi, fh - 0.01, c, pane, { seed: 9 }); cbtFine(s, () => cbtWarm(F, P, v - 0.004)); } const m = w * (0.3 + 0.4 * M(6)), g = Math.min(2.6, w * 0.17); cbtGlow(K, [m - g, m + g, -d * 0.7, -d * 0.25], top + th, 2.7, K.dark, 0.5);
  } else {
    const k = sbRound(w / 6, 3, 4), p = w / k, C = [c, two, trim, three], H = Array.from({ length: k }, (_, i) => Math.max(1, up - Math.floor(M(20 + i) * Math.min(4, up * 0.5)) - (i === Mi(8, k) ? 0 : 1))); H[Mi(8, k)] = up;
    H.forEach((n, i) => { const q = up > 5 ? 3 : 2, S: CbtR = [p * i + 0.02 * (i > 0 ? 1 : 0), p * (i + 1), -K.d + 0.04 * i, -0.75]; let f = 0, j = 0; while (f < n) { const m = Math.min(q, n - f), push = (i + j) % 2 === 0, P: CbtR = [S[0], S[1], S[2], push ? Math.min(0.55, out) : -0.75], y = y1 + f * fh; cbtMass(K, P, y + 0.02, m, fh - 0.02 / m, C[(i + j * 3) % 4], (i + j) % 3 ? holes : box, { l: i && H[i - 1] * fh + y1 > y + m * fh && !push ? undefined : y, r: i < k - 1 && H[i + 1] * fh + y1 > y + m * fh && !push ? undefined : y, seed: i * 5 + j }); cbtLid(F, P, y + m * fh + 0.01, K.deck); if (push) cbtFine(s, () => cbtLid(F, P, y + 0.015, shade(C[(i + j * 3) % 4], 0.5), -1)); f += m; j++; }
      if (n < up) cbtFine(s, () => cbtRailing(K, [S[0] + 0.1, S[1] - 0.1, S[2] + 0.2, -0.85], y1 + n * fh + 0.02, 0.9)); });
    const i = Mi(8, k), m = p * (i + 0.5), g = Math.min(1.9, p * 0.44), Q: CbtR = [m - g, m + g, -d * 0.6, -d * 0.6 + 2 * g]; for (const t of [Q[0] + 0.15, Q[1] - 0.15]) for (const o of [Q[2] + 0.15, Q[3] - 0.15]) cbtColumn(F, t, o, top + 0.02, top + 1.9, 0.1, K.dark, false); cbtBox(F, Q, top + 1.9, top + 2.2, two, "fblru"); const v = cbtGlow(K, Q, top + 2.2, 2.3, trim, 0); cbtCap(K, Q, v, 1.2, "pyramid", two, 0.35);
  }
  function low(R: [number, number][]) { R.forEach(([t0, t1], i) => { const Q: CbtR = [t0, t1, -K.d + 0.05, -0.1], n = Math.max(1, Math.round(up * 0.35)), v = cbtMass(K, Q, y1, n, fh, two, holes, { l: y1, seed: 30 + i }); cbtFlat(K, Q, v, 0.9, trim); cbtFine(s, () => cbtPergola(K, [t0 + 0.5, t1 - 0.5, -d * 0.6, -0.9], v + 0.03, 2.4, trim)); }); }
};

// ---- 1860 to 1976: harbour halls ----------------------------------------------------------------------------------
// Schools, libraries, theatres and the lower stations of the lifts. Its model picks a barrel-vaulted hall; a school with a bell tower; a library under a dome; a concrete shell of three arches; a hospital with
// verandas between gables; a lift station with its winding wheel in the gable; a folded roof on glass; or a market hall with a lookout over its long lantern.
const cbtHallKind = (k: number, year: number) => (year > 1934 ? k : k === 3 ? 7 : k === 6 ? 2 : k);   // (shells and folded roofs came with the thirties)
export const cbtHall: SbDraw = (b, _g, s, rnd) => {
  const K = cbtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = cbtHallKind(Mi(1, 8), b.year), c = K.wall, up = b.floors - 1, fh = 3.7, A: CbtR = [0, w, -K.d, 0], trim = K.white, two = K.two, iron = K.mat === "board", late = b.year > 1945, e = Math.min(0.4, F.high - 0.36), win = late ? CBT_PLATE : CBT_ROUND;
  const W: CbtWall = { win: late ? CBT_WIDE : iron ? CBT_SIX : CBT_ROUND, pitch: late ? 3.6 : 2.8, corner: trim, belt: iron ? two : trim }, tw = cbtClamp(w * 0.24, 3, 4.6); if (kind === 1) { W.in = tw + 0.3; W.out = 0.3; W.cut = [tw, 0]; }
  const y1 = cbtGround(K, { gh: 4.6, win: late ? CBT_PLATE : CBT_STONE, round: !late && !iron, tall: true, cols: cbtCols(w, { ...W, win }), corner: trim, band: b.shop ? two : undefined, post: "granite" });
  if (kind === 0) {
    const m = w < 17 ? w : Math.min(w * 0.62, 15), t = (w - m) / 2, H: CbtR = [t, w - t, -K.d, 0], y = cbtMass(K, H, y1, 1, up * fh * 0.62, c, cbtGreat(K, { h: 1, pitch: 2.8, corner: trim }), { l: y1, r: y1 }), h = Math.min(m * 0.46, 6.4); if (t > 0.1) for (const Q of [[0, t, -K.d + 0.05, -0.5], [w - t, w, -K.d + 0.09, -0.53]] as CbtR[]) { cbtFlat(K, Q, y1 + 0.02, 1, trim); cbtFine(s, () => cbtPergola(K, [Q[0] + 0.5, Q[1] - 0.5, -d * 0.6, -1], y1 + 0.03, 2.4, two)); }
    cbtCross(K, H, y, h, { shape: "round", side: 0.12, eave: 0.4, rake: 0.6, end: two }); const x = m * 0.31; cbtArch(K, F, w / 2 - x, w / 2 + x, y + 0.5, y + 0.55, h * 0.68, { o: 0.445, keep: true, n: 7 }); cbtLantern(K, w / 2, -d * 0.35, Math.min(1, m * 0.08), y + h + 0.1, 1.3, "dome", two, 6);
  } else if (kind === 1) {
    const y = cbtMass(K, A, y1, up, fh, c, cbtWalls(K, W)), T: CbtR = [cbtCorner(K), cbtCorner(K) + tw, -tw + e, e], v = cbtMass(K, T, y1, up + 1, fh, c, cbtWalls(K, { win: W.win, pitch: 3, n: 1, corner: trim, belt: W.belt }), { l: y, r: y, seed: 40 }), P = cbtGrow(T, -0.2); cbtFine(s, () => cbtLid(F, T, y1 + 0.012, shade(trim, 0.6), -1)); cbtHip(K, A, y, Math.min(4.4, d * 0.3), K.roof, { eave: 0.6 });
    cbtBox(F, cbtFit(K, cbtGrow(T, 0.12)), v, v + 0.3, trim); cbtBox(F, P, v + 0.3, v + 2.5, two, "fblr"); cbtClock(F, (T[0] + T[1]) / 2, v + 1.4, tw * 0.26, trim, P[3]); cbtCap(K, P, cbtBelfry(K, P, v + 2.5, 2, { c: trim }), tw * 0.9, M(5) < 0.5 ? "bell" : "flare", K.roof, 0.42); const k = sbRound((w - tw) / 5, 1, 4); cbtEach(k, (i) => cbtDormer(K, tw + 0.6 + (w - tw - 0.8) * (i + 0.5) / k, 1.5, -1, y + 1.1, 1.2, 3, { wall: two, cell: i, kind: "round" }));
  } else if (kind === 2) {
    const m = Math.min(w * 0.5, 9), t = (w - m) / 2, y = cbtMass(K, A, y1, up, fh, c, cbtGreat(K, { h: up, pitch: 3, corner: trim })), r = Math.min(m * 0.5, d * 0.34), o = -d * 0.48; cbtFlat(K, A, y, 1, trim); cbtCornice(K, A, y + 0.12, 0.6, 0.4, trim); cbtBox(F, [t, w - t, -0.9, 0.05], y + 0.5, y + 1.6, c); cbtFine(s, () => { for (const u of [0.25, 0.5, 0.75]) cbtDisc(F, t + m * u, 0.07, y + 1.05, 0.34, two); });
    const D = cbtNgon(w / 2, o, r, 10), v = cbtPoly(K, D, y + 0.02, 1, 2.9, trim, cbtWalls(K, { win: CBT_ROUND, pitch: 1.8, mat: "plain" })); cbtSlab(K, cbtNgon(w / 2, o, r + 0.35, 10), v, v + 0.3, trim); cbtRings(F, w / 2, o, ([[1, 0], [0.93, 0.36], [0.72, 0.68], [0.3, 0.94]] as CbtPt[]).map(([u, k]): CbtPt => [u * r, v + 0.3 + k * r * 0.9]), (j) => (j % 2 ? shade(two, 1.12) : two), 10); cbtLantern(K, w / 2, o, r * 0.24, v + 0.25 + r * 0.84, 1.3, "dome", two, 6);
  } else if (kind === 3) {
    const k = w < 16 ? 1 : w < 28 ? 3 : 5, p = w / k, B: CbtR = [0.4, w - 0.4, -K.d + 0.4, -1.4], h0 = up * fh; cbtMass(K, B, y1, 1, 1.9 + (up - 1) * fh * 0.8, two, cbtBands(K, { mat: "plain", m: 0.2, sill: 0.2 }), { l: y1, r: y1 }); const v = y1 + 1.9 + (up - 1) * fh * 0.8;
    cbtEach(k, (i) => { const big = i === k >> 1, a = p * i + (i ? 0.02 : 0.02), z = p * (i + 1) - 0.02, rise = Math.min((z - a) * 0.5, big ? h0 + 1 : h0 * 0.7), y = big ? v : v - (k > 1 ? 1.2 : 0); cbtShellRoof(K, a, z, -K.d, Math.min(big ? 0.55 : 0.2, F.high - 0.06), y1 + 0.012, y - 0.4, rise, trim, i % 2 || k === 1 ? K.three : two); });
  } else if (kind === 4) {
    const x = cbtClamp(w * 0.27, 3.3, 8), g = Math.min(2, d * 0.16), L: CbtR = [0, x, -K.d, 0], R: CbtR = [w - x, w, -K.d + 0.05, -0.03], B: CbtR = [x, w - x, -K.d + 0.1, -g], sk = cbtWalls(K, { ...W, pitch: 2.4 }), y = cbtMass(K, L, y1, up, fh, c, sk, { r: y1 }); cbtMass(K, R, y1, up, fh, c, sk, { l: y1, seed: 9 }); const v = cbtMass(K, B, y1, up, fh, two, cbtWalls(K, { win: CBT_SIX, pitch: 2.2 }), { seed: 5 });
    cbtLid(F, [x, w - x, -g, 0], y1 + 0.012, K.deck); cbtGallery(K, x + 0.02, w - x - 0.02, -g, -0.1, y1, up, fh, { posts: sbRound((w - 2 * x) / 2.2, 3, 9), r: 0.13, c: trim, arch: true }); cbtLong(K, [x, w - x, B[2], -0.25], v, Math.min(2.8, d * 0.2), { side: -0.02, eave: 0.2 }); for (const Q of [L, R]) { cbtCross(K, Q, y, x * 0.5, { side: 0.2, eave: 0.42, end: two }); cbtFine(s, () => cbtDisc(F, (Q[0] + Q[1]) / 2, Q[3] + 0.44, y + 0.3 + x * 0.17, x * 0.09, trim)); }
    cbtLantern(K, w / 2, -d * 0.55, 1.2, v + Math.min(2.8, d * 0.2), 1.9, "bell", K.roof, 6);
  } else if (kind === 5) {
    const m = cbtClamp(w * 0.5, 6, 11), a = K.fl[0] === "street" ? 0 : (w - m) / 2, H: CbtR = [a, a + m, -K.d, 0], over = y1 + Math.max(1, up - 1) * fh * (up > 1 ? 1 : 0.7) + CBT_EAVE + 1.6, y = cbtMass(K, H, y1, up, fh, c, cbtWalls(K, { ...W, pitch: 2.5 }), { l: a ? over : undefined, r: over }), h = m * 0.44, t = a + m / 2; for (const [p, q] of [[0, a], [a + m, w]]) if (q - p > 1) { const Q: CbtR = [p, q, -K.d + 0.05 + 0.03 * (p ? 1 : 0), -0.4], v = cbtMass(K, Q, y1, Math.max(1, up - 1), fh * (up > 1 ? 1 : 0.7), two, cbtWalls(K, { win: CBT_SIX, pitch: 2.4 }), { seed: 9 }); cbtLong(K, Q, v, 1.6, { at: 0.8, side: 0, eave: 0.4 }); }
    const r = m * 0.235; cbtBox(F, [H[0], H[1], -K.d, -1.6], y, y + 2.4, c, "fblr"); for (const k of [a + 0.35, a + m - 0.35]) cbtBox(F, [k - 0.33, k + 0.33, -1.61, 0], y, y + 2.4, trim, "flr"); cbtLid(F, H, y + 0.01, K.deck); const v = y + 2.4; cbtCross(K, H, v, h, { side: 0.4, eave: 0.45, end: c, rake: 0.4 }); cbtFine(s, () => cbtWarm(F, [a + 0.7, a + m - 0.7, -1.58, -0.02], v - 0.01));
    const yc = y + 0.25 + r; cbtWheel(K, t, -0.55, yc, r, two, trim); cbtFine(s, () => { for (const k of [-1, 1]) cbtStick(F, [t + k * r, yc], [t + k * r * 1.02, v + 0.2], 0.08, -0.5, K.dark, -0.58); }); cbtArch(K, F, t - m * 0.1, t + m * 0.1, v + 0.6, v + 0.7 + h * 0.12, m * 0.1, { o: 0.485, keep: true, n: 2 }); cbtFlag(K, t, 0.1, v + h, 2.8, two);
  } else if (kind === 6) {
    const y = cbtMass(K, [0.03, w - 0.03, -K.d + 0.03, -0.9], y1, up, fh * 0.94, two, cbtBands(K, { mat: "plain", m: 0.3, sill: 0.25, pier: 3, pc: trim })), k = sbRound(w / 3.4, 3, 9), p = (w - 0.08) / k, h = 2.2, o1 = Math.min(0.7, F.high - 0.05), o0 = -K.d; cbtLid(F, [0, w, -K.d, -0.9], y + 0.004, K.deck);
    cbtEach(k, (i) => { const a = 0.04 + p * i, m = a + p / 2, z = a + p; for (const [x0, v0, x1, v1, n] of [[a, y, m, y + h, -1], [m, y + h, z, y, 1]] as const) { sbSlope(F, [x0, o1, v0 + 0.3], [x1, o1, v1 + 0.3], [x1, o0, v1 + 0.3], [x0, o0, v0 + 0.3], [n * h, 0, p / 2], shade(trim, n > 0 ? 0.9 : 1)); sbSlope(F, [x0, o1, v0], [x1, o1, v1], [x1, o1, v1 + 0.3], [x0, o1, v0 + 0.3], [0, 1, 0], two); cbtFine(s, () => { sbSlope(F, [x0, o1, v0], [x1, o1, v1], [x1, o0, v1], [x0, o0, v0], [-n * h, 0, -p / 2], shade(trim, 0.6)); }); } cbtTri(F, [a, -0.88, y + 0.02], [z, -0.88, y + 0.02], [m, -0.88, y + h], [0, 1, 0], CBT_PANE, CBT_LAMP); sbTri(F, [a, o0 + 0.02, y], [z, o0 + 0.02, y], [m, o0 + 0.02, y + h + 0.3], [0, -1, 0], shade(trim, 0.8)); });
    const T: CbtR = [w * 0.72, w * 0.72 + 1.6, -d * 0.6, -d * 0.6 + 1.6]; cbtBox(F, T, y + 0.3, y + 7.4, two); cbtFine(s, () => { const x = 0.5; cbtBox(F, [T[0] + x, T[1] - x, T[3] - 0.3, T[3] + 0.04], y + 4.4, y + 6.6, trim, "f"); });
  } else {
    const y = cbtMass(K, A, y1, up, fh, c, cbtWalls(K, { ...W, pier: iron ? 0.4 : undefined, pc: trim })), r1 = Math.min(3.2, d * 0.24), v = cbtLong(K, A, y, r1, { eave: 0.6 }), m = w * 0.62, Q: CbtR = [w / 2 - m / 2, w / 2 + m / 2, -d * 0.66, -d * 0.34], z = cbtMonitor(K, Q, v - 0.9, 1.5, 1), t = w / 2, x = Math.min(1.5, w * 0.1), P: CbtR = [t - x, t + x, -d / 2 - x, -d / 2 + x]; cbtBox(F, P, z - 1, z + 1.2, two, "fblr"); cbtSlab(K, cbtBox4(cbtGrow(P, 0.5)), z + 1.2, z + 1.42, trim); const u = cbtGlow(K, cbtGrow(P, -0.12), z + 1.42, 1.9, trim, 0); cbtCap(K, P, u, 1.8, "bell", K.roof, 0.4);
    const g = Math.min(4.2, w * 0.3), G: CbtR = [w / 2 - g, w / 2 + g, -d * 0.3, 0.1]; cbtCross(K, G, y + 0.03, g * 0.75, { side: 0.2, eave: 0.42, end: two, rake: 0.4 }); cbtArch(K, F, w / 2 - g * 0.3, w / 2 + g * 0.3, y + 0.8, y + 0.9, g * 0.3, { o: 0.585, keep: true, n: 4 });
  }
};

// The towers' entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open porch.
const cbtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const CABLETOWER_TYPES: Record<string, BuildingType> = {
  customsblock: { draw: cbtCustoms, years: [1852, 1916], width: [12, 42], depth: [11, 17], floors: [3, 5], mats: ["stone", "stucco"], shop: "may", mid: true, entries: cbtDoors(5, 3, 2) },
  wedgetower: { draw: cbtWedge, years: [1896, 1944], width: [10, 34], depth: [11, 17], floors: [4, 9], mats: ["stucco", "tile"], shop: "may", mid: true, entries: cbtDoors(5, 0, 1) },
  tilehotel: { draw: cbtHotel, years: [1888, 1940], width: [12, 42], depth: [11, 17], floors: [4, 8], mats: ["tile", "metal"], shop: "may", mid: true, entries: cbtDoors(5, 3, 1) },
  bayterraces: { draw: cbtTerraces, years: [1950, 1988], width: [12, 42], depth: [11, 17], floors: [4, 10], mats: ["concrete"], shop: "may", mid: true, entries: cbtDoors(4, 3, 0) },
  mosaictower: { draw: cbtMosaics, years: [1954, 1986], width: [12, 40], depth: [11, 17], floors: [6, 14], mats: ["concrete", "tile"], shop: "may", mid: true, entries: cbtDoors(4, 3, 0) },
  lookouttower: { draw: cbtLookout, years: [1994, 2023], width: [12, 42], depth: [11, 17], floors: [5, 14], mats: ["glass", "metal"], shop: "may", mid: true, entries: cbtDoors(4, 2, 0) },
  harbourhall: { draw: cbtHall, years: [1860, 1976], width: [12, 40], depth: [11, 17], floors: [2, 3], mats: ["stucco", "metal"], shop: "may", mid: true, entries: cbtDoors(5, 1, 3) },
};
