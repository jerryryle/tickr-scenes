// Draws Ravensgate, the Victorian hill town, from its spec below, and writes its city file and its
// contents (docs/long-day-cities.md, "Hill towns"). The town keeps the river and its north bank
// level at 0, and south of the river a crag climbs from the west rim to a level esplanade at 30 m
// along its crest, with the keep on a rock at the esplanade's east end. The crag's flanks carry
// level streets, each lined with terraces (the tier blocks' rows, tools/hilltown.ts hdTierLots),
// and climbing streets between them: three rows down the south flank, and one under the north rock
// face, which no street climbs. The foot south of the crag is a level grid out to the rim.
//
// The spec is a grid of columns (streets running north and south) and rows (streets running east
// and west), each row level along its length, and each column's height given at every row it
// meets. The 13 gates keep their ids, outer ends and directions, and each gate's street keeps its
// old name along its whole line.
//
// Run it with make ravensdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/ravensdraft/ravensdraft-victorian-ravensgate.txt (tools/hilltown.ts runHillTool).
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileNode, CityFileStreet, StreetTag } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { HillGround, maxRise } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { cityProblems } from "./cityfiles.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { FLAT } from "../src/ground.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
import { HD_RIM, HD_ROW, HILL_GRADE, HILL_PEAK, HdLayout, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdReadBack, hdRoofs, hdSites, hdSloped, hdTierLots, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt, HdRole, HdSeg } from "./hilltown.ts";

const RG_ID = "victorian-ravensgate";

// ---- The spec ---------------------------------------------------------------------------------
// The rows, by z, and the height each holds (null: a foot row at 0). A row runs from x0 to x1.
const RG = {
  north: -711, mid: -620, nquay: -530, squay: -470,   // the north rim, the north bank's middle street, the river's quays
  under: { z: -385, y: 8 },                            // Undercliff, under the north rock face
  crest: -291,                                         // Castle Hill and the Esplanade
  esp: { x0: 0, x1: 240, y: 30 },                      // the Esplanade, level along the crest
  south: [{ z: -215, y: 22 }, { z: -140, y: 14 }, { z: -65, y: 7 }],   // the south flank's rows
  foot: 10,                                            // Victoria Road, the crag's foot
  footRows: [128.28, 250, 367.95, 560],                // the foot's rows south of Victoria Road
  south_rim: 729, west: -711, east: 729,
  underEnd: 330,                                       // where Undercliff comes down to South Quay, clear of the keep's rock
  keep: { x: 335, z: -360, r: 13, y: 36, fall: 1.7, foot: 0 },          // the keep's bailey, a level pad on the rock
};
// The columns, west to east: x; the crest's height there (null east of the crag); whether the
// column climbs north from the crest (only where the crest is low enough for the climb to
// Undercliff or South Quay), meets Undercliff, and runs on north to South Quay and North Quay, or
// crosses the river by a bridge to the north rim, or ends there ("none": Gate Wynd at Undercliff,
// which comes down to South Quay from there); and its junctions at 0 between the crest and Victoria Road where a
// gate's line meets it.
const RG_COLS: { x: number; crest: number | null; crestNorth: boolean; under: boolean; north: "bridge" | "quay" | "none"; stations?: number[] }[] = [
  { x: -594.32, crest: 0, crestNorth: true, under: false, north: "bridge" },
  { x: -475, crest: 6, crestNorth: true, under: false, north: "quay", stations: [-225, -178, -90] },   // (the Shambles' lanes, RG_SHAMBLES)
  { x: -354.33, crest: 12, crestNorth: true, under: true, north: "bridge" },
  { x: -229.64, crest: 18, crestNorth: true, under: true, north: "quay" },
  { x: -110, crest: 24, crestNorth: false, under: true, north: "bridge" },
  { x: 0, crest: 30, crestNorth: false, under: true, north: "quay" },
  { x: 126.3, crest: 30, crestNorth: false, under: true, north: "bridge" },
  { x: 240, crest: 30, crestNorth: false, under: true, north: "none" },
  { x: 429, crest: null, crestNorth: false, under: false, north: "bridge" },
  { x: 600, crest: null, crestNorth: false, under: false, north: "none" },
];
// The Shambles, the quarter the fire never reached: its lanes, level at 0, cut the one block between Shambles and Bell Street
// under Castle Hill into small ones. The lanes from west to east meet both streets, and the lane from north to south runs from the
// first of them down to Victoria Road. The land between the first two lanes, west of the middle one, is the market place (`cross`).
// The truck goes a little out of its way to drive the lanes and the street Shambles beside them.
const RG_SHAMBLES = { x0: -594.32, x1: -475, lanes: [[-225, "Tallow Lane"], [-178, "Cross Lane"], [-90, "Bucket Lane"]] as [number, string][], mid: { x: -534.66, name: "Fleshers Lane" }, cross: [-564, -201] as HdPt };
const rgInShambles = (x: number, z: number) => x > RG_SHAMBLES.x0 && x < RG_SHAMBLES.x1 && z > RG.crest && z < RG.foot;
const rgLane = (n: string, x: number, z: number) => n === RG_SHAMBLES.mid.name || RG_SHAMBLES.lanes.some(([, l]) => l === n) || (x === RG_SHAMBLES.x0 && z > RG.crest && z < RG.foot);
// The trades that a block's own building or quarter sets, each on the block that holds its point: the Shambles' food trades with the market place's
// provisions among them, the station's parcels office on the wharf block between Moor Lane and Fish Street, the Board Schools (tools/ravenstown.ts RVT_SPOTS), and a trade among the villas that needs no wide door.
const RG_TRADES: [HdPt, FacilityId][] = [[[-534.66, -258], "bakery"], [[-564.49, -201.5], "deli"], [[-504.83, -201.5], "grocery"], [[-564.49, -134], "deli"], [[-504.83, -134], "bar"], [[-564.49, -40], "grocery"], [[-504.83, -40], "hardware"],
  [[183, -665], "parcelHub"], [[-652, 189], "school"], [[-414, 464], "school"], [[664, 309], "school"], [[399, 644], "dentist"]];
// The steam brewery stands on the north bank's wharves, on the level block nearest this point.
const RG_BREWERY: HdPt = [200, -575];
const RG_RENTAL: HdPt[] = [[-120, -575], [530, 87]];
// Downtown: the foot's blocks between Victoria Road and Queen Street, from Raven Wynd's west
// neighbour to Gate Wynd, whose inner crossroads keep semaphores (tools/vicjunctions.ts).
// The castle block's tree pass (tools/hilltown.ts HD_TREE.pass is the rest's).
const RG_CRAG_PASS = 0.9;
const RG_DOWNTOWN = { x0: -229.64, x1: 240, z0: 10, z1: 250 };
// The north bank's own columns, from the rim to North Quay only.
const RG_BANK_COLS = [-475, -229.64, 0, 240];
// Each line's name: a gate's street keeps its old name along its line (the gates' streets in the
// catalogue file), and the rest are named here.
const RG_COL_NAMES: Record<string, string> = { "-475": "Bell Street", "-110": "Raven Wynd", "0": "Kirk Wynd", "240": "Gate Wynd", "600": "Foundry Lane" };
const RG_ROW_NAMES = { north: "Moor Lane", mid: "Fish Street", nquay: "North Quay", squay: "South Quay", under: "Undercliff", crest: "Castle Hill", esp: "The Esplanade", wynd: "Castle Wynd",
  south: ["Prospect Terrace", "Albion Terrace", "Mount Pleasant"], foot: "Victoria Road", footRows: ["Gas Street", "Queen Street", "Silver Street", "Union Street"], rim: ["West Road", "Southgate", "East Road"] };

// The keep's bailey, held level on its rock (the field's holds, tools/hilltown.ts hdFieldSpec).
// The bailey as the field holds it, the rock falling from it at RG.keep.fall down to RG.keep.foot.
// (Its castle, vicKeep, with the gatehouse facing the Esplanade's east end.)
const rgKeepHold = () => ({ poly: rgKeepPad(), y: RG.keep.y, fall: RG.keep.fall, foot: RG.keep.foot,
  recipe: { k: "vicKeep", at: [RG.keep.x, RG.keep.z, 0] as [number, number, number], x: 0, z: 0, r: RG.keep.r - 1.5, gate: hdCm(Math.atan2(RG.crest - RG.keep.z, RG.esp.x1 - RG.keep.x)) } });
// (Round, as a crag's top is: a square pad's corners stand out further than the slope can fall.)
const rgKeepPad = (): HdPt[] => { const { x, z, r } = RG.keep; return Array.from({ length: 16 }, (_, k) => [hdCm(x + r * Math.cos(k * Math.PI / 8)), hdCm(z + r * Math.sin(k * Math.PI / 8))] as HdPt); };

// ---- Drawing the plan ------------------------------------------------------------------------
interface RgDraft { L: HdLayout; streets: HdSeg[]; gates: CityFileGate[]; outerOf: number[] }
function rgLayout(F0: CityFile): RgDraft {
  const L = new HdLayout(), gateName = new Map<string, string>();
  for (const g of F0.gates) { if (!g) continue; const n = F0.streets.find((s) => s.id === g.street)?.name ?? ""; gateName.set(g.dir === 1 || g.dir === 3 ? `x${g.x}` : `z${g.z}`, n); }
  const colName = (x: number) => gateName.get(`x${x}`) ?? RG_COL_NAMES[String(x)] ?? "";
  // (A chain of points at their heights, each pair a segment of `role`.)
  const chain = (pts: [number, number, number][], role: HdRole, name: string) => {
    const ns = pts.map(([x, z, y]) => L.node([x, z], y));
    for (let i = 0; i + 1 < ns.length; i++) L.seg(ns[i], ns[i + 1], ns[i] === ns[i + 1] ? role : L.nodes[ns[i]].y === L.nodes[ns[i + 1]].y ? role : "connector", name);
  };
  const W = RG.west, E = RG.east, S = RG.south_rim, N = RG.north;
  // The rim, the north bank's rows and the quays, all at 0.
  chain([[W, N, 0], [E, N, 0]], "rim", RG_ROW_NAMES.north);
  chain([[W, N, 0], [W, S, 0]], "rim", RG_ROW_NAMES.rim[0]);
  chain([[W, S, 0], [E, S, 0]], "rim", RG_ROW_NAMES.rim[1]);
  chain([[E, N, 0], [E, S, 0]], "rim", RG_ROW_NAMES.rim[2]);
  chain([[W, RG.mid, 0], [E, RG.mid, 0]], "foot", RG_ROW_NAMES.mid);
  chain([[W, RG.nquay, 0], [E, RG.nquay, 0]], "foot", RG_ROW_NAMES.nquay);
  chain([[W, RG.squay, 0], [E, RG.squay, 0]], "foot", RG_ROW_NAMES.squay);
  // The crest: Castle Hill climbing from the west rim to the Esplanade, then Castle Wynd down to
  // the east foot at Hanover Square's line.
  const crag = RG_COLS.filter((c) => c.crest !== null), xE = RG_COLS.find((c) => c.crest === null)!.x;
  chain([[W, RG.crest, 0], ...crag.filter((c) => c.x <= RG.esp.x0).map((c) => [c.x, RG.crest, c.crest!] as [number, number, number])], "connector", RG_ROW_NAMES.crest);
  chain(crag.filter((c) => c.x >= RG.esp.x0).map((c) => [c.x, RG.crest, RG.esp.y] as [number, number, number]), "ring", RG_ROW_NAMES.esp);
  chain([[RG.esp.x1, RG.crest, RG.esp.y], [xE, RG.crest, 0]], "connector", RG_ROW_NAMES.wynd);
  // Undercliff, level from its west end to Gate Wynd, then on down to South Quay at RG.underEnd.
  const under = crag.filter((c) => c.under);
  chain(under.map((c) => [c.x, RG.under.z, RG.under.y] as [number, number, number]), "ring", RG_ROW_NAMES.under);
  chain([[under[under.length - 1].x, RG.under.z, RG.under.y], [RG.underEnd, RG.squay, 0]], "connector", RG_ROW_NAMES.under);
  // The south flank's rows, each from the first column whose crest stands at or over it to Gate Wynd.
  RG.south.forEach((r, i) => {
    chain(crag.filter((c) => c.crest! >= r.y).map((c) => [c.x, r.z, r.y] as [number, number, number]), "ring", RG_ROW_NAMES.south[i]);
  });
  // The foot's rows, the full width.
  chain([[W, RG.foot, 0], [E, RG.foot, 0]], "foot", RG_ROW_NAMES.foot);
  RG.footRows.forEach((z, i) => chain([[W, z, 0], [E, z, 0]], "foot", gateName.get(`z${z}`) ?? RG_ROW_NAMES.footRows[i]));
  // The columns: north of the crest down to the quay (by Undercliff where it reaches), and south
  // of it through every row it meets to the rim.
  for (const c of RG_COLS) {
    const name = colName(c.x), north: [number, number, number][] = [];
    if (c.crestNorth) north.push([c.x, RG.crest, c.crest!]);
    if (c.under) north.push([c.x, RG.under.z, RG.under.y]);
    if (c.north !== "none") north.push([c.x, RG.squay, 0], [c.x, RG.nquay, 0]);
    if (c.north === "bridge") north.push([c.x, RG.mid, 0], [c.x, N, 0]);
    if (north.length > 1) chain(north, "foot", name);
    const south: [number, number, number][] = [[c.x, c.crest === null ? RG.squay : RG.crest, c.crest ?? 0]];
    if (c.crest !== null) for (const r of RG.south) if (c.crest >= r.y) south.push([c.x, r.z, r.y]);
    for (const z of c.stations ?? []) south.push([c.x, z, 0]);
    south.push([c.x, RG.foot, 0], ...RG.footRows.map((z) => [c.x, z, 0] as [number, number, number]), [c.x, S, 0]);
    chain(south, "foot", name);
  }
  // The Shambles' lanes.
  const Sh = RG_SHAMBLES;
  for (const [z, name] of Sh.lanes) chain([[Sh.x0, z, 0], [Sh.mid.x, z, 0], [Sh.x1, z, 0]], "foot", name);
  chain([...Sh.lanes.map(([z]) => [Sh.mid.x, z, 0] as [number, number, number]), [Sh.mid.x, RG.foot, 0]], "foot", Sh.mid.name);
  for (const x of RG_BANK_COLS) chain([[x, N, 0], [x, RG.mid, 0], [x, RG.nquay, 0]], "foot", colName(x));
  // The gates: each on the rim at its old line, its street out to its old outer end. A gate's line
  // that meets no column or row at the rim runs in from it to the first street it meets.
  const gates: CityFileGate[] = [], outerOf: number[] = [], gateSegs: HdSeg[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${RG_ID}: gate ${i} is closed`);
    const inner: HdPt = g.dir === 0 ? [HD_RIM.x1, g.z] : g.dir === 2 ? [HD_RIM.x0, g.z] : g.dir === 1 ? [g.x, HD_RIM.z0] : [g.x, HD_RIM.z1];
    const known = L.nodes.some((n) => Math.abs(n.x - inner[0]) < 0.05 && Math.abs(n.z - inner[1]) < 0.05);
    const a = L.node(inner, 0), b = L.nodes.push({ x: g.x, z: g.z, y: 0 }) - 1;
    if (!known) {
      const dir: HdPt = g.dir === 0 ? [-1, 0] : g.dir === 2 ? [1, 0] : g.dir === 1 ? [0, 1] : [0, -1];
      // (East of the crag the east gates' lines run in to Hanover Square's line.)
      const stop = g.dir === 0 && g.z < RG.foot ? (s: HdSeg) => s.name === colName(xE) : (s: HdSeg) => s.role !== "gate";
      L.ray(inner, dir, stop, gateName.get(g.dir === 1 || g.dir === 3 ? `x${g.x}` : `z${g.z}`) ?? "");
    }
    outerOf.push(b);
    gateSegs.push({ a, b, role: "gate", name: F0.streets.find((s) => s.id === g.street)?.name ?? "" });
    gates.push({ id: g.id, street: -1, out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  L.crossings();
  const streets: HdSeg[] = [];
  for (const s of L.segs) { const ns = L.on(s); for (let i = 0; i + 1 < ns.length; i++) streets.push({ ...s, a: ns[i], b: ns[i + 1] }); }
  gateSegs.forEach((s, i) => { gates[i].street = streets.length; streets.push(s); });
  return { L, streets, gates, outerOf };
}

// ---- Blocks ------------------------------------------------------------------------------------
// A block's place: the river ("foot", water), a level block ("foot"), the castle rock (a tier block
// of band 1: the block that holds the keep, its upper row on the Esplanade and its lower row on
// Undercliff), or a tier block of band 0, whose upper faces are its level faces at its highest height and its lower faces
// those at its lowest (with one height only, its upper faces are none, and its row is its front).
function rgClassify(G: CityGraph, D: RgDraft, y: (n: number) => number): HdBlock[] {
  const lvl = (f: number) => { const st = G.streets[f >> 1]; return y(st.n0) === y(st.n1) ? y(st.n0) : NaN; };
  return G.blocks.map((B) => {
    const plateau = isPlateau(G, B, y);
    const ys = new Set(B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)]));
    if (B.water || ys.size === 1) return { kind: "foot", band: -1, upper: [], lower: [], plateau };
    if (inPoly(B.poly, RG.keep.x, RG.keep.z)) {
      const by = (name: string, h: number) => B.faces.filter((f) => D.streets[f >> 1].name === name && lvl(f) === h);
      return { kind: "tier", band: 1, upper: by(RG_ROW_NAMES.esp, RG.esp.y), lower: by(RG_ROW_NAMES.under, RG.under.y), plateau };
    }
    const level = B.faces.filter((f) => lvl(f) === lvl(f));
    if (!level.length) return { kind: "tier", band: 0, upper: [], lower: [], plateau };
    const hi = Math.max(...level.map(lvl)), lo = Math.min(...level.map(lvl));
    return { kind: "tier", band: 0, upper: hi > lo ? level.filter((f) => lvl(f) === hi) : [], lower: level.filter((f) => lvl(f) === lo), plateau };
  });
}

// ---- The twin --------------------------------------------------------------------------------
// The town drawn flat, as a format-1 city file with its districts, facilities and lots, and the
// blocks' places; its heights by node.
function rgTown() {
  const head = cityById(RG_ID);
  if (!head) throw new Error(`${RG_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = rgLayout(F0), L = D.L, notes: string[] = [];
  const G = new CityGraph();
  L.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) G.addStreet(s.a, s.b, { inCity: s.role !== "gate" });
  G.finish();
  const ys = L.nodes.map((n) => n.y), y = (n: number) => ys[n];
  // (The river's blocks, between the quays.)
  const water = G.blocks.map((B) => B.cz > RG.nquay && B.cz < RG.squay);
  G.blocks.forEach((B, i) => { if (water[i]) B.water = true; });
  const info = rgClassify(G, D, y), heights = new HillGround(G, { heights: ys });
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt);
  // Districts: the crag's terraces houses with shops among them, shops along the Esplanade and the
  // quays, the north bank's wharves industrial, downtown on the foot under the crag (RG_DOWNTOWN),
  // and the rest of the foot shops and houses with a park or two.
  const district: District[] = G.blocks.map((B, i) => {
    const I = info[i];
    if (water[i]) return "industrial";
    if (rgInShambles(B.cx, B.cz)) return "commercial";
    if (I.kind === "tier") return I.upper.some((f) => D.streets[f >> 1].name === RG_ROW_NAMES.esp) ? "commercial" : h(B, 0xd15) < 0.25 ? "commercial" : "residential";
    if (B.cz < RG.nquay) return h(B, 0xd15) < 0.6 ? "industrial" : "commercial";
    if (I.kind === "foot" && B.cx > RG_DOWNTOWN.x0 && B.cx < RG_DOWNTOWN.x1 && B.cz > RG_DOWNTOWN.z0 && B.cz < RG_DOWNTOWN.z1) return "downtown";
    if (B.cz < RG.foot + 120 && h(B, 0xd15) < 0.4) return "commercial";
    return h(B, 0xd16) < 0.1 ? "park" : h(B, 0xd15) < 0.3 ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined);
  // The steam brewery, the town's one site (src/facilities.ts siteLayout: in a themed city every
  // other facility is at the kerb): on the level block with room for a dock nearest RG_BREWERY.
  const works = STYLES.victorian.theme!.landmark as FacilityId;
  const sited = G.blocks.filter((B, i) => !water[i] && info[i].kind === "foot" && info[i].plateau && B.anchor && G.drivable(B.anchor.face) && district[i] !== "park");
  const brewery = sited.sort((p, q) => Math.hypot(p.cx - RG_BREWERY[0], p.cz - RG_BREWERY[1]) - Math.hypot(q.cx - RG_BREWERY[0], q.cz - RG_BREWERY[1]))[0];
  if (brewery) { district[brewery.id] = "industrial"; facility[brewery.id] = works; } else notes.push("no block for the steam brewery");
  // The Ryder lots, at the kerb like every other facility here: one on the north bank's wharves
  // and one on the east foot, each on the level block nearest its point in RG_RENTAL.
  for (const at of RG_RENTAL) {
    const B = sited.filter((C) => !facility[C.id]).sort((p, q) => Math.hypot(p.cx - at[0], p.cz - at[1]) - Math.hypot(q.cx - at[0], q.cz - at[1]))[0];
    if (B) { district[B.id] = "industrial"; facility[B.id] = "rentalLot"; } else notes.push(`no block for a Ryder lot by ${at}`);
  }
  for (const [at, id] of RG_TRADES) { const B = G.blocks.find((q) => inPoly(q.poly, at[0], at[1])); if (B && !facility[B.id]) facility[B.id] = id; else notes.push(`no block for a ${id} at ${at}`); }
  const tries = G.blocks.map(() => 0), rows: ({ rd: number; depth: number } | undefined)[] = [];
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = L.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}), ...(rgLane(s.name, L.nodes[s.a].x, (L.nodes[s.a].z + L.nodes[s.b].z) / 2) && L.nodes[s.a].x === L.nodes[s.b].x || RG_SHAMBLES.lanes.some(([, l]) => l === s.name) ? { tags: ["scenic"] as StreetTag[] } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      if (water[i]) return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], water: true as const, outside: true as const };
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], (id) => id !== works);
      const own = info[i].kind === "tier" ? hdTierLots(G, B, info[i], district[i], key, false, heights, new Set(), true) : null;
      if (own) rows[i] = own;
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(own ? { lots: own.lots } : {}) };
    });
    return { format: 1, id: RG_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // (Millbrook drops the lots its old bank model does not hold level, tools/hillbank.ts; Ravensgate
  // has no such model, and the height field's checks F1 and F3 hold each lot level.)
  return { twin: fileOfTwin(), info, ys, D, plaza: -1, key, F0, notes, rows, works };
}

// ---- The checks --------------------------------------------------------------------------------
// What is wrong with the drafted file, read back as `P`, and what the report says of it: the gates;
// 1, the junctions' heights; 2, level rows and every street within maxRise; 4, the brewery's site on
// a plateau and every other block at the kerb; 6, the tier blocks' lots; 8, every block deliverable
// on the flat twin deliverable on the hill; and with `written`, 9 to 11 and F1 to F9
// (tools/hilltown.ts).
function rgCheck(P: CityPlan, T: ReturnType<typeof rgTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], D = T.D, y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  for (const n of G.nodes) {
    if (n.y < 0 || n.y > HILL_PEAK || n.y !== Math.round(n.y)) problems.push(`node ${n.id}: height ${n.y}`);
    const onRim = n.x <= HD_RIM.x0 + 0.01 || n.x >= HD_RIM.x1 - 0.01 || n.z <= HD_RIM.z0 + 0.01 || n.z >= HD_RIM.z1 - 0.01;
    if (onRim && n.y !== 0) problems.push(`node ${n.id}: on or outside the rim at ${n.y}`);
    if (n.y > 0 && n.arms.length === 2 && n.arms.every((a) => G.streets[a.street].n0 !== G.streets[a.street].n1 && y(G.streets[a.street].n0) === y(G.streets[a.street].n1))) problems.push(`node ${n.id}: a bend of two level arms at ${n.y} m`);
  }
  let steep = 0, slack = Infinity;
  for (const st of G.streets) {
    const s = D.streets[st.id], y0 = y(st.n0), y1 = y(st.n1);
    if ((s.role === "ring" || s.role === "rim" || s.role === "foot") && y0 !== y1) problems.push(`street ${st.id} (${s.name}): not level`);
    const E = Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), cap = maxRise(E, HILL_GRADE), rise = Math.abs(y1 - y0);
    if (rise > cap + 1e-9) problems.push(`street ${st.id} (${s.name}): rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
    if (rise > 0) { slack = Math.min(slack, cap - rise); for (let u = 0.02; u < 1; u += 0.02) steep = Math.max(steep, Math.abs(gr.grade(st.id, st.len * u))); }
  }
  facts.push(`Steepest grade ${(steep * 100).toFixed(1)}%; least slack under maxRise ${slack.toFixed(2)} m.`);
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    if (B.water) return;
    const I = T.info[i], L = siteLayout(P, B.kx, B.kz), flat = isPlateau(G, B, y);
    kinds.set(`${I.kind} ${L.kind}`, (kinds.get(`${I.kind} ${L.kind}`) ?? 0) + 1);
    if (L.kind !== "kerb" && !flat) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
    if (L.kind !== "kerb" && facilityAt(P, B.kx, B.kz) !== T.works) problems.push(`block ${B.kx},${B.kz}: a ${L.kind} for ${facilityAt(P, B.kx, B.kz)}`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}; ${G.blocks.filter((B) => B.water).length} of the river.`);
  const wb = G.blocks.find((B) => facilityAt(P, B.kx, B.kz) === T.works);
  facts.push(wb ? `The steam brewery: block ${wb.kx},${wb.kz}, its site ${siteLayout(P, wb.kx, wb.kz).kind}.` : "No steam brewery.");
  if (!wb) problems.push("no steam brewery");
  // 6. The tier blocks' lots: each on a level face of its block's upper or lower level, 12 to 20 m
  //    deep; and every sloping land block answered by the height field once written.
  let lots = 0, tiers = 0;
  const bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const I = T.info[i], own = P.fileLots(B.id) ?? [];
    if (written && hdSloped(G, gr, B) && !gr.sloped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and the height field does not answer it`);
    if (I.kind !== "tier") { if (own.length) problems.push(`block ${B.kx},${B.kz}: hand-shaped lots off the tiers`); return; }
    tiers++; lots += own.length;
    if (!own.length) bare.push(`${B.kx},${B.kz} (${(T.rows[i]?.depth ?? 0).toFixed(1)} m deep, ${I.upper.length} upper and ${I.lower.length} lower faces)`);
    for (const l of own) {
      const f = lotFace(l);
      if (!I.upper.includes(f) && !I.lower.includes(f)) problems.push(`tier block ${B.kx},${B.kz}: a lot off its level faces`);
      if (!gr.levelFace(f)) problems.push(`tier block ${B.kx},${B.kz}: a lot on a face that climbs`);
      if (l.depth < HD_ROW[0] || l.depth > HD_ROW[1]) problems.push(`tier block ${B.kx},${B.kz}: a lot ${l.depth} m deep`);
    }
  });
  facts.push(`Tier blocks ${tiers}, with ${lots} lots; ${bare.length} without (${bare.join(" ") || "none"}).`);
  // 8. Every block deliverable on the flat twin is deliverable on the hill.
  const k = ([x, z]: [number, number]) => `${x},${z}`, Dh = deliverableBlocks(P), flat = deliverableBlocks(P, FLAT), keys = new Set(Dh.keys.map(k));
  for (const b of flat.keys) if (!keys.has(k(b))) problems.push(`block ${k(b)}: not deliverable on the hill for every truck class`);
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${Dh.tractor.length} to a tractor-trailer.`);
  const short = G.streets.filter((st) => st.inCity && st.len < 30).map((st) => `${st.id} ${D.streets[st.id].name} ${st.len.toFixed(1)} m`);
  const small = G.blocks.filter((B) => !B.water && B.area < 1500).map((B) => `${B.kx},${B.kz} ${Math.round(B.area)} m²`);
  facts.push(`Streets under 30 m: ${short.join(", ") || "none"}. Blocks under 1,500 m²: ${small.join(", ") || "none"}.`);
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [rgKeepHold()])); hdHouseChecks(P, problems, facts); hdReadBack(P, written, problems, false); }
  return { problems, facts };
}

// Run as a tool: make ravensdraft [WRITE=1] [ARGS=--check].
const rgProc = (globalThis as any).process;
if (/ravensdraft\.mjs$/.test(rgProc.argv[1] ?? "")) {
  let T: ReturnType<typeof rgTown> | null = null;
  const town = () => (T ??= rgTown());
  runHillTool({
    id: RG_ID, style: STYLES.victorian, tool: "ravensdraft", base: "ravensgate",
    header: [`// Ravensgate, a Victorian hill town (docs/long-day-cities.md). Written by tools/ravensdraft.ts from its spec, which`, `// overwrites it (make ravensdraft WRITE=1): change the spec there.`],
    draft: town,
    holds: [rgKeepHold()],
    // (The castle's block, its rock under the keep, is left a crag: few trees, and rocks on its steeps.)
    crag: (B) => inPoly(B.poly, RG.keep.x, RG.keep.z) ? RG_CRAG_PASS : null,
    check: (P, written) => rgCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return `${town().F0.name} (${RG_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/ravensdraft.ts: ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, the Esplanade at ${RG.esp.y} m.`; },
  });
}
