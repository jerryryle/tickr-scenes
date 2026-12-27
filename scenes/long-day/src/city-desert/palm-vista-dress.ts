// What Palm Vista's dressing (src_world/designs/dress/desert-palm-vista.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import { MoverPath } from "../citymovers.ts";
import type { CityMover } from "../citymovers.ts";
import type { Recipe } from "../contents.ts";
import { Batch } from "../geom.ts";
import { PVI_TOWER } from "./palm-vista-look.ts";

// What `fn` draws shines in its own colour after dark (facade.ts, aux.z -6), or as a warm lamp (-2).
export function pviGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }

// ---- flat shapes on a wall ------------------------------------------------------------------------
// A wall read as a picture: u runs from its left end as seen from the street, y is the height and `out`
// stands off it. L is its length.
export interface PviWall { L: number; at(u: number, y: number, out: number): [number, number, number]; n: PviV }
export type PviV = readonly [number, number, number];
type PviN = readonly number[];
export type PviPt = [number, number];
export function pviFan(s: Batch, W: PviWall, pts: PviPt[], out: number, c: number, lit = false) {
  const p = pts.map(([u, y]) => W.at(u, y, out));
  for (let i = 1; i + 1 < p.length; i++) pviTri(s, p[0], p[i], p[i + 1], c, W.n, lit);
}
// A triangle, seen from the side `up`, lit after dark or not.
export function pviTri(s: Batch, a: PviN, b: PviN, c: PviN, col: number, up: PviV, lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  s.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col, up, lit); s.aux.set(0, 0, -1);
}

// ---- pools --------------------------------------------------------------------------------------------
export const PVI_FLOAT = 0.5;   // m: the pools' water over the road

// ---- what moves ---------------------------------------------------------------------------------------
// Where a pool's divers stand, in its own frame.
export const pviBoard = (r: Recipe): [number, number, number] => [-(r.w as number) / 2 + 2.6, (r.w as number) >= 13 ? 5.2 : 1.1, -(r.d as number) / 2 + 0.7];
// A point of a recipe's frame, in the world.
export const pviOut = (r: Recipe, x: number, z: number) => { const [ox, oz, a] = r.at!, c = Math.cos(a), s = Math.sin(a); return [ox + c * x + s * z, oz - s * x + c * z]; };
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const pviPose1 = (at: { path: MoverPath; s: number; }[]): CityMover["pose"] => (t, i, p) => { at[i].path.at(at[i].s + t * 4, p); p.y = 19.95; p.roll = Math.sin(t * 1.1 + i * 2) * 0.06; };
export const pviPose2 = (at: Recipe[]): CityMover["pose"] => (t, i, p) => {
        const r = at[i], [x, y, z] = pviBoard(r), T = y > 2 ? 1.5 : 1.0, u = (t + i * 2.3) % 8 - 4, w = Math.max(0, Math.min(1, u / T)), yaw = r.at![2], q = pviOut(r, x, z + 0.2 + w * 2.4), top = y > 2 ? 1.2 : 1.6;
        p.x = q[0]; p.z = q[1]; p.y = y + (u < 0 ? Math.max(0, Math.sin(t * 5)) * (u > -1.2 ? 0.14 : 0) : (PVI_FLOAT - y - 1.6) * w * w + top * 4 * w * (1 - w)); p.yaw = yaw - Math.PI / 2; p.pitch = u > 0 ? -w * Math.PI * (y > 2 ? 3 : 1) : 0; p.show = u < T;
        const g = p.pitch, o = 0.95 * Math.sin(g); p.y += 0.95 - 0.95 * Math.cos(g); p.x += o * Math.cos(p.yaw); p.z -= o * Math.sin(p.yaw);
      };
export const pviPose3 = (water: (readonly [Recipe, number, 1] | readonly [Recipe, number, -1])[]): CityMover["pose"] => (t, i, p) => { const [r, x, k] = water[i], [a, b] = pviOut(r, x + k * Math.sin(t * 0.5 + i) * 0.4, -0.5 + Math.cos(t * 0.37 + i) * 0.3); p.x = a; p.z = b; p.y = PVI_FLOAT + 0.04 + k * 0.012; p.yaw = r.at![2] + (k > 0 ? 0 : Math.PI); };
export const pviPose4 = (pools: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = pools[i], [x, z] = pviOut(r, (r.w as number) * 0.16 + Math.sin(t * 0.21 + i) * 0.9, -0.4 + Math.sin(t * 0.16 + i * 2) * 0.5); p.x = x; p.z = z; p.y = PVI_FLOAT + 0.1 + Math.sin(t * 1.4 + i) * 0.04; p.yaw = t * 0.16 + i; };
export const pviPose5: CityMover["pose"] = (t, i, p) => { p.x = PVI_TOWER[0]; p.z = PVI_TOWER[1]; p.y = 24; p.yaw = t * (i ? 0.2 : -0.16) + i * 2; p.pitch = 0.55 + 0.15 * Math.sin(t * 0.3 + i); };
