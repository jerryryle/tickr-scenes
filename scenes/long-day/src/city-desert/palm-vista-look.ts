// Palm Vista's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// It is a holiday resort of the 1950s: pale pastel walls under white roofs, bright lawns on pale sand,
// turquoise pools and a light sky.
export const PVI_LOOK: CityLook = {
  walls: {
    residential: [0xf7b6bc, 0xa9e0cf, 0xfbdc8c, 0xf79a7c, 0xa4d4ec, 0xfbf4e6],
    commercial: [0xf4a3a0, 0x8fd6c6, 0xf9d67e, 0xfbf4e6, 0x9ccdea, 0xf58e6c],
    downtown: [0xfbf4e6, 0xf6b2ac, 0xaadfd2, 0xf9dc98, 0xbcdcee],
    industrial: [0xf2a79c, 0x93d0c4, 0xf4cd78],
  },
  roofs: [0xfaf6ea, 0xf1e7d2], gables: [0x2bb3b0, 0xf07a5a],
  awnings: [0x18a7a7, 0xf0653f, 0xf2c230, 0xfbf4e6],
  grass: 0x6cc05a, pavers: 0xf0d9bd, townGround: 0xe6d0a6,
  trees: { kinds: ["palm"], greens: [0x5f9a4a, 0x7fae52] },
  sky: 0x2f9be4, backdropColor: 0x8a7fb4, neon: 0.3, waterTanks: 0,
  weather: { clear: 1.5, cloudy: 1.1, overcast: 0.4, rain: 0.5, fog: 0.3 },
  street: { sidewalk: 0xe2cfb4, curb: 0xfaf3e4, pole: 0xf3ecdc, path: 0xf2d9b4, plaza: 0xf0d9bd, parkGrass: 0x6cc05a, trunk: 0x9a7448, water: 0x28c4cc, concrete: 0xcdbfa6 },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "pvi" and then a capital.
export const PVI_FIELDS: Record<string, string[]> = {
  pviPalm: ["h", "v"],     // a fan palm (v 0), a date palm (1) or a bed of agave and bougainvillea (2)
  pviParasol: ["c"],    // a striped parasol, over a table and two chairs
  pviPool: ["w", "d", "v"],       // a pool w by d m over all with its deck, and a diving tower from 13 m of width up
  pviSign: ["w", "c", "v"],       // a tall sign with a word (src_world/designs/dress/desert-palm-vista.ts PVI_WORDS) under a poster `v`
  pviRoof: ["what", "y", "h"],    // a giant holiday thing (PVI_GIANTS) y m up, h m tall
  pviFront: ["w", "p"],           // what hangs on a building of w m of front (src_world/designs/dress/desert-palm-vista.ts PVI_HUNG): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
  pviPylon: ["half"],             // the Skyride's two masts, `half` m either side of the street's middle
  pviCable: ["len"],              // len m of its two cables
};

// The landmarks: the Oasis hotel, and the giant things on plinths: x, z, which of PVI_GIANTS it is and its
// turn. Each stands just behind the pavement where the truck has it ahead for the longest time.
export const PVI_TOWER: [number, number] = [234.8, -188.5];
export const PVI_TALL: [number, number, number, number][] = [
  [142.8, -62.4, 1, 1.57], [237.6, 88, 0, 0], [351.5, -339.6, 2, 1.57], [440.4, -541.8, 4, 0], [416.6, 91.5, 7, 0], [81.9, -100.2, 6, 0],
  [379.9, -421.8, 6, 0], [657.6, -243.5, 5, 0], [-482.4, 24, 0, 0], [357.6, -65, 5, 0], [-579.6, 222.8, 4, 0],
];
// The Skyride's line, from x0, z0 to x1, z1 down the middle of the street that the truck drives most.
export const PVI_SKY: [number, number, number, number][] = [[135, -51, 723, -51]];
