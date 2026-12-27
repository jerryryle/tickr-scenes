// Rainier Bay's look and its own recipes' fields (docs/long-day-cities.md, "Rainier Bay"): a bright town of
// cherry trees and painted walls under one white mountain. The journey reads this file, so it imports
// nothing that draws.
import type { CityLook } from "../styles.ts";

// The trees' colours stand in one order in every season: three cherries, a red maple and two greens
// (tools/dress/port-rainier-bay.ts gives each tree its place in it). The winter's first four are the two
// colours that climate.ts BARE draws as bare trees.
export const RAI_CHERRIES = 3;
export const RAI_LOOK: CityLook = {
  walls: {
    downtown: [0xb8c4cc, 0x8fa4b4, 0xd0d6d8, 0xe0cfae, 0x6f8ca4],
    commercial: [0x2f8f8f, 0xc8503c, 0x3f6fa8, 0xf2e6cc, 0xd89a3a],
    residential: [0x2f8f8f, 0xe0705a, 0xf2e6cc, 0x4f7fb8, 0xe0b040],
    industrial: [0x8fa0a8, 0xb8503c, 0x3f7fa8, 0xd8d8d0, 0xd0603c],
  },
  roofs: [0x5a6470, 0x6a7078], gables: [0x5a6470, 0x8a4038], awnings: [0xe0482c, 0xf2e6cc, 0x2f8f8f, 0xf0b030],
  grass: 0x5aa04a, pavers: 0xc0a890,
  trees: {
    kinds: ["broad", "conifer"], greens: [0xe89ab0, 0xf0b4c4, 0xdc86a2, 0xa83a34, 0x4f8a4a, 0x3f7a44], size: 1.12,
    seasons: {
      spring: [0xf0a4ba, 0xf6bccc, 0xe48eaa, 0xb04038, 0x5f9a50, 0x4a8448],
      autumn: [0xc8505a, 0xdc7468, 0xb8404e, 0xa8322c, 0xb8923a, 0x3f7a44],
      winter: [0x6a5a4a, 0x7a6a58, 0x6a5a4a, 0x7a6a58, 0x3f6a44, 0x38603e],
    },
  },
  neon: 0.2, waterTanks: 0, fireEscapes: false,
  sky: 0x2f74c8, backdropColor: 0x5f8f6a,
  weather: { clear: 1.5, fog: 0.5 },
  glow: (h) => Math.min(0.8, Math.max(0, (h - 18) / 2)),   // (its signs and lanterns are lit by half past seven)
  street: { sidewalk: 0xbfb09c, curb: 0xe2d8c4, plaza: 0xd0b898, path: 0xd8c4a0, pole: 0x1f5f62 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "rai" and then a capital. `v` picks colours and patterns, and `half` is how far a post
// stands from the middle of its street.
export const RAI_FIELDS: Record<string, string[]> = {
  raiString: ["half", "v"],   // lanterns on a wire across a street
  raiFish: ["half", "v"],     // two leaping fish that meet over a street
  raiRack: ["v"],             // a rack of canoes behind a pavement
  raiStall: ["v"],            // a market stall
  raiTulips: ["w", "d", "v"],   // rows of tulips, w along the street and d deep
  raiBoat: ["floors", "v"],   // a houseboat, its side to the quay
  raiPlane: ["v"],            // a seaplane tied up on the river
  raiHall: ["pts"],           // the Market Hall, by its walls' corners
  raiDoor: ["side", "a", "n", "h"],   // a front door that the block's file lists, h m tall
  raiFront: ["w", "p"],       // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};
// The signs' emblems in the order src_world/designs/dress/port-rainier-bay.ts draws them, and the boards' colours. A sign's `v` is its emblem and
// RAI_SIGNS times its board's.
export const RAI_SIGNS = 12, RAI_BOARDS = [0xe0482c, 0xf2e6cc, 0x2f8f8f, 0xf0b030, 0x3f6fa8, 0x3a2c28];
// The lawns that two of its landmarks stand on, the seaplane on its mast and the octopus: x, z and how much room each needs, in metres.
export const RAI_LAWNS: [x: number, z: number, room: number][] = [[636, -256, 6], [516, -16, 7]];
