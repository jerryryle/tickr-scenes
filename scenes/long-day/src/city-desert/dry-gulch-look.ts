// Dry Gulch's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// The land is golden dust, the timber is silver-grey and the iron is rust. The trees are cottonwoods, which turn
// gold in autumn, and dusty mesquites.
export const DGU_LOOK: CityLook = {
  walls: {
    downtown: [0xa85c40, 0xc88a5c, 0x8f4a38, 0xd8b080],
    commercial: [0xa85c40, 0xc9a06a, 0x8a9a88, 0xd9c49a, 0x7f4a38],
    residential: [0xb8a88c, 0xd8c49c, 0x8fa098, 0xc49a64, 0xa8785a],
    industrial: [0x9a5a3a, 0x8a8f8c, 0xa87850],
  },
  gables: [0x8a4a30, 0x7a7f7c, 0x6a5a48], roofs: [0x9a8a70, 0x8a7a68, 0xa08a6c],
  awnings: [0x8a3a2a, 0x2f5f5c, 0xd8a840, 0xe8dcc0],
  grass: 0xc2a066, pavers: 0xb09470, rock: 0xa85a3a, townGround: 0xb8935c,
  trees: { kinds: ["broad"], greens: [0x7f9a4e, 0x93a65a, 0x6f8a56], size: 0.95,
    seasons: { spring: [0x8fb054, 0x9cb868, 0x7a9a5c], autumn: [0xf0b428, 0xe0982a, 0x9a9a50], winter: [0x9a8a68, 0x8a8058, 0x7a8458] } },
  street: { sidewalk: 0xb89a74, curb: 0xd0b48c, pole: 0x4a3a2e, path: 0xa88a62, trunk: 0x7a6450 },
  glow: (h) => h > 12 ? Math.min(0.8, Math.max(0, (h - 18) / 2)) : 0,
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "dgu" and then a capital.
export const DGU_FIELDS: Record<string, string[]> = {
  dguFront: ["w", "p"],     // what hangs on a building of w m of front (src_world/designs/dress/desert-dry-gulch.ts DGU_HUNG): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// Where its landmarks stand: x, z, how each is turned, and which it is (src_world/designs/dress/desert-dry-gulch.ts DGU_MARK).
export const DGU_MARKS: [x: number, z: number, rot: number, kind: number][] = [
  [456, -200, Math.PI, 0], [96, -400, Math.PI / 2, 0], [-368, 232, 0, 0],         // headframes: two on the mesa's rim, one in the west
  [344, -200, Math.PI, 2], [128, 232, 0, 2],                                      // mills
  [528, -312, 0, 1], [456, 168, 0, 1], [-208, -392, 0, 1],                        // water towers
];
// How far from its middle each kind of landmark needs the ground clear, in metres.
export const DGU_ROOM = [10, 5.6, 15];
// How many emblems its shops' signs have (src_world/designs/dress/desert-dry-gulch.ts DGU_EMBLEMS), and the colours of their boards.
export const DGU_SIGNS = 12, DGU_BOARDS = [0x7a2f24, 0x2f4f4a, 0x3a3028, 0xc4aa7a, 0x33506a, 0xa8762c];
