// The way of `rolling` (marvel-rolling.ts): straight on at one speed. The street curls up ahead of the truck, stays so while the truck drives on, and lies down again.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

export const ROLLING_RISES = 1.5, ROLLING_UP = 3.5, ROLLING_HOLD = 5, ROLLING_DOWN = 3.5;   // s: when it begins, and how long it rises, stays and lies down
const ROLLING_FROM = 26, ROLLING_SECS = 15, rollingX = (t: number) => ROLLING_FROM + MARVEL_V * t;
export const rollingWay: MarvelWay = {
  id: "rolling", length: 360, from: ROLLING_FROM, to: rollingX(ROLLING_SECS), secs: ROLLING_SECS,
  along: rollingX,
  pose(t, out) { out.x = rollingX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = MARVEL_V * t; out.speed = MARVEL_V; return out; },
};
