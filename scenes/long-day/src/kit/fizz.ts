// What the fizz style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/fizz/.
import type { WhP3 } from "../city-whimsy/whimsy-buildings-town.ts";
import type { Batch } from "../geom.ts";
import type { Building } from "../streetbuild.ts";
import { WH_ACCENTS } from "../city-whimsy/whimsy-buildings-town.ts";
import { FACADE, FACADE_KINDS } from "../facadetiles.ts";

// Glass that is dark by day and lit after dark in the whimsy's colours, as the windows on the city's own tiles
// are (facade.ts): each corner of a pane is given the same point on a tile's glass, and `room` picks the room
// whose light it has.
const FIZ_GLASS: [number, number, number] = [56.5 / 128, 1 - 74.5 / 128, FACADE.WHIMSY + FACADE_KINDS];
const fizGlass = (s: Batch, room: number) => s.aux.set(Math.floor(room) + FIZ_GLASS[0], (Math.floor(room * 7.3) % 5) + FIZ_GLASS[1], FIZ_GLASS[2]);
export const fizPlain = (s: Batch) => s.aux.set(0, 0, -1);
// What a window looks like: `round`, an `arch`, or a `slab` (a crooked four-sided one).
type FizPane = "round" | "arch" | "slab";
const FIZ_PANES: Record<FizPane, readonly (readonly [number, number])[]> = {
  round: Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)] as const),
  arch: [[-0.72, -1.15], [0.72, -1.15], [0.72, 0.4], [0.42, 0.86], [0, 1.02], [-0.42, 0.86], [-0.72, 0.4]],
  slab: [[-0.8, -0.95], [0.72, -1.05], [0.9, 0.85], [-0.64, 1.05]],
};
// A window at p, r m across its half, that faces the way (nx, ny, nz) points, its top turned `roll` rad to one
// side. It is a flat frame with the glass on it, 4 to 12 triangles, and from afar the glass alone.
export function fizWin(s: Batch, p: WhP3, n: WhP3, r: number, frame: number, shape: FizPane = "round", roll = 0) {
  const l = Math.hypot(...n) || 1, nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, h = Math.hypot(nx, nz) || 1;
  const ux = h > 1e-3 ? -nz / h : 1, uz = h > 1e-3 ? nx / h : 0, vx = -uz * ny, vy = uz * nx - ux * nz, vz = ux * ny, c = Math.cos(roll), k = Math.sin(roll), P = FIZ_PANES[shape];
  const at = (i: number, q: number, o: number): WhP3 => { const a = P[i][0] * q, b = P[i][1] * q, u = a * c - b * k, v = a * k + b * c; return [p[0] + ux * u + vx * v + nx * o, p[1] + vy * v + ny * o, p[2] + uz * u + vz * v + nz * o]; };
  const fan = (q: number, o: number, col: number, tagged: boolean) => { for (let i = 1; i + 1 < P.length; i++) s.tri(...at(0, q, o), ...at(i, q, o), ...at(i + 1, q, o), col, [nx, ny, nz], tagged); };
  const m = s.mark(); fan(r, 0.02, frame, false); s.fineFrom(m);
  fizGlass(s, Math.abs(p[0] * 3.7 + p[1] * 5.3 + p[2] * 1.9) + 1); fan(r * 0.74, 0.05, 0xffffff, true); fizPlain(s);
}
// A window on a round body whose axis stands at (x, z), `R` out from it at angle `a` (0 faces the street, and it
// turns towards +x).
export const fizWinOn = (s: Batch, x: number, y: number, z: number, R: number, a: number, r: number, frame: number, shape: FizPane = "round", roll = 0, up = 0) =>
  fizWin(s, [x + Math.sin(a) * R, y, z - Math.cos(a) * R], [Math.sin(a), up, -Math.cos(a)], r, frame, shape, roll);
// A bending trunk of a building, a smooth skin over the points of its middle line (Batch.skin): its half width at
// each point, and the colour of each length between two. Point 0 is its foot. Its ends are open.
export const fizTrunk = (s: Batch, pts: WhP3[], r: (i: number) => number, col: (i: number) => number, seg = 10) => s.skin(pts, r, col, seg);
// A flat disc facing n.
export function fizRound(s: Batch, p: WhP3, n: WhP3, r: number, c: number, seg = 10) {
  const l = Math.hypot(...n), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, h = Math.hypot(nx, nz), ux = h > 1e-3 ? -nz / h : 1, uz = h > 1e-3 ? nx / h : 0, vx = -uz * ny, vy = uz * nx - ux * nz, vz = ux * ny;
  const at = (i: number): WhP3 => { const a = (i / seg) * 2 * Math.PI, u = Math.cos(a) * r, v = Math.sin(a) * r; return [p[0] + ux * u + vx * v, p[1] + vy * v, p[2] + uz * u + vz * v]; };
  for (let i = 1; i + 1 < seg; i++) s.tri(...at(0), ...at(i), ...at(i + 1), c, [nx, ny, nz]);
}
export const fztEase = (t: number) => t * t * (3 - 2 * t);
// (They stand on block side 0, as every building on a block that is not square does, so its frame is their own.)
export const fpLook = (b: Building, ground: number, door?: number) => ({ walls: [b.wall, b.trim], roofs: [b.roof, ...WH_ACCENTS.filter((c) => c !== b.roof).slice(b.model % 4, b.model % 4 + 1)], ground, upper: FACADE.WHIMSY, storeys: b.floors, crown: [0, 2, 3, 3][b.model % 4], door });
