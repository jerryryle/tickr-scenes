// What Pleasantville's dressing (src_world/designs/dress/mainstreet-pleasantville.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import { MoverPath } from "../citymovers.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import type { Recipe } from "../contents.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

// What `fn` draws shines in its own colour after dark (facade.ts, aux.z -6), or as a warm lamp (-2).
export function pleGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }

// ---- flat shapes on a wall ------------------------------------------------------------------------
// A wall of a trimmed piece, read as a picture: u runs from its left end as seen from the street, y is
// the height and `out` stands off it. L is its length.
export interface PleWall { L: number; at(u: number, y: number, out: number): [number, number, number]; n: readonly [number, number, number] }
export function pleFan(s: Batch, W: PleWall, pts: [number, number][], out: number, c: number, lit = false) {
  const p = pts.map(([u, y]) => W.at(u, y, out));
  pleGlow(s, () => { for (let i = 1; i + 1 < p.length; i++) s.tri(...p[0], ...p[i], ...p[i + 1], c, W.n, lit); }, lit ? -6 : -1);
}
export const pleRect = (s: Batch, W: PleWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, lit = false) => pleFan(s, W, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], out, c, lit);

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const plePose1 = (at: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = at[i], h = r.at!; p.x = h[0]; p.z = h[1]; p.y = (r.y as number) + 1; p.yaw = t * 0.63 + i; };
export const plePose2 = (pleRound: MoverPath): CityMover["pose"] => {
  const fly = (t: number, i: number, p: MoverPose, y: number) => { pleRound.at(t * 9 + i * pleRound.length / 3, p); p.y = y + Math.sin(t * 0.7 + i * 2) * 1.8; };
  return (t, i, p) => { fly(t, i, p, 33); p.yaw = t * 0.5; p.roll = Math.sin(t * 0.9 + i) * 0.12; p.pitch = Math.cos(t * 0.8 + i) * 0.1; };
};
export const plePose3 = (hops: MoverPath[]): CityMover["pose"] => (t, i, p) => { const h = hops[i >> 1]; h.at(t * 1.7 + (i % 2) * h.length / 2, p); p.roll = Math.sin(t * 3) * 0.08; p.y = CURB_H; };
export const plePose4: CityMover["pose"] = (t, _i, p) => { p.x = -84; p.z = 151; p.y = 12; p.yaw = t * 0.78; };
export const plePose5 = (pleRound: MoverPath): CityMover["pose"] => {
  const fly = (t: number, i: number, p: MoverPose, y: number) => { pleRound.at(t * 9 + i * pleRound.length / 3, p); p.y = y + Math.sin(t * 0.7 + i * 2) * 1.8; };
  return (t, i, p) => { fly(t, i, p, 32); p.yaw = 0; p.roll = Math.PI; };
};
export const plePose6: CityMover["pose"] = (t, i, p) => { p.x = i ? 350 : 356; p.z = i ? 168 : 146; p.y = 3; p.yaw = t * (i % 2 ? 0.21 : -0.17) + i * 1.7; p.pitch = 0.5 + 0.16 * Math.sin(t * 0.3 + i); };
