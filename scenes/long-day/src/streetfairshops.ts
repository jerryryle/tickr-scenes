// Building types: the pavilions, shops and works of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is streetfair.ts.
import type { BuildingDrawer, BuildingType } from "./streetbuild.ts";
import { FT_DOORS, ftBox, ftEnd, ftStart } from "./streetfair.ts";

const ftsStub: BuildingDrawer = (b, _g, s, rnd) => { const K = ftStart(b, s, rnd); ftBox(K, 0.5, K.W - 0.5, K.n0, K.n1, K.y0, K.y0 + 4 * b.floors, b.wall); ftEnd(K); };

export const FAIRSHOP_TYPES: Record<string, BuildingType> = {
  nationhall: { draw: ftsStub, years: [1937, 1941], width: [9, 26], depth: [8, 15], floors: [1, 3], mats: ["stucco"], mid: true, entries: FT_DOORS(3, 2) },
  streamlineshop: { draw: ftsStub, years: [1937, 1950], width: [7, 24], depth: [8, 15], floors: [1, 2], mats: ["stucco"], shop: "always", entries: FT_DOORS(3, 1) },
  foldroofshop: { draw: ftsStub, years: [1956, 1968], width: [8, 24], depth: [8, 15], floors: [1, 2], mats: ["glass"], shop: "always", entries: FT_DOORS(4, 0) },
  saucerdiner: { draw: ftsStub, years: [1958, 1968], width: [11, 24], depth: [10, 15], floors: [1, 1], mats: ["metal"], shop: "always", mid: true, entries: FT_DOORS(1, 0) },
  vaultworks: { draw: ftsStub, years: [1958, 1975], width: [9, 30], depth: [8, 16], floors: [1, 2], mats: ["concrete"], entries: FT_DOORS(2, 2) },
  tentmarket: { draw: ftsStub, years: [1967, 1985], width: [10, 30], depth: [9, 16], floors: [1, 1], mats: ["glass"], shop: "always", mid: true, entries: FT_DOORS(1, 0) },
};
