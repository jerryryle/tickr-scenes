// Fizzlebury's shops and works, and the carts of the Queue.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: streetfizz.ts)
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import { fizDoor, fizHat, fizLot, fizPot, fizWinOn } from "./streetfizz.ts";

const fzwStub = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => { const r = L.w / 2 - 0.6; fizPot(s, 0, 0, r + 1, r, 3 * L.floors, L.c1); fizWinOn(s, 0, 4.4, r + 1, r, 0.3, 0.6, L.c2); fizHat(s, 0, 3 * L.floors, r + 1, r * 0.7, "witch", L.hat, L.c2); fizDoor(L, 1.6); });
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZWORK_DOORS: Record<string, number> = {};
export const FIZZWORK_TYPES: Record<string, BuildingType> = {
  carthouse: { draw: fzwStub, years: [1801, 1829], width: [7, 9], depth: [5, 9], floors: [1, 1], mats: ["wood"], corner: "may" },
  peepingshop: { draw: fzwStub, years: [1867, 1926], width: [6, 11], depth: [7, 14], floors: [2, 3], mats: ["wood"], shop: "always" },
  barrelworks: { draw: fzwStub, years: [1830, 1958], width: [9, 26], depth: [5, 17], floors: [2, 3], mats: ["wood"] },
  funnelworks: { draw: fzwStub, years: [1959, 2023], width: [9, 26], depth: [5, 17], floors: [2, 3], mats: ["metal"] },
};
