// The way of the arch that is longer inside than outside (marvel-longer.ts): through the arch of a house 6 m deep, down a hall 130 m long, and out at the back.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mgAlong, mgClamp, mgCurve, mgEase, mgMix, mgOnTrack, mgTrack } from "./marvel-geometry-path.ts";

export const LONGER_X = 100, LONGER_DEEP = 6, LONGER_HALL = 130, LONGER_SHIFT = LONGER_HALL - LONGER_DEEP;   // m: the front of the house along the street, the house from front to back, the hall, and how much longer the hall is
const LONGER_FROM = 40, LONGER_TO = 180, LONGER_V = 9, LONGER_FAST = 5;   // m, m/s: how much faster the truck goes in the hall
// Its way as if the hall were as long outside, in metres from the front of the house.
const LONGER_TRACK = mgTrack(mgCurve([[-90, MARVEL_LANE], [-60, MARVEL_LANE], [-46, MARVEL_LANE], [-34, MARVEL_LANE], [-32.5, MARVEL_LANE], [-24, 3.4], [-14, 0.8], [-6, 0], [10, 0], [LONGER_HALL / 2, 0], [LONGER_HALL - 4, 0], [LONGER_HALL + 8, 0], [LONGER_HALL + 18, 1.4], [LONGER_HALL + 30, 3.9], [LONGER_HALL + 40, MARVEL_LANE], [LONGER_HALL + 41.5, MARVEL_LANE], [LONGER_HALL + 50, MARVEL_LANE], [LONGER_HALL + 70, MARVEL_LANE], [LONGER_HALL + 100, MARVEL_LANE]]));
const longerFind = (x: number) => { let d = 0; while (LONGER_TRACK.at(d)[0] < x) d += 0.01; return d; };
const LONGER_HOME = longerFind(0), LONGER_START = longerFind(LONGER_FROM - LONGER_X) - LONGER_HOME, LONGER_STOP = longerFind(LONGER_TO - LONGER_X + LONGER_SHIFT) - LONGER_HOME;
// How far from the front of the house the truck is, each hundredth of a second.
const longerSpeed = (s: number) => LONGER_V + LONGER_FAST * mgEase(s, 2, 20) * (1 - mgEase(s, LONGER_HALL - 28, LONGER_HALL - 4));
const LONGER_TIMES = (() => { const S = [LONGER_START]; while (S[S.length - 1] < LONGER_STOP) S.push(S[S.length - 1] + 0.01 * longerSpeed(S[S.length - 1])); return S; })();
const LONGER_SECS = LONGER_TIMES.length - 1 + (LONGER_STOP - LONGER_TIMES[LONGER_TIMES.length - 1]) / (0.01 * LONGER_V);
export const longerGone = (t: number) => { const i = mgClamp(t * 100, 0, LONGER_TIMES.length - 1.001), a = Math.floor(i); return mgMix(LONGER_TIMES[a], LONGER_TIMES[a + 1], i - a) + LONGER_V * (Math.min(t, 0) + Math.max(0, t - (LONGER_TIMES.length - 1) / 100)); };
export const LONGER_T0 = (() => { let i = 0; while (LONGER_TIMES[i] < -16) i++; return i / 100; })();   // s: when the truck is 16 m short of the house, from where the camera's keys count
// While the camera goes round the end of the house the truck, which is in the hall, is out of sight, and it is kept under the ground.
export const LONGER_HIDE = [LONGER_T0 + 5.9, LONGER_T0 + 8.2] as const;
export const LONGER_WAY: MarvelWay = {
  id: "longer", length: 240, from: LONGER_FROM, to: LONGER_TO, secs: LONGER_SECS / 100, along: mgAlong(LONGER_FROM, LONGER_TO, LONGER_SECS / 100, LONGER_V),
  pose(t, out) {
    const s = longerGone(t); mgOnTrack(LONGER_TRACK, LONGER_HOME + s, longerSpeed(s), s - LONGER_START, out);
    out.x += LONGER_X - (t > (LONGER_HIDE[0] + LONGER_HIDE[1]) / 2 ? LONGER_SHIFT : 0); if (t > LONGER_HIDE[0] && t < LONGER_HIDE[1]) out.y = -40;
    return out;
  },
};
