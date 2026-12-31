// Every building type of Otherwise, in one table, with the years, lots, storeys, materials and entrances that a city's contents choose by. Their drawers are in the other
// files here, and docs/surreal-buildings.md says what each is.
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { sbDusted } from "../../../src/streetblocks.ts";
import { ENTRY } from "../../../src/streetdoors.ts";
import { landAiring, landGate, landHall, landMill } from "./landmarks.ts";
import { officeBronze, officeLime } from "./offices.ts";
import { returnsCorner, returnsCubes, returnsGap, returnsLift, returnsNest, returnsStairs, returnsTower, returnsTurned, returnsUpside } from "./returns.ts";
import { rowsBack, rowsCorner, rowsFlats, rowsMansard, rowsOriel, rowsPlain, rowsShop, rowsSmall, rowsStep, rowsTall } from "./rows.ts";
import { shedPlain, shedStore } from "./sheds.ts";
import { slackBricks, slackChest, slackCloth, slackEgg, slackFront, slackLimp, slackLoaf, slackMelt, slackTimekeeper, slackWorn } from "./slackworks.ts";
import { wonderApple, wonderBoulder, wonderBrush, wonderComb, wonderCurtains, wonderDoor, wonderDrawers, wonderGap, wonderGlass, wonderHat, wonderHearth, wonderSmoke, wonderStair, wonderWindows } from "./wonders.ts";

const HOUSE_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.recess, 3, 2, 0.7], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.35], w: 2 }];
const OFFICE_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.recess, 4, 1, 0.7], w: 2 }, { e: [ENTRY.recess, 5, 1, 0.7], w: 1 }];
const WORKS_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.flush, 2], w: 1 }];
export const SURREAL_TYPES: Record<string, BuildingType> = {
  plainterrace: { draw: sbDusted(rowsPlain), years: [1900, 1930], width: [5.4, 7.6], depth: [9, 10], floors: [2, 4], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  leadmansard: { draw: sbDusted(rowsMansard), years: [1900, 1915], width: [5.8, 8], depth: [9, 10], floors: [2, 3], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  orielhouse: { draw: sbDusted(rowsOriel), years: [1900, 1930], width: [6, 7.6], depth: [9, 10], floors: [3, 4], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  crowstepgable: { draw: sbDusted(rowsStep), years: [1900, 1920], width: [5.6, 7.4], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  tallhouse: { draw: sbDusted(rowsTall), years: [1905, 1930], width: [5, 6], depth: [9, 10], floors: [3, 4], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  lowhouse: { draw: sbDusted(rowsSmall), years: [1900, 1930], width: [5.4, 7.4], depth: [8, 10], floors: [2, 2], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  cornerterrace: { draw: sbDusted(rowsCorner), years: [1900, 1930], width: [8.4, 10.6], depth: [9, 11], floors: [2, 3], mats: ["stucco", "brick"], corner: "only", entries: HOUSE_ENTRIES },
  plaincornershop: { draw: sbDusted(rowsShop), years: [1900, 1930], width: [8.8, 10.6], depth: [9, 11], floors: [2, 3], mats: ["brick", "stucco"], shop: "always", corner: "only", entries: [{ e: [ENTRY.recess, 1, 1, 0.8], w: 1 }] },
  rowflats: { draw: sbDusted(rowsFlats), years: [1905, 1930], width: [9.6, 14], depth: [9, 11], floors: [3, 4], mats: ["brick", "stucco"], corner: "never", mid: true, entries: HOUSE_ENTRIES },
  backrow: { draw: sbDusted(rowsBack), years: [1900, 1930], width: [5, 8], depth: [8, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never" },
  limeoffice: { draw: sbDusted(officeLime), years: [1888, 1930], width: [9, 15], depth: [11, 15], floors: [5, 9], mats: ["stone"], corner: "may", mid: true, entries: OFFICE_ENTRIES },
  bronzeoffice: { draw: sbDusted(officeBronze), years: [1900, 1930], width: [9, 15], depth: [11, 15], floors: [5, 9], mats: ["stone"], corner: "may", mid: true, entries: OFFICE_ENTRIES },
  plainshed: { draw: sbDusted(shedPlain), years: [1890, 1930], width: [10, 26], depth: [10, 18], floors: [1, 2], mats: ["brick", "stucco"], corner: "may", entries: WORKS_ENTRIES },
  plainstore: { draw: sbDusted(shedStore), years: [1890, 1930], width: [10, 18], depth: [10, 15], floors: [2, 3], mats: ["brick"], corner: "may", entries: WORKS_ENTRIES },
  // The impossible offices. Only those over an arcade have a door that the crew can reach.
  upsideoffice: { draw: sbDusted(returnsUpside), years: [1908, 1930], width: [12.5, 14], depth: [11, 15], floors: [5, 5], mats: ["stone"], corner: "never", mid: true },
  turnedoffice: { draw: sbDusted(returnsTurned), years: [1909, 1930], width: [15, 16.5], depth: [11, 15], floors: [5, 5], mats: ["stone"], corner: "never", mid: true, entries: OFFICE_ENTRIES },
  stairoffice: { draw: sbDusted(returnsStairs), years: [1889, 1930], width: [15, 16.5], depth: [11, 15], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  gapoffice: { draw: sbDusted(returnsGap), years: [1894, 1930], width: [14, 15.5], depth: [11, 15], floors: [8, 8], mats: ["stone"], corner: "never", mid: true, entries: OFFICE_ENTRIES },
  turningtower: { draw: sbDusted(returnsTower), years: [1896, 1930], width: [17, 18.5], depth: [15, 18], floors: [7, 7], mats: ["stone"], corner: "never", mid: true },
  cubefront: { draw: sbDusted(returnsCubes), years: [1892, 1930], width: [8.2, 9.2], depth: [11, 15], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  cornerstander: { draw: sbDusted(returnsCorner), years: [1898, 1930], width: [14, 15.5], depth: [14, 16], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  nestedarch: { draw: sbDusted(returnsNest), years: [1893, 1930], width: [16, 17.5], depth: [11, 15], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  liftoffice: { draw: sbDusted(returnsLift), years: [1899, 1930], width: [13, 14.5], depth: [11, 15], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  gravityhall: { draw: sbDusted(landHall), years: [1907, 1930], width: [15.4, 17], depth: [11, 15], floors: [5, 5], mats: ["stone"], corner: "never", mid: true },
  roadgateway: { draw: sbDusted(landGate), years: [1888, 1930], width: [6, 8], depth: [6, 10], floors: [3, 3], mats: ["stone"], corner: "only", entries: OFFICE_ENTRIES },
  mirrormill: { draw: sbDusted(landMill), years: [1890, 1930], width: [15, 18], depth: [17.5, 18.5], floors: [4, 4], mats: ["stone"], corner: "never", mid: true },
  airingtower: { draw: sbDusted(landAiring), years: [1905, 1930], width: [12, 14], depth: [12, 15], floors: [6, 6], mats: ["stone"], corner: "never", mid: true },
  // The impossible houses of the Rows.
  skygap: { draw: sbDusted(wonderGap), years: [1900, 1930], width: [5, 7.5], depth: [9, 10], floors: [2, 3], mats: ["brick"], corner: "never" },
  skydoor: { draw: sbDusted(wonderDoor), years: [1911, 1930], width: [5.8, 7.6], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never" },
  noonwindows: { draw: sbDusted(wonderWindows), years: [1904, 1930], width: [6.8, 7.6], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  appleshop: { draw: sbDusted(wonderApple), years: [1900, 1930], width: [8.8, 10.6], depth: [9, 11], floors: [2, 2], mats: ["brick", "stucco"], corner: "only" },
  combhouse: { draw: sbDusted(wonderComb), years: [1900, 1930], width: [5.4, 6.4], depth: [9, 10], floors: [3, 3], mats: ["brick"], corner: "never" },
  shavingbrush: { draw: sbDusted(wonderBrush), years: [1905, 1930], width: [5, 6], depth: [9, 10], floors: [3, 3], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  cloudglass: { draw: sbDusted(wonderGlass), years: [1900, 1930], width: [8.8, 10.6], depth: [9, 11], floors: [2, 2], mats: ["stucco", "brick"], corner: "only", entries: HOUSE_ENTRIES },
  drawerhouse: { draw: sbDusted(wonderDrawers), years: [1905, 1930], width: [5.2, 6], depth: [9, 10], floors: [4, 4], mats: ["stucco"], corner: "never", entries: HOUSE_ENTRIES },
  raisedroof: { draw: sbDusted(wonderHat), years: [1900, 1930], width: [5.4, 7.4], depth: [9, 10], floors: [2, 2], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  curtainhouse: { draw: sbDusted(wonderCurtains), years: [1900, 1930], width: [6.4, 7.4], depth: [9, 10], floors: [3, 3], mats: ["brick", "stucco"], corner: "never" },
  cubesmoke: { draw: sbDusted(wonderSmoke), years: [1900, 1930], width: [5.4, 7.6], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never", entries: HOUSE_ENTRIES },
  hangingboulder: { draw: sbDusted(wonderBoulder), years: [1903, 1930], width: [8.4, 10.6], depth: [9, 11], floors: [2, 2], mats: ["stucco", "brick"], corner: "only", entries: HOUSE_ENTRIES },
  enginehouse: { draw: sbDusted(wonderHearth), years: [1900, 1930], width: [6.4, 7.6], depth: [9, 10], floors: [2, 2], mats: ["stucco", "brick"], corner: "never", entries: HOUSE_ENTRIES },
  stairhall: { draw: sbDusted(wonderStair), years: [1900, 1930], width: [16.6, 18], depth: [16.6, 18], floors: [1, 1], mats: ["stucco"], corner: "may", mid: true },
  // The impossible works of the Slackworks.
  clothstore: { draw: sbDusted(slackCloth), years: [1890, 1930], width: [21, 23], depth: [11, 14], floors: [2, 2], mats: ["brick"], corner: "never" },
  limpworks: { draw: sbDusted(slackLimp), years: [1890, 1930], width: [20, 22], depth: [12, 15], floors: [2, 2], mats: ["brick"], corner: "never", entries: WORKS_ENTRIES },
  meltinghouse: { draw: sbDusted(slackMelt), years: [1890, 1930], width: [11, 12.2], depth: [10, 13], floors: [3, 3], mats: ["brick"], corner: "never" },
  timekeeper: { draw: sbDusted(slackTimekeeper), years: [1890, 1930], width: [11.5, 13], depth: [9.5, 13], floors: [2, 2], mats: ["brick"], corner: "never", entries: WORKS_ENTRIES },
  loafbakery: { draw: sbDusted(slackLoaf), years: [1890, 1930], width: [26, 28], depth: [12, 15], floors: [2, 2], mats: ["brick"], corner: "never", entries: WORKS_ENTRIES },
  cheststore: { draw: sbDusted(slackChest), years: [1890, 1930], width: [9.8, 11], depth: [10, 13], floors: [3, 3], mats: ["brick"], corner: "never" },
  egggasholder: { draw: sbDusted(slackEgg), years: [1890, 1930], width: [17.4, 18.5], depth: [18.3, 18.5], floors: [3, 3], mats: ["brick"], corner: "never" },
  wornhouse: { draw: sbDusted(slackWorn), years: [1890, 1930], width: [11, 12.2], depth: [11, 13], floors: [2, 2], mats: ["brick"], corner: "only", entries: WORKS_ENTRIES },
  proppedfront: { draw: sbDusted(slackFront), years: [1890, 1930], width: [14, 15.5], depth: [11, 14], floors: [2, 2], mats: ["brick"], corner: "never" },
  brickhouse: { draw: sbDusted(slackBricks), years: [1890, 1930], width: [13, 14.5], depth: [11, 14], floors: [2, 2], mats: ["brick"], corner: "only", entries: WORKS_ENTRIES },
};
