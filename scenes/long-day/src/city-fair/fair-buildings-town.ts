// This file draws the fair town's buildings (styles.ts, `fair`) into the city's batches like any
// other city's. city.ts places each as a recipe (frLot, frTower, frWorks; fair-build.ts lists them)
// and calls these to draw them, and fair-build.ts also takes its lamps, trees and plaza piece from
// here. The look follows concept B in tools/atomicmood.ts: white banded slabs with rounded ends,
// round banded towers under saucer crowns, houses on pedestals, shops under cantilevered roofs and
// works under barrel vaults, in white, pale aqua, gold and coral.
// Walls are facade tiles (facade.ts), so the ribbon windows are paint and light after dark as every
// city's do; the geometry is spent on the outlines, which is what reads on the board.
import type { Batch } from "../geom.ts";
import { PLACED, toTile } from "../placed.ts";
import { BAY } from "../facade.ts";
import { shade } from "../colour.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS } from "../facadetiles.ts";

export type FrRand = () => number;
export interface FrRect { x0: number; z0: number; x1: number; z1: number }
export type FrDistrict = "downtown" | "commercial" | "residential" | "industrial" | "park";
// A lot's front door, recorded for the city's kerb doors (citykit.ts doorSpot): in the wall from x0
// to x1 at depth n (the street side's z).
export type FrDoor = (x0: number, x1: number, n: number) => void;
export type FrPt = readonly [number, number];

// The palette: the walls' white, the trims' gold, coral and aqua, glass, the pedestals' grey and the
// lamps' warm light.
export const FR = {
  white: 0xf8f6f0, offWhite: 0xe6ecef, aqua: 0x9fd8d6, teal: 0x6ec8c4, gold: 0xe0b450, coral: 0xf08a6e,
  glass: 0x6aa6c8, grey: 0xc8ccd0, steel: 0xd8dde2, lamp: 0xfff0c0, navy: 0x3f7fb8,
};
// The accents a lot's building picks from: its place's on the Colour Wheel, in three shades (frPaint).
let frTrims: readonly number[] = [FR.gold];
export const frPaint = (accent: number) => { frTrims = [accent, shade(accent, 0.94), shade(accent, 1.05)]; };
// A storey's height in the fair town's slabs and towers.
const FR_FLOOR = 3.4;

const frPick = <T,>(r: FrRand, a: readonly T[]) => a[Math.floor(r() * a.length)];
const frRange = (r: FrRand, a: number, b: number) => a + (b - a) * r();

// ---- outlines -----------------------------------------------------------------------------------
// A stadium outline: a rectangle L by D with round ends across x, about (cx, cz), each end `n`
// facets. Its points run as Batch.wall wants a footprint's, so each wall faces out.
export function frStadium(cx: number, cz: number, L: number, D: number, n = 6): FrPt[] {
  const r = Math.min(D, L) / 2, p: FrPt[] = [], along = L >= D;
  const half = (along ? L : D) / 2 - r;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push([half + Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; p.push([-half + Math.cos(a) * r, Math.sin(a) * r]); }
  return frWound(p.map(([u, v]) => (along ? [cx + u, cz + v] : [cx + v, cz + u]) as FrPt));
}
// A circle of `n` facets about (cx, cz), wound as frStadium's.
export function frCircle(cx: number, cz: number, r: number, n = 14): FrPt[] {
  return frWound(Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * r, cz + Math.sin(i / n * Math.PI * 2) * r] as FrPt));
}
// (A footprint's corners run (x0, z1), (x1, z1), (x1, z0), (x0, z0) for Batch.wall: clockwise as
// x and z are drawn on paper, which is a negative signed area.)
export function frWound(p: FrPt[]): FrPt[] {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; }
  return a > 0 ? p.reverse() : p;
}
// (Its bounding box as a footprint, for the trees planted after it: citykit.ts treeRoom.)
function frFoot(p: FrPt[]) {
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) PLACED.foot.push(...toTile(x, z));
}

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
// A banded block of outline p: `floors` storeys of ribbon windows from y0, a cap of `trim` over them
// standing 0.3 m proud; it returns the cap's top.
function frBanded(s: Batch, p: FrPt[], y0: number, floors: number, wall: number, trim: number, v: number, grow: (d: number) => FrPt[]) {
  frFoot(p);
  const top = y0 + floors * FR_FLOOR;
  frWalls(s, p, y0, top, wall, FACADE.RIBBON, floors, v);
  frSlab(s, grow(0.3), top, top + 0.45, trim);
  return top + 0.45;
}
// A saucer: a turned crown of radius r and height h, foot at y, and its rim's band of `trim`.
const FR_SAUCER: readonly (readonly [number, number])[] = [[0, 0], [0.43, 0], [1, 0.39], [0.94, 0.56], [0.36, 0.67], [0, 1]];
export function frSaucer(s: Batch, x: number, y: number, z: number, r: number, h: number, wall: number, trim: number) {
  s.lathe("frSaucer", FR_SAUCER, x, y, z, r, h, wall, 16);
  s.aux.set(0, 0, -6); s.cyl(x, y + h * 0.42, z, r * 0.985, h * 0.07, trim, 16); s.aux.set(0, 0, -1);   // (its trim band glows after dark)
}
// A dome of radius r on y, smooth.
const FR_DOME: readonly (readonly [number, number])[] = [[1, 0], [0.97, 0.25], [0.87, 0.5], [0.7, 0.72], [0.45, 0.9], [0, 1]];
export const frDome = (s: Batch, x: number, y: number, z: number, r: number, color: number, seg = 14) => s.lathe("frDome", FR_DOME, x, y, z, r, r, color, seg);
// A gold finial: a needle and a bead.
export function frFinial(s: Batch, x: number, y: number, z: number, h: number) {
  s.cone(x, y + h / 2, z, 0.12, h, FR.gold, 6); s.cyl(x, y + h * 0.92, z, 0.22, 0.3, FR.gold, 8);
}
// A starburst on a stalk: gold spokes through a bead at (x, y, z), each reaching out both ways.
export function frStarburst(s: Batch, x: number, y: number, z: number, r: number, rnd: FrRand) {
  for (let i = 0; i < 6; i++) {
    const yaw = rnd() * Math.PI * 2, tilt = frRange(rnd, -1.2, 1.2), L = r * frRange(rnd, 0.6, 1);
    s.boxR(x, y, z, 2 * L, 0.06, 0.06, FR.gold, 0, yaw, tilt);
  }
  s.ico(x, y, z, r * 0.18, FR.gold);
}

// ---- lots ---------------------------------------------------------------------------------------
// frLot draws a lot's building (tools/ruleblocks.ts buildLots) on b in its face's frame, the street at z < b.z0,
// by its district: downtown a banded slab or a round tower, shops a pavilion under a cantilevered
// roof, homes a house of tomorrow, industry a vaulted works and a park's lot a domed pavilion.
export function frLot(s: Batch, b: FrRect, y0: number, district: FrDistrict, hs: number, walls: readonly number[], towerScale: number, rnd: FrRand, door: FrDoor) {
  if (district === "industrial") { frWorks(s, b, y0, frRange(rnd, 6, 8), frPick(rnd, walls), rnd, door); return; }
  if (district === "park") { frPavilion(s, b, y0, rnd, door); return; }
  if (district === "commercial") { frShop(s, b, y0, walls, rnd, door); return; }
  if (district === "downtown") { frDowntown(s, b, y0, hs, walls, towerScale, rnd, door); return; }
  frHouse(s, b, y0, walls, rnd, door);
}

// A downtown lot: a slab with round ends along the street, its floors by downtown's height there;
// on a lot deep and wide enough, now and then a round tower under a saucer crown.
function frDowntown(s: Batch, b: FrRect, y0: number, hs: number, walls: readonly number[], towerScale: number, rnd: FrRand, door: FrDoor) {
  const W = b.x1 - b.x0, D = Math.min(b.z1 - b.z0, 9), wall = frPick(rnd, walls), trim = frPick(rnd, frTrims), v = Math.floor(rnd() * 4);
  // (The slabs stay low, three to seven floors, so the round towers and pylons stand above them.)
  const floors = Math.max(3, Math.round((3 + hs * frRange(rnd, 1, 4)) * towerScale));
  const cx = (b.x0 + b.x1) / 2;
  if (W >= 9 && b.z1 - b.z0 >= 9 && rnd() < 0.3) {
    const r = Math.min(5, Math.min(W, b.z1 - b.z0) / 2 - 0.2), rz = b.z0 + r + 0.2;
    door(cx - 1, cx + 1, rz - r * Math.cos(Math.PI / 14));   // (in its front facet: frCircle)
    frRound(s, cx, rz, r, y0, Math.round((8 + hs * frRange(rnd, 4, 12)) * towerScale), wall, trim, v); return;
  }
  const cz = b.z0 + D / 2;
  // (A ground floor of shop glass set back under the slab, on round columns, the door in its
  // straight front.)
  const ground = frStadium(cx, cz, W - 1.2, D - 1.2), straight = Math.max(0.6, (W - D) / 2);
  door(cx - straight, cx + straight, b.z0 + 0.6);
  frFoot(frStadium(cx, cz, W, D));
  frWalls(s, ground, y0, y0 + 4.2, FR.offWhite, FACADE.CURTAIN, 1, v);   // (curtain glass: a shopfront's painted doors would draw the real one round onto the curve)
  for (const x of [b.x0 + 1.2, b.x1 - 1.2]) s.cyl(x, y0 + 2.1, b.z0 + 0.25, 0.22, 4.2, FR.white, 8);
  frSlab(s, frStadium(cx, cz, W, D), y0 + 4.2, y0 + 4.5, FR.white);
  const top = frBanded(s, frStadium(cx, cz, W, D), y0 + 4.5, floors - 1, wall, trim, v, (d) => frStadium(cx, cz, W + 2 * d, D + 2 * d));
  // (A tall slab carries its name's pylon or a starburst on the roof.)
  if (floors >= 6 && rnd() < 0.4) { s.box(cx, top + 2.2, cz, 0.3, 4.4, 0.3, FR.steel); frStarburst(s, cx, top + 4.6, cz, 1.4, rnd); }
}
// A round banded tower of radius r at (x, z) under a saucer crown with a finial.
function frRound(s: Batch, x: number, z: number, r: number, y0: number, floors: number, wall: number, trim: number, v: number) {
  const top = frBanded(s, frCircle(x, z, r), y0, floors, wall, trim, v, (d) => frCircle(x, z, r + d));
  frSaucer(s, x, top, z, r * 1.5, r * 0.7, FR.white, trim);
  frFinial(s, x, top + r * 0.7, z, 3.5);
}
// frTower draws a block middle's tower downtown (tools/ruleblocks.ts buildInfill), in the middle of b: half the
// time a round banded tower under a saucer crown, as tall as downtown's height there allows, and
// otherwise a pylon.
export function frTower(s: Batch, b: FrRect, y0: number, hs: number, walls: readonly number[], towerScale: number, rnd: FrRand) {
  const r = Math.min(5, (Math.min(b.x1 - b.x0, b.z1 - b.z0)) / 2 - 0.5);
  if (r < 3) return;
  const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, trim = frPick(rnd, frTrims);
  if (rnd() < 0.5) { frPylon(s, x, z, y0, hs, trim, rnd); return; }
  const floors = Math.max(8, Math.round((8 + hs * frRange(rnd, 4, 12)) * towerScale));
  frRound(s, x, z, r, y0, floors, frPick(rnd, walls), trim, Math.floor(rnd() * 4));
}
// A pylon: a glass lobby drum, a white stalk 20 to 40 m tall by downtown's height there, and a
// saucer under a finial at its top, as the fair's observation towers.
function frPylon(s: Batch, x: number, z: number, y0: number, hs: number, trim: number, rnd: FrRand) {
  const H = 20 + 20 * Math.min(1, hs * frRange(rnd, 0.7, 1.2)), sr = frRange(rnd, 1.2, 1.6), R = frRange(rnd, 5, 6);
  const lobby = frCircle(x, z, 3);
  frFoot(lobby);
  frWalls(s, lobby, y0, y0 + 4.2, FR.aqua, FACADE.CURTAIN, 1);
  frSlab(s, frCircle(x, z, 3.3), y0 + 4.2, y0 + 4.5, trim);
  s.cyl(x, y0 + 4.5 + (H - 4.5) / 2, z, sr, H - 4.5, FR.white, 12);
  frSaucer(s, x, y0 + H, z, R, 2.5, FR.white, trim);
  frFinial(s, x, y0 + H + 2.5, z, 4);
}

// A shop: one or two floors, shop glass at the street and ribbon windows over it, under a roof slab
// that reaches out over the pavement in a trim colour, with a folded plate or a starburst on top
// now and then.
function frShop(s: Batch, b: FrRect, y0: number, walls: readonly number[], rnd: FrRand, door: FrDoor) {
  const W = b.x1 - b.x0, D = Math.min(b.z1 - b.z0, 12), z1 = b.z0 + D, wall = frPick(rnd, walls), trim = frPick(rnd, frTrims), v = Math.floor(rnd() * 4);
  const two = rnd() < 0.45, top = y0 + 4.2 + (two ? FR_FLOOR : 0);
  const box: FrPt[] = [[b.x0, z1], [b.x1, z1], [b.x1, b.z0], [b.x0, b.z0]];
  frFoot(box);
  frWalls(s, box, y0, y0 + 4.2, FR.aqua, FACADE.CURTAIN, 1, v);   // (a glass ground floor, as the fair's pavilions)
  if (two) frWalls(s, box, y0 + 4.2, top, wall, FACADE.RIBBON, 1, v);
  door(b.x0, b.x1, b.z0);
  // (The roof slab, out 1.8 m over the pavement and 0.4 m out at the back. It stops 5 cm short of
  // the lot's sides, so it never shares a plane with a neighbouring shop's slab at the same height.)
  frSlab(s, [[b.x0 + 0.05, z1 + 0.4], [b.x1 - 0.05, z1 + 0.4], [b.x1 - 0.05, b.z0 - 1.8], [b.x0 + 0.05, b.z0 - 1.8]], top, top + 0.3, trim);
  const r = rnd();
  if (r < 0.3 && W >= 6) {
    // A folded-plate roof: a row of shallow pitches across the street front.
    const n = Math.max(2, Math.round(W / 3.2)), w = (W - 0.1) / n;
    for (let i = 0; i < n; i++) s.prism(b.x0 + 0.05 + (i + 0.5) * w, top + 0.3 + 0.55, (b.z0 - 1.8 + z1 + 0.4) / 2, w, 1.1, D + 2.2, FR.white, Math.PI / 2);
  } else if (r < 0.5) {
    const x = rnd() < 0.5 ? b.x0 + 1 : b.x1 - 1;
    s.cyl(x, top + 1.5, b.z0 + 0.5, 0.07, 3, FR.steel, 6); frStarburst(s, x, top + 3.2, b.z0 + 0.5, 1.1, rnd);
  }
}

// A house of tomorrow: two in five a plus of four round-ended wings on a pedestal, the rest a low
// white house under a butterfly roof, set back behind its lawn.
function frHouse(s: Batch, b: FrRect, y0: number, walls: readonly number[], rnd: FrRand, door: FrDoor) {
  const set = frRange(rnd, 2.2, 3.2), W = b.x1 - b.x0 - 1.6, D = Math.min(b.z1 - b.z0 - set, 10), wall = frPick(rnd, walls), trim = frPick(rnd, frTrims);
  if (W < 4 || D < 4) return;
  const cx = (b.x0 + b.x1) / 2, z0 = b.z0 + set, cz = z0 + D / 2;
  if (rnd() < 0.4 && W >= 7 && D >= 7) {
    // The pod: a pedestal, and two crossed wings over it, each a stadium with ribbon windows.
    const S = Math.min(W, D), py = y0 + 1.4;
    s.cyl(cx, y0 + 0.7, cz, S * 0.16, 1.4, FR.grey, 12);
    const a = frStadium(cx, cz, S, S * 0.36), c = frStadium(cx, cz, S * 0.36, S);
    frFoot(a); frFoot(c);
    frWalls(s, a, py, py + 2.8, FR.white, FACADE.RIBBON, 1); frWalls(s, c, py + 0.005, py + 2.8, FR.white, FACADE.RIBBON, 1);
    frSlab(s, frStadium(cx, cz, S + 0.3, S * 0.36 + 0.3), py + 2.8, py + 3.0, trim); frSlab(s, frStadium(cx, cz, S * 0.36 + 0.3, S + 0.3), py + 2.81, py + 3.01, trim);
    // (Its door is under the tip of the wing that points at the street.)
    // (A glass lobby stands under the tip from the lawn up to the wing, the door in its front.)
    const tip = cz - S / 2;
    frWalls(s, frWound([[cx - 1.1, tip + 1.8], [cx + 1.1, tip + 1.8], [cx + 1.1, tip], [cx - 1.1, tip]]), y0, py, FR.aqua, FACADE.CURTAIN, 1);   // (curtain glass: a shopfront's painted doors would draw the real one to its corner)
    door(cx - 1, cx + 1, tip);
    return;
  }
  const box: FrPt[] = [[cx - W / 2, z0 + D], [cx + W / 2, z0 + D], [cx + W / 2, z0], [cx - W / 2, z0]], h = 3.1;
  frFoot(box);
  frWalls(s, box, y0, y0 + h, wall, FACADE.RIBBON, 1, Math.floor(rnd() * 4));
  door(cx - W / 2, cx + W / 2, z0);
  // (A butterfly roof: two slabs rising from a valley down the middle, out over the walls.)
  for (const sgn of [-1, 1]) s.boxR(cx + sgn * W / 4, y0 + h + 0.5, cz, W / 2 + 0.9, 0.2, D + (sgn < 0 ? 1.16 : 1.2), sgn < 0 ? trim : FR.white, 0, 0, -sgn * 0.22);   // (the two slabs' depths differ: their ends would share planes where they cross)
  // (A carport slab on a post beside it, now and then.)
  if (rnd() < 0.4 && b.x1 - b.x0 - W > 0) s.box(cx + W / 2 + 0.5, y0 + 2.6, z0 + 2.1, 1.2, 0.15, 4, trim);
}

// frWorks draws a works (city.ts DRAW.lotBuilding works, tools/ruleblocks.ts buildInfill): a white shed of ribbon
// windows under a row of small white barrel vaults, with its loading doors' band in aqua.
export function frWorks(s: Batch, b: FrRect, y0: number, floorH: number, wall: number, rnd: FrRand, door: FrDoor | null = null) {
  const W = b.x1 - b.x0, D = b.z1 - b.z0, box: FrPt[] = [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]];
  if (W < 2 || D < 2) return;
  frFoot(box);
  frWalls(s, box, y0, y0 + floorH, wall, FACADE.INDUSTRIAL, 1);
  s.box((b.x0 + b.x1) / 2, y0 + floorH - 0.3, b.z0 - 0.03, W, 0.6, 0.06, frTrims[0]);
  door?.(b.x0, b.x1, b.z0);
  // (The vaults stand side by side along the long way, each spanning the short way with its
  // springing on the walls. Their ends stand a centimetre inside the side walls, which hide their
  // lower halves, and they are as low as their radius, about 3.5 m.)
  const along = W >= D, span = along ? D : W, len = along ? W : D;
  const n = Math.max(1, Math.round(len / 7)), r = len / n / 2;
  for (let i = 0; i < n; i++) {
    const t = -len / 2 + (i + 0.5) * 2 * r, x = (b.x0 + b.x1) / 2 + (along ? t : 0), z = (b.z0 + b.z1) / 2 + (along ? 0 : t);
    s.cyl(x, y0 + floorH, z, r - 0.01, span - 0.02, FR.white, 12, along ? Math.PI / 2 : 0, along ? 0 : Math.PI / 2);
  }
  if (rnd() < 0.5) s.cyl(b.x0 + 1.4, y0 + floorH + r, b.z1 - 1.4, 0.5, 4, FR.white, 8);
}

// A park's pavilion: a small dome in a ring of columns on a round step.
function frPavilion(s: Batch, b: FrRect, y0: number, rnd: FrRand, door: FrDoor) {
  const r = Math.min(b.x1 - b.x0, b.z1 - b.z0, 10) / 2 - 0.4, x = (b.x0 + b.x1) / 2, z = b.z0 + r + 0.4;
  if (r < 1.5) return;
  frFoot(frCircle(x, z, r));
  s.cyl(x, y0 + 0.15, z, r, 0.3, FR.offWhite, 16);
  frWalls(s, frCircle(x, z, r * 0.7), y0 + 0.3, y0 + 3, FR.aqua, FACADE.CURTAIN, 1);   // (curtain glass, as the pod house's lobby)
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; s.cyl(x + Math.cos(a) * (r - 0.3), y0 + 1.8, z + Math.sin(a) * (r - 0.3), 0.08, 3, FR.white, 6); }
  s.cyl(x, y0 + 3.4, z, r, 0.25, frPick(rnd, frTrims), 16);
  frDome(s, x, y0 + 3.5, z, r * 0.8, FR.white);
  frFinial(s, x, y0 + 3.5 + r * 0.8, z, 1.6);
  door(x - 1, x + 1, z - r * 0.7 * Math.cos(Math.PI / 14));   // (in the glass's front facet: frCircle)
}

// ---- the street ---------------------------------------------------------------------------------
// frLamp draws a streetlight at (px, pz) on y: a tapered white pole with a boomerang arm out to a
// saucer shade over (hx, hz), whose underside glows after dark. It returns where its light is.
export function frLamp(s: Batch, px: number, pz: number, hx: number, hz: number, y: number): [number, number, number] {
  const dx = hx - px, dz = hz - pz, L = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dz, dx);
  s.tubeSeg(px, y + 2.9, pz, 0.1, 5.8, FR.white, 6);
  // (The arm in two pieces, kinked as a boomerang is, rising to the shade.)
  const mx = px + dx * 0.45, mz = pz + dz * 0.45;
  s.boxR((px + mx) / 2, y + 6.0, (pz + mz) / 2, L * 0.45 + 0.1, 0.1, 0.16, FR.white, 0, yaw, 0.35);
  s.boxR((mx + hx) / 2, y + 6.3, (mz + hz) / 2, L * 0.55 + 0.1, 0.1, 0.16, FR.white, 0, yaw, 0.08);
  s.lathe("frShade", [[0, 0], [1, 0.12], [0.5, 0.7], [0, 1]], hx, y + 6.15, hz, 0.75, 0.36, FR.gold, 10);
  s.aux.set(0, 0, -2); s.cyl(hx, y + 6.12, hz, 0.45, 0.05, FR.lamp, 10); s.aux.set(0, 0, -1);
  return [hx, y + 5.9, hz];
}
// frTree draws a lollipop tree at (x, y, z): a straight trunk and a round crown on it, no taller than
// FR_TREE_H with a crown no wider than FR_TREE_R, so it stays under the monorail's beam.
const FR_BALL: readonly (readonly [number, number])[] = [[0, 0], [0.62, 0.1], [0.92, 0.3], [1, 0.5], [0.92, 0.7], [0.62, 0.9], [0, 1]];
const FR_TREE_H = 5.2, FR_TREE_R = 1.25;
export function frTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number) {
  h = Math.min(h, FR_TREE_H); r = Math.min(r, FR_TREE_R);
  s.tubeSeg(x, y + h * 0.33, z, 0.12, h * 0.66, 0x8a6a4a, 6, 0, 0, x * 1.7 + z);   // (its ends are inside the crown and the tub)
  s.lathe("frBall", FR_BALL, x, y + h * 0.6, z, r * 0.95, r * 1.9, color, 10, x * 1.7 + z);
}
// frPlazaPiece draws the plaza's centrepiece at (x, y, z) in a fountain's place of radius R: a round
// pool in a white kerb, and an atom on a column standing in it, its three orbits in gold.
export function frPlazaPiece(s: Batch, x: number, y: number, z: number, R: number) {
  s.cyl(x, y + 0.25, z, R, 0.5, FR.white, 16);
  s.cyl(x, y + 0.45, z, R - 0.35, 0.12, 0x5aa8d8, 16);
  s.cyl(x, y + 2.5, z, 0.3, 4.4, FR.white, 10);
  const c = y + 5.6, o = Math.max(1.2, R * 0.45);
  s.ico(x, c, z, o * 0.3, FR.coral);
  for (const k of [0, 1, 2]) s.tubeSeg(x, c, z, o, 0.1, FR.gold, 16, Math.PI / 2 + 0.25, 0, k * Math.PI / 3);
}
