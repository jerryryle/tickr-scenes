// The way of the house in pieces (marvel-pieces.ts): straight down the street and through the house. The truck slows down for it, and drives off again beyond it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import type { MgSpeeds } from "./marvel-geometry-path.ts";
import { mgEase, mgGone, mgMix, mgSpeedAt } from "./marvel-geometry-path.ts";

export const PIECES_LANE = 3;   // m: the line the truck drives on where the house is, whose door is on it
const PIECES_FROM = 40, PIECES_FAST = 9, PIECES_SLOW = 5.2, PIECES_SECS = 23.5;
const PIECES_SPEEDS: MgSpeeds = [[0, PIECES_FAST], [1, PIECES_FAST], [4, PIECES_SLOW], [19, PIECES_SLOW], [22, PIECES_FAST], [PIECES_SECS, PIECES_FAST]];
const piecesAlong = (t: number) => PIECES_FROM + mgGone(PIECES_SPEEDS, t);
export const PIECES_T0 = 4;                              // s: when the show's own clock starts
export const PIECES_X0 = piecesAlong(PIECES_T0) + 16.76;  // m: the crossing before the house, whose front is 20 m farther on. The truck is 16.76 m short of it at PIECES_T0
export const PIECES_WAY: MarvelWay = {
  id: "pieces", length: 240, from: PIECES_FROM, to: piecesAlong(PIECES_SECS), secs: PIECES_SECS, along: piecesAlong,
  pose(t, out) {
    const lane = (x: number) => mgMix(MARVEL_LANE, PIECES_LANE, mgEase(x, 42, 70) * (1 - mgEase(x, 150, 178))), x = piecesAlong(t);
    out.x = x; out.y = 0; out.z = lane(x); out.yaw = -Math.atan2(lane(x + 2.4) - lane(x - 0.6), 3); out.pitch = out.roll = 0; out.scale = 1; out.rolled = x - PIECES_FROM; out.speed = mgSpeedAt(PIECES_SPEEDS, t); return out;
  },
};
