// Twin Peaks Bay's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// Corrugated iron in ships' paint, glazed tile and plaster, climbing two peaks over the bay.
export const TPK_LOOK: CityLook = {
  walls: { downtown: [0xf0ead8, 0xe8c890, 0x9fc4c0], commercial: [0xd8a030, 0x3f8f9a, 0xf0e4cc, 0xc8503a], residential: [0xd8a030, 0x3f8f9a, 0xe8c8a0, 0xc8503a], industrial: [0xb8643a, 0x4a7f7a, 0xb8b4aa] },
  gables: [0xa8483a, 0x5a6a70, 0x7f8a84], roofs: [0x6a7a80, 0x8a5a48, 0x7f8a84],
  awnings: [0xe8b030, 0x2f7f9a, 0xc83a4a],
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "tpk" and then a capital.
export const TPK_FIELDS: Record<string, string[]> = {
  tpkFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is, and the room each kind needs, in metres.
export const TPK_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [280, -8, 0, 2], [-376, -48, 0, 0], [64, 416, 0, 1], [504, -136, 0, 0], [400, -328, 0, 1],
];
export const TPK_ROOM = [7, 7, 9];
// How many emblems its shops' signs have, and the colours of their boards.
export const TPK_SIGNS = 12, TPK_BOARDS = [0x1f4a6a, 0xc83a4a, 0xf0ead8, 0x3f9a6a, 0xe8b030, 0x6a4a9a];
