// Seacliff's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// A whitewashed town on pale rock: white walls with a few washed in rose, ochre and sea blue, blue doors
// and domes, olives and bougainvillea along the streets, and more clear days than its sister towns have.
export const SCL_LOOK: CityLook = {
  walls: {
    downtown: [0xfffaec, 0xf6e6c4, 0xf8f8f2, 0xfad8c8, 0xfffaec],
    commercial: [0xfffaec, 0xfbe2ae, 0xd5e6f0, 0xfffaec, 0xfcd2c0, 0xf8f8f2],
    residential: [0xfffaec, 0xf8f8f2, 0xfceac6, 0xfffaec, 0xfad0c0, 0xfffaec, 0xcfe2ee],
    industrial: [0xfaf4e4, 0xf4e4c2, 0xe6ecec],
  },
  roofs: [0xe6dcc6, 0xefe7d6, 0xdccdb0], gables: [0xc8683f, 0xd07a48, 0xb55a38],
  awnings: [0x1f5fae, 0xf6f3ea, 0xe0a83a, 0x2f86c8],
  // (Every list of trees has its olives, its pines and its bougainvillea in the same places.)
  trees: {
    kinds: ["broad"], greens: [0x7f9460, 0xd6317e, 0x4d7f45, 0x8fa070, 0xe85a9a, 0x6a8a52], size: 0.92,
    seasons: { spring: [0x8aa066, 0xe0408a, 0x5a8f4a, 0xc07ad8, 0xf07ab0, 0x7a9a5a], autumn: [0x8a9460, 0xd6317e, 0x4d7f45, 0xe08a3a, 0xe85a9a, 0x7a8a52], winter: [0x7a8c62, 0xc23a78, 0x44703f, 0x84946c, 0xf0b23c, 0x647f50] },
  },
  grass: 0x93a155, pavers: 0xd8cdb4, rock: 0xd9c7a2, sky: 0x1a6fd0, backdropColor: 0x7fa6c4,
  neon: 0, waterTanks: 0, fireEscapes: false,
  street: { sidewalk: 0xcbbfa4, curb: 0xf0ebdd, plaza: 0xd8cdb4, path: 0xe2d6bb, pole: 0xf0ebdd, concrete: 0xcfc4aa, trunk: 0x7a6450 },
  weather: { fog: 0.3, clear: 1.5 },
};

// How many emblems its shops' signs have, and the colours of their boards.
export const SCL_SIGNS = 12, SCL_BOARDS = [0x1f5fae, 0xfffaec, 0xc8553a, 0x3f8f7a, 0xe0a83a, 0x35505f];

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "scl" and then a capital.
export const SCL_FIELDS: Record<string, string[]> = {
  sclFront: ["w", "p"],   // what hangs on a building of w m of front: seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  sclYard: ["side", "rect", "c"],   // a garden's wall before a house, whose own side and rect it has
  sclGate: ["half", "c"],           // a white gateway over a street
  sclString: ["half", "kind"],      // pennants (0) or lanterns (1) across a street
  sclPots: ["c"], sclCafe: ["c"], sclBoat: ["c"],   // pots, a table under a parasol and a painted boat on a pavement
  sclDock: ["L", "top", "can", "sea"],   // a dock's wall: its layout, its roof's height, 1 for a canopy over its doors and 1 for a painted sea
  sclChapel: ["size", "c"],         // a small chapel
  sclRows: ["w", "d", "c"],         // rows of lavender (0) or broom (1)
  sclRail: ["c"],                   // a lantern on the sea wall
  sclTower: ["c"],                  // a bell tower
  sclBastion: [],                   // the rock the lighthouse stands on
};

// Where its bell towers stand (tools/dress/coastal-seacliff.ts says how they were picked), clear of buildings.
export const SCL_BELLS: [x: number, z: number][] = [
  [-410, -600], [-350, 555], [-200, -65], [-405, 545], [-200, -515], [-545, 510], [-230, 250], [-200, 400],
  [-340, 450], [-345, -500], [-200, -195], [-600, -20], [-445, -510], [695, -75], [-415, 450], [-200, -340],
  [-455, 40], [-235, 555], [-100, -515], [-605, 85], [-555, -595], [-145, 245], [-350, -605], [-310, 315],
  [-610, 510], [-100, -310], [-100, 335], [-495, -75], [-165, -685], [115, -555], [-450, 255],
  [-310, -430], [-295, -35], [-230, 190], [705, 224], [705, -249], [-200, -435], [-565, -510],
  [-340, -305], [-300, 550], [-240, 40], [655, 610],
];
