// The putty style (styles.ts CityStyle): Kneadham, a town made of modelling clay (docs/histories/kneadham.md). Its
// buildings, trees, lamps and vehicles are finished models from the clay asset (clay.ts), which its city file places.
import type { CityStyle } from "../styles.ts";
import { PUTTY_CITY } from "./putty-city.ts";
import { FACADE } from "../facadetiles.ts";

export const STYLE_PUTTY: CityStyle = {
  id: "putty", theme: PUTTY_CITY, layouts: { grid: 0, warp: 0, organic: 1 },
  names: ["Kneadham"],
  walls: {
    downtown: [0x62bfe8, 0xf5b01a, 0xe23a26, 0xfff0d0], commercial: [0xf5b01a, 0xf47a1c, 0xf4759b, 0x12a08f],
    residential: [0xffd978, 0xf2694f, 0xcaa6ea, 0x62bfe8], industrial: [0xc4552f, 0xe2ae72, 0xfff0d0],
  },
  roofs: [0xe23a26, 0x2b5fd0, 0x85358f], gables: [0xf5b01a, 0x12a08f], awnings: [0xe23a26, 0xfff0d0, 0xf5b01a, 0x62bfe8],
  trees: { kinds: ["broad"], greens: [0x58b030, 0x2f8a3a] },
  grass: 0x58b030, pavers: 0xd29a68,
  laneGap: 2.7,   // (The clay trucks are broad, so their lane keeps further off the kerb.)
  core: 1.8, towerScale: 0.6, maxShopFloors: 3, industrial: 0.35,
  towerTiles: [FACADE.APARTMENT], upperTiles: [FACADE.APARTMENT],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "putty", backdropColor: 0x9a7ac0, sky: 0x74c8ee,
};
