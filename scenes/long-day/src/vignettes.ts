// Street vignettes: little set pieces round the city that play out as the truck goes by. A dog
// at the base of a "no dogs peeing" sign, a dog walker towed by a pack, a wet-paint bench, a
// pigeon feeder, an umbrella blown inside out, an ice cream dropped, a ticket on the truck, chalk
// and hopscotch, window washers, a food truck's queue, a bike courier, a couch stuck in a doorway,
// a utility hatch, a crossing guard, the morning coffee queue, a couple under a streetlight, a
// falafel cart and a club's velvet rope after dark, a sled, a shoveller and a snowman in the
// snow, an open hydrant on a hot afternoon, and in the parks chess, tai chi, a frisbee dog and a
// kite. The Victorian city keeps out those that read modern (MODERN) and has its own: a
// lamplighter at dusk and dawn, a chimney sweep and his lad, a newsboy, an organ grinder and his
// monkey, Punch and Judy in the park, a crossing sweeper, a flower seller and the muffin man. The
// storybook city keeps out those that need a modern street's trades or kit (STORY_OUT) and has its
// own: a knitter, a fluff-bird on a crook lamp, a pet on long legs and a stack of hats balanced.
// The sketch city keeps only the couple and the snowman, and has its own (SKETCH_IN): a painter at
// an easel, a child chalking a picture on the pavement and a paperboy throwing the morning's papers.
// The pop-up town keeps only the couple and the snowman too, and has its own (POP_IN,
// city-popup/popup-vignettes.ts): a boy throwing a paper plane, a fan dancer, a busker pulling a
// paper chain from a hat, a child working a fortune teller, origami cranes over the park, a lantern
// procession after dark, paper umbrellas popping open in the rain and a birthday party.
// Each is anchored to a block side's frontage (a face of the street graph, citygraph.ts: `a`
// along it, `n` across, 0 at the building line and -3 at the kerb face on a 3 m sidewalk), chosen
// for its district, the hour, the weather and the season, and placed on the furniture it needs (decor.ts PK) or a free stretch of pavement.
// Most are choreographed as a function of their own clock (started when the truck comes near),
// so stepping only advances the clock and drawing is the pose at a moment: seeking replays them
// exactly. People who are done walk off as ordinary pedestrians (Crowd.adopt).
import { Rng, hash2, mulberry32 } from "./rng.ts";
import { Figures, HAIRS, PANTS, SHIRTS, SKINS, UMBRELLAS, VIC_UMBRELLAS, swingBody, walkSwing } from "./figure.ts";
import type { Body, V3 } from "./figure.ts";
import { CityPlan, kerbDoors, pavementObstacles, pick, shade } from "./city.ts";
import type { District } from "./city.ts";
import { CURB_H } from "./grid.ts";
import { TILE, angleDiff, outOfSight } from "./citygraph.ts";
import type { CityGraph, CNode, GPt } from "./citygraph.ts";
import { PK } from "./decor.ts";
import { facilityAt, siteLayout } from "./facilities.ts";
import { signalGreenLeft, signalState } from "./signals.ts";
import type { SignalPreempt } from "./signals.ts";
import { weatherMix } from "./climate.ts";
import type { WeatherMix } from "./climate.ts";
import { OCCLUSION } from "./occlusion.ts";
import { SIM_DT } from "./journey.ts";
import type { Obstacle } from "./traffic.ts";
import { DEBUG_SKIP_MINUTES, DEBUG_VIGNETTE } from "./debug.ts";
import { PVG_KINDS, PVG_VIEW } from "./city-popup/popup-vignettes.ts";
import type { PvgK } from "./city-popup/popup-vignettes.ts";

// The hour of day (0..24) at journey time t, and how far the lamps are on at hour h in a weather
// (atmosphere.ts glowAt): main.ts points these at the atmosphere's clock.
export const CLOCK = { hourAt: (_t: number) => 12.5, glowAt: (_h: number, _w: WeatherMix) => 0 };
export const VIG_LOG: { out: ((line: string) => void) | null } = { out: null };   // test renders (DEBUG_VIGNETTE)

export type VK = "peeSign" | "dogPack" | "wetPaint" | "pigeons" | "umbrella" | "iceCream" | "ticket" | "chalk" |
  "washers" | "foodTruck" | "courier" | "couch" | "hatch" | "guard" | "coffee" | "couple" | "falafel" | "bouncer" |
  "sled" | "shovel" | "snowman" | "hydrant" | "chess" | "taichi" | "frisbee" | "kite" | "knitter" |
  "lamplighter" | "sweep" | "newsboy" | "organ" | "punch" | "crossingSweeper" | "flowers" | "muffin" |
  "fluffBird" | "stiltPet" | "hatStack" | "painter" | "chalker" | "paperboy" | PvgK;

export interface Vig {
  k: VK; bx: number; bz: number; side: number; a: number; n: number;
  t: number; pt: number; on: boolean;     // its clock (from when it started) and one step ago
  seed: number; c: number[];             // its own numbers: cast colours and the like
  st: number[]; pst: number[];           // state (st[0] discrete: never blended), one step ago
  rel: number;                           // who has walked off as a pedestrian (bits)
}
// Someone handed over to the crowd: on a block side's walkway, walking along it.
export interface Adopt {
  bx: number; bz: number; side: number; a: number; n: number; dir: 1 | -1;
  shirt: number; pants: number; skin: number; hair: number;
  s?: number; hat?: number; dog?: number; cup?: boolean; umbrella?: number; speed?: number;
}
export interface KerbParked { x: number; z: number; h: number; cabX: number; cabZ: number }
export interface VigInput {
  plan: CityPlan; simTime: number; prs: SignalPreempt[]; focus: { x: number; z: number };
  truck: Obstacle[]; cars: Obstacle[]; peds: { x: number; z: number; run: boolean }[];
  parked: KerbParked | null; busy: Set<string>;
  eye?: { x: number; z: number; h: number };   // the truck, for spawning out of its sight (citygraph.ts outOfSight)
}
export interface Ctx extends VigInput { hour: number; glow: number; w: WeatherMix; season: string; snow: boolean }

// ---- frontage frames ----------------------------------------------------------------------------
// A block side is a face of the city graph (citygraph.ts): its frontage frame (a along the
// street from the node it leaves, n across from the back of the sidewalk) is the graph's. Block
// keys and side numbers (bx, bz, side) stay the plain, saveable reference; the graph resolves
// them. Positions past a face's ends (round a corner, across the street ahead) continue its line.
let VG: CityGraph | null = null;   // the graph of the city being stepped and drawn
export const graph = () => VG!;
// The face of block (bx, bz) on side `side` (-1: none).
export function sideFace(G: CityGraph, bx: number, bz: number, side: number): number { const b = G.block(bx, bz); return b ? b.sides[side] ?? -1 : -1; }
// The block key and side number of a face.
export function faceRef(G: CityGraph, f: number): { bx: number; bz: number; side: number } { const b = G.blocks[G.faceBlock[f]]; return { bx: b.kx, bz: b.kz, side: b.sides.indexOf(f) }; }
// Whether face f exists and fronts a block of the city.
export function faceInCity(G: CityGraph, f: number) { const b = f < 0 ? -1 : G.faceBlock[f]; return b >= 0 && G.blocks[b].inCity; }
// A block of the city at or by (x, z), if any.
export function blockNear(G: CityGraph, x: number, z: number) { const b = G.blockAt(x, z) ?? G.nearestBlock(x, z); return b && b.inCity ? b : null; }
// The district round (x, z): its block's (or, off the city's blocks, the map tile's).
export function districtAt(plan: CityPlan, x: number, z: number): District {
  const b = plan.graph.blockAt(x, z) ?? plan.graph.nearestBlock(x, z);
  return b ? plan.district(b.kx, b.kz) : plan.district(Math.floor(x / TILE), Math.floor(z / TILE));
}
// The usable frontage of a face (where the corner's curb returns end), its middle, its length
// and the street's sidewalk width.
export interface Span { a0: number; a1: number; mid: number; len: number; kerb: number }
export function faceSpan(G: CityGraph, f: number): Span {
  const a0 = G.faceA0(f), a1 = G.faceA1(f);
  return { a0, a1, mid: (a0 + a1) / 2, len: G.faceLen(f), kerb: G.streets[f >> 1].kerb };
}
export const spanOf = (bx: number, bz: number, side: number) => faceSpan(graph(), sideFace(graph(), bx, bz, side));
const _ga: GPt = { x: 0, z: 0, h: 0 }, _gb: GPt = { x: 0, z: 0, h: 0 };
// Where face f's line `n` across meets the next face's round the corner at its end: [a along f,
// a along the next face]. (A dead end, where the next face is the far side of the same street:
// the frontage ends.)
export function faceCorner(G: CityGraph, f: number, n: number): [number, number] {
  const g = G.nextFace(f), L = G.faceLen(f), p = G.facePt(f, L, n, _ga), q = G.facePt(g, 0, n, _gb);
  const dfx = Math.cos(p.h), dfz = -Math.sin(p.h), dgx = Math.cos(q.h), dgz = -Math.sin(q.h);
  const den = dfx * dgz - dfz * dgx;
  if (Math.abs(den) < 1e-3) return [G.faceA1(f) - n, G.faceA0(g) + n];
  const wx = q.x - p.x, wz = q.z - p.z;
  return [L + (wx * dgz - wz * dgx) / den, (wx * dfz - wz * dfx) / den];
}
// The face before f across the intersection at its start (the one whose line f continues).
export function faceBehind(G: CityGraph, f: number): number { const e = G.faceAcross(f ^ 1); return e < 0 ? -1 : e ^ 1; }
// (x, z) in face f's frame continued straight past its end (atEnd) or start.
function toFaceLine(G: CityGraph, f: number, x: number, z: number, atEnd: boolean): [number, number] {
  const a = atEnd ? G.faceLen(f) : 0, p = G.facePt(f, a, 0, _ga), fx = Math.cos(p.h), fz = -Math.sin(p.h), dx = x - p.x, dz = z - p.z;
  return [a + dx * fx + dz * fz, dx * Math.sin(p.h) + dz * Math.cos(p.h)];
}
// The crosswalk over the street ahead of someone walking along face f (fwd: with it, to the
// intersection at its end; else back to its start): the face on the far side (the next along
// the same line), and where its walkway begins (0.85 out from the frontage, 0.85 short of its
// corner) in f's frame. Null at the edge of town (no face across, or not the city's).
export function crossing(G: CityGraph, f: number, fwd: boolean): { to: number; a: number; n: number } | null {
  const h = fwd ? G.faceAcross(f) : faceBehind(G, f);
  if (!faceInCity(G, h)) return null;
  const q = G.facePt(h, fwd ? G.faceA0(h) - 0.85 : G.faceA1(h) + 0.85, -0.85, _gb), [a, n] = toFaceLine(G, f, q.x, q.z, fwd);
  return { to: h, a, n };
}
// The signal for walking on along f's street over that crosswalk: the node, and the phase of
// the traffic going the same way.
export function crossSignal(G: CityGraph, f: number, fwd: boolean): { node: CNode; phase: number } {
  const node = G.nodes[fwd ? G.dedgeTo(f) : G.dedgeFrom(f)];
  return { node, phase: node.phaseOf[G.armIndexIn(fwd ? f : f ^ 1)] };
}

export interface VFrame { f: number; ox: number; oz: number; fx: number; fz: number; rx: number; rz: number; h0: number; a0: number }
// A face's frame, with the heading (and a straight frame for toFront) taken at `aRef` along it.
function frameOfFace(f: number, aRef?: number): VFrame {
  const G = graph(), a0 = aRef ?? G.faceLen(f) / 2, p = G.facePt(f, a0, 0, _ga), h0 = p.h;
  return { f, ox: p.x, oz: p.z, fx: Math.cos(h0), fz: -Math.sin(h0), rx: Math.sin(h0), rz: Math.cos(h0), h0, a0 };
}
export const frameOf = (bx: number, bz: number, side: number, aRef?: number) => frameOfFace(sideFace(graph(), bx, bz, side), aRef);
// Vignettes are laid out across a 3 m sidewalk (n from 0 at the building line to -3 at the kerb
// face, then the street): on a face whose sidewalk is wider or narrower, the sidewalk's part of n
// stretches to fit and the street's shifts with the kerb (`kn`; `nk` the other way).
const AUTH_KERB = 3;
const kerbOf = (f: number) => graph().streets[f >> 1].kerb;
const kn = (n: number, k: number) => (n >= 0 || k === AUTH_KERB ? n : n >= -AUTH_KERB ? n * k / AUTH_KERB : n + AUTH_KERB - k);
const nk = (n: number, k: number) => (n >= 0 || k === AUTH_KERB ? n : n >= -k ? n * AUTH_KERB / k : n - AUTH_KERB + k);
export const P = (f: VFrame, a: number, n: number): [number, number] => { const p = graph().facePt(f.f, a, kn(n, kerbOf(f.f)), _ga); return [p.x, p.z]; };
const toFront = (f: VFrame, x: number, z: number): [number, number] => [f.a0 + (x - f.ox) * f.fx + (z - f.oz) * f.fz, nk((x - f.ox) * f.rx + (z - f.oz) * f.rz, kerbOf(f.f))];
// A door's n (kerbDoors, facilities: the face's own) in a vignette's authored frame.
export const doorN = (v: { bx: number; bz: number; side: number }, n: number) => nk(n, kerbOf(sideFace(graph(), v.bx, v.bz, v.side)));
// Someone handed on to the crowd (crowd.ts), whose n is the face's own.
const adoptK = (V: Vignettes, p: Adopt) => { const f = sideFace(graph(), p.bx, p.bz, p.side); V.adopt?.(f < 0 ? p : { ...p, n: kn(p.n, kerbOf(f)) }); };
// Yaws: along +a, towards the street (-n), towards the buildings (+n).
export const along = (f: VFrame, dir = 1) => (dir > 0 ? f.h0 : f.h0 + Math.PI);
// The length of the polyline of n points at c[i0..] (x, z pairs).
function ptsLen(c: number[], i0: number, n: number) {
  let L = 0;
  for (let i = i0 + 2; i < i0 + 2 * n; i += 2) L += Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]);
  return L;
}
// The point `back` metres short of the end of the polyline of n points at c[i0..] (x, z pairs),
// and the heading along it there: [x, z, h].
function alongPts(c: number[], i0: number, n: number, back: number): [number, number, number] {
  for (let i = i0 + 2 * (n - 1); i > i0; i -= 2) {
    const x1 = c[i], z1 = c[i + 1], x0 = c[i - 2], z0 = c[i - 1], L = Math.hypot(x1 - x0, z1 - z0), h = Math.atan2(-(z1 - z0), x1 - x0);
    if (back <= L || i === i0 + 2) { const u = L > 0 ? Math.max(0, 1 - back / L) : 1; return [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, h]; }
    back -= L;
  }
  return [c[i0], c[i0 + 1], 0];
}
export const toStreet = (f: VFrame) => f.h0 + Math.PI / 2;
const toBldg = (f: VFrame) => f.h0 - Math.PI / 2;
const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ramp = (t: number, t0: number, t1: number) => clamp01((t - t0) / (t1 - t0));
export const vEase = (u: number) => u * u * (3 - 2 * u);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const Y0 = CURB_H;
const washSeen = [0, 9, 0, 30, 0], washPt = [0, 0], washF = [1, 0, 0, 1];   // test renders: where the cradle was last drawn (across, height)

// ---- colours ----------------------------------------------------------------------------------
const OLD_HAIR = [0xcfcfcf, 0xe8e8e8, 0xaaaaaa];
// Where a dog pack's dogs walk across the pavement (n): clear of the furniture row, 0.7 m in from
// the kerb (decor.ts streetFurniture), to the buildings.
const PACK_N0 = -1.6, PACK_N1 = -0.25;
const DOGS = [0xf4ead8, 0x8a5a3a, 0x222222, 0xc8a060, 0xeeeeee, 0x6a4a2a, 0xd9b48c, 0x4a4a4a];
const V_BELLE = 0xf4ead8;
const CONE = 0xd9a45a, SCOOPS = [0xff9ec0, 0xb8f0c8, 0x6a3a1e, 0xfff2c0];
const HIVIS = 0xff7a1a, HARDHAT = 0xf2c200, CONE_ORANGE = 0xff5a1a;
const CHALK = [0xff8fb0, 0x8fd0ff, 0xfff08a, 0xa8f0a0, 0xd8a8ff, 0xffffff];
const PAINT = 0x2e9b5a;
const RAGS = [0x5a4a3a, 0x4a4a42, 0x6a5a40, 0x3a3a44, 0x5a3a2a, 0x4a3a30];   // (worn coats: the newsboy, the organ grinder, the crossing sweeper)
const VIC_CHALK = [0xf4f0e8, 0xece4d4, 0xf0dcd8];
// The sketch city's (`painter`, `chalker`, `paperboy`): its paper and ink; the painter's picture, as
// strokes across the canvas (u from -0.5 to 0.5) and up it (0 to 1): hills, a house with its door,
// window and smoke, a tree and the sun; the chalker's, as strokes in (a, n) metres about its spot,
// and the stars added after; how fast the paperboy walks, and how far apart his doorsteps are.
const SK_P = 0xd8d2c0, SK_K = 0x1e1e24;
const PAINTING: number[][][] = [
  [[-0.5, 0.3], [-0.2, 0.42]], [[-0.2, 0.42], [0.15, 0.34]], [[0.15, 0.34], [0.5, 0.45]],
  [[-0.3, 0.2], [-0.3, 0.55]], [[-0.3, 0.55], [0.05, 0.55]], [[0.05, 0.55], [0.05, 0.2]], [[-0.36, 0.55], [-0.125, 0.78]], [[-0.125, 0.78], [0.11, 0.55]],
  [[-0.2, 0.2], [-0.2, 0.38]], [[-0.2, 0.38], [-0.1, 0.38]], [[-0.1, 0.38], [-0.1, 0.2]], [[-0.04, 0.42], [0.0, 0.42]],
  [[0.0, 0.72], [0.0, 0.85]], [[0.0, 0.85], [0.08, 0.9]],
  [[0.3, 0.3], [0.3, 0.55]], [[0.2, 0.6], [0.3, 0.75]], [[0.3, 0.75], [0.42, 0.6]], [[0.42, 0.6], [0.2, 0.6]],
  [[0.36, 0.85], [0.44, 0.85]], [[0.4, 0.81], [0.4, 0.89]],
];
const CHALK_PICTURE: number[][][] = [
  // the sun, a ring and its rays
  ...Array.from({ length: 8 }, (_, i) => { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; return [[-1.0 + Math.cos(a0) * 0.3, -0.5 + Math.sin(a0) * 0.3], [-1.0 + Math.cos(a1) * 0.3, -0.5 + Math.sin(a1) * 0.3]]; }),
  ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [[-1.0 + Math.cos(a) * 0.42, -0.5 + Math.sin(a) * 0.42], [-1.0 + Math.cos(a) * 0.6, -0.5 + Math.sin(a) * 0.6]]; }),
  // the house: its walls, its roof, its door and its chimney's smoke
  [[-0.3, 0.6], [0.5, 0.6]], [[0.5, 0.6], [0.5, -0.1]], [[0.5, -0.1], [-0.3, -0.1]], [[-0.3, -0.1], [-0.3, 0.6]],
  [[-0.4, -0.1], [0.1, -0.55]], [[0.1, -0.55], [0.6, -0.1]], [[0.0, 0.6], [0.0, 0.25]], [[0.0, 0.25], [0.2, 0.25]], [[0.2, 0.25], [0.2, 0.6]],
  [[0.35, -0.3], [0.45, -0.65]], [[0.45, -0.65], [0.38, -0.85]],
  // a figure waving
  [[1.1, 0.6], [1.2, 0.2]], [[1.3, 0.6], [1.2, 0.2]], [[1.2, 0.2], [1.2, -0.2]], [[1.0, -0.05], [1.4, -0.25]], [[1.2, -0.2], [1.2, -0.38]],
];
const CHALK_STARS: number[][] = [[-1.4, 0.3], [0.9, -0.7], [-0.6, -0.9], [1.5, 0.1], [-1.5, -0.9]];
const PAPERBOY_PACE = 1.2, PAPERBOY_GAP = 7;
const BLOOMS = [0xd8303a, 0xf0e8f0, 0xe8c030, 0x9a5ac8, 0xf08aa8, 0xe86a2a, 0xf4f0d8];
// Gas lamps (city-victorian/victorian-street.ts vicLamp): the lantern's bottom and its middle above the ground.
const LAMP_Y = [3.6, 3.85];
const LL_N = -1.75, LAMP_T = 5;   // the lamplighter's line along the pavement, and how long he takes at a lamp (s)
const LL_LIT = 3, LL_GLASS = 0xe6dcb8;   // how many lamps he has seen to stay so, and a lantern's glass by day (victorian-street.ts VS_LAMP_GLASS)
const NEWS_BUYERS = 5;
const newsT = (i: number) => 6 + i * 17;   // when the newsboy's i-th buyer comes along (s)
// The lamp ahead of `from` along vignette v's block side (a, n), or null.
function nextLamp(c: Ctx, v: Vig, from: number): [number, number] | null {
  const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side);
  if (f < 0) return null;
  const k = kerbOf(f), end = faceCorner(G, f, v.n)[0];
  let best: [number, number] | null = null;
  for (const o of pavementObstacles(c.plan, v.bx, v.bz)) {
    if (o.kind !== PK.lamp) continue;
    const [a, n] = G.toFace(f, o.x, o.z);
    if (a > from && a < end - 1 && n < -1.5 && n > -k - 0.5 && (!best || a < best[0])) best = [a, nk(n, k)];
  }
  return best;
}
// The organ grinder's monkey at (x, y, z) facing yaw, in its red jacket and fez; `cup` holds its tin cup up.
function monkey(F: Figures, x: number, y: number, z: number, yaw: number, t: number, cup: boolean) {
  const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), FUR = 0x6a4a2e;
  for (const k of [-1, 1]) F.box(x + rx * k * 0.05, y + 0.06, z + rz * k * 0.05, 0.05, 0.12, 0.05, yaw, 0, FUR);
  F.box(x, y + 0.2, z, 0.11, 0.16, 0.14, yaw, -0.1, 0xb82a2a);
  F.box(x + fx * 0.02, y + 0.33, z + fz * 0.02, 0.1, 0.1, 0.1, yaw, 0, FUR);
  F.box(x + fx * 0.07, y + 0.32, z + fz * 0.07, 0.03, 0.05, 0.06, yaw, 0, 0xc89a7a);
  F.box(x, y + 0.41, z, 0.06, 0.06, 0.06, yaw, 0, 0xb82a2a);
  const ra = cup ? 2.6 : 0.4 + Math.sin(t * 3) * 0.2;
  for (const k of [-1, 1]) {
    const e = F.limb(x + rx * k * 0.08, y + 0.26, z + rz * k * 0.08, yaw, k > 0 ? ra : 0.3, 0.14, 0.035, FUR, 0.2, k);
    if (k > 0 && cup) F.box(e[0], e[1] + 0.03, e[2], 0.05, 0.06, 0.05, 0, 0, 0xb8bcc0);
  }
  F.seg(x - fx * 0.06, y + 0.14, z - fz * 0.06, x - fx * 0.2, y + 0.28 + Math.sin(t * 2) * 0.05, z - fz * 0.2, 0.025, FUR);
}
interface Cast { shirt: number; pants: number; skin: number; hair: number }
export function cast(r: () => number, c: number[]) { c.push(pick(r, SHIRTS), pick(r, PANTS), pick(r, SKINS), pick(r, HAIRS)); }
export const castAt = (v: Vig, i: number): Cast => ({ shirt: v.c[i * 4], pants: v.c[i * 4 + 1], skin: v.c[i * 4 + 2], hair: v.c[i * 4 + 3] });
// Someone in a crowd the vignette keeps drawing (a queue): colours from their number.
export function extra(v: Vig, i: number): Cast {
  const h = (s: number) => hash2(v.seed, i, s, 0x7e1);
  return { shirt: SHIRTS[Math.floor(h(1) * SHIRTS.length)], pants: PANTS[Math.floor(h(2) * PANTS.length)], skin: SKINS[Math.floor(h(3) * SKINS.length)], hair: HAIRS[Math.floor(h(4) * HAIRS.length)] };
}

// A stroll along a block side and back (the storybook's pet walker and hat balancer): someone cast,
// colours of their own after (four of `cols`), and in st[1] where along they are, st[0] which way.
function strollPlace(v: Vig, c: Ctx, r: () => number, cols: number[]) {
  if (!sideOk(c, v.bx, v.bz, v.side)) return false;
  const sp = spanOf(v.bx, v.bz, v.side);
  if (sp.a1 - sp.a0 < 16) return false;
  v.a = sp.a0 + 4 + r() * (sp.a1 - sp.a0 - 8); v.n = -0.85; cast(r, v.c);
  for (let i = 0; i < 6; i++) v.c.push(pick(r, cols));
  v.st = [r() < 0.5 ? 1 : -1, v.a]; v.pst = v.st.slice();
  return true;
}
function strollStep(v: Vig, speed: number) {
  const sp = spanOf(v.bx, v.bz, v.side);
  v.st[1] += v.st[0] * speed * SIM_DT;
  if ((v.st[0] > 0 && v.st[1] > sp.a1 - 3) || (v.st[0] < 0 && v.st[1] < sp.a0 + 3)) v.st[0] = -v.st[0];
}
// The fluff-bird's size against a pigeon's.
const BIRD_S = 1.7;
// The pet stops to bounce on the spot for 3 s in every 11.
const petPause = (t: number) => t % 11 > 8;
// The pet walks as a quadruped does: each foot is planted for PET_DUTY of a stride of PET_STRIDE m
// and swings forward the rest, and each leg reaches its foot by two-bone IK (thigh PET_L1, shin
// PET_L2) with the knee bent up and out. Each leg is [fore (+1) or hind (-1), side, lag in strides],
// and the lags make a walk's footfalls: hind, fore on one side, then hind, fore on the other. A fore
// foot sweeps the half stride ahead of the body's middle and a hind foot the half behind, so the
// legs on one side never cross.
const PET_STRIDE = 0.7, PET_DUTY = 0.75, PET_L1 = 0.34, PET_L2 = 0.92;
const PET_LEGS: [number, number, number][] = [[-1, -1, 0], [1, -1, 0.25], [-1, 1, 0.5], [1, 1, 0.75]];
// A stroller's legs swing 0.8 of a stride's phase per metre, which keeps the planted foot within
// 0.07 m of where it came down; walkSwing's own rate of 1 slides it back about 0.2 m a step.
const STROLL_STEP = 0.8;

// ---- kinds ------------------------------------------------------------------------------------
export interface Kind {
  // How likely here and now (0: not here, not now).
  w(d: District, c: Ctx): number;
  // Find a spot on block (bx, bz) and set the vignette up; false when there is none.
  place(v: Vig, c: Ctx, r: () => number, V: Vignettes): boolean;
  trigger: number;                                   // starts when the truck is this close (0: at once)
  step?(v: Vig, c: Ctx, V: Vignettes): void;
  draw(v: Vig, F: Figures, t: number, D: DrawCtx): void;
  foot?(v: Vig): [number, number, number, number] | null;   // frontage a0, a1, n0, n1 people walk round
  done?(v: Vig): boolean;
}
export interface DrawCtx { time: number; hour: number; night: boolean; st: number[] }

export const day = (c: Ctx, h0 = 8, h1 = 18) => c.hour >= h0 && c.hour < h1;
const night = (h: number) => h >= 20 || h < 5;
export const wet = (c: Ctx) => c.w.rain > 0.3 || c.w.snow > 0.3;
export const city = (d: District, ...ok: District[]) => ok.includes(d);
// The Victorian city (styles.ts `victorian`): its own vignettes come there, and those that read
// modern (MODERN) do not.
const vic = (c: Ctx) => !!c.plan.style.victorian;
const MODERN = new Set<VK>(["peeSign", "dogPack", "wetPaint", "iceCream", "washers", "foodTruck", "courier", "couch", "hatch", "guard", "coffee", "falafel", "bouncer", "hydrant", "chess", "taichi", "frisbee", "ticket"]);
// The storybook city keeps out the vignettes that need a modern street's trades or kit (STORY_OUT),
// and has its own: the knitter, the fluff-bird, the long-legged pet and the stack of hats.
const story = (c: Ctx) => !!c.plan.style.storybook;
const STORY_OUT = new Set<VK>(["ticket", "washers", "coffee", "falafel", "bouncer", "hatch", "courier", "peeSign"]);
// The sketch city (styles.ts `sketch`) keeps only the couple under a streetlight and the snowman,
// and has its own: the painter, the chalker and the paperboy (SKETCH_IN).
const sketch = (c: Ctx) => !!c.plan.style.sketch;
const SKETCH_IN = new Set<VK>(["painter", "chalker", "paperboy", "couple", "snowman"]);
// The pop-up town (styles.ts `popup`) keeps the couple and the snowman as well, and has its own
// (city-popup/popup-vignettes.ts PVG_KINDS).
const popTown = (c: Ctx) => !!c.plan.style.popup;
const POP_IN = new Set<VK>([...Object.keys(PVG_KINDS) as VK[], "couple", "snowman"]);
const weightOf = (k: VK, d: District, c: Ctx) => ((vic(c) && MODERN.has(k)) || (story(c) && STORY_OUT.has(k)) || (sketch(c) && !SKETCH_IN.has(k)) || (popTown(c) && !POP_IN.has(k)) ? 0 : K[k].w(d, c));

// A free stretch of pavement on a block side: a in [a0, a1] (searched), the rect (len along,
// n0..n1 across) clear of furniture, other vignettes, crowd fixtures and anything the site uses.
// (By default a in the frontage's usable stretch, 4 m clear of the corners: on the old grid 13..47.)
export function freeSpot(V: Vignettes, c: Ctx, bx: number, bz: number, side: number, len: number, n0: number, n1: number, r: () => number, a0?: number, a1?: number): number | null {
  if (!sideOk(c, bx, bz, side)) return null;
  const sp = spanOf(bx, bz, side);
  a0 ??= sp.a0 + 4; a1 ??= sp.a1 - 4;
  const obs = pavementObstacles(c.plan, bx, bz);
  for (let k = 0; k < 8; k++) {
    const a = a0 + len / 2 + r() * Math.max(0, a1 - a0 - len);
    let ok = true;
    const f = frameOf(bx, bz, side, a);
    for (const o of obs) {
      const [oa, on] = toFront(f, o.x, o.z);
      if (oa + o.r > a - len / 2 - 0.3 && oa - o.r < a + len / 2 + 0.3 && on + o.r > n0 && on - o.r < n1) { ok = false; break; }
    }
    if (ok && V.clashes(bx, bz, side, a - len / 2 - 1, a + len / 2 + 1, n0, n1)) ok = false;
    if (ok) return a;
  }
  return null;
}
// A side the street life may use: not where the truck stops, docks or parks.
export function sideOk(c: Ctx, bx: number, bz: number, side: number) {
  if (!c.plan.blockOf(bx, bz)?.inCity || c.busy.has(`${bx},${bz}`) || sideFace(c.plan.graph, bx, bz, side) < 0) return false;
  const site = siteLayout(c.plan, bx, bz);
  return site.kind === "kerb" || site.side !== side;
}
// Furniture of a kind (PK) on a block side, as frontage (a, n), 4 m clear of the corners.
export function furniture(c: Ctx, bx: number, bz: number, side: number, kind: number, V: Vignettes, len = 4): [number, number][] {
  if (!sideOk(c, bx, bz, side)) return [];
  const G = c.plan.graph, fc = sideFace(G, bx, bz, side), sp = faceSpan(G, fc), out: [number, number][] = [];
  for (const o of pavementObstacles(c.plan, bx, bz)) {
    if (o.kind !== kind) continue;
    const [a, n] = G.toFace(fc, o.x, o.z);
    if (a > sp.a0 + 4 && a < sp.a1 - 4 && n < -1.5 && n > -sp.kerb && !V.clashes(bx, bz, side, a - len, a + len, -sp.kerb, 0)) out.push([a, n]);
  }
  return out;
}
// Move the vignette to a block nearby (within two) whose facility is one of `facs`, on a side
// whose door it can use; false when there is none.
// (The blocks tried: those anchored in the 5 x 5 map tiles round the vignette's own, row by row.)
function nearFacility(c: Ctx, v: Vig, facs: string[], V: Vignettes, r: () => number): KerbDoorLike | null {
  const G = c.plan.graph, b0 = G.block(v.bx, v.bz);
  if (!b0) return null;
  const gx = Math.floor(b0.cx / TILE), gz = Math.floor(b0.cz / TILE);
  for (let k = 0; k < 25; k++) for (const id of G.tile(gx + (k % 5) - 2, gz + Math.floor(k / 5) - 2).blocks) {
    const B = G.blocks[id], bx = B.kx, bz = B.kz, nf = B.sides.length, side = (v.side + Math.floor(r() * nf)) % nf;
    if (!B.inCity || !facs.includes(facilityAt(c.plan, bx, bz) as string) || !sideOk(c, bx, bz, side)) continue;
    const door = kerbDoors(c.plan, bx, bz)[side], sp = faceSpan(G, B.sides[side]);
    if (!door || door.y !== undefined || door.a < sp.a0 + 7 || door.a > sp.a1 - 7 || V.clashes(bx, bz, side, door.a - 6, door.a + 6, -2.5, 0)) continue;
    v.bx = bx; v.bz = bz; v.side = side;
    return door;
  }
  return null;
}
interface KerbDoorLike { a: number; n: number; half: number; h: number; y?: number }

// Hand someone over to the crowd, once (bit b of v.rel).
export function release(v: Vig, b: number, V: Vignettes, p: Omit<Adopt, "bx" | "bz" | "side">) {
  if (v.rel & (1 << b)) return;
  v.rel |= 1 << b;
  adoptK(V, { bx: v.bx, bz: v.bz, side: v.side, ...p });
}

// A walking (or standing) person at frontage (a, n) of frame f.
// A bicycle standing on (x, z), heading h, `ridden` metres on (its wheels turned so far, its cranks
// by BIKE_GEAR), its frame `frame`: a diamond frame of tubes, a fork, round tyres on silver rims
// with spokes, a saddle on its post, flat bars on a stem, and the cranks and pedals either side.
// In the bike's own plane: a along it (forward), y up; off: across it (+ its right).
const BIKE_R = 0.34, BIKE_GEAR = 0.45;   // m: the wheels' radius (700c tyres); metres ridden per radian of the cranks
// (Where the rider meets it, in its plane (a, y): the bottom bracket the cranks turn on, the crank
// length and the pedals' offset either side; the saddle's top; the grips, either side.)
const BIKE_BB: [number, number] = [-0.06, 0.29], BIKE_CRANK = 0.17, BIKE_PEDAL_OFF = 0.12;
const BIKE_SADDLE: [number, number] = [-0.2, 0.92], BIKE_GRIP: [number, number] = [0.4, 1.0], BIKE_GRIP_OFF = 0.25;
export const BIKE_FRAMES = [0x1d5fa8, 0xc0392b, 0x2a2a2a, 0x2e8b57, 0xe0e0e0, 0xf39c12];
function bicycle(F: Figures, x: number, z: number, h: number, ridden: number, frame: number) {
  const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
  const W = (a: number, off: number): [number, number] => [x + fx * a + rx * off, z + fz * a + rz * off];
  const tube = (a0: number, y0: number, a1: number, y1: number, w: number, col: number, off = 0) => {
    const [ax, az] = W(a0, off), [bx, bz] = W(a1, off);
    F.seg(ax, y0, az, bx, y1, bz, w, col);
  };
  // (A ring of n bars round (a, y), radius r, turned by `rot`.)
  const ring = (a: number, y: number, r: number, n: number, rot: number, w: number, col: number, off = 0) => {
    for (let k = 0; k < n; k++) {
      const t0 = rot + k * 2 * Math.PI / n, t1 = t0 + 2 * Math.PI / n;
      tube(a + Math.cos(t0) * r, y + Math.sin(t0) * r, a + Math.cos(t1) * r, y + Math.sin(t1) * r, w, col, off);
    }
  };
  // Wheels: tyre, rim, three spokes across, hub; turning as it rolls (its top going forward).
  const spin = -ridden / BIKE_R;
  for (const a of [-0.52, 0.52]) {
    ring(a, BIKE_R, BIKE_R - 0.022, 14, spin, 0.05, 0x1c1c1c);
    ring(a, BIKE_R, BIKE_R - 0.06, 12, spin, 0.022, 0xb8bcc0);
    for (let k = 0; k < 3; k++) { const t = spin + k * Math.PI / 3, c = Math.cos(t) * (BIKE_R - 0.07), s = Math.sin(t) * (BIKE_R - 0.07); tube(a - c, BIKE_R - s, a + c, BIKE_R + s, 0.014, 0xd0d4d8); }
    const [hx, hz] = W(a, 0); F.box(hx, BIKE_R, hz, 0.06, 0.06, 0.1, h, 0, 0x6a6e72);
  }
  // The frame: chain and seat stays, seat, top and down tubes, head tube; the fork.
  const R: [number, number] = [-0.52, BIKE_R], B = BIKE_BB, S: [number, number] = [-0.16, 0.8];
  const Ht: [number, number] = [0.33, 0.88], Hb: [number, number] = [0.37, 0.72], Fa: [number, number] = [0.52, BIKE_R];
  for (const off of [-0.05, 0.05]) { tube(R[0], R[1], B[0], B[1], 0.026, frame, off); tube(R[0], R[1], S[0], S[1], 0.024, frame, off); tube(Hb[0], Hb[1], Fa[0], Fa[1], 0.028, frame, off * 0.9); }
  tube(B[0], B[1], S[0], S[1], 0.04, frame); tube(S[0], S[1], Ht[0], Ht[1], 0.038, frame); tube(B[0], B[1], Hb[0], Hb[1], 0.044, frame);
  tube(Hb[0], Hb[1] - 0.02, Ht[0], Ht[1] + 0.02, 0.05, frame);
  // Saddle on its post; bars on a stem, black grips.
  tube(S[0], S[1], BIKE_SADDLE[0] + 0.02, BIKE_SADDLE[1] - 0.03, 0.025, 0x9aa0a6);
  { const [sx, sz] = W(BIKE_SADDLE[0], 0); F.box(sx, BIKE_SADDLE[1] - 0.022, sz, 0.26, 0.045, 0.11, h, 0, 0x1a1a1a); }
  tube(Ht[0], Ht[1], BIKE_GRIP[0] - 0.02, BIKE_GRIP[1], 0.03, 0x9aa0a6);
  { const [bx, bz] = W(BIKE_GRIP[0], 0); F.box(bx, BIKE_GRIP[1], bz, 0.035, 0.035, 2 * BIKE_GRIP_OFF + 0.1, h, 0, 0x6a6e72);
    for (const off of [-BIKE_GRIP_OFF, BIKE_GRIP_OFF]) { const [gx, gz] = W(BIKE_GRIP[0], off); F.box(gx, BIKE_GRIP[1], gz, 0.05, 0.05, 0.11, h, 0, 0x111111); } }
  // Chainring and chain on the right; the cranks, opposite, pedals level.
  const cr = -ridden / BIKE_GEAR;   // (turning forward: the front pedal going down, as the wheels' tops go forward)
  ring(B[0], B[1], 0.1, 8, cr, 0.03, 0x8a8e92, 0.07);
  tube(B[0], B[1] + 0.1, R[0], R[1] + 0.035, 0.012, 0x3a3a3a, 0.07); tube(B[0], B[1] - 0.1, R[0], R[1] - 0.035, 0.012, 0x3a3a3a, 0.07);
  for (const k of [-1, 1]) {
    const [pa, py] = bikePedal(ridden, k);
    tube(B[0], B[1], pa, py, 0.03, 0x6a6e72, k * (BIKE_PEDAL_OFF - 0.03));
    const [px, pz] = W(pa, k * BIKE_PEDAL_OFF); F.box(px, py, pz, 0.1, 0.025, 0.09, h, 0, 0x222222);
  }
}
// Where the pedal on side k (-1 left, +1 right) is, in the bike's plane, `ridden` metres on (the
// right crank at the angle the chainring turns to, the left opposite).
function bikePedal(ridden: number, k: number): [number, number] {
  const t = -ridden / BIKE_GEAR + (k < 0 ? Math.PI : 0);
  return [BIKE_BB[0] + Math.cos(t) * BIKE_CRANK, BIKE_BB[1] + Math.sin(t) * BIKE_CRANK];
}
// A two-jointed limb from (a0, y0) to reach (a1, y1), in a body's plane (a forward, y up), its
// lengths l1 and l2: its swings (figure.ts Body: from hanging down, + forward), the upper and the
// lower. The joint bends forward (a knee: bend +1) or back (an elbow: -1). Out of reach, straight
// towards it.
function reach(a0: number, y0: number, a1: number, y1: number, l1: number, l2: number, bend: number): [number, number] {
  const dx = a1 - a0, dy = y1 - y0, d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-4), base = Math.atan2(dx, -dy);
  const al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const s1 = base + bend * al, ja = a0 + Math.sin(s1) * l1, jy = y0 - Math.cos(s1) * l1;
  return [s1, Math.atan2(a1 - ja, -(y1 - jy))];
}
function walker(F: Figures, f: VFrame, a: number, n: number, yaw: number, phase: number, cs: Cast, moving: boolean, extraB: Partial<Body> = {}) {
  const [x, z] = P(f, a, n), w = walkSwing(phase);
  F.person({ x, z, yaw, y: Y0 + (moving ? w.bob : 0), ...(moving ? swingBody(w) : { legs: [0, 0], arms: [0.05, -0.05] }), ...cs, ...extraB });
}
function leash(F: Figures, h: V3, x: number, y: number, z: number) {
  const mx = (h[0] + x) / 2, mz = (h[2] + z) / 2, my = Math.min(h[1], y) - 0.12;
  F.seg(h[0], h[1], h[2], mx, my, mz, 0.02, 0x3a3a3a); F.seg(mx, my, mz, x, y, z, 0.02, 0x3a3a3a);
}
// The sitting pose on a seat whose top is `seat` above the feet' ground.
export const sitting = (seat: number): Partial<Body> => ({ hip: seat + 0.06, legs: [1.45, 1.45], shins: [0.1, 0.1] });

// ---- the pee sign -------------------------------------------------------------------------------
// The sign: a white plate with a red ring and slash over a black dog lifting its leg.
function peeSign(F: Figures, f: VFrame, a: number, n: number) {
  const [px, pz] = P(f, a, n), top = Y0 + 2.2;
  F.box(px, Y0 + 1.1, pz, 0.05, 2.2, 0.05, f.h0, 0, 0x8a9096);
  const yaw = f.h0;
  for (const face of [-1, 1]) {
    const mirror = face;   // read the right way from either side
    const el = (u: number, y: number, su: number, sy: number, layer: number, color: number, rot = 0) => {
      const [x, z] = P(f, a + u * mirror, n + face * (0.013 + layer * 0.005));
      F.box(x, top + y, z, su, sy, 0.005, yaw, rot * mirror, color);
    };
    if (face < 0) { const [x, z] = P(f, a, n); F.box(x, top, z, 0.5, 0.5, 0.022, yaw, 0, 0xf4f4f0); }
    for (let i = 0; i < 16; i++) { const th = (i / 16) * Math.PI * 2; el(Math.cos(th) * 0.19, Math.sin(th) * 0.19, 0.082, 0.036, 0, 0xd0202a, th + Math.PI / 2); }
    el(0, -0.01, 0.15, 0.06, 0, 0x151515);                  // body
    el(0.093, 0.035, 0.06, 0.055, 0, 0x151515);             // head
    el(0.115, 0.06, 0.02, 0.03, 0, 0x151515, 0.4);          // ear
    el(0.055, -0.07, 0.022, 0.075, 0, 0x151515);            // front legs
    el(0.03, -0.07, 0.022, 0.075, 0, 0x151515);
    el(-0.05, -0.07, 0.022, 0.075, 0, 0x151515);            // the hind leg it stands on
    el(-0.095, -0.012, 0.075, 0.022, 0, 0x151515, 0.6);     // and the one it lifts
    el(-0.085, 0.025, 0.05, 0.016, 0, 0x151515, -0.8);      // tail
    for (let i = 0; i < 3; i++) el(-0.14 - i * 0.012, -0.03 - i * 0.03, 0.014, 0.022, 0, 0xf2c200);   // and what it does
    el(0, 0, 0.38, 0.038, 1, 0xd0202a, -Math.PI / 4);       // the slash
  }
}

const K: Record<VK, Kind> = {
  // A dog walker stops by the sign; the dog does exactly what it says not to; the owner looks away.
  peeSign: {
    w: (d, c) => (city(d, "residential", "commercial", "park") && !wet(c) ? 1.2 : 0), trigger: 45,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 1.2, -2.7, -1.9, r);
      if (a === null) return false;
      v.a = a; v.n = -2.3; cast(r, v.c);
      v.c.push(r() < 0.45 ? V_BELLE : pick(r, DOGS), 0.7 + r() * 0.9);
      return true;
    },
    step(v, c, V) {
      if (v.t > 21) { const cs = castAt(v, 0); release(v, 0, V, { a: v.a + walkU(v.t, 1.2, 20), n: -0.95, dir: 1, ...cs, dog: v.c[4] }); }
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), dc = v.c[4], S = v.c[5];
      peeSign(F, f, v.a, v.n);
      const pee = ramp(t, 13, 17.5);
      if (pee > 0) { const [x, z] = P(f, v.a + 0.05, -2.15); F.box(x, Y0 + 0.006, z, 0.25 + pee * 0.25, 0.006, 0.22 + pee * 0.2, f.h0, 0, 0xd8c040); }
      if (v.rel & 1) return;
      // The walker: up to the sign, a pause, on again.
      const u = t < 11 ? -14 + t * 1.2 : t < 18.5 ? -0.8 : -0.8 + (t - 18.5) * 1.2, moving = t < 11 || t > 18.5;
      const ph = t < 11 ? t * 1.2 : t * 1.2;
      const look = t > 12.5 && t < 18 ? 1.3 * Math.sin(ramp(t, 12.5, 13.5) * Math.PI / 2) : 0;
      walker(F, f, v.a + u, -0.95, along(f), ph, cs, moving, { turn: look, nod: look ? -0.25 : 0, arms: moving ? undefined : [0.6, look ? -0.1 : 0] });
      const hand = [...F.handL] as V3;
      // The dog: leading, then to the post, round to put its side to it, the leg up.
      let da: number, dn: number, dy: number, dg = 0.6, lift = 0, ph2 = t * 2.2;
      if (t < 11) { da = v.a + u + 1.3; dn = -1.5; dy = along(f); }
      else if (t < 12.5) { const k = vEase(ramp(t, 11, 12.5)); da = lerp(v.a + 0.5, v.a - 0.18 * S, k); dn = lerp(-1.5, -2.3 + 0.36 * S, k); dy = along(f) + Math.PI * k; }
      else if (t < 18) { da = v.a - 0.18 * S; dn = -2.3 + 0.36 * S; dy = along(f, -1); dg = t > 17.4 ? 0.9 : 0; lift = Math.sin(ramp(t, 12.6, 13.2) * Math.PI / 2) * (1 - ramp(t, 17.2, 17.5)); ph2 = 12 * 2.2 + (t > 17.4 ? (t - 17.4) * 6 : 0); }
      else { const k = vEase(ramp(t, 18, 19)); da = lerp(v.a - 0.18 * S, v.a + u + 1.3, k); dn = lerp(-2.3 + 0.36 * S, -1.5, k); dy = along(f, -1) + Math.PI * k; }
      const [dx, dz] = P(f, da, dn);
      F.dog({ x: dx, z: dz, yaw: dy, phase: ph2, gait: dg, color: dc, size: S, belle: dc === V_BELLE, lift, tail: t * 10 });
      if (lift > 0.6 && t < 17.2) {   // the stream, to the foot of the post
        const [hx, hz] = P(f, v.a - 0.02, -2.3 + 0.2 * S), [px, pz] = P(f, v.a, -2.28);
        F.seg(hx, Y0 + 0.3 * S, hz, px, Y0 + 0.05, pz, 0.025, 0xe8d040);
      }
      leash(F, hand, dx + Math.cos(dy) * 0.19 * S, Y0 + 0.4 * S, dz - Math.sin(dy) * 0.19 * S);
    },
    foot: (v) => [v.a - 0.6, v.a + 0.6, -2.7, -1.8],
  },

  // A dog walker with a whole pack on leads, leaning back against them; now and then they bolt
  // (a squirrel!) and tow the walker along at a run, heels skidding.
  dogPack: {
    w: (d, c) => (city(d, "residential", "park", "commercial") && !wet(c) && day(c, 7, 19) ? 1 : 0), trigger: 0,
    place(v, c, r, V) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.a0 + 5 + r() * Math.max(0, sp.a1 - sp.a0 - 22); v.n = -1.2; cast(r, v.c);
      const n = 5 + Math.floor(r() * 3);
      // (Each dog clear of the others, wobbles and all: across, or along the leash's reach. Laid
      // out at random, two could stand in each other, their faces sharing planes. One with no
      // room is left at home.)
      const dogs: [number, number, number][] = [];
      for (let i = 0; i < n; i++) {
        const col = pick(r, DOGS), S = 0.65 + r() * 1.3, wob = r() * 10;
        for (let k = 0; k < 30; k++) {
          // (Between the walker's leash hand and the buildings' side of the furniture row by the kerb:
          // the dogs walked through news boxes and hydrants.)
          const lat = THREE_CLAMP((i / (n - 1) - 0.5) * 2.1 + (r() - 0.5) * 0.3, PACK_N0 + 0.2 - v.n, PACK_N1 - 0.2 - v.n), reach = 1.4 + r() * 2.0;
          if (dogs.some(([l, re, s2]) => Math.abs(l - lat) < 0.15 * (S + s2) + 0.45 && Math.abs(re - reach) < 0.4 * (S + s2) + 0.55)) continue;
          dogs.push([lat, reach, S]); v.c.push(col, S, lat, reach, wob); break;
        }
      }
      v.st = [0, v.a]; v.pst = [0, v.a];
      return true;
    },
    step(v) {
      const t = v.t, drag = dragAt(t), sp = drag > 0 ? lerp(1.25, 3.4, drag) : 1.25;
      v.st[1] += sp * SIM_DT;
      roundCorner(v);
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), a = D.st[1], cs = castAt(v, 0), drag = dragAt(t);
      const [x, z] = P(f, a, v.n), yaw = along(f), w = walkSwing(t * lerp(1.25, 0.2, drag));
      // Leaning back, arms out in front; dragged, the heels go out in front too.
      F.person({ x, z, yaw, y: Y0 + w.bob * (1 - drag), legs: drag > 0.3 ? [0.45, 0.25] : w.legs, lean: lerp(-0.18, -0.5, drag), arms: [1.05 + drag * 0.35, 1.0 + drag * 0.35], armOut: [0.1, 0.1], ...cs, turn: Math.sin(t * 0.7) * 0.3 });
      const hands: V3 = [(F.handL[0] + F.handR[0]) / 2, (F.handL[1] + F.handR[1]) / 2, (F.handL[2] + F.handR[2]) / 2];
      const n = (v.c.length - 4) / 5;
      for (let i = 0; i < n; i++) {
        const o = 4 + i * 5, col = v.c[o], S = v.c[o + 1], lat = v.c[o + 2], reach = v.c[o + 3] + drag * 1.4, wob = v.c[o + 4];
        const pa = a + reach + Math.sin(t * 0.9 + wob) * 0.25 * (1 - drag), pn = THREE_CLAMP(v.n + lat * (1 - drag * 0.4) + Math.sin(t * 0.6 + wob * 2) * 0.2, PACK_N0, PACK_N1);
        const [dx, dz] = pathPt(v, pa, pn), dyaw = sidePathYaw(v, pa) + Math.sin(t * 1.3 + wob) * 0.25 * (1 - drag);
        F.dog({ x: dx, z: dz, yaw: dyaw, phase: t * (drag > 0 ? 4.2 : 2.0) + wob, gait: drag > 0 ? 0.95 : 0.6, color: col, size: S, legs: S > 1.4 ? 1.25 : 1, belle: col === V_BELLE, tail: t * 12 + wob, pitch: drag * 0.12 });
        leash(F, hands, dx + Math.cos(dyaw) * 0.19 * S, Y0 + 0.4 * S, dz - Math.sin(dyaw) * 0.19 * S);
      }
      // The squirrel that set them off.
      const k = squirrelAt(t);
      if (k >= 0) { const [sx, sz] = pathPt(v, a + 4.5 + k * 9, lerp(-1.2, -0.1, k)); F.box(sx, Y0 + 0.1, sz, 0.22, 0.12, 0.1, sidePathYaw(v, a + 4.5 + k * 9), 0, 0x8a5a3a); F.box(sx - Math.cos(sidePathYaw(v, a)) * 0.16, Y0 + 0.22, sz + Math.sin(sidePathYaw(v, a)) * 0.16, 0.1, 0.22, 0.12, sidePathYaw(v, a), -0.5, 0x9a6a4a); }
    },
  },

  // A bench painted fresh, its sign taped on; someone reading their phone sits down, then
  // springs up and twists round to see the stripes on their trousers.
  wetPaint: {
    w: (d, c) => (city(d, "commercial", "downtown", "residential", "park") && !wet(c) ? 1 : 0), trigger: 40,
    place(v, c, r, V) {
      const b = furniture(c, v.bx, v.bz, v.side, PK.bench, V);
      if (!b.length) return false;
      [v.a, v.n] = pick(r, b); cast(r, v.c);
      v.c.push(r() < 0.5 ? 1 : -1);
      return true;
    },
    step(v, c, V) { if (v.t > 25) release(v, 0, V, { a: v.a + v.c[4] * (2 + (v.t - 18) * 1.2), n: -0.95, dir: v.c[4] > 0 ? 1 : -1, ...castAt(v, 0) }); },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), s = v.c[4], seatN = v.n + 0.1, backN = v.n + 0.33;   // (the bench faces the street: its back on the building side)
      // The fresh coat, a little proud of the bench underneath, the sign, the can and brush.
      { let [x, z] = P(f, v.a, seatN); F.box(x, Y0 + 0.45, z, 1.84, 0.11, 0.47, f.h0, 0, PAINT);
        [x, z] = P(f, v.a, backN); F.box(x, Y0 + 0.75, z, 1.84, 0.42, 0.07, f.h0, 0, PAINT);
        [x, z] = P(f, v.a + 0.3, backN - 0.045); F.box(x, Y0 + 0.78, z, 0.36, 0.22, 0.01, f.h0, 0, 0xf4f0d8);
        for (const k of [0.04, -0.04]) { [x, z] = P(f, v.a + 0.3, backN - 0.052); F.box(x, Y0 + 0.78 + k, z, 0.28, 0.03, 0.005, f.h0, 0, 0xd0202a); }
        [x, z] = P(f, v.a - 1.25, v.n + 0.25); F.box(x, Y0 + 0.11, z, 0.2, 0.22, 0.2, 0, 0, 0xb8bcc0); F.box(x, Y0 + 0.225, z, 0.2, 0.02, 0.2, 0, 0, PAINT);
        F.box(x + 0.05, Y0 + 0.3, z, 0.04, 0.2, 0.06, 0.4, 0.5, 0x8a5a2a); }
      if (v.rel & 1) return;
      const cs = castAt(v, 0), a0 = v.a - s * 12, standN = v.n - 0.5, sitN = seatN + 0.07;
      let body: Body;
      if (t < 10) {   // along, reading, on the kerb side of the furniture row
        const [x, z] = P(f, a0 + s * t * 1.2, standN), w = walkSwing(t * 1.2);
        body = { x, z, yaw: along(f, s), y: Y0 + w.bob, legs: w.legs, arms: [w.arms[0], 0.9], fore: [w.arms[0], 1.9], nod: 0.45, ...cs };
      } else if (t < 11.2) {   // stop in front of the bench and turn about, back to it
        const k = vEase(ramp(t, 10, 11.2)), [x, z] = P(f, v.a, standN);
        body = { x, z, yaw: lerp(along(f, s), toStreet(f) + (s > 0 ? 0 : -Math.PI * 2), k), legs: [0, 0], arms: [0.1, 0.9], fore: [0.1, 1.9], nod: 0.45, ...cs };
      } else if (t < 14.3) {   // sit down; settle in
        const k = vEase(ramp(t, 11.2, 12)), [x, z] = P(f, v.a, lerp(standN, sitN, k));
        const sit = sitting(0.5);
        body = { x, z, yaw: toStreet(f), hip: lerp(0.86, sit.hip!, k), legs: [lerp(0, 1.45, k), lerp(0, 1.45, k)], shins: [0.1, 0.1], arms: [0.1, 0.9], fore: [0.1, 1.9], nod: 0.45, lean: 0.1 - k * 0.2, ...cs };
      } else if (t < 14.8) {   // ...and up like a shot
        const k = vEase(ramp(t, 14.3, 14.6)), [x, z] = P(f, v.a, lerp(sitN, standN, k)), hop = Math.sin(ramp(t, 14.3, 14.8) * Math.PI) * 0.18;
        body = { x, z, yaw: toStreet(f), y: Y0 + hop, hip: lerp(0.56, 0.86, k), legs: [lerp(1.45, 0, k), lerp(1.45, 0, k)], shins: [lerp(0.1, 0, k), lerp(0.1, 0, k)], arms: [1.2, 1.2], armOut: [0.6, 0.6], ...cs };
      } else {   // turn round to the bench and look back over a shoulder at the damage, arms out (the
        // painted back to the street); then off, muttering
        const [x, z] = P(f, v.a, standN), look = ramp(t, 14.8, 15.4) * (1 - ramp(t, 17.6, 18));
        const spin = vEase(ramp(t, 14.8, 15.3)) * Math.PI + vEase(ramp(t, 17.6, 18)) * s * Math.PI / 2;
        if (t < 18) body = { x, z, yaw: toStreet(f) + spin, legs: [0, 0], arms: [0.4, 0.4], armOut: [0.9 * look, 0.9 * look], turn: look * 1.7 * s, nod: look * 0.5, tilt: look * 0.12 * s, ...cs };
        else {
          const u = (t - 18) * 1.2, k = vEase(ramp(t, 19, 20.2)), [wx, wz] = P(f, v.a + s * u, lerp(standN, -0.95, k)), w = walkSwing(u);
          body = { x: wx, z: wz, yaw: along(f, s), y: Y0 + w.bob, legs: w.legs, arms: w.arms, ...cs };
        }
      }
      F.person(body);
      if (t > 14.3) {   // the solid seat and back, printed on: the back of the shirt and the backs of the legs
        const yaw = body.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), hy = (body.y ?? Y0) + (body.hip ?? 0.86);
        const lean = body.lean ?? 0, tilt = body.tilt ?? 0, sl = Math.sin(lean), cl = Math.cos(lean);
        // The backrest's 0.42 m, from just above the waist, across the shirt's width (Figures.person's torso: 0.24 deep, 0.36 wide).
        const up = 0.27, cx = body.x + (fx * sl + rx * Math.sin(tilt)) * up - fx * cl * 0.13, cy = hy + cl * Math.cos(tilt) * up + sl * 0.13, cz = body.z + (fz * sl + rz * Math.sin(tilt)) * up - fz * cl * 0.13;
        F.box(cx, cy, cz, 0.02, 0.42, 0.37, yaw, -lean, PAINT, -tilt);
        // The seat's 0.42 m down the back of each thigh, swung with the leg (legs 0.13 thick, 0.1 either side of the middle).
        for (let i = 0; i < 2; i++) {
          const k = i === 0 ? -1 : 1, sw = body.legs?.[i] ?? 0, ss = Math.sin(sw), cs2 = Math.cos(sw), d = 0.21, b = 0.075;
          const px = body.x + rx * k * 0.1 + fx * (ss * d - cs2 * b), pz = body.z + rz * k * 0.1 + fz * (ss * d - cs2 * b), py = hy - cs2 * d - ss * b;
          F.box(px, py, pz, 0.02, 0.42, 0.14, yaw, sw, PAINT);
        }
      }
    },
    foot: (v) => [v.a - 1.4, v.a + 1.4, -2.7, -1.6],
  },

  // Someone on a bench throwing crumbs to the pigeons; anyone hurrying by flushes them up, and
  // round they come again.
  pigeons: {
    w: (d, c) => (city(d, "park", "commercial", "downtown", "residential") && !wet(c) && day(c, 8, 18) ? 1.1 : 0), trigger: 0,
    place(v, c, r, V) {
      const b = furniture(c, v.bx, v.bz, v.side, PK.bench, V);
      if (!b.length) return false;
      [v.a, v.n] = pick(r, b);
      v.c.push(pick(r, [0x7a5a6a, 0x5a6a7a, 0x8a6a4a, 0x4a5a4a]), pick(r, PANTS), pick(r, SKINS), pick(r, OLD_HAIR));
      for (let i = 0; i < 9; i++) {   // (along, across): five on the strip in front, the rest past the ends
        const ua = r(), un = r();
        v.c.push(i < 5 ? (ua - 0.5) * 2.4 : (i % 2 ? 1 : -1) * (1.35 + ua * 1.1), i < 5 ? v.n - 0.36 - un * 0.12 : v.n - 0.5 + un * 1.1, r() * 10, r() < 0.15 ? 1 : 0);
      }
      v.st = [0, -99]; v.pst = [0, -99];
      return true;
    },
    step(v, c) {
      // Flushed by anyone close (a runner from further off), or by the truck; back after 9 s.
      if (v.st[0] === 0) {
        const f = frameOf(v.bx, v.bz, v.side, v.a), [cx, cz] = P(f, v.a, v.n - 0.5);
        const near = c.peds.some((p) => Math.hypot(p.x - cx, p.z - cz) < (p.run ? 3.6 : 1.9)) || c.truck.some((o) => Math.hypot(o.x - cx, o.z - cz) < o.r + 2.5);
        if (near) { v.st[0] = 1; v.st[1] = v.t; }
      } else if (v.t - v.st[1] > 9) v.st[0] = 0;
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0);
      const [x, z] = P(f, v.a + 0.3, v.n + 0.17), toss = Math.max(0, Math.sin((t % 4.5) / 4.5 * Math.PI * 2 - 1.2));
      F.person({ x, z, yaw: toStreet(f), ...sitting(0.5), lean: 0.32, arms: [0.5, 0.5 + toss * 1.1], fore: [1.3, 0.8 + toss * 1.2], foreOut: [-0.5, 0.2], nod: 0.35, ...cs });
      { const [bx, bz] = P(f, v.a - 0.35, v.n + 0.12); F.box(bx, Y0 + 0.56, bz, 0.2, 0.14, 0.12, f.h0, 0, 0xe8dcc0); }   // the bag of crumbs
      const flushT = D.st[0] === 1 ? t - D.st[1] : -1;
      for (let i = 0; i < 9; i++) {
        const o = 4 + i * 4, ua = v.c[o], un = v.c[o + 1], ph = v.c[o + 2], wh = v.c[o + 3] ? 0xdedede : 0x7a7f88;
        const pa = v.a + ua + Math.sin(t * 0.3 + ph) * 0.35, pn = un + Math.cos(t * 0.27 + ph) * 0.08;
        let [bx, bz] = P(f, pa, pn), by = Y0, yaw = f.h0 + ph + Math.sin(t * 0.5 + ph) * 1.5;
        if (flushT >= 0 && flushT < 9) {
          // (up and round, and down again on the spot they left)
          const k = flushT / 9, arc = Math.sin(Math.min(1, k * 1.25) * Math.PI), up = arc * (3.5 + (i % 3)), ang = ph + k * 7;
          bx += Math.cos(ang) * 2.5 * arc; bz += Math.sin(ang) * 2.5 * arc; by += up;
          if (up > 0.05) { F.pigeon(bx, by, bz, ang + Math.PI / 2, 0, t * 22 + i, wh); continue; }
        }
        F.pigeon(bx, by, bz, yaw, Math.max(0, Math.sin(t * 5 + ph * 3)) ** 3, null, wh);
      }
      // Crumbs in the air.
      const ct = t % 4.5;
      if (ct > 2.0 && ct < 2.7) { const k = (ct - 2.0) / 0.7, [cx, cz] = P(f, v.a + 0.3, lerp(v.n - 0.1, v.n - 0.55, k)); F.box(cx, Y0 + 0.9 * Math.sin(k * Math.PI) + 0.2, cz, 0.04, 0.04, 0.04, 0, 0, 0xf0e2b8); }
    },
  },

  // In the sketch city a painter stands at an easel on the pavement, their back to the street,
  // drawing the house across from them: the picture grows stroke by stroke on the canvas, which faces
  // the street, the brush dabbing; now and then they step back, head on one side, to look, and step
  // in again. A palette in the other hand.
  painter: {
    w: (d, c) => (sketch(c) && city(d, "residential", "park", "commercial") && !wet(c) && day(c, 8, 18) ? 2.2 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 2.4, -2.8, -0.6, r);
      if (a === null) return false;
      v.a = a; v.n = -1.2; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), W = 0.9, H = 0.7, cy = Y0 + 1.05, top = cy + H + 0.15;
      // The easel: two legs either side of the canvas and one behind it, to a peak over it; a ledge under it.
      const at = (a: number, n: number) => P(f, v.a + a, v.n + n);
      const [tx, tz] = at(0, 0.02);
      for (const [da, dn] of [[-0.38, -0.12], [0.38, -0.12], [0, 0.45]] as const) { const [x, z] = at(da, dn); F.seg(x, Y0, z, tx, top, tz, 0.03, SK_K); }
      { const [x0, z0] = at(-0.42, -0.1), [x1, z1] = at(0.42, -0.1); F.seg(x0, cy - 0.04, z0, x1, cy - 0.04, z1, 0.04, SK_K); }
      // The canvas, paper with its frame, and the picture on it so far (its face to the street).
      const [cx, cz] = at(0, -0.06);
      F.box(cx, cy + H / 2, cz, W, H, 0.03, along(f), 0, SK_P);
      const on = (u: number, w: number): V3 => { const [x, z] = at(-u * W, -0.09); return [x, cy + w * H, z]; };
      const stroke = (a: number[], b: number[]) => { const p = on(a[0], a[1]), q = on(b[0], b[1]); F.seg(p[0], p[1], p[2], q[0], q[1], q[2], 0.022, SK_K); };
      for (const [a, b] of [[[-0.5, 0], [0.5, 0]], [[0.5, 0], [0.5, 1]], [[0.5, 1], [-0.5, 1]], [[-0.5, 1], [-0.5, 0]]]) stroke(a, b);
      const shown = Math.min(PAINTING.length, Math.floor(t / 1.3));
      for (let i = 0; i < shown; i++) stroke(PAINTING[i][0], PAINTING[i][1]);
      // The painter: at the canvas, dabbing; every 9 s a step back to look, and in again.
      const cyc = t % 9, back = cyc > 6.5 ? Math.sin((cyc - 6.5) / 2.5 * Math.PI) : 0, dab = Math.sin(t * 7) * (1 - back);
      const [x, z] = at(0.1, -0.85 - 0.6 * back);
      F.person({ x, z, yaw: toBldg(f), arms: [0.55, lerp(1.25 + 0.15 * dab, 0.3, back)], fore: [1.3, lerp(1.5, 0.3, back)], armOut: [0.3, 0], tilt: 0.18 * back, nod: 0.15 - 0.2 * back, ...castAt(v, 0) });
      // (The brush in the right hand, the palette in the left.)
      const hr = F.handR, hl = F.handL, bx = Math.cos(toBldg(f)) * 0.22, bz = -Math.sin(toBldg(f)) * 0.22;
      F.seg(hr[0], hr[1], hr[2], hr[0] + bx, hr[1] + 0.06, hr[2] + bz, 0.02, SK_K);
      F.box(hl[0], hl[1] + 0.02, hl[2], 0.26, 0.02, 0.2, toBldg(f) + 0.4, 0, SK_P);
    },
    foot: (v) => [v.a - 1.2, v.a + 1.2, -2.8, -0.6],
  },

  // In the sketch city a child kneels on the pavement drawing a big picture in chalk (drawn, as the
  // town draws everything, in strokes): a sun, a house with its smoke, a figure, stroke by stroke,
  // the child shuffling along to each; once it is done they stand to look at it, then kneel to add
  // stars round it.
  chalker: {
    w: (d, c) => (sketch(c) && city(d, "residential", "park") && !wet(c) && !c.snow && day(c, 9, 19) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3.4, -2.6, -0.3, r);
      if (a === null) return false;
      v.a = a; v.n = -1.3; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), y = Y0 + 0.008;
      // (The picture's strokes in (a, n) metres about the spot, one every 0.9 s; from 6 s after it is
      // done, a star every 4 s, each drawn kneeling over the last 2.5 s of its turn.)
      const T0 = CHALK_PICTURE.length * 0.9 + 6, shown = Math.min(CHALK_PICTURE.length, Math.floor(t / 0.9)), stars = Math.max(0, Math.min(CHALK_STARS.length, Math.floor((t - T0) / 4)));
      const line = (a: number[], b: number[]) => { const [x0, z0] = P(f, v.a + a[0], v.n + a[1]), [x1, z1] = P(f, v.a + b[0], v.n + b[1]); F.seg(x0, y, z0, x1, y, z1, 0.035, SK_K); };
      for (let i = 0; i < shown; i++) line(CHALK_PICTURE[i][0], CHALK_PICTURE[i][1]);
      for (let i = 0; i < stars; i++) { const [sa, sn] = CHALK_STARS[i]; line([sa - 0.12, sn], [sa + 0.12, sn]); line([sa, sn - 0.12], [sa, sn + 0.12]); }
      // The child: kneeling by the stroke being drawn, the chalk going; standing to look between.
      const drawing = shown < CHALK_PICTURE.length || (t > T0 && stars < CHALK_STARS.length && (t - T0) % 4 > 1.5);
      const at = shown < CHALK_PICTURE.length ? CHALK_PICTURE[shown][0] : stars < CHALK_STARS.length ? CHALK_STARS[stars] : [0, 0];
      const [kx, kz] = P(f, v.a + at[0], v.n + 0.75), sc = Math.sin(t * 6) * 0.2;
      if (drawing) F.person({ x: kx, z: kz, s: 0.6, yaw: toStreet(f), hip: 0.3, legs: [0.1, 0.1], shins: [-1.5, -1.5], lean: 0.75, arms: [1.3 + sc, 0.6], nod: 0.6, ...castAt(v, 0) });
      else { const [sx, sz] = P(f, v.a + 0.1, v.n + 0.95); F.person({ x: sx, z: sz, s: 0.6, yaw: toStreet(f), arms: [0.15, 0.15], nod: 0.5, tilt: Math.sin(t * 0.7) * 0.15, ...castAt(v, 0) }); }
      F.box(F.handL[0], F.handL[1] - 0.02, F.handL[2], 0.03, 0.05, 0.03, 0, 0, SK_P);
    },
    foot: (v) => [v.a - 1.7, v.a + 1.7, -2.6, -0.3],
  },

  // In the sketch city, of a morning, a paperboy walks along the pavement with his bag of papers,
  // throwing one rolled up at each doorstep he passes: it turns over in the air and lands by the
  // building line, where it lies. At the block's end he walks on as anyone does.
  paperboy: {
    w: (d, c) => (sketch(c) && city(d, "residential", "commercial") && c.hour >= 6 && c.hour < 10 && !c.snow ? 2.4 : 0), trigger: 0,
    place(v, c, r, V) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      // (Nor through another vignette along his walk.)
      if (sp.a1 - sp.a0 < 24 || V.clashes(v.bx, v.bz, v.side, sp.a0 + 3, sp.a1 - 3, -1.4, -0.1)) return false;
      v.a = sp.a0 + 3; v.n = -0.8; cast(r, v.c);
      v.c.push(sp.a1 - 3);
      return true;
    },
    step(v, c, V) {
      const end = v.c[4], a = v.a + v.t * PAPERBOY_PACE;
      if (a >= end) release(v, 0, V, { a: end, n: -0.8, dir: 1, ...castAt(v, 0), hat: SK_K });
    },
    // (Once he has walked on, the papers he threw lie where they fell until the vignette is left
    // behind.)
    draw(v, F, t) {
      const end = v.c[4], a = Math.min(end, v.a + t * PAPERBOY_PACE), f = frameOf(v.bx, v.bz, v.side, a), ws = walkSwing(t * 1.7);
      // (A throw every PAPERBOY_GAP metres: its time, and where it lands.)
      const nThrown = Math.floor((a - v.a) / PAPERBOY_GAP);
      for (let i = 1; i <= nThrown + 1; i++) {
        const ta = (i * PAPERBOY_GAP) / PAPERBOY_PACE, u = (t - ta) / 0.8;
        if (u < 0) continue;
        const la = v.a + i * PAPERBOY_GAP + 1.2, k = Math.min(1, u), from = v.a + i * PAPERBOY_GAP;
        const pa = lerp(from, la, k), pn = lerp(v.n + 0.2, -0.2, k), py = lerp(Y0 + 1.1, Y0 + 0.05, k) + Math.sin(k * Math.PI) * 0.8;
        const [x, z] = P(f, pa, pn), spin = k < 1 ? u * 9 : 0.3;
        F.box(x, py, z, 0.34, 0.09, 0.09, along(f) + spin, 0, SK_P);
        F.box(x, py, z, 0.06, 0.1, 0.1, along(f) + spin, 0, SK_K);
      }
      // The boy: walking, the bag on his hip; his arm swings out to throw.
      if (v.rel & 1) return;
      const thr = ((a - v.a) % PAPERBOY_GAP) / PAPERBOY_PACE, fling = thr < 0.5 ? Math.sin(thr / 0.5 * Math.PI) : 0;
      const [x, z] = P(f, a, v.n);
      F.person({ x, z, s: 0.7, yaw: along(f), y: Y0 + ws.bob, legs: ws.legs, arms: [ws.arms[0], lerp(ws.arms[1], 1.6, fling)], armOut: [0, 0.9 * fling], hat: SK_K, ...castAt(v, 0) });
      const hl = F.handL; F.box(hl[0], hl[1] + 0.12, hl[2], 0.14, 0.32, 0.36, along(f), 0, SK_P);
    },
    foot: () => null,
  },

  // In the storybook city someone sits on a bench knitting a striped scarf so long it has spilled off
  // the bench and wanders away along the pavement, growing as they knit; their ball of yarn sits at
  // their feet, now and then rolling off a little and back.
  knitter: {
    w: (d, c) => (c.plan.style.storybook && city(d, "park", "commercial", "downtown", "residential") && !wet(c) && day(c, 7, 20) ? 2.2 : 0), trigger: 0,
    place(v, c, r, V) {
      const b = furniture(c, v.bx, v.bz, v.side, PK.bench, V);
      if (!b.length) return false;
      [v.a, v.n] = pick(r, b);
      v.c.push(pick(r, SHIRTS), pick(r, PANTS), pick(r, SKINS), pick(r, OLD_HAIR));
      v.c.push(pick(r, [0xff7fb5, 0x6fe0e8, 0xf2c230, 0x9a6cf0]), pick(r, [0xffffff, 0xe8333a, 0x1fb5b0]), r() < 0.5 ? 1 : -1, 2 + r() * 2);
      v.st = [0]; v.pst = [0];
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), c1 = v.c[4], c2 = v.c[5], dir = v.c[6], len0 = v.c[7];
      // A six-second phrase: knitting fast, nodding in time; the hands sinking to the lap; then
      // the scarf held up to admire, the head cocked; and back to it.
      const [x, z] = P(f, v.a, v.n + 0.17), ph = (t + v.c[7] * 1.3) % 6, knit = ph < 3.5 ? 1 : 1 - ramp(ph, 3.5, 3.8), k = Math.sin(t * 14) * knit;
      const sink = ramp(ph, 3.5, 4.3) * (1 - ramp(ph, 4.3, 4.6)), up = vEase(ramp(ph, 4.3, 4.8)) * (1 - vEase(ramp(ph, 5.3, 6)));
      const fore = 1.35 + sink * (1.0 - 1.35) + up * (1.9 - 1.35), arm = 0.55 + up * (1.1 - 0.55);
      F.person({ x, z, yaw: toStreet(f), ...sitting(0.5), y: Y0 + 0.02 * Math.abs(k), lean: 0.25 - up * 0.2, arms: [arm, arm], fore: [fore + k * 0.2, fore - k * 0.2], foreOut: [-0.45, 0.45], nod: 0.45 + 0.05 * k - up * 0.45, turn: up * 0.3, ...cs });
      // the needles cross in their hands
      for (const [hd, s] of [[F.handL, 1], [F.handR, -1]] as const) F.box(hd[0], hd[1] + 0.08, hd[2], 0.02, 0.35, 0.02, f.h0, s * 0.6, 0xd4af37);
      // held up, the scarf's end hangs from the hands
      if (up > 0.05) for (let i = 0; i < 4; i++) { const hx = (F.handL[0] + F.handR[0]) / 2, hz = (F.handL[2] + F.handR[2]) / 2, hy = (F.handL[1] + F.handR[1]) / 2; F.box(hx, hy - 0.1 - i * 0.16 * up, hz, 0.3, 0.16 * up, 0.04, f.h0, 0, i % 2 ? c2 : c1); }
      // the scarf runs from the lap down over the bench's front and away along the pavement, wavering
      const L = Math.min(9, len0 + t * 0.04), seg = 0.22, n = Math.floor(L / seg);
      for (let i = 0; i < n; i++) {
        const u = i * seg, drop = Math.min(1, u / 0.5), a = v.a + dir * Math.max(0, u - 0.5) * 0.9, nn = v.n - 0.45 - Math.max(0, u - 0.5) * 0.1 + Math.sin(u * 1.3) * 0.25;
        const [sx, sz] = P(f, a, i < 3 ? v.n - 0.1 - u * 0.5 : nn), y = Y0 + (i < 3 ? 0.55 - drop * 0.5 : 0.02);
        F.box(sx, y, sz, 0.24, 0.03, 0.32, f.h0 + Math.sin(u * 1.3) * 0.3, 0, Math.floor(i / 2) % 2 ? c2 : c1);
      }
      // the ball of yarn lies at their feet
      const roll = Math.max(0, Math.sin(t * 0.4)) ** 4 * 0.6, [bx, bz] = P(f, v.a - dir * (0.35 + roll), v.n - 0.35);
      F.box(bx, Y0 + 0.11, bz, 0.22, 0.22, 0.22, t * 0.8, roll * 3, c1);
    },
  },

  // In the storybook city a round fluff-bird perches on top of a crook lamp, bobbing, its long tail
  // drooping in a curl and swaying; when the truck comes by it hops off, flutters round in a loop
  // and settles back on its lamp.
  fluffBird: {
    w: (d, c) => (story(c) && d !== "industrial" && !wet(c) && day(c, 7, 19) ? 1.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const l = furniture(c, v.bx, v.bz, v.side, PK.lamp, V, 2);
      if (!l.length) return false;
      [v.a, v.n] = pick(r, l);
      v.c.push(pick(r, [0xff7fb5, 0x6fe0e8, 0xf2c230, 0x9a6cf0, 0xff9a2e]), pick(r, [0xd83a9a, 0x1fb5b0, 0xe8333a, 0x2b3f8a]), r() * 10);
      v.st = [0, -99]; v.pst = [0, -99];
      return true;
    },
    step(v, c) {
      // (Off when the truck comes within 9 m of the lamp; back on it 8 s later.)
      if (v.st[0] === 0) {
        const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n);
        if (c.truck.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 9)) { v.st[0] = 1; v.st[1] = v.t; }
      } else if (v.t - v.st[1] > 8) v.st[0] = 0;
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), body = v.c[0], tail = v.c[1], ph = v.c[2];
      // (The crook's highest point: storybook-buildings-town.ts storyLamp, 0.92 m of its 1.5 m
      // reach out over the street from the pole, 6.68 m up.)
      let [x, z] = P(f, v.a, v.n - 0.92), y = 6.68 + 0.075, yaw = f.h0 + Math.sin(t * 0.4 + ph) * 0.8, flap: number | null = null;
      const fl = D.st[0] === 1 ? (t - D.st[1]) / 8 : -1;
      if (fl >= 0 && fl < 1) {
        const k = Math.sin(fl * Math.PI), ang = fl * Math.PI * 2;
        x += Math.cos(f.h0) * Math.sin(ang) * 5 * k - Math.sin(f.h0) * (1 - Math.cos(ang)) * 2.5; z += -Math.sin(f.h0) * Math.sin(ang) * 5 * k - Math.cos(f.h0) * (1 - Math.cos(ang)) * 2.5;
        y += 2.5 * k; yaw = f.h0 + ang + Math.PI / 2; flap = t * 20;
      }
      // (Big for a bird, as the storybook's are: it has to read at the top of a lamp.)
      const S = BIRD_S, hop = flap === null ? Math.max(0, Math.sin(t * 3 + ph)) ** 6 * 0.08 * S : 0;
      const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), by = y + 0.2 * S + hop;
      const at = (f: number, r: number): [number, number] => [x + (fx * f + rx * r) * S, z + (fz * f + rz * r) * S];
      let q = at(0, 0); F.box(q[0], by, q[1], 0.34 * S, 0.3 * S, 0.3 * S, yaw, 0, body);                   // the fluffy body
      q = at(0.16, 0); F.box(q[0], by + 0.14 * S, q[1], 0.18 * S, 0.18 * S, 0.18 * S, yaw, 0, body);     // the head, a beak and a crest
      q = at(0.28, 0); F.box(q[0], by + 0.13 * S, q[1], 0.1 * S, 0.04 * S, 0.04 * S, yaw, 0, 0xf2c230);
      q = at(0.14, 0); F.box(q[0], by + 0.28 * S, q[1], 0.03 * S, 0.12 * S, 0.03 * S, yaw, -0.4, tail);
      for (const k of [-1, 1]) { q = at(0.22, k * 0.07); F.box(q[0], by + 0.17 * S, q[1], 0.03 * S, 0.04 * S, 0.03 * S, yaw, 0, 0x2a2440); }
      if (flap === null) for (const k of [-1, 1]) { q = at(0, k * 0.06); F.box(q[0], y + 0.03 * S, q[1], 0.02 * S, 0.08 * S, 0.02 * S, yaw, 0, 0xf2c230); }
      else for (const k of [-1, 1]) { q = at(0, k * 0.25); F.box(q[0], by + Math.sin(flap) * 0.1 * S, q[1], 0.18 * S, 0.03 * S, 0.3 * S, yaw, 0, body, k * Math.sin(flap) * 0.7); }
      // The tail: back and down in a curl, swaying.
      let tf = -0.15, tr = 0, ty = by;
      for (let i = 0; i < 7; i++) {
        const a = 0.3 + i * 0.42;
        tf -= Math.cos(a) * 0.1; tr = Math.sin(t * 2 + ph - i * 0.5) * 0.012 * i; ty -= Math.sin(a) * 0.1 * S;
        q = at(tf, tr); F.box(q[0], ty, q[1], 0.07 * S, 0.07 * S, 0.07 * S, yaw, 0, i % 2 ? tail : body);
      }
    },
  },

  // In the storybook city someone walks their pet along the pavement: a round ball of fur stepping
  // high on four long jointed legs, on a leash. Now and then it stops to bounce on the spot, and
  // the owner waits; at the end of the block side they turn back.
  stiltPet: {
    w: (d, c) => (story(c) && city(d, "residential", "park", "commercial", "downtown") && !wet(c) && day(c, 7, 19) ? 1.4 : 0), trigger: 0,
    place(v, c, r) { return strollPlace(v, c, r, [0xff7fb5, 0x6fe0e8, 0xf2c230, 0xa6e05a, 0x9a6cf0, 0xfff3dc]); },
    step(v) { strollStep(v, petPause(v.t) ? 0 : 1.0); },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), a = D.st[1], dir = v.st[0] >= 0 ? 1 : -1, still = petPause(t), cs = castAt(v, 0);
      const yaw = along(f, dir), fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), w = walkSwing(a * dir * STROLL_STEP);
      const [x, z] = P(f, a, v.n);
      F.person({ x, z, yaw, y: Y0 + (still ? 0 : w.bob), ...(still ? { legs: [0, 0], arms: [0.05, 0.5] } : { ...swingBody(w), arms: [w.arms[0], 0.5] }), ...cs });
      const hand = F.handR, pa = a + dir * 1.7, [px, pz] = P(f, pa, v.n - 0.4);
      // The pet: its body high on its legs, the knees high out to either side. A planted foot goes back
      // under the body as fast as the body goes forward (the gait's phase is the distance walked), and a
      // swinging one goes forward and up in an arc. Stopped, the feet stay where they are, a swinging one
      // comes down over 0.2 s, and the body bounces on bending legs.
      const m = t % 11, lift = still ? clamp01(1 - (m - 8) / 0.2) : clamp01(m / 0.2), f0 = a * dir / PET_STRIDE, h = PET_DUTY * PET_STRIDE / 2;
      const bounce = still ? Math.abs(Math.sin(t * 7)) * 0.18 : 0.03 * (0.5 - 0.5 * Math.cos(f0 * 4 * Math.PI)), by = Y0 + 0.7 + bounce, col = v.c[4];
      F.box(px, by, pz, 0.46, 0.42, 0.42, yaw, 0, col);
      F.box(px + fx * 0.2, by + 0.12, pz + fz * 0.2, 0.08, 0.12, 0.26, yaw, 0, 0xffffff);
      for (const k of [-1, 1]) F.box(px + fx * 0.235 + rx * k * 0.07, by + 0.13, pz + fz * 0.235 + rz * k * 0.07, 0.02, 0.05, 0.05, yaw, 0, 0x2a2440);
      for (const k of [-1, 1]) F.box(px + rx * k * 0.15, by + 0.27, pz + rz * k * 0.15, 0.06, 0.14, 0.06, yaw, 0, col);   // ears
      for (const [fa, sk, lag] of PET_LEGS) {
        const u = ((f0 - lag) % 1 + 1) % 1, w = (u - PET_DUTY) / (1 - PET_DUTY);
        const off = u < PET_DUTY ? h - 2 * h * u / PET_DUTY : -h + 2 * h * w * w * (3 - 2 * w), ey = Y0 + (u < PET_DUTY ? 0 : 0.14 * lift * Math.sin(Math.PI * w));
        const hx = px + fx * fa * 0.12 + rx * sk * 0.2, hz = pz + fz * fa * 0.12 + rz * sk * 0.2, hy = by - 0.05;
        const ex = px + fx * (fa * h + off) + rx * sk * 0.34, ez = pz + fz * (fa * h + off) + rz * sk * 0.34;
        // (Two-bone IK: the knee sits on the hip-to-foot line where the thigh's and shin's circles meet,
        // pushed off that line towards up-and-out.)
        let dx = ex - hx, dy = ey - hy, dz = ez - hz;
        const d = Math.min(Math.max(Math.hypot(dx, dy, dz), 1e-3), PET_L1 + PET_L2 - 1e-3);
        dx /= d; dy /= d; dz /= d;
        const s = (PET_L1 * PET_L1 + d * d - PET_L2 * PET_L2) / (2 * d), q = Math.sqrt(Math.max(0, PET_L1 * PET_L1 - s * s));
        const pd = rx * sk * dx + dy + rz * sk * dz;
        let ox = rx * sk - pd * dx, oy = 1 - pd * dy, oz = rz * sk - pd * dz;
        const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
        const kx = hx + dx * s + ox * q, ky = hy + dy * s + oy * q, kz = hz + dz * s + oz * q;
        F.seg(hx, hy, hz, kx, ky, kz, 0.04, col); F.seg(kx, ky, kz, ex, ey, ez, 0.035, 0x2a2440);
        F.box(ex + fx * 0.04, ey + 0.02, ez + fz * 0.04, 0.12, 0.04, 0.07, yaw, 0, 0x2a2440);
      }
      leash(F, hand, px - fx * 0.2, by, pz - fz * 0.2);
    },
  },

  // In the storybook city someone walks along with a stack of six hats on their head, swaying, their
  // arms out to keep it up; at the end of the block side they turn back.
  hatStack: {
    w: (d, c) => (story(c) && city(d, "commercial", "downtown", "residential") && !wet(c) && c.w.storm < 0.5 && day(c, 8, 19) ? 1.2 : 0), trigger: 0,
    place(v, c, r) { return strollPlace(v, c, r, [0xe8333a, 0xf2c230, 0x14a3a0, 0x7a4fd8, 0xd83a9a, 0xff8a1e]); },
    step(v) { strollStep(v, 0.8); },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), a = D.st[1], dir = v.st[0] >= 0 ? 1 : -1, cs = castAt(v, 0);
      const yaw = along(f, dir), fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), w = walkSwing(a * dir * STROLL_STEP);
      const sway = Math.sin(t * 1.6) * 0.5 + Math.sin(t * 2.7) * 0.25, [x, z] = P(f, a, v.n);
      // (Held up: no hat of the wardrobe's own, the stack in its place.)
      F.person({ x, z, yaw, y: Y0 + w.bob, ...swingBody(w), arms: [0.2, 0.2], armOut: [1.2 - sway * 0.4, 1.2 + sway * 0.4], fore: undefined, tilt: sway * 0.08, hat: 0xfff3dc, hatH: 0.02, ...cs });
      let hx = F.head[0], hy = F.head[1] + 0.14, hz = F.head[2];
      for (let i = 0; i < 6; i++) {
        const lean = sway * 0.05 * (i + 1), c = v.c[4 + (i % 6)];
        hx += rx * lean * 0.12; hz += rz * lean * 0.12;
        const tall = i % 3 === 1 ? 0.2 : 0.12;
        F.box(hx, hy + 0.012, hz, 0.36 - i * 0.015, 0.025, 0.34 - i * 0.015, yaw, 0, c, lean);
        F.box(hx, hy + 0.025 + tall / 2, hz, 0.22 - i * 0.01, tall, 0.21 - i * 0.01, yaw, 0, c, lean);
        hy += 0.025 + tall;
      }
      void fx; void fz;
    },
  },

  // Rain: a gust turns a walker's umbrella inside out; a struggle; it snaps back.
  umbrella: {
    w: (d, c) => (d !== "industrial" && c.w.rain > 0.3 ? 2.5 : 0), trigger: 45,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.mid - 10 + r() * 12; v.n = -0.95; cast(r, v.c); v.c.push(pick(r, vic(c) ? VIC_UMBRELLAS : UMBRELLAS));
      return true;
    },
    step(v, c, V) { if (v.t > 16) release(v, 0, V, { a: v.a - 10 + umbU(16), n: v.n, dir: 1, ...castAt(v, 0), umbrella: v.c[4] }); },
    draw(v, F, t) {
      if (v.rel & 1) return;
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), u = umbU(t), flip = ramp(t, 8, 8.25) * (1 - ramp(t, 11.2, 11.45));
      const fight = t > 8 && t < 11.4, stagger = fight ? Math.sin((t - 8) * 3.1) * 0.35 : 0;
      const [x, z] = P(f, v.a - 10 + u, v.n + stagger * 0.4), w = walkSwing(u), moving = t < 8 || t > 11.4;
      const jerk = fight ? Math.sin((t - 8) * 9) * 0.25 : 0;
      F.person({ x, z, yaw: along(f) + stagger * 0.3, y: Y0 + (moving ? w.bob : 0), legs: moving ? w.legs : [0.3 * Math.sin(t * 6), -0.3 * Math.sin(t * 6)], arms: [moving ? w.arms[0] : 1.2 + jerk, fight ? 2.5 + jerk : 0.75], fore: fight ? [1.6 + jerk, 2.7 + jerk] : [moving ? w.arms[0] : 1.2, 2.3], lean: fight ? -0.2 : 0.05, tilt: stagger * 0.5, ...cs });
      const h = F.handR, hx = h[0] + (fight ? Math.cos(along(f)) * 0.25 : 0), hz = h[2] - (fight ? Math.sin(along(f)) * 0.25 : 0);
      F.umbrella(hx, h[1] + 0.62 + flip * 0.15, hz, h, v.c[4], flip, along(f) + Math.PI / 4 + (fight ? Math.sin(t * 7) * 0.3 : 0));
    },
  },

  // An ice cream cart; a child gets a cone, drops the scoop, howls; a passing dog cleans up.
  iceCream: {
    w: (d, c) => (city(d, "park", "commercial", "residential") && !wet(c) && day(c, 11, 19) && (c.season === "summer" || c.season === "spring") ? 1.4 : 0), trigger: 40,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 2.2, -3, -1.6, r);
      if (a === null) return false;
      v.a = a; v.n = -2.3;
      cast(r, v.c); cast(r, v.c); cast(r, v.c);   // the child, the parent, the dog walker
      v.c.push(pick(r, SCOOPS), pick(r, DOGS), 0.8 + r() * 0.6);
      return true;
    },
    step(v, c, V) {
      if (v.t > 16.5) { const ua = 3.5 + (v.t - 13.5) * 1.0; release(v, 0, V, { a: v.a + ua + 0.4, n: -0.75, dir: 1, ...castAt(v, 0), s: 0.6, speed: 1.0 }); release(v, 1, V, { a: v.a + ua - 0.3, n: -1.15, dir: 1, ...castAt(v, 1), speed: 1.0 }); }
      if (v.t > 17) release(v, 2, V, { a: v.a + 3.9 - (v.t - 14.5) * 1.2 - 1.3, n: -1.0, dir: -1, ...castAt(v, 2), dog: v.c[13] });
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      // The cart and its striped umbrella; the vendor behind it on the kerb side.
      { const [x, z] = P(f, v.a, v.n);
        F.box(x, Y0 + 0.55, z, 1.5, 0.8, 0.85, f.h0, 0, 0xf6f2ec); F.box(x, Y0 + 0.97, z, 1.52, 0.06, 0.87, f.h0, 0, 0xff8fb0);
        for (const k of [-0.6, 0.6]) { const [wx, wz] = P(f, v.a + k, v.n - 0.43); F.box(wx, Y0 + 0.18, wz, 0.34, 0.34, 0.06, f.h0, 0, 0x333333); }
        F.box(x, Y0 + 1.6, z, 0.05, 1.2, 0.05, 0, 0, 0xcccccc);
        for (let i = 0; i < 6; i++) { const ang = f.h0 + i * Math.PI / 3; F.box(x + Math.cos(ang) * 0.42, Y0 + 2.13, z - Math.sin(ang) * 0.42, 0.85, 0.05, 0.5, ang, -0.25, i % 2 ? 0xffffff : 0xff6fa0); }
        const [vx, vz] = P(f, v.a + 1.15, v.n + 0.05), serve = t > 0.5 && t < 2.5 ? 1 : 0;
        F.person({ x: vx, z: vz, yaw: toBldg(f) + 0.5, arms: [0.3 + serve * 1.0, 0.25 + Math.sin(t * 1.2) * 0.1], shirt: 0xffffff, pants: 0x2c3e50, skin: v.c[2], hair: v.c[3], hat: 0xffffff, hatH: 0.12 }); }
      // The scoop on the pavement, licked smaller.
      const lick = ramp(t, 10.5, 14.5);
      if (t > 7.4) { const [sx, sz] = P(f, v.a + 3.9, -0.95); F.box(sx, Y0 + 0.02, sz, 0.18 * (1 - lick * 0.8), 0.04, 0.16 * (1 - lick * 0.8), f.h0, 0, v.c[12]); if (lick < 0.9) F.box(sx + 0.12, Y0 + 0.008, sz, 0.12 * (1 - lick), 0.01, 0.1, f.h0, 0, v.c[12]); }
      // The child and the parent.
      if (!(v.rel & 3)) {
        const kidA = t < 3 ? -0.2 : t < 7 ? -0.2 + (t - 3) * 0.95 : t < 13.5 ? 3.6 : 3.6 + (t - 13.5) * 1.0, moving = (t > 3 && t < 7) || t > 13.5;
        const cry = t > 7.4 && t < 12.5, faceCart = t < 3;
        const kid = castAt(v, 0), par = castAt(v, 1);
        const [kx, kz] = P(f, v.a + kidA + 0.4, faceCart ? -1.45 : -0.75), w = walkSwing(t * 1.4);
        const sob = cry ? Math.sin(t * 9) * 0.2 : 0;
        F.person({ x: kx, z: kz, s: 0.6, yaw: faceCart ? toStreet(f) : along(f), y: Y0 + (moving ? w.bob : 0), legs: moving ? w.legs : [0, 0], arms: cry ? [0.15 + sob, 0.15 - sob] : t < 7.2 && t > 1.6 ? [w.arms[0] * (moving ? 1 : 0), 0.7] : [0, 0], fore: !cry && t < 7.2 && t > 1.6 ? [moving ? w.arms[0] : 0, 2.1] : null, nod: cry ? -0.35 : 0, turn: t > 7.2 && t < 7.8 ? -0.6 : 0, ...kid });
        if (t > 1.6 && t < 7.2) {   // the cone (and the scoop, until it goes)
          const h = F.handR;
          F.box(h[0], h[1] + 0.06, h[2], 0.06, 0.13, 0.06, 0, 0, CONE);
          if (t < 7.0) F.box(h[0], h[1] + 0.16, h[2], 0.1, 0.09, 0.1, 0, 0, v.c[12]);
        } else if (t >= 7.0 && t < 7.4) { const k = (t - 7.0) / 0.4, [sx, sz] = P(f, v.a + 3.9, -0.95); F.box(sx, lerp(Y0 + 0.75, Y0 + 0.03, k * k), sz, 0.1, 0.09, 0.1, k * 4, 0, v.c[12]); }
        else if (cry || t > 12.5) { const h = F.handR; F.box(h[0], h[1] + 0.06, h[2], 0.06, 0.13, 0.06, 0, 0, CONE); }
        // The parent: beside the child; down to comfort them.
        const kneel = ramp(t, 8, 8.6) * (1 - ramp(t, 12.6, 13.2));
        const [px, pz] = P(f, v.a + kidA - 0.3 + kneel * 0.3, faceCart ? -1.3 : lerp(-1.15, -1.05, kneel));
        F.person({ x: px, z: pz, yaw: faceCart ? toStreet(f) : along(f) + kneel * 0.8, y: Y0 + (moving ? w.bob : 0), hip: lerp(0.86, 0.5, kneel), legs: moving ? w.legs : [kneel * 1.5, kneel * 0.2], shins: kneel > 0 ? [-kneel * 0.4, -kneel * 1.5] : null, arms: [kneel * 1.2, 0.05 + kneel * 0.3], lean: kneel * 0.25, ...par });
      }
      // The dog walker coming the other way; the dog to the scoop, then on.
      if (!(v.rel & 4) && t > 6) {
        const wa = t < 10.2 ? v.a + 14 - (t - 6) * 1.2 : t < 14.5 ? v.a + 14 - 4.2 * 1.2 : v.a + 14 - 4.2 * 1.2 - (t - 14.5) * 1.2;
        const moving = t < 10.2 || t > 14.5, [wx, wz] = P(f, wa, -1.0);
        walker(F, f, wa, -1.0, along(f, -1), t * 1.2, castAt(v, 2), moving, { arms: moving ? undefined : [0.5, 0], turn: moving ? 0 : -0.4 });
        const hand = [...F.handL] as V3, S = v.c[14], licking = t > 10.5 && t < 14.5;
        const da = licking ? v.a + 3.9 + 0.3 * S : wa - 1.3, [dx, dz] = P(f, da, licking ? -0.95 : -0.9), dy = along(f, -1);
        F.dog({ x: dx, z: dz, yaw: dy, phase: licking ? 10 : t * 2.2, gait: licking ? 0 : 0.6, color: v.c[13], size: S, belle: v.c[13] === V_BELLE, head: licking ? 0.8 + Math.sin(t * 14) * 0.2 : 0, tail: t * 16 });
        void wx; void wz;
        leash(F, hand, dx + Math.cos(dy) * 0.19 * S, Y0 + 0.4 * S, dz - Math.sin(dy) * 0.19 * S);
      }
    },
    foot: (v) => [v.a - 1.0, v.a + 1.6, -3, -1.6],
  },

  // The truck stopped at the kerb: a parking officer strolls up, writes it a ticket and tucks it
  // on the cab window.
  ticket: {
    w: () => 0, trigger: 0,   // (started by step when the truck is parked)
    place() { return false; },
    done: (v) => v.st[0] === 1,
    step(v, c, V) {
      const p = c.parked;
      v.st[1] = p && Math.hypot(p.cabX - v.st[2], p.cabZ - v.st[3]) < 0.3 ? 1 : 0;   // still there?
      // (The truck gone before they're round the corner: they are gone too, back the way they came,
      // rather than come on and write a ticket for an empty kerb. Only out of sight of the truck
      // where it is now: in view, they come on as before.)
      const back = (12 - v.t) * 1.08;
      if (!v.st[1] && v.t < 12 && back > ptsLen(v.c, 5, 4) - Math.hypot(v.c[7] - v.c[5], v.c[8] - v.c[6])) {
        const [x, z] = alongPts(v.c, 5, 4, back);
        if (!c.eye || outOfSight(graph(), c.eye, x, z)) v.st[0] = 1;   // (on its way again: its cameras riding with it too)
      }
      if (v.t > 24) release(v, 0, V, { a: v.a + v.c[4] * (v.t - 18) * 1.1, n: -1.0, dir: v.c[4] > 0 ? 1 : -1, ...castAt(v, 0), hat: 0x1f2f55 });
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), s = v.c[4], cs = castAt(v, 0);
      if (t > 17.6 && D.st[1]) { const [x, z] = P(f, v.a, -3.32); F.box(x, Y0 + 1.75, z, 0.18, 0.1, 0.012, f.h0, 0.15, 0xfff2a0); }
      if (v.rel & 1) return;
      let body: Body;
      if (t < 12) {
        const w = walkSwing(t * 1.08), [x, z, yaw] = alongPts(v.c, 5, 4, (12 - t) * 1.08);   // (from round the corner: spawnTicket)
        body = { x, z, yaw, y: Y0 + w.bob, legs: w.legs, arms: w.arms, ...cs };
      }
      else if (t < 18.2) {
        const k = vEase(ramp(t, 12, 13)), back = vEase(ramp(t, 17.6, 18.2)), [x, z] = P(f, v.a - s * 0.04, lerp(-1.0, -2.55, k) + back * 0.1);
        const write = t > 13 && t < 17 ? 1 : 0, scrib = Math.sin(t * 11) * 0.12 * write, reach = ramp(t, 17, 17.5) * (1 - back);
        body = { x, z, yaw: lerp(along(f, s), toStreet(f) + (s > 0 ? 0 : Math.PI * 2), k), legs: [0, 0], arms: [0.55 * write + reach * 1.5, 0.75 * write + scrib + reach * 0.3], fore: [1.3 * write + reach * 1.6, 1.6 * write + scrib], foreOut: [-0.35, 0.3], nod: 0.5 * write, ...cs };
      } else { const u = (t - 18.2) * 1.1, k = vEase(ramp(t, 18.2, 19)), [x, z] = P(f, v.a + s * u, lerp(-2.45, -1.0, k)), w = walkSwing(u); body = { x, z, yaw: along(f, s), y: Y0 + w.bob, legs: w.legs, arms: w.arms, ...cs }; }
      F.person({ ...body, hat: 0x1f2f55 });
      if (t > 12.5 && t < 17.6) { const h = F.handL; F.box(h[0], h[1] + 0.04, h[2], 0.1, 0.14, 0.03, body.yaw, 0, 0xf2f2e8); }   // the ticket book
    },
  },

  // A child drawing on the pavement in chalk, a hopscotch growing; then another hops it.
  chalk: {
    w: (d, c) => (city(d, "residential", "park") && !wet(c) && !c.snow && day(c, 9, 19) ? 1.2 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 6, -2.0, -0.2, r);
      if (a === null) return false;
      v.a = a; v.n = -1.05; cast(r, v.c); cast(r, v.c);
      for (let i = 0; i < 6; i++) v.c.push(pick(r, vic(c) ? VIC_CHALK : CHALK));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), done = ramp(t, 2, 20);
      // Hopscotch: 1, 2, 3-4, 5, 6-7, 8 along a, then a sun beside it; drawn stroke by stroke.
      const cells: [number, number][] = [[0, 0], [0.55, 0], [1.1, -0.28], [1.1, 0.28], [1.65, 0], [2.2, -0.28], [2.2, 0.28], [2.75, 0]];
      const strokes = Math.floor(done * (cells.length * 4 + 12));
      let k = 0;
      const line = (a: number, n: number, la: number, ln: number, col: number) => { if (k++ >= strokes) return; const [x, z] = P(f, a, n); F.box(x, Y0 + 0.008, z, la, 0.006, ln, f.h0, 0, col); };
      for (const [ca, cn] of cells) {
        const a = v.a - 1.4 + ca, n = v.n + cn, col = v.c[8];
        line(a - 0.25, n, 0.03, 0.5, col); line(a + 0.25, n, 0.03, 0.5, col); line(a, n - 0.25, 0.5, 0.03, col); line(a, n + 0.25, 0.5, 0.03, col);
      }
      for (let i = 0; i < 10; i++) { const th = i / 10 * Math.PI * 2, [x, z] = P(f, v.a + 2.4 + Math.cos(th) * 0.38, v.n - 0.4 + Math.sin(th) * 0.38); if (k++ < strokes) F.box(x, Y0 + 0.008, z, 0.06, 0.006, 0.22, f.h0 - th, 0, v.c[9]); }
      if (k++ < strokes) { const [x, z] = P(f, v.a + 2.4, v.n - 0.4); F.box(x, Y0 + 0.008, z, 0.3, 0.006, 0.3, f.h0 + 0.4, 0, v.c[9]); }
      // The artist, kneeling, the chalk going.
      const at = Math.min(cells.length - 1, Math.floor(done * cells.length)), ka = done < 1 ? v.a - 1.4 + cells[at][0] : v.a + 2.4;
      const [kx, kz] = P(f, ka, v.n + 0.55), sc = Math.sin(t * 6) * 0.2;
      F.person({ x: kx, z: kz, s: 0.6, yaw: toStreet(f), hip: 0.3, legs: [0.1, 0.1], shins: [-1.5, -1.5], lean: 0.75, arms: [1.3 + sc, 0.6], nod: 0.6, ...castAt(v, 0) });
      F.box(F.handL[0], F.handL[1] - 0.02, F.handL[2], 0.03, 0.05, 0.03, 0, 0, v.c[8 + (Math.floor(t / 6) % 3)]);
      // The hopper: waiting, then hopping the squares and back.
      const ht = t - 20, cyc = ht > 0 ? ht % 9 : -1, cs = castAt(v, 1);
      if (cyc < 0 || cyc > 6.5) { const [x, z] = P(f, v.a - 2.2, v.n - 0.3); F.person({ x, z, s: 0.62, yaw: along(f), arms: [0.2, -0.1], turn: Math.sin(t * 0.4) * 0.5, ...cs }); }
      else {
        const hop = cyc / 0.75, i = Math.min(cells.length - 1, Math.floor(hop)), fr = hop - Math.floor(hop), back = cyc > 6;
        const ci = back ? 0 : i, cn = cells[ci][1] === 0 ? 0 : 0, a0 = v.a - 1.4 + (i > 0 ? cells[i - 1][0] : -0.8), a1 = v.a - 1.4 + cells[ci][0];
        const a = back ? lerp(v.a - 1.4 + 2.75, v.a - 2.2, (cyc - 6) / 0.5) : lerp(a0, a1, fr), y = Math.sin(fr * Math.PI) * 0.25, [x, z] = P(f, a, v.n + cn);
        const two = cells[ci][1] !== 0;
        F.person({ x, z, s: 0.62, yaw: along(f, back ? -1 : 1), y: Y0 + y, legs: two ? [0, 0] : [0, 0.9], shins: two ? null : [0, -0.6], legOut: two ? [0.25, 0.25] : [0, 0], arms: [0.6, 0.6], armOut: [0.5, 0.5], ...cs });
      }
    },
    foot: (v) => [v.a - 2.6, v.a + 3.0, -1.9, -0.2],
  },

  // A window-washing cradle on a tower: two in hard hats wiping as it inches down, then up again.
  washers: {
    w: (d, c) => (d === "downtown" && !wet(c) && day(c, 8, 17) && c.w.storm < 0.5 ? 1.3 : 0), trigger: 0,
    place(v, c, r, V) {
      if (c.plan.downtownHeight(v.bx, v.bz) < 0.4) return false;   // towers, not a plaza's edge
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 4, -0.8, 0, r, sp.a0 + 6, sp.a1 - 6);
      if (a === null) return false;
      v.a = a; v.n = 0; cast(r, v.c); cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      // The wall: a tower's face across the pavement (or a plaza), near the spot or round the block.
      const B = graph().block(v.bx, v.bz)!, nf = B.sides.length;
      let f = frameOf(v.bx, v.bz, v.side, v.a), A = v.a, wallN = 99, top = 0;
      search: for (let k = 0; k < nf; k++) {
        const fc = B.sides[(v.side + k) % nf], sp = faceSpan(graph(), fc);
        for (const da of [0, 5, -5, 10, -10, 15, -15]) {
          const a = k === 0 ? v.a + da : sp.mid + da;
          if (a < sp.a0 + 5 || a > sp.a1 - 5) continue;
          const ff = frameOfFace(fc, a);
          // (Across open ground, a plaza, to the first thing that stands: a tower, or give up.)
          for (let n = -0.5; n <= 34; n += 0.5) {
            let hmin = Infinity, hmax = 0;
            for (const d2 of [-1.4, 0, 1.4]) { const [x, z] = P(ff, a + d2, n + 0.25), h = OCCLUSION.heightAt(x, z); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
            if (hmin > 11) { f = ff; A = a; wallN = n; top = hmin; break search; }
            if (n > 0.5 && hmax > 2.5) break;
          }
        }
      }
      if (wallN > 50) return;
      washSeen[2] = v.side; washSeen[3] = A; washSeen[4] = f.h0;
      const lo = 4.5, hi = top - 2.5, span = hi - lo, down = span / 0.12, upT = span / 0.5, cyc = (t + Math.max(0, hi - 12) / 0.12) % (down + upT + 20);
      const y = cyc < down ? hi - cyc * 0.12 : cyc < down + 10 ? lo : cyc < down + 10 + upT ? lo + (cyc - down - 10) * 0.5 : hi;
      const yaw = toBldg(f), wn = wallN - 0.7;
      washSeen[0] = wn; washSeen[1] = y; [washPt[0], washPt[1]] = P(f, A, wn); washF[0] = f.fx; washF[1] = f.fz; washF[2] = -f.rx; washF[3] = -f.rz;
      { const [x, z] = P(f, A, wn); F.box(x, y, z, 3.4, 0.1, 0.7, f.h0, 0, 0x9aa0a6); F.box(x, y + 0.55, z - 0, 3.4, 0.05, 0.7, f.h0, 0, 0xb8bcc0);
        for (const k of [-1.65, 1.65]) { const [px, pz] = P(f, A + k, wn); F.box(px, y + 0.28, pz, 0.05, 0.55, 0.7, f.h0, 0, 0xb8bcc0); }
        const [ox, oz] = P(f, A, wn - 0.33); F.box(ox, y + 0.28, oz, 3.4, 0.05, 0.03, f.h0, 0, 0xb8bcc0); }
      for (const k of [-1.5, 1.5]) {   // cables up to the davits on the roof
        const [px, pz] = P(f, A + k, wn), [rx, rz] = P(f, A + k, wallN - 0.6);
        F.seg(px, y + 0.55, pz, rx, top + 1.2, rz, 0.025, 0x333333);
        const [dx, dz] = P(f, A + k, wallN + 0.4); F.seg(dx, top, dz, rx, top + 1.25, rz, 0.08, 0x6a6e72);
      }
      for (let i = 0; i < 2; i++) {
        const k = i ? 0.75 : -0.75, wipe = t * (1.6 + i * 0.3) + i * 2, [x, z] = P(f, A + k, wn + 0.08);
        F.person({ x, z, yaw, y: y + 0.05, arms: [1.6 + Math.sin(wipe) * 0.4, 0.4], armOut: [0.25 + Math.cos(wipe) * 0.3, 0.1], ...castAt(v, i), shirt: HIVIS, hat: HARDHAT });
        const h = F.handL; F.box(h[0], h[1], h[2], 0.06, 0.04, 0.3, f.h0, 0, 0x2a2a2a);
        const b = P(f, A + k * 1.5, wn - 0.15); F.box(b[0], y + 0.17, b[1], 0.22, 0.22, 0.22, 0, 0, 0xd8402a);   // bucket
      }
    },
  },

  // A food truck parked just inside a park, its hatch open; a queue on the pavement, longer
  // at lunch, shuffling up as each customer gets their food and goes.
  foodTruck: {
    w: (d, c) => (d === "park" && !c.snow && !c.plan.style.storybook && !c.plan.style.victorian && day(c, 10, 20) && c.w.storm < 0.5 ? 2.2 : 0), trigger: 0,   // (it is not in the storybook city nor the Victorian, which have their own vehicles only)
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 7, -1.2, 3.4, r, sp.a0 + 3, sp.mid - 4) ?? freeSpot(V, c, v.bx, v.bz, v.side, 7, -1.2, 3.4, r, sp.mid + 4, sp.a1 - 3);
      if (a === null) return false;
      v.a = a; v.n = 1.7;
      v.c.push(pick(r, [0x16a085, 0xe67e22, 0xc0392b, 0x2e86c1, 0xf1c40f, 0x8e44ad]), c.hour >= 11.5 && c.hour < 13.8 ? 6 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3), r() < 0.5 ? 1 : -1, 0);
      cast(r, v.c);   // the cook
      return true;
    },
    step(v, c, V) {
      const k = Math.floor(v.t / 12);
      if (k > 0 && !(v.st[1] >= k)) {   // the one just served walks off along the pavement
        v.st[1] = k; v.rel = 0;
        const cs = extra(v, k - 1), s = -v.c[2] as 1 | -1;
        adoptK(V, { bx: v.bx, bz: v.bz, side: v.side, a: v.a + 1.4 + s * 0.5, n: -0.75, dir: s, ...cs, speed: 1.15 });
      }
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), col = v.c[0], L = v.c[1], s = v.c[2];
      const [x, z] = P(f, v.a, v.n);
      // Body, cab, wheels, the hatch and its awning, a menu board, the cook in the window.
      F.box(x, 0.95 + Y0 + 0.35, z, 5.0, 2.3, 2.2, f.h0, 0, col);
      { const [cx, cz] = P(f, v.a - s * 3.2, v.n); F.box(cx, Y0 + 1.15, cz, 1.4, 1.9, 2.1, f.h0, 0, col); const [wx, wz] = P(f, v.a - s * 3.92, v.n); F.box(wx, Y0 + 1.6, wz, 0.04, 0.6, 1.8, f.h0, 0, 0x22303a); }
      for (const ka of [-3.0, 1.6]) for (const kn of [-1.0, 1.0]) { const [wx, wz] = P(f, v.a + s * ka, v.n + kn); F.box(wx, Y0 + 0.38, wz, 0.75, 0.75, 0.3, f.h0, 0, 0x1a1a1a); }
      const [hx, hz] = P(f, v.a + s * 0.5, v.n - 1.12); F.box(hx, Y0 + 1.75, hz, 2.4, 0.95, 0.04, f.h0, 0, 0x2a1e14);
      if (D.night) F.glow(hx, Y0 + 1.75, hz + 0, 2.2, 0.8, 0.03, f.h0, 0xffd890);
      const [ax, az] = P(f, v.a + s * 0.5, v.n - 1.55); F.box(ax, Y0 + 2.35, az, 2.6, 0.06, 0.95, f.h0, 0, 0xffffff, 0); F.box(ax, Y0 + 2.365, az, 2.6, 0.04, 0.35, f.h0, 0, 0xc0392b);   // (its stripe just over the awning's top: shared planes flicker)
      const [sx, sz] = P(f, v.a + s * 0.5, v.n - 1.3); F.box(sx, Y0 + 1.25, sz, 2.4, 0.06, 0.4, f.h0, 0, 0xb8bcc0);
      const [mx, mz] = P(f, v.a + s * 2.0, v.n - 1.13); F.box(mx, Y0 + 1.75, mz, 0.6, 0.8, 0.02, f.h0, 0, 0x1a1a1a); for (let i = 0; i < 4; i++) F.box(mx, Y0 + 2.0 - i * 0.16, mz - 0, 0.44, 0.03, 0.025, f.h0, 0, 0xf4f0d8);
      { const [px, pz] = P(f, v.a + s * (0.5 + Math.sin(t * 0.7) * 0.6), v.n - 1.05), cook = castAt(v, 1), y = Y0 + 1.4;
        F.box(px, y + 0.25, pz, 0.36, 0.5, 0.2, toStreet(f), 0, 0xffffff); F.box(px, y + 0.62, pz, 0.21, 0.24, 0.2, toStreet(f), 0, cook.skin); F.box(px, y + 0.78, pz, 0.23, 0.1, 0.22, toStreet(f), 0, 0xffffff); }
      // The queue: position 0 at the hatch, the rest lined up along the pavement.
      const k = Math.floor(t / 12), ph = t - k * 12, shuffle = vEase(ramp(ph, 0.5, 2.5));
      const slotA = (i: number) => (i === 0 ? v.a + s * 0.5 : v.a + s * 0.5 - s * (0.4 + i * 0.75)), slotN = (i: number) => (i === 0 ? -0.45 : -0.85);
      for (let j = 0; j < L + 1; j++) {
        const id = k + j, i = j, from = i + 1, sh = shuffle;
        // (The newcomer joins behind the last in the queue, and at the next shuffle everyone moves
        // up a place together: it walked up to the last one's own place, and the two stood in each
        // other.)
        if (j === L) {   // the newcomer walking up to the back
          const arrive = ramp(ph, 0, 10), aa = lerp(slotA(L) - s * 14, slotA(L), arrive), moving = arrive < 1;
          walker(F, f, aa, slotN(L), along(f, s), ph * 1.2, extra(v, id), moving);
          continue;
        }
        const a = lerp(slotA(from), slotA(i), sh), n = lerp(slotN(from), slotN(i), sh), moving = sh > 0 && sh < 1;
        const facing = i === 0 && sh > 0.9 ? toBldg(f) : along(f, s), waiting = !moving;
        walker(F, f, a, n, facing, t * 1.2 + j, extra(v, id), moving, waiting ? { turn: Math.sin(t * 0.3 + id) * 0.4, arms: [0.05, i === 0 && ph > 8 ? 1.1 : -0.05] } : {});
        if (i === 0 && ph > 9) { const h = F.handR; F.box(h[0], h[1], h[2], 0.2, 0.08, 0.14, facing, 0, 0xf4e8d0); }
      }
    },
    foot: (v) => [Math.min(v.a + v.c[2] * 1.2, v.a - v.c[2] * (0.4 + v.c[1] * 0.75 + 0.5)), Math.max(v.a + v.c[2] * 1.2, v.a - v.c[2] * (0.4 + v.c[1] * 0.75 + 0.5)), -1.2, -0.2],
  },

  // A bike courier with a big insulated bag, splitting the lanes, braking for whatever's in the
  // way, and through on the amber (and the first blink of red).
  courier: {
    w: (d, c) => (d !== "industrial" && !c.plan.style.victorian && c.hour >= 7 && c.hour < 23 && !c.snow ? 1.3 : 0), trigger: 0,   // (not in the Victorian city: the courier's bike is modern)
    place(v, c, r) {
      // A street heading past the truck: from the node nearest it, two or three streets back along
      // one of its arms (straight on through the nodes between), pointed its way. (Any nearer, it
      // would be in view as it is set down.)
      const G = c.plan.graph, N = nearestNode(G, c.focus.x, c.focus.z);
      if (!N) return false;
      const arm = N.arms[Math.floor(r() * N.arms.length)], back = 2 + Math.floor(r() * 2);
      let e = arm.street * 2 + arm.end;   // (away from N: the courier comes the other way)
      for (let k = 1; k < back && e >= 0; k++) e = G.faceAcross(e);
      if (e < 0) return false;
      const d = e ^ 1, st = G.streets[d >> 1];
      if (!st.inCity || !G.streets[arm.street].inCity) return false;
      if (st.tags.freeway || freewayGrid(c.plan, d >> 1)) return false;
      const s = G.faceA0(d), p = G.facePt(d, s, -st.half, _ga);
      v.st = [0, p.x, p.z, p.h, 5, d, 0, 0, s]; v.pst = v.st.slice();   // [_, x, z, h, v, dedge, -, metres ridden (wheels, cranks), s along]
      v.c.push(pick(r, [0x27ae60, 0xff5722, 0xf1c40f, 0x00bcd4]), pick(r, PANTS), pick(r, SKINS), pick(r, HAIRS), pick(r, [0x2ecc71, 0xff7a1a, 0xe91e63, 0x1abc9c]));
      return true;
    },
    step(v, c) {
      const S = v.st, G = c.plan.graph;
      let d = S[5], s = S[8], sp = S[4];
      // Anything just ahead in its line: brake.
      const fx = Math.cos(S[3]), fz = -Math.sin(S[3]), x = S[1], z = S[2];
      let gap = Infinity;
      const scan = (o: { x: number; z: number; r?: number }) => { const dx = o.x - x, dz = o.z - z, al = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx); if (al > 0 && al < 12 && lat < (o.r ?? 0.4) + 0.75) gap = Math.min(gap, al - (o.r ?? 0.4)); };
      for (const o of c.truck) scan(o); for (const o of c.cars) scan(o); for (const p of c.peds) scan(p);
      // The light at the next node, for its approach.
      const N = G.nodes[G.dedgeTo(d)], phase = N.phaseOf[G.armIndexIn(d)], stopAt = G.faceA1(d) - 2.5;
      if (s < stopAt + 0.5) {
        const sig = signalState(N, phase, c.simTime, c.plan.seed, c.prs);
        const justRed = sig === "red" && signalState(N, phase, c.simTime - 0.5, c.plan.seed, c.prs) !== "red";
        if (!(sig === "green" || sig === "yellow" || justRed)) gap = Math.min(gap, stopAt - s);
      }
      const want = Math.max(0, Math.min(6.5, (gap - 1.5) * 1.6));
      sp += Math.max(-6 * SIM_DT, Math.min(2.5 * SIM_DT, want - sp));
      s += sp * SIM_DT; S[7] += sp * SIM_DT;
      // On through the node, straight on; at the edge of town (no street on, or not the city's):
      // gone (far off).
      if (s >= G.faceLen(d)) {
        const e = G.faceAcross(d);
        if (e < 0 || !G.streets[e >> 1].inCity) { S[0] = 1; S[4] = sp; S[8] = s; return; }
        s -= G.faceLen(d); d = e;
      }
      const off = 2.9 + Math.sin(v.t * 0.8) * 0.15;   // right of travel, between the lanes
      const p = G.facePt(d, s, -G.streets[d >> 1].half + off, _ga);
      S[1] = p.x; S[2] = p.z; S[3] += angleDiff(p.h - S[3]);   // (unwrapped: blended smoothly)
      S[4] = sp; S[5] = d; S[8] = s;
    },
    draw(v, F, t, D) {
      const S = D.st, x = S[1], z = S[2], h = S[3], fx = Math.cos(h), fz = -Math.sin(h);
      const cs = { shirt: v.c[0], pants: v.c[1], skin: v.c[2], hair: v.c[3] };
      bicycle(F, x, z, h, S[7], BIKE_FRAMES[v.c[4] % BIKE_FRAMES.length]);
      // The rider: on the saddle, feet on the pedals, hands on the grips (figure.ts limbs: thigh
      // 0.45, shin 0.43; upper arm 0.32, forearm 0.29; hips 0.1 either side, shoulders 0.25, 0.58
      // up the torso). Coming to a stop, off the saddle's nose with the right foot down.
      const stop = Math.max(0, Math.min(1, (0.9 - S[4]) / 0.7)), lean = 0.62 - stop * 0.2;
      const ha = BIKE_SADDLE[0] + 0.03 + stop * 0.1, hy = BIKE_SADDLE[1] + 0.03 - stop * 0.04;
      const legs: [number, number] = [0, 0], shins: [number, number] = [0, 0];
      for (const [i, k] of [[0, -1], [1, 1]] as const) {
        let [pa, py] = bikePedal(S[7], k);
        if (k > 0) { pa += (0.02 - pa) * stop; py += (0.03 - py) * stop; }
        [legs[i], shins[i]] = reach(ha, hy, pa, py + 0.04, 0.45, 0.43, 1);
      }
      const sa = ha + Math.sin(lean) * 0.58, sy = hy + Math.cos(lean) * 0.58;
      const [arm, fore] = reach(sa, sy, BIKE_GRIP[0], BIKE_GRIP[1] + 0.03, 0.32, 0.29, -1);
      F.person({ x: x + fx * ha, z: z + fz * ha, yaw: h, y: hy - 0.86, hip: 0.86, lean, legs, shins, legOut: [0, stop * 0.22], arms: [arm, arm], fore: [fore, fore], ...cs, hat: 0x222222, hatH: 0.08, nod: -0.25 });
      // The insulated bag on its back, square to the torso, its straps over the shoulders.
      const bx = -Math.cos(lean), by = Math.sin(lean), ux = Math.sin(lean), uy = Math.cos(lean);
      const pa = ha + ux * 0.36 + bx * 0.32, py = hy + uy * 0.36 + by * 0.32;
      F.box(x + fx * pa, py, z + fz * pa, 0.38, 0.44, 0.42, h, -lean, v.c[4]);
      F.box(x + fx * (pa + bx * 0.192), py + by * 0.192, z + fz * (pa + bx * 0.192), 0.01, 0.12, 0.3, h, -lean, 0xf4f4f4);   // (the brand panel)
      for (const k of [-1, 1]) {
        const rx = Math.sin(h) * k * 0.13, rz = Math.cos(h) * k * 0.13;
        const top = [ha + ux * 0.6 + bx * 0.13, hy + uy * 0.6 + by * 0.13], mid = [ha + ux * 0.62 - bx * 0.13, hy + uy * 0.62 - by * 0.13], low = [ha + ux * 0.25 - bx * 0.13, hy + uy * 0.25 - by * 0.13];
        F.seg(x + fx * top[0] + rx, top[1], z + fz * top[0] + rz, x + fx * mid[0] + rx, mid[1], z + fz * mid[0] + rz, 0.05, 0x222222);
        F.seg(x + fx * mid[0] + rx, mid[1], z + fz * mid[0] + rz, x + fx * low[0] + rx, low[1], z + fz * low[0] + rz, 0.05, 0x222222);
      }
    },
    done: (v) => v.st[0] === 1,
  },

  // A couch stuck in a doorway: one mover heaving at the end, twisting and tilting it; a friend
  // on the pavement waving directions; boxes waiting.
  couch: {
    w: (d, c) => (city(d, "residential", "commercial") && !wet(c) && day(c, 8, 18) ? 1.1 : 0), trigger: 0,
    place(v, c, r, V) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const door = kerbDoors(c.plan, v.bx, v.bz)[v.side];
      const sp = spanOf(v.bx, v.bz, v.side);
      if (!door || door.y !== undefined || door.a < sp.a0 + 5 || door.a > sp.a1 - 5 || V.clashes(v.bx, v.bz, v.side, door.a - 3, door.a + 3, -2.5, 0)) return false;
      v.a = door.a; v.n = doorN(v, door.n); cast(r, v.c); cast(r, v.c);
      v.c.push(pick(r, [0xc89a2a, 0x2a7a7a, 0x7a4a2a, 0x8a2a3a, 0x4a5a8a]), door.half, door.h, door.frame);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), col = v.c[8], half = v.c[9], dh = v.c[10];
      // (The door frame from the sill up, not down into the step: shared planes flicker.)
      { const [x, z] = P(f, v.a, v.n - 0.02); F.box(x, Y0 + (dh + 0.08) / 2, z, 2 * half + 0.16, dh + 0.08, 0.04, f.h0, 0, v.c[11]); F.box(x, Y0 + dh / 2, z - 0, 2 * half, dh, 0.05, f.h0, 0, 0x1a1410); }
      // The couch: half in, swinging and tipping as they try every angle.
      const cyc = t % 14, tw = Math.sin(cyc / 14 * Math.PI * 2) * 0.35, tip = Math.max(0, Math.sin(cyc / 14 * Math.PI * 4)) * 0.55;
      const push = Math.sin(cyc / 14 * Math.PI * 2 + 1) * 0.15, outN = v.n - 0.75 + push, yaw = toBldg(f) + tw;
      const [cx, cz] = P(f, v.a, outN);
      F.box(cx, Y0 + 0.5 + tip * 0.3, cz, 2.0, 0.45, 0.85, yaw, tip, col);
      F.box(cx - Math.sin(yaw) * 0.35, Y0 + 0.85 + tip * 0.3, cz - Math.cos(yaw) * 0.35, 2.0, 0.4, 0.18, yaw, tip, col);
      F.box(cx, Y0 + 0.18, cz, 1.9, 0.25, 0.8, yaw, tip * 0.9, 0x3a2a1a);
      // The mover at the outer end, heaving.
      const ex = cx - Math.cos(yaw) * 1.15, ez = cz + Math.sin(yaw) * 1.15, heave = Math.sin(t * 2.2) * 0.1;
      F.person({ x: ex, z: ez, yaw, lean: 0.35 + heave, legs: [0.35, -0.25], arms: [1.0 + tip, 1.0 + tip], armOut: [0.25, 0.25], ...castAt(v, 0) });
      // The friend, directing.
      const [gx, gz] = P(f, v.a + 2.2, v.n - 1.9), wave = Math.sin(t * 3.3);
      F.person({ x: gx, z: gz, yaw: toBldg(f) + 0.5, arms: [1.6 + wave * 0.6, 1.4 - wave * 0.5], armOut: [0.6, 0.4 + wave * 0.3], fore: [2.2 + wave, 1.0 - wave * 0.6], turn: wave * 0.15, ...castAt(v, 1) });
      // Boxes, a lamp, a plant.
      const bx = (a: number, n: number, y: number, s: number, r2: number) => { const [x, z] = P(f, v.a + a, v.n + n); F.box(x, Y0 + y, z, s, s * 0.8, s * 0.9, f.h0 + r2, 0, 0xc89a5a); F.box(x, Y0 + y + s * 0.4, z, s * 0.9, 0.01, 0.06, f.h0 + r2, 0, 0x8a6a3a); };
      bx(-2.0, -0.55, 0.22, 0.55, 0.1); bx(-2.0, -0.55, 0.66, 0.45, -0.15); bx(-2.7, -0.7, 0.22, 0.55, 0.3);
      { const [x, z] = P(f, v.a - 3.3, v.n - 0.5); F.box(x, Y0 + 0.75, z, 0.04, 1.5, 0.04, 0, 0, 0x9aa0a6); F.box(x, Y0 + 1.55, z, 0.35, 0.25, 0.35, 0, 0, 0xf4e8c8);
        const [px, pz] = P(f, v.a - 1.6, v.n - 1.2); F.box(px, Y0 + 0.17, pz, 0.3, 0.34, 0.3, 0, 0, 0xb8603a); F.box(px, Y0 + 0.6, pz, 0.5, 0.6, 0.5, 0.6, 0, 0x2e7d4f); }
    },
    foot: (v) => [v.a - 3.6, v.a + 2.8, -2.3, 0],
  },

  // An open utility hatch in the pavement, coned off: a worker's head pops up, looks about,
  // ducks down again; steam drifts out; a mate stands by with a torch.
  hatch: {
    w: (d, c) => (city(d, "downtown", "commercial", "residential") && day(c, 8, 17) && c.w.storm < 0.5 ? 0.9 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3, -3, -0.9, r);
      if (a === null) return false;
      v.a = a; v.n = -1.95; cast(r, v.c); cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      { const [x, z] = P(f, v.a, v.n); F.box(x, Y0 + 0.004, z, 1.0, 0.012, 0.75, f.h0, 0, 0x0a0a0a);
        const [lx, lz] = P(f, v.a + 0.62, v.n); F.box(lx, Y0 + 0.36, lz, 0.06, 0.75, 0.75, f.h0, 0.25, 0x5a5c5e); }
      for (const [ca, cn] of [[-1.1, -2.75], [1.1, -2.75], [-1.1, -1.1], [1.1, -1.1]] as const) {
        const [x, z] = P(f, v.a + ca, cn); F.box(x, Y0 + 0.02, z, 0.32, 0.04, 0.32, 0, 0, 0x1a1a1a); F.box(x, Y0 + 0.24, z, 0.2, 0.42, 0.2, 0, 0, CONE_ORANGE); F.box(x, Y0 + 0.3, z, 0.21, 0.07, 0.21, 0, 0, 0xffffff); F.box(x, Y0 + 0.49, z, 0.1, 0.1, 0.1, 0, 0, CONE_ORANGE);
      }
      { const [x, z] = P(f, v.a, -1.1); F.box(x, Y0 + 0.8, z, 1.8, 0.2, 0.05, f.h0, 0, 0xff5a1a); F.box(x, Y0 + 0.8, z, 0.6, 0.21, 0.055, f.h0, 0, 0xffffff); }
      // The head and shoulders in the hole (the rest is under the pavement).
      const cyc = t % 16, up = vEase(ramp(cyc, 1, 2)) * (1 - vEase(ramp(cyc, 11, 12))), [x, z] = P(f, v.a - 0.15, v.n);
      F.person({ x, z, yaw: toStreet(f) + Math.sin(cyc * 0.9) * 0.4 * up, y: Y0 - 1.7 + up * 0.68, arms: [0.6 * up, 1.4 * up], fore: [0.6 * up, 2.4 * up], turn: Math.sin(cyc * 1.3) * 0.8 * up, ...castAt(v, 0), shirt: HIVIS, hat: HARDHAT });
      const [mx, mz] = P(f, v.a + 1.6, -1.55);
      F.person({ x: mx, z: mz, yaw: toStreet(f) + 1.1, lean: 0.3, nod: 0.5, arms: [1.0, 0.1], ...castAt(v, 1), shirt: HIVIS, hat: 0xffffff });
      F.box(F.handL[0], F.handL[1], F.handL[2], 0.08, 0.08, 0.2, toStreet(f) + 1.1, 0, 0x2a2a2a);
      // Steam, rising and spreading.
      for (let i = 0; i < 6; i++) { const k = ((t * 0.3 + i / 6) % 1), [sx, sz] = P(f, v.a + Math.sin(i * 2.1 + t * 0.4) * 0.35 * k, v.n + 0.15 * Math.cos(i + t * 0.3)); const s = (0.18 + k * 0.22) * (1 - k * k); if (k < 0.9) F.box(sx, Y0 + 0.15 + k * 1.8, sz, s, s * 0.6, s, i + t * 0.2, 0, 0xdde2e8); }
    },
    foot: (v) => [v.a - 1.4, v.a + 2.0, -3, -0.85],
  },

  // A crossing guard at the corner before and after school: the children gather, she walks out
  // with her sign up when the light allows, they hurry across, she follows them back.
  guard: {
    w: (d, c) => (city(d, "residential", "commercial") && ((c.hour >= 7.4 && c.hour < 8.9) || (c.hour >= 14.6 && c.hour < 15.9)) ? 4 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side);
      if (!crossing(G, f, true)) return false;   // (the edge of town: nowhere to cross to)
      v.a = G.faceA1(f) - 0.4; v.n = -2.3; cast(r, v.c);
      v.st = [0, 0, 0]; v.pst = [0, 0, 0];   // [phase 0 gather, 1 crossing; phase start t, group number]
      return true;
    },
    step(v, c, V) {
      const S = v.st, ph = S[0], since = v.t - S[1];
      const G = c.plan.graph, fc = sideFace(G, v.bx, v.bz, v.side);
      if (ph === 0) {
        const { node, phase } = crossSignal(G, fc, true);
        const green = signalState(node, phase, c.simTime, c.plan.seed, c.prs) === "green" && signalGreenLeft(node, phase, c.simTime, c.plan.seed, c.prs) > 8.5;
        const f = frameOf(v.bx, v.bz, v.side, v.a), [cx, cz] = P(f, G.faceLen(fc), 1.7);
        const clear = c.truck.every((o) => Math.hypot(o.x - cx, o.z - cz) > o.r + 10);
        if (since > 12 && green && clear) { S[0] = 1; S[1] = v.t; }
      } else if (since > 14) {
        // Across: the children walk on along the next block (in the crosswalk's frame, as the crowd does).
        const g = S[2], cr = crossing(G, fc, true);
        if (cr) {
          const to = faceRef(G, cr.to), a0 = G.faceA0(cr.to);
          for (let i = 0; i < guardKids(v, g); i++) {
            const cs = extra(v, g * 10 + i);
            adoptK(V, { ...to, a: a0 + 2 + i * 0.7, n: -0.75 - (i % 2) * 0.4, dir: 1, ...cs, s: 0.58 + (i % 3) * 0.04, speed: 1.3 });
          }
        }
        S[0] = 0; S[1] = v.t; S[2] = g + 1;
      }
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), S = D.st, ph = S[0], since = t - S[1], g = S[2];
      const G = graph(), fc = f.f, A1 = G.faceA1(fc), cr = guardCross(G, fc);
      const kids = guardKids(v, g), crossA = cr[0], crossN = cr[1], mid = (A1 + crossA) / 2;
      // The guard: at the kerb; out to the middle of the crosswalk, sign up; back.
      let ga: number, gn: number, up = 0, moving = false;
      if (ph === 0) { ga = A1 - 0.7; gn = -2.5; }
      else { const out = vEase(ramp(since, 0, 2.2)), back = vEase(ramp(since, 11.5, 14)); ga = lerp(A1 - 0.7, mid, out * (1 - back)); gn = lerp(-2.5, 3.0, out * (1 - back)); up = ramp(since, 1.5, 2.2) * (1 - ramp(since, 11, 11.5)); moving = (since < 2.2) || (since > 11.5 && since < 14); }
      const [gx, gz] = P(f, ga, gn), w = walkSwing(t * 1.2);
      F.person({ x: gx, z: gz, yaw: up > 0.5 ? toStreet(f) : ph === 1 && since > 11.5 ? along(f, -1) : along(f), y: (gn > -0.1 ? 0.02 : Y0) + (moving ? w.bob : 0), legs: moving ? w.legs : [0, 0], arms: [moving ? w.arms[0] : 0.1, lerp(0.3, 2.9, up)], armOut: [0, 0.2], shirt: 0xd8f020, pants: 0x1f2a44, skin: v.c[2], hair: v.c[3], hat: 0xffffff });
      { const h = F.handR; F.seg(h[0], h[1] - 0.1, h[2], h[0], h[1] + 0.85, h[2], 0.04, 0xcccccc); F.box(h[0], h[1] + 1.05, h[2], 0.4, 0.4, 0.04, toStreet(f) + Math.PI / 2, 0, 0xd0202a); F.box(h[0], h[1] + 1.05, h[2], 0.42, 0.12, 0.03, toStreet(f) + Math.PI / 2, 0, 0xffffff); F.box(h[0], h[1] + 1.05, h[2], 0.3, 0.42, 0.045, toStreet(f) + Math.PI / 2, 0, 0xd0202a); }
      // The children: arriving along the pavement and waiting; then across in a line.
      for (let i = 0; i < kids; i++) {
        const cs = extra(v, g * 10 + i), s = 0.58 + (i % 3) * 0.04, waitA = A1 - 2.2 - i * 0.75, waitN = -1.2 - (i % 2) * 0.55;
        let a: number, n: number, mv = false, yaw = along(f);
        if (ph === 0) { const arr = ramp(since, i * 1.6, i * 1.6 + 8); a = lerp(waitA - 12, waitA, arr); n = waitN; mv = arr > 0 && arr < 1; if (arr <= 0) continue; }
        else { const go = Math.max(0, since - 2.4 - i * 0.55) * 1.8, path = (crossA - waitA); a = waitA + Math.min(go, path + 1.5); n = go < 2 ? lerp(waitN, 1.7, vEase(go / 2)) : go > path - 1 ? lerp(1.7, crossN - 0.05, ramp(go, path - 1, path + 1)) : 1.7; mv = go > 0 && go < path + 1.5; }
        const [x, z] = P(f, a, n), ww = walkSwing(t * 1.6 + i);
        F.person({ x, z, s, yaw, y: (a > A1 + 0.4 && a < crossA - 0.2 ? 0.02 : Y0) + (mv ? ww.bob : 0), legs: mv ? ww.legs : [0, 0], arms: mv ? ww.arms : [0.1, -0.1], turn: mv ? 0 : Math.sin(t * 0.8 + i) * 0.6, ...cs });
        F.box(x - Math.cos(yaw) * 0.16 * s, Y0 + 1.15 * s + (mv ? ww.bob : 0), z + Math.sin(yaw) * 0.16 * s, 0.14, 0.32 * s, 0.3 * s, yaw, 0, pick(mulberry32(v.seed + i + g * 7), [0xd0202a, 0x2e86c1, 0xf1c40f, 0x8e44ad, 0x27ae60]));   // backpack
      }
    },
    foot: (v) => [v.a - 6, v.a + 0.8, -2.0, -0.9],
  },

  // The morning coffee queue out of a café's door; each comes out again with a cup.
  coffee: {
    w: (d, c) => (city(d, "commercial", "downtown") && c.hour >= 6.5 && c.hour < 10 ? 3 : 0), trigger: 0,
    place(v, c, r, V) {
      const door = nearFacility(c, v, ["cafe", "sbTeaHouse"], V, r);   // (in the storybook city, its tea houses)
      if (!door) return false;
      v.a = door.a; v.n = doorN(v, door.n);
      v.c.push(4 + Math.floor(r() * 3), door.a < spanOf(v.bx, v.bz, v.side).mid ? 1 : -1, door.half, door.h);
      return true;
    },
    step(v, c, V) {
      const k = Math.floor(v.t / 9);
      if (k > 0 && !(v.st[1] >= k)) { v.st[1] = k; const s = (-v.c[1]) as 1 | -1; adoptK(V, { bx: v.bx, bz: v.bz, side: v.side, a: v.a + s * 1.5, n: -0.7, dir: s, ...extra(v, 1000 + k), cup: true }); }
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), L = v.c[0], s = v.c[1], half = v.c[2], dh = v.c[3];
      { const [x, z] = P(f, v.a, v.n - 0.02); F.box(x, Y0 + dh / 2, z, 2 * half, dh, 0.05, f.h0, 0, 0x2a1e14); }
      { const [x, z] = P(f, v.a - s * 2.6, -2.3); F.box(x, Y0 + 0.4, z, 0.06, 0.8, 0.55, f.h0, 0.18, 0x3a2a1e); F.box(x - 0.001, Y0 + 0.4, z, 0.065, 0.6, 0.45, f.h0, 0.18, 0x1a1a1a); for (const dy of [0.12, 0, -0.12]) F.box(x, Y0 + 0.4 + dy, z, 0.07, 0.04, 0.32, f.h0, 0.18, 0xf4f0d8); }
      // The queue: the front at the door, the rest along the building line; every 9 s the front
      // goes in, the one inside comes out with a cup, the rest step up.
      const k = Math.floor(t / 9), ph = t - k * 9, sh = vEase(ramp(ph, 0.3, 2.0));
      const slotA = (i: number) => v.a + s * (0.9 + i * 0.75), n0 = -0.55;
      for (let j = 0; j <= L; j++) {
        const id = k + j, cs = extra(v, id);
        if (j === 0) {   // going in
          const k2 = vEase(ramp(ph, 0, 1.5)), [x, z] = P(f, lerp(slotA(0), v.a, k2), lerp(n0, v.n + 0.6, k2 * k2));
          if (k2 < 0.98) F.person({ x, z, yaw: lerp(along(f, -s), toBldg(f), k2), ...vWalkPose(ph), ...cs });
          continue;
        }
        if (j === L) { const arr = ramp(ph, 0, 8), a = lerp(slotA(L - 1) + s * 12, slotA(L - 1), arr); walker(F, f, a, n0, along(f, -s), ph * 1.2, cs, arr < 1); continue; }
        const a = lerp(slotA(j), slotA(j - 1), sh);
        walker(F, f, a, n0, along(f, -s), t * 1.2 + j, cs, sh > 0 && sh < 1, sh >= 1 || sh <= 0 ? { turn: Math.sin(t * 0.4 + id) * 0.5, nod: j % 2 ? 0.4 : 0, arms: [0.05, j % 2 ? 0.9 : -0.05], fore: j % 2 ? [0.05, 1.9] : null } : {});
      }
      // The one coming out, cup in hand.
      { const k2 = vEase(ramp(ph, 0.5, 2.2)), cs = extra(v, 1000 + k + 1), [x, z] = P(f, lerp(v.a, v.a - s * 1.5, k2), lerp(v.n + 0.6, -0.7, k2));
        if (k > 0 && k2 > 0.02 && k2 < 0.999) { F.person({ x, z, yaw: lerp(toStreet(f), along(f, -s), k2), ...vWalkPose(ph * 1.2), arms: [0, 0.4], fore: [0, 1.6], ...cs }); const h = F.handR; F.box(h[0], h[1] + 0.06, h[2], 0.07, 0.12, 0.07, 0, 0, 0xf4f0e8); F.box(h[0], h[1] + 0.13, h[2], 0.075, 0.02, 0.075, 0, 0, 0x3a2a1e); } }
    },
    foot: (v) => [Math.min(v.a, v.a + v.c[1] * (1.4 + v.c[0] * 0.75)), Math.max(v.a, v.a + v.c[1] * (1.4 + v.c[0] * 0.75)), -1.0, 0],
  },

  // After dark: a couple under a streetlight, hands held, swaying; now and then a kiss.
  couple: {
    w: (d, c) => (city(d, "residential", "commercial", "park", "downtown") && night(c.hour) && c.w.rain < 0.5 ? 1.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const l = furniture(c, v.bx, v.bz, v.side, PK.lamp, V, 2);
      if (!l.length) return false;
      [v.a] = pick(r, l); v.n = -1.65; cast(r, v.c); cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), sway = Math.sin(t * 0.8) * 0.06, kiss = vEase(ramp(t % 14, 9, 10)) * (1 - vEase(ramp(t % 14, 12, 13)));
      for (let i = 0; i < 2; i++) {
        const k = i ? 1 : -1, [x, z] = P(f, v.a + k * (0.3 - kiss * 0.08), v.n + sway);
        F.person({ x, z, yaw: along(f, -k), lean: kiss * 0.22, arms: [0.55, 0.3], armOut: [-0.25, 0.1], s: i ? 0.95 : 1, nod: kiss * -0.15, ...castAt(v, i) });
      }
    },
    foot: (v) => [v.a - 0.8, v.a + 0.8, -2.0, -1.3],
  },

  // After dark: a falafel cart with its own bulb, steam off the grill, a customer or two waiting.
  falafel: {
    w: (d, c) => (city(d, "commercial", "downtown") && (c.hour >= 19 || c.hour < 2) && c.w.storm < 0.5 ? 1.5 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3, -3, -1.6, r);
      if (a === null) return false;
      v.a = a; v.n = -2.35; cast(r, v.c); cast(r, v.c); cast(r, v.c);
      return true;
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n);
      F.box(x, Y0 + 0.6, z, 1.7, 0.9, 1.0, f.h0, 0, 0xc8ccd0); F.box(x, Y0 + 1.06, z, 1.72, 0.04, 1.02, f.h0, 0, 0x2a7a3a);
      for (const k of [-0.65, 0.65]) { const [wx, wz] = P(f, v.a + k, v.n - 0.52); F.box(wx, Y0 + 0.2, wz, 0.38, 0.38, 0.06, f.h0, 0, 0x2a2a2a); }
      for (const k of [-0.8, 0.8]) { const [px, pz] = P(f, v.a + k, v.n); F.box(px, Y0 + 1.55, pz, 0.04, 0.95, 0.04, 0, 0, 0x8a8f94); }
      F.box(x, Y0 + 2.05, z, 2.0, 0.06, 1.3, f.h0, 0, 0xf2c200); F.box(x, Y0 + 2.06, z, 2.0, 0.05, 0.4, f.h0, 0, 0xc0392b);
      const [mx, mz] = P(f, v.a, v.n + 0.52); F.box(mx, Y0 + 1.6, mz, 1.3, 0.5, 0.03, f.h0, 0, 0x1a1a1a);
      F.glow(mx, Y0 + 1.6, mz + 0, 1.2, 0.4, 0.035, f.h0, D.night ? 0xfff0b0 : 0xe8d8a0);
      const [bx, bz] = P(f, v.a, v.n); F.glow(bx, Y0 + 1.92, bz, 0.13, 0.16, 0.13, 0, D.night ? 0xffe8a0 : 0xcac0a0);
      for (let i = 0; i < 4; i++) { const k = ((t * 0.5 + i / 4) % 1), [sx, sz] = P(f, v.a - 0.3 + Math.sin(i * 1.7) * 0.2, v.n); F.box(sx, Y0 + 1.15 + k * 0.8, sz, 0.15 + k * 0.25, 0.1 + k * 0.15, 0.15 + k * 0.25, i, 0, 0xd8dce0); }
      const [vx, vz] = P(f, v.a - 0.2, v.n - 0.85), flip = Math.max(0, Math.sin(t * 2.5));
      F.person({ x: vx, z: vz, y: 0.02, yaw: toBldg(f), arms: [0.9 + flip * 0.5, 0.6], fore: [1.3 + flip * 0.6, 1.2], ...castAt(v, 0), hat: 0xffffff });
      for (let i = 0; i < 2; i++) {
        const [cx, cz] = P(f, v.a + (i ? 0.9 : -0.5), -1.2 - i * 0.2), eat = i === 0 && (t % 10) > 5;
        F.person({ x: cx, z: cz, yaw: toStreet(f) + (i ? -0.4 : 0.2), arms: [0.1, eat ? 1.1 : 0.05], fore: eat ? [0.1, 2.5] : null, turn: Math.sin(t * 0.5 + i) * 0.4, ...castAt(v, 1 + i) });
        if (eat) { const h = F.handR; F.box(h[0], h[1] + 0.05, h[2], 0.07, 0.18, 0.07, 0, 0, 0xe8d8b0); }
      }
    },
    foot: (v) => [v.a - 1.4, v.a + 1.4, -3, -1.0],
  },

  // After dark: a club's door under a velvet rope; the bouncer, arms folded, lets them in one
  // by one; the door glows.
  bouncer: {
    w: (d, c) => (city(d, "commercial", "downtown") && (c.hour >= 20.5 || c.hour < 3) ? 3 : 0), trigger: 0,
    place(v, c, r, V) {
      const door = nearFacility(c, v, ["bar", "theater", "restaurant", "musicStore", "sbFizzParlour", "sbPlayhouse", "sbNoodlery", "sbTinklery"], V, r);   // (the storybook city's own at night)
      if (!door) return false;
      v.a = door.a; v.n = doorN(v, door.n); cast(r, v.c);
      v.c.push(3 + Math.floor(r() * 3), door.a < spanOf(v.bx, v.bz, v.side).mid ? 1 : -1, door.half, door.h, pick(r, [0xff3a8c, 0x7a3aff, 0x3af2ff]));
      return true;
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), L = v.c[4], s = v.c[5], half = v.c[6], dh = v.c[7];
      const [dx, dz] = P(f, v.a, v.n - 0.03);
      F.box(dx, Y0 + dh / 2, dz, 2 * half + 0.1, dh + 0.06, 0.04, f.h0, 0, 0x111111);
      F.glow(dx, Y0 + dh / 2, dz, 2 * half - 0.1, dh - 0.1, 0.045, f.h0, D.night ? v.c[8] : 0x553044);
      // Stanchions and the rope, unhooked at the door end while someone goes in.
      const k = Math.floor(t / 15), ph = t - k * 15, open = ramp(ph, 1, 1.5) * (1 - ramp(ph, 4, 4.5));
      const posts = [0.8, 2.6, 4.4].map((u) => P(f, v.a + s * u, -1.25));
      for (const [px, pz] of posts) { F.box(px, Y0 + 0.45, pz, 0.05, 0.9, 0.05, 0, 0, 0xd4af37); F.box(px, Y0 + 0.93, pz, 0.1, 0.1, 0.1, 0, 0, 0xd4af37); F.box(px, Y0 + 0.02, pz, 0.28, 0.04, 0.28, 0, 0, 0xd4af37); }
      for (let i = 0; i < 2; i++) {
        const [ax, az] = posts[i], [bx, bz] = posts[i + 1];
        if (i === 0 && open > 0.5) { F.seg(bx, Y0 + 0.85, bz, bx - (bx - ax) * 0.2, Y0 + 0.2, bz - (bz - az) * 0.2, 0.05, 0xa01020); continue; }
        const mx = (ax + bx) / 2, mz = (az + bz) / 2; F.seg(ax, Y0 + 0.85, az, mx, Y0 + 0.62, mz, 0.05, 0xa01020); F.seg(mx, Y0 + 0.62, mz, bx, Y0 + 0.85, bz, 0.05, 0xa01020);
      }
      // The bouncer: big, black, arms folded; turns to look the next one over.
      const [bx, bz] = P(f, v.a - s * 0.95, v.n - 0.55), look = Math.sin(ph / 15 * Math.PI * 2) * 0.6;
      F.person({ x: bx, z: bz, yaw: toStreet(f) + s * 0.3, bulk: 1.45, arms: [0.55, 0.55], fore: [1.55, 1.55], foreOut: [-1.25, -1.25], turn: look * -s, shirt: 0x151515, pants: 0x151515, skin: v.c[2], hair: 0x111111 });
      // The queue behind the rope: the front one goes in; the others step up; one more arrives.
      const sh = vEase(ramp(ph, 5, 7)), slotA = (i: number) => v.a + s * (0.9 + i * 0.75);
      for (let j = 0; j <= L; j++) {
        const id = k + j, cs = extra(v, id), dress = { ...cs, shirt: [0x151515, 0x8e1a4a, 0xd4af37, 0x1a3a8a, 0xffffff][id % 5] };
        if (j === 0) {
          const go = vEase(ramp(ph, 1.5, 4.0)), [x, z] = P(f, lerp(slotA(0), v.a, go), lerp(-1.75, v.n + 0.6, go * go));
          if (go < 0.98) F.person({ x, z, yaw: lerp(along(f, -s), toBldg(f), go), ...vWalkPose(ph), ...dress });
          continue;
        }
        if (j === L) { const arr = ramp(ph, 3, 12), a = lerp(slotA(L - 1) + s * 12, slotA(L - 1), arr); walker(F, f, a, -1.75, along(f, -s), ph * 1.2, dress, arr > 0 && arr < 1); continue; }
        const a = lerp(slotA(j), slotA(j - 1), sh);
        walker(F, f, a, -1.75, along(f, -s), t * 1.2 + j, dress, sh > 0 && sh < 1, sh <= 0 || sh >= 1 ? { turn: Math.sin(t * 0.6 + id) * 0.7, arms: [0.2, j % 2 ? 1.0 : 0.1], fore: j % 2 ? [0.2, 2.2] : null } : {});
      }
    },
    foot: (v) => [Math.min(v.a - v.c[5] * 1.3, v.a + v.c[5] * (1.2 + v.c[4] * 0.75)), Math.max(v.a - v.c[5] * 1.3, v.a + v.c[5] * (1.2 + v.c[4] * 0.75)), -2.1, 0],
  },

  // Snow: a parent pulling a child on a sled round the block, the child's arms up.
  sled: {
    w: (d, c) => (city(d, "residential", "park") && c.snow && day(c, 8, 18) ? 2 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.a0 + 5 + r() * Math.max(0, sp.a1 - sp.a0 - 22); v.n = -1.1; cast(r, v.c); cast(r, v.c);
      v.c[4] = pick(r, vic(c) ? [0x6a4a2c, 0x8a2a22] : [0xd0202a, 0x2e86c1, 0xff7a1a, 0x8e44ad]);   // (in the Victorian city, a timber sled)
      v.st = [0, v.a]; v.pst = [0, v.a];
      return true;
    },
    step(v) {
      v.st[1] += 1.05 * SIM_DT;
      roundCorner(v);
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), a = D.st[1], [x, z] = P(f, a, v.n), w = walkSwing(t * 1.05), yaw = along(f);
      F.person({ x, z, yaw, y: Y0 + w.bob, legs: w.legs, lean: 0.25, arms: [w.arms[0], -0.7], turn: Math.sin(t * 0.4) > 0.8 ? 2.4 : 0, ...castAt(v, 0), hat: 0x2a2a2a, coat: castAt(v, 0).shirt });
      const hand = [...F.handR] as V3;
      const sa = a - 2.0, [sx, sz] = pathPt(v, sa, v.n), syaw = sidePathYaw(v, sa), fx = Math.cos(syaw), fz = -Math.sin(syaw);
      F.box(sx, Y0 + 0.13, sz, 1.0, 0.06, 0.45, syaw, 0, v.c[4]);
      for (const k of [-0.2, 0.2]) F.box(sx - Math.sin(syaw) * -k, Y0 + 0.05, sz - Math.cos(syaw) * -k, 1.05, 0.04, 0.04, syaw, 0, 0x5a5c5e);
      F.seg(hand[0], hand[1], hand[2], sx + fx * 0.5, Y0 + 0.15, sz + fz * 0.5, 0.02, 0x8a6a3a);
      const cheer = Math.sin(t * 2.4);
      F.person({ x: sx - fx * 0.15, z: sz - fz * 0.15, yaw: syaw, s: 0.6, ...sitting(0.1), arms: [2.6 + cheer * 0.3, 2.6 - cheer * 0.3], armOut: [0.4, 0.4], ...castAt(v, 1), y: Y0 + 0.06, hat: v.c[4], coat: v.c[4] });
    },
  },

  // Snow: shovelling the front walk, scoop by scoop, the pile growing; then a rest on the shovel.
  shovel: {
    w: (d, c) => (d === "residential" && c.snow && day(c, 7, 17) ? 2 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 9, -2.0, -0.2, r);
      if (a === null) return false;
      v.a = a - 4.5; v.n = -1.1; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), prog = Math.min(9, t / 7), stroke = (t % 2.6) / 2.6, done = prog >= 9;
      // Cleared path behind, snow still ahead, the pile along the kerb side.
      if (prog > 0.05) { const [x, z] = P(f, v.a + prog / 2, -1.1); F.box(x, Y0 + 0.012, z, prog, 0.012, 1.6, f.h0, 0, 0x8f918f); }
      if (!done) { const [x, z] = P(f, v.a + (prog + 9) / 2, -1.1); F.box(x, Y0 + 0.04, z, 9 - prog, 0.07, 1.6, f.h0, 0, 0xe4eaf2); }
      for (let i = 0; i < Math.floor(prog * 1.5); i++) { const [x, z] = P(f, v.a + i / 1.5 + 0.3, -2.25 + (i % 2) * 0.12); F.box(x, Y0 + 0.12, z, 0.55, 0.24 + (i % 3) * 0.06, 0.45, f.h0 + i, 0, 0xeef2f8); }
      const [x, z] = P(f, v.a + prog + 0.3, -1.0);
      if (done) { F.person({ x, z, yaw: toStreet(f), arms: [0.7, 0.7], fore: [1.3, 1.3], lean: 0.1, ...castAt(v, 0), hat: 0xc0392b, coat: castAt(v, 0).shirt }); const h = F.handL; F.seg(h[0], h[1], h[2], h[0], Y0, h[2], 0.04, 0x8a6a3a); return; }
      const push = stroke < 0.55, lift = !push ? Math.sin((stroke - 0.55) / 0.45 * Math.PI) : 0;
      const yaw = along(f) + (push ? 0 : -lift * 1.3);
      F.person({ x, z, yaw, lean: push ? 0.55 : 0.3 - lift * 0.2, legs: [0.35, -0.3], arms: [push ? 0.6 : 0.6 + lift * 0.9, push ? 0.9 : 0.9 + lift * 0.9], ...castAt(v, 0), hat: 0xc0392b, coat: castAt(v, 0).shirt });
      const hl = F.handL, hr = F.handR, fx = Math.cos(yaw), fz = -Math.sin(yaw);
      const bladeX = hr[0] + fx * 0.6, bladeZ = hr[2] + fz * 0.6, bladeY = push ? Y0 + 0.05 : hr[1] + 0.1;
      F.seg(hl[0], hl[1], hl[2], bladeX, bladeY + 0.1, bladeZ, 0.04, 0x8a6a3a);
      F.box(bladeX, bladeY, bladeZ, 0.3, 0.05, 0.45, yaw, 0.3, 0x2a2a2a);
      if (!push) { const k = (stroke - 0.55) / 0.45, [sx, sz] = P(f, v.a + prog + 0.6, lerp(-1.0, -2.3, k)); F.box(sx, Y0 + 0.9 * Math.sin(k * Math.PI) + 0.2, sz, 0.25, 0.18, 0.25, k * 3, 0, 0xeef2f8); }
      else F.box(bladeX, bladeY + 0.08, bladeZ, 0.26, 0.12, 0.36, yaw, 0, 0xeef2f8);
    },
    foot: (v) => [v.a - 0.5, v.a + 9.5, -2.0, -0.2],
  },

  // Snow: a snowman on the verge, a child putting its hat on.
  snowman: {
    w: (d, c) => (city(d, "residential", "park") && c.snow ? 1.8 : 0), trigger: 40,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 1.6, -2.9, -1.7, r);
      if (a === null) return false;
      v.a = a; v.n = -2.3; cast(r, v.c);
      v.c.push(pick(r, [0xd0202a, 0x27ae60, 0x2e86c1, 0xf1c40f]));
      return true;
    },
    step(v, c, V) { if (v.t > 14) release(v, 0, V, { a: v.a + 1 + (v.t - 8) * 1.1, n: -0.8, dir: 1, ...castAt(v, 0), s: 0.62 }); },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n), yaw = toStreet(f), fx = Math.cos(yaw), fz = -Math.sin(yaw);
      for (const [y, s] of [[0.32, 0.66], [0.85, 0.48], [1.24, 0.34]] as const) { F.box(x, Y0 + y, z, s, s * 0.95, s, yaw, 0, 0xf2f5fa); F.box(x, Y0 + y, z, s * 0.85, s * 0.8, s * 0.85, yaw + Math.PI / 4, 0, 0xeef2f8); }
      for (const k of [-0.07, 0.07]) F.box(x + fx * 0.17 + Math.sin(yaw) * k, Y0 + 1.29, z + fz * 0.17 + Math.cos(yaw) * k, 0.04, 0.04, 0.04, yaw, 0, 0x111111);
      F.seg(x + fx * 0.17, Y0 + 1.22, z + fz * 0.17, x + fx * 0.4, Y0 + 1.2, z + fz * 0.4, 0.05, 0xff7a1a);
      for (const k of [-1, 1]) F.seg(x + Math.sin(yaw) * k * 0.22, Y0 + 0.9, z + Math.cos(yaw) * k * 0.22, x + Math.sin(yaw) * k * 0.62, Y0 + 1.18, z + Math.cos(yaw) * k * 0.62, 0.03, 0x5a3a1a);
      F.box(x, Y0 + 1.06, z, 0.4, 0.07, 0.4, yaw, 0, v.c[4]); F.box(x + fx * 0.12 + Math.sin(yaw) * 0.12, Y0 + 0.95, z + fz * 0.12 + Math.cos(yaw) * 0.12, 0.06, 0.25, 0.08, yaw, 0, v.c[4]);
      // The hat: in the child's hands, up, on.
      const put = vEase(ramp(t, 2, 4)), on = t >= 4;
      if (!(v.rel & 1)) {
        const leave = ramp(t, 8, 9), [kx, kz] = P(f, v.a + 0.1 + leave * 1.2 + Math.max(0, t - 9) * 1.1, lerp(-1.45, -0.8, leave)), moving = t > 8, w = walkSwing(t * 1.1);
        F.person({ x: kx, z: kz, s: 0.62, yaw: moving ? along(f) : toStreet(f) + Math.PI, y: Y0 + (moving ? w.bob : 0), legs: moving ? w.legs : [0, 0], arms: moving ? w.arms : on ? [0.2 + Math.max(0, Math.sin(t * 6)) * 2.2 * ramp(t, 4, 5) * (1 - ramp(t, 7, 8)), 0.2] : [lerp(1.2, 2.8, put), lerp(1.2, 2.8, put)], ...castAt(v, 0), hat: v.c[4] });
        if (!on) { const h = F.handL; F.box((h[0] + F.handR[0]) / 2, h[1] + 0.12, (h[2] + F.handR[2]) / 2, 0.24, 0.2, 0.24, 0, 0, 0x111111); }
      }
      if (on) { F.box(x, Y0 + 1.5, z, 0.3, 0.04, 0.3, yaw, 0, 0x111111); F.box(x, Y0 + 1.6, z, 0.2, 0.2, 0.2, yaw, 0, 0x111111); }
    },
    foot: (v) => [v.a - 0.6, v.a + 0.6, -2.8, -1.8],
  },

  // A hot afternoon: an open hydrant fanning water into the street, children running through it.
  hydrant: {
    w: (d, c) => (city(d, "residential", "commercial") && c.season === "summer" && !wet(c) && c.w.cloud < 0.7 && c.hour >= 11 && c.hour < 19 ? 3 : 0), trigger: 0,
    place(v, c, r, V) {
      const h = furniture(c, v.bx, v.bz, v.side, PK.hydrant, V, 4.5);
      if (!h.length) return false;
      [v.a, v.n] = pick(r, h);
      for (let i = 0; i < 4; i++) cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      // (The puddle over the road's markings, not level with them: shared planes flicker.)
      { const [x, z] = P(f, v.a, -4.6); F.box(x, 0.0195, z, 3.2, 0.01, 2.6, f.h0, 0, 0x3a4a58); const [px, pz] = P(f, v.a + 0.4, -2.9); F.box(px, Y0 + 0.003, pz, 2.0, 0.006, 0.6, f.h0, 0, 0x6a7a88); }
      // The jet: three streams arcing out over the gutter, spray off their ends.
      const arc = (j: number, k: number): V3 => { const sp = (j - 1) * 0.3 + Math.sin(t * 2 + j) * 0.04, [x, z] = P(f, v.a + sp * k * 2.6, v.n - 0.15 - k * 3.2); return [x, Y0 + 0.45 + k * 1.9 - k * k * 2.25, z]; };
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const a = arc(j, i / 8), b = arc(j, (i + 1) / 8); F.seg(a[0], a[1], a[2], b[0], b[1], b[2], 0.09 - i * 0.006, i < 4 ? 0xeaf6ff : 0xc8e0f4); }
      for (let i = 0; i < 14; i++) { const k = (t * 1.6 + i / 14) % 1, j = i % 3, e = arc(j, 1), x = e[0] + Math.sin(i * 3.1) * k * 0.6, z = e[2] + Math.cos(i * 1.7) * k * 0.6; F.box(x, Math.max(0.02, e[1] + k * 0.5 - k * k * 0.9), z, 0.05, 0.05, 0.05, 0, 0, 0xdcecfa); }
      // Children running a loop through the spray (in it on the kerb side), shrieking.
      for (let i = 0; i < 3; i++) {
        const p = ((t * 0.13 + i / 3) % 1), lap = p * Math.PI * 2, ca = v.a + Math.cos(lap) * 3.4, cn = -2.2 + Math.sin(lap) * 0.65;
        const [x, z] = P(f, ca, cn), yaw = along(f) + Math.atan2(Math.cos(lap) * 0.65, -Math.sin(lap) * 3.4) * -1 + Math.PI / 2 * 0;
        const inSpray = Math.abs(ca - v.a) < 0.9, w = walkSwing(t * 2.6 + i, true);
        const dirYaw = Math.atan2(-(Math.cos(lap) * 0.65), -Math.sin(lap) * 3.4) + f.h0;
        void yaw;
        F.person({ x, z, s: 0.6, yaw: dirYaw, y: Y0 + w.bob, legs: w.legs, arms: inSpray ? [2.8, 2.6] : w.arms, armOut: inSpray ? [0.4, 0.4] : [0, 0], lean: 0.12, ...castAt(v, i), shirt: [0xff5722, 0x00bcd4, 0xcddc39][i] });
      }
    },
    foot: (v) => [v.a - 4.2, v.a + 4.2, -3, -1.4],
  },

  // In a park: two old friends at a chess table, one move at a time; someone watching.
  chess: {
    w: (d, c) => (d === "park" && !wet(c) && !c.snow && day(c, 9, 19) ? 1.3 : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 3.4, 1.2, 4.6, r, sp.a0 + 3, sp.mid - 3) ?? freeSpot(V, c, v.bx, v.bz, v.side, 3.4, 1.2, 4.6, r, sp.mid + 3, sp.a1 - 3);
      if (a === null) return false;
      v.a = a; v.n = 2.9;
      v.c.push(pick(r, [0x7a5a6a, 0x5a6a7a, 0x8a6a4a]), pick(r, PANTS), pick(r, SKINS), pick(r, OLD_HAIR));
      v.c.push(pick(r, [0x4a5a4a, 0x8a3a2a, 0x2c3e50]), pick(r, PANTS), pick(r, SKINS), pick(r, OLD_HAIR));
      cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n);
      F.box(x, Y0 + 0.37, z, 0.12, 0.74, 0.12, 0, 0, 0x6a6e72); F.box(x, Y0 + 0.76, z, 0.9, 0.05, 0.9, f.h0, 0, 0xb8b0a0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const [cx, cz] = P(f, v.a - 0.24 + i * 0.16, v.n - 0.24 + j * 0.16); F.box(cx, Y0 + 0.79, cz, 0.16, 0.012, 0.16, f.h0, 0, (i + j) % 2 ? 0x2a2a2a : 0xe8e0d0); }
      const move = Math.floor(t / 9), mt = (t % 9) / 9, who = move % 2;
      for (let p = 0; p < 6; p++) {
        const side = p < 3 ? 0 : 1, i = p % 3, moved = (move + p) % 6 === 0 && mt > 0.55;
        const pa = v.a + (side ? 0.16 : -0.16) * (i === 1 ? 1 : 2) * (moved ? 0.5 : 1), pn = v.n - 0.16 + i * 0.16 + (moved ? 0.08 : 0);
        const [px, pz] = P(f, pa, pn); F.box(px, Y0 + 0.83, pz, 0.05, 0.08 + (i === 1 ? 0.04 : 0), 0.05, 0, 0, side ? 0x151515 : 0xf8f4ea);
      }
      for (let i = 0; i < 2; i++) {
        const k = i ? 1 : -1, [px, pz] = P(f, v.a + k * 0.75, v.n), reach = who === i ? Math.sin(ramp(mt, 0.35, 0.75) * Math.PI) : 0;
        const [sx, sz] = P(f, v.a + k * 0.78, v.n); F.box(sx, Y0 + 0.22, sz, 0.36, 0.44, 0.36, 0, 0, 0x6a6e72);
        F.person({ x: px, z: pz, yaw: along(f, -k), ...sitting(0.44), lean: 0.3 + reach * 0.15, arms: [0.9, 0.9 + reach * 0.5], fore: [1.6, 1.6 - reach * 0.3], foreOut: [-0.4, 0], nod: 0.5, turn: who !== i ? Math.sin(t * 0.3) * 0.2 : 0, ...castAt(v, i), hat: i ? 0x3a3a3a : undefined });
      }
      const [ox, oz] = P(f, v.a + 0.2, v.n - 1.1);
      F.person({ x: ox, z: oz, yaw: toBldg(f), lean: 0.22, arms: [-0.35, -0.35], fore: [-0.2, -0.2], foreOut: [0.6, 0.6], nod: 0.55, turn: Math.sin(t * 0.2) * 0.3, ...castAt(v, 2) });
    },
  },

  // A morning tai chi class on the grass, slow and in step, the teacher leading.
  taichi: {
    w: (d, c) => (d === "park" && !wet(c) && !c.snow && c.hour >= 6 && c.hour < 10 ? 3 : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 7, 1.5, 9, r, sp.a0 + 1, sp.mid - 3) ?? freeSpot(V, c, v.bx, v.bz, v.side, 7, 1.5, 9, r, sp.mid + 3, sp.a1 - 1);
      if (a === null) return false;
      v.a = a; v.n = 2.4;
      for (let i = 0; i < 7; i++) v.c.push(pick(r, [0xf4f4f0, 0xe8e0d0, 0xc0392b, 0xf4f4f0, 0x2c3e50]), pick(r, [0x2a2a2a, 0xf4f4f0, 0x4a4a4a]), pick(r, SKINS), pick(r, [...HAIRS, ...OLD_HAIR]));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      const pose = (tt: number): Partial<Body> => {
        const c = (tt % 14) / 14 * Math.PI * 2, rise = (1 - Math.cos(c)) / 2, sweep = Math.sin(c), shift = Math.sin(c + 0.8);
        return { hip: 0.78 - rise * 0.06, legs: [0.15, 0.15], shins: [-0.1, -0.1], legOut: [0.28, 0.28], arms: [0.3 + rise * 1.1 + sweep * 0.2, 0.3 + rise * 1.1 - sweep * 0.2], fore: [0.3 + rise * 1.3, 0.3 + rise * 1.3], foreOut: [sweep * 0.5, -sweep * 0.5], armOut: [0.15 + Math.max(0, sweep) * 0.5, 0.15 + Math.max(0, -sweep) * 0.5], tilt: shift * 0.08, turn: sweep * 0.3 };
      };
      { const [x, z] = P(f, v.a, v.n); F.person({ x, z, yaw: toBldg(f), ...pose(t + 0.4), ...castAt(v, 0), shirt: 0xf4f4f0, pants: 0x1a1a1a }); }
      for (let i = 1; i < 7; i++) {
        const row = i < 4 ? 0 : 1, col = row ? i - 4 : i - 1, [x, z] = P(f, v.a + (col - (row ? 1 : 1)) * 2.0 + row * 1.0, v.n + 2.6 + row * 2.2);
        F.person({ x, z, yaw: toStreet(f), ...pose(t - (i % 3) * 0.15), ...castAt(v, i) });
      }
    },
  },

  // A frisbee thrown across the park, the dog flying after it and catching it in the air.
  frisbee: {
    w: (d, c) => (d === "park" && !wet(c) && !c.snow && day(c, 9, 19) && c.w.storm < 0.5 ? 1.5 : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 14, 2.0, 6.0, r, sp.a0 + 3, sp.mid) ?? freeSpot(V, c, v.bx, v.bz, v.side, 14, 2.0, 6.0, r, sp.mid, sp.a1 - 3);
      if (a === null) return false;
      v.a = a; v.n = 3.6; cast(r, v.c);
      v.c.push(pick(r, [0x222222, 0xc8a060, 0x8a5a3a, 0xeeeeee]), pick(r, [0xff3a3a, 0xf2c200, 0x3af2ff, 0x7dff5a]));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), c = t % 9, thrower = v.a - 6, catchA = v.a + 5.5, S = 1.35;
      // The thrower: a wind-up and a flick; later stooping for the disc.
      const wind = ramp(c, 0, 0.45), flick = ramp(c, 0.45, 0.65), stoop = Math.sin(ramp(c, 6.2, 7.4) * Math.PI);
      const [tx, tz] = P(f, thrower, v.n);
      F.person({ x: tx, z: tz, yaw: along(f), lean: stoop * 0.7 + (flick - wind) * 0.1, hip: 0.86 - stoop * 0.2, arms: [0.2, lerp(lerp(0.4, 1.0, wind), 1.6, flick) + stoop * 0.6], armOut: [0, lerp(lerp(0.2, -1.0, wind), 0.9, flick)], ...castAt(v, 0) });
      const hand = F.handR;
      // The disc: in the hand, then in flight, then in the dog's mouth.
      const fl = ramp(c, 0.6, 2.25);
      // The dog: off with the throw, up for the catch, back with it, drops it.
      let da: number, jump = 0, pitch = 0, dyaw = along(f), gait = 0.9, ph = t * 4;
      if (c < 0.6) { da = thrower + 1.0; gait = 0; ph = 0; }
      else if (c < 2.25) { da = lerp(thrower + 1.0, catchA - 0.3, ramp(c, 0.6, 2.25)); jump = Math.sin(ramp(c, 1.85, 2.6) * Math.PI) * 0.9; pitch = jump * 0.5; }
      else if (c < 2.6) { da = catchA - 0.3 + (c - 2.25) * 2; jump = Math.sin(ramp(c, 1.85, 2.6) * Math.PI) * 0.9; pitch = jump * 0.4; }
      else if (c < 3.2) { da = catchA + 0.4; dyaw = along(f) + Math.PI * ramp(c, 2.6, 3.2); gait = 0.5; }
      else if (c < 6.0) { da = lerp(catchA + 0.4, thrower + 0.9, ramp(c, 3.2, 6.0)); dyaw = along(f, -1); gait = 0.7; ph = t * 3; }
      else { da = thrower + 0.9; dyaw = along(f, -1); gait = 0; ph = 0; }
      const [dx, dz] = P(f, da, v.n + 0.4);
      F.dog({ x: dx, z: dz, yaw: dyaw, phase: ph, gait, color: v.c[4], size: S, legs: 1.2, jump, pitch, tail: t * 14 });
      const mouth: V3 = [dx + Math.cos(dyaw) * 0.55 * S, Y0 + 0.5 * S * 1.1 + jump + pitch * 0.3, dz - Math.sin(dyaw) * 0.55 * S];
      let disc: V3;
      if (c < 0.6) disc = [hand[0], hand[1], hand[2]];
      else if (c < 2.25) { const [x, z] = P(f, lerp(thrower + 0.5, catchA + 0.2, fl), v.n + 0.4 + Math.sin(fl * Math.PI) * 0.6); disc = [x, Y0 + 1.25 + Math.sin(fl * Math.PI) * 1.1 - fl * 0.2, z]; }
      else if (c < 6.2) disc = mouth;
      else if (c < 6.8) { const [x, z] = P(f, thrower + 0.6, v.n + 0.4); disc = [x, Y0 + 0.02, z]; }
      else disc = [hand[0], hand[1], hand[2]];
      F.box(disc[0], disc[1], disc[2], 0.27, 0.03, 0.27, c > 0.6 && c < 2.25 ? t * 12 : 0, c > 0.6 && c < 2.25 ? 0.15 : 0, v.c[5]);
    },
  },

  // A kite high over the park on the breeze, its tail snaking, its flyer leaning back on the line.
  kite: {
    w: (d, c) => (d === "park" && !wet(c) && !c.snow && day(c, 9, 19) && c.w.storm < 0.5 && c.season !== "winter" ? 1.3 : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 3, 1.6, 5, r, sp.a0 + 3, sp.mid - 3) ?? freeSpot(V, c, v.bx, v.bz, v.side, 3, 1.6, 5, r, sp.mid + 3, sp.a1 - 3);
      if (a === null) return false;
      v.a = a; v.n = 3.2; cast(r, v.c);
      v.c.push(pick(r, [0xff3a3a, 0xf2c200, 0x3af2ff, 0xff8fb0, 0x7dff5a]), pick(r, [0x2e86c1, 0xff7a1a, 0x8e44ad]));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n), tug = Math.sin(t * 1.7) * 0.15;
      F.person({ x, z, yaw: toBldg(f) + 0.4, lean: -0.15 + tug * 0.3, arms: [1.6 + tug, 1.5 + tug], fore: [1.9 + tug, 1.8 + tug], legs: [0.2, -0.15], turn: 0, nod: -0.6, ...castAt(v, 0) });
      const h = F.handR;
      const ka = v.a + 6 + Math.sin(t * 0.35) * 3, kn = v.n + 9 + Math.sin(t * 0.7) * 1.2, ky = Y0 + 15 + Math.sin(t * 0.5) * 1.5;
      const [kx, kz] = P(f, ka, kn), roll = Math.sin(t * 0.35) * 0.4;
      F.seg(h[0], h[1], h[2], kx, ky - 0.4, kz, 0.02, 0xdddddd);
      F.box(kx, ky, kz, 0.8, 0.8, 0.03, toStreet(f), Math.PI / 4 + roll, v.c[4]);
      F.box(kx, ky, kz, 0.82, 0.04, 0.035, toStreet(f), Math.PI / 4 + roll, v.c[5]); F.box(kx, ky, kz, 0.04, 0.82, 0.035, toStreet(f), Math.PI / 4 + roll, v.c[5]);
      for (let i = 1; i <= 5; i++) { const [tx, tz] = P(f, ka - Math.sin(roll) * i * 0.3 + Math.sin(t * 3 + i) * 0.25, kn + i * 0.08); F.box(tx, ky - 0.6 - i * 0.45, tz, 0.16, 0.08, 0.04, toStreet(f), Math.sin(t * 4 + i) * 0.6, i % 2 ? v.c[5] : v.c[4]); }
    },
  },

  // ---- the Victorian city ----------------------------------------------------------------------
  // As the street lamps come on at dusk the lamplighter goes along the pavement from gas lamp to
  // gas lamp with his long pole, its wick alight, and reaches it up into each lantern until it
  // flares; at dawn, as they go off, he goes round again putting them out. He walks on round the
  // block from side to side. The lamps come on with the sun (atmosphere.ts glowAt), so he
  // comes while they are part way on, and the last LL_LIT lamps he has seen to on his side stay
  // lit (or out) whatever the rest show.
  lamplighter: {
    w: (d, c) => (vic(c) && d !== "industrial" && (c.hour >= 12 ? c.glow > 0.02 && c.glow < 0.85 : c.glow > 0.15 && c.glow < 0.98) ? 3 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.a0 + 4 + r() * Math.max(0, sp.a1 - sp.a0 - 16); v.n = LL_N;
      v.c.push(pick(r, [0x3a3a30, 0x2e3440, 0x4a3e30]), pick(r, [0x2e2e2a, 0x3a3426]), pick(r, SKINS), pick(r, HAIRS), pick(r, [0x2a2a2a, 0x3a3428]));
      const l = nextLamp(c, v, v.a);
      v.st = [0, v.a, 0, l ? l[0] : 1e9, l ? l[1] : -2.6, ...Array(2 * LL_LIT).fill(1e9)]; v.pst = v.st.slice();
      return true;
    },
    // (st: walking (0) or at a lamp (1), how far along, when he reached it, the lamp ahead's a and
    // n, then the a and n of each lamp he has seen to on this side, the latest first.)
    step(v, c) {
      if (v.st[0] === 0) {
        v.st[1] += 1.1 * SIM_DT;
        if (v.st[1] >= v.st[3] - 0.5) { v.st[0] = 1; v.st[1] = v.st[3] - 0.5; v.st[2] = v.t; return; }
        const side = v.side;
        roundCorner(v);
        if (v.side !== side) { const l = nextLamp(c, v, v.st[1]); v.st[3] = l ? l[0] : 1e9; v.st[4] = l ? l[1] : -2.6; v.st.fill(1e9, 5); v.pst = v.st.slice(); }
      } else if (v.t - v.st[2] > LAMP_T) {
        const l = nextLamp(c, v, v.st[1] + 1);
        v.st.splice(5, 0, v.st[3], v.st[4]); v.st.length = 5 + 2 * LL_LIT;
        v.st[0] = 0; v.st[3] = l ? l[0] : 1e9; v.st[4] = l ? l[1] : -2.6;
        v.pst = v.st.slice();   // (the lamps move along the list, so they are never blended)
      }
    },
    draw(v, F, t, D) {
      const S = D.st, a = S[1], lt = S[0] === 1 ? t - S[2] : -1, [x, z] = pathPt(v, a, v.n), h0 = sidePathYaw(v, a);
      const up = lt < 0 ? 0 : vEase(ramp(lt, 0.4, 1.4)) * (1 - vEase(ramp(lt, LAMP_T - 1.2, LAMP_T - 0.2)));
      const [lx, lz] = pathPt(v, S[3], S[4]), yaw = h0 + angleDiff(yawTo(lx - x, lz - z) - h0) * up, w = walkSwing(a), moving = lt < 0;
      const sw = moving ? w.arms[0] : 0.05;
      F.person({ x, z, yaw, y: Y0 + (moving ? w.bob : 0), legs: moving ? w.legs : [0, 0], arms: [lerp(sw, 2.35, up), lerp(0.75, 2.55, up)], fore: [lerp(sw, 2.6, up), lerp(1.5, 2.85, up)], nod: -0.45 * up,
        dress: "cap", shirt: v.c[0], pants: v.c[1], skin: v.c[2], hair: v.c[3], hat: v.c[4] });
      // The pole: carried upright, leaning forward; raised, its tip in the lantern.
      const hx = (F.handL[0] + F.handR[0]) / 2, hy = (F.handL[1] + F.handR[1]) / 2, hz = (F.handL[2] + F.handR[2]) / 2;
      const tx = lerp(hx + Math.cos(yaw) * 0.35, lx, up), ty = lerp(hy + 1.9, LAMP_Y[0] + 0.05, up), tz = lerp(hz - Math.sin(yaw) * 0.35, lz, up);
      const dx = tx - hx, dy = ty - hy, dz = tz - hz, L = Math.hypot(dx, dy, dz) || 1;
      F.seg(hx - dx / L * 0.5, hy - dy / L * 0.5, hz - dz / L * 0.5, tx, ty, tz, 0.035, 0x5a4026);
      F.box(tx, ty, tz, 0.06, 0.08, 0.06, yaw, 0, 0xb8963a);
      const dusk = D.hour >= 12;
      if (dusk) F.glow(tx, ty + 0.07, tz, 0.035, 0.06, 0.035, 0, 0xffc060);
      // The lamp he is at, from when the gas catches (or goes out), and those he has seen to: lit
      // at dusk (flaring as it catches) and out at dawn, whatever the street's lamps show. Each is
      // two boxes over vicLamp's lantern (victorian-street.ts), its narrow foot and its wide top.
      const lamp = (la: number, ln: number, k: number) => {
        if (la > 1e8) return;
        const [px, pz] = pathPt(v, la, ln), s = 1 + 0.25 * k, q = h0;
        for (const [y, h, w] of [[3.42, 0.36, 0.27], [3.85, 0.56, 0.38]]) {
          if (dusk) F.glow(px, Y0 + y, pz, w * s, h, w * s, q, 0xffe2a0); else F.box(px, Y0 + y, pz, w, h, w, q, 0, LL_GLASS);
        }
      };
      if (lt > 1.4) lamp(S[3], S[4], dusk ? 1 - ramp(lt, 1.4, 2.4) : 0);
      for (let i = 0; i < LL_LIT; i++) lamp(S[5 + 2 * i], S[6 + 2 * i], 0);
    },
    foot: (v) => [v.st[1] - 0.5, v.st[1] + 0.5, LL_N - 0.4, LL_N + 0.4],
  },

  // A master sweep in sooty black and a battered top hat goes round the block with his rods over
  // his shoulder and the round brush on their end, his lad at his heels with the soot sack. (The
  // lad is fourteen or so: the Chimney Sweepers Act of 1875 put an end to climbing boys.)
  sweep: {
    w: (d, c) => (vic(c) && city(d, "residential", "commercial", "downtown") && day(c, 7, 16) && c.w.storm < 0.5 ? 1.6 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.a0 + 6 + r() * Math.max(0, sp.a1 - sp.a0 - 22); v.n = -1.2;
      v.c.push(pick(r, SKINS), pick(r, SKINS), pick(r, HAIRS));
      v.st = [0, v.a]; v.pst = [0, v.a];
      return true;
    },
    step(v) { v.st[1] += 0.95 * SIM_DT; roundCorner(v); },
    draw(v, F, t, D) {
      const a = D.st[1], [x, z] = pathPt(v, a, v.n), yaw = sidePathYaw(v, a), w = walkSwing(a), soot = (c: number) => shade(c, 0.55);
      const fx = Math.cos(yaw), fz = -Math.sin(yaw);
      F.person({ x, z, yaw, y: Y0 + w.bob, legs: w.legs, arms: [w.arms[0], 1.25], fore: [w.arms[0], 2.7], dress: "frock", vicHat: "top", shirt: 0x1e1e1e, pants: 0x262422, coat: 0x2a2826, hat: 0x1a1a1a, skin: soot(v.c[0]), hair: 0x111111 });
      // The rods: from the hand at the shoulder, back and up, the brush head on their far end.
      const hd = F.handR, ex = hd[0] - fx * 1.3, ey = hd[1] + 0.75, ez = hd[2] - fz * 1.3;
      F.seg(hd[0] + fx * 0.15, hd[1] - 0.08, hd[2] + fz * 0.15, ex, ey, ez, 0.05, 0x3a2e22);
      F.box(ex, ey, ez, 0.06, 0.55, 0.55, yaw, -0.5, 0x141414); F.box(ex, ey, ez, 0.07, 0.55, 0.55, yaw, -0.5 + Math.PI / 4, 0x1e1e1e, 0);
      // The lad, a step behind on the building side, the sack over his shoulder on his back.
      const LS = 0.8, [bx, bz] = pathPt(v, a - 1.3, v.n + 0.55), by = sidePathYaw(v, a - 1.3), wb = walkSwing(a * 1.12 + 1);
      F.person({ x: bx, z: bz, yaw: by, s: LS, y: Y0 + wb.bob, legs: wb.legs, arms: [wb.arms[0], 2.4], fore: [wb.arms[0], 3.0], dress: "boy", shirt: 0x2a2826, pants: 0x222020, hat: 0x1a1a1a, skin: soot(v.c[1]), hair: v.c[2] });
      const bfx = Math.cos(by), bfz = -Math.sin(by);
      F.box(bx - bfx * 0.24 * LS, Y0 + wb.bob + 1.32 * LS, bz - bfz * 0.24 * LS, 0.22 * LS, 0.42 * LS, 0.28 * LS, by, 0.2, 0x3a3834);
    },
  },

  // A newsboy at the kerb cries the paper, a copy waved over his head and the bill board propped
  // beside him; now and then someone stops, buys one and walks on.
  newsboy: {
    w: (d, c) => (vic(c) && city(d, "downtown", "commercial") && c.hour >= 6 && c.hour < 19 ? 2 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 1.6, -2.8, -1.6, r);
      if (a === null) return false;
      v.a = a; v.n = -2.2; cast(r, v.c);
      return true;
    },
    step(v, c, V) {
      for (let i = 0; i < NEWS_BUYERS; i++) { const t0 = newsT(i); if (v.t > t0 + 10.5) release(v, i, V, { a: v.a + 0.8 - 2.4, n: -1.0, dir: -1, ...extra(v, i) }); }
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0);
      // The bill on its board, and the bundle of papers at his feet.
      // (The board is an A-frame, a bill on each face, one to the street and one to the buildings.)
      for (const k of [-1, 1]) {
        const [x, z] = P(f, v.a - 0.75, v.n + k * 0.12), yaw = k < 0 ? toStreet(f) : toBldg(f);
        F.box(x, Y0 + 0.42, z, 0.04, 0.84, 0.52, yaw, 0.15, 0x3a2a1c); F.box(x, Y0 + 0.47, z, 0.05, 0.64, 0.44, yaw, 0.15, 0xece4d0);
        for (const y of [0.64, 0.52, 0.4]) F.box(x + Math.cos(yaw) * (0.43 - y) * 0.15, Y0 + y, z - Math.sin(yaw) * (0.43 - y) * 0.15, 0.06, y > 0.6 ? 0.08 : 0.04, 0.34, yaw, 0.15, 0x1a1a1a);
      }
      { const [x, z] = P(f, v.a + 0.45, v.n - 0.15); F.box(x, Y0 + 0.08, z, 0.32, 0.16, 0.42, f.h0, 0, 0xdcd4c0); F.box(x, Y0 + 0.08, z, 0.33, 0.03, 0.43, f.h0, 0, 0x8a6a3a); }
      // The boy: a paper up over his head as he cries it, turning to look along the street; handing
      // one over to a buyer.
      const cyc = t % 3.4, cry = cyc < 1.8 ? Math.sin(cyc / 1.8 * Math.PI) : 0;
      let sell = 0;
      for (let i = 0; i < NEWS_BUYERS; i++) { const u = t - newsT(i) - 6; if (u > 0 && u < 2.5 && !(v.rel & (1 << i))) sell = Math.sin(u / 2.5 * Math.PI); }
      const [x, z] = P(f, v.a, v.n), look = Math.sin(t * 0.45) * 0.7 * (1 - sell);
      F.person({ x, z, s: 0.64, yaw: toBldg(f) + (sell ? 0.6 * sell : 0), arms: [0.2, lerp(lerp(0.15, 2.8, cry), 1.3, sell)], fore: [0.9, lerp(lerp(0.15, 3.0, cry), 1.4, sell)], turn: look, nod: -0.25 * cry, dress: "boy", ...cs, shirt: RAGS[v.seed % RAGS.length], pants: 0x3a3430, hat: 0x4a4238 });
      const hd = F.handR; F.box(hd[0], hd[1] + 0.08, hd[2], 0.04, 0.24, 0.17, toBldg(f), 0.3, 0xece4d0);
      const hl = F.handL; F.box(hl[0], hl[1] - 0.02, hl[2], 0.12, 0.26, 0.3, toBldg(f), 0, 0xb8a888);   // the bag
      // The buyers: along from up the street, a stop at the boy, on again.
      for (let i = 0; i < NEWS_BUYERS; i++) {
        const u = t - newsT(i);
        if (u < 0 || u >= 10.5 || (v.rel & (1 << i))) continue;
        const ab = u < 6 ? v.a + 8 - u * 1.2 : u < 8.5 ? v.a + 0.8 : v.a + 0.8 - (u - 8.5) * 1.2, nb = u < 4.5 ? -1.0 : u < 6 ? lerp(-1.0, -1.5, (u - 4.5) / 1.5) : u < 8.5 ? -1.5 : lerp(-1.5, -1.0, Math.min(1, (u - 8.5) / 1.5));
        const moving = u < 6 || u > 8.5, ws = walkSwing(u * 1.2), [bx, bz] = P(f, ab, nb);
        F.person({ x: bx, z: bz, yaw: u > 4.8 && u < 8.5 ? toStreet(f) - 0.5 : along(f, -1), y: Y0 + (moving ? ws.bob : 0), legs: moving ? ws.legs : [0, 0], arms: moving ? ws.arms : [0.1, 0.7], fore: moving ? null : [0.1, 1.45], ...extra(v, i) });
      }
    },
    foot: (v) => [v.a - 0.9, v.a + 0.8, -2.8, -1.6],
  },

  // An organ grinder at the kerb turns the crank of his barrel organ; his monkey in its red
  // jacket and fez sits on top, and now and then hops down holding out its tin cup.
  organ: {
    w: (d, c) => (vic(c) && city(d, "commercial", "downtown", "residential", "park") && !wet(c) && day(c, 10, 19) ? 1.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 1.8, -2.9, -1.7, r);
      if (a === null) return false;
      v.a = a; v.n = -1.9; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), yaw = toStreet(f), fx = Math.cos(yaw), fz = -Math.sin(yaw), ON = -2.5;
      // The organ on its pole, its front to the street: a mahogany case, its gilt front panel, the crank.
      const [ox, oz] = P(f, v.a, ON), OY = Y0 + 0.98;
      F.box(ox, Y0 + 0.36, oz, 0.07, 0.72, 0.07, yaw, 0, 0x2a1e14);
      F.box(ox, OY, oz, 0.38, 0.5, 0.62, yaw, 0, 0x5a2a1a);
      F.box(ox + fx * 0.195, OY + 0.02, oz + fz * 0.195, 0.01, 0.34, 0.48, yaw, 0, 0xc89a40);
      for (let i = 0; i < 5; i++) { const [px, pz] = P(f, v.a - 0.18 + i * 0.09, ON - 0.205); F.box(px, OY + 0.02, pz, 0.012, 0.26 - Math.abs(i - 2) * 0.05, 0.03, yaw, 0, 0x8a6a2a); }
      const ang = t * 5, [cx, cz] = P(f, v.a + 0.36, ON), crX = cx - fx * Math.cos(ang) * 0.11, crY = OY + Math.sin(ang) * 0.11, crZ = cz - fz * Math.cos(ang) * 0.11;
      F.seg(cx, OY, cz, crX, crY, crZ, 0.03, 0x3a3a3a);
      // The grinder behind it, turning the crank.
      const [gx, gz] = P(f, v.a + 0.2, v.n);
      F.person({ x: gx, z: gz, yaw, arms: [0.35, 0.95 + Math.sin(ang) * 0.25], fore: [0.9, 1.45 + Math.cos(ang) * 0.3], foreOut: [0, -0.15], turn: Math.sin(t * 0.3) * 0.4, dress: "sack", vicHat: "bowler", ...cs, shirt: RAGS[(v.seed >> 3) % RAGS.length], pants: 0x3a3430, hat: 0x2a2622 });
      // The monkey: on the organ, then down beside it with its cup held up, and back.
      const k = t % 14, hop = (u: number) => Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * 0.5;
      const top: [number, number, number] = [ox, OY + 0.25, oz], [sx, sz] = P(f, v.a - 0.75, ON + 0.1), ground: [number, number, number] = [sx, Y0, sz];
      const u = k < 6 ? 0 : k < 7 ? k - 6 : k < 10 ? 1 : k < 11 ? 11 - k : 0, e = vEase(u), arc = k >= 6 && k < 7 ? hop(k - 6) : k >= 10 && k < 11 ? hop(k - 10) : 0;
      const mx = lerp(top[0], ground[0], e), my = lerp(top[1], ground[1], e) + arc, mz = lerp(top[2], ground[2], e), cup = k > 7.2 && k < 9.8;
      monkey(F, mx, my, mz, k < 6 ? yaw + Math.sin(t) * 0.5 : yaw - 0.6, t, cup);
    },
    foot: (v) => [v.a - 1.0, v.a + 0.9, -2.9, -1.5],
  },

  // Punch and Judy in the park: a striped booth on the grass by the pavement, Punch and Judy up on
  // its playboard, Punch's slapstick swinging, and children in front laughing at every whack.
  punch: {
    w: (d, c) => (vic(c) && d === "park" && !wet(c) && !c.snow && day(c, 11, 18) && c.season !== "winter" ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 3.4, 0.8, 5.2, r, sp.a0 + 4, sp.a1 - 4);
      if (a === null) return false;
      v.a = a; v.n = 3.9;
      for (let i = 0; i < 6; i++) cast(r, v.c);
      for (let i = 0; i < 6; i++) v.c.push((r() - 0.5) * 2.4, 1.2 + r() * 0.9, r() * 6);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), yaw = toStreet(f);
      // The booth: striped cloth round a frame, the opening and its playboard, the name board on top.
      for (let i = 0; i < 6; i++) { const [x, z] = P(f, v.a - 0.55 + 0.1 + i * 0.18, v.n - 0.4); F.box(x, Y0 + 1.2, z, 0.04, 2.4, 0.18, yaw, 0, i % 2 ? 0xf2ece0 : 0xb82a2a); }
      for (const k of [-1, 1]) { const [x, z] = P(f, v.a + k * 0.55, v.n); F.box(x, Y0 + 1.2, z, 0.8, 2.4, 0.04, yaw, 0, k > 0 ? 0xb82a2a : 0xf2ece0); }
      { let [x, z] = P(f, v.a, v.n + 0.4); F.box(x, Y0 + 1.2, z, 0.04, 2.4, 1.14, yaw, 0, 0xb82a2a);
        [x, z] = P(f, v.a, v.n - 0.43); F.box(x, Y0 + 1.78, z, 0.03, 0.5, 0.82, yaw, 0, 0x1a1418);
        [x, z] = P(f, v.a, v.n - 0.47); F.box(x, Y0 + 1.53, z, 0.12, 0.05, 0.96, yaw, 0, 0x2a5a3a);
        [x, z] = P(f, v.a, v.n - 0.43); F.box(x, Y0 + 2.6, z, 0.06, 0.32, 1.0, yaw, 0, 0xd8a838); F.box(x, Y0 + 2.6, z, 0.07, 0.08, 0.7, yaw, 0, 0x8a2a1a);
        [x, z] = P(f, v.a, v.n); F.box(x, Y0 + 2.43, z, 0.84, 0.06, 1.16, yaw, 0, 0x8a2a1a); }
      // The puppets: Punch on the left with his slapstick, Judy on the right ducking it.
      const cyc = t % 5, whack = cyc > 3.6 && cyc < 4.2 ? Math.sin((cyc - 3.6) / 0.6 * Math.PI) : 0, bob = Math.sin(t * 5) * 0.04;
      { const [x, z] = P(f, v.a - 0.2 + whack * 0.1, v.n - 0.48), y = Y0 + 1.66 + bob;
        F.box(x, y, z, 0.14, 0.22, 0.2, yaw, 0, 0xc0302a); F.box(x, y + 0.2, z, 0.14, 0.15, 0.14, yaw + 0.4, 0, 0xf0c0a0);
        F.box(x - Math.cos(yaw) * 0.09, y + 0.18, z + Math.sin(yaw) * 0.09, 0.08, 0.05, 0.05, yaw, 0.3, 0xe0907a);
        F.box(x, y + 0.31, z, 0.12, 0.14, 0.12, yaw, 0.5, 0xd8a838);
        const [sx, sz] = P(f, v.a + 0.05 + whack * 0.25, v.n - 0.52); F.seg(x, y + 0.08, z, sx, y + 0.1 + (1 - whack) * 0.35, sz, 0.04, 0x8a6a3a); }
      { const [x, z] = P(f, v.a + 0.22, v.n - 0.48), y = Y0 + 1.66 - whack * 0.12 + Math.sin(t * 4 + 1) * 0.03;
        F.box(x, y, z, 0.14, 0.22, 0.2, yaw, 0, 0x3a5a9a); F.box(x, y + 0.2, z, 0.13, 0.14, 0.13, yaw, 0, 0xf0c8a8); F.box(x, y + 0.29, z, 0.15, 0.07, 0.15, yaw, 0, 0xf4f0e8); }
      // The audience, laughing at the whack.
      for (let i = 0; i < 6; i++) {
        const o = 24 + i * 3, da = v.c[o], dn = v.c[o + 1], ph = v.c[o + 2], laugh = whack > 0 ? whack * 0.12 : 0, [x, z] = P(f, v.a + da, v.n - dn - 0.4);
        const adult = i === 5;
        F.person({ x, z, s: adult ? 1 : 0.6, yaw: toBldg(f) + Math.sin(t * 0.4 + ph) * 0.15, y: Y0 + laugh * (1 + (i % 2)), arms: whack > 0.3 && !adult ? [2.4, 2.6] : [0.1, 0.1], armOut: [0.2, 0.2], nod: -0.35 + (adult ? 0.3 : 0), ...castAt(v, i) });
      }
    },
  },

  // A crossing sweeper by the corner sweeps the gutter clear where people cross, stooped over his
  // birch broom with both hands on it, swinging it from side to side, and straightens now and then
  // to touch his cap to someone going by, the broom in his other hand.
  crossingSweeper: {
    w: (d, c) => (vic(c) && city(d, "downtown", "commercial", "residential") && day(c, 7, 19) && !c.snow ? (wet(c) ? 2.4 : 1.2) : 0), trigger: 0,
    place(v, c, r, V) {
      const sp = spanOf(v.bx, v.bz, v.side), a = freeSpot(V, c, v.bx, v.bz, v.side, 1.4, -3, -2.0, r, sp.a1 - 3.6, sp.a1 - 1.6);
      if (a === null) return false;
      v.a = a; v.n = -2.55; cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), k = t % 12, tip = k > 9 ? Math.sin(Math.min(1, (k - 9) / 2.5) * Math.PI) : 0;
      const stroke = Math.sin(t * 2.6), [x, z] = P(f, v.a, v.n), yaw = toStreet(f);
      // A little heap of what he has swept, along the gutter.
      for (let i = 0; i < 3; i++) { const [mx, mz] = P(f, v.a - 0.9 - i * 0.18, -3.15); F.box(mx, 0.04, mz, 0.22, 0.06 + i * 0.02, 0.2, f.h0 + i, 0, 0x4a3a2a); }
      // He swings from the hips with the stroke: his left hand high on the handle by his chest, his
      // right low on it and out in front, the broom across his body to its head in the gutter
      // ahead and to his right. Touching his cap, he lets go with his right and straightens.
      const sy = yaw + stroke * 0.32 * (1 - tip);
      F.person({ x, z, s: 0.74, yaw: sy, lean: lerp(0.35, 0.05, tip), arms: [0.1, lerp(0.8, 1.7, tip)], fore: [2.3, lerp(0.8, 3.5, tip)], armOut: [-0.35, lerp(-0.2, 0.25, tip)], nod: lerp(0.35, -0.1, tip), dress: "boy", ...cs, shirt: RAGS[(v.seed >> 5) % RAGS.length], pants: 0x3a3226, hat: 0x3a342a });
      // The broom: a bundle of birch twigs bound on a handle, its tips on the setts, the handle up
      // through the left hand (and the right, which lies on its line while he sweeps).
      const hl = F.handL, fx = Math.cos(sy), fz = -Math.sin(sy), hx = x + fx * 0.9 + Math.sin(sy) * 0.35, hz = z + fz * 0.9 + Math.cos(sy) * 0.35;
      const dx = hl[0] - hx, dy = hl[1] - 0.02, dz = hl[2] - hz, L = Math.hypot(dx, dy, dz), ux = dx / L, uy = dy / L, uz = dz / L;
      F.seg(hx, 0.02, hz, hx + ux * 0.45, 0.02 + uy * 0.45, hz + uz * 0.45, 0.15, 0x6a5a3a);
      F.seg(hx + ux * 0.4, 0.02 + uy * 0.4, hz + uz * 0.4, hl[0] + ux * 0.12, hl[1] + uy * 0.12, hl[2] + uz * 0.12, 0.03, 0x8a6a40);
    },
    foot: (v) => [v.a - 0.7, v.a + 0.7, -3, -2.0],
  },

  // A flower seller by a shop front, her baskets of posies at her feet and one on her arm, holds a
  // bunch out to whoever passes.
  flowers: {
    w: (d, c) => (vic(c) && city(d, "commercial", "downtown") && !wet(c) && day(c, 8, 18) && c.season !== "winter" ? 1.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 1.8, -1.7, 0, r);
      if (a === null) return false;
      v.a = a; v.n = -0.45; cast(r, v.c);
      for (let i = 0; i < 14; i++) v.c.push(pick(r, BLOOMS));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cs = castAt(v, 0), yaw = toStreet(f);
      // Two flat baskets, heaped with bunches.
      for (const [da, dn, i0] of [[-0.5, -1.0, 0], [0.45, -1.05, 7]] as const) {
        const [bx, bz] = P(f, v.a + da, dn); F.box(bx, Y0 + 0.08, bz, 0.62, 0.16, 0.62, f.h0, 0, 0xa0804a);
        for (let i = 0; i < 6; i++) { const [px, pz] = P(f, v.a + da + ((i % 3) - 1) * 0.18, dn + (Math.floor(i / 3) - 0.5) * 0.24); F.box(px, Y0 + 0.2, pz, 0.15, 0.09, 0.15, f.h0 + i, 0, v.c[4 + i0 + i]); }
        F.box(bx, Y0 + 0.24, bz, 0.08, 0.05, 0.08, 0, 0, 0x4a7a3a);
      }
      // Her: a posy held out, turning to the passers-by; a basket on her other arm.
      const offer = 0.5 + 0.5 * Math.sin(t * 0.9), look = Math.sin(t * 0.5) * 0.8, [x, z] = P(f, v.a, v.n);
      F.person({ x, z, yaw: yaw + look * 0.4, arms: [0.55, lerp(0.6, 1.4, offer)], fore: [1.5, lerp(0.9, 1.5, offer)], foreOut: [-0.2, 0], turn: look * 0.6, dress: "woman", vicHat: (v.seed & 1) ? "wide" : "bonnet", ...cs, shirt: shade(cs.shirt, 0.6), pants: shade(cs.pants, 0.7), coat: [0x8a3a3a, 0x6a5a3a, 0x3a4a6a][v.seed % 3], hat: 0xc8a870 });
      const hr = F.handR; F.box(hr[0], hr[1] + 0.08, hr[2], 0.12, 0.12, 0.12, 0, 0, v.c[4 + 13]); F.box(hr[0], hr[1] - 0.02, hr[2], 0.03, 0.1, 0.03, 0, 0, 0x4a7a3a);
      const hl = F.handL; F.box(hl[0], hl[1] - 0.06, hl[2], 0.3, 0.14, 0.2, yaw, 0, 0xa0804a); F.box(hl[0], hl[1] + 0.03, hl[2], 0.24, 0.06, 0.16, yaw, 0, v.c[4 + 3]);
    },
    foot: (v) => [v.a - 0.9, v.a + 0.9, -1.4, 0],
  },

  // The muffin man goes round the block with his tray on his head, a hand up to steady it, ringing
  // his handbell.
  muffin: {
    w: (d, c) => (vic(c) && city(d, "residential", "commercial") && ((c.hour >= 8 && c.hour < 11) || (c.hour >= 15 && c.hour < 18)) && c.w.rain < 0.6 ? 1.6 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      v.a = sp.a0 + 6 + r() * Math.max(0, sp.a1 - sp.a0 - 22); v.n = -1.1; cast(r, v.c);
      v.st = [0, v.a]; v.pst = [0, v.a];
      return true;
    },
    step(v) { v.st[1] += 0.9 * SIM_DT; roundCorner(v); },
    draw(v, F, t, D) {
      const a = D.st[1], [x, z] = pathPt(v, a, v.n), yaw = sidePathYaw(v, a), w = walkSwing(a), cs = castAt(v, 0), ring = Math.max(0, Math.sin(t * 9));
      F.person({ x, z, yaw, y: Y0 + w.bob * 0.6, legs: w.legs, arms: [2.75, 0.9 + ring * 0.35], fore: [3.05, 1.5 + ring * 0.4], armOut: [0.25, 0], dress: "sleeves", vicHat: "none", ...cs, shirt: 0xece6da, pants: shade(cs.pants, 0.6), coat: 0xe2dccc });
      // The tray on his head under its cloth, and the bell.
      const hd = F.head, ty = hd[1] + 0.17;
      F.box(hd[0], ty, hd[2], 0.5, 0.05, 0.75, yaw, 0, 0x7a5a3a); F.box(hd[0], ty + 0.07, hd[2], 0.44, 0.09, 0.68, yaw, 0, 0xf0ece0);
      const hr = F.handR; F.box(hr[0], hr[1] - 0.06, hr[2], 0.09, 0.1, 0.09, yaw, ring * 0.6, 0xc8a040); F.box(hr[0], hr[1] + 0.03, hr[2], 0.03, 0.08, 0.03, yaw, 0, 0x2a1e14);
    },
  },

  ...PVG_KINDS,
};

// Moving along a block side (the pack, the sled): a point `a` along it, round the next corner
// clockwise if past its end, and the heading there.
function pathPt(v: Vig, a: number, n: number): [number, number] {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  const q = a <= end ? G.facePt(f, a, n, _gb) : G.facePt(G.nextFace(f), start + (a - end), n, _gb);
  return [q.x, q.z];
}
function sidePathYaw(v: Vig, a: number) {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  return a <= end ? G.facePt(f, a, 0, _gb).h : G.facePt(G.nextFace(f), start + (a - end), 0, _gb).h;
}
// Past the corner at the end of its side (the pack, the sled): on round the block, onto the next
// side's frame.
export function roundCorner(v: Vig) {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  if (v.st[1] <= end) return;
  const g = G.nextFace(f);
  v.side = G.sideOf(g); v.st[1] = start + (v.st[1] - end);
  v.pst = v.st.slice();
}
// The pack's bolts: one every 21 s or so, 3.5 s long (0..1, eased in and out).
function dragAt(t: number) { const k = (t - 9) % 21; return t < 9 ? 0 : k < 3.5 ? Math.sin(Math.min(1, k / 0.4) * Math.PI / 2) * (1 - ramp(k, 3.0, 3.5)) : 0; }
function squirrelAt(t: number) { const k = (t - 9) % 21; return t < 9 || k > 1.2 ? -1 : k / 1.2; }
function walkU(t: number, sp: number, t0: number) { return -0.8 + (t - 18.5) * sp + 0 * t0; }
function umbU(t: number) { return t < 8 ? t * 1.15 : t < 11.4 ? 8 * 1.15 + (t - 8) * 0.15 : 8 * 1.15 + 3.4 * 0.15 + (t - 11.4) * 1.15; }
// The guard's crosswalk: where it lands on the far side, in the side's frame (as the crowd's).
function guardCross(G: CityGraph, f: number): [number, number] { const cr = crossing(G, f, true); return cr ? [cr.a, cr.n] : [G.faceLen(f) + G.faceA0(f) - 0.85, -0.85]; }
function guardKids(v: Vig, g: number) { return 3 + Math.floor(hash2(v.seed, g, 0, 0x6d) * 4); }
function vWalkPose(ph: number): Partial<Body> { const w = walkSwing(ph); return { legs: w.legs, arms: w.arms, y: CURB_H + w.bob }; }
// The node nearest (x, z), among those anchored in the map tiles round it.
function nearestNode(G: CityGraph, x: number, z: number): CNode | null {
  let best: CNode | null = null, bd = Infinity;
  const gx = Math.floor(x / TILE), gz = Math.floor(z / TILE);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
    for (const id of G.tile(gx + dx, gz + dz).nodes) { const n = G.nodes[id], d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  return best;
}
// Whether street `id` runs under the freeway, by the plan's grid-street test (for an
// axis-aligned street between keyed nodes; the graph's own tag covers the rest).
function freewayGrid(plan: CityPlan, id: number) {
  const G = plan.graph, st = G.streets[id], a = G.nodes[st.n0], b = G.nodes[st.n1];
  if (st.k !== 0) return false;
  const ew = Math.abs(Math.sin(st.h0)) < 1e-6, ns = Math.abs(Math.cos(st.h0)) < 1e-6;
  if (!ew && !ns) return false;
  return plan.freewayStreet(ew ? 0 : 1, Math.min(a.kx, b.kx), Math.min(a.kz, b.kz));
}
const THREE_CLAMP = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

// ---- the set -----------------------------------------------------------------------------------
const VIG_SPAWN = [40, 105], VIG_DESPAWN = 140, VIG_TRY = 1.5;
const TICKET_ROUND = 12;   // m round the corner the parking officer comes from (spawnTicket)
const TICKET_WALK_MAX = 45;   // m: the longest walk the officer takes to the cab (about 30 s more than the old 13 m)
const WANT: Record<District, number> = { downtown: 5, commercial: 5, park: 5, residential: 4, industrial: 1 };
const KINDS = Object.keys(K) as VK[];

export class Vignettes {
  readonly F: Figures;
  private list: Vig[] = [];
  private rng = new Rng(0x71c3);
  private rnd = this.rng.next;
  private tryT = 0;
  private ticketed = "";
  private logK = 0;
  readonly obstacles: Obstacle[] = [];   // people in the road (the crossing), for traffic
  adopt: ((p: Adopt) => void) | null = null;
  private G: CityGraph | null = null;   // the city's graph, from the last step (for drawing)

  constructor(F: Figures) { this.F = F; }

  clear() { this.list.length = 0; this.obstacles.length = 0; this.tryT = 0; }
  reset(seed: number) { this.clear(); this.rng.s = seed >>> 0; this.ticketed = ""; }
  save() { return { rng: this.rng.s, list: this.list, tryT: this.tryT, tk: this.ticketed }; }
  load(o: ReturnType<Vignettes["save"]>) { this.rng.s = o.rng; this.list = o.list; this.tryT = o.tryT; this.ticketed = o.tk; this.obstacles.length = 0; }

  // Whether a frontage rect on a block side overlaps a vignette already there.
  clashes(bx: number, bz: number, side: number, a0: number, a1: number, n0: number, n1: number) {
    for (const v of this.list) {
      if (v.bx !== bx || v.bz !== bz) continue;
      if (v.side !== side) continue;
      const fp = K[v.k].foot?.(v) ?? [v.a - 2, v.a + 2, -3, 0];
      if (fp[1] > a0 && fp[0] < a1 && fp[3] > n0 && fp[2] < n1) return true;
    }
    return false;
  }
  // A footprint pedestrians on this side should step round, within `ahead` of a (either way).
  blocker(bx: number, bz: number, side: number, a: number, dir: number, ahead = 4): [number, number, number, number] | null {
    for (const v of this.list) {
      if (v.bx !== bx || v.bz !== bz || v.side !== side) continue;
      const fp = K[v.k].foot?.(v);
      if (!fp) continue;
      const lo = dir > 0 ? a : a - ahead, hi = dir > 0 ? a + ahead : a;
      if (fp[1] > lo && fp[0] < hi) return fp;
    }
    return null;
  }

  step(inp: VigInput) {
    VG = this.G = inp.plan.graph;
    const c = this.ctx(inp, inp.simTime);
    for (const v of this.list) { v.pt = v.t; for (let i = 0; i < v.st.length; i++) v.pst[i] = v.st[i]; }
    // Gone: out of range or done.
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i], [x, z] = this.where(v);
      if (Math.hypot(x - c.focus.x, z - c.focus.z) > (DEBUG_VIGNETTE ? 1e9 : VIG_DESPAWN) || K[v.k].done?.(v)) this.list.splice(i, 1);
    }
    // Clocks: running, or waiting for the truck to come near.
    for (const v of this.list) {
      const kd = K[v.k];
      if (!v.on) { const [x, z] = this.where(v); if (kd.trigger <= 0 || DEBUG_VIGNETTE || Math.hypot(x - c.focus.x, z - c.focus.z) < kd.trigger) v.on = true; }
      if (DEBUG_VIGNETTE && c.simTime < DEBUG_SKIP_MINUTES * 60 + 1) continue;   // (test renders: from when the frames start)
      if (v.on) { v.t += SIM_DT; kd.step?.(v, c, this); }
    }
    // The truck parked at the kerb: a ticket, once a stop.
    if (inp.parked && !vic(c) && !story(c) && !sketch(c) && !popTown(c)) {   // (no parking officers in the Victorian, storybook, sketch or pop-up towns)
      const key = `${Math.round(inp.parked.cabX)},${Math.round(inp.parked.cabZ)}`;
      if (key !== this.ticketed && !this.list.some((v) => v.k === "ticket") && (DEBUG_VIGNETTE === "ticket" || this.rnd() < SIM_DT / 9)) { this.ticketed = key; this.spawnTicket(c, inp.parked); }
    }
    if ((this.tryT += SIM_DT) >= (DEBUG_VIGNETTE ? SIM_DT : VIG_TRY)) { this.tryT = 0; this.spawn(c); }
    if (DEBUG_VIGNETTE && VIG_LOG.out && (this.logK = (this.logK + 1) % 20) === 0) VIG_LOG.out(`VIG t=${inp.simTime.toFixed(1)} focus=${c.focus.x.toFixed(0)},${c.focus.z.toFixed(0)} d=${districtAt(c.plan, c.focus.x, c.focus.z)} hour=${c.hour.toFixed(1)} parked=${inp.parked ? 1 : 0} list=${this.list.map((v) => `${v.k}@${v.bx},${v.bz}/${v.side} a=${v.a.toFixed(1)} t=${v.t.toFixed(1)}`).join(" ")}`);
    // People in the road, for the traffic to wait for (the crossing).
    this.obstacles.length = 0;
    for (const v of this.list) {
      if (v.k === "guard" && v.st[0] === 1) {
        const f = frameOf(v.bx, v.bz, v.side, v.a), since = v.t - v.st[1], G = graph(), end = guardCross(G, f.f)[0] - 0.1;
        for (let a = G.faceA1(f.f) + 1; a < end; a += 2.5) if (since > 1.5 && since < 13) { const [x, z] = P(f, a, 1.7); this.obstacles.push({ x, z, r: 0.5 }); }
      }
    }
  }

  private ctx(inp: VigInput, t: number): Ctx {
    const cl = inp.plan.climate;
    const hour = CLOCK.hourAt(t), w = weatherMix(cl?.weather ?? "clear");
    return { ...inp, hour, glow: CLOCK.glowAt(hour, w), w, season: cl?.season ?? "summer", snow: !!cl?.snowCover };
  }
  private where(v: Vig): [number, number] {
    if (v.k === "courier") return [v.st[1], v.st[2]];
    const a = v.k === "dogPack" || v.k === "sled" || v.k === "lamplighter" || v.k === "sweep" || v.k === "muffin" || v.k === "stiltPet" || v.k === "hatStack" || v.k === "lanterns" ? v.st[1] : v.k === "umbrella" ? v.a - 10 + umbU(v.t) : v.a;
    return P(frameOf(v.bx, v.bz, v.side, v.a), a, v.n);
  }

  private spawn(c: Ctx) {
    const d0 = districtAt(c.plan, c.focus.x, c.focus.z), dbg = DEBUG_VIGNETTE as VK | "";
    if (dbg && this.list.some((v) => v.k === dbg)) return;
    if (!dbg && this.list.length >= WANT[d0]) return;
    const r = this.rnd, ang = r() * Math.PI * 2, dist = dbg ? 8 + r() * 260 : VIG_SPAWN[0] + r() * (VIG_SPAWN[1] - VIG_SPAWN[0]);
    const B = blockNear(c.plan.graph, c.focus.x + Math.cos(ang) * dist, c.focus.z + Math.sin(ang) * dist);
    if (!B) return;
    const bx = B.kx, bz = B.kz, d = c.plan.district(bx, bz);
    // A kind for here and now, not one already about.
    const ws = KINDS.map((k) => (dbg ? (k === dbg && weightOf(k, d, c) > 0 ? 1 : 0) : this.list.some((v) => v.k === k) ? 0 : weightOf(k, d, c)));
    let tot = ws.reduce((s, w) => s + w, 0);
    if (tot <= 0) return;
    let x = r() * tot, k: VK = KINDS[0];
    for (let i = 0; i < KINDS.length; i++) { x -= ws[i]; if (x < 0) { k = KINDS[i]; break; } }
    const side = Math.floor(r() * B.sides.length), seed = Math.floor(r() * 2 ** 31);
    const v: Vig = { k, bx, bz, side, a: faceSpan(c.plan.graph, B.sides[side]).mid, n: -1, t: 0, pt: 0, on: false, seed, c: [], st: [0, 0], pst: [0, 0], rel: 0 };
    if (!K[k].place(v, c, mulberry32(seed), this)) return;
    // Not where the truck can already see it pop in.
    const [vx, vz] = this.where(v);
    if (!dbg && Math.hypot(vx - c.focus.x, vz - c.focus.z) < VIG_SPAWN[0] - 8) return;
    if (!dbg && c.eye) {
      // (All of it: where it stands, and both ends of what it takes up of the pavement.)
      if (!outOfSight(c.plan.graph, c.eye, vx, vz)) return;
      const ft = K[k].foot?.(v);
      if (ft) { const f = frameOf(v.bx, v.bz, v.side, v.a); for (const a of [ft[0], ft[1]]) { const [x, z] = P(f, a, (ft[2] + ft[3]) / 2); if (!outOfSight(c.plan.graph, c.eye, x, z)) return; } }
    }
    if (v.pst.length !== v.st.length) v.pst = v.st.slice();
    this.list.push(v);
  }

  private spawnTicket(c: Ctx, p: KerbParked) {
    // The pavement beside the cab: the block side whose kerb lane it is in (among the blocks
    // anchored in the map tiles round it).
    const G = c.plan.graph, gx = Math.floor(p.cabX / TILE), gz = Math.floor(p.cabZ / TILE);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const id of G.tile(gx + dx, gz + dz).blocks) for (let side = 0; side < G.blocks[id].sides.length; side++) {
      const B = G.blocks[id], fc = B.sides[side], sp = faceSpan(G, fc), [a, n] = G.toFace(fc, p.cabX, p.cabZ), bx = B.kx, bz = B.kz;
      if (n > -sp.kerb - 3.5 && n < -sp.kerb - 0.2 && a > sp.a0 + 3 && a < sp.a1 - 3 && B.inCity) {
        const h = G.facePt(fc, a, 0, _ga).h, s = Math.cos(angleDiff(p.h - h)) > 0 ? 1 : -1;
        const r = mulberry32(Math.floor(this.rnd() * 2 ** 31));
        const v: Vig = { k: "ticket", bx, bz, side, a, n: -1, t: 0, pt: 0, on: true, seed: 1, c: [], st: [0, 1, p.cabX, p.cabZ], pst: [0, 1, p.cabX, p.cabZ], rel: 0 };
        v.c.push(0x2f4f7f, 0x1f2f55, pick(r, SKINS), pick(r, HAIRS), s);
        // The officer's way up to the cab: from round the corner behind it, out of sight down the
        // side street (TICKET_ROUND m), so they come into view round the building, not from nowhere
        // on the pavement. With no such way (no side street, a corner in view, or so far that the
        // truck may be gone before they get there): no ticket this stop.
        const g = s > 0 ? G.prevFace(fc) : G.nextFace(fc);
        if (g < 0 || !B.faces.includes(g)) return;
        const sg = faceSpan(G, g), from = s > 0 ? sg.a1 - TICKET_ROUND : sg.a0 + TICKET_ROUND;
        if (sg.a1 - sg.a0 <= TICKET_ROUND + 1) return;
        const ga = s > 0 ? sg.a1 : sg.a0, fa = s > 0 ? sp.a0 + 0.5 : sp.a1 - 0.5, fg = frameOfFace(g), ff = frameOfFace(fc);
        const pts = [P(fg, from, -1.0), P(fg, ga, -1.0), P(ff, fa, -1.0), P(ff, a - s * 0.04, -1.0)];
        const len = ptsLen(pts.flat(), 0, pts.length);
        // (Out of sight of the truck itself: parked, it has no cameras riding along its way ahead
        // and behind, as outOfSight allows for, and one 25 m back sees down the side street.)
        if (len > TICKET_WALK_MAX || (c.eye && !G.sightBlocked(c.eye.x, c.eye.z, pts[0][0], pts[0][1]))) return;
        for (const q of pts) v.c.push(q[0], q[1]);
        v.t = v.pt = -Math.max(0, len - 12.96) / 1.08;
        this.list.push(v);
        return;
      }
    }
  }

  // Draw every vignette `alpha` of the way from its last step to this one.
  draw(alpha: number, time: number) {
    if (!this.G) return;
    VG = this.G;
    const F = this.F, hour = CLOCK.hourAt(time), dc: DrawCtx = { time, hour, night: night(hour) || hour < 6.5 || hour > 19.5, st: [] };
    F.begin();
    for (const v of this.list) {
      if (!F.room(120)) break;
      const t = v.on ? v.pt + (v.t - v.pt) * alpha : 0;
      const st = v.st.map((x, i) => (i === 0 || v.st[0] !== v.pst[0] ? x : v.pst[i] + (x - v.pst[i]) * alpha));
      dc.st = st;
      if (DEBUG_VIGNETTE && v.k === DEBUG_VIGNETTE) this.viewSt = st;   // (test renders: the debug camera follows it as drawn, not by steps)
      K[v.k].draw(v, F, t, dc);
    }
    F.end_();
  }

  private viewSt: number[] | null = null;   // (test renders: the debug vignette's state as last drawn, blended between steps)
  get count() { return this.list.length; }
  // Test renders: where to watch the debug vignette from (its point, the way along its
  // frontage and the way out to the street), and how far back and how high to look.
  view(): { x: number; z: number; fx: number; fz: number; ox: number; oz: number; back: number; y: number; look: number } | null {
    const v = this.list.find((u) => u.k === DEBUG_VIGNETTE) ?? null;
    if (!v || !this.G) return null;
    VG = this.G;
    const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = this.where(v);
    const far: Partial<Record<VK, [number, number, number]>> = { punch: [9, 2.2, 1.4], lamplighter: [7, 2.6, 2.2], washers: [13, 4, 9], kite: [24, 3, 6], taichi: [16, 4, 1], frisbee: [18, 4, 1], foodTruck: [14, 3, 1.4], courier: [9, 2.5, 1], dogPack: [9, 2.5, 0.6], fluffBird: [8, 4.5, 6], hatStack: [7, 2, 1.8], stiltPet: [7, 2, 0.8], ...PVG_VIEW };
    const [back, y, look] = far[v.k] ?? [5, 2.0, 0.8];
    if (v.k === "washers" && washPt[0] !== 0) { const [wx, wz] = washPt; return { x: wx, z: wz, fx: washF[0], fz: washF[1], ox: washF[2], oz: washF[3], back: back + washSeen[0], y, look: washSeen[1] }; }
    if (v.k === "ticket") return { x, z, fx: f.fx * v.c[4], fz: f.fz * v.c[4], ox: f.rx * 0.08, oz: f.rz * 0.08, back: 16, y: 2.2, look: 1.4 };   // (along the pavement, behind the officer)
    if (v.k === "paperboy") { const a = Math.min(v.c[4], v.a + v.t * PAPERBOY_PACE), g = frameOf(v.bx, v.bz, v.side, a), [px, pz] = P(g, a, v.n); return { x: px, z: pz, fx: g.fx, fz: g.fz, ox: -g.rx, oz: -g.rz, back: 7, y: 2.2, look: 0.8 }; }   // (with him along the pavement)
    if (v.k === "courier") { const S = this.viewSt?.length === v.st.length ? this.viewSt : v.st, h = S[3]; return { x: S[1], z: S[2], fx: Math.cos(h), fz: -Math.sin(h), ox: Math.sin(h), oz: Math.cos(h), back, y, look }; }
    return { x, z, fx: f.fx, fz: f.fz, ox: -f.rx, oz: -f.rz, back: back + Math.max(0, v.n), y, look };
  }
  kinds() { return this.list.map((v) => v.k); }
}

// For the close-up tool (tools/vignettes.ts): draw one kind's vignette on a frontage at a time,
// on a stand-in vignette; `st` its state.
export function drawVignette(F: Figures, v: Vig, t: number, D: Partial<DrawCtx> = {}) {
  K[v.k].draw(v, F, t, { time: t, hour: 12, night: false, st: v.st, ...D });
}
export function placeVignette(v: Vig, c: Partial<Ctx> & { plan: CityPlan }, V: Vignettes) {
  VG = c.plan.graph;
  const full: Ctx = { simTime: 0, prs: [], focus: { x: 0, z: 0 }, truck: [], cars: [], peds: [], parked: null, busy: new Set(), hour: 12, glow: 0, w: weatherMix("clear"), season: "summer", snow: false, ...c };
  return K[v.k].place(v, full, mulberry32(v.seed), V);
}
// How likely kind k is on a block of district d, here and now (Kind.w: 0, never there).
export function vignetteWeight(k: VK, d: District, c: Partial<Ctx> & { plan: CityPlan }) {
  VG = c.plan.graph;
  const full: Ctx = { simTime: 0, prs: [], focus: { x: 0, z: 0 }, truck: [], cars: [], peds: [], parked: null, busy: new Set(), hour: 12, glow: 0, w: weatherMix("clear"), season: "summer", snow: false, ...c };
  return weightOf(k, d, full);
}
export function stepVignette(v: Vig, c: Partial<Ctx> & { plan: CityPlan }, V: Vignettes) {
  VG = c.plan.graph;
  const full: Ctx = { simTime: v.t, prs: [], focus: { x: 0, z: 0 }, truck: [], cars: [], peds: [], parked: null, busy: new Set(), hour: 12, glow: 0, w: weatherMix("clear"), season: "summer", snow: false, ...c };
  for (let i = 0; i < v.st.length; i++) v.pst[i] = v.st[i];
  v.pt = v.t; v.t += SIM_DT; K[v.k].step?.(v, full, V);
}
export const VIG_KINDS = KINDS;
