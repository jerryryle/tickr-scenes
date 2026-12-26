// Fizzlebury's houses that the Flummox dreamed or that go the long way round: upside down, in a loop of stairs, on a stalk, and up a ramp.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: streetfizz.ts)
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { fizDoor, fizHat, fizLot, fizPot, fizWinOn } from "./streetfizz.ts";

const fzdStub = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => { const r = L.w / 2 - 0.6; fizPot(s, 0, 0, r + 1, r, 3 * L.floors, L.c1); fizWinOn(s, 0, 4.4, r + 1, r, 0.3, 0.6, L.c2); fizHat(s, 0, 3 * L.floors, r + 1, r * 0.7, "witch", L.hat, L.c2); fizDoor(L, 1.6); });
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZDREAM_DOORS: Record<string, number> = {};
export const FIZZDREAM_TYPES: Record<string, BuildingType> = {
  upsidehouse: { draw: fzdStub, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["wood"] },
  loopstairs: { draw: fzdStub, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  stalkcottage: { draw: fzdStub, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["wood"] },
  ramphouse: { draw: fzdStub, years: [1959, 2023], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["stucco"] },
};
