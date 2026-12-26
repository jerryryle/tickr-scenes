// The drawing kit of Futura, the World's Fair that nobody took down (docs/histories/futura.md): what its houses (streetfairhouses.ts), its
// halls, shops and works (streetfairshops.ts) and its slabs and towers (streetfairtowers.ts) share.
//
// A drawer works in its **lot's frame**, in metres. x runs along the front from 0 to K.W, z runs in from the back of the pavement (the street is at
// z < 0, and the front wall's line is z = K.n0), and y is measured from the roadway, so the pavement is at K.y0. A drawer calls ftStart, puts down its shapes
// with Batch's own methods and the ones here, and ends with ftEnd, which turns them to the building's side of the block and draws the entrance.
// What goes inside ftFine is left out from Batch.fineFrom's distance.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { Entry, EntryInk } from "./streetdoors.ts";
import type { SbCrop } from "./streetblocks.ts";
import type { FrPt } from "./city-fair/fair-buildings-town.ts";
import { FR, frSlab, frWalls } from "./city-fair/fair-buildings-town.ts";
import { frontRect } from "./citykit.ts";
import { shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor, SHUTTER } from "./doors.ts";
import { BAY } from "./facade.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS, FACADE_PANES, FACADE_TILE } from "./facadetiles.ts";
import { PLACED, solidMass, toTile } from "./placed.ts";
import { FRONT_NODE, frontPt } from "./shapes.ts";
import { SB_G, sbModel } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";

export const FT_GLOW = -6, FT_LAMP = -2;   // a tag for ftGlow: a thing shines in its own colour after dark, or as a warm lamp
export const FT_FLOOR = 3.4, FT_GROUND = 4.2;   // m: a storey, and a ground floor of shop glass
export const FT_TOP = 57;   // m over the pavement: nothing passes it (the Needle Rule, with a metre to spare)
// Glass to put in a wall of its own: a pane without a blind, and one with.
export const FT_CLEAR: SbCrop = [FACADE.LOBBY + FACADE_PALE_GLASS, 6, 40, 34, 60], FT_PANE: SbCrop = [FACADE.VICT_SASH, 51, 29, 63, 58];

export interface FtKit {
  b: Building; s: Batch; rnd: Rand;
  M: (k: number) => number; Mi: (k: number, n: number) => number;   // the model's k-th number in [0, 1), and one of n: what the design varies by
  W: number; n0: number; D: number; n1: number; y0: number;         // the lot's width, the front wall's line, the building's depth, its back wall's line, and the pavement's height
  dx: number; E: Entry | null; top: number;                         // the door's middle along the front, the entrance, and the height its frame reaches
  ends: readonly [Flank, Flank];                                    // what is at x = 0 and at x = W
  far: 0 | 1; m: number; cell: number;                              // the end farther from the door, the first vertex of the building, and its rooms' first number
}
export function ftStart(b: Building, s: Batch, rnd: Rand): FtKit {
  const { M, Mi } = sbModel(b), E = entryOf(b), W = b.a1 - b.a0, dx = b.door - b.a0;
  ftFoot(b, 0, W, b.n0, b.n0 + b.d, SB_G + 3);
  return { b, s, rnd, M, Mi, W, n0: b.n0, D: b.d, n1: b.n0 + b.d, y0: SB_G, dx, E, top: E ? E.top : SB_G + 2.4, ends: b.flank, far: dx > W / 2 ? 0 : 1, m: s.mark(), cell: Math.floor(rnd() * 40) };
}
// Where the walls stand, for the street trees and for what the city hangs on a wall. A building narrower than its lot calls it again with its own outline.
export function ftFoot(b: Building, x0: number, x1: number, z0: number, z1: number, top: number) {
  const r = frontRect(b.side, b.a0 + x0, b.a0 + x1, z0, z1);
  for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top };
}
// Puts down a box that hides what is behind it (chunkcull.ts). It lies wholly inside the building's walls.
export function ftHides(K: FtKit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
  if (x1 - x0 < 2 || z1 - z0 < 2) return; const r = frontRect(K.b.side, K.b.a0 + x0, K.b.a0 + x1, z0, z1);
  solidMass([[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], y0, y1);
}
export function ftEnd(K: FtKit, ink: EntryInk = {}) {
  const { b, s } = K; if (b.done.includes("flag")) ftHouseFlag(K);
  const [ox, oz] = frontPt(b.side, b.a0, 0);
  s.transformFrom(K.m, { ox, oz, rot: FRONT_NODE[b.side][2] * Math.PI / 2 });
  if (K.E) drawEntry(s, b, ink);
  else lookDoor(s, { side: b.side, a: b.door, n: b.n0, half: 0.8, h: 2.35, look: 4, frame: FR.steel, panel: b.accent } as KerbDoor, SB_G, DOOR_BACK);
}
export const ftFine = (K: FtKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const ftGlow = (K: FtKit, tag: number, f: () => void) => { K.s.aux.set(0, 0, tag); f(); K.s.aux.set(0, 0, -1); };

// The entrances of its buildings, by weight: [glass pair, panelled door, a glass door in a recess] and the wide shutter that a business with pallets needs.
export const FT_DOORS = (glass: number, single: number, deep = 0): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.flush, 4], w: glass }, { e: [ENTRY.flush, 1], w: single }, { e: [ENTRY.recess, 4, 0, 1.1], w: deep }, { e: [ENTRY.flush, SHUTTER], w: 0 }];

// ---- outlines and walls --------------------------------------------------------------------------------------------
export const ftRect = (x0: number, x1: number, z0: number, z1: number): FrPt[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
// A box with rounded corners, by the radius of each: front left, front right, back right and back left, `n` facets to a corner.
export function ftRound(x0: number, x1: number, z0: number, z1: number, r: readonly [number, number, number, number], n = 4): FrPt[] {
  const p: FrPt[] = [], turn = (cx: number, cz: number, q: number, from: number) => { if (q < 0.05) p.push([cx, cz]); else for (let i = 0; i <= n; i++) { const a = from - Math.PI / 2 * i / n; p.push([cx + Math.cos(a) * q, cz + Math.sin(a) * q]); } };
  turn(x0 + r[3], z1 - r[3], r[3], Math.PI); turn(x1 - r[2], z1 - r[2], r[2], Math.PI / 2); turn(x1 - r[1], z0 + r[1], r[1], 0); turn(x0 + r[0], z0 + r[0], r[0], -Math.PI / 2);
  return p;
}
// Plain walls round an outline.
export const ftWalls = (K: FtKit, p: FrPt[], y0: number, y1: number, c: number) => p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length]; if (Math.hypot(bx - ax, bz - az) > 0.01) K.s.wall(ax, az, bx, bz, y0, y1, c, -1, 0, 0, 0, 0); });
// White bands and blue glass. On a strongly coloured wall each band and each strip of glass is a face of its own, read a little inside its part of the tile:
// the tile's pixels at a window's edge are half white, which only a pale wall hides.
export function ftRibbon(K: FtKit, p: FrPt[], y0: number, y1: number, c: number, floors = 1, v = 0) {
  if (Math.max(c >> 16, (c >> 8) & 255, c & 255) - Math.min(c >> 16, (c >> 8) & 255, c & 255) < 60) { frWalls(K.s, p, y0, y1, c, FACADE.RIBBON, floors, v); return; }
  const [, top, foot] = FACADE_PANES[FACADE.RIBBON]![v], g0 = 1 - foot / FACADE_TILE, g1 = 1 - top / FACADE_TILE, e = 9 / FACADE_TILE, h = (y1 - y0) / floors, id = FACADE.RIBBON + FACADE_KINDS * v + FACADE_PALE_GLASS;
  let u = 0;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az) / BAY;
    const part = (a: number, b: number, low: number, high: number) => K.s.wall(ax, az, bx, bz, y0 + a * h, y0 + b * h, c, id, u, L, a + low, b - a - low - high);
    part(0, g0, 0, e);
    for (let f = 0; f < floors; f++) { part(f + g0, f + g1, e, e); part(f + g1, f + 1 < floors ? f + 1 + g0 : floors, e, f + 1 < floors ? e : 0); }
    u += L;
  }
}
export const ftGlassWall = (K: FtKit, p: FrPt[], y0: number, y1: number, c = FR.offWhite, v = 0) => frWalls(K.s, p, y0, y1, c, FACADE.CURTAIN, 1, v);   // a storey of shop glass
export const ftSlab = (K: FtKit, p: FrPt[], y0: number, y1: number, c: number) => frSlab(K.s, p, y0, y1, c);   // (a convex outline's edge and top)
// The underside of a convex outline.
export function ftUnder(K: FtKit, p: FrPt[], y: number, c: number) { for (let i = 1; i < p.length - 1; i++) K.s.tri(p[0][0], y, p[0][1], p[i][0], y, p[i][1], p[i + 1][0], y, p[i + 1][1], c, [0, -1, 0]); }
// A box by its edges, without its underside unless `under`.
export function ftBox(K: FtKit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: number, under = false) { K.s.boxFaces(under ? 63 : 55, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c); }
// A four-sided face by its corners [x, y, z], seen from the way (h) it looks. With `both` it is seen from behind too.
type FtP3 = readonly [number, number, number];
export function ftFace(K: FtKit, a: FtP3, b: FtP3, c: FtP3, d: FtP3, h: FtP3, col: number, both = false) {
  K.s.tri(...a, ...b, ...c, col, h, true); K.s.tri(...a, ...c, ...d, col, h, true);
  if (both) { const g = [-h[0], -h[1], -h[2]] as const; K.s.tri(...a, ...b, ...c, shade(col, 0.86), g, true); K.s.tri(...a, ...c, ...d, shade(col, 0.86), g, true); }
}
// A picture of glass on an upright line from (ax, az) to (bx, bz), standing `out` before it. The wall it hangs on is wound as Batch.wall wants it.
export function ftPane(K: FtKit, ax: number, az: number, bx: number, bz: number, y0: number, y1: number, k: SbCrop = FT_CLEAR, out = 0.03, i = 0) {
  const l = Math.hypot(bx - ax, bz - az) || 1, ox = -(bz - az) / l * out, oz = (bx - ax) / l * out;
  K.s.wall(ax + ox, az + oz, bx + ox, bz + oz, y0, y1, 0xffffff, k[0], K.cell + i + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A window in the front wall at z, or in the back wall (`back`), in a frame of colour c.
export function ftWindow(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, i = 0, k: SbCrop = FT_PANE, back = false) {
  const [a, b, q] = back ? [x0, x1, 1] : [x1, x0, -1];
  K.s.wall(a - q * 0.08, z + q * 0.015, b + q * 0.08, z + q * 0.015, y0 - 0.08, y1 + 0.08, c, -1, 0, 0, 0, 0);
  ftPane(K, a, z, b, z, y0, y1, k, 0.03, i);
}
// A round window r across on an upright face at (x, y, z) that looks along (nx, nz), in a ring of colour c.
export function ftPort(K: FtKit, x: number, y: number, z: number, nx: number, nz: number, r: number, c: number, glass = 0x2f4c60, lit = false, n = 8) {
  const l = Math.hypot(nx, nz), ux = nx / l, uz = nz / l, disc = (q: number, o: number, col: number) => { for (let i = 1; i < n - 1; i++) { const P = [0, i, i + 1].map((j): FtP3 => { const a = (j + 0.5) / n * Math.PI * 2, t = Math.cos(a) * q; return [x + ux * o - uz * t, y + Math.sin(a) * q, z + uz * o + ux * t]; }); K.s.tri(...P[0], ...P[1], ...P[2], col, [ux, 0, uz], true); } };
  disc(r * 1.25, 0.02, c); if (lit) ftGlow(K, FT_LAMP, () => disc(r, 0.04, FR.lamp)); else disc(r, 0.04, glass);
}
// The open joints between a wall's panels, on the front at z: the Take-Down Clause has them stay in sight.
export function ftJoints(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, wide = 1.4, tall = 1.4) {
  ftFine(K, () => {
    const n = Math.max(1, Math.round((x1 - x0) / wide)), m = Math.max(1, Math.round((y1 - y0) / tall)), col = shade(c, 0.8);
    for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; K.s.wall(x + 0.02, z - 0.01, x - 0.02, z - 0.01, y0, y1, col, -1, 0, 0, 0, 0); }
    for (let i = 1; i < m; i++) { const y = y0 + (y1 - y0) * i / m; K.s.wall(x1, z - 0.012, x0, z - 0.012, y - 0.02, y + 0.02, col, -1, 0, 0, 0, 0); }
  });
}
// A glass lobby round the door of a building that stands on a stalk or is round: its front is the front wall's line, and it runs back to z1.
export function ftLobby(K: FtKit, z1: number, c: number, o: { half?: number; h?: number; roof?: number } = {}) {
  const w = o.half ?? 1.35, h = K.y0 + (o.h ?? 2.75), p = ftRect(K.dx - w, K.dx + w, K.n0, z1);
  ftGlassWall(K, p, K.y0, h, c); ftSlab(K, ftRect(K.dx - w - 0.2, K.dx + w + 0.2, K.n0 - 0.35, z1), h, h + 0.16, o.roof ?? c); ftUnder(K, ftRect(K.dx - w - 0.2, K.dx + w + 0.2, K.n0 - 0.35, z1), h, shade(o.roof ?? c, 0.8));
}
// A pole and the flag on it, in three bands of `inks`: upright from the foot (x, y, z), h tall, flying along x towards `way`.
export function ftFlag(K: FtKit, x: number, y: number, z: number, h: number, inks: readonly number[], way: 1 | -1 = 1, upright = K.Mi(71, 2) === 1, size = 1) {
  const w = 1.5 * size, t = 0.96 * size, top = y + h - 0.12;
  K.s.tubeSeg(x, y + h / 2, z, 0.045, h, FR.steel, 5); ftFine(K, () => K.s.ico(x, y + h + 0.04, z, 0.1, FR.gold));
  inks.slice(0, 3).forEach((c, i) => {
    const [a0, a1, b0, b1] = upright ? [w * i / 3, w * (i + 1) / 3, top - t, top] : [0, w, top - t * (i + 1) / 3, top - t * i / 3], sag = (q: number) => 0.14 * Math.sin(q / w * 5) , X = (q: number) => x + way * (0.05 + q), lo = (q: number) => 0.12 * q / w;
    ftFace(K, [X(a0), b0 - lo(a0), z + sag(a0)], [X(a1), b0 - lo(a1), z + sag(a1)], [X(a1), b1 - lo(a1), z + sag(a1)], [X(a0), b1 - lo(a0), z + sag(a0)], [0, 0, -1], c, true);
  });
}
// The flags of the Circle of Nations, one to a household.
export const FT_NATIONS: readonly (readonly [number, number, number])[] = [
  [0x2f6fb0, 0xf8f6f0, 0xd8483a], [0x2f8a5a, 0xf2c23a, 0xd8483a], [0xd8483a, 0xf8f6f0, 0xd8483a], [0xf2c23a, 0x2f6fb0, 0xd8483a], [0xf8f6f0, 0x2f8a5a, 0xe07a30], [0x26346a, 0xf2c23a, 0x26346a],
  [0x2a2d30, 0xd8483a, 0xf2c23a], [0x5ab0d8, 0xf8f6f0, 0x5ab0d8], [0xe07a30, 0xf8f6f0, 0x2f8a5a], [0xd8483a, 0x26346a, 0xf8f6f0], [0x2f8a5a, 0xf8f6f0, 0x2a2d30], [0x8a3f80, 0xf2c23a, 0x2f8a5a]];
export const ftNation = (b: Building) => FT_NATIONS[(b.model * 7 + Math.round(b.a0 * 3) + b.year) % FT_NATIONS.length];
// A household's own flag, on a slanting staff over its door (Building.done "flag"). A design that puts up its nation's flag itself leaves it out of `done`'s reach by its own pole.
function ftHouseFlag(K: FtKit) {
  if (K.b.type === "nationhall") return;   // (its flag flies on its roof: streetfairshops.ts)
  const y = Math.max(K.top + 0.5, K.y0 + 3.7); ftFlag(K, K.dx + (K.far ? 1.5 : -1.5), y - 1, K.n0 - 0.12, 3.2, ftNation(K.b), K.far ? 1 : -1, undefined, 0.9);
}
// A tilted sheet of dark solar glass, its middle at (x, y, z), w along the street and l up its slope, tilted by `tilt` towards the street or (`way` -1) away from it.
export function ftSun(K: FtKit, x: number, y: number, z: number, w: number, l: number, tilt: number, way: 1 | -1, frame = FR.white) {
  const r = -way * tilt; K.s.boxR(x, y, z, w, 0.12, l, frame, r, 0, 0);
  const up = 0.075, c = Math.cos(tilt), q = Math.sin(tilt), P = (u: number, v: number, o: number): FtP3 => [x + u, y + v * way * q + o * c, z + v * c - o * way * q];
  const n = Math.max(1, Math.round(w / 1.7)); for (let i = 0; i < n; i++) { const a = -w / 2 + 0.1 + (w - 0.2) * i / n + 0.04, b = -w / 2 + 0.1 + (w - 0.2) * (i + 1) / n - 0.04; ftFace(K, P(a, -l / 2 + 0.1, up), P(b, -l / 2 + 0.1, up), P(b, l / 2 - 0.1, up), P(a, l / 2 - 0.1, up), [0, 1, 0], i % 2 ? 0x1f3350 : 0x25395a); }
}
