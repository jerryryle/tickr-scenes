// Ferryport's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// White and cream above navy, signal red and sea green, under slate.
export const FYP_LOOK: CityLook = {
  walls: { downtown: [0xf6f4ec, 0xc8c4b4, 0x3f7a94], commercial: [0xf6f4ec, 0xf0e2c0, 0x5f7484, 0xc8503c], residential: [0xf6f4ec, 0x3f7a94, 0xf0b8a0, 0xe8c060], industrial: [0xf6f4ec, 0xd2d0c6, 0x4a5a6a] },
  gables: [0x4f5f70, 0x9a5a44, 0x5f7f88], roofs: [0x5a6470, 0x4f5f70, 0xd0d4d0],
  awnings: [0x1f4f7a, 0xd23a2c, 0xf6f4ec, 0x1f8a80],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "fyp" and then a capital.
export const FYP_FIELDS: Record<string, string[]> = {
  fypFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand (the two lights lie one behind the other on the way in from the sea): x, z, how each is turned, and which it is (0 the harbour light, 1 the signal mast, 2 the
// retired ferry), and the room each kind needs, in metres.
export const FYP_MARKS: [x: number, z: number, rot: number, kind: number][] = [[-192, -272, 0, 0], [-192, 392, 0, 0], [232, -272, 0.5, 1], [-488, 288, 0.3, 1], [392, 352, 0, 1], [528, 96, 1.2, 1], [-448, -392, 0.8, 1], [96, 392, 0, 2]];
export const FYP_ROOM = [7, 6, 14];
// How many emblems its shops' signs have, and the colours of their boards.
export const FYP_SIGNS = 12, FYP_BOARDS = [0x1f4f7a, 0xf6f4ec, 0xd23a2c, 0x1f8a80, 0xf0c030, 0x24303a];
