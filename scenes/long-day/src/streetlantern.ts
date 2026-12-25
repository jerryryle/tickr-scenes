// The buildings of Lantern Street, the Chinatown of Metropolis Heights, on street fronts (streetbuild.ts).
//
// They are old walk-ups their owners have altered, the halls that family associations built, tea houses, restaurants, banks,
// food markets and the flats that came after 1986. Most are plain walls with one altered part. The pieces are
// streetblocks.ts's, on its faces (SbFace), and this file adds tiled eaves, hipped roofs, recessed balconies (a **well**
// is one stack of them, cut into the front) with their rails, and round and eight-sided windows.
//
// On a front the wall is at o = 0, window frames at 0.016, glass at 0.03 and what stands on the wall from 0.045. Signs, lanterns
// and awnings are the city's: a shop has a plain band over it for them.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { SbCrop, SbDraw, SbFace, SbFill, SbP3, SbRect } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { avBack, avLid } from "./streetavenues.ts";
import {
  SB_CASE, SB_DARK, SB_FOUR, SB_G, SB_GLASS, SB_IRON, SB_LOW, SB_METAL, SB_SASH, SB_STEEL, SB_THREE, SB_TWO, sbAdded, sbArch, sbBar, sbBase, sbBehind, sbBlock, sbBody,
  sbBrackets, sbCornice, sbEscape, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbPic, sbPlain, sbQ, sbReface, sbRoof, sbRoofTop, sbRound, sbSlope, sbStrip, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const LQ_GREEN = 0x4a7a5a, LQ_TEAL = 0x3d6c66;   // glazed roof tiles

// ---- a building's measures ------------------------------------------------------------------------------
interface LqKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; W: number; fr: number[];
  y1: number; fh: number; up: number; top: number;   // the first floor's level, a storey's height, the storeys over the ground floor, and the wall's top
  tile: number; paint: number; cell: number;         // its roof tiles' colour, its painted ironwork's or timber's, and the next window's room
}
function lqStart(b: Building, s: Batch, rnd: Rand, gh: number, fh: number, up = b.floors - 1): LqKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), y1 = SB_G + gh;
  return { b, s, rnd, M, Mi, R, W: R.a1 - R.a0, fr: sbFronts(b), y1, fh, up, top: y1 + up * fh, tile: lerpColor([LQ_GREEN, LQ_GREEN, LQ_TEAL][Mi(60, 3)], b.roof, 0.12),
    paint: [b.accent, SB_IRON, lerpColor(b.accent, b.trim, 0.5), lerpColor(LQ_GREEN, b.trim, 0.2)][Mi(61, 4)], cell: Math.floor(rnd() * 40) };
}

// ---- pieces ------------------------------------------------------------------------------------------
// A wall's texture, in upright strips that each keep inside the tile's edges.
function lqSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, o = 0) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// sbBar with what is under about 0.6 m, a pixel of the board at Batch.fineFrom's distance, behind it: all of a thin band, and the ends, top and
// underside of a shallow pier.
function lqBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const shallow = out - back < 0.6, m = F.s.mark(); if (!shallow) { sbBar(F, t0, t1, y0, y1, out, c, back, parts); return; }
  if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const n = F.s.mark(); sbBar(F, t0, t1, y0, y1, out, c, back, parts.replace("f", "")); F.s.fineFrom(y1 - y0 < 0.4 || t1 - t0 < 0.3 ? m : n);
}
// sbRoof with its parapet behind that distance too. (The roof itself is its first two triangles.)
function lqDeck(b: Building, s: Batch, R: SbRect, y: number, ph: number, c: number) { const m = s.mark() + 6; sbRoof(b, s, R, y, ph, c); s.fineFrom(m); }
// The ends of a skin that stands `rec` proud of its box, where they show over a neighbour or a gap.
function lqEnds(F: SbFace, y0: number, y1: number, rec: number, c: number) {
  const m = F.s.mark(); if (!F.c0) sbWall(F, 0.004, -rec - 0.1, 0.004, 0, -1, 0, y0, y1, c);
  if (!F.c1) sbWall(F, F.L - 0.004, -rec - 0.1, F.L - 0.004, 0, 1, 0, y0, y1, c); F.s.fineFrom(m);
}
// The same for a ground floor of sbBase's, which draws them itself up to its openings' heads unless the door's bay is at that end.
function lqBaseEnds(b: Building, F: SbFace, head: number, y1: number, rec: number, c: number) {
  const E = entryOf(b), k0 = (E ? E.keep[0] - 0.1 : b.door - 1.25) - F.a, k1 = (E ? E.keep[1] + 0.1 : b.door + 1.25) - F.a, y = SB_G + head, at = (door: boolean) => (door && !F.which ? SB_G : y);
  lqEnds({ ...F, c1: true }, at(k0 < 1.5), y1, rec, c); lqEnds({ ...F, c0: true }, at(F.L - k1 < 1.5), y1, rec, c);
  // (sbBase's own ends stop at its glass, a little before the box, which a strip closes.)
  if (!F.which) for (const [on, t, k] of [[F.c0 || k0 < 1.5, 0.004, -1], [F.c1 || F.L - k1 < 1.5, F.L - 0.004, 1]] as const) if (!on) sbWall(F, t, -rec - 0.1, t, -rec + 0.08, k, 0, SB_G, y, c);
}
// A wall from y0 to y1 with one opening through it, t0..t1 and h0..h1, and its reveals `deep`.
function lqHole(F: SbFace, a: number, z: number, y0: number, y1: number, t0: number, t1: number, h0: number, h1: number, c: number, mat: Material, deep: number) {
  lqSkin(F, a, t0, y0, y1, c, mat); lqSkin(F, t1, z, y0, y1, c, mat); lqSkin(F, t0, t1, y0, h0, c, mat); lqSkin(F, t0, t1, h1, y1, c, mat);
  const r = shade(c, 0.72), m = F.s.mark(); sbWall(F, t0, -deep, t0, 0, 1, 0, h0, h1, r); sbWall(F, t1, -deep, t1, 0, -1, 0, h0, h1, r); sbFlat(F, t0, t1, -deep, 0, h0, shade(c, 1.05)); sbFlat(F, t0, t1, -deep, 0, h1, shade(c, 0.6), -1); F.s.fineFrom(m);
}
// A long window: `n` panes of a crop in one frame.
function lqGlass(K: LqKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, n: number, crop: SbCrop, frame: number) {
  sbQ(F, t0, t1, o, y0, y1, frame); const p = (t1 - t0 - 0.08) / n;
  for (let i = 0; i < n; i++) sbPic(F, t0 + 0.04 + p * i + 0.05, t0 + 0.04 + p * (i + 1) - 0.05, o + 0.014, y0 + 0.09, y1 - 0.09, crop, 0xffffff, K.cell++);
}
type LqWin = "sash" | "pair" | "wide" | "arch" | "steel" | "case";
const LQ_CROP: Record<LqWin, SbCrop> = { sash: SB_SASH, pair: SB_SASH, wide: SB_TWO, arch: SB_SASH, steel: SB_STEEL, case: SB_CASE };
const LQ_WIDE: Record<LqWin, number> = { sash: 1, pair: 1.9, wide: 2.1, arch: 1.05, steel: 2.2, case: 1.35 };   // m
// One window, y its sill. `lean` leaves out its lintel and sill, for a long side wall.
function lqWin(K: LqKit, F: SbFace, t: number, y: number, w: number, h: number, kind: LqWin, lean = false) {
  const { b, s } = K, a = t - w / 2, z = t + w / 2, yt = y + h, n = kind === "pair" ? 2 : 1, trim = b.trim;
  if (b.done.includes("bricked") && K.rnd() < 0.14) { sbQ(F, a, z, 0.016, y, yt, shade(b.wall, 0.78)); return; }
  for (let i = 0; i < n; i++) sbPic(F, a + w * i / n + (i ? 0.05 : 0), a + w * (i + 1) / n - (i < n - 1 ? 0.05 : 0), 0.03, y, yt, LQ_CROP[kind], 0xffffff, K.cell++, Math.floor(y / 3));
  const m = s.mark(); sbQ(F, a - 0.08, z + 0.08, 0.016, y - 0.08, yt + (kind === "arch" ? 0 : 0.08), trim);
  if (kind === "arch") { lqFan(F, t, yt, w / 2 + 0.2, w / 2 + 0.16, 0.016, trim); lqFan(F, t, yt, w / 2, w / 2 - 0.03, 0.03, 0x2c3846); }
  if (lean) { s.fineFrom(m); return; }
  lqBar(F, a - 0.14, z + 0.14, y - 0.22, y - 0.08, 0.1, trim, 0, "ft");
  if (kind === "sash" || kind === "pair") lqBar(F, a - 0.16, z + 0.16, yt + 0.095, yt + 0.32, 0.07, trim, 0, "fu"); else if (kind === "case") sbQ(F, a - 0.14, z + 0.14, 0.045, yt + 0.08, yt + 0.24, shade(b.wall, 0.8));
  s.fineFrom(m);
}
// A flat band `w` wide round the head of an arch, rx across its half and ry tall, springing at ys.
function lqRing(F: SbFace, t: number, ys: number, rx: number, ry: number, w: number, o: number, c: number, n = 8) {
  const P = (i: number, e: number): SbP3 => [t - Math.cos(Math.PI * i / n) * (rx + e), o, ys + Math.sin(Math.PI * i / n) * (ry + e)];
  for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c);
}
// Half an ellipse standing on y.
function lqFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number) {
  const P = [[-1, 0], [-0.72, 0.69], [0, 1], [0.72, 0.69], [1, 0]].map(([u, v]) => [t + u * r, o, y + v * h] as const);
  for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c);
}
// Storeys of windows: `n` a storey, evenly over t0..t1, from the floor at y up.
function lqRows(K: LqKit, F: SbFace, t0: number, t1: number, n: number, y: number, fh: number, floors: number, kind: LqWin, lean = false) {
  const p = (t1 - t0) / n, w = Math.min(LQ_WIDE[kind], p - 0.42), tall = kind === "wide" || kind === "steel" ? 1.55 : kind === "arch" ? 1.5 : 1.75;
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) lqWin(K, F, t0 + p * (i + 0.5), y + fh * f + 0.85, w, tall, kind, lean);
}
// A window through the wall with `n` sides, round at 12 and more, `r` across its half. The wall round it is t0..t1 and y0..y1.
function lqPort(K: LqKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, t: number, y: number, r: number, n: number, c: number, ring: number) {
  const P = (i: number, e = 0): [number, number] => { const f = 2 * Math.PI * (i + 0.5) / n, k = (r + e) / Math.cos(Math.PI / n); return [t + Math.cos(f) * k, y + Math.sin(f) * k]; };
  const deep = 0.14; lqSkin(F, t0, t - r, y0, y1, c, K.b.mat); lqSkin(F, t + r, t1, y0, y1, c, K.b.mat); lqSkin(F, t - r, t + r, y0, y - r, c, K.b.mat); lqSkin(F, t - r, t + r, y + r, y1, c, K.b.mat);
  sbPic(F, t - r, t + r, -0.045, y - r, y + r, SB_FOUR, 0xffffff, K.cell++);
  for (let i = 0; i < n; i++) {
    const [p, u] = P(i), [q, v] = P(i + 1), up = u + v > 2 * y ? y + r : y - r;
    if (Math.abs(p - q) > 0.02) sbSlope(F, [p, 0, u], [q, 0, v], [q, 0, up], [p, 0, up], [0, 1, 0], c);
  }
  // (Its ring, and its glazing bars, a square lattice.)
  const f = K.s.mark(); for (let i = 0; i < n; i++) { const [p, u] = P(i), [q, v] = P(i + 1), [a, d] = P(i, deep), [e, g] = P(i + 1, deep); sbSlope(F, [p, 0.045, u], [q, 0.045, v], [e, 0.045, g], [a, 0.045, d], [0, 1, 0], ring); }
  for (const k of [-0.36, 0.36]) { sbQ(F, t + k * r - 0.04, t + k * r + 0.04, -0.02, y - r * 0.92, y + r * 0.92, ring); sbQ(F, t - r * 0.92, t + r * 0.92, -0.028, y + k * r - 0.04, y + k * r + 0.04, ring); } K.s.fineFrom(f);
}

// ---- roofs -----------------------------------------------------------------------------------------------
// A tiled eave along a wall: its edge at y stands `out` proud and lifts a little at its ends, and its slope steepens to a ridge on
// the wall h higher. It turns a corner to another front.
function lqEave(F: SbFace, t0: number, t1: number, y: number, c: number, wood: number, q: { out?: number; h?: number; back?: number; lift?: number } = {}) {
  const s = F.s, out = Math.min(q.out ?? 0.8, F.high - 0.01), h = q.h ?? 1.05, back = q.back ?? 0.28, lift = q.lift ?? 0.2, prof: [number, number][] = [[out, 0], [out * 0.4, h * 0.36], [-back, h]];
  const at = (o: number, end: 0 | 1) => end ? (t1 > F.L - 0.02 ? (F.c1 ? F.L + o : F.L - 0.015) : t1) : t0 < 0.02 ? (F.c0 ? -o : 0.015) : t0;
  const r = Math.min(1.3, (t1 - t0) * 0.2), col = (o: number, i: number) => [at(o, 0), at(0, 0) + r, at(0, 1) - r, at(o, 1)][i], up = (i: number, k: number) => (i === 0 || i === 3 ? lift * [1, 0.3, 0][k] : 0);
  const P = (i: number, k: number, dy = 0): SbP3 => [col(prof[k][0], i), prof[k][0], y + prof[k][1] + up(i, k) + dy];
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 2; k++) sbSlope(F, P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), [0, 1, 1], k ? c : shade(c, 1.1));
  }
  const m = s.mark();
  for (let i = 0; i < 3; i++) {
    sbSlope(F, P(i, 0, -0.13), P(i + 1, 0, -0.13), P(i + 1, 0), P(i, 0), [0, 1, 0], shade(c, 0.72));
    const a = P(i, 0, -0.13), z = P(i + 1, 0, -0.13); sbSlope(F, a, z, [z[0], 0, y - 0.13], [a[0], 0, y - 0.13], [0, 0, -1], wood);
  }
  for (const [e, k] of [[0, -1], [1, 1]] as const) if (!(e ? F.c1 && t1 > F.L - 0.02 : F.c0 && t0 < 0.02)) {
    const i = e * 3, x = at(0, e); sbTri(F, P(i, 0, -0.13), P(i, 1), [x, 0, y - 0.13], [k, 0, 0], wood); sbTri(F, P(i, 1), P(i, 2), [x, 0, y - 0.13], [k, 0, 0], wood); sbTri(F, [x, 0, y - 0.13], P(i, 2), [x, -back, y - 0.13], [k, 0, 0], wood);
  }
  lqBar(F, t0, t1, y + h - 0.04, y + h + 0.16, -back + 0.12, shade(c, 0.85), -back - 0.14, "fte"); avBack(F, y + h - 0.04, y + h + 0.16, shade(c, 0.7), -back - 0.14, t0, t1); sbWall(F, at(0, 0), -back, at(0, 1), -back, 0, -1, y - 0.1, y + h, wood);
  const n = sbRound((t1 - t0) / 0.8, 4, 20), x0 = at(0, 0) + 0.2, x1 = at(0, 1) - 0.2;   // the rolls of the tiles
  for (let i = 0; i <= n; i++) { const t = x0 + (x1 - x0) * i / n; for (let k = 0; k < 2; k++) { const [o0, h0] = prof[k], [o1, h1] = prof[k + 1]; sbSlope(F, [t - 0.05, o0, y + h0 + 0.045], [t + 0.05, o0, y + h0 + 0.045], [t + 0.05, o1, y + h1 + 0.045], [t - 0.05, o1, y + h1 + 0.045], [0, 1, 1], shade(c, 0.8)); } }
  s.fineFrom(m);
}
// A hipped roof of tiles over R, `over` past it on every side, whose slopes steepen to a ridge and whose corners lift.
function lqHip(b: Building, s: Batch, R: SbRect, y: number, h: number, over: number, c: number, wood: number, lift = 0.22) {
  const F = sbFace(b, s, { a0: b.a0, a1: b.a1, n0: b.n0, n1: b.n0 + b.d }, 0), w = R.a1 - R.a0, d = R.n1 - R.n0, sq = Math.min(w, d) / 2;
  const ring = (e: number, yy: number): SbP3[] => { const t0 = R.a0 - b.a0 + e, t1 = R.a1 - b.a0 - e, o0 = b.n0 - R.n0 - e, o1 = b.n0 - R.n1 + e; return [[t0, o0, yy], [t1, o0, yy], [t1, o1, yy], [t0, o1, yy]]; };
  const A = ring(-over, y + lift), B = ring(sq * 0.4, y + h * 0.36), T = ring(sq * 0.94, y + h), H: SbP3[] = [[0, 1, 1], [1, 0, 1], [0, -1, 1], [-1, 0, 1]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, m: SbP3 = [(A[i][0] + A[j][0]) / 2, (A[i][1] + A[j][1]) / 2, y], g = shade(c, i % 2 ? 0.96 : 1.08);
    sbTri(F, A[i], m, B[i], H[i], g); sbTri(F, m, B[j], B[i], H[i], g); sbTri(F, m, A[j], B[j], H[i], g); sbSlope(F, B[i], B[j], T[j], T[i], H[i], shade(c, i % 2 ? 0.88 : 1));
    const lo = (p: SbP3): SbP3 => [p[0], p[1], p[2] - 0.13], f: SbP3 = [H[i][0], H[i][1], 0]; const e = s.mark(); sbSlope(F, lo(A[i]), lo(m), m, A[i], f, shade(c, 0.72)); sbSlope(F, lo(m), lo(A[j]), A[j], m, f, shade(c, 0.72)); s.fineFrom(e);
  }
  sbFlat(F, A[0][0], A[1][0], A[2][1], A[0][1], y - 0.06, wood, -1);
  const e = 0.12, x0 = Math.min(T[0][0], T[1][0]) - e, x1 = Math.max(T[0][0], T[1][0]) + e, n0 = b.n0 - Math.max(T[0][1], T[2][1]) - e, n1 = b.n0 - Math.min(T[0][1], T[2][1]) + e; sbBlock(b, s, b.a0 + x0, b.a0 + x1, n0, n1, y + h - 0.1, y + h + 0.18, shade(c, 0.8));
}
// A pitched roof whose ridge runs along the street, `D` deep, with its gables at the ends, 12 cm over the wall's top. The flat roof behind it is the caller's.
function lqPitch(b: Building, s: Batch, R: SbRect, y: number, D: number, h: number, c: number, wall: number) {
  const F = sbFace(b, s, R, 0), L = F.L, o = 0.3, a = F.c0 ? -0.25 : 0, z = F.c1 ? L + 0.25 : L, k = h / (D / 2);
  sbSlope(F, [a, o, y - o * k + 0.06], [z, o, y - o * k + 0.06], [z, -D / 2, y + h + 0.06], [a, -D / 2, y + h + 0.06], [0, 1, 1], c); sbSlope(F, [a, -D, y + 0.06], [z, -D, y + 0.06], [z, -D / 2, y + h + 0.06], [a, -D / 2, y + h + 0.06], [0, -1, 1], c);
  lqBar(F, a, z, y - o * k - 0.1, y - o * k + 0.06, o, b.trim, 0, "fu"); { const m = s.mark(); sbBlock(b, s, R.a0 + a, R.a0 + z, R.n0 + D / 2 - 0.14, R.n0 + D / 2 + 0.14, y + h - 0.02, y + h + 0.2, shade(c, 0.8)); s.fineFrom(m); }   // (the ridge's cap)
 
  for (const [t, q] of [[-0.003, -1], [L + 0.003, 1]] as const) { sbTri(F, [t, 0, y + 0.06], [t, -D, y + 0.06], [t, -D / 2, y + h + 0.06], [q, 0, 0], shade(wall, 0.92)); sbWall(F, t, 0, t, -D, q, 0, y - 0.16, y + 0.06, shade(wall, 0.92)); }   // (up to the slopes)
  sbQ(F, 0, L, 0, y - 0.12, y + 0.06, wall); sbWall(F, 0, -D, L, -D, 0, -1, y - 0.12, y + 0.06, wall);
  const m = s.mark(), n = sbRound(L / 0.8, 5, 18); for (let i = 0; i <= n; i++) { const t = 0.15 + (L - 0.3) * i / n; sbSlope(F, [t - 0.05, o, y - o * k + 0.1], [t + 0.05, o, y - o * k + 0.1], [t + 0.05, -D / 2, y + h + 0.1], [t - 0.05, -D / 2, y + h + 0.1], [0, 1, 1], shade(c, 0.84)); } s.fineFrom(m);
}
// A parapet by its outline, points [t, y] from left to right over yb. Two points at one t are a step.
function lqCrest(F: SbFace, pts: readonly (readonly [number, number])[], yb: number, c: number, cope: number, mat: Material) {
  const o = 0, th = 0.3;
  for (let i = 0; i + 1 < pts.length; i++) { const [t0, h0] = pts[i], [t1, h1] = pts[i + 1]; if (t1 - t0 < 0.03) continue; if (h0 === h1) lqSkin(F, t0, t1, yb, h0, c, mat); else sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, h1], [t0, o, h0], [0, 1, 0], shade(c, 0.94)); }
  const m = F.s.mark();
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.03) { sbWall(F, t0, -th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.85)); continue; }
    sbSlope(F, [t0, -th, yb], [t1, -th, yb], [t1, -th, h1], [t0, -th, h0], [0, -1, 0], shade(c, 0.8)); sbSlope(F, [t0, o + 0.09, h0], [t1, o + 0.09, h1], [t1, -th, h1], [t0, -th, h0], [0, 0, 1], shade(cope, 1.05));
    sbSlope(F, [t0, o + 0.09, h0 - 0.2], [t1, o + 0.09, h1 - 0.2], [t1, o + 0.09, h1], [t0, o + 0.09, h0], [0, 1, 0], cope);
  }
  const [t0, a] = pts[0], [t1, z] = pts[pts.length - 1]; const lo = yb + 0.55, up = pts.length > 2;   // (at a corner, a shaped one's from the side's own plain parapet up)
  if (!F.c0 || (up && a > lo + 0.1)) sbWall(F, t0, -th, t0, o, -1, 0, F.c0 ? lo : yb, a, shade(c, 0.85)); if (!F.c1 || (up && z > lo + 0.1)) sbWall(F, t1, -th, t1, o, 1, 0, F.c1 ? lo : yb, z, shade(c, 0.85)); F.s.fineFrom(m);
}
// How a wall ends at its top: a bracketed cornice, a stepped, raised or bowed parapet, a band of corbelled brick, a tiled eave or a plain coping.
type LqTop = "cornice" | "step" | "raised" | "bow" | "corbel" | "eave" | "coped";
function lqTop(K: LqKit, F: SbFace, kind: LqTop, y: number, c = K.b.wall, mat = K.b.mat, h = 1) {
  const { b, s, M } = K, L = F.L, a = F.c0 ? 0 : 0.015, z = F.c1 ? L : L - 0.015, trim = b.trim, mid = (u: number) => a + (z - a) * u;
  if (F.which && (kind === "step" || kind === "raised" || kind === "bow")) { lqCrest(F, [[a, y + 0.55], [z, y + 0.55]], y, c, trim, mat); return; }
  if (kind === "cornice") { const e = 0.95 + M(70) * 0.4; lqSkin(F, a, z, y, y + 0.4, c, mat); sbCornice(F, y + 0.55, e, 0.74, trim); sbBrackets(F, y + 0.55 - e * 0.42, 0.5, 0.5, sbRound(L / 1.3, 3, 9), shade(trim, 0.9)); avBack(F, y, y + 0.55, shade(c, 0.8), -0.02); avLid(F, y + 0.01, 0.36, c); }
  else if (kind === "step") { const n = 2 + (L > 9 ? 1 : 0), P: [number, number][] = []; for (let i = 0; i < n; i++) P.push([mid(0.34 * i / (n - 1)), y + 0.5 + h * i / (n - 1)], [mid(i < n - 1 ? 0.34 * (i + 1) / (n - 1) : 0.5), y + 0.5 + h * i / (n - 1)]); lqCrest(F, [...P, ...P.slice(0, -1).reverse().map(([t, v]): [number, number] => [a + z - t, v])], y, c, trim, mat); }
  else if (kind === "raised") { const e = Math.min(1.1, L * 0.14), t = M(71) < 0.5; lqCrest(F, t ? [[a, y + 0.5 + h], [a + e, y + 0.5 + h], [a + e, y + 0.6], [z - e, y + 0.6], [z - e, y + 0.5 + h], [z, y + 0.5 + h]] : [[a, y + 0.5], [mid(0.24), y + 0.5], [mid(0.24), y + 0.5 + h], [mid(0.76), y + 0.5 + h], [mid(0.76), y + 0.5], [z, y + 0.5]], y, c, trim, mat); }
  else if (kind === "bow") { const P: [number, number][] = [[a, y + 0.55], [mid(0.2), y + 0.55]]; for (let i = 0; i <= 6; i++) P.push([mid(0.2 + 0.1 * i), y + 0.75 + h * (1 - (i / 3 - 1) ** 2)]); P.push([mid(0.8), y + 0.55], [z, y + 0.55]); lqCrest(F, P, y, c, trim, mat); }
  else if (kind === "corbel") { lqCrest(F, [[a, y + 0.95], [z, y + 0.95]], y, c, shade(c, 0.72), mat); const m = s.mark(), n = sbRound(L / 0.55, 5, 18); for (let i = 0; i < n; i++) lqBar(F, mid((i + 0.25) / n), mid((i + 0.75) / n), y + 0.1, y + 0.5, 0.12, shade(c, 0.84), 0, "feu"); s.fineFrom(m); lqBar(F, 0, L, y + 0.5, y + 0.62, 0.14, shade(c, 0.9), 0, "ftu"); }
  else if (kind === "eave") lqEave(F, 0, L, y + 0.12, K.tile, shade(b.accent, 0.8), { h: 1.05 + M(72) * 0.35 }), avLid(F, y + 0.01, 0.36, c);
  else lqCrest(F, [[a, y + 0.6 + M(73) * 0.4], [z, y + 0.6 + M(73) * 0.4]], y, c, trim, mat);
}
// The flat roof behind such a top, and what stands on it.
function lqRoof(K: LqKit, y: number, o: { house?: boolean; units?: number; tank?: boolean; back?: number } = {}) {
  const { b, s, R } = K; lqDeck(b, s, sbBehind(b, R, 0.31), y, 0.35, b.wall);
  const T = b.done.includes("storey") ? sbAdded(b, s, R, y) : { R: o.back ? { ...R, n0: R.n0 + o.back } : R, y }; sbRoofTop(b, s, T.R, T.y, K.rnd, { ...o, house: o.house && !b.done.includes("storey") });
}

// ---- balconies ---------------------------------------------------------------------------------------------
type LqRail = "bars" | "panel" | "fret" | "glass";
// A rail along t0..t1 at `o`, standing on y. `end` is how far it returns to the wall at both ends.
function lqRail(F: SbFace, t0: number, t1: number, y: number, o: number, kind: LqRail, c: number, end = 0) {
  const s = F.s, h = 0.98, w = t1 - t0, side = (y0: number, yt: number, col: number) => { if (end) for (const [t, k] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, o - end, t, o, k, 0, y0, yt, col); };
  if (kind === "panel" || kind === "glass") { const g = kind === "glass" ? 0x9fb4b8 : c; sbQ(F, t0, t1, o, y + (kind === "glass" ? 0.06 : 0), y + h - 0.06, g); const m = s.mark(); side(y, y + h - 0.06, shade(g, 0.88)); sbQ(F, t0, t1, o + 0.012, y + h - 0.08, y + h, shade(c, 0.7)); s.fineFrom(m); return; }
  const m = s.mark(); sbQ(F, t0, t1, o, y + h - 0.08, y + h, c); sbQ(F, t0, t1, o, y + 0.05, y + 0.12, c); side(y + h - 0.08, y + h, c); side(y + 0.05, y + 0.12, c);
  const n = sbRound(w / (kind === "bars" ? 0.45 : 1.05), 2, 14); for (let i = 0; i <= n; i++) { const t = t0 + 0.025 + (w - 0.05) * i / n; sbQ(F, t - 0.025, t + 0.025, o, y, y + h - 0.08, c); }
  if (kind === "fret") for (let i = 0; i < n; i++) { const a = t0 + w * i / n, p = w / n, v = i % 2 ? 0.34 : 0.62; sbQ(F, a, a + p, o, y + v, y + v + 0.05, c); sbQ(F, a + p * 0.48, a + p * 0.54, o, i % 2 ? y + 0.34 : y + 0.1, i % 2 ? y + h - 0.08 : y + 0.62, c); }
  s.fineFrom(m);
}
// A balcony standing out from the wall.
function lqBalcony(F: SbFace, t0: number, t1: number, y: number, out: number, kind: LqRail, c: number, slab: number) {
  const e = Math.min(out, F.high - 0.02), m = F.s.mark(); lqBar(F, t0, t1, y - 0.16, y, e, slab, 0, "fetu"); F.s.fineFrom(m); lqRail(F, t0 + 0.03, t1 - 0.03, y, e - 0.04, kind, c, e - 0.05);
}
// The box of storeys y0 to y1 with wells cut `deep` into its front over [t0, t1] each. No well reaches an end of the front.
function lqWells(K: LqKit, y0: number, y1: number, floors: number, wells: readonly (readonly [number, number])[], deep: number, c = K.b.wall) {
  const { b, s, R, W, fr } = K, F = sbFace(b, s, R, 0); let at = 0;
  sbBody(b, s, { ...R, n0: R.n0 + deep }, y0, y1, c, fr, 0.06, FACADE.PUNCHED, floors);
  for (const [t0, t1] of [...wells, [W, W]] as const) {
    if (t0 - at > 0.1) sbBody(b, s, { a0: R.a0 + at, a1: R.a0 + t0, n0: R.n0, n1: R.n0 + deep + 0.06 }, y0, y1, c, [0, ...(at < 0.01 && fr.includes(1) ? [1] : []), ...(t0 > W - 0.01 && fr.includes(2) ? [2] : [])], 0.015); at = t1;
  }
  for (const [t0, t1] of wells) { sbFlat(F, t0, t1, -deep - 0.06, 0, y0 + 0.02, shade(b.trim, 0.8)); sbFlat(F, t0, t1, -deep - 0.06, 0, y1 - 0.02, shade(c, 0.6), -1); }
}
// What is in a well, a storey at a time: the floor's edge, the rail and the glazed doors at the back.
function lqWellIn(K: LqKit, F: SbFace, t0: number, t1: number, y0: number, fh: number, floors: number, deep: number, rail: LqRail, c: number, slab: number, bays = 1) {
  const n = Math.max(1, bays), p = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbStrip(F, t0 + p * i + p * 0.1, t0 + p * (i + 1) - p * 0.1, -deep - 0.03, y0, fh, floors, sbVar(FACADE.OFFICE, 2), 4, 124, shade(K.b.wall, 0.9), K.cell++);
  for (let f = 0; f < floors; f++) { const y = y0 + fh * f, m = F.s.mark(); if (f) lqBar(F, t0, t1, y - 0.24, y + 0.06, 0, slab, -deep - 0.05, "ftu"); F.s.fineFrom(m); lqRail(F, t0, t1, y + 0.06, -0.06, rail, c); }
}

// ---- shops ---------------------------------------------------------------------------------------------------
// The ground floor's shops on every front, with a plain band over them for their signs. The model picks an old timber front, plate glass
// between brick piers, a wide pale metal one or a deep one between stone piers.
function lqShops(K: LqKit, look = K.Mi(62, 4), modern = false) {
  const { b, s, R, M, fr, y1 } = K, rec = look === 3 ? 0.42 : 0.22, wood = [shade(b.accent, 0.8), 0x3a332d, lerpColor(LQ_GREEN, SB_DARK, 0.45)][K.Mi(63, 3)];
  const c = modern ? [shade(b.trim, 0.55), 0x3a4046, SB_METAL, shade(b.wall, 0.75)][look] : [wood, shade(b.wall, 0.82), lerpColor(SB_METAL, b.trim, 0.5), lerpColor(b.trim, b.wall, 0.25)][look], band = M(64) < 0.35 ? b.accent : M(64) < 0.7 ? shade(c, 1.18) : lerpColor(b.trim, c, 0.25);
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.PUNCHED);
  for (const q of fr) {
    const F = sbFace(b, s, R, q); lqBaseEnds(b, F, 3.2, y1, rec + 0.06, c);
    sbBase(b, F, { y1, head: 3.2, pitch: [2.7, 3.2, 4.4, 3.5][look], pier: [0.18, 0.5, 0.16, 0.6][look], rec, c, mat: modern ? "concrete" : b.mat, entry: "plain", fill: () => (look === 0 && !modern ? "oldshop" : "shop") });
    lqBar(F, 0, F.L, SB_G + 3.3, y1 - 0.16, 0.05, band, 0, "ftu"); lqBar(F, 0, F.L, y1 - 0.14, y1 + 0.08, 0.2, modern ? shade(c, 0.9) : b.trim, 0, "ftu");
  }
}

// ---- walk-ups with a restaurant upstairs --------------------------------------------------------------------------
// An old tenement with a second shop on its first floor, which its owner has opened up: a wide window, a glazed box, tall doors on a
// balcony or a loggia the width of the house. The floors over it are as they were built. The model also picks their
// windows, their balconies or fire escape, and the roof line.
const lqLanternshop: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K = lqStart(b, s, rnd, 4.35, 2.95 + M(1) * 0.3), { R, W, fr, y1, fh, up, paint } = K, hp = 3.45, y2 = y1 + hp, rest = up - 1, top = y2 + rest * fh, trim = b.trim;
  const par = (["window", "loggia", "box", "doors", "window", "posts", "plain", "window"] as const)[Mi(2, 8)], crown = (["cornice", "step", "corbel", "eave", "raised", "cornice", "corbel", "bow", "eave"] as const)[Mi(3, 9)], win = (["sash", "pair", "case", "arch", "wide", "sash"] as const)[Mi(4, 6)];
  const hang = M(5), rail = (["bars", "fret", "panel"] as const)[Mi(6, 3)], ends = M(7) < 0.35, deep = 1.15, open = par === "loggia" || par === "posts", re = b.done.includes("reface") && rest > 0, front = M(8) < 0.5 ? paint : lerpColor(trim, paint, 0.15);
  lqShops(K);
  if (open) lqWells(K, y1, y2, 1, [[0.4, W - 0.4]], deep); else sbBody(b, s, R, y1, y2, b.wall, fr, 0.2, FACADE.BRICK);
  if (rest) sbBody(b, s, R, y2, top, b.wall, fr, 0.06, FACADE.BRICK, rest);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L; lqEnds(F, y1, y2, open ? (q ? 0.06 : 0.015) : 0.2, b.wall); lqEnds(F, y2, top, 0.06, b.wall);
    if (q) { lqSkin(F, 0, L, y1, top, b.wall, b.mat); lqGlass(K, F, 0.5, Math.min(L * 0.45, 5), y1 + 0.8, y2 - 0.5, 0.016, 2, SB_THREE, front); lqRows(K, F, Math.min(L * 0.45, 5) + 0.3, L, sbRound((L - 5) / 3, 1, 4), y1, hp, 1, win, true); if (rest) lqRows(K, F, 0, L, sbRound(L / 3.3, 2, 5), y2, fh, rest, win, true); }
    else {
      const a = y1 + 0.72, z = y2 - 0.45;
      if (open) {
        const n = W > 7 ? 3 : 2, p = (W - 0.8) / n; lqSkin(F, 0, 0.4, y1, y2, b.wall, b.mat); lqSkin(F, W - 0.4, W, y1, y2, b.wall, b.mat); lqWellIn(K, F, 0.4, W - 0.4, y1, hp, 1, deep, rail, paint, trim, n);
        for (let i = 1; i < n; i++) lqBar(F, 0.4 + p * i - 0.11, 0.4 + p * i + 0.11, y1 + 0.08, y2 - 0.32, 0.02, front, -0.22, "fe");
        if (par === "loggia") lqBar(F, 0.4, W - 0.4, y2 - 0.34, y2, 0.03, front, -0.25, "fu"); else for (let i = 0; i < n; i++) sbArch(F, 0.4 + p * i, 0.4 + p * (i + 1), y2 - 0.95, 0.62, y2, 0, front, 6);
      } else if (par === "window") { const e = 0.45; lqHole(F, 0, L, y1, y2, e, L - e, a, z, b.wall, b.mat, 0.14); lqGlass(K, F, e, L - e, a, z, -0.13, sbRound(L / 1.7, 3, 5), M(9) < 0.5 ? SB_THREE : SB_FOUR, front); lqBar(F, e - 0.12, L - e + 0.12, z + 0.02, z + 0.3, 0.1, trim, 0, "fu"); }
      else if (par === "box") { const e = L * 0.13, o = Math.min(0.62, F.high - 0.05); lqSkin(F, 0, L, y1, y2, b.wall, b.mat); lqBar(F, e, L - e, a - 0.35, z + 0.12, o, front, 0, "etu"); lqGlass(K, F, e, L - e, a - 0.35, z + 0.12, o, sbRound(L / 1.8, 3, 4), SB_TWO, front); sbSlope(F, [e - 0.1, o + 0.1, z + 0.12], [L - e + 0.1, o + 0.1, z + 0.12], [L - e - 0.2, 0.02, z + 0.5], [e + 0.2, 0.02, z + 0.5], [0, 1, 1], shade(b.roof, 0.9)); }
      else if (par === "plain") { const n = L > 7 ? 3 : 2; lqSkin(F, 0, L, y1, y2, b.wall, b.mat); for (let i = 0; i < n; i++) { const p = L / n, t = p * (i + 0.5), w = p * 0.72; lqGlass(K, F, t - w / 2, t + w / 2, a, z, 0.016, 1, SB_THREE, trim); } }
      else { const n = W > 7.4 ? 4 : 3, p = (L - 0.5) / n; lqSkin(F, 0, L, y1, y2, b.wall, b.mat); for (let i = 0; i < n; i++) { const t = 0.25 + p * (i + 0.5), w = Math.min(1.25, p * 0.66); sbQ(F, t - w / 2 - 0.1, t + w / 2 + 0.1, 0.016, y1 + 0.1, z + 0.12, front); sbPic(F, t - w / 2, t + w / 2, 0.03, y1 + 0.12, z, SB_CASE, 0xffffff, K.cell++); lqFan(F, t, z + 0.12, w / 2 + 0.1, 0.34, 0.016, front); } lqBalcony(F, 0.15, L - 0.15, y1 + 0.14, 0.8, rail, paint, trim); }
      if (re) sbReface(b, F, y2 + 0.1, (top - y2 - 0.1) / rest, rest, rnd);
      else if (rest) {
        lqSkin(F, 0, L, y2, top, b.wall, b.mat); const e = ends ? 0.45 : 0, n = win === "wide" ? (L > 6.6 ? 2 : 1) : win === "pair" ? 2 : L < 6.4 ? 2 : L < 8.2 ? 3 : 4; lqRows(K, F, e, L - e, n, y2, fh, rest, win);
        if (ends) for (const t of [0, L - 0.42]) lqBar(F, t, t + 0.42, y2 + 0.2, crown === "cornice" ? top - 0.85 : top, 0.1, shade(b.wall, 0.92), 0, "fe");
        if (hang < 0.2) for (let f = 0; f < rest; f++) lqBalcony(F, 0.35, L - 0.35, y2 + fh * f + 0.3, 0.72, rail, paint, shade(trim, 0.85));
        else if (hang < 0.36) { const p = (L - 2 * e) / n; for (let f = 0; f < rest; f++) for (let i = 0; i < n; i++) if ((i + f) % 2 === 0) { const t = e + p * (i + 0.5), w = Math.min(p - 0.3, LQ_WIDE[win] + 0.5); lqBalcony(F, t - w / 2, t + w / 2, y2 + fh * f + 0.45, 0.6, "bars", paint, shade(trim, 0.85)); } }
        else if (hang < 0.62 && rest > 1) sbEscape(F, Math.max(1.6, Math.min(L - 1.6, L * (M(10) < 0.5 ? 0.3 : 0.7))), y2, fh, rest);
        else if (M(11) < 0.5) for (let f = 1; f < rest; f++) lqBar(F, 0, L, y2 + fh * f - 0.1, y2 + fh * f + 0.08, 0.06, trim, 0, "ft");
      }
    }
    if (!open || q) lqBar(F, 0, L, y2 - 0.12, y2 + 0.1, 0.16, trim, 0, "ftu"); lqTop(K, F, crown, top);
  }
  lqRoof(K, top, { house: M(12) < 0.6, units: 1, tank: true });
};

// ---- association halls --------------------------------------------------------------------------------------------
// The hall a family or district association built over its shops, with deep balconies on its upper floors. The model picks where they
// are (the whole front, a middle well, the two sides, arches, or the top floor alone), their posts and rails, and the top: a tiled eave, a
// small pavilion, a stepped parapet or a cornice.
const lqAssochall: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K = lqStart(b, s, rnd, 4.4, 3.35 + M(1) * 0.35), { R, W, fr, y1, fh, up, top, paint } = K, trim = b.trim, late = b.year > 1945, deep = 1.4 + M(2) * 0.4;
  const kind = (["full", "middle", "arches", "crown", "sides", "middle", "full"] as const)[Mi(3, W < 8.5 ? 4 : 7)], cap = (["eave", "pavilion", "step", "cornice", "eave", "raised", "pavilion", "corbel"] as const)[Mi(4, 8)], rail = (["fret", "bars", "panel"] as const)[Mi(5, 3)], win: LqWin = late ? "wide" : (["pair", "sash", "arch", "case"] as const)[Mi(6, 4)];
  const post = [paint, trim, lerpColor(b.accent, b.wall, 0.15)][Mi(7, 3)], pale = lerpColor(b.wall, trim, 0.55), e = kind === "full" ? 0.45 + M(8) * 0.3 : W * 0.06 + 0.35, lo = kind === "crown" ? up - 1 : 0, yw = y1 + lo * fh, nf = up - lo;
  const wells: [number, number][] = kind === "middle" ? [[W * (0.31 - M(8) * 0.05), W * (0.69 + M(8) * 0.05)]] : kind === "sides" ? [[W * 0.06, W * 0.34], [W * 0.66, W * 0.94]] : [[e, W - e]];
  lqShops(K); if (lo) sbBody(b, s, R, y1, yw, b.wall, fr, 0.06, FACADE.PUNCHED, lo); lqWells(K, yw, top, nf, wells, deep);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L; lqEnds(F, y1, yw, 0.06, b.wall); lqEnds(F, yw, top, q ? 0.06 : 0.015, b.wall);
    if (q) { lqSkin(F, 0, L, y1, top, b.wall, b.mat); lqRows(K, F, 0, L, sbRound(L / 3.6, 2, 5), y1, fh, up, win, true); }
    else {
      if (lo) { lqSkin(F, 0, L, y1, yw, b.wall, b.mat); lqRows(K, F, 0.3, L - 0.3, sbRound(L / (late ? 3.4 : 2.7), 2, 5), y1, fh, lo, win); lqBar(F, 0, L, yw - 0.14, yw + 0.06, 0.3, trim); }
      let at = 0; for (const [t0, t1] of [...wells, [L, L]] as const) { lqSkin(F, at, t0, yw, top, b.wall, b.mat); const x0 = at && kind !== "crown" ? at + 0.3 : at, x1 = t0 < L ? t0 - 0.3 : L; if (x1 - x0 > 1.4) lqRows(K, F, x0, x1, x1 - x0 > 5 ? 2 : 1, yw, fh, nf, win); at = t1; }
      for (const [t0, t1] of wells) {
        const n = kind === "sides" ? 1 : kind === "arches" ? sbRound((t1 - t0) / 2.6, 2, 4) : sbRound((t1 - t0) / 2.9, 1, 4), p = (t1 - t0) / n; lqWellIn(K, F, t0, t1, yw, fh, nf, deep, rail, paint, pale, n);
        if (kind === "arches") for (let f = 0; f < nf; f++) for (let i = 0; i < n; i++) { const yt = yw + fh * (f + 1) - (f < nf - 1 ? 0.24 : 0), r = Math.min(0.9, p * 0.4); sbArch(F, t0 + p * i + 0.15, t0 + p * (i + 1) - 0.15, yt - r - 0.25, r, yt, -0.01, pale, nf > 2 ? 4 : 6); }
        for (let i = 1; i < n; i++) lqBar(F, t0 + p * i - 0.16, t0 + p * i + 0.16, yw + 0.06, top - 0.05, 0.04, post, -0.3, "fe");
        if (kind === "arches") for (const t of [t0, t1 - 0.16]) lqBar(F, t, t + 0.16, yw + 0.06, top - 0.05, -0.005, pale, -0.3, "fe");
        // (Brackets where the posts meet the beam, and the beam itself.)
        else { lqBar(F, t0, t1, top - 0.42, top, -0.02, post, -0.3, "fu"); if (n > 1) { const m = s.mark(); for (let f = 0; f < nf; f++) for (let i = 1; i < n; i++) for (const k of [-1, 1]) { const x = t0 + p * i + k * 0.16, y = yw + fh * (f + 1) - (f < nf - 1 ? 0.24 : 0.42); sbTri(F, [x, -0.03, y], [x + k * 0.55, -0.03, y], [x, -0.03, y - 0.5], [0, 1, 0], post); } s.fineFrom(m); } }
        if (kind === "middle" || kind === "sides") for (const t of [t0 - 0.3, t1]) lqBar(F, t, t + 0.3, yw + 0.1, top, 0.1, pale, 0, "fe");
      }
      if (M(9) < 0.3 && nf > 1 && cap === "eave") lqEave(F, 0, L, top - fh - 0.35, K.tile, shade(b.accent, 0.8), { h: 0.6, back: 0, out: 0.62 });   // a second eave a storey down
    }
    lqTop(K, F, cap === "pavilion" ? "coped" : cap, top, b.wall, b.mat, 1.4);
  }
  if (cap === "pavilion") {
    const w = Math.max(3.4, Math.min(W * 0.5, 6)), x = (R.a0 + R.a1) / 2, P: SbRect = { a0: x - w / 2, a1: x + w / 2, n0: R.n0 + 0.9, n1: R.n0 + 0.9 + Math.min(w * 0.8, 4) }, h = 2.7; lqDeck(b, s, sbBehind(b, R, 0.31), top, 0.35, b.wall);
    sbBody(b, s, P, top, top + h, pale, [0], 0.3); const F = sbFace(b, s, P, 0), n = w > 4.6 ? 3 : 2; for (let i = 0; i <= n; i++) { const t = 0.02 + (w - 0.34) * i / n; lqBar({ ...F, c0: false, c1: false }, t + 0.01, t + 0.3, top, top + h, 0, post, -0.3, "fe"); }
    lqGlass(K, F, 0.3, w - 0.3, top + 0.7, top + h - 0.35, -0.28, n, SB_FOUR, post); lqHip(b, s, P, top + h, Math.min(2, w * 0.36), Math.min(0.75, (W - w) / 2 - 0.1), K.tile, shade(b.accent, 0.8)); sbRoofTop(b, s, { ...R, n0: P.n1 + 0.8 }, top, rnd, { units: 1, tank: true });
  } else lqRoof(K, top, { house: true, units: 1, tank: true });
};

// ---- tea houses ------------------------------------------------------------------------------------------------------
// A small old house of tea rooms and bakeries, low and plain. The model picks the first floor's window (round, eight-sided, a long row of
// casements, a timber balcony or sashes) and the roof: a parapet, a tiled eave, a pitched roof or a skirt of tiles over the shop, which leaves room for sashes alone.
const lqTeahouse: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K = lqStart(b, s, rnd, 4.15, 3.1 + M(1) * 0.3), { R, W, fr, y1, fh, up, top, paint } = K, trim = b.trim, wood = shade(b.accent, 0.8);
  const cap = (["coped", "eave", "pitch", "step", "skirt", "bow", "corbel", "coped"] as const)[Mi(3, 8)], room = (["round", "row", "eight", "sashes", "balcony", "row", "sashes"] as const)[cap === "skirt" ? 3 : Mi(2, 7)], win = (["sash", "case", "pair"] as const)[Mi(4, 3)], deep = 1.1, bal = room === "balcony", y2 = y1 + fh, ring = M(5) < 0.5 ? trim : paint;
  lqShops(K, Mi(6, 2) * 3);
  if (bal) lqWells(K, y1, y2, 1, [[0.35, W - 0.35]], deep); else sbBody(b, s, R, y1, y2, b.wall, fr, 0.08, FACADE.BRICK);
  if (up > 1) sbBody(b, s, R, y2, top, b.wall, fr, 0.08, FACADE.BRICK, up - 1);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, lift = cap === "skirt" ? 0.45 : 0; lqEnds(F, y1, y2, bal ? (q ? 0.06 : 0.015) : 0.08, b.wall); lqEnds(F, y2, top, 0.08, b.wall);
    if (q) { lqSkin(F, 0, L, y1, top, b.wall, b.mat); lqRows(K, F, 0, L, sbRound(L / 3, 2, 5), y1 + lift * 0.4, fh, up, win, true); if (up > 1) lqBar(F, 0, L, y2 - 0.1, y2 + 0.1, 0.1, trim, 0, "ftu"); }
    else {
      if (room === "round" || room === "eight") {
        const r = Math.min(1.18, fh / 2 - 0.36, L * 0.2), one = L < 7.2 || M(7) < 0.6, side = M(8), t = one ? L * (side < 0.5 ? 0.5 : side < 0.75 ? 0.32 : 0.68) : L * 0.27, y = y1 + fh / 2 + 0.12, n = room === "round" ? 14 : 8;
        if (one) lqPort(K, F, 0, L, y1, y2, t, y, r, n, b.wall, ring); else { lqPort(K, F, 0, L / 2, y1, y2, t, y, r, n, b.wall, ring); lqPort(K, F, L / 2, L, y1, y2, L - t, y, r, n, b.wall, ring); }
        if (one) for (const [a, z] of [[0.2, t - r - 0.2], [t + r + 0.2, L - 0.2]]) if (z - a > 1.25) lqRows(K, F, a, z, z - a > 3 ? 2 : 1, y1, fh, 1, win === "pair" ? "sash" : win);
      } else if (room === "row") { lqSkin(F, 0, L, y1, y2, b.wall, b.mat); const e = 0.35 + M(9) * 0.5, n = sbRound((L - 2 * e) / 0.95, 4, 8); sbQ(F, e - 0.1, L - e + 0.1, 0.012, y1 + 0.5, y2 - 0.35, wood); lqGlass(K, F, e, L - e, y1 + 0.95 + lift * 0.4, y2 - 0.45, 0.024, n, SB_CASE, ring); lqBar(F, e - 0.15, L - e + 0.15, y2 - 0.35, y2 - 0.2, 0.14, trim, 0, "ftu"); }
      else if (bal) { const n = W > 7 ? 3 : 2; lqSkin(F, 0, 0.35, y1, y2, b.wall, b.mat); lqSkin(F, W - 0.35, W, y1, y2, b.wall, b.mat); lqWellIn(K, F, 0.35, W - 0.35, y1, fh, 1, deep, M(10) < 0.6 ? "fret" : "panel", paint, trim, n); for (let i = 0; i <= n; i++) { const t = 0.35 + (W - 0.86) * i / n; lqBar(F, t, t + 0.16, y1 + 0.06, y2 - 0.3, 0.01, wood, -0.16, "fe"); } lqBar(F, 0.35, W - 0.35, y2 - 0.3, y2, 0.02, wood, -0.2, "fu"); }
      else { lqSkin(F, 0, L, y1, y2, b.wall, b.mat); lqRows(K, F, 0.1, L - 0.1, win === "pair" ? 2 : L < 6.6 ? 2 : L < 8 ? 3 : 4, y1 + lift * 0.4, fh, 1, win); }
      if (up > 1) { lqSkin(F, 0, L, y2, top, b.wall, b.mat); lqRows(K, F, 0.1, L - 0.1, win === "pair" ? 2 : L < 7 ? 2 : 3, y2, fh, up - 1, win); lqBar(F, 0, L, y2 - 0.1, y2 + 0.1, 0.1, trim, 0, "ftu"); }
    }
    if (cap === "skirt") lqEave(F, 0, L, y1 + 0.12, K.tile, wood, { h: 0.75, back: -0.02, out: 0.86 });
    if (cap !== "pitch") lqTop(K, F, cap === "skirt" ? "coped" : cap, top, b.wall, b.mat, 0.9);
  }
  if (cap === "pitch") { const D = Math.min(b.d - 0.5, 7.5); lqPitch(b, s, R, top + 0.12, D, 1.9 + M(11) * 0.7, M(12) < 0.4 ? K.tile : b.roof, b.wall); lqDeck(b, s, { ...R, n0: R.n0 + D }, top, 0.3, b.wall); }
  else lqRoof(K, top, { units: 1 });
};

// ---- banquet halls ---------------------------------------------------------------------------------------------------
// A big restaurant of the fifties to the eighties over a row of shops, its dining room behind one long window. The model picks its modern front:
// fins, screen blocks beside the window, coloured panels, a deep frame, or two volumes one behind the other.
const lqBanquethall: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K = lqStart(b, s, rnd, 4.4, 3.6 + M(1) * 0.3), { R, fr, y1, fh, up, top } = K, kind = (["fins", "blocks", "panels", "frame", "volumes"] as const)[Mi(2, 5)], tiled = M(3) < 0.25 && kind !== "volumes" && kind !== "frame", rec = kind === "frame" ? 0.7 : 0.3, y2 = y1 + fh, metal = [0x3c4144, SB_METAL, 0x6b5a45][Mi(4, 3)], pale = lerpColor(b.wall, b.trim, 0.6), left = b.model % 2 === 0, hot = lerpColor(b.accent, b.wall, 0.12);
  lqShops(K, Mi(5, 4), true); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, FACADE.PUNCHED, up);
  const hi = top + (tiled ? 0 : kind === "frame" ? 0.9 : 0.7);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, y0 = y1 + 0.08, lit = (t0: number, t1: number, a: number, z: number, o: number) => lqGlass(K, F, t0, t1, a, z, o, sbRound((t1 - t0) / 2.1, 2, 8), kind === "panels" ? SB_THREE : SB_TWO, metal); lqEnds(F, y1, top, rec + 0.06, b.wall); lqEnds(F, top, hi, 0.3, b.wall);
    const upper = (t0: number, t1: number, y: number, floors: number, o = 0) => { for (let f = 0; f < floors; f++) lit(t0, t1, y + fh * f + 0.95, y + fh * f + fh - 0.75, o + 0.016); };
    if (kind === "fins") {
      lqSkin(F, 0, L, y2 - 0.45, hi, b.wall, b.mat); lqSkin(F, 0, 0.6, y0, y2 - 0.45, b.wall, b.mat); lqSkin(F, L - 0.6, L, y0, y2 - 0.45, b.wall, b.mat); sbQ(F, 0.6, L - 0.6, 0, y0, y1 + 0.55, b.wall); sbFlat(F, 0.6, L - 0.6, -rec, 0, y1 + 0.55, pale);
      lit(0.6, L - 0.6, y1 + 0.55, y2 - 0.4, -rec + 0.02); if (up > 1) upper(0.9, L - 0.9, y2, up - 1);
      const n = sbRound(L / (0.95 + M(6) * 0.5), 8, 20), o = Math.min(0.55, F.high - 0.05), yt = up > 1 && M(7) < 0.6 ? hi - 0.4 : y2 - (tiled ? 0.45 : 0.1), fin = (i: number) => { const t = 0.55 + (L - 1.1) * i / n; lqBar(F, t - 0.06, t + 0.06, y0 + 0.2, yt, o, pale, 0.04, "fe"); };
      for (let i = 0; i <= n; i += 2) fin(i); const m = s.mark(); for (let i = 1; i <= n; i += 2) fin(i); s.fineFrom(m);
      lqBar(F, 0, L, yt, yt + 0.22, o + 0.06, hot); lqBar(F, 0, L, y0 - 0.02, y0 + 0.22, o + 0.06, hot);
    } else if (kind === "blocks") {
      const w = Math.min(L * 0.4, 6.5), a = left ? 0.5 : L - 0.5 - w, z = a + w, g0 = left ? z + 0.6 : 0.6, g1 = left ? L - 0.6 : a - 0.6; lqSkin(F, 0, L, y0, hi, b.wall, b.mat); upper(g0, g1, y1, up);
      lqBar(F, a - 0.2, z + 0.2, y0 + 0.3, hi - 0.35, 0.16, pale, 0, "fetu"); sbQ(F, a, z, 0.172, y0 + 0.5, hi - 0.55, shade(pale, 0.42)); const nx = sbRound(w / 0.75, 4, 8), ny = sbRound((hi - y0 - 1) / 0.75, 3, 12), px = w / nx, py = (hi - y0 - 1.05) / ny, m = s.mark();
      for (let i = 0; i < nx; i++) sbQ(F, a + px * i - 0.045, a + px * i + 0.045, 0.2, y0 + 0.5, hi - 0.55, pale); for (let j = 0; j < ny; j++) sbQ(F, a, z, 0.21, y0 + 0.5 + py * j - 0.045, y0 + 0.5 + py * j + 0.045, pale);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const t = a + px * (i + 0.5), y = y0 + 0.5 + py * (j + 0.5); sbTri(F, [t - px * 0.3, 0.19, y], [t + px * 0.3, 0.19, y], [t, 0.19, y + py * (i + j & 1 ? 0.34 : -0.34)], [0, 1, 0], pale); } s.fineFrom(m);
      lqBar(F, g0 - 0.2, g1 + 0.2, y2 - 0.7, y2 - 0.5, 0.55, hot);
    } else if (kind === "panels") {
      const n = sbRound(L / 2.7, 4, 9), p = L / n, tone = [hot, pale, lerpColor(hot, pale, 0.45)]; sbQ(F, 0, L, 0, y0, hi, shade(pale, 0.9));
      for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) { const y = y1 + fh * f, big = f === 0; sbPic(F, p * i + 0.09, p * (i + 1) - 0.09, 0.016, y + (big ? 0.95 : 1.25), y + fh - 0.45, SB_TWO, 0xffffff, K.cell++); sbQ(F, p * i + 0.09, p * (i + 1) - 0.09, 0.016, y + 0.12, y + (big ? 0.85 : 1.15), tone[(i * (1 + Mi(8, 2)) + f + Mi(9, 3)) % 3]); }
      const m = s.mark(); for (let i = 0; i <= n; i++) lqBar(F, p * i - 0.06, p * i + 0.06, y0, hi - 0.1, 0.14, metal, 0, "fe"); s.fineFrom(m); for (let f = 1; f < up; f++) lqBar(F, 0, L, y1 + fh * f - 0.3, y1 + fh * f + 0.05, 0.1, pale, 0, "ftu");
    } else if (kind === "frame") {
      const w = 0.5 + M(6) * 0.4, yt = hi; for (const t of [0.01, L - w - 0.01]) lqBar(F, t, t + w, y0, yt, 0.12, pale, -rec, "fe"); lqBar(F, w, L - w, yt - w, yt, 0.12, pale, -rec, "ftu"); lqBar(F, w, L - w, y0, y0 + 0.4, 0.12, pale, -rec, "ftu");
      sbQ(F, w, L - w, -rec + 0.01, y0 + 0.4, yt - w, hot); for (let f = 0; f < up; f++) lit(w + 0.1, L - w - 0.1, y1 + fh * f + (f ? 0.8 : 0.55), y1 + fh * f + fh - 0.55, -rec + 0.025); sbWall(F, 0, -rec, L, -rec, 0, -1, top, yt, shade(pale, 0.8)); sbFlat(F, 0.01, L - 0.01, -rec, 0, yt + 0.004, pale);
    } else {
      const c = L * (left ? 0.36 : 0.64), o = Math.min(0.6, F.high - 0.05), [a0, a1, g0, g1] = left ? [0, c, c, L] : [c, L, 0, c], tall = hi + 1.1; lqSkin(F, g0, g1, y0, hi, b.wall, b.mat); upper(g0 + 0.5, g1 - 0.4, y1, up);
      // (The taller volume is a blank panel with one upright slot of glass.)
      lqBar(F, a0, a1, y0 + 0.04, tall, o, hot, -0.3, "fetu"); const m0 = a0 + (a1 - a0) * (left ? 0.62 : 0.2), m1 = m0 + Math.min(1.5, (a1 - a0) * 0.22); sbQ(F, m0 - 0.12, m1 + 0.12, o + 0.013, y0 + 0.6, tall - 0.6, metal); sbStrip(F, m0, m1, o + 0.027, y1 + 0.7, (tall - 1.4 - y1) / up, up, sbVar(FACADE.CURTAIN, 3), 0, 64, 0xffffff, K.cell); sbWall(F, a0 + 0.02, -0.3, a1 - 0.02, -0.3, 0, -1, top, tall, shade(hot, 0.8));
      const f = s.mark(); for (let i = 1; i < 5; i++) { const y = y0 + (tall - y0) * i / 5; for (const [p, r] of [[a0 + 0.05, m0 - 0.14], [m1 + 0.14, a1 - 0.05]]) if (r - p > 0.3) sbQ(F, p, r, o + 0.013, y - 0.025, y + 0.025, shade(hot, 0.72)); } s.fineFrom(f); lqBar(F, g0 + (left ? 0.02 : 0), g1 - (left ? 0 : 0.02), y2 - 0.62, y2 - 0.42, 0.5, pale);
    }
    if (tiled) lqEave(F, 0, L, top + 0.1, K.tile, shade(b.accent, 0.8), { h: 1.2, back: 0.35 }); else if (kind !== "frame" && kind !== "volumes") { lqBar(F, 0, L, hi - 0.02, hi + 0.2, 0.18, kind === "panels" ? metal : pale, -0.3); sbWall(F, 0.02, -0.3, L - 0.02, -0.3, 0, -1, top, hi, shade(b.wall, 0.8)); }
    else if (kind === "volumes") { const [p, r] = left ? [L * 0.36, L] : [0, L * 0.64]; lqBar(F, p + (left ? 0.02 : 0), r - (left ? 0 : 0.02), hi - 0.02, hi + 0.18, 0.12, pale, -0.3); sbWall(F, p, -0.3, r, -0.3, 0, -1, top, hi, shade(b.wall, 0.8)); }
  }
  lqDeck(b, s, sbBehind(b, R, rec + 0.08), top, 0.35, b.wall); sbRoofTop(b, s, { ...R, n0: R.n0 + 2 }, top, rnd, { house: true, units: 3 });
};

// ---- banks -------------------------------------------------------------------------------------------------------------
// A savings bank: small deep windows in a solid base, and a banking floor over it. An old one has stone piers, one great arch or a hipped roof of
// tiles, and a later one a blank block over a slot of glass, thin columns before a glass wall, or brick piers under an eave.
const lqLanternbank: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), late = b.year > 1950, K = lqStart(b, s, rnd, 4.2, 3.7 + M(1) * 0.3), { R, W, fr, y1, up, top, fh } = K, kind = (late ? (["slab", "columns", "brick", "slab", "columns", "hall"] as const) : (["piers", "arch", "hall", "piers", "arch", "hall"] as const))[Mi(2, 6)], stone = lerpColor(b.wall, b.trim, 0.35), base = shade(kind === "brick" ? b.wall : stone, 0.8), rec = kind === "columns" ? 0.9 : 0.35, metal = [0x33403c, 0x4d4236, 0x3a4046][Mi(3, 3)], red = lerpColor(shade(b.accent, 0.9), stone, 0.25);
  sbGround(b, s, R, SB_G, y1, base, fr, 0.3, FACADE.PUNCHED); sbBody(b, s, R, y1, top, stone, fr, rec + 0.06, FACADE.PUNCHED, up);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, h = top - y1; lqBaseEnds(b, F, 3.1, y1, 0.3, base); lqEnds(F, y1, top, rec + 0.06, stone);
    sbBase(b, F, { y1, head: 3.1, pitch: 3.2, pier: 0.7, rec: 0.24, c: base, mat: "stone", entry: late ? "glass" : "stone", fill: () => "window" }); lqBar(F, 0, L, y1 - 0.25, y1 + 0.1, 0.22, stone);
    if (kind === "piers" || kind === "brick") {
      const n = sbRound(L / (kind === "piers" ? 2.7 : 3.3), 3, 6), pw = kind === "piers" ? 0.75 : 1.1, p = (L - pw) / n, c = kind === "brick" ? b.wall : stone, yt = top - 0.7; for (let i = 0; i < n; i++) sbStrip(F, p * i + pw, p * (i + 1), -rec, y1 + 0.1, (yt - y1 - 0.1) / up, up, sbVar(FACADE.OFFICE, kind === "piers" ? 3 : 2), 6, 122, metal, K.cell++);
      for (let i = 0; i <= n; i++) lqBar(F, i ? p * i : 0, i < n ? p * i + pw : L, y1 + 0.1, yt, kind === "piers" && i > 0 && i < n ? 0.12 : 0, c, -rec, "fe"); lqSkin(F, 0, L, yt, top, c, "stone"); sbFlat(F, 0.02, L - 0.02, -rec, 0, yt, shade(c, 0.6), -1); const m = s.mark(); for (let f = 1; f < up; f++) for (let i = 0; i < n; i++) lqBar(F, p * i + pw, p * (i + 1), y1 + fh * f - 0.4, y1 + fh * f + 0.35, -rec + 0.14, metal, -rec, "ftu"); s.fineFrom(m);
    } else if (kind === "arch") {
      const w = Math.min(q ? 3 : L * 0.42, h * 0.95, 4.6), n = q ? sbRound(L / 4.4, 2, 3) : 1, p = L / n; for (let i = 0; i < n; i++) { const t = p * (i + 0.5), a = t - w / 2, z = t + w / 2, r = Math.min(w / 2, h * 0.42), yt = top - 0.55, ys = yt - r; lqSkin(F, p * i, a, y1 + 0.1, yt, stone, "stone"); lqSkin(F, z, p * (i + 1), y1 + 0.1, yt, stone, "stone"); sbArch(F, a, z, ys, r, yt, 0, stone, 8); sbWall(F, a, -rec, a, 0, 1, 0, y1 + 0.1, ys, shade(stone, 0.7)); sbWall(F, z, -rec, z, 0, -1, 0, y1 + 0.1, ys, shade(stone, 0.7)); lqGlass(K, F, a, z, y1 + 0.1, yt, -rec, 3, SB_THREE, metal); const m = s.mark(); lqRing(F, t, ys, w / 2, r, 0.32, 0.045, b.trim); s.fineFrom(m); for (const x of [a - 0.42, z + 0.02]) lqBar(F, x, x + 0.4, y1 + 0.1, ys, 0.12, b.trim, 0, "fet");
        if (!q && a > 2) for (const x of [a / 2, L - a / 2]) lqRows(K, F, x - 1, x + 1, 1, y1 + 0.2, h / up, up, "sash"); }
      lqSkin(F, 0, L, top - 0.55, top, stone, "stone");
    } else if (kind === "hall") { lqSkin(F, 0, L, y1 + 0.1, top, stone, b.mat === "brick" ? "brick" : "stone"); const n = q ? sbRound(L / 3.6, 2, 4) : M(5) < 0.5 ? 3 : sbRound(L / 2.6, 3, 5), p = L / n, w = p * 0.62, a = y1 + 0.55, z = top - 0.95;
      for (let i = 0; i < n; i++) { const t = p * (i + 0.5); sbQ(F, t - w / 2 - 0.12, t + w / 2 + 0.12, 0.014, a - 0.12, z + 0.12, b.trim); sbStrip(F, t - w / 2, t + w / 2, 0.028, a, (z - a) / up, up, sbVar(FACADE.OFFICE, 3), 6, 122, b.trim, K.cell++); for (let f = 1; f < up; f++) sbQ(F, t - w / 2, t + w / 2, 0.042, a + (z - a) * f / up - 0.28, a + (z - a) * f / up + 0.28, red); }
      for (let i = 0; i <= n; i++) { const t = Math.max(0.02, Math.min(L - 0.4, p * i - 0.19)); lqBar({ ...F, c0: false, c1: false }, t, t + 0.38, y1 + 0.1, top - 0.55, 0.14, red, 0, "fe"); } lqBar(F, 0, L, top - 0.55, top - 0.1, 0.18, red, 0, "fu"); }
    else if (kind === "slab") { const c = lerpColor(stone, b.trim, 0.3), g = y1 + 1.15; sbQ(F, 0, L, -rec, y1 + 0.1, g, SB_DARK); lqGlass(K, F, 0, L, y1 + 0.1, g, -rec + 0.012, sbRound(L / 1.9, 4, 8), SB_FOUR, metal); lqSkin(F, 0, L, g, top + 0.8, c, "stone"); sbFlat(F, 0, L, -rec, 0, g, shade(c, 0.6), -1); const w = 1 + M(5) * 0.8, k = M(6) < 0.5 ? L * 0.16 : L * 0.84 - w; if (!q) { sbQ(F, k - 0.12, k + w + 0.12, 0.014, g + 0.5, top + 0.2, red); sbStrip(F, k, k + w, 0.03, g + 0.62, (top - g - 0.54) / up, up, sbVar(FACADE.OFFICE, 2), 6, 122, metal, K.cell); } const m = s.mark(), v = sbRound(L / 1.9, 4, 8); for (let i = 1; i < v; i++) sbQ(F, L * i / v - 0.02, L * i / v + 0.02, 0.012, g, top + 0.8, shade(c, 0.82)); s.fineFrom(m); }
    else { const n = sbRound(L / 2.5, 3, 7), yt = top - 0.3; sbQ(F, 0, L, -rec + 0.01, y1 + 0.1, yt, metal); for (let i = 0; i < n; i++) sbStrip(F, L * i / n + 0.06, L * (i + 1) / n - 0.06, -rec + 0.025, y1 + 0.1, (yt - y1 - 0.1) / up, up, sbVar(FACADE.OFFICE, 2), 6, 122, metal, K.cell++); sbFlat(F, 0, L, -rec, 0, y1 + 0.1, shade(stone, 0.9)); for (const [on, t] of [[F.c0, 0.02], [F.c1, L - rec]] as const) if (on) sbWall(F, t, -rec - 0.01, t + rec - 0.02, -rec - 0.01, 0, -1, y1 + 0.1, yt, metal); for (let i = 0; i <= n; i++) { const t = Math.max(0.05, Math.min(L - 0.33, L * i / n - 0.14)); lqBar({ ...F, c0: false, c1: false }, t, t + 0.28, y1 + 0.1, yt, 0, b.trim, -0.3, "fe"); } lqBar(F, 0, L, yt, top + 0.37, 0.6, b.trim, -rec - 0.1); avBack(F, top - 0.2, top + 0.37, shade(b.trim, 0.8), -rec - 0.1); }
    // (The hall's own roof turns every corner; the rest end in a cornice, an eave or a plain edge.)
    if (kind === "brick") lqTop(K, F, "eave", top); else if (kind === "piers") lqTop(K, F, M(7) < 0.35 ? "eave" : "cornice", top, stone, "stone"); else if (kind === "arch") lqTop(K, F, M(7) < 0.4 ? "step" : "coped", top, stone, "stone", 1.1); else if (kind === "slab") { lqBar(F, 0, L, top + 0.78, top + 0.95, 0.06, metal, -0.42); avBack(F, top, top + 0.95, shade(stone, 0.8), -0.42); }
  }
  if (kind === "hall") {
    const D = Math.min(b.d, 9); for (const k of fr) lqEave(sbFace(b, s, R, k), 0, k ? b.d : W, top + 0.02, K.tile, red, { out: 0.8, h: 0.8, back: 0.9 }); const T: SbRect = { a0: R.a0 + 0.95, a1: R.a1 - 0.95, n0: R.n0 + 0.95, n1: R.n0 + D };
    if (M(8) < 0.4) { sbBody(b, s, T, top, top + 1.5, red, []); lqHip(b, s, T, top + 1.5, 2.1, 0.7, K.tile, red); } lqDeck(b, s, { ...R, n0: R.n0 + 0.92 }, top, 0, b.wall);
  } else { lqDeck(b, s, sbBehind(b, R, Math.max(rec + 0.07, 0.31)), top, 0.35, stone); sbRoofTop(b, s, { ...R, n0: R.n0 + 1.5 }, top, rnd, { house: M(9) < 0.5, units: 2 }); }
};

// ---- food markets -----------------------------------------------------------------------------------------------------------
// Crates of fruit and greens on a sloped bench from t0 to t1, between o0 at the back and o1 at its foot.
function lqCrates(K: LqKit, F: SbFace, t0: number, t1: number, o0: number, o1: number) {
  const { s, rnd } = K, n = sbRound((t1 - t0) / 0.72, 2, 6), p = (t1 - t0) / n, top = [0x5f8f3a, 0xd9812b, 0xc23b2c, 0x8fae4a, 0xe0b83c, 0xe8e2cc, 0x6d3f6a], from = Math.floor(rnd() * 7), y = SB_G, om = (o0 + o1) / 2;
  sbQ(F, t0, t1, o1, y, y + 0.55, 0x8d6d47); for (const [t, k] of [[t0, -1], [t1, 1]]) sbSlope(F, [t, o1, y], [t, o1, y + 0.55], [t, o0, y + 1.05], [t, o0, y], [k, 0, 0], 0x75593a); sbSlope(F, [t0, o1, y + 0.55], [t1, o1, y + 0.55], [t1, o0, y + 1.05], [t0, o0, y + 1.05], [0, 1, 1], 0x9c7a50);
  const m = s.mark(); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = t0 + p * i + 0.05, z = t0 + p * (i + 1) - 0.05, u = k ? om : o1 - 0.03, v = k ? o0 + 0.03 : om, h = (o: number) => y + 0.6 + 0.5 * (o1 - o) / (o1 - o0); sbSlope(F, [a, u, h(u)], [z, u, h(u)], [z, v + 0.05, h(v)], [a, v + 0.05, h(v)], [0, 1, 1], top[(from + i * 3 + k * 2) % 7]); } s.fineFrom(m);
}
// A greengrocer's, fishmonger's or dry-goods hall: wide openings set back under a deep canopy, with crates in them. The model picks the canopy and
// what is over it: a stepped, bowed or corbelled brick front, a row of high windows, a pitched roof, or a storey of stores.
const lqLanternmarket: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K = lqStart(b, s, rnd, 4.85, 3.2), { R, fr, y1, up, top, W, fh } = K, rec = 1.05, cap = (["step", "corbel", "bow", "high", "pitch", "raised", "coped"] as const)[Mi(2, 7)], win = (["steel", "sash", "wide", "arch", "pair"] as const)[Mi(3, 5)], roofed = Mi(4, 3), c = [shade(b.wall, 0.85), lerpColor(b.trim, b.wall, 0.2), K.paint][Mi(5, 3)], canopy = [SB_METAL, K.paint, shade(b.trim, 0.8)][Mi(6, 3)], shut = M(7), high = cap === "high" ? 1.5 : 0, end = top + high;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.BRICK); if (end > y1) sbBody(b, s, R, y1, end, b.wall, fr, 0.06, FACADE.BRICK, Math.max(1, up));
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, E = q ? null : entryOf(b), D = b.door - F.a, k0 = q ? L : E ? E.keep[0] - F.a - 0.1 : D - 1.25, k1 = q ? L : E ? E.keep[1] - F.a + 0.1 : D + 1.25; lqBaseEnds(b, F, 3.25, y1, rec + 0.06, c);
    // (A side street's openings are shallow where the door stands at that corner, since they would come out in its recess.)
    const set = q && (q === 1 ? b.door - b.a0 : b.a1 - b.door) < 2.6 ? 0.35 : rec; if (set < rec && !F.c1) sbWall(F, L - 0.015, -rec - 0.06, L - 0.015, -set, 1, 0, SB_G, SB_G + 3.25, shade(b.wall, 0.85));
    sbBase(b, F, { y1, head: 3.25, pitch: 4.1, pier: 0.28, rec: set, c, entry: "plain", fill: (i, n): SbFill => (shut < 0.3 && n > 1 && i === n - 1 ? "roller" : M(8) < 0.5 ? "shop" : "oldshop") });
    // The benches stand in the openings and come out to the front wall's own line, clear of the door.
    const segs = (q ? [[0, Math.min(L, 9)]] : [[0, k0], [k1, L]]).filter(([a, z]) => z - a > 1.7); for (const [a, z] of q ? [[0, L]] : [[0, k0], [k1, L]]) if (z - a > 0.05) sbFlat(F, a + 0.02, z - 0.02, -set, -0.01, SB_G + 0.012, 0x8f8a80);
    if (set === rec) for (const [a, z] of segs) { const n = sbRound((z - a) / 4.1, 1, 8), p = (z - a) / n; for (let i = 0; i < n; i++) if (p > 1.6 && (n === 1 || rnd() < 0.85)) lqCrates(K, F, a + p * i + 0.4, a + p * (i + 1) - 0.4 - (p > 3.4 ? 0.9 : 0), -0.88, Math.min(0.12, F.low - 0.1)); }
    // The canopy, flat or sloping, on its rods.
    const o = Math.min(F.high - 0.02, fr.length > 1 ? 0.84 : 9), y = SB_LOW + 0.03; if (roofed === 1) { const a = F.c0 ? -o : 0.015, z = F.c1 ? L + o : L - 0.015; sbSlope(F, [a, o, y + 0.12], [z, o, y + 0.12], [z + (F.c1 ? -o : 0), 0.02, y + 0.62], [a + (F.c0 ? o : 0), 0.02, y + 0.62], [0, 1, 1], canopy); lqBar(F, 0, L, y, y + 0.12, o, shade(canopy, 0.8), 0, "fu"); const m = s.mark(), n = sbRound(L / 0.7, 6, 20); for (let i = 1; i < n; i++) { const t = L * i / n; sbSlope(F, [t - 0.03, o, y + 0.16], [t + 0.03, o, y + 0.16], [t + 0.03, 0.02, y + 0.66], [t - 0.03, 0.02, y + 0.66], [0, 1, 1], shade(canopy, 0.84)); } s.fineFrom(m); }
    else { lqBar(F, 0, L, y, y + (roofed ? 0.36 : 0.26), o, canopy); const m = s.mark(), n = sbRound(L / 3.5, 2, 5); for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; sbSlope(F, [t - 0.03, o - 0.12, y + 0.26], [t + 0.03, o - 0.12, y + 0.26], [t + 0.03, 0.02, y + 1.1], [t - 0.03, 0.02, y + 1.1], [0, 1, 1], SB_IRON); } s.fineFrom(m); }
    if (up) { if (!high) lqEnds(F, y1, top, 0.06, b.wall); lqSkin(F, 0, L, y1, top, b.wall, b.mat); lqRows(K, F, 0.2, L - 0.2, sbRound(L / (win === "sash" || win === "arch" ? 2.3 : 3), 2, 6), y1, fh, up, win, !!q); }
    if (cap === "high") { lqSkin(F, 0, L, top, end, b.wall, b.mat); lqGlass(K, F, 0.4, L - 0.4, top + 0.2, end - 0.2, 0.016, sbRound(L / 1.9, 3, 7), SB_STEEL, b.trim); lqBar(F, 0, L, end - 0.02, end + 0.2, 0.35, b.trim); avBack(F, end, end + 0.2, shade(b.wall, 0.8), -0.01); avLid(F, end + 0.01, 0.26, b.wall); lqEnds(F, y1, end, 0.06, b.wall); }
    else if (cap !== "pitch") { lqTop(K, F, cap, top, b.wall, b.mat, up ? 0.8 : 1.3); }
  }
  if (cap === "pitch") { const D = Math.min(b.d - 0.5, 9); lqPitch(b, s, R, top + 0.12, D, 2.2 + M(9) * 0.6, M(10) < 0.5 ? b.roof : SB_METAL, b.wall); lqDeck(b, s, { ...R, n0: R.n0 + D }, top, 0.3, b.wall); }
  else { lqDeck(b, s, sbBehind(b, R, 0.31), end, 0.35, b.wall); if (!up && M(11) < 0.5 && W > 7) { const x = R.a0 + W * 0.3; sbBlock(b, s, x, x + W * 0.4, R.n0 + 3, R.n0 + 6, end, end + 1.1, shade(b.trim, 0.8)); } else sbRoofTop(b, s, R, end, rnd, { units: 2 }); }
};

// ---- new flats ---------------------------------------------------------------------------------------------------------------
// Flats of our time over glass shops. The model picks their balconies (cut into the front, standing out from it in stacks or in turn), a frame of deep
// bays, or two volumes of two materials, and whether the top storey stands back.
const lqLanternflats: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), K0 = lqStart(b, s, rnd, 4.4, 3.02 + M(1) * 0.15), set = M(2) < 0.55, up = K0.up - (set ? 1 : 0), top = K0.y1 + up * K0.fh, K = { ...K0, up, top }, { R, W, fr, y1, fh } = K;
  const kind = (["inset", "stacks", "frame", "twin", "turns", "inset"] as const)[Mi(3, 6)], rail = (["glass", "bars", "panel"] as const)[Mi(4, 3)], metal = [0x3a4046, 0x565b5e, 0x5b5148][Mi(5, 3)], two = [lerpColor(b.accent, 0x6d6a66, 0.55), metal, lerpColor(b.trim, b.wall, 0.3)][Mi(6, 3)], deep = 1.45, rc = rail === "panel" ? two : metal, slab = shade(lerpColor(b.trim, b.wall, 0.3), 0.92), mat: Material = b.mat;
  const wells: [number, number][] = kind === "inset" ? (W < 11 ? (M(7) < 0.5 ? [[W * 0.3, W * 0.7]] : [[0.5, W * 0.45]]) : M(7) < 0.5 ? [[0.55, W * 0.26], [W * 0.74, W - 0.55]] : [[W * 0.18, W * 0.4], [W * 0.6, W * 0.82]]) : kind === "twin" ? [[W * (0.5 + (M(7) - 0.5) * 0.25) - 1.1, W * (0.5 + (M(7) - 0.5) * 0.25) + 1.1]] : [];
  lqShops(K, Mi(8, 4), true); const rec = kind === "frame" ? 0.4 : 0.06; if (wells.length) lqWells(K, y1, top, up, wells, deep); else sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, FACADE.PUNCHED, up);
  // A bay of glass the height of the flats: one strip, with a panel or a slim pier beside it.
  const bay = (F: SbFace, t0: number, t1: number, c: number, look: number) => { const w = t1 - t0; if (w < 1.3) return; const n = w > 6 ? 2 : 1, p = w / n, tile = sbVar(FACADE.OFFICE, look === 1 ? 0 : 2); for (let i = 0; i < n; i++) { const g = look === 1 ? Math.min(p * 0.5, 1.7) : Math.min(p * 0.7, 2.9), sill = look === 1 ? 0.14 : 0.59, a = t0 + p * i + (look === 2 ? p * 0.12 : (p - g) / 2); for (let f = 0; f < up; f++) { const y = y1 + fh * f; sbPic(F, a, a + g, 0.028, y + sill, y + fh - 0.4, [tile, 6, 10, 122, 94], 0xffffff, K.cell + i * 5, f); const m = s.mark(); sbQ(F, a - 0.07, a + g + 0.07, 0.014, y + sill - 0.06, y + fh - 0.33, c); s.fineFrom(m); } K.cell += 3; if (look === 2 && p * 0.88 - g > 0.6) sbStrip(F, a + g + 0.12, a + g + 0.12 + Math.min(0.6, p * 0.88 - g - 0.3), 0.02, y1, fh, up, FACADE.BLANK, 20, 60, shade(c, 1.2)); }
  };
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, look = Mi(9, 3); lqEnds(F, y1, top, wells.length ? (q ? 0.06 : 0.015) : rec + 0.06, b.wall); const bands = M(10) < 0.45;
    if (q) { lqSkin(F, 0, L, y1, top, b.wall, mat); const n = sbRound(L / 4.2, 2, 4); const x = kind === "frame" ? 0.45 : 0, p = (L - x) / n; for (let i = 0; i < n; i++) bay(F, x + p * i, x + p * (i + 1), metal, look); if (bands && (kind === "stacks" || kind === "turns")) for (let f = 1; f < up; f++) lqBar(F, 0, L, y1 + fh * f - 0.12, y1 + fh * f + 0.1, 0.05, slab, 0, "ft"); }
    else if (wells.length) {
      let at = 0, i = 0; for (const [t0, t1] of [...wells, [L, L]] as const) { const c = kind === "twin" && i ? two : b.wall; lqSkin(F, at, t0, y1, top, c, kind === "twin" && i ? "metal" : mat); bay(F, at, t0, metal, look); at = t1; i++; }
      for (const [t0, t1] of wells) lqWellIn(K, F, t0, t1, y1, fh, up, deep, rail, rc, slab, t1 - t0 > 4 ? 2 : 1);
      if (kind === "twin") { const x = wells[0][1]; lqBar(F, x, L, y1 + 0.1, top + 0.9, 0.35, two, 0, "etu"); lqSkin(F, x, L - 0.015, y1 + 0.1, top + 0.9, two, "metal", 0.35); avBack(F, top, top + 0.9, shade(two, 0.8), 0, x, L); sbFlat(F, x, L - 0.015, -0.33, 0, top + 0.01, shade(b.wall, 0.85)); const G: SbFace = { ...F, n: F.n - 0.35, low: F.low - 0.35, high: F.high - 0.35 }; bay(G, x, L, metal, (look + 1) % 3); }
    } else if (kind === "frame") {
      const n = sbRound(L / 3.3, 3, 6), pw = 0.42, p = (L - pw) / n; for (let i = 0; i < n; i++) sbStrip(F, p * i + pw, p * (i + 1), -rec, y1 + 0.08, (top - y1 - 0.08) / up, up, sbVar(FACADE.OFFICE, 2), 4, 124, metal, K.cell++);
      for (let i = 0; i <= n; i++) lqBar(F, i ? p * i : 0, i < n ? p * i + pw : L, y1 + 0.08, top, 0.02, b.wall, -rec, "fe"); for (let f = 0; f <= up; f++) if (f === 0 || f === up || f % 2 === (M(11) < 0.5 ? 0 : f % 2)) lqBar(F, 0.02, L - 0.02, y1 + fh * f - (f ? 0.4 : -0.08), y1 + fh * f + (f === up ? 0 : 0.3), 0, b.wall, -rec, "ftu");
      const m = s.mark(); for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) if ((i * 2 + f + b.model) % 3 === 0) { const y = y1 + fh * f + 0.3; sbQ(F, p * i + pw, p * i + pw + p * 0.26, -rec + 0.03, y, y + fh - 0.7, two); } else lqRail(F, p * i + pw, p * (i + 1), y1 + fh * f + 0.3, -0.06, "bars", metal); s.fineFrom(m);
    } else {
      lqSkin(F, 0, L, y1, top, b.wall, mat); const n = sbRound(L / 4.4, 2, 4), p = L / n; for (let i = 0; i < n; i++) bay(F, p * i, p * (i + 1), metal, look);
      if (bands) for (let f = 1; f < up; f++) lqBar(F, 0, L, y1 + fh * f - 0.12, y1 + fh * f + 0.1, 0.05, slab, 0, "ft");
      for (let i = 0; i < n; i++) for (let f = kind === "turns" ? 0 : 1; f < up; f++) if (kind === "stacks" ? n < 3 || (i % 2 === 0) === (M(7) < 0.5) : (i + f) % 2 === 0) lqBalcony(F, p * i + 0.4, p * (i + 1) - 0.4, y1 + fh * f + 0.3, 0.85, rail, rc, slab);
    }
    const a = F.c0 ? 0 : 0.015, z = F.c1 ? L : L - 0.015, x = kind === "twin" && !q ? wells[0][1] - 0.02 : z; lqCrest(F, [[a, top + (set ? 0.75 : 0.9)], [x, top + (set ? 0.75 : 0.9)]], top, kind === "frame" ? b.wall : b.wall, metal, mat);
  }
  lqDeck(b, s, sbBehind(b, R, Math.max(0.31, rec + 0.07)), top, 0.35, b.wall);
  if (set) {
    const T: SbRect = { a0: R.a0 + (fr.includes(1) ? 1.6 : 0.3), a1: R.a1 - (fr.includes(2) ? 1.6 : 0.3), n0: R.n0 + 2.2, n1: R.n1 - 0.6 }, h = 2.95, F = sbFace(b, s, T, 0); sbBody(b, s, T, top, top + h, two, [0], 0.06); sbQ(F, 0, F.L, 0, top, top + h, two); lqGlass(K, F, 0.4, F.L - 0.4, top + 0.15, top + h - 0.35, 0.014, sbRound(F.L / 2.4, 2, 7), SB_GLASS, metal);
    lqBar({ ...F, c0: false, c1: false, high: 2 }, 0.03, F.L - 0.03, top + h, top + h + 0.2, 0.9, metal, 0, "ftue"); lqDeck(b, s, T, top + h + 0.02, 0.18, two); sbRoofTop(b, s, { ...T, n0: T.n0 + 1 }, top + h, rnd, { units: 2 });
  } else sbRoofTop(b, s, { ...R, n0: R.n0 + 1.5 }, top, rnd, { house: true, units: 2, c: two });
};

const LQ_SHOP_DOORS = [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 2, 0, 0.8], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 1 }];
const LQ_GLASS_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 2 }];
export const LANTERN_TYPES: Record<string, BuildingType> = {
  lanternshop: { draw: lqLanternshop, years: [1878, 1908], width: [5.4, 9], depth: [11, 14.6], floors: [3, 6], mats: ["brick"], shop: "always", corner: "may", entries: LQ_SHOP_DOORS, done: ["storey", "reface", "bricked"] },
  assochall: { draw: lqAssochall, years: [1908, 1965], width: [7, 16], depth: [11, 18], floors: [3, 6], mats: ["brick", "stone", "stucco"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 1 }, { e: [ENTRY.flush, 4], w: 2, y: [1935, 1965] }], done: ["storey", "bricked"] },
  teahouse: { draw: lqTeahouse, years: [1905, 1960], width: [5.4, 9], depth: [10, 14.6], floors: [2, 3], mats: ["brick", "stucco"], shop: "always", corner: "may", entries: LQ_SHOP_DOORS, done: ["bricked"] },
  banquethall: { draw: lqBanquethall, years: [1950, 1988], width: [11, 24], depth: [11, 20], floors: [2, 4], mats: ["stucco", "concrete", "brick", "tile"], shop: "always", corner: "may", mid: true, entries: LQ_GLASS_DOORS, done: ["solar"] },
  lanternbank: { draw: lqLanternbank, years: [1920, 1985], width: [8, 15], depth: [11, 18], floors: [2, 4], mats: ["stone", "brick"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3, y: [1920, 1955] }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2, y: [1920, 1955] }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2, y: [1945, 1985] }], done: ["solar"] },
  lanternmarket: { draw: lqLanternmarket, years: [1890, 1960], width: [6, 15], depth: [11, 18], floors: [1, 2], mats: ["brick", "stucco"], shop: "always", corner: "may", mid: true, entries: [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 2, 0, 0.8], w: 1.5 }, { e: [ENTRY.flush, 0], w: 1.5 }], done: ["bricked", "solar"] },
  lanternflats: { draw: lqLanternflats, years: [1986, 2022], width: [8, 20], depth: [11, 20], floors: [5, 8], mats: ["brick", "metal", "stucco"], shop: "always", corner: "may", mid: true, entries: LQ_GLASS_DOORS, done: ["solar"] },
};
