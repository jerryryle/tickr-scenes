// Elm Grove's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// A college town: red brick and pale stone under slate roofs, brick pavements, tall elms that turn gold
// in autumn, and the college's maroon and gold.
export const ELM_LOOK: CityLook = {
  walls: {
    downtown: [0x9c4430, 0xb5553c, 0x873829, 0xd8cdb4],
    commercial: [0xa8482f, 0xd8cdb4, 0x8c3b2a, 0xb85a3e, 0x9a4a38, 0x7a3326, 0xc9b48e],
    residential: [0xf0e8d4, 0xa04a34, 0xffffff, 0x7d9078, 0xb55a40, 0xd9c08a],
    industrial: [0x9a4a38, 0xa89a82, 0x7d3a2c],
  },
  roofs: [0x5a6470, 0x6b6a66], gables: [0x4a5868, 0x3c4a5a, 0x5a5654, 0x56687a],
  awnings: [0x8c1f30, 0xe3b23c, 0x1f5a44, 0xf0ead8],
  trees: {
    kinds: ["broad"], greens: [0x4a9c32, 0x5fae3c, 0x76be48], size: 1.12,
    seasons: { autumn: [0xe8a81c, 0xe08a1a, 0xd2b432, 0xf0bc2c], spring: [0x86cc46, 0xa2da58, 0xf4b4cc, 0x74c040] },
  },
  grass: 0x4f9e3a, pavers: 0xb0684e, sky: 0x1f66c8, backdropColor: 0x4b7a45,
  waterTanks: 0, neon: 0.1,
  street: { sidewalk: 0xa85f48, curb: 0xe0d6c0, plaza: 0xc08a6c, path: 0xd8c49a, pole: 0x1f3f34, trunk: 0x7d654c },
  weather: { clear: 1.2, snow: 1.3 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "elm" and then a capital.
export const ELM_FIELDS: Record<string, string[]> = {
  elmTree: ["n", "out", "h", "g", "lit"],       // a street elm, on its street's frame: the centre line's offset, the crown's reach to the house side, its height, its green, and whether lanterns hang in it
  elmOwl: ["c", "size"],                         // a painted owl on a plinth, and how many times the usual size
  elmString: ["half", "kind"],                   // pennants or lamps across a street
  elmRack: ["n"],                                // a rack of bicycles
  elmKiosk: [],                                  // a poster column
  elmWall: ["c", "p"],                           // what hangs on a street wall: the colour of its bays, and each bay's place and kind
  elmPave: ["c"],                                // a star in the pavement, gold on maroon or the other way
  elmDock: ["L"],                                // the posters, banners and lanterns of a dock (its layout)
  elmPost: [], elmBed: ["r"],   // a campus lamp, a flower bed
  elmGate: [],                                   // a brick gate pier
  elmFront: ["w", "p"],     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// How many emblems its shops' signs have, and the colours of their boards.
export const ELM_SIGNS = 12, ELM_BOARDS = [0x8c1f30, 0x1f5a44, 0xf0ead8, 0x2f4468, 0xe3b23c, 0x3a2a24];
// Its towers: x, z, the way each faces and its kind.
export const ELM_TOWERS: [number, number, number, number][] = [
  [280, -520, 0.17, 0], [134.2, -77.2, 1.46, 1], [149.3, -696.4, 0, 2], [195.8, -486.1, 1.47, 0], [503.8, -613.1, 1.52, 1], [-359.8, -404.1, -1.53, 2], [-13.3, 361.6, 2.42, 0], [-192, -488, -1.65, 1], [271.2, -203.1, 1.21, 2], [-157.4, -187.9, 1.39, 0],
];
