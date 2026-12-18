// Empire Point's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// empire-point-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "emp",
// "EMP" or "Emp", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const EMP_DRESS: CityDress = { draws: {} };
