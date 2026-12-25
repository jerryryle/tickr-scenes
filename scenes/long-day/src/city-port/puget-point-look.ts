// Puget Point's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

export const PUG_LOOK: CityLook = {
  walls: {
    residential: [0xc8843f, 0xd69a52, 0xa4683a, 0xe0b06c, 0x86a070],
    commercial: [0xb07a48, 0xc8623a, 0x56907a, 0xdcb47a, 0x9c7a56],
    downtown: [0x9aa89a, 0x7f9484, 0xb4baa8, 0xccb086, 0x71887a],
    industrial: [0x96a08e, 0xbc6038, 0x56907a, 0xc8b48a, 0xcc6640],
  },
  roofs: [0x6f9150, 0x5f7a50], gables: [0x6f9450, 0x5c8048, 0x7c9c5c],
  awnings: [0x3c7a4c, 0xb03c2c, 0xd8a448],
  trees: { kinds: ["conifer", "conifer", "broad"], greens: [0x3a8454, 0x46955e, 0x56a668] },
  grass: 0x5a9248, pavers: 0xb0a690,
  sky: 0x5fa9c4, backdropColor: 0x4a8468,
  weather: { rain: 1.3, fog: 2 },
  glow: (h) => Math.min(1, Math.max(0, (h - 17.5) / 1.8)),   // (its pictures and lanterns are lit by 19.3)
  street: { trunk: 0x8a5a38, path: 0xd8b884, curb: 0xd8ccb4, sidewalk: 0xb8ab94 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "pug" and then a capital.
export const PUG_FIELDS: Record<string, string[]> = {
  pugFir: ["h", "w", "g", "y", "o", "pit"],        // its height, crown's radius, green, foot's height, and what it carries: 1 a lantern, 2 a spiral of lights, 3 a tree house; 4 is a young fir
  pugGate: ["half", "top"],                 // a log gateway across a street, and what stands on it
  pugBridge: ["half"],                      // two tree houses with a rope bridge across the street
  pugFlume: ["half"],                      // a log flume over a street
  pugArt: ["f", "w", "y"],                  // a picture of the painted sheet, its width and its middle's height, on a wall or a shut door
  pugFeet: [],                              // the feet of the Great Gate, on the pavements
  pugCarving: ["kind", "size"],             // a chainsaw carving on a stump, and its size
  pugGreat: ["kind"],                     // a great carving past the end of a street: 0 a bear, 1 an owl, 2 a salmon
  pugHut: ["c"],                            // a small fire lookout on legs
  pugLogs: ["n", "rows", "deep"],           // a log deck, its cut ends to the street
  pugFront: ["w", "p"],                     // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// The signs of a pugFront: how many emblems there are, and the boards' paints. A sign's v is its emblem and PUG_SIGNS times its paint.
export const PUG_SIGNS = 12, PUG_BOARDS = [0x3c7a4c, 0xd8a448, 0xb03c2c, 0x5a4030, 0xe8d8b0, 0x2f5a5a];
// Where its fire lookout and its four burners stand: x and z.
export const PUG_TOWERS: [x: number, z: number][] = [[460, -75], [529, 92], [304, 563], [587, -588], [-127, 577]];
