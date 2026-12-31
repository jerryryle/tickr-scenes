// Lays out Otherwise from its history (docs/histories/otherwise.md): its quarters and their streets, the marvel streets and the carriers'
// roads between them, its gates, and each block's district, trade and buildings. It writes the town's city file and its contents file. Run
//   make otherwisetown
// and then clearsigns, clearstops, with and without DOORS=1, and tractorturns (docs/long-day-cities.md, "Otherwise, the surreal town").
//
// The town is laid out on the grid of citylimits.ts, 24 blocks by 24, whose lines are numbered here from 0 to 24 from the west and from the
// north. A cell is numbered as the lines to its west and north are. There are five quarters, each a rectangle of whole blocks:
//
//          0        6   10  12  14   18      24
//      0   +------------------+.......+------+
//          |  Near Rows       |-------| Far  |        The Near, the Far and the Low Rows, the Returns and the Slackworks have the
//      6   +------------------+-------| Rows |        plain between them. A line of dots is a carriers' road, and every other
//     10    |  |  |  |  +---------+---|      |        line over the plain is a marvel street, each one way.
//     12   +--------+---| Returns |---+------+
//     14   | Slack- |---+---------+..   | |  :
//     18   | works  |-----  +---|---:--------+
//     24   +--------+.......+----------------+  Low Rows
import { signalPoles, stopSignPosts } from "../src/signals.ts";
import "../src/city.ts";
import type { CityFile, CityFileBlock, CityFileGate, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { CITY_LO } from "../src/citylimits.ts";
import { CityPlan } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { BLOCK, STREET } from "../src/grid.ts";
import { frontPt } from "../src/shapes.ts";
import { MARVEL_IDS } from "../src/city-surreal/marvels.ts";
import type { MarvelId } from "../src/city-surreal/marvels.ts";
import { FIELDS, recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { otherwiseApart, otherwiseInStreet, otherwiseKinds, otherwiseLots, OTHERWISE_TYPES, type OtherwiseOdd } from "./otherwiselots.ts";
import { fileDoorsOf, cityContentsOf, cityFileOfPlan, cityFileText, cityPath, cityProblems, contentsFileText, contentsPath, contentsRowsOf } from "./cityfiles.ts";

const OT_ID = "surreal-otherwise", OT_NAME = "Otherwise", OT_KEY = 1839, OT_CELLS = 24, OT_GATE_RUN = 60;   // (a gate street runs OT_GATE_RUN metres out of the town)
type OtLetter = "A" | "B" | "C" | "D" | "S";
// A quarter: the lines round it, its trades with the weight of each, and its streets' names, the ones that run north and south first, from the west,
// and then the ones that run east and west, from the north. The three quarters of the Rows share most of their names, since each has a judgment that it is the original.
interface OtQuarter { name: string; x0: number; x1: number; z0: number; z1: number; trades: Partial<Record<District, [FacilityId, number][]>>; streets: string[] }
const OT_QUARTERS: Record<OtLetter, OtQuarter> = {
  A: { name: "the Near Rows", x0: 0, x1: 12, z0: 0, z1: 6,
    trades: { residential: [["owNearHouse", 4], ["owNearFlats", 1]], commercial: [["owBaker", 2], ["owHatter", 2], ["owGlazier", 2], ["owTeaRoom", 1]], park: [["owCrease", 1]] },
    streets: ["Party Wall Street", "Quiet Enjoyment Street", "Tiddy Street", "Settled Street", "Mutch Street", "Good Morning Street",
      "Reasonable Street", "Washstand Street", "Thumb Street", "Next Friend Street", "Alleged Street", "Pattern Street", "Without Prejudice Street",
      "Gale Street", "Ordinary Street", "Plaintiff Street", "Witness Street", "Doorstep Street", "Cake Street", "Next Door Street"] },
  B: { name: "the Far Rows", x0: 18, x1: 24, z0: 0, z1: 12,
    trades: { residential: [["owFarHouse", 4], ["owFarFlats", 1]], commercial: [["owIronmonger", 2], ["owGrocer", 2], ["owFramer", 2], ["owTeaRoom", 1]], park: [["owCrease", 1]] },
    streets: ["Easel Street", "Reasonable Street", "Washstand Street", "Thumb Street", "Next Friend Street", "Alleged Street", "Pattern Street",
      "Without Prejudice Street", "Gale Street", "Plaintiff Street", "Witness Street", "Doorstep Street", "Cake Street", "Next Door Street",
      "Party Wall Street", "Quiet Enjoyment Street", "Tiddy Street", "Settled Street", "Mutch Street", "Good Morning Street"] },
  C: { name: "the Returns", x0: 10, x1: 14, z0: 10, z1: 14,
    trades: { downtown: [["owInsurer", 2.5], ["owStairOffice", 1.5], ["owRates", 1.5], ["owSurvey", 1.5], ["owAwards", 1], ["owHotel", 2]], park: [["owCrease", 1]] },
    streets: ["Return Street", "Appeal Street", "Court Above Street", "Counsel Street", "Dissent Street",
      "Precedent Street", "Contempt Street", "Ground Floor Street", "Counterclaim Street", "Award Street"] },
  D: { name: "the Low Rows", x0: 12, x1: 24, z0: 18, z1: 24,
    trades: { residential: [["owLowHouse", 4], ["owLowFlats", 1]], commercial: [["owClockmender", 2], ["owUmbrellas", 2], ["owKeyCutter", 2], ["owTeaRoom", 1]], park: [["owCrease", 1]] },
    streets: ["Without Prejudice Street", "Gale Street", "Plaintiff Street", "Witness Street", "Doorstep Street", "Cake Street", "Next Door Street",
      "Party Wall Street", "Quiet Enjoyment Street", "Tiddy Street", "Settled Street", "Mutch Street", "Good Morning Street", "Reasonable Street",
      "Washstand Street", "Far End Street", "Thumb Street", "Next Friend Street", "Alleged Street", "Pattern Street"] },
  S: { name: "the Slackworks", x0: 0, x1: 6, z0: 12, z1: 24,
    trades: { industrial: [["owGasworks", 2], ["owClothHall", 2], ["owLoafWorks", 2], ["owPropMaker", 2], ["owClockYard", 2]], park: [["owCrease", 1]] },
    streets: ["Noon Street", "Crutch Street", "Adjourned Street", "Pending Street", "Support Street", "Struck Out Street", "Instalment Street",
      "Unset Street", "Residue Street", "Sine Die Street", "Leave to Appeal Street", "Interim Street", "Overtime Street", "Egg Street",
      "Bobbin Street", "Third Clause Street", "Arrears Street", "Half Past Noon Street", "Loaf Street", "Leaning Street"] },
};
// The marvel streets, each driven from its first end to its second, [line from the west, line from the north]. Each carries on a line of the
// quarters at both its ends, so that the truck comes to it and leaves it straight. The plain is crossed twice.
interface OtMarvel { id: MarvelId; from: [number, number]; to: [number, number]; name: string }
const OT_MARVELS: OtMarvel[] = [
  { id: "arch", from: [12, 3], to: [18, 3], name: "Stook Street" }, { id: "short", from: [18, 5], to: [12, 5], name: "Tranter Street" },
  { id: "rolling", from: [21, 12], to: [21, 18], name: "Exhibit Street" }, { id: "sides", from: [19, 18], to: [19, 12], name: "Marchbanks Circus" },
  { id: "sun", from: [12, 21], to: [6, 21], name: "Six O'Clock Road" }, { id: "shade", from: [6, 19], to: [12, 19], name: "Shadow Street" },
  { id: "plain", from: [0, 12], to: [0, 6], name: "Distance Road" }, { id: "bridge", from: [6, 6], to: [6, 12], name: "Viaduct Road" },
  { id: "upright", from: [4, 12], to: [4, 6], name: "Level Street" }, { id: "plain", from: [2, 6], to: [2, 12], name: "Further Distance Road" },
  { id: "pieces", from: [12, 6], to: [12, 10], name: "Dray Street" }, { id: "longer", from: [10, 10], to: [10, 6], name: "Hobday Street" },
  { id: "turning", from: [18, 10], to: [14, 10], name: "Pargeter Gardens" }, { id: "hands", from: [14, 12], to: [18, 12], name: "Ormerod Street" },
  { id: "sizes", from: [12, 14], to: [12, 18], name: "Penhallow Square" }, { id: "lying", from: [14, 18], to: [14, 14], name: "Crane Street" },
  { id: "hidden", from: [6, 12], to: [10, 12], name: "Balance Street" }, { id: "wall", from: [10, 14], to: [6, 14], name: "Loveday Street" },
];
// The carriers' roads: plain two-way roads round the outside, which only a tractor-trailer and the traffic take (cityfile.ts StreetTag "service").
const OT_SERVICE: { pts: [number, number][]; name: string }[] = [
  { pts: [[12, 0], [18, 0]], name: "North Carriers' Road" }, { pts: [[24, 12], [24, 18]], name: "East Carriers' Road" },
  { pts: [[12, 24], [6, 24]], name: "South Carriers' Road" }, { pts: [[14, 13], [17, 13], [17, 18]], name: "Returns Carriers' Road" },
];
// The gates, the way in first: each at a junction on the town's edge, and the way out (cityfile.ts CityFileGate dir).
const OT_GATES: { at: [number, number]; dir: 0 | 1 | 2 | 3; name: string }[] = [
  { at: [24, 9], dir: 0, name: "Desert Road" }, { at: [24, 3], dir: 0, name: "Vista Road" }, { at: [24, 21], dir: 0, name: "Coast Road" }, { at: [5, 0], dir: 1, name: "Raven Road" }, { at: [0, 3], dir: 2, name: "Ferry Road" },
];
// Each trade there are only a few of, on the block at each cell given.
const OT_PLACED: [FacilityId, District, [number, number][]][] = [
  ["owAfternoons", "industrial", [[3, 17]]],
  ["owRyderDepot", "industrial", [[1, 13], [4, 20], [1, 22]]], ["owRyderDepot", "commercial", [[10, 1], [22, 7], [16, 22]]],
  ["owClockGarden", "park", [[7, 3]]],
];
// The parks are where the drawing was folded: the cells that its two creases cross, as many as there is room for.
const OT_CREASES: [number, number][] = [[2, 4], [19, 2], [22, 10], [20, 6], [14, 20], [18, 22], [21, 19], [1, 19]];
const OT_GATEWAYS: [number, number][] = [[11, 10], [11, 13]];   // (the blocks of the Returns with the lodge of a gateway, which spans the street east of it)
const OT_SHOP_NEAR = 0.62, OT_SHOP_ELSEWHERE = 0.1, OT_STOP_SIGNS = 0.6;   // (the share of blocks in the Rows with shops, beside a marvel street's or a gate's line and elsewhere, and of their quiet junctions with stop signs)

const OT_TREE = 4;   // m: how near a street tree is to a front that it stands before
const cm = (v: number) => Math.round(v * 100) / 100;
// How far along a park's side a notice board stands, `nz` m into its block, clear of the path across the middle.
const NOTICE_AT = [...Array(14).keys()].flatMap((n) => [22 + n, 43 + n]);
const noticeAt = (trees: { x: number; z: number }[], nz: number) => {
  const room = (x: number) => Math.min(...trees.map((t) => Math.hypot(Math.max(0, Math.abs(t.x - x) - 1.72), t.z - nz)));
  return NOTICE_AT.reduce((a, b) => (room(b) > room(a) ? b : a));
};
const otLine = (i: number) => (i + CITY_LO) * BLOCK + STREET / 2, otKey = (x: number, z: number) => `${x},${z}`;

(function otherwiseTown() {
  const fs = (globalThis as any).process.getBuiltinModule("node:fs"), letters = Object.keys(OT_QUARTERS) as OtLetter[];
  const nodes: CityFileNode[] = [], nodeAt = new Map<string, number>(), streets: CityFileStreet[] = [];
  const node = (x: number, z: number) => {
    let id = nodeAt.get(otKey(x, z));
    if (id === undefined) { id = nodes.length; nodeAt.set(otKey(x, z), id); nodes.push({ id, x: otLine(x), z: otLine(z), k: [x + CITY_LO, z + CITY_LO] }); }
    return id;
  };
  const add = (a: number, b: number, name: string, more: Partial<CityFileStreet> = {}) => { streets.push({ id: streets.length, a, b, name, ...more }); return streets.length - 1; };
  // (Which grid steps have a street along them, for finding the open land: "x,z,h" from (x, z) east, "x,z,v" from it south.)
  const walls = new Set<string>();
  const wall = (x0: number, z0: number, x1: number, z1: number) => {
    for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) walls.add(`${x},${z0},h`);
    for (let z = Math.min(z0, z1); z < Math.max(z0, z1); z++) walls.add(`${x0},${z},v`);
  };
  for (const l of letters) {
    const Q = OT_QUARTERS[l], w = Q.x1 - Q.x0;
    for (let x = Q.x0; x <= Q.x1; x++) for (let z = Q.z0; z < Q.z1; z++) { add(node(x, z), node(x, z + 1), Q.streets[x - Q.x0]); wall(x, z, x, z + 1); }
    for (let z = Q.z0; z <= Q.z1; z++) for (let x = Q.x0; x < Q.x1; x++) { add(node(x, z), node(x + 1, z), Q.streets[w + 1 + z - Q.z0]); wall(x, z, x + 1, z); }
  }
  for (const m of OT_MARVELS) { add(node(...m.from), node(...m.to), m.name, { oneway: true, marvel: m.id }); wall(...m.from, ...m.to); }
  for (const s of OT_SERVICE) for (let i = 0; i + 1 < s.pts.length; i++) { add(node(...s.pts[i]), node(...s.pts[i + 1]), s.name, { tags: ["service"] }); wall(...s.pts[i], ...s.pts[i + 1]); }
  const gates: CityFileGate[] = OT_GATES.map((g, i) => {
    const a = nodeAt.get(otKey(...g.at))!, N = nodes[a], dx = [1, 0, -1, 0][g.dir], dz = [0, -1, 0, 1][g.dir], id = nodes.length;
    nodes.push({ id, x: N.x + dx * OT_GATE_RUN, z: N.z + dz * OT_GATE_RUN, k: [N.k[0] + dx, N.k[1] + dz] });
    return { id: `g${i}`, street: add(a, id, g.name, { outside: true }), out: "b", dir: g.dir, x: nodes[id].x, z: nodes[id].z };
  });

  // The blocks: each quarter's cells, and the open land between the streets, one block to a piece however many cells it covers.
  const quarterOf = (x: number, z: number) => letters.find((l) => { const Q = OT_QUARTERS[l]; return x >= Q.x0 && x < Q.x1 && z >= Q.z0 && z < Q.z1; });
  const blocks: CityFileBlock[] = [], at = (x: number, z: number): [number, number] => [otLine(x) + BLOCK / 2, otLine(z) + BLOCK / 2], u = (x: number, z: number, salt: number) => hash2(x, z, OT_KEY, salt);
  const placed = new Map(OT_PLACED.flatMap(([f, d, l]) => l.map((c): [string, [FacilityId, District]] => [otKey(...c), [f, d]]))), creases = new Set(OT_CREASES.map((c) => otKey(...c)));
  const waysX = new Set<string>(), waysZ = new Set<string>();   // (the lines of the marvel streets and the gates, by quarter)
  for (const [x, z, along] of [...OT_MARVELS.flatMap((m) => [m.from, m.to].map(([a, b]): [number, number, boolean] => [a, b, m.from[1] === m.to[1]])), ...OT_GATES.map((g): [number, number, boolean] => [g.at[0], g.at[1], g.dir % 2 === 0])]) {
    const l = letters.find((k) => { const Q = OT_QUARTERS[k]; return x >= Q.x0 && x <= Q.x1 && z >= Q.z0 && z <= Q.z1; })!;
    (along ? waysZ : waysX).add(`${l}${along ? z : x}`);
  }
  const districtOf = (l: OtLetter, x: number, z: number): District => {
    const own = placed.get(otKey(x, z)); if (own) return own[1];
    if (creases.has(otKey(x, z))) return "park";
    if (l === "C") return "downtown"; if (l === "S") return "industrial";
    const near = [z, z + 1].some((i) => waysZ.has(l + i)) || [x, x + 1].some((i) => waysX.has(l + i));
    return u(x, z, 1) < (near ? OT_SHOP_NEAR * 0.6 : OT_SHOP_ELSEWHERE) ? "commercial" : "residential";
  };
  const beside = new Map<string, FacilityId>(), seen = new Set<string>();
  const tradeOf = (l: OtLetter, d: District, x: number, z: number): FacilityId => {
    const own = placed.get(otKey(x, z)); if (own) return own[0];
    // (No two shops, offices or works alike stand side by side.)
    const by = [beside.get(otKey(x - 1, z)), beside.get(otKey(x, z - 1))], all = OT_QUARTERS[l].trades[d]!, pool = d === "residential" || d === "park" ? all : all.filter(([f]) => !by.includes(f));
    let r = u(x, z, 2) * pool.reduce((s, [, w]) => s + w, 0);
    for (const [f, w] of pool) if ((r -= w) < 0) return f;
    return pool[pool.length - 1][0];
  };
  let plains = 0;
  for (let z = 0; z < OT_CELLS; z++) for (let x = 0; x < OT_CELLS; x++) {
    const l = quarterOf(x, z), k: [number, number] = [x + CITY_LO, z + CITY_LO];
    if (l) {
      const district = districtOf(l, x, z), facility = tradeOf(l, district, x, z);
      beside.set(otKey(x, z), facility);
      blocks.push({ at: at(x, z), k, district, facility, ...(district === "park" ? { park: true as const } : {}) });
      continue;
    }
    if (seen.has(otKey(x, z))) continue;
    // (A piece of open land that runs out of the town is the countryside's, and no block.)
    const todo: [number, number][] = [[x, z]]; let open = false; seen.add(otKey(x, z));
    while (todo.length) {
      const [cx, cz] = todo.pop()!;
      for (const [nx, nz, w] of [[cx + 1, cz, `${cx + 1},${cz},v`], [cx - 1, cz, `${cx},${cz},v`], [cx, cz + 1, `${cx},${cz + 1},h`], [cx, cz - 1, `${cx},${cz},h`]] as [number, number, string][]) {
        if (walls.has(w)) continue;
        if (nx < 0 || nz < 0 || nx >= OT_CELLS || nz >= OT_CELLS) { open = true; continue; }
        if (!seen.has(otKey(nx, nz))) { seen.add(otKey(nx, nz)); todo.push([nx, nz]); }
      }
    }
    if (!open) { blocks.push({ at: at(x, z), k, district: "park", outside: true }); plains++; }
  }

  const raw: CityFile = { format: 1, id: OT_ID, name: OT_NAME, style: "surreal", key: OT_KEY, layout: "grid", outline: { scale: 1 }, sea: null, nodes, streets, gates, blocks };
  // (Stop signs at some of the junctions with nothing but homes and parks round them, and signals at the rest.)
  const homes = new Set(blocks.filter((b) => !b.outside && (b.district === "residential" || b.district === "park")).map((b) => otKey(...b.k)));
  const ends = new Set(OT_MARVELS.flatMap((m) => [m.from, m.to]).map(([x, z]) => nodeAt.get(otKey(x, z))!));
  for (const n of nodes) {
    const [x, z] = n.k;
    if (!ends.has(n.id) && [[x, z], [x - 1, z], [x, z - 1], [x - 1, z - 1]].every((c) => homes.has(otKey(c[0], c[1]))) && u(x, z, 3) < OT_STOP_SIGNS) n.control = "stop";
  }
  const planOf = (F: CityFile) => new CityPlan(F.key, cityStyleOf(F), F.key, F);
  const plan = planOf({ ...raw, contents: () => null }), misses = { none: 0, paths: 0 };
  // (A plan made from a file has only the signal poles and stop signs' posts that the file lists, and this one lists none yet: they are placed here.)
  for (const n of plan.graph.nodes) { signalPoles(plan.graph, n, misses); stopSignPosts(plan.graph, n, misses); }
  if (misses.none) throw new Error(`Otherwise: ${misses.none} ways into a junction have nowhere for a signal or a stop sign`);
  const F = cityFileOfPlan(plan, OT_ID, OT_NAME), contents = contentsRowsOf(plan, cityContentsOf(plan))!;
  // (Nothing of the town stands along a marvel street: the marvel draws its own.)
  F.streets.forEach((s, i) => { if (s.marvel) { delete s.furniture; delete contents.streets[i]; } });
  // The rules' buildings give way to the history's on every block but the parks, the open land and the depot (otherwiselots.ts).
  const stood: OtherwiseOdd[] = [], arrive = new Set([...OT_MARVELS.flatMap((m) => [m.from, m.to]), ...OT_GATES.map((g) => g.at)].map(([x, z]) => otKey(x, z))), CLEARED = ["bldg", "rowHouse", "stoops", "shop", "podiumTower", "warehouse", "doorSpot", "tree", "conifer", "shed", "bladeSigns", "garage", "stand", "billboard", "antenna", "lotBuilding", "planter"];
  // (The street along each side of a block, whose sides are the north, the south, the west and the east one, and whether a gate or the end of a marvel street is at an end of it.)
  const sidesOf = (l: OtLetter, x: number, z: number) => { const Q = OT_QUARTERS[l], w = Q.x1 - Q.x0; return [Q.streets[w + 1 + z - Q.z0], Q.streets[w + 2 + z - Q.z0], Q.streets[x - Q.x0], Q.streets[x - Q.x0 + 1]].map((n) => n === "Ordinary Street"); };
  const bestOf = (x: number, z: number) => ([[[x, z], [x + 1, z]], [[x, z + 1], [x + 1, z + 1]], [[x, z], [x, z + 1]], [[x + 1, z], [x + 1, z + 1]]] as [number, number][][]).map((p) => p.some((c) => arrive.has(otKey(...c))));
  const built = F.blocks.filter((b) => !b.park && b.facility && b.facility !== "owAfternoons" && quarterOf(b.k[0] - CITY_LO, b.k[1] - CITY_LO)).map((b) => {
    const x = b.k[0] - CITY_LO, z = b.k[1] - CITY_LO, l = quarterOf(x, z)!;
    return { k: b.k, quarter: l === "C" ? "returns" as const : l === "S" ? "works" as const : "rows" as const, plainOnly: sidesOf(l, x, z), best: bestOf(x, z), gateway: l === "C" && OT_GATEWAYS.some(([gx, gz]) => gx === x && gz === z) };
  });
  const kinds = new Map(otherwiseKinds(built, OT_KEY).map((o, i) => [built[i], o])), lotsOf = new Map(built.map((b) => [otKey(...b.k), { ...b, ...kinds.get(b)! }]));
  F.blocks.forEach((b, i) => {
    const l = quarterOf(b.k[0] - CITY_LO, b.k[1] - CITY_LO), f = b.facility;
    // (A park has the courts' notice boards on its grass, one by its northern street and one by its southern, each as far from the trees as it can stand.)
    if (b.park) {
      const rows = contents.blocks[i] ??= [], trees = rows.map((r) => recipeOf(r) as any).filter((r) => r.k === "tree" || r.k === "conifer");
      rows.push(...[[21, 0], [57, Math.PI]].map(([nz, rot], n) => rowOf({ k: "otwNotice", at: [cm(b.k[0] * BLOCK + noticeAt(trees, nz)), cm(b.k[1] * BLOCK + nz), rot], v: (i + n * 4) % 8 } as Recipe)));
    }
    const lots = lotsOf.get(otKey(...b.k)); if (!l || !f || !lots) return;
    const Q = OT_QUARTERS[l], x = b.k[0] - CITY_LO, z = b.k[1] - CITY_LO, w = Q.x1 - Q.x0, h = Q.z1 - Q.z0;
    const quarter = lots.quarter, middle = Math.min(1, (Math.min(x - Q.x0, Q.x1 - 1 - x, z - Q.z0, Q.z1 - 1 - z) + u(x, z, 5) * 0.7) / (Math.min(w, h) / 2 - 0.5));
    const kept = (contents.blocks[i] ?? []).filter((r) => !CLEARED.includes(r[0] as string)), at: [number, number, number] = [b.k[0] * BLOCK, b.k[1] * BLOCK, 0];
    const yard = quarter !== "rows" ? [] : [{ k: "tree", at, x: cm(33 + u(x, z, 7) * 12), z: cm(33 + u(x, z, 8) * 12), h: cm(5.4 + u(x, z, 9) * 2), r: cm(1.5 + u(x, z, 10) * 0.4), kind: 1, g: Math.floor(u(x, z, 6) * 3) } as Recipe];
    contents.blocks[i] = [...kept, ...[...otherwiseLots({ ...lots, key: OT_KEY, district: b.district, facility: f, middle }, stood), ...yard, { k: "bladeSigns", at } as Recipe].map((r) => rowOf(r))];
  });
  // (No street tree stands before an impossible building, which is to be seen.)
  const odd = new Set(OTHERWISE_TYPES.filter((t) => t.odd).map((t) => t.type)), hidden = new Map<string, number[][]>();   // (the ground before their fronts, x0, z0, x1 and z1, by the tiles it lies in)
  F.blocks.forEach((b, i) => { for (const row of contents.blocks[i] ?? []) {
    const r = recipeOf(row) as any; if (r.k !== "bldg" || !odd.has(r.type)) continue;
    const [p, q] = [r.a0, r.a1].map((a) => { const [x, z] = frontPt(r.side, a, 0); return [b.k[0] * BLOCK + x, b.k[1] * BLOCK + z]; }), box = [Math.min(p[0], q[0]) - OT_TREE, Math.min(p[1], q[1]) - OT_TREE, Math.max(p[0], q[0]) + OT_TREE, Math.max(p[1], q[1]) + OT_TREE];
    for (const c of new Set([[0, 1], [0, 3], [2, 1], [2, 3]].map(([n, m]) => otKey(Math.floor(box[n] / BLOCK), Math.floor(box[m] / BLOCK))))) hidden.set(c, [...(hidden.get(c) ?? []), box]);
  } });
  for (const l of Object.values(contents.streets)) for (let n = l!.length - 1; n >= 0; n--) {
    const r = recipeOf(l![n]) as any; if (r.k !== "tree") continue;
    const x = r.t[0] * BLOCK + r.x, z = r.t[1] * BLOCK + r.z;
    if (hidden.get(otKey(Math.floor(x / BLOCK), Math.floor(z / BLOCK)))?.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) l!.splice(n, 1);
  }
  const done = planOf({ ...F, blocks: F.blocks.map(({ doors: _d, ...b }) => b), contents: () => contents });
  for (const b of F.blocks) if (b.facility) { const ds = fileDoorsOf(done, b.k[0], b.k[1]); if (ds) b.doors = ds; else delete b.doors; }
  fs.mkdirSync(cityPath(F).replace(/\/[^/]*$/, ""), { recursive: true });
  fs.writeFileSync(cityPath(F), cityFileText(F, ["// Otherwise, a town of quarters with bare plain between them (docs/long-day-cities.md). Written by tools/otherwisetown.ts."]));
  fs.writeFileSync(contentsPath(F), contentsFileText(F, contents));

  // What the plan must be: every marvel has its street, long enough and with plain round it, and everywhere can be reached from everywhere.
  const problems = cityProblems(plan), long = (m: OtMarvel) => BLOCK * (Math.abs(m.to[0] - m.from[0]) + Math.abs(m.to[1] - m.from[1]));
  for (const id of MARVEL_IDS) { const n = OT_MARVELS.filter((m) => m.id === id).length; if (id === "plain" ? n < 2 || n > 3 : n !== 1) problems.push(`${id} has ${n} streets`); }
  for (const m of OT_MARVELS) if (long(m) < 240 || long(m) > 420) problems.push(`${m.id}'s street is ${long(m)} m long`);
  const letterOf = ([x, z]: [number, number]) => letters.find((k) => { const Q = OT_QUARTERS[k]; return x >= Q.x0 && x <= Q.x1 && z >= Q.z0 && z <= Q.z1; })!;
  console.log("| Marvel | Street | From | To | Metres |\n|---|---|---|---|---|");
  for (const m of OT_MARVELS) console.log(`| ${m.id} | ${F.streets.find((s) => s.name === m.name)!.id} | ${OT_QUARTERS[letterOf(m.from)].name} | ${OT_QUARTERS[letterOf(m.to)].name} | ${long(m)} |`);
  const inTown = blocks.filter((b) => !b.outside);
  console.log(`${F.nodes.length} junctions, ${F.streets.length} streets, ${inTown.length} blocks and ${plains} pieces of plain`);
  for (const l of letters) {
    const mine = inTown.filter((b) => quarterOf(b.k[0] - CITY_LO, b.k[1] - CITY_LO) === l), n: Record<string, number> = {};
    for (const b of mine) n[b.district] = (n[b.district] ?? 0) + 1;
    console.log(`${OT_QUARTERS[l].name}: ${mine.length} blocks (${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(", ")})`);
  }
  const tally: Record<string, number> = {};
  for (const l of Object.values(contents.blocks)) for (const r of l) if (r[0] === "bldg") { const t = r[3 + FIELDS.bldg.indexOf("type")] as string; tally[t] = (tally[t] ?? 0) + 1; }
  console.log(`buildings: ${Object.entries(tally).sort((p, q) => q[1] - p[1]).map(([t, n]) => `${t} ${n}`).join(", ")}`);
  // (How far off the nearest like it is in the same street, for each impossible building.)
  const nearest = stood.map((o) => Math.min(...stood.filter((p) => p !== o && p.type === o.type && otherwiseInStreet(o, p)).map((p) => otherwiseApart(o, p)))).sort((p, q) => p - q);
  console.log(`${stood.length} impossible buildings of ${new Set(stood.map((o) => o.type)).size} kinds; ${nearest.filter((d) => d < 240).length} have one like them within 240 m in their own street, the nearest at ${Math.round(nearest[0])} m`);
  const heavy = stood.filter((o) => OTHERWISE_TYPES.some((t) => t.type === o.type && t.heavy)), crowd = heavy.map((o) => heavy.filter((p) => otherwiseInStreet(o, p) && otherwiseApart(o, p) < 260).length);
  console.log(`${heavy.length} heavy ones, and at most ${Math.max(...crowd)} of them within 260 m of each other in one street`);
  for (const p of problems) console.log(`PROBLEM ${p}`);
  if (problems.length) (globalThis as any).process.exit(1);
})();
