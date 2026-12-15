// Draws Ferryport, the port hill town, from its spec below, and writes its city file and its
// contents (docs/long-day-cities.md, "Hill towns"). The town is today's Ferryport, its streets,
// blocks and gates unchanged, laid over rolling hills: a few hills with square crowns and the valleys
// between them, with the shore, its quays and the land along the sea at 0.
//
// Each junction's height is the hills' height there rounded to a step of FP_STEP m, and no street
// climbs more than one step, so every street is level or climbs one step, and every block keeps a
// level face, where the truck stops. A block whose corners share one step is level; any other is a
// tier block, with lots on its level faces and bank houses on the slope (tools/hilltown.ts
// hdTierLots). Most of Ferryport's blocks are too shallow for two rows and the bank between them,
// and have one row, on their lower faces.
//
// Run it with make ferrydraft [WRITE=1] [ARGS="--check"]: it writes its report to
// build/ferrydraft/ferrydraft-port-ferryport.txt (tools/hilltown.ts runHillTool).
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { inPoly } from "../src/citygraph.ts";
import type { CBlock, CityGraph } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { HillGround, maxRise } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { SEA_REACH } from "../src/outline.ts";
import { cityProblems } from "./cityfiles.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { FLAT } from "../src/ground.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
import { HD_RIM, HD_ROW, HD_SHORE, HILL_GRADE, HILL_PEAK, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdReadBack, hdRoofs, hdSites, hdSloped, hdTierLots, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock } from "./hilltown.ts";

const FP_ID = "port-ferryport";
const fpProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// The hills: each a level square crown reaching `c` m from (x, z) along the streets, at `y` m, its
// flanks falling one FP_STEP for every FP_RUN m out, as steeply as the streets can climb. (Square to
// the grid, a flank's rows or columns are level, and its blocks keep their level faces.) The town's height is the highest hill over it,
// so a valley lies where two hills' flanks meet.
const FP_HILLS = [
  { name: "Lookout Hill", x: -111, z: -171, y: 48, c: 0 },
  { name: "Chapel Hill", x: 189, z: -171, y: 48, c: 0 },
  { name: "Gull Hill", x: -411, z: 189, y: 24, c: 0 },
  { name: "Signal Hill", x: 429, z: 189, y: 24, c: 0 },
];
// A junction's height is the hills' height rounded to this step (m), and a street climbs at most one
// step: a 60 m street can climb 6.33 m at most at HILL_GRADE (ground.ts maxRise).
const FP_STEP = 6, FP_RUN = 60;
// Land this near the shore line (m, a block past HD_SHORE: the blocks touching F5's zone stay level) is at 0.
const FP_SHORE_LEVEL = HD_SHORE + 60;

// ---- Heights -----------------------------------------------------------------------------------
const fpHill = (x: number, z: number) => Math.max(0, ...FP_HILLS.map((H) => H.y - FP_STEP * Math.max(0, Math.abs(x - H.x) - H.c, Math.abs(z - H.z) - H.c) / FP_RUN));
// Each junction's height: the hills' height rounded to FP_STEP, 0 within a block of the rim, at the gates
// and near the shore. Then, until every block has a level face, two passes: heights are lowered until no
// street climbs more than it can (one step, or none on a street too short for one), and in each
// block with no level face, the higher end of its face that climbs least comes down to the lower.
function fpHeights(P: CityPlan): number[] {
  const G = P.graph, O = P.outline, ys = G.nodes.map(() => 0);
  const gateNodes = new Set(G.gates.flatMap((g) => g ? [G.streets[g.street].n0, G.streets[g.street].n1] : []));
  const onRim = (x: number, z: number) => x <= HD_RIM.x0 + FP_RUN || x >= HD_RIM.x1 - FP_RUN || z <= HD_RIM.z0 + FP_RUN;
  for (const n of G.nodes) {
    if (gateNodes.has(n.id) || onRim(n.x, n.z) || O.coastIn(n.x, n.z) + SEA_REACH < FP_SHORE_LEVEL) continue;
    ys[n.id] = Math.min(HILL_PEAK, Math.round(fpHill(n.x, n.z) / FP_STEP) * FP_STEP);
  }
  const cap = G.streets.map((st) => maxRise(Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), HILL_GRADE) >= FP_STEP ? FP_STEP : 0);
  const ends = (f: number) => { const st = G.streets[f >> 1]; return [st.n0, st.n1]; };
  for (let round = 0; ; round++) {
    for (let moved = true; moved;) {
      moved = false;
      for (const st of G.streets) {
        const a = st.n0, b = st.n1, c = cap[st.id];
        if (ys[a] > ys[b] + c) { ys[a] = ys[b] + c; moved = true; }
        if (ys[b] > ys[a] + c) { ys[b] = ys[a] + c; moved = true; }
      }
    }
    let fixed = 0;
    for (const B of G.blocks) {
      if (!B.inCity || B.water || B.faces.some((f) => { const [a, b] = ends(f); return ys[a] === ys[b]; })) continue;
      const f = B.faces.slice().sort((p, q) => { const [a, b] = ends(p), [c, d] = ends(q); return Math.abs(ys[a] - ys[b]) - Math.abs(ys[c] - ys[d]) || G.streets[q >> 1].len - G.streets[p >> 1].len; })[0];
      const [a, b] = ends(f);
      ys[a] = ys[b] = Math.min(ys[a], ys[b]); fixed++;
    }
    if (!fixed) break;
    if (round > 100) throw new Error("the blocks' level faces never settle");
  }
  return ys;
}

// ---- Blocks ------------------------------------------------------------------------------------
// A block's place: level ("foot") when its junctions share a height, else a tier block whose upper
// faces are its level faces at its highest height and its lower faces those at its lowest.
function fpClassify(G: CityGraph, y: (n: number) => number): HdBlock[] {
  const lvl = (f: number) => { const st = G.streets[f >> 1]; return y(st.n0) === y(st.n1) ? y(st.n0) : NaN; };
  return G.blocks.map((B) => {
    const plateau = isPlateau(G, B, y);
    const ys = new Set(B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)]));
    if (ys.size === 1) return { kind: "foot", band: -1, upper: [], lower: [], plateau };
    const level = B.faces.filter((f) => lvl(f) === lvl(f));
    if (!level.length) return { kind: "tier", band: 0, upper: [], lower: [], plateau };
    const hi = Math.max(...level.map(lvl)), lo = Math.min(...level.map(lvl));
    return { kind: "tier", band: 0, upper: hi > lo ? level.filter((f) => lvl(f) === hi) : [], lower: level.filter((f) => lvl(f) === lo), plateau };
  });
}

// ---- The twin --------------------------------------------------------------------------------
// The town drawn flat: today's file with each block's lots, and its facilities moved off the
// blocks the hills leave without a plateau for their sites; its heights by node.
function fpTown() {
  const head = cityById(FP_ID);
  if (!head) throw new Error(`${FP_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, notes: string[] = [];
  if (F0.nodes.some((n, i) => n.id !== i)) throw new Error(`${FP_ID}: its nodes are not numbered in order`);
  // (Flat: once drafted, the catalogue's own file carries heights and a field, which the twin drops.)
  const { field: _f, ...F0flat } = F0 as CityFile & { field?: unknown };
  const base: CityFile = { ...F0flat, format: 1, nodes: F0.nodes.map(({ y: _y, ...n }) => n), blocks: F0.blocks.map(({ doors: _d, ...b }) => b), contents: () => null };
  const G = new CityPlan(key, STYLES.port, key, base).graph;
  const ys = fpHeights(new CityPlan(key, STYLES.port, key, base)), y = (n: number) => ys[n];
  const info = fpClassify(G, y), heights = new HillGround(G, { heights: ys });
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt);
  // Today's districts and facilities, block by block.
  const old = new Map<number, CityFileBlock>();
  for (const b of F0.blocks) { const B = G.blockAt(b.at[0], b.at[1]); if (B) old.set(B.id, b); }
  const district: District[] = G.blocks.map((_, i) => old.get(i)?.district ?? "residential");
  const facility: (FacilityId | undefined)[] = G.blocks.map((_, i) => old.get(i)?.facility);
  // A grocery at the kerb on a tier block, where a tractor-trailer's pallets go to a kerb stop
  // (facilities.ts siteLayout: a tier block's facility is at the kerb), if none stands on one.
  const terr = G.blocks.filter((B, i) => info[i].kind === "tier" && info[i].upper.length && district[i] === "commercial").sort((p, q) => h(p, 0x9c0) - h(q, 0x9c0))[0];
  if (terr && !G.blocks.some((_, i) => info[i].kind === "tier" && facility[i] === "grocery")) facility[terr.id] = "grocery";
  const tries = G.blocks.map(() => 0), rows: ({ rd: number; depth: number } | undefined)[] = [], drop = new Set<string>();
  const kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const fileOfTwin = (): CityFile => {
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: [number, number] = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      let own = info[i].kind === "tier" ? hdTierLots(G, B, info[i], district[i], key, false, heights, drop, true) : null;
      // (A block too shallow for two rows and the bank between them has one row, on its lower faces.)
      if (own && !own.lots.length && info[i].upper.length) { info[i] = { ...info[i], upper: [] }; own = hdTierLots(G, B, info[i], district[i], key, false, heights, drop, true); }
      if (own) rows[i] = own;
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(own ? { lots: own.lots } : {}) };
    });
    return { ...base, blocks };
  };
  // Every facility whose site is off a plateau draws again for one at the kerb; a block of another
  // district with nothing at the kerb turns commercial, and a commercial one residential. Today's
  // facility is kept wherever its site still stands on a plateau.
  const moved = new Map<string, number>();
  for (let round = 0; ; round++) {
    const F = fileOfTwin(), P = new CityPlan(key, STYLES[F.style], key, F);
    let changed = false;
    for (const B of P.graph.blocks) {
      const i = B.id;
      if (info[i].plateau || siteLayout(P, B.kx, B.kz).kind === "kerb") continue;
      changed = true;
      if (facility[i]) { moved.set(facility[i]!, (moved.get(facility[i]!) ?? 0) + 1); facility[i] = undefined; }
      else if (district[i] !== "residential" && district[i] !== "commercial") district[i] = "commercial";
      else if (district[i] === "commercial") district[i] = "residential";
      else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error("the facilities never settle at the kerb");
  }
  notes.push(`facilities off a plateau drawn again: ${[...moved].sort((p, q) => q[1] - p[1]).map(([f, n]) => `${f} ${n}`).join(", ") || "none"}`);
  return { twin: fileOfTwin(), info, ys, plaza: -1, key, F0, notes, rows };
}

// ---- The checks --------------------------------------------------------------------------------
// What is wrong with the drafted file, read back as `P`, and what the report says of it: the gates;
// 1, the junctions' heights, the gates' at 0; 2, every street within maxRise; 4, every site on a
// plateau; 6, the tier blocks' lots; 8, every block deliverable on the flat twin deliverable on the
// hill; and with `written`, 9 to 11 and F1 to F9 (tools/hilltown.ts).
function fpCheck(P: CityPlan, T: ReturnType<typeof fpTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  const gateNodes = new Set(G.gates.flatMap((g) => g ? [G.streets[g.street].n0, G.streets[g.street].n1] : []));
  let peak = 0;
  for (const n of G.nodes) {
    peak = Math.max(peak, n.y);
    if (n.y < 0 || n.y > HILL_PEAK || n.y !== Math.round(n.y)) problems.push(`node ${n.id}: height ${n.y}`);
    if (gateNodes.has(n.id) && n.y !== 0) problems.push(`node ${n.id}: a gate's junction at ${n.y}`);
  }
  let steep = 0, slack = Infinity, steepAt = "", climbing = 0;
  for (const st of G.streets) {
    const y0 = y(st.n0), y1 = y(st.n1), name = P.full!.streets[st.id]?.name ?? "";
    const E = Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), cap = maxRise(E, HILL_GRADE), rise = Math.abs(y1 - y0);
    if (rise > cap + 1e-9) problems.push(`street ${st.id} (${name} ${G.nodes[st.n0].x},${G.nodes[st.n0].z} to ${G.nodes[st.n1].x},${G.nodes[st.n1].z}): rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
    if (rise > 0) { climbing++; slack = Math.min(slack, cap - rise); for (let u = 0.02; u < 1; u += 0.02) { const g = Math.abs(gr.grade(st.id, st.len * u)); if (g > steep) { steep = g; steepAt = name || `${G.nodes[st.n0].x},${G.nodes[st.n0].z}`; } } }
  }
  facts.push(`Highest junction ${peak} m; ${climbing} of ${G.streets.length} streets climb. Steepest grade ${(steep * 100).toFixed(1)}% (${steepAt}); least slack under maxRise ${slack.toFixed(2)} m.`);
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    const I = T.info[i], L = siteLayout(P, B.kx, B.kz), flat = isPlateau(G, B, y);
    kinds.set(`${I.kind} ${L.kind}`, (kinds.get(`${I.kind} ${L.kind}`) ?? 0) + 1);
    if (L.kind !== "kerb" && !flat) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}.`);
  const rl = G.blocks.filter((B) => facilityAt(P, B.kx, B.kz) === "rentalLot");
  facts.push(`Ryder lots: ${rl.map((B) => `${B.kx},${B.kz}`).join(" ") || "none"}.`);
  if (!rl.length) problems.push("no Ryder lot");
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
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  if (written) { hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts)); hdHouseChecks(P, problems, facts); hdReadBack(P, written, problems, false); }
  return { problems, facts };
}

// Run as a tool: make ferrydraft [WRITE=1] [ARGS="--check"].
if (/ferrydraft\.mjs$/.test(fpProc.argv[1] ?? "")) {
  let T: ReturnType<typeof fpTown> | null = null;
  const town = () => (T ??= fpTown());
  runHillTool({
    id: FP_ID, style: STYLES.port, tool: "ferrydraft", base: "ferryport",
    header: [`// Ferryport, a port hill town (docs/long-day-cities.md). Written by tools/ferrydraft.ts from its spec, which`, `// overwrites it (make ferrydraft WRITE=1): change the spec there.`],
    draft: town,
    check: (P, written) => fpCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return `${town().F0.name} (${FP_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/ferrydraft.ts: ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks, on ${FP_HILLS.length} hills.`; },
  });
}
