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
  trees: { kinds: ["conifer", "conifer", "broad"], greens: [0x4a7862, 0x55846a, 0x628e70] },
  grass: 0xa09c58, pavers: 0xbcb29c,
  sky: 0x7f97a8, backdropColor: 0x6f8088,
  weather: { fog: 2.5, overcast: 1.5, rain: 1.5, clear: 0.8 },
  street: { path: 0xdcd2ba, curb: 0xdedace, sidewalk: 0xb4b0a4, trunk: 0x7c7468 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "gry" and then a capital.
export const GRY_FIELDS: Record<string, string[]> = {
  gryWall: ["w", "top", "use", "pics", "v"],   // one wall: its width and height, what it is the wall of (the drawer says), and [u, kind, ground, size, height] of each picture
  gryHang: ["kind", "c", "v"],                 // a round sign hung out from a wall
  gryRoof: ["w", "f", "y"],                       // a painted sign on a roof's front edge, w m wide, and its frame
  gryDock: ["L", "v", "top"],                  // a dock's doors, platform and yard
  gryStack: ["h", "y"],                           // a smokehouse's stack on a roof
  gryBoat: ["len", "v"],                       // a boat on props
  gryRack: ["v"],                              // nets drying on a rack
  gryPots: ["n", "v"],                         // lobster pots in a stack, n across
  gryBuoy: ["v"],                              // a harbour buoy's foot: the buoy rocks on it (movers)
  gryVane: ["h", "v", "y"],                       // a weathervane's pole: its copper fish turns (movers)
  gryShoal: ["n", "v"],                        // a shoal of fish painted on the pavement
  gryArch: ["half"],                           // a whale's ribs over a street
  gryDory: ["half", "v"],                      // a rowing boat slung over a street
  gryLine: ["half", "v"],                      // great painted fish pegged on a line over a street
  gryFloats: ["half", "v"],                    // glass floats on a string over a street
};
