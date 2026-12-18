// Seacliff's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// seacliff-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "scl",
// "SCL" or "Scl", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const SCL_DRESS: CityDress = { draws: {} };
