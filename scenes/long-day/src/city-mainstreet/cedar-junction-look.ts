// Cedar Junction's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Peeled logs, cedar and railway paint under shake roofs, with field stone at their feet and firs all round.
export const CDJ_LOOK: CityLook = {
  walls: { downtown: [0xa8482f, 0xb8804c, 0x9a9488, 0xa04a38], commercial: [0xd8a848, 0x4f7a5c, 0xb8804c, 0xa8482f, 0x5a7a90], residential: [0xb8804c, 0x8a5a3a, 0xe8dcb8, 0x4f7a5c], industrial: [0xa8482f, 0x8a5a3a, 0x9a9488] },
  gables: [0x6a4a38, 0x5a5048, 0x4f5f50], roofs: [0x5a5048, 0x6a4a38, 0x4a5058],
  awnings: [0x2f6a5a, 0xc8402f, 0xe0a83a, 0xf0e6cc],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "cdj" and then a capital.
export const CDJ_FIELDS: Record<string, string[]> = {
  cdjFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is (0 a water tower, 1 a fire lookout, 2 the old engine
// in its shelter), and the room each kind needs, in metres.
export const CDJ_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [-80, -40, 0, 0], [112, -40, 0, 0], [-456, 136, 1.571, 0], [440, -168, -1.571, 0], [-536, -328, 0, 0],
  [-168, -408, 0, 1], [64, 360, 0, 1],
  [-24, 48, 0, 2], [-344, -176, 1.571, 2],
];
export const CDJ_ROOM = [7, 8, 12];
// How many emblems its shops' signs have, and the colours of their boards.
export const CDJ_SIGNS = 12, CDJ_BOARDS = [0x2f6a5a, 0xc8402f, 0xf0e6cc, 0x2f4f7a, 0xe0a83a, 0x3a3028];
