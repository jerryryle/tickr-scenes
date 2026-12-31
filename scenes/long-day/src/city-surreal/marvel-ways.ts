// The way of every marvel that is built (marvels.ts MarvelWay): what the route, the journey and the map know of a marvel. The journey is planned
// without any drawing code (make headless), so each way is a module of its own, marvel-<id>-way.ts, that imports nothing which draws. The marvel's
// show, marvel-<id>.ts, imports its way from there, and is registered in marvel-makers.ts.
//
// To register a marvel, import its way and replace its line below. The comments between the lines let several branches do so without a conflict.
import type { MarvelId, MarvelPose, MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MARVEL_ARCH_WAY } from "./marvel-arch-way.ts";
import { bridgeWay } from "./marvel-bridge-way.ts";
import { plainWay } from "./marvel-plain-way.ts";
import { PIECES_WAY } from "./marvel-pieces-way.ts";
import { lyingWay } from "./marvel-lying-way.ts";
import { sunWay } from "./marvel-sun-way.ts";
import { rollingWay } from "./marvel-rolling-way.ts";
import { sizesWay } from "./marvel-sizes-way.ts";
import { SIDES_WAY } from "./marvel-sides-way.ts";
import { wallWay } from "./marvel-wall-way.ts";
import { TURNING_WAY } from "./marvel-turning-way.ts";
import { uprightWay } from "./marvel-upright-way.ts";
import { LONGER_WAY } from "./marvel-longer-way.ts";
import { shortWay } from "./marvel-short-way.ts";
import { hiddenWay } from "./marvel-hidden-way.ts";
import { shadeWay } from "./marvel-shade-way.ts";
import { handsWay } from "./marvel-hands-way.ts";

export const MARVEL_WAYS: Partial<Record<MarvelId, MarvelWay>> = {
  arch: MARVEL_ARCH_WAY,
  pieces: PIECES_WAY,
  sides: SIDES_WAY,
  turning: TURNING_WAY,
  lying: lyingWay,
  longer: LONGER_WAY,
  sizes: sizesWay,
  bridge: bridgeWay,
  wall: wallWay,
  short: shortWay,
  hidden: hiddenWay,
  shade: shadeWay,
  hands: handsWay,
  rolling: rollingWay,
  upright: uprightWay,
  plain: plainWay,
  sun: sunWay,
};

export const marvelPose = (): MarvelPose => ({ x: 0, y: 0, z: MARVEL_LANE, yaw: 0, pitch: 0, roll: 0, scale: 1, rolled: 0, speed: 0 });
// How fast the way takes the truck along its street at `t` (m/s).
export function marvelSpeed(W: MarvelWay, t: number): number {
  const a = Math.min(W.secs - 0.02, Math.max(0, t - 0.01));
  return (W.along(a + 0.02) - W.along(a)) / 0.02;
}
// Where the truck is drawn at any `t`. Before the marvel and after it the truck is on the street, at the speed it has at that end.
export function marvelAt(W: MarvelWay, t: number, out: MarvelPose): MarvelPose {
  const c = Math.min(W.secs, Math.max(0, t));
  W.pose(c, out);
  if (t !== c) { const v = marvelSpeed(W, c), d = v * (t - c); out.x += d; out.rolled += d; out.speed = v; }
  return out;
}
