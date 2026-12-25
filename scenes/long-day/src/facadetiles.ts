// Tile numbers in the facade atlas (see facade.ts), and the atlas's layout. A module of its own with
// no imports, so the city styles can use them while modules are still loading, and so can
// src_world/art/facade.ts, which tools/pack.ts runs to paint the atlas.
// The atlas holds tiles of FACADE_TILE pixels square in a grid FACADE_GRID wide and FACADE_TILE_ROWS
// tall, each kind in FACADE_VARIANTS variants, and below them the murals (MURALS). FACADE_ROWS is the
// whole atlas's height in tiles.
export const FACADE_TILE = 128, FACADE_GRID = 8, FACADE_TILE_ROWS = 16, FACADE_VARIANTS = 4;
// The murals' paintings, MURAL_W by MURAL_H pixels, MURAL_COLS to a row of the atlas under its tiles;
// a wall shows mural i whole as tile MURAL_BASE + i (facade.ts). MURALS names them in the atlas's
// order, and src_world/art/murals.ts paints each.
export const MURAL_W = 512, MURAL_H = 160, MURAL_COLS = 2, MURAL_BASE = 256;
// A mural is floodlit after dark by MURAL_LAMPS gooseneck lamps spaced evenly along its top.
export const MURAL_LAMPS = 3;
export const MURALS = ["canalHeron", "pourer", "koi", "lockKeeper", "nightBarge", "bloom", "skyline",
  "blastFurnace", "highSteel", "rollingMill", "oreTrain", "scrapCrane", "nightShift", "millPortrait", "trussBridge"] as const;
// Under the murals each city of PANEL_CITIES, which are in OWN_CITIES' order (citylooks.ts), has a
// cell of PANEL_W by PANEL_H pixels for its signs and billboards (src_world/art/panels.ts), PANEL_COLS
// to a row. A cell is one picture, or four frames of half its width and height: 0 and 1 along the top,
// 2 and 3 along the bottom. The atlas is full with it: PANEL_ROWS rows bring it to 4096 pixels, the
// largest texture every board takes. Sun Mesa has a dressing and no cell, since all its signs are neon.
export const PANEL_W = 256, PANEL_H = 152, PANEL_COLS = 4, PANEL_ROWS = 5, PANEL_BASE = 512;
export const PANEL_TOP = FACADE_TILE_ROWS * FACADE_TILE + Math.ceil(MURALS.length / MURAL_COLS) * MURAL_H;   // px from the atlas's top
export const PANEL_CITIES = [
  "metro-midtown",
  "metro-grand-central",
  "metro-empire-point",
  "metro-metropolis-heights",
  "metro-new-harbor-city",
  "desert-red-rock",
  "desert-palm-vista",
  "desert-saguaro-springs",
  "coastal-seacliff",
  "coastal-fogcrest",
  "coastal-golden-hollow",
  "brick-ironworks",
  "brick-steelton",
  "mainstreet-elm-grove",
  "mainstreet-pleasantville",
  "mainstreet-willow-creek",
  "port-north-harbor",
  "port-gray-haven",
  "port-puget-point",
  "port-rainier-bay",
] as const;
// A wall's tile that shows a city's cell (facade.ts), its u and v running 0 to 1 over the panel:
//   "still"  paint, lit as the wall round it is
//   "lit"    the same, glowing after dark as a lightbox does
//   "video"  a screen that glows day and night and wipes from one frame to the next every
//            PANEL_SECS, starting at `frame`
// `frame` (0 to 3) picks one frame of a still or a lit panel; left out, it shows the whole cell.
export type PanelShow = "still" | "lit" | "video";
export const PANEL_SECS = 3.25;   // (four frames take 13 s, which divides signals.ts SIGNAL_WRAP)
export function panelTile(city: (typeof PANEL_CITIES)[number], show: PanelShow, frame?: number): number {
  const sub = show === "video" ? 10 + (frame ?? 0) : (show === "lit" ? 5 : 0) + (frame === undefined ? 0 : 1 + frame);
  return PANEL_BASE + 16 * PANEL_CITIES.indexOf(city) + sub;
}
export const FACADE_ROWS = (PANEL_TOP + PANEL_ROWS * PANEL_H + 8) / FACADE_TILE;   // (8 px make up the last whole tile)
export const FACADE = {
  OFFICE: 0, PUNCHED: 1, DECO: 2, RESIDENTIAL: 3, STOREFRONT: 4, INDUSTRIAL: 5, DOCK: 6, BLANK: 7,
  BRICK: 8, BRUTALIST: 9, CURTAIN: 10, APARTMENT: 11, SIDING: 12, DOOR: 13, LOBBY: 14, RIBBON: 15,
  // The whimsy city's are round and arched windows in thick trim (WHIMSY), an arched shop window
  // and round-topped door (WHIMSY_SHOP), a house's arched door beside a porthole (WHIMSY_DOOR).
  WHIMSY: 16, WHIMSY_SHOP: 17, WHIMSY_DOOR: 18,
  // The Victorian city's are sash windows under lintels in brick or stucco (VICT_SASH), a painted
  // timber shopfront under its fascia (VICT_SHOP), a panelled front door under a fanlight
  // (VICT_DOOR), pointed Gothic windows (VICT_GOTHIC), a warehouse's stacked loading doors
  // (VICT_WAREHOUSE), a grand building's pedimented windows between pilasters (VICT_GRAND), a
  // mill's rows of arched iron-framed windows (VICT_MILL), and the shopfront's plate glass with no
  // door, for its other bays (VICT_SHOPWIN), and the wall with no window, for a terrace's blank
  // end walls (VICT_PLAIN).
  // (Their variants come in pairs: 0 and 1 for brick, 2 and 3 for stucco or stone. The Victorian
  // buildings pick a wall's variants by what it is: victorian-buildings-town.ts.)
  VICT_SASH: 19, VICT_SHOP: 20, VICT_DOOR: 21, VICT_GOTHIC: 22, VICT_WAREHOUSE: 23, VICT_GRAND: 24, VICT_MILL: 25, VICT_SHOPWIN: 26, VICT_PLAIN: 27,
  // More of the whimsy city's: a works' boarded wall with its own windows (WHIMSY_WORKS), the shop
  // window with no door, for a shop's other bays (WHIMSY_SHOPWIN), and a second window shape for
  // the storeys that alternate with WHIMSY's (WHIMSY_ALT: a building's other storeys), and a picket
  // fence's run of palings, leaning one way or the other by variant (WHIMSY_PICKET).
  WHIMSY_WORKS: 28, WHIMSY_SHOPWIN: 29, WHIMSY_ALT: 30, WHIMSY_PICKET: 31,
} as const;
// The atlas has room for this many kinds (a tile's kind is its id modulo this; src_world/art/facade.ts).
export const FACADE_KINDS = 32;
// A wall's tile plus FACADE_PALE_GLASS draws the tile with its glass turned the fair's blue (facade.ts), as
// the fair town's walls are. It is the atlas's tile count (FACADE_KINDS in four variants), so every
// real tile id stays below it.
export const FACADE_PALE_GLASS = FACADE_KINDS * 4;
// The tiles that paint a ground-floor door (src_world/art/facade.ts), and where in the tile (pixels of
// FACADE_TILE, y from the top) it is: [left, right, top], down to the tile's foot. (A lobby's
// doors are glass on glass: only their push bars and below read as a door.)
export const PAINTED_DOORS: Partial<Record<number, readonly [number, number, number]>> = {
  [FACADE.STOREFRONT]: [96, 124, 34], [FACADE.DOOR]: [40, 88, 20], [FACADE.LOBBY]: [40, 88, 76],
  [FACADE.WHIMSY_SHOP]: [98, 122, 37], [FACADE.WHIMSY_DOOR]: [44, 84, 24],
  [FACADE.VICT_SHOP]: [98, 122, 30], [FACADE.VICT_DOOR]: [42, 86, 38],
};
// The windows in which a blind or curtains may hang, by kind and then by variant: how many of them stand side by side in the
// tile, the top and the foot of their glass (pixels from the tile's top), and half the glass's width when one window stands in
// the middle of its share of the tile (0: it has blinds alone). The shader gives each its own (facade.ts), so no two rooms need
// match. A shop's window (n is 0) has goods set out in it instead: the numbers are then the shelf they stand on and the left and
// the right of the glass. A kind that is not here has none.
type FaPanes = readonly [n: number, top: number, foot: number, half: number];
export const FACADE_PANES: Partial<Record<number, readonly [FaPanes, FaPanes, FaPanes, FaPanes]>> = {
  [FACADE.OFFICE]: [[2, 10, 94, 0], [2, 10, 94, 0], [3, 10, 94, 0], [2, 10, 102, 0]],
  [FACADE.PUNCHED]: [[1, 26, 90, 24], [1, 18, 96, 18], [2, 30, 86, 0], [1, 24, 88, 28]],
  [FACADE.DECO]: [[1, 10, 94, 16], [1, 10, 94, 16], [2, 10, 94, 0], [1, 10, 94, 16]],
  [FACADE.RESIDENTIAL]: [[1, 24, 84, 20], [1, 24, 84, 20], [1, 24, 84, 20], [1, 24, 84, 20]],
  [FACADE.BRICK]: [[1, 30, 92, 22], [1, 34, 92, 22], [2, 30, 90, 0], [1, 26, 92, 22]],
  [FACADE.BRUTALIST]: [[1, 50, 74, 0], [2, 18, 100, 0], [1, 50, 74, 0], [2, 18, 100, 0]],
  [FACADE.CURTAIN]: [[2, 1, 100, 0], [2, 1, 100, 0], [3, 1, 100, 0], [2, 1, 100, 0]],
  [FACADE.APARTMENT]: [[2, 20, 84, 0], [2, 20, 84, 0], [2, 20, 84, 0], [2, 20, 84, 0]],
  [FACADE.SIDING]: [[1, 28, 80, 18], [1, 26, 78, 28], [1, 22, 88, 16], [2, 30, 74, 0]],
  [FACADE.RIBBON]: [[2, 40, 80, 0], [2, 30, 86, 0], [2, 36, 82, 0], [4, 44, 74, 0]],
  [FACADE.STOREFRONT]: [[0, 107, 8, 86], [0, 107, 8, 86], [0, 107, 8, 86], [0, 107, 8, 86]],
  [FACADE.VICT_SHOP]: [[0, 102, 10, 90], [0, 102, 10, 90], [0, 102, 10, 90], [0, 102, 10, 90]],
  [FACADE.VICT_SHOPWIN]: [[0, 102, 10, 118], [0, 102, 10, 118], [0, 102, 10, 118], [0, 102, 10, 118]],
  [FACADE.VICT_SASH]: [[1, 24, 98, 20], [1, 24, 98, 20], [1, 26, 98, 20], [1, 24, 94, 20]],
  [FACADE.VICT_GRAND]: [[1, 28, 102, 20], [1, 28, 102, 20], [1, 16, 104, 20], [1, 28, 102, 20]],
};
