// Fizzlebury's houses that people made: tied in a knot, buttoned up, under a hat, and in a scarf.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: streetfizz.ts)
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { fizDoor, fizHat, fizLot, fizPot, fizWinOn } from "./streetfizz.ts";

const fzhStub = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => { const r = L.w / 2 - 0.6; fizPot(s, 0, 0, r + 1, r, 3 * L.floors, L.c1); fizWinOn(s, 0, 4.4, r + 1, r, 0.3, 0.6, L.c2); fizHat(s, 0, 3 * L.floors, r + 1, r * 0.7, "witch", L.hat, L.c2); fizDoor(L, 1.6); });
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZHOUSE_DOORS: Record<string, number> = {};
export const FIZZHOUSE_TYPES: Record<string, BuildingType> = {
  knothouse: { draw: fzhStub, years: [1830, 1866], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  buttonhouse: { draw: fzhStub, years: [1830, 1899], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  hathouse: { draw: fzhStub, years: [1900, 1926], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["wood"] },
  scarfhouse: { draw: fzhStub, years: [1900, 1926], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
};
