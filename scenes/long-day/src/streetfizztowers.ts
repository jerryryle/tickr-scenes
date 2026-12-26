// Fizzlebury's towers: the Stacking Feud's, the sneezed one, the dreamed palace, and the heaps and perches of the Long Way Round.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: streetfizz.ts)
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { fizDoor, fizHat, fizLot, fizPot, fizWinOn } from "./streetfizz.ts";

const fztStub = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => { const r = L.w / 2 - 0.6; fizPot(s, 0, 0, r + 1, r, 3 * L.floors, L.c1); fizWinOn(s, 0, 4.4, r + 1, r, 0.3, 0.6, L.c2); fizHat(s, 0, 3 * L.floors, r + 1, r * 0.7, "witch", L.hat, L.c2); fizDoor(L, 1.6); });
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZTOWER_DOORS: Record<string, number> = {};
export const FIZZTOWER_TYPES: Record<string, BuildingType> = {
  wobblestack: { draw: fztStub, years: [1830, 1899], width: [8, 15], depth: [7, 15], floors: [3, 7], mats: ["wood"] },
  quarreltower: { draw: fztStub, years: [1867, 1899], width: [9, 15], depth: [7, 15], floors: [3, 12], mats: ["stucco"] },
  noddingpair: { draw: fztStub, years: [1867, 1899], width: [10, 20], depth: [7, 15], floors: [3, 12], mats: ["stucco"] },
  sneezetower: { draw: fztStub, years: [1900, 1926], width: [9, 15], depth: [7, 15], floors: [4, 10], mats: ["wood"] },
  domepalace: { draw: fztStub, years: [1927, 1958], width: [9, 15], depth: [7, 15], floors: [3, 10], mats: ["stucco"] },
  archheap: { draw: fztStub, years: [1959, 2023], width: [9, 15], depth: [7, 15], floors: [5, 7], mats: ["stucco"] },
  perchflats: { draw: fztStub, years: [1959, 2023], width: [9, 15], depth: [7, 15], floors: [4, 9], mats: ["metal"] },
};
