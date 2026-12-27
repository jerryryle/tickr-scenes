// What Empire Point's dressing (src_world/designs/dress/metro-empire-point.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { Recipe } from "../contents.ts";
import type { Batch } from "../geom.ts";
import type { Rect } from "../shapes.ts";

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint: u runs along it from its left as the street sees it, o out from it.
export interface EmpWall { ax: number; az: number; dx: number; dz: number; len: number }
export function empWall(r: Rect, side: number): EmpWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
export const empAt = (w: EmpWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
export function empQuad(s: Batch, w: EmpWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) {
  s.quad(empAt(w, u0, y0, o), empAt(w, u1, y0, o), empAt(w, u1, y1, o), empAt(w, u0, y1, o), c, tile);
}
// A slab on a wall, from o0 to o out of it: its front, and those of its other faces that can be seen,
// so that a piece costs 2 triangles a face and none for what is hidden.
export const EMP_T = 1, EMP_B = 2, EMP_E = 4, EMP_K = 8;   // top, underside, ends, back
export function empSlab(s: Batch, w: EmpWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
  const P = (u: number, y: number, n: number) => empAt(w, u, y, n);
  empQuad(s, w, u0, u1, y0, y1, o, c, tile);
  if (faces & EMP_T) s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
  if (faces & EMP_B) s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
  if (faces & EMP_E) { s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
  if (faces & EMP_K) s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, -1);
}

// ---- on the buildings -----------------------------------------------------------------------------
// The side of something that stands out of a wall at u from o0 to o1, which faces along the wall one way (k 1) or the other (-1), as a wall of its own.
export function empSideOn(w: EmpWall, u: number, o0: number, o1: number, k: number): EmpWall { const [ax, , az] = empAt(w, u, 0, k > 0 ? o1 : o0); return { ax, az, dx: w.dz * k, dz: -w.dx * k, len: o1 - o0 }; }

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a dark tapered shaft with a torch of lit ivory opening upward in steps.
export function empFrustum(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const empPose1 = (W: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = W[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = r.y as number; p.yaw = t * 0.9 + i * 1.7; };
export const empPose2 = (S: Recipe[]): CityMover["pose"] => (t, i, p) => { const r = S[i >> 1], [x, z, rot] = r.at!, d = i % 2 ? 8.9 : -8.9, u = (t / 9 + i * 0.37) % 2, k = r.tower === 1 ? 1 : 0.62; p.x = x + Math.cos(rot) * d; p.z = z - Math.sin(rot) * d; p.yaw = rot; p.y = 27 + (36 * k - 14) * (u < 1 ? u : 2 - u); };
export const empPose3 = (M: Recipe): CityMover["pose"] => (t, i, p) => { p.x = M.at![0]; p.z = M.at![1]; p.y = 130; p.yaw = t * 0.11 + i * 2.1; p.pitch = -0.75 - 0.25 * Math.sin(t * 0.17 + i * 2); };
