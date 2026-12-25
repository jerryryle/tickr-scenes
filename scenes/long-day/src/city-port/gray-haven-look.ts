// Gray Haven's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// The town is silver cedar and white paint, so that its oxide red sheds and its painted pictures stand out.
export const GRY_LOOK: CityLook = {
  walls: {
    residential: [0xa9aaa2, 0x9aa19e, 0xc4c1b4, 0x8c9694, 0xe2e0d6],
    commercial: [0x9ea39c, 0xa0483a, 0x5a8890, 0xe2e0d6, 0x989184],
    downtown: [0x9aa4a6, 0x808c90, 0xb4b7b0, 0xcac4b2, 0x6f7f86],
    industrial: [0x98a09c, 0xa0483a, 0x5f848e, 0xbcbdb4, 0xac5440],
  },
  roofs: [0x5f676a, 0x525a5e], gables: [0x566064, 0x4c565a, 0x636a6a],
  awnings: [0xf0e8d8, 0xe8702c, 0x3f8a96],
  // (No `kinds`, though they are the port's own: a look that lists them has every tree's kind drawn afresh.)
  trees: { greens: [0x4a7862, 0x55846a, 0x628e70], seasons: { spring: [0x4f8066, 0x5c8f70, 0x70a078], autumn: [0x4a7460, 0x557f64, 0x6c8a62], winter: [0x486e5e, 0x527866, 0x5f826c] } },
  grass: 0xa09c58, pavers: 0xbcb29c,
  sky: 0x7f97a8, backdropColor: 0x6f8088,
  weather: { fog: 2.5, overcast: 1.5, rain: 1.5, clear: 0.8 },
  street: { path: 0xdcd2ba, curb: 0xdedace, sidewalk: 0xb4b0a4, trunk: 0x7c7468 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "gry" and then a capital.
export const GRY_FIELDS: Record<string, string[]> = {
  gryWall: ["pics"],                          // [u, kind, ground, size, height] of each picture on one wall
  gryDock: ["L", "v"],                         // a picture on one of a dock's doors
  gryStack: ["h", "y"],                           // a smokehouse's stack on a roof
  gryBoat: ["len", "v"],                       // a boat on props
  gryRack: ["v"],                              // nets drying on a rack
  gryPots: ["n", "v"],                         // lobster pots in a stack, n across
  gryBuoy: ["v"],                              // a harbour buoy's foot: the buoy rocks on it (movers)
  gryShoal: ["n", "v"],                        // a shoal of fish painted on the pavement
  gryArch: ["half"],                           // a whale's ribs over a street
  gryDory: ["half", "v"],                      // a rowing boat slung over a street
  gryLine: ["half", "v", "low"],                   // great painted fish pegged on a line over a street
  gryFloats: ["half", "v", "low"],                  // glass floats on a string over a street
  gryFront: ["w", "p"],                        // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// How many emblems its shops' signs have, and the colours of their boards.
export const GRY_SIGNS = 12, GRY_BOARDS = [0xa0483a, 0xf0e8d8, 0x3f5f70, 0x5a8890, 0xe8702c, 0x3a4246];
