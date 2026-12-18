// Palm Vista's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// palm-vista-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "pvi",
// "PVI" or "Pvi", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { pviGarage } from "./palm-vista-garage.ts";

export const PVI_DRESS: CityDress = { draws: {}, garage: pviGarage };
