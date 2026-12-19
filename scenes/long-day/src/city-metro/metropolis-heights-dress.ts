// Metropolis Heights's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// metropolis-heights-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "mhe",
// "MHE" or "Mhe", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { mheGarage } from "./metropolis-heights-garage.ts";

export const MHE_DRESS: CityDress = { draws: {}, garage: mheGarage };
