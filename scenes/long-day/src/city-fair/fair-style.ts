// The fair style (styles.ts CityStyle): what the World's Fair town is built from, and its odds for
// the generator's street layouts (tools/draftcities.ts).
import type { CityStyle } from "../styles.ts";
import { FAIR_CITY } from "./fair-city.ts";
import { FACADE } from "../facadetiles.ts";

export const STYLE_FAIR: CityStyle = {
  // The fair town is the world of tomorrow as a World's Fair of about 1964 showed it: white banded
  // slabs with rounded ends, round towers under saucer crowns and domed pavilions on green lawns,
  // in white, pale aqua, gold and coral, with its fairground for a landmark (src/city-fair/).
  id: "fair", theme: FAIR_CITY, layouts: { grid: 0.4, warp: 0.6, organic: 0 },
  names: ["Futura", "Horizon City", "Progress Park", "Brightmorrow", "Unity Heights"],
  walls: {
    downtown: [0xf8f6f0, 0xe6ecef, 0x9fd8d6, 0xf8f6f0, 0xf4e8d0],
    commercial: [0xf8f6f0, 0x9fd8d6, 0xf4e8d0, 0xf6c9b8, 0xe6ecef],
    residential: [0xf8f6f0, 0xf6c9b8, 0xc8ead8, 0xf7e6a8, 0xe6ecef],
    industrial: [0xf8f6f0, 0xe6ecef, 0xd8dde2],
  },
  roofs: [0xe0b450, 0x9fd8d6, 0xf08a6e], gables: [0xf08a6e, 0x6ec8c4], awnings: [0xf08a6e, 0x6ec8c4, 0xe0b450, 0x3f7fb8],
  trees: { kinds: ["broad"], greens: [0x7cc06e, 0x5aa85a, 0x8fcf6a] },
  grass: 0x8cc47a, pavers: 0xeae6dc,
  core: 2.4, towerScale: 1.2, maxShopFloors: 3, industrial: 0.3,
  towerTiles: [FACADE.RIBBON, FACADE.CURTAIN], upperTiles: [FACADE.RIBBON, FACADE.APARTMENT],
  houses: "detached", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "skyline", backdropColor: 0xb8d8e8, sky: 0x6fbcf0,
};
