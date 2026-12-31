// The marvels of Otherwise: the strange things that a truck drives through on its way from one quarter of the town to
// another. Each has a one-way street of its own (a city file's street with `marvel`), and this module says where
// the truck is on it at every moment. It draws nothing, because the journey is planned without any drawing code (make headless).
// marvel-show.ts says how a marvel is drawn and filmed.
//
// A marvel's **frame** is its street's: x runs along the middle of the street from the junction it leaves (0) to the one it
// reaches (its length), z is to the right of the middle and y is up, all in metres at the truck's ordinary size.

// Where a truck's rear axle stands in the marvel's frame: `yaw` is its turn (rad, left is more) from the street's direction, `pitch` tilts it
// (more lifts its nose) and `roll` turns it about its own length (more leans it to its right), taken in that order, and `scale` is its size against its ordinary one. `rolled` is how far its wheels have turned since the
// marvel began (m, at the truck's own size) and `speed` is what they turn at (m/s), whatever its place in the street does.
export interface MarvelPose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; rolled: number; speed: number }

export interface MarvelWay {
  readonly id: MarvelId;
  readonly length: number;   // m: the length of its street, from junction to junction
  readonly from: number;     // m: how far along its street the marvel begins. The truck has driven as on any street until then
  readonly to: number;       // m: how far along its street it ends, and the truck drives on as on any street
  readonly secs: number;     // s: how long it lasts
  // How far along its street the journey holds the truck to be, `t` seconds into the marvel: `from` at 0 and `to` at `secs`, always rising (by
  // 0.05 m/s at the least, a stop included). The journey, the map and the route see this place alone.
  along(t: number): number;
  // Where the truck is drawn at `t`. At 0 and at `secs` it is where the street has it: at along(t), in the kerb lane (z = MARVEL_LANE), level, at its
  // ordinary size, and at the speed at which along(t) rises.
  pose(t: number, out: MarvelPose): MarvelPose;
}

export const MARVEL_LANE = 4.5;   // m: the kerb lane of a street (route.ts LANE_KERB)
export const MARVEL_MOUTH = 9;    // m: how far a junction's own ground reaches along the streets that leave it
export const MARVEL_BEFORE = 40;  // m: the least that `from` may be. The truck comes round a corner into the street, and is in the kerb lane by then
export const MARVEL_AFTER = 55;   // m: the least that may be left of the street after `to`. The truck can then stop for a light at the end, or change lane for a turn
export const MARVEL_V = 11;       // m/s: the most that along(t) may rise by at either end (journey.ts VMAX)

export const MARVEL_IDS = [
  "arch", "pieces", "sides", "turning", "lying", "longer", "sizes", "bridge",   // strange geometry
  "wall", "short", "hidden", "shade", "hands",                                  // what the camera sees is true
  "rolling", "upright", "plain", "sun",                                         // the street that rolls up, the street up the wall, and the plain
] as const;
export type MarvelId = (typeof MARVEL_IDS)[number];
