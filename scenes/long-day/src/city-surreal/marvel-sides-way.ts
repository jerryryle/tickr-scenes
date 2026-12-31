// The way of the house with too many sides (marvel-sides.ts): in from the west, twice round the green with the house on the left, and out to the east, at one speed.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mgAlong, mgClamp, mgEase, mgOnTrack, mgTrack } from "./marvel-geometry-path.ts";

export const SIDES_X = 180, SIDES_MID = 11.8;   // m: the circus's middle, along the street and to the left of it. The street meets the truck's circle at its side
export const SIDES_R = 14, SIDES_V = 8.8;       // m, m/s: the truck's circle and its speed
export const SIDES_NARROW = 58;                   // m from the circus's middle: how far out its streets are narrow. The truck is on the circle's line there
const SIDES_BEND = 9, SIDES_ARC = 4 * Math.PI * SIDES_R, SIDES_LEAD = 110;   // m: how long the truck takes to go from the straight into the curve, its way round, and how much straight way there is at either end
// The truck's way, whose curve begins SIDES_LEAD m along it. On the streets it drifts from the kerb lane to the circle's line and back.
export const SIDES_TRACK = (() => {
  const P: [number, number][] = [], step = 0.05; let x = 0, z = 0, h = 0, cx = 0, cz = 0, n = 0;
  for (let d = -SIDES_LEAD; d < SIDES_ARC + SIDES_BEND + SIDES_LEAD; d += step) {
    if (n++ % 20 === 0) P.push([x, z]); if (Math.abs(d - SIDES_ARC / 2) < step / 2) { cx = x - Math.sin(h) * SIDES_R; cz = z - Math.cos(h) * SIDES_R; }
    h += step / SIDES_R * mgClamp(Math.min(d, SIDES_ARC + SIDES_BEND - d) / SIDES_BEND); x += Math.cos(h) * step; z -= Math.sin(h) * step;
  }
  const line = -cz - SIDES_MID, last = P.length - 1;   // (the lane that the circle's line makes of the street)
  return mgTrack(P.map(([a, b], i) => [a - cx + SIDES_X, b - cz - SIDES_MID + (MARVEL_LANE - line) * (1 - mgEase(Math.min(i, last - i), 15, 52))]));
})();
const sidesFind = (x: number, back: boolean) => { let d = back ? SIDES_TRACK.long : 0; while (back ? SIDES_TRACK.at(d)[0] > x : SIDES_TRACK.at(d)[0] < x) d += back ? -0.01 : 0.01; return d; };
const SIDES_FROM = 80, SIDES_TO = 282, SIDES_D0 = sidesFind(SIDES_FROM, false), SIDES_SECS = (sidesFind(SIDES_TO, true) - SIDES_D0) / SIDES_V;
export const sidesGone = (t: number) => SIDES_D0 + SIDES_V * t;
export const SIDES_WAY: MarvelWay = {
  id: "sides", length: 360, from: SIDES_FROM, to: SIDES_TO, secs: SIDES_SECS, along: mgAlong(SIDES_FROM, SIDES_TO, SIDES_SECS, SIDES_V),
  pose: (t, out) => mgOnTrack(SIDES_TRACK, sidesGone(t), SIDES_V, SIDES_V * t, out),
};
