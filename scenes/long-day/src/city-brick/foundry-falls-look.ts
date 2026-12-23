// Foundry Falls's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Pale walls and charcoal steel, with furnace orange as the one bright colour.
export const FFL_LOOK: CityLook = {
  walls: { downtown: [0xe4dcc8, 0xc8a878, 0x8f8a84, 0xc8bca4], commercial: [0xe4dcc8, 0xc8a878, 0x9a6450, 0xb8c4c0], residential: [0xe8e0cc, 0xc8a878, 0x9aaaa4, 0xb88a64], industrial: [0xd8ccb0, 0xc0a47c, 0x7f8a8c, 0xe0d8c4] },
  gables: [0x4a5058, 0x565c60, 0x6a5f58], roofs: [0x4a5058, 0x7a7f80, 0x5a6468],
  awnings: [0xd8622c, 0x2f4a54, 0xe8dcc4],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "ffl" and then a capital.
export const FFL_FIELDS: Record<string, string[]> = {
  fflFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is, and the room each kind needs, in metres.
export const FFL_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [280, -528, 0, 0], [-440, 280, 0, 0],                         // blast furnaces
  [280, -272, 0, 1], [-560, 40, 0, 1], [192, 464, 0, 1],      // water towers like lanterns
  [96, 32, 0, 2], [-200, 512, 0, 2],                           // bell towers
];
export const FFL_ROOM = [14, 7, 7];
// How many emblems its shops' signs have, and the colours of their boards.
export const FFL_SIGNS = 12, FFL_BOARDS = [0x3a4248, 0xd8622c, 0xe8dcc4, 0x2f5f7a, 0x7a3a30, 0x4a5f3a];
// The blocks whose works are left partly bare: a block's corner, 1 for a billboard on its roof, and the middle of each wall with a mural, by the block's
// frame. It is a list because a block drawn by the city's rules has no contents file to look in. tools/dress/brick-foundry-falls.ts checks it.
export const FFL_BARE: [x: number, z: number, board: number, ...walls: [number, number][]][] = [
  [-240, 300, 1], [-120, -300, 1], [-120, -60, 1], [-120, 120, 1], [-60, -120, 1, [57.5, 50]], [-60, 0, 1, [57.5, 28]], [-60, 60, 0, [57.5, 39]],
  [-60, 240, 1], [60, -60, 1, [20.5, 46.17]], [60, 60, 0, [20.5, 28], [57.5, 28]], [60, 120, 0, [20.5, 39]],
];
