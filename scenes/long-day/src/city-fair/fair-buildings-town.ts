// What the scene keeps as code of src_world/designs/themes/fair-buildings-town.ts, which says what it
// draws: what is drawn most often, what other modules use, and what the design tables have no form
// for.
import { BAY } from "../facade.ts";
import { FACADE_KINDS, FACADE_PALE_GLASS } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";

export type FrRand = () => number;
export type FrPt = readonly [number, number];
// The palette: the walls' white, the trims' gold, coral and aqua, glass, the pedestals' grey and the
// lamps' warm light.
export const FR = {
  white: 0xf8f6f0, offWhite: 0xe6ecef, aqua: 0x9fd8d6, teal: 0x6ec8c4, gold: 0xe0b450, coral: 0xf08a6e,
  glass: 0x6aa6c8, grey: 0xc8ccd0, steel: 0xd8dde2, lamp: 0xfff0c0, navy: 0x3f7fb8,
};
export const frRange = (r: FrRand, a: number, b: number) => a + (b - a) * r();

// ---- solids -------------------------------------------------------------------------------------
// The walls round outline p from y0 to y1, of facade `tile` (variant v) `floors` storeys high, its
// windows running on round the corners, their glass the fair's blue (facadetiles.ts FACADE_PALE_GLASS).
export function frWalls(s: Batch, p: FrPt[], y0: number, y1: number, color: number, tile: number, floors: number, v = 0) {
  let u = 0;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az) / BAY;
    s.wall(ax, az, bx, bz, y0, y1, color, tile + FACADE_KINDS * v + FACADE_PALE_GLASS, u, L, 0, floors);
    u += L;
  }
}
// A flat slab of outline p (convex) from y0 to y1: its edge and its top, a fan from its middle.
export function frSlab(s: Batch, p: FrPt[], y0: number, y1: number, color: number) {
  const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cz = p.reduce((a, q) => a + q[1], 0) / p.length;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], nx = -(bz - az), nz = bx - ax, l = Math.hypot(nx, nz) || 1;
    s.tri(ax, y0, az, bx, y0, bz, bx, y1, bz, color, [nx / l, 0, nz / l]); s.tri(ax, y0, az, bx, y1, bz, ax, y1, az, color, [nx / l, 0, nz / l]);
    s.tri(cx, y1, cz, ax, y1, az, bx, y1, bz, color);
  }
}
// A starburst on a stalk: gold spokes through a bead at (x, y, z), each reaching out both ways.
export function frStarburst(s: Batch, x: number, y: number, z: number, r: number, rnd: FrRand) {
  for (let i = 0; i < 6; i++) {
    const yaw = rnd() * Math.PI * 2, tilt = frRange(rnd, -1.2, 1.2), L = r * frRange(rnd, 0.6, 1);
    s.boxR(x, y, z, 2 * L, 0.06, 0.06, FR.gold, 0, yaw, tilt);
  }
  s.ico(x, y, z, r * 0.18, FR.gold);
}

// ---- the street ---------------------------------------------------------------------------------
// frTree draws a lollipop tree at (x, y, z): a straight trunk and a round crown on it, no taller than
// FR_TREE_H with a crown no wider than FR_TREE_R, so it stays under the monorail's beam.
const FR_BALL: readonly (readonly [number, number])[] = [[0, 0], [0.62, 0.1], [0.92, 0.3], [1, 0.5], [0.92, 0.7], [0.62, 0.9], [0, 1]];
const FR_TREE_H = 5.2, FR_TREE_R = 1.25;
export function frTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number) {
  h = Math.min(h, FR_TREE_H); r = Math.min(r, FR_TREE_R);
  s.tubeSeg(x, y + h * 0.33, z, 0.12, h * 0.66, 0x8a6a4a, 6, 0, 0, x * 1.7 + z);   // (its ends are inside the crown and the tub)
  s.lathe("frBall", FR_BALL, x, y + h * 0.6, z, r * 0.95, r * 1.9, color, 10, x * 1.7 + z);
}
