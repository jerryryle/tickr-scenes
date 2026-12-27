// What Ravensgate draws in its own way beside its buildings on street fronts (citydress.ts): the houses on the crag's slopes, which are the wynds' brick
// houses (streetravenwynd.ts rvyHouse).
import type { CityDress } from "../citydress.ts";
import { rvyHouse } from "../streetravenwynd.ts";

export const RVN_DRESS: CityDress = {
  draws: {},
  building(s, R, b, rnd) { rvyHouse(s, R, b, rnd); },
};
