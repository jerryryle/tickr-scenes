// North Harbor's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// north-harbor-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "nor",
// "NOR" or "Nor", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const NOR_DRESS: CityDress = { draws: {} };
