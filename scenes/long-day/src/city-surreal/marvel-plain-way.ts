// The way of `plain` (marvel-plain.ts): straight on at one speed. The town leaves when the truck is well into the street, and the next quarter comes some 12 s later.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE, MARVEL_V } from "./marvels.ts";

export const PLAIN_FROM = 26, PLAIN_OPEN = 4, PLAIN_SHUT = 17;   // m where the marvel begins; s when the town is half gone, and half back
const PLAIN_SECS = 20, plainX = (t: number) => PLAIN_FROM + MARVEL_V * t;
// (The street is long, so that the quarter that returns is this street as far as the town's haze lets anyone see.)
export const plainWay: MarvelWay = {
  id: "plain", length: 440, from: PLAIN_FROM, to: plainX(PLAIN_SECS), secs: PLAIN_SECS,
  along: plainX,
  pose(t, out) { out.x = plainX(t); out.y = 0; out.z = MARVEL_LANE; out.yaw = out.pitch = out.roll = 0; out.scale = 1; out.rolled = MARVEL_V * t; out.speed = MARVEL_V; return out; },
};
