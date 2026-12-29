// Every design, as it is written: the building types, the hill towns' houses, the cities' dressings, the
// themed cities' builders and landmarks, the goods
// and the roadside attractions. The history tools and the tests read
// the types' years, sizes, materials and entrances here. A test, a tool or a debug build of the scene loads this first
// (Makefile FIRST), and draws with the designs themselves. The scene has none of this: it draws them from the tables
// that the packer makes of them (docs/building-tables.md).
import { ATTRACTION_SET } from "./attractions.ts";
import { GOODS_SET } from "./goods.ts";
import { DISTRICT_SET } from "./shared/districts.ts";
import { WAREHOUSE_SET } from "./shared/warehouse.ts";
import { YARD_SET } from "./shared/yards.ts";
import { ARTS_SET } from "./shared/artsquarter.ts";
import { GATE_SET } from "./shared/stripgate.ts";
import { ROADSIDE_SET } from "./shared/roadside.ts";
import { WHIMSY_VEHICLES_SET } from "./themes/whimsy-vehicles.ts";
import { VICTORIAN_VEHICLES_SET } from "./themes/victorian-vehicles.ts";
import { FAIR_VEHICLES_SET } from "./themes/fair-vehicles.ts";
import { SCIFI_MOVERS_SET } from "./scifi/scifi-movers.ts";
import { POPUP_VEHICLES_SET } from "./themes/popup-vehicles.ts";
import { SKETCH_VEHICLES_SET } from "./themes/sketch-vehicles.ts";
import { WHIMSY_BUILD } from "./themes/whimsy-build.ts";
import { VICTORIAN_BUILD } from "./themes/victorian-build.ts";
import { SKETCH_BUILD } from "./themes/sketch-build.ts";
import { POPUP_BUILD } from "./themes/popup-build.ts";
import { FAIR_BUILD } from "./themes/fair-build.ts";
import { SCIFI_BUILD } from "./themes/scifi-build.ts";
import { FLUMMOX_SET } from "./themes/whimsy-landmark-flummox.ts";
import { KNITTING_WORKS_SET } from "./themes/whimsy-landmark-knitting-works.ts";
import { STEAM_BREWERY_SET } from "./themes/victorian-landmark-steam-brewery.ts";
import { PRINTING_WORKS_SET } from "./themes/sketch-landmark-printing-works.ts";
import { BOX_WORKS_SET } from "./themes/popup-landmark-box-works.ts";
import { FAIRGROUND_SET } from "./themes/fair-landmark-fairground.ts";
import { setDesigns } from "../../src/designs.ts";
import type { HillType } from "../../src/designs.ts";
import type { CityDress } from "../../src/citydress.ts";
import type { BuildingType } from "../../src/streetbuild.ts";
import { ALPINEHILL_TYPES } from "./alpine/hill.ts";
import { ALPINEHOUSE_TYPES } from "./alpine/houses.ts";
import { ALPINESHOP_TYPES } from "./alpine/shops.ts";
import { ALPINETOWER_TYPES } from "./alpine/towers.ts";
import { AVENUE_TYPES } from "./metro/avenues.ts";
import { BLOCK_TYPES } from "./common/blocks.ts";
import { BOXTOWNHOUSE_TYPES } from "./box/houses.ts";
import { BOXTOWNSHOP_TYPES } from "./box/shops.ts";
import { BOXTOWNTOWER_TYPES } from "./box/towers.ts";
import { CABLEHILL_TYPES } from "./cable/hill.ts";
import { CABLEHOUSE_TYPES } from "./cable/houses.ts";
import { CABLESHOP_TYPES } from "./cable/shops.ts";
import { CABLETOWER_TYPES } from "./cable/towers.ts";
import { CHERRYHOUSE_TYPES } from "./cherry/houses.ts";
import { CHERRYSHOP_TYPES } from "./cherry/shops.ts";
import { CHERRYTOWER_TYPES } from "./cherry/towers.ts";
import { CLAYHILL_TYPES } from "./clay/hill.ts";
import { CLAYHOUSE_TYPES } from "./clay/houses.ts";
import { CLAYSHOP_TYPES } from "./clay/shops.ts";
import { CLAYTOWER_TYPES } from "./clay/towers.ts";
import { COLLEGEHOUSE_TYPES } from "./college/houses.ts";
import { COLLEGESHOP_TYPES } from "./college/shops.ts";
import { COLLEGETOWER_TYPES } from "./college/towers.ts";
import { DECOHOUSE_TYPES } from "./deco/houses.ts";
import { DECOSHOP_TYPES } from "./deco/shops.ts";
import { DECOTOWER_TYPES } from "./deco/towers.ts";
import { EARTHHOUSE_TYPES } from "./earth/houses.ts";
import { EARTHSHOP_TYPES } from "./earth/shops.ts";
import { EARTHTOWER_TYPES } from "./earth/towers.ts";
import { FAIRHOUSE_TYPES } from "./fair/houses.ts";
import { FAIRSHOP_TYPES } from "./fair/shops.ts";
import { FAIRTOWER_TYPES } from "./fair/towers.ts";
import { FERRYHILL_TYPES } from "./ferry/hill.ts";
import { HARBORHOUSE_TYPES } from "./ferry/houses.ts";
import { HARBORSHOP_TYPES } from "./ferry/shops.ts";
import { HARBORTOWER_TYPES } from "./ferry/towers.ts";
import { FIZZDREAM_TYPES } from "./fizz/dreams.ts";
import { FIZZHOUSE_TYPES } from "./fizz/houses.ts";
import { FIZZPLAIN_TYPES } from "./fizz/plain.ts";
import { FIZZTOWER_TYPES } from "./fizz/towers.ts";
import { FIZZWORK_TYPES } from "./fizz/works.ts";
import { FORGEHOUSE_TYPES } from "./forge/houses.ts";
import { FORGESHOP_TYPES } from "./forge/shops.ts";
import { FORGETOWER_TYPES } from "./forge/towers.ts";
import { FREIGHT_TYPES } from "./rail/shops.ts";
import { GARDENHOUSE_TYPES } from "./garden/houses.ts";
import { GARDENSHOP_TYPES } from "./garden/shops.ts";
import { GARDENTOWER_TYPES } from "./garden/towers.ts";
import { GIRDERHOUSE_TYPES } from "./girder/houses.ts";
import { GIRDERSHOP_TYPES } from "./girder/shops.ts";
import { GIRDERTOWER_TYPES } from "./girder/towers.ts";
import { GREYBOARDHOUSE_TYPES } from "./grey/houses.ts";
import { GREYBOARDSHOP_TYPES } from "./grey/shops.ts";
import { GREYBOARDTOWER_TYPES } from "./grey/towers.ts";
import { HARVESTHOUSE_TYPES } from "./harvest/houses.ts";
import { HARVESTSHOP_TYPES } from "./harvest/shops.ts";
import { HARVESTTOWER_TYPES } from "./harvest/towers.ts";
import { HOUSE_TYPES } from "./common/houses.ts";
import { LANTERN_TYPES } from "./lantern/shops.ts";
import { LOGHILL_TYPES } from "./log/hill.ts";
import { LOGHOUSE_TYPES } from "./log/houses.ts";
import { LOGSHOP_TYPES } from "./log/shops.ts";
import { LOGTOWER_TYPES } from "./log/towers.ts";
import { MILLHOUSE_TYPES } from "./mill/houses.ts";
import { MILLTOWN_TYPES } from "./mill/shops.ts";
import { MOSSHOUSE_TYPES } from "./moss/houses.ts";
import { MOSSSHOP_TYPES } from "./moss/shops.ts";
import { MOSSTOWER_TYPES } from "./moss/towers.ts";
import { OASISHOUSE_TYPES } from "./oasis/houses.ts";
import { OASISSHOP_TYPES } from "./oasis/shops.ts";
import { OASISTOWER_TYPES } from "./oasis/towers.ts";
import { SCIFIHERO_TYPES } from "./scifi/examples.ts";
import { SCIFIHOME_TYPES } from "./scifi/homes.ts";
import { SCIFIOFFICE_TYPES } from "./scifi/office.ts";
import { SCIFIPUBLIC_TYPES } from "./scifi/public.ts";
import { SCIFISHOP_TYPES } from "./scifi/shops.ts";
import { SCIFI_DOCK_SET } from "./scifi/scifi-dock.ts";
import { SCIFIWORKS_TYPES } from "./scifi/works.ts";
import { RAILROW_TYPES } from "./rail/houses.ts";
import { RAVENGRAND_TYPES } from "./raven/grand.ts";
import { RAVENHOME_TYPES } from "./raven/homes.ts";
import { RAVENOLD_TYPES } from "./raven/old.ts";
import { RAVENWORKS_TYPES } from "./raven/works.ts";
import { RAVENWYND_TYPES, RAVENHILL_TYPES } from "./raven/wynd.ts";
import { ROADHOUSE_TYPES } from "./road/houses.ts";
import { ROADSHOP_TYPES } from "./road/shops.ts";
import { ROADTOWER_TYPES } from "./road/towers.ts";
import { ROCKHILL_TYPES } from "./rock/hill.ts";
import { ROCKHOUSE_TYPES } from "./rock/houses.ts";
import { ROCKSHOP_TYPES } from "./rock/shops.ts";
import { ROCKTOWER_TYPES } from "./rock/towers.ts";
import { METROHOUSE_TYPES } from "./metro/houses.ts";
import { SHINGLEHOUSE_TYPES } from "./shingle/houses.ts";
import { SHINGLESHOP_TYPES } from "./shingle/shops.ts";
import { SHINGLETOWER_TYPES } from "./shingle/towers.ts";
import { SHOP_TYPES } from "./common/shops.ts";
import { SILVERHILL_TYPES } from "./silver/hill.ts";
import { SILVERHOUSE_TYPES } from "./silver/houses.ts";
import { SILVERSHOP_TYPES } from "./silver/shops.ts";
import { SILVERTOWER_TYPES } from "./silver/towers.ts";
import { SPACEAGEHOUSE_TYPES } from "./spaceage/houses.ts";
import { SPACEAGESHOP_TYPES } from "./spaceage/shops.ts";
import { SPACEAGETOWER_TYPES } from "./spaceage/towers.ts";
import { SPINDLEHILL_TYPES } from "./spindle/hill.ts";
import { SPINDLEHOUSE_TYPES } from "./spindle/houses.ts";
import { SPINDLESHOP_TYPES } from "./spindle/shops.ts";
import { SPINDLETOWER_TYPES } from "./spindle/towers.ts";
import { TERMINAL_TYPES } from "./rail/towers.ts";
import { METROTOWER_TYPES } from "./metro/towers.ts";
import { UPTOWN_TYPES } from "./metro/uptown.ts";
import { WHITEHILL_TYPES } from "./white/hill.ts";
import { WHITEHOUSE_TYPES } from "./white/houses.ts";
import { WHITESHOP_TYPES } from "./white/shops.ts";
import { WHITETOWER_TYPES } from "./white/towers.ts";
import { WILLOWHILL_TYPES } from "./willow/hill.ts";
import { WILLOWHOUSE_TYPES } from "./willow/houses.ts";
import { WILLOWSHOP_TYPES } from "./willow/shops.ts";
import { WILLOWTOWER_TYPES } from "./willow/towers.ts";
import { CLEAR_TYPES } from "./ink/clear.ts";
import { COMIC_TYPES } from "./ink/comic.ts";
import { GUIDE_TYPES } from "./ink/guide.ts";
import { PEN_TYPES } from "./ink/pen.ts";
import { YARD_TYPES } from "./ink/yard.ts";
import { BKP_DRESS } from "./dress/brick-brickport.ts";
import { FFL_DRESS } from "./dress/brick-foundry-falls.ts";
import { IRO_DRESS } from "./dress/brick-ironworks.ts";
import { MBK_DRESS } from "./dress/brick-millbrook.ts";
import { STE_DRESS } from "./dress/brick-steelton.ts";
import { FOG_DRESS } from "./dress/coastal-fogcrest.ts";
import { GOL_DRESS } from "./dress/coastal-golden-hollow.ts";
import { SCL_DRESS } from "./dress/coastal-seacliff.ts";
import { TPK_DRESS } from "./dress/coastal-twin-peaks-bay.ts";
import { DGU_DRESS } from "./dress/desert-dry-gulch.ts";
import { PVI_DRESS } from "./dress/desert-palm-vista.ts";
import { RRK_DRESS } from "./dress/desert-red-rock.ts";
import { SAG_DRESS } from "./dress/desert-saguaro-springs.ts";
import { SMN_DRESS } from "./dress/desert-sun-mesa.ts";
import { CDJ_DRESS } from "./dress/mainstreet-cedar-junction.ts";
import { ELM_DRESS } from "./dress/mainstreet-elm-grove.ts";
import { MPF_DRESS } from "./dress/mainstreet-maple-falls.ts";
import { PLE_DRESS } from "./dress/mainstreet-pleasantville.ts";
import { WIL_DRESS } from "./dress/mainstreet-willow-creek.ts";
import { EMP_DRESS } from "./dress/metro-empire-point.ts";
import { GCT_DRESS } from "./dress/metro-grand-central.ts";
import { MHE_DRESS } from "./dress/metro-metropolis-heights.ts";
import { MID_DRESS } from "./dress/metro-midtown.ts";
import { NHC_DRESS } from "./dress/metro-new-harbor-city.ts";
import { FYP_DRESS } from "./dress/port-ferryport.ts";
import { GRY_DRESS } from "./dress/port-gray-haven.ts";
import { NOR_DRESS } from "./dress/port-north-harbor.ts";
import { PUG_DRESS } from "./dress/port-puget-point.ts";
import { RAI_DRESS } from "./dress/port-rainier-bay.ts";
import { RVN_DRESS } from "./dress/victorian-ravensgate.ts";

// (Every city's types share these names, so a name used twice would draw one city's buildings as another's.)
function together<T>(tables: Record<string, T>[], taken: Set<string>) {
  const all: Record<string, T> = {};
  for (const [name, type] of tables.flatMap((t) => Object.entries(t))) { if (taken.has(name)) throw new Error(`two designs are called ${name}`); taken.add(name); all[name] = type; }
  return all;
}
const NAMES_TAKEN = new Set<string>();
export const BUILDING_TYPES = together<BuildingType>([
  ALPINEHOUSE_TYPES, ALPINESHOP_TYPES, ALPINETOWER_TYPES, AVENUE_TYPES, BLOCK_TYPES, BOXTOWNHOUSE_TYPES, BOXTOWNSHOP_TYPES, BOXTOWNTOWER_TYPES,
  CABLEHOUSE_TYPES, CABLESHOP_TYPES, CABLETOWER_TYPES, CHERRYHOUSE_TYPES, CHERRYSHOP_TYPES, CHERRYTOWER_TYPES, CLAYHOUSE_TYPES, CLAYSHOP_TYPES,
  CLAYTOWER_TYPES, COLLEGEHOUSE_TYPES, COLLEGESHOP_TYPES, COLLEGETOWER_TYPES, DECOHOUSE_TYPES, DECOSHOP_TYPES, DECOTOWER_TYPES, EARTHHOUSE_TYPES,
  EARTHSHOP_TYPES, EARTHTOWER_TYPES, FAIRHOUSE_TYPES, FAIRSHOP_TYPES, FAIRTOWER_TYPES, HARBORHOUSE_TYPES, HARBORSHOP_TYPES, HARBORTOWER_TYPES,
  FIZZDREAM_TYPES, FIZZHOUSE_TYPES, FIZZPLAIN_TYPES, FIZZTOWER_TYPES, FIZZWORK_TYPES, FORGEHOUSE_TYPES, FORGESHOP_TYPES, FORGETOWER_TYPES,
  FREIGHT_TYPES, GARDENHOUSE_TYPES, GARDENSHOP_TYPES, GARDENTOWER_TYPES, GIRDERHOUSE_TYPES, GIRDERSHOP_TYPES, GIRDERTOWER_TYPES, GREYBOARDHOUSE_TYPES,
  GREYBOARDSHOP_TYPES, GREYBOARDTOWER_TYPES, HARVESTHOUSE_TYPES, HARVESTSHOP_TYPES, HARVESTTOWER_TYPES, HOUSE_TYPES, LANTERN_TYPES, LOGHOUSE_TYPES,
  LOGSHOP_TYPES, LOGTOWER_TYPES, MILLHOUSE_TYPES, MILLTOWN_TYPES, MOSSHOUSE_TYPES, MOSSSHOP_TYPES, MOSSTOWER_TYPES, OASISHOUSE_TYPES, OASISSHOP_TYPES,
  OASISTOWER_TYPES, RAILROW_TYPES, RAVENGRAND_TYPES, RAVENHOME_TYPES, RAVENOLD_TYPES, RAVENWORKS_TYPES, RAVENWYND_TYPES, ROADHOUSE_TYPES,
  ROADSHOP_TYPES, ROADTOWER_TYPES, ROCKHOUSE_TYPES, ROCKSHOP_TYPES, ROCKTOWER_TYPES, METROHOUSE_TYPES, SHINGLEHOUSE_TYPES, SHINGLESHOP_TYPES,
  SHINGLETOWER_TYPES, SHOP_TYPES, SILVERHOUSE_TYPES, SILVERSHOP_TYPES, SILVERTOWER_TYPES, SPACEAGEHOUSE_TYPES, SPACEAGESHOP_TYPES, SPACEAGETOWER_TYPES,
  SPINDLEHOUSE_TYPES, SPINDLESHOP_TYPES, SPINDLETOWER_TYPES, TERMINAL_TYPES, METROTOWER_TYPES, UPTOWN_TYPES, WHITEHOUSE_TYPES, WHITESHOP_TYPES,
  WHITETOWER_TYPES, WILLOWHOUSE_TYPES, WILLOWSHOP_TYPES, WILLOWTOWER_TYPES, CLEAR_TYPES, COMIC_TYPES, GUIDE_TYPES, PEN_TYPES, YARD_TYPES, SCIFIHERO_TYPES, SCIFIWORKS_TYPES, SCIFIHOME_TYPES, SCIFIOFFICE_TYPES, SCIFIPUBLIC_TYPES, SCIFISHOP_TYPES,
], NAMES_TAKEN);
export const HILL_TYPES = together<HillType>([
  ALPINEHILL_TYPES, CABLEHILL_TYPES, CLAYHILL_TYPES, FERRYHILL_TYPES, LOGHILL_TYPES, RAVENHILL_TYPES, ROCKHILL_TYPES, SILVERHILL_TYPES,
  SPINDLEHILL_TYPES, WHITEHILL_TYPES, WILLOWHILL_TYPES,
], NAMES_TAKEN);
// The cities' dressings, by city.
export const CITY_DRESSES: Record<string, CityDress> = {
  "brick-brickport": BKP_DRESS,
  "brick-foundry-falls": FFL_DRESS,
  "brick-ironworks": IRO_DRESS,
  "brick-millbrook": MBK_DRESS,
  "brick-steelton": STE_DRESS,
  "coastal-fogcrest": FOG_DRESS,
  "coastal-golden-hollow": GOL_DRESS,
  "coastal-seacliff": SCL_DRESS,
  "coastal-twin-peaks-bay": TPK_DRESS,
  "desert-dry-gulch": DGU_DRESS,
  "desert-palm-vista": PVI_DRESS,
  "desert-red-rock": RRK_DRESS,
  "desert-saguaro-springs": SAG_DRESS,
  "desert-sun-mesa": SMN_DRESS,
  "mainstreet-cedar-junction": CDJ_DRESS,
  "mainstreet-elm-grove": ELM_DRESS,
  "mainstreet-maple-falls": MPF_DRESS,
  "mainstreet-pleasantville": PLE_DRESS,
  "mainstreet-willow-creek": WIL_DRESS,
  "metro-empire-point": EMP_DRESS,
  "metro-grand-central": GCT_DRESS,
  "metro-metropolis-heights": MHE_DRESS,
  "metro-midtown": MID_DRESS,
  "metro-new-harbor-city": NHC_DRESS,
  "port-ferryport": FYP_DRESS,
  "port-gray-haven": GRY_DRESS,
  "port-north-harbor": NOR_DRESS,
  "port-puget-point": PUG_DRESS,
  "port-rainier-bay": RAI_DRESS,
  "victorian-ravensgate": RVN_DRESS,
};
const SETS: Record<string, unknown> = { 
  ...CITY_DRESSES,
  "whimsy-build": WHIMSY_BUILD, "victorian-build": VICTORIAN_BUILD, "sketch-build": SKETCH_BUILD, "popup-build": POPUP_BUILD, "fair-build": FAIR_BUILD, "scifi-build": SCIFI_BUILD,
  "whimsy-landmark-flummox": FLUMMOX_SET, "whimsy-landmark-knitting-works": KNITTING_WORKS_SET, "victorian-landmark-steam-brewery": STEAM_BREWERY_SET, "sketch-landmark-printing-works": PRINTING_WORKS_SET, "popup-landmark-box-works": BOX_WORKS_SET, "fair-landmark-fairground": FAIRGROUND_SET,
  goods: GOODS_SET, attractions: ATTRACTION_SET, roadside: ROADSIDE_SET, warehouse: WAREHOUSE_SET,
  "whimsy-vehicles": WHIMSY_VEHICLES_SET, "victorian-vehicles": VICTORIAN_VEHICLES_SET, "fair-vehicles": FAIR_VEHICLES_SET, "popup-vehicles": POPUP_VEHICLES_SET, "sketch-vehicles": SKETCH_VEHICLES_SET, "scifi-movers": SCIFI_MOVERS_SET, "scifi-dock": SCIFI_DOCK_SET,
  districts: DISTRICT_SET, yards: YARD_SET, artsquarter: ARTS_SET, stripgate: GATE_SET,
};
setDesigns((name) => (BUILDING_TYPES[name] ?? HILL_TYPES[name])?.draw ?? SETS[name]);
