// Pleasantville's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// It is a 1950s town in candy colours: pastel houses, sheds in turquoise, butter and coral, chrome and
// red on its shops, and pink blossom among its round green trees for most of the year.
export const PLE_LOOK: CityLook = {
  walls: {
    residential: [0xf09ca6, 0x7fd0bb, 0xf6ecd2, 0x86bfe8, 0xf2cf5e, 0xf0a070],
    commercial: [0x2fa8a2, 0xf2e2bc, 0xe2604e, 0xf0c452, 0x7cc4d8, 0xee8f9c, 0xf2e2bc],
    downtown: [0xefdcae, 0xd2604e, 0x63b3ab, 0xe8a24e],
    industrial: [0x62b8b0, 0xefc66a, 0xe88d78],
  },
  gables: [0xb8403a, 0x2f7f86, 0x8a4a44, 0x4a6f9a], roofs: [0x8f9698, 0xb9b4a6],
  awnings: [0xd8322a, 0x1f9f9a, 0xe0559a, 0xf0a020],
  grass: 0x5cb040, pavers: 0xb6aa98,
  trees: {
    kinds: ["broad"], greens: [0x3f9a3a, 0xf28ab0, 0x5fae36],
    seasons: { spring: [0xf7a8c6, 0x79c24a, 0xfbd0de], autumn: [0xe0662a, 0xf0a82e, 0xc8402e] },
  },
  sky: 0x1a7fe0,
  weather: { clear: 1.4, cloudy: 1.4, fog: 0.5, overcast: 0.5 },
  street: { pole: 0x2c6f74, sidewalk: 0xbdb5a6, curb: 0xe2dccd },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "ple" and then a capital. `what` picks a giant thing (src_world/designs/dress/mainstreet-pleasantville.ts PLE_GIANTS).
export const PLE_FIELDS: Record<string, string[]> = {
  pleArt: ["what", "r", "y", "c", "bg"],    // a picture on a wall, r its radius and y its middle; `bg`: the oval behind it
  pleRoof: ["what", "y", "h", "turn"],      // a giant thing on a roof y up, h m tall; `turn`: it turns
  pleBunting: ["half"],                  // pennants across a street
  pleBlade: ["w", "c"],                  // a sign on a post at the back of the pavement
  pleVend: ["c"],                        // a drinks machine
  pleBooth: [],                          // a telephone box
  pleFence: ["n"],                       // n m of white picket fence
  pleCarport: ["c", "wall", "out"],             // a carport with a finned car in it
  pleFront: ["w", "p"],                  // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  pleDrive: [], pleTicket: [], pleDiner: [], pleStand: [], pleRocket: [],
};

// How many emblems its shops' signs have, and the colours of their boards.
export const PLE_SIGNS = 12, PLE_BOARDS = [0xd8322a, 0x1f9f9a, 0xe0559a, 0xf0b820, 0x3f78c0, 0xfff2d8];

// The town's tall signs: where, which giant thing (PLE_GIANTS), how tall it is and the height of its mast.
// One stands within 170 m of nearly every street the truck drives (tools/dress/mainstreet-pleasantville.ts
// clears their yards).
export const PLE_TALL: [x: number, z: number, what: number, h: number, mast: number][] = [
  [440, 28, 4, 15, 13], [478, -507, 1, 15, 13], [-209, 26, 5, 14, 13], [501, 251, 0, 20, 8], [-335, 629, 6, 13, 14],
  [124, 492, 2, 20, 7], [-369, -263, 0, 20, 8], [631, -615, 2, 20, 7], [251, -608, 4, 15, 13], [117, 207, 6, 13, 14], [-227, -439, 3, 15, 13],
];
// The town's water tower, a milkshake on legs.
export const PLE_TOWER: [number, number, number] = [-182, 436, 0];
// The ground its landmarks, tall signs and water tower stand on, where no building goes: x, z and radius.
export const PLE_YARDS: [number, number, number][] = [[333, 155, 17], [-83, 157, 13.5], [-171, 249, 10.5], [325, -143, 11], [PLE_TOWER[0], PLE_TOWER[1], 8], ...PLE_TALL.map(([x, z]): [number, number, number] => [x, z, 5])];
