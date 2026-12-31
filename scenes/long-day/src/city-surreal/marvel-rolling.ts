// `rolling`: the street ahead of the truck curls up until its far blocks stand on end and hang overhead, and rolls on ahead of the truck, which never
// reaches the curl. Then it lies down again. The camera drops from over the truck to behind its wheels, to look up at it.
//
// The street is the marvel's own, and the lens (marvel-lens.ts) bends it as it is drawn. It is longer than the street of the town that it stands in, whose
// end the curl would show. What is too long is drawn only while the street is bent, when none of the town is seen.
import { Lens, lensEase, lensPlots, lensShade, lensStreet, lensStreetGone, lensUnit } from "./marvel-lens.ts";
import type { MarvelMaker } from "./marvel-show.ts";
import { ROLLING_DOWN, ROLLING_HOLD, ROLLING_RISES, ROLLING_UP, rollingWay } from "./marvel-rolling-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";

const ROLLING_AHEAD = 13.1, ROLLING_R = 50;   // m: from the truck's rear axle to where the curl begins, and its radius when it is up
const ROLLING_OVER = 96, ROLLING_FAR = 330;   // m: how much longer than the town's street this one is, and how far ahead of the camera it is drawn
const ROLLING_FOG = 3;                        // how many times as far off the haze is as in the town
// How far up the street is, from 0 to 1 at an even pace.
function rollingUp(t: number) { const u = t - ROLLING_RISES; return u < ROLLING_UP + ROLLING_HOLD ? lensUnit(u / ROLLING_UP) : lensUnit(1 - (u - ROLLING_UP - ROLLING_HOLD) / ROLLING_DOWN); }

export const rollingShow: MarvelMaker = function* (mats, seed) {
  const lens = new Lens(mats), end = rollingWay.length - MARVEL_MOUTH, street = yield* lensStreet(lens, seed, { x0: MARVEL_MOUTH, x1: end + ROLLING_OVER, end, far: true, lots: 112 });
  street.root.userData.lampLit = () => true;
  return {
    way: rollingWay, root: street.root,
    frame(t, truck, eye, sky) {
      const up = lensEase(rollingUp(t)); lens.shade.value = lensShade(sky);
      if (up > 0) lens.roll(truck.x + ROLLING_AHEAD, ROLLING_R / up, lensEase(4 * up)); else lens.rest();
      lensPlots(street, up > 0 ? eye.x - 60 : -1e4, up > 0 ? eye.x + ROLLING_FAR : end, up > 0); street.road.frustumCulled = up <= 0;
    },
    town: (t) => ({ shown: rollingUp(t) <= 0, past: t > ROLLING_RISES + ROLLING_UP }),
    camera(t, look) {
      const x = rollingWay.along(t); look.eye.set(x - 11, 2.2, MARVEL_LANE - 2.2); look.aim.set(x + 14, 13, MARVEL_LANE + 1); look.fov = 72; look.fog = ROLLING_FOG;
      return lensEase(rollingUp(t) * 1.15);
    },
    dispose() { lensStreetGone(street); lens.dispose(); },
  };
};
