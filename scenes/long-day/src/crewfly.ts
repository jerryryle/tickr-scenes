// The hover jack: a spaceship's delivery, level with a deck, of what is too heavy to carry (docs/long-day-cities.md,
// "Its deliveries", 2). It takes what a pallet jack, a hand truck, a dolly or two people move in other towns.
// The tail opens level and the driver rides the jack out of it backwards, swings it round behind the
// ship over the street, and flies it in through the front door. Coming back it is flown in forks first.
//
// A flight is planned here as chores that carry a Fly (chores.ts Chore.fly), and flyAt says where the jack
// is at any moment of one. crew.ts draws the jack there with the driver on its step. All of it is in the
// truck's frame. A jack's place is the point under its handle's foot, on the floor it hovers over.
import { CURB_H } from "./grid.ts";
import type { Chore } from "./chores.ts";
import { DOCK_DEPTH } from "./facilities.ts";
import type { TruckLayout } from "./truckspec.ts";
import type { CranePlan } from "./crewcrane.ts";
import type { BargePlan } from "./crewbarge.ts";
import type { OddNow } from "./city-surreal/surreal-stops.ts";

export interface FlyPose { x: number; y: number; z: number; h: number }
// `still`: at a. `way`: from a to b, straight at first or at the end (`turn` m of it from the ship's end), and
// round a curve between there and the door. `door`: from a, in through the doorway to b, and out again.
// `lock`: at an airlock, where the driver stands at a, `lock.t0` s into the work with the loads (below). `crane`: at a sky crane's stop, `crane.t0` s into it (crewcrane.ts).
// `barge`: at a barge drop, `barge.t0` s into it, and `pad`: on the way from ship to ship at a swap (crewbarge.ts). `odd`: at one of Otherwise's impossible stops, `odd.t0` s into its stretch (city-surreal/surreal-stops.ts).
export interface Fly { on: "still" | "way" | "door" | "lock" | "crane" | "barge" | "pad" | "odd"; odd?: OddNow; barge?: { plan: BargePlan; t0: number }; lock?: { trips: LockTrip[]; t0: number }; crane?: { plan: CranePlan; t0: number }; a: FlyPose; b: FlyPose; line?: number[][]; v0?: number; v1?: number; home?: boolean; rest?: [number, number, number] }   // rest: where a stow's load lies

const FLY_FORKS = 0.77, FLY_FRONT = 1.4, FLY_BACK = 0.9;   // m from its place: its forks' middle ahead, their tips, and its step's end behind
const FLY_LONG = 2.5, FLY_WIDE = 1.45;                     // m: the longest and widest load it takes
// How far ahead of its place the middle of a load `long` m long lies: over the forks, or further for one that would reach back to the handle.
export const flyAhead = (long: number) => Math.max(FLY_FORKS, long / 2 + 0.17);
const FLY_SPEED = 1.85, FLY_DOOR = 1.25;                   // m/s: along the way, and at the doorway
const FLY_IN = 0.42;                                       // the share of a door chore that is the way in, and the way out
export const FLY_HIDE = [0.4, 0.6];                        // from when to when, of it, they are inside and out of sight
const flyClamp = (x: number) => Math.min(1, Math.max(0, x)), flyEase = (x: number, a: number, b: number) => { const k = flyClamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const flyTurn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// 0 to 1, setting off at m0 times its mean speed and arriving at m1 times it.
const flyRun = (u: number, m0: number, m1: number) => u * u * (3 - 2 * u) + m0 * (u * u * u - 2 * u * u + u) + m1 * (u * u * u - u * u);

// The line of a way out: straight back from `a` until its load is out of the hold, then curving to the door.
// Each point is [x, z, how far along (m), and the share of the curve gone by].
function flyLine(a: FlyPose, b: FlyPose, out: number): number[][] {
  const pts: number[][] = [[a.x, a.z, 0, 0]], fx = Math.cos(b.h), fz = -Math.sin(b.h), n = 28;
  const add = (x: number, z: number, k: number) => { const p = pts[pts.length - 1]; pts.push([x, z, p[2] + Math.hypot(x - p[0], z - p[1]), k]); };
  // (From beside the hold's middle it slides over to it on the way.)
  if (a.x > out) for (let i = 1; i <= 8; i++) add(a.x + (out - a.x) * i / 8, a.z * (1 - flyEase(i / 8, 0.15, 0.9)), 0);
  const [x0, z0] = pts[pts.length - 1], reach = Math.abs(b.x - x0);
  const c = [[x0, z0], [x0 - 0.62 * reach, z0], [b.x - fx * 2.4, b.z - fz * 2.4], [b.x, b.z]];
  for (let i = 1; i <= n; i++) {
    const u = i / n, v = 1 - u, w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    add(w.reduce((s, q, k) => s + q * c[k][0], 0), w.reduce((s, q, k) => s + q * c[k][1], 0), u);
  }
  return pts;
}

// Where the jack is, u of the way through a chore `len` s long. `out` is how far it is clear of the ship, 0 to 1.
export interface FlyNow extends FlyPose { out: number }
export function flyAt(f: Fly, u: number, len: number): FlyNow {
  const { a, b } = f, k = flyClamp(u);
  if (f.on !== "way" && f.on !== "door") return { ...a, out: 0 };
  if (f.on === "door") {
    // (In, turned round out of sight, and out again facing out.)
    const L = Math.hypot(b.x - a.x, b.z - a.z), m = FLY_DOOR * FLY_IN * len / L, back = k > 0.5;
    const s = k < FLY_IN ? flyRun(k / FLY_IN, m, 0) : k > 1 - FLY_IN ? flyRun((1 - k) / FLY_IN, m, 0) : 1;
    return { x: a.x + (b.x - a.x) * s, y: a.y, z: a.z + (b.z - a.z) * s, h: back ? a.h + Math.PI : a.h, out: 1 };
  }
  const P = f.line!, L = P[P.length - 1][2];
  let s = flyRun(k, (f.v0 ?? 0) * len / L, (f.v1 ?? 0) * len / L);
  if (f.home) s = 1 - s;
  const d = s * L;
  let i = 1; while (i < P.length - 1 && P[i][2] < d) i++;
  const p = P[i - 1], q = P[i], t = q[2] > p[2] ? flyClamp((d - p[2]) / (q[2] - p[2])) : 0, c = p[3] + (q[3] - p[3]) * t;
  const ship = f.home ? b : a, door = f.home ? a : b;
  return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, y: ship.y + (door.y - ship.y) * flyEase(c, 0.42, 0.95), h: ship.h + flyTurn(ship.h, door.h) * flyEase(c, 0.12, 0.86), out: flyEase(c, 0.02, 0.6) };
}
// How far it leans, u of the way through: into its turns, and the way it gathers speed.
// (None at either end of a chore, so that it runs on from one to the next.)
export function flyLean(f: Fly, u: number, len: number): { bank: number; pitch: number } {
  if (f.on !== "way" && f.on !== "door") return { bank: 0, pitch: 0 };
  const d = 0.22, t = u * len, at = (s: number) => flyAt(f, flyClamp(s / len), len), p = at(t - d), q = at(t), r = at(t + d);
  const ax = (p.x - 2 * q.x + r.x) / (d * d), az = (p.z - 2 * q.z + r.z) / (d * d), c = Math.cos(q.h), s = Math.sin(q.h);
  const w = flyEase(t, 0.1, 0.6) * flyEase(len - t, 0.1, 0.6) * (f.on === "door" && u > FLY_HIDE[0] && u < FLY_HIDE[1] ? 0 : 1), cap = (x: number, m: number) => m * Math.tanh(x / m);
  return { bank: w * cap(0.1 * (ax * s + az * c), 0.17), pitch: -w * cap(0.05 * (ax * c - az * s), 0.06) };
}

// The chores of a stop by the hover jack, or null where it has no room for one. `trips` has where each
// trip's load lies in the hold (its middle). `door` is the door's middle and the way in through it.
export function flyChores(L: TruckLayout, pickup: boolean, trips: [number, number, number][], size: readonly number[], door: { x: number; z: number; yaw: number; half: number }, wall: number, item: Chore["item"], bedBack: number | null): Chore[] | null {
  const half = size[0] / 2, ahead = flyAhead(size[0]);
  if (size[0] > FLY_LONG || size[2] > Math.min(FLY_WIDE, 2 * door.half - 0.1)) return null;
  const Y = L.floor, last = L.bedRear + FLY_BACK, room = L.hw - 0.47;   // (`room`: how far to either side it fits. A load nearer the wall slides over as it is set down or taken up.)
  const spot = (t: number[]): FlyPose => ({ x: t[0] - ahead, y: Y, z: Math.max(-room, Math.min(room, t[2])), h: 0 });
  if (!trips.length || trips.some((t) => t[0] - ahead < last)) return null;
  // (Empty, it waits clear of what is in the hold.)
  const rest: FlyPose = { x: Math.max(last, Math.min(L.bedRear + 2.2, (bedBack ?? Infinity) - FLY_FRONT - 0.15)), y: Y, z: 0, h: 0 };
  const fx = Math.cos(door.yaw), fz = -Math.sin(door.yaw), off = wall + Math.max(ahead + half, FLY_FRONT) + 0.3, deep = 1.45;   // (`off`: far enough out for its load to swing clear of the wall)
  const mouth: FlyPose = { x: door.x - fx * off, y: CURB_H, z: door.z - fz * off, h: door.yaw }, inside: FlyPose = { ...mouth, x: door.x + fx * (deep - wall), z: door.z + fz * (deep - wall) };
  const out = L.bedRear - Math.max(ahead + half, FLY_FRONT) - 0.15, ch: Chore[] = [];
  const p3 = (p: FlyPose): [number, number, number] => [p.x, p.y, p.z];
  const still = (kind: Chore["kind"], group: Chore["group"], len: number, at: FlyPose, extra: Partial<Chore> = {}) => ch.push({ kind, group, len, a: p3(at), b: p3(at), face: at.h, fly: { on: "still", a: at, b: at }, ...extra });
  const way = (ship: FlyPose, home: boolean, held: Chore["item"]) => {
    const line = flyLine(ship, mouth, out), far = line[line.length - 1][2], from = home ? { ...mouth, h: mouth.h + Math.PI } : ship, to = home ? ship : mouth;
    ch.push({ kind: "walk", group: "load", len: far / FLY_SPEED + 1.4, a: p3(from), b: p3(to), item: held, fly: { on: "way", a: from, b: to, line, home, v0: home ? FLY_DOOR : 0, v1: home ? 0 : FLY_DOOR } });
  };
  const at = trips.map(spot);
  still("tailOpen", "exit", 2.4, pickup ? rest : at[0], { hover: 0, level: true });
  at.forEach((s, i) => {
    if (!pickup) still("stow", "load", 0.9, s, { fly: { on: "still", a: s, b: s, rest: trips[i] } });
    way(pickup ? (i ? at[i - 1] : rest) : s, false, pickup ? null : item);
    ch.push({ kind: "fetch", group: "load", len: 5.2, a: p3(mouth), b: p3(mouth), face: door.yaw, flip: Math.hypot(inside.x - mouth.x, inside.z - mouth.z), fly: { on: "door", a: mouth, b: inside } });
    way(pickup ? s : at[i + 1] ?? rest, true, pickup ? item : null);
    if (pickup) still("stow", "load", 0.9, s, { fly: { on: "still", a: s, b: s, rest: trips[i] } });
  });
  still("tailShut", "enter", 2.4, pickup ? at[at.length - 1] : rest, { hover: 0, level: true });
  return ch;
}

// ---- the airlock -------------------------------------------------------------------------------
// At a dock a ship stops LOCK.gap short of a bay (docs/long-day-cities.md, "Its deliveries", 4). A collar runs out from the
// bay to its tail with a bed of rollers in it, the tail opens, and the loads roll across by themselves one after
// another, out of the hold and in at the bay or the other way. The driver stands inside the tail and works the
// rollers' lever.
export const LOCK = { gap: 3, over: 0.14, back: 0.95, lever: 1.3, frame: 0.9 };   // m: how far the ship stops from the bay's platform, the rollers' top over the hold's floor, how far inside the tail the driver stands and the lever is, and how far out from the wall the bay's own frame stands
const LOCK_SPEED = 2.2, LOCK_NEXT = 1.7;                                   // m/s, and the least time (s) from one load to the next
// One load's crossing: from `rest` to `to`, setting off `start` s after the work begins and there `len` s later, and seen from `on` to `off`.
export interface LockTrip { rest: [number, number, number]; to: [number, number, number]; start: number; len: number; on: number; off: number }
// Where the collar's end at the bay is, in the truck's frame.
export const lockRoot = (L: TruckLayout) => L.rear - LOCK.gap - DOCK_DEPTH + LOCK.frame;
// How far the collar is out (0 to 1) and the tail open, u of the way through tailOpen, or, `shut`, through tailShut.
export const lockAt = (u: number, shut: boolean) => shut ? { collar: 1 - flyEase(u, 0.45, 1), tail: 1 - flyEase(u, 0, 0.42) } : { collar: flyEase(u, 0, 0.5) + 0.07 * Math.sin(Math.PI * flyClamp((u - 0.5) / 0.14)), tail: flyEase(u, 0.55, 1) };
// The chores of a stop at an airlock, or null where a load lies too near the tail for the driver to stand there.
export function lockChores(L: TruckLayout, pickup: boolean, trips: [number, number, number][], size: readonly number[], item: Chore["item"]): Chore[] | null {
  const x = L.bedRear + LOCK.back, stand: FlyPose = { x, y: L.floor, z: -(L.hw - 0.36), h: -Math.PI / 2 }, a: [number, number, number] = [x, L.floor, stand.z], ch: Chore[] = [];
  if (!trips.length || trips.some((t) => t[0] - size[0] / 2 < x + 0.5) || size[2] / 2 > L.hw - 0.24) return null;
  // (Beside the driver, along the hold's far side; and in at the bay until all of it is behind the wall.)
  const lane = Math.min(0.32, L.hw - size[2] / 2 - 0.04), end: [number, number, number] = [lockRoot(L) - LOCK.frame - size[0] / 2 - 0.25, L.floor + LOCK.over, lane];
  const STOW = 0.4, next = Math.max(LOCK_NEXT, (size[0] + 0.6) / LOCK_SPEED), T: LockTrip[] = [];
  for (const t of trips) {
    const len = (t[0] - end[0]) / LOCK_SPEED + 0.8, p = T[T.length - 1];
    // (Each is down in its place before the next arrives in the hold.)
    const start = !p ? 0.8 : Math.max(p.start + next, pickup ? p.start + p.len + STOW + 0.3 - len : 0);
    T.push(pickup ? { rest: end, to: t, start, len, on: start, off: start + len + 0.97 * STOW } : { rest: t, to: end, start, len, on: start - 0.97 * STOW, off: start + len });
  }
  const put = (kind: Chore["kind"], group: Chore["group"], len: number, extra: Partial<Chore> = {}, lock?: Fly["lock"]) => ch.push({ kind, group, len, a, b: a, face: stand.h, fly: { on: "lock", a: stand, b: stand, lock }, ...extra });
  put("tailOpen", "exit", 3.8, { hover: null });
  // (A load is stowed, or taken up, for the bed to show it so: crew.ts bedView. Between those the driver waits on the rollers.)
  let t = 0;
  for (const q of T) {
    const at = pickup ? q.start + q.len : q.start - STOW;
    put("walk", "load", at - t, { item }, { trips: T, t0: t });
    put("stow", "load", STOW, {}, { trips: T, t0: at });
    t = at + STOW;
  }
  put("fetch", "load", pickup ? 0.4 : T[T.length - 1].off + 0.3 - t, {}, { trips: T, t0: t });
  put("tailShut", "enter", 3.4, { hover: null });
  return ch;
}
// Where a load is (its middle, and its underside's height), t s after the work begins, and how far it has rolled.
export function lockLoad(q: LockTrip, t: number): { x: number; y: number; z: number; rolled: number } {
  const a = q.rest, b = q.to, k = flyRun(flyClamp((t - q.start) / q.len), 0.18, 0.75), [hold, bay] = b[0] < a[0] ? [a, b] : [b, a], x = a[0] + (b[0] - a[0]) * k;
  // (It slides over to its lane in the first two metres from its place, and comes down off the rollers there.)
  const off = flyEase(hold[0] - x, 0, 2);
  return { x, y: hold[1] + (bay[1] - hold[1]) * flyEase(hold[0] - x, 0, 0.35), z: hold[2] + (bay[2] - hold[2]) * off, rolled: x - hold[0] };
}
