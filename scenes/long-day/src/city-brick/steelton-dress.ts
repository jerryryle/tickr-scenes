// What Steelton's dressing (src_world/designs/dress/brick-steelton.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { shade } from "../colour.ts";
import type { Recipe } from "../contents.ts";
import type { Batch } from "../geom.ts";

// ---- walls and roofs of steel -----------------------------------------------------------------------
// The docks, the warehouses and the signs are drawn through a SteWall, which gives the point u m to the right and y m up
// on a wall and d m out of it. A roof is drawn through its front wall's, with d below 0.
export type SteP = readonly [number, number, number];
export type SteWall = (u: number, y: number, d: number) => SteP;
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
export function steFace(s: Batch, P: SteWall, q: readonly SteP[], n: SteP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
// A bar flat on a wall from one point to another, t m wide.
export function steFlatBar(s: Batch, P: SteWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A square girder in a wall's plane from one point to another, t m thick, its middle d m out: its four long sides, or with `light` its front and back alone.
export function steGirder(s: Batch, P: SteWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, light = false) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2, h = t / 2;
  steFlatBar(s, P, u0, y0, u1, y1, t, d + h, c);
  s.quad(P(u1 + b, y1 - a, d - h), P(u0 + b, y0 - a, d - h), P(u0 - b, y0 + a, d - h), P(u1 - b, y1 + a, d - h), c, -1); if (light) return;
  s.quad(P(u0 - b, y0 + a, d + h), P(u1 - b, y1 + a, d + h), P(u1 - b, y1 + a, d - h), P(u0 - b, y0 + a, d - h), c, -1);
  s.quad(P(u0 + b, y0 - a, d - h), P(u1 + b, y1 - a, d - h), P(u1 + b, y1 - a, d + h), P(u0 + b, y0 - a, d + h), shade(c, 0.85), -1);
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const stePose1 = (C: { r: Recipe; ground: number; }[]): CityMover["pose"] => (t, i, p) => {
        const { r, ground } = C[i];
        p.x = r.at![0]; p.z = r.at![1]; p.y = ground + (r.h as number) + 0.25;
        p.yaw = r.at![2] + Math.PI / 2 + t * (Math.PI * 2 / 240) + i * (Math.PI * 2 / 3);
      };
