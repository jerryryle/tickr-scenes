// The world's statistics, as Markdown: what tools/pack.ts --stats writes from the city files, contents
// files and road maps it packs. Everything here is a count or a sum over those files, so nothing is
// planned or drawn to work it out. What a drawer adds of its own (a park's trees, the houses in the
// middle of Storybrook's blocks) is in no file and is not counted.
// (Plain Node: pack.ts imports this as it is, so it imports types alone.)
import type { CityFile, CityFileContents, CityFileStreet } from "../src/cityfile.ts";
import type { RoadItems, RoadMap } from "../src/roadmap.ts";

export interface StatsCity { file: CityFile; contents: CityFileContents | null }

// The recipe kinds that draw a building, by the sort of building (src/contents.ts FIELDS has every kind).
// A `bldg` with no floors is a yard, a car park or a market cross. Storybrook's blocks (`ppBlock`)
// name their buildings a letter each. Sheds, huts and stalls are left out.
const WS_SORTS: [string, string[]][] = [
  ["Street buildings", ["bldg", "ppBlock"]],
  ["Hill houses", ["hillHouse"]],
  ["Works, pavilions and lot buildings", ["lotBuilding", "whimsyLot", "vicLot", "skLot", "frLot", "frWorks", "frTower"]],
  ["Dock halls and warehouses", ["dock", "warehouse"]],
  ["Parking garages", ["garage"]],
  ["Landmarks", ["empGrand", "mheHall", "gctStation", "raiHall", "sagMission", "sclChapel", "pleDiner", "wilMill", "vicKeep", "flummox", "blastFurnace"]],
];
const WS_SORT = new Map(WS_SORTS.flatMap(([sort, kinds]) => kinds.map((k) => [k, sort] as const)));
const WS_TREES = new Set(["tree", "landTree", "conifer", "wilTree", "wilWillow", "elmTree", "rrkTree", "pugFir", "golCypress", "golFruit"]);
// (These are trees below the given look `v`, the last of their fields, and beds of plants from it up.)
const WS_TREES_BELOW: Record<string, number> = { pviPalm: 2, smnTree: 1 };
// (How many numbers each roadside item takes: src/roadmap.ts RoadItems.)
const WS_ROADSIDE: [keyof RoadItems, number, string][] = [["trees", 4, "Trees"], ["rocks", 2, "Rocks"], ["ponds", 2, "Ponds"], ["turbines", 2, "Wind turbines"],
  ["pylons", 1, "Pylons"], ["farms", 2, "Farms"], ["cows", 2, "Groups of cows"], ["poles", 1, "Utility poles"], ["fences", 2, "Fence bays"]];

type Tally = Map<string, number>;
const wsAdd = (t: Tally, k: string, n = 1) => t.set(k, (t.get(k) ?? 0) + n);
const wsSum = (t: Tally) => [...t.values()].reduce((a, b) => a + b, 0);
const wsNum = (n: number) => n.toLocaleString("en-US");
const wsKm = (m: number) => `${(m / 1000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
// A tally as "name count" in order of count, the first `most` of them.
const wsList = (t: Tally, most = Infinity) => [...t].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, most).map(([k, n]) => `${k} ${wsNum(n)}`).join(", ") || "none";
const wsTable = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");

// A street's length: its chord's, or its arc's when it is bent (src/cityfile.ts arcOf).
function streetMetres(s: CityFileStreet, at: Map<number, { x: number; z: number }>): number {
  const a = at.get(s.a)!, b = at.get(s.b)!, c = Math.hypot(b.x - a.x, b.z - a.z);
  if (!s.bend) return c;
  const phi = 4 * Math.atan(2 * Math.abs(s.bend) / c);
  return c / (2 * Math.sin(phi / 2)) * phi;
}

export function worldStats(cities: StatsCity[], roads: RoadMap[]): string {
  const styles = new Set<string>(), sorts: Tally = new Map(WS_SORTS.map(([s]) => [s, 0])), districts: Tally = new Map(), facilities: Tally = new Map(), tags: Tally = new Map();
  const furniture: Tally = new Map(), controls: Tally = new Map([["signals", 0], ["all-way stops", 0], ["uncontrolled", 0]]), types = new Set<string>();
  let streets = 0, metres = 0, oneways = 0, trees = 0, lamps = 0, items = 0, storeys = 0, storeyed = 0, oldest = Infinity, newest = -Infinity;
  let tallest = { floors: 0, name: "" };
  const rows = cities.map(({ file: F, contents }) => {
    const mine: Tally = new Map(), at = new Map(F.nodes.map((n) => [n.id, n]));
    let floors = 0, myTrees = 0, myLamps = 0, mySignals = 0;
    styles.add(F.style);
    for (const r of contents ? [...Object.values(contents.blocks), ...Object.values(contents.streets), contents.outskirts].flat() : []) {
      const k = r[0] as string, sort = WS_SORT.get(k);
      items++;
      if (WS_TREES.has(k) || ((r[4] as number | undefined) ?? 0) < (WS_TREES_BELOW[k] ?? -Infinity)) myTrees++;
      if (k === "lamp") myLamps++;
      if (!sort) continue;
      if (k === "bldg") {
        // (Its fields: src/contents.ts FIELDS.bldg, after the kind, the frame and the tile.)
        const type = r[8] as string, year = r[9] as number, n = r[10] as number;
        if (!n) continue;
        types.add(type); storeys += n; storeyed++; floors = Math.max(floors, n);
        oldest = Math.min(oldest, year); newest = Math.max(newest, year);
        wsAdd(mine, sort);
      } else if (k === "ppBlock") {
        // (Its rows' and corners' letters: "_" is a lot left as lawn and "g" a park's trees, src_world/designs/themes/popup-town.ts.)
        const [row = "", corner = ""] = ((r[7] as string | null | undefined) ?? "").split("|");
        wsAdd(mine, sort, (row + corner).replace(/[^a-z]|g/gi, "").length);
      } else if (k !== "dock" || F.style !== "scifi") wsAdd(mine, sort);   // (Overpost's dock is part of its sorting hall, which is a bldg.)
    }
    for (const [k, n] of mine) wsAdd(sorts, k, n);
    if (floors > tallest.floors) tallest = { floors, name: F.name };
    const town = F.streets.filter((s) => !s.outside), blocks = F.blocks.filter((b) => !b.outside), length = town.reduce((m, s) => m + streetMetres(s, at), 0);
    for (const s of town) { if (s.oneway) oneways++; for (const t of s.tags ?? []) wsAdd(tags, t); }
    for (const s of F.streets) for (const [kind] of s.furniture ?? []) wsAdd(furniture, kind);
    for (const b of blocks) { wsAdd(districts, b.water ? "water" : b.district); if (b.facility) wsAdd(facilities, b.facility); }
    // (A junction is where three streets or more of the town meet: a node with fewer is a bend or an end.)
    const arms = new Map<number, number>();
    for (const s of town) for (const n of [s.a, s.b]) arms.set(n, (arms.get(n) ?? 0) + 1);
    const junctions = F.nodes.filter((n) => (arms.get(n.id) ?? 0) >= 3);
    for (const n of junctions) { const c = n.control === "stop" ? "all-way stops" : n.control === "none" ? "uncontrolled" : "signals"; wsAdd(controls, c); if (c === "signals") mySignals++; }
    streets += town.length; metres += length; trees += myTrees; lamps += myLamps;
    return [`${F.name} (\`${F.id}\`)`, F.style, wsNum(wsSum(mine)), floors ? String(floors) : "-", wsNum(blocks.length), wsNum(town.length), wsKm(length), wsNum(junctions.length), wsNum(mySignals),
      wsNum(myTrees), wsNum(myLamps), String(F.gates.filter(Boolean).length)];
  });
  const roadside: Tally = new Map(WS_ROADSIDE.map(([k, per, name]) => [name, roads.reduce((n, M) => n + M.items[k].length / per, 0)]));
  const pieces: Tally = new Map(), byLength = [...roads].sort((a, b) => a.length - b.length), count = (f: (c: CityFile) => unknown) => wsNum(cities.filter((c) => f(c.file)).length);
  for (const M of roads) for (const p of M.pieces) wsAdd(pieces, p.kind);
  const total = (rs: [string, string][]) => wsTable(["Statistic", "Value"], rs);
  return [
    "# Long Day world statistics", "",
    "These are counts of what the city files, contents files and road maps list. Trees and buildings that a drawer adds of its own are not counted.", "",
    "## Cities", "",
    total([
      ["Cities", wsNum(cities.length)], ["Styles", wsNum(styles.size)], ["Hill towns", count((F) => F.format === 2)], ["Cities on a sea", count((F) => F.sea)],
      ["Cities with a freeway", count((F) => F.freeway)], ["Flown cities", count((F) => F.flown)],
      ["Buildings", wsNum(wsSum(sorts))], ...[...sorts].map(([k, n]): [string, string] => [`Buildings: ${k.toLowerCase()}`, wsNum(n)]),
      ["Street building types in use", wsNum(types.size)], ["Storeys of street buildings", `${wsNum(storeys)} (${(storeys / storeyed).toFixed(1)} a building)`],
      ["Tallest street building", `${tallest.floors} storeys, in ${tallest.name}`], ["Street buildings' years", `${oldest} to ${newest}`],
      ["Blocks", wsNum(wsSum(districts))], ["Blocks by district", wsList(districts)],
      ["Facilities", `${wsNum(wsSum(facilities))} of ${wsNum(facilities.size)} kinds`], ["Commonest facilities", wsList(facilities, 10)],
      ["Streets", wsNum(streets)], ["Length of streets", wsKm(metres)], ["One-way streets", wsNum(oneways)], ["Streets by tag", wsList(tags)],
      ["Junctions", wsNum(wsSum(controls))], ["Junctions by control", wsList(controls)],
      ["Trees", wsNum(trees)], ["Street lamps", wsNum(lamps)], ["Street furniture", wsNum(wsSum(furniture))], ["Street furniture by kind", wsList(furniture)],
      ["Items in the contents files", wsNum(items)],
    ]), "",
    "## Country roads", "",
    total([
      ["Roads", wsNum(roads.length)], ["Length of roads", wsKm(roads.reduce((m, M) => m + M.length, 0))],
      ["Shortest road", `${byLength[0].id}, ${wsKm(byLength[0].length)}`], ["Longest road", `${byLength[byLength.length - 1].id}, ${wsKm(byLength[byLength.length - 1].length)}`],
      ...[...roadside].map(([k, n]): [string, string] => [k, wsNum(n)]),
      ["Set pieces", wsNum(wsSum(pieces))], ["Set pieces by kind", wsList(pieces)],
    ]), "",
    "## Each city", "",
    "The tallest is in storeys, of its street buildings.", "",
    wsTable(["City", "Style", "Buildings", "Tallest", "Blocks", "Streets", "Length", "Junctions", "Signals", "Trees", "Lamps", "Gates"], rows), "",
  ].join("\n");
}
