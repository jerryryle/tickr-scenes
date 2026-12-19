// Saguaro Springs's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

const SAG_EARTH = [0xd09a66, 0xbf8552, 0xe0b885, 0xb0734a, 0xe8cda2];
export const SAG_LOOK: CityLook = {
  walls: { downtown: SAG_EARTH, commercial: [0xd8a26a, 0xc98552, 0xe6c290, 0xb5744a, 0xf4ead8, 0xcf9460], residential: [0xe2bb88, 0xc98e5c, 0xf4ead8, 0xd6a272, 0xb97c50], industrial: [0xd2a070, 0xbe8558, 0xe0bd8c] },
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
  sagSpring: ["r", "steps", "steam"],
  sagBed: ["r", "c"],
  sagDome: ["y", "r"],
  sagBells: ["y"],
  sagDoor: ["wall", "half", "h", "cuts"], sagPump: [],
  sagOven: [],
  sagOlla: [],
  sagMission: ["y"],
};
