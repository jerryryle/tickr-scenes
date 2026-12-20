// Grand Central's look and its own recipes' fields (docs/long-day-cities.md, "Grand Central"): a railway
// city of warm limestone under copper-green roofs, with maroon and bottle-green trim. The journey reads
// this file, so it imports nothing that draws.
import type { CityLook } from "../styles.ts";
import { FACADE } from "../facadetiles.ts";

export const GCT_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0xdccfb0, 0xc9b58e, 0xe8dfca, 0xb5a382, 0xe0d2b2, 0xcdbb96, 0xbba888],
    commercial: [0xd2c19a, 0xa9785a, 0xe0d4ba, 0xb98e68, 0xd8cdb4, 0xc4a67c],
    residential: [0xc79a72, 0xd8c196, 0xa9775a, 0xe0d0aa, 0xb98a64],
    industrial: [0xb3a584, 0x9c5a44, 0xa88a68],
  },
  roofs: [0x5f9e8a, 0x6aa893, 0x568f80], awnings: [0x6d1f2a, 0x24402f, 0x6d1f2a, 0x24402f],
  grass: 0x5f8f48, pavers: 0xbfb29a,
  trees: { kinds: ["broad"], greens: [0x5d8a45, 0x6f9a4c], seasons: { autumn: [0xc98a2e, 0xb5682a] } },
  towerTiles: [FACADE.PUNCHED, FACADE.BRICK, FACADE.OFFICE, FACADE.PUNCHED, FACADE.BRICK],
  neon: 0, waterTanks: 0, fireEscapes: false,
  sky: 0x4a86c8, backdropColor: 0x7d93a8,
  weather: { fog: 1.5, clear: 0.9 }, glow: (h) => Math.min(0.8, Math.max(0, h - 18.5)),   // (its pictures are lit before sunset)
  street: { sidewalk: 0xbdb195, curb: 0x8a8068, plaza: 0xd0c3a4, pole: 0x23382f, path: 0xd8c9a0, roofLight: 0x5f9e8a },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "gct" and then a capital. The first four stand in place of the stock rowHouse, shop,
// court and podiumTower (tools/dress/metro-grand-central.ts), on the same walls.
// `f` lists the sides that face a street, `d` the doors on them as [side, u, half] three by three, `b`
// the blade signs' posts as [side, u] two by two, and `v` picks colours. A side is a wall's
// in facadeBox's order (0 +z, 1 +x, 2 -z, 3 -x), and u runs along it from its left as the street sees it.
export const GCT_FIELDS: Record<string, string[]> = {
  gctRow: ["side", "a0", "a1", "n0", "wall", "floors", "tile", "v"],
  gctShop: ["rect", "floors", "wall", "tile", "f", "d", "v", "pic", "clock", "low"],   // `pic`: what its one picture window shows; `clock`: it has a clock turret on its corner
  gctCourt: ["rect", "wall", "floors", "side", "tile", "f", "d", "v"],
  gctTower: ["rect", "wall", "pod", "ground", "podTile", "f", "d", "b", "front", "inset", "floors", "towerWall", "tile", "crown", "v", "hotel", "clock"],   // `hotel`: a canopy over its first door; `clock`: clocks under its eaves
  gctStation: ["rect", "d"],         // the grand station that fills a block, with its front to the +z side
  gctDial: ["v"],                    // the clock face laid in a junction
  gctProp: ["v"],                    // on a lawn: 0 a clock on a post, 1 a shunting engine
  gctGate: ["half", "v", "kind"],    // the feet of what stands astride a street, `half` either side of its middle: 0 a clock tower with a train round it, 1 a bridge with a locomotive on it
};
