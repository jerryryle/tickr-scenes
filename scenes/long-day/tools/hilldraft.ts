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

type HdPt = [number, number];

// ---- The spec --------------------------------------------------------------------------------
export const HILL_PEAK = 40;     // every junction stays at or under this (m); the blimp flies over it (ambient.ts)
export const HILL_GRADE = 0.2;   // the steepest grade a street may have (ground.ts maxRise)
const HD_ID = "brick-millbrook";
const HD_CX = 190, HD_CZ = 190;   // the summit centre
const HD_RIM = { x0: -711, x1: 729, z0: -711, z1: 729 };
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
const HD_ROW = [12, 20];             // a tier block's rows' depth: none under the first, at most the second (m)
const HD_BLEND_SPARE = 1.5;         // a row stops this much further from a climbing street than its blend and hold (m)
const HD_DOCKS = 10, HD_YARDS = 4;  // the foot's docks and container yards, besides its Ryder lot, garage and farm stand
const HD_SNAP = 20;                 // a foot street's end this near a junction on the street it meets ends there instead (m)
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
const hdCm = (v: number) => Math.round(v * 100) / 100;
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
// Where segment p-q crosses segment a-b: the params along each, or null.
function hdCross(p: HdPt, q: HdPt, a: HdPt, b: HdPt): [number, number] | null {
  const rx = q[0] - p[0], rz = q[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
  return [t, u];
}
// How far along segment a-b point p lies (0 to 1), and its distance from the line.
function hdAlong(p: HdPt, a: HdPt, b: HdPt): [number, number] {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2;
  return [u, Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / Math.sqrt(L2)];
}

// ---- The street plan as segments ---------------------------------------------------------------
// A junction: its place, height and what it belongs to; a segment: a straight run between two
// junctions, split later at every junction that lies on it.
type HdRole = "ring" | "connector" | "foot" | "rim" | "shelf" | "gate";
interface HdNode { x: number; z: number; y: number }
interface HdSeg { a: number; b: number; role: HdRole; name: string; ring?: number }
class HdLayout {
  nodes: HdNode[] = [];
  segs: HdSeg[] = [];
  node(p: HdPt, y: number): number {
    const x = hdCm(p[0]), z = hdCm(p[1]);
    const i = this.nodes.findIndex((n) => Math.abs(n.x - x) < 0.05 && Math.abs(n.z - z) < 0.05);
    if (i >= 0) { if (this.nodes[i].y !== y) throw new Error(`junction at ${x}, ${z}: heights ${this.nodes[i].y} and ${y}`); return i; }
    this.nodes.push({ x, z, y });
    return this.nodes.length - 1;
  }
  pt(i: number): HdPt { return [this.nodes[i].x, this.nodes[i].z]; }
  seg(a: number, b: number, role: HdRole, name: string, ring?: number) { if (a !== b) this.segs.push({ a, b, role, name, ...(ring !== undefined ? { ring } : {}) }); }
  // The junctions on segment s, its ends included, in order from a.
  on(s: HdSeg): number[] {
    const A = this.pt(s.a), B = this.pt(s.b), out: [number, number][] = [];
    this.nodes.forEach((n, i) => { const [u, d] = hdAlong([n.x, n.z], A, B); if (d < 0.06 && u > -1e-9 && u < 1 + 1e-9) out.push([u, i]); });
    return out.sort((p, q) => p[0] - q[0]).map((e) => e[1]);
  }
  // A street from p along dir to the first segment `stop` accepts, ending at a junction on it within
  // HD_SNAP of where it meets it, or a new one there.
  ray(p: HdPt, dir: HdPt, stop: (s: HdSeg) => boolean, name: string) {
    const a = this.node(p, 0), P = this.pt(a), Q: HdPt = [P[0] + dir[0] * 5000, P[1] + dir[1] * 5000];
    let best: { t: number; s: HdSeg; at: HdPt } | null = null;
    for (const s of this.segs) {
      if (!stop(s) || s.a === a || s.b === a) continue;
      const c = hdCross(P, Q, this.pt(s.a), this.pt(s.b));
      if (c && c[0] > 1e-6 && c[1] >= -1e-9 && c[1] <= 1 + 1e-9 && (!best || c[0] < best.t)) best = { t: c[0], s, at: [P[0] + (Q[0] - P[0]) * c[0], P[1] + (Q[1] - P[1]) * c[0]] };
    }
    if (!best) throw new Error(`foot street from ${p}: meets nothing`);
    let b = -1, bd = HD_SNAP;
    for (const i of this.on(best.s)) { const d = Math.hypot(this.nodes[i].x - best.at[0], this.nodes[i].z - best.at[1]); if (d < bd) { bd = d; b = i; } }
    if (b < 0) b = this.node(best.at, this.heightOn(best.s));
    this.seg(a, b, "foot", name);
  }
  heightOn(s: HdSeg) { if (this.nodes[s.a].y !== this.nodes[s.b].y) throw new Error("a street meets a climbing street"); return this.nodes[s.a].y; }
  // Where two segments cross inside both, a junction (level streets only).
  crossings() {
    for (let i = 0; i < this.segs.length; i++) for (let j = i + 1; j < this.segs.length; j++) {
      const s = this.segs[i], t = this.segs[j];
      if (s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) continue;
      const c = hdCross(this.pt(s.a), this.pt(s.b), this.pt(t.a), this.pt(t.b));
      if (!c || c[0] < 0 || c[0] > 1 || c[1] < 0 || c[1] > 1) continue;
      const A = this.pt(s.a), B = this.pt(s.b);
      const at: HdPt = [hdCm(A[0] + (B[0] - A[0]) * c[0]), hdCm(A[1] + (B[1] - A[1]) * c[0])];
      // (Not where one ends on the other: the ends are to the centimetre.)
      if ([s.a, s.b, t.a, t.b].some((n) => Math.hypot(this.nodes[n].x - at[0], this.nodes[n].z - at[1]) < 0.1)) continue;
      if (s.role === "connector" || t.role === "connector" || this.nodes[s.a].y !== this.nodes[s.b].y || this.nodes[t.a].y !== this.nodes[t.b].y || this.nodes[s.a].y !== this.nodes[t.a].y) throw new Error(`${s.name} (${s.role}) crosses ${t.name} (${t.role}) at ${at}`);
      this.node(at, this.nodes[s.a].y);
    }
  }
}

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
// Whether block B stands on a plateau: its junctions, and the far ends of every street at them,
// all at one height (test/hills.ts check 3).
export function isPlateau(G: CityGraph, B: CBlock, y: (n: number) => number): boolean {
  const ns = new Set<number>();
  for (const f of B.faces) { const st = G.streets[f >> 1]; for (const n of [st.n0, st.n1]) { ns.add(n); for (const a of G.nodes[n].arms) { ns.add(G.streets[a.street].n0); ns.add(G.streets[a.street].n1); } } }
  return new Set([...ns].map(y)).size === 1;
}
const hdIsDock = (id: FacilityId) => (FAC[id] as FacilityDef).dock === true;

// What the driver knows of a city's blocks as the scene gives it (cityprobes.ts).
export const cityProbes: DriverProbes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
// A plan's lots by block id, as ground.ts takes them.
export function lotMap(P: CityPlan) { return groundLots(P.graph, (b) => P.fileLots(b)); }
// The stops a city's blocks offer: each deliverable block's goal class and its goals' faces, by stop
// kind and truck ("kerb <model>", "swap <from> <to>"), and the deliverable and tractor-served keys.
export type StopTable = { keys: string[]; tractor: string[]; goals: Map<string, { cls: GoalClass | null; faces: number[] }> };
const hdAll: TruckModel[] = [...CLASS_MODELS, "tractor"];
export function stopTable(P: CityPlan, probes: DriverProbes, ground: Ground): StopTable {
  const D = deliverableBlocks(P, ground), goals = new Map<string, { cls: GoalClass | null; faces: number[] }>();
  const key = ([x, z]: [number, number]) => `${x},${z}`;
  for (const [kx, kz] of D.keys) {
    for (const m of hdAll) { const r = stopGoals(P, probes, kx, kz, "kerb", m, m, ground); goals.set(`${kx},${kz} kerb ${m}`, { cls: r.cls, faces: r.goals.map((g) => g.d) }); }
    if (RENTAL_LOTS.includes(facilityAt(P, kx, kz))) for (const m of hdAll) for (const n of hdAll) {
      const r = stopGoals(P, probes, kx, kz, "swap", m, n, ground);
      goals.set(`${kx},${kz} swap ${m} ${n}`, { cls: r.cls, faces: r.goals.map((g) => g.d) });
    }
  }
  return { keys: D.keys.map(key), tractor: D.tractor.map(key), goals };
}
// A block's place in the town: the plaza, the shelf, a tier block (with its band: the ring its
// upper faces are on, 0 for S; and its lower faces, its level faces at its lowest junction's
// height), or the foot.
interface HdBlock { kind: "plaza" | "shelf" | "tier" | "foot"; band: number; upper: number[]; lower: number[]; plateau: boolean }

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

// The next facility district `d` draws for block (kx, kz), its `n`th try, among those `ok` takes.
function hdFacility(key: number, kx: number, kz: number, d: District, n: number, ok: (id: FacilityId) => boolean): FacilityId {
  for (let t = 0, seen = 0; t < 400; t++) {
    const id = districtFacility("modern", d, hash2(kx, kz, key, 0xfac + t));
    if (ok(id) && seen++ === n) return id;
  }
  throw new Error(`no ${d} facility for ${kx},${kz}`);
}

// A tier block's two rows of lots (docs/long-day-cities.md, "Millbrook"): an upper row on its upper
// faces and a lower row, marked `back` and two storeys high (a shop two or three), on its lower faces, with the bank between
// them. Both rows are `rd` deep: half of what the block's depth leaves past two holds (hillbank.ts
// BANK_HOLD) and the bank its rise needs (bankMin), at most HD_ROW[1], and none under HD_ROW[0]. The
// depth is taken at the middle of the block's longest upper face, or where the block is deepest
// along that face and its lower faces when the middle is too shallow for rows (the block over the
// shelf, whose middle stands over the shelf's lane). A depth is a distance to the nearest of the other level's faces, each a segment
// from its start to its end (hdFaceDist), so a face square to the upper one does not count past its
// end. A lot stands only where every point of it is clear of the other level's faces by the two
// holds, the bank and the other row, and of each climbing face by that street's blend there
// (bankBlend, against the row's height), a hold and HD_BLEND_SPARE. Each face's clear stretch is cut
// into lots of its district's widths. A block with no upper row keeps its lower row unmarked, so it
// is still stopped at and given doors there. `drop` lists lots hdUnlevel found off level.
function hdTierLots(G: CityGraph, B: CBlock, I: HdBlock, d: District, key: number, crown: boolean, gr: Ground, drop: ReadonlySet<string>): { lots: CityFileLot[]; rd: number; depth: number } {
  const [w0, w1] = d === "commercial" ? [8, 14] : [9, 12], out: CityFileLot[] = [];
  let h = 0;
  const rnd = () => hash2(B.kx, B.kz, key, 0x1075 + h++);
  if (!I.lower.length) return { lots: [], rd: 0, depth: 0 };
  const yOf = (f: number) => gr.node(G.streets[f >> 1].n0), yU = yOf(I.upper[0]), yL = yOf(I.lower[0]), W = bankMin(yU - yL);
  const conn = B.faces.filter((f) => !I.upper.includes(f) && !I.lower.includes(f));
  const fu = I.upper.reduce((p, q) => (G.faceA1(q) - G.faceA0(q) > G.faceA1(p) - G.faceA0(p) ? q : p));
  const P = { x: 0, z: 0, h: 0 };
  const depthAt = (f: number, a: number, other: number[]) => { G.facePt(f, a, 0, P); return Math.min(...other.map((g) => hdFaceDist(G, g, P.x, P.z))); };
  const rowOf = (d: number) => Math.min(HD_ROW[1], Math.floor((d - 2 * BANK_HOLD - W) / 2 * 100) / 100);
  let depth = depthAt(fu, (G.faceA0(fu) + G.faceA1(fu)) / 2, I.lower);
  if (rowOf(depth) < HD_ROW[0]) for (const [f, other] of [[fu, I.lower], ...I.lower.map((g) => [g, I.upper])] as [number, number[]][]) {
    for (let a = G.faceA0(f); a <= G.faceA1(f); a += 2) depth = Math.max(depth, depthAt(f, a, other));
  }
  const rd = rowOf(depth);
  if (rd < HD_ROW[0]) return { lots: [], rd: 0, depth };
  const clear = (f: number, a: number, other: number[], y0: number) => {
    for (let n = 0.05; ; n = Math.min(rd, n + 2)) {
      G.facePt(f, a, n, P);
      if (!inPoly(B.poly, P.x, P.z)) return false;
      if (n === rd && other.some((g) => hdFaceDist(G, g, P.x, P.z) < 2 * BANK_HOLD + W + rd - 0.02)) return false;
      for (const c of conn) { const [ac, nc] = G.toFace(c, P.x, P.z); if (nc < bankBlend(gr.face(c, ac) - y0, 0) + BANK_HOLD + HD_BLEND_SPARE) return false; }
      if (n === rd) return true;
    }
  };
  const row = (faces: number[], other: number[], y0: number, lower: boolean) => {
    for (const f of faces) {
      const A0 = G.faceA0(f) + 0.5, A1 = G.faceA1(f) - 0.5, st = G.streets[f >> 1];
      // (The face's clear stretches, found every half metre.)
      const runs: [number, number][] = [];
      let r0 = NaN;
      for (let a = A0; a <= A1 + 1e-9; a += 0.5) {
        const ok = clear(f, a, other, y0);
        if (ok && r0 !== r0) r0 = a;
        if ((!ok || a + 0.5 > A1 + 1e-9) && r0 === r0) { const e = ok ? a : a - 0.5; if (e - r0 >= w0) runs.push([r0, e]); r0 = NaN; }
      }
      for (const [a0, a1] of runs) {
        const len = a1 - a0, n = Math.max(1, Math.round(len / ((w0 + w1) / 2))), ws = Array.from({ length: n }, () => w0 + (w1 - w0) * rnd()), sum = ws.reduce((s, w) => s + w, 0);
        let a = a0;
        ws.forEach((w, i) => {
          const b = i === n - 1 ? a1 : a + w * len / sum;
          out.push({ street: st.id, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(a), a1: hdCm(b), depth: rd,
            ...(lower ? { floors: d === "commercial" ? 2 + Math.floor(hash2(B.kx, B.kz, key, 0x2f100 + Math.round(a * 10)) * 2) : 2, back: true as const } : crown ? { floors: 4 + Math.floor(rnd() * 4) } : {}) });
          a = b;
        });
      }
    }
  };
  row(I.upper, I.lower, yU, false);
  row(I.lower, I.upper, yL, true);
  // (A block whose upper faces are too short for a row between their climbing streets' blends is
  // stopped at on its lower row, which then is not `back`.)
  const kept = out.filter((l) => !drop.has(hdLotKey(l)));
  if (!kept.some((l) => !l.back)) for (const l of kept) delete l.back;
  return { lots: kept, rd, depth };
}
// How far (x, z) lies in from face g's pavement back, the face taken as a segment from its start to
// its end: past either end, the distance to that end of the back (ground.ts `outside`). (toFace
// clamps its station to the street, so how far past the end is what the end's distance leaves
// beside the offset.)
function hdFaceDist(G: CityGraph, g: number, x: number, z: number): number {
  const [a, n] = G.toFace(g, x, z), e = G.facePt(g, a, 0), ea = Math.sqrt(Math.max(0, (x - e.x) ** 2 + (z - e.z) ** 2 - n * n));
  return ea > 1e-6 ? Math.hypot(ea, Math.max(n, 0)) : n;
}
const hdLotKey = (l: CityFileLot) => `${l.street}${l.side}${l.a0}`;
// How far the ground under lot l lies off its face's height at its middle, sampled every half metre
// over it, its edges included.
function hdLevelOff(G: CityGraph, gr: Ground, l: CityFileLot): number {
  const f = lotFace(l), y0 = gr.face(f, (l.a0 + l.a1) / 2), na = Math.ceil((l.a1 - l.a0) / 0.5), nn = Math.ceil((l.depth - 0.05) / 0.5);
  let off = 0;
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nn; j++) { const p = G.facePt(f, l.a0 + (l.a1 - l.a0) * i / na, 0.05 + (l.depth - 0.05) * j / nn); off = Math.max(off, Math.abs(gr.at(p.x, p.z) - y0)); }
  return off;
}
// The tier lots of plan P (the flat twin) that the bank model's ground (tools/hillbank.ts), from P's
// lots and the heights ys, does not hold exactly level at their face's height (hdLevelOff).
function hdUnlevel(P: CityPlan, ys: number[]): string[] {
  const G = P.graph, gr = new BankGround(G, groundLots(G, (b) => P.fileLots(b)), { heights: ys }), out: string[] = [];
  for (const B of G.blocks) for (const l of P.fileLots(B.id) ?? []) {
    if (hdLevelOff(G, gr, l) > 1e-9) out.push(hdLotKey(l));
  }
  return out;
}

// The drafted contents with a tier block's land outside its lots cleared. It keeps its trees,
// conifers, lamps and ground, its lots' buildings, and the gardens, sheds and planters that stand
// wholly on a lot's open area, the lot less its buildings' footprints (a shed's footprint taken as
// the 2.5 m square its rule fits), which the height field holds level at the lot's pad
// (hdFieldSpec). It returns how many gardens, sheds and planters it cleared.
const HD_KEEP = new Set(["tree", "conifer", "lamp", "ground"]);
function hdClearStrips(P: CityPlan, C: CityContents, info: HdBlock[]): number {
  const G = P.graph;
  let cleared = 0;
  for (const B of G.blocks) {
    const rows = C.blocks.get(B.id);
    if (info[B.id].kind !== "tier" || !rows) continue;
    const lots = P.fileLots(B.id) ?? [], feet = hdFootprints(G, null, B, rows);
    const onLot = (x: number, z: number) => !feet.some((q) => inPoly(q.quad, x, z)) && lots.some((l) => { const [a, n] = G.toFace(lotFace(l), x, z); return a >= l.a0 && a <= l.a1 && n >= 0 && n <= l.depth; });
    const open = (r: Recipe) => {
      const at = r.at, rect = r.rect as number[] | undefined;
      if (!at) return false;
      const [x0, z0, x1, z1] = r.k === "garden" && rect ? rect : r.k === "shed" ? [-1.25, -1.25, 1.25, 1.25] : [-1.1, -1.1, 1.1, 1.1];
      return hdRecipePts(r, x0, z0, x1, z1).every(([x, z]) => onLot(x, z));
    };
    const kept = rows.filter((r) => HD_KEEP.has(r.k) || (r.k === "lotBuilding" && typeof r.side === "number" && r.side >= 0) || ((r.k === "garden" || r.k === "shed" || r.k === "planter") && open(r)));
    cleared += rows.filter((r) => (r.k === "garden" || r.k === "shed" || r.k === "planter") && !kept.includes(r)).length;
    C.blocks.set(B.id, kept);
  }
  return cleared;
}
// A recipe's footprint (x0, z0, x1, z1 in its frame) as its four corners and its middle, in world
// metres.
function hdRecipePts(r: Recipe, x0: number, z0: number, x1: number, z1: number): HdPt[] {
  const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] };
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([x, z]) => frameApply(fr, x, z) as HdPt);
}
// Each lot building of block B (a numbered `side` and a `rect`, as city.ts recipeLift finds it): its
// footprint's corners and its base (its face's datum at its front's middle, which is its lot's pad,
// or 0 with no ground given).
interface HdFoot { quad: HdPt[]; base: number }
function hdFootprints(G: CityGraph, gr: Ground | null, B: CBlock, rows: readonly Recipe[], inset = 0): HdFoot[] {
  const out: HdFoot[] = [];
  for (const r of rows) {
    const rect = r.rect as number[] | undefined;
    if (r.k !== "lotBuilding" || typeof r.side !== "number" || r.side < 0 || !rect || !r.at) continue;
    const [x0, z0, x1, z1] = rect, pts = hdRecipePts(r, x0 + inset, z0 + inset, x1 - inset, z1 - inset), f = B.sides[r.side];
    const [fx, fz] = hdRecipePts(r, (x0 + x1) / 2, z0, (x0 + x1) / 2, z0)[0];
    out.push({ quad: pts.slice(0, 4), base: gr ? gr.face(f, G.toFace(f, fx, fz)[0]) : 0 });
  }
  return out;
}
// How far (x, z) lies from face f's pavement back: from the back's point at the station nearest it
// (G.toFace clamps the station to the street), on either side of the back.
function hdBackDist(G: CityGraph, f: number, x: number, z: number): number {
  const e = G.facePt(f, G.toFace(f, x, z)[0], 0);
  return Math.hypot(x - e.x, z - e.z);
}
// How far (x, z), inside a polygon, lies from its edge, and the point 10 cm out past the edge's
// nearest point; null on the edge itself.
function hdEdgeOut(poly: HdPt[], x: number, z: number): [number, number, number] | null {
  let d = Infinity, qx = 0, qz = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], [u] = hdAlong([x, z], a, b), t = Math.max(0, Math.min(1, u));
    const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t, e = Math.hypot(x - px, z - pz);
    if (e < d) { d = e; qx = px; qz = pz; }
  }
  return d < 1e-6 ? null : [d, qx + (qx - x) / d * 0.1, qz + (qz - z) / d * 0.1];
}
// How far (x, z) lies from a convex quad's edge: 0 inside it.
function hdQuadDist(q: HdPt[], x: number, z: number): number {
  if (inPoly(q, x, z)) return 0;
  let d = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], [u, n] = hdAlong([x, z], a, b);
    d = Math.min(d, u < 0 ? Math.hypot(x - a[0], z - a[1]) : u > 1 ? Math.hypot(x - b[0], z - b[1]) : n);
  }
  return d;
}

// ---- The height field ------------------------------------------------------------------------
// Millbrook's land as one grid of heights (cityfile.ts CityFileField, ground.ts FieldGrid):
// FIELD_CELL m samples over FIELD_BOX, which holds the rim with a metre to spare. hdField designs
// it in four passes, each over the whole grid.
// 1. Holds (hdFieldSpec). A sample outside every sloped block (a block whose junctions are not all
//    at one height) takes the ground's answer there (Ground.at): a street's profile, a junction's
//    height, a level block's base. In a sloped block a sample within FIELD_HOLD of a pavement back
//    takes that face's datum at its nearest station. A sample within FIELD_HOLD of no back that is a
//    corner of a cell reaching out of the block (on the outside of a bend, beside a junction's
//    sidewalk corner) takes the ground's answer 10 cm out past the block edge's nearest point, so no
//    drawn cell stands over the pavement. A sample within FIELD_HOLD of a lot's open
//    area, in the lot or out of it, takes the lot's pad, its face's datum. FIELD_HOLD is a cell's
//    diagonal, so every cell that touches a back or an open area has all four corners held.
// 2. Bounds. A sample under a building's footprint or within FIELD_HOLD of it that is not held lies
//    between the building's base less FOUND_MAX and its base plus BURY_MAX.
// 3. A harmonic surface over the free samples between the holds (successive over-relaxation,
//    HD_SOR), with seeded relief (HD_NOISE) faded in from HD_NOISE.fade[0] to HD_NOISE.fade[1] m
//    from the nearest hold.
// 4. A slope limit of FIELD_STEEP. Each sample's lowest and highest heights that the holds and
//    bounds leave it at that slope (L and U) come from two raster passes each, over the chamfer
//    metric of a cell (2 m along x or z, 2.83 m across). The surface is clamped between them and
//    lowered to the largest function under it that keeps that slope between neighbours, so it
//    keeps every hold and bound. A triangle can still be steeper than FIELD_STEEP where the slope
//    turns within it, as round a held sample lower or higher than all the land about it, so each
//    such triangle's free corners are moved the least that brings it to the slope, triangle after
//    triangle, until none is steeper. A sample whose L lies over its U lies between holds or bounds closer than the
//    slope allows (refusal check F1).
export const FIELD_CELL = 2, FIELD_BOX = { x0: -712, z0: -712, n: 721 };
export const FOUND_MAX = 1.8, BURY_MAX = 1.2, FIELD_HOLD = 2.83;
// The most the field may fall under a building's base along its walls (F4). The scene draws no
// foundation, so a wall stands on the grass only where the field keeps this close to its base.
const HD_WALL_GAP = 0.03;
const HD_SLOPE_FIX = { margin: 0.003, rounds: 200 };   // (the triangles are brought that much under FIELD_STEEP, in at most that many rounds)
const HD_NOISE = { octaves: [[30, 0.6], [12, 0.3]], fade: [4, 14] };
const HD_SOR = { omega: 1.9, sweeps: 400, still: 0.001 };
// Whether block B is sloped: a land block whose junctions are not all at one height (ground.ts
// Ground.sloped, which the scene answers from the field).
const hdSloped = (G: CityGraph, gr: Ground, B: CBlock) => !B.water && new Set(B.faces.flatMap((f) => [gr.node(G.streets[f >> 1].n0), gr.node(G.streets[f >> 1].n1)])).size > 1;
// What the field is designed from, by sample k (row k / W, column k % W): the sloped block it lies
// in (or -1), whether it is held, and its bounds (lo = hi = its hold where held); holds that
// disagree at one sample; and for the checks, each lot's pad with its open area's points, each
// building's footprint, and each kept garden, shed and planter with its lot's pad.
interface HdFieldSpec {
  W: number; block: Int32Array; held: Uint8Array; lo: Float64Array; hi: Float64Array; clash: string[];
  pads: { y: number; pts: number[] }[]; feet: HdFoot[]; kept: { y: number; pts: HdPt[] }[];
}
const hdSampleX = (k: number, W: number) => FIELD_BOX.x0 + (k % W) * FIELD_CELL, hdSampleZ = (k: number, W: number) => FIELD_BOX.z0 + Math.floor(k / W) * FIELD_CELL;
function hdFieldSpec(P: CityPlan): HdFieldSpec {
  const G = P.graph, gr = P.ground, n = FIELD_BOX.n, W = n + 1, N = W * W, c = FIELD_CELL, x0 = FIELD_BOX.x0, z0 = FIELD_BOX.z0;
  const block = new Int32Array(N).fill(-1), held = new Uint8Array(N), lo = new Float64Array(N).fill(-Infinity), hi = new Float64Array(N).fill(Infinity);
  const clash: string[] = [], pads: HdFieldSpec["pads"] = [], feet: HdFoot[] = [], kept: HdFieldSpec["kept"] = [];
  const hold = (k: number, y: number, what: string) => {
    if (!held[k]) { held[k] = 1; lo[k] = hi[k] = y; return; }
    if (Math.abs(lo[k] - y) > 0.005 && clash.length < 20) clash.push(`at ${hdSampleX(k, W)}, ${hdSampleZ(k, W)}: ${lo[k].toFixed(2)} m and ${what}'s ${y.toFixed(2)} m`);
  };
  // (Every sample within r of (x, z).)
  const near = (x: number, z: number, r: number, fn: (k: number) => void) => {
    for (let j = Math.max(0, Math.ceil((z - r - z0) / c)); j <= Math.min(n, Math.floor((z + r - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((x - r - x0) / c)); i <= Math.min(n, Math.floor((x + r - x0) / c)); i++)
        if (Math.hypot(x0 + i * c - x, z0 + j * c - z) <= r) fn(j * W + i);
  };
  const sloped = G.blocks.filter((B) => hdSloped(G, gr, B));
  for (const B of sloped) {
    const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) - x0) / c)); i++)
        if (inPoly(B.poly, x0 + i * c, z0 + j * c)) block[j * W + i] = B.id;
  }
  // 1. Off the sloped blocks, the ground's own answer; in them, the pavement backs' datum.
  for (let k = 0; k < N; k++) {
    const x = hdSampleX(k, W), z = hdSampleZ(k, W), b = block[k];
    if (b < 0) { hold(k, gr.at(x, z), "the ground"); continue; }
    let best = -1, bd = FIELD_HOLD;
    for (const f of G.blocks[b].faces) { const d = hdBackDist(G, f, x, z); if (d <= bd) { bd = d; best = f; } }
    if (best >= 0) { hold(k, gr.face(best, G.toFace(best, x, z)[0]), `face ${best}`); continue; }
    const i = k % W, j = (k - i) / W;
    let edge = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (i + di >= 0 && i + di <= n && j + dj >= 0 && j + dj <= n && block[k + dj * W + di] !== b) edge = true;
    const e = edge ? hdEdgeOut(G.blocks[b].poly, x, z) : null;
    if (e) hold(k, gr.at(e[1], e[2]), "a junction's corner");
  }
  // The lots' open areas, every half metre over each lot, its edges included.
  for (const B of sloped) {
    const rows = P.contents?.blocks.get(B.id) ?? [], own = hdFootprints(G, gr, B, rows), at = { x: 0, z: 0, h: 0 };
    feet.push(...own);
    for (const l of P.fileLots(B.id) ?? []) {
      const f = lotFace(l), y = gr.face(f, (l.a0 + l.a1) / 2), na = Math.ceil((l.a1 - l.a0) / 0.5), nn = Math.ceil(l.depth / 0.5), pts: number[] = [];
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nn; j++) {
        G.facePt(f, l.a0 + (l.a1 - l.a0) * i / na, l.depth * j / nn, at);
        if (own.some((q) => inPoly(q.quad, at.x, at.z))) continue;
        pts.push(at.x, at.z);
        near(at.x, at.z, FIELD_HOLD, (k) => hold(k, y, `lot ${l.street}${l.side} ${l.a0}`));
      }
      pads.push({ y, pts });
    }
    // (Each garden, shed and planter hdClearStrips kept, with its lot's pad.)
    for (const r of rows) {
      if (r.k !== "garden" && r.k !== "shed" && r.k !== "planter") continue;
      const rect = r.rect as number[] | undefined, [a, b0, a1, b1] = r.k === "garden" && rect ? rect : r.k === "shed" ? [-1.25, -1.25, 1.25, 1.25] : [-1.1, -1.1, 1.1, 1.1];
      const pts = hdRecipePts(r, a, b0, a1, b1), [mx, mz] = pts[4];
      const l = (P.fileLots(B.id) ?? []).find((m) => { const [u, v] = G.toFace(lotFace(m), mx, mz); return u >= m.a0 && u <= m.a1 && v >= 0 && v <= m.depth; });
      kept.push({ y: l ? gr.face(lotFace(l), (l.a0 + l.a1) / 2) : NaN, pts });
    }
  }
  // 2. Each building's bounds.
  for (const q of feet) {
    const xs = q.quad.map((p) => p[0]), zs = q.quad.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    near(cx, cz, Math.hypot(Math.max(...xs) - cx, Math.max(...zs) - cz) + FIELD_HOLD, (k) => {
      if (held[k] || hdQuadDist(q.quad, hdSampleX(k, W), hdSampleZ(k, W)) > FIELD_HOLD) return;
      lo[k] = Math.max(lo[k], q.base - FOUND_MAX); hi[k] = Math.min(hi[k], q.base + BURY_MAX);
    });
  }
  return { W, block, held, lo, hi, clash, pads, feet, kept };
}
// Seeded value noise in -1 to 1 at wavelength `wl` m (HD_NOISE).
function hdNoise(x: number, z: number, wl: number, key: number, salt: number): number {
  const u = x / wl, v = z / wl, i = Math.floor(u), j = Math.floor(v), e = (t: number) => t * t * (3 - 2 * t), fu = e(u - i), fv = e(v - j);
  const a = hash2(i, j, key, salt), b = hash2(i + 1, j, key, salt), c = hash2(i, j + 1, key, salt), d = hash2(i + 1, j + 1, key, salt);
  return (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv) * 2 - 1;
}
// The field designed from its spec (passes 3 and 4 above): the grid, its heights before they were
// rounded to the centimetre, each sample's L and U with the sample each comes from, and what the
// passes came to.
interface HdBaked { grid: FieldGrid; f: Float64Array; L: Float64Array; U: Float64Array; Ls: Int32Array; Us: Int32Array; free: number; bounded: number; sweeps: number; fixRounds: number }
function hdField(S: HdFieldSpec, key: number): HdBaked {
  const { W, block, held, lo, hi } = S, N = W * W, ca = FIELD_STEEP * FIELD_CELL, cd = ca * Math.SQRT2;
  // L and U, each from two raster passes, which find the chamfer metric's cone exactly.
  const L = Float64Array.from(lo), U = Float64Array.from(hi), Ls = new Int32Array(N), Us = new Int32Array(N);
  for (let k = 0; k < N; k++) { Ls[k] = L[k] > -Infinity ? k : -1; Us[k] = U[k] < Infinity ? k : -1; }
  const relax = (k: number, m: number, c: number) => {
    if (U[m] + c < U[k]) { U[k] = U[m] + c; Us[k] = Us[m]; }
    if (L[m] - c > L[k]) { L[k] = L[m] - c; Ls[k] = Ls[m]; }
  };
  for (let k = 0; k < N; k++) {
    const i = k % W;
    if (i) relax(k, k - 1, ca);
    if (k >= W) { relax(k, k - W, ca); if (i) relax(k, k - W - 1, cd); if (i < W - 1) relax(k, k - W + 1, cd); }
  }
  for (let k = N - 1; k >= 0; k--) {
    const i = k % W;
    if (i < W - 1) relax(k, k + 1, ca);
    if (k + W < N) { relax(k, k + W, ca); if (i < W - 1) relax(k, k + W + 1, cd); if (i) relax(k, k + W - 1, cd); }
  }
  // The harmonic base, started halfway between L and U.
  const f = Float64Array.from(lo), free: number[] = [];
  let bounded = 0;
  for (let k = 0; k < N; k++) if (block[k] >= 0 && !held[k]) { free.push(k); f[k] = (L[k] + U[k]) / 2; if (lo[k] > -Infinity) bounded++; }
  let sweeps = 0;
  for (; sweeps < HD_SOR.sweeps; sweeps++) {
    let most = 0;
    for (const k of free) { const d = HD_SOR.omega * ((f[k - 1] + f[k + 1] + f[k - W] + f[k + W]) / 4 - f[k]); f[k] += d; most = Math.max(most, Math.abs(d)); }
    if (most < HD_SOR.still) { sweeps++; break; }
  }
  // The relief, faded in by the distance to the nearest hold (two raster passes, chamfer 2 and
  // 2.83 m).
  const dist = new Float64Array(N);
  for (let k = 0; k < N; k++) dist[k] = held[k] ? 0 : Infinity;
  const D2 = FIELD_CELL * Math.SQRT2;
  for (let k = 0; k < N; k++) {
    const i = k % W;
    if (i) dist[k] = Math.min(dist[k], dist[k - 1] + FIELD_CELL);
    if (k >= W) { dist[k] = Math.min(dist[k], dist[k - W] + FIELD_CELL); if (i) dist[k] = Math.min(dist[k], dist[k - W - 1] + D2); if (i < W - 1) dist[k] = Math.min(dist[k], dist[k - W + 1] + D2); }
  }
  for (let k = N - 1; k >= 0; k--) {
    const i = k % W;
    if (i < W - 1) dist[k] = Math.min(dist[k], dist[k + 1] + FIELD_CELL);
    if (k + W < N) { dist[k] = Math.min(dist[k], dist[k + W] + FIELD_CELL); if (i < W - 1) dist[k] = Math.min(dist[k], dist[k + W + 1] + D2); if (i) dist[k] = Math.min(dist[k], dist[k + W - 1] + D2); }
  }
  const [d0, d1] = HD_NOISE.fade;
  for (const k of free) {
    const t = Math.min(1, Math.max(0, (dist[k] - d0) / (d1 - d0))), x = hdSampleX(k, W), z = hdSampleZ(k, W);
    let r = 0;
    HD_NOISE.octaves.forEach(([wl, amp], o) => { r += amp * hdNoise(x, z, wl, key, 0xf1e1d + o); });
    f[k] = Math.min(U[k], Math.max(L[k], f[k] + t * t * (3 - 2 * t) * r));
  }
  // The slope limit between neighbours: lowered to the largest function under it that keeps it,
  // pass after pass until nothing moves (the holds do not move, so a pass may leave a little for
  // the next).
  for (let round = 0; round < 50; round++) {
    let moved = 0;
    const lower = (k: number, m: number, c: number) => { if (f[m] + c < f[k]) { moved = Math.max(moved, f[k] - f[m] - c); f[k] = f[m] + c; } };
    for (const k of free) { lower(k, k - 1, ca); lower(k, k - W - 1, cd); lower(k, k - W, ca); lower(k, k - W + 1, cd); }
    for (let i = free.length - 1; i >= 0; i--) { const k = free[i]; lower(k, k + 1, ca); lower(k, k + W + 1, cd); lower(k, k + W, ca); lower(k, k + W - 1, cd); }
    if (moved < 1e-9) break;
  }
  // The slope limit on each triangle. A triangle's corners v0, v1, v2 run so that d1 = h1 - h0 and
  // d2 = h2 - h1 are its rises along x and z (or z and x) over a cell, and it is too steep where
  // |(d1, d2)| exceeds r. Its free corners move the least that scales (d1, d2) to r; with one free
  // corner, the least that brings it to r. Each move is then clamped to the corner's bounds.
  const isFree = new Uint8Array(N), r = 2 * (FIELD_STEEP - HD_SLOPE_FIX.margin), C = [[-1, 0], [1, -1], [0, 1]];
  for (const k of free) isFree[k] = 1;
  const cells = new Set<number>();
  for (const k of free) for (const m of [k, k - 1, k - W, k - W - 1]) cells.add(m);
  const tris: number[] = [];
  for (const k of cells) tris.push(k, k + 1, k + W + 1, k, k + W, k + W + 1);
  let fixRounds = 0;
  for (; fixRounds < HD_SLOPE_FIX.rounds; fixRounds++) {
    let worst = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const v = [tris[t], tris[t + 1], tris[t + 2]], d1 = f[v[1]] - f[v[0]], d2 = f[v[2]] - f[v[1]], g = Math.hypot(d1, d2);
      if (g <= r) continue;
      worst = Math.max(worst, g - r);
      const F = [0, 1, 2].filter((i) => isFree[v[i]]);
      if (!F.length) continue;
      const e1 = d1 * (r / g - 1), e2 = d2 * (r / g - 1);
      let move: number[];
      if (F.length === 1) {
        // (|d + c x| = r for the root x nearest 0, or the least |d + c x| where no x reaches r.)
        const [cx, cz] = C[F[0]], cc = cx * cx + cz * cz, cdv = cx * d1 + cz * d2, disc = cdv * cdv - cc * (g * g - r * r);
        move = [disc >= 0 ? (-cdv + Math.sign(cdv) * Math.sqrt(disc)) / cc : -cdv / cc];
        if (disc >= 0 && Math.abs((-cdv - Math.sign(cdv) * Math.sqrt(disc)) / cc) < Math.abs(move[0])) move[0] = (-cdv - Math.sign(cdv) * Math.sqrt(disc)) / cc;
      } else {
        // (The least move with M x = e: x = M^T (M M^T)^-1 e, M the free corners' columns.)
        let a = 0, b = 0, c = 0;
        for (const i of F) { a += C[i][0] * C[i][0]; b += C[i][0] * C[i][1]; c += C[i][1] * C[i][1]; }
        const det = a * c - b * b, y1 = (c * e1 - b * e2) / det, y2 = (a * e2 - b * e1) / det;
        move = F.map((i) => C[i][0] * y1 + C[i][1] * y2);
      }
      F.forEach((i, j) => { const k = v[i]; f[k] = Math.min(hi[k], Math.max(lo[k], f[k] + move[j])); });
    }
    if (worst < 1e-6) break;
  }
  const h = new Uint16Array(N);
  for (let k = 0; k < N; k++) h[k] = Math.round(f[k] * 100) + FIELD_ZERO;
  return { grid: { x0: FIELD_BOX.x0, z0: FIELD_BOX.z0, cell: FIELD_CELL, n: FIELD_BOX.n, h }, f, L, U, Ls, Us, free: free.length, bounded, sweeps, fixRounds };
}
// The fractions of the way from (ax, az) to (bx, bz), 0 and 1 among them, at which the segment
// crosses a line of the field's grid or a cell's diagonal. The field is linear between two stops,
// so its lowest and highest points along the segment lie at stops. (F4 and hills check 11.)
export function fieldStops(g: { x0: number; z0: number; cell: number }, ax: number, az: number, bx: number, bz: number): number[] {
  const u = (ax - g.x0) / g.cell, v = (az - g.z0) / g.cell, du = (bx - ax) / g.cell, dv = (bz - az) / g.cell, ts = [0, 1];
  const cross = (s: number, ds: number) => { if (ds !== 0) for (let k = Math.ceil(Math.min(s, s + ds)); k <= Math.max(s, s + ds); k++) ts.push((k - s) / ds); };
  cross(u, du); cross(v, dv); cross(u - v, du - dv);
  return ts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b);
}
// The field's height at (x, z), from the triangle of its cell that holds it (the cut from (X, Z)
// to (X + cell, Z + cell)); NaN outside the grid.
function hdFieldAt(g: FieldGrid, x: number, z: number): number {
  const W = g.n + 1, u = (x - g.x0) / g.cell, v = (z - g.z0) / g.cell, i = Math.min(g.n - 1, Math.floor(u)), j = Math.min(g.n - 1, Math.floor(v));
  if (u < 0 || v < 0 || u > g.n || v > g.n) return NaN;
  const fu = u - i, fv = v - j, q = (a: number, b: number) => (g.h[(j + b) * W + i + a] - FIELD_ZERO) * 0.01;
  return fu >= fv ? q(0, 0) + (q(1, 0) - q(0, 0)) * fu + (q(1, 1) - q(1, 0)) * fv : q(0, 0) + (q(1, 1) - q(0, 1)) * fu + (q(0, 1) - q(0, 0)) * fv;
}

// Trees on a tier block's free land (the samples hdFieldSpec neither holds nor bounds), in seeded
// clumps: on an HD_TREE.step grid, each point moved up to HD_TREE.jitter m by its own hash, a tree
// wherever the clump noise (HD_TREE.clump m across) plus HD_TREE.low times how far the land lies
// under its ring HD_TREE.ring m round passes HD_TREE.pass, HD_TREE.lot m or more from every lot,
// HD_TREE.edge m in from the block's pavement backs and HD_TREE.apart m from every tree already
// there, and HD_HOUSE.tree m from every bank house. Land lower than its surroundings therefore takes more trees.
const HD_TREE = { step: 5, jitter: 1.5, lot: 3, edge: 5, apart: 5, clump: 40, ring: 10, low: 0.25, pass: 0.6, h: [5, 8], r: [1.4, 2.2] };
function hdFieldTrees(P: CityPlan, B: CBlock, rows: Recipe[], S: HdFieldSpec, g: FieldGrid, houses: HdPt[][]): Recipe[] {
  const G = P.graph, kinds = STYLES.brick.trees.kinds.length, greens = STYLES.brick.trees.greens.length, out: Recipe[] = [];
  const lots = (P.fileLots(B.id) ?? []).map((l) => ({ f: lotFace(l), a0: l.a0, a1: l.a1, d: l.depth }));
  const trees: HdPt[] = rows.filter((r) => r.k === "tree" || r.k === "conifer").map((r) => { const at = r.at ?? [0, 0, 0]; return frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number); });
  const edge = (x: number, z: number) => Math.min(...B.faces.map((f) => hdBackDist(G, f, x, z)));
  const fromLot = (x: number, z: number) => {
    let d = Infinity;
    for (const L of lots) {
      const [a, n] = G.toFace(L.f, x, z), ea = a < L.a0 ? L.a0 - a : a > L.a1 ? a - L.a1 : 0, en = n > L.d ? n - L.d : n < 0 ? -n : 0;
      d = Math.min(d, Math.hypot(ea, en));
    }
    return d;
  };
  const free = (x: number, z: number) => {
    const W = S.W, i = Math.round((x - FIELD_BOX.x0) / FIELD_CELL), j = Math.round((z - FIELD_BOX.z0) / FIELD_CELL), k = j * W + i;
    return S.block[k] === B.id && !S.held[k] && S.lo[k] === -Infinity;
  };
  const low = (x: number, z: number) => {
    let m = 0;
    for (let a = 0; a < 8; a++) m += hdFieldAt(g, x + HD_TREE.ring * Math.cos(a * Math.PI / 4), z + HD_TREE.ring * Math.sin(a * Math.PI / 4)) / 8;
    return Math.max(-1, Math.min(1, m - hdFieldAt(g, x, z)));
  };
  const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), T = HD_TREE.step;
  for (let gx = Math.floor(Math.min(...xs) / T); gx * T <= Math.max(...xs); gx++) for (let gz = Math.floor(Math.min(...zs) / T); gz * T <= Math.max(...zs); gz++) {
    const h = (k: number) => hash2(gx, gz, B.id, 0x7ee5 + k), x = gx * T + (h(0) * 2 - 1) * HD_TREE.jitter, z = gz * T + (h(1) * 2 - 1) * HD_TREE.jitter;
    if (!inPoly(B.poly, x, z) || !free(x, z) || (hdNoise(x, z, HD_TREE.clump, P.seed, 0xc1) + 1) / 2 + HD_TREE.low * low(x, z) < HD_TREE.pass) continue;
    if (edge(x, z) < HD_TREE.edge || fromLot(x, z) < HD_TREE.lot || houses.some((q) => inPoly(q, x, z) || polyDist(q, x, z) < HD_HOUSE.tree) || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < HD_TREE.apart)) continue;
    trees.push([x, z]);
    out.push({ k: "tree", at: [hdCm(x), hdCm(z), 0], x: 0, z: 0, h: hdCm(HD_TREE.h[0] + (HD_TREE.h[1] - HD_TREE.h[0]) * h(2)), r: hdCm(HD_TREE.r[0] + (HD_TREE.r[1] - HD_TREE.r[0]) * h(3)), kind: Math.floor(h(4) * kinds), g: Math.floor(h(5) * greens) });
  }
  return out;
}

// Bank houses (docs/long-day-cities.md, "Millbrook"): houses on a tier block's free slopes, each a
// hillHouse recipe facing downhill (city.ts DRAW.hillHouse stands it on a foundation storey). On a
// HD_HOUSE.step grid taken in a seeded order, a house HD_HOUSE.w wide and HD_HOUSE.d deep (by the
// point's hash) is set with its front's middle downhill of the point by half its depth, square to the
// field's slope there, wherever that slope is HD_HOUSE.slope or more and climbs at most HD_HOUSE.rise
// across the house's depth, and every corner lies in the block, HD_HOUSE.back m or more from every
// pavement back, outside every lot grown by HD_HOUSE.lot m and clear of every house already set by
// HD_HOUSE.gap m. `plinth` is its foundation's height, from hillSpan on P's ground (with its field).
const HD_HOUSE = { w: [9, 12], d: [8, 9.5], step: 2, slope: 0.04, rise: 5.5, back: 4, lot: 2, gap: 2.5, tree: 1.5, floors3: 0.3 };
function hdBankHouses(P: CityPlan, B: CBlock): { rows: Recipe[]; quads: HdPt[][] } {
  const G = P.graph, gr = P.ground, lots = P.fileLots(B.id) ?? [], walls = STYLES.brick.walls.residential, tiles = [FACADE.BRICK, FACADE.RESIDENTIAL, FACADE.APARTMENT];
  const taken: HdPt[][] = lots.map((l) => {
    const f = lotFace(l), L = HD_HOUSE.lot;
    return ([[l.a0 - L, -1], [l.a1 + L, -1], [l.a1 + L, l.depth + L], [l.a0 - L, l.depth + L]] as HdPt[]).map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x, p.z] as HdPt; });
  });
  const back = (x: number, z: number) => Math.min(...B.faces.map((f) => { const n = G.toFace(f, x, z)[1]; return n < 0 ? 0 : hdBackDist(G, f, x, z); }));
  // (near tells whether two quads overlap or lie within d of each other.)
  const near = (p: HdPt[], q: HdPt[], d: number) => p.some(([x, z]) => inPoly(q, x, z) || polyDist(q, x, z) < d) || q.some(([x, z]) => inPoly(p, x, z) || polyDist(p, x, z) < d);
  const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), pts: HdPt[] = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += HD_HOUSE.step) for (let z = Math.min(...zs); z <= Math.max(...zs); z += HD_HOUSE.step) pts.push([x, z]);
  const h = (x: number, z: number, k: number) => hash2(Math.round(x * 10), Math.round(z * 10), B.id, 0x4005e + k);
  pts.sort((p, q) => h(p[0], p[1], 0) - h(q[0], q[1], 0));
  const rows: Recipe[] = [], quads: HdPt[][] = [];
  for (const [cx, cz] of pts) {
    if (!inPoly(B.poly, cx, cz)) continue;
    const gx = (gr.at(cx + 1, cz) - gr.at(cx - 1, cz)) / 2, gz = (gr.at(cx, cz + 1) - gr.at(cx, cz - 1)) / 2, sl = Math.hypot(gx, gz);
    const w = HD_HOUSE.w[0] + (HD_HOUSE.w[1] - HD_HOUSE.w[0]) * h(cx, cz, 1), d = HD_HOUSE.d[0] + (HD_HOUSE.d[1] - HD_HOUSE.d[0]) * h(cx, cz, 2);
    if (sl < HD_HOUSE.slope || sl * d > HD_HOUSE.rise) continue;
    // (Its frame's origin is the middle of its front, and +z points uphill.)
    const ux = gx / sl, uz = gz / sl, fr = { ox: hdCm(cx - ux * d / 2), oz: hdCm(cz - uz * d / 2), rot: Math.round(Math.atan2(ux, uz) * 1e6) / 1e6 }, rect = [-w / 2, 0, w / 2, d].map(hdCm);
    const q = ([[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]] as HdPt[]).map(([x, z]) => frameApply(fr, x, z) as HdPt);
    if (!q.every(([x, z]) => inPoly(B.poly, x, z) && back(x, z) >= HD_HOUSE.back)) continue;
    if (taken.some((o) => near(q, o, 0)) || quads.some((o) => near(q, o, HD_HOUSE.gap))) continue;
    const [lo, hi] = hillSpan(gr, fr, rect);
    if (hi - lo > HD_HOUSE.rise + 0.5) continue;   // (F9's own limit on the ground under the whole footprint)
    quads.push(q);
    rows.push({ k: "hillHouse", at: [fr.ox, fr.oz, fr.rot], rect, wall: walls[Math.floor(h(cx, cz, 3) * walls.length)], floors: 2 + (h(cx, cz, 4) < HD_HOUSE.floors3 ? 1 : 0), plinth: hdCm(hi - lo + HILL_SINK + HILL_CLEAR), tile: tiles[Math.floor(h(cx, cz, 5) * tiles.length)] });
  }
  return { rows, quads };
}
// Whether recipe r is a tree or conifer inside one of the bank houses' quads or within HD_HOUSE.tree
// of one.
function hdTreeByHouse(r: Recipe, quads: HdPt[][], slack = 0): boolean {
  if (r.k !== "tree" && r.k !== "conifer") return false;
  const at = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0);
  return quads.some((q) => inPoly(q, x, z) || polyDist(q, x, z) < HD_HOUSE.tree - slack);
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

// 9. Each anchored site's square lies inside its block, but for its edges (test/sites.ts).
function hdSites(P: CityPlan, problems: string[]) {
  const area = (p: [number, number][]) => { let A = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; A += a * d - c * b; } return Math.abs(A) / 2; };
  for (const B of P.graph.blocks) {
    if (!B.inCity || B.square || !B.anchor) continue;
    const { inside } = lotGround(B.poly as [number, number][], siteSquare(P.graph, B.anchor));
    if ((inside.length >= 3 ? area(inside) : 0) < 39.6 * 39.7) problems.push(`block ${B.kx},${B.kz}: its site's square is not inside it`);
  }
}

// 10. What the town draws stays HD_ROOM under the blimp's underside, which flies HD_BLIMP_UNDER over
//     the town's highest ground (ambient.ts lifts it by Ground.peak, the highest junction or field
//     sample). The cap is taken from the highest junction, which is never higher than Ground.peak.
// F8. So does the height field's highest sample (`field`), with its grass's top.
const HD_BLIMP_UNDER = 57.4, HD_ROOM = 10;
function hdRoofs(P: CityPlan, problems: string[], facts: string[], field: number) {
  const G = P.graph, peak = Math.max(0, ...G.nodes.map((n) => n.y)), cap = HD_BLIMP_UNDER + peak - HD_ROOM;
  P.climate = { season: "summer", weather: "clear", snowCover: false };
  let top = -Infinity, at = "";
  for (let cx = Math.floor(HD_RIM.x0 / TILE); cx <= Math.floor(HD_RIM.x1 / TILE); cx++) for (let cz = Math.floor(HD_RIM.z0 / TILE); cz <= Math.floor(HD_RIM.z1 / TILE); cz++) {
    const pos = cityBatches(P, cx, cz, null).solid.view().pos;
    for (let o = 1; o < pos.length; o += 3) if (pos[o] > top) { top = pos[o]; at = `${(pos[o - 1] + cx * TILE).toFixed(0)}, ${(pos[o + 1] + cz * TILE).toFixed(0)}`; }
  }
  facts.push(`The highest thing drawn stands at ${top.toFixed(1)} m (at ${at}), under ${cap.toFixed(1)} m.`);
  if (!(top <= cap)) problems.push(`something drawn reaches ${top.toFixed(1)} m at ${at}, over ${cap.toFixed(1)} m`);
  const grass = field + LOT_TOP - 0.01;
  facts.push(`F8. The height field's highest sample, with its grass, stands at ${grass.toFixed(2)} m, under ${cap.toFixed(1)} m.`);
  if (!(grass <= cap)) problems.push(`F8: the height field reaches ${grass.toFixed(2)} m, over ${cap.toFixed(1)} m`);
}

// 11. The plan writes back as the file and the contents it was read from (test/catalogue.ts), and
//     the file lists a pole at every signalled junction and a post at every stop.
function hdReadBack(P: CityPlan, written: { F: CityFile; C: CityFileContents }, problems: string[]) {
  const bare = written.F.nodes.filter((n) => (n.control === undefined && P.graph.nodes[n.id].control === "signal" && !n.poles?.length) || (n.control === "stop" && !n.stops?.length));
  if (bare.length) problems.push(`${bare.length} signalled or stop junctions list no pole or post (node ${bare.slice(0, 5).map((n) => n.id).join(", ")})`);
  const strip = (f: CityFile) => { const { contents: _c, ...rest } = f; return JSON.stringify(Object.entries({ ...rest, blocks: f.blocks.map(({ at: _, ...b }) => b) }).sort(([p], [q]) => (p < q ? -1 : 1))); };
  if (strip(cityFileOfPlan(P, HD_ID, written.F.name)) !== strip(written.F)) problems.push("the file does not read back as written");
  if (JSON.stringify(contentsRowsOf(P)) !== JSON.stringify(written.C)) problems.push("the contents do not read back as written");
}

// F9. Every bank house (hdBankHouses) stands on its foundation: its foundation is the height
// hillSpan finds on the plan's ground within 1 cm, so the field never rises within HILL_CLEAR less
// 1 cm of its floor nor falls under its foundation's foot; it lies in its tier block, HD_HOUSE.back
// m or more from every pavement back, clear of every lot and of every other house by HD_HOUSE.gap
// less 5 cm, keeps every tree HD_HOUSE.tree less 5 cm off, and climbs at most HD_HOUSE.rise across
// its depth.
function hdHouseChecks(P: CityPlan, problems: string[], facts: string[]) {
  const G = P.graph, gr = P.ground, all: { b: number; q: HdPt[] }[] = [];
  let n = 0, walk = 0, lo = Infinity, hi = 0;
  const bad = (m: string) => { if (problems.filter((p) => p.startsWith("F9")).length < 10) problems.push(`F9: ${m}`); };
  for (const B of G.blocks) for (const r of P.contents?.blocks.get(B.id) ?? []) {
    if (r.k !== "hillHouse") continue;
    n++;
    const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] }, rect = r.rect as number[], plinth = r.plinth as number, [y0, y1] = hillSpan(gr, fr, rect);
    const q = ([[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]] as HdPt[]).map(([x, z]) => frameApply(fr, x, z) as HdPt);
    const where = `block ${B.kx},${B.kz} at ${at[0]}, ${at[1]}`;
    lo = Math.min(lo, plinth); hi = Math.max(hi, plinth); if (plinth >= 2.7) walk++;
    if (!gr.sloped(B.id) || !(P.fileLots(B.id) ?? []).length) bad(`a bank house off a tier block (${where})`);
    if (Math.abs(plinth - (y1 - y0 + HILL_SINK + HILL_CLEAR)) > 0.01) bad(`a bank house's foundation is ${plinth} m, its ground needs ${(y1 - y0 + HILL_SINK + HILL_CLEAR).toFixed(2)} (${where})`);
    if (y1 - y0 > HD_HOUSE.rise + 0.5) bad(`a bank house's ground climbs ${(y1 - y0).toFixed(2)} m (${where})`);
    for (const [x, z] of q) {
      if (!inPoly(B.poly, x, z)) { bad(`a bank house reaches out of its block (${where})`); break; }
      if (Math.min(...B.faces.map((f) => hdBackDist(G, f, x, z))) < HD_HOUSE.back - 0.05) { bad(`a bank house within ${HD_HOUSE.back} m of a pavement (${where})`); break; }
    }
    for (const l of P.fileLots(B.id) ?? []) {
      const f = lotFace(l), lq = ([[l.a0, 0], [l.a1, 0], [l.a1, l.depth], [l.a0, l.depth]] as HdPt[]).map(([a, m]) => { const p = G.facePt(f, a, m); return [p.x, p.z] as HdPt; });
      if (q.some(([x, z]) => inPoly(lq, x, z)) || lq.some(([x, z]) => inPoly(q, x, z))) { bad(`a bank house on a lot (${where})`); break; }
    }
    const tree = (P.contents?.blocks.get(B.id) ?? []).find((t) => hdTreeByHouse(t, [q], 0.05));
    if (tree) bad(`a tree within ${HD_HOUSE.tree} m of a bank house (${where})`);
    for (const o of all) if (o.b === B.id && (q.some(([x, z]) => inPoly(o.q, x, z) || polyDist(o.q, x, z) < HD_HOUSE.gap - 0.05) || o.q.some(([x, z]) => inPoly(q, x, z)))) { bad(`two bank houses closer than ${HD_HOUSE.gap} m (${where})`); break; }
    all.push({ b: B.id, q });
  }
  facts.push(`F9. ${n} bank houses on foundations ${lo.toFixed(2)} to ${hi.toFixed(2)} m high, ${walk} with a walk-out storey; each foundation fits its ground within 1 cm.`);
}
// F1 to F7 and the rest of check 11: the plan's height field (`stored`, decoded from its file) is
// the one its spec bakes, sample for sample, and holds what the spec asks of it. F8 is in hdRoofs.
// It returns the field's highest point, for hdRoofs.
function hdFieldChecks(P: CityPlan, problems: string[], facts: string[]): number {
  const G = P.graph, gr = P.ground, stored = gr.grid;
  if (!stored) { problems.push("the file has no height field"); return -Infinity; }
  const S = hdFieldSpec(P), K = hdField(S, P.seed), g = stored, W = S.W, N = W * W, n = FIELD_BOX.n, c = FIELD_CELL;
  const y = (k: number) => (g.h[k] - FIELD_ZERO) * 0.01, at = (k: number) => `${hdSampleX(k, W)}, ${hdSampleZ(k, W)}`;
  const where = (k: number) => { const b = S.block[k] >= 0 ? S.block[k] : -1; return b >= 0 ? ` in block ${G.blocks[b].kx},${G.blocks[b].kz}` : ""; };
  // 11 (the field). The stored field is the baked one.
  if (g.n !== n || g.x0 !== FIELD_BOX.x0 || g.z0 !== FIELD_BOX.z0 || g.cell !== c) problems.push(`the height field's grid is ${g.n} cells of ${g.cell} m from ${g.x0}, ${g.z0}`);
  else { let off = 0; for (let k = 0; k < N; k++) if (g.h[k] !== K.grid.h[k]) off++; if (off) problems.push(`the height field differs from its spec's at ${off} samples`); }
  if (g.n !== n) return -Infinity;
  // F1. No two holds or bounds closer than the slope allows, near a sloped block.
  const nearSloped = (k: number) => { const i = k % W, j = Math.floor(k / W); for (let b = Math.max(0, j - 1); b <= Math.min(n, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n, i + 1); a++) if (S.block[b * W + a] >= 0) return true; return false; };
  let tight = 0;
  const pairs: string[] = [];
  for (let k = 0; k < N; k++) if (K.L[k] > K.U[k] + 0.005 && nearSloped(k)) { tight++; if (pairs.length < 8) pairs.push(`${at(K.Ls[k])} at ${S.lo[K.Ls[k]].toFixed(2)} m and ${at(K.Us[k])} at ${S.hi[K.Us[k]].toFixed(2)} m, met at ${at(k)}${where(k)}`); }
  for (const s of S.clash) problems.push(`F1: two holds at one sample, ${s}`);
  if (tight) problems.push(`F1: ${tight} samples between holds or bounds closer than 1:${(1 / FIELD_STEEP).toFixed(1)} allows, as ${pairs.join("; ")}`);
  facts.push(`F1. ${S.clash.length} samples held at two heights; ${tight} samples between holds or bounds the slope cannot join.`);
  // F2. Every triangle 1:1.5 or gentler in the cells with a corner in a sloped block, unless all four
  // lie in one building's footprint shrunk by FOOT_IN, as city.ts fieldGround leaves those out.
  // fieldGround also draws the cells that hold a block's corner, which hills check 12 covers.
  const inFoot = new Int32Array(N);
  for (const [q, foot] of hdFootprintsOf(P, FOOT_IN).entries()) {
    const xs = foot.map((p) => p[0]), zs = foot.map((p) => p[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - FIELD_BOX.z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) - FIELD_BOX.z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - FIELD_BOX.x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) - FIELD_BOX.x0) / c)); i++)
        if (inPoly(foot, FIELD_BOX.x0 + i * c, FIELD_BOX.z0 + j * c)) inFoot[j * W + i] = q + 1;
  }
  let cells = 0, steepest = 0, steepAt = "", top = -Infinity;
  for (let k = 0; k < N; k++) top = Math.max(top, y(k));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * W + i, ks = [k, k + 1, k + W + 1, k + W];
    if (!ks.some((m) => S.block[m] >= 0) || (inFoot[k] && ks.every((m) => inFoot[m] === inFoot[k]))) continue;
    cells++;
    const h00 = y(k), h10 = y(k + 1), h11 = y(k + W + 1), h01 = y(k + W);
    for (const s of [Math.hypot(h10 - h00, h11 - h10) / c, Math.hypot(h11 - h01, h01 - h00) / c]) if (s > steepest) { steepest = s; steepAt = at(k); }
  }
  if (steepest > FIELD_STEEP + 0.01) problems.push(`F2: a drawn triangle of the field climbs 1:${(1 / steepest).toFixed(2)} at ${steepAt}`);
  facts.push(`F2. ${cells} cells drawn (${2 * cells} triangles), the steepest 1:${(1 / steepest).toFixed(2)} at ${steepAt}.`);
  // F3. Every lot's open area and every kept garden, shed and planter on triangles level at the pad.
  let pts = 0, worst = 0, worstAt = "";
  const level = (x: number, z: number, pad: number) => {
    const i = Math.min(n - 1, Math.floor((x - FIELD_BOX.x0) / c)), j = Math.min(n - 1, Math.floor((z - FIELD_BOX.z0) / c)), k = j * W + i;
    pts++;
    for (const m of [k, k + 1, k + W + 1, k + W]) { const e = Number.isNaN(pad) ? Infinity : Math.abs(y(m) - pad); if (e > worst) { worst = e; worstAt = `${x.toFixed(1)}, ${z.toFixed(1)}`; } }
  };
  for (const p of S.pads) for (let i = 0; i < p.pts.length; i += 2) level(p.pts[i], p.pts[i + 1], p.y);
  for (const r of S.kept) for (const [x, z] of r.pts) level(x, z, r.y);
  if (worst > 0.001) problems.push(`F3: ground under a lot's open area or what stands on it lies ${(worst * 1000).toFixed(1)} mm off its pad at ${worstAt}`);
  facts.push(`F3. ${S.pads.length} lots' open areas and ${S.kept.length} gardens, sheds and planters, ${pts} points, on cells level at their pads within ${(worst * 1000).toFixed(1)} mm.`);
  // F4. Under every building's walls, at every stop of fieldStops, the field at most HD_WALL_GAP under
  // its base and at most BURY_MAX over it.
  let walls = 0, under = 0, over = 0;
  for (const q of S.feet) {
    for (let e = 0; e < 4; e++) {
      const [ax, az] = q.quad[e], [bx, bz] = q.quad[(e + 1) % 4];
      walls++;
      for (const t of fieldStops(g, ax, az, bx, bz)) { const v = hdFieldAt(g, ax + (bx - ax) * t, az + (bz - az) * t) - q.base; under = Math.min(under, v); over = Math.max(over, v); }
    }
  }
  // (1e-6 m of slack: hdFieldAt sums its samples in metres, so a field exactly HD_WALL_GAP under a
  // base can read a rounding error past it.)
  if (under < -HD_WALL_GAP - 1e-6 || over > BURY_MAX + 0.005) problems.push(`F4: the field under a building's walls runs from ${under.toFixed(3)} to ${over.toFixed(3)} m about its base`);
  facts.push(`F4. ${walls} walls of ${S.feet.length} buildings: the field under them from ${under.toFixed(2)} to +${over.toFixed(2)} m about their bases.`);
  // F5. 0 within 30 m of the rim; the countryside ring met across it within 1 cm.
  let rimPts = 0, ringPts = 0, rimOff = 0, ringOff = 0;
  for (let k = 0; k < N; k++) {
    const x = hdSampleX(k, W), z = hdSampleZ(k, W);
    if (Math.min(x - HD_RIM.x0, HD_RIM.x1 - x, z - HD_RIM.z0, HD_RIM.z1 - z) <= 30) { rimPts++; rimOff = Math.max(rimOff, Math.abs(y(k))); }
    if (x < HD_RIM.x0 || x > HD_RIM.x1 || z < HD_RIM.z0 || z > HD_RIM.z1) { ringPts++; ringOff = Math.max(ringOff, Math.abs(y(k) - gr.ring(x, z))); }
  }
  if (rimOff > 0) problems.push(`F5: the field is ${rimOff.toFixed(2)} m off 0 within 30 m of the rim`);
  if (ringOff > 0.01) problems.push(`F5: the field meets the countryside ring ${(ringOff * 100).toFixed(1)} cm off`);
  facts.push(`F5. ${rimPts} samples within 30 m of the rim at 0 (the worst ${rimOff.toFixed(2)} m off); ${ringPts} past it within ${(ringOff * 100).toFixed(1)} cm of the ring.`);
  // F6. Every block of the town inside the grid, and the grid's samples on every tile's edges, so
  // the field's chunks (city.ts fieldGround) share their edge samples: its corner and a tile's side
  // whole multiples of the cell.
  if (FIELD_BOX.x0 % c || FIELD_BOX.z0 % c || BLOCK % c) problems.push(`F6: the field's ${c} m cells from ${FIELD_BOX.x0}, ${FIELD_BOX.z0} do not line up with the ${BLOCK} m tiles`);
  const x1 = FIELD_BOX.x0 + n * c, z1 = FIELD_BOX.z0 + n * c;
  const out = G.blocks.filter((B) => B.inCity && B.poly.some(([x, z]) => x < FIELD_BOX.x0 || x > x1 || z < FIELD_BOX.z0 || z > z1));
  if (out.length) problems.push(`F6: ${out.length} blocks reach out of the field (${out.slice(0, 5).map((B) => `${B.kx},${B.kz}`).join(" ")})`);
  facts.push(`F6. ${G.blocks.filter((B) => B.inCity).length - out.length} of ${G.blocks.filter((B) => B.inCity).length} town blocks inside the grid.`);
  // F7. Its size.
  const text = fieldText(g).length;
  if (text > 400 * 1024) problems.push(`F7: the height field's text is ${text} letters, over 400 KB`);
  if (g.h.byteLength > 1.1 * 1048576) problems.push(`F7: the height field's grid is ${g.h.byteLength} bytes, over 1.1 MB`);
  facts.push(`F7. The field's text ${text} letters (${(text / 1024).toFixed(0)} KB), its grid ${g.h.byteLength} bytes; ${S.held.reduce((a, b) => a + b, 0)} samples held, ${K.bounded} bounded under buildings, ${K.free - K.bounded} free; the harmonic base settled in ${K.sweeps} sweeps, and the triangles' slope in ${K.fixRounds} rounds.`);
  return top;
}
// Every lot building's footprint in a plan's sloped blocks, shrunk by `inset` m.
function hdFootprintsOf(P: CityPlan, inset: number): HdPt[][] {
  const G = P.graph;
  return G.blocks.filter((B) => hdSloped(G, P.ground, B)).flatMap((B) => hdFootprints(G, null, B, P.contents?.blocks.get(B.id) ?? [], inset).map((q) => q.quad));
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
  const check = hdProc.argv.includes("--check"), write = hdProc.argv.includes("--write") && !check, t0 = Date.now(), T = hdTown();
  const out = "build/hilldraft/draft", tag = check ? "-check" : "";
  const lift = (F: CityFile): CityFile => ({ ...F, format: 2, nodes: F.nodes.map((n) => { const { id, x, z, ...rest } = n, y = T.ys[id]; return { id, x, z, ...(y ? { y } : {}), ...rest }; }) });
  const readBack = (F: CityFile, C: CityFileContents | null) => { const P = new CityPlan(T.key, STYLES.brick, T.key, { ...F, contents: () => C }); if (!C) P.listedPlaza = T.plaza; return P; };
  let F2: CityFile, P: CityPlan, problems: string[], facts: string[], C = null as CityFileContents | null;
  if (check) {
    // (The catalogue's file and contents as they stand.)
    const head = cityById(HD_ID)!;
    F2 = fileOf(head); C = JSON.parse(unpackWorld("contents", HD_ID)!) as CityFileContents;
    P = new CityPlan(head.key, STYLES.brick);
    ({ problems, facts } = hdCheck(P, T, { F: F2, C }));
  } else {
    // (The plan checked first as the twin has it, then as written with its signals, stops,
    // furniture, doors and contents, which take a draft of every chunk.)
    F2 = lift(T.twin); P = readBack(F2, null);
    ({ problems, facts } = hdCheck(P, T));
    if (!problems.length) {
      const twin = new CityPlan(T.key, STYLES.brick, T.key, T.twin);
      twin.listedPlaza = T.plaza;
      stopSigns(twin, twin.graph);
      // The twin is read from a file that lists no signal poles or stop-sign posts, and a file's
      // lists stand in for the rules' (signals.ts presetJunctionPosts): unset, the rules place them.
      presetJunctionPosts(twin.graph, new Map(), new Map());
      F2 = lift(cityFileOfPlan(twin, HD_ID, T.F0.name));
      // The contents cleared off the tier blocks' land outside their lots, the height field baked
      // from the plan that holds them, and trees set on the field's free land.
      const drafted = cityContentsOf(twin), cleared = hdClearStrips(twin, drafted, T.info);
      const P0 = readBack(F2, contentsRowsOf(twin, drafted)), S = hdFieldSpec(P0), K = hdField(S, T.key);
      // (The bank houses read the baked field, on a plan that has it; the trees keep clear of them.)
      const PF = readBack({ ...F2, field: fieldOf(K.grid) }, contentsRowsOf(twin, drafted));
      let trees = 0, houses = 0, felled = 0;
      for (const B of twin.graph.blocks) {
        const rows = drafted.blocks.get(B.id);
        if (T.info[B.id].kind !== "tier" || !rows) continue;
        // (The trees the rules drafted on the bank are kept only HD_HOUSE.tree m or more from every
        // house, as the field's own trees are.)
        const H = hdBankHouses(PF, PF.graph.blocks[B.id]), kept = rows.filter((r) => !hdTreeByHouse(r, H.quads));
        const add = hdFieldTrees(P0, P0.graph.blocks[B.id], kept, S, K.grid, H.quads);
        trees += add.length; houses += H.rows.length; felled += rows.length - kept.length;
        drafted.blocks.set(B.id, [...kept, ...H.rows, ...add]);
      }
      T.notes.push(`${cleared} gardens, sheds and planters cleared off tier land outside the lots' open areas; ${houses} bank houses and ${trees} trees set on the field's free land, and ${felled} drafted trees cleared from round the houses`);
      C = contentsRowsOf(twin, drafted);
      F2 = { ...F2, field: fieldOf(K.grid) };
      P = readBack(F2, C);
      ({ problems, facts } = hdCheck(P, T, { F: F2, C: C! }));
    }
  }
  const G = P.graph;
  const report = [
    `${T.F0.name} (${HD_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/hilldraft.ts: summit centre (${HD_CX}, ${HD_CZ}), ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, ${T.D.lines} climbing lines.`,
    ...hdRingFacts(P, T.D), ...facts,
    ...T.notes.map((n) => `Note: ${n}.`),
    problems.length ? `PROBLEMS (${problems.length}):\n${problems.slice(0, 60).join("\n")}` : `Checks: cityProblems, the gates, refusal checks 1 to 11 and F1 to F9: nothing wrong.`,
    `(${((Date.now() - t0) / 1000).toFixed(0)} s)`,
  ].join("\n");
  hdFs.mkdirSync(out, { recursive: true });
  hdFs.writeFileSync(`build/hilldraft/hilldraft-${HD_ID}${tag}.txt`, report + "\n");
  console.log(report);
  if (check) hdProc.exit(problems.length ? 1 : 0);
  const { contents: _c, ...json } = F2;
  hdFs.writeFileSync(`${out}/${HD_ID}.json`, JSON.stringify(json));
  if (problems.length || !C) { console.error(`${HD_ID}: not written (its plan is in ${out}/${HD_ID}.json)`); hdProc.exit(1); }
  const header = [`// Millbrook, a brick hill town (docs/long-day-cities.md). Written by tools/hilldraft.ts from its spec, which`, `// overwrites it (make hilldraft WRITE=1): change the spec there.`];
  const dir = write ? null : out, city = dir ? `${dir}/millbrook.ts` : cityPath(F2), cont = dir ? `${dir}/millbrook-contents.ts` : contentsPath(F2);
  hdFs.writeFileSync(city, cityFileText(F2, header));
  hdFs.writeFileSync(cont, contentsFileText(F2, C!));
  console.log(`wrote ${city} and ${cont}`);
}
