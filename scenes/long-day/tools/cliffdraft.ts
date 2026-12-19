// This tool draws Seacliff, the coastal hill town on sea cliffs, from its spec below, and writes its city
// file and its contents (docs/long-day-cities.md, "Hill towns"). The town climbs from level land in the north
// and the south to a headland at 62 m, and from a low valley in its middle to the headland in the west and a
// hill at 50 m in the east. Its shore road runs along the west edge, level at its two ends and winding up over
// the headland between them, with the sea cliffs below it (src/seacliff.ts). Docks stand at both feet of
// the hill, so the truck's loads go over it.
//
// The streets are a grid of columns (SC_COLS) and rows (SC_ROWS), each with a contour, and a junction stands at
// the lower of its two contours' heights (SC_STEP). The shore road's two corniches are winding roads
// (tools/hillroads.ts). The 10 gates keep their ids, outer ends and directions.
//
// Run it with make cliffdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/cliffdraft/cliffdraft-coastal-seacliff.txt (tools/hilltown.ts runHillTool), and the plan's
// outline to build/cliffdraft/plan.svg.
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
import type { Recipe } from "../src/contents.ts";
import type { CityContents } from "./cityfiles.ts";
import { hrCheck, hrCross, hrLamps, hrLots, hrRoad, hrSvg } from "./hillroads.ts";
import type { HrDraft, HrRole, HrStreet } from "./hillroads.ts";
import { doorsOf } from "./doorprobe.ts";
import { HD_RIM, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

const SC_ID = "coastal-seacliff";
const scProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// SC_STEP holds the contours' heights, from the foot to the headland's top (m).
const SC_STEP = [0, 17, 34, 50, 62], SC_TOP = SC_STEP[4];
// SC_ROWS holds the rows, north to south: each one's z and its contour.
const SC_ROWS: { z: number; name: string; c: number }[] = [
  { z: -621, name: "Samphire St", c: 0 },
  { z: -531, name: "Cormorant St", c: 0 },
  { z: -411, name: "Thrift St", c: 1 },
  { z: -291, name: "Fennel St", c: 2 },
  { z: -171, name: "Rosemary St", c: 3 },
  { z: -51, name: "Lantern St", c: 4 },
  { z: 57, name: "Beacon St", c: 4 },
  { z: 165, name: "Olive St", c: 3 },
  { z: 273, name: "Almond St", c: 2 },
  { z: 381, name: "Fig St", c: 1 },
  { z: 489, name: "Net St", c: 0 },
  { z: 569, name: "Anchor St", c: 0 },
  { z: 649, name: "Chandler St", c: 0 },
];
// SC_COLS holds the columns, west to east: each one's x, its contour, and its x on the north and south rims
// where it bends to a gate there.
const SC_COLS: { x: number; name: string; c: number; n?: number; s?: number }[] = [
  { x: -430, name: "Gull Ave", c: 4, s: -411 },
  { x: -325, name: "Market Ave", c: 4 },
  { x: -214, name: "Juniper Ave", c: 3, n: -171, s: -231 },
  { x: -115, name: "Cistern Ave", c: 2, n: -75 },
  { x: -10, name: "Valley Ave", c: 1 },
  { x: 95, name: "Orchard Ave", c: 1, n: 129 },
  { x: 200, name: "Windmill Ave", c: 2, n: 220 },
  { x: 305, name: "Chapel Ave", c: 3 },
  { x: 410, name: "Belfry Ave", c: 2 },
  { x: 515, name: "Quarry Ave", c: 1, s: 489 },
  { x: 620, name: "Kiln Ave", c: 0 },
];
// Two short columns split the widest blocks at the hill's feet: Customs Ave on gate g4's line, and Cooper Ave.
const SC_CUSTOMS = -531, SC_COOPER = -520;
// The south end of the shore road, at gate g7.
const SC_SOUTH_END = -591;
// The shore road's middle stands SC_OFF m in from the shore line, nearer at the rows in SC_OFFS, where the
// line bulges between two junctions: CityPlan.shore takes a pavement's back within 10 m of the line for the
// shore, and the cliff is drawn along that alone.
const SC_OFF = 12, SC_OFFS: Record<number, number> = { "-621": 10, "57": 8, "165": 10 };
// The corniches, each a winding road from the row at z0 to the row at z1, by a bend at each [z, radius].
const SC_CORNICHES: { name: string; z0: number; z1: number; by: [number, number][] }[] = [
  { name: "North Corniche", z0: -531, z1: -51, by: [[-411, 70], [-321, 90], [-171, 120]] },
  { name: "South Corniche", z0: 57, z1: 489, by: [[165, 110], [285, 90], [399, 110]] },
];
const SC_HEAD_ROAD = "Lighthouse Rd";
// The sea cliffs: the shore from the foot of one corniche to the foot of the other (tools/hilltown.ts HdBluff).
const scBluff = (x: number, z: number) => x < -400 && z > SC_CORNICHES[0].z0 && z < SC_CORNICHES[1].z1;
// The cable line runs the whole length of Market Ave. A cable car turns round on the last street at each
// end, which is level.
const SC_CABLE = -325;
// Houses on the slopes between the rows of lots stand within `near` m of a pavement, further on the open
// hillsides behind the corniches, `gap` m apart.
const SC_HOUSES = { near: 40, shore: 70, shoreX: -400, gap: 2.5 };
// The lamps on the corniches' bends stand behind the pavement's back on the hill's side.
const SC_LAMP = 7.6;
// Homes take deliveries only on blocks that reach SC_HOMES m, so their loads go up the hill.
const SC_HOMES = 50, SC_HOME: FacilityId[] = ["residence", "apartment"];
// The parks, level blocks with a pavilion on each street: the headland's and the valley's.
const SC_PARKS: [number, number, FacilityId][] = [[-530, 3, "weddingVenue"], [43, 3, "countyFair"]];
// The shopping streets: the columns and rows whose blocks on both sides hold shops.
const SC_SHOPS = { cols: [-10, SC_CABLE], z0: -411, z1: 489, rows: [489, 57], x1: 200 };
// The freight stands on the level blocks at the hill's two feet, taken from the west.
const SC_NORTH: FacilityId[] = ["coldStorage", "dc", "bottling", "furnitureWh"];
const SC_SOUTH: FacilityId[] = ["rentalLot", "foodServiceWh", "dc", "coldStorage", "lumberYard", "parcelHub", "applianceWh", "furnitureWh"];
// The groceries a tractor-trailer takes its pallets to, on the slopes.
const SC_GROCERS: HdPt[] = [[-378, 111], [-270, -111], [42, 111], [252, 219], [-378, -231], [462, -231]];
// A block holds at most `shops` shops and `carParks` car parks, the rest of it a planted court: full of both, the
// wide blocks were the dearest chunks in the town (test/chunkcost.ts).
const SC_COURT = { shops: 16, carParks: 6 };

// ---- Drawing the plan ------------------------------------------------------------------------
function scLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrStreet[] = [], at = new Map<string, number>(), bends: string[] = [], notes: string[] = [];
  const E = HD_RIM.x1, N = HD_RIM.z0, S = HD_RIM.z1, sea = new CityOutline(F0.sea!), shoreX = (z: number) => Math.round(HD_RIM.x0 + sea.shore(z) + (SC_OFFS[z] ?? SC_OFF));
  const node = (x: number, z: number, y: number) => { const k = `${x},${z}`, i = at.get(k); if (i !== undefined) { if (nodes[i].y !== y) throw new Error(`junction at ${k}: ${nodes[i].y} and ${y}`); return i; } nodes.push({ x, z, y, joint: false }); at.set(k, nodes.length - 1); return nodes.length - 1; };
  const street = (a: number, b: number, name: string, role: HrRole = nodes[a].y === nodes[b].y ? "level" : "climb") => streets.push({ a, b, role, name, bend: 0 }) - 1;
  const line = (pts: [number, number, number][], name: string) => { const ns = pts.map((p) => node(...p)); for (let i = 0; i + 1 < ns.length; i++) street(ns[i], ns[i + 1], name); };
  const y = (c: number, r: number) => SC_STEP[Math.min(c, r)], onShore = (z: number) => z <= -531 || (z >= -51 && z <= 57) || z >= 489;
  const g4 = SC_CUSTOMS, g7 = SC_SOUTH_END;
  // Rows.
  for (const r of SC_ROWS) {
    const pts: [number, number, number][] = SC_COLS.map((c) => [c.x, r.z, y(c.c, r.c)]);
    if (onShore(r.z)) pts.unshift([shoreX(r.z), r.z, SC_STEP[r.c]]);
    if (r.z <= -531) pts.splice(1, 0, [g4, r.z, 0]);
    if (r.z >= 489) pts.splice(1, 0, [SC_COOPER, r.z, 0]);
    pts.push([E, r.z, 0]);
    line(pts, r.name);
  }
  // Columns.
  for (const c of SC_COLS) line([[c.n ?? c.x, N, 0], ...SC_ROWS.map((r): [number, number, number] => [c.x, r.z, y(c.c, r.c)]), [c.s ?? c.x, S, 0]], c.name);
  line([[g4, N, 0], [g4, -621, 0], [g4, -531, 0]], "Customs Ave");
  line([...[489, 569, 649].map((z): [number, number, number] => [SC_COOPER, z, 0]), [SC_COOPER, S, 0]], "Cooper Ave");
  line([[shoreX(N), N, 0], [g4, N, 0], ...SC_COLS.map((c): [number, number, number] => [c.n ?? c.x, N, 0]), [E, N, 0]], "North Road");
  line([[g7, S, 0], [SC_COOPER, S, 0], ...SC_COLS.map((c): [number, number, number] => [c.s ?? c.x, S, 0]), [E, S, 0]], "South Road");
  line([[E, N, 0], ...SC_ROWS.map((r): [number, number, number] => [E, r.z, 0]), [E, S, 0]], "East Road");
  // The shore road: level at its two ends and over the headland, with a corniche between.
  line([N, -621, -531].map((z) => [shoreX(z), z, 0]), "North Strand");
  line([-51, 57].map((z) => [shoreX(z), z, SC_TOP]), SC_HEAD_ROAD);
  line([...[489, 569, 649].map((z): [number, number, number] => [shoreX(z), z, 0]), [g7, S, 0]], "Harbour Strand");
  for (const R of SC_CORNICHES) hrRoad({ nodes, streets, bends, notes }, at.get(`${shoreX(R.z0)},${R.z0}`)!, at.get(`${shoreX(R.z1)},${R.z1}`)!, R.name, R.by.map(([z, r]) => [shoreX(z), z, r]));
  const gates: CityFileGate[] = [], outerOf: number[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`gate ${i} is closed`);
    const ix = g.dir === 0 ? E : g.x, iz = g.dir === 1 ? N : g.dir === 3 ? S : g.z;
    if (!at.has(`${ix},${iz}`)) throw new Error(`gate ${g.id}: no junction at ${ix}, ${iz}`);
    const inner = node(ix, iz, 0), outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: street(inner, outer, F0.streets.find((s) => s.id === g.street)?.name ?? "", "gate"), out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends, notes };
}
// Whether street s lies on the cable line.
const scCable = (D: HrDraft, s: HrStreet) => s.role !== "gate" && D.nodes[s.a].x === SC_CABLE && D.nodes[s.b].x === SC_CABLE;

// ---- The twin --------------------------------------------------------------------------------
// scTown gives the town drawn flat, as a format-1 city file with its districts, facilities and lots, with
// the blocks' places and the nodes' heights beside it.
function scTown() {
  const F0 = fileOf(cityById(SC_ID)!), key = F0.key, D = scLayout(F0), notes = D.notes, G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) { const a = D.nodes[s.a], b = D.nodes[s.b]; G.addStreet(s.a, s.b, { ...(s.bend ? arcOf(a.x, a.z, b.x, b.z, s.bend) : {}), inCity: s.role !== "gate" }); }
  G.finish();
  D.nodes.forEach((n, i) => { if (n.joint !== G.nodes[i].joint) notes.push(`node ${i} at ${n.x}, ${n.z}: joint mismatch`); });
  const heights = new HillGround(G, { heights: D.nodes.map((n) => (n.joint ? 0 : n.y)) });
  const ys = D.nodes.map((n, i) => (n.joint ? hdCm(heights.node(i)) : n.y)), y = (n: number) => ys[n];
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, y) }));
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), find = (x: number, z: number) => G.blocks.find((B) => inPoly(B.poly, x, z))!;
  const top = (B: CBlock) => Math.max(...B.faces.map((f) => Math.max(y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1))));
  const parks = new Map(SC_PARKS.map(([x, z, id]) => [find(x, z).id, id]));
  const along = (B: CBlock) => B.faces.some((f) => { const st = G.streets[f >> 1], a = G.nodes[st.n0], c = G.nodes[st.n1]; return (SC_SHOPS.cols.some((x) => a.x === x && c.x === x) && a.z > SC_SHOPS.z0 && a.z < SC_SHOPS.z1) || (SC_SHOPS.rows.some((z) => a.z === z && c.z === z) && a.x < SC_SHOPS.x1); });
  const district: District[] = G.blocks.map((B) => (parks.has(B.id) ? "park" : along(B) ? "commercial" : B.cz > 489 || B.cz < -531 ? (h(B, 0xd15) < 0.5 ? "commercial" : "residential") : "residential"));
  const facility: (FacilityId | undefined)[] = G.blocks.map((B) => parks.get(B.id));
  const sited = G.blocks.filter((B) => info[B.id].plateau && B.inCity && !parks.has(B.id) && B.anchor && G.drivable(B.anchor.face)).sort((p, q) => p.cx - q.cx);
  const set = (B: CBlock | undefined, id: FacilityId) => { if (!B) { notes.push(`no block for the ${id}`); return; } district[B.id] = "industrial"; facility[B.id] = id; };
  const north = sited.filter((B) => B.cz < 0), south = sited.filter((B) => B.cz > 0);
  notes.push(`${north.length} plateaus on the north foot, ${south.length} on the south (${[...north, ...south].map((B) => `${B.cx | 0},${B.cz | 0}`).join(" ")})`);
  SC_NORTH.forEach((id) => set(north.shift(), id)); SC_SOUTH.forEach((id) => set(south.shift(), id));
  const grocer = (B: CBlock | undefined) => { if (B) { district[B.id] = "commercial"; facility[B.id] = "grocery"; } };
  const slopes = G.blocks.filter((B) => info[B.id].kind === "tier" && !facility[B.id]).sort((p, q) => h(p, 0x9c0) - h(q, 0x9c0));
  for (const [x, z] of SC_GROCERS) grocer(find(x, z));
  const lotsOf = (B: CBlock): CityFileLot[] => {
    if (parks.has(B.id)) return B.faces.filter((f) => G.streets[f >> 1].k === 0).map((f) => { const m = (G.faceA0(f) + G.faceA1(f)) / 2; return { street: f >> 1, side: (f & 1) === 0 ? "r" as const : "l" as const, a0: hdCm(m - 4), a1: hdCm(m + 4), depth: 6.5 }; });
    const ls = hrLots(G, heights, B, district[B.id], key), at = (l: CityFileLot) => y(G.streets[l.street].n0), hi = Math.max(...ls.map(at));
    return hi >= 50 ? ls.map((l) => (at(l) < hi ? { ...l, back: true as const } : l)) : ls;
  };
  const tries = G.blocks.map(() => 0), kerbOk = (B: CBlock) => (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot" && (top(B) >= SC_HOMES || !SC_HOME.includes(id));
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.bend ? { bend: s.bend } : {}), ...(s.name ? { name: s.name } : {}), ...(scCable(D, s) ? { tags: ["cable" as const] } : s.role === "road" || s.name === SC_HEAD_ROAD ? { tags: ["scenic" as const] } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], kerbOk(B)), ...(info[i].kind === "tier" || parks.has(i) ? { lots: lotsOf(B) } : {}) };
    });
    return { format: 1, id: SC_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: F0.sea, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed += ` ${B.cx | 0},${B.cz | 0} ${district[i]} ${facilityAt(P, B.kx, B.kz)}`;
      if (facility[i]) { facility[i] = undefined; grocer(slopes.shift()); } else if (district[i] !== "residential" && round > 8) district[i] = "residential"; else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle:${changed}`);
  }
  notes.push(`bends' radii (m): ${D.bends.join("; ")}`);
  return { twin: fileOfTwin(), info, ys, D, G, plaza: -1, key, F0, notes };
}

// scCourts opens a planted court in each block with more than SC_COURT's shops or car parks. The shops on a
// shopping avenue (SC_SHOPS) stay, or on the street with the most, and on each other street the ones nearest its front door; of the car parks, those nearest the block's middle. A lawn
// with trees lies in the place of each one taken away.
function scCourts(P: CityPlan, C: CityContents) {
  for (const B of P.graph.blocks) {
    const rows = C.blocks.get(B.id) ?? [], shops = rows.filter((r) => r.k === "lotBuilding" && r.use === "shop"), parks = rows.filter((r) => r.k === "carPark");
    if (shops.length <= SC_COURT.shops && parks.length <= SC_COURT.carParks) continue;
    const doors = doorsOf(P, B.kx, B.kz), mid = (r: Recipe) => { const q = r.rect as number[]; return (q[0] + q[2]) / 2; };
    const on = (f: number) => shops.filter((r) => r.side === f).length, side = [0, 1, 2, 3].sort((p, q) => on(q) - on(p)), avenue = (f: number) => shops.some((r) => r.side === f && Math.abs(Math.sin(r.at![2])) > 0.9 && SC_SHOPS.cols.some((x) => Math.abs(r.at![0] - x) < 12));
    const row = side.find(avenue) ?? side[0], front = (r: Recipe) => r.side === row;
    // (Each shop's rank on its street, nearest the door first; every street keeps its nearest before any its next.)
    const rank = (r: Recipe) => (front(r) ? -1 : shops.filter((o) => o.side === r.side && Math.abs(mid(o) - (doors[r.side as number]?.a ?? 0)) < Math.abs(mid(r) - (doors[r.side as number]?.a ?? 0))).length);
    const cut = new Set([...shops.slice().sort((p, q) => rank(p) - rank(q)).slice(SC_COURT.shops), ...parks.sort((p, q) => Math.hypot(p.at![0] - B.cx, p.at![1] - B.cz) - Math.hypot(q.at![0] - B.cx, q.at![1] - B.cz)).slice(SC_COURT.carParks)]);
    const lawns = [...cut].flatMap((r, i): Recipe[] => {
      const q = r.k === "carPark" ? [-(r.w as number) / 2, -(r.d as number) / 2, (r.w as number) / 2, (r.d as number) / 2] : r.rect as number[], [x0, z0, x1, z1] = [q[0] + 0.5, q[1] + 1, q[2] - 0.5, q[3] - 1], h = (k: number) => hash2(B.id, i, k, 0x3c0);
      const trees = [0.28, 0.75].map((u, k): Recipe => ({ k: "tree", at: r.at!, x: hdCm(x0 + (x1 - x0) * u), z: hdCm(z0 + (z1 - z0) * (0.3 + 0.4 * h(k))), h: hdCm(4 + 2 * h(k + 2)), r: hdCm(1.4 + 0.5 * h(k + 4)), kind: 0, g: Math.floor(h(k + 6) * 4) }));
      return [{ k: "ground", at: r.at!, pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [hdCm(x), hdCm(z)]), top: 0.2, c: "grass" }, ...trees];
    });
    C.blocks.set(B.id, [...rows.filter((r) => !cut.has(r)), ...lawns]);
  }
}

// ---- The checks --------------------------------------------------------------------------------
// scCheck finds what is wrong with the drafted file, read back as `P`: the checks every town with a winding road has
// (tools/hillroads.ts hrCheck), the town's own below, and with `written`, 9 to 11 and F1 to F9 (tools/hilltown.ts).
function scCheck(P: CityPlan, T: ReturnType<typeof scTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written), hill = new Set(Dh.keys.map(String)), place = (B: CBlock) => `${B.cx.toFixed(0)},${B.cz.toFixed(0)}`;
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${Dh.tractor.length} to a tractor-trailer; not delivered to: ${G.blocks.filter((B) => !hill.has(`${B.kx},${B.kz}`)).map(place).join(" ") || "none"}.`);
  // Every block has a level face.
  for (const B of G.blocks) if (B.inCity && !B.faces.some((f) => P.ground.levelFace(f))) problems.push(`block at ${place(B)}: no level face`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${place(G.block(x, z)!)} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  // Where the sites off the kerb stand, for dressing them.
  facts.push(`Sites: ${G.blocks.filter((B) => B.inCity && siteLayout(P, B.kx, B.kz).kind !== "kerb").map((B) => `${place(B)} (${facilityAt(P, B.kx, B.kz)}, ${siteLayout(P, B.kx, B.kz).kind})`).join(" ")}.`);
  // The cable line, from the streets the file tags: straight streets end to end, the last at each end level.
  const run = G.streets.filter((st) => st.tags.cable), ends = (st: typeof run[number]) => [G.nodes[st.n0].z, G.nodes[st.n1].z].sort((p, q) => p - q);
  run.sort((p, q) => ends(p)[0] - ends(q)[0]);
  if (run.length < 2) problems.push(`the cable line has ${run.length} streets, under 2`);
  else {
    for (const st of run) if (st.k !== 0 || G.nodes[st.n0].x !== SC_CABLE || G.nodes[st.n1].x !== SC_CABLE) problems.push(`street ${st.id} (${st.name}): a cable street off the line`);
    for (let i = 1; i < run.length; i++) if (ends(run[i])[0] !== ends(run[i - 1])[1]) problems.push(`the cable line is broken at z ${ends(run[i])[0]}`);
    for (const st of [run[0], run[run.length - 1]]) if (P.ground.node(st.n0) !== P.ground.node(st.n1)) problems.push(`the cable line ends on a street that climbs (${st.id})`);
    facts.push(`Cable line: x ${SC_CABLE}, z ${ends(run[0])[0]} to ${ends(run[run.length - 1])[1]} (${run.length} streets).`);
  }
  for (const B of written ? G.blocks : []) {
    const rows = P.contents?.blocks.get(B.id) ?? [], shops = rows.filter((r) => r.k === "lotBuilding" && r.use === "shop").length, parks = rows.filter((r) => r.k === "carPark").length;
    if (shops > SC_COURT.shops || parks > SC_COURT.carParks) problems.push(`block at ${place(B)}: ${shops} shops and ${parks} car parks, over the most a block holds`);
  }
  // The shore has no gap along the cliffs, since the cliff is drawn along it and a gap there is a hole.
  const S = P.shore, inBluff = (e: typeof S[number]) => scBluff((e.ax + e.bx) / 2, (e.az + e.bz) / 2);
  let z0 = Infinity, z1 = -Infinity;
  S.forEach((e, i) => {
    if (!inBluff(e)) return;
    const p = S[(i + S.length - 1) % S.length], n = S[(i + 1) % S.length];
    if (Math.hypot(p.bx - e.ax, p.bz - e.az) > 0.01 || Math.hypot(n.ax - e.bx, n.az - e.bz) > 0.01) problems.push(`the shore has a gap along the cliffs beside ${e.ax.toFixed(0)}, ${e.az.toFixed(0)}`);
    z0 = Math.min(z0, e.az, e.bz); z1 = Math.max(z1, e.az, e.bz);
  });
  if (z0 > SC_CORNICHES[0].z0 + 12 || z1 < SC_CORNICHES[1].z1 - 12) problems.push(`the shore covers the cliffs only from z ${z0.toFixed(0)} to ${z1.toFixed(0)}`);
  facts.push(`The shore has ${S.length} stretches, ${S.filter(inBluff).length} of them along the cliffs, from z ${z0.toFixed(0)} to ${z1.toFixed(0)}.`);
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [], undefined, undefined, scBluff)); hdHouseChecks(P, problems, facts, (b) => T.info[b].kind === "tier"); hdReadBack(P, written, problems); }
  return { problems, facts };
}

// Run as a tool: make cliffdraft [WRITE=1] [ARGS=--check].
if (/cliffdraft\.mjs$/.test(scProc.argv[1] ?? "")) {
  const town = scTown();
  scProc.getBuiltinModule("node:fs").writeFileSync("build/cliffdraft/plan.svg", hrSvg(town));
  runHillTool({
    id: SC_ID, style: STYLES.coastal, tool: "cliffdraft", base: "seacliff",
    header: [`// Seacliff, a coastal hill town on sea cliffs (docs/long-day-cities.md). Written by tools/cliffdraft.ts from its`, `// spec, which overwrites it (make cliffdraft WRITE=1): change the spec there.`],
    draft: () => town,
    houses: (B) => (town.info[B.id].kind === "tier" ? { near: B.cx < SC_HOUSES.shoreX ? SC_HOUSES.shore : SC_HOUSES.near, gap: SC_HOUSES.gap } : null),
    bluff: scBluff,
    dress: (P: CityPlan, C: CityContents) => { hrLamps(P, C, SC_LAMP); scCourts(P, C); },
    check: (P, written) => scCheck(P, town, written),
    summary: (P, check) => { const G = P.graph; return `${town.F0.name} (${SC_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/cliffdraft.ts: ${G.nodes.filter((n) => !n.joint).length} junctions, ${G.nodes.filter((n) => n.joint).length} joints, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
