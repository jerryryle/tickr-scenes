// This tool draws Willow Creek, the low green town wrapped round a winding creek, from its spec below, and
// writes its city file and its contents (docs/long-day-cities.md, "Hill towns").
//
// The streets are a bent grid of rows (WC_ROWS) and columns (WC_COLS). The rows stand on three level
// terraces at 6, 3 and 0 m, and the town's two sides slope down to the rim at 0. The creek runs down the
// strip between West Bank Road and East Bank Road, in ten straight reaches that meet under the bridges
// (WC_REACHES), and ends in Willow Lake.
// The 13 gates keep their ids, outer ends and directions.
//
// Each reach is a creek (docs/long-day-cities.md, "Raised rivers and waterfalls"). Its block carries the
// `field` mark, so the height field holds its bed and banks though most of these blocks stand level.
//
// Run it with make willowdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/willowdraft/willowdraft-mainstreet-willow-creek.txt (tools/hilltown.ts runHillTool), and the
// plan's outline to build/willowdraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { CLIFF_STEEP, FIELD_STEEP, HillGround } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import type { CityContents } from "./cityfiles.ts";
import type { Recipe } from "../src/contents.ts";
import { hrCheck, hrCross, hrLots, hrSvg } from "./hillroads.ts";
import type { HrDraft, HrRole } from "./hillroads.ts";
import { FIELD_HOLD, HD_RIM, hdCm, hdFacility, hdFieldAt, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdHold, HdPt } from "./hilltown.ts";

const WC_ID = "mainstreet-willow-creek";
const wcProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// WC_COLS names the streets that run north and south, from west to east. WC_ROWS holds the streets that
// run east and west, from north to south: each one's name, its height (m), and its junctions' x and z at
// each column in turn. (Their places off the rim are on even metres, so that the pavements' backs, 9 m
// out, miss the height field's samples.)
const WC_COLS = ["West Road", "Clover Ave", "Barley Ave", "Orchard Ave", "Plum Ave", "Chapel Ave", "West Bank Road", "East Bank Road", "Wren Ave", "Finch Ave", "Market Ave", "Juniper Ave", "Harvest Ave", "Sunrise Ave", "East Road"];
const WC_ROWS: [string, number, number[]][] = [
  ["North Road", 0, [-711, -711, -591, -711, -471, -711, -381, -711, -291, -711, -191, -711, -91, -711, 9, -711, 117, -711, 225, -711, 333, -711, 441, -711, 549, -711, 639, -711, 729, -711]],
  ["Pond St", 6, [-711, -591, -596, -594, -482, -596, -386, -596, -290, -598, -190, -600, -88, -600, -12, -600, 110, -600, 216, -602, 324, -604, 432, -604, 538, -606, 634, -608, 729, -610]],
  ["Meadow St", 6, [-711, -496, -606, -496, -500, -498, -402, -498, -306, -500, -206, -500, -118, -500, -42, -500, 84, -500, 194, -502, 304, -504, 412, -504, 522, -506, 626, -508, 729, -510]],
  ["Ford St", 6, [-711, -400, -616, -400, -522, -400, -428, -400, -332, -400, -238, -400, -144, -400, -68, -400, 46, -400, 160, -402, 274, -404, 388, -404, 502, -406, 616, -408, 729, -410]],
  ["Riffle St", 6, [-711, -306, -612, -304, -516, -304, -416, -302, -320, -302, -220, -300, -124, -300, -48, -300, 64, -300, 174, -302, 286, -304, 396, -304, 508, -306, 618, -308, 729, -310]],
  ["Stepping St", 3, [-711, -210, -604, -208, -498, -206, -392, -204, -286, -202, -180, -200, -72, -200, 4, -200, 106, -200, 210, -202, 314, -204, 418, -204, 522, -206, 626, -208, 729, -210]],
  ["Heron St", 3, [-711, -116, -596, -112, -480, -110, -364, -106, -248, -104, -134, -102, -18, -100, 58, -100, 154, -100, 250, -102, 346, -104, 442, -106, 538, -106, 634, -108, 729, -111]],
  ["Center St", 3, [-711, -22, -590, -16, -470, -12, -350, -8, -228, -4, -108, -2, 12, 0, 88, 0, 180, 0, 272, 2, 362, 4, 454, 4, 546, 6, 638, 8, 729, 10]],
  ["Weir St", 3, [-711, 69, -594, 76, -478, 82, -362, 88, -246, 94, -130, 98, -12, 100, 64, 100, 158, 102, 254, 106, 348, 110, 444, 114, 538, 118, 634, 124, 729, 129]],
  ["Miller St", 0, [-711, 170, -604, 176, -496, 182, -388, 188, -280, 194, -172, 198, -64, 200, 12, 200, 116, 202, 218, 204, 320, 206, 422, 210, 524, 212, 626, 216, 729, 220]],
  ["Cooper St", 0, [-711, 270, -610, 274, -510, 278, -410, 282, -308, 286, -208, 288, -108, 290, -32, 290, 76, 292, 186, 294, 294, 296, 402, 300, 512, 302, 620, 306, 729, 310]],
  ["Boathouse St", 0, [-711, 369, -612, 372, -512, 374, -414, 376, -316, 378, -216, 378, -116, 380, -12, 380, 92, 382, 200, 384, 304, 386, 412, 390, 516, 392, 624, 396, 729, 400]],
  ["Lakeside St", 0, [-711, 490, -604, 488, -496, 486, -390, 484, -290, 482, -192, 482, -106, 480, 26, 480, 124, 480, 226, 482, 330, 484, 432, 484, 536, 486, 632, 488, 729, 489]],
  ["Southend St", 0, [-711, 610, -596, 608, -482, 606, -368, 604, -268, 602, -172, 600, -88, 600, 16, 600, 118, 600, 224, 602, 330, 604, 436, 604, 542, 606, 636, 608, 729, 610]],
  ["South Road", 0, [-711, 729, -591, 729, -471, 729, -351, 729, -251, 729, -161, 729, -71, 729, 9, 729, 117, 729, 225, 729, 333, 729, 441, 729, 549, 729, 639, 729, 729, 729]],
];
// A row's height holds from its third junction to its third from last. WC_SIDE gives the height of the
// junction next to each end by the row's own, and the ends stand on the rim at 0,
// but for the two north corners, at WC_CORNER. (A rim that is all at 0 must keep the land within 30 m of it
// at 0 near a gate, tools/hilltown.ts F5, and the avenues south of North Road climb sooner than that.)
const WC_SIDE: Record<number, number> = { 6: 3, 3: 2, 0: 0 }, WC_CORNER = 2;
const wcHeight = (r: number, c: number) => { const e = Math.min(c, WC_COLS.length - 1 - c), y = WC_ROWS[r][1]; return e === 0 ? (r === 0 ? WC_CORNER : 0) : e === 1 ? WC_SIDE[y] : y; };
// WC_OUT lists the streets left out, each by the row and column of its two ends. Each merges two blocks.
const WC_OUT: [number, number, number, number][] = [[2, 9, 3, 9], [3, 1, 3, 2], [4, 3, 5, 3], [5, 11, 5, 12], [7, 2, 7, 3], [8, 10, 9, 10], [9, 1, 10, 1], [10, 12, 11, 12], [11, 4, 12, 4], [12, 6, 12, 7], [12, 10, 12, 11]];
// The bank roads are the columns WC_BANKS, and the bridges the streets between them from row WC_BRIDGES[0]
// to row WC_BRIDGES[1]. WC_SCENIC names the columns tagged scenic between rows WC_SCENIC_ROWS, and the
// bridges are too. The route planner counts such a street at half its length.
const WC_BANKS = [6, 7], WC_BRIDGES = [2, 11], WC_SCENIC = [6, 7], WC_SCENIC_ROWS = [1, 13];
// Downtown is the blocks between columns WC_DOWNTOWN.c and rows WC_DOWNTOWN.r. Blocks beside a bank road
// elsewhere are shops, and the rest of the town is houses but for the sites and parks below.
const WC_DOWNTOWN = { c: [5, 9], r: [5, 8] };
// These are a point in Willow Lake, the sites that freight comes from and goes to, and the parks, each with
// its facility. Each site and park stands on a plateau (tools/hilltown.ts isPlateau). The freight lies
// near the creek, since a truck's next job is near its last (journey.ts makeJob).
const WC_LAKE: HdPt = [-40, 440];
const WC_SITES: [number, number, FacilityId][] = [
  [31, 336, "rentalLot"], [120, -50, "bigBox"], [246, 340, "bigBox"], [-303, 430, "bigBox"],
  [214, -50, "bakery"], [401, -50, "dc"], [-180, -53, "foodServiceWh"], [-298, -56, "lumberYard"],
  [177, -452, "furnitureWh"], [-270, -450, "parcelHub"],
  [138, 338, "brewery"], [-162, 334, "mill"], [-262, 332, "bottling"], [160, 432, "parcelHub"], [376, 490, "paperMill"], [-230, 542, "plumbingSupply"],
];
const WC_PARKS: [number, number, FacilityId][] = [[-176, -450, "treeLot"], [58, 430, "farmCoop"], [-140, 540, "boatyard"], [71, 540, "marina"], [-453, 430, "farm"], [344, -454, "farm"], [-36, 665, "weddingVenue"]];
// A tractor-trailer takes its pallets to the groceries at the kerb, which are the shops nearest these points.
const WC_GROCERIES: HdPt[] = [[80, -150], [-60, 49], [149, 248], [-138, 244]];
const WC_MAIN: FacilityId[] = ["restaurant", "hotel", "cafe", "retail", "office"];

// ---- The creek ---------------------------------------------------------------------------------
// WC_REACHES holds the creek's ten reaches from the mill pond down: each one's two ends on the creek's
// middle line, and its water from the first end to the last as [metres from the first end, its height, its
// width]. `stones` are the boulders standing in it, each [metres from the first end, metres left of the middle
// line looking downstream, radius]. `head` is how
// far short of its first point the pond's bed stops, so its water ends on the land.
// Each reach's water runs WC_PAST m on under the bridges at its ends, and starts 2 cm under the water of
// the reach above it there.
const WC_REACHES: { name: string; a: HdPt; b: HdPt; water: [number, number, number][]; stones: [number, number, number][]; head?: number }[] = [
  { name: "the mill pond", a: [-50, -600], b: [-80, -500], water: [[14, 4.6, 8], [38, 4.6, 34], [54, 4.6, 44], [70, 4.6, 40], [90, 4.55, 20], [104.4, 4.5, 12]], stones: [[30, 13, 0.9], [80, -10, 0.8]], head: 3 },
  { name: "the Meadow reach", a: [-80, -500], b: [-105, -400], water: [[0, 4.48, 12], [52, 4.45, 16], [103.1, 4.4, 12]], stones: [[34, -5, 0.8], [37, -6.6, 0.5], [74, 5.5, 0.7]] },
  { name: "the Ford reach", a: [-105, -400], b: [-85, -300], water: [[0, 4.38, 12], [102, 4.3, 12]], stones: [[40, 4, 0.8], [43, 1.2, 0.6], [46, -1.8, 0.7], [49, -4.4, 0.8]] },
  { name: "the riffles", a: [-85, -300], b: [-35, -200], water: [[0, 4.28, 12], [35, 4.26, 14], [36.2, 3.36, 14], [55, 3.34, 14], [56.2, 2.44, 14], [75, 2.42, 14], [76.2, 1.52, 14], [111.8, 1.5, 12]], stones: [[33, -5, 0.9], [34, 2.5, 0.8], [39, 5.4, 0.8], [53, 4.6, 0.9], [54, -2, 0.8], [59, -5.4, 0.7], [73, -4.5, 0.9], [74, 1.5, 0.8], [79, 5, 0.8], [92, -4, 0.6]] },
  { name: "the Stepping reach", a: [-35, -200], b: [20, -100], water: [[0, 1.48, 11], [114.1, 1.4, 11]], stones: [[60, -4.4, 0.6], [60.4, -2.6, 0.6], [60, -0.8, 0.6], [60.4, 1, 0.6], [60, 2.8, 0.6], [60.4, 4.6, 0.6]] },
  { name: "the Heron reach", a: [20, -100], b: [50, 0], water: [[0, 1.38, 12], [104.4, 1.3, 12]], stones: [[38, 4.6, 0.9], [41, 5.2, 0.5], [70, -4.8, 0.7]] },
  { name: "the Center reach", a: [50, 0], b: [25, 100], water: [[0, 1.28, 12], [52, 1.25, 18], [103.1, 1.2, 12]], stones: [] },
  { name: "the mill weir", a: [25, 100], b: [-25, 200], water: [[0, 1.18, 12], [35, 1.17, 20], [50, 1.15, 20], [52, -1.35, 20], [58, -1.36, 22], [75, -1.37, 22], [90, -1.38, 12], [111.8, -1.4, 12]], stones: [[61, -7, 0.9], [63, 4, 0.8], [66, -2, 0.6], [74, 7.5, 0.9]] },
  { name: "the Miller reach", a: [-25, 200], b: [-70, 290], water: [[0, -1.42, 12], [50, -1.44, 13], [100.6, -1.45, 13]], stones: [[44, -5, 0.8], [66, 5, 0.6]] },
  { name: "the Cooper reach", a: [-70, 290], b: [-65, 380], water: [[0, -1.47, 13], [90.1, -1.5, 24]], stones: [[30, 5.5, 0.7], [56, -7, 0.9]] },
];
const WC_PAST = 3;
// The bed lies `deep` m under the water. The land stands `bank` m or more over it from `edge` m to `reach`
// m past the water's edge, and no higher there than that with a slope of `rise`. (The step from the bed to
// the bank is 0.9 m, which a cell of the field can climb within FIELD_STEEP whichever way the edge runs.)
const WC_CHANNEL = { deep: 0.75, bank: 0.15, edge: 1.2, reach: 7, rise: 0.55 };
// The land may be steep rock beside a drop in the water, WC_ROCK.drop m up and down it, and where a
// bridge's end stands over the water, within WC_ROCK.bridge m of the bridge's middle.
const WC_ROCK = { drop: 14, bridge: 28, side: 9 };
interface WcReach { name: string; x: number; z: number; yaw: number; s: number; c: number; prof: number[]; stones: number[]; bed0: number; bridges: number[]; drops: [number, number][] }
const WC_WATER: WcReach[] = WC_REACHES.map(({ name, a, b, water, stones, head }) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), w = water.map(([d, y, wide]) => [d - L / 2, y, wide]), first = w[0], last = w[w.length - 1];
  last[0] = L / 2 + WC_PAST;
  if (!head) first[0] -= WC_PAST;
  const prof = w.flat().map(hdCm), drops: [number, number][] = [];
  for (let i = 0; i + 1 < w.length; i++) if (w[i][1] - w[i + 1][1] > 0.3 * (w[i + 1][0] - w[i][0])) drops.push([w[i][0], w[i + 1][0]]);
  return { name, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: Math.round(yaw * 1e6) / 1e6, s: Math.sin(yaw), c: Math.cos(yaw), prof, stones: stones.flatMap(([d, u, r]) => [u, d - L / 2, r].map(hdCm)), bed0: first[0] + (head ?? 0), bridges: head ? [L / 2] : [-L / 2, L / 2], drops };
});
// wcAlong gives world (x, z) in a reach's frame: how far from its middle line, and how far down it.
const wcAlong = (R: WcReach, x: number, z: number): [number, number] => [R.c * (x - R.x) - R.s * (z - R.z), R.s * (x - R.x) + R.c * (z - R.z)];
// wcWater gives a reach's water `d` m down it: its height and half its width, or null off its ends.
function wcWater(R: WcReach, d: number): { y: number; half: number } | null {
  const p = R.prof;
  for (let i = 0; i + 3 < p.length; i += 3) if (d >= p[i] && d <= p[i + 3]) { const t = (d - p[i]) / (p[i + 3] - p[i]); return { y: p[i + 1] + (p[i + 4] - p[i + 1]) * t, half: (p[i + 2] + (p[i + 5] - p[i + 2]) * t) / 2 }; }
  return null;
}
// wcLand holds each reach's bed and bounds their banks (tools/hilltown.ts HdLand). Under a bridge,
// where two reaches overlap, the lower bed is held.
const wcLand = (x: number, z: number): [number, number] | null => {
  let bed = Infinity, lo = -Infinity, hi = Infinity;
  for (const R of WC_WATER) {
    if (Math.abs(z - R.z) > 70) continue;
    const [u, d] = wcAlong(R, x, z), w = wcWater(R, d), off = w ? Math.abs(u) - w.half : Infinity;
    if (!w) continue;
    if (off <= 0) { if (d >= R.bed0) bed = Math.min(bed, w.y - WC_CHANNEL.deep); continue; }
    if (off < WC_CHANNEL.edge || off > WC_CHANNEL.reach || d < R.bed0) continue;
    lo = Math.max(lo, w.y + WC_CHANNEL.bank); hi = Math.min(hi, w.y + WC_CHANNEL.bank + WC_CHANNEL.rise * off);
  }
  return bed < Infinity ? [bed, bed] : lo > -Infinity ? [lo, Math.max(lo, hi)] : null;
};
// wcCliff gives the steepest the land may stand (tools/hilltown.ts HdCliff): rock at the places WC_ROCK
// gives, and the field's own slope elsewhere.
const wcCliff = (x: number, z: number) => WC_WATER.some((R) => {
  if (Math.abs(z - R.z) > 75) return false;
  const [u, d] = wcAlong(R, x, z), w = wcWater(R, d);
  return !!w && Math.abs(u) < w.half + WC_ROCK.side && (R.bridges.some((b) => Math.abs(d - b) < WC_ROCK.bridge) || R.drops.some(([p, q]) => d > p - WC_ROCK.drop && d < q + WC_ROCK.drop));
}) ? CLIFF_STEEP : FIELD_STEEP;
// WC_MILL is where the watermill will stand beside the weir: its middle, its length along the creek, its
// width and the height its ground is held at. The held ground is smaller by FIELD_HOLD, which the hold
// itself adds, and by `spare` on the creek's side, where the bed and bank have the land.
const WC_MILL = { x: 18, z: 152, reach: 7, long: 14, wide: 9, y: 1.5, spare: 1.4 };
function wcMillHold(): HdHold {
  const R = WC_WATER[WC_MILL.reach], [u, d] = wcAlong(R, WC_MILL.x, WC_MILL.z), l = WC_MILL.long / 2 - FIELD_HOLD, u0 = u - WC_MILL.wide / 2 + WC_MILL.spare, u1 = u + WC_MILL.wide / 2 - FIELD_HOLD + 0.6;
  return { poly: ([[u0, d - l], [u1, d - l], [u1, d + l], [u0, d + l]] as HdPt[]).map(([p, q]) => [R.x + R.c * p + R.s * q, R.z - R.s * p + R.c * q] as HdPt), y: WC_MILL.y };
}

// The houses on a block too steep for lots stand within `near` m of a pavement, `gap` m apart.
const WC_HOUSES = { near: 17, gap: 12 };

// ---- Drawing the plan ------------------------------------------------------------------------
const wcAt = (r: number, c: number): HdPt => [WC_ROWS[r][2][2 * c], WC_ROWS[r][2][2 * c + 1]];
const WC_NC = WC_COLS.length, wcNode = (r: number, c: number) => r * WC_NC + c;
function wcLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrDraft["streets"] = [], notes: string[] = [];
  WC_ROWS.forEach((_, r) => WC_COLS.forEach((_, c) => { const [x, z] = wcAt(r, c); nodes.push({ x, z, y: wcHeight(r, c), joint: false }); }));
  const street = (a: number, b: number, name: string, role: HrRole = nodes[a].y === nodes[b].y ? "level" : "climb") => streets.push({ a, b, role, name, bend: 0 }) - 1;
  const out = new Set(WC_OUT.map((o) => o.join()));
  WC_ROWS.forEach(([name], r) => { for (let c = 0; c + 1 < WC_NC; c++) if (!out.has([r, c, r, c + 1].join())) street(wcNode(r, c), wcNode(r, c + 1), name); });
  WC_COLS.forEach((name, c) => { for (let r = 0; r + 1 < WC_ROWS.length; r++) if (!out.has([r, c, r + 1, c].join())) street(wcNode(r, c), wcNode(r + 1, c), name); });
  // Each gate stands on the rim at its old line, with its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${WC_ID}: gate ${i} is closed`);
    const gx = g.dir === 0 ? HD_RIM.x1 : g.dir === 2 ? HD_RIM.x0 : g.x, gz = g.dir === 1 ? HD_RIM.z0 : g.dir === 3 ? HD_RIM.z1 : g.z, inner = nodes.findIndex((n) => n.x === gx && n.z === gz);
    if (inner < 0) throw new Error(`${g.id}: no junction on the rim`);
    const outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends: [], notes };
}
// wcScenic tells whether the street between junctions a and b is tagged scenic: a bank road or a bridge.
function wcScenic(a: number, b: number): boolean {
  if (Math.max(a, b) >= WC_NC * WC_ROWS.length) return false;
  const ra = Math.floor(a / WC_NC), rb = Math.floor(b / WC_NC), ca = a % WC_NC, cb = b % WC_NC;
  return ca === cb ? WC_SCENIC.includes(ca) && ra >= WC_SCENIC_ROWS[0] && rb <= WC_SCENIC_ROWS[1] : ca === WC_BANKS[0] && cb === WC_BANKS[1] && ra >= WC_BRIDGES[0] && ra <= WC_BRIDGES[1];
}

// ---- The twin --------------------------------------------------------------------------------
// wcTown gives the town drawn flat, as a format-1 city file with its districts, facilities and lots, with
// the blocks' places and the nodes' heights beside it.
function wcTown() {
  const head = cityById(WC_ID);
  if (!head) throw new Error(`${WC_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = wcLayout(F0), notes = D.notes;
  const G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) G.addStreet(s.a, s.b, { inCity: s.role !== "gate" });
  G.finish();
  const at = ([x, z]: HdPt) => { const B = G.blocks.find((b) => inPoly(b.poly, x, z)); if (!B) throw new Error(`no block at ${x}, ${z}`); return B; };
  // `cell` gives the row and column of each block's north-west junction, a merged block's first.
  const cell = new Map<number, [number, number]>();
  for (let r = 0; r + 1 < WC_ROWS.length; r++) for (let c = 0; c + 1 < WC_NC; c++) {
    const q = [wcAt(r, c), wcAt(r, c + 1), wcAt(r + 1, c + 1), wcAt(r + 1, c)], b = at([0, 1].map((k) => q.reduce((t, p) => t + p[k], 0) / 4) as HdPt).id;
    if (!cell.has(b)) cell.set(b, [r, c]);
  }
  at(WC_LAKE).water = true;
  const ys = D.nodes.map((n) => n.y), y = (n: number) => ys[n], heights = new HillGround(G, { heights: ys });
  const creek = new Map(WC_WATER.map((R) => [at([R.x, R.z]).id, R])), parks = new Map(WC_PARKS.map(([x, z, id]) => [at([x, z]).id, id]));
  // (The height field answers for every creek block, for most of them stand level at their corners.)
  for (const b of creek.keys()) G.blocks[b].field = true;
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const open = (B: CBlock) => info[B.id].kind === "tier" && !creek.has(B.id) && !hrLots(G, heights, B, "residential", key).length;
  const district: District[] = G.blocks.map((B) => {
    const [r, c] = cell.get(B.id) ?? [-1, -1], between = ([a, b]: number[], v: number) => v >= a && v < b;
    if (B.water) return "industrial";
    if (parks.has(B.id)) return "park";
    if (creek.has(B.id) || open(B)) return "residential";
    if (between(WC_DOWNTOWN.r, r) && between(WC_DOWNTOWN.c, c)) return "downtown";
    return c === WC_BANKS[0] - 1 || c === WC_BANKS[1] ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map((B) => parks.get(B.id));
  const roomy = (B: CBlock) => info[B.id].plateau && !B.water && !!B.anchor && G.drivable(B.anchor.face);
  for (const [x, z, id] of [...WC_SITES, ...WC_PARKS]) { const B = at([x, z]); if (!roomy(B)) notes.push(`the ${id} at ${x}, ${z} is not on a plateau with room for a site`); }
  for (const [x, z, id] of WC_SITES) { const b = at([x, z]).id; district[b] = id === "bigBox" ? "commercial" : "industrial"; facility[b] = id; }
  // `shape` lists a level block's lots as a sloped one's are, which keeps its facility at the kerb
  // (siteLayout) whatever its district.
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot", shape = (b: number) => { info[b].kind = "tier"; };
  const shops = G.blocks.filter((B) => (district[B.id] === "commercial" || district[B.id] === "downtown") && !facility[B.id] && hrLots(G, heights, B, district[B.id], key).length);
  for (const [x, z] of WC_GROCERIES) {
    const B = shops.sort((p, q) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z)).shift();
    if (B) { facility[B.id] = "grocery"; shape(B.id); if (Math.hypot(B.cx - x, B.cz - z) > 60) notes.push(`the grocery asked for at ${x}, ${z} stands at ${B.cx.toFixed(0)}, ${B.cz.toFixed(0)}`); } else notes.push(`no block for the grocery at ${x}, ${z}`);
  }
  G.blocks.filter((B) => district[B.id] === "downtown" && !facility[B.id]).forEach((B, i) => { facility[B.id] = WC_MAIN[i % WC_MAIN.length]; });
  const tries = G.blocks.map(() => 0);
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}), ...(wcScenic(s.a, s.b) ? { tags: ["scenic" as const] } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])], at = inPoly(B.poly, q[0], q[1]) ? q : p;
      if (B.water) return { at, k: [B.kx, B.kz], district: district[i], water: true as const, outside: true as const };
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      return { at, k: [B.kx, B.kz], district: district[i], facility: fac, ...(creek.has(i) ? { field: true as const, lots: [] } : info[i].kind === "tier" ? { lots: hrLots(G, heights, B, district[i], key) } : {}) };
    });
    return { format: 1, id: WC_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // A block that is not on a plateau has its facility at the kerb (siteLayout). One whose draw is a site
  // draws again, and a block whose place makes it a parking garage has its lots listed.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id, kind = siteLayout(P, B.kx, B.kz).kind;
      if (B.water || info[i].plateau || kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${kind}`;
      if (kind === "garage") shape(i); else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  return { twin: fileOfTwin(), info, ys, D, G, creek, plaza: -1, key, F0, notes, open: G.blocks.map(open) };
}
type WcTown = ReturnType<typeof wcTown>;
// wcPieces cuts a reach's water half way between one drop and the next, for a falls recipe draws all the
// water between its drops white (src/falls.ts flRows). Each piece is a profile with at most one drop.
function wcPieces(R: WcReach): number[][] {
  const out: number[][] = [], p = R.prof;
  let from: number[] = p.slice(0, 3), at = 3;
  for (let i = 0; i + 1 < R.drops.length; i++) {
    const d = hdCm((R.drops[i][1] + R.drops[i + 1][0]) / 2), w = wcWater(R, d)!, cut = [d, w.y, w.half * 2].map(hdCm), piece = [...from];
    for (; p[at] < d; at += 3) piece.push(...p.slice(at, at + 3));
    out.push([...piece, ...cut]); from = cut;
  }
  return [...out, [...from, ...p.slice(at)]];
}
// wcDress adds the creek's water (docs/long-day-cities.md, "Raised rivers and waterfalls"), each stone with
// the piece it stands in.
function wcDress(P: CityPlan, C: CityContents, T: WcTown) {
  for (const [b, R] of T.creek) {
    const water = wcPieces(R).map((prof, i, all): Recipe => {
      const boulders: number[] = [];
      for (let k = 0; k < R.stones.length; k += 3) if ((i === 0 || R.stones[k + 1] >= prof[0]) && (i === all.length - 1 || R.stones[k + 1] < prof[prof.length - 3])) boulders.push(...R.stones.slice(k, k + 3));
      return { k: "falls", at: [R.x, R.z, R.yaw], s: 7 + WC_WATER.indexOf(R) + 10 * i, prof, creek: true, boulders };
    });
    C.blocks.set(b, [...C.blocks.get(b) ?? [], ...water]);
  }
}

// ---- The checks --------------------------------------------------------------------------------
function wcCheck(P: CityPlan, T: WcTown, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written);
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${Dh.tractor.length} to a tractor-trailer.`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  for (const k of ["dock", "kerb"]) if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === k)) problems.push(`no big-box store or grocery at a ${k} a tractor-trailer can serve`);
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  const count = new Map<string, number>();
  for (const [x, z] of Dh.keys) { const f = facilityAt(P, x, z); count.set(f, (count.get(f) ?? 0) + 1); }
  facts.push(`Facilities: ${[...count].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", ")}.`);
  if (written) {
    hdSites(P, problems);
    hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [wcMillHold()], wcCliff, wcLand));
    hdHouseChecks(P, problems, facts, (b) => T.open[b]);
    hdReadBack(P, written, problems);
    wcCreekCheck(P, T, problems, facts);
  }
  return { problems, facts };
}
// wcCreekCheck checks each reach. Every sample of the field under it lies 0.7 m or more under it,
// and every sample of its block from 1.2 m to 5 m past the water's edge stands above it, except those within
// 3 m of the block's edge, which the street there holds.
function wcCreekCheck(P: CityPlan, T: WcTown, problems: string[], facts: string[]) {
  const g = P.ground.grid!;
  for (const [b, R] of T.creek) {
    let under = Infinity, over = Infinity;
    for (let z = Math.round(R.z / 2) * 2 - 70; z <= R.z + 70; z += 2) for (let x = Math.round(R.x / 2) * 2 - 70; x <= R.x + 70; x += 2) {
      const [u, d] = wcAlong(R, x, z), w = wcWater(R, d), off = w ? Math.abs(u) - w.half : Infinity, y = hdFieldAt(g, x, z);
      if (!w || d < R.bed0) continue;
      if (off <= 0) under = Math.min(under, w.y - y); else if (off >= WC_CHANNEL.edge && off < 5 && inPoly(P.graph.blocks[b].poly, x, z) && polyDist(P.graph.blocks[b].poly, x, z) > 3) over = Math.min(over, y - w.y);
    }
    facts.push(`Creek, ${R.name}: its bed lies ${under.toFixed(2)} m or more under the water and its banks ${over.toFixed(2)} m or more above it.`);
    if (under < 0.7) problems.push(`${R.name}: its bed comes within ${under.toFixed(2)} m of the water`);
    if (over <= 0) problems.push(`${R.name}: its bank lies ${(-over).toFixed(2)} m under the water`);
  }
}

// wcFills draws the creek's blocks, the lake and the parks, for the plan's drawing.
function wcFills(T: WcTown): string {
  return T.G.blocks.map((B) => {
    const c = B.water ? "#8fc1e8" : T.creek.has(B.id) ? "#b7d8c0" : WC_PARKS.some(([x, z]) => inPoly(B.poly, x, z)) ? "#b9d99a" : WC_SITES.some(([x, z]) => inPoly(B.poly, x, z)) ? "#e3c9a0" : "";
    return c && `<polygon points="${B.poly.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${c}"/>`;
  }).join("") + WC_REACHES.map((R) => `<line x1="${R.a[0]}" y1="${R.a[1]}" x2="${R.b[0]}" y2="${R.b[1]}" stroke="#3a86c8" stroke-width="12"/>`).join("");
}

// Run as a tool: make willowdraft [WRITE=1] [ARGS=--check].
{
  const town = wcTown();
  wcProc.getBuiltinModule("node:fs").writeFileSync("build/willowdraft/plan.svg", hrSvg(town, wcFills(town)));
  runHillTool({
    id: WC_ID, style: STYLES.mainstreet, tool: "willowdraft", base: "willow-creek",
    header: [`// Willow Creek, a Main Street hill town round a winding creek (docs/long-day-cities.md). Written by tools/willowdraft.ts`, `// from its spec, which overwrites it (make willowdraft WRITE=1): change the spec there.`],
    draft: () => town,
    // (No house stands on the creek's banks: none lies within 0 m of a pavement. Nor does a tree of the
    // rules' or the field's.)
    houses: (B) => (town.creek.has(B.id) ? { near: 0, gap: 0 } : town.open[B.id] ? WC_HOUSES : null),
    clear: [...town.creek.keys()].map((b) => town.G.blocks[b].poly as HdPt[]),
    holds: [wcMillHold()], cliff: wcCliff, land: wcLand,
    dress: (P, C) => wcDress(P, C, town),
    check: (P, written) => wcCheck(P, town, written),
    summary: (P, check) => { const G = P.graph; return `${town.F0.name} (${WC_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/willowdraft.ts: ${G.nodes.length} nodes, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
