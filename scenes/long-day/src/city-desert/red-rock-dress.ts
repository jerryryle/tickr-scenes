// Red Rock's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// red-rock-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "rrk",
// "RRK" or "Rrk", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const RRK_DRESS: CityDress = { draws: {} };
