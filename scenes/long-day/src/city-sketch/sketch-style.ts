// The sketch style (styles.ts CityStyle): what Inkwell is built from, and its odds for the
// generator's street layouts (tools/draftcities.ts).
import type { CityStyle } from "../styles.ts";
import { SKETCH_CITY } from "./sketch-city.ts";
import { FACADE } from "../facadetiles.ts";

// The paper the sketch is drawn on and the pencil it is drawn in (sketch.ts draws the frame with them).
export const SK_PAPER = 0xd8d2c0, SK_INK = 0x1e1e24;

export const STYLE_SKETCH: CityStyle = {
  // The pencil town is a town of drawing and printing, drawn in graphite on paper: its pencil
  // makers, ink merchants, stationers and binders, and the printing works that prints its comics.
  // Everything in it is modelled for line (src/city-sketch/), and the frame is drawn as a pencil
  // sketch there (sketch.ts). Its colours matter only where the sketch lets colour through.
  id: "sketch", theme: SKETCH_CITY, townGround: SK_PAPER, layouts: { grid: 0.4, warp: 0.6, organic: 0 },
  names: ["Inkwell", "Graphite Falls", "Penwick", "Quillby", "Sketchley"],
  walls: {
    downtown: [0xd8d2c0], commercial: [0xd8d2c0], residential: [0xd8d2c0], industrial: [0xd8d2c0],
  },
  roofs: [0xd8d2c0], gables: [0xd8d2c0], awnings: [0xd8d2c0],
  trees: { kinds: ["broad"], greens: [0xd8d2c0] },
  grass: 0xd8d2c0, pavers: 0xd8d2c0,
  core: 1.6, towerScale: 0.45, maxShopFloors: 3, industrial: 0.34,
  towerTiles: [FACADE.BRICK], upperTiles: [FACADE.BRICK],
  houses: "row", neon: 0, billboards: 0, ghostSigns: 0, waterTanks: 0, fireEscapes: false,
  backdrop: "sketch", backdropColor: 0xd8d2c0, sky: 0xcdc6b4,
};
