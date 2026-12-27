// A building on a street front with a history (recipe kind `bldg`): what tools/streethistory.ts decided
// about it, and the drawers that draw it. The history tool runs while a city is drafted and writes one
// recipe a building into the city's contents file. The scene only draws them.
//
// A building stands in its grid block's frame (docs/positions.md, "Block sides and the face frame"): on
// block side `side`, from a0 to a1 along it, its front wall `n0` in from the back of the pavement and its back
// wall at n0 + d. citykit.ts frontRect, fspan and shapes.ts frontPt draw in that frame.
import { frontPt } from "./shapes.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Recipe } from "./contents.ts";
import { DRAW } from "./contents.ts";
import { HOUSE_TYPES } from "./streethouses.ts";
import { SHOP_TYPES } from "./streetshops.ts";
import { BLOCK_TYPES } from "./streetblocks.ts";
import { MILLHOUSE_TYPES } from "./streetmillhouses.ts";
import { MILLTOWN_TYPES } from "./streetmilltown.ts";
import { METROHOUSE_TYPES } from "./streetrows.ts";
import { AVENUE_TYPES } from "./streetavenues.ts";
import { METROTOWER_TYPES } from "./streettowers.ts";
import { UPTOWN_TYPES } from "./streetuptown.ts";
import { LANTERN_TYPES } from "./streetlantern.ts";
import { RAILROW_TYPES } from "./streetrailrows.ts";
import { TERMINAL_TYPES } from "./streetterminal.ts";
import { FREIGHT_TYPES } from "./streetfreight.ts";
import { DECOHOUSE_TYPES } from "./streetdecohouses.ts";
import { DECOSHOP_TYPES } from "./streetdecoshops.ts";
import { DECOTOWER_TYPES } from "./streetdecotowers.ts";
import { GARDENHOUSE_TYPES } from "./streetgardenhouses.ts";
import { GARDENSHOP_TYPES } from "./streetgardenshops.ts";
import { GARDENTOWER_TYPES } from "./streetgardentowers.ts";
import { OASISHOUSE_TYPES } from "./streetoasishouses.ts";
import { OASISSHOP_TYPES } from "./streetoasisshops.ts";
import { OASISTOWER_TYPES } from "./streetoasistowers.ts";
import { EARTHHOUSE_TYPES } from "./streetearthhouses.ts";
import { EARTHSHOP_TYPES } from "./streetearthshops.ts";
import { EARTHTOWER_TYPES } from "./streetearthtowers.ts";
import { ROADHOUSE_TYPES } from "./streetroadhouses.ts";
import { ROADSHOP_TYPES } from "./streetroadshops.ts";
import { ROADTOWER_TYPES } from "./streetroadtowers.ts";
import { ROCKHOUSE_TYPES } from "./streetrockhouses.ts";
import { ROCKSHOP_TYPES } from "./streetrockshops.ts";
import { ROCKTOWER_TYPES } from "./streetrocktowers.ts";
import { SILVERHOUSE_TYPES } from "./streetsilverhouses.ts";
import { SILVERSHOP_TYPES } from "./streetsilvershops.ts";
import { SILVERTOWER_TYPES } from "./streetsilvertowers.ts";
import { CLAYHOUSE_TYPES } from "./streetclayhouses.ts";
import { CLAYSHOP_TYPES } from "./streetclayshops.ts";
import { CLAYTOWER_TYPES } from "./streetclaytowers.ts";
import { FORGEHOUSE_TYPES } from "./streetforgehouses.ts";
import { FORGESHOP_TYPES } from "./streetforgeshops.ts";
import { FORGETOWER_TYPES } from "./streetforgetowers.ts";
import { SPINDLEHOUSE_TYPES } from "./streetspindlehouses.ts";
import { SPINDLESHOP_TYPES } from "./streetspindleshops.ts";
import { SPINDLETOWER_TYPES } from "./streetspindletowers.ts";
import { GIRDERHOUSE_TYPES } from "./streetgirderhouses.ts";
import { GIRDERSHOP_TYPES } from "./streetgirdershops.ts";
import { GIRDERTOWER_TYPES } from "./streetgirdertowers.ts";
import { SHINGLEHOUSE_TYPES } from "./streetshinglehouses.ts";
import { SHINGLESHOP_TYPES } from "./streetshingleshops.ts";
import { SHINGLETOWER_TYPES } from "./streetshingletowers.ts";
import { HARVESTHOUSE_TYPES } from "./streetharvesthouses.ts";
import { HARVESTSHOP_TYPES } from "./streetharvestshops.ts";
import { HARVESTTOWER_TYPES } from "./streetharvesttowers.ts";
import { CABLEHOUSE_TYPES } from "./streetcablehouses.ts";
import { CABLESHOP_TYPES } from "./streetcableshops.ts";
import { CABLETOWER_TYPES } from "./streetcabletowers.ts";
import { WHITEHOUSE_TYPES } from "./streetwhitehouses.ts";
import { WHITESHOP_TYPES } from "./streetwhiteshops.ts";
import { WHITETOWER_TYPES } from "./streetwhitetowers.ts";
import { LOGHOUSE_TYPES } from "./streetloghouses.ts";
import { LOGSHOP_TYPES } from "./streetlogshops.ts";
import { LOGTOWER_TYPES } from "./streetlogtowers.ts";
import { COLLEGEHOUSE_TYPES } from "./streetcollegehouses.ts";
import { COLLEGESHOP_TYPES } from "./streetcollegeshops.ts";
import { COLLEGETOWER_TYPES } from "./streetcollegetowers.ts";
import { GREYBOARDHOUSE_TYPES } from "./streetgreyhouses.ts";
import { GREYBOARDSHOP_TYPES } from "./streetgreyshops.ts";
import { GREYBOARDTOWER_TYPES } from "./streetgreytowers.ts";
import { SPACEAGEHOUSE_TYPES } from "./streetspaceagehouses.ts";
import { SPACEAGESHOP_TYPES } from "./streetspaceageshops.ts";
import { SPACEAGETOWER_TYPES } from "./streetspaceagetowers.ts";
import { ALPINEHOUSE_TYPES } from "./streetalpinehouses.ts";
import { ALPINESHOP_TYPES } from "./streetalpineshops.ts";
import { ALPINETOWER_TYPES } from "./streetalpinetowers.ts";
import { WILLOWHOUSE_TYPES } from "./streetwillowhouses.ts";
import { WILLOWSHOP_TYPES } from "./streetwillowshops.ts";
import { WILLOWTOWER_TYPES } from "./streetwillowtowers.ts";
import { CHERRYHOUSE_TYPES } from "./streetcherryhouses.ts";
import { CHERRYSHOP_TYPES } from "./streetcherryshops.ts";
import { CHERRYTOWER_TYPES } from "./streetcherrytowers.ts";
import { MOSSHOUSE_TYPES } from "./streetmosshouses.ts";
import { MOSSSHOP_TYPES } from "./streetmossshops.ts";
import { MOSSTOWER_TYPES } from "./streetmosstowers.ts";
import { BOXTOWNHOUSE_TYPES } from "./streetboxhouses.ts";
import { BOXTOWNSHOP_TYPES } from "./streetboxshops.ts";
import { BOXTOWNTOWER_TYPES } from "./streetboxtowers.ts";
import { HARBORHOUSE_TYPES } from "./streetferryhouses.ts";
import { HARBORSHOP_TYPES } from "./streetferryshops.ts";
import { HARBORTOWER_TYPES } from "./streetferrytowers.ts";
import { FIZZHOUSE_TYPES } from "./streetfizzhouses.ts";
import { FIZZDREAM_TYPES } from "./streetfizzdreams.ts";
import { FIZZTOWER_TYPES } from "./streetfizztowers.ts";
import { FIZZWORK_TYPES } from "./streetfizzworks.ts";
import { FIZZPLAIN_TYPES } from "./streetfizzplain.ts";
import { INKWELL_TYPES } from "./city-sketch/ink-types.ts";
import { RAVENOLD_TYPES } from "./streetravenold.ts";
import { RAVENWYND_TYPES } from "./streetravenwynd.ts";
import { RAVENHOME_TYPES } from "./streetravenhomes.ts";
import { RAVENGRAND_TYPES } from "./streetravengrand.ts";
import { RAVENWORKS_TYPES } from "./streetravenworks.ts";
import { FAIRHOUSE_TYPES } from "./streetfairhouses.ts";
import { FAIRSHOP_TYPES } from "./streetfairshops.ts";
import { FAIRTOWER_TYPES } from "./streetfairtowers.ts";

// What a wall is made of. The type decides which it admits, and the history which it has.
export type Material = "wood" | "shingle" | "stucco" | "brick" | "stone" | "concrete" | "metal" | "glass" | "tile";
// What stands at each end of a building: a neighbour's wall against its own ("party": it has no windows, and
// shows as a plain wall where it is taller or deeper than the neighbour), an open gap ("gap": a side wall that may
// have windows), or a street ("street": the building is on a corner, and that side is a front too).
export type Flank = "party" | "gap" | "street";

export interface Building {
  side: number; a0: number; a1: number; n0: number; d: number;
  type: string;       // a key of BUILDING_TYPES
  year: number;       // when it was built
  floors: number;     // storeys, the ground floor included
  // The builder's design, a whole number. Everything about a building's design that its other fields leave
  // open comes from this number, so two buildings of one type, size and model are the same design: a builder's
  // matching row. The recipe's own random stream (`rnd`) draws only what a tenant or the years add, such as
  // curtains, a roof's vents or a flower box.
  model: number;
  mat: Material; wall: number; trim: number; accent: number; roof: number;   // colours: the wall, its trim, its door and sign, its roof
  door: number;       // where its front door's middle is along the side (a), which the crews walk to: nothing else stands there
  flank: [Flank, Flank];   // at a0 and at a1
  shop: number;       // 0 none; else a shopfront on the ground floor, its look picked by the number
  // What owners have done to it since: "storey" (a floor added on top, set back from the front, in a later
  // manner; not counted in `floors`), "reface" (its front redone in its period's modern manner, its shape kept), "garage" (a garage door cut into its
  // ground floor), "awning", "bricked" (some windows filled in), "solar", "deck" (a roof deck).
  done: string[];
  entry?: number[];   // its entrance (streetdoors.ts entryOf); left out, a plain door the drawer puts in the front itself
}
export type BuildingDrawer = (b: Building, g: Batch, s: Batch, rnd: Rand) => void;
// What a type of building admits. The history chooses within it, and the drawer copes with all of it.
export interface BuildingType {
  draw: BuildingDrawer;
  years: [number, number]; width: [number, number]; depth: [number, number]; floors: [number, number];
  mats: Material[];
  shop?: "always" | "may" | "never";   // whether its ground floor holds a shop (left out: never)
  corner?: "only" | "may" | "never";   // whether it may stand on a corner (left out: may)
  mid?: boolean;   // whether its door may stand in the middle of a wide front
  // Its entrances: [kind, look, steps, depth] (streetdoors.ts entryOf), the weight of each, and the years it was made. Left out: a plain door.
  entries?: { e: number[]; w: number; y?: [number, number] }[];
  done?: string[];                      // which later changes it takes
}
// (Every city's types share these names, so a name used twice would draw one city's buildings as another's.)
function sbAllTypes(tables: Record<string, BuildingType>[]) {
  const all: Record<string, BuildingType> = {};
  for (const [name, T] of tables.flatMap((t) => Object.entries(t))) { if (all[name]) throw new Error(`two building types are called ${name}`); all[name] = { ...T, draw: (b, g, s, rnd) => { const m = s.mark(); T.draw(b, g, s, rnd); s.closeSeams(m); } }; }
  return all;
}
export const BUILDING_TYPES = sbAllTypes([HOUSE_TYPES, SHOP_TYPES, BLOCK_TYPES, MILLHOUSE_TYPES, MILLTOWN_TYPES, METROHOUSE_TYPES, AVENUE_TYPES, METROTOWER_TYPES, LANTERN_TYPES, UPTOWN_TYPES, RAILROW_TYPES, TERMINAL_TYPES, FREIGHT_TYPES, DECOHOUSE_TYPES, DECOSHOP_TYPES, DECOTOWER_TYPES, GARDENHOUSE_TYPES, GARDENSHOP_TYPES, GARDENTOWER_TYPES, OASISHOUSE_TYPES, OASISSHOP_TYPES, OASISTOWER_TYPES, EARTHHOUSE_TYPES, EARTHSHOP_TYPES, EARTHTOWER_TYPES, ROADHOUSE_TYPES, ROADSHOP_TYPES, ROADTOWER_TYPES, ROCKHOUSE_TYPES, ROCKSHOP_TYPES, ROCKTOWER_TYPES, SILVERHOUSE_TYPES, SILVERSHOP_TYPES, SILVERTOWER_TYPES, CLAYHOUSE_TYPES, CLAYSHOP_TYPES, CLAYTOWER_TYPES, FORGEHOUSE_TYPES, FORGESHOP_TYPES, FORGETOWER_TYPES, SPINDLEHOUSE_TYPES, SPINDLESHOP_TYPES, SPINDLETOWER_TYPES, GIRDERHOUSE_TYPES, GIRDERSHOP_TYPES, GIRDERTOWER_TYPES, SHINGLEHOUSE_TYPES, SHINGLESHOP_TYPES, SHINGLETOWER_TYPES, HARVESTHOUSE_TYPES, HARVESTSHOP_TYPES, HARVESTTOWER_TYPES, CABLEHOUSE_TYPES, CABLESHOP_TYPES, CABLETOWER_TYPES, WHITEHOUSE_TYPES, WHITESHOP_TYPES, WHITETOWER_TYPES, LOGHOUSE_TYPES, LOGSHOP_TYPES, LOGTOWER_TYPES, COLLEGEHOUSE_TYPES, COLLEGESHOP_TYPES, COLLEGETOWER_TYPES, GREYBOARDHOUSE_TYPES, GREYBOARDSHOP_TYPES, GREYBOARDTOWER_TYPES, SPACEAGEHOUSE_TYPES, SPACEAGESHOP_TYPES, SPACEAGETOWER_TYPES, ALPINEHOUSE_TYPES, ALPINESHOP_TYPES, ALPINETOWER_TYPES, WILLOWHOUSE_TYPES, WILLOWSHOP_TYPES, WILLOWTOWER_TYPES, CHERRYHOUSE_TYPES, CHERRYSHOP_TYPES, CHERRYTOWER_TYPES, MOSSHOUSE_TYPES, MOSSSHOP_TYPES, MOSSTOWER_TYPES, BOXTOWNHOUSE_TYPES, BOXTOWNSHOP_TYPES, BOXTOWNTOWER_TYPES, HARBORHOUSE_TYPES, HARBORSHOP_TYPES, HARBORTOWER_TYPES, FIZZHOUSE_TYPES, FIZZDREAM_TYPES, FIZZTOWER_TYPES, FIZZWORK_TYPES, FIZZPLAIN_TYPES, INKWELL_TYPES, RAVENOLD_TYPES, RAVENWYND_TYPES, RAVENHOME_TYPES, RAVENGRAND_TYPES, RAVENWORKS_TYPES, FAIRHOUSE_TYPES, FAIRSHOP_TYPES, FAIRTOWER_TYPES]);

// Draws a building of the contents file. The drawers mark what faces the yard as fine, but the back of a gable
// or a cupola shows over the roofs from afar, so its larger faces are drawn at every distance.
const SB_BACK = 0.6;   // m
export const drawBuilding: BuildingDrawer = (R, g, s, rnd) => {
  const b = { ...R, shop: R.shop ?? 0, done: R.done ?? [] }, m = s.mark(), O = frontPt(b.side, 0, 0), N = frontPt(b.side, 0, 1);
  BUILDING_TYPES[b.type].draw(b, g, s, rnd);
  s.coarseToward(m, N[0] - O[0], N[1] - O[1], SB_BACK);
};
DRAW.bldg = (R: Recipe, g, s, rnd) => drawBuilding(R as unknown as Building, g, s, rnd);
