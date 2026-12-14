// Draws Dry Gulch, the desert hill town, from its spec below, and writes its city file and its
// contents (docs/long-day-cities.md, "Hill towns"). A mesa stands east of the town's middle, its
// top a level grid at 70 m and its sides a rock face falling to a ring street round its foot. One
// road, the Mesa Road, climbs to the top on a ledge cut along the west and north faces. Round the
// mesa the foot is a grid of level rows at heights from 0 to 18 m, with climbing streets between
// them, and the town's edge falls to 0 only at its gates and along its north and south rims.
//
// The spec is a grid of rows (streets running east and west, each level along its length but for
// a gate row's end at the rim) and columns (streets running north and south, climbing from row to
// row). The 13 gates keep their ids, outer ends and directions.
//
// Run it with make gulchdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/gulchdraft/gulchdraft-desert-dry-gulch.txt (tools/hilltown.ts runHillTool).
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { CLIFF_STEEP, FIELD_STEEP, HillGround, maxRise } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { cityProblems } from "./cityfiles.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { FLAT } from "../src/ground.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
import { HD_RIM, HD_ROW, HILL_GRADE, HILL_PEAK, HdLayout, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, hdTierLots, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdHold, HdPt, HdRole, HdSeg } from "./hilltown.ts";

const DG_ID = "desert-dry-gulch";
const dgProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// The mesa: its top's columns and rows (a level grid at `y`), and the ring round its foot, two rows
// (north and south) and two columns (west and east) of the town's grid.
const MESA = { y: 70, cols: [69, 180, 290, 400, 510], rows: [-450, -345, -240, -150], ringW: -54.17, ringE: 606.12, ringN: -540, ringS: -51 };
// The rows, by z, and each one's height. The full rows run from rim to rim, outside the ring from
// north to south; the west rows run from the west rim to the ring and the east rows from the ring to
// the east rim. A row's end at the rim stands at its height, at 0 where it is a gate, or at
// `rimEnd` where the rim needs it lower.
const DG_ROWS: { z: number; y: number; side: "full" | "west" | "east"; rimW?: number; rimE?: number }[] = [
  { z: -711, y: 0, side: "full" }, { z: -620, y: 8, side: "full" }, { z: MESA.ringN, y: 14, side: "full" },
  { z: -420, y: 18, side: "west" }, { z: -291, y: 10, side: "west" }, { z: -171, y: 16, side: "west" },
  { z: -444, y: 12, side: "east" }, { z: -347.86, y: 12, side: "east" }, { z: -231, y: 16, side: "east" }, { z: -114.29, y: 10, side: "east" },
  { z: MESA.ringS, y: 11, side: "full", rimE: 6 }, { z: 70, y: 17, side: "full" }, { z: 190, y: 10, side: "full" }, { z: 310, y: 10, side: "full" },
  { z: 431.12, y: 10, side: "full", rimE: 4 }, { z: 550, y: 0, side: "full" }, { z: 640, y: 0, side: "full" }, { z: 729, y: 0, side: "full" },
];
// The columns: west of the ring (rim to rim), north of the mesa (the north rim to the ring) and
// south of it (the ring to the south rim). The ring's own columns run rim to rim on the west and
// from the ring's north row to the south rim on the east.
const DG_COLS = { west: [-622, -532.84, -411, -290, -170], north: [69, 180, 290, 400, 510], south: [69, 180, 280, 370.66, 490] };
// Gates whose line meets no column or row at the rim run in to the street they meet, at that
// street's height there: the north gate at 608.34 to the row at -620, and the east gate at 489 to
// the ring's east column, which it meets at 5 m.
const DG_GATE_ROWS: Record<string, { to: HdPt; y: number }> = { "608.34,-711": { to: [608.34, -620], y: 8 }, "729,489": { to: [MESA.ringE, 489], y: 5 } };
// The Mesa Road: from the ring's west column up the west face, round the north-west corner and
// along the north face to the top's second column. Each point is a junction at its height.
const DG_RAMP: [number, number, number][] = [[MESA.ringW, -171, 16], [-30, -215, 17], [5, -490, 62], [180, -490, 69], [180, MESA.rows[0], MESA.y]];
// The rock face: the mesa's top held level out past its edge streets on the north (east of the
// Mesa Road), east and south faces, falling from there 1 m for every DG_FALL m down to the foot
// (HdHold), with the field let climb up to CLIFF_STEEP everywhere between the ring and the top.
const DG_FALL = 1 / 2.4, DG_LEDGE = 25, DG_ROAD_CLEAR = 240;
// The Ryder lot and the docks stand on the south foot's plateau at 0; downtown is the mesa's top.
const DG_RENTAL: HdPt = [-300, 690], DG_DOCKS = 6, DG_YARDS = 2, DG_BIG = 3;
const DG_CRAG_PASS = Infinity;   // (the rock face takes rocks and no trees: hdFieldTrees)
const DG_NAMES = {
  rows: { "-711": "North Road", "-620": "Mesquite St", "-540": "Mesa Drive North", "-420": "Adobe St", "-291": "Coyote Rd", "-171": "Sage St", "-444": "Yucca St", "-347.86": "Butte Rd", "-231": "Ocotillo St", "-114.29": "Arroyo Rd", "-51": "Mesa Drive South", "70": "Ridge St", "190": "Cactus St", "310": "Main St", "431.12": "Rattlesnake Rd", "550": "Depot St", "640": "Rail St", "729": "South Road" } as Record<string, string>,
  top: ["Rimrock Ave", "First St", "Second St", "Third St"], topCols: ["Kiva Ln", "Pueblo St", "Plaza St", "Turquoise St", "Eagle Ln"],
  cols: { "-711": "West Road", "729": "East Road", "-54.17": "Mesa Drive West", "606.12": "Mesa Drive East" } as Record<string, string>,
  ramp: "Mesa Road",
};

// The mesa's top as the field holds it: the top's grid out DG_LEDGE m past its edge streets, but on
// the north west of DG_ROAD_CLEAR, where the Mesa Road climbs the face. (Inside the top every block
// is level, so only the ledge itself is held.)
const dgHold = (): HdHold => {
  const [x0, x1] = [MESA.cols[0], MESA.cols[MESA.cols.length - 1]], [z0, z1] = [MESA.rows[0], MESA.rows[MESA.rows.length - 1]], e = DG_LEDGE;
  return { poly: [[x0, z0], [DG_ROAD_CLEAR, z0], [DG_ROAD_CLEAR, z0 - e], [x1 + e, z0 - e], [x1 + e, z1 + e], [x0, z1 + e]], y: MESA.y, fall: DG_FALL, foot: 0 };
};
// Inside the ring and outside the top: the rock face's zone, as steep as CLIFF_STEEP.
const dgCliff = (x: number, z: number) => {
  const inRing = x > MESA.ringW && x < MESA.ringE && z > MESA.ringN && z < MESA.ringS;
  const onTop = x >= MESA.cols[0] && x <= MESA.cols[MESA.cols.length - 1] && z >= MESA.rows[0] && z <= MESA.rows[MESA.rows.length - 1];
  return inRing && !onTop ? CLIFF_STEEP : FIELD_STEEP;
};
// The block that holds the rock face: inside the ring, off the top.
const DG_FACE_AT: HdPt = [MESA.ringE - 30, -300];

// ---- Drawing the plan ------------------------------------------------------------------------
interface DgDraft { L: HdLayout; streets: HdSeg[]; gates: CityFileGate[]; outerOf: number[] }
function dgLayout(F0: CityFile): DgDraft {
  const L = new HdLayout(), W = HD_RIM.x0, E = HD_RIM.x1, N = HD_RIM.z0, S = HD_RIM.z1;
  const gateAt = new Set(F0.gates.map((g) => g && (g.dir === 0 ? `${E},${g.z}` : g.dir === 2 ? `${W},${g.z}` : g.dir === 1 ? `${g.x},${N}` : `${g.x},${S}`)));
  // (A chain of points at their heights, each pair a segment of `role` where it is level, else a
  // connector.)
  const chain = (pts: [number, number, number][], role: HdRole, name: string) => {
    const ns = pts.map(([x, z, y]) => L.node([x, z], y));
    for (let i = 0; i + 1 < ns.length; i++) L.seg(ns[i], ns[i + 1], L.nodes[ns[i]].y === L.nodes[ns[i + 1]].y ? role : "connector", name);
  };
  const rowY = new Map(DG_ROWS.map((r) => [r.z, r.y]));
  // (A row's end at the west or east rim: 0 at a gate, else its rimW or rimE, else its height.)
  const rimEnd = (r: typeof DG_ROWS[number], x: number) => gateAt.has(`${x},${r.z}`) ? 0 : (x === W ? r.rimW : r.rimE) ?? r.y;
  const westXs = [W, ...DG_COLS.west, MESA.ringW], eastXs = [MESA.ringE, E];
  // The rows.
  for (const r of DG_ROWS) {
    const name = DG_NAMES.rows[String(r.z)] ?? "";
    if (r.z === N || r.z === S) {
      const mid = r.z === N ? [...DG_COLS.north, 608.34] : [...DG_COLS.south, MESA.ringE];
      chain([...westXs, ...mid, E].sort((a, b) => a - b).map((x) => [x, r.z, 0] as [number, number, number]), "rim", name);
      continue;
    }
    const xs = r.side === "west" ? westXs : r.side === "east" ? eastXs
      : r.z < MESA.ringN ? [...westXs, ...DG_COLS.north, 608.34, E] : r.z === MESA.ringN ? [...westXs, ...DG_COLS.north, ...eastXs]
      : [...westXs, ...DG_COLS.south, ...eastXs];
    chain(xs.filter((x) => r.z === -620 || x !== 608.34).map((x) => [x, r.z, x === W || x === E ? rimEnd(r, x) : r.y] as [number, number, number]), "foot", name);
  }
  // The columns: each through every row it crosses, at that row's height there.
  const colAt = (x: number, zs: number[]) => zs.map((z) => {
    const r = DG_ROWS.find((q) => q.z === z);
    if (x === W || x === E) return [x, z, r ? rimEnd(r, x) : 0] as [number, number, number];
    return [x, z, r ? (z === N || z === S ? 0 : r.y) : NaN] as [number, number, number];
  });
  const zsOf = (side: "west" | "east") => DG_ROWS.filter((r) => r.side === "full" || r.side === side).map((r) => r.z).sort((a, b) => a - b);
  for (const x of [W, ...DG_COLS.west, MESA.ringW]) chain(colAt(x, zsOf("west")), "foot", DG_NAMES.cols[String(x)] ?? "");
  // (The east rim also meets the east gate at 489, and the ring's east column the gate's row there.)
  const eastRim = colAt(E, [...zsOf("east"), 489].sort((a, b) => a - b)).map(([x, z, y]) => [x, z, z === 489 ? 0 : y] as [number, number, number]);
  chain(eastRim, "foot", DG_NAMES.cols[String(E)]);
  const ringE = colAt(MESA.ringE, [...zsOf("east").filter((z) => z >= MESA.ringN), 489].sort((a, b) => a - b)).map(([x, z, y]) => [x, z, z === 489 ? DG_GATE_ROWS["729,489"].y : y] as [number, number, number]);
  chain(ringE, "foot", DG_NAMES.cols[String(MESA.ringE)]);
  for (const x of DG_COLS.north) chain(colAt(x, DG_ROWS.filter((r) => r.side === "full" && r.z <= MESA.ringN).map((r) => r.z)), "foot", "");
  for (const x of DG_COLS.south) chain(colAt(x, DG_ROWS.filter((r) => r.side === "full" && r.z >= MESA.ringS).map((r) => r.z)), "foot", "");
  // The mesa's top, and the Mesa Road.
  MESA.rows.forEach((z, i) => chain(MESA.cols.map((x) => [x, z, MESA.y] as [number, number, number]), "ring", DG_NAMES.top[i]));
  MESA.cols.forEach((x, i) => chain(MESA.rows.map((z) => [x, z, MESA.y] as [number, number, number]), "ring", DG_NAMES.topCols[i]));
  chain(DG_RAMP, "connector", DG_NAMES.ramp);
  // The gates: each on the rim at its old line, its street out to its old outer end; a gate whose
  // line meets no street at the rim runs in to the one it meets (DG_GATE_ROWS).
  const gates: CityFileGate[] = [], outerOf: number[] = [], gateSegs: HdSeg[] = [];
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${DG_ID}: gate ${i} is closed`);
    const inner: HdPt = g.dir === 0 ? [E, g.z] : g.dir === 2 ? [W, g.z] : g.dir === 1 ? [g.x, N] : [g.x, S];
    const a = L.node(inner, 0), b = L.nodes.push({ x: g.x, z: g.z, y: 0 }) - 1, name = F0.streets.find((s) => s.id === g.street)?.name ?? "";
    const row = DG_GATE_ROWS[`${inner[0]},${inner[1]}`];
    if (row) L.seg(a, L.node(row.to, row.y), "connector", name);
    outerOf.push(b);
    gateSegs.push({ a, b, role: "gate", name });
    gates.push({ id: g.id, street: -1, out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  L.crossings();
  const streets: HdSeg[] = [];
  for (const s of L.segs) { const ns = L.on(s); for (let i = 0; i + 1 < ns.length; i++) streets.push({ ...s, a: ns[i], b: ns[i + 1] }); }
  gateSegs.forEach((s, i) => { gates[i].street = streets.length; streets.push(s); });
  return { L, streets, gates, outerOf };
}

// ---- Blocks ------------------------------------------------------------------------------------
// A block's place: a level block ("foot"), the rock face (a tier block with no rows: its land is all
// the field's, a crag), or a tier block whose upper faces are its level faces at its highest height
// and its lower faces those at its lowest (with one height only, its upper faces are none, and its
// row is its front).
function dgClassify(G: CityGraph, y: (n: number) => number): HdBlock[] {
  const lvl = (f: number) => { const st = G.streets[f >> 1]; return y(st.n0) === y(st.n1) ? y(st.n0) : NaN; };
  return G.blocks.map((B) => {
    const plateau = isPlateau(G, B, y);
    const ys = new Set(B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)]));
    if (ys.size === 1) return { kind: "foot", band: -1, upper: [], lower: [], plateau };
    if (inPoly(B.poly, DG_FACE_AT[0], DG_FACE_AT[1])) return { kind: "tier", band: 1, upper: [], lower: [], plateau };
    const level = B.faces.filter((f) => lvl(f) === lvl(f));
    if (!level.length) return { kind: "tier", band: 0, upper: [], lower: [], plateau };
    const hi = Math.max(...level.map(lvl)), lo = Math.min(...level.map(lvl));
    return { kind: "tier", band: 0, upper: hi > lo ? level.filter((f) => lvl(f) === hi) : [], lower: level.filter((f) => lvl(f) === lo), plateau };
  });
}

// ---- The twin --------------------------------------------------------------------------------
// The town drawn flat, as a format-1 city file with its districts, facilities and lots, and the
// blocks' places; its heights by node.
function dgTown() {
  const head = cityById(DG_ID);
  if (!head) throw new Error(`${DG_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = dgLayout(F0), L = D.L, notes: string[] = [];
  const G = new CityGraph();
  L.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) G.addStreet(s.a, s.b, { inCity: s.role !== "gate" });
  G.finish();
  const ys = L.nodes.map((n) => n.y), y = (n: number) => ys[n];
  const info = dgClassify(G, y), heights = new HillGround(G, { heights: ys });
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt);
  const onTop = (B: CBlock) => B.cx > MESA.cols[0] && B.cx < MESA.cols[MESA.cols.length - 1] && B.cz > MESA.rows[0] && B.cz < MESA.rows[MESA.rows.length - 1];
  // Districts: the mesa's top downtown at its middle and shops round it, the rock face houses (it
  // has no lots), the south foot's plateau industrial, and the rest of the foot houses and shops.
  const district: District[] = G.blocks.map((B, i) => {
    const I = info[i];
    if (onTop(B)) return Math.abs(B.cx - 290) < 120 && Math.abs(B.cz + 300) < 120 ? "downtown" : "commercial";
    if (I.kind === "tier" && I.band === 1) return "residential";
    return h(B, 0xd15) < 0.3 ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined);
  // The foot's plateaus with room for a site: the Ryder lot nearest DG_RENTAL, then docks and
  // container yards.
  const sited = G.blocks.filter((B, i) => info[i].kind === "foot" && info[i].plateau && !onTop(B) && B.anchor && G.drivable(B.anchor.face));
  const near = (x: number, z: number) => (p: CBlock, q: CBlock) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z);
  const lot = sited.slice().sort(near(DG_RENTAL[0], DG_RENTAL[1]))[0];
  if (lot) { sited.splice(sited.indexOf(lot), 1); district[lot.id] = "industrial"; facility[lot.id] = "rentalLot"; } else notes.push("no block for the Ryder lot");
  let docks = 0, yards = 0;
  for (const B of sited.sort((p, q) => h(p, 0x51e) - h(q, 0x51e))) {
    if (docks < DG_DOCKS) { docks++; district[B.id] = "industrial"; facility[B.id] = hdFacility(key, B.kx, B.kz, "industrial", 0, hdIsDock); }
    else if (yards < DG_YARDS) { yards++; district[B.id] = "industrial"; facility[B.id] = hdFacility(key, B.kx, B.kz, "industrial", 0, (id) => !hdIsDock(id) && id !== "rentalLot"); }
  }
  notes.push(`${docks} docks and ${yards} container yards on the foot's plateaus`);
  // Big-box stores and groceries, where a tractor-trailer takes its pallets (src/cargo.ts): DG_BIG
  // big-box stores on the foot's plateaus left, DG_BIG groceries on tier blocks (at the kerb, as a
  // tier block's facility is: facilities.ts siteLayout), and a grocery on the mesa's top, so a
  // tractor climbs the Mesa Road too.
  const left = sited.filter((B) => !facility[B.id]);
  for (let k = 0; k < DG_BIG && left.length; k++) { const B = left.splice(Math.floor(h(left[0], 0xb16 + k) * left.length), 1)[0]; district[B.id] = "commercial"; facility[B.id] = "bigBox"; }
  const tiers = G.blocks.filter((B, i) => info[i].kind === "tier" && info[i].band === 0 && info[i].upper.length && !facility[i]).sort((p, q) => h(p, 0x9c0) - h(q, 0x9c0));
  for (const B of tiers.slice(0, DG_BIG)) { district[B.id] = "commercial"; facility[B.id] = "grocery"; }
  const top = G.blocks.filter((B, i) => onTop(B) && info[i].plateau && B.anchor && G.drivable(B.anchor.face)).sort((p, q) => h(p, 0x9e0) - h(q, 0x9e0))[0];
  if (top) { district[top.id] = "commercial"; facility[top.id] = "grocery"; } else notes.push("no block on the mesa's top for a grocery");
  const tries = G.blocks.map(() => 0), rows: ({ rd: number; depth: number } | undefined)[] = [], drop = new Set<string>();
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = L.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.name ? { name: s.name } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      // (The rock face has an empty list, so the rules draw no lots on it.)
      const own = info[i].kind === "tier" ? hdTierLots(G, B, info[i], district[i], key, false, heights, drop, true) : null;
      if (own) rows[i] = own;
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(own ? { lots: own.lots } : {}) };
    });
    return { format: 1, id: DG_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility by its district's draw, at the kerb (siteLayout) on every block not on a
  // plateau: a block whose draw is a site off a plateau draws again, and a commercial one turns
  // residential (a garage).
  for (let round = 0; ; round++) {
    const F = fileOfTwin(), P = new CityPlan(key, STYLES[F.style], key, F);
    let changed = false;
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed = true;
      if (district[i] === "commercial" && !facility[i]) district[i] = "residential";
      else if (!facility[i]) tries[i]++;
      else { notes.push(`block ${B.kx},${B.kz}: its ${facility[i]} is not at the kerb`); facility[i] = undefined; }
    }
    if (!changed) break;
    if (round > 40) throw new Error("the facilities never settle at the kerb");
  }
  // (Millbrook drops the lots its old bank model does not hold level, tools/hillbank.ts; as in
  // Ravensgate, the height field's checks F1 and F3 hold each lot level here.)
  return { twin: fileOfTwin(), info, ys, D, plaza: -1, key, F0, notes, rows };
}

// ---- The checks --------------------------------------------------------------------------------
// What is wrong with the drafted file, read back as `P`, and what the report says of it: the gates;
// 1, the junctions' heights, the gates' at 0; 2, level rows and every street within maxRise; 4,
// every site on a plateau; 6, the tier blocks' lots; 8, every block deliverable on the flat twin
// deliverable on the hill; and with `written`, 9 to 11 and F1 to F9 (tools/hilltown.ts).
function dgCheck(P: CityPlan, T: ReturnType<typeof dgTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], D = T.D, y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  const gateNodes = new Set(G.gates.flatMap((g) => g ? [G.streets[g.street].n0, G.streets[g.street].n1] : []));
  for (const n of G.nodes) {
    if (n.y < 0 || n.y > HILL_PEAK || n.y !== Math.round(n.y)) problems.push(`node ${n.id}: height ${n.y}`);
    if (gateNodes.has(n.id) && n.y !== 0) problems.push(`node ${n.id}: a gate's junction at ${n.y}`);
  }
  let steep = 0, slack = Infinity, steepAt = "";
  for (const st of G.streets) {
    const s = D.streets[st.id], y0 = y(st.n0), y1 = y(st.n1);
    if ((s.role === "ring" || s.role === "rim" || s.role === "foot") && y0 !== y1) problems.push(`street ${st.id} (${s.name}): not level`);
    const E = Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), cap = maxRise(E, HILL_GRADE), rise = Math.abs(y1 - y0);
    if (rise > cap + 1e-9) problems.push(`street ${st.id} (${s.name || s.role} ${G.nodes[st.n0].x},${G.nodes[st.n0].z} to ${G.nodes[st.n1].x},${G.nodes[st.n1].z}): rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
    if (rise > 0) { slack = Math.min(slack, cap - rise); for (let u = 0.02; u < 1; u += 0.02) { const g = Math.abs(gr.grade(st.id, st.len * u)); if (g > steep) { steep = g; steepAt = s.name || `${G.nodes[st.n0].x},${G.nodes[st.n0].z}`; } } }
  }
  facts.push(`Steepest grade ${(steep * 100).toFixed(1)}% (${steepAt}); least slack under maxRise ${slack.toFixed(2)} m.`);
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    const I = T.info[i], L = siteLayout(P, B.kx, B.kz), flat = isPlateau(G, B, y);
    kinds.set(`${I.kind} ${L.kind}`, (kinds.get(`${I.kind} ${L.kind}`) ?? 0) + 1);
    if (L.kind !== "kerb" && !flat) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}.`);
  const rl = G.blocks.find((B) => facilityAt(P, B.kx, B.kz) === "rentalLot");
  facts.push(rl ? `The Ryder lot: block ${rl.kx},${rl.kz}, its site ${siteLayout(P, rl.kx, rl.kz).kind}.` : "No Ryder lot.");
  if (!rl) problems.push("no Ryder lot");
  // 6. The tier blocks' lots: each on a level face of its block's upper or lower level, 12 to 20 m
  //    deep; and every sloping land block answered by the height field once written.
  let lots = 0, tiers = 0;
  const bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const I = T.info[i], own = P.fileLots(B.id) ?? [];
    if (written && hdSloped(G, gr, B) && !gr.sloped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and the height field does not answer it`);
    if (I.kind !== "tier") { if (own.length) problems.push(`block ${B.kx},${B.kz}: hand-shaped lots off the tiers`); return; }
    tiers++; lots += own.length;
    if (!own.length && I.band !== 1) bare.push(`${B.kx},${B.kz} (${(T.rows[i]?.depth ?? 0).toFixed(1)} m deep, ${I.upper.length} upper and ${I.lower.length} lower faces)`);
    for (const l of own) {
      const f = lotFace(l);
      if (!I.upper.includes(f) && !I.lower.includes(f)) problems.push(`tier block ${B.kx},${B.kz}: a lot off its level faces`);
      if (!gr.levelFace(f)) problems.push(`tier block ${B.kx},${B.kz}: a lot on a face that climbs`);
      if (l.depth < HD_ROW[0] || l.depth > HD_ROW[1]) problems.push(`tier block ${B.kx},${B.kz}: a lot ${l.depth} m deep`);
    }
  });
  facts.push(`Tier blocks ${tiers}, with ${lots} lots; ${bare.length} without, besides the rock face (${bare.join(" ") || "none"}).`);
  // 8. Every block deliverable on the flat twin is deliverable on the hill.
  const k = ([x, z]: [number, number]) => `${x},${z}`, Dh = deliverableBlocks(P), flat = deliverableBlocks(P, FLAT), keys = new Set(Dh.keys.map(k));
  for (const b of flat.keys) if (!keys.has(k(b))) problems.push(`block ${k(b)}: not deliverable on the hill for every truck class`);
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${Dh.tractor.length} to a tractor-trailer.`);
  // (A tractor-trailer's pallets go to big-box stores and groceries: it needs one it can serve.)
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.length) problems.push("no big-box store or grocery a tractor-trailer can serve");
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  const short = G.streets.filter((st) => st.inCity && st.len < 30).map((st) => `${st.id} ${D.streets[st.id].name} ${st.len.toFixed(1)} m`);
  const small = G.blocks.filter((B) => B.area < 1500).map((B) => `${B.kx},${B.kz} ${Math.round(B.area)} m²`);
  facts.push(`Streets under 30 m: ${short.join(", ") || "none"}. Blocks under 1,500 m²: ${small.join(", ") || "none"}.`);
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts, [dgHold()], dgCliff)); hdHouseChecks(P, problems, facts); hdReadBack(P, written, problems, false); }
  return { problems, facts };
}

// Run as a tool: make gulchdraft [WRITE=1] [ARGS=--check].
if (/gulchdraft\.mjs$/.test(dgProc.argv[1] ?? "")) {
  let T: ReturnType<typeof dgTown> | null = null;
  const town = () => (T ??= dgTown());
  runHillTool({
    id: DG_ID, style: STYLES.desert, tool: "gulchdraft", base: "dry-gulch",
    header: [`// Dry Gulch, a desert hill town (docs/long-day-cities.md). Written by tools/gulchdraft.ts from its spec, which`, `// overwrites it (make gulchdraft WRITE=1): change the spec there.`],
    draft: town,
    holds: [dgHold()],
    // (The rock face is left a crag: rocks on its slopes and no trees, but for the street trees on
    // the pavements round it.)
    crag: (B) => inPoly(B.poly, DG_FACE_AT[0], DG_FACE_AT[1]) ? DG_CRAG_PASS : null,
    cliff: dgCliff,
    check: (P, written) => dgCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return `${town().F0.name} (${DG_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/gulchdraft.ts: ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, the mesa's top at ${MESA.y} m.`; },
  });
}
