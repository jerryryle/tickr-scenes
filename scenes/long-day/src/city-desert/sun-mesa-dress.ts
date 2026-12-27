// What Sun Mesa's dressing (src_world/designs/dress/desert-sun-mesa.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { Recipe } from "../contents.ts";
import type { CityMover } from "../citymovers.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { DC } from "../decor.ts";

// A front's own wall: u runs from its left end as the street sees it, y up and `o` out from its line, in the recipe's frame.
export interface SmnWall { w: number; at(u: number, y: number, o: number): [number, number, number] }
// A tube from (u0, y0) to (u1, y1) on the wall, `t` wide, standing `o` out: its front and, as a second thin face, its upper side.
export function smnTube(W: SmnWall, u0: number, y0: number, u1: number, y1: number, o: number, t: number, c: number) {
  const L = DC.lamps, l = Math.hypot(u1 - u0, y1 - y0) || 1, a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  const P = (u: number, y: number) => W.at(u, y, o), p = P(u0 - a - b, y0 - b + a), q = P(u0 - a + b, y0 - b - a), r = P(u1 + a + b, y1 + b - a), v = P(u1 + a - b, y1 + b + a);
  L.tri(...p, ...q, ...r, c, [0, 0, -1], true); L.tri(...p, ...r, ...v, c, [0, 0, -1], true);
}
// A square bar from one point to another, `t` thick, its ends left open.
export function smnBar(s: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, c: number) {
  const d = [x1 - x0, y1 - y0, z1 - z0], l = Math.hypot(...d) || 1, [a, b, e] = d.map((q) => q / l), f = Math.hypot(a, e), h = t / 2, p = f > 0.01 ? [-e / f, 0, a / f] : [1, 0, 0], q = [b * p[2] - e * p[1], e * p[0] - a * p[2], a * p[1] - b * p[0]];
  const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([m, n]) => [0, 1, 2].map((i) => (p[i] * m + q[i] * n) * h));
  for (let i = 0; i < 4; i++) { const u = C[i], v = C[(i + 1) % 4], n: [number, number, number] = [u[0] + v[0], u[1] + v[1], u[2] + v[2]]; s.tri(x0 + u[0], y0 + u[1], z0 + u[2], x0 + v[0], y0 + v[1], z0 + v[2], x1 + v[0], y1 + v[1], z1 + v[2], c, n); s.tri(x0 + u[0], y0 + u[1], z0 + u[2], x1 + v[0], y1 + v[1], z1 + v[2], x1 + u[0], y1 + u[1], z1 + u[2], c, n); }
}

// ---- roadside figures -----------------------------------------------------------------------------------
export const SMN_ATOM_H = 1.5;   // m: a turning atom's radius
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const smnPose1 = (at: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = at[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + (r.h as number) + SMN_ATOM_H * 0.96; p.yaw = t * (i % 2 ? 0.9 : -0.8) + i; };
