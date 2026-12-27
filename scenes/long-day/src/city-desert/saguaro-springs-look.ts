// Saguaro Springs's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

const SAG_EARTH = [0xe8b070, 0xf4ead8, 0xf0c48c, 0xeaa488, 0xf6dcb4];
export const SAG_LOOK: CityLook = {
  walls: { downtown: SAG_EARTH, commercial: [0xf0ba78, 0xf4ead8, 0xeaa080, 0xf0cc98, 0xf4ead8, 0xe0a468], residential: [0xf0c890, 0xeaa488, 0xf4ead8, 0xe8b478, 0xf4ead8], industrial: [0xecb878, 0xe8a284, 0xf2ddb8] },
  roofs: [0xc9a67c, 0xd6b68c, 0xb98e66], gables: [0xb0583a, 0xc06a40],
  trees: { kinds: ["broad"], greens: [0x9aae4a, 0x8aa23e, 0xaebb55], seasons: { spring: [0xe8c832, 0xf0d440, 0xb8bc48] } },
  grass: 0xdcb98a, pavers: 0xc9835c, townGround: 0xd9b487,
  street: { sidewalk: 0xd2ab82, curb: 0xe6cfa8, path: 0xb9694a, plaza: 0xcf9268, parkGrass: 0xdcb98a, trunk: 0x7c8a3a, pole: 0x4a3020, water: 0x35c4ba },
  sky: 0x0f62cc, backdropColor: 0x6f7fa8, upperTiles: [1], towerTiles: [1], neon: 0.06, waterTanks: 0,
  weather: { overcast: 0.5, fog: 0.3 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "sag" and then a capital.
export const SAG_FIELDS: Record<string, string[]> = {
  sagPlant: ["v", "h", "y", "pit"],
  sagWhirl: ["h", "c", "pit"],
  sagPots: ["c"],
  sagWall: ["len", "gate"],
  sagSpring: ["r", "steam"],
  sagBed: ["r", "c"],
  sagFront: ["w", "p"],           // what hangs on a building of w m of front (src_world/designs/dress/desert-saguaro-springs.ts SAG_HUNG): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  sagPump: [],
  sagOlla: [],
  sagMission: ["y"],
  sagSun: ["y"], sagStair: ["side"], sagPicture: ["c", "w", "y"],
};

// The width over the height of each picture a wall may have (src_world/designs/dress/desert-saguaro-springs.ts SAG_WALLS), the last four the shops' signs.
export const SAG_ASPECT = [62 / 33, 62 / 33, 62 / 33, 62 / 33, 62 / 33, 62 / 33, 50 / 46, 1, 127 / 16, 127 / 16, 127 / 16, 127 / 16];
