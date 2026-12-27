// What Fogcrest's dressing (src_world/designs/dress/coastal-fogcrest.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { Batch } from "../geom.ts";
import { FOG_AT } from "./fogcrest-look.ts";

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// A wall that a sign lies on: u m to the right as one faces it, a height, and d m out from it.
type FogP = readonly [number, number, number];
export type FogWall = (u: number, y: number, d: number) => FogP;
// A flat face of a convex outline in [u, y], d m out, which shines in its colour after dark if `lit`.
export function fogFlat(s: Batch, P: FogWall, q: readonly (readonly [number, number])[], d: number, c: number, lit = true) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], 0, t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, lit);
  if (lit) s.aux.set(0, 0, -1);
}
// A flat bar from one point to another, t m wide.
export function fogStick(s: Batch, P: FogWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, lit = true) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  fogFlat(s, P, [[u0 + b, y0 - a], [u1 + b, y1 - a], [u1 - b, y1 + a], [u0 - b, y0 + a]], d, c, lit);
}
// A body of six sides about (x, z): its rings from the foot up, each with its height, its radius and the colour of the band above.
export function fogTurned(s: Batch, x: number, z: number, R: readonly (readonly [number, number, number])[], lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 6; j++) {
    const [y, r, c] = R[i], [Y, q] = R[i + 1], A = (k: number, g: number, e: number) => [x + Math.cos(k * Math.PI / 3) * g, e, z + Math.sin(k * Math.PI / 3) * g] as const, b = (j + 0.5) * Math.PI / 3, n = [Math.cos(b) * (Y - y), r - q, Math.sin(b) * (Y - y)] as const;
    if (r) s.tri(...A(j, r, y), ...A(j + 1, r, y), ...A(j, q, Y), c, n, lit);
    if (q) s.tri(...A(j + 1, r, y), ...A(j + 1, q, Y), ...A(j, q, Y), c, n, lit);
  }
  if (lit) s.aux.set(0, 0, -1);
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const fogPose1: CityMover["pose"] = (t, _i, p) => { p.x = FOG_AT.round[0]; p.z = FOG_AT.round[1]; p.yaw = t * 0.45; p.y = 0.2; };
