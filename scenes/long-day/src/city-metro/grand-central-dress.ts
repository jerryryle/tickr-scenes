// Grand Central's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// grand-central-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "gct",
// "GCT" or "Gct", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";

export const GCT_DRESS: CityDress = { draws: {} };
