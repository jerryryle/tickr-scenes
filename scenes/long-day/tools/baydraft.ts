// This tool draws Twin Peaks Bay, the coastal hill town, from its spec below, and writes its city file
// and its contents (docs/long-day-cities.md, "Hill towns"). Two steep peaks stand side by side over the
// bay, West Peak at 70 m and East Peak at 65 m, with a saddle at 34 m between them. North of
// them a knoll at 31 m stands on each side of a level bench at 17 m. A level waterfront at 0 runs along the
// shore on the south. Docks stand on the bench and on the waterfront, so the truck's loads go over the hills.
//
// The streets are a grid of columns (TP_COLS) and rows (TP_ROWS), about 100 m apart, so each flight of
// a climbing street rises 14 to 18 m. The contours round the peaks are square to the grid, so on
// a flank either the rows or the columns are level, and every block keeps a level face for its
// lots and the truck's stops. Serpentine St, a winding road (tools/hillroads.ts), comes down the bay side
// of West Peak in six bends. The 10 gates keep their ids, outer ends and directions.
//
// Run it with make baydraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/baydraft/baydraft-coastal-twin-peaks-bay.txt (tools/hilltown.ts runHillTool), and the plan's
// outline to build/baydraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { arcOf, insidePoint } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { HillGround } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { CityOutline } from "../src/outline.ts";
import { hash2 } from "../src/rng.ts";
import type { CityContents } from "./cityfiles.ts";
import type { Recipe } from "../src/contents.ts";
import { hrCheck, hrCross, hrLamps, hrLots, hrRoad, hrSvg, hrTower } from "./hillroads.ts";
import type { HrDraft, HrRole, HrStreet } from "./hillroads.ts";
import { HD_RIM, hdBackDist, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRecipePts, hdRoofs, hdSites, hdSloped, hdTreeByHouse, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

const TP_ID = "coastal-twin-peaks-bay";
const tpProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// TP_STEPS holds each peak's contours, from the foot (0) to its crown (4).
const TP_STEPS = { west: [0, 17, 34, 52, 70], east: [0, 17, 34, 50, 65] };
// TP_COLS holds the columns, west to east: each one's x, its peak, its contour there, and its heights on
// the row over the northern knolls and the bench between them, and on the north rim. The saddle is the column at x 29, whose
// contour is 2 on both sides. A column is spaced from the next by what its step climbs at HILL_GRADE.
const TP_COLS: { x: number; name: string; peak: "west" | "east"; c: number; crest: number; rim: number | null }[] = [
  { x: -711, name: "West Road", peak: "west", c: 0, crest: 0, rim: 0 },
  { x: -606, name: "Cypress Ave", peak: "west", c: 1, crest: 17, rim: 0 },
  { x: -503, name: "Pelican Ave", peak: "west", c: 2, crest: 31, rim: 0 },
  { x: -396, name: "Juniper Ave", peak: "west", c: 3, crest: 31, rim: 0 },
  { x: -289, name: "Powder St", peak: "west", c: 4, crest: 17, rim: null },
  { x: -185, name: "Larkspur Ave", peak: "west", c: 4, crest: 17, rim: 0 },
  { x: -78, name: "Monterey Ave", peak: "west", c: 3, crest: 17, rim: 17 },
  { x: 29, name: "Saddle St", peak: "west", c: 2, crest: 17, rim: 17 },
  { x: 128, name: "Sausal Ave", peak: "east", c: 3, crest: 17, rim: 17 },
  { x: 223, name: "Laurel Ave", peak: "east", c: 4, crest: 17, rim: 17 },
  { x: 327, name: "Signal St", peak: "east", c: 4, crest: 17, rim: 17 },
  { x: 422, name: "Heron Ave", peak: "east", c: 3, crest: 31, rim: 12 },
  { x: 521, name: "Marina Ave", peak: "east", c: 2, crest: 31, rim: 0 },
  { x: 624, name: "Dune Ave", peak: "east", c: 1, crest: 17, rim: 0 },
  { x: 729, name: "East Road", peak: "east", c: 0, crest: 0, rim: 0 },
];
// TP_ROWS holds the rows, north to south: each one's z, its contour, and where it meets the west and east
// rims when that is at a gate off its own line, and its height at the west rim when that is not 0.
const TP_ROWS: { z: number; name: string; c: number | "crest" | "knollFoot"; west?: number; east?: number; westY?: number }[] = [
  { z: -606, name: "Aloe St", c: "knollFoot" },
  { z: -505, name: "Belvedere St", c: "crest", west: -531, east: -531 },
  { z: -410, name: "Cove St", c: 1, westY: 17 },
  { z: -307, name: "Driftwood St", c: 2, westY: 17 },
  { z: -200, name: "Eucalyptus St", c: 3, east: -231, westY: 17 },
  { z: -93, name: "Fog St", c: 4, west: -51 },
  { z: 13, name: "Grandview St", c: 4, east: 9 },
  { z: 120, name: "Harbor View St", c: 3 },
  { z: 227, name: "Ivy St", c: 2, east: 189 },
  { z: 330, name: "Jetty St", c: 1, westY: 17 },
  { z: 433, name: "Kelp St", c: 0 },
  { z: 508, name: "Lighthouse St", c: 0, west: 489 },
];
const TP_KNOLL_FOOT = 17;
// The north gates stand off their columns' lines, which bend to them at the rim.
const TP_NORTH: Record<number, number> = { [-503]: -531, [-185]: -231, [521]: 549 };
// The last street follows the shore, its middle TP_PROM m in from the shore line (CityPlan.shore takes a
// pavement's back within 10 m of it for the shore).
const TP_PROM = 12;
// Serpentine St leaves West Peak's crown at the column at `x` and meets the row two contours down at `x2`,
// where its own column runs on to the shore. It takes the place of the columns at `x` and `x3` there,
// and of the row between from `x0` to `x3`.
const TP_WIND = { name: "Serpentine St", x0: -289, x: -185, x2: -123, x3: -78, z0: 13, z1: 120, z2: 227, r: 25, by: [[-185, 62], [-123, 62], [-123, 120], [-185, 120], [-185, 178], [-123, 178]] as HdPt[] };
// The waterfront's blocks below z 433 are split by two more columns.
const TP_BAND = [-210, -50];
// The cable lines, each a column's whole straight run from the shore over a peak to `z0`. A cable car
// stands and turns round on the last street at each end, which is level.
const TP_CABLES = [{ x: -289, z0: -505 }, { x: 29, z0: -505 }, { x: 327, z0: -505 }];
// Houses on the slopes between the rows of lots stand within `near` m of a pavement, `gap` m apart.
const TP_HOUSES = { near: 40, gap: 2.5 };
// Serpentine St shows from the bay: in TP_CLEAR, round it and 30 m down the slope from it, no bank house
// or tree stands, and low flowers grow in rows TP_FLOWERS.row m apart beside the road and between its bends.
const TP_CLEAR: HdPt[] = [[-214, 18], [-94, 18], [-94, 208], [-214, 208]];
const TP_FLOWERS = { row: 6.5, step: 1.7, off: 1.6, r: [0.75, 1.1], colors: [0xe0559a, 0xf2f0ea, 0x7a6fd0, 0xf2b632, 0xd8404a, 0x4f8f3a, 0x4f8f3a] };
// The lamps on its bends stand behind the pavement's back, where a truck's nose does not sweep.
const TP_LAMP = 7.6;
// The shopping streets: the blocks on both sides of each, between its two ends.
const TP_SHOPS: [HdPt, HdPt][] = [[[-78, 227], [128, 227]], [[521, 13], [521, 227]]];
// The parks, level blocks with a pavilion on each street. The first is West Peak's crown, where the view tower stands.
const TP_PARKS: [number, number, FacilityId][] = [[-237, -40, "weddingVenue"], [-342, 470, "countyFair"], [-131, -457, "greenhouse"], [275, -457, "pettingZoo"]];
// The towers' floors: downtown's on the level and on its slope, at most `view` on the level beside
// Saddle St, whose view of the bay they frame, and East Peak's crown's.
const TP_FLOORS = { level: [6, 17], slope: [4, 7], crown: [4, 7], view: 9, viewX: 29, viewOff: 30 };
// Downtown is the waterfront and the lowest slope between these two columns.
const TP_DOWNTOWN = { x0: -123, x1: 223, z0: 330, z1: 508 };
// The freight stands on both sides of the peaks, and the Ryder lot north of them, at TP_RENTAL.
// TP_BENCH is what the other plateaus on the northern bench hold, and TP_BAY what the waterfront's hold east of TP_BAY_X.
const TP_RENTAL: HdPt = [78, -658], TP_BAY_X = -60;
// The groceries stand on the slopes within a tractor-trailer load's reach of the bench and of the bay, and one on East Peak's far flank.
const TP_GROCERS: HdPt[] = [[78, -250], [-24, -250], [175, 278], [475, 66], [-240, -150], [475, -150]];
const TP_BENCH: FacilityId[] = ["dc", "coldStorage", "furnitureWh", "parcelHub"];
const TP_BAY: FacilityId[] = ["applianceWh", "dc", "bottling", "medicalDC", "lumberYard", "foodServiceWh", "furnitureWh", "motoDepot"];
const TP_HOMES = 50, TP_HOME: FacilityId[] = ["residence", "apartment"];
// TP_UPPER is the freight sent out from the kerb on West Peak's seaward flank, near the west gates. Its
// blocks have lots on their high streets only, so that the truck loads up there.
const TP_UPPER: [number, number, FacilityId][] = [[-658, 380, "furnitureWh"], [-555, 380, "applianceWh"], [-658, 278, "farmCoop"], [-658, -146, "brewery"], [-658, 66, "farmCoop"]];

// ---- Drawing the plan ------------------------------------------------------------------------
function tpLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrStreet[] = [], at = new Map<string, number>(), bends: string[] = [], notes: string[] = [];
  const W = HD_RIM.x0, E = HD_RIM.x1, N = HD_RIM.z0, sea = new CityOutline(F0.sea!), shoreZ = (x: number) => hdCm(HD_RIM.z1 - sea.shore(x) - TP_PROM);
  const node = (x: number, z: number, y: number) => {
    const k = `${x},${z}`, i = at.get(k);
    if (i !== undefined) { if (nodes[i].y !== y) throw new Error(`junction at ${k}: heights ${nodes[i].y} and ${y}`); return i; }
    nodes.push({ x, z, y, joint: false });
    at.set(k, nodes.length - 1);
    return nodes.length - 1;
  };
  const street = (a: number, b: number, name: string, role: HrRole = nodes[a].y === nodes[b].y ? "level" : "climb") => streets.push({ a, b, role, name, bend: 0 }) - 1;
  const line = (pts: [number, number, number][], name: string) => { const ns = pts.map((p) => node(...p)); for (let i = 0; i + 1 < ns.length; i++) street(ns[i], ns[i + 1], name); };
  // A junction's height is the lower contour of its column and its row.
  const X = TP_WIND, height = (c: typeof TP_COLS[number], r: typeof TP_ROWS[number]) => {
    if (c.x === W) return r.westY ?? 0;
    if (c.x === E) return 0;
    return r.c === "crest" ? c.crest : r.c === "knollFoot" ? TP_KNOLL_FOOT : TP_STEPS[c.peak][Math.min(c.c, r.c)];
  };
  // Whether the grid's junction at (x, z) is drawn: from Serpentine St's foot south its own column
  // stands in for the two beside it, and nothing stands inside its block.
  const drawn = (x: number, z: number) => !(x === X.x && z > X.z0) && !(x === X.x3 && z > X.z1);
  const own = { ...TP_COLS.find((c) => c.x === X.x)!, x: X.x2, name: X.name };
  const gridCols = (z: number) => [...TP_COLS.filter((c) => drawn(c.x, z)), ...(z >= X.z2 ? [own] : [])].sort((a, b) => a.x - b.x);
  for (const r of TP_ROWS) {
    const pts = gridCols(r.z).map((c): [number, number, number] => [c.x, c.x === W ? r.west ?? r.z : c.x === E ? r.east ?? r.z : r.z, height(c, r)]);
    if (r.z >= 433) for (const x of TP_BAND) pts.push([x, r.z, 0]);
    pts.sort((a, b) => a[0] - b[0]);
    if (r.z === X.z1) { line(pts.filter((p) => p[0] <= X.x0), r.name); line(pts.filter((p) => p[0] >= X.x3), r.name); } else line(pts, r.name);
  }
  for (const c of [...TP_COLS, own]) {
    if (c.x === W || c.x === E) continue;
    const pts = TP_ROWS.filter((r) => (c === own ? r.z >= X.z2 : drawn(c.x, r.z))).map((r): [number, number, number] => [c.x, r.z, height(c, r)]);
    if (c !== own && c.rim !== null) pts.unshift([TP_NORTH[c.x] ?? c.x, N, c.rim]);
    if (pts[pts.length - 1][1] === 508) pts.push([c.x, shoreZ(c.x), 0]);
    line(pts, c.name);
  }
  for (const x of TP_BAND) line([[x, 433, 0], [x, 508, 0], [x, shoreZ(x), 0]], x < X.x2 ? "Cannery St" : "Custom House St");
  // The rims and the shore.
  const rimZ = (side: "west" | "east") => [N, ...TP_ROWS.map((r) => r[side] ?? r.z), shoreZ(side === "west" ? W : E)];
  // (The east gates at 9, -231, 189 and -531 and the west ones at -531, -51 and 489 are all on rows.)
  line(rimZ("west").map((z, i) => [W, z, TP_ROWS[i - 1]?.westY ?? 0]), "West Road");
  line(rimZ("east").map((z) => [E, z, 0]), "East Road");
  line(TP_COLS.filter((c) => c.rim !== null).map((c) => [TP_NORTH[c.x] ?? c.x, N, c.rim!]), "North Road");
  line([...gridCols(508).map((c) => c.x), ...TP_BAND].sort((a, b) => a - b).map((x) => [x, shoreZ(x), 0]), "The Promenade");
  hrRoad({ nodes, streets, bends, notes }, node(X.x, X.z0, 70), node(X.x2, X.z2, 34), X.name, X.by.map(([x, z]) => [x, z, X.r]));
  // The gates: each on the rim at its old line, its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${TP_ID}: gate ${i} is closed`);
    const ix = g.dir === 0 ? E : g.dir === 2 ? W : g.x, iz = g.dir === 1 ? N : g.z;
    if (!at.has(`${ix},${iz}`)) throw new Error(`gate ${g.id}: no junction at ${ix}, ${iz}`);
    const inner = node(ix, iz, 0), outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends, notes };
}
// Whether street s lies on a cable line.
const tpCable = (D: HrDraft, s: HrStreet) => s.role !== "gate" && TP_CABLES.some((c) => D.nodes[s.a].x === c.x && D.nodes[s.b].x === c.x && Math.min(D.nodes[s.a].z, D.nodes[s.b].z) >= c.z0);

// ---- The twin --------------------------------------------------------------------------------
// tpTown gives the town drawn flat, as a format-1 city file with its districts, facilities and lots, with
// the blocks' places and the nodes' heights beside it.
function tpTown() {
  const head = cityById(TP_ID);
  if (!head) throw new Error(`${TP_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = tpLayout(F0), notes = D.notes;
  const G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) { const a = D.nodes[s.a], b = D.nodes[s.b]; G.addStreet(s.a, s.b, { ...(s.bend ? arcOf(a.x, a.z, b.x, b.z, s.bend) : {}), inCity: s.role !== "gate" }); }
  G.finish();
  D.nodes.forEach((n, i) => { if (n.joint !== G.nodes[i].joint) notes.push(`node ${i} at ${n.x}, ${n.z}: ${n.joint ? "its road's bend is not smooth" : "a junction taken for a bend"}`); });
  const heights = new HillGround(G, { heights: D.nodes.map((n) => (n.joint ? 0 : n.y)) });
  const ys = D.nodes.map((n, i) => (n.joint ? hdCm(heights.node(i)) : n.y)), y = (n: number) => ys[n];
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), base = (B: CBlock) => Math.min(...B.faces.map((f) => Math.min(y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1))));
  const downtown = (B: CBlock) => B.cx > TP_DOWNTOWN.x0 && B.cx < TP_DOWNTOWN.x1 && B.cz > TP_DOWNTOWN.z0 && B.cz < TP_DOWNTOWN.z1;
  // A park stands on West Peak's crown and offices on East Peak's. Shops stand along TP_SHOPS, in half
  // the saddle's blocks and on the rest of the waterfront, and houses on the slopes.
  const parks = new Map(TP_PARKS.map(([x, z, id]) => [G.blocks.find((B) => inPoly(B.poly, x, z))!.id, id]));
  const shops = new Set(TP_SHOPS.flatMap(([[x0, z0], [x1, z1]]) => G.blocks.filter((B) => B.faces.some((f) => { const st = G.streets[f >> 1], a = G.nodes[st.n0], c = G.nodes[st.n1]; return [a, c].every((n) => n.x >= x0 && n.x <= x1 && n.z >= z0 && n.z <= z1); })).map((B) => B.id)));
  const district: District[] = G.blocks.map((B) => {
    if (parks.has(B.id)) return "park";
    if (downtown(B) || base(B) === TP_STEPS.east[4]) return "downtown";
    if (B.cz > 433 || shops.has(B.id)) return "commercial";
    if (B.cz > -307 && B.cz < 227 && B.cx > -78 && B.cx < 128) return h(B, 0xd15) < 0.5 ? "commercial" : "residential";
    return "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map((B) => parks.get(B.id));
  // The Ryder lot and TP_BENCH take the northern bench's plateaus, and TP_BAY the waterfront's.
  const sited = G.blocks.filter((B) => info[B.id].plateau && B.inCity && !parks.has(B.id) && B.anchor && G.drivable(B.anchor.face)).sort((p, q) => h(p, 0x51e) - h(q, 0x51e));
  const set = (B: CBlock | undefined, id: FacilityId) => { if (!B) { notes.push(`no block for the ${id}`); return; } district[B.id] = "industrial"; facility[B.id] = id; };
  const bench = sited.filter((B) => B.cz < 0), bay = sited.filter((B) => B.cz > 0 && B.cx > TP_BAY_X), off = (B: CBlock) => Math.hypot(B.cx - TP_RENTAL[0], B.cz - TP_RENTAL[1]);
  const lot = bench.slice().sort((p, q) => off(p) - off(q))[0];
  set(lot, "rentalLot");
  bench.splice(bench.indexOf(lot), 1);
  TP_BENCH.forEach((id) => set(bench.shift(), id));
  TP_BAY.forEach((id) => set(bay.shift(), id));
  notes.push(`${sited.length} plateaus, ${bench.length} left on the bench and ${bay.length} on the waterfront`);
  const upper = new Set(TP_UPPER.map(([x, z, id]) => { const B = G.blocks.find((b) => inPoly(b.poly, x, z))!; district[B.id] = "commercial"; facility[B.id] = id; return B.id; }));
  // A tractor-trailer takes its pallets to groceries at the kerb. One with no room there moves to another slope.
  const grocer = (B: CBlock | undefined) => { if (B) { district[B.id] = "commercial"; facility[B.id] = "grocery"; } };
  const slopes = G.blocks.filter((B) => info[B.id].kind === "tier" && !downtown(B) && !facility[B.id]).sort((p, q) => h(p, 0x9c0) - h(q, 0x9c0));
  for (const [x, z] of TP_GROCERS) grocer(G.blocks.find((B) => inPoly(B.poly, x, z)));
  // A block beside a crown has its stops on the crown's street alone: the truck goes over the top. A
  // park's lots are its pavilions', one in the middle of each street.
  const lotsOf = (B: CBlock): CityFileLot[] => {
    if (parks.has(B.id)) return B.faces.map((f) => { const m = (G.faceA0(f) + G.faceA1(f)) / 2; return { street: f >> 1, side: (f & 1) === 0 ? "r" as const : "l" as const, a0: hdCm(m - 4), a1: hdCm(m + 4), depth: 6.5 }; });
    const ls = hrLots(G, heights, B, district[B.id], key).filter((l) => !upper.has(B.id) || y(G.streets[l.street].n0) > 5), at = (l: CityFileLot) => y(G.streets[l.street].n0), hi = Math.max(...ls.map(at));
    return hi === TP_STEPS.west[4] || hi === TP_STEPS.east[4] ? ls.map((l) => (at(l) < hi ? { ...l, back: true as const } : l)) : ls;
  };
  // Homes take deliveries only on blocks that reach TP_HOMES m, so a load from the bay or the bench goes up a peak.
  const top = (B: CBlock) => Math.max(...B.faces.map((f) => Math.max(y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1))));
  const tries = G.blocks.map(() => 0), kerbOk = (B: CBlock) => (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot" && (top(B) >= TP_HOMES || !TP_HOME.includes(id));
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.bend ? { bend: s.bend } : {}), ...(s.name ? { name: s.name } : {}), ...(tpCable(D, s) ? { tags: ["cable" as const] } : s.role === "road" ? { tags: ["scenic" as const] } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], kerbOk(B));
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(info[i].kind === "tier" || upper.has(i) || parks.has(i) ? { lots: lotsOf(B) } : {}) };
    });
    return { format: 1, id: TP_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: F0.sea, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility is its district's draw, at the kerb (siteLayout) on every block not on a
  // plateau: a block whose draw is a site there draws again, and after eight draws it turns
  // residential. (A level block of shops or offices may have its garage off a plateau whatever it draws.) A grocery with no room at the kerb goes to the next slope.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${siteLayout(P, B.kx, B.kz).kind}`;
      if (facility[i]) { facility[i] = undefined; grocer(slopes.shift()); }
      else if (district[i] !== "residential" && round > 8) district[i] = "residential";
      else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  notes.push(`bends' radii (m): ${D.bends.join("; ")}`);
  return { twin: fileOfTwin(), info, ys, D, G, plaza: -1, key, F0, notes };
}

// ---- What the town adds -----------------------------------------------------------------------
// tpDress changes the rules' contents to the town's own. Each lot's house becomes a row of touching
// houses, where its lot is deep enough for them, and each tower takes its floors from TP_FLOORS. It adds
// the view tower, Serpentine St's flowers and the lamps on its bends.
function tpDress(P: CityPlan, C: CityContents, T: ReturnType<typeof tpTown>) {
  const G = P.graph, X = TP_FLOORS;
  for (const B of G.blocks) {
    const rows = C.blocks.get(B.id);
    if (!rows) continue;
    const quads: HdPt[][] = [], level = T.info[B.id].kind === "foot", crown = P.district(B.kx, B.kz) === "downtown" && B.cz < 0;
    const out = rows.map((r, i): Recipe => {
      const rect = r.rect as number[] | undefined, h = (k: number) => hash2(B.kx, B.kz, i, 0x70e + k);
      if (r.k !== "lotBuilding" || !rect || !r.at) return r;
      if (r.use === "house" && rect[3] > 10.3) {
        // (The rules' house stands 1.1 m in from its lot's sides, and its back is 10.4 m in where the lot
        // reaches so far: tools/ruleblocks.ts buildLots. The row fills its lot up to its neighbour's, and
        // stops 0.3 m short where there is none, on ground the field holds level.)
        const meets = (x: number, k: 0 | 2) => rows.some((o) => o !== r && o.use === "house" && o.side === r.side && Math.abs((o.rect as number[])[k] - x) < 2.25);
        const row: Recipe = { ...r, use: "row", rect: [hdCm(rect[0] - (meets(rect[0], 2) ? 1.1 : 0.8)), 1.2, hdCm(rect[2] + (meets(rect[2], 0) ? 1.1 : 0.8)), 11.2], floors: 2 };
        quads.push(hdRecipePts(row, ...(row.rect as [number, number, number, number])).slice(0, 4));
        return row;
      }
      if (r.use !== "tower") return r;
      const [x] = hdRecipePts(r, rect[0], rect[1], rect[2], rect[3])[4], [lo, hi] = crown ? X.crown : level ? X.level : X.slope;
      return { ...r, floors: Math.min(lo + Math.floor(h(0) * (hi - lo + 1)), Math.abs(x - X.viewX) < X.viewOff ? X.view : hi) };
    });
    C.blocks.set(B.id, out.filter((r) => !hdTreeByHouse(r, quads)));
  }
  const top = TP_PARKS[0], B = G.blocks.find((b) => inPoly(b.poly, top[0], top[1]))!;
  hrTower(P, C, [B.cx, B.cz], "viewTower", 17);
  const F = TP_FLOWERS, zs = TP_CLEAR.map((p) => p[1]), xs = TP_CLEAR.map((p) => p[0]);
  for (let z = Math.min(...zs) + 4, j = 0; z < Math.max(...zs); z += F.row, j++) for (let x = Math.min(...xs) + 18, i = 0; x < Math.max(...xs); x += F.step, i++) {
    const h = (k: number) => hash2(i, j, P.seed, 0xf10 + k), r = hdCm(F.r[0] + (F.r[1] - F.r[0]) * h(0)), zz = z + (h(1) - 0.5) * 0.8;
    const b = G.blockAt(x, zz);
    if (!b || T.info[b.id].kind !== "tier" || i % 9 === 8 || b.faces.some((f) => hdBackDist(G, f, x, zz) < F.off)) continue;
    // (A colour runs along a row for a few clumps.)
    C.blocks.get(b.id)!.push({ k: "flowers", at: [hdCm(x), hdCm(zz), 0], x: 0, z: 0, r, c: F.colors[Math.floor(hash2(Math.floor(i / 3), j, P.seed, 0xf1c) * F.colors.length)] });
  }
  hrLamps(P, C, TP_LAMP);
}

// ---- The checks --------------------------------------------------------------------------------
// tpCheck finds what is wrong with the drafted file, read back as `P`: the checks every town with a winding road has
// (tools/hillroads.ts hrCheck), the town's own below, and with `written`, 9 to 11 and F1 to F9 (tools/hilltown.ts).
function tpCheck(P: CityPlan, T: ReturnType<typeof tpTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written), id = ([x, z]: [number, number]) => `${x},${z}`, hill = new Set(Dh.keys.map(id));
  const left = G.blocks.filter((B) => !hill.has(`${B.kx},${B.kz}`)).map((B) => `${B.cx.toFixed(0)},${B.cz.toFixed(0)}`);
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${Dh.tractor.length} to a tractor-trailer; not delivered to: ${left.join(" ") || "none"}.`);
  // Every block has a level face.
  for (const B of G.blocks) if (B.inCity && !B.faces.some((f) => P.ground.levelFace(f))) problems.push(`block at ${B.cx.toFixed(0)}, ${B.cz.toFixed(0)}: no level face`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  // The cable lines, from the streets the file tags: each is two or more straight streets end to end, and the
  // last at each end is level.
  const tagged = G.streets.filter((st) => st.tags.cable), lines: string[] = [];
  for (const st of tagged) if (st.k !== 0) problems.push(`street ${st.id} (${st.name}): a cable street that bends`);
  for (const c of TP_CABLES) {
    const run = tagged.filter((st) => G.nodes[st.n0].x === c.x && G.nodes[st.n1].x === c.x), z = (st: typeof run[number]) => [G.nodes[st.n0].z, G.nodes[st.n1].z].sort((p, q) => p - q);
    run.sort((p, q) => z(p)[0] - z(q)[0]);
    if (run.length < 2) { problems.push(`the cable line at x ${c.x} has ${run.length} streets, under 2`); continue; }
    for (let i = 1; i < run.length; i++) if (z(run[i])[0] !== z(run[i - 1])[1]) problems.push(`the cable line at x ${c.x} is broken at z ${z(run[i])[0]}`);
    for (const st of [run[0], run[run.length - 1]]) if (P.ground.node(st.n0) !== P.ground.node(st.n1)) problems.push(`the cable line at x ${c.x} ends on a street that climbs (${st.id})`);
    lines.push(`x ${c.x}, z ${z(run[0])[0]} to ${z(run[run.length - 1])[1]} (${run.length} streets)`);
  }
  facts.push(`Cable lines: ${lines.join("; ")}.`);
  if (P.shore.length < 12) problems.push(`the shore has only ${P.shore.length} stretches of the town's edge`);
  facts.push(`The shore has ${P.shore.length} stretches.`);
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts)); hdHouseChecks(P, problems, facts, (b) => T.info[b].kind === "tier"); hdReadBack(P, written, problems); }
  return { problems, facts };
}

// Run as a tool: make baydraft [WRITE=1] [ARGS=--check].
if (/baydraft\.mjs$/.test(tpProc.argv[1] ?? "")) {
  const town = tpTown();
  tpProc.getBuiltinModule("node:fs").writeFileSync("build/baydraft/plan.svg", hrSvg(town));
  runHillTool({
    id: TP_ID, style: STYLES.coastal, tool: "baydraft", base: "twin-peaks-bay",
    header: [`// Twin Peaks Bay, a coastal hill town (docs/long-day-cities.md). Written by tools/baydraft.ts from its spec, which`, `// overwrites it (make baydraft WRITE=1): change the spec there.`],
    draft: () => town,
    houses: (B) => (town.info[B.id].kind === "tier" ? TP_HOUSES : null),
    steps: () => true,
    clear: [TP_CLEAR],
    dress: (P: CityPlan, C: CityContents) => tpDress(P, C, town),
    check: (P, written) => tpCheck(P, town, written),
    summary: (P, check) => { const G = P.graph; return `${town.F0.name} (${TP_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/baydraft.ts: ${G.nodes.filter((n) => !n.joint).length} junctions, ${G.nodes.filter((n) => n.joint).length} joints, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
