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
