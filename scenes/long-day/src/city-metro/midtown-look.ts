// Midtown's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"): a
// theatre district of oxblood, soot and plum brick with gold trim. The journey reads this file, so it
// imports nothing that draws.
import type { CityLook } from "../styles.ts";
import { FACADE } from "../facadetiles.ts";

export const MID_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0x8a302c, 0x3a3640, 0x6a2c58, 0x2a5a52, 0xd8bf90, 0x8a302c, 0x463a5a],
    commercial: [0x9a3a2e, 0x6a2c4c, 0xc8912e, 0x2e5c58, 0xa8443a, 0x4a3c62],
    residential: [0x8c3e36, 0xb0805a, 0x6a3a44, 0xa8583c, 0x54405e],
    industrial: [0x5c5462, 0x7c3f38, 0x3c5060],
  },
  roofs: [0x4a4450, 0x564c54, 0x3f4450], awnings: [0xd62828, 0xf0b429, 0x5a2a82, 0xd62828],
  grass: 0x3f7a3c, pavers: 0x6a6270,
  trees: { kinds: ["ball"], greens: [0x3d7a3a, 0x4a8a3c], seasons: { autumn: [0xc8641e, 0xd89a24], winter: [0x3a6a40, 0x44704a], spring: [0x5a9a44, 0xe08ab0] } },
  towerTiles: [FACADE.PUNCHED, FACADE.BRICK, FACADE.OFFICE, FACADE.PUNCHED, FACADE.BRICK],
  neon: 0, waterTanks: 0.3, fireEscapes: false,
  sky: 0x3848b0, backdropColor: 0x4a3f68,
  weather: { clear: 0.85, rain: 1.5 },
  street: { sidewalk: 0x8f8590, curb: 0xb8a890, plaza: 0x8a7c88, pole: 0x24202a, path: 0xb09a8a },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "mid" and then a capital. The first four stand in place of the stock rowHouse, shop,
// court and podiumTower (tools/dress/metro-midtown.ts), on the same walls.
// `f` lists the sides that face a street, `d` the doors on them as [side, u, half] three by three, `b`
// the blade signs' posts as [side, u] two by two, `v` picks colours and pictures, and `t` the title on its marquee (0 to 3). A side is a wall's
// in facadeBox's order (0 +z, 1 +x, 2 -z, 3 -x), and u runs along it from its left as the street sees it.
export const MID_FIELDS: Record<string, string[]> = {
  midRow: ["side", "a0", "a1", "n0", "wall", "floors", "tile", "v"],
  midShop: ["rect", "floors", "wall", "tile", "f", "d", "b", "v", "t", "low"],
  midCourt: ["rect", "wall", "floors", "side", "tile", "f", "d", "b", "v", "t"],
  midTower: ["rect", "wall", "pod", "ground", "podTile", "f", "d", "b", "front", "inset", "floors", "towerWall", "tile", "crown", "v", "t"],
  midStar: ["v"],                    // the star laid in a junction
  midCarpet: ["w", "len"],           // a red carpet from a theatre's door to the kerb, `w` wide
  midProp: ["v"],                    // a stage prop standing in a park
  midTrio: [],                       // a stage for three of the chorus, on the same ground
  midGarage: ["side"],               // what stands on a garage's roof, its ramp on side `side`; listed, since a full garage's tile takes no trim
  midSpot: ["y", "gx", "gz", "rot", "spot"],   // a searchlight on a roof, its drum y m up, for that spot (0 or 1) of the giant prop at (gx, gz), which is turned by rot
  midGate: ["half", "v", "kind"],    // what stands across a street on posts `half` either side of its middle: 0 a stage's curtain, 1 a chorus line, 2 the legs of a giant (midtown-dress.ts midFig)
};
