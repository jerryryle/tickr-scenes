// The way of the square of the wrong sizes (marvel-sizes.ts): a street, a square whose ground slopes, and the street beyond it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MV_AXLES, mvDrive, mvEase, mvOnLine, mvShorter } from "./marvel-view-way.ts";

// The square's own frame: x away from the **eye**, from which it looks right, y up and z to the right. A point that seems to be z metres to the right of the eye is really q = 1 + SIZES_PULL z times
// as near as it seems, on its own line of sight. That keeps flat things flat and upright things upright, and makes the level ground a slope that rises to the right.
export const SIZES_EYE = [0, 6, 0] as const, SIZES_PULL = 0.038, SIZES_RISE = SIZES_PULL * SIZES_EYE[1];   // SIZES_RISE: how far the real ground rises for each metre to the right
export const SIZES_LANE = 24;                                  // m: how far ahead of the eye the truck's line over the square seems to be
const SIZES_LEVEL = [15, 23], SIZES_LOW = [-78, -92];          // m: the slope dies away between these two real z on the right, and between these two on the left
// The real ground's height at a real z, and its slope there.
export function sizesGround(z: number): [number, number] {
  if (z < SIZES_LOW[0]) { const [a, b] = SIZES_LOW, u = a - Math.max(z, b), L = a - b; return [(a - u + u * u / (2 * L)) * SIZES_RISE, SIZES_RISE * (1 - u / L)]; }
  const [a, b] = SIZES_LEVEL; if (z <= a) return [z * SIZES_RISE, SIZES_RISE]; const u = Math.min(z, b) - a, L = b - a; return [(a + u - u * u / (2 * L)) * SIZES_RISE, SIZES_RISE * (1 - u / L)];
}
export const SIZES_TOP = sizesGround(99)[0];                   // m: the height of the street beyond over the square's ground straight ahead of the eye
// A line across the square that seems to be x ahead of the eye is really a straight one, which runs the way `sizesYaw(x)`. This is the real x and z on it, `d` metres to the right of the point straight ahead.
export const sizesAcross = (x: number, d: number): [number, number] => { const l = Math.hypot(x, 1 / SIZES_PULL); return [x - d * x / l, d / SIZES_PULL / l]; };
export const sizesYaw = (x: number) => Math.atan2(-1 / SIZES_PULL, -x);

export const SIZES_THERE = 8.8;                                // s: when the camera is at the eye, and the square is drawn out from then on
export const SIZES_CLOCK = SIZES_THERE + 2.76;                 // s: when the clock of the square's own events begins
const SIZES_NEAR = 1.05;                                       // m: from the truck's middle to its near wheels
const sizesMix = (a: number, b: number, u: number) => a + (b - a) * u;
const SIZES_LENGTH = 240, SIZES_FROM = 40, SIZES_TO = SIZES_LENGTH - 55;
const SIZES_SECS = SIZES_CLOCK + 17.8, SIZES_START = -37.5;    // SIZES_START: the truck's place on its line as that clock begins, in metres to the right of the point straight ahead of the eye
const sizesDrive = mvDrive(SIZES_FROM, [{ t: 0, v: 10 }, { t: 3, v: 8 }, { t: SIZES_THERE, v: 8 }, { t: SIZES_CLOCK, v: 3.6 }, { t: SIZES_CLOCK + 9.2, v: 3.6 }, { t: SIZES_CLOCK + 12.2, v: 10.8 }]);
// The truck's rear axle on its line over the square.
export const sizesOn = (t: number) => SIZES_START + sizesDrive.at(t) - sizesDrive.at(SIZES_CLOCK);
// Where the point of that line straight ahead of the eye is along the street, once the square is drawn out. SIZES_EXTRA is how much longer the drive is than the street (m).
export const SIZES_AT = SIZES_TO - sizesOn(SIZES_SECS);
const SIZES_EXTRA = sizesDrive.at(SIZES_SECS) - SIZES_TO;
export const sizesWay: MarvelWay = {
  id: "sizes", length: SIZES_LENGTH, from: SIZES_FROM, to: SIZES_TO, secs: SIZES_SECS,
  along: mvShorter((t) => sizesDrive.at(t), SIZES_EXTRA, 3, SIZES_CLOCK + 15),
  pose(t, out) {
    const x = sizesDrive.at(t); mvOnLine(out, x, () => MARVEL_LANE, x - SIZES_FROM, sizesDrive.speed(t));
    if (t < SIZES_THERE) return out;
    // Its nose goes by the heights under its two axles. Its side goes by the slope between them, but while the camera is at the eye it leans straight away from the eye instead, so that it looks upright
    // from there. Its near wheels are on the road then, and its far ones, which cannot be seen, are a little way into it.
    const d = sizesOn(t), [x0, z] = sizesAcross(SIZES_LANE, d), z1 = sizesAcross(SIZES_LANE, d + MV_AXLES)[1], [y, slope] = sizesGround(z), rise = (sizesGround(z1)[0] - y) / MV_AXLES, yaw = sizesYaw(SIZES_LANE), falls = -slope * Math.cos(yaw);
    const on = x0 * Math.cos(yaw) - z * Math.sin(yaw), right = x0 * Math.sin(yaw) + z * Math.cos(yaw), lifts = on < -1 ? rise * right / on : 0, pitch = out.pitch = Math.atan(rise), left = 1 - mvEase(t - SIZES_CLOCK, 7.4, 10.6);
    out.x = SIZES_AT + d; out.y = y - SIZES_TOP - (falls + lifts) * SIZES_NEAR * left; out.roll = sizesMix(Math.atan(falls * Math.cos(pitch)), -Math.asin(lifts / Math.hypot(rise * lifts, lifts, 1 + rise * rise) / Math.cos(pitch)), left);
    return out;
  },
};
