// Building types: the slabs, towers and stacks of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is streetfair.ts. No tower passes FT_TOP, the height of the needle's saucer.
import type { BuildingDrawer, BuildingType } from "./streetbuild.ts";
import { FT_DOORS, FT_FLOOR, FT_GROUND, ftBox, ftEnd, ftStart } from "./streetfair.ts";

const fttStub: BuildingDrawer = (b, _g, s, rnd) => { const K = ftStart(b, s, rnd); ftBox(K, 0.5, K.W - 0.5, K.n0, K.n1, K.y0, K.y0 + FT_GROUND + FT_FLOOR * (b.floors - 1), b.wall); ftEnd(K); };

export const FAIRTOWER_TYPES: Record<string, BuildingType> = {
  ribbonslab: { draw: fttStub, years: [1958, 1970], width: [12, 44], depth: [8, 14], floors: [3, 9], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  saucertower: { draw: fttStub, years: [1960, 1972], width: [12, 30], depth: [10, 16], floors: [6, 14], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  pylonsign: { draw: fttStub, years: [1960, 1966], width: [10, 24], depth: [9, 16], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  roomstack: { draw: fttStub, years: [1967, 1979], width: [12, 34], depth: [9, 14], floors: [3, 8], mats: ["concrete"], mid: true, entries: FT_DOORS(2, 3) },
  plugtower: { draw: fttStub, years: [1968, 1979], width: [11, 30], depth: [9, 16], floors: [5, 13], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 1) },
  windtower: { draw: fttStub, years: [1996, 2019], width: [13, 44], depth: [9, 16], floors: [5, 14], mats: ["glass"], mid: true, entries: FT_DOORS(1, 0) },
};
