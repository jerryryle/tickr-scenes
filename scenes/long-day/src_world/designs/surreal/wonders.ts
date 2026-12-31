// Building types: the impossible houses of the Rows. Most are one of the ordinary houses (rows.ts) with one thing wrong, so that they stand in a row as if they always had.
// What is wrong is drawn in the lot's own frame (src/kit/surreal.ts owLot): x along the front from the left, y up, and the front at z = 0 facing +z.
import type { SbDraw } from "../common/blocks.ts";
import type { OwM, OwP } from "../../../src/kit/surreal.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { OW_CLOUD, OW_LAMP, OW_ROOM, OW_SKY, OW_WINDOW, owAxes, owEase, owEnds, owFromSide, owIn, owLot, owMod, owMove, owMul, owPart, owQuad, owShift, owSize, owSolid, owTag, owTrack, owTurn, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { hash2 } from "../../../src/rng.ts";
import { PIECE_G } from "./pieces.ts";
import { ROWS_DOOR, ROWS_FH, ROWS_GH, ROWS_SHOP, rowsCorner, rowsMansard, rowsPlain, rowsPlainWins, rowsShop, rowsSmall, rowsTall } from "./rows.ts";

const WONDER_FIRST = PIECE_G + ROWS_GH;   // m: the first floor's height
const wonderWith = (b: Building, ...done: string[]): Building => ({ ...b, done: [...b.done, ...done] });
const wonderPhase = (b: Building) => hash2(b.model, 1, 0x3d, 0x71);
// Out and back once in a loop of `round` seconds, u of it on: 0, then up over `go` seconds, held for `hold`, and down again over `go`.
const wonderOut = (u: number, round: number, go: number, hold: number) => { const t = owMod(u, 1) * round; return owEase(t / go) * (1 - owEase((t - go - hold) / go)); };
const wonderSky = (s: Batch, face: OwP, ...P: OwP[]) => owTag(s, OW_SKY, () => { for (let i = 2; i < P.length; i++) s.tri(...P[0], ...P[i - 1], ...P[i], 0xffffff, face, true); });
// A cloud of round puffs: the place, the radius and the flatness of each.
const wonderPuffs = (s: Batch, list: number[][]) => owTag(s, OW_CLOUD, () => { for (const [x, y, z, r, f] of list) s.lathe("wonderPuff", [[0, 0], [0.6, 0.1], [0.94, 0.33], [1, 0.52], [0.86, 0.76], [0.5, 0.94], [0, 1]], x, y - r * f, z, r, 2 * r * f, SURREAL_INK.cloud, 9); });

// ---- the houses that show sky ----------------------------------------------------------------------
// The house that is a hole: the solid of a house with a gable to the street and two chimneys, all of it noon sky. What is left of the house is its doorstep, a course of its foundation and a thin dark edge
// round the outline, where the row was cut.
export const wonderGap: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, G = PIECE_G, eave = WONDER_FIRST + (b.floors - 1) * ROWS_FH - 0.3, top = eave + 2.7, m = W / 2, a = 0.02, z = W - 0.02, f = -0.22, e = -d, dark = 0x3a3f46;
  owLot(b, s, W, (door) => {
    wonderSky(s, [0, 0, 1], [a, G, f], [z, G, f], [z, eave, f], [m, top, f], [a, eave, f]); wonderSky(s, [0, 0, -1], [a, G, e], [z, G, e], [z, eave, e], [m, top, e], [a, eave, e]);
    for (const [p, k] of [[a, -1], [z, 1]] as const) { wonderSky(s, [k, 0, 0], [p, G, f], [p, G, e], [p, eave, e], [p, eave, f]); wonderSky(s, [k, 1, 0], [p, eave, f], [p, eave, e], [m, top, e], [m, top, f]); }
    const roof = (p: number) => top - (top - eave) * Math.abs(p - m) / m;
    for (const [p, q] of [[m - 2.1, 1.6], [m + 1.35, d * 0.62]]) {
      const y = top + 1.1, lo = roof(p < m ? p : p + 0.8) - 0.3, z0 = -q, z1 = -q - 1.5; owTag(s, OW_SKY, () => s.span(p, lo, z1, p + 0.8, y, z0, 0xffffff));
      const lip = (x0: number, x1: number, v0: number, v1: number) => s.span(x0, y - 0.05, v0, x1, y + 0.09, v1, dark); lip(p - 0.06, p + 0.86, z0 - 0.05, z0 + 0.06); lip(p - 0.06, p + 0.86, z1 - 0.06, z1 + 0.05); lip(p - 0.06, p + 0.05, z1 + 0.05, z0 - 0.05); lip(p + 0.75, p + 0.86, z1 + 0.05, z0 - 0.05);
    }
    // The dark edge: up both sides, over the gables and along the ridge.
    const bar = (P: OwP, Q: OwP, w: number, h: number) => { const l = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]), along = Math.abs(Q[2] - P[2]) > 1; s.boxR((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2, along ? w : l, h, along ? l : w, dark, 0, 0, along ? 0 : Math.atan2(Q[1] - P[1], Q[0] - P[0])); };
    for (const [v, w] of [[-0.13, 0.3], [e + 0.04, 0.12]]) { bar([a, eave, v], [m, top, v], w, 0.16); bar([m, top, v], [z, eave, v], w, 0.16); } bar([m, top + 0.03, -0.3], [m, top + 0.03, e], 0.12, 0.1);
    for (const x of [0, W - 0.13]) s.span(x, G + 0.32, -0.28, x + 0.13, eave, 0.02, dark);
    s.span(0, G - 0.12, -0.28, W, G + 0.32, 0.02, 0x5c4b45); s.span(door - 0.85, G - 0.05, 0.02, door + 0.85, G + 0.17, 0.36, 0xb4ae9f); s.span(door - 0.75, G + 0.32, -0.3, door + 0.75, G + 0.42, 0.05, 0xc4beae);
  });
  owSolid(b, eave);
};
// A house whose front door stands open on noon sky.
export const wonderDoor: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, low = b.door < (b.a0 + b.a1) / 2, D = ROWS_DOOR; rowsPlain({ ...wonderWith(b, "open", ...(low ? ["leaf0"] : [])), accent: 0x3f1f1e, entry: undefined }, g, s, rnd);
  owLot(b, s, W, (door) => wonderSky(s, [0, 0, 1], [door - D.half, D.sill, 0.05], [door + D.half, D.sill, 0.05], [door + D.half, D.top, 0.05], [door - D.half, D.top, 0.05]));
};
// A house whose upper windows show noon sky.
export const wonderWindows: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, c = SURREAL_INK.chalk; rowsPlain(b, g, s, rnd);
  owLot(b, s, W, (_door, way) => { for (const [p, q, u, v] of rowsPlainWins(b)) {
    const m = W / 2 + way * ((p + q) / 2 - (b.a0 + b.a1) / 2), h = (q - p) / 2; wonderSky(s, [0, 0, 1], [m - h, u, 0.05], [m + h, u, 0.05], [m + h, v, 0.05], [m - h, v, 0.05]);
    s.span(m - h, (u + v) / 2 - 0.05, 0.05, m + h, (u + v) / 2 + 0.05, 0.09, c); s.span(m - 0.035, u, 0.05, m + 0.035, v, 0.095, c);
  } });
};

// ---- the houses that hold or carry things from the washstand -------------------------------------------
// A corner shop that is filled by one green apple, which is flattened where it meets the glass of the two windows.
export const wonderApple: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0; rowsShop(wonderWith(b, "open"), g, s, rnd);
  owLot(b, s, W, () => {
    const right = owEnds(b)[1] === "street", c = right ? W : 0, dir = right ? -1 : 1, r = 1.72, h = 2.82, e = 1.66, y0 = ROWS_SHOP.low - 0.04, gap = 0.09, n0 = s.mark();
    owTag(s, OW_ROOM, () => s.lathe("wonderApple", [[0, 0.1], [0.16, 0.05], [0.36, 0], [0.56, 0.05], [0.76, 0.19], [0.92, 0.39], [1, 0.62], [0.96, 0.8], [0.82, 0.93], [0.6, 0.99], [0.38, 0.98], [0.18, 0.91], [0, 0.84]], c + dir * e, y0, -e, r, h, SURREAL_INK.apple, 26));
    // (Its shade is painted, since the lamps' light after dark has none, with a paler flank by the corner.)
    const v = s.view(); for (let i = n0 * 3; i < v.count * 3; i += 3) {
      const nx = v.nrm[i] * dir, ny = v.nrm[i + 1], nz = -v.nrm[i + 2], k = 0.62 + 0.3 * Math.max(0, -nx * 0.45 - nz * 0.45 + ny * 0.75) + 0.12 * ny, shine = Math.max(0, -nx * 0.52 - nz * 0.52 + ny * 0.68) ** 14 * 0.45;
      for (let j = 0; j < 3; j++) v.col[i + j] = Math.min(1, v.col[i + j] * k * 1.18 + shine); v.pos[i] = dir > 0 ? Math.max(v.pos[i], c + gap) : Math.min(v.pos[i], c - gap); v.pos[i + 2] = Math.min(v.pos[i + 2], -gap);
    }
    owTag(s, OW_ROOM, () => s.boxR(c + dir * (e + 0.06), y0 + h * 0.97, -e + 0.06, 0.13, 0.62, 0.13, 0x4a3826, -0.12, 0, -0.25 * dir));
  });
};
// A comb on its end in a flagged plot of its own, as tall as the houses, its face to the street. Half of its teeth are the fine ones.
export const wonderComb: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, wide = Math.min(5.4, W - 0.4), H = 9.4, c = 0x1f2024, x0 = (W - wide) / 2, y = PIECE_G, z = -1.1, I = SURREAL_INK;
  owLot(b, s, W, (_door, way) => {
    s.boxTop(W / 2, y + 0.01, -b.d / 2, W, 0.02, b.d, I.flag); s.span(0, y, -b.d, W, y + 2.3, -b.d + 0.3, shade(b.wall, 0.95)); s.span(0, y + 2.3, -b.d - 0.05, W, y + 2.42, -b.d + 0.35, I.step);
    owIn(s, way > 0 ? owShift(0, 0, z) : owAxes([W, 0, z], [-1, 0, 0], [0, 1, 0], [0, 0, -1]), () => {
      s.span(x0, y + 0.02, -0.24, x0 + 1.35, y + H, 0.24, c); s.cyl(x0, y + 0.02 + H / 2, 0, 0.24, H - 0.04, c, 10); for (const k of [-1, 1]) s.span(x0 + 0.5, y + 0.7, k * 0.24, x0 + 0.62, y + H - 0.7, k * 0.27, 0x43464e);
      for (const e of [0.29, H - 0.27]) s.box(x0 + 1.35 + (wide - 1.6) / 2, y + e, 0, wide - 1.6, 0.5, 0.48, c);
      for (const [h0, h1, n, th] of [[0.54, H / 2, 6, 0.38], [H / 2, H - 0.54, 9, 0.22]]) for (let i = 0; i < n; i++) s.box(x0 + 1.35 + (wide - 1.6) / 2, y + h0 + (i + 0.5) * (h1 - h0) / n, 0, wide - 1.6, th, 0.3, c);
    });
  });
};
// A shaving brush that stands on the flat roof of a tall house.
export const wonderBrush: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, y = WONDER_FIRST + (b.floors - 1) * ROWS_FH + 0.55; rowsTall(b, g, s, rnd);
  owLot(b, s, W, () => owIn(s, owShift(W / 2, y, -2.2), () => {
    s.lathe("wonderBrushFoot", [[0.8, 0], [1, 0.04], [0.98, 0.2], [0.62, 0.34], [0.5, 0.5], [0.66, 0.72], [0.92, 0.86], [0.92, 1]], 0, 0, 0, 0.95, 1.75, I.oxblood, 16); s.cyl(0, 1.8, 0, 0.92, 0.18, I.brass, 16);
    s.lathe("wonderBristle", [[0.62, 0], [0.8, 0.35], [0.95, 0.7]], 0, 1.88, 0, 1.35, 1, 0x4a4038, 16); s.lathe("wonderTip", [[0.95, 0], [1, 0.3], [0.86, 0.68], [0.5, 0.93], [0, 1]], 0, 2.58, 0, 1.35, 1.25, I.chalk, 16);
  }));
};
// A glass of noon sky on the lead of a corner house's roof, with a cloud over its rim.
export const wonderGlass: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, H = 4.5, c = 0xc9d2d2, R = 1.7, h = 2.9, foot = H - h, y = WONDER_FIRST + (b.floors - 1) * ROWS_FH + 3.3; rowsCorner(b, g, s, rnd);
  owLot(b, s, W, () => owIn(s, owShift(W / 2, y, -b.d / 2), () => {
    s.lathe("wonderFoot", [[1, 0], [1, 0.04], [0.3, 0.12], [0.1, 0.25], [0.075, 0.8], [0.14, 1]], 0, 0, 0, 1.25, foot + 0.08, c, 16); s.skin(Array.from({ length: 21 }, (_, i) => [Math.cos(i / 10 * Math.PI) * R * 0.86, H, Math.sin(i / 10 * Math.PI) * R * 0.86]), () => 0.07, () => c, 5);
    owTag(s, OW_SKY, () => s.lathe("wonderFill", [[0.03, 0], [0.55, 0.13], [0.86, 0.4], [1, 0.74], [1, 1], [0, 1]], 0, foot + 0.06, 0, R * 0.965, h * 0.72, 0xffffff, 20));
    // (The bowl over the sky is told by the light on its cut edges.)
    for (let i = 0; i < 10; i++) s.skin([[0.965, 0.72], [0.955, 0.8], [0.86, 1]].map(([r, v]) => [Math.cos(i / 5 * Math.PI) * R * r, foot + h * v, Math.sin(i / 5 * Math.PI) * R * r]), () => 0.035, () => c, 4);
    owMove(s, "glasscloud", 18, 36, (u) => { const t = u * 2 * Math.PI; return owMul(owShift(0.25 * Math.sin(2 * t), H - 0.1 + 0.35 * Math.sin(3 * t), 0), owTurn("y", 0.4 * Math.sin(t))); }, () => wonderPuffs(s, [[-0.75, 0, 0, 0.5, 0.75], [-0.1, 0.2, 0, 0.72, 0.85], [0.6, 0.05, 0.1, 0.55, 0.75], [0, -0.05, 0.4, 0.5, 0.7]]), wonderPhase(b));
  }));
};

// ---- the houses that move -------------------------------------------------------------------------------
// A tall house whose upper storeys are drawers, each with its windows and two brass knobs, and clouds lie in them.
export const wonderDrawers: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, w = W - 0.7, I = SURREAL_INK, H = 2.62, deep = 2.2, out = (u: number, i: number) => deep * 0.92 * wonderOut(u - i * 1.5 / 7, 7, 1.4, 1.6), on = wonderPhase(b), y0 = WONDER_FIRST + 0.15; rowsTall(wonderWith(b, "drawers"), g, s, rnd);
  owLot(b, s, W, () => { for (let i = 0; i < b.floors - 1; i++) {
    const y = y0 + i * ROWS_FH, cy = y + 1.45; s.span(W / 2 - w / 2 + 0.05, y + 0.05, 0, W / 2 + w / 2 - 0.05, y + H - 0.05, 0.06, 0x1b1c1e);
    owMove(s, "drawer" + i, 7, 56, (u) => owShift(0, 0, 0.2 + out(u, i)), () => owIn(s, owShift(W / 2, y, 0), () => {
      s.box(0, H / 2, -0.06, w, H - 0.04, 0.24, b.wall); for (const v of [0.09, H - 0.09]) s.box(0, v, 0.02, w + 0.02, 0.18, 0.3, I.chalk); for (const k of [-1, 1]) s.box(k * (w / 2 - 0.08), H / 2, 0.02, 0.17, H - 0.36, 0.3, I.chalk);
      for (const u of [-1.45, 0, 1.45]) { s.box(u, 1.36, 0.07, 1.04, 1.86, 0.06, I.chalk); owTag(s, OW_WINDOW, () => s.box(u, 1.36, 0.1, 0.8, 1.62, 0.05, I.pane)); s.box(u, 1.36, 0.13, 0.8, 0.07, 0.03, I.chalk); s.box(u, 1.36, 0.135, 0.05, 1.62, 0.04, I.chalk); }
      for (const u of [-0.725, 0.725]) { s.cyl(u, 1.3, 0.24, 0.08, 0.3, I.brass, 8, Math.PI / 2); s.ico(u, 1.3, 0.45, 0.2, I.brass); }
      for (const k of [-1, 1]) s.box(k * (w / 2 - 0.22), 0.95, -deep / 2 - 0.18, 0.12, 1.7, deep, 0xa08a62); s.box(0, 0.2, -deep / 2 - 0.18, w - 0.56, 0.16, deep, I.woodDark);
    }), on);
    owMove(s, "drawercloud" + i, 7, 56, (u) => { const o = out(u, i), k = o / deep / 0.92; return owMul(owShift(0, cy + 0.55 * k, o), owSize(1, Math.max(0.01, k), 1), owShift(0, -cy, 0)); }, () => owIn(s, owShift(W / 2, cy, -0.9), () => wonderPuffs(s, [[-1.35, 0, 0, 0.62, 0.8], [-0.55, 0.25, 0.1, 0.75, 0.85], [0.4, 0.15, -0.1, 0.8, 0.8], [1.3, -0.02, 0.1, 0.62, 0.8], [0, -0.1, 0.45, 0.6, 0.7], [0, 0, -0.55, 0.65, 0.8]])), on);
  } });
};
// A low house whose roof is raised to whoever passes, chimney and all, and put back. Under it is noon sky.
export const wonderHat: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, y = WONDER_FIRST + ROWS_FH, d = b.d, I = SURREAL_INK; rowsSmall(wonderWith(b, "bare"), g, s, rnd);
  owLot(b, s, W, () => {
    s.span(0.05, y - 0.12, -d + 0.05, W - 0.05, y - 0.01, -0.05, 0xb39d78);
    owMove(s, "hat", 6.5, 52, (u) => { const k = wonderOut(u, 6.5, 1.3, 1.9); return owMul(owShift(0, y + 1.9 * k, 0.6 * k), owTurn("x", 0.17 * k)); }, () => {
      owIn(s, owMul(owShift(0, -y, 0), owFromSide(b, W)), () => rowsSmall(wonderWith(b, "lid"), g, s, rnd));
      const m = W / 2, z = -d * 0.13; s.span(m - 0.85, 0.75, z - 2.2, m + 0.85, 2.2, z, I.chalk); s.span(m - 0.97, 2.2, z - 2.3, m + 0.97, 2.36, z + 0.14, shade(I.lead, 1.15)); owTag(s, OW_WINDOW, () => owQuad(s, [m - 0.65, 0.89, z + 0.01], [m + 0.65, 0.89, z + 0.01], [m + 0.65, 2, z + 0.01], [m - 0.65, 2, z + 0.01], I.pane, [0, 0, 1]));
      // (The sky hangs under the roof on the sides of the house that are away from the eye, and is down inside the walls while the roof is on.)
      const x0 = 0.12, x1 = W - 0.12, z0 = -0.8, z1 = -d + 0.75, lo = -3.4, hi = 0.05; wonderSky(s, [1, 0, 0], [x0, lo, z0], [x0, lo, z1], [x0, hi, z1], [x0, hi, z0]); wonderSky(s, [-1, 0, 0], [x1, lo, z0], [x1, lo, z1], [x1, hi, z1], [x1, hi, z0]); wonderSky(s, [0, 0, 1], [x0, lo, z1], [x1, lo, z1], [x1, hi, z1], [x0, hi, z1]); wonderSky(s, [0, -1, 0], [x0, hi, 0], [x1, hi, 0], [x1, hi, z1], [x0, hi, z1]);
    }, wonderPhase(b));
  });
};
// A house whose front is a stage: two curtains between its walls, drawn aside on the noon sky.
export const wonderCurtains: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, red = 0x7a302c, dark = 0x4e1f1d, x0 = 0.35, x1 = W - 0.35, y0 = PIECE_G + 0.45, y1 = 9.3 + (b.floors - 3) * ROWS_FH, half = (x1 - x0) / 2, folds = 9, h = y1 - y0; rowsPlain(wonderWith(b, "bare"), g, s, rnd);
  owLot(b, s, W, () => {
    wonderSky(s, [0, 0, 1], [x0, y0, 0.4], [x1, y0, 0.4], [x1, y1, 0.4], [x0, y1, 0.4]); s.span(x0 - 0.3, PIECE_G, 0, x1 + 0.3, y0, 0.68, I.chalk); for (const x of [x0 - 0.12, x1 + 0.12]) s.span(x - 0.18, y0, 0, x + 0.18, y1 + 0.2, 0.66, I.chalk); s.span(x0 - 0.33, y1 + 0.2, 0, x1 + 0.33, y1 + 0.65, 0.85, I.chalk);
    // (The pelmet hangs in scallops.)
    for (let i = 0; i < 8; i++) { const w = (x1 - x0) / 8, x = x0 + (i + 0.5) * w, c = i % 2 ? red : 0x6a2926; s.box(x, y1 - 0.15, 0.68, w, 0.69, 0.1, c); s.cyl(x, y1 - 0.5, 0.68, w / 2, 0.09, c, 14, Math.PI / 2); }
    // One curtain is `way` wide from its outer edge, and is drawn together towards it.
    for (const [way, edge] of [[1, x0], [-1, x1]]) owMove(s, "curtain" + way + half.toFixed(2), 8, 64, (u) => { const k = wonderOut(u, 8, 2.2, 2.4); return owMul(owShift(edge, 0, 0.46), owSize(1 - 0.78 * k, 1, 1 + 0.6 * k), owShift(-edge, 0, -0.46)); }, () => owIn(s, owShift(edge, y0, 0.46), () => {
      for (let i = 0; i < folds * 2; i++) { const p = way * half * i / folds / 2, q = way * half * (i + 1) / folds / 2, n = i % 2 ? 0 : 0.13, m = i % 2 ? 0.13 : 0; owQuad(s, [p, 0, n], [q, 0, m], [q, h, m], [p, h, n], i % 2 ? dark : red, [0, 0, 1]); }
    }), wonderPhase(b));
  });
};
// A house whose chimney smokes in cubes. The wind goes the same way along the whole street.
export const wonderSmoke: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, N = 8, top = WONDER_FIRST + (b.floors - 1) * ROWS_FH + 0.25 + 2.5 + 1.85, on = wonderPhase(b); rowsPlain(b, g, s, rnd);
  owLot(b, s, W, (_door, way) => owIn(s, owShift(W / 2 - way * (W / 2 - 0.39), top, -b.d * 0.48), () => {
    const T = owTrack("cubes" + way, 1, 72, (u) => [owMul(owShift(way * 7 * u ** 1.6, 0.4 + 2.6 * owEase(u * 1.3), 0.15 * Math.sin(u * 9)), owTurn("y", 0.35), owSize(Math.max(1e-3, (0.45 + 0.75 * u) * owEase(u * 8) * owEase((1 - u) * 5))))]);
    for (let i = 0; i < N; i++) owPart(s, T, 0, 9, on + i / N, () => owTag(s, OW_CLOUD, () => s.box(0, 0, 0, 1, 1, 1, SURREAL_INK.cloud)));
  }));
};
// A corner house beside which a boulder hangs over the crossing street, with a house of the town on its flat top.
function wonderRock(s: Batch) {
  const I = SURREAL_INK, rows = 11, cols = 16, at = (i: number, k: number): OwP => {
    const a = Math.PI * i / rows, o = 2 * Math.PI * owMod(k, cols) / cols, x = Math.sin(a) * Math.cos(o), y = -Math.cos(a), z = Math.sin(a) * Math.sin(o), n = 1 + 0.13 * Math.sin(x * 3.1 + y * 2.3 + 1) + 0.1 * Math.sin(z * 4.3 - y * 3.7) + 0.05 * Math.sin(x * 8 + z * 7 + y * 6), q = y > 0.42 ? 0.42 + (y - 0.42) * 0.15 : y;   // (its top is worn flat)
    return [x * n * 3.9 * (y < 0 ? 1 + y * 0.35 : 1), q * n * 2.5, z * n * 3.4];
  };
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const [p, q, r, t] = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], face: OwP = [p[0] + r[0], p[1] + r[1], p[2] + r[2]], c = (e: number) => hash2(i, k, e, 3) < 0.5 ? 0x8f8a7e : 0x857f73; if (i) s.tri(...p, ...q, ...r, c(1), face, true); if (i < rows - 1) s.tri(...p, ...r, ...t, c(2), face, true); }
  const y = 1.0, w = 2.5, d = 2.3, h = 2.7; s.box(0, y + h / 2, 0, w, h, d, I.rose); s.prism(0, y + h + 0.6, 0, w + 0.24, 1.2, d + 0.3, I.slate); s.box(0, y + h, 0, w + 0.12, 0.14, d + 0.2, I.chalk); s.box(0.75, y + h + 1.15, 0, 0.5, 1.3, 0.6, I.rose); for (const k of [-0.15, 0.15]) s.cyl(0.75, y + h + 1.95, k, 0.1, 0.35, I.pot, 6);
  s.box(0.68, y + 0.75, d / 2, 0.72, 1.5, 0.12, I.chalk); s.box(0.68, y + 0.7, d / 2 + 0.03, 0.52, 1.3, 0.12, I.green);
  for (const [u, v] of [[-0.55, 0.85], [-0.55, 2], [0.6, 2.05]]) { s.box(u, y + v, d / 2, 0.76, 0.96, 0.1, I.chalk); owTag(s, OW_WINDOW, () => s.box(u, y + v, d / 2 + 0.03, 0.54, 0.74, 0.1, I.pane)); }
  for (const k of [-1, 1]) for (const [u, v] of [[-0.5, 0.85], [0.5, 0.85], [-0.5, 2], [0.5, 2]]) { s.box(k * w / 2, y + v, u, 0.1, 0.96, 0.72, I.chalk); owTag(s, OW_WINDOW, () => s.box(k * (w / 2 + 0.03), y + v, u, 0.1, 0.74, 0.5, I.pane)); }
}
export const wonderBoulder: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, out = 9 + b.n0; rowsCorner(b, g, s, rnd);
  owLot(b, s, W, () => owIn(s, owShift(owEnds(b)[1] === "street" ? W + out : -out, 7.3, -6), () => owMove(s, "boulder", 18, 54, (u) => { const t = u * 2 * Math.PI; return owMul(owShift(0, 0.6 * Math.sin(2 * t), 0), owTurn("y", 0.25 * Math.sin(t)), owTurn("x", 0.03 * Math.sin(2 * t + 1))); }, () => wonderRock(s), wonderPhase(b))));
};

// ---- the fireplace ---------------------------------------------------------------------------------------
// The locomotive faces +z, its buffers at z = 0.
function wonderEngine(s: Batch) {
  const I = SURREAL_INK, c = 0x23282a, soot = 0x15171a, red = 0x8a2f28, r = 0.78, cy = 1.72, tube = (z0: number, z1: number, rr: number, col: number) => s.cyl(0, cy, -(z0 + z1) / 2, rr, z1 - z0, col, 16, Math.PI / 2);
  tube(0.35, 0.95, r + 0.04, soot); tube(0.95, 4.6, r, c); tube(0.29, 0.36, r - 0.12, 0x33383b); s.box(0, cy, -0.27, 1, 0.07, 0.04, I.brass); s.ico(0, cy, -0.24, 0.1, I.brass); for (const z of [0.95, 2, 3.1]) tube(z, z + 0.07, r + 0.03, I.brass);
  s.lathe("wonderFunnel", [[0.8, 0], [0.62, 0.15], [0.6, 0.72], [0.95, 0.8], [1, 0.92], [0.86, 1]], 0, cy + r - 0.1, -0.66, 0.36, 0.95, soot, 12); s.lathe("wonderDome", [[1, 0], [0.92, 0.5], [0.6, 0.86], [0, 1]], 0, cy + r - 0.08, -2.1, 0.34, 0.55, I.brass, 12);
  s.box(0, 0.86, -2.5, 1.7, 0.16, 4.7, soot); s.box(0, 0.74, -0.12, 2.1, 0.46, 0.18, red);
  for (const k of [-1, 1]) {
    s.cyl(k * 0.68, 0.76, 0.12, 0.1, 0.34, c, 8, Math.PI / 2); s.cyl(k * 0.68, 0.76, 0.3, 0.24, 0.08, 0x3d4447, 12, Math.PI / 2); s.box(k * 0.84, 0.5, -2.3, 0.07, 0.1, 2.6, 0x9aa0a2); s.cyl(k * 0.86, 1.95, -2.3, 0.035, 3.4, I.brass, 5, Math.PI / 2);
    for (const z of [1.1, 2.3, 3.5]) { s.cyl(k * 0.72, 0.52, -z, 0.5, 0.14, red, 14, 0, Math.PI / 2); s.cyl(k * 0.72, 0.52, -z, 0.14, 0.2, I.brass, 8, 0, Math.PI / 2); }
  }
  owTag(s, OW_LAMP, () => s.cyl(0, 1.13, 0, 0.17, 0.12, 0xf4e6b8, 10, Math.PI / 2));
}
// A fireplace fills the first floor of a mansard house, and a locomotive comes out of it over the pavement and goes back.
export const wonderHearth: SbDraw = (b, g, s, rnd) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, w = 3.5, h = 3, broad = 5.7, marble = 0xd9d2c2, vein = 0xb9b0a0, pale = 0xe8e2d4, F = 1.4; rowsMansard(wonderWith(b, "hearth"), g, s, rnd);
  owLot(b, s, W, () => owIn(s, owShift(W / 2, WONDER_FIRST + 0.15, 0), () => {
    // The breast, its opening framed by two pillars and a lintel, the hearth under it on two brackets and the shelf over it.
    for (const k of [-1, 1]) { s.span(k * w / 2, -0.1, 0, k * broad / 2, h + 0.85, F, marble); const x = k * (w / 2 + 0.55); s.box(x, h / 2 + 0.05, F + 0.12, 0.62, h - 0.6, 0.3, pale); s.box(x, 0.15, F + 0.15, 0.84, 0.4, 0.42, vein); s.box(x, h - 0.05, F + 0.15, 0.84, 0.3, 0.42, vein); s.box(k * 2.1, -0.75, 0.65, 0.5, 0.72, 1.3, marble); }
    s.span(-w / 2, h, 0, w / 2, h + 0.85, F, marble); s.box(0, h + 0.42, F + 0.1, w + 1.6, 0.4, 0.24, vein); s.box(0, h + 0.98, 0.85, broad + 0.7, 0.26, 1.9, pale); s.box(0, -0.24, 0.9, broad + 0.5, 0.3, 1.9, I.step);
    owTag(s, OW_WINDOW, () => owQuad(s, [-w / 2, -0.09, 0.74], [w / 2, -0.09, 0.74], [w / 2, h, 0.74], [-w / 2, h, 0.74], 0x0d0c0c, [0, 0, 1]));   // (firelight after dark)
    // A clock and two candles stand on the shelf.
    const top = h + 1.11, z = 1.1; s.box(0, top + 0.5, z, 0.95, 1, 0.5, 0x17181b); s.cyl(0, top + 1, z, 0.475, 0.49, 0x17181b, 14, Math.PI / 2); owTag(s, OW_LAMP, () => s.cyl(0, top + 0.72, z + 0.26, 0.36, 0.04, 0xeee6d2, 14, Math.PI / 2)); s.box(0, top + 0.84, z + 0.29, 0.05, 0.26, 0.03, 0x17181b); s.box(0.12, top + 0.72, z + 0.295, 0.2, 0.05, 0.03, 0x17181b);
    for (const k of [-1, 1]) { s.lathe("wonderStick", [[1, 0], [0.9, 0.08], [0.3, 0.16], [0.35, 0.85], [0.7, 1]], k * 2, top, z, 0.24, 0.65, I.brass, 8); s.cyl(k * 2, top + 0.95, z, 0.08, 0.6, I.chalk, 6); owTag(s, OW_LAMP, () => s.cone(k * 2, top + 1.35, z, 0.08, 0.24, 0xf2d79a, 6)); }
    const head = (u: number) => 0.85 + 3.35 * wonderOut(u, 9, 2.8, 2.6), on = wonderPhase(b); owMove(s, "engine", 9, 72, (u) => owShift(0, 0.12, head(u)), () => wonderEngine(s), on);
    // Each puff of steam lasts 3 s, and leaves the funnel where that is at the time.
    const N = 8, T = owTrack("steam", N, 72, (u) => Array.from({ length: N }, (_, i): OwM => { const v = owMod(u * 3 + i / N, 1), born = u - v / 3; return owMul(owShift(0.3 * v + 0.7 * v * v + 0.2 * Math.sin(i * 2.7), 3.55 + 3.6 * v, Math.max(head(born) - 0.66, 1.8) + 0.35 * v), owTurn("y", i), owSize(Math.max(1e-3, (0.26 + 0.5 * v) * owEase(v * 10) * owEase((1 - v) * 3)))); }));
    for (let i = 0; i < N; i++) owPart(s, T, i, 9, on, () => wonderPuffs(s, [[0, 0, 0, 1, 0.85], [0.75, -0.15, 0.2, 0.7, 0.85], [-0.6, -0.2, -0.2, 0.65, 0.85]]));
  }));
};

// ---- the endless stair --------------------------------------------------------------------------------------
// A plain hall whose roof carries a square stair of four flights that climbs for ever. The stair is rigid and closes in space. Every riser goes up by `rise`, and each tread between two risers slopes down by just
// enough that a flight ends as high as it began. The eye counts the dark risers, which all go up, and takes the pale treads as level.
const STAIR_N = 5, STAIR_ALL = STAIR_N * 4, STAIR_LONG = 8, STAIR_WIDE = 1.7, STAIR_RISE = 0.3;   // cells in a flight, its level corner landing first, and in a lap; m: a flight from corner to corner, the stair's width, and a riser
const STAIR_FALL = STAIR_RISE * STAIR_N / (STAIR_N - 1), STAIR_DEEP = (STAIR_LONG - STAIR_WIDE) / (STAIR_N - 1), STAIR_LIFT = 1.2, STAIR_HALF = 8, STAIR_HIGH = 3.8;   // m: how far a tread falls, and its depth; the landings over the roof; half the hall's side, and its height
const STAIR_WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // the flights' directions, x and z, in climbing order
interface StairSpot { x: number; y: number; z: number; yaw: number }
// The place w cells round the lap and `side` m to the right of its middle line, from the stair's middle and the landings' height, and the way someone climbing faces there.
function stairSpot(w: number, side: number): StairSpot {
  const n = owMod(w, STAIR_ALL), cell = Math.floor(n), k = n - cell, f = Math.floor(cell / STAIR_N), j = cell % STAIR_N, d = STAIR_WAYS[f], e = j ? d : STAIR_WAYS[(f + 3) % 4], h = STAIR_LONG / 2; let x = [-h, h, h, -h][f], z = [-h, -h, h, h][f], y = 0;
  // (A landing is crossed to its middle and then turned from.)
  if (j) { const on = STAIR_WIDE / 2 + (j - 1 + k) * STAIR_DEEP; x += d[0] * on; z += d[1] * on; y = STAIR_FALL * (1 - j / STAIR_N - k); } else { const q = k < 0.5 ? e : d, on = (k - 0.5) * STAIR_WIDE; x += q[0] * on; z += q[1] * on; }
  const r = j ? 1 : owEase((k - 1 / 6) * 1.5), yaw = Math.atan2(-(e[1] + (d[1] - e[1]) * r), e[0] + (d[0] - e[0]) * r); return { x: x + Math.sin(yaw) * side, y, z: z + Math.cos(yaw) * side, yaw };
}
// The stair, with the landings' tops at y. A dark band as deep as a riser runs along the walls under the treads and shows the climb as a zigzag. Neighbouring faces share all their corners, since a corner in
// the middle of another face's edge lets a dotted line of the background through.
function stairSteps(s: Batch, y: number, roof: number, deep: number) {
  const T = 0xf6efdd, R = 0x8c4a36, N = 0x5a2e22, S = 0xd9c9a8, G = 0x8d8269, D = 0x4a4238, nose = 0.13, w = STAIR_WIDE / 2, mid = y - 2.6, from = s.mark();
  const fan = (P: OwP[], c: number, face: OwP) => { for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, face, true); };
  for (let c = 0; c < STAIR_ALL; c++) {
    const f = Math.floor(c / STAIR_N), j = c % STAIR_N, d = STAIR_WAYS[f], e = j ? d : STAIR_WAYS[(f + 3) % 4], long = j ? STAIR_DEEP : STAIR_WIDE, a = stairSpot(c + 1e-9, 0), y0 = y + a.y, y1 = y0 - (j ? STAIR_FALL : 0);
    // (u m on from the riser and v m to the right, in the cell's own terms.)
    const at = (u: number, v: number, h: number): OwP => [a.x + e[0] * u - e[1] * v, h, a.z + e[1] * u + e[0] * v], yn = y0 + (y1 - y0) * nose / long;
    fan([at(0, -w, y0), at(0, w, y0), at(nose, w, yn), at(nose, -w, yn)], N, [0, 1, 0]); fan([at(nose, -w, yn), at(nose, w, yn), at(long, w, y1), at(long, -w, y1)], T, [0, 1, 0]); fan([at(0, -w, y0), at(0, w, y0), at(0, w, y0 - STAIR_RISE), at(0, -w, y0 - STAIR_RISE)], R, [-e[0], 0, -e[1]]);
    // One wall: `on` turns metres along it into a place, h0 and h1 are the tread's heights at its ends, and `under` how many risers' feet meet it at its start.
    const wall = (on: (u: number, h: number) => OwP, h0: number, h1: number, face: OwP, inner: boolean, under: number, nosed: boolean) => {
      fan([on(0, h0 - STAIR_RISE), on(0, h0), ...(nosed ? [on(nose, yn)] : []), on(long, h1), on(long, h1 - STAIR_RISE)], R, face); const foot = inner ? mid : roof - 0.3, side: OwP[] = []; for (let i = under; i >= 1; i--) side.push(on(0, h0 - STAIR_RISE * (i + 1)));
      fan([on(long, foot), on(0, foot), ...side, on(0, h0 - STAIR_RISE), on(long, h1 - STAIR_RISE)], S, face);
      if (inner) owTag(s, OW_LAMP, () => { const half = (mid + deep) / 2; fan([on(0, mid), on(long, mid), on(long, half), on(0, half)], G, face); fan([on(0, half), on(long, half), on(long, deep), on(0, deep)], D, face); });
    };
    // (Outside is on the left of the climb. A landing has two outer walls and none inside.)
    wall((u, h) => at(u, -w, h), y0, y1, [e[1], 0, -e[0]], false, 1, true); if (j) wall((u, h) => at(u, w, h), y0, y1, [-e[1], 0, e[0]], true, j === 1 ? 2 : 1, true); else wall((u, h) => at(long, u - w, h), y0, y1, [e[0], 0, e[1]], false, 0, false);
  }
  const i = STAIR_LONG / 2 - w; owQuad(s, [-i, deep, -i], [i, deep, -i], [i, deep, i], [-i, deep, i], D, [0, 1, 0]);
  // (The roof runs from the parapet to just inside the stair's outer wall.)
  const h = STAIR_HALF, o = STAIR_LONG / 2 + w - 0.1, ring = (r: number): OwP[] => [[-r, roof, -r], [r, roof, -r], [r, roof, r], [-r, roof, r]], out = ring(h), hole = ring(o); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; owQuad(s, out[k], out[n], hole[n], hole[k], 0x6e7479, [0, 1, 0]); }
  // (The sloping treads are lit as level ones, so that their shade does not give the slope away.)
  const N3 = s.view().nrm; for (let v = from * 3; v < s.mark() * 3; v += 3) if (N3[v + 1] > 0.9) { N3[v] = N3[v + 2] = 0; N3[v + 1] = 1; }
}
// A walker 1.8 m tall facing +x wears a long robe and a pointed hood. The hem is STAIR_HEM up, clear of the step ahead. Its parts are the robe, two shoes and two legs.
const STAIR_HEM = 0.34, STAIR_PACES = 3, STAIR_ROBES = [0x4a3a30, 0x3a3f4a, 0x5a4a38, 0x42382f];   // m; footfalls to a cell
function stairPose(beat: number): OwM[] {
  const cell = (m: number) => (m + 0.5) / STAIR_PACES, step = (m: number) => Math.floor(cell(m)), pitch = (m: number) => owMod(step(m), STAIR_N) ? -Math.atan(STAIR_FALL / STAIR_DEEP) : 0, a = stairSpot(beat / STAIR_PACES, 0);
  // (The body is over a foot at the middle of its stance, and goes up or down to the next between.)
  const m0 = Math.floor(beat - 0.6), y0 = stairSpot(cell(m0), 0).y, y = y0 + (stairSpot(cell(m0 + 1), 0).y - y0) * owEase((beat - 0.6 - m0 - 0.15) / 0.7), out: OwM[] = [owMul(owShift(a.x, y, a.z), owTurn("y", a.yaw))], legs: OwM[] = [];
  for (const j of [0, 1]) {
    // (A foot lands on its own footfall, stays until just after the other has landed, and swings to the one after.)
    const from = Math.floor((beat - j) / 2 + 1e-6) * 2 + j, t = Math.max(0, (beat - from - 1.2) / 0.8), on = owEase((t - 0.15) / 0.85), up = owEase(t * 2.8), side = j ? 0.1 : -0.1, p = stairSpot(cell(from), side), q = stairSpot(cell(from + 2), side), turn = owMod(q.yaw - p.yaw + Math.PI, 2 * Math.PI) - Math.PI;
    const F: OwP = [p.x + (q.x - p.x) * on, p.y + (q.y - p.y) * (q.y > p.y ? up : on) + 0.15 * Math.sin(Math.PI * t) * (step(from + 2) > step(from) ? 1.8 : 1), p.z + (q.z - p.z) * on]; out.push(owMul(owShift(...F), owTurn("y", p.yaw + turn * on), owTurn("z", pitch(from) * (1 - up) + pitch(from + 2) * owEase(t * 4 - 3))));
    // (The leg runs from the shoe up under the hem.)
    const f: OwP = [F[0], F[1] + 0.08, F[2]], d: OwP = [a.x + Math.sin(a.yaw) * side - f[0], y + STAIR_HEM + 0.12 - f[1], a.z + Math.cos(a.yaw) * side - f[2]], l = Math.hypot(...d), Y: OwP = [d[0] / l, d[1] / l, d[2] / l], k = Math.hypot(Y[0], Y[1]), X: OwP = [Y[1] / k, -Y[0] / k, 0], Z: OwP = [X[1] * Y[2], -X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; legs.push(owMul(owAxes(f, X, Y, Z), owSize(1, l, 1)));
  }
  return [...out, ...legs];
}
function stairPart(s: Batch, part: number, robe: number) {
  if (part > 2) s.box(0, 0.5, 0, 0.1, 1, 0.1, robe); else if (part) s.box(0, 0.05, 0, 0.26, 0.1, 0.11, 0x1c1a1a);
  else { s.lathe("wonderRobe", [[0.82, 0], [0.76, 0.35], [0.62, 0.7], [0.6, 0.85], [0.25, 1]], 0, STAIR_HEM, 0, 0.34, 1.45 - STAIR_HEM, robe, 8); s.lathe("wonderHood", [[0.7, 0], [1, 0.3], [0.8, 0.65], [0, 1]], 0, 1.3, 0, 0.23, 0.55, robe, 7, 0, 0, 0.12); s.box(0.17, 1.51, 0, 0.12, 0.22, 0.2, 0x1a1614); s.box(0.24, 1.02, 0, 0.2, 0.16, 0.42, shade(robe, 0.85)); }
}
export const wonderStair: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, h = STAIR_HALF, H = STAIR_HIGH, wall = b.wall, trim = SURREAL_INK.chalk, plinth = 0x6b5a4a, t = 0.4, tall = H - 1.4, top = H + STAIR_LIFT, on = wonderPhase(b);
  owLot(b, s, W, () => {
    s.boxTop(W / 2, PIECE_G + 0.01, -b.d / 2, W, 0.02, b.d, SURREAL_INK.flag);
    owIn(s, owShift(W / 2, PIECE_G, -h - 0.35), () => {
      // A plain hall with an arcade of deep square bays on each side, a dark plinth, a pale cornice, a pale door bay with steps, and a low pier at each corner of the roof.
      s.span(-h, 0, h - t, h, H + 0.3, h, wall); s.span(-h, 0, -h, h, H + 0.3, -h + t, wall); s.span(-h, 0, -h + t, -h + t, H + 0.3, h - t, wall); s.span(h - t, 0, -h + t, h, H + 0.3, h - t, wall);
      for (let q = 0; q < 4; q++) owIn(s, owMul(owTurn("y", q * Math.PI / 2), owShift(0, 0, h)), () => {
        const band = (y: number, w: number, high: number, out: number, c: number) => { const e = q % 2 ? 0 : out / 2; s.box(0, y, 0, w + 2 * e, high, out, c); }; band(0.25, 2 * h, 0.5, 0.3, plinth); band(H - 0.1, 2 * h, 0.4, 0.44, trim); band(H + 0.36, 2 * h, 0.12, 0.5, trim);
        for (let i = -3; i <= 3; i++) { const u = i * 2.1; if (q || i) { owTag(s, OW_WINDOW, () => owQuad(s, [u - 0.6, 0.6, 0.03], [u + 0.6, 0.6, 0.03], [u + 0.6, 0.6 + tall, 0.03], [u - 0.6, 0.6 + tall, 0.03], 0x3a3630, [0, 0, 1])); s.box(u, 0.56, 0, 1.5, 0.12, 0.4, trim); } s.box(u - 1.05, 0.5 + (H - 0.8) / 2, 0, 0.34, H - 0.8, 0.34, wall); }
        s.box(7.35, 0.5 + (H - 0.8) / 2, 0, 0.34, H - 0.8, 0.34, wall);
      });
      s.box(0, H / 2, h + 0.1, 2.3, H - 0.02, 0.5, trim); s.box(0, 1.6, h + 0.36, 1.2, 2.4, 0.04, 0x3f2a22); s.box(0, 0.2, h + 0.7, 2.6, 0.38, 0.8, trim); s.box(0, 0.1, h + 1.2, 3, 0.18, 0.6, trim); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (h - 0.3), H + 0.6, z * (h - 0.3), 0.9, 0.7, 0.9, trim);
      stairSteps(s, top, H, 0.06);
      // Ten walkers climb it at even spacing, and each comes round again after 25 s.
      const T = owTrack("endless", 5, STAIR_ALL * STAIR_PACES * 5, (u) => stairPose(u * STAIR_ALL * STAIR_PACES).map((M) => owMul(owShift(0, top, 0), M)));
      for (let n = 0; n < 10; n++) for (let p = 0; p < 5; p++) owPart(s, T, p, 25, on + n / 10, () => stairPart(s, p, STAIR_ROBES[n % 4]));
    });
  });
};
