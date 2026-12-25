// Building types: Golden Hollow's resort hotels, banks, fruit exchanges, sun-screened offices, pergola terraces, sunladder towers and halls.
// The town lives off grapes and fruit, and its big buildings are about shade: verandahs and loggias under low roofs of clay tile, open belvederes on towers, deep egg-crates and fins, terraces under pergolas,
// and at last tilting slats under a sail. Roofs are low and wide, and open rooms at the top glow with lamplight. A building's model picks its massing and its roof, so that no two of a type share an outline.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. hvtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. hvtMass draws storeys with a skin (hvtWalls, hvtGreat, hvtBands) on each side that shows, and hvtRow a row of them of different heights. hvtShard draws a solid of glass over any plan.
// 3. hvtPrism draws any roof with a ridge from its outline (hvtOutline), hvtHip and hvtCap the others, and hvtRibbon a thin roof bent along the front: a butterfly, a fold, a sail.
// 4. hvtGallery draws verandahs and loggias, hvtTower and hvtBelvedere open rooms on top, hvtTurret and hvtDome round towers, hvtSheaf the bank's crown, and hvtPergola timber beams with vines.
//
// What stays past Batch.fineFrom's distance is the masses, their windows, the columns and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { hash2 } from "./rng.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { SB_G, SB_OVER, sbArch, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSkirt, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";


// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const HVT_SHINE = -6, HVT_LAMP = -5;
const HVT_AMBER = 0xffb860, HVT_IRON = 0x2b2c2e, HVT_GOLD = 0xd0a040, HVT_PANE = 0x3d5468;

// ---- windows ------------------------------------------------------------------------------------------------------
// A window is a column of a tile, `w` m wide, one to a storey, which is all that shows from afar. Close by, a sash with small white panes (`crop`) covers it, from `foot` to `top` of the storey.
// (The sashes are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
interface HvtWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
const HVT_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 37, 17, 91, 102];
const HVT_SIX: HvtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 37, x1: 91, w: 1.26, crop: HVT_PANES, foot: 0.255, top: 0.875 };
const HVT_HUNG: HvtWin = { ...HVT_SIX, crop: undefined };
const HVT_STONE: HvtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 35, x1: 92, w: 1.4, crop: HVT_PANES, foot: 0.18, top: 0.91 };
const HVT_BRICK: HvtWin = { tile: FACADE.VICT_SASH, x0: 36, x1: 92, w: 1.5, foot: 0.16, top: 0.9 };
const HVT_WIDE: HvtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.7, foot: 0.2, top: 0.92 };
const HVT_ROUND: HvtWin = { tile: sbVar(FACADE.VICT_GRAND, 2), x0: 32, x1: 96, w: 1.6, foot: 0.12, top: 0.9 };
const HVT_STEEL: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 26, 118, 62];
const HVT_PLATE: HvtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.5, crop: [HVT_STEEL[0], 10, 26, 82, 62], foot: 0.2, top: 0.92 };   // (for ground floors since the forties)

// ---- the frame ----------------------------------------------------------------------------------------------------
type HvtR = readonly [t0: number, t1: number, back: number, front: number];
type HvtPt = readonly [number, number];
type HvtMat = "lap" | "board" | "stone" | "brick" | "plain";
interface HvtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  mat: HvtMat; wall: number; white: number; dark: number; roof: number; granite: number; two: number; vine: number; wood: number;   // (`white`: the paint of the edges. `dark`: window frames and iron. `two`: a second wall colour. `granite`: the honey fieldstone of its foot. `vine`: what grows on its pergolas. `wood`: bare timber)
}
const hvtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const hvtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const hvtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const hvtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function hvtStart(b: Building, s: Batch, rnd: Rand): HvtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const mat: HvtMat = b.mat === "stone" || b.mat === "brick" ? b.mat : b.mat === "wood" ? (b.year < 1946 ? "lap" : "board") : "plain", roof = lerpColor(b.roof, 0xb5623c, 0.18);
  const pale = hvtGrey(b.trim) > 150, wallGrey = hvtGrey(b.wall), dark = pale ? lerpColor(shade(b.accent, Math.min(1, 62 / Math.max(1, hvtGrey(b.accent)))), 0x2b2f33, 0.5) : b.trim;
  return {
    b, s, M, Mi, R, G, F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.11 : -0.02)), mat, wall: b.wall, white: pale ? b.trim : lerpColor(0xf8eed8, b.wall, 0.08), dark,
    roof, vine: [0x66753c, 0x5c7038, 0x7d7a40, 0x8a4a3a][Mi(97, 4)], wood: lerpColor(b.mat === "wood" ? b.wall : 0xa8683e, 0xa8683e, 0.6), granite: mat === "stone" ? shade(b.wall, 0.86) : lerpColor(0xb8a078, b.wall, 0.1), two: lerpColor(b.wall, wallGrey > 150 ? 0xc87a48 : 0xf0dcb4, 0.4),
  };
}
const hvtRect = (K: HvtKit, A: HvtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function hvtSide(K: HvtKit, A: HvtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const hvtFull = (K: HvtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const hvtParty = (K: HvtKit, A: HvtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const hvtEdge = (K: HvtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.1 : 0.1);
const hvtGrow = (A: HvtR, e: number, o = e): HvtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
const hvtScale = (A: HvtR, f: number): HvtR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const hvtOff = (K: HvtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const hvtFit = (K: HvtKit, A: HvtR, x = 0): HvtR => [Math.max(A[0], -K.e[0] + hvtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - hvtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

// ---- pieces -------------------------------------------------------------------------------------------------------
const hvtLid = (F: SbFace, A: HvtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function hvtFrus(F: SbFace, A: HvtR, y0: number, B: HvtR, y1: number, c: number, sides = "fblr") {
  const P = (R: HvtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as hvtFrus's sides with "t" its top and "u" its underside.
function hvtBox(F: SbFace, A: HvtR, y0: number, y1: number, c: number, parts = "fblrt") {
  hvtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) hvtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) hvtLid(F, A, y0, shade(c, 0.55), -1);
}
// The inner faces of a rail round a plan, which are seen over its top. `sides` as hvtFrus's.
const hvtInner = (F: SbFace, A: HvtR, y0: number, y1: number, c: number, sides = "flr") => { for (const [k, t0, o0, t1, o1, h, i] of [["f", A[0], A[3], A[1], A[3], 0, -1], ["b", A[0], A[2], A[1], A[2], 0, 1], ["l", A[0], A[2], A[0], A[3], 1, 0], ["r", A[1], A[2], A[1], A[3], -1, 0]] as const) if (sides.includes(k)) sbWall(F, t0, o0, t1, o1, h, i, y0, y1, shade(c, 0.84)); };
// sbTri and sbSlope, with a tag, so that they shine after dark.
function hvtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const hvtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { hvtTri(F, p, q, r, h, c, tag); hvtTri(F, p, r, v, h, c, tag); };
const hvtWarm = (F: SbFace, A: HvtR, y: number) => hvtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], HVT_AMBER, HVT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower.
function hvtCornice(K: HvtKit, A: HvtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0) {
  for (const q of [0, 1, 2]) {
    if (q && hvtParty(K, A, q - 1)) continue;
    const F = hvtSide(K, A, q), o = Math.min(out, F.high); if (o < 0.05) continue;
    sbBar(F, 0, F.L, y - h * 0.45, y, o, c, 0, F.c0 && F.c1 ? "ftu" : "ftue"); hvtFine(K.s, () => sbBar(F, 0, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fue"));
    if (brackets && hvtFull(K, F)) hvtFine(K.s, () => { const a = q ? 0 : from, l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); hvtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h * 1.25, y - h * 0.45 - 0.004, o * 0.8, c, 0, "fe"); }); });
  }
}
// A round or square column with a base and a capital. 10 triangles from afar, or 6.
function hvtColumn(F: SbFace, t: number, o: number, y0: number, y1: number, r: number, c: number, round = true) {
  const [x, z] = sbPt(F, t, o), cap = r * 1.32;
  if (round) F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, 5); else hvtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "fblr");
  hvtFine(F.s, () => { if (r >= 0.2) hvtBox(F, [t - cap, t + cap, o - cap, o + cap], y0, y0 + 0.22, c, "flrt"); hvtBox(F, [t - cap, t + cap, o - cap, o + cap], y1 - 0.24, y1 - 0.004, c, "flru"); });
}
// A chimney with a cap.
const hvtChimney = (K: HvtKit, t: number, o: number, y0: number, y1: number, c: number, x = 0.95) => {
  hvtBox(K.F, [t - x / 2, t + x / 2, o - 0.4, o + 0.4], y0, y1, c); hvtFine(K.s, () => hvtBox(K.F, [t - x / 2 - 0.09, t + x / 2 + 0.09, o - 0.49, o + 0.49], y1 - 0.34, y1 - 0.12, shade(c, 1.15), "fblrtu"));
};
// A gilded weathervane.
const hvtVane = (K: HvtKit, t: number, o: number, y: number, h = 1.7) => hvtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o); K.s.tubeSeg(x, y + h / 2, z, 0.05, h, HVT_GOLD, 3);
  for (const k of [1, -1]) { hvtTri(F, [t - 0.55, o, y + h * 0.62], [t - 0.55, o, y + h * 0.9], [t + 0.6, o, y + h * 0.76], [0, k, 0], HVT_GOLD); hvtTri(F, [t + 0.35, o, y + h * 0.6], [t + 0.35, o, y + h * 0.92], [t + 0.75, o, y + h * 0.76], [0, k, 0], HVT_GOLD); }
});
// A tall window under a round head that rises by `rise` from ys: glass, bars, a white ring and a sill. 8 triangles from afar.
interface HvtArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
function hvtArch(K: HvtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: HvtArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point || t1 - t0 < 1.7 ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : HVT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, HVT_PANE, tag);
  hvtEach(S, (i) => hvtTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], HVT_PANE, tag));
  const edge = () => hvtEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else hvtFine(F.s, edge);
  hvtFine(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 5); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}

// ---- roofs --------------------------------------------------------------------------------------------------------
// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, HVT_EAVE tall.
const HVT_EAVE = 0.26;
const HVT_SHAPES: Record<string, HvtPt[]> = {
  gable: [[0, 0], [1, 1]],
  gambrel: [[0, 0], [0.34, 0.66], [1, 1]],
  bell: [[0, 0], [0.16, 0.12], [0.44, 0.68], [1, 1]],
  arc: [[0, 0], [0.12, 0.44], [0.44, 0.84], [1, 1]],
};
function hvtOutline(shape: string, x0: number, x1: number, y: number, rise: number, at = 0.5): HvtPt[] {
  const m = x0 + (x1 - x0) * at, S = HVT_SHAPES[shape], v = y + HVT_EAVE, up = (e: number) => S.map(([u, h]): HvtPt => [e + (m - e) * u, v + h * rise]);
  return [[x0, y], ...up(x0), ...up(x1).reverse().slice(1), [x1, y]];
}
interface HvtPrism { c?: number; end?: number | [number, number]; trim?: number; along?: boolean; rake?: number; ends?: [boolean, boolean]; glass?: boolean }
// A solid roof over an outline, from e0 to e1. `along`: its ridge runs along the front, the outline is in o from the front back, and e0 and e1 are places t. Else its ridge runs back, the outline is in t and
// its front end, at e1, is a gable with white boards along its rakes. `glass`: an upright stretch in it is a row of windows. `ends`: which ends have rakes.
function hvtPrism(K: HvtKit, P: HvtPt[], e0: number, e1: number, q: HvtPrism = {}) {
  const F = K.F, al = !!q.along, c = q.c ?? K.roof, trim = q.trim ?? K.white, n = P.length, m = (P[0][0] + P[n - 1][0]) / 2, y = P[0][1], at = (p: HvtPt, e: number): SbP3 => (al ? [e, p[0], p[1]] : [p[0], e, p[1]]);
  const end = typeof q.end === "object" ? q.end : [q.end ?? K.wall, q.end ?? K.wall], base = Math.min(P[0][0], P[n - 1][0]), wide = Math.abs(P[n - 1][0] - P[0][0]), top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p = P[i], r = P[i + 1], dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) < 0.01) continue;
    const nx = -dy * Math.sign(P[n - 1][0] - P[0][0]), ny = Math.abs(dx), h: SbP3 = al ? [0, nx, ny] : [nx, 0, ny];   // (the first side climbs and the second falls)
    const eave = i === 0 || i === n - 2, tone = al ? (nx > 0 ? 1.04 : 0.86) : (nx > 0) === (F.da > 0) ? 0.92 : 1.05;
    if (q.glass && al && !eave && Math.abs(dx) < 0.01) { const o = p[0], [a, z] = [Math.min(p[1], r[1]), Math.max(p[1], r[1])]; sbWall(F, e0, o, e1, o, 0, nx, a, z, nx > 0 ? 0xffffff : 0xb8b8b8, HVT_STEEL[0], K.cell + 3, sbRound((e1 - e0) / 2.6, 1), 1 - 62 / 128, 36 / 128); continue; }
    sbSlope(F, at(p, e0), at(p, e1), at(r, e1), at(r, e0), h, eave ? shade(trim, nx > 0 || !al ? 1 : 0.86) : shade(c, tone));
  }
  // (An inner outline, for the rakes' lower edges.)
  const k = q.rake ?? 0.32, inner = P.map(([x, v]): HvtPt => [m + (x - m) * (1 - 2 * k / wide), Math.max(y, y + (v - y) * (1 - k * 1.15 / (top - y)))]);
  for (const [i, e, s] of [[0, e0, -1], [1, e1, 1]] as const) {
    const h: SbP3 = al ? [s, 0, 0] : [0, s, 0], foot: SbP3 = al ? [e, m, y] : [m, e, y], col = shade(end[i], s < 0 && !al ? 0.84 : 0.97), party = al && K.fl[i] === "party" && (i ? e1 > K.w - 0.3 : e0 < 0.3);
    for (let j = 0; j + 1 < n; j++) if (Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) > 0.01) sbTri(F, foot, at(P[j], e), at(P[j + 1], e), h, col);
    if (party || (!al && s < 0) || q.ends?.[i] === false || k <= 0) continue;
    const rakes = () => { for (let j = 0; j + 1 < n; j++) sbSlope(F, at(P[j], e + s * 0.03), at(P[j + 1], e + s * 0.03), at(inner[j + 1], e + s * 0.03), at(inner[j], e + s * 0.03), h, trim); }; hvtFine(F.s, rakes);
  }
  hvtFine(F.s, () => hvtLid(F, al ? [e0, e1, base, base + wide] : [base, base + wide, e0, e1], y, shade(trim, 0.6), -1));
}
// The usual two: a roof whose ridge runs along the front over a plan, and a gable that faces the street with its roof running back. They return the ridge's height.
interface HvtRoof extends HvtPrism { shape?: string; at?: number; eave?: number; side?: number }
function hvtLong(K: HvtKit, A: HvtR, y: number, rise: number, q: HvtRoof = {}): number {
  const E = hvtFit(K, hvtGrow(A, q.side ?? 0.28, q.eave ?? 0.42)); hvtPrism(K, hvtOutline(q.shape ?? "gable", E[3], E[2], y, rise, q.at), E[0], E[1], { ...q, along: true }); return y + HVT_EAVE + rise;
}
function hvtCross(K: HvtKit, A: HvtR, y: number, rise: number, q: HvtRoof = {}): number {
  const E = hvtFit(K, [A[0] - (q.side ?? 0.3), A[1] + (q.side ?? 0.3), A[2], A[3] + (q.eave ?? 0.3)]); hvtPrism(K, hvtOutline(q.shape ?? "gable", E[0], E[1], y, rise, q.at), E[2], E[3], q); return y + HVT_EAVE + rise;
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright, and so does one that `upright` names, which
// stops against a tower. `front`: the most its eave stands out at the front, so that it ends behind the face of a tower there. It returns the deck's or the ridge's plan.
function hvtHip(K: HvtKit, A: HvtR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number; front?: number; upright?: [boolean, boolean] } = {}): HvtR {
  const F = K.F, up = q.upright, e = q.eave ?? 0.45, E = hvtFit(K, [A[0] - (up?.[0] ? 0 : e), A[1] + (up?.[1] ? 0 : e), A[2] - e, A[3] + Math.min(e, q.front ?? e)], 0.03), v = y + HVT_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => !!up?.[k] || hvtParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: HvtR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  hvtFrus(F, E, y, E, v, trim, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) hvtFrus(F, E, y, E, v, K.wall, k ? "r" : "l"); hvtFine(F.s, () => hvtLid(F, E, y, shade(trim, 0.6), -1));
  hvtFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) hvtFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) hvtLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// A cap on a tower: "pyramid", "flare" (a spire with a flared foot), "bell" (a square dome that turns out at its foot), "needle", or "cut" (a steep roof cut off flat inside an iron rail). It returns its top.
function hvtCap(K: HvtKit, A: HvtR, y: number, h: number, kind: string, c = K.roof, eave = 0.36): number {
  const F = K.F, E = hvtFit(K, hvtGrow(A, eave), 0.04), v = y + 0.24; hvtFrus(F, E, y, E, v, K.white); hvtFine(F.s, () => hvtLid(F, E, y, shade(K.white, 0.6), -1));
  const L: Record<string, HvtPt[]> = { pyramid: [[1, 0], [0, 1]], flare: [[1, 0], [0.58, 0.2], [0, 1]], needle: [[1, 0], [0.46, 0.12], [0, 1]], bell: [[1, 0], [0.8, 0.16], [0.7, 0.5], [0.36, 0.86], [0, 1]], cut: [[1, 0], [0.72, 0.4], [0.56, 1]] }, P = L[kind];
  for (let i = 0; i + 1 < P.length; i++) hvtFrus(F, hvtScale(E, P[i][0]), v + h * P[i][1], hvtScale(E, P[i + 1][0]), v + h * P[i + 1][1], shade(c, i % 2 ? 0.94 : 1.04));
  const m = (E[0] + E[1]) / 2, o = (E[2] + E[3]) / 2;
  if (kind === "cut") { const B = hvtScale(E, 0.56); hvtLid(F, B, v + h, shade(c, 0.75)); hvtCrest(K, B, v + h); } else hvtVane(K, m, o, v + h - 0.2, 1.4 + h * 0.06);
  return v + h;
}
// An iron cresting along the front of a flat top, and a white railing round one.
const hvtCrest = (K: HvtKit, A: HvtR, y: number) => hvtFine(K.s, () => { const n = sbRound((A[1] - A[0]) / 0.7, 2, 12), p = (A[1] - A[0]) / n; for (const u of [0.18, 0.44]) sbQ(K.F, A[0], A[1], A[3] - 0.03, y + u, y + u + 0.07, HVT_IRON); for (const h of [1, -1]) hvtEach(n, (i) => sbTri(K.F, [A[0] + p * i, A[3] - 0.02, y], [A[0] + p * (i + 1), A[3] - 0.02, y], [A[0] + p * (i + 0.5), A[3] - 0.02, y + 0.8], [0, h, 0], HVT_IRON)); });
function hvtRailing(K: HvtKit, A: HvtR, y: number, h = 0.95) {
  const F = K.F, c = K.white, x = 0.13, B = hvtGrow(A, -x); hvtFrus(F, B, y + h - 0.14, B, y + h, c, "f");
  hvtFine(F.s, () => {
    for (const t of [A[0], A[1] - 2 * x]) for (const o of [A[2], A[3] - 2 * x]) hvtBox(F, [t, t + 2 * x, o, o + 2 * x], y, y + h + 0.18, c); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) hvtInner(F, hvtGrow(B, -0.02), y + k, y + k + u, c, "fblr");
    hvtFrus(F, B, y + h - 0.14, B, y + h, c, "lrb"); hvtFrus(F, B, y + 0.14, B, y + 0.24, c, "fblr"); const n = sbRound((A[1] - A[0]) / 0.9, 2, 12), p = (B[1] - B[0]) / n; for (let i = 1; i < n; i++) sbQ(F, B[0] + p * i - 0.05, B[0] + p * i + 0.05, B[3] - 0.012, y + 0.2, y + h - 0.1, c);
  });
}

// ---- what stands on a roof ----------------------------------------------------------------------------------------
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function hvtRings(F: SbFace, t: number, o: number, P: HvtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? HVT_LAMP : -1;
    if (r < 0.02) hvtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) hvtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else hvtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// An open top to a square tower: four white posts, a bell, and lamplight under its ceiling. It returns the posts' top.
function hvtBelfry(K: HvtKit, A: HvtR, y: number, h: number, q: { bell?: boolean; c?: number; arch?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.white, x = Math.min(0.5, (A[1] - A[0]) * 0.17), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.2;
  for (const a of [A[0], A[1] - x]) for (const e of [A[2], A[3] - x]) { const P: HvtR = [a, a + x, e, e + x], go = () => hvtBox(F, P, y, y + h, c, "fblr"); if (e > A[2]) go(); else hvtFine(F.s, go); }   // (the two in front carry the roof from afar)
  hvtFine(F.s, () => {
    const B = hvtGrow(A, 0.05); hvtBox(F, B, y + h * 0.92, y + h - 0.004, shade(c, 1.05), "fblr"); hvtBox(F, B, y + 0.02, y + 0.16, c); hvtWarm(F, hvtGrow(A, -0.02), y + h - 0.02);
    if (q.arch !== false) { const w = hvtSide(K, A, 0), g = Math.min((w.L - 2 * x) / 2, h * 0.4); sbArch(w, x, w.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, -0.04, c, 4); const v = hvtSide(K, A, 3); sbArch(v, x, v.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, A[2] - A[3] + 0.06, shade(c, 0.84), 4); }   // (the arch, and its back)
    sbQ(F, A[0] + x, A[1] - x, A[3] - 0.1, y + 0.16, y + 0.75, shade(c, 0.95)); sbWall(F, A[0] + x, A[3] - 0.12, A[1] - x, A[3] - 0.12, 0, -1, y + 0.16, y + 0.75, shade(c, 0.84));
    if (q.bell !== false) { hvtRings(F, t, o, [[r, y + h * 0.34], [r * 0.8, y + h * 0.42], [r * 0.6, y + h * 0.7], [0, y + h * 0.8]], () => 0xb08c3e, 6); hvtRings(F, t, o, [[0.04, y + h * 0.78], [0.04, y + h - 0.03]], () => shade(c, 0.6), 3); }   // (the bell, and the rod it hangs from)
  });
  return y + h;
}
// A flat top with a parapet, `ph` tall, on every side, or on `sides` alone.
function hvtFlat(K: HvtKit, A: HvtR, y: number, ph: number, c: number, cap = K.white, sides = [0, 1, 2, 3]) {
  hvtLid(K.F, A, y + 0.02, lerpColor(K.roof, 0x9a9184, 0.4));
  for (const q of sides) {
    const E = hvtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; sbQ(E, e, E.L - e, side ? -e : 0, y, y + ph, q ? shade(c, 0.94) : c);
    hvtFine(K.s, () => { sbWall(E, side || sides.includes(1) ? 0.24 : 0, -0.24, E.L - (side || sides.includes(2) ? 0.24 : 0), -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

// ---- storeys ------------------------------------------------------------------------------------------------------
type HvtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
// A wall of one material, in one quad: clapboards and upright boards are crops of tiles, whose lines run on however wide it is.
function hvtCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: HvtMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "lap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.02, 0.1, 0, Math.max(0.2, h / 3.4)); else if (mat === "board") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, l / 3.4, 0.06, 0.6); else if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c);
  else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, mat === "stone" ? 2 : 0), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// Closes the slit between the top of the walls of a plan, which is at y, and what stands on them.
const hvtLip = (K: HvtKit, [t0, t1, o0, o1]: HvtR, y: number) => { for (const [a, p, z, q, h, v] of [[t0, o1, t1, o1, 0, 1], [t0, o0, t1, o0, 0, -1], [t0, o0, t0, o1, -1, 0], [t1, o0, t1, o1, 1, 0]]) sbSeam(K.F, a, p, z, q, h, v, y, 0.03); };
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. `l`, `r`: the height over which a side inside the lot shows over what stands against it. It returns its top.
function hvtMass(K: HvtKit, A: HvtR, y0: number, n: number, fh: number, c: number, skin: HvtSkin, q: { l?: number; r?: number; seed?: number } = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined);
  sbBody(K.b, K.s, hvtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH, n);
  for (const k of skins) {
    const F = hvtSide(K, A, k), hid = k ? hvtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    hvtFine(K.s, () => { if (!k && !skins.includes(2)) sbWall(F, F.L - 0.005, -0.06, F.L - 0.005, 0, 1, 0, y0, y, shade(c, 0.9)); if (!k && !skins.includes(1)) sbWall(F, 0.005, -0.06, 0.005, 0, -1, 0, y0, y, shade(c, 0.9)); });   // (the skin stands clear of the solid)
    if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
  }
  hvtLip(K, A, y);
  return y;
}
// A wall with a column of windows to a bay. `n`: how many columns the front has, between `in` and `out` from its ends, or either side of a middle `gap`. `back`: the colour of what stands behind each sash
// close by: shutters, or (`lintel`) a stone lintel and sill. `at`: the front's columns, one by one. `cut`: how much of each side, from the front back, a tower stands over. `corner`: boards or quoins down its ends. `belt`: a band between storeys. `pier`: piers of that width between bays.
interface HvtWall { win: HvtWin; pitch: number; at?: number[]; mat?: HvtMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
// (`cut`: that of the side.)
const hvtCut = (K: HvtKit, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
const hvtCols = (L: number, W: HvtWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
const hvtSash = (K: HvtKit, F: SbFace, t: number, x: number, y: number, h: number, win: HvtWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
const hvtWalls = (K: HvtKit, W: HvtWall): HvtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, full = hvtFull(K, F), front = F.which === 0, mat = W.mat ?? K.mat, w = W.win; hvtCover(F, 0, L, y0, top, c, mat);
  const cut = hvtCut(K, F, W.cut), cols = full ? hvtCols(L, W, front, cut) : hvtCols(L, { win: w, pitch: 5 }, false, cut), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), at = W.pair && full && p > 2 * w.w + 0.9 ? cols.flatMap((t) => [t - W.pair! / 2, t + W.pair! / 2]) : cols, x = Math.min(w.w, p * 0.8);
  at.forEach((t, i) => sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, w.tile, K.cell + i + seed + w.x0 / 128, (w.x1 - w.x0) / 128, 0, n));
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) if (full || t < 1) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, top, W.corner);
  if (!full) return;
  hvtFine(F.s, () => { if (w.crop || W.back !== undefined) at.forEach((t, i) => hvtEach(n, (f) => hvtSash(K, F, t, x, y0 + f * fh, fh, w, { ...W, back: p < x + 1 && !W.lintel ? undefined : W.back }, K.cell + i * 3 + f + seed))); });
  if (W.belt !== undefined) hvtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.078, y0 + f * fh - 0.14, y0 + f * fh + 0.12, W.belt!); });
  if (W.pier) { const u = W.pier / 2, col = W.pc ?? shade(c, 1.06), a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0); for (let i = 0; i <= cols.length; i++) { const t = hvtClamp(i ? i < cols.length ? (cols[i - 1] + cols[i]) / 2 : z : a, a + u + 0.02, z - u - 0.02); sbQ(F, t - u, t + u, 0.14, y0, top, col); hvtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, t + k * u, 0, t + k * u, 0.14, k, 0, y0, top, shade(col, 0.84)); }); } }
};
// Tall round-headed windows through the first `h` storeys, one to a bay, and a row of small windows in each storey over them. `lit`: the share of them lit after dark.
interface HvtHall extends HvtArchO { h: number; n?: number; pitch?: number; in?: number; out?: number; cut?: number[]; gap?: number; most?: number; mat?: HvtMat; corner?: number; pier?: number; pc?: number; flat?: number; back?: number; share?: number; win?: HvtWin }
const hvtGreat = (K: HvtKit, W: HvtHall): HvtSkin => (F, y0, n, fh, c, seed) => {
  if (!hvtFull(K, F)) { hvtWalls(K, { win: W.win ?? HVT_ROUND, pitch: 4, mat: W.mat, corner: W.corner, cut: W.cut })(F, y0, n, fh, c, seed); return; }
  const L = F.L, front = F.which === 0, h = Math.min(W.h, n), a0 = front ? W.in ?? 0.4 : 0.4 + hvtCut(K, F, W.cut), gap = front ? W.gap ?? 0 : 0, room = L - a0 - (front ? W.out ?? a0 : 0.4) - gap, m = front && W.n ? W.n : sbRound(room / Math.max(W.pitch ?? 3.4, room / 6), 1), p = room / m, x = Math.min(p * 0.6, W.most ?? 2.3, h * fh * 0.5);
  hvtCover(F, 0, L, y0, y0 + n * fh, c, W.mat ?? K.mat); const ye = y0 + h * fh - 0.7, r = W.flat ?? (W.point ? x * 0.8 : x / 2);
  hvtEach(m, (i) => {
    const t = a0 + p * (i + 0.5) + (gap && i >= m / 2 ? gap : 0); if (W.back !== undefined) hvtFine(F.s, () => sbQ(F, t - x / 2 - 0.62, t + x / 2 + 0.62, 0.02, y0 + 0.7, ye - r, W.back!));
    hvtArch(K, F, t - x / 2, t + x / 2, y0 + 0.6, ye - r, r, { ...W, lit: K.M(60 + i + seed) < (W.share ?? 0.7) });
    for (let f = h; f < n; f++) { const w = W.win ?? HVT_SIX, u = Math.min(w.w, p * 0.6); sbQ(F, t - u / 2, t + u / 2, 0.026, y0 + f * fh, y0 + (f + 1) * fh, c, w.tile, K.cell + i + f + w.x0 / 128, (w.x1 - w.x0) / 128, 0, 1); hvtFine(F.s, () => hvtSash(K, F, t, u, y0 + f * fh, fh, w, {}, K.cell + i + f)); }
    if (W.pier && i < m - 1 && !(gap && i === m / 2 - 1)) { const q = t + p / 2, u = W.pier / 2, col = W.pc ?? K.white; sbQ(F, q - u, q + u, 0.13, y0, y0 + n * fh, col); hvtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, q + k * u, 0, q + k * u, 0.13, k, 0, y0, y0 + n * fh, shade(col, 0.84)); }); }
  });
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, y0 + n * fh, W.corner);
};
// Bands of steel-framed glass, a storey each, between `m` of wall at either end, with posts every `pier` m.
const hvtBands = (K: HvtKit, q: { mat?: HvtMat; m?: number; pier?: number; pc?: number; sill?: number } = {}): HvtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = hvtFull(K, F), m = full ? q.m ?? 0.5 : L * 0.28, k = sbRound((L - 2 * m) / 2.7, 1); hvtCover(F, 0, L, y0, y0 + n * fh, c, q.mat ?? "board");
  hvtEach(n, (f) => sbQ(F, m, L - m, 0.026, y0 + f * fh + (q.sill ?? 0.8), y0 + (f + 1) * fh - 0.45, 0xffffff, HVT_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128));
  if (q.pier && full) { const i1 = sbRound((L - 2 * m) / q.pier, 1); for (let i = 0; i <= i1; i++) { const t = m + (L - 2 * m) * i / i1; sbQ(F, t - 0.14, t + 0.14, 0.09, y0, y0 + n * fh, q.pc ?? K.dark); } }
};

// ---- porches and bays ---------------------------------------------------------------------------------------------
// Porches in front of a wall at `back`, `n` storeys up from y0 to columns at `front`: decks, railings, and lamplight on their ceilings. `board`: boarded rails in place of balusters. It returns the columns' places.
interface HvtGallery { posts: number; c?: number; r?: number; round?: boolean; board?: boolean; arch?: boolean; decks?: boolean }
function hvtGallery(K: HvtKit, t0: number, t1: number, back: number, front: number, y0: number, n: number, fh: number, q: HvtGallery): number[] {
  const F = K.F, s = K.s, c = q.c ?? K.white, r = q.r ?? 0.2, y1 = y0 + n * fh, a = t0 + r * 1.4 + 0.04, z = t1 - r * 1.4 - 0.04, o = front - r * 1.4 - 0.05, k = Math.max(1, q.posts - 1), ts = Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k);
  const posts = () => { for (const t of ts) hvtColumn(F, t, o, y0 + 0.01, y1 - 0.36, r, c, r >= 0.2 && q.round !== false); }; hvtFine(s, posts); if (r >= 0.2) for (const t of ts) sbQ(F, t - r * 0.75, t + r * 0.75, o, y0 + 0.02, y1 - 0.4, c);   // (from afar a post is a quad inside it)
  { const B: HvtR = [t0 + 0.03, t1 - 0.03, back - 0.05, front - 0.03]; hvtBox(F, B, y1 - 0.4, y1 - 0.006, c, "f"); hvtFine(s, () => { hvtBox(F, B, y1 - 0.25, y1 - 0.006, c, "lr"); hvtBox(F, [B[0], B[1], B[3] - 0.3, B[3]], y1 - 0.4, y1 - 0.25, c, "lrbu"); }); } hvtFine(s, () => hvtWarm(F, [t0 + 0.04, t1 - 0.04, back + 0.01, front - 0.32], y1 - 0.24));
  if (q.decks !== false) for (let f = 1; f < n; f++) { const y = y0 + f * fh; const B: HvtR = [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09]; hvtBox(F, B, y - 0.24, y + 0.03, c, "f"); hvtFine(s, () => hvtBox(F, B, y - 0.24, y + 0.03, c, "lr")); hvtLid(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y + 0.03, lerpColor(K.roof, 0xa89880, 0.55)); hvtFine(s, () => hvtWarm(F, [t0 + 0.06, t1 - 0.06, back + 0.01, front - 0.1], y - 0.25)); }
  hvtEach(q.decks === false ? 1 : n, (f) => {
    const y = y0 + f * fh + 0.03, e = o + r * 0.3; if (q.board) { sbQ(F, t0 + 0.06, t1 - 0.06, e, y, y + 0.95, shade(c, 0.95)); hvtFine(s, () => { sbWall(F, t0 + 0.06, e - 0.05, t1 - 0.06, e - 0.05, 0, -1, y, y + 0.95, shade(c, 0.8)); sbFlat(F, t0 + 0.06, t1 - 0.06, e - 0.05, e, y + 0.95, c); for (const [t, k] of [[t0 + 0.06, -1], [t1 - 0.06, 1]]) sbWall(F, t, e - 0.05, t, e, k, 0, y, y + 0.95, shade(c, 0.9)); }); return; }
    sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.84, y + 0.96, c);
    hvtFine(s, () => { sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.12, y + 0.2, c); for (const [a, z] of [[0.84, 0.96], [0.12, 0.2]]) sbWall(F, t0 + 0.06, e - 0.03, t1 - 0.06, e - 0.03, 0, -1, y + a, y + z, shade(c, 0.8)); const m = sbRound((t1 - t0) / 1.2, 3, 7); for (let i = 1; i < m; i++) { const t = t0 + (t1 - t0) * i / m; sbQ(F, t - 0.04, t + 0.04, e - 0.012, y + 0.18, y + 0.86, c); } });
  });
  if (q.arch) hvtFine(s, () => { for (let i = 0; i + 1 < ts.length; i++) { const p = ts[i] + r, u = ts[i + 1] - r, g = Math.min(0.8, (u - p) / 2); const v = hvtSide(K, [p, u, o - 0.02, o], 3); hvtEach(q.decks === false ? 1 : n, (f) => { const h = y0 + (f + 1) * fh; sbArch(F, p, u, h - 0.36 - g, g, h - 0.22, o + 0.02, c, 3); sbArch(v, 0, u - p, h - 0.36 - g, g, h - 0.22, 0, shade(c, 0.8), 3); }); } });
  return ts;
}
// A tower of eight sides, with windows on those that face the street, from y0 through `n` storeys. `by`: how high what stands to its left and to its right is, and where the front of that is. A side that
// runs back into it has no windows below its top, nor, on a side square to the front, below `over` more, where a pitched roof climbs past it. `edge`: how high over that top the parapet or the roof stands where it
// meets the tower's front. The windows of the storey above start 0.4 m over it, and the storeys below are the taller for it. It returns the tower's top.
type HvtBy = [left: number, right: number, front: number, over?: number, edge?: number];
const hvtBy = (K: HvtKit, k: number, y: number, front = 0, over = 0, edge?: number): HvtBy => [k === 1 || K.fl[0] === "party" ? y : 0, k === 0 || K.fl[1] === "party" ? y : 0, front, over, edge];   // (for a tower at end k: hvtTurned's body steps back behind it on a street or a gap)
// How high over the wall's top a tiled roof, `out` in front of the wall and `rise` tall, stands at the slanting windows of a tower about o.
const hvtClimb = (K: HvtKit, o: number, r: number, out: number, rise: number) => HVT_EAVE + (out - o - 0.49 * r) * rise / (K.d / 2 + out);
function hvtTurret(K: HvtKit, t: number, o: number, r: number, y0: number, n: number, fh: number, c: number, by: HvtBy, win = HVT_SIX, belts = true): number {
  const top = Math.max(by[0], by[1]), m = hvtClamp(Math.round((top - y0) / fh), 0, n), up = by[4] === undefined || !m || m === n ? 0 : Math.max(0, top + by[4] + 0.4 - y0 - (m + win.foot) * fh), Y = (f: number) => y0 + f * fh + up * Math.min(1, f / Math.max(1, m));
  const F = K.F, N = 8, y = Y(n), V = (i: number, q: number): HvtPt => { const a = Math.PI * 2 * (i + 0.5) / N; return [t + Math.cos(a) * q, o + Math.sin(a) * q]; }; hvtRings(F, t, o, [[r, y0], [r, y]], () => c, N); hvtFine(K.s, () => hvtRings(F, t, o, [[r * 0.5, y0 - 0.02], [r, y0]], () => shade(c, 0.55), N));
  for (let i = -1; i < 4; i++) {
    const p = V(i, 1), q = V(i + 1, 1), hx = (p[0] + q[0]) / 2 - t, hz = (p[1] + q[1]) / 2 - o, l = Math.hypot(hx, hz), at = (u: number, k: number): HvtPt => { const a = V(i, r), z = V(i + 1, r); return [a[0] + (z[0] - a[0]) * u + hx / l * k, a[1] + (z[1] - a[1]) * u + hz / l * k]; }, a = at(0.14, 0.025), b = at(0.86, 0.025);
    const lo = i === 1 || Math.min(p[1], q[1]) * r + o * (1 - r) > by[2] + 0.05 ? 0 : Array.from({ length: n }, (_, f) => f).find((f) => Y(f) > by[i < 1 ? 1 : 0] + (i === 3 || i < 0 ? by[3] ?? 0 : 0) - fh * 0.05) ?? n; if (lo === n) continue;
    for (const [f, g] of up && lo < m ? [[lo, m], [m, n]] : [[lo, n]]) sbWall(F, a[0], a[1], b[0], b[1], hx, hz, Y(f), Y(g), c, win.tile, K.cell + 9 + i + win.x0 / 128, (win.x1 - win.x0) / 128, f - lo, g - f); const e = at(0.12, 0.05), g = at(0.88, 0.05), k = win.crop; if (k) hvtFine(K.s, () => hvtEach(n - lo, (j) => { const f = lo + j, h = Y(f + 1) - Y(f); sbWall(F, e[0], e[1], g[0], g[1], hx, hz, Y(f) + win.foot * h, Y(f) + win.top * h, K.white, k[0], K.cell + 9 + i + f + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128); }));
  }
  if (belts) hvtFine(K.s, () => { for (let f = 1; f <= n; f++) for (let i = -1; i < 4; i++) { const p = V(i, r + 0.07), q = V(i + 1, r + 0.07); sbWall(F, p[0], p[1], q[0], q[1], p[0] + q[0] - 2 * t, p[1] + q[1] - 2 * o, Y(f) - 0.2, Y(f) + (f < n ? 0.12 : 0), K.white); } }); return y;
}
// How far in from an end of the design a tower's middle stands, so that its side keeps hvtEdge, and its roof's brim keeps to the lot. Its middle stands HVT_FACE of its radius behind its front, and that front
// stands hvtOver in front of the wall.
const HVT_FACE = Math.cos(Math.PI / 8), hvtSet = (K: HvtKit, k: number, r: number) => r * HVT_FACE + (K.fl[k] === "street" ? hvtEdge(K, k) : r * 0.24 + (K.fl[k] === "gap" ? -0.08 : 0.04));
const hvtOver = (K: HvtKit, r: number, most = 0.5) => Math.max(0.06, Math.min(most, K.F.high - r * 0.24 - 0.03));
// `n` storeys behind turrets at the ends of a front (`ends`: which end, the turret's middle [t, o] and its radius). On a street or a gap the body steps back behind the turret's middle, so that no corner of it
// stands out past the turret's slanting faces. `skin` gives a part's skin by where it starts, or for the piece behind a turret. It returns its top and its parts, the main one first.
function hvtTurned(K: HvtKit, y0: number, n: number, fh: number, c: number, front: number, ends: [number, number, number, number][], skin: (from: number, behind: boolean) => HvtSkin): { y: number; P: HvtR[] } {
  let a = 0, z = K.w; const back: HvtR[] = [];
  for (const [k, t, o] of ends) { if (K.fl[k] === "party") continue; if (k) z = t; else a = t; back.push(k ? [t - 0.05, K.w, -K.d + 0.05, o] : [0, t + 0.05, -K.d + 0.05, o]); }
  back.forEach((P, i) => hvtLid(K.F, P, hvtMass(K, P, y0, n, fh, c, skin(0, true), { seed: 20 + i }) + 0.006, K.roof)); const P: HvtR = [a, z, -K.d, front]; return { y: hvtMass(K, P, y0, n, fh, c, skin(a, false)), P: [P, ...back] };
}
// Flat tops on hvtTurned's parts under one parapet: none stands where two parts meet.
const hvtTops = (K: HvtKit, P: HvtR[], y: number, ph: number, c: number, cap?: number) => P.forEach((Q) => hvtFlat(K, Q, y, ph, c, cap, [0, 1, 2, 3].filter((q) => q % 3 === 0 || (q === 1 ? Q[0] < 0.02 : Q[1] > K.w - 0.02))));
// hvtTurned's skin for a wall of windows whose columns are laid out over the whole front.
const hvtTurnedWalls = (K: HvtKit, W: HvtWall, r: number) => (from: number, behind: boolean): HvtSkin => hvtWalls(K, behind ? { ...W, at: [], cut: [r, r] } : { ...W, at: hvtCols(K.w, W).map((t) => t - from), in: (W.in ?? 0) - from, cut: undefined });
// A lantern on a roof: a small glass room, lit all night, under a pointed cap. It returns its top.
function hvtLamp(K: HvtKit, t: number, o: number, y: number, r: number, h = r * 2.1, c = K.roof): number {
  const F = K.F, v = y + h; hvtRings(F, t, o, [[r, y], [r, v]], () => HVT_AMBER, 6, () => true); hvtRings(F, t, o, [[r * 1.45, v - 0.05], [0, v + r * 1.7]], () => c, 6);
  hvtFine(F.s, () => { hvtRings(F, t, o, [[r * 1.25, y], [r * 1.25, y + h * 0.2], [r, y + h * 0.21]], () => K.white, 6); hvtRings(F, t, o, [[r, v - 0.06], [r * 1.45, v - 0.05]], () => shade(c, 0.6), 6); }); hvtVane(K, t, o, v + r * 1.5, 1.1); return v + r * 1.7;
}

// ---- timber and glass -----------------------------------------------------------------------------------------------
// A stick of timber, x wide, from p to q on a face, its front at o and its sides back to `back`. 2 triangles from afar.
function hvtStick(F: SbFace, p: HvtPt, q: HvtPt, x: number, o: number, c: number, back = 0) {
  const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy) || 1, nt = -dy / l * x / 2, ny = dt / l * x / 2, at = (v: HvtPt, k: number, e: number): SbP3 => [v[0] + nt * k, e, v[1] + ny * k];
  sbSlope(F, at(p, 1, o), at(q, 1, o), at(q, -1, o), at(p, -1, o), [0, 1, 0], c); hvtFine(F.s, () => { for (const k of [1, -1]) sbSlope(F, at(p, k, o), at(q, k, o), at(q, k, back), at(p, k, back), [nt * k, 0, ny * k], shade(c, ny * k > 0 ? 1.1 : 0.7)); });
}
const hvtSpread = (L: number, pitch: number, e = 0.4) => { const n = sbRound((L - 2 * e) / pitch, 1, 9); return Array.from({ length: n + 1 }, (_, i) => e + (L - 2 * e) * i / n); };
// A row of shrubs in a trough.
const hvtGreen = (K: HvtKit, A: HvtR, y: number, h = 0.7) => { hvtBox(K.F, A, y, y + h, 0x5f7f4c, "ft"); hvtFine(K.s, () => hvtBox(K.F, A, y, y + h, 0x5f7f4c, "lrb")); };
// A room of lamplit glass under a slab. 10 triangles from afar.
function hvtGlow(K: HvtKit, A: HvtR, y: number, h: number, c = K.dark, slab = 0.3): number {
  const F = K.F; for (const q of [0, 1, 2, 3]) { const S = hvtSide(K, A, q); sbQ(S, 0, S.L, 0, y, y + h, HVT_AMBER, HVT_LAMP); hvtFine(F.s, () => { if (q === 3) return; for (const t of hvtSpread(S.L, 1.5, 0.09)) sbQ(S, t - 0.05, t + 0.05, 0.03, y, y + h, c); }); }
  if (slab) { const E = hvtFit(K, hvtGrow(A, slab), 0.02); hvtBox(F, E, y + h, y + h + 0.22, c, "fblrt"); hvtFine(F.s, () => hvtWarm(F, E, y + h - 0.003)); } else hvtLid(F, A, y + h, c); return y + h + 0.22;
}
// A solid of glass over a plan of corners [t, o], each with a height of its own: storeys of panes on every side that shows, a lit tip where a side runs up to a point, and a roof over them from `hub`.
interface HvtShard { seed?: number; hub?: SbP3; roof?: number; tip?: boolean; line?: number }
function hvtShard(K: HvtKit, P: HvtPt[], y0: number, tops: number[], fh: number, c: number, q: HvtShard = {}) {
  const F = K.F, N = P.length, turn = Math.sign(P.reduce((v, p, i) => v + p[0] * P[(i + 1) % N][1] - P[(i + 1) % N][0] * p[1], 0)), mean = (f: (i: number) => number) => P.reduce((v, _, i) => v + f(i), 0) / N;
  const hub: SbP3 = q.hub ?? [mean((i) => P[i][0]), mean((i) => P[i][1]), mean((i) => tops[i])], roof = q.roof ?? shade(c, 0.7);
  P.forEach((p, i) => {
    const j = (i + 1) % N, r = P[j], dt = r[0] - p[0], dz = r[1] - p[1], l = Math.hypot(dt, dz); sbTri(F, hub, [p[0], p[1], tops[i]], [r[0], r[1], tops[j]], [0, 0, 1], roof); if (l < 0.05) return;
    const nx = dz / l * turn, nz = -dt / l * turn, lo = Math.min(tops[i], tops[j]), col = shade(c, 0.93 + 0.13 * nz + 0.1 * nx), at = (u: number, k: number): HvtPt => [p[0] + dt * u + nx * k, p[1] + dz * u + nz * k];
    sbWall(F, p[0], p[1], r[0], r[1], nx, nz, y0, lo, col); if (Math.abs(tops[i] - tops[j]) > 0.02) { const hi = tops[i] > tops[j] ? p : r, top: SbP3 = [hi[0], hi[1], Math.max(tops[i], tops[j])], tip = (v: SbP3, u: number): SbP3 => [top[0] + (v[0] - top[0]) * u + nx * 0.03, top[1] + (v[1] - top[1]) * u + nz * 0.03, top[2] + (v[2] - top[2]) * u - 0.1], a: SbP3 = [p[0], p[1], lo], z: SbP3 = [r[0], r[1], lo];
      sbTri(F, a, z, top, [nx, nz, 0], shade(col, 1.12)); if (q.tip && nz > 0.3) hvtTri(F, tip(a, 0.46), tip(z, 0.46), tip(top, 0), [nx, nz, 0], shade(col, 1.25), HVT_LAMP); }
    if (l < 1.3 || nz < -0.7 || (Math.abs(nx) > 0.9 && K.fl[nx < 0 ? 0 : 1] === "party" && (nx < 0 ? p[0] < 0.3 : p[0] > K.w - 0.3))) return;
    const e = Math.min(0.16, l * 0.1) / l, a = at(e, 0.03), z = at(1 - e, 0.03), n = Math.floor((lo - y0 + 0.4) / fh), k = sbRound(l / 2.7, 1);
    hvtEach(n, (f) => sbWall(F, a[0], a[1], z[0], z[1], nx, nz, y0 + f * fh + 0.95, Math.min(lo - 0.12, y0 + (f + 1) * fh - 0.5), lerpColor(c, 0xffffff, 0.5), HVT_STEEL[0], K.cell + f * 5 + i * 3 + (q.seed ?? 0), k, f + 1 - 62 / 128, 36 / 128));
    if (q.line !== undefined) hvtFine(F.s, () => { for (const u of [0, 1]) { const g = at(u ? 1 - 0.1 / l : 0, 0.05), h = at(u ? 1 : 0.1 / l, 0.05); sbWall(F, g[0], g[1], h[0], h[1], nx, nz, y0, lo, q.line!); } });
  });
}
// Buildings side by side on one front, each with its own height: a side shows over a lower neighbour. `top` draws what stands on each.
interface HvtSeg { t0: number; t1: number; n: number; o?: number; c?: number }
function hvtRow(K: HvtKit, y0: number, S: HvtSeg[], fh: number, skin: (i: number) => HvtSkin, top: (P: HvtR, y: number, i: number) => void) {
  S.forEach((g, i) => {
    const P: HvtR = [g.t0, g.t1, -K.d + 0.045 * i, (g.o ?? 0) - 0.045 * (i % 2)], side = (e?: HvtSeg) => (e && e.n < g.n ? y0 + e.n * fh : undefined); top(P, hvtMass(K, P, y0, g.n, fh, g.c ?? K.wall, skin(i), { l: side(S[i - 1]), r: side(S[i + 1]), seed: i * 9 }), i);
    if ((g.o ?? 0) < -0.2) hvtLid(K.F, [g.t0, g.t1, P[3], 0], y0 + 0.012, K.granite);
  });
}

// ---- the ground floor ---------------------------------------------------------------------------------------------
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function hvtCore(K: HvtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  hvtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall. Without a shop it is a wall like those over it, on a granite foot, whose windows keep to `cols` (places t in the design's frame). With one it is glass between posts under a plain
// band for a sign. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface HvtGround { gh: number; c?: number; mat?: HvtMat; win?: HvtWin; cols?: number[]; back?: number; lintel?: boolean; post?: "granite" | "wood"; pc?: number; corner?: number; band?: number; tall?: boolean; round?: boolean }
function hvtGround(K: HvtKit, A: HvtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh) : A.gh, y1 = SB_G + gh, c = A.c ?? K.wall, mat = A.mat ?? K.mat, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0;
  const yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 : 0, Math.min(3.2, gh - (b.shop ? 1.15 : 0.7))), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, granite = A.post !== "wood", pc = A.pc ?? (granite ? K.granite : K.white), rec = 0.32, dim = shade(c, 0.76), band = A.band ?? (granite ? pc : K.dark);
  const glass: SbCrop = b.year < 1975 ? sbOldShop(b.shop) : [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 28, 122, 128], win = A.win ?? (K.mat === "lap" ? HVT_SIX : HVT_STONE), cols = (A.cols ?? hvtCols(w, { win, pitch: 3 })).map((t) => (K.flip ? w - t : t)).sort((p, q) => p - q);
  // Shop glass over t0..t1 of a face, `n` panes with their posts in front. (The outer side of the first post and of the last is the next wall round the corner.)
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / 3.1, 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, o: number, thick: number, sides = [-1, 1]) => hvtFine(s, () => { sbQ(H, t - x / 2, t + x / 2, o, SB_G, yh, pc); for (const k of sides) sbWall(H, t + k * x / 2, o - thick, t + k * x / 2, o, k, 0, SB_G, yh, shade(pc, 0.82)); });
  const shopBay = (H: SbFace, t0: number, t1: number, seed: number) => { if (t1 - t0 < 0.05) return; const x = 0.42; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; } const { n, p } = panes(H, t0 + x, t1 - x, -rec, seed); hvtFine(s, () => sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1)); for (let i = 0; i <= n; i++) post(H, i ? (i < n ? t0 + x + p * i : t1 - x / 2) : t0 + x / 2, i % n ? 0.3 : x, 0, rec, i ? (i < n ? [-1, 1] : [-1]) : [1]); };
  // One window of a plain wall, and the wall itself with its granite foot.
  const sash = (H: SbFace, t: number, i: number) => {
    const x = Math.min(win.w, 2.5), h = yh - SB_G + 0.35; if (A.round) { hvtArch(K, H, t - x / 2, t + x / 2, SB_G + 1, yh - x / 2, x / 2, { lit: K.M(40 + i) < 0.6 }); return; }
    if (!win.crop) { sbQ(H, t - x / 2, t + x / 2, 0.026, SB_G + 0.52, SB_G + 0.42 + h, c, win.tile, K.cell + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, 1); return; }
    const a = SB_G + (A.tall ? 0.75 : 1), z = yh + 0.12; sbPic(H, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, K.white, K.cell + i * 3); if (A.back !== undefined) hvtFine(s, () => (A.lintel ? sbQ(H, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, A.back!) : sbQ(H, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, A.back!)));
  };
  const foot = (H: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.05) sbQ(H, t0, t1, Math.min(0.08, H.low - 0.004), SB_G, SB_G + 0.5, K.granite); };
  const plain = (H: SbFace, t0: number, t1: number) => { hvtCover(H, t0, t1, SB_G, y1, c, mat); foot(H, t0 + 0.012, t1 - 0.012); if (A.corner !== undefined) for (const t of [0.2, H.L - 0.2]) if (t > t0 + 0.19 && t < t1 - 0.19) sbQ(H, t - 0.18, t + 0.18, 0.062, SB_G + 0.52, y1, A.corner); };
  hvtLip(K, [0, w, -K.d, 0], y1);
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, FACADE.VICT_SASH); sbBody(b, s, R, yh, y1, band, fr, 0.06); const a = fr.includes(1) ? 0.06 : 0, z = w - (fr.includes(2) ? 0.06 : 0), H = { ...F, n: F.n + g };
    hvtCover(H, a, z, SB_G, yh, c, mat === "stone" ? "stone" : "lap"); hvtFine(s, () => { hvtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.granite); });
    if (b.shop) { for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i); } else cols.forEach((t, i) => { if ((t < k0 - 0.2 - win.w / 2 || t > k1 + 0.2 + win.w / 2) && t > 0.9 && t < w - 0.9) { const x = Math.min(win.w, 2.2) / 2; sbPic(H, t - x, t + x, 0.03, SB_G + 0.7, yh - 0.2, win.crop ?? HVT_PANES, K.white, K.cell + i); } });
    hvtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.white, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = granite ? 0.24 : 0.17, ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.2, w / 7), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    for (const t of ts) hvtColumn(F, t, -r * 1.32 - 0.02, SB_G, yh, r, granite ? pc : K.white, !granite && !!K.Mi(77, 2));
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; hvtCover(V, 0, V.L, SB_G, yh, c, mat); foot(V, 0.02, V.L - 0.02); hvtFine(s, () => { sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim); }); hvtCols(V.L, { win, pitch: 3.4 }, false).forEach((t, i) => sash(V, t, 9 + i)); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
    sbQ(F, 0, w, 0, yh, y1, band); for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) hvtFine(s, () => { sbWall(F, t, -0.06, t, 0, h, 0, yh, y1, band); sbWall(H, t, -0.06, t, 0, h, 0, SB_G, yh, dim); });
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), shop = b.shop > 0; hvtCore(K, y1, c, shop ? rec + 0.06 : 0.06);
    const middle = (p: number, q: number, ya: number, yb: number) => { if (q - p > 0.01 && yb - ya > 0.01) hvtCover(F, p, q, ya, yb, c, shop ? "plain" : mat); }, ym = shop ? yh : y1;   // (the wall round the door)
    if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; middle(t0, p, SB_G, ym); middle(z, t1, SB_G, ym); middle(p, z, C.y1 - 0.01, ym); } else middle(t0, t1, SB_G, ym);
    if (shop) { shopBay(F, 0, t0, 1); shopBay(F, t1, w, 31); hvtFine(s, () => { sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, yh, dim); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, yh, dim); }); sbQ(F, 0, w, 0, yh, y1, band); }
    else { plain(F, 0, t0); plain(F, t1, w); cols.forEach((t, i) => { if (t < k0 - 0.3 - win.w / 2 || t > k1 + 0.3 + win.w / 2) sash(F, t, i); }); }
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: K.white, stone: K.granite }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, K.white); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); if (shop) { shopBay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); } else { plain(H, 0, H.L); hvtCols(H.L, { win, pitch: 3 }, false).forEach((t, i) => sash(H, t, 20 + i)); } }
    for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t - h * 0.01, shop ? -rec - 0.06 : -0.06, t - h * 0.01, 0, h, 0, SB_G, y1, shade(c, 0.92));   // (a cm in, off the side of an entrance's frame)
  }
  if (b.shop || deep) for (const q of fr) sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.2, y1 - 0.02, 0.14, K.white, 0, "ftue");
  hvtLid(K.F, [0, w, -K.d, 0], y1 + 0.004, lerpColor(K.roof, 0x9a9184, 0.4)); return y1;
}

// ---- shade and storage --------------------------------------------------------------------------------------------
// An open top storey over a plan: a wall set back behind columns, with arches or a straight beam, lit under its ceiling. It returns its top.
function hvtLoggia(K: HvtKit, A: HvtR, y: number, h: number, q: { arch?: boolean; deep?: number; c?: number; pitch?: number; n?: number } = {}): number {
  const g = q.deep ?? 1.7, inside = (k: number) => (k ? A[1] < K.w - 0.02 : A[0] > 0.02) ? y : undefined;
  const v = hvtMass(K, [A[0], A[1], A[2], A[3] - g], y, q.n ?? 1, h, shade(K.wall, 0.94), hvtWalls(K, { win: HVT_HUNG, pitch: 3, mat: "plain" }), { l: inside(0), r: inside(1), seed: 31 });
  hvtLid(K.F, [A[0], A[1], A[3] - g, A[3]], y + 0.016, K.granite);
  hvtGallery(K, A[0], A[1], A[3] - g, A[3], y, q.n ?? 1, h, { posts: sbRound((A[1] - A[0]) / (q.pitch ?? 2.9), 1, 8) + 1, arch: q.arch, c: q.c ?? K.white, r: 0.2, board: true });
  return v;
}
// A low hipped roof of clay tile on deep eaves, with rafter ends under it. It returns the ridge's plan.
function hvtTiled(K: HvtKit, A: HvtR, y: number, rise: number, eave = 0.75, flat = 0, q: { front?: number; upright?: [boolean, boolean] } = {}): HvtR {
  const B = hvtHip(K, A, y, rise, K.roof, { eave, trim: K.wood, flat, ...q }), e = Math.min(eave, q.front ?? eave, K.F.high - 0.05) - 0.08;
  if (e > 0.2) hvtFine(K.s, () => { const n = sbRound((A[1] - A[0]) / 1.8, 2, 9); hvtEach(n, (i) => { const t = A[0] + (A[1] - A[0]) * (i + 0.5) / n; hvtBox(K.F, [t - 0.08, t + 0.08, A[3] + 0.02, A[3] + e], y - 0.2, y - 0.012, shade(K.wood, 0.8), "fulr"); }); });
  return B;
}
// An open lamplit room on four posts with a tiled cap, standing on a square of wall from y0 to y. It returns its top.
function hvtBelvedere(K: HvtKit, t: number, o: number, x: number, y0: number, y: number, h: number, q: { cap?: string; rise?: number; c?: number; bell?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.wall, A: HvtR = [t - x / 2, t + x / 2, o - x / 2, o + x / 2]; hvtBox(F, A, y0, y, c, "fblrt"); hvtFine(K.s, () => { const E = hvtGrow(A, 0.1); hvtBox(F, E, y - 0.24, y + 0.05, K.white, "fblrtu"); });
  return hvtOpen(K, hvtGrow(A, -0.06), y + (q.rise === undefined ? 0.051 : 0.052), h, q.cap ?? "pyramid", q.rise ?? x * 0.42, q.bell);
}
// The open room itself, over a plan: posts, arches, a lit core and a cap.
function hvtOpen(K: HvtKit, A: HvtR, y: number, h: number, cap: string, rise: number, bell = false): number {
  const F = K.F, z = hvtBelfry(K, A, y, h, { bell }), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.17;
  if (!bell) hvtRings(F, t, o, [[r, y + 0.17], [r, y + h * 0.9]], () => HVT_AMBER, 5, () => true); return hvtCap(K, A, z, rise, cap, K.roof, 0.5);
}
// A square tower at t = `at` (its near side), of `n` storeys from y0, with an open room on top. `hid`: the heights over which its two sides show. It returns its top.
function hvtTower(K: HvtKit, at: number, x: number, y0: number, n: number, fh: number, hid: [number, number], q: { c?: number; win?: HvtWin; open?: number; cap?: string; rise?: number; bell?: boolean; o?: number } = {}): number {
  const F = K.F, s = K.s, e = q.o ?? Math.min(0.34, F.high - 0.4), T: HvtR = [at, at + x, e - x, e], c = q.c ?? K.wall;
  const v = hvtMass(K, T, y0, n, fh, c, hvtWalls(K, { win: q.win ?? HVT_STONE, pitch: 2.4, n: x > 4.4 ? 2 : 1, in: 0.4, out: 0.4 }), { l: hid[0], r: hid[1], seed: 40 }); if (e > 0) hvtFine(s, () => hvtLid(F, T, y0 + 0.012, shade(c, 0.6), -1));
  hvtCornice(K, T, v, 0.45, 0.2, K.white); hvtLid(F, T, v + 0.006, K.white); return hvtOpen(K, hvtGrow(T, -0.14), v + 0.012, q.open ?? 2.5, q.cap ?? "pyramid", q.rise ?? x * 0.45, q.bell);
}
// The places of windows that keep clear of a tower between t0 and t1.
const hvtClear = (cols: number[], t0: number, t1: number, half = 0.95) => cols.filter((t) => t < t0 - half || t > t1 + half);
// A dome on a round tower: a cornice, a round shell and a lantern, or (`cone`) a wide cap of tile. It returns its top.
function hvtDome(K: HvtKit, t: number, o: number, r: number, y: number, kind: "dome" | "onion" | "cone", c = K.roof): number {
  const F = K.F, S: HvtPt[] = kind === "cone" ? [[1.2, 0], [0, 0.62]] : kind === "onion" ? [[1.02, 0], [1.12, 0.36], [0.72, 0.86], [0.2, 1.12], [0, 1.6]] : [[1.04, 0], [0.92, 0.42], [0.56, 0.78], [0.24, 0.9], [0, 0.901]];
  hvtRings(F, t, o, [[r * 1.2, y], [r * 1.2, y + 0.3]], () => K.white, 8); hvtFine(K.s, () => { hvtRings(F, t, o, [[r, y - 0.02], [r * 1.2, y]], () => shade(K.white, 0.6), 8); hvtRings(F, t, o, [[r * 1.2, y + 0.3], [r, y + 0.31]], () => K.white, 8); }); hvtRings(F, t, o, S.map(([u, k]): HvtPt => [u * r, y + 0.3 + k * r]), (j) => shade(c, j % 2 ? 0.94 : 1.04), 8);
  const top = y + 0.3 + S[S.length - 1][1] * r; if (kind !== "dome") { hvtVane(K, t, o, top - 0.15, 1.5); return top; }
  const q = r * 0.24, z = top + q * 2.4; hvtRings(F, t, o, [[q, top - 0.05], [q, z]], () => HVT_AMBER, 6, () => true); hvtRings(F, t, o, [[q * 1.5, z], [0, z + q * 1.6]], () => c, 6); hvtFine(K.s, () => hvtRings(F, t, o, [[q * 1.02, z - 0.02], [q * 1.5, z]], () => K.white, 6)); return z + q * 1.6;
}
// A sheaf of wheat in gilded stone: stalks drawn in by a band, and ears that lean out over it. It returns its top.
function hvtSheaf(K: HvtKit, t: number, o: number, r: number, y: number, h: number, c: number): number {
  const F = K.F, n = 8, at = (i: number, q: number, v: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * q, o + Math.sin(a) * q, v]; }, m = y + h * 0.34;
  hvtRings(F, t, o, [[r * 0.86, y], [r * 0.56, m]], () => shade(c, 0.92), n); hvtFine(K.s, () => hvtRings(F, t, o, [[r * 0.66, m - h * 0.06], [r * 0.66, m + h * 0.06]], () => K.dark, n)); hvtRings(F, t, o, [[r * 0.56, m], [r * 0.92, y + h * 0.66], [0, y + h * 0.661]], () => c, n); hvtRings(F, t, o, [[r * 0.8, y + h * 0.6], [0, y + h * 0.98]], () => shade(c, 0.86), 6);
  hvtEach(n, (i) => { const a = Math.PI * 2 * (i + 1) / n, p = at(i, r * 0.92, y + h * 0.66), q = at(i + 1, r * 0.92, y + h * 0.66), tip: SbP3 = [t + Math.cos(a) * r * 1.16, o + Math.sin(a) * r * 1.16, y + h]; sbTri(F, p, q, tip, [Math.cos(a), Math.sin(a), 0], shade(c, i % 2 ? 1.08 : 1)); sbTri(F, p, q, tip, [-Math.cos(a), -Math.sin(a), 0], shade(c, 0.74)); }); return y + h;
}
// A pergola over a plan: posts along its front, a beam, rafters that run back to the wall behind, and vines on part of it. 30 to 60 triangles from afar.
function hvtPergola(K: HvtKit, A: HvtR, y: number, h: number, q: { c?: number; vine?: number; bays?: number; back?: boolean } = {}) {
  const F = K.F, c = q.c ?? K.wood, w = A[1] - A[0], n = q.bays ?? sbRound(w / 3.6, 1, 4), m = sbRound(w / 1.4, 3, 9), o = A[3] - 0.22, v = y + h; if (w < 1 || A[3] - A[2] < 0.6) return;
  for (let i = 0; i <= n; i++) { const t = A[0] + 0.14 + (w - 0.28) * i / n; hvtBox(F, [t - 0.12, t + 0.12, o - 0.12, o + 0.12], y, v - 0.25, c, "f"); hvtFine(K.s, () => hvtBox(F, [t - 0.12, t + 0.12, o - 0.12, o + 0.12], y, v - 0.25, c, "blr")); if (q.back) hvtFine(K.s, () => hvtBox(F, [t - 0.12, t + 0.12, A[2] + 0.1, A[2] + 0.34], y, v, c, "flrb")); }
  hvtBox(F, [A[0], A[1], o - 0.09, o + 0.14], v - 0.27, v, c, "f"); hvtFine(K.s, () => { hvtBox(F, [A[0], A[1], o - 0.09, o + 0.14], v - 0.27, v, c, "bulrt"); if (q.back) hvtBox(F, [A[0], A[1], A[2] + 0.12, A[2] + 0.32], v - 0.27, v, c, "fbulrt"); });
  hvtEach(m, (i) => { const t = A[0] + 0.12 + (w - 0.24) * i / (m - 1), R: HvtR = [t - 0.07, t + 0.07, A[2] + 0.012, A[3]], f = () => hvtBox(F, R, v - 0.05, v + 0.17, shade(c, 1.1), "ft"); if (i % 2) hvtFine(K.s, f); else f(); hvtFine(K.s, () => hvtBox(F, R, v - 0.05, v + 0.17, c, "lru")); });
  const u = q.vine ?? 0.45; if (u > 0) { const a = A[0] + w * (1 - u) * K.M(83), R: HvtR = [a + 0.1, a + w * u - 0.1, A[2] + 0.1, A[3] - 0.06]; hvtBox(F, R, v + 0.1, v + 0.42, K.vine, "ft"); hvtFine(K.s, () => { hvtBox(F, R, v + 0.1, v + 0.42, K.vine, "lrbu"); hvtBox(F, [R[0], R[0] + Math.min(0.7, w * 0.12), A[3] - 0.05, A[3] + 0.06], v - 0.95, v + 0.3, shade(K.vine, 0.85), "fblr"); }); }
  hvtFine(K.s, () => hvtEach(n, (i) => { const t = A[0] + w * (i + 0.5) / n; hvtBox(F, [t - 0.13, t + 0.13, o - 0.1, o + 0.12], v - 0.68, v - 0.28, HVT_AMBER, "ltr"); hvtQuad(F, [t - 0.13, o + 0.13, v - 0.68], [t + 0.13, o + 0.13, v - 0.68], [t + 0.13, o + 0.13, v - 0.28], [t - 0.13, o + 0.13, v - 0.28], [0, 1, 0], HVT_AMBER, HVT_SHINE); }));
}
// A thin roof bent along the front through the points P [t, y], from o0 (the back) to o1, `th` thick, with a timber ceiling lit after dark. 6 triangles a stretch.
function hvtRibbon(K: HvtKit, P: HvtPt[], o0: number, o1: number, th: number, c: number, q: { edge?: number } = {}) {
  const F = K.F, n = P.length - 1;
  hvtEach(n, (i) => {
    const [a, u] = P[i], [z, v] = P[i + 1], up: SbP3 = [u - v, 0, z - a];
    sbSlope(F, [a, o0, u + th], [z, o0, v + th], [z, o1, v + th], [a, o1, u + th], up, shade(c, 1.02 + 0.1 * Math.sign(u - v) * F.da)); hvtQuad(F, [a, o0, u], [z, o0, v], [z, o1, v], [a, o1, u], [v - u, 0, a - z], 0xd8a060, HVT_SHINE); sbSlope(F, [a, o1, u], [z, o1, v], [z, o1, v + th], [a, o1, u + th], [0, 1, 0], q.edge ?? K.white);
    hvtFine(F.s, () => sbSlope(F, [a, o0, u], [z, o0, v], [z, o0, v + th], [a, o0, u + th], [0, -1, 0], q.edge ?? K.white));
  });
  for (const [i, k] of [[0, -1], [n, 1]]) { const [t, y] = P[i]; sbSlope(F, [t, o0, y], [t, o1, y], [t, o1, y + th], [t, o0, y + th], [k, 0, 0], shade(q.edge ?? K.white, 0.9)); }
}
// Points along a curve f(u), u from 0 to 1, over t0 to t1.
const hvtCurve = (t0: number, t1: number, n: number, f: (u: number) => number): HvtPt[] => Array.from({ length: n + 1 }, (_, i): HvtPt => [t0 + (t1 - t0) * i / n, f(i / n)]);
// Slabs and fins in front of a wall at `back`, out to `front`: an egg-crate. `n` storeys from y0 with `m` bays; `slabs` or `fins` left out make plain shelves or plain fins. 6 triangles a slab or a fin.
function hvtCrate(K: HvtKit, t0: number, t1: number, back: number, front: number, y0: number, n: number, fh: number, m: number, c: number, q: { slabs?: boolean; fins?: boolean; up?: number; fc?: number } = {}) {
  const F = K.F, x = 0.13, y1 = y0 + n * fh, fc = q.fc ?? c;
  if (q.slabs !== false) for (let f = 1; f <= n; f++) hvtBox(F, [t0 + 0.02, t1 - 0.02, back - 0.05, front - 0.06], y0 + f * fh - 0.2, y0 + f * fh - 0.01, c, "ftu");
  if (q.fins !== false) hvtEach(m + 1, (i) => { const t = t0 + x + 0.03 + (t1 - t0 - 2 * x - 0.06) * i / m; hvtBox(F, [t - x, t + x, back - 0.04, front], y0 + 0.02, y1 + (q.up ?? 0.02), fc, q.up ? "flrt" : "flr"); if (q.up) hvtFine(F.s, () => hvtBox(F, [t - x, t + x, back - 0.04, front], y1, y1 + q.up!, fc, "b")); });
  hvtFine(F.s, () => hvtLid(F, [t0 + 0.02, t1 - 0.02, back, front], y0 + 0.014, lerpColor(K.roof, 0xa89880, 0.5)));
}
// Upright slats of timber over glass: boards of `x` m over each bay of `p` m.
const hvtSlats = (K: HvtKit, q: { p?: number; share?: number; c?: number } = {}): HvtSkin => (F, y0, n, fh, c, seed) => {
  hvtBands(K, { mat: "plain", m: 0.12, sill: 0.45 })(F, y0, n, fh, shade(c, 0.6), seed); if (!hvtFull(K, F)) return; const L = F.L, m = sbRound(L / (q.p ?? 2.1), 1, 10), p = L / m, x = p * (q.share ?? 0.5), col = q.c ?? c, y1 = y0 + n * fh;
  hvtEach(m, (i) => { const a = p * i + (p - x) * hash2(i, seed, 5, K.b.model), k = sbRound(x / 0.42, 2, 5); sbQ(F, a, a + x, 0.1, y0 + 0.04, y1 - 0.04, col, FACADE.INDUSTRIAL, 0, x / 2, 0.06, 0.6); hvtFine(F.s, () => { hvtEach(k, (j) => sbQ(F, a + x * (j + 0.2) / k, a + x * (j + 0.65) / k, 0.17, y0 + 0.02, y1 - 0.02, shade(col, 1.14))); for (const e of [a, a + x]) sbWall(F, e, 0, e, 0.1, e === a ? -1 : 1, 0, y0 + 0.04, y1 - 0.04, shade(col, 0.7)); }); });
};
// A barrel vault whose round end faces the street, with a fan of glass in it. It returns its top.
function hvtVault(K: HvtKit, A: HvtR, y: number, rise: number, q: { end?: number; eave?: number; c?: number; side?: number; share?: number } = {}): number {
  const e = q.eave ?? 0.3, v = hvtCross(K, A, y, rise, { shape: "arc", side: q.side ?? 0.02, eave: e, end: q.end ?? K.wall, c: q.c, rake: 0.3 }), m = (A[0] + A[1]) / 2, x = (A[1] - A[0]) / 2 * (q.share ?? 0.62);
  hvtArch(K, K.F, m - x, m + x, y + 0.45, y + 0.5, rise * 0.68, { o: A[3] + e + 0.04, keep: true, k: 0.16 }); return v;
}

// ---- 1878 to 1926: springs hotels ---------------------------------------------------------------------------------------
// Resorts of painted wood and plaster where guests sat in the shade. Its model picks verandahs on every floor under twin belvederes; a domed corner; two round towers with a pergola between; a belvedere in three
// tiers; two wings with verandahs strung between; a round pavilion in the middle; floors that step down along the street; or one great low gable over the verandahs.
export const hvtHotel: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.2 + 0.15 * M(2), A: HvtR = [0, w, -K.d, 0], wood = b.mat === "wood", win = wood ? HVT_SIX : HVT_STONE;
  const shut = lerpColor(b.accent, K.dark, 0.25), W: HvtWall = { win, pitch: 2.9, corner: wood ? K.white : undefined, back: shut }, y1 = hvtGround(K, { gh: 4.1, win, cols: hvtCols(w, W), post: "wood", tall: true, back: shut, band: b.shop ? K.dark : K.white });
  const gal = Math.min(1.9, d * 0.15), low = Math.min(3.2, d * 0.2), n = Math.max(1, up - 1), deck = (t0: number, t1: number, y = y1) => hvtLid(F, [t0, t1, -gal, 0], y + 0.014, lerpColor(K.roof, 0xa89880, 0.5));
  const porch = (t0: number, t1: number, floors: number, arch: boolean, pitch = 3) => { deck(t0, t1); hvtGallery(K, t0, t1, -gal, 0, y1, floors, fh, { posts: sbRound((t1 - t0) / pitch, 1, 9) + 1, r: 0.16, arch }); };
  const inner = hvtWalls(K, { ...W, corner: undefined, back: undefined });
  if (kind === 0) {
    const y = hvtMass(K, [0, w, -K.d, -gal], y1, up, fh, c, inner); porch(0, w, up, M(4) < 0.5); hvtTiled(K, A, y, low, 0.6); const x = hvtClamp(w * 0.16, 2.3, 3.8);
    for (const u of [0.18, 0.82]) hvtBelvedere(K, hvtClamp(w * u, x / 2 + 0.6, w - x / 2 - 0.6), -d * 0.36, x, y + 0.4, y + low + 0.5, 2.1, { rise: x * 0.62, c: K.two });
  } else if (kind === 1) {
    const r = hvtClamp(w * 0.19, 1.9, 3.7), o = hvtOver(K, r) - r * HVT_FACE, t = hvtSet(K, 0, r), a = t + r * HVT_FACE + 0.06, { y, P } = hvtTurned(K, y1, n, fh, c, -gal, [[0, t, o, r]], (from, behind) => hvtWalls(K, { ...W, corner: undefined, cut: [r, r], at: behind ? [] : hvtCols(w, { ...W, in: a + 0.1, out: 0.3 }).map((v) => v - from) }));
    porch(a, w, n, true); hvtTiled(K, [P[0][0], w, -K.d, 0], y + 0.01, low, 0.6, 0, { front: Math.max(0.1, hvtOver(K, r) - 0.14) }); const v = hvtTurret(K, t, o, r, y1 + 0.02, n + 1, fh, c, hvtBy(K, 0, y, -gal, 2, hvtClimb(K, o, r, Math.max(0.1, hvtOver(K, r) - 0.14), low)), win); hvtDome(K, t, o, r, v, "dome", lerpColor(K.roof, b.accent, 0.3)); hvtChimney(K, w * 0.75, -d * 0.6, y + low * 0.4, y + low + 1.2, K.granite);
  } else if (kind === 2) {
    const r = hvtClamp(w * 0.13, 1.45, 2.7), o = hvtOver(K, r) - r * HVT_FACE, ta = hvtSet(K, 0, r), tb = w - hvtSet(K, 1, r), a = ta + r * HVT_FACE + 0.1, z = tb - r * HVT_FACE - 0.1, { y, P } = hvtTurned(K, y1, n, fh, c, 0, [[0, ta, o, r], [1, tb, o, r]], hvtTurnedWalls(K, { ...W, corner: undefined, in: a, out: w - z }, r));
    for (const [i, t] of [ta, tb].entries()) { const v = hvtTurret(K, t, o, r, y1 + 0.02, n + (up > 3 ? 2 - i : 1), fh, i ? K.two : c, hvtBy(K, i, y, 0, 0, 0.85), win); hvtDome(K, t, o, r, v, "cone"); } hvtTops(K, P, y, 0.85, c); hvtPergola(K, [a + 0.3, z - 0.3, -d * 0.45, -0.4], y + 0.03, 2.7, { back: true, vine: 0.5 });
  } else if (kind === 3) {
    const y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, W)); hvtTiled(K, A, y, low, 0.75, 0.35); let x = hvtClamp(w * 0.36, 4.4, Math.min(9, d * 0.62)), v = y + 0.6; const o = -d * 0.44, m = w / 2;
    for (const [i, h] of [fh + 0.9, 2.5].entries()) { const Q: HvtR = [m - x / 2, m + x / 2, o - x / 2, o + x / 2]; hvtBox(F, Q, v, v + h, i ? K.two : c, "fblr"); const k = i ? 2 : 3, f = i ? 0.2 : h - 2.3; hvtEach(k, (j) => { const t = m + x * ((j + 0.5) / k - 0.5), e = x / k * 0.36; sbQ({ ...F, n: F.n - Q[3] }, t - e, t + e, 0.03, v + f, v + h - 0.3, HVT_PANE, HVT_LAMP); }); v += h; hvtTiled(K, Q, v, x * 0.2, 0.7, 0.3); v += x * 0.2 - 0.1; x *= 0.6; }
    hvtBelvedere(K, m, o, x, v, v + 0.7, 1.9, { rise: x * 0.8 }); hvtFine(s, () => { const e = Math.min(1.1, F.high - 0.05); if (e > 0.4) { sbSkirt(F, 0, w, y1 + 0.02, 0.7, e, K.roof, -0.01); for (const [q, t, u] of [[F.c0, -e, -0.01], [F.c1, w + e, w + 0.01]] as const) if (q) { sbTri(F, [t, e, y1 + 0.02], [t, 0, y1 + 0.02], [u, 0.01, y1 + 0.72], [t, 0, 0.5], shade(K.roof, 0.86)); sbTri(F, [t, 0, y1 + 0.02], [u, 0, y1 + 0.02], [u, 0.01, y1 + 0.72], [0, -1, 0], shade(K.roof, 0.8)); } } });   // (its mitred ends)
  } else if (kind === 4) {
    const x = hvtClamp(w * 0.27, 3.3, 8), L: HvtR = [0, x, -K.d, 0], R: HvtR = [w - x, w, -K.d + 0.05, -0.03], B: HvtR = [x, w - x, -K.d + 0.1, -gal], sk = hvtWalls(K, { ...W, pitch: 2.5, in: 0.3 }), v = hvtMass(K, B, y1, n, fh, K.two, inner, { seed: 5 }), y = hvtMass(K, L, y1, up, fh, c, sk, { r: v + 2.1 }); hvtMass(K, R, y1, up, fh, c, sk, { l: v + 2.1, seed: 9 });
    porch(x + 0.02, w - x - 0.02, n, true, 2.5); hvtLong(K, [x, w - x, B[2], 0], v, 1.9, { side: -0.02, eave: 0.3, trim: K.wood }); for (const Q of [L, R]) hvtTiled(K, Q, y, Math.min(3.4, x * 0.42), 0.7); const q = hvtClamp((w - 2 * x) * 0.34, 1.9, 3.2); hvtBelvedere(K, w / 2, -d * 0.6, q, v + 0.6, v + (up > n ? fh : 1.2) + 1, 2.2, { cap: "bell", rise: q * 0.9 });
  } else if (kind === 5) {
    const r = hvtClamp(w * 0.2, 2.2, 4.3), t = w / 2, o = hvtOver(K, r, 0.7) - r * HVT_FACE, y = hvtMass(K, [0, w, -K.d, -gal], y1, n, fh, c, hvtWalls(K, { ...W, corner: undefined, at: hvtClear(hvtCols(w, W), t - r, t + r) })); porch(0, t - r * 0.98, n, false); porch(t + r * 0.98, w, n, false); hvtLid(F, [t - r, t + r, -gal, 0], y - 0.02, K.roof);
    hvtTiled(K, A, y, low, Math.max(0.1, hvtOver(K, r, 0.7) - 0.14)); const v = hvtTurret(K, t, o, r, y1 + 0.02, n + 1, fh, K.two, [y, y, -gal, 2, hvtClimb(K, o, r, Math.max(0.1, hvtOver(K, r, 0.7) - 0.14), low)], win); hvtRings(F, t, o, [[r * 0.98, v], [r * 1.18, v + 0.02], [r * 1.18, v + 0.24], [r * 0.52, v + 0.24 + r * 0.34]], (j) => (j < 2 ? K.wood : K.roof), 8); const q = r * 0.5, z = v + 0.2 + r * 0.34; hvtRings(F, t, o, [[q, z - 0.1], [q, z + 1.7]], () => HVT_AMBER, 8, () => true); hvtDome(K, t, o, q * 1.02, z + 1.7, "cone");
    hvtFine(s, () => hvtEach(4, (i) => { const g = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(g) * q * 1.06, o + Math.sin(g) * q * 1.06); s.tubeSeg(X, z + 0.85, Z, 0.09, 1.72, K.white, 4); }));
  } else if (kind === 6) {
    const k = 3, S: HvtSeg[] = [0.4, 0.72, 1].map((u, i) => ({ t0: i ? w * [0.4, 0.72][i - 1] : 0, t1: w * u, n: Math.max(1, up - i), o: -gal, c: i === 1 ? K.two : c })); hvtRow(K, y1, S, fh, () => inner, (P, y, i) => {
      const lower = i === k - 1 || S[i].n === S[i + 1].n ? 0 : 1; hvtGallery(K, P[0], P[1], P[3], -0.02 * i, y1 + 0.02, S[i].n, (y - y1 - 0.02) / S[i].n, { posts: sbRound((P[1] - P[0]) / 2.8, 1, 5) + 1, r: 0.16, arch: i === 1 });
      const Q: HvtR = [P[0] + (i ? 0.02 : 0), P[1] - (i < k - 1 && !lower ? 0.02 : 0), P[2], -0.02 * i]; if (i < k - 1 || up < 3) hvtTiled(K, Q, y + 0.01 * i, Math.min(2.6, (P[1] - P[0]) * 0.24), i ? 0.4 : 0.6); else { hvtLid(F, Q, y + 0.03, K.granite); hvtRailing(K, hvtGrow(Q, -0.06), y + 0.034, 0.85); hvtPergola(K, [Q[0] + 0.5, Q[1] - 0.5, -d * 0.55, Q[3] - 0.7], y + 0.036, 2.5, { back: true }); }
      if (!i) { const x = hvtClamp((P[1] - P[0]) * 0.4, 2.2, 3.4); hvtBelvedere(K, (P[0] + P[1]) / 2, -d * 0.42, x, y + 0.5, y + 2.9, 2.1, { rise: x * 0.55 }); } });
  } else {
    const y = hvtMass(K, [0, w, -K.d, -gal], y1, n, fh, c, inner), k = sbRound(w / 19, 1, 2), p = w / k, h = Math.min(p * 0.27, 5.6), e = Math.min(0.62, F.high - 0.1); porch(0, w, n, false, 3.4); hvtLid(F, A, y + 0.004, K.roof);
    hvtEach(k, (i) => { const m = p * (i + 0.5), Q: HvtR = [p * i + (i ? 0.01 : 0), p * (i + 1) - (i < k - 1 ? 0.01 : 0), -K.d + 0.03 * i, 0], v = y + 0.008; hvtCross(K, Q, v, h, { side: 0.3, eave: e - 0.04 * i, trim: K.wood, end: K.two, rake: 0.42 }); const q = Math.min(1.5, p * 0.12), z = v + h * 0.62; hvtArch(K, F, m - q, m + q, v + 0.55, Math.max(v + 0.6, z - q * 0.6), q * 0.6, { o: e, keep: true }); hvtFine(s, () => { for (const j of [-1, 1]) hvtStick(F, [m + j * p * 0.36, v + 0.1], [m + j * p * 0.1, v + h * 0.86], 0.2, e + 0.1, K.wood, e - 0.02); }); });
    const x = hvtClamp(w * 0.11, 1.8, 2.8); hvtBelvedere(K, k > 1 ? w / 2 : w * 0.5, -d * 0.62, x, y + 0.5, y + h + (k > 1 ? -0.6 : 0.7), 1.9, { cap: "bell", rise: x });
  }
};

// ---- 1890 to 1928: harvest banks -----------------------------------------------------------------------------------------
// The growers' savings behind thick stone. Its model picks one great arch between pylons; a domed corner drum; a temple front; a barrel vault with a fan of glass; two squat towers; a round granary under a sheaf of
// wheat; or tall arches under a deep tiled roof with a square lantern.
export const hvtBank: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = up < 3 ? 4.1 : 3.6, A: HvtR = [0, w, -K.d, 0], brick = K.mat === "brick", win = brick ? HVT_BRICK : HVT_STONE, pale = lerpColor(c, 0xf2e4c4, brick ? 0.72 : 0.5), base = brick ? lerpColor(K.granite, c, 0.2) : shade(c, 0.86), gold = lerpColor(pale, 0xd9a23c, 0.6);
  const W: HvtWall = { win, pitch: 3.1, back: win.crop ? pale : undefined, lintel: true }, y1 = hvtGround(K, { gh: 4.6, c: base, mat: "stone", win: HVT_STONE, cols: hvtCols(w, W), back: pale, lintel: true, pc: base, round: kind === 6 }), H = up * fh; sbBar(F, 0, w, y1 - 0.34, y1 - 0.01, 0.16, pale, 0, "ftu");
  if (kind === 0) {
    const x = Math.min(w * 0.27, 6.2), m = w / 2, rise = Math.min(x, H * 0.6), y = hvtMass(K, A, y1, up, fh, c, (S, z, n, h, col, seed) => { if (S.which) { hvtWalls(K, W)(S, z, n, h, col, seed); return; } hvtWalls(K, { ...W, at: hvtClear(hvtCols(w, W), m - x - 1.5, m + x + 1.5, 0.75) })(S, z, n, h, col, seed); hvtArch(K, S, m - x, m + x, z + 0.35, z + n * h - rise - 0.75, rise, { ring: pale, k: 0.62, keep: true, n: 6, m: n + 1, o: 0.03 }); });
    const e = Math.min(0.42, F.high - 0.3); for (const t of [m - x - 1.45, m + x + 0.75]) if (t > 0.1 && t + 0.7 < w - 0.1) hvtBox(F, [t, t + 0.7, 0.01, e], y1 + 0.02, y + 1.2, pale); hvtFlat(K, A, y, 0.9, c, pale); for (const [i, u] of [0.62, 0.42, 0.22].entries()) hvtBox(F, [m - w * u / 2, m + w * u / 2, -1.6 + 0.05 * i, 0.05 - 0.05 * i], y + (i ? 0.6 + i * 0.9 : 0.021), y + 1.7 + i * 0.9, i % 2 ? pale : c);
    hvtSheaf(K, m, -0.8, 0.95, y + 3.5, 2.3, gold);
  } else if (kind === 1) {
    const r = hvtClamp(w * 0.2, 2, 3.7), o = hvtOver(K, r) - r * HVT_FACE, t = hvtSet(K, 0, r), a = t + r * HVT_FACE + 0.1, { y, P } = hvtTurned(K, y1, up, fh, c, 0, [[0, t, o, r]], hvtTurnedWalls(K, { ...W, in: a + 0.1, out: 0.3, pier: 0.6, pc: pale }, r)), v = hvtTurret(K, t, o, r, y1 + 0.02, up, fh, pale, hvtBy(K, 0, y), HVT_STONE), g = v + 1.35;
    hvtTops(K, P, y, 0.9, c, pale); sbBar(F, a, w, y - 0.1, y + 0.3, 0.45, pale, 0, "ftueb"); hvtRings(F, t, o, [[r, v], [r, g]], () => pale, 8); hvtRings(F, t, o, [[r, g], [r, g + 1.5]], () => HVT_PANE, 8, () => true); hvtFine(s, () => hvtEach(8, (i) => { const q = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(q) * r * 1.02, o + Math.sin(q) * r * 1.02); s.tubeSeg(X, g + 0.75, Z, 0.16, 1.5, pale, 4); })); hvtDome(K, t, o, r, g + 1.5, "dome", gold);
  } else if (kind === 2) {
    const g = Math.min(w - 2.4, 15), a = (w - g) / 2, z = a + g, deep = 1.7, L: HvtR = [0, a, -K.d, 0], R: HvtR = [z, w, -K.d + 0.05, -0.03], B: HvtR = [a, z, -K.d + 0.1, -deep], sk = hvtWalls(K, { ...W, pitch: 2.8, in: 0.2 }), solid: HvtSkin = (S, q, n, h, col) => hvtCover(S, 0, S.L, q, q + n * h, col, K.mat), y = hvtMass(K, L, y1, up, fh, c, a > 2.4 ? sk : solid, { r: y1 }); hvtMass(K, R, y1, up, fh, c, a > 2.4 ? sk : solid, { l: y1, seed: 9 }); hvtMass(K, B, y1, up, fh, c, hvtGreat(K, { h: up, pitch: 3, ring: pale }), { seed: 5 });
    hvtLid(F, [a, z, -deep, 0], y1 + 0.014, K.granite); const k = sbRound(g / 2.7, 2, 6); hvtEach(k + 1, (i) => hvtColumn(F, a + 0.55 + (g - 1.1) * i / k, -0.62, y1 + 0.01, y - 0.02, 0.4, pale)); hvtBox(F, [a - 0.35, z + 0.35, -deep - 0.1, Math.min(0.2, F.high - 0.3)], y - 0.02, y + 0.9, pale, "flru"); hvtBox(F, [a + 0.02, z - 0.02, -K.d + 0.17, -deep - 0.1], y, y + 0.9, shade(c, 0.94), "blr"); hvtFine(s, () => hvtWarm(F, [a + 0.05, z - 0.05, -deep + 0.02, -0.04], y - 0.03));
    for (const Q of [L, R]) hvtFlat(K, Q, y, 0.75, c, pale); hvtCross(K, [a - 0.3, z + 0.3, -K.d + 0.15, 0.1], y + 0.9, g * 0.2, { side: 0.1, eave: 0.3, trim: pale, end: c, rake: 0.4 }); hvtFine(s, () => { const e = 0.46, q = y + 1.3; hvtEach(5, (i) => { const f = Math.PI * (i + 0.5) / 5, r = g * 0.1; sbTri(F, [w / 2, e, q], [w / 2 - Math.cos(f - 0.2) * r, e, q + Math.sin(f - 0.2) * r], [w / 2 - Math.cos(f + 0.2) * r, e, q + Math.sin(f + 0.2) * r], [0, 1, 0], gold); }); });
  } else if (kind === 3) {
    const g = Math.min(w - (w > 15 ? 5 : 0), 14), a = (w - g) / 2, n = Math.max(1, up - 1), y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, { ...W, pier: 0.55, pc: pale })), Q: HvtR = [a + 0.02, a + g - 0.02, -K.d + 0.03, 0]; hvtFlat(K, A, y, 0.7, c, pale); const h = Math.min(g * 0.5, 6.4, 3.2 + up * fh * 0.5), e = Math.min(0.4, F.high - 0.2);
    const z = up > 1 ? hvtMass(K, Q, y + 0.03, 1, fh - 0.9, c, (S, q, m, u, col) => hvtCover(S, 0, S.L, q, q + m * u, col, K.mat), { l: y, r: y, seed: 9 }) : y + 0.03; hvtVault(K, Q, z, h, { end: pale, eave: e, side: 0.05, share: 0.68 }); hvtFine(s, () => hvtEach(5, (i) => { const f = Math.PI * (i + 1) / 6; hvtStick(F, [w / 2, z + 0.6], [w / 2 - Math.cos(f) * g * 0.3, z + 0.6 + Math.sin(f) * h * 0.62], 0.16, e + 0.12, gold, e + 0.05); }));
    if (a > 1.2) for (const t of [a / 2, w - a / 2]) hvtBelvedere(K, t, -1.5, Math.min(1.9, a * 0.8), y + 0.03, y + 1.4, 1.6, { cap: "bell", rise: 1.5, c });
  } else if (kind === 4) {
    const x = hvtClamp(w * 0.25, 2.8, 6), n = Math.max(1, up - 1), S: HvtSeg[] = [{ t0: 0, t1: x, n: up }, { t0: x, t1: w - x, n, o: -0.9 }, { t0: w - x, t1: w, n: up }]; hvtRow(K, y1, S, fh, (i) => (i === 1 ? hvtGreat(K, { h: n, pitch: 3.2, ring: pale, most: 2.6, n: w < 20 ? 1 : 3 }) : hvtWalls(K, { win, pitch: 2.8, in: 0.6, corner: pale, back: W.back, lintel: true })), (P, y, i) => {
      if (i === 1) { hvtFlat(K, P, y, 0.8, c, pale); return; } hvtCornice(K, P, y, 0.6, 0.3, pale); hvtLid(F, P, y + 0.024, pale); const q = x * 0.74, T: HvtR = [(P[0] + P[1] - q) / 2, (P[0] + P[1] + q) / 2, -q - 0.3, -0.3]; const v = y + 0.026; hvtBox(F, T, v, v + 1.7, c, "fblr"); hvtFine(s, () => sbQ(hvtSide(K, T, 0), q * 0.2, q * 0.8, 0.03, v + 0.5, v + 1.3, HVT_AMBER, HVT_LAMP));
      const E = hvtGrow(T, 0.14); hvtFrus(F, E, v + 1.7, E, v + 2, pale); hvtLid(F, E, v + 1.7, shade(pale, 0.6), -1); hvtFrus(F, E, v + 2, hvtScale(E, 0.2), v + 2 + q * 0.85, K.roof); hvtSheaf(K, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2, q * 0.22, v + 1.98 + q * 0.85, 1.5, gold); });
  } else if (kind === 5) {
    const r = hvtClamp(w * 0.23, 2.2, 4.4), t = w / 2, o = hvtOver(K, r, 0.7) - r * HVT_FACE, n = Math.max(1, up - 1), y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, { ...W, at: hvtClear(hvtCols(w, W), t - r, t + r) })); hvtFlat(K, A, y, 0.8, c, pale); const v = hvtTurret(K, t, o, r, y1 + 0.02, n + 1, fh, pale, [y, y, 0, 0, 0.8], HVT_STONE);
    hvtRings(F, t, o, [[r * 0.99, v], [r * 1.14, v + 0.04], [r * 1.14, v + 0.5], [r * 0.8, v + 0.52]], () => pale, 8); hvtSheaf(K, t, o, r * 1.0, v + 0.5, r * 1.7, gold); for (const q of [t - r - 1.4, t + r + 1.4]) if (q > 1 && q < w - 1) hvtFine(s, () => hvtSheaf(K, q, -0.7, 0.5, y + 0.8, 1.3, pale));
  } else {
    const y = hvtMass(K, A, y1, up, fh, c, hvtGreat(K, { h: up, pitch: 4.2, ring: pale, k: 0.34, most: 2.9, pier: 0.7, pc: pale })); hvtCornice(K, A, y, 0.5, 0.25, pale); hvtTiled(K, A, y + 0.004, Math.min(3, d * 0.2), 0.85, 0.3); const x = hvtClamp(w * 0.24, 2.6, 4.2), t = hvtClamp(w * (0.25 + 0.5 * M(5)), x / 2 + 0.8, w - x / 2 - 0.8); hvtBelvedere(K, t, -d * 0.42, x, y + 0.5, y + 3.7, 2.3, { rise: x * 0.4, c, bell: true });
  }
};

// ---- 1908 to 1948: fruit exchanges ----------------------------------------------------------------------------------------
// The packers' and shippers' offices round the plaza: plaster below, an open loggia under a tiled roof on top. Its model picks a loggia with a tower at its end; a tall tower in the middle; a round corner open at the
// top; two towers with a loggia hung between; tiled steps up to a lantern; gabled bays with arches as tall as the house; a rounded front with a lit pylon; or a court behind an arcade.
export const hvtExchange: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.3 + 0.12 * M(2), A: HvtR = [0, w, -K.d, 0], brick = K.mat === "brick", win = brick ? HVT_BRICK : HVT_STONE, pale = lerpColor(c, 0xf6ead0, 0.6), base = lerpColor(c, K.granite, 0.6);
  const W: HvtWall = { win, pitch: 3, frame: K.white }, y1 = hvtGround(K, { gh: 4.6, c: base, mat: "stone", win: HVT_STONE, cols: hvtCols(w, W), pc: base, round: kind === 0 || kind === 7 }), low = Math.min(3, d * 0.19), n = Math.max(1, up - 1); sbBar(F, 0, w, y1 - 0.3, y1 - 0.01, 0.165, pale, 0, "ftu");
  if (kind === 0) {
    const x = hvtClamp(w * 0.2, 3, 4.8), a = hvtEdge(K), y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, { ...W, in: a + x + 0.3, out: 0.3, cut: [x, 0] })); hvtBox(F, [a + x, w - 0.03, -0.1, Math.min(0.22, F.high - 0.3)], y - 0.2, y + 0.012, pale, "ftu");
    const v = hvtLoggia(K, [a + x - 0.3, w, -K.d + 0.04, -0.03], y + 0.004, fh, { arch: true }); hvtTiled(K, [a + x - 0.05, w, -K.d + 0.04, -0.03], v, low, 0.8, 0, { upright: [true, false] }); hvtLid(F, [0, a + x, -K.d, -0.1], y + 0.02, K.roof); hvtTower(K, a, x, y1, up + 1, fh, [K.fl[0] === "party" ? y + fh : y1, y + fh], { bell: true, open: 2.9 });
  } else if (kind === 1) {
    const x = hvtClamp(w * 0.28, 3.8, 7), m = w / 2, y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, { ...W, at: hvtClear(hvtCols(w, W), m - x / 2, m + x / 2) })); const e = Math.min(0.4, F.high - 0.4); hvtTiled(K, A, y, low, 0.7, 0, { front: Math.max(0.03, e - 0.05) }); const T: HvtR = [m - x / 2, m + x / 2, e - x, e], v = hvtMass(K, T, y1, up + 1, fh, pale, hvtWalls(K, { ...W, win: HVT_ROUND, pitch: 2.2, in: 0.5, corner: c }), { l: y + low, r: y + low, seed: 40 });
    hvtFine(s, () => hvtLid(F, T, y1 + 0.012, shade(c, 0.6), -1)); hvtTiled(K, T, v, 0.9, 0.42, 0.72); const q = x * 0.64; hvtBelvedere(K, m, e - x / 2, q, v + 0.5, v + 1.7, 2.6, { cap: "flare", rise: q * 0.95, c: pale, bell: true });
  } else if (kind === 2) {
    const r = hvtClamp(w * 0.17, 2, 3.5), o = hvtOver(K, r) - r * HVT_FACE, t = hvtSet(K, 0, r), a = t + r * HVT_FACE + 0.1, { y, P } = hvtTurned(K, y1, n, fh, c, 0, [[0, t, o, r]], hvtTurnedWalls(K, { ...W, in: a + 0.1, out: 0.3 }, r)), v = hvtTurret(K, t, o, r, y1 + 0.02, n, fh, c, hvtBy(K, 0, y), win), Q: HvtR = [a, w, -K.d + 0.04, -0.03];
    hvtLid(F, [P[0][0], w, -K.d, 0], y + 0.004, K.roof); const u = hvtLoggia(K, Q, y + 0.008, fh, { pitch: 2.4 }); hvtTiled(K, Q, u, low, 0.75, 0, { upright: [true, false] }); hvtRings(F, t, o, [[r * 1.1, v - 0.01], [r * 1.1, v + 0.9], [r * 0.98, v + 0.91], [0, v + 0.3]], () => pale, 8); const h = fh + 1.3; hvtFine(s, () => hvtEach(8, (i) => { const g = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(g) * r * 0.92, o + Math.sin(g) * r * 0.92); s.tubeSeg(X, v + 0.3 + h / 2, Z, 0.19, h, pale, 4); }));
    hvtRings(F, t, o, [[r * 0.5, v + 0.4], [r * 0.5, v + h + 0.2]], () => HVT_AMBER, 6, () => true); hvtRings(F, t, o, [[0, v + h + 0.29], [r * 0.98, v + h + 0.3]], () => shade(pale, 0.7), 8); hvtDome(K, t, o, r, v + h + 0.3, "cone");
  } else if (kind === 3) {
    const x = hvtClamp(w * 0.29, 3.5, 8.5), z = w - x, deep = 2.3, m = Math.max(1, up - 2), L: HvtR = [0, x, -K.d, 0], R: HvtR = [z, w, -K.d + 0.05, -0.03], B: HvtR = [x, z, -K.d + 0.1, -deep], sk = hvtWalls(K, { ...W, pitch: 2.6, in: 0.4 }), y = hvtMass(K, L, y1, up + 1, fh, c, sk, { r: y1 + (up + 1) * fh }), v = hvtMass(K, R, y1, up, fh, c, sk, { l: y1 + (up + 1) * fh, seed: 9 }), u = hvtMass(K, B, y1, up, fh, K.two, hvtWalls(K, { ...W, pitch: 2.6 }), { seed: 5 });
    hvtLid(F, [x, z, -deep, 0], y1 + 0.012, K.granite); if (up > 1) { hvtBox(F, [x + 0.01, z - 0.01, -deep - 0.05, -0.35], y1 + m * fh - 0.34, y1 + m * fh, pale, "fu"); hvtLid(F, [x + 0.01, z - 0.01, -deep, -0.35], y1 + m * fh, K.granite); hvtGallery(K, x, z, -deep, -0.32, y1 + m * fh + 0.004, up - m, fh, { posts: sbRound((z - x) / 2.3, 1, 5) + 1, arch: true, r: 0.18, board: true }); }
    hvtTiled(K, [x + 0.01, z - 0.01, -K.d + 0.1, -0.3], u + 0.004, 1.6, 0.25); hvtTiled(K, L, y, x * 0.3, 0.75); hvtTiled(K, R, v, x * 0.3, 0.7); const q = hvtClamp(x * 0.42, 1.8, 3); hvtBelvedere(K, x / 2, -d / 2, q, y + 0.5, y + x * 0.3 + 0.5, 2.1, { rise: q * 0.6 });
  } else if (kind === 4) {
    let P: HvtR = A, y = y1, left = up; const step = Math.min(w * 0.13, d * 0.16, 2.2), tiers = up > 4 ? 3 : 2;
    hvtEach(tiers, (i) => { const k = i === tiers - 1 ? left : Math.max(1, Math.round(up * (i ? 0.3 : 0.5))); left -= k; const hid = i ? { l: y, r: y } : {}; y = hvtMass(K, P, y, k, fh, i % 2 ? pale : c, hvtWalls(K, { ...W, pier: i ? undefined : 0.5, pc: pale, in: 0.4 }), { ...hid, seed: i * 9 }); hvtTiled(K, P, y, i === tiers - 1 ? 1 : 0.95, 0.55, i === tiers - 1 ? 0.5 : 0.62); y += 0.4; const lift = step + (i ? 0.3 : 0); P = [P[0] + lift, P[1] - lift, P[2] + lift * 0.8, P[3] - lift]; });
    const x = hvtClamp(Math.min(P[1] - P[0], P[3] - P[2]) * 0.62, 2.2, 4.6); hvtBelvedere(K, w / 2, (P[2] + P[3]) / 2, x, y + 0.1, y + 2, 2.6, { cap: "bell", rise: x * 0.8, c: pale });
  } else if (kind === 5) {
    const k = sbRound(w / 6, 2, 5), p = w / k, t = Math.min(up, 5), y = hvtMass(K, A, y1, up, fh, c, hvtGreat(K, { h: Math.min(up, Math.max(1, t)), n: k, in: 0, out: 0, pitch: 5, ring: pale, k: 0.3, most: 3.1, pier: 0.8, pc: pale, share: 0.8 })); hvtLid(F, A, y + 0.004, K.roof);
    hvtEach(k, (i) => { const Q: HvtR = [p * i + (i ? 0.01 : 0), p * (i + 1) - (i < k - 1 ? 0.01 : 0), -K.d + 0.03 * (i % 2), 0], h = p * 0.34, e = Math.min(0.55, F.high - 0.1) - 0.04 * (i % 2); hvtCross(K, Q, y + 0.008, h, { side: 0.02, eave: e, trim: K.wood, end: K.two, rake: 0.36 }); hvtFine(s, () => hvtRingWindow(K, p * (i + 0.5), y + 0.3 + h * 0.42, h * 0.22, e + 0.04)); });
    const x = hvtClamp(p * 0.5, 2, 3.2); hvtBelvedere(K, p * (k > 3 ? 2 : 1), -d * 0.5, x, y + 0.2, y + p * 0.34 + 0.9, 2, { rise: x * 0.5 });
  } else if (kind === 6) {
    const r = hvtClamp(w * 0.18, 2.1, 3.7), o = hvtOver(K, r, 0.3) - r * HVT_FACE, t = hvtSet(K, 0, r), a = t + r * HVT_FACE, x = hvtClamp(w * 0.13, 1.8, 3), { y, P } = hvtTurned(K, y1, up, fh, c, 0, [[0, t, o, r]], (_f, behind) => (behind ? hvtWalls(K, { win: HVT_WIDE, pitch: 4 }) : hvtBands(K, { mat: "plain", m: 0.4, sill: 0.95 }))), v = hvtTurret(K, t, o, r, y1 + 0.02, up, fh, c, hvtBy(K, 0, y), HVT_WIDE);
    hvtTops(K, P, y, 0.7, c, pale); hvtFine(s, () => { for (let f = 1; f <= up; f++) sbBar(F, a + 0.2, w, y1 + f * fh - 0.3, y1 + f * fh - 0.12, 0.16, b.accent, 0, "ftue"); }); hvtRings(F, t, o, [[r, v], [r * 1.12, v + 0.05], [r * 1.12, v + 0.4], [0, v + 0.42]], () => pale, 8);
    hvtRings(F, t, o, [[r * 0.62, v + 0.4], [r * 0.62, v + 2.2]], () => HVT_AMBER, 8, () => true); hvtRings(F, t, o, [[r * 0.6, v + 2.18], [r * 1, v + 2.2], [r * 1, v + 2.45], [0, v + 2.7]], (j) => (j === 2 ? K.roof : pale), 8); const e = Math.min(0.5, F.high - 0.1), T: HvtR = [a + 0.25, a + 0.25 + x, -2.4, e], top = y + Math.min(6, up * 1.1 + 1.5); hvtBox(F, T, y1 + 0.02, top, pale, "fblrt"); hvtFine(s, () => hvtLid(F, T, y1 + 0.02, shade(pale, 0.6), -1));
    const S = hvtSide(K, T, 0); hvtEach(3, (i) => { const u = x * (i + 0.5) / 3; sbQ(S, u - x * 0.09, u + x * 0.09, 0.03, y1 + fh, top - 0.5 - (i === 1 ? 0 : 0.7), HVT_AMBER, HVT_LAMP); }); hvtBox(F, [T[0] + x * 0.22, T[1] - x * 0.22, -1.9, e - 0.3], top, top + 0.9, b.accent);
  } else {
    const x = hvtClamp(w * 0.26, 3.2, 8), deep = d * 0.42, L: HvtR = [0, x, -K.d, 0], R: HvtR = [w - x, w, -K.d + 0.05, -0.03], B: HvtR = [x, w - x, -K.d + 0.1, -deep], sk = hvtWalls(K, { ...W, pitch: 2.6, in: 0.35 }), y = hvtMass(K, L, y1, n, fh, c, sk, { r: y1 }); hvtMass(K, R, y1, n, fh, c, sk, { l: y1, seed: 9 }); hvtMass(K, B, y1, n, fh, K.two, hvtWalls(K, { ...W, pitch: 2.6 }), { seed: 5 }); for (const Q of [L, R]) hvtTiled(K, Q, y, x * 0.3, 0.7);
    hvtLid(F, [x, w - x, -deep, 0], y1 + 0.012, K.granite); const g = w - 2 * x, k = sbRound(g / 2.6, 1, 6), h = Math.min(fh, 3.3); hvtGallery(K, x, w - x, -1.6, -0.12, y1 + 0.014, 1, h, { posts: k + 1, arch: true, r: 0.2, board: true }); hvtPergola(K, [x + 0.05, w - x - 0.05, -2, -0.3], y1 + h + 0.02, 2.2, { bays: k > 2 ? 2 : 1, back: true, vine: 0.6 });
    const q = hvtClamp(g * 0.6, 3, 5.2), o = -deep - q / 2 + 0.3; hvtLid(F, B, y + 0.02, K.roof); hvtBelvedere(K, w / 2, o, q, y1 + 0.02, y + fh * 1.5, 2.9, { rise: q * 0.5, c: pale, bell: true }); const S = hvtSide(K, [w / 2 - q / 2, w / 2 + q / 2, o - q / 2, o + q / 2], 0); sbQ(S, q * 0.5 - 0.65, q * 0.5 + 0.65, 0.03, y1 + 0.3, y + 0.5, c, HVT_ROUND.tile, K.cell + HVT_ROUND.x0 / 128, 0.5, 0, n);
  }
};
// A round window in a gable: glass inside a ring.
function hvtRingWindow(K: HvtKit, t: number, y: number, r: number, o: number) {
  const P = (i: number, q: number, z: number): SbP3 => { const a = Math.PI * 2 * i / 8; return [t + Math.cos(a) * q, z, y + Math.sin(a) * q]; };
  hvtEach(6, (i) => { hvtTri(K.F, P(0, r * 1.3, o), P(i + 1, r * 1.3, o), P(i + 2, r * 1.3, o), [0, 1, 0], K.white); hvtTri(K.F, P(0, r, o + 0.02), P(i + 1, r, o + 0.02), P(i + 2, r, o + 0.02), [0, 1, 0], HVT_PANE, HVT_LAMP); });
}

// ---- 1950 to 1980: brise-soleil towers -------------------------------------------------------------------------------------
// Offices behind a screen against the sun. Its model picks an egg-crate under a butterfly roof; tall fins that carry a floating slab; long shelves beside a wall of fieldstone; a slab on stilts over a podium with a
// folded roof; a chequer of deep boxes; a bowed front under a round lid; or panels of pierced block under a row of small vaults.
export const hvtBrise: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.3, A: HvtR = [0, w, -K.d, 0], pale = lerpColor(c, 0xf8f0dc, 0.65), rock = lerpColor(0xd6b886, c, 0.2), glass = lerpColor(c, K.dark, 0.5), tint = lerpColor(b.accent, c, 0.25);
  const y1 = hvtGround(K, { gh: 4.5, c: rock, mat: "stone", win: HVT_PLATE, cols: hvtCols(w, { win: HVT_PLATE, pitch: 3.8 }), pc: rock, tall: true }), deep = 1.15, B: HvtR = [0, w, -K.d, -deep], over = Math.min(0.75, F.high - 0.04), m = sbRound(w / 3, 3, 9), band = hvtBands(K, { mat: "plain", m: 0.25, sill: 0.6 });
  // A glass room on the roof, and thin posts from it to what floats over it.
  const room = (y: number, h: number, t0 = w * 0.16, t1 = w * 0.84) => hvtGlow(K, [t0, t1, -d * 0.78, -d * 0.3], y, h, K.dark, 0);
  if (kind === 0) {
    const y = hvtMass(K, B, y1, up, fh, glass, band); hvtCrate(K, 0, w, -deep, 0, y1, up, fh, m, pale); hvtLid(F, [0, w, -K.d, -0.1], y + 0.02, K.roof); room(y + 0.03, 1.5); const v = w * (0.36 + 0.28 * M(5)), P: HvtPt[] = [[-K.e[0] + 0.06, y + 3], [v, y + 1.5], [w + K.e[1] - 0.06, y + 3.4]]; hvtRibbon(K, P, -d * 0.88, over, 0.3, tint);
    for (const [t, h] of [[0.9, 2.82], [w - 0.9, 3.12]]) for (const o of [-1.4, -d * 0.7]) hvtBox(F, [t - 0.12, t + 0.12, o - 0.12, o + 0.12], y + 0.02, y + h, K.dark, "fblr");
  } else if (kind === 1) {
    const y = hvtMass(K, B, y1, up, fh, glass, band), h = 3; hvtCrate(K, 0, w, -deep, 0, y1, up, fh, m, pale, { slabs: false, up: h }); hvtLid(F, B, y + 0.02, K.roof); hvtRailing(K, [0.4, w - 0.4, -K.d + 0.5, -deep + 0.02], y + 0.03, 0.8); room(y + 0.031, h - 0.25); const E = hvtFit(K, [-0.7, w + 0.7, -K.d + 0.3, over]); hvtBox(F, E, y + h - 0.02, y + h + 0.36, tint, "fblrt"); hvtLid(F, E, y + h - 0.02, 0xc89a60, -1);
  } else if (kind === 2) {
    const x = hvtClamp(w * 0.2, 2.6, 5.4), y = hvtMass(K, [x, w, -K.d, -deep], y1, up, fh, glass, band, { l: undefined }); hvtLid(F, [x, w, -deep, 0], y1 + 0.013, K.granite); for (let f = 0; f < up; f++) for (const [i, u] of [0.99, 0.7].entries()) { const z = y1 + (f + u) * fh; const f1 = () => hvtBox(F, [x + 0.02, w - 0.02, -deep - 0.05, 0.02 - i * 0.3], z - 0.16, z, i ? tint : pale, "ftulr"); if (i) hvtFine(s, f1); else f1(); }
    const T: HvtR = [0, x, -K.d + 0.04, 0.03], v = hvtMass(K, T, y1, up + 1, fh, rock, (S, z, n, h, col) => { hvtCover(S, 0, S.L, z, z + n * h, col, "stone"); if (hvtFull(K, S)) for (const t of S.which ? [S.L * 0.2, S.L * 0.5, S.L * 0.8] : [x * 0.5]) hvtEach(n, (i) => sbQ(S, t - 0.3, t + 0.3, 0.03, z + i * h + 0.7, z + i * h + 2.7, HVT_PANE, M(50 + i) < 0.6 ? HVT_LAMP : -1)); }, { r: y1, seed: 9 }); hvtFlat(K, T, v, 0.5, rock, pale);
    hvtLid(F, [x, w, -K.d, 0], y + 0.02, K.roof); const g = (w - x) / 3; hvtEach(3, (i) => { const t = x + g * i + 0.5; hvtBox(F, [t, t + g - 1, -d * 0.7, -d * 0.35], y + 0.03, y + 1.7 + 0.5 * (i % 2), i % 2 ? tint : pale); }); hvtBox(F, [x + 0.03, w - 0.03, -d * 0.8, 0.2], y + 2.5, y + 2.76, K.white, "fbrtu"); hvtFine(s, () => { for (const t of hvtSpread(w - x, 4, 0.8)) hvtBox(F, [x + t - 0.1, x + t + 0.1, -0.5, -0.3], y + 0.02, y + 2.51, K.dark, "fblr"); });
  } else if (kind === 3) {
    const n1 = up > 5 ? 2 : 1, a = w * 0.34, y = hvtMass(K, A, y1, n1, fh, rock, hvtBands(K, { mat: "stone", m: 0.6, sill: 0.8 })), h = 1.7, T: HvtR = [a, w - (K.fl[1] === "party" ? 0 : 0.05), -K.d + 0.05, -1.3], z = y + h, v = hvtMass(K, T, z, Math.max(1, up - n1), fh, glass, band, { l: z, r: z, seed: 9 }); hvtLid(F, A, y + 0.02, K.roof);
    hvtLid(F, T, z - 0.002, 0xb88a58, -1); hvtEach(4, (i) => hvtBox(F, [a + (w - a) * (i + 0.5) / 4 - 0.3, a + (w - a) * (i + 0.5) / 4 + 0.3, -d * 0.5, -1.9], y + 0.02, z, pale, "fblr")); hvtFine(s, () => hvtLid(F, [a + 0.07, T[1] - 0.07, -1.3, -0.26], z, shade(pale, 0.6), -1)); hvtCrate(K, a + 0.05, T[1] - 0.05, -1.3, -0.2, z, Math.max(1, up - n1), fh, Math.max(2, Math.round(m * 0.6)), pale, { fc: tint }); hvtFlat(K, hvtGrow(T, -0.03), v, 0.7, pale, pale);
    const k = sbRound(a / 1.7, 2, 6), P: HvtPt[] = Array.from({ length: k + 1 }, (_, i) => [-K.e[0] + 0.05 + (a + 0.25 + K.e[0]) * i / k - (i === k ? 0.35 : 0), y + 2.5 + (i % 2 ? 1 : 0)]); hvtRibbon(K, P, -d * 0.7, over, 0.2, tint); hvtFine(s, () => { for (const t of [0.5, a - 0.6]) for (const o of [-0.4, -d * 0.6]) hvtBox(F, [t - 0.09, t + 0.09, o - 0.09, o + 0.09], y + 0.02, y + 2.75, K.dark, "fblr"); }); hvtBelvedereBox(K, [a + (w - a) * 0.3, a + (w - a) * 0.7, -d * 0.75, -d * 0.4], v + 0.03, 2.4, pale);
  } else if (kind === 4) {
    const e = 0.85, y = hvtMass(K, [0, w, -K.d, -e], y1, up, fh, glass, band), k = sbRound(w / 4.4, 2, 6), p = w / k, cs = [pale, tint, c]; hvtLid(F, [0, w, -e, 0], y1 + 0.013, K.granite); hvtEach(k, (i) => hvtEach(up, (f) => { if ((i + f) % 2) return; const Q: HvtR = [p * i + 0.06, p * (i + 1) - 0.06, -e - 0.04, Math.min(0.3, F.high - 0.1)], z = y1 + f * fh, S = hvtSide(K, Q, 0); hvtBox(F, Q, z + 0.05, z + fh - 0.05, cs[(i + f) / 2 % 3], "ft"); hvtFine(s, () => hvtBox(F, Q, z + 0.05, z + fh - 0.05, cs[(i + f) / 2 % 3], "lru")); sbPic(S, 0.32, S.L - 0.32, 0.025, z + 0.5, z + fh - 0.5, HVT_STEEL, 0xffffff, K.cell + i * 3 + f); }));
    hvtFlat(K, [0, w, -K.d, -e], y, 0.6, pale, pale); hvtRibbon(K, hvtCurve(-K.e[0] + 0.06, w * 0.62, 5, (u) => y + 2.2 + 1.3 * Math.sin(u * Math.PI)), -d * 0.75, -0.2, 0.22, c); room(y + 0.03, 2.1, w * 0.1, w * 0.5); hvtBox(F, [w * 0.74, w * 0.88, -d * 0.7, -d * 0.45], y + 0.03, y + 4.4, tint);
  } else if (kind === 5) {
    const q = Math.min(2.4, w * 0.1), k = 7, bow = (u: number) => -q * (2 * u - 1) ** 2, P: HvtPt[] = [...hvtCurve(0, w, k, bow), [w, -K.d], [0, -K.d]], y = y1 + up * fh; hvtLid(F, A, y1 + 0.012, K.granite); hvtShard(K, P, y1 + 0.013, P.map(() => y), fh, pale, { roof: K.roof });
    hvtFine(s, () => { for (let f = 1; f <= up; f++) hvtEach(k, (i) => { const [a, u] = P[i], [z, v] = P[i + 1], x = Math.min(0.6, F.high - 0.1), h = y1 + f * fh - 0.35; sbSlope(F, [a, u, h + 0.12], [z, v, h + 0.12], [z, v + x, h], [a, u + x, h], [0, 0, 1], pale); sbSlope(F, [a, u + x, h - 0.12], [z, v + x, h - 0.12], [z, v + x, h], [a, u + x, h], [0, 1, 0], tint); sbSlope(F, [a, u, h - 0.12], [z, v, h - 0.12], [z, v + x, h - 0.12], [a, u + x, h - 0.12], [0, 0, -1], shade(pale, 0.6)); if (!i) sbSlope(F, [a, u, h - 0.12], [a, u + x, h - 0.12], [a, u + x, h], [a, u, h + 0.12], [-1, 0, 0], pale); if (i === k - 1) sbSlope(F, [z, v, h - 0.12], [z, v + x, h - 0.12], [z, v + x, h], [z, v, h + 0.12], [1, 0, 0], pale); }); });
    const r = Math.min(w * 0.36, d * 0.42, 6.6), t = w * (K.M(5) < 0.5 ? 0.36 : 0.64), o = -d * 0.5; hvtRings(F, t, o, [[r * 0.62, y], [r * 0.62, y + 2.4]], () => HVT_PANE, 8, () => true); hvtRings(F, t, o, [[r * 0.6, y + 2.36], [r, y + 2.7], [r, y + 3], [0, y + 3.5]], (j) => (j === 2 ? tint : pale), 10); hvtFine(s, () => hvtRailing(K, [w * 0.05, w * 0.95, -K.d + 0.5, -q - 0.2], y + 0.02, 0.85));
  } else {
    const y = hvtMass(K, A, y1, up, fh, glass, hvtBands(K, { mat: "plain", m: 0.2, sill: 0.5 })), k = sbRound(w / 3, 3, 9), p = w / k; hvtEach(up, (f) => hvtEach(k, (i) => { if ((i + f * 2) % 3 === 2) return; const a = p * i + 0.05, z = p * (i + 1) - 0.05, u = y1 + f * fh, col = (i + f) % 3 ? pale : tint; sbQ(F, a, z, 0.22, u + 0.1, u + fh - 0.1, col); hvtFine(s, () => { sbWall(F, a, 0, a, 0.22, -1, 0, u + 0.1, u + fh - 0.1, shade(col, 0.7)); sbWall(F, z, 0, z, 0.22, 1, 0, u + 0.1, u + fh - 0.1, shade(col, 0.7)); if (up * k < 40) hvtEach(3, (j) => sbQ(F, a + 0.18, z - 0.18, 0.24, u + 0.35 + j * 0.9, u + 0.75 + j * 0.9, shade(col, 0.62))); }); }));
    hvtLid(F, A, y + 0.02, K.roof); room(y + 0.03, 1.9, w * 0.1, w * 0.9); const g = sbRound(w / 5, 2, 5), P: HvtPt[] = []; hvtEach(g, (i) => { const a = -K.e[0] + 0.05, x = (w + K.e[0] + K.e[1] - 0.1) / g; for (let j = i ? 1 : 0; j <= 4; j++) P.push([a + x * (i + j / 4), y + 1.95 + Math.sin(Math.PI * j / 4) * x * 0.32]); }); hvtRibbon(K, P, -d * 0.86, over, 0.22, pale);
    for (const t of [0.5, w - 0.5]) hvtBox(F, [t - 0.14, t + 0.14, -1, -0.72], y + 0.02, y + 2, K.dark, "fblr");
  }
};
// A plain housing on a roof with a slab for a lid.
const hvtBelvedereBox = (K: HvtKit, A: HvtR, y: number, h: number, c: number) => { hvtBox(K.F, A, y, y + h, c, "fblr"); hvtBox(K.F, hvtGrow(A, 0.35), y + h, y + h + 0.2, K.white, "fblrt"); hvtFine(K.s, () => hvtLid(K.F, hvtGrow(A, 0.35), y + h, shade(c, 0.6), -1)); };

// ---- 1976 to 2023: pergola blocks ------------------------------------------------------------------------------------------
// Flats and offices whose terraces are vineyards. Its model picks floors that step back from the street; that step down along it; two houses joined by a pergola in the air; a hill of terraces under a tiled pavilion; a
// trellis over the whole front with a vault on top; a garden in a hole through the house; or barn roofs with a pergola between.
export const hvtTerraces: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { Mi, F, w, d } = K, up = b.floors - 1, pick = Mi(1, 7), kind = pick === 5 && up < 3 ? 0 : pick, c = K.wall, fh = 3.2, A: HvtR = [0, w, -K.d, 0], wood = b.mat === "wood", rock = lerpColor(0xd8bc88, c, 0.15), pale = K.two;
  const W: HvtWall = { win: HVT_PLATE, pitch: 3.6, mat: wood ? "board" : "plain", frame: 0xffffff }, sk = hvtWalls(K, W), y1 = hvtGround(K, { gh: 4.4, c: rock, mat: "stone", win: HVT_PLATE, cols: hvtCols(w, W), pc: rock, tall: true });
  const green = (P: HvtR, y: number) => hvtFine(s, () => hvtGreen(K, [P[0] + 0.3, P[1] - 0.3, P[3] - 0.75, P[3] - 0.27], y + 0.03, 1.05));
  if (kind === 0) {
    const tiers = up > 4 ? 3 : 2, run = Math.min(2.9, (d - 5) / tiers); let y = y1, left = up; hvtEach(tiers, (i) => { const k = i === tiers - 1 ? left : Math.max(1, Math.floor(up / tiers)); left -= k; const P: HvtR = [0, w, -K.d + 0.04 * i, -run * i]; y = hvtMass(K, P, y, k, fh, i % 2 ? pale : c, sk, { seed: i * 9 }) + 0.022; hvtFlat(K, P, y - 0.022, 0.85, i % 2 ? pale : c, rock);
      if (i < tiers - 1) { const a = w * [0.06, 0.4][i % 2], z = w * [0.62, 0.95][i % 2]; hvtPergola(K, [a, z, -run * (i + 1), -run * i - 0.36], y + 0.01, 3.1, { vine: 0.55 }); green([z, w, 0, -run * i], y); } });
    hvtPergola(K, [w * 0.12, w * 0.7, -d * 0.86, -run * (tiers - 1) - 0.5], y + 0.01, 2.6, { back: true, vine: 0.4 });
  } else if (kind === 1) {
    const k = w < 19 ? 3 : 4, S: HvtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: w * i / k, t1: w * (i + 1) / k, n: Math.max(1, Math.round(up - (up - 1) * i / (k - 1))), c: i % 2 ? pale : c })); hvtRow(K, y1, S, fh, () => hvtWalls(K, { ...W, pitch: 3.2, belt: K.white }), (P, y, i) => { hvtFlat(K, P, y, 0.8, i % 2 ? pale : c, rock); if (i < k - 1 || k === 3) hvtPergola(K, [P[0] + 0.3, P[1] - 0.3, -d * 0.66, P[3] - 0.36], y + 0.03, 2.5, { back: true, bays: 1, vine: i % 2 ? 0.7 : 0.4 }); else green(P, y); });
  } else if (kind === 2) {
    const x = w * 0.33, low = Math.max(1, up - 2), S: HvtSeg[] = [{ t0: 0, t1: x, n: up }, { t0: x, t1: w - x, n: low, o: -1.2, c: rock }, { t0: w - x, t1: w, n: up }]; let top = 0; hvtRow(K, y1, S, fh, (i) => (i === 1 ? hvtBands(K, { mat: "stone", sill: 0.6 }) : hvtWalls(K, { ...W, pitch: 3.2, belt: K.white })), (P, y, i) => { if (i === 1) { hvtFlat(K, P, y, 0.85, rock, rock); green(P, y); if (up > 2) hvtPergola(K, [P[0] + 0.3, P[1] - 0.3, -d * 0.5, P[3] - 0.4], y + 0.03, 2.5, { back: true, vine: 0.6 }); } else { hvtLid(F, P, y + 0.02, K.roof); top = y; } });
    const v = top + 2.3, E = hvtFit(K, [-0.5, w + 0.5, -d * 0.8, 0.6]); for (const t of [0.5, x - 0.5, w - x + 0.5, w - 0.5]) for (const o of [-0.4, -d * 0.7]) hvtBox(F, [t - 0.16, t + 0.16, o - 0.16, o + 0.16], top + 0.02, v, K.wood, "fblr"); for (const o of [-0.4, -d * 0.7]) hvtBox(F, [E[0], E[1], o - 0.14, o + 0.14], v - 0.01, v + 0.5, K.wood, "fbtu");
    const m = sbRound(w / 1.5, 6, 14); hvtEach(m, (i) => { const t = E[0] + 0.15 + (E[1] - E[0] - 0.3) * i / (m - 1), R: HvtR = [t - 0.09, t + 0.09, E[2], E[3]]; hvtBox(F, R, v + 0.45, v + 0.8, shade(K.wood, 1.15), "ft"); hvtFine(s, () => hvtBox(F, R, v + 0.45, v + 0.8, K.wood, "lrub")); }); hvtBox(F, [x * 0.2, x * 1.3, -d * 0.7, -0.1], v + 0.7, v + 1.1, K.vine, "fblrtu"); hvtGlow(K, [0.8, x - 0.8, -d * 0.6, -2], top + 0.03, 2, K.dark, 0);
  } else if (kind === 3) {
    const tiers = up > 3 ? 3 : 2, step = Math.min(w * 0.12, 3.2), run = Math.min(2.4, d * 0.16); let y = y1, left = up; hvtEach(tiers, (i) => { const k = i === tiers - 1 ? left : Math.max(1, Math.floor(up / tiers)); left -= k; const P: HvtR = [step * i, w - step * i, -K.d + 0.04 * i, -run * i], z = y; y = hvtMass(K, P, y, k, fh, i % 2 ? pale : c, sk, { ...(i ? { l: z, r: z } : {}), seed: i * 9 }) + 0.022; hvtFlat(K, P, y - 0.022, 0.85, i % 2 ? pale : c, rock); if (i < tiers - 1) hvtPergola(K, [P[0] + step + 0.4, P[1] - step - 0.4, -run * (i + 1), P[3] - 0.36], y + 0.01, 3.1, { vine: 0.35 + 0.3 * i }); green([P[0], P[0] + step, 0, P[3]], y); green([P[1] - step, P[1], 0, P[3]], y); });
    const q = Math.min(w * 0.2, 4), Q: HvtR = [w / 2 - q, w / 2 + q, -d * 0.82, -run * tiers - 0.3], v = hvtGlow(K, Q, y + 0.01, 2.5, K.wood, 0); hvtTiled(K, Q, v - 0.22, 1.7, 0.9);
  } else if (kind === 4) {
    const gal = 1.8, y = hvtMass(K, [0, w, -K.d, -gal], y1, up, fh, c, sk), k = sbRound(w / 3.6, 2, 7); hvtLid(F, [0, w, -gal, 0], y1 + 0.013, K.granite); hvtGallery(K, 0, w, -gal, 0, y1, up, fh, { posts: k + 1, c: K.wood, r: 0.21, round: false }); const p = w / k; hvtEach(up, (f) => { const i = (f * 2 + Mi(6, k)) % k; hvtBox(F, [p * i + 0.3, p * (i + 1) - 0.3, -0.5, 0.06], y1 + f * fh + 0.2, y1 + f * fh + 1.1 + 0.4 * (f % 2), K.vine, "ft"); hvtFine(s, () => hvtBox(F, [p * i + 0.3, p * (i + 1) - 0.3, -0.5, 0.06], y1 + f * fh + 0.2, y1 + f * fh + 1.1 + 0.4 * (f % 2), K.vine, "lrb")); });
    hvtLid(F, A, y + 0.01, K.roof); const g = Math.min(w * 0.46, 9), a = (w - g) / 2; const v = hvtMass(K, [a, w - a, -K.d + 0.05, -1.4], y + 0.012, 1, 2.2, pale, hvtWalls(K, { ...W, at: [] }), { l: y, r: y, seed: 9 }); hvtVault(K, [a, w - a, -K.d + 0.05, -1.4], v, g * 0.36, { eave: 0.7, end: pale }); for (const [t0, t1] of [[0.1, a - 0.3], [w - a + 0.3, w - 0.1]]) hvtPergola(K, [t0, t1, -d * 0.5, -0.1], y + 0.013, 2.4, { back: true, bays: 1, vine: 0.4 });
  } else if (kind === 5) {
    const x = w * 0.27, z = w * 0.7, lift = Math.max(1, Math.floor((up - 1) / 2)), gap = up - 1 - lift, y = hvtMass(K, A, y1, lift, fh, c, sk), v = y + gap * fh, side = hvtWalls(K, { ...W, pitch: 3.2 }); hvtMass(K, [0, x, -K.d, 0], y, gap, fh, c, side, { r: y, seed: 5 }); hvtMass(K, [z, w, -K.d, 0], y, gap, fh, c, side, { l: y, seed: 9 }); hvtLid(F, [x, z, -K.d, 0], y + 0.016, 0x8a9a52); hvtMass(K, [x, z, -K.d + 0.1, -d * 0.55], y, gap, fh, pale, side, { seed: 13 });
    const T: HvtR = [0, w, -K.d + 0.04, 0.03], u = hvtMass(K, T, v, 1, fh, rock, hvtBands(K, { mat: "stone", m: 0.6, sill: 0.7 }), { seed: 17 }); hvtFine(s, () => hvtWarm(F, [x, z, -d * 0.5, -0.05], v - 0.004)); hvtPergola(K, [x + 0.2, z - 0.2, -d * 0.54, -0.5], y + 0.02, Math.min(2.6, gap * fh - 0.7), { vine: 0.6 }); hvtFlat(K, T, u, 0.8, rock, K.white); hvtPergola(K, [w * 0.34, w * 0.94, -d * 0.7, -0.5], u + 0.03, 2.6, { back: true, vine: 0.4 });
  } else {
    const n = Math.max(1, up - 1), x = hvtClamp(w * 0.32, 3.6, 8), y = hvtMass(K, A, y1, n, fh, c, hvtWalls(K, { ...W, belt: K.white })); hvtFlat(K, A, y, 0.8, c, rock);
    for (const [i, Q] of ([[0.12, x, -K.d + 0.3, -0.5], [w - x * 0.86, w - 0.12, -K.d + 0.35, -1.6]] as HvtR[]).entries()) { const g = Q[1] - Q[0], v = hvtMass(K, Q, y + 0.024, 1, fh - 0.4 + 0.5 * i, i ? c : pale, hvtSlats(K, { p: 1.7 }), { l: y, r: y, seed: 9 + i }); hvtCross(K, Q, v, g * 0.5, { shape: i ? "gable" : "gambrel", side: 0.05, eave: 0.4, end: i ? c : pale, trim: K.wood }); const m = (Q[0] + Q[1]) / 2; sbQ({ ...F, n: F.n - Q[3] - 0.4 }, m - g * 0.16, m + g * 0.16, 0.04, v + 0.5, v + g * 0.3, HVT_AMBER, HVT_LAMP); }
    hvtPergola(K, [x + 0.3, w - x * 0.86 - 0.3, -d * 0.6, -0.4], y + 0.03, 2.7, { back: true, vine: 0.55 }); green([x, w - x * 0.86, 0, 0], y);
  }
};

// ---- 1996 to 2023: sunladders ------------------------------------------------------------------------------------------------
// Offices of glass and timber that lean out of the sun. Its model picks tilted shades up the whole front under a sail; shifted boxes of slats and glass; a glass slope with rungs of shade; two slats with a lit ladder
// between; a stair of blocks under one long sail; a folded front under a sawtooth roof; or a round tower ringed with shades.
export const hvtLadder: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), up = b.floors - 1, fh = 3.3, A: HvtR = [0, w, -K.d, 0], wood = b.mat === "wood" ? b.wall : lerpColor(0xa8703e, b.trim, 0.2), glass = b.mat === "wood" ? 0x93aaa0 : b.wall, sail = 0xf2e6c8, rock = 0xd4b888, over = Math.min(0.78, F.high - 0.04), pane = hvtBands(K, { mat: "plain", m: 0.2, sill: 0.45 });
  const y1 = hvtGround(K, { gh: 4.6, c: rock, mat: "stone", win: HVT_PLATE, cols: hvtCols(w, { win: HVT_PLATE, pitch: 3.8 }), pc: rock, tall: true }), slat = hvtSlats(K, { c: wood }), dark = lerpColor(glass, K.dark, 0.35);
  // A tilted shade along a wall at `o`, from `back` up at y down to `out` before it.
  const blind = (t0: number, t1: number, o: number, y: number, out: number, drop: number, c: number) => { sbSlope(F, [t0, o, y], [t1, o, y], [t1, o + out, y - drop], [t0, o + out, y - drop], [0, drop, out], c); sbSlope(F, [t0, o + out, y - drop - 0.12], [t1, o + out, y - drop - 0.12], [t1, o + out, y - drop], [t0, o + out, y - drop], [0, 1, 0], shade(c, 0.8)); hvtFine(s, () => sbSlope(F, [t0, o, y - 0.12], [t1, o, y - 0.12], [t1, o + out, y - drop - 0.12], [t0, o + out, y - drop - 0.12], [0, -drop, -out], shade(c, 0.6))); };
  const mast = (t: number, o: number, y0: number, y: number) => hvtBox(F, [t - 0.13, t + 0.13, o - 0.13, o + 0.13], y0, y, K.wood, "fblr");
  if (kind === 0) {
    const e = 1.1, y = hvtMass(K, [0, w, -K.d, -e], y1, up, fh, glass, pane); hvtLid(F, [0, w, -e, 0], y1 + 0.013, K.granite); hvtEach(up, (f) => blind(0.04, w - 0.04, -e + 0.02, y1 + (f + 1) * fh - 0.1, e + Math.min(0.5, F.high - 0.2) * f / up, 0.75, f % 2 ? wood : shade(wood, 1.14))); hvtFine(s, () => { for (const t of hvtSpread(w, 5.4, 0.3)) hvtBox(F, [t - 0.08, t + 0.08, -e, -0.35], y1 + 0.02, y, K.dark, "fblr"); });
    hvtLid(F, [0, w, -K.d, -e], y + 0.012, K.roof); hvtGlow(K, [w * 0.2, w * 0.75, -d * 0.75, -d * 0.35], y + 0.013, 2, K.dark, 0); hvtRibbon(K, hvtCurve(-K.e[0] + 0.05, w + K.e[1] - 0.05, 6, (u) => y + 2.4 + 3.4 * u * u), -d * 0.85, over, 0.16, sail); mast(0.8, -1.9, y + 0.01, y + 2.45); mast(w - 1, -1.9, y + 0.01, y + 5.3); mast(w - 1, -d * 0.7, y + 0.01, y + 5.3);
  } else if (kind === 1) {
    let y = y1, left = up; const G = K.fl.map((v) => (v === "party" ? 0 : 0.9)); hvtEach(3, (i) => { const n = i === 2 ? left : Math.max(1, Math.round(up / 3)); left -= n; const P: HvtR = [[0, G[0] + 1.2, 0.02][i], w - [0, 0.02, G[1] + 1.8][i], -K.d + 0.05 * i, [-1.3, 0, -1.8][i]], z = y; y = hvtMass(K, P, y, n, fh, i === 1 ? glass : wood, i === 1 ? pane : slat, { l: i ? z : undefined, r: i ? z : undefined, seed: i * 9 }); hvtLid(F, P, z + (i ? -0.002 : 0.014), i ? 0xb88a58 : K.granite, i ? -1 : 1); hvtLid(F, P, y + 0.012, K.roof); if (i === 1) hvtPergola(K, [P[0] + 0.3, P[1] - 0.3, -1.8, -0.15], y + 0.014, 3.15, { vine: 0.4 }); });
    hvtRibbon(K, [[0.3, y + 2.4], [w * 0.55, y + 3.4], [w - G[1] - 1.6, y + 2.8]], -d * 0.8, -1.1, 0.16, sail); hvtGlow(K, [1.4, w * 0.6, -d * 0.7, -d * 0.36], y + 0.013, 2, K.dark, 0); mast(0.9, -2.3, y + 0.01, y + 2.55); mast(w - G[1] - 2.4, -2.3, y + 0.01, y + 2.95);
  } else if (kind === 2) {
    const n0 = Math.max(1, Math.round(up * 0.35)), H = up * fh, h0 = n0 * fh, run = Math.min(K.d - 3, 9), z = y1 + H; hvtMass(K, A, y1, n0, fh, glass, pane); const y = y1 + h0, top = z;
    const T: HvtR = [0, w, -K.d, -run]; hvtMass(K, T, y, up - n0, fh, wood, hvtWalls(K, { win: HVT_WIDE, pitch: 4, mat: "board" }), { seed: 9 }); const lean = (t: number, u: number, k: number): SbP3 => [t, -run * u + (z - y) / Math.hypot(run, z - y) * k, y + (z - y) * u + run / Math.hypot(run, z - y) * k], out: SbP3 = [0, z - y, run]; sbSlope(F, lean(0, 0, 0), lean(w, 0, 0), lean(w, 1, 0), lean(0, 1, 0), out, dark);
    for (const [t, k] of [[0, -1], [w, 1]]) sbTri(F, [t, 0, y], [t, -run, y], [t, -run, top], [k, 0, 0], wood); const m = Math.max(3, up - n0 + 1), g = sbRound(w / 3.4, 2, 7); hvtEach(m, (i) => { const u = (i + 0.5) / m, x = 0.34 / m; hvtQuad(F, lean(0.4, u - x, 0.03), lean(w - 0.4, u - x, 0.03), lean(w - 0.4, u + x, 0.03), lean(0.4, u + x, 0.03), out, lerpColor(glass, HVT_AMBER, 0.12), M(60 + i) < 0.7 ? HVT_LAMP : -1); const p = lean(0, i / m + 0.01, 0.5), q = lean(0, i / m + 0.03, 0.02); sbSlope(F, [0.2, q[1], q[2]], [w - 0.2, q[1], q[2]], [w - 0.2, p[1], p[2]], [0.2, p[1], p[2]], [0, 0.2, 1], wood); hvtFine(s, () => sbSlope(F, [0.2, q[1], q[2] - 0.1], [w - 0.2, q[1], q[2] - 0.1], [w - 0.2, p[1], p[2] - 0.1], [0.2, p[1], p[2] - 0.1], [0, -0.2, -1], shade(wood, 0.6))); hvtFine(s, () => sbSlope(F, [0.2, p[1], p[2] - 0.1], [w - 0.2, p[1], p[2] - 0.1], [w - 0.2, p[1], p[2]], [0.2, p[1], p[2]], [0, 1, 0], wood)); });
    hvtFine(s, () => hvtEach(g + 1, (i) => { const t = 0.2 + (w - 0.4) * i / g; sbSlope(F, lean(t - 0.08, 0, 0.06), lean(t + 0.08, 0, 0.06), lean(t + 0.08, 1, 0.06), lean(t - 0.08, 1, 0.06), out, sail); })); const E = hvtFit(K, [-0.3, w + 0.3, -K.d, -run + 0.9]); hvtBox(F, E, z + 0.02, z + 0.36, sail, "fblrt"); hvtLid(F, E, z + 0.02, 0xb88a58, -1);
  } else if (kind === 3) {
    const g = hvtClamp(w * 0.16, 2, 3.6), x = (w - g) * (0.42 + 0.16 * M(5)), hi = up, lo = Math.max(2, up - 2), S: HvtSeg[] = [{ t0: 0, t1: x, n: hi, c: wood }, { t0: x, t1: x + g, n: Math.max(1, lo), o: -1.6, c: dark }, { t0: x + g, t1: w, n: lo, c: glass }]; hvtRow(K, y1, S, fh, (i) => (i === 0 ? slat : i === 1 ? (Q, z, n, h, col) => { hvtCover(Q, 0, Q.L, z, z + n * h, col, "plain"); sbQ(Q, 0.25, Q.L - 0.25, 0.03, z + 0.1, z + n * h - 0.2, HVT_AMBER, HVT_LAMP); } : hvtWalls(K, { win: HVT_PLATE, pitch: 3.4, mat: "plain", pier: 0.3, pc: wood })), (P, y, i) => {
      hvtLid(F, P, y + 0.012, K.roof); if (i === 1) return; const a = i ? P[0] + 0.05 : -K.e[0] + 0.05, z = i ? w + K.e[1] - 0.05 : P[1] + 0.4, k = i ? 1 : 0; hvtGlow(K, [P[0] + 0.9, P[1] - 0.9, -d * 0.7, -d * 0.3], y + 0.014, 1.5, K.dark, 0); hvtRibbon(K, [[a, y + (k ? 3.6 : 1.7)], [z, y + (k ? 1.7 : 3.9)]], -d * 0.85, over - 0.05 * k, 0.2, sail); mast(P[0] + 0.5, -0.8, y + 0.01, y + (k ? 3.35 : 1.85)); mast(P[1] - 0.5, -0.8, y + 0.01, y + (k ? 1.85 : 3.55)); });
    const N = lo * 2; hvtEach(N, (i) => { const y = y1 + (i + 0.7) * fh / 2, f = () => hvtBox(F, [x + 0.01, x + g - 0.01, -0.5, -0.24], y, y + 0.2, sail, "ftu"); if (i % 2) hvtFine(s, f); else f(); }); hvtFine(s, () => { for (const t of [x + 0.16, x + g - 0.16]) hvtBox(F, [t - 0.1, t + 0.1, -0.55, -0.2], y1 + 0.02, y1 + lo * fh, wood, "flr"); });
  } else if (kind === 4) {
    const S: HvtSeg[] = [0, 1, 2].map((i) => ({ t0: w * [0, 0.3, 0.64][i], t1: w * [0.3, 0.64, 1][i], n: Math.max(1, up - 3 + Math.round(i * 1.5)), o: [-0.7, -0.05, -0.5][i], c: i === 1 ? wood : glass })), top = (i: number) => y1 + S[i].n * fh; hvtRow(K, y1, S, fh, (i) => (i === 1 ? slat : pane), (P, y, i) => { hvtLid(F, P, y + 0.012, K.roof); if (i < 2) hvtRailing(K, [P[0] + 0.1, P[1] - 0.1, -d * 0.7, P[3] - 0.15], y + 0.013, 0.8); });
    const P = hvtCurve(-K.e[0] + 0.05, w + K.e[1] - 0.05, 8, (u) => top(0) + 3 + (top(2) + 3.9 - top(0) - 3) * Math.sin(u * Math.PI / 2)), y = (t: number) => { const j = P.findIndex((p) => p[0] > t), [a, u] = P[j - 1], [z, v] = P[j]; return u + (v - u) * (t - a) / (z - a); };   // (the sail climbs clear of the middle block)
    hvtRibbon(K, P, -d * 0.9, over, 0.2, sail); for (const [i, u] of [[0, 0.13], [1, 0.48], [2, 0.96]]) { mast(w * u, -1.2, top(i) + 0.01, y(w * u) + 0.06); hvtFine(s, () => mast(w * u, -d * 0.7, top(i) + 0.01, y(w * u) + 0.06)); } hvtEach(up - 3 > 0 ? up - 3 : 1, (f) => blind(0.06, w * 0.3 - 0.06, -0.68, y1 + (f + 1) * fh - 0.1, 0.9, 0.6, wood));
  } else if (kind === 5) {
    const k = sbRound(w / 5.5, 2, 5), p = w / k, q = Math.min(1.9, p * 0.36), y = y1 + up * fh, P: HvtPt[] = [[0, -q]], rise = p * 0.34; for (let i = 0; i < k; i++) P.push([p * (i + 0.22), 0], [p * (i + 1), -q]); P.push([w, -K.d], [0, -K.d]); hvtLid(F, A, y1 + 0.012, K.granite); hvtShard(K, P, y1 + 0.013, P.map(() => y), fh, glass, { roof: K.roof, hub: [w / 2, -d * 0.6, y] });
    hvtEach(k, (i) => { const a = p * i, z = p * (i + 1); const O: HvtPt[] = [[a + 0.01, y + 0.01], [a + 0.01, y + rise + 0.3], [z - 0.01, y + 0.25], [z - 0.01, y + 0.01]]; hvtPrism(K, O, -K.d + 0.05, -q - 0.1, { c: i % 2 ? sail : wood, end: glass, trim: wood, rake: 0.2 }); hvtTri(F, [a + 0.35, -q - 0.04, y + 0.3], [z - p * 0.3, -q - 0.04, y + 0.3], [a + 0.35, -q - 0.04, y + rise * 0.78], [0, 1, 0], HVT_AMBER, HVT_LAMP);
      const L = Math.hypot(p * 0.78, q), nx = q / L, nz = p * 0.78 / L; hvtEach(up, (f) => { const h = y1 + (f + 1) * fh - 0.25, e = Math.min(0.55, F.high - 0.1), at = (u: number, x: number, v: number): SbP3 => [a + p * 0.22 + p * 0.78 * u + nx * x, -q * u + nz * x, v]; const top = () => sbSlope(F, at(0, 0.01, h), at(0.9, 0.01, h), at(0.9, e, h - 0.3), at(0, e, h - 0.3), [0, 0.3, 1], f % 2 ? wood : shade(wood, 1.12)); if (f % 2) top(); else hvtFine(s, top); hvtFine(s, () => { sbSlope(F, at(0, 0.01, h - 0.1), at(0.9, 0.01, h - 0.1), at(0.9, e, h - 0.4), at(0, e, h - 0.4), [0, -0.3, -1], shade(wood, 0.6)); sbSlope(F, at(0, e, h - 0.4), at(0.9, e, h - 0.4), at(0.9, e, h - 0.3), at(0, e, h - 0.3), [0, 1, 0], shade(wood, 0.85)); for (const [u, k] of [[0, -1], [0.9, 1]]) sbSlope(F, at(u, 0.01, h - 0.1), at(u, e, h - 0.4), at(u, e, h - 0.3), at(u, 0.01, h), [k, 0, 0], shade(wood, 0.85)); }); }); });
  } else {
    const r = Math.min(w * 0.36, d * 0.46, 6.4), t = K.fl[0] === "party" ? r * 1.12 + 0.1 : r * 1.02, o = -r * 1.04, n0 = Math.max(1, Math.round(up * 0.4)), y = hvtMass(K, A, y1, n0, fh, wood, hvtSlats(K, { c: wood, share: 0.62 })), H = (up - n0) * fh, v = y + H; hvtLid(F, A, y + 0.012, K.roof); 
    hvtEach(up - n0, (f) => { const z = y + f * fh; hvtRings(F, t, o, [[r * 0.88, z], [r * 0.88, z + fh]], () => HVT_PANE, 8, () => (f + Mi(7, 3)) % 3 > 0); hvtRings(F, t, o, [[r * 1.08, z + fh - 0.72], [r * 0.88, z + fh - 0.3]], () => (f % 2 ? wood : shade(wood, 1.14)), 8); hvtFine(s, () => { hvtRings(F, t, o, [[r * 0.88, z + fh - 0.42], [r * 1.08, z + fh - 0.72]], () => shade(wood, 0.6), 8); hvtRings(F, t, o, [[r * 0.9, z], [r * 0.9, z + 0.5]], () => glass, 8); }); });
    hvtRings(F, t, o, [[r * 0.6, v], [r * 0.6, v + 2.19]], () => HVT_AMBER, 8, () => true); hvtRings(F, t, o, [[0, v + 1.79], [r * 1.05, v + 2.5], [r * 1.05, v + 2.72], [r * 0.3, v + 2.2], [0, v + 2.21]], (j) => (j ? sail : shade(sail, 0.75)), 8); hvtRings(F, t, o, [[r * 0.88, v], [0, v + 0.01]], () => K.roof, 8); const a = t + r * 1.15; if (w - a > 2.5) { hvtRailing(K, [a, w - 0.1, -K.d + 0.3, -0.12], y + 0.013, 0.85); hvtPergola(K, [a + 0.3, w - 0.4, -d * 0.7, -0.5], y + 0.014, 2.6, { back: true, vine: 0.5 }); }
  }
};

// ---- 1858 to 1968: halls --------------------------------------------------------------------------------------------------------
// Meeting halls, a library, a school, a hospital and a picture house, told apart by their roofs. Its model picks a tiled nave with a bell tower; a cloister with a glass lantern; a rotunda; a school with a belvedere;
// three pavilions joined by porches; and, for the later years, a picture house with a tiered blade; a row of thin shells; or one long swoop up to a slim bell tower.
export const hvtHall: SbDraw = (b, _g, s, rnd) => {
  const K = hvtStart(b, s, rnd), { Mi, F, w, d } = K, pick = Mi(1, 8), kind = pick === 5 && b.year < 1922 ? 0 : pick === 6 && b.year < 1946 ? 2 : pick === 7 && b.year < 1946 ? 3 : pick, c = K.wall, up = b.floors - 1, fh = up > 1 ? 3.5 : 4.2, A: HvtR = [0, w, -K.d, 0], stone = K.mat === "stone", pale = lerpColor(c, 0xf8eed6, 0.6), win = HVT_STONE;
  const W: HvtWall = { win, pitch: 3.2, back: stone ? pale : undefined, lintel: true }, y1 = hvtGround(K, { gh: 4.5, c: stone ? shade(c, 0.9) : c, mat: stone ? "stone" : "plain", win, cols: hvtCols(w, W), pc: K.granite, round: kind < 5, tall: true, back: W.back, lintel: true }); hvtFine(s, () => sbBar(F, 0, w, y1 - 0.26, y1 - 0.01, 0.12, pale, 0, "ftu"));
  const H = up * fh;
  if (kind === 0) {
    const x = hvtClamp(w * 0.22, 2.9, 4.6), a = hvtEdge(K), z = a + x, g = Math.min(w - z, 12.5), y = hvtMass(K, [z - 0.4, z + g, -K.d, 0], y1, up, fh, c, (S, q, n, h, col, seed) => { if (S.which) { hvtWalls(K, W)(S, q, n, h, col, seed); return; } hvtCover(S, 0, S.L, q, q + n * h, col, K.mat); const m = 0.4 + g / 2, e = Math.min(1.7, g * 0.2); hvtArch(K, S, m - e, m + e, q + 0.7, q + n * h - e - 0.1, e, { ring: pale, k: 0.34, keep: true }); if (g > 8) for (const u of [-1, 1]) hvtArch(K, S, m + u * g * 0.33 - 0.55, m + u * g * 0.33 + 0.55, q + 0.9, q + n * h - 1.6, 0.55, { ring: pale }); }, { l: y1, r: y1 });
    const e = Math.min(0.5, F.high - 0.1); hvtCross(K, [z - 0.4, z + g, -K.d, 0], y, Math.min(4.6, g * 0.36), { side: 0.3, eave: e, trim: K.wood, end: c, rake: 0.36 }); hvtFine(s, () => hvtRingWindow(K, z + g / 2 - 0.2, y + 1.5, Math.min(0.7, g * 0.08), e + 0.045)); hvtMass(K, [0, z, -K.d + 0.05, -x + 0.2], y1, 1, fh, c, hvtWalls(K, { ...W, at: [] })); hvtLid(F, [0, z, -K.d + 0.05, -x + 0.2], y1 + fh + 0.01, K.roof);
    if (w - z - g > 1.4) { const Q: HvtR = [z + g, w, -K.d + 0.06, -1.4], v = hvtMass(K, Q, y1, 1, Math.min(fh, 3.4), K.two, hvtWalls(K, { ...W, back: undefined }), { seed: 9 }); hvtLid(F, [Q[0], w, -1.4, 0], y1 + 0.013, K.granite); hvtGallery(K, z + g, w, -1.4, 0, y1 + 0.014, 1, v - y1 - 0.02, { posts: sbRound((w - z - g) / 2.7, 1, 7) + 1, arch: true, r: 0.2 }); hvtTiled(K, [Q[0], w, Q[2], 0], v, 1.7, 0.5); }
    hvtTower(K, a, x, y1, up + 1, Math.max(3.4, fh), [K.fl[0] === "party" ? y : y1, y + 0.5], { win: HVT_ROUND, bell: true, open: 2.8, rise: x * 0.6 });
  } else if (kind === 1) {
    const gal = 1.8, h = Math.min(fh, 3.6), B: HvtR = [0, w, -K.d, -gal], y = hvtMass(K, B, y1, up, h, c, hvtWalls(K, { win: HVT_ROUND, pitch: 3 })); hvtLid(F, [0, w, -gal, 0], y1 + 0.013, K.granite); hvtGallery(K, 0, w, -gal, 0, y1, up, h, { posts: sbRound(w / 2.8, 3, 11) + 1, arch: true, r: 0.21, board: true }); hvtTiled(K, A, y, 1.9, 0.7, 0.45);
    const r = Math.min(w * 0.24, d * 0.3, 4.2), t = w / 2, o = -d * 0.5, v = y + 1.2; hvtRings(F, t, o, [[r, v], [r, v + 1.2]], () => c, 8); hvtRings(F, t, o, [[r * 0.98, v + 1.2], [r * 0.98, v + 3]], () => HVT_PANE, 8, () => true); hvtFine(s, () => hvtEach(8, (i) => { const q = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(q) * r, o + Math.sin(q) * r); s.tubeSeg(X, v + 2.1, Z, 0.17, 1.8, pale, 4); })); hvtRings(F, t, o, [[r * 0.96, v + 2.98], [r * 1.2, v + 3], [r * 1.2, v + 3.25], [r * 0.26, v + 3.25 + r * 0.42]], (j) => (j === 2 ? K.roof : K.wood), 8); hvtLamp(K, t, o, v + 3.2 + r * 0.42, r * 0.26, r * 0.4);
  } else if (kind === 2) {
    const r = Math.min(w * 0.31, d * 0.43, 6.4), t = w / 2, o = -r * HVT_FACE - 0.05, n = up; hvtMass(K, [0, w, -K.d, -r * 0.7], y1, 1, 3.3, c, hvtWalls(K, { ...W, at: hvtClear(hvtCols(w, W), t - r, t + r) })); hvtLid(F, [0, w, -r * 0.7, 0], y1 + 0.013, K.granite); hvtRailing(K, [0.05, w - 0.05, -r * 0.7 - 0.1, -0.08], y1 + 0.014, 0.85); hvtFlat(K, [0, w, -K.d, -r * 0.7], y1 + 3.3, 0.7, c, pale);
    const v = hvtTurret(K, t, o, r, y1 + 0.02, n, (H + 1) / n, stone ? c : pale, [y1 + 4, y1 + 4, -r * 0.7], HVT_ROUND, false); hvtRings(F, t, o, [[r, v], [r * 1.09, v + 0.05], [r * 1.09, v + 0.5], [r * 0.86, v + 0.52], [r * 0.86, v + 1.3]], () => pale, 8); hvtRings(F, t, o, [[r * 0.88, v + 1.3], [r * 0.8, v + 1.3 + r * 0.3], [r * 0.5, v + 1.3 + r * 0.56], [r * 0.2, v + 1.3 + r * 0.66]], (j) => shade(K.roof, 1.05 - 0.07 * j), 8); hvtLamp(K, t, o, v + 1.25 + r * 0.66, r * 0.19, r * 0.36);
  } else if (kind === 3) {
    const g = hvtClamp(w * 0.3, 4.2, 8.5), a = (w - g) / 2, e = Math.min(0.4, F.high - 0.35), beside = hvtCols(a - 0.2, { win, pitch: 4.4 }), y = hvtMass(K, A, y1, up, fh, c, hvtWalls(K, { ...W, pair: 1.7, pitch: 4.4, at: [...beside, ...beside.map((t) => w - t).reverse()] })), Q: HvtR = [a, a + g, -d * 0.5 + 0.3, e]; hvtTiled(K, A, y, Math.min(3, d * 0.2), 0.7, 0, { front: Math.max(0.03, e - 0.05) }); const v = hvtMass(K, Q, y1, up, fh + 0.5, pale, hvtGreat(K, { h: up, pitch: 2.4, in: 0.4, most: 1.5, ring: K.white }), { l: y1, r: y1, seed: 9 }); hvtFine(s, () => hvtLid(F, Q, y1 + 0.011, shade(pale, 0.6), -1));
    hvtCross(K, Q, v, g * 0.3, { shape: "bell", side: 0.12, eave: 0.3, trim: K.wood, end: c, rake: 0.36 }); const x = hvtClamp(g * 0.42, 2, 3.2); hvtBelvedere(K, w / 2, -d * 0.38, x, v + 0.3, v + g * 0.3 + 1.3, 2.3, { rise: x * 0.7, c: pale, bell: true });
  } else if (kind === 4) {
    const k = w < 17 ? 2 : 3, x = Math.min(w / k * 0.6, 7), g = (w - k * x) / (k - 1), n = up; hvtEach(k, (i) => { const a = (x + g) * i, Q: HvtR = [a, i === k - 1 ? w : a + x, -K.d + 0.03 * i, -0.02 * i], y = hvtMass(K, Q, y1, n, fh, i % 2 ? K.two : c, hvtWalls(K, { ...W, pitch: 2.4, in: 0.4 }), { l: i ? y1 + H : undefined, r: i < k - 1 ? y1 + H : undefined, seed: i * 9 }), h = x * 0.36, e = Math.min(0.5, F.high - 0.1); hvtCross(K, Q, y, h, { side: 0.35, eave: e, trim: K.wood, end: i % 2 ? K.two : c, rake: 0.32 }); const m = (Q[0] + Q[1]) / 2; hvtArch(K, F, m - 0.6, m + 0.6, y + 0.5, y + 0.7 + h * 0.2, 0.6, { o: e - 0.02 * i + 0.02 }); if (k === 2 ? !i : i === 1) hvtBelvedere(K, m, -d * 0.45, 1.9, y + h * 0.6, y + h + 0.8, 1.6, { cap: "bell", rise: 1.5 }); });
    hvtEach(k - 1, (i) => { const t0 = (x + g) * i + x, t1 = t0 + g, Q: HvtR = [t0, t1, -K.d + 0.1, -d * 0.22], q = Math.min(fh, 3.5), v = hvtMass(K, Q, y1, 1, q, K.two, hvtWalls(K, { ...W, back: undefined }), { seed: 30 + i }), f = -d * 0.22 + 1.8; hvtLid(F, [t0, t1, Q[3], 0], y1 + 0.013, K.granite); hvtGallery(K, t0, t1, Q[3], f, y1 + 0.014, 1, q - 0.02, { posts: sbRound(g / 2.2, 1, 5) + 1, r: 0.18, arch: true }); hvtLong(K, [t0, t1, Q[2], f], v, 1.8, { side: -0.02, eave: 0.4, trim: K.wood }); });
  } else if (kind === 5) {
    const x = hvtClamp(w * 0.12, 1.7, 2.8), a = hvtEdge(K) + 0.05, e = Math.min(0.7, F.high - 0.08), y = hvtMass(K, A, y1, up, fh, c, (S, q, n, h, col, seed) => { if (S.which) { hvtWalls(K, { ...W, cut: [3.4, 0] })(S, q, n, h, col, seed); return; } hvtCover(S, 0, S.L, q, q + n * h, col, "plain"); const t0 = a + x + 0.5, l = S.L - t0 - 0.4, k = sbRound(l / 1.6, 4, 12); hvtEach(k, (i) => { const t = t0 + l * (i + 0.5) / k; if (i % 2) hvtFine(s, () => sbQ(S, t - 0.26, t + 0.26, 0.07, q + 0.7, q + n * h - 0.3, pale)); else sbQ(S, t - 0.3, t + 0.3, 0.05, q + 0.7, q + n * h - 0.7, i % 4 ? b.accent : HVT_AMBER, i % 4 ? -1 : HVT_LAMP); }); });
    const m = (a + x + w) / 2, l = w - a - x; hvtLid(F, A, y + 0.004, K.roof); hvtEach(3, (i) => { const q = l * [0.49, 0.36, 0.2][i], v = y + 0.01 + [0, 1.5, 2.9][i], h = [1.5, 1.4, 1.5][i], o = 0.04 - 0.06 * i; hvtBox(F, [m - q, m + q, -3 + 0.2 * i, o], v, v + h, [c, K.two, pale][i], "fblrt"); hvtFine(s, () => sbQ(F, m - q + 0.15, m + q - 0.15, o + 0.03, v + h - 0.3, v + h - 0.14, HVT_AMBER, HVT_SHINE)); }); hvtSheaf(K, m, -1.5, 0.8, y + 4.41, 1.9, lerpColor(pale, 0xd9a23c, 0.6));
    const T: HvtR = [a, a + x, -3.2, e], top = y + 7.6; hvtBox(F, T, y1 + 0.02, top, b.accent, "fblrt"); hvtFine(s, () => hvtLid(F, T, y1 + 0.02, shade(b.accent, 0.5), -1)); hvtEach(3, (i) => hvtBox(F, [a + x * 0.14 * (i + 1), a + x - x * 0.14 * (i + 1), -2.9 + 0.3 * i, e - 0.2 * (i + 1)], top + i * 0.9, top + (i + 1) * 0.9, i % 2 ? b.accent : pale)); const S = hvtSide(K, T, 0); hvtEach(4, (i) => sbQ(S, x * 0.18, x * 0.82, 0.03, y1 + 1 + (top - y1 - 1.4) * i / 4, y1 + 1 + (top - y1 - 1.4) * (i + 0.62) / 4, HVT_AMBER, HVT_LAMP));
    hvtBox(F, [a + x + 0.3, w - 0.1, -0.05, Math.min(0.8, F.high - 0.05)], y1 + 0.05, y1 + 0.4, pale, "flrtu"); hvtFine(s, () => sbQ(F, a + x + 0.35, w - 0.15, Math.min(0.8, F.high - 0.05) + 0.015, y1 + 0.14, y1 + 0.3, HVT_AMBER, HVT_SHINE)); hvtLong(K, [a + x, w, -K.d, -3.3], y + 0.01, 1.9, { shape: "arc", side: -0.02, eave: 0.1, trim: c });
  } else if (kind === 6) {
    const k = sbRound(w / 7, 2, 5), y = hvtMass(K, [0, w, -K.d + 0.04, -1.1], y1, 1, Math.max(1.6, H - 1.8), c, hvtBands(K, { mat: "plain", m: 0.3, sill: 0.3 })); hvtLid(F, [0, w, -1.1, 0], y1 + 0.013, K.granite); const a = -K.e[0] + 0.05, x = (w + K.e[0] + K.e[1] - 0.1) / k, over = Math.min(0.78, F.high - 0.04), h = Math.min(x * 0.52, 4.4), P: HvtPt[] = [];
    hvtLid(F, [0, w, -K.d + 0.04, -1.1], y + 0.01, K.roof); hvtEach(k, (i) => { for (let j = i ? 1 : 0; j <= 6; j++) { const u = j / 6; P.push([a + x * (i + u), y + 0.012 + h * (1 - (2 * u - 1) ** 2)]); } const t0 = a + x * i, G = (u: number, o = -1.14): SbP3 => [t0 + x * u, o, y + 0.02 + h * (1 - (2 * u - 1) ** 2)]; hvtEach(6, (j) => hvtTri(F, [t0 + x / 2, -1.14, y + 0.02], G(j / 6), G((j + 1) / 6), [0, 1, 0], HVT_PANE, HVT_LAMP)); const back = 0.12 - K.d; hvtEach(6, (j) => sbTri(F, [t0 + x / 2, back, y + 0.02], G(j / 6, back), G((j + 1) / 6, back), [0, -1, 0], shade(c, 0.9))); hvtFine(s, () => hvtEach(3, (j) => { const u = (j + 1) / 4; sbQ({ ...F, n: F.n + 1.14 }, t0 + x * u - 0.07, t0 + x * u + 0.07, 0.03, y, G(u)[2], K.white); })); });
    hvtFine(s, () => { for (const [p, q] of [[a, 0.01], [w - 0.01, w + K.e[1] - 0.05]]) if (q - p > 0.05) hvtLid(F, [p, q, -K.d + 0.12, -1.14], y + 0.012, shade(c, 0.6), -1); }); hvtRibbon(K, P, -K.d + 0.1, over, 0.22, pale); hvtFine(s, () => hvtEach(k + 1, (i) => { const t = hvtClamp(a + x * i, 0.2, w - 0.2); hvtBox(F, [t - 0.14, t + 0.14, -0.45, -0.17], y1 + 0.02, y + 0.05, K.white, "fblr"); }));
  } else {
    const x = hvtClamp(w * 0.12, 1.7, 2.6), a = hvtEdge(K), z = a + x, lo = Math.max(2.4, H * 0.6), hi = H + 5.2, P: HvtPt[] = [[z + 0.02, y1 + 0.008], ...hvtCurve(z + 0.02, w - 0.02, 5, (u) => y1 + lo + (hi - lo) * (1 - u) ** 1.9), [w - 0.02, y1 + 0.008]], f = -0.7; hvtLid(F, [0, w, f, 0], y1 + 0.013, K.granite); hvtPrism(K, P, -K.d + 0.05, f, { c: K.roof, end: c, trim: c, rake: 0 });
    const at = (u: number) => y1 + lo + (hi - lo) * (1 - u) ** 1.9, m = sbRound(w / 3.2, 3, 7), l = w - z; hvtEach(m, (i) => { const u0 = (i + 0.12) / m, u1 = (i + 0.88) / m, t0 = z + l * u0, t1 = z + l * u1; if (i % 3 === 2) return; hvtQuad(F, [t0, f + 0.04, y1 + 0.7], [t1, f + 0.04, y1 + 0.7], [t1, f + 0.04, at(u1) - 0.7], [t0, f + 0.04, at(u0) - 0.7], [0, 1, 0], HVT_PANE, HVT_LAMP); hvtFine(s, () => sbQ(F, (t0 + t1) / 2 - 0.06, (t0 + t1) / 2 + 0.06, f + 0.06, y1 + 0.7, at(u1) - 0.7, K.white)); });
    hvtRibbon(K, hvtCurve(z + 0.03, w + K.e[1] - 0.05, 6, (u) => at(u) + 0.06), -K.d + 0.03, Math.min(0.7, F.high - 0.05), 0.24, K.roof, { edge: pale }); const T: HvtR = [a, z, -x, Math.min(0.3, F.high - 0.3)], v = y1 + hi + 3.4; hvtBox(F, T, y1 + 0.02, v, pale, "fblrt"); hvtFine(s, () => hvtLid(F, T, y1 + 0.02, shade(pale, 0.5), -1)); const S = hvtSide(K, T, 0); hvtEach(4, (i) => sbQ(S, x * 0.2, x * 0.8, 0.03, v - 3.6 + i * 0.85, v - 3.15 + i * 0.85, HVT_AMBER, HVT_LAMP)); hvtBox(F, hvtFit(K, hvtGrow(T, 0.22)), v + 0.001, v + 0.3, K.roof, "fblrtu"); hvtMass(K, [0, z - 0.05, -K.d + 0.08, -x + 0.1], y1, 1, lo, c, hvtWalls(K, { ...W, at: [] }));
    hvtLid(F, [0, z - 0.05, -K.d + 0.08, -x + 0.1], y1 + lo + 0.01, K.roof);
  }
};

// Its entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open porch or a covered walk.
const hvtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const HARVESTTOWER_TYPES: Record<string, BuildingType> = {
  springshotel: { draw: hvtHotel, years: [1878, 1926], width: [12, 42], depth: [12, 17], floors: [3, 6], mats: ["wood", "stucco"], shop: "may", mid: true, entries: hvtDoors(5, 5, 1) },
  harvestbank: { draw: hvtBank, years: [1890, 1928], width: [10, 34], depth: [12, 17], floors: [2, 5], mats: ["stone", "brick"], shop: "may", mid: true, entries: hvtDoors(5, 0, 2) },
  fruitexchange: { draw: hvtExchange, years: [1908, 1948], width: [12, 42], depth: [12, 17], floors: [4, 8], mats: ["stucco", "brick"], shop: "may", mid: true, entries: hvtDoors(5, 3, 1) },
  brisetower: { draw: hvtBrise, years: [1950, 1980], width: [12, 42], depth: [12, 17], floors: [4, 10], mats: ["stucco", "metal"], shop: "may", mid: true, entries: hvtDoors(4, 3, 0) },
  pergolablock: { draw: hvtTerraces, years: [1976, 2023], width: [12, 42], depth: [12, 17], floors: [3, 8], mats: ["stucco", "wood"], shop: "may", mid: true, entries: hvtDoors(4, 3, 0) },
  sunladder: { draw: hvtLadder, years: [1996, 2023], width: [12, 42], depth: [12, 17], floors: [5, 11], mats: ["glass", "wood"], shop: "may", mid: true, entries: hvtDoors(4, 2, 0) },
  missionhall: { draw: hvtHall, years: [1858, 1968], width: [12, 40], depth: [12, 17], floors: [2, 3], mats: ["stucco", "stone"], shop: "may", mid: true, entries: hvtDoors(5, 2, 2) },
};
