// North Harbor's look and its own recipes' fields (docs/long-day-cities.md, "North Harbor"): a pale, bright
// container port whose houses are painted like its boxes. The journey reads this file, so it imports
// nothing that draws.
import type { CityLook } from "../styles.ts";

export const NOR_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0xaebac4, 0x8fa0ae, 0xc4ccd2, 0xd8dcdc, 0x6f8496],
    commercial: [0x2f7f9f, 0xb8402c, 0x2a5a8a, 0xe4e6e4, 0xd08a28],
    residential: [0xc8452e, 0x1f6fb2, 0xeceff0, 0x2e8b57, 0xe0a020],
    industrial: [0xb4bcc2, 0xc8452e, 0x2a5f98, 0xdfe3e4, 0xe0a020],
  },
  roofs: [0xa9b0b4, 0x8f989e], gables: [0xa9b0b4, 0x8f989e], awnings: [0xf0c020, 0xe06a20, 0xeceff0],
  grass: 0x8f9a6a, pavers: 0xb9bbb8,
  trees: { kinds: ["broad", "broad", "broad"], greens: [0x5f7f4a, 0x6f8a54] },
  neon: 0, waterTanks: 0,
  sky: 0x3f86cc, backdropColor: 0x7f8c80,
  weather: { clear: 1.4, cloudy: 1.4, fog: 0.5 },
  street: { sidewalk: 0xc2c4c2, curb: 0xe8b420, plaza: 0xc8cac6, pole: 0x3a4148, path: 0xc2c4c2 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "nor" and then a capital. `v` picks colours and patterns, and `half` is how far a post
// stands from the middle of its street.
export const NOR_FIELDS: Record<string, string[]> = {
  norStack: ["len", "n", "v"],     // a stack of containers behind a pavement, n high
  norPod: ["v"],                   // a container stood on end
  norFlags: ["half", "v"],         // signal flags on a wire across a street
  norGantry: ["half", "v"],        // a yard gantry astride a street
  norCrane: ["half", "gap", "v"],  // the legs of a great crane astride a street, `gap` m apart along it
  norShrub: ["x", "z", "h"],       // a shrub where the style has a conifer
  norHatch: [],                    // the yellow hatching in a junction
  norFront: ["w", "p"],            // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// How many emblems its shops' signs have, and the colours of their boards.
export const NOR_SIGNS = 12, NOR_BOARDS = [0xc8452e, 0x1f6fb2, 0xeceff0, 0x2e8b57, 0xf0c020, 0x2a3640];
