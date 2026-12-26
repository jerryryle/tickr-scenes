// Inkwell's zones, laws and booms for tools/streethistory.ts, as docs/histories/inkwell.md gives them.
import { hash2 } from "../src/rng.ts";
import type { HyZone, Town } from "./streettowns.ts";

// The three filled trenches, and the Block Yard: the blocks along Diagonal Street in the north-west.
const INK_SEAMS = ["Diagonal St", "Shaft Ave", "Union Circle", "Shepherd Ave"];
const inkYard = (x: number, z: number) => x > -360 && x < -100 && z > -665 && z < -395 && Math.abs(x - z - 297) < 62;
// What replaced the few houses of the Block Yard that were pulled down.
const inkLater = (home: boolean, year: number) => (year < 1893 ? (home ? "penterrace" : "nibarcade") : year < 1931 ? (home ? "attichouse" : "slumberstudio") : home ? "clearhouse" : "outlineshop");

export const INKWELL_TOWN: Town = {
  entries: true, founded: 1861, growth: 2.2, tract: 3, lots: [6, 8.2], least: 5.8, rows: 0, lone: 0.78, wide: true,
  plots: { shops: [6.2, 10], backstreet: [16, 28], downtown: [12, 19] }, widest: 30, slim: 0.8, flats: 1.6,
  // (The North Light Rule of 1866 holds a street's southern side, whose fronts look north, one storey lower. A works' light comes in through its roof.)
  high: (zone, year, core, north) => {
    const low = north && year > 1866 && zone !== "backstreet" ? 1 : 0;
    if (zone === "houses") return (year < 1861 ? 2 : year < 1931 ? 3 : 2) - low;
    if (zone === "flats") return (year < 1861 ? 3 : 5) - low;
    if (zone === "shops") return (year < 1861 ? 2 : 3) - low;
    if (zone === "backstreet") return year < 1861 ? 2 : 3;
    return year < 1861 ? 3 : Math.round(4 + 5 * Math.min(1, core * 1.3)) - low;
  },
  // (From 1931 a house is built on two old lots, since the Margin Rule wants blank ground round it.)
  booms: [
    { from: 1861, to: 1886, zones: { houses: 0.34, flats: 0.3, shops: 0.34, backstreet: 0.36, downtown: 0.34 }, join: { shops: 0.1, downtown: 0.2 } },
    { from: 1893, to: 1927, zones: { houses: 0.24, flats: 0.36, shops: 0.32, backstreet: 0.26, downtown: 0.46 }, join: { houses: 0.1, flats: 0.9, shops: 0.2, downtown: 0.3 } },
    { from: 1946, to: 1970, zones: { houses: 0.28, flats: 0.26, shops: 0.22, backstreet: 0.16, downtown: 0.18 }, join: { houses: 0.95, flats: 0.95, shops: 0.35, downtown: 0.3 } },
    { from: 1978, to: 2023, zones: { houses: 0.16, flats: 0.22, shops: 0.2, backstreet: 0.18, downtown: 0.24 }, join: { houses: 0.9, flats: 0.95, shops: 0.5, downtown: 0.4 } },
  ],
  mix: {
    houses: { penterrace: 5, gablecottage: 5, attichouse: 1.4, slumberstudio: 0.8, clearhouse: 5, cutawayhouse: 4 },
    flats: { penterrace: 4, attichouse: 0.6, pageflats: 5, clearflats: 5, guidelineloft: 3, unfinishedblock: 1.5 },
    shops: { nibarcade: 5, attichouse: 0.6, slumberstudio: 1.6, outlineshop: 5, guidelineloft: 3 },
    backstreet: { penworks: 5, guidelineloft: 3 },
    downtown: { nibarcade: 4, curlhotel: 3, gazetteblock: 2.4, pageflats: 1.4, clearflats: 4, guidelineloft: 3, unfinishedblock: 3 },
  },
  empty: { houses: ["open", 0], flats: ["open", 0], shops: ["open", 0], backstreet: ["open", 0], downtown: ["open", 0] },
  trades: { skHotel: "curlhotel", skGazette: "gazetteblock", skStudios: "slumberstudio", skFlats: "pageflats" },
  whole: { skSchool: "sheetschool" },
  keep: ["warehouse", "dock"],   // (The yards of the truck hire and the printing works stay.)
  zone: (district, fac): HyZone | undefined => (district === "industrial" ? "backstreet" : district === "commercial" ? "shops" : fac === "skFlats" ? "flats" : undefined),
  // The Seam Rule of 1861: nothing within 2 m of a filled trench. The Block Yard breaks it.
  seam: (street, x, z) => (INK_SEAMS.includes(street) && !inkYard(x, z) ? 2.2 : 0),
  // The Margin Rule of 1931: blank ground round every new building outside downtown. No cabin is wider than a cabin was.
  margin: (zone, year, type, w) => (type === "seamcabin" ? Math.max(0.5, (w - 6.6) / 2) : year >= 1931 && zone !== "downtown" ? (zone === "shops" ? 0.6 : 1.1) : type === "gablecottage" ? 0.4 : 0),
  // The cabins stand in ones and twos beside the seams.
  only: (street, x, z, zone, year) => (inkYard(x, z) && year > 1860 ? inkLater(zone === "houses" || zone === "flats", year)
    : INK_SEAMS.includes(street) && !inkYard(x, z) && zone !== "downtown" && zone !== "backstreet" && hash2(Math.floor(x / 14), Math.floor(z / 14), 1789, 7) < 0.2 ? "seamcabin" : undefined),
  quarter: { at: inkYard, mix: { blockhouse: 1, blockshop: 3 }, homes: { blockhouse: 1 }, part: { shops: 1, houses: 1 }, first: 1826, plots: [5.8, 8.4], high: () => 3, spare: 0.1 },
};
// The types that stand once at most on a block: the town's loud ones.
export const INKWELL_ONCE = ["curlhotel", "gazetteblock", "sheetschool", "unfinishedblock"];
// Its houses' front gardens and their commonest heights (streettowns.ts HY_HOUSES).
export const INKWELL_HOUSES: Record<string, { set: [number, number]; floors: number }> = {
  seamcabin: { set: [1.6, 2.6], floors: 1 }, penterrace: { set: [0.5, 0.9], floors: 3 }, gablecottage: { set: [2.4, 3.2], floors: 2 }, attichouse: { set: [0.4, 1], floors: 3 },
  clearhouse: { set: [2.6, 3.8], floors: 1 }, cutawayhouse: { set: [1.6, 2.6], floors: 2 },
};
