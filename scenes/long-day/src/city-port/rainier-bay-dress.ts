// What Rainier Bay's dressing (src_world/designs/dress/port-rainier-bay.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { Batch } from "../geom.ts";
import { newPath } from "../kit/dress.ts";

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint (0 +z, 1 +x, 2 -z, 3 -x): u runs along it from its left as the street sees
// it, and o out from it.
export interface RaiWall { ax: number; az: number; dx: number; dz: number; len: number }
export const raiAt = (w: RaiWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
// A four-sided piece with its left and right edges at u0 and u1, from height y0 and o0 out of the wall to y1 and o1.
export function raiQuad(s: Batch, w: RaiWall, u0: number, u1: number, y0: number, y1: number, o0: number, c: number, tile = -1, o1 = o0) {
  s.quad(raiAt(w, u0, y0, o0), raiAt(w, u1, y0, o0), raiAt(w, u1, y1, o1), raiAt(w, u0, y1, o1), c, tile);
}

// ---- what hangs on the fronts ------------------------------------------------------------------------
// A wall that signs stand on: u to the right as the street sees it, y up and d out of it.
export type RaiFace = (u: number, y: number, d: number) => [number, number, number];
// A flat piece by its corners in order, facing out of the wall. Every corner is in sight of the first.
export function raiFlat(s: Batch, P: RaiFace, pts: readonly (readonly [number, number])[], d: number, c: number, tile = -1) {
  const O = P(0, 0, 0), n = P(0, 0, 1).map((v, i) => v - O[i]) as [number, number, number]; s.aux.set(0, 0, tile);
  for (let i = 1; i + 1 < pts.length; i++) s.tri(...P(pts[0][0], pts[0][1], d), ...P(pts[i][0], pts[i][1], d), ...P(pts[i + 1][0], pts[i + 1][1], d), c, n, tile !== -1);
  s.aux.set(0, 0, -1);
}

// ---- landmarks ----------------------------------------------------------------------------------
// The wheel's frame; the wheel itself turns (movers). And where each stands, with its turn about y.
export const RAI_WHEEL: [number, number, number] = [782, 296, 0.9], RAI_WHEEL_Y = 18;

// ---- movers -------------------------------------------------------------------------------------
// The seaplanes' way: east along the river, south over Market Ave, west over 6th St and out over the sea, its
// corners rounded. The planes lean into their turns.
const RAI_WAY = [[-780, -560], [-300, -558], [300, -562], [640, -560], [715, -530], [745, -450], [746, 0], [745, 230], [715, 298], [640, 318], [200, 306], [-450, 306], [-820, 300], [-960, 180], [-1000, 0], [-980, -300], [-900, -500]];
const raiTrack = newPath(RAI_WAY.flatMap((_, i) => [0, 1, 2, 3, 4, 5].map((k) => {
  const [a, b, c, d] = [-1, 0, 1, 2].map((q) => RAI_WAY[(i + q + RAI_WAY.length) % RAI_WAY.length]), u = k / 6;
  return [0, 1].map((q) => b[q] + u * ((c[q] - a[q]) / 2 + u * (a[q] - 2.5 * b[q] + 2 * c[q] - d[q] / 2 + u * (1.5 * (b[q] - c[q]) + (d[q] - a[q]) / 2)))) as [number, number];
})), true);
// They skim the sea in the west and climb to 48 m before the town's first roofs.
const raiHeight = (x: number) => { const u = Math.min(1, Math.max(0, (x + 1000) / 400)); return 6 + 42 * u * u * (3 - 2 * u); };
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const raiPose1: CityMover["pose"] = (t, i, p) => {
        const s = t * 18 + i * raiTrack.length / 2; raiTrack.at(s + 14, p); const y1 = raiHeight(p.x), h1 = p.yaw; raiTrack.at(s - 14, p); const y0 = raiHeight(p.x), h0 = p.yaw, d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
        raiTrack.at(s, p); p.yaw = h0 + d / 2; p.y = raiHeight(p.x); p.pitch = Math.atan2(y1 - y0, 28); p.roll = -d * 1.4;
      };
export const raiPose2: CityMover["pose"] = (t, _i, p) => { p.x = RAI_WHEEL[0]; p.z = RAI_WHEEL[1]; p.yaw = RAI_WHEEL[2]; p.y = RAI_WHEEL_Y; p.pitch = t * Math.PI / 20; };
