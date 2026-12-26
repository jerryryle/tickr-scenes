// The kit that Fizzlebury's buildings are drawn with (streetfizz*.ts; docs/histories/fizzlebury.md, "Fizzlebury's
// buildings"). They are bent, bulging and top-heavy, so they are drawn in a frame of their own (fizLot) with round
// pieces, and not as the flat fronts of streetblocks.ts.
//
// In that frame x runs along the front from the lot's middle, y up from the pavement and z in from the front
// wall's line: the street is at -z, and a passer-by facing the building has +x on the left. A house keeps
// within its lot, from -w/2 to w/2 and from 0 to d, but for what the page says goes on next door.
import type { Batch } from "./geom.ts";
import type { Building } from "./streetbuild.ts";
import { CURB_H } from "./grid.ts";
import { FWD, RIGHT, FRONT_NODE, frontPt } from "./shapes.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { hash2 } from "./rng.ts";
import { WH } from "./city-whimsy/whimsy-palette.ts";
import { WH_BULB, WH_GLOW, whCurve, whTaper, whTube, whimsyKerbDoor } from "./city-whimsy/whimsy-buildings-town.ts";
import type { WhP3 } from "./city-whimsy/whimsy-buildings-town.ts";

export interface FizLot {
  s: Batch; b: Building; w: number; d: number; floors: number;
  door: number;   // the door's middle, on x
  m: 1 | -1;      // which way the design is turned (its door is on the side x * m > 0, or in the middle)
  c1: number; c2: number;   // its two flat colours
  hat: number; pop: number;   // its hat or roof, and its door, which is also the colour of its one silly thing
  M: (k: number) => number;   // the design's k-th number in [0, 1)
}
export function fizLot(b: Building, s: Batch, draw: (L: FizLot) => void) {
  const n0 = s.mark(), mid = (b.a0 + b.a1) / 2, door = b.door - mid, [ox, oz] = frontPt(b.side, mid, b.n0), [fx, fz] = FWD[FRONT_NODE[b.side][2]];
  draw({ s, b, w: b.a1 - b.a0, d: b.d, floors: b.floors, door, m: door < -0.05 ? -1 : 1, c1: b.wall, c2: b.trim, hat: b.roof, pop: b.accent, M: (k) => hash2(b.model, k, 0xf1, 0x22) });
  s.liftFrom(n0, CURB_H); s.transformFrom(n0, { ox, oz, rot: Math.atan2(-fz, fx) });
}

// The ordinary door, at the level of the pavement, in a little porch of its own that runs `depth` m back from the
// front line into whatever the rest of the building is, its walls `y1` high under a round hood. (The door is the
// whimsy's kerb door, 4 cm back, so that the one the crews open covers it: city-whimsy/whimsy-build.ts kerbDoor.)
export const FIZ_DOOR = { half: 0.55, h: 2.25, back: 0.04 };
export function fizDoor(L: FizLot, depth: number, wall = L.c2, y1 = 2.3, hood = L.hat) {
  const { s, door: x } = L, hw = 0.9, N = 6, rise = 0.95, z0 = -0.38, W: WhP3 = [0, 0, -1];
  s.boxOpen(3, x, y1 / 2, depth / 2 + 0.05, 2 * hw, y1, depth, wall);
  whimsyKerbDoor(s, x, FIZ_DOOR.back, 0, FIZ_DOOR.half, FIZ_DOOR.h, L.pop, L.c1 === wall ? L.c2 : L.c1, false);
  const at = (i: number, q: number, z: number): WhP3 => { const a = Math.PI * i / N; return [x + Math.cos(a) * hw * q, y1 - 0.05 + Math.sin(a) * rise * q, z]; };
  for (let i = 0; i < N; i++) {
    s.tri(x, y1 - 0.05, 0.05, ...at(i, 1, 0.05), ...at(i + 1, 1, 0.05), wall, W);
    const a = Math.PI * (i + 0.5) / N, out: WhP3 = [Math.cos(a), Math.sin(a), 0], inn: WhP3 = [-out[0], -out[1], 0];
    const A = at(i, 1.22, z0), B = at(i + 1, 1.22, z0), C = at(i + 1, 1.22, depth), D = at(i, 1.22, depth), E = at(i, 1.02, z0), F = at(i + 1, 1.02, z0);
    s.tri(...A, ...B, ...C, hood, out); s.tri(...A, ...C, ...D, hood, out);
    s.tri(...A, ...B, ...F, hood, W); s.tri(...A, ...F, ...E, hood, W);
    s.tri(...E, ...F, ...at(i + 1, 1.02, 0.05), hood, inn); s.tri(...E, ...at(i + 1, 1.02, 0.05), ...at(i, 1.02, 0.05), hood, inn);
  }
}

// Glass that is dark by day and lit after dark in the whimsy's colours, as the windows on the city's own tiles
// are (facade.ts): each corner of a pane is given the same point on a tile's glass, and `room` picks the room
// whose light it has.
const FIZ_GLASS: [number, number, number] = [56.5 / 128, 1 - 74.5 / 128, FACADE.WHIMSY + FACADE_KINDS];
const fizGlass = (s: Batch, room: number) => s.aux.set(Math.floor(room) + FIZ_GLASS[0], (Math.floor(room * 7.3) % 5) + FIZ_GLASS[1], FIZ_GLASS[2]);
export const fizPlain = (s: Batch) => s.aux.set(0, 0, -1);
export const fizGlow = (s: Batch) => s.aux.set(0, 0, WH_GLOW);
// What a window looks like: `round`, an `arch`, or a `slab` (a crooked four-sided one).
export type FizPane = "round" | "arch" | "slab";
const FIZ_PANES: Record<FizPane, readonly (readonly [number, number])[]> = {
  round: Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)] as const),
  arch: [[-0.72, -1.15], [0.72, -1.15], [0.72, 0.4], [0.42, 0.86], [0, 1.02], [-0.42, 0.86], [-0.72, 0.4]],
  slab: [[-0.8, -0.95], [0.72, -1.05], [0.9, 0.85], [-0.64, 1.05]],
};
// A window at p, r m across its half, that faces the way (nx, ny, nz) points, its top turned `roll` rad to one
// side. It is a flat frame with the glass on it, 10 to 14 triangles.
export function fizWin(s: Batch, p: WhP3, n: WhP3, r: number, frame: number, shape: FizPane = "round", roll = 0) {
  const l = Math.hypot(...n) || 1, nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, h = Math.hypot(nx, nz) || 1;
  const ux = h > 1e-3 ? -nz / h : 1, uz = h > 1e-3 ? nx / h : 0, vx = -uz * ny, vy = uz * nx - ux * nz, vz = ux * ny, c = Math.cos(roll), k = Math.sin(roll), P = FIZ_PANES[shape];
  const at = (i: number, q: number, o: number): WhP3 => { const a = P[i][0] * q, b = P[i][1] * q, u = a * c - b * k, v = a * k + b * c; return [p[0] + ux * u + vx * v + nx * o, p[1] + vy * v + ny * o, p[2] + uz * u + vz * v + nz * o]; };
  const fan = (q: number, o: number, col: number, tagged: boolean) => { for (let i = 1; i + 1 < P.length; i++) s.tri(...at(0, q, o), ...at(i, q, o), ...at(i + 1, q, o), col, [nx, ny, nz], tagged); };
  fan(r, 0.02, frame, false);
  fizGlass(s, Math.abs(p[0] * 3.7 + p[1] * 5.3 + p[2] * 1.9) + 1); fan(r * 0.74, 0.05, 0xffffff, true); fizPlain(s);
}
// A window on a round body whose axis stands at (x, z), `R` out from it at angle `a` (0 faces the street, and it
// turns towards +x).
export const fizWinOn = (s: Batch, x: number, y: number, z: number, R: number, a: number, r: number, frame: number, shape: FizPane = "round", roll = 0, up = 0) =>
  fizWin(s, [x + Math.sin(a) * R, y, z - Math.cos(a) * R], [Math.sin(a), up, -Math.cos(a)], r, frame, shape, roll);

// Turned bodies, 1 m across their half and 1 m high until they are scaled: a pot-bellied room, a barrel, a
// cushion and a flat brim.
export const FIZ_POT: readonly (readonly [number, number])[] = [[0.72, 0], [0.96, 0.22], [1, 0.5], [0.9, 0.8], [0.74, 1], [0, 1]];
export const FIZ_BARREL: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0], [0.96, 0.25], [1, 0.5], [0.96, 0.75], [0.8, 1], [0, 1]];
export const FIZ_CUSHION: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.08], [1, 0.45], [0.86, 0.85], [0, 1]];
export const FIZ_BRIM: readonly (readonly [number, number])[] = [[0.3, 0.3], [1, 0], [1.02, 0.35], [0.3, 1]];
export const fizPot = (s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, seg = 12, rotX = 0, rotZ = 0) => s.lathe("fizpot", FIZ_POT, x, y, z, r, h, c, seg, 0, rotX, rotZ);
export const fizCushion = (s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, seg = 12, rotX = 0, rotZ = 0) => s.lathe("fizcushion", FIZ_CUSHION, x, y, z, r, h, c, seg, 0, rotX, rotZ);

// A bending trunk of a building, a smooth skin over the points of its middle line (Batch.skin): its half width at
// each point, and the colour of each length between two. Point 0 is its foot. Its ends are open.
export const fizTrunk = (s: Batch, pts: WhP3[], r: (i: number) => number, col: (i: number) => number, seg = 10) => s.skin(pts, r, col, seg);

// A hat for a building whose top is r across its half at (x, y, z), with a ribbon under its chin (the Hat Law).
//   witch: a tall cone that bends over at its tip     topper: a tall hat, crushed a little to one side
//   bowler: a round one                              cosy: a knitted one in stripes, with a bobble
export type FizHat = "witch" | "topper" | "bowler" | "cosy";
export function fizHat(s: Batch, x: number, y: number, z: number, r: number, kind: FizHat, c: number, band: number, lean = 0.3, chin = true) {
  const k = Math.sign(lean) || 1, a = Math.abs(lean);
  if (kind !== "cosy") s.lathe("fizbrim", FIZ_BRIM, x, y - 0.05, z, r * 1.42, 0.24 + r * 0.08, c, 14, 0, 0, -lean * 0.25);
  if (kind === "witch") {
    const H = r * 2.7, pts = whCurve(5, (t): WhP3 => [x + k * (a * 1.5 * t * t * t * H * 0.55), y + 0.1 + H * (t - a * 0.55 * t * t * t * t), z]);
    fizTrunk(s, pts, (i) => r * [1, 0.8, 0.58, 0.38, 0.2, 0.05][i], (i) => (i === 0 ? band : c), 10);
    s.lathe("bulb", WH_BULB, pts[5][0], pts[5][1] - 0.2, z, 0.24, 0.44, band, 6);
  } else if (kind === "topper") {
    const H = r * 1.7, X = x + k * a * H * 0.45;
    fizTrunk(s, [[x, y + 0.1, z], [x + (X - x) * 0.15, y + 0.1 + H * 0.24, z], [X, y + H, z]], (i) => r * [0.9, 0.88, 1.08][i], (i) => (i ? c : band), 12);
    s.cyl(X, y + H, z, r * 1.08, 0.12, c, 12, 0, -lean * 0.4);
  } else if (kind === "bowler") {
    s.cyl(x, y + 0.28, z, r * 0.98, 0.44, band, 14, 0, -lean * 0.15);
    s.lathe("bulb", WH_BULB, x + k * a * 0.2, y - r * 0.35, z, r * 1.02, r * 1.75, c, 12, 0, 0, -lean * 0.25);
  } else {
    fizTrunk(s, whCurve(4, (t): WhP3 => [x + k * a * r * t * t, y - 0.15 + r * 1.35 * t, z]), (i) => r * [1.12, 1.08, 0.86, 0.5, 0.12][i], (i) => (i % 2 ? band : c), 12);
    s.lathe("bulb", WH_BULB, x + k * a * r, y + r * 1.1, z, r * 0.3, r * 0.6, band, 8);
  }
  if (!chin) return;
  // (The ribbon comes down either side of the front and is tied in a bow under the eaves.)
  const by = y - r * 0.95, bz = z - r * 1.04;
  for (const e of [-1, 1]) {
    whTube(s, [[x + e * r * 0.98, y + 0.05, z - r * 0.32], [x + e * r * 0.55, y - r * 0.6, z - r * 0.9], [x, by, bz]], () => 0.07, () => band, 4);
    s.tri(x, by, bz - 0.1, x + e * r * 0.36, by + r * 0.2, bz - 0.12, x + e * r * 0.36, by - r * 0.16, bz - 0.12, band, [0, 0, -1]);
    s.tri(x, by, bz - 0.09, x + e * r * 0.3, by - r * 0.5, bz - 0.09, x + e * r * 0.1, by - r * 0.55, bz - 0.09, band, [0, 0, -1]);
  }
}

// The big soft joints of the Hush Law. A button with four holes on a wall, facing n.
export function fizButton(s: Batch, p: WhP3, n: WhP3, r: number, c: number) {
  const l = Math.hypot(...n), u: WhP3 = [n[0] / l, n[1] / l, n[2] / l], q = (o: number): WhP3 => [p[0] + u[0] * o, p[1] + u[1] * o, p[2] + u[2] * o];
  whTaper(s, q(-0.02), q(0.16), r, r * 0.86, c, 10); fizRound(s, q(0.16), u, r * 0.86, c);
  const a = r * 0.24, sx = -u[2], sz = u[0];
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const o = q(0.18); fizRound(s, [o[0] + sx * i * a, o[1] + j * a, o[2] + sz * i * a], u, r * 0.14, WH.ink, 4); }
}
// A flat disc facing n.
export function fizRound(s: Batch, p: WhP3, n: WhP3, r: number, c: number, seg = 10) {
  const l = Math.hypot(...n), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, h = Math.hypot(nx, nz), ux = h > 1e-3 ? -nz / h : 1, uz = h > 1e-3 ? nx / h : 0, vx = -uz * ny, vy = uz * nx - ux * nz, vz = ux * ny;
  const at = (i: number): WhP3 => { const a = (i / seg) * 2 * Math.PI, u = Math.cos(a) * r, v = Math.sin(a) * r; return [p[0] + ux * u + vx * v, p[1] + vy * v, p[2] + uz * u + vz * v]; };
  for (let i = 1; i + 1 < seg; i++) s.tri(...at(0), ...at(i), ...at(i + 1), c, [nx, ny, nz]);
}
// A crutch from its foot on the ground (or a roof) up to what it props, with a padded fork at its top.
export function fizCrutch(s: Batch, foot: WhP3, top: WhP3, c = 0x8a5a3a, r = 0.13) {
  const bow = Math.hypot(top[0] - foot[0], top[2] - foot[2]) * 0.12 + 0.12;
  whTube(s, whCurve(3, (t): WhP3 => [foot[0] + (top[0] - foot[0]) * t + Math.sin(t * Math.PI) * bow, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t]), () => r, () => c, 5);
  s.boxR(top[0], top[1] - 0.06, top[2], 1.1, 0.26, 0.4, WH.red, 0, 0, 0);
}
// Steps from one point to another, `n` of them, striped in two colours, `w` m wide across the way they go.
export function fizSteps(s: Batch, a: WhP3, q: WhP3, n: number, w: number, c: number, c2: number) {
  const dx = q[0] - a[0], dz = q[2] - a[2], run = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dz, dx), t = run / n;
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; s.box(a[0] + dx * k, a[1] + (q[1] - a[1]) * k, a[2] + dz * k, t * 1.08, Math.abs(q[1] - a[1]) / n + 0.1, w, i % 2 ? c2 : c, yaw); }
}
// A thin line, a rope or a rail through some points.
export const fizLine = (s: Batch, pts: WhP3[], c: number = WH.ink, r = 0.05) => whTube(s, pts, () => r, () => c, 4);
