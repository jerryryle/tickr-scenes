// Row houses, tenements and apartment houses of a dense city, on street fronts (streetbuild.ts).
//
// The pieces are streetblocks.ts's, on its faces (SbFace). The houses add a kit of their own (MrKit): the storeys, which
// stand over the entrance's sill, and the rooms beside the door. What stands out from a front follows a **path**, a line of
// points (t, o) along the face, so that a bay's cornice turns with the bay.
// What is under about 0.6 m, a pixel of the board at Batch.fineFrom's distance, is behind it. The walls, windows, bays, cornice
// fronts and roof lines are not.
//
// On a front the wall is at o = 0, bands and bases up to 0.016, window frames at 0.022, glass at 0.034 and heads and sills
// from 0.028. The railing of an areaway stands just inside the back of the pavement.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Entry, EntryInk } from "./streetdoors.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbFill, SbRect, SbWin } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import {
  SB_ARCHED, SB_BRICK_WIN, SB_G, SB_GLASS, SB_IRON, SB_LOW, SB_OVER, SB_SASH, SB_SMOOTH_WIN, SB_TWO, sbAdded, sbBar, sbBase, sbBay, sbBehind, sbBlock, sbBody,
  sbBrackets, sbColumns, sbCutWall, sbEntry, sbEscape, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbPic, sbQ, sbReface, sbRoof, sbRoofTop, sbRound, sbSkin,
  sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

type MrPath = readonly (readonly [t: number, o: number])[];
interface MrKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];    // the stretch of the front (t) and the height the entrance takes
  y: number[]; top: number;          // each storey's floor, the first at the door's sill, then the top of the wall
  clear?: number;                    // the foot of the cornice, which the heads of the windows under it keep below
  frame: number; cell: number;       // the window frames' colour, and the next window's room
}
// `hs`: the storeys' heights from the ground up, the last one for all the rest.
function mrStart(b: Building, s: Batch, rnd: Rand, hs: readonly number[]): MrKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), y = [E ? E.sill : SB_G + 0.02];
  for (let i = 0; i < b.floors; i++) y.push(y[i] + hs[Math.min(i, hs.length - 1)]);
  const d = b.door - b.a0, keep: MrKit["keep"] = E ? [Math.min(E.keep[0], b.door - E.lane - 0.13) - b.a0, Math.max(E.keep[1], b.door + E.lane + 0.13) - b.a0, E.top + 0.56] : [d - 0.9, d + 0.9, SB_G + 3];
  return { b, s, rnd, M, Mi, R, F, w: F.L, fr: sbFronts(b), E, keep, y, top: y[b.floors], frame: [b.trim, 0x2e2c2a, 0xe6dfcf][Mi(60, 3)], cell: Math.floor(rnd() * 40) };
}
// The stretches of the ground floor beside the entrance that have room for a window, `e` in from the ends, the widest first.
const mrRooms = (K: MrKit, e = 0.3, min = 1.15) => ([[e, K.keep[0] - 0.17], [K.keep[1] + 0.17, K.w - e]] as [number, number][]).filter(([a, c]) => c - a > min).sort((p, q) => Math.round((q[1] - q[0] - p[1] + p[0]) * 100));
// Draws t0..t1 of something along the front's foot, up to y1, in the pieces that leave the entrance's stretch free.
function mrSplit(K: MrKit, F: SbFace, y0: number, y1: number, draw: (t0: number, t1: number, y0: number, y1: number) => void) {
  const k0 = K.keep[0] - 0.01, k1 = K.keep[1] + 0.01, ky = K.keep[2];
  if (F.which || y0 >= ky) { draw(0.012, F.L - 0.012, y0, y1); return; }
  if (k0 > 0.1) draw(0.012, k0, y0, Math.min(y1, ky)); if (K.w - k1 > 0.1) draw(k1, K.w - 0.012, y0, Math.min(y1, ky));
  if (y1 > ky + 0.01) draw(0.012, K.w - 0.012, ky, y1);
}

// ---- pieces ------------------------------------------------------------------------------------------
// The face along a line on F from (ta, oa) to (tb, ob): a bay's front or its cheek.
function mrSeg(F: SbFace, ta: number, oa: number, tb: number, ob: number): SbFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L, m = Math.max(oa, ob);
  return { ...F, a: F.a + F.da * ta + F.oa * oa, n: F.n + F.dn * ta + F.on * oa, da: F.da * ct + F.oa * co, dn: F.dn * ct + F.on * co, oa: F.oa * ct - F.da * co, on: F.on * ct - F.dn * co, L, low: F.low - m, high: F.high - m, c0: false, c1: false };
}
// A cornice or a band along a path, `proj` out from it, its corners mitred.
function mrCrown(F: SbFace, P: MrPath, y0: number, y1: number, proj: number, c: number) {
  if (F.c0 || F.c1) proj = Math.min(proj, SB_OVER);
  const m0 = F.c0 ? -proj : 0.015, m1 = F.c1 ? F.L + proj : F.L - 0.015;
  const n = P.length - 1, N = P.slice(1).map(([t, o], i) => { const L = Math.hypot(t - P[i][0], o - P[i][1]); return [(P[i][1] - o) / L, (t - P[i][0]) / L]; });
  const Q = P.map(([t, o], i): [number, number] => {
    const [a, d] = N[Math.max(0, i - 1)], [e, f] = N[Math.min(n - 1, i)], k = proj / (1 + a * e + d * f), x = t + (a + e) * k;
    return [i === 0 && t < 0.02 ? m0 : i === n && t > F.L - 0.02 ? m1 : Math.max(m0, Math.min(m1, x)), Math.min(F.high, o + (d + f) * k)];
  });
  const lid = (y: number, up: number, col: number) => { for (let i = 0; i < n; i++) sbSlope(F, [...Q[i], y], [...Q[i + 1], y], [...P[i + 1], y], [...P[i], y], [0, 0, up], col); };
  for (let i = 0; i < n; i++) sbWall(F, ...Q[i], ...Q[i + 1], N[i][0], N[i][1], y0, y1, c);
  if (proj <= 0.1) return;
  const m = F.s.mark(); lid(y1, 1, shade(c, 1.04)); lid(y0, -1, shade(c, 0.6));
  sbWall(F, P[0][0], P[0][1], Q[0][0], Q[0][1], -1, 0, y0, y1, shade(c, 0.85)); sbWall(F, P[n][0], P[n][1], Q[n][0], Q[n][1], 1, 0, y0, y1, shade(c, 0.85)); F.s.fineFrom(m);
}
const mrFlat = (F: SbFace): MrPath => [[0, 0], [F.L, 0]];
// A parapet or a gable by its outline, points (t, y) from left to right over y0. Two points at one t are a step.
function mrCrest(F: SbFace, line: readonly (readonly [number, number])[], y0: number, c: number, cap: number, o = 0.012, thick = 0.32) {
  const P = line.filter(([, y], i) => !i || i === line.length - 1 || y !== line[i - 1][1] || y !== line[i + 1][1]);   // (a level stretch is one piece)
  for (let i = 0; i + 1 < P.length; i++) {
    const [t0, a] = P[i], [t1, z] = P[i + 1]; let m = F.s.mark();
    if (t1 - t0 < 0.01) { sbWall(F, t0, -thick, t0, o, z > a ? -1 : 1, 0, Math.min(a, z), Math.max(a, z), shade(c, 0.86)); F.s.fineFrom(m); continue; }
    sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, z], [t0, o, a], [0, 1, 0], c); m = F.s.mark(); sbSlope(F, [t0, o + 0.06, a], [t1, o + 0.06, z], [t1, -thick, z], [t0, -thick, a], [0, 0, 1], cap);
    sbSlope(F, [t0, -thick, y0], [t1, -thick, y0], [t1, -thick, z], [t0, -thick, a], [0, -1, 0], shade(c, 0.8)); sbSlope(F, [t0, o + 0.06, a - 0.16], [t1, o + 0.06, z - 0.16], [t1, o + 0.06, z], [t0, o + 0.06, a], [0, 1, 0], cap); F.s.fineFrom(m);
  }
  const [t0, a] = P[0], [t1, z] = P[P.length - 1], m = F.s.mark();
  if (a > y0 + 0.02) sbWall(F, t0, -thick, t0, o, -1, 0, y0, a, shade(c, 0.86)); if (z > y0 + 0.02) sbWall(F, t1, -thick, t1, o, 1, 0, y0, z, shade(c, 0.86)); F.s.fineFrom(m);
}
// Outlines for mrCrest over t0..t1 at y, h high.
type MrShape = "gable" | "step" | "curve" | "raised" | "arch" | "teeth";
function mrShape(k: MrShape, t0: number, t1: number, y: number, h: number): [number, number][] {
  const half: Record<MrShape, [number, number][]> = {
    gable: [[0, 0.12], [0.06, 0.12], [0.5, 1]], step: [[0, 0.25], [0.17, 0.25], [0.17, 0.62], [0.33, 0.62], [0.33, 1], [0.5, 1]],
    curve: [[0, 0.22], [0.14, 0.22], [0.2, 0.34], [0.25, 0.7], [0.33, 0.8], [0.4, 0.94], [0.5, 1]], raised: [[0, 0.4], [0.27, 0.4], [0.27, 1], [0.5, 1]],
    arch: [[0, 0.35], [0.26, 0.35], [0.32, 0.72], [0.41, 0.94], [0.5, 1]], teeth: [[0, 1], [0.13, 1], [0.13, 0.5], [0.29, 0.5], [0.29, 1], [0.42, 1], [0.42, 0.5], [0.5, 0.5]],
  };
  const P = half[k], at = (u: number, v: number): [number, number] => [t0 + (t1 - t0) * u, y + h * v];
  return [...P.map(([u, v]) => at(u, v)), ...P.slice(0, -1).reverse().map(([u, v]) => at(1 - u, v))];
}
// The panes of sashes and casements, one of a kind's by its tenant, and a wall's plain colour beside its pattern.
const MR_SASH: SbCrop[] = [[FACADE.VICT_SASH, 44, 24, 84, 98], [sbVar(FACADE.VICT_SASH, 1), 44, 24, 84, 98], [FACADE.BRICK, 42, 30, 86, 92], [sbVar(FACADE.VICT_SASH, 2), 48, 24, 80, 96]];
const MR_FRENCH: SbCrop[] = [[FACADE.VICT_GRAND, 46, 28, 86, 102], [sbVar(FACADE.VICT_GRAND, 3), 46, 28, 86, 102]];
const MR_PANES: SbCrop = [FACADE.VICT_MILL, 34, 48, 94, 100];
const mrTone = (c: number) => shade(c, 0.94);
// `head`: over it nothing (0), a flat lintel (1), a hood on the wall (2), a low arch (3), a pediment (4) or a keystone (5). `round`: it is round-topped.
interface MrWin { head?: number; hc?: number; sill?: boolean; frame?: number; crops?: SbCrop[]; round?: boolean; pair?: number; plain?: boolean }
function mrWin(K: MrKit, F: SbFace, t: number, y: number, w: number, h: number, q: MrWin = {}) {
  if (K.clear && y < K.clear - 0.9) {   // (a window that would reach the cornice loses its hood, and then some of its height)
    const lift = q.round ? w / 2 + 0.22 : 0.09, hood = q.round ? 0 : [0, 0.3, 0.32, Math.min(0.5, w * 0.36), 0.52, 0.42][q.head ?? 0]; if (y + h + lift + hood > K.clear) q = { ...q, head: 0 };
    h = Math.min(h, K.clear - 0.03 - lift - y);
  }
  const a = t - w / 2, e = t + w / 2, f = 0.09, hc = q.hc ?? K.b.trim, c = q.frame ?? K.frame, C = q.crops ?? MR_SASH, n = q.pair ?? 1, r = w / 2, yt = y + h;
  if (K.b.done.includes("bricked") && F.which !== 0 && K.rnd() < 0.3) { sbQ(F, a, e, 0.022, y, yt, shade(K.b.wall, 0.8)); return; }
  const m0 = K.s.mark(); sbQ(F, a - f, e + f, 0.022, y - f, yt + (q.round ? 0 : f), c);
  if (q.round) mrFan(F, t, yt, r - 0.02, r - 0.02, 0.034, 0x2c3b52); K.s.fineFrom(m0);
  for (let i = 0; i < n; i++) sbPic(F, a + (w * i) / n + (i ? 0.05 : 0), a + (w * (i + 1)) / n - (i < n - 1 ? 0.05 : 0), 0.034, y, yt, C[Math.floor(K.rnd() * C.length)], 0xffffff, K.cell++, Math.floor(y / 2.7));
  const m = K.s.mark(), y2 = yt + f; if (q.round) { mrFan(F, t, yt, r + f + 0.13, r + f + 0.13, 0.018, hc); mrFan(F, t, yt, r + f, r + f, 0.026, c); }
  if (q.sill) sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y - f - 0.17, y - f, hc);
  if (q.round || !q.head) { /* nothing over it */ }
  else if (q.head === 1) sbQ(F, a - f - 0.14, e + f + 0.14, 0.028, y2, y2 + 0.3, hc);
  else if (q.head === 2) sbBar(F, a - f - 0.145, e + f + 0.145, y2 + 0.05, y2 + 0.32, 0.2, hc, 0, "feu");   // (its ends clear of the sides of a bracket)
  else if (q.head === 3) mrFan(F, t, y2, r + f + 0.14, Math.min(0.5, w * 0.36), 0.028, hc);
  else if (q.head === 4) { sbBar(F, a - f - 0.16, e + f + 0.16, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - f - 0.16, 0.13, y2 + 0.14], [e + f + 0.16, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.52], [0, 1, 0], hc); }
  else { sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y2, y2 + 0.24, hc); sbQ(F, t - 0.13, t + 0.13, 0.036, y2 - 0.05, y2 + 0.42, shade(hc, 1.06)); }
  K.s.fineFrom(m);
}
// sbBar for a band or a ledge too thin to see from afar.
function mrBand(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") { const m = F.s.mark(); sbBar(F, t0, t1, y0, y1, out, c, back, parts); F.s.fineFrom(m); }
// sbBar for a rail or a ledge of which only the front is seen from afar.
function mrFront(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") { sbBar(F, t0, t1, y0, y1, out, c, back, "f"); mrBand(F, t0, t1, y0, y1, out, c, back, parts.replace("f", "")); }
// Half an ellipse standing on y.
function mrFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number) {
  const P = [[-1, 0], [-0.72, 0.69], [0, 1], [0.72, 0.69], [1, 0]].map(([u, v]) => [t + u * r, o, y + v * h] as const);
  for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c);
}
const mrRow = (K: MrKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: MrWin = {}) => { for (let i = 0; i < n; i++) mrWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, Math.min(w, (t1 - t0) / n - 0.34), h, q); };
// The ground floor's windows, in the rooms beside the entrance.
function mrGroundWins(K: MrKit, sill: number, w: number, h: number, q: MrWin, skip: readonly [number, number] | null = null) {
  for (const [a, e] of mrRooms(K)) if (a !== skip?.[0]) mrRow(K, K.F, a, e, Math.max(1, Math.floor((e - a) / (w + 0.55))), K.y[0] + sill, w, h, q);
}
// Under a raised ground floor, a cellar window in each room, and the lines of a rusticated base.
function mrCellar(K: MrKit) {
  if (K.y[0] < SB_G + 0.6) return;
  for (const [a, e] of mrRooms(K)) sbQ(K.F, (a + e) / 2 - 0.5, (a + e) / 2 + 0.5, 0.03, SB_G + 0.16, K.y[0] - 0.12, 0x272c33);
}
function mrCourses(K: MrKit, F: SbFace, y0: number, y1: number, c: number, step = 0.52, o = 0.012) {
  const m = K.s.mark(); for (let y = y0 + step; y < y1 - 0.15; y += step) mrSplit(K, F, y, y + 0.055, (a, e, u, v) => sbQ(F, a, e, o, u, v, c)); K.s.fineFrom(m);
}
// The end of a front that turns no corner, from o0 to o1 out, where a gap or the yard behind a side street shows it.
function mrEnds(b: Building, F: SbFace, y0: number, y1: number, o0: number, o1: number, c: number) {
  if (!F.c0 && (F.which || b.flank[0] === "gap")) sbWall(F, 0.004, o0, 0.004, o1, -1, 0, y0, y1, c);
  if (!F.c1 && (F.which || b.flank[1] === "gap")) sbWall(F, F.L - 0.004, o0, F.L - 0.004, o1, 1, 0, y0, y1, c);
}
// The solid house and the skins of its fronts: the ground floor in `lc` and `lm` up to y `yl`, and the wall over it.
function mrShell(K: MrKit, c: number, mat: Material, lc = c, lm: Material = mat, yl = K.y[1]) {
  const { b, s, R, y, top, fr } = K;
  sbGround(b, s, R, SB_G, y[1], c, fr, 0.06, FACADE.BRICK); sbBody(b, s, R, y[1], top, c, fr, 0.06, FACADE.BRICK, Math.max(1, b.floors - 1));
  for (const q of fr) { const F = sbFace(b, s, R, q); if (q) sbSkin(F, SB_G, yl, lc, lm); else sbCutWall(b, F, 0, F.L, SB_G, yl, lc, lm); sbSkin(F, yl, top, c, mat); mrEnds(b, F, SB_G, top, -0.07, 0, c); }
}
// An entrance. From afar it is its leaf and frame, which drawEntry draws first (30 vertices), and a ramp for a tall flight, which is hidden in the steps.
function mrEntry(s: Batch, b: Building, ink: EntryInk) {
  const E = entryOf(b)!, w = E.way; if (E.kind === ENTRY.stoop && w && E.steps > 3) {
    const F = sbFace(b, s, sbLot(b), 0), d = b.door - F.a, l = E.lane - 0.08, y = E.sill - 0.2, o = E.out - 0.02, c = shade(ink.stone ?? b.trim, 0.8);
    sbSlope(F, [d - l, 0, y], [d + l, 0, y], [d + l, o, SB_G], [d - l, o, SB_G], [0, 1, 1], c); for (const k of [-1, 1]) sbTri(F, [d + k * l, 0, y], [d + k * l, 0, SB_G], [d + k * l, o, SB_G], [k, 0, 0], shade(c, 0.88));
  }
  const m = s.mark(); drawEntry(s, b, ink); s.fineFrom(m + 30);
}
// A flat roof (sbRoof) whose parapet, all but the roof itself (6 vertices), is left out from afar. `tall`: the parapet's front (6 more) stays,
// as does a sheet inside it along each side on a street.
function mrRoof(b: Building, s: Batch, R: SbRect, y: number, ph: number, c: number, tall = false) {
  const m = s.mark(); sbRoof(b, s, R, y, ph, c); s.fineFrom(m + (tall ? 12 : 6));
  if (tall) for (const q of sbFronts(b)) if (q) { const F = sbFace(b, s, R, q); sbQ(F, 0.3, F.L - 0.3, -0.12, y, y + ph - 0.02, c); }
}
function mrDoor(K: MrKit, head: 0 | 1 | 2, stone: number, hood = false) {
  if (K.E) mrEntry(K.s, K.b, { stone, wood: K.frame === 0x2e2c2a ? shade(K.b.accent, 0.8) : K.frame, wall: shade(stone, 0.75), head, headC: stone, hood });
  else sbEntry(K.b, K.F, K.b.door - K.F.a, head === 2 ? "arch" : head ? "stone" : "plain", K.y[1]);
}
// The windows of a side on a street, clear of what the front's corner carries.
function mrSides(K: MrKit, w: number, h: number, q: MrWin) {
  for (const k of K.fr) if (k) { const F = sbFace(K.b, K.s, K.R, k), n = sbRound(F.L / 3.7, 2); for (let i = 0; i < K.b.floors; i++) mrRow(K, F, 0.5, F.L - 0.5, n, K.y[i] + 0.85, w, h, { ...q, sill: false, head: q.head === 2 ? 1 : q.head }); }
}
// A bay on face F over t0..t1 from y0 to y1, with a window on each side of it at each of `at` ([sill, height]). It returns its plan.
type MrBayShape = "cant" | "square" | "bow";
function mrBay(K: MrKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, shape: MrBayShape, at: readonly (readonly [number, number])[], c: number, mat: Material, q: MrWin, cap?: number): MrPath {
  const w = t1 - t0, k = shape === "cant" ? Math.min(out, w * 0.25) : 0.02;
  const P: MrPath = shape === "bow" ? [[t0, 0], [t0 + w * 0.13, out * 0.58], [t0 + w * 0.35, out], [t1 - w * 0.35, out], [t1 - w * 0.13, out * 0.58], [t1, 0]] : [[t0, 0], [t0 + k, out], [t1 - k, out], [t1, 0]];
  const mid = (P.length - 2) / 2;
  for (let i = 0; i + 1 < P.length; i++) {
    const G = mrSeg(F, ...P[i], ...P[i + 1]), m = i === mid;
    sbSkin(G, y0, y1, m ? c : shade(c, Math.abs(i - mid) > 1 ? 0.84 : 0.93), mat);
    if (G.L > 0.72 && (m || shape !== "square")) for (const [y, h] of at) { const n = m && G.L > 2.1 ? 2 : 1; mrRow(K, G, 0, G.L, n, y, m && n === 1 ? 1.25 : 1, h, q); }
  }
  for (let i = 1; i + 1 < P.length; i++) { const tri = (y: number, up: number, col: number) => sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, up], col); if (cap !== undefined) tri(y1, 1, cap); if (y0 > SB_G + 1) tri(y0, -1, shade(c, 0.5)); }
  if (y0 > SB_G + 1) mrCrown(F, P, y0, y0 + 0.22, 0.05, shade(c, 0.85));
  return P;
}
const mrPlan = (F: SbFace, bay: MrPath): MrPath => [...(bay[0][0] > 0.03 ? [[0, 0] as const] : []), ...bay, ...(bay[bay.length - 1][0] < F.L - 0.03 ? [[F.L, 0] as const] : [])];
// A steep slate storey over the fronts, h high, with a flat top.
function mrMansard(K: MrKit, y: number, h: number, back: number, at: readonly number[], dormer: number) {
  const { b, s, R } = K, I = sbBehind(b, R, back), c = b.roof;
  sbBody(b, s, I, y - 0.31, y + h, shade(b.wall, 0.8), []);   // (from the roof under it, which the cornice hides)
  for (const q of K.fr) {
    const F = sbFace(b, s, R, q), i0 = F.c0 && q === 0 ? back : q ? back : 0, i1 = F.c1 && q === 0 ? F.L - back : F.L;
    sbSlope(F, [0, 0, y], [F.L, 0, y], [i1, -back - 0.012, y + h], [i0, -back - 0.012, y + h], [0, 1, 0.4], c);
    for (const [t, d, on] of [[0, -1, F.c0], [F.L, 1, F.c1]] as const) if (!on) { sbTri(F, [t, 0, y], [t, -back, y], [t, -back, y + h], [d, 0, 0], shade(b.wall, 0.8)); sbWall(F, t, -back, t, 0, d, 0, y - 0.31, y, shade(b.wall, 0.8)); }
    sbBar(F, i0 && !q ? i0 : 0, F.L, y + h - 0.1, y + h + 0.12, -back + 0.1, b.trim, -back - 0.05, "ft");
    const n = Math.max(2, Math.round(F.L / 3.4)); for (const t of q ? Array.from({ length: n }, (_, i) => (F.L * (i + 0.5)) / n) : at) mrDormer(K, F, t, y + 0.16, 1.15, h * 0.66, -0.06, back / h, dormer, b.trim);
  }
  sbRoof(b, s, I, y + h - 0.024, 0, b.wall);   // (a hair under the tops of its walls)
}
// A dormer on a slope that falls back `run` m for each it rises: its face at `o`. `kind`: a gable (0), a round head (1) or a flat lid (2).
function mrDormer(K: MrKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, run: number, kind: number, c: number) {
  const a = t - w / 2 - 0.12, e = t + w / 2 + 0.12, deep = (h + 0.1) * run + 0.1;
  sbQ(F, a, e, o, y, y + h, c); const G = mrSeg(F, 0, o, F.L, o); mrWin(K, G, t, y + 0.16, w - 0.3, h - 0.36, {});
  for (const [x, d] of [[a, -1], [e, 1]] as const) sbTri(F, [x, o, y], [x, o, y + h], [x, o - h * run - 0.05, y + h], [d, 0, 0], shade(c, 0.8));
  if (kind === 2) { sbBar(F, a - 0.08, e + 0.08, y + h, y + h + 0.13, o + 0.12, c, o - deep - 0.2 * run, "fet"); return; }
  const r = kind ? 0.42 : 0.55;
  if (kind) mrFan(F, t, y + h, (e - a) / 2 + 0.08, r, o + 0.05, c); else sbTri(F, [a - 0.08, o + 0.05, y + h], [e + 0.08, o + 0.05, y + h], [t, o + 0.05, y + h + r], [0, 1, 0], c);
  const d1 = o - deep - r * run; for (const [x, d] of [[a - 0.1, -1], [e + 0.1, 1]] as const) sbSlope(F, [x, o + 0.09, y + h - 0.02], [t, o + 0.09, y + h + r], [t, d1, y + h + r], [x, d1, y + h - 0.02], [d, 0, 1], K.b.roof);
}
// A pitched roof with its ridge along the street, `h` over the eaves at y, its dormers on the front slope.
function mrPitched(K: MrKit, y: number, h: number, dormers: readonly number[], w: number, kind: number) {
  const { F, b } = K, d = b.d, m = d / 2, run = m / h, e0 = F.c0 ? -0.18 : 0, e1 = F.c1 ? F.L + 0.18 : F.L, over = 0.22;
  sbSlope(F, [e0, over, y], [e1, over, y], [e1, -m, y + h], [e0, -m, y + h], [0, 1, 1], b.roof); sbSlope(F, [e0, -d, y], [e1, -d, y], [e1, -m, y + h], [e0, -m, y + h], [0, -1, 1], b.roof);
  sbFlat(F, e0, e1, 0, over, y, shade(b.trim, 0.6), -1); sbQ(F, e0, e1, over + 0.012, y - 0.08, y + 0.12, b.trim);
  for (const [t, k, on] of [[0, -1, F.c0], [F.L, 1, F.c1]] as const) sbTri(F, [t, over, y], [t, -d, y], [t, -m, on ? y + h - 0.01 : y + h], [k, 0, 0], on ? b.wall : shade(b.wall, 0.85));
  for (const t of dormers) mrDormer(K, F, t, y + 0.62 / run + 0.05, w, 1.25, -0.55, run, kind, K.M(61) < 0.5 ? b.trim : shade(b.roof, 0.85));
}
function mrChimney(K: MrKit, left: boolean, n: number, y0: number, y1: number, w = 0.75) {
  const a = left ? K.R.a0 + 0.02 : K.R.a1 - w - 0.02, c = shade(K.b.wall, 0.78); sbBlock(K.b, K.s, a, a + w, K.R.n0 + n, K.R.n0 + n + 1.1, y0, y1, c);
  const m = K.s.mark(); sbBlock(K.b, K.s, a + 0.18, a + w - 0.18, K.R.n0 + n + 0.2, K.R.n0 + n + 0.9, y1, y1 + 0.32, 0xa4603e); K.s.fineFrom(m);
}
// The ground before the house: an areaway sunk behind an iron railing, or a hedge behind it.
function mrArea(K: MrKit, stone: number) {
  const { b, s, F } = K, o = b.n0 - 0.08, m = s.mark(); if (b.n0 < 0.7) return;
  const green = K.M(62) < 0.35, tall = 0.9 + K.M(63) * 0.25;
  for (const [t0, t1, side] of [[0.03, K.keep[0] - 0.05, 0], [K.keep[1] + 0.05, F.L - 0.03, 1]]) {
    if (t1 - t0 < 0.5) continue; const back = b.flank[side] !== "party", rail = (a: number, e: number, y0: number, y1: number) => { sbQ(F, a, e, o - 0.07, y0, y1, SB_IRON); if (back) sbWall(F, a, o - 0.07, e, o - 0.07, 0, -1, y0, y1, SB_IRON); };
    sbFlat(F, t0, t1, 0.02, o - 0.18, SB_G + 0.015, green ? 0x55703f : 0x3b3c3e); sbBlock(b, s, F.a + t0, F.a + t1, b.n0 - o, b.n0 - o + 0.16, SB_G, SB_G + 0.2, stone);
    if (green) sbBlock(b, s, F.a + t0 + 0.15, F.a + t1 - 0.15, b.n0 - o + 0.2, b.n0 - o + 0.55, SB_G, SB_G + 0.75, 0x43683a);
    const n = Math.max(2, Math.round((t1 - t0) / 0.3)); rail(t0, t1, SB_G + tall - 0.05, SB_G + tall);
    for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0 - 0.045) * i) / n; rail(t, t + 0.045, SB_G + 0.2, SB_G + tall + 0.08); }
  }
  s.fineFrom(m);
}
// Brackets under a tenement's cornice, each a console that tapers down to the wall.
function mrBrackets(F: SbFace, y: number, h: number, out: number, n: number, c: number) {
  for (let i = 0; i < n; i++) {
    const t = 0.35 + ((F.L - 0.7) * i) / (n - 1), y0 = y - h; sbSlope(F, [t - 0.12, 0.09, y0], [t + 0.12, 0.09, y0], [t + 0.12, out, y], [t - 0.12, out, y], [0, 1, 0], c);
    for (const k of [-1, 1]) sbTri(F, [t + k * 0.12, 0.05, y0], [t + k * 0.12, 0.05, y], [t + k * 0.12, out, y], [k, 0, 0], shade(c, 0.9));
  }
}
// A cornice of pressed metal or stone at the head of a wall, its top at y, along a path. `kind`: brackets under a deep
// lid (0), square blocks (1), a classical one over dentils (2) or courses of brick (3).
function mrCornice(K: MrKit, F: SbFace, P: MrPath, y: number, kind: number, c: number, big = 1) {
  if (kind === 3) { for (const [i, o] of [0.06, 0.13, 0.2].entries()) mrCrown(F, P, y - 0.54 + i * 0.18, y - 0.36 + i * 0.18, o, i === 2 ? c : shade(K.b.wall, 0.8)); return; }
  const h = (kind === 2 ? 0.75 : 1) * big, out = (kind === 2 ? 0.62 : 0.55) * big, lid = 0.26 * big;
  const m0 = K.s.mark(); mrCrown(F, P, y - h, y - h + 0.12, 0.1, c); K.s.fineFrom(m0); mrCrown(F, P, y - h + 0.12, y - lid, 0.05, shade(c, 0.86)); mrCrown(F, P, y - lid, y, out, c);
  // (Only what faces the street has them, and a side street's front only the big ones.)
  const seg = P.slice(1).map((q, i) => mrSeg(F, P[i][0], P[i][1], q[0], q[1])).filter((G) => G.L > 0.8 && Math.abs(G.da * F.da + G.dn * F.dn) > 0.99), m = K.s.mark();
  if (big > 1.2 && kind !== 2) for (const G of seg) mrBrackets(G, y - lid - 0.002, (h - lid) * (kind ? 0.66 : 0.95), out * (kind === 1 ? 0.6 : 0.78), Math.max(2, Math.round(G.L / (kind ? 1.5 : 1.05))), shade(c, kind === 1 ? 0.95 : 1));
  else if (kind !== 2) for (const G of seg) sbBrackets(G, y - lid - 0.002, (h - lid) * (kind ? 0.66 : 0.95), out * (kind === 1 ? 0.6 : 0.78), Math.max(2, Math.round(G.L / (kind ? 1.5 : 1.05))), shade(c, kind === 1 ? 0.95 : 1));
  else if (!F.which) for (const G of seg) { const n = Math.round((G.L - 0.2) / 0.62); for (let i = 0; i < n; i++) { const t = 0.12 + ((G.L - 0.24) * (i + 0.5)) / n; sbQ(G, t - 0.14, t + 0.14, 0.2, y - lid - 0.2, y - lid - 0.002, c); } }
  K.s.fineFrom(m);
}
// The flat roof of a house and what stands on it.
function mrTop(K: MrKit, ph = 0.45) {   // (the parapet is as high as the cornices before it, whose tops would hang clear of a lower one)
  const { b, s, R, top } = K; mrRoof(b, s, R, top, ph, b.wall);
  if (b.done.includes("storey")) { const T = sbAdded(b, s, R, top); sbRoofTop(b, s, T.R, T.y, K.rnd, {}); return; }
  mrChimney(K, K.M(64) < 0.5, b.d * 0.35, top, top + 1.7); sbRoofTop(b, s, R, top, K.rnd, { units: 1 });
}
// The top of a cornice that goes round a bay, level with it.
function mrLid(F: SbFace, P: MrPath, y: number, c: number) { for (let i = 1; i + 1 < P.length; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, 1], c); }
const mrInk = (b: Building, k: number) => [b.trim, shade(b.wall, 1.2), shade(b.wall, 0.66), lerpColor(b.wall, 0xd8cdb8, 0.55)][k];

// ---- houses --------------------------------------------------------------------------------------------
// A plain brick house of the 1830s to the 1850s: three bays, stone lintels and a pitched roof with dormers. By model it was
// given a low attic storey under a wooden cornice, a studio's wide window in the roof, or a brick parapet.
const mrFederal: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [3.15, 3, 2.75]), { M, Mi, F, w, y, top } = K, roof = [0, 0, 1, 2, 3, 4][Mi(1, 6)], head = [1, 1, 3, 5][Mi(2, 4)], hc = [b.trim, 0xd3cbb9, shade(b.wall, 0.68)][Mi(3, 3)], n = w > 6 || M(4) < 0.7 ? 3 : 2, shut = M(5) < 0.3;
  const q: MrWin = { head, hc, sill: true }, ww = n === 2 ? 1.15 : 0.95, stone = lerpColor(hc, b.wall, 0.12);
  mrShell(K, b.wall, "brick");
  if (M(6) < 0.6) for (const k of K.fr) { const G = sbFace(b, s, K.R, k); mrSplit(K, G, SB_G, y[0] + 0.3, (a, e, u, v) => sbQ(G, a, e, 0.012, u, v, stone)); }
  if (roof === 4) K.clear = top - 0.04; mrGroundWins(K, 0.75, ww, 1.75, q);
  const leaf = shade(b.accent, 0.8);
  for (let i = 1; i < b.floors; i++) for (let j = 0; j < n; j++) {
    const t = 0.25 + ((w - 0.5) * (j + 0.5)) / n, h = i === 1 ? 1.75 : 1.5; mrWin(K, F, t, y[i] + 0.7, ww, h, q);
    if (shut) for (const d of [-1, 1]) sbQ(F, t + d * (ww / 2 + 0.24) - 0.15, t + d * (ww / 2 + 0.24) + 0.15, 0.03, y[i] + 0.66, y[i] + 0.74 + h, leaf);
  }
  mrSides(K, 0.95, 1.5, q); mrDoor(K, ([1, 1, 2, 0] as const)[Mi(7, 4)], stone, M(8) < 0.5); mrArea(K, stone);
  if (roof < 2) {
    const at = roof === 0 ? [w * 0.29, w * 0.71] : [w * 0.5]; mrPitched(K, top, 2.3 + M(9) * 0.7, at, roof ? (M(10) < 0.5 ? 2.3 : 1.2) : 1.1, roof && M(10) < 0.5 ? 2 : Mi(11, 2));
    sbBar(F, 0, w, top - 0.3, top - 0.08, 0.12, b.trim, 0, "fu"); mrChimney(K, M(64) < 0.5, b.d * 0.42, top + 1.2, top + 4.1);
  } else if (roof === 2) {   // a studio's sloping glass behind a low parapet
    mrPitched(K, top, 2.6, [], 1, 0); sbSlope(F, [w * 0.18, -1.1, top + 0.5], [w * 0.82, -1.1, top + 0.5], [w * 0.82, -1.9, top + 2.5], [w * 0.18, -1.9, top + 2.5], [0, 1, 0.5], 0x51687c);
    for (const t of [0.18, 0.34, 0.5, 0.66, 0.82]) sbSlope(F, [w * t - 0.05, -1.08, top + 0.5], [w * t + 0.05, -1.08, top + 0.5], [w * t + 0.05, -1.88, top + 2.5], [w * t - 0.05, -1.88, top + 2.5], [0, 1, 0.5], b.trim);
    for (const [t, d] of [[w * 0.18, -1], [w * 0.82, 1]]) sbTri(F, [t, -1.1, top + 0.4], [t, -1.9, top + 2.5], [t, -4, top + 1.6], [d, 0, 0], shade(b.roof, 0.8)), sbTri(F, [t, -1.9, top + 2.5], [t, -b.d * 0.5, top + 2.62], [t, -4, top + 1.6], [d, 0, 0], shade(b.roof, 0.8));
    sbSlope(F, [w * 0.18, -1.9, top + 2.5], [w * 0.82, -1.9, top + 2.5], [w * 0.82, -b.d * 0.5, top + 2.62], [w * 0.18, -b.d * 0.5, top + 2.62], [0, 0, 1], shade(b.roof, 0.9)); mrChimney(K, M(64) < 0.5, b.d * 0.42, top + 1.2, top + 4.1);
  } else if (roof === 3) {   // the attic: a low storey, its windows under the cornice
    const ya = top + 2.05, A = { ...K, top: ya }; sbBody(b, s, K.R, top, ya, b.wall, K.fr, 0.06, FACADE.BRICK, 1);
    for (const k of K.fr) { const G = sbFace(b, s, K.R, k), m = k ? sbRound(G.L / 3.7, 2) : n; sbSkin(G, top, ya, b.wall, "brick"); sbBar(G, 0, G.L, top - 0.05, top + 0.1, 0.08, hc, 0, "ftu"); mrRow(K, G, 0.25, G.L - 0.25, m, top + 0.55, ww, 0.8, {}); mrCornice(K, G, mrFlat(G), ya + 0.35, M(12) < 0.6 ? 0 : 2, b.trim, 0.85); }
    mrTop(A, 0.3);
  } else { for (const k of K.fr) { const G = sbFace(b, s, K.R, k); mrCornice(K, G, mrFlat(G), top + 0.5, 3, hc); } mrTop(K, 0.5); }
};

// A row house of brownstone or brick, its parlour floor up a stoop. By model it is Italianate under a bracketed cornice,
// neo-Grec with flat piers, Romanesque with round arches and a gable, or fronted by an oriel or a bay from the ground up.
const mrBrownstone: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [3.5, 3.4, 3.1, 2.95, 2.7]), { M, Mi, F, w, y, top, R } = K, n = b.floors, plain = b.done.includes("reface"), room = mrRooms(K, 0.12, 1.9)[0];
  let form = (["italian", "grec", "roman", "oriel", "bay", "roman", "italian", "oriel"] as const)[Mi(1, 8)]; if (form === "bay" && (!room || b.n0 < 0.85)) form = "oriel";
  if (plain) form = "italian";
  const hc = plain ? b.wall : mrInk(b, [2, 1, 0, 3, 1][Mi(2, 5)]), stone = b.mat === "stone" ? b.wall : lerpColor(b.wall, mrInk(b, 1 + Mi(3, 3)), 0.7), roman = form === "roman";
  const low = roman ? shade(stone, 0.82) : b.mat === "brick" && M(4) < 0.6 ? stone : b.wall, bays = w > 6.1 && M(5) < 0.7 ? 3 : 2, ww = bays === 3 ? 1 : 1.25, cor = shade(form === "grec" ? hc : [b.trim, shade(b.wall, 0.6), b.accent][Mi(6, 3)], 0.95);
  const head = plain ? 0 : form === "italian" ? [2, 4, 3][Mi(7, 3)] : form === "grec" ? 1 : roman ? 1 : [1, 3, 2][Mi(7, 3)], q: MrWin = { head, hc, sill: true };
  if (!roman && !plain) K.clear = top + 0.45 - (form === "grec" || M(14) < 0.6 ? 1 : 0.75) * (form === "italian" ? 1.15 : 1);
  mrShell(K, b.wall, b.mat, low, low === b.wall ? b.mat : "stone"); mrCellar(K);
  if (roman) for (const k of K.fr) mrCourses(K, sbFace(b, s, R, k), SB_G, y[1] - 0.1, shade(low, 0.72));
  let path = mrFlat(F), bay: MrPath | null = null, skipG: [number, number] | null = null;
  const right = K.keep[0] < w - K.keep[1], lv = (i: number, j: number) => y.slice(i, j).map((v, k) => [v + 0.72, Math.min(2, y[i + k + 1] - v - 1.2)] as const);
  if (form === "bay" && room) {   // from the ground to the roof
    const t0 = room[0] < K.keep[0] ? room[0] : Math.max(room[0], room[1] - 3.4), t1 = room[0] < K.keep[0] ? Math.min(room[1], room[0] + 3.4) : room[1]; skipG = room;
    bay = mrBay(K, F, t0, t1, SB_G, top, Math.min(0.95, b.n0 - 0.12), M(8) < 0.6 ? "cant" : "bow", lv(0, n), b.wall, b.mat, { head: 1, hc, sill: true }, b.roof); path = mrPlan(F, bay);
  } else if (form === "oriel") {   // two storeys over the ground floor
    const ow = Math.min(3.3, w * 0.55), at = M(9) < 0.35 ? 0.5 : right ? 0.67 : 0.33, t0 = Math.max(0.3, Math.min(w - ow - 0.3, w * at - ow / 2)), j = Math.min(n, n > 3 && M(10) < 0.5 ? 4 : 3), y1 = j === n ? top : y[j] - 0.12;
    const oc = M(11) < 0.45 ? cor : b.wall; bay = mrBay(K, F, t0, t0 + ow, y[1] + 0.12, y1, 0.8, M(12) < 0.65 ? "cant" : "square", lv(1, j), oc, oc === b.wall ? b.mat : "wood", { head: 0, frame: K.frame }, b.roof);
    if (j < n) mrCrown(F, bay, y1 - 0.2, y1 + 0.1, 0.12, cor); else path = mrPlan(F, bay);
  }
  mrGroundWins(K, 0.72, form === "grec" ? 1.05 : 1.15, roman ? 1.65 : 2.05, { ...q, round: roman, hc: roman ? shade(low, 1.2) : hc, crops: M(13) < 0.5 ? MR_FRENCH : MR_SASH }, skipG);
  const topH = (i: number) => Math.min(i === 1 ? 2.05 : 1.75, y[i + 1] - y[i] - 1.2);
  for (let i = 1; i < n; i++) {
    const free: [number, number][] = bay && y[i] < (form === "oriel" && path.length === 2 ? y[Math.min(n, n > 3 && M(10) < 0.5 ? 4 : 3)] - 0.2 : 999) ? ([[0.2, bay[0][0] - 0.05], [bay[bay.length - 1][0] + 0.05, w - 0.2]] as [number, number][]) : [[0.25, w - 0.25]];
    for (const [a, e] of free) if (e - a > 1.15) mrRow(K, F, a, e, bay && e - a < w - 1 ? Math.max(1, Math.floor((e - a) / 1.7)) : bays, y[i] + 0.72, ww, roman && i === n - 1 ? topH(i) - 0.35 : topH(i), roman && i === n - 1 ? { ...q, round: true } : q);
  }
  mrSides(K, 1, 1.75, { hc, head: plain ? 0 : 1 });
  for (const k of K.fr) {
    const G = sbFace(b, s, R, k), P = k ? mrFlat(G) : path;
    if (!plain && !(form === "bay")) mrBand(G, 0, G.L, y[1] - 0.14, y[1] + 0.06, 0.09, hc, 0, "ftu");
    if (form === "grec") { const m = bays; for (let i = 0; i <= (k ? 2 : m); i++) { const t = Math.max(0.02, Math.min(G.L - 0.4, (G.L * i) / (k ? 2 : m) - 0.19)); mrBand(G, t, t + 0.38, y[1] + 0.06, top - 0.4, 0.09, shade(b.wall, 1.08), 0, "fe"); } }
    if (roman) { const m = s.mark(); for (let i = 2; i < n; i++) sbQ(G, 0.012, G.L - 0.012, 0.016, y[i] + 0.45, y[i] + 0.63, hc); s.fineFrom(m); }
    if (roman && k === 0) continue;
    if (plain) mrCrown(G, P, top + 0.3, top + 0.48, 0.08, shade(b.wall, 0.8)); else mrCornice(K, G, P, top + 0.45, form === "grec" ? 1 : M(14) < 0.6 ? 0 : 2, cor, form === "italian" ? 1.15 : 1);
    if (bay && !k && path.length > 2) mrLid(F, bay, top + 0.44, b.roof);
  }
  mrDoor(K, plain ? 0 : roman ? 2 : form === "grec" ? 1 : ([1, 2, 1] as const)[Mi(15, 3)], roman ? shade(low, 1.15) : low, M(16) < 0.5); mrArea(K, shade(stone, 0.85));
  if (roman) {   // a gable over the front with a window in it, before a steep roof
    const shape = (["gable", "step", "curve"] as const)[Mi(17, 3)], h = 2.5 + M(18) * 0.8, half = w > 6.6 && M(19) < 0.5, g0 = half ? (right ? w * 0.42 : 0.03) : 0.03, g1 = half ? (right ? w - 0.03 : w * 0.58) : w - 0.03;
    mrCrown(F, mrFlat(F), top - 0.18, top + 0.06, 0.14, hc); mrCrest(F, mrShape(shape, g0, g1, top, h), top, mrTone(b.wall), hc); mrWin(K, mrSeg(F, 0, 0.014, w, 0.014), (g0 + g1) / 2, top + 0.6, Math.min(1.1, (g1 - g0) * 0.22), h * 0.32, { round: true, hc });
    if (half) mrPitched(K, top, 1.9, [], 1, 0); else mrTop(K);
  } else mrTop(K);
};

// A town house of the 1890s to the 1910s. In stone it has a bowed front, or a flat one with tall windows and a balcony under
// a mansard; in brick it is Georgian, over a limestone ground floor.
const mrLimestone: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [3.7, 3.9, 3.3, 3, 2.8]), { M, Mi, F, w, y, R } = K, n = b.floors, brick = b.mat === "brick";
  const form = brick ? "georgian" : (["bow", "beaux", "studio", "bow", "beaux"] as const)[Mi(1, 5)], stone = brick ? lerpColor(b.trim, 0xd2c8b4, 0.75) : b.wall, hc = brick ? stone : shade(b.wall, 1.12), roof = form === "beaux" || M(2) < 0.35 ? "mansard" : "flat";
  const mans = roof === "mansard", last = mans ? n - 1 : n, yt = y[last], S: MrKit = { ...K, b: { ...b, floors: last }, top: yt }, bays = w > 6.5 ? 3 : M(3) < 0.5 ? 3 : 2, ww = bays === 3 ? 1.1 : 1.35;
  K.clear = S.clear = yt - 0.53; K.frame = S.frame = brick ? 0xe9e4d6 : [0x2b2f2d, 0xe9e4d6, 0x3d4a42][Mi(4, 3)];
  mrShell(S, b.wall, b.mat, stone, "stone"); for (const k of K.fr) mrCourses(K, sbFace(b, s, R, k), SB_G + 0.3, y[1] - 0.2, shade(stone, 0.8), 0.6); mrCellar(K);
  mrGroundWins(K, 0.7, 1.15, 2.1, { round: M(5) < 0.45, head: 5, hc: shade(stone, 1.08), crops: MR_FRENCH });
  const h = (i: number) => Math.min(i === 1 ? 2.55 : 1.85, y[i + 1] - y[i] - 1), sill = (i: number) => (i === 1 ? 0.35 : 0.75);
  let P = mrFlat(F);
  if (form === "bow") {   // the swell, a storey or more short of the roof, with a balustrade over it
    const j = last - (last > 3 && M(6) < 0.7 ? 1 : 0), t0 = M(7) < 0.6 ? 0.25 : w * 0.3, t1 = w - (M(7) < 0.6 ? 0.25 : 0.2), y1 = j === last ? yt : y[j];
    const B = mrBay(K, F, t0, t1, y[1] + 0.05, y1, Math.min(0.85, F.high), "bow", y.slice(1, j).map((v, i) => [v + sill(i + 1), h(i + 1)] as const), b.wall, "stone", { head: 1, hc, crops: MR_FRENCH }, shade(stone, 0.9));
    if (j < last) { mrCrown(F, B, y1 - 0.25, y1 + 0.05, 0.14, hc); mrCrown(F, B.map(([t, o]) => [t, Math.max(0, o - 0.1)] as const), y1 + 0.05, y1 + 0.8, 0.02, shade(hc, 0.95)); mrRow(K, F, 0.3, w - 0.3, bays, y[j] + 0.95, ww, 1.55, { head: 1, hc }); } else P = mrPlan(F, B);
    if (t0 > 1.3) for (let i = 1; i < j; i++) mrWin(K, F, t0 / 2 + 0.05, y[i] + sill(i), Math.min(1, t0 - 0.6), h(i), { head: 1, hc });
  } else if (form === "studio") {   // a wide window of metal and glass up two storeys, in a stone frame
    const g0 = w * 0.16, g1 = w * 0.84, y0 = y[1] + 0.3, y1 = y[3] - 0.45, m = Math.max(3, Math.round((g1 - g0) / 1.05)), dark = [shade(b.accent, 0.62), lerpColor(b.accent, 0x5d6f68, 0.6), 0x3a3d3c][Mi(16, 3)];
    sbQ(F, g0 - 0.3, g1 + 0.3, 0.016, y0 - 0.1, y1 + 0.3, hc); sbPic(F, g0, g1, 0.03, y0, y1, SB_GLASS, 0xffffff, K.cell++);
    for (let i = 0; i <= m; i++) { const t = g0 + ((g1 - g0) * i) / m; sbQ(F, t - 0.05, t + 0.05, 0.045, y0, y1, dark); } for (const v of [y[2] - 1.15, y1 - 0.75]) sbQ(F, g0, g1, 0.045, v, v + 0.1, dark); sbBar(F, g0, g1, y[2] - 0.35, y[2] + 0.4, 0.09, dark, 0.03); mrBand(F, g0 - 0.35, g1 + 0.35, y1 + 0.2, y1 + 0.45, 0.24, hc);
    for (let i = 3; i < last; i++) mrRow(K, F, 0.3, w - 0.3, bays + 1, y[i] + 0.75, 0.95, h(i), { head: i === 3 ? 0 : 5, hc });
  } else for (let i = 1; i < last; i++) {
    const tall = i === 1; mrRow(K, F, 0.3, w - 0.3, bays, y[i] + sill(i), ww, h(i), { head: brick ? 5 : tall ? 4 : i === 2 ? 2 : 1, hc, sill: !tall, crops: tall ? MR_FRENCH : MR_SASH, round: tall && brick && M(8) < 0.45 });
  }
  if (form === "beaux" || form === "georgian") {   // the balcony before the tall windows
    const all = M(9) < 0.6, c0 = all ? 0.3 : w * 0.5 - 1.1, c1 = all ? w - 0.3 : w * 0.5 + 1.1; mrBand(F, c0, c1, y[1] - 0.05, y[1] + 0.18, 0.62, stone);
    if (M(10) < 0.5) sbBar(F, c0 + 0.06, c1 - 0.06, y[1] + 0.18, y[1] + 0.95, 0.56, shade(stone, 0.96), 0.44, "fet"); else { const m = s.mark(), k = Math.round((c1 - c0) / 0.28); sbQ(F, c0, c1, 0.56, y[1] + 0.98, y[1] + 1.05, SB_IRON); for (let i = 0; i <= k; i++) { const t = c0 + ((c1 - c0 - 0.05) * i) / k; sbQ(F, t, t + 0.05, 0.56, y[1] + 0.18, y[1] + 1, SB_IRON); } s.fineFrom(m); }
  }
  if (brick && M(11) < 0.6) { const m = s.mark(); for (const k of K.fr) { const G = sbFace(b, s, R, k); for (let i = 0, v = y[1] + 0.2; v < yt - 0.5; v += 0.62, i++) for (const e of [0, 1]) { const l = i % 2 ? 0.42 : 0.62; sbQ(G, e ? G.L - l : 0.015, e ? G.L - 0.015 : l, 0.016, v, v + 0.5, hc); } } s.fineFrom(m); }
  mrSides(S, 1.05, 1.8, { head: brick ? 5 : 1, hc });
  for (const k of K.fr) { const G = sbFace(b, s, R, k); if (form !== "bow" || k) mrBand(G, 0, G.L, y[1] - 0.2, y[1] - 0.05, 0.12, hc, 0, "ftu"); mrCornice(K, G, k ? mrFlat(G) : P, yt + 0.3, 2, brick ? hc : shade(b.wall, 1.05), 1.1); }
  mrDoor(K, M(12) < 0.5 ? 2 : 1, stone, M(13) < 0.4); mrArea(K, stone);
  if (mans) { const k = M(14) < 0.5 ? 1 : w > 7 ? 3 : 2; mrMansard(S, yt + 0.31, n - last > 0 ? 2.75 : 2.6, 0.95, Array.from({ length: k }, (_, i) => (w * (i + 0.5)) / k), Mi(15, 2)); sbRoof(b, s, R, yt, 0, b.wall); mrChimney(K, M(64) < 0.5, 2.2, yt + 2, yt + 4.3, 0.9); }
  else {   // a balustrade: a rail over panels between posts
    mrTop(S, 0.3); for (const k of K.fr) { const G = sbFace(b, s, R, k), m = k ? 4 : 3; sbBar(G, 0, G.L, yt + 1, yt + 1.16, -0.1, hc, -0.4, "ftu"); sbQ(G, 0.1, G.L - 0.1, -0.16, yt + 0.3, yt + 1, shade(hc, 0.82)); for (let i = 0; i <= m; i++) { const t = Math.min(G.L - 0.5, Math.max(0.02, (G.L * i) / m - 0.24)); mrBand(G, t, t + 0.48, yt + 0.3, yt + 1.22, -0.06, hc, -0.42, "fet"); } sbWall(G, G.c0 ? 0.43 : 0.02, -0.43, G.L - (G.c1 ? 0.43 : 0.02), -0.43, 0, -1, yt, yt + 1.16, shade(hc, 0.8)); }
  }
};

// A stable for a big house's carriages, now a studio or a garage: one wide arch, a hayloft's door under a hoist, and a
// parapet with a shape to it.
const mrCarriage: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [3.9, 3.5, 3]), { M, Mi, F, w, y, top, R, E } = K, n = b.floors, hc = mrInk(b, [0, 3, 2, 1][Mi(1, 4)]), q: MrWin = { head: 0, hc, sill: true };
  mrShell(K, b.wall, "brick"); const door = b.door - F.a, wide = E ? E.half > 0.75 : false, lc = [shade(b.accent, 0.85), 0x3b4a3f, 0x6a4a33][Mi(2, 3)];
  // The carriages' way in: a second one beside a narrow door, or an arch over the door itself where it is wide.
  const room = mrRooms(K, 0.3, 1.2)[0], arch = M(3) < 0.65;
  if (!wide && room && room[1] - room[0] > 2.1) {
    const cw = Math.min(3, room[1] - room[0] - 0.3), t = (room[0] + room[1]) / 2, a = t - cw / 2, e = t + cw / 2, yh = SB_G + (arch ? 2.35 : 2.75);
    sbQ(F, a - 0.28, e + 0.28, 0.014, SB_G, yh + (arch ? 0 : 0.34), hc); if (arch) { mrFan(F, t, yh, cw / 2 + 0.28, 0.98, 0.014, hc); mrFan(F, t, yh - 0.01, cw / 2, 0.7, 0.022, 0x2f3d4c); }
    sbQ(F, a, e, 0.026, SB_G, yh, lc); const m = s.mark(); if (M(4) < 0.4) for (let v = 0.35; v < yh - SB_G - 0.1; v += 0.42) sbQ(F, a, e, 0.036, SB_G + v, SB_G + v + 0.05, shade(lc, 0.7)); else { sbQ(F, t - 0.03, t + 0.03, 0.036, SB_G, yh, shade(lc, 0.55)); for (const k of [-1, 1]) { sbPic(F, t + k * cw * 0.25 - cw * 0.17, t + k * cw * 0.25 + cw * 0.17, 0.036, SB_G + 1.35, yh - 0.2, MR_PANES, 0xffffff, K.cell++); sbQ(F, t + k * cw * 0.25 - cw * 0.17, t + k * cw * 0.25 + cw * 0.17, 0.036, SB_G + 0.25, SB_G + 1.1, shade(lc, 0.8)); } } s.fineFrom(m);
  } else {
    if (E && E.kind !== ENTRY.recess) { const r = Math.min(E.half + 0.35, door - 0.5, w - door - 0.5); if (arch && y[1] > E.top + 1.4) { mrFan(F, door, E.top + 0.57, r + 0.45, 0.75, 0.014, hc); mrFan(F, door, E.top + 0.58, r + 0.12, 0.5, 0.022, 0x2f3d4c); } else sbQ(F, door - r - 0.3, door + r + 0.3, 0.02, E.top + 0.57, E.top + 0.9, hc); }
    for (const [a, e] of mrRooms(K, 0.25)) mrWin(K, F, (a + e) / 2, y[0] + 1.05, Math.min(1.1, e - a - 0.3), 1.6, { ...q, round: arch });
  }
  // Over it: the hayloft's door between windows, a row of round arches, or a wide studio window.
  const up = (["loft", "arches", "studio"] as const)[Mi(5, 3)], mid = w / 2;
  for (let i = 1; i < n; i++) {
    const v = y[i] + 0.75, hh = i === n - 1 && n > 2 ? 1.45 : 1.75;
    if (up === "loft") { sbQ(F, mid - 0.78, mid + 0.78, 0.018, y[i] + 0.1, y[i] + 2.6, hc); sbQ(F, mid - 0.62, mid + 0.62, 0.028, y[i] + 0.12, y[i] + 2.45, lc); sbPic(F, mid - 0.45, mid + 0.45, 0.036, y[i] + 1.15, y[i] + 2.25, MR_PANES, 0xffffff, K.cell++); for (const [a, e] of [[0.25, mid - 0.85], [mid + 0.85, w - 0.25]]) mrRow(K, F, a, e, 1, v, 1.05, hh, { ...q, head: M(6) < 0.5 ? 3 : 1 }); }
    else if (up === "arches") mrRow(K, F, 0.35, w - 0.35, w > 7 ? 4 : 3, v, 0.95, hh - 0.4, { ...q, round: true, sill: false });
    else { sbQ(F, w * 0.14, w * 0.86, 0.018, v - 0.2, v + 2.05, hc); sbPic(F, w * 0.17, w * 0.83, 0.03, v - 0.05, v + 1.75, MR_PANES, 0xffffff, K.cell++); sbPic(F, w * 0.39, w * 0.61, 0.034, v - 0.05, v + 1.75, SB_TWO, 0xffffff, K.cell); for (const t of [0.39, 0.61]) sbQ(F, w * t - 0.07, w * t + 0.07, 0.044, v - 0.05, v + 1.75, hc); }
  }
  const shape = (["step", "curve", "gable", "raised", "arch"] as const)[Mi(7, 5)], h = 1.9 + M(8) * 0.7;
  for (const k of K.fr) { const G = sbFace(b, s, R, k); sbBar(G, 0, G.L, y[1] - 0.12, y[1] + 0.08, 0.08, hc, 0, "ftu"); mrCrown(G, mrFlat(G), top - 0.2, top + 0.02, 0.14, hc); if (k) mrCrown(G, mrFlat(G), top + 0.4, top + 0.55, 0.06, hc); }
  mrCrest(F, mrShape(shape, 0.03, w - 0.03, top + 0.02, h), top + 0.02, mrTone(b.wall), hc);
  if (shape !== "raised" || h > 2.2) { mrFan(F, mid, top + h * 0.42, 0.36, 0.36, 0.03, hc); sbTri(F, [mid - 0.36, 0.03, top + h * 0.42], [mid + 0.36, 0.03, top + h * 0.42], [mid, 0.03, top + h * 0.42 - 0.36], [0, 1, 0], hc); }
  if (M(9) < 0.6 || up === "loft") { sbBar(F, mid - 0.1, mid + 0.1, top + 0.08, top + 0.32, 1.05, SB_IRON); const m = s.mark(); sbQ(F, mid - 0.03, mid + 0.03, 0.95, top - 0.6, top + 0.08, SB_IRON); s.fineFrom(m); }
  mrSides(K, 1, 1.6, { head: 3, hc }); mrDoor(K, wide ? 0 : ([1, 2, 0] as const)[Mi(10, 3)], hc); mrTop(K, 0.4);
};

// ---- tenements and flats -------------------------------------------------------------------------------
// A ground floor (sbBase) with whole piers at the ends of the front, where sbBase's own leave half a pier's width open.
// Beside the door's bay all of it is fine. From afar two plain sheets stand in for it, each just behind what hides it: the wall
// over the openings, and a tile of windows, shops or glass as wide as the openings with one of its bays to each.
function mrBase(b: Building, F: SbFace, Q: SbBase) {
  const { s } = F, E = entryOf(b), d = b.door - F.a, y = SB_G + Q.head, ends = F.which ? [99, 99] : E ? [E.keep[0] - F.a - 0.1, F.L - E.keep[1] + F.a - 0.1] : [d - 1.25, F.L - d - 1.25];
  const beside = ends.map((v) => v >= 1.5), segs = F.which ? [[0, F.L]] : [[0, ends[0]], [F.L - ends[1], F.L]].filter((_, i) => beside[i]), seen: [number, SbFill][] = []; let m = -1;
  sbBase({ ...b, done: b.done.filter((v) => v !== "awning") }, F, { ...Q, fill: (i, n, k) => {
    const fill = Q.fill(i, n, k); if (m < 0) m = s.mark() - 18 * (F.which ? n + 1 : n) - (Q.arch ? 6 : 12) - ((F.which || beside[0] ? F.c0 : F.c1) ? 6 : 0);   // (back over the first stretch's piers, soffit and wall)
    if (!seen[k] || seen[k][1] === "window") seen[k] = [n, fill]; return fill;
  } });
  if (m < 0) return;
  for (const i of [0, 1]) if (beside[i]) { const x = i ? F.L - Q.pier : Q.pier; sbQ(F, i ? x : 0.012, i ? F.L - 0.012 : x, 0.012, SB_G, y, Q.c); sbWall(F, x, -Q.rec, x, 0.012, i ? -1 : 1, 0, SB_G, y, Q.c); }
  mrEnds(b, F, SB_G, Q.y1, -Q.rec - 0.07, -Q.rec, Q.c); const awn = b.done.includes("awning") && Q.head >= 3 && !Q.arch;
  if (awn) segs.forEach(([t0, t1], k) => mrAwnings(b, F, t0, t1, seen[k][0], y, Q.y1, k, -1)); s.fineFrom(m);
  segs.forEach(([t0, t1], k) => {
    const [n, fill] = seen[k], shop = fill === "shop" || fill === "oldshop", v = b.shop + k, a = t0 + 0.02, e = t1 - 0.02;
    const [tile, , y0, , y1]: SbCrop = fill === "shop" ? [sbVar(FACADE.STOREFRONT, v % 4), 0, 34, 0, 118] : shop ? [sbVar(FACADE.VICT_SHOPWIN, v % 4), 0, 26, 0, 128] : fill === "lobby" ? SB_GLASS : [b.year < 1946 ? FACADE.VICT_SASH : FACADE.OFFICE, 0, 0, 0, 128];
    sbQ(F, a, e, -Q.rec - 0.02, SB_G, y, fill === "window" || fill === "oldshop" ? Q.c : 0xffffff, tile, k * 7, n, 1 - y1 / 128, (y1 - y0) / 128); sbQ(F, a, e, -0.014, y + 0.02, Q.y1 - 0.02, Q.c);
    if (awn) mrAwnings(b, F, t0, t1, n, y, Q.y1, k, 1);
  });
}
// sbBase's canvas over each window of a stretch of ground floor: its upper side, or (`up` -1) its underside.
function mrAwnings(b: Building, F: SbFace, s0: number, s1: number, n: number, yh: number, y1: number, k: number, up: 1 | -1) {
  const p = (s1 - s0) / n, y = Math.max(SB_LOW, yh), out = Math.min(1.1, F.high), h = Math.min(0.75, y1 - 0.17 - y), z = y + (up > 0 ? h : h - 0.03); if (s1 - s0 <= 3 || h < 0.3) return;
  for (let i = 0; i < n; i++) { const t0 = s0 + p * i + 0.3, t1 = s0 + p * (i + 1) - 0.3; sbSlope(F, [t0, out, y], [t1, out, y], [t1, 0.03, z], [t0, 0.03, z], [0, up, up], up < 0 ? shade(b.accent, 0.55) : k ? shade(b.accent, 1.25) : b.accent); }
}
// The pressed-metal cornice of a tenement: a deep one on brackets, with a pediment, an arch or a panel over its middle.
function mrTinCrown(K: MrKit, F: SbFace, y: number, c: number, kind: number, span: number) {
  mrCornice(K, F, mrFlat(F), y, kind === 3 ? 1 : 0, c, 1.25); sbWall(F, 0.015, -0.01, F.L - 0.015, -0.01, 0, -1, y - 0.55, y, shade(c, 0.8)); if (F.which || kind === 3) return;
  const m = F.L / 2, r = Math.max(1, F.L * span), o = 0.34;
  if (kind === 0) mrCrest(F, [[m - r, y], [m, y + r * 0.62], [m + r, y]], y - 0.02, shade(c, 0.93), c, o, 0.2);
  else if (kind === 1) mrCrest(F, [[m - r, y], [m - r * 0.72, y + r * 0.42], [m, y + r * 0.62], [m + r * 0.72, y + r * 0.42], [m + r, y]], y - 0.02, shade(c, 0.93), c, o, 0.2);
  else { mrCrest(F, mrShape("raised", m - r, m + r, y - 0.35, 1.5), y - 0.02, shade(c, 0.93), c, o, 0.2); }
  const f = K.s.mark(); for (const t of [0.12, F.L - 0.42]) sbBar(F, t, t + 0.3, y, y + 0.65, 0.42, c, 0.1, "fet"), sbWall(F, t, 0.1, t + 0.3, 0.1, 0, -1, y, y + 0.65, shade(c, 0.8)); K.s.fineFrom(f);
}
// Its ground floor where there is no shop: small sashes in a flat wall either side of the door's bay, which has a stone case.
function mrTenementFoot(K: MrKit, F: SbFace, y1: number, c: number) {
  const { b, s, E } = K, L = F.L, door = b.door - F.a, trim = shade(b.trim, 0.86); let d0 = F.which ? 0 : E ? E.keep[0] - F.a - 0.1 : door - 1.25, d1 = F.which ? 0 : E ? E.keep[1] - F.a + 0.1 : door + 1.25, cell = 0;
  if (d0 < 1.5) d0 = 0; if (L - d1 < 1.5) d1 = L;
  if (F.which || !E) sbSkin(F, SB_G, y1, c, b.mat);
  else { const yk = Math.min(E.top + 0.5, y1), k0 = Math.max(0, E.keep[0] - F.a - 0.1), k1 = Math.min(L, E.keep[1] - F.a + 0.1), cased = E.kind !== ENTRY.side; for (const [a, e] of [[0, k0], [k1, L]]) if (e - a > 0.01) sbSkin(F, SB_G, yk, c, b.mat, 0, a, e); sbSkin(F, yk, y1, c, b.mat); sbCutWall(b, F, k0, k1, SB_G, yk, cased ? trim : c); mrEntry(s, b, { hood: true, wall: shade(c, 0.75), wood: b.trim }); }
  if (!F.which && !E) sbEntry(b, F, door, "stone", y1);
  for (const [a, e] of F.which ? [[0, L]] : [[0, d0], [d1, L]]) { const n = Math.round((e - a) / 2.3); if (e - a > 1.4) for (let i = 0; i < Math.max(1, n); i++) { const p = (e - a) / Math.max(1, n), t = a + p * (i + 0.5), w = Math.min(p - 0.6, 1.3); sbPic(F, t - w / 2, t + w / 2, 0.02, SB_G + 1, SB_G + 2.7, SB_SASH, c, cell++); } }
}
// A narrow brick tenement, or by model a pair of windows either side of the stairs. Its iron fire escape zigzags down
// the front, and its lintels, bands and tin cornice are its builder's.
const mrTenement: SbDraw = (b, _g, s, rnd) => {
  const shop = b.shop > 0, K = mrStart(b, s, rnd, [3.6, 3.05]), { M, Mi, R, fr, w } = K, gh = shop ? 4 : Math.max(3.75, (K.E?.top ?? 0) - SB_G + 0.8), fh = 3 + M(1) * 0.2, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, re = b.done.includes("reface"), rec = shop ? 0.28 : 0;
  const hc = mrInk(b, [0, 3, 2, 1][Mi(2, 4)]), low = M(3) < 0.4 ? lerpColor(b.wall, 0xbfae98, 0.6) : M(3) < 0.7 ? shade(b.wall, 0.75) : b.wall, cor = [shade(b.trim, 0.96), shade(b.accent, 0.85), shade(b.wall, 0.55), 0x4e5e52][Mi(4, 4)];
  const n = w < 7.3 ? (M(5) < 0.6 ? 3 : 4) : M(5) < 0.7 ? 4 : 3, form = Mi(6, 4), esc = !re && M(7) < 0.75, heads = [[2, 2], [4, 1], [3, 3], [1, 3], [2, 4]][Mi(8, 5)];
  K.clear = top - 0.5; sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.BRICK); sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.BRICK, up); mrRoof(b, s, R, top, re ? 0.45 : 0.65, b.wall);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L, m = q ? sbRound(L / 2.9, 3) : n, side = q > 0;
    if (!shop) mrTenementFoot(K, F, y1, low); else mrBase(b, F, { y1, head: 3.2, pitch: 3.2, pier: 0.34, rec, c: low, sign: true, mat: b.mat, entry: "plain", fill: () => (M(9) < 0.6 ? "oldshop" : "shop") });
    if (re) { sbReface(b, F, y1, fh, up, rnd); continue; }
    sbSkin(F, y1, top, b.wall, b.mat); mrEnds(b, F, y1, top, -0.07, 0, b.wall); mrBand(F, 0, L, y1 - 0.16, y1 + 0.08, 0.16, shop ? cor : hc, 0, "ftu");
    if (side) sbColumns(b, F, 0, L, m, 0.02, y1, fh, up, SB_BRICK_WIN[Mi(10, 2)], b.wall, rnd);
    else {
      const p = L / m, ww = Math.min(1.1, p - 0.62), at = Array.from({ length: m }, (_, i) => { const t = p * (i + 0.5); return form === 1 && m === 4 ? t + (i === 0 || i === 2 ? 1 : -1) * p * 0.12 : t; });
      for (let f = 0; f < up; f++) at.forEach((t) => mrWin(K, F, t, y1 + fh * f + 0.68, ww, 1.72, { head: f === up - 1 && M(11) < 0.4 ? 0 : heads[f % 2], round: f === up - 1 && M(11) < 0.4, hc, sill: M(12) < 0.6 }));
      if (form === 2) { const k0 = m === 4 ? 1 : 1, x = [p * k0, p * (m - k0)]; for (const t of [0.24, ...x, L - 0.24]) mrBand(F, t - 0.22, t + 0.22, y1 + 0.1, top - 0.7, 0.1, shade(b.wall, 0.9), 0, "fe"); }   // piers, up to the cornice's lowest band
      if (form === 3) mrQuoins(K, F, y1 + 0.2, top - 0.6, hc, 0.8, Math.min(0.8, p / 2 - ww / 2 - 0.26));
    }
    const m1 = s.mark(); if (form !== 2 || side) for (let f = form === 1 ? 0 : 1; f < up; f += form === 1 ? 1 : 2) sbQ(F, 0.015, L - 0.015, 0.014, y1 + fh * f + (form === 1 ? 0.38 : -0.1), y1 + fh * f + (form === 1 ? 0.56 : 0.12), hc);
    s.fineFrom(m1); mrTinCrown(K, F, top + 0.75, cor, Mi(13, 4), 0.17 + M(14) * 0.1);
    if (esc && !side) { const t = [0.5, 0.32, 0.68][Mi(15, 3)]; sbEscape(F, Math.max(1.55, Math.min(L - 1.55, L * t)), y1, fh, up); }
  }
  const T = b.done.includes("storey") ? sbAdded(b, s, R, top) : { R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey") && M(16) < 0.5, units: 1, tank: true });
};
// Blocks of stone up both ends of a front, long and short in turn.
function mrQuoins(K: MrKit, F: SbFace, y0: number, y1: number, c: number, step = 0.8, long = 0.8) {
  const m = K.s.mark(); for (let i = 0, y = y0; y + step * 0.8 < y1; y += step, i++) { const l = i % 2 ? long * 0.62 : long; sbQ(F, 0.015, l, 0.03, y, y + step * 0.8, c); sbQ(F, F.L - l, F.L - 0.015, 0.03, y, y + step * 0.8, c); } K.s.fineFrom(m);
}
// The upper storeys of a building whose front has a court of light cut into it over t0..t1, `deep` back: each box, and the
// face of it that is the front's. The court's own walls have plain windows.
function mrCourt(b: Building, s: Batch, R: SbRect, t0: number, t1: number, deep: number, y0: number, fh: number, up: number, c: number, win: SbWin, rnd: Rand, ph = 0.5): { R: SbRect; which: number }[] {
  const fr = sbFronts(b), y1 = y0 + fh * up, A: SbRect = { ...R, a1: R.a0 + t0, n1: R.n0 + deep }, B: SbRect = { ...R, a0: R.a0 + t1, n1: R.n0 + deep }, Z: SbRect = { ...R, n0: R.n0 + deep };
  sbBody(b, s, Z, y0, y1, c, fr, 0.06, FACADE.BRICK, up);
  for (const [P, i] of [[A, 1], [B, 2]] as const) {
    sbBody(b, s, { ...P, n1: P.n1 + 0.06 }, y0, y1, c, [0, ...(fr.includes(i) ? [i] : [])]); const W = { ...sbFace(b, s, P, 3 - i), which: 3 };
    sbColumns(b, W, 0, W.L, Math.max(1, Math.round(W.L / 3.4)), 0.02, y0, fh, up, win, c, rnd);
  }
  const W = { ...sbFace(b, s, Z, 0), which: 3 }; sbSkin(W, y0, y1, c, b.mat, 0, t0, t1); sbColumns(b, W, t0, t1, Math.max(1, Math.round((t1 - t0) / 3)), 0.02, y0, fh, up, win, c, rnd); sbFlat(sbFace(b, s, R, 0), t0, t1, -deep, 0, y0 - 0.004, b.roof);
  for (const P of [Z, A, B]) mrRoof(b, s, P, y1, ph, c);
  return [{ R: A, which: 0 }, { R: B, which: 0 }];
}
// The front's faces over a court: two wings, or the whole front, and a corner's side.
function mrFaces(b: Building, s: Batch, R: SbRect, wings: { R: SbRect }[] | null): SbFace[] {
  const side = sbFronts(b).slice(1).map((q) => sbFace(b, s, R, q)); if (!wings) return [sbFace(b, s, R, 0), ...side];
  return [...wings.map((W, i) => { const F = sbFace(b, s, W.R, 0); return { ...F, c0: i === 1 || F.c0, c1: i === 0 || F.c1 }; }), ...side];
}

// A walk-up of the years after 1901, wider than a tenement. By model a court of light parts its front into two wings, or its
// brick is striped, laid in panels or run up in piers to a shaped parapet.
const mrNewLaw: SbDraw = (b, _g, s, rnd) => {
  const shop = b.shop > 0, K = mrStart(b, s, rnd, [4]), { M, Mi, R, fr, w } = K, gh = shop ? 4.2 : 3.95, fh = 3.05 + M(1) * 0.15, up = b.floors - 1, y1 = SB_G + gh, top = y1 + up * fh, re = b.done.includes("reface"), rec = shop ? 0.3 : 0.1;
  const two = mrInk(b, [3, 0, 2, 3][Mi(2, 4)]), low = M(3) < 0.6 ? lerpColor(b.trim, 0xc9bda6, 0.7) : b.wall, form = (["stripe", "panel", "pier", "bays"] as const)[Mi(4, 4)], win = SB_BRICK_WIN[[0, 4, 3, 1][Mi(5, 4)]], court = w >= 13 && M(6) < 0.5;
  const cw = 2.8 + M(7) * 1.4, wings = court ? mrCourt(b, s, R, w / 2 - cw / 2, w / 2 + cw / 2, Math.min(b.d - 5, 4 + M(8) * 3), y1, fh, up, b.wall, win, rnd) : null, shape = (["raised", "curve", "step", "arch", "teeth", "gable"] as const)[Mi(9, 6)];
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.BRICK); if (!wings) { sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.BRICK, up); mrRoof(b, s, R, top, 0.5, b.wall); }
  for (const q of fr) {
    const F = sbFace(b, s, R, q);
    mrBase(b, F, { y1, head: shop ? 3.4 : 3.1, pitch: shop ? 3.7 : 2.9, pier: 0.4, rec, c: low, sign: shop, mat: low === b.wall ? b.mat : "stone", entry: shop ? "plain" : M(10) < 0.6 ? "stone" : "arch", fill: () => (shop ? (M(11) < 0.5 ? "oldshop" : "shop") : "window") });
    mrBand(F, 0, F.L, y1 - 0.18, y1 + 0.1, 0.16, two, 0, "ftu");
  }
  for (const F of mrFaces(b, s, R, wings)) {
    const L = F.L, side = F.which > 0, n = sbRound(L / (win[3] > 2.5 ? 3.7 : 2.6 + M(12) * 0.7), 2), p = L / n;
    if (re) { sbReface(b, F, y1 + 0.1, (top - y1 - 0.1) / up, up, rnd); continue; }
    if (form === "stripe") {   // (from afar, a sheet behind the wall in the wall's and the stripes' mean colour)
      const at = M(13) < 0.5 ? [0.3, 1.1, 1.9, 2.65] : [0.05, 2.6], m = s.mark(); sbSkin(F, y1, top, b.wall, b.mat);
      for (let f = 0; f < up; f++) for (const v of at) sbQ(F, 0.015, L - 0.015, 0.012, y1 + fh * f + v, y1 + fh * f + v + 0.24, two); s.fineFrom(m);
      sbSkin(F, y1 + 0.02, top - 0.02, lerpColor(b.wall, two, (at.length * 0.24) / fh), b.mat, -0.014, 0.02, L - 0.02);
    } else sbSkin(F, y1, top, b.wall, b.mat);
    if (form === "bays" && !side) { const m = L > 9 ? 2 : 1, bw = Math.min(3.1, L / m - 1.2); for (let i = 0; i < m; i++) sbBay(F, (L * (i + 0.5)) / m, bw, y1 + 0.14, fh, up, M(14) < 0.5 ? two : b.wall, two, SB_BRICK_WIN[0], i * 5); if (L / m - bw > 1.7) for (let i = 1; i < m; i++) sbColumns(b, F, (L * i) / m - 0.8, (L * i) / m + 0.8, 1, 0.02, y1, fh, up, SB_BRICK_WIN[0], b.wall, rnd); }
    else sbColumns(b, F, 0, L, n, 0.02, y1, fh, up, win, b.wall, rnd);
    const m1 = s.mark(); if (form === "panel") for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) sbQ(F, p * (i + 0.5) - 0.62, p * (i + 0.5) + 0.62, 0.03, y1 + fh * f + 0.1, y1 + fh * f + 0.5, f ? two : low);
    if (form === "pier") for (let i = 0; i <= n; i += side ? 1 : Math.max(1, Math.round(n / 3))) { const t = Math.min(L - 0.5, Math.max(0.015, p * i - 0.25)); sbBar(F, t, t + 0.485, y1 + 0.1, top + 0.2, 0.14, shade(b.wall, 0.88), 0, "fe"); }
    sbQ(F, 0.015, L - 0.015, 0.034, top - 0.42, top - 0.14, two); s.fineFrom(m1);
    if (M(15) < 0.35) mrCornice(K, F, mrFlat(F), top + 0.5, Mi(16, 3), two, 1.05); else if (side) mrBand(F, 0, L, top + 0.4, top + 0.62, 0.1, two, -0.2, "ftu"); else mrCrest(F, mrShape(shape, 0.03, L - 0.03, top, 1.35 + L * 0.03), top, mrTone(b.wall), two, 0.02);
    if (!side && form !== "bays" && M(17) < 0.65 && !court) for (const t of w > 13 ? [0.27, 0.73] : [0.5]) sbEscape(F, L * t, y1, fh, up); else if (!side && court && form !== "bays" && M(17) < 0.5) sbEscape(F, L / 2, y1, fh, up);
  }
  const T = b.done.includes("storey") && !court ? sbAdded(b, s, R, top) : { R: court ? { ...R, n0: R.n0 + 6 } : R, y: top }; sbRoofTop(b, s, T.R, T.y, rnd, { house: !b.done.includes("storey"), units: 1, tank: true });
};

// The rows of windows of a big apartment house: narrow and wide ones in an order that mirrors about the middle, `ends` in from both corners.
function mrRhythm(b: Building, F: SbFace, y0: number, fh: number, floors: number, order: readonly number[], c: number, rnd: Rand, wins: readonly SbWin[], ends = 0) {
  if (floors < 1) return; const L = F.L - 2 * ends, wide = order.map((k) => (k ? wins[1] : wins[0])), n = Math.max(2, Math.round(L / 3.1)), seq = Array.from({ length: n }, (_, i) => wide[Math.min(i, n - 1 - i) % wide.length]);
  const sum = seq.reduce((t, q) => t + q[3], 0), gap = (L - sum) / n; if (gap < 0.25) { sbColumns(b, F, ends, F.L - ends, Math.max(1, Math.floor(L / 2.5)), 0.02, y0, fh, floors, wins[0], c, rnd); return; }
  let t = ends + gap / 2; const cell = Math.floor(rnd() * 40); seq.forEach((q, i) => { sbStrip(F, t, t + q[3], 0.02, y0, fh, floors, q[0], q[1], q[2], c, cell + i); t += q[3] + gap; });
}
// A water tank's housing and the lift's, built as one brick tower on the roof.
function mrTankHouse(b: Building, s: Batch, R: SbRect, y: number, h: number, at: number, c: number, trim: number) {
  const w = Math.min(5.2, (R.a1 - R.a0) * 0.45), a = R.a0 + (R.a1 - R.a0 - w) * at, n = Math.min(R.n1 - 5, R.n0 + 2.5 + (R.n1 - R.n0) * 0.2), T: SbRect = { a0: a, a1: a + w, n0: n, n1: n + 4.4 };
  if (R.n1 - R.n0 < 8) return; sbBody({ ...b, flank: ["party", "party"] }, s, T, y, y + h, c, [0]); const F = { ...sbFace({ ...b, flank: ["party", "party"] }, s, T, 0), c0: true, c1: true };
  sbQ(F, 0, w, 0, y, y + h, c); for (const t of [0.27, 0.73]) sbPic(F, w * t - 0.55, w * t + 0.55, 0.02, y + h * 0.3, y + h * 0.82, SB_ARCHED, c); mrBand(F, 0, w, y + h - 0.12, y + h + 0.22, 0.14, trim, -0.3, "fetu"); sbFlat(F, 0, w, -4.4, 0, y + h - 0.004, b.roof);
}
// The faces of a storey standing back on a terrace, and how far each may carry a coping: none on a side that is still on the lot's line.
function mrTier(b: Building, s: Batch, T: SbRect): SbFace[] {
  const l = T.a0 - b.a0 > 0.3, r = b.a1 - T.a1 > 0.3; return [0, 1, 2].filter((q) => !q || (q === 1 ? l : r)).map((q) => ({ ...sbFace(b, s, T, q), c0: q ? true : l, c1: q ? false : r, high: 0.3 }));
}
// An apartment house of the 1910s to the 1930s: a limestone base, a brick shaft and a rich head. By model its head is storeys of terracotta
// under a cornice, or terraces stepping back to a tank house, and a court may part a wide front.
const mrPrewar: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [4.5]), { M, Mi, R, fr, w, F: F0, E } = K, gh = 4.7, fh = 3 + M(1) * 0.15, stone = lerpColor(b.trim, 0xcfc3ab, 0.72), y1 = SB_G + gh, all = b.floors - 1, late = b.year >= 1922;
  const set = late && b.floors >= 8 && M(2) < 0.7 ? Math.min(3, 1 + Mi(3, 3), b.floors - 6) : 0, up = all - set, top = y1 + up * fh, base = Math.min(up - 2, 1 + Mi(4, 3)) - 1, crown = !set && up >= 6 && M(5) < 0.75 ? 1 + Mi(6, 2) : 0, yb = y1 + base * fh, yc = top - crown * fh, plain = set > 0 || (!crown && late), kind = late ? 2 : Mi(17, 2) * 2, big = kind ? 1.5 : 1.3;   // (`plain`: a parapet and no cornice)
  const wins: SbWin[] = [SB_BRICK_WIN[[0, 4, 2][Mi(7, 3)]], SB_BRICK_WIN[3]], order = [[0], [1, 0], [1, 0, 0], [0, 1], [1]][Mi(8, 5)], court = w >= 21 && M(9) < 0.6 ? 4 + M(10) * 3 : 0;
  const wings = court ? mrCourt(b, s, R, w / 2 - court / 2, w / 2 + court / 2, Math.min(b.d * 0.45, 7), y1, fh, up, b.wall, wins[0], rnd, plain ? 0.5 : 0.8) : null, orn = Mi(11, 4), rec = 0.25;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06, FACADE.BRICK); if (!wings) { sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.BRICK, up); mrRoof(b, s, R, top, plain ? 0.7 : 0.85, b.wall); }
  for (const q of fr) {
    const F = sbFace(b, s, R, q); mrBase(b, F, { y1, head: 3.4, pitch: 3.1 + M(12), pier: 0.9, rec, c: stone, mat: "stone", entry: M(13) < 0.5 ? "arch" : "stone", arch: M(14) < 0.3, fill: () => "window" });
    mrCourses(K, F, SB_G + 0.1, SB_G + 3.4, shade(stone, 0.8), 0.7, 0.012 - rec); mrCourses(K, F, SB_G + 2.9, y1 - 0.3, shade(stone, 0.8), 0.7, 0.026); if (!court || q) mrBand(F, 0, F.L, yb - 0.15, yb + 0.15, 0.2, stone);
  }
  if (court) mrBand(F0, 0, w, y1 - 0.15, y1 + 0.12, 0.2, stone, 0, "ftu");
  for (const F of mrFaces(b, s, R, wings)) {
    const L = F.L, side = F.which > 0, ends = orn > 1 || (!orn && b.floors >= 13) ? 0 : 0.6;   // (what the corners' piers or blocks take)
    if (base) { sbSkin(F, y1, yb, stone, "stone"); mrRhythm(b, F, y1, fh, base, order, stone, rnd, SB_SMOOTH_WIN.slice(1), ends); if (court && !side) mrBand(F, 0, L, yb - 0.12, yb + 0.12, 0.16, stone, 0, "ftu"); }
    sbSkin(F, yb, yc, b.wall, b.mat); mrRhythm(b, F, yb, fh, up - base - crown, order, b.wall, rnd, wins, ends);
    if (orn === 0 && b.floors < 13) mrQuoins(K, F, yb + 0.3, yc - 0.3, stone, 1.05, 0.62);
    else if (orn === 1) for (const t of [0.015, L - 0.6]) mrBand(F, t, t + 0.585, yb + 0.15, Math.min(yc, plain ? 99 : top + 0.85 - big * (kind ? 0.75 : 1)), 0.1, shade(b.wall, 0.86), 0, "fe");
    else if (orn === 2) for (let f = 3; f < up - base - crown; f += 3) { const m = s.mark(); sbQ(F, 0.015, L - 0.015, 0.03, yb + fh * f - 0.13, yb + fh * f + 0.1, stone); s.fineFrom(m); }
    if (orn === 3 || M(15) < 0.4) { const m = side ? 0 : L > 16 ? 2 : 1; for (let i = 0; i < m; i++) for (const y of [yb + fh, yc - fh]) if (y > yb + 0.5) { const t = m === 1 ? L / 2 : L * (i ? 0.8 : 0.2); mrBand(F, t - 1.4, t + 1.4, y + 0.02, y + 0.22, 0.6, stone); mrFront(F, t - 1.35, t + 1.35, y + 0.22, y + 0.9, 0.56, shade(stone, 0.93), 0.46, "fe"); } }
    if (crown) {   // the terracotta storeys, their windows in round arches
      sbSkin(F, yc, top, stone, "stone"); const n = Math.max(2, Math.round(L / 2.7)); mrBand(F, 0, L, yc - 0.14, yc + 0.14, 0.18, stone, 0, "ftu");
      for (let i = 0; i < n; i++) { const t = (L * (i + 0.5)) / n; for (let f = 0; f < crown; f++) if (f === crown - 1) sbPic(F, t - 0.78, t + 0.78, 0.02, yc + fh * f + 0.3, yc + fh * f + 2.5, SB_ARCHED, stone, i, f); else sbStrip(F, t - 0.8, t + 0.8, 0.02, yc + fh * f, fh, 1, SB_SMOOTH_WIN[1][0], SB_SMOOTH_WIN[1][1], SB_SMOOTH_WIN[1][2], stone, i); }
    }
    if (plain) mrCrest(F, side ? [[0.03, top + 0.75], [L - 0.03, top + 0.75]] : mrShape((["raised", "teeth", "arch", "step"] as const)[Mi(16, 4)], 0.03, L - 0.03, top, 1.35), top, mrTone(b.wall), stone, 0.02);
    else mrCornice(K, F, mrFlat(F), top + 0.85, kind, crown ? stone : shade(stone, 0.92), big);
  }
  // The terraces: each storey stands further back than the last, on one side more than the other.
  let T: SbRect = court ? { ...R, n0: R.n0 + Math.min(b.d * 0.45, 7) } : R, y = top; const lean = M(18);
  for (let i = 0; i < set; i++) {
    const d = 1.7 + M(20 + i) * 1.1, T2: SbRect = { a0: T.a0 + d * (lean < 0.3 ? 0.4 : 1), a1: T.a1 - d * (lean > 0.7 ? 0.4 : 1), n0: T.n0 + d, n1: T.n1 - 0.6 }; if (T2.a1 - T2.a0 < 5.5 || T2.n1 - T2.n0 < 6) { y = Math.max(y, top); break; }
    T = T2; const tier = mrTier(b, s, T); sbBody(b, s, T, y, y + fh, b.wall, tier.map((F) => F.which), 0.06, FACADE.BRICK, 1);
    for (const F of tier) { sbSkin(F, y, y + fh, b.wall, b.mat); sbColumns(b, F, 0, F.L, Math.max(2, Math.round(F.L / 3.3)), 0.02, y, fh, 1, wins[M(19) < 0.5 ? 1 : 0], b.wall, rnd); mrBand(F, 0, F.L, y + fh + 0.2, y + fh + 0.47, 0.1, stone, -0.2, "fetu"); }
    y += fh; mrRoof(b, s, T, y, 0.45, b.wall);
  }
  if (set || M(23) < 0.35) mrTankHouse(b, s, T, y, 4 + M(24) * 2.5, [0.5, 0.2, 0.8][Mi(25, 3)], shade(b.wall, 0.94), stone); else sbRoofTop(b, s, T, y, rnd, { house: true, units: 1, tank: true });
  // The canopy over the door, to the kerb side of the pavement's back.
  const d = b.door - F0.a, cy = Math.max(SB_LOW + 0.04, (E?.top ?? 0) + 0.58); if (M(26) < 0.55 && cy < y1 - 0.4) { const x = (E?.half ?? 0.8) + 0.45; sbBar(F0, d - x, d + x, cy, cy + 0.3, b.n0 + 0.8, shade(b.accent, 0.85), 0, "t"); mrBand(F0, d - x, d + x, cy, cy + 0.3, b.n0 + 0.8, shade(b.accent, 0.85), 0, "feu"); }
};

// ---- after the war -------------------------------------------------------------------------------------
// Upper storeys with stacks of balconies let into them over `holes` ([t0, t1] of the front), `deep` back.
function mrInset(b: Building, s: Batch, R: SbRect, holes: readonly (readonly [number, number])[], deep: number, y0: number, y1: number, floors: number, c: number) {
  const fr = sbFronts(b), Z: SbRect = { ...R, n0: R.n0 + deep }; sbBody(b, s, Z, y0, y1, c, fr, 0.06, FACADE.PUNCHED, floors);
  const cuts = [0, ...holes.flat(), R.a1 - R.a0], solid: [number, number][] = [];
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.2) { solid.push([cuts[i], cuts[i + 1]]); sbBody(b, s, { ...R, a0: R.a0 + cuts[i], a1: R.a0 + cuts[i + 1], n1: R.n0 + deep + 0.06 }, y0, y1, c, [0, ...(i === 0 && fr.includes(1) ? [1] : []), ...(i === cuts.length - 2 && fr.includes(2) ? [2] : [])]); }
  return solid;
}
// The balconies of one such stack: each storey's glass, its slab and its rail (solid in `rail`, or of metal bars).
function mrStack(F: SbFace, t0: number, t1: number, deep: number, y0: number, fh: number, floors: number, slab: number, rail: number, solid: boolean, cell: number) {
  sbTiled(F, t0, t1, -deep + 0.012, y0, fh, floors, sbVar(FACADE.CURTAIN, 3), 0xffffff, Math.max(1, Math.round((t1 - t0) / 3.2)), cell);
  const left = t0 < 0.1, open = left || t1 > F.L - 0.1, e = left ? 0.02 : F.L - 0.02;   // (at the end of the front, what stands in it shows its back)
  if (open && !(left ? F.c0 : F.c1)) sbWall(F, e, -deep - 0.07, e, -deep + 0.012, left ? -1 : 1, 0, y0, y0 + fh * floors, slab);
  for (let f = 0; f < floors; f++) {   // (from afar, the rail or the panel under it)
    const y = y0 + fh * f; if (solid) sbQ(F, t0, t1, -0.03, y + 0.12, y + 1, rail); else sbQ(F, t0, t1, -0.06, y + 0.28, y + 0.86, lerpColor(rail, 0x9fb2bd, 0.6));
    if (open) sbWall(F, t0, -0.075, t1, -0.075, 0, -1, y + (solid ? 0.12 : 0.28), y + (solid ? 1 : 0.86), shade(rail, 0.8));
    const m = F.s.mark(); if (open && !(left ? F.c0 : F.c1)) for (const [v0, v1, c] of [[y + (solid ? 0.12 : 0.28), y + (solid ? 1 : 0.86), rail], [y - 0.1, y + 0.12, slab]]) { sbWall(F, e, -deep + 0.012, e, -0.03, left ? -1 : 1, 0, v0, v1, shade(c, 0.85)); if (c === rail) sbWall(F, e, -deep, e, -0.03, left ? 1 : -1, 0, v0, v1, shade(c, 0.8)); }
    sbFlat(F, t0, t1, -deep, 0, y - 0.1, shade(slab, 0.6), -1); sbFlat(F, t0, t1, -deep, -0.02, y + 0.12, shade(slab, 0.85)); if (open && !solid) sbWall(F, t0, -0.06, t1, -0.06, 0, -1, y + 0.95, y + 1.05, rail); sbQ(F, t0, t1, -0.012, y - 0.1, y + 0.12, slab); if (!solid) sbQ(F, t0, t1, -0.05, y + 0.95, y + 1.05, rail); F.s.fineFrom(m);
  }
}
// An apartment house of pale glazed brick, 1955 to 1974, over a glass lobby. By model its balconies are let into its corners or its middle,
// or hang from the front, or it has none and wide windows over dark panels. Its top storeys may step back.
const mrWhiteBrick: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [4]), { M, Mi, R, fr, w, F: F0 } = K, gh = 4.3, fh = 2.8 + M(1) * 0.1, y1 = SB_G + gh, all = b.floors - 1, set = b.floors >= 9 && M(2) < 0.65 ? Math.min(b.floors - 7, 1 + Mi(3, 4)) : 0, up = all - set, top = y1 + up * fh;
  const c = lerpColor(b.wall, [0xe9e8e2, 0xe9e8e2, 0xd9cdb6, 0xc4cbca][Mi(4, 4)], 0.8), dark = [shade(c, 0.5), 0x3c4a52, lerpColor(b.accent, 0x707070, 0.35)][Mi(5, 3)], form = (["corner", "middle", "hung", "panel"] as const)[Mi(6, 4)], deep = 1.35, base = [0x4a4e50, shade(c, 0.62), 0x6b4a3a, c][Mi(7, 4)], rec = 1.1;
  const bw = Math.min(4.2, w * 0.24), holes: [number, number][] = form === "corner" ? (w > 18 || M(8) < 0.5 ? [[0, bw], [w - bw, w]] : M(8) < 0.75 ? [[0, bw]] : [[w - bw, w]]) : form === "middle" ? (w > 26 ? [[w * 0.2, w * 0.2 + bw], [w * 0.8 - bw, w * 0.8]] : [[w * 0.5 - bw * 0.6, w * 0.5 + bw * 0.6]]) : [];
  const C: Building = { ...b, wall: c }, solid = M(9) < 0.45, rail = solid ? (M(10) < 0.5 ? shade(c, 0.93) : dark) : 0x8f979b;
  sbGround(C, s, R, SB_G, y1, base, fr, rec + 0.06); const parts = holes.length ? mrInset(C, s, R, holes, deep, y1, top, up, c) : [[0, w] as [number, number]]; if (!holes.length) sbBody(C, s, R, y1, top, c, fr, 0.06, FACADE.PUNCHED, up);
  for (const q of fr) { const F = sbFace(C, s, R, q); mrBase(C, F, { y1, head: 3.5, pitch: 4.4, pier: 0.5, rec, c: base, mat: "tile", entry: "glass", fill: (i, _n, g) => ((i + g + b.model) % 3 || q ? "lobby" : "window") }); mrFront(F, 0, F.L, y1 - 0.5, y1 + 0.04, 0.1, M(11) < 0.5 ? c : dark, 0, "ftu"); }
  const win = ([[FACADE.OFFICE, 0, 128, 2.8], [sbVar(FACADE.OFFICE, 3), 0, 128, 2.6], [sbVar(FACADE.PUNCHED, 3), 28, 100, 2.4], [sbVar(FACADE.PUNCHED, 2), 14, 114, 2.9]] as SbWin[])[Mi(12, 4)];
  const wall = (F: SbFace, a: number, e: number, y: number, floors: number) => {
    if (e - a < 0.3) return; const n = Math.max(1, Math.round((e - a) / (3.5 + M(13) * 0.8))), p = (e - a) / n, y2 = y + fh * floors; sbSkin(F, y, y2, c, "tile", 0, a, e); if (e - a < 1.8) return; const cell = Math.floor(rnd() * 40);
    if (form !== "panel") { sbColumns(C, F, a, e, n, 0.02, y, fh, floors, win, c, rnd); return; }
    for (let i = 0; i < n; i++) { const t0 = a + p * i + 0.5, t1 = a + p * (i + 1) - 0.5, v = y2 - y - 0.49;   // (from afar, a strip of a tile behind the dark one)
      sbQ(F, t0 + 0.012, t1 - 0.012, 0.012, y + 0.12, y2 - 0.37, dark, FACADE.OFFICE, cell + i + 6 / 128, 116 / 128, 0.12 / fh, v / fh); const m = s.mark();
      sbQ(F, t0, t1, 0.026, y + 0.1, y2 - 0.35, dark); for (let f = 0; f < floors; f++) sbPic(F, t0, t1, 0.04, y + fh * f + 0.85, y + fh * f + 2.4, M(14) < 0.5 ? SB_TWO : [sbVar(FACADE.OFFICE, 2), 6, 10, 122, 94], 0xffffff, cell + i, f); s.fineFrom(m);
    }
  };
  const F = sbFace(C, s, R, 0); for (const [a, e] of parts) wall(F, a, e, y1, up);
  for (const [a, e] of holes) { mrStack(F, a, e, deep, y1, fh, up, shade(c, 0.96), rail, solid, Math.floor(rnd() * 40)); for (const [t, d] of [[a, 1], [e, -1]] as const) if (t > 0.1 && t < w - 0.1) sbWall(F, t + d * 0.012, -deep, t + d * 0.012, -0.02, d, 0, y1, top, shade(c, 0.85)); sbFlat(F, a, e, -deep, 0, top - 0.02, shade(c, 0.6), -1); }
  for (const q of fr) if (q) { const G = sbFace(C, s, R, q), open = holes.some(([a, e]) => (q === 1 ? a < 0.1 : e > w - 0.1)); wall(G, open ? deep : 0, G.L, y1, up); if (open) for (let f = 0; f < up; f++) { sbQ(G, 0.02, deep, -0.012, y1 + fh * f - 0.1, y1 + fh * f + 1, rail); sbWall(G, 0.02, -0.02, deep, -0.02, 0, -1, y1 + fh * f - 0.1, y1 + fh * f + 1, shade(rail, 0.8)); } }
  if (form === "hung") {   // balconies on the front: slabs with their rails
    const m = w > 24 ? 3 : 2, bl = Math.min(4.4, w / m - 1.4), stag = M(15) < 0.35, out = Math.min(1.25, F.high);
    for (let i = 0; i < m; i++) for (let f = 0; f < up; f++) { if (stag && (f + i) % 2) continue; const t = w * (m === 2 ? [0.25, 0.75][i] : (i + 0.5) / 3), y = y1 + fh * f; mrBand(F, t - bl / 2, t + bl / 2, y + 0.06, y + 0.24, out, shade(c, 0.96), 0, "fetu"); mrFront(F, t - bl / 2 + 0.03, t + bl / 2 - 0.03, y + 0.24, y + 1.12, out - 0.04, rail, 0, "fe"); const k = s.mark(); for (const d of [-1, 1]) sbWall(F, t + d * (bl / 2 - 0.045), 0, t + d * (bl / 2 - 0.045), out - 0.05, -d, 0, y + 0.24, y + 1.12, shade(rail, 0.8)); s.fineFrom(k); }
  }
  mrRoof(C, s, R, top, set ? 0.9 : 0.7, c, true); for (const q of fr) { const G = sbFace(C, s, R, q); mrBand(G, 0, G.L, top + (set ? 0.8 : 0.6), top + (set ? 0.98 : 0.8), 0.05, shade(c, 0.8), -0.1, "ft"); }
  // The zoning law's steps: each of the top storeys back from the one under it.
  let T = R, y = top; const street = [b.flank[0] === "street", b.flank[1] === "street"], one = M(16) < 0.4;
  for (let i = 0; i < set; i++) {
    const d = one && i ? 0 : 1.9 + M(17) * 1.1, side = one ? 0.6 : i % 2 ? d : 0, T2: SbRect = { a0: T.a0 + (street[0] ? d : side), a1: T.a1 - (street[1] ? d : side), n0: T.n0 + d, n1: T.n1 - 0.4 }; if (T2.n1 - T2.n0 < 7 || T2.a1 - T2.a0 < 6) break;
    T = T2; const tier = mrTier(C, s, T); sbBody(C, s, T, y, y + fh, c, tier.map((G) => G.which), 0.06, FACADE.PUNCHED, 1);
    for (const G of tier) { if (G.which) sbSkin(G, y, y + fh, c, "tile"); else wall(G, 0, G.L, y, 1); if (!one || i === set - 1) mrBand(G, 0, G.L, y + fh + 0.55, y + fh + 0.72, 0.05, shade(c, 0.8), -0.1, "ft"); }
    y += fh; if (!one || i === set - 1) mrRoof(C, s, T, y, 0.65, c, true); else sbFlat(sbFace(C, s, T, 0), 0, T.a1 - T.a0, T.n0 - T.n1, 0, y - 0.004, b.roof);
  }
  sbRoofTop(C, s, T, y, rnd, { house: true, units: 2, tank: M(18) < 0.4, c: shade(c, 0.9) });
  const m = s.mark(); if (b.n0 > 0.55) for (const [t0, t1] of [[0.3, K.keep[0] - 0.3], [K.keep[1] + 0.3, w - 0.3]]) if (t1 - t0 > 1.2) { sbBlock(b, s, F0.a + t0, F0.a + t1, 0.05, Math.min(0.75, b.n0 - 0.05), SB_G, SB_G + 0.45, shade(base, 1.15)); sbBlock(b, s, F0.a + t0 + 0.1, F0.a + t1 - 0.1, 0.14, Math.min(0.66, b.n0 - 0.14), SB_G + 0.45, SB_G + 0.85, 0x47703d); }
  s.fineFrom(m);
};

// A tall thin building on a lot one house wide. By model it is a sheet of glass, a grid of metal panels with a stack of balconies, or a
// brick frame round big windows, and its top storeys stand back.
const mrSliver: SbDraw = (b, _g, s, rnd) => {
  const K = mrStart(b, s, rnd, [4]), { M, Mi, R, fr, w, F: F0 } = K, gh = 4.2, fh = 3.05 + M(1) * 0.2, y1 = SB_G + gh, set = b.floors > 8 && M(2) < 0.75 ? 1 + Mi(3, 3) : 0, up = b.floors - 1 - set, top = y1 + up * fh, glass = b.mat === "glass", brick = b.mat === "brick";
  const blank = brick ? shade(b.wall, 0.95) : lerpColor(b.wall, 0xb4b1a8, 0.75), form = glass ? (["sheet", "bow", "slabs"] as const)[Mi(4, 3)] : (["stack", "grid", "shift", "slabs"] as const)[Mi(4, 4)], C: Building = { ...b, wall: blank }, metal = [0x33383c, 0xb9bdbd, 0x6f655a][Mi(5, 3)];
  const left = M(6) < 0.5, bw = w * (0.4 + M(7) * 0.12), hole: [number, number] = left ? [0, bw] : [w - bw, w], deep = 1.3, rec = 0.3, tile = sbVar(FACADE.CURTAIN, M(12) < 0.6 ? 3 : 1), core = form === "sheet" && M(13) < 0.6 ? w * 0.3 : 0, cell = Math.floor(rnd() * 40);
  sbGround(C, s, R, SB_G, y1, blank, fr, rec + 0.06);
  if (form === "stack") mrInset(C, s, R, [hole], deep, y1, top, up, blank); else sbBody(C, s, R, y1, top, blank, fr, 0.2, -1, up);
  for (const q of fr) mrBase(C, sbFace(C, s, R, q), { y1, head: 3.5, pitch: 3.4, pier: 0.3, rec, c: brick ? b.wall : metal, mat: "metal", entry: "glass", fill: () => "lobby" });
  for (const q of fr) {
    const F = sbFace(C, s, R, q), L = F.L, n = Math.max(2, Math.round(L / (q ? 3 : 1.9))), skin = b.wall;
    if (form === "sheet" || form === "slabs") {
      sbTiled(F, 0.02, L - 0.02, 0, y1, fh, up, tile, 0xffffff, Math.max(1, Math.round(L / 3.2)), cell);
      for (let f = 0; f <= up; f++) sbBar(F, 0, L, y1 + fh * f - 0.12, y1 + fh * f + 0.14, form === "slabs" ? 0.5 : 0.07, form === "slabs" ? shade(blank, 1.08) : metal, -0.02, form === "slabs" ? (f === up ? "fetu" : "feu") : "f");
      if (form === "sheet") for (let i = 0; i <= n; i++) { const t = Math.max(0.05, Math.min(L - 0.05, (L * i) / n)); sbBar(F, t - 0.05, t + 0.05, y1, top + 0.9, 0.14, metal, 0, "fe"); }
      else for (let f = 0; f < up; f++) { const v = y1 + fh * f, g = glass ? 0x9fb2bd : b.wall; sbQ(F, 0.05, L - 0.05, 0.46, v + 0.14, v + 1.05, g); sbWall(F, 0.05, 0.445, L - 0.05, 0.445, 0, -1, v + 0.14, v + 1.05, shade(g, 0.85)); }
      if (core && !q) {   // the stairs' side: a strip of wall with a slot of a window to each storey
        const [c0, c1] = left ? [0.03, core] : [L - core, L - 0.03]; sbBar(F, c0, c1, y1 - 0.12, top + 1, 0.18, lerpColor(b.wall, 0xb4b1a8, 0.35), -0.02, "fet"); const m = (c0 + c1) / 2;
        for (let f = 0; f < up; f++) sbPic(F, m - 0.35, m + 0.35, 0.2, y1 + fh * f + 0.7, y1 + fh * f + 2.4, SB_GLASS, 0xffffff, cell + 9, f);
      }
      for (const [t, d] of [[0.036, -1], [L - 0.036, 1]]) sbWall(F, t, -0.2, t, 0, d, 0, y1, top, blank);
    } else if (form === "bow") {   // a folded front of glass
      const P: MrPath = M(8) < 0.5 ? [[0, 0], [L * 0.62, q ? 0.02 : 0.75], [L, 0]] : [[0, 0], [L * 0.3, q ? 0.02 : 0.7], [L * 0.7, q ? 0.02 : 0.7], [L, 0]];
      for (let i = 0; i + 1 < P.length; i++) { const G = mrSeg(F, ...P[i], ...P[i + 1]); sbTiled(G, 0, G.L, 0, y1, fh, up, tile, 0xffffff, Math.max(1, Math.round(G.L / 2.8)), cell + i * 3); }
      for (let f = 0; f <= up; f++) mrCrown(F, P, y1 + fh * f - 0.1, y1 + fh * f + 0.12, f && f < up ? 0.05 : 0.11, metal); for (let i = 1; i + 1 < P.length; i++) for (const [y, u] of [[y1, -1], [top, 1]]) sbTri(F, [0, 0, y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, u], metal);
    } else {
      const a = form === "stack" && !q ? (left ? bw : 0) : form === "stack" && ((q === 1) === left) ? deep : 0, e = form === "stack" && !q && !left ? L - bw : L, m = Math.max(1, Math.round((e - a) / (q ? 3.6 : form === "grid" ? 2.6 : 3.4))), p = (e - a) / m;
      sbSkin(F, y1, top, skin, b.mat, 0, a, e); if (form !== "stack") for (const [t, d] of [[0.036, -1], [L - 0.036, 1]]) sbWall(F, t, -0.2, t, 0, d, 0, y1, top, blank);
      for (let i = 0; i < m; i++) for (let f = 0; f < up; f++) {
        const o = form === "shift" ? ((f + i) % 2 ? 0.16 : -0.16) * p : 0, t0 = a + p * i + (form === "shift" ? p * 0.24 : 0.3) + o, t1 = a + p * (i + 1) - (form === "shift" ? p * 0.24 : 0.3) + o, v = y1 + fh * f;
        sbQ(F, t0 - 0.08, t1 + 0.08, 0.016, v + 0.3, v + fh - 0.3, metal); sbPic(F, t0, t1, 0.03, v + 0.38, v + fh - 0.38, brick ? SB_TWO : [SB_GLASS, SB_TWO][Mi(9, 2)], 0xffffff, cell + i, f);
      }
      if (form === "grid") { for (let i = 0; i <= m; i++) { const t = Math.max(0.1, Math.min(L - 0.1, (L * i) / m)); sbBar(F, t - 0.085, t + 0.085, y1, top + 0.8, 0.24, shade(skin, 1.12), 0, "fe"); } for (let f = 0; f <= up; f++) sbBar(F, 0, L, y1 + fh * f - 0.12, y1 + fh * f + 0.12, 0.2, shade(skin, 1.12), 0, "ftu"); }
    }
  }
  if (form === "stack") { mrStack(F0, ...hole, deep, y1, fh, up, shade(blank, 1.05), M(10) < 0.5 ? 0x9fb2bd : metal, false, cell); const t = left ? bw - 0.012 : w - bw + 0.012; sbWall(F0, t, -deep, t, -0.02, left ? -1 : 1, 0, y1, top, shade(b.wall, 0.85)); sbFlat(F0, ...hole, -deep, 0, top - 0.02, shade(blank, 0.6), -1); }
  sbRoof(C, s, R, top, 0.8, form === "stack" || form === "shift" ? b.wall : blank);
  let T = R, y = top;
  if (set) {   // the storeys over the terrace, their back a hair in from the parapet's
    T = { ...R, n1: R.n1 - 0.015, n0: R.n0 + 2.6 + M(11), a0: R.a0 + (b.flank[0] === "street" ? 1.5 : 0), a1: R.a1 - (b.flank[1] === "street" ? 1.5 : 0) }; y = top + set * fh; sbBody(C, s, T, top, y, blank, [0]);
    const F = sbFace(C, s, T, 0); sbTiled(F, 0, F.L, 0, top, fh, set, tile, 0xffffff, Math.max(1, Math.round(F.L / 3)), cell); sbBar(F, 0, F.L, y, y + 0.3, 0.7, metal, 0); for (let f = 1; f < set; f++) sbBar(F, 0, F.L, top + fh * f - 0.1, top + fh * f + 0.1, 0.06, metal, 0, "f"); sbRoof(C, s, T, y, 0.3, blank);
  }
  sbRoofTop(C, s, T, y, rnd, { house: true, units: 1, c: blank });
};

export const METROHOUSE_TYPES: Record<string, BuildingType> = {
  federalrow: { draw: mrFederal, years: [1830, 1862], width: [5.4, 7.6], depth: [9, 13], floors: [2, 3], mats: ["brick"], done: ["solar"],
    entries: [{ e: [ENTRY.stoop, 3, 2, 0.4], w: 4 }, { e: [ENTRY.stoop, 0, 3, 0.4], w: 3 }, { e: [ENTRY.stoop, 3, 1, 0.4], w: 2 }, { e: [ENTRY.flush, 3], w: 1.5 }, { e: [ENTRY.recess, 3, 1, 0.7], w: 1 }] },
  brownstone: { draw: mrBrownstone, years: [1862, 1895], width: [5.4, 7.6], depth: [10, 14.6], floors: [3, 5], mats: ["stone", "brick"], done: ["storey", "reface", "solar", "deck"],
    entries: [{ e: [ENTRY.stoop, 5, 6, 0.4], w: 4 }, { e: [ENTRY.stoop, 2, 5, 0.5], w: 3 }, { e: [ENTRY.stoop, 5, 4, 0.5], w: 2.5 }, { e: [ENTRY.stoop, 2, 2, 0.5], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 1.2, y: [1880, 1895] }, { e: [ENTRY.side, 2, 6], w: 0.4, y: [1878, 1895] }] },
  limestonehouse: { draw: mrLimestone, years: [1893, 1918], width: [5.6, 9], depth: [11, 14.6], floors: [4, 5], mats: ["stone", "brick"], done: ["solar", "deck"], mid: true,
    entries: [{ e: [ENTRY.stoop, 5, 2, 0.5], w: 4 }, { e: [ENTRY.stoop, 5, 3, 0.6], w: 2 }, { e: [ENTRY.stoop, 2, 1, 0.5], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 2 }, { e: [ENTRY.flush, 5], w: 1.5 }] },
  carriagehouse: { draw: mrCarriage, years: [1870, 1915], width: [5.4, 8.5], depth: [9, 14.6], floors: [2, 3], mats: ["brick"], done: ["storey", "solar", "deck"], mid: true,
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 6], w: 2 }, { e: [ENTRY.stoop, 3, 1, 0.4], w: 1 }] },
  tenement: { draw: mrTenement, years: [1878, 1904], width: [6.4, 9.5], depth: [11, 14.6], floors: [5, 6], mats: ["brick"], shop: "may", done: ["reface", "awning", "bricked", "storey"], mid: true,
    entries: [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 3 }, { e: [ENTRY.stoop, 5, 3, 0.4], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.8], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }] },
  newlawflat: { draw: mrNewLaw, years: [1902, 1929], width: [9, 20], depth: [11, 14.6], floors: [5, 6], mats: ["brick"], shop: "may", done: ["reface", "awning", "bricked", "storey", "solar"], mid: true,
    entries: [{ e: [ENTRY.recess, 5, 1, 0.9], w: 3 }, { e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.stoop, 5, 2, 0.4], w: 2 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 0, 0.9], w: 1.5 }] },
  prewarflats: { draw: mrPrewar, years: [1908, 1941], width: [13, 42], depth: [11, 21], floors: [6, 15], mats: ["brick"], done: ["bricked"], mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.1], w: 2, y: [1922, 1941] }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 5, 1, 1.1], w: 1.5 }] },
  whitebrick: { draw: mrWhiteBrick, years: [1955, 1974], width: [14, 42], depth: [11, 21], floors: [7, 18], mats: ["brick", "tile"], done: ["solar"], mid: true,
    entries: [{ e: [ENTRY.recess, 4, 0, 1], w: 4 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.4], w: 2 }, { e: [ENTRY.flush, 1], w: 1 }] },
  sliver: { draw: mrSliver, years: [1980, 2022], width: [6, 10.5], depth: [10, 14.6], floors: [7, 14], mats: ["glass", "metal", "brick"], done: ["solar"], mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 2 }] },
};
