// Ironworks's look and its own recipes' fields (docs/long-day-cities.md, "Ironworks"): a town of soot-dark
// brick and green and red iron under a steel-blue sky, lit by its fires. The journey reads this file, so it
// imports types only.
import type { CityLook } from "../styles.ts";

export const IRO_LOOK: CityLook = {
  walls: {
    downtown: [0x8a4836, 0x9a5a44, 0x6e4640, 0xa07458, 0x6a6a6c],
    commercial: [0x8f4c3a, 0x7a4034, 0xa06048, 0x6a4c48, 0xa87c58],
    residential: [0x94503c, 0x7c4436, 0xa06a52, 0xb09a80, 0x8a7a70],
    industrial: [0x7a483a, 0x8a5240, 0x6c7074, 0x52605e, 0x7e6256],
  },
  roofs: [0x4a5054, 0x5c6064], gables: [0x3c464c, 0x4c3c3a], awnings: [0x2f6a50, 0xb8301e],
  trees: { kinds: ["broad"], greens: [0x56703c, 0x687c40] },
  grass: 0x6c7a44, pavers: 0x77726c,
  neon: 0, waterTanks: 0.3, sky: 0x3f6f9e, backdropColor: 0x565258,
  weather: { clear: 0.7, cloudy: 1.5, overcast: 1.8, fog: 2 },
  street: { sidewalk: 0x8a857e, curb: 0xb0a898, pole: 0x2f6a50, plaza: 0x8a8078, path: 0xa89a80 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "iro" and then a capital. `v` picks colours and patterns, and `half` is how far a post
// stands from the middle of its street.
export const IRO_FIELDS: Record<string, string[]> = {
  iroArt: ["w", "h", "y", "p", "door"],   // a works' one great picture (`p`: 0 to 8), furnace (-1) or gear (-2), on a wall or a dock's door
  iroFront: ["w", "v", "p", "d"],   // a shop's front, w m long, a picture in one window, its doors at `d` along it from its left
  iroGantry: ["half", "v"],      // a lattice beam across a street with a gear turning in it
  iroPiece: ["v"],               // a slag cart, ingots or an anvil in a works' yard
  iroRail: ["len"],              // two pairs of rails set in a street
  iroStack: ["y", "h", "v", "smoke"],   // a banded chimney on a roof y m up
  iroTower: ["side", "p"],       // a garage's stair tower: the picture `p` between two fires on top of it, or a hearth in its front
  iroCrown: ["y", "v"],          // the frame of a great gear or a steam hammer on a roof y m up
};
