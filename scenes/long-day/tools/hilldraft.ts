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
//    CityFileLot, hdTierLots): an upper row fronting its upper ring and a lower row, one storey high
//    and marked `back`, fronting its lower ring. Each row is level at its street's height, and a
//    grass bank between them takes up the rise (ground.ts HillGround.bankHill).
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
import { CityGraph, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { BANK_CELL, BANK_HOLD, BANK_STEEP, bankBlend, bankMin, FLAT, groundLots, HillGround, maxRise } from "../src/ground.ts";
import type { Ground } from "../src/ground.ts";
import { districtFacility, FAC, facilityAt, RENTAL_LOTS, siteLayout } from "../src/facilities.ts";
import type { FacilityDef, FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { frameApply } from "../src/placed.ts";
import type { Recipe } from "../src/contents.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, cityProblems, contentsFileText, contentsPath, contentsRowsOf } from "./cityfiles.ts";
import { stopSigns } from "./generatedplan.ts";
import { presetJunctionPosts } from "../src/signals.ts";
import { CLASS_MODELS, deliverableBlocks, stopGoals } from "../src/journey.ts";
import type { GoalClass } from "../src/journey.ts";
import type { DriverProbes } from "../src/cityprobes.ts";
import { cityBatches, kerbDoors, lotGround, parkedObstacles, pavementObstacles, siteSquare } from "../src/city.ts";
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
// faces and a lower row, marked `back` and one storey high, on its lower faces, with the bank between
// them. Both rows are `rd` deep: half of what the block's depth leaves past two holds (ground.ts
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
            ...(lower ? { floors: 1, back: true as const } : crown ? { floors: 4 + Math.floor(rnd() * 4) } : {}) });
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
// The tier lots of plan P (the flat twin) that the hill's ground, from P's lots and the heights
// ys, does not hold exactly level at their face's height (hdLevelOff).
// How far the ground under lot l lies off its face's height at its middle, sampled every half metre
// over it, its edges included.
function hdLevelOff(G: CityGraph, gr: Ground, l: CityFileLot): number {
  const f = lotFace(l), y0 = gr.face(f, (l.a0 + l.a1) / 2), na = Math.ceil((l.a1 - l.a0) / 0.5), nn = Math.ceil((l.depth - 0.05) / 0.5);
  let off = 0;
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nn; j++) { const p = G.facePt(f, l.a0 + (l.a1 - l.a0) * i / na, 0.05 + (l.depth - 0.05) * j / nn); off = Math.max(off, Math.abs(gr.at(p.x, p.z) - y0)); }
  return off;
}
function hdUnlevel(P: CityPlan, ys: number[]): string[] {
  const G = P.graph, gr = new HillGround(G, { lots: groundLots(G, (b) => P.fileLots(b)), pads: new Map(), heights: ys }), out: string[] = [];
  for (const B of G.blocks) for (const l of P.fileLots(B.id) ?? []) {
    if (hdLevelOff(G, gr, l) > 1e-9) out.push(hdLotKey(l));
  }
  return out;
}

// The drafted contents with a tier block's ground outside its lots cleared down to its trees,
// conifers and lamps, which stand at their own point's height on the bank, and the gardens, sheds and
// planters whose whole footprint (a shed's as the 2.5 m square its rule fits) is level on one of the
// rows' holds: the ground the block will have on the hill (`gr`, from the lots and the heights) is the
// same at its corners and its middle, and is the block's top or bottom height.
const HD_KEEP = new Set(["tree", "conifer", "lamp", "ground"]);
function hdClearStrips(P: CityPlan, C: CityContents, info: HdBlock[], gr: Ground): CityContents {
  const G = P.graph;
  for (const B of G.blocks) {
    const rows = C.blocks.get(B.id);
    if (info[B.id].kind !== "tier" || !rows || !gr.draped(B.id)) continue;
    const ys = B.faces.flatMap((f) => [gr.node(G.streets[f >> 1].n0), gr.node(G.streets[f >> 1].n1)]), hi = Math.max(...ys), lo = Math.min(...ys);
    const level = (r: Recipe) => {
      const at = r.at, rect = r.rect as number[] | undefined;
      if (!at) return false;
      const [x0, z0, x1, z1] = r.k === "garden" && rect ? rect : r.k === "shed" ? [-1.25, -1.25, 1.25, 1.25] : [-1.1, -1.1, 1.1, 1.1];
      const hs = [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([x, z]) => { const [wx, wz] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, x, z); return gr.bank(B.id, wx, wz); });
      return hs.every((v) => Math.abs(v - hs[0]) < 1e-3) && (Math.abs(hs[0] - hi) < 1e-3 || Math.abs(hs[0] - lo) < 1e-3);
    };
    const kept = rows.filter((r) => HD_KEEP.has(r.k) || (r.k === "lotBuilding" && typeof r.side === "number" && r.side >= 0) || ((r.k === "garden" || r.k === "shed" || r.k === "planter") && level(r)));
    C.blocks.set(B.id, [...kept, ...hdBankTrees(P, B, kept)]);
  }
  return C;
}
// Trees on a tier block's bank where it is wide: on an HD_TREE.step grid, each point moved up to
// HD_TREE.jitter m by its own hash, a tree wherever it stands HD_TREE.lot m or more from every lot
// and HD_TREE.edge m in from the block's pavement backs, and HD_TREE.apart m from every tree
// already there. Between two rows of an ordinary band the bank is narrower than twice
// HD_TREE.lot, so the trees stand in the wide wedges by the block's corners and on the widest banks.
const HD_TREE = { step: 7, jitter: 2, lot: 11, edge: 5, apart: 6, h: [5, 8], r: [1.4, 2.2] };
function hdBankTrees(P: CityPlan, B: CBlock, rows: Recipe[]): Recipe[] {
  const G = P.graph, kinds = STYLES.brick.trees.kinds.length, greens = STYLES.brick.trees.greens.length, out: Recipe[] = [];
  const lots = (P.fileLots(B.id) ?? []).map((l) => ({ f: lotFace(l), a0: l.a0, a1: l.a1, d: l.depth }));
  const trees: HdPt[] = rows.filter((r) => r.k === "tree" || r.k === "conifer").map((r) => { const at = r.at ?? [0, 0, 0]; return frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number); });
  const edge = (x: number, z: number) => {
    let d = Infinity;
    for (let i = 0, j = B.poly.length - 1; i < B.poly.length; j = i++) {
      const [u, n] = hdAlong([x, z], B.poly[j], B.poly[i]), e = u < 0 ? B.poly[j] : u > 1 ? B.poly[i] : null;
      d = Math.min(d, e ? Math.hypot(x - e[0], z - e[1]) : n);
    }
    return d;
  };
  const fromLot = (x: number, z: number) => {
    let d = Infinity;
    for (const L of lots) {
      const [a, n] = G.toFace(L.f, x, z), ea = a < L.a0 ? L.a0 - a : a > L.a1 ? a - L.a1 : 0, en = n > L.d ? n - L.d : n < 0 ? -n : 0;
      d = Math.min(d, Math.hypot(ea, en));
    }
    return d;
  };
  const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), S = HD_TREE.step;
  for (let gx = Math.floor(Math.min(...xs) / S); gx * S <= Math.max(...xs); gx++) for (let gz = Math.floor(Math.min(...zs) / S); gz * S <= Math.max(...zs); gz++) {
    const h = (k: number) => hash2(gx, gz, B.id, 0x7ee5 + k), x = gx * S + (h(0) * 2 - 1) * HD_TREE.jitter, z = gz * S + (h(1) * 2 - 1) * HD_TREE.jitter;
    if (!inPoly(B.poly, x, z) || edge(x, z) < HD_TREE.edge || fromLot(x, z) < HD_TREE.lot || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < HD_TREE.apart)) continue;
    trees.push([x, z]);
    out.push({ k: "tree", at: [hdCm(x), hdCm(z), 0], x: 0, z: 0, h: hdCm(HD_TREE.h[0] + (HD_TREE.h[1] - HD_TREE.h[0]) * h(2)), r: hdCm(HD_TREE.r[0] + (HD_TREE.r[1] - HD_TREE.r[0]) * h(3)), kind: Math.floor(h(4) * kinds), g: Math.floor(h(5) * greens) });
  }
  return out;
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
  const heights = new HillGround(G, { lots: new Map(), pads: new Map(), heights: ys });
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
  //    `back`, on its lower faces, each level at its face's height across its whole lot (which keeps
  //    it clear of the climbing streets' blends); the facility's doors only on the upper row's
  //    faces, and at least one where it has an upper row. A tier block has no rows only where its
  //    depth is too short for them. Every draped block's ground, as its grid's triangles, is nowhere
  //    steeper than BANK_STEEP, and every sloping land block is draped.
  let lots = 0, tiers = 0, steepest = 0, steepAt = "";
  const split: string[] = [], bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const I = T.info[i];
    const own = P.fileLots(B.id) ?? [];
    if (!B.park && !B.water && !isPlateau(G, B, y) && new Set(B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)])).size > 1 && !gr.draped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and is not draped`);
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
      const off = hdLevelOff(G, gr, l);
      if (off > 1e-9) problems.push(`tier block ${B.kx},${B.kz}: a lot on street ${l.street} is ${off.toFixed(3)} m off level`);
    }
    // (The bank: each BANK_CELL triangle with a corner inside the block, its grade from its corners.)
    if (!gr.draped(B.id)) return;
    const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), c = BANK_CELL;
    for (let gx = Math.floor(Math.min(...xs) / c); gx * c < Math.max(...xs); gx++) for (let gz = Math.floor(Math.min(...zs) / c); gz * c < Math.max(...zs); gz++) {
      const X = gx * c, Z = gz * c, h00 = gr.bank(B.id, X, Z), h10 = gr.bank(B.id, X + c, Z), h01 = gr.bank(B.id, X, Z + c), h11 = gr.bank(B.id, X + c, Z + c);
      if (![[X, Z], [X + c, Z], [X, Z + c], [X + c, Z + c]].some(([x, z]) => inPoly(B.poly, x, z))) continue;
      // (The halves (00, 10, 11) and (00, 11, 01), as ground.ts cuts them.)
      for (const g of [Math.hypot(h10 - h00, h11 - h10) / c, Math.hypot(h11 - h01, h01 - h00) / c]) if (g > steepest) { steepest = g; steepAt = `${B.kx},${B.kz} at ${X}, ${Z}`; }
    }
  });
  if (steepest > BANK_STEEP + 0.01) problems.push(`the ground is 1:${(1 / steepest).toFixed(2)} at block ${steepAt}, steeper than 1:${(1 / BANK_STEEP).toFixed(2)}`);
  facts.push(`Tier blocks ${tiers}, with ${lots} lots${split.length ? `; ${split.length} with an upper face split by a junction across it (${split.join(" ")})` : ""}; ${bare.length} too shallow for rows (${bare.join(", ") || "none"}). The steepest ground drawn on a bank is 1:${(1 / steepest).toFixed(2)}, at block ${steepAt}.`);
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
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts); hdReadBack(P, written, problems); }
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
//     the town's highest junction (ambient.ts lifts it by that junction's height).
const HD_BLIMP_UNDER = 57.4, HD_ROOM = 10;
function hdRoofs(P: CityPlan, problems: string[], facts: string[]) {
  const G = P.graph, peak = Math.max(0, ...G.nodes.map((n) => n.y)), cap = HD_BLIMP_UNDER + peak - HD_ROOM;
  P.climate = { season: "summer", weather: "clear", snowCover: false };
  let top = -Infinity, at = "";
  for (let cx = Math.floor(HD_RIM.x0 / TILE); cx <= Math.floor(HD_RIM.x1 / TILE); cx++) for (let cz = Math.floor(HD_RIM.z0 / TILE); cz <= Math.floor(HD_RIM.z1 / TILE); cz++) {
    const pos = cityBatches(P, cx, cz, null).solid.view().pos;
    for (let o = 1; o < pos.length; o += 3) if (pos[o] > top) { top = pos[o]; at = `${(pos[o - 1] + cx * TILE).toFixed(0)}, ${(pos[o + 1] + cz * TILE).toFixed(0)}`; }
  }
  facts.push(`The highest thing drawn stands at ${top.toFixed(1)} m (at ${at}), under ${cap.toFixed(1)} m.`);
  if (!(top <= cap)) problems.push(`something drawn reaches ${top.toFixed(1)} m at ${at}, over ${cap.toFixed(1)} m`);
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
      const held = new HillGround(twin.graph, { lots: groundLots(twin.graph, (b) => twin.fileLots(b)), pads: new Map(), heights: T.ys });
      C = contentsRowsOf(twin, hdClearStrips(twin, cityContentsOf(twin), T.info, held));
      P = readBack(F2, C);
      ({ problems, facts } = hdCheck(P, T, { F: F2, C: C! }));
    }
  }
  const G = P.graph;
  const report = [
    `${T.F0.name} (${HD_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/hilldraft.ts: summit centre (${HD_CX}, ${HD_CZ}), ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, ${T.D.lines} climbing lines.`,
    ...hdRingFacts(P, T.D), ...facts,
    ...T.notes.map((n) => `Note: ${n}.`),
    problems.length ? `PROBLEMS (${problems.length}):\n${problems.slice(0, 60).join("\n")}` : `Checks: cityProblems, the gates, refusal checks 1 to 11: nothing wrong.`,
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
