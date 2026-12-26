// Building types: the oldest streets: the timber fronts of the Shambles, their market place and the shops with bowed windows, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import { SB_G } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykDoor, fykMass, fykStart } from "./streetferry.ts";
import { rvnRoof } from "./streetraven.ts";

const RVO_DOOR: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
// (A plain stand-in for a type that is not drawn yet.)
const rvoPlain: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = fykStart(b, s, rnd), y = K.h1 + (b.floors - 1) * K.fh, n = Math.max(1, Math.round(K.w / 2.4)), row = "w".repeat(Math.min(11, n));
  fykMass(K, 0, K.w, 0, K.d, SB_G, y, K.wall, { rows: b.floors, fr: row }); fykDoor(K); rvnRoof(K, y, Math.min(3, K.d * 0.28));
};

export const RAVENOLD_TYPES: Record<string, BuildingType> = {
  jettyhouse: { draw: rvoPlain, years: [1480, 1690], width: [4.2, 6.4], depth: [7.5, 11], floors: [3, 3], mats: ["wood"], entries: RVO_DOOR },
  shamblesshop: { draw: rvoPlain, years: [1480, 1690], width: [4.2, 6.4], depth: [7.5, 11], floors: [3, 3], mats: ["wood"], shop: "always", entries: RVO_DOOR },
  marketcross: { draw: rvoPlain, years: [1480, 1690], width: [16, 60], depth: [10, 40], floors: [0, 0], mats: ["stone"] },
  bowshop: { draw: rvoPlain, years: [1780, 1848], width: [5, 9.4], depth: [8.5, 13], floors: [3, 3], mats: ["brick"], shop: "always", entries: RVO_DOOR },
};
