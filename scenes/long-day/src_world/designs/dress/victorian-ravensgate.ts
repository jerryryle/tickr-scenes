// What Ravensgate draws in its own way beside its buildings on street fronts (citydress.ts): the houses on the crag's slopes, which are the wynds' brick
// houses (src_world/designs/raven/wynd.ts).
import type { CityDress } from "../../../src/citydress.ts";
import { drawHillHouse } from "../../../src/designs.ts";

export const RVN_DRESS: CityDress = {
  draws: {},
  building(s, R, b, rnd) { drawHillHouse("ravenhill", s, R, b, rnd); },
};
