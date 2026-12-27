// What the scene keeps as code of src_world/designs/themes/popup-works.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import "./popup-engineers.ts";   // (its pictures come first in the atlas: popup-print.ts ppTile)
import type { KgP2 } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";
import { ppTile } from "./popup-print.ts";

// c's channels times f.
export const ptwTone = (c: number, f: number) => { const k = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f)) << s; return k(16) | k(8) | k(0); };

// ---- The cereal-box house ----------------------------------------------------------------------------
// The letters, as strokes on a square of 1 with y down. They are ones that look wrong upside down.
const PTW_GLYPH: Record<string, number[][][]> = {
  R: [[[0, 1], [0, 0], [0.55, 0], [0.8, 0.13], [0.8, 0.4], [0.55, 0.53], [0, 0.53]], [[0.4, 0.53], [0.85, 1]]],
  K: [[[0, 0], [0, 1]], [[0.8, 0], [0, 0.56]], [[0.28, 0.4], [0.85, 1]]],
  P: [[[0, 1], [0, 0], [0.6, 0], [0.85, 0.15], [0.85, 0.42], [0.6, 0.57], [0, 0.57]]],
  Y: [[[0, 0], [0.42, 0.5], [0.85, 0]], [[0.42, 0.5], [0.42, 1]]],
};
// A stroke through points, w wide, as one outline whose corners are mitred and whose ends are cut square.
function ptwStroke(pts: KgP2[], w: number): KgP2[] {
  const side = (s: number) => pts.map((p, i) => {
    const dir = (a: KgP2, c: KgP2) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
    const d0 = dir(pts[Math.max(0, i - 1)], pts[Math.max(1, i)]), d1 = dir(pts[Math.min(pts.length - 2, i)], pts[Math.min(pts.length - 1, i + 1)]);
    const mx = d0[0] + d1[0], my = d0[1] + d1[1], k = s * w / (mx * mx + my * my), end = i === 0 ? -1 : i === pts.length - 1 ? 1 : 0;
    return [p[0] - my * k + end * d0[0] * w / 2, p[1] + mx * k + end * d0[1] * w / 2];
  });
  return [...side(1), ...side(-1).reverse()];
}
// A tile with letter `a` whole and letter `b` run off its right side, in one colour. (The colour is a
// hair short of opaque, so the strokes cast no paper shadow on each other: PpPaint.poly.)
const ptwLetters = (name: string, a: string, b: string, col: string) => ppTile(name, (p) => {
  [a, b].forEach((g, i) => { for (const line of PTW_GLYPH[g]) p.poly(ptwStroke(line.map(([u, v]) => [20 + i * 92 + u * 68, 22 + v * 84]), 20), col); });
});
// The prints: a ground colour (the wall's) and two tiles of letters in the other colour.
export const PTW_PRINTS = ([[KG.yellow, "rgba(226,50,38,0.98)"], [KG.red, "rgba(255,246,220,0.98)"], [KG.blue, "rgba(255,208,42,0.98)"]] as [number, string][])
  .map(([ground, col], i) => ({ ground, tiles: [ptwLetters(`ptw box RK ${i}`, "R", "K", col), ptwLetters(`ptw box PY ${i}`, "P", "Y", col)] }));

// ---- The tubes ---------------------------------------------------------------------------------------
// The seam that winds round a cardboard tube: a thin dark strip across the tile, corner to corner, so it
// joins on to itself when the tile repeats.
export const PTW_T_SEAM = ppTile("ptw tube seam", (p) => { for (const o of [-128, 0, 128]) p.poly([[o, 128], [o + 7, 128], [o + 135, 0], [o + 128, 0]], "rgba(70,40,18,0.5)"); });
