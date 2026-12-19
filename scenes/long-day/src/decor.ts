// City decor (phase 9): neon, billboards, ghost signs, fire escapes, street furniture, and each
// style's signature pieces (elevated rail, cable car tracks, port cranes, rail spurs, the town
// square's clock tower, the water tower with the town name), plus plaza statues, flags, the
// Ryder rooftop sign and marquees. Builders run inside the chunk builder and read the chunk's
// context from DC.
import type { PlateSet, SignStyle } from "./signs.ts";
import type { PpCards } from "./city-popup/popup-cards.ts";
import { Batch } from "./geom.ts";
import { InkBatch } from "./sketch.ts";
import type { Quad } from "./geom.ts";
import { PoolBuilder } from "./atmosphere.ts";
import { facadeBox } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { FLAG_WAVE, NEON_BLINK, NEON_CHASE, NEON_STEADY } from "./signallamps.ts";
import { C, CS, CT } from "./palette.ts";
import { irange, pick, range, hash2 } from "./rng.ts";
import { faceYaw, inset, streetSide } from "./shapes.ts";
import { shade } from "./colour.ts";
import { BLOCK, CURB_H, LOT_TOP, STREET } from "./grid.ts";
import type { StallPose } from "./city.ts";
import type { CityPlan, District } from "./cityplan.ts";
import type { Rand } from "./rng.ts";
import type { Rect } from "./shapes.ts";
import type { FacilityId } from "./facilities.ts";
import { AD_BATON, AD_BATON_MARK, AD_BILLBOARD, AD_GHOST, AD_H, AD_RYDER, AD_W, signAtlas, SignAtlas } from "./signs.ts";
import { PK } from "./cityprobes.ts";
import type { FallsBuilder } from "./falls.ts";

interface RoofSpot { r: Rect; top: number }
// A flat roof that could carry a water tank (citykit.ts flatRoof): its corners (x, z), the tank's
// spot on it (x, y, z) and whether the roof rolled a tank. Tile-local once inFrame has placed it.
export interface TankRoof { pts: [number, number][]; spot: [number, number, number]; rolled: boolean }
// What stands on the pavement, as circles (x, z, radius, chunk-local), recorded while a probe
// build (city.ts pavementObstacles) runs, so the driver can walk round it; null otherwise.
// (`src`, when a tool asks: beside each obstacle in `out`, `tag`, what in the city file drew it, as
// the drawing sets it. `keep`: where nothing may be moved to along the pavements, as (x, z, r): a
// driveway, a stretch kept clear, a sign (tools/clearstops.ts).)
export const PAVEMENT: { out: number[] | null; boxes: number[] | null; src: unknown[] | null; tag: unknown; keep: number[] | null } = { out: null, boxes: null, src: null, tag: null, keep: null };
// The door the block's file lists on a front, for a city's trim to keep clear of (city.ts kerbDoors): how far
// along it stands from the left end as seen from the street, and its half width; null with none there. The
// front faces local -z at z0, from x0 to x1, of a recipe whose frame is in the world (a lotBuilding's).
export function frontDoor(at: readonly number[] | undefined, x0: number, x1: number, z0: number): [number, number] | null {
  const P = DC.plan, b = P.blockOf(DC.cx, DC.cz);
  if (!at || !b) return null;
  const s = Math.sin(at[2]), c = Math.cos(at[2]);
  for (const d of P.fileDoors(b.id) ?? []) {
    const p = P.graph.facePt(b.sides[d.side], d.a, d.n), x = p.x - at[0], z = p.z - at[1], u = x1 - c * x + s * z;
    if (u > 0 && u < x1 - x0 && Math.abs(s * x + c * z - z0) < 0.6) return [u, d.half];
  }
  return null;
}
export function pavementObstacle(x: number, z: number, r: number, kind = 0) { PAVEMENT.out?.push(x, z, r, kind); PAVEMENT.src?.push(PAVEMENT.tag); }
export function keepClear(x: number, z: number, r: number) { PAVEMENT.keep?.push(x, z, r); }
// A vehicle parked off the street (in a dock's yard), axis-aligned from (x0, z0) to (x1, z1).
export function parkedObstacle(x0: number, z0: number, x1: number, z1: number) { PAVEMENT.boxes?.push(x0, z0, x1, z1); }
// Something hanging over the ground within (x0, z0) to (x1, z1) in the recipe's own frame, such as a
// footbridge: the camera looks and drives under it (occlusion.ts, director.ts). Its underside and top
// are read off what the recipe draws there in its solid batch. Without this it counts as solid down
// to the ground. `open` says that what hangs there is seen through (bunting, cables), so it hides
// nothing and is left out of the camera's map.
export function overhead(x0: number, z0: number, x1: number, z1: number, open = false) { DC.over.push({ q: [x0, z0, x1, z0, x1, z1, x0, z1], open }); }
export const DC = {
  lamps: null as unknown as Batch,     // neon and flags (the lamp material animates them)
  ink: new InkBatch(),                 // the sketch city's ink lines (sketch.ts)
  pp: null as PpCards | null,          // the pop-up city's cards, made as its first block is drawn (citypopup.ts DRAW.ppBlock)
  plates: null as PlateSet | null,     // street name and freeway plates (null in probe builds)
  quads: [] as Quad[],                 // sign atlas quads: name signs and billboards
  ads: false,                          // whether `quads` uses billboard ads
  mquads: [] as Quad[],                // marquee quads
  roofs: [] as RoofSpot[],             // flat roofs built in this chunk (for billboards)
  tankRoofs: [] as TankRoof[],         // flat roofs that could carry a water tank (citykit.ts waterTanks)
  fac: "residence" as FacilityId,
  plan: null as unknown as CityPlan,
  // (The chunk's sign slots, and a rental lot's stalls as it is drawn, tile-local: city.ts.)
  takeSlot: null as ((text: string, style: SignStyle) => ReturnType<SignAtlas["uv"]> | null) | null,
  stalls: [] as StallPose[],
  cx: 0, cz: 0,
  pools: null as unknown as PoolBuilder,   // light pools under the streetlights
  lampSites: [] as number[],   // streetlight heads (x, y, z), for applyLampLight
  over: [] as { q: number[]; open: boolean }[],   // what hangs over the ground (overhead), each by its four corners (x, z)
  falls: null as FallsBuilder | null,      // This collects the moving water (falls.ts).
  lampTabs: [] as number[],   // pairs hold a pop-up lamp's index in lampSites and its tab's slot; its light waits for the tab (PpBlocks.lit)
};

// Outward normals of facadeBox sides (+z, +x, -z, -x), and the reading direction (left to right
// as seen from outside) along each.
const SIDE_N: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const sideRight = (side: number): [number, number] => [SIDE_N[side][1], -SIDE_N[side][0]];
// A point on side `side` of rect r: `u` metres along it (from its centre, in reading direction)
// and `out` metres proud of it.
function onWall(r: Rect, side: number, u: number, out: number): [number, number] {
  const [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side);
  const cx = side === 1 ? r.x1 : side === 3 ? r.x0 : (r.x0 + r.x1) / 2;
  const cz = side === 0 ? r.z1 : side === 2 ? r.z0 : (r.z0 + r.z1) / 2;
  return [cx + rx * u + nx * out, cz + rz * u + nz * out];
}
const wallLen = (r: Rect, side: number) => (side % 2 === 0 ? r.x1 - r.x0 : r.z1 - r.z0);

// ---- neon -------------------------------------------------------------------------------------
// A stroke font on a 2x4 grid, for the few words neon signs spell.
export const NEON_FONT: Record<string, number[][]> = {
  A: [[0, 0, 0, 3], [2, 0, 2, 3], [0, 3, 1, 4], [1, 4, 2, 3], [0, 2, 2, 2]],
  B: [[0, 0, 0, 4], [0, 4, 1.6, 4], [1.6, 4, 1.6, 2], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]],
  C: [[2, 0, 0, 0], [0, 0, 0, 4], [0, 4, 2, 4]],
  D: [[0, 0, 0, 4], [0, 4, 1.3, 4], [1.3, 4, 2, 3.2], [2, 3.2, 2, 0.8], [2, 0.8, 1.3, 0], [1.3, 0, 0, 0]],
  E: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.5, 2], [0, 0, 2, 0]],
  F: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.5, 2]],
  H: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 2, 2, 2]],
  I: [[1, 0, 1, 4], [0.4, 0, 1.6, 0], [0.4, 4, 1.6, 4]],
  L: [[0, 4, 0, 0], [0, 0, 2, 0]],
  M: [[0, 0, 0, 4], [0, 4, 1, 2], [1, 2, 2, 4], [2, 4, 2, 0]],
  N: [[0, 0, 0, 4], [0, 4, 2, 0], [2, 0, 2, 4]],
  O: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 0], [2, 0, 0, 0]],
  P: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [2, 2, 0, 2]],
  R: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [2, 2, 0, 2], [0.8, 2, 2, 0]],
  S: [[2, 4, 0, 4], [0, 4, 0, 2], [0, 2, 2, 2], [2, 2, 2, 0], [2, 0, 0, 0]],
  T: [[0, 4, 2, 4], [1, 4, 1, 0]],
  Z: [[0, 4, 2, 4], [2, 4, 0, 0], [0, 0, 2, 0]],
  G: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 2], [2, 2, 1, 2]],
  K: [[0, 0, 0, 4], [0, 2, 2, 4], [0, 2, 2, 0]],
  U: [[0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 4]],
  V: [[0, 4, 1, 0], [1, 0, 2, 4]],
  W: [[0, 4, 0, 0], [0, 0, 1, 2], [1, 2, 2, 0], [2, 0, 2, 4]],
  Y: [[0, 4, 1, 2], [2, 4, 1, 2], [1, 2, 1, 0]],
};
const NEON_COLORS = [0xff3a8c, 0x3af2ff, 0xff4030, 0x7dff5a, 0xffd23a, 0xc86bff];

// One neon stroke: a thin tube from (u0, v0) to (u1, v1) in a wall's plane, where u runs along
// (dx, dz) and v up from (x, y, z).
export function neonStroke(L: Batch, x: number, y: number, z: number, dx: number, dz: number, u0: number, v0: number, u1: number, v1: number, color: number) {
  const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  L.boxR(x + dx * um, y + vm, z + dz * um, len + 0.06, 0.06, 0.06, color, 0, Math.atan2(-dz, dx), Math.atan2(dv, du));
}
// A word centred at (x, y, z) on a wall reading along (dx, dz), letters h tall, on a dark backing
// plate unless `plate` is false (for a sign whose own panel backs it).
export function neonWord(L: Batch, s: Batch, x: number, y: number, z: number, dx: number, dz: number, nx: number, nz: number, word: string, h: number, color: number, mode: number, seed: number, plate = true) {
  const k = h / 4, lw = 2 * k, gap = 0.9 * k, total = word.length * lw + (word.length - 1) * gap;
  // Dark backing plate so the tubes read against any wall.
  if (plate) s.boxR(x - nx * 0.02, y + h / 2, z - nz * 0.02, total + 0.3, h + 0.3, 0.05, 0x17181c, 0, Math.atan2(-dz, dx), 0);
  L.aux.set(seed, mode, 0);
  let u = -total / 2;
  for (const ch of word) {
    for (const [a, b, c, d] of NEON_FONT[ch] ?? []) neonStroke(L, x + nx * 0.06, y, z + nz * 0.06, dx, dz, u + a * k, b * k, u + c * k, d * k, color);
    u += lw + gap;
  }
  L.aux.set(0, 0, -1);
}
// A coffee cup with chasing steam, or a tooth, as neon (for cafes and dentists).
function neonIcon(L: Batch, x: number, y: number, z: number, dx: number, dz: number, nx: number, nz: number, kind: "cup" | "tooth", h: number) {
  const px = x + nx * 0.06, pz = z + nz * 0.06, k = h / 4;
  L.aux.set(1, NEON_STEADY, 0);
  if (kind === "cup") {
    for (const [a, b, c, d] of [[-1, 0, 1, 0], [-1, 0, -1.2, 1.8], [1, 0, 1.2, 1.8], [-1.2, 1.8, 1.2, 1.8], [1.2, 1.4, 1.8, 1.2], [1.8, 1.2, 1.1, 0.5]])
      neonStroke(L, px, y, pz, dx, dz, a * k, b * k, c * k, d * k, 0xfff2d0);
    for (let i = 0; i < 3; i++) {
      L.aux.set(i, NEON_CHASE, 3);
      const u = (-0.6 + i * 0.6) * k;
      neonStroke(L, px, y, pz, dx, dz, u, 2.2 * k, u + 0.3 * k, 3.1 * k, 0xffffff);
      neonStroke(L, px, y, pz, dx, dz, u + 0.3 * k, 3.1 * k, u, 4 * k, 0xffffff);
    }
  } else {
    const pts = [[-1, 3.2], [-0.5, 3.8], [0, 3.4], [0.5, 3.8], [1, 3.2], [0.8, 1.6], [0.5, 0], [0.2, 1.4], [-0.2, 1.4], [-0.5, 0], [-0.8, 1.6], [-1, 3.2]];
    for (let i = 0; i < pts.length - 1; i++) neonStroke(L, px, y, pz, dx, dz, pts[i][0] * k, pts[i][1] * k, pts[i + 1][0] * k, pts[i + 1][1] * k, 0xf4fbff);
  }
  L.aux.set(0, 0, -1);
}

// The neon word a shop shows, from its block's facility.
function neonFor(fac: FacilityId, rnd: Rand): { word: string; icon?: "cup" | "tooth" } {
  switch (fac) {
    case "bar": case "sportsBar": return { word: "BAR" };
    case "diner": return { word: "DINER" };
    case "restaurant": return { word: pick(rnd, ["PIZZA", "TACOS", "PHO"]) };
    case "cafe": return { word: "COFFEE", icon: "cup" };
    case "dentist": return { word: "TEETH", icon: "tooth" };
    case "motel": return { word: "MOTEL" };
    case "hotel": return { word: "HOTEL" };
    case "barber": return { word: "BARBER" };
    default: return rnd() < 0.15 ? { word: pick(rnd, ["PIZZA", "TACOS", "COFFEE"]) } : { word: "OPEN" };
  }
}
// Neon over a storefront on side `side` of building rect b (above the awning).
export function shopNeon(s: Batch, b: Rect, side: number, rnd: Rand) {
  const n = neonFor(DC.fac, rnd), [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side);
  const len = wallLen(b, side), off = range(rnd, -0.2, 0.2) * len;
  const [x, z] = onWall(b, side, off, 0.02);
  const mode = rnd() < 0.25 ? NEON_BLINK : NEON_STEADY;
  neonWord(DC.lamps, s, x, CURB_H + 3.55, z, rx, rz, nx, nz, n.word, 0.5, pick(rnd, NEON_COLORS), mode, rnd() * 10);
  if (n.icon) { const [ix, iz] = onWall(b, side, off - (n.word.length * 0.36) / 2 - 0.6, 0.02); neonIcon(DC.lamps, ix, CURB_H + 3.45, iz, rx, rz, nx, nz, n.icon, 0.7); }
}

// ---- billboards and ghost signs -------------------------------------------------------------------
// A billboard on one of the chunk's flat roofs, facing the nearest street.
// A billboard on a roof drawn in this block (DC.roofs) facing a street: the roof (r, its top), the
// side it faces, and its ad (a pool, AD_POOLS, and the ad's place in it); or null.
export const AD_POOLS: Record<string, readonly unknown[]> = { ryder: AD_RYDER, baton: AD_BATON, billboard: AD_BILLBOARD };
export function billboardSpot(B: Rect, rnd: Rand): { r: Rect; top: number; side: number; ad: [string, number] } | null {
  const spots = DC.roofs.filter((sp) => sp.top > 3 && sp.top < 30 && Math.min(sp.r.x1 - sp.r.x0, sp.r.z1 - sp.r.z0) >= 6);
  if (!spots.length) return null;
  const sp = pick(rnd, spots), side = streetSide(sp.r, B, 30);
  if (side < 0) return null;
  const k = rnd(), pool = k < 0.25 ? "ryder" : k < 0.37 ? "baton" : "billboard";
  return { r: sp.r, top: sp.top, side, ad: [pool, Math.floor(rnd() * AD_POOLS[pool].length)] };
}
export function drawBillboard(s: Batch, r: Rect, top: number, side: number, ad: [string, number]) {
  const w = Math.min(8, wallLen(r, side) - 1), h = w * 0.375;
  const [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side);
  const [x, z] = onWall(r, side, 0, -1.0);
  const base = top + 1.4, yaw = Math.atan2(-rz, rx);
  for (const k of [-0.33, 0.33]) s.box(x + rx * w * k - nx * 0.4, top + (base - top + h) / 2, z + rz * w * k - nz * 0.4, 0.22, base - top + h, 0.22, C.pole);
  s.boxR(x, base + h / 2, z, w + 0.3, h + 0.3, 0.28, 0x2a2c30, 0, yaw, 0);
  s.boxR(x - nx * 0.2, base - 0.15, z - nz * 0.2, w, 0.08, 0.7, C.pole, 0, yaw, 0);   // catwalk
  const pool = AD_POOLS[ad[0]] ?? AD_BILLBOARD;
  DC.quads.push({ x: x + nx * 0.15, y: base + h / 2, z: z + nz * 0.15, w, h, rotY: faceYaw(nx, nz), ...signAtlas.adUV(pool[ad[1] % pool.length] as never) });
  DC.ads = true;
}
// A faded painted sign high on a blank wall (in the Victorian city, a freshly painted one).
export function ghostSign(r: Rect, side: number, y: number, rnd: Rand) {
  const [nx, nz] = SIDE_N[side], w = Math.min(10, wallLen(r, side) - 2);
  if (w < 5) return;
  const [x, z] = onWall(r, side, range(rnd, -0.15, 0.15) * (wallLen(r, side) - w), 0.04);
  DC.quads.push({ x, y, z, w, h: w * 0.375, rotY: faceYaw(nx, nz), ...signAtlas.adUV(pick(rnd, CT?.wallAds ?? AD_GHOST)) });
  DC.ads = true;
}

// ---- fire escapes -------------------------------------------------------------------------------
export function fireEscape(s: Batch, b: Rect, side: number, floors: number, firstH: number, floorH: number, rnd: Rand) {
  const [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side), yaw = Math.atan2(-rz, rx);
  const u = range(rnd, -0.25, 0.25) * wallLen(b, side);
  const iron = 0x26282b;
  for (let f = 1; f < floors; f++) {
    const y = CURB_H + firstH + (f - 1) * floorH + 0.05;
    const [x, z] = onWall(b, side, u, 0.45);
    s.boxR(x, y, z, 2.8, 0.06, 0.9, iron, 0, yaw, 0);
    s.boxR(x + nx * 0.42, y + 0.5, z + nz * 0.42, 2.8, 0.04, 0.04, iron, 0, yaw, 0);   // rail
    for (const k of [-1.38, 1.38]) s.box(x + rx * k + nx * 0.42, y + 0.25, z + rz * k + nz * 0.42, 0.04, 0.5, 0.04, iron);
    if (f > 1) {   // stair down to the platform below
      const [sx, sz] = onWall(b, side, u + 0.4, 0.45);
      s.boxR(sx, y - floorH / 2, sz, Math.hypot(1.8, floorH) * 0.95, 0.05, 0.6, iron, 0, yaw, Math.atan2(floorH, 1.8));
    }
  }
}

// What lies on the road of the street being drawn (FURNITURE.street) stands this much prouder where
// the street climbs: where the road's profile bends, a manhole cover or a crossing, the lane's dash
// under it and the asphalt are cut into chords of their own, which miss each other by up to 1.5 cm.
export function climbProud(): number {
  const gr = DC.plan.ground, st = DC.plan.graph.streets[FURNITURE.street];
  return st && gr.node(st.n0) !== gr.node(st.n1) ? 0.015 : 0;
}

// ---- street furniture ---------------------------------------------------------------------------
// Along one sidewalk of a street segment: `at(p, across)` maps the segment's along coordinate and
// an across offset to a box call; `busy` holds along positions already taken (trees, lights,
// signs, driveways), widened as items are placed.
// (Along the segment from a0 to a1: on the old grid, STREET to BLOCK.)
// Furniture a city file lists for one side of a street (cityfile.ts): each piece's kind (PK) and
// its place along the street, in the street's frame. And, while drafting, what the placing below
// picks: [street, kind, along, inward] for each piece (FURNITURE.out, read by tools/cityfiles.ts).
export type FurnitureItem = [number, number];
export const FURNITURE = { out: null as number[] | null, street: -1 };
// The pavement's furniture along one side of a street: a hydrant, a bin, benches, a mailbox, and
// in the shops newspaper boxes, parking meters, a bus shelter and a bike rack, each clear of what
// already stands there (busy). `given`: what a city file lists for this side, drawn in place of
// what the placing picks. (The placing still runs, drawing nothing: its random draws are taken as
// ever, so what the chunk lays out after it stays where it was.)
export function streetFurniture(s: Batch, g: Batch, district: District, kerbAcross: number, inward: number, axis: 0 | 1, busy: number[][], rnd: Rand, a0 = STREET, a1 = BLOCK, given: readonly FurnitureItem[] | null = null) {
  const box = (al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) =>
    axis === 0 ? s.box(al, y, ac, lal, h, lac, color) : s.box(ac, y, al, lac, h, lal, color);
  const cyl = (al: number, y: number, ac: number, r: number, h: number, color: number, seg = 8) =>
    axis === 0 ? s.cyl(al, y, ac, r, h, color, seg) : s.cyl(ac, y, al, r, h, color, seg);
  const rec = (p: number, across: number, r: number, kind = 0) => axis === 0 ? pavementObstacle(p, across, r, kind) : pavementObstacle(across, p, r, kind);
  const ac = kerbAcross + inward * 0.7, y0 = CURB_H;   // 0.7 m in from the kerb face
  // Each kind drawn at p along, with what it stands in the walkers' way as (a bus shelter, long and
  // set back, as a row of circles along its roof; a bench, long and shallow, as a row along it).
  // A themed city may draw its own piece in each one's place, of about its footprint, and record the
  // same obstacles; or have none, where only the walkers' obstacles are kept (ThemeBuild.furniture).
  const own = CT?.furniture;
  const piece: Record<number, (p: number) => void> = own === "bare" ? Object.fromEntries(Object.values(PK).map((k) => [k, (p: number) => rec(p, ac, 0.45, k)])) : own ? ownPieces(s, kerbAcross, inward, axis, y0, rec, own) : {
    [PK.hydrant]: (p) => { cyl(p, y0 + 0.35, ac, 0.13, 0.7, 0xc0392b); cyl(p, y0 + 0.74, ac, 0.16, 0.1, 0xc0392b); box(p, y0 + 0.45, ac, 0.42, 0.1, 0.1, 0xd04a3a); rec(p, ac, 0.45, PK.hydrant); },
    [PK.trash]: (p) => { cyl(p, y0 + 0.45, ac, 0.28, 0.9, 0x2e4a3a); cyl(p, y0 + 0.92, ac, 0.3, 0.06, 0x223a2e); rec(p, ac, 0.45, PK.trash); },
    [PK.bench]: (p) => {
      box(p, y0 + 0.45, ac + inward * 0.1, 1.8, 0.08, 0.45, 0x7a5232); box(p, y0 + 0.75, ac + inward * 0.33, 1.8, 0.4, 0.06, 0x7a5232);
      for (const k of [-0.8, 0.8]) box(p + k, y0 + 0.22, ac + inward * 0.1, 0.07, 0.44, 0.4, 0x2a2b2e);
      for (const k of [-0.6, 0, 0.6]) rec(p + k, ac + inward * 0.2, 0.42, PK.bench);
    },
    // (A mailbox's lid overhangs: shared planes flicker.)
    [PK.mailbox]: (p) => { box(p, y0 + 0.55, ac, 0.5, 1.1, 0.45, 0x1f4f9f); box(p, y0 + 1.1, ac, 0.52, 0.1, 0.47, 0x1a3f80); rec(p, ac, 0.45, PK.mailbox); },
    [PK.news]: (p) => { for (const [k, c] of [[-0.4, 0xc0392b], [0.3, 0xf2c200]] as const) box(p + k, y0 + 0.5, ac, 0.45, 1.0, 0.4, c); rec(p, ac, 0.9, PK.news); },
    [PK.meter]: (p) => { cyl(p, y0 + 0.6, kerbAcross + inward * 0.45, 0.04, 1.2, 0x55585c, 5); box(p, y0 + 1.28, kerbAcross + inward * 0.45, 0.2, 0.28, 0.16, 0x9aa0a6); rec(p, kerbAcross + inward * 0.45, 0.15, PK.meter); },
    [PK.shelter]: (p) => {
      const back = kerbAcross + inward * 1.75, front = kerbAcross + inward * 0.35;   // open to the kerb, clear of the walkway
      box(p, y0 + 1.25, back, 3.6, 2.5, 0.06, 0x8fb8c8); box(p, y0 + 2.55, (back + front) / 2, 3.8, 0.1, 1.6, 0x3a3d40);
      for (const k of [-1.75, 1.75]) box(p + k, y0 + 1.25, (back + front) / 2, 0.08, 2.5, 1.4, 0x3a3d40);
      box(p, y0 + 0.45, back - inward * 0.3, 2.8, 0.08, 0.4, 0x55585c);
      for (const k of [-1.425, -0.475, 0.475, 1.425]) rec(p + k, kerbAcross + inward * 1.05, 0.8, PK.shelter);
    },
    [PK.rack]: (p) => { for (const k of [-0.6, 0, 0.6]) box(p + k, y0 + 0.4, ac, 0.05, 0.8, 0.6, 0x9aa0a6); rec(p, ac, 1.05, PK.rack); },
  };
  const put = (kind: number, p: number) => {
    if (given) return;
    piece[kind](p);
    FURNITURE.out?.push(FURNITURE.street, kind, p, inward);
  };
  const free = (p: number, half: number, end = 2.5) => p - half > a0 + end && p + half < a1 - end && busy.every(([a, b]) => p + half < a || p - half > b);
  const place = (half: number, kind: number) => {
    // (A bus shelter 6 m clear of the corners, where the crossing guard's children gather
    // (vignettes.ts guard): they walked through its glass.)
    const end = kind === PK.shelter ? 6 : 2.5;
    for (let t = 0; t < 12; t++) {
      const p = range(rnd, a0 + 3, a1 - 3);
      if (free(p, half, end)) { put(kind, p); busy.push([p - half - 0.4, p + half + 0.4]); return true; }
    }
    return false;
  };
  // Every sidewalk gets a hydrant.
  place(0.3, PK.hydrant);
  if (district !== "industrial") {
    // Trash can and a bench.
    place(0.3, PK.trash);
    if (district !== "residential" || rnd() < 0.3) place(0.95, PK.bench);
    if (rnd() < 0.5) place(0.3, PK.mailbox);
    if (district === "commercial" || district === "downtown") {
      place(0.75, PK.news);   // newspaper boxes
      // A row of parking meters along the kerb.
      const start = range(rnd, a0 + 6, a0 + 14);
      for (let i = 0; i < 4; i++) {
        const p = start + i * 6;
        if (!free(p, 0.15)) continue;
        put(PK.meter, p); busy.push([p - 0.3, p + 0.3]);
      }
      if (rnd() < 0.3) place(1.9, PK.shelter);   // bus shelter
    }
    if (district === "downtown" && rnd() < 0.5) place(0.9, PK.rack);   // bike rack
    // A manhole cover in the road (where by its street and side, as the stream's draws differ between
    // a city drawn by its rules and one drawn from its file).
    const mh = a0 + 8 + hash2(FURNITURE.street, inward, Math.round(a0 * 10), DC.plan.seed) * Math.max(0, a1 - a0 - 16);
    // (A themed city's may be its own: ThemeBuild.manhole.)
    const [mx, mz] = axis === 0 ? [mh, STREET / 2 + inward * -3] : [STREET / 2 + inward * -3, mh];
    if (CT?.manhole) CT.manhole(g, mx, mz); else g.cyl(mx, 0.014 + climbProud(), mz, 0.38, 0.01, 0x3a3b3e, 10);
  }
  for (const [kind, p] of given ?? []) {
    PAVEMENT.tag = { street: FURNITURE.street, kind, p, inward };
    try { piece[kind]?.(p); } finally { PAVEMENT.tag = null; }
    FURNITURE.out?.push(FURNITURE.street, kind, p, inward);
  }
}

// A themed city's piece of street furniture (ThemeBuild.furniture): drawn at (x, z) on the kerb's
// face, standing in from it towards (ix, iz), on the pavement at y0.
export type FurniturePiece = (s: Batch, x: number, z: number, ix: number, iz: number, y0: number) => void;
// A themed city's pieces for streetFurniture, by kind: each drawn at p along the kerb at kerbAcross,
// standing in from it towards `inward`, and recorded as the modern piece it replaces is.
function ownPieces(s: Batch, kerbAcross: number, inward: number, axis: 0 | 1, y0: number, rec: (p: number, across: number, r: number, kind?: number) => void, table: Record<number, FurniturePiece>): Record<number, (p: number) => void> {
  const ac = kerbAcross + inward * 0.7;
  const at = (kind: number, p: number) => { if (axis === 0) table[kind](s, p, kerbAcross, 0, inward, y0); else table[kind](s, kerbAcross, p, inward, 0, y0); };
  return {
    [PK.hydrant]: (p) => { at(PK.hydrant, p); rec(p, ac, 0.45, PK.hydrant); },
    [PK.trash]: (p) => { at(PK.trash, p); rec(p, ac, 0.45, PK.trash); },
    [PK.bench]: (p) => { at(PK.bench, p); for (const k of [-0.6, 0, 0.6]) rec(p + k, ac + inward * 0.2, 0.42, PK.bench); },
    [PK.mailbox]: (p) => { at(PK.mailbox, p); rec(p, ac, 0.45, PK.mailbox); },
    [PK.news]: (p) => { at(PK.news, p); rec(p, ac, 0.9, PK.news); },
    [PK.meter]: (p) => { at(PK.meter, p); rec(p, kerbAcross + inward * 0.45, 0.15, PK.meter); },
    [PK.shelter]: (p) => { at(PK.shelter, p); for (const k of [-1.425, -0.475, 0.475, 1.425]) rec(p + k, kerbAcross + inward * 1.05, 0.8, PK.shelter); },
    [PK.rack]: (p) => { at(PK.rack, p); rec(p, ac, 1.05, PK.rack); },
  };
}

// ---- signature pieces -------------------------------------------------------------------------------
export const ELEVATED_Y = 7.0;
// How far the elevated lines run on out of town, east and west, into the distance (ElevatedReach).
export const ELEVATED_REACH = 2500;

// One block's length of the line's deck, from x0 (block-local x from 0 to BLOCK otherwise): the
// track's top is at ELEVATED_Y + 0.5. What holds it up is elevatedBent's, placed by the street
// beneath (citystreets.ts buildStreet) or out of town (elevated.ts).
export const EL_DECK = 0x5a5e62, EL_STEEL = 0x4a5450, EL_RAIL = 0x8a8f94;
// The deck from x0 to x1 along the street's frame (a block, on the grid).
export function buildElevated(s: Batch, x0 = 0, x1 = x0 + BLOCK) {
  s.span(x0, ELEVATED_Y, 5, x1, ELEVATED_Y + 0.5, 13, EL_DECK);
  for (const z of [5.2, 12.8]) s.span(x0, ELEVATED_Y - 0.6, z - 0.2, x1, ELEVATED_Y, z + 0.2, EL_STEEL);
  for (const z of [5.1, 12.9]) s.span(x0, ELEVATED_Y + 0.5, z - 0.05, x1, ELEVATED_Y + 1.4, z + 0.05, EL_STEEL);
  for (const z of [6.4, 7.8, 10.2, 11.6]) s.span(x0, ELEVATED_Y + 0.5, z - 0.06, x1, ELEVATED_Y + 0.62, z + 0.06, EL_RAIL);
}
// The across positions of a bent's two columns (block-local z): on each sidewalk, 0.5 m in from
// the kerb face, so the road beneath stays clear.
export const EL_COLUMNS = [2.5, 15.5] as const;
// A bent at x under a deck whose top is at `top`: a column on each side of the street, with a
// footing, knee braces and a crossbeam under the deck's girders, wider than the deck so that it
// shows from above. Its feet are at y = 0.
// Near the foot of a ramp, where there is no room for columns, it is just the crossbeam standing on
// the ground under the girders.
export function elevatedBent(s: Batch, x: number, top: number) {
  const beamTop = top - 1.1, beamBot = beamTop - 0.7, steel = EL_STEEL;
  if (beamBot < 1.2) { s.span(x - 0.35, 0, 4.6, x + 0.35, beamTop, 13.4, steel); return; }
  s.span(x - 0.35, beamBot, EL_COLUMNS[0] - 0.4, x + 0.35, beamTop, EL_COLUMNS[1] + 0.4, steel);
  for (const z of EL_COLUMNS) {
    const inward = z < 9 ? 1 : -1;
    s.box(x, beamBot / 2, z, 0.6, beamBot, 0.6, steel);
    s.box(x, 0.25, z, 1.03, 0.5, 1.03, 0x8a8780);                                        // footing (past the kerb's face, and a loading zone's yellow kerb's, which its side shared)
    s.box(x, beamBot + 0.05, z, 0.8, 0.3, 0.8, steel);                                      // cap
    const k = 1.3, len = Math.hypot(k, k);                                                  // knee brace
    s.boxR(x, beamBot - k / 2, z + (inward * k) / 2, 0.22, len, 0.22, steel, inward * Math.PI / 4, 0, 0);
  }
}
// A cable car's tracks from a0 to a1 along a street, in the street's own frame: along z on a
// north-south street (`axis` 1), and along x on any other.
export function buildCableTracks(g: Batch, axis: 0 | 1, a0: number, a1: number) {
  const strip = (c: number, w: number, top: number, color: number) => {
    if (axis === 1) g.span(c - w, 0.012, a0, c + w, top, a1, color); else g.span(a0, 0.012, c - w, a1, top, c + w, color);
  };
  for (const lane of [7.5, 10.5]) {
    for (const k of [-0.72, 0.72]) strip(lane + k, 0.05, 0.03, 0x8a8f94);
    strip(lane, 0.03, 0.025, 0x111214);
  }
}

// Container stacks and a gantry crane in a port's industrial yard (Y: the yard rect).
export function portCrane(s: Batch, Y: Rect, alongX: boolean, rnd: Rand) {
  const colors = [0xc0392b, 0x1f6fb2, 0x2e8b57, 0xe0a020, 0x7a3e9d, 0xd9d9d4, 0x1c6f78];
  const L = alongX ? Y.x1 - Y.x0 : Y.z1 - Y.z0, W = alongX ? Y.z1 - Y.z0 : Y.x1 - Y.x0;
  if (L < 14 || W < 6) return;
  const at = (a: number, c: number): [number, number] => alongX ? [Y.x0 + a, Y.z0 + c] : [Y.x0 + c, Y.z0 + a];
  for (let a = 2; a + 6.2 < L - 1; a += 6.4)
    for (let c = 1.6; c + 1.2 < W - 0.6; c += 2.6) {
      const n = irange(rnd, 0, 3);
      for (let k = 0; k < n; k++) { const [x, z] = at(a + 3.1, c); s.box(x, k * 2.6 + 1.3, z, alongX ? 6.0 : 2.4, 2.55, alongX ? 2.4 : 6.0, pick(rnd, colors)); }
    }
  // Gantry straddling the stacks, partway along.
  const a = range(rnd, 4, L - 4), red = 0xc0442a, H = 14;
  for (const c of [0.3, W - 0.3]) { const [x, z] = at(a, c); s.box(x, H / 2, z, 0.6, H, 0.6, red); }
  const [x0, z0] = at(a, 0.3), [x1, z1] = at(a, W - 0.3);
  s.span(Math.min(x0, x1) - 0.4, H, Math.min(z0, z1) - 0.4, Math.max(x0, x1) + 0.4, H + 1.1, Math.max(z0, z1) + 0.4, red);
  const [tx, tz] = at(a, W * 0.4);
  s.box(tx, H - 0.6, tz, 2.2, 1.2, 2.2, 0xe0a020);
  s.box(tx, H - 3, tz, 0.08, 4.4, 0.08, 0x222222);
}
// A rail spur along an industrial yard, sometimes with a boxcar on it.
export function railSpur(g: Batch, s: Batch, Y: Rect, alongX: boolean, rnd: Rand) {
  const mid = alongX ? (Y.z0 + Y.z1) / 2 : (Y.x0 + Y.x1) / 2;
  const [a0, a1] = alongX ? [Y.x0, Y.x1] : [Y.z0, Y.z1];
  const span = (p0: number, p1: number, c0: number, c1: number, y0: number, y1: number, col: number, b: Batch) =>
    alongX ? b.span(p0, y0, c0, p1, y1, c1, col) : b.span(c0, y0, p0, c1, y1, p1, col);
  span(a0, a1, mid - 1.6, mid + 1.6, CURB_H, CURB_H + 0.05, 0x6a645c, g);
  for (let p = a0 + 0.4; p < a1; p += 0.9) span(p - 0.12, p + 0.12, mid - 1.3, mid + 1.3, CURB_H + 0.05, CURB_H + 0.1, 0x4a3a2c, g);
  for (const k of [-0.72, 0.72]) span(a0, a1, mid + k - 0.05, mid + k + 0.05, CURB_H + 0.1, CURB_H + 0.2, 0x8a8f94, g);
  if (a1 - a0 > 16 && rnd() < 0.6) {
    const p = range(rnd, a0 + 7, a1 - 7), col = pick(rnd, [0x7a3e2e, 0x5a4a3a, 0x8a5a2a, 0x2f4a62]);
    span(p - 6, p + 6, mid - 1.4, mid + 1.4, CURB_H + 1.1, CURB_H + 4.2, col, s);
    span(p - 1.2, p + 1.2, mid - 1.45, mid + 1.45, CURB_H + 1.3, CURB_H + 3.8, shade(col, 0.75), s);
    for (const q of [p - 4.5, p + 4.5]) span(q - 1, q + 1, mid - 1.1, mid + 1.1, CURB_H + 0.2, CURB_H + 1.1, 0x1c1c1e, s);
  }
}

// A flagpole with a waving flag (stripes of `colors`, top to bottom).
export function flagpole(s: Batch, x: number, z: number, h: number, colors: number[], yaw: number) {
  s.cyl(x, CURB_H + h / 2, z, 0.06, h, 0xd8dadc, 6);
  s.ico(x, CURB_H + h + 0.05, z, 0.1, 0xd4af37);
  const L = DC.lamps, len = 1.6, fh = 1.0, n = 5, dx = Math.cos(yaw), dz = -Math.sin(yaw);
  const normalAng = Math.atan2(Math.cos(yaw), Math.sin(yaw));   // the cloth's normal in xz, as atan2(z, x)
  colors.forEach((c, k) => {
    const sh = fh / colors.length, y = CURB_H + h - 0.15 - sh * (k + 0.5);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * len / n;
      L.aux.set(u, FLAG_WAVE, normalAng);
      L.boxR(x + dx * u, y, z + dz * u, len / n + 0.01, sh, 0.03, c, 0, yaw, 0);
    }
  });
  L.aux.set(0, 0, -1);
}

// ---- the town square (Main Street) ------------------------------------------------------------------
// A courthouse with a clock tower on a lawn, a bandstand, flags and benches (its trees: city.ts
// DRAW.townSquare).
export function buildTownSquare(g: Batch, s: Batch, B: Rect, rnd: Rand) {
  g.span(B.x0, 0, B.z0, B.x1, LOT_TOP, B.z1, CS.grass);
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  g.span(B.x0, CURB_H, cz - 1.2, B.x1, CURB_H + 0.02, cz + 1.2, C.path);
  g.span(cx - 1.2, CURB_H, B.z0, cx + 1.2, CURB_H + 0.02, B.z1, C.path);
  const stone = 0xece6d6, roof = 0x5f6b72;
  const r: Rect = { x0: cx - 10, z0: cz - 7, x1: cx + 10, z1: cz + 7 };
  s.span(r.x0 - 1, CURB_H, r.z0 - 1, r.x1 + 1, CURB_H + 0.8, r.z1 + 1, 0xd8d2c2);          // plinth
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H + 0.8, [{ tile: FACADE.DECO, floors: 2, floorH: 3.6 }], stone, 0, FACADE.LOBBY);
  s.span(r.x0 - 0.3, top, r.z0 - 0.3, r.x1 + 0.3, top + 0.6, r.z1 + 0.3, 0xdcd4c0);
  for (let k = 0; k < 6; k++) s.cyl(r.x0 + 4 + k * 2.4, CURB_H + 0.8 + 3.6, r.z1 + 1.5, 0.32, 7.2, stone, 10);   // portico
  s.prism(cx, top + 1.2, r.z1 + 0.8, 14.5, 2.4, 2.4, stone, 0);
  // Clock tower.
  const T = 4.6, th = 13;
  const tt = facadeBox(s, cx - T / 2, cz - T / 2, cx + T / 2, cz + T / 2, top + 0.6, [{ tile: FACADE.BLANK, floors: 1, floorH: th }], stone);
  for (const [nx, nz] of SIDE_N) {
    const fx = cx + nx * (T / 2 + 0.05), fz = cz + nz * (T / 2 + 0.05), y = tt - 2.6;
    s.cyl(fx, y, fz, 1.5, 0.08, 0xfff8e6, 16, nz !== 0 ? Math.PI / 2 : 0, nx !== 0 ? Math.PI / 2 : 0);
    const yaw = Math.atan2(nx, nz);   // hands lie flat on the face
    s.boxR(fx + nx * 0.06, y + 0.45, fz + nz * 0.06, 0.12, 0.9, 0.04, 0x1a1a1a, 0, yaw, 0);           // hour hand
    s.boxR(fx + nx * 0.07, y + 0.15, fz + nz * 0.07, 1.15, 0.09, 0.04, 0x1a1a1a, 0, yaw, 0.6);        // minute hand
  }
  s.span(cx - T / 2 - 0.3, tt, cz - T / 2 - 0.3, cx + T / 2 + 0.3, tt + 0.5, cz + T / 2 + 0.3, 0xdcd4c0);
  s.cone(cx, tt + 2.6, cz, T * 0.62, 4.2, roof, 4);
  s.cyl(cx, tt + 5.3, cz, 0.05, 1.4, 0xd4af37, 4);
  // Bandstand, flags, benches and trees.
  const bx = cx - 14, bz = cz - 13;
  s.cyl(bx, CURB_H + 0.3, bz, 3, 0.6, 0xf2f2ea, 8);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; s.cyl(bx + Math.cos(a) * 2.6, CURB_H + 1.9, bz + Math.sin(a) * 2.6, 0.08, 2.6, 0xffffff, 5); }
  s.cone(bx, CURB_H + 4.0, bz, 3.4, 1.8, 0xc0392b, 8);
  for (const k of [-3, 0, 3]) flagpole(s, cx + k, r.z1 + 5, 7, k === 0 ? [0xb22234, 0xffffff, 0xb22234, 0xffffff] : [0x1f4f9f, 0xf2c200], 0);
}

// A white view tower for a hilltop park, in the manner of San Francisco's Coit Tower: a stepped
// square base, a tall shaft that narrows a little, an open arcade round its top and a small drum
// over that. It is about 43 m tall.
export function viewTower(s: Batch, x: number, z: number) {
  const pale = 0xf2ecdc, trim = 0xdcd4c2, y = CURB_H;
  s.span(x - 8, 0, z - 8, x + 8, y + 4, z + 8, trim);
  s.span(x - 6.6, y + 4, z - 6.6, x + 6.6, y + 5.4, z + 6.6, pale);
  s.lathe("viewShaft", [[1, 0], [0.9, 1]], x, y + 5.4, z, 5.2, 29, pale, 16);
  s.cyl(x, y + 34.7, z, 5.2, 0.8, trim, 16);
  s.cyl(x, y + 37.2, z, 3.9, 4.4, 0x5a6068, 16);
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; s.box(x + Math.cos(a) * 4.6, y + 37.2, z + Math.sin(a) * 4.6, 0.7, 4.4, 1.2, pale, -a); }
  s.cyl(x, y + 39.8, z, 5.2, 0.9, trim, 16);
  s.cyl(x, y + 41.3, z, 4, 2.2, pale, 16);
  s.cyl(x, y + 42.6, z, 4.3, 0.5, trim, 16);
}

// A water tower with the town's name, in a back garden or yard (Main Street).
// A steel member from A to B, `w` square (a leg, a girder, a brace or a ladder's rail).
function wtRod(s: Batch, A: [number, number, number], B: [number, number, number], w: number, color: number) {
  const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], len = Math.hypot(dx, dy, dz) || 1e-3;
  s.boxR((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, len, w, w, color, 0, Math.atan2(-dz, dx), Math.asin(Math.max(-1, Math.min(1, dy / len))));
}
// The tank's profile, turned (radius, height as fractions of WT_R and the tank's height): its
// rounded bottom, its wall, its conical roof.
const WT_TANK = [[0, 0], [0.45, 0.02], [0.8, 0.08], [0.97, 0.17], [1, 0.25], [1, 0.75], [0.97, 0.78], [0.5, 0.92], [0.08, 1]] as const;
const WT_R = 4, WT_STEEL = 0x6a7a84;
// The tank stands on four legs splayed wide at the ground, leaning in to its balcony, tied by
// girders at two heights with X-braces between them, a riser pipe up the middle; a ladder climbs
// one leg to the balcony round the tank and another its roof. The town's name is painted on the
// tank's wall, all round.
export function waterTower(s: Batch, x: number, z: number, slotUV: ReturnType<SignAtlas["uv"]> | null) {
  const legs = 15, y0 = CURB_H, tank = 0xa8c4d8, top = 3.0, foot = 4.6, H = 9.2, tb = y0 + legs - 1.6;
  const at = (dx: number, dz: number, y: number, r: number): [number, number, number] => [x + dx * r, y, z + dz * r];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // (Where a leg is at height y: from its foot, out wide, up to under the tank's wall.)
  const legAt = (k: number, y: number) => { const f = (y - y0) / legs, r = foot + (top - foot) * f; return at(corners[k][0], corners[k][1], y, r); };
  for (let k = 0; k < 4; k++) {
    wtRod(s, legAt(k, y0), legAt(k, y0 + legs), 0.34, WT_STEEL);
    s.box(...legAt(k, y0 + 0.2), 0.8, 0.4, 0.8, 0x8a8478);   // its footing
  }
  // Girders round the legs at two heights, and X-braces in each panel between them and the ground.
  const ties = [y0 + 0.6, y0 + 6, y0 + 11];
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    for (const y of ties.slice(1)) wtRod(s, legAt(k, y), legAt(k1, y), 0.18, WT_STEEL);
    for (let j = 0; j + 1 < ties.length; j++) {
      wtRod(s, legAt(k, ties[j]), legAt(k1, ties[j + 1]), 0.06, 0x56646c);
      wtRod(s, legAt(k1, ties[j]), legAt(k, ties[j + 1]), 0.06, 0x56646c);
    }
  }
  s.cyl(x, y0 + (tb - y0) / 2 + 0.3, z, 0.45, tb - y0 + 0.6, 0x7e8c94, 10);   // the riser
  // The tank, its band, the balcony round it on brackets, the balcony's railing on posts.
  s.lathe("wtTank", WT_TANK, x, tb, z, WT_R, H, tank, 20);
  s.tubeSeg(x, tb + H * 0.62, z, WT_R + 0.02, 0.35, shade(tank, 0.82), 20);
  const by = y0 + legs;
  s.cyl(x, by, z, WT_R + 0.75, 0.12, 0x56646c, 20);
  s.tubeSeg(x, by + 1.05, z, WT_R + 0.72, 0.06, WT_STEEL, 20); s.tubeSeg(x, by + 0.55, z, WT_R + 0.72, 0.04, WT_STEEL, 20);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; s.box(x + Math.cos(a) * (WT_R + 0.72), by + 0.55, z + Math.sin(a) * (WT_R + 0.72), 0.06, 1.0, 0.06, WT_STEEL); }
  // The roof's vent and its light, and the ladders: up the leg at (1, 1) to the balcony, and up
  // the roof from the balcony.
  s.cyl(x, tb + H + 0.15, z, 0.35, 0.3, shade(tank, 0.75), 8); s.ico(x, tb + H + 0.45, z, 0.12, 0xd02a1a);
  const L0 = legAt(2, y0 + 0.4), L1 = legAt(2, by), side: [number, number] = [0.32, -0.32];
  for (const o of side) wtRod(s, [L0[0] + o, L0[1], L0[2] - o], [L1[0] + o, L1[1], L1[2] - o], 0.05, 0x56646c);
  for (let i = 0; i <= 28; i++) { const f = i / 28, P = [L0[0] + (L1[0] - L0[0]) * f, L0[1] + (L1[1] - L0[1]) * f, L0[2] + (L1[2] - L0[2]) * f]; wtRod(s, [P[0] + side[0], P[1], P[2] - side[0]], [P[0] + side[1], P[1], P[2] - side[1]], 0.035, 0x56646c); }
  const rf = (f: number): [number, number, number] => { const p = Math.min(1, Math.max(0, (f - 0.75) / 0.25)), r = WT_R * (0.97 - 0.89 * p) + 0.05; return [x + r * 0.707, tb + H * f, z + r * 0.707]; };
  for (const o of [-0.25, 0.25]) wtRod(s, [rf(0.77)[0] + o, rf(0.77)[1], rf(0.77)[2] - o], [rf(0.98)[0] + o, rf(0.98)[1], rf(0.98)[2] - o], 0.04, 0x56646c);
  if (slotUV) for (const [nx, nz] of SIDE_N) DC.quads.push({ x: x + nx * (WT_R + 0.04), y: tb + H * 0.45, z: z + nz * (WT_R + 0.04), w: 6.4, h: 0.8, rotY: faceYaw(nx, nz), ...slotUV });
}

// ---- plaza statues ------------------------------------------------------------------------------------
// Giant stuffed animals as public art: a red panda and a capybara mid-game at a chess table.
export function chessStatues(s: Batch, cx: number, cz: number, yaw: number) {
  const rot = (x: number, z: number): [number, number] => [cx + x * Math.cos(yaw) + z * Math.sin(yaw), cz - x * Math.sin(yaw) + z * Math.cos(yaw)];
  const y0 = CURB_H;
  // Table and board.
  // (Board and squares turned with the table, as rot() lays them out: turned the other way, the
  // squares overlapped their neighbours and flickered.)
  { const [x, z] = rot(0, 0); s.cyl(x, y0 + 0.5, z, 0.25, 1.0, 0x5a4030, 6); s.box(x, y0 + 1.05, z, 1.8, 0.1, 1.8, 0x7a5232, yaw);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const [px, pz] = rot(-0.6 + i * 0.4, -0.6 + j * 0.4); s.box(px, y0 + 1.11, pz, 0.4, 0.02, 0.4, (i + j) % 2 ? 0xf2efe6 : 0x2a2a2a, yaw); }
    for (const [i, j, c] of [[0.2, 0.4, 0xf2efe6], [-0.2, -0.4, 0x2a2a2a], [0.6, -0.2, 0x2a2a2a]] as const) { const [px, pz] = rot(i, j); s.cyl(px, y0 + 1.3, pz, 0.07, 0.35, c, 6); } }
  // Red panda, sitting at -x facing the table.
  { const fur = 0xc4502a, dark = 0x3a2420, cream = 0xf2e6d6;
    const [x, z] = rot(-2.2, 0);
    s.ico(x, y0 + 1.5, z, 1.2, fur, 1.15, -yaw);
    s.ico(...rotY(rot, -2.0, 0, y0 + 1.1), 0.75, dark, 1.3, -yaw);
    const [hx, hz] = rot(-1.9, 0); s.ico(hx, y0 + 3.0, hz, 0.75, fur, 0.9, -yaw);
    const [mx, mz] = rot(-1.3, 0); s.ico(mx, y0 + 2.85, mz, 0.36, cream, 0.8, -yaw);
    for (const k of [-0.45, 0.45]) { const [ex, ez] = rot(-1.55, k); s.ico(ex, y0 + 3.1, ez, 0.2, cream, 1, -yaw); const [kx, kz] = rot(-1.95, k * 1.25); s.cone(kx, y0 + 3.75, kz, 0.24, 0.45, fur, 5); }
    for (const k of [-0.25, 0.25]) { const [ex, ez] = rot(-1.2, k); s.ico(ex, y0 + 3.05, ez, 0.07, 0x111111); }
    for (let i = 0; i < 6; i++) { const [tx, tz] = rot(-3.0 - Math.sin(i * 0.5) * 0.6, -0.9 - i * 0.2); s.ico(tx, y0 + 0.45 + i * 0.32, tz, 0.4, i % 2 ? cream : fur, 1, -yaw); }
    for (const k of [-0.5, 0.5]) { const [ax, az] = rot(-1.3, k); s.boxR(ax, y0 + 1.8, az, 1.0, 0.3, 0.3, dark, 0, -yaw, -0.4); } }
  // Capybara, sitting at +x facing the table: a placid barrel with a blunt square head.
  { const fur = 0x8a6a48, dark = 0x5a4430;
    const [x, z] = rot(2.3, 0);
    s.ico(x, y0 + 1.4, z, 1.25, fur, 1.05, -yaw);
    const [hx, hz] = rot(1.6, 0); s.boxR(hx, y0 + 2.7, hz, 1.3, 0.9, 0.95, fur, 0, -yaw, 0.15);
    const [nx, nz] = rot(1.0, 0); s.boxR(nx, y0 + 2.55, nz, 0.4, 0.6, 0.8, dark, 0, -yaw, 0);
    for (const k of [-0.38, 0.38]) { const [ex, ez] = rot(1.85, k); s.ico(ex, y0 + 3.25, ez, 0.14, dark, 1, -yaw); const [ix, iz] = rot(1.35, k); s.ico(ix, y0 + 2.95, iz, 0.07, 0x111111); }
    for (const k of [-0.5, 0.5]) { const [ax, az] = rot(1.5, k); s.boxR(ax, y0 + 1.7, az, 0.9, 0.3, 0.3, dark, 0, -yaw, 0.4); } }
}
const rotY = (rot: (x: number, z: number) => [number, number], x: number, z: number, y: number): [number, number, number] => { const [a, b] = rot(x, z); return [a, y, b]; };

// The Ryder rooftop sign on the Ryder warehouse: big, lit, double-sided, seen across the city.
export function ryderRoofSign(s: Batch, r: Rect, top: number, side: number, slotUV: ReturnType<SignAtlas["uv"]>) {
  const [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side), [x, z] = onWall(r, side, 0, -3);
  const w = 14, h = 1.75, y = top + 3.2;
  for (const k of [-5, 0, 5]) s.box(x + rx * k, top + 1.3, z + rz * k, 0.25, 2.6, 0.25, C.pole);
  s.boxR(x, y, z, w + 0.4, h + 0.4, 0.3, 0x2a2c30, 0, Math.atan2(-rz, rx), 0);
  for (const k of [1, -1]) DC.quads.push({ x: x + nx * 0.16 * k, y, z: z + nz * 0.16 * k, w, h, rotY: faceYaw(nx * k, nz * k), ...slotUV });
}

// Baton Tower's crown: the BATON wordmark, lit, on all four sides of the roof.
export function batonCrown(s: Batch, r: Rect, top: number) {
  const w = Math.min(14, Math.min(r.x1 - r.x0, r.z1 - r.z0) - 1.5), h = w * AD_H / AD_W;
  const slotUV = signAtlas.adUV(AD_BATON_MARK);
  DC.ads = true;
  s.span(r.x0 + 0.4, top, r.z0 + 0.4, r.x1 - 0.4, top + h + 0.8, r.z1 - 0.4, 0x15171c);
  for (let side = 0; side < 4; side++) {
    const [nx, nz] = SIDE_N[side], [x, z] = onWall(inset(r, 0.4), side, 0, 0.03);
    DC.quads.push({ x, y: top + 0.4 + h / 2, z, w, h, rotY: faceYaw(nx, nz), ...slotUV });
  }
}

// A marquee canopy over a theatre's (or Baton Tower's) entrance, scrolling the city's messages.
export function marqueeCanopy(s: Batch, r: Rect, side: number) {
  const [nx, nz] = SIDE_N[side], [rx, rz] = sideRight(side), w = Math.min(10, wallLen(r, side) - 2);
  const [x, z] = onWall(r, side, 0, 0.8), y = CURB_H + 4.2, yaw = Math.atan2(-rz, rx);
  s.boxR(x, y, z, w + 0.3, 1.0, 1.6, 0x2a2c30, 0, yaw, 0);
  s.boxR(x, y - 0.55, z, w + 0.3, 0.1, 1.6, 0xf2c200, 0, yaw, 0);
  DC.mquads.push({ x: x + nx * 0.82, y, z: z + nz * 0.82, w, h: 0.8, rotY: faceYaw(nx, nz) });
  for (const k of [-1, 1]) {   // the canopy's ends
    const ex = x + rx * k * (w / 2 + 0.16), ez = z + rz * k * (w / 2 + 0.16);
    DC.mquads.push({ x: ex, y, z: ez, w: 1.5, h: 0.8, rotY: faceYaw(rx * k, rz * k) });
  }
}
