// The way of the things that are gone once something has hidden them (marvel-hidden.ts): straight along a street with a green beside it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mvDrive, mvEase, mvOnLine, mvShorter } from "./marvel-view-way.ts";

const HIDDEN_LENGTH = 240, HIDDEN_FROM = 40, HIDDEN_TO = HIDDEN_LENGTH - 55, HIDDEN_LANE = 3;   // m
// The set's own frame: x runs along the street, and the truck's rear axle is at HIDDEN_X0 as the marvel begins. It keeps to the middle of the road's right half beside the green.
export const HIDDEN_X0 = -57.7, HIDDEN_V = 9;
export const HIDDEN_LAG = 1.3;                                  // s: how much later than the camera's clock (marvel-hidden.ts) the marvel's own runs
export const HIDDEN_SECS = HIDDEN_LAG + 18.7;
const hiddenDrive = mvDrive(HIDDEN_X0, [{ t: 0, v: HIDDEN_V }, { t: 30, v: HIDDEN_V }]);
export const hiddenX = (t: number) => hiddenDrive.at(t);
const HIDDEN_BACK = hiddenX(HIDDEN_SECS) - HIDDEN_X0 - (HIDDEN_TO - HIDDEN_FROM);   // m: how much longer the drive in the picture is than the street
const hiddenSide = (x: number) => MARVEL_LANE + (HIDDEN_LANE - MARVEL_LANE) * (mvEase(x, -56, -24) - mvEase(x, 82, 108));
// Where the set's x = 0 lies along the street. The set, the truck and the camera move back together by HIDDEN_BACK at one moment, while none of the town is seen.
export const HIDDEN_JUMP = 9;
export const hiddenAt = (t: number) => HIDDEN_FROM - HIDDEN_X0 - (t < HIDDEN_JUMP ? 0 : HIDDEN_BACK);
export const HIDDEN_ENDS = [-(HIDDEN_FROM - HIDDEN_X0), HIDDEN_LENGTH - (HIDDEN_FROM - HIDDEN_X0 - HIDDEN_BACK)] as const;   // m: the two junctions in the set's frame
export const hiddenWay: MarvelWay = {
  id: "hidden", length: HIDDEN_LENGTH, from: HIDDEN_FROM, to: HIDDEN_TO, secs: HIDDEN_SECS,
  along: mvShorter((t) => HIDDEN_FROM + hiddenX(t) - HIDDEN_X0, HIDDEN_BACK, 3, 16),
  pose(t, out) { const x = hiddenX(t); mvOnLine(out, x, hiddenSide, x - HIDDEN_X0, hiddenDrive.speed(t)); out.x += hiddenAt(t); return out; },
};
