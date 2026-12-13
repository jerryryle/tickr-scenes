// This tool draws Millbrook, the hill town (src/ground.ts), from the spec below and writes its
// format-2 city file and its contents file:
//   make hilldraft [WRITE=1]
// Without WRITE=1 it writes them to build/hilldraft/draft/, with a JSON copy of the city file that
// `make citymap CITIES=build/hilldraft/draft/brick-millbrook.json` draws; with WRITE=1 it overwrites
// src_world/city-brick/millbrook/. Its report goes to build/hilldraft/hilldraft-brick-millbrook.txt.
//
// The town is a hill of level contour streets (rings) round an off-centre summit, with climbing
// streets (connectors) between them. Its cast:
//
// 1. Rings. Each is a convex polygon of straight, level streets round the summit centre (HD_CX, HD_CZ),
//    its sides in the twelve directions HD_DIRS apart, every side parallel to the same side of the
//    rings round it. From the top they are the summit ring S (a box round the plaza, HD_S), the
//    tiers T4 to T1 and the foot contour F, at the heights in HD_RINGS, then the mid-foot ring M at
//    0. A side's offset grows from ring to ring by its band's spacing (hdBand): 72 to 84 m from S to
//    T4, then about 70 m on the steep south-east flank and 100 m on the gentle north-west one,
//    staggered on the west-north-west and north-north-west sides.
// 2. Connectors. A vertex connector climbs from each bend of a ring to the same bend of the ring
//    above, so the bends of every ring lie on twelve straight climbing streets. A side longer than
//    HD_MAX_FACE is split by mid-side connectors square to it, each running on down to F. Every
//    connector arriving at a ring from above runs on down from the same junction, so each tier
//    block's upper face is one face. Below F the lines run on to M as level foot streets.
// 3. Tier blocks. A block between two rings has two rows of hand-shaped lots (cityfile.ts
//    CityFileLot, hdTierLots): an upper row fronting its upper ring and a lower row, two storeys
//    high and marked `back`, fronting its lower ring. Each row is level at its street's height, and
//    the rows are spaced by the bank tools/hillbank.ts lays between them. The scene draws the land
//    between them from the height field the tool bakes (hdField), and bank houses stand on it on
//    foundation storeys (hdBankHouses).
// 4. The shelf. A level loop at T1's height on the west flank, between T1 and a lane HD_SHELF.depth
//    uphill of it, holds the raised Ryder lot. No connector leaves its four junctions.
// 5. The foot. From M out to the rim the town is level: the gates' lines and the cuts in HD_FOOT,
//    with the site plateaus (docks, stands, the garage and the Ryder lot by g0) on its blocks.
//
// The gates keep the catalogue file's ids, order, outer ends and directions. Only their inner ends
// move, onto the rim.
//
// The tool draws the town flat first (a format-1 twin), picks each block's district and facility
// and its lots on the twin, drafts its contents and doors there with the rules (tools/ruleblocks.ts),
// and then writes the file with its heights as format 2. It reads that file back and checks it
// (`problems`); on any problem it prints the report and writes nothing.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { FIELD_STEEP, FIELD_ZERO, FLAT, HillGround, maxRise } from "../src/ground.ts";
import { BANK_HOLD, BankGround, bankBlend, bankMin, groundLots } from "./hillbank.ts";
import type { FieldGrid, Ground } from "../src/ground.ts";
import { BLOCK, LOT_TOP } from "../src/grid.ts";
import { districtFacility, FAC, facilityAt, RENTAL_LOTS, siteLayout } from "../src/facilities.ts";
import type { FacilityDef, FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { frameApply } from "../src/placed.ts";
import type { Recipe } from "../src/contents.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, cityProblems, contentsFileText, contentsPath, contentsRowsOf, fieldOf, fieldText } from "./cityfiles.ts";
import { stopSigns } from "./generatedplan.ts";
import { presetJunctionPosts } from "../src/signals.ts";
import { CLASS_MODELS, deliverableBlocks, stopGoals } from "../src/journey.ts";
import type { GoalClass } from "../src/journey.ts";
import type { DriverProbes } from "../src/cityprobes.ts";
import { cityBatches, FOOT_IN, HILL_CLEAR, HILL_SINK, hillSpan, kerbDoors, lotGround, parkedObstacles, pavementObstacles, siteSquare } from "../src/city.ts";
import { FACADE } from "../src/facadetiles.ts";
import type { TruckModel } from "../src/truckspec.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import type { CityContents } from "./cityfiles.ts";
import { TILE } from "../src/citygraph.ts";
import { unpackWorld } from "../src/worlddata.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
import { HD_HOUSE, HD_RIM, HD_ROW, HILL_GRADE, HILL_PEAK, HdLayout, hdBankHouses, hdClearStrips, hdCm, hdFacility, hdField, hdFieldChecks, hdFieldSpec, hdFieldTrees, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, hdTierLots, hdTreeByHouse, hdUnlevel, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt, HdSeg } from "./hilltown.ts";


// ---- The spec --------------------------------------------------------------------------------
const HD_ID = "brick-millbrook";
const HD_CX = 190, HD_CZ = 190;   // the summit centre
// The summit ring S: a box round the summit centre reaching HD_S.se m east and south, toward the
// steep flank, and HD_S.nw m west and north (m). The steep flank has room for only 7 m more than
// the first draft's 35 m; the rest of the box's size is on the gentle side.
const HD_S = { se: 42, nw: 55 };
const HD_DIRS = 12;                 // ring sides, each 30° round from the last, side 0 facing east (+x), side 3 south (+z)
// F's sides stand HD_F_SPAN[k] m out from the side or corner of a 35 m summit square, where the first
// draft put them, so the foot's streets and blocks, which meet F and M, stay where they were.
const HD_F_SPAN = [360, 360, 360, 360, 400, 450, 500, 500, 500, 500, 450, 400];
// The spacing between neighbouring rings' centrelines (m), by band and side (hdBand):
// 1. The crown band, S to T4, is HD_CROWN plus a tenth of the side's span from S to F past 360 m:
//    72 m on the steep flank and 84 m on the gentle one, deep enough for two rows and a bank of
//    about 18 m.
// 2. The four bands from T4 to F share the rest of the span, about 70 m each on the steep
//    south-east flank and 100 m on the gentle north-west one. An 8 m band is HD_RISE_ADJ / 2 wider
//    than that share and a 7 m band as much narrower, so the steep flank's 8 m connectors are long
//    enough for their rise.
// 3. On sides 7 and 8 (facing west-north-west and north-north-west), where F's span is even, the
//    bands are staggered by HD_WANDER m in turn: wider, narrower, wider, narrower. Refusal check 2
//    leaves room for no more. A connector meets its ring at 60° or more only while a band's
//    neighbouring sides stay within about 1.15 of each other, and F's span already grows by 1.11 to
//    1.125 a side between the flanks.
const HD_CROWN = 72, HD_RISE_ADJ = 0.055, HD_WANDER = 10;
const HD_RINGS = [
  { name: "Crown St", y: 38 }, { name: "Fourth Terrace", y: 30 }, { name: "Third Terrace", y: 22 },
  { name: "Second Terrace", y: 14 }, { name: "First Terrace", y: 7 }, { name: "Hillfoot Rd", y: 0 },
];
const HD_F = HD_RINGS.length - 1;
const HD_M_STEP = 70 / 72;          // M stands this many of a side's mean spacings (HD_F_SPAN over HD_F) outside F: 70 m on the steep flank
const HD_MAX_FACE = 140;            // a ring side longer than this between connectors is split (m)
const HD_MAX_FOOT = 160;            // an F side longer than this between lines gets a foot street out to M (m)
const HD_SHELF = { side: 6, apart: 100, depth: 61, ring: 4 };   // the shelf: on T1's west side, its cross streets 100 m apart, its lane 61 m uphill
const HD_DOCKS = 10, HD_YARDS = 4;  // the foot's docks and container yards, besides its Ryder lot, garage and farm stand
const HD_KEEP_SPLIT = new Set([2, 3, 4].map((r) => `${r},${HD_SHELF.side}`));   // (ring, side): never split, so no climbing street crosses the shelf
const HD_NAMES = ["Oak", "Elm", "Ash", "Birch", "Cedar", "Maple", "Pine", "Holly", "Hazel", "Rowan", "Laurel", "Willow",
  "Alder", "Beech", "Linden", "Poplar", "Spruce", "Larch", "Aspen", "Cherry", "Chestnut", "Walnut", "Hawthorn", "Sycamore",
  "Magnolia", "Cypress", "Hemlock", "Olive", "Plum", "Quince", "Juniper", "Yew"];
// The foot's streets beyond M, each laid from a point on a street already laid, in `dir`, to the
// first street it meets ("first"), or to the first of M, F or the rim, crossing the rest ("ring").
const HD_FOOT: { from: HdPt; dir: HdPt; to: "first" | "ring"; name: string }[] = [
  { from: [729, -592.06], dir: [-1, 0], to: "first", name: "39th St" },   // g1's line, across the north to the west rim
  ...[-615, -519, -345, -170, 8.68, 188.78, 370, 550].map((x) => ({ from: [x, HD_RIM.z0] as HdPt, dir: [0, 1] as HdPt, to: "first" as const, name: "" })),
  { from: [729, -357.79], dir: [-1, 0], to: "ring", name: "43rd St" },    // g2's line
  ...[-615, -519, -345, -170, 8.68, 188.78, 370].map((x) => ({ from: [x, -592.06] as HdPt, dir: [0, 1] as HdPt, to: "ring" as const, name: "" })),
  { from: [550, -592.06], dir: [0, 1], to: "first", name: "" },
  { from: [729, -150], dir: [-1, 0], to: "ring", name: "Mill St" },
  { from: [729, 119.3], dir: [-1, 0], to: "ring", name: "3rd St" },        // g3's line
  { from: [610.09, 729], dir: [0, -1], to: "ring", name: "Laurel Ave" },  // g12's line
  { from: [729, 520], dir: [-1, 0], to: "first", name: "Wharf St" },
  { from: [430, 729], dir: [0, -1], to: "ring", name: "Kiln Ave" },
  { from: [240.64, 729], dir: [0, -1], to: "ring", name: "Birch Ave" },   // g11's line
  { from: [9, 729], dir: [0, -1], to: "ring", name: "Oak Ave" },          // g0's line
  { from: [-168.97, 729], dir: [0, -1], to: "ring", name: "Bryant Ave" }, // g10's line
  { from: [-345, 729], dir: [0, -1], to: "ring", name: "Tanner Ave" },
  { from: [HD_RIM.x0, 3.04], dir: [1, 0], to: "ring", name: "1st St" },      // g7's line
  { from: [HD_RIM.x0, 198.72], dir: [1, 0], to: "ring", name: "4th St" },    // g8's line
  { from: [HD_RIM.x0, 545.28], dir: [1, 0], to: "ring", name: "10th St" },   // g9's line
  { from: [HD_RIM.x0, -300], dir: [1, 0], to: "ring", name: "Kiln St" },
  { from: [HD_RIM.x0, 370], dir: [1, 0], to: "ring", name: "Weir St" },
];
// Names of the foot's north-south lines by x, where HD_FOOT gives none.
const HD_FOOT_NS: Record<string, string> = { "-615": "Ash Ave", "-519": "Juniper Ave", "-345": "Tanner Ave", "-170": "Cooper Ave", "8.68": "Oak Ave", "188.78": "Cedar Ave", "370": "Forge Ave", "550": "Mason Ave" };

// ---- Geometry --------------------------------------------------------------------------------
const hdTh = (k: number) => (((k % HD_DIRS) + HD_DIRS) % HD_DIRS) * 2 * Math.PI / HD_DIRS;
const hdNrm = (k: number): HdPt => [Math.cos(hdTh(k)), Math.sin(hdTh(k))];   // side k's outward normal
const hdTan = (k: number): HdPt => [-Math.sin(hdTh(k)), Math.cos(hdTh(k))];  // along side k
const hdSide = (k: number) => ((k % HD_DIRS) + HD_DIRS) % HD_DIRS;
// The offset along side k's normal of a box reaching e east, s south, w west and n north of the
// summit centre: its side's, or its corner's on a slanted side.
function hdBox(k: number, e: number, s: number, w: number, n: number): number {
  const c = Math.cos(hdTh(k)), z = Math.sin(hdTh(k));
  return (c > 1e-9 ? e * c : c < -1e-9 ? -w * c : 0) + (z > 1e-9 ? s * z : z < -1e-9 ? -n * z : 0);
}
// Side k's offset from the summit centre: ring r (0 is S, HD_F is F), or M (r = HD_F + HD_M_STEP,
// past F by HD_M_STEP of the side's mean spacing over HD_F_SPAN).
const hdD0 = (k: number) => hdBox(k, HD_S.se, HD_S.se, HD_S.nw, HD_S.nw);
const hdFOff = (k: number) => hdBox(k, 35, 35, 35, 35) + HD_F_SPAN[hdSide(k)];
// Band j's spacing on side k (j 0 is S to T4, HD_F - 1 is T1 to F).
function hdBand(j: number, k: number): number {
  const span = hdFOff(k) - hdD0(k), crown = HD_CROWN + Math.max(0, span - 360) / 10;
  if (j === 0) return crown;
  const rise = HD_RINGS[j].y - HD_RINGS[j + 1].y, mean = (HD_RINGS[1].y - HD_RINGS[HD_F].y) / (HD_F - 1);
  const side = hdSide(k), wander = side === 7 || side === 8 ? HD_WANDER * (j % 2 ? 1 : -1) : 0;
  return (span - crown) / (HD_F - 1) * (1 + (rise - mean) * HD_RISE_ADJ) + wander;
}
function hdOff(r: number, k: number): number {
  if (r >= HD_F) return hdFOff(k) + (r - HD_F) * HD_F_SPAN[hdSide(k)] / HD_F;
  let o = hdD0(k);
  for (let j = 0; j < r; j++) o += hdBand(j, k);
  return o;
}
// The bend between sides k and k + 1 of ring r.
function hdBend(r: number, k: number): HdPt {
  const [a, b] = hdNrm(k), [c, d] = hdNrm(k + 1), p = hdOff(r, k), q = hdOff(r, k + 1), det = a * d - b * c;
  return [HD_CX + (p * d - q * b) / det, HD_CZ + (a * q - c * p) / det];
}
// The point t along side k of ring r (t measured from the summit centre's foot on it).
const hdSidePt = (r: number, k: number, t: number): HdPt => { const [nx, nz] = hdNrm(k), [tx, tz] = hdTan(k), o = hdOff(r, k); return [HD_CX + nx * o + tx * t, HD_CZ + nz * o + tz * t]; };
const hdT = (k: number, p: HdPt) => { const [tx, tz] = hdTan(k); return (p[0] - HD_CX) * tx + (p[1] - HD_CZ) * tz; };
// ---- Drawing the plan ------------------------------------------------------------------------
// What the drafting decided beside the file: each street's role (and ring), each ring's bends.
interface HdDraft { L: HdLayout; streets: HdSeg[]; gates: CityFileGate[]; outerOf: number[]; shelfAt: HdPt; lines: number }
function hdLayout(F0: CityFile): HdDraft {
  const L = new HdLayout(), ringY = (r: number) => (r <= HD_F ? HD_RINGS[r].y : 0);
  // The rings' bends, by bend k (between sides k and k + 1), and the square's corners.
  const bends: number[][] = [];
  for (let r = 1; r <= HD_F; r++) bends[r] = Array.from({ length: HD_DIRS }, (_, k) => L.node(hdBend(r, k), ringY(r)));
  const mBends = Array.from({ length: HD_DIRS }, (_, k) => L.node(hdBend(HD_F + HD_M_STEP, k), 0));
  const corner = (k: number) => k % 3 === 1;   // (bends 1, 4, 7 and 10 are on the square's corners' diagonals)
  const sq: number[] = [];
  for (let k = 0; k < HD_DIRS; k++) if (corner(k)) sq.push(L.node(hdBend(0, k), HD_RINGS[0].y));
  // The rings' sides and the rim.
  for (let i = 0; i < 4; i++) L.seg(sq[i], sq[(i + 1) % 4], "ring", HD_RINGS[0].name, 0);
  for (let r = 1; r <= HD_F; r++) for (let k = 0; k < HD_DIRS; k++) L.seg(bends[r][(k + HD_DIRS - 1) % HD_DIRS], bends[r][k], "ring", HD_RINGS[r].name, r);
  for (let k = 0; k < HD_DIRS; k++) L.seg(mBends[(k + HD_DIRS - 1) % HD_DIRS], mBends[k], "foot", "Mill Rd");
  const rim = [[HD_RIM.x0, HD_RIM.z0], [HD_RIM.x1, HD_RIM.z0], [HD_RIM.x1, HD_RIM.z1], [HD_RIM.x0, HD_RIM.z1]].map((p) => L.node(p as HdPt, 0));
  const rimNames = ["North Rd", "East Rd", "South Rd", "West Rd"];
  for (let i = 0; i < 4; i++) L.seg(rim[i], rim[(i + 1) % 4], "rim", rimNames[i]);
  // The vertex connectors, each bend's line from the top ring it is on down to F, then to M.
  let names = 0;
  const lineOut = (pts: number[], name: string) => {
    for (let i = 0; i + 1 < pts.length; i++) L.seg(pts[i], pts[i + 1], i + 1 < pts.length - 1 ? "connector" : "foot", name);
  };
  for (let k = 0; k < HD_DIRS; k++) {
    const pts = [...(corner(k) ? [sq[(k - 1) / 3]] : []), ...Array.from({ length: HD_F }, (_, r) => bends[r + 1][k]), mBends[k]];
    lineOut(pts, `${HD_NAMES[names++]} Hill`);
  }
  // The mid-side connectors: each ring's sides from T4 to T1 cut into pieces no longer than
  // HD_MAX_FACE between the lines already on them, each new line running down to F, then to M.
  const mids: { k: number; t: number; r: number }[] = [];
  const range = (r: number, k: number): [number, number] => [hdT(k, hdBend(r, k - 1)), hdT(k, hdBend(r, k))];
  for (let r = 1; r < HD_F; r++) for (let k = 0; k < HD_DIRS; k++) {
    if (HD_KEEP_SPLIT.has(`${r},${k}`)) continue;
    const [lo, hi] = range(r, k), ts = [lo, ...mids.filter((m) => m.k === k).map((m) => m.t).sort((p, q) => p - q), hi];
    for (let i = 0; i + 1 < ts.length; i++) {
      const n = Math.ceil((ts[i + 1] - ts[i]) / HD_MAX_FACE - 1e-9);
      for (let j = 1; j < n; j++) mids.push({ k, t: ts[i] + (ts[i + 1] - ts[i]) * j / n, r });
    }
  }
  for (const m of mids) {
    const pts = [...Array.from({ length: HD_F - m.r + 1 }, (_, i) => L.node(hdSidePt(m.r + i, m.k, m.t), ringY(m.r + i))), L.node(hdSidePt(HD_F + HD_M_STEP, m.k, m.t), 0)];
    lineOut(pts, `${HD_NAMES[names++ % HD_NAMES.length]} Rise`);
  }
  // Foot streets from F out to M where an F side has a long piece between lines.
  for (let k = 0; k < HD_DIRS; k++) {
    const [lo, hi] = range(HD_F, k), ts = [lo, ...mids.filter((m) => m.k === k).map((m) => m.t).sort((p, q) => p - q), hi];
    for (let i = 0; i + 1 < ts.length; i++) {
      const n = Math.ceil((ts[i + 1] - ts[i]) / HD_MAX_FOOT - 1e-9);
      for (let j = 1; j < n; j++) { const t = ts[i] + (ts[i + 1] - ts[i]) * j / n; L.seg(L.node(hdSidePt(HD_F, k, t), 0), L.node(hdSidePt(HD_F + HD_M_STEP, k, t), 0), "foot", "Mill Lane"); }
    }
  }
  // The shelf: two cross streets up from T1 and the lane between them, all at T1's height.
  const [slo, shi] = range(HD_SHELF.ring, HD_SHELF.side), smid = (slo + shi) / 2, y1 = HD_RINGS[HD_SHELF.ring].y;
  const up = (t: number) => { const p = hdSidePt(HD_SHELF.ring, HD_SHELF.side, t), [nx, nz] = hdNrm(HD_SHELF.side); return [L.node(p, y1), L.node([p[0] - nx * HD_SHELF.depth, p[1] - nz * HD_SHELF.depth], y1)]; };
  const [p1, q1] = up(smid - HD_SHELF.apart / 2), [p2, q2] = up(smid + HD_SHELF.apart / 2);
  L.seg(p1, q1, "shelf", "Shelf Lane"); L.seg(q1, q2, "shelf", "Shelf Lane"); L.seg(q2, p2, "shelf", "Shelf Lane");
  const sp0 = hdSidePt(HD_SHELF.ring, HD_SHELF.side, smid), [snx, snz] = hdNrm(HD_SHELF.side), shelfAt: HdPt = [sp0[0] - snx * HD_SHELF.depth / 2, sp0[1] - snz * HD_SHELF.depth / 2];
  // The gates: each on the rim at its old line, its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [], gateSegs: HdSeg[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${HD_ID}: gate ${i} is closed`);
    const inner: HdPt = g.dir === 0 ? [HD_RIM.x1, g.z] : g.dir === 2 ? [HD_RIM.x0, g.z] : g.dir === 1 ? [g.x, HD_RIM.z0] : [g.x, HD_RIM.z1];
    const a = L.node(inner, 0), b = L.nodes.push({ x: g.x, z: g.z, y: 0 }) - 1;
    outerOf.push(b);
    gateSegs.push({ a, b, role: "gate", name: F0.streets.find((s) => s.id === g.street)?.name ?? "" });
    gates.push({ id: g.id, street: -1, out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  // The foot beyond M.
  const ringStop = (s: HdSeg) => s.role === "rim" || (s.role === "foot" && s.name === "Mill Rd") || (s.role === "ring" && s.ring === HD_F);
  for (const f of HD_FOOT) L.ray(f.from, f.dir, f.to === "ring" ? ringStop : (s) => s.role !== "connector" && s.role !== "shelf", f.name || HD_FOOT_NS[String(f.from[0])] || "");
  L.crossings();
  // Each segment split at the junctions on it: the streets.
  const streets: HdSeg[] = [];
  for (const s of L.segs) { const ns = L.on(s); for (let i = 0; i + 1 < ns.length; i++) streets.push({ ...s, a: ns[i], b: ns[i + 1] }); }
  gateSegs.forEach((s, i) => { gates[i].street = streets.length; streets.push(s); });
  return { L, streets, gates, outerOf, shelfAt, lines: HD_DIRS + mids.length };
}

// ---- Blocks, districts, facilities and lots ----------------------------------------------------
// The ring polygons (S's square, then each ring's twelve bends), for telling a face's sides apart.
const hdRingPoly = (r: number): HdPt[] => r === 0 ? [1, 4, 7, 10].map((k) => hdBend(0, k)) : Array.from({ length: HD_DIRS }, (_, k) => hdBend(r, k));

function hdClassify(G: CityGraph, D: HdDraft, y: (n: number) => number): HdBlock[] {
  const polys = HD_RINGS.map((_, r) => hdRingPoly(r));
  return G.blocks.map((B) => {
    const plateau = isPlateau(G, B, y);
    if (inPoly(B.poly, HD_CX, HD_CZ)) return { kind: "plaza", band: -1, upper: [], lower: [], plateau };
    if (inPoly(B.poly, D.shelfAt[0], D.shelfAt[1])) return { kind: "shelf", band: -1, upper: [], lower: [], plateau };
    let band = Infinity;
    const outer = new Map<number, number[]>();
    for (const f of B.faces) {
      const s = D.streets[f >> 1];
      if (s.role !== "ring" || s.ring === undefined || s.ring >= HD_F) continue;
      const P = G.facePt(f, G.faceLen(f) / 2, 5);
      if (inPoly(polys[s.ring], P.x, P.z)) continue;
      band = Math.min(band, s.ring);
      outer.set(s.ring, [...(outer.get(s.ring) ?? []), f]);
    }
    if (band === Infinity) return { kind: "foot", band: -1, upper: [], lower: [], plateau };
    const ys = B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)]), lo = Math.min(...ys);
    const lower = B.faces.filter((f) => y(G.streets[f >> 1].n0) === lo && y(G.streets[f >> 1].n1) === lo);
    return { kind: "tier", band, upper: outer.get(band)!, lower, plateau };
  });
}


// ---- The twin, the file and the checks -------------------------------------------------------
const hdProc = (globalThis as any).process, hdFs = hdProc.getBuiltinModule("node:fs");

// The town drawn flat, as a format-1 city file with its districts, facilities and lots, and the
// blocks' places; its heights by node.
function hdTown(): { twin: CityFile; info: HdBlock[]; ys: number[]; D: HdDraft; plaza: number; key: number; F0: CityFile; notes: string[]; rows: ({ rd: number; depth: number } | undefined)[] } {
  const head = cityById(HD_ID);
  if (!head) throw new Error(`${HD_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = hdLayout(F0), L = D.L, notes: string[] = [];
  // The graph, to find the blocks.
  const G = new CityGraph();
  L.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) G.addStreet(s.a, s.b, { inCity: s.role !== "gate" });
  G.finish();
  const ys = L.nodes.map((n) => n.y), info = hdClassify(G, D, (n) => ys[n]);
  // (The heights' street profiles, for the rows' clearance from the climbing streets.)
  const heights = new HillGround(G, { heights: ys });
  const plaza = info.findIndex((b) => b.kind === "plaza");
  // Districts by band, and the foot's sites.
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt);
  // (Whether a commercial block with room for a site is a parking garage: facilities.ts siteLayout.)
  const garage = (B: CBlock) => !!B.anchor && h(B, 0x6a7a) < 0.2;
  const district: District[] = G.blocks.map((B, i) => {
    const I = info[i];
    if (I.kind === "plaza") return "commercial";
    if (I.kind === "shelf") return "industrial";
    if (I.kind === "tier") return I.band === 0 ? "commercial" : h(B, 0xd15) < [1, 0.5, 0.35, 0.2, 0][I.band] ? "commercial" : "residential";
    return h(B, 0xd15) < 0.3 ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined);
  facility[info.findIndex((b) => b.kind === "shelf")] = "rentalLot";
  // The foot's plateaus with room for a site: the Ryder lot nearest g0, a garage on the steep
  // flank, a park with a farm stand on the gentle one, and docks and container stands.
  const sited = G.blocks.filter((B, i) => info[i].kind === "foot" && info[i].plateau && B.anchor && G.drivable(B.anchor.face));
  const steep = (B: CBlock) => B.cx > 585 || B.cz > 585;
  const near = (x: number, z: number) => (p: CBlock, q: CBlock) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z);
  const take = (B: CBlock | undefined, d: District, f: FacilityId | null, what: string) => {
    if (!B) { notes.push(`no block for ${what}`); return; }
    sited.splice(sited.indexOf(B), 1); district[B.id] = d; if (f) facility[B.id] = f;
  };
  take(sited.slice().sort(near(9, HD_RIM.z1))[0], "industrial", "rentalLot", "the Ryder lot by g0");
  take(sited.filter((B) => steep(B) && garage(B)).sort(near(HD_RIM.x1, HD_RIM.z1))[0], "commercial", null, "the garage");
  take(sited.filter((B) => !steep(B)).sort(near(HD_RIM.x0 + 100, 100))[0], "park", "farm", "the park's farm stand");
  // (Of the rest, on the steep flank docks, and on the gentle one docks and container yards in
  // turn, then shops and houses.)
  const rest = sited.sort((p, q) => Number(steep(q)) - Number(steep(p)) || h(p, 0x51e) - h(q, 0x51e));
  let docks = 0, yards = 0;
  for (const B of rest) {
    const dock = docks < HD_DOCKS && (steep(B) || docks <= yards * 2), yard = !dock && yards < HD_YARDS;
    if (dock) { docks++; district[B.id] = "industrial"; facility[B.id] = hdFacility(key, B.kx, B.kz, "industrial", 0, hdIsDock); }
    else if (yard) { yards++; district[B.id] = "industrial"; facility[B.id] = yards === 1 ? "lumberYard" : hdFacility(key, B.kx, B.kz, "industrial", 0, (id) => !hdIsDock(id) && id !== "rentalLot"); }
  }
  // The named trades the scenarios use: a hardware shop on T3, a deli on T2 and a school.
  // (Each among the band's free blocks with an upper row, as the groceries below are picked.)
  const fronted = (i: number) => hdTierLots(G, G.blocks[i], info[i], district[i], key, false, heights, new Set()).lots.some((l) => !l.back);
  const tierOf = (band: number, d?: District) => G.blocks.filter((B, i) => info[i].kind === "tier" && info[i].band === band && (!d || district[i] === d) && !facility[i] && fronted(i));
  const named: [number, District, FacilityId][] = [[2, "commercial", "hardware"], [3, "commercial", "deli"], [3, "residential", "school"]];
  for (const [band, d, f] of named) {
    const B = tierOf(band, d)[0] ?? tierOf(band)[0];
    if (!B) { notes.push(`no band-${band} block for the ${f}`); continue; }
    district[B.id] = d; facility[B.id] = f;
  }
  // A grocery on each band from F-T1 (band 4) to T3-T4 (band 1), so a tractor-trailer has a kerb
  // stop on every tier (pallets go only to groceries and big-box stores, src/cargo.ts). Each takes
  // the band's free block with an upper row and the longest upper face; a tier block's facility is
  // at the kerb
  // (facilities.ts siteLayout: its lots are hand-shaped).
  const front = (i: number) => info[i].upper.reduce((s, f) => s + G.faceA1(f) - G.faceA0(f), 0);
  for (let band = 1; band < HD_F; band++) {
    const B = G.blocks.filter((_, i) => info[i].kind === "tier" && info[i].band === band && !facility[i] && hdTierLots(G, G.blocks[i], info[i], "commercial", key, false, heights, new Set()).lots.some((l) => !l.back)).sort((p, q) => front(q.id) - front(p.id))[0];
    if (!B) { notes.push(`no band-${band} block for a grocery`); continue; }
    district[B.id] = "commercial"; facility[B.id] = "grocery";
  }
  // Every other facility by its district's draw, at the kerb (siteLayout) on every block not on a
  // plateau: a dock, a rental lot or an industrial district is a site, and a commercial block may
  // be drawn a garage, which turns it residential.
  const tries = G.blocks.map(() => 0), rows: ({ rd: number; depth: number } | undefined)[] = [], drop = new Set<string>();
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = L.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      const own = info[i].kind === "tier" ? hdTierLots(G, B, info[i], district[i], key, info[i].band === 0, heights, drop) : null;
      if (own) rows[i] = own;
      // (A tier block too shallow for rows keeps an empty list, so the rules draw no lots on its bank.)
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(own ? { lots: own.lots } : {}) };
    });
    return { format: 1, id: HD_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  const settle = () => { for (let round = 0; ; round++) {
    const F = fileOfTwin(), P = new CityPlan(key, STYLES[F.style], key, F);
    P.listedPlaza = plaza;
    let changed = false;
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau && info[i].kind !== "plaza") continue;
      if (siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed = true;
      if (district[i] === "commercial" && !facility[i]) district[i] = "residential";
      else if (!facility[i]) tries[i]++;
      else { notes.push(`block ${B.kx},${B.kz}: its ${facility[i]} is not at the kerb`); facility[i] = undefined; }
    }
    if (!changed) break;
    if (round > 40) throw new Error("the facilities never settle at the kerb");
  } };
  settle();
  // A lot the ground does not hold level, at a row's end where a climbing street's blend reaches it
  // wider than hdTierLots allowed for, is dropped, and the town settled again, until none is.
  for (let pass = 0; ; pass++) {
    const F = fileOfTwin(), P = new CityPlan(key, STYLES[F.style], key, F), bad = hdUnlevel(P, ys);
    if (!bad.length) break;
    if (pass > 6) throw new Error(`${bad.length} lots never stand level`);
    for (const k of bad) drop.add(k);
    settle();
  }
  return { twin: fileOfTwin(), info, ys, D, plaza, key, F0, notes, rows };
}

// What is wrong with the drafted file, read back as `P`, and what the report says of it: refusal
// checks 1 to 7 on its streets and blocks, and with `written` (the file and contents P was read
// from) checks 8 to 11 on its stops, sites, roofs and read-back too.
function hdCheck(P: CityPlan, T: ReturnType<typeof hdTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], D = T.D, y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  // The gates.
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  // 1. Whole metres from 0 to HILL_PEAK; the rim, the gate streets and outside them at 0.
  for (const n of G.nodes) {
    if (n.y < 0 || n.y > HILL_PEAK || n.y !== Math.round(n.y)) problems.push(`node ${n.id}: height ${n.y}`);
    const onRim = n.x <= HD_RIM.x0 + 0.01 || n.x >= HD_RIM.x1 - 0.01 || n.z <= HD_RIM.z0 + 0.01 || n.z >= HD_RIM.z1 - 0.01;
    if (onRim && n.y !== 0) problems.push(`node ${n.id}: on or outside the rim at ${n.y}`);
  }
  // 2. Level rings; every street within maxRise of its eased length; every corner at a connector's
  //    ends 60° or more (the angle between neighbouring arms there, which is what makes a mouth
  //    long and a block's corner sharp).
  let steep = 0, slack = Infinity, minAngle = 360;
  for (const st of G.streets) {
    const s = D.streets[st.id], y0 = y(st.n0), y1 = y(st.n1);
    if ((s.role === "ring" || s.role === "shelf" || s.role === "rim") && y0 !== y1) problems.push(`street ${st.id} (${s.name}): not level`);
    const E = Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), cap = maxRise(E, HILL_GRADE), rise = Math.abs(y1 - y0);
    if (rise > cap + 1e-9) problems.push(`street ${st.id} (${s.name}): rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
    if (rise > 0) { slack = Math.min(slack, cap - rise); for (let u = 0.02; u < 1; u += 0.02) steep = Math.max(steep, Math.abs(gr.grade(st.id, st.len * u))); }
    if (s.role !== "connector") continue;
    for (const n of [st.n0, st.n1]) {
      const A = G.nodes[n].arms;
      A.forEach((a, i) => {
        const gap = ((A[(i + 1) % A.length].h - a.h) * 180 / Math.PI + 720) % 360;
        minAngle = Math.min(minAngle, gap);
        if (gap < 60 - 1e-6) problems.push(`street ${st.id} (${s.name}): a ${gap.toFixed(1)}° corner at node ${n}`);
      });
    }
  }
  facts.push(`Steepest grade ${(steep * 100).toFixed(1)}%; least slack under maxRise ${slack.toFixed(2)} m; the sharpest corner at a connector's end ${minAngle.toFixed(1)}°.`);
  // 3. No ring junction above F with two arms.
  for (const n of G.nodes) if (n.y > 0 && n.arms.length === 2 && n.arms.every((a) => D.streets[a.street].role === "ring")) problems.push(`node ${n.id}: a bend of two arms on a ring at ${n.y} m`);
  // 4 and 5. Every site on a plateau, the shelf too; every other block at the kerb.
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    const I = T.info[i], L = siteLayout(P, B.kx, B.kz), flat = isPlateau(G, B, y);
    kinds.set(`${I.kind} ${L.kind}`, (kinds.get(`${I.kind} ${L.kind}`) ?? 0) + 1);
    if (L.kind !== "kerb" && !flat) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
    if (I.kind === "shelf" && (!flat || L.kind !== "lot")) problems.push(`the shelf ${B.kx},${B.kz}: ${L.kind}${flat ? "" : ", not a plateau"}`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}.`);
  const sites = G.blocks.flatMap((B) => {
    const L = siteLayout(P, B.kx, B.kz);
    if (L.kind === "kerb" || L.kind === "interchange") return [];
    const f = P.face(B.kx, B.kz, L.side), st = G.streets[f >> 1];
    return [`${B.kx},${B.kz} ${L.kind} ${facilityAt(P, B.kx, B.kz)} on ${D.streets[st.id].name} at ${y(st.n0)} m`];
  });
  facts.push(`Sites: ${sites.join("; ")}.`);
  const named = G.blocks.filter((B) => ["hardware", "deli", "school"].includes(facilityAt(P, B.kx, B.kz)) && T.info[B.id].kind === "tier");
  facts.push(`Named tier trades: ${named.map((B) => `${facilityAt(P, B.kx, B.kz)} ${B.kx},${B.kz} on ${D.streets[T.info[B.id].upper[0] >> 1].name}`).join("; ")}.`);
  if (written) hdStops(P, T, problems, facts);
  // 6. Tier blocks' lots: in two rows 12-20 m deep, the upper on its upper faces and the lower,
  //    `back`, on its lower faces; the facility's doors only on the upper row's faces, and at least
  //    one where it has an upper row. A tier block has no rows only where its depth is too short
  //    for them. With the file as written, every sloping land block is answered by the height
  //    field. (That each lot's open area is level at its face's height is F3's: under its building
  //    the field lies within the building's envelope, F4.)
  let lots = 0, tiers = 0;
  const split: string[] = [], bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const I = T.info[i];
    const own = P.fileLots(B.id) ?? [];
    if (written && hdSloped(G, gr, B) && !gr.sloped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and the height field does not answer it`);
    if (I.kind !== "tier") { if (own.length) problems.push(`block ${B.kx},${B.kz}: hand-shaped lots off the tiers`); return; }
    tiers++; lots += own.length;
    if (I.upper.length > 1) split.push(`${B.kx},${B.kz}`);
    if (!own.length) { bare.push(`${B.kx},${B.kz} (${(T.rows[i]?.depth ?? 0).toFixed(1)} m deep)`); if ((T.rows[i]?.rd ?? 0) >= HD_ROW[0]) problems.push(`tier block ${B.kx},${B.kz}: no lots`); }
    const fronted = new Set(own.filter((l) => !l.back).map(lotFace)), doors = P.fileDoors(B.id);
    if (doors?.some((d) => !fronted.has(B.sides[d.side]))) problems.push(`tier block ${B.kx},${B.kz}: a door off its upper row's faces`);
    if (doors && !doors.length && fronted.size) problems.push(`tier block ${B.kx},${B.kz}: no door on its upper row's faces`);
    for (const l of own) {
      const f = lotFace(l);
      const lowFront = !own.some((m) => m.back) && !own.some((m) => I.upper.includes(lotFace(m)));   // (a block stopped at on its lower row: hdTierLots)
      if (!(l.back || lowFront ? I.lower : I.upper).includes(f)) problems.push(`tier block ${B.kx},${B.kz}: a${l.back ? " back" : "n upper"} lot off its ${l.back ? "lower" : "upper"} faces`);
      if (!gr.levelFace(f)) problems.push(`tier block ${B.kx},${B.kz}: a lot on a face that climbs`);
      if (l.depth < HD_ROW[0] || l.depth > HD_ROW[1]) problems.push(`tier block ${B.kx},${B.kz}: a lot ${l.depth} m deep`);
    }
  });
  facts.push(`Tier blocks ${tiers}, with ${lots} lots${split.length ? `; ${split.length} with an upper face split by a junction across it (${split.join(" ")})` : ""}; ${bare.length} too shallow for rows (${bare.join(", ") || "none"}).`);
  // 7. The plaza, at the summit.
  const PB = G.blocks[T.plaza];
  if (P.plaza !== T.plaza) problems.push("the plaza is not the summit's block");
  if (PB.faces.some((f) => { const st = G.streets[f >> 1]; return y(st.n0) !== HD_RINGS[0].y || y(st.n1) !== HD_RINGS[0].y; })) problems.push(`the plaza's junctions are not all at ${HD_RINGS[0].y} m`);
  facts.push(`Plaza ${PB.kx},${PB.kz}: ${Math.round(PB.area)} m² between its pavements' backs.`);
  // (What the layout's shapes come to: its shortest streets, smallest blocks and tier lots' sizes.)
  const short = G.streets.filter((st) => st.inCity && st.len < 30).map((st) => `${st.id} ${D.streets[st.id].name} ${st.len.toFixed(1)} m`);
  const small = G.blocks.filter((B) => B.area < 1500).map((B) => `${B.kx},${B.kz} ${Math.round(B.area)} m² (${T.info[B.id].kind})`);
  const all = G.blocks.flatMap((B) => P.fileLots(B.id) ?? []), widths = all.map((l) => l.a1 - l.a0);
  facts.push(`Streets under 30 m: ${short.join(", ") || "none"}. Blocks under 1,500 m²: ${small.join(", ") || "none"}.`);
  facts.push(`Tier lots ${Math.min(...widths).toFixed(1)}-${Math.max(...widths).toFixed(1)} m wide.`);
  facts.push(...hdBandFacts(P, T));
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts)); hdHouseChecks(P, problems, facts); hdReadBack(P, written, problems); }
  return { problems, facts };
}

// What the tier blocks' rows come to, by band: the depth between pavement backs at each block's
// longest upper face's middle, the rows' depth, the bank between their holds, the lots in each row,
// and how much of the upper and lower frontage the rows cover. And the foot blocks whose key or
// facility is not the catalogue file's.
function hdBandFacts(P: CityPlan, T: ReturnType<typeof hdTown>): string[] {
  const G = P.graph, out: string[] = [];
  const rng = (v: number[]) => v.length ? `${Math.min(...v).toFixed(1)}-${Math.max(...v).toFixed(1)}` : "-";
  for (let band = 0; band < HD_F; band++) {
    const Bs = G.blocks.filter((B) => T.info[B.id].kind === "tier" && T.info[B.id].band === band);
    const r = Bs.map((B) => T.rows[B.id]).filter((x) => !!x && x.rd > 0) as { rd: number; depth: number }[];
    const rise = HD_RINGS[band].y - (band + 1 < HD_RINGS.length ? HD_RINGS[band + 1].y : 0);
    let up = 0, lo = 0, upLen = 0, loLen = 0, upFront = 0, loFront = 0;
    for (const B of Bs) {
      const I = T.info[B.id], own = P.fileLots(B.id) ?? [];
      for (const l of own) { if (l.back) { lo++; loLen += l.a1 - l.a0; } else { up++; upLen += l.a1 - l.a0; } }
      upFront += I.upper.reduce((s, f) => s + G.faceA1(f) - G.faceA0(f), 0); loFront += I.lower.reduce((s, f) => s + G.faceA1(f) - G.faceA0(f), 0);
    }
    out.push(`Band ${HD_RINGS[band].name} to ${HD_RINGS[band + 1].name} (${rise} m, bank at least ${bankMin(rise).toFixed(1)} m): ${Bs.length} blocks, ${r.length} with rows; depth ${rng(r.map((x) => x.depth))} m, rows ${rng(r.map((x) => x.rd))} m, bank ${rng(r.map((x) => x.depth - 2 * x.rd - 2 * BANK_HOLD))} m; upper row ${up} lots over ${(100 * upLen / Math.max(1, upFront)).toFixed(0)}% of ${upFront.toFixed(0)} m of frontage, lower row ${lo} lots over ${(100 * loLen / Math.max(1, loFront)).toFixed(0)}% of ${loFront.toFixed(0)} m.`);
  }
  const old = new Map(T.F0.blocks.map((b) => [`${b.k[0]},${b.k[1]}`, b.facility]));
  const moved = G.blocks.filter((B) => T.info[B.id].kind === "foot" && old.get(`${B.kx},${B.kz}`) !== facilityAt(P, B.kx, B.kz)).map((B) => `${B.kx},${B.kz} ${facilityAt(P, B.kx, B.kz)}`);
  out.push(`Foot blocks whose key or facility is not the catalogue file's: ${moved.join(", ") || "none"}.`);
  return out;
}

// 8. Every block deliverable in the flat twin is deliverable on the hill for every truck class; each
//    band from F-T1 to T3-T4 has a tier block a tractor-trailer serves; every dock and rental lot is
//    served by a tractor-trailer, and every other site is deliverable.
function hdStops(P: CityPlan, T: ReturnType<typeof hdTown>, problems: string[], facts: string[]) {
  const G = P.graph, k = ([x, z]: [number, number]) => `${x},${z}`, D = deliverableBlocks(P), flat = deliverableBlocks(P, FLAT);
  const keys = new Set(D.keys.map(k)), served = new Set(D.tractor.map(k));
  for (const b of flat.keys) if (!keys.has(k(b))) problems.push(`block ${k(b)}: not deliverable on the hill for every truck class`);
  const bands = [1, 2, 3, 4].map((band) => {
    const Bs = G.blocks.filter((B) => T.info[B.id].kind === "tier" && T.info[B.id].band === band), tr = Bs.filter((B) => served.has(`${B.kx},${B.kz}`));
    if (!tr.length) problems.push(`band ${band}: no tier block a tractor-trailer serves`);
    return `${band}: ${Bs.filter((B) => keys.has(`${B.kx},${B.kz}`)).length} of ${Bs.length} deliverable, ${tr.length} to a tractor-trailer (${tr.filter((B) => ["grocery", "bigBox"].includes(facilityAt(P, B.kx, B.kz))).map((B) => `${B.kx},${B.kz} ${facilityAt(P, B.kx, B.kz)}`).join(" ") || "no pallet stop"})`;
  });
  facts.push(`Tier blocks by band (1 is T3-T4, 4 is F-T1): ${bands.join("; ")}.`);
  let sites = 0;
  for (const B of G.blocks) {
    const L = siteLayout(P, B.kx, B.kz), at = `${B.kx},${B.kz}`;
    if (L.kind === "kerb" || L.kind === "interchange") continue;
    sites++;
    const tractor = L.kind === "dock" || RENTAL_LOTS.includes(facilityAt(P, B.kx, B.kz));
    if (!keys.has(at)) problems.push(`site ${at} (${L.kind}): not deliverable`);
    else if (tractor && !served.has(at)) problems.push(`site ${at} (${L.kind}): not served by a tractor-trailer`);
  }
  facts.push(`Deliverable blocks ${D.keys.length} (flat ${flat.keys.length}), ${D.tractor.length} to a tractor-trailer; ${sites} sites kept.`);
}

// The rings' heights and spacings as drawn: each side's centreline offset, ring to ring.
function hdRingFacts(P: CityPlan, D: HdDraft): string[] {
  const G = P.graph, out: string[] = [];
  const offs = HD_RINGS.map((_, r) => Array.from({ length: HD_DIRS }, (_, k) => {
    if (r === 0 && k % 3) return NaN;
    const st = G.streets.find((s) => { const d = D.streets[s.id]; if (d.role !== "ring" || d.ring !== r) return false; const [nx, nz] = hdNrm(k), A = G.nodes[s.n0], B = G.nodes[s.n1]; return Math.abs((B.x - A.x) * nx + (B.z - A.z) * nz) < 0.05 && (A.x - HD_CX) * nx + (A.z - HD_CZ) * nz > 0; })!;
    const A = G.nodes[st.n0], [nx, nz] = hdNrm(k);
    return (A.x - HD_CX) * nx + (A.z - HD_CZ) * nz;
  }));
  HD_RINGS.forEach((R, r) => {
    const ys = new Set(G.streets.filter((s) => D.streets[s.id].role === "ring" && D.streets[s.id].ring === r).flatMap((s) => [G.nodes[s.n0].y, G.nodes[s.n1].y]));
    const gaps = r === 0 ? "" : `; spacing to the ring above by side (0 east, 3 south, 6 west, 9 north): ${offs[r].map((o, k) => (o - (r === 1 && k % 3 ? hdD0(k) : offs[r - 1][k])).toFixed(1)).join(" ")}`;
    out.push(`${R.name}: ${[...ys].join("/")} m${gaps}.`);
  });
  return out;
}

// Run as a tool: make hilldraft [WRITE=1] [ARGS=--check]. (Imported by a test, it only lends what
// it exports.) With --check it drafts nothing and runs every refusal check on the catalogue's
// Millbrook as the pipeline after the tool left it (docs/long-day-cities.md, "Authoring").
if (/hilldraft\.mjs$/.test(hdProc.argv[1] ?? "")) {
  let T: ReturnType<typeof hdTown> | null = null;
  const town = () => (T ??= hdTown());
  runHillTool({
    id: HD_ID, style: STYLES.brick, tool: "hilldraft", base: "millbrook",
    header: [`// Millbrook, a brick hill town (docs/long-day-cities.md). Written by tools/hilldraft.ts from its spec, which`, `// overwrites it (make hilldraft WRITE=1): change the spec there.`],
    draft: town,
    check: (P, written) => hdCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return [`${town().F0.name} (${HD_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/hilldraft.ts: summit centre (${HD_CX}, ${HD_CZ}), ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, ${town().D.lines} climbing lines.`, ...hdRingFacts(P, town().D)].join("\n"); },
  });
}
