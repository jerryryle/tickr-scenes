// The way in to a door from the pavement, and the ramp a crew mate lays over its steps: numbers only, for the journey,
// which runs without drawing (the Makefile's HEADLESS). doors.ts draws the doors.
import * as THREE from "three@0.187.0";

// The way in to a door that does not stand flush on the pavement: up a stoop, through a recess in the front, or
// across a porch. The crew go straight along it, `half` either side of the door's middle, from its **mouth**, the
// end of it on the pavement. From the door out (m): a level landing at the sill, `rise` over the pavement, as far as `land`;
// then `steps` risers, the first at the landing's edge and the others `tread` apart; and level ground to the mouth, `run` from the door.
export interface DoorWay { run: number; rise: number; land: number; tread: number; steps: number; half: number }
// Something wheeled or led goes over the steps on a ramp that a crew mate brings out of the doorway (rampAt),
// from the landing's edge down to the pavement, no steeper than this.
const PLANK_SLOPE = 0.36;
export const wayPlank = (w: DoorWay) => Math.max((w.steps - 1) * w.tread + 0.12, w.rise / PLANK_SLOPE);
// The mate backs out of the door and down the steps, drawing the ramp out after them by its foot; crouches to set the
// foot down; and walks back in up it. Taking it in, they walk down it, turn round, and do the first two backwards.
// `out` and `y` are from the door and over the pavement (m).
const RAMP_PULL = 0.95, RAMP_WALK = 1.25, RAMP_LOWER = 1, RAMP_RISE = 0.5, RAMP_TURN = 0.7;   // (m/s, then s)
const RAMP_HOLD_Y = 0.7, RAMP_ARMS = 0.3, RAMP_IN = -0.6;   // the foot's height in the mate's hands, how far it is from them, and where they are out of sight inside
export interface RampPose {
  top: [number, number]; foot: [number, number];   // the ramp's ends (out, y)
  mate: number | null;                             // how far out the mate is (null: indoors)
  turn: number;                                    // which way they face: 0 the door, 1 the street
  gone: number;                                    // how far they have walked, forwards (negative: backwards)
  walking: boolean; onRamp: boolean; hold: number; // (hold: how far their hands are on its foot)
}
const rampEnds = (w: DoorWay) => {
  const run = wayPlank(w), len = Math.hypot(run, w.rise), end = w.land + run + RAMP_ARMS;
  // (A ramp too short to reach the landing from the hands trails from them.)
  const topY = (y: number) => Math.max(w.rise, y - 0.7 * len), reach = (y: number) => Math.sqrt(len * len - (y - topY(y)) ** 2);
  return { topY, reach, end, gap: end - w.land - reach(RAMP_HOLD_Y) };
};
export function rampLens(w: DoorWay) {
  const d = rampEnds(w).end - RAMP_IN, pull = d / RAMP_PULL, walk = d / RAMP_WALK;
  return { pull, walk, lay: pull + RAMP_LOWER + RAMP_RISE + walk, take: walk + RAMP_TURN + RAMP_RISE + RAMP_LOWER + pull };
}
// `t` seconds into laying it, or into taking it in.
export function rampAt(w: DoorWay, taking: boolean, t: number): RampPose {
  const { topY, reach, end, gap } = rampEnds(w), { pull, walk, take } = rampLens(w), d = end - RAMP_IN;
  const held = (mate: number, low: number, hold: number, gone: number): RampPose => {
    const walking = low === 0 && hold === 1, y = (wayHeight(w, mate, false, true) + RAMP_HOLD_Y) * (1 - low), ty = topY(y);
    const out = walking ? mate - gap : w.land + reach(y);
    return { top: [out - reach(y), ty], foot: [out, y], mate, turn: 0, gone, walking, onRamp: false, hold };
  };
  if (taking && t > walk + RAMP_TURN) return { ...rampAt(w, false, pull + RAMP_LOWER + RAMP_RISE - (t - walk - RAMP_TURN)) };
  if (!taking && t < pull) { const u = THREE.MathUtils.clamp(t / pull, 0, 1), k = u * u * (3 - 2 * u); return held(RAMP_IN + d * k, 0, 1, -d * k); }
  if (!taking && t < pull + RAMP_LOWER) return held(end, THREE.MathUtils.smoothstep(t - pull, 0, RAMP_LOWER), 1, 0);
  const s = taking ? Math.min(d, t * RAMP_WALK) : Math.max(0, t - pull - RAMP_LOWER - RAMP_RISE) * RAMP_WALK, laid = held(end, 1, 0, s);
  if (!taking && s === 0) return { ...laid, hold: 1 - THREE.MathUtils.smoothstep(t - pull - RAMP_LOWER, 0, RAMP_RISE) };
  const mate = taking ? RAMP_IN + s : end - s;
  return { ...laid, mate: (taking ? t < take : s < d) ? mate : null, turn: taking ? 1 - THREE.MathUtils.smoothstep(t - walk, 0, RAMP_TURN) : 0, walking: s < d, onRamp: true };
}
// How far out the mouth is, with the ramp out or without it.
export const wayMouth = (w: DoorWay | undefined, plank: boolean) => (!w ? 0 : plank && w.rise > 0 ? Math.max(w.run, w.land + wayPlank(w)) : w.run);
// How far out from door `d` the crew go straight before they turn: to the mouth of its way in, or to the back of the pavement
// where the door stands further back than that (`back`, KerbDoor), since the buildings beside it may come out to there.
export const doorOut = (d: { back?: number; way?: DoorWay }, plank: boolean) => Math.max(wayMouth(d.way, plank), d.back ?? 0);
// How high over the pavement the way is `out` from the door: its treads, or the ramp; and for someone's body going
// up the steps, the line along the foot of the risers, over which each foot is lifted onto its tread (crew.ts feetOnKerb).
export function wayHeight(w: DoorWay, out: number, plank: boolean, body = false): number {
  if (!(w.rise > 0)) return 0;
  if (plank) return w.rise * Math.max(0, Math.min(1, 1 - (out - w.land) / wayPlank(w)));
  if (body) return w.rise * Math.max(0, Math.min(1, (w.land + (w.steps - 1) * w.tread - out) / (w.steps * w.tread)));
  let y = 0;
  for (let k = 0; k < w.steps; k++) if (out < w.land + k * w.tread) y += w.rise / w.steps;
  return y;
}
