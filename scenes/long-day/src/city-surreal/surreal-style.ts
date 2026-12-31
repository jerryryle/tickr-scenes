// The surreal style (styles.ts CityStyle): what Otherwise is built from. Its walls, roofs, awnings and trees keep to the sober colours of
// its Colour Law (docs/histories/otherwise.md). Sky blue, cloud white and apple green are left out of every list here, because in
// this town they mark what is impossible.
import type { CityStyle } from "../styles.ts";
import { SURREAL_CITY } from "./surreal-city.ts";
import { FACADE } from "../facadetiles.ts";

// The plain's sand, in two tones, and the sober leaves of its few trees and the town's.
export const SURREAL_SAND = [0xe6d6b0, 0xdfcda4] as const, SURREAL_LEAVES = [0x4c5a3c, 0x5a6342, 0x6b6a44];
export const STYLE_SURREAL: CityStyle = {
  id: "surreal", theme: SURREAL_CITY, layouts: { grid: 1, warp: 0, organic: 0 },
  names: ["Otherwise"],
  walls: {
    downtown: [0xcfc6b0, 0xc4baa2, 0xd6cdb8, 0xb8ad97],
    commercial: [0x8a4b3a, 0x7a6248, 0xb7a98c, 0x6d7a86],
    residential: [0x8a4b3a, 0x7a6248, 0xb7a98c, 0x6d7a86, 0xd8cbab],
    industrial: [0xb8894a, 0xc9ab78, 0x93553a],
  },
  roofs: [0x4a4e56, 0x5b5f66, 0x3f434a], gables: [0x4a4e56, 0x6b5a4c], awnings: [0x5a2f2a, 0x3c4038, 0x6b5a4c, 0x2f3540],
  trees: { kinds: ["broad", "column"], greens: SURREAL_LEAVES },
  grass: 0x7d7f58, pavers: 0xc9bea4,
  core: 2.4, towerScale: 0.6, maxShopFloors: 3, industrial: 0.3,
  towerTiles: [FACADE.OFFICE], upperTiles: [FACADE.APARTMENT],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "plain", backdropColor: 0xcdb98e, sky: 0xb9c6cc,
};
