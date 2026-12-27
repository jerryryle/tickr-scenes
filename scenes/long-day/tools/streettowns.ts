// What is particular to each city whose streets tools/streethistory.ts builds: when it was founded, what its zoning
// admits, its booms and its fires, and what its builders and painters favoured.
import { INKWELL_HOUSES, INKWELL_ONCE, INKWELL_TOWN } from "./inktown.ts";
import { PVI_TALL, PVI_TOWER } from "../src/city-desert/palm-vista-look.ts";
import type { Building, Flank, Material } from "../src/streetbuild.ts";
import type { CBlock } from "../src/citygraph.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { RAVENSGATE_TOWN, RVT_HOUSES } from "./ravenstown.ts";
import { BKP_MARKS, BKP_ROOM } from "../src/city-brick/brickport-look.ts";
import { FFL_MARKS, FFL_ROOM } from "../src/city-brick/foundry-falls-look.ts";
import { MBK_MARKS, MBK_ROOM } from "../src/city-brick/millbrook-look.ts";
import { FOG_AT } from "../src/city-coastal/fogcrest-look.ts";
import { TPK_MARKS, TPK_ROOM } from "../src/city-coastal/twin-peaks-bay-look.ts";
import { SCL_BELLS } from "../src/city-coastal/seacliff-look.ts";
import { CDJ_MARKS, CDJ_ROOM } from "../src/city-mainstreet/cedar-junction-look.ts";
import { PUG_TOWERS } from "../src/city-port/puget-point-look.ts";
import { ELM_TOWERS } from "../src/city-mainstreet/elm-grove-look.ts";
import { PLE_YARDS } from "../src/city-mainstreet/pleasantville-look.ts";
import { MPF_MARKS, MPF_ROOM } from "../src/city-mainstreet/maple-falls-look.ts";
import { RAI_LAWNS } from "../src/city-port/rainier-bay-look.ts";
import { FYP_MARKS, FYP_ROOM } from "../src/city-port/ferryport-look.ts";
import { DGU_MARKS, DGU_ROOM } from "../src/city-desert/dry-gulch-look.ts";
import { RRK_SPIRES } from "../src/city-desert/red-rock-look.ts";
import { FUTURA_TOWN } from "./streetfairtown.ts";

export type HyZone = "houses" | "flats" | "shops" | "backstreet" | "downtown";
export interface HyBoom { from: number; to: number; zones: Partial<Record<HyZone, number>>; join: Partial<Record<HyZone, number>> }   // the share of a zone's lots it rebuilds, and how likely such a project takes the next lot too
export interface Town {
  founded: number; growth: number;            // the first streets' year, and the years each block further out took
  tract: number;                              // a tract's width, in blocks
  lots: [number, number]; least: number;      // the widths of its tracts' house lots, the early tracts' and the late ones', and the narrowest any may be
  fire?: { at: [number, number]; r: number; year: number };   // a fire that cleared everything within r blocks of a point (in metres)
  booms: HyBoom[];
  rows: number;                               // the share of house fronts one builder put up as a matching row
  lone?: number;                              // under 1, fewer of its first builders put up two or more houses alike (at 0.8, none)
  // The mills' own housing: the share of the house fronts beside the works (half the blocks round theirs, or more,
  // are industry) that a mill built as a row of one type.
  mills?: { type: string; share: number };
  mix: Record<HyZone, Record<string, number>>;   // what each zone admits: its types with their weights (a type's own years, widths, depths and floors in BUILDING_TYPES narrow them)
  empty: Record<HyZone, [string, number]>;       // what an empty lot is in each zone ("open": nothing, for the city's own pieces), and how many are
  paints?: Partial<Record<Material, HyPaints>>;  // its own paint and masonry, in place of HY_PAINTS'
  entries?: true;                                // whether its buildings have their types' own entrances (BuildingType.entries), or all plain doors
  piece?: [string, string];                      // a type whose shopfront is the city's own piece, and that piece's kind (tools/streets.ts)
  gone?: string[];                               // the kinds of the city's own pieces that went with its old buildings, and of the history's that its dressing has put its own in place of (tools/streets.ts)
  keep?: string[];                               // the kinds of its own buildings that fill a block, which is left as it is
  shows?: true;                                  // whether it is a theatre town, whose playhouses are hung with marquees and signs (tools/streetshows.ts)
  gardens?: true;                                // whether every block keeps back gardens in its middle, where a later town parks its cars behind the shops
  signs?: true;                                  // whether its shops and houses are hung with Metropolis Heights' signs, awnings, flowers, tanks and murals (tools/streetsigns.ts)
  clocks?: true;                                 // whether its shops, hotels and warehouses are hung with Grand Central's clocks, canopies, signs and train pictures (tools/streetclocks.ts)
  rays?: true;                                   // whether its shops and houses are hung with Empire Point's lit canopies, fans, wheels and pictures (tools/streetrays.ts)
  leaves?: true;                                 // whether its shops and houses are hung with New Harbor City's planted awnings, lanterns, signs and pictures (tools/streetleaves.ts)
  // What a denser city does its own way, where the defaults are a low city's (tools/streethistory.ts):
  high?: (zone: HyZone, year: number, core: number, north?: boolean) => number;   // its height limits (`north`: on a front that looks north), in place of hyHeight's
  plots?: Partial<Record<HyZone, [number, number]>>;             // the widths its shops' and offices' lots were first cut to
  through?: number;                              // the share of its downtown blocks whose buildings run through to the street behind
  widest?: number;                               // the most metres of front a project puts together downtown (42)
  slim?: number;                                 // the most storeys a building has for each metre of its front
  flats?: number;                                // how far from downtown, in blocks, its flats reach (2.6), and it has them along its shopping streets too
  corners?: HyZone;                              // the zone of the corner lots of its streets of houses
  masonry?: number;                              // the share of its brick or stone houses that are brick
  accents?: number[];                            // the colours of its doors and shop signs, in place of HY_MUTED and HY_ACCENTS
  // Yards that fire bricks of different colours: until `until`, a tract buys from one of them, and its walls take that yard's colours.
  kilns?: { until: number; loyal: number; of: Partial<Record<Material, { walls: number[]; trims: number[] }>>[] };
  roofs?: [number, number[]][];                  // its roofs' colours, each list until its year, in place of HY_ROOFS
  trades?: Record<string, string>;               // the types some facilities' trades take, over hyFacType's
  // A quarter whose own people built and altered it: where it is (metres), the types they put up (and on the streets of houses, `homes`, where those differ) and how many of its shop fronts'
  // and house fronts' lots are theirs, and its paint and masonry.
  quarter?: { at: (x: number, z: number) => boolean; mix: Record<string, number>; homes?: Record<string, number>; part: { shops: number; houses: number }; paints?: Partial<Record<Material, HyPaints>>;
    from?: number; first?: number; plots?: [number, number]; high?: (zone: HyZone, year: number, core: number) => number; spare?: number; accents?: number[] };   // the year its land was first built on, the same for its houses too and in place of its tract's, the widths its shops' and offices' lots were cut to, its own height limits, and, where it is protected, the share of each boom that still reaches it, and the colours of its doors and signs
  // The streets beside the works (blocks with at least this share of industry round them): the types that grew there, and their share of the lots.
  beside?: { near: number; mix: Record<string, number>; homes?: Record<string, number>; part: { shops: number; houses: number } };
  // Doors moved along their front, in metres, from before a column of the elevated railway (test/doorways.ts finds them), by block and side.
  doors?: Record<string, number>;
  // The same for a door whose building draws the way in to it, which moves with it.
  ways?: Record<string, number>;
  clear?: [number, number, number][];            // where the city's own landmarks stand, x, z and radius in metres: the lots there are left open
  forecourt?: [number, number];                  // how far back its shops, flats and offices stand, in metres, where other towns build up to the pavement
  wide?: true;                                   // whether its houses are wide enough for a door anywhere along the front, where others have it at one end
  pools?: number;                                // the share of its house blocks with a pool in the middle
  palms?: true;                                  // whether its buildings are hung with Palm Vista's stars, neon words, posters and globe lamps (tools/streetpalms.ts)
  springs?: true;                                // whether its buildings are hung with Saguaro Springs' signs, murals, lanterns, chillies and flowers (tools/streetsprings.ts)
  // What a town whose page sets its own periods and trades answers for itself (tools/ravenstown.ts): the buildings of a front (which then
  // builds the back rows of a hill town's lots too), the blocks it fills beside those of houses, shops and offices, the kinds of its old buildings that go
  // with them, and the blocks that keep no garden trees in the middle.
  front?: (plan: CityPlan, B: CBlock, F: { side: number; lo: number; hi: number; ends: [Flank, Flank]; depth: number }) => Building[];
  takes?: (plan: CityPlan, B: CBlock) => boolean; clears?: string[]; bare?: (plan: CityPlan, B: CBlock) => boolean;
  treeless?: (plan: CityPlan, street: number) => boolean;   // the streets whose pavements have no trees
  neon?: true;                                   // whether its buildings are hung with Sun Mesa's neon words, bulbs, roof letters and pictures (tools/streetneon.ts)
  rock?: true;                                   // whether its buildings are hung with signs and lanterns, and Red Rock's with pictures (tools/streetledges.ts)
  // What Inkwell's own laws ask (tools/inktown.ts):
  zone?: (district: string, fac: string) => HyZone | undefined;  // the zone of all of a block's fronts, over the rules above; a town that gives it has its industry built up too
  seam?: (street: string, x: number, z: number) => number;       // how far back, in metres, the fronts of a block at (x, z) must stand from a street; 0 for no such rule
  margin?: (zone: HyZone, year: number, type: string, w: number) => number;   // the blank ground a building on a lot w wide leaves on either side
  only?: (street: string, x: number, z: number, zone: HyZone, year: number) => string | undefined;   // the type a lot must have, where one is given
  whole?: Record<string, string>;                // the types of the trades that take several lots, by facility
  often?: string[];                              // types that may stand on every front of a block, though HY_ONCE has them once on it
  weigh?: (type: string, B: CBlock, side: number, stood: ReadonlySet<string>, ring: boolean) => number;   // what a type's weight is multiplied by on a side of a block, given the types that stand there (each as its name, and as its name and side) and whether the side faces a circus
  sliver?: number;   // the shortest front (m) that is built on, on a block that is not square: 5 by default
  shade?: number;   // the ground to a tree (m2) in what the buildings of a block that is not square leave open: 420 by default
  circus?: boolean;   // the sides that face a circus are built before the others, so that each has a front of its own
  finish?: (B: CBlock, built: Building[]) => void;   // a last change to a block's buildings, before they are written
}
export const TOWNS: Record<string, Town> = {
  "sketch-inkwell": INKWELL_TOWN,
  "fair-futura": FUTURA_TOWN,
  "coastal-fogcrest": {
    entries: true, founded: 1858, growth: 6.4, tract: 3.4, lots: [7.4, 11.8], least: 6.6,
    plots: { downtown: [12, 19], shops: [7.4, 15], backstreet: [13, 18] }, through: 0.1, widest: 40, slim: 0.4, flats: 1.4, masonry: 0.3,
    // (The Lantern Law of 1904: a building of more than four storeys shows a lamp at its top, for the ships. None passed the bridge's towers until 1968, and few do now.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return 4;
      if (zone === "shops") return year < 1946 ? 4 : 3;
      if (zone === "backstreet") return 4;
      return Math.round(year < 1904 ? 4 : year < 1968 ? 4 + 6 * core : 5 + 8 * core);
    },
    booms: [
      { from: 1868, to: 1890, zones: { houses: 0.2, flats: 0.22, shops: 0.3, backstreet: 0.26, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.4, downtown: 0.5 } },
      { from: 1894, to: 1930, zones: { houses: 0.32, flats: 0.32, shops: 0.32, backstreet: 0.22, downtown: 0.4 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.36, downtown: 0.6 } },
      { from: 1948, to: 1976, zones: { houses: 0.22, flats: 0.24, shops: 0.24, backstreet: 0.14, downtown: 0.28 }, join: { houses: 0.05, flats: 0.45, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
      { from: 1992, to: 2023, zones: { houses: 0.22, flats: 0.24, shops: 0.22, backstreet: 0.2, downtown: 0.28 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { captainhouse: 9, stickhouse: 10, witchhat: 12, shingleheap: 12, lodgehouse: 9, talecottage: 9, raftershouse: 10, mistbarn: 9, glowhouse: 9 },
      flats: { stickhouse: 4, witchhat: 4, shingleheap: 4, lodgehouse: 2, mistbarn: 5, glowhouse: 5, raftershouse: 3, turretflats: 11, stairflats: 11, timberflats: 11 },
      shops: { wharfstore: 12, baystore: 13, tilestore: 11, tudorshops: 10, beamstore: 11, shedstore: 9, prismstore: 10, oysterbar: 5, turrethotel: 3, choirhall: 2, sailloft: 4, smokehouse: 4, boatshed: 4 },
      backstreet: { sailloft: 9, smokehouse: 8, boatshed: 9, shedstore: 3, wharfstore: 2 },
      downtown: { baystore: 3, tilestore: 2, turrethotel: 10, lampblock: 11, organtower: 10, redwoodoffice: 10, cliffterrace: 9, fogglass: 9, bentwoodtower: 9, choirhall: 2 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    accents: [0xd8402a, 0xf2b52c, 0x1f6f70, 0x7a4a80, 0xfaf0d8, 0x2f4a7a, 0x9c2438, 0x3f8f68],
    trades: { hotel: "turrethotel", bigBox: "beamstore", bar: "oysterbar", sportsBar: "oysterbar", restaurant: "oysterbar", diner: "beamstore", iceCream: "tilestore", cornerStore: "baystore", gym: "shedstore", hardware: "wharfstore", autoShop: "shedstore", dealership: "beamstore", laundromat: "tilestore", electronicsStore: "prismstore", grocery: "beamstore", arcade: "tilestore", theater: "choirhall", concertHall: "choirhall", school: "choirhall", library: "choirhall", hospital: "choirhall", bank: "lampblock" },
    roofs: [[1900, [0x4a4348, 0x5a4540, 0x3f4f50]], [1960, [0x4d3a3f, 0x5f5248, 0x3f5a4c]], [2100, [0x3d424b, 0x6a5a4c, 0x54666a]]],
    // (The Paint Rule of 1889: a house has to be found in the fog, so it may not wear its neighbour's colour.)
    paints: {
      wood: [[1945, { walls: [0x2a8a8c, 0xa8384e, 0xe0a536, 0x4464b4, 0x8a559c, 0x5f9450, 0xe07a66, 0x3a5a6a], trims: [0xfaf0d8, 0xf2d48c, 0x2b2f45, 0xe8e0d0] }],
        [2100, { walls: [0x7a5240, 0x9a6a48, 0x5a4a44, 0x3f6a6c, 0xb8886a, 0x8a8478, 0x9c3a34], trims: [0x2b2f33, 0xf4ecd8, 0xd8402a] }]],
      shingle: [[1945, { walls: [0x3f6f70, 0x8a4438, 0xb88a4c, 0x5a5f7a, 0x6f7f58, 0x9a6a78], trims: [0xfaf0d8, 0x2b2f45, 0xf2d48c] }], [2100, { walls: [0x9a8a78, 0x6a5a50, 0xb09a80, 0x54707a, 0x8a4a3c], trims: [0xf4ecd8, 0x2b2f33, 0xd8402a] }]],
      stucco: [[2100, { walls: [0xe8d8b8, 0xd8a890, 0xc8d0c0, 0xe0c080, 0xb8c4d0], trims: [0x5a3a30, 0x2a4a4c, 0x7a3040] }]],
      brick: [[2100, { walls: [0x9a4a40, 0xb87058, 0x7a4048], trims: [0xf0e4c8, 0x2a5a5c, 0xe8c070] }]],
      stone: [[2100, { walls: [0xb8b0a8, 0xa0a4a8, 0xc8b8a0, 0x98a89c], trims: [0xf0e8d8, 0x8a3440, 0x3a5a5c] }]],
      metal: [[2100, { walls: [0x4a6a6c, 0x8a3a34, 0x7a8488], trims: [0xf0e8d8, 0x2b2f33] }]],
      glass: [[2100, { walls: [0x7fa0a8, 0x8ab0a8, 0x90a0b8], trims: [0x3a3f44, 0xd8402a, 0x7a5240] }]],
    },
    clear: [[FOG_AT.hall[0], FOG_AT.hall[1], 9], [FOG_AT.round[0], FOG_AT.round[1], 9], [FOG_AT.bridge[0], FOG_AT.bridge[1], 6]],
    rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["oysterbar", "choirhall"],
  },
  "coastal-golden-hollow": {
    entries: true, founded: 1850, growth: 7, tract: 3.4, lots: [7.8, 12.6], least: 6.8,
    plots: { downtown: [12, 19], shops: [7.6, 16.4], backstreet: [14, 20] }, through: 0.1, widest: 40, slim: 0.36, flats: 1.2, masonry: 0.4,
    // (The Sun Rule of 1911: no building may shade its neighbour's vines at noon, so houses stay at two storeys, shops at three, and only the plaza's middle climbs.)
    high: (zone, year, core) => {
      if (zone === "houses") return year < 1911 ? 3 : 2;
      if (zone === "flats") return year < 1990 ? 3 : 4;
      if (zone === "shops") return 3;
      if (zone === "backstreet") return 3;
      return Math.round(year < 1911 ? 4 : 4 + 6 * core);
    },
    booms: [
      { from: 1872, to: 1892, zones: { houses: 0.2, flats: 0.2, shops: 0.32, backstreet: 0.34, downtown: 0.32 }, join: { houses: 0.04, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1906, to: 1930, zones: { houses: 0.3, flats: 0.34, shops: 0.34, backstreet: 0.26, downtown: 0.42 }, join: { houses: 0.04, flats: 0.4, shops: 0.3, backstreet: 0.45, downtown: 0.6 } },
      { from: 1948, to: 1972, zones: { houses: 0.28, flats: 0.28, shops: 0.24, backstreet: 0.14, downtown: 0.26 }, join: { houses: 0.04, flats: 0.45, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1982, to: 2023, zones: { houses: 0.22, flats: 0.26, shops: 0.24, backstreet: 0.24, downtown: 0.3 }, join: { houses: 0.04, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
    ],
    rows: 0.01, lone: 0.8,
    mix: {
      houses: { ranchoverandah: 14, cisternhouse: 8, vintnerhouse: 10, orchardcottage: 11, loggiavilla: 11, courthouselet: 14, breezehouse: 11, barrelhouse: 9, fieldstonenew: 10 },
      flats: { cisternhouse: 3, vintnerhouse: 4, orchardcottage: 3, loggiavilla: 5, courthouselet: 4, barrelhouse: 4, fieldstonenew: 4, arcadeflats: 12, patioflats: 11, vineflats: 11 },
      shops: { haystore: 10, stonestore: 12, arcadestore: 13, tiledeco: 9, fruitstand: 5, ranchmarket: 11, tastingroom: 12, cellarbar: 5, harvestbank: 3, springshotel: 3, missionhall: 1.6, packingshed: 3, stonewinery: 5, dryingkiln: 4, presshouse: 5 },
      backstreet: { packingshed: 10, stonewinery: 14, dryingkiln: 8, presshouse: 18, tastingroom: 2 },
      downtown: { stonestore: 3, arcadestore: 4, springshotel: 9, harvestbank: 8, fruitexchange: 26, brisetower: 10, pergolablock: 10, sunladder: 10, missionhall: 1.6 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The streets beside the packing rows and the cellars.)
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.25 }, mix: { packingshed: 8, stonewinery: 8, dryingkiln: 7, presshouse: 6 }, homes: { cisternhouse: 8, orchardcottage: 7, barrelhouse: 5 } },
    accents: [0x7b2d4b, 0xe0a83a, 0x6f7f3a, 0x2f6f78, 0xc0502a, 0xf0e2c0, 0x4a5a3a, 0x8a4a2a],
    trades: { hotel: "springshotel", bigBox: "ranchmarket", bar: "cellarbar", sportsBar: "cellarbar", restaurant: "tastingroom", diner: "fruitstand", iceCream: "fruitstand", cornerStore: "stonestore", gym: "tiledeco", hardware: "haystore", autoShop: "ranchmarket", dealership: "ranchmarket", laundromat: "tiledeco", electronicsStore: "tiledeco", grocery: "ranchmarket", arcade: "tiledeco", theater: "missionhall", concertHall: "missionhall", school: "missionhall", library: "missionhall", hospital: "missionhall", bank: "harvestbank" },
    roofs: [[1910, [0x8a5a3e, 0x7a6a55, 0x9c4a32]], [1950, [0xb5623c, 0xa8522f, 0x8f4f36]], [2100, [0x7a6a55, 0xb5623c, 0x8a8a78, 0x5a5044]]],
    paints: {
      wood: [[1945, { walls: [0xf0e4c4, 0x9c4a32, 0xe3c07e, 0x8f9a72, 0xc98550, 0xb8c4b4, 0xe8b89a], trims: [0xfaf2dc, 0x4a5a3a, 0x7b2d4b, 0x5a3f2e] }], [2100, { walls: [0xb07a4c, 0x8a5f42, 0xd8c8a4, 0x6f7a5c, 0x9c5a3c], trims: [0x3a3430, 0xf4ead0, 0xe0a83a] }]],
      stucco: [[1945, { walls: [0xf5ead0, 0xe8c08a, 0xd9a27c, 0xe9cf95, 0xd08a60, 0xf0d8b4], trims: [0x8a4a2e, 0x2f5a5c, 0x6f7f3a, 0x7b2d4b] }], [2100, { walls: [0xf0e2c4, 0xd8b088, 0xc47f4f, 0xc8c0a0, 0xe0b878], trims: [0x4a3f34, 0x2f6f78, 0xf4ead0] }]],
      stone: [[2100, { walls: [0xc8b48c, 0xb09a78, 0xd8c8a0, 0xa89470, 0xbfae98], trims: [0xf0e4c8, 0x7b2d4b, 0x4a5a3a] }]],
      brick: [[2100, { walls: [0xb0603c, 0x9c4a32, 0xc88a60], trims: [0xf0e2c0, 0x4a5a3a] }]],
      metal: [[2100, { walls: [0xa8a890, 0x8a4a34, 0xc8b88c, 0x6f7a68], trims: [0x3a3430, 0xf0e2c0] }]],
      glass: [[2100, { walls: [0x9ab0a4, 0xa8b498], trims: [0x5a3f2e, 0x3a3430] }]],
    },
    rock: true, wide: true, forecourt: [0, 1.4], gardens: true, often: ["cellarbar", "missionhall"],
  },
  "coastal-twin-peaks-bay": {
    entries: true, founded: 1843, growth: 8, tract: 3.2, lots: [6.8, 11.4], least: 6.2,
    plots: { downtown: [13, 20], shops: [7.4, 15.4], backstreet: [13, 19] }, through: 0.1, widest: 40, slim: 0.6, flats: 1.6, masonry: 0.4,
    // (The View Law of 1907: no roof may stand above the pavement of the next street up, so only the level quarter by the water has towers.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return year < 1907 ? 3 : 4;
      if (zone === "shops") return Math.round(3 + core);
      if (zone === "backstreet") return 4;
      return Math.round(year < 1950 ? 4 + 5 * core : 5 + 9 * core);
    },
    booms: [
      { from: 1871, to: 1903, zones: { houses: 0.34, flats: 0.3, shops: 0.34, backstreet: 0.34, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.4, downtown: 0.4 } },
      { from: 1908, to: 1938, zones: { houses: 0.3, flats: 0.32, shops: 0.32, backstreet: 0.24, downtown: 0.4 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.4, downtown: 0.5 } },
      { from: 1950, to: 1976, zones: { houses: 0.24, flats: 0.26, shops: 0.22, backstreet: 0.14, downtown: 0.3 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1988, to: 2023, zones: { houses: 0.28, flats: 0.26, shops: 0.28, backstreet: 0.16, downtown: 0.3 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.015, lone: 0.55,
    mix: {
      houses: { merchantcasa: 9, tinlookout: 12, balconyhouse: 11, tilefront: 11, keelhouse: 10, stairhouse: 14, terracebox: 11, colourbox: 8, lanternloft: 10 },
      flats: { merchantcasa: 3, tinlookout: 4, balconyhouse: 4, tilefront: 5, keelhouse: 3, colourbox: 4, lanternloft: 4, cablerow: 16, tileflats: 18, stepflats: 10 },
      shops: { quaystore: 11, tinstore: 12, tilearcade: 13, curvedstore: 10, terracecafe: 6, vaultmarket: 10, paintedshop: 13, sailorsbar: 5, tilehotel: 6, wedgetower: 5, bayterraces: 3, harbourhall: 1.6, cablehouse: 3, copperstore: 3, networks: 3 },
      backstreet: { cablehouse: 11, copperstore: 10, networks: 11, tinstore: 2, quaystore: 2 },
      downtown: { quaystore: 3, tilearcade: 3, customsblock: 10, wedgetower: 12, tilehotel: 13, bayterraces: 10, mosaictower: 16, lookouttower: 10, harbourhall: 1.6 },
    },
    empty: { houses: ["yard", 0.05], flats: ["yard", 0.03], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The streets beside the cable houses and the quays.)
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.35 }, mix: { cablehouse: 7, copperstore: 7, networks: 7, sailorsbar: 2 }, homes: { tinlookout: 8, cablerow: 2, tilefront: 5, colourbox: 5 } },
    accents: [0xe8b030, 0xc83a4a, 0x2f7f9a, 0x3f9a6a, 0xf0ead8, 0xe8703a, 0x6a4a9a, 0x1f4a6a],
    trades: { hotel: "tilehotel", bigBox: "vaultmarket", bar: "sailorsbar", sportsBar: "sailorsbar", restaurant: "terracecafe", diner: "terracecafe", iceCream: "terracecafe", cornerStore: "tinstore", gym: "vaultmarket", hardware: "tinstore", autoShop: "vaultmarket", dealership: "vaultmarket", laundromat: "curvedstore", electronicsStore: "curvedstore", grocery: "vaultmarket", arcade: "curvedstore", theater: "curvedstore", concertHall: "harbourhall", school: "harbourhall", library: "harbourhall", hospital: "harbourhall", bank: "quaystore" },
    roofs: [[1906, [0xa8483a, 0x6a7a80, 0x8a5a48]], [1948, [0xb5583c, 0x5a6a70, 0x7f8a84]], [2100, [0x6f7a7e, 0x3f4a50, 0xb0683f, 0x9aa4a4]]],
    // (Ships' paint: whatever colour was left over from the last hull.)
    paints: {
      metal: [[1912, { walls: [0xd8a030, 0x3f8f9a, 0xc8503a, 0x6fa070, 0xe8c8a0, 0x4a6f9a, 0xd87a8a, 0x8a5a7a], trims: [0xf6f0e0, 0x2f4454, 0xf0c848] }], [2100, { walls: [0xe8b838, 0x2f7f8a, 0xd8553a, 0x5a9a5f, 0x7a5a9a, 0xe88a9a, 0x2f4a5a, 0xf0e8d8], trims: [0x2b3238, 0xf6f0e0, 0xe8b030] }]],
      tile: [[2100, { walls: [0x4a7fae, 0xf0ead8, 0x5f9a80, 0xe0b860, 0x2f5f8a, 0xc88a6a], trims: [0xf6f2e6, 0x2f4a6a, 0xd8a83c] }]],
      stucco: [[1900, { walls: [0xe8c890, 0xd89a7a, 0xf0e4c8, 0x9ab8b0, 0xd8b0a0], trims: [0xf6f0e0, 0x5a4a40, 0x2f5a5c] }], [2100, { walls: [0xf0e4cc, 0xe8b8a0, 0x9fc4c0, 0xf0d488, 0xc8a0b0], trims: [0x3a4a54, 0xf6f0e0, 0xc83a4a] }]],
      wood: [[2100, { walls: [0xb8643a, 0x4a7f7a, 0xd8b060, 0x8a4a50], trims: [0xf4ecd8, 0x2f4454] }]],
      concrete: [[2100, { walls: [0xd0c8b8, 0xe4dccc, 0xb8b4aa, 0xd8bca0], trims: [0x2f7f9a, 0xc8503a, 0xf0ead8, 0xe8b030] }]],
      brick: [[2100, { walls: [0xa8583c, 0xb8704a, 0x8a4a3a], trims: [0xf0e4c8, 0x2f4454] }]],
      stone: [[2100, { walls: [0xc4b8a4, 0xa8a090, 0xd8ccb4], trims: [0xf4ecd8, 0x2f5a5c] }]],
      glass: [[2100, { walls: [0x8ab0ba, 0x9abfc0], trims: [0x2b3238, 0xe8b030, 0xf0ead8] }]],
    },
    clear: TPK_MARKS.map(([x, z, , kind]) => [x, z, TPK_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1], gardens: true, often: ["sailorsbar", "harbourhall"],
  },
  "coastal-seacliff": {
    entries: true, founded: 1790, growth: 10, tract: 3.4, lots: [7.2, 12], least: 6.4,
    plots: { downtown: [11, 17], shops: [7.4, 14.6], backstreet: [13, 18] }, through: 0.1, widest: 40, slim: 0.5, flats: 1.6, masonry: 1,
    // (The Lighthouse Rule of 1838: every wall on the sea side is whitewashed, and nothing hides the lamp, so houses stop at three storeys and hotels at seven.)
    high: (zone, year, core) => {
      if (zone === "houses") return year < 1880 ? 2 : 3;
      if (zone === "flats") return year < 1950 ? 3 : 4;
      if (zone === "shops") return year < 1880 ? 2 : Math.round(3 + core);
      if (zone === "backstreet") return 3;
      return Math.round(4 + 3 * core);
    },
    booms: [
      { from: 1834, to: 1874, zones: { houses: 0.24, flats: 0.24, shops: 0.32, backstreet: 0.36, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.2, backstreet: 0.4, downtown: 0.4 } },
      { from: 1882, to: 1930, zones: { houses: 0.3, flats: 0.32, shops: 0.34, backstreet: 0.3, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.26, backstreet: 0.4, downtown: 0.5 } },
      { from: 1950, to: 1974, zones: { houses: 0.26, flats: 0.28, shops: 0.26, backstreet: 0.14, downtown: 0.3 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1984, to: 2023, zones: { houses: 0.3, flats: 0.3, shops: 0.28, backstreet: 0.14, downtown: 0.32 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.01, lone: 0.7,
    mix: {
      houses: { cubehouse: 9, vaulthouse: 10, captaincasa: 11, dovecotehouse: 10, millhouse: 8, domevilla: 11, stonetower: 8, whitemodern: 11, cliffglass: 11 },
      flats: { cubehouse: 3, vaulthouse: 3, captaincasa: 4, dovecotehouse: 3, domevilla: 4, whitemodern: 4, cliffglass: 4, archflats: 12, balconyflats: 11, terracesteps: 12 },
      shops: { arcadewhite: 8, gablefront: 12, vaultshop: 10, loggiastore: 12, seataverna: 6, rationalshop: 11, shellmarket: 10, prismgallery: 12, harbourstoa: 5, domehotel: 6, whitestair: 3, brisehotel: 9, glasscliff: 9, belfryhall: 1.6, winecanava: 4, tomatoworks: 4, boatvaults: 4 },
      backstreet: { winecanava: 10, tomatoworks: 10, boatvaults: 10, vaultshop: 2, arcadewhite: 1 },
      downtown: { harbourstoa: 10, domehotel: 10, whitestair: 10, brisehotel: 10, glasscliff: 11, loggiastore: 3, belfryhall: 1.6 },
    },
    empty: { houses: ["yard", 0.06], flats: ["yard", 0.03], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.3 }, mix: { winecanava: 8, tomatoworks: 8, boatvaults: 8 }, homes: { stonetower: 6, vaulthouse: 8, dovecotehouse: 5 } },
    // (The Old Harbour, by the first landing: its stone was standing before the Lighthouse Rule, which binds new walls only, so it was never whitewashed. The town has protected it since.)
    quarter: {
      at: (x, z) => x > -620 && x < -200 && z > 270 && z < 560, part: { shops: 0.94, houses: 0.96 }, spare: 0.12, plots: [7.4, 17],
      mix: { vaultshop: 12, arcadewhite: 6, gablefront: 5, seataverna: 6, boatvaults: 9, winecanava: 6, belfryhall: 1.4, harbourstoa: 2 },
      homes: { stonetower: 13, vaulthouse: 9, dovecotehouse: 8, millhouse: 5, captaincasa: 3 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        stucco: [[2100, { walls: [0xd2a878, 0xc89468, 0xdcbc8c, 0xb8866a, 0xd8b090], trims: [0x5a4a3a, 0x7a3f2c, 0x3f5a50, 0xe8dcc0] }]],
        stone: [[2100, { walls: [0xc8a884, 0xb89a80, 0xd8c4a0, 0xa88c7c], trims: [0x5a4a3a, 0x7a3f2c, 0x3f5a50] }]],
      },
    },
    accents: [0x1f5fae, 0x2f86c8, 0xe0a83a, 0xd6317e, 0x3f8f7a, 0xc8553a, 0xf6f3ea, 0x7a5a9a],
    trades: { hotel: "domehotel", bigBox: "shellmarket", bar: "seataverna", sportsBar: "seataverna", restaurant: "seataverna", diner: "seataverna", iceCream: "vaultshop", cornerStore: "gablefront", gym: "shellmarket", hardware: "vaultshop", autoShop: "shellmarket", dealership: "shellmarket", laundromat: "rationalshop", electronicsStore: "prismgallery", grocery: "shellmarket", arcade: "rationalshop", theater: "rationalshop", concertHall: "belfryhall", school: "belfryhall", library: "belfryhall", hospital: "belfryhall", bank: "loggiastore" },
    roofs: [[1930, [0xe6dcc6, 0xc8683f, 0xd8ccb0]], [2100, [0xefe7d6, 0xb8b4a8, 0xc8683f]]],
    // (White is the rule; the captains' streets and the cellars keep their washes of rose, ochre and sea blue, and the stone its own colour.)
    paints: {
      stucco: [[1900, { walls: [0xfffaec, 0xf8f8f2, 0xf6d8b0, 0xfffaec, 0xf0b8a0, 0xf8f8f2, 0xf0d488, 0xbcd8e8], trims: [0x1f5fae, 0x2f86c8, 0x3f8f7a, 0xb8503a] }], [2100, { walls: [0xfffaec, 0xf8f8f2, 0xfceac6, 0xf4f0e4, 0xcfe2ee, 0xfad0c0], trims: [0x1f5fae, 0x35505f, 0xc88a4a, 0x2f86c8] }]],
      stone: [[2100, { walls: [0xc8a884, 0xb89a80, 0xd8c4a0, 0xa88c7c], trims: [0xfffaec, 0x1f5fae] }]],
      concrete: [[2100, { walls: [0xf4f0e4, 0xe4dccc, 0xd8d0c0], trims: [0x1f5fae, 0xe0a83a, 0x3f8f7a] }]],
      tile: [[2100, { walls: [0xf4f0e4, 0x9fc4dc, 0xf0d8a8], trims: [0x1f5fae, 0xc8553a] }]],
      metal: [[2100, { walls: [0xb8c0bc, 0xc88a5a, 0x8fb0bc], trims: [0xfffaec, 0x1f5fae] }]],
      wood: [[2100, { walls: [0x2f86c8, 0xb8804c, 0x3f8f7a], trims: [0xfffaec, 0x1f4a7a] }]],
      glass: [[2100, { walls: [0x8fb8c8, 0xa4c4cc], trims: [0xfffaec, 0x35505f, 0xc88a4a] }]],
    },
    clear: SCL_BELLS.map(([x, z]) => [x, z, 4.5]), rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["seataverna", "belfryhall"],
  },
  "mainstreet-elm-grove": {
    entries: true, founded: 1836, growth: 7, tract: 3.4, lots: [8, 13], least: 6.8,
    plots: { downtown: [12, 19], shops: [7.6, 16], backstreet: [14, 20] }, through: 0.1, widest: 42, slim: 0.4, flats: 1.4, masonry: 0.8,
    // (The Trustees' Covenant of 1866: brick or stone toward the street, a slate roof over it, and nothing taller than the elms and the chapel but on the college's own quads.)
    high: (zone, year, core) => zone === "houses" ? 3 : zone === "flats" ? 4 : zone === "shops" ? 3 : zone === "backstreet" ? 3 : Math.round(3 + 4 * core),
    booms: [
      { from: 1866, to: 1890, zones: { houses: 0.22, flats: 0.24, shops: 0.28, backstreet: 0.3, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1904, to: 1932, zones: { houses: 0.4, flats: 0.5, shops: 0.48, backstreet: 0.24, downtown: 0.5 }, join: { houses: 0.05, flats: 0.6, shops: 0.28, backstreet: 0.45, downtown: 0.6 } },
      { from: 1946, to: 1972, zones: { houses: 0.3, flats: 0.3, shops: 0.28, backstreet: 0.2, downtown: 0.36 }, join: { houses: 0.05, flats: 0.45, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1990, to: 2023, zones: { houses: 0.15, flats: 0.26, shops: 0.24, backstreet: 0.24, downtown: 0.28 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { foundercape: 9, porticohouse: 9, deanvilla: 11, queensporch: 11, tudorhouse: 14, professorbungalow: 13, colonialbrick: 8, facultymodern: 11, atriumhouse: 11 },
      flats: { porticohouse: 3, deanvilla: 4, queensporch: 4, tudorhouse: 3, colonialbrick: 3, atriumhouse: 4, frathouse: 11, collegeflats: 11, dormblocks: 12 },
      shops: { bookrow: 11, gothicshop: 13, varsityfront: 11, coffeegable: 9, campusarcade: 9, pavilionshop: 11, librarycafe: 12, alumnitavern: 5, classicbank: 5, collegehall: 2.5, glassforum: 2, campushall: 2, pressworks: 3, labshed: 4, makerworks: 4 },
      backstreet: { pressworks: 9, labshed: 9, makerworks: 9, bookrow: 2 },
      downtown: { bookrow: 2, gothicshop: 3, collegehall: 12, quadhotel: 16, classicbank: 6, sciencetower: 16, glassforum: 12, campushall: 2 },
    },
    empty: { houses: ["yard", 0.06], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.03] },
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.25 }, mix: { pressworks: 8, labshed: 8, makerworks: 8 }, homes: { foundercape: 6, professorbungalow: 8, colonialbrick: 5 } },
    // (The Seminary Yard, the first streets by the seminary's farm: its painted brick and boards stood before the Trustees' Covenant, which binds new walls only. Its own charter has kept it since.)
    quarter: {
      at: (x, z) => x > 260 && x < 430 && z > 195 && z < 425, part: { shops: 0.94, houses: 0.96 }, spare: 0.12, plots: [9, 18],
      mix: { bookrow: 12, alumnitavern: 9, campushall: 5, coffeegable: 3, pressworks: 4 },
      homes: { foundercape: 13, porticohouse: 11, deanvilla: 3 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        brick: [[2100, { walls: [0xe6cfa0, 0xd99e80, 0xc9886a, 0xe8dcc0, 0xb9a47c], trims: [0x2f4a3c, 0xf6f1e2, 0x4a3428, 0x2f3a45] }]],
        wood: [[2100, { walls: [0xe6cc88, 0xb4c0a4, 0xd8a888, 0xe8dcc0, 0xa8b4b4], trims: [0x2f4a3c, 0xf6f1e2, 0x4a3428] }]],
        stone: [[2100, { walls: [0xc9b48e, 0xb8a888, 0xd8c8a4], trims: [0x2f4a3c, 0xf6f1e2, 0x4a3428] }]],
      },
    },
    accents: [0x8c1f30, 0xe3b23c, 0x1f5a44, 0x2f4468, 0xf0ead8, 0x7a5236, 0x4a6a7a, 0xb85a3e],
    trades: { hotel: "quadhotel", bigBox: "pavilionshop", bar: "alumnitavern", sportsBar: "alumnitavern", restaurant: "coffeegable", diner: "coffeegable", iceCream: "coffeegable", cornerStore: "bookrow", gym: "varsityfront", hardware: "bookrow", autoShop: "pavilionshop", dealership: "pavilionshop", laundromat: "campusarcade", electronicsStore: "librarycafe", grocery: "pavilionshop", arcade: "varsityfront", theater: "varsityfront", concertHall: "campushall", school: "campushall", library: "campushall", hospital: "campushall", bank: "classicbank" },
    // (Cedar shingles before the Covenant, and slate after it.)
    roofs: [[1866, [0x6a4a40, 0x7a5a46, 0x5a4c44]], [1945, [0x4a5868, 0x5a5654, 0x56687a]], [2100, [0x3c4a5a, 0x6b6a66, 0x5a6a5c]]],
    paints: {
      brick: [[1945, { walls: [0xa8482f, 0x9c4430, 0xb85a3e, 0x8c3b2a, 0xc0805c], trims: [0xf0ead8, 0xd8cdb4, 0x1f5a44, 0x2f3a45] }], [2100, { walls: [0x9a4a38, 0xb06a50, 0x7a3f34, 0xc89a7a, 0x8a6a5c], trims: [0xf0ead8, 0x2b3038, 0x8c1f30, 0xe3b23c] }]],
      stone: [[2100, { walls: [0xd8cdb4, 0xc9b48e, 0xb8b0a0, 0xa8a49a], trims: [0xf4eee0, 0x8c1f30, 0x3c4a5a] }]],
      wood: [[2100, { walls: [0xf0e8d4, 0x7d9078, 0xd9c08a, 0x8a5a4a, 0x9ab0bc, 0xfaf6ec], trims: [0xfaf6ec, 0x1f5a44, 0x5a2a30, 0x2f3a45] }]],
      stucco: [[2100, { walls: [0xf0e4c8, 0xe0cca0, 0xd8c4b0], trims: [0x4a3428, 0x5a2a30, 0x2f4a3c] }]],
      concrete: [[2100, { walls: [0xd0c8b8, 0xb8b0a4], trims: [0x8c1f30, 0xf0ead8, 0x3c4a5a] }]],
      metal: [[2100, { walls: [0x6a7a80, 0x8a4438, 0x4a5a5c, 0xb0a890], trims: [0xf0ead8, 0x2b3038, 0xe3b23c] }]],
      glass: [[2100, { walls: [0x8fa8b0, 0xa0b4b0], trims: [0x2b3038, 0x8c1f30, 0xf0ead8] }]],
    },
    clear: ELM_TOWERS.map(([x, z]) => [x, z, 7]), rock: true, wide: true, forecourt: [0, 1.4], gardens: true,
  },
  "port-rainier-bay": {
    entries: true, founded: 1888, growth: 3, tract: 3.4, lots: [8.4, 13], least: 7.4,
    plots: { downtown: [12.4, 19], shops: [7.8, 16], backstreet: [13, 19] }, through: 0.1, widest: 42, slim: 0.45, flats: 1.8,
    // (The Mountain Ordinance of 1923 took a storey off every zone but the back streets, so that a second-floor window sees the snow over the next street's roofs.
    // Houses got the third storey back in 1978, for a room with a view set back under its own roof, and the middles of the downtowns went to seven in 1960, on streets that run south.)
    high: (zone, year, core) => zone === "houses" ? (year < 1923 || year >= 1978 ? 3 : 2) : zone === "flats" ? (year < 1923 ? 4 : 3) : zone === "shops" ? (year < 1923 ? 3 : 2) : zone === "backstreet" ? 3 : Math.round(year < 1923 ? 4 + 2 * core : year < 1960 ? 3 + 2 * core : 3 + 4 * core),
    booms: [
      { from: 1907, to: 1922, zones: { houses: 0.3, flats: 0.34, shops: 0.4, backstreet: 0.3, downtown: 0.4 }, join: { houses: 0.05, flats: 0.45, shops: 0.26, backstreet: 0.45, downtown: 0.5 } },
      { from: 1928, to: 1941, zones: { houses: 0.24, flats: 0.26, shops: 0.28, backstreet: 0.36, downtown: 0.26 }, join: { houses: 0.05, flats: 0.45, shops: 0.28, backstreet: 0.45, downtown: 0.5 } },
      { from: 1948, to: 1972, zones: { houses: 0.24, flats: 0.22, shops: 0.28, backstreet: 0.2, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1984, to: 2023, zones: { houses: 0.32, flats: 0.32, shops: 0.32, backstreet: 0.2, downtown: 0.4 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.01, lone: 0.8,
    mix: {
      houses: { foursquare: 9, craftsmanhome: 10, liftedroof: 12, swisscraft: 9, cherrybungalow: 14, boathaus: 10, midcentgarden: 18, baytower: 8, gardenmodern: 12 },
      flats: { foursquare: 4, craftsmanhome: 4, liftedroof: 4, swisscraft: 3, boathaus: 3, baytower: 4, gardenmodern: 4, bungalowcourt: 10, craftflats: 11, bayterrace: 12 },
      shops: { cornergrocer: 14, awningstore: 8, markethall: 7, teapavilion: 14, seaplanecafe: 16, lanternfront: 18, coffeeworks: 10, flowerglass: 13, boatshop: 2, saltersdock: 2, floatworks: 2, marketplacehotel: 2.4, terracottablock: 2.4, cherryhall: 1.6 },
      backstreet: { boatshop: 9, saltersdock: 9, floatworks: 11, awningstore: 3, markethall: 4, coffeeworks: 5 },
      downtown: { marketplacehotel: 10, terracottablock: 15, timberworksoffice: 11, bayglass: 13, raintower: 16, cherryhall: 2, awningstore: 3, lanternfront: 3 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The streets beside the works in the middle of the town.)
    beside: { near: 0.25, part: { shops: 0.42, houses: 0.36 }, mix: { boatshop: 8, saltersdock: 9, floatworks: 9, markethall: 4, coffeeworks: 5 }, homes: { swisscraft: 5, craftsmanhome: 6, cherrybungalow: 6, boathaus: 8, midcentgarden: 4, baytower: 4 } },
    // (The Slips, the first streets behind the river's landing: closed shop fronts from before the Market Covenant of 1907, dark hull paint from before the Blossom Rule of 1912, and
    // three storeys where the Mountain Ordinance of 1923 allows two.)
    quarter: {
      at: (x, z) => x > -480 && x < -180 && z > -570 && z < -360, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [9, 18],
      mix: { cornergrocer: 13, awningstore: 5, boatshop: 9, saltersdock: 7, marketplacehotel: 3, cherryhall: 3 },
      homes: { foursquare: 13, swisscraft: 12, craftsmanhome: 7 },
      high: () => 3,
      paints: {
        wood: [[2100, { walls: [0x8a3a2c, 0x1f5f62, 0xb0803a, 0x5a4a3c, 0x3f5a78, 0x5f7a5a], trims: [0xf2e6cc, 0xf2e6cc, 0xe0b040] }]],
        shingle: [[2100, { walls: [0x7a5a40, 0x5a4a3c, 0x8a6a48], trims: [0xf2e6cc, 0xf2e6cc, 0x8a3a2c] }]],
        brick: [[2100, { walls: [0x8a4a3c, 0x7a3c30, 0x9a5a44], trims: [0xf2e6cc, 0xf2e6cc, 0x1f5f62] }]],
      },
    },
    accents: [0xe0482c, 0xf0b030, 0x2f8f8f, 0xe89ab0, 0x3f6fa8],
    trades: { hotel: "marketplacehotel", bigBox: "markethall", bar: "seaplanecafe", sportsBar: "seaplanecafe", restaurant: "teapavilion", diner: "seaplanecafe", iceCream: "seaplanecafe", cornerStore: "cornergrocer", gym: "lanternfront", hardware: "awningstore", autoShop: "coffeeworks", dealership: "lanternfront", laundromat: "lanternfront", electronicsStore: "lanternfront", grocery: "markethall", arcade: "lanternfront", theater: "cherryhall", concertHall: "cherryhall", school: "cherryhall", library: "cherryhall", hospital: "cherryhall", bank: "terracottablock" },
    roofs: [[2100, [0x5a6470, 0x6a7078, 0x8a4038, 0x4a5a58, 0x7a5a48]]],
    // (Boards took what the boat sheds had left until the Blossom Rule of 1912 asked for bright paint and pale trim behind the cherries.)
    paints: {
      wood: [[1912, { walls: [0x2f7f80, 0xb8503c, 0xc89a48, 0x46688c, 0xe2d4b4, 0x8a4a3c], trims: [0xf8f0dc, 0xf8f0dc, 0x6a3a2c] }], [2100, { walls: [0x2f8f8f, 0xe0705a, 0xf2e6cc, 0x4f7fb8, 0xe0b040, 0xc8503c, 0x7fa88a], trims: [0xf8f0dc, 0xf8f0dc, 0x1f5f62, 0x6a3a2c] }]],
      shingle: [[2100, { walls: [0xa8784c, 0x7a8a78, 0xc89a68], trims: [0xf8f0dc, 0x1f5f62, 0x6a3a2c] }]],
      stucco: [[2100, { walls: [0xf2e6cc, 0xe8c8a0, 0xd8dcc8], trims: [0x1f5f62, 0x6a3a2c, 0xf8f0dc] }]],
      brick: [[2100, { walls: [0xb8503c, 0xa86a4c, 0x8a4a3c], trims: [0xf8f0dc, 0xf8f0dc, 0x1f5f62] }]],
      tile: [[2100, { walls: [0xf4ecd8, 0xd8e0d4, 0x8fb8b0], trims: [0xf8f0dc, 0x1f5f62] }]],
      stone: [[2100, { walls: [0xa8a498, 0x9098a0], trims: [0xf8f0dc, 0x2b3440] }]],
      metal: [[2100, { walls: [0x3f7fa8, 0xd0603c, 0xd8d8d0], trims: [0xf8f0dc, 0x2b3440] }]],
      concrete: [[2100, { walls: [0xe0ddd4], trims: [0xf8f0dc, 0x1f5f62, 0x2b3440] }]],
      glass: [[2100, { walls: [0x9fbcc4, 0xb4cac8], trims: [0xf8f0dc, 0x2b3440, 0x1f5f62] }]],
    },
    clear: RAI_LAWNS, rock: true, wide: true, forecourt: [0, 1.4], gardens: true,
  },
  "port-puget-point": {
    entries: true, founded: 1866, growth: 7, tract: 3.4, lots: [8.4, 13], least: 7.2,
    plots: { downtown: [13, 19], shops: [8, 16], backstreet: [14, 20] }, through: 0.1, widest: 40, slim: 0.5, flats: 2, masonry: 0.8,
    // (The Crown Rule: a roof stays under the branches. Houses have two storeys, and from 1968, when rooms in the trees were allowed, three. Flats have three, and four from 1950. Offices and
    // hotels have four, and from 1972 up to six in the middle of a downtown.)
    high: (zone, year, core) => zone === "houses" ? (year < 1968 ? 2 : 3) : zone === "flats" ? (year < 1950 ? 3 : 4) : zone !== "downtown" ? 3 : year < 1972 ? 4 : Math.round(4 + 2 * core),
    booms: [
      { from: 1889, to: 1912, zones: { houses: 0.24, flats: 0.26, shops: 0.36, backstreet: 0.42, downtown: 0.44 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1920, to: 1938, zones: { houses: 0.32, flats: 0.32, shops: 0.32, backstreet: 0.24, downtown: 0.32 }, join: { houses: 0.05, flats: 0.45, shops: 0.26, backstreet: 0.4, downtown: 0.5 } },
      { from: 1950, to: 1982, zones: { houses: 0.38, flats: 0.32, shops: 0.36, backstreet: 0.24, downtown: 0.34 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.4, downtown: 0.55 } },
      { from: 1992, to: 2023, zones: { houses: 0.24, flats: 0.32, shops: 0.28, backstreet: 0.2, downtown: 0.36 }, join: { houses: 0.05, flats: 0.5, shops: 0.32, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.01, lone: 0.8,
    mix: {
      houses: { settlercabin: 9, mosscottage: 11, campcourt: 9, longcabin: 10, treehouse: 11, stiltcabin: 9, domecabin: 14, forestmodern: 10, sodroof: 11 },
      flats: { settlercabin: 3, mosscottage: 4, campcourt: 3, longcabin: 3, treehouse: 4, stiltcabin: 3, forestmodern: 2, sodroof: 4, cedarflats: 12, platformflats: 11, mossterrace: 12 },
      shops: { trailpost: 11, shakeshop: 13, stumphouse: 10, canopymarket: 11, mushroomcafe: 10, barkinn: 8, bridgeshop: 11, glasshollow: 12, shakemill: 3, kilnbarn: 2.4, boatcarver: 3, fernhotel: 2.6, rangerblock: 2.4, treetower: 2, mossoffice: 2, canopyglass: 2, gatherhall: 1.6 },
      backstreet: { shakemill: 10, kilnbarn: 9, boatcarver: 10, trailpost: 4, shakeshop: 4, bridgeshop: 3, glasshollow: 3 },
      downtown: { fernhotel: 12, rangerblock: 17, treetower: 12, mossoffice: 11, canopyglass: 11, gatherhall: 2, trailpost: 3, barkinn: 3, shakeshop: 2 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The Clearing, west of the middle of town: a mill company felled it to the last fir and sold its lots from 1888. The Fir Covenant spared it, since it had no fir left, and the later booms rebuilt
    // little of it. Its boards are tarred or painted, which the Covenant forbids elsewhere.)
    quarter: {
      at: (x, z) => x > -422 && x < -200 && z > -92 && z < 138, part: { shops: 0.94, houses: 0.95 }, spare: 0.12, plots: [8, 17],
      mix: { trailpost: 14, barkinn: 11, shakeshop: 11, stumphouse: 5, shakemill: 4, fernhotel: 2.4, gatherhall: 1.6 },
      homes: { settlercabin: 13, mosscottage: 13, campcourt: 6, longcabin: 3 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        wood: [[2100, { walls: [0x3e3830, 0x8c3a28, 0x4a6250, 0xc08a3a, 0x5c6c74, 0xd8c8a0], trims: [0xf0e6cc, 0xf0e6cc, 0x2e2a26] }]],
        shingle: [[2100, { walls: [0x8c3a28, 0x54685a, 0xb8843c, 0x4a443c], trims: [0xf0e6cc, 0xf0e6cc, 0x2f5a44] }]],
      },
    },
    // (The streets beside the mills.)
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.35 }, mix: { shakemill: 9, kilnbarn: 9, boatcarver: 9, trailpost: 3, canopymarket: 3 }, homes: { settlercabin: 9, longcabin: 7, stiltcabin: 6, sodroof: 5, treehouse: 3 } },
    accents: [0x3c7a4c, 0xb03c2c, 0xd8a448, 0x2f6a6a, 0xe8d8b0, 0x7a4a34],
    trades: { hotel: "fernhotel", bigBox: "canopymarket", bar: "barkinn", sportsBar: "barkinn", restaurant: "mushroomcafe", diner: "mushroomcafe", iceCream: "mushroomcafe", cornerStore: "stumphouse", gym: "bridgeshop", hardware: "trailpost", autoShop: "canopymarket", dealership: "glasshollow", laundromat: "shakeshop", electronicsStore: "glasshollow", grocery: "canopymarket", arcade: "bridgeshop", theater: "gatherhall", concertHall: "gatherhall", school: "gatherhall", library: "gatherhall", hospital: "gatherhall", bank: "rangerblock" },
    roofs: [[2100, [0x6f9150, 0x5f7a50, 0x6f9450, 0x5c8048, 0x4f5f44, 0x5a5044]]],
    // (The settlers tarred and painted their boards. The Fir Covenant of 1897 leaves the walls of new buildings unpainted: they are oiled, or stained with bark.)
    paints: {
      wood: [[1897, { walls: [0x3e3830, 0x8c3a28, 0x4a6250, 0x7a5236], trims: [0xf0e6cc, 0x2e2a26] }], [2100, { walls: [0xc8843f, 0xd69a52, 0xa4683a, 0xe0b06c, 0x7a5236, 0x5a4434], trims: [0xe8d8b0, 0x4a3426, 0x2f5a44] }]],
      shingle: [[2100, { walls: [0xb07a48, 0x9c7a56, 0x86a070, 0x8a6a4c], trims: [0xe8d8b0, 0x4a3426, 0x2f5a44] }]],
      stone: [[2100, { walls: [0x9aa89a, 0x8a8f84, 0xa89c88], trims: [0xe8d8b0, 0x4a3426, 0x2f5a44] }]],
      stucco: [[2100, { walls: [0xe8d8b0, 0xccb086], trims: [0x4a3426, 0x2f5a44] }]],
      brick: [[2100, { walls: [0xa8583c], trims: [0xe8d8b0, 0x4a3426] }]],
      metal: [[2100, { walls: [0x56907a, 0x96a08e], trims: [0xe8d8b0, 0x4a3426] }]],
      glass: [[2100, { walls: [0x8fb0a4], trims: [0xe8d8b0, 0x4a3426, 0x2f5a44] }]],
    },
    clear: PUG_TOWERS.map(([x, z]) => [x, z, 6]), rock: true, wide: true, forecourt: [0, 1.4], gardens: true, often: ["gatherhall"],
  },
  "port-north-harbor": {
    entries: true, founded: 1880, growth: 5.4, tract: 3.4, lots: [7.8, 12.8], least: 6.8,
    plots: { downtown: [12.6, 19], shops: [7.6, 15.6], backstreet: [13, 18] }, through: 0.1, widest: 42, slim: 0.5, flats: 2, masonry: 0.8,
    // (The Salt Main of 1884 feeds the hydrants from the harbour, and its water reaches a third floor and no higher. Offices may go up to six floors on a riser and a tank of their own, and to seven since the second pumphouse of 1956. Cold stores have
    // had a fourth floor since 1926, as they have no windows and nobody sleeps in them. The Reuse Code of 1988 gives flats a fifth, with two stairs, where they are built of silos or boxes.)
    high: (zone, year, core) => zone === "flats" ? (year < 1988 ? 3 : 5) : zone === "backstreet" ? (year < 1926 ? 3 : 4) : zone !== "downtown" ? 3 : Math.round((year < 1956 ? 3 : 4) + 3 * core),
    booms: [
      { from: 1909, to: 1938, zones: { houses: 0.24, flats: 0.26, shops: 0.36, backstreet: 0.4, downtown: 0.4 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.5 } },
      { from: 1946, to: 1963, zones: { houses: 0.32, flats: 0.24, shops: 0.28, backstreet: 0.24, downtown: 0.28 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.4, downtown: 0.6 } },
      { from: 1966, to: 1984, zones: { houses: 0.24, flats: 0.24, shops: 0.28, backstreet: 0.36, downtown: 0.4 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.45, downtown: 0.7 } },
      { from: 1988, to: 2023, zones: { houses: 0.36, flats: 0.46, shops: 0.38, backstreet: 0.26, downtown: 0.42 }, join: { houses: 0.05, flats: 0.6, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { dockerhouse: 9, cranemanhouse: 10, tinhouse: 11, nissenhouse: 10, concretehouse: 11, stackhouse: 12, craneframe: 9, hangarhouse: 9, painthouse: 11 },
      flats: { dockerhouse: 3, cranemanhouse: 4, painthouse: 4, concretehouse: 5, stackhouse: 3, craneframe: 3, dockersrow: 11, siloflats: 13, boxflats: 13 },
      shops: { portstore: 11, canteenbar: 10, chandlershed: 8, boxshop: 13, depotshop: 8, hoistmarket: 12, pipecafe: 13, colourblock: 13, weldworks: 5, reeferstore: 5, gantryshed: 2.4, portoffice: 5, silohotel: 2.4, gridtower: 2.4, craneblock: 2.4, containerhq: 4, dockershall: 1.8 },
      backstreet: { weldworks: 10, reeferstore: 9, gantryshed: 10, chandlershed: 5, portstore: 4, depotshop: 4 },
      downtown: { portoffice: 18, silohotel: 11, gridtower: 12, craneblock: 11, containerhq: 14, dockershall: 3, portstore: 3, hoistmarket: 3, colourblock: 2 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The streets beside the docks and the works.)
    beside: { near: 0.25, part: { shops: 0.42, houses: 0.4 }, mix: { weldworks: 12, reeferstore: 12, gantryshed: 9, chandlershed: 3, depotshop: 3 }, homes: { dockerhouse: 7, tinhouse: 8, nissenhouse: 6, hangarhouse: 7, craneframe: 4, stackhouse: 4, dockersrow: 3 } },
    // (The Hythe, the streets behind the first landing, whose people owned their houses: they kept lime, tar and bare brick when the Paint Order of 1909 gave the rest of the town the shipping lines' colours, and boards when the Timber Order of 1950 forbade new ones.)
    quarter: {
      at: (x, z) => x > -471 && x < -171 && z > 249 && z < 489, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { portstore: 14, chandlershed: 9, canteenbar: 5, weldworks: 4, portoffice: 3, dockershall: 2 },
      homes: { dockerhouse: 13, cranemanhouse: 8, dockersrow: 7 },
      high: (zone) => zone === "houses" || zone === "flats" ? 2 : 3,
      paints: {
        brick: [[2100, { walls: [0x8a4436, 0xb8935c, 0x6f3f3a, 0xd9d0ba, 0x9c5c42, 0xa67a50], trims: [0xf0ead8, 0x2c3236, 0x35503f] }]],
        wood: [[2100, { walls: [0x343a3d, 0xe4dcc6, 0x7c3a2e, 0xb98a44, 0x4a4540], trims: [0xf0ead8, 0xf0ead8, 0x35503f] }]],
        stucco: [[2100, { walls: [0xe6decb, 0xd4bd8e, 0xb9b5a6, 0xc9a078], trims: [0x2c3236, 0x35503f, 0x7c3a2e] }]],
        metal: [[2100, { walls: [0x3a4144, 0x7c3a2e, 0x8a9290], trims: [0xf0ead8, 0x2c3236] }]],
      },
      accents: [0x7c3a2e, 0x35503f, 0x2c3236, 0xe4dcc6, 0xb98a44, 0x4f6470],
    },
    accents: [0xf0c020, 0xe06a20, 0xc8452e, 0x1f6fb2, 0x2e8b57],
    trades: { hotel: "silohotel", bigBox: "gantryshed", bar: "canteenbar", sportsBar: "canteenbar", restaurant: "pipecafe", diner: "canteenbar", iceCream: "pipecafe", cornerStore: "boxshop", gym: "colourblock", hardware: "chandlershed", autoShop: "depotshop", dealership: "depotshop", laundromat: "colourblock", electronicsStore: "colourblock", grocery: "hoistmarket", arcade: "boxshop", theater: "dockershall", concertHall: "dockershall", school: "dockershall", library: "dockershall", hospital: "dockershall", bank: "portoffice" },
    roofs: [[2100, [0xa9b0b4, 0x8f989e, 0x5f6a72, 0xd0d4d6]]],
    // (Until the Paint Order of 1909 a wooden wall was tarred, limed or oiled. Since then it has a shipping line's paint.)
    paints: {
      metal: [[2100, { walls: [0xc8452e, 0x1f6fb2, 0xeceff0, 0x2e8b57, 0xe0a020, 0x2f7f9f], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      brick: [[2100, { walls: [0xb8503c, 0xa06a50, 0xc88a68], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      stucco: [[2100, { walls: [0xeceff0, 0xc8452e, 0x1f6fb2, 0xe8c860], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      concrete: [[2100, { walls: [0xc4ccd2, 0xd8dcdc, 0xaebac4], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      tile: [[2100, { walls: [0xe4e6e4, 0x2a5a8a, 0xd08a28], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      stone: [[2100, { walls: [0xb4bcc2, 0xd8d4c8], trims: [0xf4f6f6, 0x2a3640] }]],
      wood: [[1909, { walls: [0x4a4e50, 0xdfd9c8, 0x8a5a44, 0x9a8a72], trims: [0xf4f6f6, 0x2a3640] }], [2100, { walls: [0xdfe3e4, 0x2a5f98, 0xb8402c], trims: [0xf4f6f6, 0x2a3640, 0xf0c020] }]],
      glass: [[2100, { walls: [0x9ab4c0, 0xb4c4cc], trims: [0x2a3640, 0xf4f6f6, 0xf0c020] }]],
    },
    rock: true, wide: true, forecourt: [0, 1.4], gardens: true,
  },
  "coastal-bayview": {
    founded: 1874, growth: 6.6, tract: 4.3, lots: [5.9, 7.7], least: 6.4,
    fire: { at: [-300, -300], r: 3.6, year: 1907 },
    booms: [
      { from: 1922, to: 1931, zones: { houses: 0.05, flats: 0.12, shops: 0.24, backstreet: 0.14, downtown: 0.34 }, join: { flats: 0.5, shops: 0.5, downtown: 0.755, backstreet: 0.4 } },
      { from: 1954, to: 1974, zones: { houses: 0.09, flats: 0.14, shops: 0.13, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.25, flats: 0.5, shops: 0.4, downtown: 0.75, backstreet: 0.5 } },
      { from: 1986, to: 2022, zones: { houses: 0.08, flats: 0.12, shops: 0.13, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.1, flats: 0.45, shops: 0.4, downtown: 0.75, backstreet: 0.45 } },
    ],
    rows: 0.03,
    mix: {
      houses: { italianate: 4, queenanne: 4, cottage: 1.8, edwardian: 4, marina: 6, stuccobox: 4, infill: 5, walkup: 0.5, condos: 0.3 },
      flats: { italianate: 4, queenanne: 2, edwardian: 6, walkup: 5, courtapts: 3, decoapts: 2, stuccobox: 4, slabapts: 2, infill: 3, condos: 4 },
      shops: { falsefront: 4, brickshop: 4.5, taxpayer: 6, bank: 1.2, cinema: 2, decoshop: 4, garageshop: 0.6, market: 2, midoffice: 3, mixednew: 4, walkup: 1.2 },
      backstreet: { falsefront: 1, edwardian: 3, walkup: 3, garageshop: 5, loft: 3, brickshop: 2, decoshop: 1, midoffice: 1.5, stuccobox: 2, slabapts: 0.7, infill: 2, condos: 2, mixednew: 1 },
      downtown: { brickshop: 2, bank: 1.5, loft: 1.5, officeblock: 7, setback: 4, decoapts: 1.5, midoffice: 0.5, slabtower: 5, slabapts: 1, postmodern: 4, glasstower: 7, mixednew: 0.3 },
    },
    empty: { houses: ["yard", 0.02], flats: ["yard", 0.02], shops: ["yard", 0.015], backstreet: ["parkinglot", 0.02], downtown: ["parkinglot", 0.03] },
  },
  // A mill town: the works came first and housed their own hands beside them. It boomed until 1929, lost lots to
  // clearance and car parks after the war, and has built little since.
  "brick-brickport": {
    entries: true, founded: 1862, growth: 5, tract: 3.4, lots: [7.8, 12.4], least: 6.6,
    // (The yards' own fire, from the kilns by the basin. Brick is asked for everywhere after it.)
    fire: { at: [-170, 230], r: 2.4, year: 1884 },
    plots: { downtown: [10, 15], shops: [6.6, 10], backstreet: [11, 16] }, through: 0.1, widest: 40, slim: 0.5, flats: 1.6, masonry: 1,
    // (The Chimney Rule of 1921: no building stands higher than the kilns' chimneys, nine storeys, and only round the basin.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return 4;
      if (zone === "shops") return year < 1950 ? 4 : 3;
      if (zone === "backstreet") return 5;
      return Math.round(year < 1921 ? 4 + 2 * core : year < 1950 ? 5 + 4 * core : 4 + 4 * core);
    },
    booms: [
      { from: 1885, to: 1908, zones: { houses: 0.2, flats: 0.26, shops: 0.36, backstreet: 0.3, downtown: 0.42 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.5 } },
      { from: 1921, to: 1940, zones: { houses: 0.24, flats: 0.24, shops: 0.28, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.3, backstreet: 0.36, downtown: 0.6 } },
      { from: 1950, to: 1984, zones: { houses: 0.26, flats: 0.24, shops: 0.2, backstreet: 0.14, downtown: 0.24 }, join: { houses: 0.06, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
      { from: 1992, to: 2023, zones: { houses: 0.26, flats: 0.24, shops: 0.18, backstreet: 0.24, downtown: 0.26 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { gablerow: 10, claycottage: 7, kilnhouse: 4, masterhouse: 6, waveshouse: 12, glazedvilla: 11, splithouse: 9, latticehouse: 9 },
      flats: { gablerow: 7, claycottage: 3, masterhouse: 4, waveshouse: 6, splithouse: 4, latticehouse: 5, galleryrow: 12, courtbrick: 9, clayflats: 10, kilnlofts: 2 },
      shops: { gableshop: 14, bandedshop: 13, tileshop: 11, alehouse: 6, brickhall: 3, stepshop: 11, archshop: 9, weaveshop: 11, hoisthouse: 5, guildhouse: 2, clayworks: 1.4 },
      backstreet: { hoisthouse: 12, bottlekiln: 7, dryingshed: 7, bandedshop: 3, brickhall: 3, stepshop: 2, kilnlofts: 3, galleryrow: 1.4 },
      downtown: { gableshop: 3, bandedshop: 3, tileshop: 2, hoisthouse: 5, quayhouse: 11, guildhouse: 8, clinkertower: 12, harbourhotel: 7, ribbonbrick: 8, weavetower: 11, kilnlofts: 9 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["parkinglot", 0.02] },
    // (The Quays, round the basin, where the brick was loaded: tall warehouses with hoists.)
    quarter: { at: (x, z) => x > -330 && x < 330 && z > 200 && z < 400, part: { shops: 0.6, houses: 0 }, mix: { hoisthouse: 12, quayhouse: 12, gableshop: 8, alehouse: 5, kilnlofts: 6, harbourhotel: 3, guildhouse: 3 } },
    // (The brickyards.)
    beside: { near: 0.4, part: { shops: 0.4, houses: 0.4 }, mix: { bottlekiln: 9, dryingshed: 8, hoisthouse: 4, bandedshop: 2 }, homes: { claycottage: 10, gablerow: 5, kilnhouse: 3 } },
    // (Four yards dug four clays: rose, buff, plum and cream. A builder bought from the nearest.)
    accents: [0x2f6f62, 0x2f4f7a, 0xd8a838, 0x8a2f34, 0x5a7a4a, 0xe8d8b8, 0x34525a, 0xb8602c],
    trades: { hotel: "harbourhotel", bigBox: "brickhall", bar: "alehouse", sportsBar: "alehouse", restaurant: "tileshop", diner: "tileshop", iceCream: "archshop", cornerStore: "gableshop", gym: "hoisthouse", hardware: "hoisthouse", autoShop: "dryingshed", dealership: "brickhall", laundromat: "archshop", electronicsStore: "weaveshop", grocery: "brickhall", arcade: "stepshop", theater: "stepshop", concertHall: "guildhouse", school: "clayworks", library: "clayworks", hospital: "clayworks", bank: "guildhouse" },
    roofs: [[1920, [0x8a3f30, 0x5a5f66, 0xa8583c, 0x4f565c]], [1960, [0x9a4a34, 0x4a4f55, 0x3f5a52]], [2100, [0x3f4448, 0x7a4a3c, 0x8a8f90]]],
    paints: {
      brick: [[1920, { walls: [0xb8604a, 0xd0a870, 0x7a3f42, 0xe0cba0, 0xa04a34, 0xc88058, 0x8f5648], trims: [0xf0e6cc, 0x4a2f34, 0xe0b878, 0x2f5a50, 0xc8b490] }],
        [1949, { walls: [0x8a4a3c, 0xb87850, 0x6a3f44, 0xc89a60, 0x9a5a68], trims: [0xe8d4a4, 0x2f4f5a, 0x3a2f34, 0xd8a868] }],
        [1989, { walls: [0xe4d4b0, 0xc88a5c, 0xd8b890, 0xa86a50, 0xb8a890], trims: [0x2f6f6a, 0x3a3f44, 0xf4ecdc, 0x9a4a34] }],
        [2100, { walls: [0xd8c8a8, 0x8f5a50, 0xb0705a, 0x4f4a50, 0xe8dcc4, 0xc89868], trims: [0x2b2e31, 0xb08850, 0xf0e8d8] }]],
      stone: [[2100, { walls: [0xd4c4a4, 0xbca88c, 0xc8b8a0], trims: [0x8a4a3c, 0xece0c8, 0x3f5a56] }]],
      wood: [[2100, { walls: [0x8a6a4c, 0x5f5850, 0xb0906a], trims: [0xe8dcc4, 0x3a3f44] }]],
      metal: [[2100, { walls: [0x4f5a5c, 0x8a5a44, 0xa8a49a], trims: [0xd8ccb0, 0x2b2e31] }]],
      glass: [[2100, { walls: [0x7f969c, 0x8a9a98], trims: [0x3a3f44, 0xb0705a] }]],
    },
    clear: BKP_MARKS.map(([x, z, , kind]) => [x, z, BKP_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 0.8], gardens: true, often: ["alehouse", "clayworks"],
  },
  "brick-foundry-falls": {
    entries: true, founded: 1846, growth: 5.4, tract: 3.4, lots: [7.4, 12], least: 6.4,
    plots: { downtown: [12, 18], shops: [7, 11], backstreet: [13, 19] }, through: 0.12, widest: 42, slim: 0.45, flats: 1.6, masonry: 0.94,
    // (The Light Law of 1912: a building over four storeys steps back or lights its rooms from a court, so that the street keeps its sky.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return year < 1912 ? 4 : 5;
      if (zone === "shops") return year < 1932 ? 4 : 3;
      if (zone === "backstreet") return 5;
      return Math.round(year < 1912 ? 4 + 2 * core : year < 1958 ? 5 + 5 * core : 5 + 7 * core);
    },
    booms: [
      { from: 1868, to: 1892, zones: { houses: 0.24, flats: 0.26, shops: 0.3, backstreet: 0.26, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.5 } },
      { from: 1912, to: 1931, zones: { houses: 0.22, flats: 0.28, shops: 0.28, backstreet: 0.3, downtown: 0.4 }, join: { houses: 0.05, flats: 0.45, shops: 0.3, backstreet: 0.4, downtown: 0.6 } },
      { from: 1934, to: 1984, zones: { houses: 0.24, flats: 0.24, shops: 0.28, backstreet: 0.2, downtown: 0.26 }, join: { houses: 0.06, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1988, to: 2023, zones: { houses: 0.2, flats: 0.26, shops: 0.2, backstreet: 0.22, downtown: 0.28 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
    ],
    rows: 0.012, lone: 0.8, mills: { type: "foundryrow", share: 0.05 },
    mix: {
      houses: { moldercottage: 10, foundryrow: 8, mastervilla: 8, lanternhouse: 11, patternhouse: 11, glassblock: 9, lightbox: 9, sawhouse: 11 },
      flats: { foundryrow: 5, mastervilla: 3, lanternhouse: 5, patternhouse: 4, glassblock: 3, sawhouse: 5, moldersflats: 11, daylightflats: 11, skylightflats: 11, foundrylofts: 2 },
      shops: { lampshop: 11, archlight: 13, skylightshop: 12, foundersarms: 6, glasshall: 4, glowfront: 11, butterflyshop: 9, sawshop: 11, ironexchange: 2, founderhall: 1.4, daylightworks: 2 },
      backstreet: { castinghall: 8, sawtoothmill: 10, furnacehouse: 6, lightshed: 7, sawshop: 3, archlight: 2, moldersflats: 1.4, foundrylofts: 2 },
      downtown: { archlight: 4, skylightshop: 2, ironexchange: 9, daylightworks: 12, beaconblock: 10, furnacehotel: 7, truss: 9, glowtower: 10, foundrylofts: 8, founderhall: 1.6 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["parkinglot", 0.05], downtown: ["parkinglot", 0.02] },
    // (The streets beside the works.)
    beside: { near: 0.4, part: { shops: 0.4, houses: 0.4 }, mix: { castinghall: 7, sawtoothmill: 9, furnacehouse: 6, lightshed: 4, archlight: 2 }, homes: { moldercottage: 8, foundryrow: 8, sawhouse: 4 } },
    accents: [0xd8622c, 0xe0a838, 0x2f5f7a, 0x3f7a70, 0x8a3a30, 0xe8dcc4, 0x4a5f3a, 0x5a4a6a],
    trades: { hotel: "furnacehotel", bigBox: "glasshall", bar: "foundersarms", sportsBar: "foundersarms", restaurant: "archlight", diner: "glowfront", iceCream: "butterflyshop", cornerStore: "lampshop", gym: "lightshed", hardware: "skylightshop", autoShop: "sawtoothmill", dealership: "glasshall", laundromat: "glowfront", electronicsStore: "sawshop", grocery: "glasshall", arcade: "glowfront", theater: "glowfront", concertHall: "founderhall", school: "founderhall", library: "founderhall", hospital: "founderhall", bank: "ironexchange" },
    roofs: [[1911, [0x4a5058, 0x5f666c, 0x6a5f58]], [1958, [0x565c60, 0x7a7f80, 0x4a4f54]], [2100, [0x3f4448, 0x8f9698, 0x5a6468]]],
    // (Whitewash, buff and slate: walls that throw the light back. Red brick is the exception here.)
    paints: {
      brick: [[1911, { walls: [0xe4dcc8, 0xc8a878, 0x9a5a48, 0xd4c09a, 0x6f6a68, 0xb88a64, 0xd8d0c0], trims: [0x3a4248, 0xf0e8d8, 0x4a3f3a, 0x8a4a3c] }],
        [1958, { walls: [0xe8e0cc, 0xd0b080, 0x8f8a84, 0xc89a6c, 0xa86450], trims: [0x3f5058, 0xf2ecdc, 0x7a4438, 0x2f3438] }],
        [2100, { walls: [0xdcd6c8, 0x5a5c60, 0xb8a088, 0x9a6450, 0xc8b494], trims: [0x2b2e31, 0xd8762c, 0xf0ece0, 0x4a6a74] }]],
      stone: [[2100, { walls: [0xc8bca4, 0xa8a498, 0xd8d0bc, 0x8f8c86], trims: [0x3a4248, 0xece4d4, 0x7a5a48] }]],
      stucco: [[2100, { walls: [0xece4d0, 0xd8c8a8, 0xb8c4c0, 0xe0b890, 0xc8ccc8], trims: [0x2f4a54, 0xc8562c, 0xf6f0e4, 0x4a4f54] }]],
      wood: [[1920, { walls: [0xe8e0cc, 0x9aaaa4, 0xc8a878, 0x7a8a94, 0xd8c8b0], trims: [0x3a4248, 0xf4eee0, 0x7a4438] }], [2100, { walls: [0xb8895c, 0x6a5a50, 0x4a5058, 0xd0b48c], trims: [0x2b2e31, 0xece4d4, 0xd8762c] }]],
      metal: [[1958, { walls: [0xb8bcb8, 0x7f8c90, 0xd0ccc0, 0x5f6e70], trims: [0x3a4248, 0xd8762c, 0xf0e8d8] }], [2100, { walls: [0x565e64, 0xc4c8c6, 0x8a9496, 0x3f464c, 0xb0653a], trims: [0xe8a23c, 0x2b2e31, 0xe8e4da] }]],
      glass: [[2100, { walls: [0x8fa4a8, 0xa4b0ac, 0x7a8f98], trims: [0x3a4248, 0xd8762c, 0xe8e4da] }]],
    },
    clear: FFL_MARKS.map(([x, z, , kind]) => [x, z, FFL_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1], gardens: true, often: ["foundersarms", "founderhall"],
  },
  "brick-millbrook": {
    entries: true, founded: 1808, growth: 9, tract: 3.4, lots: [7.8, 12.2], least: 6.6,
    plots: { downtown: [10, 15], shops: [7.6, 14.6], backstreet: [12, 17] }, through: 0.1, widest: 40, slim: 0.5, flats: 1.6, masonry: 0.4,
    // (The Steeple Rule, kept since 1816: nothing on the hill stands higher than the mill bell and the meeting house.)
    high: (zone, year, core) => zone === "houses" ? 3 : zone === "flats" ? 4 : zone === "shops" ? Math.round(3 + 2 * core) : zone === "backstreet" ? 5 : Math.round(3 + 3 * core),
    booms: [
      { from: 1862, to: 1892, zones: { houses: 0.24, flats: 0.26, shops: 0.3, backstreet: 0.24, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.5 } },
      { from: 1896, to: 1930, zones: { houses: 0.26, flats: 0.3, shops: 0.28, backstreet: 0.2, downtown: 0.3 }, join: { houses: 0.05, flats: 0.4, shops: 0.3, backstreet: 0.36, downtown: 0.5 } },
      { from: 1938, to: 1968, zones: { houses: 0.24, flats: 0.12, shops: 0.2, backstreet: 0.1, downtown: 0.14 }, join: { houses: 0.05, flats: 0.4, shops: 0.36, backstreet: 0.36, downtown: 0.6 } },
      { from: 1974, to: 2023, zones: { houses: 0.19, flats: 0.3, shops: 0.24, backstreet: 0.24, downtown: 0.26 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.6 } },
    ],
    rows: 0.02, lone: 0.8, mills: { type: "millrow", share: 0.05 },
    mix: {
      houses: { saltbox: 9, templehouse: 11, mansardhouse: 11, agenthouse: 7, porchdecker: 8, gambrelcottage: 11, capehouse: 10, barnmodern: 11 },
      flats: { templehouse: 5, mansardhouse: 5, agenthouse: 3, porchdecker: 8, gambrelcottage: 3, barnmodern: 5, millrow: 9, deckerflats: 12, millhillhomes: 11, milllofts: 2 },
      shops: { countrystore: 12, granitefront: 10, slateshop: 12, tavernhouse: 7, mainblock: 11, lunchcar: 4, greenshops: 10, gableglass: 11, odeonhall: 5, millbank: 4, greenhotel: 9, meetinghouse: 3, bellmill: 4, milllofts: 4, clapboardblock: 6 },
      backstreet: { dyehouse: 9, wheelmill: 9, carriagebarn: 7, bellmill: 6, mainblock: 2, granitefront: 2, millrow: 1.4, milllofts: 2 },
      downtown: { granitefront: 4, slateshop: 5, mainblock: 5, bellmill: 9, greenhotel: 8, millbank: 7, odeonhall: 6, clapboardblock: 8, milllofts: 9, gableglass: 3 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The Green, on top of the hill, where the first mill's people built: white paint is the rule there.)
    quarter: { at: (x, z) => Math.hypot(x - 182, z - 182) < 190, plots: [10, 21], part: { shops: 0.6, houses: 0.7 }, mix: { countrystore: 8, granitefront: 6, tavernhouse: 6, meetinghouse: 4, bellmill: 7, greenhotel: 12, slateshop: 4, odeonhall: 7, millbank: 4, milllofts: 3 }, homes: { saltbox: 6, templehouse: 11, agenthouse: 6, mansardhouse: 4 },
      paints: { wood: [[2100, { walls: [0xf2eee2, 0xeae4d4, 0xf6f2ea, 0xe8e8e0], trims: [0x2f4a3c, 0x2b3038, 0xf6f2ea, 0x6a2f2a] }]] } },
    beside: { near: 0.4, part: { shops: 0.4, houses: 0.4 }, mix: { dyehouse: 6, wheelmill: 8, carriagebarn: 5, bellmill: 7, granitefront: 2 }, homes: { saltbox: 6, millrow: 2, porchdecker: 8, templehouse: 3 } },
    accents: [0x7a2f2c, 0x2f4a3c, 0x2f4468, 0xd8a83c, 0x5a6f7a, 0x8a5a3a, 0xe8e0cc, 0x4a3f5a],
    trades: { hotel: "greenhotel", bigBox: "greenshops", bar: "tavernhouse", sportsBar: "tavernhouse", restaurant: "slateshop", diner: "lunchcar", iceCream: "greenshops", cornerStore: "countrystore", gym: "carriagebarn", hardware: "mainblock", autoShop: "carriagebarn", dealership: "carriagebarn", laundromat: "greenshops", electronicsStore: "gableglass", grocery: "greenshops", arcade: "mainblock", theater: "odeonhall", concertHall: "odeonhall", school: "meetinghouse", library: "millbank", hospital: "meetinghouse", bank: "millbank" },
    roofs: [[1870, [0x5a5a58, 0x6a6258, 0x7a7066]], [1940, [0x4a5560, 0x5a5358, 0x6f7a72, 0x5f4a48]], [2100, [0x3f4448, 0x6a7276, 0x5a6a5c, 0x7a5a4c]]],
    paints: {
      wood: [[1860, { walls: [0xf0ebdc, 0xe4d8b4, 0xa8452f, 0xd8c890, 0xe8e4d8, 0x8f9a8c], trims: [0xf6f2e6, 0x2f4a3c, 0x3a3f44] }], [1896, { walls: [0xc8a870, 0x7f9a90, 0xd8b8a0, 0x9a6a5a, 0x8a94a8, 0xe0d4a8, 0x6f7f5c], trims: [0xf4ecd8, 0x5a2f30, 0x2f4440, 0xe8d49c] }],
        [1970, { walls: [0xd8d0b4, 0x8fa8b8, 0xb8c4a0, 0xe8d090, 0xc88a78, 0xf0ece0, 0x7a8a90], trims: [0xf6f2e8, 0x3f4a58, 0x7a3430] }], [2100, { walls: [0x4a5058, 0xb8906a, 0xe8e4da, 0x8a3a30, 0x6a7a70, 0x9a948a], trims: [0x2b2e31, 0xf0ece2, 0xb8804c] }]],
      brick: [[2100, { walls: [0x9a4f3e, 0xb06a50, 0x8a4a40, 0xc08a68], trims: [0xe8e0cc, 0xc8c4b8, 0x2f4a3c] }]],
      stone: [[2100, { walls: [0xb0aca4, 0x9a9a98, 0xc4bcac, 0xa8a4a8], trims: [0xf0ece0, 0x7a2f2c, 0x3a4448] }]],
      metal: [[1970, { walls: [0xc8ccc8, 0x8fa0a4, 0xb84a3a], trims: [0xf0ece0, 0x2f4468] }], [2100, { walls: [0x4f5a60, 0x8a9290, 0x3f464a], trims: [0xf0ece0, 0xb8804c] }]],
      glass: [[2100, { walls: [0x8fa4a8, 0xa4b0ac], trims: [0x3a3f44, 0xb8804c] }]],
    },
    clear: MBK_MARKS.map(([x, z, , kind]) => [x, z, MBK_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["tavernhouse", "meetinghouse"],
  },
  "brick-steelton": {
    entries: true, founded: 1896, growth: 6, tract: 3.2, lots: [7.6, 12], least: 6.6,
    plots: { downtown: [13, 20], shops: [7.6, 17], backstreet: [14, 20] }, through: 0.14, widest: 42, slim: 0.35, flats: 1.6, masonry: 0.6,
    // (The Company's rule until 1934: nothing in the town stood higher than the works' office, twelve storeys. The Frame Code of 1934 lets a building show its steel and go higher.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return year < 1934 ? 4 : 5;
      if (zone === "shops") return year < 1946 ? 3 : 2;
      if (zone === "backstreet") return 4;
      return Math.round(year < 1934 ? 4 + 8 * core : 5 + 14 * core);
    },
    booms: [
      { from: 1901, to: 1928, zones: { houses: 0.24, flats: 0.26, shops: 0.32, backstreet: 0.26, downtown: 0.4 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.5 } },
      { from: 1934, to: 1942, zones: { houses: 0.16, flats: 0.14, shops: 0.24, backstreet: 0.16, downtown: 0.28 }, join: { houses: 0.05, flats: 0.45, shops: 0.3, backstreet: 0.4, downtown: 0.6 } },
      { from: 1946, to: 1968, zones: { houses: 0.3, flats: 0.26, shops: 0.32, backstreet: 0.2, downtown: 0.3 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1970, to: 1986, zones: { houses: 0.12, flats: 0.14, shops: 0.16, backstreet: 0.12, downtown: 0.2 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1994, to: 2023, zones: { houses: 0.18, flats: 0.24, shops: 0.2, backstreet: 0.22, downtown: 0.24 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
    ],
    rows: 0.012, lone: 0.8, mills: { type: "pressedrow", share: 0.06 },
    mix: {
      houses: { foremanhouse: 10, cataloguehouse: 10, pressedrow: 7, enamelhouse: 12, quonsethouse: 7, framehouse: 10, rusthouse: 9, foldhouse: 11 },
      flats: { foremanhouse: 3, pressedrow: 5, enamelhouse: 3, framehouse: 3, rusthouse: 5, foldhouse: 5, steelworkerflats: 12, panelflats: 12, rackflats: 11 },
      shops: { tincornice: 14, streamstore: 12, enameldiner: 6, pylonshop: 11, girdershop: 10, rustshop: 9, foldshop: 11, ladlebar: 4, unionhall: 1.4, skeletonblock: 2, rollingmill: 5, craneshed: 5, silogroup: 4, colourshed: 6 },
      backstreet: { rollingmill: 9, craneshed: 9, silogroup: 6, colourshed: 8, girdershop: 2, tincornice: 2 },
      downtown: { tincornice: 3, streamstore: 3, skeletonblock: 11, decosteel: 11, enameloffice: 10, crossbrace: 10, rusttower: 8, hangtower: 10, steelhotel: 7, unionhall: 1.6 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["parkinglot", 0.05], downtown: ["parkinglot", 0.02] },
    // (The streets beside the works.)
    beside: { near: 0.25, part: { shops: 0.55, houses: 0.4 }, mix: { rollingmill: 8, craneshed: 8, silogroup: 5, colourshed: 5, ladlebar: 1 }, homes: { pressedrow: 8, cataloguehouse: 7, quonsethouse: 5 } },
    accents: [0xe5aa32, 0xc8402f, 0x2f6f8a, 0x3f8a72, 0xf0ead8, 0xe07a4a, 0x35505f, 0x7a4a6a],
    trades: { hotel: "steelhotel", bigBox: "colourshed", bar: "ladlebar", sportsBar: "ladlebar", restaurant: "streamstore", diner: "enameldiner", iceCream: "enameldiner", cornerStore: "tincornice", gym: "girdershop", hardware: "tincornice", autoShop: "pylonshop", dealership: "pylonshop", laundromat: "pylonshop", electronicsStore: "foldshop", grocery: "girdershop", arcade: "streamstore", theater: "streamstore", concertHall: "unionhall", school: "unionhall", library: "unionhall", hospital: "unionhall", bank: "skeletonblock" },
    roofs: [[1930, [0x4a4f55, 0x6a5a50, 0x5a6068]], [1968, [0x6f7a80, 0x4f6a64, 0x8a5a48]], [2100, [0x3f474c, 0x8a5038, 0x9aa4a8]]],
    // (Painted and enamelled steel in clear colours, and steel left to rust.)
    paints: {
      brick: [[1932, { walls: [0x8a6a54, 0x9a7a5c, 0x6f625c, 0xb09478, 0x7f5a50], trims: [0xd8d4c4, 0x3f5a62, 0x8a9a94, 0x35403f] }],
        [2100, { walls: [0xa89480, 0x7a726c, 0xc0ac90], trims: [0x35505f, 0xe5aa32, 0xe8e4d8] }]],
      stone: [[2100, { walls: [0xc0bcb0, 0xa8aaa4, 0xd0c8b4], trims: [0x35505f, 0xe8e4d8, 0x4a4a4a] }]],
      wood: [[1945, { walls: [0xe4e0d0, 0x8fa89c, 0xd0b888, 0x9ab0bc, 0xb87a5a], trims: [0xf4f0e4, 0x35505f, 0x5a4a40] }], [2100, { walls: [0xb08458, 0x5f5a54, 0xc8b090], trims: [0x2f3538, 0xe8e4d8] }]],
      metal: [[1931, { walls: [0x9aa49c, 0xb8b4a4, 0x7a8c90, 0xc4b490], trims: [0x3f4a4c, 0xe8e4d8, 0x8a4a3a] }],
        [1968, { walls: [0xe8e2cc, 0x9ccabc, 0xf0d488, 0xa8c8dc, 0xe8a888, 0x7fb0a8, 0xd0d4d0], trims: [0x35505f, 0xf6f4ea, 0xc8402f, 0x8a9498] }],
        [2100, { walls: [0x9a5a3c, 0x7a4632, 0x4a5a64, 0xd8a03c, 0x3f7f88, 0xc8553a, 0xb8c0c0, 0xe4dfcf], trims: [0x2b3034, 0xe8e4d8, 0xe5aa32] }]],
      glass: [[2100, { walls: [0x86a4ac, 0x7a9490, 0x9ab0b4], trims: [0x35505f, 0x8a4a34, 0xe8e4d8] }]],
    },
    rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["ladlebar", "unionhall"],
  },
  "mainstreet-cedar-junction": {
    entries: true, founded: 1858, growth: 7, tract: 3.4, lots: [7.6, 13], least: 6.6,
    plots: { downtown: [12, 18], shops: [7.6, 15.4], backstreet: [13, 18] }, widest: 40, slim: 0.5, flats: 1.2, masonry: 0.3,
    // (The Lookout Rule of 1911, after a forest fire: the village on Cedar Hill may have five storeys, and no more, so that its fire lookout sees over every roof.)
    high: (zone, year, core) => zone === "houses" ? 3 : zone === "flats" ? 4 : zone === "shops" ? 3 : zone === "backstreet" ? 3 : year < 1911 ? 4 : 5,
    booms: [
      { from: 1874, to: 1896, zones: { houses: 0.24, flats: 0.24, shops: 0.34, backstreet: 0.36, downtown: 0.34 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1908, to: 1930, zones: { houses: 0.28, flats: 0.32, shops: 0.32, backstreet: 0.26, downtown: 0.4 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.45, downtown: 0.6 } },
      { from: 1948, to: 1972, zones: { houses: 0.26, flats: 0.24, shops: 0.24, backstreet: 0.14, downtown: 0.26 }, join: { houses: 0.05, flats: 0.45, shops: 0.36, backstreet: 0.4, downtown: 0.6 } },
      { from: 1986, to: 2023, zones: { houses: 0.28, flats: 0.3, shops: 0.28, backstreet: 0.22, downtown: 0.32 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { logcabin: 10, stationhouse: 11, depotcottage: 11, sawyervilla: 9, carhouse: 5, lookoutcabin: 7, shakeranch: 11, polehouse: 10, cedarbox: 11 },
      flats: { stationhouse: 4, sawyervilla: 3, lookoutcabin: 3, polehouse: 4, cedarbox: 5, loggersrow: 11, trestleflats: 13, timberdecks: 12 },
      shops: { logstore: 10, bracketstore: 12, railbrick: 12, platformshop: 8, cabooseeats: 4, lodgestore: 10, beamglass: 12, saloonyard: 5, junctionhotel: 3, freightblock: 3, timbercourt: 3, lodgetower: 3, mastoffice: 2.5, grangehall: 1.6, roundhouse: 2.5, sawmillshed: 4, tieyard: 2 },
      backstreet: { roundhouse: 8, sawmillshed: 11, tieyard: 7, platformshop: 5, freightblock: 2 },
      downtown: { railbrick: 3, junctionhotel: 10, freightblock: 10, timbercourt: 9, lodgetower: 9, mastoffice: 12, grangehall: 2 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.05], shops: ["yard", 0.04], backstreet: ["yard", 0.06], downtown: ["yard", 0.03] },
    // (The Old Junction, on the level ground where the two lines met: its boards kept the railways' paint when the Cedar Rule of 1945 asked for bare wood on every new wall.)
    quarter: {
      at: (x, z) => (x > -380 && x < -250 && z > -300 && z < -60) || (x > -70 && x < 100 && z > -30 && z < 80), part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { logstore: 11, bracketstore: 10, platformshop: 9, saloonyard: 7, railbrick: 4, junctionhotel: 4, sawmillshed: 4, roundhouse: 3, freightblock: 2, grangehall: 1.6 },
      homes: { logcabin: 10, stationhouse: 12, depotcottage: 12, sawyervilla: 6, carhouse: 3, loggersrow: 6 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        wood: [[2100, { walls: [0xa03c2c, 0xdcb878, 0x3f6a50, 0xc8883a, 0x7a5236, 0xb86a40], trims: [0xf4ead0, 0x2f4a3c, 0x5a2a20] }]],
        shingle: [[2100, { walls: [0xa03c2c, 0xc8883a, 0x3f6a50, 0x7a5236], trims: [0xf4ead0, 0x2f4a3c] }]],
        brick: [[2100, { walls: [0x9a4634, 0xa8583e, 0x7f3e32], trims: [0xf0e0bc, 0x2f4a3c] }]],
      },
    },
    accents: [0xc8402f, 0xe0a83a, 0x2f6a5a, 0x2f4f7a, 0xf0e6cc, 0x8a4a2a, 0x5a7a3a, 0xd8703a],
    trades: { hotel: "junctionhotel", bigBox: "lodgestore", bar: "saloonyard", sportsBar: "saloonyard", restaurant: "lodgestore", diner: "cabooseeats", iceCream: "cabooseeats", cornerStore: "bracketstore", gym: "beamglass", hardware: "platformshop", autoShop: "lodgestore", dealership: "lodgestore", laundromat: "bracketstore", electronicsStore: "beamglass", grocery: "lodgestore", arcade: "railbrick", theater: "grangehall", concertHall: "grangehall", school: "grangehall", library: "grangehall", hospital: "grangehall", bank: "railbrick" },
    roofs: [[1910, [0x6a4a38, 0x7a5a44, 0x5a5048]], [1950, [0x4f5f50, 0x6a4a38, 0x5a4f4a]], [2100, [0x3f4a44, 0x6f5a48, 0x4a5058, 0x8a4a34]]],
    // (Railway paint on boards until the Cedar Rule of 1945, then bare cedar; field stone and red brick.)
    paints: {
      wood: [[1945, { walls: [0xa8482f, 0xd8a848, 0x4f7a5c, 0xb8804c, 0xe8dcb8, 0x5a7a90, 0x8a5a3a], trims: [0xf4ead0, 0x2f4a3c, 0x6a2f22, 0xe0a83a] }], [2100, { walls: [0xb07a48, 0x7a5236, 0xc8a070, 0x4a5a50, 0x9a4a30], trims: [0x2b2e2c, 0xf0e4c8, 0xc8402f] }]],
      shingle: [[2100, { walls: [0xa8744a, 0x7f5a40, 0xc09468, 0x6a7258, 0x8f4a34], trims: [0xf0e4c8, 0x2f4a3c, 0x2b2e2c] }]],
      brick: [[2100, { walls: [0xa04a38, 0xb86a4c, 0x8a4438], trims: [0xf0e0bc, 0x2f4a3c, 0xe0a83a] }]],
      stone: [[2100, { walls: [0x9a9488, 0xb0a48c, 0x8a8a84], trims: [0xf0e4c8, 0x6a2f22] }]],
      metal: [[2100, { walls: [0xb84a34, 0x8a9490, 0x4a6a5c, 0xd0a040], trims: [0xf0e4c8, 0x2b2e2c] }]],
      glass: [[2100, { walls: [0x8aa8a4, 0x9ab4a8], trims: [0x7a5236, 0x2b2e2c] }]],
    },
    clear: CDJ_MARKS.map(([x, z, , kind]) => [x, z, CDJ_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1.4], gardens: true, often: ["saloonyard", "grangehall"],
  },
  "port-gray-haven": {
    entries: true, founded: 1788, growth: 12, tract: 3.4, lots: [7.8, 12.6], least: 6.8,
    plots: { downtown: [12, 18], shops: [7.6, 15.4], backstreet: [13, 18] }, through: 0.1, widest: 40, slim: 0.5, flats: 2, masonry: 0.8,
    // (The Pile Rule: the town stands on sand and soft clay, which bear three storeys. Offices and hotels on driven logs may have five from 1889, and on concrete piles down to the gravel six from 1952.
    // Flats have a fourth storey from 1902, when they get stairs outside.)
    high: (zone, year, core) => zone === "flats" ? (year < 1902 ? 3 : 4) : zone !== "downtown" || year < 1889 ? 3 : Math.round(4 + (year < 1952 ? 1 : 2) * core),
    booms: [
      { from: 1826, to: 1862, zones: { houses: 0.26, flats: 0.26, shops: 0.32, backstreet: 0.34, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.2, backstreet: 0.4, downtown: 0.4 } },
      { from: 1889, to: 1914, zones: { houses: 0.32, flats: 0.34, shops: 0.38, backstreet: 0.44, downtown: 0.44 }, join: { houses: 0.05, flats: 0.4, shops: 0.26, backstreet: 0.45, downtown: 0.5 } },
      { from: 1920, to: 1938, zones: { houses: 0.22, flats: 0.22, shops: 0.26, backstreet: 0.2, downtown: 0.24 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.4, downtown: 0.5 } },
      { from: 1952, to: 1974, zones: { houses: 0.22, flats: 0.24, shops: 0.22, backstreet: 0.14, downtown: 0.3 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1990, to: 2023, zones: { houses: 0.26, flats: 0.3, shops: 0.28, backstreet: 0.16, downtown: 0.32 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.01, lone: 0.8,
    mix: {
      houses: { saltcottage: 9, widowhouse: 10, stilthouse: 8, hullhouse: 11, netmender: 10, keeperhouse: 10, porchbungalow: 12, boatgarage: 11, silverbox: 12 },
      flats: { widowhouse: 4, stilthouse: 3, hullhouse: 3, netmender: 4, keeperhouse: 3, silverbox: 4, netrow: 11, wharfflats: 13, loftstack: 13 },
      shops: { shipstore: 12, squallshop: 13, netloftshop: 11, chowdershack: 8, whalertavern: 6, fishhall: 10, beaconshop: 11, driftmodern: 13, sailworks: 3, herringworks: 3, canneryshed: 3, captainshotel: 3, masterbank: 2.4, greyexchange: 2, seawallblock: 2.4, mistglass: 2.4, whalemenshall: 1.4 },
      backstreet: { sailworks: 9, herringworks: 10, canneryshed: 9, netloftshop: 6, shipstore: 5, fishhall: 5, squallshop: 3 },
      downtown: { captainshotel: 11, masterbank: 9, greyexchange: 10, seawallblock: 10, mistglass: 12, whalemenshall: 2, shipstore: 4, squallshop: 2, beaconshop: 2 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.02] },
    // (The streets beside the docks.)
    beside: { near: 0.25, part: { shops: 0.42, houses: 0.4 }, mix: { sailworks: 8, herringworks: 9, canneryshed: 9, netloftshop: 4, fishhall: 4 }, homes: { stilthouse: 8, netmender: 7, hullhouse: 5, saltcottage: 3, boatgarage: 5, silverbox: 2, netrow: 2 } },
    // (The Lee, the first landing, behind the shingle bank that broke the gale of 1888: the Tide Order of that year asked for bare boards on every new wall, and the Lee was left its paint and tar.)
    quarter: {
      at: (x, z) => x > 9 && x < 249 && z > -471 && z < -171, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { shipstore: 14, whalertavern: 9, squallshop: 7, netloftshop: 5, sailworks: 6, herringworks: 4, captainshotel: 2, masterbank: 2, whalemenshall: 1.6 },
      homes: { saltcottage: 12, widowhouse: 11, stilthouse: 9, netrow: 6, hullhouse: 4, netmender: 4 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        wood: [[2100, { walls: [0x963c2c, 0xc89a48, 0x46535a, 0x5a8890, 0xe2d8bc, 0x7a4a34], trims: [0xf0ece0, 0xf0ece0, 0x3a4246] }]],
        shingle: [[2100, { walls: [0x963c2c, 0x4a5254, 0xb8904c, 0x8a7a68], trims: [0xf0ece0, 0xf0ece0, 0x3f5f70] }]],
      },
    },
    accents: [0xe8702c, 0xa0483a, 0x3f8a96, 0xf0e8d8, 0xd8a83c, 0x2f5f70],
    trades: { hotel: "captainshotel", bigBox: "fishhall", bar: "whalertavern", sportsBar: "whalertavern", restaurant: "chowdershack", diner: "chowdershack", iceCream: "chowdershack", cornerStore: "beaconshop", gym: "driftmodern", hardware: "shipstore", autoShop: "fishhall", dealership: "fishhall", laundromat: "squallshop", electronicsStore: "driftmodern", grocery: "fishhall", arcade: "squallshop", theater: "whalemenshall", concertHall: "whalemenshall", school: "whalemenshall", library: "whalemenshall", hospital: "whalemenshall", bank: "masterbank" },
    roofs: [[2100, [0x5f676a, 0x525a5e, 0x566064, 0x6f7472, 0x7a4a40]]],
    // (Paint was dear, so most old boards were bare too. Since the Tide Order every new board and shingle is left to go silver, and only trim and doors are painted.)
    paints: {
      wood: [[1889, { walls: [0xa9aaa2, 0x9aa19e, 0xe2e0d6, 0x8c9694, 0xa0483a, 0xc4c1b4, 0x5a8890], trims: [0xf0ece0, 0xa0483a, 0x3f5f70, 0x3a4246] }], [2100, { walls: [0xa9aaa2, 0x9aa19e, 0xc4c1b4, 0x8c9694, 0xb8b0a0], trims: [0xf0ece0, 0xf0ece0, 0xa0483a, 0x3f5f70, 0x3a4246] }]],
      shingle: [[2100, { walls: [0x9ea39c, 0x989184, 0xb0aca0, 0x868f8e], trims: [0xf0ece0, 0xf0ece0, 0xa0483a, 0x3f5f70] }]],
      brick: [[2100, { walls: [0x9a5a4a, 0x8a6a5c, 0xa87868], trims: [0xf0ece0, 0x3a4246] }]],
      stone: [[2100, { walls: [0x9aa4a6, 0xb4b7b0, 0x808c90], trims: [0xf0ece0, 0x3f5f70] }]],
      metal: [[2100, { walls: [0x98a09c, 0xa0483a, 0x5f848e], trims: [0xf0ece0, 0x3a4246] }]],
      concrete: [[2100, { walls: [0xbcbdb4, 0xa8aca6, 0xccc8bc], trims: [0xf0ece0, 0xa0483a, 0x3f5f70] }]],
      glass: [[2100, { walls: [0x9ab0b4, 0xb0c0be], trims: [0xf0ece0, 0x3a4246] }]],
    },
    rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["whalertavern", "whalemenshall"],
    ways: { "-8,-3,2": -6.3, "6,-8,2": 1.1 },   // (off a tree and a lamp on streets where no truck stops)
  },
  "mainstreet-pleasantville": {
    entries: true, founded: 1886, growth: 8.5, tract: 3.4, lots: [8.4, 13.4], least: 7,
    plots: { downtown: [12, 19], shops: [8, 16], backstreet: [14, 20] }, through: 0.1, widest: 42, slim: 0.4, flats: 1.2, masonry: 0.3,
    // (The Pleasantville Plan of 1946 allows a house of 1947 to 1964 two storeys, since its sleepers have to be able to leave by a window.)
    high: (zone, year, core) => zone === "houses" ? (year > 1946 && year < 1965 ? 2 : 3) : zone === "flats" ? 4 : zone === "shops" ? 3 : zone === "backstreet" ? 3 : Math.round(3 + 3 * core),
    booms: [
      { from: 1896, to: 1928, zones: { houses: 0.2, flats: 0.16, shops: 0.28, backstreet: 0.26, downtown: 0.32 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1946, to: 1958, zones: { houses: 0.46, flats: 0.4, shops: 0.42, backstreet: 0.34, downtown: 0.36 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.45, downtown: 0.6 } },
      { from: 1959, to: 1974, zones: { houses: 0.42, flats: 0.42, shops: 0.42, backstreet: 0.26, downtown: 0.44 }, join: { houses: 0.05, flats: 0.45, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
      { from: 1990, to: 2023, zones: { houses: 0.12, flats: 0.24, shops: 0.16, backstreet: 0.1, downtown: 0.22 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.7 } },
    ],
    rows: 0.03, lone: 0.7,
    mix: {
      houses: { prairiefarm: 8, dutchgambrel: 7, tractcottage: 11, ranchlong: 12, splitlevel: 12, butterflyhouse: 12, futurehouse: 11, pastelmansard: 9, retromodern: 10 },
      flats: { prairiefarm: 3, dutchgambrel: 3, ranchlong: 3, splitlevel: 4, futurehouse: 3, retromodern: 4, gardenflats: 11, motelflats: 12, townterrace: 11 },
      shops: { mainstreetbrick: 11, streamdrug: 11, zigzagshop: 12, gianttreat: 9, atomicdiner: 7, archmarket: 11, tikibar: 6, retrofront: 10, roundbank: 4, motorinn: 5, panelblock: 5, newplaza: 4, spacehall: 1.6, creamery: 3, toyworks: 4, bottleplant: 4 },
      backstreet: { creamery: 9, toyworks: 10, bottleplant: 9, mainstreetbrick: 2 },
      downtown: { mainstreetbrick: 3, streamdrug: 3, commercialhotel: 9, motorinn: 10, roundbank: 9, panelblock: 12, newplaza: 11, spacehall: 2 },
    },
    empty: { houses: ["yard", 0.06], flats: ["yard", 0.04], shops: ["parkinglot", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.03] },
    beside: { near: 0.25, part: { shops: 0.4, houses: 0.25 }, mix: { creamery: 7, toyworks: 9, bottleplant: 8 }, homes: { tractcottage: 9, prairiefarm: 5, dutchgambrel: 4 } },
    // (The Old Depot, round the first railway stop: the Plan and the sign contest made no rules for it, so its brick and its farmhouses stayed.)
    quarter: {
      at: (x, z) => x > -590 && x < -290 && z > 190 && z < 430, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { mainstreetbrick: 16, creamery: 5, commercialhotel: 5, streamdrug: 2, spacehall: 1.4 },
      homes: { prairiefarm: 12, dutchgambrel: 11, cottage: 5 },
      high: (zone) => zone === "houses" ? 2 : zone === "downtown" ? 4 : 3,
      paints: {
        wood: [[2100, { walls: [0xf0e8d4, 0xa84436, 0x8aa078, 0xd8b868, 0x8094a0, 0xe0d0b0], trims: [0xfaf4e4, 0x3a5a48, 0x6a2f26] }]],
        shingle: [[2100, { walls: [0x9a7a5a, 0x8aa078, 0xa84436, 0xb89a74], trims: [0xfaf4e4, 0x3a5a48] }]],
        brick: [[2100, { walls: [0x9a4a38, 0xb86a48, 0x84402f, 0xc89468, 0xa85a40], trims: [0xf0e4c8, 0x3a5a48, 0x4a3a34] }]],
        tile: [[2100, { walls: [0xf0e6cc, 0x3f6a54, 0x8a3a30], trims: [0xfaf4e4, 0x4a3a34] }]],
        stucco: [[2100, { walls: [0xe8dcc0, 0xd0b890, 0xc8cdb4], trims: [0x3a5a48, 0x6a2f26] }]],
      },
    },
    accents: [0xd8322a, 0x1f9f9a, 0xe0559a, 0xf0b820, 0xf6ecd2, 0x3f78c0, 0xf08a5a, 0x7fd0bb],
    trades: { hotel: "commercialhotel", bigBox: "archmarket", bar: "tikibar", sportsBar: "tikibar", restaurant: "atomicdiner", diner: "atomicdiner", iceCream: "gianttreat", cornerStore: "mainstreetbrick", gym: "retrofront", hardware: "mainstreetbrick", autoShop: "zigzagshop", dealership: "zigzagshop", laundromat: "zigzagshop", electronicsStore: "retrofront", grocery: "archmarket", arcade: "streamdrug", theater: "spacehall", concertHall: "spacehall", school: "spacehall", library: "spacehall", hospital: "spacehall", bank: "roundbank" },
    roofs: [[1945, [0x8a4a44, 0x6a6460, 0x4a6f6a]], [2100, [0xb8403a, 0x2f7f86, 0xb9b4a6, 0x4a6f9a, 0xe0a06a]]],
    paints: {
      wood: [[2100, { walls: [0xf09ca6, 0x7fd0bb, 0xf6ecd2, 0x86bfe8, 0xf2cf5e, 0xf0a070, 0xfaf8f0], trims: [0xfaf8f0, 0x1f7f86, 0xd8322a, 0x4a4644] }]],
      stucco: [[2100, { walls: [0xf6ecd2, 0xf4b0b8, 0x9adccc, 0xa8d0ec, 0xf4d878, 0xf4b48c], trims: [0xfaf8f0, 0x1f9f9a, 0xe0559a, 0x3a4a5a] }]],
      brick: [[1945, { walls: [0xc0604a, 0xd8a070, 0xb85a48], trims: [0xf6ecd2, 0x1f7f86, 0x4a3a34] }], [2100, { walls: [0xe0a888, 0xc87860, 0xecd0b0, 0xb8705c], trims: [0xfaf8f0, 0x1f9f9a, 0xd8322a] }]],
      tile: [[2100, { walls: [0x2fa8a2, 0xe2604e, 0xf2e2bc, 0xf0c452, 0xee8f9c, 0x7cc4d8], trims: [0xfaf8f0, 0xd8322a, 0x2b3038, 0xc8d0d4] }]],
      metal: [[2100, { walls: [0xc8d0d4, 0x62b8b0, 0xefc66a, 0xe88d78], trims: [0xfaf8f0, 0xd8322a, 0x1f7f86] }]],
      glass: [[2100, { walls: [0xa8d8dc, 0xb8dcd0], trims: [0xfaf8f0, 0xd8322a, 0x1f7f86, 0xf0b820] }]],
      concrete: [[2100, { walls: [0xf0e8d8, 0xe0d4c0], trims: [0x1f9f9a, 0xe0559a, 0xf0b820] }]],
      stone: [[2100, { walls: [0xc8a888, 0xb0a090], trims: [0x3a2a20, 0x1f7f86] }]],
    },
    clear: PLE_YARDS, rock: true, wide: true, forecourt: [0, 1.8], gardens: true,
  },
  "mainstreet-maple-falls": {
    entries: true, founded: 1822, growth: 8, tract: 3.4, lots: [7.4, 12.6], least: 6.6,
    plots: { downtown: [12, 18], shops: [7.6, 15.4], backstreet: [13, 18] }, widest: 40, slim: 0.5, flats: 1.4, masonry: 0.4,
    // (The Falls Rule of 1904 keeps the falls in sight: houses and shops stop at three storeys, and only downtown, whose Main Street runs straight at the falls, may have six.)
    high: (zone, year) => zone === "houses" ? 3 : zone === "flats" ? 4 : zone === "shops" ? 3 : zone === "backstreet" ? 4 : year < 1904 ? 5 : 6,
    booms: [
      { from: 1868, to: 1894, zones: { houses: 0.24, flats: 0.24, shops: 0.32, backstreet: 0.34, downtown: 0.34 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1904, to: 1932, zones: { houses: 0.3, flats: 0.32, shops: 0.32, backstreet: 0.24, downtown: 0.38 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.45, downtown: 0.6 } },
      { from: 1952, to: 1978, zones: { houses: 0.3, flats: 0.28, shops: 0.28, backstreet: 0.14, downtown: 0.3 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1988, to: 2023, zones: { houses: 0.26, flats: 0.3, shops: 0.28, backstreet: 0.16, downtown: 0.3 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.012, lone: 0.8,
    mix: {
      houses: { sugarhouse: 10, millercottage: 9, chaletlodge: 10, swissvilla: 11, rusticcamp: 11, steepcottage: 17, peakframe: 11, skihouse: 12, stoneglass: 10 },
      flats: { millercottage: 4, chaletlodge: 4, swissvilla: 3, skihouse: 4, stoneglass: 4, weaversrow: 20, balconylodge: 13, alpineflats: 12 },
      shops: { rubblestore: 11, carvedfront: 13, alpineshop: 12, tavernstone: 5, fudgekitchen: 6, snowmarket: 10, gearshop: 11, prismlodge: 11, fallshotel: 3, stonebank: 3, alphornhall: 1.6, racemill: 3, maplesugary: 3, turbinehouse: 3 },
      backstreet: { racemill: 9, maplesugary: 9, turbinehouse: 9, rubblestore: 2 },
      downtown: { carvedfront: 3, rubblestore: 3, fallshotel: 11, stonebank: 8, steepcourt: 16, skilodge: 11, crystalblock: 12, alphornhall: 2 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.03] },
    // (The Old Race, below the west end of the escarpment, where the first mills took their water from the falls. Its mills kept four storeys when the Falls Rule
    // gave shops three, and its boards were left bare or red when the rest of the town stained them. The town has protected it since.)
    quarter: {
      at: (x, z) => x > -560 && x < -130 && z > 190 && z < 345, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { rubblestore: 15, racemill: 9, weaversrow: 8, tavernstone: 3, maplesugary: 5, carvedfront: 4, fallshotel: 3, stonebank: 2, alphornhall: 1.6 },
      homes: { millercottage: 12, sugarhouse: 11, weaversrow: 9, swissvilla: 4, chaletlodge: 3 },
      high: (zone) => zone === "houses" ? 2 : 4,
      paints: {
        wood: [[2100, { walls: [0x8c8478, 0x7a2f28, 0x6f5a44, 0xa89c88, 0xb08848, 0x5f665c], trims: [0xe8dcc0, 0x3f2a22, 0x6a2a24] }]],
        stone: [[2100, { walls: [0x9a9282, 0x868076, 0xb0a084, 0x8e9288, 0xa8947c], trims: [0xe8dcc0, 0x6a2a24, 0x3f4a3e] }]],
        stucco: [[2100, { walls: [0xe0d4b8, 0xcdb890, 0xc8c0a8], trims: [0x3f2a22, 0x6a2a24, 0x3f4a3e] }]],
      },
    },
    accents: [0xb82f24, 0xd8772a, 0xe8b030, 0x2f5a44, 0x2f4f6a, 0xf0e4cc, 0x7a2f3a, 0x5a7a4a],
    trades: { hotel: "fallshotel", bigBox: "snowmarket", bar: "tavernstone", sportsBar: "tavernstone", restaurant: "alpineshop", diner: "fudgekitchen", iceCream: "fudgekitchen", cornerStore: "carvedfront", gym: "gearshop", hardware: "rubblestore", autoShop: "snowmarket", dealership: "snowmarket", laundromat: "alpineshop", electronicsStore: "prismlodge", grocery: "snowmarket", arcade: "alpineshop", theater: "alphornhall", concertHall: "alphornhall", school: "alphornhall", library: "alphornhall", hospital: "alphornhall", bank: "stonebank" },
    roofs: [[1910, [0x5a4a40, 0x6a6460, 0x7a4a38]], [1960, [0x6a4032, 0x4f5a54, 0x5a4a42]], [2100, [0x3f4448, 0x7a3f34, 0x4f5f64, 0x6a5a4c]]],
    // (Autumn all year: maple red, amber and moss on dark boards and grey stone.)
    paints: {
      wood: [[1950, { walls: [0x8a3a2c, 0xc88a44, 0x6a4a38, 0x4f6a54, 0xd8b070, 0xe8d8b4, 0x7a3a44], trims: [0xf4e8cc, 0x2f4a3c, 0xe8b030, 0x4a2a22] }], [2100, { walls: [0xa85a34, 0x5a4438, 0xc89458, 0x4a5a5c, 0x8a3a30], trims: [0xf0e4cc, 0x2b2e30, 0xe8a030] }]],
      stucco: [[2100, { walls: [0xf0e4c8, 0xe8cc98, 0xd8a890, 0xc8ccb0, 0xe0b8a0], trims: [0x5a3426, 0x2f4a3c, 0x7a2f2a] }]],
      stone: [[2100, { walls: [0xa09a90, 0x8a8884, 0xb4a48c, 0x98a09c], trims: [0xf0e4cc, 0x8a3a2c, 0x4a3a30] }]],
      metal: [[2100, { walls: [0x8a3a30, 0x5a6a68, 0xc8803a], trims: [0xf0e4cc, 0x2b2e30] }]],
      glass: [[2100, { walls: [0x8fb0b8, 0xa0b8b8], trims: [0x5a3426, 0x2b2e30, 0xc88a44] }]],
      brick: [[2100, { walls: [0x9a4636, 0xb06a4c], trims: [0xf0e0c0, 0x2f4a3c] }]],
    },
    clear: MPF_MARKS.map(([x, z, , kind]) => [x, z, MPF_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["tavernstone", "alphornhall"],
  },
  "mainstreet-willow-creek": {
    entries: true, founded: 1812, growth: 8, tract: 3.4, lots: [7.6, 12.8], least: 6.8,
    plots: { downtown: [12, 18], shops: [7.8, 16], backstreet: [13, 18] }, widest: 40, slim: 0.5, flats: 1.3, masonry: 0.3,
    // (The Willow Rule of 1871: no eave stands above the willows, so only a floor inside the roof makes a fourth storey, and every new front has a porch or a bay.)
    high: (zone, year) => zone === "houses" ? 3 : zone === "flats" ? 4 : zone === "shops" ? 3 : zone === "backstreet" ? (year < 1871 ? 4 : 3) : year < 1871 ? 5 : 4,
    booms: [
      { from: 1840, to: 1866, zones: { houses: 0.24, flats: 0.24, shops: 0.32, backstreet: 0.36, downtown: 0.34 }, join: { houses: 0.05, flats: 0.4, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1872, to: 1908, zones: { houses: 0.36, flats: 0.36, shops: 0.38, backstreet: 0.3, downtown: 0.42 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.45, downtown: 0.6 } },
      { from: 1920, to: 1952, zones: { houses: 0.3, flats: 0.24, shops: 0.28, backstreet: 0.16, downtown: 0.24 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.4, downtown: 0.6 } },
      { from: 1978, to: 2023, zones: { houses: 0.3, flats: 0.32, shops: 0.26, backstreet: 0.16, downtown: 0.32 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0, lone: 0.8,
    mix: {
      houses: { brooksaltbox: 9, carpentergothic: 12, lacecottage: 12, octagonhome: 8, shinglecottage: 11, rolledeave: 10, creekcabin: 12, gardenpavilion: 8, newcottage: 9 },
      flats: { carpentergothic: 4, lacecottage: 3, shinglecottage: 4, octagonhome: 3, newcottage: 4, spinnerrow: 19, verandahflats: 13, streamsideflats: 12 },
      shops: { millstore: 11, scrollfront: 13, bowwindowshop: 11, teacottage: 7, boathouseshop: 10, orchardmarket: 9, bridgeinn: 5, glasshouseshop: 10, villagebank: 3, riverhotel: 3, stonemillblock: 2, mansardinn: 3, creeklofts: 3, villagehall: 1.6, creekmill: 3, cooperbarn: 3, icehousework: 3 },
      backstreet: { creekmill: 10, cooperbarn: 9, icehousework: 9, millstore: 2, orchardmarket: 2 },
      downtown: { scrollfront: 3, millstore: 2, riverhotel: 11, stonemillblock: 9, villagebank: 8, mansardinn: 10, creeklofts: 12, villagehall: 2 },
    },
    empty: { houses: ["yard", 0.08], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.03] },
    // (The Millrace, on both banks below the weir, where the grist mill of 1812 stood: its flat fronts, tall mills and earth paints are older than the Willow Rule, and its charter keeps them.)
    quarter: {
      at: (x, z) => x > -270 && x < 200 && z > 100 && z < 300, from: 1813, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [8.6, 18],
      mix: { millstore: 13, bowwindowshop: 6, bridgeinn: 7, scrollfront: 3, creekmill: 8, cooperbarn: 7, stonemillblock: 5, villagehall: 2 },
      homes: { brooksaltbox: 14, carpentergothic: 6, octagonhome: 5 },
      high: (zone, year) => zone === "houses" ? 2 : year < 1871 ? 4 : 3,
      paints: {
        wood: [[2100, { walls: [0x9c4a34, 0xd0a45c, 0xe8dcbc, 0x8a8f6c, 0x8c6c4c, 0x70858c, 0xb87850], trims: [0xf0e6cc, 0x4a3426, 0x3f5546] }]],
        stone: [[2100, { walls: [0xb0a080, 0xa09a8c, 0xc0aa84, 0x94907c], trims: [0xf0e6cc, 0x4a3426, 0x7a3a2c] }]],
        stucco: [[2100, { walls: [0xe8d8b4, 0xd8bc90, 0xcfc8a4], trims: [0x4a3426, 0x3f5546] }]],
      },
    },
    accents: [0x3f8f8a, 0xe8b83c, 0x6f9a3c, 0xc8503a, 0xd890a0, 0x6a7fb0, 0xf3f1e8, 0x7a5236],
    trades: { hotel: "riverhotel", bigBox: "orchardmarket", bar: "bridgeinn", sportsBar: "bridgeinn", restaurant: "boathouseshop", diner: "teacottage", iceCream: "teacottage", cornerStore: "scrollfront", gym: "boathouseshop", hardware: "millstore", autoShop: "orchardmarket", dealership: "orchardmarket", laundromat: "bowwindowshop", electronicsStore: "glasshouseshop", grocery: "orchardmarket", arcade: "boathouseshop", theater: "villagehall", concertHall: "villagehall", school: "villagehall", library: "villagehall", hospital: "villagehall", bank: "villagebank" },
    roofs: [[1930, [0x7b6f60, 0x8a6a4a, 0x6e6254, 0x5f6f60]], [2100, [0x7d7464, 0x55605c, 0x8a5a44, 0x6a7a6a]]],
    paints: {
      wood: [[1945, { walls: [0xf3f1e8, 0xc3d4b8, 0xb4c8d8, 0xf0c8b8, 0xe8d49c, 0x9c4a3c, 0xc8b4d0, 0x8fb0a4], trims: [0xfbf8ee, 0x4a6a50, 0xc8503a, 0x3f6f7a, 0x7a4a5a] }], [2100, { walls: [0xa88a68, 0x8fa58c, 0xe9dfc4, 0x7d93a0, 0xc88a5a, 0xf3f1e8], trims: [0xfbf8ee, 0x3a4a42, 0xe8b83c, 0x8a3a30] }]],
      stucco: [[2100, { walls: [0xf4ead0, 0xf0d4bc, 0xdce4c8, 0xf0dc9c], trims: [0x6a4a34, 0x3f6f5a, 0xb04a3a] }]],
      stone: [[2100, { walls: [0xb8a890, 0xa09a8c, 0xc8b494, 0x98a094], trims: [0xf3f1e8, 0x4a6a50, 0x8a3a30] }]],
      glass: [[2100, { walls: [0x9cc0b8, 0xb0ccc0], trims: [0xf3f1e8, 0x4a6a50, 0x6a4a34] }]],
      brick: [[2100, { walls: [0xb0604a, 0xc08060], trims: [0xf3f1e8, 0x4a6a50] }]],
    },
    rock: true, wide: true, forecourt: [0, 1.2], gardens: true, often: ["bridgeinn", "villagehall"],
  },
  "port-ferryport": {
    entries: true, founded: 1842, growth: 5, tract: 3.4, lots: [7.4, 12.4], least: 6.6,
    plots: { downtown: [12, 18], shops: [7.4, 15.4], backstreet: [13, 18] }, through: 0.1, widest: 40, slim: 0.5, flats: 1.5, masonry: 0.5,
    // (The Harbour Lights Order of 1888: ships come in with the ferry's two leading lights in line, so nothing new may stand up into the way between them. Roofs step down from the
    // middle of a downtown, and works by the water lose their fourth storey.)
    high: (zone, year, core) => zone === "houses" || zone === "shops" ? 3 : zone === "flats" ? 4 : zone === "backstreet" ? (year < 1888 ? 4 : 3) : year < 1888 ? 4 : Math.round(3 + 4 * core),
    booms: [
      { from: 1856, to: 1884, zones: { houses: 0.24, flats: 0.32, shops: 0.3, backstreet: 0.34, downtown: 0.32 }, join: { houses: 0.05, flats: 0.6, shops: 0.22, backstreet: 0.45, downtown: 0.5 } },
      { from: 1888, to: 1914, zones: { houses: 0.32, flats: 0.32, shops: 0.36, backstreet: 0.28, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.28, backstreet: 0.45, downtown: 0.6 } },
      { from: 1928, to: 1966, zones: { houses: 0.32, flats: 0.36, shops: 0.34, backstreet: 0.2, downtown: 0.36 }, join: { houses: 0.05, flats: 0.45, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
      { from: 1984, to: 2023, zones: { houses: 0.24, flats: 0.32, shops: 0.28, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.05, flats: 0.5, shops: 0.34, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.012, lone: 0.7,
    mix: {
      houses: { pilotcottage: 9, slatehung: 10, captainbow: 10, ironverandah: 11, lookouthouse: 10, bungalowdeck: 9, steamerhouse: 12, slopeterrace: 10, sailhouse: 12 },
      flats: { slatehung: 3, captainbow: 3, ironverandah: 3, lookouthouse: 2, steamerhouse: 4, sailhouse: 3, bowterrace: 26, deckflats: 15, quayflats: 12 },
      shops: { chandler: 11, ironarcade: 12, tiledshop: 11, funnelcafe: 8, anchorpub: 5, terminalmarket: 9, wheelhouseshop: 10, sailshop: 11, customhouse: 2, grandpierhotel: 3, shippingoffice: 3, linerblock: 2, marinershall: 1.6, bondstore: 5, ropewalk: 4, engineshop: 4 },
      backstreet: { chandler: 5, bondstore: 12, ropewalk: 10, engineshop: 11, tiledshop: 3, funnelcafe: 2, terminalmarket: 3, wheelhouseshop: 4, sailshop: 4 },
      downtown: { ironarcade: 3, tiledshop: 2, grandpierhotel: 13, customhouse: 7, shippingoffice: 20, linerblock: 14, harbourglass: 12, marinershall: 2 },
    },
    empty: { houses: ["yard", 0.07], flats: ["yard", 0.04], shops: ["yard", 0.03], backstreet: ["yard", 0.05], downtown: ["yard", 0.03] },
    beside: { near: 0.25, part: { shops: 0.45, houses: 0.35 }, mix: { chandler: 5, bondstore: 12, ropewalk: 10, engineshop: 11, ironarcade: 2, terminalmarket: 2, wheelhouseshop: 4, sailshop: 3 }, homes: { pilotcottage: 9, slatehung: 7, bungalowdeck: 5, slopeterrace: 5, sailhouse: 3, bowterrace: 3 } },
    // (The Pilots' Landing behind the middle quays, where the first pilots drew up their boats: its walls were red with hull paint and black with tar long before the Harbour Lights Order kept red for the
    // harbour's own marks.)
    quarter: {
      at: (x, z) => x < 129 && z > 309 && x > (z < 429 ? -231 : -171) && z < 489, part: { shops: 0.95, houses: 0.96 }, spare: 0.12, plots: [7.6, 17],
      mix: { chandler: 14, anchorpub: 9, bondstore: 6, ropewalk: 5, ironarcade: 5, customhouse: 2.4, marinershall: 1.6, tiledshop: 2 },
      homes: { pilotcottage: 13, slatehung: 12, captainbow: 8, lookouthouse: 3, bowterrace: 14 },
      high: (zone) => zone === "houses" ? 2 : 3,
      paints: {
        stucco: [[2100, { walls: [0xa83e30, 0xc8923c, 0x39434a, 0xeee6d2, 0xb87a58], trims: [0xf6f4ec, 0xf6f4ec, 0x1f3f5a, 0x24303a] }]],
        wood: [[2100, { walls: [0x39434a, 0xa03a2c, 0x5a4a40, 0xc8923c], trims: [0xf6f4ec, 0xf6f4ec, 0x1f3f5a] }]],
        tile: [[2100, { walls: [0x4a5a66, 0x96402f, 0x5f6e78], trims: [0xf6f4ec, 0x24303a] }]],
        brick: [[2100, { walls: [0x9a4634, 0xa85440, 0x7f3e32], trims: [0xf6f4ec, 0x24303a] }]],
        stone: [[2100, { walls: [0xb0a894, 0x9a9c94, 0x8a8a80], trims: [0xa03a2c, 0xf6f4ec, 0x24303a] }]],
        metal: [[2100, { walls: [0xa03a2c, 0x39434a, 0xeee6d2], trims: [0xf6f4ec, 0xc8923c] }]],
      },
    },
    accents: [0xd23a2c, 0x1f4f7a, 0xf0c030, 0x1f8a80, 0xf6f4ec, 0xe8703a, 0x3a4a5a, 0x7ab8c8],
    trades: { hotel: "grandpierhotel", bigBox: "terminalmarket", bar: "anchorpub", sportsBar: "anchorpub", restaurant: "funnelcafe", diner: "funnelcafe", iceCream: "funnelcafe", cornerStore: "tiledshop", gym: "wheelhouseshop", hardware: "chandler", autoShop: "terminalmarket", dealership: "terminalmarket", laundromat: "tiledshop", electronicsStore: "sailshop", grocery: "terminalmarket", arcade: "ironarcade", theater: "marinershall", concertHall: "marinershall", school: "marinershall", library: "marinershall", hospital: "marinershall", bank: "customhouse" },
    roofs: [[1925, [0x4f5f70, 0x5a6470, 0x9a5a44]], [2100, [0xd0d4d0, 0x5f7f88, 0x4a5a68, 0xa85a48]]],
    // (White and cream above bands of navy, signal red and sea green. Since the Harbour Lights Order of 1888 no new wall is red, because red marks the harbour's own marks; trim and doors may be.)
    paints: {
      stucco: [[2100, { walls: [0xf6f4ec, 0xf0e2c0, 0xa8d0d8, 0xf0b8a0, 0xc8dcc8, 0xe8d088], trims: [0x1f4f7a, 0xd23a2c, 0x1f8a80, 0xf6f4ec] }]],
      wood: [[1888, { walls: [0xf6f4ec, 0x3f7a94, 0xc8503c, 0x8fb8b0, 0xe8c060, 0x4a5a6a], trims: [0xf6f4ec, 0x1f3f5a, 0xf0c030, 0xd23a2c] }], [2100, { walls: [0xf6f4ec, 0x3f7a94, 0x8fb8b0, 0xe8c060, 0x4a5a6a, 0xa8b8bc], trims: [0xf6f4ec, 0x1f3f5a, 0xf0c030, 0xd23a2c] }]],
      tile: [[1888, { walls: [0x5f7484, 0x1f7f80, 0x2f5f8a, 0xe8e0c8, 0xb84a3a, 0x7a8f98], trims: [0xf6f4ec, 0xf0c030, 0x1f3f5a] }], [2100, { walls: [0x5f7484, 0x1f7f80, 0x2f5f8a, 0xe8e0c8, 0xd8b050, 0x7a8f98], trims: [0xf6f4ec, 0xf0c030, 0x1f3f5a] }]],
      brick: [[1888, { walls: [0xa85440, 0xc89a68, 0x8a4a3c], trims: [0xf6f4ec, 0x1f4f7a, 0x1f6a60] }], [2100, { walls: [0xc89a68, 0xb89a80, 0x8a7060], trims: [0xf6f4ec, 0x1f4f7a, 0x1f6a60] }]],
      stone: [[2100, { walls: [0xc8c4b4, 0xa8aca8, 0xd8ccb0], trims: [0x1f4f7a, 0xf6f4ec, 0xb03a2c] }]],
      metal: [[1888, { walls: [0xf0f0ea, 0x3f7a8a, 0x8a9aa4, 0xc84a38], trims: [0xf0c030, 0x1f3f5a, 0xf6f4ec] }], [2100, { walls: [0xf0f0ea, 0x3f7a8a, 0x8a9aa4, 0x4f6a78], trims: [0xf0c030, 0x1f3f5a, 0xf6f4ec, 0xd23a2c] }]],
      concrete: [[2100, { walls: [0xe4e2d8, 0xc8ccc8], trims: [0xd23a2c, 0x1f4f7a, 0xf0c030] }]],
      glass: [[2100, { walls: [0x8fc0cc, 0xa8d0d0], trims: [0xf6f4ec, 0x1f3f5a, 0xd23a2c] }]],
    },
    clear: FYP_MARKS.map(([x, z, , kind]) => [x, z, FYP_ROOM[kind]]), rock: true, wide: true, forecourt: [0, 1.1], gardens: true, often: ["anchorpub", "marinershall"],
  },
  "victorian-ravensgate": RAVENSGATE_TOWN,
  "brick-ironworks": {
    entries: true, founded: 1870, growth: 6.4, tract: 3.7, lots: [5.2, 7], least: 5.4,
    booms: [
      { from: 1916, to: 1930, zones: { houses: 0.12, flats: 0.24, shops: 0.28, backstreet: 0.2, downtown: 0.42 }, join: { flats: 0.55, shops: 0.5, downtown: 0.7, backstreet: 0.5 } },
      { from: 1950, to: 1974, zones: { houses: 0.09, flats: 0.13, shops: 0.14, backstreet: 0.14, downtown: 0.28 }, join: { houses: 0.35, flats: 0.5, shops: 0.45, downtown: 0.75, backstreet: 0.5 } },
      { from: 1990, to: 2022, zones: { houses: 0.04, flats: 0.06, shops: 0.07, backstreet: 0.08, downtown: 0.2 }, join: { houses: 0.15, flats: 0.5, shops: 0.5, downtown: 0.7, backstreet: 0.5 } },
    ],
    rows: 0.02, mills: { type: "companyrow", share: 0.14 },
    mix: {
      houses: { companyrow: 1.2, brickrow: 5, threedecker: 3.5, twoflat: 5, workercottage: 3.5, brickbungalow: 4, postwarflat: 3, infill: 2.5, tavern: 0.4, church: 1 },
      flats: { brickrow: 5, threedecker: 4, twoflat: 5, walkup: 6, decoapts: 1.5, postwarflat: 4, slabapts: 2, infill: 2, condos: 2.5, tavern: 0.8, church: 1.5 },
      shops: { ironfront: 16, brickshop: 5, falsefront: 1.2, tavern: 1.2, brickrow: 1.2, twoflat: 1.6, taxpayer: 5, bank: 1.6, hall: 1.8, cinema: 2, decoshop: 2.5, garageshop: 0.8, market: 2, midoffice: 1.5, clinic: 2, mixednew: 3, walkup: 1.2 },
      backstreet: { ironfront: 3, icehouse: 5, loft: 5, garageshop: 5, brickrow: 2, threedecker: 2, twoflat: 2, tavern: 1, hall: 1.5, postwarflat: 2, clinic: 1.5, walkup: 1.5, mixednew: 1, infill: 1 },
      downtown: { ironfront: 9, brickshop: 1.5, bank: 1.8, hall: 1, loft: 2, officeblock: 8, setback: 6, decoapts: 1.5, midoffice: 0.6, slabtower: 5, slabapts: 0.6, postmodern: 3, glasstower: 3, mixednew: 0.3 },
    },
    empty: { houses: ["yard", 0.05], flats: ["yard", 0.05], shops: ["yard", 0.04], backstreet: ["yard", 0.06], downtown: ["parkinglot", 0.03] },
    paints: {
      wood: [[1945, { walls: [0xe6d9a8, 0x9fb7a4, 0xc7cfd4, 0xd9b48a, 0x8c6a58, 0xf0ead8, 0x93a8a8, 0xc8b070, 0x7f8f78, 0x9a5a48], trims: [0xf4efe2, 0xf4efe2, 0xe8dcc0, 0x5a3f34] }],
        [2100, { walls: [0x5a4a3e, 0x9a5f3c, 0x4a5a60, 0xb08a5a], trims: [0x2b2e31, 0xdcd8cc] }]],
      brick: [[1905, { walls: [0x8f3f30, 0xa85238, 0x74352c, 0xb8683f, 0x9a4a3c, 0x63322c, 0xc0805a], trims: [0xd8c8a4, 0xcbb890, 0x3a4a42, 0xe6dac0, 0x5a3a30] }],
        [1945, { walls: [0xb8906a, 0x9c4a36, 0xd0ac74, 0x7a3a34, 0xb4623e, 0x8a6a56, 0xc49a62], trims: [0xe8dcc0, 0xdcc8a4, 0x35524a, 0xc8bca4] }],
        [1980, { walls: [0xd4b078, 0xc8784a, 0xb89a74, 0xa8583c, 0xd8c49a], trims: [0xf0ece0, 0x4f7078, 0x6a5a4a] }],
        [2100, { walls: [0x9a5a44, 0x6a4a42, 0xb88a64, 0x4f4644], trims: [0x34383b, 0xe4dfd2] }]],
      stone: [[1945, { walls: [0xc8b490, 0x9a7a62, 0xb4aa98, 0x8a6a56, 0xd8ccb4], trims: [0xe6dcc6, 0xb8a888, 0x4a4038] }], [2100, { walls: [0xc4ac90, 0xb0a89c, 0xd0c4ae], trims: [0x4a6a70, 0xe6decf] }]],
      metal: [[1910, { walls: [0xd8cdb0, 0x6f8a7c, 0xb86a48, 0x8a9aa2, 0xc8a858, 0x4f6a62, 0xe6dcc6], trims: [0xf0e6cc, 0x2f3a3c, 0xc09a4a] }],
        [1980, { walls: [0x7f9aa0, 0xa8b0b0, 0x5f7f86, 0xc4b48a], trims: [0xd8dad8, 0x3f4a50] }], [2100, { walls: [0x4a5258, 0x7d868a, 0x343a3f, 0x8c5a40], trims: [0x24282b, 0xc9cccc] }]],
    },
    piece: ["ironfront", "iroFront"],
  },
  // A dense city of narrow lots. Its first builders filled them with brownstones and tenements. Each boom since has put
  // together what lots it could buy, so towers fill several, next to old buildings whose owners never sold. The law of
  // 1916 made towers step back as they rise, and the law of 1961 gave extra height to slabs that left a plaza.
  "metro-midtown": {
    entries: true, founded: 1846, growth: 5.6, tract: 3.1, lots: [5.7, 7.2], least: 5.6,
    plots: { downtown: [6.4, 9], shops: [6, 7.8], backstreet: [6.2, 8.6] }, through: 0.5, slim: 1.5, flats: 4.2, corners: "flats", masonry: 0.45,
    high: (zone, year, core) => {
      if (zone === "houses") return 5;
      if (zone === "flats") return year < 1901 ? 6 : year < 1916 ? 9 : year < 1950 ? 13 : 12;
      if (zone === "shops") return year < 1885 ? 5 : year < 1916 ? 8 : year < 1961 ? 12 : 14;
      if (zone === "backstreet") return year < 1885 ? 5 : year < 1916 ? 8 : 11;
      return Math.round(year < 1885 ? 5 : year < 1916 ? 9 + 11 * core : year < 1961 ? 14 + 16 * core : 13 + 19 * core);
    },
    booms: [
      { from: 1890, to: 1915, zones: { houses: 0.2, flats: 0.36, shops: 0.36, backstreet: 0.36, downtown: 0.22 }, join: { houses: 0.12, flats: 0.45, shops: 0.5, backstreet: 0.5, downtown: 0.72 } },
      { from: 1919, to: 1931, zones: { houses: 0.07, flats: 0.2, shops: 0.3, backstreet: 0.24, downtown: 0.42 }, join: { houses: 0.6, flats: 0.78, shops: 0.72, backstreet: 0.65, downtown: 0.72 } },
      { from: 1955, to: 1975, zones: { houses: 0.05, flats: 0.13, shops: 0.15, backstreet: 0.12, downtown: 0.26 }, join: { houses: 0.6, flats: 0.8, shops: 0.7, backstreet: 0.6, downtown: 0.8 } },
      { from: 1980, to: 2022, zones: { houses: 0.05, flats: 0.09, shops: 0.14, backstreet: 0.1, downtown: 0.26 }, join: { flats: 0.35, shops: 0.5, backstreet: 0.45, downtown: 0.72 } },
    ],
    rows: 0.025,
    mix: {
      houses: { federalrow: 9, brownstone: 6, limestonehouse: 5, carriagehouse: 0.7, tenement: 2, newlawflat: 4, prewarflats: 4, whitebrick: 2, sliver: 1.2, church: 1.6 },
      flats: { federalrow: 4, brownstone: 3.5, limestonehouse: 1.6, tenement: 7, newlawflat: 6, prewarflats: 7, whitebrick: 6, sliver: 3, decoapts: 1, church: 0.6 },
      shops: { gothicoffice: 1.5, ziggurat: 1.2, greenglass: 1, leverslab: 1, officeblock: 1.5, holdout: 2.6, eatery: 3, brownstone: 0.8, tenement: 4, newlawflat: 2, prewarflats: 1.5, signhouse: 3, playhouse: 8, automat: 2.5, loftworks: 4, departmentstore: 2, grandhotel: 2.5, bank: 0.8, retailbox: 4, whitebrick: 2, sliver: 1.5, midoffice: 1, decoshop: 0.8, brickshop: 1.5 },
      backstreet: { brownstone: 3, eatery: 4, carriagehouse: 1.2, tenement: 4, newlawflat: 2, loftworks: 6, playhouse: 11, holdout: 2, grandhotel: 2, sliver: 2, retailbox: 1, whitebrick: 1, federalrow: 1 },
      downtown: { holdout: 3.4, eatery: 3, tenement: 2, brickshop: 1.5, signhouse: 5, playhouse: 10, automat: 2, loftworks: 3, bank: 0.8, grandhotel: 4, gothicoffice: 5, officeblock: 2.5, departmentstore: 2, ziggurat: 8, decotower: 6, setback: 1.5, leverslab: 4, slabtower: 1.5, plazaslab: 5, theatretower: 4, sliptower: 5, postmodern: 2, greenglass: 6, glasstower: 1.5, pencil: 4, retailbox: 1, sliver: 0.4 },
    },
    empty: { houses: ["yard", 0.01], flats: ["yard", 0.015], shops: ["yard", 0.01], backstreet: ["parkinglot", 0.02], downtown: ["parkinglot", 0.015] },
    often: ["playhouse", "signhouse"],
    trades: { theater: "playhouse", concertHall: "playhouse", hotel: "grandhotel", bigBox: "departmentstore", bar: "eatery", cornerStore: "eatery", gym: "loftworks", hardware: "holdout", arcade: "automat", electronicsStore: "retailbox" },
    paints: {
      wood: [[2100, { walls: [0x5c4a44, 0x3f5650, 0xc4b08c, 0x6e3a34, 0x4a4456, 0x8a7a68], trims: [0xd8c4a0, 0x2f2a30, 0xb89468] }]],
      brick: [[1905, { walls: [0x8a302c, 0x6f2f30, 0x9a4a38, 0x5a3438, 0xa85c40, 0x7a3a2e, 0x8c4e46, 0x4c3a40], trims: [0xd8c4a0, 0x6a4a3c, 0x3a3640, 0xc8a878, 0xe2d6bc] }],
        [1948, { walls: [0xb08058, 0x8c3e36, 0xc8a47a, 0x6a3a44, 0xa8583c, 0xd4b88c, 0x7c5a4c, 0x9c6a50], trims: [0xe2d2b0, 0xd0bc94, 0x4a3c3c, 0xcaa05a] }],
        [1980, { walls: [0xe2dccc, 0xd2c8b4, 0xc8a88a, 0x9a7a68, 0xb8b0a4], trims: [0xf0ece0, 0x4c4a50, 0x7a6a5a] }],
        [2100, { walls: [0x7a3a34, 0x4a4248, 0xa87a5c, 0x5c5a60, 0xb89c80], trims: [0x2c2a30, 0xd8d0c0] }]],
      stone: [[1900, { walls: [0x6e4a3a, 0x7c5442, 0x5e4038, 0x8a6450, 0x94745e, 0xa88c70], trims: [0x5a3c32, 0x8a6a54, 0xc8b08c, 0x3c3034] }],
        [1948, { walls: [0xd8c8a4, 0xc4b494, 0xb0a48e, 0xe0d4b8, 0x9c948a, 0xcab890], trims: [0xe8dcc0, 0xb8a47c, 0x8a7a64] }],
        [2100, { walls: [0xc8baa4, 0x8c8488, 0xb49c90, 0xd6cab4, 0x6c666c], trims: [0x3c4450, 0xe4dcc8, 0x7a4a40] }]],
      tile: [[1950, { walls: [0xe0d6bc, 0x2a5a52, 0xd8bf90, 0x54405e, 0xc8c0ac, 0x8a302c, 0x26282e], trims: [0xe8dfc6, 0xc79a4a, 0x2c2a34] }], [2100, { walls: [0xc9c0b4, 0x8c5a48, 0x5c7478, 0xe2dccb], trims: [0x2e2c34, 0xf0ece0] }]],
      concrete: [[1945, { walls: [0xc4bca8, 0xb1aa9a], trims: [0xddd6c4, 0x4c4a52] }], [2100, { walls: [0xc2baaa, 0xa09a94, 0xd6cebe, 0x8a8480, 0xb4a48e], trims: [0xdcd4c4, 0x4a4850, 0x6a5444] }]],
      metal: [[1980, { walls: [0x4a3c34, 0x3a3640, 0x8a9298, 0x6a5a48, 0xa8a49c], trims: [0xc8a464, 0xd0ccc4, 0x2c2a30] }], [2100, { walls: [0x4c4a54, 0x86888e, 0x2f2e36, 0x7a5444, 0xb0aaa0], trims: [0x22222a, 0xcac6be, 0xb8924e] }]],
      glass: [[1985, { walls: [0x3c4a54, 0x2f2e36, 0x5a4636, 0x3c5a54, 0x4e6470], trims: [0xa8a49c, 0x2c2a30, 0xb8924e] }], [2100, { walls: [0x8fa9b8, 0x7c98a8, 0xa2b4bc, 0x6c8a94, 0x8c9cb4], trims: [0xe0e0dc, 0xbcc4c8, 0x4c5058] }]],
    },
    gone: ["midShop", "midCourt", "midTower", "midRow", "midCarpet", "midShow"], shows: true,
  },
  // An uptown district that the city's towers never reached. Brownstone rows filled it, the tenements and the subway's apartment
  // houses rebuilt its avenues, and a height cap in 1924 kept it low. Chinese merchants made Lantern Street their own from the
  // 1890s. docs/long-day-histories.md tells it in full.
  "metro-metropolis-heights": {
    entries: true, founded: 1866, growth: 2.1, tract: 3.3, lots: [5.7, 6.9], least: 5.5,
    plots: { downtown: [6.2, 8.4], shops: [6, 7.6], backstreet: [6, 8.2] }, through: 0.25, widest: 24, slim: 1.3, flats: 3.4, corners: "flats", masonry: 0.42,
    high: (zone, year, core) => {
      if (zone === "houses") return 5;
      if (zone === "flats") return year < 1901 ? 5 : year < 1924 ? 8 : 6;
      if (zone === "backstreet") return year < 1901 ? 5 : year < 1924 ? 7 : 6;
      if (zone === "shops") return year < 1901 ? 5 : year < 1924 ? 9 : 8;
      return Math.round(year < 1901 ? 5 : year < 1924 ? 8 + 4 * core : 9 + 3 * core);
    },
    booms: [
      { from: 1889, to: 1901, zones: { houses: 0.05, flats: 0.24, shops: 0.26, backstreet: 0.24, downtown: 0.24 }, join: { flats: 0.12, shops: 0.15, backstreet: 0.3, downtown: 0.3 } },
      { from: 1904, to: 1916, zones: { houses: 0.1, flats: 0.3, shops: 0.32, backstreet: 0.22, downtown: 0.4 }, join: { houses: 0.5, flats: 0.66, shops: 0.66, backstreet: 0.5, downtown: 0.72 } },
      { from: 1920, to: 1930, zones: { houses: 0.04, flats: 0.14, shops: 0.18, backstreet: 0.18, downtown: 0.26 }, join: { houses: 0.6, flats: 0.7, shops: 0.6, backstreet: 0.55, downtown: 0.68 } },
      { from: 1949, to: 1964, zones: { houses: 0.03, flats: 0.07, shops: 0.09, backstreet: 0.07, downtown: 0.1 }, join: { houses: 0.5, flats: 0.7, shops: 0.6, backstreet: 0.5, downtown: 0.7 } },
      { from: 1984, to: 2022, zones: { houses: 0.008, flats: 0.05, shops: 0.08, backstreet: 0.1, downtown: 0.12 }, join: { flats: 0.3, shops: 0.4, backstreet: 0.4, downtown: 0.6 } },
    ],
    rows: 0.012,
    mix: {
      houses: { brownstone: 11, limestonehouse: 3.4, federalrow: 2, carriagehouse: 0.3, tenement: 1.4, newlawflat: 3, prewarflats: 1.6, whitebrick: 0.5, uptowninfill: 1.5, church: 1.8 },
      flats: { brownstone: 6, limestonehouse: 1.6, tenement: 7, newlawflat: 7, prewarflats: 5, whitebrick: 1.6, uptowninfill: 3, stoopshop: 1.4, civichall: 1, church: 1 },
      shops: { stoopshop: 6, tenement: 6, newlawflat: 3, avenueflats: 7, holdout: 1.8, eatery: 1.6, loftworks: 1.4, signhouse: 0.6, bank: 1, civichall: 1.2, automat: 0.8, decoshop: 1.2, brickshop: 2, garagerow: 0.6, retailbox: 1.2, midoffice: 0.8, uptowninfill: 3, cinema: 0.8, church: 0.4 },
      backstreet: { stoopshop: 3, tenement: 4, newlawflat: 3, eatery: 1.8, workshop: 3, garagerow: 2, clothworks: 1.4, factoryflats: 1, carriagehouse: 1.4, brownstone: 2.6, civichall: 0.8, uptowninfill: 2, retailbox: 0.4 },
      downtown: { stoopshop: 4, tenement: 4.5, avenueflats: 9, holdout: 2, eatery: 1.8, loftworks: 3, grandhotel: 1.6, bank: 1.4, departmentstore: 1, civichall: 1.2, cinema: 1, decoshop: 1, officeblock: 1.5, factoryflats: 1.2, whitebrick: 1.2, midoffice: 1, retailbox: 1, uptowninfill: 4 },
    },
    empty: { houses: ["yard", 0.01], flats: ["yard", 0.02], shops: ["yard", 0.015], backstreet: ["yard", 0.03], downtown: ["yard", 0.01] },
    quarter: {
      at: (x, z) => x > -705 && x < -105 && z > -515 && z < -305, part: { shops: 0.92, houses: 0.35 },
      mix: { lanternshop: 11, assochall: 3.4, teahouse: 3.6, banquethall: 3, lanternbank: 1.4, lanternmarket: 3, lanternflats: 3.4 },
      paints: {
        brick: [[1945, { walls: [0x9a4632, 0xb07a4c, 0x7e3a30, 0xc49a68, 0x8a5a44, 0xa8583c, 0x6a3c36], trims: [0x2f6a58, 0xe2d2ac, 0x8a2a22, 0xd0b47c, 0x3f4a44] }], [2100, { walls: [0xc0a07c, 0x9a5a44, 0xd6c8ac, 0x7a4a40], trims: [0x2f6a58, 0xece2cc, 0x7e2a24, 0x34383a] }]],
        stucco: [[2100, { walls: [0xe6d6b0, 0xd8b888, 0xc4705a, 0xb9c4a8, 0xe2cfc0], trims: [0x2f6a58, 0x8a2a22, 0xf0e6d0] }]],
        tile: [[2100, { walls: [0xe2d8c0, 0x2f6a58, 0xa8402f, 0xd0b47c], trims: [0xe8dcc0, 0x2c3a36, 0xc79a4a] }]],
      },
    },
    beside: { near: 0.3, part: { shops: 0.62, houses: 0.24 }, mix: { workshop: 7, clothworks: 3.6, factoryflats: 4.4, garagerow: 3.4, uptowninfill: 1, carriagehouse: 1 } },
    trades: { hotel: "grandhotel", bigBox: "departmentstore", bar: "eatery", cornerStore: "stoopshop", gym: "factoryflats", laundromat: "workshop", hardware: "holdout", autoShop: "garagerow", school: "civichall", library: "civichall", hospital: "civichall" },
    paints: {
      wood: [[2100, { walls: [0x5c4a44, 0x3f5650, 0xc4b08c, 0x6e3a34, 0x8a7a68], trims: [0xd8c4a0, 0x2f2a30, 0xb89468] }]],
      brick: [[1905, { walls: [0x9a4a36, 0x8a4232, 0xb0623e, 0x74382e, 0xa8704e, 0x94583e, 0x643c32], trims: [0xd8c4a0, 0x5c3a30, 0x3f5a50, 0xc8a878, 0xe2d6bc] }],
        [1948, { walls: [0xcfae7c, 0xb8784a, 0xa85c42, 0xd8c090, 0x8c5a44, 0xc49066], trims: [0xe8d8b4, 0xd0bc94, 0x3f5a50, 0x6a4636] }],
        [1983, { walls: [0xc8a88a, 0xb08a6a, 0xd2c0a0, 0x9a6a54], trims: [0xece4d2, 0x5a5048] }], [2100, { walls: [0x7a4634, 0xb08058, 0x5c4a44, 0xc8a47c], trims: [0x2c2a2c, 0xd8d0c0, 0x3f5a50] }]],
      stone: [[1900, { walls: [0x7a5040, 0x8a5c48, 0x6a463a, 0x966c54, 0x5e4038, 0xa07a5e], trims: [0x5a3c32, 0x9a745c, 0x3c3430, 0xc8b08c] }],
        [1948, { walls: [0xd8c8a4, 0xc8b490, 0xe0d2b0, 0xb8a488, 0xcab890], trims: [0xe8dcc0, 0xb8a47c, 0x8a7a64] }], [2100, { walls: [0xc8b496, 0xb49c84, 0xd6c8ac], trims: [0x4a4440, 0xe4dcc8] }]],
      metal: [[1980, { walls: [0x4a4a42, 0x3f5650, 0x8a8478], trims: [0xc8a464, 0xd0ccc4] }], [2100, { walls: [0x4a4644, 0x7a6a5c, 0x34383a, 0x8c5a40], trims: [0x24282b, 0xc9c0b0] }]],
    },
    gone: ["mheSign", "mheCask", "mheMural"], keep: ["mheHall"], gardens: true, signs: true,
  },
  // A town that four railways made. Each built a terminus, with a downtown round it. The Cinder Law of 1884 put copper and slate on
  // the roofs, and the ground over the sunk tracks was let from 1911 as Terminal City, under one cornice line.
  // docs/long-day-histories.md tells it in full.
  "metro-grand-central": {
    entries: true, founded: 1858, growth: 3.6, tract: 3.4, lots: [6.4, 7.8], least: 5.8,
    plots: { downtown: [8.4, 12.5], shops: [6.8, 9], backstreet: [8, 11.5] }, through: 0.3, widest: 36, slim: 1.25, flats: 3, corners: "flats", masonry: 0.6,
    high: (zone, year, core) => {
      if (zone === "houses") return 4;
      if (zone === "flats") return year < 1884 ? 4 : year < 1912 ? 6 : 7;
      if (zone === "shops") return year < 1884 ? 4 : year < 1912 ? 6 : 8;
      if (zone === "backstreet") return year < 1884 ? 4 : year < 1912 ? 7 : 8;
      return Math.round(year < 1884 ? 4 : year < 1912 ? 6 + 4 * core : year < 1955 ? 11 + 16 * core : 9 + 14 * core);
    },
    booms: [
      { from: 1885, to: 1899, zones: { houses: 0.12, flats: 0.24, shops: 0.28, backstreet: 0.36, downtown: 0.4 }, join: { houses: 0.12, flats: 0.4, shops: 0.36, backstreet: 0.6, downtown: 0.6 } },
      { from: 1902, to: 1914, zones: { houses: 0.06, flats: 0.18, shops: 0.14, backstreet: 0.08, downtown: 0.24 }, join: { houses: 0.4, flats: 0.6, shops: 0.5, backstreet: 0.5, downtown: 0.72 } },
      { from: 1920, to: 1931, zones: { houses: 0.05, flats: 0.14, shops: 0.14, backstreet: 0.08, downtown: 0.4 }, join: { houses: 0.7, flats: 0.75, shops: 0.5, backstreet: 0.5, downtown: 0.74 } },
      { from: 1955, to: 1976, zones: { houses: 0.04, flats: 0.07, shops: 0.1, backstreet: 0.08, downtown: 0.17 }, join: { houses: 0.4, flats: 0.6, shops: 0.5, backstreet: 0.4, downtown: 0.76 } },
      { from: 1986, to: 2022, zones: { houses: 0.05, flats: 0.09, shops: 0.12, backstreet: 0.12, downtown: 0.18 }, join: { houses: 0.12, flats: 0.4, shops: 0.45, backstreet: 0.45, downtown: 0.72 } },
    ],
    rows: 0.01, mills: { type: "porterrow", share: 0.2 },
    mix: {
      houses: { mansardrow: 7, romanesquehouse: 5, signalcottage: 3, porterrow: 1.6, boardinghouse: 0.8, brickrow: 1.6, twoflat: 0.8, limestonehouse: 2.4, gardencourt: 3, postwarflat: 0.8, zincinfill: 4, church: 1.4 },
      flats: { mansardrow: 4, romanesquehouse: 2.6, frenchflats: 6, boardinghouse: 3, gardencourt: 5, twoflat: 0.6, limestonehouse: 1, walkup: 1.2, prewarflats: 1.4, slabapts: 1.6, postwarflat: 1, zincinfill: 4, condos: 0.8, church: 0.8 },
      shops: { mansardshop: 6, cornerblock: 9, stationtavern: 3, commissionhouse: 1, frenchflats: 2.4, ticketoffice: 1.6, concourse: 2.4, ironfront: 1, brickshop: 2, bank: 1, lineoffice: 1, terminalblock: 0.8, cinema: 1, decoshop: 1.6, dinercar: 4, midoffice: 1, market: 0.8, newdepot: 4, zincinfill: 2, freightlofts: 0.8 },
      backstreet: { commissionhouse: 3, freighthouse: 9, archwarehouse: 5, freightlofts: 3.4, stationtavern: 2.4, mansardshop: 2, boardinghouse: 2.4, workshop: 1.2, garagerow: 1, dinercar: 1.2, midoffice: 0.8, newdepot: 2, zincinfill: 2 },
      downtown: { lineoffice: 7, cornerblock: 3.4, mansardshop: 3, stationtavern: 1, railhotel: 7, terminalblock: 2, coppertower: 10, ticketoffice: 2, concourse: 1.6, archwarehouse: 1.6, commissionhouse: 1, bank: 1, officeblock: 2, departmentstore: 1.2, gothicoffice: 1, ziggurat: 0.6, airrightsslab: 5, slabtower: 0.6, midoffice: 0.6, trainshedtower: 6, postmodern: 0.8, greenglass: 0.6, newdepot: 1.4, freightlofts: 1.4 },
    },
    empty: { houses: ["yard", 0.015], flats: ["yard", 0.02], shops: ["parkinglot", 0.012], backstreet: ["parkinglot", 0.035], downtown: ["parkinglot", 0.02] },
    // (Terminal City: the blocks over the sunk tracks, west of the grand station.)
    quarter: {
      at: (x, z) => x > -715 && x < -275 && z > 65 && z < 415, part: { shops: 0.95, houses: 0 }, from: 1911, plots: [13, 19],
      high: (zone, year, core) => (year < 1920 || zone === "shops" || zone === "backstreet" ? 9 : Math.round((year < 1955 ? 13 : 11) + 14 * core)),
      mix: { terminalblock: 9, railhotel: 5, coppertower: 9, concourse: 2.4, ticketoffice: 2, airrightsslab: 2, trainshedtower: 3, newdepot: 0.8 },
      paints: {
        brick: [[1950, { walls: [0xd2b68a, 0xc4a272, 0xdcc6a0, 0xb8946a], trims: [0xe8dcc0, 0xd8c8a4] }], [2100, { walls: [0xc4a67c, 0xa9785a], trims: [0x34403c, 0xe4dcc8] }]],
        stone: [[1950, { walls: [0xe0d4b4, 0xd4c5a0, 0xe8dfc8, 0xc9b890, 0xdccdaa], trims: [0xece2ca, 0xcfc09a] }], [2100, { walls: [0xd8ccb0, 0xbfb298, 0xa8a090], trims: [0x3a4844, 0xe8e0cc] }]],
      },
    },
    beside: { near: 0.3, part: { shops: 0.6, houses: 0.2 }, mix: { freighthouse: 11, archwarehouse: 5, commissionhouse: 3, freightlofts: 4.4, boardinghouse: 2.4, porterrow: 1.6, stationtavern: 1.4, garagerow: 1.2, newdepot: 1.4 } },
    trades: { hotel: "railhotel", bigBox: "departmentstore", bar: "stationtavern", cornerStore: "mansardshop", gym: "freightlofts", hardware: "commissionhouse", autoShop: "garagerow", laundromat: "workshop", electronicsStore: "newdepot", cafe: "dinercar", deli: "dinercar" },
    // (The Cinder Law: after a street of shingle roofs burned in 1884, copper, slate or tile until the lines went electric, and copper or zinc again from 1986.)
    roofs: [[1884, [0x5f9e8a, 0x565c68, 0x68a68f, 0x6b7480, 0x4f8a78, 0x7a4a40]], [1912, [0x5f9e8a, 0x6fae98, 0x4f8a78, 0x7cbca4, 0x68a68f, 0x5a9a84, 0x565c68, 0x8a4a38]], [1955, [0x5f9e8a, 0x6fae98, 0x4f8a78, 0x7cbca4, 0x565c68]], [1986, [0x5e6062, 0x7a7872, 0x4d5052]], [2100, [0x6fae98, 0x5f9e8a, 0x7f8a8c, 0x5a6a70, 0x9a6a44]]],
    paints: {
      wood: [[2100, { walls: [0x7a3038, 0x2f5a48, 0xd8c8a0, 0x8a7a60, 0xb0904a], trims: [0xe8dcc0, 0x2c3a34, 0xcaa860] }]],
      brick: [[1905, { walls: [0xa8583c, 0xb87850, 0x94442f, 0xc89868, 0x8a4a3a, 0xb4643f, 0xd0a878], trims: [0xe6dabb, 0xcdbd98, 0x7a2f34, 0x2f5a48, 0xb9a67e] }],
        [1950, { walls: [0xcaa474, 0xb07a52, 0xd8bc8c, 0xa8644a, 0xc08e60], trims: [0xe8dcc0, 0xd4c4a0, 0x2f5a48, 0x6a4636] }],
        [1984, { walls: [0xc8a88a, 0xb08a6a, 0xd2c0a0], trims: [0xece4d2, 0x4f5a54] }], [2100, { walls: [0xa85c42, 0xc09468, 0x7c5a4a, 0xd0b48c], trims: [0x2c3a36, 0xe0d8c4] }]],
      stone: [[1908, { walls: [0xa8674c, 0xc0a47c, 0x9c5a44, 0xb8946a, 0xd0b890, 0x8c6a54, 0xc88a64], trims: [0xe0d0ac, 0x8a5240, 0xb09a74, 0x7a6a58] }],
        [1950, { walls: [0xdccfb0, 0xcdbb96, 0xe4d8ba, 0xc4b08a, 0xd6c6a0], trims: [0xece2ca, 0xbca880, 0x8f8064] }], [2100, { walls: [0xd0c2a4, 0xb8a88c, 0xdcd0b6, 0xa89a84], trims: [0x3a4844, 0xe8e0cc] }]],
      tile: [[1950, { walls: [0xe4d9bc, 0x2f6a58, 0xd6c394, 0x7a2f34], trims: [0xe8dcc0, 0xc79a4a, 0x2c3a36] }], [2100, { walls: [0xc9c0b0, 0x6a9a8a, 0xb07a58], trims: [0x2c3a36, 0xf0e8d6] }]],
      concrete: [[1945, { walls: [0xccc0a4, 0xbcb094], trims: [0xe0d6bc, 0x4c5a52] }], [2100, { walls: [0xc4b89e, 0xaea490, 0xd4c8b0, 0x968c7a], trims: [0xdcd2bc, 0x3f4a46, 0x7a5a40] }]],
      metal: [[1980, { walls: [0x6f9a8c, 0xb0b4ac, 0x8a3038, 0xc4b48a], trims: [0xd8d4c4, 0x34403c] }], [2100, { walls: [0x5f8f80, 0x4a5652, 0x7f8a88, 0x9a6a44], trims: [0x26302c, 0xc9c4b4] }]],
      glass: [[1985, { walls: [0x4a5e58, 0x5a4e3c, 0x4f6570], trims: [0xb0a88c, 0x2c3432, 0xb8924e] }], [2100, { walls: [0x8fb8ae, 0xa2c0b8, 0x86a8b0, 0xb0c4c0], trims: [0xe4e4da, 0x5f9e8a, 0x3f4c48] }]],
    },
    gone: ["gctRow", "gctShop", "gctCourt", "gctTower", "gctSign", "gctPoster"], keep: ["gctStation"], gardens: true, clocks: true,
  },
  "metro-empire-point": {
    entries: true, founded: 1898, growth: 3, tract: 3, lots: [6.2, 8], least: 5.8,
    plots: { downtown: [10, 15], shops: [6.8, 9.6], backstreet: [9, 13] }, through: 0.4, widest: 38, slim: 1.5, flats: 3, corners: "flats", masonry: 0.66,
    // (The Sky Law of 1922 lets a building downtown rise higher where it steps back.)
    high: (zone, year, core) => {
      if (zone === "houses") return 4;
      if (zone === "flats") return year < 1922 ? 4 : 8;
      if (zone === "shops") return year < 1922 ? 4 : 7;
      if (zone === "backstreet") return year < 1922 ? 4 : 6;
      return Math.round(year < 1922 ? 5 + 5 * core : year < 1954 ? 12 + 18 * core : 10 + 16 * core);
    },
    booms: [
      { from: 1924, to: 1932, zones: { houses: 0.42, flats: 0.52, shops: 0.5, backstreet: 0.44, downtown: 0.62 }, join: { houses: 0.16, flats: 0.56, shops: 0.36, backstreet: 0.5, downtown: 0.74 } },
      { from: 1934, to: 1949, zones: { houses: 0.24, flats: 0.24, shops: 0.28, backstreet: 0.24, downtown: 0.2 }, join: { houses: 0.24, flats: 0.6, shops: 0.36, backstreet: 0.5, downtown: 0.66 } },
      { from: 1950, to: 1974, zones: { houses: 0.02, flats: 0.06, shops: 0.1, backstreet: 0.08, downtown: 0.12 }, join: { houses: 0.3, flats: 0.6, shops: 0.55, backstreet: 0.5, downtown: 0.76 } },
      { from: 1981, to: 2022, zones: { houses: 0.1, flats: 0.14, shops: 0.14, backstreet: 0.16, downtown: 0.24 }, join: { houses: 0.12, flats: 0.44, shops: 0.4, backstreet: 0.45, downtown: 0.74 } },
    ],
    rows: 0.01,
    mix: {
      houses: { stepgable: 7, jazzrow: 7, streamhouse: 5, studiohouse: 3.2, mews: 5, sunflats: 1.4, crestinfill: 4, postwarflat: 0.3, church: 1.2 },
      flats: { cornerdrum: 4, stepgable: 4, sunflats: 7, terraceflats: 4, mews: 5, studiohouse: 3, jazzrow: 3, streamhouse: 2, courtapts: 1, walkup: 0.6, decoapts: 1.4, crestinfill: 4, slabapts: 0.6, church: 0.6 },
      shops: { clayshop: 8, rayshop: 9, streamshop: 7, cornerdrum: 12, sunflats: 2.6, terraceflats: 1, radiohouse: 1.4, clubhouse: 0.8, motorhall: 1, fairpavilion: 3, starlite: 5, finshop: 5, decoshop: 1.6, bank: 0.5, cinema: 1.4, crestinfill: 2, moderneblock: 1.2 },
      backstreet: { tileworks: 9, powerhouse: 3, motorhall: 4, clayshop: 3, rayshop: 2, streamshop: 2, studiohouse: 1.4, sunflats: 1.6, radiohouse: 1, clubhouse: 1, garageshop: 0.8, finshop: 3, crestinfill: 1.6 },
      downtown: { clayoffice: 5, blackgold: 7, wingtower: 15, raycrown: 14, moderneblock: 6, skyhotel: 8, clubhouse: 2.4, radiohouse: 2, terraceflats: 2, rayshop: 2.4, clayshop: 2, cornerdrum: 2.4, streamshop: 1.4, motorhall: 0.8, bank: 0.8, finslab: 5, slabtower: 0.6, crowntower: 6, lanterntower: 6, finshop: 1.6 },
    },
    empty: { houses: ["yard", 0.015], flats: ["yard", 0.015], shops: ["parkinglot", 0.012], backstreet: ["parkinglot", 0.03], downtown: ["parkinglot", 0.015] },
    // (The fairground of the Exposition of Light, between two of its parks: its land was sold from 1925, in large plots.)
    quarter: {
      at: (x, z) => x > -575 && x < -125 && z > -435 && z < -65, part: { shops: 0.9, houses: 0.35 }, from: 1920, plots: [14.5, 21],
      mix: { fairpavilion: 60, radiohouse: 3, cornerdrum: 5, rayshop: 3, streamshop: 4, sunflats: 4, studiohouse: 3, mews: 2.4, terraceflats: 2, clubhouse: 1.4, starlite: 1.6, finshop: 1.4, crestinfill: 1.6 },
      paints: {
        tile: [[1955, { walls: [0x2f8f84, 0xf0e4cc, 0xd9785a, 0x5fae9c, 0xe8c878, 0x3a5f78], trims: [0xf2ead6, 0xd8a93a, 0x2c2f36] }]],
        stucco: [[1955, { walls: [0xf2e6d0, 0xe8a888, 0x9fcbb8, 0xf0d8a8, 0xdf8a6c, 0x7fb8ac], trims: [0xf6efe0, 0x2f7f78, 0xc9a04a] }]],
      },
    },
    beside: { near: 0.3, part: { shops: 0.6, houses: 0.16 }, mix: { tileworks: 9, powerhouse: 3, motorhall: 4, clayshop: 2, streamshop: 1.4, moderneblock: 1.4, finshop: 1.4, sunflats: 1.4 } },
    accents: [0x2f8f84, 0xd06448, 0xcc9c34, 0x1f6a66, 0x8a3a30, 0x2c3a4a, 0x3fa392, 0xb8803a],
    // (The White Kiln fired ivory brick and, from its other clay, buff and rose. The Black Kiln fired charcoal clinker.)
    kilns: { until: 1950, loyal: 0.78, of: [
      { brick: { walls: [0xe8dcc0, 0xdccba6, 0xf0e6d0, 0xd2bc94, 0xe4cfa8, 0xcdb898], trims: [0x3a3f48, 0x2f7f78, 0xf4ecd8, 0xc9674a, 0xb8934a] }, stone: { walls: [0xefe6d2, 0xe6dabd, 0xf4eedf, 0xd9ccb0, 0xe8dcc8], trims: [0x474c56, 0xc9a04a, 0x2f7f78, 0xd7c7a4] }, stucco: { walls: [0xf2ead8, 0xefdcc0, 0xe6e2d0, 0xf0d4b8, 0xd8dccb], trims: [0x2f7f78, 0x3a3f48, 0xf6f0e2, 0xc9674a] } },
      { brick: { walls: [0xd8b890, 0xcf9c7c, 0xe4c8a0, 0xc48a68, 0xdcc4a4, 0xb8b094], trims: [0xf4ecd8, 0x2f7f78, 0x3a3f48, 0xd8a93a] }, stone: { walls: [0xe6d4b4, 0xdcc0a0, 0xefe2c8, 0xb8c4b0], trims: [0x2f7f78, 0xc9674a, 0xf6eedc, 0x474c56] }, stucco: { walls: [0xeeb89c, 0xb4d4c4, 0xf2dcb0, 0xf0ccb4, 0xc8dcc8], trims: [0xf8f2e4, 0x2f7f78, 0xc9674a] } },
      { brick: { walls: [0x5c606a, 0x6c696a, 0x545258, 0x7a7370, 0x666e76, 0x84766c], trims: [0xe6dabd, 0xd8a93a, 0xcdbd98, 0x3f9488, 0xc97a58] }, stone: { walls: [0x666b74, 0x7b7e84, 0x575c66, 0x8a8884], trims: [0xe6dabd, 0xd8a93a, 0x3f9488, 0xcfc4a8] }, stucco: { walls: [0x8a9690, 0xa8a090, 0x6f8088, 0xb8a890], trims: [0xf0e6d0, 0x2c2f36, 0xd8a93a] } },
    ] },
    trades: { hotel: "skyhotel", bigBox: "fairpavilion", bar: "clayshop", cornerStore: "clayshop", gym: "clubhouse", hardware: "tileworks", autoShop: "motorhall", dealership: "motorhall", laundromat: "streamshop", electronicsStore: "radiohouse", cafe: "starlite", deli: "starlite", grocery: "fairpavilion", retail: "rayshop" },
    roofs: [[2100, [0x6f6a60, 0x7f786a, 0x57605f, 0x4d5052, 0x5f6a66]]],
    paints: {
      brick: [[1950, { walls: [0xe4d4b0, 0x666870, 0xb8745a, 0xcdb890, 0x6a6462, 0xa8644c], trims: [0xf0e6d0, 0x2f7f78, 0x3a3f48, 0xd8a93a] }], [1980, { walls: [0xcdbca0, 0x8a7a70, 0xd8ccb8], trims: [0xf0e8da, 0x3f4a50] }], [2100, { walls: [0xe6dac2, 0x5e626c, 0xd4c4a4, 0xc48c70], trims: [0x2c3036, 0xf0e8d8, 0x2f8f84, 0xc9a04a] }]],
      stone: [[1950, { walls: [0xefe6d2, 0x565b64, 0xe0d2b4, 0xd7c7a4], trims: [0xd8a93a, 0x2f7f78, 0xf4ecd8, 0x3a3f48] }], [2100, { walls: [0xece2cc, 0x6a6f78, 0xd8ccb4, 0x7fa89c], trims: [0x2c3036, 0xd8b25a, 0x2f8f84, 0xf2ead8] }]],
      stucco: [[1955, { walls: [0xf2e8d2, 0xe6b498, 0xa8cdbc, 0xefd8a8, 0xdfe0cc, 0xd98a6c], trims: [0x2f7f78, 0xf8f2e4, 0x3a3f48, 0xc9674a] }], [2100, { walls: [0xefe8da, 0xd8d0c0, 0x8fb8ac], trims: [0x2d3135, 0xf2f0ea] }]],
      tile: [[1955, { walls: [0x3a4a56, 0xefe4cc, 0xf4ecd8, 0x2f7f78, 0x6a2f34, 0xd9785a, 0x7fb0a0, 0xd8c08a], trims: [0xf0e6d0, 0xd8a93a, 0x2c2f36, 0x3f9f92] }], [2100, { walls: [0xe6dcc8, 0x4f9488, 0x3a4048], trims: [0x2c3036, 0xf0e8d6] }]],
      concrete: [[1955, { walls: [0xe6dac2, 0xd4c8b0, 0xa8ada6], trims: [0xf0e6d0, 0x2f7f78, 0x3a3f48] }], [2100, { walls: [0xccc4b2, 0x7a8086, 0xdad2c0, 0x8fa8a0], trims: [0xe8dfcc, 0x2f7f78, 0x3a3f48] }]],
      metal: [[1980, { walls: [0xb8bcb4, 0x4f8f86, 0xd07a5c, 0xc8b070], trims: [0xf0e8d6, 0x2c3036] }], [2100, { walls: [0x3f444c, 0x9aa09c, 0x4a8a80, 0xb89a5a], trims: [0x24282e, 0xe8e0cc] }]],
      glass: [[1980, { walls: [0x3f5a5c, 0x35404a, 0x5a5444], trims: [0xd8d0ba, 0x2c3036, 0xc9a04a] }], [2100, { walls: [0x7fb4aa, 0x8fb4b8, 0x9ab8a8, 0x7fa0ac], trims: [0xf0ead8, 0xd8b25a, 0x34383e] }]],
    },
    gone: ["empRow", "empShop", "empCourt", "empTower", "empWheel", "empSign", "empPoster"], keep: ["empGrand"], gardens: true, rays: true,
  },
  "metro-new-harbor-city": {
    entries: true, founded: 1871, growth: 4.5, tract: 3, lots: [5.6, 9.2], least: 5,
    plots: { downtown: [9, 14], shops: [5.8, 8.6], backstreet: [8.5, 13] }, through: 0, widest: 38, slim: 1.35, flats: 3, corners: "flats", masonry: 0.5,
    // (The Harbor Board lets offices rise from 1936. The Green Cover Law of 1986 lets a building rise higher for the leaves it carries.)
    high: (zone, year, core) => {
      if (zone === "houses") return 3;
      if (zone === "flats") return year < 1936 ? 3 : year < 1966 ? 5 : 8;
      if (zone === "shops") return year < 1936 ? 3 : year < 1966 ? 5 : 6;
      if (zone === "backstreet") return year < 1936 ? 3 : 5;
      return Math.round(year < 1936 ? 4 + 2 * core : year < 1966 ? 7 + 9 * core : year < 1986 ? 9 + 11 * core : 10 + 17 * core);
    },
    booms: [
      { from: 1936, to: 1964, zones: { houses: 0.3, flats: 0.36, shops: 0.28, backstreet: 0.34, downtown: 0.5 }, join: { houses: 0.36, flats: 0.6, shops: 0.36, backstreet: 0.5, downtown: 0.72 } },
      { from: 1966, to: 1985, zones: { houses: 0.05, flats: 0.18, shops: 0.1, backstreet: 0.12, downtown: 0.24 }, join: { houses: 0.4, flats: 0.74, shops: 0.5, backstreet: 0.5, downtown: 0.76 } },
      { from: 1987, to: 2009, zones: { houses: 0.14, flats: 0.2, shops: 0.18, backstreet: 0.2, downtown: 0.36 }, join: { houses: 0.12, flats: 0.56, shops: 0.42, backstreet: 0.5, downtown: 0.74 } },
      { from: 2010, to: 2023, zones: { houses: 0.1, flats: 0.12, shops: 0.1, backstreet: 0.14, downtown: 0.22 }, join: { houses: 0.12, flats: 0.5, shops: 0.42, backstreet: 0.5, downtown: 0.7 } },
    ],
    rows: 0.01,
    mix: {
      houses: { limehouse: 5, galleryhouse: 7, tilerow: 7, patiohouse: 8, screenflats: 1.4, greenhouseflats: 1, slimgreen: 6, church: 0.8, sailmaker: 0.4 },
      flats: { tilerow: 5, galleryhouse: 3.4, limehouse: 1.6, screenflats: 8, terracehill: 6, galleryslab: 4, greenhouseflats: 6, slimgreen: 3, patiohouse: 1, church: 0.5, arcadeshop: 1.4, cornerarcade: 2, harborhouse: 2 },
      shops: { arcadeshop: 12, galleryshop: 5, cornerarcade: 9, sunshop: 8, fishmarket: 1.6, sailmaker: 1, shellhall: 1.6, gardenshop: 7, screenflats: 2, greenhouseflats: 2, terracehill: 1.4, harborhouse: 1, boardoffice: 0.8, workyard: 0.8, cinema: 0.5 },
      backstreet: { sailmaker: 8, galleryshop: 2.4, arcadeshop: 2.6, coldstore: 5, sunshop: 2.4, shellhall: 1.4, workyard: 6, screenflats: 1.6, greenhouseflats: 1.2, gardenshop: 1.4, galleryslab: 1 },
      downtown: { harborhouse: 9, arcadeshop: 4, cornerarcade: 2.4, galleryshop: 1.4, boardoffice: 12, shadehotel: 7, sunshop: 1.4, shellhall: 0.6, capsuletower: 5, gridslab: 6, galleryslab: 1, terracehill: 1, portmodern: 5, skygarden: 10, terracetower: 9, sailtower: 6, timbertower: 11, gardenshop: 1.6 },
    },
    empty: { houses: ["yard", 0.015], flats: ["yard", 0.015], shops: ["yard", 0.01], backstreet: ["parkinglot", 0.03], downtown: ["yard", 0.012] },
    // (The old harbor, in the middle of town: the first village's streets. The Harbor Board moved the ships away, and the city keeps the houses:
    // a new building on one old lot takes an old house's form, and only joined lots take a modern type.)
    quarter: {
      at: (x, z) => x > -255 && x < 300 && z > -90 && z < 330, part: { shops: 0.86, houses: 0.72 },
      mix: { arcadeshop: 14, galleryshop: 6, cornerarcade: 12, sailmaker: 3, fishmarket: 2, harborhouse: 1.6, boardoffice: 1, terracehill: 0.6, greenhouseflats: 1.4, portmodern: 0.4 },
      homes: { limehouse: 9, galleryhouse: 7, tilerow: 7, sailmaker: 0.7, arcadeshop: 0.8, harborhouse: 1, screenflats: 1.6, terracehill: 1, greenhouseflats: 1.6 },
    },
    beside: { near: 0.3, part: { shops: 0.6, houses: 0.16 }, mix: { coldstore: 7, sailmaker: 5, workyard: 5, sunshop: 1.4, galleryslab: 3, shellhall: 1 } },
    accents: [0x1f8f8a, 0xe0704c, 0xf0b03a, 0x2f6fa8, 0xd84f72, 0x3f9a58, 0x7a4f9a, 0x2c4a5a],
    trades: { hotel: "shadehotel", bigBox: "shellhall", bar: "galleryshop", cornerStore: "arcadeshop", gym: "workyard", hardware: "sailmaker", autoShop: "sunshop", dealership: "shellhall", laundromat: "arcadeshop", electronicsStore: "gardenshop", cafe: "gardenshop", deli: "arcadeshop", grocery: "fishmarket", retail: "arcadeshop" },
    // (Clay and green-glazed tile on the old houses, white roofs while the Board built, and lawns since the Green Cover Law.)
    roofs: [[1936, [0xd08060, 0xc07050, 0x4f9a8a, 0xdc9a78, 0x5fa890]], [1986, [0xe4e4dc, 0xd4dcd8, 0xccd4d0, 0xe8e0d0]], [2100, [0x5f9e48, 0x74b054, 0x4c8c50, 0x86b860]]],
    paints: {
      stucco: [[1936, { walls: [0xf8f2e2, 0xf6c8bc, 0xa8dccc, 0xf8e09c, 0xa4d4e4, 0xf4b49c, 0xf2ead0, 0xc8e0a8, 0xe0c0dc, 0x84c4c0], trims: [0xffffff, 0xf8f4e8, 0x2f7f88, 0xd8604c, 0x3f7a58, 0x3a6a9a] }],
        [1986, { walls: [0xf6f6f0, 0xeef0e8, 0xf4ecdc, 0xdcece8, 0xf8dcc8], trims: [0xffffff, 0x2f8f96, 0xf0a848, 0xe07858, 0x5a7a84] }],
        [2100, { walls: [0xf8f8f4, 0xeae8dc, 0xf4d4c0, 0xc8e4dc, 0xf4e6b8], trims: [0xffffff, 0xc89a62, 0x4a6a70, 0x3f9488] }]],
      wood: [[1936, { walls: [0xf4f0e2, 0x9ad4cc, 0xf6d884, 0xf0a890, 0xb4d8ec, 0xb8dc9c, 0xe8c4d4, 0x6fb0b8], trims: [0xffffff, 0xfaf6ea, 0x2f7f88, 0xc8584a, 0x3a6a9a] }], [2100, { walls: [0xd0a26c, 0xc08e58, 0xdcb684, 0xb8a080], trims: [0xf6f4ec, 0x4a5a5c, 0xffffff] }]],
      tile: [[1940, { walls: [0xf2ead4, 0x7cc0bc, 0xf0c0a8, 0x90b8d8, 0xb4d4a0, 0xf4dc9c], trims: [0xffffff, 0x2f6f98, 0xd8604c, 0x2f8f80] }], [2100, { walls: [0xf4f4ee, 0x8ed0cc, 0xf0b890, 0xa0cce0], trims: [0xffffff, 0x2f8f96, 0xe8a03c] }]],
      stone: [[1936, { walls: [0xf4e8d0, 0xf0dcc4, 0xe4e4d4, 0xf0d0bc], trims: [0xffffff, 0xf4ecd8, 0x4f8f90] }], [2100, { walls: [0xf4f0e6, 0xe6e6dc, 0xf0dcc8], trims: [0xffffff, 0x4a7a80, 0xc89a62] }]],
      concrete: [[1966, { walls: [0xf6f6f0, 0xeceee8, 0xf4ecdc, 0xe4eeea], trims: [0xffffff, 0x5fb8b4, 0xf0a848, 0xe47c5c, 0x6fa8d0] }], [1986, { walls: [0xe8e6dc, 0xdcdcd4, 0xf0e8d8, 0xd4dcd8], trims: [0xf8f6ee, 0xe8784c, 0x3f9a9a, 0xf0b440, 0x5a8ab8] }], [2100, { walls: [0xf4f4ee, 0xe8ece8, 0xf0ece0], trims: [0xffffff, 0xc89a62, 0x5a7a7c] }]],
      metal: [[1986, { walls: [0xf0f2ee, 0xc8dcdc, 0xf0c060], trims: [0xffffff, 0xe8784c, 0x3f8f96] }], [2100, { walls: [0xe8eeec, 0xb8d4d2, 0x9cc4c0, 0xf0ece0], trims: [0xffffff, 0xd0a26c, 0x5a7a7c] }]],
      glass: [[1986, { walls: [0x8fc4c8, 0x7ab0b8], trims: [0xffffff, 0xe8e8e0] }], [2100, { walls: [0xb4e0dc, 0xa0d4d4, 0xc4e4e4, 0x9cd0c4, 0xacd4e4], trims: [0xffffff, 0xf4f4ec, 0xd8b07c] }]],
    },
    doors: { "6,-11,0": -1 },
    gone: ["nhcFront", "nhcSign", "nhcMural"], gardens: true, leaves: true,
  },
  "desert-saguaro-springs": {
    entries: true, founded: 1796, growth: 9.5, tract: 4, lots: [8.8, 13], least: 7,
    plots: { downtown: [12.5, 17], shops: [7.6, 11.5], backstreet: [10, 15] }, through: 0.1, widest: 32, slim: 0.55, flats: 2.4, masonry: 0,
    // (The Earth Law of 1913 stops a wall at four storeys, and one that steps back at twice that round the middle of town. The Springs Board keeps those heights.)
    high: (zone, year, core) => {
      if (zone === "houses") return 2;
      if (zone === "flats") return year < 1913 ? 2 : year < 1974 ? 2 : 4;
      if (zone === "shops") return year < 1913 ? 3 : 2;
      if (zone === "backstreet") return 2;
      return Math.round(year < 1880 ? 2 : year < 1913 ? 3 + core : year < 1947 ? 4 + 4 * core : 5 + 4 * core);
    },
    booms: [
      { from: 1848, to: 1879, zones: { houses: 0.24, flats: 0.24, shops: 0.36, backstreet: 0.2, downtown: 0.3 }, join: { houses: 0.03, flats: 0.1, shops: 0.12, backstreet: 0.1, downtown: 0.2 } },
      { from: 1881, to: 1912, zones: { houses: 0.24, flats: 0.3, shops: 0.36, backstreet: 0.4, downtown: 0.55 }, join: { houses: 0.04, flats: 0.3, shops: 0.16, backstreet: 0.36, downtown: 0.6 } },
      { from: 1914, to: 1946, zones: { houses: 0.42, flats: 0.42, shops: 0.42, backstreet: 0.3, downtown: 0.52 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.3, downtown: 0.66 } },
      { from: 1948, to: 1969, zones: { houses: 0.24, flats: 0.24, shops: 0.2, backstreet: 0.28, downtown: 0.16 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.36, downtown: 0.66 } },
      { from: 1971, to: 1989, zones: { houses: 0.12, flats: 0.16, shops: 0.1, backstreet: 0.14, downtown: 0.2 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.36, downtown: 0.66 } },
      { from: 1990, to: 2023, zones: { houses: 0.24, flats: 0.24, shops: 0.2, backstreet: 0.18, downtown: 0.24 }, join: { houses: 0.05, flats: 0.45, shops: 0.36, backstreet: 0.36, downtown: 0.66 } },
    ],
    rows: 0.008,
    mix: {
      houses: { pueblohouse: 9, adobehouse: 3, territorialhouse: 9, springcottage: 6, revivalhouse: 15, ranchadobe: 9, sunhouse: 9, slothouse: 5, rammedhouse: 15, courthouses: 0.6, chapelhall: 0.3 },
      flats: { pueblohouse: 6, territorialhouse: 6, springcottage: 6, courthouses: 9, revivalhouse: 5, ranchadobe: 2, terracecubes: 10, sunhouse: 3, slothouse: 2, rammedhouse: 5, motorlodge: 2 },
      shops: { tradingpost: 8, adobestore: 3, wagonstore: 10, railstore: 9, porchshops: 13, chapelhall: 1.6, woolhouse: 1, gallerycourt: 8, motorlodge: 2, rammedshops: 9, lawoffice: 2, mudworks: 0.6 },
      backstreet: { woolhouse: 9, tradingpost: 2, wagonstore: 2, porchshops: 3, mudworks: 9, gallerycourt: 3, courthouses: 1.6, rammedshops: 5, terracecubes: 1 },
      downtown: { tradingpost: 1.6, wagonstore: 3, railstore: 2, bathhouse: 14, sanatorium: 7, stepinn: 18, lawoffice: 9, pueblocivic: 3, porchshops: 1.6, terracehotel: 10, sunoffice: 9, earthtower: 12, rammedshops: 1.4 },
    },
    empty: { houses: ["open", 0.012], flats: ["open", 0.05], shops: ["open", 0.03], backstreet: ["parkinglot", 0.05], downtown: ["open", 0.03] },
    // (The Old Pueblo, round the first spring: the Springs Board holds it to two storeys of earth, and most of it has never been cleared.)
    quarter: {
      at: (x, z) => Math.hypot(x - 470, z + 80) < 150, from: 1796, part: { shops: 0.75, houses: 0.8 },
      mix: { tradingpost: 10, adobestore: 5, wagonstore: 8, bathhouse: 3, porchshops: 8, chapelhall: 1, gallerycourt: 5, rammedshops: 2 },
      homes: { pueblohouse: 14, adobehouse: 4, territorialhouse: 6, revivalhouse: 6, courthouses: 4, rammedhouse: 3 },
      high: (zone) => zone === "downtown" ? 3 : 2,
    },
    beside: { near: 0.4, part: { shops: 0.45, houses: 0.1 }, mix: { woolhouse: 7, mudworks: 7, tradingpost: 1, courthouses: 1, rammedshops: 2 } },
    accents: [0x2a6fa8, 0x1fa39a, 0xc8402c, 0xe8a820, 0x7a3a8a, 0x3f8f5a, 0xd8602c, 0x2f8fc8],
    trades: { hotel: "stepinn", bigBox: "porchshops", bar: "porchshops", sportsBar: "porchshops", restaurant: "porchshops", diner: "gallerycourt", iceCream: "porchshops", cornerStore: "tradingpost", gym: "chapelhall", hardware: "mudworks", autoShop: "mudworks", dealership: "mudworks", laundromat: "porchshops", electronicsStore: "rammedshops", grocery: "porchshops", arcade: "gallerycourt", theater: "chapelhall", concertHall: "chapelhall", school: "pueblocivic", library: "pueblocivic", hospital: "sanatorium", bank: "lawoffice" },
    // (Mud on every roof. The bathhouse years have painted metal and clay tile, and the newest roofs are pale gravel.)
    roofs: [[1880, [0xd8b48c, 0xcca47c]], [1913, [0xb8604a, 0x5f9a90, 0xc87a54, 0xd8b48c]], [1970, [0xd6b48c, 0xc8a078, 0xdcc09c]], [2100, [0xe4d4b8, 0xd0b490, 0xdcc8a8]]],
    paints: {
      stucco: [[1846, { walls: [0xd98a50, 0xcc7a4c, 0xe6a45c, 0xd88a6c, 0xf0dcb8], trims: [0x2a6fa8, 0x1f9a94, 0x8a5a38, 0x6a4a30] }],
        [1880, { walls: [0xeaa65c, 0xd9845a, 0xf0bc70, 0xf4e4c4, 0xe09880], trims: [0xffffff, 0xf8f0e0, 0xffffff, 0x2a6fa8] }],
        [1913, { walls: [0xf2c478, 0xdf7f60, 0xf0d09c, 0xe8a24c, 0xdc8878], trims: [0xf8f0e0, 0x1f8f8c, 0x9a4a34, 0x2f6f9a] }],
        [1947, { walls: [0xe09450, 0xd27c50, 0xeaae60, 0xdc9068, 0xecb878, 0xc8743e], trims: [0x7a4a2c, 0x1f9a94, 0x2a6fa8, 0x5a3a24, 0x9a5a38] }],
        [1970, { walls: [0xecb070, 0xe08c6c, 0xf0c480, 0xd88850, 0xeca078], trims: [0x1fa39a, 0x8a5a3c, 0xf4e6cc, 0xc8502c] }],
        [1990, { walls: [0xdc8c5c, 0xe8ac6c, 0xcc7c50, 0xe49c74], trims: [0x8a5a3c, 0x2a7f9a, 0x6a7a5a] }],
        [2100, { walls: [0xeec088, 0xd6805c, 0xe6a060, 0xf4e4c8, 0xc86c48], trims: [0x8a5030, 0x4a6a68, 0xb0603a] }]],
      wood: [[1914, { walls: [0xf4e8cc, 0xa8ccc0, 0xf0c890, 0xe8b0a0, 0xb8cc9c], trims: [0xffffff, 0x9a4a34, 0x2f6f8a] }], [2100, { walls: [0xc08c5c, 0xb07c50, 0xd0a070], trims: [0x7a4a2c, 0xf0e4cc, 0x2a7f8a] }]],
      stone: [[1914, { walls: [0xe8b478, 0xdc9c64, 0xecc490], trims: [0xf8f0e0, 0x9a4a34, 0x1f8f8c] }], [1970, { walls: [0xe4a868, 0xd89060, 0xecbc80], trims: [0x7a4a2c, 0x1f9a94, 0xf4e6cc] }], [2100, { walls: [0xd8845a, 0xcc744c, 0xe6a268, 0xecbc84], trims: [0x8a5030, 0xf4ecdc, 0x4a6a68] }]],
      concrete: [[1990, { walls: [0xe6ac74, 0xdc9464, 0xecc48c], trims: [0x8a5a3c, 0x1fa39a, 0xc8502c] }], [2100, { walls: [0xe8c090, 0xd8a070], trims: [0x8a5030, 0x4a6a68] }]],
      metal: [[1914, { walls: [0xe8bc94, 0xa8c8bc, 0xe8a088, 0xf0dcb0], trims: [0xf8f0e0, 0x9a4a34, 0x1f7f7c] }], [2100, { walls: [0xc07848, 0xb06840, 0xe0c8a4], trims: [0xf4ecdc, 0x5a4a3c, 0x2a7f8a] }]],
      tile: [[2100, { walls: [0xf4ead8, 0xa8dcd0, 0xf0c890, 0xf0b098], trims: [0x1f8f8c, 0x2a6fa8, 0xffffff] }]],
    },
    wide: true, forecourt: [0.8, 1.8], gone: ["sagFront", "tree"], gardens: true, springs: true,
  },
  "desert-sun-mesa": {
    entries: true, founded: 1907, growth: 4.4, tract: 4, lots: [9, 13.6], least: 7.4,
    plots: { downtown: [13, 18], shops: [8, 12.5], backstreet: [11, 16] }, through: 0.1, widest: 40, slim: 0.62, flats: 2.4, masonry: 0,
    // (The Quarter Mile Rule of 1955 sets no height, so the middles of town grow with each boom. The streets round them stay low.)
    high: (zone, year, core) => {
      if (zone === "houses") return 2;
      if (zone === "flats") return year < 1955 ? 2 : year < 1994 ? 3 : 4;
      if (zone === "shops") return year < 1926 ? 2 : 3;
      if (zone === "backstreet") return 2;
      return Math.round(year < 1926 ? 3 : year < 1946 ? 3 + 5 * core : year < 1971 ? 5 + 8 * core : year < 1994 ? 6 + 9 * core : 5 + 9 * core);
    },
    booms: [
      { from: 1926, to: 1941, zones: { houses: 0.3, flats: 0.36, shops: 0.5, backstreet: 0.24, downtown: 0.6 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.3, downtown: 0.5 } },
      { from: 1946, to: 1954, zones: { houses: 0.3, flats: 0.24, shops: 0.24, backstreet: 0.42, downtown: 0.2 }, join: { houses: 0.05, flats: 0.45, shops: 0.32, backstreet: 0.36, downtown: 0.6 } },
      { from: 1955, to: 1970, zones: { houses: 0.46, flats: 0.4, shops: 0.42, backstreet: 0.3, downtown: 0.46 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.4, downtown: 0.72 } },
      { from: 1971, to: 1993, zones: { houses: 0.18, flats: 0.12, shops: 0.16, backstreet: 0.12, downtown: 0.24 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.76 } },
      { from: 1994, to: 2023, zones: { houses: 0.2, flats: 0.28, shops: 0.18, backstreet: 0.2, downtown: 0.26 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.72 } },
    ],
    rows: 0.004, lone: 0.84,
    mix: {
      houses: { kitcottage: 14, roadcabins: 0.6, linerhouse: 8, huthouse: 7, silvertrailer: 5, rangehouse: 18, aframe: 4, domehouse: 6, sunroofhouse: 9, boxhouse: 8 },
      flats: { kitcottage: 4, roadcabins: 7, linerhouse: 4, huthouse: 3, rangehouse: 4, aframe: 2, galleryflats: 14, canopyflats: 12, boxhouse: 4, sunroofhouse: 2 },
      shops: { boomfront: 10, sunburstshops: 9, linershops: 9, fuelstop: 6, giantshop: 3, hutshops: 6, rocketstop: 7, enamelshops: 12, bowlhall: 7, paintedshops: 9, boxshops: 9, roadcabins: 0.8 },
      backstreet: { hangarworks: 40, hutshops: 6, fuelstop: 4, boomfront: 2, enamelshops: 2, paintedshops: 3, boxshops: 3, galleryflats: 1.4 },
      downtown: { boomfront: 2, sidinghotel: 5, sunburstblock: 14, linerhotel: 9, casinohall: 14, rangeoffice: 15, drumhotel: 14, mirrorhotel: 14, fancyhotel: 10, suntower: 14, rangecivic: 2, sunburstshops: 1.6, enamelshops: 1.4 },
    },
    // (An open lot is a car park.)
    empty: { houses: ["open", 0.012], flats: ["open", 0.05], shops: ["open", 0.03], backstreet: ["parkinglot", 0.06], downtown: ["open", 0.03] },
    // (The Strip, on both sides of 42nd Street between its two gateways: the old highway, where each business stands to be seen from a car.)
    quarter: {
      at: (x, z) => x > 66 && x < 552 && Math.abs(z + 411) < 60, from: 1926, part: { shops: 0.85, houses: 0.5 }, plots: [17, 25],
      mix: { casinohall: 30, giantshop: 9, rocketstop: 9, linershops: 4, sunburstshops: 4, fuelstop: 3, bowlhall: 5, drumhotel: 11, fancyhotel: 12, mirrorhotel: 7, linerhotel: 3, enamelshops: 4, roadcabins: 2, boxshops: 1.4 },
      homes: { roadcabins: 9, galleryflats: 6, linerhouse: 3, canopyflats: 3 },
      high: (zone, year) => zone === "houses" ? 2 : year < 1955 ? 5 : year < 1971 ? 9 : 12,
    },
    // (The old airfield's edge: huts, hangars and yards.)
    beside: { near: 0.4, part: { shops: 0.45, houses: 0.24 }, mix: { hangarworks: 24, hutshops: 6, fuelstop: 2, boxshops: 2 }, homes: { huthouse: 6, silvertrailer: 2, boxhouse: 3 } },
    accents: [0xe2452c, 0x1f9aa0, 0xf2a81e, 0x2f62b0, 0xd83a6a, 0x4f9a4c, 0xf07a1c, 0x2f8fc8],
    trades: { hotel: "linerhotel", bigBox: "enamelshops", bar: "rocketstop", sportsBar: "bowlhall", restaurant: "rocketstop", diner: "rocketstop", iceCream: "giantshop", cornerStore: "enamelshops", gym: "bowlhall", hardware: "hutshops", autoShop: "hangarworks", dealership: "fuelstop", laundromat: "enamelshops", electronicsStore: "enamelshops", grocery: "enamelshops", arcade: "bowlhall", theater: "bowlhall", concertHall: "bowlhall", school: "rangecivic", library: "rangecivic", hospital: "rangecivic", bank: "sunburstblock" },
    // (Tin and shingle on the siding's roofs, tar and tile in the highway years, silver metal since the airfield, and white under the sun panels.)
    roofs: [[1926, [0xb8c0c2, 0xb4553a, 0x5f7f7a]], [1946, [0xd8cdb8, 0xc85a38, 0x3f8f90]], [1994, [0xc8d0d3, 0xdcd8cc, 0xb4bec2]], [2100, [0xf0efe8, 0xdfe4e4, 0xc4ccd0]]],
    paints: {
      wood: [[1931, { walls: [0xf4ead0, 0xe8b84c, 0x7fb8b4, 0xc85a3c, 0xb8c890, 0xf0dcc0], trims: [0xffffff, 0xf8f0dc, 0x9a3a28, 0x2f6f74] }], [1985, { walls: [0xb0683c, 0x8a5a3c, 0xd89a50, 0x5a8f8c], trims: [0xf8f0dc, 0xf2a81e, 0xe2452c] }], [2100, { walls: [0xd8a468, 0xf0e8d8, 0x6fa8a8], trims: [0xffffff, 0x3a4248, 0xe2702c] }]],
      stucco: [[1955, { walls: [0xf8f0dc, 0xf4dca8, 0x9fd4d0, 0xf0b890, 0xf8f0dc, 0xe8c860], trims: [0xd8402c, 0x1f8f94, 0x2f62b0, 0xf2a81e, 0xffffff] }],
        [1971, { walls: [0xf6ecd4, 0x58b4b4, 0xf0b840, 0xe87850, 0xd4dcde, 0xa8c878], trims: [0xffffff, 0xe2452c, 0x1f7f88, 0x2a3a5a] }],
        [1994, { walls: [0xe8c89c, 0xd89868, 0xf0e0c0, 0xc8a078, 0xe4b46c], trims: [0x8a3a24, 0xe2702c, 0xf2b52a, 0x5a3a2c] }],
        [2100, { walls: [0xf8f4ea, 0xf0b23c, 0x3fa0a4, 0xe0643c, 0xe8e0d0], trims: [0x3a4248, 0xffffff, 0x1f7f88] }]],
      metal: [[1955, { walls: [0xc8d0d4, 0xb8c2c6, 0xd4dadc, 0xa8bcb8], trims: [0xe2452c, 0x1f8f94, 0xf2b52a, 0xf8f0dc] }],
        [1976, { walls: [0xd4dce0, 0x35a0a4, 0xe2553a, 0xf2b52a, 0xf6ecd4, 0x3f6fb0], trims: [0xffffff, 0xd4dce0, 0xf6ecd4, 0x23262e] }],
        [1994, { walls: [0xc8ced0, 0xb08a5c, 0xd8d4c8], trims: [0xf2a81e, 0xe2702c, 0x5a4030] }],
        [2100, { walls: [0xe0563a, 0x2f8f9c, 0xf0aa2c, 0x3a5f9c, 0xd8dee0, 0x6f9a50], trims: [0xf8f4ea, 0x2a3036, 0xffffff] }]],
      tile: [[1946, { walls: [0xf4e6c4, 0x2f9a94, 0xe8a03c, 0xf0dcb0, 0xc8502c, 0x3f70a8], trims: [0xf2b52a, 0x1f7f88, 0xd8402c, 0xf8f0dc] }], [2100, { walls: [0x35a7a8, 0xf4ead0, 0xe2603a, 0xf2b840, 0x4a78b8], trims: [0xffffff, 0xf6ecd4, 0x23262e] }]],
      concrete: [[1974, { walls: [0xf0ead8, 0xdcdcd0, 0xf4dca8, 0xa8d0cc, 0xf0b890], trims: [0xe2452c, 0x1f8f94, 0xf2b52a, 0xffffff] }], [2100, { walls: [0xe0d0b4, 0xd4b48c, 0xf0e4cc], trims: [0xd8602c, 0xf2a81e, 0x8a3a24] }]],
      stone: [[1946, { walls: [0xf0d8ac, 0xe4b888, 0xf4e8cc], trims: [0x1f8f94, 0xd8402c, 0xf2b52a] }], [2100, { walls: [0xe8c8a0, 0xf0dcc0, 0xd8a47c], trims: [0xffffff, 0x1f8f94, 0xe2702c] }]],
      glass: [[1971, { walls: [0x7fb8c0, 0x90c4c8], trims: [0xffffff, 0xe2452c, 0xf2b52a] }], [1995, { walls: [0xb87838, 0xc89440, 0xa86038, 0x9a7a50], trims: [0xf8f0dc, 0xf2c860, 0xffffff] }], [2100, { walls: [0x7fc0cc, 0x9cd0d0, 0x88b0d0], trims: [0xffffff, 0xf0aa2c, 0xe8ecec] }]],
    },
    wide: true, forecourt: [0.4, 2], gone: ["smnFront", "tree"], gardens: true, neon: true, often: ["enamelshops"],
  },
  "desert-red-rock": {
    entries: true, founded: 1884, growth: 5, tract: 3, lots: [8.6, 12.4], least: 7.2,
    plots: { downtown: [12, 17], shops: [8, 12.5], backstreet: [11, 16] }, through: 0.1, widest: 40, slim: 0.55, flats: 1.6, masonry: 0,
    // (The Skyline Law of 1956 lets no roof break the line of the rock seen from the crest of Canyon Road.)
    high: (zone, year, core) => {
      if (zone === "houses") return 2;
      if (zone === "flats") return year < 1956 ? 3 : 4;
      if (zone === "shops") return year < 1908 ? 3 : year < 1956 ? 2 : 3;
      if (zone === "backstreet") return 2;
      return Math.round(year < 1908 ? 3 + core : year < 1956 ? 3 + 2 * core : 4 + 4 * core);
    },
    booms: [
      { from: 1908, to: 1932, zones: { houses: 0.24, flats: 0.3, shops: 0.36, backstreet: 0.24, downtown: 0.36 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.3, downtown: 0.6 } },
      { from: 1934, to: 1955, zones: { houses: 0.3, flats: 0.24, shops: 0.28, backstreet: 0.2, downtown: 0.16 }, join: { houses: 0.05, flats: 0.4, shops: 0.3, backstreet: 0.3, downtown: 0.6 } },
      { from: 1956, to: 1971, zones: { houses: 0.36, flats: 0.3, shops: 0.32, backstreet: 0.24, downtown: 0.4 }, join: { houses: 0.06, flats: 0.5, shops: 0.4, backstreet: 0.36, downtown: 0.72 } },
      { from: 1972, to: 1997, zones: { houses: 0.24, flats: 0.2, shops: 0.24, backstreet: 0.2, downtown: 0.3 }, join: { houses: 0.06, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.72 } },
      { from: 1999, to: 2023, zones: { houses: 0.22, flats: 0.26, shops: 0.22, backstreet: 0.2, downtown: 0.26 }, join: { houses: 0.06, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.72 } },
    ],
    rows: 0.004, lone: 0.84,
    mix: {
      houses: { quarrycottage: 12, shingleledge: 9, parkhouse: 10, boulderhouse: 9, prowhouse: 11, ledgehouse: 16, copperhouse: 9, gabionhouse: 9 },
      flats: { quarrycottage: 3, shingleledge: 3, parkhouse: 3, prowhouse: 3, ledgehouse: 5, copperhouse: 3, gabionhouse: 3, shelfflats: 14, lodgeflats: 12, skylineflats: 5, canyonhotel: 2 },
      shops: { campstore: 9, archshops: 12, outfitter: 12, chimneyshops: 9, shelfshops: 15, gallery: 7, coppershops: 9, darkskyshops: 12, firehall: 3, sandstoneblock: 4, grandlodge: 4, strataoffice: 3, canyonhotel: 4, copperblock: 3, skylineflats: 4, canyoncivic: 1.4 },
      backstreet: { stoneyard: 12, campstore: 3, archshops: 3, outfitter: 3, shelfshops: 5, coppershops: 3, darkskyshops: 3, firehall: 2, lodgeflats: 1.4 },
      downtown: { archshops: 3, sandstoneblock: 14, grandlodge: 9, strataoffice: 14, canyonhotel: 14, copperblock: 11, skylineflats: 11, canyoncivic: 2, firehall: 2, shelfshops: 1.4 },
    },
    empty: { houses: ["open", 0.02], flats: ["open", 0.05], shops: ["open", 0.03], backstreet: ["parkinglot", 0.05], downtown: ["open", 0.03] },
    // (The Gallery, the streets that the painters settled between the Anvil and Kettle Rock.)
    quarter: {
      at: (x, z) => x > -190 && x < 210 && Math.abs(z - 10) < 100, part: { shops: 0.6, houses: 0.5 },
      mix: { archshops: 4, outfitter: 3, chimneyshops: 6, shelfshops: 7, gallery: 16, coppershops: 4, darkskyshops: 4, campstore: 3 },
      homes: { quarrycottage: 4, boulderhouse: 10, prowhouse: 8, ledgehouse: 5, gabionhouse: 3 },
    },
    // (The quarry's edge: stone works and the workers' cottages.)
    beside: { near: 0.4, part: { shops: 0.36, houses: 0.3 }, mix: { stoneyard: 14, archshops: 3, darkskyshops: 3, outfitter: 2 }, homes: { quarrycottage: 9, boulderhouse: 1, gabionhouse: 2 } },
    accents: [0x1f8f8c, 0xd99a2b, 0x9c3a22, 0x2a5f7a, 0x5f7a4a, 0xe2c27a, 0x7a3f5a, 0x3f8f7a],
    trades: { hotel: "grandlodge", bigBox: "shelfshops", bar: "firehall", sportsBar: "firehall", restaurant: "outfitter", diner: "chimneyshops", iceCream: "darkskyshops", cornerStore: "campstore", gym: "firehall", hardware: "stoneyard", autoShop: "stoneyard", dealership: "stoneyard", laundromat: "shelfshops", electronicsStore: "shelfshops", grocery: "shelfshops", arcade: "firehall", theater: "firehall", concertHall: "firehall", school: "canyoncivic", library: "canyoncivic", hospital: "canyoncivic", bank: "sandstoneblock" },
    // (Slate and shingle on the quarry's roofs, then dark timber, gravel under the Skyline Law, green copper, and planted roofs.)
    roofs: [[1908, [0x5c6668, 0x7a4a38, 0x6a5a48]], [1956, [0x4f5f50, 0x5a4638, 0x6b6358]], [1972, [0xb8a890, 0x9c8a74, 0x6b6358]], [1999, [0x5f9a88, 0x7a5a44, 0x6fa594]], [2100, [0x74855a, 0x8a8f62, 0x5f9a88, 0x9c9484]]],
    paints: {
      wood: [[1908, { walls: [0xe8d8b0, 0x8fa88c, 0xc89a54, 0x9fb4b0, 0xd8b88c], trims: [0xf4ead4, 0x7a3a28, 0x2f5f5c] }], [1956, { walls: [0x7a5438, 0x8f6a44, 0x5f4a3a, 0x6f7a5c, 0xa87a4c], trims: [0xe8cf9c, 0x2f6f68, 0xb5532f, 0xf0e2c4] }], [2100, { walls: [0xc08a50, 0x8a6244, 0xa8845c, 0x5f5a50, 0xd0a468], trims: [0x3a3632, 0x5f9a88, 0xe8dcc0] }]],
      stone: [[1932, { walls: [0xd8b890, 0xc98f6a, 0xe2cba0, 0xb87a58, 0xcaa888], trims: [0xf0dcb4, 0x8a4a34, 0x3f6a62] }], [1972, { walls: [0xcfae88, 0xb98a68, 0xdcc49c, 0xa8785a, 0xbfa58c], trims: [0xe8d4ac, 0x5a4234, 0x2f7f78, 0xd99a4a] }], [2100, { walls: [0xc8b49a, 0xd8c4a0, 0xa89884, 0xc49a78, 0xb8a48c], trims: [0x4a4038, 0xb5653a, 0x5f9a88, 0xe8d8b8] }]],
      concrete: [[1975, { walls: [0xd8c4a4, 0xc8ac8c, 0xe0ccaa, 0xb89a80], trims: [0x5a4234, 0x2f7f78, 0xe0a050, 0x8a4a34] }], [2100, { walls: [0xcbbca4, 0xb8a894, 0xdccdb0], trims: [0x4a4038, 0x5f9a88, 0xb5653a] }]],
      stucco: [[2100, { walls: [0xe6cfa4, 0xd8a878, 0xc9b48e, 0xa8b098], trims: [0x6a4634, 0x2f7f78, 0xf0dcb4] }]],
      metal: [[1998, { walls: [0x6fa594, 0x5f9484, 0x9a6242, 0x86b0a0, 0x7a4e38], trims: [0x4a3a30, 0xe0b070, 0xd8c8a8] }], [2100, { walls: [0x9a5a38, 0x6fa594, 0x5a5650, 0xb06a40, 0x7fae9e], trims: [0x3a3430, 0xd8b080, 0xe0d4bc] }]],
      glass: [[2100, { walls: [0x6f9490, 0x8aa49a, 0x7a8f94], trims: [0x4a4038, 0xb5653a, 0x5f9a88] }]],
    },
    wide: true, forecourt: [0.4, 1.8], gone: ["tree"], gardens: true, clear: RRK_SPIRES.map(([x, z]) => [x, z, 8.6]), rock: true, often: ["firehall"],
  },
  "desert-dry-gulch": {
    entries: true, founded: 1879, growth: 4.5, tract: 3, lots: [8.2, 12], least: 7.2,
    // (The boards of the first town burned from the assay office to the wash. The Brick Law of 1891 followed.)
    fire: { at: [-110, 10], r: 3.2, year: 1891 },
    plots: { downtown: [11, 17], shops: [7.6, 12], backstreet: [12, 17] }, through: 0.1, widest: 40, slim: 0.55, flats: 1.6, masonry: 1,
    // (Silver built high on the mesa. The Boardwalk Rule of 1965 keeps a shop to two storeys and a hotel under the headframes.)
    high: (zone, year, core) => {
      if (zone === "houses") return year < 1912 ? 3 : 2;
      if (zone === "flats") return year < 1965 ? 3 : 4;
      if (zone === "shops") return year < 1965 ? 3 : 2;
      if (zone === "backstreet") return 4;
      return Math.round(year < 1891 ? 2 + core : year < 1908 ? 3 + 2 * core : year < 1965 ? 3 : 4 + 2 * core);
    },
    booms: [
      { from: 1892, to: 1907, zones: { houses: 0.36, flats: 0.4, shops: 0.5, backstreet: 0.3, downtown: 0.62 }, join: { houses: 0.05, flats: 0.4, shops: 0.24, backstreet: 0.4, downtown: 0.6 } },
      { from: 1920, to: 1940, zones: { houses: 0.1, flats: 0.06, shops: 0.12, backstreet: 0.14, downtown: 0.05 }, join: { houses: 0.03, flats: 0.3, shops: 0.24, backstreet: 0.3, downtown: 0.4 } },
      { from: 1946, to: 1964, zones: { houses: 0.24, flats: 0.16, shops: 0.24, backstreet: 0.14, downtown: 0.14 }, join: { houses: 0.06, flats: 0.4, shops: 0.3, backstreet: 0.36, downtown: 0.6 } },
      { from: 1965, to: 1985, zones: { houses: 0.12, flats: 0.24, shops: 0.22, backstreet: 0.12, downtown: 0.16 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
      { from: 1988, to: 2023, zones: { houses: 0.24, flats: 0.26, shops: 0.2, backstreet: 0.22, downtown: 0.24 }, join: { houses: 0.05, flats: 0.5, shops: 0.36, backstreet: 0.36, downtown: 0.7 } },
    ],
    rows: 0.006, lone: 0.84,
    mix: {
      houses: { minercabin: 11, ironcottage: 11, verandahouse: 12, baronhouse: 7, tankhouse: 8, ranchhouse: 14, gambrelhouse: 9, mineshedhouse: 13, orebinhouse: 7 },
      flats: { minercabin: 3, ironcottage: 3, verandahouse: 5, baronhouse: 4, tankhouse: 2, ranchhouse: 4, gambrelhouse: 3, mineshedhouse: 4, orebinhouse: 4, bunkhouse: 14, adithomes: 12, galleryhotel: 3, orebinflats: 4 },
      shops: { strikefront: 14, tinfront: 14, galleryfront: 10, saloon: 7, assayshop: 6, mercantile: 6, waystation: 9, walkshops: 13, shedmarket: 9, livery: 2, silverhotel: 2, silverblock: 3, galleryhotel: 3, mineshall: 1.4 },
      backstreet: { livery: 10, stampmill: 9, shedmarket: 5, strikefront: 3, waystation: 3, tinfront: 2, bunkhouse: 1.4 },
      downtown: { strikefront: 2, tinfront: 5, galleryfront: 3, saloon: 3, silverhotel: 12, silverblock: 14, operahouse: 4, mineexchange: 7, galleryhotel: 11, headframeblock: 12, orebinflats: 8, mineshall: 2 },
    },
    empty: { houses: ["open", 0.03], flats: ["open", 0.05], shops: ["open", 0.04], backstreet: ["parkinglot", 0.06], downtown: ["open", 0.02] },
    // (The Rim, on top of the mesa, where the silver barons built and little has been pulled down.)
    quarter: { at: (x, z) => x > 60 && x < 520 && z > -460 && z < -140, part: { shops: 0.62, houses: 0.6 }, mix: { silverhotel: 12, silverblock: 12, tinfront: 8, operahouse: 5, mineexchange: 6, saloon: 4, galleryfront: 5, headframeblock: 2 } },
    // (The diggings beside the works: the mills and the miners' cabins.)
    beside: { near: 0.4, part: { shops: 0.4, houses: 0.4 }, mix: { stampmill: 9, livery: 6, shedmarket: 3, strikefront: 2 }, homes: { minercabin: 8, ironcottage: 8, mineshedhouse: 3 } },
    accents: [0x8a2f24, 0x2f5f5c, 0xd8a030, 0x33506a, 0x5f6f3a, 0xe0c890, 0x7a3f4a, 0x3f7a78],
    trades: { hotel: "galleryhotel", bigBox: "mercantile", bar: "saloon", sportsBar: "saloon", restaurant: "galleryfront", diner: "waystation", iceCream: "walkshops", cornerStore: "strikefront", gym: "livery", hardware: "mercantile", autoShop: "livery", dealership: "livery", laundromat: "walkshops", electronicsStore: "shedmarket", grocery: "mercantile", arcade: "saloon", theater: "operahouse", concertHall: "operahouse", school: "mineshall", library: "mineshall", hospital: "mineshall", bank: "mineexchange" },
    // (Shakes on the first roofs, sheet iron from the railroad, then rust and galvanised steel.)
    roofs: [[1891, [0x8a7a64, 0x7a6a58, 0x9a8a70]], [1920, [0x8f9694, 0x7a4a38, 0x6a6f6c, 0x9a5a40]], [1965, [0x9a5538, 0x8a7a64, 0x8f9694]], [2100, [0xa05a38, 0xa8aca8, 0x5a5f60, 0x8a4a30]]],
    paints: {
      wood: [[1891, { walls: [0xb0a48c, 0xc4b08a, 0x9a8a74, 0xd8c8a0, 0xa89070], trims: [0xe8dcc0, 0x6a4a34, 0x3f5f5a] }], [1945, { walls: [0xe6d8b4, 0x8fa89c, 0xd0a868, 0xa86a4c, 0xb8b8a0, 0x7f94a0, 0xdcc0a0], trims: [0xf4ecd8, 0x6a3428, 0x2f4f4c, 0xf0e2c4] }], [1987, { walls: [0x9a5a3c, 0xb8874c, 0x7a5a44, 0xc8ac7c, 0x8a8a78], trims: [0xf0e4c8, 0x3a3028, 0x2f5f5c, 0xe0b868] }], [2100, { walls: [0x8a6a4c, 0xb08a5c, 0x5f5850, 0xa89a84], trims: [0x2f2c28, 0xb5603a, 0xd8ccb0] }]],
      brick: [[1912, { walls: [0xa8563c, 0xb86a48, 0x8f4636, 0xc48a5c, 0x9a5a48], trims: [0xe8dcc0, 0x3f5f58, 0x7a3a2c, 0xd0b888] }], [2100, { walls: [0xb0684a, 0x8a4a38, 0xc49468], trims: [0xe8dcc0, 0x3a3a38, 0x2f5f5c] }]],
      stone: [[2100, { walls: [0xc8b08c, 0xb89c78, 0xd8c4a0, 0xa89880], trims: [0xe8dcc0, 0x6a4a38, 0x3f5f58] }]],
      stucco: [[2100, { walls: [0xe0cca0, 0xd0a878, 0xc8b898, 0xb8876a], trims: [0x5a4030, 0x2f5f5c, 0xf0e4c8] }]],
      metal: [[1945, { walls: [0xa8aca4, 0x9a6a4c, 0xb8b4a4, 0x8a9490, 0xc0a888], trims: [0xf0e6cc, 0x7a3428, 0x2f5450] }], [2100, { walls: [0x9a5535, 0xa8aeac, 0x7a4630, 0x5f6666, 0xb87044], trims: [0x2f2c28, 0xd8b070, 0xe4dcc8] }]],
      glass: [[2100, { walls: [0x7f9a9c, 0x8a9a94], trims: [0x3a3632, 0x9a5535] }]],
    },
    wide: true, forecourt: [0.3, 1.4], gone: ["tree"], gardens: true, clear: DGU_MARKS.map(([x, z, , kind]) => [x, z, DGU_ROOM[kind]]), rock: true, often: ["saloon", "mineshall", "operahouse"],
  },
  "desert-palm-vista": {
    entries: true, founded: 1884, growth: 8, tract: 4, lots: [9.6, 13.6], least: 7.4,
    plots: { downtown: [12.5, 17], shops: [8, 12.5], backstreet: [10, 15] }, through: 0.1, widest: 30, slim: 1, flats: 2.4, masonry: 0.5,
    // (The Low Roof Law of 1947 keeps every roof under the palms. The council lifts it round the middles of town in 1956, for hotels that leave ground open.)
    high: (zone, year, core) => {
      if (zone === "houses") return 2;
      if (zone === "flats") return year < 1967 ? 2 : year < 1986 ? 4 : 3;
      if (zone === "shops") return year < 1967 ? 2 : 3;
      if (zone === "backstreet") return 2;
      return Math.round(year < 1947 ? 3 + 3 * core : year < 1956 ? 3 : year < 1967 ? 5 + 8 * core : year < 1986 ? 6 + 7 * core : 5 + 9 * core);
    },
    booms: [
      { from: 1921, to: 1941, zones: { houses: 0.3, flats: 0.4, shops: 0.36, backstreet: 0.24, downtown: 0.5 }, join: { houses: 0.05, flats: 0.45, shops: 0.3, backstreet: 0.3, downtown: 0.5 } },
      { from: 1947, to: 1966, zones: { houses: 0.56, flats: 0.56, shops: 0.6, backstreet: 0.58, downtown: 0.62 }, join: { houses: 0.06, flats: 0.55, shops: 0.42, backstreet: 0.4, downtown: 0.72 } },
      { from: 1967, to: 1985, zones: { houses: 0.05, flats: 0.24, shops: 0.16, backstreet: 0.16, downtown: 0.42 }, join: { houses: 0.1, flats: 0.6, shops: 0.42, backstreet: 0.4, downtown: 0.75 } },
      { from: 1987, to: 2023, zones: { houses: 0.14, flats: 0.2, shops: 0.2, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.06, flats: 0.5, shops: 0.4, backstreet: 0.4, downtown: 0.72 } },
    ],
    rows: 0.008,
    mix: {
      houses: { adobehouse: 5, dateranch: 5, spanishhouse: 8, roofhouse: 14, patiohome: 6, stiltflats: 0.3, dunehouse: 7, terracehomes: 0.6, church: 0.3 },
      flats: { adobehouse: 3, dateranch: 2, spanishhouse: 4, courtflats: 7, roofhouse: 5, patiohome: 2.4, stiltflats: 7, motorcourt: 3, terracehomes: 8, dunehouse: 3, screenloft: 6, sunlodge: 1 },
      shops: { adobestore: 7, missionarcade: 9, packhouse: 0.6, canopyshops: 11, starcafe: 5, goldbank: 2.4, starlounge: 2, motorcourt: 3, wingservice: 2, villagearcade: 7, corralshops: 8, finoffice: 1.2, screenloft: 1 },
      backstreet: { packhouse: 6, adobestore: 2, cabanaworks: 8, wingservice: 4, canopyshops: 2, courtflats: 1.6, stiltflats: 1.4, villagearcade: 1.4, corralshops: 3 },
      downtown: { adobestore: 2.4, missionarcade: 4, winterhotel: 12, canopyshops: 1.6, starcafe: 1, goldbank: 2.4, starlounge: 1.4, sunlodge: 3, finoffice: 6, sunslab: 20, wavehotel: 14, civicpavilion: 2, mesablock: 9, revivaltower: 7, miragetower: 9, corralshops: 1.6, villagearcade: 1 },
    },
    // (An open lot is a hotel's lawn or a pool.)
    empty: { houses: ["open", 0.012], flats: ["open", 0.06], shops: ["open", 0.03], backstreet: ["parkinglot", 0.05], downtown: ["open", 0.03] },
    // (The Old Spring, round the plaza: the town of adobe stores and winter hotels, which the Roof Register protects.)
    quarter: {
      at: (x, z) => x > 400 && x < 640 && z > 270 && z < 500, part: { shops: 0.66, houses: 0.7 },
      mix: { adobestore: 9, missionarcade: 12, winterhotel: 7, goldbank: 1, canopyshops: 2, civicpavilion: 1, revivaltower: 3, corralshops: 2 },
      homes: { adobehouse: 9, spanishhouse: 9, courtflats: 6, dunehouse: 3 },
      high: (zone, year, core) => zone === "downtown" ? (year < 1947 ? 3 + Math.round(3 * core) : 4) : 2,
    },
    beside: { near: 0.4, part: { shops: 0.45, houses: 0.1 }, mix: { packhouse: 5, cabanaworks: 7, wingservice: 4, courtflats: 1, stiltflats: 1 } },
    accents: [0xe8502e, 0x12a0a4, 0xf4b41e, 0xe84a82, 0x2f86c8, 0x6fae3a, 0xf07a1c, 0x8a4fa0],
    trades: { hotel: "sunlodge", bigBox: "canopyshops", bar: "starlounge", sportsBar: "starlounge", restaurant: "starcafe", diner: "starcafe", iceCream: "starcafe", cornerStore: "canopyshops", gym: "starlounge", hardware: "cabanaworks", autoShop: "wingservice", dealership: "wingservice", laundromat: "canopyshops", electronicsStore: "canopyshops", grocery: "canopyshops", arcade: "starlounge", theater: "starlounge", concertHall: "starlounge", school: "civicpavilion", library: "civicpavilion", hospital: "civicpavilion", bank: "goldbank" },
    // (Mud and clay on the old roofs, white gravel and paint since the Low Roof Law, brown tile in the convention years, and white, rust and sage since.)
    roofs: [[1919, [0xd8b48c, 0xcca47c]], [1946, [0xc8683e, 0xd07a4c, 0xb85a38]], [1967, [0xfbf8ee, 0xf6f0e0, 0xfbf8ee, 0xe8f4f0]], [1986, [0xa8754c, 0xb88a5c, 0x98683f]], [2100, [0xf4f0e6, 0xb0603a, 0xe8e0d0, 0x9aa890]]],
    paints: {
      stucco: [[1919, { walls: [0xf0c498, 0xe8b088, 0xf6d4ac, 0xeeac94, 0xf4cc9c], trims: [0x3a9c9c, 0x4a7fb0, 0x8a5a3a, 0xf4e6cc] }],
        [1946, { walls: [0xfaf4e6, 0xf8ecd4, 0xf6dcc0, 0xfaf4e6, 0xf4cdb4, 0xf6e4b0], trims: [0x9a5a38, 0x2f8f96, 0x3a7ab4, 0xb86a40] }],
        [1967, { walls: [0xf8aeb8, 0x9fe0cc, 0xfcdc84, 0xf89c80, 0x9cd2ee, 0xfcf6ea, 0xf8c49c, 0xc8e4a4], trims: [0xffffff, 0xffffff, 0xf4e8d0, 0x2c8c92] }],
        [1986, { walls: [0xf0c49c, 0xecac90, 0xf6dcb8, 0xe4c8a4, 0xf4bca4], trims: [0x8a5a3c, 0xf0e0c4, 0x6a7a5a, 0xa8683e] }],
        [2100, { walls: [0xfaf4e8, 0xf4b89c, 0xb4e0d0, 0xfae09c, 0xf8bcb8, 0xb4d8ec], trims: [0xa85a34, 0xffffff, 0x4a6a68, 0xe8dcc4] }]],
      wood: [[1946, { walls: [0xe8d4b0, 0xb8c8a0, 0xd8a878, 0xf0e4cc, 0xa8c4c0], trims: [0xf8f0e0, 0x7a4a30, 0x3f7f7c] }], [1967, { walls: [0xf4b48c, 0xa8dccc, 0xf4dc98, 0xd89868, 0xa4cce4], trims: [0xffffff, 0xf8f0e0] }], [2100, { walls: [0xc89464, 0xb88454, 0xdcac7c, 0xa8c8b8], trims: [0xe8d8bc, 0x5a6a5a, 0xf0e8d8] }]],
      stone: [[1946, { walls: [0xe4c49c, 0xdcb48c, 0xecd4b4], trims: [0xf8f0e0, 0x8a5a3c] }], [1967, { walls: [0xf6dcbc, 0xf4c4ac, 0xfaecd4, 0xf4d4a8], trims: [0xffffff, 0xf8f4ea, 0x2c8c92] }], [1986, { walls: [0xe8c0a0, 0xe4b090, 0xf0d4b0], trims: [0x8a5a3c, 0xf0e0c4] }], [2100, { walls: [0xecb088, 0xe09c78, 0xf4d0a8, 0xf4e0c4], trims: [0xa85a34, 0xf8f4ea, 0x5a6a62] }]],
      concrete: [[1967, { walls: [0xfcf8ee, 0xf4ecdc, 0xf8d4c4, 0xd4ece4, 0xf8e8b8], trims: [0xffffff, 0xf07a5a, 0x18a7a7, 0xf2c230] }], [1986, { walls: [0xf0dcbc, 0xecc8a8, 0xf4e8d4], trims: [0xf4ead4, 0xa8683e, 0x8a5a3c] }], [2100, { walls: [0xf0e8dc, 0xe4d8c4], trims: [0xffffff, 0xa85a34] }]],
      tile: [[2100, { walls: [0x7fd0cc, 0xf8a890, 0xfadc8c, 0xa4d4ec, 0xfcf6ea], trims: [0xffffff, 0xf4e8d0, 0x2c8c92] }]],
      metal: [[1986, { walls: [0xf4f0e6, 0xa8dcd8, 0xf8c8b0], trims: [0xffffff, 0xf07a5a] }], [2100, { walls: [0xc07848, 0xb06a40, 0xe8e0d0, 0xd4a878], trims: [0xf4ecdc, 0x5a5a50, 0xa85a34] }]],
      glass: [[1986, { walls: [0x88c4cc, 0x9cd0d4], trims: [0xffffff, 0xf4ecdc] }], [2100, { walls: [0xb0dcdc, 0xc4e0dc, 0xa4d0d8], trims: [0xffffff, 0xf0e4d0, 0xc07848] }]],
    },
    clear: [[...PVI_TOWER, 6.4], ...PVI_TALL.map(([x, z]): [number, number, number] => [x, z, 4.8])], wide: true, forecourt: [1.3, 2.6], pools: 0.45,
    gone: ["pviFront", "tree"], gardens: true, palms: true,
  },
};

// The types that stand once at most on a block.
export const HY_ONCE = [...INKWELL_ONCE, "cinema", "bank", "market", "church", "hall", "tavern", "clinic", "playhouse", "signhouse", "automat", "grandhotel", "departmentstore", "theatretower", "assochall", "lanternbank", "civichall", "banquethall", "railhotel", "ticketoffice", "concourse", "stationtavern", "dinercar", "freighthouse", "fairpavilion", "radiohouse", "powerhouse", "starlite", "skyhotel", "clubhouse", "motorhall", "fishmarket", "shellhall", "coldstore", "shadehotel", "capsuletower", "starcafe", "starlounge", "goldbank", "civicpavilion", "winterhotel", "motorcourt", "wingservice", "packhouse", "wavehotel", "chapelhall", "bathhouse", "sanatorium", "pueblocivic", "terracehotel", "sunoffice", "motorlodge", "woolhouse", "giantshop", "bowlhall", "casinohall", "sidinghotel", "rangecivic", "drumhotel", "mirrorhotel", "fancyhotel", "fuelstop", "rocketstop", "domehouse", "silvertrailer"];
// The trims of the types whose trim is most of what shows: an iron front is painted all over, and a church's or a hall's is its stone.
export const HY_TRIMS: Record<string, number[]> = {
  ironfront: [0xe8dcc0, 0xc8bc9c, 0x35524a, 0x5e7a6e, 0x7a4232, 0x4a5a62, 0xb9a47c, 0x8a9aa0], church: [0xe0d6bc, 0xcac0a8], hall: [0xe0d6bc, 0xcfc4a8, 0xd8ccb0],
};
export const HY_SHOP: Record<HyZone, number> = { houses: 0, flats: 0.12, shops: 1, backstreet: 0.35, downtown: 0.8 };   // the chance of a shop on the ground floor of a building that may have one

// Its height limit in storeys by year.
export function hyHeight(zone: HyZone, year: number, core: number) {
  if (zone === "houses") return 3;
  if (zone === "flats") return year < 1955 ? 5 : year < 1978 ? 8 : 6;
  if (zone === "shops") return year < 1955 ? 4 : 5;
  if (zone === "backstreet") return 5;
  return Math.round(year < 1925 ? 5 + 6 * core : year < 1945 ? 8 + 15 * core : 7 + 20 * core);   // (`core`: 0 at the edge of downtown, 1 in its middle)
}

// How each kind of house sits: the setback its period liked, as the least and most of its tract's own, and its usual storeys.
export const HY_HOUSES: Record<string, { set: [number, number]; floors: number }> = {
  ...INKWELL_HOUSES,
  ...RVT_HOUSES,
  italianate: { set: [0.4, 1.3], floors: 2 }, queenanne: { set: [0.9, 2.4], floors: 2 }, cottage: { set: [2.2, 3.8], floors: 1 }, edwardian: { set: [0.4, 1], floors: 3 },
  companyrow: { set: [0.4, 0.4], floors: 2 }, brickrow: { set: [0.6, 1.2], floors: 3 }, threedecker: { set: [2.2, 2.8], floors: 3 }, twoflat: { set: [1.2, 2.2], floors: 2 },
  workercottage: { set: [1.8, 3], floors: 1 }, brickbungalow: { set: [2.8, 3.6], floors: 1 }, postwarflat: { set: [1, 2.4], floors: 2 },
  federalrow: { set: [1, 1.8], floors: 3 }, brownstone: { set: [1.2, 2.4], floors: 4 }, limestonehouse: { set: [0.9, 1.8], floors: 5 }, carriagehouse: { set: [0.4, 0.9], floors: 2 }, tenement: { set: [0.4, 1.2], floors: 5 },
  stoopshop: { set: [0.6, 1.4], floors: 4 },
  mansardrow: { set: [0.9, 2], floors: 3 }, romanesquehouse: { set: [1, 2.4], floors: 3 }, porterrow: { set: [0.8, 0.8], floors: 2 }, signalcottage: { set: [1.8, 3.2], floors: 2 }, zincinfill: { set: [0.4, 1.2], floors: 4 },
  stepgable: { set: [0.8, 1.8], floors: 3 }, jazzrow: { set: [0.6, 1.6], floors: 3 }, streamhouse: { set: [0.8, 2.2], floors: 2 }, studiohouse: { set: [0.6, 1.4], floors: 3 }, mews: { set: [1, 2.6], floors: 2 }, crestinfill: { set: [0.4, 1.2], floors: 4 },
  limehouse: { set: [0.4, 1.4], floors: 2 }, galleryhouse: { set: [1, 2.6], floors: 2 }, tilerow: { set: [0.4, 1], floors: 3 }, patiohouse: { set: [1.2, 3], floors: 1 }, slimgreen: { set: [0.4, 1.4], floors: 3 },
  adobehouse: { set: [0.8, 3], floors: 1 }, dateranch: { set: [2.2, 4.2], floors: 1 }, spanishhouse: { set: [1, 3.2], floors: 2 }, roofhouse: { set: [2.4, 4.4], floors: 1 }, patiohome: { set: [0.9, 3], floors: 1 }, dunehouse: { set: [1.4, 3.8], floors: 2 },
  pueblohouse: { set: [0.6, 2.4], floors: 2 }, territorialhouse: { set: [0.6, 2.4], floors: 1 }, springcottage: { set: [1.6, 3.4], floors: 2 }, revivalhouse: { set: [1, 3.6], floors: 2 }, ranchadobe: { set: [2.2, 4.4], floors: 1 }, sunhouse: { set: [1.8, 4], floors: 1 }, slothouse: { set: [1, 3.6], floors: 2 }, rammedhouse: { set: [1.4, 4.2], floors: 1 },
  kitcottage: { set: [1.8, 3.6], floors: 1 }, linerhouse: { set: [1.4, 3.6], floors: 2 }, huthouse: { set: [1.6, 4], floors: 1 }, silvertrailer: { set: [1.8, 4], floors: 1 }, rangehouse: { set: [2, 4.4], floors: 1 }, aframe: { set: [1.6, 4], floors: 2 }, domehouse: { set: [1.6, 4], floors: 1 }, sunroofhouse: { set: [1.4, 3.8], floors: 1 }, boxhouse: { set: [1, 3.4], floors: 2 },
  marina: { set: [0.55, 1], floors: 2 }, stuccobox: { set: [0.4, 1], floors: 3 }, infill: { set: [0.4, 1], floors: 3 },
  quarrycottage: { set: [1.2, 3], floors: 1 }, shingleledge: { set: [1.8, 3.6], floors: 2 }, parkhouse: { set: [1.6, 3.4], floors: 1 }, boulderhouse: { set: [1.8, 3.6], floors: 1 }, prowhouse: { set: [2.4, 4], floors: 2 },
  minercabin: { set: [1.6, 3.4], floors: 1 }, ironcottage: { set: [1.4, 3], floors: 1 }, verandahouse: { set: [1.2, 2.8], floors: 2 }, baronhouse: { set: [1.6, 3.4], floors: 2 }, tankhouse: { set: [1.6, 3.4], floors: 1 }, ranchhouse: { set: [2, 4], floors: 1 }, gambrelhouse: { set: [1.6, 3.4], floors: 2 }, mineshedhouse: { set: [1.4, 3.6], floors: 1 }, orebinhouse: { set: [1.2, 3], floors: 2 },
  gablerow: { set: [0.8, 2], floors: 2 }, claycottage: { set: [1.4, 3], floors: 1 }, kilnhouse: { set: [1.6, 3.4], floors: 1 }, masterhouse: { set: [1.6, 3.2], floors: 2 }, waveshouse: { set: [1.2, 2.8], floors: 2 }, glazedvilla: { set: [2, 4], floors: 1 }, splithouse: { set: [1.4, 3], floors: 2 }, latticehouse: { set: [1, 2.4], floors: 2 },
  moldercottage: { set: [1.2, 2.8], floors: 1 }, foundryrow: { set: [0.8, 2], floors: 2 }, mastervilla: { set: [1.8, 3.6], floors: 2 }, lanternhouse: { set: [1.2, 2.8], floors: 2 }, patternhouse: { set: [1.2, 2.8], floors: 2 }, glassblock: { set: [1.6, 3.4], floors: 2 }, lightbox: { set: [1.8, 3.8], floors: 1 }, sawhouse: { set: [1, 2.6], floors: 2 },
  saltbox: { set: [1.2, 3], floors: 1 }, templehouse: { set: [1.2, 2.8], floors: 2 }, mansardhouse: { set: [1.2, 2.8], floors: 2 }, agenthouse: { set: [1.6, 3.4], floors: 2 }, porchdecker: { set: [1.2, 2.4], floors: 3 }, gambrelcottage: { set: [1.4, 3.2], floors: 1 }, capehouse: { set: [1.8, 3.6], floors: 1 }, barnmodern: { set: [1.2, 3], floors: 2 },
  foremanhouse: { set: [1.4, 3], floors: 2 }, cataloguehouse: { set: [1.8, 3.4], floors: 1 }, pressedrow: { set: [0.8, 2], floors: 2 }, enamelhouse: { set: [1.8, 3.6], floors: 1 }, quonsethouse: { set: [1.6, 3.4], floors: 1 }, framehouse: { set: [1.8, 3.8], floors: 1 }, rusthouse: { set: [1.4, 3.2], floors: 2 }, foldhouse: { set: [1, 2.8], floors: 2 },
  captainhouse: { set: [1.6, 3], floors: 2 }, stickhouse: { set: [1.2, 2.6], floors: 2 }, witchhat: { set: [1.4, 3], floors: 2 }, shingleheap: { set: [1.6, 3.2], floors: 2 }, lodgehouse: { set: [1.8, 3.4], floors: 1 }, talecottage: { set: [1.6, 3.2], floors: 1 }, raftershouse: { set: [1.8, 3.6], floors: 1 }, mistbarn: { set: [1.2, 3], floors: 2 }, glowhouse: { set: [1, 2.8], floors: 2 },
  ranchoverandah: { set: [1.8, 3.6], floors: 1 }, cisternhouse: { set: [1.6, 3.2], floors: 2 }, vintnerhouse: { set: [1.6, 3.2], floors: 2 }, orchardcottage: { set: [1.6, 3.2], floors: 1 }, loggiavilla: { set: [1.6, 3.4], floors: 2 }, courthouselet: { set: [1.2, 3], floors: 1 }, breezehouse: { set: [1.8, 3.8], floors: 1 }, barrelhouse: { set: [1.4, 3.2], floors: 2 }, fieldstonenew: { set: [1.2, 3], floors: 2 },
  merchantcasa: { set: [0.8, 2.4], floors: 2 }, tinlookout: { set: [0.8, 2.4], floors: 2 }, balconyhouse: { set: [1, 2.6], floors: 2 }, tilefront: { set: [0.6, 2], floors: 2 }, keelhouse: { set: [1, 2.6], floors: 2 }, stairhouse: { set: [1, 2.8], floors: 2 }, terracebox: { set: [1.2, 3], floors: 2 }, colourbox: { set: [0.8, 2.6], floors: 2 }, lanternloft: { set: [0.8, 2.6], floors: 2 },
  cubehouse: { set: [0.8, 2.6], floors: 1 }, vaulthouse: { set: [0.8, 2.6], floors: 1 }, captaincasa: { set: [1, 2.6], floors: 2 }, dovecotehouse: { set: [1, 2.6], floors: 2 }, millhouse: { set: [1, 2.8], floors: 2 }, domevilla: { set: [1, 2.8], floors: 2 }, stonetower: { set: [1, 2.6], floors: 2 }, whitemodern: { set: [1.2, 3], floors: 2 }, cliffglass: { set: [1.2, 3], floors: 1 },
  logcabin: { set: [1.4, 3.2], floors: 1 }, stationhouse: { set: [1.2, 3], floors: 2 }, depotcottage: { set: [1.4, 3.2], floors: 1 }, sawyervilla: { set: [1.4, 3.2], floors: 2 }, carhouse: { set: [1.6, 3.6], floors: 1 }, lookoutcabin: { set: [1.4, 3.2], floors: 2 }, shakeranch: { set: [1.8, 3.8], floors: 1 }, polehouse: { set: [1.4, 3.2], floors: 2 }, cedarbox: { set: [1.2, 3], floors: 2 },
  foundercape: { set: [1.6, 3.4], floors: 1 }, porticohouse: { set: [1.8, 3.8], floors: 2 }, deanvilla: { set: [1.6, 3.4], floors: 2 }, queensporch: { set: [1.6, 3.4], floors: 2 }, tudorhouse: { set: [1.8, 3.6], floors: 2 }, professorbungalow: { set: [1.6, 3.4], floors: 1 }, colonialbrick: { set: [1.8, 3.8], floors: 2 }, facultymodern: { set: [2, 4], floors: 1 }, atriumhouse: { set: [1.4, 3.2], floors: 2 },
  saltcottage: { set: [1.2, 3], floors: 1 }, widowhouse: { set: [1.2, 3], floors: 2 }, stilthouse: { set: [1.2, 2.8], floors: 2 }, hullhouse: { set: [1.4, 3.2], floors: 1 }, netmender: { set: [1.2, 3], floors: 2 }, keeperhouse: { set: [1.4, 3.2], floors: 2 }, porchbungalow: { set: [1.6, 3.4], floors: 1 }, boatgarage: { set: [1.6, 3.6], floors: 1 }, silverbox: { set: [1.2, 3], floors: 2 },
  prairiefarm: { set: [1.6, 3.6], floors: 2 }, dutchgambrel: { set: [1.6, 3.4], floors: 2 }, tractcottage: { set: [1.8, 3.6], floors: 1 }, ranchlong: { set: [2, 4], floors: 1 }, splitlevel: { set: [1.8, 3.8], floors: 2 }, butterflyhouse: { set: [1.8, 3.8], floors: 1 }, futurehouse: { set: [1.8, 3.8], floors: 1 }, pastelmansard: { set: [1.6, 3.4], floors: 2 }, retromodern: { set: [1.4, 3.2], floors: 2 },
  sugarhouse: { set: [1.4, 3.2], floors: 1 }, millercottage: { set: [1.2, 3], floors: 2 }, chaletlodge: { set: [1.4, 3.2], floors: 2 }, swissvilla: { set: [1.4, 3.2], floors: 2 }, rusticcamp: { set: [1.6, 3.4], floors: 1 }, steepcottage: { set: [1.4, 3.2], floors: 2 }, peakframe: { set: [1.4, 3.2], floors: 2 }, skihouse: { set: [1.4, 3.2], floors: 2 }, stoneglass: { set: [1.2, 3], floors: 2 },
  brooksaltbox: { set: [1.2, 3], floors: 2 }, carpentergothic: { set: [1.4, 3.2], floors: 2 }, lacecottage: { set: [1.4, 3.2], floors: 1 }, octagonhome: { set: [1.4, 3.2], floors: 2 }, shinglecottage: { set: [1.4, 3.2], floors: 1 }, rolledeave: { set: [1.4, 3.2], floors: 1 }, creekcabin: { set: [1.6, 3.4], floors: 1 }, gardenpavilion: { set: [1.6, 3.4], floors: 1 }, newcottage: { set: [1.2, 3], floors: 2 },
  foursquare: { set: [1.4, 3.2], floors: 2 }, craftsmanhome: { set: [1.6, 3.4], floors: 2 }, liftedroof: { set: [1.4, 3.2], floors: 2 }, swisscraft: { set: [1.4, 3.2], floors: 2 }, cherrybungalow: { set: [1.6, 3.4], floors: 1 }, boathaus: { set: [1.4, 3.2], floors: 1 }, midcentgarden: { set: [1.8, 3.6], floors: 1 }, baytower: { set: [1.2, 3], floors: 3 }, gardenmodern: { set: [1.2, 3], floors: 2 },
  settlercabin: { set: [1.4, 3.2], floors: 1 }, mosscottage: { set: [1.4, 3.4], floors: 1 }, campcourt: { set: [1.6, 3.6], floors: 1 }, longcabin: { set: [1.6, 3.6], floors: 1 }, treehouse: { set: [1.4, 3.4], floors: 3 }, stiltcabin: { set: [1.4, 3.2], floors: 2 }, domecabin: { set: [1.6, 3.6], floors: 1 }, forestmodern: { set: [1.6, 3.8], floors: 1 }, sodroof: { set: [1.2, 3], floors: 2 },
  dockerhouse: { set: [0.8, 2.4], floors: 2 }, cranemanhouse: { set: [1, 2.8], floors: 2 }, tinhouse: { set: [1.2, 3], floors: 1 }, nissenhouse: { set: [1.4, 3.2], floors: 1 }, concretehouse: { set: [1.2, 3], floors: 2 }, stackhouse: { set: [1.2, 3], floors: 2 }, craneframe: { set: [1.2, 3], floors: 2 }, hangarhouse: { set: [1.4, 3.4], floors: 1 }, painthouse: { set: [1.2, 3], floors: 2 },
  pilotcottage: { set: [1, 2.6], floors: 1 }, slatehung: { set: [1, 2.6], floors: 2 }, captainbow: { set: [1.2, 3], floors: 2 }, ironverandah: { set: [1.4, 3.2], floors: 2 }, lookouthouse: { set: [1.2, 3], floors: 2 }, bungalowdeck: { set: [1.4, 3.2], floors: 1 }, steamerhouse: { set: [1.4, 3.2], floors: 2 }, slopeterrace: { set: [1.2, 3], floors: 2 }, sailhouse: { set: [1.2, 3], floors: 2 },
  steelhouse: { set: [2.4, 4], floors: 1 }, masthouse: { set: [2.4, 4], floors: 1 }, trianglehome: { set: [2.4, 4], floors: 1 }, pedestalhouse: { set: [2.2, 3.6], floors: 1 }, fairbutterfly: { set: [2.4, 4], floors: 1 }, gardendome: { set: [2, 3.4], floors: 1 }, sunsailhouse: { set: [2.4, 4], floors: 1 },
  ledgehouse: { set: [1.8, 3.8], floors: 2 }, copperhouse: { set: [1.2, 3], floors: 2 }, gabionhouse: { set: [1.6, 3.4], floors: 1 },
};

// Walls and trims by material and period. A tract favours a few of each (hyTract `paint`), as its painters and yards did.
export type HyPaints = [number, { walls: number[]; trims: number[] }][];   // (each until its year)
export const HY_PAINTS: Record<Material, HyPaints> = {   // (each until its year)
  wood: [[1902, { walls: [0xf0d98c, 0x8fc0dc, 0x9fd0b4, 0xe8a08a, 0xf2ead8, 0x6f9cc0, 0xc79ac0, 0xe9b45c, 0x7fae88, 0xd6b6e0, 0xf0b8b8, 0x4f7f98], trims: [0xf6f2e6, 0xf6f2e6, 0xe8dcc0, 0x3f5a58, 0x7a3f42] }],
    [1945, { walls: [0xf4eedd, 0xb8dccc, 0xa4cbe2, 0xf2dc9c, 0xb4cc9c, 0xf0c4a4, 0x86a8bc, 0xe8a894, 0xd2c0e2, 0xe6e2d4], trims: [0xf8f4ea, 0xf8f4ea, 0xe6dcc6, 0x4f6a68] }],
    [2100, { walls: [0xa86a3c, 0x3d5a6a, 0xc88648, 0x4f7a70, 0x2f3a42, 0xc89a62], trims: [0x2b2e31, 0x4a4f52, 0xe8e6e0] }]],
  shingle: [[2100, { walls: [0x9a7550, 0xa88a62, 0x6f8a7c, 0xb0987a, 0x7a8a94], trims: [0xf2ead6, 0x2f6a5a, 0x7e2f2a, 0xf6f0e2] }]],
  stucco: [[1945, { walls: [0xf8e8c4, 0xf2c896, 0xf0ae94, 0xf4e6a8, 0xf6cfc4, 0xbfe0cc, 0xb4d8e6, 0xe8a478, 0xf4f0e4, 0xd8c8e8], trims: [0xfaf4e6, 0xfaf4e6, 0xb8764a, 0x4f8078] }],
    [1980, { walls: [0xf0e4c0, 0xa4d0c0, 0xf0c898, 0xf2efe4, 0xa8cce0, 0xeec0b0, 0xd8dcb0], trims: [0xf6f4ec, 0x7a5a44, 0x3f7078] }],
    [2100, { walls: [0xf2f0ea, 0xd8d0c0, 0x4f6a7c, 0xd8783c, 0x7fb0a4, 0xf0d49a], trims: [0x2d3135, 0x6a6f73, 0xf2f0ea] }]],
  brick: [[1945, { walls: [0x9c4a36, 0xb86444, 0x84403a, 0xcc9c68, 0xac5a42, 0xd8b88a, 0xe0d8c8], trims: [0xe8dcc0, 0xdcc8a4, 0x35524a, 0xf0e8d6] }],
    [2100, { walls: [0xb0704c, 0x84503f, 0xc8a07a, 0x6a4a42], trims: [0x34383b, 0xe4dfd2, 0x6a5a4a] }]],
  stone: [[1945, { walls: [0xe6dabe, 0xd6c6a2, 0xcac4b4, 0xc4b498, 0xf0e8d6], trims: [0xf2ecdc, 0xd8ccb0] }], [2100, { walls: [0xdcc4a8, 0xd0a894, 0xc0bcb2, 0xe4d8c0], trims: [0x3f7a80, 0xeee6d6, 0x8a4a42] }]],
  concrete: [[1945, { walls: [0xc4bca8, 0xb1aa9a, 0xcfc7b2], trims: [0xddd6c4, 0x4c5f58] }], [2100, { walls: [0xb4b0a6, 0x9b9a94, 0xc8c3b8, 0x8a8a86, 0xbfae98], trims: [0xd8d5cc, 0x5c6468, 0x3d4a52] }]],
  metal: [[1980, { walls: [0x7f9aa0, 0xa8b0b0, 0x5f7f86, 0xc4b48a], trims: [0xd8dad8, 0x3f4a50] }], [2100, { walls: [0x4a5258, 0x7d868a, 0x343a3f, 0x8c5a40, 0x5f7078], trims: [0x24282b, 0xc9cccc] }]],
  glass: [[1985, { walls: [0x4f6570, 0x3a4448, 0x6a5a48, 0x547068], trims: [0x9aa2a4, 0x2f3538] }], [2100, { walls: [0x9fb9c2, 0xa9c2be, 0xb4c0cc, 0x8fa9b4], trims: [0xe8ecea, 0xc9d2d4] }]],
  tile: [[1950, { walls: [0x2f5f5c, 0xd9cfae, 0x3a4f6e, 0xc9d6c2, 0x7a2f2c, 0xe5dcc4, 0x20282c], trims: [0xe8dfc6, 0xc79a4a, 0x2c3a40] }], [2100, { walls: [0xb9c9c8, 0xc98a4a, 0x6a8f96, 0xe2dccb], trims: [0x3a4246, 0xf0ece0] }]],
};
export const HY_MUTED = [0x2e4a3a, 0x5a1f1f, 0x23365e, 0x2c5e5a, 0x4a2c20, 0x33383c, 0x6a5a3a], HY_ACCENTS = [0x7a2620, 0x1f3a5f, 0x245240, 0xc4902e, 0x4a2a3f, 0x2a2d30, 0xb5532f, 0x2f6f78, 0x8a6a3a, 0xa83a3a], HY_ROOFS = [0x4d5052, 0x5e6062, 0x6b655c, 0x7a7872, 0x3f4346, 0x5a6a74, 0x7a4a40], HY_TILE_ROOFS = [0x9c5a40, 0x8a4a38, 0xa8694a];
