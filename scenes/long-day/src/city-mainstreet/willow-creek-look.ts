// Willow Creek's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// A mill town on a creek: white and sage boards under cedar shingles, yellow-green willows that turn gold
// in autumn, timber-brown posts, and mist in the early morning.
export const WIL_LOOK: CityLook = {
  walls: {
    downtown: [0xe6dcc4, 0xa8553f, 0xc9b593, 0x8c9a94],
    commercial: [0xf0eadb, 0x8fa58c, 0x7d93a0, 0xb89b74, 0x9c3f33, 0xe8e2d2, 0x6f9490],
    residential: [0xf3f1e8, 0xc3c9c4, 0x9fb59a, 0xb4c8cf, 0x9c3f33, 0xe9dfc4],
    industrial: [0x8f9c94, 0xa08a6c, 0x9c3f33],
  },
  roofs: [0x7b6f60, 0x6e6254], gables: [0x8a6a4a, 0x6e6254, 0x7d7464, 0x55605c],
  awnings: [0x3f8f8a, 0xe8b83c, 0x6f9a3c, 0xc8503a],
  trees: {
    kinds: ["broad"], greens: [0x9cc43e, 0xb0d24c, 0x86b03a, 0x4d8c3c],
    seasons: { autumn: [0xe0b838, 0xeaa52c, 0xd2a83a, 0xc8702e], spring: [0xb8dc52, 0xa2d24a, 0xd0e66a, 0xf2b8cc] },
  },
  grass: 0x5fa544, pavers: 0xb8a684, sky: 0x2f7fd0, backdropColor: 0x5f8f4e,
  waterTanks: 0, neon: 0.1,
  street: { sidewalk: 0xbcb096, curb: 0xe0d8c4, plaza: 0xc4b492, path: 0xd8c79a, pole: 0x6a4a30, trunk: 0x7a5f44 },
  weather: { fog: 2, cloudy: 1.2 },
  mist: (hour) => (hour < 5 ? 0 : hour < 8 ? 0.22 : hour < 9.5 ? 0.22 * (9.5 - hour) / 1.5 : 0),
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "wil" and then a capital. Heights (`y`, `ya`, `yb`) are over the ground at its frame.
export const WIL_FIELDS: Record<string, string[]> = {
  wilTree: ["n", "out", "r", "h", "g", "lit"],       // a street willow, on its street's frame: the trunk's offset from the centre line, the crown's reach to the house side and along the street, its height, its green, and whether lanterns hang in it
  wilWillow: ["r", "h", "g", "lit"],                 // a willow on a bank or a lawn
  wilEdge: ["len", "w0", "w1", "y", "side"],         // both edges of a stretch of the creek, or with `side` one shore: its half widths at either end and its water's height
  wilFoot: ["a", "b", "ya", "yb"],                   // a footbridge across the creek, from a to b along x
  wilPost: ["c"],                                    // a lantern on a crook beside the water
  wilRail: ["a0", "a1", "half", "stone"],            // a road bridge's two sides
  wilCover: ["len", "half", "c"],                    // a covered bridge over a street
  wilBoat: ["c"],                                    // a rowing boat full of flowers
  wilString: ["half"],                       // lanterns or pennants across a street
  wilMill: [],                                       // the mill beside the weir
  wilGreat: ["size", "i", "duck"],                   // a great willow hung with lanterns, or with `duck` a great duck
  wilGate: ["half", "y"],                            // the duck derby's arch over the creek
  wilJetty: ["y", "c"],                              // a jetty with an angler and a moored boat
  wilPicnic: ["c"], wilBed: ["r", "c"], wilTent: ["c"],   // a parasol and a blanket, a drift of flowers, a striped stall
  wilFront: ["w", "p"],                              // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  wilDock: ["L"],                                    // the painted door and the lanterns of a dock (its layout)
};
// How many emblems its shops' signs have, and the colours of their boards.
export const WIL_SIGNS = 12, WIL_BOARDS = [0x3f8f8a, 0xe8b83c, 0x6f9a3c, 0xc8503a, 0xd890a0, 0x6a7fb0];
