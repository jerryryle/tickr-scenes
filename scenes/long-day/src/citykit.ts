// The pieces the city builders share: the trees, the frontages' spans and sign slots, the doors'
// spots, the flat roofs and awnings, and the paving tags of the city being built (city.ts).
import { pick, range } from "./rng.ts";
import { Batch } from "./geom.ts";
import { PLACED, toTile } from "./placed.ts";
import { place } from "./contents.ts";
import type { Recipe } from "./contents.ts";
import type { Quad } from "./geom.ts";
import type { DoorWay } from "./doorway.ts";
import { PAVE_ASPHALT, PAVE_CONCRETE } from "./paving.ts";
import { BARE, SNOW } from "./climate.ts";
import { SignAtlas } from "./signs.ts";
import { DC, pavementObstacle } from "./decor.ts";
import type { TankRoof } from "./decor.ts";
import { PK } from "./cityprobes.ts";
import type { StandLayout } from "./facilities.ts";
import { bareTree } from "./biomes.ts";
import { BLOCK, CURB_H, STREET } from "./grid.ts";
import { angleDiff, inPoly, polyDist } from "./citygraph.ts";
import { C, CS, CT } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { FRONT_NODE, FWD, faceYaw, frontPt, inset } from "./shapes.ts";
import { shade } from "./colour.ts";
import type { Rect } from "./shapes.ts";
import { CityPlan } from "./cityplan.ts";
import { GARAGE_DRIVE } from "./facilities.ts";
import { dockUsedBays, END_ON_HALF, facilityAt, hasSign, siteLayout } from "./facilities.ts";
import { interchangeDrive, interchangeFace } from "./interchange.ts";

// (The ground shader's tags for a street's road and its sidewalks in the city being built.)
export const roadTag = () => CT?.paving?.road ?? PAVE_ASPHALT;
export const walkTag = () => CT?.paving?.walk ?? PAVE_CONCRETE;
export const inTile = (x: number, z: number) => x >= 0 && x < BLOCK && z >= 0 && z < BLOCK;
// The rotation of the frame being drawn in, from the tile's.
export function frameRot() { let r = 0; for (const f of PLACED.frames) r += f.rot; return r; }
// (A plaza's or path's ground in a theme that tiles them (ThemeBuild.paving.plaza), in rows along
// the frame's x. Its caller sets the aux back after.)
export function whPave(g: Batch) { const t = CT?.paving?.plaza; if (t !== undefined) { const r = frameRot(); g.aux.set(Math.cos(r), -Math.sin(r), t); } }
// (A modern city's lots and lanes off the street are paved as its streets are: paving.ts
// applyModernPaving, `tag` its asphalt or its concrete. Its caller sets the aux back after.)
export function modernPave(g: Batch, tag: number) { if (!CT?.paving?.own) { const r = frameRot(); g.aux.set(Math.cos(r), -Math.sin(r), tag); } }
// A builder's own door for a block side (frontage a, n: the wall's face, and a height when it
// can't take the usual one), for kerbDoors.
// (`map`: while a site is drawn in the grid's frame on an anchored block, its side 0 is that
// block's anchor side, its frontage `delta` further on; its other sides are inside the block.)
// (`bx`, `bz`: the block whose doors are wanted; a tile draws others too, whose spots are not its.)
export const DOOR_SPOTS: { out: number[] | null; bx: number; bz: number; map: ((side: number, a: number) => [number, number] | null) | null } = { out: null, bx: 0, bz: 0, map: null };
export interface SpotLook { h?: number; half?: number; panel?: number; frame?: number; plain?: boolean; y?: number; look?: number; way?: DoorWay }
export const doorSpot = (side: number, a: number, n: number, o: SpotLook = {}) => {
  if (!DOOR_SPOTS.out || DC.cx !== DOOR_SPOTS.bx || DC.cz !== DOOR_SPOTS.bz) return;
  if (DOOR_SPOTS.map) { const m = DOOR_SPOTS.map(side, a); if (!m) return; [side, a] = m; }
  DOOR_SPOTS.out?.push(side, a, n, o.h ?? 0, o.half ?? 0, o.panel ?? -1, o.frame ?? -1, o.plain ? 1 : 0, o.y ?? -1, o.look ?? 0, ...(o.way ? [o.way.run, o.way.rise, o.way.land, o.way.tread, o.way.steps, o.way.half] : [0, 0, 0, 0, 0, 0]));
};
// A service door painted on a corner building's side wall, 1.2 m wide and 2.4 m high about t on the face P (a point t along it and e out from
// it, in the tile): deliveries on that street use it, and the door they open covers the painted one.
export function sideDoorSpot(P: (t: number, e: number) => readonly [number, number], t: number, panel: number, frame: number) {
  const [x, z] = P(t, 0), [ox, oz] = P(t, 1), side = Math.abs(oz - z) > 0.5 ? (oz < z ? 0 : 1) : ox < x ? 2 : 3;
  doorSpot(side, [x - 9, 69 - x, 69 - z, z - 9][side], [z - 18, 60 - z, x - 18, 60 - x][side], { h: 2.35, half: 0.52, panel, frame });
}
export const DOOR_HALF = 0.55, DOOR_H = 2.25, WIDE_DOOR_HALF = 1.2, WIDE_DOOR_H = 2.7;
// These give the window on each leaf of a front door that has them: its middle's height over the sill
// and its height, and on a one-leaf door its inset from the door's sides, on a two-leaf door its width.
export const DOOR_WIN = { y: 1.575, h: 0.65, inset: 0.15 }, WIDE_DOOR_WIN = { y: 1.8, w: 0.6, h: 0.6 }, DOOR_GLASS = 0x2a3644;
// A block side's frame is FRONT_NODE's (shapes.ts); FACE_OF gives the facadeBox side (+z, +x, -z,
// -x) that looks out to the street.
export const FACE_OF = [2, 0, 3, 1];
export function frontRect(side: number, a0: number, a1: number, n0: number, n1: number): Rect {
  const [x0, z0] = frontPt(side, a0, n0), [x1, z1] = frontPt(side, a1, n1);
  return { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) };
}
export function fspan(b: Batch, side: number, a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, color: number) {
  const r = frontRect(side, a0, a1, n0, n1);
  b.span(r.x0, y0, r.z0, r.x1, y1, r.z1, color);
}

// fspan with only the faces named in `faces`: F its front (towards the street), T its top, U its underside, L its end at a0,
// R its end at a1. The rest are inside or against something.
export function fpart(b: Batch, faces: string, side: number, a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, color: number) {
  const r = frontRect(side, a0, a1, n0, n1), [px, pz] = frontPt(side, 0, 0), bit = (a: number, n: number) => { const [x, z] = frontPt(side, a, n), dx = x - px, dz = z - pz; return dx > 0.5 ? 1 : dx < -0.5 ? 2 : dz > 0.5 ? 16 : 32; };
  const mask = (faces.includes("F") ? bit(0, -1) : 0) | (faces.includes("T") ? 4 : 0) | (faces.includes("U") ? 8 : 0) | (faces.includes("L") ? bit(-1, 0) : 0) | (faces.includes("R") ? bit(1, 0) : 0);
  b.boxFaces(mask, (r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, y1 - y0, r.z1 - r.z0, color);
}

// parkedTrailer draws a semi-trailer standing unhitched (a warehouse's yard, districts.ts; a deep
// dock, docksite.ts) in its site's own frame: `a` across it (its middle at `a`), `n` along it from
// its rear at `rear` to its nose at `front`, `y0` the ground's height. `span` draws a box over those
// ranges (in either order) and `at` turns (a, n) into world x, z; `aAlongX` says whether `a` runs
// along x. Its van body sits on a dark rail and has a lighter rim along the roof, logistic posts
// down its sides, corner posts at both ends and amber and red marker lamps. Under it stand the
// chassis rails, a slider with two axles of dual wheels, mud flaps, the rear bumper and the landing gear.
export type TrailerSpan = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, color: number) => void;
export function parkedTrailer(s: Batch, span: TrailerSpan, at: (a: number, n: number) => [number, number], aAlongX: boolean,
                              a: number, rear: number, front: number, y0: number, col: number) {
  const u = Math.sign(front - rear), len = Math.abs(front - rear), n = (k: number) => rear + u * k;
  const sp = (a0: number, a1: number, ya: number, yb: number, k0: number, k1: number, c: number) => span(a + a0, a + a1, y0 + ya, y0 + yb, n(k0), n(k1), c);
  const DARK = 0x2a2b2e, STEEL = 0x55585c, POST = 0x9a9ea3, AMBER = 0xf0a020, RED = 0xc01818;
  sp(-1.25, 1.25, 1.27, 3.92, 0, len, col);   // (This is the van body.)
  sp(-1.27, 1.27, 3.92, 4.08, 0, len, shade(col, 0.82));   // (This is its roof rim.)
  sp(-1.27, 1.27, 1.12, 1.27, 0, len, 0x45484c);   // (This is its bottom rail.)
  let m0 = s.mark();   // (From far off only the body, its rims and the wheels are drawn: Batch.fineFrom.)
  for (let k = 0.9; k < len - 0.4; k += 1.2) for (const e of [-1, 1]) sp(e * 1.25, e * 1.28, 1.27, 3.92, k - 0.05, k + 0.05, shade(col, 0.9));
  for (const e of [-1, 1]) for (const [k0, k1] of [[-0.04, 0.12], [len - 0.12, len + 0.03]]) sp(e * 1.13, e * 1.29, 1.1, 4.1, k0, k1, POST);   // (They reach a little past the rails' top and foot: shared planes flicker.)
  for (const o of [-0.9, 0, 0.9]) sp(o - 0.06, o + 0.06, 3.8, 3.9, len + 0.03, len + 0.07, AMBER);
  for (const e of [-1, 1]) { sp(e * 1.28, e * 1.31, 1.35, 1.47, len - 0.5, len - 0.38, AMBER); sp(e * 1.28, e * 1.31, 1.35, 1.47, 0.3, 0.42, RED); }
  for (const o of [-0.5, 0.5]) sp(o - 0.08, o + 0.08, 0.95, 1.12, 0.2, len - 0.4, DARK);   // (These are the chassis rails.)
  sp(-1.2, 1.2, 1.0, 1.12, len - 1.2, len, DARK);   // (This is the kingpin plate.)
  sp(-0.55, 0.55, 0.85, 1.12, 0.8, 3.6, DARK);   // (This is the slider.)
  s.fineFrom(m0);
  for (const k of [1.6, 2.85]) {
    for (const e of [-1, 1]) {
      const [wx, wz] = at(a + e * 0.93, n(k)), [hx, hz] = at(a + e * 1.215, n(k));
      s.cyl(wx, y0 + 0.5, wz, 0.5, 0.56, 0x1b1b1b, 8, aAlongX ? 0 : Math.PI / 2, aAlongX ? Math.PI / 2 : 0);
      s.cyl(hx, y0 + 0.5, hz, 0.24, 0.02, 0xa0a4a8, 6, aAlongX ? 0 : Math.PI / 2, aAlongX ? Math.PI / 2 : 0);
    }
  }
  m0 = s.mark();
  for (const e of [-1, 1]) sp(e * 0.66, e * 1.2, 0.2, 0.95, 0.96, 1.0, 0x151515);   // (These are the mud flaps.)
  sp(-1.15, 1.15, 0.45, 0.62, 0.05, 0.2, DARK);   // (This is the rear bumper with its two stays.)
  for (const o of [-0.7, 0.7]) sp(o - 0.05, o + 0.05, 0.62, 1.12, 0.22, 0.32, DARK);
  const g = len - 3.5;   // (The landing gear stands g along it.)
  for (const e of [-1, 1]) { sp(e * 0.9 - 0.08, e * 0.9 + 0.08, 0.12, 1.12, g - 0.08, g + 0.08, STEEL); sp(e * 0.9 - 0.16, e * 0.9 + 0.16, 0, 0.12, g - 0.16, g + 0.16, 0x3a3c40); }
  sp(-0.9, 0.9, 0.55, 0.65, g - 0.03, g + 0.03, STEEL);
  sp(1.0, 1.12, 0.82, 0.92, g - 0.02, g + 0.28, STEEL);   // (This is its crank.)
  s.fineFrom(m0);
}
// A sign quad on side `side` at frontage (a, n), facing (dx, dz) in chunk axes.
export function signQuad(quads: Quad[], uv: ReturnType<SignAtlas["uv"]>, side: number, a: number, n: number, y: number, w: number, h: number, dx: number, dz: number) {
  const [x, z] = frontPt(side, a, n);
  quads.push({ x, z, y, w, h, rotY: faceYaw(dx, dz), ...uv });
}
// Frontage `a` to the street segment's own `along` coordinate (see buildStreet).
export const frontAlong = (side: number, a: number) => (side === 0 || side === 3 ? 9 + a : 69 - a);
export function tree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number) {
  if (BARE.includes(color)) { bareTree(s, x, y, z, h, x * 1.7 + z); return; }
  // (Turned its own way: a face square to a wall beside it could share its plane. Its ends are open where the
  // crown covers its top, since its foot is on the ground.)
  s[r * 0.6 > h * 0.08 + 0.1 ? "tubeSeg" : "cyl"](x, y + h * 0.3, z, 0.16, h * 0.6, C.trunk, 5, 0, 0, x * 1.7 + z);
  // (Each crown turned by a hash of where it stands: turned by its position, trees in a row could
  // come out turned alike, as the crowns are symmetric, and their faces share planes.)
  const turn = (k: number) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k) * 43758.5453; return (v - Math.floor(v)) * Math.PI * 2; };
  // (The second, smaller crown set off from the first in the tree's own turn, and turned 1.12 rad
  // further: at that, no face of one is within 20 degrees of parallel to any of the other's, so
  // they never share a plane.)
  const t = turn(0), c = Math.cos(t), sn = Math.sin(t), dx = r * 0.35, dz = -r * 0.25;
  s.ico(x, y + h * 0.68, z, r, color, 0.9, t);
  const n0 = s.mark();
  s.ico(x + c * dx + sn * dz, y + h * 0.82, z - sn * dx + c * dz, r * 0.6, shade(color, 1.18), 0.9, t + 1.12);
  s.dropInside(n0, x, y + h * 0.68, z, r, 0.9);
}
// A tree of the city's kind: broadleaf, conifer or palm.
// Whether a tree's trunk can stand at (x, z), in the frame being drawn in: not within 1.6 m of
// another's, nor in a building or within 0.4 m of its walls (PLACED). Where it can, it is taken.
// (Trees placed at random stood in each other and in houses, their faces sharing planes.)
export function treeRoom(x: number, z: number): boolean {
  const [tx, tz] = toTile(x, z), T = PLACED.trees, F = PLACED.foot;
  for (let i = 0; i < T.length; i += 2) if (Math.hypot(T[i] - tx, T[i + 1] - tz) < 1.6) return false;
  for (let i = 0; i < F.length; i += 8) {
    const q: [number, number][] = [[F[i], F[i + 1]], [F[i + 2], F[i + 3]], [F[i + 4], F[i + 5]], [F[i + 6], F[i + 7]]];
    if (inPoly(q, tx, tz) || polyDist(q, tx, tz) < 0.4) return false;
  }
  T.push(tx, tz);
  return true;
}
// A tree a builder plants: a recipe of its own (tree).
// (`pit`: a street tree's, in its pit; one with no room for its tree is its pit alone.)
export function plantTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number, rnd: Rand, pit: Batch | null = null) {
  const kind = pick(rnd, CS.trees.kinds);
  if (!treeRoom(x, z)) { if (pit) place("pit", { x: cm2(x), z: cm2(z) }, pit, s, rnd); return; }
  const gi = CS.trees.greens.indexOf(color);
  place("tree", { x: cm2(x), ...(y !== CURB_H ? { y: cm2(y) } : {}), z: cm2(z), h: cm2(h), r: cm2(r), kind: CS.trees.kinds.indexOf(kind), ...(gi >= 0 ? { g: gi } : { c: color }), ...(pit ? { pit: true } : {}) }, pit ?? s, s, rnd);
}
// (A recipe's lengths to the centimetre.)
export const cm2 = (v: number) => Math.round(v * 100) / 100;
// A tree drawn as part of another recipe (its yard's, its close's), where there is room for it.
export function cityTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number, rnd: Rand) {
  const kind = pick(rnd, CS.trees.kinds);
  if (!treeRoom(x, z)) return;
  drawTree(s, x, y, z, h, r, kind, color, rnd);
}
export function drawTree(s: Batch, x: number, y: number, z: number, h: number, r: number, kind: string, color: number, rnd: Rand) {
  if (CT?.tree) { CT.tree(s, x, y, z, h, r, kind, color, rnd); return; }
  if (kind !== "conifer") pavementObstacle(x, z, 0.45, PK.tree);   // the trunk (and a street tree's pit), for the driver's walks (a conifer's own, its boughs low)
  if (kind === "palm") palm(s, x, y, z, h * 1.25, rnd);
  else if (kind === "ball") ballTree(s, x, y, z, h, r, color);
  else if (kind === "column") columnTree(s, x, y, z, h, r, color);
  else if (kind === "conifer") conifer(s, x, y, z, h, BARE.includes(color) ? 0x2c4a34 : shade(color, 0.8), BARE.includes(color), true);
  else tree(s, x, y, z, h, r, color);
}
// Ball: a small tree clipped to one round head on a bare stem, leaved all year, white where snow lies. It has
// about two fifths of a broadleaf's triangles.
function ballTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number) {
  const turn = x * 1.7 + z, R = Math.min(r, h * 0.22);
  s.tubeSeg(x, y + h * 0.3, z, 0.11, h * 0.6, C.trunk, 4, 0, 0, turn);
  s.ico(x, y + h * 0.6 + R * 0.6, z, R, BARE.includes(color) ? 0xe4eaee : color, 1, turn);
}
// Column: a clipped evergreen spindle, narrower than a broadleaf of the same `r`, that keeps its leaves all year, capped with
// snow where it lies. It has about half a broadleaf's triangles.
function columnTree(s: Batch, x: number, y: number, z: number, h: number, r: number, color: number) {
  const snow = BARE.includes(color), turn = x * 1.7 + z;
  s.tubeSeg(x, y + 0.4, z, 0.16, 0.8, C.trunk, 4, 0, 0, turn);
  s.lathe("column", [[0.55, 0], [1, 0.22], [0.86, 0.62], [0, 1]], x, y + 0.6, z, r * 0.6, h - 0.6, snow ? 0x2c4a34 : color, 6, turn);
  if (snow) s.cone(x, y + h * 0.82 + 0.1, z, r * 0.37, h * 0.36, SNOW, 6, 0, turn);
}
// Palm: a gently leaning ringed trunk and a crown of drooping fronds.
export function palm(s: Batch, x: number, y: number, z: number, h: number, rnd: Rand) {
  const lean = range(rnd, 0.04, 0.1), dir = rnd() * Math.PI * 2, lx = Math.cos(dir), lz = Math.sin(dir);
  const seg = 5;
  for (let k = 0; k < seg; k++) {
    const f = (k + 0.5) / seg, off = lean * h * f * f;
    s.cyl(x + lx * off, y + h * f, z + lz * off, 0.19 - 0.05 * f + (k % 2) * 0.02, h / seg + 0.02, k % 2 ? 0x8a6a48 : 0x7a5c3e, 6, 0, 0, x * 1.7 + z + k * 0.5);   // (alternate rings fatter, each turned its own way: overlapping segments, or a face square to a wall beside it, flicker)
  }
  const tx = x + lx * lean * h, tz = z + lz * lean * h, ty = y + h;
  const green = pick(rnd, [0x3f8a32, 0x4a9a3a, 0x357a2c]);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + rnd() * 0.4;
    s.boxR(tx + Math.cos(a) * 1.1, ty - 0.25, tz + Math.sin(a) * 1.1, 2.4, 0.08, 0.55, green, 0, -a, -0.5);
  }
  s.ico(tx, ty, tz, 0.35, 0x5a4a30, 1, x * 1.7 + z + (seg - 1) * 0.5 + 0.525);   // (turned 0.525 rad from the top ring: then none of its faces is within 20 degrees of parallel to the ring's)
}
// (Each turned its own way, by where it stands: neighbours' boughs overlap, and two turned alike
// could put faces on one plane, which flicker.)
export function conifer(s: Batch, x: number, y: number, z: number, h: number, color: number, snow = false, roomed = false) {
  if (!roomed && !treeRoom(x, z)) return;
  pavementObstacle(x, z, 0.6);
  s.cyl(x, y + 0.5, z, 0.14, 1, C.trunk, 5, 0, 0, x * 1.7 + z);
  s.cone(x, y + 0.8 + h * 0.4, z, h * 0.28, h * 0.8, color, 7, 0, x * 1.7 + z);
  if (snow) s.cone(x, y + 0.8 + h * 0.62, z, h * 0.15, h * 0.36, SNOW, 7, 0, x * 1.7 + z);
}
// m: a water tank's odds by roof height, from none on a three-storey roof to full on a six-storey one,
// unless the style gives its own (CityStyle.tankHeights).
const TANK_HEIGHTS: [number, number] = [12, 22];
// Flat roof cap, parapet and rooftop clutter for a box ending at `top`.
export function flatRoof(s: Batch, r: Rect, top: number, wall: number, rnd: Rand, clutter = 2) {
  DC.roofs.push({ r, top });
  // (The parapet stands 2 cm inside the walls and the cap inside that: faces that share a plane
  // flicker against each other, here the walls below, a tower's walls where it rises flush from
  // a podium's edge, and the parapet of the row house next door.)
  const ci = inset(r, 0.04);
  s.span(ci.x0, top - 0.05, ci.z0, ci.x1, top + 0.05, ci.z1, pick(rnd, CS.roofs));
  // (A water tank's odds grow with the building's height over the kerb, `top` here being local:
  // none up to the first of the style's tank heights, its full `waterTanks` from the second up.)
  const [th0, th1] = CS.tankHeights ?? TANK_HEIGHTS;
  // (The roll is the roof's, but the tank goes up on the highest roof of the row it stands in, once
  // the tile is drawn: waterTanks. Every roof that could carry one keeps its corner clear for it.)
  const tank = rnd() < CS.waterTanks * Math.min(1, Math.max(0, (top - CURB_H - th0) / (th1 - th0)));
  const tankRoom = r.x1 - r.x0 > 7 && r.z1 - r.z0 > 7 && top - CURB_H > th0;
  if (tankRoom) DC.tankRoofs.push({ pts: [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]], spot: [r.x0 + 2.4, top, r.z1 - 2.4], rolled: tank });
  // (The parapet's height a little different on each building, by where it stands: neighbours
  // whose walls overlap a few cm had their parapets' tops in one plane, and flickered.)
  const hv = Math.sin(r.x0 * 12.9898 + r.z0 * 78.233) * 43758.5453;
  const p = 0.3, ph = 0.58 + (hv - Math.floor(hv)) * 0.05, pc = shade(wall, 0.82), po = inset(r, 0.02);
  // (From 2.5 cm down in the walls' top: a neighbour's cap's underside could share their foot's plane.)
  const pb = top - 0.025;
  s.span(po.x0, pb, po.z0, po.x1, top + ph, r.z0 + p, pc);
  s.span(po.x0, pb, r.z1 - p, po.x1, top + ph, po.z1, pc);
  s.span(po.x0, pb, po.z0, r.x0 + p, top + ph, po.z1, pc);
  s.span(r.x1 - p, pb, po.z0, po.x1, top + ph, po.z1, pc);
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const placed: [number, number][] = [];
  for (let i = 0; i < clutter; i++) {
    if (w < 5 || d < 5) break;
    const ux = range(rnd, r.x0 + 1.5, r.x1 - 1.5), uz = range(rnd, r.z0 + 1.5, r.z1 - 1.5);
    const k = rnd();
    // (Not in the water tank's corner, nor in another piece: they stood in each other, and their
    // faces could share planes.)
    if (tankRoom && ux < r.x0 + 5 && uz > r.z1 - 5) continue;
    if (placed.some(([px, pz]) => Math.abs(px - ux) < 2.8 && Math.abs(pz - uz) < 2.8)) continue;
    placed.push([ux, uz]);
    // (The rest of the draws leave the spot bare. A roof's one water tank is the style's
    // `waterTanks`, above: a tank among the clutter as well crowded the roofs with them.)
    if (k < 0.55) s.box(ux, top + 0.6, uz, range(rnd, 1.2, 2.4), 1.2, range(rnd, 1.2, 2.4), C.metal);  // AC unit
    else if (k < 0.8) s.box(ux, top + 1.2, uz, 2.2, 2.4, 2.6, shade(wall, 0.7));                       // stair bulkhead
  }
}
// The tile's water tanks (flatRoof records the roofs that could carry one, tile-local): roofs that
// touch make a row, and a row with a roof that rolled a tank gets one tank, on its highest roof.
export function waterTanks(s: Batch) {
  const R = DC.tankRoofs, row = R.map((_, i) => i);
  const head = (i: number): number => (row[i] === i ? i : (row[i] = head(row[i])));
  const touch = (a: TankRoof, b: TankRoof) => a.pts.some(([x, z]) => inPoly(b.pts, x, z) || polyDist(b.pts, x, z) < 0.5);
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (touch(R[i], R[j]) || touch(R[j], R[i])) row[head(j)] = head(i);
  const top = new Map<number, number>();
  for (let i = 0; i < R.length; i++) { const h = head(i), t = top.get(h); if (t === undefined || R[i].spot[1] > R[t].spot[1]) top.set(h, i); }
  for (const [h, t] of top) {
    if (!R.some((T, i) => T.rolled && head(i) === h)) continue;
    const [ux, y, uz] = R[t].spot;   // a wooden water tank on legs
    s.cyl(ux, y + 3.2, uz, 1.3, 2.4, 0x7a5236, 10); s.cone(ux, y + 4.9, uz, 1.4, 1.0, 0x4a3424, 10);
    for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) s.box(ux + lx, y + 1, uz + lz, 0.14, 2, 0.14, C.dark);
  }
}
export const AWNING_Y = 3.3, AWNING_T = 0.12;   // (above the kerb)
export function awning(s: Batch, b: Rect, side: number, color: number) {
  const y = CURB_H + AWNING_Y, dep = 1.3, t = AWNING_T;
  if (side === 0) s.span(b.x0 + 0.6, y, b.z1, b.x1 - 0.6, y + t, b.z1 + dep, color);
  else if (side === 1) s.span(b.x1, y, b.z0 + 0.6, b.x1 + dep, y + t, b.z1 - 0.6, color);
  else if (side === 2) s.span(b.x0 + 0.6, y, b.z0 - dep, b.x1 - 0.6, y + t, b.z0, color);
  else s.span(b.x0 - dep, y, b.z0 + 0.6, b.x0, y + t, b.z1 - 0.6, color);
}
// Its footprint in frontage: a shed beside the park path; a 20 ft container (6.06 x 2.44 m) right
// at the back of the pavement, in front of a warehouse set 2.5 m back.
export const standBox = (L: StandLayout) => L.stand !== "container" ? { a0: 23.2, a1: 28.3, n0: 0.9, n1: L.forklift ? 6.6 : 4.1 }
  : L.forklift ? { a0: L.a - END_ON_HALF, a1: L.a + END_ON_HALF, n0: 0.03, n1: 6.09 } : { a0: 23.0, a1: 29.06, n0: 0.03, n1: 2.47 };
// ---- frontages ------------------------------------------------------------------------------

// What a sidewalk must leave room for: a dock's driveway (no kerb, trees or lights) and a blade
// sign (no tree under it), in frontage `a` of block (bx, bz)'s side `side`.
// `clear`: a stretch kept free of street trees and lights; `free`: of the bins and hydrants too
// (where the truck's crew walks to a stand's counter).
export interface Frontage { side: number; drive: [number, number] | null; sign: number | null; clear?: [number, number]; free?: boolean; door?: [number, number] }   // (`door`: the width of its facility's own door)
export const BLADE_A = 31.5;
// Where each of a block's four blade signs hangs along its own side: where the city file puts it
// (its bladeSigns recipe's `along`, set by tools/clearsigns.ts), or BLADE_A. It is null on a side the
// file hangs none on (false there), as one whose whole front stands under a canopy.
export function bladeAlong(r: Recipe | undefined, side: number): number | null {
  const a = (r?.along as (number | null | false)[] | undefined)?.[side];
  return a === false ? null : a ?? BLADE_A;
}
// The block side whose frontage ends at the corner where side i's begins. A dock's bay is near
// that corner, and the side view of a truck working there looks back across it, so that side
// keeps most of its length free of street trees and lights.
export const PREV_SIDE = [2, 3, 1, 0];
export function streetFrontage(plan: CityPlan, bx: number, bz: number, side: number): Frontage {
  const blk = plan.blockOf(bx, bz);
  if (!blk?.inCity) return { side, drive: null, sign: null };   // countryside
  const L = siteLayout(plan, bx, bz), dl = plan.siteDelta(bx, bz), mv = (r: [number, number]): [number, number] => [r[0] + dl, r[1] + dl];
  if (L.kind === "dock") return { side, drive: L.side === side ? mv([Math.min(...dockUsedBays(L).map((i) => L.bays[i])) - 4.5, Math.max(...dockUsedBays(L).map((i) => L.bays[i])) + 18]) : null, sign: null,
    clear: blk.square && PREV_SIDE[L.side] === side ? [16, 51] : undefined };
  if (L.kind === "garage") return { side, drive: L.side === side ? mv(GARAGE_DRIVE) : null, sign: null };
  if (L.kind === "interchange") {
    // The kerb cut where the way down crosses this side's sidewalk, if it does: in the freeway
    // line's frontage, moved to this face's (whose start is that far along the line).
    const G = plan.graph, f = plan.blockOf(bx, bz)?.sides[side] ?? -1, ic = plan.interchange!;
    if (f < 0) return { side, drive: null, sign: null };
    // (Measured along the line itself, not clamped to its first face: the ramp's foot is on the third.)
    const f0 = interchangeFace(plan), N = G.nodes[G.dedgeFrom(f)], P0 = G.facePt(f0, 0, -STREET / 2);
    const off = (N.x - P0.x) * Math.cos(P0.h) - (N.z - P0.z) * Math.sin(P0.h), n = (N.x - P0.x) * Math.sin(P0.h) + (N.z - P0.z) * Math.cos(P0.h) - STREET / 2;
    const along = Math.abs(angleDiff(G.dedgeStartH(f) - G.dedgeStartH(f0))) < 0.01 && Math.abs(n + STREET / 2) < 0.5;   // (a face on the line)
    const [d0, d1] = interchangeDrive(plan), drive: [number, number] = [d0 - off, d1 - off];
    return { side, drive: along && drive[1] > 0 && drive[0] < G.faceLen(f) ? drive : null, sign: null };
  }
  const blade = bladeAlong(plan.contents?.blocks.get(blk.id)?.find((r) => r.k === "bladeSigns"), side);
  if (L.kind === "kerb" && hasSign(facilityAt(plan, bx, bz))) return { side, drive: null, sign: blade };
  // (On the stand's own side, its sign moves along with it, as its clear stretch does: else, on an
  // anchored block, the post could stand in the stand's way.)
  if (L.kind === "stand") { const b = standBox(L); return { side, drive: null, sign: L.side === side && blade !== null ? blade + dl : blade, clear: L.side === side ? mv([b.a0 - 1, b.a1 + 0.5]) : undefined, free: L.side === side }; }
  return { side, drive: null, sign: null };
}
// Where a block side's blade sign hangs (its frontage a), or null: as buildStreet draws it.
export function bladeSignA(plan: CityPlan, bx: number, bz: number, side: number): number | null { return streetFrontage(plan, bx, bz, side).sign; }

// A double-sided blade sign over the sidewalk at `a` along side `side`, hung from a post at the back of it.
export function bladeSign(s: Batch, side: number, a: number, quads: Quad[], uv: ReturnType<SignAtlas["uv"]>) {
  const d = FRONT_NODE[side][2], [fx, fz] = FWD[d];
  const y0 = CURB_H + 4.15, y1 = y0 + 0.4;
  fspan(s, side, a - 0.07, a + 0.07, CURB_H, y1 + 0.25, -0.32, -0.18, C.pole);
  { const [px, pz] = frontPt(side, a, -0.25); pavementObstacle(px, pz, 0.12); }
  fspan(s, side, a - 0.05, a + 0.05, y1 + 0.12, y1 + 0.2, -2.6, -0.18, C.pole);
  fspan(s, side, a - 0.04, a + 0.04, y0 - 0.04, y1 + 0.04, -2.55, -0.35, C.dark);
  for (const k of [1, -1]) signQuad(quads, uv, side, a + k * 0.05, -1.45, (y0 + y1) / 2, 2.1, 0.4, fx * k, fz * k);
}

export const PLAIN_FRONT = (side: number): Frontage => ({ side, drive: null, sign: null });
// Along the shore (CityPlan.shore), the part in this tile (tile-local, as the river's walls). A
// port's: a stone quay wall down to the water, boats moored along it, and here and there a pier
// out into the sea on piles with boats along both sides. A coastal town's: a sandy beach sloping
// from the promenade's kerb down under the water, lifeguard towers along it, and in summer (not in
// rain) umbrellas and towels. The sea itself is one plane under the whole town (longday.ts).
export const SAND = 0xe2cf9a, SAND_WET = 0xc9b27a, PIER = 0x8a6a48, PILE = 0x4a3a2c;
export const BEACH_W = 18, SEA_Y = -1.5;   // (sealife.ts: its surf runs up this beach)
