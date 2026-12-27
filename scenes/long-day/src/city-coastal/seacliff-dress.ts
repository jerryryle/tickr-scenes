// What Seacliff's dressing (src_world/designs/dress/coastal-seacliff.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import type { Batch } from "../geom.ts";

// ---- walls ------------------------------------------------------------------------------------------
export type SclP = readonly [number, number, number];
export type SclWall = (u: number, y: number, d: number) => SclP;   // the point u m to the right and y m up on a wall and d m out of it
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
export function sclFace(s: Batch, P: SclWall, q: readonly SclP[], n: SclP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(...n), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(...p));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}

// ---- what the script places -----------------------------------------------------------------------
// The windmills stand on the headland's lawn and at the ends of three streets, past East Road; the yaw is the way the sails face.
export const SCL_MILLS: [x: number, z: number, yaw: number][] = [[-574, 30, Math.PI], [-556, 36, Math.PI], [-538, 40, Math.PI], [757, 165, Math.PI], [757, 57, Math.PI], [757, -171, Math.PI]];
export const SCL_RINGS: [x: number, z: number, y: number, r: number][] = [[-640, 57, 78, 26], [-300, 0, 92, 60], [-10, 57, 42, 55], [305, -60, 78, 60], [-400, 560, 46, 60], [200, 520, 46, 70], [-300, -600, 46, 60]];
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const sclPose1 = (plan: CityPlan): CityMover["pose"] => (t, i, p) => { const [x, z, a] = SCL_MILLS[i]; p.x = x + Math.cos(a) * 3.95; p.z = z - Math.sin(a) * 3.95; p.y = plan.ground.at(x, z) + 11.3; p.yaw = a; p.roll = t * (0.55 + 0.05 * (i % 3)) + i; };
export const sclPose2: CityMover["pose"] = (t, i, p) => { const [x, z, y, r] = SCL_RINGS[Math.floor(i / 5)], k = i % 5, w = 8.4 / r * (i % 2 ? 1 : -1), a = t * w + k * 1.3 + i, q = r * (0.7 + 0.12 * k); p.x = x + Math.cos(a) * q; p.z = z + Math.sin(a) * q; p.y = y + k * 1.6 + Math.sin(t * 0.4 + i) * 2; p.yaw = -a - Math.sign(w) * Math.PI / 2; p.roll = 0.35 * Math.sign(w) + 0.2 * Math.sin(t * 3.1 + i); p.scale = 1.25; };
