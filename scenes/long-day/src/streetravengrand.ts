// Building types: the public streets: the public houses, chambers, banks, stores and the coal exchange, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import { SB_G } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykDoor, fykMass, fykStart } from "./streetferry.ts";
import { rvnRoof } from "./streetraven.ts";

const RVG_DOOR: BuildingType["entries"] = [{ e: [ENTRY.flush, 1], w: 1 }];
const RVG_STEP: BuildingType["entries"] = [{ e: [ENTRY.flush, 1], w: 1 }];
// (A plain stand-in for a type that is not drawn yet.)
const rvgPlain: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = fykStart(b, s, rnd), y = K.h1 + (b.floors - 1) * K.fh, n = Math.max(1, Math.round(K.w / 2.4)), row = "w".repeat(Math.min(11, n));
  fykMass(K, 0, K.w, 0, K.d, SB_G, y, K.wall, { rows: b.floors, fr: row }); fykDoor(K); rvnRoof(K, y, Math.min(3, K.d * 0.28));
};

export const RAVENGRAND_TYPES: Record<string, BuildingType> = {
  ginpalace: { draw: rvgPlain, years: [1830, 1901], width: [6, 13], depth: [8.5, 14], floors: [3, 4], mats: ["brick", "stucco"], shop: "always", entries: RVG_DOOR },
  gothicchambers: { draw: rvgPlain, years: [1855, 1880], width: [11, 26], depth: [10, 14.2], floors: [3, 5], mats: ["brick"], mid: true, entries: RVG_STEP },
  palazzobank: { draw: rvgPlain, years: [1825, 1885], width: [11, 26], depth: [10, 14.2], floors: [3, 4], mats: ["stone"], mid: true, entries: RVG_STEP },
  coalexchange: { draw: rvgPlain, years: [1846, 1870], width: [18, 34], depth: [11, 20], floors: [2, 2], mats: ["stone"], mid: true, entries: RVG_STEP },
  ironstore: { draw: rvgPlain, years: [1868, 1901], width: [12, 32], depth: [10, 14.2], floors: [4, 4], mats: ["metal", "stone"], shop: "always", mid: true, entries: RVG_DOOR },
  terracottaclock: { draw: rvgPlain, years: [1884, 1901], width: [13, 32], depth: [10, 14.2], floors: [4, 5], mats: ["brick"], shop: "may", mid: true, entries: RVG_DOOR },
  glassarcade: { draw: rvgPlain, years: [1851, 1890], width: [11, 24], depth: [10, 14.2], floors: [3, 4], mats: ["stone", "brick"], shop: "always", mid: true, entries: RVG_DOOR },
};
