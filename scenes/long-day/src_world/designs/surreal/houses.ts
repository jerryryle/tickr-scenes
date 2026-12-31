// Every building type of Otherwise, in one table, with the years, lots, storeys, materials and entrances that a city's contents choose by. Their drawers are in the other
// files here, and docs/surreal-buildings.md says what each is. The names that begin with SVHO are read by the prototypes in tools/view/, and go with them.
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { ENTRY } from "../../../src/streetdoors.ts";
import { officeBronze, officeLime } from "./offices.ts";
import { ROWS_DOOR, ROWS_FH, ROWS_GH, ROWS_SHOP, rowsBack, rowsCorner, rowsFlats, rowsMansard, rowsOriel, rowsPlain, rowsPlainWins, rowsShop, rowsSmall, rowsStep, rowsTall } from "./rows.ts";
import { shedPlain, shedStore } from "./sheds.ts";

export const SVHO_GH = ROWS_GH, SVHO_FH = ROWS_FH, SVHO_DOOR = ROWS_DOOR, SVHO_SHOP = ROWS_SHOP;
export function svhoPlainWins(b: Building): [a0: number, a1: number, y0: number, y1: number][] { return rowsPlainWins(b); }
const HOUSE_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.recess, 3, 2, 0.7], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.35], w: 2 }];
const OFFICE_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.recess, 4, 1, 0.7], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.7], w: 1 }];
const WORKS_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.flush, 2], w: 1 }];
export const SVHO_TYPES: Record<string, BuildingType> = {
  plainterrace: { draw: rowsPlain, years: [1900, 1930], width: [5.4, 7.6], depth: [9, 10], floors: [2, 4], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  leadmansard: { draw: rowsMansard, years: [1900, 1915], width: [5.8, 8], depth: [9, 10], floors: [2, 3], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  orielhouse: { draw: rowsOriel, years: [1900, 1930], width: [6, 7.6], depth: [9, 10], floors: [3, 4], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  crowstepgable: { draw: rowsStep, years: [1900, 1920], width: [5.6, 7.4], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  tallhouse: { draw: rowsTall, years: [1905, 1930], width: [5, 6], depth: [9, 10], floors: [3, 4], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  lowhouse: { draw: rowsSmall, years: [1900, 1930], width: [5.4, 7.4], depth: [8, 10], floors: [2, 2], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  cornerterrace: { draw: rowsCorner, years: [1900, 1930], width: [8.4, 10.6], depth: [9, 11], floors: [2, 3], mats: ["stucco", "brick"], corner: "only", entries: HOUSE_ENTRIES },
  plaincornershop: { draw: rowsShop, years: [1900, 1930], width: [8.8, 10.6], depth: [9, 11], floors: [2, 3], mats: ["brick", "stucco"], shop: "always", corner: "only", entries: [{ e: [ENTRY.recess, 1, 1, 0.8], w: 1 }] },
  rowflats: { draw: rowsFlats, years: [1905, 1930], width: [9.6, 14], depth: [9, 11], floors: [3, 4], mats: ["brick", "stucco"], corner: "never", mid: true, entries: HOUSE_ENTRIES },
  backrow: { draw: rowsBack, years: [1900, 1930], width: [5, 8], depth: [8, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never" },
  limeoffice: { draw: officeLime, years: [1888, 1930], width: [9, 15], depth: [11, 15], floors: [5, 9], mats: ["stone"], corner: "may", mid: true, entries: OFFICE_ENTRIES },
  bronzeoffice: { draw: officeBronze, years: [1900, 1930], width: [9, 15], depth: [11, 15], floors: [5, 9], mats: ["stone"], corner: "may", mid: true, entries: OFFICE_ENTRIES },
  plainshed: { draw: shedPlain, years: [1890, 1930], width: [10, 26], depth: [10, 18], floors: [1, 2], mats: ["brick", "stucco"], corner: "may", entries: WORKS_ENTRIES },
  plainstore: { draw: shedStore, years: [1890, 1930], width: [10, 18], depth: [10, 15], floors: [2, 3], mats: ["brick"], corner: "may", entries: WORKS_ENTRIES },
};
