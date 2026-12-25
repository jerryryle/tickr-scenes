// The buildings over a railway's tracks and round its stations, on street fronts (streetbuild.ts): offices, hotels,
// ticket offices, arcades and towers.
//
// They are put together with the kit of streetblocks.ts: solid boxes with a skin on each face (SbFace) that shows. This file
// adds a street arcade that makes room for the entrance (tcArcade), upper walls whose windows stand back between piers
// (tcShaft), light courts (tcCourts), and steep roofs drawn from a profile (tcRise). A steep roof has the building's own
// roof colour (TcKit.cu), and a flat one is tarred.
//
// What stays past Batch.fineFrom's distance is the boxes, the glass, the window strips, the broad piers and bands, and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbEntry, SbFace, SbP3, SbRect, SbWin } from "./streetblocks.ts";
import { avBack, avEnds } from "./streetavenues.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { FACADE } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import {
  SB_ARCHED, SB_DARK, SB_G, SB_GLASS, SB_LOW, SB_SASH, SB_STEEL, SB_THREE, SB_TWO, sbArch, sbBar, sbBlock, sbBody, sbEntry, sbFace, sbFlat, sbFronts,
  sbGround, sbIn, sbLot, sbModel, sbOwnEntry, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSkin, sbSlope, sbStorey, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const TC_LINE = SB_G + 34;   // the top of the main cornice that Terminal City's buildings share
const TC_MAX = 98;           // m: no tower's top storey passes it
const TC_PANE: SbCrop = [sbVar(FACADE.OFFICE, 3), 6, 42, 122, 102];   // plate glass in two lights
const TC_REC = 0.3;          // m the windows of an upper wall stand back from its piers

interface TcKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[];
  cu: number;                  // the steep roofs' colour
  pale: number; dark: number;  // the building's light stone or paint, and its dark
  cell: number;
  lean: boolean;               // whether it is so wide, or has so many fronts, that more of it goes afar
}
const tcLight = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
// (`b` in the kit is the building with its flat roofs' colour. Snow whitens a flat roof, and dusts a steep one.)
function tcStart(o: Building, s: Batch, rnd: Rand): TcKit {
  const { M, Mi } = sbModel(o), snow = DC.plan?.climate?.snowCover, R = sbLot(o), lit = tcLight(o.trim) > 128;
  const b = { ...o, roof: snow ? 0xdde5ea : lerpColor(0x65645f, o.roof, 0.12) };
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, d: o.d, fr: sbFronts(o), cu: snow ? lerpColor(o.roof, 0xe8eef2, 0.55) : o.roof, pale: lit ? o.trim : lerpColor(o.wall, 0xf0e6d0, 0.55), dark: lit ? o.accent : o.trim, cell: Math.floor(rnd() * 40), lean: sbFronts(o).length > 1 || o.a1 - o.a0 > 20 };
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only the front stays afar, and that only when it is 0.55 m or more both ways.
function tcBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// Whether R stands against a neighbour's side of the lot at end k.
const tcFlush = (b: Building, R: SbRect, k: 0 | 1) => b.flank[k] !== "street" && (k ? b.a1 - R.a1 : R.a0 - b.a0) < 1.1;
// A face of a box, whose bars turn each corner that is clear of a neighbour.
function tcFace(K: TcKit, R: SbRect, q: number): SbFace {
  const F = sbFace(K.b, K.s, R, q); if (q === 0 || q === 3) { F.c0 = !tcFlush(K.b, R, 0); F.c1 = !tcFlush(K.b, R, 1); } return F;
}
// The faces of a box that a cornice runs round: its front, and each side clear of a neighbour.
const tcRound = (K: TcKit, R: SbRect) => [0, 1, 2].filter((q) => !q || !tcFlush(K.b, R, (q - 1) as 0 | 1)).map((q) => tcFace(K, R, q));
// A cornice `h` tall up to y: a frieze, a bed and a deep top, with blocks under it when `blocks`.
function tcCornice(F: SbFace, y: number, h: number, out: number, c: number, blocks = 0, back = -TC_REC) {
  // (Its ends show only where it stops against a neighbour.)
  const e = F.c0 && F.c1 ? "f" : "fe"; { const m = F.s.mark(), u = Math.max(0.02, F.c0 ? -back : 0), v = F.L - Math.max(0.02, F.c1 ? -back : 0); sbWall(F, u, back - 0.003, v, back - 0.003, 0, -1, y - 0.12, y, shade(c, 0.85)); F.s.fineFrom(m); }   // (its back, over a roof that lies a little lower)
  if (F.which === 3) { sbBar(F, 0, F.L, y - h * 0.6, y, out * 0.6, c, back, "ft"); return; }   // (Its top stays afar, since the roof stops short of its edge.)
  // (A strip behind both its bands closes the wall's top afar.)
  sbQ(F, F.c0 ? -0.035 : 0.02, F.L + (F.c1 ? 0.035 : -0.02), 0.035, y - h - 0.02, y - 0.02, c); { const m = F.s.mark(); sbBar(F, 0, F.L, y - h * 0.36, y, out, c, back, e + "tu"); sbBar(F, 0, F.L, y - h, y - h * 0.36, out * 0.38, shade(c, 0.9), back, e + "u"); F.s.fineFrom(m); }
  if (!blocks || F.which === 3 || (F.which && F.L < 9)) return;
  const m = F.s.mark(), n = sbRound(F.L / blocks, 2, 7); for (let i = 0; i <= n; i++) { const t = 0.3 + (F.L - 0.6) * i / n; sbBar(F, t - 0.16, t + 0.16, y - h * 0.72, y - h * 0.36, out * 0.85, shade(c, 0.96), 0, "fu"); } F.s.fineFrom(m);
}
// sbPic on a face's glass line, left out over [d0, d1] below `yd`, where the entrance's case hides it and a recess may run back past it.
function tcPane(F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, k: SbCrop, cell: number, d0: number, d1: number, yd: number) {
  const u = (t: number) => k[1] + (k[3] - k[1]) * (t - t0) / (t1 - t0), v = (y: number) => k[4] - (k[4] - k[2]) * (y - y0) / (y1 - y0), P = (a: number, z: number, ya: number, yb: number) => { if (z - a > 0.05 && yb - ya > 0.05) sbPic(F, a, z, o, ya, yb, [k[0], u(a), v(yb), u(z), v(ya)], 0xffffff, cell); };
  P(t0, d0, y0, yd); P(d1, t1, y0, yd); P(t0, t1, yd, y1);
}
// A flat band `w` wide round an arch's head.
function tcRing(F: SbFace, t0: number, t1: number, ys: number, rise: number, w: number, o: number, c: number, n = 6) {
  const m = F.s.mark(), r = (t1 - t0) / 2, P = (i: number, e: number): SbP3 => [(t0 + t1) / 2 - Math.cos(Math.PI * i / n) * (r + e), o, ys + Math.sin(Math.PI * i / n) * (rise + e)];
  for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], c); F.s.fineFrom(m);
}
// The filled head of an arch, standing on y.
function tcFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, n = 6, out = 1) {
  const P = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * h];
  for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, out, 0], c);
}
// A quad by its corners [t, o, y] in order round it, of a tile `u` across and `v` up from the first, facing roughly h.
function tcFacet(F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tile = -1, uLen = 1, vLen = 1) {
  const P = (e: SbP3): [number, number, number] => { const [x, z] = sbPt(F, e[0], e[1]); return [x, e[2], z]; }, A = P(p), B = P(q), C = P(r), D = P(v), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  if (n[0] * (H[0] - O[0]) + n[1] * h[2] + n[2] * (H[1] - O[1]) >= 0) F.s.quad(A, B, C, D, c, tile, uLen, vLen); else F.s.quad(B, A, D, C, c, tile, uLen, vLen);
}
// Eight walls round a middle [t, o], `r` to a corner, with a tile's windows, over a corbel that narrows for `foot` metres under them.
function tcDrum(F: SbFace, t: number, o: number, r: number, y0: number, y1: number, c: number, tile = -1, floors = 1, cell = 0, foot = 0) {
  const P = (i: number) => { const a = (i + 0.5) * Math.PI / 4; return [t + Math.cos(a) * r, o + Math.sin(a) * r] as const; };
  for (let i = 0; i < 8; i++) { const a = (i + 1) * Math.PI / 4, p = P(i), q = P(i + 1); sbWall(F, p[0], p[1], q[0], q[1], Math.cos(a), Math.sin(a), y0, y1, c, tile, cell + i, 1, 0, floors); if (foot) sbTri(F, [p[0], p[1], y0], [q[0], q[1], y0], [t, o, y0 - foot], [Math.cos(a), Math.sin(a), -0.6], shade(c, 0.85)); }
}
const tcCone = (F: SbFace, t: number, o: number, y: number, r: number, h: number, c: number) => { const [x, z] = sbPt(F, t, o); F.s.cone(x, y + h / 2, z, r, h, c, 8, 0, Math.PI / 8); };
const TC_DOME = [[0.85, 0], [1, 0], [0.97, 0.3], [0.82, 0.62], [0.5, 0.88], [0, 1]] as const, TC_BELL = [[1, 0], [0.92, 0.16], [0.72, 0.42], [0.36, 0.66], [0.14, 0.84], [0, 1]] as const;
// (Within it stands a plainer one, which is all that shows afar.)
const TC_DOME_IN = [[1, 0], [0.8, 0.58], [0, 1]] as const, TC_BELL_IN = [[1, 0], [0.66, 0.42], [0.13, 0.8], [0, 1]] as const;
const tcDome = (F: SbFace, t: number, o: number, y: number, r: number, h: number, c: number, bell = false) => { const [x, z] = sbPt(F, t, o); F.s.lathe(bell ? "tcbellin" : "tcdomein", bell ? TC_BELL_IN : TC_DOME_IN, x, y, z, r * 0.92, h * 0.95, c, 6); const m = F.s.mark(); F.s.lathe(bell ? "tcbell" : "tcdome", bell ? TC_BELL : TC_DOME, x, y, z, r, h, c, 10); F.s.fineFrom(m); };
const tcMid = (R: SbRect) => [(R.a1 - R.a0) / 2, -(R.n1 - R.n0) / 2] as const;
// A square in the middle of R, `q` wide.
const tcSquare = (R: SbRect, q: number): SbRect => { const a = (R.a0 + R.a1) / 2, n = (R.n0 + R.n1) / 2; return { a0: a - q / 2, a1: a + q / 2, n0: n - q / 2, n1: n + q / 2 }; };
// A finial: a thin spike and a ball.
function tcFinial(F: SbFace, t: number, o: number, y: number, h: number, c: number) { const m = F.s.mark(), [x, z] = sbPt(F, t, o); F.s.tubeSeg(x, y + h / 2, z, 0.09, h, c, 4); F.s.cone(x, y + h * 0.5, z, 0.26, h * 0.5, c, 4); F.s.fineFrom(m); }

// ---- roofs -------------------------------------------------------------------------------------------
// A steep roof on R from y by its profile, points [how far in, how high] from the eaves up. It runs straight on to a neighbour's
// wall, where its end is a plain wall in colour `wall`, as both its ends are when `plain`. It hips at any other end. It returns its flat top, which is no wider than a line on a hip or a spire.
type TcProfile = readonly (readonly [inn: number, h: number])[];
function tcRise(K: TcKit, R: SbRect, y: number, prof: TcProfile, c: number, wall: number, free = false, plain = false): SbRect {
  const { b, s } = K, F = sbFace(b, s, R, 0), W = F.L, D = R.n1 - R.n0, e0 = plain || (!free && tcFlush(b, R, 0)), e1 = plain || (!free && tcFlush(b, R, 1)), mid = e0 === e1 ? W / 2 : e0 ? 0 : W;
  const at = ([i, h]: readonly [number, number]) => { const n = Math.min(i, D / 2); let t0 = e0 ? 0.024 : Math.min(i, mid), t1 = e1 ? W - 0.024 : Math.max(W - i, mid); if (t0 > t1) t0 = t1 = mid; return { t0, t1, o0: -n, o1: -D + n, y: y + h }; };
  const L = prof.map(at);
  for (let i = 0; i + 1 < L.length; i++) {
    const p = L[i], q = L[i + 1], flat = q.y - p.y < 0.01, P: SbP3[] = [[p.t0, p.o0, p.y], [p.t1, p.o0, p.y], [p.t1, p.o1, p.y], [p.t0, p.o1, p.y]], Q: SbP3[] = [[q.t0, q.o0, q.y], [q.t1, q.o0, q.y], [q.t1, q.o1, q.y], [q.t0, q.o1, q.y]];
    const out: SbP3[] = [[0, 1, 0.3], [1, 0, 0.3], [0, -1, 0.3], [-1, 0, 0.3]];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4, end = (k === 1 && e1) || (k === 3 && e0), h: SbP3 = end ? [out[k][0], 0, 0] : flat ? [0, 0, 1] : out[k], col = end ? wall : flat ? shade(c, 0.9) : c;
      if (end && flat) continue;
      if (Math.hypot(Q[j][0] - Q[k][0], Q[j][1] - Q[k][1]) < 0.02) sbTri(F, P[k], P[j], Q[k], h, col); else sbSlope(F, P[k], P[j], Q[j], Q[k], h, col);
    }
  }
  const z = L[L.length - 1]; if (z.t1 - z.t0 > 0.1 && z.o0 - z.o1 > 0.1) sbFlat(F, z.t0, z.t1, z.o1, z.o0, z.y, shade(c, 0.88));
  return { a0: R.a0 + z.t0, a1: R.a0 + z.t1, n0: R.n0 - z.o0, n1: R.n0 - z.o1 };
}
// Profiles `inn` deep and `h` high: straight, hollow, bulging, and two slopes.
const tcLine = (inn: number, h: number): TcProfile => [[0, 0], [inn, h]];
const tcHollow = (inn: number, h: number): TcProfile => [[0, 0], [inn * 0.46, h * 0.26], [inn * 0.78, h * 0.6], [inn, h]];
const tcBulge = (inn: number, h: number): TcProfile => [[0, 0], [inn * 0.12, h * 0.42], [inn * 0.42, h * 0.8], [inn, h]];
const tcBreak = (inn: number, h: number): TcProfile => [[0, 0], [inn * 0.3, h * 0.68], [inn, h]];
const tcMansard = (k: number, inn: number, h: number) => [tcLine, tcHollow, tcBulge][k](inn, h);
// A roof for dormers to stand in: the height of its eaves and its profile.
interface TcRoof { y: number; p: TcProfile }
// How far in from the eaves a roof is `h` high.
function tcDeep({ p }: TcRoof, h: number): number { for (let i = 1; i < p.length; i++) if (p[i][1] >= h) return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * Math.max(0, h - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[p.length - 1][0]; }
const tcPeak = (w: number, kind: number) => [0.16, w * 0.75, w * 0.375 + 0.12, w][kind];   // (how far a dormer's head rises over its front)
// How deep a dormer on a face of the roof is, for its ridge to end inside the slope.
const tcReach = (T: TcRoof, w: number, y: number, h: number, o: number, kind: number) => tcDeep(T, y + h + tcPeak(w, kind) - T.y) + o + 0.12;
// A dormer whose front is `o` out from F's plane, `deep` from front to back: a flat, a pointed, a round or a hipped head.
function tcDormer(F: SbFace, t: number, w: number, y: number, h: number, o: number, deep: number, c: number, roof: number, kind: number, cell = 0) {
  const m0 = F.s.mark(), r = w / 2, a = t - r, z = t + r, y1 = y + h, e = 0.12, B = o - deep;
  sbQ(F, a, z, o, y, y1, c); const m = F.s.mark(); sbPic(F, a + w * 0.18, z - w * 0.18, o + 0.02, y + h * 0.1, y1 - h * 0.08, SB_SASH, 0xffffff, cell); if (w < 2) F.s.fineFrom(m);
  if (kind === 1) sbTri(F, [a - e, o + 0.01, y1], [z + e, o + 0.01, y1], [t, o + 0.01, y1 + r * 1.5], [0, 1, 0], c);
  const f = F.s.mark(); sbWall(F, a, B, a, o, -1, 0, y, y1, shade(c, 0.86)); sbWall(F, z, B, z, o, 1, 0, y, y1, shade(c, 0.86));
  if (kind === 0) { sbFlat(F, a - e, z + e, B, o + e, y1 + 0.16, roof); sbQ(F, a - e, z + e, o + e, y1, y1 + 0.16, shade(c, 0.9)); }
  else if (kind === 2) { tcFan(F, t, y1, r, r * 0.75, o, c, 4); const P = (i: number): [number, number] => [t - Math.cos(Math.PI * i / 4) * (r + e), y1 + Math.sin(Math.PI * i / 4) * (r * 0.75 + e)]; for (let i = 0; i < 4; i++) { const [p, u] = P(i), [q, v] = P(i + 1); sbSlope(F, [p, o + e, u], [q, o + e, v], [q, B, v], [p, B, u], [(p + q) / 2 - t, 0, 0.6], roof); } }
  else for (const k of [-1, 1]) { const top = y1 + r * (kind === 1 ? 1.5 : 2), g = kind === 3 ? o - r : o + e; sbSlope(F, [t + k * (r + e), o + e, y1 - 0.05], [t, g, top], [t, B, top], [t + k * (r + e), B, y1 - 0.05], [k, 0, 0.6], roof); if (kind === 3 && k > 0) sbTri(F, [a - e, o + e, y1 - 0.05], [z + e, o + e, y1 - 0.05], [t, g, top], [0, 1, 0.4], roof); }
  F.s.fineFrom(w < 1.65 ? m0 : f);
}
// `n` of them evenly along the foot of the roof T, whose eaves are F's. By an end where the roof hips they keep out of the other slope.
function tcDormers(K: TcKit, F: SbFace, T: TcRoof, n: number, w: number, y: number, h: number, o: number, c: number, kind: number, t0 = 0, t1 = F.L) {
  const m = K.s.mark(), v = Math.min(w, (t1 - t0) / n * 0.7), g = Math.max(v / 2 + tcDeep(T, y + h - T.y), tcDeep(T, y + h + tcPeak(v, kind) - T.y)), lo = F.c0 ? Math.min(g, F.L / 2) : 0, hi = F.L - (F.c1 || F.which ? Math.min(g, F.L / 2) : 0);
  for (let i = 0; i < n; i++) tcDormer(F, Math.max(lo, Math.min(hi, t0 + (t1 - t0) * (i + 0.5) / n)), v, y, h, o, tcReach(T, v, y, h, o, kind), c, K.cu, kind, K.cell + i);
  if (K.lean) K.s.fineFrom(m);
}
// A chimney.
const tcStack = (K: TcKit, a: number, n: number, y0: number, y1: number, c: number) => { sbBlock(K.b, K.s, a - 0.55, a + 0.55, n - 0.8, n + 0.8, y0, y1, c); const m = K.s.mark(); sbBlock(K.b, K.s, a - 0.68, a + 0.68, n - 0.93, n + 0.93, y1 - 0.7, y1 - 0.35, shade(c, 1.15)); K.s.fineFrom(m); };

// ---- the ground floor --------------------------------------------------------------------------------
interface TcArcade {
  y1: number;           // the top of its wall
  head: number;         // the height over the ground of its openings' crowns
  pitch: number; pier: number; end: number; rec: number;   // m: an opening and its pier, the pier, the end piers, and how far back the glass is
  c: number;
  round?: number;       // how much of half its width an arch rises (0: a flat head)
  one?: boolean;        // only the middle opening is arched
  beat?: number;        // how wide every other opening is beside the rest
  glass?: SbCrop; ring?: number; entry?: SbEntry; n?: number;
}
interface TcGap { t0: number; t1: number; door: boolean }
// The openings between the piers. On the front a pier that would cross the entrance moves beside it, or goes.
function tcGaps(K: TcKit, F: SbFace, A: TcArcade): TcGap[] {
  const { b } = K, L = F.L, e = Math.min(A.end, L * 0.2), n = sbRound((L - 2 * e + A.pier) / A.pitch, 1, A.n ?? 7), half = A.pier / 2, l = [e - half];
  const wide = (i: number) => (A.beat && n > 2 && i % 2 === (n % 2 ? 0 : 1) ? A.beat : 1); let sum = 0; for (let i = 0; i < n; i++) sum += wide(i);
  for (let i = 0; i < n; i++) l.push(l[i] + (L - 2 * e + A.pier) * wide(i) / sum);
  if (F.which) return l.slice(1).map((z, i) => ({ t0: l[i] + half, t1: z - half, door: false }));
  const E = entryOf(b), p = (E ? E.keep[0] : b.door - 1.3) - F.a - 0.08, q = (E ? E.keep[1] : b.door + 1.3) - F.a + 0.08, keep = [l[0]];
  for (let i = 1; i < n; i++) { let t = l[i]; if (t + half > p && t - half < q) t = t - p < q - t ? p - half : q + half; if (t - keep[keep.length - 1] > A.pier + 1.1 && l[n] - t > A.pier + 1.1) keep.push(t); }
  keep.push(l[n]);
  return keep.slice(1).map((z, i) => { let t0 = keep[i] + half, t1 = z - half; const door = (p + q) / 2 >= keep[i] && (p + q) / 2 < z; if (door) { t0 = Math.max(0.03, Math.min(t0, p)); t1 = Math.min(L - 0.03, Math.max(t1, q)); } return { t0, t1, door }; });
}
// The ends of the stone case round the entrance, within the opening it stands in.
function tcCase({ b }: TcKit, F: SbFace, g: TcGap): [number, number] {
  const E = entryOf(b), d0 = (E ? E.keep[0] : b.door - 1.25) - F.a - 0.06, d1 = (E ? E.keep[1] : b.door + 1.25) - F.a + 0.06; return [d0 - g.t0 < 0.8 ? g.t0 : d0, g.t1 - d1 < 0.8 ? g.t1 : d1];
}
// A tall ground floor on a face: a wall with openings through it, glass behind them (shops under a fascia where there are
// shops), and on the front the entrance in a stone case of its own within one of them. It wants a body `rec` + 0.06 back.
function tcArcade(K: TcKit, F: SbFace, A: TcArcade): TcGap[] {
  const { b, s, cell } = K, o = -A.rec, y1 = A.y1, yh = SB_G + A.head, G = tcGaps(K, F, A), E = F.which ? null : entryOf(b), yp = Math.max(E ? E.top + 0.62 : 0, SB_G + 3.45), glass = A.glass ?? TC_PANE, mid = G.reduce((k, g, i) => (Math.abs(g.t0 + g.t1 - F.L) < Math.abs(G[k].t0 + G[k].t1 - F.L) ? i : k), 0), n = A.round && G.length < 5 ? 6 : 4;
  const m0 = s.mark(); G.forEach((g, i) => {
    const shop = b.shop > 0 && !g.door && A.head > 4.4;
    if (shop) { sbPic(F, g.t0, g.t1, o, SB_G, SB_G + 3.3, sbShopGlass(b.shop + i), 0xffffff, cell + i); const m = s.mark(); sbQ(F, g.t0, g.t1, o + 0.05, SB_G + 3.3, SB_G + 3.95, K.dark); if (!K.lean) s.fineFrom(m); sbPic(F, g.t0, g.t1, o, SB_G + 3.95, yh, glass, 0xffffff, cell + i + 3); if (K.lean) s.fineFrom(m); }
    else if (g.door) { const m = s.mark(); tcPane(F, g.t0, g.t1, o, SB_G, yh, glass, cell + i, ...tcCase(K, F, g), yp); if (K.lean) s.fineFrom(m); }
    else sbPic(F, g.t0, g.t1, o, SB_G, yh, b.shop ? sbShopGlass(b.shop + i) : glass, 0xffffff, cell + i);
  });
  if (K.lean && F.which) s.fineFrom(m0); const m = s.mark(); let at = 0;
  G.forEach((g, i) => {
    const r = (g.t1 - g.t0) / 2, rise = !A.round || (A.one && i !== mid) ? 0 : Math.min(r * A.round, g.door ? yh - yp - 0.35 : A.head - 2.2), ys = yh - rise, dim = shade(A.c, 0.72);
    sbQ(F, at, g.t0, 0, SB_G, yh, A.c); at = g.t1;
    sbWall(F, g.t0, o, g.t0, 0, 1, 0, SB_G, ys, dim); sbWall(F, g.t1, o, g.t1, 0, -1, 0, SB_G, ys, dim);
    if (rise > 0.05) {
      sbArch(F, g.t0, g.t1, ys, rise, yh, 0, A.c, n);
      const P = (j: number, z: number): SbP3 => [(g.t0 + g.t1) / 2 - Math.cos(Math.PI * j / n) * r, z, ys + Math.sin(Math.PI * j / n) * rise]; if (!F.which && G.length < 6) for (let j = 0; j < n; j++) sbSlope(F, P(j, 0), P(j + 1, 0), P(j + 1, o), P(j, o), [Math.cos(Math.PI * (j + 0.5) / n), 0, -1], shade(dim, 0.85));
      if (A.ring && G.length < 7) tcRing(F, g.t0, g.t1, ys, rise, 0.42, 0.025, A.ring, n);
    } else sbFlat(F, g.t0, g.t1, o, 0, yh, shade(dim, 0.85), -1);
    if (g.door) {
      const D = b.door - F.a, [d0, d1] = tcCase(K, F, g), c = lerpColor(A.c, K.pale, 0.5); if (E) sbOwnEntry(b, F, d0, d1, yp, c, A.entry ?? "stone"); else { sbQ(F, d0, d1, 0, SB_G, yp, c); sbEntry(b, F, D, "plain", yp); }
      if (d0 > g.t0) sbWall(F, d0, o, d0, 0, -1, 0, SB_G, yp, shade(c, 0.85)); if (d1 < g.t1) sbWall(F, d1, o, d1, 0, 1, 0, SB_G, yp, shade(c, 0.85));
      if (yp > SB_LOW) sbBar(F, d0, d1, yp, yp + 0.3, 0.14, K.pale, o); else sbFlat(F, d0, d1, o, 0, yp, c);
    } else if (b.done.includes("awning") && b.shop && !(F.which && i % 2)) {
      const y = SB_LOW + 0.02, out = Math.min(1.05, F.high), z = o + 0.06; for (const [u, h] of [[0, 1], [-0.03, -1]]) sbSlope(F, [g.t0 + 0.05, out, y], [g.t1 - 0.05, out, y], [g.t1 - 0.05, z, y + 0.85 + u], [g.t0 + 0.05, z, y + 0.85 + u], [0, h, h], h > 0 ? b.accent : shade(b.accent, 0.5));
    }
  });
  sbQ(F, at, F.L, 0, SB_G, yh, A.c); if (!F.c0) sbWall(F, 0.03, o - 0.07, 0.03, 0, -1, 0, SB_G, y1, A.c); if (!F.c1) sbWall(F, F.L - 0.03, o - 0.07, F.L - 0.03, 0, 1, 0, SB_G, y1, A.c);
  s.fineFrom(m); sbSkin(F, yh, y1, A.c, b.mat === "brick" && A.c === b.wall ? "brick" : "stone");
  return G;
}
// The ground floor of a whole lot: its solid part, its fronts, and a band over them.
function tcBase(K: TcKit, A: TcArcade, band = 0.5, bc = K.pale) {
  sbGround(K.b, K.s, K.R, SB_G, A.y1, K.b.wall, K.fr, A.rec + 0.06);
  for (const q of K.fr) { const F = sbFace(K.b, K.s, K.R, q); tcArcade(K, F, q ? { ...A, one: false, round: A.one ? 0 : A.round } : A); const m = K.s.mark(); if (band) tcBar(F, 0, F.L, A.y1 - band * 0.6, A.y1 + band * 0.4, 0.28, bc); if (K.lean) K.s.fineFrom(m); }
  sbFlat(sbFace(K.b, K.s, K.R, 0), 0, K.w, -K.d, 0, A.y1, K.b.roof);
}

// ---- upper walls ---------------------------------------------------------------------------------------
const TC_WINS: Record<string, SbWin> = {
  sash: [FACADE.VICT_SASH, 36, 92, 1.5], old: [sbVar(FACADE.VICT_SASH, 2), 34, 94, 1.55], panes: [sbVar(FACADE.VICT_SASH, 3), 36, 92, 1.5], wide: [sbVar(FACADE.BRICK, 2), 12, 116, 2.8], pair: [sbVar(FACADE.PUNCHED, 2), 14, 114, 2.8],
  office: [sbVar(FACADE.PUNCHED, 0), 34, 94, 1.75], tall: [sbVar(FACADE.PUNCHED, 1), 40, 88, 1.45], grand: [sbVar(FACADE.VICT_GRAND, 3), 28, 100, 1.9], slot: [FACADE.DECO, 34, 94, 1.5], slots: [sbVar(FACADE.DECO, 2), 26, 102, 2], big: [FACADE.OFFICE, 4, 124, 3.4], triple: [sbVar(FACADE.OFFICE, 2), 4, 124, 3.4],
};
interface TcSkin {
  pitch: number; pier: number; end: number;   // m: a bay, the pier between two (0: a flat wall), and the plain wall at each end
  per: number; win: SbWin;                     // windows to a bay, and their kind
  c: number; back: number;                     // the piers' colour, and that of the wall between them
  arch?: boolean; bands?: number; bc?: number; // whether each bay ends in an arch; a band every so many storeys, and its colour
  most?: number;
}
// `n` storeys of a wall from y0. A flat wall's windows are in its own plane. Between piers they stand TC_REC back.
function tcShaft(K: TcKit, F: SbFace, y0: number, n: number, fh: number, S: TcSkin, plain = false, inner = false) {
  if (n < 1 || F.L < 0.6) return;
  const { s, b } = K, L = F.L, y1 = y0 + n * fh, e = Math.min(S.end, L * 0.22), k = sbRound((L - 2 * e) / S.pitch, 1, Math.min(S.most ?? 10, Math.floor(13 / S.per))), p = (L - 2 * e) / k, flat = !S.pier || plain, o = flat ? 0 : -TC_REC, pw = Math.min(S.pier, p * 0.45);
  sbSkin(F, y0, y1, flat ? S.c : S.back, b.mat, o); const m0 = s.mark(), dark = !flat && tcLight(S.back) <= tcLight(S.c) * 0.66;   // (Afar, piers alone tell of a dark wall on a flank, and windows of one in the piers' colour.)
  // (A tile of the window's own kind, laid across a flat wall, is one piece however many windows it shows.)
  if (flat && (plain || S.per === 1)) sbTiled(F, e, L - e, 0.02, y0, fh, n, S.win[0], S.c, plain ? sbRound((L - 2 * e) / 3.1, 1) : k, K.cell + F.which * 11);
  else for (let i = 0; i < k; i++) { const room = (p - (flat ? 0.3 : pw + 0.12)) / S.per, w = Math.min(S.win[3], room * 0.96); for (let j = 0; j < S.per; j++) { const m = s.mark(), t = e + p * (i + 0.5) + (j - (S.per - 1) / 2) * Math.min(room, w * 1.12); sbStrip(F, t - w / 2, t + w / 2, o + 0.02, y0, fh, n, S.win[0], S.win[1], S.win[2], flat ? S.c : S.back, K.cell + F.which * 11 + i * S.per + j); if (K.lean && (j || (F.which && i % 2 && k > 3))) s.fineFrom(m); } }
  if (K.lean && (inner || (dark && (F.which || (n < 4 && y0 > TC_LINE))))) s.fineFrom(m0);
  if (!flat) {
    const m = s.mark(); for (let i = 0; i <= k; i++) { const m1 = s.mark(); tcBar(F, i ? e + p * i - pw / 2 : 0.025, i < k ? e + p * i + pw / 2 : L - 0.025, y0, y1, 0, S.c, -TC_REC, y0 > TC_LINE && k > 3 ? "f" : "fe"); if (K.lean && F.which && i % 2 && i < k) s.fineFrom(m1); } if (K.lean && (F.which || k > 4) && !dark && tcLight(S.back) < tcLight(S.c) * 1.05) s.fineFrom(m);
    if (S.arch) for (let i = 0; i < k; i++) { const t0 = e + p * i + pw / 2, t1 = e + p * (i + 1) - pw / 2, r = Math.min((t1 - t0) / 2, fh * (S.per > 1 ? 0.17 : 0.26)); const m = s.mark(); sbArch(F, t0, t1, y1 - r - 0.25, r, y1, 0.004, S.c, 4); s.fineFrom(m); }
  }
  if (S.bands) { const m = s.mark(); for (let f = S.bands; f < n; f += S.bands) sbBar(F, 0, L, y0 + f * fh - 0.18, y0 + f * fh + 0.14, 0.1, S.bc ?? K.pale, 0, "ftu"); s.fineFrom(m); }
}
// The common brick of a wall on the lot line, with a column of windows on some.
function tcParty(K: TcKit, F: SbFace, y0: number, n: number, fh: number) {
  const { b, M } = K, old = b.year < 1946, c = !old ? shade(b.wall, 0.88) : b.mat === "brick" ? shade(b.wall, 0.9) : lerpColor(b.wall, 0x93694e, 0.5); F.high = 0;
  sbSkin(F, y0, y0 + n * fh, c, old ? "brick" : b.mat, -0.02); if (n < 3 || F.L < 2) return;
  const m = F.s.mark(), k = F.L > 11 ? 2 : 1; for (let i = 0; i < k; i++) if (M(60 + F.which * 2 + i) < 0.7) { const t = Math.max(0.75, Math.min(F.L - 0.75, F.L * (i + 0.3 + 0.4 * M(65 + F.which + i)) / k)); sbStrip(F, t - 0.7, t + 0.7, 0, y0, fh, n, old ? FACADE.BRICK : FACADE.PUNCHED, 36, 92, c, F.which * 5 + i); }
  F.s.fineFrom(m);
}
// `n` storeys of a building over R from y0, its solid box and a skin on each side: the front and a street's have `S`, one clear of a
// neighbour a plainer version, the back rows of plain windows. `court` says which ends look on a light court. It returns its top.
function tcBlock(K: TcKit, R: SbRect, y0: number, n: number, fh: number, S: TcSkin, o: { court?: [boolean, boolean]; noBack?: boolean; front?: boolean; full?: boolean } = {}): number {
  const { b, s } = K, y1 = y0 + n * fh, m = s.mark(); if (n < 1) return y0; sbBody(b, s, R, y0, y1, b.wall, [0, 1, 2, 3], TC_REC + 0.06); s.fineFrom(m);   // (Afar the skins close it.)
  for (const q of [0, 1, 2, 3]) {
    if ((q === 3 && o.noBack) || (!q && o.front === false)) continue;
    const F = tcFace(K, R, q), k = (q - 1) as 0 | 1; if (o.court && !q) { F.c0 ||= o.court[0]; F.c1 ||= o.court[1]; }
    if (q === 3) sbTiled(F, 0, F.L, 0, y0, fh, n, b.year < 1946 ? FACADE.BRICK : FACADE.PUNCHED, shade(b.wall, 0.92), sbRound(F.L / 3.3, 1), K.cell + 7);
    else if (q && !o.court?.[k] && tcFlush(b, R, k)) tcParty(K, F, y0, n, fh);
    else tcShaft(K, F, y0, n, fh, S, q > 0 && b.flank[k] !== "street" && !o.full, q > 0 && !!o.court?.[k]);
  }
  return y1;
}
// Light courts cut into the front over its ground floor, `deep`: the wings either side of each, and the range behind them all.
function tcCourts(R: SbRect, cuts: readonly [number, number][], deep: number): { wings: [SbRect, [boolean, boolean]][]; back: SbRect } {
  const wings: [SbRect, [boolean, boolean]][] = []; let at = R.a0; for (const [a0, a1] of [...cuts, [R.a1, R.a1]]) { if (a0 - at > 0.5) wings.push([{ a0: at, a1: a0, n0: R.n0, n1: R.n0 + deep }, [at > R.a0, a0 < R.a1]]); at = a1; }
  return { wings, back: { ...R, n0: R.n0 + deep } };
}
// The storeys of such a building, their cornice up to y1 + h, and flat roofs.
function tcCut(K: TcKit, cuts: readonly [number, number][], deep: number, y0: number, n: number, fh: number, S: TcSkin, top: (F: SbFace) => void, h: number) {
  const { b, s, R } = K, y1 = y0 + n * fh, V = cuts.length ? tcCourts(R, cuts, deep) : { wings: [], back: R };
  for (const [P, court] of V.wings) { tcBlock(K, P, y0, n, fh, S, { court, noBack: true }); for (const q of [0, 1, 2]) if (!q || court[q - 1] || b.flank[q - 1] === "street") { const F = tcFace(K, P, q); if (!q) { F.c0 ||= court[0]; F.c1 ||= court[1]; } top(F); } { const m = s.mark(); sbBody(b, s, P, y1, y1 + h, b.wall, [0, 1, 2]); s.fineFrom(m); } sbFlat(sbFace(b, s, P, 0), 0, P.a1 - P.a0, P.n0 - P.n1, 0, y1 + h - 0.004, b.roof); }
  tcBlock(K, V.back, y0, n, fh, S, { front: !cuts.length });
  for (const [a0, a1] of cuts) { const F = sbFace(b, s, { ...V.back, a0, a1 }, 0); F.c0 = F.c1 = false; sbTiled(F, 0, F.L, 0, y0, fh, n, S.win[0], S.c, sbRound(F.L / 2.6, 1), K.cell + 3); const G = { ...F, high: 0.5 }; top(G); }
  if (!cuts.length) for (const F of tcRound(K, R)) top(F); else for (const q of [1, 2]) if (b.flank[q - 1] === "street") top(tcFace(K, V.back, q));
  sbBody(b, s, V.back, y1, y1 + h, b.wall, [0, 1, 2]); for (const q of [1, 2]) if (tcFlush(b, R, (q - 1) as 0 | 1)) tcParty(K, sbFace(b, s, cuts.some(([a, z]) => (q === 1 ? a < R.a0 + 0.01 : z > R.a1 - 0.01)) ? V.back : R, q), y1, 1, h);
  sbRoof(b, s, V.back, y1 + h, 0, b.wall); return V;
}

// ---- 1909 to 1931: Terminal City ---------------------------------------------------------------------
// Limestone or buff brick over a tall street arcade, under a heavy cornice whose top is at TC_LINE on every one of them, so
// their storeys are as tall as that needs. Its model picks the arcade's rhythm, how the windows are grouped, whether light courts cut its
// front, and what stands over the cornice: nothing, a balustrade, a copper mansard, a set-back storey or a pavilion at each end.
export const tcTerminalBlock: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, few = 9 - b.floors, A = 7.9 + few * 1.1 + M(1) * 0.7, y1 = SB_G + A, cz = 2.2 + few * 0.25 + M(2) * 0.3, n = b.floors - 2, fh = (TC_LINE - cz - y1) / n;
  const base = [b.wall, shade(b.wall, 0.86), lerpColor(b.wall, K.pale, 0.6)][Mi(3, 3)], glass = [TC_PANE, SB_STEEL, SB_THREE][Mi(4, 3)], half = shade(b.wall, 0.86), top = shade(b.wall, 1.05);
  const arcs: TcArcade[] = [
    { y1, head: A - 1.5, pitch: 5, pier: 1.2, end: 1.4, rec: 0.55, c: base, round: 1, ring: shade(base, 1.12), glass },
    { y1, head: A - 1.3, pitch: 4.1, pier: 0.95, end: 1.5, rec: 0.5, c: base, glass },
    { y1, head: A - 1.4, pitch: 7.6, pier: 1.5, end: 1.3, rec: 0.6, c: base, round: 0.62, ring: shade(base, 1.12), glass },
    { y1, head: A - 1.5, pitch: 4.7, pier: 1.1, end: 1.5, rec: 0.55, c: base, round: 1, one: true, glass },
    { y1, head: A - 1.5, pitch: 4.6, pier: 1, end: 1.2, rec: 0.5, c: base, round: 1, beat: 0.45, glass },
  ];
  const W = TC_WINS, sets: TcSkin[] = [
    { pitch: 4.4, pier: 1.15, end: 1.7, per: 2, win: W.old, c: b.wall, back: half },                                      // broad piers, sashes in pairs
    { pitch: 2.9, pier: 0, end: 2.6, per: 1, win: W.office, c: b.wall, back: half, bands: 2 },                              // a flat wall with bands
    { pitch: 6.6, pier: 1.9, end: 1.9, per: 3, win: W.tall, c: b.wall, back: shade(b.wall, 0.8), arch: true, most: 6 },      // sashes in threes under arches
    { pitch: 5, pier: 1, end: 3.4, per: 1, win: W.triple, c: b.wall, back: shade(K.dark, 0.9), most: 7 },                    // steel windows between piers, and solid ends
    { pitch: 3.6, pier: 0, end: 1.2, per: 2, win: W.slot, c: b.wall, back: half },                                          // pairs in a flat wall
    { pitch: 2.5, pier: 0.75, end: 2.4, per: 1, win: W.old, c: b.wall, back: half, arch: true, most: 13 },                  // close piers
  ];
  const S = sets[Mi(5, 6)], cor = M(6) < 0.35 ? K.cu : M(6) < 0.7 ? K.pale : top, blocks = M(7) < 0.6 ? 1.7 + M(8) : 0, out = 0.7 + M(9) * 0.15;
  const form = w > 32 ? ["court", "two", "flat", "court", "side"][Mi(10, 5)] : w > 21 ? ["court", "flat", "side", "flat"][Mi(10, 4)] : w > 16.5 && M(10) < 0.4 ? "side" : "flat";
  const deep = Math.min(d - 5.5, 5 + M(11) * 4), cw = Math.max(4.2, w * (form === "two" ? 0.15 : 0.2 + M(12) * 0.08)), left = b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(13) < 0.5;
  const cuts: [number, number][] = form === "court" ? [[R.a0 + (w - cw) / 2, R.a0 + (w + cw) / 2]] : form === "two" ? [0.3, 0.7].map((f): [number, number] => [R.a0 + w * f - cw / 2, R.a0 + w * f + cw / 2]) : form === "side" ? [left ? [R.a0, R.a0 + cw] : [R.a1 - cw, R.a1]] : [];
  tcBase(K, arcs[Mi(14, 5)], 0.7, M(15) < 0.5 ? K.pale : top);
  tcCut(K, cuts, deep, y1, n, fh, S, (F) => tcCornice(F, TC_LINE, cz, out, cor, F.L > 4 ? blocks : 0), cz);
  // What stands over the cornice.
  const crown = cuts.length ? ["none", "hips", "attic", "hips"][Mi(16, 4)] : (w > 19 ? ["mansard", "ends", "attic", "mansard", "rail", "middle"] : ["mansard", "attic", "mansard", "rail"])[Mi(16, w > 19 ? 6 : 4)], y = TC_LINE, F0 = sbFace(b, s, R, 0), In = (x: number): SbRect => ({ a0: R.a0 + (tcFlush(b, R, 0) ? 0 : x), a1: R.a1 - (tcFlush(b, R, 1) ? 0 : x), n0: R.n0 + x, n1: R.n1 });
  if (crown === "mansard") {
    const k = Mi(17, 3), h = 3.9 + M(18) * 1.6, P = In(0.35), nd = sbRound(w / (3.4 + M(19) * 2), 2, 7), roof: TcRoof = { y, p: tcMansard(k, 1.7 + M(20) * 0.8, h) }, T = tcRise(K, P, y, roof.p, K.cu, b.wall);
    for (const q of fr) { const F = tcFace(K, P, q); tcDormers(K, F, roof, q ? 3 : nd, 1.5, y + 0.25, 1.9, -0.05, K.pale, 1 + Mi(21, 2)); }
    for (const q of [0, ...fr.slice(1)]) { const F = tcFace(K, T, q); tcBar(F, 0, F.L, y + h - 0.1, y + h + 0.3, 0.12, shade(K.cu, 0.8), -0.3, "ftu"); }
    sbRoofTop(b, s, T, y + h, rnd, { house: true, tank: true });
  } else if (crown === "ends" || crown === "middle") {
    const e = crown === "ends" ? Math.min(8, w * 0.24) : w * 0.4, h = crown === "ends" ? e * (0.8 + M(18) * 0.5) : 4.6, D = Math.min(d - 1, crown === "ends" ? e : 9), k = Mi(17, 3), l = crown === "ends" ? [R.a0 + 0.4, R.a1 - 0.4 - e] : [R.a0 + (w - e) / 2];
    for (const a0 of l) {
      const P: SbRect = { a0, a1: a0 + e, n0: R.n0 + 0.3, n1: R.n0 + 0.3 + D }; sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y, y + 2.9, b.wall); const F = sbFace(b, s, P, 0), nw = crown === "ends" ? 2 : 5; F.high = 0.4;
      for (let i = 0; i < nw; i++) sbPic(F, F.L * (i + 0.22) / nw, F.L * (i + 0.78) / nw, 0.03, y + 0.4, y + 2.5, SB_ARCHED, b.wall, i); F.c0 = F.c1 = true; tcBar(F, 0, F.L, y + 2.7, y + 3.15, 0.3, cor, -0.1);
      tcRise(K, P, y + 3.1, crown === "ends" ? tcMansard(k, e * 0.38, h) : tcLine(2.6, h), K.cu, b.wall, true); if (crown === "ends") tcFinial(F, e / 2, -D / 2, y + 3 + h, 2.4, K.pale); else tcDormers(K, F, { y: y + 3.1, p: tcLine(2.6, h) }, 3, 1.5, y + 3.2, 1.7, -0.05, K.pale, 2);
    }
    tcRail(K, F0, crown === "ends" ? l[0] + e - R.a0 + 0.2 : 0, crown === "ends" ? l[1] - R.a0 - 0.2 : l[0] - R.a0 - 0.2, y, top); if (crown === "middle") tcRail(K, F0, l[0] + e - R.a0 + 0.2, w, y, top); sbRoofTop(b, s, { ...R, n0: R.n0 + D + 1 }, y, rnd, { tank: true });
  } else if (crown === "attic") {
    const V: SbRect = cuts.length ? { ...R, n0: R.n0 + deep } : R, P: SbRect = { a0: V.a0 + (tcFlush(b, V, 0) ? 0 : 1.3), a1: V.a1 - (tcFlush(b, V, 1) ? 0 : 1.3), n0: V.n0 + 1.3, n1: V.n1 - 0.4 }, h = 3.7, low = M(18) < 0.6;
    tcBlock(K, P, y, 1, h, { pitch: 3, pier: 0.8, end: 0.9, per: 1, win: [SB_ARCHED[0], 34, 94, 2], c: top, back: half, most: 9 }); for (const F of tcRound(K, P)) { tcBar(F, 0, F.L, y + h, y + h + 0.4, 0.4, cor, -TC_REC); if (!low) avBack(F, y + h, y + h + 0.4, shade(cor, 0.8), -TC_REC); }
    if (low) for (const q of [1, 2, 3]) if (q === 3 || tcFlush(b, P, (q - 1) as 0 | 1)) { const F = sbFace(b, s, P, q), m = s.mark(); sbQ(F, 0, F.L, 0, y + h, y + h + 0.3, shade(b.wall, 0.9)); s.fineFrom(m); }
    const T = low ? tcRise(K, P, y + h + 0.3, tcLine(3.2, 2.7), K.cu, b.wall) : P; if (!low) sbRoof(b, s, P, y + h, 0, b.wall); if (!cuts.length) tcRail(K, F0, 0, w, y, top); sbRoofTop(b, s, T, y + h + (low ? 3 : 0.02), rnd, { units: 1 });
  } else if (crown === "hips") {
    const { wings } = tcCourts(R, cuts, deep), wide = Math.max(...wings.map(([P]) => P.a1 - P.a0)); for (const [P] of wings) { const W2 = P.a1 - P.a0, D = Math.min(d - 1.5, deep + 2.5), Q: SbRect = { a0: P.a0 + 0.3, a1: P.a1 - 0.3, n0: P.n0 + 0.3, n1: P.n0 + D }, h = Math.min(6.4, W2 * 0.55) * (W2 > wide - 0.1 ? 1.15 : 0.9), roof: TcRoof = { y, p: tcMansard(Mi(17, 3), Math.min(W2, D) * 0.36, h) }; tcRise(K, Q, y, roof.p, K.cu, b.wall, true); const F = sbFace(b, s, Q, 0); F.c0 = F.c1 = true; tcDormers(K, F, roof, W2 > 9 ? 3 : 1, 1.6, y + 0.2, 1.8, -0.1, K.pale, 1 + Mi(21, 2)); }
  } else { if (cuts.length) for (const [P] of tcCourts(R, cuts, deep).wings) tcRail(K, F0, P.a0 - R.a0, P.a1 - R.a0, y, top); else for (const q of fr) tcRail(K, tcFace(K, R, q), 0, q ? d : w, y, top); sbRoofTop(b, s, { ...R, n0: R.n0 + (cuts.length ? deep : 1) }, y, rnd, { house: true, units: 2, tank: true }); }
};
// A low parapet with posts, along the top of a front.
function tcRail(K: TcKit, F: SbFace, t0: number, t1: number, y: number, c: number) {
  if (t1 - t0 < 1) return; const n = sbRound((t1 - t0) / 3.6, 1, 6), e0 = t0 < 0.02 && F.c0, e1 = t1 > F.L - 0.02 && F.c1, l = e0 ? 0.35 : Math.max(0.015, t0), r = F.L - (e1 ? 0.35 : Math.max(0.015, F.L - t1)), dim = shade(c, 0.8); tcBar(F, t0, t1, y, y + 0.72, -0.1, c, -0.34, "ft");
  const m = K.s.mark(); sbWall(F, l, -0.34, r, -0.34, 0, -1, y, y + 0.72, dim); if (!e0) sbWall(F, l, -0.34, l, -0.1, -1, 0, y, y + 0.72, dim); if (!e1) sbWall(F, r, -0.34, r, -0.1, 1, 0, y, y + 0.72, dim);
  for (let i = 0; i <= n; i++) { const t = t0 + 0.3 + (t1 - t0 - 0.6) * i / n; sbBar(F, t - 0.28, t + 0.28, y, y + 1.05, -0.06, c, -0.38, "ftb"); for (const d of [-1, 1]) sbWall(F, t + d * 0.28, -0.38, t + d * 0.28, -0.06, d, 0, y, y + 1.05, (d < 0 ? e0 && !i : e1 && i === n) ? c : dim); } K.s.fineFrom(m);
}

// ---- 1902 to 1931: the railway hotels ----------------------------------------------------------------
// Brick or stone over a rusticated base, under a steep roof in the building's roof colour. Its model picks a château with a tourelle at each end,
// twin towers either side of a lower middle, wings round a deep court, a long flat front with rows of dormers, or one tall pavilion.
export const tcRailHotel: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, A = 7.6 + M(1), y1 = SB_G + A, stone = lerpColor(b.wall, K.pale, 0.75), base = M(2) < 0.7 ? stone : shade(b.wall, 0.8), form = w < 24 ? ["pavilion", "chateau", "flat", "pavilion", "chateau"][Mi(3, 5)] : ["chateau", "twin", "court", "flat", "twin", "court"][Mi(3, 6)];
  const n = b.floors - (form === "flat" ? 4 : 3), fh = sbStorey(3.45, y1, n + 2, 66), W = TC_WINS, F0 = sbFace(b, s, R, 0), brick = b.mat === "brick";
  const sash = [W.sash, W.panes, W.old, W.grand][Mi(4, 4)], sets: TcSkin[] = [
    { pitch: 3.1, pier: 0, end: 1.5, per: 1, win: sash, c: b.wall, back: b.wall, bands: 4, bc: stone }, { pitch: 5.2, pier: 1.5, end: 1.8, per: 2, win: sash, c: b.wall, back: shade(b.wall, 0.86), most: 7 },
    { pitch: 4, pier: 0, end: 1.2, per: 2, win: sash, c: b.wall, back: b.wall, bands: 3, bc: stone }, { pitch: 3.4, pier: 1, end: 2.2, per: 1, win: W.grand, c: b.wall, back: brick ? stone : shade(b.wall, 0.85) },
  ], S = sets[Mi(5, 4)], kind = 1 + Mi(6, 3), bend = Mi(7, 3);
  tcBase(K, [{ y1, head: A - 1.6, pitch: 4.4, pier: 1.2, end: 1.5, rec: 0.55, c: base, round: 1, glass: SB_STEEL }, { y1, head: A - 1.5, pitch: 5.2, pier: 1.1, end: 1.5, rec: 0.5, c: base, one: true, round: 1, glass: SB_THREE }, { y1, head: A - 2, pitch: 6.2, pier: 1.6, end: 1.5, rec: 0.6, c: base, round: 0.7, ring: shade(base, 0.86), glass: TC_PANE }][Mi(8, 3)], 0.6, stone);
  { const E = entryOf(b), y = Math.max(SB_LOW + 0.06, (E ? E.top : 0) + 0.95), t = b.door - R.a0, r = Math.min(2.7, t - 0.1, w - t - 0.1); tcBar(F0, t - r, t + r, y, y + 0.34, 0.84, K.dark, 0, "fetu"); }   // a flat iron canopy over the door
  const cornice = (F: SbFace, y: number, h = 1.3) => tcCornice(F, y, h, 0.6, stone, F.L > 4 && h > 1 ? 2.4 : 0), quoins = (F: SbFace, ya: number, y2: number) => { const m = s.mark(); for (const t of [0.03, F.L - 0.73]) sbBar(F, t, t + 0.7, ya, y2, 0.05, stone, 0, "fe"); s.fineFrom(m); };
  // The hipped roof of a wing or a pavilion, with its dormers.
  const hip = (P: SbRect, y: number, h: number, inn: number, dorm: number, k = bend) => { const Q = sbIn(P, 0.25, 0.25); const roof: TcRoof = { y, p: tcMansard(k, inn, h) }, T = tcRise(K, Q, y, roof.p, K.cu, b.wall, true); const F = sbFace(b, s, Q, 0); F.c0 = F.c1 = true; tcDormers(K, F, roof, dorm, 1.7, y + 0.2, 2, -0.05, stone, kind); return T; };
  if (form === "twin") {
    const tw = Math.min(11, w * (0.25 + M(9) * 0.05)), up = 2 + Mi(10, 2), m = n - up, ym = y1 + m * fh, yt = y1 + n * fh, D = Math.min(d - 1, tw * 1.25);
    const mid: SbRect = { ...R, a0: R.a0 + tw, a1: R.a1 - tw, n0: R.n0 + 1.2 }, towers: SbRect[] = [{ ...R, a1: R.a0 + tw, n1: R.n0 + D }, { ...R, a0: R.a1 - tw, n1: R.n0 + D }]; sbFlat(F0, tw, w - tw, -1.2, 0, y1 - 0.004, b.roof);
    tcBlock(K, { ...R, n0: R.n0 + D }, y1, m, fh, S, { front: false }); sbRoof(b, s, { ...R, n0: R.n0 + D }, ym, 0, b.wall); tcBlock(K, { ...mid, n1: R.n0 + D }, y1, m, fh, S, { court: [true, true], noBack: true });
    const G = sbFace(b, s, mid, 0); G.high = 0.9; cornice(G, ym + 0.4); const Q = { ...mid, n1: Math.min(R.n1 - 0.1, R.n0 + D + 2) }; const mr: TcRoof = { y: ym + 0.4, p: tcMansard(bend, 2.2, 4.4) }, mf = sbFace(b, s, Q, 0); mf.c0 = mf.c1 = true; tcRise(K, Q, ym + 0.4, mr.p, K.cu, b.wall, true); sbQ(sbFace(b, s, Q, 3), 0, Q.a1 - Q.a0, 0, ym, ym + 0.4, shade(b.wall, 0.92)); tcDormers(K, mf, mr, sbRound((w - 2 * tw) / 4, 1, 5), 1.6, ym + 0.6, 1.9, -0.05, stone, kind);
    towers.forEach((T, i) => {
      tcBlock(K, T, y1, n, fh, { ...S, end: 1.2 }, { court: [i > 0, i < 1] }); const T2 = tcFace(K, T, 0), F = { ...T2, c0: i > 0 || T2.c0, c1: i < 1 || T2.c1 }; quoins(F, y1, yt); cornice(F, yt + 0.5); for (const q of [1, 2]) if (q === (i ? 1 : 2) || b.flank[q - 1] === "street") cornice(tcFace(K, T, q), yt + 0.5); sbFlat(F, 0, tw, -D, 0, yt + 0.45, b.roof); sbQ(sbFace(b, s, T, 3), 0, tw, 0, yt, yt + 0.45, shade(b.wall, 0.92));
      const cap = Mi(11, 4), [t, c] = tcMid(T), P = sbIn(T, 0.4, 0.4), y = yt + 0.5; for (const q of [1, 2]) if (tcFlush(b, T, (q - 1) as 0 | 1)) tcParty(K, sbFace(b, s, T, q), yt, 1, 0.5);
      if (cap === 0) { hip(T, y, tw * 1.15, tw * 0.44, 1, 1); tcFinial(F, t, c, y + tw * 1.12, 3, K.pale); }
      else if (cap === 1) { sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y, y + 3.4, stone); for (const q of [0, 1, 2]) { const E = sbFace(b, s, P, q); const m = s.mark(); for (const k of [0, 1]) sbPic(E, E.L * (0.14 + k * 0.4), E.L * (0.46 + k * 0.4), 0.03, y + 0.5, y + 3, SB_ARCHED, stone, k); if (q) s.fineFrom(m); } tcDome(F, t, c, y + 3.4, tw * 0.46, tw * 0.62, K.cu, true); tcFinial(F, t, c, y + 3.2 + tw * 0.62, 2.6, K.pale); }
      else if (cap === 2) { const roof: TcRoof = { y, p: tcBreak(tw * 0.34, tw * 0.75) }, U = tcRise(K, P, y, roof.p, K.cu, b.wall, true), e = tw * 0.2; tcDormer(sbFace(b, s, P, 0), P.a1 / 2 - P.a0 / 2, 1.8, y + 0.2, 2.2, -0.02, tcReach(roof, 1.8, y + 0.2, 2.2, -0.02, kind), stone, K.cu, kind); const [x, z] = sbPt(F, t, c), m = s.mark(); s.boxOpen(3, x, y + tw * 0.75 + 0.9, z, e, 1.8, e, stone); tcHipOn(K, tcSquare(U, e * 1.3), y + tw * 0.75 + 1.8, e * 1.5); s.fineFrom(m); }
      else { const h = tw * 0.95; hip(T, y, h, tw * 0.3, 2, 2); const U = sbIn(P, tw * 0.3, tw * 0.3); tcHipOn(K, U, y + h, 1.8); }
    });
  } else if (form === "court") {
    const cw = w * (0.24 + M(9) * 0.1), deep = Math.min(d - 5, 6 + M(10) * 5), wing = (w - cw) / 2, yt = y1 + n * fh, V = tcCut(K, [[R.a0 + wing, R.a1 - wing]], deep, y1, n, fh, S, (F) => cornice(F, yt + 1), 1);
    for (const [P] of V.wings) { hip({ ...P, n1: Math.min(R.n1 - 0.5, P.n1 + 3.2) }, yt + 1, Math.min(9, wing * 0.8), Math.min(wing, deep + 3) * 0.38, wing > 8 ? 2 : 1); quoins(sbFace(b, s, P, 0), y1, yt); }
    const B = V.back, Q: SbRect = { ...B, a0: B.a0 + wing, a1: B.a1 - wing }; const mr: TcRoof = { y: yt + 1, p: tcMansard(bend, 2, 4) }, mf = sbFace(b, s, { ...Q, n0: Q.n0 + 0.2 }, 0); mf.c0 = mf.c1 = true; tcRise(K, { ...Q, n0: Q.n0 + 0.2 }, yt + 1, mr.p, K.cu, b.wall, true); const lantern = M(11) < 0.5; if (!lantern) tcDormers(K, mf, mr, cw > 9 ? 2 : 1, 1.6, yt + 1.2, 1.9, -0.1, stone, kind);   // (a lantern tower fills the middle roof, and would stand through its dormers)
    if (lantern) { const P = tcSquare(Q, Math.min(cw * 0.6, 5)), F = sbFace(b, s, P, 0), y = yt + 4.4, m = s.mark(); sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y - 3.3, y + 3.6, stone); sbPic(F, F.L * 0.25, F.L * 0.75, 0.03, y + 0.8, y + 3.2, SB_ARCHED, stone); tcRise(K, sbIn(P, -0.3, -0.3), y + 3.6, tcHollow(F.L * 0.5, F.L * 1.1), K.cu, b.wall, true); if (K.lean) s.fineFrom(m); }
    const g = sbFace(b, s, { ...R, a0: R.a0 + wing, a1: R.a1 - wing }, 0); tcRail(K, g, 0, cw, y1 + 0.05, stone);
  } else {
    const yt = y1 + n * fh, flat = form === "flat"; tcCut(K, [], 0, y1, n, fh, S, (F) => { cornice(F, yt + 1, flat ? 1.7 : 1.2); if (S.pier === 0) quoins(F, y1, yt); }, 1);
    const y = yt + 1, P: SbRect = { ...R, a0: R.a0 + (tcFlush(b, R, 0) ? 0 : 0.3), a1: R.a1 - (tcFlush(b, R, 1) ? 0 : 0.3), n0: R.n0 + 0.3 };
    if (flat) {   // two storeys in a mansard, with a gable or a taller roof over the middle
      const h = 6.6 + M(9), nd = sbRound(w / 3.8, 2, 7), roof: TcRoof = { y, p: tcMansard(bend, 2.8, h) }, T = tcRise(K, P, y, roof.p, K.cu, b.wall), mid = w > 20 && M(10) < 0.65, mw = Math.min(9, w * 0.26), F = tcFace(K, P, 0);
      for (const [t0, t1, m] of mid ? [[0, (w - mw) / 2, sbRound((w - mw) / 7.4, 1, 4)], [(w + mw) / 2, w, sbRound((w - mw) / 7.4, 1, 4)]] : [[0, F.L, nd]]) tcDormers(K, F, roof, m, 1.7, y + 0.3, 2.1, -0.05, stone, kind, t0, t1);
      if (!mid) { const o = -tcDeep(roof, h * 0.56 + 0.05); for (let i = 0; i < nd - 1; i += nd > 5 ? 2 : 1) tcDormer(F, F.L * (i + 1) / nd, 1.1, y + h * 0.56, 1, o, tcReach(roof, 1.1, y + h * 0.56, 1, o, 0), stone, K.cu, 0, i); } for (const q of fr.slice(1)) tcDormers(K, tcFace(K, P, q), roof, 3, 1.7, y + 0.3, 2.1, -0.05, stone, kind);
      if (mid) { const t = w / 2, g = sbFace(b, s, R, 0), r = mw / 2; if (M(11) < 0.5) { sbQ(g, t - r, t + r, 0.05, y, y + 3.4, stone); for (const e of [-1, 1]) sbWall(g, t + e * r, -2, t + e * r, 0.05, e, 0, y, y + 3.4, stone); for (const i of [-1, 0, 1]) sbPic(g, t + i * mw * 0.28 - 0.75, t + i * mw * 0.28 + 0.75, 0.07, y + 0.5, y + 3, SB_ARCHED, stone, i + 2); sbTri(g, [t - r - 0.3, 0.05, y + 3.4], [t + r + 0.3, 0.05, y + 3.4], [t, 0.05, y + 3.4 + r * 0.7], [0, 1, 0], stone); for (const e of [-1, 1]) sbSlope(g, [t + e * (r + 0.3), 0.2, y + 3.4], [t, 0.2, y + 3.5 + r * 0.7], [t, -4, y + 3.5 + r * 0.7], [t + e * (r + 0.3), -4, y + 3.4], [e, 0, 1], K.cu); }
        else { const Q: SbRect = { a0: R.a0 + t - r, a1: R.a0 + t + r, n0: R.n0 + 0.05, n1: R.n0 + 6.5 }; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + 3, stone); const G = sbFace(b, s, Q, 0); for (const i of [0, 1, 2]) sbPic(G, mw * (0.09 + i * 0.3), mw * (0.31 + i * 0.3), 0.03, y + 0.4, y + 2.7, SB_ARCHED, stone, i); tcRise(K, Q, y + 3, tcBulge(2.6, h * 0.95), K.cu, b.wall, true); } }
      sbRoofTop(b, s, T, y + h, rnd, { house: true });
    } else {
      const tall = form === "pavilion", D = Math.min(d, 15), h = Math.min(tall ? 13.5 : 11.5, w * (tall ? 0.7 : 0.42) + 3), Q = { ...P, n1: R.n0 + D - 0.3 }, inn = Math.min(D * 0.44, h * 0.4), roof: TcRoof = { y, p: tall ? tcMansard([1, 2, 0][bend], inn, h) : tcLine(inn, h) }, T = tcRise(K, Q, y, roof.p, K.cu, b.wall); if (D < d - 1) sbFlat(F0, 0, w, -d, -D, y - 0.004, b.roof);
      const F = tcFace(K, Q, 0), k = sbRound(w / 5.5, 1, 5), drums = !tall && (b.flank[0] === "street" || b.flank[1] === "street" || M(9) < 0.75), r = Math.min(2, w * 0.12), e = drums ? r * 2.25 + 0.1 : 0, p = (F.L - 2 * e) / k, dh = tall ? 3 : 3.6, dk = tall ? kind : 1;   // (the dormers stand clear of the round turrets)
      const md = s.mark(); tcDormers(K, F, roof, k, Math.min(2.5, w / k * 0.55, p * 0.86 - 0.24), y - 0.4, dh, 0.26, stone, dk, e, F.L - e);
      if (k > 1 && !(tall && bend === 1)) { const o = -tcDeep(roof, h * 0.5 + 0.05); for (let i = 1; i < k; i++) tcDormer(F, e + p * i, 1.1, y + h * 0.5, 1.1, o, tcReach(roof, 1.1, y + h * 0.5, 1.1, o, 3), stone, K.cu, 3, i); } for (const q of fr.slice(1)) { const G = tcFace(K, Q, q); tcDormers(K, G, roof, 2, 2, y - 0.3, 3, 0.2, stone, kind, drums ? r * 2.2 : 0); } if (K.lean) s.fineFrom(md);
      const V = sbFace(b, s, T, 0), m = s.mark(); if (V.L > 1) { sbQ(V, 0, V.L, 0.02, y + h, y + h + 0.5, shade(K.cu, 0.7)); sbWall(V, 0, 0.02, V.L, 0.02, 0, -1, y + h, y + h + 0.5, shade(K.cu, 0.6)); for (const t of [0.3, V.L - 0.3]) tcFinial(V, t, -(T.n1 - T.n0) / 2, y + h, 2.6, K.pale); } s.fineFrom(m);
      if (drums) for (const t of [r * 1.13 + 0.05, w - r * 1.13 - 0.05]) { tcDrum(F0, t, 0.45 - r, r, yt + 0.7, y + 2.6, stone, sbVar(FACADE.VICT_SASH, 2), 1, K.cell); tcCone(F0, t, 0.45 - r, y + 2.55, r * 1.12, r * 3, K.cu); }
      else for (const t of [F.c0 ? 0.17 : 0.09, F.c1 ? 0.83 : 0.91]) tcStack(K, R.a0 + w * t, R.n0 + D * 0.55, y + 1, y + h * 0.85 + 1, b.wall);
    }
  }
};
// A small pyramid.
const tcHipOn = (K: TcKit, R: SbRect, y: number, h: number) => tcRise(K, R, y, tcLine(Math.max(R.a1 - R.a0, R.n1 - R.n0) / 2, h), K.cu, K.b.wall, true);

// ---- 1884 to 1912: the companies' offices ------------------------------------------------------------
// Rough red or buff stone, its floors gathered under arches several storeys tall, below a row of small windows. Its model picks one arch, a
// few or many, a tier or two of them, and the top: a tower at one end, a round turret, two gables, a pyramid or a hipped roof with a stone gable.
export const tcLineOffice: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, gh = 5.2 + M(1) * 0.6, y1 = SB_G + gh, n = b.floors - 1, fh = 3.65 + M(2) * 0.2, F0 = sbFace(b, s, R, 0), rough = shade(b.wall, 0.82), light = M(3) < 0.5 ? K.pale : shade(b.wall, 1.18), rec = 0.55, top = y1 + n * fh;
  const small = n > 3 ? 1 : 0, tiers = n - small > 5 || (n - small > 3 && M(4) < 0.4) ? 2 : 1, first = tiers > 1 ? Math.ceil((n - small) * 0.6) : n - small, pitch = [w, 5.6, 3.7, 7.5][w < 15 ? Mi(5, 3) : 1 + Mi(5, 3)], back = shade(b.wall, 0.7);
  tcBase(K, [{ y1, head: gh - 0.9, pitch: 5.4, pier: 1.5, end: 1.5, rec, c: rough, round: 0.75, ring: light, glass: SB_THREE }, { y1, head: gh - 1.2, pitch: 3.8, pier: 1.1, end: 1.4, rec, c: rough, glass: SB_TWO }, { y1, head: gh - 0.8, pitch: 4.8, pier: 1.3, end: 1.4, rec, c: rough, round: 1, one: true, ring: light, glass: SB_THREE }][Mi(6, 3)], 0.4, light);
  sbBody(b, s, R, y1, top, b.wall, [0, 1, 2, 3], rec + 0.06);   // (Its colour is the piers', which it stands in for afar.)
  const end = b.flank[1] === "street" || (b.flank[0] !== "street" && b.door < (R.a0 + R.a1) / 2), form = (w > 15 ? ["tower", "gables", "hip", "turret", "pyramid", "tower"] : ["pyramid", "hip", "turret", "tower", "gables"])[Mi(8, w > 15 ? 6 : 5)], tr = form === "turret" ? Math.min(5, w * 0.36) * 0.52 : 0;
  // The stretch of a front that a round turret at its end leaves for windows.
  const clear = (F: SbFace): [number, number] => (!tr ? [0, F.L] : !F.which ? (end ? [0, F.L - tr * 2.1 - 0.05] : [tr * 2.1 + 0.05, F.L]) : F.which === (end ? 2 : 1) ? [tr * 2 - 0.5, F.L] : [0, F.L]);
  // A tier of arches `m` storeys tall from y, `k` of them.
  const tier = (F: SbFace, y: number, m: number, k: number, square = false) => {
    const [x0, x1] = clear(F), L = x1 - x0, e = Math.min(1.5, L * 0.12), p = (L - 2 * e) / k, pw = Math.min(1.3, p * 0.24), yt = y + m * fh, per = sbRound((p - pw) / 3.1, 1, 4);
    for (let i = 0; i < k; i++) {
      const t0 = x0 + e + p * i + (i ? pw / 2 : 0), t1 = x0 + e + p * (i + 1) - (i < k - 1 ? pw / 2 : 0), r = square ? 0 : Math.min((t1 - t0) / 2, m * fh * 0.6), ys = yt - 0.7 - r;
      // (Whole storeys of windows stand below the arch, and one great light fills its head.)
      const m1 = r ? Math.max(0, Math.floor((ys + 0.25 - y) / fh)) : m; if (m1) sbTiled(F, t0, t1, -rec, y, fh, m1, sbVar(FACADE.PUNCHED, 2), back, per, K.cell + i * per);
      if (m1 < m) { sbPic(F, t0, t1, -rec, y + m1 * fh, yt - 0.3, per > 2 ? SB_THREE : SB_STEEL, 0xffffff, K.cell + i); const z = s.mark(); for (let f = m1; f < m; f++) sbQ(F, t0, t1, -rec + 0.04, y + f * fh - 0.1, y + f * fh + 0.45, back); s.fineFrom(z); }
      { const z = s.mark(); sbWall(F, t0, -rec, t0, 0, 1, 0, y, yt, shade(b.wall, 0.8)); sbWall(F, t1, -rec, t1, 0, -1, 0, y, yt, shade(b.wall, 0.8)); s.fineFrom(z); }
      if (r) { const z = s.mark(), a = r > 1.6 ? 6 : 4; sbArch(F, t0, t1, ys, r, yt, 0, b.wall, a); if (k > 3 || F.which || y > y1) s.fineFrom(z); if (k < 5) tcRing(F, t0, t1, ys, r, 0.55, 0.03, light, a); } else sbQ(F, t0, t1, 0, ys, yt, b.wall);
    }
    const m2 = s.mark(); for (let i = 0; i <= k; i++) sbQ(F, i ? x0 + e + p * i - (i < k ? pw / 2 : 0) : 0, i < k ? x0 + e + p * i + (i ? pw / 2 : 0) : F.L, 0, y, yt, b.wall); s.fineFrom(m2);
    tcBar(F, 0, F.L, y - 0.15, y + 0.2, 0.12, light, 0, "ftu");
  };
  for (const q of [0, 1, 2, 3]) {
    const F = tcFace(K, R, q); if (q === 3) { sbTiled(F, 0, F.L, 0, y1, fh, n, FACADE.BRICK, shade(b.wall, 0.85), sbRound(F.L / 3.2, 1), 5); continue; } if (!fr.includes(q)) { tcParty(K, F, y1, n, fh); continue; }
    const [x0, x1] = clear(F), k = sbRound((x1 - x0 - 2) / pitch, 1, 8); tier(F, y1, first, k); if (tiers > 1) tier(F, y1 + first * fh, n - small - first, M(7) < 0.5 && k < 5 ? k * 2 : k, M(7) > 0.8);
    if (small) { const y = top - fh, m = sbRound((x1 - x0) / 2.1, 3, 14); sbSkin(F, y, top, b.wall, "stone"); sbTiled(F, x0 + 0.6, x1 - 0.6, 0.02, y, fh, 1, sbVar(FACADE.VICT_GRAND, 2), b.wall, m, K.cell); tcBar(F, 0, F.L, y - 0.15, y + 0.25, 0.16, light, 0, "ftu"); }
    tcCornice(F, top + 0.4, 0.9, 0.42, light, 1.1); avBack(F, top, top + 0.4, shade(light, 0.8), -TC_REC);
  }
  sbFlat(F0, 0, w, -d, 0, top - 0.004, b.roof); for (const [k, q] of [[0, 1], [1, 2]] as const) if (tcFlush(b, R, k)) { const F = sbFace(b, s, R, q); sbQ(F, 0, d, -0.02, top, top + 0.4, shade(b.wall, 0.85)); }
  const y = top + 0.4, P: SbRect = { ...R, n0: R.n0 + 0.2 }, D = Math.min(d, 13);
  // A stone gable to the street from t0 to t1, `h` tall, with its own roof running back.
  const gable = (t0: number, t1: number, h: number, step: boolean, deep: number) => {
    const c = (t0 + t1) / 2, r = (t1 - t0) / 2, z = 0.05; sbTri(F0, [t0, z, y - 0.02], [t1, z, y - 0.02], [c, z, y + h], [0, 1, 0], b.wall); sbTri(F0, [t0, -deep, y], [t1, -deep, y], [c, -deep, y + h], [0, -1, 0], shade(b.wall, 0.85)); for (const e of [-1, 1]) { sbSlope(F0, [c + e * r, z, y], [c, z, y + h], [c, -deep, y + h], [c + e * r, -deep, y], [e, 0, 0.7], K.cu); tcEdge(F0, [c + e * (r + 0.1), y], [c, y + h + 0.35], 0.4, z + 0.04, light); if (step) sbBar(F0, c + e * r - 0.45, c + e * r + 0.45, y, y + 2, 0.1, light, -0.9); }
    const m = r > 3 ? 3 : 2; for (let i = 0; i < m; i++) { const t = c + (i - (m - 1) / 2) * 1.55; sbPic(F0, t - 0.62, t + 0.62, z + 0.02, y + 0.4, y + 0.4 + h * (i === 1 && m === 3 ? 0.46 : 0.34), SB_ARCHED, b.wall, i); }
  };
  if (form === "tower" || form === "turret") {
    const round = form === "turret", tw = round ? Math.min(5, w * 0.36) : Math.min(7.5, w * (w > 15 ? 0.32 : 0.46)), a0 = end ? R.a1 - tw : R.a0, h = 3.8 + M(9) * 3, T: SbRect = { a0: a0 + 0.03, a1: a0 + tw - 0.03, n0: R.n0 + 0.03, n1: R.n0 + tw }, t = a0 - R.a0 + tw / 2;
    const Q: SbRect = { ...P, a0: end ? R.a0 : R.a0 + tw * 0.6, a1: end ? R.a1 - tw * 0.6 : R.a1, n1: R.n0 + D }; const roof: TcRoof = { y, p: tcLine(Math.min(5, D * 0.45), 5.6) }, L = Q.a1 - Q.a0; tcRise(K, Q, y, roof.p, K.cu, b.wall); tcDormers(K, sbFace(b, s, Q, 0), roof, sbRound((w - tw) / 4.6, 1, 4), 1.8, y + 0.1, 2.1, -0.05, b.wall, 1, end ? 0 : 3.2, end ? L - 3.2 : L);
    if (round) { const r = tr, c = 0.52 - r, t = end ? w - r * 1.15 - 0.05 : r * 1.15 + 0.05; tcDrum(F0, t, c, r, y1 + fh * 0.8, y + h * 0.6, b.wall, sbVar(FACADE.VICT_SASH, 0), n, K.cell, r * 1.4); tcCone(F0, t, c, y + h * 0.6, r * 1.14, r * 2.5, K.cu); tcFinial(F0, t, c, y + h * 0.6 + r * 2.4, 2, light); }
    else { sbBlock(b, s, T.a0, T.a1, T.n0, T.n1, y - 0.4, y + h, b.wall); for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, T, q); const side = tcFlush(b, T, end ? 1 : 0) && q === (end ? 2 : 1); F.high = 0.4; F.c0 = q > 0 || end || !tcFlush(b, T, 0); F.c1 = q > 0 || !end || !tcFlush(b, T, 1); if (q < 3) for (const i of [0, 1, 2]) sbPic(F, F.L * (0.1 + i * 0.28), F.L * (0.33 + i * 0.28), 0.03, y + h * 0.25, y + h - 0.7, SB_ARCHED, b.wall, i); if (q < 3 && !side) tcBar(F, 0, F.L, y + h - 0.4, y + h + 0.3, 0.3, light, -0.1); else sbQ(F, 0, F.L, 0, y + h, y + h + 0.3, b.wall); } const e = Mi(10, 3), H = tw * (1 + M(11) * 0.5); tcRise(K, T, y + h + 0.3, e === 0 ? tcLine(tw / 2, H) : e === 1 ? tcHollow(tw / 2, H * 1.2) : tcBreak(tw * 0.42, H * 0.75), K.cu, b.wall, true); tcFinial(F0, t, -tw / 2, y + h + (e === 1 ? H * 1.2 : e ? H * 0.75 : H), 2.4, light); }
  } else if (form === "gables") {
    const k = w > 20 ? 3 : w < 11 ? 1 : 2, gw = Math.min(8.5, w / k * 0.86), hm = Math.min(gw * (0.8 + M(9) * 0.3) * 0.92, 6.9), h = hm * 0.95, Q = { ...P, n1: R.n0 + D }, roof: TcRoof = { y, p: tcLine(D * 0.48, hm) }; tcRise(K, Q, y, roof.p, K.cu, b.wall, false, true);   // (The gables' ridges end under the main one, whose own ends are gables too.)
    for (const q of fr.slice(1)) { const G = sbFace(b, s, Q, q), z = s.mark(); for (const i of [-1, 0, 1]) sbPic(G, G.L / 2 + i * 1.55 - 0.62, G.L / 2 + i * 1.55 + 0.62, 0.02, y + 0.5, y + 0.5 + hm * (i ? 0.34 : 0.46), SB_ARCHED, b.wall, i + 1); s.fineFrom(z); }
    for (let i = 0; i < k; i++) { const c = w * (i + 0.5) / k; if (k === 3 && i === 1) tcDormer(sbFace(b, s, Q, 0), c, 1.8, y + 0.1, 2, -0.05, tcReach(roof, 1.8, y + 0.1, 2, -0.05, 1), b.wall, K.cu, 1); else gable(c - gw / 2, c + gw / 2, h, M(10) < 0.6, D * 0.47); }
  } else {
    const pyr = form === "pyramid", h = Math.min(pyr ? 12 : 7.5, w * (pyr ? 0.8 : 0.5)), Q = { ...P, n1: R.n0 + D }, roof: TcRoof = { y, p: pyr ? [[0, 0], [Math.min(w, D) * 0.5, h]] : tcBreak(D * 0.42, h) }; tcRise(K, Q, y, roof.p, K.cu, b.wall, pyr); const F = sbFace(b, s, Q, 0);
    if (pyr) { tcDormers(K, F, roof, w > 13 ? 3 : 2, 1.9, y, 2.2, 0.05, b.wall, 1, 1.8, F.L - 1.8); const c = [R.a0 + 0.9, R.a1 - 0.9]; for (const a of c) { sbBlock(b, s, a - 0.75, a + 0.75, R.n0 + 0.1, R.n0 + 1.6, y, y + 2.1, b.wall); tcHipOn(K, { a0: a - 0.8, a1: a + 0.8, n0: R.n0 + 0.05, n1: R.n0 + 1.65 }, y + 2.1, 2.2); } tcFinial(F, w / 2, -D / 2, y + h - 0.2, 2.6, light); }
    else { const gw = Math.min(7.5, w * 0.45), c = w * (w > 14 && M(9) < 0.5 ? 0.3 : 0.5); gable(c - gw / 2, c + gw / 2, gw * 0.95, true, D * 0.4); if (w > 14) tcDormers(K, F, roof, 2, 1.7, y + 0.1, 2, -0.05, b.wall, 1, c + gw / 2 + 0.3, w - 0.5); tcStack(K, R.a0 + (c > w * 0.4 ? 1.2 : w - 1.4), R.n0 + D * 0.5, y + 1, y + h + 2, b.wall); }
  }
};
// The stone coping along a gable's slope, from [t, y] up to [t, y].
function tcEdge(F: SbFace, p: readonly [number, number], q: readonly [number, number], w: number, o: number, c: number) {
  sbSlope(F, [p[0], o, p[1]], [q[0], o, q[1]], [q[0], o, q[1] - w * 1.4], [p[0], o, p[1] - w * 0.2], [0, 1, 0], c); const m = F.s.mark(); sbSlope(F, [p[0], o, p[1]], [q[0], o, q[1]], [q[0], o - 0.4, q[1]], [p[0], o - 0.4, p[1]], [0, 0, 1], shade(c, 1.05)); sbSlope(F, [p[0], o - 0.4, p[1]], [q[0], o - 0.4, q[1]], [q[0], o - 0.4, q[1] - w * 1.4], [p[0], o - 0.4, p[1] - w * 0.2], [0, -1, 0], shade(c, 0.8)); F.s.fineFrom(m);
}

// ---- 1920 to 1937: the copper towers -----------------------------------------------------------------
// Its street front stops at Terminal City's cornice line, and a slimmer shaft goes on behind it to a head of copper. Its model picks
// where the shaft stands (in the middle, at one end, in two steps, or right up from the front between shoulders), how its wall is drawn, and the
// head: a pyramid, a stepped one, a lantern, a dome, a steep roof with dormers, an open belfry or a bell-shaped spire.
export const tcCopperTower: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d } = K, A = 8 + M(1), y1 = SB_G + A, cz = 1.7, low = sbRound((TC_LINE - cz - y1) / 3.55, 5, 7), fl = (TC_LINE - cz - y1) / low, up = Math.max(3, b.floors - 2 - low), y2 = TC_LINE, fh = sbStorey(3.5, y2, up, TC_MAX), W = TC_WINS, F0 = sbFace(b, s, R, 0);
  const alt = M(2) < 0.35 ? lerpColor(b.wall, K.pale, 0.6) : shade(b.wall, 1.04), sets: TcSkin[] = [
    { pitch: 3.1, pier: 0.95, end: 1.6, per: 1, win: W.slot, c: b.wall, back: shade(K.dark, 0.8), most: 8 }, { pitch: 2.8, pier: 0, end: 2, per: 1, win: W.office, c: b.wall, back: b.wall, bands: 5 },
    { pitch: 5.4, pier: 1.5, end: 1.6, per: 2, win: W.old, c: b.wall, back: shade(b.wall, 0.84), most: 6 }, { pitch: 3.6, pier: 0.6, end: 3, per: 1, win: W.slots, c: b.wall, back: shade(b.wall, 0.7), most: 7 },
  ], S = sets[Mi(3, 4)], cor = M(4) < 0.4 ? K.cu : alt;
  tcBase(K, [{ y1, head: A - 1.4, pitch: 5, pier: 1.1, end: 1.5, rec: 0.5, c: alt, round: 1, one: true, glass: SB_STEEL }, { y1, head: A - 1.4, pitch: 4.4, pier: 1, end: 1.6, rec: 0.5, c: alt, glass: SB_THREE }, { y1, head: A - 1.5, pitch: 5.6, pier: 1.4, end: 1.4, rec: 0.55, c: alt, round: 1, glass: TC_PANE }][Mi(5, 3)], 0.6, alt);
  tcCut(K, [], 0, y1, low, fl, S, (F) => tcCornice(F, y2, cz, 0.75, cor, M(6) < 0.5 ? 2 : 0), cz);
  // The shaft, and the last of its boxes, which the head stands on.
  const form = w < 18 ? ["front", "middle", "front"][Mi(7, 3)] : ["middle", "end", "steps", "front", "middle", "steps"][Mi(7, 6)], right = b.flank[1] === "street" || (b.flank[0] !== "street" && M(8) < 0.5), top: TcSkin = { ...S, arch: S.pier > 0, bands: undefined, end: Math.min(S.end, 1.6) }, crown = Math.min(3, up - 1);
  const boxes: [SbRect, number][] = []; const slim = Math.max(8.4, Math.min(w - 2.6, d * 1.05, w * (0.5 + M(9) * 0.14)));
  if (form === "middle") boxes.push([{ a0: R.a0 + (w - slim) / 2, a1: R.a1 - (w - slim) / 2, n0: R.n0 + 1.8 + M(10) * 1.4, n1: R.n1 - 1 }, up]);
  else if (form === "end") { const a = right ? R.a1 - slim - 1.3 : R.a0 + 1.3; boxes.push([{ a0: a, a1: a + slim, n0: R.n0 + 1.4, n1: R.n1 - 1 }, up]); }
  else if (form === "steps") { const k = Math.max(2, Math.round(up * 0.45)), x = Math.max(1.3, (w - slim) * 0.2), B: SbRect = { a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + 1.4, n1: R.n1 - 0.8 }; boxes.push([B, k]); const q = Math.max(8, slim * 0.86); boxes.push([{ a0: (R.a0 + R.a1 - q) / 2, a1: (R.a0 + R.a1 + q) / 2, n0: B.n0 + 1.5, n1: B.n1 - 1.4 }, up - k]); }
  else { const q = Math.max(Math.min(w - 2.6, 8), w * 0.6); boxes.push([{ a0: (R.a0 + R.a1 - q) / 2, a1: (R.a0 + R.a1 + q) / 2, n0: R.n0 + 0.9, n1: R.n1 - 1.2 }, up]); }
  if (form !== "steps" && w > 13) tcRail(K, F0, 0, w, y2, alt);
  let y = y2; boxes.forEach(([P, n], i) => {
    const last = i === boxes.length - 1, k = last && n > 4 ? crown : 0; y = tcBlock(K, P, y, n - k, fh, S); if (k) { for (const F of tcRound(K, P)) tcBar(F, 0, F.L, y - 0.2, y + 0.4, 0.22, alt, -TC_REC, "ftu"); y = tcBlock(K, P, y, k, fh, { ...top, c: alt }); }
    for (const F of [...tcRound(K, P), tcFace(K, P, 3)]) tcCornice(F, y + 0.7, 1.2, last ? 0.6 : 0.4, last ? cor : alt); sbFlat(sbFace(b, s, P, 0), -0.035, P.a1 - P.a0 + 0.035, P.n0 - P.n1 - 0.035, 0.035, y + 0.68, b.roof); y += 0.7;
  });
  if (form === "end") {   // a low roof on the wing the shaft leaves
    const P = boxes[0][0], Q: SbRect = right ? { ...R, a1: P.a0 - 0.4 } : { ...R, a0: P.a1 + 0.4 }; if (Q.a1 - Q.a0 > 5) tcRise(K, { ...Q, n0: R.n0 + 0.7 }, y2, tcLine(3, 3.6), K.cu, b.wall);
  }
  // The head.
  const P = boxes[boxes.length - 1][0], q = Math.min(P.a1 - P.a0, P.n1 - P.n0) - 0.8, T = tcSquare(P, q), F = sbFace(b, s, T, 0), [t, c] = tcMid(T), head = Mi(11, 7), big = q * (0.9 + M(12) * 0.35), faces = (B: SbRect) => [0, 1, 2, 3].map((k) => sbFace(b, s, B, k)), gold = lerpColor(K.pale, 0xd8a840, 0.5);
  const house = (B: SbRect, h: number, k: number, crop = SB_ARCHED) => { sbBlock(b, s, B.a0, B.a1, B.n0, B.n1, y, y + h, alt); const m = s.mark(); for (const E of faces(B).slice(0, 3)) for (let i = 0; i < k; i++) sbPic(E, E.L * (i + 0.2) / k, E.L * (i + 0.8) / k, 0.03, y + h * 0.1, y + h * 0.88, crop, alt, i); s.fineFrom(m); y += h; };
  if (head === 0) { house(T, 3.4, 3); const roof: TcRoof = { y, p: [[0, 0], [q / 2, big * 1.25]] }, B = sbIn(T, -0.35, -0.35), z = big * 0.18, o = -tcDeep(roof, z + 0.05); tcRise(K, B, y, roof.p, K.cu, alt, true); for (const E of faces(B).slice(0, 3)) tcDormer(E, E.L / 2, 1.6, y + z, 1.5, o, tcReach(roof, 1.6, y + z, 1.5, o, 1), K.cu, K.cu, 1); tcFinial(F, t, c, y + big * 1.22, 4, gold); }
  else if (head === 1) { const k = 4, r = q / 2, st: [number, number][] = [[0, 0]]; let h = 0; for (let i = 0; i < k; i++) { h += big * (0.2 + i * 0.03); st.push([r * i * 0.21 + 0.25, h]); st.push([r * (i + 1) * 0.21, h]); } tcRise(K, T, y, [...st, [r * 0.97, h + big * 0.28]], K.cu, alt, true); for (const [k, E] of faces(T).slice(0, 3).entries()) { const m = s.mark(); for (const i of [0, 1, 2]) sbPic(E, q * (0.14 + i * 0.27), q * (0.32 + i * 0.27), 0.04, y + 0.3, y + big * 0.17, SB_ARCHED, K.cu, i); if (k) s.fineFrom(m); } tcFinial(F, t, c, y + h + big * 0.26, 4.5, gold); }
  else if (head === 2) { const r = q * 0.32; tcRise(K, T, y, tcHollow(q * 0.2, q * 0.3), K.cu, alt, true); y += q * 0.3; tcDrum(F, t, c, r, y, y + q * 0.55, alt, sbVar(FACADE.VICT_GRAND, 2), 1, K.cell); y += q * 0.55; tcCone(F, t, c, y, r * 1.15, q * 0.62, K.cu); tcFinial(F, t, c, y + q * 0.58, 4, gold); }
  else if (head === 3) { house(sbIn(T, q * 0.05, q * 0.05), 2.4, 3); tcDrum(F, t, c, q * 0.44, y, y + q * 0.22, alt, sbVar(FACADE.VICT_GRAND, 2), 1, K.cell); y += q * 0.22; tcDome(F, t, c, y, q * 0.45, q * 0.5, K.cu); tcDrum(F, t, c, q * 0.09, y + q * 0.46, y + q * 0.68, alt); tcCone(F, t, c, y + q * 0.68, q * 0.12, q * 0.24, K.cu); tcFinial(F, t, c, y + q * 0.88, 2.6, gold); }
  else if (head === 4) { const B = sbIn(P, 0.3, 0.3), h = Math.min(12, q * 1.05), G = sbFace(b, s, B, 0), roof: TcRoof = { y, p: tcLine(Math.min(B.a1 - B.a0, B.n1 - B.n0) * 0.42, h) }, V = tcRise(K, B, y, roof.p, K.cu, alt, true); for (const [k, E] of faces(B).entries()) if (k !== 3) { E.c0 = E.c1 = true; tcDormers(K, E, roof, !k && E.L > 11 ? 3 : 2, 1.6, y + 0.3, 2.2, -0.1, alt, 1 + Mi(13, 3)); } for (const a of [0.14, 0.86]) tcStack(K, B.a0 + G.L * a, (B.n0 + B.n1) / 2, y + 2, y + h + 0.6, alt); const v = sbFace(b, s, V, 0); if (v.L > 1) sbQ(v, 0, v.L, 0.02, y + h, y + h + 0.5, gold), sbWall(v, 0, 0.02, v.L, 0.02, 0, -1, y + h, y + h + 0.5, shade(gold, 0.8)); }
  else if (head === 5) {   // corner posts and arches with the sky between them
    const h = q * 0.72, e = Math.max(1.1, q * 0.16); for (const x of [T.a0, T.a1 - e]) for (const n of [T.n0, T.n1 - e]) sbBlock(b, s, x, x + e, n, n + e, y, y + h, alt);
    for (const E of faces(T)) { const g = (q - 2 * e) / 2; for (const i of [0, 1]) { const a = e + g * i, z = a + g, r = Math.min(g * 0.42, h * 0.3); const m = s.mark(); sbArch(E, a + 0.2, z - 0.2, y + h - r - 0.5, r, y + h, 0, alt, 4); sbArch({ ...E, oa: -E.oa, on: -E.on }, a + 0.2, z - 0.2, y + h - r - 0.5, r, y + h, 0, shade(alt, 0.8), 4); s.fineFrom(m); } const m = s.mark(); sbBar(E, e + g - 0.25, e + g + 0.25, y, y + h - 0.5, 0, alt, -0.5, "feb"); s.fineFrom(m); E.c0 = E.c1 = true; E.high = 0.5; tcBar(E, 0, q, y + h, y + h + 0.6, 0.35, cor, -0.3); }
    sbFlat(F, 0, q, -q, 0, y + h + 0.015, shade(alt, 0.6), -1); tcRise(K, sbIn(T, -0.2, -0.2), y + h + 0.6, tcHollow(q * 0.5, big * 1.15), K.cu, alt, true); tcFinial(F, t, c, y + h + 0.4 + big * 1.12, 3.6, gold);
  } else { house(T, 2.6, 3, SB_STEEL); tcRise(K, sbIn(T, -0.3, -0.3), y, [[0, 0], [q * 0.06, q * 0.3], [q * 0.2, q * 0.6], [q * 0.36, q * 0.82], [q * 0.43, q * 1.2], [q * 0.48, q * 1.75]], K.cu, alt, true); for (const E of faces(T).slice(0, 3)) for (const i of [0.3, 0.7]) tcDormer(E, q * i, 1.3, y + 0.3, 1.5, 0.27, 1.2, alt, K.cu, 2); tcFinial(F, t, c, y + q * 1.72, 4, gold); }
};

// ---- 1892 to 1936: the ticket offices ----------------------------------------------------------------
// A small rich building for one great room. Its model picks an arch the width of its front, a temple, a pavilion of arched windows under a
// steep roof, a domed corner or, late, a tall plain front about one long window.
export const tcTicketOffice: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, h = [6.6, 9, 12.4][b.floors - 1] + M(1) * 0.9, top = SB_G + h, late = b.year > 1921, form = [...(w > 8.4 ? ["temple", "dome"] : []), "arch", "pavilion", "arch", "pavilion", ...(late ? ["deco", "deco"] : [])], kind = form[Mi(2, form.length)], F0 = sbFace(b, s, R, 0), W = lerpColor(b.wall, K.pale, 0.35), rec = 0.5, D = b.door - R.a0, E = entryOf(b), gold = lerpColor(K.pale, 0xd8a840, 0.55);
  const deco = kind === "deco", three = kind === "pavilion" || kind === "temple", A: TcArcade = { y1: top, head: h - (kind === "arch" ? 1.5 : kind === "dome" ? 1.9 : deco ? 1.3 : 2), pitch: three ? Math.max(2.7, w / 3.4) : w, pier: three ? 0.7 : 1, end: kind === "arch" ? Math.max(0.9, w * 0.11) : deco ? w * 0.2 : Math.max(0.9, w * 0.12), rec, c: b.wall, round: kind === "temple" || deco ? 0 : 1, ring: kind === "temple" || deco ? undefined : K.pale, glass: [SB_STEEL, SB_THREE, TC_PANE][Mi(3, 3)], entry: deco ? "deco" : "stone", n: 4 };
  sbGround(b, s, R, SB_G, top, b.wall, fr, rec + 0.06, FACADE.BRICK);
  for (const q of fr) {
    const F = tcFace(K, R, q); const G = tcArcade(K, F, q ? { ...A, pitch: three ? A.pitch : 4.6, end: 1.1, ring: undefined, n: 4 } : A);
    // (Glazing bars, and a band where a floor crosses the great window.)
    const m = s.mark(); if (!three && !q) for (const g of G) { const n = deco ? 4 : 5; for (let i = 1; i < n; i++) { const t = g.t0 + (g.t1 - g.t0) * i / n; if (Math.abs(t - D) > (E ? E.keep[1] - b.door : 1.3) + 0.3) sbQ(F, t - 0.09, t + 0.09, -rec + 0.05, SB_G, SB_G + A.head - (deco ? 0 : 0.5), K.dark); } }
    if (b.floors > 1) for (const g of G) { const y = SB_G + 4.1; sbQ(F, g.t0, g.t1, -rec + 0.06, y, y + 0.7, K.dark); } s.fineFrom(m);
    if (kind !== "temple" && !deco) { tcCornice(F, top, kind === "arch" ? 0.7 : 1, 0.5, K.pale, kind === "pavilion" ? 1.2 : 0); }
    if (deco) { const m2 = s.mark(); for (const t of [0.2, 0.8]) sbBar(F, F.L * t - 0.32, F.L * t + 0.32, SB_LOW + 0.05, top + 0.9, 0.16, W, 0, q ? "fetb" : "fet"); s.fineFrom(m2); }
  }
  for (const q of [1, 2]) if (!fr.includes(q)) { const F = sbFace(b, s, R, q); F.high = 0; }
  const deck = () => { sbRoof(b, s, R, top, 0, b.wall); }, P: SbRect = { ...R, n0: R.n0 + 0.15 };
  if (kind === "arch") {   // a barrel of copper behind a shaped front, or a plain parapet with a raised middle
    const r = w * 0.4, rise = r * (0.55 + M(4) * 0.35), n = 6, at = (i: number, z: number): SbP3 => [w / 2 - Math.cos(Math.PI * i / n) * r, z, top + Math.sin(Math.PI * i / n) * rise]; deck();
    for (let i = 0; i < n; i++) sbSlope(F0, at(i, -0.3), at(i + 1, -0.3), at(i + 1, -d + 0.2), at(i, -d + 0.2), [Math.cos(Math.PI * (i + 0.5) / n) * -1, 0, 1], K.cu); tcFan(F0, w / 2, top, r, rise, 0.02, b.wall, n); { const F = { ...F0, on: 1, n: R.n1 - 0.2 }; tcFan(F, w / 2, top, r, rise, 0, b.wall, n); } tcRing(F0, w / 2 - r, w / 2 + r, top, rise, 0.35, 0.1, K.pale, n);
    { const m = s.mark(); tcFan(F0, w / 2, top + 0.3, r * 0.5, rise * 0.6, 0.05, K.dark, 4); for (let i = 0; i < n; i++) { const a = at(i, 0.1), z = at(i + 1, 0.1), up = (p: SbP3, o: number): SbP3 => [w / 2 + (p[0] - w / 2) * (r + 0.35) / r, o, top + (p[2] - top) * (rise + 0.35) / rise]; sbSlope(F0, up(a, 0.1), up(z, 0.1), up(z, -0.35), up(a, -0.35), [Math.cos(Math.PI * (i + 0.5) / n) * -1, 0, 1], shade(K.pale, 1.05)); sbSlope(F0, at(i, -0.35), at(i + 1, -0.35), up(z, -0.35), up(a, -0.35), [0, -1, 0], shade(K.pale, 0.8)); } s.fineFrom(m); }
    for (const t of [0.055, 0.945]) { sbBlock(b, s, R.a0 + w * t - 0.35, R.a0 + w * t + 0.35, R.n0 + 0.02, R.n0 + 0.75, top, top + 1.3, K.pale); const [x, z] = sbPt(F0, w * t, -0.4); s.cone(x, top + 1.8, z, 0.42, 1, K.cu, 4, 0, Math.PI / 4); }
  } else if (kind === "temple") {   // columns before the wall, an entablature and a pediment
    const at = [0.05, 0.28, 0.72, 0.95].map((f) => 0.5 + (w - 1) * (f - 0.05) / 0.9), clear = E ? E.keep[1] - b.door + 0.42 : 1.7, yc = top - 1.9, g = w * 0.17 + 0.6, r = Math.min(0.36, b.n0 - 0.02); tcCornice(F0, top, 1.5, 0.55, K.pale); for (const q of fr.slice(1)) tcCornice(tcFace(K, R, q), top, 1.5, 0.5, K.pale);
    for (const t of at) { if (Math.abs(t - D) < clear) continue; const [x, z] = sbPt(F0, t, 0); s.tubeSeg(x, (SB_G + yc) / 2 + 0.2, z, r, yc - SB_G - 0.4, W, 8); const m = s.mark(); sbBar(F0, t - 0.45, t + 0.45, yc, yc + 0.42, 0.39, W, 0, "feu"); sbBar(F0, t - 0.45, t + 0.45, SB_G, SB_G + 0.42, 0.39, W, 0, "fet"); s.fineFrom(m); }
    const o = 0.3; sbTri(F0, [0.05, o, top], [w - 0.05, o, top], [w / 2, o, top + g], [0, 1, 0], b.wall); for (const e of [-1, 1]) { sbSlope(F0, [w / 2 + e * (w / 2 - 0.02), o + 0.2, top], [w / 2, o + 0.2, top + g + 0.2], [w / 2, -d + 0.3, top + g + 0.2], [w / 2 + e * (w / 2 - 0.02), -d + 0.3, top], [e, 0, 2], K.cu); tcEdge(F0, [w / 2 + e * (w / 2 - 0.02), top + 0.06], [w / 2, top + g + 0.28], 0.3, o + 0.22, K.pale); } { const F = { ...F0, n: R.n1 - 0.32, on: 1 }; sbTri(F, [0.05, 0, top], [w - 0.05, 0, top], [w / 2, 0, top + g], [0, 1, 0], b.wall); } tcFan(F0, w / 2, top + 0.35, w * 0.09, w * 0.08, o + 0.02, gold, 4); sbFlat(F0, 0, w, -d, 0, top - 0.01, b.roof);
  } else if (kind === "pavilion") {
    const k = Mi(5, 3), hh = Math.min(6.5, w * 0.42) + M(6), Q = { ...P, n1: Math.min(R.n1, R.n0 + Math.max(8, w)) }, inn = Math.min(w, Q.n1 - Q.n0) * (0.3 + M(7) * 0.14); deck(); const roof: TcRoof = { y: top, p: tcMansard(k, inn, hh) }, T = tcRise(K, Q, top, roof.p, K.cu, b.wall, true), F = sbFace(b, s, Q, 0), nd = M(8) < 0.6 ? (w > 11 ? 3 : 1) : 0; F.c0 = F.c1 = true; if (nd) tcDormers(K, F, roof, nd, 1.5, top + 0.15, 1.7, -0.05, K.pale, 1 + Mi(9, 2)); else { tcFan(F, w / 2, top + 0.1, w * 0.17, w * 0.17, 0.06, K.pale, 6); tcFan(F, w / 2, top + 0.1, w * 0.17, w * 0.17, 0.06, shade(K.pale, 0.8), 6, -1); }
    const [t, c] = tcMid(Q); if (M(10) < 0.6) { const r = Math.min(1.3, w * 0.11); tcDrum(F, t, c, r, top + hh - 0.2, top + hh + r * 1.7, K.pale, sbVar(FACADE.VICT_GRAND, 2)); tcDome(F, t, c, top + hh + r * 1.7, r * 1.25, r * 1.5, K.cu); tcFinial(F, t, c, top + hh + r * 3.1, 1.8, gold); } else for (const a of [T.a0 + 0.1, T.a1 - 0.1]) tcFinial(F0, a - R.a0, c, top + hh, 1.8, gold);
  } else if (kind === "dome") {
    const r = Math.min(w, d) * 0.36, t = b.flank[0] === "street" ? r + 0.5 : b.flank[1] === "street" ? w - r - 0.5 : w / 2, c = -r - 0.5; deck(); for (const q of fr) tcRail(K, tcFace(K, R, q), 0, q ? d : w, top, K.pale); tcDrum(F0, t, c, r, top, top + r * 0.75, W, sbVar(FACADE.VICT_GRAND, 2), 1, K.cell); tcDome(F0, t, c, top + r * 0.75, r * 1.04, r * (0.85 + M(5) * 0.4), K.cu, M(4) < 0.4); tcFinial(F0, t, c, top + r * (1.5 + M(5) * 0.4), 3, gold);
  } else { deck(); tcBar(F0, 0, w, top, top + 0.9, 0, b.wall, -0.4, "ftu"); tcBar(F0, w * 0.2, w * 0.8, top + 0.9, top + 1.8, 0.02, W, -0.4, "fetub"); sbWall(F0, 0.015, -0.4, w - 0.015, -0.4, 0, -1, top, top + 0.9, shade(b.wall, 0.8)); for (const [t, e] of [[0.015, -1], [w - 0.015, 1]]) sbWall(F0, t, -0.4, t, 0, e, 0, top, top + 0.9, shade(b.wall, 0.9)); const Q = sbIn(P, 0.6, w * 0.28); tcRise(K, { ...Q, n1: Math.min(Q.n1, Q.n0 + 7) }, top + 0.5, [[-0.025, -0.5], [0.1, 2], [w * 0.1, 2.05], [w * 0.13, 3.3], [w * 0.22, 3.9]], K.cu, b.wall, true); }
};

// ---- 1955 to 1978: slabs over the sold yards ---------------------------------------------------------
// A low glass front on the pavement, an open storey of columns over it, and a slab standing on them. Its model picks which way the slab stands,
// whether a blind lift tower rises beside it, its front (a deep grid, fins, coloured panels or ribbons) and what tops it.
export const tcAirRights: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d } = K, gh = 4.7, y1 = SB_G + gh, gap = 3.6 + M(1) * 1.4, y2 = y1 + gap, n = b.floors - 2, fh = sbStorey(3.55, y2, n, 88), top = y2 + n * fh, kind = Mi(2, 4), frame = shade(b.wall, 1.12), F0 = sbFace(b, s, R, 0);
  const form = w > 26 ? ["along", "core", "end", "pair"][Mi(3, 4)] : ["along", "core", "along"][Mi(3, 3)], left = M(4) < 0.5, f = 0.6 + M(5) * 1.6;
  sbGround(b, s, R, SB_G, y1, shade(b.wall, 0.8), K.fr, 0.4);
  for (const q of K.fr) { const F = sbFace(b, s, R, q); tcArcade(K, F, { y1, head: gh - 0.8, pitch: 5, pier: 0.4, end: 0.5, rec: 0.34, c: frame, glass: SB_GLASS, entry: "glass" }); tcBar(F, 0, F.L, y1 - 0.4, y1 + 0.25, M(6) < 0.5 ? 0.8 : 0.2, M(7) < 0.5 ? K.dark : frame); }
  sbFlat(F0, 0, w, -d, 0, y1 - 0.004, b.roof);
  const bk = 0.8, side = 1.25, B: SbRect = { a0: R.a0 + side, a1: R.a1 - side, n0: R.n0 + f, n1: R.n1 - bk }, cw = Math.min(5.5, w * 0.24), sw = Math.min(16, w * 0.44);
  const slabs: [SbRect, number][] = form === "core" ? [[left ? { ...B, a0: B.a0 + cw } : { ...B, a1: B.a1 - cw }, n]] : form === "end" ? [[left ? { ...B, a1: B.a0 + sw } : { ...B, a0: B.a1 - sw }, n]] : form === "pair" ? [[left ? { ...B, a1: (B.a0 + B.a1) / 2 - 0.6 } : { ...B, a0: (B.a0 + B.a1) / 2 + 0.6 }, n], [left ? { ...B, a0: (B.a0 + B.a1) / 2 + 0.6, n0: B.n0 + 2.5 } : { ...B, a1: (B.a0 + B.a1) / 2 - 0.6, n0: B.n0 + 2.5 }, Math.max(3, Math.round(n * 0.68))]] : [[B, n]];
  const tile = [sbVar(FACADE.CURTAIN, 3), [sbVar(FACADE.CURTAIN, 0), sbVar(FACADE.CURTAIN, 1)][Mi(8, 2)], sbVar(FACADE.OFFICE, Mi(8, 3)), sbVar(FACADE.RIBBON, 1 + Mi(8, 2))][kind], tone = kind === 2 ? lerpColor(K.dark, b.wall, 0.2) : frame, ends = kind !== 1 && M(9) < 0.6, bay = [3.4, 3, 3.4, 5.5][kind];
  slabs.forEach(([P, m], z) => {
    const t1 = y2 + m * fh; sbBody(b, s, P, y2, t1, b.wall, [0, 1, 2, 3], 0.4); sbBody(b, s, sbIn(P, 1.6, 2.2, 1.4), y1, y2, 0x4a4e50, []); { const G = sbFace(b, s, P, 0); sbFlat(G, 0, G.L, P.n0 - P.n1, 0, y2, shade(b.wall, 0.6), -1); const k = sbRound(G.L / 5.5, 2, 6); for (let i = 0; i <= k; i++) { const a = P.a0 + 0.5 + (P.a1 - P.a0 - 1.1) * i / k; sbBlock(b, s, a - 0.35, a + 0.35, P.n0 + 0.3, P.n0 + 1.1, y1, y2, frame); } }
    for (const q of [0, 1, 2, 3]) {
      const F = sbFace(b, s, P, q), L = F.L, k = sbRound(L / bay, 2, 14); F.high = Math.max(F.high, 0.3); F.c0 = F.c1 = true; const deep = (kind === 0 ? 0.38 : kind === 1 ? 0.3 : 0) * (q === 3 ? 0 : 1);
      if ((q === 1 || q === 2) && ends) { sbSkin(F, y2, t1, shade(b.wall, 1.02), "concrete"); if (M(10) < 0.6) sbStrip(F, L * 0.4, L * 0.6, 0.02, y2, fh, m, FACADE.OFFICE, 4, 124, b.wall, 3); continue; }
      sbTiled(F, 0, L, -deep, y2, fh, m, tile, tone, k, K.cell + q * 9 + z * 5); if (q === 3) continue;
      if (kind === 0) { const j = Math.min(k, q ? 3 : 7), st = Math.max(1, Math.ceil(m / 9)); for (let i = 0; i <= j; i++) { const t = 0.3 + (L - 0.6) * i / j; tcBar(F, i ? t - 0.3 : 0.025, i < j ? t + 0.3 : L - 0.025, y2, t1, 0, frame, -deep, "fe"); } const c = s.mark(); for (let i = 1; i < m; i += st) sbQ(F, 0.3, L - 0.3, -0.05, y2 + i * fh - 0.35, y2 + i * fh + 0.2, frame); if (st < 2 && m > 9) s.fineFrom(c); }
      else if (kind === 1) { const j = Math.min(12, k * 2) >> (q ? 1 : 0); const c = s.mark(); for (let i = 0; i <= j; i++) { const t = 0.12 + (L - 0.24) * i / j; sbBar(F, t - 0.12, t + 0.12, y2, t1 + 0.9, 0.12, i % 2 ? frame : shade(frame, 0.92), -deep, "fe"); } s.fineFrom(c); }
      else if (kind === 2) { const j = q ? 2 : Math.min(5, k >> 1); for (let i = 0; i <= j; i++) { const t = 0.25 + (L - 0.5) * i / j; tcBar(F, t - 0.28, t + 0.28, y2, t1, 0.16, frame, 0, "fe"); } }
      else for (const t of [0, L - 0.7]) tcBar(F, t, t + 0.7, y2, t1, 0.15, frame, 0, "fe");
      tcBar(F, 0, L, y2 - 0.1, y2 + 0.5, 0.2, frame, -deep, "ftu");
    }
    for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, P, q); F.high = Math.max(F.high, 0.2); F.c0 = F.c1 = true; tcBar(F, 0, F.L, t1 - 0.2, t1 + 0.9, 0.14, frame, -0.4, "ftu"); }
    sbRoof(b, s, P, t1 + 0.3, 0, b.wall);
    // The plant on the roof: a louvred box, a folded roof, a row of vaults or a frame of posts.
    const cap = (Mi(11, 4) + z) % 4, Q = sbIn(P, 1.8, (P.a1 - P.a0) * 0.12, 1.6), G = sbFace(b, s, Q, 0), QL = G.L, QD = Q.n1 - Q.n0, y = t1 + 0.3; if (cap !== 3) { sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + 3.4, shade(b.wall, 0.72)); sbQ(G, 0.4, QL - 0.4, 0.03, y + 0.7, y + 2.8, SB_DARK); }
    if (cap === 1 || cap === 2) { const k = sbRound(QL / 5, 2, 4), g = (QL + 1.6) / k; for (let i = 0; i < k; i++) { const a = -0.8 + g * i, pts = cap === 1 ? [[0, 0], [0.5, 1.9], [1, 0]] : [[0, 0], [0.2, 1.1], [0.5, 1.6], [0.8, 1.1], [1, 0]]; for (let j = 0; j + 1 < pts.length; j++) { const [u, v] = pts[j], [u2, v2] = pts[j + 1]; sbSlope(G, [a + g * u, 0.7, y + 3.4 + v], [a + g * u2, 0.7, y + 3.4 + v2], [a + g * u2, -QD - 0.4, y + 3.4 + v2], [a + g * u, -QD - 0.4, y + 3.4 + v], [v - v2, 0, 2], b.roof); if (j) for (const [o, d] of [[0.7, 1], [-QD - 0.4, -1]]) sbTri(G, [a, o, y + 3.4], [a + g * u, o, y + 3.4 + v], [a + g * u2, o, y + 3.4 + v2], [0, d, 0], frame); } } sbFlat(G, -0.8, QL + 0.8, -QD - 0.4, 0.7, y + 3.395, shade(frame, 0.7), -1); }
    else if (cap === 3) { const H = 4.2, k = 4; sbBlock(b, s, Q.a0 + 2, Q.a1 - 2, Q.n0 + 2, Q.n1, y, y + 2.6, shade(b.wall, 0.72)); for (let i = 0; i <= k; i++) sbBlock(b, s, Q.a0 + (QL - 0.5) * i / k, Q.a0 + (QL - 0.5) * i / k + 0.5, Q.n0 - 1, Q.n0 - 0.5, y, y + H, frame); sbBlock(b, s, Q.a0 - 0.2, Q.a1 + 0.2, Q.n0 - 1.05, Q.n0 + 1.4, y + H, y + H + 0.7, frame); const F = sbFace(b, s, { ...Q, n0: Q.n0 - 1.05 }, 0); sbFlat(F, -0.2, QL + 0.2, -2.45, 0, y + H - 0.01, shade(frame, 0.7), -1); }
  });
  if (form === "core") {   // the blind lift tower, taller than the slab
    const C: SbRect = left ? { ...B, a1: B.a0 + cw - 0.02, n0: B.n0 + 1.2 } : { ...B, a0: B.a1 - cw + 0.02, n0: B.n0 + 1.2 }, y3 = top + 5.4; C.n1 = Math.min(C.n1, C.n0 + 9); sbBody(b, s, C, y1, y3, b.wall, [0, 1, 2, 3], 0.06); const tone2 = M(12) < 0.5 ? lerpColor(K.dark, b.wall, 0.25) : shade(b.wall, 0.86); for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, C, q); sbSkin(F, y1, y3, tone2, "concrete"); if (!q) sbStrip(F, F.L * 0.38, F.L * 0.62, 0.02, y1, fh, Math.floor((y3 - y1) / fh), FACADE.OFFICE, 4, 60, tone2, 2); } sbRoof(b, s, C, y3, 0, b.wall);
  }
  if (form === "end") { const a0 = left ? R.a0 + sw + 3 : R.a0 + 1.4, a1 = left ? R.a1 - 1.4 : R.a1 - sw - 3; if (a1 - a0 > 4) { sbBlock(b, s, a0, a1, R.n0 + 1.5, R.n0 + 3, y1, y1 + 0.7, frame); const m = s.mark(); sbBlock(b, s, a0 + 0.2, a1 - 0.2, R.n0 + 1.7, R.n0 + 2.8, y1 + 0.6, y1 + 1.5, 0x4d7a40); s.fineFrom(m); } }
};

// ---- 1985 to 2023: towers behind a glass shed --------------------------------------------------------
// A vaulted glass hall on the pavement, like the end of a train shed, before a tower whose top has the building's roof colour. Its model picks the
// hall (one great arch, two or three side by side, or a vault along the street), the tower's skin, and its top: a vault, a wedge, steps or a crown.
export const tcShedTower: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, F0 = sbFace(b, s, R, 0), hd = Math.min(d * 0.42, 7.5), form = w > 24 ? ["along", "arches", "one", "arches"][Mi(1, 4)] : ["one", "along", "one"][Mi(1, 3)], k = form === "arches" ? (w > 33 ? 3 : 2) : 1, steel = M(2) < 0.5 ? K.cu : 0xdcdfdc, ys = SB_G + (form === "along" ? 5.6 : 6.4) + M(3) * 1.4, rise = form === "along" ? 5.5 + M(4) * 2 : Math.min(w / k * 0.42, 8.5), hall = ys + rise, tile = sbVar(FACADE.CURTAIN, [0, 1, 3][Mi(5, 3)]);
  const E = entryOf(b), D = b.door - R.a0, dk0 = Math.max(0, (E ? E.keep[0] - R.a0 : D - 1.3) - 0.15), dk1 = Math.min(w, (E ? E.keep[1] - R.a0 : D + 1.3) + 0.15), yp = Math.max(E ? E.top + 0.62 : 0, SB_LOW + 0.05);
  // The hall's solid part is its low front wall and what is behind the glass.
  sbGround(b, s, { ...R, n1: R.n0 + hd }, SB_G, ys, shade(b.wall, 0.7), fr, 0.36); sbBody(b, s, { ...R, n0: R.n0 + hd }, SB_G, hall + 0.6, b.wall, [], 0.06);
  const pane = (F: SbFace, t0: number, t1: number) => { if (t1 - t0 > 0.2) sbTiled(F, t0, t1, -0.28, SB_G, (ys - SB_G) / 2, 2, tile, 0xffffff, sbRound((t1 - t0) / 3, 1), K.cell); };
  for (const q of fr) {
    const F = tcFace(K, { ...R, n1: q ? R.n0 + hd : R.n1 }, q); if (q) { pane(F, 0, F.L); } else { pane(F, 0, dk0); pane(F, dk1, w); const c = shade(b.wall, 0.92); if (E) sbOwnEntry(b, F, dk0, dk1, yp, c, "glass"); else { sbQ(F, dk0, dk1, 0, SB_G, yp, c); sbEntry(b, F, D, "plain", yp); } const m = s.mark(); sbWall(F, dk0, -0.28, dk0, 0, -1, 0, SB_G, yp, c); sbWall(F, dk1, -0.28, dk1, 0, 1, 0, SB_G, yp, c); s.fineFrom(m); sbFlat(F, dk0, dk1, -0.3, 0, yp, c); if (ys - yp > 0.2) sbTiled(F, dk0, dk1, -0.28, yp, ys - yp, 1, tile, 0xffffff, 1, 2); }
    const p = sbRound(F.L / 6, 1, 5), m = s.mark(); for (let i = 0; i <= p; i++) { const t = 0.2 + (F.L - 0.4) * i / p; if (q || t < dk0 - 0.3 || t > dk1 + 0.3) sbBar(F, i ? t - 0.18 : 0, i < p ? t + 0.18 : F.L, SB_G, ys, 0, steel, -0.28, "fe"); } s.fineFrom(m); tcBar(F, 0, F.L, ys - 0.35, ys + 0.3, 0.1, steel, -0.36, "ftu");
  }
  for (const q of [1, 2]) if (!fr.includes(q)) sbQ(sbFace(b, s, R, q), 0, hd, 0, ys, ys + 0.3, shade(b.wall, 0.7));
  const arc = 6; if (form === "along") {   // a quarter vault of glass from the front up to the tower's wall
    const at = (i: number): [number, number] => [-(1 - Math.cos(Math.PI / 2 * i / 5)) * hd, ys + 0.3 + Math.sin(Math.PI / 2 * i / 5) * rise], n = sbRound(w / 3, 3);
    for (let i = 0; i < 5; i++) { const [o0, h0] = at(i), [o1, h1] = at(i + 1); tcFacet(F0, [0.02, o0, h0], [w - 0.02, o0, h0], [w - 0.02, o1, h1], [0.02, o1, h1], [0, 1, 1], 0xffffff, tile, n, 1); const e = s.mark(); for (const [t, x] of [[0.02, -1], [w - 0.02, 1]]) sbTri(F0, [t, -hd, ys + 0.3], [t, o0, h0], [t, o1, h1], [x, 0, 0], fr.length > 1 ? 0x4a6474 : shade(b.wall, 0.8)); if (h0 > hall) s.fineFrom(e); }
    const j = sbRound(w / 5, 2, 6), m = s.mark(); for (let r = 0; r <= j; r++) { const t = 0.2 + (w - 0.4) * r / j; for (let i = 0; i < 4; i++) { const [o0, h0] = at(i), [o1, h1] = at(i + 1); sbSlope(F0, [t - 0.17, o0 + 0.1, h0 + 0.1], [t + 0.17, o0 + 0.1, h0 + 0.1], [t + 0.17, o1 + 0.1, h1 + 0.1], [t - 0.17, o1 + 0.1, h1 + 0.1], [0, 1, 1], steel); } } s.fineFrom(m);
  } else for (let a = 0; a < k; a++) {
    const c0 = w * a / k, r = w / k / 2 - 0.02, c = c0 + w / k / 2, at = (i: number): [number, number] => [c - Math.cos(Math.PI * i / arc) * r, ys + 0.3 + Math.sin(Math.PI * i / arc) * rise];
    for (let i = 0; i < arc; i++) { const [t0, h0] = at(i), [t1, h1] = at(i + 1); tcFacet(F0, [t0, -0.3, ys + 0.3], [t1, -0.3, ys + 0.3], [t1, -0.3, Math.max(h1, ys + 0.31)], [t0, -0.3, Math.max(h0, ys + 0.31)], [0, 1, 0], 0xffffff, tile, 1, 2); sbSlope(F0, [t0, 0, h0], [t1, 0, h1], [t1, -hd, h1], [t0, -hd, h0], [c - (t0 + t1) / 2 > 0 ? -1 : 1, 0, 1], M(6) < 0.5 ? K.cu : 0x7f9aa6); }
    { const P = (i: number, e: number): SbP3 => { const [t, h] = at(i); return [c + (t - c) * (1 - e / r), 0.02, ys + 0.3 + (h - ys - 0.3) * (1 - e / rise)]; }; for (let i = 0; i < arc; i++) sbSlope(F0, P(i, 0), P(i + 1, 0), P(i + 1, 0.55), P(i, 0.55), [0, 1, 0], steel); const m = s.mark(); for (let i = 1; i < arc; i++) { const [t, h] = at(i); sbQ(F0, t - 0.1, t + 0.1, -0.2, ys + 0.3, h - 0.3, steel); } tcRing(F0, c - r * 0.5, c + r * 0.5, ys + 0.3, rise * 0.5, 0.28, -0.18, steel, 6); s.fineFrom(m); }
  }
  sbFlat(F0, 0, w, -d, -hd, hall + 0.6, b.roof); { const G = sbFace(b, s, { ...R, n0: R.n0 + hd }, 0); sbQ(G, 0, w, 0.02, ys, hall + 0.6, b.wall); }
  // The tower.
  const n = b.floors - 4, y0 = hall + 0.6, fh = sbStorey(3.55, y0, n, 88), x = Math.max(1.25, w * 0.05), T: SbRect = { a0: R.a0 + (w < 18 ? 1.2 : x), a1: R.a1 - (w < 18 ? 1.2 : x), n0: R.n0 + Math.max(2.4, hd * 0.55), n1: R.n1 - 0.6 }, C = { ...T, n0: R.n0 + hd }, skin = Mi(7, 5), tw = T.a1 - T.a0, metal = shade(b.wall, 1.15), flip = M(8) < 0.5, cap = Mi(9, 4), notch = n > 6 && M(10) < 0.5 && cap !== 2 ? Math.round(n * 0.7) : n;
  sbBody(b, s, { ...T, n1: C.n0 + 0.1 }, y0, y0 + notch * fh - 0.1, b.wall, [0, 1, 2], 0.3); { const G = sbFace(b, s, T, 0); sbFlat(G, 0, tw, T.n0 - C.n0, 0, y0, shade(b.wall, 0.75), -1); }
  const wall = (P: SbRect, ya: number, m: number) => {
    if (P !== T || ya > y0) sbBody(b, s, P, ya, ya + m * fh, b.wall, [0, 1, 2, 3], 0.06); else sbBody(b, s, { ...P, n0: C.n0 + 0.1 }, ya, ya + m * fh, b.wall, [1, 2, 3], 0.06);
    for (const q of [0, 1, 2, 3]) {
      const F = sbFace(b, s, P, q), L = F.L; F.high = Math.max(F.high, 0.4); F.c0 = F.c1 = true; const t = [sbVar(FACADE.CURTAIN, 3), sbVar(FACADE.RIBBON, 1), sbVar(FACADE.PUNCHED, 2), sbVar(FACADE.CURTAIN, 1), sbVar(FACADE.OFFICE, 2)][skin]; sbTiled(F, 0, L, 0, ya, fh, m, t, skin === 2 ? b.wall : metal, sbRound(L / [3.2, 4.6, 3.6, 3.4, 3.4][skin], 1), K.cell + q * 9); if (q === 3) continue;
      if (skin === 0 || skin === 3) { const j = sbRound(L / (skin ? 5 : 3.4), 2, q ? 3 : 8), z = s.mark(); for (let i = 0; i <= j; i++) { const u = 0.15 + (L - 0.3) * i / j; sbBar(F, u - 0.15, u + 0.15, ya, ya + m * fh, 0.3, metal, 0, "fe"); } s.fineFrom(z); }
      else if (skin === 1) { for (const u of flip ? [0] : [L - L * 0.2]) if (!q) tcBar(F, u, u + L * 0.2, ya, ya + m * fh, 0.2, K.cu, 0, "fet"); }
      else for (const u of skin === 2 ? [0, L * 0.5 - 0.5, L - 1] : [0, L / 3 - 0.4, L * 2 / 3 - 0.4, L - 0.8]) tcBar(F, u, u + (skin === 2 ? 1 : 0.8), ya, ya + m * fh, 0.25, skin === 2 ? shade(b.wall, 1.08) : metal, 0, "fe");
    }
    return ya + m * fh;
  };
  let P = T, y = wall(T, y0, notch);
  if (notch < n) { sbRoof(b, s, T, y, 0, b.wall); P = sbIn(T, 1.2, Math.min(2.4, tw * 0.1), 1); y = wall(P, y, n - notch); }
  const F = sbFace(b, s, P, 0), pw = F.L, pd = P.n1 - P.n0, h = Math.min(8.5, pw * 0.34); sbFlat(F, 0, pw, -pd, 0, y, b.roof);
  if (cap === 0) {   // a vault over the whole top, glazed at its end
    const at = (i: number, e = 0): [number, number] => [pw / 2 - Math.cos(Math.PI * i / 8) * (pw / 2 + 0.3 - e), y + Math.sin(Math.PI * i / 8) * (h + 0.3 - e)]; for (let i = 0; i < 8; i++) { const [t0, h0] = at(i), [t1, h1] = at(i + 1); sbSlope(F, [t0, 0.5, h0], [t1, 0.5, h1], [t1, -pd, h1], [t0, -pd, h0], [t0 + t1 < pw ? -1 : 1, 0, 1], K.cu); sbSlope(F, [t0, 0.5, h0], [t1, 0.5, h1], [at(i + 1, 0.8)[0], 0.5, at(i + 1, 0.8)[1]], [at(i, 0.8)[0], 0.5, at(i, 0.8)[1]], [0, 1, 0], shade(K.cu, 1.12)); }
    for (const [z, f] of [[0.06, 1], [-pd + 0.1, -1]]) for (let i = 1; i < 8; i++) { const e = f > 0 ? 0.3 : 0.02; sbTri(F, [at(0, e)[0], z, y], [at(i, e)[0], z, at(i, e)[1]], [at(i + 1, e)[0], z, at(i + 1, e)[1]], [0, f, 0], 0x3f5a6a); } const m = s.mark(); for (let i = 2; i < 7; i++) { const [t, g] = at(i, 0.6); sbQ(F, t - 0.12, t + 0.12, 0.1, y, g, metal); } s.fineFrom(m);
  } else if (cap === 1) {   // a wedge, sloping to one side or to the street
    const front = M(11) < 0.4, hh = Math.min(13, h * 1.7), H: number[] = front ? [0.8, 0.8, hh, hh] : flip ? [hh, 0.8, 0.8, hh] : [0.8, hh, hh, 0.8], c: [number, number][] = [[0, 0], [pw, 0], [pw, -pd], [0, -pd]], v = c.map(([t, z], i): SbP3 => [t, z, y + H[i]]); sbSlope(F, v[0], v[1], v[2], v[3], [0, 0, 1], K.cu);
    c.forEach(([t, z], i) => { const j = (i + 1) % 4, [t1, z1] = c[j], out: SbP3 = [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]][i] as unknown as SbP3; tcFacet(F, [t, z, y], [t1, z1, y], v[j], v[i], out, i === 2 ? K.cu : 0xffffff, i === 2 ? -1 : tile, sbRound(Math.hypot(t1 - t, z1 - z) / 3.4, 1), 2); });
  } else if (cap === 2) { let Q = P; for (let i = 0; i < 3; i++) { Q = sbIn(Q, pd * 0.1, pw * 0.11, pd * 0.06); const z = 3.1 - i * 0.2; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + z, K.cu); for (const q of [0, 1, 2]) { const G = sbFace(b, s, Q, q); sbTiled(G, 0.5, G.L - 0.5, 0.03, y + 0.3, z - 1.1, 1, sbVar(FACADE.CURTAIN, 0), 0xffffff, sbRound(G.L / 3, 1), i); } y += z; } tcRise(K, sbIn(Q, -0.2, -0.2), y, tcLine(Math.min(Q.a1 - Q.a0, Q.n1 - Q.n0) * 0.5, 4.5), K.cu, b.wall, true); }
  else {   // a crown: a tall copper roof behind a screen of blades that lean out
    const Q = sbIn(P, 1, 1), hh = h * 1.25 + 2; tcRise(K, Q, y, tcBreak(Math.min(pw, pd) * 0.36, hh), K.cu, b.wall, true); for (const q of [0, 1, 2]) { const G = sbFace(b, s, P, q), j = sbRound(G.L / 2.6, 3, q ? 4 : 8), z = s.mark(); for (let i = 0; i <= j; i++) { const t = 0.2 + (G.L - 0.4) * i / j, e = 0.2; sbSlope(G, [t - e, 0, y], [t + e, 0, y], [t + e, 0.55, y + hh * 0.6], [t - e, 0.55, y + hh * 0.6], [0, 1, 0], metal); sbSlope(G, [t - e, 0, y], [t + e, 0, y], [t + e, 0.55, y + hh * 0.6], [t - e, 0.55, y + hh * 0.6], [0, -1, 0], shade(metal, 0.8)); } if (q) s.fineFrom(z); G.high = 0.9; G.c0 = G.c1 = true; tcBar(G, 0, G.L, y + hh * 0.6 - 0.5, y + hh * 0.6 + 0.1, 0.56, metal, 0.3, "ftub"); if (q) { const m = s.mark(); sbWall(G, G.L + 0.56, 0.3, G.L + 0.56, 0.56, 1, 0, y + hh * 0.6 - 0.5, y + hh * 0.6 + 0.1, shade(metal, 0.85)); s.fineFrom(m); } }
  }
};

// ---- 1908 to 1942: the shopping arcades --------------------------------------------------------------
// A row of shops either side of a tall glazed arch, which is the end of a skylight that runs back over the passage. Its model picks how
// the arch stands over the roof (a gable, a round head, a flat attic or towers beside it), the shops' upper storey and what tops the wings.
export const tcConcourse: SbDraw = (o, _g, s, rnd) => {
  const K = tcStart(o, s, rnd), { b, M, Mi, R, w, d, fr } = K, h = b.floors > 2 ? 11.4 : 8 + M(1) * 0.6, top = SB_G + h, gh = 4.7, y1 = SB_G + gh, F0 = sbFace(b, s, R, 0), E = entryOf(b), D = b.door - R.a0, half = E ? E.keep[1] - b.door + 0.15 : 1.4, W = lerpColor(b.wall, K.pale, 0.3);
  // The arch stands in the middle, or round the entrance where that would cut it.
  let aw = Math.max(4.6, Math.min(8.5, w * (0.28 + M(2) * 0.1))), c = w / 2; if (w < 14 && Math.abs(D - w / 2) > w * 0.16) c = D < w / 2 ? w - aw / 2 - 0.9 : aw / 2 + 0.9; if (Math.abs(Math.abs(D - c) - aw / 2) < half + 0.6) { if (Math.abs(D - c) < aw / 2) aw = Math.max(aw, 2 * Math.abs(D - c) + 2 * half + 1.3); else c = D < c ? Math.min(w - aw / 2 - 0.7, D + half + 0.7 + aw / 2) : Math.max(aw / 2 + 0.7, D - half - 0.7 - aw / 2); }
  c = Math.max(aw / 2 + 0.6, Math.min(w - aw / 2 - 0.6, c)); const a0 = c - aw / 2, a1 = c + aw / 2, yh = top + (b.floors > 2 ? 0.6 : 1.7) + M(3), r = aw / 2 - 0.35, ys = yh - r * 0.95, rec = 0.45, steel = M(4) < 0.5 ? K.dark : K.cu, kind = Mi(5, 4), inArch = D > a0 && D < a1;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06); sbBody(b, s, R, y1, top, b.wall, fr, rec + 0.06, FACADE.BRICK, b.floors - 1);
  // The shops of a stretch of the front: their windows between thin posts, the door's bay among them, and the storeys over them.
  const shops = (F: SbFace, t0: number, t1: number, z: number) => {
    const L = t1 - t0; if (L < 0.5) return; const door = !F.which && D > t0 && D < t1, l: [number, number][] = door ? [[t0, D - half], [D + half, t1]] : [[t0, t1]], yh2 = SB_G + 3.55, up = b.floors - 1;
    if (door) { let d0 = Math.max(t0, D - half), d1 = Math.min(t1, D + half); if (d0 - t0 < 1.1) { d0 = t0; l[0][1] = t0; } if (t1 - d1 < 1.1) { d1 = t1; l[1][0] = t1; } const m = s.mark(); if (E) sbOwnEntry(b, F, d0, d1, y1, b.wall, "stone"); else { sbQ(F, d0, d1, 0, SB_G, y1, b.wall); sbEntry(b, F, D, "plain", y1); } sbWall(F, d0, -rec, d0, 0, -1, 0, SB_G, y1, b.wall); sbWall(F, d1, -rec, d1, 0, 1, 0, SB_G, y1, b.wall); s.fineFrom(m); }
    l.forEach(([p, q], i) => {
      if (q - p < 0.6) return; const n = sbRound((q - p) / 4.2, 1, 5), g = (q - p) / n; for (let j = 0; j < n; j++) sbPic(F, p + g * j, p + g * (j + 1), -rec, SB_G, yh2, sbShopGlass(b.shop + z + i * 2 + j), 0xffffff, K.cell + j); const m = s.mark(); for (let j = 0; j <= n; j++) { const t = p + g * j, e0 = j ? t - 0.18 : p, e1 = j < n ? t + (j ? 0.18 : 0.36) : q; sbQ(F, j === n ? q - 0.36 : e0, e1, 0, SB_G, yh2, steel); sbWall(F, j === n ? q - 0.36 : e0, -rec, j === n ? q - 0.36 : e0, 0, -1, 0, SB_G, yh2, steel); if (!F.which || j < n || q < F.L) sbWall(F, e1, -rec, e1, 0, 1, 0, SB_G, yh2, steel); }
      sbFlat(F, p, q, -rec, 0, yh2, shade(b.wall, 0.6), -1); s.fineFrom(m); sbQ(F, p, q, 0, yh2, y1, M(6) < 0.6 ? b.wall : W);
      if (b.done.includes("awning")) for (let j = 0; j < n; j++) { const y = SB_LOW + 0.02, u = p + g * j + 0.25, v = p + g * (j + 1) - 0.25, e = Math.min(1, F.high); sbSlope(F, [u, e, y], [v, e, y], [v, 0.02, y + 0.75], [u, 0.02, y + 0.75], [0, 1, 1], j % 2 ? shade(b.accent, 1.2) : b.accent); sbSlope(F, [u, e, y], [v, e, y], [v, 0.02, y + 0.72], [u, 0.02, y + 0.72], [0, -1, -1], shade(b.accent, 0.5)); }
    });
    // (Over them a row of wide windows, or arches, or sashes in pairs.)
    const fh = (top - 0.9 - y1) / up, k = Mi(7, 3), n = sbRound(L / [3.6, 2.7, 3.2][k], 1, 9), g = L / n; sbSkin(F, y1, top, b.wall, b.mat, 0, t0, t1); for (let j = 0; j < n; j++) { const m = t0 + g * (j + 0.5), v = Math.min(g * 0.78, [2.9, 1.7, 2.4][k]) / 2; if (k === 1) for (let f = 0; f < up; f++) sbPic(F, m - v, m + v, 0.02, y1 + f * fh + 0.55, y1 + (f + 1) * fh - 0.05, SB_ARCHED, 0xffffff, j, f); else for (let f = 0; f < up; f++) sbPic(F, m - v, m + v, 0.02, y1 + f * fh + 0.8, y1 + (f + 1) * fh - 0.25, k ? SB_THREE : SB_STEEL, 0xffffff, j + 3, f); }
    { const G = { ...F, c0: F.c0 && t0 < 0.02, c1: F.c1 && t1 > F.L - 0.02 }; const y = y1 + 0.05, m = s.mark(); sbBar(G, t0, t1, y, y + 0.22, 0.12, K.pale, 0, "ftu"); s.fineFrom(m); tcBar(G, t0, t1, top - 0.62, top, 0.5, K.pale, 0); }
  };
  for (const q of fr) avEnds(tcFace(K, R, q), SB_G, top, rec, shade(b.wall, 0.85)); shops(F0, 0, a0, 0); shops(F0, a1, w, 3); for (const q of fr.slice(1)) { const F = tcFace(K, R, q); shops(F, 0, F.L, q * 3); }
  sbRoof(b, s, R, top, 0, b.wall);
  // The great arch: its wall stands a little proud of the shops', and its glass runs from the pavement to its crown.
  { const o2 = inArch ? 0 : 0.06, G = F0, dim = shade(W, 0.7), n = 6; const x0 = a0 + 0.35, x1 = a1 - 0.35; if (inArch) tcPane(G, x0, x1, -rec, SB_G, SB_G + 3.6, TC_PANE, 1, D - half, D + half, Math.min(SB_G + 3.6, Math.max(E ? E.top + 0.62 : 0, SB_G + 3.35))); else sbPic(G, x0, x1, -rec, SB_G, SB_G + 3.6, [FACADE.LOBBY, 0, 24, 128, 128], 0xffffff, 1); sbPic(G, x0, x1, -rec, SB_G + 3.6, yh, [SB_STEEL, TC_PANE, SB_STEEL][Mi(8, 3)], 0xffffff, 2);
    for (const [p, q] of [[a0, x0], [x1, a1]]) sbQ(G, p, q, o2, SB_G, yh, W); sbArch(G, x0, x1, ys, yh - ys, yh, o2, W, n); const m = s.mark(); for (const [t, e] of [[x0, 1], [x1, -1]]) sbWall(G, t, -rec, t, o2, e, 0, SB_G, ys, dim); for (const [t, e] of [[a0, -1], [a1, 1]]) sbWall(G, t, -1.2, t, o2, e, 0, top, yh + 0.5, W); sbFlat(G, a0, a1, -1.2, o2, yh + 0.5, W); tcRing(G, x0, x1, ys, yh - ys, 0.4, o2 + 0.03, K.pale, n); sbQ(G, x0, x1, -rec + 0.05, SB_G + 3.45, SB_G + 4.05, steel); for (const f of [0.25, 0.5, 0.75]) { const t = x0 + (x1 - x0) * f; sbQ(G, t - 0.08, t + 0.08, -rec + 0.05, SB_G + 4.05, yh - (f === 0.5 ? 0 : 0.5), steel); } s.fineFrom(m);
    if (inArch) { const p = D - half, q = D + half, y = Math.max(E ? E.top + 0.62 : 0, SB_G + 3.35), z = s.mark(); if (E) sbOwnEntry(b, G, p, q, y, W, "stone"); else { sbQ(G, p, q, 0, SB_G, y, W); sbEntry(b, G, D, "plain", y); } sbWall(G, p, -rec, p, 0, -1, 0, SB_G, y, dim); sbWall(G, q, -rec, q, 0, 1, 0, SB_G, y, dim); sbFlat(G, p, q, -rec, 0, y, W); s.fineFrom(z); }
    // Its head.
    sbQ(G, a0, a1, o2, yh, yh + 0.5, W); const y = yh + 0.5, H = { ...G, c0: false, c1: false }; sbBlock(b, s, R.a0 + a0, R.a0 + a1, R.n0 + rec + 0.07, R.n0 + 1.2, top, y, W);
    if (kind === 0) { const g = aw * 0.3; sbTri(G, [a0, o2, y], [a1, o2, y], [c, o2, y + g], [0, 1, 0], W); sbTri(G, [a0, -1.2, y], [a1, -1.2, y], [c, -1.2, y + g], [0, -1, 0], shade(W, 0.8)); for (const e of [-1, 1]) { sbSlope(G, [c + e * (aw / 2 + 0.2), 0.3, y - 0.05], [c, 0.3, y + g + 0.2], [c, -1.2, y + g + 0.2], [c + e * (aw / 2 + 0.2), -1.2, y - 0.05], [e, 0, 1.5], K.cu); tcEdge(G, [c + e * (aw / 2 + 0.2), y], [c, y + g + 0.24], 0.3, 0.32, K.pale); } }
    else if (kind === 1) { tcFan(G, c, y, aw / 2, aw * 0.24, o2, W); tcRing(G, a0, a1, y, aw * 0.24, 0.32, o2 + 0.04, K.pale); const z = { ...G, n: G.n + 1, on: 1 }; tcFan(z, c, y, aw / 2 + 0.28, aw * 0.24 + 0.28, 0, shade(W, 0.8)); for (let i = 0; i < 6; i++) { const P = (j: number, x: number): SbP3 => [c - Math.cos(Math.PI * j / 6) * (aw / 2 + 0.3), x, y + Math.sin(Math.PI * j / 6) * (aw * 0.24 + 0.3)]; sbSlope(G, P(i, o2 + 0.04), P(i + 1, o2 + 0.04), P(i + 1, -1), P(i, -1), [i < 3 ? -1 : 1, 0, 2], K.cu); } }
    else if (kind === 2) { tcBar(H, a0 - 0.1, a1 + 0.1, y, y + 0.4, 0.4, K.pale, -1); sbBlock(b, s, R.a0 + a0 + 0.4, R.a0 + a1 - 0.4, R.n0 + 0.1, R.n0 + 2.6, y, y + 1.5, W); for (const [t, k] of [[a0 + 0.4, -1], [a1 - 0.4, 1]]) sbWall(G, t, -2.6, t, -1.2, k, 0, top, y, W); sbWall(G, a0 + 0.4, -2.6, a1 - 0.4, -2.6, 0, -1, top, y, W); tcHipOn(K, { a0: R.a0 + a0 + 0.3, a1: R.a0 + a1 - 0.3, n0: R.n0 + 0.1, n1: R.n0 + 2.6 }, y + 1.5, 1.7); }
    else { const tw = Math.min(2.6, a0, w - a1); tcBar(H, a0, a1, y, y + 0.4, 0.3, K.pale, -1, "fetub"); if (tw > 1.1) for (const p of [a0 - tw, a1]) { const Q: SbRect = { a0: R.a0 + p + 0.01, a1: R.a0 + p + tw - 0.01, n0: R.n0 + 0.02, n1: R.n0 + tw }; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, y + 1.6, W); for (const q of [0, 1, 2]) { const z = sbFace(b, s, Q, q); sbPic(z, z.L * 0.25, z.L * 0.75, 0.03, y - 0.9, y + 1.1, SB_ARCHED, W, q); } tcRise(K, sbIn(Q, 0, 0), y + 1.6, Mi(9, 2) ? tcBulge(tw / 2, tw * 1.1) : tcLine(tw / 2, tw * 1.6), K.cu, W, true); } }
  }
  // The skylight along the passage, and what tops the wings: a rail, pavilions at the ends or a low roof on each side of it.
  { const g = r * 0.86, z = Math.min(g * 0.8, 2.6), n = 5, k = sbRound((d - 1.2) / 3, 2), at = (i: number): [number, number] => [c - Math.cos(Math.PI * i / n) * g, top + 0.5 + Math.sin(Math.PI * i / n) * z]; for (let i = 0; i < n; i++) { const [t0, h0] = at(i), [t1, h1] = at(i + 1); tcFacet(F0, [t0, -1, h0], [t0, -d + 0.4, h0], [t1, -d + 0.4, h1], [t1, -1, h1], [i < n / 2 ? -0.6 : 0.6, 0, 1], 0xffffff, sbVar(FACADE.CURTAIN, 1), k, 1); }
    for (const e of [-1, 1]) sbWall(F0, c + e * g, -1, c + e * g, -d + 0.4, e, 0, top, top + 0.5, W); const F = { ...F0, n: R.n1 - 0.4, on: 1 }; tcFan(F, c, top + 0.5, g, z, 0, 0x4a6474, n); tcFan(F0, c, top + 0.5, g, z, -1, 0x4a6474, n); sbQ(F, c - g, c + g, 0, top, top + 0.5, W); }
  const cap = Mi(10, 4), D2 = Math.min(d - 0.5, 6.5); for (const [t0, t1, k] of [[0, a0, 0], [a1, w, 1]] as const) {
    const L = t1 - t0; if (L < 2.6 || cap === 0 || (cap === 1 && L < 3.4)) { tcRail(K, F0, t0 + 0.02, t1 - 0.02, top, W); continue; }
    if (cap === 1) { const e = Math.min(4.4, L - 0.4), x = k ? w - e : 0, Q: SbRect = { a0: R.a0 + x + 0.05, a1: R.a0 + x + e - 0.05, n0: R.n0 + 0.1, n1: R.n0 + e }; tcRise(K, Q, top, tcMansard(Mi(11, 3), e * 0.42, e * 0.9), K.cu, W, true); tcRail(K, F0, k ? t0 + 0.02 : e + 0.1, k ? w - e - 0.1 : t1 - 0.02, top, W); }
    else { const Q: SbRect = { a0: R.a0 + t0 + 0.05, a1: R.a0 + t1 - 0.05, n0: R.n0 + 0.1, n1: R.n0 + D2 }; const roof: TcRoof = { y: top, p: cap === 2 ? tcLine(Math.min(D2, L) * 0.46, 2.9) : tcBulge(Math.min(D2, L) * 0.4, 2.6) }, F = sbFace(b, s, Q, 0); F.c0 = F.c1 = true; tcRise(K, Q, top, roof.p, K.cu, W, true); if (cap === 3) tcDormers(K, F, roof, sbRound(L / 4, 1, 3), 1.3, top + 0.15, 1.2, -0.05, K.pale, 2); }
  }
};

const TC_STONE = [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 5, 0, 1.1], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 2 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 2 }, { e: [ENTRY.stoop, 5, 2, 0.35], w: 1, y: [1884, 1916] as [number, number] }];
const TC_GLASS = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 1 }];
export const TERMINAL_TYPES: Record<string, BuildingType> = {
  terminalblock: { draw: tcTerminalBlock, years: [1909, 1931], width: [14, 42], depth: [13, 21], floors: [7, 9], mats: ["stone", "brick"], shop: "may", corner: "may", mid: true, entries: TC_STONE, done: ["awning"] },
  railhotel: { draw: tcRailHotel, years: [1902, 1931], width: [18, 42], depth: [13, 21], floors: [8, 16], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: TC_STONE, done: ["awning"] },
  lineoffice: { draw: tcLineOffice, years: [1884, 1912], width: [10, 28], depth: [13, 21], floors: [5, 10], mats: ["stone", "brick"], shop: "never", corner: "may", mid: true, entries: TC_STONE, done: [] },
  coppertower: { draw: tcCopperTower, years: [1920, 1937], width: [14, 34], depth: [13, 21], floors: [14, 28], mats: ["stone", "brick", "tile"], shop: "may", corner: "may", mid: true, entries: TC_STONE, done: ["awning"] },
  ticketoffice: { draw: tcTicketOffice, years: [1892, 1936], width: [7, 16], depth: [10, 21], floors: [1, 3], mats: ["stone", "brick", "tile"], shop: "may", corner: "may", mid: true, entries: TC_STONE, done: [] },
  airrightsslab: { draw: tcAirRights, years: [1955, 1978], width: [18, 42], depth: [13, 21], floors: [9, 22], mats: ["concrete", "metal", "stone"], shop: "never", corner: "may", mid: true, entries: TC_GLASS, done: [] },
  trainshedtower: { draw: tcShedTower, years: [1985, 2023], width: [16, 42], depth: [13, 21], floors: [9, 24], mats: ["metal", "stone", "glass"], shop: "never", corner: "may", mid: true, entries: TC_GLASS, done: [] },
  concourse: { draw: tcConcourse, years: [1908, 1942], width: [10, 30], depth: [13, 21], floors: [2, 3], mats: ["stone", "brick", "tile"], shop: "always", corner: "may", mid: true, entries: TC_STONE, done: ["awning"] },
};
