// The scifi style (styles.ts CityStyle): what Overpost is built from. The town is a post office that kept growing upward, so
// its walls are glazed tile in the colours of old stamps and parcels, and its blocks stand on decks (flight.ts).
import type { CityStyle } from "../styles.ts";
import { SCIFI_CITY } from "./scifi-city.ts";
import { FACADE } from "../facadetiles.ts";
import { PO_LOOK } from "./scifi-palette.ts";

const PS_WALLS = PO_LOOK.walls;
export const STYLE_SCIFI: CityStyle = {
  id: "scifi", theme: SCIFI_CITY, layouts: { grid: 1, warp: 0, organic: 0 },
  names: ["Overpost"],
  walls: { downtown: PS_WALLS, commercial: PS_WALLS, residential: PS_WALLS, industrial: [...PO_LOOK.hulls] },
  roofs: PO_LOOK.roofs, gables: PO_LOOK.walls, awnings: PO_LOOK.accents,
  trees: { kinds: ["ball"], greens: [PO_LOOK.leaf, PO_LOOK.grown] },
  grass: 0x8aa860, pavers: PO_LOOK.pave,
  core: 2.4, towerScale: 1.0, maxShopFloors: 3, industrial: 0.3,
  towerTiles: [FACADE.OFFICE], upperTiles: [FACADE.APARTMENT],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "scifi", backdropColor: PO_LOOK.hulls[2], sky: PO_LOOK.day[0],
};
