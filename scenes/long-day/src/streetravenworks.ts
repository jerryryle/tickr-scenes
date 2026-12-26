// Building types: the wharves, the station and the school, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import { SB_G } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykDoor, fykMass, fykStart } from "./streetferry.ts";
import { rvnRoof } from "./streetraven.ts";

const RVW_DOOR: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
// (A plain stand-in for a type that is not drawn yet.)
const rvwPlain: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = fykStart(b, s, rnd), y = K.h1 + (b.floors - 1) * K.fh, n = Math.max(1, Math.round(K.w / 2.4)), row = "w".repeat(Math.min(11, n));
  fykMass(K, 0, K.w, 0, K.d, SB_G, y, K.wall, { rows: b.floors, fr: row }); fykDoor(K); rvnRoof(K, y, Math.min(3, K.d * 0.28));
};

export const RAVENWORKS_TYPES: Record<string, BuildingType> = {
  hoistwarehouse: { draw: rvwPlain, years: [1700, 1901], width: [13, 26], depth: [10, 16], floors: [4, 6], mats: ["brick"], entries: RVW_DOOR },
  malthouse: { draw: rvwPlain, years: [1780, 1890], width: [16, 40], depth: [10, 16], floors: [3, 3], mats: ["brick"], entries: RVW_DOOR },
  boardschool: { draw: rvwPlain, years: [1871, 1901], width: [18, 40], depth: [9, 15], floors: [2, 3], mats: ["brick"], entries: RVW_DOOR },
  trainshed: { draw: rvwPlain, years: [1852, 1852], width: [34, 70], depth: [34, 70], floors: [1, 1], mats: ["brick"], mid: true, entries: RVW_DOOR },
};
