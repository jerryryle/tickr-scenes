// The way of `upright` (marvel-upright.ts): one speed all the way along a street, up the front of a building and over its roof on to another street.
//
// The road's middle line (`uprightLine`) goes level to the building, folds up on to its front, runs up it, and goes over the roof's round edge to the level
// of the roof. The truck drives the whole of it. The street of the town is shorter, so `along` passes more slowly from when the truck's front wheels are on
// the fold until its rear wheels are on the roof. The show turns and moves the building about the truck meanwhile, and the truck stays level in its street.
import type { MarvelWay } from "./marvels.ts";
import { plainAlong } from "./marvel-plain-way.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

export const UPRIGHT_FOOT = 124, UPRIGHT_FOLD = 5, UPRIGHT_HIGH = 100, UPRIGHT_EDGE = 14;   // m: where the fold begins on its street, the fold's radius, the roof's height, and the radius of the roof's edge
export const UPRIGHT_AXLES = 4;        // m: from the truck's rear wheels to its front ones
const UPRIGHT_FROM = 40, UPRIGHT_SECS = 20.5, UPRIGHT_QUARTER = Math.PI / 2;
export const UPRIGHT_WALL = UPRIGHT_FOLD * UPRIGHT_QUARTER, UPRIGHT_CREST = UPRIGHT_WALL + UPRIGHT_HIGH - UPRIGHT_FOLD - UPRIGHT_EDGE, UPRIGHT_ROOF = UPRIGHT_CREST + UPRIGHT_EDGE * UPRIGHT_QUARTER;   // m along the line from the foot: where the wall, the roof's edge and the roof begin
// The line at s metres past the foot: how far on it is, how high, and its slope (rad).
export function uprightLine(s: number): [number, number, number] {
  const R = UPRIGHT_FOLD, E = UPRIGHT_EDGE;
  if (s <= 0) return [s, 0, 0]; if (s < UPRIGHT_WALL) { const a = s / R; return [R * Math.sin(a), R * (1 - Math.cos(a)), a]; } if (s < UPRIGHT_CREST) return [R, R + s - UPRIGHT_WALL, UPRIGHT_QUARTER];
  if (s < UPRIGHT_ROOF) { const a = UPRIGHT_QUARTER - (s - UPRIGHT_CREST) / E; return [R + E * (1 - Math.sin(a)), UPRIGHT_HIGH - E * (1 - Math.cos(a)), a]; } return [R + E + s - UPRIGHT_ROOF, UPRIGHT_HIGH, 0];
}
const uprightDrive = (t: number) => UPRIGHT_FROM + MARVEL_V * t;
export const UPRIGHT_ARRIVES = 164;    // m along the street of the town where the roof's street begins, with as much of it ahead as the town's haze lets anyone see
export const UPRIGHT_LEAVES = (UPRIGHT_FOOT - UPRIGHT_AXLES - UPRIGHT_FROM) / MARVEL_V, UPRIGHT_LANDS = (UPRIGHT_FOOT + UPRIGHT_ROOF - UPRIGHT_FROM) / MARVEL_V;   // s: when the front wheels come to the fold, and the rear ones to the roof
const uprightX = (t: number) => plainAlong(t, UPRIGHT_LEAVES, uprightDrive(UPRIGHT_LEAVES), UPRIGHT_LANDS, UPRIGHT_ARRIVES);
export const uprightWay: MarvelWay = {
  id: "upright", length: 360, from: UPRIGHT_FROM, to: uprightX(UPRIGHT_SECS), secs: UPRIGHT_SECS,
  along: uprightX,
  pose(t, out) { out.x = uprightX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = MARVEL_V * t; out.speed = MARVEL_V; return out; },
};
