// What Ferryport's dressing (src_world/designs/dress/port-ferryport.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { Batch } from "../geom.ts";

export type FypP = readonly [number, number, number];
export type FypWall = (u: number, y: number, d: number) => FypP;

// ---- shapes ---------------------------------------------------------------------------------------
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
export function fypFace(s: Batch, P: FypWall, q: readonly FypP[], n: FypP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
export const fypRect = (s: Batch, P: FypWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
export function fypBar(s: Batch, P: FypWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A round body of n facets about (x, z), turned by `turn`: its outline as height, radius and the colour of the band above.
type FypTurn = readonly (readonly [y: number, r: number, c: number])[];
export function fypTurned(b: Batch, n: number, x: number, z: number, T: FypTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): FypP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o) * (y1 - y0), r0 - r1, Math.sin(o) * (y1 - y0)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else if (r0 < 0.01) b.tri(...at(i, r0, y0), ...at(i, r1, y1), ...at(i + 1, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
