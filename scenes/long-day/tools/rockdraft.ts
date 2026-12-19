// Draws Red Rock, the desert hill town among red buttes, from its spec below, and writes its city
// file and its contents (docs/long-day-cities.md, "Hill towns"). Five buttes stand in a warped grid
// of streets, each in a block of its own made by leaving out one junction and its four streets.
// Eight streets ring a butte at one height and four more end at that ring. The ground falls a
// terrace for each grid step out from the rings, and Canyon Road crests between two of them.
//
// The spec is a lattice of rows and columns (RR_X, RR_Z), the buttes on it (RR_BUTTES), the crest
// (RR_CREST) and the land kept for the rock that the scene draws there (RR_ARCH_FEET, RR_NARROWS and
// RR_FOOT). The 13 gates keep their ids, outer ends and directions.
//
// Run it with make rockdraft [WRITE=1] [ARGS=--check]: it writes its report to
// build/rockdraft/rockdraft-desert-red-rock.txt (tools/hilltown.ts runHillTool), and the plan's
// outline to build/rockdraft/plan.svg.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist, TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileGate, CityFileLot, CityFileNode, CityFileStreet } from "../src/cityfile.ts";
import type { Recipe } from "../src/contents.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { HillGround } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { CURB_H } from "../src/grid.ts";
import { frameApply } from "../src/placed.ts";
import { hash2 } from "../src/rng.ts";
import type { CityContents } from "./cityfiles.ts";
import { hrCheck, hrCross, hrLots, hrSvg } from "./hillroads.ts";
import type { HrDraft, HrStreet } from "./hillroads.ts";
import { HD_RIM, hdCm, hdFacility, hdFieldChecks, hdHouseChecks, hdIsDock, hdNoise, hdReadBack, hdRoofs, hdSites, hdSloped, isPlateau, runHillTool } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

const RR_ID = "desert-red-rock";
const rrProc = (globalThis as any).process;

// ---- The spec ---------------------------------------------------------------------------------
// The lattice: column i stands at x RR_X[i] and row j at z RR_Z[j] before the warp, and the outer two
// lines on every side are at 0.
const RR_X = [-711, -600, -490, -380, -270, -160, -50, 60, 170, 280, 390, 500, 615, 729], RR_Z = RR_X;
const RR_ROWS = ["North Road", "Piñon St", "Sandstone St", "Loaf Rock Rd", "Cliffrose St", "Canyon Road", "Gallery St", "Saddle St", "Ocotillo St", "Agave St", "Thumb Rd", "Depot St", "Tamarisk St", "South Road"];
const RR_COLS = ["West Road", "Juniper Ave", "Roadrunner Ave", "Ravens Ave", "Anvil Rd", "Manzanita Ave", "Arch St", "Window St", "Cypress Ave", "Kettle Rd", "Vermilion Ave", "Mesquite Ave", "Quail Ave", "East Road"];
// The streets that lead between the rocks and under the arch carry the `scenic` tag.
const RR_SCENIC = new Set(["Canyon Road", "Gallery St", "Arch St", "Window St", "Anvil Rd", "Saddle St"]);
// Each butte: the column and row of its middle junction, which is left out with its four streets,
// and the height of the streets round it. The ground falls RR_STEP a lattice step outside them.
const RR_BUTTES: { name: string; i: number; j: number; y: number }[] = [
  { name: "The Anvil", i: 4, j: 7, y: 30 }, { name: "Kettle Rock", i: 9, j: 7, y: 30 },
  { name: "Loaf Rock", i: 3, j: 3, y: 15 }, { name: "The Candles", i: 9, j: 3, y: 15 },
  { name: "Old Thumb", i: 7, j: 10, y: 15 },
];
const RR_STEP = 15;
// Canyon Road's crest: row `j`, level at `y` between columns i0 and i1.
const RR_CREST = { i0: 6, i1: 7, j: 5, y: 30 };
// How far the warp moves a junction off the lattice, at most, at wavelength `wl` (m), and how far a
// ring's four corners are then pulled in toward their butte.
const RR_WARP = { m: 13, wl: 300 }, RR_PULL = 18;
// The junctions on the rim that stand at a gate's line instead of their own, side by side.
const RR_RIM: Record<"N" | "S" | "W" | "E", Record<number, number>> = {
  N: { [-490]: -531, [-160]: -111, [390]: 429 }, S: { [-490]: -531, [-160]: -171, [390]: 369 },
  W: { [-490]: -531, [-160]: -111, [170]: 129, [390]: 429 }, E: { [-490]: -531, [-160]: -171, [500]: 549 },
};
// RR_DROP climbing streets are left out, which makes longer blocks.
const RR_DROP = 18;
// Land the scene draws rock on, which lots, houses, gardens and trees keep off: the arch's two feet
// beside Arch St, the Narrows' two walls along Canyon Road's crest, and RR_FOOT m round each butte.
const rrBox = (x0: number, x1: number, z0: number, z1: number): HdPt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const RR_ARCH_FEET = [rrBox(-74, -48, 224, 256), rrBox(-28, -2, 224, 256)];
const RR_NARROWS = [rrBox(-42, 52, -208, -168), rrBox(-42, 52, -152, -112)];
const RR_CLEAR = [...RR_ARCH_FEET, ...RR_NARROWS], RR_FOOT = 70;
// The gap in a butte's lots opposite each street that ends at it (m), and the narrowest lot left by it.
const RR_GAP = 30, RR_LOT_MIN = 8;
// Bank houses stand within `near` m of a pavement and `gap` m apart.
const RR_HOUSES = { near: 45, gap: 9 };
// What the town keeps of what the rules draft, for its triangles: car parks a block, trees in all (a
// share of them), and how thin the trees on the slopes are (hdFieldTrees' crag pass).
const RR_PARKS = 4, RR_TREES = 0.37, RR_SLOPE_TREES = 0.8;
const RR_GROCERIES: HdPt[] = [[-325, -270], [225, -270], [445, 170], [-435, 170], [5, 300]];
const RR_DOCKS = [0, 2, 3, 1, 2, 0, 3, 2, 0, 3, 2, 3, 2], RR_YARDS = [2, 3, 0], RR_BIG = [2, 3, 0, 1], RR_RENTAL: HdPt = [-545, 555];

// ---- Drawing the plan ------------------------------------------------------------------------
function rrLayout(F0: CityFile): HrDraft {
  const nodes: HrDraft["nodes"] = [], streets: HrStreet[] = [], at = new Map<string, number>(), notes: string[] = [], n = RR_X.length - 1;
  const gone = (i: number, j: number) => RR_BUTTES.some((b) => b.i === i && b.j === j);
  const height = (i: number, j: number) => {
    if (i <= 1 || j <= 1 || i >= n - 1 || j >= n - 1) return 0;
    const C = RR_CREST, off = Math.max(C.i0 - i, i - C.i1, Math.abs(j - C.j), 0);
    return Math.max(0, C.y - RR_STEP * off, ...RR_BUTTES.map((b) => b.y - RR_STEP * (Math.max(Math.abs(i - b.i), Math.abs(j - b.j)) - 1)));
  };
  const place = (i: number, j: number): HdPt => {
    const x = RR_X[i], z = RR_Z[j];
    if (j === 0) return [RR_RIM.N[x] ?? x, z];
    if (j === n) return [RR_RIM.S[x] ?? x, z];
    if (i === 0) return [x, RR_RIM.W[z] ?? z];
    if (i === n) return [x, RR_RIM.E[z] ?? z];
    let dx = RR_WARP.m * hdNoise(x, z, RR_WARP.wl, F0.key, 0x3ed), dz = RR_WARP.m * hdNoise(x, z, RR_WARP.wl, F0.key, 0x3ee);
    for (const b of RR_BUTTES) if (Math.abs(i - b.i) === 1 && Math.abs(j - b.j) === 1) { dx -= RR_PULL * (i - b.i); dz -= RR_PULL * (j - b.j); }
    if (j === RR_CREST.j) dz = 0;   // (Canyon Road runs straight)
    return [Math.round(x + dx), Math.round(z + dz)];
  };
  const node = ([i, j]: HdPt) => {
    const k = `${i},${j}`, o = at.get(k);
    if (o !== undefined) return o;
    const [x, z] = place(i, j);
    nodes.push({ x, z, y: height(i, j), joint: false }); at.set(k, nodes.length - 1);
    return nodes.length - 1;
  };
  let edges: { a: HdPt; b: HdPt; name: string }[] = [];
  const edge = (a: HdPt, b: HdPt, name: string) => { if (!gone(...a) && !gone(...b)) edges.push({ a, b, name }); };
  for (let j = 0; j <= n; j++) for (let i = 0; i < n; i++) edge([i, j], [i + 1, j], RR_ROWS[j]);
  for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) edge([i, j], [i, j + 1], RR_COLS[i]);
  // The climbing streets left out, in a seeded order: none on Canyon Road, none beside a butte's
  // block or a block already joined, and none that leaves a junction two arms.
  const arms = new Map<string, number>(), cut = new Set<typeof edges[number]>(), joined = new Set<string>();
  for (const e of edges) for (const p of [e.a, e.b]) arms.set(p.join(), (arms.get(p.join()) ?? 0) + 1);
  const order = edges.map((e, q) => ({ e, r: hash2(q, 5, F0.key, 0xd20) })).filter(({ e }) => height(...e.a) !== height(...e.b) && e.name !== RR_ROWS[RR_CREST.j]).sort((p, q) => p.r - q.r);
  for (const { e } of order) {
    if (cut.size >= RR_DROP) break;
    const [i, j] = e.a, cells = e.b[1] === j ? [[i, j - 1], [i, j]] : [[i - 1, j], [i, j]];
    if ([e.a, e.b].some((p) => arms.get(p.join())! < 4) || cells.some((c) => joined.has(c.join()) || RR_BUTTES.some((b) => (c[0] === b.i || c[0] === b.i - 1) && (c[1] === b.j || c[1] === b.j - 1)))) continue;
    cut.add(e); for (const c of cells) joined.add(c.join());
    for (const p of [e.a, e.b]) arms.set(p.join(), arms.get(p.join())! - 1);
  }
  edges = edges.filter((e) => !cut.has(e));
  notes.push(`streets left out: ${[...cut].map((e) => `${e.a}-${e.b}`).join(" ")}`);
  for (const e of edges) { const a = node(e.a), b = node(e.b); streets.push({ a, b, role: nodes[a].y === nodes[b].y ? "level" : "climb", name: e.name, bend: 0 }); }
  // The gates: each on the rim at its old line, its street out to its old outer end.
  const gates: CityFileGate[] = [], outerOf: number[] = [], R = HD_RIM;
  F0.gates.forEach((g, i) => {
    if (!g) throw new Error(`${RR_ID}: gate ${i} is closed`);
    const x = g.dir === 0 ? R.x1 : g.dir === 2 ? R.x0 : g.x, z = g.dir === 1 ? R.z0 : g.dir === 3 ? R.z1 : g.z, inner = nodes.findIndex((m) => m.x === x && m.z === z);
    if (inner < 0) throw new Error(`gate ${g.id}: no junction at ${x}, ${z}`);
    const outer = nodes.push({ x: g.x, z: g.z, y: 0, joint: false }) - 1;
    outerOf.push(outer);
    gates.push({ id: g.id, street: streets.push({ a: inner, b: outer, role: "gate", name: F0.streets.find((s) => s.id === g.street)?.name ?? "", bend: 0 }) - 1, out: "b", dir: g.dir, x: g.x, z: g.z });
  });
  hrCross({ nodes, streets });
  return { nodes, streets, gates, outerOf, bends: [], notes };
}

// ---- The twin --------------------------------------------------------------------------------
const rrMiddle = (b: typeof RR_BUTTES[number]): HdPt => [RR_X[b.i], RR_Z[b.j]];
const rrButte = (B: CBlock) => RR_BUTTES.find((b) => inPoly(B.poly, ...rrMiddle(b)));
// A sloped or a butte's block's lots: hrLots' rows, off the land kept for rock, with a gap RR_GAP wide
// in a butte's opposite each street that ends at it. Such a street ends at the middle of one of the
// ring's sides, where the block's outline runs straight on into the next street.
function rrLots(G: CityGraph, gr: HillGround, B: CBlock, d: District, key: number): CityFileLot[] {
  const butte = rrButte(B), lots = hrLots(G, gr, B, d, key).filter((l) => {
    const f = lotFace(l);
    for (let i = 0; i <= 4; i++) for (const m of [0, l.depth]) { const q = G.facePt(f, l.a0 + (l.a1 - l.a0) * i / 4, m); if (RR_CLEAR.some((c) => inPoly(c, q.x, q.z) || polyDist(c, q.x, q.z) < 0.5)) return false; }
    return true;
  });
  if (!butte) return lots;
  const [bx, bz] = rrMiddle(butte), corner = (n: number) => { const p = G.nodes[n]; return Math.min(Math.abs(p.x - bx), Math.abs(p.z - bz)) > 60; };
  return lots.flatMap((l) => {
    const f = lotFace(l), a0 = corner(G.dedgeFrom(f)) ? l.a0 : Math.max(l.a0, RR_GAP / 2), a1 = corner(G.dedgeTo(f)) ? l.a1 : Math.min(l.a1, G.faceLen(f) - RR_GAP / 2);
    return a1 - a0 < RR_LOT_MIN ? [] : [{ ...l, a0: hdCm(a0), a1: hdCm(a1) }];
  });
}
// The blocks' districts and facilities: downtown and shops in the middle, shops round the buttes, and
// the freight on the level land along the rims, dealt to the town's four corners in turn (NW, NE, SW,
// SE: RR_DOCKS, RR_YARDS, RR_BIG), so that its loads cross the town.
function rrPlace(G: CityGraph, info: HdBlock[], key: number, notes: string[]) {
  const h = (B: CBlock, salt: number) => hash2(B.kx, B.kz, key, salt), near = (B: CBlock, x0: number, x1: number, z0: number, z1: number) => B.cx > x0 && B.cx < x1 && B.cz > z0 && B.cz < z1;
  const district: District[] = G.blocks.map((B) => {
    if (near(B, -160, 170, -160, 170)) return B.cz < -50 ? "commercial" : "downtown";
    if (near(B, -50, 60, -270, -160) || rrButte(B)) return "commercial";
    return h(B, 0xd15) < 0.3 ? "commercial" : "residential";
  });
  const facility: (FacilityId | undefined)[] = G.blocks.map(() => undefined), sites: string[] = [];
  const to = ([x, z]: HdPt) => (p: CBlock, q: CBlock) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z);
  const set = (B: CBlock | undefined, d: District, f: FacilityId) => { if (!B) throw new Error(`no block left for a ${f}`); district[B.id] = d; facility[B.id] = f; if (f !== "grocery") sites.push(`${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${f}`); };
  const level = G.blocks.filter((B) => info[B.id].plateau && B.inCity && !rrButte(B) && B.anchor && G.drivable(B.anchor.face));
  set(level.splice(level.indexOf(level.slice().sort(to(RR_RENTAL))[0]), 1)[0], "industrial", "rentalLot");
  const pools = [0, 1, 2, 3].map((c) => level.filter((B) => (B.cz < 0 ? 0 : 2) + (B.cx < 0 ? 0 : 1) === c).sort((p, r) => h(p, 0x51e) - h(r, 0x51e)));
  const sizes = pools.map((p) => p.length);
  const next = (c: number) => (pools[c].length ? pools[c] : pools.slice().sort((a, b) => b.length - a.length)[0]).shift();
  const freight = (c: number, ok: (id: FacilityId) => boolean) => { const B = next(c); set(B, "industrial", hdFacility(key, B!.kx, B!.kz, "industrial", 0, ok)); };
  for (const c of RR_DOCKS) freight(c, hdIsDock);
  for (const c of RR_YARDS) freight(c, (id) => !hdIsDock(id) && id !== "rentalLot");
  for (const c of RR_BIG) set(next(c), "commercial", "bigBox");
  notes.push(`level blocks by corner NW NE SW SE: ${sizes.join(" ")}`, `sites: ${sites.join("; ")}`);
  // The groceries take a tractor-trailer's pallets at the kerb: one downtown, the rest over the slopes.
  const shops = G.blocks.filter((B) => near(B, -160, 170, -50, 170)).sort((p, q) => h(p, 0x9e0) - h(q, 0x9e0));
  const grocer = (B: CBlock | undefined) => set(B, "commercial", "grocery");
  grocer(shops.shift());
  for (const p of RR_GROCERIES) grocer(G.blocks.filter((B) => info[B.id].kind === "tier" && !rrButte(B) && !facility[B.id] && !near(B, -160, 170, -270, 170)).sort(to(p))[0]);
  return { district, facility, shops, grocer };
}
// The town drawn flat, as a format-1 city file with its districts, facilities and lots, and the
// blocks' places; its heights by node.
function rrTown() {
  const head = cityById(RR_ID);
  if (!head) throw new Error(`${RR_ID}: not in the catalogue`);
  const F0 = fileOf(head), key = F0.key, D = rrLayout(F0), notes = D.notes, G = new CityGraph();
  D.nodes.forEach((n, i) => G.addNode(n.x, n.z, i, 7000));
  for (const s of D.streets) G.addStreet(s.a, s.b, { inCity: s.role !== "gate" });
  G.finish();
  const ys = D.nodes.map((n) => n.y), heights = new HillGround(G, { heights: ys });
  // (A butte's block is level and takes hand-shaped lots like a sloped one, so its middle stays bare.)
  const info: HdBlock[] = G.blocks.map((B) => ({ kind: hdSloped(G, heights, B) || rrButte(B) ? "tier" : "foot", band: 0, upper: [], lower: [], plateau: isPlateau(G, B, (n) => ys[n]) }));
  const { district, facility, shops, grocer } = rrPlace(G, info, key, notes);
  const tries = G.blocks.map(() => 0), kerbOk = (id: FacilityId) => !hdIsDock(id) && id !== "rentalLot";
  const fileOfTwin = (): CityFile => {
    const nodes: CityFileNode[] = D.nodes.map((n, i) => ({ id: i, x: n.x, z: n.z, k: D.outerOf.includes(i) ? [8000 + D.outerOf.indexOf(i), 8000] : [i, 7000] }));
    const streets: CityFileStreet[] = D.streets.map((s, i) => ({ id: i, a: s.a, b: s.b, ...(s.name ? { name: s.name } : {}), ...(RR_SCENIC.has(s.name) ? { tags: ["scenic" as const] } : {}), ...(s.role === "gate" ? { outside: true as const } : {}) }));
    const blocks: CityFileBlock[] = G.blocks.map((B, i) => {
      const p = insidePoint(B.poly, B.cx, B.cz), q: HdPt = [hdCm(p[0]), hdCm(p[1])];
      const fac = facility[i] ?? hdFacility(key, B.kx, B.kz, district[i], tries[i], info[i].plateau ? () => true : kerbOk);
      return { at: inPoly(B.poly, q[0], q[1]) ? q : p, k: [B.kx, B.kz], district: district[i], facility: fac, ...(info[i].kind === "tier" ? { lots: rrLots(G, heights, B, district[i], key) } : {}) };
    });
    return { format: 1, id: RR_ID, name: F0.name, style: F0.style, key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates: D.gates, blocks, contents: () => null };
  };
  // Every other facility by its district's draw, at the kerb (siteLayout) on every block not on a
  // plateau: a block whose draw is a site off a plateau draws again, and a commercial one turns
  // residential.
  for (let round = 0; ; round++) {
    const P = new CityPlan(key, STYLES[F0.style], key, fileOfTwin());
    let changed = "";
    for (const B of P.graph.blocks) {
      const i = B.id, L = siteLayout(P, B.kx, B.kz);
      if (info[i].plateau || L.kind === "kerb") continue;
      changed += ` ${B.cx.toFixed(0)},${B.cz.toFixed(0)} ${district[i]} ${facilityAt(P, B.kx, B.kz)} ${L.kind}`;
      if (facility[i]) { facility[i] = undefined; grocer(shops.shift()); } else if (district[i] === "commercial") district[i] = "residential"; else tries[i]++;
    }
    if (!changed) break;
    if (round > 40) throw new Error(`facilities never settle at the kerb:${changed}`);
  }
  return { twin: fileOfTwin(), info, ys, D, plaza: -1, key, F0, notes };
}

// ---- What the town keeps -----------------------------------------------------------------------
// A block recipe's footprint in world metres: its `rect`'s corners, a car park's, or its own point.
function rrFoot(r: Recipe): HdPt[] {
  const [x, z, rot] = r.at!, fr = { ox: x, oz: z, rot }, w = (r.w as number | undefined) ?? 0, d = (r.d as number | undefined) ?? 0;
  const [x0, z0, x1, z1] = r.rect as number[] | undefined ?? (r.k === "carPark" ? [-w / 2, -d / 2, w / 2, d / 2] : [(r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0]);
  return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as HdPt[]).map(([u, v]) => frameApply(fr, u, v) as HdPt);
}
// Whether a block's recipe reaches onto land kept for rock. (The boxes of RR_CLEAR are square to the
// axes; the block's own ground lies under the rock.)
function rrOnRock(r: Recipe): boolean {
  if (!r.at || r.k === "ground") return false;
  const q = rrFoot(r), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
  return RR_CLEAR.some((c) => Math.max(...xs) > c[0][0] && Math.min(...xs) < c[2][0] && Math.max(...zs) > c[0][1] && Math.min(...zs) < c[2][1])
    || RR_BUTTES.some((b) => { const [x, z] = rrMiddle(b); return q.some((p) => Math.hypot(p[0] - x, p[1] - z) < RR_FOOT); });
}
// What the rules drafted, cut to what the town can draw: nothing on the land kept for rock, RR_TREES of
// the trees (a planter going with its tree), RR_PARKS car parks a block with a car or two in each, red
// earth with boulders and a tree in place of the others, and no cars in the garages. A butte's block is
// bare earth where a block of shops is paved.
function rrDress(P: CityPlan, C: CityContents) {
  const keep = (x: number, z: number, u: number, v: number) => hash2(Math.round(x * 100 + u * 100), Math.round(z * 100 + v * 100), 0x7ee, 1) < RR_TREES;
  for (const [s, rows] of C.streets) C.streets.set(s, rows.filter((r) => { const [tx, tz] = r.t as [number, number]; return r.k !== "tree" || keep(tx * TILE, tz * TILE, r.x as number, r.z as number); }));
  for (const [b, rows] of C.blocks) {
    const butte = rrButte(P.graph.blocks[b]);
    const parks = rows.filter((r) => r.k === "carPark").map((r) => ({ r, h: hash2(Math.round(r.at![0]), Math.round(r.at![1]), b, 0xca5) })).sort((p, q) => p.h - q.h).slice(0, RR_PARKS).map((p) => p.r);
    C.blocks.set(b, rows.filter((r) => !rrOnRock(r) && ((r.k !== "tree" && r.k !== "planter") || keep(r.at![0], r.at![1], (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0))).flatMap((r): Recipe[] => {
      if (r.k === "ground" && butte) return [{ ...r, c: "grass" }];
      if (r.k === "garage") return [{ ...r, open: false }];
      if (r.k !== "carPark") return [r];
      const [x, z] = r.at!, h = (k: number) => hash2(Math.round(x), Math.round(z), b, 0xca6 + k);
      if (parks.includes(r)) {
        const full = (r.cars as number[]).map((c, i) => ({ c, i })).filter((c) => c.c).sort((p, q) => h(10 + p.i) - h(10 + q.i)).slice(0, h(0) < 0.5 ? 1 : 2);
        return [{ ...r, cars: (r.cars as number[]).map((c, i) => (full.some((f) => f.i === i) ? c : 0)) }];
      }
      const w = r.w as number, d = r.d as number, spot = (k: number) => ({ x: hdCm((h(k) - 0.5) * (w - 4)), z: hdCm((h(k + 1) - 0.5) * (d - 4)) });
      return [
        { k: "ground", at: r.at, pts: [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], top: hdCm(CURB_H + 0.02), c: "grass" },
        ...[1, 4].map((k): Recipe => ({ k: "rock", at: r.at, ...spot(k), r: hdCm(0.8 + h(k + 2)) })),
        { k: "tree", at: r.at, ...spot(7), h: hdCm(4.5 + 2 * h(9)), r: hdCm(1.4 + 0.6 * h(8)), kind: 2, g: Math.floor(h(3) * 3) },
      ];
    }));
  }
}

// ---- The checks --------------------------------------------------------------------------------
// What is wrong with the drafted file, read back as `P`, and what the report says of it: hrCheck's (the
// gates and checks 1 to 8, tools/hillroads.ts); a big-box store or grocery a tractor-trailer serves,
// and one it serves at the kerb; and with `written`, checks 9 to 11 and F1 to F9
// (tools/hilltown.ts) and what the town keeps (rrDress). Those hold after the finishing tools too.
function rrCheck(P: CityPlan, T: ReturnType<typeof rrTown>, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] } {
  const G = P.graph, { problems, facts, deliver: Dh, flat } = hrCheck(P, T, !!written), keys = new Set(Dh.keys.map(([x, z]) => `${x},${z}`));
  const high = G.blocks.filter((B) => keys.has(`${B.kx},${B.kz}`) && T.info[B.id].kind === "tier").length;
  facts.push(`Deliverable blocks ${Dh.keys.length} (flat ${flat.keys.length}), ${high} of them on the slopes or round a butte, ${Dh.tractor.length} to a tractor-trailer.`);
  const pallets = Dh.tractor.filter(([x, z]) => ["bigBox", "grocery"].includes(facilityAt(P, x, z)));
  if (!pallets.length) problems.push("no big-box store or grocery a tractor-trailer can serve");
  if (!pallets.some(([x, z]) => siteLayout(P, x, z).kind === "kerb")) problems.push("no big-box store or grocery where a tractor-trailer stops at the kerb");
  facts.push(`Big-box stores and groceries a tractor-trailer serves: ${pallets.map(([x, z]) => `${x},${z} (${facilityAt(P, x, z)}, ${siteLayout(P, x, z).kind})`).join(" ") || "none"}.`);
  if (!written) return { problems, facts };
  let trees = 0, parks = 0;
  for (const rows of P.contents!.streets.values()) trees += rows.filter((r) => r.k === "tree").length;
  for (const [b, rows] of P.contents!.blocks) {
    const n = rows.filter((r) => r.k === "carPark").length, bad = rows.filter(rrOnRock);
    trees += rows.filter((r) => r.k === "tree").length; parks += n;
    if (n > RR_PARKS) problems.push(`block ${b}: ${n} car parks, at most ${RR_PARKS}`);
    if (rows.some((r) => r.k === "garage" && r.open)) problems.push(`block ${b}: a garage with cars in it`);
    for (const r of bad) problems.push(`block ${b}: a ${r.k} on land kept for rock, at ${rrFoot(r)[0].map((v) => v.toFixed(1)).join(", ")}`);
  }
  facts.push(`${trees} trees and ${parks} car parks.`);
  hdSites(P, problems); hdRoofs(P, problems, facts, hdFieldChecks(P, problems, facts)); hdHouseChecks(P, problems, facts); hdReadBack(P, written, problems);
  return { problems, facts };
}

// Run as a tool: make rockdraft [WRITE=1] [ARGS=--check].
if (/rockdraft\.mjs$/.test(rrProc.argv[1] ?? "")) {
  let T: ReturnType<typeof rrTown> | null = null;
  const town = () => (T ??= rrTown());
  rrProc.getBuiltinModule("node:fs").writeFileSync("build/rockdraft/plan.svg", hrSvg(town()));
  runHillTool({
    id: RR_ID, style: STYLES.desert, tool: "rockdraft", base: "red-rock",
    header: [`// Red Rock, a desert hill town (docs/long-day-cities.md). Written by tools/rockdraft.ts from its spec, which`, `// overwrites it (make rockdraft WRITE=1): change the spec there.`],
    draft: town,
    houses: () => RR_HOUSES,
    clear: RR_CLEAR,
    crag: () => RR_SLOPE_TREES,
    dress: rrDress,
    check: (P, written) => rrCheck(P, town(), written),
    summary: (P, check) => { const G = P.graph; return `${town().F0.name} (${RR_ID}) ${check ? "in the catalogue, checked" : "as drafted"} by tools/rockdraft.ts: ${G.nodes.length} junctions, ${G.streets.length} streets, ${G.blocks.length} blocks.`; },
  });
}
