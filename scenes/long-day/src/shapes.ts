// Small pure helpers the builders share: colour shading, rectangles, a block side's frontage
// points and a slab raised from a polygon. They live apart from the city builder (city.ts) so that
// the modules below it can use them without importing it.
import * as THREE from "three@0.187.0";
import type { Batch } from "./geom.ts";
import { inPoly } from "./citygraph.ts";

export function shade(c: number, f: number) {
  const r = Math.min(255, ((c >> 16) & 255) * f), g = Math.min(255, ((c >> 8) & 255) * f), b = Math.min(255, (c & 255) * f);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export const inset = (r: Rect, d: number): Rect => ({ x0: r.x0 + d, z0: r.z0 + d, x1: r.x1 - d, z1: r.z1 - d });
// Which street a lot edge faces: side index in facadeBox order (+z, +x, -z, -x), or -1.
export function streetSide(r: Rect, B: Rect, eps = 6): number {
  const d = [B.z1 - r.z1, B.x1 - r.x1, r.z0 - B.z0, r.x0 - B.x0];
  let best = -1, bd = eps;
  d.forEach((v, i) => { if (v < bd) { bd = v; best = i; } });
  return best;
}
// Yaw that turns a quad (facing +z) to face direction (dx, dz).
export const faceYaw = (dx: number, dz: number) => Math.atan2(dx, dz);
// (`tagged`: its top carries the batch's aux, such as a pavement's paving for the ground's shader:
// paving.ts applyModernPaving.)
export function slab(b: Batch, pts: [number, number][], y0: number, y1: number, color: number, tagged = false) {
  // The top: a fan from the first corner where the polygon is convex; otherwise ear-clipped (a
  // fan would cross a notch), each triangle wound as the polygon is.
  let sgn = 0, convex = true, A = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], r = pts[(i + 2) % pts.length];
    A += p[0] * q[1] - q[0] * p[1];
    const cr = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
    if (Math.abs(cr) > 1e-6) { const s = Math.sign(cr); if (sgn && s !== sgn) convex = false; sgn = s; }
  }
  if (convex) for (let i = 1; i + 1 < pts.length; i++) b.tri(pts[0][0], y1, pts[0][1], pts[i][0], y1, pts[i][1], pts[i + 1][0], y1, pts[i + 1][1], color, undefined, tagged);
  else for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const [p, q, r] = [pts[i], pts[j], pts[k]], t = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (t * A >= 0) b.tri(p[0], y1, p[1], q[0], y1, q[1], r[0], y1, r[1], color, undefined, tagged);
    else b.tri(p[0], y1, p[1], r[0], y1, r[1], q[0], y1, q[1], color, undefined, tagged);
  }
  if (y1 - y0 < 1e-6) return;
  // (Each wall faces out of the polygon: a hair off its middle that way is outside. Concave
  // polygons too, whose walls in a notch face back towards the middle.)
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az) || 1;
    let nx = (bz - az) / l, nz = -(bx - ax) / l;
    if (inPoly(pts, (ax + bx) / 2 + nx * 0.01, (az + bz) / 2 + nz * 0.01)) { nx = -nx; nz = -nz; }
    b.tri(ax, y0, az, bx, y0, bz, bx, y1, bz, color, [nx, 0, nz]); b.tri(ax, y0, az, bx, y1, bz, ax, y1, az, color, [nx, 0, nz]);
  }
}
// A block side in its goal's frame (facilities.ts, "site layouts"): node centre in chunk-local
// coordinates and the direction of travel. The right of travel (into the block) is
// RIGHT[dir].
export const FRONT_NODE: [number, number, number][] = [[9, 9, 0], [69, 69, 2], [9, 69, 1], [69, 9, 3]];
export const FWD: [number, number][] = [[1, 0], [0, -1], [-1, 0], [0, 1]];
export const RIGHT: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function frontPt(side: number, a: number, n: number): [number, number] {
  const [x, z, d] = FRONT_NODE[side];
  return [x + FWD[d][0] * a + RIGHT[d][0] * (9 + n), z + FWD[d][1] * a + RIGHT[d][1] * (9 + n)];
}
