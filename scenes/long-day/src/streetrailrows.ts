// Homes of a railway city, on street fronts (streetbuild.ts).
//
// The walls are streetblocks.ts's, on its faces (SbFace). The roofs are this file's, since they are what tells one of these houses
// from the next. A **line** (RlLine) is a roof's section, points [in, up] from its eaves: rlRoof runs one round a building's street
// fronts, and rlCap round the four sides of a pavilion, a tower or a gatehouse, where `in` is a share of the way to the middle.
// Every one is in the building's own roof colour.
//
// What is under about 0.6 m, a pixel of the board at Batch.fineFrom's distance, is behind it. The walls, the glass and the roofs are not.
// On a front the wall is at o = 0, bands up to 0.016, window frames at 0.022, glass at 0.034 and heads and sills from 0.028.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Entry, EntryInk } from "./streetdoors.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbP3, SbRect, SbWin } from "./streetblocks.ts";
import { SNOW } from "./climate.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { FACADE } from "./facadetiles.ts";
import { frontRect } from "./citykit.ts";
import { avCornice, avEnds } from "./streetavenues.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import {
  SB_BRICK_WIN, SB_G, SB_GLASS, SB_IRON, SB_LOW, SB_SASH, SB_SMOOTH_WIN, SB_TWO, sbBar, sbBase, sbBlock, sbBody, sbColumns, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbGround,
  sbLot, sbModel, sbOldShop, sbPic, sbQ, sbRoofTop, sbPlain, sbRound, sbShopGlass, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbWall, sbWallTiled,
} from "./streetblocks.ts";

type RlLine = readonly (readonly [number, number])[];
interface RlKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];   // the stretch of the front (t) and the height the entrance takes
  right: boolean;                   // whether the wider side of the entrance is the right one
  y: number[];                      // each storey's floor, the first at the door's sill, then the top of the wall
  frame: number; cell: number;      // the window frames' colour, and the next window's room
}
// `hs`: the storeys' heights from the ground up, the last one for all the rest.
function rlStart(b: Building, s: Batch, rnd: Rand, hs: readonly number[]): RlKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), y = [E ? E.sill : SB_G + 0.02];
  for (let i = 0; i < b.floors; i++) y.push(y[i] + hs[Math.min(i, hs.length - 1)]);
  const d = b.door - b.a0, keep: RlKit["keep"] = E ? [Math.min(E.keep[0], b.door - E.lane - 0.13) - b.a0, Math.max(E.keep[1], b.door + E.lane + 0.13) - b.a0, E.top + 0.56] : [d - 0.9, d + 0.9, SB_G + 3];
  return { b, s, rnd, M, Mi, R, F, w: F.L, fr: sbFronts(b), E, keep, right: keep[0] < F.L - keep[1], y, frame: [b.trim, b.trim, 0xe9e0cc, 0x33302c][Mi(60, 4)], cell: Math.floor(rnd() * 40) };
}
const rlFine = (s: Batch, draw: () => void) => { const m = s.mark(); draw(); s.fineFrom(m); };
// The stretches of the ground floor beside the entrance that have room for a window.
const rlRooms = (K: RlKit, e = 0.3, min = 1.1) => ([[e, K.keep[0] - 0.16], [K.keep[1] + 0.16, K.w - e]] as [number, number][]).filter(([a, c]) => c - a > min);
// Draws t0..t1 of something along the front's foot, from y0 to y1, in the pieces that leave the entrance's stretch free.
function rlSplit(K: RlKit, F: SbFace, y0: number, y1: number, draw: (t0: number, t1: number, y0: number, y1: number) => void) {
  const k0 = K.keep[0] - 0.01, k1 = K.keep[1] + 0.01, ky = K.keep[2];
  if (F.which || y0 >= ky) { draw(0.012, F.L - 0.012, y0, y1); return; }
  if (k0 > 0.1) draw(0.012, k0, y0, Math.min(y1, ky)); if (K.w - k1 > 0.1) draw(k1, K.w - 0.012, y0, Math.min(y1, ky));
  if (y1 > ky + 0.01) draw(0.012, K.w - 0.012, ky, y1);
}

// ---- walls and windows -----------------------------------------------------------------------------------
// The face along a line on F from (ta, oa) to (tb, ob).
function rlSeg(F: SbFace, ta: number, oa: number, tb: number, ob: number): SbFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L, m = Math.max(oa, ob);
  return { ...F, a: F.a + F.da * ta + F.oa * oa, n: F.n + F.dn * ta + F.on * oa, da: F.da * ct + F.oa * co, dn: F.dn * ct + F.on * co, oa: F.oa * ct - F.da * co, on: F.on * ct - F.dn * co, L, low: F.low - m, high: F.high - m, c0: false, c1: false };
}
// F moved out by o.
const rlOut = (F: SbFace, o: number): SbFace => ({ ...rlSeg(F, 0, o, F.L, o), c0: F.c0, c1: F.c1 });
// A wall over y0..y1 and t0..t1 in the texture of what it is made of. It is laid in upright strips that keep inside the tile's edges, since
// the next tile of the atlas shows through as a pale streak where a tile repeats along a dark wall.
function rlSkin(F: SbFace, y0: number, y1: number, c: number, mat: Material, o = 0, t0 = 0, t1 = F.L) {
  const n = Math.ceil((t1 - t0) / 5), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// Half an ellipse standing on y, `n` pieces to it.
function rlFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, n = 4) {
  const P = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * h];
  for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
function rlDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * (i + 0.5) / n) * r, o, y + Math.sin(2 * Math.PI * (i + 0.5) / n) * r];
  for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
const RL_SASH: SbCrop[] = [[FACADE.VICT_SASH, 44, 24, 84, 98], [sbVar(FACADE.VICT_SASH, 1), 44, 24, 84, 98], [FACADE.BRICK, 42, 30, 86, 92], [sbVar(FACADE.VICT_SASH, 2), 48, 24, 80, 96]];
const RL_TALL = [sbVar(FACADE.VICT_SASH, 2), 34, 94] as const, RL_CASED = [FACADE.VICT_GRAND, 34, 94] as const;   // window columns for a strip: a tile, and the pixels it takes
const RL_FRENCH: SbCrop[] = [[FACADE.VICT_GRAND, 46, 28, 86, 102], [sbVar(FACADE.VICT_GRAND, 3), 46, 28, 86, 102]], RL_PANE = 0x2c3b52;
// `head`: over it nothing (0), a flat lintel (1), a hood on the wall (2), a low arch (3) or a pediment (4). `round`: it is round-topped.
interface RlWin { head?: number; hc?: number; sill?: boolean; frame?: number; crops?: SbCrop[]; round?: boolean; pair?: number }
function rlWin(K: RlKit, F: SbFace, t: number, y: number, w: number, h: number, q: RlWin = {}) {
  const s = K.s, a = t - w / 2, e = t + w / 2, f = 0.09, hc = q.hc ?? K.b.trim, c = q.frame ?? K.frame, C = q.crops ?? RL_SASH, n = q.pair ?? 1, r = w / 2, yt = y + h;
  rlFine(s, () => { sbQ(F, a - f, e + f, 0.022, y - f, yt + (q.round ? 0 : f), c); if (q.round) { rlFan(F, t, yt, r + f + 0.15, r + f + 0.15, 0.018, hc); rlFan(F, t, yt, r + f, r + f, 0.026, c); } });
  if (q.round) { const m = s.mark(); rlFan(F, t, yt, r, r, 0.034, RL_PANE); if (w < 1.2) s.fineFrom(m); }
  for (let i = 0; i < n; i++) sbPic(F, a + (w * i) / n + (i ? 0.05 : 0), a + (w * (i + 1)) / n - (i < n - 1 ? 0.05 : 0), 0.034, y, yt, C[Math.floor(K.rnd() * C.length)], 0xffffff, K.cell++, Math.floor(y / 2.7));
  const y2 = yt + f; rlFine(s, () => {
    if (q.sill) sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y - f - 0.17, y - f, hc);
    if (q.round || !q.head) return;
    if (q.head === 1) sbQ(F, a - f - 0.14, e + f + 0.14, 0.028, y2, y2 + 0.3, hc);
    else if (q.head === 2) sbBar(F, a - f - 0.145, e + f + 0.145, y2 + 0.05, y2 + 0.32, 0.2, hc, 0, "fu");
    else if (q.head === 3) rlFan(F, t, y2, r + f + 0.14, Math.min(0.5, w * 0.36), 0.028, hc);
    else { sbBar(F, a - f - 0.16, e + f + 0.16, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - f - 0.16, 0.13, y2 + 0.14], [e + f + 0.16, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.52], [0, 1, 0], hc); }
  });
}
const rlRow = (K: RlKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: RlWin = {}) => { for (let i = 0; i < n; i++) rlWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, Math.min(w, (t1 - t0) / n - 0.34), h, q); };
// The ground floor's windows beside the entrance.
function rlGroundWins(K: RlKit, sill: number, w: number, h: number, q: RlWin, skip: readonly number[] | null = null) {
  for (const [a, e] of rlRooms(K)) if (a !== skip?.[0]) rlRow(K, K.F, a, e, Math.max(1, Math.floor((e - a) / (w + 0.6))), K.y[0] + sill, w, h, q);
}
// The windows of a side on a street, `floors` storeys of them.
function rlSides(K: RlKit, floors: number, w: number, h: number, q: RlWin) {
  for (const k of K.fr) if (k) { const F = sbFace(K.b, K.s, K.R, k), n = sbRound(F.L / 4, 2); for (let i = 0; i < floors; i++) rlRow(K, F, 0.6, F.L - 0.6, n, K.y[i] + 0.85, w, h, { ...q, sill: false, head: q.head ? 1 : 0 }); }
}
const rlBand = (F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") => rlFine(F.s, () => sbBar(F, t0, t1, y0, y1, out, c, back, parts));
// Courses of rough stone: dark joints along the foot of the fronts.
function rlCourses(K: RlKit, F: SbFace, y0: number, y1: number, c: number, step = 0.52) {
  rlFine(K.s, () => { for (let y = y0 + step; y < y1 - 0.2; y += step) rlSplit(K, F, y, y + 0.06, (a, e, u, v) => sbQ(F, a, e, 0.012, u, v, c)); });
}
// The ends of a front's skin beside a gap, where the narrow space between it and the body would show.
const rlEnds = (b: Building, F: SbFace, y0: number, y1: number, c: number) => { if (b.flank.includes("gap")) avEnds(F, y0, y1, 0.06, shade(c, 0.85)); };
// The solid house up to `top`, and the skins of its fronts: the ground floor in `lc` and `lm`, and the wall over it.
function rlShell(K: RlKit, top: number, lc = K.b.wall, lm: Material = K.b.mat) {
  const { b, s, R, y, fr } = K, c = b.wall, one = top <= y[1] + 0.5, yl = one ? top : y[1];
  sbGround(b, s, R, SB_G, yl, c, fr, 0.06, FACADE.BRICK); if (!one) sbBody(b, s, R, yl, top, c, fr, 0.06, FACADE.BRICK, Math.max(1, Math.round((top - yl) / 3.2)));
  for (const q of fr) { const F = sbFace(b, s, R, q); if (q) rlSkin(F, SB_G, yl, lc, lm); else sbCutWall(b, F, 0, F.L, SB_G, yl, lc, lm); if (!one) rlSkin(F, yl, top, c, b.mat); rlEnds(b, F, SB_G, top, c); }
}
// The entrance. From afar it is its leaf and frame, which drawEntry draws first (30 vertices), and a ramp for a tall flight, hidden in the steps.
function rlEntry(b: Building, s: Batch, ink: EntryInk) {
  const E = entryOf(b)!, W = E.way; if (E.kind === ENTRY.stoop && W && E.steps > 3) {
    const F = sbFace(b, s, sbLot(b), 0), d = b.door - F.a, l = E.lane - 0.08, y = E.sill - 0.2, o = E.out - 0.02, c = shade(ink.stone ?? b.trim, 0.8);
    sbSlope(F, [d - l, 0, y], [d + l, 0, y], [d + l, o, SB_G], [d - l, o, SB_G], [0, 1, 1], c);
  }
  const m = s.mark(); drawEntry(s, b, ink); s.fineFrom(m + 30);
}
function rlDoor(K: RlKit, head: 0 | 1 | 2, stone: number, hood = false) {
  if (K.E) rlEntry(K.b, K.s, { stone, wood: K.frame === 0x33302c ? K.b.accent : K.frame, wall: shade(stone, 0.75), head, headC: stone, hood });
  else sbEntry(K.b, K.F, Math.max(1.12, Math.min(K.w - 1.12, K.b.door - K.F.a)), head === 2 ? "arch" : head ? "stone" : "plain", K.y[1]);
}
// The ground before the house: a hedge or a bed behind a kerb and an iron rail.
function rlArea(K: RlKit, stone: number) {
  const { b, s, F } = K, o = b.n0 - 0.08; if (b.n0 < 0.7) return;
  const green = K.M(62) < 0.6, tall = 0.85 + K.M(63) * 0.25;
  rlFine(s, () => { for (const [t0, t1] of [[0.03, K.keep[0] - 0.05], [K.keep[1] + 0.05, F.L - 0.03]]) {
    if (t1 - t0 < 0.5) continue; const open = b.flank[t0 < 0.1 ? 0 : 1] !== "party";   // (its back shows from that side only)
    sbFlat(F, t0, t1, 0.02, o - 0.16, SB_G + 0.015, green ? 0x55703f : 0x45443f); sbBar(F, t0, t1, SB_G, SB_G + 0.2, o, stone, o - 0.16, "ft");
    if (green) sbBlock(b, s, F.a + t0 + 0.15, F.a + t1 - 0.15, b.n0 - o + 0.2, b.n0 - o + 0.55, SB_G, SB_G + 0.7, 0x43683a);
    const n = Math.max(2, Math.round((t1 - t0) / 0.42)); sbQ(F, t0, t1, o - 0.07, SB_G + tall - 0.06, SB_G + tall, SB_IRON);
    for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0 - 0.05) * i) / n; sbQ(F, t, t + 0.05, o - 0.07, SB_G + 0.2, SB_G + tall, SB_IRON); if (open) sbWall(F, t, o - 0.07, t + 0.05, o - 0.07, 0, -1, SB_G + 0.2, SB_G + tall, SB_IRON); }
    if (open) { sbWall(F, t0, o - 0.07, t1, o - 0.07, 0, -1, SB_G + tall - 0.06, SB_G + tall, SB_IRON); sbWall(F, t0, o - 0.16, t1, o - 0.16, 0, -1, SB_G, SB_G + 0.2, shade(stone, 0.8)); }
  } });
}
// A canted bay over t0..t1 from y0 to y1, under a small roof of the building's own. Each side of it has a window at each of `at` ([sill, height]),
// or a strip of them where the bay runs up a tall front.
function rlBay(K: RlKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, at: readonly (readonly [number, number])[], c: number, q: RlWin, roof = 0.8, strip: { y: number; fh: number; floors: number; win: SbWin } | null = null) {
  const k = Math.min(out, (t1 - t0) * 0.26), P: [number, number][] = [[t0, 0], [t0 + k, out], [t1 - k, out], [t1, 0]], tip = (i: number): SbP3 => [Math.max(t0 + k, Math.min(t1 - k, P[i][0])), 0.02, y1 + roof];
  for (let i = 0; i < 3; i++) {
    const G = rlSeg(F, ...P[i], ...P[i + 1]), mid = i === 1; rlSkin(G, y0, y1, mid ? c : shade(c, 0.92), K.b.mat);
    if (strip) for (let j = 0, n = G.L > 2 ? 2 : 1, x = Math.min(0.75, G.L / n / 2 - 0.04); j < n; j++) { const t = (G.L * (j + 0.5)) / n; sbWallTiled(G, t - x, 0.016, t + x, 0.016, 0, strip.y, strip.fh, strip.floors, strip.win, c, K.cell + j + i * 3); }
    for (const [y, h] of at) if (G.L > 0.7) rlRow(K, G, 0, G.L, mid && G.L > 2 ? 2 : 1, y, mid ? 1.15 : 0.9, h, q);
    rlFine(K.s, () => sbQ(rlOut(G, 0.05), -0.02, G.L + 0.02, 0, y1 - 0.2, y1 + 0.02, q.hc ?? K.b.trim));
    const a: SbP3 = [P[i][0] + (i === 1 ? -0.03 : i ? 0.03 : -0.06), P[i][1] + 0.07, y1], e: SbP3 = [P[i + 1][0] + (i === 1 ? 0.03 : i ? 0.06 : -0.03), P[i + 1][1] + 0.07, y1]; sbSlope(F, a, e, tip(i + 1), tip(i), [i - 1, 1, 1], K.b.roof);
    if (y0 > SB_G + 1 && i < 2) sbTri(F, [t0, 0, y0], [...P[i + 1], y0], [...P[i + 2], y0], [0, 0, -1], shade(c, 0.5));
  }
}
// A wall's top by its outline over t0..t1 at y, `h` high: a gable, steps, a curve or a raised middle.
type RlShape = "gable" | "step" | "curve" | "raised";
const RL_SHAPES: Record<RlShape, RlLine> = {
  gable: [[0, 0], [0.5, 1]], step: [[0, 0.16], [0.13, 0.16], [0.13, 0.44], [0.25, 0.44], [0.25, 0.72], [0.37, 0.72], [0.37, 1], [0.5, 1]],
  curve: [[0, 0.2], [0.13, 0.2], [0.19, 0.34], [0.24, 0.68], [0.32, 0.78], [0.4, 0.94], [0.5, 1]], raised: [[0, 0.35], [0.27, 0.35], [0.27, 1], [0.5, 1]],
};
function rlCrest(F: SbFace, k: RlShape, t0: number, t1: number, y: number, h: number, c: number, cap: number, o = 0.012, mat: Material = "brick") {
  const H = RL_SHAPES[k], all = [...H, ...H.slice(0, -1).reverse().map(([u, v]) => [1 - u, v] as const)].map(([u, v]) => [t0 + (t1 - t0) * u, y + h * v] as const).filter(([, v], i, l) => !i || i === l.length - 1 || v !== l[i - 1][1] || v !== l[i + 1][1]), wide = 0.26;
  for (let i = 0; i + 1 < all.length; i++) {
    const [ta, a] = all[i], [te, z] = all[i + 1];
    if (te - ta < 0.01) { rlFine(F.s, () => sbWall(F, ta, -0.35, ta, o, z > a ? -1 : 1, 0, Math.min(a, z), Math.max(a, z), shade(c, 0.86))); continue; }
    if (Math.max(a, z) > y + 0.01) { if (a === z) rlSkin(F, y, a, c, mat, o, ta, te); else sbSlope(F, [ta, o, y], [te, o, y], [te, o, z], [ta, o, a], [0, 1, 0], shade(c, 0.95)); }
    rlFine(F.s, () => { sbSlope(F, [ta, o + 0.06, a - wide], [te, o + 0.06, z - wide], [te, o + 0.06, z + 0.04], [ta, o + 0.06, a + 0.04], [0, 1, 0], cap); sbSlope(F, [ta, o + 0.06, a + 0.04], [te, o + 0.06, z + 0.04], [te, -0.35, z + 0.04], [ta, -0.35, a + 0.04], [0, 0, 1], cap); });
    rlFine(F.s, () => sbSlope(F, [ta, -0.35, y], [te, -0.35, y], [te, -0.35, z], [ta, -0.35, a], [0, -1, 0], shade(c, 0.8)));
  }
}

// ---- roofs ---------------------------------------------------------------------------------------------
type RlCurve = "straight" | "concave" | "convex" | "ess";
const RL_CURVES: Record<RlCurve, RlLine> = { straight: [[0, 0], [1, 1]], concave: [[0, 0], [0.48, 0.17], [0.8, 0.5], [1, 1]], convex: [[0, 0], [0.08, 0.42], [0.38, 0.8], [1, 1]], ess: [[0, 0], [0.42, 0.1], [0.52, 0.5], [0.68, 0.84], [1, 1]] };
const rlLine = (k: RlCurve, back: number, h: number): RlLine => RL_CURVES[k].map(([x, v]) => [x * back, v * h]);
// A steep roof over the street fronts of R along the line P, flat at its top. The walls of its other sides go up to it.
function rlRoof(b: Building, s: Batch, R: SbRect, y: number, P: RlLine, open: readonly number[] = sbFronts(b), top = true): number {
  const n = P.length - 1, wide = Math.max(...P.map((p) => p[0])), c = b.roof, k = Math.min(1, ((open.includes(1) && open.includes(2) ? 0.47 : 0.85) * (R.a1 - R.a0)) / wide, ((open.includes(3) ? 0.47 : 0.85) * (R.n1 - R.n0)) / wide);
  const at = P.map(([x, v]) => [x * k, y + v] as const), [back, y1] = at[n], has = (q: number) => (open.includes(q) ? back : 0), wall = shade(b.wall, 0.86);
  for (const q of [1, 2, 3]) if (!open.includes(q)) { const F = sbFace(b, s, R, q), z = q === 3 ? [has(1), F.L - has(2)] : [has(0), F.L - has(3)]; sbQ(F, z[0], z[1], -0.012, y - 0.1, y1, wall); }   // (their feet stand behind the top of the walls)
  for (const q of open) {
    const F = sbFace(b, s, R, q), L = F.L, e0 = open.includes(q % 3 ? 0 : 1), e1 = open.includes(q % 3 ? 3 : 2);
    for (let i = 0; i < n; i++) { const [x0, h0] = at[i], [x1, h1] = at[i + 1], l = (x: number) => (e0 ? x : 0.012), r = (x: number) => L - (e1 ? x : 0.012); sbSlope(F, [l(x0), -x0, h0], [r(x0), -x0, h0], [r(x1), -x1, h1], [l(x1), -x1, h1], [0, 1, 0.3], i === n - 1 && n > 2 ? shade(c, 1.06) : c); }
    for (const [t, d, on] of [[0.014, -1, e0], [L - 0.014, 1, e1]] as const) if (!on) for (let i = 0; i < n; i++) sbTri(F, [t, -back, y - 0.1], [t, -at[i][0], at[i][1]], [t, -at[i + 1][0], at[i + 1][1]], [d, 0, 0], wall);
  }
  if (top) { const F = sbFace(b, s, R, 0); sbFlat(F, open.includes(1) ? back : 0, F.L - (open.includes(2) ? back : 0), -(R.n1 - R.n0) + (open.includes(3) ? back : 0), -back, y1, shade(c, 0.94)); }
  return y1;
}
// A roof of its own over t0..t1 and o1..o0 of a face: P's `in` is the share of the way from each side to the middle, so 1 is a point or a ridge.
const RL_CAPS: Record<"pyramid" | "helm" | "dome" | "bell" | "hip", RlLine> = {
  pyramid: [[-0.12, 0], [1, 1]], helm: [[-0.14, 0], [0.34, 0.24], [1, 1]], dome: [[-0.08, 0], [0.04, 0.42], [0.36, 0.82], [0.9, 1]], bell: [[-0.14, 0], [0.2, 0.16], [0.36, 0.5], [0.7, 0.84], [1, 1]], hip: [[-0.08, 0], [0.62, 1]],
};
function rlCap(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, h: number, P: RlLine, c: number) {
  const hw = (t1 - t0) / 2, hd = (o0 - o1) / 2, at = ([f, u]: readonly [number, number]): SbP3[] => { const v = y + u * h; return [[t0 + f * hw, o0 - f * hd, v], [t1 - f * hw, o0 - f * hd, v], [t1 - f * hw, o1 + f * hd, v], [t0 + f * hw, o1 + f * hd, v]]; };
  const out: SbP3[] = [[0, 1, 0.3], [1, 0, 0.3], [0, -1, 0.3], [-1, 0, 0.3]], n = P.length - 1;
  for (let i = 0; i < n; i++) { const p = at(P[i]), q = at(P[i + 1]); for (const j of [0, 1, 3, 2]) { const k = (j + 1) % 4, m = F.s.mark(); if (P[i + 1][0] > 0.98) sbTri(F, p[j], p[k], q[j], out[j], c); else sbSlope(F, p[j], p[k], q[k], q[j], out[j], c); if (j === 2) F.s.fineFrom(m); } }
  if (P[n][0] <= 0.98) { const q = at(P[n]); sbSlope(F, q[0], q[1], q[2], q[3], [0, 0, 1], shade(c, 0.94)); }
}
// A storey or a stage standing over a roof: four walls over t0..t1 and o1..o0.
function rlStage(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, mat: Material) {
  rlSkin(F, y0, y1, c, mat, o0, t0, t1); for (const [t, d] of [[t0, -1], [t1, 1]]) sbWall(F, t, o1, t, o0, d, 0, y0, y1, shade(c, 0.9)); sbWall(F, t0, o1, t1, o1, 0, -1, y0, y1, shade(c, 0.85));
}
// A round tower's roof, or a polygon's, on the ring of radius r about (t, o), and its walls from y0 to y1. Those that face away from the
// street stand only over yb, where the roof behind has fallen below them.
interface RlTurret { t: number; o: number; r: number; y0: number; y1: number; yb: number; h: number; roof: RlLine; c: number; mat: Material; seg?: number; floors: number; fh: number; yw: number; win?: SbWin; band?: number }
function rlTurret(K: RlKit, F: SbFace, q: RlTurret) {
  const n = q.seg ?? 8, P = (i: number, r: number): [number, number] => { const a = 2 * Math.PI * (i + 0.5) / n; return [q.t + Math.sin(a) * r, q.o + Math.cos(a) * r]; }, W = q.win ?? SB_BRICK_WIN[0], hc = q.band ?? K.b.trim;
  for (let i = 0; i < n; i++) {
    const a = P(i - 1, q.r), e = P(i, q.r), m = 2 * Math.PI * i / n, seen = Math.cos(m) > 0.1 || (F.c0 && Math.sin(m) < -0.1 && Math.cos(m) > -0.8) || (F.c1 && Math.sin(m) > 0.1 && Math.cos(m) > -0.8), G = rlSeg(F, ...a, ...e), out = seen || Math.max(a[1], e[1]) > 0.03, y0 = out ? q.y0 : q.yb;
    if (y0 < q.y1 - 0.02) rlSkin(G, y0, q.y1, shade(q.c, 1 - 0.1 * (1 - Math.cos(m))), q.mat);
    if (seen) { const x = Math.min(0.1, G.L * 0.06); sbWallTiled(G, x, 0.016, G.L - x, 0.016, 0, q.yw, q.fh, q.floors, W, q.c, K.cell + i * 3); }
    if (seen) rlFine(K.s, () => { for (const [v, d] of [[q.y0, 0.24], [q.y1 - 0.22, 0.24]]) sbQ(rlOut(G, 0.07), -0.03, G.L + 0.03, 0, v, v + d, hc); });
    if (out && q.y0 > SB_G + 1) rlFine(K.s, () => { const l = P(i - 1, q.r * 0.25), z = P(i, q.r * 0.25), v = q.y0 - Math.min(0.9, q.r * 0.6); if (q.y0 - 0.9 > SB_LOW - 0.95 && v > SB_LOW) sbSlope(F, [...a, q.y0], [...e, q.y0], [...z, v], [...l, v], [Math.sin(m), Math.cos(m), -0.6], shade(q.c, 0.75)); else if (i && i < n - 1) sbTri(F, [...P(-1, q.r), q.y0], [...a, q.y0], [...e, q.y0], [0, 0, -1], shade(q.c, 0.5)); });
    for (let j = 0; j + 1 < q.roof.length; j++) {
      const [f0, u0] = q.roof[j], [f1, u1] = q.roof[j + 1], A = P(i - 1, q.r * (1 - f0)), B = P(i, q.r * (1 - f0)), C = P(i, q.r * (1 - f1)), D = P(i - 1, q.r * (1 - f1)), col = shade(K.b.roof, 1.1 + 0.07 * Math.sin(m));
      const mk = K.s.mark(); if (f1 > 0.98) sbTri(F, [...A, q.y1 + u0 * q.h], [...B, q.y1 + u0 * q.h], [q.t, q.o, q.y1 + u1 * q.h], [Math.sin(m), Math.cos(m), 0.3], col); else sbSlope(F, [...A, q.y1 + u0 * q.h], [...B, q.y1 + u0 * q.h], [...C, q.y1 + u1 * q.h], [...D, q.y1 + u1 * q.h], [Math.sin(m), Math.cos(m), 0.3], col); if (Math.cos(m) < -0.3) K.s.fineFrom(mk);
    }
  }
  rlFine(K.s, () => { const G = rlSeg(F, 0, q.o, F.L, q.o), y = q.y1 + q.h; sbQ(G, q.t - 0.05, q.t + 0.05, 0, y - 0.15, y + 0.9, shade(K.b.roof, 0.7)); });
}
// A dormer whose face stands at `o`, its cheeks and roof running `deep` back into the slope. An oculus is a round window in an arched face.
type RlDormer = "gable" | "arch" | "flat" | "oculus" | "hip";
function rlDormer(K: RlKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, deep: number, kind: RlDormer, c: number, pair = 1) {
  const a = t - w / 2, e = t + w / 2, s = K.s, G = rlOut(F, o), round = kind === "arch" || kind === "oculus", r = round ? w * 0.34 : kind === "gable" ? w * 0.46 : 0.42, y1 = y + h, roof = K.b.roof, d = o - deep, p = w * 0.27;
  sbQ(F, a, e, o, y, y1, c); if (kind === "oculus") rlDisc(G, t, y + h * 0.72, w * 0.33, 0.02, RL_PANE, 6); else rlWin(K, G, t, y + 0.2, w - 0.42, h - 0.36, { pair, frame: K.frame });
  if (round) sbSlope(F, [a, o, y1], [e, o, y1], [t + p, o, y1 + r], [t - p, o, y1 + r], [0, 1, 0], c); else if (kind === "gable") sbTri(F, [a, o, y1], [e, o, y1], [t, o, y1 + r], [0, 1, 0], c);
  const m = w > 1.8 ? s.mark() : 0, O = o + 0.1, from = s.mark();
  for (const [x, k] of [[a, -1], [e, 1]] as const) {
    const X = x + k * 0.12; if (kind === "gable") sbSlope(F, [X, O, y1 - 0.1], [t, O, y1 + r + 0.02], [t, d, y1 + r + 0.02], [X, d, y1 - 0.1], [k, 0, 1], roof);
    else if (kind === "hip") sbSlope(F, [X, O, y1], [t, o - w * 0.4, y1 + r], [t, d, y1 + r], [X, d, y1], [k, 0, 1], roof); else if (round) sbSlope(F, [X, O, y1 - 0.02], [t + k * p, O, y1 + r + 0.07], [t + k * p, d, y1 + r + 0.07], [X, d, y1 - 0.02], [k, 0, 0.6], roof);
  }
  if (kind === "hip") sbTri(F, [a - 0.12, o + 0.1, y1], [e + 0.12, o + 0.1, y1], [t, o - w * 0.4, y1 + r], [0, 1, 1], roof); if (round) sbSlope(F, [t - p, O, y1 + r + 0.07], [t + p, O, y1 + r + 0.07], [t + p, d, y1 + r + 0.07], [t - p, d, y1 + r + 0.07], [0, 0, 1], roof);
  if (kind === "flat") sbSlope(F, [a - 0.1, o + 0.14, y1 + 0.02], [e + 0.1, o + 0.14, y1 + 0.02], [e + 0.1, d, y1 + 0.24], [a - 0.1, d, y1 + 0.24], [0, 0, 1], roof);
  if ((F.c0 && a < 2.4) || (F.c1 && e > F.L - 2.4)) {   // (by a corner the other slope falls away behind it)
    const u = round ? p : 0; sbWall(F, a, d, e, d, 0, -1, y, y1, shade(c, 0.8)); if (kind !== "flat") sbSlope(F, [a, d, y1], [e, d, y1], [t + u, d, y1 + r], [t - u, d, y1 + r], [0, -1, 0], shade(c, 0.8));
  }
  const near = m ? s.mark() : from; for (const [x, k] of [[a, -1], [e, 1]] as const) sbWall(F, x, d, x, o, k, 0, y, y1, shade(c, 0.82)); if (kind === "flat" || kind === "hip") sbQ(F, a - 0.1, e + 0.1, o + 0.11, y1 - 0.14, y1 + 0.03, K.frame); s.fineFrom(near);
}
// A roof with its ridge along the street, `run` in from the front and h up, whose other side goes down to the back wall. It overhangs by `over`.
function rlPitched(K: RlKit, y: number, run: number, h: number, over = 0.3, wall = K.b.wall) {
  const { b, F, w } = K, d = b.d, e0 = F.c0 ? -over : 0, e1 = F.c1 ? w + over : w, k = h / run, y0 = y - over * k, o = Math.min(over, F.high);
  sbSlope(F, [e0, o, y0], [e1, o, y0], [e1, -run, y + h], [e0, -run, y + h], [0, 1, 1], b.roof); sbSlope(F, [e0, -d - 0.012, y - 0.01], [e1, -d - 0.012, y - 0.01], [e1, -run, y + h], [e0, -run, y + h], [0, -1, 1], shade(b.roof, 0.95));
  sbFlat(F, e0, e1, 0, o, y0, shade(b.trim, 0.6), -1); rlFine(K.s, () => sbQ(F, e0, e1, o + 0.012, y0 - 0.1, y0 + 0.12, b.trim));
  for (const [t, q, on] of [[-0.003, -1, F.c0], [w + 0.003, 1, F.c1]] as const) {
    const c = on ? wall : shade(wall, 0.86); sbTri(F, [t, 0, y], [t, -d, y], [t, -run, y + h], [q, 0, 0], c); if (!on) continue;   // (its foot stands behind the top of the wall)
    const x = t + q * over; for (const [z, v] of [[o, y0], [-d, y]]) sbSlope(F, [t, z, v - 0.01], [x, z, v - 0.01], [x, -run, y + h - 0.01], [t, -run, y + h - 0.01], [0, 0, -1], shade(b.trim, 0.6));
  }
}
// A front gable over t0..t1, its face at `o` and its roof running `deep` back. `board` hangs carved boards from its eaves.
function rlGable(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, deep: number, roof: number, face: number | null, over: number, board: number | null) {
  const m = (t0 + t1) / 2, k = (2 * h) / (t1 - t0), O = o + over, l = over * 0.8;
  if (face !== null) sbTri(F, [t0, o, y], [t1, o, y], [m, o, y + h + 0.03], [0, 1, 0], shade(face, 0.96));
  sbTri(F, [t0, o - deep, y], [t1, o - deep, y], [m, o - deep, y + h + 0.03], [0, -1, 0], shade(face ?? roof, 0.8));
  for (const [t, d] of [[t0, -1], [t1, 1]] as const) {
    const x = t + d * l, v = y - l * k; sbSlope(F, [x, O, v], [m, O, y + h + 0.03], [m, o - deep - 0.012, y + h + 0.03], [x, o - deep - 0.012, v], [d, 0, 1], shade(roof, d < 0 ? 1.04 : 0.94));
    if (over > 0.1) sbSlope(F, [x, O, v - 0.02], [m, O, y + h - 0.01], [m, o, y + h - 0.01], [x, o, v - 0.02], [-d, 0, -1], shade(roof, 0.5));
    if (board !== null) { const f = 0.34; sbSlope(F, [x, O + 0.012, v - 0.06], [m, O + 0.012, y + h - 0.04], [m, O + 0.012, y + h - 0.04 - f], [x - d * 0.16, O + 0.012, v - 0.06 - f * 0.5], [0, 1, 0], board); }
  }
}
// Iron cresting along a roof's edge.
function rlCresting(F: SbFace, t0: number, t1: number, o: number, y: number) {
  rlFine(F.s, () => { const n = Math.max(2, Math.round((t1 - t0) / 0.8)); sbQ(F, t0, t1, o, y + 0.26, y + 0.32, SB_IRON); for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0 - 0.06) * i) / n; sbTri(F, [t - 0.05, o, y], [t + 0.11, o, y], [t + 0.03, o, y + 0.6], [0, 1, 0], SB_IRON); } });
}
// A chimney `n` back from the front, its left edge at t, with its pots. One by a street moves to the other end, or in over the roof where both are streets.
function rlChimney(K: RlKit, t: number, n: number, y0: number, y1: number, w = 0.75, l = 1.1, c = shade(K.b.wall, 0.8)) {
  if (t < 2.6 && K.F.c0) t = K.F.c1 ? 2.8 : K.w; else if (t > K.w - 2.6 - w && K.F.c1) t = K.F.c0 ? K.w - 2.8 - w : 0;
  const a = K.R.a0 + Math.max(0.02, Math.min(K.w - w - 0.02, t)), z = K.R.n0 + n; sbBlock(K.b, K.s, a, a + w, z, z + l, y0 - 0.6, y1, c);
  rlFine(K.s, () => { sbBlock(K.b, K.s, a + 0.14, a + w - 0.14, z + 0.16, z + l - 0.16, y1, y1 + 0.4, 0xa4603e); });
}
// Consoles under an eave or a cornice, from the wall out to `out` at y.
function rlBrackets(F: SbFace, y: number, h: number, out: number, n: number, c: number, t0 = 0.3, t1 = F.L - 0.3, keep: readonly number[] | null = null) {
  out = Math.min(out, y - h < SB_LOW ? F.low - 0.04 : F.high); rlFine(F.s, () => { for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / Math.max(1, n - 1); if (keep && !F.which && y - h < keep[2] && t > keep[0] - 0.12 && t < keep[1] + 0.12) continue; sbSlope(F, [t - 0.09, 0.06, y - h], [t + 0.09, 0.06, y - h], [t + 0.09, out, y], [t - 0.09, out, y], [0, 1, 0], c);
    for (const k of [-1, 1]) sbTri(F, [t + k * 0.09, 0.02, y - h], [t + k * 0.09, 0.02, y], [t + k * 0.09, out, y], [k, 0, 0], shade(c, 0.85));
  } });
}
const rlInk = (b: Building, k: number) => [b.trim, shade(b.wall, 1.22), shade(b.wall, 0.66), lerpColor(b.wall, 0xe0d3b8, 0.65)][k];

// ---- houses --------------------------------------------------------------------------------------------
// A row house under a mansard storey. By model the mansard is straight, concave or convex, has a pavilion with a roof of its own in
// its middle, or stands beside a small tower. Its dormers, bay and window heads are the builder's too.
const rlMansardRow: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [3.45, 3.25, 3]), { M, Mi, F, w, y, R, right } = K, up = b.floors - 1, top = y[up] + 0.1, form = Mi(1, 5), h = 3 + M(2) * 0.5;
  const hc = rlInk(b, [0, 3, 0, 1][Mi(3, 4)]), head = [2, 4, 3, 1][Mi(4, 4)], n = w > 6.6 ? 3 : 2, q: RlWin = { head, hc, sill: true }, low = M(5) < 0.55 ? lerpColor(b.wall, 0xd8cbb0, 0.6) : b.wall, cor = M(6) < 0.6 ? b.trim : shade(b.roof, 0.85);
  const room = rlRooms(K, 0.2, 2.1).sort((p, r) => r[1] - r[0] - p[1] + p[0])[0], bay = form !== 3 && room && b.n0 > 0.75 && M(7) < 0.6, yc = top + 0.4;   // (the walls go up behind the cornice to the roof's foot at yc)
  rlShell(K, yc, low, low === b.wall ? b.mat : "stone");
  let gone: [number, number] | null = null;   // (the stretch the bay takes, and how many storeys)
  if (bay) { const bw = Math.min(3, room[1] - room[0]), t0 = right ? room[1] - bw : room[0], lv = up > 2 && M(8) < 0.6 ? 2 : 1; rlBay(K, F, t0, t0 + bw, SB_G, y[lv] + 0.1, Math.min(0.85, b.n0 - 0.12), y.slice(0, lv).map((v) => [v + 0.75, 1.85] as const), M(9) < 0.5 ? low : b.wall, { head: 0, hc }); gone = [t0, lv]; }
  rlGroundWins(K, 0.75, 1.1, 1.85, q, gone && room);
  for (let i = 1; i < up; i++) for (let j = 0; j < n; j++) {
    const t = 0.2 + ((w - 0.4) * (j + 0.5)) / n; if (gone && i < gone[1] && (gone[0] > w / 2 ? t > gone[0] - 0.7 : t < gone[0] + 3.7)) continue;
    rlWin(K, F, t, y[i] + (gone && i === gone[1] ? 1.05 : 0.7), n === 3 ? 1.02 : 1.2, i === 1 ? 1.8 : 1.6, { ...q, head: i > 1 && head === 4 ? 1 : head });
  }
  rlSides(K, up, 1, 1.7, { hc, head: 1 }); rlDoor(K, ([1, 2, 1] as const)[Mi(10, 3)], low, M(11) < 0.5); rlArea(K, shade(low, 0.85));
  for (const k of K.fr) { const G = sbFace(b, s, R, k); rlBand(G, 0, G.L, y[1] - 0.12, y[1] + 0.06, 0.08, hc, 0, "ftu"); avCornice(G, yc, 0.72, 0.5, cor); if (M(12) < 0.7) rlBrackets(G, yc - 0.31, 0.5, 0.42, sbRound(G.L / 1.1, 4), shade(cor, 0.9)); }
  const curve = (["straight", "concave", "convex", "ess", "straight"] as const)[form], back = [1, 1.7, 1.35, 1.6, 1.15][form], y1 = rlRoof(b, s, R, yc, rlLine(curve, back, h)), dc = M(13) < 0.65 ? b.trim : shade(b.roof, 0.82), D = [0.16, 0.45, -0.02, 0.45, 0.16][form];
  const kinds: RlDormer[] = [M(14) < 0.6 ? "gable" : "flat", "arch", "oculus", "arch", "gable"], dorm = (G: SbFace, t: number, dw = 1.3, pair = 1, kind = kinds[form]) => rlDormer(K, G, t, yc + 0.16, dw, form === 2 ? 1.55 : 1.75, -D, back, kind, dc, pair);
  const tw = Math.min(2.9, w * 0.44);   // (the tower's width)
  for (const k of K.fr) if (k) { const G = sbFace(b, s, R, k), a = form === 4 && right === (k === 2) ? Math.max(0.26 * G.L, tw + 1.2) : 0.26 * G.L, e = 0.84 * G.L; for (const u of [0, 0.5, 1]) dorm(G, a + (e - a) * u); }   // (past a tower at that corner)
  if (form < 3) { if (form === 0 && M(15) < 0.5) dorm(F, w / 2, 2.5, 2, "gable"); else for (let j = 0; j < (form === 2 && n === 3 ? 3 : 2); j++) { const m = form === 2 && n === 3 ? 3 : 2; dorm(F, form === 1 ? Math.max(F.c0 ? 2.4 : 0, Math.min(w - (F.c1 ? 2.4 : 0), (w * (j + 0.5)) / m)) : (w * (j + 0.5)) / m, 1.25, 1, form === 2 && j === 1 && m === 3 ? "arch" : kinds[form]); } }
  else if (form === 3) {   // the pavilion
    const pw = Math.max(2.5, w * 0.42), t0 = (w - pw) / 2; sbQ(F, t0, t0 + pw, 0.16, yc, yc + 2.35, b.wall); for (const [t, d] of [[t0, -1], [t0 + pw, 1]]) sbWall(F, t, -back, t, 0.16, d, 0, yc, yc + 2.35, shade(b.wall, 0.86));
    rlWin(K, rlOut(F, 0.16), w / 2, yc + 0.35, 1.3, 1, { round: true, pair: 2, hc }); rlCap(F, t0, t0 + pw, 0.16, -2.6, yc + 2.35, 2.5 + M(16), M(17) < 0.5 ? RL_CAPS.dome : RL_CAPS.hip, b.roof);
    if (w - pw > 3) for (const [t, on] of [[t0 / 2, F.c0], [w - t0 / 2, F.c1]] as const) if (!on) rlDormer(K, F, t, yc + 0.3, 0.95, 1.35, -0.3, back, "oculus", dc);   // (by a corner the other slope leaves no room for one)
  } else {   // the tower
    const t0 = right ? w - tw - 0.03 : 0.03, yt = yc + 2.1 + M(16) * 0.9; rlStage(F, t0, t0 + tw, 0.05, -tw, yc, yt, b.wall, b.mat); rlWin(K, rlOut(F, 0.05), t0 + tw / 2, yc + 0.5, 1.1, yt - yc - 1.55, { round: true, hc });
    rlFine(s, () => sbQ(F, t0 + 0.01, t0 + tw - 0.01, 0.16, yt - 0.22, yt + 0.05, cor)); rlCap(F, t0 + 0.2, t0 + tw - 0.2, 0.05, -tw, yt, 2.6 + M(17) * 1.3, M(18) < 0.5 ? RL_CAPS.helm : RL_CAPS.hip, b.roof);
    dorm(F, right ? (w - tw) / 2 : tw + (w - tw) / 2, w - tw > 4 ? 2 : 1.35, w - tw > 4 ? 2 : 1);
  }
  if (form < 3 && M(19) < 0.6) rlCresting(F, F.c0 ? back : 0.1, w - (F.c1 ? back : 0.1), -back, y1);
  rlChimney(K, right === (form === 4) ? 0 : w, form === 4 ? 3.2 : back + 0.8, y1, y1 + 1.5);
};

// A rough stone or brick Romanesque house with a round-arched way in. By model it has a round corner tower, a stepped or a steep
// gable, an oriel that runs up into a spire, or an octagonal tower under a bell roof.
const rlRomanesque: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [3.8, 3.3, 3.1]), { M, Mi, F, w, y, R, right } = K, form = Mi(1, 5), up = b.floors - 1, top = y[up] + 0.15, low = b.mat === "stone" ? shade(b.wall, 0.9) : lerpColor(shade(b.wall, 0.8), 0xb09a7c, M(2) < 0.6 ? 0.6 : 0), hc = rlInk(b, [3, 2, 1][Mi(3, 3)]);
  const q: RlWin = { round: true, hc }, flat: RlWin = { head: 1, hc, sill: true }, tw = Math.min(3, w * 0.42), t0 = right ? w - tw : 0, t1 = t0 + tw, r0 = right ? 0.1 : tw + 0.2, r1 = right ? w - tw - 0.2 : w - 0.1, rn = r1 - r0 > 3.4 ? 2 : 1;
  rlShell(K, top + 0.12, low, "stone"); for (const k of K.fr) { const G = sbFace(b, s, R, k); rlCourses(K, G, SB_G, y[1] - 0.1, shade(low, 0.72)); rlBand(G, 0, G.L, y[1] - 0.12, y[1] + 0.14, 0.1, hc, 0, "ftu"); }
  for (const [a, e] of rlRooms(K)) { const L = e - a, ww = Math.min(2.3, L - 0.5); rlWin(K, F, (a + e) / 2, y[0] + 0.75, ww, Math.min(1.3, 2.35 - ww / 2 + 0.2), { ...q, pair: ww > 1.4 ? 2 : 1 }); }
  rlSides(K, up, 1.05, 1.7, flat); rlDoor(K, 2, shade(low, 1.18)); rlArea(K, shade(low, 0.85));
  const rest = (from: number, to: number, a: number, e: number, n: number) => { for (let i = from; i < to; i++) rlRow(K, F, a, e, n, y[i] + 0.75, 1.2, i === to - 1 ? 1.35 : 1.7, i === to - 1 ? q : flat); };
  const eave = () => { for (const k of K.fr) { const G = sbFace(b, s, R, k); avCornice(G, top + 0.12, 0.6, 0.3, hc); } }, dc = M(4) < 0.5 ? b.trim : shade(b.roof, 0.84);
  if (form === 0 || form === 4) {   // a tower at one end
    const r = Math.min(1.75, tw * 0.58), st = right ? F.c1 : F.c0, rf = r * 1.16, ct = right ? w - rf + (st ? 0.84 : -0.02) : rf - (st ? 0.84 : -0.02), y0 = Math.max(SB_LOW + 0.95, y[1] + 0.35), oct = form === 4, yt = top + (oct ? 2.7 : 1.7);
    rest(1, up, r0, r1, rn); eave(); const y1 = rlRoof(b, s, R, top + 0.12, rlLine("straight", 1.9, 2.8));
    rlTurret(K, F, { t: ct, o: Math.min(-0.25, F.high - rf), r, y0, y1: yt, yb: top, h: oct ? 2.9 : 3.9 + M(5), roof: oct ? [[-0.16, 0], [0.22, 0.16], [0.36, 0.5], [0.68, 0.82], [1, 1]] : [[-0.14, 0], [1, 1]], c: b.wall, mat: b.mat, seg: oct ? 6 : 8, floors: up, fh: (yt - y0 - 0.3) / up, yw: y0 + 0.05, win: SB_BRICK_WIN[oct ? 1 : 0], band: hc });
    const m = (r0 + r1) / 2; if (M(6) < 0.5) rlDormer(K, F, m, top + 0.3, Math.min(2.2, r1 - r0 - 0.4), 1.7, -0.35, 1.8, "hip", dc, 2); else { rlCrest(F, "gable", m - 1.3, m + 1.3, top + 0.1, 2.5, b.wall, hc, 0.014, b.mat); rlGable(F, m - 1.3, m + 1.3, top + 0.1, 2.35, -0.35, 1.8, b.roof, null, 0, null); rlWin(K, rlOut(F, 0.014), m, top + 0.55, 0.85, 0.65, q); }
    rlChimney(K, right ? 0 : w, 2.4, y1, y1 + 1.4);
  } else if (form === 3) {   // the oriel and its spire
    const ow = Math.min(3.1, w * 0.46), a = Math.max(0.3, Math.min(w - ow - 0.3, right ? w - ow - 0.45 : 0.45)), yo = Math.max(SB_LOW + 0.1, y[1] + 0.2), oc = M(7) < 0.5 ? shade(b.trim, 0.95) : b.wall, o = 0.8;
    for (let i = 1; i < up; i++) rlRow(K, F, ...(right ? [0.2, a - 0.1] : [a + ow + 0.1, w - 0.2]) as [number, number], w - ow > 4.2 ? 2 : 1, y[i] + 0.75, 1.1, 1.65, i === up - 1 ? q : flat);
    const y1 = rlRoof(b, s, R, top + 0.12, rlLine("straight", 2.2, 2.9)), yt = top + 1.5; eave();
    rlStage(F, a, a + ow, o, -1.6, yo, yt, oc, b.mat); sbFlat(F, a, a + ow, 0, o, yo, shade(oc, 0.5), -1); const G = rlOut(F, o); for (let i = 1; i < up; i++) rlRow(K, G, a + 0.1, a + ow - 0.1, ow > 2.6 ? 2 : 1, y[i] + 0.75, 1.1, 1.65, { hc: hc, frame: K.frame }); rlRow(K, G, a + 0.2, a + ow - 0.2, 3, top + 0.1, 0.62, 0.75, q);
    rlFine(s, () => { for (const v of [yo, y[1] + 0.02 > yo + 0.3 ? y[1] : yo + 0.02, yt - 0.25]) sbQ(F, a - 0.06, a + ow + 0.06, o + 0.06, v, v + 0.25, hc); }); rlCap(F, a, a + ow, o, -1.6, yt, 3.6 + M(8), RL_CAPS.helm, b.roof);
    rlDormer(K, F, right ? (a + 0) / 2 : (a + ow + w) / 2, top + 0.4, 1.3, 1.5, -0.4, 1.7, "gable", dc); rlChimney(K, right ? 0 : w, 2.8, y1, y1 + 1.4);
  } else {   // the gable: stepped and over the whole front, or steep and over most of it
    const step = form === 1, g0 = step ? 0.02 : right ? w * 0.34 : 0.02, g1 = step ? w - 0.02 : right ? w - 0.02 : w * 0.66, gh = step ? 3.7 + M(9) * 0.8 : Math.min(5.6, (g1 - g0) * 1.1), m = (g0 + g1) / 2;
    if (step) rest(1, up, 0.25, w - 0.25, w > 7.4 ? 3 : 2); else for (let i = 1; i < up; i++) { rlRow(K, F, g0 + 0.2, g1 - 0.2, 2, y[i] + 0.75, 1.2, 1.7, flat); if (w - g1 + g0 > 1.5) rlRow(K, F, right ? 0.1 : g1, right ? g0 : w - 0.1, 1, y[i] + 0.75, 0.9, 1.7, flat); }
    rlRoof(b, s, R, top, rlLine("straight", 2.6, 3)); if (!step) eave();
    if (step) { rlCrest(F, "step", g0, g1, top, gh, b.wall, hc, 0.014, b.mat); rlGable(F, g0 + 0.3, g1 - 0.3, top, gh - 0.55, -0.35, 4, b.roof, null, 0, null); }
    else { sbQ(F, g0, g1, 0.012, top - 0.6, top + 0.02, b.wall); rlCrest(F, "gable", g0, g1, top, gh, b.wall, hc, 0.014, b.mat); rlGable(F, g0, g1, top, gh - 0.1, -0.35, 4, b.roof, null, 0, null); rlDormer(K, F, right ? g0 / 2 : (g1 + w) / 2, top + 0.35, 1.15, 1.4, -0.35, 1.5, "hip", dc); }
    const G = rlOut(F, 0.014); if (M(10) < 0.5) rlRow(K, G, m - 1.45, m + 1.45, 3, top + 0.55, 0.62, step ? 1.05 : 0.9, q); else rlWin(K, G, m, top + 0.55, 1.7, 0.75, { ...q, pair: 2 });
    rlFine(s, () => { if (gh > 3.4) rlDisc(G, m, top + gh * (step ? 0.8 : 0.62), 0.27, 0.03, RL_PANE); sbQ(G, step ? g0 : g0 + 0.5, step ? g1 : g1 - 0.5, 0.012, top + 0.12, top + 0.3, hc); }); rlChimney(K, right ? 0 : w, 3.2, top + 2.9, top + 4.7);
  }
};

// A house of a railway company's terrace: plain brick with one idea to a model, which a whole front of them repeats. It is a gable over
// each house, a long porch roof, a tall arch round its windows, dormers in a steep roof, or a gabled wing at one side.
const rlPorterRow: SbDraw = (b, _g, s, rnd) => {
  const form = sbModel(b).Mi(1, 5), K = rlStart(b, s, rnd, [form === 1 ? 3.6 : 3.3, form === 2 ? 3.3 : 3]), { M, Mi, F, w, y, right } = K, top = y[2] - (form === 3 ? 0.5 : 0), two = [lerpColor(b.wall, 0xe4d6b8, 0.7), shade(b.wall, 0.62), b.trim][Mi(3, 3)], q: RlWin = { head: [3, 1, 3, 0][Mi(4, 4)], hc: two, sill: true }, ww = M(5) < 0.5 ? 1.05 : 1.3;
  const band = M(6) < 0.5, steep = 2.9 + M(7) * 0.5, up = y[1] + (form === 1 ? 1 : 0.75), board = M(8) < 0.5 ? b.trim : shade(b.accent, 1.1);
  rlShell(K, top + (form === 2 ? 0.45 : 0)); const room = rlRooms(K)[0]; for (const k of K.fr) { const G = sbFace(b, s, K.R, k); rlFine(s, () => { rlSplit(K, G, SB_G, SB_G + 0.55, (a, e, u, v) => sbQ(G, a, e, 0.012, u, v, shade(b.wall, 0.7))); if (band) for (const v of [y[1] - 0.05, y[1] + 0.32]) sbQ(G, 0.012, G.L - 0.012, 0.012, v, v + 0.2, two); }); }
  rlGroundWins(K, 0.8, form === 2 ? 1.6 : 1.5, 1.55, { ...q, pair: 2 }); if (!room) rlFine(s, () => sbQ(F, 0.3, 0.6, 0.02, y[0] + 1, y[0] + 2, RL_PANE)); rlSides(K, 2, 1, 1.4, q); rlDoor(K, 0, shade(two, 0.95), form !== 1); rlArea(K, shade(b.wall, 0.8));
  if (form === 0) {   // a gable over each house, with its window in it
    rlPitched(K, top - 0.3, 3.4, steep + 0.5); const gw = w * 0.74, m = w / 2; sbQ(F, m - gw / 2, m + gw / 2, 0.02, top - 0.9, top + 0.3, b.wall); rlGable(F, m - gw / 2, m + gw / 2, top + 0.3, Math.min(gw * 0.62, steep - 0.15), 0.02, 3.4, b.roof, b.wall, 0.34, board);
    rlRow(K, rlOut(F, 0.02), m - 1.4, m + 1.4, 2, up + 0.15, ww, 1.55, q); rlFine(s, () => rlDisc(rlOut(F, 0.02), m, top + gw * 0.22, 0.3, 0.02, two));
  } else if (form === 1) {   // one porch roof the length of the terrace
    rlRow(K, F, 0.2, w - 0.2, 2, up, ww, 1.4, q); const v = Math.max(SB_LOW + 0.03, K.keep[2] + 0.02), out = Math.min(F.high - 0.03, 1.35), yw = v + 0.62;
    sbSlope(F, [0.012, out, v], [w - 0.012, out, v], [w - 0.012, 0.02, yw], [0.012, 0.02, yw], [0, 1, 1], b.roof); sbFlat(F, 0.012, w - 0.012, 0.02, out, v, shade(b.trim, 0.6), -1);
    sbQ(F, 0.012, w - 0.012, out + 0.012, v, v + 0.14, board); rlFine(s, () => { for (const [t, k] of [[0.02, -1], [w - 0.02, 1]] as const) sbTri(F, [t, 0, v], [t, out, v], [t, 0, yw], [k, 0, 0], shade(board, 0.8)); });
    if (b.n0 > 1.05) rlFine(s, () => { const o = Math.min(out, b.n0) - 0.12; for (const t of [0.12, w / 2, w - 0.12]) if (t < K.keep[0] - 0.1 || t > K.keep[1] + 0.1) sbBlock(b, s, F.a + t - 0.07, F.a + t + 0.07, b.n0 - o - 0.07, b.n0 - o + 0.07, SB_G, v, board); }); else rlBrackets(F, v, 0.7, out - 0.1, 3, board, 0.16, w - 0.16, K.keep);
    rlPitched(K, top, 3.2, 2.7); rlFine(s, () => sbQ(F, 0.012, w - 0.012, 0.014, top - 0.75, top - 0.5, two));
  } else if (form === 2) {   // a tall arch in the brick round the upper windows, on piers the houses share
    const p = 0.42, sp = y[1] + 1.35, rx = w / 2 - p, ry = Math.min(1.35, rx * 0.55), yt = top + 0.05, o = 0.13; rlSkin(F, y[1] + 0.55, yt, shade(b.wall, 0.86), b.mat, 0.012, p, w - p);
    const P = (i: number): SbP3 => [w / 2 - Math.cos(Math.PI * i / 6) * rx, o, sp + Math.sin(Math.PI * i / 6) * ry]; for (let i = 0; i < 6; i++) { const a = P(i), e = P(i + 1); sbSlope(F, a, e, [e[0], o, yt], [a[0], o, yt], [0, 1, 0], b.wall); rlFine(s, () => sbSlope(F, [a[0], o + 0.012, a[2]], [e[0], o + 0.012, e[2]], [w / 2 + (e[0] - w / 2) * 1.12, o + 0.012, e[2] + 0.24], [w / 2 + (a[0] - w / 2) * 1.12, o + 0.012, a[2] + 0.24], [0, 1, 0], two)); }
    for (const [a, e] of [[0.012, p], [w - p, w - 0.012]]) { const y0 = a > 1 ? (e - 0.4 > K.keep[1] ? SB_G : K.keep[2]) : p + 0.02 < K.keep[0] ? SB_G : K.keep[2]; sbQ(F, a, e, o, y0, yt, b.wall); rlFine(s, () => { sbWall(F, a > 1 ? a : e, 0, a > 1 ? a : e, o, a > 1 ? -1 : 1, 0, y0, sp, shade(b.wall, 0.8)); sbQ(F, a, e, o + 0.012, sp - 0.2, sp, two); }); }
    rlRow(K, rlOut(F, 0.012), p + 0.25, w - p - 0.25, 2, y[1] + 0.7, 1.15, 1.5, { hc: two, sill: true }); avCornice(F, yt + 0.4, 0.45, 0.3, two); rlPitched({ ...K, F: { ...F, c0: false, c1: false } }, yt + 0.4, 3, 2.5, 0.2); for (const k of K.fr) if (k) avCornice(sbFace(b, s, K.R, k), yt + 0.4, 0.45, 0.25, two);
  } else if (form === 3) {   // a steep roof that comes down low, and dormers that stand on the wall
    const h = steep + 0.9; rlPitched(K, top, 2.7, h, 0.24); for (const t of w > 5.4 ? [0.27, 0.73] : [0.5]) rlDormer(K, F, w * t, top - 0.35, w > 5.4 ? 1.65 : 2.6, 1.75, 0.02, 2, (["gable", "hip", "gable", "flat"] as const)[Mi(9, 4)], M(10) < 0.5 ? b.trim : b.wall, w > 5.4 ? 1 : 2);
  } else {   // a wing of the front stands forward at one side, under a gable of its own
    const gw = w * 0.5, t0 = right ? w - gw - 0.34 : 0.34, t1 = t0 + gw, o = 0.14, v = Math.max(K.keep[2], y[1] + 0.55); rlRow(K, F, right ? 0.12 : t1, right ? t0 : w - 0.12, 1, up, ww, 1.4, q); rlPitched(K, top, 3, steep);
    sbQ(F, t0, t1, o, v, top + 0.2, b.wall); rlFine(s, () => { for (const [t, d] of [[t0, -1], [t1, 1]]) sbWall(F, t, 0, t, o, d, 0, v, top + 0.2, shade(b.wall, 0.8)); sbQ(F, t0, t1, o + 0.012, v, v + 0.16, two); }); rlWin(K, rlOut(F, o), (t0 + t1) / 2, up + 0.1, Math.min(1.7, gw - 0.6), 1.7, { ...q, pair: 2 }); rlGable(F, t0, t1, top + 0.2, gw * 0.72, o, 3, b.roof, b.wall, 0.38, board);
  }
  rlChimney(K, M(11) < 0.5 ? 0 : w, 2.2, top + 1, top + (form === 3 ? 4.7 : 4), 0.85, 0.9);
};

// ---- lodgings and flats ----------------------------------------------------------------------------------
// A ground floor of piers and openings (sbBase). From afar it is a sheet close behind them with its windows or a band of its glass.
function rlBase(b: Building, F: SbFace, Q: SbBase) {
  const o = -Q.rec - 0.035, k = Q.fill(0, 2, 0), glass = k === "shop" ? sbShopGlass(b.shop) : k === "oldshop" ? sbOldShop(b.shop) : k === "window" ? null : SB_TWO, e0 = Math.max(Q.pier + 0.05, F.c0 ? -o : 0), e1 = F.L - Math.max(Q.pier + 0.05, F.c1 ? -o : 0), C = F.which ? null : entryCut(b), y = SB_G + Q.head;
  for (const [p, q] of C && C.d > Q.rec ? [[e0, C.a0 - F.a - 0.04], [C.a1 - F.a + 0.04, e1]] : [[e0, e1]]) { if (q - p < 0.4) continue; if (glass) sbQ(F, p, q, o, y, Q.y1 - 0.02, Q.c); else sbTiled(F, p, q, o, SB_G, Q.y1 - SB_G - 0.02, 1, sbVar(FACADE.VICT_SASH, 2), Q.c, sbRound((q - p) / Q.pitch, 1)); if (glass) for (let i = 0, n = sbRound((q - p) / 5, 1); i < n; i++) sbPic(F, p + ((q - p) * i) / n, p + ((q - p) * (i + 1)) / n, o, SB_G, y, glass, 0xffffff, i); }
  rlFine(F.s, () => sbBase(b, F, Q));
}
// The ground floor of a block, its body included: shops, or windows between piers.
function rlFoot(K: RlKit, y1: number, c: number, mat: Material, pitch = 3, arch = false) {
  const { b, s, M } = K, shop = b.shop > 0, rec = shop ? 0.28 : 0.12, old = b.year < 1946, E = K.E, head = shop ? 3.35 : Math.max(3, y1 - SB_G - 0.85); sbGround(b, s, K.R, SB_G, y1, b.wall, K.fr, rec + 0.06, FACADE.BRICK);
  for (const q of K.fr) { const F = sbFace(b, s, K.R, q); rlBase(b, F, { y1, head: Math.min(head, y1 - SB_G - 0.5), pitch: shop ? 3.6 : pitch, pier: arch && !shop ? 0.75 : 0.42, rec, c, mat, arch: arch && !shop, sign: shop, entry: old ? (shop ? "plain" : M(70) < 0.5 || (E && E.look === 6) ? "stone" : "arch") : "plain", fill: () => (shop ? (old && M(71) < 0.6 ? "oldshop" : "shop") : old && !arch ? "window" : "tall") }); rlBand(F, 0, F.L, y1 - 0.14, y1 + 0.1, 0.14, b.trim, 0, "ftu"); }
}
// An iron or timber gallery along t0..t1 at the floor y: its deck, rail and balusters.
function rlGallery(F: SbFace, t0: number, t1: number, y: number, out: number, c: number, timber: boolean, posts: number, high: number) {
  out = Math.min(out, F.high, F.c0 || F.c1 ? 0.84 : 9); sbBar(F, t0, t1, y - 0.16, y + 0.06, out, c, 0, "f"); rlFine(F.s, () => sbBar(F, t0, t1, y - 0.16, y + 0.06, out, shade(c, 0.9), 0, "etu")); const a = t0 < 0.02 ? (F.c0 ? -out : 0.02) : t0, e = t1 > F.L - 0.02 ? (F.c1 ? F.L + out : F.L - 0.02) : t1, o = out - 0.03;
  // (A gallery with posts is seen from behind past its open ends, so its rail and posts have backs.)
  const back = (t0: number, t1: number, q: number, y0: number, y1: number) => { if (high) rlFine(F.s, () => sbWall(F, t0, q, t1, q, 0, -1, y0, y1, shade(c, 0.8))); };
  if (timber) { sbQ(F, a, e, o, y + 0.3, y + 0.92, shade(c, 0.86)); back(a, e, o, y + 0.3, y + 0.92); } back(a, e, o + 0.012, y + 0.92, y + 1.02); rlFine(F.s, () => { sbQ(F, a, e, o + 0.012, y + 0.92, y + 1.02, c); if (!timber) { sbQ(F, a, e, o, y + 0.46, y + 0.52, c); const n = Math.round((e - a) / 1.3); for (let i = 0; i <= n; i++) sbQ(F, a + ((e - a - 0.05) * i) / n, a + ((e - a - 0.05) * i) / n + 0.05, o, y + 0.06, y + 0.92, c); } });
  const p = timber ? 0.16 : 0.1; if (high) for (let i = 0; i <= posts; i++) { const t = a + ((e - a - p) * i) / posts; sbQ(F, t, t + p, o + 0.02, y, y + high, c); back(t, t + p, o + 0.02, y, y + high); if (timber) rlFine(F.s, () => { for (const k of [-1, 1]) if ((k < 0 ? i : posts - i) > 0) sbTri(F, [t + p / 2, o + 0.01, y + high], [t + p / 2 + k * 0.6, o + 0.01, y + high], [t + p / 2, o + 0.01, y + high - 0.6], [0, 1, 0], c); }); }
}
// Lodgings for train crews: brick with many small windows. By model it has iron galleries under a hip roof, timber ones between two
// gabled ends, a porch under a mansard with a stair tower, or a loggia of timber under deep eaves.
const rlBoarding: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [4]), { M, Mi, F, w, R, fr } = K, form = Mi(1, 4), fh = 2.95 + M(2) * 0.15, y1 = Math.max(SB_G + (b.shop ? 4.15 : 3.85), (K.E?.top ?? 0) + 0.75), roofed = form === 2 ? 1 : 0, up = b.floors - 1 - roofed, top = y1 + up * fh, wood = shade([b.trim, b.accent, b.trim][Mi(3, 3)], 1), two = lerpColor(b.wall, 0xe0d0b0, 0.6), hc = M(4) < 0.5 ? two : shade(b.wall, 0.66);
  rlFoot(K, y1, M(5) < 0.5 ? shade(b.wall, 0.8) : lerpColor(b.wall, 0xcdbd9c, 0.55), b.mat, 2.5); const yw = top + (form === 0 ? 0.3 : form === 2 ? 0.45 : 0); sbBody(b, s, R, y1, yw, b.wall, fr, 0.06, FACADE.BRICK, up); const n = Math.max(3, Math.round(w / 1.95)), W: RlWin = { head: [3, 1, 0][Mi(6, 3)], hc, sill: true }, lofts = form === 1 && w > 8.4, ew = lofts ? Math.min(3.6, w * 0.3) : 0;
  for (const k of fr) { const G = sbFace(b, s, R, k); rlSkin(G, y1, yw, b.wall, b.mat); rlEnds(b, G, y1, yw, b.wall); if (k) sbColumns(b, G, 0.4, G.L - 0.4, sbRound(G.L / 2.4, 3), 0.02, y1, fh, up, SB_BRICK_WIN[0], b.wall, rnd); if (M(7) < 0.5) rlFine(s, () => { for (let f = 1; f < up; f++) sbQ(G, 0.012, G.L - 0.012, 0.014, y1 + fh * f - 0.12, y1 + fh * f + 0.08, hc); }); }
  for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) { if (form === 2 && Math.abs((w * (i + 0.5)) / n - w / 2) < 1.75) continue; rlWin(K, F, 0.25 + ((w - 0.5) * (i + 0.5)) / n, y1 + fh * f + (form < 2 ? 0.45 : 0.8), 0.86, form < 2 ? 2 : 1.55, form < 2 ? { head: 0, hc } : W); }
  if (form === 0) {   // iron galleries across the whole front, under the eaves of a hip
    const out = Math.min(F.high - 0.07, fr.length > 1 ? 0.78 : 1.25), p = Math.max(2, Math.round(w / 3)), h = 3 + M(8) * 0.8; for (let f = 0; f < up; f++) rlGallery(F, 0, w, y1 + fh * f + 0.2, out, M(9) < 0.6 ? SB_IRON : wood, false, p, fh - (f < up - 1 ? 0.16 : 0.42));
    for (const k of fr) if (k) for (let f = 0; f < up; f++) { const G = sbFace(b, s, R, k); rlGallery(G, 0.03, G.L, y1 + fh * f + 0.2, out, M(9) < 0.6 ? SB_IRON : wood, false, Math.round(G.L / 3.5), f < up - 1 ? fh - 0.16 : 0); }   // (nothing roofs a side's top gallery, so it has no posts)
    const e: RlLine = [[-out - 0.06, -0.55], [0.35, 0.25], [2.6, h]]; for (const k of fr) if (k) avCornice(sbFace(b, s, R, k), top + 0.02, 0.4, 0.3, wood);
    const a0 = F.c0 ? -out - 0.02 : 0.012, a1 = F.c1 ? w + out + 0.02 : w - 0.012; sbSlope(F, [a0, out + 0.06, top - 0.12], [a1, out + 0.06, top - 0.12], [w - 0.012, 0, top + 0.3], [0.012, 0, top + 0.3], [0, 1, 1], b.roof); sbSlope(F, [a0, out + 0.06, top - 0.13], [a1, out + 0.06, top - 0.13], [w - 0.012, 0, top + 0.29], [0.012, 0, top + 0.29], [0, 0, -1], shade(wood, 0.6)); const yr = rlRoof(b, s, R, top + 0.3, [[0, 0], [e[2][0], h]]);
    for (const t of w > 11 ? [0.25, 0.5, 0.75] : [0.3, 0.7]) rlDormer(K, F, w * t, top + 0.75, 1.25, 1.35, -0.55, 2, "hip", wood); rlChimney(K, w * 0.12, 3.2, yr, yr + 1.6); rlChimney(K, w * 0.88 - 0.75, 3.2, yr, yr + 1.6);
  } else if (form === 1) {   // gabled ends with timber galleries between them
    const o = 0.32; rlRoof(b, s, R, top, rlLine("straight", 2.6, 3)); avCornice(F, top + 0.1, 0.4, 0.3, wood);
    if (lofts) for (const [t0, t1] of [[0, ew], [w - ew, w]]) {
      const a = t0 + 0.03, e = t1 - 0.03, G = rlOut(F, o); rlStage(F, a, e, o, 0, y1 + 0.12, top + 0.3, b.wall, b.mat); sbFlat(F, a, e, 0, o, y1 + 0.12, shade(b.wall, 0.5), -1); for (let f = 0; f < up; f++) rlRow(K, G, a, e, 2, y1 + fh * f + 0.85, 0.82, 1.5, W); rlWin(K, G, (a + e) / 2, top + 0.7, 0.9, 1, { round: true, hc }); rlGable(F, a, e, top + 0.3, ew * 0.85, o, 3.4, b.roof, b.wall, 0.02, wood);
    }
    for (let f = 0; f < up; f++) rlGallery(F, ew + 0.02, w - ew - 0.02, y1 + fh * f + 0.2, Math.min(1.15, F.high), wood, true, Math.max(2, Math.round((w - 2 * ew) / 2.2)), fh - (f < up - 1 ? 0.16 : 0.42)); sbSlope(F, [ew + 0.03, Math.min(1.2, F.high), top - 0.12], [w - ew - 0.03, Math.min(1.2, F.high), top - 0.12], [w - ew - 0.03, 0, top + 0.3], [ew + 0.03, 0, top + 0.3], [0, 1, 1], b.roof); sbSlope(F, [ew + 0.03, Math.min(1.2, F.high), top - 0.13], [w - ew - 0.03, Math.min(1.2, F.high), top - 0.13], [w - ew - 0.03, 0, top + 0.29], [ew + 0.03, 0, top + 0.29], [0, 0, -1], shade(wood, 0.6));
    rlDormer(K, F, w / 2, top + 0.5, 1.6, 1.5, -0.4, 2, "gable", wood, 1);
  } else if (form === 2) {   // a stair tower through a mansard, and a porch the length of the front
    const yc = top + 0.45, tw = 3, t0 = w / 2 - tw / 2, o = 0.3, yt = yc + 4.2 + M(10) * 0.6; for (const k of fr) avCornice(sbFace(b, s, R, k), yc, 0.65, 0.45, b.trim); const yr = rlRoof(b, s, R, yc, rlLine(M(11) < 0.5 ? "concave" : "straight", 1.4, 3.1)); const m = Math.max(1, Math.round((w - tw) / 4.4));
    for (const [a, e] of [[0.2, t0], [t0 + tw, w - 0.2]]) for (let i = 0; i < m; i++) { const t = a + ((e - a) * (i + 0.5)) / m; if (!(F.c0 && t < 2.1) && !(F.c1 && t > w - 2.1)) rlDormer(K, F, t, yc + 0.2, 1.2, 1.55, -0.3, 1.4, "arch", b.trim); }   // (none in the slope's corner)
    rlStage(F, t0, t0 + tw, o, -2.4, y1 + 0.12, yt, b.wall, b.mat); sbFlat(F, t0, t0 + tw, 0, o, y1 + 0.12, shade(b.wall, 0.5), -1); const G = rlOut(F, o); for (let f = 0; f <= up; f++) rlWin(K, G, w / 2, y1 + fh * f + (f < up ? 1 : 1.35), 1.5, f < up ? 1.45 : 1.6, { pair: 2, hc, head: f < up ? 1 : 0, round: f === up });
    rlFine(s, () => sbQ(F, t0 - 0.05, t0 + tw + 0.05, o + 0.08, yt - 0.3, yt, b.trim)); rlCap(F, t0, t0 + tw, o, -2.4, yt, M(12) < 0.5 ? 3.6 : 2.3, RL_CAPS[M(12) < 0.5 ? "helm" : "dome"], b.roof); rlChimney(K, 0.4, 2, yr, yr + 1.5);
  } else {   // the top storey behind a timber loggia, under eaves on brackets
    const out = Math.min(F.high - 0.1, fr.length > 1 ? 0.76 : 1.15), h = 2.5 + M(8), yl = top - fh + 0.12; rlGallery(F, 0, w, yl, out, wood, true, Math.max(3, Math.round(w / 2.4)), fh - 0.3); rlBrackets(F, yl - 0.16, 0.8, out - 0.1, Math.max(3, Math.round(w / 2.4)) + 1, wood);
    sbQ(F, 0.02, w - 0.02, 0.012, yl, top - 0.1, shade(wood, 0.8)); for (let i = 0; i < n; i++) sbPic(F, 0.25 + ((w - 0.5) * (i + 0.5)) / n - 0.43, 0.25 + ((w - 0.5) * (i + 0.5)) / n + 0.43, 0.05, yl + 0.3, yl + 2.2, RL_FRENCH[i % 2], 0xffffff, i, 7);
    const yr = rlRoof(b, s, R, top - 0.02, [[-out - 0.08, 0], [2.4, h]]); for (const k of fr) { const G = sbFace(b, s, R, k); sbFlat(G, k ? 0 : fr.includes(1) ? -out : 0.012, k ? G.L : fr.includes(2) ? w + out : w - 0.012, 0, out + 0.07, top - 0.01, shade(wood, 0.6), -1); }
    rlStage(F, w / 2 - 1.1, w / 2 + 1.1, -3, -5.2, yr - 0.1, yr + 1.5, wood, "wood"); rlCap(F, w / 2 - 1.1, w / 2 + 1.1, -3, -5.2, yr + 1.5, 1.5, RL_CAPS.pyramid, b.roof); rlChimney(K, 0.5, 3.2, yr, yr + 1.5);
  }
};

// Flats in the Paris manner: a limestone foot, two or more storeys of tall windows and iron balconies, and a mansard of two storeys.
// By model a round end of the front carries a dome, pavilions stand at both ends, columns of bays run up into the roof, or a long
// roof has only its two rows of dormers. A street corner is always rounded under a dome where the model has one.
const rlFrenchFlats: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [4.4]), { M, Mi, F: F0, w, R, fr, right } = K, form = (["dome", "ends", "bays", "long"] as const)[Mi(1, 4)], fh = 3.15 + M(2) * 0.2, y1 = Math.max(SB_G + 4.4, (K.E?.top ?? 0) + 0.8), up = b.floors - 3, top = y1 + up * fh, stone = b.mat === "stone" ? shade(b.wall, 1.05) : lerpColor(b.trim, 0xd8cbb0, 0.75), yc = top + 0.45;
  const n = Math.max(3, Math.round(w / (2.5 + M(3) * 0.4))), sn = (L: number) => Math.max(3, Math.round(L / 3)), hc = M(4) < 0.7 ? stone : b.trim, h1 = 2.9, h2 = 2.5, dc = M(5) < 0.6 ? stone : shade(b.roof, 0.84), curve: RlLine = M(6) < 0.4 ? [[0, 0], [0.1, 1.4], [0.55, h1], [2.1, h1 + h2 - 0.3], [3, h1 + h2]] : [[0, 0], [0.75, h1], [2.7, h1 + h2]];
  rlFoot(K, y1, stone, "stone", 2.9, M(15) < 0.6); sbBody(b, s, R, y1, yc, b.wall, fr, 0.06, FACADE.PUNCHED, up); const yr = rlRoof(b, s, R, yc, curve), domes = form === "dome" ? (fr.length > 1 ? fr.slice(1).map((k) => k === 2) : w > 17 && M(7) < 0.6 ? [false, true] : [right]) : fr.length > 1 && form !== "ends" ? fr.slice(1).map((k) => k === 2) : [], dr = Math.min(2.5, w * 0.19);
  // How far a dome's round tower takes up the front, and the side beside it: its centre is `dx` in from the front's end and `dn` back.
  const dn = -Math.min(-0.35, F0.high - dr * 1.1), dx = (st: boolean) => dr * 1.1 - (st ? 0.84 : -0.02), take = (st: boolean) => dx(st) + Math.sqrt(dr * dr - dn * dn), side = domes.length ? dn + Math.sqrt(dr * dr - dx(true) ** 2) : 0;
  const wide = 1.15, french: RlWin = { crops: RL_FRENCH, head: [2, 4, 3][Mi(8, 3)], hc, frame: M(9) < 0.5 ? 0xe9e0cc : b.trim };
  for (const k of fr) {
    const F = sbFace(b, s, R, k), L = F.L, e0 = !k && domes.includes(false) ? take(F0.c0) : 0, e1 = L - (!k && domes.includes(true) ? take(F0.c1) : 0), m = k ? sn(L - side) : Math.max(2, Math.round(((e1 - e0) * n) / w)), p = (e1 - e0) / m, ends = !k && form === "ends" && L > 9 ? Math.min(4.4, L * 0.27) : 0;
    let at = Array.from({ length: m }, (_, i) => e0 + p * (i + 0.5)); if (ends) { at = at.filter((t) => t > ends && t < L - ends); at = at.map((_, i) => ends + ((L - 2 * ends) * (i + 0.5)) / at.length); }   // (evenly between the pavilions)
    rlSkin(F, y1, yc, b.wall, b.mat); if (k) sbColumns(b, F, side, L, m, 0.02, y1, fh, up, SB_SMOOTH_WIN[0], b.wall, rnd); else {
      const c = form === "bays" ? Math.max(1, Math.round((e1 - e0) / 6.5)) : 0, bw = Math.min(3.2, (e1 - e0) / Math.max(1, c) - 1.8), P = (e1 - e0) / Math.max(1, c), inBay = (t: number) => c > 0 && Math.abs(((t - e0) % P) - P / 2) < bw / 2 + 0.5;
      if (c) { for (let i = 0; i < c; i++) { const t = e0 + P * (i + 0.5), o = Math.min(0.78, F.high - 0.05); rlBay(K, F, t - bw / 2, t + bw / 2, y1 + 0.14, yc + 0.2, o, [], stone, { hc }, 0.05, { y: y1 + 0.16, fh, floors: up, win: SB_SMOOTH_WIN[0] }); rlStage(F, t - bw / 2 + 0.35, t + bw / 2 - 0.35, o - 0.35, -1.2, yc + 0.2, yc + 2.4, stone, "stone"); rlWin(K, rlOut(F, o - 0.35), t, yc + 0.6, 1.3, 1.35, { pair: 2, crops: RL_FRENCH }); rlCap(F, t - bw / 2 + 0.35, t + bw / 2 - 0.35, o - 0.35, -2.2, yc + 2.4, 2.3, M(10) < 0.5 ? RL_CAPS.dome : RL_CAPS.helm, b.roof); }
        for (let i = 0; i <= c; i++) { const a = i ? e0 + P * i - (P - bw) / 2 : e0, e = i < c ? e0 + P * i + (P - bw) / 2 : e1; if (e - a > 1.7) sbStrip(F, (a + e) / 2 - 0.78, (a + e) / 2 + 0.78, 0.02, y1, fh, up, ...RL_TALL, b.wall, i); } }
      else { for (const t of at) rlWin(K, F, t, y1 + 0.45, wide, 2.25, french); at.forEach((t, i) => { if (up > 1) sbStrip(F, t - 0.78, t + 0.78, 0.02, y1 + fh, fh, up - 1, ...(M(11) < 0.5 ? RL_TALL : RL_CASED), b.wall, i); }); }
      const O = Math.min(0.6, F.high - 0.05), g0 = e0 ? e0 - 0.6 : 0, g1 = e1 < L ? e1 + 0.6 : L; if (!c) { rlFine(s, () => { for (let i = 0; i < 4; i++) for (const v of [y1 + 0.35 + i * 0.6]) if (b.mat === "brick") { sbQ(F, 0.015, 0.5, 0.014, v, v + 0.4, stone); sbQ(F, L - 0.5, L - 0.015, 0.014, v, v + 0.4, stone); } }); rlGallery(F, g0, g1, y1 + 0.2, O, SB_IRON, false, 1, 0); if (up > 2) rlGallery(F, g0, g1, y1 + fh * (up - 1) + 0.2, O, SB_IRON, false, 1, 0); }
      for (const t of at) if (!inBay(t)) rlDormer(K, F, t, yc + 0.12, 1.45, 1.95, 0.01, 0.9, M(12) < 0.5 ? "arch" : "gable", dc);
      const top2 = at.filter((t, i) => i % 3 === (at.length % 3 === 2 ? 0 : 1) && !(e0 && t < 2.3 * dr + 0.5) && !(e1 < L && t > L - 2.3 * dr - 0.5)); for (const t of top2) rlDormer(K, F, t, yc + h1 + 0.25, 0.95, 0.95, -1.05, 1.1, "oculus", dc);
      if (ends) for (const [a, e] of [[0.03, ends], [L - ends, L - 0.03]]) { const o = 0.28, G = rlOut(F, o), y2 = yc + 2.9; rlStage(F, a, e, o, -2.4, y1 + 0.14, y2, stone, "stone"); sbFlat(F, a, e, 0, o, y1 + 0.14, shade(stone, 0.6), -1); for (let f = 0; f <= up; f++) rlRow(K, G, a, e, ends > 3 ? 2 : 1, y1 + fh * f + (f < up ? 0.55 : 0.85), wide, f < up ? 2.05 : 1.55, { ...french, round: f === up }); rlFine(s, () => { sbQ(F, a, e, o + 0.12, top + 0.05, yc, stone); sbQ(F, a, e, o + 0.12, y2 - 0.3, y2, stone); }); rlCap(F, a + 0.3, e - 0.3, o, -2.6, y2, Math.min(3.6 + M(13), ends * 0.95 + 0.4), M(14) < 0.6 ? RL_CAPS.dome : RL_CAPS.hip, b.roof); }
    }
    if (k && form !== "bays") rlGallery(F, side ? side - 0.5 : 0.03, L, y1 + 0.2, Math.min(0.6, F.high - 0.05), SB_IRON, false, 1, 0);
    if (k) for (let i = form === "ends" ? 1 : 0; i < 4; i++) rlDormer(K, F, side + ((L - side) * (i + 0.5)) / 4, yc + 0.12, 1.4, 1.95, -0.12, 0.8, "arch", dc);
    avCornice(F, yc, 0.6, 0.55, stone);
  }
  for (const rt of domes) {   // the round corner or end, and its dome
    const r = dr, x = dx(rt ? F0.c1 : F0.c0), yt = yc + 3.5; rlTurret(K, F0, { t: rt ? w - x : x, o: -dn, r, y0: Math.max(SB_LOW + 0.9, y1 + 0.12), y1: yt, yb: yc, h: r * 1.85, roof: [[-0.1, 0], [0.02, 0.36], [0.3, 0.74], [0.74, 0.97], [1, 1.14]], c: stone, mat: "stone", seg: 8, floors: up + 1, fh: (yt - y1 - 0.35) / (up + 1), yw: y1 + 0.2, win: SB_SMOOTH_WIN[0], band: hc });
  }
  for (const t of w > 15 ? [0.2, 0.5, 0.8] : [0.5]) rlChimney(K, w * t, 4, yr, yr + 1.5, 1.5, 0.8);
};

// Brick flats round a garden under steep roofs: a range along the back of the lot, and wings from it to the pavement. By the door's place and the
// model the garden lies between two wings behind a gatehouse, on both sides of a middle wing, in two parts between three wings, or beside one wing.
const rlGardenCourt: SbDraw = (b, g, s, rnd) => {
  const K = rlStart(b, s, rnd, [3.6]), { M, Mi, R, w, fr, E } = K, D = b.door - b.a0, gw = (E ? E.keep[1] - b.door : 1.3) + 0.3, fh = 2.95 + M(1) * 0.15, y1 = SB_G + Math.max(3.65, (E?.top ?? 0) + 0.92), up = b.floors - 2, top = y1 + up * fh, cd = Math.min(b.d - 7, 4.5 + M(2) * 3.5), stone = lerpColor(b.trim, 0xd8cbb0, 0.7);
  const mid = Math.abs(D - w / 2) < w * 0.12 && w > 13.5, form = !mid ? "side" : w >= 25 && M(3) < 0.4 ? "three" : M(3) < 0.45 && w > 15 ? "middle" : "gate", ends = (["gable", "hip", "curve", "mansard"] as const)[Mi(4, 4)], h = 3.5 + M(5) * 0.7, win = SB_BRICK_WIN[[0, 4, 1, 3][Mi(6, 4)]], two = M(7) < 0.6 ? stone : shade(b.wall, 0.7);
  const ww = Math.max(4, w * (0.27 + M(8) * 0.06)), mw = Math.max(5.4, 2 * gw + 0.4, w * 0.3), left = D < w / 2, sw = Math.max(gw * 2, Math.min(w - 4.5, w * 0.5, (left ? D : w - D) + gw + 1 + M(9) * 2)), wings: [number, number][] = form === "gate" ? [[0, ww], [w - ww, w]] : form === "three" ? [[0, w * 0.2], [D - mw / 2, D + mw / 2], [w * 0.8, w]] : form === "middle" ? [[D - mw / 2, D + mw / 2]] : w > 19 ? [left ? [0, sw] : [0, w * 0.26], left ? [w * 0.74, w] : [w - sw, w]] : [left ? [0, sw] : [w - sw, w]];
  const Z: SbRect = { ...R, n0: R.n0 + cd }, wall = (F: SbFace, t0: number, t1: number, from: number, k: SbWin = win) => { rlSkin(F, from, top, b.wall, b.mat, 0, t0, t1); const n = Math.max(1, Math.round((t1 - t0) / (k[3] > 2.5 ? 3.6 : 2.7))); const m = s.mark(); sbColumns(b, F, t0, t1, n, 0.02, y1, fh, up, k, b.wall, rnd); if (F.which === 3 && F.dn) s.fineFrom(m); if (from < y1 - 0.1) sbTiled(F, t0 + 0.01, t1 - 0.01, 0.014, SB_G, y1 - SB_G, 1, FACADE.VICT_SASH, b.wall, n, 3); };
  const trims = (F: SbFace, t0: number, t1: number, foot: boolean) => { rlFine(s, () => { if (foot) sbQ(F, t0 + 0.01, t1 - 0.01, 0.026, SB_G, SB_G + 0.7, stone); sbQ(F, t0 + 0.01, t1 - 0.01, 0.032, y1 - 0.04, y1 + 0.16, two); sbQ(F, t0 + 0.01, t1 - 0.01, 0.1, top - 0.2, top + 0.06, stone); }); };
  sbBody(b, s, Z, SB_G, top, b.wall, fr, 0.06, FACADE.PUNCHED, b.floors - 1); const yr = rlRoof(b, s, Z, top, rlLine("straight", 2.6, h), fr), ZF = { ...sbFace(b, s, Z, 0), which: 3 };
  let at = 0; for (const [t0, t1] of [...wings, [w, w]]) {   // the garden's back wall, between the wings
    if (t0 - at > 1) { wall(ZF, at, t0, SB_G); trims(ZF, at, t0, true); const n = Math.max(1, Math.round((t0 - at) / 3.6)); for (let i = 0; i < n; i++) rlDormer(K, ZF, at + ((t0 - at) * (i + 0.5)) / n, top + 0.25, 1.35, 1.5, -0.3, 1.7, ends === "hip" ? "hip" : "gable", stone); } at = t1;
  }
  for (const k of fr) if (k) { const F = sbFace(b, s, R, k), edge = wings.some(([t0, t1]) => (k === 1 ? t0 < 0.1 : t1 > w - 0.1)) ? 0 : cd; wall(F, edge, F.L, SB_G); trims(F, edge, F.L, true); }
  wings.forEach(([t0, t1], i) => {
    const P: SbRect = { ...R, a0: R.a0 + t0, a1: R.a0 + t1, n1: R.n0 + cd }, l = t0 > 0.1, r = t1 < w - 0.1, skins = [0, ...(l || fr.includes(1) ? [1] : []), ...(r || fr.includes(2) ? [2] : [])], own = D > t0 && D < t1, W = t1 - t0, F: SbFace = { ...sbFace(b, s, P, 0), c0: l || fr.includes(1), c1: r || fr.includes(2) }, m = W / 2;
    if (own) sbGround(b, s, P, SB_G, y1, b.wall, skins, 0.06); sbBody(b, s, P, own ? y1 : SB_G, top, b.wall, skins);
    for (const q of skins) if (q && (q === 1 ? l : r)) { const G = { ...sbFace(b, s, P, q), which: 3 }; wall(G, 0, G.L, SB_G, SB_BRICK_WIN[0]); trims(G, 0, G.L, true); }
    if (own) { sbCutWall(b, F, 0, W, SB_G, y1, b.wall, b.mat); for (const [a, e] of [[0.3, E ? E.keep[0] - F.a - 0.1 : D - t0 - 1.2], [E ? E.keep[1] - F.a + 0.1 : D - t0 + 1.2, W - 0.3]]) if (e - a > 1.1) rlWin(K, F, (a + e) / 2, SB_G + 1, Math.min(1.2, e - a - 0.3), 1.6, { hc: two, sill: true }); if (E) rlEntry(b, s, { head: M(10) < 0.6 ? 2 : 1, headC: stone, stone, wall: shade(b.wall, 0.75) }); else sbEntry(b, { ...F, which: 0 }, D - t0, "arch", y1); wall(F, 0, W, y1); trims(F, 0, W, false); }
    else if (W > 5 && M(11) < 0.55 && b.n0 > 0.3) { wall(F, 0, W, SB_G, SB_BRICK_WIN[0]); trims(F, 0, W, true); const y0 = Math.max(SB_LOW + 0.05, y1 + 0.1), o = 0.68; rlStage(F, m - 1.5, m + 1.5, o, 0, y0, top + 0.05, stone, "stone"); sbFlat(F, m - 1.5, m + 1.5, 0, o, y0, shade(stone, 0.6), -1); sbStrip(rlOut(F, o), m - 1.3, m + 1.3, 0.02, y1, fh, up, SB_BRICK_WIN[3][0], 14, 114, stone, K.cell); sbSlope(F, [m - 1.6, o + 0.1, top + 0.05], [m + 1.6, o + 0.1, top + 0.05], [m + 1.6, 0.02, top + 0.45], [m - 1.6, 0.02, top + 0.45], [0, 1, 1], b.roof); }
    else { wall(F, 0, W, SB_G); trims(F, 0, W, true); }
    const roofR: SbRect = { ...P, n1: P.n1 + 2.6 }, open = skins;
    if (ends === "gable" || ends === "curve") {   // the wing's gable to the street
      const gh = Math.min(W * 0.62, h + 1.6) * (ends === "curve" ? 1.02 : 1); rlCrest(F, ends, 0.02, W - 0.02, top, gh, b.wall, stone, 0.012, b.mat); const q = ends === "curve" ? 0.4 : 0.02; rlGable(F, q, W - q, top, gh - (ends === "curve" ? 0.5 : 0.1), -0.36, cd + 2.2, b.roof, null, 0.02, null); for (const [u, v] of [[0, q + 0.06], [W - q - 0.06, W]]) sbFlat(F, u, v, -cd, -0.06, top + 0.005, shade(b.roof, 0.9)); const slim = W < 5.2; rlWin(K, rlOut(F, 0.012), m, top + (slim ? 0.3 : 0.6), slim ? 0.9 : 1.5, slim ? 0.95 : 1.05, { round: true, pair: 2, hc: stone });
    } else { rlRoof({ ...b, flank: [open.includes(1) ? "street" : "party", open.includes(2) ? "street" : "party"] }, s, roofR, top, ends === "hip" ? rlLine("straight", Math.min(2.6, W * 0.4), h + 0.5) : rlLine("concave", Math.min(2, W * 0.34), h + 0.4), open); rlDormer(K, F, m, top + 0.25, W > 6 ? 2.3 : 1.4, 1.6, -0.3, 1.8, ends === "hip" ? "hip" : "arch", stone, W > 6 ? 2 : 1); }
    if (i === 0 || M(12) < 0.6) { const x = i ? t1 - 1.2 : t0 + 0.3, u = x < 2.6 && fr.includes(1) ? (fr.includes(2) ? 2.8 : w - 0.9) : x > w - 3.5 && fr.includes(2) ? (fr.includes(1) ? w - 3.7 : 0) : x, n = wings.some(([a, z]) => u >= a - 0.1 && u + 0.9 < z + 0.1) ? cd * 0.55 : cd + 0.6; rlChimney(K, i ? t1 - 1.2 : t0 + 0.3, n, top + 0.5, top + h + 2, 0.9, 1.5); }
  });
  rlChimney(K, w * 0.5 - 0.7, cd + 3.4, yr, yr + 1.7, 1.4, 0.9);
  // The garden: grass, paths, a wall along the pavement, and the gatehouse where the door is in it.
  at = 0; for (const [t0, t1] of [...wings, [w, w]]) {
    if (t0 - at > 1) {
      const gate = D > at && D < t0, back = gate ? Math.min(cd - 0.5, 2.6) : 0.02, a = rlGround4(b, at, t0, back, cd), m = gate ? D : (at + t0) / 2, p = rlGround4(b, m - 0.8, m + 0.8, back, cd); g.boxTop((a[0] + a[1]) / 2, SB_G + 0.01, (a[2] + a[3]) / 2, a[1] - a[0], 0.02, a[3] - a[2], 0x5f8a4a); g.boxTop((p[0] + p[1]) / 2, SB_G + 0.03, (p[2] + p[3]) / 2, p[1] - p[0], 0.02, p[3] - p[2], 0xb9a48c);
      const [l, r] = gate ? [Math.max(at, D - gw), Math.min(t0, D + gw)] : [m, m], full = gate && M(13) < 0.5, x0 = full ? at + 0.01 : l, x1 = full ? t0 - 0.01 : r;
      for (const [u, v] of [[at, x0], [x1, t0]]) if (v - u > 0.4) { const G = sbFace(b, s, R, 0); sbQ(G, u, v, -0.02, SB_G, SB_G + 1, b.wall); rlFine(s, () => { sbWall(G, u, -0.32, v, -0.32, 0, -1, SB_G, SB_G + 1, shade(b.wall, 0.8)); sbBlock(b, s, R.a0 + u, R.a0 + v, R.n0, R.n0 + 0.36, SB_G + 1, SB_G + 1.12, stone); }); }
      for (const [u, d] of [[at + (t0 - at) * 0.22, 0.6], [at + (t0 - at) * 0.8, 0.5]]) if (Math.abs(u - m) > 1.3 && cd > 4) { const q = rlGround4(b, u, u, cd * d, cd * d); const tall = 3.2 + M(14) * 1.6; s.cone(q[0], SB_G + tall / 2, q[2], 0.85, tall, 0x3f6b3a, 5); }
      if (gate) {
        const L: SbRect = { a0: R.a0 + x0, a1: R.a0 + x1, n0: R.n0, n1: R.n0 + Math.min(cd - 0.5, 2.6) }, F: SbFace = { ...sbFace(b, s, L, 0), c0: true, c1: true }, W = x1 - x0, tall = !full && M(15) < 0.5, yg = Math.max(SB_G + 3.7, (E?.top ?? 0) + 1.1) + (tall ? 2.6 : 0), dg = L.n1 - L.n0; sbGround(b, s, L, SB_G, yg, b.wall, [0], 0.06);
        sbCutWall(b, F, 0, W, SB_G, yg, b.wall, b.mat); if (E) rlEntry(b, s, { head: 2, headC: stone, stone, wall: shade(b.wall, 0.75) }); else sbEntry(b, { ...F, which: 0 }, D - x0, "arch", yg);
        if (full) for (const [a, e] of [[0.3, D - x0 - gw], [D - x0 + gw, W - 0.3]]) if (e - a > 1) rlRow(K, F, a, e, Math.max(1, Math.round((e - a) / 1.9)), SB_G + 1, 1, 1.3, { round: true, hc: stone }); if (tall) rlWin(K, F, D - x0, yg - 2, 1.5, 0.85, { round: true, pair: 2, hc: stone });
        rlFine(s, () => sbQ(F, 0.01, W - 0.01, 0.03, yg - 0.2, yg, stone)); if (tall) rlCap(F, 0, W, 0, -dg, yg, 2.8, RL_CAPS.pyramid, b.roof); else if (full) { rlCap(F, 0, W, 0, -dg, yg, 1.9, [[-0.04, 0], [0.86, 1]], b.roof); rlGable(F, D - x0 - 1.5, D - x0 + 1.5, yg, 1.9, 0.012, 1.4, b.roof, b.wall, 0.14, stone); } else rlGable(F, 0, W, yg, W * 0.55, 0, dg, b.roof, b.wall, 0.16, stone);
      }
    } at = t1;
  }
};
// The world's x0, x1, z0 and z1 of t0..t1 along a lot's front and n0..n1 in from it.
function rlGround4(b: Building, t0: number, t1: number, n0: number, n1: number): [number, number, number, number] {
  const r = frontRect(b.side, b.a0 + t0, b.a0 + t1, b.n0 + n0, b.n0 + n1); return [r.x0, r.x1, r.z0, r.z1];
}

// A calm house of the years since 1985, whose upper part the Cinder Law's heirs want in copper or zinc. By model that is a row of
// sawteeth, one gable or two, a barrel or two, or a leaning front with box windows through it.
const rlZinc: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [3.8]), { M, Mi, R, w, F: F0, fr } = K, form = (["saw", "gable", "barrel", "fold"] as const)[Mi(1, 4)], fh = 3.15, y1 = Math.max(SB_G + (b.shop ? 4.1 : 3.7), (K.E?.top ?? 0) + 0.75), up = b.floors - 2, top = y1 + up * fh, metal = 0x33383c, zinc = b.roof, m = Math.max(2, Math.round(w / 3)), pat = Mi(2, 3), deep = b.d;
  rlFoot(K, y1, M(3) < 0.5 ? b.wall : lerpColor(b.wall, 0xd8cdb8, 0.7), b.mat, 3.2); if (up) sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up);
  const pane = (F: SbFace, t0: number, t1: number, y: number, yt: number, i: number, k: SbCrop = t1 - t0 > 1.5 ? SB_TWO : SB_GLASS) => { rlFine(s, () => sbQ(F, t0 - 0.09, t1 + 0.09, 0.026, y - 0.09, yt + 0.09, metal)); sbPic(F, t0, t1, 0.04, y, yt, k, 0xffffff, K.cell + i, Math.floor(y / 3)); }, seams = (F: SbFace, t0: number, t1: number, y0: number, h: (t: number) => number) => rlFine(s, () => { for (let t = t0 + 0.45; t < t1 - 0.2; t += 0.62) sbQ(F, t, t + 0.05, 0.012, y0, h(t), shade(zinc, 0.8)); });
  for (const k of fr) { const F = sbFace(b, s, R, k), n = k ? sbRound(F.L / 4, 2) : m, p = F.L / n; rlSkin(F, y1, top, b.wall, b.mat); for (let f = 0; f < up; f++) { for (let i = 0; i < n; i++) { const y = y1 + fh * f, wide = pat === 0 ? p - 0.9 : pat === 1 ? Math.min(1.35, p - 0.8) : (i + f) % 2 ? p - 0.8 : 1.15, t = p * (i + 0.5); pane(F, t - wide / 2, t + wide / 2, y + (pat === 1 ? 0.35 : 0.75), y + fh - 0.45, i + f * 5); if (pat === 1 && !k) rlFine(s, () => { sbBar(F, t - wide / 2 - 0.1, t + wide / 2 + 0.1, y + 1.2, y + 1.27, 0.12, metal, 0, "f"); sbQ(F, t - wide / 2, t + wide / 2, 0.1, y + 0.7, y + 0.75, metal); }); } } }
  if (form === "fold") {   // the leaning front
    const h = 3.7, lean = 1.05, yt = rlRoof(b, s, R, top, [[-0.06, 0], [-0.06, 0.3], [lean, h]]), dn = w > 8 ? 2 : 1, off = M(4) < 0.5; for (const k of fr) { const F = sbFace(b, s, R, k); if (!k || F.L > 6) rlFine(s, () => { for (let t = 0.6; t < F.L - 0.5; t += 0.7) {
      const u = Math.min(1, F.c0 ? t / lean : 1, F.c1 ? (F.L - t - 0.05) / lean : 1), o = 0.075 - (lean + 0.059) * u, y = top + 0.3 + (yt - top - 0.3) * u;   // (by a corner a seam ends at the hip)
      sbSlope(F, [t, 0.075, top + 0.3], [t + 0.05, 0.075, top + 0.3], [t + 0.05, o, y], [t, o, y], [0, 1, 0.3], shade(zinc, 0.8));
    } }); }
    for (let i = 0; i < dn; i++) { const dw = dn > 1 ? (i === (off ? 0 : 1) ? w * 0.42 : w * 0.24) : w * 0.52, m0 = F0.c0 ? 1.05 : 0.7, m1 = F0.c1 ? 1.05 : 0.7, t = (dn > 1 ? !i : off) ? m0 + dw / 2 : w - m1 - dw / 2, o = 0.3, y0 = top + 0.45, yd = top + (i ? 2.9 : 3.2); rlStage(F0, t - dw / 2, t + dw / 2, o, -1.3, y0, yd, shade(zinc, 0.72), "metal"); sbFlat(F0, t - dw / 2, t + dw / 2, 0, o, y0, metal, -1); sbSlope(F0, [t - dw / 2, o, yd], [t + dw / 2, o, yd], [t + dw / 2, -1.3, yd + 0.05], [t - dw / 2, -1.3, yd + 0.05], [0, 0, 1], zinc); pane(rlOut(F0, o), t - dw / 2 + 0.16, t + dw / 2 - 0.16, y0 + 0.16, yd - 0.16, i + 20); }
    for (const k of fr) if (k) { const F = sbFace(b, s, R, k); rlDormer(K, F, F.L * 0.5, top + 0.4, 3, 2, 0.1, 1.2, "flat", shade(zinc, 0.72), 2); } rlPlant(K, yt);
    return;
  }
  // The others are one folded sheet: an outline along the front, carried straight back over the house.
  const c = form === "gable" ? (w > 8.6 || M(5) < 0.25 ? 2 : 1) : form === "barrel" ? (w > 9 ? 2 : 1) : w > 9 ? 3 : 2, p = w / c, ye = top + (form === "barrel" ? 1.5 : 1.3), rise = form === "gable" ? Math.min(4.2, p * (0.52 + M(6) * 0.16)) : form === "barrel" ? Math.min(2.6, p * 0.42) : 1.9 + M(6) * 0.5, flip = M(7) < 0.5, line: [number, number][] = [];
  for (let i = 0; i < c; i++) { const a = p * i, e = p * (i + 1); if (form === "gable") line.push([a, ye], [a + p * (c === 1 ? [0.5, 0.34, 0.66][Mi(8, 3)] : 0.5), ye + rise], [e, ye]); else if (form === "saw") line.push(...((flip ? [[a, ye + rise], [e, ye]] : [[a, ye], [e, ye + rise]]) as [number, number][])); else for (let j = 0; j <= 8; j++) line.push([a + (p * (1 - Math.cos((Math.PI * j) / 8))) / 2, ye + Math.sin((Math.PI * j) / 8) * rise]); }
  const o = 0.12, F = rlOut(F0, o), hAt = (t: number) => { for (let i = 0; i + 1 < line.length; i++) { const [a, u] = line[i], [e, v] = line[i + 1]; if (t >= a && t <= e && e - a > 0.01) return u + ((v - u) * (t - a)) / (e - a); } return ye; }, high = Math.min(...line.map((q) => q[1]));
  sbBody(b, s, R, top, high, zinc, fr, 0.06, FACADE.BLANK); sbQ(F0, 0.012, w - 0.012, o, top - 0.05, high, zinc); sbFlat(F0, 0.012, w - 0.012, 0, o, top - 0.05, metal, -1);
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, u] = line[i], [e, v] = line[i + 1], t0 = a < 0.02 ? 0 : a, t1 = e > w - 0.02 ? w : e, up2 = [(u - v) || 0, 0, Math.abs(e - a) + 0.01] as const, col = shade(zinc, form === "barrel" ? 1.08 - 0.03 * (i % 9) : i % 2 ? 0.92 : 1.06);
    if (e - a < 0.01) { if (Math.abs(u - v) > 0.1) { sbWall(F0, a, -deep, a, o, v > u ? -1 : 1, 0, Math.min(u, v), Math.max(u, v), shade(zinc, 0.7)); } continue; }
    if (Math.max(u, v) > high + 0.01) for (const [n, d, k] of [[o, 1, 0.97], [-deep, -1, 0.85]] as const) sbSlope(F0, [t0, n, high], [t1, n, high], [t1, n, v], [t0, n, u], [0, d, 0], shade(zinc, k));
    sbSlope(F0, [t0, o + 0.05, u], [t1, o + 0.05, v], [t1, -deep - 0.012, v], [t0, -deep - 0.012, u], up2, col); rlFine(s, () => sbSlope(F0, [t0, o + 0.05, u], [t1, o + 0.05, v], [t1, o + 0.05, v - 0.2], [t0, o + 0.05, u - 0.2], [0, 1, 0], shade(zinc, 0.7)));
  }
  if (form === "saw") for (const [t, d] of [[-0.003, -1], [w + 0.003, 1]] as const) { const h = d < 0 ? line[0][1] : line[line.length - 1][1]; if (h > high + 0.1) sbWall(F0, t, -deep, t, o, d, 0, high, h, shade(zinc, 0.8)); }
  for (const k of fr) if (k) { const G = sbFace(b, s, R, k); sbQ(G, 0, G.L, 0, top, high, zinc); const n = sbRound(G.L / 4, 2); for (let i = 0; i < n; i++) pane(G, (G.L * (i + 0.5)) / n - 1, (G.L * (i + 0.5)) / n + 1, top + 0.25, high - 0.15, i + 30, SB_TWO); }
  seams(F, 0, w, top + 0.05, (t) => hAt(t) - 0.2);
  for (let i = 0; i < c; i++) {
    const t = p * (i + 0.5);
    if (form === "saw") { const a = p * i + 0.4, e = p * (i + 1) - 0.4, [u, v] = [hAt(a) - 0.45, hAt(e) - 0.45], y = top + 0.45, G = rlOut(F, 0.026); rlFine(s, () => sbSlope(F, [a - 0.09, 0.026, y - 0.09], [e + 0.09, 0.026, y - 0.09], [e + 0.09, 0.026, v + 0.09], [a - 0.09, 0.026, u + 0.09], [0, 1, 0], metal)); const l = Math.min(u, v); sbPic(G, a, e, 0.014, y, l, e - a > 2.2 ? SB_TWO : SB_GLASS, 0xffffff, i + 40); sbTri(G, [a, 0.014, l], [e, 0.014, l], [u > v ? a : e, 0.014, Math.max(u, v)], [0, 1, 0], RL_PANE); }
    else if (form === "barrel") { const r = p * 0.36, y = top + 0.4; pane(F, t - r, t + r, y, ye + 0.15, i + 40, SB_TWO); rlFan(F, t, ye + 0.2, r, rise * 0.68, 0.04, RL_PANE, 6); rlFine(s, () => sbQ(F, t - 0.04, t + 0.04, 0.054, y, ye + rise * 0.8, metal)); }
    else { const x = c === 1 ? line[1][0] : t, half = Math.min(1.5, p * 0.26); pane(F, x - half, x + half, top + 0.4, ye + 0.45, i + 40); if (M(9) < 0.6) { const h2 = rise * 0.42; sbTri(F, [x - half, 0.03, ye + 0.6], [x + half, 0.03, ye + 0.6], [x, 0.03, ye + 0.6 + h2], [0, 1, 0], RL_PANE); } }
  }
};
// The flat top of a house with a stack of plant on it.
function rlPlant(K: RlKit, y: number) { rlFine(K.s, () => sbBlock(K.b, K.s, K.R.a0 + K.w * 0.3, K.R.a0 + K.w * 0.3 + 1.6, K.R.n0 + 4, K.R.n0 + 5.6, y, y + 1, 0x8d9296)); }

// ---- cottages ------------------------------------------------------------------------------------------
// The oldest houses by the line, of brick or boards. By model the gable faces the street, stands beside a porch, rises in the
// middle of the eaves, or gives way to a hip on deep bracketed eaves with a lookout on it.
const rlCottage: SbDraw = (b, _g, s, rnd) => {
  const K = rlStart(b, s, rnd, [3.05, 2.8]), { M, Mi, F, w, y, R, right } = K; if (b.floors < 2) y[1] = Math.max(y[1], K.keep[2] + 0.85, SB_LOW - 0.1);
  const form = (["front", "wing", "cross", "hip"] as const)[Mi(1, 4)], two = b.floors > 1, top = y[b.floors] - (two ? 0.35 : 0) + (form === "hip" ? 0.35 : 0) + 0, wood = b.mat === "wood" || b.mat === "shingle", board = M(2) < 0.7 ? b.trim : shade(b.accent, 1.15), hc = wood ? b.trim : lerpColor(b.wall, 0xe4d6b8, 0.7), q: RlWin = { head: [4, 3, 1][Mi(3, 3)], hc, sill: true }, tall = M(4) < 0.5, k = 1.05 + M(5) * 0.25;
  rlShell(K, top); const boards = (G: SbFace, t0: number, t1: number, y0: number, y1: number) => { if (wood) sbQ(G, t0, t1, 0.005, y0, y1, b.wall, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4); };
  for (const j of K.fr) { const G = sbFace(b, s, R, j); boards(G, 0.012, G.L - 0.012, SB_G, top); rlFine(s, () => rlSplit(K, G, SB_G, SB_G + 0.35, (a, e, u, v) => sbQ(G, a, e, 0.022, u, v, 0x9a8f7e))); } rlSides(K, b.floors, 0.95, 1.35, { ...q, head: 0 });
  const wins = (a: number, e: number, n: number, i: number) => rlRow(K, F, a, e, n, y[i] + 0.75, 1, i ? 1.25 : 1.5, q); rlGroundWins(K, 0.72, tall ? 0.95 : 1.4, 1.55, { ...q, pair: tall ? 1 : 2 }); rlDoor(K, 0, 0xb5a78e, form !== "hip"); rlArea(K, 0xa89c88);
  if (form === "front") {   // the whole front under one gable
    const gh = (w / 2) * k; rlGable(F, 0.012, w - 0.012, top, gh, 0.004, b.d + 0.008, b.roof, b.wall, 0.02, null); const O = Math.min(0.5, top < SB_LOW + 0.3 ? F.low - 0.03 : F.high); for (const d of [-1, 1]) { const m = w / 2, x = d < 0 ? 0.014 : w - 0.014, v = (o: number): [SbP3, SbP3] => [[x, o, top], [m, o, top + gh + 0.03]]; sbSlope(F, ...v(0.02), ...(v(O).reverse() as [SbP3, SbP3]), [d, 0, 1], b.roof); const [a, e] = v(O + 0.012), f = 0.36; sbSlope(F, a, e, [e[0], e[1], e[2] - f], [a[0], a[1], a[2] - f * 0.6], [0, 1, 0], board); sbSlope(F, a, e, [e[0], e[1], e[2] - f], [a[0], a[1], a[2] - f * 0.6], [0, -1, 0], shade(board, 0.8)); sbSlope(F, ...v(0.01), ...(v(O).reverse() as [SbP3, SbP3]), [-d, 0, -1], shade(b.roof, 0.5)); rlFine(s, () => { for (let i = 1; i < 6; i++) { const u = i / 6, t = a[0] + (e[0] - a[0]) * u, h = a[2] + (e[2] - a[2]) * u - f * (0.6 + 0.4 * u); sbTri(F, [t - 0.2, O + 0.012, h + 0.04], [t + 0.2, O + 0.012, h + 0.04], [t, O + 0.012, h - 0.24], [0, 1, 0], board); } }); }
    if (two) wins(0.3, w - 0.3, w > 6.8 ? 3 : 2, 1); rlRow(K, rlOut(F, 0.006), w / 2 - 1.1, w / 2 + 1.1, M(6) < 0.5 ? 1 : 2, top + 0.45, 0.95, 1.2, { ...q, round: M(7) < 0.5 }); rlFine(s, () => { sbSlope(F, [w / 2 - 0.9, O + 0.01, top + gh - 0.9 * k], [w / 2 + 0.9, O + 0.01, top + gh - 0.9 * k], [w / 2 + 0.76, O + 0.01, top + gh - 0.76 * k], [w / 2 - 0.76, O + 0.01, top + gh - 0.76 * k], [0, 1, 0], board); for (const g of [1, -1]) { const y = top + gh, u = [w / 2 - 0.06, w / 2 + 0.06]; if (g > 0) sbQ(F, u[0], u[1], O + 0.024, y - 1.2, y + 0.7, board); else sbWall(F, u[0], O + 0.024, u[1], O + 0.024, 0, -1, y - 1.2, y + 0.7, shade(board, 0.8)); } });
    rlChimney(K, right ? 0.1 : w - 0.85, 3, top + 0.4, top + gh + 0.9);
  } else if (form === "wing") {   // a gabled wing at one side, and eaves over a porch beside it
    const gw = Math.max(2.7, w * 0.46), t0 = right ? w - gw - 0.37 : 0.37, t1 = t0 + gw, gh = Math.min((gw / 2) * (k + 0.35), 2.9), o = 0.1, O = Math.min(0.42, top < SB_LOW + 0.9 ? F.low - o - 0.03 : 1); rlPitched(K, top, 3.1, 3); sbQ(F, t0, t1, o, Math.max(K.keep[2], y[1] - 0.1), top, b.wall); boards(rlOut(F, o), t0, t1, Math.max(K.keep[2], y[1] - 0.1), top); rlGable(F, t0, t1, top, gh, o, 3, b.roof, b.wall, O, board); rlFine(s, () => { const m = (t0 + t1) / 2; sbQ(F, m - 0.05, m + 0.05, o + O + 0.02, top + gh - 0.9, top + gh + 0.6, board); });
    const G = rlOut(F, o); if (two) { rlRow(K, G, t0, t1, gw > 3.3 ? 2 : 1, y[1] + 0.75, 1, 1.25, q); const [a, e] = right ? [0.1, t0] : [t1, w - 0.1]; rlRow(K, F, a, e, e - a > 3.4 ? 2 : 1, y[1] + 0.75, 0.95, 1.2, q); } rlWin(K, G, (t0 + t1) / 2, top + 0.35, 0.8, gh * 0.3, { ...q, round: true });
    const [a, e] = right ? [0.05, t0 - 0.05] : [t1 + 0.05, w - 0.05], v = Math.max(SB_LOW + 0.03, K.keep[2]), out = Math.min(1.2, F.high); if (two) { sbSlope(F, [a, out, v], [e, out, v], [e, 0.02, v + 0.45], [a, 0.02, v + 0.45], [0, 1, 1], b.roof); sbBar(F, a, e, v, v + 0.14, out + 0.01, board, out - 0.05, "f"); rlBrackets(F, v, 0.55, out - 0.15, 3, board, a + 0.12, e - 0.12, K.keep); }
    rlChimney(K, right ? 0.05 : w - 0.8, 2.6, top + 1.6, top + 4.3);
  } else if (form === "cross") {   // a sharp gable in the middle of long eaves
    const gw = Math.min(w * 0.5, 3.6), m = w / 2, gh = Math.min((gw / 2) * (k + 0.6), 2.95); rlPitched(K, top, 3.2, 3.4, top < SB_LOW + 0.5 ? Math.min(0.38, F.low - 0.04) : 0.38); sbQ(F, m - gw / 2, m + gw / 2, 0.012, Math.max(K.keep[2], top - 0.8), top + 0.35, b.wall); rlGable(F, m - gw / 2, m + gw / 2, top + 0.35, gh, 0.012, 3, b.roof, b.wall, top < SB_LOW + 1 ? Math.min(0.46, F.low - 0.06) : 0.46, board); if (two) wins(0.25, w - 0.25, 3, 1);
    rlWin(K, rlOut(F, 0.012), m, top + (two ? 0.75 : 0.1), 0.95, two ? 1 : 1.4, { ...q, round: true }); rlFine(s, () => sbQ(F, m - 0.05, m + 0.05, 0.51, top + gh - 0.4, top + gh + 1, board)); rlBrackets(F, top - 0.36, 0.4, 0.34, 6, board, 0.3, w - 0.3, K.keep); rlChimney(K, 0.05, 2.8, top + 1.6, top + 4.6); if (w > 7) rlChimney(K, w - 0.8, 2.8, top + 1.6, top + 4.6);
  } else {   // a hip on deep eaves, and the lookout
    const O = Math.min(top - 0.15 < SB_LOW ? F.low - 0.05 : F.high - 0.02, 0.84), yr = rlRoof(b, s, R, top - 0.02, [[-O, 0], [Math.min(2.4, w * 0.33), 2.2 + M(8) * 0.5]]); for (const j of K.fr) { const G = sbFace(b, s, R, j); sbFlat(G, j ? 0 : K.fr.includes(1) ? -O : 0.012, j ? G.L : K.fr.includes(2) ? w + O : w - 0.012, 0, O, top - 0.03, shade(board, 0.7), -1); rlFine(s, () => sbQ(G, j ? 0 : 0.012, G.L - 0.012, O + 0.012, top - 0.12, top + 0.1, board)); rlBrackets(G, top - 0.05, 0.75, O - 0.12, Math.max(3, Math.round(G.L / 1.5)) + 1, board, 0.3, G.L - 0.3, K.keep); }
    if (two) wins(0.25, w - 0.25, w > 6.8 ? 3 : 2, 1); const lw = Math.min(2.4, w * 0.32), L = rlOut(F, -2.7); rlStage(F, w / 2 - lw / 2, w / 2 + lw / 2, -2.7, -2.7 - lw, yr - 0.5, yr + 1.35, board, "wood"); sbPic(L, w / 2 - lw / 2 + 0.15, w / 2 + lw / 2 - 0.15, 0.03, yr + 0.35, yr + 1.15, SB_TWO, 0xffffff, 3); rlCap(F, w / 2 - lw / 2, w / 2 + lw / 2, -2.7, -2.7 - lw, yr + 1.35, 1.2, [[-0.22, 0], [1, 1]], b.roof); rlChimney(K, right ? 0.3 : w - 1.05, 3, yr - 1, yr + 1.4);
  }
};

const RL_TYPES: Record<string, BuildingType> = {
  mansardrow: { draw: rlMansardRow, years: [1864, 1894], width: [5.6, 8], depth: [10, 14.6], floors: [3, 4], mats: ["brick", "stone"], done: [],
    entries: [{ e: [ENTRY.stoop, 2, 3, 0.4], w: 4 }, { e: [ENTRY.stoop, 5, 4, 0.4], w: 3 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 3 }, { e: [ENTRY.stoop, 3, 1, 0.4], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.8], w: 1.5, y: [1876, 1894] }, { e: [ENTRY.stoop, 5, 6, 0.4], w: 1 }, { e: [ENTRY.side, 2, 6], w: 0.3, y: [1876, 1894] }] },
  romanesquehouse: { draw: rlRomanesque, years: [1884, 1904], width: [6, 9.5], depth: [10, 14.6], floors: [3, 4], mats: ["stone", "brick"], done: [], mid: true,
    entries: [{ e: [ENTRY.recess, 2, 1, 0.9], w: 4 }, { e: [ENTRY.recess, 5, 1, 1], w: 3 }, { e: [ENTRY.recess, 2, 2, 1.1], w: 2 }, { e: [ENTRY.stoop, 5, 3, 0.5], w: 2 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }] },
  porterrow: { draw: rlPorterRow, years: [1868, 1905], width: [4.8, 6.6], depth: [9, 12], floors: [2, 2], mats: ["brick"], done: [],
    entries: [{ e: [ENTRY.stoop, 3, 1, 0.35], w: 4 }, { e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.35], w: 2 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 1 }] },
  boardinghouse: { draw: rlBoarding, years: [1876, 1914], width: [8, 15], depth: [11, 15], floors: [3, 5], mats: ["brick"], shop: "may", done: ["awning", "bricked"], mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.stoop, 5, 2, 0.4], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 1 }] },
  frenchflats: { draw: rlFrenchFlats, years: [1888, 1916], width: [10, 24], depth: [12, 18], floors: [5, 7], mats: ["stone", "brick"], shop: "may", done: ["awning"], mid: true,
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.recess, 5, 1, 0.9], w: 3 }, { e: [ENTRY.stoop, 5, 1, 0.4], w: 2 }, { e: [ENTRY.flush, 6], w: 1 }, { e: [ENTRY.recess, 5, 0, 1.1], w: 1.5 }] },
  gardencourt: { draw: rlGardenCourt, years: [1914, 1938], width: [14, 32], depth: [14.5, 21], floors: [4, 6], mats: ["brick"], done: [], mid: true,
    entries: [{ e: [ENTRY.recess, 5, 0, 0.9], w: 3 }, { e: [ENTRY.recess, 5, 1, 1], w: 2 }, { e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.stoop, 5, 1, 0.4], w: 2 }, { e: [ENTRY.recess, 2, 0, 0.8], w: 1 }] },
  zincinfill: { draw: rlZinc, years: [1988, 2023], width: [5.6, 14], depth: [10, 16], floors: [3, 5], mats: ["brick", "stone"], shop: "may", done: ["awning"], mid: true,
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 1.5 }] },
  signalcottage: { draw: rlCottage, years: [1862, 1890], width: [5.6, 9], depth: [8, 11], floors: [1, 2], mats: ["brick", "wood"], done: [], mid: true,
    entries: [{ e: [ENTRY.stoop, 0, 1, 0.4], w: 4 }, { e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.stoop, 3, 2, 0.4], w: 2 }, { e: [ENTRY.porch, 0, 1, 0.9], w: 2 }, { e: [ENTRY.flush, 3], w: 1 }] },
};
// (Their roofs are steep, so lying snow only dusts them.)
export const RAILROW_TYPES: Record<string, BuildingType> = Object.fromEntries(Object.entries(RL_TYPES).map(([k, T]) => [k, { ...T, draw: (b, g, s, rnd) => T.draw(DC.plan?.climate?.snowCover ? { ...b, roof: lerpColor(b.roof, SNOW, 0.42) } : b, g, s, rnd) } satisfies BuildingType]));
