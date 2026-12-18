// What each city with a dressing of its own draws beside the stock recipes (docs/long-day-cities.md,
// "A city's own dressing"): its drawers, its backdrop, its landmark seen from all over town, its
// movers (citymovers.ts) and its smoke (stacksmoke.ts). A city's are in its own file, so that two
// cities are dressed without touching the same one.
import { DRAW } from "./contents.ts";
import type { Drawer } from "./contents.ts";
import type { CityMover } from "./citymovers.ts";
import type { CityPlan } from "./cityplan.ts";
import type { Batch } from "./geom.ts";
import type { SmokeSource } from "./stacksmoke.ts";
import { MID_DRESS } from "./city-metro/midtown-dress.ts";
import { GCT_DRESS } from "./city-metro/grand-central-dress.ts";
import { EMP_DRESS } from "./city-metro/empire-point-dress.ts";
import { MHE_DRESS } from "./city-metro/metropolis-heights-dress.ts";
import { NHC_DRESS } from "./city-metro/new-harbor-city-dress.ts";
import { RRK_DRESS } from "./city-desert/red-rock-dress.ts";
import { PVI_DRESS } from "./city-desert/palm-vista-dress.ts";
import { SAG_DRESS } from "./city-desert/saguaro-springs-dress.ts";
import { SCL_DRESS } from "./city-coastal/seacliff-dress.ts";
import { FOG_DRESS } from "./city-coastal/fogcrest-dress.ts";
import { GOL_DRESS } from "./city-coastal/golden-hollow-dress.ts";
import { IRO_DRESS } from "./city-brick/ironworks-dress.ts";
import { ELM_DRESS } from "./city-mainstreet/elm-grove-dress.ts";
import { PLE_DRESS } from "./city-mainstreet/pleasantville-dress.ts";
import { WIL_DRESS } from "./city-mainstreet/willow-creek-dress.ts";
import { NOR_DRESS } from "./city-port/north-harbor-dress.ts";
import { GRY_DRESS } from "./city-port/gray-haven-dress.ts";
import { PUG_DRESS } from "./city-port/puget-point-dress.ts";
import { RAI_DRESS } from "./city-port/rainier-bay-dress.ts";

export interface CityDress {
  // A drawer for each of its own kinds (contents.ts DRAW).
  draws: Record<string, Drawer>;
  // Its skyline, drawn into the backdrop's batch in place of its style's (backdrop.ts Backdrop.build).
  // `B` gives the style's own tools: the haze, a place on the horizon, the low ridge.
  backdrop?(b: Batch, B: BackdropKit): void;
  // A landmark that shows over the roofs from anywhere in town, in world coordinates. It is drawn in
  // the backdrop's pass (backdrop.ts Backdrop.build), so it is unlit and behind everything else.
  far?(b: Batch, plan: CityPlan): void;
  movers?(plan: CityPlan): CityMover[];
  smoke?(plan: CityPlan): SmokeSource[];
}
export interface BackdropKit {
  rnd: () => number;
  R: number;                                              // m to the silhouettes
  haze(c: number, k?: number): number;                    // a colour, the share k of the way to the sky's haze
  at(ang: number, dist?: number): readonly [number, number];
  ridge(h0: number, h1: number, c: number, dist?: number, n?: number): void;   // a low ridge all the way round
}

export const CITY_DRESS: Record<string, CityDress> = {
  "metro-midtown": MID_DRESS,
  "metro-grand-central": GCT_DRESS,
  "metro-empire-point": EMP_DRESS,
  "metro-metropolis-heights": MHE_DRESS,
  "metro-new-harbor-city": NHC_DRESS,
  "desert-red-rock": RRK_DRESS,
  "desert-palm-vista": PVI_DRESS,
  "desert-saguaro-springs": SAG_DRESS,
  "coastal-seacliff": SCL_DRESS,
  "coastal-fogcrest": FOG_DRESS,
  "coastal-golden-hollow": GOL_DRESS,
  "brick-ironworks": IRO_DRESS,
  "mainstreet-elm-grove": ELM_DRESS,
  "mainstreet-pleasantville": PLE_DRESS,
  "mainstreet-willow-creek": WIL_DRESS,
  "port-north-harbor": NOR_DRESS,
  "port-gray-haven": GRY_DRESS,
  "port-puget-point": PUG_DRESS,
  "port-rainier-bay": RAI_DRESS,
};
for (const d of Object.values(CITY_DRESS)) Object.assign(DRAW, d.draws);
