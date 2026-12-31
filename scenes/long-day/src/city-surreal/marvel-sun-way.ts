// The way of `sun` (marvel-sun.ts): the drive over the plain (marvel-plain-way.ts) with a stop in it, long enough for the driver to load the sun.
import type { MarvelWay } from "./marvels.ts";
import { PLAIN_BACK, PLAIN_FROM, PLAIN_LENGTH, plainAlong } from "./marvel-plain-way.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

const SUN_ROLL = 30, SUN_ROLLS = 2 * SUN_ROLL / MARVEL_V;   // m and s that the truck takes to stop, and to be at full speed again
const SUN_BRAKE = 96 / MARVEL_V;   // s: when it begins to brake
export const SUN_BEFORE = 2.6;     // s from the stop until the driver has the door open and turns to the sun
const SUN_LOADS = 13.45;           // s from then until the truck leaves
export const SUN_OPEN = 4, SUN_STOP = SUN_BRAKE + SUN_ROLLS, SUN_GO = SUN_STOP + SUN_BEFORE + SUN_LOADS, SUN_SHUT = SUN_GO + SUN_ROLLS + 5;   // s: the town half gone; the truck standing, and leaving; the next quarter half back
export const SUN_SECS = SUN_SHUT + 3, SUN_AT = PLAIN_FROM + SUN_BRAKE * MARVEL_V + SUN_ROLL;   // s; m driven, where it stops
const sunRamp = (u: number) => SUN_ROLL * 2 * (u - u ** 3 + u ** 4 / 2);   // (m driven in u of a braking)
// How far the truck has driven, and how fast it goes.
export function sunDrive(t: number) {
  if (t <= SUN_BRAKE) return PLAIN_FROM + MARVEL_V * t; if (t < SUN_STOP) return SUN_AT - SUN_ROLL + sunRamp((t - SUN_BRAKE) / SUN_ROLLS);
  if (t <= SUN_GO) return SUN_AT; const u = (t - SUN_GO) / SUN_ROLLS; return u < 1 ? SUN_AT + SUN_ROLL - sunRamp(1 - u) : SUN_AT + SUN_ROLL + MARVEL_V * SUN_ROLLS * (u - 1);
}
function sunSpeed(t: number) { const u = t < SUN_STOP ? (SUN_STOP - t) / SUN_ROLLS : (t - SUN_GO) / SUN_ROLLS, c = Math.max(0, Math.min(1, u)); return MARVEL_V * c * c * (3 - 2 * c); }
const sunX = (t: number) => plainAlong(t, SUN_OPEN + 0.5, sunDrive(SUN_OPEN + 0.5), SUN_SHUT - 0.7, PLAIN_BACK - 0.7 * MARVEL_V);
export const sunWay: MarvelWay = {
  id: "sun", length: PLAIN_LENGTH, from: PLAIN_FROM, to: sunX(SUN_SECS), secs: SUN_SECS,
  along: sunX,
  pose(t, out) { out.x = sunX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = sunDrive(t) - PLAIN_FROM; out.speed = sunSpeed(t); return out; },
};
