// A stretch of the Rows for a marvel to stand in: setts, gutters, kerbs, flags, lamps, one-leaf trees and terraces, the same as the town's own streets,
// so that a marvel's two ends join the town. The town's theme draws its trees, lamps and paving with the functions here too.
//
// Everything is drawn in the marvel's frame (marvels.ts): x along the middle of the street, y up, z to the right. A side of the street is -1 (left) or 1 (right).
//
//   const q = streetBatches();
//   drawStreet(q, { x0: MARVEL_MOUTH, x1: length - MARVEL_MOUTH, seed });     // all of it, or by parts: drawRoad, drawPavement, drawPlanting, terraceParts, backRowParts
//   root.add(...streetMeshes(q));                                             // two draw calls, or three with moving parts, and its lamps light the street after dark
//
// A marvel that bends or cuts its street draws the parts into its batches and moves their vertices (Batch.view) before it calls streetMeshes. The stones keep their size there,
// since they lie by the metres that each vertex carries. It gives `step` so that the ground is cut finely enough to bend.
import * as THREE from "three@0.187.0";
import type { Building, Flank } from "../streetbuild.ts";
import { LAMP_SITES } from "../atmosphere.ts";
import { Batch } from "../geom.ts";
import type { CityGraph, CStreet } from "../citygraph.ts";
import { frameApply, type Frame2 } from "../placed.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { CURB_H, LOT_TOP } from "../grid.ts";
import { SURREAL_DOORS, SURREAL_INK, SURREAL_ROOFS } from "../kit/surreal.ts";
import { hash2, mulberry32 } from "../rng.ts";
import { drawBuilding } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { seasonLeaf, seasonLot } from "./surreal-season.ts";
import { surrealMovingMesh } from "./surreal-moving.ts";
import { SURREAL_FLAGS_LAID, SURREAL_SETTS_LAID, surrealGround, surrealWalls } from "./surreal-walls.ts";

export type StreetSide = -1 | 1;
export const STREET_INK = { road: 0x6b6b69, gutter: 0x4b4b4a, flag: 0xb0ab9b, kerb: 0xc0baa9, get lot() { return seasonLot(0x6f695c); }, soil: 0x4b443a, get leaf() { return seasonLeaf()[0]; }, get leafDark() { return seasonLeaf()[1]; }, get rim() { return seasonLeaf()[2]; }, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc };
export const ROAD_HALF = 6, STREET_GUTTER = 0.45, KERB_WIDE = 0.3, WALK_BACK = 9;   // m from the road's middle to the kerb's face, the gutter's and the kerb's widths, and from the middle to the back of the pavement
export const PLANT_LINE = 6.75, PLANT_FROM = 10, PLANT_STEP = 20;                    // m: trees and lamps stand PLANT_LINE from the middle, the first tree PLANT_FROM along a block and a lamp half a step after each tree
export const TREE_TALL = 7, LAMP_TALL = 4.7;                                        // m over the pavement: a tree's top, and the middle of a lamp's lantern
const TERRACE_IN = 0.4, TERRACE_DEEP = 9.6, CORNER_DEEP = 10.2;                      // m: how far behind the pavement a front stands, and the depths of a house and of a corner house
const LOT_DEEP = 60;                                                                 // m: how far the ground behind the pavement runs
export const BACK_ROWS = [32, 45, 59];                                               // m from the road's middle to the fronts of the rows behind

export interface StreetBatches { ground: Batch; walls: Batch; lamps: number[] }   // (lamps: the middle of each lantern, x, y, z)
export const streetBatches = (): StreetBatches => ({ ground: new Batch(), walls: new Batch(), lamps: [] });
// A stretch from x0 to x1. `step` is the longest that a piece of its ground may be along x (m), and `sides` which sides it has. `ends` says what stands at each end of its
// terraces: "street" where a crossing street runs by, whose corner a corner house takes, "party" where the row goes on, and "gap" where it stops. `stands` says whether the house from
// a to b along x, whose front and back are `front` and `back` from the street's middle, has room there, and `deep` how far the ground behind the pavement runs on a side (m).
export interface StreetRun { x0: number; x1: number; seed: number; step?: number; sides?: readonly StreetSide[]; ends?: readonly [Flank, Flank]; stands?: (side: StreetSide, a: number, b: number, front: number, back: number) => boolean; deep?: (side: StreetSide, x0: number, x1: number) => number }

// The stretches, each about REST_PART m long, that a marvel's street is drawn in while no show is on it (marvel-runner.ts, and tools/mapsvg.ts for the map).
const REST_PART = 60;
// A house stands where it is clear of every other street, and no nearer another marvel's street than its own, so that the rows behind two streets side by side never share their
// ground. Where the fronts of two marvels' streets meet at a corner, the street with the lower id has it.
export function restingRuns(G: CityGraph, st: CStreet): StreetRun[] {
  const n = Math.round(st.len / REST_PART), frame = { ox: st.x0, oz: st.z0, rot: st.h0 }, mid = G.streetPt(st.id, st.len / 2, 0);
  const near = G.streets.filter((t) => { const p = G.streetPt(t.id, t.len / 2, 0); return t !== st && Math.hypot(p.x - mid.x, p.z - mid.z) < (st.len + t.len) / 2 + 2 * REST_PART; });
  // Where a point of this street's frame is by another street: whether it is beside it, how far from its middle line, and how far from the nearest point of that.
  const by = (t: CStreet, x: number, z: number) => { const [a, o] = G.toStreet(t.id, ...frameApply(frame, x, z)), p = G.streetPt(t.id, a, 0), q = frameApply(frame, x, z), d = Math.hypot(q[0] - p.x, q[1] - p.z); return { beside: a > 0 && a < t.len, o: Math.abs(o), d }; };
  const stands = (side: StreetSide, a: number, b: number, front: number, back: number) => near.every((t) => [[a, front], [b, front], [b, back], [a, back]].every(([x, z]) => {
    const { beside, o, d } = by(t, x, side * z);
    if (beside && o < t.half) return false;
    return !t.marvel || (front >= BACK_ROWS[0] ? d >= z : t.id > st.id || !beside || o > WALK_BACK + TERRACE_IN + CORNER_DEEP);
  }));
  // (The ground behind a stretch ends at the pavement of a street that runs along there.)
  const deep = (side: StreetSide, x0: number, x1: number) => { const roads = near.filter((t) => !t.marvel); let d = 0; while (d < LOT_DEEP && !roads.some((t) => [0.25, 0.5, 0.75].some((u) => { const { beside, o } = by(t, x0 + (x1 - x0) * u, side * (WALK_BACK + d + 0.5)); return beside && o < t.half; }))) d++; return d; };
  return Array.from({ length: n }, (_, i): StreetRun => ({ x0: i ? i * REST_PART : MARVEL_MOUTH, x1: i < n - 1 ? (i + 1) * REST_PART : st.len - MARVEL_MOUTH, seed: st.id * 7 + i, ends: [i ? "party" : "street", i < n - 1 ? "party" : "street"], stands, deep }));
}

// The three parts of a stretch in turn, so that a marvel's maker can yield between them.
export function drawStreet(q: StreetBatches, run: StreetRun) { for (const _ of streetParts(q, run)) { /* one after another */ } }
export function* streetParts(q: StreetBatches, run: StreetRun): Generator<void> {
  drawRoad(q.ground, run.x0, run.x1, run.step);
  for (const side of run.sides ?? [-1, 1] as const) { drawPavement(q, side, run.x0, run.x1, run.step); drawPlanting(q, side, run.x0, run.x1); drawLots(q.walls, side, run.x0, run.x1, run.step, run.deep?.(side, run.x0, run.x1)); yield; yield* terraceParts(q.walls, side, run); yield* backRowParts(q.walls, side, run); }
}
// Its meshes: the ground, what stands on it, and the moving parts of its buildings where it has any. The ground lights up under the lamps after dark for as long as it has a parent.
export function streetMeshes(q: StreetBatches): THREE.Mesh[] {
  const moving = surrealMovingMesh(q.walls), ground = q.ground.build(surrealGround()), walls = q.walls.build(surrealWalls());
  if (ground && q.lamps.length) { ground.userData.lampLit = () => { for (let o: THREE.Object3D | null = ground; o; o = o.parent) if (!o.visible) return false; return true; }; LAMP_SITES.set(ground, q.lamps); }
  return [ground, walls, moving].filter((m) => m !== null);
}
export function disposeStreet(meshes: readonly THREE.Mesh[]) { for (const m of meshes) { LAMP_SITES.delete(m); m.geometry.dispose(); } }

// ---- the ground ----------------------------------------------------------------------------------
const cuts = (x0: number, x1: number, step = 30): [number, number][] => { const n = Math.max(1, Math.ceil((x1 - x0) / step - 1e-6)); return Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n]); };
// A level piece of paving, its stones laid from x = 0 and the street's middle.
function paved(g: Batch, x0: number, x1: number, z0: number, z1: number, y: number, color: number, tag: number) {
  const P = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]; g.poly(P, P.map(([x, , z]) => [x, z]), color, tag);
}
export function drawRoad(g: Batch, x0: number, x1: number, step?: number) {
  const e = ROAD_HALF - STREET_GUTTER;
  for (const [a, b] of cuts(x0, x1, step)) { paved(g, a, b, -e, 0, 0, STREET_INK.road, SURREAL_SETTS_LAID); paved(g, a, b, 0, e, 0, STREET_INK.road, SURREAL_SETTS_LAID); for (const s of [-1, 1]) paved(g, a, b, Math.min(s * e, s * ROAD_HALF), Math.max(s * e, s * ROAD_HALF), 0, STREET_INK.gutter, SURREAL_SETTS_LAID); }
}
export function drawPavement(q: Pick<StreetBatches, "ground">, side: StreetSide, x0: number, x1: number, step?: number) {
  const g = q.ground, k = side * ROAD_HALF, m = side * (ROAD_HALF + KERB_WIDE), w = side * WALK_BACK, top = CURB_H + 0.005, I = STREET_INK, lo = Math.min, hi = Math.max;
  for (const [a, b] of cuts(x0, x1, step)) {
    paved(g, a, b, lo(m, w), hi(m, w), CURB_H, I.flag, SURREAL_FLAGS_LAID);
    g.poly([[a, top, hi(k, m)], [b, top, hi(k, m)], [b, top, lo(k, m)], [a, top, lo(k, m)]], null, I.kerb);
    g.poly(side > 0 ? [[b, 0, k], [a, 0, k], [a, top, k], [b, top, k]] : [[a, 0, k], [b, 0, k], [b, top, k], [a, top, k]], null, I.kerb);
  }
}
// The ground behind the pavement, under the houses and the yards.
export function drawLots(b: Batch, side: StreetSide, x0: number, x1: number, step?: number, deep = LOT_DEEP) {
  const p = side * WALK_BACK, q = side * (WALK_BACK + deep), y = LOT_TOP + 0.01;
  for (const [a, c] of cuts(x0, x1, step)) b.poly([[a, y, Math.max(p, q)], [c, y, Math.max(p, q)], [c, y, Math.min(p, q)], [a, y, Math.min(p, q)]], null, STREET_INK.lot);
}

// ---- the trees and the lamps ----------------------------------------------------------------------
// The street's trees and lamps, a tree and a lamp in turn every half step, each across the road from its like.
export function drawPlanting(q: StreetBatches, side: StreetSide, x0: number, x1: number) {
  for (let k = 0, x = x0 + PLANT_FROM; x < x1 - 2; x += PLANT_STEP / 2, k++) {
    if (k % 2) { drawStreetLamp(q.walls, x, CURB_H, side * PLANT_LINE); q.lamps.push(x, CURB_H + LAMP_TALL, side * PLANT_LINE); }
    else drawStreetTree(q.walls, x, CURB_H, side * PLANT_LINE, TREE_TALL, Math.PI + side * 0.35);
  }
}
const leafHalf = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);   // (half a leaf's width at t of its height, 0 at the stalk to 1 at the tip, against half its greatest)
// A tree, which is one leaf on its stalk, `h` tall. It faces the way `yaw` (rad, 0 along +x and a quarter turn along -z). `wide` is the leaf's width against its height.
export function drawStreetTree(b: Batch, x: number, y: number, z: number, h = TREE_TALL, yaw = Math.PI, wide = 0.66) {
  const I = STREET_INK, N = [Math.cos(yaw), -Math.sin(yaw)], A = [-N[1], N[0]], T = 0.34 * h / TREE_TALL, y0 = h * 0.29, H = h - y0, half = H * wide / 2, n = 12;
  // A point u across the leaf, v up it and d out of its middle. Each half bends back from the middle vein.
  const at = (u: number, v: number, d: number) => { const e = d - 0.2 * Math.abs(u); return [x + A[0] * u + N[0] * e, y + v, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: readonly [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); if (t !== r) b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f); };
  const front = [N[0], 0, N[1]] as const, back = [-N[0], 0, -N[1]] as const;
  for (let i = 0; i < n; i++) {
    const a = i / n, c = (i + 1) / n, ya = y0 + a * H, yc = y0 + c * H, ua = leafHalf(a) * half, uc = leafHalf(c) * half;
    for (const k of [-1, 1]) {
      const ink = k > 0 ? I.leaf : I.leafDark, side = [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k] as const;
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front);
      four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back);
      four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, side);
    }
  }
  // Its veins, on both faces: a middle one that the trunk runs up into, and five pairs that leave it as branches do.
  const m = b.mark(), w = 0.21 * h / TREE_TALL;
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as const) for (const k of [-1, 1]) {
    four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    for (let i = 0; i < 5; i++) { const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = leafHalf(c) * half * 0.9, v = w * (1 - i * 0.1); four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f); }
  }
  b.fineFrom(m);
  b.lathe("streetTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, y, z, 0.36 * h / TREE_TALL, y0 + 0.25, I.bark, 8);
  const pit = b.mark(); b.boxTop(x, y + 0.025, z, 1.5, 0.05, 1.5, I.kerb); b.boxTop(x, y + 0.045, z, 1.2, 0.05, 1.2, I.soil); b.fineFrom(pit);
}
// A street lamp: an iron post with a four-sided lantern, wider at the top, whose glass lights after dark. Its cross-bar lies along z, or along x with `turned`.
export function drawStreetLamp(b: Batch, x: number, y: number, z: number, turned = false) {
  const I = STREET_INK, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = LAMP_TALL - 0.42;
  b.lathe("streetLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, LAMP_TALL - 0.45, I.iron, 8);
  b.box(x, y + LAMP_TALL - 0.85, z, turned ? 1 : 0.07, 0.07, turned ? 0.07 : 1, I.iron);
  const tag = b.aux.z; b.aux.z = -2; b.lathe("streetGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 * Math.SQRT2 * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.z = tag;
  const m = b.mark(); for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron); b.fineFrom(m);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron); b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4);
}

// ---- the terraces --------------------------------------------------------------------------------
// The ordinary types of the Rows (docs/surreal-buildings.md), how often each comes in a row, the width it asks for (m) and the fewest and the most storeys.
const TERRACE_TYPES: readonly (readonly [type: string, weight: number, w: number, lo: number, hi: number])[] = [
  ["plainterrace", 6, 6.4, 2, 3], ["lowhouse", 4, 6.2, 2, 2], ["leadmansard", 3, 6.8, 2, 2], ["orielhouse", 2, 6.6, 3, 3], ["crowstepgable", 2, 6.4, 2, 3], ["tallhouse", 2, 5.3, 3, 4]];
const TERRACE_WALLS = [SURREAL_INK.rose, SURREAL_INK.grey, SURREAL_INK.putty, SURREAL_INK.umber, SURREAL_INK.blue, SURREAL_INK.ochre];
interface TerraceHouse { type: string; w: number; floors: number; corner: boolean }
const isBrick = (wall: number) => wall === SURREAL_INK.rose || wall === SURREAL_INK.umber;
// Where a row whose fronts are z m from the street's middle stands on one side of the street. Its own frame has side 0 running along x from 9 m, with its front 18 m along z and facing -z.
export const rowFrame = (side: StreetSide, x0: number, x1: number, z: number): Frame2 => side > 0 ? { ox: x0 - 9, oz: z - 18, rot: 0 } : { ox: x1 + 9, oz: -z + 18, rot: Math.PI };
// Draws a row on the frame's block side 0 (streetbuild.ts Building), `long` m of it, and sets it down on one side of the street.
function placeRow(b: Batch, side: StreetSide, x0: number, x1: number, z: number, draw: () => void) {
  const m = b.mark(); draw(); b.transformFrom(m, rowFrame(side, x0, x1, z));
}
// Whether each house of a row on one side of a stretch has room (StreetRun stands), by its place along the row from a0 to a1, and its depth.
const standing = (side: StreetSide, run: StreetRun, front: number) => (a0: number, a1: number, d: number) => !run.stands || (side > 0 ? run.stands(side, run.x0 + a0, run.x0 + a1, front, front + d) : run.stands(side, run.x1 - a1, run.x1 - a0, front, front + d));
// The houses that front one side of a stretch, wall to wall, with a corner house by each crossing street.
export function* terraceParts(b: Batch, side: StreetSide, run: StreetRun): Generator<void> {
  const { x0, x1 } = run, ends = side > 0 ? run.ends ?? ["street", "street"] as const : [...run.ends ?? ["street", "street"] as const].reverse() as [Flank, Flank], rnd = mulberry32(run.seed * 31 + side * 7 + 11), long = x1 - x0;
  const from = ends[0] === "street" ? TERRACE_IN : 0, to = long - (ends[1] === "street" ? TERRACE_IN : 0), list: TerraceHouse[] = [], sum = TERRACE_TYPES.reduce((a, t) => a + t[1], 0);
  let room = to - from; const corner = (): TerraceHouse => { const shop = rnd() < 0.45; return { type: shop ? "plaincornershop" : "cornerterrace", w: 9.6, floors: shop ? 2 : 2 + Math.floor(rnd() * 2), corner: true }; };
  const last = ends[1] === "street" && room > 12 ? corner() : null; if (last) room -= last.w; if (ends[0] === "street" && room > 9.6) { list.push(corner()); room -= 9.6; }
  while (room > 3.2) { let k = rnd() * sum, i = 0; while ((k -= TERRACE_TYPES[i][1]) > 0) i++; const [type, , w, lo, hi] = TERRACE_TYPES[i]; if (list[list.length - 1]?.type === type && rnd() < 0.7) continue; list.push({ type, w, floors: lo + Math.floor(rnd() * (hi - lo + 1)), corner: false }); room -= w; }
  if (last) list.push(last);
  const fit = (to - from) / list.reduce((a, h) => a + h.w, 0); let a = from, was = -1;
  const stand = standing(side, run, WALK_BACK + TERRACE_IN), at = list.map((h) => { const q = a; a += h.w * fit; return stand(q, a, h.corner ? CORNER_DEEP : TERRACE_DEEP); }); a = from;
  for (const [i, h] of list.entries()) {
    const a0 = a, a1 = a + h.w * fit, w = a1 - a0; a = a1; let ink = Math.floor(rnd() * TERRACE_WALLS.length); if (ink === was) ink = (ink + 1) % TERRACE_WALLS.length; was = ink;
    const flank: [Flank, Flank] = [i ? at[i - 1] ? "party" : "gap" : ends[0], i < list.length - 1 ? at[i + 1] ? "party" : "gap" : ends[1]], shop = h.type === "plaincornershop", wall = TERRACE_WALLS[ink], model = Math.floor(rnd() * 1000), low = rnd() < 0.5;
    const B: Building = { side: 0, a0, a1, n0: TERRACE_IN, d: h.corner ? CORNER_DEEP : TERRACE_DEEP, type: h.type, year: 1910, floors: h.floors, model, mat: isBrick(wall) ? "brick" : "stucco", wall, trim: SURREAL_INK.chalk, accent: SURREAL_DOORS[shop ? 0 : Math.floor(rnd() * 3)], roof: SURREAL_ROOFS[Math.floor(rnd() * 3)],
      door: h.corner ? (flank[1] === "street" ? a0 + 1.65 : a1 - 1.65) : low ? a0 + w * 0.25 : a1 - w * 0.25, flank, shop: shop ? 1 : 0, done: [], entry: shop ? [ENTRY.recess, 1, 1, 0.8] : rnd() < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
    if (at[i]) placeRow(b, side, x0, x1, WALK_BACK, () => drawBuilding(B, b, b, mulberry32(model))); yield;
  }
}
// The rows behind, which are seen over the roofs alone.
export function drawBackRows(b: Batch, side: StreetSide, run: StreetRun) { for (const _ of backRowParts(b, side, run)) { /* one after another */ } }
export function* backRowParts(b: Batch, side: StreetSide, run: StreetRun): Generator<void> {
  const { x0, x1 } = run, from = run.ends?.[0] === "party" ? 0 : 11.5, to = x1 - x0 - (run.ends?.[1] === "party" ? 0 : 11.5), n = Math.round((to - from) / 6.6); if (n < 1) return;
  for (const [k, z] of BACK_ROWS.entries()) { const stand = standing(side, run, z + 0.4), room = Array.from({ length: n }, (_, i) => stand(from + i * (to - from) / n, from + (i + 1) * (to - from) / n, 9)), at = room.map((r, i) => r && (!run.stands || room[i - 1] || room[i + 1]));   // (Where `stands` leaves houses out, none is left on its own.)
    placeRow(b, side, x0, x1, z, () => {
    for (let i = 0; i < n; i++) if (at[i]) {
      const h = (q: number) => hash2(i, k * 2 + (side > 0 ? 1 : 0), run.seed, q), w = (to - from) / n, wall = TERRACE_WALLS[Math.floor(h(1) * TERRACE_WALLS.length)], model = Math.floor(h(2) * 1000), a0 = from + i * w;
      drawBuilding({ side: 0, a0, a1: a0 + w, n0: 0.4, d: 9, type: "backrow", year: 1910, floors: h(3) < 0.35 ? 3 : 2, model, mat: isBrick(wall) ? "brick" : "stucco", wall, trim: SURREAL_INK.chalk, accent: SURREAL_DOORS[0], roof: SURREAL_ROOFS[Math.floor(h(4) * 3)], door: a0 + w * 0.25, flank: [at[i - 1] ? "party" : "gap", at[i + 1] ? "party" : "gap"], shop: 0, done: ["yard"] }, b, b, mulberry32(model));
    }
  }); yield; }
}
