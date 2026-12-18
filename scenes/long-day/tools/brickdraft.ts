// This tool draws Brickport, the brick town in a river gorge, from its spec below, and writes its city
// file and its contents (docs/long-day-cities.md, "Hill towns"). A river steps down three weirs from a
// mill pond at 36 m to a basin at 0, between wooded hillsides with a neighbourhood on each bluff.
//
// The north gates climb Pond Hill to the mill pond. The river leaves it under Pond St and drops 12 m
// over each weir, between a bank street and a bench street on either side (BP_RIVER). The West Bluff
// stands at 60 m and the East Heights at 46 m, and winding roads climb the woods to both (BP_ROADS,
// tools/hillroads.ts). The lower town lies level round the basin, with Kiln Hill at 28 m in its east
// and Brickyard Hill at 16 m in its west.
// The 13 gates keep their ids, outer ends and directions.
//
// Run it with make brickdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/brickdraft/brickdraft-brick-brickport.txt (tools/hilltown.ts runHillTool), and the plan's
// outline to build/brickdraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist, TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { arcOf, insidePoint } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { CLIFF_STEEP, FIELD_STEEP, HillGround } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import type { Recipe } from "../src/contents.ts";
import { frameApply } from "../src/placed.ts";
import type { CityContents } from "./cityfiles.ts";
import { hrCheck, hrCross, hrLamps, hrLots, hrRoad, hrSvg, hrTower } from "./hillroads.ts";
import type { HrDraft, HrRole, HrStreet } from "./hillroads.ts";
import { HD_RIM, hdCm, hdFacility, hdFieldAt, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

const BP_ID = "brick-brickport";
const bpProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
type BpPt = [number, number, number];   // This is a junction's x and z and the height there (m).
// BP_RIVER holds the cross streets that bridge the river from the pond down, each at one height: its
// name, its z, the x of its junctions at the west bench, the two banks and the east bench, and its
// height. The blocks between the banks are weirs and level water in turn.
const BP_RIVER: [string, number, [number, number, number, number], number][] = [
  ["Pond St", -300, [-190, -102, -18, 110], 36],
  ["Weir St", -190, [-190, -102, -18, 110], 24],
  ["Tannery St", -80, [-190, -52, 32, 110], 24],
  ["Forge St", 30, [-190, -52, 32, 110], 12],
  ["Foundry St", 140, [-190, -102, -18, 110], 12],
  ["Basin St", 250, [-190, -102, -18, 110], 0],
];
const bpAt = (p: readonly number[]): HdPt => [p[0], p[1]];
const bpDown = (i: number): BpPt[] => BP_RIVER.map(([, z, xs, y]) => [xs[i], z, y]);
const bpLine = (z: number, y: number, xs: number[]): BpPt[] => xs.map((x) => [x, z, y]);
// BP_STREETS holds the streets, each a line of junctions, straight from one to the next. (Their places
// are on even metres but at the rim and the gates, so that the pavements' backs, 9 m out, miss the
// height field's samples.)
const BP_STREETS: [string, BpPt[]][] = [
  // The rim stands at 0 at the gates and round the lower town, and a few metres up elsewhere.
  ["North Road", [[-711, -711, 6], [-471, -711, 0], [9, -711, 0], [309, -711, 0], [729, -711, 6]]],
  ["West Road", [[-711, -711, 6], [-711, -591, 0], [-711, -411, 0], [-711, -51, 0], [-711, 250, 0], [-711, 374, 0], [-711, 489, 0], [-711, 584, 0], [-711, 656, 0], [-711, 729, 0]]],
  ["East Road", [[729, -711, 6], [729, -590, 6], [729, -471, 0], [729, -171, 0], [729, 60, 6], [729, 250, 0], [729, 340, 0], [729, 440, 0], [729, 549, 0], [729, 630, 0], [729, 729, 0]]],
  ["South Road", bpLine(729, 0, [-711, -610, -510, -411, -320, -230, -140, 9, 70, 160, 250, 370, 489, 630, 729])],
  // These streets are Pond Hill's, whose rows climb from the north gates to the mill pond.
  ["Clay St", [[-711, -591, 0], [-610, -590, 8], [-470, -614, 12], ...bpLine(-614, 12, [-290, -200, -110, 10, 100, 190, 310]), [430, -600, 12], [620, -590, 10], [729, -590, 6]]],
  ["Mortar St", [...bpLine(-516, 24, [-290, -200, -110, 10, 100, 190, 310]), [430, -500, 24]]],
  ["Millpond St", bpLine(-420, 36, [-290, -200, -110, 10, 100, 190])],
  ["Mason St", [[-290, -614, 12], [-290, -516, 24], [-290, -420, 36]]],
  ["Foundry Row", [[-200, -614, 12], [-200, -516, 24], [-200, -420, 36], ...bpDown(0), [-230, 340, 0], [-230, 444, 0], [-230, 544, 0], [-230, 632, 0], [-230, 729, 0]]],
  ["River St", [[-110, -614, 12], [-110, -516, 24], [-110, -420, 36], ...bpDown(1), [-140, 340, 0], [-140, 440, 0], [-140, 540, 0], [-140, 630, 0], [-140, 729, 0]]],
  ["Mill St", [[9, -711, 0], [10, -614, 12], [10, -516, 24], [10, -420, 36], ...bpDown(2), [70, 340, 0], [70, 440, 0], [70, 540, 0], [70, 630, 0], [70, 729, 0]]],
  ["Spindle St", [[100, -614, 12], [100, -516, 24], [100, -420, 36], ...bpDown(3), [160, 340, 0], [160, 440, 0], [160, 540, 0], [160, 630, 0], [160, 729, 0]]],
  ["Loom St", [[190, -614, 12], [190, -516, 24], [190, -420, 36]]],
  ["Bobbin St", [[309, -711, 0], [310, -614, 12], [310, -516, 24]]],
  ["Ash St", [[430, -600, 12], [430, -500, 24], [620, -471, 12]]],
  ["Quarry St", [[-471, -711, 0], [-470, -614, 12]]],
  ["Cooper St", [[-610, -590, 8], [-610, -411, 12], [-610, -190, 22], [-610, -51, 10], [-610, 90, 10], [-610, 250, 0], [-610, 368, 0], [-610, 480, 0], [-610, 576, 0], [-610, 652, 0], [-610, 729, 0]]],
  ["Kiln St", [[-711, -411, 0], [-610, -411, 12]]],
  ["Sunset St", [[-711, -51, 0], [-610, -51, 10]]],
  // These streets cross the river.
  ...BP_RIVER.slice(0, 5).map(([n, z, xs, y]): [string, BpPt[]] => [n, bpLine(z, y, xs)]),
  // These streets are the West Bluff's.
  ...([[-300, "Beech St"], [-210, "Hickory St"], [-120, "Chestnut St"], [-30, "Walnut St"]] as [number, string][]).map(([z, n]): [string, BpPt[]] => [n, bpLine(z, 60, [-490, -400, -310])]),
  ["Bluff St", bpLine(60, 50, [-490, -400, -310])],
  ...([[-490, "Sunset Ave"], [-400, "Orchard Ave"], [-310, "Bluff Ave"]] as [number, string][]).map(([x, n]): [string, BpPt[]] => [n, [...[-300, -210, -120, -30].map((z): BpPt => [x, z, 60]), [x, 60, 50]]]),
  // These streets are the East Heights'.
  ...([[-230, "Linden St"], [-140, "Cherry St"], [-50, "Laurel St"]] as [number, string][]).map(([z, n]): [string, BpPt[]] => [n, bpLine(z, 46, [240, 330, 420, 510])]),
  ["Heights St", bpLine(40, 46, [240, 330, 420, 510])],
  ...([[240, "Gorge Ave"], [330, "Summit Ave"], [420, "Garden Ave"], [510, "Sunrise Ave"]] as [number, string][]).map(([x, n]): [string, BpPt[]] => [n, [-230, -140, -50, 40].map((z): BpPt => [x, z, 46])]),
  ["Eastgate St", [[620, -590, 10], [620, -471, 12], [620, -330, 20], [620, -171, 14], [620, 60, 10], [630, 250, 0], [630, 340, 0], [630, 540, 0], [630, 630, 0], [630, 729, 0]]],
  ["Maple St", [[620, -471, 12], [729, -471, 0]]],
  ["Poplar St", [[620, -171, 14], [729, -171, 0]]],
  ["Elder St", [[620, 60, 10], [729, 60, 6]]],
  // These streets are the lower town's.
  ["Basin St", bpLine(250, 0, [-711, -610, -510, -400, -290, -190, -102, -18, 110, 200, 330, 480, 630, 729])],
  ["Wharf St", [[-711, 374, 0], [-610, 368, 0], [-510, 360, 0], [-410, 352, 0], [-320, 346, 0], [-230, 340, 0], [-140, 340, 0]]],
  ["Canal St", [[-711, 489, 0], [-610, 480, 0]]],
  ["Canal St", [[-410, 458, 0], [-320, 450, 0], [-230, 444, 0], [-140, 440, 0], [-20, 440, 0], [70, 440, 0]]],
  ["Market St", [[-711, 584, 0], [-610, 576, 0]]],
  ["Market St", [[-410, 558, 0], [-320, 550, 0], [-230, 544, 0], [-140, 540, 0], [-20, 540, 0], [70, 540, 0], [160, 540, 0], [250, 540, 0]]],
  ["Depot St", [[-711, 656, 0], [-610, 652, 0], [-510, 646, 0], [-410, 640, 0], [-320, 636, 0], [-230, 632, 0], [-140, 630, 0], [-20, 630, 0], [70, 630, 0], [160, 630, 0], [250, 630, 0], [370, 630, 0], [490, 630, 0], [630, 630, 0], [729, 630, 0]]],
  ["Cart St", [[-510, 250, 0], [-510, 360, 0]]],
  ["Cart St", [[-510, 646, 0], [-510, 729, 0]]],
  ["Hod St", [[-400, 250, 0], [-410, 352, 0], [-410, 458, 0], [-410, 558, 0], [-410, 640, 0], [-411, 729, 0]]],
  ["Trowel St", [[-290, 250, 0], [-320, 346, 0], [-320, 450, 0], [-320, 550, 0], [-320, 636, 0], [-320, 729, 0]]],
  ["Lockkeeper St", [[-20, 440, 0], [-20, 540, 0], [-20, 630, 0], [9, 729, 0]]],
  ["Quay St", [[70, 340, 0], [160, 340, 0], [250, 340, 0]]],
  ["Barge St", [[70, 440, 0], [160, 440, 0], [250, 440, 0]]],
  ["Anchor St", [[200, 250, 0], [250, 340, 0], [250, 440, 0], [250, 540, 0], [250, 630, 0], [250, 729, 0]]],
  ["Furnace St", [[370, 630, 0], [370, 729, 0]]],
  ["Southgate St", [[490, 630, 0], [489, 729, 0]]],
  ["Harbor St", [[630, 340, 0], [729, 340, 0]]],
  ["Tugboat St", [[630, 540, 0], [729, 549, 0]]],
  // These streets are Kiln Hill's and Brickyard Hill's.
  ["Brickyard Hill", [[-550, 466, 16], [-470, 466, 16], [-470, 546, 16], [-550, 546, 16], [-550, 466, 16]]],
  ["Kiln Hill", [[390, 390, 28], [490, 390, 28], [490, 480, 28], [390, 480, 28], [390, 390, 28]]],
];
// BP_ROADS holds the winding roads, each from a junction to a junction, by the corners between.
const BP_ROADS: { name: string; from: HdPt; to: HdPt; by: (HdPt | [number, number, number])[] }[] = [
  // These roads climb the West Bluff, but for Woodland Road, which crosses the woods north of it.
  { name: "Pond Road", from: [-310, -300], to: [-290, -420], by: [[-310, -360], [-400, -360], [-400, -420]] },
  { name: "Weir Road", from: [-310, -120], to: [-190, -300], by: [[-262, -120], [-262, -300]] },
  { name: "Gorge Road", from: [-310, -30], to: [-190, 140], by: [[-262, -30], [-262, 140]] },
  { name: "Switchback Road", from: [-400, 60], to: [-510, 250], by: [[-400, 124], [-550, 124], [-530, 200]] },
  { name: "Sunset Road", from: [-490, 60], to: [-610, -51], by: [[-562, 60], [-562, -51]] },
  { name: "Quarry Road", from: [-490, -300], to: [-610, -190], by: [[-550, -300], [-550, -190]] },
  { name: "Woodland Road", from: [-290, -516], to: [-610, -411], by: [[-380, -516], [-430, -450], [-540, -480]] },
  // These roads climb the East Heights.
  { name: "Heights Road", from: [190, -420], to: [330, -230], by: [[270, -420], [330, -340]] },
  { name: "Mill Hill Road", from: [110, -80], to: [240, -230], by: [[175, -80], [175, -230]] },
  { name: "Basin Road", from: [110, 140], to: [240, 40], by: [[180, 140], [180, 40]] },
  { name: "Ridge Road", from: [510, -230], to: [620, -330], by: [[510, -330]] },
  { name: "Orchard Road", from: [420, -230], to: [430, -500], by: [[420, -310], [490, -370], [430, -440]] },
  { name: "Sunrise Road", from: [510, -50], to: [620, 60], by: [[565, -50], [565, 60]] },
  { name: "Garden Road", from: [420, 40], to: [330, 250], by: [[420, 110], [290, 110], [300, 185]] },
  // These roads climb Brickyard Hill and Kiln Hill.
  { name: "Hod Road", from: [-550, 466], to: [-510, 360], by: [[-550, 400, 36]] },
  { name: "Barrow Road", from: [-470, 546], to: [-510, 646], by: [[-470, 606, 36]] },
  { name: "Kiln Road", from: [390, 390], to: [330, 250], by: [[330, 390]] },
  { name: "Clinker Road", from: [390, 480], to: [250, 540], by: [[390, 560], [320, 540]] },
  { name: "Ember Road", from: [490, 480], to: [630, 540], by: [[560, 480], [560, 540]] },
  { name: "Potter Road", from: [490, 390], to: [630, 340], by: [[550, 390], [590, 340]] },
];
// These are a point in each stretch of water: the mill pond, the two reaches between the weirs and the
// basin. The parks are the overlook on the bluff over the gorge, with the water tower at BP_TOWER, the
// green on the East Heights, Kiln Hill's top and the basin's head. Each has a pavilion on every street,
// where the truck delivers.
const BP_WATER: HdPt[] = [[-50, -360], [-35, -135], [-35, 85], [-40, 350]];
const BP_PARKS: [number, number, FacilityId][] = [[-355, -165, "weddingVenue"], [285, -95, "greenhouse"], [440, 435, "countyFair"], [-160, 300, "farmCoop"]], BP_TOWER: HdPt = [-376, -186];
// Downtown lies on the west bank from the second weir down to the basin (BP_DOWNTOWN), and shops line
// the rest of the river's banks. The Ryder lot stands nearest BP_RENTAL, by the basin, and a warehouse
// stands on each bluff's plateau at BP_UP_DOCKS, so tractor-trailers climb the roads. The lower town has few
// docks and all of them near the river, since a truck picks up at the sources nearest it (journey.ts
// makeJob) and would otherwise work the level streets by the rim.
const BP_DOWNTOWN = { x0: -330, x1: -60, z0: -80, z1: 550 };
const BP_RENTAL: HdPt = [115, 390], BP_UP_DOCKS: [number, number, FacilityId][] = [[-445, -165, "dc"], [375, -95, "furnitureWh"]];
const BP_UPPER: FacilityId[] = ["hardware", "brewery", "bakery", "retail", "mill", "hardware", "parcelHub"], BP_MAIN: FacilityId[] = ["restaurant", "hotel", "cafe", "retail", "office"];
const BP_DOCKS: FacilityId[] = ["paperMill", "brewery", "parcelHub", "mill", "foodServiceWh", "bottling"];
const BP_YARDS: FacilityId[] = ["lumberYard", "plumbingSupply"], BP_BIG = 3, BP_GROCERIES = 4;
// BP_SCENIC names the streets beside and over the river, which carry the scenic tag from the mill pond to
// the basin, as every winding road does. The route planner counts such a street at half its length.
const BP_SCENIC = new Set(["River St", "Mill St", ...BP_RIVER.slice(0, 5).map(([n]) => n)]);
const bpScenic = (D: HrDraft, s: HrStreet) => s.role === "road" || (BP_SCENIC.has(s.name) && [s.a, s.b].every((n) => D.nodes[n].z >= -420 && D.nodes[n].z <= 250));
// The houses along the winding roads stand within `near` m of a pavement, `gap` m apart.
const BP_HOUSES = { near: 17, gap: 12 };
// The hillsides at BP_WOODS, which face the river, are thick woods with rocks among the trees: their tree pass is
// BP_WOOD_PASS (tools/hilltown.ts HD_TREE.pass, where a lower pass sets more trees).
const BP_WOODS: HdPt[] = [[-220, -150], [-215, 100], [140, -190], [200, 180]], BP_WOOD_PASS = 0.4;

// ---- The weirs ---------------------------------------------------------------------------------
// A weir's water runs from under the bridge above it to under the bridge below, its lip BP_LIP m down
// from the upper street's middle. BP_FALL holds each weir's steps, as [metres downstream of the lip,
// metres fallen since the pool above, the water's width]. The bed lies `deep` under the water and the
// banks `bank` over it.
const BP_LIP = 38, BP_CHANNEL = { deep: 0.9, bank: 0.9 };
const BP_FALL: [number, number, number][][] = [
  [[-10, 0, 42], [0, 0.1, 34], [5.5, 11.8, 34], [16, 12, 42], [40, 12, 46]],
  [[-10, 0, 42], [0, 0.1, 38], [3, 5.8, 36], [15, 6, 40], [18, 11.8, 38], [28, 12, 42], [40, 12, 46]],
  [[-10, 0, 42], [0, 0.1, 40], [2, 3.8, 38], [12, 4, 40], [14, 7.8, 38], [24, 8, 40], [26, 11.8, 38], [36, 12, 44], [44, 12, 46]],
];
interface BpWeir { x: number; z: number; z0: number; z1: number; prof: number[] }
const BP_WEIRS: BpWeir[] = BP_FALL.map((steps, i) => {
  const [, za, xs, ya] = BP_RIVER[2 * i], [, zb] = BP_RIVER[2 * i + 1], x = (xs[1] + xs[2]) / 2, z = za + BP_LIP, y = ya - 1.5;
  const prof = [za - 9 - z, y, 46, ...steps.flatMap(([d, fall, w]) => [d, hdCm(y - fall), w]), zb + 9 - z, y - 12, 46];
  return { x, z, z0: za - 9, z1: zb + 9, prof };
});
// bpWater gives the weir's water at z: its height and half its width, or null off its ends.
function bpWater(W: BpWeir, z: number): { y: number; half: number } | null {
  const p = W.prof, d = z - W.z;
  for (let i = 0; i + 3 < p.length; i += 3) if (d >= p[i] && d <= p[i + 3]) { const t = (d - p[i]) / (p[i + 3] - p[i]); return { y: p[i + 1] + (p[i + 4] - p[i + 1]) * t, half: (p[i + 2] + (p[i + 5] - p[i + 2]) * t) / 2 }; }
  return null;
}
const bpWeirAt = (z: number) => BP_WEIRS.find((W) => z >= W.z0 && z <= W.z1);
// bpLand holds each weir's bed and keeps its banks over the water (tools/hilltown.ts HdLand).
function bpLand(x: number, z: number): [number, number] | null {
  const W = bpWeirAt(z), w = W && bpWater(W, z);
  if (!W || !w) return null;
  const u = Math.abs(x - W.x);
  if (u <= w.half) return [w.y - BP_CHANNEL.deep, w.y - BP_CHANNEL.deep];
  return u < w.half + 6 ? [w.y + BP_CHANNEL.bank, Infinity] : null;
}
// bpCliff gives the steepest the land may stand: a rock face beside the weirs, and 1:1 on the banks of
// the winding roads.
const bpCliff = (x: number, z: number) => { const W = bpWeirAt(z); return W && Math.abs(x - W.x) < 34 ? CLIFF_STEEP : Math.abs(x) < 690 && Math.abs(z) < 690 ? 1 : FIELD_STEEP; };

// ---- Drawing the plan ------------------------------------------------------------------------
function bpLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrDraft["streets"] = [], at = new Map<string, number>(), bends: string[] = [], notes: string[] = [];
  const node = (x: number, z: number, y: number) => {
    const k = `${x},${z}`, i = at.get(k);
    if (i !== undefined) { if (nodes[i].y !== y) throw new Error(`junction at ${k}: heights ${nodes[i].y} and ${y}`); return i; }
    nodes.push({ x, z, y, joint: false });
    at.set(k, nodes.length - 1);
    return nodes.length - 1;
  };
  const street = (a: number, b: number, name: string, role: HrRole = nodes[a].y === nodes[b].y ? "level" : "climb") => streets.push({ a, b, role, name, bend: 0 }) - 1;
  for (const [name, pts] of BP_STREETS) { const ns = pts.map((p) => node(...p)); for (let i = 0; i + 1 < ns.length; i++) street(ns[i], ns[i + 1], name); }
  for (const r of BP_ROADS) {
    const a = at.get(r.from.join()), b = at.get(r.to.join());
    if (a === undefined || b === undefined) throw new Error(`${r.name}: it ends at no junction`);
    hrRoad({ nodes, streets, bends, notes }, a, b, r.name, r.by);
  }
  // Each gate stands on the rim at its old line, with its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${BP_ID}: gate ${i} is closed`);
    const inner = at.get(`${g.dir === 0 ? HD_RIM.x1 : g.dir === 2 ? HD_RIM.x0 : g.x},${g.dir === 1 ? HD_RIM.z0 : g.dir === 3 ? HD_RIM.z1 : g.z}`);
    if (inner === undefined) throw new Error(`${g.id}: no junction on the rim`);
    const outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends, notes };
}

// ---- The twin --------------------------------------------------------------------------------
// bpTown gives the town drawn flat, as a format-1 city file with its districts, facilities and lots, with
// the blocks' places and the nodes' heights beside it.
function bpTown() {
  const head = cityById(BP_ID);
  if (!head) throw new Error(`${BP_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = bpLayout(F0), notes = D.notes;
  const G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) { const a = D.nodes[s.a], b = D.nodes[s.b]; G.addStreet(s.a, s.b, { ...(s.bend ? arcOf(a.x, a.z, b.x, b.z, s.bend) : {}), inCity: s.role !== "gate" }); }
  G.finish();
  D.nodes.forEach((n, i) => { if (n.joint !== G.nodes[i].joint) notes.push(`node ${i} at ${n.x}, ${n.z}: ${n.joint ? "its road's bend is not smooth" : "a junction taken for a bend"}`); });
  const at = ([x, z]: HdPt) => { const B = G.blocks.find((b) => inPoly(b.poly, x, z)); if (!B) throw new Error(`no block at ${x}, ${z}`); return B; };
  for (const p of BP_WATER) at(p).water = true;
  const heights = new HillGround(G, { heights: D.nodes.map((n) => (n.joint ? 0 : n.y)) });
  const ys = D.nodes.map((n, i) => (n.joint ? hdCm(heights.node(i)) : n.y)), y = (n: number) => ys[n];
  const weirs = new Set(BP_WEIRS.map((W) => at([W.x, W.z]).id)), parks = new Map(BP_PARKS.map(([x, z, id]) => [at([x, z]).id, id]));
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), open = (B: CBlock) => info[B.id].kind === "tier" && !weirs.has(B.id) && (B.area > 18000 || !hrLots(G, heights, B, "residential", key).length);
  const downtown = (B: CBlock) => B.cx > BP_DOWNTOWN.x0 && B.cx < BP_DOWNTOWN.x1 && B.cz > BP_DOWNTOWN.z0 && B.cz < BP_DOWNTOWN.z1;
  const banks = (B: CBlock) => B.cx > -190 && B.cx < 110 && B.cz > -300 && B.cz < 250;
  const district: District[] = G.blocks.map((B) => {
    if (B.water) return "industrial";
    if (parks.has(B.id)) return "park";
    if (weirs.has(B.id) || open(B)) return "residential";
    if (downtown(B)) return "downtown";
    if (banks(B)) return "commercial";
    return h(B, 0xd15) < (Math.hypot(B.cx - BP_WEIRS[2].x, B.cz - BP_WEIRS[2].z) < 420 ? 0.35 : 0.12) ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map((B) => parks.get(B.id));
  // `pool` holds the lower town's plateaus with room for a site.
  const pool = G.blocks.filter((B) => info[B.id].plateau && B.cz > 250 && !B.water && !parks.has(B.id) && !downtown(B) && B.anchor && G.drivable(B.anchor.face));
  const site = (B: CBlock | undefined, d: District, id: FacilityId) => { if (!B) { notes.push(`no block for the ${id}`); return; } const i = pool.indexOf(B); if (i >= 0) pool.splice(i, 1); district[B.id] = d; facility[B.id] = id; };
  const near = ([x, z]: HdPt) => (p: CBlock, q: CBlock) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z);
  const total = pool.length;
  site(pool.slice().sort(near(BP_RENTAL))[0], "industrial", "rentalLot");
  for (const [x, z, id] of BP_UP_DOCKS) {
    const B = at([x, z]);
    if (info[B.id].plateau && B.anchor && G.drivable(B.anchor.face)) site(B, "industrial", id); else notes.push(`no plateau on the bluff for the ${id}`);
  }
  // (The nearest to the lowest weir are taken first, so that the truck's loads start there and reach up
  // the gorge: a drop lies within a few blocks of its pickup, journey.ts makeJob.)
  const lowest = BP_WEIRS[2], weir: HdPt = [lowest.x, lowest.z];
  pool.sort(near(weir));
  site(pool[0], "commercial", "bigBox");
  BP_DOCKS.forEach((id, i) => { site(pool[0], "industrial", id); if (i % 3 === 2) site(pool[0], "industrial", BP_YARDS[(i / 3) | 0]); });
  for (let i = 1; i < BP_BIG; i++) site(pool[0], "commercial", "bigBox");
  notes.push(`${total} plateaus with room for a site, ${pool.length} left`);
  // A tractor-trailer takes its pallets to groceries at the kerb. Half of BP_GROCERIES are asked for up the
  // hill, and the report names any that finds no block there.
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const shops = G.blocks.filter((B) => district[B.id] === "commercial" && !facility[B.id]).sort(near(weir)), high = shops.filter((B) => B.cz < 250), low = shops.filter((B) => B.cz > 250);
  for (const B of [...high.splice(0, BP_GROCERIES / 2), ...low.splice(0, BP_GROCERIES / 2)]) facility[B.id] = "grocery";
  // The upper town's own freight comes from shops that send things out, the nearest to the weirs first.
  for (const id of BP_UPPER) { const B = high.shift(); if (B) facility[B.id] = id; else notes.push(`no block for the ${id}`); }
  G.blocks.filter((B) => district[B.id] === "downtown").sort(near(weir)).forEach((B, i) => { facility[B.id] = BP_MAIN[i % BP_MAIN.length]; });
  // (A park's lots are its pavilions', one in the middle of each street.)
  const pavilions = (B: CBlock): CityFileLot[] => B.faces.map((f) => { const m = (G.faceA0(f) + G.faceA1(f)) / 2; return { street: f >> 1, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(m - 4), a1: hdCm(m + 4), depth: 6.5 }; });
  const lotsOf = (B: CBlock): CityFileLot[] | null => (parks.has(B.id) ? pavilions(B) : weirs.has(B.id) ? [] : info[B.id].kind === "tier" ? hrLots(G, heights, B, district[B.id], key) : null);
  const tries = G.blocks.map(() => 0);
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.bend ? { bend: s.bend } : {}), ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}), ...(bpScenic(D, s) ? { tags: ["scenic" as const] } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])], at = inPoly(B.poly, q[0], q[1]) ? q : p;
      if (B.water) return { at, k: [B.kx, B.kz], district: district[i], water: true as const, outside: true as const };
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau && B.cz > 250 ? () => true : kerbOk);
      const lots = lotsOf(B);
      return { at, k: [B.kx, B.kz], district: district[i], facility: fac, ...(lots ? { lots } : {}) };
    });
    return { format: 1, id: BP_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility is its district's draw, at the kerb (siteLayout) on every block not on one
  // of the lower town's plateaus. A block whose draw is a site there draws again, and a commercial
  // one turns residential. A block whose set facility is not at the kerb hands it to the next shops in its
  // half of the town.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (B.water || (info[i].plateau && (B.cz > 250 || facility[i])) || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${siteLayout(P, B.kx, B.kz).kind}`;
      const lost = facility[i];
      if (lost) { facility[i] = undefined; const next = (B.cz < 250 ? high : low).shift(); if (next) facility[next.id] = lost; else notes.push(`no block left for a ${lost}, which does not fit at the kerb at ${B.cx.toFixed(0)}, ${B.cz.toFixed(0)}`); } else if (district[i] === "commercial") district[i] = "residential"; else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  notes.push(`bends' radii (m): ${D.bends.join("; ")}`);
  return { twin: fileOfTwin(), info, ys, D, G, heights, weirs, plaza: -1, key, F0, notes, open: G.blocks.map(open) };
}

// bpDress adds what stands in the town beside what the rules place: the lamps on the bends, the water
// tower on the bluff and the weirs' falls (docs/long-day-cities.md, "Raised rivers and waterfalls"),
// with a pair of floodlights at the foot of each.
function bpDress(P: CityPlan, C: CityContents) {
  hrLamps(P, C);
  hrTower(P, C, BP_TOWER);
  // (No tree the rules set stands in a weir's course or on its bridges.)
  const dry = (r: Recipe) => {
    if (r.k !== "tree" && r.k !== "conifer") return true;
    const t = (r.t as HdPt | undefined) ?? [0, 0], [ox, oz, rot] = r.at ?? [t[0] * TILE, t[1] * TILE, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number), W = bpWeirAt(z), w = W && bpWater(W, z);
    return !w || Math.abs(x - W!.x) > w.half + 2;
  };
  for (const rows of [C.blocks, C.streets]) for (const [id, rs] of rows) if (!rs.every(dry)) rows.set(id, rs.filter(dry));
  BP_WEIRS.forEach((W, i) => {
    const B = P.graph.blocks.find((b) => inPoly(b.poly, W.x, W.z))!, foot = BP_FALL[i][BP_FALL[i].length - 2];
    C.blocks.set(B.id, [...C.blocks.get(B.id) ?? [], { k: "falls", at: [W.x, W.z, 0], s: 7 + i, prof: W.prof, lights: [-1, 1].flatMap((k) => [k * (foot[2] / 2 + 1.5), foot[0] + 5, 0xffe2b0]) }]);
  });
}

// ---- The checks --------------------------------------------------------------------------------
function bpCheck(P: CityPlan, T: ReturnType<typeof bpTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written);
  const high = Dh.keys.filter(([x, z]) => G.block(x, z)!.cz < 250).length;
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${high} of them above the basin, ${Dh.tractor.length} to a tractor-trailer.`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "dock")) problems.push("no big-box store or grocery with a dock a tractor-trailer can serve");
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  const count = new Map<string, number>();
  for (const [x, z] of Dh.keys) { const f = facilityAt(P, x, z); count.set(f, (count.get(f) ?? 0) + 1); }
  facts.push(`Facilities: ${[...count].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", ")}.`);
  if (written) {
    hdSites(P, problems);
    hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [], bpCliff, bpLand));
    hdHouseChecks(P, problems, facts, (b) => T.open[b]);
    hdReadBack(P, written, problems);
    bpWeirCheck(P, problems, facts);
  }
  return { problems, facts };
}
// bpWeirCheck checks each weir's channel. Every sample of the field under the water lies 0.7 m or more under it,
// and in the weir's block every sample from 0.9 m to 5 m past the water's edge stands above it, except
// those within 3 m of the block's edge, which the street there holds.
function bpWeirCheck(P: CityPlan, problems: string[], facts: string[]) {
  const g = P.ground.grid!;
  BP_WEIRS.forEach((W, i) => {
    const B = P.graph.blocks.find((b) => inPoly(b.poly, W.x, W.z))!;
    let under = Infinity, over = Infinity;
    for (let z = Math.ceil(W.z0 / 2) * 2; z <= W.z1; z += 2) for (let x = W.x - 36; x <= W.x + 36; x += 2) {
      const w = bpWater(W, z)!, u = Math.abs(x - W.x), y = hdFieldAt(g, x, z);
      if (u <= w.half) under = Math.min(under, w.y - y); else if (u >= w.half + 0.9 && u < w.half + 5 && inPoly(B.poly, x, z) && polyDist(B.poly, x, z) > 3) over = Math.min(over, y - w.y);
    }
    facts.push(`Weir ${i + 1}: its bed lies ${under.toFixed(2)} m or more under the water and its banks ${over.toFixed(2)} m or more above it.`);
    if (under < 0.7) problems.push(`weir ${i + 1}: its bed comes within ${under.toFixed(2)} m of the water`);
    if (over <= 0) problems.push(`weir ${i + 1}: its bank lies ${(-over).toFixed(2)} m under the water`);
  });
}

// bpFills draws the river, the weirs and the parks, for the plan's drawing.
function bpFills(T: ReturnType<typeof bpTown>): string {
  const parks = new Set(BP_PARKS.map((p) => T.G.blocks.find((b) => inPoly(b.poly, p[0], p[1]))));
  return T.G.blocks.map((B) => {
    const c = B.water ? "#8fc1e8" : T.weirs.has(B.id) ? "#4f9fe0" : parks.has(B) ? "#b9d99a" : T.open[B.id] ? "#d3e0bd" : "";
    return c && `<polygon points="${B.poly.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${c}"/>`;
  }).join("");
}

// Run as a tool: make brickdraft [WRITE=1] [ARGS=--check].
{
  const town = bpTown();
  bpProc.getBuiltinModule("node:fs").writeFileSync("build/brickdraft/plan.svg", hrSvg(town, bpFills(town)));
  runHillTool({
    id: BP_ID, style: STYLES.brick, tool: "brickdraft", base: "brickport",
    header: [`// Brickport, a brick hill town in a river gorge (docs/long-day-cities.md). Written by tools/brickdraft.ts from its`, `// spec, which overwrites it (make brickdraft WRITE=1): change the spec there.`],
    draft: () => town,
    // (No house stands on a weir's banks: none lies within 0 m of a pavement.)
    houses: (B) => (town.weirs.has(B.id) ? { near: 0, gap: 0 } : town.open[B.id] ? BP_HOUSES : null),
    crag: (B) => (town.weirs.has(B.id) ? 0.5 : BP_WOODS.some((p) => inPoly(B.poly, p[0], p[1])) ? BP_WOOD_PASS : null),
    cliff: bpCliff,
    land: bpLand,
    dress: bpDress,
    check: (P, written) => bpCheck(P, town, written),
    summary: (P, check) => { const G = P.graph; return `${town.F0.name} (${BP_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/brickdraft.ts: ${G.nodes.filter((n) => !n.joint).length} junctions, ${G.nodes.filter((n) => n.joint).length} joints, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
