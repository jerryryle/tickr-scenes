// The way of the house that lies in the road (marvel-lying.ts): a street, a square, and the street beyond it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mvDrive, mvEase, mvOnLine, mvShorter } from "./marvel-view-way.ts";

export const LYING_X = 88;        // m: where the first street ends and the crossing before the house begins, along the picture's street
const LYING_LENGTH = 240, LYING_PICTURE = 318;   // m: the street's length, and that of the drive in the picture
export const LYING_EXTRA = LYING_PICTURE - LYING_LENGTH;
const LYING_FROM = 40, LYING_AFTER = 55, LYING_V = 8, LYING_LANE = 3;   // LYING_AFTER: what is left of the street after it (m). LYING_LANE: the truck's line over the square, m to the right of the street's middle
const lyingDrive = mvDrive(LYING_FROM, [{ t: 0, v: 10 }, { t: 3, v: LYING_V }, { t: 21, v: LYING_V }, { t: 24, v: 10 }]);
export const LYING_CLOCK = lyingDrive.when(LYING_X - 11.6);   // s: when the camera's move begins to be counted
export const LYING_MOVED = LYING_CLOCK + 9;                   // s: when the set is moved back by LYING_EXTRA
const lyingSide = (x: number) => MARVEL_LANE + (LYING_LANE - MARVEL_LANE) * (mvEase(x, 44, 72) - mvEase(x, 230, 258));
const lyingAlong = mvShorter((t) => lyingDrive.at(t), LYING_EXTRA, 3.4, LYING_CLOCK + 17.4);
export const lyingWay: MarvelWay = {
  id: "lying", length: LYING_LENGTH, from: LYING_FROM, to: LYING_LENGTH - LYING_AFTER, secs: lyingDrive.when(LYING_PICTURE - LYING_AFTER),
  along: lyingAlong,
  pose(t, out) { const x = lyingDrive.at(t); mvOnLine(out, x, lyingSide, x - LYING_FROM, lyingDrive.speed(t)); if (t >= LYING_MOVED) out.x -= LYING_EXTRA; return out; },
};
// The truck's rear axle along the picture's street.
export const lyingAt = (t: number) => lyingDrive.at(t);
