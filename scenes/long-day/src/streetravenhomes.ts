// Building types: the homes: the terraces from stucco to bay windows, the villas, and the blocks of flats, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import { SB_G } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykDoor, fykMass, fykStart } from "./streetferry.ts";
import { rvnRoof } from "./streetraven.ts";

const RVH_DOOR: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
const RVH_PORCH: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
const RVH_STEP: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
// (A plain stand-in for a type that is not drawn yet.)
const rvhPlain: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = fykStart(b, s, rnd), y = K.h1 + (b.floors - 1) * K.fh, n = Math.max(1, Math.round(K.w / 2.4)), row = "w".repeat(Math.min(11, n));
  fykMass(K, 0, K.w, 0, K.d, SB_G, y, K.wall, { rows: b.floors, fr: row }); fykDoor(K); rvnRoof(K, y, Math.min(3, K.d * 0.28));
};

export const RAVENHOME_TYPES: Record<string, BuildingType> = {
  stuccoterrace: { draw: rvhPlain, years: [1819, 1850], width: [5.2, 7.2], depth: [8.5, 12], floors: [3, 3], mats: ["stucco"], entries: RVH_PORCH },
  backtoback: { draw: rvhPlain, years: [1819, 1849], width: [3.9, 5.4], depth: [4.5, 7], floors: [2, 2], mats: ["brick"], entries: RVH_DOOR },
  yardterrace: { draw: rvhPlain, years: [1850, 1901], width: [5, 7], depth: [8.5, 12], floors: [2, 3], mats: ["brick"], entries: RVH_STEP },
  villa: { draw: rvhPlain, years: [1845, 1901], width: [8.5, 14.5], depth: [8, 12], floors: [2, 3], mats: ["brick", "stone"], mid: true, entries: RVH_PORCH },
  modeldwelling: { draw: rvhPlain, years: [1863, 1901], width: [14, 30], depth: [9, 13.5], floors: [5, 5], mats: ["brick"], mid: true, entries: RVH_DOOR },
  mansionflats: { draw: rvhPlain, years: [1880, 1901], width: [11, 26], depth: [9.5, 14.2], floors: [4, 5], mats: ["brick"], mid: true, entries: RVH_STEP },
};
