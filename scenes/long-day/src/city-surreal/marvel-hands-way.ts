// The way of the delivery across the town (marvel-hands.ts): the truck draws up in its street, stands while its driver hands over a parcel, and drives on past the tower of
// the one who took it.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mvDrive, mvEase, mvOnLine, mvWhen } from "./marvel-view-way.ts";

const HANDS_LENGTH = 240, HANDS_FROM = 40, HANDS_TO = HANDS_LENGTH - 55, HANDS_V = 9;   // m, m, m, m/s
// The clock of the scene: the truck brakes from `brake` and stands at `stop`. The driver steps out at `out`, is there by `there`, lifts the parcel from `lift` and has it up by `up`. At `take` it passes from the driver's
// distance to the giant's, which cannot be seen, and by `grip` the giant has hold of it.
// The driver sets off back at `back` and is in at `in`, and the truck leaves at `go`. The marvel's own clock is HANDS_LAG ahead of it.
export const HANDS_T = { brake: 2, stop: 5.4, out: 6, there: 8.9, lift: 8.4, up: 9.6, take: 9.7, grip: 10.5, back: 12, in: 14.3, go: 14.8 }, HANDS_LAG = 1;
// Its drive on: faster than in the town as far as the tower, which is 225 m on, and past it at the town's speed.
const handsOn = (() => { const g = HANDS_T.go, D = mvDrive(0, [{ t: 0, v: 0 }, { t: 6, v: 16 }, { t: 12.5, v: 16 }, { t: 17, v: HANDS_V }]); return { at: (c: number) => D.at(c - g), speed: (c: number) => D.speed(c - g) }; })();
// Where the truck's rear axle is along the street on that clock. It stands at 0.
const handsBrake = HANDS_V * (HANDS_T.stop - HANDS_T.brake) / 2;
export const handsX = (c: number) => {
  const T = HANDS_T; if (c < T.brake) return -handsBrake - HANDS_V * (T.brake - c); if (c < T.stop) return -handsBrake * ((T.stop - c) / (T.stop - T.brake)) ** 2; if (c < T.go) return 0;
  return handsOn.at(c);
};
const handsV = (c: number) => { const T = HANDS_T; return c < T.brake ? HANDS_V : c < T.stop ? HANDS_V * (T.stop - c) / (T.stop - T.brake) : c < T.go ? 0 : handsOn.speed(c); };
const HANDS_LEAVES = 290;   // m: where the truck is as the marvel ends
export const HANDS_SECS = HANDS_LAG + mvWhen(handsX, HANDS_LEAVES, HANDS_T.go, 90);
// Where the set's x = 0 lies along the street. The set, the truck and the camera all move on together at one moment while the truck stands and none of the town is seen, because the drive in the picture is longer than the street.
const HANDS_AT = [HANDS_FROM - handsX(-HANDS_LAG), HANDS_TO - HANDS_LEAVES], HANDS_JUMP = HANDS_LAG + 8;
export const handsAt = (t: number) => HANDS_AT[t < HANDS_JUMP ? 0 : 1];
export const HANDS_ENDS = [-HANDS_AT[0], HANDS_LENGTH - HANDS_AT[1]] as const;   // m: the two junctions in the set's frame
// The journey holds the truck to go on slowly while it stands: it slows from HANDS_V to one speed, chosen so that it comes to the marvel's end in time, and takes up HANDS_V again.
const handsSlow = (v: number) => mvDrive(HANDS_FROM, [{ t: 0, v: HANDS_V }, { t: 5, v }, { t: HANDS_SECS - 4, v }, { t: HANDS_SECS, v: HANDS_V }]);
const handsAlong = handsSlow(mvWhen((v) => handsSlow(v).at(HANDS_SECS), HANDS_TO, 0.1, HANDS_V));
export const handsWay: MarvelWay = {
  id: "hands", length: HANDS_LENGTH, from: HANDS_FROM, to: HANDS_TO, secs: HANDS_SECS, along: (t) => handsAlong.at(t),
  pose(t, out) { const c = t - HANDS_LAG, x = handsX(c); mvOnLine(out, x, () => MARVEL_LANE, x - handsX(-HANDS_LAG), handsV(c)); out.x += handsAt(t); return out; },
};
// How far the cab's door is open at `t`, and whether the driver is out of the cab, for the truck that is drawn.
export function handsCab(t: number): { door: number; out: boolean } {
  const c = t - HANDS_LAG, T = HANDS_T; return { door: mvEase(c, T.stop, T.out) * (1 - mvEase(c, T.out + 0.7, T.out + 1.3)) + mvEase(c, T.in - 0.7, T.in - 0.2) * (1 - mvEase(c, T.in + 0.05, T.in + 0.5)), out: c > T.out && c < T.in };
}
