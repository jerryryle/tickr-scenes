// Empire Point's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"): an
// Art Deco city of ivory and charcoal with jade, coral and gold trim. The journey reads this file, so it
// imports nothing that draws.
import type { CityLook } from "../styles.ts";
import { FACADE } from "../facadetiles.ts";

export const EMP_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0xefe6d2, 0x474c56, 0xe6dabd, 0x2f7f78, 0xd7c7a4, 0xefe6d2, 0x565b64],
    commercial: [0xefe0c8, 0xd9785a, 0xe9dcc0, 0x3f8f86, 0xd7c7a4, 0x59606a],
    residential: [0xe6d3b0, 0xd08e6c, 0x8fb3a6, 0xefe0c8, 0xcfb994],
    industrial: [0xddd6c6, 0x7c8c90, 0xcdb48c],
  },
  roofs: [0x6f6a60, 0x7f786a, 0x57605f], gables: [0x2f7f78, 0x33363d], awnings: [0x2f7f78, 0xd9785a],
  grass: 0x4d8f5a, pavers: 0xd2c8b2,
  trees: { kinds: ["column"], greens: [0x2e6a4a, 0x37764f, 0x28603f], seasons: { autumn: [0x2e6a4a, 0x5f7a3c], winter: [0x2c5f46, 0x305a42], spring: [0x3a8054, 0x347a4e] } },
  towerTiles: [FACADE.DECO, FACADE.PUNCHED, FACADE.DECO, FACADE.DECO, FACADE.PUNCHED],
  neon: 0, waterTanks: 0, fireEscapes: false,
  sky: 0x1f86b5, backdropColor: 0x8fa3a0,
  weather: { clear: 1.5, snow: 1.5 },
  street: { sidewalk: 0xcabfa6, curb: 0x3a3d44, plaza: 0xd8cfbb, pole: 0x24262c, path: 0xd8c9a0, roofLight: 0x7f786a },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "emp" and then a capital. The first four stand in place of the stock rowHouse, shop,
// court and podiumTower (tools/dress/metro-empire-point.ts), on the same walls.
// `f` lists the sides that face a street, `d` the doors on them as [side, u, half] three by three, `b`
// the blade signs' posts as [side, u] two by two, and `v` picks colours and patterns. A side is a wall's
// in facadeBox's order (0 +z, 1 +x, 2 -z, 3 -x), and u runs along it from its left as the street sees it.
// `pic` is a building's one picture as [side, which of empArt's], left out where the same one is in view.
export const EMP_FIELDS: Record<string, string[]> = {
  empRow: ["side", "a0", "a1", "n0", "wall", "floors", "tile", "rise", "v"],
  empShop: ["rect", "floors", "wall", "tile", "f", "d", "b", "v", "low", "pic"],
  empCourt: ["rect", "wall", "floors", "side", "tile", "f", "d", "b", "v", "pic"],
  empTower: ["rect", "wall", "pod", "ground", "podTile", "f", "d", "b", "sign", "front", "inset", "floors", "towerWall", "tile", "crown", "v", "pic"],
  empGrand: ["rect", "d", "v"],      // a grand building that fills a block: 0 the Sunburst, 1 the Ziggurat, 2 the Torch
  empSun: ["v"],          // the sunburst laid in a junction
  empGate: ["half", "v", "tower"],   // a sun gate across a street, its pylons `half` either side of the middle; or with `tower` the legs of the spire (1) or of a lower one (2)
  empGarage: ["side", "v"],
  empWheel: ["y", "v"],     // where a sun wheel turns, on a shop's corner drum
};
