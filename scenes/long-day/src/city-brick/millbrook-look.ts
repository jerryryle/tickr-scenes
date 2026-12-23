// Millbrook's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Granite below and painted clapboard above, white round the green and in every colour further down the hill.
export const MBK_LOOK: CityLook = {
  walls: { downtown: [0xb0aca4, 0xf0ebdc, 0x9a4f3e], commercial: [0xf0ebdc, 0xb0aca4, 0x9a4f3e, 0xd8c890], residential: [0xf0ebdc, 0xa8452f, 0xd8c890, 0x8fa8b8], industrial: [0xb0aca4, 0x9a9a98, 0xa8452f] },
  gables: [0x4a5560, 0x5a5358, 0x6a6258], roofs: [0x5a5a58, 0x4a5560, 0x6f7a72],
  awnings: [0x2f4a3c, 0x7a2f2c, 0xe8e0cc],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "mbk" and then a capital.
export const MBK_FIELDS: Record<string, string[]> = {
  mbkFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is, and the room each kind needs, in metres.
export const MBK_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [113, 156, 0, 0], [448, -560, 0, 0],                         // steeples
  [312, -88, 0, 1], [-104, 288, 0, 1],                         // water towers
  [-488, 56, 0, 2],                                            // the great mill
];
export const MBK_ROOM = [7, 8, 13];
// How many emblems its shops' signs have, and the colours of their boards.
export const MBK_SIGNS = 12, MBK_BOARDS = [0x2f4a3c, 0x7a2f2c, 0xf0ebdc, 0x2f4468, 0x3a3034, 0xb8903c];
