// Puget Point's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// puget-point-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "pug",
// "PUG" or "Pug", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const PUG_DRESS: CityDress = { draws: {} };
