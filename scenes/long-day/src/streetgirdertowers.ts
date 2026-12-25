// Building types: Steelton's offices, hotels and halls. The town builds with what it makes, so each building shows its steel in one of three dresses: enamelled panels in clear colours, weathering steel gone to rust, or the
// frame itself, with its braces, trusses, masts and cables outside. A building's model picks its massing and its crown, and no two models of a type share an outline.
//
// The pieces are put together with the kit of streetblocks.ts. A piece's plan is [t0, t1, back, front] in the front's frame: t along the front, and o out of it (negative: behind the front wall).
// In a turned design t runs the other way, so that a tower at t = 0 stands on the street corner.
// 1. gdtGround draws the ground floor over the whole front, so that every door has a wall round it.
// 2. gdtMass draws storeys with a skin (gdtBands, gdtFins, gdtPlain, gdtLamp) on each side that shows, and gdtBlock puts a flat roof on them. gdtFold draws storeys whose front turns in plan.
// 3. gdtSheet turns any four-cornered wall, upright or sloping, into a sheet that braces and panes are laid on by shares of its width and height.
// 4. gdtSolid draws a solid under any outline (vaults, saw teeth, wedges), gdtPlate a thin roof over an open space, gdtRings what is round, and gdtBeam, gdtTruss and gdtFrame the open steel.
//
// What stays past Batch.fineFrom's distance is the masses, their windows, the great braces and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { SB_G, SB_OVER, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

// (Tags of faces that shine after dark, facade.ts aux.z: in their own colour, and as lamplit glass.)
const GDT_SHINE = -6, GDT_LAMP = -5;
const GDT_AMBER = 0xffb860, GDT_PANE = 0x3d5468, GDT_RUST = 0x8c4c30, GDT_IRON = 0x2b3034, GDT_GOLD = 0xd8a53a;
// Glass in steel bars, which repeats along a wall, and the columns of windows: tall steel lights, sashes and round heads.
// (They are Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
const GDT_GLASS = sbVar(FACADE.VICT_SHOPWIN, 3);
type GdtWin = readonly [tile: number, x0: number, x1: number, w: number];
const GDT_SASH: GdtWin = [sbVar(FACADE.VICT_SASH, 2), 35, 92, 1.5], GDT_ROUND: GdtWin = [sbVar(FACADE.VICT_GRAND, 2), 30, 98, 1.9], GDT_LIGHTS: GdtWin = [FACADE.VICT_MILL, 42, 86, 9];

// ---- the frame ----------------------------------------------------------------------------------------------------
type GdtR = readonly [t0: number, t1: number, back: number, front: number];
type GdtPt = readonly [number, number];
interface GdtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  wall: number; trim: number; accent: number; roof: number; pale: number; two: number; steel: number; stone: number;   // (`two`: a second panel colour. `steel`: the bare frame's paint, which stands out from the wall)
}
const gdtGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const gdtClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
const gdtFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const gdtEach = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

// (The lot stands 1.5 cm in from a neighbour's side, 13 cm from a gap, whose wall has trim, and 4 cm from its back.)
function gdtStart(b: Building, s: Batch, rnd: Rand): GdtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), inn = b.flank.map((f) => (f === "street" ? 0 : f === "gap" ? 0.13 : 0.015));
  const R = { ...L, a0: L.a0 + inn[0], a1: L.a1 - inn[1], n1: L.n1 - 0.04 }, G = sbFace(b, s, R, 0);
  const flip = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5, fl = flip ? [b.flank[1], b.flank[0]] : [...b.flank];
  const wall = b.wall, grey = gdtGrey(wall), far = Math.abs(gdtGrey(b.trim) - grey) > 46;
  return {
    b, s, M, Mi, R, G, F: flip ? { ...G, a: R.a1, da: -1, c0: G.c1, c1: G.c0 } : G, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), flip, fl,
    e: fl.map((f) => (f === "street" ? SB_OVER - 0.03 : f === "gap" ? 0.11 : -0.02)), wall, trim: b.trim, accent: b.accent, roof: lerpColor(b.roof, 0x7f8a8c, 0.2),
    pale: lerpColor(wall, 0xf6f1e2, grey > 165 ? 0.75 : 0.55), two: lerpColor(wall, Math.abs(gdtGrey(b.accent) - grey) > 30 ? b.accent : 0xf4eeda, 0.55), steel: far ? b.trim : grey > 120 ? 0x35454e : 0xe8e2d0, stone: lerpColor(0xb4aea0, wall, 0.25),
  };
}
const gdtRect = (K: GdtKit, A: GdtR): SbRect => {
  const at = (t: number) => (Math.abs(t) < 0.02 ? (K.flip ? K.R.a1 : K.R.a0) : Math.abs(t - K.w) < 0.02 ? (K.flip ? K.R.a0 : K.R.a1) : K.F.a + K.F.da * t), p = at(A[0]), q = at(A[1]);
  return { a0: Math.min(p, q), a1: Math.max(p, q), n0: K.R.n0 - A[3], n1: K.R.n0 - A[2] };
};
// Side q of a plan as a face: 0 its front, 1 its side at t0, 2 its side at t1, 3 its back.
function gdtSide(K: GdtKit, A: GdtR, q: number): SbFace {
  const F = K.F, [t0, t1, o0, o1] = A;
  if (q % 3 === 0) return {
    ...F, a: F.a + F.da * t0, n: F.n - (q ? o0 : o1), on: q ? 1 : -1, L: t1 - t0, which: q, high: q ? 0.3 : F.high - o1, low: q ? 0.3 : F.low - o1,
    c0: !q && (K.fl[0] === "street" || t0 > 1.1), c1: !q && (K.fl[1] === "street" || K.w - t1 > 1.1),
  };
  const room = q === 1 ? t0 : K.w - t1;
  return { ...F, a: F.a + F.da * (q === 1 ? t0 : t1), n: F.n - o1, da: 0, dn: 1, oa: q === 1 ? -F.da : F.da, on: 0, L: o1 - o0, which: K.flip ? 3 - q : q, high: room + K.e[q - 1], low: room + 0.03, c0: true, c1: false };
}
const gdtFull = (K: GdtKit, F: SbFace) => F.which === 0 || K.fr.includes(F.which);
// Whether a plan's end k (0 at t0, 1 at t1) stands against a neighbour.
const gdtParty = (K: GdtKit, A: GdtR, k: number) => K.fl[k] === "party" && (k ? A[1] > K.w - 0.3 : A[0] < 0.3);
// Where a tower at the design's own end begins, or how far past w one at the other end stops: out past the wall of a street or a gap, over all that is on it, and 10 cm in from a neighbour.
const gdtEdge = (K: GdtKit, k = 0) => (K.fl[k] === "street" ? -0.17 : K.fl[k] === "gap" ? -0.1 : 0.1);
const gdtGrow = (A: GdtR, e: number, o = e): GdtR => [A[0] - e, A[1] + e, A[2] - o, A[3] + o];
const gdtScale = (A: GdtR, f: number): GdtR => { const t = (A[0] + A[1]) / 2, o = (A[2] + A[3]) / 2, x = (A[1] - A[0]) / 2 * f, z = (A[3] - A[2]) / 2 * f; return [t - x, t + x, o - z, o + z]; };
// (`x`: how much further in it stops there, so that two roofs that end at one side of the lot do not share a plane.)
const gdtOff = (K: GdtKit, k: number, x: number) => (x && K.fl[k] === "gap" ? x + 0.02 : x);
const gdtFit = (K: GdtKit, A: GdtR, x = 0): GdtR => [Math.max(A[0], -K.e[0] + gdtOff(K, 0, x)), Math.min(A[1], K.w + K.e[1] - gdtOff(K, 1, x)), Math.max(A[2], -K.d - 0.02), Math.min(A[3], K.F.high - 0.02)];

// ---- pieces -------------------------------------------------------------------------------------------------------
const gdtLid = (F: SbFace, A: GdtR, y: number, c: number, up = 1) => sbFlat(F, A[0], A[1], A[2], A[3], y, c, up);
// Four sloping sides from plan A at y0 to plan B at y1, which may be a line or a point. `sides`: "f" front, "b" back, "l" at t0, "r" at t1. 8 triangles.
function gdtFrus(F: SbFace, A: GdtR, y0: number, B: GdtR, y1: number, c: number, sides = "fblr") {
  const P = (R: GdtR, y: number): SbP3[] => [[R[0], R[3], y], [R[1], R[3], y], [R[1], R[2], y], [R[0], R[2], y]], a = P(A, y0), z = P(B, y1), h = y1 - y0;
  const H: SbP3[] = [[0, h, A[3] - B[3]], [h, 0, A[1] - B[1]], [0, -h, B[2] - A[2]], [-h, 0, B[0] - A[0]]], m = [A[1] - A[0], A[3] - A[2]], n = [B[1] - B[0], B[3] - B[2]];
  "frbl".split("").forEach((k, i) => {
    if (!sides.includes(k)) return;
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.9, 0.84, 0.95][i]);
    if (m[i % 2] > 0.01) sbTri(F, a[i], a[j], z[j], H[i], col);
    if (n[i % 2] > 0.01) sbTri(F, a[i], z[j], z[i], H[i], col);
  });
}
// A box, `parts` as gdtFrus's sides with "t" its top and "u" its underside.
function gdtBox(F: SbFace, A: GdtR, y0: number, y1: number, c: number, parts = "fblrt") {
  gdtFrus(F, A, y0, A, y1, c, parts);
  if (parts.includes("t")) gdtLid(F, A, y1, shade(c, 1.08));
  if (parts.includes("u")) gdtLid(F, A, y0, shade(c, 0.55), -1);
}
// sbTri and sbSlope, with a tag, so that they shine after dark.
function gdtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1]));
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const gdtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { gdtTri(F, p, q, r, h, c, tag); gdtTri(F, p, r, v, h, c, tag); };
const gdtWarm = (F: SbFace, A: GdtR, y: number) => gdtQuad(F, [A[0], A[2], y], [A[1], A[2], y], [A[1], A[3], y], [A[0], A[3], y], [0, 0, -1], GDT_AMBER, GDT_SHINE);   // lamplight on a ceiling
// A band round the front and the sides that show of a plan, from y - h up to y. `from`: where its brackets start on the front, past a tower.
function gdtCornice(K: GdtKit, A: GdtR, y: number, h: number, out: number, c: number, brackets = 0, from = 0, sides = "lr") {
  for (const q of [0, 1, 2]) {
    if (q && (gdtParty(K, A, q - 1) || !sides.includes("lr"[q - 1]))) continue;
    const F = gdtSide(K, A, q), o = Math.min(out, F.high), a = q > 1 ? 0 : from; if (o < 0.05) continue;
    sbBar(F, a, F.L, y - h * 0.45, y, o, c, 0, "ftue"); gdtFine(K.s, () => sbBar(F, a, F.L, y - h, y - h * 0.45 + 0.01, o * 0.45, shade(c, 0.93), 0, "fue"));
    if (brackets && gdtFull(K, F)) gdtFine(K.s, () => { const l = F.L - a - 0.6, n = sbRound(l / brackets, 2, 9); gdtEach(n, (i) => { const t = a + 0.3 + l * i / (n - 1); sbBar(F, t - 0.1, t + 0.1, y - h * 1.25, y - h * 0.45 - 0.004, o * 0.8, c, Math.min(0.21, o * 0.4), "fe"); }); });
  }
}
// A flag on a pole.
const gdtFlag = (K: GdtKit, t: number, o: number, y: number, h: number, c: number) => gdtFine(K.s, () => {
  const F = K.F, [x, z] = sbPt(F, t, o), v = y + h - 0.1; K.s.tubeSeg(x, y + h / 2, z, 0.06, h, 0xe0dccc, 3);
  for (const k of [1, -1]) sbSlope(F, [t + 0.07, o, v], [t + 1.6, o + 0.12, v - 0.1], [t + 1.6, o + 0.12, v - 1], [t + 0.07, o, v - 0.92], [0, k, 0], c);
});
// A disc on a wall, and a clock, whose face shines after dark.
function gdtDisc(F: SbFace, t: number, o: number, y: number, r: number, c: number, tag = -1, n = 8) {
  const P = (i: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o, y + Math.sin(a) * r]; };
  for (let i = 1; i + 1 < n; i++) gdtTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c, tag);
}
function gdtClock(F: SbFace, t: number, y: number, r: number, rim: number, o = 0) {
  gdtFine(F.s, () => gdtDisc(F, t, o + 0.035, y, r * 1.2, rim)); gdtDisc(F, t, o + 0.055, y, r, 0xf6ecd0, GDT_SHINE);
  gdtFine(F.s, () => { for (const [a, l, z] of [[0.9, 0.5, 0.072], [-1.2, 0.76, 0.088]]) { const x = Math.sin(a), v = Math.cos(a), g = r * 0.07; sbSlope(F, [t - v * g, o + z, y + x * g], [t + v * g, o + z, y - x * g], [t + x * l * r + v * g, o + z, y + v * l * r - x * g], [t + x * l * r - v * g, o + z, y + v * l * r + x * g], [0, 1, 0], 0x2a2622); } });
}
// Rings round (t, o), as a drum or a dome: its outline of [radius, height], `n`-sided. A stretch that `lit` names is glass.
function gdtRings(F: SbFace, t: number, o: number, P: GdtPt[], c: (j: number) => number, n = 8, lit: (j: number) => boolean = () => false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r, y]; };
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) {
    const [r, y] = P[j], [q, v] = P[j + 1], a = Math.PI * 2 * (i + 1) / n, dy = v - y, h: SbP3 = [Math.cos(a) * dy, Math.sin(a) * dy, r - q], k = shade(c(j), 1 - 0.1 * Math.cos(a) + 0.03 * (i % 2)), tag = lit(j) ? GDT_LAMP : -1;
    if (r < 0.02) gdtTri(F, [t, o, y], at(i, q, v), at(i + 1, q, v), h, k, tag); else if (q < 0.02) gdtTri(F, at(i, r, y), at(i + 1, r, y), [t, o, v], h, k, tag); else gdtQuad(F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, v), at(i, q, v), h, k, tag);
  }
}
// A flat top with a parapet, `ph` tall, on every side.
function gdtFlat(K: GdtKit, A: GdtR, y: number, ph: number, c: number, cap = K.steel) {
  gdtLid(K.F, A, y + 0.02, lerpColor(K.roof, 0x9a9184, 0.4));
  for (const q of [0, 1, 2, 3]) {
    const E = gdtSide(K, A, q), side = q % 3 > 0, e = side ? 0.012 : 0; sbQ(E, e, E.L - e, side ? -e : 0, side ? y - 0.06 : y, y + ph, q ? shade(c, 0.94) : c);
    gdtFine(K.s, () => { sbWall(E, 0.24, -0.24, E.L - 0.24, -0.24, 0, -1, y, y + ph, shade(c, 0.72)); sbFlat(E, e, E.L - e, -0.24, side ? -e : 0, y + ph - (side ? 0.012 : 0), shade(cap, 1.04)); if (!q) sbQ(E, 0.02, E.L - 0.02, 0.03, y + ph - 0.24, y + ph - 0.02, cap); });
  }
}

// A lift house or a plant room on a roof.
const gdtPent = (K: GdtKit, A: GdtR, y: number, h: number, c: number) => { if (A[1] - A[0] > 0.8 && A[3] - A[2] > 0.8) { gdtBox(K.F, A, y, y + h, c); gdtFine(K.s, () => { const B = gdtGrow(A, 0.07); gdtFrus(K.F, B, y + h - 0.24, B, y + h + 0.03, shade(c, 1.15)); gdtLid(K.F, B, y + h + 0.03, shade(c, 1.08)); }); } };

// ---- open steel ---------------------------------------------------------------------------------------------------
// A square beam from p to q, w thick: 8 triangles, and 2 more where its far end is `shut`.
function gdtBeam(F: SbFace, p: SbP3, q: SbP3, w: number, c: number, shut = false) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), u = d.map((v) => v / l), h = Math.hypot(u[0], u[1]), a = h < 0.05 ? [0, 1, 0] : [u[1] / h, -u[0] / h, 0], z = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const at = (e: SbP3, i: number, j: number): SbP3 => [e[0] + (a[0] * i + z[0] * j) * w / 2, e[1] + (a[1] * i + z[1] * j) * w / 2, e[2] + (a[2] * i + z[2] * j) * w / 2];
  for (const [i, j, g, f] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]] as const) { const flat = i === g, m: SbP3 = flat ? [a[0] * i, a[1] * i, a[2] * i] : [z[0] * j, z[1] * j, z[2] * j]; sbSlope(F, at(p, i, j), at(q, i, j), at(q, g, f), at(p, g, f), m, shade(c, flat ? 1 : 0.86)); }
  if (shut) gdtFine(F.s, () => sbSlope(F, at(q, -1, -1), at(q, 1, -1), at(q, 1, 1), at(q, -1, 1), [u[0], u[1], u[2]], shade(c, 0.94)));
}
// A bar in a plane along the front, from p to q (t, y), its face at o and `dep` deep, closed at its ends where `shut`. From afar only its face is left.
function gdtBar(F: SbFace, p: GdtPt, q: GdtPt, o: number, w: number, c: number, dep = w, shut = false) {
  const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, at = (e: GdtPt, k: number, z: number): SbP3 => [e[0] + nx * k * w / 2, z, e[1] + ny * k * w / 2];
  sbSlope(F, at(p, -1, o), at(q, -1, o), at(q, 1, o), at(p, 1, o), [0, 1, 0], c);
  gdtFine(F.s, () => { sbSlope(F, at(p, -1, o - dep), at(q, -1, o - dep), at(q, 1, o - dep), at(p, 1, o - dep), [0, -1, 0], shade(c, 0.8)); for (const k of [-1, 1]) sbSlope(F, at(p, k, o - dep), at(q, k, o - dep), at(q, k, o), at(p, k, o), [nx * k, 0, ny * k], shade(c, 0.9)); if (shut) for (const [e, k] of [[p, -1], [q, 1]] as const) sbSlope(F, at(e, -1, o - dep), at(e, 1, o - dep), at(e, 1, o), at(e, -1, o), [dx * k, 0, dy * k], shade(c, 0.9)); });
}
// Bars along a line of places that bends, each a little longer than its stretch, so that no gap opens at the bends.
function gdtRun(F: SbFace, P: readonly GdtPt[], o: number, w: number, c: number, dep = w) {
  for (let i = 0; i + 1 < P.length; i++) { const [p, q] = [P[i], P[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / l * w * 0.14, y = (q[1] - p[1]) / l * w * 0.14; gdtBar(F, i ? [p[0] - x, p[1] - y] : p, i + 2 < P.length ? [q[0] + x, q[1] + y] : q, o, w, c, dep, i === 0 || i + 2 === P.length); }
}
// A flat truss in a plane along the front: two chords and a zigzag of `n` braces between them.
function gdtTruss(F: SbFace, t0: number, t1: number, o: number, y: number, h: number, n: number, c: number, w = 0.24) {
  gdtBar(F, [t0, y + w / 2], [t1, y + w / 2], o, w, c, w, true); gdtBar(F, [t0, y + h - w / 2], [t1, y + h - w / 2], o, w, c, w, true); const p = (t1 - t0) / n, a = y + w * 0.7, z = y + h - w * 0.7;
  gdtEach(n, (i) => { const up = i % 2 === 0, k = 0.035 + 0.035 * (i % 2), g = w * 0.3; gdtBar(F, [t0 + p * i + g, up ? a : z], [t0 + p * (i + 1) - g, up ? z : a], o - k, w * 0.8, shade(c, 0.95), w - 2 * k + 0.02); });
}
// An open frame of posts over a plan, with a ring of beams at the height of each of `rings` (metres over y).
function gdtFrame(K: GdtKit, A: GdtR, y: number, h: number, w: number, c: number, rings: number[], bays = 1) {
  const F = K.F, p = (A[1] - A[0] - w) / bays;
  for (let i = 0; i <= bays; i++) for (const o of [A[2], A[3] - w]) { const P: GdtR = [A[0] + p * i, A[0] + p * i + w, o, o + w]; gdtFrus(F, P, y, P, y + h, c, "fl"); gdtFine(K.s, () => gdtFrus(F, P, y, P, y + h, c, "br")); }
  for (const r of rings) { const B = gdtGrow(A, 0.04), I = gdtGrow(A, -w - 0.03), a = y + r - w, z = y + r; gdtFrus(F, B, a, B, z, c, "fblr"); gdtFine(K.s, () => { gdtLid(F, [B[0], B[1], I[3], B[3]], z, shade(c, 1.1)); gdtLid(F, [B[0], B[1], B[2], I[2]], z, shade(c, 1.1)); for (const [t0, t1] of [[B[0], I[0]], [I[1], B[1]]]) gdtLid(F, [t0, t1, I[2], I[3]], z, shade(c, 1.1)); for (const [o, k] of [[I[3], -1], [I[2], 1]]) sbWall(F, I[0], o, I[1], o, 0, k, a, z, shade(c, 0.8));
    for (const [t, k] of [[I[0], 1], [I[1], -1]]) sbWall(F, t, I[2], t, I[3], k, 0, a, z, shade(c, 0.8)); for (const P of [[B[0], B[1], I[3], B[3]], [B[0], B[1], B[2], I[2]], [B[0], I[0], I[2], I[3]], [I[1], B[1], I[2], I[3]]] as GdtR[]) gdtLid(F, P, a, shade(c, 0.6), -1); }); }
}
// A steel mast, with a lamp at its tip.
function gdtMast(K: GdtKit, t: number, o: number, y: number, h: number, r = 0.2, c = K.steel) {
  const F = K.F; gdtFrus(F, [t - r, t + r, o - r, o + r], y, [t - r * 0.3, t + r * 0.3, o - r * 0.3, o + r * 0.3], y + h, c); gdtFine(K.s, () => { const x = r * 0.3 + 0.1; F.s.aux.set(0, 0, -1); for (const k of [1, -1]) gdtQuad(F, [t - x, o + k * x, y + h], [t + x, o + k * x, y + h], [t + x, o + k * x, y + h + 0.3], [t - x, o + k * x, y + h + 0.3], [0, k, 0], 0xe8432f, GDT_SHINE); for (const u of [0.45, 0.7]) gdtBar(F, [t - r * 2.4 * (1 - u * 0.5), y + h * u], [t + r * 2.4 * (1 - u * 0.5), y + h * u], o + r * 0.5, 0.09, c); });
}
// A frame for a roof sign, with nothing on it: posts, rails and struts behind.
function gdtSign(K: GdtKit, t0: number, t1: number, o: number, y: number, h: number, c: number) {
  const F = K.F, n = sbRound((t1 - t0) / 2.4, 2, 7); for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; gdtBar(F, [t, y], [t, y + h], o, 0.16, c); gdtFine(K.s, () => gdtBeam(F, [t, o - 0.1, y + h * 0.75], [t, o - h * 0.5, y], 0.1, shade(c, 0.85))); }
  for (const v of [0.34, 0.66, 1]) gdtBar(F, [t0 - 0.2, y + h * v], [t1 + 0.2, y + h * v], o + 0.05, 0.16, c, 0.12);
}

// The stretch x0..x1 of an outline `P`, `down` m lower and nowhere under `min`: what stands under a thin roof along it.
const gdtUnder = (P: readonly GdtPt[], x0: number, x1: number, down: number, min: number): GdtPt[] => { const at = (t: number): GdtPt => { const i = Math.max(1, P.findIndex((p) => p[0] >= t)), [p, q] = [P[i - 1], P[i]]; return [t, Math.max(min, p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]) - down)]; }; return [at(x0), ...P.filter((p) => p[0] > x0 + 0.05 && p[0] < x1 - 0.05).map((p) => at(p[0])), at(x1)]; };

// ---- sheets -------------------------------------------------------------------------------------------------------
// A wall with its foot from a to b and its head from d to c, as places by shares u of its width and v of its height, `e` m out from it, which faces h.
interface GdtSheet { F: SbFace; at: (u: number, v: number, e: number) => SbP3; h: SbP3; L: number; H: number }
function gdtSheet(F: SbFace, a: SbP3, b: SbP3, c: SbP3, d: SbP3, h: SbP3): GdtSheet {
  const U = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], V = [(c[0] + d[0] - a[0] - b[0]) / 2, (c[1] + d[1] - a[1] - b[1]) / 2, (c[2] + d[2] - a[2] - b[2]) / 2], N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
  const k = (N[0] * h[0] + N[1] * h[1] + N[2] * h[2] < 0 ? -1 : 1) / (Math.hypot(...N) || 1), at = (u: number, v: number, e: number) => [0, 1, 2].map((i) => (a[i] + (b[i] - a[i]) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v + N[i] * k * e) as unknown as SbP3;
  return { F, at, h, L: Math.hypot(...U), H: Math.hypot(...V) };
}
const gdtUpright = (F: SbFace, t0: number, t1: number, y0: number, y1: number) => gdtSheet(F, [t0, 0, y0], [t1, 0, y0], [t1, 0, y1], [t0, 0, y1], [0, 1, 0]);
const gdtPatch = (S: GdtSheet, u0: number, u1: number, v0: number, v1: number, e: number, c: number, tag = -1) => gdtQuad(S.F, S.at(u0, v0, e), S.at(u1, v0, e), S.at(u1, v1, e), S.at(u0, v1, e), S.h, c, tag);
// A brace from (u0, v0) to (u1, v1), w wide with its face `e` out. It stops inside the sheet's edges.
function gdtBrace(S: GdtSheet, u0: number, v0: number, u1: number, v1: number, w: number, e: number, c: number) {
  const iu = (w / 2 + 0.06) / S.L, iv = (w / 2 + 0.02) / S.H, p = [iu + u0 * (1 - 2 * iu), iv + v0 * (1 - 2 * iv)], q = [iu + u1 * (1 - 2 * iu), iv + v1 * (1 - 2 * iv)], dx = (q[0] - p[0]) * S.L, dy = (q[1] - p[1]) * S.H, l = Math.hypot(dx, dy); if (l < 0.3) return; const nu = -dy / l * w / 2 / S.L, nv = dx / l * w / 2 / S.H;
  const at = (z: number[], k: number, o: number) => S.at(z[0] + nu * k, z[1] + nv * k, o); gdtQuad(S.F, at(p, -1, e), at(q, -1, e), at(q, 1, e), at(p, 1, e), S.h, c);
  gdtFine(S.F.s, () => { for (const k of [-1, 1]) gdtQuad(S.F, at(p, k, 0), at(q, k, 0), at(q, k, e), at(p, k, e), [nu * S.L * k, 0, nv * S.H * k], shade(c, 0.78)); });
}
// Big crosses up a sheet, `n` of them, with a bar between each two.
function gdtCrosses(S: GdtSheet, n: number, w: number, e: number, c: number, v0 = 0, v1 = 1, across = 1) {
  const h = (v1 - v0) / n; gdtEach(n, (i) => gdtEach(across, (j) => { const a = v0 + h * i, u = j / across, z = (j + 1) / across; gdtBrace(S, u, a, z, a + h, w, e, c); gdtBrace(S, u, a + h, z, a, w, e + 0.04, c); })); for (let i = 0; i <= n; i++) gdtBrace(S, 0, v0 + h * i, 1, v0 + h * i, w * 0.9, e + 0.08, c);
}

// ---- solids and thin roofs ----------------------------------------------------------------------------------------
interface GdtSolid { along?: boolean; foot?: number; c?: number; end?: number; lit?: boolean; tag?: number }
// A solid from `base` up to an outline P of [place, height], whose places grow. It runs back from the front, from o = e0 to e1, with P in t; or `along` the front, from t = e0 to e1, with P in o. `end`: the colour of its ends.
function gdtSolid(K: GdtKit, P: GdtPt[], y: number, e0: number, e1: number, q: GdtSolid = {}) {
  const F = K.F, base = y - (q.foot ?? 0.06), al = !!q.along, c = q.c ?? K.roof, end = q.end ?? K.wall, at = (x: number, y: number, e: number): SbP3 => (al ? [e, x, y] : [x, e, y]), n = P.length;
  for (let i = 0; i + 1 < n; i++) {
    const [p, r] = [P[i], P[i + 1]], dx = r[0] - p[0], dy = r[1] - p[1], h: SbP3 = al ? [0, -dy, dx] : [-dy, 0, dx], l = Math.hypot(dx, dy); if (l < 0.01) continue;
    gdtQuad(F, at(p[0], p[1], e0), at(p[0], p[1], e1), at(r[0], r[1], e1), at(r[0], r[1], e0), h, shade(c, 0.88 + 0.16 * dx / l + (al ? -0.07 : 0.04) * dy / l), q.tag);
    if (dx > 0.01) for (const [e, k] of [[e0, -1], [e1, 1]]) { const f: SbP3 = al ? [k, 0, 0] : [0, k, 0], a = at(p[0], base, e), b = at(r[0], base, e), u = at(r[0], r[1], e), v = at(p[0], p[1], e), col = shade(end, k < 0 ? 0.84 : 1); if (r[1] - base > 0.01) gdtTri(F, a, b, u, f, col); if (p[1] - base > 0.01) gdtTri(F, a, u, v, f, col); }
  }
  for (const [p, k] of [[P[0], -1], [P[n - 1], 1]] as const) if (p[1] - base > 0.02) gdtQuad(F, at(p[0], base, e0), at(p[0], base, e1), at(p[0], p[1], e1), at(p[0], p[1], e0), al ? [0, k, 0] : [k, 0, 0], shade(end, 0.92));
}
// A thin roof `th` thick over an outline, as gdtSolid's.
function gdtPlate(K: GdtKit, P: GdtPt[], e0: number, e1: number, th: number, c: number, along = false, glow = false) {
  const F = K.F, at = (x: number, y: number, e: number): SbP3 => (along ? [e, x, y] : [x, e, y]), n = P.length;
  for (let i = 0; i + 1 < n; i++) {
    const [p, r] = [P[i], P[i + 1]], dx = r[0] - p[0], dy = r[1] - p[1], h: SbP3 = along ? [0, -dy, dx] : [-dy, 0, dx], g: SbP3 = [-h[0], -h[1], -h[2]], top = shade(c, 1.02 + 0.12 * Math.sign(dy) * (dy ? 1 : 0));
    gdtQuad(F, at(p[0], p[1], e0), at(p[0], p[1], e1), at(r[0], r[1], e1), at(r[0], r[1], e0), h, top); gdtQuad(F, at(p[0], p[1] - th, e0), at(p[0], p[1] - th, e1), at(r[0], r[1] - th, e1), at(r[0], r[1] - th, e0), g, glow ? GDT_AMBER : shade(c, 0.62), glow ? GDT_SHINE : -1);
    for (const [e, k] of [[e1, 1], [e0, -1]]) { const f = () => gdtQuad(F, at(p[0], p[1] - th, e), at(r[0], r[1] - th, e), at(r[0], r[1], e), at(p[0], p[1], e), along ? [k, 0, 0] : [0, k, 0], shade(c, k > 0 ? 1.12 : 0.85)); if (k > 0 && !along) f(); else gdtFine(F.s, f); }
  }
  for (const [p, k] of [[P[0], -1], [P[n - 1], 1]] as const) { const f = () => gdtQuad(F, at(p[0], p[1] - th, e0), at(p[0], p[1] - th, e1), at(p[0], p[1], e1), at(p[0], p[1], e0), along ? [0, k, 0] : [k, 0, 0], shade(c, 1.08)); if (along && k > 0) f(); else gdtFine(F.s, f); }
}
// Outlines: a curve over x0..x1 whose foot is at y, and saw or folded teeth.
const gdtArc = (x0: number, x1: number, y: number, rise: number, n = 7): GdtPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [(x0 + x1) / 2 - Math.cos(a) * (x1 - x0) / 2, y + Math.sin(a) * rise]; });
const gdtTeeth = (x0: number, x1: number, y: number, rise: number, n: number, at = 0.5): GdtPt[] => { const p = (x1 - x0) / n, P: GdtPt[] = [[x0, y]]; gdtEach(n, (i) => { P.push([x0 + p * (i + at), y + rise], [x0 + p * (i + 1), y]); }); return P; };
// A half disc of rays that stands on a wall: a sunburst, `dep` deep. Every other ray shines after dark.
function gdtSun(K: GdtKit, t: number, o: number, y: number, r: number, dep: number, c1: number, c2: number, rays = 7) {
  const F = K.F, V = (i: number, k = 1, z = o): SbP3 => { const a = Math.PI * i / rays; return [t - Math.cos(a) * r * k, z, y + Math.sin(a) * r * k]; };
  gdtEach(rays, (i) => { const lit = i % 2 === 1, k = lit ? 1 : 0.86, z = lit ? o : o - 0.12, a = V(i, k, z), b = V(i + 1, k, z); gdtTri(F, [t, z, y], a, b, [0, 1, 0], lit ? c2 : c1, lit ? GDT_SHINE : -1); const m = (i + 0.5) / rays * Math.PI, h: SbP3 = [-Math.cos(m), 0, Math.sin(m)]; gdtQuad(F, a, b, V(i + 1, k, o - dep), V(i, k, o - dep), h, shade(c1, 0.9)); gdtTri(F, [t, o - dep, y], V(i, k, o - dep), V(i + 1, k, o - dep), [0, -1, 0], shade(c1, 0.8));
    if (lit) gdtFine(K.s, () => { for (const [j, x] of [[i, -1], [i + 1, 1]]) { const g = Math.PI * j / rays; gdtQuad(F, [t, o, y], V(j), V(j, 1, o - dep), [t, o - dep, y], [x * Math.sin(g), 0, x * Math.cos(g)], shade(c1, 0.8)); } }); });   // (the sides of a ray that stands out past the next)
  gdtFine(K.s, () => { gdtDisc(F, t, o + 0.05, y + r * 0.02, r * 0.24, c2, GDT_SHINE); gdtEach(rays - 1, (i) => { const p = V(i + 1, 0.2, o), q = V(i + 1, 1, o); gdtBar(F, [p[0], p[2]], [q[0], q[2]], o + 0.09, 0.12, K.steel, 0.2); }); });
}

// ---- storeys ------------------------------------------------------------------------------------------------------
type GdtSkin = (F: SbFace, y0: number, n: number, fh: number, c: number, seed: number) => void;   // what covers one side of a mass, `n` storeys from y0
interface GdtMass { l?: number; r?: number; seed?: number; ph?: number; cap?: number }   // (`l`, `r`: the height over which a side inside the lot shows over what stands against it. `ph`: how tall the parapet is, and `cap` its coping's colour)
// `n` storeys, `fh` tall, over a plan: a solid box with a skin on its front and on each side that shows. It returns its top.
function gdtMass(K: GdtKit, A: GdtR, y0: number, n: number, fh: number, c: number, skin: GdtSkin, q: GdtMass = {}): number {
  if (n < 1) return y0;
  const y = y0 + n * fh, show = [q.l, q.r].map((v, k) => ((k ? A[1] > K.w - 0.02 : A[0] < 0.02) ? (K.fl[k] === "party" ? undefined : y0) : v)), skins = [0, 1, 2].filter((k) => !k || show[k - 1] !== undefined), turn = (k: number) => show[k] !== undefined && K.fl[k] === "street";
  sbBody(K.b, K.s, gdtRect(K, A), y0, y, c, skins.map((k) => (k && K.flip ? 3 - k : k)), 0.06, FACADE.VICT_SASH, n); if (A[3] > 0.02) gdtFine(K.s, () => gdtLid(K.F, [A[0], A[1], Math.min(-0.01, A[3] - 0.1), A[3]], y0 + 0.012, shade(c, 0.5), -1));
  for (const k of skins) {
    const S = gdtSide(K, A, k), F = k ? { ...S, c0: gdtFull(K, S), c1: false } : { ...S, c0: turn(0), c1: turn(1) }, hid = k ? gdtClamp(Math.ceil((show[k - 1]! - y0 - 0.6) / fh), 0, n) : 0;
    // (The skins' edges: a side's at the back, and the front's where it ends against a neighbour that may be lower.)
    gdtFine(K.s, () => { if (!k) for (const [t, j] of [[0, 0], [F.L, 1]]) if (show[j] === undefined && gdtParty(K, A, j)) sbWall(F, t, -0.06, t, 0, j ? 1 : -1, 0, y0, y, shade(c, 0.88)); });
    if (hid) sbQ(F, 0, F.L, 0, y0, y0 + hid * fh, c); if (hid < n) skin(F, y0 + hid * fh, n - hid, fh, c, (q.seed ?? 0) + k * 7);
  }
  return y;
}
// The same under a flat roof.
const gdtBlock = (K: GdtKit, A: GdtR, y0: number, n: number, fh: number, c: number, skin: GdtSkin, q: GdtMass = {}): number => { const y = gdtMass(K, A, y0, n, fh, c, skin, q); if (n > 0) gdtFlat(K, A, y, q.ph ?? 0.5, c, q.cap ?? K.steel); return y; };
// Where piers that stand `o` out begin and end on a face: they turn a street corner, and keep 6 cm inside any other end.
const gdtEnds = (F: SbFace, o: number): [number, number] => [F.c0 ? -o : 0.06, F.c1 ? F.L + o : F.L - 0.06];
// An upright post on a face from a to z, `o` out, with its two sides.
function gdtPost(F: SbFace, a: number, z: number, o: number, y0: number, y1: number, c: number, ends = 3) { sbQ(F, a, z, o, y0, y1, c); gdtFine(F.s, () => { if (ends & 1 && a > -0.01) sbWall(F, a, 0, a, o, -1, 0, y0, y1, shade(c, 0.82)); if (ends & 2 && z < F.L + 0.01) sbWall(F, z, 0, z, o, 1, 0, y0, y1, shade(c, 0.82)); }); }
// A ribbon of glass, a pane every `pane` m.
const gdtRibbon = (K: GdtKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, cell: number, panes: number, v = 0) => { if (t1 - t0 > 0.3 && y1 - y0 > 0.2) sbQ(F, t0, t1, o, y0, y1, 0xffffff, GDT_GLASS, K.cell + cell, panes, v + 1 - 62 / 128, 36 / 128); };
// Bands of glass, one to a storey, behind piers (`pier` m apart, `pw` wide, `po` out) and before or behind the floors' edges (`slab`, `so` out). `tone`: the panels under the glass, in a second colour: every other storey's, or
// (`check`) every other bay's by turns. `m`: the wall at either end. `keep`: the floors' edges stay from afar.
interface GdtBands { m?: number; sill?: number; head?: number; pane?: number; pier?: number; pw?: number; po?: number; pc?: number; slab?: number; so?: number; sh?: number; keep?: boolean; tone?: number; check?: boolean; most?: number }
const gdtBands = (K: GdtKit, q: GdtBands = {}): GdtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = gdtFull(K, F), top = y0 + n * fh, m = full ? Math.min(q.m ?? 0.3, L * 0.3) : L * 0.3, bays = sbRound((L - 2 * m) / (q.pier ?? 3.6), 1, q.most ?? 9), p = (L - 2 * m) / bays, sill = q.sill ?? 0.95, head = q.head ?? 0.45, panes = bays * sbRound(p / (q.pane ?? 2.2), 1);
  sbQ(F, 0, L, 0, y0, top, c); gdtEach(n, (f) => gdtRibbon(K, F, m, L - m, 0.026, y0 + f * fh + sill, y0 + (f + 1) * fh - head, f * 5 + seed, panes, f)); if (!full) return;
  if (q.tone !== undefined) gdtEach(n, (f) => { const a = y0 + f * fh + 0.06, z = y0 + f * fh + sill - 0.03; if (!q.check) { if (f % 2) sbQ(F, m, L - m, 0.016, a, z, q.tone!); } else gdtEach(bays, (i) => { if ((i + f) % 2) { if (bays * n < 40) sbQ(F, m + p * i, m + p * (i + 1), 0.016, a, z, q.tone!); else gdtFine(F.s, () => sbQ(F, m + p * i, m + p * (i + 1), 0.016, a, z, q.tone!)); } }); });
  if (q.pier) { const po = Math.min(q.po ?? 0.14, F.high - 0.04), pw = q.pw ?? 0.4, [e0, e1] = gdtEnds(F, po); for (let i = 0; i <= bays; i++) gdtPost(F, i ? m + p * i - pw / 2 : e0, i < bays ? m + p * i + pw / 2 : e1, po, y0, top, q.pc ?? c); if (po > 0.1) gdtFine(F.s, () => { for (let i = 0; i <= bays; i++) sbFlat(F, i ? m + p * i - pw / 2 : e0, i < bays ? m + p * i + pw / 2 : e1, 0, po, top, q.pc ?? c); }); }
  if (q.slab !== undefined) { const so = Math.min(q.so ?? 0.09, F.high - 0.05), h = q.sh ?? 0.3, [e0, e1] = gdtEnds(F, so), line = (f: number) => sbQ(F, e0, e1, so, y0 + f * fh - h / 2, y0 + f * fh + h / 2, q.slab!), rest = (f: number) => { if (so > 0.12) { sbFlat(F, e0, e1, 0.03, so, y0 + f * fh + h / 2, shade(q.slab!, 1.08)); sbFlat(F, e0, e1, 0.03, so, y0 + f * fh - h / 2, shade(q.slab!, 0.6), -1); } }; for (let f = 1; f < n; f++) { if (q.keep) line(f); else gdtFine(F.s, () => line(f)); gdtFine(F.s, () => rest(f)); } }
};
// Tall strips of steel lights between fins that run the whole height. `pitch`: the fins' distance. `glow`: a lit strip in the middle bay.
interface GdtFins { pitch?: number; pw?: number; po?: number; pc?: number; most?: number; win?: GdtWin; glow?: boolean; n?: number }
const gdtFins = (K: GdtKit, q: GdtFins = {}): GdtSkin => (F, y0, n, fh, c, seed) => {
  const L = F.L, full = gdtFull(K, F), top = y0 + n * fh, pw = q.pw ?? 0.55, win = q.win ?? GDT_LIGHTS, k = full ? q.n && !F.which ? q.n : sbRound(L / (q.pitch ?? 2.5), 1, q.most ?? 9) : sbRound(L / 5, 1, 3), p = L / k, x = full ? Math.min(win[3], p - pw * 1.2) : Math.min(win[3], 1.3), mid = q.glow && full && !F.which ? (k - 1) / 2 : -9; sbQ(F, 0, L, 0, y0, top, c);
  gdtEach(k, (i) => { const t = p * (i + 0.5); if (Math.abs(i - mid) < 0.6) { sbQ(F, t - x / 2, t + x / 2, 0.06, y0 + 0.3, top - 0.3, GDT_PANE, GDT_LAMP); gdtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, t - x / 2, t + x / 2, 0.08, y0 + f * fh - 0.14, y0 + f * fh + 0.14, shade(c, 0.9)); }); } else sbQ(F, t - x / 2, t + x / 2, 0.026, y0, top, c, win[0], K.cell + i + seed + win[1] / 128, (win[2] - win[1]) / 128, 0, n); });
  if (!full) return; if (win === GDT_LIGHTS) gdtFine(F.s, () => { for (let f = 0; f < n; f++) sbQ(F, 0.03, L - 0.03, 0.045, y0 + (f + 0.69) * fh, Math.min(top, y0 + (f + 1.03) * fh), c); });   // (a flat panel over each window's brick head)
  const po = Math.min(q.po ?? 0.34, F.high - 0.04), pc = q.pc ?? K.pale, [e0, e1] = gdtEnds(F, po); for (let i = 0; i <= k; i++) gdtPost(F, i ? p * i - pw / 2 : e0, i < k ? p * i + pw / 2 : e1, po, y0, top, pc); if (po > 0.1) gdtFine(F.s, () => { for (let i = 0; i <= k; i++) sbFlat(F, i ? p * i - pw / 2 : e0, i < k ? p * i + pw / 2 : e1, 0, po, top, pc); });
};
const gdtPlain = (F: SbFace, y0: number, n: number, fh: number, c: number) => sbQ(F, 0, F.L, 0, y0, y0 + n * fh, c);
// A skin for a mass with something before its front: windows only on the stretches `at` of the front, and on the side at t = 0 or t = w from `side` metres back, with plain wall between, so that no window is cut by what stands there.
const gdtPast = (K: GdtKit, skin: GdtSkin, at: readonly GdtPt[], side: readonly [number, number] = [0, 0]): GdtSkin => (F, y0, n, fh, c, seed) => {
  const back = F.which ? side[K.flip ? 2 - F.which : F.which - 1] : 0, P = F.which ? [[back, F.L]] : at.filter(([a, z]) => z - a > 0.9), plain = (a: number, z: number) => { if (z - a > 0.01) sbQ(F, a, z, 0, y0, y0 + n * fh, c); }; if (F.which && !back) { skin(F, y0, n, fh, c, seed); return; } let t = 0;
  P.forEach(([a, z], i) => { plain(t, a); skin({ ...F, a: F.a + F.da * a, n: F.n + F.dn * a, L: z - a, c0: F.c0 && a < 0.02, c1: F.c1 && z > F.L - 0.02 }, y0, n, fh, c, seed + i * 3); t = z; }); plain(t, F.L);
};
// Half the width at which a drum of radius r cuts a wall `x` m from its middle.
const gdtChord = (r: number, x: number) => Math.sqrt(Math.max(0, r * r - x * x));
// A plain wall whose sides on a street have two columns of slits, for a core.
const gdtCoreSkin = (K: GdtKit): GdtSkin => (F, y0, n, fh, c, seed) => { gdtPlain(F, y0, n, fh, c); if (F.which && gdtFull(K, F)) for (const u of F.L > 5 ? [0.3, 0.7] : [0.5]) { const x = Math.min(1.1, F.L * 0.14); sbQ(F, F.L * u - x / 2, F.L * u + x / 2, 0.026, y0, y0 + n * fh, c, GDT_LIGHTS[0], K.cell + seed + 42 / 128, 44 / 128, 0, n); } };
// A stair tower's walls: one sheet of lit glass behind steel bars.
const gdtLamp = (K: GdtKit, bar = K.steel): GdtSkin => (F, y0, n, fh, c) => {
  const L = F.L, top = y0 + n * fh, m = Math.min(0.3, L * 0.16); sbQ(F, 0, L, 0, y0, top, c); if (F.which && L > 6) { sbQ(F, L * 0.3, L * 0.7, 0.03, y0 + 0.3, top - 0.3, GDT_PANE, GDT_LAMP); return; } sbQ(F, m, L - m, 0.03, y0 + 0.25, top - 0.3, GDT_PANE, GDT_LAMP);
  gdtFine(F.s, () => { for (let f = 1; f < n; f++) sbQ(F, m, L - m, 0.05, y0 + f * fh - 0.12, y0 + f * fh + 0.12, bar); if (L > 2) sbQ(F, L / 2 - 0.06, L / 2 + 0.06, 0.066, y0 + 0.25, top - 0.3, bar); });
};
// Storeys whose front follows a line in plan: P its places [t, o] in order of t, with their back at `back`. Each stretch has bands of glass. (`l`, `r`: as gdtMass's, for its two sides.) It returns its top.
interface GdtFold { sill?: number; head?: number; pane?: number; seed?: number; edge?: number; tone?: number; eo?: number; plain?: (i: number) => boolean; cap?: number; under?: boolean; strip?: boolean }
function gdtFold(K: GdtKit, P: GdtPt[], back: number, y0: number, n: number, fh: number, c: number, q: GdtFold = {}): number {
  if (n < 1) return y0;
  const F = K.F, y1 = y0 + n * fh, m = P.length, sill = q.sill ?? 0.9, head = q.head ?? 0.4, all: [GdtPt, GdtPt, boolean][] = [];
  for (let i = 0; i + 1 < m; i++) all.push([P[i], P[i + 1], true]); if (P[0][1] - back > 0.05) all.unshift([[P[0][0], back], P[0], false]); if (P[m - 1][1] - back > 0.05) all.push([P[m - 1], [P[m - 1][0], back], false]);
  all.forEach(([p, r, front], i) => {
    const dt = r[0] - p[0], dz = r[1] - p[1], l = Math.hypot(dt, dz); if (l < 0.05) return; const nx = -dz / l, nz = dt / l, u = (v: number, e: number): GdtPt => [p[0] + dt * v + nx * e, p[1] + dz * v + nz * e], end = i ? 1 : 0, col = shade(c, 1 - 0.15 * nx * (nx > 0 ? 1 : -0.4));
    if (Math.abs(dt) < 0.01 && !front && K.fl[end] === "party" && (end ? p[0] > K.w - 0.3 : p[0] < 0.3)) { sbWall(F, p[0], p[1], r[0], r[1], nx, nz, y0, y1, col); return; }
    sbWall(F, p[0], p[1], r[0], r[1], nx, nz, y0, y1, col); if (l < 0.7 || q.plain?.(i)) return; const g = Math.min(0.14, 0.12 * l) / l, a = u(g, 0.026), b = u(1 - g, 0.026), k = sbRound(l / (q.pane ?? 2.2), 1);
    if (q.strip) { sbWall(F, a[0], a[1], b[0], b[1], nx, nz, y0, y1, col, GDT_LIGHTS[0], K.cell + i + 42 / 128, 44 / 128, 0, n); return; }
    gdtEach(n, (f) => sbWall(F, a[0], a[1], b[0], b[1], nx, nz, y0 + f * fh + sill, y0 + (f + 1) * fh - head, 0xffffff, GDT_GLASS, K.cell + f * 5 + i * 3 + (q.seed ?? 0), k, f + 1 - 62 / 128, 36 / 128));
    if (q.edge !== undefined) gdtFine(F.s, () => { for (let f = 1; f <= n; f++) { const e = q.eo ?? 0.07, s = u(0.004, e), z = u(0.996, e), y = y0 + f * fh; sbWall(F, s[0], s[1], z[0], z[1], nx, nz, y - 0.16, y + (f < n ? 0.14 : 0), q.edge!); if (f === n) sbSlope(F, [p[0], p[1], y], [r[0], r[1], y], [z[0], z[1], y], [s[0], s[1], y], [0, 0, 1], q.edge!); } });
  });
  sbWall(F, P[0][0], back, P[m - 1][0], back, 0, -1, y0, y1, shade(c, 0.85));
  const flat = (y: number, up: number, k: number) => { for (let i = 0; i + 1 < m; i++) { const [p, r] = [P[i], P[i + 1]]; sbTri(F, [p[0], back, y], [p[0], p[1], y], [r[0], r[1], y], [0, 0, up], k); sbTri(F, [p[0], back, y], [r[0], r[1], y], [r[0], back, y], [0, 0, up], k); } };
  flat(y1, 1, q.cap ?? lerpColor(K.roof, 0x9a9184, 0.4)); if (q.under) flat(y0, -1, shade(c, 0.5)); return y1;
}
// A shaft whose four sides lean in from plan A at y0 to plan B at y1, with `n` storeys of glass. It returns its front and its two sides as sheets.
function gdtShaft(K: GdtKit, A: GdtR, y0: number, B: GdtR, y1: number, n: number, c: number, seed = 0): [GdtSheet, GdtSheet, GdtSheet] {
  const F = K.F; gdtFrus(F, A, y0, B, y1, c); gdtLid(F, B, y1, lerpColor(K.roof, 0x9a9184, 0.4)); const h = y1 - y0;
  const f = gdtSheet(F, [A[0], A[3], y0], [A[1], A[3], y0], [B[1], B[3], y1], [B[0], B[3], y1], [0, h, A[3] - B[3]]), l = gdtSheet(F, [A[0], A[3], y0], [A[0], A[2], y0], [B[0], B[2], y1], [B[0], B[3], y1], [-h, 0, B[0] - A[0]]), r = gdtSheet(F, [A[1], A[3], y0], [A[1], A[2], y0], [B[1], B[2], y1], [B[1], B[3], y1], [h, 0, A[1] - B[1]]);
  const v = (i: number, k: number) => (i + k) / n; gdtEach(n, (i) => { const x = Math.floor(K.M(200 + i + seed) * 3) / 3, lit = K.M(230 + i + seed) < 0.62, tone = i % 2 ? GDT_PANE : shade(GDT_PANE, 1.12); if (x > 0) gdtPatch(f, 0.03, x, v(i, 0.28), v(i, 0.88), 0.03, tone); gdtPatch(f, Math.max(0.03, x), Math.min(0.97, x + 1 / 3), v(i, 0.28), v(i, 0.88), 0.03, tone, lit ? GDT_LAMP : -1); if (x < 0.6) gdtPatch(f, x + 1 / 3, 0.97, v(i, 0.28), v(i, 0.88), 0.03, tone); });
  gdtFine(K.s, () => { const m = sbRound(f.L / 2.4, 2, 12); for (let i = 1; i < m; i++) gdtPatch(f, i / m - 0.05 / f.L, i / m + 0.05 / f.L, 0.01, 0.99, 0.055, shade(c, 0.8)); });
  [l, r].forEach((S, k) => { const st = K.fl[k] === "street"; gdtEach(n, (i) => { if (st || i % 2) gdtPatch(S, 0.04, 0.96, v(i, 0.28), v(i, 0.88), 0.03, shade(GDT_PANE, 0.95), K.M(260 + i + k * 30 + seed) < 0.3 ? GDT_LAMP : -1); }); }); return [f, l, r];
}
// A round tower of `N` sides with bands of glass on those that show, from y0 up `n` storeys. It returns its top.
function gdtDrum(K: GdtKit, t: number, o: number, r: number, y0: number, n: number, fh: number, c: number, q: { N?: number; strip?: boolean; edge?: number; blank?: boolean; low?: number } = {}): number {   // (low: how many floors of it stand partly inside the front, where only its faces clear of the wall have windows)
  const F = K.F, N = q.N ?? 10, y1 = y0 + n * fh, V = (i: number, e: number): GdtPt => { const a = Math.PI * 2 * (i + 0.5) / N; return [t + Math.cos(a) * (r + e), o + Math.sin(a) * (r + e)]; }; gdtRings(F, t, o, [[r, y0], [r, y1]], () => c, N); gdtRings(F, t, o, [[r, y1], [0, y1 + 0.02]], () => K.roof, N); gdtFine(K.s, () => gdtRings(F, t, o, [[0, y0], [r, y0 + 0.01]], () => shade(c, 0.5), N));
  if (!q.blank) for (let i = 0; i < N; i++) { const p = V(i, 0.03), z = V(i + 1, 0.03), a = Math.PI * 2 * (i + 1) / N; if (Math.sin(a) < -0.35) continue; const hx = Math.cos(a), hz = Math.sin(a), f0 = Math.min(p[1], z[1]) < (hx > 0.1 ? 0.1 : o) ? q.low ?? 0 : 0; if (f0 >= n) continue; if (q.strip) { const x = (k: number): GdtPt => [p[0] + (z[0] - p[0]) * k, p[1] + (z[1] - p[1]) * k], u = x(0.2), v = x(0.8); sbWall(F, u[0], u[1], v[0], v[1], hx, hz, y0 + f0 * fh, y1, c, GDT_LIGHTS[0], K.cell + i + 42 / 128, 44 / 128, 0, n - f0); } else gdtEach(n, (f) => sbWall(F, p[0], p[1], z[0], z[1], hx, hz, y0 + f * fh + 0.95, y0 + (f + 1) * fh - 0.45, 0xffffff, GDT_GLASS, K.cell + f * 5 + i, 1, f + 1 - 62 / 128, 36 / 128)); }
  if (q.edge !== undefined) gdtFine(K.s, () => { for (let f = 1; f <= n; f++) gdtRings(F, t, o, [[r + 0.1, y0 + f * fh - (q.strip ? 0.3 * fh : 0.24)], [r + 0.1, y0 + f * fh + (f < n ? 0.1 : 0.3)]], () => q.edge!, N); }); return y1;
}
// Where a drum's middle stands at the design's own end or the other, so that it keeps inside the lot.
const gdtSet = (K: GdtKit, k: number, r: number) => { const x = r + (K.fl[k] === "party" ? 0.08 : 0.02); return k ? K.w - x : x; };

// ---- the ground floor ---------------------------------------------------------------------------------------------
// The solid of a ground floor behind its skins. The two blocks either side of a recessed entrance go from afar.
function gdtCore(K: GdtKit, y1: number, c: number, rec: number) {
  const { b, s, R, fr } = K, C = entryCut(b); if (!C || C.d + 0.06 <= rec) { sbBody(b, s, R, SB_G, y1, c, fr, rec, FACADE.VICT_SASH); return; }
  const n = b.n0 + C.d + 0.06; sbBody(b, s, { ...R, n0: n - rec }, SB_G, y1, c, fr, rec, FACADE.VICT_SASH);
  gdtFine(s, () => { for (const [a0, a1, end] of [[R.a0, C.a0 - 0.01, 1], [C.a1 + 0.01, R.a1, 2]]) if (a1 - a0 - (fr.includes(end) ? rec : 0) > 0.1) sbBody(b, s, { a0, a1, n0: R.n0, n1: n }, SB_G, y1, c, fr.filter((q) => q === 0 || q === end), rec); });
}
// A ground floor `gh` tall: glass between posts (`pc`, `pw` wide, `pitch` apart) under a plain band (`band`) for a sign, on a low wall where there is no shop. A recess as deep as a walk opens the whole front behind posts. It returns its top.
interface GdtGround { gh?: number; c: number; pc?: number; pw?: number; pitch?: number; band?: number; line?: number; sill?: number }
function gdtGround(K: GdtKit, A: GdtGround): number {
  const { b, s, G: F, R, w, fr } = K, E = entryOf(b), D = b.door - R.a0, gh = b.shop ? Math.max(4.75, A.gh ?? 4.5) : A.gh ?? 4.5, y1 = SB_G + gh, c = A.c, deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.4, g = deep ? E!.n - b.n0 : 0, pw = A.pw ?? 0.5;
  const yh = SB_G + Math.max(E ? E.top - SB_G + 0.3 : 0, Math.min(3.2, gh - 1.15)), k0 = E ? E.keep[0] - R.a0 - 0.06 : D - 1.2, k1 = E ? E.keep[1] - R.a0 + 0.06 : D + 1.2, pc = A.pc ?? c, rec = 0.34, dim = shade(c, 0.76), band = A.band ?? c, frame = gdtGrey(K.trim) > 200 ? lerpColor(K.trim, 0x5a6468, 0.25) : K.trim;
  const glass: SbCrop = b.shop && b.year < 1975 ? sbOldShop(b.shop) : [GDT_GLASS, 0, 26, 128, 62], sill = b.shop ? 0.05 : A.sill ?? 0.6;
  const panes = (H: SbFace, t0: number, t1: number, o: number, seed: number) => { const n = sbRound((t1 - t0) / (A.pitch ?? 3.4), 1), p = (t1 - t0) / n; sbQ(H, t0, t1, o, SB_G + 0.02, yh, 0xffffff, glass[0], K.cell + seed, n, 1 - glass[4] / 128, (glass[4] - glass[2]) / 128); return { n, p }; };
  const post = (H: SbFace, t: number, x: number, end: number) => { sbQ(H, t - x / 2, t + x / 2, 0, SB_G, yh, pc); gdtFine(s, () => { for (const k of [-1, 1]) if (k !== end) sbWall(H, t + k * x / 2, -rec, t + k * x / 2, 0, k, 0, SB_G, yh, shade(pc, 0.82)); }); };
  const bay = (H: SbFace, t0: number, t1: number, seed: number) => {
    if (t1 - t0 < 0.05) return; if (t1 - t0 < 1.8) { sbQ(H, t0, t1, 0, SB_G, yh, pc); return; }
    const { n, p } = panes(H, t0 + pw, t1 - pw, -rec, seed); gdtFine(s, () => { sbFlat(H, t0, t1, -rec, 0, yh, shade(pc, 0.5), -1); if (sill > 0.2) { sbQ(H, t0 + pw, t1 - pw, -0.06, SB_G, SB_G + sill, shade(c, 0.9)); sbFlat(H, t0 + pw, t1 - pw, -rec, -0.06, SB_G + sill, shade(c, 1.1)); } });
    for (let i = 0; i <= n; i++) { const x = i % n ? Math.min(pw * 0.8, p * 0.3) : pw; post(H, i ? (i < n ? t0 + pw + p * i : t1 - pw / 2) : t0 + pw / 2, x, i ? (i < n ? 0 : 1) : -1); }
  };
  if (deep) {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, yh, c, fr, 0.06, FACADE.VICT_SASH); sbBody(b, s, R, yh, y1, band, fr, 0.06); const H = { ...F, n: F.n + g };
    sbQ(H, fr.includes(1) ? 0.06 : 0, w - (fr.includes(2) ? 0.06 : 0), 0, SB_G, yh, shade(c, 0.9)); gdtFine(s, () => { gdtWarm(F, [0.02, w - 0.02, -g + 0.01, -0.06], yh - 0.012); sbFlat(F, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, K.stone); });
    for (const [p, q, i] of [[0.5, k0 - 0.15, 1], [k1 + 0.15, w - 0.5, 31]]) if (q - p > 1) panes(H, p, q, 0.03, i);
    gdtFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK));
    const r = Math.min(0.24, pw / 2), ends = [r + 0.1, w - r - 0.1], inner = [Math.max(ends[0], k0 - r), Math.min(ends[1], k1 + r)], ts: number[] = [];
    for (const [p, q] of [[ends[0], inner[0]], [inner[1], ends[1]]]) { const n = q - p < 1 ? 0 : sbRound((q - p) / Math.max(3.6, w / 7), 1); if (!n) ts.push(p < w / 2 && q === inner[0] ? q : p); else for (let i = 0; i <= n; i++) ts.push(p + (q - p) * i / n); }
    for (const t of ts) gdtBox(F, [t - r, t + r, -2 * r - 0.04, -0.04], SB_G, yh, pc, fr.length > 1 ? "fblr" : "flr");
    for (const q of fr) if (q) { const V0 = sbFace(b, s, R, q), V = { ...V0, n: V0.n + g, L: V0.L - g }; sbQ(V, 0, V.L, 0, SB_G, yh, c); gdtFine(s, () => { sbWall(V, 0, -0.06, 0, 0, -1, 0, SB_G, yh, dim); }); panes(V, 0.7, V.L - 0.7, 0.03, 60); gdtFine(s, () => { const n = sbRound((V.L - 1.4) / 3.4, 1); for (let i = 1; i < n; i++) sbQ(V, 0.7 + (V.L - 1.4) * i / n - 0.2, 0.7 + (V.L - 1.4) * i / n + 0.2, 0.05, SB_G, yh, pc); }); sbQ(V0, 0, V0.L, 0, yh, y1, band); }
  } else {
    const t0 = Math.max(0, k0), t1 = Math.min(w, k1), C = entryCut(b), wall = (p: number, q: number, y: number) => { if (q - p > 0.01 && yh - y > 0.01) sbQ(F, p, q, 0, y, yh, c); }; gdtCore(K, y1, c, rec + 0.06);
    if (C) { const p = C.a0 + 0.01 - R.a0, z = C.a1 - 0.01 - R.a0; wall(t0, p, SB_G); wall(z, t1, SB_G); wall(p, z, C.y1 - 0.01); } else wall(t0, t1, SB_G);
    bay(F, 0, t0, 1); bay(F, t1, w, 31);
    if (E) drawEntry(s, b, { hood: E.kind === ENTRY.flush, wall: dim, wood: frame, stone: K.stone }); else { sbQ(F, D - 0.8, D + 0.8, 0.012, SB_G, SB_G + 2.6, frame); sbPic(F, D - 0.68, D + 0.68, 0.024, SB_G, SB_G + 2.45, [FACADE.DOOR, 40, 20, 88, 128], b.accent); }
    for (const q of fr) if (q) { const H = sbFace(b, s, R, q); bay(H, 0, H.L, 60 + q); sbQ(H, 0, H.L, 0, yh, y1, band); }
    for (const [t, h, k] of [[0, -1, 1], [w, 1, 2]] as const) if (!fr.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, h, 0, SB_G, y1, shade(c, 0.92));
  }
  sbQ(F, 0, w, 0, yh, y1, band); for (const q of fr) gdtFine(s, () => sbBar(q ? sbFace(b, s, R, q) : F, 0, q ? R.n1 - R.n0 : w, y1 - 0.22, y1 - 0.02, 0.13, A.line ?? shade(band, 1.14), 0, "ftue"));
  gdtLid(K.F, [0, w, -K.d, 0], y1, lerpColor(K.roof, 0x9a9184, 0.4)); return y1;
}

// ---- 1899 to 1928: the first steel skeletons ------------------------------------------------------------------------
// Broad windows between slim piers, under the Company's rule of twelve storeys. Its model picks a deep flat cornice over a row of round heads; two wings round a court under a bridge; a clock tower with a pyramid roof;
// columns of steel bays with caps; an open loggia under a lid of a roof; a steel mansard with a domed turret; or a high and a low half under a curved crest.
export const gdtSkeleton: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.35 + 0.15 * M(2), A: GdtR = [0, w, -K.d, 0], base = M(3) < 0.6 ? K.stone : shade(c, 0.82), trim = gdtGrey(K.trim) > 120 ? K.trim : K.pale;
  const y1 = gdtGround(K, { c: base, pw: 0.7, pitch: 4.4, line: trim }), W: GdtBands = { pier: 4.1 + 0.8 * M(4), pw: 0.6, po: 0.2, pc: shade(c, 1.08), pane: 2, m: 0.4 }, wall = gdtBands(K, { ...W, tone: M(5) < 0.5 ? shade(c, 0.8) : undefined }), dome = lerpColor(K.roof, 0x6fa394, 0.45);
  if (kind === 0) {
    const y = gdtMass(K, A, y1, up - 1, fh, c, wall), z = gdtMass(K, A, y, 1, fh + 0.4, trim, gdtFins(K, { pitch: 2.1, pw: 0.3, po: 0.12, pc: trim, win: GDT_ROUND, most: 14 }), { seed: 30 }); gdtCornice(K, A, y + 0.1, 0.4, 0.3, trim); gdtFlat(K, A, z, 1.1, trim, trim); gdtCornice(K, A, z + 0.95, 1.5, 0.82, trim, 1.7);
    gdtPent(K, [w * 0.55, w * 0.55 + Math.min(4, w * 0.25), -d * 0.75, -d * 0.4], z + 0.02, 3, c); gdtFlag(K, w * 0.3, -1.4, z, 6, K.accent);
  } else if (kind === 1) {
    const g = w * (0.3 + 0.05 * M(6)), n = up, P: GdtR = [0, g, -K.d, 0], Q: GdtR = [w - g, w, -K.d + 0.05, 0], C: GdtR = [g, w - g, -K.d + 0.1, -4.6], yc = gdtBlock(K, C, y1, n - 1, fh, shade(c, 1.06), gdtBands(K, { ...W, pier: 3 })), ya = gdtBlock(K, P, y1, n, fh, c, wall, { r: y1, cap: trim, ph: 0.9 }), yb = gdtBlock(K, Q, y1, n, fh, c, wall, { l: y1, cap: trim, ph: 0.9, seed: 9 });
    gdtCornice(K, P, ya + 0.86, 1.1, 0.7, trim, 1.5); gdtCornice(K, Q, yb + 0.86, 1.1, 0.7, trim, 1.5); const z = yc - 0.4, m = w / 2, x = (w - 2 * g) / 2, arch: GdtPt[] = gdtArc(m - x, m + x, z - x * 0.7, x * 0.7, 6);
    gdtBox(F, [g + 0.01, w - g - 0.01, -1.5, -0.3], z + 0.02, z + 1.4, trim, "fbtu"); for (let i = 0; i < 6; i++) { const [p, q] = [arch[i], arch[i + 1]]; sbSlope(F, [p[0], -0.3, p[1]], [q[0], -0.3, q[1]], [q[0], -0.3, z + 0.02], [p[0], -0.3, z + 0.02], [0, 1, 0], trim); gdtFine(s, () => sbSlope(F, [p[0], -0.3, p[1]], [q[0], -0.3, q[1]], [q[0], -0.8, q[1]], [p[0], -0.8, p[1]], [0, 0, -1], shade(trim, 0.6))); }
  } else if (kind === 2) {
    const tw = gdtClamp(w * 0.27, 4.4, 7), a = gdtEdge(K), n = Math.max(2, up - 2), T: GdtR = [a, a + tw, -tw, 0.3], y = gdtBlock(K, [0, w, -K.d, 0], y1, n, fh, c, gdtPast(K, wall, [[a + tw, w]], [tw, 0]), { ph: 1, cap: trim }); gdtCornice(K, A, y + 0.96, 1, 0.55, trim, 1.7, a + tw + 0.1);
    const z = gdtMass(K, T, y1, up + 1, fh, c, gdtBands(K, { pier: 9, m: 0.9, pw: 0.7, po: 0.16, pc: trim, pane: 1.4 }), { l: y1, r: y + 0.6, seed: 40 }), S = gdtSide(K, T, 0), v = z + fh + 1.4; gdtLid(F, T, z + 0.003, trim); gdtBox(F, gdtGrow(T, -0.05), z, v, trim, "fblr"); gdtClock(S, tw / 2, z + (v - z) * 0.48, Math.min(1.5, tw * 0.27), GDT_GOLD, 0.03);
    const E = gdtFit(K, gdtGrow(T, 0.5)); gdtFrus(F, E, v, E, v + 0.45, trim); gdtFine(s, () => gdtLid(F, E, v, shade(trim, 0.55), -1)); gdtFrus(F, E, v + 0.45, gdtScale(E, 0.12), v + 0.45 + tw * 1.15, dome); gdtLid(F, gdtScale(E, 0.12), v + 0.45 + tw * 1.15, dome); gdtMast(K, (E[0] + E[1]) / 2, (E[2] + E[3]) / 2, v + 0.3 + tw * 1.1, 3, 0.16, GDT_GOLD);
  } else if (kind === 3) {
    const k = sbRound(w / 6.4, 2, 5), p = w / k, x = Math.min(3.8, p * 0.62), y = gdtBlock(K, A, y1, up, fh, c, gdtPast(K, gdtBands(K, { ...W, pier: undefined, m: 0.5 }), Array.from({ length: k + 1 }, (_, i): GdtPt => [i ? p * (i - 0.5) + x / 2 + 0.1 : 0, i < k ? p * (i + 0.5) - x / 2 - 0.1 : w])), { ph: 1.1, cap: trim }), o = Math.min(0.78, F.high - 0.06), steel = M(6) < 0.5 ? dome : trim;
    gdtEach(k, (i) => { const t = p * (i + 0.5), n = up - (k > 3 && i % 2 ? 1 : 0), P: GdtPt[] = [[t - x / 2, 0.04], [t - x / 2 + 0.62, o], [t + x / 2 - 0.62, o], [t + x / 2, 0.04]], z = gdtFold(K, P, 0.03, y1 + 0.35, n, fh, steel, { strip: true, seed: i * 4, under: true, edge: shade(steel, 1.15) }), top: GdtR = [t - x / 2 - 0.1, t + x / 2 + 0.1, -0.6, o + 0.05]; gdtFrus(F, top, z + 0.02, [t - 0.15, t + 0.15, -0.6, -0.4], z + 2.6, steel); gdtFine(s, () => gdtLid(F, top, z + 0.02, shade(steel, 0.6), -1)); });
    gdtPent(K, [w * 0.3, w * 0.3 + Math.min(5, w * 0.3), -d * 0.8, -d * 0.45], y + 0.02, 2.8, shade(c, 0.9));
  } else if (kind === 4) {
    const n = up - 2, y = gdtMass(K, A, y1, n, fh, c, wall), B: GdtR = [0, w, -K.d + 0.05, -1.9], z = gdtMass(K, B, y + 0.03, 2, fh, shade(K.pale, 0.95), gdtBands(K, { pier: 3.4, pw: 0.24, po: 0.1, sill: 0.4, head: 0.3, m: 0.7 }), { seed: 20 }), k = sbRound(w / 3.6, 3, 8), E = gdtFit(K, [-0.7, w + 0.7, -K.d, 0.72]); gdtLid(F, A, y + 0.02, K.stone); gdtCornice(K, A, y + 0.02, 0.6, 0.3, trim);
    for (let i = 0; i <= k; i++) { const t = 0.45 + (w - 0.9) * i / k; gdtBox(F, [t - 0.24, t + 0.24, -0.62, -0.14], y + 0.02, z, trim, i % k ? "flr" : "fblr"); } gdtFine(s, () => { sbQ(F, 0.7, w - 0.7, -0.3, y + 0.8, y + 0.95, K.steel); gdtWarm(F, [0.1, w - 0.1, -1.88, -0.1], z - 0.03); }); gdtBox(F, E, z, z + 0.7, trim, "fblr"); gdtLid(F, E, z + 0.7, K.roof); gdtLid(F, E, z - 0.001, shade(trim, 0.6), -1); gdtPent(K, [w * 0.4, w * 0.6, -d * 0.7, -d * 0.4], z + 0.7, 1.8, trim);
  } else if (kind === 5) {
    const n = up - 2, r = gdtClamp(w * 0.13, 1.6, 2.7), y = gdtMass(K, A, y1, n, fh, c, gdtPast(K, wall, [[gdtSet(K, 0, r) + gdtChord(r, r * 0.95 - Math.min(0.55, F.high - 0.1)), w]], [0.03, 0])), h = fh * 1.9, g = [0, 1].map((k) => (K.fl[k] === "party" ? 0 : 1.9)), T: GdtR = [g[0], w - g[1], -K.d + 0.4, -2.1]; gdtCornice(K, A, y, 0.8, 0.6, trim, 1.6, 2 * r + 0.2); gdtFrus(F, A, y + 0.01, T, y + h, K.roof); gdtLid(F, T, y + h, shade(K.roof, 0.8)); gdtFine(s, () => gdtBox(F, gdtGrow(T, 0.1), y + h - 0.12, y + h + 0.24, trim, "f"));
    const k = sbRound((w - 2 * r) / 4.4, 1, 6), t = gdtSet(K, 0, r); gdtEach(k, (i) => { const m = 2 * r + 0.3 + (w - 2 * r - 0.3) * (i + 0.5) / k, x = Math.min(2, (w - 2 * r) / k * 0.66), P: GdtR = [m - x / 2, m + x / 2, -2.2, -0.16]; gdtSolid(K, gdtArc(P[0], P[1], y + 2.3, 0.8, 2), y + 0.25, P[2], P[3], { c: trim, end: trim, foot: 0 }); sbQ(F, P[0] + 0.25, P[1] - 0.25, P[3] + 0.025, y + 0.65, y + 2.35, GDT_PANE, M(40 + i) < 0.6 ? GDT_LAMP : -1); });
    const v = gdtDrum(K, t, -r * 0.95 + Math.min(0.55, F.high - 0.1), r, y1 + 0.02, up, fh, c, { N: 8, strip: true, edge: trim }); gdtRings(F, t, -r * 0.95 + Math.min(0.55, F.high - 0.1), [[r * 1.02, v + 0.02], [r * 1.02, v + 0.5], [r * 0.9, v + r * 0.8], [r * 0.5, v + r * 1.5], [0, v + r * 1.75]], (j) => (j ? dome : trim), 8); gdtMast(K, t, -r * 0.95 + 0.5, v + r * 1.7, 2.4, 0.12, GDT_GOLD);
  } else {
    const x = w * (0.52 + 0.1 * M(6)), n = Math.max(2, up - 3), P: GdtR = [0, x, -K.d, 0], Q: GdtR = [x, w, -K.d + 0.05, -0.3], y = gdtBlock(K, Q, y1, n, fh, base, gdtBands(K, { ...W, pc: shade(base, 1.1) }), { ph: 0.9, cap: trim }), z = gdtMass(K, P, y1, up, fh, c, wall, { r: y }); gdtLid(F, P, z, K.roof);
    gdtSolid(K, [[0.05, z + 0.9], [x * 0.2, z + 0.9], [x * 0.25, z + 1.6], [x * 0.36, z + 2.7], [x * 0.5, z + 3.1], [x * 0.64, z + 2.7], [x * 0.75, z + 1.6], [x * 0.8, z + 0.9], [x - 0.05, z + 0.9]], z + 0.01, -0.7, 0.06, { c: shade(trim, 0.9), end: trim, foot: 0 }); gdtFine(s, () => { gdtDisc(F, x / 2, 0.1, z + 1.5, 0.85, K.steel); gdtDisc(F, x / 2, 0.14, z + 1.5, 0.62, 0xf6ecd0, GDT_SHINE); }); gdtCornice(K, P, z + 0.004, 0.7, 0.5, trim, 1.5); gdtCornice(K, Q, y + 0.86, 0.8, 0.46, trim, 1.7, 0, "r");
    { const [px, pz] = sbPt(F, x + (w - x) * 0.5, -d * 0.5), v = y + 0.02; s.tubeSeg(px, v + 3.4, pz, 1.35, 2.8, 0x7a5a42, 8); s.cone(px, v + 5.4, pz, 1.5, 1.2, K.roof, 8); for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) gdtBeam(F, [x + (w - x) * 0.5 + i * 1.1, -d * 0.5 + j * 1.1, v], [x + (w - x) * 0.5 + i * 0.9, -d * 0.5 + j * 0.9, v + 2.05], 0.16, GDT_IRON); }
  }
};

// ---- 1926 to 1950: Deco in steel ------------------------------------------------------------------------------------
// Fins from the pavement to the sky. Its model picks a stepped pyramid with a mast; a sunburst; a streamlined corner beside a tall blade; a shaft that telescopes into nested suns and a spire; an eight-sided
// lantern; a slab whose one shoulder steps down over a rounded wing; organ pipes; or four pylons round a drum and a globe.
export const gdtDeco: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), c = K.wall, up = b.floors - 1, fh = Math.min(3.3 + 0.12 * M(2), 56 / up), A: GdtR = [0, w, -K.d, 0], fin = gdtGrey(c) > 150 ? K.pale : K.trim, dark = lerpColor(K.steel, 0x35424a, gdtGrey(K.steel) > 150 ? 0.7 : 0.1), gold = lerpColor(GDT_GOLD, K.accent, 0.25);
  const y1 = gdtGround(K, { gh: 4.8, c: dark, pc: M(3) < 0.5 ? dark : c, pw: 0.6, line: gold }), fins = gdtFins(K, { pitch: 2.3 + 0.5 * M(4), pw: 0.5, po: 0.32, pc: fin }), one = gdtFins(K, { pitch: 2.1, pw: 0.42, po: 0.26, pc: fin, glow: true }), party = (k: number) => K.fl[k] === "party";
  // Tiers drawn in from the front and from both sides, `ns` storeys each. It returns the top one's plan and its top.
  const tiers = (ns: number[], side: number, front: number): [GdtR, number] => { let y = y1, P: GdtR = A; ns.filter((n) => n > 0).forEach((n, i) => { P = [side * i * w, w - side * i * w, -K.d + 0.5 * i, -front * i]; y = gdtBlock(K, P, i ? y + 0.021 : y, n, fh, i % 2 ? shade(c, 1.05) : c, i > 1 ? one : fins, { l: y, r: y, seed: i * 9, ph: 0.8, cap: gold }); }); return [P, y]; };
  if (kind === 0) {
    const a = sbRound(up * 0.45, 2), e = sbRound(up * 0.27, 1), f = Math.max(0, up - a - e), [P, y] = tiers([a, e, f], 0.13, 1.1), m = (P[0] + P[1]) / 2, o = (P[2] + P[3]) / 2; let Q = gdtScale(P, 0.62), v = y + 0.03; gdtEach(3, (i) => { gdtBox(F, Q, v, v + 1.5, i % 2 ? gold : c, "fblr"); gdtLid(F, Q, v + 1.5, shade(c, 1.1)); v += 1.5; Q = gdtScale(Q, 0.66); }); gdtMast(K, m, o, v, 6 + 5 * M(5), 0.3, gold);
  } else if (kind === 1) {
    const y = gdtBlock(K, A, y1, up, fh, c, fins, { ph: 0.9, cap: gold }), r = Math.min(w * 0.36, 7), x = r * 1.12, B: GdtR = [w / 2 - x, w / 2 + x, -3.4, -0.5]; gdtBox(F, B, y + 0.02, y + 2.2, c); gdtSun(K, w / 2, -0.7, y + 2.2, r, 1.1, fin, gold, 9); for (const k of [-1, 1]) { const t = w / 2 + k * (x + Math.min(1.2, (w / 2 - x) * 0.5)), e = Math.min(0.6, (w / 2 - x) * 0.4); if (e > 0.25) gdtBox(F, [t - e, t + e, -2.2, -0.45], y + 0.02, y + 3.4, fin); }
  } else if (kind === 2) {
    const r = Math.min(4.2, w * 0.3), x = K.fl[0] === "party" ? 0.03 : 0, P: GdtPt[] = [...[0, 1, 2, 3, 4].map((i): GdtPt => { const a = Math.PI / 2 * i / 4; return [x + r - Math.cos(a) * r, -r + Math.sin(a) * r]; }), [w, 0]], n = up - 1, y = gdtFold(K, P, -K.d, y1 + 0.01, n, fh, c, { edge: gold, eo: 0.14, sill: 1.05, pane: 2 }), B = P.map(([t, o]): GdtPt => [t === w ? w - (party(1) ? 0 : 1.2) : t + 1.1, o - 1.1]); const z = gdtFold(K, B, -K.d + 0.4, y + 0.02, 1, fh, fin, { sill: 0.6, seed: 9 });
    const t = r + Math.min(1.2, w * 0.05), T: GdtR = [t, t + 1.3, -3.4, Math.min(0.72, F.high - 0.08)]; gdtBox(F, T, y1 + 0.05, z + 6.5, fin, "fblrt"); gdtFine(s, () => gdtLid(F, [T[0], T[1], 0.01, T[3]], y1 + 0.05, shade(fin, 0.5), -1)); sbQ(F, t + 0.4, t + 0.9, T[3] + 0.03, y1 + 1, z + 5.8, gold, GDT_SHINE); gdtPlate(K, [[0.4 + x, z + 0.31], [w * 0.62, z + 0.31]], -K.d * 0.7, -0.7, 0.3, gold);
  } else if (kind === 3) {
    const n = Math.max(2, sbRound(up * 0.42, 2)), y = gdtBlock(K, A, y1, n, fh, c, fins, { ph: 0.8, cap: gold }), x = gdtClamp(w * 0.29, 3.4, 7.5), m = w / 2, rest = up - n, n2 = Math.max(1, sbRound(rest * 0.65, 1)); let v = gdtBlock(K, [m - x, m + x, -K.d * 0.86, -0.7], y + 0.021, n2, fh, c, one, { l: y, r: y, seed: 9, cap: gold }); const P: GdtR = [m - x * 0.76, m + x * 0.76, -K.d * 0.8, -1.2]; if (rest > n2) v = gdtBlock(K, P, v + 0.021, rest - n2, fh, shade(c, 1.05), one, { l: v, r: v, seed: 18, cap: gold });
    let r = x * 0.72, o = -1.5; gdtEach(3, (i) => { gdtBox(F, [m - r, m + r, o - 3.4 + i * 0.5, o], v + 0.03, v + 1.1, i % 2 ? fin : c); gdtSun(K, m, o, v + 1.1, r, 3.2 - i * 0.6, fin, gold, 5); v += r * 0.62; r *= 0.68; o -= 0.45; }); gdtMast(K, m, o - 0.8, v, 8 + 4 * M(5), 0.34, fin);
  } else if (kind === 4) {
    const n = Math.max(2, sbRound(up * 0.4, 2)), y = gdtBlock(K, A, y1, n, fh, c, fins, { ph: 0.8, cap: gold }), r = Math.min(w / 2 - 0.5, d / 2 - 0.4, 7), t = w * 0.5, o = -d / 2, z = gdtDrum(K, t, o, r, y + 0.03, Math.max(1, up - n), fh, shade(c, 1.05), { N: 8, strip: true, edge: gold }), q = r * 0.68;
    gdtRings(F, t, o, [[q, z + 0.03], [q, z + 0.8]], () => fin, 8); gdtRings(F, t, o, [[q * 0.92, z + 0.8], [q * 0.92, z + 3.4]], () => GDT_PANE, 8, () => true); gdtFine(s, () => gdtEach(8, (i) => { const a = Math.PI * 2 * (i + 0.5) / 8, u = t + Math.cos(a) * q * 0.96, e = o + Math.sin(a) * q * 0.96; gdtBox(F, [u - 0.16, u + 0.16, e - 0.16, e + 0.16], z + 0.8, z + 3.4, fin, "flr"); })); gdtRings(F, t, o, [[q * 1.12, z + 3.4], [q * 1.12, z + 3.9], [q * 0.74, z + 4.3], [q * 0.74, z + 5.1], [q * 0.4, z + 5.5], [q * 0.4, z + 6.4], [0, z + 7]], (j) => (j % 2 ? K.roof : gold), 8); gdtMast(K, t, o, z + 6.8, 5, 0.2, gold);
  } else if (kind === 5) {
    const x = gdtClamp(w * 0.4, 4.6, 12), k = 3, st = Math.max(1, sbRound(up * 0.13, 1)), P: GdtR = [0, x, -K.d, 0], low = Math.max(2, sbRound(up * 0.35, 2)); const g = (w - x) * 0.16, r = Math.min(3, (w - x) * 0.4), Q: GdtPt[] = [[x + g * (k - 1), -0.02], [w - r, -0.02], [w - r * 0.3, -r * 0.3], [w - (party(1) ? 0.03 : 0), -r]]; let y = y1;
    const zq = gdtFold(K, Q, -K.d + 0.1, y1 + 0.01, low, fh, c, { edge: gold, eo: 0.13, sill: 1.05 }); for (let i = k - 1; i > 0; i--) y = Math.max(y, gdtBlock(K, [x + g * (i - 1), x + g * i, -K.d + 0.06 * i, -0.1 * i], y1, Math.max(low + 1, up - st * i), fh, shade(c, 1 + 0.04 * i), one, { r: i === k - 1 ? zq : Math.max(y, zq), seed: 20 + i, cap: gold })); const z = gdtBlock(K, P, y1, up, fh, c, fins, { r: y, ph: 1, cap: gold });
    gdtBox(F, [x * 0.5 - 0.7, x * 0.5 + 0.7, -5, Math.min(0.55, F.high - 0.05)], z - fh * 1.5, z + 5, fin, "fblrt"); sbQ(F, x * 0.5 - 0.25, x * 0.5 + 0.25, Math.min(0.55, F.high - 0.05) + 0.03, z - fh, z + 4.4, gold, GDT_SHINE); gdtFine(s, () => gdtLid(F, [x * 0.5 - 0.7, x * 0.5 + 0.7, 0.35, Math.min(0.55, F.high - 0.05)], z - fh * 1.5, shade(fin, 0.5), -1));
  } else if (kind === 6) {
    const k = w < 18 ? 3 : 5, h = (k - 1) / 2, p = w / k, st = Math.max(1, Math.floor(up * 0.5 / h)), ns = Array.from({ length: k }, (_, i) => Math.max(2, up - Math.round(st * Math.abs(i - h)))), top = (i: number) => (i < 0 || i >= k ? undefined : y1 + ns[i] * fh);
    gdtEach(k, (i) => { const j = Math.abs(i - h), P: GdtR = [p * i, p * (i + 1), -K.d + 0.05 * j, -0.45 * j], lo = i > h ? undefined : top(i - 1), ro = i < h ? undefined : top(i + 1), y = gdtMass(K, P, y1, ns[i], fh, j % 2 ? shade(c, 1.06) : c, gdtFins(K, { n: j ? sbRound(p / 2.8, 1) : p > 5 ? 3 : 1, pw: 0.6, po: 0.26, pc: fin, pitch: 3, glow: j === 0 }), { l: lo, r: ro, seed: i * 5 }), m = p * (i + 0.5), x = p / 2 - 0.12; gdtLid(F, P, y + 0.004, K.roof); gdtSolid(K, [[m - x, y + 0.8], [m, y + 1.6 + p * 0.35], [m + x, y + 0.8]], y, P[2] + 0.2, P[3] - 0.08, { c: K.roof, end: fin }); gdtFine(s, () => sbQ(F, m - 0.2, m + 0.2, P[3] - 0.03, y + 0.2, y + 2, gold, GDT_SHINE)); }); gdtMast(K, w / 2, -2, y1 + up * fh + 2.4, 5, 0.22, gold);
  } else {
    const n = up - 1, y = gdtBlock(K, A, y1, n, fh, c, gdtFins(K, { pitch: 2.6, pw: 0.5, po: 0.32, pc: fin, glow: true }), { ph: 0.9, cap: gold }), x = gdtClamp(w * 0.13, 1.7, 3.8), m = w / 2, r = Math.min(w / 2 - x - 0.9, d * 0.36, 6.4), o = -d * 0.45; for (const t of [x / 2 + 0.35, w - x / 2 - 0.35]) for (const e of [-0.4, -K.d + x + 0.4]) { const P: GdtR = [t - x / 2, t + x / 2, e - x, e]; gdtBox(F, P, y + 0.02, y + 4.2, c, "fblr"); gdtFrus(F, P, y + 4.2, gdtScale(P, 0.55), y + 5, gold); gdtFrus(F, gdtScale(P, 0.55), y + 5, gdtScale(P, 0.02), y + 7.4, fin); if (e > -1) gdtFine(s, () => sbQ(F, t - 0.25, t + 0.25, e + 0.03, y + 1, y + 3.9, gold, GDT_SHINE)); }
    if (r > 1.2) { gdtRings(F, m, o, [[r, y + 0.03], [r, y + 1], [r * 0.93, y + 1.02], [r * 0.93, y + 3], [r * 1.05, y + 3.05], [r * 1.05, y + 3.6], [r * 0.5, y + 4.4], [r * 0.3, y + 5.2], [0, y + 5.2]], (j) => (j === 2 ? GDT_PANE : j === 4 ? gold : fin), 8, (j) => j === 2); const q = Math.min(1.5, r * 0.5), v = y + 5; gdtRings(F, m, o, [[0, v], [q * 0.8, v + q * 0.4], [q, v + q], [q * 0.8, v + q * 1.6], [0, v + q * 2]], () => gold, 6, (j) => j === 1 || j === 2); }
  }
};

// ---- 1946 to 1972: enamelled offices --------------------------------------------------------------------------------
// Panels from the works' own presses. Its model picks a chequered slab over an open storey, under wings of a roof; a crate of deep sun shades beside a blank coloured end; a long box lifted on slanting legs; a broad
// slab before a thin one, with a lit stair; a front that curves in; fins in three colours under a folded roof; or three boxes stacked askew.
export const gdtEnamel: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = b.floors - 1, fh = 3.3 + 0.12 * M(2), A: GdtR = [0, w, -K.d, 0], two = K.two, pale = K.pale, seam = gdtGrey(c) > 130 ? lerpColor(c, 0xffffff, 0.6) : lerpColor(c, 0xffffff, 0.35), dark = gdtGrey(K.steel) < 120 ? K.steel : 0x3a4850;
  const y1 = gdtGround(K, { c: M(3) < 0.5 ? dark : K.stone, pc: seam, pw: 0.36, band: kind === 5 ? dark : two, sill: 0.3, line: seam }), slim: GdtBands = { pier: 3.2, pw: 0.14, po: 0.12, pc: seam, m: 0.3, pane: 1.6, sill: 1.2, head: 0.55 };
  if (kind === 0) {
    const B: GdtR = [0, w, -K.d, -1.7], y = gdtMass(K, B, y1, 1, fh, dark, gdtBands(K, { sill: 0.2, head: 0.2, m: 0.5 })), k = sbRound(w / 5, 2, 7); for (let i = 0; i <= k; i++) { const t = 0.4 + (w - 0.8) * i / k; gdtBox(F, [t - 0.16, t + 0.16, -0.6, -0.28], y1 + 0.01, y, seam, "flr"); } gdtLid(F, [0, w, -1.7, 0], y - 0.002, pale, -1); gdtFine(s, () => gdtWarm(F, [0.3, w - 0.3, -1.6, -0.7], y - 0.03));
    const z = gdtBlock(K, A, y, up - 1, fh, c, gdtBands(K, { ...slim, tone: two, check: true }), { ph: 0.4, cap: seam }), x = Math.min(w * 0.42, 8), m = w * 0.5; gdtPent(K, [m - x * 0.45, m + x * 0.45, -d * 0.75, -d * 0.3], z + 0.02, 2.6, two); gdtPlate(K, [[m - x, z + 4.6], [m, z + 3], [m + x, z + 4.6]], -d * 0.85, -d * 0.14, 0.24, seam); for (const e of [-0.72, 0.72]) gdtBar(F, [m + x * e, z + 0.02], [m + x * e, z + 3 + 1.6 * 0.72 - 0.26], -d * 0.18, 0.16, dark);
  } else if (kind === 1) {
    const x = gdtClamp(w * 0.2, 2.6, 6), z = gdtBlock(K, [0, x, -K.d, 0.02], y1, up + 1, fh, K.accent, gdtCoreSkin(K), { r: y1 + up * fh, ph: 0.4, cap: seam }), y = gdtBlock(K, [x, w, -K.d + 0.05, -0.75], y1, up, fh, c, gdtBands(K, { sill: 0.55, head: 0.4, m: 0.2, pier: 2.9, pw: 0.18, po: 0.72, pc: pale, slab: pale, so: 0.66, sh: 0.2, keep: up < 10, tone: two }), { ph: 0.5, cap: seam }); gdtLid(F, [x, w, -0.75, 0], y1 + 0.012, K.stone);
    gdtFine(s, () => { for (let f = 1; f <= up; f++) sbQ(F, 0.25, x - 0.2, 0.05, y1 + f * fh - 0.06, y1 + f * fh + 0.06, shade(K.accent, 1.25)); }); gdtBox(F, [x + 0.02, w - 0.05, -0.74, -0.06], y - 0.2, y + 0.25, pale, "flt"); gdtPent(K, [x + (w - x) * 0.3, x + (w - x) * 0.7, -d * 0.7, -d * 0.4], y + 0.02, 2.4, pale); gdtFine(s, () => gdtDisc(F, x / 2, 0.06, z - 1.5, Math.min(1.1, x * 0.3), seam, GDT_SHINE));
  } else if (kind === 2) {
    const n = Math.max(1, sbRound(up * 0.3, 1, 3)), o = Math.min(0.75, F.high - 0.06), C: GdtR = [w * 0.24, w * 0.76, -K.d + 0.4, -3], y = gdtMass(K, C, y1, n, fh, dark, gdtBands(K, { sill: 0.3, head: 0.3 }), { l: y1, r: y1 }), B: GdtR = [0, w, -K.d, o], z = gdtBlock(K, B, y, up - n, fh, c, gdtBands(K, { ...slim, tone: two, m: 0.8, pw: 0.2 }), { ph: 0.6, cap: seam, seed: 9 }), S = gdtSide(K, B, 0); gdtLid(F, B, y + 0.002, shade(pale, 0.9), -1);
    const k = w > 26 ? 3 : 2; gdtEach(k, (i) => { const t = w * (i + 0.5) / k, x = Math.min(2.6, w / k * 0.32); for (const e of [-1, 1]) gdtBeam(F, [t + e * 0.12, -0.9, y1 + 0.01], [t + e * x, -0.9 + 0.05 * e, y + 0.05], 0.42, seam); }); gdtFine(s, () => { gdtWarm(F, [0.4, w - 0.4, -2.8, -0.2], y - 0.02); for (const [a, e] of [[0.1, 0.5], [w - 0.5, w - 0.1]]) sbQ(S, a, e, 0.05, y + 0.05, z - 0.05, seam); sbQ(S, 0.1, w - 0.1, 0.07, y + 0.05, y + 0.4, seam); sbQ(S, 0.1, w - 0.1, 0.07, z - 0.1, z + 0.35, seam); }); gdtPent(K, [w * 0.1, w * 0.36, -d * 0.7, -d * 0.35], z + 0.02, 3.2, K.accent);
  } else if (kind === 3) {
    const n = Math.max(2, up - sbRound(up * 0.35, 1)), tw = gdtClamp(w * 0.13, 2.2, 3.6), y = gdtBlock(K, [0.05, w * 0.74, -K.d * 0.56, 0], y1, n, fh, c, gdtPast(K, gdtBands(K, { ...slim, tone: two }), [[0, w * 0.74 - tw - 0.45]], [0, 0.03]), { l: K.fl[0] === "party" ? undefined : y1, r: y1, ph: 0.4, cap: seam }), T: GdtR = [w * 0.74 - tw - 0.4, w * 0.74 - 0.4, -K.d * 0.56 - 0.6, 0.35], top = y1 + up * fh, z = gdtBlock(K, [0, w, -K.d, -K.d * 0.56 - 0.02], y1, up, fh, pale, gdtBands(K, { ...slim, pc: dark, m: 1.1 }), { l: y1, r: y1, ph: 0.8, cap: K.accent, seed: 11 });
    gdtMass(K, T, y1, up + 1, fh, K.accent, gdtLamp(K, seam), { l: y + 0.4, r: y1, seed: 30 }); gdtPlate(K, [[T[0] - 0.4, top + fh + 0.3], [T[1] + 0.4, top + fh + 0.3]], T[2] - 0.3, T[3] + 0.3, 0.29, seam); gdtMast(K, w * 0.88, -K.d * 0.75, z + 0.02, 7, 0.16, dark);
  } else if (kind === 4) {
    const S = 5, q = Math.min(3.2, w * 0.17), P: GdtPt[] = Array.from({ length: S + 1 }, (_, i) => { const u = i / S; return [w * u, -q * (1 - (2 * u - 1) ** 2) - 0.01]; }), y = gdtFold(K, P, -K.d, y1 + 0.012, up, fh, c, { edge: two, eo: 0.12, sill: 1.2, head: 0.5, pane: 1.9 }), C: GdtR = [w * 0.4, w * 0.6, -d * 0.8, -d * 0.4]; gdtPent(K, C, y + 0.01, 3.6, K.accent); const t = w / 2, r = Math.min(w * 0.38, d * 0.42); gdtRings(F, t, -d * 0.52, [[r, y + 1.6], [r, y + 1.95], [0, y + 2.25]], () => seam, 10); gdtRings(F, t, -d * 0.52, [[0, y + 1.6], [r, y + 1.61]], () => shade(seam, 0.7), 10); gdtFine(s, () => gdtEach(5, (i) => { const a = Math.PI * (i + 0.5) / 5, u = t + Math.cos(a) * r * 0.85, e = -d * 0.52 + Math.sin(a) * r * 0.85; gdtBox(F, [u - 0.08, u + 0.08, e - 0.08, e + 0.08], y, y + 1.62, dark, "flr"); }));
  } else if (kind === 5) {
    const y = gdtMass(K, A, y1, up - 1, fh, pale, (W, y0, n, h, col, seed) => { gdtBands(K, { sill: 0.9, head: 0.4, m: 0.4 })(W, y0, n, h, col, seed); if (!gdtFull(K, W)) return; const k = sbRound(W.L / 2.1, 3, 13), hue = [K.accent, c, two, c], o = Math.min(0.6, W.high - 0.05); for (let i = 0; i <= k; i++) { const t = 0.62 + (W.L - 1.24) * i / k; gdtPost(W, t - 0.26, t + 0.26, o, y0, y0 + n * h, hue[i % 4]); } }), B: GdtR = [0, w, -K.d + 0.3, -1.6], z = gdtMass(K, B, y + 0.02, 1, fh, dark, gdtBands(K, { sill: 0.2, head: 0.1, m: 0.3 }), { seed: 30 }); gdtLid(F, [0, w, -1.6, 0], y + 0.021, K.stone);
    const E = gdtFit(K, [-0.6, w + 0.6, -K.d, 0.6]), k = sbRound(w / 4, 3, 9); gdtLid(F, B, z, seam); gdtSolid(K, gdtUnder(gdtTeeth(E[0], E[1], z + 0.35, 1.5, k), 0.05, w - 0.05, 0.24, z + 0.01), z, -K.d + 0.4, -1.7, { c: seam, end: GDT_PANE }); gdtPlate(K, gdtTeeth(E[0], E[1], z + 0.35, 1.5, k), E[2], E[3], 0.22, seam); gdtFine(s, () => { for (let i = 0; i <= k; i++) { const t = E[0] + (E[1] - E[0]) * i / k; if (t > 0.1 && t < w - 0.1) gdtBox(F, [t - 0.08, t + 0.08, -0.4, -0.24], y + 0.02, z + 0.14, seam, "flr"); } });
  } else {
    const ns = up > 5 ? [Math.floor(up / 3), Math.floor((up + 1) / 3), Math.floor((up + 2) / 3)] : [Math.ceil(up / 2), Math.floor(up / 2)], x = Math.min(w * 0.2, 5), hue = [c, two, pale]; let y = y1; const dir = M(5) < 0.5 ? 0 : 1; gdtLid(F, A, y1 + 0.007, K.roof);
    ns.forEach((n, i) => { const l = (i + dir) % 2 ? x : 0.04, r = (i + dir) % 2 ? w - 0.04 : w - x, o = [0, Math.min(0.7, F.high - 0.05), -0.5][i], P: GdtR = [l, r, -K.d + 0.3 * i, o], g = 0.5; gdtBox(F, [Math.max(l, x) + 0.3, Math.min(r, w - x) - 0.3, -K.d + 1.2, -1.3], y + 0.01, y + g, dark, "fblr"); const z = gdtBlock(K, P, y + g, n, fh, hue[i], gdtBands(K, { ...slim, m: 0.75, tone: i === 1 ? c : two, check: i === 2 }), { l: y1, r: y1, seed: i * 11, ph: 0.35, cap: seam }); gdtLid(F, P, y + g, shade(hue[i], 0.5), -1); const S = gdtSide(K, P, 0); gdtFine(s, () => { for (const [a, e] of [[0.06, 0.55], [S.L - 0.55, S.L - 0.06]]) sbQ(S, a, e, 0.2, y + g + 0.3, z - 0.2, seam); for (const v of [y + g + 0.02, z - 0.2]) sbBar(S, 0.06, S.L - 0.06, v, v + 0.3, 0.24, seam, 0, "ftu"); }); y = z; });
  }
};

// ---- 1962 to 1990: braces ---------------------------------------------------------------------------------------------
// The brace is the building. Its model picks a leaning shaft with great crosses and two antennas; a net of diamonds under a cut-stone crown; two braced towers that carry a truss; three tubes of three heights; a cross
// that runs on into an open frame above the roof; a wedge of a roof over arrows of steel; or a base with a pyramid whose tip is bare frame.
export const gdtBraced: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = b.mat === "glass" ? shade(K.wall, 0.72) : K.wall, up = b.floors - 1, fh = Math.min(3.3 + 0.1 * M(2), 60 / up), A: GdtR = [0, w, -K.d, 0], br = gdtGrey(K.trim) > 105 ? K.trim : lerpColor(0xe8e2d0, K.accent, M(9) < 0.4 ? 0.75 : 0.1), dark = lerpColor(c, 0x26303a, 0.62), warm = lerpColor(K.accent, 0xf0c860, 0.3), H = up * fh;
  const y1 = gdtGround(K, { gh: 4.8, c: dark, pc: br, pw: 0.5, band: M(3) < 0.5 ? dark : c, line: br, sill: 0.2 }), skin = gdtBands(K, { sill: 0.6, head: 0.35, m: 0.25, pane: 2.4 }), x = gdtClamp(w * 0.045, 0.5, 0.95);
  // The front and the sides on a street of a plan, as sheets.
  const sheets = (P: GdtR, ya: number, yb: number) => [0, 1, 2].filter((q) => !q || (K.fl[q - 1] === "street" && (q === 1 ? P[0] < 0.02 : P[1] > w - 0.02))).map((q) => { const S = gdtSide(K, P, q); return gdtUpright(S, 0, S.L, ya, yb); }), belt = (P: GdtR, y: number, h: number, col: number) => { for (const q of [0, 1, 2]) if (!q || K.fl[q - 1] === "street") { const S = gdtSide(K, P, q); sbQ(S, 0.02, S.L - 0.02, 0.05, y, y + h, col); } };
  if (kind === 0) {
    const e = 0.17 * w, g = [0, 1].map((k) => (K.fl[k] === "party" ? 0.06 : 0)), P: GdtR = [g[0], w - g[1], -K.d, -0.03], B: GdtR = [e, w - e, -K.d + d * 0.16, -d * 0.16], y = y1 + H, S = gdtShaft(K, P, y1 + 0.01, B, y, up, c), n = Math.max(2, Math.min(5, Math.round(H / Math.max(w * 0.85, 9)))); gdtCrosses(S[0], n, x, 0.22, br); for (const k of [0, 1]) if (K.fl[k] === "street") gdtCrosses(S[k + 1], n, x, 0.22, br); else gdtFine(s, () => gdtCrosses(S[k + 1], n, x, 0.22, br));
    gdtBox(F, gdtGrow(B, -0.5), y + 0.02, y + 2.6, dark); gdtFine(s, () => { const E = gdtGrow(B, 0.1); gdtFrus(F, E, y - 0.35, E, y + 0.35, br); }); const m = (B[0] + B[1]) / 2, o = (B[2] + B[3]) / 2, r = (B[1] - B[0]) * 0.25; for (const k of [-1, 1]) gdtMast(K, m + k * r, o, y + 2.6, 9 + 5 * M(4 + k), 0.3, br);
  } else if (kind === 1) {
    const n = up - 1, y = gdtMass(K, A, y1, n, fh, c, skin), k = sbRound(w / 8.5, 1, 4), T = sheets(A, y1, y); T.forEach((S) => { const a = S === T[0] ? k : sbRound(S.L / 8.5, 1, 2), m = Math.max(1, Math.round(n * fh / (S.L / a * 1.6))); gdtEach(m, (j) => gdtEach(a, (i) => { const [u0, u1, v0, v1] = [i / a, (i + 1) / a, j / m, (j + 1) / m], um = (u0 + u1) / 2, vm = (v0 + v1) / 2; for (const [p, q, r, t, z] of [[um, v0, u1, vm, 0.2], [u1, vm, um, v1, 0.24], [um, v1, u0, vm, 0.2], [u0, vm, um, v0, 0.24]]) gdtBrace(S, p, q, r, t, x * 0.72, z, br); })); });
    const g = [0, 1].map((q) => (K.fl[q] === "party" ? 0.02 : 0)), P: GdtR = [g[0], w - g[1], -K.d + 0.02, -0.02], B: GdtR = [Math.min(3.4, w * 0.2), w - Math.min(3.4, w * 0.2), -K.d + 3.4, -3.4], z = y + fh * 1.5; gdtFrus(F, P, y + 0.02, B, z, c); gdtLid(F, B, z, dark); const Q = gdtSheet(F, [P[0], P[3], y + 0.02], [P[1], P[3], y + 0.02], [B[1], B[3], z], [B[0], B[3], z], [0, 1, 1]); gdtPatch(Q, 0.05, 0.95, 0.12, 0.9, 0.03, GDT_PANE, GDT_LAMP); gdtEach(k * 2 + 1, (i) => { const u = i / (k * 2); gdtFine(s, () => gdtBrace(Q, u, 0, u, 1, 0.2, 0.09, br)); }); belt(A, y - 0.35, 0.6, br); gdtMast(K, w / 2, -d / 2, z, 5, 0.18, br);
  } else if (kind === 2) {
    const g = gdtClamp(w * 0.2, 2.6, 6), n = Math.max(3, up - 2), P: GdtR = [0, g, -K.d, 0], Q: GdtR = [w - g, w, -K.d + 0.05, 0], C: GdtR = [g, w - g, -K.d + 0.4, -1.3], yc = gdtBlock(K, C, y1, n - 1, fh, dark, gdtBands(K, { sill: 0.4, head: 0.3, m: 0.15, pier: 3.4, pw: 0.12, po: 0.08, pc: br }), { ph: 0.4, cap: br }), top = y1 + H; gdtMass(K, P, y1, up, fh, c, gdtCoreSkin(K), { r: y1 }); gdtMass(K, Q, y1, up, fh, c, gdtCoreSkin(K), { l: y1 });
    // (`sink` keeps the undersides of the truss's chords clear of a crosspiece on the towers.)
    for (const R of [P, Q]) { const S = gdtSide(K, R, 0), U = gdtUpright(S, 0, S.L, y1, top), m = Math.max(3, Math.round(H / (g * 1.25))); gdtEach(m, (i) => { gdtBrace(U, 0, i / m, 0.5, (i + 1) / m, x * 0.75, 0.16, br); gdtBrace(U, 1, i / m, 0.5, (i + 1) / m, x * 0.75, 0.2, br); gdtFine(s, () => gdtBrace(U, 0, (i + 1) / m, 1, (i + 1) / m, x * 0.6, 0.24, br)); }); gdtBox(F, gdtGrow(R, -0.3), top, top + 1.1, dark); }
    const mt = Math.max(3, Math.round(H / (g * 1.25))), step = (H - x * 0.6 - 0.04) / mt, near = (v: number) => Math.abs(((v - 0.02) / step + 0.5) % 1 - 0.5) * step < 0.03, sink = [0, 0.08, 0.16, 0.24].find((e) => !near(H - fh * 1.05 - e) && !near(H - 0.42 - e)) ?? 0; gdtTruss(F, g - 0.6, w - g + 0.6, 0.42, top - fh * 1.05 - sink, fh * 1.05, Math.max(4, 2 * sbRound((w - 2 * g) / 6, 2, 5)), warm, 0.42); gdtBox(F, [g + 0.02, w - g - 0.02, -K.d + 0.6, -0.5], top - fh * 0.9, top - 0.1, c, "fbtu"); gdtFine(s, () => { gdtWarm(F, [g + 0.1, w - g - 0.1, -K.d + 1, -0.6], top - fh * 0.9 - 0.02); gdtRibbon(K, gdtSide(K, [g + 0.02, w - g - 0.02, -K.d + 0.6, -0.5], 0), 0.3, w - 2 * g - 0.4, 0.03, top - fh * 0.75, top - 0.5, 77, sbRound((w - 2 * g) / 2.4, 1)); }); if (yc > top) gdtMast(K, w / 2, -3, top, 4);
  } else if (kind === 3) {
    const o = Mi(4, 3), hs = [[1, 0.72, 0.46], [0.68, 1, 0.5], [0.46, 0.74, 1]][o].map((u) => Math.max(2, Math.round(up * u))), xs = [0, w * 0.34, w * 0.67, w], tops = hs.map((n) => y1 + n * fh);
    gdtEach(3, (i) => { const P: GdtR = [xs[i], xs[i + 1], -K.d + 0.06 * i, [0, -0.35, -0.1][i]], lo = i && tops[i - 1] < tops[i] ? tops[i - 1] : undefined, ro = i < 2 && tops[i + 1] < tops[i] ? tops[i + 1] : undefined, z = gdtBlock(K, P, y1, hs[i], fh, i === 1 ? shade(c, 1.07) : c, gdtBands(K, { sill: 0.6, head: 0.35, m: 0.3, pier: 2.4, pw: 0.22, po: 0.12, pc: shade(c, 1.15) }), { l: lo, r: ro, seed: i * 9, ph: 0.6, cap: br }); const S = gdtSide(K, P, 0), h = fh * 1.6, m = hs[i] > 8 ? 2 : 1; gdtEach(m, (j) => { const v = z - h - j * (z - y1) / m; sbQ(S, 0.06, S.L - 0.06, 0.15, v, v + h, dark); const U = gdtSheet(S, [0, 0.15, v], [S.L, 0.15, v], [S.L, 0.15, v + h], [0, 0.15, v + h], [0, 1, 0]); gdtCrosses(U, 1, 0.34, 0.08, br, 0, 1, sbRound(S.L / 6, 1, 2)); }); });
    const i = hs.indexOf(Math.max(...hs)), m = (xs[i] + xs[i + 1]) / 2; for (const k of [-1, 1]) gdtMast(K, m + k * w * 0.07, -d * 0.45, tops[i] + 0.02, 8 + 4 * M(7 + k), 0.24, 0xe8e4d8);
  } else if (kind === 4) {
    const n = up - 1, y = gdtBlock(K, A, y1, n, fh, c, skin, { ph: 0.4, cap: br }), h = fh * 2.2, T = sheets(A, y1, y), m = H > w * 2.2 ? 2 : 1; T.forEach((S) => gdtCrosses(S, m, x * 1.25, 0.3, br)); const o = Math.min(0.42, F.high - 0.1), t0 = 0.5, t1 = w - 0.5, v = y + h; for (const e of [o - 0.08, -K.d + 0.95]) { gdtBar(F, [t0, y - 0.6], [t0, v], e, 0.8, br); gdtBar(F, [t1, y - 0.6], [t1, v], e, 0.8, br); gdtBar(F, [t0 - 0.4, v], [t1 + 0.4, v], e + 0.04, 0.8, br, 0.8, true); }
    gdtBar(F, [t0, y + 0.3], [t1, v - 0.3], o - 0.16, 0.5, warm, 0.36); gdtBar(F, [t0, v - 0.3], [t1, y + 0.3], o - 0.22, 0.5, warm, 0.36); for (const t of [t0, t1]) gdtBeam(F, [t, o - 0.5, v - 0.02], [t, -K.d + 0.9, v - 0.02], 0.5, br); const B: GdtR = [w * 0.24, w * 0.76, -d * 0.8, -d * 0.3]; gdtMass(K, B, y + 0.03, 1, fh * 1.2, dark, (W, a, k, g) => { sbQ(W, 0, W.L, 0, a, a + k * g, dark); sbQ(W, 0.3, W.L - 0.3, 0.03, a + 0.5, a + g - 0.5, GDT_PANE, GDT_LAMP); }, { l: y, r: y }); gdtLid(F, B, y + 0.04 + fh * 1.2, K.roof);
  } else if (kind === 5) {
    const h = Math.min(w * 0.7, 15), n = Math.max(3, up - Math.floor(h / fh * 0.5)), y = gdtMass(K, A, y1, n, fh, c, skin), P: GdtPt[] = [[0.03, y + h], [w * 0.1, y + h], [w - 0.03, y + 0.9]]; gdtSolid(K, P, y + 0.005, -K.d + 0.02, -0.02, { c: br, end: c }); const S = gdtSheet(F, [0.03, -K.d + 0.02, y + h], [0.03, -0.02, y + h], [w, -0.02, y + 0.9], [w, -K.d, y + 0.9], [1, 0, 1]);
    gdtFine(s, () => { for (let i = 1; i < 6; i++) gdtBrace(S, 0, i / 6, 1, i / 6, 0.18, 0.06, dark); }); const rows = Math.floor(h / fh); gdtEach(rows, (i) => { const v = y + 0.5 + i * fh, t = w - 0.03 - (w * 0.9 - 0.03) * (v + fh * 0.75 - y - 0.9) / (h - 0.9) - 0.5; if (t > 2) gdtRibbon(K, F, 0.4, t, 0.01, v + 0.2, v + fh * 0.7, 60 + i, sbRound(t / 2.4, 1), i); });
    sheets(A, y1, y).forEach((U) => { const m = Math.max(2, Math.round(n * fh / (U.L * 0.6))); gdtEach(m, (i) => { gdtBrace(U, 0, (i + 1) / m, 0.5, i / m, x, 0.2, br); gdtBrace(U, 1, (i + 1) / m, 0.5, i / m, x, 0.25, br); }); gdtBrace(U, 0.5, 0, 0.5, 1, x * 0.9, 0.3, br); });
  } else {
    const n = Math.max(2, Math.round(up * 0.36)), y = gdtBlock(K, A, y1, n, fh, c, skin, { ph: 0.5, cap: br }), x0 = Math.min(1.4, w * 0.06), P: GdtR = [x0, w - x0, -K.d + 0.6, -1.4], m = w / 2, r = w * 0.2, o = -d * 0.5, B: GdtR = [m - r, m + r, o - d * 0.14, o + d * 0.14], z = y1 + H, S = gdtShaft(K, P, y + 0.03, B, z, up - n, c, 5); sheets(A, y1, y).forEach((U) => gdtCrosses(U, 1, x, 0.2, br, 0, 1, sbRound(U.L / 9, 1, 4))); gdtCrosses(S[0], 2, x * 0.85, 0.2, br);
    const tip = z + r * 2.4; for (const t of [B[0], B[1]]) for (const e of [B[2], B[3]]) gdtBeam(F, [t, e, z], [m + Math.sign(t - m) * 0.2, o + Math.sign(e - o) * 0.2, tip], 0.42, br, true); const G = gdtScale(B, 0.55); gdtFine(s, () => { gdtFrus(F, G, z + r * 1.05, G, z + r * 1.05 + 0.35, br); gdtLid(F, G, z + r * 1.05 + 0.35, br); gdtLid(F, G, z + r * 1.05, shade(br, 0.6), -1); const L = gdtScale(B, 0.4); gdtFrus(F, L, z + 0.02, gdtScale(B, 0.25), z + r, warm); gdtLid(F, gdtScale(B, 0.25), z + r, warm); }); gdtMast(K, m, o, tip - 0.3, 6, 0.22, br);
  }
};

// ---- 1966 to 1996: weathering steel -----------------------------------------------------------------------------------
// Steel left to rust, in deep relief. Its model picks an open storey cut through the middle; a slab cut off on a long slope with a slot of light in it; piers that run on into an open crown; twins joined by bridges;
// terraces that climb to one side; a deep grid between two drums; or a plain wall with great round windows.
export const gdtRusted: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), up = b.floors - 1, fh = 3.35 + 0.12 * M(2), A: GdtR = [0, w, -K.d, 0], c = lerpColor(GDT_RUST, b.wall, 0.3), deep = shade(c, 0.84), light = shade(c, 1.24), dark = 0x2e2a28, pale = lerpColor(0xd8ccb4, K.accent, 0.2);
  const y1 = gdtGround(K, { gh: 4.8, c: deep, pc: c, pw: 0.7, pitch: 4.2, line: light, sill: 0.3 }), grid = (po: number, pier = 3.6): GdtSkin => gdtBands(K, { sill: 0.7, head: 0.5, m: 0.35, pier, pw: 0.5, po, pc: c, slab: light, so: po * 0.7, sh: 0.5, keep: up < 11, pane: 3.6 }), roof = { ph: 0.8, cap: light };
  if (kind === 0) {
    const n = Math.max(1, Math.round((up - 1) * 0.42)), y = gdtMass(K, A, y1, n, fh, deep, grid(0.5)), B: GdtR = [w * 0.12, w * 0.88, -K.d + 0.5, -2.8], z = y + fh * 1.15; gdtLid(F, A, y + 0.02, K.stone); gdtMass(K, B, y + 0.03, 1, fh * 1.15 - 0.03, dark, (W, a, k, g) => { sbQ(W, 0, W.L, 0, a, a + k * g, dark); sbQ(W, 0.25, W.L - 0.25, 0.03, a + 0.2, a + g - 0.3, GDT_PANE, GDT_LAMP); }, { l: y, r: y });
    const k = sbRound(w / 6, 2, 6); for (let i = 0; i <= k; i++) { const t = 0.55 + (w - 1.1) * i / k; for (const o of i % k ? [-0.4] : [-0.4, -K.d + 1]) gdtBox(F, [t - 0.3, t + 0.3, o - 0.6, o], y + 0.02, z, c, "flrb"); } gdtLid(F, A, z - 0.002, deep, -1); gdtFine(s, () => { gdtWarm(F, [0.3, w - 0.3, -2.7, -0.3], z - 0.03); sbQ(F, 0.9, w - 0.9, -0.2, y + 0.85, y + 1, light); }); const v = gdtMass(K, A, z, up - 1 - n, fh, deep, grid(0.5), { seed: 20 }), E = gdtFit(K, [-0.5, w + 0.5, -K.d, 0.7]); gdtBox(F, E, v, v + 1.6, c, "fblrt"); gdtFine(s, () => gdtLid(F, E, v, dark, -1)); gdtPent(K, [w * 0.3, w * 0.6, -d * 0.75, -d * 0.4], v + 1.6, 2, deep);
  } else if (kind === 1) {
    const n = Math.max(2, Math.round(up * 0.45)), y = gdtMass(K, A, y1, n, fh, c, gdtBands(K, { sill: 0.8, head: 0.6, m: w * 0.09, pane: 3 })), h = (up - n) * fh + 1.5, t0 = Math.min(3.4, w * 0.18), at = (v: number) => t0 + (w - 0.05 - t0) * (1 - (v - 0.8) / (h - 0.8)); gdtSolid(K, [[0.03, y + h], [t0, y + h], [w - 0.03, y + 0.8]], y + 0.004, -K.d + 0.02, -0.02, { c: deep, end: c }); gdtEach(up - n, (i) => { const v = i * fh, t = at(v + fh * 0.85 + 0.6) - 1.5; if (t > 2.4) gdtRibbon(K, F, w * 0.09, t, 0.01, y + v + 0.8, y + v + fh - 0.6, 40 + i, sbRound(t / 3, 1), i); });
    const L = Math.hypot(w - t0, h - 0.8), nx = (h - 0.8) / L, ny = (w - t0) / L, g = 0.7; for (const [k, e, col, tag] of [[0.35, 0.05, GDT_AMBER, GDT_SHINE], [0, 0.17, light, -1]] as const) { const z = k ? g : 0.3; gdtQuad(F, [t0 - nx * k, e, y + h - ny * k - 0.02], [w - 0.06 - nx * k, e, y + 0.82 - ny * k], [w - 0.06 - nx * z, e, y + 0.82 - ny * z], [t0 - nx * z, e, y + h - ny * z - 0.02], [0, 1, 0], col, tag); } gdtBox(F, [t0 * 0.2, t0 * 0.8, -d * 0.6, -d * 0.3], y + h, y + h + 2.4, deep);
  } else if (kind === 2) {
    const n = up - 1, y = gdtBlock(K, A, y1, n, fh, deep, grid(0.55, 4), { ph: 0.4, cap: light }), h = fh * 2 + 0.6, k = sbRound((w - 0.7) / 4, 1, 9), o = Math.min(0.55, F.high - 0.05); for (const [e, f] of [[o - 0.03, 1], [-K.d + 0.75, 0]]) { for (let i = 0; i <= k; i++) { const t = gdtClamp(0.35 + (w - 0.7) * i / k, 0.4, w - 0.4); if (f || i % 2 === 0) gdtBox(F, [t - 0.23, t + 0.23, e - 0.5, e], y - 0.3, y + h, c, f ? "flrb" : "fb"); } gdtBox(F, [0.08, w - 0.08, e - 0.56, e + 0.06], y + h, y + h + 0.8, light, "fblrtu"); }
    for (const t of [0.4, w - 0.4]) gdtBox(F, [t - 0.25, t + 0.25, -K.d + 0.85, o - 0.62], y + h + 0.05, y + h + 0.72, c, "lrtu"); const B: GdtR = [w * 0.2, w * 0.8, -d * 0.8, -d * 0.26]; gdtMass(K, B, y + 0.03, 1, fh * 1.4, dark, (W, a, m, g) => { sbQ(W, 0, W.L, 0, a, a + m * g, dark); sbQ(W, 0.25, W.L - 0.25, 0.03, a + 0.6, a + g - 0.5, GDT_PANE, GDT_LAMP); }, { l: y, r: y }); gdtLid(F, B, y + 0.04 + fh * 1.4, deep);
  } else if (kind === 3) {
    const g = w * 0.36, dn = Math.max(1, Math.round(up * 0.2)), hi = M(5) < 0.5, n0 = hi ? up : up - dn, n1 = hi ? up - dn : up, P: GdtR = [0, g, -K.d, 0], Q: GdtR = [w - g, w, -K.d + 0.05, 0], low = gdtBlock(K, [g, w - g, -K.d + 0.4, -d * 0.3], y1, 1, fh, dark, gdtBands(K, { sill: 0.3, head: 0.3 }), { ph: 0.3 }), y = gdtBlock(K, P, y1, n0, fh, deep, grid(0.42, 3.2), { ...roof, r: y1 }), z = gdtBlock(K, Q, y1, n1, fh, deep, grid(0.42, 3.2), { ...roof, l: y1, seed: 13 }); const m = Math.min(n0, n1), at = m > 6 ? [Math.round(m * 0.45), m - 2] : m > 3 ? [m - 2] : [m - 1];
    at.forEach((f, i) => { const v = y1 + f * fh, B: GdtR = [g + 0.01, w - g - 0.01, -d * 0.52, -d * 0.52 + 3.4 + 3 * i]; if (v < low + 0.4) return; gdtBox(F, B, v, v + fh, pale, "fbtu"); const S = gdtSide(K, B, 0); sbQ(S, 0.1, S.L - 0.1, 0.03, v + 0.5, v + fh - 0.4, GDT_PANE, GDT_LAMP); gdtFine(s, () => gdtTruss(F, B[0] + 0.05, B[1] - 0.05, B[3] + 0.3, v + 0.1, fh - 0.2, 2 * sbRound(S.L / 5, 1, 4), c, 0.24)); }); gdtPent(K, [g * 0.25, g * 0.75, -d * 0.7, -d * 0.4], y + 0.02, 2.6, c); if (z > y1) gdtPent(K, [w - g * 0.75, w - g * 0.25, -d * 0.65, -d * 0.35], z + 0.02, 2, c);
  } else if (kind === 4) {
    const k = w < 17 ? 3 : 4, st = Math.max(1, Math.floor(up * 0.72 / (k - 1))), xs = [0, ...Array.from({ length: k }, (_, i) => w * (0.34 + 0.66 * i / (k - 1)))].slice(0, k + 1), ns = Array.from({ length: k }, (_, i) => Math.max(1, up - st * i)), tops = ns.map((n) => y1 + n * fh);
    gdtEach(k, (i) => { const P: GdtR = [xs[i], xs[i + 1], -K.d + 0.05 * i, -0.24 * i], y = gdtMass(K, P, y1, ns[i], fh, i % 2 ? deep : shade(deep, 1.12), grid(0.34, 3.2), { r: tops[i + 1], seed: i * 8 }), S = gdtSide(K, P, 0); if (!i) { gdtFlat(K, P, y, 1.1, c, light); gdtBox(F, [xs[1] * 0.25, xs[1] * 0.75, -d * 0.7, -d * 0.4], y + 0.02, y + 3.4, c); return; } gdtFlat(K, P, y, 1, c, light); gdtFine(s, () => { gdtBox(F, [P[0] + 0.4, P[1] - 0.5, P[3] - 1.3, P[3] - 0.35], y + 0.02, y + 1.5, 0x5f7a4a, "fblrt"); sbQ(S, 0.1, S.L - 0.1, 0.05, y - 0.42, y - 0.12, GDT_AMBER, GDT_SHINE); }); });
  } else if (kind === 5) {
    const r = gdtClamp(w * 0.16, 1.9, 3.6), r2 = r * 0.72, n = up, y = gdtBlock(K, [0, w, -K.d, -r * 0.55], y1, n - 1, fh, deep, gdtPast(K, gdtBands(K, { sill: 0.7, head: 0.5, m: 0.4, pier: 3.4, pw: 0.45, po: 0.4, pc: c, slab: light, so: 0.28, sh: 0.4, keep: up < 11 }), [[gdtSet(K, 0, r) + r, gdtSet(K, 1, r2) - r2]], [0.03, 0.03]), roof), o = -r * 0.55 + 0.1; gdtLid(F, [0, w, -r * 0.55, 0], y1 + 0.012, K.stone); const t = gdtSet(K, 0, r), q = gdtSet(K, 1, r2), a = gdtDrum(K, t, Math.min(o, -r * 0.95), r, y1 + 0.02, n + 1, fh, c, { strip: false, blank: true }), e = Math.min(o, -r2 * 0.95), z = gdtDrum(K, q, e, r2, y1 + 0.02, Math.max(2, n - 2), fh, light, { blank: true });
    const oo = Math.min(o, -r * 0.95); gdtRings(F, t, oo, [[r * 0.8, a + 0.02], [r * 0.8, a + 1.5]], () => GDT_PANE, 10, () => true); gdtRings(F, t, oo, [[0, a + 1.5], [r * 1.04, a + 1.5], [r * 1.04, a + 2.1], [0, a + 2.5]], () => deep, 10); gdtRings(F, q, e, [[r2 * 0.7, z + 0.02], [r2 * 0.7, z + 0.8], [0, z + 1.1]], () => deep, 10); for (const [m, f, x, v] of [[t, oo, r, a], [q, e, r2, z]]) { const u = f + x * Math.cos(Math.PI / 10); sbQ(F, m - 0.3, m + 0.3, u + 0.03, y1 + 1, v - 1, GDT_PANE, GDT_LAMP); } if (y < y1) gdtMast(K, t, o, a, 3);
  } else {
    const n = up, y = gdtMass(K, A, y1, n, fh, c, (W, a, m, g, col, seed) => {
      sbQ(W, 0, W.L, 0, a, a + m * g, col); const k = sbRound(W.L / 8.5, 1, 4), p = W.L / k, r = Math.min(p * 0.38, 3.6, m * g * 0.26), rows = gdtClamp(Math.floor(m * g / (r * 2.6)), 1, 4), h = m * g / rows;
      gdtEach(rows, (j) => gdtEach(k, (i) => { const t = p * (i + 0.5), v = a + h * (j + 0.5); gdtDisc(W, t, 0.03, v, r, GDT_PANE, K.M(60 + j * 7 + i + seed) < 0.6 ? GDT_LAMP : -1, 8); gdtFine(s, () => { gdtEach(8, (z) => { const P = (u: number, q: number, e: number): SbP3 => { const f = Math.PI * 2 * (u + 0.5) / 8; return [t + Math.cos(f) * q, e, v + Math.sin(f) * q]; }; sbSlope(W, P(z, r, 0.26), P(z + 1, r, 0.26), P(z + 1, r * 1.14, 0.26), P(z, r * 1.14, 0.26), [0, 1, 0], light); }); sbQ(W, t - r * 0.94, t + r * 0.94, 0.06, v - 0.09, v + 0.09, dark); sbQ(W, t - 0.09, t + 0.09, 0.08, v - r * 0.94, v + r * 0.94, dark); }); }));
    }); const e = [0.03, w * 0.34, w * 0.67, w - 0.03]; gdtSolid(K, [[e[0], y + 0.6], [e[1], y + 3], [e[1] + 0.01, y + 0.6], [e[2], y + 3], [e[2] + 0.01, y + 0.6], [e[3], y + 3]], y + 0.004, -K.d + 0.02, -0.02, { c: deep, end: c }); for (const t of [e[1], e[2], e[3]]) gdtBox(F, [t - w * 0.05 - 0.4, t - w * 0.05 + 0.1, -d * 0.6, -d * 0.5], y + 1.8, y + 4.4, dark);
  }
};

// ---- 1990 to 2023: hung towers ----------------------------------------------------------------------------------------
// Floors hung from masts, frames and cables. Its model picks two masts with a sweeping cable; three pods round a core with a fan of stays; a stack that twists as it climbs; two halves split by a blade of light; a
// leaning crystal; a tall open frame with rooms in it; a sail; or a slab hung from a truss over a garden.
export const gdtHung: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 8), up = b.floors - 1, fh = Math.min(3.3 + 0.1 * M(2), 60 / up), A: GdtR = [0, w, -K.d, 0], c = K.wall, bold = gdtGrey(K.accent) > 60 ? K.accent : 0xd8632f, st = gdtGrey(K.trim) > 60 ? K.trim : K.steel, dark = lerpColor(c, 0x2a343c, 0.7), H = up * fh, hi = F.high - 0.06;
  const y1 = gdtGround(K, { gh: 4.8, c: dark, pc: st, pw: 0.32, band: M(3) < 0.4 ? bold : dark, line: st, sill: 0.1 }), glass = (m = 0.15, edge = st): GdtSkin => gdtBands(K, { sill: 0.4, head: 0.22, m, pane: 1.7, slab: edge, so: 0.1, sh: 0.26 }), cap = { ph: 0.35, cap: st };
  if (kind === 0) {
    const n = Math.max(3, up - 1), y = gdtBlock(K, A, y1, n, fh, c, glass(), cap), o = Math.min(0.62, hi), belts = Math.max(1, Math.round(n / 5)), e = o - 0.55, v = y + 6 + w * 0.16, k = 8, dip = y + 1.4, t0 = w * 0.14, t1 = w * 0.86, C = (i: number): GdtPt => { const u = i / k; return [t0 + (t1 - t0) * u, dip + (v - 0.6 - dip) * (2 * u - 1) ** 2]; };
    for (const t of [t0, t1]) { gdtBox(F, [t - 0.36, t + 0.36, e, o], y1 + 0.05, v, st, "flrt"); gdtBox(F, [t - 0.36, t + 0.36, e, o], y, v, st, "b"); gdtFine(s, () => { gdtLid(F, [t - 0.36, t + 0.36, 0.012, o], y1 + 0.05, shade(st, 0.5), -1); }); gdtBeam(F, [t, e + 0.1, v - 0.8], [t, -K.d + 1, y + 0.3], 0.2, bold); }
    gdtEach(belts, (i) => gdtBox(F, [0.07, w - 0.07, 0.02, o - 0.34], y1 + n * fh * (i + 0.55) / belts, y1 + n * fh * (i + 0.55) / belts + 1, bold, "ftu")); gdtRun(F, Array.from({ length: k + 1 }, (_, i) => C(i)), o - 0.14, 0.32, bold); gdtBar(F, [t0, v - 0.7], [0.2, y + 0.4], o - 0.18, 0.2, bold); gdtBar(F, [t1, v - 0.7], [w - 0.2, y + 0.4], o - 0.18, 0.2, bold); gdtFine(s, () => { for (let i = 1; i < k; i++) { const p = C(i); gdtBar(F, [p[0], y1 + fh], [p[0], p[1]], o - 0.3, 0.09, bold); } }); gdtPent(K, [w * 0.35, w * 0.65, -d * 0.8, -d * 0.45], y + 0.02, 2.6, dark);
  } else if (kind === 1) {
    const x = gdtClamp(w * 0.12, 1.4, 2.6), m = w * (M(5) < 0.5 ? 0.5 : 0.36), k = up > 8 ? 3 : 2, ns = Array.from({ length: k }, (_, i) => Math.max(1, Math.floor((up - 1 + i) / k))), C: GdtR = [m - x, m + x, -d * 0.7, -1.2], top = y1 + H + 2 + w * 0.32; gdtLid(F, A, y1 + 0.008, K.roof); let y = y1; const roofs: number[] = [];
    ns.forEach((n, i) => { const g = i ? 1.5 : 0.05, l = [0, 0.05, 0.1][i] * w, P: GdtR = [i ? l + 0.02 : 0, i ? w - l - 0.02 : w, -K.d + 0.2 * i, i === 1 ? Math.min(0.5, hi) : 0]; if (i) gdtBox(F, [w * 0.12, w * 0.88, -K.d + 1, -1.6], y, y + g, GDT_PANE, "fb"); const z = gdtBlock(K, P, y + g, n, fh, i % 2 ? shade(c, 1.1) : c, glass(0.2, i % 2 ? bold : st), { ...cap, l: y1, r: y1, seed: i * 9 }); if (i) gdtLid(F, P, y + g, bold, -1); y = z + 0.03; roofs.push(z); });
    gdtMass(K, C, y, Math.max(1, Math.round((top - y) / fh)), (top - y) / Math.max(1, Math.round((top - y) / fh)), bold, gdtPlain, { l: y, r: y }); gdtLid(F, C, top, shade(bold, 0.8)); for (const [i, t] of [[k - 1, 0.13], [k - 1, 0.3], [k - 1, 0.7], [k - 1, 0.87]]) { const q = w * t; if (Math.abs(q - m) > x + 0.3) gdtBeam(F, [q, -1, roofs[i] + 0.2], [m + Math.sign(q - m) * x * 0.7, -1.7, top - (Math.abs(t - 0.5) > 0.3 ? 0.4 : 2)], 0.2, st); } gdtMast(K, m, -d * 0.4, top, 5, 0.2, st);
  } else if (kind === 2) {
    const k = gdtClamp(Math.round(up / 2), 3, 7), dir = M(5) < 0.5 ? 1 : -1; let y = y1 + 0.02, f = 0; gdtEach(k, (i) => { const n = Math.floor(up * (i + 1) / k) - f; f += n; const u = i / (k - 1), a = Math.sin((u - 0.5) * 2.4) * dir, z = 3.3, e = 0.5 + 0.05 * i, l = -z * 0.62 + a * z, r = -z * 0.62 - a * z, P: GdtPt[] = [[e + (a > 0 ? 0 : 0.7 * -a), Math.min(l, hi - 0.1)], [w - e - (a > 0 ? 0.7 * a : 0), Math.min(r, hi - 0.1)]]; gdtFold(K, P, -K.d + 0.3 + 0.06 * i, y, n, fh, i % 2 ? shade(c, 1.12) : c, { sill: 0.4, head: 0.25, pane: 1.7, seed: i * 7, under: true, edge: st, eo: 0.09 }); y += n * fh + 0.02; });
    const m = w / 2; gdtPent(K, [m - w * 0.16, m + w * 0.16, -d * 0.75, -d * 0.4], y, 2.6, bold); gdtMast(K, m, -d * 0.55, y + 2.6, 6, 0.18, st);
  } else if (kind === 3) {
    const x = w * (0.4 + 0.16 * M(5)), g = gdtClamp(w * 0.045, 0.5, 1.1), dn = Math.max(1, Math.round(up * 0.24)), P: GdtR = [0, x - g, -K.d, 0], Q: GdtR = [x + g, w, -K.d + 0.05, 0], n0 = up - 1, n1 = Math.max(2, up - 1 - dn), y = gdtMass(K, P, y1, n0, fh, c, glass(), { r: y1 }), z = gdtMass(K, Q, y1, n1, fh, shade(c, 0.82), glass(0.15, bold), { l: y1, seed: 15 }), a = Math.min(5, (x - g) * 0.6), e = Math.min(5, (w - x - g) * 0.6);
    gdtSolid(K, [[0.03, y + 0.5], [x - g - 0.03, y + a + 0.5]], y + 0.004, -K.d + 0.02, -0.02, { c: K.roof, end: c }); gdtSolid(K, [[x + g + 0.03, z + e + 0.5], [w - 0.03, z + 0.5]], z + 0.004, -K.d + 0.07, -0.02, { c: K.roof, end: shade(c, 0.82) }); const B: GdtR = [x - g + 0.01, x + g - 0.01, -K.d + 0.4, -0.9], top = y + a - 0.6; gdtBox(F, B, y1 + 0.02, top, dark, "brt"); sbQ(F, B[0], B[1], B[3], y1 + 0.02, top, GDT_AMBER, GDT_SHINE); gdtFine(s, () => { const k = Math.round((top - y1) / fh); for (let i = 1; i < k; i++) sbQ(F, B[0], B[1], B[3] + 0.03, y1 + i * fh - 0.08, y1 + i * fh + 0.08, dark); }); gdtMast(K, x, -2.4, top, 6, 0.2, st);
  } else if (kind === 4) {
    const g = [0, 1].map((k) => (K.fl[k] === "party" ? 0.06 : 0)), n = Math.max(1, Math.round(up * 0.55)), P: GdtR = [g[0], w - g[1], -K.d, -0.03], B: GdtR = [w * 0.04 + 0.1, w * 0.72, -K.d + 1.2, -2.6], y = y1 + n * fh, S = gdtShaft(K, P, y1 + 0.01, B, y, n, c), T: GdtR = [w * 0.22, w * 0.36, -d * 0.62, -d * 0.45], z = y1 + H + 5, U = gdtShaft(K, B, y + 0.001, T, z, up - n + 1, shade(c, 1.12), 9);
    const edge = (p: SbP3, q: SbP3) => gdtBeam(F, p, q, 0.34, st); edge([P[0] + 0.12, P[3], y1 + 0.02], [B[0], B[3], y]); edge([P[1] - 0.12, P[3], y1 + 0.02], [B[1], B[3], y]); edge([B[0], B[3], y], [T[0], T[3], z]); edge([B[1], B[3], y], [T[1], T[3], z]); edge([P[0] + 0.3, P[3] + 0.04, y1 + 0.3], [B[1], B[3] + 0.02, y]); edge([B[0], B[3] + 0.02, y], [T[1], T[3], z]); if (S && U) gdtMast(K, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2, z, 6, 0.2, st);
  } else if (kind === 5) {
    const h = H + 2.4, W: GdtR = [0.1, w - 0.1, -K.d + 0.2, -0.1], k = w > 20 ? 3 : 2, lv = gdtClamp(Math.floor(up / 2), 2, k > 2 ? 3 : 4), rings = Array.from({ length: lv }, (_, i) => h * (i + 1) / lv), p = (w - 0.2 - 0.6) / k; gdtFrame(K, W, y1 + 0.012, h, 0.6, bold, rings, k); const hue = [c, st, shade(c, 0.75)];
    gdtEach(lv, (j) => gdtEach(k, (i) => { if ((i + j) % 2 && M(20 + j * 3 + i) < 0.75 && lv * k > 3) return; const a = 0.7 + p * i + 0.15, z = a + p - 0.9, v = y1 + (j ? h * j / lv + 0.03 : 0.03), t = h / lv - 0.9, P: GdtR = [a, z, -K.d + 1, j % 2 ? -0.75 : Math.min(0.5, hi)], col = hue[(i + j * 2) % 3]; gdtMass(K, P, v, sbRound(t / 3.6, 1), t / sbRound(t / 3.6, 1), col, gdtBands(K, { sill: 0.45, head: 0.35, m: 0.35, pane: 1.7 }), { l: y1, r: y1, seed: i * 5 + j * 11 }); gdtLid(F, P, v + t, shade(col, 0.8)); if (P[3] > 0) gdtFine(s, () => gdtLid(F, P, v + 0.004, shade(col, 0.5), -1)); }));
    gdtFine(s, () => gdtEach(lv - 1, (j) => { const v = y1 + h * (j + 1) / lv; gdtLid(F, gdtGrow(W, -0.7), v - 0.2, K.stone); gdtLid(F, gdtGrow(W, -0.7), v - 0.26, GDT_AMBER, -1); })); gdtMast(K, 0.4, -0.4, y1 + h, 7, 0.22, st);
  } else if (kind === 6) {
    const n = up, X = (v: number) => w * 0.2 + (w * 0.8 - 0.03) * Math.sqrt(Math.max(0, 1 - (v / 1.02) ** 2.2)), S = 9, h = H + 1.5, P: GdtPt[] = [[0.03, y1 + h], ...Array.from({ length: S + 1 }, (_, i): GdtPt => { const v = 1 - i / S; return [X(v), y1 + h * v]; }).map(([t, y], i): GdtPt => [t + i * 0.002, i === S ? y1 + 0.3 : y])]; P[P.length - 1] = [w - 0.03, y1 + 0.3]; gdtSolid(K, P, y1 + 0.008, -K.d + 0.02, -0.02, { c: st, end: c });
    gdtEach(n, (f) => { const v = y1 + f * fh, t = X((v + fh - y1) / h) - 0.8; if (t > 1.4) { gdtRibbon(K, F, 0.3, t, 0.012, v + 0.4, v + fh - 0.25, f * 4, sbRound(t / 1.8, 1), f); gdtFine(s, () => sbQ(F, 0.1, t + 0.3, 0.06, v + fh - 0.16, v + fh + 0.06, st)); } }); if (K.fl[0] === "street") { const W = gdtSide(K, [0.03, w, -K.d, 0], 1); gdtEach(n, (f) => gdtRibbon(K, W, 0.3, W.L - 0.4, 0.03, y1 + f * fh + 0.4, y1 + (f + 1) * fh - 0.25, f * 4 + 60, sbRound(W.L / 1.8, 1), f)); }
    const o = Math.min(0.5, hi), t = Math.min(1.4, w * 0.07), Q = P.slice(1), top = y1 + h + 7; gdtBox(F, [t, t + 0.7, -0.6, o], y1 + 0.05, top, bold, "fblrt"); gdtRun(F, Q, o - 0.12, 0.4, bold); gdtEach(4, (i) => { const q = Q[1 + i * 2]; gdtBar(F, [t + 0.6, top - 0.6 - i * 0.5], [q[0], q[1]], o - 0.2 - 0.03 * i, 0.16, st, 0.1); });
  } else {
    const g = gdtClamp(w * 0.16, 2, 4.6), gap = up > 9 ? 2 : 1, n = Math.max(1, up - gap - 1), top = y1 + H, P: GdtR = [0, g, -K.d, -0.25], Q: GdtR = [w - g, w, -K.d + 0.05, -0.25], y = y1 + gap * fh, B: GdtR = [g, w - g, -K.d + 0.6, Math.min(0.4, hi)]; gdtMass(K, P, y1, up, fh, dark, gdtCoreSkin(K), { r: y1 }); gdtMass(K, Q, y1, up, fh, dark, gdtCoreSkin(K), { l: y1 }); for (const R of [P, Q]) gdtLid(F, R, top, K.roof); gdtMass(K, B, y, n, fh, c, glass(0.2), { l: 999, r: 999 }); gdtLid(F, B, y + 0.001, bold, -1); gdtLid(F, B, y + n * fh, K.roof);
    gdtFine(s, () => { gdtWarm(F, [g + 0.2, w - g - 0.2, -d * 0.7, 0], y - 0.03); gdtEach(sbRound((w - 2 * g) / 3, 2, 6), (i) => { const t = g + 1 + i * 3; if (t < w - g - 1) gdtRings(F, t, -2 - (i % 2) * 2, [[0.1, y1 + 0.02], [0.9, y1 + 1], [0.6, y1 + 1.9], [0, y1 + 2.3]], () => 0x5f8a4a, 6); }); }); const th = fh * 1.25, e = Math.min(0.6, hi); for (const o of [e, -K.d + 0.8]) gdtTruss(F, 0.1, w - 0.1, o, top - fh + 0.3, th, Math.max(4, 2 * sbRound(w / 6.5, 2, 6)), bold, 0.46);
    gdtFine(s, () => { const k = sbRound((w - 2 * g) / 4, 2, 7); for (let i = 1; i < k; i++) gdtBar(F, [g + (w - 2 * g) * i / k, y + 0.1], [g + (w - 2 * g) * i / k, top - fh + 0.4], e - 0.02, 0.12, st, 0.1); });
  }
};

// ---- 1908 to 1962: hotels ---------------------------------------------------------------------------------------------
// Its model picks galleries of fire stairs down the front; a round corner under a ring of steel; two wings round a court with a bare sign frame across them; a streamlined slab of balconies; a roof garden between
// two turrets; or a slim tower over a vaulted ballroom. No letters hang on their frames.
export const gdtHotel: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 6), c = K.wall, up = b.floors - 1, fh = 3.25 + 0.12 * M(2), A: GdtR = [0, w, -K.d, 0], trim = gdtGrey(K.trim) > 120 ? K.trim : K.pale, iron = gdtGrey(K.trim) < 120 ? K.trim : 0x34444c, base = M(3) < 0.5 ? K.stone : shade(c, 0.8), copper = lerpColor(K.roof, 0x6fa394, 0.5);
  const y1 = gdtGround(K, { gh: 4.7, c: base, pw: 0.6, pitch: 3.8, line: trim }), walls = (pitch = 2.9, belt = true): GdtSkin => (W, y0, n, h, col, seed) => { const k = gdtFull(K, W) ? sbRound(W.L / pitch, 1, 12) : sbRound(W.L / 5, 1, 3), p = W.L / k; sbQ(W, 0, W.L, 0, y0, y0 + n * h, col); gdtEach(k, (i) => { const x = Math.min(1.6, p * 0.7), t = p * (i + 0.5); sbQ(W, t - x / 2, t + x / 2, 0.026, y0, y0 + n * h, col, GDT_SASH[0], K.cell + i + seed + GDT_SASH[1] / 128, (GDT_SASH[2] - GDT_SASH[1]) / 128, 0, n); }); if (belt && gdtFull(K, W)) gdtFine(s, () => { for (let f = 1; f < n; f++) sbQ(W, 0.03, W.L - 0.03, 0.07, y0 + f * h - 0.1, y0 + f * h + 0.1, trim); }); };
  if (kind === 0) {
    const y = gdtBlock(K, A, y1, up, fh, c, walls(), { ph: 1, cap: trim }), g = Math.min(w * 0.46, 7.5), k = w > 26 && up < 7 ? 2 : 1, o = Math.min(0.8, F.high - 0.05); gdtCornice(K, A, y + 0.95, 0.9, 0.6, trim, 1.6); gdtEach(k, (q) => { const m = w * (q + 0.5) / k, t0 = m - g / 2, t1 = m + g / 2; for (let f = 0; f < up; f++) { const v = y1 + f * fh + 0.35; gdtBox(F, [t0, t1, 0.06, o], v - 0.14, v, iron, "f"); sbQ(F, t0, t1, o - 0.03, v + 0.85, v + 0.97, iron); gdtFine(s, () => { gdtBox(F, [t0, t1, 0.06, o], v - 0.14, v, iron, "lrtu"); for (let i = 0; i <= 4; i++) { const t = t0 + 0.04 + (g - 0.08) * i / 4; sbQ(F, t - 0.035, t + 0.035, o - 0.045, v, v + 0.86, iron); } }); if (f < up - 1) { const u = f % 2 ? [t1 - 1, t0 + 1] : [t0 + 1, t1 - 1]; gdtBar(F, [u[0], v + 0.05], [u[1], v + fh - 0.2], o - 0.2, 0.3, iron, 0.3); } } });
    gdtSign(K, w * 0.16, w * 0.84, -1.2, y + 0.02, 4.4, iron); gdtFine(s, () => sbQ(F, w * 0.18, w * 0.82, -1.0, y + 0.4, y + 0.62, GDT_AMBER, GDT_SHINE));
  } else if (kind === 1) {
    const r = gdtClamp(w * 0.2, 2.6, 4.4), t = gdtSet(K, 0, r), o = F.high - 0.02 - r * 1.035, n = up, y = gdtBlock(K, [r, w, -K.d, 0], y1, n - 1, fh, c, gdtPast(K, walls(), [[t + gdtChord(r, o) - r, w - r]]), { l: 999, ph: 0.9, cap: trim }), Z: GdtR = [K.fl[0] === "party" ? 0 : 0.05, r, -K.d + 0.05, o]; gdtBlock(K, Z, y1, n - 1, fh, c, walls(), { ph: 0.7, cap: trim, seed: 20 }); gdtLid(F, [0, r, o, 0], y1 + 0.011, K.stone); gdtCornice(K, [r, w, -K.d, 0], y + 0.86, 0.8, 0.5, trim, 1.7, t - r * 0.55, "r"); gdtRings(F, t, o, [[r, y1 + 0.02], [r, y1 + 0.52]], () => trim, 8); const z = gdtDrum(K, t, o, r, y1 + 0.52, n, fh, shade(c, 1.05), { strip: true, edge: trim, N: 8, low: n - 1 });
    gdtRings(F, t, o, [[0, z - 0.3], [r * 1.12, z - 0.3], [r * 1.12, z + 0.25], [r * 0.8, z + 0.3]], () => trim, 8); gdtRings(F, t, o, [[r * 0.72, z + 0.02], [r * 0.72, z + 2.6]], () => GDT_PANE, 8, () => true); gdtRings(F, t, o, [[0, z + 2.6], [r * 0.95, z + 2.6], [r * 0.95, z + 3], [r * 0.5, z + 4.1], [0, z + 4.6]], (j) => (j > 1 ? copper : trim), 8); const v = z + 4.4; for (const h of [1, 2.6]) { const ring = () => gdtRings(F, t, o, [[r * 0.9, v + h], [r * 0.9, v + h + 0.3], [r * 0.88, v + h + 0.3], [r * 0.88, v + h]], () => iron, 8); if (h > 2) ring(); else gdtFine(s, ring); } gdtEach(5, (i) => { const a = Math.PI * 2 * (i + 0.5) / 5, u = t + Math.cos(a) * r * 0.82, e = o + Math.sin(a) * r * 0.82; gdtBeam(F, [u, e, z + 2.9], [u, e, v + 2.8], 0.14, iron); });
  } else if (kind === 2) {
    const g = w * 0.35, P: GdtR = [0, g, -K.d, 0], Q: GdtR = [w - g, w, -K.d + 0.05, 0], C: GdtR = [g, w - g, -K.d + 0.1, -d * 0.36], n = up; gdtBlock(K, C, y1, n, fh, shade(c, 1.06), walls(2.4), { ph: 0.8, cap: trim, seed: 9 }); const y = gdtBlock(K, P, y1, n, fh, c, walls(), { r: y1, ph: 1, cap: trim }); gdtBlock(K, Q, y1, n, fh, c, walls(), { l: y1, ph: 1, cap: trim, seed: 18 }); for (const R of [P, Q]) { gdtCornice(K, R, y + 0.95, 0.8, 0.55, trim, 1.6); const T = gdtGrow(R, -Math.min(0.9, g * 0.15)); gdtBox(F, [T[0], T[1], -T[1] + T[0] - 0.9, -0.9], y + 0.02, y + 1.8, trim, "fblr"); gdtFrus(F, [T[0] - 0.2, T[1] + 0.2, -T[1] + T[0] - 1.1, -0.7], y + 1.8, [(T[0] + T[1]) / 2 - 0.1, (T[0] + T[1]) / 2 + 0.1, -(T[1] - T[0]) / 2 - 1, -(T[1] - T[0]) / 2 - 0.8], y + 1.8 + g * 0.42, copper); gdtLid(F, [(T[0] + T[1]) / 2 - 0.1, (T[0] + T[1]) / 2 + 0.1, -(T[1] - T[0]) / 2 - 1, -(T[1] - T[0]) / 2 - 0.8], y + 1.8 + g * 0.42, copper); }
    gdtTruss(F, g - 0.3, w - g + 0.3, -0.5, y1 + fh * 0.2 + 0.5, 1.1, 4, iron, 0.2); gdtSign(K, g - 0.2, w - g + 0.2, -d * 0.36 - 0.7, y + 0.05, 4.8, iron);
  } else if (kind === 3) {
    const r = Math.min(3.6, w * 0.24, d * 0.3), arc = (x: number, k: number): GdtPt[] => [0, 1, 2, 3].map((i) => { const a = Math.PI / 2 * i / 3; return [x + k * (r - Math.cos(a) * r), -r + Math.sin(a) * r]; }), e0 = K.fl[0] === "party" ? 0.03 : 0, P = [...arc(e0, 1), ...arc(w - (K.fl[1] === "party" ? 0.03 : 0), -1).reverse()], y = gdtFold(K, P, -K.d, y1 + 0.01, up, fh, c, { edge: trim, eo: 0.1, sill: 1, head: 0.5, pane: 2.6 }), o = Math.min(0.75, F.high - 0.08), T: GdtR = [w * 0.6, w * 0.6 + 1.1, -4, Math.min(0.78, F.high - 0.05)];
    const a0 = r + 0.4, a1 = w * 0.6 - 0.35; if (a1 - a0 > 1.5) for (let f = 0; f < up; f++) { const v = y1 + f * fh + 0.42; gdtBox(F, [a0, a1, 0.13, o], v - 0.18, v + 0.7, trim, "f"); gdtFine(s, () => { gdtBox(F, [a0, a1, 0.13, o], v - 0.18, v + 0.7, trim, "lru"); gdtLid(F, [a0, a1, 0.13, o], v + 0.7, shade(trim, 0.7)); sbQ(F, a0, a1, o - 0.04, v + 0.92, v + 1, iron); }); } gdtBox(F, T, y1 + 0.05, y + 7, K.accent, "fblrt"); gdtFine(s, () => { gdtLid(F, [T[0], T[1], 0.02, T[3]], y1 + 0.05, shade(K.accent, 0.5), -1); gdtEach(4, (i) => gdtRings(F, w * 0.6 + 0.55, T[3] - 0.02, [[0, y + 5.8 - i * 1.3], [0.3, y + 6 - i * 1.3], [0, y + 6.2 - i * 1.3]], () => 0xffe8b0, 6, () => true)); });
    const Q: GdtR = [w * 0.6 + 1.6, w - r * 0.7, -K.d + 1.5, -r * 0.8]; if (Q[1] - Q[0] > 2) gdtBlock(K, Q, y + 0.02, 1, fh, trim, gdtBands(K, { sill: 0.7, m: 0.3 }), { l: y, r: y, ph: 0.3, cap: K.accent }); gdtPlate(K, [[r * 0.5 + 0.2, y + 0.26], [w * 0.6 - 0.3, y + 0.26]], -K.d * 0.6, -0.5, 0.25, trim);
  } else if (kind === 4) {
    const x = gdtClamp(w * 0.2, 3, 5), n = up - 1, a = gdtEdge(K), e = gdtEdge(K, 1), y = gdtBlock(K, A, y1, n, fh, c, gdtPast(K, walls(), [[a + x, w - e - x]], [x, x + 0.05]), { ph: 0.6, cap: trim }), o = 0.32; for (const [i, T] of [[a, a + x, -x, o], [w - e - x, w - e, -x - 0.05, o]].entries()) { const P = T as unknown as GdtR, z = gdtMass(K, P, y1, up + 1, fh, shade(c, 1.06), walls(2.4), { l: i ? y : y1, r: i ? y1 : y, seed: 30 + i * 5 }), E = gdtFit(K, gdtGrow(P, 0.55), i * 0.03); gdtFrus(F, E, z, E, z + 0.35, trim); gdtFine(s, () => gdtLid(F, E, z, shade(trim, 0.55), -1)); gdtFrus(F, E, z + 0.35, gdtScale(E, 0.2), z + 0.35 + x * (0.5 + 0.35 * M(5)), copper); gdtLid(F, gdtScale(E, 0.2), z + 0.35 + x * (0.5 + 0.35 * M(5)), copper); }
    const B: GdtR = [a + x + 0.6, w - e - x - 0.6, -K.d * 0.62, -0.9]; if (B[1] - B[0] > 1.5) { const h = 3, k = sbRound((B[1] - B[0]) / 3, 1, 6); gdtFrame(K, B, y + 0.02, h, 0.24, trim, [h], k); const rails = sbRound((B[1] - B[0]) / 1.6, 2, 8); gdtFine(s, () => { gdtEach(rails, (i) => { const t = B[0] + (B[1] - B[0]) * (i + 0.5) / rails; gdtBox(F, [t - 0.07, t + 0.07, B[2] - 0.3, B[3] + 0.35], y + h + 0.03, y + h + 0.2, trim, "flrtu"); }); gdtEach(k, (i) => { const t = B[0] + (B[1] - B[0]) * (i + 0.5) / k; gdtBox(F, [t - 0.7, t + 0.7, B[3] - 0.9, B[3] - 0.3], y + 0.03, y + 0.95, i % 2 ? 0x5f7f4a : K.accent, "fblrt"); sbQ(F, t - 0.9, t + 0.9, B[3] - 0.13, y + h - 0.7, y + h - 0.52, GDT_AMBER, GDT_SHINE); }); }); gdtSign(K, B[0], B[1], -d * 0.68, y + 0.02, 6.4, iron); }
  } else {
    const x = gdtClamp(w * 0.36, 4.4, 9), n = Math.max(1, Math.min(2, up - 3)), y = gdtMass(K, [x, w, -K.d + 0.05, 0], y1, n, fh, shade(c, 0.9), gdtFins(K, { pitch: 3.2, pw: 0.5, po: 0.16, pc: trim, win: GDT_ROUND })), z = gdtBlock(K, [0, x, -K.d, 0], y1, up, fh, c, walls(), { r: y + 1.5, ph: 1, cap: trim }), h = Math.min((w - x) * 0.42, 5); gdtCornice(K, [0, x, -K.d, 0], z + 0.95, 1, 0.6, trim, 1.5);
    const P = gdtArc(x + 0.04, w - 0.04, y + 0.3, h, 8); gdtSolid(K, P, y + 0.004, -K.d + 0.08, -0.03, { c: copper, end: trim }); const m = (x + w) / 2, r = (w - x) / 2 - 0.7, k = 6; if (r > 0.8) { gdtEach(k, (i) => { const p = Math.PI * i / k, q = Math.PI * (i + 1) / k; gdtTri(F, [m, 0.01, y + 0.6], [m - Math.cos(p) * r, 0.01, y + 0.6 + Math.sin(p) * (h - 0.9)], [m - Math.cos(q) * r, 0.01, y + 0.6 + Math.sin(q) * (h - 0.9)], [0, 1, 0], GDT_PANE, GDT_LAMP); }); gdtFine(s, () => { for (const u of [-0.5, 0, 0.5]) sbQ(F, m + u * r - 0.07, m + u * r + 0.07, 0.04, y + 0.6, y + 0.6 + (h - 0.9) * Math.sqrt(1 - u * u) - 0.05, trim); }); }
    const t = x / 2, o = -Math.min(d * 0.3, 4), q = Math.min(1.9, x * 0.3); gdtEach(4, (i) => { const a = Math.PI / 4 + Math.PI / 2 * i, u = t + Math.cos(a) * q * 1.5, e = o + Math.sin(a) * q * 1.5; gdtBeam(F, [u, e, z + 0.02], [t + Math.cos(a) * q * 0.5, o + Math.sin(a) * q * 0.5, z + 4.6], 0.2, iron); }); gdtRings(F, t, o, [[0, z + 3.7], [q * 0.8, z + 3.7 + q * 0.35], [q, z + 3.7 + q], [q * 0.8, z + 3.7 + q * 1.65], [0, z + 3.7 + q * 2]], () => K.accent, 10); gdtFine(s, () => gdtRings(F, t, o, [[q * 0.9, z + 3.55 + q], [q * 1.22, z + 3.55 + q], [q * 1.22, z + 3.85 + q], [q * 0.9, z + 3.85 + q]], () => GDT_AMBER, 10, () => true));
  }
};

// ---- 1900 to 1988: halls ------------------------------------------------------------------------------------------------
// The union's hall, schools, a library and a clinic. Its model picks a bowstring roof with its end to the street; a clock pylon beside low wings; three vaults in a row; a hall hung from trusses over its roof; a
// stepped civic front between pylons; a folded roof on slanting legs; or a round reading room under a saucer of a dome.
export const gdtHall: SbDraw = (b, _g, s, rnd) => {
  const K = gdtStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(1, 7), c = K.wall, up = Math.max(1, b.floors - 1), fh = 3.6 + 0.2 * M(2), A: GdtR = [0, w, -K.d, 0], trim = gdtGrey(K.trim) > 120 ? K.trim : K.pale, st = K.steel, roof = lerpColor(K.roof, 0x7a9a98, M(4) < 0.5 ? 0.45 : 0);
  const y1 = gdtGround(K, { c: kind === 2 || kind === 5 ? K.stone : shade(c, 0.86), pc: trim, pw: 0.5, pitch: 3.6, line: trim }), bays = gdtBands(K, { pier: 3.4, pw: 0.45, po: 0.18, pc: trim, sill: 0.8, head: 0.5, pane: 1.7 }), tall = (pitch = 3.4): GdtSkin => (W, y0, n, h, col, seed) => { if (!gdtFull(K, W)) { bays(W, y0, n, h, col, seed); return; } const k = sbRound(W.L / pitch, 2, 9), p = W.L / k; sbQ(W, 0, W.L, 0, y0, y0 + n * h, col); gdtEach(k, (i) => { const a = p * i + p * 0.2, z = p * (i + 1) - p * 0.2; sbQ(W, a, z, 0.03, y0 + 0.6, y0 + n * h - 0.6, GDT_PANE, K.M(50 + i + seed) < 0.75 ? GDT_LAMP : -1); gdtFine(s, () => { sbQ(W, (a + z) / 2 - 0.05, (a + z) / 2 + 0.05, 0.06, y0 + 0.6, y0 + n * h - 0.6, st); for (let j = 1; j < n * 2; j++) sbQ(W, a, z, 0.075, y0 + 0.6 + (n * h - 1.2) * j / (n * 2) - 0.05, y0 + 0.6 + (n * h - 1.2) * j / (n * 2) + 0.05, st); }); }); };
  // A sheet of lit glass under an outline whose places are drawn in about their middle by `x`, on a face at o.
  const lit = (P: GdtPt[], o: number, y: number, x: number) => { const m = (P[0][0] + P[P.length - 1][0]) / 2, r = (P[P.length - 1][0] - P[0][0]) / 2, top = Math.max(...P.map((p) => p[1])), I = P.map(([t, v]): GdtPt => [m + (t - m) * (1 - x / r), y + (v - y) * (1 - x / (top - y))]); for (let i = 0; i + 1 < I.length; i++) { const [p, q] = [I[i], I[i + 1]]; if (Math.abs(p[1] - y) + Math.abs(q[1] - y) > 0.02) gdtTri(F, [m, o, y], [p[0], o, p[1]], [q[0], o, q[1]], [0, 1, 0], GDT_PANE, GDT_LAMP); } return { m, r: r - x, h: (top - y) * (1 - x / (top - y)) }; };
  if (kind === 0) {
    const g = w > 22 ? w * 0.62 : w, t0 = w - g > 1 ? (M(5) < 0.5 ? 0 : w - g) : 0, t1 = w - g > 1 ? t0 + g : w, h = Math.min(g * 0.26, 5.6), y = gdtMass(K, [t0, t1, -K.d, 0], y1, up, fh, c, tall(), { l: t0 > 0 ? y1 : undefined, r: t1 < w ? y1 : undefined }), P = gdtArc(t0 + 0.04, t1 - 0.04, y + 0.5, h, 9); if (w - g > 1) gdtBlock(K, t0 > 0 ? [0, t0, -K.d + 0.05, -0.5] : [t1, w, -K.d + 0.05, -0.5], y1, Math.max(1, up - 1), fh, shade(c, 0.88), bays, { ph: 0.7, cap: trim, seed: 9 });
    gdtSolid(K, P, y + 0.004, -K.d + 0.03, -0.03, { c: roof, end: c }); const E = gdtArc(t0 + 0.07, t1 - 0.07, y + 0.62, h + 0.35, 9), o = Math.min(0.5, F.high - 0.05); gdtRun(F, E, o, 0.36, trim, 0.5); const I = lit(P, 0.0, y + 0.75, 1.1); gdtFine(s, () => { gdtBar(F, [t0 + 0.2, y + 0.42], [t1 - 0.2, y + 0.42], o - 0.05, 0.34, trim, 0.4); const k = 2 * sbRound(I.r / 1.8, 2, 4); gdtEach(k, (i) => { const p = -1 + 2 * i / k, q = -1 + 2 * (i + 1) / k, v = (u: number, j: number) => (j % 2 ? y + 0.6 + (h + 0.1) * Math.sqrt(Math.max(0, 1 - u * u)) : y + 0.62); gdtBar(F, [I.m + p * I.r, v(p, i)], [I.m + q * I.r, v(q, i + 1)], o - 0.14 - 0.03 * (i % 2), 0.22, st, 0.16); }); });
  } else if (kind === 1) {
    const x = gdtClamp(w * 0.2, 3, 4.6), t = K.fl[0] === "street" ? 0 : w * (M(5) < 0.5 ? 0.16 : 0.62), l = Math.max(0.12, t), T: GdtR = [l, l + x, -x, 0.4], y = gdtBlock(K, A, y1, up, fh, c, gdtPast(K, bays, [[0, l], [l + x, w]], [l < 0.9 ? 0.03 : 0, 0]), { ph: 0.6, cap: trim }), z = y1 + (up + 2) * fh + 1.5; gdtBox(F, T, y1 + 0.02, z, trim, "fblr"); gdtFine(s, () => gdtLid(F, [T[0], T[1], 0.012, T[3]], y1 + 0.02, shade(trim, 0.5), -1)); const S = gdtSide(K, T, 0), m = l + x / 2; gdtClock(S, x / 2, z - x * 0.62, x * 0.32, st, 0.01); gdtFine(s, () => { for (const u of [0.28, 0.5, 0.72]) sbQ(S, x * u - 0.12, x * u + 0.12, 0.05, y1 + 0.8, z - x * 1.2, st); });
    for (const q of [1, 2]) { const W = gdtSide(K, T, q); if (K.fl[q - 1] === "street" || q === 2) gdtClock(W, x / 2, z - x * 0.62, x * 0.32, st, 0.01); } const B = gdtFit(K, gdtGrow(T, 0.3)); gdtBox(F, B, z, z + 0.5, st, "fblr"); gdtLid(F, B, z + 0.5, st); gdtFine(s, () => gdtLid(F, B, z, shade(st, 0.5), -1)); gdtBox(F, gdtScale(T, 0.6), z + 0.5, z + 1.9, K.accent); gdtMast(K, m, -x / 2 + 0.2, z + 1.9, 5, 0.15, st);
    const a = l + x < w * 0.6 ? l + x + 0.8 : 0.6, e = l + x < w * 0.6 ? w - 0.6 : l - 0.8; if (e - a > 3) { const n = sbRound((e - a) / 5, 1, 5), p = (e - a) / n; gdtEach(n, (i) => gdtSolid(K, [[a + p * i + 0.2, y + 0.7], [a + p * i + 0.6, y + 2.3], [a + p * (i + 1) - 0.4, y + 0.7]], y + 0.02, -K.d + 1, -1.2, { c: roof, end: shade(c, 0.9) })); }
  } else if (kind === 2) {
    const k = w < 17 ? 2 : 3, p = w / k, h = Math.min(p * 0.42, 4), y = gdtMass(K, A, y1, up, fh, c, tall(p / 2)), o = Math.min(0.62, F.high - 0.05); gdtEach(k, (i) => { const P = gdtArc(p * i + 0.05, p * (i + 1) - 0.05, y + 0.25, h, 6); gdtSolid(K, P, y + 0.004, -K.d + 0.03, -0.05, { c: roof, end: c }); gdtRun(F, P.map(([t, v]): GdtPt => [t, v + 0.12]), o, 0.3, trim, 0.62); const I = lit(P, -0.02, y + 0.45, 0.65); gdtFine(s, () => { for (const u of [-0.5, 0, 0.5]) sbQ(F, I.m + u * I.r - 0.06, I.m + u * I.r + 0.06, 0.02, y + 0.45, y + 0.45 + I.h * Math.sqrt(1 - u * u) - 0.04, st); }); });
    for (let i = 0; i <= k; i++) { const t = gdtClamp(p * i, 0.36, w - 0.36); gdtBox(F, [t - 0.27, t + 0.27, 0.05, o - 0.06], y1 + 0.03, y + 0.42, trim, "flrt"); }
  } else if (kind === 3) {
    const n = up, B: GdtR = [0, w, -K.d, -0.5], y = gdtBlock(K, B, y1, n, fh, c, tall(4), { ph: 0.4, cap: st }), k = 3, h = Math.min(3.6, 2 + w * 0.06), bars = Math.max(4, 2 * sbRound(w / 6, 2, 6)), o = Math.min(0.5, F.high - 0.05); gdtLid(F, [0, w, -0.5, 0], y1 + 0.011, K.stone); gdtEach(k, (i) => { const e = i ? -K.d + 0.8 + (k - 1 - i) * (d - 2) / k : o, v = y + 0.9; const go = () => gdtTruss(F, 0.12, w - 0.12, e, v, h, bars, st, i ? 0.3 : 0.4); if (i < 1) go(); else gdtFine(s, () => { go(); for (const t of [0.42, w - 0.42]) gdtBox(F, [t - 0.14, t + 0.14, e - 0.29, e - 0.01], y + 0.02, v + 0.02, st, "fblr"); }); });
    for (const t of [0.42, w - 0.42]) gdtBox(F, [t - 0.28, t + 0.28, o - 0.56, o - 0.05], y1 + 0.03, y + 0.92 + h, st, "flrbt"); gdtFine(s, () => { gdtEach(bars / 2 - 1, (i) => { const t = 0.12 + (w - 0.24) * (i + 1) / (bars / 2); gdtBar(F, [t, y1 + 0.5], [t, y + 1], o - 0.1, 0.14, st, 0.12); }); sbQ(gdtSide(K, B, 0), 0.8, w - 0.8, 0.05, y - 0.38, y - 0.16, GDT_AMBER, GDT_SHINE); }); if (w > 16) gdtSolid(K, [[w * 0.36, y + 0.5], [w * 0.38, y + 2.2], [w * 0.62, y + 2.2], [w * 0.64, y + 0.5]], y + 0.03, -K.d + 2, -2.4, { c: roof, end: K.accent });
  } else if (kind === 4) {
    const x = gdtClamp(w * 0.3, 4, 9), m = w / 2, y = gdtBlock(K, A, y1, up, fh, c, gdtPast(K, gdtFins(K, { pitch: 2.6, pw: 0.7, po: 0.24, pc: trim }), [[0, m - x - 1.3], [m + x + 1.3, w]]), { ph: 0.7, cap: st }), P: GdtR = [m - x, m + x, -d * 0.7, Math.min(0.42, F.high - 0.1)], z = y + 1.9, S = gdtSide(K, P, 0); gdtBox(F, P, y1 + 0.02, z, shade(c, 1.08), "fblrt"); gdtFine(s, () => gdtLid(F, [P[0], P[1], 0.012, P[3]], y1 + 0.02, shade(c, 0.5), -1)); const k = 5, p = (S.L - 1.4) / k; gdtEach(k, (i) => { const a = 0.7 + p * i + p * 0.18, e = 0.7 + p * (i + 1) - p * 0.18; sbQ(S, a, e, 0.03, y1 + 0.7, z - 1.9, GDT_PANE, GDT_LAMP); gdtFine(s, () => { for (let j = 1; j < up * 2; j++) sbQ(S, a, e, 0.05, y1 + 0.7 + (z - y1 - 2.6) * j / (up * 2) - 0.05, y1 + 0.7 + (z - y1 - 2.6) * j / (up * 2) + 0.05, st); }); });
    let Q: GdtR = [m - x * 0.72, m + x * 0.72, -d * 0.64, -0.5], v = z; gdtEach(2, (i) => { gdtBox(F, Q, v + 0.01, v + 1.4, i ? trim : c, "fblrt"); v += 1.4; Q = [m - x * 0.44, m + x * 0.44, -d * 0.58, -1.2]; }); gdtSun(K, m, -1.6, v, x * 0.36, 0.7, trim, lerpColor(GDT_GOLD, K.accent, 0.3), 7); for (const q of [-1, 1]) { const t = m + q * (x + 0.75), g = 0.55; if (t - g > 0.1 && t + g < w - 0.1) { gdtBox(F, [t - g, t + g, -1.4, Math.min(0.66, F.high - 0.05)], y1 + 0.02, z + 1.6, trim, "fblrt"); gdtFlag(K, t, -0.4, z + 1.6, 5, K.accent); } }
  } else if (kind === 5) {
    const n = up, B: GdtR = [K.fl[0] === "party" ? 0 : 0.9, K.fl[1] === "party" ? w : w - 0.9, -K.d + 0.4, -1.5], y = gdtMass(K, B, y1, n, fh, c, tall(4), { l: y1, r: y1 }), k = sbRound(w / 5, 2, 6), h = 2.1, E = gdtFit(K, [-0.5, w + 0.5, -K.d, 0.72]), T = gdtTeeth(E[0], E[1], y + 0.25, h, k); gdtLid(F, [0, w, -1.5, 0], y1 + 0.011, K.stone); gdtLid(F, B, y + 0.002, trim); gdtSolid(K, gdtUnder(T, B[0] + 0.05, B[1] - 0.05, 0.28, y + 0.01), y + 0.003, B[2] + 0.1, B[3] - 0.05, { c: trim, end: GDT_PANE }); gdtPlate(K, T, E[2], E[3], 0.26, trim);
    gdtFine(s, () => { for (let i = 1; i < k; i++) { const t = E[0] + (E[1] - E[0]) * i / k; gdtWarm(F, [t - 0.1, t + 0.1, -1.4, -0.3], y - 0.02); } }); for (let i = 1; i < k; i++) { const t = E[0] + (E[1] - E[0]) * i / k; const p = (E[1] - E[0]) / k, u = Math.min(1.05, p * 0.3); for (const q of [-1, 1]) gdtBeam(F, [t + q * 0.1, -0.5, y1 + 0.02], [t + q * u, -0.5 + q * 0.06, y + 0.1 + h * u / (p / 2)], 0.24, st); }   // (each leg ends in the slope of roof over it)
  } else {
    const r = Math.min(w * 0.36, d * 0.46, 7), t = K.fl[0] === "street" || M(5) < 0.5 ? r + 0.25 : w - r - 0.25, o = -r - 0.05, left = t < w / 2, q = left ? t + r * 0.7 : 0, z = left ? w : t - r * 0.7, y = gdtBlock(K, [q, z, -K.d, -1], y1, up, fh, shade(c, 0.88), bays, { ph: 0.6, cap: trim, l: q > 0 ? 999 : undefined, r: z < w ? 999 : undefined }), v = gdtDrum(K, t, o, r, y1 + 0.02, up, fh + 0.35, c, { N: 12, strip: false, edge: trim }); gdtLid(F, [0, w, -1, 0], y1 + 0.011, K.stone);
    gdtRings(F, t, o, [[r * 1.1, v - 0.1], [r * 1.1, v + 0.45], [r * 0.86, v + 1.3], [r * 0.5, v + 2], [r * 0.24, v + 2.24]], (j) => (j ? roof : trim), 12); gdtFine(s, () => gdtRings(F, t, o, [[r * 0.9, v - 0.12], [r * 1.1, v - 0.1]], () => shade(trim, 0.6), 12)); gdtRings(F, t, o, [[r * 0.28, v + 2.12], [r * 0.28, v + 3.2]], () => GDT_PANE, 8, () => true); gdtRings(F, t, o, [[r * 0.36, v + 3.2], [r * 0.34, v + 3.45], [0, v + 4]], () => st, 8); gdtMast(K, t, o, v + 3.9, 3, 0.1, st); if (y > y1) gdtFlag(K, left ? w - 1.6 : 1.6, -1.6, y, 6, K.accent);
  }
};

// Its entrances: panelled doors at the back of a shallow recess or up a step or two for the old, glass ones for the new, and `walk` a door behind an open front.
const gdtDoors = (look: number, walk: number, stoop: number): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.recess, look, 0, 0.8], w: 4 }, { e: [ENTRY.flush, look], w: 3 }, ...(stoop ? [{ e: [ENTRY.stoop, look, 2, 0.4], w: stoop }] : []), ...(walk ? [{ e: [ENTRY.recess, look, 0, 1.9], w: walk }] : []),
];
export const GIRDERTOWER_TYPES: Record<string, BuildingType> = {
  skeletonblock: { draw: gdtSkeleton, years: [1899, 1928], width: [12, 42], depth: [13, 18], floors: [5, 12], mats: ["brick", "stone"], shop: "may", mid: true, entries: gdtDoors(5, 0, 2) },
  decosteel: { draw: gdtDeco, years: [1926, 1950], width: [12, 42], depth: [13, 18], floors: [6, 18], mats: ["metal", "stone"], shop: "may", mid: true, entries: gdtDoors(5, 1, 1) },
  enameloffice: { draw: gdtEnamel, years: [1946, 1972], width: [12, 42], depth: [13, 18], floors: [5, 16], mats: ["metal"], shop: "may", mid: true, entries: gdtDoors(4, 2, 0) },
  crossbrace: { draw: gdtBraced, years: [1962, 1990], width: [12, 42], depth: [13, 18], floors: [7, 20], mats: ["metal", "glass"], shop: "may", mid: true, entries: gdtDoors(4, 2, 0) },
  rusttower: { draw: gdtRusted, years: [1966, 1996], width: [12, 42], depth: [13, 18], floors: [5, 16], mats: ["metal"], shop: "may", mid: true, entries: gdtDoors(4, 2, 0) },
  hangtower: { draw: gdtHung, years: [1990, 2023], width: [12, 42], depth: [13, 18], floors: [6, 20], mats: ["glass", "metal"], shop: "may", mid: true, entries: gdtDoors(4, 2, 0) },
  steelhotel: { draw: gdtHotel, years: [1908, 1962], width: [13, 42], depth: [12, 18], floors: [5, 12], mats: ["brick", "metal"], shop: "may", mid: true, entries: gdtDoors(5, 1, 2) },
  unionhall: { draw: gdtHall, years: [1900, 1988], width: [13, 42], depth: [12, 18], floors: [2, 4], mats: ["brick", "metal"], shop: "may", mid: true, entries: gdtDoors(5, 1, 2) },
};
