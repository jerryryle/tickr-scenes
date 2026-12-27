// The planting on New Harbor City's buildings (houses.ts, shops.ts and towers.ts): lawns and small trees on
// roofs and terraces, hedges in troughs, leaves that hang over an edge, and creepers up a wall. Each is a few flat shapes in two or three greens. Its
// storeys' boxes (gnBody and gnGround) are here too.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts. `v` varies a piece.
import type { Batch } from "../../../src/geom.ts";
import type { SbFace, SbRect } from "../../../src/streetblocks.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { gnHeads, gnLeaf, gnR, gnTree } from "../../../src/kit/garden.ts";
import { sbFace, sbFlat, sbGround, sbTri } from "../../../src/streetblocks.ts";

// A creeper that covers a wall from y0 up to about y1 over t0..t1, with a ragged top. The wall must be plain there. 2 triangles a column.
export function gnCreeper(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, v: number, every = 1.4) {
  const n = Math.max(2, Math.round((t1 - t0) / every)), w = (t1 - t0) / n, top = (i: number) => y0 + (y1 - y0) * (i === 0 || i === n ? 0.35 + 0.3 * gnR(v, i) : 0.6 + 0.4 * gnR(v, i));
  for (let i = 0; i < n; i++) { const a = t0 + i * w, c = gnLeaf(v, i + 80); sbTri(F, [a, o, y0], [a + w, o, y0], [a + w, o, top(i + 1)], [0, 1, 0], c); sbTri(F, [a, o, y0], [a + w, o, top(i + 1)], [a, o, top(i)], [0, 1, 0], shade(c, 0.93)); }
}
// A planted roof or terrace over R at y: a lawn, and `trees` small trees up to `h` tall kept 1.2 m in from its edge. (Its parapet, if any, is the drawer's.)
export function gnLawn(b: Building, s: Batch, R: SbRect, y: number, trees: number, h: number, v: number) {
  const F = sbFace(b, s, R, 0), w = R.a1 - R.a0, d = R.n1 - R.n0;
  sbFlat(F, 0.02, F.L - 0.02, -d + 0.02, -0.02, y + 0.05, shade(gnLeaf(v, 1), 0.95));
  if (w > 2.6 && d > 2.6) for (let i = 0; i < trees; i++) gnTree(b, s, R.a0 + 1.2 + (w - 2.4) * ((i + 0.2 + 0.6 * gnR(v, i + 100)) / trees), R.n0 + 1.2 + (d - 2.4) * gnR(v, i + 120), y, h * (0.7 + 0.3 * gnR(v, i + 140)), v + i);
}
export const gnGround: typeof sbGround = (b, s, R, y0, y1, c, skins, rec, win = -1) => { sbGround(b, s, R, y0, y1, c, skins, rec, win); gnHeads(b, s, R, y1, skins, rec); };
