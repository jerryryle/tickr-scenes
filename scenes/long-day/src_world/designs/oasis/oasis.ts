// What Palm Vista's buildings share (houses.ts, shops.ts and towers.ts): roofs bent from one thin plate, walls of
// pierced blocks, piers of desert stone, and the plants of a dry garden.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { SbFace } from "../../../src/streetblocks.ts";
import { shade } from "../../../src/colour.ts";
import { sbPlain, sbQ, sbTri, sbWall } from "../../../src/streetblocks.ts";

// A thin roof bent along the front: `line` is its underside, [t, y] from left to right, and it runs from `back` (a negative o) out to `out`, `th` thick.
// Two points make a slope, three a butterfly or a gable, many a row of folds or, as an arc, a vault. 8 triangles a stretch, or 4 without its underside and its back.
export function oacPlate(F: SbFace, line: readonly (readonly [number, number])[], back: number, out: number, th: number, top: number, edge: number, under: number | null = null) {
  for (let i = 1; i < line.length; i++) {
    const [a, p] = line[i - 1], [b, q] = line[i], h: [number, number, number] = [-(q - p) / (b - a), 0, 1];
    sbTri(F, [a, back, p + th], [b, back, q + th], [b, out, q + th], h, top); sbTri(F, [a, back, p + th], [b, out, q + th], [a, out, p + th], h, top);
    sbTri(F, [a, out, p], [b, out, q], [b, out, q + th], [0, 1, 0], edge); sbTri(F, [a, out, p], [b, out, q + th], [a, out, p + th], [0, 1, 0], edge);
    if (under === null) continue;
    const d: [number, number, number] = [-h[0], 0, -1];
    sbTri(F, [a, back, p], [b, back, q], [b, out, q], d, under); sbTri(F, [a, back, p], [b, out, q], [a, out, p], d, under);
    sbTri(F, [a, back, p], [b, back, q], [b, back, q + th], [0, -1, 0], edge); sbTri(F, [a, back, p], [b, back, q + th], [a, back, p + th], [0, -1, 0], edge);
  }
  // (Its two ends.)
  for (const [k, [t, y]] of [[-1, line[0]], [1, line[line.length - 1]]] as const) { sbTri(F, [t, back, y], [t, out, y], [t, out, y + th], [k, 0, 0], edge); sbTri(F, [t, back, y], [t, out, y + th], [t, back, y + th], [k, 0, 0], edge); }
}
// The wall between a flat height y0 and a bent roof's underside `line`, as a gable under it.
export function oacUnder(F: SbFace, line: readonly (readonly [number, number])[], y0: number, o: number, c: number) {
  for (let i = 1; i < line.length; i++) { const [a, p] = line[i - 1], [b, q] = line[i]; if (p > y0) sbTri(F, [a, o, y0], [b, o, Math.max(y0, q)], [a, o, p], [0, 1, 0], c); if (q > y0 || p > y0) sbTri(F, [a, o, y0], [b, o, y0], [b, o, Math.max(y0 + 0.001, q)], [0, 1, 0], c); }
}
// A pier or a low wall of desert stone, its front at `o` and its back at `back`, with a flat top. 8 triangles.
export function oacStone(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, back: number, c: number) {
  const tile = sbPlain("stone"), v = (y1 - y0) / 3.2, u = (l: number) => Math.max(1, Math.round(l / 3.4));
  sbQ(F, t0, t1, o, y0, y1, c, tile, 0, u(t1 - t0), 0, v);
  sbWall(F, t0, back, t0, o, -1, 0, y0, y1, shade(c, 0.94), tile, 0, u(o - back), 0, v); sbWall(F, t1, o, t1, back, 1, 0, y0, y1, shade(c, 0.94), tile, 0, u(o - back), 0, v);
  sbTri(F, [t0, back, y1], [t1, back, y1], [t1, o, y1], [0, 0, 1], shade(c, 1.08)); sbTri(F, [t0, back, y1], [t1, o, y1], [t0, o, y1], [0, 0, 1], shade(c, 1.08));
}
