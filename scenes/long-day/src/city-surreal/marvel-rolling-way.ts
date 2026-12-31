// The way of `rolling` (marvel-rolling.ts): one speed all the way along a street, round a half turn and out on to another street.
//
// The road's middle line (`rollingLine`) goes level to the foot of the curve, up round it, and back level over where it came from. The street ahead of the truck rises to
// that shape, and stays so. The truck drives the whole of it. The street of the town is shorter, so `along` passes more slowly while none of the town is seen.
// The show turns the street about the truck meanwhile, and the truck stays level.
import type { MarvelWay } from "./marvels.ts";
import { plainAlong } from "./marvel-plain-way.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

export const ROLLING_RISES = 1.5, ROLLING_UP = 3.5;   // s: when the street begins to rise, and how long it takes
export const ROLLING_R = 44, ROLLING_FOOT = 110, ROLLING_TOP = ROLLING_FOOT + Math.PI * ROLLING_R;   // m: the curve's radius, and where along the line it begins and ends
export const ROLLING_AXLES = 4;                       // m: from the truck's rear wheels to its front ones
const ROLLING_FROM = 40, ROLLING_ARRIVES = 164;       // m along the street of the town: where the marvel begins, and where the truck is when the town is there again, with as much of the street ahead as the town's haze lets anyone see
export const ROLLING_LANDS = (ROLLING_TOP - ROLLING_FROM) / MARVEL_V, ROLLING_BACK = ROLLING_LANDS + 2.6, ROLLING_SECS = ROLLING_BACK + 0.3;   // s: when the truck is off the curve, when the town is there again, and the end
export const ROLLING_SLID = ROLLING_FROM + MARVEL_V * ROLLING_BACK - ROLLING_ARRIVES;   // m: how much farther the truck has driven by then than its street has gone by
// The line at s metres along it, for a curve of radius R: how far on it is, how high, and its slope (rad).
export function rollingLine(s: number, R = ROLLING_R): [number, number, number] {
  const a = Math.min(Math.PI, Math.max(0, (s - ROLLING_FOOT) / R)), past = Math.max(0, s - ROLLING_FOOT - Math.PI * R);
  return [Math.min(s, ROLLING_FOOT) + R * Math.sin(a) - past, R * (1 - Math.cos(a)), a];
}
const rollingX = (t: number) => plainAlong(t, ROLLING_RISES, ROLLING_FROM + MARVEL_V * ROLLING_RISES, ROLLING_BACK, ROLLING_ARRIVES);
export const rollingWay: MarvelWay = {
  id: "rolling", length: 360, from: ROLLING_FROM, to: rollingX(ROLLING_SECS), secs: ROLLING_SECS,
  along: rollingX,
  pose(t, out) { out.x = rollingX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = MARVEL_V * t; out.speed = MARVEL_V; return out; },
};
