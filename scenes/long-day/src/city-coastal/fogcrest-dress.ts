// Fogcrest's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// fogcrest-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "fog",
// "FOG" or "Fog", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const FOG_DRESS: CityDress = { draws: {} };
