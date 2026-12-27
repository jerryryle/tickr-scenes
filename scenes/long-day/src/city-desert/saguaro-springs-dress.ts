// What Saguaro Springs' dressing (src_world/designs/dress/desert-saguaro-springs.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { shade } from "../colour.ts";
import { CITY_TRIM } from "../contents.ts";
import type { Recipe } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

const SAG_GREEN = [0x4f8a4a, 0x5f9a50, 0x457c52];
export const SAG_BLOOM = [0xe8307f, 0xf2c230, 0xff6a3c, 0xd03aa0];
export const SAG_GLOWS = -6;   // (the tag of what shines in its own colour after dark: facade.ts)

// ---- walls ----------------------------------------------------------------------------------------
// One side of a box of walls, its u running left to right as seen from outside (facade.ts facadeBox's
// sides), and `at` the point u along it and n m proud.
export interface SagSide { L: number; at(u: number, n: number): [number, number] }
export function sagSide(t: { x0: number; z0: number; x1: number; z1: number }, k: number): SagSide {
  const c = [[t.x0, t.z1], [t.x1, t.z1], [t.x1, t.z0], [t.x0, t.z0]], [ax, az] = c[k], [bx, bz] = c[(k + 1) % 4], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
  return { L, at: (u, n) => [ax + ux * u - uz * n, az + uz * u + ux * n] };
}
export function sagFlat(s: Batch, S: SagSide, u0: number, u1: number, y0: number, y1: number, n: number, c: number, tile: number, a0 = 0, aLen = 1, v0 = 0, vLen = 1) {
  const [ax, az] = S.at(u0, n), [bx, bz] = S.at(u1, n);
  s.wall(ax, az, bx, bz, y0, y1, c, tile, a0, aLen, v0, vLen);
}
// Plaster over a side of a building, from y0 to y1.
export const sagPlaster = (s: Batch, S: SagSide, y0: number, y1: number, c: number) => sagFlat(s, S, 0, S.L, y0, y1, 0.03, c, FACADE.BLANK, 0, S.L / 3.4, 0, (y1 - y0) / 3.4);
// What `draw` puts in a batch, its colours times k: over 1 they hold up in the shade and at dusk, before the lamps are lit.
let sagSpare: Batch | null = null;
export function sagBright(s: Batch, k: number, draw: (b: Batch) => void) { const b = sagSpare ??= new Batch(); draw(b); const m = b.take(); for (let i = 0; i < m.col.length; i++) m.col[i] *= k; s.stamp(m, 0, 0, 0, 0); }
// An upright box on a side from u0 to u1, its back on the wall and left out with its foot and, unless `top`, its top.
export function sagBlock(s: Batch, S: SagSide, u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, c: number, top = true, glow = false) {
  const P = (u: number, y: number, n: number) => { const [x, z] = S.at(u, n); return [x, y, z]; }, tag = glow ? SAG_GLOWS : -1;
  s.quad(P(u0, y0, n1), P(u1, y0, n1), P(u1, y1, n1), P(u0, y1, n1), c, tag);
  s.quad(P(u0, y0, n0), P(u0, y0, n1), P(u0, y1, n1), P(u0, y1, n0), c, tag);
  s.quad(P(u1, y0, n1), P(u1, y0, n0), P(u1, y1, n0), P(u1, y1, n1), c, tag);
  if (top) s.quad(P(u0, y1, n1), P(u1, y1, n1), P(u1, y1, n0), P(u0, y1, n0), c, tag);
}
// The space between lamps, which is wider in a chunk whose trim nears its limit, so that every building has some.
export const sagLean = (near: number, far: number) => CITY_TRIM.used > 1500 ? far : near;

// ---- plants ---------------------------------------------------------------------------------------
// A ribbed column, its lower part shining after dark with `glow`.
function sagColumn(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, n: number, turn: number, glow = 0) {
  const dark = shade(c, 0.7), P = (i: number, yy: number, k = 1) => { const a = turn + i / n * Math.PI * 2; return [x + Math.cos(a) * r * k, yy, z + Math.sin(a) * r * k]; }, cap = y + h, mid = y + h * glow;
  for (let i = 0; i < n; i++) {
    const q = i % 2 ? dark : c;
    if (glow) s.quad(P(i + 1, y), P(i, y), P(i, mid), P(i + 1, mid), q, SAG_GLOWS);
    s.quad(P(i + 1, mid), P(i, mid), P(i, cap), P(i + 1, cap), q, -1);
    const a = P(i, cap), b = P(i + 1, cap); s.tri(a[0], a[1], a[2], b[0], b[1], b[2], x, cap + r * 0.9, z, shade(q, 1.15), [a[0] + b[0] - 2 * x, r, a[2] + b[2] - 2 * z]);
  }
}
// (`low` is the least height of its arms, which on a pavement grow over people's heads.)
function sagSaguaro(s: Batch, x: number, y: number, z: number, h: number, c: number, rnd: () => number, lit: boolean, low = 0) {
  const r = h * 0.058, turn = rnd() * 6, a = rnd() * Math.PI * 2, arms = h > 5.5 ? 2 + Math.floor(rnd() * 2) : 2;
  sagColumn(s, x, y, z, r, h, c, 6, turn, lit ? 0.45 : 0);
  for (let i = 0; i < arms; i++) {
    const d = a + i * (arms === 2 ? Math.PI : 2.1) + rnd() * 0.5, lo = Math.max(h * 0.32, low) + h * 0.13 * i, out = r * 3.1, ax = x + Math.cos(d) * out, az = z + Math.sin(d) * out;
    s.boxR((x + ax) / 2, lo, (z + az) / 2, out + r * 0.9, r * 1.15, r * 1.15, shade(c, 0.85), 0, -d, 0);
    sagColumn(s, ax, lo - r * 0.5, az, r * 0.68, Math.min(h * (0.26 + rnd() * 0.16), h * 1.02 - lo), c, 4, turn + i);
  }
}
// A blade or a wand, seen from both sides.
export function sagBlade(s: Batch, x: number, y: number, z: number, d: number, out: number, h: number, w: number, c: number, tip?: number) {
  const ux = -Math.sin(d) * w, uz = Math.cos(d) * w, tx = x + Math.cos(d) * out, tz = z + Math.sin(d) * out, k = tip === undefined ? 1 : 0.8, mx = x + Math.cos(d) * out * k, mz = z + Math.sin(d) * out * k;
  for (const f of [-1, 1]) {
    const face = [-Math.cos(d) * f, 0.2 * f, -Math.sin(d) * f] as const;
    s.tri(x + ux, y, z + uz, x - ux, y, z - uz, mx, y + h * k, mz, c, face);
    if (tip !== undefined) s.tri(mx + ux * 1.6, y + h * k - 0.15, mz + uz * 1.6, mx - ux * 1.6, y + h * k - 0.15, mz - uz * 1.6, tx, y + h, tz, tip, face);
  }
}
export function sagPlant(s: Batch, v: number, h: number, x: number, y: number, z: number, rnd: () => number, low = 0) {
  const c = SAG_GREEN[Math.floor(rnd() * 3)];
  if (v < 2) sagSaguaro(s, x, y, z, h, c, rnd, v === 1, low);
  else if (v === 2) { const a = rnd() * 6; for (let i = 0; i < 8; i++) sagBlade(s, x, y, z, a + i * 0.785, h * (0.22 + 0.16 * rnd()), h * (0.75 + 0.25 * rnd()), 0.1, 0x6d8a48, 0xf04a24); }   // ocotillo
  else if (v === 3) {   // prickly pear: flat pads, in flower
    const a = rnd() * 3, pads: [number, number, number][] = [[0, 0.5, 0.62], [-0.55, 1.15, 0.5], [0.5, 1.25, 0.52], [0.05, 1.75, 0.42]];
    pads.forEach(([u, yy, r], i) => { const d = a + i * 0.8, px = x + Math.cos(a) * u, pz = z + Math.sin(a) * u, q = i % 2 ? c : shade(c, 1.2); for (const f of [-1, 1]) for (let k = 0; k < 4; k++) { const E = (j: number) => { const t = j % 6 * Math.PI / 3; return [px + Math.cos(d) * Math.cos(t) * r * 0.8, y + yy + Math.sin(t) * r, pz + Math.sin(d) * Math.cos(t) * r * 0.8]; }, A = E(0), B = E(k + 1), C = E(k + 2); s.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], q, [-Math.sin(d) * f, 0.1, Math.cos(d) * f]); } if (i) sagBud(s, px, y + yy + r, pz, 0.2, SAG_BLOOM[i % 3]); });
  } else { const a = rnd() * 6; for (let i = 0; i < 9; i++) sagBlade(s, x, y, z, a + i * 0.7, 0.72, 0.75 + (i % 2) * 0.5, 0.17, i % 2 ? 0x7fae9a : 0x6a9a88); if (h > 3) { s.cyl(x, y + h / 2, z, 0.05, h, 0x9a8a4a, 4); s.cone(x, y + h * 0.8, z, 0.42, h * 0.45, 0xf2d040, 5); } }   // agave, in flower
}

// ---- recipes --------------------------------------------------------------------------------------
// An eight-sided bead, for a flower head.
export function sagBud(s: Batch, x: number, y: number, z: number, r: number, c: number) {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, d = a + Math.PI / 2, ax = Math.cos(a) * r, az = Math.sin(a) * r, bx = Math.cos(d) * r, bz = Math.sin(d) * r; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * r, z, c, [ax + bx, k * r, az + bz]); }
}
export const SAG_PUMP_H = 15;

// ---- far off, and moving ----------------------------------------------------------------------------
export const sagHash = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const sagPose1 = (pumps: { x: number; z: number; rot: number; r: Recipe; }[]): CityMover["pose"] => (t, i, p) => { const P = pumps[i]; p.x = P.x; p.y = SAG_PUMP_H + 0.6; p.z = P.z; p.yaw = P.rot + Math.PI / 2 + Math.sin(t * 0.05 + i) * 0.25; p.roll = t * 1.5 + i; };
export const sagPose2 = (suns: { x: number; z: number; rot: number; r: Recipe; }[]): CityMover["pose"] => (t, i, p) => { const P = suns[i]; p.x = P.x; p.y = (P.r.y as number) + 12; p.z = P.z; p.yaw = P.rot + Math.PI / 2; p.roll = t * 0.25 + i; };
export const sagPose3 = (l: { x: number; z: number; rot: number; r: Recipe; }[], c: number): CityMover["pose"] => (t, i, p) => { const P = l[i]; p.x = P.x; p.y = CURB_H + (P.r.h as number); p.z = P.z; p.yaw = P.rot + Math.PI / 4 + Math.sin(t * 0.11 + i) * 0.5; p.roll = t * (1.6 + sagHash(i, c) * 1.6) + i; };
export const sagPose4 = (springs: { x: number; z: number; rot: number; r: Recipe; }[], LIFE: 84, each: 14): CityMover["pose"] => (t, i, p) => { const S = springs[i % springs.length], k = Math.floor(i / springs.length), n = t / LIFE + k / each + sagHash(i % springs.length, 3), u = n - Math.floor(n), f = Math.floor(n) * 31 + i, a = sagHash(f, 1) * 6.28; p.x = S.x + Math.cos(a) * (3 + 26 * u) + Math.sin(t * 0.2 + i) * 1.5; p.z = S.z + Math.sin(a) * (3 + 26 * u); p.y = 2 + 58 * u; p.yaw = a + t * 0.2; p.scale = 1.15 * Math.min(1, u * 12, (1 - u) * 5); };
