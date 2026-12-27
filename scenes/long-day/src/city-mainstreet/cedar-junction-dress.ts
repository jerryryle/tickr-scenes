// What Cedar Junction's dressing (src_world/designs/dress/mainstreet-cedar-junction.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { Batch } from "../geom.ts";

export type CdjP = readonly [number, number, number];
export function cdjTurned(b: Batch, n: number, x: number, z: number, T: CdjTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): CdjP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o), 1, Math.sin(o)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
type CdjTurn = readonly (readonly [y: number, r: number, c: number])[];
