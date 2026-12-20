// Metropolis Heights's look and its own recipes' fields (docs/long-day-cities.md, "A city's own
// dressing"): brownstone rows, roof tanks, ginkgos and a Chinatown. The journey reads this file, so it
// imports nothing that draws.
import type { CityLook } from "../styles.ts";
import { FACADE } from "../facadetiles.ts";

export const MHE_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0x8a5242, 0xb8936e, 0x6a5348, 0xcdb48e, 0x9a6a4a, 0x7a4a3a, 0x5f6a5a],
    commercial: [0x9a4a36, 0x6f4a3a, 0xcfae7c, 0x4a6e5e, 0xb8784a, 0x7a4038],
    residential: [0x7a4634, 0x94583e, 0xa8704e, 0x643c32, 0xbf9468],
    industrial: [0x8a4c3a, 0xa27a5c, 0x6a5a52],
  },
  roofs: [0x4a4340, 0x565048, 0x5c4a42], awnings: [0x2c8a6a, 0xd8392a, 0xe9b93c, 0x2f6f9a],
  grass: 0x5c8a3a, pavers: 0x8a7f76,
  trees: { kinds: ["broad"], greens: [0x8fae3a, 0x7c9c34], seasons: { autumn: [0xe8c02c, 0xd9a822], spring: [0x9cbc4a, 0xf0a8bc] } },
  towerTiles: [FACADE.BRICK, FACADE.APARTMENT, FACADE.PUNCHED, FACADE.DECO, FACADE.BRICK],
  neon: 0, waterTanks: 0, fireEscapes: false,
  sky: 0x3f74c0, backdropColor: 0x6b5a5c,
  weather: { snow: 1.6 },
  street: { sidewalk: 0x99a0a2, curb: 0xc6bfae, plaza: 0x9a8c80, pole: 0x24302c, path: 0xb8a78a },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "mhe" and then a capital. The first four stand in place of the stock rowHouse, shop,
// court and podiumTower (tools/dress/metro-metropolis-heights.ts), on the same walls.
// `f` lists the sides that face a street, `d` the doors on them as [side, u, half] three by three, `b`
// the blade signs' posts and `t` the street trees as [side, u] two by two, `v` picks colours and
// pictures, and `ct` marks Lantern Street's quarter. A side is a wall's in facadeBox's order (0 +z,
// 1 +x, 2 -z, 3 -x), and u runs along it from its left as the street sees it.
export const MHE_FIELDS: Record<string, string[]> = {
  mheRow: ["side", "a0", "a1", "n0", "wall", "floors", "tile", "v", "e", "ct"],   // `e`: the sides of its box that look at a cross street
  mheShop: ["rect", "floors", "wall", "tile", "f", "d", "b", "t", "v", "low", "ct"],   // `low`: a stock billboard stands on its roof
  mheCourt: ["rect", "wall", "floors", "side", "tile", "f", "d", "b", "t", "v", "ct"],
  mheTower: ["rect", "wall", "pod", "ground", "podTile", "f", "d", "b", "t", "front", "inset", "floors", "towerWall", "tile", "crown", "v", "ct"],
  mheHall: ["rect", "d", "kind"],   // a grand building that fills a block (metropolis-heights-dress.ts mheHall has the kinds)
  mheRose: ["v"],                   // a rose of brick laid in a junction
  mheStall: ["v", "ct"],            // a market stall on open ground behind a pavement
  mheGate: ["half", "v", "ct"],     // what stands over a street on posts `half` either side of its middle: a timber gate in Lantern Street's quarter, an iron arch elsewhere
  mheString: ["half", "y", "v", "ct"],    // what hangs between two fronts `half` either side of a street's middle, y m up
  mheGarage: ["side", "v"],         // a picture on a garage's stair tower
  mheKite: ["v"],                   // the place a giant kite flies over (metropolis-heights-dress.ts MHE_DRESS.movers)
};
