// How each thing that stands by the country roads is built, in its own frame (src/roadside.ts stamps it).
import { gsStation } from "./gasstation.ts";
import { tsStop } from "./truckstop.ts";
import { TS_BRANDS } from "../../../src/truckstop.ts";
import { wsStation } from "./weighstation.ts";
import { cbBridge } from "./coveredbridge.ts";
import { pyTower } from "./pylon.ts";
import { stStand } from "./fruitstand.ts";
import { fsBarn, fsSilo, fsShed, fsHaystack, fsBale } from "./farmstead.ts";
import { roller, stockpile, crawler, upperWorks } from "./roadworks.ts";
import type { RoadsideDesign } from "../../../src/designs.ts";

export const ROADSIDE_SET: Record<string, RoadsideDesign> = {
  gasStation: gsStation, weighStation: wsStation, coveredBridge: cbBridge, pylon: pyTower, fruitStand: stStand,
  truckStop(b, brand) { tsStop(b, TS_BRANDS[brand]); },
  // (A farm's pieces: a shed of an old farm is `period`, and a bale has its radius, its length and its seed.)
  barn: fsBarn, silo: fsSilo, shed(b, period) { fsShed(b, period === 1); }, haystack: fsHaystack, bale: fsBale,
  roller, stockpile, crawler, upperWorks,
};
