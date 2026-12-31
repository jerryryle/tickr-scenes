// The way of the short cut (marvel-short.ts): a street that ends at the edge of a valley, the far street that seems to go on from it, a garden at the cliff's top, and a street that leads off along the cliff.
import type { MarvelWay } from "./marvels.ts";
import type { MvPlace } from "./marvel-view-way.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { MV_TRUCK_MID, mvBetween, mvDrive, mvEase, mvPath, mvPlaced, mvShorter, mvSteps, mvWhen } from "./marvel-view-way.ts";

// The **plain** street, in which the near and the far one are one, runs along x with its middle at z = 0 and is cut at x = 0. The road along the cliff's top runs along z.
export const SHORT_TURN = { x: 17.5, z: -11, r: 14 };          // m: the garden's middle, and how far from it the truck goes round
export const SHORT_NEAR = -142, SHORT_FAR = 206;               // m: the junctions that the marvel's street begins and ends at, the first by x and the second by z
export const SHORT_CLIFF = 3.5, SHORT_LANE = 3;                // m: the truck's line along the cliff, by x, and on the plain street, by z
const SHORT_LENGTH = 360, SHORT_FROM = 40, SHORT_TO = SHORT_LENGTH - 55, SHORT_START = -150;
export const shortArc = (x: number, z: number, r: number, a: number, b: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => { const q = (a + (b - a) * i / (n - 1)) * Math.PI / 180; return [x + Math.cos(q) * r, z + Math.sin(q) * r]; });
// The truck's line: straight on over the join, three quarters of the way round the garden, so that it comes to face the valley, and off along the cliff.
export const shortLine = mvPath([
  ...Array.from({ length: 11 }, (_, i): [number, number] => [SHORT_START + i * 9, MARVEL_LANE + (SHORT_LANE - MARVEL_LANE) * mvEase(SHORT_START + i * 9, -86, -60)]), ...[-45, -30, -15, 0, 11].map((x): [number, number] => [x, SHORT_LANE]),
  ...shortArc(SHORT_TURN.x, SHORT_TURN.z, SHORT_TURN.r, 90, -180, 13), ...Array.from({ length: 24 }, (_, i): [number, number] => [SHORT_CLIFF, i * 12]),
]);
const SHORT_JOIN = mvWhen((a) => shortLine.at(a).x, 0, 0, 160);   // where the line crosses the cut
export const SHORT_V = 9;                                      // m/s: the truck's speed from the first street to the end of the garden
const shortDrive = mvDrive(SHORT_NEAR + SHORT_FROM - SHORT_START, [{ t: 0, v: 10 }, { t: 2, v: SHORT_V }, { t: 23, v: SHORT_V }, { t: 26, v: 10.8 }]);
const shortRear = (t: number) => shortDrive.at(t);
export const shortMiddle = (t: number) => shortRear(t) + MV_TRUCK_MID - SHORT_JOIN;   // m: how far the truck's middle is past the cut, along its line
export const shortAlong = (x: number) => shortLine.at(x + SHORT_JOIN);                // that place on its line
export const SHORT_CUT = mvWhen(shortMiddle, 0, 0, 30);        // s: when the truck's middle is over the cut
const SHORT_SECS = mvWhen((t) => { const p = shortLine.at(shortRear(t)); return p.z > 20 ? p.z : 0; }, SHORT_FAR - 55, 20, 60), SHORT_EXTRA = shortRear(SHORT_SECS) - shortRear(0) - (SHORT_TO - SHORT_FROM);
export const SHORT_IN = SHORT_SECS - 3;                        // s: when the camera is in the last street

const SHORT_COMES: MvPlace = { x: -SHORT_NEAR, z: 0, turn: 0 }, SHORT_GOES: MvPlace = { x: SHORT_LENGTH - SHORT_FAR, z: SHORT_CLIFF + MARVEL_LANE, turn: Math.PI / 2 };
export function shortPlace(t: number): MvPlace { const p = shortLine.at(shortRear(t)); return mvBetween(SHORT_COMES, SHORT_GOES, mvSteps(mvEase(t, SHORT_CUT + 1, SHORT_IN - 0.5), Math.PI / 2), p.x, p.z); }
export const shortWay: MarvelWay = {
  id: "short", length: SHORT_LENGTH, from: SHORT_FROM, to: SHORT_TO, secs: SHORT_SECS,
  along: mvShorter((t) => SHORT_FROM + shortRear(t) - shortRear(0), SHORT_EXTRA, 3, SHORT_IN),
  pose(t, out) {
    const p = shortLine.at(shortRear(t)), at = shortPlace(t); [out.x, out.z] = mvPlaced(at, p.x, p.z); out.y = 0; out.yaw = p.yaw + at.turn; out.pitch = out.roll = 0; out.scale = 1; out.rolled = shortRear(t) - shortRear(0); out.speed = shortDrive.speed(t); return out;
  },
};
