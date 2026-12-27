// What the scene keeps as code of src_world/designs/themes/popup-movers.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import "./popup-printed.ts";   // (its pictures come first in the atlas: popup-print.ts ppTile)
import * as THREE from "three@0.187.0";
import type { KgFace, KgP2, KgV3 } from "./popup-collage.ts";
import { KG_STEP, kgAt, kgPane, kgRect } from "./popup-collage.ts";
import { pcfSheet, ppEdgeOf } from "./popup-craft.ts";
import { ppLitTile, ppTile } from "./popup-print.ts";
import type { Batch } from "../geom.ts";
import { BATCH } from "../geom.ts";

// ---- Tiles ---------------------------------------------------------------------------------------
const PMC_CREAM = "#fff1bf", PMC_DARK = "#27264a", PMC_RED = "#e8392b", PMC_CORAL = "#ff6b57", PMC_TEAL = "#129a90", PMC_PLUM = "#8a2c68", PMC_MUSTARD = "#e2a016";
// A door: a cream frame, a small round-topped light and a knob.
export const PM_T_DOOR = ppTile("pm door", (p) => {
  p.rect(0, 0, 13, 128, PMC_CREAM); p.rect(115, 0, 13, 128, PMC_CREAM); p.rect(0, 0, 128, 9, PMC_CREAM);
  p.rect(38, 24, 52, 34, PMC_CREAM); p.rect(45, 30, 38, 22, PMC_DARK); p.disc(97, 78, 7, PMC_CREAM);
});
// A window: a cream frame and cross, its panes clear.
export const PM_T_WIN = ppLitTile("pm window", (p) => {
  p.rect(0, 0, 14, 128, PMC_CREAM); p.rect(114, 0, 14, 128, PMC_CREAM); p.rect(0, 0, 128, 14, PMC_CREAM); p.rect(0, 114, 128, 14, PMC_CREAM);
  p.rect(58, 8, 11, 112, PMC_CREAM); p.rect(8, 58, 112, 11, PMC_CREAM);
});
// Nothing printed, for paper that a lamp behind it lights after dark.
export const PM_T_GLOW = ppLitTile("pm glow", () => {});
// The pictures behind the flaps, each on the card's own colour, which lights up after dark.
export const PM_T_PICS = [
  ppLitTile("pm cake", (p) => {
    p.rect(18, 104, 92, 9, PMC_TEAL); p.rect(26, 66, 76, 38, PMC_CORAL); p.rect(26, 80, 76, 8, "#ffffff"); p.rect(42, 40, 44, 27, PMC_PLUM);
    p.disc(64, 27, 12, PMC_RED);
  }),
  ppLitTile("pm fish", (p) => {
    p.poly([[14, 64], [36, 38], [66, 32], [90, 54], [116, 30], [116, 98], [90, 74], [66, 96], [36, 90]], PMC_TEAL);
    p.poly([[62, 36], [78, 46], [78, 82], [62, 92]], PMC_MUSTARD); p.disc(38, 58, 7, PMC_DARK);
  }),
  ppLitTile("pm hat", (p) => { p.poly([[38, 20], [90, 20], [84, 92], [44, 92]], PMC_DARK); p.rect(43, 72, 43, 17, PMC_RED); p.rect(16, 90, 96, 14, PMC_DARK); }),
  ppLitTile("pm cat", (p) => {
    p.poly([[24, 14], [50, 34], [78, 34], [104, 14], [106, 82], [84, 108], [44, 108], [22, 82]], PMC_DARK);
    p.disc(46, 64, 9, "#ffd02a"); p.disc(82, 64, 9, "#ffd02a"); p.poly([[56, 82], [72, 82], [64, 91]], PMC_CORAL);
  }),
];

// ---- Parts ---------------------------------------------------------------------------------------
// The point u along face F, v up it and d proud of it.
export const pmAt = (F: KgFace, u: number, v: number, d: number): KgV3 => [F.o[0] + F.U[0] * u + F.N[0] * d, F.o[1] + v, F.o[2] + F.U[2] * u + F.N[2] * d];
export function pmPrint(b: Batch, F: KgFace, r: () => number, u: number, v: number, w: number, h: number, tile: number, col: number, d = KG_STEP) {
  kgPane(b, kgAt(F, d), F.U, kgRect(r, u, v, w, h, 0.02), 0.02, tile, col);
}

// ---- The three fronts ------------------------------------------------------------------------------
// A front card with a hole through it: its front face has the hole, and its back and rim, which only show over the
// roof, are whole.
export function pmHoled(b: Batch, F: KgFace, pts: KgP2[], hole: KgP2[], wall: number) {
  if (BATCH.dry) return;
  const V = (p: KgP2) => new THREE.Vector2(p[0], p[1]), all = [...pts, ...hole], col = pcfSheet(wall, ...F.o), nN: KgV3 = [-F.N[0], 0, -F.N[2]];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(V), [hole.map(V)])) b.tri(...pmAt(F, all[i][0], all[i][1], 0), ...pmAt(F, all[j][0], all[j][1], 0), ...pmAt(F, all[k][0], all[k][1], 0), col, F.N);
  const m0 = b.mark(), edge = ppEdgeOf(col);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(V), [])) b.tri(...pmAt(F, pts[i][0], pts[i][1], -0.24), ...pmAt(F, pts[j][0], pts[j][1], -0.24), ...pmAt(F, pts[k][0], pts[k][1], -0.24), col, nN);
  // (Its cut edge: a strip round the outline from the front face back to the back one.)
  for (let i = 1; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; b.quad(pmAt(F, p[0], p[1], 0), pmAt(F, p[0], p[1], -0.24), pmAt(F, q[0], q[1], -0.24), pmAt(F, q[0], q[1], 0), edge, -1); }
  b.unshaded(m0);
}
