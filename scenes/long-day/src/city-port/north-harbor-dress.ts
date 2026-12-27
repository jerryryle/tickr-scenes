// What North Harbor's dressing (src_world/designs/dress/port-north-harbor.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover, MoverPose } from "../citymovers.ts";
import { NEON_FONT } from "../decor.ts";
import type { Batch } from "../geom.ts";
import type { Rect } from "../shapes.ts";

export const NOR_OWN = -6;

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint: u runs along it from its left as the street sees it, o out from it.
export type NorPt = [number, number, number];
export type NorFace = (u: number, y: number, o: number) => NorPt;   // a flat place to paint on, o out of it
export function norWall(r: Rect, side: number) {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
export const norOn = (w: NorWall): NorFace => (u, y, o) => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
export function norQuad(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = NOR_OWN) {
  s.quad(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), c, tile);
}
// Four corners on a face, each [u, y], anticlockwise as the viewer sees them.
export function norPoly(s: Batch, P: NorFace, q: number[][], o: number, c: number, tile = NOR_OWN) {
  const [a, b, d, e] = q.map(([u, y]) => P(u, y, o)); s.quad(a, b, d, e, c, tile);
}

// ---- signal flags, letters and signs ------------------------------------------------------------
export type NorWall = ReturnType<typeof norWall>;
// The neon signs' letters, and what they lack as strokes through points two figures each. A character with no strokes
// here throws. The table is made at its first use, since a tool may load this file before decor.ts, whose letters it takes.
let norLetters: Record<string, number[][]> | undefined;
export function norFont() {
  if (norLetters) return norLetters;
  const L: Record<string, number[][]> = { ...NEON_FONT, " ": [] };
  for (const [c, w] of Object.entries({ 0: "0004242000", 1: "1014", 2: "042422020020", 3: "04242000 0222", 4: "040222 2420", 5: "240402222000", 6: "240400202202", 7: "042410", 8: "0004242000 0222", 9: "002024040222", X: "0024 0420" }))
    L[c] = w.split(" ").flatMap((p) => [...p.slice(3)].flatMap((_, i) => i % 2 ? [] : [[...p.slice(i, i + 4)].map(Number)]));
  return norLetters = L;
}

// ---- the walls of docks, warehouses and works ---------------------------------------------------
// A solid on a wall from o0 to o1 out of it. `f` lists the faces it has: f its front, b its back, t its top, u its
// underside, l and r its ends.
export function norSolid(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: number, f: string, tile = -1) {
  if (f.includes("f")) norQuad(s, P, u0, u1, y0, y1, o1, c, tile);
  if (f.includes("b")) s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, tile);
  if (f.includes("t")) s.quad(P(u0, y1, o1), P(u1, y1, o1), P(u1, y1, o0), P(u0, y1, o0), c, tile);
  if (f.includes("u")) s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1), c, tile);
  if (f.includes("l")) s.quad(P(u0, y0, o0), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o0), c, tile);
  if (f.includes("r")) s.quad(P(u1, y0, o1), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), c, tile);
}

// ---- streets ------------------------------------------------------------------------------------
// A square shaft from half width r0 at y0 to r1 at y1.
export function norShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = (r: number, y: number, a: number, b: number): NorPt => [x + a * r, y, z + b * r]; s.quad(p(r0, y0, a, b), p(r0, y0, b, -a), p(r1, y1, b, -a), p(r1, y1, a, b), c, tile); }
}

// ---- landmarks ----------------------------------------------------------------------------------
export const NOR_BACK = -20, NOR_TIP = 44;

// ---- the city's dressing ------------------------------------------------------------------------
export type NorMark = { at: NorPt; half: number; gap: number; v: number };
// Out and back over 0 to 1 in `secs`, with a stop at each end.
const norShuttle = (t: number, secs: number) => { const u = (t / secs) % 1, e = (q: number) => { const k = Math.min(1, Math.max(0, q)); return k * k * (3 - 2 * k); }; return u < 0.5 ? e((u - 0.06) / 0.38) : 1 - e((u - 0.56) / 0.38); };
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
const norPut = ({ at: [x, z, rot] }: NorMark, off: number, p: MoverPose) => { p.x = x + Math.sin(rot) * off; p.z = z + Math.cos(rot) * off; p.yaw = rot; };
export const norPose1 = (l: NorMark[], k: number): CityMover["pose"] => (t, i, p) => { const r = l[i], h = r.half - 2.2; norPut(r, -h + 2 * h * norShuttle(t + i * 7.3 + k * 4, 36), p); p.y = 15.3; };
export const norPose2 = (C: NorMark[]): CityMover["pose"] => (t, i, p) => { norPut(C[i], NOR_BACK + 16 + (NOR_TIP - NOR_BACK - 22) * norShuttle(t + i * 11, 52), p); p.y = 27.2; };
