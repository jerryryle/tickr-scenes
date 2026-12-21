// The cities' own signs and billboards, each city's in a file of its own (panel-<city id>.ts). Each
// paints a PANEL_W by PANEL_H cell at the origin (src/facadetiles.ts PANEL_CITIES), and
// src_world/art/facade.ts paints them into the facade atlas under the murals. panelTile says how a
// wall shows one.
//
// (Plain Node: pack.ts imports this as it is.)
import type { PANEL_CITIES } from "../../src/facadetiles.ts";
import { paintMidPanel } from "./panel-metro-midtown.ts";
import { paintGctPanel } from "./panel-metro-grand-central.ts";
import { paintEmpPanel } from "./panel-metro-empire-point.ts";
import { paintMhePanel } from "./panel-metro-metropolis-heights.ts";
import { paintNhcPanel } from "./panel-metro-new-harbor-city.ts";
import { paintRrkPanel } from "./panel-desert-red-rock.ts";
import { paintPviPanel } from "./panel-desert-palm-vista.ts";
import { paintSagPanel } from "./panel-desert-saguaro-springs.ts";
import { paintSclPanel } from "./panel-coastal-seacliff.ts";
import { paintFogPanel } from "./panel-coastal-fogcrest.ts";
import { paintGolPanel } from "./panel-coastal-golden-hollow.ts";
import { paintIroPanel } from "./panel-brick-ironworks.ts";
import { paintStePanel } from "./panel-brick-steelton.ts";
import { paintElmPanel } from "./panel-mainstreet-elm-grove.ts";
import { paintPlePanel } from "./panel-mainstreet-pleasantville.ts";
import { paintWilPanel } from "./panel-mainstreet-willow-creek.ts";
import { paintNorPanel } from "./panel-port-north-harbor.ts";
import { paintGryPanel } from "./panel-port-gray-haven.ts";
import { paintPugPanel } from "./panel-port-puget-point.ts";
import { paintRaiPanel } from "./panel-port-rainier-bay.ts";

export const PANEL_PAINTINGS: Record<(typeof PANEL_CITIES)[number], (g: CanvasRenderingContext2D) => void> = {
  "metro-midtown": paintMidPanel,
  "metro-grand-central": paintGctPanel,
  "metro-empire-point": paintEmpPanel,
  "metro-metropolis-heights": paintMhePanel,
  "metro-new-harbor-city": paintNhcPanel,
  "desert-red-rock": paintRrkPanel,
  "desert-palm-vista": paintPviPanel,
  "desert-saguaro-springs": paintSagPanel,
  "coastal-seacliff": paintSclPanel,
  "coastal-fogcrest": paintFogPanel,
  "coastal-golden-hollow": paintGolPanel,
  "brick-ironworks": paintIroPanel,
  "brick-steelton": paintStePanel,
  "mainstreet-elm-grove": paintElmPanel,
  "mainstreet-pleasantville": paintPlePanel,
  "mainstreet-willow-creek": paintWilPanel,
  "port-north-harbor": paintNorPanel,
  "port-gray-haven": paintGryPanel,
  "port-puget-point": paintPugPanel,
  "port-rainier-bay": paintRaiPanel,
};
