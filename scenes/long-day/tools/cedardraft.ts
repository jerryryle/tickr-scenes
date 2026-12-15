// Draws Cedar Junction, the main-street hill town, from its spec below, and writes its city file and
// its contents (docs/long-day-cities.md, "Hill towns"). Two hills stand between a west and an east
// foot town: Cedar Hill in the north, with a village of six blocks on its top, and Lookout Hill in
// the south, with the town's water tower on its crown. Winding roads climb both and cross the
// saddle between them.
//
// The spec has three parts: the foot towns' rows and columns, whose junctions a seeded warp moves a
// little off the grid; the level grids on the hills (CD_GRIDS); and the winding roads (CD_ROADS),
// each a line of corners between two junctions. A road's corners are rounded into arcs, which meet
// its straights at joints (src/citygraph.ts CNode.joint), and it climbs on one profile from
// junction to junction (src/ground.ts roadChains). The 13 gates keep their ids, outer ends and
// directions.
//
// Run it with make cedardraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/cedardraft/cedardraft-mainstreet-cedar-junction.txt (tools/hilltown.ts runHillTool), and
// the plan's outline to build/cedardraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { arcOf, insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { FIELD_STEEP, FLAT, HillGround, maxRise, roadChains } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { cityProblems } from "./cityfiles.ts";
import type { CityContents } from "./cityfiles.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { polyDist } from "../src/citygraph.ts";
import { frameApply } from "../src/placed.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
import { FIELD_HOLD, HD_RIM, HILL_GRADE, HILL_PEAK, hdCm, hdCross, hdFaceDist, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdNoise, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdHold, HdPt } from "./hilltown.ts";

const CD_ID = "mainstreet-cedar-junction";
const cdProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// The foot towns: each one's columns from the rim in, with their heights, and its rows. Every
// column is level and the rows climb between them, but for the row nearest the north rim and
// CD_SOUTH, the row along the south foot, which are at 0: the land by the gates is at 0 (check F5).
const CD_WEST = { cols: [[-632, 0], [-553, 0], [-475, 8]] as HdPt[], rows: [-600, -411, -291, -171, -50, 70, 189, 310, 429, 520] };
const CD_EAST = { cols: [[650, 0], [560, 0], [475, 8]] as HdPt[], rows: [-600, -471, -350, -230, -111, 10, 130, 250, 369, 490] };
const CD_SOUTH = { z: 610, y: 0, xs: [-351, -230, -111, 69, 200, 330] };
// The block at 0 on the north rim, where the Northface Road comes down to it.
const CD_NORTH = { xs: [110, 210], z: -650 };
// How far the warp moves a foot junction off its grid, at most (m): along x, the same for a whole
// row at wavelength `wlX`, so the columns wind side by side (the column nearest the rim by
// `outer` of it); and along z, at wavelength `wlZ`.
const CD_WARP = { x: 30, outer: 0.45, wlX: 260, z: 16, wlZ: 210 };
// The level grids on the hills: their columns, rows and height. (Their streets stand on even metres,
// so their pavements' backs, 9 m out, miss the height field's samples, which stand on even metres too.)
const CD_GRIDS: Record<string, { xs: number[]; zs: number[]; y: number; rows: string[]; cols: string[] }> = {
  village: { xs: [-150, -50, 50, 150], zs: [-450, -350, -250], y: 60, rows: ["Summit St", "Cedar St", "Bellview St"], cols: ["Sunset Ave", "Church St", "Market St", "Sunrise Ave"] },
  hamlet: { xs: [-366, -280], zs: [-290, -200, -110], y: 26, rows: ["Orchard St", "Halfway St", "Mill St"], cols: ["Bench St", "Garden St"] },
  saddle: { xs: [-60, 16, 90], zs: [-20, 70], y: 24, rows: ["Gap St", "Saddle St"], cols: ["Crossing St", "Junction St", "Station St"] },
  crown: { xs: [-70, 30, 130], zs: [280, 380], y: 53, rows: ["Lookout St", "Tower St"], cols: ["Vista St", "Crown St", "Beacon St"] },
  terrace: { xs: [-340, -240], zs: [300, 400, 490], y: 22, rows: ["Terrace St", "Quarry St", "Mason St"], cols: ["Ledge St", "Stone St"] },
  orchard: { xs: [318, 388], zs: [-560, -470], y: 27, rows: ["Blossom St", "Pippin St"], cols: ["Apple St", "Pear St"] },
  meadow: { xs: [300, 390], zs: [384, 484], y: 17, rows: ["Clover St", "Meadow St"], cols: ["Barley St", "Hay St"] },
};
// The winding roads: each from a junction to a junction, by the corners between. A corner is
// rounded at `r` m (its third number, else CD_BEND.r) or as wide as its legs leave room for.
const CD_ROADS: { name: string; from: HdPt; to: HdPt; by: (HdPt | [number, number, number])[] }[] = [
  // Cedar Hill.
  { name: "Cedar Grade", from: [-150, -450], to: [-280, -290], by: [[-335, -480], [-350, -385], [-215, -372], [-215, -290]] },
  { name: "Bench Road", from: [-366, -290], to: [-475, -171], by: [[-420, -290], [-420, -171]] },
  { name: "Northface Road", from: [-50, -450], to: [110, -650], by: [[-50, -510], [-215, -512], [-222, -592], [110, -592]] },
  { name: "Orchard Road", from: [150, -350], to: [318, -560], by: [[225, -350], [224, -470], [256, -560]] },
  { name: "Pippin Road", from: [318, -470], to: [475, -230], by: [[302, -395], [360, -305], [345, -230]] },
  { name: "Crooked Lane", from: [90, -20], to: [50, -250], by: [[90, -68], [8, -98], [118, -156], [50, -202]] },
  // The saddle.
  { name: "Gap Road", from: [-60, -20], to: [-475, -50], by: [[-130, -20], [-195, 30], [-290, 25], [-350, -50]] },
  { name: "Gap Road East", from: [90, -20], to: [475, -111], by: [[160, -20], [215, 32], [305, 28], [365, -111]] },
  { name: "Hollow Lane", from: [-280, -110], to: [-60, -20], by: [[-195, -110], [-135, -160], [-60, -125]] },
  // Lookout Hill.
  { name: "Lookout Road", from: [90, 70], to: [130, 280], by: [[90, 118], [8, 152], [125, 200], [130, 240]] },
  { name: "Corkscrew", from: [130, 380], to: [-240, 400], by: [[200, 380], [228, 462], [130, 503], [-70, 502], [-160, 482], [-180, 400]] },
  { name: "Vista Drive", from: [130, 280], to: [300, 384], by: [[215, 280], [238, 150], [325, 112], [352, 240], [300, 320]] },
  { name: "Clover Lane", from: [390, 384], to: [475, 369], by: [] },
  { name: "Meadow Road", from: [300, 484], to: [330, 610], by: [[300, 526], [330, 562]] },
  { name: "Quarry Road", from: [-240, 300], to: [-60, 70], by: [[-240, 225], [-135, 205], [-135, 125], [-60, 125]] },
  { name: "Ledge Road", from: [-340, 300], to: [-475, 189], by: [[-340, 245], [-412, 245], [-412, 189]] },
  { name: "Stone Road", from: [-340, 490], to: [-351, 610], by: [[-405, 490], [-405, 556], [-351, 560]] },
];
// A bend: its radius where no corner sets its own, the least any may have (a tractor-trailer's
// floor), the straight left between two bends, and the straight from a junction to the first bend.
const CD_BEND = { r: 55, min: 24, gap: 6, stub: 24 };
// The lots on sloped land: their depth, and the room kept past the field's slope between a lot and
// a street at another height (m).
const CD_LOT = { depth: 14, spare: 1.5 };
// The houses along the winding roads: within `near` m of a pavement, `gap` m apart.
const CD_HOUSES = { near: 17, gap: 13 };
// The lamps along the bends, `step` m apart, on the outside of each.
const CD_LAMP = { step: 27, pole: 6.6, head: 5 };
const CD_RENTAL: HdPt = [-672, 360], CD_DOCKS = 7, CD_YARDS = 3, CD_BIG = 4, CD_GROCERIES = 5;
const CD_TOWER: HdPt = [-20, 330];
// The land along the north rim, held at 0 where Cedar Hill runs down to it: the countryside outside
// the rim is at 0 at the north gates (check F5).
const CD_FLAT: HdHold[] = [[-448, 94], [226, 442]].map(([x0, x1]) => ({ poly: [[x0, -700], [x1, -700], [x1, -680], [x0, -680]] as HdPt[], y: 0 }));

// The banks of the hills' roads may be cut as steep as CD_BANK where a road passes close under a
// street (city.ts draws a bank steeper than FIELD_STEEP as rock).
const CD_BANK = 1;
const cdBank = (x: number, z: number) => (Math.abs(x) < 440 && z > -640 && z < 590 ? CD_BANK : FIELD_STEEP);

// ---- Drawing the plan ------------------------------------------------------------------------
type CdRole = "level" | "climb" | "road" | "gate";
interface CdStreet { a: number; b: number; role: CdRole; name: string; bend: number }
interface CdDraft { nodes: { x: number; z: number; y: number; joint: boolean }[]; streets: CdStreet[]; gates: CityFileGate[]; outerOf: number[]; bends: string[]; notes: string[] }
function cdLayout(F0: CityFile): CdDraft {
  const nodes: CdDraft["nodes"] = [], streets: CdStreet[] = [], at = new Map<string, number>(), bends: string[] = [], notes: string[] = [];
  const W = HD_RIM.x0, E = HD_RIM.x1, N = HD_RIM.z0, S = HD_RIM.z1;
  // (A junction is found again by its place before the warp.)
  const warp = (x: number, z: number): HdPt => {
    const foot = [...CD_WEST.cols, ...CD_EAST.cols].some(([c]) => c === x) && z !== N && z !== S, k = x === CD_WEST.cols[0][0] || x === CD_EAST.cols[0][0] ? CD_WARP.outer : 1;
    return foot ? [hdCm(x + k * CD_WARP.x * hdNoise(x < 0 ? 0 : 1000, z, CD_WARP.wlX, F0.key, 0xced)), hdCm(z + CD_WARP.z * hdNoise(x, z, CD_WARP.wlZ, F0.key, 0xcee))] : [x, z];
  };
  const node = (x: number, z: number, y: number) => {
    const k = `${x},${z}`, i = at.get(k);
    if (i !== undefined) { if (nodes[i].y !== y) throw new Error(`junction at ${k}: heights ${nodes[i].y} and ${y}`); return i; }
    const [wx, wz] = warp(x, z);
    nodes.push({ x: wx, z: wz, y, joint: false });
    at.set(k, nodes.length - 1);
    return nodes.length - 1;
  };
  const street = (a: number, b: number, name: string, role: CdRole = nodes[a].y === nodes[b].y ? "level" : "climb", bend = 0) => streets.push({ a, b, role, name, bend }) - 1;
  const line = (pts: [number, number, number][], name: string) => { const ns = pts.map((p) => node(...p)); for (let i = 0; i + 1 < ns.length; i++) street(ns[i], ns[i + 1], name); };
  const gateAt = (dir: number) => F0.gates.filter((g) => g && g.dir === dir).map((g) => (dir === 0 || dir === 2 ? g!.z : g!.x));
  // The rim, at 0: the foot towns' columns and rows, and every gate, stand on it.
  const uniq = (v: number[]) => [...new Set(v)].sort((a, b) => a - b);
  const cols = [...CD_WEST.cols, ...CD_EAST.cols].map((c) => c[0]);
  line(uniq([W, ...cols, ...gateAt(1), ...CD_NORTH.xs, E]).map((x) => [x, N, 0]), "North Road");
  line(uniq([W, ...cols, ...CD_SOUTH.xs, ...gateAt(3), E]).map((x) => [x, S, 0]), "South Road");
  line(uniq([N, ...CD_WEST.rows, CD_SOUTH.z, ...gateAt(2), S]).map((z) => [W, z, 0]), "West Road");
  line(uniq([N, ...CD_EAST.rows, CD_SOUTH.z, ...gateAt(0), S]).map((z) => [E, z, 0]), "East Road");
  // The foot towns, and the south foot's row with its streets down to the rim.
  const colNames: Record<string, string> = { "-632": "Depot St", "-553": "Main St", "-475": "Hillfoot Rd", "475": "Sunrise Rd", "560": "Elm St", "650": "Union St" };
  const west = ["Aspen St", "Cherry St", "Dogwood St", "Fir St", "Gap Road", "Hazel St", "Juniper St", "Larch St", "Maple St", "Oak St"], east = ["First St", "Second St", "Third St", "Fourth St", "Gap Road East", "Fifth St", "Sixth St", "Seventh St", "Eighth St", "Ninth St"];
  for (const [T, names, rim] of [[CD_WEST, west, W], [CD_EAST, east, E]] as const) {
    T.rows.forEach((z, i) => line([[rim, z, 0], ...T.cols.map(([x, y]) => [x, z, i ? y : 0] as [number, number, number])], names[i]));
    for (const [x, y] of T.cols) line([[x, N, 0], ...[...T.rows, CD_SOUTH.z].map((z, i) => [x, z, i === 0 || z === CD_SOUTH.z ? CD_SOUTH.y : y] as [number, number, number]), [x, S, 0]], colNames[String(x)]);
  }
  line([[W, CD_SOUTH.z, 0], ...CD_WEST.cols.map(([x]) => [x, CD_SOUTH.z, CD_SOUTH.y] as [number, number, number]), ...CD_SOUTH.xs.map((x) => [x, CD_SOUTH.z, CD_SOUTH.y] as [number, number, number]),
    ...CD_EAST.cols.slice().reverse().map(([x]) => [x, CD_SOUTH.z, CD_SOUTH.y] as [number, number, number]), [E, CD_SOUTH.z, 0]], "Southfield St");
  line([[CD_NORTH.xs[0], N, 0], ...CD_NORTH.xs.map((x) => [x, CD_NORTH.z, 0] as [number, number, number]), [CD_NORTH.xs[1], N, 0]], "Northgate St");
  for (const x of CD_SOUTH.xs) line([[x, CD_SOUTH.z, CD_SOUTH.y], [x, S, 0]], "");
  // The hills' level grids.
  for (const g of Object.values(CD_GRIDS)) {
    g.zs.forEach((z, i) => line(g.xs.map((x) => [x, z, g.y]), g.rows[i]));
    g.xs.forEach((x, i) => line(g.zs.map((z) => [x, z, g.y]), g.cols[i]));
  }
  // The winding roads. Each corner's tangent length is its radius's, cut down where its two legs
  // are too short for both their corners' and the straight between them.
  for (const r of CD_ROADS) {
    const a = at.get(r.from.join()), b = at.get(r.to.join());
    if (a === undefined || b === undefined) throw new Error(`${r.name}: it ends at no junction`);
    const P: HdPt[] = [[nodes[a].x, nodes[a].z], ...r.by.map((p) => [p[0], p[1]] as HdPt), [nodes[b].x, nodes[b].z]], n = P.length;
    const L = (i: number) => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), hd = (i: number) => Math.atan2(-(P[i + 1][1] - P[i][1]), P[i + 1][0] - P[i][0]);
    const turn = P.map((_, i) => { if (i === 0 || i === n - 1) return 0; const d = hd(i) - hd(i - 1); return Math.atan2(Math.sin(d), Math.cos(d)); });
    const want = P.map((_, i) => (i === 0 || i === n - 1 ? 0 : ((r.by[i - 1] as number[])[2] ?? CD_BEND.r) * Math.tan(Math.abs(turn[i]) / 2)));
    const t = want.slice();
    for (let round = 0; round < 60; round++) for (let i = 0; i < n - 1; i++) {
      const room = L(i) - (i === 0 || i === n - 2 ? CD_BEND.stub : CD_BEND.gap), sum = t[i] + t[i + 1];
      if (sum > room + 1e-9) {
        // (The longer tangent gives way first.)
        const half = room / 2, lo = Math.min(t[i], t[i + 1]);
        if (t[i] > t[i + 1]) t[i] = Math.max(half, room - lo); else t[i + 1] = Math.max(half, room - lo);
        if (t[i] + t[i + 1] > room + 1e-9) { t[i] = Math.min(t[i], half); t[i + 1] = Math.min(t[i + 1], half); }
      }
    }
    let prev = a;
    const radii: string[] = [];
    const joint = (x: number, z: number) => nodes.push({ x: hdCm(x), z: hdCm(z), y: NaN, joint: true }) - 1;
    for (let i = 1; i < n - 1; i++) {
      const R = t[i] / Math.tan(Math.abs(turn[i]) / 2), h0 = hd(i - 1), h1 = hd(i);
      if (R < CD_BEND.min) notes.push(`${r.name}: the bend at ${P[i]} has a radius of ${R.toFixed(1)} m, under ${CD_BEND.min} m`);
      const p = joint(P[i][0] - Math.cos(h0) * t[i], P[i][1] + Math.sin(h0) * t[i]), q = joint(P[i][0] + Math.cos(h1) * t[i], P[i][1] - Math.sin(h1) * t[i]);
      street(prev, p, r.name, "road");
      street(p, q, r.name, "road", hdCm(-Math.sign(turn[i]) * R * (1 - Math.cos(turn[i] / 2))));
      radii.push(R.toFixed(0)); prev = q;
    }
    street(prev, b, r.name, "road");
    bends.push(`${r.name} ${radii.join(" ")}`);
  }
  // The gates: each on the rim at its old line, its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${CD_ID}: gate ${i} is closed`);
    const inner = node(g.dir === 0 ? E : g.dir === 2 ? W : g.x, g.dir === 1 ? N : g.dir === 3 ? S : g.z, 0), outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  // (No two streets cross: the spec's roads are drawn by hand.)
  for (let i = 0; i < streets.length; i++) for (let j = i + 1; j < streets.length; j++) {
    const s = streets[i], u = streets[j];
    if (s.a === u.a || s.a === u.b || s.b === u.a || s.b === u.b) continue;
    const pt = (k: number): HdPt => [nodes[k].x, nodes[k].z], c = hdCross(pt(s.a), pt(s.b), pt(u.a), pt(u.b));
    if (c && c[0] >= 0 && c[0] <= 1 && c[1] >= 0 && c[1] <= 1) throw new Error(`${s.name} crosses ${u.name} near ${pt(s.a)}`);
  }
  return { nodes, streets, gates, outerOf, bends, notes };
}

// ---- Lots on sloped land -----------------------------------------------------------------------
// A sloped block's lots: one row along each straight level face, each lot CD_LOT.depth deep and as
// wide as its district's, wherever its land can stay level at its face's height: off every street
// at another height by the field's slope between them, two holds and CD_LOT.spare, and clear of the
// lots already set.
function cdLots(G: CityGraph, gr: HillGround, B: CBlock, d: District, key: number): CityFileLot[] {
  const [w0, w1] = d === "commercial" || d === "downtown" ? [9, 14] : [10, 13], D = CD_LOT.depth, out: CityFileLot[] = [], quads: HdPt[][] = [];
  const P = { x: 0, z: 0, h: 0 }, edge: [number, number, number][] = [];
  for (const f of B.faces) for (let a = 0, L = G.faceLen(f); ; a = Math.min(L, a + 2)) { G.facePt(f, a, 0, P); edge.push([P.x, P.z, gr.face(f, a)]); if (a === L) break; }
  let n = 0;
  for (const f of B.faces) {
    const st = G.streets[f >> 1];
    if (st.k !== 0 || !gr.levelFace(f) || G.faceLen(f) < 30) continue;
    const y = gr.face(f, G.faceLen(f) / 2), A0 = G.faceA0(f) + 0.5, A1 = G.faceA1(f) - 0.5;
    const own = B.faces.filter((c) => c !== f);
    const ok = (a: number) => {
      for (const m of [0.05, D / 3, 2 * D / 3, D]) {
        const q = G.facePt(f, a, m), x = q.x, z = q.z;
        if (!inPoly(B.poly, x, z) || quads.some((o) => inPoly(o, x, z) || polyDist(o, x, z) < 0.5)) return false;
        for (const [ex, ez, ey] of edge) { const dy = Math.abs(ey - y); if (dy > 0.02 && Math.hypot(ex - x, ez - z) < dy / FIELD_STEEP + 2 * FIELD_HOLD + CD_LOT.spare) return false; }
        if (m > 1 && own.some((c) => hdFaceDist(G, c, x, z) < 1)) return false;
      }
      return true;
    };
    const runs: [number, number][] = [];
    let r0 = NaN, last = NaN;
    for (let a = A0; a <= A1 + 1e-9; a += 0.5) { if (ok(a)) { if (r0 !== r0) r0 = a; last = a; } else if (r0 === r0) { runs.push([r0, last]); r0 = NaN; } }
    if (r0 === r0) runs.push([r0, last]);
    for (const [a0, a1] of runs) {
      const len = a1 - a0;
      if (len < w0) continue;
      const k = Math.max(1, Math.round(len / ((w0 + w1) / 2))), ws = Array.from({ length: k }, () => w0 + (w1 - w0) * hash2(B.kx, B.kz, key, 0x107 + n++)), sum = ws.reduce((s, w) => s + w, 0);
      let a = a0;
      ws.forEach((w, i) => { const b = i === k - 1 ? a1 : a + w * len / sum; out.push({ street: st.id, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(a), a1: hdCm(b), depth: D }); a = b; });
      quads.push(([[a0, 0], [a1, 0], [a1, D], [a0, D]] as HdPt[]).map(([u, v]) => { const q = G.facePt(f, u, v); return [q.x, q.z] as HdPt; }));
    }
  }
  return out;
}

// ---- The twin --------------------------------------------------------------------------------
// The town drawn flat, as a format-1 city file with its districts, facilities and lots, and the
// blocks' places; its heights by node.
const cdIn = (g: string, B: CBlock) => { const { xs, zs } = CD_GRIDS[g]; return B.cx > xs[0] && B.cx < xs[xs.length - 1] && B.cz > zs[0] && B.cz < zs[zs.length - 1] && B.area < 20000; };
function cdTown() {
  const head = cityById(CD_ID);
  if (!head) throw new Error(`${CD_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = cdLayout(F0), notes = D.notes;
  const G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) { const a = D.nodes[s.a], b = D.nodes[s.b]; G.addStreet(s.a, s.b, { ...(s.bend ? arcOf(a.x, a.z, b.x, b.z, s.bend) : {}), inCity: s.role !== "gate" }); }
  G.finish();
  D.nodes.forEach((n, i) => { if (n.joint !== G.nodes[i].joint) notes.push(`node ${i} at ${n.x}, ${n.z}: ${n.joint ? "its road's bend is not smooth" : "a junction taken for a bend"}`); });
  const heights = new HillGround(G, { heights: D.nodes.map((n) => (n.joint ? 0 : n.y)) });
  const ys = D.nodes.map((n, i) => (n.joint ? hdCm(heights.node(i)) : n.y)), y = (n: number) => ys[n];
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), open = (B: CBlock) => info[B.id].kind === "tier" && B.area > 20000;
  // Districts: the village's middle downtown, the hills' other level blocks shops, the crown's west
  // block the water tower's park, the open hillsides houses, and the foot towns a mix.
  const district: District[] = G.blocks.map((B) => {
    if (cdIn("village", B)) return Math.abs(B.cx) < 50 ? "downtown" : "commercial";
    if (cdIn("crown", B)) return B.cx < 30 ? "park" : "commercial";
    if (cdIn("saddle", B)) return "commercial";
    if (cdIn("hamlet", B)) return B.cz < -200 ? "commercial" : "residential";
    if (cdIn("orchard", B)) return "commercial";
    if (cdIn("terrace", B) || cdIn("meadow", B) || open(B)) return "residential";
    return h(B, 0xd15) < 0.32 ? "commercial" : h(B, 0xd16) < 0.07 && !info[B.id].plateau ? "park" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined);
  // The foot's plateaus with room for a site: the Ryder lot nearest CD_RENTAL, then docks,
  // container yards and big-box stores.
  const sited = G.blocks.filter((B) => info[B.id].plateau && B.inCity && !Object.keys(CD_GRIDS).some((g) => cdIn(g, B)) && B.anchor && G.drivable(B.anchor.face));
  const lot = sited.slice().sort((p, q) => Math.hypot(p.cx - CD_RENTAL[0], p.cz - CD_RENTAL[1]) - Math.hypot(q.cx - CD_RENTAL[0], q.cz - CD_RENTAL[1]))[0];
  if (lot) { sited.splice(sited.indexOf(lot), 1); district[lot.id] = "industrial"; facility[lot.id] = "rentalLot"; } else notes.push("no block for the Ryder lot");
  const pool = sited.sort((p, q) => h(p, 0x51e) - h(q, 0x51e)), take = (n: number, set: (B: CBlock) => void) => { const got = pool.splice(0, n); got.forEach(set); return got.length; };
  const docks = take(CD_DOCKS, (B) => { district[B.id] = "industrial"; facility[B.id] = hdFacility(key, B.kx, B.kz, "industrial", 0, hdIsDock); });
  const yards = take(CD_YARDS, (B) => { district[B.id] = "industrial"; facility[B.id] = hdFacility(key, B.kx, B.kz, "industrial", 0, (id) => !hdIsDock(id) && id !== "rentalLot"); });
  const big = take(CD_BIG, (B) => { district[B.id] = "commercial"; facility[B.id] = "bigBox"; });
  notes.push(`${docks} docks, ${yards} container yards and ${big} big-box stores on the foot's plateaus, ${pool.length} plateaus left`);
  // Groceries, where a tractor-trailer takes its pallets at the kerb: one in the village and the
  // rest in the foot towns.
  // (A village block whose draw has no room at the kerb hands its grocery to the next: below.)
  const grocer = (B: CBlock | undefined) => { if (B) { district[B.id] = "commercial"; facility[B.id] = "grocery"; } };
  const shops = G.blocks.filter((B) => cdIn("village", B)).sort((p, q) => h(p, 0x9e0) - h(q, 0x9e0));
  grocer(shops.shift());
  G.blocks.filter((B) => info[B.id].kind === "tier" && !open(B) && !facility[B.id]).sort((p, q) => h(p, 0x9c0) - h(q, 0x9c0)).slice(0, CD_GROCERIES - 1).forEach(grocer);
  const tries = G.blocks.map(() => 0), kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.bend ? { bend: s.bend } : {}), ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(info[i].kind === "tier" ? { lots: cdLots(G, heights, B, district[i], key) } : {}) };
    });
    return { format: 1, id: CD_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility by its district's draw, at the kerb (siteLayout) on every block not on a
  // plateau: a block whose draw is a site off a plateau draws again, and a commercial one, or a
  // park that has drawn eight times, turns residential.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${siteLayout(P, B.kx, B.kz).kind}`;
      if (!facility[i] && (district[i] === "commercial" || (district[i] === "park" && round > 8))) district[i] = "residential";
      else if (!facility[i]) tries[i]++;
      else { facility[i] = undefined; grocer(shops.shift()); }
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  notes.push(`bends' radii (m): ${D.bends.join("; ")}`);
  return { twin: fileOfTwin(), info, ys, D, plaza: -1, key, F0, notes, open: G.blocks.map(open) };
}

// What stands along the winding roads and on the crown beside what the rules place: lamps on the
// outside of every bend, and the water tower in its park.
function cdDress(P: CityPlan, C: CityContents) {
  const G = P.graph, at = { x: 0, z: 0, h: 0 };
  for (const st of G.streets) {
    if (st.k === 0) continue;
    const f = st.id * 2 + (st.k > 0 ? 0 : 1), n = Math.max(1, Math.round(G.faceLen(f) / CD_LAMP.step)), rows = C.streets.get(st.id) ?? [];
    for (let i = 0; i < n; i++) {
      const a = G.faceLen(f) * (i + 0.5) / n, back = G.facePt(f, a, 0, at), bx = back.x, bz = back.z, q = G.facePt(f, a, 1, at), ux = q.x - bx, uz = q.z - bz;
      const pt = (off: number): HdPt => [bx + ux * (off - st.half), bz + uz * (off - st.half)], p = pt(CD_LAMP.pole), h = pt(CD_LAMP.head), t: HdPt = [Math.floor(p[0] / TILE), Math.floor(p[1] / TILE)];
      rows.push({ k: "lamp", t, x: hdCm(p[0] - t[0] * TILE), z: hdCm(p[1] - t[1] * TILE), hx: hdCm(h[0] - t[0] * TILE), hz: hdCm(h[1] - t[1] * TILE) });
    }
    C.streets.set(st.id, rows);
  }
  const B = G.blocks.find((b) => inPoly(b.poly, CD_TOWER[0], CD_TOWER[1]))!;
  const clear = (C.blocks.get(B.id) ?? []).filter((r) => {
    if (r.k !== "tree" && r.k !== "conifer") return true;
    const o = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: o[0], oz: o[1], rot: o[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0);
    return Math.hypot(x - CD_TOWER[0], z - CD_TOWER[1]) > 9;
  });
  C.blocks.set(B.id, [...clear, { k: "waterTower", at: [CD_TOWER[0], CD_TOWER[1], 0], x: 0, z: 0 }]);
}

// ---- The checks --------------------------------------------------------------------------------
// What is wrong with the drafted file, read back as `P`, and what the report says of it: the gates;
// 1, the junctions' heights, the gates' at 0; 2, every street and winding road within maxRise; 4,
// every site on a plateau; 6, the sloped blocks' lots; 8, every block deliverable on the flat twin
// deliverable on the hill; and with `written`, 9 to 11 and F1 to F9 (tools/hilltown.ts).
function cdCheck(P: CityPlan, T: ReturnType<typeof cdTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], D = T.D, y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  const gateNodes = new Set(G.gates.flatMap((g) => g ? [G.streets[g.street].n0, G.streets[g.street].n1] : []));
  for (const n of G.nodes) {
    if (y(n.id) < 0 || y(n.id) > HILL_PEAK || (!n.joint && n.y !== Math.round(n.y))) problems.push(`node ${n.id}: height ${n.y}`);
    if (gateNodes.has(n.id) && n.y !== 0) problems.push(`node ${n.id}: a gate's junction at ${n.y}`);
    if (n.joint !== D.nodes[n.id].joint) problems.push(`node ${n.id}: a bend and a junction confused`);
  }
  const chains = roadChains(G), inChain = new Set(chains.flat().map((d) => d >> 1));
  let steep = 0, steepAt = "";
  const climb = (name: string, E: number, rise: number) => {
    const cap = maxRise(E, HILL_GRADE);
    if (rise > cap + 1e-9) problems.push(`${name}: rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
  };
  for (const st of G.streets) {
    for (let u = 0.02; u < 1; u += 0.02) { const g = Math.abs(gr.grade(st.id, st.len * u)); if (g > steep) { steep = g; steepAt = D.streets[st.id].name; } }
    if (!inChain.has(st.id)) climb(`street ${st.id} (${D.streets[st.id].name})`, Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), Math.abs(y(st.n1) - y(st.n0)));
  }
  const roads: string[] = [];
  for (const ch of chains) {
    const a = ch[0], b = ch[ch.length - 1], len = ch.reduce((t, d) => t + G.faceLen(d), 0), y0 = y(G.dedgeFrom(a)), y1 = y(G.dedgeTo(b)), name = D.streets[a >> 1].name;
    climb(name, Math.max(0, len - G.faceA0(a) - G.faceEndMouth(b)), Math.abs(y1 - y0));
    const g = Math.max(...ch.map((d) => Math.abs(gr.grade(d >> 1, G.faceLen(d) / 2))));
    roads.push(`${name} ${len.toFixed(0)} m, ${y0} to ${y1} m at ${(g * 100).toFixed(1)}%, ${ch.filter((d) => G.streets[d >> 1].k !== 0).length} bends`);
  }
  facts.push(`Winding roads: ${roads.join("; ")}.`, `Steepest grade ${(steep * 100).toFixed(1)}% (${steepAt}).`);
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    const L = siteLayout(P, B.kx, B.kz), k = `${T.info[i].kind} ${L.kind}`;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
    if (L.kind !== "kerb" && !isPlateau(G, B, y)) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}.`);
  if (!G.blocks.some((B) => facilityAt(P, B.kx, B.kz) === "rentalLot")) problems.push("no Ryder lot");
  let lots = 0, tiers = 0;
  const bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const own = P.fileLots(B.id) ?? [];
    if (written && hdSloped(G, gr, B) && !gr.sloped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and the height field does not answer it`);
    if (T.info[i].kind !== "tier") { if (own.length) problems.push(`block ${B.kx},${B.kz}: hand-shaped lots off the slopes`); return; }
    tiers++; lots += own.length;
    if (!own.length) bare.push(`${B.kx},${B.kz}`);
    for (const l of own) if (!gr.levelFace(lotFace(l))) problems.push(`block ${B.kx},${B.kz}: a lot on a face that climbs`);
  });
  facts.push(`Sloped blocks ${tiers}, with ${lots} lots; ${bare.length} without (${bare.join(" ") || "none"}).`);
  const k = ([x, z]: [number, number]) => `${x},${z}`, Dh = deliverableBlocks(P), flat = deliverableBlocks(P, FLAT), keys = new Set(Dh.keys.map(k));
  for (const b of flat.keys) if (!keys.has(k(b))) problems.push(`block ${k(b)}: not deliverable on the hill for every truck class`);
  const high = G.blocks.filter((B) => keys.has(`${B.kx},${B.kz}`) && Object.keys(CD_GRIDS).some((g) => cdIn(g, B))).length;
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${high} of them on the hills, ${Dh.tractor.length} to a tractor-trailer.`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.length) problems.push("no big-box store or grocery a tractor-trailer can serve");
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, CD_FLAT, cdBank)); hdHouseChecks(P, problems, facts, (b) => T.open[b]); hdReadBack(P, written, problems); }
  return { problems, facts };
}

// The plan's outline as an SVG: every street by its centre line, coloured by its height.
function cdSvg(T: ReturnType<typeof cdTown>): string {
  const D = T.D, col = (y: number) => `hsl(${Math.round(210 - y * 3)},75%,45%)`;
  const paths = D.streets.map((s) => {
    const a = D.nodes[s.a], b = D.nodes[s.b], y = (T.ys[s.a] + T.ys[s.b]) / 2, r = s.bend ? Math.abs(1 / arcOf(a.x, a.z, b.x, b.z, s.bend).k) : 0;
    const big = s.bend && arcOf(a.x, a.z, b.x, b.z, s.bend).len * Math.abs(1 / r) > Math.PI ? 1 : 0;
    return `<path d="M${a.x} ${a.z} ${s.bend ? `A${r} ${r} 0 ${big} ${s.bend > 0 ? 1 : 0} ${b.x} ${b.z}` : `L${b.x} ${b.z}`}" stroke="${col(y)}" stroke-width="12" fill="none"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-780 -780 1580 1580" width="1400" height="1400"><rect x="-780" y="-780" width="1580" height="1580" fill="#f4f2ea"/>${paths.join("")}</svg>`;
}

// Run as a tool: make cedardraft [WRITE=1] [ARGS=--check].
if (/cedardraft\.mjs$/.test(cdProc.argv[1] ?? "")) {
  let T: ReturnType<typeof cdTown> | null = null;
  const town = () => (T ??= cdTown());
  cdProc.getBuiltinModule("node:fs").writeFileSync("build/cedardraft/plan.svg", cdSvg(town()));
  runHillTool({
    id: CD_ID, style: STYLES.mainstreet, tool: "cedardraft", base: "cedar-junction",
    header: [`// Cedar Junction, a main-street hill town (docs/long-day-cities.md). Written by tools/cedardraft.ts from its spec, which`, `// overwrites it (make cedardraft WRITE=1): change the spec there.`],
    draft: town,
    houses: (B) => (town().open[B.id] ? CD_HOUSES : null),
    holds: CD_FLAT,
    cliff: cdBank,
    dress: cdDress,
    check: (P, written) => cdCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return `${town().F0.name} (${CD_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/cedardraft.ts: ${G.nodes.filter((n) => !n.joint).length} junctions, ${G.nodes.filter((n) => n.joint).length} joints, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
