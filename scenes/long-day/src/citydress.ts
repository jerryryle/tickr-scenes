// What each city with a dressing of its own draws beside the stock recipes (docs/long-day-cities.md,
// "A city's own dressing"): its drawers, its backdrop, its tall landmarks and its
// movers (citymovers.ts), its smoke (stacksmoke.ts) and its sea (sealife.ts). A city's are in its own
// file, so that two cities are dressed without touching the same one.
import { DRAW } from "./contents.ts";
import type { Drawer, Recipe, TrimDrawer } from "./contents.ts";
import type { CityMark, CityMover } from "./citymovers.ts";
import type { CityPlan } from "./cityplan.ts";
import type { Batch } from "./geom.ts";
import type { Rect } from "./shapes.ts";
import type { SmokeSource } from "./stacksmoke.ts";
import { MID_DRESS } from "./city-metro/midtown-dress.ts";
import { GCT_DRESS } from "./city-metro/grand-central-dress.ts";
import { EMP_DRESS } from "./city-metro/empire-point-dress.ts";
import { MHE_DRESS } from "./city-metro/metropolis-heights-dress.ts";
import { NHC_DRESS } from "./city-metro/new-harbor-city-dress.ts";
import { BKP_DRESS } from "./city-brick/brickport-dress.ts";
import { FFL_DRESS } from "./city-brick/foundry-falls-dress.ts";
import { MBK_DRESS } from "./city-brick/millbrook-dress.ts";
import { TPK_DRESS } from "./city-coastal/twin-peaks-bay-dress.ts";
import { CDJ_DRESS } from "./city-mainstreet/cedar-junction-dress.ts";
import { MPF_DRESS } from "./city-mainstreet/maple-falls-dress.ts";
import { FYP_DRESS } from "./city-port/ferryport-dress.ts";
import { DGU_DRESS } from "./city-desert/dry-gulch-dress.ts";
import { RRK_DRESS } from "./city-desert/red-rock-dress.ts";
import { PVI_DRESS } from "./city-desert/palm-vista-dress.ts";
import { SAG_DRESS } from "./city-desert/saguaro-springs-dress.ts";
import { SMN_DRESS } from "./city-desert/sun-mesa-dress.ts";
import { SCL_DRESS } from "./city-coastal/seacliff-dress.ts";
import { FOG_DRESS } from "./city-coastal/fogcrest-dress.ts";
import { GOL_DRESS } from "./city-coastal/golden-hollow-dress.ts";
import { IRO_DRESS } from "./city-brick/ironworks-dress.ts";
import { STE_DRESS } from "./city-brick/steelton-dress.ts";
import { ELM_DRESS } from "./city-mainstreet/elm-grove-dress.ts";
import { PLE_DRESS } from "./city-mainstreet/pleasantville-dress.ts";
import { WIL_DRESS } from "./city-mainstreet/willow-creek-dress.ts";
import { NOR_DRESS } from "./city-port/north-harbor-dress.ts";
import { GRY_DRESS } from "./city-port/gray-haven-dress.ts";
import { PUG_DRESS } from "./city-port/puget-point-dress.ts";
import { RAI_DRESS } from "./city-port/rainier-bay-dress.ts";
import { RVN_DRESS } from "./city-victorian/ravensgate-dress.ts";

export interface CityDress {
  // A drawer for each of its own kinds (contents.ts DRAW).
  draws: Record<string, Drawer>;
  // What it draws with every stock piece of a kind ("house", "shop", "dock", "lamp"), by the kind
  // (contents.ts TrimDrawer).
  trim?: Record<string, TrimDrawer>;
  // Its streetlight in place of the usual one: its foot at (x, z) and its head over (hx, hz). The
  // light it throws comes from 7.2 m up there, as the usual one's does.
  lamp?(s: Batch, x: number, z: number, hx: number, hz: number): void;
  // Its skyline, drawn into the backdrop's batch in place of its style's (backdrop.ts Backdrop.build).
  // `B` gives the style's own tools: the haze, a place on the horizon, the low ridge.
  backdrop?(b: Batch, B: BackdropKit): void;
  // Its tall landmarks, seen over the roofs from far off, one mesh for them all (citymovers.ts).
  marks?(plan: CityPlan): CityMark[];
  markReach?: number;   // m at which they have faded into the haze on a clear day (MARK_REACH)
  marksFog?: boolean;   // in fog weather they fade with the streets round them, not at their own reach
  movers?(plan: CityPlan): CityMover[];
  smoke?(plan: CityPlan): SmokeSource[];
  moorings?: boolean;   // its rivers' boats are its own recipes, so none of the usual ones is moored (city.ts riverBoats)
  // Its houses and shops in place of the stock walls and roofs: the building of recipe R, a lotBuilding
  // of use "house" or "shop" or a hillHouse, on b in the recipe's frame. It fronts on b.z0, with its
  // door where the stock one has it (city.ts paintedDoorX; a hillHouse's main door is on b.z1's side).
  building?(s: Batch, R: Recipe, b: Rect, rnd: () => number): void;
  // A sea town's own wharf ship (what it names in place of the ports' usual one: city.ts WHARF_SHIP)
  // and lighthouse. `at` stands it elsewhere: where, the height of the ground under it and its size
  // against the usual one's 22 m. The usual one stands on a rock at sea, and
  // one moved brings no rock. `bands` colours its tower from the foot up, the second its cap as well.
  // With `mark` the city's marks draw a lighthouse in place of the usual one, and the boats keep clear of it: `t` is its
  // coordinate along the coast and `out` is how far out to sea it stands from the shore line (m).
  sea?: { ship?: Partial<WharfShip>; lighthouse?: { at?: { x: number; z: number; y: number; size?: number }; bands?: [number, number]; mark?: { t: number; out: number } } };
}
// The ship moored at a port's container wharf (sealife.ts): its length and beam, the height over the
// water at which the cranes set a box down on it, its tiers of boxes, how far along the wharf its
// middle lies, and its colours, with the cranes'. `draw` draws it all in place of the usual hull:
// its middle at the origin on the waterline, its bow along +x, what is lit after dark in `lights`.
export interface WharfShip {
  len: number; beam: number; deck: number; tiers: number; along: number;
  hull: number; boot: number; house: number; funnel: number; crane: number; boxes: number[];
  draw?(b: Batch, lights: Batch): void;
}
export interface BackdropKit {
  rnd: () => number;
  R: number;                                              // m to the silhouettes
  haze(c: number, k?: number): number;                    // a colour, the share k of the way to the sky's haze
  at(ang: number, dist?: number): readonly [number, number];
  ridge(h0: number, h1: number, c: number, dist?: number, n?: number): void;   // a low ridge all the way round
  snow: boolean;   // whether snow lies in the visit (climate.ts snowCover)
  glow: Batch;   // what shines after dark, added to what is behind it; drawn only then, as one more call
  fog(): void;   // has the skyline fade in fog
  glowNight(r: number, g: number, b: number): void;   // what the glow is multiplied by once dusk is over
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
  "desert-sun-mesa": SMN_DRESS,
  "desert-dry-gulch": DGU_DRESS,
  "brick-brickport": BKP_DRESS,
  "brick-foundry-falls": FFL_DRESS,
  "mainstreet-maple-falls": MPF_DRESS,
  "port-ferryport": FYP_DRESS,
  "mainstreet-cedar-junction": CDJ_DRESS,
  "coastal-twin-peaks-bay": TPK_DRESS,
  "brick-millbrook": MBK_DRESS,
  "coastal-seacliff": SCL_DRESS,
  "coastal-fogcrest": FOG_DRESS,
  "coastal-golden-hollow": GOL_DRESS,
  "brick-ironworks": IRO_DRESS,
  "brick-steelton": STE_DRESS,
  "mainstreet-elm-grove": ELM_DRESS,
  "mainstreet-pleasantville": PLE_DRESS,
  "mainstreet-willow-creek": WIL_DRESS,
  "port-north-harbor": NOR_DRESS,
  "port-gray-haven": GRY_DRESS,
  "port-puget-point": PUG_DRESS,
  "port-rainier-bay": RAI_DRESS,
  "victorian-ravensgate": RVN_DRESS,
};
for (const d of Object.values(CITY_DRESS)) Object.assign(DRAW, d.draws);
