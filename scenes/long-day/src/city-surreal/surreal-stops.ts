// Otherwise's three impossible stops. Each is an ordinary kerb stop with one impossible stretch in the middle of
// its chores, made with the ordinary truck, driver and goods (StopBy in visits.ts names them for a visit's spec):
//   far    a pickup of something that stands on the skyline, such as a water tower. The driver reaches out, takes it between two hands
//          at the size it looks, and puts it in the truck. It was only far away.
//   round  a drop of two loads or more that never comes back out of the house: the driver carries a load in at the front door and walks out
//          of the back of the truck with the next, until they step back out empty handed and the truck and the house have each other's doors.
//   wall   a drop at a front door on the third floor. The driver wheels the hand truck up the wall to it.
//
// The truck keeps the house's door that `round` left on it (JourneyState.wears) until a later kerb stop, `back`, where the truck's shutter hangs over the front door. That
// is an ordinary stop, and as the driver pulls the truck's shutter down at its end, the one over the front door rolls up and the house has the door again.
//
// A stretch is a chore, or two, that carry a Fly with `on: "odd"` (crewfly.ts) and a plan from here. The chores before
// and after it are planChores's own, and the stretch begins and ends exactly where they leave the driver.
// crewodd.ts draws it. Everything here is in the truck's frame (x forward, y up, z to the right) and
// follows from the plan and the stretch's own time alone. This module holds no meshes, since the journey plans with it.
import { wayHeight } from "../doorway.ts";
import type { DoorWay } from "../doorway.ts";
import * as THREE from "three@0.187.0";
import { CURB_H } from "../grid.ts";
import type { Chore } from "../chores.ts";
import type { TruckLayout } from "../truckspec.ts";

export type OddStop = "far" | "round" | "wall";
export const ODD_STOPS: readonly string[] = ["far", "round", "wall"] satisfies OddStop[];
export const oddStop = (by: string | undefined): by is OddStop => by !== undefined && ODD_STOPS.includes(by);

export type OddPt = THREE.Vector3;
export const oddV = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const oddEase = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);
export const oddLerp = THREE.MathUtils.lerp;
// How far along a walk of `len` m that lasts `T` s the walker is at `t`: an even pace, eased over the first
// `e0` and the last `e1` seconds (0: already walking, or walking on).
export function oddWalked(t: number, len: number, T: number, e0: number, e1: number): number {
  const v = len / (T - e0 / 2 - e1 / 2), q = THREE.MathUtils.clamp(t, 0, T);
  if (q < e0) return v * q * q / (2 * e0);
  if (q > T - e1) return len - v * (T - q) * (T - q) / (2 * e1);
  return v * (q - e0 / 2);
}
// The direction `k` of the way round from `a` to `b`, both level.
export function oddTurn(a: OddPt, b: OddPt, k: number): OddPt {
  const y0 = Math.atan2(-a.z, a.x), d = Math.atan2(-b.z, b.x) - y0, y = y0 + Math.atan2(Math.sin(d), Math.cos(d)) * k;
  return oddV(Math.cos(y), 0, -Math.sin(y));
}

// The ground's height at (x, z): the bed's floor, the walk ramp when it is down, the pavement or the road.
export type OddGround = (x: number, z: number) => number;
export interface OddSite { L: TruckLayout; kerb: number; wall: number; ramp: (x: number) => number | null }
const ODD_RAMP_HALF = 0.62;
function oddGround({ L, kerb, ramp }: OddSite, down: boolean): OddGround {
  return (x, z) => x > L.bedRear && Math.abs(z) < L.hw ? L.floor : (down && Math.abs(z) < ODD_RAMP_HALF ? ramp(x) : null) ?? (z > kerb ? CURB_H : 0);
}
// A way over the ground: a smooth curve through points. `at` is the point `a` m along and `lat` m to the right of
// it, on past either end in a straight line, and `dir` the way it goes there.
export interface OddWay { len: number; at(a: number, lat?: number): OddPt; dir(a: number): OddPt }
export function oddWay(pts: [number, number][], ground: OddGround): OddWay {
  // (A centripetal Catmull-Rom curve, sampled evenly in its parameter and walked by its length.)
  const n = pts.length - 1, mirror = (a: number[], b: number[]) => [2 * a[0] - b[0], 2 * a[1] - b[1]], P = [mirror(pts[0], pts[1]), ...pts, mirror(pts[n], pts[n - 1])];
  const line: [number, number, number][] = [];   // x, z, and how far along
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = P.slice(i, i + 4), knot = (a: number[], b: number[]) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])), d0 = knot(p0, p1), d1 = knot(p1, p2), d2 = knot(p2, p3);
    const spline = (k: number, u: number) => {
      const t1 = ((p1[k] - p0[k]) / d0 - (p2[k] - p0[k]) / (d0 + d1) + (p2[k] - p1[k]) / d1) * d1, t2 = ((p2[k] - p1[k]) / d1 - (p3[k] - p1[k]) / (d1 + d2) + (p3[k] - p2[k]) / d2) * d1, c = p2[k] - p1[k];
      return p1[k] + u * (t1 + u * (3 * c - 2 * t1 - t2 + u * (t1 + t2 - 2 * c)));
    };
    for (let k = i ? 1 : 0; k <= WAY_CUTS; k++) { const x = spline(0, k / WAY_CUTS), z = spline(1, k / WAY_CUTS), q = line[line.length - 1]; line.push([x, z, q ? q[2] + Math.hypot(x - q[0], z - q[1]) : 0]); }
  }
  const len = line[line.length - 1][2];
  // (Where it is `a` m along, straight on past its ends.)
  const point = (a: number): [number, number] => {
    let lo = 0, hi = line.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line[m][2] <= a) lo = m; else hi = m; }
    const A = line[lo], B = line[hi], k = (a - A[2]) / (B[2] - A[2]); return [oddLerp(A[0], B[0], k), oddLerp(A[1], B[1], k)];
  };
  const dir = (a: number) => { const q = THREE.MathUtils.clamp(a, 0, len), [x0, z0] = point(q - 0.03), [x1, z1] = point(q + 0.03); return oddV(x1 - x0, 0, z1 - z0).normalize(); };
  return { len, dir, at(a, lat = 0) { const [x, z] = point(a), T = dir(a), r = oddV(x - T.z * lat, 0, z + T.x * lat); r.y = ground(r.x, r.z); return r; } };
}
const WAY_CUTS = 60;

// How far along from the truck's rear axle (m, forward) the front door is best for going round and up the wall: by the ramp's foot.
export const oddDoorX = (L: TruckLayout) => L.bedRear - L.rampRun - 0.4;

// ---- the load that was only far away ------------------------------------------------------------------
// The tower on the skyline and the one in the driver's hands are one model. It stands `far` times as far from the
// camera's eye as the hands will be, and is `far` times as big, so it has the same picture there as in the hands, and
// the moment the hands close on it, it is in them.
export interface FarPlan {
  by: "far"; long: number;
  eye: OddPt; hold: OddPt; far: number;       // the camera's eye, the held tower's foot as the hands close on it, and how many times further off it stood
  come: OddWay; back: OddWay; over: OddWay;   // from the truck's door to where they reach out, back to the bed's side, and to the door again
  sill: OddPt; stowed: OddPt;                 // where the tower is set on the bed's edge, and where it is slid in to
  T: { turn: number; stand: number; reach: number; take: number; near: number; down: number; walk: number; tail: number; set: number; slid: number; over: number };
}
// How tall the tower is in the hands (m), and how far off it stands (m).
export const FAR_TALL = 0.78, FAR_AWAY = 110;
// The loads that were only far away (cargo.ts). Each stands on four legs or a base no wider than the tower's piers, and is as wide where the hands take it.
export const FAR_GOODS: ReadonlySet<string> = new Set(["waterTower", "farLighthouse", "farBelfry", "farWindmill"]);
const FAR_DIST = 5.52;
// How far the tower's foot is up from the eye and how far it is towards the middle of the street, per metre ahead; and where the eye is, how far
// behind the truck's bed and how far out from its side (m). The tower is seen past the truck's street side, over the open road, where the pavement's trees, lamps and people are not before it,
// and in the gap between the traffic lights that hang over the two lanes of the next junction.
const FAR_RISE = 0.03, FAR_ASIDE = 0.065, FAR_BACK = 7.8, FAR_OUT = 0.1;
function farPlan(S: OddSite, at: [number, number, number]): FarPlan {
  const { L } = S, R = L.bedRear, g = oddGround(S, false), sets: [number, number] = [R - 0.72, 0];
  const eye = oddV(R - FAR_BACK, 1.2, -L.hw - FAR_OUT);
  const hold = oddV(eye.x + FAR_DIST, eye.y + FAR_DIST * FAR_RISE, eye.z - FAR_DIST * FAR_ASIDE), stand: [number, number] = [R - 2.6, hold.z + 0.5];
  const come = oddWay([[at[0], at[2]], [R - 1.7, -0.75], stand], g);
  const back = oddWay([stand, [R - 1.5, -0.45], sets], g), over = oddWay([sets, [at[0], at[2]]], g);
  const turn = 0.6, s = turn + 0.55 + come.len / 1.55, walk = s + 2.55, tail = walk + 0.4 + back.len / 1.4, T = { turn, stand: s, reach: s - 0.25, take: s + 0.95, near: s + 1.07, down: s + 2.5, walk, tail, set: tail + 0.95, slid: tail + 1.65, over: tail + 2.1 };
  return { by: "far", long: T.over + 1.85, eye, hold, far: FAR_AWAY / FAR_DIST, come, back, over, sill: oddV(R + 0.16, L.floor, 0), stowed: oddV(R + 0.28, L.floor, 0), T };
}
// Where the tower stands until it is taken: its foot, in the truck's frame.
export const farFoot = (P: FarPlan) => P.hold.clone().sub(P.eye).multiplyScalar(P.far).add(P.eye);

// ---- the delivery that goes round -----------------------------------------------------------------------
export interface TradeDoor { x: number; wall: number; half: number; way?: DoorWay | null }   // (way: the steps up to it, or the recess it is in)
export interface RoundPlan {
  by: "round"; long: number;
  first: OddWay; again: OddWay; out: OddWay; toRamp: OddWay;   // in at the door from the bed the first time and each time after, out of the door to beside it, and to the ramp's foot
  door: TradeDoor;
  face: OddPt;                        // the way the driver faces as they pull the shutter down
  ends: number[];                     // when each load goes out of sight in at the door, the last of which they come back from
  T: { stand: number; face: number; pull: number; shut: number; turn: number; go: number; ramp: number };   // seconds after that
}
const ROUND_V = 2.29;                 // m/s
const ROUND_HID = 0.85;               // m: how much of the way in is out of sight
const ROUND_LAND = 0.52;              // m: how far from the door the driver stands on its landing
const ROUND_AGAIN = 0.2;              // s from going out of sight to setting off again with the next load
// Whether the driver shuts the door up from the landing before it. They do where the pavement is too far from it, and else they stand on the pavement beside it.
export const roundLanding = (way: DoorWay | null | undefined) => !!way && way.run > 0.45;
function roundPlan(S: OddSite, at: [number, number, number], foot: [number, number, number], door: RoundPlan["door"], loads: number): RoundPlan {
  const { L } = S, R = L.bedRear, F = R - L.rampRun, W = S.wall, X = door.x, flat = oddGround(S, true), step = door.way;
  const g: OddGround = (x, z) => flat(x, z) + (step && z > S.kerb && Math.abs(x - X) < step.half ? wayHeight(step, W - z, false) : 0);
  const rest: [number, number][] = [[R - 0.5, -0.05], [F + 0.42, 0.1], [F - 0.58, 1.1], [X, W - 1.7], [X, W + 0.4], [X - 0.35, W + 1.1], [X - 1.2, W + 1.5]];
  const first = oddWay([[at[0], at[2]], [(at[0] + R) / 2, -0.05], ...rest], g), again = oddWay([[R + 1.6, -0.62], [R + 0.6, -0.35], ...rest], g);
  const land = roundLanding(step), stand: [number, number] = land ? [X + 0.08, W - ROUND_LAND] : [X + 0.66, W - 0.74], face = land ? oddV(0, 0, 1) : oddV(-0.25, 0, 1).normalize();
  const out = oddWay(land ? [[X - 1.2, W + 1.5], [X - 0.2, W + 1.1], [X, W + 0.3], stand] : [[X - 1.2, W + 1.5], [X - 0.2, W + 1.1], [X, W + 0.3], [X + 0.1, W - 0.2], [X + 0.4, W - 0.62], stand], g);
  const toRamp = oddWay([stand, land ? [X, W - 1.7] : [X + 0.35, W - 1.6], [foot[0] - 0.45, 1.3], [foot[0] - 0.3, 0.3], [foot[0], foot[2]]], g);
  // (The first time they set off from standing still.)
  const seen = (w: OddWay, ease = 0) => (w.len - ROUND_HID) / ROUND_V + ease / 2, ends = Array.from({ length: loads }, (_, i) => seen(first, ROUND_START) + i * (ROUND_AGAIN + seen(again)));
  // (On the landing they turn right round to the door, and round again to leave it.)
  const o = land ? 0.6 : 0.35, T = { stand: 1.85, face: 2.15 + o, pull: 2.45 + o, shut: 4.45 + o, turn: 4.95 + o, go: 5.45 + 2 * o, ramp: 5.45 + 2 * o + Math.max(1.75, toRamp.len / 1.9) };
  return { by: "round", long: ends[loads - 1] + T.ramp + 0.35, first, again, out, toRamp, door, face, ends, T };
}
export const ROUND_START = 1.5;   // s: how long they take to turn round in the bed and set off
// When the driver goes in at the door with the last load.
export const roundIn = (P: RoundPlan) => P.ends[P.ends.length - 1];
// Which way in the driver is on at `t`, and how far along it, or null once they are in for the last time.
export function roundTrip(P: RoundPlan, t: number): { way: OddWay; a: number; first: boolean } | null {
  if (t >= roundIn(P)) return null;
  const i = P.ends.findIndex((e) => t < e + ROUND_AGAIN);
  if (i === 0) return { way: P.first, a: t < ROUND_START ? ROUND_V * t * t / (2 * ROUND_START) : ROUND_V * (t - ROUND_START / 2), first: true };
  return { way: P.again, a: ROUND_V * (t - P.ends[i - 1] - ROUND_AGAIN), first: false };
}

// ---- the door up the wall ----------------------------------------------------------------------------
// The way up is drawn in a plane (p, q): p along the first surface, less than 0 before the corner, and q out from
// it, so the second surface is the line p = 0. `a` is how far the driver has walked, less than 0 before the corner.
// Going up, the first surface is the ground, all the way from the bed down the ramp and over the kerb, and the
// second is the wall. Coming down, the wall is the first and the pavement the second.
export interface WallPlan {
  by: "wall"; long: number;
  x: number; wall: number; side: number;   // the middle of the path up the wall (x), the wall (z), and where the driver stands at the end: this far on along the pavement
  way: OddWay; high: (s: number) => number;   // the way over the ground to the wall's foot, and its height over the pavement `s` m before the corner
  from: number;                              // where the way up starts (a)
  up: (t: number) => number; down: (t: number) => number;
  T: { turn: number; in: number; out: number; end: number };   // turned round in the bed; in at the door; out again; and stood on the pavement
}
export const WALL_EYE = { back: 5, up: 0.75, out: 4.1 };   // m: where the stop's camera stands: behind the path along the pavement, over the pavement, and out from the wall
// Whether a lamp post or a tree at (x, z) in the truck's frame stands between that camera and the driver, on the way to the wall at (at, wall) or up it.
export function wallHides(at: number, wall: number, x: number, z: number): boolean {
  const on = x - (at - WALL_EYE.back), aside = z - (wall - WALL_EYE.out);
  return on > 0.4 && on < WALL_EYE.back + 0.6 && aside > -0.15 * on - 0.2 && aside < WALL_EYE.out;
}
export const WALL_DOOR = 4.25, STOP_WALL_STEP = 0.16, WALL_FLAG = 0.006;   // m: how far up the wall the door is, and how far its step and the path's flags stand out from it
export const WALL_PROUD = 0.06;                                        // m: how far the path up the wall stands out from the wall, clear of its windows and the door on the ground
export const WALL_LAT = 0.38;                                          // m: how far to the driver's side the hand truck runs
export const STOP_WALL_OUT = 2.6;                                           // m: how far from the wall the driver stops when they are down
const STOP_WALL_IN = WALL_DOOR + 2.15, STOP_WALL_V = 1.45, WALL_TURN = 0.9, WALL_CELL = 0.02;
// The walk from a0 to a1, a little slower round the corner: where the walker is after `t` s, and how long it takes.
function wallPace(a0: number, a1: number, e0: number, e1: number): { at: (t: number) => number; T: number } {
  const n = 400, v = (a: number) => STOP_WALL_V * (1 - 0.42 * Math.exp(-((a - 0.3) ** 2) / 0.9)), when = [0];
  for (let i = 0; i < n; i++) when.push(when[i] + (a1 - a0) / n / v(a0 + (i + 0.5) / n * (a1 - a0)));
  const s = when[n], T = s + e0 / 2 + e1 / 2;
  return { T, at: (t) => { const q = oddWalked(t, s, T, e0, e1); let i = 0; while (i < n - 1 && when[i + 1] < q) i++; return a0 + (i + (q - when[i]) / (when[i + 1] - when[i])) / n * (a1 - a0); } };
}
function wallPlan(S: OddSite, at: [number, number, number], x: number): WallPlan {
  const { L, wall } = S, R = L.bedRear, F = R - L.rampRun, g = oddGround(S, true), z = -WALL_LAT / 2;
  const way = oddWay([[at[0], z], [(at[0] + R) / 2, z], [R, z], [F, z], [F - 0.35, z], [x + 0.35, Math.min(1.0, wall - 3)], [x, wall - 2.45], [x, wall - 1.2], [x, wall]], g);
  // (The height is read off a table, since every foot and wheel asks for it many times a frame.)
  const from = -way.len, n = Math.ceil(way.len / WALL_CELL), rise = Array.from({ length: n + 1 }, (_, i) => way.at(way.len - i * WALL_CELL).y - CURB_H);
  const high = (s: number) => { const q = THREE.MathUtils.clamp(-s / WALL_CELL, 0, n), i = Math.min(n - 1, Math.floor(q)); return oddLerp(rise[i], rise[i + 1], q - i); };
  const up = wallPace(from, STOP_WALL_IN, 0.6, 0.6), down = wallPace(-STOP_WALL_IN, STOP_WALL_OUT, 0.5, 0.5);
  const T = { turn: WALL_TURN, in: WALL_TURN + up.T, out: WALL_TURN + up.T + 2.3, end: 0 }; T.end = T.out + down.T;
  return { by: "wall", long: T.end + WALL_TURN, x, wall, side: WALL_LAT, way, high, from, up: (t) => up.at(t - T.turn), down: (t) => down.at(t - T.out), T };
}
// How far open the door up there is.
export function wallDoor(P: WallPlan, t: number): number {
  const { in: a, out: b } = P.T, shut = oddEase(t, a + 0.1, a + 0.75) * (1 - oddEase(t, b - 0.75, b - 0.1));
  return oddEase(t, a - 3.1, a - 2.4) * (1 - shut) * (1 - oddEase(t, b + 2.6, b + 3.4));
}

export type OddPlan = FarPlan | RoundPlan | WallPlan;
export interface OddNow { plan: OddPlan; t0: number }

// ---- the chores --------------------------------------------------------------------------------------
type At = [number, number, number];
const ODD_FRONT = 0, ODD_BACK = Math.PI, ODD_WALL = -Math.PI / 2;
const oddChore = (kind: Chore["kind"], group: Chore["group"], plan: OddPlan, t0: number, t1: number, a: At, h0: number, b: At, h1: number): Chore => ({
  kind, group, len: t1 - t0, a, b, face: h1,
  fly: { on: "odd", a: { x: a[0], y: a[1], z: a[2], h: h0 }, b: { x: b[0], y: b[1], z: b[2], h: h1 }, odd: { plan, t0 } },
});
// The far load's: to the truck's back on the ground, the door opened, the load fetched, and the door shut.
// `open` and `close` are how long the door takes.
export function farChores(S: OddSite, from: Chore[], to: Chore[], at: At, open: number, close: number): Chore[] {
  const P = farPlan(S, at);
  return [...from, { kind: "doorOpen", group: "load", len: open, face: ODD_FRONT },
    oddChore("wait", "load", P, 0, P.T.tail, at, ODD_FRONT, at, ODD_FRONT), oddChore("stow", "load", P, P.T.tail, P.long, at, ODD_FRONT, at, ODD_FRONT),
    { kind: "doorClose", group: "close", len: close, face: ODD_FRONT }, ...to];
}
// A drop's chores with every load going round: from when the first is taken up until the driver is at the ramp's foot again.
// Each load after the first is a "stow" of its own, by which the crew take it from the bed. It gives null for a single load, which cannot go round.
export function roundChores(S: OddSite, chores: Chore[], door: RoundPlan["door"]): Chore[] | null {
  const loads = chores.filter((c) => c.kind === "stow").length;
  if (loads < 2) return null;
  const i = chores.findIndex((c) => c.kind === "stow"), k = chores.findIndex((c) => c.kind === "rampIn"), at = chores[i - 1].b!, foot = chores[k].a ?? chores[k - 1].b!, item = chores[i + 1].item;
  const P = roundPlan(S, at, foot, door, loads), inn: At = [door.x, CURB_H, door.wall + 0.4], bed: At = [S.L.bedRear + 1.6, S.L.floor, 0];
  // (What is in hand is said here too, since the crew take up a load for the chore that comes next.)
  const trips = P.ends.map((e, n) => ({ ...oddChore(n ? "stow" : "wait", "load", P, n ? P.ends[n - 1] + ROUND_AGAIN : 0, n < loads - 1 ? e + ROUND_AGAIN : e, n ? bed : at, ODD_FRONT, inn, ODD_WALL), item }));
  return [...chores.slice(0, i + 1), ...trips, oddChore("fetch", "load", P, roundIn(P), P.long, inn, ODD_WALL, foot, ODD_FRONT), ...chores.slice(k)];
}
// A drop's chores with every load going up the wall: from when it is on the hand truck until the driver is down on the
// pavement again, facing the empty hand truck as at any front door. `chores` are planned to a door STOP_WALL_OUT nearer than the wall's.
export function wallChores(S: OddSite, chores: Chore[], x: number): Chore[] {
  const out: Chore[] = [];
  for (let i = 0; i < chores.length; i++) {
    out.push(chores[i]);
    if (chores[i].kind !== "stow") continue;
    const k = chores.findIndex((c, j) => j > i && c.kind === "fetch"), at = chores[i - 1].b!, P = wallPlan(S, at, x);
    out.push({ ...oddChore("wait", "load", P, 0, P.long, at, ODD_FRONT, [x + P.side, CURB_H, S.wall - STOP_WALL_OUT], ODD_WALL), tool: "handTruck", item: chores[i + 1].item });
    i = k;
  }
  return out;
}

// ---- the camera --------------------------------------------------------------------------------------
// Each impossible stop is filmed in one unbroken shot from the moment the driver opens the truck, since the trick is plain only
// if nobody looks away. `at` is seconds into the stop's chores. It gives null before then, and at any other stop.
export interface OddShot { pos: OddPt; look: OddPt; fov: number }
export function oddShot(chores: readonly Chore[], starts: readonly number[], at: number): OddShot | null {
  const i = chores.findIndex((c) => c.fly?.odd), open = chores.findIndex((c) => c.kind === "rampOut" || c.kind === "doorOpen");
  const trade = chores.find((c) => c.trade)?.trade;
  if ((i < 0 && !trade) || at < starts[open]) return null;
  // (Square to the line from the ramp to the door, from the street side.)
  const beside = (x: number): OddShot => ({ pos: oddV(x - 5.1, 2.5, -7.2), look: oddV(x + 1.5, 1.45, 1.2), fov: 26 });
  if (trade) return beside(trade.x);
  const P = chores[i].fly!.odd!.plan;
  if (P.by === "far") {
    // (It moves in on the truck's back as the driver carries the tower there. Close to, it looks towards the pavement, so the road ahead is out of the picture.
    // As the door is shut it moves out to straight behind the truck, clear of the traffic that then goes by.)
    const t = at - starts[i], T = P.T, near = oddEase(t, T.down, T.tail), out = oddEase(t, T.over + 0.6, T.over + 3), R = P.sill.x - 0.16;
    return {
      pos: P.eye.clone().lerp(oddV(R - 2.5, 1.95, P.eye.z - 0.75), near).lerp(oddV(R - 6.5, 1.6, 0), out),
      look: oddV(P.eye.x + 9.5, P.eye.y + 0.3, P.eye.z + 0.35).lerp(oddV(R + 0.15, 1.35, 0), near).lerp(oddV(R, 1.6, -0.9), out), fov: oddLerp(29, 27, near * (1 - out)),
    };
  }
  if (P.by === "round") return beside(P.door.x);
  // (It stands on the pavement, tilts up after the driver, and down again.)
  let up = 0;
  for (let k = 0; k < chores.length; k++) {
    const q = chores[k].fly?.odd?.plan;
    if (q?.by === "wall") { const t = at - starts[k], T = q.T; up = Math.max(up, oddEase(t, T.in - 4.3, T.in - 1.5) * (1 - oddEase(t, T.out + 1.6, T.out + 4.6))); }
  }
  return { pos: oddV(P.x - WALL_EYE.back, WALL_EYE.up, P.wall - WALL_EYE.out), look: oddV(P.x, oddLerp(1.5, 3.9, up), P.wall - 1.7), fov: 40 };
}
// The room round that camera, in the truck's frame, which people and traffic keep out of while the truck stands there. A `far` stop's is both lanes behind the truck. It is null for a `round` stop.
export function oddRoom(chores: readonly Chore[]): { x: number; z: number; r: number; road: boolean } | null {
  const P = chores.find((c) => c.fly?.odd)?.fly!.odd!.plan;
  return !P || P.by === "round" ? null : P.by === "far" ? { x: P.eye.x, z: P.eye.z, r: 3, road: true } : { x: P.x - WALL_EYE.back, z: P.wall - WALL_EYE.out, r: ODD_ROOM, road: false };
}
const ODD_ROOM = 7;   // m
