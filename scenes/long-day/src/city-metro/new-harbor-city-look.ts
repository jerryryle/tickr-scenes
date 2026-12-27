// New Harbor City's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"): pale
// glass, white frames, and planting on every roof. The journey reads this file, so it draws nothing.
import type { CityLook } from "../styles.ts";
import { FACADE } from "../facadetiles.ts";

export const NHC_LOOK: CityLook = {
  // (A colour stands at the same place in its list as the style's colour it replaces.)
  walls: {
    downtown: [0xbfe0e2, 0x8fcfce, 0x4fb0b0, 0xb4d4de, 0xdfe9e8, 0x6fc2bc, 0x2c6f7c],
    commercial: [0xdfe6e0, 0x8ecac0, 0xc4dcd8, 0x5fb0aa, 0xe4dcc4, 0xa8d0c0],
    residential: [0xe8e4d6, 0xa9d0c2, 0xdfcba4, 0x9cc8d2, 0xc8dcb4],
    industrial: [0xcfdcda, 0x6fa3a8, 0x9cc4b8],
  },
  roofs: [0x5f9e48, 0x74b054, 0x4c8c50], gables: [0x3f9488, 0x5f9e48],
  trees: { kinds: ["broad"], greens: [0x56aa48, 0x78c054], seasons: { spring: [0x7cc45c, 0xf0a0c0], autumn: [0xf0a030, 0xe8603c] } },
  grass: 0x62b04e, pavers: 0xc4cac6,
  sky: 0x2fa4dc, backdropColor: 0x4fb3c4,
  weather: { clear: 1.2 },
  glow: (h) => Math.max(0, Math.min(0.95, (h - 17.8) / 1.5)),   // (its lit art, lamps and windows come on from 17:48 and are nearly full by 19:15)
  towerTiles: [FACADE.CURTAIN, FACADE.RIBBON, FACADE.CURTAIN, FACADE.OFFICE, FACADE.RIBBON], upperTiles: [FACADE.RIBBON, FACADE.APARTMENT, FACADE.OFFICE],
  neon: 0, waterTanks: 0, fireEscapes: false,
  street: { sidewalk: 0xbcc4c0, curb: 0xd8deda, plaza: 0xc4cac6, pole: 0x3f5a60, path: 0xd8d2bc },
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "nhc" and then a capital. `v` picks colours and pictures.
export const NHC_FIELDS: Record<string, string[]> = {
  nhcSign: ["w", "p"],          // what hangs on one front `w` wide, its middle at the frame's origin: seven numbers for each piece (src_world/designs/dress/metro-new-harbor-city.ts nhcSign)
  nhcMural: ["y", "w", "v"],    // a picture on a side wall over a lower roof, as nhcPic
  nhcPic: ["y", "w", "v"],      // a picture on a wall, `w` m wide, its foot at `y`
  nhcRoof: ["side"],            // the planting on a garage's parapets
  nhcArch: ["half", "v"],       // a planted arch across a street, its feet `half` either side of the middle
  nhcHalo: ["half", "v"],       // the feet of a Halo, which is a landmark (new-harbor-city-dress.ts nhcRing)
  nhcGreat: ["v", "up"],        // the planting round a great Halo's plinth, which is `up` m taller than the others', past the end of a street; the Halo is a landmark (src_world/designs/dress/metro-new-harbor-city.ts nhcGreat)
  nhcLily: ["v"],               // a water lily laid in a junction
  nhcHouse: ["v"],              // a small glasshouse in a park
  nhcCase: ["v"],               // two pictures in a glass case on a pavement
  nhcTree: ["h", "v"],          // a glass tree, `h` m tall
  nhcPylon: ["next", "line", "end"],   // a gondola line's post: where the next one's cable is in its own frame, the whole line from its first post, and the number of the station on it
};
