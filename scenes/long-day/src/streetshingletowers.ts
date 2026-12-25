// Building types: Fogcrest's hotels, lamp blocks, organ towers, timber offices, terraces, glass towers and halls.
// The town has to be found in the fog, so each big building is known by its top: witch hats, stacked gables, organ pipes, sails of pale glass, timber lattices. Under the Lantern Law of 1904 a building of more
// than four storeys shows a lamp there. Roofs are steep and banded with fish-scale shingles, edges are cream, and bare timber holds up the eaves. A building's model picks its massing and its roof.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. shtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. shtMass draws storeys with a skin (shtWalls, shtGreat, shtBands, shtPiped) on each side that shows, and shtRow a row of them of different heights. shtShard draws a solid of glass over any plan.
// 3. shtPrism draws any roof with a ridge from its outline (shtOutline), and shtHip, shtMansard, shtCap and shtRings the others.
// 4. shtTurret and shtHat draw a round tower and its witch's hat, shtLamp and shtGlow the lamps, shtStick and shtEave the carpentry.
//
// What stays past Batch.fineFrom's distance is the masses, their windows, the cream edges and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { SB_G, SB_OVER, sbArch, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSkirt, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const SHT_SHINE = -6, SHT_LAMP = -5;
const SHT_AMBER = 0xffb860, SHT_IRON = 0x2b2c2e, SHT_GOLD = 0xd0a040, SHT_PANE = 0x3d5468;

// ---- windows ------------------------------------------------------------------------------------------------------
// A window is a column of a tile, `w` m wide, one to a storey, which is all that shows from afar. Close by, a sash with small white panes (`crop`) covers it, from `foot` to `top` of the storey.
// (The sashes are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
interface ShtWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
const SHT_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 37, 17, 91, 102], SHT_CURTAINS: SbCrop = [sbVar(FACADE.VICT_SASH, 2), 38, 18, 90, 102];
const SHT_SIX: ShtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 37, x1: 91, w: 1.26, crop: SHT_PANES, foot: 0.255, top: 0.875 };
const SHT_HUNG: ShtWin = { ...SHT_SIX, crop: undefined };
const SHT_LOW: ShtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 36, x1: 92, w: 1.4, crop: SHT_CURTAINS, foot: 0.32, top: 0.81 };
const SHT_STONE: ShtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 35, x1: 92, w: 1.4, crop: SHT_PANES, foot: 0.18, top: 0.91 };
const SHT_BRICK: ShtWin = { tile: FACADE.VICT_SASH, x0: 36, x1: 92, w: 1.5, foot: 0.16, top: 0.9 };
const SHT_WIDE: ShtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.7, foot: 0.2, top: 0.92 };
const SHT_ROUND: ShtWin = { tile: sbVar(FACADE.VICT_GRAND, 2), x0: 32, x1: 96, w: 1.6, foot: 0.12, top: 0.9 };
const SHT_POINT: ShtWin = { tile: sbVar(FACADE.VICT_GOTHIC, 2), x0: 36, x1: 92, w: 1.5, foot: 0.14, top: 0.92 };
const SHT_STEEL: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 26, 118, 62];
const SHT_PLATE: ShtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.5, crop: [SHT_STEEL[0], 10, 26, 82, 62], foot: 0.2, top: 0.92 };   // (for ground floors since the forties)

// ---- the frame ----------------------------------------------------------------------------------------------------
type ShtR = readonly [t0: number, t1: number, back: number, front: number];
type ShtPt = readonly [number, number];
type ShtMat = "lap" | "board" | "shingle" | "stone" | "brick" | "plain";
interface ShtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  mat: ShtMat; wall: number; white: number; dark: number; roof: number; granite: number; two: number; band: number; wood: number;   // (`white`: the paint of the edges. `dark`: window frames and iron. `two`: a second wall colour. `band`: the fish-scale shingles across a roof. `wood`: bare timber)
}
const shtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const shtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const shtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const shtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function shtStart(b: Building, s: Batch, rnd: Rand): ShtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const mat: ShtMat = b.mat === "stone" || b.mat === "brick" || b.mat === "shingle" ? b.mat : b.mat === "wood" ? (b.year < 1946 ? "lap" : "board") : "plain", roof = lerpColor(b.roof, 0x4c5660, 0.12);
  const pale = shtGrey(b.trim) > 150, wallGrey = shtGrey(b.wall), dark = pale ? lerpColor(shade(b.accent, Math.min(1, 62 / Math.max(1, shtGrey(b.accent)))), 0x2b2f33, 0.5) : b.trim;
  return {
    b, s, M, Mi, R, G, F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.11 : -0.02)), mat, wall: b.wall, white: pale ? b.trim : lerpColor(0xf6f1e6, b.wall, 0.08), dark,
    roof, band: lerpColor(roof, wallGrey > 170 ? b.accent : b.wall, 0.42), wood: lerpColor(b.mat === "wood" ? b.wall : 0xa8683e, 0xa8683e, 0.6), granite: mat === "stone" ? shade(b.wall, 0.86) : lerpColor(0xa09e98, b.wall, 0.1), two: lerpColor(b.wall, wallGrey > 150 ? b.accent : 0xe8dcc0, 0.45),
  };
}
const shtRect = (K: ShtKit, A: ShtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function shtSide(K: ShtKit, A: ShtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const shtFull = (K: ShtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const shtParty = (K: ShtKit, A: ShtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const shtEdge = (K: ShtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.1 : 0.1);
const shtGrow = (A: ShtR, e: number, o = e): ShtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
const shtScale = (A: ShtR, f: number): ShtR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const shtOff = (K: ShtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const shtFit = (K: ShtKit, A: ShtR, x = 0): ShtR => [Math.max(A[0], -K.e[0] + shtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - shtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

// ---- pieces -------------------------------------------------------------------------------------------------------
const shtLid = (F: SbFace, A: ShtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function shtFrus(F: SbFace, A: ShtR, y0: number, B: ShtR, y1: number, c: number, sides = "fblr") {
  const P = (R: ShtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as shtFrus's sides with "t" its top and "u" its underside.
function shtBox(F: SbFace, A: ShtR, y0: number, y1: number, c: number, parts = "fblrt") {
  shtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) shtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) shtLid(F, A, y0, shade(c, 0.55), -1);
}
// sbTri and sbSlope, with a tag, so that they shine after dark.
function shtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const shtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { shtTri(F, p, q, r, h, c, tag); shtTri(F, p, r, v, h, c, tag); };
const shtWarm = (F: SbFace, A: ShtR, y: number) => shtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], SHT_AMBER, SHT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower.
function shtCornice(K: ShtKit, A: ShtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0) {
  for (const q of [0, 1, 2]) {
    if (q && shtParty(K, A, q - 1)) continue;
    const F = shtSide(K, A, q), o = Math.min(out, F.high); if (o < 0.05) continue;
    sbBar(F, 0, F.L, y - h * 0.45, y, o, c, 0, F.c0 && F.c1 ? "ftu" : "ftue"); shtFine(K.s, () => sbBar(F, 0, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fue"));
    if (brackets && shtFull(K, F)) shtFine(K.s, () => { const a = q ? 0 : from, l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); shtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h * 1.25, y - h * 0.45 - 0.004, o * 0.8, c, 0, "fe"); }); });
  }
}
// A round or square column with a base and a capital. 10 triangles from afar, or 6.
function shtColumn(F: SbFace, t: number, o: number, y0: number, y1: number, r: number, c: number, round = true) {
  const [x, z] = sbPt(F, t, o), cap = r * 1.32;
  if (round) F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, 5); else shtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "flr");
  shtFine(F.s, () => { if (!round) shtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "b"); if (r >= 0.2) shtBox(F, [t - cap, t + cap, o - cap, o + cap], y0, y0 + 0.22, c, "flrt"); shtBox(F, [t - cap, t + cap, o - cap, o + cap], y1 - 0.24, y1 - 0.004, c, "flru"); });
}
// A chimney with a cap.
const shtChimney = (K: ShtKit, t: number, o: number, y0: number, y1: number, c: number, x = 0.95) => {
  shtBox(K.F, [t - x / 2, t + x / 2, o - 0.4, o + 0.4], y0, y1, c); shtFine(K.s, () => shtBox(K.F, [t - x / 2 - 0.09, t + x / 2 + 0.09, o - 0.49, o + 0.49], y1 - 0.34, y1 - 0.12, shade(c, 1.15), "fblrtu"));
};
// A gilded weathervane.
const shtVane = (K: ShtKit, t: number, o: number, y: number, h = 1.7) => shtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o); K.s.tubeSeg(x, y + h / 2, z, 0.05, h, SHT_GOLD, 3);
  for (const k of [1, -1]) { shtTri(F, [t - 0.55, o, y + h * 0.62], [t - 0.55, o, y + h * 0.9], [t + 0.6, o, y + h * 0.76], [0, k, 0], SHT_GOLD); shtTri(F, [t + 0.35, o, y + h * 0.6], [t + 0.35, o, y + h * 0.92], [t + 0.75, o, y + h * 0.76], [0, k, 0], SHT_GOLD); }
});
// A tall window under a round head that rises by `rise` from ys: glass, bars, a white ring and a sill. 8 triangles from afar.
interface ShtArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
function shtArch(K: ShtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: ShtArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : SHT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, SHT_PANE, tag);
  shtEach(S, (i) => shtTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], SHT_PANE, tag));
  const edge = () => shtEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else shtFine(F.s, edge);
  shtFine(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 5); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}

// ---- roofs --------------------------------------------------------------------------------------------------------
// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, SHT_EAVE tall.
const SHT_EAVE = 0.26;
const SHT_SHAPES: Record<string, ShtPt[]> = {
  gable: [[0, 0], [1, 1]],
  gambrel: [[0, 0], [0.34, 0.66], [1, 1]],
  bell: [[0, 0], [0.16, 0.12], [0.44, 0.68], [1, 1]],
  kick: [[0, 0], [0.24, 0.16], [1, 1]],
  trap: [[0, 0], [0.46, 0.42], [0.46, 0.68], [1, 1]],
  scale: [[0, 0], [0.36, 0.36], [0.56, 0.56], [1, 1]],     // (these two have a band of fish-scale shingles)
  sweep: [[0, 0], [0.27, 0.15], [0.48, 0.4], [1, 1]],
  arc: [[0, 0], [0.12, 0.44], [0.44, 0.84], [1, 1]],
};
function shtOutline(shape: string, x0: number, x1: number, y: number, rise: number, at = 0.5): ShtPt[] {
  const m = x0 + (x1 - x0) * at, S = SHT_SHAPES[shape], v = y + SHT_EAVE, up = (e: number) => S.map(([u, h]): ShtPt => [e + (m - e) * u, v + h * rise]);
  return [[x0, y], ...up(x0), ...up(x1).reverse().slice(1), [x1, y]];
}
interface ShtPrism { c?: number; end?: number | [number, number]; trim?: number; along?: boolean; rake?: number; ends?: [boolean, boolean]; glass?: boolean; band?: number }
// A solid roof over an outline, from e0 to e1. `along`: its ridge runs along the front, the outline is in o from the front back, and e0 and e1 are places t. Else its ridge runs back, the outline is in t and
// its front end, at e1, is a gable with white boards along its rakes. `glass`: an upright stretch in it is a row of windows. `ends`: which ends have rakes.
function shtPrism(K: ShtKit, P: ShtPt[], e0: number, e1: number, q: ShtPrism = {}) {
  const F = K.F, al = !!q.along, c = q.c ?? K.roof, trim = q.trim ?? K.white, n = P.length, m = (P[0][0] + P[n - 1][0]) / 2, y = P[0][1], at = (p: ShtPt, e: number): SbP3 => (al ? [e, p[0], p[1]] : [p[0], e, p[1]]);
  const end = typeof q.end === "object" ? q.end : [q.end ?? K.wall, q.end ?? K.wall], base = Math.min(P[0][0], P[n - 1][0]), wide = Math.abs(P[n - 1][0] - P[0][0]), top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p = P[i], r = P[i + 1], dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) < 0.01) continue;
    const nx = -dy * Math.sign(P[n - 1][0] - P[0][0]), ny = Math.abs(dx), h: SbP3 = al ? [0, nx, ny] : [nx, 0, ny];   // (the first side climbs and the second falls)
    const eave = i === 0 || i === n - 2, tone = al ? (nx > 0 ? 1.04 : 0.86) : (nx > 0) === (F.da > 0) ? 0.92 : 1.05;
    if (q.glass && al && !eave && Math.abs(dx) < 0.01) { const o = p[0], [a, z] = [Math.min(p[1], r[1]), Math.max(p[1], r[1])]; sbWall(F, e0, o, e1, o, 0, nx, a, z, nx > 0 ? 0xffffff : 0xb8b8b8, SHT_STEEL[0], K.cell + 3, sbRound((e1 - e0) / 2.6, 1), 1 - 62 / 128, 36 / 128); continue; }
    sbSlope(F, at(p, e0), at(p, e1), at(r, e1), at(r, e0), h, eave ? shade(trim, nx > 0 || !al ? 1 : 0.86) : shade(q.band !== undefined && (i === 2 || i === n - 4) ? q.band : c, tone));
  }
  // (An inner outline, for the rakes' lower edges.)
  const k = q.rake ?? 0.32, inner = P.map(([x, v]): ShtPt => [m + (x - m) * (1 - 2 * k / wide), Math.max(y, y + (v - y) * (1 - k * 1.15 / (top - y)))]);
  for (const [i, e, s] of [[0, e0, -1], [1, e1, 1]] as const) {
    const h: SbP3 = al ? [s, 0, 0] : [0, s, 0], foot: SbP3 = al ? [e, m, y] : [m, e, y], col = shade(end[i], s < 0 && !al ? 0.84 : 0.97), party = al && K.fl[i] === "party" && (i ? e1 > K.w - 0.3 : e0 < 0.3);
    for (let j = 0; j + 1 < n; j++) if (Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) > 0.01) sbTri(F, foot, at(P[j], e), at(P[j + 1], e), h, col);
    if (party || (!al && s < 0) || q.ends?.[i] === false || k <= 0) continue;
    const rakes = () => { for (let j = 0; j + 1 < n; j++) sbSlope(F, at(P[j], e + s * 0.03), at(P[j + 1], e + s * 0.03), at(inner[j + 1], e + s * 0.03), at(inner[j], e + s * 0.03), h, trim); }; if (al) shtFine(F.s, rakes); else rakes();
  }
  shtFine(F.s, () => shtLid(F, al ? [e0, e1, base, base + wide] : [base, base + wide, e0, e1], y, shade(trim, 0.6), -1));
}
// The usual two: a roof whose ridge runs along the front over a plan, and a gable that faces the street with its roof running back. They return the ridge's height.
interface ShtRoof extends ShtPrism { shape?: string; at?: number; eave?: number; side?: number }
const shtBand = (K: ShtKit, shape = "") => (shape === "scale" || shape === "sweep" ? K.band : undefined);
function shtLong(K: ShtKit, A: ShtR, y: number, rise: number, q: ShtRoof = {}): number {
  const E = shtFit(K, shtGrow(A, q.side ?? 0.28, q.eave ?? 0.42)); shtPrism(K, shtOutline(q.shape ?? "gable", E[3], E[2], y, rise, q.at), E[0], E[1], { band: shtBand(K, q.shape), ...q, along: true }); return y + SHT_EAVE + rise;
}
function shtCross(K: ShtKit, A: ShtR, y: number, rise: number, q: ShtRoof = {}): number {
  const E = shtFit(K, [A[0] - (q.side ?? 0.3), A[1] + (q.side ?? 0.3), A[2], A[3] + (q.eave ?? 0.3)]); shtPrism(K, shtOutline(q.shape ?? "gable", E[0], E[1], y, rise, q.at), E[2], E[3], { band: shtBand(K, q.shape), ...q }); return y + SHT_EAVE + rise;
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright, and so does one that `upright` names, which
// stops against a tower. `front`: the most its eave stands out at the front, so that it ends behind the face of a tower there. It returns the deck's or the ridge's plan.
function shtHip(K: ShtKit, A: ShtR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number; front?: number; upright?: [boolean, boolean] } = {}): ShtR {
  const F = K.F, up = q.upright, e = q.eave ?? 0.45, E = shtFit(K, [A[0] - (up?.[0] ? 0 : e), A[1] + (up?.[1] ? 0 : e), A[2] - e, A[3] + Math.min(e, q.front ?? e)], 0.03), v = y + SHT_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => !!up?.[k] || shtParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: ShtR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  shtFrus(F, E, y, E, v, trim, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) shtFrus(F, E, y, E, v, K.wall, k ? "r" : "l"); shtFine(F.s, () => shtLid(F, E, y, shade(trim, 0.6), -1));
  shtFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) shtFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) shtLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// A mansard over a plan: a steep skirt of slate with a paler band across it, and a curb round a flat top. `kind`: 0 straight, 1 flared at its foot, 2 rounded. It returns the plan of its top, whose lid is at y + h + 0.3.
function shtMansard(K: ShtKit, A: ShtR, y: number, h: number, run: number, kind: number, c = K.roof, trim = K.white): ShtR {
  const F = K.F, E = shtFit(K, shtGrow(A, 0.34), 0.045), g = [0, 1].map((k) => shtParty(K, A, k)), sides = `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`, L = [[[0.33, 0.34], [0.66, 0.67], [1, 1]], [[0.5, 0.26], [0.78, 0.62], [1, 1]], [[0.14, 0.38], [0.42, 0.74], [1, 1]]][kind], full = run + 0.34;
  const at = (u: number): ShtR => [E[0] + (g[0] ? 0 : full * u), E[1] - (g[1] ? 0 : full * u), E[2] + full * u, E[3] - full * u]; let P = E, v = y + 0.2;
  shtFrus(F, E, y, E, v, trim, sides); shtEach(2, (e) => { if (g[e]) shtFrus(F, E, y, E, v, K.wall, e ? "r" : "l"); }); shtFine(F.s, () => shtLid(F, E, y, shade(trim, 0.6), -1));
  L.forEach(([u, k], i) => { const Q = at(u), z = y + 0.2 + (h - 0.2) * k; shtFrus(F, P, v, Q, z, i === 1 ? lerpColor(c, 0xb8b0a8, 0.3) : c, sides); shtEach(2, (e) => { if (g[e]) shtFrus(F, P, v, Q, z, K.wall, e ? "r" : "l"); }); P = Q; v = z; });
  const T = shtFit(K, shtGrow(P, 0.1)); shtFrus(F, T, v, T, v + 0.3, trim); shtLid(F, T, v + 0.3, shade(c, 0.82)); return P;
}
// A cap on a tower: "pyramid", "flare" (a spire with a flared foot), "bell" (a square dome that turns out at its foot), "needle", or "cut" (a steep roof cut off flat inside an iron rail). It returns its top.
function shtCap(K: ShtKit, A: ShtR, y: number, h: number, kind: string, c = K.roof, eave = 0.36): number {
  const F = K.F, E = shtFit(K, shtGrow(A, eave), 0.04), v = y + 0.24; shtFrus(F, E, y, E, v, K.white); shtFine(F.s, () => shtLid(F, E, y, shade(K.white, 0.6), -1));
  const L: Record<string, ShtPt[]> = { pyramid: [[1, 0], [0, 1]], flare: [[1, 0], [0.58, 0.2], [0, 1]], needle: [[1, 0], [0.46, 0.12], [0, 1]], bell: [[1, 0], [0.8, 0.16], [0.7, 0.5], [0.36, 0.86], [0, 1]], cut: [[1, 0], [0.72, 0.4], [0.56, 1]] }, P = L[kind];
  for (let i = 0; i + 1 < P.length; i++) shtFrus(F, shtScale(E, P[i][0]), v + h * P[i][1], shtScale(E, P[i + 1][0]), v + h * P[i + 1][1], shade(c, i % 2 ? 0.94 : 1.04));
  const m = (E[0] + E[1]) / 2, o = (E[2] + E[3]) / 2;
  if (kind === "cut") { const B = shtScale(E, 0.56); shtLid(F, B, v + h, shade(c, 0.75)); shtCrest(K, B, v + h); } else shtVane(K, m, o, v + h - 0.2, 1.4 + h * 0.06);
  return v + h;
}
// An iron cresting along the front of a flat top, and a white railing round one.
const shtCrest = (K: ShtKit, A: ShtR, y: number) => shtFine(K.s, () => { const n = sbRound((A[1] - A[0]) / 0.7, 2, 12), p = (A[1] - A[0]) / n; for (const u of [0.18, 0.44]) sbQ(K.F, A[0], A[1], A[3] - 0.03, y + u, y + u + 0.07, SHT_IRON); shtEach(n, (i) => sbTri(K.F, [A[0] + p * i, A[3] - 0.02, y], [A[0] + p * (i + 1), A[3] - 0.02, y], [A[0] + p * (i + 0.5), A[3] - 0.02, y + 0.8], [0, 1, 0], SHT_IRON)); });
function shtRailing(K: ShtKit, A: ShtR, y: number, h = 0.95) {
  const F = K.F, c = K.white, x = 0.13;
  for (const t of [A[0], A[1] - 2 * x]) for (const o of [A[2], A[3] - 2 * x]) shtBox(F, [t, t + 2 * x, o, o + 2 * x], y, y + h + 0.18, c);
  const B = shtGrow(A, -x); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) shtFrus(F, B, y + k, B, y + k + u, c, "fblr");
  shtFine(F.s, () => { const n = sbRound((A[1] - A[0]) / 0.55, 2, 18), p = (B[1] - B[0]) / n; for (const q of [0, 1, 2, 3]) { const E = shtSide(K, B, q); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) sbWall(E, 0, -0.01, E.L, -0.01, 0, -1, y + k, y + k + u, shade(c, 0.85)); } for (let i = 1; i < n; i++) sbQ(F, B[0] + p * i - 0.05, B[0] + p * i + 0.05, B[3] - 0.012, y + 0.2, y + h - 0.1, c); });
}
// A dormer on a slope, its front at o, `back` deep: "gable", "round" or "shed", whose roof falls to the front. 14 to 18 triangles from afar.
interface ShtDormer { kind?: string; roof?: number; wall?: number; crop?: SbCrop; panes?: number; cell?: number; F?: SbFace }
function shtDormer(K: ShtKit, t: number, x: number, o: number, y: number, h: number, back: number, q: ShtDormer = {}) {
  const F = q.F ?? K.F, s = F.s, kind = q.kind ?? "gable", roof = q.roof ?? K.roof, wall = q.wall ?? K.white, a = t - x / 2, z = t + x / 2, e = 0.2, y1 = y + h, lip = o + (kind === "round" ? 0.07 : 0.2), up = kind === "shed" ? 0.6 : kind === "round" ? x * 0.34 : x * 0.5;
  sbQ(F, a, z, o, y, y1, wall);
  for (const [u, k] of [[a, -1], [z, 1]] as const) shtFine(s, () => sbSlope(F, [u, o, y], [u, o - back, y], [u, o - back, y1 + (kind === "shed" ? up - 0.12 : 0)], [u, o, y1], [k, 0, 0], shade(wall, 0.88)));
  if (kind === "shed") {
    const p: SbP3 = [a - e, o + 0.34, y1 - 0.04], r: SbP3 = [z + e, o + 0.34, y1 - 0.04]; sbSlope(F, p, r, [z + e, o - back, y1 + up], [a - e, o - back, y1 + up], [0, 0, 1], roof);
    shtFine(s, () => { sbQ(F, a - e, z + e, o + 0.34, y1 - 0.22, y1 - 0.04, K.white); sbFlat(F, a - e, z + e, o, o + 0.34, y1 - 0.22, shade(K.white, 0.6), -1); for (const [u, k] of [[a - e, -1], [z + e, 1]] as const) sbSlope(F, [u, o + 0.34, y1 - 0.22], [u, o + 0.34, y1 - 0.04], [u, o - back, y1 + up], [u, o - back, y1 + up - 0.18], [k, 0, 0], K.white); });
  } else {
    const P: ShtPt[] = kind === "round" ? [0, 1, 2, 3].map((i) => { const f = Math.PI * i / 3; return [t - Math.cos(f) * (x / 2 + e), y1 + Math.sin(f) * up]; }) : [[a - e, y1 - 0.14], [t, y1 + up], [z + e, y1 - 0.14]];
    for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1], dt = r[0] - p[0], dy = r[1] - p[1]; sbSlope(F, [p[0], lip, p[1]], [r[0], lip, r[1]], [r[0], o - back, r[1]], [p[0], o - back, p[1]], [-dy, 0, dt], shade(roof, dy < 0 ? 0.92 : 1.06)); }
    if (kind === "round") sbSlope(F, [P[0][0] + 0.06, o + 0.004, y1 - 0.02], [P[1][0], o + 0.004, P[1][1] - 0.03], [P[2][0], o + 0.004, P[2][1] - 0.03], [P[3][0] - 0.06, o + 0.004, y1 - 0.02], [0, 1, 0], wall); else sbTri(F, [a, o + 0.004, y1 - 0.1], [z, o + 0.004, y1 - 0.1], [t, o + 0.004, y1 + up * 0.93], [0, 1, 0], wall);
    shtFine(s, () => { for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1]; sbSlope(F, [p[0], lip, p[1]], [r[0], lip, r[1]], [r[0], lip, r[1] - 0.2], [p[0], lip, p[1] - 0.2], [0, 1, 0], K.white); } const u = o - back; sbWall(F, a, u, z, u, 0, -1, y, y1, shade(wall, 0.8)); if (kind === "round") sbSlope(F, [P[0][0], u, P[0][1]], [P[1][0], u, P[1][1]], [P[2][0], u, P[2][1]], [P[3][0], u, P[3][1]], [0, -1, 0], shade(wall, 0.8)); else sbTri(F, [P[0][0], u, P[0][1]], [P[2][0], u, P[2][1]], [t, u, P[1][1]], [0, -1, 0], shade(wall, 0.8)); });
  }
  const n = q.panes ?? 1, p = x / n; shtEach(n, (i) => sbPic(F, a + p * (i + 0.13), a + p * (i + 0.87), o + 0.024, y + h * 0.1, y1 - 0.08, q.crop ?? SHT_PANES, 0xffffff, K.cell + (q.cell ?? 0) + i));
}

// ---- what stands on a roof ----------------------------------------------------------------------------------------
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function shtRings(F: SbFace, t: number, o: number, P: ShtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? SHT_LAMP : -1;
    if (r < 0.02) shtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) shtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else shtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// An open top to a square tower: four white posts, a bell, and lamplight under its ceiling. It returns the posts' top.
function shtBelfry(K: ShtKit, A: ShtR, y: number, h: number, q: { bell?: boolean; c?: number; arch?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.white, x = Math.min(0.5, (A[1] - A[0]) * 0.17), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.2;
  for (const a of [A[0], A[1] - x]) for (const e of [A[2], A[3] - x]) { const P: ShtR = [a, a + x, e, e + x]; shtBox(F, P, y, y + h, c, a < t ? "fr" : "fl"); shtFine(F.s, () => shtBox(F, P, y, y + h, c, a < t ? "bl" : "br")); }
  shtFine(F.s, () => {
    const B = shtGrow(A, 0.05); shtBox(F, B, y + h * 0.92, y + h - 0.004, shade(c, 1.05), "fblr"); shtBox(F, B, y + 0.02, y + 0.16, c); shtWarm(F, shtGrow(A, -0.02), y + h - 0.02);
    if (q.arch !== false) { const w = shtSide(K, A, 0), g = Math.min((w.L - 2 * x) / 2, h * 0.4); sbArch(w, x, w.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, -0.04, c, 4); }
    sbQ(F, A[0] + x, A[1] - x, A[3] - 0.1, y + 0.16, y + 0.75, shade(c, 0.95)); sbWall(F, A[0] + x, A[3] - 0.16, A[1] - x, A[3] - 0.16, 0, -1, y + 0.16, y + 0.75, shade(c, 0.8));
    if (q.bell !== false) { const [px, pz] = sbPt(F, t, o); shtRings(F, t, o, [[r, y + h * 0.34], [r * 0.8, y + h * 0.42], [r * 0.6, y + h * 0.7], [0, y + h * 0.8]], () => 0xb08c3e, 6); K.s.tubeSeg(px, y + h * 0.88, pz, 0.06, h * 0.2, K.dark, 3); }
  });
  return y + h;
}
// A flat top with a parapet, `ph` tall, on every side, or on `sides` alone.
function shtFlat(K: ShtKit, A: ShtR, y: number, ph: number, c: number, cap = K.white, sides = [0, 1, 2, 3]) {
  shtLid(K.F, A, y + 0.02, lerpColor(K.roof, 0x9a9184, 0.4));
  for (const q of sides) {
    const E = shtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; sbQ(E, e, E.L - e, side ? -e : 0, y, y + ph, q ? shade(c, 0.94) : c);
    shtFine(K.s, () => { sbWall(E, side || sides.includes(1) ? 0.24 : 0, -0.24, E.L - (side || sides.includes(2) ? 0.24 : 0), -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

// ---- storeys ------------------------------------------------------------------------------------------------------
type ShtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
// A wall of one material, in one quad: clapboards and upright boards are crops of tiles, whose lines run on however wide it is.
function shtCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: ShtMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "lap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.02, 0.1, 0, Math.max(0.2, h / 3.4)); else if (mat === "board") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, l / 3.4, 0.06, 0.6); else if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c);
  else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, mat === "stone" ? 2 : 0), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// Closes the slit between the top of the walls of a plan, which is at y, and what stands on them.
const shtLip = (K: ShtKit, [t0, t1, o0, o1]: ShtR, y: number) => { for (const [a, p, z, q, h, v] of [[t0, o1, t1, o1, 0, 1], [t0, o0, t1, o0, 0, -1], [t0, o0, t0, o1, -1, 0], [t1, o0, t1, o1, 1, 0]]) sbSeam(K.F, a, p, z, q, h, v, y, 0.03); };
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. `l`, `r`: the height over which a side inside the lot shows over what stands against it. It returns its top.
function shtMass(K: ShtKit, A: ShtR, y0: number, n: number, fh: number, c: number, skin: ShtSkin, q: { l?: number; r?: number; seed?: number } = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined);
  sbBody(K.b, K.s, shtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH, n);
  for (const k of skins) {
    const F = shtSide(K, A, k), hid = k ? shtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
  }
  shtLip(K, A, y);
  return y;
}
// A wall with a column of windows to a bay. `n`: how many columns the front has, between `in` and `out` from its ends, or either side of a middle `gap`. `back`: the colour of what stands behind each sash
// close by: shutters, or (`lintel`) a stone lintel and sill. `at`: the front's columns, one by one. `cut`: how much of each side, from the front back, a tower stands over. `corner`: boards or quoins down its ends. `belt`: a band between storeys. `pier`: piers of that width between bays.
interface ShtWall { win: ShtWin; pitch: number; at?: number[]; mat?: ShtMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
// (`cut`: that of the side.)
const shtCut = (K: ShtKit, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
const shtCols = (L: number, W: ShtWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
const shtSash = (K: ShtKit, F: SbFace, t: number, x: number, y: number, h: number, win: ShtWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
const shtWalls = (K: ShtKit, W: ShtWall): ShtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, full = shtFull(K, F), front = F.which === 0, mat = W.mat ?? K.mat, w = W.win; shtCover(F, 0, L, y0, top, c, mat);
  const cut = shtCut(K, F, W.cut), cols = full ? shtCols(L, W, front, cut) : shtCols(L, { win: w, pitch: 5 }, false, cut), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), at = W.pair && full && p > 2 * w.w + 0.9 ? cols.flatMap((t) => [t - Math.max(W.pair!, w.w + 0.08) / 2, t + Math.max(W.pair!, w.w + 0.08) / 2]) : cols, x = Math.min(w.w, p * 0.8);
  at.forEach((t, i) => sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, w.tile, K.cell + i + seed + w.x0 / 128, (w.x1 - w.x0) / 128, 0, n));
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) if (full || t < 1) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, top, W.corner);
  if (!full) return;
  shtFine(F.s, () => { if (w.crop || W.back !== undefined) at.forEach((t, i) => shtEach(n, (f) => shtSash(K, F, t, x, y0 + f * fh, fh, w, { ...W, back: p < x + 1 && !W.lintel ? undefined : W.back }, K.cell + i * 3 + f + seed))); });
  if (W.belt !== undefined) shtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.078, y0 + f * fh - 0.14, y0 + f * fh + 0.12, W.belt!); });
  if (W.pier) { const u = W.pier / 2, col = W.pc ?? shade(c, 1.06), a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0); for (let i = 0; i <= cols.length; i++) { const t = shtClamp(i ? i < cols.length ? (cols[i - 1] + cols[i]) / 2 : z : a, a + u + 0.02, z - u - 0.02); sbQ(F, t - u, t + u, 0.14, y0, top, col); shtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, t + k * u, 0, t + k * u, 0.14, k, 0, y0, top, shade(col, 0.84)); }); } }
};
// Tall round-headed windows through the first `h` storeys, one to a bay, and a row of small windows in each storey over them. `lit`: the share of them lit after dark.
interface ShtHall extends ShtArchO { h: number; n?: number; pitch?: number; in?: number; out?: number; cut?: number[]; gap?: number; most?: number; mat?: ShtMat; corner?: number; pier?: number; pc?: number; flat?: number; back?: number; share?: number; win?: ShtWin }
const shtGreat = (K: ShtKit, W: ShtHall): ShtSkin => (F, y0, n, fh, c, seed) => {
  if (!shtFull(K, F)) { shtWalls(K, { win: W.win ?? SHT_ROUND, pitch: 4, mat: W.mat, corner: W.corner, cut: W.cut })(F, y0, n, fh, c, seed); return; }
  const L = F.L, front = F.which === 0, h = Math.min(W.h, n), a0 = front ? W.in ?? 0.4 : 0.4 + shtCut(K, F, W.cut), gap = front ? W.gap ?? 0 : 0, room = L - a0 - (front ? W.out ?? a0 : 0.4) - gap, m = front && W.n ? W.n : sbRound(room / Math.max(W.pitch ?? 3.4, room / 6), 1), p = room / m, x = Math.min(p * 0.6, W.most ?? 2.3, h * fh * 0.5);
  shtCover(F, 0, L, y0, y0 + n * fh, c, W.mat ?? K.mat); const ye = y0 + h * fh - 0.7, r = W.flat ?? (W.point ? x * 0.8 : x / 2);
  shtEach(m, (i) => {
    const t = a0 + p * (i + 0.5) + (gap && i >= m / 2 ? gap : 0); if (W.back !== undefined) shtFine(F.s, () => sbQ(F, t - x / 2 - 0.62, t + x / 2 + 0.62, 0.02, y0 + 0.7, ye - r, W.back!));
    shtArch(K, F, t - x / 2, t + x / 2, y0 + 0.6, ye - r, r, { ...W, lit: K.M(60 + i + seed) < (W.share ?? 0.7) });
    for (let f = h; f < n; f++) { const w = W.win ?? SHT_SIX, u = Math.min(w.w, p * 0.6); sbQ(F, t - u / 2, t + u / 2, 0.026, y0 + f * fh, y0 + (f + 1) * fh, c, w.tile, K.cell + i + f + w.x0 / 128, (w.x1 - w.x0) / 128, 0, 1); shtFine(F.s, () => shtSash(K, F, t, u, y0 + f * fh, fh, w, {}, K.cell + i + f)); }
    if (W.pier && i < m - 1 && !(gap && i === m / 2 - 1)) { const q = t + p / 2, u = W.pier / 2, col = W.pc ?? K.white; sbQ(F, q - u, q + u, 0.13, y0, y0 + n * fh, col); shtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, q + k * u, 0, q + k * u, 0.13, k, 0, y0, y0 + n * fh, shade(col, 0.84)); }); }
  });
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, y0 + n * fh, W.corner);
};
// Bands of steel-framed glass, a storey each, between `m` of wall at either end, with posts every `pier` m.
const shtBands = (K: ShtKit, q: { mat?: ShtMat; m?: number; pier?: number; pc?: number; sill?: number } = {}): ShtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = shtFull(K, F), m = full ? q.m ?? 0.5 : L * 0.28, k = sbRound((L - 2 * m) / 2.7, 1); shtCover(F, 0, L, y0, y0 + n * fh, c, q.mat ?? "board");
  shtEach(n, (f) => sbQ(F, m, L - m, 0.026, y0 + f * fh + (q.sill ?? 0.8), y0 + (f + 1) * fh - 0.45, 0xffffff, SHT_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128));
  if (q.pier && full) { const i1 = sbRound((L - 2 * m) / q.pier, 1); for (let i = 0; i <= i1; i++) { const t = m + (L - 2 * m) * i / i1; sbQ(F, t - 0.14, t + 0.14, 0.09, y0, y0 + n * fh, q.pc ?? K.dark); } }
};

// ---- porches and bays ---------------------------------------------------------------------------------------------
// Porches in front of a wall at `back`, `n` storeys up from y0 to columns at `front`: decks, railings, and lamplight on their ceilings. `board`: boarded rails in place of balusters. It returns the columns' places.
interface ShtGallery { posts: number; c?: number; r?: number; round?: boolean; board?: boolean; arch?: boolean; decks?: boolean }
function shtGallery(K: ShtKit, t0: number, t1: number, back: number, front: number, y0: number, n: number, fh: number, q: ShtGallery): number[] {
  const F = K.F, s = K.s, c = q.c ?? K.white, r = q.r ?? 0.2, y1 = y0 + n * fh, a = t0 + r * 1.4 + 0.04, z = t1 - r * 1.4 - 0.04, o = front - r * 1.4 - 0.05, k = Math.max(1, q.posts - 1), ts = Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k);
  const posts = () => { for (const t of ts) shtColumn(F, t, o, y0 + 0.01, y1 - 0.36, r, c, q.round); }; if (r < 0.2) shtFine(s, posts); else posts();
  const B: ShtR = [t0 + 0.03, t1 - 0.03, back - 0.05, front - 0.03]; shtBox(F, B, y1 - 0.4, y1 - 0.006, c, "f"); shtBox(F, B, y1 - 0.25, y1 - 0.006, c, "lr"); shtFine(s, () => shtBox(F, [B[0], B[1], B[3] - 0.3, B[3]], y1 - 0.4, y1 - 0.25, c, "lrbu")); shtFine(s, () => shtWarm(F, [t0 + 0.04, t1 - 0.04, back + 0.01, front - 0.32], y1 - 0.24));
  if (q.decks !== false) for (let f = 1; f < n; f++) { const y = y0 + f * fh; shtBox(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y - 0.24, y + 0.03, c, "flr"); shtLid(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y + 0.03, lerpColor(K.roof, 0xa89880, 0.55)); shtFine(s, () => shtWarm(F, [t0 + 0.06, t1 - 0.06, back + 0.01, front - 0.1], y - 0.25)); }
  shtEach(q.decks === false ? 1 : n, (f) => {
    const y = y0 + f * fh + 0.03, e = o + r * 0.3; if (q.board) { sbQ(F, t0 + 0.06, t1 - 0.06, e, y, y + 0.95, shade(c, 0.95)); shtFine(s, () => { sbWall(F, t0 + 0.06, e - 0.05, t1 - 0.06, e - 0.05, 0, -1, y, y + 0.95, shade(c, 0.8)); sbFlat(F, t0 + 0.06, t1 - 0.06, e - 0.05, e, y + 0.95, c); for (const [t, k] of [[t0 + 0.06, -1], [t1 - 0.06, 1]]) sbWall(F, t, e - 0.05, t, e, k, 0, y, y + 0.95, shade(c, 0.9)); }); return; }
    sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.84, y + 0.96, c);
    shtFine(s, () => { sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.12, y + 0.2, c); for (const [a, z] of [[0.84, 0.96], [0.12, 0.2]]) sbWall(F, t0 + 0.06, e - 0.03, t1 - 0.06, e - 0.03, 0, -1, y + a, y + z, shade(c, 0.8)); const m = sbRound((t1 - t0) / 0.95, 3, 11); for (let i = 1; i < m; i++) { const t = t0 + (t1 - t0) * i / m; sbQ(F, t - 0.04, t + 0.04, e - 0.012, y + 0.18, y + 0.86, c); } });
  });
  if (q.arch) shtFine(s, () => { for (let i = 0; i + 1 < ts.length; i++) { const p = ts[i] + r, u = ts[i + 1] - r, g = Math.min(0.8, (u - p) / 2); const v = shtSide(K, [p, u, o - 0.02, o], 3); shtEach(q.decks === false ? 1 : n, (f) => { const h = y0 + (f + 1) * fh; sbArch(F, p, u, h - 0.36 - g, g, h - 0.22, o + 0.02, c, 3); sbArch(v, 0, u - p, h - 0.36 - g, g, h - 0.22, 0, shade(c, 0.8), 3); }); } });
  return ts;
}
// A tower of eight sides, with windows on those that face the street, from y0 through `n` storeys. `by`: how high what stands to its left and to its right is, and where the front of that is. A side that
// runs back into it has no windows below its top, nor, on a side square to the front, below `over` more, where a pitched roof climbs past it. `edge`: how high over that top the parapet or the roof stands where it
// meets the tower's front. The windows of the storey above start 0.4 m over it, and the storeys below are the taller for it. It returns the tower's top.
type ShtBy = [left: number, right: number, front: number, over?: number, edge?: number];
const shtBy = (K: ShtKit, k: number, y: number, front = 0, over = 0, edge?: number): ShtBy => [k === 1 || K.fl[0] === "party" ? y : 0, k === 0 || K.fl[1] === "party" ? y : 0, front, over, edge];   // (for a tower at end k: shtTurned's body steps back behind it on a street or a gap)
// How high over the wall's top a pitched roof of this slope stands at the slanting windows of a tower about o.
const shtClimb = (o: number, r: number, slope: number) => SHT_EAVE + (0.42 - o - 0.49 * r) * slope * 0.85;
function shtTurret(K: ShtKit, t: number, o: number, r: number, y0: number, n: number, fh: number, c: number, by: ShtBy, win = SHT_SIX, belts = true): number {
  const top = Math.max(by[0], by[1]), m = shtClamp(Math.round((top - y0) / fh), 0, n), up = by[4] === undefined || !m || m === n ? 0 : Math.max(0, top + by[4] + 0.4 - y0 - (m + win.foot) * fh), Y = (f: number) => y0 + f * fh + up * Math.min(1, f / Math.max(1, m));
  const F = K.F, N = 8, y = Y(n), V = (i: number, q: number): ShtPt => { const a = Math.PI * 2 * (i + 0.5) / N; return [t + Math.cos(a) * q, o + Math.sin(a) * q]; }; shtRings(F, t, o, [[r, y0], [r, y]], () => c, N); shtFine(K.s, () => shtRings(F, t, o, [[r * 0.5, y0 - 0.02], [r, y0]], () => shade(c, 0.55), N));
  for (let i = -1; i < 4; i++) {
    const p = V(i, 1), q = V(i + 1, 1), hx = (p[0] + q[0]) / 2 - t, hz = (p[1] + q[1]) / 2 - o, l = Math.hypot(hx, hz), at = (u: number, k: number): ShtPt => { const a = V(i, r), z = V(i + 1, r); return [a[0] + (z[0] - a[0]) * u + hx / l * k, a[1] + (z[1] - a[1]) * u + hz / l * k]; }, a = at(0.14, 0.025), b = at(0.86, 0.025);
    const lo = i === 1 || Math.min(p[1], q[1]) * r + o * (1 - r) > by[2] + 0.05 ? 0 : Array.from({ length: n }, (_, f) => f).find((f) => Y(f) > by[i < 1 ? 1 : 0] + (i === 3 || i < 0 ? by[3] ?? 0 : 0) - fh * 0.05) ?? n; if (lo === n) continue;
    for (const [f, g] of up && lo < m ? [[lo, m], [m, n]] : [[lo, n]]) sbWall(F, a[0], a[1], b[0], b[1], hx, hz, Y(f), Y(g), c, win.tile, K.cell + 9 + i + win.x0 / 128, (win.x1 - win.x0) / 128, f - lo, g - f); const e = at(0.12, 0.05), g = at(0.88, 0.05), k = win.crop; if (k) shtFine(K.s, () => shtEach(n - lo, (j) => { const f = lo + j, h = Y(f + 1) - Y(f); sbWall(F, e[0], e[1], g[0], g[1], hx, hz, Y(f) + win.foot * h, Y(f) + win.top * h, K.white, k[0], K.cell + 9 + i + f + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128); }));
  }
  if (belts) shtFine(K.s, () => { for (let f = 1; f <= n; f++) for (let i = -1; i < 4; i++) { const p = V(i, r + 0.07), q = V(i + 1, r + 0.07); sbWall(F, p[0], p[1], q[0], q[1], p[0] + q[0] - 2 * t, p[1] + q[1] - 2 * o, Y(f) - 0.2, Y(f) + (f < n ? 0.12 : 0), K.white); } }); return y;
}
// How far in from an end of the design a tower's middle stands, so that its side keeps shtEdge, and its hat's brim keeps to the lot. Its middle stands SHT_FACE of its radius behind its front, and that front
// stands shtOver in front of the wall.
const SHT_FACE = Math.cos(Math.PI / 8), shtSet = (K: ShtKit, k: number, r: number) => r * SHT_FACE + (K.fl[k] === "street" ? shtEdge(K, k) : r * 0.24 + (K.fl[k] === "gap" ? -0.08 : 0.04));
const shtOver = (K: ShtKit, r: number, most = 0.5) => Math.max(0.06, Math.min(most, K.F.high - r * 0.24 - 0.03));
// `n` storeys behind turrets at the ends of a front (`ends`: which end, the turret's middle [t, o] and its radius). On a street or a gap the body steps back behind the turret's middle, so that no corner of it
// stands out past the turret's slanting faces. `skin` gives a part's skin by where it starts, or for the piece behind a turret. It returns its top and its parts, the main one first.
function shtTurned(K: ShtKit, y0: number, n: number, fh: number, c: number, front: number, ends: [number, number, number, number][], skin: (from: number, behind: boolean) => ShtSkin): { y: number; P: ShtR[] } {
  let a = 0, z = K.w; const back: ShtR[] = [];
  for (const [k, t, o, r] of ends) { if (K.fl[k] === "party") continue; if (k) z = t; else a = t; const e = K.fl[k] === "gap" ? o - r * 0.42 : o; back.push(k ? [t - 0.05, K.w, -K.d + 0.05, e] : [0, t + 0.05, -K.d + 0.05, e]); }   // (over a gap it starts behind the tower's outer window)
  back.forEach((P, i) => shtLid(K.F, P, shtMass(K, P, y0, n, fh, c, skin(0, true), { seed: 20 + i }) + 0.006, K.roof)); const P: ShtR = [a, z, -K.d, front]; return { y: shtMass(K, P, y0, n, fh, c, skin(a, false)), P: [P, ...back] };
}
// Flat tops on shtTurned's parts under one parapet: none stands where two parts meet.
const shtTops = (K: ShtKit, P: ShtR[], y: number, ph: number, c: number, cap?: number) => P.forEach((Q) => shtFlat(K, Q, y, ph, c, cap, [0, 1, 2, 3].filter((q) => q % 3 === 0 || (q === 1 ? Q[0] < 0.02 : Q[1] > K.w - 0.02))));
// shtTurned's skin for a wall of windows whose columns are laid out over the whole front.
const shtTurnedWalls = (K: ShtKit, W: ShtWall, r: number) => (from: number, behind: boolean): ShtSkin => shtWalls(K, behind ? { ...W, at: [], cut: [r, r] } : { ...W, at: shtCols(K.w, W).map((t) => t - from), in: (W.in ?? 0) - from, cut: undefined });
// A witch's hat on it: a wide brim, a steep crown with a band of pale scales, and a gilded vane. It returns its top.
function shtHat(K: ShtKit, t: number, o: number, r: number, y: number, h: number, c = K.roof, band = K.band, n = 8): number {
  shtFine(K.s, () => { shtRings(K.F, t, o, [[r * 0.98, y - 0.006], [r * 1.24, y - 0.004], [r * 1.24, y + 0.18]], (j) => (j ? K.white : shade(K.white, 0.6)), n); });
  shtRings(K.F, t, o, ([[1.24, 0], [0.74, 0.17], [0.46, 0.46], [0, 1]] as ShtPt[]).map(([u, k]): ShtPt => [u * r, y + 0.18 + h * k]), (j) => (j === 1 ? band : c), n); shtVane(K, t, o, y + h - 0.1, 1.7); return y + 0.18 + h;
}
// The Lantern Law's lamp: a small glass room, lit all night, under a pointed cap. It returns its top.
function shtLamp(K: ShtKit, t: number, o: number, y: number, r: number, h = r * 2.1, c = K.roof): number {
  const F = K.F, v = y + h; shtRings(F, t, o, [[r, y], [r, v]], () => SHT_AMBER, 6, () => true); shtRings(F, t, o, [[r * 1.45, v - 0.05], [0, v + r * 1.7]], () => c, 6);
  shtFine(F.s, () => { shtRings(F, t, o, [[r * 1.25, y], [r * 1.25, y + h * 0.2], [r, y + h * 0.21]], () => K.white, 6); shtRings(F, t, o, [[r, v - 0.06], [r * 1.45, v - 0.05]], () => shade(c, 0.6), 6); }); shtVane(K, t, o, v + r * 1.5, 1.1); return v + r * 1.7;
}

// ---- timber and glass -----------------------------------------------------------------------------------------------
// A stick of timber, x wide, from p to q on a face, its front at o and its sides back to `back`, where it is closed if a roof lets it be seen from behind (`rear`). 2 triangles from afar.
function shtStick(F: SbFace, p: ShtPt, q: ShtPt, x: number, o: number, c: number, back = 0, rear = false) {
  const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy) || 1, nt = -dy / l * x / 2, ny = dt / l * x / 2, at = (v: ShtPt, k: number, e: number): SbP3 => [v[0] + nt * k, e, v[1] + ny * k];
  sbSlope(F, at(p, 1, o), at(q, 1, o), at(q, -1, o), at(p, -1, o), [0, 1, 0], c); shtFine(F.s, () => { for (const k of [1, -1]) sbSlope(F, at(p, k, o), at(q, k, o), at(q, k, back), at(p, k, back), [nt * k, 0, ny * k], shade(c, ny * k > 0 ? 1.1 : 0.7)); if (rear) sbSlope(F, at(q, 1, o), at(q, 1, back), at(q, -1, back), at(q, -1, o), [dt / l, 0, dy / l], c); if (rear) sbSlope(F, at(p, 1, back), at(q, 1, back), at(q, -1, back), at(p, -1, back), [0, -1, 0], shade(c, 0.8)); });
}
// A shelter of boards, `th` thick, round a plan and `out` past it, with lamplight under it. 4 triangles from afar.
function shtEave(K: ShtKit, A: ShtR, y: number, out: number, c: number, th = 0.24): ShtR {
  const E = shtFit(K, shtGrow(A, out)); shtBox(K.F, E, y, y + th, c, "ft"); shtFine(K.s, () => { shtBox(K.F, E, y, y + th, c, "blru"); shtWarm(K.F, [E[0] + 0.02, E[1] - 0.02, A[3] + 0.005, E[3] - 0.02], y - 0.004); }); return E;
}
// Knee braces under one, at places t of a face, from h below y up to `out` before it.
const shtKnees = (F: SbFace, ts: number[], y: number, h: number, out: number, c: number) => shtFine(F.s, () => { for (const t of ts) { sbSlope(F, [t - 0.09, 0, y - h], [t + 0.09, 0, y - h], [t + 0.09, out, y], [t - 0.09, out, y], [0, h, -out], shade(c, 0.8)); for (const k of [-1, 1]) sbSlope(F, [t + k * 0.09, 0, y - h], [t + k * 0.09, 0, y - h + 0.34], [t + k * 0.09, out, y], [t + k * 0.09, out - 0.2, y], [k, 0, 0], c); } });
const shtSpread = (L: number, pitch: number, e = 0.4) => { const n = sbRound((L - 2 * e) / pitch, 1, 9); return Array.from({ length: n + 1 }, (_, i) => e + (L - 2 * e) * i / n); };
// A row of shrubs in a trough.
const shtGreen = (K: ShtKit, A: ShtR, y: number, h = 0.7) => { shtBox(K.F, A, y, y + h, 0x5f7f4c, "ft"); shtFine(K.s, () => shtBox(K.F, A, y, y + h, 0x5f7f4c, "blr")); };
// A room of lamplit glass under a slab. 10 triangles from afar.
function shtGlow(K: ShtKit, A: ShtR, y: number, h: number, c = K.dark, slab = 0.3): number {
  const F = K.F; for (const q of [0, 1, 2, 3]) { const S = shtSide(K, A, q); sbQ(S, 0, S.L, 0, y, y + h, SHT_AMBER, SHT_LAMP); shtFine(F.s, () => { if (q === 3) return; for (const t of shtSpread(S.L, 1.5, 0.09)) sbQ(S, t - 0.05, t + 0.05, 0.03, y, y + h, c); }); }
  if (slab) { const E = shtFit(K, shtGrow(A, slab), 0.02); shtBox(F, E, y + h, y + h + 0.22, c, "fblrt"); shtFine(F.s, () => shtWarm(F, E, y + h - 0.003)); } return y + h + 0.22;
}
// A solid of glass over a plan of corners [t, o], each with a height of its own: storeys of panes on every side that shows, a lit tip where a side runs up to a point, and a roof over them from `hub`.
interface ShtShard { seed?: number; hub?: SbP3; roof?: number; tip?: boolean; line?: number }
function shtShard(K: ShtKit, P: ShtPt[], y0: number, tops: number[], fh: number, c: number, q: ShtShard = {}) {
  const F = K.F, N = P.length, turn = Math.sign(P.reduce((v, p, i) => v + p[0] * P[(i + 1) % N][1] - P[(i + 1) % N][0] * p[1], 0)), mean = (f: (i: number) => number) => P.reduce((v, _, i) => v + f(i), 0) / N;
  const hub: SbP3 = q.hub ?? [mean((i) => P[i][0]), mean((i) => P[i][1]), mean((i) => tops[i])], roof = q.roof ?? shade(c, 0.7);
  P.forEach((p, i) => {
    const j = (i + 1) % N, r = P[j], dt = r[0] - p[0], dz = r[1] - p[1], l = Math.hypot(dt, dz); sbTri(F, hub, [p[0], p[1], tops[i]], [r[0], r[1], tops[j]], [0, 0, 1], roof); if (l < 0.05) return;
    const nx = dz / l * turn, nz = -dt / l * turn, lo = Math.min(tops[i], tops[j]), col = shade(c, 0.93 + 0.13 * nz + 0.1 * nx), at = (u: number, k: number): ShtPt => [p[0] + dt * u + nx * k, p[1] + dz * u + nz * k];
    sbWall(F, p[0], p[1], r[0], r[1], nx, nz, y0, lo, col); if (Math.abs(tops[i] - tops[j]) > 0.02) { const hi = tops[i] > tops[j] ? p : r, top: SbP3 = [hi[0], hi[1], Math.max(tops[i], tops[j])], tip = (v: SbP3, u: number): SbP3 => [top[0] + (v[0] - top[0]) * u + nx * 0.03, top[1] + (v[1] - top[1]) * u + nz * 0.03, top[2] + (v[2] - top[2]) * u - 0.1], a: SbP3 = [p[0], p[1], lo], z: SbP3 = [r[0], r[1], lo];
      sbTri(F, a, z, top, [nx, nz, 0], shade(col, 1.12)); if (q.tip && nz > 0.3) shtTri(F, tip(a, 0.46), tip(z, 0.46), tip(top, 0), [nx, nz, 0], shade(col, 1.25), SHT_LAMP); }
    if (l < 1.3 || nz < -0.7 || (Math.abs(nx) > 0.9 && K.fl[nx < 0 ? 0 : 1] === "party" && (nx < 0 ? p[0] < 0.3 : p[0] > K.w - 0.3))) return;
    const e = Math.min(0.16, l * 0.1) / l, a = at(e, 0.03), z = at(1 - e, 0.03), n = Math.floor((lo - y0 + 0.4) / fh), k = sbRound(l / 2.7, 1);
    shtEach(n, (f) => sbWall(F, a[0], a[1], z[0], z[1], nx, nz, y0 + f * fh + 0.95, Math.min(lo - 0.12, y0 + (f + 1) * fh - 0.5), lerpColor(c, 0xffffff, 0.5), SHT_STEEL[0], K.cell + f * 5 + i * 3 + (q.seed ?? 0), k, f + 1 - 62 / 128, 36 / 128));
    if (q.line !== undefined) shtFine(F.s, () => { for (const u of [0, 1]) { const g = at(u ? 1 - 0.1 / l : 0, 0.05), h = at(u ? 1 : 0.1 / l, 0.05); sbWall(F, g[0], g[1], h[0], h[1], nx, nz, y0, lo, q.line!); } });
  });
}
// Buildings side by side on one front, each with its own height: a side shows over a lower neighbour. `top` draws what stands on each.
interface ShtSeg { t0: number; t1: number; n: number; o?: number; c?: number }
function shtRow(K: ShtKit, y0: number, S: ShtSeg[], fh: number, skin: (i: number) => ShtSkin, top: (P: ShtR, y: number, i: number) => void) {
  S.forEach((g, i) => {
    const P: ShtR = [g.t0, g.t1, -K.d + 0.045 * i, (g.o ?? 0) - 0.045 * (i % 2)], side = (e?: ShtSeg) => (e && e.n < g.n ? y0 + e.n * fh : undefined); top(P, shtMass(K, P, y0, g.n, fh, g.c ?? K.wall, skin(i), { l: side(S[i - 1]), r: side(S[i + 1]), seed: i * 9 }), i);
    if ((g.o ?? 0) < -0.2) shtLid(K.F, [g.t0, g.t1, P[3], 0], y0 + 0.012, K.granite);
  });
}
// A wall of organ pipes: three-sided piers with a slot of windows between each two, whose tops rise over the wall by `rise` of their place (0 to 1) along it.
const shtPiped = (K: ShtKit, q: { p?: number; rise?: (u: number) => number; out?: number; c?: number; win?: ShtWin } = {}): ShtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, e = Math.min(q.out ?? 0.36, F.high - 0.05), win = q.win ?? SHT_STONE; if (!shtFull(K, F) || e < 0.08 || L < 2) { shtWalls(K, { win, pitch: 3.6 })(F, y0, n, fh, c, seed); return; }
  const m = sbRound(L / (q.p ?? 2.2), 1, 9), x = Math.min(1, L / m * 0.46), at = (i: number) => x / 2 + 0.05 + (L - x - 0.1) * i / m, col = q.c ?? shade(c, 1.07); shtCover(F, 0, L, y0, top, c, K.mat);
  shtEach(m, (i) => { const t = (at(i) + at(i + 1)) / 2, u = Math.min(1.5, L / m - x - 0.12) / 2; sbQ(F, t - u, t + u, 0.026, y0, top, c, win.tile, K.cell + i + seed + win.x0 / 128, (win.x1 - win.x0) / 128, 0, n); });
  shtEach(m + 1, (i) => {
    const t = at(i), v = top + (q.rise ? q.rise(i / m) : 0.7), P: ShtPt[] = [[t - x / 2, 0], [t - x * 0.2, e], [t + x * 0.2, e], [t + x / 2, 0]]; const flank = (j: number) => sbWall(F, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1], j - 1, j === 1 ? 1 : 0.8, y0, v, shade(col, [0.94, 1.04, 0.84][j])); flank(1);
    shtFine(F.s, () => { flank(0); flank(2); sbSlope(F, [P[0][0], 0.02, v], [P[1][0], e, v], [P[2][0], e, v], [P[3][0], 0.02, v], [0, 0, 1], K.white); sbWall(F, P[0][0], 0.02, P[3][0], 0.02, 0, -1, top, v, shade(col, 0.7)); const u = y0 + 0.012; sbSlope(F, [P[0][0], 0, u], [P[1][0], e, u], [P[2][0], e, u], [P[3][0], 0, u], [0, 0, -1], shade(col, 0.5)); });   // (their feet clear of the underside of a cornice)
  });
};

// ---- the ground floor ---------------------------------------------------------------------------------------------
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function shtCore(K: ShtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  shtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall. Without a shop it is a wall like those over it, on a granite foot, whose windows keep to `cols` (places t in the design's frame). With one it is glass between posts under a plain
// band for a sign. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface ShtGround { gh: number; c?: number; mat?: ShtMat; win?: ShtWin; cols?: number[]; back?: number; lintel?: boolean; post?: "granite" | "wood"; pc?: number; corner?: number; band?: number; tall?: boolean; round?: boolean }
function shtGround(K: ShtKit, A: ShtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh) : A.gh, y1 = SB_G + gh, c = A.c ?? K.wall, mat = A.mat ?? K.mat, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0;
  const yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 : 0, Math.min(3.2, gh - (b.shop ? 1.15 : 0.7))), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, granite = A.post !== "wood", pc = A.pc ?? (granite ? K.granite : K.white), rec = 0.32, dim = shade(c, 0.76), band = A.band ?? (granite ? pc : K.dark);
  const glass: SbCrop = b.year < 1975 ? sbOldShop(b.shop) : [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 28, 122, 128], win = A.win ?? (K.mat === "lap" ? SHT_SIX : SHT_STONE), cols = (A.cols ?? shtCols(w, { win, pitch: 3 })).map((t) => (K.flip ? w - t : t)).sort((p, q) => p - q);
  // Shop glass over t0..t1 of a face, `n` panes with their posts in front. (The outer side of the first post and of the last is the next wall round the corner.)
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / 3.1, 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, o: number, thick: number, sides = [-1, 1]) => shtFine(s, () => { sbQ(H, t - x / 2, t + x / 2, o, SB_G, yh, pc); for (const k of sides) sbWall(H, t + k * x / 2, o - thick, t + k * x / 2, o, k, 0, SB_G, yh, shade(pc, 0.82)); });
  const shopBay = (H: SbFace, t0: number, t1: number, seed: number) => { if (t1 - t0 < 0.05) return; const x = 0.42; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; } const { n, p } = panes(H, t0 + x, t1 - x, -rec, seed); shtFine(s, () => sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1)); for (let i = 0; i <= n; i++) post(H, i ? (i < n ? t0 + x + p * i : t1 - x / 2) : t0 + x / 2, i % n ? 0.3 : x, 0, rec, i ? (i < n ? [-1, 1] : [-1]) : [1]); };
  // One window of a plain wall, and the wall itself with its granite foot.
  const sash = (H: SbFace, t: number, i: number) => {
    const x = Math.min(win.w, 2.5), h = yh - SB_G + 0.35; if (A.round) { shtArch(K, H, t - x / 2, t + x / 2, SB_G + 1, yh - x / 2, x / 2, { lit: K.M(40 + i) < 0.6 }); return; }
    if (!win.crop) { sbQ(H, t - x / 2, t + x / 2, 0.026, SB_G + 0.52, SB_G + 0.42 + h, c, win.tile, K.cell + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, 1); return; }
    const a = SB_G + (A.tall ? 0.75 : 1), z = yh + 0.12; sbPic(H, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, K.white, K.cell + i * 3); if (A.back !== undefined) shtFine(s, () => (A.lintel ? sbQ(H, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, A.back!) : sbQ(H, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, A.back!)));
  };
  const foot = (H: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.05) sbQ(H, t0, t1, Math.min(0.08, H.low - 0.004), SB_G, SB_G + 0.5, K.granite); };
  const plain = (H: SbFace, t0: number, t1: number) => { shtCover(H, t0, t1, SB_G, y1, c, mat); foot(H, t0 + 0.012, t1 - 0.012); if (A.corner !== undefined) for (const t of [0.2, H.L - 0.2]) if (t > t0 + 0.19 && t < t1 - 0.19) sbQ(H, t - 0.18, t + 0.18, 0.062, SB_G + 0.52, y1, A.corner); };
  shtLip(K, [0, w, -K.d, 0], y1);
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, FACADE.VICT_SASH); sbBody(b, s, R, yh, y1, band, fr, 0.06); const a = fr.includes(1) ? 0.06 : 0, z = w - (fr.includes(2) ? 0.06 : 0), H = { ...F, n: F.n + g };
    shtCover(H, a, z, SB_G, yh, c, mat === "stone" ? "stone" : "lap"); shtFine(s, () => { shtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.granite); });
    if (b.shop) { for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i); } else cols.forEach((t, i) => { if ((t < k0 - 0.2 - win.w / 2 || t > k1 + 0.2 + win.w / 2) && t > 0.9 && t < w - 0.9) { const x = Math.min(win.w, 2.2) / 2; sbPic(H, t - x, t + x, 0.03, SB_G + 0.7, yh - 0.2, win.crop ?? SHT_PANES, K.white, K.cell + i); } });
    shtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.white, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = granite ? 0.24 : 0.17, ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.2, w / 7), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    for (const t of ts) shtColumn(F, t, -r * 1.32 - 0.02, SB_G, yh, r, granite ? pc : K.white, !granite && !!K.Mi(77, 2));
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; shtCover(V, 0, V.L, SB_G, yh, c, mat); foot(V, 0.02, V.L - 0.02); shtFine(s, () => { sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim); }); shtCols(V.L, { win, pitch: 3.4 }, false).forEach((t, i) => sash(V, t, 9 + i)); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
    sbQ(F, 0, w, 0, yh, y1, band); for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) shtFine(s, () => { sbWall(F, t, -0.06, t, 0, h, 0, yh, y1, band); sbWall(H, t, -0.06, t, 0, h, 0, SB_G, yh, dim); });
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), shop = b.shop > 0; shtCore(K, y1, c, shop ? rec + 0.06 : 0.06);
    const middle = (p: number, q: number, ya: number, yb: number) => { if (q - p > 0.01 && yb - ya > 0.01) shtCover(F, p, q, ya, yb, c, shop ? "plain" : mat); }, ym = shop ? yh : y1;   // (the wall round the door)
    if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; middle(t0, p, SB_G, ym); middle(z, t1, SB_G, ym); middle(p, z, C.y1 - 0.01, ym); } else middle(t0, t1, SB_G, ym);
    if (shop) { shopBay(F, 0, t0, 1); shopBay(F, t1, w, 31); shtFine(s, () => { sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, yh, dim); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, yh, dim); }); sbQ(F, 0, w, 0, yh, y1, band); }
    else { plain(F, 0, t0); plain(F, t1, w); cols.forEach((t, i) => { if (t < k0 - 0.3 - win.w / 2 || t > k1 + 0.3 + win.w / 2) sash(F, t, i); }); }
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: K.white, stone: K.granite }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, K.white); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); if (shop) { shopBay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); } else { plain(H, 0, H.L); shtCols(H.L, { win, pitch: 3 }, false).forEach((t, i) => sash(H, t, 20 + i)); } }
    for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, shop ? -rec - 0.06 : -0.06, t, 0, h, 0, SB_G, y1, shade(c, 0.92));
  }
  if (b.shop || deep) for (const q of fr) sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.2, y1 - 0.02, 0.14, K.white, 0, "ftue");
  shtLid(K.F, [0, w, -K.d, 0], y1 + 0.004, lerpColor(K.roof, 0x9a9184, 0.4)); return y1;
}

// ---- 1882 to 1924: turret hotels --------------------------------------------------------------------------------------
// Painted hotels under steep banded roofs. Its model picks a corner turret with a tall witch's hat over a long roof; two hats either side of a great gable; one fat tower in the middle; two shingled gables with
// verandas hung between them; a row of small hung turrets; a roof as tall as the house under it, full of dormers; a square lookout beside a gable within a gable; or verandas on every floor under three trusses.
export const shtHotel: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.2 + 0.15 * M(2), A: ShtR = [0, w, -K.d, 0], brick = K.mat === "brick", win = brick ? SHT_BRICK : SHT_SIX, corner = brick ? undefined : K.white, big = up > 3;
  const W: ShtWall = { win, pitch: 2.8, corner, belt: M(3) < 0.5 ? K.band : undefined }, y1 = shtGround(K, { gh: 4.1, win: brick ? SHT_STONE : SHT_SIX, cols: shtCols(w, W), post: "wood", tall: true, corner, band: b.shop ? K.dark : K.white });
  const steep = Math.min(7, d * 0.52), slope = steep / (d / 2 + 0.42), dormers = (t0: number, t1: number, y: number, o: number, kd: string, pitch = 3.4, x = 1.7) => { const n = sbRound((t1 - t0) / pitch, 1, 5), p = (t1 - t0) / n; if (t1 - t0 > 1.5) shtEach(n, (i) => shtDormer(K, t0 + p * (i + 0.5), Math.min(x, p * 0.62), o, y + SHT_EAVE + (0.42 - o) * slope * (o > -1 ? 0.7 : 0.9) - 0.1, 1.5, 1.9, { kind: kd, cell: i, wall: K.two })); };
  const skirt = (t0: number, t1: number) => {
    if (t1 - t0 <= 0.5) return; const u = Math.min(1.3, F.high - 0.05), v = y1 + 0.02, ends = [F.c0 && t0 < 0.02, F.c1 && t1 > w - 0.02]; sbSkirt({ ...F, c0: ends[0], c1: ends[1] }, t0, t1, v, 0.55, u, K.roof, -0.01);
    ends.forEach((on, i) => { if (!on) return; const e = i ? w + u : -u, m = i ? w - 0.01 : 0.01, k = i ? 1 : -1; sbTri(F, [e, u, v], [e, 0.01, v], [m, 0.01, v + 0.55], [k, 0, 1], shade(K.roof, 0.8)); sbTri(F, [e, 0.01, v], [m, 0.01, v], [m, 0.01, v + 0.55], [0, -1, 0], shade(K.roof, 0.7)); });   // (its end round a street corner)
  }, gallery = Math.min(1.9, d * 0.15), deck = (t0: number, t1: number, back: number) => shtLid(F, [t0, t1, back, 0], y1 + 0.014, lerpColor(K.roof, 0xa89880, 0.5));
  if (kind === 0) {
    const r = shtClamp(w * 0.15, 1.6, 2.9), n = Math.max(1, up - 1), o = shtOver(K, r) - r * SHT_FACE, t = shtSet(K, 0, r), a = t + r * SHT_FACE + 0.1, { y, P } = shtTurned(K, y1, n, fh, c, 0, [[0, t, o, r]], shtTurnedWalls(K, { ...W, in: a + 0.1, out: 0.3 }, r)); shtLong(K, P[0], y, steep, { shape: "sweep" });
    dormers(a + 0.4, w - 0.4, y, -0.7, "gable"); const v = shtTurret(K, t, o, r, y1 + 0.02, n + 2, fh, c, shtBy(K, 0, y, 0, 1.6, shtClimb(o, r, slope))); shtHat(K, t, o, r, v, r * 3.1); skirt(a, w); shtChimney(K, w * 0.8, -d * 0.52, y + steep * 0.7, y + steep + 1.8, K.granite); if (big) shtLamp(K, w * 0.55, -d / 2 - 0.02, y + steep - 0.1, 0.62);
  } else if (kind === 1) {
    const r = shtClamp(w * 0.12, 1.3, 2.4), n = Math.max(1, up - 1), over = shtOver(K, r), o = over - r * SHT_FACE, ta = shtSet(K, 0, r), tb = shtSet(K, 1, r), a = ta + r * SHT_FACE + 0.1, z = w - tb - r * SHT_FACE - 0.1, { y, P } = shtTurned(K, y1, n, fh, c, 0, [[0, ta, o, r], [1, w - tb, o, r]], shtTurnedWalls(K, { ...W, in: a, out: w - z }, r)); shtLong(K, P[0], y, steep, { shape: "scale" });
    const g = Math.min(z - a, 9.5), m = (a + z) / 2, G: ShtR = [m - g / 2, m + g / 2, -d * 0.45, 0.06], h = Math.min(g * 0.72, steep + 0.8), e = Math.min(0.4, F.high - 0.1); shtCross(K, G, y, h, { shape: "sweep", side: 0, eave: e - 0.06, end: K.two, rake: 0.42 }); const x = Math.min(1.15, g * 0.14); shtArch(K, F, m - x, m + x, y + 0.7, y + 0.8 + h * 0.18, x, { o: e, keep: true });
    for (const [t, k] of [[ta, 2], [w - tb, 1]]) { const v = shtTurret(K, t, o, r, y1 + 0.02, n + k, fh, c, shtBy(K, 2 - k, y, 0, 1.6, shtClimb(o, r, slope))); shtHat(K, t, o, r, v, r * (k > 1 ? 3.3 : 2.7)); } if (big) shtLamp(K, m, -d * 0.45 + 0.6, y + h, 0.6); skirt(a, z);
  } else if (kind === 2) {
    const r = shtClamp(w * 0.19, 2, 3.7), n = Math.max(1, up - 1), t = w / 2, o = shtOver(K, r, 0.7) - r * SHT_FACE, y = shtMass(K, A, y1, n, fh, c, shtWalls(K, { ...W, gap: 2 * r + 0.2, n: 2 * sbRound((w / 2 - r) / 2.9, 1, 5), in: 0.25 })); shtLong(K, A, y, steep * 0.9, { shape: "sweep" });
    const v = shtTurret(K, t, o, r, y1 + 0.02, n + 2, fh, K.two, [y, y, 0, 1.6, shtClimb(o, r, slope * 0.9)]); shtHat(K, t, o, r, v, r * 2.5); for (const [p, q] of [[0.5, t - r - 0.4], [t + r + 0.4, w - 0.5]]) { dormers(p, q, y, -0.7, "round", 3.2, 1.6); skirt(p < 1 ? 0 : p, p < 1 ? q : w); } for (const u of [0.08, 0.92]) shtChimney(K, shtClamp(w * u, 1, w - 1), -d * 0.54, y + steep * 0.5, y + steep + 1.2, K.granite);
  } else if (kind === 3) {
    const x = shtClamp(w * 0.32, 3.4, 9.5), n = Math.max(1, up - 1), L: ShtR = [0, x, -K.d, 0], R: ShtR = [w - x, w, -K.d + 0.05, -0.03], B: ShtR = [x, w - x, -K.d + 0.1, -gallery], sk = shtWalls(K, { ...W, pitch: 2.5, in: 0.3 }), y = shtMass(K, L, y1, n, fh, c, sk, { r: y1 }); shtMass(K, R, y1, n, fh, c, sk, { l: y1, seed: 9 });
    const v = shtMass(K, B, y1, n, fh, K.two, shtWalls(K, { ...W, corner: undefined }), { seed: 5 }), h = Math.min(steep + 1, x * 0.92), m = w / 2; deck(x, w - x, -gallery); shtLong(K, [x, w - x, B[2], -0.25], v, steep * 0.8, { side: -0.02, eave: 0.2, shape: "scale" });
    for (const Q of [L, R]) { shtCross(K, Q, y, h, { shape: "sweep", side: 0.14, eave: 0.38, end: K.band, rake: 0.4 }); const t = (Q[0] + Q[1]) / 2, e = Math.min(1, x * 0.14); shtEach(2, (i) => sbPic(F, t + (i ? 0.1 : -0.1 - e), t + (i ? 0.1 + e : -0.1), 0.43, y + 0.7, y + 2.5, SHT_PANES, K.white, K.cell + i)); }
    shtGallery(K, x + 0.02, w - x - 0.02, -gallery, -0.1, y1, n, fh, { posts: sbRound((w - 2 * x) / 2.6, 2, 6), r: 0.14, arch: true }); shtLamp(K, m, -d / 2 - 0.1, v + steep * 0.8 - 0.4, Math.min(1.1, w * 0.06), 2);
  } else if (kind === 4) {
    const k = sbRound(w / 6.4, 2, 4), p = w / k, r = Math.min(1.35, p * 0.23), n = Math.max(1, up - 1), o = shtOver(K, r, 0.75) - r * SHT_FACE, at = Array.from({ length: k * 2 - 1 }, (_, i) => (i % 2 ? p * ((i + 1) / 2) : p * (i / 2 + 0.5))).filter((_, i) => i % 2), y = shtMass(K, A, y1, n, fh, c, shtWalls(K, { ...W, at }));
    shtLong(K, A, y, steep, { shape: "scale" }); shtEach(k, (i) => { const t = p * (i + 0.5), v = shtTurret(K, t, o, r, y1 + 0.35, n + 1, (y - y1 - 0.35) / n, i % 2 ? K.two : c, [y, y, 0, 1.6, shtClimb(o, r, slope)], SHT_HUNG); shtHat(K, t, o, r, v, r * (2.9 + 0.5 * (i % 2))); if (i) shtFine(s, () => shtDormer(K, p * i, 1.3, -1.6, y + SHT_EAVE + 2 * slope - 0.1, 1.3, 1.6, { cell: i, wall: K.two })); });
    if (big) shtLamp(K, w / 2, -d / 2 - 0.02, y + steep - 0.1, 0.7);
  } else if (kind === 5) {
    const n = Math.max(1, up - 2), y = shtMass(K, A, y1, n, fh, c, shtWalls(K, W)), h = Math.min(9.5, 2 * fh + 2.8), sl = h / (d / 2 + 0.42), k = sbRound(w / 3.6, 2, 6), p = w / k; shtLong(K, A, y, h, { shape: "scale" }); const at = (o: number) => y + SHT_EAVE + (0.42 - o) * sl - 0.1;
    shtEach(k, (i) => shtDormer(K, p * (i + 0.5), Math.min(1.9, p * 0.6), -0.35, at(-0.35), 1.6, 1.7, { cell: i, wall: K.two })); shtFine(s, () => shtEach(k - 1, (i) => shtDormer(K, p * (i + 1), Math.min(1.7, p * 0.5), -2.55, at(-2.55) + 0.12, 0.85, 1.4, { kind: "round", cell: i + 9, crop: SHT_CURTAINS, wall: K.two })));
    for (const u of [0.2, 0.8]) shtChimney(K, w * u, -d * 0.53, y + h * 0.72, y + h + 2, K.granite, 1.3); shtLamp(K, w / 2, -d / 2 - 0.02, y + h - 0.15, 0.8); skirt(0, w);
  } else if (kind === 6) {
    const tw = shtClamp(w * 0.25, 3.1, 5), n = Math.max(1, up - 1), a = shtEdge(K), e = Math.min(0.34, F.high - 0.4), T: ShtR = [a, a + tw, -tw + e, e], y = shtMass(K, A, y1, n, fh, c, shtWalls(K, { ...W, in: a + tw + 0.3, out: 0.3, cut: [tw, 0] })), g = w - a - tw - 0.03, k = sbRound(g / 11, 1, 3), p = g / k, h = Math.min(p * 0.72, 7.4), x = Math.min(p * 0.56, 5.6), e2 = Math.min(0.64, F.high - 0.04); shtLid(F, A, y + 0.004, K.roof);
    shtEach(k, (i) => { const m = w - g + p * (i + 0.5), Q: ShtR = [m - x / 2, m + x / 2, -d * 0.3, 0.3]; shtCross(K, [m - p / 2 + 0.01, m + p / 2 - 0.01, -K.d + 0.03 * i, 0], y, h, { shape: "scale", side: 0, eave: 0.3 - 0.03 * (i % 2), end: K.band }); shtBox(F, [Q[0], Q[1], 0.02, Math.min(0.55, F.high - 0.4)], y - 0.12, y + 0.02, K.white, "flr"); shtCross(K, Q, y + 0.03, x * 0.62, { shape: "sweep", side: 0.12, eave: e2 - 0.3, end: K.two, rake: 0.36 });
      shtEach(2, (q) => sbPic(F, m + (q ? 0.08 : -1), m + (q ? 1 : -0.08), e2 + 0.045, y + 0.6, y + Math.min(2.1, x * 0.44), SHT_PANES, K.white, K.cell + q + i)); });
    const v = shtMass(K, T, y1, up + 1, fh, c, shtWalls(K, { ...W, n: tw > 4.2 ? 2 : 1, in: 0.4, out: 0.4 }), { l: y, r: y, seed: 40 }); shtFine(s, () => shtLid(F, T, y1 + 0.012, shade(K.white, 0.6), -1)); shtCornice(K, T, v, 0.5, 0.2, K.white); shtLid(F, T, v + 0.006, K.white); const P = shtGrow(T, -0.22), z = shtBelfry(K, P, v + 0.01, 2.3, { bell: false }); shtRings(F, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, [[0.4, v + 0.3], [0.4, v + 1.3]], () => SHT_AMBER, 6, () => true); shtCap(K, P, z, tw * 1.5, "flare", K.roof, 0.6);
  } else {
    const n = up, B: ShtR = [0, w, -K.d, -gallery], y = shtMass(K, B, y1, n, fh, c, shtWalls(K, { ...W, corner: undefined })), k = sbRound(w / 6, 2, 4), p = w / k, h = Math.min(p * 0.62, steep); deck(0, w, -gallery); shtGallery(K, 0, w, -gallery, 0, y1, n, fh, { posts: k * 2 + 1, r: 0.15, arch: n < 5 }); shtLong(K, A, y, steep * 0.95, { shape: "scale", eave: 0.3 });
    shtEach(k, (i) => { const m = p * (i + 0.5), x = p * 0.36, e = 0.44; shtCross(K, [m - x, m + x, -d * 0.4, 0.02], y + 0.03, h, { side: 0.2, eave: e - 0.02, end: K.two, rake: 0.3 }); const v = y + 0.03 + SHT_EAVE; shtFine(s, () => { shtStick(F, [m, v - 0.1], [m, v + h * 0.86], 0.18, e + 0.12, K.white, e); shtStick(F, [m - x * 0.6, v + h * 0.3], [m + x * 0.6, v + h * 0.3], 0.18, e + 0.16, K.white, e); }); });
    shtLamp(K, w / 2, -d / 2 + (k % 2 ? -0.4 : 0.1), y + steep * 0.95 - 0.3, Math.min(1.2, w * 0.07), 2.2);
  }
};

// ---- 1904 to 1934: lamp blocks ------------------------------------------------------------------------------------------
// Offices of stone and brick, each a stand for its lamp. Its model picks a glass drum under a dome; a steep pyramid with a glass tip; a corner drum with an open temple; a lighthouse that rises out of the front;
// tall arches under a mansard with a long lantern; two lit pavilions; or a slender bell tower beside a low hipped roof on brackets.
export const shtLampblock: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.35 + 0.15 * M(2), A: ShtR = [0, w, -K.d, 0], brick = K.mat === "brick", win = brick ? SHT_BRICK : SHT_STONE, pale = lerpColor(c, 0xf2e8d4, brick ? 0.78 : 0.5), base = brick ? lerpColor(K.granite, pale, 0.4) : shade(c, 0.87), copper = lerpColor(K.roof, 0x6f9a88, 0.55);
  const W: ShtWall = { win, pitch: 3, back: win.crop ? pale : undefined, lintel: true }, y1 = shtGround(K, { gh: 4.5, c: base, mat: "stone", win: SHT_STONE, cols: shtCols(w, W), back: pale, lintel: true, pc: base, round: kind === 4 || kind === 6 }); sbBar(F, 0, w, y1 - 0.32, y1 - 0.01, 0.18, pale, 0, "ftu");
  if (kind === 0) {
    const y = shtMass(K, A, y1, up, fh, c, shtWalls(K, { ...W, pier: 0.5, pc: pale })); shtFlat(K, A, y, 0.9, c, pale); shtCornice(K, A, y + 0.3, 0.9, 0.5, pale); const x = Math.min(w * 0.29, d * 0.36, 4.6), m = w / 2, o = -d * 0.44, r = x * 0.8; shtBox(F, [m - x, m + x, o - x, o + x], y + 0.02, y + 2.3, c); shtFine(s, () => shtFrus(F, shtGrow([m - x, m + x, o - x, o + x], 0.12), y + 2.06, shtGrow([m - x, m + x, o - x, o + x], 0.12), y + 2.34, pale));
    shtRings(F, m, o, [[r, y + 2.31], [r, y + 5]], () => SHT_AMBER, 8, () => true); shtFine(s, () => shtEach(8, (i) => { const a = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, m + Math.cos(a) * r * 1.02, o + Math.sin(a) * r * 1.02); s.tubeSeg(X, y + 3.65, Z, 0.17, 2.7, pale, 4); }));
    shtRings(F, m, o, [[r, y + 4.95], [r * 1.12, y + 4.96], [r * 1.12, y + 5.3]], () => pale, 8); shtRings(F, m, o, [[r * 1.12, y + 5.3], [r * 1.08, y + 5.31], [r * 0.95, y + 5.3 + r * 0.5], [r * 0.58, y + 5.3 + r * 0.92], [0, y + 5.3 + r * 1.12]], () => copper, 8); shtLamp(K, m, o, y + 5.2 + r * 1.1, r * 0.22, r * 0.45, SHT_GOLD);
  } else if (kind === 1) {
    const n = Math.max(1, up - 2), y = shtMass(K, A, y1, n, fh, c, shtWalls(K, { ...W, belt: pale })), g = Math.min(w * 0.62, 11.5), t = (w - g) / 2, B: ShtR = [t, t + g, -Math.min(K.d - 0.4, g + 0.6), -0.6], v = shtMass(K, B, y + 0.01, up - n, fh, c, shtWalls(K, { ...W, pitch: 2.5, in: 0.4 }), { l: y, r: y, seed: 9 }); shtFlat(K, A, y, 0.9, c, pale); shtCornice(K, A, y + 0.3, 0.7, 0.4, pale);
    const E = shtFit(K, shtGrow(B, 0.4)), h = g * 1.15, C = shtScale(E, 0.36); shtFrus(F, E, v, E, v + 0.36, pale); shtLid(F, E, v + 0.002, shade(pale, 0.6), -1); shtFrus(F, E, v + 0.36, C, v + 0.36 + h * 0.64, K.roof); const P = shtGrow(C, 0.1), z = v + 0.36 + h * 0.64; shtFrus(F, P, z - 0.02, P, z + 0.2, pale); shtLid(F, P, z + 0.2, pale); shtFine(s, () => shtLid(F, P, z - 0.02, pale, -1));
    const Q = shtGrow(C, -0.12), top: ShtR = [(C[0] + C[1]) / 2, (C[0] + C[1]) / 2, (C[2] + C[3]) / 2, (C[2] + C[3]) / 2]; for (const [i, j, x, o] of [[0, 1, 0, 1], [1, 2, 1, 0], [2, 3, 0, -1], [3, 0, -1, 0]]) { const V: SbP3[] = [[Q[0], Q[3], z + 0.21], [Q[1], Q[3], z + 0.21], [Q[1], Q[2], z + 0.21], [Q[0], Q[2], z + 0.21]]; shtTri(F, V[i], V[j], [top[0], top[2], z + h * 0.44], [x, o, 0.4], SHT_AMBER, SHT_LAMP); } shtVane(K, top[0], top[2], z + h * 0.42, 1.6);
    const k = sbRound(g / 3.6, 1, 3); shtEach(k, (i) => shtDormer(K, t + g * (i + 0.5) / k, 1.4, B[3] - 0.55, v + 0.9, 1.6, 1.4, { cell: i, wall: pale }));
  } else if (kind === 2) {
    const r = shtClamp(w * 0.17, 1.8, 3.1), over = Math.min(0.42, shtOver(K, r)), o = over - r * SHT_FACE, t = shtSet(K, 0, r), a = t + r * SHT_FACE + 0.1, { y, P } = shtTurned(K, y1, up, fh, c, 0, [[0, t, o, r]], shtTurnedWalls(K, { ...W, in: a + 0.1, out: 0.3, belt: pale }, r)), v = shtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, c, shtBy(K, 0, y, 0, 0, 0.9), win.crop ? win : SHT_STONE); shtTops(K, P, y, 0.9, c, pale); sbBar(F, a, w, y - 0.1, y + 0.25, 0.42, pale, 0, "ftueb");
    shtRings(F, t, o, [[r * 1.14, v], [r * 1.14, v + 0.35], [0, v + 0.36]], () => pale, 8); const h = r * 1.25; shtEach(8, (i) => { const q = Math.PI * (i + 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(q) * r * 0.9, o + Math.sin(q) * r * 0.9); s.tubeSeg(X, v + 0.36 + h / 2, Z, r * 0.1, h, pale, 4); }); shtRings(F, t, o, [[r * 0.42, v + 0.37], [r * 0.42, v + 0.36 + h]], () => SHT_AMBER, 6, () => true);
    const z = v + 0.36 + h; shtRings(F, t, o, [[0, z - 0.01], [r * 1.1, z], [r * 1.1, z + 0.34]], (j) => (j ? pale : shade(pale, 0.7)), 8); shtRings(F, t, o, [[r * 1.1, z + 0.34], [r * 1.04, z + 0.35], [r * 0.9, z + 0.34 + r * 0.5], [r * 0.5, z + 0.34 + r * 0.9], [0, z + 0.34 + r * 1.06]], () => copper, 8); shtVane(K, t, o, z + r * 1.2, 1.8);
  } else if (kind === 3) {
    const r = shtClamp(w * 0.15, 1.6, 2.7), t = w * (0.34 + 0.32 * M(5)), o = shtOver(K, r, 0.75) - r * SHT_FACE, y = shtMass(K, A, y1, up, fh, c, shtWalls(K, { ...W, at: shtCols(w, { win, pitch: 3 }).filter((x) => Math.abs(x - t) > r + 0.85), belt: pale })), hh = [y1 + 0.02, y, y + 2.6, y + 5.2, y + 7.6]; shtFlat(K, A, y, 0.9, c, pale); shtCornice(K, A, y + 0.3, 0.8, 0.3, pale);
    const v = shtTurret(K, t, o, r, y1 + 0.02, up, fh, pale, [y, y, 0], SHT_STONE); shtRings(F, t, o, [[r, v], [r * 0.93, hh[2]], [r * 0.86, hh[3]], [r * 0.8, hh[4]]], (j) => (j % 2 ? pale : b.accent), 8); const z = hh[4]; shtRings(F, t, o, [[r * 0.8, z - 0.5], [r * 1.15, z], [r * 1.15, z + 0.2], [0, z + 0.21]], () => K.dark, 8);
    shtFine(s, () => { shtRings(F, t, o, [[r * 1.1, z + 0.95], [r * 1.1, z + 1.08]], () => K.white, 8); shtRings(F, t, o, [[r * 1.09, z + 1.08], [r * 1.09, z + 0.95]], () => shade(K.white, 0.8), 8); }); shtRings(F, t, o, [[r * 0.66, z + 0.21], [r * 0.66, z + 0.2 + r * 1.2]], () => SHT_AMBER, 8, () => true); const u = z + 0.2 + r * 1.2; shtRings(F, t, o, [[r * 0.66, u - 0.03], [r * 0.9, u - 0.02], [r * 0.6, u + r * 0.42], [0, u + r * 0.85]], () => b.accent, 8); shtVane(K, t, o, u + r * 0.8, 1.5);
  } else if (kind === 4) {
    const n = Math.max(1, up - 1), y = shtMass(K, A, y1, n, fh, c, shtGreat(K, { h: Math.min(n, 5), pitch: 3.6, ring: pale, k: 0.3, most: 2.4, win, share: 0.75 })); shtCornice(K, A, y, 0.8, 0.42, pale, 1.5); const Q = shtMansard(K, A, y, 3.9, 1.8, 2, K.roof, pale), k = sbRound(w / 3.7, 2, 7); shtEach(k, (i) => shtDormer(K, w * (i + 0.5) / k, Math.min(1.6, w / k * 0.55), 0.18, y + 0.95, 1.6, 2, { kind: "round", cell: i, wall: pale }));
    const e = Math.min(1.7, (Q[3] - Q[2]) * 0.24), o = (Q[2] + Q[3]) / 2, G: ShtR = [Q[0] + Math.max(0.6, w * 0.14), Q[1] - Math.max(0.6, w * 0.14), o - e, o + e], v = shtGlow(K, G, y + 4.21, 1.9, pale, 0); shtLong(K, G, v - 0.22, e * 1.1, { shape: "arc", c: copper, end: pale, side: 0.2, eave: 0.24, rake: 0 });
  } else if (kind === 5) {
    const x = shtClamp(w * 0.27, 3.2, 7.5), n = Math.max(1, up - 1), S: ShtSeg[] = [{ t0: 0, t1: x, n: up }, { t0: x, t1: w - x, n, o: -0.7 }, { t0: w - x, t1: w, n: up }]; shtRow(K, y1, S, fh, (i) => (i === 1 ? shtGreat(K, { h: n, pitch: 3, ring: pale, most: 1.8, win }) : shtWalls(K, { ...W, pitch: 2.6, in: 0.5, corner: pale })), (P, y, i) => {
      if (i === 1) { shtFlat(K, P, y, 0.8, c, pale); return; } shtCornice(K, P, y + 0.02, 0.7, 0.4, pale, 1.3); shtLid(F, P, y + 0.024, pale); const B: ShtR = [P[0] + x * 0.17, P[1] - x * 0.17, -x * 0.83 - 0.1, -0.5], v = shtGlow(K, B, y + 0.03, 2.5, pale, 0); shtCap(K, B, v - 0.22, x * 0.75, "bell", copper, 0.4); });
  } else {
    const tw = shtClamp(w * 0.21, 2.8, 4.6), n = Math.max(1, up - 2), a = shtEdge(K), e = Math.min(0.34, F.high - 0.4), T: ShtR = [a, a + tw, -tw + e, e], y = shtMass(K, A, y1, n, fh, c, shtWalls(K, { ...W, in: a + tw + 0.3, out: 0.4, cut: [tw, 0], pair: 1.7, pitch: 4.4 })); shtHip(K, A, y + 0.005, Math.min(3.2, d * 0.23), K.roof, { eave: 0.8, trim: K.wood }); shtKnees(F, shtSpread(w - tw - 0.6, 2, 0.3).map((t) => t + a + tw + 0.3), y - 0.02, 0.8, Math.min(0.7, F.high - 0.1), K.wood);
    const v = shtMass(K, T, y1, up + 1, fh, c, (S, z, m, h, col) => { shtCover(S, 0, S.L, z, z + m * h, col, K.mat); shtEach(m, (f) => sbQ(S, S.L / 2 - 0.3, S.L / 2 + 0.3, 0.03, z + f * h + 0.7, z + f * h + 2.5, SHT_PANE, M(50 + f) < 0.6 ? SHT_LAMP : -1)); shtFine(s, () => { for (const t of [0.24, S.L - 0.24]) sbQ(S, t - 0.22, t + 0.22, 0.05, z, z + m * h, pale); }); }, { l: y + 1.6, r: y + 1.6, seed: 40 }); shtFine(s, () => shtLid(F, T, y1 + 0.012, shade(pale, 0.6), -1));
    shtCornice(K, T, v, 0.6, 0.26, pale); shtLid(F, T, v + 0.006, pale); const P = shtGrow(T, -0.12), z = shtBelfry(K, P, v + 0.01, 3, { bell: false, c: pale }), m = (P[0] + P[1]) / 2, o = (P[2] + P[3]) / 2; shtRings(F, m, o, [[tw * 0.17, v + 0.4], [tw * 0.17, v + 2.3], [0, v + 2.31]], () => SHT_AMBER, 6, () => true); shtCap(K, P, z, tw * 1.25, "pyramid", K.roof, 0.42);
  }
};

// ---- 1927 to 1948: organ towers -------------------------------------------------------------------------------------------
// Towers fluted like the pipes of the chapel's organ. Its model picks pipes that climb to a middle spire; that climb to one end; that swell in a curve before a lit screen; two towers with a hall between; tiers
// set back under a lantern; a round tower in the middle; steps down with rounded tops; or three peaks of pipes.
export const shtOrgan: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = lerpColor(K.wall, 0xf0e4cc, 0.12), up = b.floors - 1, fh = 3.25 + 0.12 * M(2), A: ShtR = [0, w, -K.d, 0], trim = K.white, base = lerpColor(c, K.dark, 0.35), gold = lerpColor(c, SHT_GOLD, 0.45);
  const y1 = shtGround(K, { gh: 4.6, c: base, mat: K.mat, win: SHT_STONE, cols: shtCols(w, { win: SHT_STONE, pitch: 3.1 }), pc: base, tall: true, band: base }); sbBar(F, 0, w, y1 - 0.4, y1 - 0.01, 0.12, gold, 0, "ftu"); const flat = (P: ShtR, y: number) => shtFlat(K, P, y, 0.55, c, trim), low = (n: number) => Math.max(1, n);
  // A spire of rings on a lit drum.
  const spire = (t: number, o: number, r: number, y: number, h: number) => { shtRings(F, t, o, [[r, y], [r, y + r * 1.5]], () => SHT_AMBER, 8, () => true); const v = y + r * 1.5; shtRings(F, t, o, [[r * 1.18, v - 0.02], [r * 1.18, v + 0.3], [r * 0.7, v + 0.32], [r * 0.62, v + h * 0.3], [r * 0.36, v + h * 0.32], [0, v + h]], (j) => (j === 0 ? trim : j === 2 ? gold : K.roof), 8); shtFine(s, () => shtRings(F, t, o, [[r * 0.98, v - 0.04], [r * 1.18, v - 0.02]], () => shade(trim, 0.6), 8)); };
  if (kind === 0) {
    const u = [0, 0.2, 0.37, 0.63, 0.8, 1].map((v) => v * w), n = [low(up - 3), low(up - 1), up + 1, low(up - 1), low(up - 3)], S: ShtSeg[] = n.map((m, i) => ({ t0: u[i], t1: u[i + 1], n: m, o: [0, -0.02, 0.2, -0.02, 0][i] })); shtRow(K, y1, S, fh, () => shtPiped(K, { p: 1.75 }), (P, y, i) => { flat(P, y); if (i === 2) spire((P[0] + P[1]) / 2, -Math.min(d * 0.35, 4), Math.min(1.7, w * 0.1), y + 0.03, 6.5); });
  } else if (kind === 1) {
    const k = w > 18 ? 4 : 3, e = w / (k + 0.6), S: ShtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: i ? e * (i + 0.6) : 0, t1: i === k - 1 ? w : e * (i + 1.6), n: low(up + 1 - i * (up > 6 ? 2 : 1) - (i ? 1 : 0)) })); shtRow(K, y1, S, fh, () => shtPiped(K, { p: 1.9, rise: (v) => 1.7 - 1.3 * v }), (P, y, i) => { flat(P, y); if (!i) { const Q = shtGrow([P[0], P[1], -Math.min(K.d - 0.6, 6), P[3]], -0.8), v = shtGlow(K, Q, y + 0.03, 2.6, trim, 0.2); shtHip(K, Q, v + 0.01, 2.6, K.roof, { eave: 0.12, trim: gold }); shtVane(K, (Q[0] + Q[1]) / 2, (Q[2] + Q[3]) / 2, v + 2.7, 3); } });
  } else if (kind === 2) {
    const y = shtMass(K, A, y1, up, fh, c, shtPiped(K, { p: 2, out: 0.42, rise: (u) => 0.8 + 3.6 * Math.sin(Math.PI * u) })), x = w * 0.24, Q: ShtR = [x, w - x, -Math.min(5, d * 0.4), -0.55]; flat(A, y); const v = shtGlow(K, Q, y + 0.03, 2.3, trim, 0.16); shtBox(F, [w * 0.36, w * 0.64, Q[2] + 0.4, Q[3] - 0.3], v + 0.002, v + 1.3, c); shtLamp(K, w / 2, (Q[2] + Q[3]) / 2, v + 1.302, 0.8, 1.8);
  } else if (kind === 3) {
    const x = shtClamp(w * 0.29, 3.4, 8), n = low(up - 3), S: ShtSeg[] = [{ t0: 0, t1: x, n: up + 1 }, { t0: x, t1: w - x, n, o: -0.8 }, { t0: w - x, t1: w, n: up }]; shtRow(K, y1, S, fh, (i) => (i === 1 ? shtGreat(K, { h: Math.min(n, 4), pitch: 2.8, ring: gold, most: 1.6, win: SHT_STONE, share: 0.9 }) : shtPiped(K, { p: 1.7, rise: (u) => 0.5 + 1.9 * Math.sin(Math.PI * u) })), (P, y, i) => { flat(P, y); if (i === 1) return; const m = (P[0] + P[1]) / 2, r = Math.min(1.5, x * 0.24), o = -Math.min(3.4, d * 0.3); shtRings(F, m, o, [[r, y + 0.03], [r, y + 2.7]], () => SHT_AMBER, 8, () => true); shtRings(F, m, o, [[r, y + 2.65], [r * 1.15, y + 2.66], [r * 1.05, y + 3.3], [r * 0.6, y + 4], [0, y + 4.3]], (j) => (j > 1 ? K.roof : trim), 8); shtVane(K, m, o, y + 4.2, 2.4); });
  } else if (kind === 4) {
    const n = [low(Math.round(up * 0.55)), 0, 0]; n[1] = Math.max(1, Math.round((up - n[0]) * 0.6)); n[2] = Math.max(1, up - n[0] - n[1]); let y = y1, P: ShtR = A; n.forEach((m, i) => { if (i) P = [w * 0.13 * i, w - w * 0.13 * i, -K.d + 0.7 * i, -0.95 * i]; const v = shtMass(K, P, y + (i ? 0.012 : 0), m, fh, c, shtPiped(K, { p: 1.9 - 0.15 * i, out: 0.34 }), { l: y, r: y, seed: i * 9 }); flat(P, v); y = v + 0.03; });
    spire(w / 2, (P[2] + P[3]) / 2, Math.min(1.9, w * 0.11), y, 7.5);
  } else if (kind === 5) {
    const r = shtClamp(w * 0.19, 2.1, 3.8), t = w / 2, o = shtOver(K, r, 0.75) - r * SHT_FACE, n = low(up - 2), y = shtMass(K, [0, t, -K.d, 0], y1, n, fh, c, shtPiped(K, { p: 1.9 })), S: ShtR = [t, w, -K.d + 0.045, -0.045]; shtMass(K, S, y1, n, fh, c, shtPiped(K, { p: 1.9 }), { seed: 9 }); flat([0, t, -K.d, 0], y); flat(S, y); const v = shtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, c, [y, y, 0, 0, 0.55], SHT_STONE);
    shtEach(6, (i) => { const f = Math.PI * (i - 0.5) / 4, [X, Z] = sbPt(F, t + Math.cos(f) * r, o + Math.sin(f) * r), h = v + 1.5 - y1; s.tubeSeg(X, y1 + 0.03 + h / 2, Z, 0.24, h, shade(c, 1.08), 5); });   // (pipes at its corners)
    shtRings(F, t, o, [[r * 1.1, v + 0.012], [r * 1.1, v + 0.4], [r * 0.82, v + 0.41]], () => trim, 8); shtRings(F, t, o, [[r * 0.8, v + 0.41], [r * 0.8, v + 2.7]], () => SHT_AMBER, 8, () => true); shtRings(F, t, o, [[r * 0.8, v + 2.67], [r * 0.92, v + 2.68], [r * 0.92, v + 3], [r * 0.72, v + 3 + r * 0.42], [r * 0.4, v + 3 + r * 0.7], [0.1, v + 3 + r * 1.9]], (j) => (j > 1 ? K.roof : gold), 8);
  } else if (kind === 6) {
    const k = w > 19 ? 4 : 3, p = w / k, S: ShtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: p * i, t1: p * (i + 1), n: low(up - (up > 6 ? 2 : 1) * i) })); shtRow(K, y1, S, fh, () => shtPiped(K, { p: 1.8, rise: () => 0.02, win: SHT_STONE }), (P, y, i) => { const h = p * 0.42, Q: ShtR = [P[0] + (i ? 0.02 : 0), P[1] - 0.02, P[2], P[3]]; shtCross(K, Q, y, h, { shape: "arc", side: 0, eave: 0.4, end: gold, trim, rake: 0.4 }); const m = (P[0] + P[1]) / 2, r = p * 0.24, o = P[3] + 0.44; shtTri(F, [m - r, o, y + 0.6], [m + r, o, y + 0.6], [m + r * 0.7, o, y + 0.6 + r * 0.7], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtTri(F, [m - r, o, y + 0.6], [m + r * 0.7, o, y + 0.6 + r * 0.7], [m, o, y + 0.6 + r], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtTri(F, [m - r, o, y + 0.6], [m, o, y + 0.6 + r], [m - r * 0.7, o, y + 0.6 + r * 0.7], [0, 1, 0], SHT_AMBER, SHT_LAMP); if (!i) shtLamp(K, m, -1.6, y + h + 0.1, 0.62); });
  } else {
    const p = w / 3, S: ShtSeg[] = [0, 1, 2].map((i) => ({ t0: p * i, t1: p * (i + 1), n: i === 1 ? up : low(up - 1) })); shtRow(K, y1, S, fh, () => shtPiped(K, { p: 1.5, rise: (u) => 0.4 + Math.min(p * 0.5, 4) * (1 - Math.abs(2 * u - 1)) }), (P, y, i) => { flat(P, y); const m = (P[0] + P[1]) / 2, B: ShtR = [P[0] + p * 0.2, P[1] - p * 0.2, -Math.min(4.6, d * 0.4), -0.5], h = i === 1 ? 6.4 : 4.4; const v = shtGlow(K, B, y + 0.03, 1.7, trim, 0), E = shtFit(K, shtGrow(B, 0.12)); shtFine(s, () => shtLid(F, E, v - 0.21, trim, -1)); shtFrus(F, E, v - 0.21, [m, m, (B[2] + B[3]) / 2, (B[2] + B[3]) / 2], v + h, K.roof); shtVane(K, m, (B[2] + B[3]) / 2, v + h - 0.1, 1.6); });
  }
};

// ---- 1952 to 1980: redwood offices -----------------------------------------------------------------------------------------
// Low offices in bare timber, sheltered by a roof at every floor. Its model picks floors that draw in under a pagoda's eaves; garden terraces; two wings hung on a stone tower; a great low gable with its beams
// out in the rain; a lit glass hall between two wings; a butterfly roof on struts; or a row of slanted roofs beside a stone tower.
export const shtRedwood: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), stone = K.mat === "stone", c = stone ? lerpColor(b.accent, 0x7a5240, 0.75) : K.wall, rock = stone ? K.wall : lerpColor(0x9a948a, b.wall, 0.12), wood = K.wood, up = b.floors - 1, fh = 3.2 + 0.12 * M(2), A: ShtR = [0, w, -K.d, 0], out = Math.min(1, F.high - 0.06);
  const y1 = shtGround(K, { gh: 4.1, c: rock, mat: "stone", win: SHT_PLATE, cols: shtCols(w, { win: SHT_PLATE, pitch: 4 }), pc: rock, post: "granite", band: b.shop ? K.dark : rock }), glass = shtBands(K, { mat: "board", m: 0.45, pier: 2.9, pc: wood, sill: 0.75 }), slab = lerpColor(wood, K.dark, 0.35);
  const eaves = (P: ShtR, y: number, n: number, e = out) => { for (let f = 1; f <= n; f++) { shtEave(K, P, y + f * fh - 0.16, e, f % 2 ? slab : shade(slab, 1.12)); } shtKnees(shtSide(K, P, 0), shtSpread(P[1] - P[0], 2.9, 0.4), y + n * fh - 0.17, 0.9, e * 0.85, wood); };
  if (kind === 0) {
    let y = y1; const e = Math.min(0.75, d * 0.3 / up); let P: ShtR = A; shtEave(K, A, y1 - 0.02, out, slab, 0.26); shtEach(up, (f) => { P = [Math.min(w * 0.3, e * f), w - Math.min(w * 0.3, e * f), -K.d + e * f * 0.6, -e * f - 0.02]; const v = shtMass(K, P, y + (f ? 0.09 : 0.245), 1, fh - (f ? 0 : 0.2), c, glass, { l: y, r: y, seed: f * 5 }); shtEave(K, P, v - 0.16, Math.min(1.15, F.high - 0.06 - P[3]), f % 2 ? slab : shade(slab, 1.12), 0.24); y = v; });
    shtHip(K, P, y + 0.085, 2.4, K.roof, { eave: Math.min(1.25, F.high - 0.1 - P[3]), trim: K.white }); shtLamp(K, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, y + 2.4, 0.75, 1.4);
  } else if (kind === 1) {
    let y = y1; const e = Math.min(1.7, d * 0.5 / Math.max(1, up)); shtEach(up, (f) => { const P: ShtR = [0, w, -K.d, -e * f - 0.5], v = shtMass(K, P, y + 0.004, 1, fh - 0.004, c, glass, { seed: f * 5 }); if (f) shtLid(F, [0, w, P[3], P[3] + e], y + 0.02, lerpColor(wood, 0xc8b090, 0.4)); else shtLid(F, [0, w, -0.5, 0], y1 + 0.014, rock); shtGreen(K, [0.12, w - 0.12, P[3] + e - 0.62 - (f ? 0 : e - 0.5), P[3] + e - 0.08 - (f ? 0 : e - 0.5)], y + 0.015, 0.75); y = v; });
    const P: ShtR = [0, w, -K.d, -e * (up - 1) - 0.5]; shtEave(K, P, y, 1.1, slab, 0.3); const x = Math.min(3.4, w * 0.24), t = w * (0.2 + 0.4 * M(5)); shtBox(F, [t, t + x, -K.d + 0.6, P[3] - 0.7], y + 0.301, y + 2.9, rock, "fblr"); shtHip(K, [t, t + x, -K.d + 0.6, P[3] - 0.7], y + 2.9, 1.3, K.roof, { eave: 0.5, trim: slab }); sbQ(F, t + 0.4, t + x - 0.4, P[3] - 0.67, y + 0.7, y + 2.6, SHT_PANE, SHT_LAMP);
  } else if (kind === 2) {
    const tw = shtClamp(w * 0.18, 2.4, 4), t = w * (0.4 + 0.12 * M(5)), T: ShtR = [t, t + tw, -K.d + 0.5, Math.min(0.3, F.high - 0.3)], n = Math.max(1, up - 1), L: ShtR = [0, t + 0.05, -K.d, -0.4], R: ShtR = [t + tw - 0.05, w, -K.d + 0.05, -0.02], ya = shtMass(K, L, y1, up, fh, c, glass), yb = shtMass(K, R, y1, n, fh, c, glass, { seed: 11 }); shtLid(F, [0, t, -0.4, 0], y1 + 0.012, rock);
    eaves([0, t - out - 0.02, L[2], L[3]], y1, up); eaves([t + tw + out + 0.02, w, R[2], R[3]], y1, n, Math.min(out, 0.8)); const z = ya + 3.4; shtMass(K, T, y1, 1, z - y1, rock, (S, a, _n, h, col) => { shtCover(S, 0, S.L, a, a + h, col, "stone"); if (S.which) return; sbQ(S, S.L * 0.36, S.L * 0.64, 0.03, a + 0.3, a + h - 0.5, SHT_PANE, SHT_LAMP); shtFine(s, () => { for (let v = a + 1.6; v < a + h - 0.6; v += 1.6) sbQ(S, S.L * 0.36, S.L * 0.64, 0.05, v, v + 0.12, wood); }); }, { l: y1, r: y1, seed: 40 });
    shtPrism(K, shtOutline("gable", T[0] - 0.4, T[1] + 0.4, z, tw * 0.5, 0.06), T[2] - 0.2, T[3] + 0.4, { c: K.roof, trim: slab, end: wood, rake: 0.2 }); shtLid(F, [L[0], t, L[2], L[3]], ya + 0.09, K.roof); shtLid(F, [t + tw, w, R[2], R[3]], yb + 0.09, K.roof);
  } else if (kind === 3) {
    const n = Math.max(1, up - 1), y = shtMass(K, A, y1, n, fh, c, glass), h = Math.min(w * 0.3, fh + 3.2), e = Math.min(1.1, F.high - 0.05); if (n > 1) eaves(A, y1, n - 1, out * 0.8); const O = shtOutline("gable", shtFit(K, A)[0] + 0.01, shtFit(K, A)[1] - 0.01, y, h, 0.38 + 0.24 * Mi(5, 2)), ridge = O.reduce((p, q) => (q[1] > p[1] ? q : p)); shtPrism(K, O, -K.d, e, { c: K.roof, trim: slab, end: c, rake: 0.36 });
    const top = (t: number) => { let v = y; for (let i = 0; i + 1 < O.length; i++) if (t >= O[i][0] && t <= O[i + 1][0] && O[i + 1][0] > O[i][0]) v = O[i][1] + (O[i + 1][1] - O[i][1]) * (t - O[i][0]) / (O[i + 1][0] - O[i][0]); return v; }, k = sbRound(w / 2.4, 4, 9);
    shtEach(k, (i) => { const a = w * 0.08 + w * 0.84 * i / k + 0.07, z = w * 0.08 + w * 0.84 * (i + 1) / k - 0.07, lo = y + 0.35, o = e + 0.045, [ya, yz] = [top(a) - 0.85, top(z) - 0.85]; if (Math.min(ya, yz) < lo + 0.15) return; shtQuad(F, [a, o, lo], [z, o, lo], [z, o, yz], [a, o, ya], [0, 1, 0], SHT_PANE, SHT_LAMP); });
    shtStick(F, [ridge[0], y - 0.1], [ridge[0], ridge[1] - 0.2], 0.34, e + 0.13, wood, e); shtKnees(F, shtSpread(w, 3.6, 0.5), y - 0.02, 1.3, e * 0.9, wood); shtChimney(K, w * (ridge[0] < w / 2 ? 0.78 : 0.22), -d * 0.5, y + 1, y + h + 1.7, rock, 1.7);
  } else if (kind === 4) {
    const g = shtClamp(w * 0.24, 2.8, 6.5), t = (w - g) / 2, n = Math.max(1, up - 1), L: ShtR = [0, t, -K.d, -0.3], R: ShtR = [t + g, w, -K.d + 0.05, -0.34], B: ShtR = [t, t + g, -K.d + 0.1, -0.02], y = y1 + n * fh, z = y + 1.4; shtLid(F, [0, w, -0.34, 0], y1 + 0.012, rock); shtMass(K, L, y1, n, fh, c, glass); shtMass(K, R, y1, n, fh, c, glass, { seed: 9 }); const e = Math.min(out, F.high + 0.24);
    for (const [P, k] of [[[0, t - e - 0.03, L[2], L[3]], 0], [[t + g + e + 0.03, w, R[2], R[3]], 1]] as [ShtR, number][]) { if (P[1] - P[0] > 0.4) { eaves(P, y1, n - 1, e); const Q: ShtR = k ? [t + g + 0.02, w, P[2], P[3]] : [0, t - 0.02, P[2], P[3]]; shtPrism(K, shtOutline("gable", k ? Q[0] : shtFit(K, Q)[0], k ? shtFit(K, Q)[1] : Q[1], y, Math.min(3, t * 0.4), k ? 0.95 : 0.05), Q[2], Math.min(0.5, F.high - 0.1), { c: K.roof, trim: slab, end: c, rake: 0.24 }); } }
    shtMass(K, B, y1, 1, z - y1, wood, (S, a, _n, h, col) => { shtCover(S, 0, S.L, a, a + h, col, "plain"); if (S.which) return; const k = sbRound(S.L / 1.5, 2, 4); shtEach(k, (i) => sbQ(S, 0.2 + (S.L - 0.4) * i / k + 0.07, 0.2 + (S.L - 0.4) * (i + 1) / k - 0.07, 0.03, a + 0.15, a + h - 0.1, SHT_PANE, SHT_LAMP)); shtFine(s, () => { for (let v = a + fh; v < a + h - 0.5; v += fh) sbQ(S, 0.1, S.L - 0.1, 0.06, v - 0.2, v + 0.12, wood); }); }, { l: y, r: y });
    const P = shtOutline("gable", t - 0.2, t + g + 0.2, z, g * 0.62); shtPrism(K, P, -K.d + 0.1, Math.min(0.7, F.high - 0.05), { c: K.roof, trim: slab, end: wood, rake: 0.28 }); const o = Math.min(0.7, F.high - 0.05) + 0.045; shtTri(F, [t + 0.7, o, z + 0.4], [t + g - 0.7, o, z + 0.4], [w / 2, o, z + SHT_EAVE + g * 0.62 - 0.7], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtFine(s, () => shtStick(F, [w / 2, z + 0.1], [w / 2, z + g * 0.62], 0.2, o + 0.06, wood, o));
  } else if (kind === 5) {
    const n = up, y = shtMass(K, A, y1, n, fh, c, glass), v = w * (0.42 + 0.16 * M(5)), l = Math.min(3.4, w * 0.16), r = l * 0.8, e = Math.min(1, F.high - 0.05), E = shtFit(K, A); eaves(A, y1, n - 1, out * 0.75); shtLid(F, A, y + 0.004, K.roof);
    // (Two wings fall to a gutter at v, over a strip of glass.)
    const roof = (t0: number, y0: number, t2: number, y2: number, th: number) => { const m = Math.sign(y2 - y0); sbSlope(F, [t0, e, y0 + th], [t2, e, y2 + th], [t2, -K.d, y2 + th], [t0, -K.d, y0 + th], [-m, 0, 3], K.roof); sbSlope(F, [t0, e, y0], [t2, e, y2], [t2, -K.d, y2], [t0, -K.d, y0], [m, 0, -3], wood); sbSlope(F, [t0, e, y0], [t2, e, y2], [t2, e, y2 + th], [t0, e, y0 + th], [0, 1, 0], slab); sbSlope(F, [t0, -K.d, y0], [t2, -K.d, y2], [t2, -K.d, y2 + th], [t0, -K.d, y0 + th], [0, -1, 0], slab); const hi = y0 > y2 ? [t0, y0, -1] : [t2, y2, 1]; sbWall(F, hi[0], -K.d, hi[0], e, hi[2], 0, hi[1], hi[1] + th, slab); };
    const g0 = y + 0.5; roof(E[0], g0 + l, v, g0, 0.32); roof(v, g0, E[1], g0 + r, 0.32); for (const [t0, a, t2, z] of [[0.05, g0 + l, v, g0], [v, g0, w - 0.05, g0 + r]]) { shtQuad(F, [t0, -0.03, y], [t2, -0.03, y], [t2, -0.03, z], [t0, -0.03, a], [0, 1, 0], SHT_PANE, SHT_LAMP); sbSlope(F, [t0, -K.d + 0.4, y], [t2, -K.d + 0.4, y], [t2, -K.d + 0.4, z], [t0, -K.d + 0.4, a], [0, -1, 0], c); }
    for (const [t, h, k] of [[0.06, l, -1], [w - 0.06, r, 1]]) sbWall(F, t, -K.d + 0.4, t, -0.03, k, 0, y, g0 + h, c); shtFine(s, () => { const j = sbRound(w / 2.4, 3, 9); for (let i = 1; i < j; i++) { const t = w * i / j, h = t < v ? g0 + l * (1 - t / v) : g0 + r * (t - v) / (w - v); sbQ(F, t - 0.08, t + 0.08, 0.02, y, h, wood); } }); shtKnees(F, shtSpread(w, 4, 0.5), y + 0.3, 1.5, e * 0.85, wood);
    shtChimney(K, v, -d * 0.55, y, g0 + l + 1.6, rock, 1.8);
  } else {
    const tw = shtClamp(w * 0.2, 2.6, 4.4), a = shtEdge(K), T: ShtR = [a, a + tw, -tw - 1, Math.min(0.2, F.high - 0.2)], n = Math.max(1, up - 1), y = shtMass(K, A, y1, n, fh, c, shtBands(K, { mat: "board", m: 0.45, pier: 2.9, pc: wood, sill: 0.75 })), x0 = a + tw + 0.03, k = sbRound((w - x0) / 5, 1, 5), p = (w - x0) / k, h = Math.min(3.6, p * 0.62), e = Math.min(0.8, F.high - 0.1); shtLid(F, A, y + 0.004, K.roof); if (n > 1) eaves([x0 + out, w, A[2], 0], y1, n - 1, out * 0.75);
    shtEach(k, (i) => { const t0 = x0 + p * i + 0.01, t1 = x0 + p * (i + 1) - 0.01, o = e - 0.04 * (i % 2); shtPrism(K, shtOutline("gable", t0, t1, y + 0.01, h, 0.06), -K.d + 0.04 * (i % 2), o, { c: K.roof, trim: slab, end: i % 2 ? c : shade(c, 1.14), rake: 0.26 }); shtTri(F, [t0 + 0.5, o + 0.045, y + 0.5], [t1 - p * 0.3, o + 0.045, y + 0.5], [t0 + 0.5, o + 0.045, y + h * 0.62], [0, 1, 0], SHT_AMBER, SHT_LAMP); });
    const z = y1 + (up + 1) * fh; shtMass(K, T, y1, 1, z - y1, rock, (S, q, _n, hh, col) => { shtCover(S, 0, S.L, q, q + hh, col, "stone"); if (!S.which) shtEach(up, (f) => sbQ(S, S.L * 0.62, S.L * 0.8, 0.03, q + f * fh + 0.6, q + f * fh + 2.6, SHT_PANE, SHT_LAMP)); }, { l: y, r: y, seed: 40 }); shtLid(F, T, z + 0.004, shade(rock, 0.9)); const v = shtGlow(K, shtGrow(T, -0.35), z + 0.01, 1.7, wood, 0); shtHip(K, T, v - 0.22, 1.6, K.roof, { eave: 0.3, trim: slab }); shtFine(s, () => shtLid(F, T, y1 + 0.012, shade(rock, 0.5), -1));
  }
};

// ---- 1968 to 1996: cliff terraces -------------------------------------------------------------------------------------------
// Flats and offices shaped like the headland, with a garden on every step. Its model picks steps down along the street; a row of round bays of uneven heights; slanted bays under slanted roofs; a stepped
// pyramid; two stepped towers either side of a low hall; floors that draw back between sloping side walls; or a corner tower of round balconies.
export const shtCliff: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.05 + 0.1 * M(2), A: ShtR = [0, w, -K.d, 0], wood = K.wood, pale = lerpColor(c, 0xf6eedc, 0.5), base = lerpColor(c, K.dark, 0.3), rail = M(3) < 0.5 ? pale : wood;
  const y1 = shtGround(K, { gh: 4.2, c: base, mat: K.mat, win: SHT_PLATE, cols: shtCols(w, { win: SHT_PLATE, pitch: 4 }), pc: base, band: base }), low = (n: number) => Math.max(1, n), glass = shtBands(K, { mat: "plain", m: 0.5, pier: 3.4, pc: pale, sill: 0.7 });
  // Balconies across t0..t1 before a wall at `back`, one to a storey from the storey f0 up.
  const decks = (t0: number, t1: number, back: number, front: number, n: number, f0 = 0) => { for (let f = f0; f < n; f++) { const y = y1 + f * fh, P: ShtR = [t0, t1, back - 0.02, front]; shtBox(F, P, y - (f ? 0.18 : -0.015), y + 0.9, f % 2 ? shade(rail, 0.93) : rail, "f"); shtFine(s, () => { shtBox(F, P, y - (f ? 0.18 : -0.015), y + 0.9, f % 2 ? shade(rail, 0.93) : rail, "lr"); if (f) { shtLid(F, [t0, t1, back, front - 0.1], y + 0.02, shade(rail, 0.7)); shtWarm(F, [t0 + 0.02, t1 - 0.02, back + 0.03, front - 0.02], y - 0.175); } sbWall(F, t0, front - 0.1, t1, front - 0.1, 0, -1, y + 0.02, y + 0.9, shade(rail, 0.75)); for (const [t, k] of [[t0 + 0.02, 1], [t1 - 0.02, -1]]) sbWall(F, t, back, t, front - 0.1, k, 0, y + 0.02, y + 0.9, shade(rail, 0.8)); sbFlat(F, t0, t1, front - 0.1, front - 0.004, y + 0.9, shade(rail, 1.1)); }); } };
  const garden = (P: ShtR, y: number) => { shtFlat(K, P, y, 0.7, pale, pale); shtGreen(K, [P[0] + 0.4, P[1] - 0.4, P[3] - 1.2, P[3] - 0.36], y + 0.03, 1.05); };
  if (kind === 0) {
    const k = w > 24 ? 5 : w > 16 ? 4 : 3, p = w / k, S: ShtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: p * i, t1: p * (i + 1), n: low(up - i * (up > 6 ? 2 : 1)), o: i % 2 ? -0.02 : -0.9, c: i % 2 ? pale : c })); shtRow(K, y1, S, fh, () => glass, (P, y, i) => { garden(P, y); if (!(i % 2)) decks(P[0] + 0.05, P[1] - 0.05, P[3], Math.min(0.1, F.high - 0.1), S[i].n, 1); if (!i) { const Q: ShtR = [P[0] + p * 0.2, P[1] - p * 0.2, -Math.min(5, d * 0.45), -1.9], v = shtGlow(K, Q, y + 0.03, 2, wood, 0.3); shtPrism(K, shtOutline("gable", Q[0] - 0.1, Q[1] + 0.1, v + 0.002, 1.6, 0.06), Q[2], Q[3] + 0.2, { trim: pale, end: wood, rake: 0.2 }); } });
  } else if (kind === 1) {
    const k = sbRound(w / 6, 2, 5), p = w / k, r = Math.min(p * 0.42, 2.7), o = Math.min(0.8, F.high - 0.08) - r * SHT_FACE, top = Mi(5, k), n = Array.from({ length: k }, (_, i) => low(up - Math.abs(i - top))), S: ShtSeg[] = n.map((m, i) => ({ t0: p * i, t1: p * (i + 1), n: m, o: -0.3 })); shtRow(K, y1, S, fh, () => shtWalls(K, { win: SHT_WIDE, pitch: 90 }), (P, y, i) => {
      shtFlat(K, P, y, 0.6, c, pale); const t = (P[0] + P[1]) / 2, v = shtTurret(K, t, o, r, y1 + 0.02, n[i], fh, i % 2 ? pale : c, [y, y, -0.3], SHT_WIDE, false); shtFine(s, () => { for (let f = 1; f < n[i]; f += 2) shtRings(F, t, o, [[r + 0.09, y1 + f * fh - 0.16], [r + 0.09, y1 + f * fh + 0.72]], () => rail, 8); }); shtRings(F, t, o, [[r + 0.1, v - 0.1], [r + 0.1, v + 0.75], [r - 0.12, v + 0.76]], () => pale, 8); shtFine(s, () => shtRings(F, t, o, [[r - 0.12, v + 0.76], [r - 0.12, v + 0.05]], () => shade(pale, 0.7), 8)); shtRings(F, t, o, [[r - 0.1, v + 0.04], [0, v + 0.05]], () => 0x5f7f4c, 8); });
    const t = p * (top + 0.5); shtLamp(K, t, o - r - 1.2, y1 + n[top] * fh + 0.025, 0.95, 2.4);
  } else if (kind === 2) {
    const k = sbRound(w / 4.6, 3, 7), p = w / k, e = Math.min(1.05, F.high - 0.05), up2 = M(5) < 0.5, n = Array.from({ length: k }, (_, i) => low(up - Math.floor((up2 ? i : k - 1 - i) * Math.min(1, up / 2 / k) + 0.01))), S: ShtSeg[] = n.map((m, i) => ({ t0: p * i, t1: p * (i + 1), n: m })); shtRow(K, y1, S, fh, () => (H, a, m, h, col) => { shtCover(H, 0, H.L, a, a + m * h, col, "plain"); if (H.which) shtWalls(K, { win: SHT_LOW, pitch: 3.5, mat: "plain" })(H, a, m, h, col, 3); }, (P, y, i) => {
      // (Each bay is a wedge that turns its glass to the headland.)
      const t0 = P[0] + 0.06, t1 = P[1] - 0.5, o = P[3], lift = 2.6; shtShard(K, [[t0, o - 0.02], [t0 + 0.02, o + e * 0.12], [t1, o + e - 0.05], [t1 + 0.02, o - 0.02]], y1 + 0.02, [y + 0.3, y + 0.3, y + 0.5, y + 0.5], fh, i % 2 ? pale : c, { seed: i * 3, roof: pale }); const Q: ShtR = [P[0] + (i ? 0.02 : 0), P[1] - 0.02, P[2], o - 0.06]; shtPrism(K, shtOutline("gable", Q[0], Q[1], y + 0.006, lift - 0.5 * (i % 2), 0.94), Q[2], Q[3], { trim: pale, end: i % 2 ? pale : c, rake: 0.2 }); });
    const i = up2 ? 0 : k - 1; shtLamp(K, p * (i + 0.5), -d * 0.4, y1 + n[i] * fh + 1.2, 0.8, 2.1);
  } else if (kind === 3) {
    const k = Math.min(up, 5), per = up / k; let y = y1, f0 = 0; let P: ShtR = A; shtEach(k, (i) => { const f1 = Math.round(per * (i + 1)), x = w * 0.075 * i; P = [x, w - x, -K.d + 0.5 * i, -0.75 * i]; const v = shtMass(K, P, y + (i ? 0.01 : 0), f1 - f0, fh, i % 2 ? pale : c, glass, { l: y, r: y, seed: i * 7 }); garden(P, v); y = v + 0.03; f0 = f1; });
    const Q = shtGrow(P, -Math.min(1.5, (P[1] - P[0]) * 0.18)), v = shtGlow(K, Q, y, 2.2, wood, 0.4); shtFrus(F, shtGrow(Q, 0.3), v, shtScale(Q, 0.04), v + 3.2, K.roof);
  } else if (kind === 4) {
    const x = shtClamp(w * 0.36, 4, 11), n0 = low(Math.min(2, up - 2)), q = x / 2, S: ShtSeg[] = [{ t0: 0, t1: q, n: up, c }, { t0: q, t1: x, n: low(up - 2), o: -0.8, c: pale }, { t0: x, t1: w - x, n: n0, o: -0.3, c: base }, { t0: w - x, t1: w - q, n: low(up - 3), o: -0.8, c: pale }, { t0: w - q, t1: w, n: low(up - 1), c }]; shtRow(K, y1, S, fh, (i) => (i === 2 ? shtGreat(K, { h: n0, pitch: 3.2, flat: 0.02, ring: wood, most: 2.4 }) : glass), (P, y, i) => { garden(P, y); if (i === 1 || i === 3) decks(P[0] + 0.05, P[1] - 0.05, P[3], 0.06, S[i].n, 1); if (i === 0 || i === 4) { const Q: ShtR = [P[0] + q * 0.16, P[1] - q * 0.16, -Math.min(4.6, d * 0.4), -1.5], v = shtGlow(K, Q, y + 0.03, 1.9, wood, 0); shtPrism(K, shtOutline("gable", Q[0] - 0.12, Q[1] + 0.12, v - 0.218, 1.9, i ? 0.92 : 0.08), Q[2], Q[3] + 0.2, { trim: pale, end: wood, rake: 0.2 }); } });
  } else if (kind === 5) {
    const e = Math.min(1.05, (d * 0.5) / Math.max(1, up)), fin = 0.34, m = w > 17 ? 1 : 0, ts = m ? [0, w / 2 - fin / 2, w - fin] : [0, w - fin], y = y1 + up * fh; shtEach(up, (f) => { const P: ShtR = [0.08, w - 0.08, -K.d, -e * f - 0.7]; shtMass(K, P, y1 + f * fh + (f ? 0.004 : 0), 1, fh - 0.004, f % 2 ? pale : c, glass, { l: undefined, r: undefined, seed: f * 5 }); if (f) shtLid(F, [0.08, w - 0.08, P[3], P[3] + e], y1 + f * fh + 0.02, lerpColor(wood, 0xc8b090, 0.4)); shtGreen(K, [fin + 0.03, w - fin - 0.03, P[3] + (f ? e : 0.62) - 0.5, P[3] + (f ? e : 0.62) - 0.03], y1 + f * fh + 0.022, 0.85); });
    shtLid(F, [0, w, -0.7, 0], y1 + 0.012, base); shtLid(F, [0.08, w - 0.08, -K.d + 0.03, -e * (up - 1) - 0.7], y + 0.004, K.roof);
    for (const t of ts) { const a = t < 0.01 ? (K.fl[0] === "street" ? -0.1 : 0) : t, z = t > w - 0.4 ? (K.fl[1] === "street" ? w + 0.1 : w) : t + fin, o1 = 0.05, o2 = -e * (up - 1) - 0.6, V: SbP3[] = [[a, o1, y1 + 0.02], [a, o1, y1 + 1.5], [a, o2, y + 1.3], [a, -K.d + 0.02, y + 1.3], [a, -K.d + 0.02, y1 + 0.02]]; for (const [x, h] of [[a, -1], [z, 1]]) { const P = V.map((v): SbP3 => [x, v[1], v[2]]); sbTri(F, P[0], P[1], P[2], [h, 0, 0], shade(pale, 0.95)); sbSlope(F, P[0], P[2], P[3], P[4], [h, 0, 0], shade(pale, 0.95)); } for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) sbSlope(F, V[i], [z, V[i][1], V[i][2]], [z, V[j][1], V[j][2]], V[j], [0, i === 2 ? 0 : 1, i ? 1 : 0], pale); sbWall(F, a, -K.d + 0.02, z, -K.d + 0.02, 0, -1, y1 + 0.02, y + 1.3, pale);
      const end = t === ts[0] ? 0 : t === ts[ts.length - 1] ? 1 : -1; if (end >= 0 && K.fl[end] !== "party") { const x = end ? z + 0.026 : a - 0.026, room = K.d + o2 - 0.4, n = sbRound(room / 2.6, 1, 3); shtEach(n, (i) => { const m = -K.d + 0.3 + room * (i + 0.5) / n; sbWall(F, x, m - 0.7, x, m + 0.7, end ? 1 : -1, 0, y1 + 0.03, y, pale, SHT_LOW.tile, K.cell + i + SHT_LOW.x0 / 128, (SHT_LOW.x1 - SHT_LOW.x0) / 128, 0, up); }); } }
    const Q: ShtR = [w * 0.3, w * 0.7, -K.d + 0.5, -e * (up - 1) - 1.8], v = shtGlow(K, Q, y + 0.006, 2.3, wood, 0.4); shtLamp(K, w / 2, (Q[2] + Q[3]) / 2, v + 0.001, 0.7, 1.5);
  } else {
    const r = shtClamp(w * 0.2, 2, 3.6), over = shtOver(K, r, 0.7), o = over - r * SHT_FACE, t = shtSet(K, 0, r), a = t + r * SHT_FACE + 0.05, n = low(up - 2), { y, P } = shtTurned(K, y1, n, fh, c, -0.5, [[0, t, o, r]], (_, behind) => (behind ? shtWalls(K, { win: SHT_LOW, pitch: 3.4, at: [], cut: [r, r] }) : glass)); garden(P[0], y); shtLid(F, [0, w, -0.5, 0], y1 + 0.012, base); decks(a + r * 0.12, w - 0.06, -0.5, Math.min(0.55, F.high - 0.1), n, 1);
    const v = shtTurret(K, t, o, r * 0.9, y1 + 0.02, up + 1, fh, pale, shtBy(K, 0, y, -0.5), SHT_WIDE, false); for (let f = 1; f <= up + 1; f++) { const z = y1 + f * fh; shtRings(F, t, o, [[r * 1.08, z - 0.2], [r * 1.08, z + (f > up ? 0.25 : 0.62)]], () => (f % 2 ? rail : shade(rail, 0.93)), 8); shtFine(s, () => shtRings(F, t, o, [[r * 0.88, z - 0.19], [r * 1.08, z - 0.2]], () => shade(rail, 0.6), 8)); if (f <= up) shtFine(s, () => shtRings(F, t, o, [[r * 1.078, z + 0.62], [r * 1.078, z - 0.12], [r * 0.9, z - 0.11]], () => shade(rail, 0.75), 8)); if (f > up) shtRings(F, t, o, [[r * 1.08, z + 0.25], [0, z + 0.26]], () => K.roof, 8); } shtRings(F, t, o, [[r * 0.5, v + 0.26], [r * 0.5, v + 2.2]], () => SHT_AMBER, 8, () => true); shtRings(F, t, o, [[r * 0.5, v + 2.17], [r * 0.8, v + 2.18], [r * 0.8, v + 2.4], [0, v + 2.4 + r * 0.7]], (j) => (j > 1 ? K.roof : j ? pale : wood), 8); shtVane(K, t, o, v + 2.3 + r * 0.7, 1.8);
  }
};

// ---- 1994 to 2023: fog glass -------------------------------------------------------------------------------------------------
// Offices of pale glass over a dark base, each with a lit tip. Its model picks two sails that lean on each other; a cut crystal; a front folded like paper; a stack of shifted boxes; a tower drawn out like a
// telescope; a prow that climbs to the corner; or a stack whose corners turn from side to side.
export const shtFogglass: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = lerpColor(K.wall, 0xf0faf6, 0.42), c2 = lerpColor(lerpColor(K.wall, b.accent, 0.2), 0xf0faf6, 0.2), base = lerpColor(0x4a4c4e, K.wood, 0.4), wood = K.wood, up = b.floors - 1, fh = 3.4 + 0.12 * M(2), D = -K.d, ln = lerpColor(c, 0xffffff, 0.6), e0 = Math.min(0.55, F.high - 0.1);
  const y1 = shtGround(K, { gh: 4.6, c: base, mat: "board", win: SHT_PLATE, cols: shtCols(w, { win: SHT_PLATE, pitch: 3.6 }), pc: wood, post: "granite", band: base }), y0 = y1 + 0.02, H = up * fh; sbBar(F, 0, w, y1 - 0.24, y1 - 0.01, 0.2, wood, 0, "ftu");
  if (kind === 0) {
    const m = w * (0.44 + 0.1 * M(5)), hi = y0 + H + 4.5, lo = y0 + H * 0.66; shtShard(K, [[0, D], [m + 0.3, D], [m + 0.3, -0.9], [m * 0.42, e0], [0, -0.35]], y0, [lo, hi, hi, lo + (hi - lo) * 0.42, lo], fh, c, { tip: true, line: ln }); shtShard(K, [[m + 0.32, D + 0.05], [w, D + 0.05], [w, -0.3], [w - (w - m) * 0.42, e0 - 0.05], [m + 0.32, -1]], y0, [y0 + H + 0.5, y0 + H * 0.5, y0 + H * 0.5, y0 + H * 0.72, y0 + H + 0.5], fh, c2, { tip: true, seed: 11, line: ln }); shtVane(K, m + 0.1, -d * 0.4, hi, 3.4);
  } else if (kind === 1) {
    const x = Math.min(w * 0.24, 4.6), z = Math.min(d * 0.3, 3.6), n = Math.max(1, Math.round(up * 0.3)), y = shtMass(K, [0, w, D, 0], y1, n, fh, c2, shtBands(K, { mat: "plain", m: 0.4, pier: 3, pc: ln, sill: 0.4 })), P: ShtPt[] = [[x, D + 0.3], [w - x, D + 0.3], [w - 0.35, D + z], [w - 0.35, -z], [w - x, -0.1], [x, -0.1], [0.35, -z], [0.35, D + z]], g = M(5) < 0.5 ? 1 : -1, top = (t: number, o: number) => y + (up - n) * fh + 2.2 + (g * (t - w / 2) / w + (o + d / 2) / d * -0.35) * Math.min(6.5, H * 0.5);
    shtFlat(K, [0, w, D, 0], y, 0.7, c2, ln); shtShard(K, P, y + 0.03, P.map(([t, o]) => top(t, o)), fh, c, { line: ln, tip: true, roof: lerpColor(c, 0x506068, 0.35) }); shtLamp(K, w / 2 + g * w * 0.2, -d / 2, top(w / 2 + g * w * 0.2, -d / 2) - 0.3, 0.75, 1.9);
  } else if (kind === 2) {
    const k = sbRound(w / 5.4, 2, 4), p = w / k, back = -1.5, P: ShtPt[] = [[0, D], [w, D]], T = [y0 + H + 0.6, y0 + H + 0.6]; for (let i = k; i >= 0; i--) { P.push([p * i, back]); T.push(y0 + H - 0.4); if (i) { P.push([p * (i - 0.5), e0]); T.push(y0 + H + 2.6 + 1.2 * ((i + Mi(5, 2)) % 2)); } }
    shtShard(K, P, y0, T, fh, c, { line: ln, tip: true, hub: [w / 2, D + 0.6, y0 + H + 1], roof: lerpColor(c, 0x506068, 0.3) }); const Q: ShtR = [w * 0.32, w * 0.68, D + 1, -d * 0.42]; shtBox(F, Q, y0 + H - 0.5, y0 + H + 2.7, base, "fblr"); shtGlow(K, shtGrow(Q, -0.1), y0 + H + 2.7, 1.9, wood, 0.4);
  } else if (kind === 3) {
    const k = up > 6 ? 4 : up > 3 ? 3 : 2, x = Math.min(w * 0.13, 2.8), n = Array.from({ length: k }, (_, i) => Math.floor(up * (i + 1) / k) - Math.floor(up * i / k)), gap = 0.42; let y = y0; const g = M(5) < 0.5 ? 0 : 1; shtEach(k, (i) => { const j = (i + g) % 2, P: ShtR = [j ? x : 0.03, j ? w - 0.03 : w - x, D + 0.12 * i, j ? -1 : e0 - 0.04 * i]; shtBox(F, [Math.max(x, 0.3) + 0.35, w - Math.max(x, 0.3) - 0.35, D + 0.9, -1.7], y - 0.01, y + gap, K.dark, "fblr"); y += gap; const h = n[i] * fh, col = i % 2 ? c2 : c; shtShard(K, [[P[0], P[2]], [P[1], P[2]], [P[1], P[3]], [P[0], P[3]]], y, [0, 0, 0, 0].map(() => y + h), fh, col, { seed: i * 5, line: i % 2 ? ln : wood }); shtLid(F, P, y, shade(col, 0.45), -1); y += h; });
    const m = w / 2, Q: ShtR = [m - w * 0.2, m + w * 0.2, -d * 0.7, -d * 0.28], v = shtGlow(K, Q, y + 0.01, 2.2, wood, 0.5); shtLamp(K, m, -d * 0.49, v + 0.002, 0.7, 1.7);
  } else if (kind === 4) {
    const k = up > 5 ? 3 : 2, W0 = Math.min(w, 26), n = Array.from({ length: k }, (_, i) => Math.max(1, Math.floor(up * (i + 1) / k) - Math.floor(up * i / k))); let y = y0, P: ShtR = [0, w, D, 0]; shtEach(k, (i) => { const x = W0 * 0.1 * i, z = 1 * i, q = Math.min(1.5, w * 0.1); P = [x, w - x, D + z, -z + 0.02]; const h = n[i] * fh, C: ShtPt[] = [[P[0], P[2]], [P[1], P[2]], [P[1], P[3] - q], [P[1] - q, P[3]], [P[0] + q, P[3]], [P[0], P[3] - q]]; shtShard(K, C, y, C.map(() => y + h), fh, i % 2 ? c2 : c, { seed: i * 7, line: ln }); y += h; const I: ShtR = [P[0] + W0 * 0.1, P[1] - W0 * 0.1, P[2] + 1, P[3] - 1]; shtFrus(F, [P[0] + 0.5, P[1] - 0.5, P[2] + 0.3, P[3] - q * 0.6], y + 0.01, I, y + 0.7, wood); if (i < k - 1) { shtLid(F, I, y + 0.69, wood); y += 0.02; } P = I; });
    const r = Math.min((P[1] - P[0]) / 2, (P[3] - P[2]) / 2) * 0.86, t = w / 2, o = (P[2] + P[3]) / 2; shtLid(F, P, y + 0.7, base); shtRings(F, t, o, [[r, y + 0.71], [r * 0.8, y + 3.4]], () => SHT_AMBER, 4, () => true); shtRings(F, t, o, [[r * 0.84, y + 3.38], [0, y + 3.4 + r * 2.6]], () => ln, 4); shtVane(K, t, o, y + 3.2 + r * 2.6, 2.6);
  } else if (kind === 5) {
    const x = w * (0.52 + 0.1 * M(5)), hi = y0 + H + 5, mid = y0 + H * 0.72; shtShard(K, [[0, D], [x, D], [x, -0.95], [Math.min(1.6, w * 0.1), e0], [0, -0.4]], y0, [hi - 1.4, mid + 0.8, mid, hi - 0.9, hi], fh, c, { line: ln, tip: true, roof: lerpColor(c, 0x506068, 0.3) }); const n = Math.max(1, Math.round(up * 0.45)), B: ShtR = [x + 0.03, w, D + 0.05, -0.25], y = shtMass(K, B, y1, n, fh, wood, shtBands(K, { mat: "board", m: 0.5, pier: 2.4, pc: shade(wood, 0.8), sill: 0.5 }), { seed: 5 }); shtLid(F, [0, w, -1, 0], y1 + 0.012, base);
    shtPrism(K, shtOutline("gable", B[0], shtFit(K, B)[1] - 0.02, y + 0.004, Math.min(3.4, (w - x) * 0.4), 0.05), B[2], 0.2, { trim: base, end: wood, rake: 0.24 }); shtFine(s, () => shtStick(F, [0.9, hi - 4], [0.9, hi - 0.6], 0.1, e0 + 0.1, ln, e0)); shtLamp(K, 1.6, -1.9, hi - 1.7, 0.62, 2.2);
  } else {
    const k = up > 7 ? 4 : up > 4 ? 3 : 2, q = Math.min(w * 0.3, 5.2), z = Math.min(4.4, d * 0.36); let y = y0; shtEach(k, (i) => { const n = Math.floor(up * (i + 1) / k) - Math.floor(up * i / k), h = n * fh, l = (i + Mi(5, 2)) % 2, x = 0.12 * i, P: ShtPt[] = l ? [[x, D + x], [w - x, D + x], [w - x, e0 - x], [q, e0 - x], [x, e0 - z]] : [[x, D + x], [w - x, D + x], [w - x, e0 - z], [w - q, e0 - x], [x, e0 - x]]; shtShard(K, P, y, P.map(() => y + h - 0.02), fh, l ? c : c2, { seed: i * 6, line: ln, roof: base }); shtLid(F, [0.5, w - 0.5, D + 0.6, -z], y + h + 0.06, base); y += h; shtBox(F, [0.4, w - 0.4, D + 0.5, -z + 0.2], y - 0.03, y + 0.4, K.dark, "fblr"); if (i === k - 1) shtLid(F, [0.4, w - 0.4, D + 0.5, -z + 0.2], y + 0.4, base); y += 0.38; if (i) shtFine(s, () => shtEach(P.length - 2, (j) => sbTri(F, [...P[0], y - h - 0.378], [...P[j + 1], y - h - 0.378], [...P[j + 2], y - h - 0.378], [0, 0, -1], shade(base, 0.7)))); });
    const Q: ShtR = [w * 0.3, w * 0.7, -d * 0.72, -d * 0.3], v = shtGlow(K, Q, y + 0.08, 2.3, wood, 0); shtLid(F, shtGrow(Q, 0.35), v - 0.2, base, -1); shtFrus(F, shtGrow(Q, 0.35), v - 0.2, [w * 0.665, w * 0.665, -d * 0.6, -d * 0.4], v + 2.7, ln);
  }
};

// ---- 2008 to 2023: bentwood towers ----------------------------------------------------------------------------------------------
// Towers that wear their timber frame outside the glass. Its model picks a lattice under a glass gable; houses stacked one on another; tall pointed ribs; braced terraces under slanted roofs; a row of steep narrow
// gables; timber trees that carry a wide roof; or a slatted lantern with a frame for a hat.
export const shtBentwood: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), glassy = K.mat === "plain", wood = lerpColor(K.wood, 0xc08850, 0.35), c = glassy ? lerpColor(K.wall, 0x4a5a60, 0.35) : lerpColor(K.wall, 0x3a3634, 0.25), two = glassy ? K.wood : K.wall, up = b.floors - 1, fh = 3.25 + 0.12 * M(2), A: ShtR = [0, w, -K.d, 0], base = lerpColor(K.granite, 0x5a5c5c, 0.45);
  const y1 = shtGround(K, { gh: 4.5, c: base, mat: "stone", win: SHT_PLATE, cols: shtCols(w, { win: SHT_PLATE, pitch: 3.8 }), pc: wood, post: "granite", band: base }), glass = shtBands(K, { mat: "plain", m: 0.3, sill: 0.45 }), e = Math.min(0.42, F.high - 0.1), low = (n: number) => Math.max(1, n);
  // Crossed sticks over a face: `n` bays, `m` storeys of diamonds, and posts at its ends.
  const lattice = (S: SbFace, y: number, h: number, n: number, m: number, o = e) => { const L = S.L, p = (L - 0.4) / n, q = h / m, x = 0.26; shtEach(n, (i) => shtEach(m, (j) => { const t = 0.2 + p * i, v = y + q * j, up2 = (i + j) % 2; shtStick(S, [t, up2 ? v : v + q], [t + p, up2 ? v + q : v], x, o - 0.03 * up2, up2 ? wood : shade(wood, 1.1), 0.06); })); for (const t of [0.2, L - 0.2]) shtStick(S, [t, y], [t, y + h], 0.36, o + 0.05, shade(wood, 0.92), 0, true); shtFine(s, () => { for (let j = 1; j < m; j++) shtStick(S, [0.1, y + q * j], [L - 0.1, y + q * j], 0.2, o + 0.09, shade(wood, 0.9), o); }); };
  const framed = (n: number, m: number): ShtSkin => (S, y, k, h, col, seed) => { glass(S, y, k, h, col, seed); if (shtFull(K, S)) lattice(S, y + 0.02, k * h - 0.05, S.which ? sbRound(S.L / 4, 1, 4) : n, m, Math.min(e, S.high - 0.06)); };
  // A gable of glass in a timber frame, over t0..t1 at y.
  const gable = (P: ShtPt[], back: number, o: number, col: number, k = 0.34) => { shtPrism(K, P, back, o, { trim: wood, end: col, rake: k }); const m = P.reduce((p, q) => (q[1] > p[1] ? q : p)), a = P[0], z = P[P.length - 1], x = (z[0] - a[0]) * 0.17, v = a[1] + SHT_EAVE + 0.15, h = (m[1] - v) * 0.68; shtTri(F, [a[0] + x, o + 0.045, v], [z[0] - x, o + 0.045, v], [m[0] + ((a[0] + z[0]) / 2 - m[0]) * 0.25, o + 0.045, v + h], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtFine(s, () => { shtStick(F, [m[0], v - 0.1], [m[0], m[1] - 0.3], 0.18, o + 0.11, wood, o); const top = m[0] + ((a[0] + z[0]) / 2 - m[0]) * 0.25; shtStick(F, [a[0] + x + (top - a[0] - x) * 0.38, v + h * 0.38], [z[0] - x + (top - z[0] + x) * 0.38, v + h * 0.38], 0.16, o + 0.14, wood, o); }); };
  if (kind === 0) {
    const y = shtMass(K, A, y1, up, fh, c, framed(sbRound(w / 4.4, 2, 6), sbRound(up / 2, 1, 4))), E = shtFit(K, A), h = Math.min(w * 0.36, 7.5); gable(shtOutline("gable", E[0] + 0.01, E[1] - 0.01, y, h, 0.32 + 0.36 * Mi(5, 2)), -K.d, e + 0.1, c); shtLamp(K, w * (0.32 + 0.36 * Mi(5, 2)), -d * 0.5, y + SHT_EAVE + h - 0.3, 0.7, 1.7);
  } else if (kind === 1) {
    const n0 = low(Math.round(up * 0.4)), n1 = low(Math.round(up * 0.33)), n2 = low(up - n0 - n1), g = M(5) < 0.5 ? 0 : 1; let y = y1; [[0, 1, n0], [g ? 0.2 : 0.06, g ? 0.94 : 0.8, n1], [g ? 0.42 : 0.14, g ? 0.86 : 0.58, n2]].forEach(([u, v, n], i) => {
      const P: ShtR = [w * u, w * v, -K.d + 0.6 * i, i ? -0.55 * i : 0], q = P[1] - P[0], h = Math.min(q * 0.42, 5.4), top = shtMass(K, P, y, n, fh, i % 2 ? two : c, shtBands(K, { mat: i % 2 ? "board" : "plain", m: 0.5, pier: 2.8, pc: wood, sill: 0.5 }), { l: y1, r: y1, seed: i * 8 }); if (i < 2) { const m = low(1), Q = shtFit(K, P); const O = shtOutline("gable", Q[0] + 0.01, Q[1] - 0.01, top, h); gable(O, P[2], Math.min(P[3] + 0.55, F.high - 0.05), i % 2 ? two : c); y = top + h * 0.12 * m; } else gable(shtOutline("gable", P[0] - 0.3, P[1] + 0.3, top, q * 0.62), P[2], P[3] + 0.6, two); y = i < 2 ? top + h * 0.2 : top;
      if (i === 2) shtLamp(K, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, top + SHT_EAVE + q * 0.62 - 0.3, 0.7, 1.6); });
  } else if (kind === 2) {
    const y = shtMass(K, A, y1, up, fh, c, glass), k = sbRound(w / 4.8, 2, 6), p = w / k, rise = Math.min(p * 0.9, 5), v = y + 0.4; shtLid(F, A, y + 0.004, K.roof); const curve = (u: number) => 1 - u ** 2.1;
    // (Each rib starts straight and bends over to meet the next, and the roof follows the ribs back.)
    shtEach(k, (i) => { const m = p * (i + 0.5), x = p / 2 - 0.16, Q: ShtPt[] = [-1, -0.62, 0, 0.62, 1].map((u) => [m + u * x, v + rise * 0.92 * curve(Math.abs(u))]), o = e - 0.035 * (i % 2); shtPrism(K, [[m - x, y + 0.01], ...Q, [m + x, y + 0.01]], -K.d, o - 0.12, { trim: wood, end: SHT_AMBER, rake: 0 }); for (const g of [-1, 1]) shtStick(F, [m + g * x, y1 + 0.02], [m + g * x, v], 0.3, o, wood, 0, true); for (let j = 0; j < 4; j++) shtStick(F, Q[j], Q[j + 1], 0.32, o + 0.02 + 0.03 * (j % 2), shade(wood, 1.06), o - 0.12, true); shtTri(F, [Q[0][0], o - 0.08, v + 0.1], [Q[4][0], o - 0.08, v + 0.1], [m, o - 0.08, Q[2][1] - 0.2], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtFine(s, () => shtStick(F, [m, y1 + 0.02], [m, Q[2][1]], 0.14, o - 0.02, wood, 0)); });
    shtFine(s, () => { for (let f = 1; f < up; f++) shtStick(F, [0.1, y1 + f * fh], [w - 0.1, y1 + f * fh], 0.24, 0.16, shade(wood, 0.85), 0); });
  } else if (kind === 3) {
    const k = w > 21 ? 4 : 3, p = w / k, S: ShtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: p * i, t1: p * (i + 1), n: low(up - i * (up > 6 ? 2 : 1)), c: i % 2 ? two : c, o: i % 2 ? -0.5 : 0 })); shtRow(K, y1, S, fh, (i) => framed(1, Math.max(1, Math.round(S[i].n / 2))), (P, y, i) => { const h = p * 0.5; shtPrism(K, shtOutline("gable", (i ? P[0] : shtFit(K, P)[0]) + 0.015, P[1] - 0.015, y + 0.004, h, 0.07), P[2], P[3] + e + 0.12, { trim: wood, end: S[i].c, rake: 0.26 }); const o = P[3] + e + 0.165; shtTri(F, [P[0] + 0.6, o, y + 0.5], [P[1] - p * 0.32, o, y + 0.5], [P[0] + 0.6, o, y + h * 0.7], [0, 1, 0], SHT_AMBER, SHT_LAMP); if (!i) shtLamp(K, P[0] + p * 0.3, -d * 0.45, y + h * 0.75, 0.75, 2); });
  } else if (kind === 4) {
    const k = sbRound(w / 4.7, 3, 6), p = w / k, hs = [0, 2, 1, 3, 0, 2], g = Mi(5, 4), S: ShtSeg[] = Array.from({ length: k }, (_, i) => ({ t0: p * i, t1: p * (i + 1), n: low(up - hs[(i + g) % 4] * (up > 5 ? 1 : 0.5) | 0), c: [c, two, lerpColor(c, wood, 0.4)][i % 3], o: [0, -0.45, -0.15][i % 3] })); shtRow(K, y1, S, fh, () => shtBands(K, { mat: "plain", m: 0.45, sill: 0.5, pier: 2, pc: wood }), (P, y, i) => gable(shtOutline("gable", (i ? P[0] : shtFit(K, P)[0]) + 0.015, (i < k - 1 ? P[1] : shtFit(K, P)[1]) - 0.015, y + 0.004, p * (1.05 + 0.12 * (i % 3))), P[2], P[3] + 0.4, S[i].c!, 0.3));
    const i = S.reduce((a, v, j) => (v.n > S[a].n ? j : a), 0); shtLamp(K, p * (i + 0.5), -d * 0.5, y1 + S[i].n * fh + SHT_EAVE + p * (1.05 + 0.12 * (i % 3)) - 0.5, 0.62, 1.5);
  } else if (kind === 5) {
    const g = Math.min(1.7, d * 0.13), B: ShtR = [0, w, -K.d, -g], y = shtMass(K, B, y1, up, fh, c, shtBands(K, { mat: "plain", m: 0.4, pier: 3.2, pc: two, sill: 0.45 })), k = sbRound(w / 6.4, 1, 4), p = w / k, z = y + 1.7; shtLid(F, [0, w, -g, 0], y1 + 0.012, base); shtLid(F, B, y + 0.004, K.roof); shtGlow(K, [0.5, w - 0.5, -K.d + 0.6, -g - 0.7], y + 0.006, z - y - 0.02, wood, 0);
    shtEach(k, (i) => { const m = p * (i + 0.5), f = y1 + (z - y1) * 0.42, o = -0.12; shtStick(F, [m, y1 + 0.013], [m, f + 0.2], 0.5, o, wood, o - 0.4); [-0.46, -0.24, 0, 0.24, 0.46].forEach((u, j) => shtStick(F, [m, f], [m + u * p, z - 0.02], 0.26, o - 0.05 - 0.03 * j, shade(wood, 1 + 0.05 * (j % 2)), o - 0.4 - 0.03 * j, true)); }); const T = shtEave(K, A, z, Math.min(1, F.high - 0.1), wood, 0.45); shtHip(K, [T[0] + 0.7, T[1] - 0.7, T[2] + 0.7, T[3] - 0.8], z + 0.452, 1.5, K.roof, { eave: 0.02, trim: K.dark }); shtFine(s, () => { for (let f = 1; f < up; f++) shtBox(F, [0.06, w - 0.06, -g - 0.05, -0.62], y1 + f * fh - 0.16, y1 + f * fh + 0.02, two, "ftulr"); }); shtLamp(K, w / 2, -d / 2 + 0.2, z + 1.75, 0.9, 1.7);
  } else {
    const n = low(up - 2), y = shtMass(K, A, y1, n, fh, c, (S, a, m, h, col, sd) => { glass(S, a, m, h, col, sd); if (!shtFull(K, S)) return; const k = sbRound(S.L / 0.95, 4, 18), o = Math.min(0.3, S.high - 0.04); shtEach(k + 1, (i) => { const t = 0.2 + (S.L - 0.4) * i / k, v = a + m * h + 0.7 + 1.1 * Math.abs(Math.sin(i * 0.75)); sbQ(S, t - 0.09, t + 0.09, o, a + 0.02, v, i % 3 ? wood : shade(wood, 1.12)); shtFine(s, () => { for (const g of [-1, 1]) sbWall(S, t + g * 0.09, 0.02, t + g * 0.09, o, g, 0, a + 0.02, v, shade(wood, 0.7)); sbWall(S, t - 0.09, 0.02, t + 0.09, 0.02, 0, -1, a + m * h, v, shade(wood, 0.7)); sbFlat(S, t - 0.09, t + 0.09, 0.02, o, v, wood); }); }); });
    shtLid(F, A, y + 0.005, K.roof); const g = Math.min(w * 0.6, 11), B: ShtR = [(w - g) / 2, (w + g) / 2, -Math.min(K.d - 0.6, g + 1.2), -1.2], v = shtMass(K, B, y + 0.006, up - n, fh, two, shtBands(K, { mat: "board", m: 0.4, pier: 2.2, pc: wood, sill: 0.4 }), { l: y, r: y, seed: 7 }), m = w / 2, o = (B[2] + B[3]) / 2, z = v + g * 0.95; shtEave(K, B, v, 0.6, wood, 0.3);
    const Q = shtGrow(B, 0.1), I = shtScale(Q, 0.62); shtFrus(F, Q, v + 0.302, I, v + 0.3 + (z - v) * 0.38, K.roof); shtLid(F, I, v + 0.302 + (z - v) * 0.38, K.dark); shtRings(F, m, o, [[g * 0.17, v + 0.31 + (z - v) * 0.38], [g * 0.17, v + (z - v) * 0.38 + 2.6]], () => SHT_AMBER, 6, () => true); shtFine(s, () => shtRings(F, m, o, [[g * 0.17, v + (z - v) * 0.38 + 2.6], [0, v + (z - v) * 0.38 + 2.62]], () => K.dark, 6)); for (const [a, q] of [[0, 3], [1, 3], [1, 2], [0, 2]]) { const x = 0.13, t = I[a], u = I[q], f = v + 0.3 + (z - v) * 0.38, h = a ? 1 : -1; shtQuad(F, [t - x, u, f], [t + x, u, f], [m + x, o, z], [m - x, o, z], [0, q > 2 ? 1 : -1, 0.3], wood); shtFine(s, () => { shtQuad(F, [t - x, u, f], [t + x, u, f], [m + x, o, z], [m - x, o, z], [0, q > 2 ? -1 : 1, -0.3], shade(wood, 0.7)); for (const e of [1, -1]) shtQuad(F, [t + h * x, u - x, f], [t + h * x, u + x, f], [m + h * x, o + x, z], [m + h * x, o - x, z], [h * e, 0, 0.3 * e], shade(wood, 0.8)); }); } shtVane(K, m, o, z - 0.1, 1.8);
  }
};

// ---- 1876 to 1976: choir halls -----------------------------------------------------------------------------------------------------
// Chapels, schools, a library, halls and a clinic, all roof. Its model picks a steep chapel with a thin spire beside it; a great A of timber and glass; a school with a bell under a hat and two stair gables; a
// library with a fat round tower and eyebrow windows; a stave hall of roofs on roofs; a clinic whose two roofs rise from a stone wall; an eight-sided hall under folded gables; or three pointed gables and a bell.
export const shtChoir: SbDraw = (b, _g, s, rnd) => {
  const K = shtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, white = K.white, wood = K.wood, up = Math.max(1, b.floors - 1), fh = 3.3 + 0.2 * M(2), A: ShtR = [0, w, -K.d, 0], stone = K.mat === "stone", corner = stone ? undefined : white, win = kind === 0 || kind === 7 ? SHT_POINT : stone ? SHT_STONE : SHT_SIX;
  const narrow = kind === 0 || kind === 1 || kind === 4, g = narrow ? Math.min(w, kind === 0 ? 11.5 : 14.5) : w, one = w - g < 3, t0 = one ? 0 : M(5) < 0.5 ? 0 : w - g, t1 = one ? w : t0 + g, m = (t0 + t1) / 2, B: ShtR = [t0, t1, -K.d, 0], rest: ShtR = t0 > 0 ? [0, t0 - 0.02, -K.d + 0.06, -0.05] : [t1 + 0.02, w, -K.d + 0.06, -0.05];
  const W: ShtWall = { win, pitch: 2.9, corner }, y1 = shtGround(K, { gh: 4.2, win: stone ? SHT_STONE : SHT_SIX, cols: shtCols(w, W), corner, tall: true }), side = Math.min(3.6, d * 0.27), wing = () => { if (!one) { shtLong(K, rest, y1 + 0.006, side, { shape: "scale", side: 0, eave: 0.42 }); const n = sbRound((rest[1] - rest[0]) / 4, 1, 3), p = (rest[1] - rest[0]) / n; shtEach(n, (i) => shtDormer(K, rest[0] + p * (i + 0.5), 1.5, -0.75, y1 + SHT_EAVE + 0.45, 1.1, 3.2, { kind: "round", crop: SHT_CURTAINS, cell: i })); } }, show = one ? {} : t0 > 0 ? { l: y1 + side } : { r: y1 + side };
  const bell = (t: number, o: number, y: number, r: number) => shtFine(s, () => shtRings(F, t, o, [[r, y], [r * 0.8, y + r * 0.3], [r * 0.55, y + r * 1.4], [0, y + r * 1.8]], () => SHT_GOLD, 6));
  if (kind === 0) {
    const y = shtMass(K, B, y1, 1, fh, c, shtWalls(K, { ...W, n: 3 }), show), G = t1 - t0, h = G * 0.95, tw = Math.min(3.2, G * 0.28), at = t0 > 0 ? 0 : 1; shtCross(K, B, y, h, { shape: "sweep", eave: 0.42, side: 0.2, rake: 0.5, end: stone ? c : K.two }); wing(); const a = !at && t0 > 0.02 ? -0.17 : at && t1 < w - 0.02 ? -0.17 : shtEdge(K, at), e = Math.min(0.46, F.high - 0.42), S: ShtR = at ? [t1 - tw - a, t1 - a, -tw + e, e] : [t0 + a, t0 + tw + a, -tw + e, e];
    const x = Math.min(1.5, G * 0.14), q = m + (at ? -1 : 1) * G * 0.09; shtArch(K, F, q - x, q + x, y + 0.6, y + 1.4 + h * 0.12, x * 1.6, { o: 0.425, point: true, keep: true, n: 4 }); const v = shtMass(K, S, y1, up + 2, fh, c, shtWalls(K, { win: SHT_POINT, pitch: 9, n: 1, corner }), { l: y1, r: y1, seed: 40 }); shtFine(s, () => shtLid(F, [S[0], S[1], 0.002, S[3]], y1 + 0.012, shade(c, 0.5), -1)); shtCap(K, S, v, tw * 3.3, "flare", K.roof, 0.4);
  } else if (kind === 1) {
    const G = t1 - t0, e = Math.min(1.1, F.high - 0.05), h = Math.min(G * 1.05, 13.5), a = Math.max(t0 + 0.03, 0.03), z = Math.min(t1 - 0.03, w - 0.03), P = shtOutline("gable", a, z, y1 + 0.02, h), x = (z - a) / 2, top = y1 + 0.02 + SHT_EAVE + h; shtPrism(K, P, -K.d, e, { end: c, trim: wood, rake: 0, c: K.roof });
    const I = (u: number, v: number): SbP3 => [m + (u * (1 - v)) * (x - 0.75), e + 0.05, y1 + 0.35 + v * (h - 0.95)]; shtEach(4, (j) => { const v0 = j / 4 + 0.012, v1 = (j + 1) / 4 - 0.012; for (const u of [-1, 1]) shtQuad(F, I(u * 0.03, v0), I(u, v0), I(u, v1), I(u * 0.03, Math.min(v1, 0.985)), [0, 1, 0], SHT_PANE, (j + (u > 0 ? 1 : 0)) % 4 === 3 ? -1 : SHT_LAMP); });
    for (const u of [-1, 1]) shtStick(F, [m + u * (x - 0.1), y1 + 0.1], [m - u * 0.45, top + 1], 0.36, e + (u > 0 ? 0.12 : 0.16), wood, e - 0.3, true); shtFine(s, () => { shtStick(F, [m, y1 + 0.2], [m, top - 0.9], 0.16, e + 0.09, wood, e); }); if (!one) { const T: ShtR = rest, z0 = (T[0] + T[1]) / 2; shtBox(F, [T[0], T[1], T[2], -0.03], y1 + 0.006, y1 + 1, c, "fblr"); shtLid(F, [T[0], T[1], T[2], -0.03], y1 + 1, K.roof); for (const k of [-0.9, 0.9]) shtBox(F, [z0 + k - 0.14, z0 + k + 0.14, -2.4, -1.4], y1 + 1.001, y1 + h * 0.62, wood); shtBox(F, [z0 - 0.76, z0 + 0.76, -2.1, -1.7], y1 + h * 0.62 - 0.5, y1 + h * 0.62 - 0.2, wood, "fbtu"); bell(z0, -1.9, y1 + h * 0.62 - 1.7, 0.5); }
  } else if (kind === 2) {
    const x = shtClamp(w * 0.17, 2.6, 4.6), e = Math.min(0.36, F.high - 0.4), u = w * 0.24, y = shtMass(K, A, y1, up, fh, c, shtWalls(K, { ...W, at: shtCols(w, { win, pitch: 1.75, in: 0.5 }).filter((t) => Math.min(Math.abs(t - u), Math.abs(t - w + u)) > x / 2 + 0.6), belt: K.band })), h = Math.min(5, d * 0.38); shtHip(K, A, y, h, K.roof, { eave: 0.6 });
    for (const t of [u, w - u]) { const P: ShtR = [t - x / 2, t + x / 2, -d * 0.35, e], v = shtMass(K, P, y1, up, fh, K.two, (S, a, n, hh, col) => { shtCover(S, 0, S.L, a, a + n * hh, col, K.mat); if (!S.which) shtArch(K, S, S.L / 2 - x * 0.24, S.L / 2 + x * 0.24, a + 0.7, a + n * hh - 0.5 - x * 0.24, x * 0.24, { n: 2 }); }, { l: y, r: y, seed: 30 }); shtFine(s, () => shtLid(F, [P[0], P[1], 0.002, e], y1 + 0.012, shade(c, 0.5), -1)); shtCross(K, P, v + 0.02, x * 0.95, { shape: "sweep", eave: 0.36, side: 0.2, end: K.band, rake: 0.36 }); }
    const r = Math.min(1.35, w * 0.08), o = -d / 2, v = y + SHT_EAVE + h; shtRings(F, w / 2, o, [[r * 1.1, v - 1.6], [r, v + 0.6], [r * 1.1, v + 0.62], [0, v + 0.63]], () => white, 8); shtFine(s, () => shtRings(F, w / 2, o, [[0, v + 2.33], [r * 1.12, v + 2.34]], () => shade(white, 0.6), 8)); shtEach(4, (i) => { const q = Math.PI * (i + 0.5) / 2, [X, Z] = sbPt(F, w / 2 + Math.cos(q) * r * 0.9, o + Math.sin(q) * r * 0.9); s.tubeSeg(X, v + 1.5, Z, 0.1, 1.8, white, 3); }); bell(w / 2, o, v + 1.1, 0.55); shtHat(K, w / 2, o, r * 1.12, v + 2.35, r * 2.9);
  } else if (kind === 3) {
    const r = shtClamp(w * 0.16, 2, 3.4), o = shtOver(K, r, 0.6) - r * SHT_FACE, t = shtSet(K, 0, r), a = t + r * SHT_FACE + 0.1, { y, P } = shtTurned(K, y1, Math.max(1, up - 1), fh, c, 0, [[0, t, o, r]], shtTurnedWalls(K, { ...W, in: a + 0.1, out: 0.3, pair: 1.4, pitch: 4 }, r)), h = Math.min(7.4, d * 0.56), sl = h / (d / 2 + 0.42), at = (q: number) => y + SHT_EAVE + (0.42 - q) * sl * 0.86 - 0.1; shtLong(K, P[0], y, h, { shape: "sweep" });
    const n = sbRound((w - a) / 4.4, 1, 4), p = (w - a) / n; shtEach(n, (i) => { shtDormer(K, a + p * (i + 0.5), Math.min(3, p * 0.68), -1.3, at(-1.3), 0.8, 1.8, { kind: "round", panes: 2, crop: SHT_CURTAINS, cell: i, wall: K.two }); if (n > 1 && i < n - 1) shtDormer(K, a + p * (i + 1), 1.3, -3.2, at(-3.2) + 0.2, 0.6, 1.2, { kind: "round", crop: SHT_CURTAINS, cell: i + 7, wall: K.two }); }); const v = shtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, K.two, shtBy(K, 0, y, 0, 1.6, shtClimb(o, r, sl)), stone ? SHT_STONE : SHT_SIX); shtHat(K, t, o, r, v, r * 2.1); shtChimney(K, w * 0.82, -d * 0.52, y + h * 0.7, y + h + 1.7, K.granite, 1.4);
  } else if (kind === 4) {
    const G = t1 - t0, y = shtMass(K, B, y1, up, fh, c, shtWalls(K, { ...W, n: 3 }), show); wing(); let P: ShtR = B, z = y; const fr = [0.62, 0.36], hs = [G * 0.24, G * 0.26]; shtEach(2, (i) => { const E = shtFit(K, shtGrow(P, 0.5), 0.03), Q = shtScale(B, fr[i]); shtFrus(F, E, z, E, z + 0.24, white); shtLid(F, E, z + 0.002, shade(white, 0.6), -1); shtFrus(F, E, z + 0.24, Q, z + 0.24 + hs[i], K.roof); const v = z + 0.2 + hs[i]; shtBox(F, Q, v, v + 1.5, i ? white : K.two, "fblr"); const S = shtSide(K, Q, 0), k = sbRound(S.L / 1.4, 2, 5); shtEach(k, (j) => sbQ(S, S.L * (j + 0.18) / k, S.L * (j + 0.82) / k, 0.03, v + 0.35, v + 1.3, SHT_PANE, SHT_LAMP)); P = Q; z = v + 1.5; });
    shtCap(K, P, z, G * 0.85, "flare", K.roof, 0.42); const x = G * 0.36, e = Math.min(0.6, F.high - 0.05); shtCross(K, [m - x / 2, m + x / 2, -d * 0.3, 0.02], y + 0.28, x * 0.85, { shape: "sweep", side: 0.15, eave: e, end: K.band, rake: 0.34 }); shtArch(K, F, m - x * 0.17, m + x * 0.17, y + 0.8, y + 1 + x * 0.12, x * 0.24, { o: e + 0.065, point: true, n: 2, m: 1 });
  } else if (kind === 5) {
    const x = w * (0.4 + 0.2 * M(6)), n = Math.max(1, up - 1), y = shtMass(K, A, y1, n, fh, c, shtBands(K, { mat: K.mat, m: 0.6, pier: 3, pc: wood, sill: 0.8 })), e = Math.min(1, F.high - 0.05), rock = lerpColor(K.granite, c, 0.2), E = shtFit(K, A), h = [Math.min(5.4, x * 0.42), Math.min(3.8, (w - x) * 0.36)], k = 0.5; shtLid(F, A, y + 0.004, K.roof);
    // (Each roof is highest at the wall, and glass fills what stands open under it.)
    [[E[0], x - k, 0], [x + k, E[1], 1]].forEach(([a, z, i]) => { const O = shtOutline("gable", a + 0.01, z - 0.01, y + 0.01, h[i], i ? 0.04 : 0.96); shtPrism(K, O, -K.d + 0.02 * i, e - 0.04 * i, { trim: white, end: c, rake: 0.3 }); const o = e - 0.04 * i + 0.045, near = i ? a + 0.5 : z - 0.5, far = i ? z - (z - a) * 0.24 : a + (z - a) * 0.24; shtTri(F, [near, o, y + 0.5], [far, o, y + 0.5], [near, o, y + h[i] * 0.84], [0, 1, 0], SHT_AMBER, SHT_LAMP); shtFine(s, () => { for (const u of [0.3, 0.55]) { const t = near + (far - near) * u; shtStick(F, [t, y + 0.45], [t, y + 0.5 + (h[i] * 0.84 - 0.5) * (1 - u)], 0.12, o + 0.05, wood, o - 0.04); } }); });
    const T: ShtR = [x - k, x + k, -K.d + 0.4, Math.min(e + 0.2, F.high - 0.01)], top = y + Math.max(...h) + 2.6; shtBox(F, T, y1 + 0.03, top, rock); shtFine(s, () => shtLid(F, T, y1 + 0.03, shade(rock, 0.5), -1)); sbQ(shtSide(K, T, 0), k - 0.12, k + 0.12, 0.03, top - 2.4, top - 0.6, SHT_AMBER, SHT_LAMP); shtFine(s, () => sbQ(shtSide(K, T, 0), k - 0.36, k + 0.36, 0.045, top - 1.4, top - 1.2, SHT_AMBER, SHT_LAMP)); shtKnees(F, shtSpread(w, 4, 0.6).filter((t) => Math.abs(t - x) > 1), y - 0.02, 1.1, e * 0.8, wood);
  } else if (kind === 6) {
    const r = Math.min(w / 2 - 0.35, d / 2 - 0.45, 7.6), o = -r * SHT_FACE - 0.35, t = w / 2, y0 = y1 + 0.006, H = up * fh * 0.8, v = y0 + H, V = (i: number, q: number, y: number): SbP3 => { const a = Math.PI * (i + 0.5) / 4; return [t + Math.cos(a) * q, o + Math.sin(a) * q, y]; }, gh = r * 0.62, apex: SbP3 = [t, o, v + r * 1.15]; shtRings(F, t, o, [[r, y0], [r, v]], () => c, 8);
    shtEach(8, (i) => { const a = V(i, r, v), z = V(i + 1, r, v), an = Math.PI * (i + 1) / 4, nx = Math.cos(an), nz = Math.sin(an), q = r * SHT_FACE + 0.02, M0: SbP3 = [t + nx * q, o + nz * q, v + gh], R = (p: SbP3): SbP3 => [t + (p[0] - t) * 1.09, o + (p[1] - o) * 1.09, p[2] - (p === M0 ? -0.1 : 0.25)]; const up2 = (p: SbP3, k: number): SbP3 => [p[0], p[1], p[2] + k], ea = r * 0.095 - 0.25, em = 0.08 + (r * 1.15 - gh) * 0.0826; sbSlope(F, a, z, up2(z, ea), up2(a, ea), [nx, nz, 0], K.two); sbTri(F, up2(a, ea), up2(z, ea), up2(M0, em), [nx, nz, 0], K.two); sbTri(F, R(a), R(M0), apex, [-nz * -1, nx * -1, 1.2], shade(K.roof, 1.04)); sbTri(F, R(M0), R(z), apex, [-nz, nx, 1.2], shade(K.roof, 0.88)); shtFine(s, () => { sbTri(F, R(a), R(M0), apex, [nz * -1, nx, -1.2], shade(K.roof, 0.5)); sbTri(F, R(M0), R(z), apex, [nz, -nx, -1.2], shade(K.roof, 0.5)); });
      if (nz < -0.4) return; const lit = (u: number, y: number): SbP3 => [a[0] + (z[0] - a[0]) * u + nx * 0.03, a[1] + (z[1] - a[1]) * u + nz * 0.03, y]; shtTri(F, lit(0.2, v + 0.25), lit(0.8, v + 0.25), lit(0.5, v + gh * 0.72), [nx, nz, 0], SHT_AMBER, SHT_LAMP); const L = Math.hypot(z[0] - a[0], z[1] - a[1]), k = L > 4 ? 2 : 1; shtEach(k, (j) => { const u = (j + 0.5) / k, p = lit(u - 0.6 / L, 0), g2 = lit(u + 0.6 / L, 0); sbWall(F, p[0], p[1], g2[0], g2[1], nx, nz, y0 + 0.05, v, c, SHT_SIX.tile, K.cell + i + j + SHT_SIX.x0 / 128, (SHT_SIX.x1 - SHT_SIX.x0) / 128, 0, up); }); });
    shtLamp(K, t, o, v + r * 1.15 - 0.9, Math.min(1.1, r * 0.17), 2); if (t - r > 3) for (const Q of [[0, t - r - 0.35, -K.d + 0.06, -0.05], [t + r + 0.35, w, -K.d + 0.06, -0.05]] as ShtR[]) { shtLong(K, Q, y1 + 0.008, side, { shape: "scale", side: 0, eave: 0.42 }); const x = Q[1] - Q[0], n = sbRound(x / 4, 1, 3); shtEach(n, (i) => shtDormer(K, Q[0] + x * (i + 0.5) / n, 1.5, -0.75, y1 + SHT_EAVE + 0.45, 1.1, 3.2, { kind: "round", crop: SHT_CURTAINS, cell: i })); } else shtRailing(K, [0.1, w - 0.1, -K.d + 0.1, -0.1], y1 + 0.008, 0.8);
  } else {
    const k = 3, x = Math.min(2.6, w * 0.15), a = shtEdge(K), z0 = a + x + 0.02, p = (w - z0) / k, y = shtMass(K, A, y1, Math.max(1, up - 1), fh, c, shtWalls(K, { win: SHT_POINT, corner, pitch: 2, at: Array.from({ length: k * 2 }, (_, i) => z0 + 0.15 + (w - z0 - 0.3) * (i + 0.5) / (k * 2)), cut: [x + 0.4, 0] })); shtLid(F, A, y + 0.004, K.roof);
    shtEach(k, (i) => { const Q: ShtR = [z0 + p * i + 0.01, z0 + p * (i + 1) - 0.01, -K.d + 0.03 * i, 0], h = Math.min(p * 1.25, 9), v = y + 0.006; shtCross(K, Q, v, h, { shape: "gable", side: 0, eave: 0.4 - 0.03 * (i % 2), end: i % 2 ? K.two : c, rake: 0.4 }); const m2 = (Q[0] + Q[1]) / 2, q = Math.min(1.2, p * 0.17); shtArch(K, F, m2 - q, m2 + q, v + 0.6, v + 0.9 + h * 0.12, q * 1.8, { o: 0.4, point: true, keep: true, n: 2, m: 1 }); });
    const T: ShtR = [a, a + x, -x - 0.4, Math.min(0.3, F.high - 0.3)], n = y + Math.min(p * 1.25, 9) + 1.2, v = shtMass(K, T, y1, 1, n - y1, c, (S, q, _n, h, col) => { shtCover(S, 0, S.L, q, q + h, col, K.mat); if (!S.which) shtFine(s, () => shtArch(K, S, S.L * 0.36, S.L * 0.64, q + h * 0.3, q + h * 0.6, S.L * 0.24, { point: true, n: 2 })); }, { l: y, r: y, seed: 40 }); shtFine(s, () => shtLid(F, T, y1 + 0.012, shade(c, 0.5), -1)); shtLid(F, T, v + 0.004, white); const P = shtGrow(T, -0.1), u = shtBelfry(K, P, v + 0.006, 2.4); shtPrism(K, shtOutline("gable", shtFit(K, shtGrow(P, 0.3))[0], P[1] + 0.3, u, x * 1.1), P[2] - 0.25, Math.min(P[3] + 0.3, F.high - 0.04), { trim: white, end: K.band, rake: 0.26 });
  }
};

// Its entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open porch or a covered walk.
const shtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const SHINGLETOWER_TYPES: Record<string, BuildingType> = {
  turrethotel: { draw: shtHotel, years: [1882, 1924], width: [12, 42], depth: [12, 17], floors: [4, 8], mats: ["wood", "brick", "shingle"], shop: "may", mid: true, entries: shtDoors(5, 4, 1) },
  lampblock: { draw: shtLampblock, years: [1904, 1934], width: [12, 40], depth: [12, 17], floors: [5, 11], mats: ["stone", "brick"], shop: "may", mid: true, entries: shtDoors(5, 0, 2) },
  organtower: { draw: shtOrgan, years: [1927, 1948], width: [12, 40], depth: [12, 17], floors: [6, 13], mats: ["stone", "stucco"], shop: "may", mid: true, entries: shtDoors(5, 0, 1) },
  redwoodoffice: { draw: shtRedwood, years: [1952, 1980], width: [12, 42], depth: [12, 17], floors: [3, 8], mats: ["wood", "stone"], shop: "may", mid: true, entries: shtDoors(4, 3, 0) },
  cliffterrace: { draw: shtCliff, years: [1968, 1996], width: [12, 42], depth: [12, 17], floors: [5, 12], mats: ["stone", "stucco"], shop: "may", mid: true, entries: shtDoors(4, 2, 0) },
  fogglass: { draw: shtFogglass, years: [1994, 2023], width: [12, 42], depth: [12, 17], floors: [5, 14], mats: ["glass"], shop: "may", mid: true, entries: shtDoors(4, 2, 0) },
  bentwoodtower: { draw: shtBentwood, years: [2008, 2023], width: [12, 40], depth: [12, 17], floors: [5, 10], mats: ["wood", "glass"], shop: "may", mid: true, entries: shtDoors(4, 2, 0) },
  choirhall: { draw: shtChoir, years: [1876, 1976], width: [12, 40], depth: [12, 17], floors: [2, 3], mats: ["wood", "stone"], shop: "may", mid: true, entries: shtDoors(5, 0, 3) },
};
