// The way of the house that turns through itself (marvel-turning.ts): in from the west, once round the garden and a third, and out to the east, at one speed.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mgAlong, mgCurve, mgOnTrack, mgTrack } from "./marvel-geometry-path.ts";

export const TURNING_X = 105, TURNING_V = 9;   // m, m/s: the middle of the circus, along the street, and the truck's speed
const TURNING_R = 18.4, TURNING_IN = 146;       // m, degrees: the truck's circle, and where it joins it. It leaves it as far from the other side
const turningArc = (): [number, number][] => { const P: [number, number][] = [], n = 36, by = 180 - TURNING_IN; for (let i = 0; i <= n; i++) { const a = (TURNING_IN + (by - 360 - TURNING_IN) * i / n) * Math.PI / 180; P.push([Math.cos(a) * TURNING_R, Math.sin(a) * TURNING_R]); } return P; };
export const TURNING_TRACK = mgTrack(mgCurve([-95, -75, -55, -48, -39.5, -38].map((x): [number, number] => [x, MARVEL_LANE]).concat([[-27, 5.6]], turningArc(), [[27, 5.6]], [38, 39.5, 48, 55, 75, 95].map((x): [number, number] => [x, MARVEL_LANE]))
  .map(([x, z]): [number, number] => [x + TURNING_X, z])));
const turningFind = (x: number, back: boolean) => { let d = back ? TURNING_TRACK.long : 0; while (back ? TURNING_TRACK.at(d)[0] > x : TURNING_TRACK.at(d)[0] < x) d += back ? -0.01 : 0.01; return d; };
export const TURNING_JOIN = turningFind(TURNING_X - 16, false), TURNING_LEAVE = turningFind(TURNING_X + 16, true);   // m along the way: where the truck joins the circle and leaves it
const TURNING_FROM = 44, TURNING_TO = 172, TURNING_D0 = turningFind(TURNING_FROM, false), TURNING_SECS = (turningFind(TURNING_TO, true) - TURNING_D0) / TURNING_V;
export const turningGone = (t: number) => TURNING_D0 + TURNING_V * t;
export const TURNING_WAY: MarvelWay = {
  id: "turning", length: 240, from: TURNING_FROM, to: TURNING_TO, secs: TURNING_SECS, along: mgAlong(TURNING_FROM, TURNING_TO, TURNING_SECS, TURNING_V),
  pose: (t, out) => mgOnTrack(TURNING_TRACK, turningGone(t), TURNING_V, TURNING_V * t, out),
};
