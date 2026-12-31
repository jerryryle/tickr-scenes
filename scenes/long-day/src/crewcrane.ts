// The sky crane (docs/long-day-cities.md, "Its deliveries", 5): a flatbed's sled hovers where a ship does for its glass tube
// (flight.ts HOVER, TUBE_AT), and an arch on its deck carries each load back past its tail and lowers it to the walkway
// on a striped beam. The driver comes out of the pod to wave it down, and a worker pushes it in at the door.
// The whole stop is one timeline, a drop's. A pickup is the same played backwards, with whoever walks facing the way they go.
import * as THREE from "three@0.187.0";
import { CURB_H } from "./grid.ts";
import { HOVER, TUBE_AT } from "./flight.ts";
import type { TruckLayout } from "./truckspec.ts";
import type { Chore } from "./chores.ts";

type Spot = { x: number; z: number };
export interface CranePlan {
  back: boolean; long: number;                     // played backwards (a pickup), and how long it all takes
  size: readonly number[]; deck: number; floor: number;   // the load's size, and the heights of the walkway and the sled's deck
  rest: number;                                    // where along the sled the arch lies when it is down
  trips: { at: [number, number, number]; go: number; grab: number; out: number; set: number; end: number; from: number }[];   // each load's place in the bed, and when the arch goes for it, takes it up, has it out past the tail and starts it down, sets it down, when it is in at the door, and when the worker comes out for it
  push: CraneWay; round: CraneWay; walk: CraneWay;   // the load's way from under the beam in at the door, the worker's round to push it, and the driver's from the pod to the tail
}
export const CRANE = { up: 3.35, lift: 0.35, arm: 0.2, hatch: { z: -0.86, half: 0.4, h: 2.02, x: 5.225 } };   // m: how high the arch's underside is over the deck, how far a load is lifted off it, and the door in the back of the pod
const CRANE_SHUT = 0.8;   // s: how long the facility's door takes to shut behind a load
const CRANE_V = 1.9, CRANE_PUSH = 1.25, CRANE_WALK = 1.4, CRANE_RISE = 2.4, CRANE_FALL = 4.2;   // m/s for loads along the deck, on the walkway and people; s for the arch to stand up and a load to go down

// A way along straight lines with its corners rounded, by the distance along it.
export interface CraneWay { pts: Spot[]; long: number }
export function craneWay(pts: Spot[], r: number): CraneWay {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z), q = Math.min(r, 0.49 * la, 0.49 * lc);
    if (q < 0.02) { out.push(b); continue; }
    for (let k = 0; k <= 10; k++) {
      const u = k / 10, p = (v: "x" | "z") => (1 - u) ** 2 * (b[v] + (a[v] - b[v]) * q / la) + 2 * u * (1 - u) * b[v] + u * u * (b[v] + (c[v] - b[v]) * q / lc);
      out.push({ x: p("x"), z: p("z") });
    }
  }
  out.push(pts[pts.length - 1]);
  let long = 0;
  for (let i = 1; i < out.length; i++) long += Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
  return { pts: out, long };
}
// Where `d` m along a way is, and which way it goes there (as a yaw), eased over the corners.
export function craneOn(w: CraneWay, d: number): Spot & { yaw: number } {
  const at = (s: number) => {
    let left = THREE.MathUtils.clamp(s, 0, w.long);
    for (let i = 1; ; i++) {
      const a = w.pts[i - 1], b = w.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= l || i === w.pts.length - 1) { const k = l ? Math.min(1, left / l) : 0; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; }
      left -= l;
    }
  };
  const p = at(d), s = THREE.MathUtils.clamp(d, 0.2, w.long - 0.2), a = at(s - 0.2), b = at(s + 0.2);
  return { ...p, yaw: Math.atan2(-(b.z - a.z), b.x - a.x) };
}
const craneEase = (t: number, a: number, b: number) => THREE.MathUtils.smootherstep(t, a, b);

// The chores of a sled's stop, its loads `trips` in the order they are worked.
export function craneChores(L: TruckLayout, pickup: boolean, trips: [number, number, number][], size: readonly number[], door: Spot, deep: number, item: Chore["item"]): Chore[] {
  const wall = door.z + 0.5, dir = door.x < TUBE_AT ? -1 : 1, half = size[0] / 2, gap = half + 0.5, inn = wall + deep + half + 1.1, side = Math.min(size[2] / 2 + 0.7, wall - 0.45);
  const push = craneWay([{ x: TUBE_AT, z: 0 }, { x: door.x, z: 0 }, { x: door.x, z: inn }], 1.8);
  const round = craneWay([{ x: door.x, z: wall + deep + 0.6 }, { x: door.x, z: side }, { x: TUBE_AT - dir * (gap + 0.25), z: side }, { x: TUBE_AT - dir * gap, z: 0 }], 0.6);
  const walk = craneWay([{ x: L.bedFront + 0.75, z: CRANE.hatch.z }, { x: L.bedRear + 1.35, z: -(L.hw - 0.34) }], 0);
  const P: CranePlan = { back: pickup, long: 0, size, deck: CURB_H - HOVER, floor: L.floor, rest: L.bedRear - 0.18, trips: [], push, round, walk };
  const ready = 0.9 + walk.long / CRANE_WALK, go0 = Math.max(CRANE_RISE, ready - 2);
  for (const at of pickup ? [...trips].reverse() : trips) {
    const p = P.trips[P.trips.length - 1], reach = (at[0] - P.rest) / 2.6 + 0.7;
    // (The worker is out and round behind it by the time it is down, and in with the one before by the time they come out.)
    const down = (at[0] - TUBE_AT) / CRANE_V + 0.8 + CRANE_FALL, come = round.long / CRANE_WALK + 0.3;
    const go = p ? Math.max(p.set + 0.5, p.end + 1 + come - (reach + 0.8 + down)) : go0;
    const grab = go + reach, out = grab + 0.8 + (at[0] - TUBE_AT) / CRANE_V + 0.8, set = out + CRANE_FALL;
    P.trips.push({ at, go, grab, out, set, end: set + 0.5 + push.long / CRANE_PUSH + 0.6, from: set - come });
  }
  const last = P.trips[P.trips.length - 1], off = last.set + 1.4;
  P.long = Math.max(off + walk.long / CRANE_WALK + 0.9, last.end + CRANE_SHUT, last.set + 1.2 + CRANE_RISE);   // (the driver goes back in while the last load is pushed to the door, and the door has shut behind it)
  // (The bed shows a load gone, or there, at a `stow`: crew.ts bedView.)
  const ch: Chore[] = [], a: [number, number, number] = [walk.pts[1].x, L.floor, walk.pts[1].z];
  const still = { x: a[0], y: L.floor, z: a[2], h: Math.PI };
  const put = (kind: Chore["kind"], group: Chore["group"], to: number, t0: number, extra: Partial<Chore> = {}) => ch.push({ kind, group, len: to - t0, a, b: a, face: Math.PI, fly: { on: "crane", a: still, b: still, crane: { plan: P, t0 } }, ...extra });
  const marks = P.trips.map((t) => (pickup ? P.long - t.grab - 0.4 : t.grab)).sort((q, r) => q - r);
  let t = Math.min(ready, marks[0] - 0.1);
  put("wait", "exit", t, 0, { hover: HOVER });
  for (const m of marks) { put("walk", "load", m, t, { item }); put("stow", "load", m + 0.4, m); t = m + 0.4; }
  const close = Math.max(t + 0.1, P.long - walk.long / CRANE_WALK - 0.9);
  put("wait", "load", close, t);
  put("wait", "enter", P.long, close);
  return ch;
}

export interface CraneNow {
  arch: { up: number; x: number; head: number; beam: number; tip: number };   // how far the arch is up, where it is, where its head is, and how bright and how long (down to `tip`) the beam is
  loads: { trip: number; x: number; y: number; z: number; yaw: number }[];
  worker: (Spot & { yaw: number; gone: number; push: number; look: number }) | null;   // (gone: how far they have walked)
  driver: Spot & { yaw: number; gone: number; walk: number; wave: number; look: number; out: boolean };
  hatch: number; door: number;                     // how far the pod's door and the facility's are open
}
export function craneAt(P: CranePlan, now: number): CraneNow {
  const t = P.back ? P.long - now : now, way = P.back ? -1 : 1, last = P.trips[P.trips.length - 1], over = P.floor + CRANE.lift, turned = P.push.pts[1].x < TUBE_AT ? Math.PI : 0;
  const N: CraneNow = { arch: { up: craneEase(t, 0, CRANE_RISE) * (1 - craneEase(t, last.set + 1.2, last.set + 1.2 + CRANE_RISE)), x: P.rest, head: P.rest, beam: 0, tip: over }, loads: [], worker: null, driver: null!, hatch: 0, door: 0 };
  P.trips.forEach((q, i) => {
    const [x0, , z0] = q.at, A = N.arch;
    // (The arch: to the load, back to the tail with it, and its arm on out past the tail. It goes home as the load is let go.)
    if (t >= q.go && t < q.set + 1.2) {
      const there = craneEase(t, q.go, q.grab), x = P.rest + (x0 - P.rest) * there, u = craneEase(t, q.grab + 0.8, q.out);
      A.head = t < q.grab ? x : x0 + (TUBE_AT - x0) * u; if (t > q.set + 0.3) A.head = TUBE_AT + (P.rest - TUBE_AT) * craneEase(t, q.set + 0.3, q.set + 1.2);
      A.x = Math.max(P.rest, A.head);
      A.beam = craneEase(t, q.grab - 0.15, q.grab + 0.3) * (1 - craneEase(t, q.set + 0.05, q.set + 0.35));
    }
    if (t < q.grab + 0.012 || t > q.end) return;   // (from when the bed no longer shows it, or, backwards, until it does)
    const fall = craneEase(t, q.out, q.set), u = craneEase(t, q.grab + 0.8, q.out), sway = Math.sin((t - q.out) * 2.6) * 0.05 * Math.sin(Math.PI * fall);
    let y = q.at[1] + (over - q.at[1]) * craneEase(t, q.grab + 0.2, q.grab + 0.8), x = x0 + (TUBE_AT - x0) * u, z = z0 * (1 - u) + sway, yaw = turned * craneEase(t, q.out + 0.3, q.set - 0.5);
    y += (P.deck - y) * fall;
    if (t < q.set + 0.1) A.tip = y + P.size[1] * 0.5;
    if (t > q.set + 0.5) {
      const d = P.push.long * cranePush((t - q.set - 0.5) / (q.end - q.set - 0.5)), p = craneOn(P.push, d);
      x = p.x; z = p.z; yaw = d < 0.2 ? turned : p.yaw;
    }
    N.loads.push({ trip: P.back ? P.trips.length - 1 - i : i, x, y, z, yaw });
  });
  // The worker: out and round behind the load, then pushing it in. (Backwards: pulling it out, and round and in.)
  for (const q of P.trips) {
    // (The door opens before the worker comes out and shuts after they are in, so it moves while they are out of sight.)
    N.door = Math.max(N.door, craneEase(t, q.from - 0.7, q.from) * (1 - craneEase(t, q.from + 2.4, q.from + 3.2)), craneEase(t, q.end - 5.4, q.end - 4.6) * (1 - craneEase(t, q.end, q.end + CRANE_SHUT)));
    if (t < q.from || t > q.end) continue;
    const gap = P.size[0] / 2 + 0.5;
    if (t < q.set + 0.5) {
      const come = q.set - 0.3 - q.from, d = P.round.long * cranePush((t - q.from) / come), p = craneOn(P.round, d), k = craneEase(t, q.set - 0.7, q.set + 0.1), moving = d < P.round.long - 0.01;
      const face = p.yaw + (way < 0 ? Math.PI : 0), to = turned, yaw = moving || k ? craneTurn(face, to, k) : face;
      N.worker = { x: p.x, z: p.z, yaw, gone: way * d, push: craneEase(t, q.set + 0.1, q.set + 0.5), look: 0.5 * (1 - k) };
    } else {
      const d = P.push.long * cranePush((t - q.set - 0.5) / (q.end - q.set - 0.5)), p = craneOn(P.push, d), yaw = d < 0.2 ? turned : p.yaw;
      N.worker = { x: p.x - Math.cos(yaw) * gap, z: p.z + Math.sin(yaw) * gap, yaw, gone: P.round.long + d, push: 1, look: 0 };
    }
  }
  // The driver: out of the pod to the tail, waving each load down, and back in.
  const long = P.walk.long, t1 = 0.9 + long / CRANE_WALK, back = P.long - 0.9 - long / CRANE_WALK, d = long * (cranePush((t - 0.9) / (t1 - 0.9)) - cranePush((t - back) / (P.long - 0.9 - back))), p = craneOn(P.walk, d);
  const homeward = t > back ? craneEase(t, back - 0.4, back + 0.5) : craneEase(t, back - 0.4, back + 0.5), out = homeward > 0 ? homeward : 1 - craneEase(t, t1 - 0.3, t1 + 0.5);
  const spot = Math.atan2(-(0 - p.z), TUBE_AT - p.x), going = (homeward > 0) !== P.back ? 0 : Math.PI;
  let wave = 0, look = 0;
  for (const q of P.trips) { wave = Math.max(wave, craneEase(t, q.out - 0.6, q.out) * (1 - craneEase(t, q.set - 0.2, q.set + 0.5))); look = Math.max(look, craneEase(t, q.out, q.set) * (1 - craneEase(t, q.set + 1.5, q.set + 2.5))); }
  N.driver = { x: p.x, z: p.z, yaw: craneTurn(spot, going, out), gone: way * (homeward > 0 ? long + (long - d) : d), walk: craneEase(d, 0, 0.5) * craneEase(long - d, 0, 0.5), wave, look, out: d > 0.01 };
  N.hatch = Math.max(craneEase(t, 0, 0.7) * (1 - craneEase(t, 2.4, 3.2)), craneEase(t, P.long - 3.2, P.long - 2.4) * (1 - craneEase(t, P.long - 0.7, P.long)));
  return N;
}
const cranePush = (u: number) => { const k = THREE.MathUtils.clamp(u, 0, 1), e = 0.12; return k < e ? k * k / (2 * e * (1 - e)) : k > 1 - e ? 1 - (1 - k) ** 2 / (2 * e * (1 - e)) : (k - e / 2) / (1 - e); };   // (steady, but for its start and stop)
const craneTurn = (a: number, b: number, k: number) => a + (THREE.MathUtils.euclideanModulo(b - a + Math.PI, 2 * Math.PI) - Math.PI) * k;
// What there is to see: the deck, as a load is taken up and as the driver comes and goes, or the walkway, as one comes down and goes in.
export function craneView(P: CranePlan, now: number): "craneDeck" | "craneLow" {
  // (Its first and last second take the view next to them, which else would be a flash.)
  const at = Math.min(Math.max(now, 1), P.long - 1), t = P.back ? P.long - at : at;
  return P.trips.some((q) => t > q.out + 0.3 && t < q.end + 0.3) ? "craneLow" : "craneDeck";
}
