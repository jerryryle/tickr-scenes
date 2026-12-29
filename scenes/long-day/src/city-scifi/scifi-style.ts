// The scifi style (styles.ts CityStyle): what Overpost is built from. The town is a post office that kept growing upward, so
// its walls are glazed tile in the colours of old stamps and parcels, and its blocks stand on decks (flight.ts).
import type { CityStyle } from "../styles.ts";
import { SCIFI_CITY } from "./scifi-city.ts";
import { FACADE } from "../facadetiles.ts";

const PS_WALLS = [0xe4572e, 0xf2b632, 0x27406b, 0x3f7f86, 0xc2483a, 0x7a3550, 0xe88a4a, 0xf0dfb8];
export const STYLE_SCIFI: CityStyle = {
  id: "scifi", theme: SCIFI_CITY, layouts: { grid: 1, warp: 0, organic: 0 },
  names: ["Overpost"],
  walls: { downtown: PS_WALLS, commercial: PS_WALLS, residential: PS_WALLS, industrial: [0xc2483a, 0x3f7f86, 0x27406b] },
  roofs: [0x3f7f86, 0x7a3550, 0xc2483a, 0x27406b], gables: [0xe4572e, 0xf2b632], awnings: [0xe4572e, 0x3f7f86, 0xf2b632, 0x7a3550],
  trees: { kinds: ["ball"], greens: [0x6f9a4a, 0x86a850] },
  grass: 0x8aa860, pavers: 0xdcc8a0,
  core: 2.4, towerScale: 1.0, maxShopFloors: 3, industrial: 0.3,
  towerTiles: [FACADE.OFFICE], upperTiles: [FACADE.APARTMENT],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "scifi", backdropColor: 0x74a2a6, sky: 0x7fc2b4,
};
