// Building types: Millbrook's mills, hotels, banks, opera houses, painted blocks, lofts and meeting houses.
// The town builds in granite and painted clapboard, and what tells its big buildings apart is the roof: bell towers, trapdoor monitors, temple gables, mansards in patterned slate, gambrels, cupolas and
// steeples. White paint draws the edges (corner boards, cornices, rakes, columns), and dark shutters and small panes fill the walls. A building's model picks its massing and its roof.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. sdtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. sdtMass draws storeys with a skin (sdtWalls, sdtGreat, sdtBands) on each side that shows.
// 3. sdtPrism draws any roof with a ridge from its outline (sdtOutline), and sdtHip, sdtMansard, sdtCap and sdtRings the others.
// 4. sdtGallery draws porches, and sdtBelfry and sdtLantern what stands on a roof.
//
// What stays past Batch.fineFrom's distance is the masses, their windows, the white edges and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { SB_G, SB_OVER, sbArch, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSkirt, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const SDT_SHINE = -6, SDT_LAMP = -5;
const SDT_AMBER = 0xffb860, SDT_IRON = 0x2b2c2e, SDT_GOLD = 0xd0a040, SDT_PANE = 0x3d5468;

// ---- windows ------------------------------------------------------------------------------------------------------
// A window is a column of a tile, `w` m wide, one to a storey, which is all that shows from afar. Close by, a sash with small white panes (`crop`) covers it, from `foot` to `top` of the storey.
// (The sashes are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
interface SdtWin { tile: number; x0: number; x1: number; w: number; crop?: SbCrop; foot: number; top: number }
const SDT_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 37, 17, 91, 102], SDT_CURTAINS: SbCrop = [sbVar(FACADE.VICT_SASH, 2), 38, 18, 90, 102], SDT_CURVED: SbCrop = [sbVar(FACADE.VICT_GRAND, 1), 36, 36, 92, 110];
const SDT_SIX: SdtWin = { tile: sbVar(FACADE.SIDING, 2), x0: 42, x1: 86, w: 1.22, crop: SDT_PANES, foot: 0.255, top: 0.875 };
const SDT_LOW: SdtWin = { tile: FACADE.SIDING, x0: 44, x1: 92, w: 1.34, crop: SDT_CURTAINS, foot: 0.32, top: 0.81 };
const SDT_STONE: SdtWin = { tile: sbVar(FACADE.VICT_SASH, 2), x0: 35, x1: 92, w: 1.4, crop: SDT_PANES, foot: 0.18, top: 0.91 };
const SDT_BRICK: SdtWin = { tile: FACADE.VICT_SASH, x0: 36, x1: 92, w: 1.5, foot: 0.16, top: 0.9 };
const SDT_MILL: SdtWin = { tile: sbVar(FACADE.VICT_MILL, 2), x0: 32, x1: 96, w: 1.7, foot: 0.2, top: 0.92 };
const SDT_WIDE: SdtWin = { tile: FACADE.VICT_MILL, x0: 16, x1: 112, w: 2.7, foot: 0.2, top: 0.92 };
const SDT_ROUND: SdtWin = { tile: sbVar(FACADE.VICT_GRAND, 2), x0: 32, x1: 96, w: 1.6, foot: 0.12, top: 0.9 };
const SDT_POINT: SdtWin = { tile: sbVar(FACADE.VICT_GOTHIC, 2), x0: 36, x1: 92, w: 1.5, foot: 0.14, top: 0.92 };
const SDT_STEEL: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 26, 118, 62];

// ---- the frame ----------------------------------------------------------------------------------------------------
type SdtR = readonly [t0: number, t1: number, back: number, front: number];
type SdtPt = readonly [number, number];
type SdtMat = "lap" | "board" | "shingle" | "stone" | "brick" | "plain";
interface SdtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  mat: SdtMat; wall: number; white: number; dark: number; roof: number; granite: number; two: number;   // (`white`: the paint of the edges. `dark`: shutters and shop frames. `two`: a second wall colour)
}
const sdtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const sdtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const sdtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const sdtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function sdtStart(b: Building, s: Batch, rnd: Rand): SdtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const mat: SdtMat = b.mat === "stone" || b.mat === "brick" ? b.mat : b.mat === "metal" ? "board" : "lap";
  const pale = sdtGrey(b.trim) > 150, wallGrey = sdtGrey(b.wall), dark = pale ? shade(b.accent, Math.min(1, 62 / Math.max(1, sdtGrey(b.accent)))) : b.trim;
  return {
    b, s, M, Mi, R, G, F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.11 : -0.02)), mat, wall: b.wall, white: pale ? b.trim : lerpColor(0xf6f1e6, b.wall, 0.08), dark,
    roof: lerpColor(b.roof, 0x4c5660, 0.25), granite: mat === "stone" ? shade(b.wall, 0.86) : lerpColor(0xa09e98, b.wall, 0.1), two: lerpColor(b.wall, wallGrey > 150 ? b.accent : 0xe8dcc0, 0.45),
  };
}
const sdtRect = (K: SdtKit, A: SdtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function sdtSide(K: SdtKit, A: SdtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const sdtFull = (K: SdtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const sdtParty = (K: SdtKit, A: SdtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const sdtEdge = (K: SdtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.1 : 0.1);
const sdtGrow = (A: SdtR, e: number, o = e): SdtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
const sdtScale = (A: SdtR, f: number): SdtR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const sdtOff = (K: SdtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const sdtFit = (K: SdtKit, A: SdtR, x = 0): SdtR => [Math.max(A[0], -K.e[0] + sdtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - sdtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

// ---- pieces -------------------------------------------------------------------------------------------------------
const sdtLid = (F: SbFace, A: SdtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function sdtFrus(F: SbFace, A: SdtR, y0: number, B: SdtR, y1: number, c: number, sides = "fblr") {
  const P = (R: SdtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as sdtFrus's sides with "t" its top and "u" its underside.
function sdtBox(F: SbFace, A: SdtR, y0: number, y1: number, c: number, parts = "fblrt") {
  sdtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) sdtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) sdtLid(F, A, y0, shade(c, 0.55), -1);
}
// The inner faces of a rail, a parapet or a raised cornice round a plan, which are seen over its top. `sides` as sdtFrus's.
const sdtInner = (F: SbFace, A: SdtR, y0: number, y1: number, c: number, sides = "flr") => { for (const [k, t0, o0, t1, o1, h, i] of [["f", A[0], A[3], A[1], A[3], 0, -1], ["b", A[0], A[2], A[1], A[2], 0, 1], ["l", A[0], A[2], A[0], A[3], 1, 0], ["r", A[1], A[2], A[1], A[3], -1, 0]] as const) if (sides.includes(k)) sbWall(F, t0, o0, t1, o1, h, i, y0, y1, shade(c, 0.84)); };
// sbTri and sbSlope, with a tag, so that they shine after dark.
function sdtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const sdtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { sdtTri(F, p, q, r, h, c, tag); sdtTri(F, p, r, v, h, c, tag); };
const sdtWarm = (F: SbFace, A: SdtR, y: number) => sdtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], SDT_AMBER, SDT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower. sdtHead: how deep a band may hang over windows in storeys fh tall.
const sdtHead = (win: SdtWin, fh: number) => (1 - win.top) * fh - 0.02;
function sdtCornice(K: SdtKit, A: SdtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0) {
  for (const q of [0, 1, 2]) {
    if (q && K.fl[q - 1] === "party") continue;
    const F = sdtSide(K, A, q), o = Math.min(out, F.high); if (o < 0.05) continue;
    sbBar(F, 0, F.L, y - h * 0.45, y, o, c, 0, "ftu"); if (!q) for (const k of [0, 1]) if (!(k ? F.c1 : F.c0)) sdtFine(K.s, () => sbWall(F, k ? F.L - 0.015 : 0.015, 0, k ? F.L - 0.015 : 0.015, o, k ? 1 : -1, 0, y - h * 0.45, y, c)); sdtFine(K.s, () => sbBar(F, 0, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fu"));
    if (brackets && sdtFull(K, F)) sdtFine(K.s, () => { const a = q ? 0 : from, l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); sdtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h, y - h * 0.45 - 0.004, o * 0.8, c, 0, "fe"); }); });
  }
}
// A round or square column with a base and a capital. 10 triangles from afar, or 6.
function sdtColumn(F: SbFace, t: number, o: number, y0: number, y1: number, r: number, c: number, round = true) {
  const [x, z] = sbPt(F, t, o), cap = r * 1.32;
  if (round) F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, 5); else sdtBox(F, [t - r, t + r, o - r, o + r], y0, y1, c, "flr");
  sdtFine(F.s, () => { if (r >= 0.2) sdtBox(F, [t - cap, t + cap, o - cap, o + cap], y0, y0 + 0.22, c, "flrt"); sdtBox(F, [t - cap, t + cap, o - cap, o + cap], y1 - 0.24, y1 - 0.004, c, "flr"); });
}
// A chimney with a cap.
const sdtChimney = (K: SdtKit, t: number, o: number, y0: number, y1: number, c: number, x = 0.95) => {
  sdtBox(K.F, [t - x / 2, t + x / 2, o - 0.4, o + 0.4], y0, y1, c); sdtFine(K.s, () => sdtBox(K.F, [t - x / 2 - 0.09, t + x / 2 + 0.09, o - 0.49, o + 0.49], y1 - 0.34, y1 - 0.12, shade(c, 1.15), "fblrtu"));
};
// A gilded weathervane, and a flag on a pole.
const sdtVane = (K: SdtKit, t: number, o: number, y: number, h = 1.7) => sdtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o); K.s.tubeSeg(x, y + h / 2, z, 0.05, h, SDT_GOLD, 3);
  for (const k of [1, -1]) { sdtTri(F, [t - 0.55, o, y + h * 0.62], [t - 0.55, o, y + h * 0.9], [t + 0.6, o, y + h * 0.76], [0, k, 0], SDT_GOLD); sdtTri(F, [t + 0.35, o, y + h * 0.6], [t + 0.35, o, y + h * 0.92], [t + 0.75, o, y + h * 0.76], [0, k, 0], SDT_GOLD); }
});
const sdtFlag = (K: SdtKit, t: number, o: number, y: number, h: number, c: number) => sdtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o), v = y + h - 0.1; K.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xe0dccc, 3);
  for (const k of [1, -1]) sbSlope(F, [t + 0.07, o, v], [t + 1.6, o + 0.12, v - 0.1], [t + 1.6, o + 0.12, v - 1], [t + 0.07, o, v - 0.92], [0, k, 0], c);
});
// A disc on a wall, and a clock, whose face shines after dark.
function sdtDisc(F: SbFace, t: number, o: number, y: number, r: number, c: number, tag = -1, n = 8) {
  const P = (i: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o, y + Math.sin(a) * r]; };
  for (let i = 1; i + 1 < n; i++) sdtTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c, tag);
}
function sdtClock(F: SbFace, t: number, y: number, r: number, rim: number, o = 0) {
  sdtFine(F.s, () => sdtDisc(F, t, o + 0.035, y, r * 1.2, rim)); sdtDisc(F, t, o + 0.055, y, r, 0xf6ecd0, SDT_SHINE);
  sdtFine(F.s, () => { for (const [a, l, z] of [[0.9, 0.5, 0.072], [-1.2, 0.76, 0.088]]) { const x = Math.sin(a), v = Math.cos(a), g = r * 0.07; sbSlope(F, [t - v * g, o + z, y + x * g], [t + v * g, o + z, y - x * g], [t + x * l * r + v * g, o + z, y + v * l * r - x * g], [t + x * l * r - v * g, o + z, y + v * l * r + x * g], [0, 1, 0], 0x2a2622); } });
}
// A tall window under a round head that rises by `rise` from ys: glass, bars, a white ring and a sill. 8 triangles from afar.
interface SdtArchO { ring?: number; k?: number; o?: number; lit?: boolean; n?: number; m?: number; keep?: boolean; point?: boolean }
function sdtArch(K: SdtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, q: SdtArchO = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = q.point ? 4 : 6, k = q.k ?? 0.2, ring = q.ring ?? K.white, tag = q.lit === false ? -1 : SDT_LAMP;
  const height = (u: number) => (q.point ? 1 - Math.abs(u) ** 1.7 : Math.sqrt(Math.max(0, 1 - u * u)));   // (the head's outline over a share u of its half width)
  const E = (i: number, e: number, z: number): SbP3 => { const u = q.point ? -1 + 2 * i / S : -Math.cos(Math.PI * i / S); return [m + u * (r + e), z, ys + height(u) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, SDT_PANE, tag);
  sdtEach(S, (i) => sdtTri(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], SDT_PANE, tag));
  const edge = () => sdtEach(S, (i) => sbSlope(F, E(i, 0, o + 0.05), E(i + 1, 0, o + 0.05), E(i + 1, k, o + 0.05), E(i, k, o + 0.05), [0, 1, 0], ring)); if (q.keep) edge(); else sdtFine(F.s, edge);
  sdtFine(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.05, y0, ys, ring);
    sbQ(F, t0 - k - 0.06, t1 + k + 0.06, o + 0.09, y0 - 0.2, y0, ring);
    const n = q.n ?? sbRound(r * 2 / 1.2, 2, 5); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.018, y0, ys + rise * height((t - m) / r) - 0.03, ring); }
    const N = q.m ?? sbRound((ys - y0) / 2.4, 1, 2); for (let j = 1; j <= N; j++) { const y = y0 + (ys - y0) * j / N; sbQ(F, t0, t1, o + 0.03, y - 0.04, y + 0.04, ring); }
  });
}

// ---- roofs --------------------------------------------------------------------------------------------------------
// A roof's outline from one eave over the ridge to the other, between x0 and x1 at y, with its ridge at the share `at` across. Its first and last stretches are the eaves' upright boards, SDT_EAVE tall.
const SDT_EAVE = 0.26;
const SDT_SHAPES: Record<string, SdtPt[]> = {
  gable: [[0, 0], [1, 1]],
  gambrel: [[0, 0], [0.34, 0.66], [1, 1]],
  bell: [[0, 0], [0.16, 0.12], [0.44, 0.68], [1, 1]],
  kick: [[0, 0], [0.24, 0.16], [1, 1]],
  trap: [[0, 0], [0.46, 0.42], [0.46, 0.68], [1, 1]],
};
function sdtOutline(shape: string, x0: number, x1: number, y: number, rise: number, at = 0.5): SdtPt[] {
  const m = x0 + (x1 - x0) * at, S = SDT_SHAPES[shape], v = y + SDT_EAVE, up = (e: number) => S.map(([u, h]): SdtPt => [e + (m - e) * u, v + h * rise]);
  return [[x0, y], ...up(x0), ...up(x1).reverse().slice(1), [x1, y]];
}
interface SdtPrism { c?: number; end?: number | [number, number]; trim?: number; along?: boolean; rake?: number; ends?: [boolean, boolean]; glass?: boolean }
// A solid roof over an outline, from e0 to e1. `along`: its ridge runs along the front, the outline is in o from the front back, and e0 and e1 are places t. Else its ridge runs back, the outline is in t and
// its front end, at e1, is a gable with white boards along its rakes. `glass`: an upright stretch in it is a row of windows. `ends`: which ends have rakes.
function sdtPrism(K: SdtKit, P: SdtPt[], e0: number, e1: number, q: SdtPrism = {}) {
  const F = K.F, al = !!q.along, c = q.c ?? K.roof, trim = q.trim ?? K.white, n = P.length, m = (P[0][0] + P[n - 1][0]) / 2, y = P[0][1], at = (p: SdtPt, e: number): SbP3 => (al ? [e, p[0], p[1]] : [p[0], e, p[1]]);
  const end = typeof q.end === "object" ? q.end : [q.end ?? K.wall, q.end ?? K.wall], base = Math.min(P[0][0], P[n - 1][0]), wide = Math.abs(P[n - 1][0] - P[0][0]), top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p = P[i], r = P[i + 1], dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) < 0.01) continue;
    const nx = -dy * Math.sign(P[n - 1][0] - P[0][0]), ny = Math.abs(dx), h: SbP3 = al ? [0, nx, ny] : [nx, 0, ny];   // (the first side climbs and the second falls)
    const eave = i === 0 || i === n - 2, tone = al ? (nx > 0 ? 1.04 : 0.86) : (nx > 0) === (F.da > 0) ? 0.92 : 1.05;
    if (q.glass && al && !eave && Math.abs(dx) < 0.01) { const o = p[0], [a, z] = [Math.min(p[1], r[1]), Math.max(p[1], r[1])]; sbWall(F, e0, o, e1, o, 0, nx, a, z, nx > 0 ? 0xffffff : 0xb8b8b8, SDT_STEEL[0], K.cell + 3, sbRound((e1 - e0) / 2.6, 1), 1 - 62 / 128, 36 / 128); continue; }
    sbSlope(F, at(p, e0), at(p, e1), at(r, e1), at(r, e0), h, eave ? shade(trim, nx > 0 || !al ? 1 : 0.86) : shade(c, tone));
  }
  // (An inner outline, for the rakes' lower edges.)
  const k = q.rake ?? 0.32, inner = P.map(([x, v]): SdtPt => [m + (x - m) * (1 - 2 * k / wide), Math.max(y, y + (v - y) * (1 - k * 1.15 / (top - y)))]);
  for (const [i, e, s] of [[0, e0, -1], [1, e1, 1]] as const) {
    const h: SbP3 = al ? [s, 0, 0] : [0, s, 0], foot: SbP3 = al ? [e, m, y] : [m, e, y], col = shade(end[i], s < 0 && !al ? 0.84 : 0.97), party = al && K.fl[i] === "party" && (i ? e1 > K.w - 0.3 : e0 < 0.3);
    for (let j = 0; j + 1 < n; j++) if (Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) > 0.01) sbTri(F, foot, at(P[j], e), at(P[j + 1], e), h, col);
    if (party || (!al && s < 0) || q.ends?.[i] === false || k <= 0) continue;
    const rakes = () => { for (let j = 0; j + 1 < n; j++) sbSlope(F, at(P[j], e + s * 0.03), at(P[j + 1], e + s * 0.03), at(inner[j + 1], e + s * 0.03), at(inner[j], e + s * 0.03), h, trim); }; if (al) sdtFine(F.s, rakes); else rakes();
  }
  sdtFine(F.s, () => sdtLid(F, al ? [e0, e1, base, base + wide] : [base, base + wide, e0, e1], y, shade(trim, 0.6), -1));
}
// The usual two: a roof whose ridge runs along the front over a plan, and a gable that faces the street with its roof running back. They return the ridge's height.
interface SdtRoof extends SdtPrism { shape?: string; at?: number; eave?: number; side?: number }
function sdtLong(K: SdtKit, A: SdtR, y: number, rise: number, q: SdtRoof = {}): number {
  const E = sdtFit(K, sdtGrow(A, q.side ?? 0.28, q.eave ?? 0.42)); sdtPrism(K, sdtOutline(q.shape ?? "gable", E[3], E[2], y, rise, q.at), E[0], E[1], { ...q, along: true }); return y + SDT_EAVE + rise;
}
function sdtCross(K: SdtKit, A: SdtR, y: number, rise: number, q: SdtRoof = {}): number {
  const E = sdtFit(K, [A[0] - (q.side ?? 0.3), A[1] + (q.side ?? 0.3), A[2], A[3] + (q.eave ?? 0.3)]); sdtPrism(K, sdtOutline(q.shape ?? "gable", E[0], E[1], y, rise, q.at), E[2], E[3], q); return y + SDT_EAVE + rise;
}
// A roof with four slopes over a plan, up to a ridge or a point, or (`flat`) cut off by a deck that is that share of it. An end at a neighbour stands upright. It returns the deck's or the ridge's plan.
function sdtHip(K: SdtKit, A: SdtR, y: number, rise: number, c: number, q: { eave?: number; flat?: number; trim?: number; steep?: number } = {}): SdtR {
  const F = K.F, E = sdtFit(K, sdtGrow(A, q.eave ?? 0.45), 0.03), v = y + SDT_EAVE, trim = q.trim ?? K.white, run = Math.min((E[3] - E[2]) / 2, (E[1] - E[0]) / 2) * (1 - (q.flat ?? 0)), g = [0, 1].map((k) => sdtParty(K, A, k));
  const x = Math.min(run * (q.steep ?? 1), (E[1] - E[0]) / 2), B: SdtR = [E[0] + (g[0] ? 0 : x), E[1] - (g[1] ? 0 : x), E[2] + ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0)), E[3] - ((E[3] - E[2]) / 2) * (1 - (q.flat ?? 0))];
  sdtFrus(F, E, y, E, v, trim); sdtFine(F.s, () => sdtLid(F, E, y, shade(trim, 0.6), -1));
  sdtFrus(F, E, v, B, v + rise, c, `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`); for (const k of [0, 1]) if (g[k]) sdtFrus(F, E, v, B, v + rise, K.wall, k ? "r" : "l");
  if (q.flat) sdtLid(F, B, v + rise, shade(c, 0.85));
  return B;
}
// A mansard over a plan: a steep skirt of slate with a paler band across it, and a curb round a flat top. `kind`: 0 straight, 1 flared at its foot, 2 rounded. It returns the plan of its top, whose lid is at y + h + 0.3.
function sdtMansard(K: SdtKit, A: SdtR, y: number, h: number, run: number, kind: number, c = K.roof, trim = K.white): SdtR {
  const F = K.F, E = sdtFit(K, sdtGrow(A, 0.34), 0.045), g = [0, 1].map((k) => sdtParty(K, A, k)), sides = `fb${g[0] ? "" : "l"}${g[1] ? "" : "r"}`, L = [[[0.33, 0.34], [0.66, 0.67], [1, 1]], [[0.5, 0.26], [0.78, 0.62], [1, 1]], [[0.14, 0.38], [0.42, 0.74], [1, 1]]][kind], full = run + 0.34;
  const at = (u: number): SdtR => [E[0] + (g[0] ? 0 : full * u), E[1] - (g[1] ? 0 : full * u), E[2] + full * u, E[3] - full * u]; let P = E, v = y + 0.2;
  sdtFrus(F, E, y, E, v, trim); sdtFine(F.s, () => sdtLid(F, E, y, shade(trim, 0.6), -1));
  L.forEach(([u, k], i) => { const Q = at(u), z = y + 0.2 + (h - 0.2) * k; sdtFrus(F, P, v, Q, z, i === 1 ? lerpColor(c, 0xb8b0a8, 0.3) : c, sides); sdtEach(2, (e) => { if (g[e]) sdtFrus(F, P, v, Q, z, K.wall, e ? "r" : "l"); }); P = Q; v = z; });
  const T = sdtFit(K, sdtGrow(P, 0.1)); sdtFrus(F, T, v, T, v + 0.3, trim); sdtLid(F, T, v + 0.3, shade(c, 0.82)); return P;
}
// A cap on a tower: "pyramid", "flare" (a spire with a flared foot), "bell" (a square dome that turns out at its foot), "needle", or "cut" (a steep roof cut off flat inside an iron rail). It returns its top.
function sdtCap(K: SdtKit, A: SdtR, y: number, h: number, kind: string, c = K.roof, eave = 0.36): number {
  const F = K.F, E = sdtFit(K, sdtGrow(A, eave), 0.04), v = y + 0.24; sdtFrus(F, E, y, E, v, K.white); sdtFine(F.s, () => sdtLid(F, E, y, shade(K.white, 0.6), -1));
  const L: Record<string, SdtPt[]> = { pyramid: [[1, 0], [0, 1]], flare: [[1, 0], [0.58, 0.2], [0, 1]], needle: [[1, 0], [0.46, 0.12], [0, 1]], bell: [[1, 0], [0.8, 0.16], [0.7, 0.5], [0.36, 0.86], [0, 1]], cut: [[1, 0], [0.72, 0.4], [0.56, 1]] }, P = L[kind];
  for (let i = 0; i + 1 < P.length; i++) sdtFrus(F, sdtScale(E, P[i][0]), v + h * P[i][1], sdtScale(E, P[i + 1][0]), v + h * P[i + 1][1], shade(c, i % 2 ? 0.94 : 1.04));
  const m = (E[0] + E[1]) / 2, o = (E[2] + E[3]) / 2;
  if (kind === "cut") { const B = sdtScale(E, 0.56); sdtLid(F, B, v + h, shade(c, 0.75)); sdtCrest(K, B, v + h); } else sdtVane(K, m, o, v + h - 0.2, 1.4 + h * 0.06);
  return v + h;
}
// An iron cresting along the front of a flat top, and a white railing round one.
const sdtCrest = (K: SdtKit, A: SdtR, y: number) => sdtFine(K.s, () => { const n = sbRound((A[1] - A[0]) / 0.7, 2, 12), p = (A[1] - A[0]) / n; for (const u of [0.18, 0.44]) sbQ(K.F, A[0], A[1], A[3] - 0.03, y + u, y + u + 0.07, SDT_IRON); for (const h of [1, -1]) sdtEach(n, (i) => sbTri(K.F, [A[0] + p * i, A[3] - 0.02, y], [A[0] + p * (i + 1), A[3] - 0.02, y], [A[0] + p * (i + 0.5), A[3] - 0.02, y + 0.8], [0, h, 0], SDT_IRON)); });
function sdtRailing(K: SdtKit, A: SdtR, y: number, h = 0.95) {
  const F = K.F, c = K.white, x = 0.13;
  for (const t of [A[0], A[1] - 2 * x]) for (const o of [A[2], A[3] - 2 * x]) sdtBox(F, [t, t + 2 * x, o, o + 2 * x], y, y + h + 0.18, c, "flrt");
  const B = sdtGrow(A, -x); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) sdtFrus(F, B, y + k, B, y + k + u, c, "flr");
  sdtFine(F.s, () => { const n = sbRound((A[1] - A[0]) / 0.55, 2, 18), p = (B[1] - B[0]) / n; sdtFrus(F, B, y + h - 0.14, B, y + h, c, "b"); for (const [k, u] of [[h - 0.14, 0.14], [0.14, 0.1]]) sdtInner(F, sdtGrow(B, -0.02), y + k, y + k + u, c, "flrb"); for (let i = 1; i < n; i++) sbQ(F, B[0] + p * i - 0.05, B[0] + p * i + 0.05, B[3] - 0.012, y + 0.2, y + h - 0.1, c); });
}
// A dormer on a slope, its front at o, `back` deep: "gable", "round" or "shed", whose roof falls to the front. 14 to 18 triangles from afar.
interface SdtDormer { kind?: string; roof?: number; wall?: number; crop?: SbCrop; panes?: number; cell?: number; F?: SbFace; back?: boolean; fall?: number }   // (`back`: a rear wall, where it stands out of a roof that falls away behind it. `fall`: how steep the slope it stands on is, which it then runs back into until the slope covers it)
function sdtDormer(K: SdtKit, t: number, x: number, o: number, y: number, h: number, deep: number, q: SdtDormer = {}) {
  const F = q.F ?? K.F, s = F.s, kind = q.kind ?? "gable", roof = q.roof ?? K.roof, wall = q.wall ?? K.white, a = t - x / 2, z = t + x / 2, e = kind === "round" ? 0.08 : 0.2, y1 = y + h, lift = kind === "round" ? x * 0.34 : x * 0.5, back = !q.fall ? deep : kind === "shed" ? Math.max(deep, h / Math.max(0.2, q.fall - 0.28)) : Math.max(deep, (h + lift) / q.fall), up = kind !== "shed" ? lift : q.fall ? back * 0.28 : 0.6;
  sbQ(F, a, z, o, y, y1, wall);
  for (const [u, k] of [[a, -1], [z, 1]] as const) sdtFine(s, () => sbSlope(F, [u, o, y], [u, o - back, y], [u, o - back, y1 + (kind === "shed" ? up - 0.12 : 0)], [u, o, y1], [k, 0, 0], shade(wall, 0.88)));
  if (kind === "shed") {
    const p: SbP3 = [a - e, o + 0.34, y1 - 0.04], r: SbP3 = [z + e, o + 0.34, y1 - 0.04]; sbSlope(F, p, r, [z + e, o - back, y1 + up], [a - e, o - back, y1 + up], [0, 0, 1], roof);
    sdtFine(s, () => { sbQ(F, a - e, z + e, o + 0.34, y1 - 0.22, y1 - 0.04, K.white); sbFlat(F, a - e, z + e, o, o + 0.34, y1 - 0.22, shade(K.white, 0.6), -1); for (const [u, k] of [[a - e, -1], [z + e, 1]] as const) sbSlope(F, [u, o + 0.34, y1 - 0.22], [u, o + 0.34, y1 - 0.04], [u, o - back, y1 + up], [u, o - back, y1 + up - 0.18], [k, 0, 0], K.white); });
  } else {
    const P: SdtPt[] = kind === "round" ? [0, 1, 2, 3].map((i) => { const f = Math.PI * i / 3; return [t - Math.cos(f) * (x / 2 + e), y1 + Math.sin(f) * up]; }) : [[a - e, y1 - 0.14], [t, y1 + up], [z + e, y1 - 0.14]];
    for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1], dt = r[0] - p[0], dy = r[1] - p[1]; sbSlope(F, [p[0], o + 0.2, p[1]], [r[0], o + 0.2, r[1]], [r[0], o - back, r[1]], [p[0], o - back, p[1]], [-dy, 0, dt], shade(roof, dy < 0 ? 0.92 : 1.06)); }
    sbTri(F, [a, o + 0.004, y1 - 0.1], [z, o + 0.004, y1 - 0.1], [t, o + 0.004, y1 + up * 0.93], [0, 1, 0], wall);
    sdtFine(s, () => { for (let i = 0; i + 1 < P.length; i++) { const p = P[i], r = P[i + 1]; sbSlope(F, [p[0], o + 0.2, p[1]], [r[0], o + 0.2, r[1]], [r[0], o + 0.2, r[1] - 0.2], [p[0], o + 0.2, p[1] - 0.2], [0, 1, 0], K.white); } });
  }
  if (q.back) sdtFine(s, () => { sbWall(F, a, o - back, z, o - back, 0, -1, y, y1, shade(wall, 0.84)); sbTri(F, [a - e, o - back, y1 - 0.1], [z + e, o - back, y1 - 0.1], [t, o - back, y1 + up], [0, -1, 0], shade(wall, 0.84)); });
  const n = q.panes ?? 1, p = x / n; sdtEach(n, (i) => sbPic(F, a + p * (i + 0.13), a + p * (i + 0.87), o + 0.024, y + h * 0.1, y1 - 0.08, q.crop ?? SDT_PANES, 0xffffff, K.cell + (q.cell ?? 0) + i));
}

// ---- what stands on a roof ----------------------------------------------------------------------------------------
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function sdtRings(F: SbFace, t: number, o: number, P: SdtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? SDT_LAMP : -1;
    if (r < 0.02) sdtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) sdtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else sdtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// An open top to a square tower: four white posts, a bell, and lamplight under its ceiling. It returns the posts' top.
function sdtBelfry(K: SdtKit, A: SdtR, y: number, h: number, q: { bell?: boolean; c?: number; arch?: boolean } = {}): number {
  const F = K.F, c = q.c ?? K.white, x = Math.min(0.5, (A[1] - A[0]) * 0.17), t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, r = (A[1] - A[0]) * 0.2;
  for (const a of [A[0], A[1] - x]) for (const e of [A[2], A[3] - x]) { const P: SdtR = [a, a + x, e, e + x]; sdtBox(F, P, y, y + h, c, a < t ? "fr" : "fl"); sdtFine(F.s, () => sdtBox(F, P, y, y + h, c, a < t ? "bl" : "br")); }
  sdtFine(F.s, () => {
    const B = sdtGrow(A, 0.05); sdtBox(F, B, y + h * 0.92, y + h - 0.004, shade(c, 1.05), "fblr"); sdtBox(F, B, y + 0.02, y + 0.16, c); sdtWarm(F, sdtGrow(A, -0.02), y + h - 0.02);
    if (q.arch !== false) { const w = sdtSide(K, A, 0), g = Math.min((w.L - 2 * x) / 2, h * 0.4); sbArch(w, x, w.L - x, y + h * 0.92 - g, g, y + h * 0.92 + 0.02, -0.04, c, 4); }
    sbQ(F, A[0] + x, A[1] - x, A[3] - 0.1, y + 0.16, y + 0.75, shade(c, 0.95)); sbWall(F, A[0] + x, A[3] - 0.12, A[1] - x, A[3] - 0.12, 0, -1, y + 0.16, y + 0.75, shade(c, 0.84));
    if (q.bell !== false) { sdtRings(F, t, o, [[r, y + h * 0.34], [r * 0.8, y + h * 0.42], [r * 0.6, y + h * 0.7], [0, y + h * 0.8]], () => 0xb08c3e, 6); sdtRings(F, t, o, [[0.04, y + h * 0.78], [0.04, y + h - 0.03]], () => shade(c, 0.6), 3); }   // (the bell, and the rod it hangs from)
  });
  return y + h;
}
// An eight-sided lantern of white posts and lit panes under a dome ("dome"), a bell-shaped roof ("bell") or a spire ("spire"). It returns its top.
function sdtLantern(K: SdtKit, t: number, o: number, r: number, y: number, h: number, roof: string, c = K.roof, n = 8): number {
  const F = K.F, v = y + h, top = roof === "spire" ? r * 4.4 : roof === "bell" ? r * 1.7 : r * 1.15;
  sdtFine(F.s, () => sdtRings(F, t, o, [[r, y], [r, y + h * 0.24], [r * 0.9, y + h * 0.25]], () => K.white, n)); sdtRings(F, t, o, [[r * 0.93, y], [r * 0.93, v - 0.02]], () => SDT_PANE, n, () => true);
  sdtFine(F.s, () => {
    sdtEach(n, (i) => { const a = Math.PI * 2 * (i + 0.5) / n; if (Math.sin(a) < -0.7) return; const [x, z] = sbPt(F, t + Math.cos(a) * r * 0.97, o + Math.sin(a) * r * 0.97); K.s.tubeSeg(x, y + h * 0.62, z, r * 0.12, h * 0.76, K.white, 3); });
    sdtRings(F, t, o, [[r * 0.9, v - 0.1], [r * 1.2, v - 0.06], [r * 1.2, v + 0.1]], () => K.white, n);
  });
  const P: SdtPt[] = roof === "spire" ? [[1.2, 0], [0.62, 0.12], [0, 1]] : roof === "bell" ? [[1.2, 0], [0.76, 0.2], [0.56, 0.58], [0, 1]] : [[1.2, 0], [0.92, 0.42], [0.5, 0.85], [0, 1]];
  sdtRings(F, t, o, P.map(([u, k]): SdtPt => [u * r, v + 0.1 + top * k]), () => c, n); sdtVane(K, t, o, v + top - 0.1, 1.2 + r * 0.4); return v + top;
}
// A long monitor on a roof, with panes along its front and back, under a low roof of its own. It returns its top.
function sdtMonitor(K: SdtKit, A: SdtR, y: number, h: number, rise: number, c = K.roof): number {
  const F = K.F, W = sdtSide(K, A, 0), n = sbRound(W.L / 2.6, 1); sdtBox(F, A, y, y + h, K.wall, "flrb"); sbQ(W, 0.2, W.L - 0.2, 0.03, y + 0.3, y + h - 0.12, 0xffffff, SDT_STEEL[0], K.cell + 5, n, 1 - 62 / 128, 36 / 128);
  sdtFine(F.s, () => { for (let i = 0; i <= n; i++) { const t = 0.2 + (W.L - 0.4) * i / n; sbQ(W, t - 0.1, t + 0.1, 0.05, y + 0.12, y + h, K.white); } }); return sdtLong(K, A, y + h, rise, { c, end: K.wall, side: 0.24, eave: 0.3 });
}
// A flat top with a parapet, `ph` tall, on every side.
function sdtFlat(K: SdtKit, A: SdtR, y: number, ph: number, c: number, cap = K.white) {
  sdtLid(K.F, A, y + 0.02, lerpColor(K.roof, 0x9a9184, 0.4));
  for (const q of [0, 1, 2, 3]) {
    const E = sdtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; sbQ(E, e, E.L - e, side ? -e : 0, y, y + ph, q ? shade(c, 0.94) : c);
    sdtFine(K.s, () => { sbWall(E, 0.24, -0.24, E.L - 0.24, -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

// ---- storeys ------------------------------------------------------------------------------------------------------
type SdtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
// A wall of one material, in one quad: clapboards and upright boards are crops of tiles, whose lines run on however wide it is.
function sdtCover(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: SdtMat, o = 0) {
  const h = y1 - y0, l = t1 - t0; if (l < 0.02 || h < 0.02) return;
  if (mat === "lap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.02, 0.1, 0, Math.max(0.2, h / 3.4)); else if (mat === "board") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, l / 3.4, 0.06, 0.6); else if (mat === "plain") sbQ(F, t0, t1, o, y0, y1, c);
  else sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, mat === "stone" ? 2 : 0), 0, Math.max(0.2, l / 3.2), 0, Math.max(0.2, h / 3.2));
}
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. `l`, `r`: the height over which a side inside the lot shows over what stands against it. It returns its top.
function sdtMass(K: SdtKit, A: SdtR, y0: number, n: number, fh: number, c: number, skin: SdtSkin, q: { l?: number; r?: number; seed?: number } = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined);
  sbBody(K.b, K.s, sdtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH, n);
  for (const k of skins) {
    const F = sdtSide(K, A, k), hid = k ? sdtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    sdtFine(K.s, () => { if (k || !skins.includes(2)) sbWall(F, F.L, -0.06, F.L, 0, 1, 0, y0, y, shade(c, 0.9)); if (!k && !skins.includes(1)) sbWall(F, 0, -0.06, 0, 0, -1, 0, y0, y, shade(c, 0.9)); });   // (the skin stands clear of the solid)
    if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
  }
  if ([0, 1].some((k) => sdtParty(K, A, k))) sdtFine(K.s, () => sdtLid(K.F, A, y, shade(c, 0.9))); return y;
}
// A wall with a column of windows to a bay. `n`: how many columns the front has, between `in` and `out` from its ends, or either side of a middle `gap`. `back`: the colour of what stands behind each sash
// close by: shutters, or (`lintel`) a stone lintel and sill. `at`: the front's columns, one by one. `cut`: how much of each side, from the front back, a tower stands over. `corner`: boards or quoins down its ends. `belt`: a band between storeys. `pier`: piers of that width between bays.
interface SdtWall { win: SdtWin; pitch: number; at?: number[]; mat?: SdtMat; n?: number; in?: number; out?: number; cut?: number[]; gap?: number; back?: number; lintel?: boolean; corner?: number; belt?: number; pier?: number; pc?: number; pair?: number; frame?: number }
// (`cut`: that of the side.)
const sdtCut = (K: SdtKit, F: SbFace, cut?: number[]) => (F.which ? cut?.[(K.flip ? 3 - F.which : F.which) - 1] ?? 0 : 0);
const sdtCols = (L: number, W: SdtWall, front = true, cut = 0): number[] => {
  if (front && W.at) return W.at;
  const a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0), gap = front ? W.gap ?? 0 : 0, k = Math.max(1, front && W.n ? W.n : sbRound((z - a - gap) / Math.max(W.pitch, L / 10), 1)), p = (z - a - gap) / k;
  return Array.from({ length: k }, (_, i) => a + p * (i + 0.5) + (gap && i >= k / 2 ? gap : 0));
};
const sdtSash = (K: SdtKit, F: SbFace, t: number, x: number, y: number, h: number, win: SdtWin, W: { back?: number; lintel?: boolean; frame?: number }, cell: number) => {
  const a = y + h * win.foot, z = y + h * win.top; if (W.back !== undefined && win.crop) { if (W.lintel) sbQ(F, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, W.back); else sbQ(F, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, W.back); }
  if (win.crop) sbPic(F, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, W.frame ?? K.white, cell);
};
const sdtWalls = (K: SdtKit, W: SdtWall): SdtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, top = y0 + n * fh, full = sdtFull(K, F), front = F.which === 0, mat = W.mat ?? K.mat, w = W.win; sdtCover(F, 0, L, y0, top, c, mat);
  const cut = sdtCut(K, F, W.cut), cols = full ? sdtCols(L, W, front, cut) : sdtCols(L, { win: w, pitch: 5 }, false, cut), p = Math.min(L, ...cols.slice(1).map((t, i) => t - cols[i])), at = W.pair && full && p > 2 * w.w + 0.9 ? cols.flatMap((t) => [t - W.pair! / 2, t + W.pair! / 2]) : cols, x = Math.min(w.w, p * 0.8);
  at.forEach((t, i) => sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, w.tile, K.cell + i + seed + w.x0 / 128, (w.x1 - w.x0) / 128, 0, n));
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) if (full || t < 1) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, top, W.corner);
  if (!full) return;
  sdtFine(F.s, () => { if (w.crop || W.back !== undefined) at.forEach((t, i) => sdtEach(n, (f) => sdtSash(K, F, t, x, y0 + f * fh, fh, w, { ...W, back: p < x + 1 && !W.lintel ? undefined : W.back }, K.cell + i * 3 + f + seed))); });
  if (W.belt !== undefined) sdtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.078, y0 + f * fh - 0.14, y0 + f * fh + 0.12, W.belt!); });
  if (W.pier) { const u = W.pier / 2, col = W.pc ?? shade(c, 1.06), a = front ? W.in ?? 0 : cut, z = L - (front ? W.out ?? W.in ?? 0 : 0); for (let i = 0; i <= cols.length; i++) { const t = sdtClamp(i ? i < cols.length ? (cols[i - 1] + cols[i]) / 2 : z : a, a + u + 0.02, z - u - 0.02); sbQ(F, t - u, t + u, 0.14, y0, top, col); sdtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, t + k * u, 0, t + k * u, 0.14, k, 0, y0, top, shade(col, 0.84)); }); } }
};
// Tall round-headed windows through the first `h` storeys, one to a bay, and a row of small windows in each storey over them. `lit`: the share of them lit after dark.
interface SdtHall extends SdtArchO { h: number; n?: number; pitch?: number; in?: number; out?: number; cut?: number[]; gap?: number; most?: number; mat?: SdtMat; corner?: number; pier?: number; pc?: number; flat?: number; back?: number; share?: number; win?: SdtWin }
const sdtGreat = (K: SdtKit, W: SdtHall): SdtSkin => (F, y0, n, fh, c, seed) => {
  if (!sdtFull(K, F)) { sdtWalls(K, { win: W.win ?? SDT_ROUND, pitch: 4, mat: W.mat, corner: W.corner, cut: W.cut })(F, y0, n, fh, c, seed); return; }
  const L = F.L, front = F.which === 0, h = Math.min(W.h, n), a0 = front ? W.in ?? 0.4 : 0.4 + sdtCut(K, F, W.cut), gap = front ? W.gap ?? 0 : 0, room = L - a0 - (front ? W.out ?? a0 : 0.4) - gap, m = front && W.n ? W.n : sbRound(room / Math.max(W.pitch ?? 3.4, room / 6), 1), p = room / m, x = Math.min(p * 0.6, W.most ?? 2.3, h * fh * 0.5);
  sdtCover(F, 0, L, y0, y0 + n * fh, c, W.mat ?? K.mat); const ye = y0 + h * fh - 0.7, r = W.flat ?? (W.point ? x * 0.8 : x / 2);
  sdtEach(m, (i) => {
    const t = a0 + p * (i + 0.5) + (gap && i >= m / 2 ? gap : 0); if (W.back !== undefined) sdtFine(F.s, () => sbQ(F, t - x / 2 - 0.62, t + x / 2 + 0.62, 0.02, y0 + 0.7, ye - r, W.back!));
    sdtArch(K, F, t - x / 2, t + x / 2, y0 + 0.6, ye - r, r, { ...W, lit: K.M(60 + i + seed) < (W.share ?? 0.7) });
    for (let f = h; f < n; f++) { const w = W.win ?? SDT_SIX, u = Math.min(w.w, p * 0.6); sbQ(F, t - u / 2, t + u / 2, 0.026, y0 + f * fh, y0 + (f + 1) * fh, c, w.tile, K.cell + i + f + w.x0 / 128, (w.x1 - w.x0) / 128, 0, 1); sdtFine(F.s, () => sdtSash(K, F, t, u, y0 + f * fh, fh, w, {}, K.cell + i + f)); }
    if (W.pier && i < m - 1 && !(gap && i === m / 2 - 1)) { const q = t + p / 2, u = W.pier / 2, col = W.pc ?? K.white; sbQ(F, q - u, q + u, 0.13, y0, y0 + n * fh, col); sdtFine(F.s, () => { for (const k of [-1, 1]) sbWall(F, q + k * u, 0, q + k * u, 0.13, k, 0, y0, y0 + n * fh, shade(col, 0.84)); }); }
  });
  if (W.corner !== undefined) for (const t of [0.2, L - 0.2]) sbQ(F, t - 0.18, t + 0.18, 0.062, y0, y0 + n * fh, W.corner);
};
// Bands of steel-framed glass, a storey each, between `m` of wall at either end, with posts every `pier` m.
const sdtBands = (K: SdtKit, q: { mat?: SdtMat; m?: number; pier?: number; pc?: number; sill?: number } = {}): SdtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = sdtFull(K, F), m = full ? q.m ?? 0.5 : L * 0.28, k = sbRound((L - 2 * m) / 2.7, 1); sdtCover(F, 0, L, y0, y0 + n * fh, c, q.mat ?? "board");
  sdtEach(n, (f) => sbQ(F, m, L - m, 0.026, y0 + f * fh + (q.sill ?? 0.8), y0 + (f + 1) * fh - 0.45, 0xffffff, SDT_STEEL[0], K.cell + f * 5 + seed, k, f + 1 - 62 / 128, 36 / 128));
  if (q.pier && full) { const i1 = sbRound((L - 2 * m) / q.pier, 1); for (let i = 0; i <= i1; i++) { const t = m + (L - 2 * m) * i / i1; sbQ(F, t - 0.14, t + 0.14, 0.09, y0, y0 + n * fh, q.pc ?? K.dark); } }
};

// ---- porches and bays ---------------------------------------------------------------------------------------------
// Porches in front of a wall at `back`, `n` storeys up from y0 to columns at `front`: decks, railings, and lamplight on their ceilings. `board`: boarded rails in place of balusters. It returns the columns' places.
interface SdtGallery { posts: number; c?: number; r?: number; round?: boolean; board?: boolean; arch?: boolean; decks?: boolean }
function sdtGallery(K: SdtKit, t0: number, t1: number, back: number, front: number, y0: number, n: number, fh: number, q: SdtGallery): number[] {
  const F = K.F, s = K.s, c = q.c ?? K.white, r = q.r ?? 0.2, y1 = y0 + n * fh, a = t0 + r * 1.4 + 0.04, z = t1 - r * 1.4 - 0.04, o = front - r * 1.4 - 0.05, k = Math.max(1, q.posts - 1), ts = Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k);
  const posts = () => { for (const t of ts) sdtColumn(F, t, o, y0 + 0.01, y1 - 0.36, r, c, q.round); }; if (r < 0.2) sdtFine(s, posts); else posts();
  sdtBox(F, [t0 + 0.03, t1 - 0.03, back - 0.05, front - 0.03], y1 - 0.4, y1 - 0.006, c, "flr"); sdtFine(s, () => sdtWarm(F, [t0 + 0.04, t1 - 0.04, back + 0.01, front - 0.05], y1 - 0.38));
  if (q.decks !== false) for (let f = 1; f < n; f++) { const y = y0 + f * fh; sdtBox(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y - 0.24, y + 0.03, c, "flr"); sdtLid(F, [t0 + 0.05, t1 - 0.05, back - 0.05, front - 0.09], y + 0.03, lerpColor(K.roof, 0xa89880, 0.55)); sdtFine(s, () => sdtWarm(F, [t0 + 0.06, t1 - 0.06, back + 0.01, front - 0.1], y - 0.25)); }
  sdtEach(q.decks === false ? 1 : n, (f) => {
    const y = y0 + f * fh + 0.03, e = o + r * 0.3; if (q.board) { sbQ(F, t0 + 0.06, t1 - 0.06, e, y, y + 0.95, shade(c, 0.95)); sdtFine(s, () => { sbWall(F, t0 + 0.06, e - 0.05, t1 - 0.06, e - 0.05, 0, -1, y, y + 0.95, shade(c, 0.8)); sbFlat(F, t0 + 0.06, t1 - 0.06, e - 0.05, e, y + 0.95, c); for (const [t, h] of [[t0 + 0.06, -1], [t1 - 0.06, 1]]) sbWall(F, t, e - 0.05, t, e, h, 0, y, y + 0.95, shade(c, 0.88)); }); return; }
    sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.84, y + 0.96, c);
    sdtFine(s, () => { sbQ(F, t0 + 0.06, t1 - 0.06, e, y + 0.12, y + 0.2, c); const m = sbRound((t1 - t0) / 0.95, 3, 11); for (let i = 1; i < m; i++) { const t = t0 + (t1 - t0) * i / m; sbQ(F, t - 0.04, t + 0.04, e - 0.012, y + 0.18, y + 0.86, c); } });
  });
  if (q.arch) sdtFine(s, () => { for (let i = 0; i + 1 < ts.length; i++) { const p = ts[i] + r, u = ts[i + 1] - r, g = Math.min(0.8, (u - p) / 2); sdtEach(q.decks === false ? 1 : n, (f) => sbArch(F, p, u, y0 + (f + 1) * fh - 0.36 - g, g, y0 + (f + 1) * fh - 0.22, o + 0.02, c, 3)); } });
  return ts;
}
// A bay window with three sides through `n` storeys, on a face, out by `out`. `roof`: a hipped cap over it. 21 triangles from afar.
function sdtBay(K: SdtKit, F: SbFace, t: number, x: number, out: number, y0: number, n: number, fh: number, c: number, q: { win?: SdtWin; roof?: number; square?: boolean; cell?: number; trim?: number } = {}) {
  const e = Math.min(out, F.high - 0.04), g = q.square ? 0.02 : Math.min(e, x * 0.28), y1 = y0 + n * fh, win = q.win ?? SDT_SIX, trim = q.trim ?? K.white, P: SdtPt[] = [[t - x / 2, 0], [t - x / 2 + g, e], [t + x / 2 - g, e], [t + x / 2, 0]]; if (e < 0.25) return;
  for (let i = 0; i < 3; i++) {
    const p = P[i], r = P[i + 1], l = Math.hypot(r[0] - p[0], r[1] - p[1]), nx = -(r[1] - p[1]) / l, nz = (r[0] - p[0]) / l, m = i === 1 ? Math.max(1, Math.round(l / 1.7)) : 1, at = (u: number, k: number): SdtPt => [p[0] + (r[0] - p[0]) * u + nx * k, p[1] + (r[1] - p[1]) * u + nz * k];
    sbWall(F, p[0], p[1], r[0], r[1], nx, nz, y0, y1, shade(c, [0.96, 1.02, 0.9][i]));
    if (l > 0.6) sdtEach(m, (j) => { const u = Math.min(win.w, l / m * 0.82) / 2 / l, v = (j + 0.5) / m, a = at(v - u, 0.024), z = at(v + u, 0.024); sbWall(F, a[0], a[1], z[0], z[1], nx, nz, y0, y1, c, win.tile, K.cell + (q.cell ?? 0) + i + j + win.x0 / 128, (win.x1 - win.x0) / 128, 0, n); if (win.crop) sdtFine(F.s, () => { const b = at(v - u, 0.05), d = at(v + u, 0.05), k = win.crop!; sdtEach(n, (f) => sbWall(F, b[0], b[1], d[0], d[1], nx, nz, y0 + (f + win.foot) * fh, y0 + (f + win.top) * fh, K.white, k[0], K.cell + i + f + j + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128)); }); });
    sdtFine(F.s, () => { for (let f = 0; f <= n; f++) { const a = at(0.01, 0.07), z = at(0.99, 0.07); sbWall(F, a[0], a[1], z[0], z[1], nx, nz, y0 + f * fh - (f ? 0.2 : 0), y0 + f * fh + (f < n ? 0.16 : 0), trim); } });
  }
  sdtFine(F.s, () => sbSlope(F, [P[0][0], 0, y0], [P[1][0], e, y0], [P[2][0], e, y0], [P[3][0], 0, y0], [0, 0, -1], shade(c, 0.5)));
  if (q.roof === undefined) { sbSlope(F, [P[0][0], 0, y1], [P[1][0], e, y1], [P[2][0], e, y1], [P[3][0], 0, y1], [0, 0, 1], trim); return; }
  const k = 0.14, h = 0.75, a: SbP3 = [P[0][0] - k, 0.01, y1], u: SbP3 = [P[1][0] - k, Math.min(e + k, F.high), y1], v: SbP3 = [P[2][0] + k, Math.min(e + k, F.high), y1], z: SbP3 = [P[3][0] + k, 0.01, y1], p: SbP3 = [t - x * 0.2, 0.01, y1 + h], r: SbP3 = [t + x * 0.2, 0.01, y1 + h];
  sbTri(F, a, u, p, [-1, 0.6, 1], shade(q.roof, 1.05)); sbSlope(F, u, v, r, p, [0, 1, 1], q.roof); sbTri(F, v, z, r, [1, 0.6, 1], shade(q.roof, 0.88));
}
// A tower of eight sides, with windows on those that face the street, from y0 through `n` storeys. The wall or the neighbour beside it covers part of the side next to the front, which has windows only over
// the wall's `low` storeys, and all of the side after that. It returns its top.
function sdtTurret(K: SdtKit, t: number, o: number, r: number, y0: number, n: number, fh: number, c: number, low: number, win = SDT_SIX): number {
  const F = K.F, N = 8, y = y0 + n * fh, V = (i: number, q: number): SdtPt => { const a = Math.PI * 2 * (i + 0.5) / N; return [t + Math.cos(a) * q, o + Math.sin(a) * q]; }; sdtRings(F, t, o, [[r, y0], [r, y]], () => c, N); sdtFine(K.s, () => sdtRings(F, t, o, [[r * 0.5, y0 - 0.02], [r, y0]], () => shade(c, 0.55), N));
  const shut = [t < K.w / 2 || K.fl[1] === "party", t > K.w / 2 || K.fl[0] === "party"];   // (toward w, and toward 0)
  for (let i = -1; i < 4; i++) {
    const k0 = i === 1 || !shut[i > 1 ? 1 : 0] ? 0 : i === 0 || i === 2 ? low : n; if (k0 >= n) continue; const yw = y0 + k0 * fh;
    const p = V(i, 1), q = V(i + 1, 1), hx = (p[0] + q[0]) / 2 - t, hz = (p[1] + q[1]) / 2 - o, l = Math.hypot(hx, hz), at = (u: number, k: number): SdtPt => { const a = V(i, r), z = V(i + 1, r); return [a[0] + (z[0] - a[0]) * u + hx / l * k, a[1] + (z[1] - a[1]) * u + hz / l * k]; }, a = at(0.14, 0.025), b = at(0.86, 0.025);
    sbWall(F, a[0], a[1], b[0], b[1], hx, hz, yw, y, c, win.tile, K.cell + 9 + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, n - k0); const e = at(0.12, 0.05), g = at(0.88, 0.05), k = win.crop; if (k) sdtFine(K.s, () => sdtEach(n - k0, (f) => sbWall(F, e[0], e[1], g[0], g[1], hx, hz, yw + (f + win.foot) * fh, yw + (f + win.top) * fh, K.white, k[0], K.cell + 9 + i + f + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128)));
  }
  sdtFine(K.s, () => { for (let f = 1; f <= n; f++) for (let i = -1; i < 4; i++) { const p = V(i, r + 0.07), q = V(i + 1, r + 0.07); sbWall(F, p[0], p[1], q[0], q[1], p[0] + q[0] - 2 * t, p[1] + q[1] - 2 * o, y0 + f * fh - 0.2, y0 + f * fh + (f < n ? 0.12 : 0), K.white); } }); return y;
}
// How far in from an end of the design a tower's middle stands, so that its side keeps sdtEdge, and at a neighbour its roof keeps to the lot. Its middle stands SDT_FACE of its radius behind its front.
const SDT_FACE = Math.cos(Math.PI / 8), sdtSet = (K: SdtKit, k: number, r: number) => r * SDT_FACE + (K.fl[k] === "party" ? r * 0.14 + 0.04 : sdtEdge(K, k));
// A round roof on it.
function sdtCone(K: SdtKit, t: number, o: number, r: number, y: number, h: number, kind: "cone" | "bell" | "dome", c = K.roof): number {
  const P: SdtPt[] = kind === "cone" ? [[1.14, 0], [0.8, 0.16], [0, 1]] : kind === "bell" ? [[1.14, 0], [0.84, 0.16], [0.7, 0.48], [0.3, 0.76], [0, 1]] : [[1.14, 0], [0.96, 0.34], [0.6, 0.78], [0, 1]]; sdtRings(K.F, t, o, [[r * 1.14, y - 0.004], [r * 1.14, y + 0.24]], () => K.white, 8);
  sdtFine(K.s, () => sdtRings(K.F, t, o, [[r * 0.98, y - 0.006], [r * 1.14, y - 0.004]], () => shade(K.white, 0.6), 8)); sdtRings(K.F, t, o, P.map(([u, k]): SdtPt => [u * r, y + 0.24 + h * k]), () => c, 8); sdtVane(K, t, o, y + h, 1.7); return y + h + 0.24;
}

// ---- the ground floor ---------------------------------------------------------------------------------------------
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function sdtCore(K: SdtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b), win = K.mat === "lap" ? FACADE.SIDING : FACADE.VICT_SASH; if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, win); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, win);
  sdtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall. Without a shop it is a wall like those over it, on a granite foot, whose windows keep to `cols` (places t in the design's frame). With one it is glass between posts under a plain
// band for a sign. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface SdtGround { gh: number; c?: number; mat?: SdtMat; win?: SdtWin; cols?: number[]; back?: number; lintel?: boolean; post?: "granite" | "wood"; pc?: number; corner?: number; band?: number; tall?: boolean; round?: boolean }
function sdtGround(K: SdtKit, A: SdtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh) : A.gh, y1 = SB_G + gh, c = A.c ?? K.wall, mat = A.mat ?? K.mat, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0;
  const yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 : 0, Math.min(3.2, gh - (b.shop ? 1.15 : 0.7))), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, granite = A.post !== "wood", pc = A.pc ?? (granite ? K.granite : K.white), rec = 0.32, dim = shade(c, 0.76), band = A.band ?? (granite ? pc : K.dark);
  const glass: SbCrop = b.year < 1975 ? sbOldShop(b.shop) : [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 28, 122, 128], win = A.win ?? (K.mat === "lap" ? SDT_SIX : SDT_STONE), cols = (A.cols ?? sdtCols(w, { win, pitch: 3 })).map((t) => (K.flip ? w - t : t)).sort((p, q) => p - q);
  // Shop glass over t0..t1 of a face, `n` panes with their posts in front.
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / 3.1, 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, o: number, thick: number, sides = [-1, 1]) => sdtFine(s, () => { sbQ(H, t - x / 2, t + x / 2, o, SB_G, yh, pc); for (const k of sides) sbWall(H, t + k * x / 2, o - thick, t + k * x / 2, o, k, 0, SB_G, yh, shade(pc, 0.82)); });
  const shopBay = (H: SbFace, t0: number, t1: number, seed: number) => { if (t1 - t0 < 0.05) return; const x = 0.42; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; } const { n, p } = panes(H, t0 + x, t1 - x, -rec, seed); sdtFine(s, () => sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1)); for (let i = 0; i <= n; i++) post(H, i % n ? t0 + x + p * i : i ? t1 - x / 2 : t0 + x / 2, i % n ? 0.3 : x, 0, rec, i % n ? [-1, 1] : [i ? -1 : 1]); };
  // One window of a plain wall, and the wall itself with its granite foot.
  const sash = (H: SbFace, t: number, i: number) => {
    const x = Math.min(win.w, 1.7), h = yh - SB_G + 0.35; if (A.round) { sdtArch(K, H, t - x / 2, t + x / 2, SB_G + 1, yh - x / 2, x / 2, { lit: K.M(40 + i) < 0.6 }); return; }
    if (!win.crop) { sbQ(H, t - x / 2, t + x / 2, 0.026, SB_G + 0.52, SB_G + 0.42 + h, c, win.tile, K.cell + i + win.x0 / 128, (win.x1 - win.x0) / 128, 0, 1); return; }
    const a = SB_G + (A.tall ? 0.75 : 1), z = yh + 0.12; sbPic(H, t - x / 2 - 0.03, t + x / 2 + 0.03, 0.052, a, z, win.crop, K.white, K.cell + i * 3); if (A.back !== undefined) sdtFine(s, () => (A.lintel ? sbQ(H, t - x / 2 - 0.16, t + x / 2 + 0.16, 0.038, a - 0.16, z + 0.28, A.back!) : sbQ(H, t - x / 2 - 0.42, t + x / 2 + 0.42, 0.038, a + 0.04, z - 0.04, A.back!)));
  };
  const foot = (H: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.05) sbQ(H, t0, t1, Math.min(0.08, H.low - 0.004), SB_G, SB_G + 0.5, K.granite); };
  const plain = (H: SbFace, t0: number, t1: number) => { sdtCover(H, t0, t1, SB_G, y1, c, mat); foot(H, t0 + 0.012, t1 - 0.012); if (A.corner !== undefined) for (const t of [0.2, H.L - 0.2]) if (t > t0 + 0.19 && t < t1 - 0.19) sbQ(H, t - 0.18, t + 0.18, 0.062, SB_G + 0.52, y1, A.corner); };
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, FACADE.VICT_SASH); sbBody(b, s, R, yh, y1, c, fr, 0.06); const a = fr.includes(1) ? 0.06 : 0, z = w - (fr.includes(2) ? 0.06 : 0), H = { ...F, n: F.n + g };
    sdtCover(H, a, z, SB_G, yh, c, mat === "stone" ? "stone" : "lap"); sdtFine(s, () => { sdtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.granite); });
    if (b.shop) { for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i); } else cols.forEach((t, i) => { if ((t < k0 - 0.8 || t > k1 + 0.8) && t > 0.9 && t < w - 0.9) { const x = 0.62; sbPic(H, t - x, t + x, 0.03, SB_G + 0.7, yh - 0.2, SDT_PANES, K.white, K.cell + i); } });
    sdtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.white, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = granite ? 0.24 : 0.17, ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.2, w / 7), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    for (const t of ts) sdtColumn(F, t, -r * 1.32 - 0.02, SB_G, yh, r, granite ? pc : K.white, !granite && !!K.Mi(77, 2));
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; sdtCover(V, 0, V.L, SB_G, yh, c, mat); foot(V, 0.02, V.L - 0.02); sdtFine(s, () => { sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim); sbWall(V, V.L, -0.06, V.L, 0, 1, 0, SB_G, y1, dim); }); sdtCols(V.L, { win, pitch: 3.4 }, false).forEach((t, i) => sash(V, t, 9 + i)); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
    sbQ(F, 0, w, 0, yh, y1, band);
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), shop = b.shop > 0; sdtCore(K, y1, c, shop ? rec + 0.06 : 0.06);
    const middle = (p: number, q: number, ya: number, yb: number) => { if (q - p > 0.01 && yb - ya > 0.01) sdtCover(F, p, q, ya, yb, c, shop ? "plain" : mat); }, ym = shop ? yh : y1;   // (the wall round the door)
    if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; middle(t0, p, SB_G, ym); middle(z, t1, SB_G, ym); middle(p, z, C.y1 - 0.01, ym); } else middle(t0, t1, SB_G, ym);
    if (shop) { shopBay(F, 0, t0, 1); shopBay(F, t1, w, 31); sdtFine(s, () => { sbWall(F, t0, -rec, t0, 0, -1, 0, SB_G, yh, dim); sbWall(F, t1, -rec, t1, 0, 1, 0, SB_G, yh, dim); }); sbQ(F, 0, w, 0, yh, y1, band); }
    else { plain(F, 0, t0); plain(F, t1, w); cols.forEach((t, i) => { if (t < k0 - 0.95 || t > k1 + 0.95) sash(F, t, i); }); }
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: K.white, stone: K.granite }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, K.white); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); { const r = shop ? rec + 0.06 : 0.06; sbWall(H, H.L, -r, H.L, 0, 1, 0, SB_G, y1, shade(c, 0.92)); } if (shop) { shopBay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); } else { plain(H, 0, H.L); sdtCols(H.L, { win, pitch: 3 }, false).forEach((t, i) => sash(H, t, 20 + i)); } }
    if (shop) for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, h, 0, SB_G, y1, shade(c, 0.92));
  }
  if (b.shop || deep) for (const q of fr) sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.2, y1 - 0.02, 0.14, K.white, 0, "ftu");
  if (b.shop || deep) sdtFine(s, () => { for (const [t, h, k] of [[0.022, -1, 1], [w - 0.022, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, 0, t, 0.138, h, 0, y1 - 0.2, y1 - 0.02, K.white); });
  sdtLid(K.F, [0, w, -K.d, 0], y1 + 0.004, lerpColor(K.roof, 0x9a9184, 0.4)); return y1;
}

// ---- 1814 to 1910: mills with a bell -------------------------------------------------------------------------------
// Five floors of small panes in granite or clapboard, and a bell to call the spinners. Its model picks a middle tower before a trapdoor roof, whose raised strip of windows lights the attic; an end tower with a
// domed lantern beside gables; a slate mansard behind a clock pavilion; one broad gable with the belfry on its ridge; a flat-roofed mill of the eighties with wide arched windows; two towers, a tall one for
// the bell and a short one; a long slope to the street with sheds of windows in it; or an old gabled mill and a newer one joined by the tower.
export const sdtBellmill: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = 3.35 + 0.15 * M(2), A: SdtR = [0, w, -K.d, 0], stone = K.mat === "stone", corner = stone ? undefined : K.white;
  const win = kind === 4 ? SDT_WIDE : stone ? (M(3) < 0.4 ? SDT_MILL : SDT_STONE) : SDT_SIX, tw = sdtClamp(w * 0.22, 3, 4.8), back = stone ? lerpColor(c, 0xe8e4d8, 0.6) : M(3) < 0.5 ? K.dark : undefined;
  const W: SdtWall = { win, pitch: kind === 4 ? 3.9 : 2.7 + 0.4 * M(4), back: win.crop ? back : undefined, lintel: stone, corner };
  const mid = kind === 0 || kind === 2, end = kind === 1 || kind === 4 || kind === 5;
  if (mid) { W.gap = tw + 0.3; W.n = 2 * sbRound((w - tw) / 2 / W.pitch, 1, 5); W.in = 0.25; } else if (end) W.in = tw + 0.35, W.out = kind === 5 ? tw * 0.85 + 0.35 : 0.3, W.cut = [tw, kind === 5 ? tw : 0];
  const y1 = sdtGround(K, { gh: 4, win, cols: sdtCols(w, W), back: W.back, lintel: stone, corner }), out = Math.min(0.36, F.high - 0.3), tower = (t: number, x: number, n: number, seed = 40, l = n) => {   // (`l`: how many of its storeys a roof covers on the side toward 0)
    const T: SdtR = [t, t + x, -x + out, out], y = sdtMass(K, T, y1, n, fh, c, sdtWalls(K, { ...W, win: win === SDT_WIDE ? SDT_MILL : win, n: 1, in: 0.4, out: 0.4, gap: 0, cut: undefined }), { l: y1 + l * fh, r: y1 + n * fh, seed }); sdtFine(s, () => sdtLid(F, T, y1 + 0.012, shade(K.granite, 0.6), -1)); return { T, y };
  };
  const bell = (T: SdtR, y: number, h: number, cap: string, ch: number) => { sdtCornice(K, T, y, Math.min(0.5, sdtHead(win, fh)), 0.2, K.white); const P = sdtGrow(T, -0.22); sdtLid(F, T, y + 0.006, K.white); return sdtCap(K, P, sdtBelfry(K, P, y + 0.01, h), ch, cap); };
  const wall = sdtWalls(K, W), shape = (["trap", "gable"] as const)[kind === 5 || kind === 0 ? 0 : 1], rise = Math.min(4.6, d * 0.33);
  if (mid && kind === 0) {
    const y = sdtMass(K, A, y1, up, fh, c, wall), t = (w - tw) / 2, { T, y: v } = tower(t, tw, up + 1); sdtLong(K, A, y, rise + 0.6, { shape, glass: true, eave: out - 0.04 }); bell(T, v, 2.5, M(5) < 0.5 ? "pyramid" : "bell", 2.6);
  } else if (kind === 1) {
    const y = sdtMass(K, A, y1, up, fh, c, wall), { T, y: v } = tower(sdtEdge(K), tw, up + 1), g0 = T[1] + 0.02, n = sbRound((w - g0) / 7.5, 1, 4), p = (w - g0) / n, h = Math.min(p * 0.42, 4.2); sdtLid(F, A, y + 0.004, K.roof);
    sdtEach(n, (i) => { const G: SdtR = [g0 + p * i + (i ? 0.02 : 0), g0 + p * (i + 1) - (i < n - 1 ? 0.02 : 0), -K.d, 0]; sdtCross(K, G, y, h, { side: 0, eave: 0.34 }); const x = Math.min(0.7, p * 0.1); sdtArch(K, F, (G[0] + G[1]) / 2 - x, (G[0] + G[1]) / 2 + x, y + 0.5, y + 0.5 + h * 0.3, x, { o: 0.345, lit: i % 2 === 0, n: 2 }); });
    sdtCornice(K, T, v, Math.min(0.5, sdtHead(win, fh)), 0.2, K.white); sdtLid(F, T, v + 0.006, K.white); sdtLantern(K, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2, tw * 0.4, v + 0.01, 2.5, M(5) < 0.5 ? "dome" : "bell");
  } else if (kind === 2) {
    const n = Math.max(1, up - 1), y = sdtMass(K, A, y1, n, fh, c, wall), t = (w - tw) / 2; sdtCornice(K, A, y, Math.min(0.6, sdtHead(win, fh)), 0.3, K.white); sdtMansard(K, A, y, 3.6, 1.5, 1); const { T, y: v } = tower(t, tw, n + 1), m = W.n! / 2;
    for (const [p, q] of [[0.4, t - 0.2], [t + tw + 0.2, w - 0.4]]) sdtEach(m, (i) => { const x = Math.min(1.5, (q - p) / m * 0.6); sdtDormer(K, p + (q - p) * (i + 0.5) / m, x, -0.1, y + 0.75, 1.7, 1.5, { kind: M(6) < 0.5 ? "round" : "gable", cell: i, back: true }); });
    sdtClock(F, w / 2, v + 1.35, Math.min(1, tw * 0.26), K.white, out); const P: SdtR = [T[0], T[1], T[2], T[3]], z = sdtMass(K, P, v, 1, 2.7, c, (H, a, _n, h, col) => { sdtCover(H, 0, H.L, a, a + h, col, K.mat); }, { l: v, r: v }); sdtCap(K, T, z, 3.4, "cut");
  } else if (kind === 3) {
    const g = Math.min(w, 15), t0 = w - g < 3 ? 0 : M(5) < 0.5 ? 0 : w - g, t1 = w - g < 3 ? w : t0 + g, B: SdtR = [t0, t1, -K.d, 0], low = Math.max(1, up - 1), wing: SdtR = t0 > 0 ? [0, t0, -K.d + 0.05, -0.6] : [t1, w, -K.d + 0.05, -0.6], h = (t1 - t0) * (0.36 + 0.08 * M(6));
    const y = sdtMass(K, B, y1, up, fh, c, sdtWalls(K, { ...W, in: 0.4 }), { l: t0 > 0 ? y1 + low * fh : undefined, r: t1 < w ? y1 + low * fh : undefined }); if (wing[1] - wing[0] > 2) { const v = sdtMass(K, wing, y1, low, fh, c, wall, { seed: 20 }); sdtLong(K, [wing[0], wing[1], wing[2], wing[3]], v, 2.6, { side: 0, eave: 0.3, ends: [t0 > 0, t0 <= 0] }); }
    const m = (t0 + t1) / 2, r = sdtCross(K, B, y, h, { shape: M(7) < 0.4 ? "gambrel" : "gable", rake: 0.5, eave: 0.4 }), x = Math.min(1.1, g * 0.09); sdtArch(K, F, m - x, m + x, y + 0.9, y + 1.1 + h * 0.2, x, { o: 0.405, keep: true }); for (const k of [-1, 1]) sdtFine(s, () => sbPic(F, m + k * g * 0.22 - 0.5, m + k * g * 0.22 + 0.5, 0.43, y + 0.9, y + 2.2, SDT_PANES, K.white, K.cell));
    const e = Math.min(1.5, g * 0.12), Q: SdtR = [m - e, m + e, -2 * e - 0.5, -0.5]; sdtBox(F, Q, r - e * 1.2, r + 1.3, c, "fblr"); sdtLid(F, sdtGrow(Q, 0.1), r + 1.32, K.white); sdtFine(s, () => sdtFrus(F, sdtGrow(Q, 0.1), r + 1.1, sdtGrow(Q, 0.1), r + 1.32, K.white)); const P = sdtGrow(Q, -0.14); sdtCap(K, P, sdtBelfry(K, P, r + 1.33, 2), 2.2, M(8) < 0.5 ? "bell" : "pyramid");
  } else if (kind === 4) {
    const y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, pier: 0.5, corner: undefined })); sdtFlat(K, A, y, 0.8, c, K.granite); sdtCornice(K, A, y + 0.5, 0.74, 0.42, shade(c, 1.12), 1.5, tw + 0.1);
    const { T, y: v } = tower(sdtEdge(K), tw, up + 1), z = v + 1.6; sdtMass(K, T, v, 1, 1.6, c, (H, a, _n, h, col) => { sdtCover(H, 0, H.L, a, a + h, col, K.mat); sdtFine(s, () => sdtEach(4, (i) => sbQ(H, H.L * (i + 0.28) / 4, H.L * (i + 0.72) / 4, 0.02, a + 0.3, a + 1.2, shade(c, 0.45)))); }, { l: v, r: v }); sdtCap(K, T, z, tw * 1.25, "pyramid", K.roof, 0.5);
  } else if (kind === 5) {
    const y = sdtMass(K, A, y1, up, fh, c, wall), q = sdtEdge(K, 1), { T, y: v } = tower(sdtEdge(K), tw, up + 1), { T: S, y: u } = tower(w - q - tw * 0.85, tw * 0.85, up, 50); sdtLong(K, A, y, rise + 0.4, { shape, glass: true, eave: out - 0.04 });
    bell(T, v, 2.4, "bell", 2.8); const z = sdtMass(K, S, u, 1, 1.9, c, sdtWalls(K, { ...W, win: SDT_LOW, n: 1, in: 0.2, out: 0.2, gap: 0, cut: undefined }), { l: u + 1.9, r: u + 1.9, seed: 60 }); sdtHip(K, S, z, tw * 0.5, K.roof, { eave: 0.35 });
  } else if (kind === 6) {
    const n = Math.max(1, up - 1), y = sdtMass(K, A, y1, n, fh, c, wall), h = Math.min(7.6, fh * 1.4 + 2.4), at = 0.66, E = 0.42 + d * at, slope = h / E, rows = h > 6.5 && w > 11 ? 2 : 1; sdtLong(K, A, y, h, { at });
    sdtEach(rows, (j) => { const o = -0.5 - j * 3.1, v = y + SDT_EAVE + (0.42 - o) * slope - 0.1, m = sbRound(w / 4.6, 1, 5) - (j ? 1 : 0); sdtEach(Math.max(1, m), (i) => { const k = Math.max(1, m), x = Math.min(2.7, w / k * 0.62); sdtDormer(K, w * (i + 0.5) / k, x, o, v, 1.45, 2.1, { kind: "shed", wall: c, panes: x > 2 ? 3 : 2, cell: i + j * 5, fall: slope }); }); });
    const t = w * (0.28 + 0.44 * M(5)), x = Math.min(1.9, w * 0.16), o = -d * at + 0.2, Q: SdtR = [t - x, t + x, o - x, o + x], v = y + h; sdtBox(F, Q, v - 1.9, v + 2, c, "fblr"); sdtLid(F, Q, v + 2.002, K.white); sbPic(sdtSide(K, Q, 0), x - 0.55, x + 0.55, 0.03, v + 0.1, v + 1.7, SDT_PANES, K.white, K.cell); const P = sdtGrow(Q, -0.2); sdtCap(K, P, sdtBelfry(K, P, v + 2.01, 2.2), 5.2, "needle");
  } else {
    const x = w * (0.4 + 0.08 * M(5)), B: SdtR = [0, x - tw / 2 + 0.1, -K.d, 0], C: SdtR = [x + tw / 2 - 0.1, w, -K.d + 0.06, 0], lo = Math.max(1, up - 1), Wb: SdtWall = { ...W, in: 0.3, out: 0.3 }, ya = sdtMass(K, B, y1, lo, fh, c, sdtWalls(K, Wb)), g = B[1] - B[0], other = stone ? lerpColor(c, 0xd8d0c0, 0.5) : K.two;
    sdtCross(K, B, ya, Math.min(5, g * 0.5), { eave: 0.32, side: 0.2 }); sdtArch(K, F, g / 2 - 0.6, g / 2 + 0.6, ya + 0.7, ya + 1.5, 0.6, { o: 0.325, n: 2 }); const yb = sdtMass(K, C, y1, up, fh, other, sdtWalls(K, { ...Wb, win: win.crop ? win : SDT_MILL, back: undefined }), { l: ya, seed: 9 }); sdtLong(K, C, yb, 2.8, { shape: "gable", end: other, side: 0.1 });
    const { T, y: v } = tower(x - tw / 2, tw, up + 1, 40, up); sdtCornice(K, T, v, Math.min(0.5, sdtHead(win, fh)), 0.2, K.white); sdtLid(F, T, v + 0.006, K.white); sdtLantern(K, x, (T[2] + T[3]) / 2, tw * 0.38, v + 0.01, 2.2, "spire");
  }
};

// ---- 1840 to 1926: hotels on the green -----------------------------------------------------------------------------
// White hotels with a porch to sit on. Its model picks columns as tall as the house under a hipped roof and a cupola; a mansard with a middle tower over two storeys of verandas; two round turrets with
// cones; a pedimented portico between wings; a gallery to every floor under a row of dormers; a corner tower with a bell roof beside a gambrel; or two gables either side of a loggia, and a lantern between.
export const sdtHotel: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.25 + 0.15 * M(2), A: SdtR = [0, w, -K.d, 0], shut = M(3) < 0.75 ? K.dark : undefined, W: SdtWall = { win: SDT_SIX, pitch: 2.8, back: shut, corner: K.white };
  const y1 = sdtGround(K, { gh: 4.2, post: "wood", cols: sdtCols(w, W), back: shut, tall: true, corner: K.white, band: b.shop ? K.dark : K.white }), g = Math.min(2.1, d * 0.17), deck = (t0: number, t1: number, back: number) => sdtLid(F, [t0, t1, back, 0], y1 + 0.014, lerpColor(K.roof, 0xa89880, 0.5));
  if (kind === 0) {
    const B: SdtR = [0, w, -K.d, -g], y = sdtMass(K, B, y1, up, fh, c, sdtWalls(K, { ...W, back: shut })); deck(0, w, -g); sdtGallery(K, 0, w, -g, 0, y1, up, fh, { posts: sbRound(w / 3.4, 3, 8), r: 0.3, round: true, decks: up < 3 });
    const T = sdtHip(K, A, y, Math.min(3, d * 0.22), K.roof, { flat: 0.34 }), v = y + SDT_EAVE + Math.min(3, d * 0.22), m = (T[0] + T[1]) / 2, o = (T[2] + T[3]) / 2; sdtRailing(K, sdtGrow(T, -0.1), v + 0.01); sdtLantern(K, m, o, Math.min(1.7, d * 0.12), v + 0.012, 2.6, "dome");
  } else if (kind === 1) {
    const n = Math.max(1, up - 1), B: SdtR = [0, w, -K.d, -g], y = sdtMass(K, B, y1, n, fh, c, sdtWalls(K, W)), tw = sdtClamp(w * 0.24, 3.2, 5), t = (w - tw) / 2; deck(0, w, -g); for (const [p, q] of [[0, t - 0.02], [t + tw + 0.02, w]]) sdtGallery(K, p, q, -g, -0.05, y1, n, fh, { posts: sbRound((q - p) / 2.7, 2, 5), r: 0.13, arch: true });
    sdtMansard(K, [0, w, -K.d, -0.36], y, 3.7, 1.7, 2); const T: SdtR = [t, t + tw, -tw - 0.2, 0.02], v = sdtMass(K, T, y1, n + 2, fh, c, sdtWalls(K, { ...W, n: tw > 4 ? 2 : 1, back: undefined }), { l: y + fh, r: y + fh, seed: 40 }), k = sbRound(t / 3.4, 1, 3);
    for (const p of [0, t + tw]) sdtEach(k, (i) => sdtDormer(K, p + t * (i + 0.5) / k, Math.min(1.5, t / k * 0.6), -0.31, y + 0.8, 1.75, 1.6, { kind: "round", cell: i })); sdtCornice(K, T, v, 0.4, 0.25, K.white); sdtCap(K, T, v, 4.2, "cut"); sdtFlag(K, w / 2, -tw / 2, v + 4.4, 3, b.accent);
  } else if (kind === 2) {
    const r = sdtClamp(w * 0.13, 1.4, 2.5), over = Math.min(0.5, F.high - 0.1), y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, in: 2 * r + 0.3, cut: [2 * r, 2 * r] })), h = Math.min(4.6, d * 0.34); sdtLong(K, A, y, h, { shape: "kick" });
    for (const [t, k] of [[sdtSet(K, 0, r), 0], [w - sdtSet(K, 1, r), 1]]) { const o = over - r * SDT_FACE, v = sdtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, c, up); sdtCone(K, t, o, r, v, r * (k ? 2 : 2.6), M(5) < 0.5 || !k ? "cone" : "bell"); }
    const a = 2 * r + 0.5, z = w - a; if (z - a > 2.4) { const x = Math.min(z - a, 7), m = w / 2, G: SdtR = [m - x / 2, m + x / 2, -d * 0.45, 0.06]; sdtCross(K, G, y, Math.min(h - 0.4, x * 0.5), { side: 0.05, eave: 0.4, end: K.two }); sdtArch(K, F, m - 0.75, m + 0.75, y + 0.55, y + 0.8, 0.75, { o: 0.465, keep: true }); sbSkirt({ ...F, c0: false, c1: false }, a, z, y1 + 0.02, 0.9, Math.min(1.3, F.high - 0.05), K.roof, -0.01); }
  } else if (kind === 3) {
    const p = sdtClamp(w * 0.46, 6, 14), t = (w - p) / 2, y = sdtMass(K, [0, w, -K.d, -g], y1, up, fh, c, sdtWalls(K, W)); deck(0, w, -g); sdtLong(K, [0, w, -K.d, -g], y, Math.min(3.2, d * 0.25)); sdtGallery(K, t, t + p, -g, 0, y1, up, fh, { posts: p > 9 ? 6 : 4, r: 0.3, round: true, decks: false });
    const h = p * 0.21; sdtCross(K, [t, t + p, -(d + g) / 2, 0], y + 0.03, h, { eave: 0.35, side: 0.3, rake: 0.34, end: K.white }); sdtFine(s, () => sdtDisc(F, w / 2, 0.375, y + SDT_EAVE + h * 0.4, h * 0.2, SDT_PANE, SDT_LAMP)); if (t > 2) { sdtBox(F, [0.06, t - 0.05, -g, -0.12], y1 + 0.016, y1 + 0.75, K.white, "flr"); sdtBox(F, [t + p + 0.05, w - 0.06, -g, -0.12], y1 + 0.016, y1 + 0.75, K.white, "flr"); sdtFine(s, () => { for (const [a, z] of [[0.09, t - 0.08], [t + p + 0.08, w - 0.09]]) sdtInner(F, [a, z, -g, -0.15], y1 + 0.016, y1 + 0.75, K.white); }); }
    for (const k of [0.1, 0.9]) sdtChimney(K, w * k, -d * 0.55, y + 1, y + 4.8, 0x9a5a48); sdtLantern(K, w / 2, -d * 0.55 - g / 2, 1.3, y + Math.min(3.2, d * 0.25) - 0.4, 2.7, "bell");
  } else if (kind === 4) {
    const B: SdtR = [0, w, -K.d, -g], y = sdtMass(K, B, y1, up, fh, c, sdtWalls(K, { ...W, back: undefined })), h = Math.min(5, d * 0.36), k = sbRound(w / 4, 2, 7); deck(0, w, -g); sdtGallery(K, 0, w, -g, 0, y1, up, fh, { posts: k + 1, r: 0.14, arch: true });
    sdtHip(K, A, y, h, K.roof, { steep: 0.7 }); const sl = h / ((d + 0.9) / 2); sdtEach(k - 1, (i) => sdtDormer(K, w * (i + 1) / k, Math.min(1.8, w / k * 0.6), -0.7, y + SDT_EAVE + 1.1 * sl - 0.1, 1.5, 1.9, { cell: i, kind: i % 2 && M(5) < 0.5 ? "round" : "gable", fall: sl })); for (const u of [0.2, 0.8]) sdtChimney(K, w * u, -d * 0.52, y + h * 0.7, y + h + 1.8, K.granite);
  } else if (kind === 5) {
    const r = sdtClamp(w * 0.15, 1.7, 2.7), o = Math.min(0.55, F.high - 0.1) - r * SDT_FACE, y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, in: 2 * r + 0.3, out: 0.3, cut: [2 * r, 0] })), t = sdtSet(K, 0, r), v = sdtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, c, up), a = 2 * r + 0.35, n = sbRound((w - a) / 8.5, 1, 3), p = (w - a) / n; sdtLid(F, A, y + 0.004, K.roof);
    sdtEach(n, (i) => { const G: SdtR = [a + p * i + 0.02, a + p * (i + 1) - 0.02, -K.d, 0], h = Math.min(p * 0.62, 5.2), m = (G[0] + G[1]) / 2; sdtCross(K, G, y, h, { shape: "bell", side: 0, eave: 0.4, end: K.two }); sdtEach(2, (j) => sbPic(F, m + (j ? 0.15 : -1.25), m + (j ? 1.25 : -0.15), 0.43, y + 0.75, y + 2.6, SDT_PANES, K.white, K.cell + i * 2 + j)); });
    sdtCone(K, t, o, r, v, r * 1.7, "bell"); sbSkirt({ ...F, c0: false }, a, w, y1 + 0.02, 0.9, Math.min(1.3, F.high - 0.05), K.roof, -0.01);
  } else {
    const x = sdtClamp(w * 0.3, 2.8, 8), n = up, L: SdtR = [0, x, -K.d, 0], R: SdtR = [w - x, w, -K.d + 0.05, 0], B: SdtR = [x, w - x, -K.d + 0.1, -g - 0.4], sk = sdtWalls(K, { ...W, pitch: 2.4, in: 0.3 }), y = sdtMass(K, L, y1, n, fh, c, sk, { r: y1 }); sdtMass(K, R, y1, n, fh, c, sk, { l: y1, seed: 9 }); const v = sdtMass(K, B, y1, n, fh, c, sdtWalls(K, { ...W, back: undefined, corner: undefined }), { seed: 5 }); deck(x, w - x, -g - 0.4);
    const h = Math.min(4.4, x * 0.62); sdtLong(K, [x, w - x, B[2], -0.25], v, h * 0.86, { side: 0.03, eave: 0.2, ends: [false, false] }); for (const Q of [L, R]) { sdtCross(K, Q, y, h, { side: 0.16, eave: 0.38 }); const m = (Q[0] + Q[1]) / 2; sdtArch(K, F, m - 0.6, m + 0.6, y + 0.7, y + 1.3, 0.6, { o: 0.39, n: 2 }); }
    sdtGallery(K, x + 0.02, w - x - 0.02, -g - 0.4, -0.3, y1, n, fh, { posts: sbRound((w - 2 * x) / 2.6, 2, 6), r: 0.15, arch: true }); sdtLantern(K, w / 2, -d * 0.5, Math.min(1.6, d * 0.11), v + h * 0.86 - 0.5, 2.6, "spire");
  }
};

// ---- 1868 to 1932: banks --------------------------------------------------------------------------------------------
// Small and rich, in granite or brick. Its model picks a temple front; one great arch under a stepped parapet; a round corner tower with a clock; a steep gable of rough stone over three arches; a palace with
// a heavy cornice and a dome; or tall piers between slots of glass under a stepped attic with a clock.
export const sdtBank: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 6), c = K.wall, up = Math.max(1, b.floors - 1), fh = 3.6 + 0.2 * M(2), A: SdtR = [0, w, -K.d, 0], pale = lerpColor(c, 0xece6d8, K.mat === "brick" ? 0.8 : 0.55), base = K.mat === "brick" ? K.granite : shade(c, 0.88), win = K.mat === "brick" ? SDT_BRICK : SDT_STONE;
  const y1 = sdtGround(K, { gh: 4.5, c: base, mat: "stone", win: SDT_STONE, cols: sdtCols(w, { win, pitch: 3.1, in: 0.5 }), back: pale, lintel: true, pc: base, round: kind === 1 || kind === 3 || kind === 4 }), H = up * fh; sbBar(F, 0, w, y1 - 0.32, y1 - 0.01, 0.18, pale, 0, "ftue");
  if (kind === 0) {
    const g = 1.5, n = w > 14 ? 6 : 4, e = Math.min(1.1, w * 0.08), y = sdtMass(K, [0, w, -K.d, -g], y1, up, fh, c, sdtGreat(K, { h: Math.min(2, up), n: n - 1, in: e + 0.5, ring: pale, most: 1.7 })); sdtLid(F, [0, w, -g, 0], y1 + 0.012, base);
    for (const [p, q] of [[0, e], [w - e, w]]) sdtMass(K, [p, q, -g - 0.1, 0], y1, 1, H, c, (S, a, _n, h, col) => sdtCover(S, 0, S.L, a, a + h, col, K.mat), { l: y1, r: y1 }); sdtEach(n, (i) => sdtColumn(F, e + 0.45 + (w - 2 * e - 0.9) * i / (n - 1), -0.5, y1 + 0.013, y + 0.01, 0.32, pale));
    sdtBox(F, [0.02, w - 0.02, -g - 0.05, 0.05], y, y + 0.9, pale, "flru"); const h = w * 0.17; sdtCross(K, A, y + 0.9, h, { side: 0.2, eave: 0.32, end: pale, trim: shade(pale, 1.06), rake: 0.36 }); sdtFine(s, () => { const v = y + 1.16; sdtDisc(F, w / 2, 0.35, v + h * 0.38, h * 0.2, SDT_GOLD); });
  } else if (kind === 1) {
    const x = Math.min(w * 0.62, 8), r = Math.min(x / 2, H * 0.55), t = w / 2, ye = y1 + H - 0.5 - r, y = sdtMass(K, A, y1, up, fh, c, (S, a, n, h, col, sd) => { if (S.which) { sdtWalls(K, { win, pitch: 3.2 })(S, a, n, h, col, sd); return; } sdtCover(S, 0, S.L, a, a + n * h, col, K.mat); sdtArch(K, S, t - x / 2, t + x / 2, a + 0.5, Math.max(a + 0.6, ye), r, { ring: pale, k: 0.55, keep: true, n: sbRound(x / 1.1, 4, 7) }); });
    sdtFine(s, () => { sdtBox(F, [t - 0.32, t + 0.32, 0.01, 0.24], y1 + H - 0.55, y1 + H + 0.1, pale, "flru"); for (const p of [t - x / 2 - 1.1, t + x / 2 + 1.1]) if (p > 0.6 && p < w - 0.6) { sbQ(F, p - 0.35, p + 0.35, 0.09, y1 + 0.02, y1 + H - 0.05, pale); for (const k of [-1, 1]) sbWall(F, p + k * 0.35, 0, p + k * 0.35, 0.09, k, 0, y1 + 0.02, y1 + H - 0.05, shade(pale, 0.85)); } });
    sdtFlat(K, A, y, 0.9, c, pale); sdtCornice(K, A, y + 0.35, 0.8, 0.4, pale); const e = w * 0.24; for (const [u, h] of [[e, 1.7], [e * 1.6, 2.5]]) sdtBox(F, [u, w - u, -0.9 - (u - e) * 0.01, 0.02 + (u - e) * 0.02], y + 0.86, y + h, u > e ? pale : c); sdtFlag(K, t, -0.45, y + 2.5, 4, b.accent);
  } else if (kind === 2) {
    const r = sdtClamp(w * 0.18, 1.5, 2.6), o = Math.min(0.38, F.high - 0.1) - r * SDT_FACE, t = sdtSet(K, 0, r), y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { win, pitch: 2.9, in: 2 * r + 0.3, out: 0.3, back: pale, lintel: true, belt: pale, cut: [2 * r, 0] })), v = sdtTurret(K, t, o, r, y1 + 0.02, up, fh, c, up, win), z = v + 2.5;
    sdtFlat(K, A, y, 0.8, c, pale); sbBar(F, 2 * r, w, y - 0.1, y + 0.2, 0.4, pale, 0, "ftue"); sdtFine(s, () => sbBar(F, 2 * r, w, y - 0.31, y - 0.1, 0.18, pale, 0, "fu")); sdtRings(F, t, o, [[r * 1.12, v], [r * 1.12, v + 0.3], [r * 0.94, v + 0.32], [r * 0.94, z]], () => pale, 8); sdtClock(F, t, v + 1.45, Math.min(0.85, r * 0.34), SDT_GOLD, o + r * 0.94 * SDT_FACE); sdtCone(K, t, o, r * 0.96, z, r * 1.2, "dome", lerpColor(K.roof, 0x6f9a88, 0.45));
  } else if (kind === 3) {
    const g = Math.min(w * (w > 11 ? 0.66 : 1), 12), y = sdtMass(K, A, y1, up, fh, c, sdtGreat(K, { h: 1, pitch: 2.6, ring: pale, k: 0.34, most: 1.7, win: SDT_ROUND, share: 0.8, cut: [0, w - g > 2.4 ? 3.4 : 0], out: w - g > 2.4 ? Math.min(3.4, (w - g) * 0.72) + 0.3 : 0.4 })), h = g * 0.68, B: SdtR = [0, g, -K.d, 0]; sdtLid(F, A, y + 0.004, K.roof);
    if (g < w) { sdtLong(K, [g, w, -K.d + 0.05, 0], y + 0.02, Math.min(3.4, d * 0.26), { side: 0, eave: 0.3, ends: [false, true] }); } sdtCross(K, B, y, h, { side: 0.12, eave: 0.26, rake: 0.42, trim: pale }); const m = g / 2, x = g * 0.09; for (const k of [-1, 0, 1]) sdtArch(K, F, m + k * x * 2.4 - x * 0.8, m + k * x * 2.4 + x * 0.8, y + 0.8, y + 1.5 + (k ? 0 : h * 0.14), x * 0.8, { o: 0.265, ring: pale, n: 2, m: 1 });
    if (w - g > 2.4) { const r = Math.min(1.7, (w - g) * 0.36), t = w - sdtSet(K, 1, r), o = Math.min(0.42, F.high - 0.1) - r * SDT_FACE, v = sdtTurret(K, t, o, r, y1 + 0.02, up + 1, fh, c, up, SDT_ROUND); sdtCone(K, t, o, r, v, r * 2.4, "cone"); } else sdtChimney(K, w * 0.86, -d * 0.4, y + 1, y + h + 1.2, c, 1.2);
  } else if (kind === 4) {
    const y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { win: SDT_ROUND, pitch: 2.9, in: 0.7, belt: pale, corner: pale })); sdtFlat(K, A, y, 0.06, c, pale); sdtCornice(K, A, y + 0.42, 0.76, 0.72, pale, 1.1); sdtInner(F, sdtGrow(A, -0.012), y + 0.02, y + 0.42, pale, `f${K.fl[0] === "party" ? "" : "l"}${K.fl[1] === "party" ? "" : "r"}`); sdtFine(s, () => { for (const t of [0.35, w - 0.61]) for (const o of [-3, -0.61]) sdtBox(F, [t, t + 0.26, o, o + 0.26], y + 0.02, y + 0.44, K.white, "blr"); }); sdtRailing(K, [0.35, w - 0.35, -3, -0.35], y + 0.44, 0.9);
    const r = Math.min(3, w * 0.24), o = -d * 0.5, v = y + 0.05; sdtRings(F, w / 2, o, [[r, v], [r, v + 1.9]], () => pale, 8); sdtFine(s, () => {
      for (let i = 0; i < 5; i++) { const a = Math.PI * i / 4, x = Math.cos(a), z = Math.sin(a), q = r * SDT_FACE + 0.03, e = r * 0.17, P = (k: number, u: number): SbP3 => [w / 2 + x * q - z * e * k, o + z * q + x * e * k, v + u]; sdtQuad(F, P(-1, 0.5), P(1, 0.5), P(1, 1.5), P(-1, 1.5), [x, z, 0], SDT_PANE, SDT_LAMP); }
      sdtRings(F, w / 2, o, [[r, v + 1.7], [r * 1.12, v + 1.75], [r * 1.12, v + 1.95], [r, v + 1.97]], () => K.white, 8); });
    sdtRings(F, w / 2, o, [[r * 1.02, v + 1.9], [r * 0.9, v + 1.9 + r * 0.45], [r * 0.55, v + 1.9 + r * 0.82], [0.4, v + 1.9 + r * 0.98]], () => lerpColor(K.roof, 0x6f9a88, 0.5), 8); sdtLantern(K, w / 2, o, 0.52, v + 1.85 + r * 0.97, 1.3, "dome", SDT_GOLD, 6);
  } else {
    const m = Math.min(1.6, w * 0.13), n = sbRound((w - 2 * m) / 2.1, 3, 9), p = (w - 2 * m) / n, y = sdtMass(K, A, y1, up, fh, c, (S, a, k, h, col, sd) => {
      if (S.which) { sdtWalls(K, { win, pitch: 3.2, pier: 0.5, pc: pale })(S, a, k, h, col, sd); return; } sdtCover(S, 0, S.L, a, a + k * h, col, K.mat); sdtEach(n, (i) => { const t = m + p * (i + 0.5); sbQ(S, t - p * 0.3, t + p * 0.3, 0.03, a + 0.4, a + k * h - 0.7, SDT_PANE, M(20 + i) < 0.7 ? SDT_LAMP : -1); sdtFine(s, () => { for (let f = 1; f < k; f++) sbQ(S, t - p * 0.3, t + p * 0.3, 0.05, a + f * h - 0.5, a + f * h + 0.4, K.dark); sbQ(S, t - 0.03, t + 0.03, 0.043, a + 0.4, a + k * h - 0.7, K.white); }); });
      for (let i = 0; i <= n; i++) { const t = m + p * i; sbQ(S, t - p * 0.17, t + p * 0.17, 0.22, a + 0.01, a + k * h - 0.5, pale); sdtFine(s, () => { for (const e of [-1, 1]) sbWall(S, t + e * p * 0.17, 0, t + e * p * 0.17, 0.22, e, 0, a + 0.01, a + k * h - 0.5, shade(pale, 0.82)); sbFlat(S, t - p * 0.17, t + p * 0.17, 0, 0.22, a + k * h - 0.5, pale); }); }
    }); sdtFlat(K, A, y, 1.1, c, pale); let e = w * 0.16; for (const [h0, h1, z] of [[1.06, 2.2, 0.03], [2.2, 3.3, -0.25]]) { sdtBox(F, [e, w - e, -d * 0.4 - z, z], y + h0, y + h1, z > 0 ? c : pale); e += w * 0.1; } const r = Math.min(0.9, w * 0.08); sdtClock(F, w / 2, y + 1.6, r, SDT_GOLD, 0.05); sdtFlag(K, w / 2, -d * 0.2, y + 3.3, 4.4, b.accent);
  }
};

// ---- 1866 to 1920: opera houses and town halls ----------------------------------------------------------------------
// A tall hall over a floor of offices. Its model picks a middle clock tower with a mansard cap; a broad gable filled by one arched window between two short towers; a corner tower with an open belfry; a
// mansard behind a pedimented pavilion; a stepped false front with a sunburst; or a columned loggia under an eight-sided dome.
export const sdtOdeon: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 6), c = K.wall, up = Math.max(2, b.floors - 1), fh = 3.6 + 0.2 * M(2), A: SdtR = [0, w, -K.d, 0], wood = K.mat === "lap", corner = wood ? K.white : undefined, two = K.two, small = wood ? SDT_SIX : SDT_BRICK, tw = sdtClamp(w * 0.25, 3.2, 5);
  const y1 = sdtGround(K, { gh: 4.4, win: wood ? SDT_SIX : SDT_STONE, cols: sdtCols(w, { win: small, pitch: 3.2, in: 0.5 }), post: wood ? "wood" : "granite", c, corner, tall: true }), hall = (q: Partial<SdtHall>) => sdtGreat(K, { h: 2, win: small, corner, share: 0.8, ...q }), out = Math.min(0.34, F.high - 0.3);
  const under = (T: SdtR) => sdtFine(s, () => sdtLid(F, T, y1 + 0.012, shade(K.white, 0.6), -1));
  if (kind === 0) {
    const t = (w - tw) / 2, T: SdtR = [t, t + tw, -tw + out, out], y = sdtMass(K, A, y1, up, fh, c, hall({ gap: tw + 0.2, n: 2 * sbRound((w - tw) / 5.6, 1, 4) })), v = sdtMass(K, T, y1, up + 1, fh, c, hall({ n: 1, in: 0.4, most: 1.8 }), { l: y + fh, r: y + fh, seed: 40 }); under(T); sdtCornice(K, A, y, sdtHead(small, fh), 0.3, K.white, 1.4);
    sdtHip(K, A, y + 0.004, Math.min(3.6, d * 0.27), K.roof, { eave: 0.27 }); const z = sdtMass(K, T, v, 1, 2.9, c, (S, a, _n, h, col) => { sdtCover(S, 0, S.L, a, a + h, col, K.mat); sdtClock(S, S.L / 2, a + h * 0.5, Math.min(1.05, S.L * 0.27), K.white); }, { l: v, r: v }); sdtCornice(K, T, v + 0.12, 0.4, 0.16, K.white); sdtCap(K, T, z, 4.6, M(5) < 0.5 ? "cut" : "bell"); if (M(5) < 0.5) sdtFlag(K, w / 2, -tw / 2 + out, z + 4.9, 2.6, b.accent);
  } else if (kind === 1) {
    const e = sdtClamp(w * 0.19, 1.9, 3.6), x = Math.min((w - 2 * e) * 0.6, 8), t = w / 2, H = up * fh, r = x / 2, p = sdtEdge(K), q = sdtEdge(K, 1), y = sdtMass(K, A, y1, up, fh, c, (S, a, n, h, col, sd) => { if (S.which) { sdtWalls(K, { win: small, pitch: 3.4, corner, cut: [e, e] })(S, a, n, h, col, sd); return; } sdtCover(S, 0, S.L, a, a + n * h, col, K.mat); });
    const g = w - 2 * e, h = g * 0.5; sdtArch(K, F, t - r, t + r, y1 + 0.7, Math.max(y1 + 1, y1 + H - r * 0.75), r, { o: 0.05, ring: K.white, k: 0.42, keep: true, n: sbRound(x / 0.9, 4, 7) }); sdtLid(F, A, y + 0.004, K.roof); sdtCross(K, [e, w - e, -K.d, 0], y + (r * 0.3 > 1 ? 0.3 : 0.1), h, { side: -0.02, eave: 0.03, rake: 0.4 });
    for (const T of [[p, e, -e, out], [w - e, w - q, -e, out]] as SdtR[]) { const v = sdtMass(K, T, y1, up + 1, fh, c, sdtWalls(K, { win: small, pitch: 9, n: 1, corner }), { l: y, r: y, seed: 30 }); under(T); sdtCornice(K, T, v, sdtHead(small, fh), 0.22, K.white); sdtCap(K, T, v, e * 0.95, "bell"); }
  } else if (kind === 2) {
    const a = sdtEdge(K), T: SdtR = [a, a + tw, -tw + out, out], y = sdtMass(K, A, y1, up, fh, c, hall({ pitch: 3, in: tw + 0.4, out: 0.4, cut: [tw, 0], n: sbRound((w - tw * 1.2) / 3, 1, 7) })), v = sdtMass(K, T, y1, up + 2, fh, c, sdtWalls(K, { win: small, pitch: 9, n: 1, corner }), { l: y + fh, r: y + fh, seed: 40 }); under(T);
    sdtCornice(K, A, y, sdtHead(small, fh), 0.29, K.white, 1.3, tw + 0.1); sdtHip(K, A, y + 0.004, Math.min(4.4, d * 0.34), K.roof, { eave: 0.31, flat: 0.12 }); sdtCornice(K, T, v, sdtHead(small, fh), 0.22, K.white); sdtLid(F, T, v + 0.006, K.white); const P = sdtGrow(T, -0.24); sdtClock(F, (T[0] + T[1]) / 2, v - fh * 0.5, tw * 0.24, K.white, out + 0.03); sdtCap(K, P, sdtBelfry(K, P, v + 0.01, 2.7), tw * 1.2, "flare");
  } else if (kind === 3) {
    const g = sdtClamp(w * 0.4, 4, 9), t = (w - g) / 2, P: SdtR = [t, t + g, -d * 0.4, out], y = sdtMass(K, A, y1, up, fh, c, hall({ gap: g, n: 2 * sbRound(t / 3, 1, 3), in: 0.25 })), v = sdtMass(K, P, y1, up, fh, c, hall({ n: 3, in: 0.4, ring: K.white, keep: true }), { l: y, r: y, seed: 40 }); under(P); sdtMansard(K, A, y, 3.4, 1.5, Mi(5, 3));
    sdtCross(K, P, v, g * 0.2, { shape: "gable", side: 0.2, eave: 0.42, end: two }); const k = sbRound(t / 2.8, 1, 3); for (const p of [0, t + g]) sdtEach(k, (i) => sdtDormer(K, p + t * (i + 0.5) / k, Math.min(1.5, t / k * 0.58), -0.1, y + 0.75, 1.65, 1.5, { kind: "round", cell: i })); sdtFine(s, () => sdtDisc(F, w / 2, out + 0.445, v + SDT_EAVE + g * 0.075, g * 0.045, K.white)); const m = w / 2; sdtCrest(K, [1.4, w - 1.4, -3, -1.3], y + 3.7); sdtFlag(K, m, -d * 0.3, y + 3.6, 4, b.accent);
  } else if (kind === 4) {
    const y = sdtMass(K, A, y1, up, fh, c, hall({ pitch: 3.3, pier: 0.34, pc: K.white })), e = w * 0.27, h = 2.5, r = Math.min(e * 0.9, 3.4); sdtLong(K, [0.05, w - 0.05, -K.d, -0.5], y, 2, { side: 0, eave: 0 }); sdtBox(F, [0.02, w - 0.02, -0.5, 0.012], y, y + 1.1, c); sdtCornice(K, [0.02, w - 0.02, -0.5, 0.012], y + 1.14, 0.8, 0.5, K.white, 1.2);
    sdtBox(F, [e, w - e, -0.46, 0.03], y + 1.142, y + h, two, "fblr"); const m = w / 2; sdtBox(F, [e - 0.2, w - e + 0.2, -0.6, 0.3], y + h, y + h + 0.24, K.white, "fblrtu"); const P = (i: number, u: number, o: number): SbP3 => { const a = Math.PI * i / 7; return [m - Math.cos(a) * r * u, o, y + h + 0.24 + Math.sin(a) * r * u * 0.8]; };
    sdtEach(7, (i) => { sbTri(F, [m, 0.02, y + h + 0.24], P(i, 1, 0.02), P(i + 1, 1, 0.02), [0, 1, 0], i % 2 ? b.accent : K.white); sbTri(F, [m, -0.3, y + h + 0.24], P(i, 1, -0.3), P(i + 1, 1, -0.3), [0, -1, 0], shade(c, 0.8)); sdtFine(s, () => sbSlope(F, P(i, 1, 0.02), P(i + 1, 1, 0.02), P(i + 1, 1, -0.3), P(i, 1, -0.3), [-Math.cos(Math.PI * (i + 0.5) / 7), 0, Math.sin(Math.PI * (i + 0.5) / 7)], K.white)); });
    const x = Math.min(0.95, w * 0.07); for (const t of [x + 0.4, w - x - 0.4]) sdtLantern(K, t, -x - 0.3, x, y + 1.18, 1.7, "bell", K.roof, 6);
  } else {
    const g = 1.9, y = sdtMass(K, [0, w, -K.d, -g], y1, up, fh, c, hall({ pitch: 3.3, corner: undefined })), e = Math.min(1.5, w * 0.12); sdtLid(F, [0, w, -g, 0], y1 + 0.012, K.granite); for (const [p, q] of [[0, e], [w - e, w]]) sdtMass(K, [p, q, -g - 0.1, 0], y1, up, fh, c, (S, a, n, h, col) => sdtCover(S, 0, S.L, a, a + n * h, col, K.mat), { l: y1, r: y1 });
    sdtGallery(K, e, w - e, -g, -0.12, y1, up, fh, { posts: sbRound((w - 2 * e) / 3, 2, 6), r: 0.26, round: true, decks: false }); sdtHip(K, A, y, 2.2, K.roof, { flat: 0.5, eave: 0.55 }); const r = Math.min(3.4, w * 0.2, d * 0.24), o = -d * 0.5, v = y + SDT_EAVE + 2.21; sdtLantern(K, w / 2, o, r, v, 2.7, "dome", lerpColor(K.roof, b.accent, 0.35)); sdtLantern(K, w / 2, o, r * 0.24, v + 2.7 + r * 1.06, 1.1, "bell", SDT_GOLD, 6);
  }
};

// ---- 1924 to 1986: painted blocks -----------------------------------------------------------------------------------
// Flats in clapboard, too long for one roof. Its model picks a row of gables over bays; a doorway pavilion under a hipped roof and a cupola; porches between two gabled wings; two gambrel ends; boxes under
// slanting roofs, stepped along the street; a flat-roofed block of bays and corner porches; or one long roof with a shed of windows across it, and a glazed stair.
export const sdtBlock: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, two = K.two, up = b.floors - 1, fh = 3 + 0.12 * M(2), A: SdtR = [0, w, -K.d, 0], win = M(3) < 0.5 ? SDT_LOW : SDT_SIX, shut = M(4) < 0.55 ? K.dark : undefined, W: SdtWall = { win, pitch: 3, corner: K.white, back: shut };
  const n0 = sbRound(w / 6.6, 2, 5), y1 = sdtGround(K, { gh: 3.7, win, cols: sdtCols(w, W), back: shut, post: "wood", c: kind === 5 || kind === 4 ? two : c, corner: kind === 4 ? undefined : K.white, band: b.shop ? K.dark : c }), sheet = kind === 4;
  // The columns of windows beside `n0` bays, x wide, one every p from t0: one on each side of a bay, or one between two where there is no room for more.
  const beside = (t0: number, p: number, x: number) => { const e = (p - x) / 2; return Array.from({ length: n0 * 2 }, (_, i) => (e > 1.7 ? t0 + p * ((i >> 1) + 0.5) + (i % 2 ? 1 : -1) * (x + e) / 2 : t0 + p * (i / 2 + 0.5))).filter((_, i) => e > 1.7 || (i % 2 && i < n0 * 2 - 1)); };
  if (kind === 0) {
    const p = w / n0, x = Math.min(2.7, p * 0.42), y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, at: beside(0, p, x) })), h = Math.min(p * 0.5, 4.4); sdtLong(K, A, y, Math.min(4.8, d * 0.36));
    sdtEach(n0, (i) => { const m = p * (i + 0.5), o = Math.min(0.75, F.high - 0.1); sdtBay(K, F, m, x, o, y1 + 0.05, up, fh, i % 2 ? c : two, { win, cell: i * 4 }); sdtCross(K, [m - x / 2 - 0.25, m + x / 2 + 0.25, -d * 0.4, 0], y + 0.05, x * 0.62, { side: 0.12, eave: o + 0.08, end: i % 2 ? c : two, trim: K.white }); }); if (h > 3) for (const u of [0.25, 0.75]) sdtChimney(K, w * u, -d * 0.52, y + 3, y + 6.4, 0x9a5a48);
  } else if (kind === 1) {
    const g = sdtClamp(w * 0.3, 3.4, 7.5), t = (w - g) / 2, o = Math.min(0.4, F.high - 0.3), P: SdtR = [t, t + g, -d * 0.4, o], y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, gap: g + 0.2, n: 2 * sbRound(t / 2.9, 1, 5), in: 0.3 })), v = sdtMass(K, P, y1, up, fh, K.white, sdtWalls(K, { ...W, n: g > 5 ? 3 : 1, in: 0.6, back: K.dark, corner: undefined, pier: 0.4, pc: K.white }), { l: y, r: y, seed: 40 }); sdtFine(s, () => sdtLid(F, [t, t + g, 0.002, o], y1 + 0.012, shade(c, 0.5), -1));
    const h = Math.min(3.8, d * 0.29); sdtHip(K, A, y, h, K.roof, { steep: 0.8 }); sdtCross(K, P, v + 0.02, g * 0.24, { eave: 0.42, side: 0.2, end: K.white }); sdtFine(s, () => sdtDisc(F, w / 2, o + 0.445, v + SDT_EAVE + g * 0.09, g * 0.055, K.dark)); sdtBox(F, [w / 2 - 1.2, w / 2 + 1.2, -d * 0.5 - 1.2, -d * 0.5 + 1.2], y + h - 0.7, y + h + 0.9, K.white); sdtLantern(K, w / 2, -d * 0.5, 1, y + h + 0.91, 1.9, "bell");
  } else if (kind === 2) {
    const x = sdtClamp(w * 0.31, 3, 9), g = 1.7, L: SdtR = [0, x, -K.d, 0], R: SdtR = [w - x, w, -K.d + 0.05, 0], B: SdtR = [x, w - x, -K.d + 0.1, -g], sk = sdtWalls(K, { ...W, pitch: 2.7, in: 0.3 }), y = sdtMass(K, L, y1, up, fh, c, sk, { r: y1 }); sdtMass(K, R, y1, up, fh, two, sk, { l: y1, seed: 9 }); const v = sdtMass(K, B, y1, up, fh, c, sdtWalls(K, { ...W, pitch: 2.4, back: undefined, corner: undefined }), { seed: 4 }), h = Math.min(4.6, x * 0.55); sdtLid(F, [x, w - x, -g, 0], y1 + 0.012, K.granite);
    sdtLong(K, [x, w - x, B[2], -0.12], v, h * 0.8, { side: 0.03, eave: 0.02, ends: [false, false] }); [L, R].forEach((Q, i) => { sdtCross(K, Q, y, h, { side: 0.14, eave: 0.36, shape: M(5) < 0.5 ? "gable" : "kick", end: i ? two : c }); const m = (Q[0] + Q[1]) / 2; sbPic(F, m - 0.6, m + 0.6, 0.395, y + 0.6, y + 2, SDT_PANES, K.white, K.cell + i); }); sdtGallery(K, x + 0.02, w - x - 0.02, -g, -0.16, y1, up, fh, { posts: sbRound((w - 2 * x) / 3, 2, 6), r: 0.13, board: M(6) < 0.6 });
  } else if (kind === 3) {
    const x = sdtClamp(w * 0.36, 3.4, 10), n = Math.max(1, up - 1), y = sdtMass(K, A, y1, n, fh, c, sdtWalls(K, W)), h = Math.min(fh * 1.75, x * 0.72), R = (t: number, e: number, col: number) => { const Q: SdtR = [t, t + e, -K.d + (t ? 0.05 : 0), 0.05], r = sdtCross(K, Q, y, h, { shape: "gambrel", side: 0.1, eave: 0.34, end: col }), m = t + e / 2, k = e > 6 ? 3 : 2; sdtEach(k, (i) => sbPic(F, m + (i - (k - 1) / 2) * 1.6 - 0.55, m + (i - (k - 1) / 2) * 1.6 + 0.55, 0.42, y + 0.75, y + 2.35, SDT_PANES, K.white, K.cell + i)); return r; }; sdtLid(F, A, y + 0.004, K.roof);
    R(0.1, x, two); R(w - x - 0.1, x, two); const a = x + 0.24, z = w - a; if (z - a > 1.2) { sdtLong(K, [a, z, -K.d + 0.1, -0.3], y, h * 0.9, { shape: "gambrel", side: 0, eave: 0.25, ends: [false, false] }); const k = sbRound((z - a) / 2.8, 1, 4); sdtEach(k, (i) => sdtDormer(K, a + (z - a) * (i + 0.5) / k, Math.min(1.7, (z - a) / k * 0.66), -0.45, y + 0.8, 1.6, 2, { kind: "shed", wall: c, cell: i })); } for (const u of [0.3, 0.7]) sdtChimney(K, w * u, -d * 0.52, y + h * 0.5, y + h + 1.5, 0x9a5a48);
  } else if (sheet) {
    const p = w / n0; sdtLid(F, A, y1 + 0.006, K.roof); sdtEach(n0, (i) => {
      const lift = i % 2 ? 0 : 1, o = i % 2 ? -1.3 : -0.02 * i, P: SdtR = [p * i, p * (i + 1), -K.d + 0.03 * i, o], n = Math.max(1, up - 1 + lift), col = i % 2 ? two : c, low = y1 + Math.max(1, up - 1) * fh, v = sdtMass(K, P, y1, n, fh, col, sdtWalls(K, { win: SDT_LOW, mat: "board", pitch: 2.6, in: 0.3 }), { l: lift && i ? low : undefined, r: lift && i < n0 - 1 ? low : undefined, seed: i * 5 });
      const at = i % 2 ? 0.86 : 0.14, h = Math.min(p * 0.5, 3.2), e = 0.02; sdtPrism(K, sdtOutline("gable", P[0] + e, P[1] - e, v, h, at), P[2], o + 0.02, { end: col, rake: 0.2 }); const x = p * 0.5, t = p * (i + 0.5); sbQ(F, t - x / 2, t + x / 2, o + 0.045, v + 0.45, v + SDT_EAVE + h * 0.42, SDT_PANE, i % 2 ? -1 : SDT_LAMP); sdtFine(s, () => { for (const k of [-0.5, 0, 0.5]) sbQ(F, t + k * (x - 0.1) - 0.05, t + k * (x - 0.1) + 0.05, o + 0.06, v + 0.45, v + SDT_EAVE + h * 0.42, K.white); });
      if (i % 2) sdtEach(n, (f) => { const y = y1 + f * fh; sdtBox(F, [P[0] + 0.05, P[1] - 0.05, o - 0.05, -0.1], y + (f ? -0.16 : 0.01), y + 1, f % 2 ? c : K.white, f ? "ft" : "ft"); if (f) sdtFine(s, () => sdtLid(F, [P[0] + 0.05, P[1] - 0.05, o, -0.1], y - 0.16, shade(c, 0.5), -1)); });
    });
  } else if (kind === 5) {
    const x = sdtClamp(w * 0.2, 2.6, 4.2), g = 1.6, B: SdtR = [x, w, -K.d, 0], C: SdtR = [0, x, -K.d + 0.05, -g], p = (w - x) / n0, y = sdtMass(K, B, y1, up, fh, c, sdtWalls(K, { ...W, at: beside(0, p, Math.min(2.6, p * 0.5)) }), { l: y1 }); sdtMass(K, C, y1, up, fh, c, sdtWalls(K, { ...W, n: 1, corner: undefined }), { seed: 20 }); sdtLid(F, [0, x, -g, 0], y1 + 0.012, K.granite); sdtGallery(K, 0, x - 0.02, -g, 0, y1, up, fh, { posts: 2, r: 0.15, board: true });
    const o = Math.min(0.7, F.high - 0.1); sdtEach(n0, (i) => sdtBay(K, F, x + p * (i + 0.5), Math.min(2.6, p * 0.5), o, y1 + 0.05, up, fh, two, { win, cell: i * 4, square: M(5) < 0.4 })); sdtFlat(K, A, y + 0.01, 0.9, c); sdtCornice(K, A, y + 0.75, 1, o + 0.12, K.white, 1.4);
  } else {
    const tw = sdtClamp(w * 0.17, 2.2, 3.4), n = Math.max(1, up - 1), t = w * (0.3 + 0.3 * M(5)), at = M(6) < 0.5 ? 0 : 1, a = sdtEdge(K, at), y = sdtMass(K, A, y1, n, fh, c, sdtWalls(K, { ...W, pitch: 3.2, in: at ? 0.2 : tw + 0.4, out: at ? tw + 0.4 : 0.2, cut: at ? [0, tw] : [tw, 0] })), h = Math.min(6, fh * 1.7), out = Math.min(0.36, F.high - 0.3), sl = h / ((d + 0.8) / 2); sdtLong(K, A, y, h, { eave: out - 0.04 }); const T: SdtR = at ? [w - a - tw, w - a, -tw, out] : [a, a + tw, -tw, out], g0 = at ? 0.9 : tw + 0.8, g1 = at ? w - tw - 0.8 : w - 0.9;
    const k = sbRound((g1 - g0) / 2, 2, 12); sdtDormer(K, (g0 + g1) / 2, g1 - g0, -0.8, y + SDT_EAVE + 1.22 * sl - 0.1, 1.9, 2.4, { kind: "shed", wall: two, panes: k, fall: sl }); const v = sdtMass(K, T, y1, n + 1, fh, K.white, (S, z, m, e, col) => { sdtCover(S, 0, S.L, z, z + m * e, col, "plain"); if (S.which) return; sbQ(S, 0.35, S.L - 0.35, 0.03, z + 0.2, z + m * e - 0.3, SDT_PANE, SDT_LAMP); sdtFine(s, () => { sdtEach(m * 2 - 1, (i) => sbQ(S, 0.35, S.L - 0.35, 0.05, z + 0.2 + (i + 1) * e / 2 - 0.05, z + 0.2 + (i + 1) * e / 2 + 0.05, K.white)); sbQ(S, S.L / 2 - 0.05, S.L / 2 + 0.05, 0.062, z + 0.2, z + m * e - 0.3, K.white); }); }, { l: y, r: y });
    sdtFine(s, () => sdtLid(F, T, y1 + 0.012, shade(K.white, 0.6), -1)); sdtCap(K, T, v, tw * 0.9, "pyramid"); sdtChimney(K, t, -d * 0.52, y + h * 0.6, y + h + 1.6, K.granite, 1.3);
  }
};

// ---- 1980 to 2023: lofts --------------------------------------------------------------------------------------------
// Flats in the mills, once the looms had gone. Its model picks a granite shell with a box of glass on it; one with a steep metal roof whose end is all glass; a new mill of three uneven gables; an old gabled
// wall with a tall new house beside it; a long glazed monitor and a stair tower that shines where the bell hung; stacked boxes of board and metal; or a metal roof that folds down over the wall.
export const sdtLofts: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), stone = K.mat === "stone", shell = stone ? K.wall : lerpColor(0xaaa79f, b.wall, 0.12), sheet = stone ? lerpColor(b.roof, 0x4a5258, 0.4) : b.wall, warm = 0xa87a52, up = b.floors - 1, fh = 3.35 + 0.15 * M(2), A: SdtR = [0, w, -K.d, 0], pale = lerpColor(shell, 0xf0ece0, 0.6), white = K.white;
  const oldWin = M(3) < 0.5 ? SDT_STONE : SDT_MILL, W: SdtWall = { win: oldWin, mat: "stone", pitch: 2.9, back: pale, lintel: true }, granite = sdtWalls(K, W), base = kind === 2 || kind === 5 || kind === 6 ? lerpColor(K.granite, shell, 0.4) : shell, y1 = sdtGround(K, { gh: 4.2, c: base, mat: "stone", win: SDT_STONE, cols: sdtCols(w, W), back: pale, lintel: true, pc: base }), glass = sdtBands(K, { mat: "board", m: 0.4, pier: 2.7, pc: K.dark, sill: 0.35 });
  // A sheet of glass on the face of a gable, under an outline drawn in by `x`, with white bars.
  const gable = (P: SdtPt[], o: number, x: number, bar: number) => {
    const m = (P[0][0] + P[P.length - 1][0]) / 2, y = P[0][1], top = Math.max(...P.map((p) => p[1])), I = P.map(([t, v]): SdtPt => [m + (t - m) * (1 - 2 * x / (P[P.length - 1][0] - P[0][0])), y + (v - y) * (1 - x * 1.2 / (top - y))]); for (let i = 0; i + 1 < I.length; i++) sdtTri(F, [m, o, y + 0.15], [I[i][0], o, I[i][1] + 0.15 * (I[i][1] === y ? 1 : 0)], [I[i + 1][0], o, I[i + 1][1] + 0.15 * (I[i + 1][1] === y ? 1 : 0)], [0, 1, 0], SDT_PANE, SDT_LAMP);
    sdtFine(s, () => { const n = sbRound((P[P.length - 1][0] - P[0][0]) / 1.5, 2, 8); for (let i = 1; i < n; i++) { const t = I[0][0] + (I[I.length - 1][0] - I[0][0]) * i / n; let v = y; for (let j = 0; j + 1 < I.length; j++) if (t >= I[j][0] && t < I[j + 1][0]) v = I[j][1] + (I[j + 1][1] - I[j][1]) * (t - I[j][0]) / (I[j + 1][0] - I[j][0]); sbQ(F, t - 0.05, t + 0.05, o + 0.02, y + 0.15, v, bar); } const u = (top - y) * 0.36; sbQ(F, I[0][0] + x + u * 0.5, I[I.length - 1][0] - x - u * 0.5, o + 0.034, y + u, y + u + 0.14, bar); });
  };
  if (kind === 0) {
    const n = up > 3 ? 2 : 1, y = sdtMass(K, A, y1, up - n, fh, shell, granite); sdtFlat(K, A, y, 0.55, shell, pale); sdtCornice(K, A, y - 0.02, 0.28, 0.16, pale); const B: SdtR = [w * 0.05 + 0.35, w * 0.95 - 0.35, -K.d + 0.5, -1.5], v = sdtMass(K, B, y + 0.03, n, fh, sheet, glass, { l: y, r: y, seed: 9 }), R = sdtFit(K, [B[0] - 0.6, B[1] + 0.6, B[2], -0.35]); sdtBox(F, R, v, v + 0.3, K.dark, "fblrt"); sdtFine(s, () => { for (const [p, q] of [[R[0], B[0]], [B[1], R[1]]]) sdtLid(F, [p, q, B[2], B[3]], v, shade(K.dark, 0.55), -1); sdtWarm(F, [R[0] + 0.02, R[1] - 0.02, B[3], R[3] - 0.02], v - 0.004); sdtEach(2, (i) => sdtColumn(F, i ? R[1] - 0.25 : R[0] + 0.25, -0.65, y + 0.03, v, 0.09, K.dark, false)); }); const x = Math.min(3, w * 0.2); sdtBox(F, [w * 0.6, w * 0.6 + x, -d * 0.7, -d * 0.4], v + 0.29, v + 2.3, warm, "fblrt");
  } else if (kind === 1) {
    const n = Math.max(1, up - 2), g = sdtClamp(w * 0.42, 5, 9), t = M(5) < 0.5 ? 0.3 : w - g - 0.3, y = sdtMass(K, A, y1, n, fh, shell, granite), h = Math.min(fh * 2, 7.2), sl = h / ((d + 0.7) / 2); sdtLong(K, A, y, h, { c: sheet, trim: K.dark, end: shell, eave: 0.35 }); const Q: SdtR = [t, t + g, -d * 0.45, 0.05], P = sdtOutline("gable", Q[0], Q[1], y + 0.02, Math.min(h - 0.5, g * 0.66)); sdtPrism(K, P, Q[2], 0.41, { c: sheet, trim: K.dark, end: sheet, rake: 0.2 }); gable(P, 0.46, 0.5, white);
    const a = t > w / 2 ? 0.4 : t + g + 0.5, z = t > w / 2 ? t - 0.5 : w - 0.4, k = sbRound((z - a) / 3, 1, 5); if (z - a > 1.6) sdtEach(k, (i) => sdtDormer(K, a + (z - a) * (i + 0.5) / k, Math.min(1.9, (z - a) / k * 0.62), -0.6, y + SDT_EAVE + 0.95 * sl - 0.1, 2.1, 1.7, { kind: "shed", wall: K.dark, roof: sheet, crop: [SDT_STEEL[0], 10, 26, 64, 62], cell: i, fall: sl }));
  } else if (kind === 2) {
    const xs = [0, 0.36 + 0.06 * M(5), 0.64 + 0.08 * M(6), 1].map((u) => u * w), hs = [0, 1, 0].map((v, i) => Math.max(1, up - 1 + (M(7) < 0.5 ? v : i === 2 ? 1 : 0))), cols = [sheet, warm, lerpColor(sheet, 0xe8e4d8, 0.55)]; sdtLid(F, A, y1 + 0.006, K.roof); let low = 0;
    sdtEach(3, (i) => { const P: SdtR = [xs[i], xs[i + 1], -K.d + 0.04 * i, i === 1 ? -0.9 : -0.02 * i], n = hs[i], v = sdtMass(K, P, y1, n, fh, cols[i], sdtBands(K, { mat: "board", m: 0.7, pier: 3, pc: cols[i], sill: 0.5 }), { l: i && hs[i - 1] < n ? low : undefined, r: i < 2 && hs[i + 1] < n ? y1 + hs[i + 1] * fh : undefined, seed: i * 7 }), g = xs[i + 1] - xs[i], O = sdtOutline("gable", xs[i] + 0.03, xs[i + 1] - 0.03, v, g * (0.62 + 0.14 * M(8 + i)), [0.5, 0.3, 0.66][i]); sdtPrism(K, O, P[2], P[3] + 0.22, { c: shade(cols[i], 0.85), trim: K.dark, end: cols[i], rake: 0.18 }); gable(O, P[3] + 0.27, Math.max(0.9, g * 0.2), K.dark); low = v; });
    if (hs[1] >= 1) sdtEach(hs[1], (f) => { const y = y1 + f * fh, P: SdtR = [xs[1] + 0.05, xs[2] - 0.05, -0.92, -0.06]; sdtBox(F, P, y + (f ? -0.18 : 0.01), y + 0.05, K.dark, "ft"); sbQ(F, P[0], P[1], -0.09, y + 0.05, y + 0.95, shade(warm, 1.15)); sdtFine(s, () => { sbWall(F, P[0], -0.13, P[1], -0.13, 0, -1, y + 0.05, y + 0.95, warm); if (f) sdtLid(F, P, y - 0.18, shade(warm, 0.5), -1); }); });
  } else if (kind === 3) {
    const g = sdtClamp(w * 0.52, 5, 14), right = M(5) < 0.5, B: SdtR = right ? [w - g, w, -K.d, 0] : [0, g, -K.d, 0], C: SdtR = right ? [0, w - g, -K.d + 0.05, -1.1] : [g, w, -K.d + 0.05, -1.1], n = Math.max(1, up - 2), y = sdtMass(K, B, y1, n, fh, shell, granite, { l: undefined }), h = g * 0.52; const O = sdtOutline("gable", B[0] + 0.02, B[1] - 0.02, y, h); sdtPrism(K, O, B[2], 0.12, { c: sheet, trim: pale, end: shell, rake: 0.36 });
    const m = (B[0] + B[1]) / 2, x = Math.min(1.3, g * 0.13); sdtArch(K, F, m - x, m + x, y + 0.7, y + 0.9 + h * 0.2, x, { o: 0.125, ring: pale, keep: true }); const v = sdtMass(K, C, y1, up + 1, fh, sheet, sdtBands(K, { mat: "board", m: 0.6, pier: 3.2, pc: warm }), { l: right ? undefined : y, r: right ? y : undefined, seed: 11 }); sdtLid(F, [C[0], C[1], -1.1, 0], y1 + 0.012, K.granite);
    const cw = C[1] - C[0]; sdtEach(up, (f) => { const e = y1 + (f + 1) * fh, i = f % 2, P: SdtR = [C[0] + (i ? cw * 0.45 : 0.25), C[1] - (i ? 0.25 : cw * 0.45), -1.12, -0.05]; sdtBox(F, P, e - 0.18, e + 0.04, K.dark, "flrt"); sbQ(F, P[0], P[1], P[3] + 0.006, e + 0.04, e + 0.95, warm); sdtFine(s, () => { sdtLid(F, P, e - 0.18, shade(warm, 0.5), -1); sbWall(F, P[0], P[3] - 0.04, P[1], P[3] - 0.04, 0, -1, e + 0.04, e + 0.95, shade(warm, 0.8)); }); }); sdtPrism(K, sdtOutline("gable", C[0] + 0.02, C[1] - 0.02, v, Math.min(3, cw * 0.4), right ? 0.9 : 0.1), C[2], -1, { c: sheet, trim: K.dark, end: sheet, rake: 0.18 });
  } else if (kind === 4) {
    const tw = sdtClamp(w * 0.2, 2.8, 4.4), end = M(5) < 0.5 ? 0 : 1, a = sdtEdge(K, end), out = Math.min(0.36, F.high - 0.3), T: SdtR = end ? [w - a - tw, w - a, -tw, out] : [a, a + tw, -tw, out], y = sdtMass(K, A, y1, up - 1, fh, shell, sdtWalls(K, { ...W, in: end ? 0.3 : tw + 0.3, out: end ? tw + 0.3 : 0.3, cut: end ? [0, tw] : [tw, 0] })), h = Math.min(3, d * 0.22); sdtLong(K, A, y, h, { c: sheet, trim: pale, end: shell, shape: "gable", eave: out - 0.04 }); sdtFine(s, () => sdtLid(F, T, y1 + 0.012, shade(K.dark, 0.6), -1));
    const Q: SdtR = [end ? 0.7 : tw + 0.8, end ? w - tw - 0.8 : w - 0.7, -d * 0.74, -d * 0.2]; if (Q[1] - Q[0] > 2) sdtMonitor({ ...K, wall: sheet, white: K.dark }, Q, y + h * 0.4, 2.9, 1.1, sheet);
    const z = y1 + (up + 1) * fh, panes = (S: SbFace, y0: number, m: number) => { sbQ(S, 0.16, S.L - 0.16, 0.03, y0 + 0.1, z - 0.1, SDT_PANE, SDT_LAMP); sdtFine(s, () => { sdtEach(m * 2, (i) => sbQ(S, 0.16, S.L - 0.16, 0.057, y0 + 0.1 + i * fh / 2, y0 + 0.22 + i * fh / 2, K.dark)); for (const u of [1 / 3, 2 / 3]) sbQ(S, S.L * u - 0.04, S.L * u + 0.04, 0.064, y0 + 0.1, z - 0.1, K.dark); }); }; sdtMass(K, T, y1, up + 1, fh, K.dark, (S, y0, m, e, col) => { sdtCover(S, 0, S.L, y0, y0 + m * e, col, "plain"); panes(S, y0, m); }, { l: y + 0.7, r: y + 0.7 }); sdtCap({ ...K, white: K.dark }, T, z, tw * 1.1, "pyramid", sheet, 0.2);
  } else if (kind === 5) {
    let y = y1 + 0.02; const cols = [sheet, warm, lerpColor(sheet, 0xeae6da, 0.6), warm], x = Math.min(w * 0.16, 3.6), sizes = up > 4 ? [2, 2, up - 4] : up > 2 ? [1, 2, up - 3] : [1, up - 1]; sdtLid(F, A, y1 + 0.006, K.roof); let P: SdtR = A;
    sizes.filter((n) => n > 0).forEach((n, i) => { const o = [Math.min(0.5, F.high - 0.1), -0.9, 0.25][i % 3], l = i % 2 ? x : 0.03, r = i % 2 ? w - 0.05 : w - x; P = [l, r, -K.d + 0.3 * i, o]; const g = 0.32; sdtBox(F, [Math.max(l, 0.3) + 0.4, r - 0.5, -K.d + 1, Math.min(o, -0.1) - 0.9], y, y + g, K.dark, "fblr"); const v = sdtMass(K, P, y + g, n, fh, cols[i], sdtBands(K, { mat: i === 1 ? "lap" : "board", m: 0.7 + 0.5 * i, pier: 2.9, pc: cols[(i + 2) % 4], sill: 0.4 }), { l: y1, r: y1, seed: i * 6 }); sdtLid(F, P, y + g, shade(cols[i], 0.45), -1); sdtLid(F, P, v + 0.012, lerpColor(K.roof, 0x9a9184, 0.4)); sdtFine(s, () => { const E = sdtGrow(P, 0.03); sdtFrus(F, E, v - 0.2, E, v + 0.05, K.dark, "flr"); }); y = v + 0.013; });
    if (P[1] - P[0] > 4) sdtBox(F, [P[0] + 1, P[0] + 3.4, -d * 0.7, -d * 0.45], y, y + 2.1, warm, "fblrt");
  } else {
    const n = Math.max(1, up - 2), y = sdtMass(K, A, y1, n, fh, shell, granite), h = (up - n) * fh + 1.2, T = sdtMansard(K, A, y, h, 2, 0, sheet, K.dark), k = sbRound(w / 3.7, 2, 8), rows = up - n; sdtCornice(K, A, y - 0.02, 0.26, 0.14, pale);
    sdtEach(rows, (j) => sdtEach(k, (i) => { if ((i + j) % 2 && k > 2 && rows > 1) return; const t = w * (i + 0.5) / k, x = Math.min(2.3, w / k * 0.7), o = 0.2 - 1.05 * j, v = y + 0.5 + j * fh, Q: SdtR = [t - x / 2, t + x / 2, o - 2.4, Math.min(o, F.high - 0.05)], S = sdtSide(K, Q, 0), col = j % 2 ? white : warm; sdtBox(F, Q, v, v + 2.6, col); sdtFine(s, () => sdtLid(F, Q, v, shade(col, 0.5), -1)); sbQ(S, 0.2, x - 0.2, 0.02, v + 0.2, v + 2.4, SDT_PANE, M(30 + i + j * 9) < 0.65 ? SDT_LAMP : -1); sdtFine(s, () => sbQ(S, x * 0.5 - 0.05, x * 0.5 + 0.05, 0.04, v + 0.2, v + 2.4, K.dark)); }));
    const m = (T[0] + T[1]) / 2, x = Math.min(2.4, (T[1] - T[0]) * 0.24); if (T[3] - T[2] > 3) sdtBox(F, [m - x, m + x, T[2] + 0.8, T[3] - 1.2], y + h + 0.3, y + h + 2.1, sheet, "fblrt");
  }
};

// ---- 1816 to 1980: meeting houses, schools, a library and clinics ------------------------------------------------------
// Its model picks a steeple in stages over a gable; a temple of columns under a domed belfry; a chapel with pointed windows and a side tower; a schoolhouse with a bell; a shingled library with a round
// tower and a gambrel; an eight-sided hall under a lantern; a long low clinic with a columned porch and a cupola; or the steep roof of 1970, split by a blade of glass, beside a bell between two walls.
export const sdtMeeting: SbDraw = (b, _g, s, rnd) => {
  const K = sdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, white = K.white, up = Math.max(1, b.floors - 1), fh = 3.5 + 0.2 * M(2), A: SdtR = [0, w, -K.d, 0], shut = M(3) < 0.6 ? K.dark : undefined;
  const narrow = kind === 0 || kind === 1 || kind === 2 || kind === 4 || kind === 7, g = narrow ? Math.min(w, kind === 4 ? w * 0.62 : 12.5) : w, one = w - g < 2.6, t0 = one ? 0 : kind === 0 || kind === 1 ? (w - g) / 2 : M(5) < 0.5 ? 0 : w - g, t1 = one ? w : t0 + g, m = (t0 + t1) / 2, mat: SdtMat = kind === 4 ? "shingle" : K.mat, corner = kind === 4 || kind === 7 ? undefined : white;
  const win = kind === 2 ? SDT_POINT : kind === 7 ? SDT_LOW : SDT_SIX, W: SdtWall = { win, mat, pitch: 2.9, corner, back: kind === 2 || kind > 3 ? undefined : shut }, y1 = sdtGround(K, { gh: 4.3, mat, win: SDT_SIX, cols: sdtCols(w, W), back: W.back, corner, tall: true }), wing = (p: number, q: number) => { if (q - p < 1) return; const P: SdtR = [p, q, -K.d + 0.06, -0.5]; sdtLong(K, P, y1 + 0.006, Math.min(3.4, d * 0.26), { side: 0, eave: 0.46, end: c, ends: [p < 0.02, p >= 0.02] }); };
  const B: SdtR = [t0, t1, -K.d, 0], over = y1 + (narrow ? Math.min(3.4, d * 0.26) : 0), show = { l: t0 > 0.02 ? over : undefined, r: t1 < w - 0.02 ? over : undefined }, wings = () => { wing(0, t0); wing(t1, w); };
  if (kind === 0) {
    const y = sdtMass(K, B, y1, up, fh, c, sdtGreat(K, { h: up, n: 3, in: 0.5, corner: white, most: 1.6, back: shut, win }), show), h = (t1 - t0) * 0.3, r = sdtCross(K, B, y, h, { eave: 0.4, side: 0.3, rake: 0.5, end: c }), x = Math.min(1.75, (t1 - t0) * 0.15), o = -0.35 - x, S: SdtR = [m - x, m + x, o - x, o + x]; wings();
    sdtBox(F, S, r - x * 1.1, r + 2.6, white, "fblr"); sdtClock(F, m, r + 1.55, x * 0.5, SDT_GOLD, o + x); sdtLid(F, sdtGrow(S, 0.16), r + 2.8, white); sdtFine(s, () => sdtFrus(F, sdtGrow(S, 0.16), r + 2.55, sdtGrow(S, 0.16), r + 2.8, white)); const P = sdtGrow(S, -0.3), z = sdtBelfry(K, P, r + 2.81, 2.3), rr = x * 0.62;
    sdtLid(F, sdtGrow(P, 0.12), z + 0.16, white); sdtFrus(F, sdtGrow(P, 0.12), z, sdtGrow(P, 0.12), z + 0.16, white); const tall = 4 + 3 * M(6); sdtRings(F, m, o, [[rr, z + 0.16], [rr, z + 1.3], [rr * 1.15, z + 1.32], [rr * 0.78, z + 1.7], [0, z + 1.7 + tall]], (j) => (j < 2 ? white : K.roof), 8); sdtFine(s, () => sdtRings(F, m, o, [[rr + 0.012, z + 0.45], [rr + 0.012, z + 1.1]], () => SDT_PANE, 8, () => true)); sdtVane(K, m, o, z + 1.5 + tall, 1.8);
  } else if (kind === 1) {
    const e = 1.7, P: SdtR = [t0, t1, -K.d, -e], y = sdtMass(K, P, y1, up, fh, c, sdtWalls(K, { ...W, n: 3 }), show), h = (t1 - t0) * 0.24; sdtLid(F, [t0, t1, -e, 0], y1 + 0.012, K.granite); wings(); sdtGallery(K, t0, t1, -e, 0, y1, up, fh, { posts: 4, r: 0.36, round: true, decks: false }); const r = sdtCross(K, B, y, h, { eave: 0.3, side: 0.26, rake: 0.42, end: white }); sdtFine(s, () => sdtDisc(F, m, 0.33, y + SDT_EAVE + h * 0.4, h * 0.2, SDT_PANE, SDT_LAMP));
    const x = Math.min(1.7, (t1 - t0) * 0.15), o = -0.4 - x, S: SdtR = [m - x, m + x, o - x, o + x]; sdtBox(F, S, r - x, r + 1.5, c, "fblr"); sdtLid(F, sdtGrow(S, 0.14), r + 1.72, white); sdtFrus(F, sdtGrow(S, 0.14), r + 1.48, sdtGrow(S, 0.14), r + 1.72, white); sdtLantern(K, m, o, x * 0.84, r + 1.73, 2.7, "dome", lerpColor(K.roof, SDT_GOLD, 0.45));
  } else if (kind === 2) {
    const y = sdtMass(K, B, y1, 1, fh, c, sdtWalls(K, { ...W, n: 3 }), show), G = t1 - t0, h = G * 0.82, tw = Math.min(3.6, G * 0.3); sdtCross(K, B, y, h, { eave: 0.42, side: 0.2, rake: 0.55, end: c }); wings(); const x = Math.min(2, G * 0.17), side = t0 > 0 ? 0 : 1, in1 = side && t1 < w - 0.02 ? -0.17 : !side && t0 > 0.02 ? -0.17 : sdtEdge(K, side), S: SdtR = side ? [t1 - tw - in1, t1 - in1, -tw, 0.46] : [t0 + in1, t0 + tw + in1, -tw, 0.46];
    const c0 = m + (side ? -1 : 1) * G * 0.1; sdtArch(K, F, c0 - x, c0 + x, y + 0.7, y + 1.4 + h * 0.08, x * 1.5, { o: 0.425, point: true, keep: true, n: 4 }); const v = sdtMass(K, S, y1, 2 + up, fh, c, sdtWalls(K, { win: SDT_POINT, mat, pitch: 9, n: 1, corner: white }), { l: side ? y1 + (2 + up) * fh : y1, r: side ? y1 : y1 + (2 + up) * fh, seed: 40 }); sdtFine(s, () => sdtLid(F, [S[0], S[1], 0.002, S[3]], y1 + 0.012, shade(c, 0.5), -1)); sdtCap(K, S, v, tw * 2.1, "flare", K.roof, 0.4);
  } else if (kind === 3) {
    const e = sdtClamp(w * 0.3, 3.6, 7), t = (w - e) / 2, o = Math.min(0.38, F.high - 0.3), P: SdtR = [t, t + e, -d * 0.42, o], y = sdtMass(K, A, y1, up, fh, c, sdtWalls(K, { ...W, pitch: 1.75, gap: e, n: 2 * sbRound(t / 1.75, 1, 6), in: 0.45, back: undefined, belt: white })), v = sdtMass(K, P, y1, up, fh, c, sdtWalls(K, { ...W, n: 2, in: 0.4 }), { l: y, r: y, seed: 40 }); sdtFine(s, () => sdtLid(F, [t, t + e, 0.002, o], y1 + 0.012, shade(c, 0.5), -1));
    const h = Math.min(4.2, d * 0.31); sdtHip(K, A, y, h, K.roof, { eave: 0.55 }); sdtCross(K, P, v + 0.02, e * 0.36, { eave: 0.62, side: 0.2, end: K.two }); sbPic(F, w / 2 - 0.55, w / 2 + 0.55, o + 0.65, v + 0.45, v + 0.45 + Math.min(1.3, e * 0.22), SDT_PANES, white, K.cell); const x = 1.15, Q: SdtR = [w / 2 - x, w / 2 + x, -d * 0.5 - x, -d * 0.5 + x]; sdtBox(F, Q, y + h - 1.3, y + h + 1, c, "fblr"); sdtLid(F, Q, y + h + 1.004, white); const V = sdtGrow(Q, -0.12); sdtCap(K, V, sdtBelfry(K, V, y + h + 1.01, 1.9), 1.7, M(6) < 0.5 ? "pyramid" : "bell");
  } else if (kind === 4) {
    const r = sdtClamp(w * 0.13, 1.5, 2.6), y = sdtMass(K, A, y1, 1, fh, c, sdtWalls(K, { ...W, in: t0 > 0 ? 2 * r + 0.2 : 0.2, out: t0 > 0 ? 0.2 : 2 * r + 0.2, cut: t0 > 0 ? [2 * r, 0] : [0, 2 * r] })), G = t1 - t0, h = Math.min(G * 0.7, 6.5), o = Math.min(0.45, F.high - 0.1) - r * SDT_FACE, tt = t0 > 0 ? sdtSet(K, 0, r) : w - sdtSet(K, 1, r); sdtLid(F, A, y + 0.004, K.roof); if (!one) sdtLong(K, t0 > 0 ? [0, t0 - 0.02, -K.d + 0.06, 0] : [t1 + 0.02, w, -K.d + 0.06, 0], y, h * 0.68, { side: 0, eave: 0.3, end: c, ends: [t0 > 0, t0 <= 0] });
    sdtCross(K, B, y, h, { shape: "bell", eave: 0.36, side: 0.12, end: K.two }); const k = G > 7 ? 5 : 3; sdtEach(k, (i) => { const u = m + (i - (k - 1) / 2) * 1.12; sbPic(F, u - 0.5, u + 0.5, 0.385, y + 0.8, y + 2.6, SDT_CURVED, white, K.cell + i); }); const v = sdtTurret(K, tt, o, r, y1 + 0.02, 2, fh, c, 1); sdtCone(K, tt, o, r, v, r * 2.3, "cone"); if (!one) { const a = t0 > 0 ? t0 * 0.5 + r * 0.7 : (t1 + w) / 2 - r * 0.7; if (Math.abs(a - tt) > r + 0.9) sdtDormer(K, a, 1.8, -0.7, y + 1, 0.8, 1.6, { kind: "round", crop: SDT_CURVED, roof: shade(K.roof, 1.1), fall: h * 0.68 / ((d + 0.3) / 2) }); }
  } else if (kind === 5) {
    const r = Math.min(w / 2 - 0.3, d / 2 - 0.4, 7.4), o = -r * Math.cos(Math.PI / 8) - 0.05, t = w / 2, y0 = y1 + 0.006, N = 8, V = (i: number): SdtPt => { const a = Math.PI * 2 * (i + 0.5) / N; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; }, H = up * fh; sdtRailing(K, [0.1, w - 0.1, -1.5, -0.1], y1 + 0.007, 0.8); sdtRings(F, t, o, [[r, y0], [r, y0 + H]], () => c, N);
    sdtEach(N, (i) => { const a = V(i), z = V((i + 1) % N), nx = (a[0] + z[0]) / 2 - t, nz = (a[1] + z[1]) / 2 - o, l = Math.hypot(nx, nz), at = (u: number, k: number): SdtPt => [a[0] + (z[0] - a[0]) * u + nx / l * k, a[1] + (z[1] - a[1]) * u + nz / l * k]; const back = nz < -1, L = Math.hypot(z[0] - a[0], z[1] - a[1]), cc = L > 4 ? 2 : 1; if (back) return; sdtEach(cc, (j) => { const v = (j + 0.5) / cc, x = 0.62 / L, p = at(v - x, 0.024), q = at(v + x, 0.024); sbWall(F, p[0], p[1], q[0], q[1], nx, nz, y0, y0 + H, c, SDT_SIX.tile, K.cell + i + j + SDT_SIX.x0 / 128, (SDT_SIX.x1 - SDT_SIX.x0) / 128, 0, up); }); const p = at(0.0, 0.05), q = at(0.24 / L, 0.05), p1 = at(1 - 0.24 / L, 0.05), q1 = at(1, 0.05); sbWall(F, p[0], p[1], q[0], q[1], nx, nz, y0, y0 + H, white); sbWall(F, p1[0], p1[1], q1[0], q1[1], nx, nz, y0, y0 + H, white); });
    const v = y0 + H, h = r * 0.55; sdtRings(F, t, o, [[r, v - 0.02], [r + 0.4, v], [r + 0.4, v + 0.28]], () => white, N); sdtRings(F, t, o, [[r + 0.4, v + 0.28], [r * 0.26, v + 0.28 + h]], () => K.roof, N); sdtLantern(K, t, o, Math.max(1.1, r * 0.27), v + 0.2 + h, 2.2, M(6) < 0.5 ? "bell" : "dome");
  } else if (kind === 6) {
    const e = Math.min(w, sdtClamp(w * 0.5, 5.5, 11)), t = (w - e) / 2, gg = 1.6, P: SdtR = [t, t + e, -K.d + 0.05, -gg], n = up, h = Math.min(3.4, d * 0.25), low: [number, number][] = [[0, t], [t + e, w]], y = sdtMass(K, P, y1, n, fh, white, sdtWalls(K, { ...W, back: K.dark, n: e > 7 ? 3 : 2 }), { l: y1, r: y1 }); sdtLid(F, [t, t + e, -gg, 0], y1 + 0.012, K.granite); for (const [p, q] of low) if (q - p > 1) sdtLong(K, [p + 0.01, q - 0.01, -K.d + 0.1, 0], y1 + 0.006, h, { side: 0, eave: 0.34, end: c });
    for (const [p, q] of low) if (q - p > 3) sdtEach(sbRound((q - p) / 3.4, 1, 3), (i) => sdtDormer(K, p + (q - p) * (i + 0.5) / sbRound((q - p) / 3.4, 1, 3), 1.35, -0.7, y1 + SDT_EAVE + 0.45, 1.3, 1.7, { cell: i, wall: white, fall: h / ((d + 0.24) / 2) })); sdtGallery(K, t, t + e, -gg, 0, y1, n, fh, { posts: 4, r: 0.24, decks: false }); const r = sdtCross(K, [t, t + e, -K.d + 0.05, 0], y, e * 0.26, { eave: 0.34, side: 0.24, end: white }), x = 1.2, o = -d * 0.45; sdtBox(F, [w / 2 - x, w / 2 + x, o - x, o + x], r - 1.1, r + 0.8, white); sdtLantern(K, w / 2, o, 1, r + 0.81, 1.9, "bell");
  } else {
    const G = t1 - t0, at = 0.34 + 0.32 * Mi(6, 2), h = Math.min(G * 1.05, 11), x = t0 + 0.03 + (G - 0.06) * at, P = sdtOutline("gable", t0 + 0.03, t1 - 0.03, y1 + 0.02, h, at), top = y1 + 0.02 + SDT_EAVE + h, warm = 0xa87a52; sdtPrism(K, P, -K.d, 0.05, { end: c, trim: white, rake: 0.36 }); const k = sdtClamp(G * 0.09, 0.6, 1.1);
    sdtBox(F, [x - k - 0.25, x - k, -K.d + 0.3, 0.3], y1 + 0.03, top + 1.2, warm); sdtBox(F, [x + k, x + k + 0.25, -K.d + 0.36, 0.36], y1 + 0.03, top + 0.7, warm); sdtBox(F, [x - k, x + k, -K.d + 0.5, 0.12], y1 + 0.03, top + 0.4, K.dark, "bt"); sbQ(F, x - k, x + k, 0.12, y1 + 0.03, top + 0.4, SDT_PANE, SDT_LAMP); sdtFine(s, () => { const n = sbRound(h / 1.5, 3, 8); for (let i = 1; i < n; i++) sbQ(F, x - k, x + k, 0.14, y1 + h * i / n, y1 + h * i / n + 0.09, white); });
    if (!one) { const p = t0 > 0 ? 0 : t1, q = t0 > 0 ? t0 : w, z = (p + q) / 2, tall = top - 1.5; sdtBox(F, [p + 0.03, q - 0.03, -K.d + 0.1, 0.012], y1 + 0.006, y1 + 0.7, c, "fblr"); sdtLid(F, [p + 0.03, q - 0.03, -K.d + 0.1, 0.012], y1 + 0.7, K.roof); for (const e of [-1, 1]) sdtBox(F, [z + e * 0.95 - 0.15, z + e * 0.95 + 0.15, -2.6, -0.9], y1 + 0.7, tall, white, "fblrt"); sdtBox(F, [z - 0.8, z + 0.8, -2, -1.5], tall - 0.9, tall - 0.6, warm, "fbtu"); sdtRings(F, z, -1.75, [[0.62, tall - 2.4], [0.5, tall - 2.2], [0.36, tall - 1.3], [0, tall - 0.95]], () => SDT_GOLD, 6); }
  }
};

// Its entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open porch or a covered walk.
const sdtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const SPINDLETOWER_TYPES: Record<string, BuildingType> = {
  bellmill: { draw: sdtBellmill, years: [1814, 1910], width: [14, 42], depth: [13, 18], floors: [4, 6], mats: ["stone", "wood"], shop: "may", mid: true, entries: sdtDoors(5, 0, 2) },
  greenhotel: { draw: sdtHotel, years: [1840, 1926], width: [13, 42], depth: [12, 18], floors: [3, 5], mats: ["wood"], shop: "may", mid: true, entries: sdtDoors(5, 6, 1) },
  millbank: { draw: sdtBank, years: [1868, 1932], width: [10, 32], depth: [12, 17], floors: [2, 4], mats: ["stone", "brick"], shop: "may", mid: true, entries: sdtDoors(5, 0, 3) },
  odeonhall: { draw: sdtOdeon, years: [1866, 1920], width: [12, 34], depth: [13, 18], floors: [3, 4], mats: ["wood", "brick"], shop: "may", mid: true, entries: sdtDoors(5, 1, 2) },
  clapboardblock: { draw: sdtBlock, years: [1924, 1986], width: [12, 42], depth: [12, 18], floors: [3, 5], mats: ["wood"], shop: "may", mid: true, entries: sdtDoors(5, 1, 1) },
  milllofts: { draw: sdtLofts, years: [1980, 2023], width: [12, 42], depth: [13, 18], floors: [4, 6], mats: ["stone", "metal"], shop: "may", mid: true, entries: sdtDoors(4, 1, 0) },
  meetinghouse: { draw: sdtMeeting, years: [1816, 1980], width: [12, 30], depth: [13, 18], floors: [2, 3], mats: ["wood"], mid: true, entries: sdtDoors(5, 0, 3) },
};
