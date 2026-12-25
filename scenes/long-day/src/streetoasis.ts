// What Palm Vista's buildings share (src/streetoasishouses.ts, streetoasisshops.ts and streetoasistowers.ts): roofs bent from one thin plate, walls of
// pierced blocks, piers of desert stone, and the plants of a dry garden.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { Batch } from "./geom.ts";
import type { Building } from "./streetbuild.ts";
import type { SbFace } from "./streetblocks.ts";
import { shade } from "./colour.ts";
import { hash2 } from "./rng.ts";
import { frontPt } from "./shapes.ts";
import { sbPlain, sbQ, sbTri, sbWall } from "./streetblocks.ts";

const OAC_LEAF = [0x7f9a5c, 0x9ab46a, 0x5f8a58, 0xa8b88a], OAC_BLOOM = [0xe0408a, 0xf07a3c, 0xf4c23c, 0xd84a5a];
const oacR = (v: number, k: number) => hash2(Math.round(v * 41), k, 0x6f, 0x0ac5);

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
// The points of an arc from t0 to t1 with its ends at y and its crown `rise` higher (or lower, below 0), for oacPlate.
export const oacArc = (t0: number, t1: number, y: number, rise: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const k = i / n * 2 - 1; return [t0 + (t1 - t0) * i / n, y + rise * (1 - k * k)]; });
// The points of n folds from t0 to t1, between y and y + rise.
export const oacFolds = (t0: number, t1: number, y: number, rise: number, n: number): [number, number][] => Array.from({ length: 2 * n + 1 }, (_, i) => [t0 + (t1 - t0) * i / (2 * n), y + (i % 2) * rise]);
// The wall between a flat height y0 and a bent roof's underside `line`, as a gable under it.
export function oacUnder(F: SbFace, line: readonly (readonly [number, number])[], y0: number, o: number, c: number) {
  for (let i = 1; i < line.length; i++) { const [a, p] = line[i - 1], [b, q] = line[i]; if (p > y0) sbTri(F, [a, o, y0], [b, o, Math.max(y0, q)], [a, o, p], [0, 1, 0], c); if (q > y0 || p > y0) sbTri(F, [a, o, y0], [b, o, y0], [b, o, Math.max(y0 + 0.001, q)], [0, 1, 0], c); }
}
// A wall of pierced blocks over t0..t1 and y0..y1 at `o`: its wall in c, and its holes in `hole` a hair before it, of one of three shapes (diamonds, squares in
// a ring of wall, or triangles). 2 triangles a hole and `every` m a block.
export function oacBreeze(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, hole: number, kind: number, every = 0.8) {
  const n = Math.max(1, Math.round((t1 - t0) / every)), m = Math.max(1, Math.round((y1 - y0) / every)), w = (t1 - t0) / n, h = (y1 - y0) / m, e = o + 0.015;
  sbQ(F, t0, t1, o, y0, y1, c);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = t0 + (i + 0.5) * w, b = y0 + (j + 0.5) * h, x = w * 0.4, y = h * 0.4;
    if (kind % 3 === 0) { sbTri(F, [a - x, e, b], [a, e, b - y], [a + x, e, b], [0, 1, 0], hole); sbTri(F, [a - x, e, b], [a + x, e, b], [a, e, b + y], [0, 1, 0], hole); }
    else if (kind % 3 === 1) sbQ(F, a - x * 0.8, a + x * 0.8, e, b - y * 0.8, b + y * 0.8, hole);
    else { const k = (i + j) % 2 ? 1 : -1; sbTri(F, [a - x, e, b - k * y], [a + x, e, b - k * y], [a, e, b + k * y], [0, 1, 0], hole); }
  }
}
// A pier or a low wall of desert stone, its front at `o` and its back at `back`, with a flat top. 8 triangles.
export function oacStone(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, back: number, c: number) {
  const tile = sbPlain("stone"), v = (y1 - y0) / 3.2, u = (l: number) => Math.max(1, Math.round(l / 3.4));
  sbQ(F, t0, t1, o, y0, y1, c, tile, 0, u(t1 - t0), 0, v);
  sbWall(F, t0, back, t0, o, -1, 0, y0, y1, shade(c, 0.94), tile, 0, u(o - back), 0, v); sbWall(F, t1, o, t1, back, 1, 0, y0, y1, shade(c, 0.94), tile, 0, u(o - back), 0, v);
  sbTri(F, [t0, back, y1], [t1, back, y1], [t1, o, y1], [0, 0, 1], shade(c, 1.08)); sbTri(F, [t0, back, y1], [t1, o, y1], [t0, o, y1], [0, 0, 1], shade(c, 1.08));
}
// A plant of a dry garden at (a, n) of the building's side, on y: an agave (0), a barrel cactus (1), a tall cactus with arms (2), a flowering bush (3) or a pale
// boulder (4). `h` is its height. About 40 triangles for a bush and 50 for a tall cactus.
export function oacPlant(b: Building, s: Batch, a: number, n: number, y: number, h: number, kind: number, v: number) {
  const [x, z] = frontPt(b.side, a, n), c = OAC_LEAF[Math.floor(oacR(v, 1) * 4)], turn = oacR(v, 2) * 6;
  if (kind === 0) for (let i = 0; i < 7; i++) {
    const r = turn + i * 0.9, q = h * 0.85, p = r + 1.57, w = h * 0.16, dx = Math.cos(r), dz = Math.sin(r);
    s.tri(x + Math.cos(p) * w, y, z + Math.sin(p) * w, x - Math.cos(p) * w, y, z - Math.sin(p) * w, x + dx * q, y + h * (0.6 + 0.4 * (i % 2)), z + dz * q, shade(c, 0.9 + 0.2 * (i % 2)), [-dx, 1, -dz], true);
  }
  else if (kind === 1) s.ico(x, y + h * 0.45, z, h * 0.5, shade(c, 0.9), 1, v);
  else if (kind === 2) {
    const g = shade(OAC_LEAF[2], 0.92 + 0.16 * oacR(v, 3)), r = h * 0.07; s.tubeSeg(x, y + h / 2, z, r, h, g, 5);
    for (const [k, at, up] of [[1, 0.42, 0.36], [-1, 0.56, 0.28]]) { const dx = Math.cos(turn) * k * h * 0.17, dz = Math.sin(turn) * k * h * 0.17; s.box(x + dx / 2, y + h * at, z + dz / 2, Math.abs(dx) + r, r * 1.5, Math.abs(dz) + r, g); s.tubeSeg(x + dx, y + h * (at + up / 2), z + dz, r * 0.8, h * up, g, 4); }
  }
  else if (kind === 3) { s.ico(x, y + h * 0.42, z, h * 0.52, c, 0.85, v); s.ico(x + h * 0.1, y + h * 0.7, z + h * 0.1, h * 0.36, OAC_BLOOM[Math.floor(oacR(v, 4) * 4)], 0.7, v + 1); }
  else s.ico(x, y + h * 0.3, z, h * 0.62, [0xe0c4a0, 0xd0ae8c, 0xeadcc4][Math.floor(oacR(v, 5) * 3)], 0.62, v);
}
