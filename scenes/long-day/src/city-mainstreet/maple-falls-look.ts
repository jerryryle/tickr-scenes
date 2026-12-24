// Maple Falls' look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Rubble and carved boards downtown, plaster with painted borders up the hill, under roofs of bark brown, moss and slate.
export const MPF_LOOK: CityLook = {
  walls: { downtown: [0xa09a90, 0xc88a44, 0xf0e4c8], commercial: [0x8a3a2c, 0xa09a90, 0xe8cc98, 0x6a4a38], residential: [0x8a3a2c, 0xf0e4c8, 0xc88a44, 0x4f6a54], industrial: [0x8a8884, 0x6a4a38, 0x8a3a2c] },
  gables: [0x5a4a40, 0x7a4a38, 0x4f5a54], roofs: [0x5a4a40, 0x6a6460, 0x3f4448],
  awnings: [0xb82f24, 0x2f5a44, 0xe8b030],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "mpf" and then a capital.
export const MPF_FIELDS: Record<string, string[]> = {
  mpfFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is (0 a lookout tower, 1 a clock chalet, 2 an old mill),
// and the room each kind needs, in metres.
export const MPF_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [128, 0, 0, 0], [480, 400, 0, 0], [-536, 392, 0, 0],
  [-88, 368, 3.142, 1], [320, -104, -1.571, 1], [48, 40, 3.142, 1],
  [-116, 220, 0, 2], [-112, -88, -1.571, 2],
];
export const MPF_ROOM = [8, 7, 11];
// How many emblems its shops' signs have, and the colours of their boards.
export const MPF_SIGNS = 12, MPF_BOARDS = [0xb82f24, 0x2f5a44, 0xf0e4cc, 0xe8b030, 0x2f4f6a, 0x4a2a22];
