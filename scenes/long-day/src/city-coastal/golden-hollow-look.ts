// Golden Hollow's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

export const GOL_LOOK: CityLook = {
  walls: {
    downtown: [0xdcc9a4, 0xc7a27a, 0xb89b7c, 0xe6d8b8, 0xa8805c],
    commercial: [0xd8a860, 0xc47f4f, 0xe9cf95, 0xa8623c, 0xd9b068, 0xbd7450],
    residential: [0xf0dfb8, 0xe3c07e, 0xd9a27c, 0xc98550, 0xf5ead0, 0xb7b58a, 0xe8c08a],
    industrial: [0x9c4a32, 0xd9c7a0, 0xa98a62],
  },
  roofs: [0xb5623c, 0x8f4f36, 0x7a6a55], gables: [0xa8522f, 0x8a5a3e, 0x9c4a32, 0x7d4a32],
  awnings: [0x7b2d4b, 0xe0a83a, 0x6f7f3a, 0xf0e2c0],
  trees: { greens: [0x6f8a3a, 0x8a9660, 0x5c7a3c], seasons: { spring: [0x8fb84a, 0xa0b860, 0x74a043], autumn: [0xd2791e, 0xe0a020, 0xb8421e], winter: [0x7a8450, 0x8a8c60, 0x66744a] } },
  grass: 0xc9a94e, pavers: 0xc9b48a, townGround: 0xc4a654,
  neon: 0.04, waterTanks: 0, fireEscapes: false,
  backdropColor: 0xc2a35a, sky: 0x3f8fd8,
  weather: { fog: 0.35, clear: 1.4 },
  street: { sidewalk: 0xc4b392, curb: 0xe0d4b4, plaza: 0xd0b98c, path: 0xdcc28e, parkGrass: 0xb9a64a, pole: 0x3a3430 },
};

// How many emblems its shops' signs have, and the colours of their boards.
export const GOL_SIGNS = 12, GOL_BOARDS = [0x7b2d4b, 0x4a5a3a, 0xf0e2c0, 0xc0502a, 0x2f6f78, 0xe0a83a];

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "gol" and then a capital.
export const GOL_FIELDS: Record<string, string[]> = {
  golFront: ["w", "p"],   // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  golCypress: ["x", "z", "h", "pit"],
  golFruit: ["x", "z", "h", "pit"],
  golGarland: ["half", "c"],
  golBarrel: ["c"],
  golPump: [],
  golCrates: ["n", "kerb"],
  golStall: ["c"],
  golRow: ["len"],
  golVines: ["n", "len", "gap"],
};
