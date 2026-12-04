// The pop-up style (styles.ts CityStyle): what the pop-up town is built from, and its odds for the
// generator's street layouts (tools/draftcities.ts).
import type { CityStyle } from "../styles.ts";
import { POPUP_CITY } from "./popup-city.ts";
import { FACADE } from "../facadetiles.ts";

// The country round the town and the ground under it: the same green paper.
export const KG_GROUND = 0x3fb54a;

export const STYLE_POPUP: CityStyle = {
  // The pop-up town is a town in a pop-up book: every block is a panel of card in the table, folded
  // in half far from the truck and opening as it comes, everything on it unfolding with it
  // (src/city-popup/). Its streets are a square grid only, since a block folds along its middle
  // lines. Its buildings take their colours from their own files; these serve what the rest of the
  // city draws.
  id: "popup", theme: POPUP_CITY, townGround: KG_GROUND, layouts: { grid: 1, warp: 0, organic: 0 },
  names: ["Storybrook", "Foldbury", "Pageham", "Tabsworth", "Hingeley"],
  walls: {
    downtown: [0xe8a87c, 0x8fb9a8, 0xf2d27a, 0x9bb7d4], commercial: [0xe8a87c, 0x8fb9a8, 0xf2d27a, 0x9bb7d4],
    residential: [0xf1e4c3, 0xe39c9a, 0xa9d6c3, 0xb9a6da], industrial: [0xf1e4c3, 0xd8cbb0],
  },
  roofs: [0x4a5f82, 0xb04a3c], gables: [0xb04a3c, 0x4a5f82], awnings: [0xc8413a, 0x2f7a6a, 0x3e5fa8, 0xd99a2b],
  trees: { kinds: ["broad"], greens: [0x2fa84a, 0x8fd13f, 0x2fa84a] },
  grass: 0x3fb54a, pavers: 0xf3e7cc,
  core: 1.8, towerScale: 0.5, maxShopFloors: 3, industrial: 0.3,
  towerTiles: [FACADE.BRICK], upperTiles: [FACADE.BRICK],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "tunnel", backdropColor: 0x3fb54a, sky: 0x5cc2f2,
};
