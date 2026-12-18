// Midtown's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// midtown-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "mid",
// "MID" or "Mid", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const MID_DRESS: CityDress = { draws: {} };
