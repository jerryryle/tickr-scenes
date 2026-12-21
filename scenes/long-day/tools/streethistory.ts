// How a city's street fronts came to be built (historyOf): every block of houses, shops or offices gets
// buildings that follow from who platted its land, what its zoning allows, when it was first built up and
// what was pulled down and replaced since. Neighbours resemble each other because they share a tract, a
// zone and a period. They differ because each lot has its own builder, and a year in which it was last built on.
//
//   make streets ARGS=<city id>     (a city with a Town below; tools/streets.ts writes its contents file)
//
// In the order it works, for each block:
// 1. Its **tract**: the part of the city one landowner laid out, several blocks together. It sets how wide the lots
//    are, how far back the houses stand, which streets they face and roughly when they were first built.
// 2. The **zone** of each of its four fronts: what may stand there and how high. A hyShopping street's front is zoned for
//    shops, and the same block's side street for flats and workshops.
// 3. Its **lots**: the tract's width, give or take a surveyor's few inches, with bigger lots on the corners.
// 4. The **first buildings**: builders take the lots one, two or three at a time, seldom more, and a builder repeats a
//    design. A **matching row** is a whole front built at once by one builder.
// 5. The **rebuilding**: each boom since (Town.booms) replaces a few buildings, sometimes several lots at a time.
// 6. What **owners** have changed since: another floor, a new front, a paint colour of their own.
// All of it is drawn from the city's key, so a city's history is the same each time it is written.
import type { CityPlan } from "../src/cityplan.ts";
import type { CBlock } from "../src/citygraph.ts";
import type { Recipe } from "../src/contents.ts";
import { facilityAt } from "../src/facilities.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import type { Rand } from "../src/rng.ts";
import { BLOCK } from "../src/grid.ts";
import { frontPt } from "../src/shapes.ts";
import { frontRect } from "../src/citykit.ts";
import { BUILDING_TYPES } from "../src/streetbuild.ts";
import type { Building, Flank, Material } from "../src/streetbuild.ts";

export type HyZone = "houses" | "flats" | "shops" | "backstreet" | "downtown";
export interface HyBoom { from: number; to: number; zones: Partial<Record<HyZone, number>>; join: Partial<Record<HyZone, number>> }   // the share of a zone's lots it rebuilds, and how likely such a project takes the next lot too
export interface Town {
  founded: number; growth: number;            // the first streets' year, and the years each block further out took
  tract: number;                              // a tract's width, in blocks
  fire?: { at: [number, number]; r: number; year: number };   // a fire that cleared everything within r blocks of a point (in metres)
  booms: HyBoom[];
  rows: number;                               // the share of house fronts one builder put up as a matching row
}
export const TOWNS: Record<string, Town> = {
  "coastal-bayview": {
    founded: 1874, growth: 6.6, tract: 4.3,
    fire: { at: [-300, -300], r: 3.6, year: 1907 },
    booms: [
      { from: 1922, to: 1931, zones: { houses: 0.05, flats: 0.12, shops: 0.24, backstreet: 0.14, downtown: 0.34 }, join: { flats: 0.5, shops: 0.5, downtown: 0.755, backstreet: 0.4 } },
      { from: 1954, to: 1974, zones: { houses: 0.09, flats: 0.14, shops: 0.13, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.25, flats: 0.5, shops: 0.4, downtown: 0.75, backstreet: 0.5 } },
      { from: 1986, to: 2022, zones: { houses: 0.08, flats: 0.12, shops: 0.13, backstreet: 0.16, downtown: 0.36 }, join: { houses: 0.1, flats: 0.45, shops: 0.4, downtown: 0.75, backstreet: 0.45 } },
    ],
    rows: 0.03,
  },
};

// What each zone admits: its types with their weights (a type's own years, widths, depths and floors in
// BUILDING_TYPES narrow them), and its height limit in storeys by year.
const HY_MIX: Record<HyZone, Record<string, number>> = {
  houses: { italianate: 4, queenanne: 4, cottage: 1.8, edwardian: 4, marina: 6, stuccobox: 4, infill: 5, walkup: 0.5, condos: 0.3 },
  flats: { italianate: 4, queenanne: 2, edwardian: 6, walkup: 5, courtapts: 3, decoapts: 2, stuccobox: 4, slabapts: 2, infill: 3, condos: 4 },
  shops: { falsefront: 4, brickshop: 4.5, taxpayer: 6, bank: 1.2, cinema: 2, decoshop: 4, garageshop: 0.6, market: 2, midoffice: 3, mixednew: 4, walkup: 1.2 },
  backstreet: { falsefront: 1, edwardian: 3, walkup: 3, garageshop: 5, loft: 3, brickshop: 2, decoshop: 1, midoffice: 1.5, stuccobox: 2, slabapts: 0.7, infill: 2, condos: 2, mixednew: 1 },
  downtown: { brickshop: 2, bank: 1.5, loft: 1.5, officeblock: 7, setback: 4, decoapts: 1.5, midoffice: 0.5, slabtower: 5, slabapts: 1, postmodern: 4, glasstower: 7, mixednew: 0.3 },
};
// How each kind of house sits: the setback its period liked, as the least and most of its tract's own, and its usual storeys.
const HY_HOUSES: Record<string, { set: [number, number]; floors: number }> = {
  italianate: { set: [0.4, 1.3], floors: 2 }, queenanne: { set: [0.9, 2.4], floors: 2 }, cottage: { set: [2.2, 3.8], floors: 1 }, edwardian: { set: [0.4, 1], floors: 3 },
  marina: { set: [0.55, 1], floors: 2 }, stuccobox: { set: [0.4, 1], floors: 3 }, infill: { set: [0.4, 1], floors: 3 },
};
const HY_SHOP: Record<HyZone, number> = { houses: 0, flats: 0.12, shops: 1, backstreet: 0.35, downtown: 0.8 };   // the chance of a shop on the ground floor of a building that may have one
const HY_EMPTY: Record<HyZone, [string, number]> = { houses: ["yard", 0.02], flats: ["yard", 0.02], shops: ["yard", 0.015], backstreet: ["parkinglot", 0.02], downtown: ["parkinglot", 0.03] };
function hyHeight(zone: HyZone, year: number, core: number) {
  if (zone === "houses") return 3;
  if (zone === "flats") return year < 1955 ? 5 : year < 1978 ? 8 : 6;
  if (zone === "shops") return year < 1955 ? 4 : 5;
  if (zone === "backstreet") return 5;
  return Math.round(year < 1925 ? 5 + 6 * core : year < 1945 ? 8 + 15 * core : 7 + 20 * core);   // (`core`: 0 at the edge of downtown, 1 in its middle)
}

// Walls and trims by material and period. A tract favours a few of each (hyTract `paint`), as its painters and yards did.
type HyPaint = { walls: number[]; trims: number[] };
const HY_PAINTS: Record<Material, [number, HyPaint][]> = {   // (each until its year)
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
const HY_MUTED = [0x2e4a3a, 0x5a1f1f, 0x23365e, 0x2c5e5a, 0x4a2c20, 0x33383c, 0x6a5a3a], HY_ACCENTS = [0x7a2620, 0x1f3a5f, 0x245240, 0xc4902e, 0x4a2a3f, 0x2a2d30, 0xb5532f, 0x2f6f78, 0x8a6a3a, 0xa83a3a], HY_ROOFS = [0x4d5052, 0x5e6062, 0x6b655c, 0x7a7872, 0x3f4346, 0x5a6a74, 0x7a4a40], HY_TILE_ROOFS = [0x9c5a40, 0x8a4a38, 0xa8694a];

const hyCm = (v: number) => Math.round(v * 100) / 100, hyLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hyClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Whether two paints are so close that the houses would look painted alike.
const hyNear = (a: number, b: number) => b >= 0 && Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255)) < 90;
const hyTake = <T,>(r: Rand, a: readonly T[]) => a[Math.floor(r() * a.length)];

// A tract: its lots' width, its houses' setback and the gap between them, which streets its long rows face
// (0 the east-west ones, 1 the north-south), and its own taste in paint (`paint`, a seed).
interface HyTract { id: number; year: number; lot: number; setback: number; gap: number; face: 0 | 1; paint: number; depth: number }
function hyTract(plan: CityPlan, T: Town, B: CBlock): HyTract {
  const ux = B.cx / BLOCK / T.tract, uz = B.cz / BLOCK / T.tract, gx = Math.floor(ux), gz = Math.floor(uz), key = plan.seed;
  let best = Infinity, at: [number, number] = [0, 0], px = 0, pz = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i + 0.2 + 0.6 * hash2(gx + i, gz + j, key, 801), cz = gz + j + 0.2 + 0.6 * hash2(gx + i, gz + j, key, 802);
    const d = Math.max(Math.abs(cx - ux), Math.abs(cz - uz));   // (a tract is a rectangle of blocks, more or less)
    if (d < best) { best = d; at = [gx + i, gz + j]; px = cx * T.tract * BLOCK; pz = cz * T.tract * BLOCK; }
  }
  const h = (salt: number) => hash2(at[0], at[1], key, salt), far = hyFar(plan, px, pz);
  const year = Math.round(T.founded + T.growth * far + 10 * (h(803) - 0.5));
  // (The earliest tracts have narrow lots built up to the pavement. Later ones are wider, with front gardens.)
  const late = hyClamp((year - 1890) / 45, 0, 1), setback = h(804) < 0.35 - 0.2 * late ? 0.4 : hyCm(hyLerp(1.2, 3.6, late * 0.6 + 0.4 * h(805)));
  return { id: at[0] * 4096 + at[1], year, lot: hyLerp(5.9, 7.7, late * 0.55 + 0.45 * h(806)), setback, gap: h(807) < 0.18 + 0.3 * late ? hyCm(0.5 + 0.7 * h(808)) : 0, face: h(809) < 0.5 ? 0 : 1, paint: Math.floor(h(810) * 1e6), depth: hyLerp(10.5, 13, h(811)) };
}
// How far a point (metres) is from the nearest downtown core, in blocks.
function hyFar(plan: CityPlan, x: number, z: number) {
  let best = Infinity, d = 0;
  for (const B of plan.graph.blocks) { if (!B.inCity) continue; const q = Math.hypot(B.cx - x, B.cz - z); if (q < best) { best = q; d = plan.coreDistance(B.kx, B.kz); } }
  return d;
}

// How much of a hyShopping street each street is: the share of its blocks that are zoned for shops or offices.
const hyShopping = new WeakMap<CityPlan, Map<string, number>>();
function hyShopShare(plan: CityPlan, street: string) {
  let M = hyShopping.get(plan);
  if (!M) {
    const n = new Map<string, [number, number]>();
    for (const B of plan.graph.blocks) if (B.inCity && !B.water) for (const f of B.sides) {
      const d = plan.district(B.kx, B.kz), name = plan.graph.streets[f >> 1].name, c = n.get(name) ?? [0, 0];
      c[0] += d === "commercial" || d === "downtown" ? 1 : 0; c[1]++; n.set(name, c);
    }
    hyShopping.set(plan, M = new Map([...n].map(([k, [a, b]]) => [k, a / b])));
  }
  return M.get(street) ?? 0;
}

interface HyLot { a0: number; a1: number; year: number; run: number }   // `run`: whose project it is; the lots one builder built together share it
interface HyFront { side: number; zone: HyZone; lo: number; hi: number; ends: [Flank, Flank]; depth: number }

// The buildings of a block, and what else stands on it, as recipes (without their block's frame).
export function historyOf(plan: CityPlan, B: CBlock): Recipe[] {
  const T = TOWNS[plan.file!.id], tract = hyTract(plan, T, B), district = plan.district(B.kx, B.kz), fac = facilityAt(plan, B.kx, B.kz);
  const rnd = mulberry32(Math.floor(hash2(B.kx, B.kz, plan.seed, 820) * 2 ** 31)), core = plan.downtownHeight(B.kx, B.kz), far = plan.coreDistance(B.kx, B.kz);
  const burnt = T.fire && Math.hypot(B.cx - T.fire.at[0], B.cz - T.fire.at[1]) < T.fire.r * BLOCK ? T.fire.year : 0;
  const share = B.sides.map((f) => hyShopShare(plan, plan.graph.streets[f >> 1].name));
  // The two fronts that run the block's full length: on the busier streets where there are shops, else as the tract was platted.
  const pair: 0 | 1 = district === "residential" ? tract.face : share[0] + share[1] >= share[2] + share[3] ? 0 : 1;
  const main = pair === 0 ? [0, 1] : [2, 3], cross = pair === 0 ? [2, 3] : [0, 1];
  const zoneOf = (side: number): HyZone => {
    if (district === "downtown") return "downtown";
    if (district === "commercial") return main.includes(side) || far < 2 ? "shops" : "backstreet";
    return fac === "apartment" || far < 2.6 ? "flats" : "houses";
  };
  const out: Recipe[] = [], built: Building[] = []; let lastWall = -1;
  const rectOf = (b: Pick<Building, "side" | "a0" | "a1" | "n0" | "d">) => frontRect(b.side, b.a0, b.a1, 0, b.n0 + b.d);
  // A side's lots back on to the other's: a block of towers or shops may use its whole depth, and then
  // has no lots on its cross streets.
  const through = district === "downtown" ? rnd() < 0.75 : district === "commercial" ? rnd() < 0.3 : false;
  const fronts: HyFront[] = main.map((side) => ({ side, zone: zoneOf(side), lo: 9.4, hi: 50.6, ends: ["street", "street"], depth: through ? 20 : zoneOf(side) === "houses" || zoneOf(side) === "flats" ? tract.depth : 14.6 }));
  for (const f of fronts) built.push(...buildFront(f));
  if (!through) for (const side of cross) {
    // (Between the corner buildings, which face the main streets.)
    let lo = 9.4, hi = 50.6; const depth = district === "residential" ? Math.min(11.5, tract.depth) : 13, strip = 17;
    for (const b of built) {
      const r = rectOf(b), [x0, z0] = frontPt(side, 9, 0), ax = side < 2, along = (x: number, z: number) => 9 + Math.abs(ax ? x - x0 : z - z0);
      const [ix, iz] = frontPt(side, 9, strip), n0 = ax ? Math.min(z0, iz) : Math.min(x0, ix), n1 = ax ? Math.max(z0, iz) : Math.max(x0, ix);
      if (ax ? r.z1 <= n0 || r.z0 >= n1 : r.x1 <= n0 || r.x0 >= n1) continue;
      const p = [along(r.x0, r.z0), along(r.x1, r.z1)].sort((a, b2) => a - b2);
      if (p[0] + p[1] < 60) lo = Math.max(lo, p[1] + 1); else hi = Math.min(hi, p[0] - 1);
    }
    built.push(...(hi - lo > 5 ? buildFront({ side, zone: zoneOf(side), lo, hi, ends: ["gap", "gap"], depth }) : []));
  }
  for (const b of built) out.push({ k: "bldg", ...b });
  // Where each front's door for a delivery is: the one nearest the back of a truck at the kerb.
  for (let side = 0; side < 4; side++) {
    const b = built.filter((q) => q.side === side && q.type !== "yard" && q.type !== "parkinglot").sort((p, q) => Math.abs(p.door - 25) - Math.abs(q.door - 25))[0];
    if (b) out.push({ k: "doorSpot", side, a: b.door, n: b.n0 });
  }
  const paved = district !== "residential";
  out.unshift({ k: "asphalt" }, { k: "paving", rect: [18, 18, 60, 60], c: paved ? "pavers" : "grass" });
  yardOf();
  return out;

  // A front's lots from its first platting to today, and a building on each.
  function buildFront(F: HyFront): Building[] {
    const { zone } = F, houses = zone === "houses" || zone === "flats", len = F.hi - F.lo;
    const row = zone === "houses" && F.ends[0] === "street" && rnd() < T.rows / 0.6;
    // Its lots: as many of the tract's width as fit, the corners' a little wider, each a surveyor's few inches out.
    const width = houses ? tract.lot : zone === "downtown" ? hyLerp(10, 15, hash2(tract.id, 1, plan.seed, 830)) : hyLerp(6.6, 9, hash2(tract.id, 2, plan.seed, 831));
    const n = Math.max(1, Math.min(Math.round(len / width), Math.floor(len / 6.4))), w = Array.from({ length: n }, (_, i) => (row ? 1 : 1 + 0.16 * (rnd() - 0.5)) * (!row && F.ends[i === 0 ? 0 : 1] === "street" && (i === 0 || i === n - 1) ? 1.18 : 1)), sum = w.reduce((a, b) => a + b, 0);
    let lots: HyLot[] = [], a = F.lo, run = 0;
    for (const k of w) { const a1 = a + k / sum * len; lots.push({ a0: a, a1, year: 0, run: 0 }); a = a1; }
    // The first buildings, a builder at a time. Shops and offices were always built one by one.
    const start = Math.max(tract.year, burnt) + (houses ? 0 : 4);
    for (let i = 0; i < lots.length;) {
      const r = rnd(), many = row ? lots.length : houses ? (r < 0.8 ? 1 : r < 0.94 ? 2 : r < 0.985 ? 3 : 4) : r < 0.93 ? 1 : 2;
      const year = Math.round(start + (row ? 6 : (houses ? 14 : 30) * rnd() * rnd() + (rnd() < 0.1 ? 10 + 25 * rnd() : 0)));   // (a few lots stand empty for years)
      run++;
      // (Once the streetcars came, a builder of flats or shops might take two lots for one bigger building.)
      if (zone !== "houses" && year > 1904 && i + 1 < lots.length && rnd() < (zone === "flats" ? 0.4 : 0.2)) lots.splice(i, 2, { ...lots[i], a1: lots[i + 1].a1 });
      for (let k = 0; k < many && i < lots.length; k++, i++) { lots[i].year = year; lots[i].run = run; }
    }
    // Each boom since, a project at a time.
    for (const boom of T.booms) for (let i = 0; i < lots.length; i++) {
      const p = (boom.zones[zone] ?? 0) * (row ? 0.25 : 1);
      if (rnd() >= p || lots[i].year > boom.from - 12) continue;
      const year = Math.round(hyLerp(boom.from, boom.to, rnd()));
      while (i + 1 < lots.length && lots[i + 1].year < boom.from - 12 && rnd() < (boom.join[zone] ?? 0) && lots[i + 1].a1 - lots[i].a0 < (zone === "downtown" ? 42 : 28)) lots.splice(i, 2, { ...lots[i], a1: lots[i + 1].a1 });
      lots[i] = { ...lots[i], year, run: ++run };
    }
    // What was built.
    const made: Building[] = [], designs = new Map<number, { b: Building; gap: number }>();
    lots.forEach((L, i) => {
      const first = i === 0, last = i === lots.length - 1, corner = (first && F.ends[0] === "street") || (last && F.ends[1] === "street"), [vacant, odds] = HY_EMPTY[zone];
      const like = designs.get(L.run);
      const b = rnd() < odds && !corner && !row ? emptyLot(F, L, vacant) : like ? repeat(F, L, like.b, like.gap, row, corner) : building(F, L, corner);
      if (!like) designs.set(L.run, { b, gap: Math.max(0, hyCm(b.a0 - L.a0)) });
      b.flank = [first ? F.ends[0] : "party", last ? F.ends[1] : "party"];
      made.push(b);
    });
    // (A detached house has its side path on both sides, and an empty lot leaves its neighbours' side walls clear.)
    for (let i = 0; i < made.length; i++) {
      const open = (j: number) => !made[j] || made[j].type === "yard" || made[j].type === "parkinglot" || made[j].type === "cottage" || made[j].a0 - made[i].a1 > 0.02 || made[i].a0 - made[j].a1 > 0.02 && j < i;
      if (i > 0 && open(i - 1)) made[i].flank[0] = "gap";
      if (i < made.length - 1 && open(i + 1)) made[i].flank[1] = "gap";
    }
    return made;
  }

  function emptyLot(F: HyFront, L: HyLot, type: string): Building {
    const K = BUILDING_TYPES[type] ? type : "yard";
    return { side: F.side, a0: hyCm(L.a0), a1: hyCm(L.a1), n0: 0.4, d: hyCm(F.depth - 1), type: K, year: 1990, floors: 0, model: Math.floor(rnd() * 1000), mat: BUILDING_TYPES[K].mats[0], wall: 0x8a7a66, trim: 0xb9b09c, accent: hyTake(rnd, HY_ACCENTS), roof: HY_ROOFS[0], door: hyCm((L.a0 + L.a1) / 2), flank: ["party", "party"], shop: 0, done: [] };
  }

  // A new building on a lot: a type its zone admits that was being built that year on a lot of that size.
  function building(F: HyFront, L: HyLot, corner: boolean): Building {
    const zone = F.zone, w = L.a1 - L.a0, mix = HY_MIX[zone], limit = hyHeight(zone, L.year, core);
    const setbackMax = F.depth + (zone === "houses" || zone === "flats" ? tract.setback : 0.4);
    let list: [string, number][] = [];
    for (let slack = 0; !list.length && slack < 60; slack += 6) for (const [type, weight] of Object.entries(mix)) {
      const K = BUILDING_TYPES[type];
      if (!K || (corner && K.corner === "never") || (!corner && K.corner === "only")) continue;
      if (L.year < K.years[0] - slack || L.year > K.years[1] + slack || w < K.width[0] - 0.3 - slack / 20 || w > K.width[1] + 0.6 + slack / 6 || K.depth[0] > setbackMax - 0.4 + slack / 10 + (type === "cinema" || type === "market" ? 4 : 0) || K.floors[0] > limit + slack / 20) continue;
      // (A picture house or a bank stands once in a while on a street, not twice on a block.)
      if ((type === "cinema" || type === "bank" || type === "market") && built.some((q) => q.type === type)) continue;
      const fit = hyFacType(fac) === type && Math.abs((L.a0 + L.a1) / 2 - 25) < 9 ? 12 : 1;
      list.push([type, weight * fit]);
    }
    if (!list.length) list = [[Object.keys(mix).find((t) => BUILDING_TYPES[t]) ?? Object.keys(BUILDING_TYPES)[0], 1]];
    let r = rnd() * list.reduce((s, l) => s + l[1], 0), type = list[0][0];
    for (const [t, k] of list) { r -= k; type = t; if (r <= 0) break; }
    const K = BUILDING_TYPES[type], year = hyClamp(L.year, K.years[0], K.years[1]);
    const top = Math.max(K.floors[0], Math.min(K.floors[1], limit)), floors = HY_HOUSES[type] && rnd() < 0.72 ? hyClamp(HY_HOUSES[type].floors, K.floors[0], top) : Math.round(hyLerp(K.floors[0], top, zone === "downtown" ? 0.35 + 0.65 * rnd() : zone === "flats" || corner ? 0.3 + 0.7 * rnd() : rnd()));
    const H = HY_HOUSES[type], slim = hyClamp(Math.min(floors, Math.round(w * 1.05)), K.floors[0], 99), tractSet = zone === "houses" || zone === "flats" ? tract.setback : 0.4;
    const n0 = hyCm(H ? hyClamp(tractSet, ...H.set) : type === "cinema" ? 0.55 : type === "market" && !corner && rnd() < 0.4 ? 1.5 : corner ? 0.4 : Math.min(tractSet, 1));
    const d = hyCm(hyClamp(F.depth * (corner ? 1 : 0.86 + 0.14 * rnd()), K.depth[0], Math.max(K.depth[0], Math.min(K.depth[1], F.depth + tract.setback * 0.3))));
    // (A detached house, and a gap for its side path.)
    const gap = !corner && (type === "cottage" ? 0.6 : year < 1950 && (zone === "houses") ? tract.gap / 2 : 0), wide = w - 2 * (gap || 0) >= K.width[0] ? gap || 0 : 0;
    const a0 = hyCm(L.a0 + wide), a1 = hyCm(L.a1 - wide), model = Math.floor(rnd() * 1000), mat = matOf(K.mats, year, zone), shop = K.shop === "always" || (K.shop === "may" && rnd() < HY_SHOP[zone]) ? 1 + Math.floor(rnd() * 1000) : 0;
    const b: Building = { side: F.side, a0, a1, n0, d, type, year, floors: slim, model, mat, ...coloursOf(mat, year, zone), door: 0, flank: ["party", "party"], shop, done: changesTo(K.done ?? [], year, zone) };
    b.door = doorOf(b);
    return b;
  }
  // The next building of a builder's run: the same design, on its own lot, in its owner's colours, and with its owner's changes.
  function repeat(F: HyFront, L: HyLot, like: Building, gap: number, row: boolean, corner: boolean): Building {
    if (like.type === "yard" || like.type === "parkinglot") return building(F, L, corner);
    const own = rnd() < (row ? 0.18 : 0.92), K = BUILDING_TYPES[like.type];
    const b: Building = { ...like, a0: hyCm(L.a0 + gap), a1: hyCm(L.a1 - gap), ...(own ? coloursOf(like.mat, like.year, F.zone) : {}), flank: ["party", "party"], shop: like.shop ? 1 + Math.floor(rnd() * 1000) : 0, done: rnd() < 0.7 ? [] : changesTo(K.done ?? [], like.year, F.zone) };
    if (corner && F.ends[0] === "street") b.d = Math.max(b.d, like.d);
    b.door = doorOf(b);
    return b;
  }

  // Where a building's front door is: at the third its design puts it, so a matching row's all match.
  function doorOf(b: Building) {
    const w = b.a1 - b.a0, k = hash2(b.model, 3, 7, 840), at = b.shop ? [0.5, 0.28, 0.72][Math.floor(k * 3)] : !HY_HOUSES[b.type] && (b.floors > 3 || w > 11) ? [0.5, 0.5, 0.36, 0.64][Math.floor(k * 4)] : k < 0.5 ? 1.2 / w : 1 - 1.2 / w;
    return hyCm(hyClamp(b.a0 + w * at, b.a0 + (HY_HOUSES[b.type] ? 1.2 : 1.4), b.a1 - (HY_HOUSES[b.type] ? 1.2 : 1.4)));
  }
  function matOf(admits: Material[], year: number, zone: HyZone): Material {
    const mats = admits.includes("shingle") ? [...admits.filter((m) => m !== "shingle"), ...admits.filter((m) => m !== "shingle"), ...admits] : admits;   // (painted board is commoner than shingles)
    // (After a fire the code asked for masonry in the shops and offices.)
    const ok = burnt && year >= burnt && zone !== "houses" && zone !== "flats" && mats.some((m) => m !== "wood" && m !== "shingle") ? mats.filter((m) => m !== "wood" && m !== "shingle") : mats;
    return rnd() < 0.55 ? ok[Math.floor(hash2(tract.id, ok.length, plan.seed, 841) * ok.length)] : hyTake(rnd, ok);   // (the tract's yard supplied most of them)
  }
  function coloursOf(mat: Material, year: number, zone: HyZone) {
    const P = HY_PAINTS[mat].find(([until]) => year < until)![1], fav = (list: number[], salt: number) => {
      // (Half the time one of the tract's own few.)
      if (rnd() < 0.5) return list[Math.floor(hash2(tract.paint, Math.floor(rnd() * 3), 5, salt + Math.floor(year / 25)) * list.length)];
      return hyTake(rnd, list);
    };
    let wall = fav(P.walls, 850);
    for (let k = 0; k < 8 && hyNear(wall, lastWall); k++) wall = hyTake(rnd, P.walls);   // (nobody paints a house like next door's, but in a matching row)
    lastWall = wall;
    const tiled = mat === "stucco" && year < 1945;
    return { wall, trim: fav(P.trims, 860), accent: hyTake(rnd, zone === "shops" || zone === "backstreet" || rnd() < 0.15 ? HY_ACCENTS : HY_MUTED), roof: tiled ? hyTake(rnd, HY_TILE_ROOFS) : hyTake(rnd, HY_ROOFS) };
  }
  // What its owners have done to it since: the older it is, the likelier.
  function changesTo(can: string[], year: number, zone: HyZone) {
    const age = 2024 - year, odds: Record<string, number> = { storey: 0.0009, reface: zone === "shops" ? 0.0017 : 0.0009, garage: 0.0016, awning: 0.0024, bricked: 0.0008, solar: 0.0009, deck: 0.0007 }, done: string[] = [];
    for (const c of can) if (!(c === "bricked" && done.includes("reface")) && done.length < 2 && age > 20 && rnd() < (odds[c] ?? 0) * Math.min(age, 110)) done.push(c);
    return done;
  }

  // The middle of the block, where it is left open: back gardens with their trees and a shed, or a car park behind the shops.
  function yardOf() {
    const free = { x0: 18, z0: 18, x1: 60, z1: 60 };
    for (const b of built) {
      const r = frontRect(b.side, b.a0, b.a1, 0, b.n0 + b.d);
      if (b.side === 0) free.z0 = Math.max(free.z0, r.z1); else if (b.side === 1) free.z1 = Math.min(free.z1, r.z0); else if (b.side === 2) free.x0 = Math.max(free.x0, r.x1); else free.x1 = Math.min(free.x1, r.x0);
    }
    const x0 = free.x0 + 1, z0 = free.z0 + 1, x1 = free.x1 - 1, z1 = free.z1 - 1;
    if (x1 - x0 < 3 || z1 - z0 < 3) return;
    if (district === "residential") {
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) out.push({ k: "tree", x: hyCm(hyLerp(x0 + 1, x1 - 1, rnd())), z: hyCm(hyLerp(z0 + 1, z1 - 1, rnd())), h: hyCm(hyLerp(5, 8, rnd())), r: hyCm(hyLerp(1.4, 2.1, rnd())), kind: 0, g: Math.floor(rnd() * 3) });
      if (rnd() < 0.4) out.push({ k: "shed", wall: hyTake(rnd, HY_PAINTS.shingle[0][1].walls), x: hyCm((x0 + x1) / 2), z: hyCm((z0 + z1) / 2) });
    } else if (x1 - x0 > 9 && z1 - z0 > 9) {
      const cars: (number[] | 0)[] = Array.from({ length: 4 }, () => rnd() < 0.6 ? [rnd() < 0.5 ? -2 : 2, Math.round(rnd() * 1e6) / 1e6] : 0);
      out.push({ k: "parkingLot", rect: [hyCm(x0), hyCm(z0), hyCm(x1), hyCm(z1)], cars });
    }
  }
}
// The type a facility's trade would have taken, by the lot its deliveries come to.
function hyFacType(f: string): string {
  return ({ theater: "cinema", concertHall: "cinema", autoShop: "garageshop", dealership: "garageshop", grocery: "market", bigBox: "market", electronicsStore: "decoshop", hotel: "officeblock", gym: "loft", hardware: "brickshop", bar: "brickshop", cornerStore: "falsefront", arcade: "taxpayer", laundromat: "taxpayer" } as Record<string, string>)[f] ?? "";
}
