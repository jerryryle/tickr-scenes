// Brickport's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Every wall is clay from one of four yards: rose, buff, plum and cream. The river's green is the only other colour.
export const BKP_LOOK: CityLook = {
  walls: {
    downtown: [0xb8604a, 0xd0a870, 0x7a3f42, 0xe0cba0],
    commercial: [0xb8604a, 0xc88058, 0x8f5648, 0xd8b880],
    residential: [0xb8604a, 0xd0a870, 0xa04a34, 0xe0cba0, 0x8a4a50],
    industrial: [0xa85a44, 0xc09060, 0x7f4a48],
  },
  gables: [0x6a3a34, 0x4a4f55, 0x8a4a38], roofs: [0x8a4a3a, 0x5a5f66, 0x4f565c],
  awnings: [0x2f6f62, 0xe8d8b8, 0x8a2f34],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "bkp" and then a capital.
export const BKP_FIELDS: Record<string, string[]> = {
  bkpFront: ["w", "p"],     // what hangs on a building of w m of front (src_world/designs/dress/brick-brickport.ts): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is (src_world/designs/dress/brick-brickport.ts BKP_MARK), and the room each kind needs, in metres.
export const BKP_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [-360, 272, 0, 0], [672, 320, 0, 0],      // bottle ovens
  [456, -248, 0, 1], [-440, -272, 0, 1],                        // water towers
  [272, 272, 0, 2],                                            // the brick exchange's clock
];
export const BKP_ROOM = [9, 7, 12];
// How many emblems its shops' signs have, and the colours of their plaques.
export const BKP_SIGNS = 12, BKP_BOARDS = [0x2f5f58, 0x7a2f34, 0xe0cfa8, 0x2f4a6a, 0xc89038, 0x3a3034];
