// Steelton's look and its own recipes' fields (docs/long-day-cities.md, "Steelton"). The journey reads
// this file, so it imports types only.
import type { CityLook } from "../styles.ts";

export const STE_LOOK: CityLook = {
  walls: { downtown: [0xd0d4d0, 0x9a5a3c, 0xa8c8dc, 0xc0bcb0], commercial: [0xe8e2cc, 0x9ccabc, 0x9a5a3c, 0xa8c8dc], residential: [0xe8e2cc, 0x9ab0bc, 0xd0b888, 0x9ccabc], industrial: [0x7f8f92, 0x9a5a3c, 0xa8b0a8, 0x5f7f88] },
  roofs: [0x4f565a, 0x7a4a38, 0x6f7a80], awnings: [0xe5aa32, 0xc8402f, 0x35505f],
};

// Each of Steelton's own recipe kinds with its fields in their order in a row (contents.ts FIELDS).
export const STE_FIELDS: Record<string, string[]> = {
  steFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  steCrane: ["h"],   // a tower crane's foot; its mast and turning jib rise to h m
};
// How many emblems its shops' signs have, and the colours of their boards.
export const STE_SIGNS = 12, STE_BOARDS = [0x35505f, 0xc8402f, 0xf0ead8, 0x3f8a72, 0xe5aa32, 0x5a3a30];
// The blocks whose docks and warehouses are left partly bare: a block's corner, 1 for a billboard on its roof, and each wall with a mural
// (0 faces +z, 1 +x, 2 -z and 3 -x in the block's frame). It is a list because a block drawn by the city's rules has no contents file to look in.
export const STE_BARE: [x: number, z: number, board: number, ...walls: number[]][] = [
  [-360, -660, 1], [-300, -660, 1], [-240, -300, 1], [540, -60, 1], [300, 0, 1],
  [-660, -420, 0, 2], [-660, -240, 0, 0], [-660, 660, 0, 1], [-600, -300, 1], [-600, -180, 0, 1], [-600, 360, 1], [-600, 420, 1], [-600, 660, 0, 2],
  [-540, -240, 1], [-480, -180, 0, 2], [-420, -480, 1], [-360, -720, 0, 0], [-360, 300, 1, 1], [-360, 420, 1], [-300, 60, 0, 3], [-300, 120, 0, 2],
  [-300, 180, 0, 0], [-240, -720, 0, 2], [-240, -660, 1], [-240, -120, 0, 3], [-240, 120, 1, 0], [-240, 420, 1, 1], [-180, -660, 0, 3],
  [-180, -60, 1], [-180, 0, 0, 3], [-180, 420, 1], [-120, -660, 0, 1], [-120, -240, 0, 1], [-120, -180, 1], [-120, -120, 1], [-120, 300, 1],
  [-120, 360, 1, 0], [-60, -660, 0, 2], [-60, -540, 1, 0], [-60, -300, 0, 2], [-60, -240, 1, 3], [-60, -180, 0, 1], [-60, -60, 0, 3],
  [-60, 120, 1, 3], [0, -720, 0, 3], [0, -660, 0, 2], [0, -480, 1], [0, -60, 0, 3], [0, 0, 0, 2], [0, 120, 0, 2], [0, 660, 0, 3], [60, -600, 1],
  [60, -540, 0, 2], [60, -480, 0, 2], [60, -360, 0, 0], [60, -180, 0, 1], [60, -60, 0, 1], [60, 540, 0, 1], [60, 600, 1, 1], [120, -540, 0, 2],
  [120, -420, 0, 0], [120, -300, 0, 2], [120, -180, 1], [120, -120, 1], [120, -60, 0, 0], [120, 600, 0, 2], [120, 660, 1], [180, -660, 0, 2],
  [180, -540, 0, 2], [180, -480, 0, 3], [180, -420, 0, 1], [180, -120, 0, 3], [180, -60, 0, 2], [180, 480, 1], [180, 540, 0, 2], [240, -480, 0, 3],
  [240, -420, 1], [240, 540, 1, 1], [240, 660, 1], [300, -600, 0, 0], [300, -480, 1], [300, 480, 0, 1], [300, 660, 0, 3], [360, -660, 0, 2],
  [360, -540, 1], [360, 180, 1], [420, -660, 1], [420, -540, 0, 2], [420, 540, 1, 2], [420, 600, 1, 0], [480, -540, 1, 3], [480, 120, 0, 1],
  [480, 420, 1, 3], [480, 660, 0, 0], [540, -660, 1], [540, -540, 0, 0], [540, -300, 1], [540, 420, 1, 1], [540, 600, 1, 2], [600, -660, 0, 3],
  [600, -540, 0, 1], [600, -480, 1, 1], [600, 480, 0, 3], [660, -600, 1],
];
