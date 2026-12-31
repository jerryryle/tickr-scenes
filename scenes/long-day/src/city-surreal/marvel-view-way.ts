// How the marvels of the camera's view plan a truck's drive (marvel-bridge-way.ts and the ways beside it): its place from its speed, and its pose
// from the line that it follows. It draws nothing (marvel-ways.ts).
import type { MarvelPose } from "./marvels.ts";

export const MV_AXLES = 4;          // m: from a box truck's rear axle to its front one (truckspec.ts SPECS)
export const MV_TRUCK_MID = 1.68;   // m: from its rear axle to its middle

// The way that a truck covers whose speed goes gently from each key's to the next, in metres from `x0` at `t` = 0. It keeps the first and the last key's speed outside them.
export interface MvSpeed { t: number; v: number }
export function mvDrive(x0: number, keys: readonly MvSpeed[]): { at(t: number): number; speed(t: number): number; when(x: number): number } {
  const N = keys.length, go = (i: number, u: number) => { const a = keys[i], b = keys[i + 1]; return (b.t - a.t) * (a.v * u + (b.v - a.v) * (u * u * u - u * u * u * u / 2)); };
  const starts = [0]; for (let i = 0; i + 1 < N; i++) starts.push(starts[i] + go(i, 1));
  const sum = (t: number) => {
    if (t <= keys[0].t) return (t - keys[0].t) * keys[0].v; if (t >= keys[N - 1].t) return starts[N - 1] + (t - keys[N - 1].t) * keys[N - 1].v;
    let i = 0; while (t >= keys[i + 1].t) i++; return starts[i] + go(i, (t - keys[i].t) / (keys[i + 1].t - keys[i].t));
  };
  const at = (t: number) => x0 + sum(t) - sum(0);
  return {
    at,
    speed(t) { if (t <= keys[0].t) return keys[0].v; if (t >= keys[N - 1].t) return keys[N - 1].v; let i = 0; while (t >= keys[i + 1].t) i++; const u = (t - keys[i].t) / (keys[i + 1].t - keys[i].t); return keys[i].v + (keys[i + 1].v - keys[i].v) * u * u * (3 - 2 * u); },
    // The time at which it is at `x`.
    when(x) { let a = -60, b = 200; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (at(m) < x) a = m; else b = m; } return (a + b) / 2; },
  };
}
// Puts a truck on a level line beside the street's middle, `side(x)` to its right, with its rear axle at `x`. Its front wheels are on the line too.
export function mvOnLine(out: MarvelPose, x: number, side: (x: number) => number, rolled: number, speed: number): MarvelPose {
  const z = side(x);
  out.x = x; out.y = 0; out.z = z; out.yaw = Math.atan2(z - side(x + MV_AXLES), MV_AXLES); out.pitch = out.roll = 0; out.scale = 1; out.rolled = rolled; out.speed = speed;
  return out;
}
// How far `v` has come from `a` to `b`, from 0 to 1, starting and stopping gently.
export const mvEase = (v: number, a = 0, b = 1) => { const c = Math.max(0, Math.min(1, (v - a) / (b - a))); return c * c * c * (c * (6 * c - 15) + 10); };
// Where the journey holds a truck to be when its drive in the picture is `extra` metres longer than its street. It is where the truck is drawn until `t0` and `extra` metres short of that from
// `t1` on, and it goes gently from one to the other between them. The whole set is moved back by `extra` metres, with the truck and the camera, at some moment in between when none of the town is seen.
export function mvShorter(at: (t: number) => number, extra: number, t0: number, t1: number): (t: number) => number {
  const r = 0.12, top = 1 / (1 - r), part = (u: number) => u <= 0 ? 0 : u >= 1 ? 1 : u < r ? top * u * u / (2 * r) : u > 1 - r ? 1 - top * (1 - u) * (1 - u) / (2 * r) : top * (u - r / 2);
  return (t) => at(t) - extra * part((t - t0) / (t1 - t0));
}
// A road through points [x, z] on the ground, on a centripetal Catmull-Rom curve: its length, and the place and heading `a` metres along it. It runs straight on beyond both ends.
export interface MvPath { len: number; at(a: number): { x: number; z: number; yaw: number }; bend(a: number): number }
export function mvPath(P: readonly (readonly [number, number])[]): MvPath {
  const n = P.length - 1, get = (i: number) => i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i > n ? [2 * P[n][0] - P[n - 1][0], 2 * P[n][1] - P[n - 1][1]] : P[i], STEPS = 40;
  // Each stretch as two cubics, x and z, by their four coefficients.
  const parts = Array.from({ length: n }, (_, i) => {
    const Q = [get(i - 1), get(i), get(i + 1), get(i + 2)], d = [0, 1, 2].map((j) => Math.sqrt(Math.hypot(Q[j + 1][0] - Q[j][0], Q[j + 1][1] - Q[j][1])));
    return [0, 1].map((k) => { const [a, b, c, e] = Q.map((q) => q[k]), t1 = ((b - a) / d[0] - (c - a) / (d[0] + d[1]) + (c - b) / d[1]) * d[1], t2 = ((c - b) / d[1] - (e - b) / (d[1] + d[2]) + (e - c) / d[2]) * d[1]; return [b, t1, -3 * b + 3 * c - 2 * t1 - t2, 2 * b - 2 * c + t1 + t2]; });
  });
  const place = (w: number) => { const i = Math.max(0, Math.min(n - 1, Math.floor(w))), u = w - i, [X, Z] = parts[i], v = (c: number[]) => c[0] + u * (c[1] + u * (c[2] + u * c[3])), s = (c: number[]) => c[1] + u * (2 * c[2] + 3 * u * c[3]); return { x: v(X), z: v(Z), yaw: Math.atan2(-s(Z), s(X)) }; };
  const far = [0]; for (let i = 1, p = place(0); i <= n * STEPS; i++) { const q = place(i / STEPS); far.push(far[i - 1] + Math.hypot(q.x - p.x, q.z - p.z)); p = q; }
  const len = far[n * STEPS], at = (a: number) => {
    if (a <= 0 || a >= len) { const e = place(a <= 0 ? 0 : n - 1e-9), d = a <= 0 ? a : a - len; return { x: e.x + Math.cos(e.yaw) * d, z: e.z - Math.sin(e.yaw) * d, yaw: e.yaw }; }
    let lo = 0, hi = n * STEPS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= a) lo = m; else hi = m; } return place((lo + (a - far[lo]) / (far[hi] - far[lo])) / STEPS);
  };
  // (`bend` is how sharply it turns to the left, in 1/m.)
  return { len, at, bend(a) { let q = at(a + 0.6).yaw - at(a - 0.6).yaw; q -= Math.round(q / Math.PI / 2) * Math.PI * 2; return q / 1.2; } };
}
// A value through keys [t, v] on a smooth curve that does not overshoot them. `j` chooses another of the keys' values.
export function mvKeys(K: readonly (readonly number[])[], t: number, j = 1): number {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++;
  const rate = (n: number) => (K[n + 1][j] - K[n][j]) / (K[n + 1][0] - K[n][0]), slope = (n: number) => { if (n <= 0 || n >= K.length - 1) return 0; const a = rate(n - 1), b = rate(n); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = K[i + 1][0] - K[i][0], u = Math.max(0, Math.min(1, (t - K[i][0]) / h)), a = K[i][j], b = K[i + 1][j]; return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1));
}
// How a set's own frame stands along its street: where its origin is, and how far it is turned to the left (rad).
export interface MvPlace { x: number; z: number; turn: number }
export const mvPlaced = (p: MvPlace, x: number, z: number): [number, number] => [p.x + Math.cos(p.turn) * x + Math.sin(p.turn) * z, p.z - Math.sin(p.turn) * x + Math.cos(p.turn) * z];
// A set that a truck comes into on one heading and leaves on another stands at `from` first and at `to` in the end, so that both its ends are in line with the street. While none of the town is seen it is turned under
// the truck and the camera, from one to the other by `w`, and the truck, which is at (x, z) in the set, goes from where the one puts it to where the other does.
export function mvBetween(from: MvPlace, to: MvPlace, w: number, x: number, z: number): MvPlace {
  const turn = from.turn + (to.turn - from.turn) * w, a = mvPlaced(from, x, z), b = mvPlaced(to, x, z), o = mvPlaced({ x: 0, z: 0, turn }, x, z);
  return { x: a[0] + (b[0] - a[0]) * w - o[0], z: a[1] + (b[1] - a[1]) * w - o[1], turn };
}
// `w` in steps of 0.8 degrees of a turn of `turn`. They are too small to show in the set's light, and a few frames apart, because the lamps' light is worked out anew whenever they move.
export const mvSteps = (w: number, turn: number) => { const n = Math.round(Math.abs(turn) / 0.014); return Math.round(n * w) / n; };
// The time or the place at which a rising `get` reaches `v`, between `a` and `b`.
export function mvWhen(get: (t: number) => number, v: number, a: number, b: number): number { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (get(m) < v) a = m; else b = m; } return (a + b) / 2; }
