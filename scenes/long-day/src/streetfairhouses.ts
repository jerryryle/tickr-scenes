// Building types: the houses of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is streetfair.ts. Every house stands on its lawn, narrower than its lot, on as little ground as it can.
import type { BuildingDrawer, BuildingType } from "./streetbuild.ts";
import { FT_DOORS, ftBox, ftEnd, ftStart } from "./streetfair.ts";

const fthStub: BuildingDrawer = (b, _g, s, rnd) => { const K = ftStart(b, s, rnd); ftBox(K, 1.5, K.W - 1.5, K.n0, K.n1, K.y0, K.y0 + 3 * b.floors, b.wall); ftEnd(K); };

export const FAIRHOUSE_TYPES: Record<string, BuildingType> = {
  steelhouse: { draw: fthStub, years: [1946, 1957], width: [9, 21], depth: [6.5, 10], floors: [1, 1], mats: ["metal"], mid: true, entries: FT_DOORS(1, 3) },
  masthouse: { draw: fthStub, years: [1947, 1957], width: [9, 21], depth: [8, 10], floors: [1, 1], mats: ["metal"], mid: true, entries: FT_DOORS(3, 1) },
  trianglehome: { draw: fthStub, years: [1950, 1970], width: [9, 21], depth: [8, 10], floors: [1, 2], mats: ["concrete"], mid: true, entries: FT_DOORS(3, 1) },
  pedestalhouse: { draw: fthStub, years: [1958, 1970], width: [9.5, 21], depth: [8.5, 10.5], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  fairbutterfly: { draw: fthStub, years: [1955, 1968], width: [9, 21], depth: [7, 10], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(2, 2) },
  gardendome: { draw: fthStub, years: [1984, 2019], width: [10, 21], depth: [9, 11], floors: [1, 1], mats: ["glass"], mid: true, entries: FT_DOORS(1, 0) },
  sunsailhouse: { draw: fthStub, years: [1984, 2019], width: [9.5, 21], depth: [7, 10], floors: [1, 2], mats: ["concrete"], mid: true, entries: FT_DOORS(2, 2) },
};
