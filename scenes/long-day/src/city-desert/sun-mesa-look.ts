// Sun Mesa's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// It is a highway town of enamel and silver metal on dusty rose ground, under a deep evening-blue sky.
export const SMN_LOOK: CityLook = {
  walls: {
    residential: [0xf4ead0, 0x7cc4c4, 0xf2c14e, 0xe98a5a, 0xc8d4d8, 0xf0dcc0],
    commercial: [0xf6ecd4, 0x35a7a8, 0xf0b23c, 0xe2603a, 0xd0d8dc, 0x3f6fb0],
    downtown: [0xf4ead4, 0xd2d8da, 0x5fb4b4, 0xe8a24c, 0xe4d2b4],
    industrial: [0xc6ced2, 0xd8dcd8, 0x7fb0b8, 0xe0b070],
  },
  roofs: [0xd4d9da, 0xc2c9cc, 0xe2dccc], gables: [0xc4482c, 0x2f8f94, 0xb8c0c4],
  awnings: [0xe2452c, 0x1f9aa0, 0xf2b52a, 0x2f62b0],
  grass: 0xcf9a78, pavers: 0xdcc3a4, townGround: 0xd6a383,
  trees: { kinds: ["broad"], greens: [0x7f9a48, 0x93a850, 0x6f8c44] },
  sky: 0x1668d8, backdropColor: 0xb0506a, neon: 0.3, waterTanks: 0.04,
  weather: { overcast: 0.5, fog: 0.3 },
  street: { sidewalk: 0xd8c8b2, curb: 0xf2e8d4, pole: 0x1f8c92, path: 0xe2c49c, plaza: 0xe6cfae, parkGrass: 0xcf9a78, trunk: 0x7a5a40, concrete: 0xc8bca8 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "smn" and then a capital.
export const SMN_FIELDS: Record<string, string[]> = {
  smnTree: ["h", "v"],      // a Joshua tree (v 0) or a bed of yucca and stones (1)
  smnFigure: ["v", "h"],    // a roadside figure h m tall on its plinth: which of SMN_FIGURES (src_world/designs/dress/desert-sun-mesa.ts)
  smnSpin: ["h", "c"],      // the pole of a turning atom (its atom is a mover)
  smnFront: ["w", "p"],     // what hangs on a building of w m of front (src_world/designs/dress/desert-sun-mesa.ts SMN_HUNG): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};

// The words that its neon says, by the number a sign keeps.
export const SMN_WORDS = ["CASINO", "MOTEL", "EATS", "BOWL", "LUCKY", "STARS", "ROCKET", "PIES", "CAFE", "TIRES", "GAS", "HATS", "BOOTS", "RECORDS", "BAIT", "TACOS", "DONUTS", "SODA", "MOVIES", "ROOMS", "SOLAR", "BOOKS", "TOYS", "LAMPS", "DINER", "BANK", "SHOW", "SPURS", "ORBIT", "GARAGE"];
