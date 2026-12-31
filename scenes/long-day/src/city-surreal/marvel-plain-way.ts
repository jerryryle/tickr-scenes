// The way of `plain` (marvel-plain.ts): straight on at one speed. The town leaves when the truck is well into the street, and the next quarter comes some 12 s later.
//
// The drive over the plain is longer than the street that it takes the place of. `plainDrive` is how far the truck has driven, and `along` is where it is on its
// street, which passes more slowly while nothing but the plain can be seen. The show slides the plain by the difference, so the picture is that of the whole drive.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

export const PLAIN_LENGTH = 360, PLAIN_FROM = 40, PLAIN_OPEN = 4, PLAIN_SHUT = 17;   // m: the street, and where the marvel begins on it; s when the town is half gone, and half back
export const PLAIN_BACK = 154;   // m along the street where the truck is when the next quarter is half back: the rest of the street is as long as the town's haze lets anyone see
const PLAIN_SECS = 20, PLAIN_SLOW = 2;   // s: the marvel, and how long the street takes to pass more slowly, and to pass at full speed again
export const plainDrive = (t: number) => PLAIN_FROM + MARVEL_V * t;
// How far along its street a truck is that leaves the town's speed behind at t0 and x0 and has it again at t1 and x1.
export function plainAlong(t: number, t0: number, x0: number, t1: number, x1: number) {
  if (t <= t0) return x0 + MARVEL_V * (t - t0); if (t >= t1) return x1 + MARVEL_V * (t - t1);
  const R = PLAIN_SLOW, v = (x1 - x0 - MARVEL_V * R) / (t1 - t0 - R), ramp = (s: number) => { const u = Math.min(1, s / R); return (MARVEL_V - v) * R * (u - u ** 3 + u ** 4 / 2); };   // (what a ramp adds to the slow speed, over s seconds of it)
  return x0 + v * (t - t0) + ramp(t - t0) + (MARVEL_V - v) * R / 2 - ramp(t1 - t);
}
const plainX = (t: number) => plainAlong(t, PLAIN_OPEN + 0.5, plainDrive(PLAIN_OPEN + 0.5), PLAIN_SHUT - 0.7, PLAIN_BACK - 0.7 * MARVEL_V);
export const plainWay: MarvelWay = {
  id: "plain", length: PLAIN_LENGTH, from: PLAIN_FROM, to: plainX(PLAIN_SECS), secs: PLAIN_SECS,
  along: plainX,
  pose(t, out) { out.x = plainX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = MARVEL_V * t; out.speed = MARVEL_V; return out; },
};
