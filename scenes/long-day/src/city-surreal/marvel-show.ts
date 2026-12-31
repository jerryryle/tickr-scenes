// How a marvel of Otherwise (marvels.ts) is drawn, lit and filmed. The runner in marvel-runner.ts builds the show of the marvel ahead of
// the truck, a part at a time, calls it each frame while the truck is on its street, and drops it behind.
import type * as THREE from "three@0.187.0";
import type { Truck } from "../truck.ts";
import type { MarvelId, MarvelPose, MarvelWay } from "./marvels.ts";

// The hour and the weather that a show is lit by: `night` from 0 (day) to 1 (its lamps lit), and `wet` and `snow` from 0 to 1.
export interface MarvelSky { night: number; wet: number; snow: number }
// The camera, in the marvel's frame. `up` is (0, 1, 0) unless the show changes it. `fog` is how many times as far off the fog is as in the town, for a set
// that is drawn at another scale, and is 1 unless the show changes it. `sun` is the way to the sun, for a set whose painted shadows need it in one place. Its length says how much
// of the light the show has turned so: 0, unless the show changes it, leaves the sun (by night the moon) where the town has it, and 1 puts it there.
export interface MarvelLook { eye: THREE.Vector3; aim: THREE.Vector3; up: THREE.Vector3; fov: number; near: number; fog: number; sun: THREE.Vector3 }

// What the town round a marvel does while it plays. `shown` is false where none of the town's own streets can be seen. `past` is true once the town
// that is seen is the quarter the street leads to, and it then stands where the street's end puts it: only the
// second half of the street and what is beyond it are drawn. A show whose set reaches farther, or lies lower than the town's ground, says `from` how many metres along
// the street the town is drawn, and nothing else of the town's is drawn for as long as it does: not its traffic, its people, its skyline or the wide plane under it.
// `lays` is true for a set with ground of its own out to the haze: the open land between the town's quarters is not drawn then, so it never lies over the set's.
export interface MarvelTown { shown: boolean; past: boolean; from?: number; lays?: boolean }

export interface MarvelShow {
  readonly way: MarvelWay;
  // In the marvel's frame. The runner places it on its street. It draws the whole street between the two junctions, from x = MARVEL_MOUTH to
  // MARVEL_MOUTH short of its length, with its pavements and what stands beside it. The town draws the junctions, and a bare road here while no show is up.
  readonly root: THREE.Group;
  // Poses everything at `t` seconds, which may be before 0 or after way.secs while the show is still in sight, and may jump either way.
  // It is a pure function of t, so that scrubbing shows the same picture. `eye` is the camera, in the marvel's frame.
  frame(t: number, truck: MarvelPose, eye: THREE.Vector3, sky: MarvelSky): void;
  // Works the truck's doors and headlights at `t`, for a show whose own driver leaves the cab. It returns whether that driver is out, and the crew's is then not drawn. The runner puts
  // the doors back after the frame.
  truck?(t: number, truck: Truck): boolean;
  town(t: number): MarvelTown;
  // How far ahead of the truck (m) the middle of the stretch lies whose lamps light the street at `t`, for a set that shows more of the street ahead than a town does. They reach 110 m from
  // there (atmosphere.ts updateLampLights). It is 0 where a show does not say.
  lampsAhead?(t: number): number;
  // The marvel's own camera at `t`, and how much of the picture it has: 0 leaves the ordinary follow camera, 1 is all its own. It goes from one to the
  // other smoothly, so no marvel begins or ends with a cut.
  camera(t: number, look: MarvelLook): number;
  // Whether a place in the marvel's frame is seen under the set's own roof, where no rain or snow is drawn. It goes by the eye of the last `frame`.
  indoors?(at: THREE.Vector3): boolean;
  dispose(): void;
}
// How a show is made. It yields between parts, so that the runner can spread the work over many frames of the road up to it.
export type MarvelMaker = (mats: MarvelMats, seed: number) => Generator<void, MarvelShow, void>;
// The materials that every show draws with. A show makes a material of its own only for an effect these cannot give.
export interface MarvelMats { solid: THREE.Material; glow: THREE.Material; facade: THREE.Material }
export type MarvelMakers = Partial<Record<MarvelId, MarvelMaker>>;
