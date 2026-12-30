// The barge drop (docs/long-day-cities.md, "Its deliveries", 6), and the pad that a ship's pilot rides out of its belly.
//
// At a barge drop a string of robots flies in at the barge's tail, each takes a pallet in its claws, and they fly them to the door.
// Meanwhile the driver rides down out of the tug on one of its lifting pads and round to its nose, where a robot
// clerk holds up a form in triplicate to be signed. At a dock the robots fly straight into the bay, and the driver stays in.
// The whole stop is one timeline, a drop's, and a pickup is the same played backwards, as at a sky crane's stop (crewcrane.ts).
//
// The pad also takes the driver from ship to ship at a swap. Nobody in a flown town has a door to climb down from.
import * as THREE from "three@0.187.0";
import { CURB_H } from "./grid.ts";
import { DOCK_DEPTH } from "./facilities.ts";
import { craneOn, craneWay } from "./crewcrane.ts";
import type { CraneWay } from "./crewcrane.ts";
import { SHIP_HULLS, shipBelly } from "./city-scifi/ship-hulls.ts";
import type { TruckLayout, TruckModel } from "./truckspec.ts";
import type { Chore } from "./chores.ts";

const padEase = (t: number, a: number, b: number) => THREE.MathUtils.smootherstep(t, a, b);

// ---- the pad ------------------------------------------------------------------------------------
export const PAD = { r: 0.56, low: -2.4, sink: 0.9, down: 2.3, speed: 3.4 };   // m: its radius, and how high it flies under the ships; s: for the pilot to sink out of the cockpit, and to come down; m/s
// The hole it leaves in a ship's belly, in the truck's frame: the foremost of its lifting pads.
export function padHole(m: TruckModel): { x: number; y: number } {
  const S = SHIP_HULLS[m], x = S.pads[S.pads.length - 1], F = S.hulls.find((h) => x >= h.tail && x <= h.nose1) ?? S.hulls[0];
  return { x, y: shipBelly(F, x) - 0.16 };
}
// Where the pad is on its way down out of a ship, `t` seconds after its pilot begins to go: how far the pilot has sunk in the cockpit, and the pad's height.
export const padDown = (m: TruckModel, t: number) => { const y = padHole(m).y; return { sink: padEase(t, 0, PAD.sink), y: y + (PAD.low - y) * padEase(t, PAD.sink, PAD.sink + PAD.down) }; };

// A swap's chores, for ships whose holes are `far` metres apart.
export function padSwap(far: number): Chore[] {
  const len = PAD.sink + PAD.down, still = { x: 0, y: 0, z: 0, h: 0 }, put = (group: Chore["group"], l: number): Chore => ({ kind: "wait", group, len: l, fly: { on: "pad", a: still, b: still } });
  return [put("exit", len), put("walk", far / PAD.speed + 1), put("enter", len)];
}

// Where the pad is in the world at a swap, and the driver on it: under the old ship, on the way, or under the new one.
export function padSwapAt(ph: { phase: string; t: number; len: number }, oldT: PadShip, newT: PadShip, out: THREE.Vector3): THREE.Vector3 {
  const under = (T: PadShip, y: number, v: THREE.Vector3) => { T.root.updateMatrixWorld(); return v.set(padHole(T.model).x, y, 0).applyMatrix4(T.root.matrixWorld); };
  if (ph.phase === "walk") return under(oldT, PAD.low, out).lerp(under(newT, PAD.low, new THREE.Vector3()), padEase(ph.t / ph.len, 0, 1));
  if (ph.phase === "park" || ph.phase === "exit") return under(oldT, padDown(oldT.model, ph.phase === "exit" ? ph.t : 0).y, out);
  return under(newT, padDown(newT.model, ph.phase === "enter" ? ph.len - ph.t : 0).y, out);
}
interface PadShip { model: TruckModel; root: THREE.Object3D }

// ---- the barge drop ------------------------------------------------------------------------------
export interface BargePlan {
  back: boolean; long: number;                 // played backwards (a pickup), and how long it all takes
  size: readonly number[]; floor: number;
  way: CraneWay; tail: number;                 // the robots' way from inside the building to the front of the hold, and where along it the tail is
  mouth: number;                               // how far along it the doorway is
  dock: boolean;
  trips: { at: [number, number, number]; d: number; into: number; go: number }[];   // each load's place, how far along the way that is, and when its robot sets out for it and leaves with it
  clerk: CraneWay | null;                      // the clerk's way to the tug's nose
}
const BG_V = 3.8, BG_A = 3.2, BG_GAP = 2.1, BG_HIGH = 1.75, BG_LOW = 0.28, BG_OVER = 0.45, BG_LANE = 3.2, BG_QUICK = 1.5;   // m/s, m/s2; m: between robots, a load's height over the walkway and at the door, how far over the loads an empty robot flies in, and how far out their way along the walkway is; and how many times as fast the clerk is
const BG_NOSE = { pad: 7.7, clerk: 9.0, y: 0.35 };                          // m: where the driver and the clerk meet, ahead of the tug
const BG_OUT = PAD.sink + PAD.down, BG_ROUND = 2.6, BG_DOOR = 0.6;                  // s: the driver under the ship, and from there round to its nose; and how long the facility's door takes to open or shut
// How far something has gone `t` seconds after it sets off, and how long it takes to go `d` and stop there.
const bgRun = (t: number) => (t <= 0 ? 0 : t < BG_V / BG_A ? 0.5 * BG_A * t * t : BG_V * (t - 0.5 * BG_V / BG_A));
const bgLong = (d: number) => d / BG_V + BG_V / BG_A;
const bgTo = (t: number, d: number) => { const T = bgLong(d); return t >= T ? d : t < T / 2 ? bgRun(t) : d - bgRun(T - t); };

export function bargeChores(L: TruckLayout, pickup: boolean, trips: [number, number, number][], size: readonly number[], door: { x: number; z: number } | null, deep: number, item: Chore["item"]): Chore[] {
  const end = L.bedFront - 0.3, back = L.bedRear - 1.9, inn = door ? door.z + 0.5 + deep + 1.3 : 0;
  const way = door ? craneWay([{ x: door.x, z: inn }, { x: door.x, z: BG_LANE }, { x: back, z: BG_LANE }, { x: back, z: 0 }, { x: end, z: 0 }], 1.3) : craneWay([{ x: L.bedRear - DOCK_DEPTH + 0.8, z: 0 }, { x: end, z: 0 }], 0);
  const at0 = way.long - end, order = pickup ? [...trips].reverse() : trips;
  const P: BargePlan = { back: pickup, long: 0, size, floor: L.floor, way, tail: at0 + L.bedRear, mouth: door ? inn - door.z - 0.5 : 0, dock: !door, trips: [], clerk: null };
  // In, the deepest first, one behind another. Out, the rearmost first, each once there is room behind the one before.
  const n = order.length, ds = order.map((p) => at0 + p[0]);
  const into = ds.map((_, i) => (door ? BG_DOOR + 0.3 : 0.5) + (n - 1 - i) * BG_GAP / BG_V), all = Math.max(...ds.map((d, i) => into[i] + bgLong(d))) + 0.7;
  const go: number[] = [];
  ds.forEach((d, i) => { let t = all; for (let j = 0; j < i; j++) t = Math.max(t, go[j] + 0.46, go[j] + (BG_GAP - (d - ds[j])) / BG_V); go.push(t); });
  order.forEach((at, i) => P.trips.push({ at, d: ds[i], into: into[i], go: go[i] }));
  P.long = Math.max(...ds.map((d, i) => go[i] + d / BG_V + BG_V / BG_A)) + 0.4;
  if (door) {
    P.clerk = craneWay([{ x: door.x, z: inn }, { x: door.x, z: 0 }, { x: BG_NOSE.clerk, z: 0 }], 1.3);   // (up and over the barge and the tug)
    P.long = Math.max(P.long, 2 * (BG_OUT + BG_ROUND) + 5);
  }
  const ch: Chore[] = [], still = { x: 0, y: L.floor, z: 0, h: 0 }, put = (kind: Chore["kind"], group: Chore["group"], to: number, t0: number, extra: Partial<Chore> = {}) => ch.push({ kind, group, len: to - t0, fly: { on: "barge", a: still, b: still, barge: { plan: P, t0 } }, ...extra });
  // (The bed shows a load gone, or there, at a `stow`: crew.ts bedView.)
  const marks = P.trips.map((q) => (pickup ? P.long - q.go - 0.4 : q.go)).sort((a, b) => a - b);
  let t = Math.min(BG_OUT, marks[0] - 0.1);
  put("wait", "exit", t, 0);
  for (const m of marks) { if (m - t > 1e-3) put("wait", "load", m, t, { item }); put("stow", "load", m + 0.4, m); t = m + 0.4; }
  put("wait", "load", P.long - 0.1, t); put("wait", "enter", P.long, P.long - 0.1);
  return ch;
}

export interface BargeNow {
  tail: number; door: number;                  // how far the barge's tail and the facility's door are open
  bots: { x: number; y: number; z: number; yaw: number; lean: number; load: number }[];   // (y: where its load's floor is or would be; load: the trip it carries, or -1)
  clerk: { x: number; y: number; z: number; yaw: number } | null;
  pad: { x: number; y: number; z: number; sink: number; beam: number } | null;   // null: the driver is in the cockpit
  sign: number;                                // how many copies are signed, and the share of the next
}
export function bargeAt(P: BargePlan, now: number): BargeNow {
  const t = P.back ? P.long - now : now, N: BargeNow = { tail: padEase(t, 0, 1.6) * (1 - padEase(t, P.long - 1.7, P.long - 0.1)), door: 0, bots: [], clerk: null, pad: null, sign: 0 };
  const high = (d: number) => {   // a load's height along the way
    const deck = P.floor + 0.15;
    if (P.dock) return deck;
    const out = BG_HIGH + (deck - BG_HIGH) * padEase(d, P.tail - 2.6, P.tail - 0.9);
    return CURB_H + BG_LOW + (out - CURB_H - BG_LOW) * padEase(d, P.mouth + 2.8, P.mouth + 6.2);   // (down before the door's awning)
  };
  // (The door is as far open as one who is `d` along the way needs. It opens before they set off at `a` and shuts after they are in at `b`.)
  const open = (d: number, a: number, b: number) => { if (!P.dock) N.door = Math.max(N.door, (1 - padEase(Math.abs(Math.max(d, 0) - P.mouth), 1.6, 3.2)) * padEase(t, a - BG_DOOR, a) * (1 - padEase(t, b, b + BG_DOOR))); };
  P.trips.forEach((q, i) => {
    const loaded = t >= q.go, d = loaded ? q.d - bgRun(t - q.go) : bgTo(t - q.into, q.d);
    open(d, q.into, q.go + q.d / BG_V + 0.5 * BG_V / BG_A);
    if (t < q.into || d < 0.05) return;
    const p = craneOn(P.way, d), z = p.z + q.at[2] * padEase(d, P.tail - 1.5, P.tail - 0.2);
    // (An empty one flies in over the loads and comes down on its own.)
    const near = loaded ? 0 : padEase(d, P.tail - 2.2, P.tail - 0.6) * (1 - padEase(t - q.into, bgLong(q.d) - 0.3, bgLong(q.d) + 0.4));
    const y = loaded ? q.at[1] + (high(d) - q.at[1]) * padEase(t, q.go, q.go + 0.45) : high(d) - 0.15 * padEase(d, P.tail - 0.9, P.tail) + BG_OVER * near;
    // (Towards the building it flies face first, having turned round behind the tail.)
    const turn = loaded !== P.back ? Math.PI * (1 - padEase(d, P.tail - 4.6, P.tail - 1.8)) : 0, slow = loaded ? padEase(t - q.go, 0, 0.4) - padEase(t - q.go, 0.6, 1.4) : 0;
    N.bots.push({ x: p.x, y, z, yaw: (d > P.tail - 0.4 ? 0 : p.yaw) + turn, lean: 0.12 * slow, load: loaded && t > q.go + 0.012 ? (P.back ? P.trips.length - 1 - i : i) : -1 });
  });
  if (P.clerk) {
    const C = P.clerk, t1 = BG_DOOR, t2 = P.long - BG_DOOR, q = BG_QUICK, T = bgLong(C.long) / q, go = bgTo((t - t1) * q, C.long) - bgTo((t - t2 + T) * q, C.long), p = craneOn(C, go), away = t > P.long / 2 !== P.back ? Math.PI : 0;
    const there = padEase(go, C.long - 2.2, C.long - 0.3);
    open(go, t1, t2);
    if (go > 0.05) { N.clerk = { x: p.x, z: p.z, y: CURB_H + 1.35 + 3.8 * padEase(go, P.mouth + 2.1, P.mouth + 4) * (1 - padEase(go, C.long - 1.9, C.long)), yaw: bgSwing(p.yaw + away, Math.PI, there) }; }
    // The driver, out and back by the same way.
    const s = Math.min(t, P.long - t), D = padDown("tractor", s), u = padEase(s, BG_OUT, BG_OUT + BG_ROUND * 0.62), v = padEase(s, BG_OUT + BG_ROUND * 0.5, BG_OUT + BG_ROUND), x0 = padHole("tractor").x;
    N.pad = { x: x0 + (BG_NOSE.pad - x0) * u, y: D.y + (BG_NOSE.y - D.y) * v, z: 0, sink: D.sink, beam: D.sink * (1 - u) };
    const a = BG_OUT + BG_ROUND + 0.5, b = P.long - a; N.sign = 3 * THREE.MathUtils.clamp((now - a) / (b - a), 0, 1);
  }
  return N;
}
const bgSwing = (a: number, b: number, k: number) => a + (THREE.MathUtils.euclideanModulo(b - a + Math.PI, 2 * Math.PI) - Math.PI) * k;
// What there is to see: the robots at the barge's tail, one of them close to, or the signing at the tug's nose, once the last of them is in the hold.
export function bargeView(P: BargePlan, now: number): "bargeTail" | "bargeNose" | "bargeBot" {
  const t = P.back ? P.long - now : now, a = BG_OUT + 0.4, f = P.trips[0], u = t - f.go - BG_V / BG_A / 2, d = f.d - BG_V * u;
  if (!P.dock && d < P.tail - 3.2 && d > P.mouth - 2.5) return "bargeBot";   // (from by the door, as the first of them comes along the walkway with its load)
  return !P.dock && t > a && t < Math.max(P.trips[0].go - 0.6, a + 4.5) ? "bargeNose" : "bargeTail";
}
