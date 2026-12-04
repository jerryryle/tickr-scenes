// City v1: a street grid with one 60 m block per chunk. Each chunk owns, in local coordinates,
//   the intersection          [0, 18) x [0, 18)
//   an east-west street        x in [18, 60), z in [0, 18)
//   a north-south street       x in [0, 18),  z in [18, 60)
//   the block                  [18, 60) x [18, 60)
// Streets are four 3 m lanes (two each way) between 3 m sidewalks raised 0.15 m. Traffic keeps
// right: eastbound (+x) uses z in [9, 15) of its street, southbound (+z) uses x in [3, 9).
// Every intersection is signalised (signals.ts). Districts come from CityPlan, and every
// choice is hashed from the seed and the block, so a block is identical whenever it is rebuilt.
import * as THREE from "three@0.187.0";
import { hash2, mulberry32, irange, pick, range } from "./rng.ts";
import { Batch, BATCH, frameApply, PLACED, quadGeometry, toTile } from "./geom.ts";
import { InkBatch } from "./sketch.ts";
import { skCourt, skGarden, skLot, skPark, skPen, skPlanter, skShed, skTower, skWorks, skYard } from "./city-sketch/sketch-buildings-town.ts";
import { skLamp } from "./city-sketch/sketch-street.ts";
import { skEmblem } from "./city-sketch/sketch-trades.ts";
import { CONTENTS, DRAW, drawRecipe, place, seedOf } from "./contents.ts";
import { ppShadowMaterial } from "./city-popup/popup-cards.ts";
import type { Recipe } from "./contents.ts";
import type { Frame2, Quad } from "./geom.ts";
import type { ChunkBuild } from "./chunks.ts";
import { LAMP_SITES, PoolBuilder } from "./atmosphere.ts";
import { truckExtents } from "./truck.ts";
import type { TruckModel } from "./truck.ts";
import { BAY, facadeBox, setFacadeChunk } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { vicBackYard, vicCorner, vicLot, vicPark, vicPlanter, vicShed, vicSquare, vicTower, vicWorks, vicYard } from "./city-victorian/victorian-buildings-town.ts";
import { vicLamp } from "./city-victorian/victorian-street.ts";
import { registerTradeSpins, storyEmblem } from "./city-storybook/storybook-trades.ts";
import { storyLamp, bunting, storyTower, storyFountain, storyLotBuilding, storyWorks, storyYard, storyPavilion, storyGarden, storyShed } from "./city-storybook/storybook-buildings-town.ts";
import { PAVE_ASPHALT } from "./paving.ts";
import { storyScarf } from "./city-storybook/storybook-street.ts";
import type { FacadeBand } from "./facade.ts";
import { buildSignals, buildStopSigns, constableSpot, signalPoles, stopSignPosts, STOP_PLATE } from "./signals.ts";
import { PlateSet, facilitySign, marquee, signAtlas, SignAtlas } from "./signs.ts";
import { boatAt, BOAT_PAINTS, boatSize } from "./boats.ts";
import type { BoatKind } from "./boats.ts";
import { buildGarage, GARAGE_DOOR } from "./garage.ts";
import { buildInterchange } from "./interchange.ts";
import { GARAGE_H } from "./route.ts";
import { buildFreewayStreet, FW_HALF } from "./freeway.ts";
import { buildCableTracks, buildElevated, buildTownSquare, DC, fireEscape, flagpole, PAVEMENT, pavementObstacle, PK, billboardSpot, drawBillboard, shopNeon, waterTower, FURNITURE } from "./decor.ts";
import type { FurnitureItem } from "./decor.ts";
import { facilityAt, hasSign, LOT_STALL_REAR, LOT_TRACTOR_N, siteLayout, wideDoor } from "./facilities.ts";
import type { DockLayout, LotLayout, SiteLayout, StandLayout } from "./facilities.ts";
import type { SignMesh, SignStyle } from "./signs.ts";
import { BLOCK, STREET, CURB_H, LOT_TOP } from "./grid.ts";
import { angleDiff, CityGraph, clipHalf, inPoly, polyDist, sidewalkCorner } from "./citygraph.ts";
import type { CBlock, CNode, CStreet } from "./citygraph.ts";
import { insideCity } from "./citylimits.ts";
import { C, CS, setCityStyle } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { FRONT_NODE, RIGHT, frontPt, inset, shade, slab } from "./shapes.ts";
import type { Rect } from "./shapes.ts";
import { CityPlan } from "./cityplan.ts";
import type { District } from "./cityplan.ts";
import { BEACH_W, DOOR_H, DOOR_HALF, DOOR_SPOTS, FACE_OF, PIER, PILE, PLAIN_FRONT, SAND, SAND_WET, SEA_Y, WIDE_DOOR_H, WIDE_DOOR_HALF, awning, bladeSign, cityTree, cm2, doorSpot, drawTree, flatRoof, frameRot, frontRect, fspan, inTile, modernPave, plantTree, popupLamp, roadTag, sbPave, signQuad, streetFrontage, walkTag } from "./citykit.ts";
import type { Frontage } from "./citykit.ts";
import { buildPlaza, buildStreet } from "./citystreets.ts";
import { buildCommercial, buildDowntown, buildIndustrial, buildPark, buildResidential, buildStand, rectFrom, rectOf, standKeepOut } from "./districts.ts";
import { buildOutskirts } from "./outskirts.ts";
import { popupCardMaterial, popupLayout } from "./citypopup.ts";
import { buildDockSite } from "./docksite.ts";
import type { KerbDoor } from "./doors.ts";
import { SPOT, entranceDoor, overPaintedDoor, paintedDoorWalls, paintedDoorsAlong } from "./doors.ts";

const LANE_EAST_OUTER = 13.5; // local z of the eastbound kerb lane's centre

export interface CityMaterials { ground: THREE.Material; solid: THREE.Material; lamp: THREE.Material }
// Parked trucks for a rental lot, in chunk-local coordinates (main.ts bakes them from the real
// truck models; absent in tests).
export interface StallPose { model: TruckModel; x: number; z: number; h: number; toon?: number; carriage?: number }   // (fleet.ts describes toon and carriage)
export type FleetBuilder = (stalls: StallPose[]) => THREE.Object3D | null;

// Everything a city tile is made of, as batches (`takeSlot` null: no sign atlas use, for
// probes): the intersections, streets and blocks the street graph anchors in it (citygraph.ts),
// each drawn in its own frame, and the countryside's land where the tile has no city block.
function cityBatches(plan: CityPlan, cx: number, cz: number, takeSlot: ((text: string, style: SignStyle) => ReturnType<SignAtlas["uv"]> | null) | null) {
  const seed = plan.seed, G = plan.graph, T = G.tile(cx, cz), ox = cx * BLOCK, oz = cz * BLOCK;
  setCityStyle(plan.style);
  const ground = new Batch(), solid = new Batch(), lamps = new Batch();
  const rnd = mulberry32(Math.floor(hash2(cx, cz, seed, 99) * 4294967296));
  setFacadeChunk(cx, cz, seed);
  const district = plan.district(cx, cz);
  const plates = takeSlot ? new PlateSet() : null;
  const city = T.blocks.map((b) => G.blocks[b]).filter((b) => b.inCity), water = T.blocks.map((b) => G.blocks[b]).filter((b) => b.water);
  PLACED.frames.length = 0; PLACED.trees.length = 0; PLACED.foot.length = 0; PLACED.lots.length = 0;
  Object.assign(DC, { takeSlot, stalls: [], plates, lamps, ink: new InkBatch(), pp: null, quads: [], ads: false, mquads: [], roofs: [], fac: city.length ? facilityAt(plan, city[0].kx, city[0].kz) : "residence", plan, cx, cz, pools: new PoolBuilder(), lampSites: [] as number[] });
  CONTENTS.ox = ox; CONTENTS.oz = oz;
  for (const n of T.nodes) buildNode(ground, solid, lamps, plan, G.nodes[n], ox, oz, plates);
  // (Each owner's recipes afresh each time its tile is built: a probe build of the tile makes the same.)
  const own = (o: string, tiled = false) => { CONTENTS.owner = o; CONTENTS.tile = tiled ? [cx, cz] : null; CONTENTS.out?.delete(o); };
  for (const sid of T.streets) { own(`s${sid}@${cx},${cz}`, true); buildStreetPart(ground, solid, plan, G.streets[sid], ox, oz, city.length ? district : "residential", rnd); }
  // (A city that lists its contents: the streets' and the countryside's items standing in this tile.)
  if (plan.contents) for (const r of plan.contents.tiles.get(`${cx},${cz}`) ?? []) {
    PAVEMENT.tag = r;   // (what drew its obstacles, for tools/clearstops.ts)
    try { drawRecipe(r, ground, solid, (f, fn) => inFrame(f, [ground, solid, lamps], fn)); } finally { PAVEMENT.tag = null; }
  }
  let stalls: StallPose[] = [], site: SiteLayout = { kind: "kerb" } as SiteLayout;
  for (const b of city) { own(`b${b.id}`); ({ stalls, site } = buildBlockPart(ground, solid, plan, b, ox, oz, rnd, takeSlot)); }
  own(`o@${cx},${cz}`, true);
  for (const id of G.blocksOver(cx, cz)) { const b = G.blocks[id]; if (b.water) { buildRiver(ground, b, ox, oz); buildBoats(solid, b, ox, oz, plan.dressing, G); } }
  // (Not inside the city's limits, nor where the tile lies inside a block anchored in another
  // tile: a big block, or a river's stretch, drawn whole from there.)
  if (plan.shore.length) buildShore(ground, solid, plan, ox, oz);
  // (Outside the town's land, or where its edge crosses the tile: its land is inside the town's
  // outer edge, citygraph.ts outer, and off the sea.)
  const O = plan.outline, outer = plan.graph.outer, inLand = (x: number, z: number) => !!outer && inPoly(outer, x, z) && !O.inSea(x, z);
  if (!insideCity(cx, cz) || ![[1, 1], [BLOCK - 1, 1], [1, BLOCK - 1], [BLOCK - 1, BLOCK - 1], [BLOCK / 2, BLOCK / 2]].every(([x, z]) => inLand(ox + x, oz + z))) buildOutskirts(ground, solid, plan, cx, cz, rnd);
  return { ground, solid, lamps, stalls, district, site };
}

// A part drawn in its own frame `f` (tile-local): what it adds to the batches and to the chunk's
// other lists (signs, plates, lamps, light pools, the probes' obstacles) is turned and moved into
// place afterwards.
function inFrame(f: Frame2, bs: Batch[], fn: () => void) {
  if (f.ox === 0 && f.oz === 0 && f.rot === 0) { fn(); return; }
  const marks = bs.map((b) => b.mark()), i0 = DC.ink.mark(), q0 = DC.quads.length, m0 = DC.mquads.length, p0 = DC.plates?.quads.length ?? 0, l0 = DC.lampSites.length;
  const pl0 = DC.pools.mark(), r0 = PAVEMENT.out?.length ?? 0, x0 = PAVEMENT.boxes?.length ?? 0, k0 = PAVEMENT.keep?.length ?? 0, roofs0 = DC.roofs.length;
  PLACED.frames.push(f);
  try { fn(); } finally { PLACED.frames.pop(); }
  bs.forEach((b, i) => b.transformFrom(marks[i], f));
  DC.ink.transformFrom(i0, f);
  const tq = (q: Quad) => { [q.x, q.z] = frameApply(f, q.x, q.z); q.rotY = (q.rotY ?? 0) + f.rot; };
  for (let i = q0; i < DC.quads.length; i++) tq(DC.quads[i]);
  for (let i = m0; i < DC.mquads.length; i++) tq(DC.mquads[i]);
  if (DC.plates) for (let i = p0; i < DC.plates.quads.length; i++) tq(DC.plates.quads[i]);
  for (let i = l0; i < DC.lampSites.length; i += 3) [DC.lampSites[i], DC.lampSites[i + 2]] = frameApply(f, DC.lampSites[i], DC.lampSites[i + 2]);
  DC.pools.transformFrom(pl0, f);
  const R = PAVEMENT.out;
  if (R) for (let i = r0; i < R.length; i += 4) [R[i], R[i + 1]] = frameApply(f, R[i], R[i + 1]);
  const K = PAVEMENT.keep;
  if (K) for (let i = k0; i < K.length; i += 3) [K[i], K[i + 1]] = frameApply(f, K[i], K[i + 1]);
  const X = PAVEMENT.boxes;
  if (X) for (let i = x0; i < X.length; i += 4) {
    const c = [frameApply(f, X[i], X[i + 1]), frameApply(f, X[i + 2], X[i + 1]), frameApply(f, X[i], X[i + 3]), frameApply(f, X[i + 2], X[i + 3])];
    X[i] = Math.min(...c.map((p) => p[0])); X[i + 1] = Math.min(...c.map((p) => p[1])); X[i + 2] = Math.max(...c.map((p) => p[0])); X[i + 3] = Math.max(...c.map((p) => p[1]));
  }
  DC.roofs.length = roofs0;   // (a part's roofs are its own: billboards go up within it)
}

// A site's 42 m square on a block's anchor (the grid's block frontage a 9..51, n 0..42, `delta`
// along the anchor's face), world x, z.
export function siteSquare(G: CityGraph, anchor: { face: number; delta: number }): [number, number][] {
  return [[9, 0], [51, 0], [51, 42], [9, 42]].map(([a, n]) => { const P = G.facePt(anchor.face, a + anchor.delta, n); return [P.x, P.z] as [number, number]; });
}
// A block's ground round a site's square (`keep`, convex): the block less the square, as pieces
// (past each of the square's sides in turn, what is left of the block beyond it), and the part
// of the block inside the square.
export function lotGround(poly: [number, number][], keep: [number, number][]) {
  let kx = 0, kz = 0; for (const [x, z] of keep) { kx += x / keep.length; kz += z / keep.length; }
  const pieces: [number, number][][] = [];
  let rest = poly;
  for (let i = 0; i < keep.length && rest.length >= 3; i++) {
    const [ax, az] = keep[i], [bx, bz] = keep[(i + 1) % keep.length];
    let nx = bz - az, nz = -(bx - ax); if (nx * (kx - ax) + nz * (kz - az) > 0) { nx = -nx; nz = -nz; }   // (pointing out of the square)
    const c = nx * ax + nz * az, out = clipHalf(rest, -nx, -nz, -c);
    if (out.length >= 3) pieces.push(out);
    rest = clipHalf(rest, nx, nz, c);
  }
  return { pieces, inside: rest };
}
// A flat polygon slab from y0 up to y1 (its top and its sides), its corners in order.
// A polygon drawn d (2 cm) inside its edges: each edge moved in by d, its corners where the moved
// edges meet.
function pullIn(poly: [number, number][], d = 0.02): [number, number][] {
  const n = poly.length;
  let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sgn = A > 0 ? 1 : -1;
  // (The inward normal of the edge from corner i to the next.)
  const nrm = (i: number) => { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n], l = Math.hypot(x1 - x0, z1 - z0) || 1; return [-(z1 - z0) / l * sgn, (x1 - x0) / l * sgn]; };
  return poly.map(([x, z], i) => {
    const a = nrm((i + n - 1) % n), b = nrm(i), k = 1 + a[0] * b[0] + a[1] * b[1];
    return k < 0.2 ? [x + b[0] * d, z + b[1] * d] : [x + (a[0] + b[0]) / k * d, z + (a[1] + b[1]) / k * d];
  });
}

// An intersection (tile-local, about its node): its asphalt, sidewalk corners between its arms
// (the sidewalk running on straight across where no street leaves), and its signals.
function buildNode(g: Batch, solid: Batch, lamps: Batch, plan: CityPlan, n: CNode, ox: number, oz: number, plates: PlateSet | null) {
  const G = plan.graph, A = n.arms, cx = n.x - ox, cz = n.z - oz;
  if (A.length >= 2) {
    // Points at distance `t` along arm i, `o` to its right (negative: left).
    const pt = (i: number, t: number, o: number): [number, number] => { const h = A[i].h; return [cx + Math.cos(h) * t + Math.sin(h) * o, cz - Math.sin(h) * t + Math.cos(h) * o]; };
    const ring: [number, number][] = [];
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length, si = G.streets[A[i].street], sj = G.streets[A[j].street];
      const ri = si.half - si.kerb, rj = sj.half - sj.kerb;
      ring.push(pt(i, A[i].mouth, ri), pt(i, A[i].mouth, -ri));
      // The sidewalk between them, out to each street's mouth (where its own sidewalk starts), at
      // any angle, on the outside of a bend too: round the corner where the kerb lines meet (the
      // asphalt's corner) and the sidewalks' backs (the block's); or straight on across, with its
      // kerb (citygraph.ts sidewalkCorner).
      const sc = sidewalkCorner(G, n, i), local = sc.pts.map(([x, z]): [number, number] => [x - ox, z - oz]);
      // (A Victorian corner's flags run along its first street: victorian-street.ts applySetts; a
      // storybook corner's scales too: storybook-street.ts applyCandyPaving; and a modern corner's
      // concrete slabs: paving.ts applyModernPaving.)
      g.aux.set(Math.cos(A[i].h), -Math.sin(A[i].h), walkTag());
      // (The sketch city's corner: its kerb's top edge inked round, sketch-street.ts.)
      if (CS.sketch) DC.ink.poly(local.map(([x, z]) => [x, CURB_H + 0.006, z]), true);
      if (sc.corner) {
        ring.push(local[5]);
        slab(g, local, 0, CURB_H, C.sidewalk, true);
        g.aux.set(0, 0, -1);
      } else {
        const [a, , , d] = local;
        slab(g, local, 0, CURB_H, C.sidewalk, true);
        g.aux.set(0, 0, -1);
        const e0 = pt(i, A[i].mouth, -ri - 0.25), e1 = pt(j, A[j].mouth, rj + 0.25);
        slab(g, [a, e0, e1, d], CURB_H + 0.004, CURB_H + 0.012, C.curb);
      }
    }
    // (The Victorian city's is laid in setts, in courses across its first arm: victorian-street.ts
    // applySetts; the storybook's in candy cobbles: storybook-street.ts applyCandyPaving; a modern
    // city's is asphalt: paving.ts applyModernPaving.)
    g.aux.set(Math.cos(A[0].h), -Math.sin(A[0].h), roadTag());
    for (let i = 1; i < ring.length; i++) g.tri(cx, 0, cz, ring[i - 1][0], 0, ring[i - 1][1], ring[i][0], 0, ring[i][1], C.asphalt, undefined, true);
    g.tri(cx, 0, cz, ring[ring.length - 1][0], 0, ring[ring.length - 1][1], ring[0][0], 0, ring[0][1], C.asphalt, undefined, true);
    g.aux.set(0, 0, -1);
  }
  buildSignals(solid, lamps, G, n, ox, oz, plan.seed, plates, !!CS.storybook, !!CS.victorian, CS.sketch ? DC.ink : null, !!CS.popup);
  // (A Victorian junction's constable stands in its gas light, and the walkers keep round him.)
  if (CS.victorian && n.control === "signal" && !signalPoles(G, n).length) {
    const c = constableSpot(G, n);
    DC.lampSites.push(c.x - ox, CURB_H + 4.4, c.z - oz);
    pavementObstacle(c.x - ox, c.z - oz, 0.4);
  }
  buildStopSigns(solid, G, n, ox, oz, !!CS.storybook, !!CS.victorian, CS.sketch ? DC.ink : null, !!CS.popup);
  // (Their poles and posts, for the driver's walks and the street life.)
  for (const p of signalPoles(G, n)) pavementObstacle(p.px - ox, p.pz - oz, 0.16);
  for (const [x, z] of stopSignPosts(G, n).values()) pavementObstacle(x - ox, z - oz, 0.05);
}

// A street between two intersections (tile-local), drawn by buildStreet in the street's own
// frame: local (9, 9) its first node's centre, x along it, z to its right. (An east-west or
// north-south street draws in the tile's own axes, as the grid always did.)
// How far an elevated line's or cable car's street draws on past its end `end` (0: n0, 1: n1): where
// the line bends on into another street of the same kind there, enough to close the bend's outside
// at half-width w (and a hair more); where it ends, on over the junction (as the grid's lines do).
function lineExt(G: CityGraph, st: CStreet, end: 0 | 1, tag: "elevated" | "cable" | "freeway", w: number) {
  const N = G.nodes[end === 0 ? st.n0 : st.n1], hOut = end === 0 ? G.dedgeStartH(st.id * 2 + 1) + Math.PI : G.dedgeEndH(st.id * 2);
  for (const a of N.arms) {
    if (a.street === st.id || !G.streets[a.street].tags[tag]) continue;
    const turn = Math.abs(angleDiff(a.h - hOut)), o = G.streets[a.street];
    // (Meeting the grid's own: a freeway's straight, drawn a block from 9 m short of its node, as
    // buildFreewayStreet does on the grid: on over the junction to it.)
    const gridOwn = tag === "freeway" && (Math.abs(angleDiff(o.h0)) < 1e-9 || Math.abs(angleDiff(o.h0 + Math.PI / 2)) < 1e-9);
    return Math.max(gridOwn ? 9 : 0, w * Math.tan(Math.min(turn, 1.2) / 2) + 0.15);
  }
  return 9;
}
// The signal poles and stop sign posts of the junctions at either end that stand on street st's
// sidewalks (signals.ts), for its furniture and street trees to keep clear of: whether on the
// right of the way from n0 to n1, how far along (from n0), and how far each way along they reach (a
// pole's radius, a stop sign's half width).
function junctionPosts(G: CityGraph, st: CStreet): { right: boolean; s: number; r: number }[] {
  const out: { right: boolean; s: number; r: number }[] = [];
  const put = (x: number, z: number, r: number) => {
    const [s, o] = G.toStreet(st.id, x, z);
    if (s > 0 && s < st.len && Math.abs(o) >= st.half - st.kerb && Math.abs(o) <= st.half) out.push({ right: o > 0, s, r });
  };
  for (const n of [G.nodes[st.n0], G.nodes[st.n1]]) {
    for (const p of signalPoles(G, n)) put(p.px, p.pz, 0.16);
    for (const [x, z] of stopSignPosts(G, n).values()) put(x, z, STOP_PLATE);
  }
  return out;
}
// A street's furniture as its city file lists it (cityfile.ts), for each side in the street's
// frame (lo: across < 9, the street's right looking from its first node to its second on a
// north-south grid street, its left on any other), each piece at 9 + its distance along; null for
// a generated city, whose furniture is placed as it is drawn (decor.ts streetFurniture).
const FURNITURE_KIND: Record<string, number> = { hydrant: PK.hydrant, trash: PK.trash, bench: PK.bench, mailbox: PK.mailbox, news: PK.news, meter: PK.meter, shelter: PK.shelter, rack: PK.rack };
function fileFurniture(plan: CityPlan, st: CStreet, axis: 0 | 1): [FurnitureItem[], FurnitureItem[]] | null {
  const F = plan.full?.streets[st.id];
  if (!F) return null;
  const lo: FurnitureItem[] = [], hi: FurnitureItem[] = [], loSide = axis === 1 ? "r" : "l";
  for (const [kind, side, at] of F.furniture ?? []) (side === loSide ? lo : hi).push([FURNITURE_KIND[kind], 9 + at]);
  return [lo, hi];
}
function buildStreetPart(g: Batch, s: Batch, plan: CityPlan, st: CStreet, ox: number, oz: number, district: District, rnd: Rand) {
  const G = plan.graph, A = G.nodes[st.n0];
  const mA = G.armOut(st.id * 2).mouth, mB = G.armIn(st.id * 2).mouth;
  const south = Math.abs(angleDiff(st.h0 + Math.PI / 2)) < 1e-9, east = Math.abs(angleDiff(st.h0)) < 1e-9;
  const axis: 0 | 1 = south ? 1 : 0, rot = south || east ? 0 : st.h0;
  const [rx, rz] = frameApply({ ox: 0, oz: 0, rot }, 9, 9);
  const f: Frame2 = { ox: A.x - ox - rx, oz: A.z - oz - rz, rot };
  // The faces either side: `hi` across (z > 9 in the street's frame; east of a north-south street's x), `lo` the other.
  const fwd = st.id * 2, back = fwd + 1, [loFace, hiFace] = axis === 1 ? [fwd, back] : [back, fwd];
  const front = (face: number): Frontage => {
    const b = G.faceBlock[face], side = G.sideOf(face);
    return b >= 0 && G.blocks[b].inCity ? streetFrontage(plan, G.blocks[b].kx, G.blocks[b].kz, side) : PLAIN_FRONT(side);
  };
  const along = (face: number) => (a: number) => (face === fwd ? 9 + a : 9 + st.len - a);
  // Water either side: a bridge (both), or a quay (one).
  // (The sea too: a face with no block that looks out over it, outline.ts.)
  const water = (face: number) => { const b = G.faceBlock[face]; if (b >= 0) return G.blocks[b].water; if (plan.outline.sea === null) return false; const p = G.facePt(face, st.len / 2, 8); return plan.outline.inSea(p.x, p.z); };
  // Downtown and commercial kerbs the truck can stop at have a loading zone at the middle of the
  // side, where it stops (journey.ts: centred on the side): not by a driveway.
  const zone = (face: number) => {
    const b = G.faceBlock[face], B = b >= 0 ? G.blocks[b] : null;
    if (!B || !B.inCity || B.water || !G.drivable(face) || front(face).drive) return null;
    const dd = plan.district(B.kx, B.kz);
    return dd === "downtown" || dd === "commercial" ? along(face)((G.faceA0(face) + G.faceA1(face)) / 2) : null;
  };
  // Features along it: an elevated line, a cable car's tracks, the freeway overhead (on the old grid's axes).
  const gridAxis = south || east;
  const fw = gridAxis && plan.freewayStreet(axis, A.kx, A.kz);
  // (An organic town's freeway round its curve: its own streets, at any angle, tagged.)
  const fwCurve = !fw && !!st.tags.freeway && axis === 0;
  const ic = fw ? plan.interchangeStreet(axis, A.kx, A.kz) : null;
  FURNITURE.street = st.id;
  inFrame(f, [g, s, DC.lamps], () => {
    buildStreet(g, s, axis, district, rnd, front(loFace), front(hiFace), along(loFace), along(hiFace), 9 + mA, 9 + st.len - mB,
      { el: !!st.tags.elevated && axis === 0, fw: !!fw || fwCurve, icClear: ic?.clear ?? null, oneway: st.oneway, ring: !!st.ring, loading: [zone(loFace), zone(hiFace)], wet: [water(loFace), water(hiFace)], median: plan.avenueMedian(st, district) && !front(loFace).drive && !front(hiFace).drive, salt: st.id * 31 + plan.seed,
        posts: junctionPosts(G, st), furniture: fileFurniture(plan, st, axis) });
    // (Node to node, a little on past each end where the line bends on along the next street, so the
    // two close up on the outside of the bend; at the line's end, on over the junction as on the grid.)
    if (st.tags.elevated && axis === 0) buildElevated(s, 9 - lineExt(G, st, 0, "elevated", 4.6), 9 + st.len + lineExt(G, st, 1, "elevated", 4.6));
    if (st.tags.cable) { if (axis === 1) buildCableTracks(g); else buildCableTracks(g, 9 - lineExt(G, st, 0, "cable", 3), 9 + st.len + lineExt(G, st, 1, "cable", 3)); }
    if (fwCurve) buildFreewayStreet(g, 0, null, null, 9 - lineExt(G, st, 0, "freeway", FW_HALF + 0.4), 9 + st.len + lineExt(G, st, 1, "freeway", FW_HALF + 0.4), frameRot());
    if (fw) {
      const F = plan.freewayFrame!;
      const gantry = ic?.gantry != null && DC.plates ? { at: ic.gantry, face: ic.face, k: ic.k, text: `EXIT ${F.exitNo} · ${F.name} CENTER`, other: `I-${F.route} ${F.wayOut}`, plates: DC.plates } : null;
      buildFreewayStreet(g, axis, ic ? { a0: ic.open[0], a1: ic.open[1], k: ic.k } : null, gantry, 0, BLOCK, frameRot());
    }   // (the ground batch: the truck's see-through spotlight leaves it be)
  });
}

// A block of any shape (tile-local): its ground, then lots along each face, each a building of
// its district drawn in the face's frame (its frontage at the back of the sidewalk, as on the
// grid, so the door probe finds it), and what is left in the middle a yard or garden. Faces are
// lotted longest first, so where two meet at a corner the longer one gets it; a lot must fit inside
// the block and clear of the others.
const LOT_DEPTH: Record<District, number> = { downtown: 15, commercial: 13, residential: 11, industrial: 17, park: 0 };
const LOT_WIDTH: Record<District, [number, number]> = { downtown: [16, 26], commercial: [8, 14], residential: [9, 12], industrial: [18, 30], park: [0, 0] };
// `keep`: an area (a site's square, tile-local) the lots keep out of; their ground is laid round
// it, leaving the site's own ground (at street level) to show.
function buildLots(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand, keep: [number, number][] | null = null) {
  const G = plan.graph, poly = blk.poly.map(([x, z]) => [x - ox, z - oz] as [number, number]);
  const groundC = district === "residential" || district === "park" ? CS.grass : CS.pavers;
  // (Their ground drawn 2 cm in from its edges, and a cm under a district's or a site's own ground
  // laid over it: where they met the kerb, a site's yard or that ground in one plane, upright or
  // flat, they flickered.)
  const top = LOT_TOP - 0.01;
  if (blk.id === plan.plaza) { place("ground", { pts: cmPts(pullIn(poly)), top, c: "pavers" }, g, s, rnd); place("plaza", { pts: cmPts(poly) }, g, s, rnd); return; }
  for (const piece of keep ? lotGround(poly, keep).pieces : [poly]) place("ground", { pts: cmPts(pullIn(piece)), top, c: groundC === CS.grass ? "grass" : "pavers" }, g, s, rnd);
  // A park: trees scattered clear of the edges, and (when a facility has its door here) a
  // pavilion on each side.
  const pavilions = district === "park" && hasSign(DC.fac);
  // (A Victorian park is laid out, railed and walked: victorian-buildings-town.ts vicPark.)
  if (district === "park" && CS.victorian && !keep) place("vicPark", { pts: cmPts(pullIn(poly, 0.3)) }, g, s, rnd);
  // (A sketch city's park has a path looping round it: sketch-buildings-town.ts skPark.)
  if (district === "park" && CS.sketch && !keep) place("skPark", { pts: cmPts(pullIn(poly, 0.3)) }, g, s, rnd);
  if (district === "park") {
    for (let k = 0; k < Math.floor(blk.area / 90); k++) {
      const x = blk.cx - ox + range(rnd, -25, 25), z = blk.cz - oz + range(rnd, -25, 25);
      if (inPoly(poly, x, z) && polyDist(poly, x, z) > (pavilions ? 12 : 3) && !(keep && (inPoly(keep, x, z) || polyDist(keep, x, z) < 3))) plantTree(s, x, CURB_H, z, range(rnd, 5, 8), range(rnd, 1.5, 2.3), pick(rnd, CS.trees.greens), rnd);
    }
    if (!pavilions) return;
  }
  const depth = pavilions ? 6 : LOT_DEPTH[district], [w0, w1] = pavilions ? [7, 9] : LOT_WIDTH[district], hs = plan.downtownHeight(blk.kx, blk.kz);
  // (corner: a Victorian corner lot's building's outline, in its face's frame: vicCorners below.)
  type Lot = { f: number; a0: number; a1: number; d: number; pts: [number, number][]; floors?: number; wall?: number; corner?: [number, number][] };
  const lots: Lot[] = [];
  const corners = (f: number, a0: number, a1: number, d: number) => [[a0, 0.3], [a1, 0.3], [a1, d], [a0, d]].map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x - ox, p.z - oz] as [number, number]; });
  const overlaps = (p: [number, number][], q: [number, number][]) => {
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], nx = bz - az, nz = -(bx - ax);
      const pr = (R: [number, number][]) => R.map(([x, z]) => x * nx + z * nz);
      const A = pr(p), B = pr(q);
      if (Math.max(...A) <= Math.min(...B) + 0.05 || Math.max(...B) <= Math.min(...A) + 0.05) return false;
    }
    return true;
  };
  const faces = blk.faces.slice().sort((p, q) => (G.faceA1(q) - G.faceA0(q)) - (G.faceA1(p) - G.faceA0(p)) || p - q);
  // A cul-de-sac (a close) into a big block where people live, in about half of those with room:
  // off the middle of its longest side, a lane in to a turning circle, and houses round it facing
  // in. Its lane's span of that side has no lot. (The Victorian, storybook and sketch cities have
  // none: a turning circle is a suburb's.)
  const close = district === "residential" && !keep && !CS.victorian && !CS.storybook && !CS.sketch ? closeOf(G, blk, poly, ox, oz, faces[0], plan.seed) : null;
  // (A lot that won't fit is tried shallower, then narrower; a park's pavilion goes mid-side.)
  const tryLot = (f: number, a0: number, a1: number, d: number) => {
    for (const k of [1, 0.65, 0.4]) {
      const pts = corners(f, a0, a1, Math.max(5, d * k));
      if (pts.every(([x, z]) => inPoly(poly, x, z)) && !lots.some((l) => overlaps(l.pts, pts)) && !(keep && overlaps(keep, pts))) { lots.push({ f, a0, a1, d: Math.max(5, d * k), pts }); return true; }
    }
    return false;
  };
  // A Victorian street is built up to its corners (vicCorners): its shops, offices and houses here,
  // its industry and its parks' pavilions as any other city's.
  const vicCorners = CS.victorian && !keep && (district === "residential" || district === "commercial" || district === "downtown");
  if (vicCorners) {
    // A corner where the block's side turns 15° to 125° between two straight streets is one
    // building fronting both (vicCorner). Its lot is bounded by the two streets and by two lines
    // square to them, each as far from the other street as the district's lots are deep, so the
    // rows on both streets end square against it. The rest of each side is cut into lots that fill
    // it: from corner to corner, to the corner itself where it turns too little to leave the
    // corner's lot 4 m along both streets, or to the node's line where it runs straight on past a
    // street opening opposite.
    const F = blk.faces, k = F.length, at = (f: number, a: number, n: number) => { const P = G.facePt(f, a, n); return [P.x - ox, P.z - oz] as [number, number]; };
    // (Point (a, n) of face f in face g's frame, past g's ends too, as CityGraph.toFace is not; and
    // the a along f's line n = n1 where g's n is n2.)
    const onG = (g: number, f: number, a: number, n: number): [number, number] => {
      const P = G.facePt(f, a, n), O = G.facePt(g, 0, 0), A = G.facePt(g, 1, 0), N = G.facePt(g, 0, 1), dx = P.x - O.x, dz = P.z - O.z;
      return [dx * (A.x - O.x) + dz * (A.z - O.z), dx * (N.x - O.x) + dz * (N.z - O.z)];
    };
    const meet = (f: number, n1: number, g: number, n2: number) => { const v0 = onG(g, f, 0, n1)[1]; return (n2 - v0) / (onG(g, f, 1, n1)[1] - v0); };
    const s0 = F.map((f) => G.faceA0(f) + 0.5), s1 = F.map((f) => G.faceA1(f) - 0.5), byStart = F.map(() => false), byEnd = F.map(() => false);
    for (let i = 0; i < k; i++) {
      const f = F[i], j = (i + 1) % k, g = F[j];
      if (G.streets[f >> 1].k !== 0 || G.streets[g >> 1].k !== 0) continue;
      const turn = angleDiff(G.facePt(g, 0, 0).h - G.facePt(f, 0, 0).h);
      if (Math.abs(turn) < 0.26) { s1[i] = G.faceLen(f) - 0.3; s0[j] = 0.3; continue; }
      if (turn > 0 || turn < -2.18) continue;
      const aC = meet(f, 0.3, g, 0.3), aCg = onG(g, f, aC, 0.3)[0];
      const af = meet(f, depth, g, depth), ag = onG(g, f, af, depth)[0], pts = [at(f, af, 0.3), at(f, aC, 0.3), at(g, ag, 0.3), at(f, af, depth)];
      if (aC - af < 4 || ag - aCg < 4) { s1[i] = aC - 0.05; s0[j] = aCg + 0.05; continue; }
      if (af < s0[i] || ag > s1[j] || !pts.every(([x, z]) => inPoly(poly, x, z)) || lots.some((l) => overlaps(l.pts, pts))) continue;
      // (The building's outline: its fronts 0.4 in from the streets' pavements, its walls 4 cm off
      // the rows' lot lines, as a row's buildings stand, vicLot.)
      const fa = af + 0.04, n0 = onG(g, f, fa, 0)[0], nq = (ag - 0.04 - n0) / (onG(g, f, fa, 1)[0] - n0);
      const corner = [[fa, nq], onG(f, g, ag - 0.04, 0.4), [meet(f, 0.4, g, 0.4), 0.4], [fa, 0.4]].map(([a, n]) => [cm2(a), cm2(n)] as [number, number]);
      lots.push({ f, a0: af, a1: aC, d: depth, pts, corner });
      s1[i] = af; s0[j] = ag; byEnd[i] = byStart[j] = true;
    }
    for (let i = 0; i < k; i++) {
      const f = F[i], L = s1[i] - s0[i];
      if (L < 3.5) continue;
      const n = Math.max(1, Math.round(L / ((w0 + w1) / 2))), ws = Array.from({ length: n }, () => range(rnd, w0, w1)), sum = ws.reduce((t, w) => t + w, 0);
      let a = s0[i];
      ws.forEach((w, m) => {
        const a1 = a + w * L / sum, d = depth * range(rnd, 0.8, 1.1), first = m === 0, last = m === n - 1;
        // (No deeper than a corner's lot beside it; one that won't fit, as against a row round a
        // corner with no corner building, is tried shorter at that end.)
        const dd = (first && byStart[i]) || (last && byEnd[i]) ? Math.min(d, depth) : d;
        for (let t = 0; t <= 3 && !tryLot(f, a + (first ? t : 0), a1 - (last ? t : 0), dd); t++);
        a = a1;
      });
    }
  }
  if (!vicCorners) for (const f of faces) {
    const A0 = G.faceA0(f), A1 = G.faceA1(f);
    if (pavilions) { const m = (A0 + A1) / 2, w = range(rnd, w0, w1); tryLot(f, m - w / 2, m + w / 2, depth); continue; }
    let a = A0 + 0.5;
    while (a + w0 <= A1 - 0.5) {
      const w = Math.min(range(rnd, w0, w1), A1 - 0.5 - a), d = depth * range(rnd, 0.8, 1.1);
      if (close && f === close.f && a + w > close.m - 5 && a < close.m + 5) { a = close.m + 5; continue; }
      // (Where it won't fit, as against a lot round a corner, narrower; failing that, a little on.)
      const fitW = [w, w * 0.66, w * 0.45].find((ww) => (ww === w || ww >= 5) && tryLot(f, a, a + ww, d));
      a += fitW ?? 2;
    }
    // Every side has a building at least (its facility's front door is on each).
    if (!lots.some((l) => l.f === f)) for (const w of [w0, 7, 5, 3.6]) { const m = (A0 + A1) / 2; if (A1 - A0 > w + 1 && tryLot(f, m - w / 2, m + w / 2, depth)) break; }
    // Still none: a small one mid-side, in place of corner lots of sides that have others.
    if (!lots.some((l) => l.f === f) && A1 - A0 > 7) {
      const m = (A0 + A1) / 2, pts = corners(f, m - 3, m + 3, 6);
      // (Trimmed shorter from either end until clear; dropped only if it can't be.)
      const hit = lots.filter((l) => overlaps(l.pts, pts));
      const trimmed = hit.map((h) => {
        for (let k = 1; h.a1 - h.a0 - k >= 5; k++) for (const [t0, t1] of [[h.a0 + k, h.a1], [h.a0, h.a1 - k]]) {
          const q = corners(h.f, t0, t1, h.d);
          if (!overlaps(q, pts)) return { ...h, a0: t0, a1: t1, pts: q };
        }
        return null;
      });
      if (pts.every(([x, z]) => inPoly(poly, x, z)) && !(keep && overlaps(keep, pts))) {
        hit.forEach((h, i) => { const t = trimmed[i]; lots.splice(lots.indexOf(h), 1, ...(t ? [t] : [])); });
        lots.push({ f, a0: m - 3, a1: m + 3, d: 6, pts });
      }
    }
  }
  // (A hand-shaped block's lots, as its file lists them, in place of those picked above. The picking
  // still ran, so the random draws after it are as they were.)
  const own = plan.fileLots(blk.id);
  if (own) lots.splice(0, lots.length, ...own.map((o): Lot => { const f = o.street * 2 + (o.side === "r" ? 0 : 1); return { f, a0: o.a0, a1: o.a1, d: o.depth, pts: corners(f, o.a0, o.a1, o.depth), floors: o.floors, wall: o.wall }; }));
  // The buildings, each in its face's frame: x along the face, z in from it (the street at z < 0),
  // each a recipe (lotBuilding) with its door.
  for (const L of lots) {
    for (const [x, z] of L.pts) PLACED.lots.push(...toTile(x, z));
    const P = G.facePt(L.f, 0, 0), fr: Frame2 = { ox: P.x - ox, oz: P.z - oz, rot: P.h }, side = blk.sides.indexOf(L.f);
    inFrame(fr, [g, s, DC.lamps], () => {
      const b: Rect = { x0: L.a0 + 0.3, z0: 0.4, x1: L.a1 - 0.3, z1: L.d - 0.3 }, rect = [cm2(b.x0), cm2(b.z0), cm2(b.x1), cm2(b.z1)];
      if (CS.storybook && !pavilions && district !== "industrial") { place("storyLot", { side, rect, district, hs: cm2(hs) }, g, s, rnd); return; }
      if (L.corner) { place("vicCorner", { side, pts: L.corner, district, hs: cm2(hs) }, g, s, rnd); return; }
      if (CS.victorian) { place("vicLot", { side, rect, district: pavilions ? "park" : district, hs: cm2(hs) }, g, s, rnd); return; }
      if (CS.sketch) { place("skLot", { side, rect, district: pavilions ? "park" : district, hs: cm2(hs) }, g, s, rnd); return; }
      if (district === "downtown") {
        const w0 = pick(rnd, CS.walls.downtown), f0 = Math.max(3, Math.round((3 + hs * range(rnd, 4, 14)) * CS.towerScale));
        place("lotBuilding", { use: "tower", side, rect, wall: L.wall ?? w0, floors: L.floors ?? f0, ground: rnd() < 0.5 ? FACADE.LOBBY : FACADE.STOREFRONT, tile: pick(rnd, CS.towerTiles) }, g, s, rnd);
      } else if (district === "commercial") {
        const f0 = Math.min(CS.maxShopFloors, Math.max(1, 1 + Math.floor(rnd() * rnd() * 5))), w0 = pick(rnd, CS.walls.commercial), floors = L.floors ?? f0;
        const tile = floors > 1 ? pick(rnd, CS.upperTiles) : undefined, awn = rnd() < 0.7 ? pick(rnd, CS.awnings) : undefined;
        place("lotBuilding", { use: "shop", side, rect, wall: L.wall ?? w0, floors, ...(tile !== undefined ? { tile } : {}), ...(awn !== undefined ? { awning: awn } : {}) }, g, s, rnd);
      } else if (pavilions) {
        place("lotBuilding", { use: "pavilion", side, rect, wall: pick(rnd, CS.walls.commercial) }, g, s, rnd);
      } else if (district === "residential") {
        const set = range(rnd, 2.2, 3.2), w0 = pick(rnd, CS.walls.residential), f0 = irange(rnd, 1, 2);
        const h = [cm2(b.x0 + 0.8), cm2(b.z0 + set), cm2(b.x1 - 0.8), cm2(Math.min(b.z1, b.z0 + 10))];
        place("lotBuilding", { use: "house", side, rect: h, wall: L.wall ?? w0, floors: L.floors ?? f0 }, g, s, rnd);
        if (rnd() < 0.5) plantTree(s, (h[0] + h[2]) / 2 + range(rnd, -2, 2), CURB_H, h[3] + 2.5, range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
      } else {
        place("lotBuilding", { use: "works", side, rect, wall: L.wall ?? pick(rnd, CS.walls.industrial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
      }
    });
  }
  const extra = close ? drawClose(g, s, G, close, poly, ox, oz, lots.map((l) => l.pts), rnd) : [];
  buildInfill(g, s, plan, blk, poly, ox, oz, district, lots, keep, hs, extra);
}
// A lot's building (buildLots), in its face's frame (x along the face, z in from it), on `rect`
// (x0, z0, x1, z1), its front door between two of its bays on side `side` of its block: a `tower`
// (downtown: its ground floor's tile, its tower's tile and floors), a `shop` (its floors, its
// upper floors' tile, an awning's colour), a park's `pavilion`, a `house` (set back behind its
// front garden) or industrial `works` (its one tall floor's height). Its wall's colour; the roof's
// cap and clutter from its own draws.
// Its detail follows its style as the grid's buildings do, drawn from its own seed so the city
// files name none of it: a house is the style's kind (CityStyle houses), gabled with perhaps a
// chimney where detached (and where a coastal town's Victorians are), a punched-window bungalow
// in the desert, else a brick or apartment front under a cornice; a shop may have neon and, three
// floors up or more, a fire escape (CityStyle neon, fireEscapes); a tall, wide tower may step in
// to a crown of a few floors.
DRAW.lotBuilding = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], b: Rect = { x0, z0, x1, z1 }, wall = R.wall as number, side = R.side as number;
  const door = (dx0: number, dx1: number, n: number, painted = false) => {
    const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
    const a = painted ? dx1 - (dx1 - dx0) * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2;
    if (side >= 0) doorSpot(side, a, n);
  };
  switch (R.use) {
    case "tower": {
      door(b.x0, b.x1, b.z0);
      const floors = R.floors as number, tile = R.tile as number;
      // (A crown: its top few floors stepped in 2.5 m all round, where there is room for one.)
      const crown = floors >= 8 && b.x1 - b.x0 >= 12 && b.z1 - b.z0 >= 10 && rnd() < 0.5 ? irange(rnd, 2, 4) : 0;
      let top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile: R.ground as number, floors: 1, floorH: 5 }, { tile, floors: floors - crown, floorH: 3.6 }], wall);
      if (crown) {
        { const ci = inset(b, 0.04); s.span(ci.x0, top - 0.05, ci.z0, ci.x1, top + 0.05, ci.z1, C.roofLight); }   // (inside the walls: flatRoof)
        const cr = inset(b, 2.5);
        top = facadeBox(s, cr.x0, cr.z0, cr.x1, cr.z1, top, [{ tile, floors: crown, floorH: 3.6 }], wall);
        flatRoof(s, cr, top, wall, rnd, 2);
      } else flatRoof(s, b, top, wall, rnd, 3);
      break;
    }
    case "shop": {
      door(b.x0, b.x1, b.z0);
      const floors = R.floors as number, bands: FacadeBand[] = [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }];
      if (floors > 1) bands.push({ tile: R.tile as number, floors: floors - 1, floorH: 3.4 });
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, bands, wall);
      flatRoof(s, b, top, wall, rnd, floors > 2 ? 2 : 1);
      if (R.awning !== undefined) awning(s, b, 2, R.awning as number);
      if (rnd() < CS.neon) shopNeon(s, b, 2, rnd);
      if (CS.fireEscapes && floors >= 3 && rnd() < 0.5) fireEscape(s, b, 2, floors, 4.2, 3.4, rnd);
      break;
    }
    case "pavilion": {
      door(b.x0, b.x1, b.z0);
      if (CS.storybook) { const bays = Math.max(1, Math.round((b.x1 - b.x0) / BAY)); storyPavilion(s, b, bays > 1 ? b.x0 + (b.x1 - b.x0) * Math.round(bays / 2) / bays : (b.x0 + b.x1) / 2, CURB_H, wall, rnd); break; }   // (centred on its door: storybook-buildings-town.ts)
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4 }], wall);
      flatRoof(s, b, top, wall, rnd, 0);
      break;
    }
    case "house": {
      door(b.x0, b.x1, b.z0, true);
      const kind = CS.houses === "row" && CS.id !== "coastal" ? "row" : CS.houses === "bungalow" ? "bungalow" : "gabled";
      const tile = kind === "gabled" ? FACADE.SIDING : kind === "bungalow" ? FACADE.PUNCHED : pick(rnd, [FACADE.BRICK, FACADE.RESIDENTIAL, FACADE.APARTMENT]);
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile, floors: R.floors as number, floorH: 3.1 }], wall, 2, FACADE.DOOR);
      if (kind === "gabled") {
        // (Its ridge along the street, as the grid's detached houses have theirs.)
        const rd = b.z1 - b.z0 + 0.8, rh = rd * 0.36;
        s.prism((b.x0 + b.x1) / 2, top + rh / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0 + 0.5, rh, rd, pick(rnd, CS.gables), 0);
        if (rnd() < 0.5) s.box(b.x0 + 1.2, top + rh * 0.9, (b.z0 + b.z1) / 2, 0.7, rh * 1.2, 0.7, 0x8a4a3a);
      } else {
        flatRoof(s, b, top, wall, rnd, kind === "bungalow" ? 1 : 0);
        if (kind === "row") s.span(b.x0, top - 0.35, b.z0 - 0.35, b.x1, top + 0.1, b.z0, shade(wall, 0.7));   // a cornice along its front
      }
      break;
    }
    default: {
      door(b.x0, b.x1, b.z0);
      if (CS.storybook) { storyWorks(s, b, CURB_H, R.floorH as number, CS.walls.industrial, rnd); break; }   // (a storybook works, its wall from its own draws: storybook-buildings-town.ts)
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile: FACADE.INDUSTRIAL, floors: 1, floorH: R.floorH as number }], wall);
      flatRoof(s, b, top, wall, rnd, 1);
    }
  }
};
// A storybook lot's buildings, on `rect` in its face's frame, by its district (storybook-buildings-town.ts
// storyLotBuilding): the town clock where the recipe says `clock`, the Tippy Tower along the first
// side of that trade's blocks downtown, a house's tree behind it.
DRAW.storyLot = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], side = R.side as number, district = R.district as District;
  const tree = storyLotBuilding(s, { x0, z0, x1, z1 }, CURB_H, district, R.hs as number, { walls: CS.walls, roofs: CS.roofs, gables: CS.gables, maxShopFloors: CS.maxShopFloors }, rnd, (dx0, dx1, n, painted = false) => {
    const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
    doorSpot(side, painted ? dx1 - (dx1 - dx0) * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
  }, { clock: !!R.clock, tippy: district === "downtown" && side === 0 && DC.fac === "sbTippyTower" });
  if (tree && rnd() < 0.5) cityTree(s, tree[0] + range(rnd, -2, 2), CURB_H, tree[1], range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
};
// The sketch city's recipes (sketch-buildings-town.ts), each drawn with a pen turned into its
// frame: a lot's building on `rect` in its face's frame, by its district (a park's pavilion where
// the district is "park") and its block's trade, its door where it puts it; a block middle's tower
// or works; a court; a works' yard; a park's path (and the Duck Pond's pond).
DRAW.skLot = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], side = R.side as number;
  skLot(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.district as District, DC.fac, R.hs as number, rnd, (a, n) => { if (side >= 0) doorSpot(side, a, n); });
};
DRAW.skTower = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; skTower(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.hs as number, rnd); };
DRAW.skWorks = (R, _g, s) => { const [x0, z0, x1, z1] = R.rect as number[]; skWorks(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.floorH as number); };
DRAW.skCourt = (R, _g, s) => { skCourt(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number); };
DRAW.skYard = (R, _g, s, rnd) => { skYard(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number, rnd); };
DRAW.skPark = (R, _g, s) => { skPark(skPen(s, DC.ink, frameRot(), CURB_H), R.pts as [number, number][], DC.fac === "skDuckPond"); };
// A Victorian lot's building (vicLot), on `rect` in its face's frame, by its district (a park's
// pavilion where the district is "park"): victorian-buildings-town.ts.
DRAW.vicLot = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], d = R.district as District;
  const walls = d === "park" ? CS.walls.commercial : CS.walls[d as "downtown" | "commercial" | "residential" | "industrial"];
  vicLot(s, { x0, z0, x1, z1 }, CURB_H, d, R.hs as number, walls, rnd, vicDoor(R.side as number), R.at ? seedOf({ k: "row", at: R.at }) : undefined);   // (a row's lots share their frame, their side of the block)
};
// A Victorian corner lot's building (vicCorner), its outline `pts` in its face's frame. (It shares
// its frame, and so its row's design, with the lots along its face.)
DRAW.vicCorner = (R, _g, s, rnd) => {
  const d = R.district as "downtown" | "commercial" | "residential";
  vicCorner(s, R.pts as [number, number][], CURB_H, d, R.hs as number, CS.walls[d], rnd, vicDoor(R.side as number), R.at ? seedOf({ k: "row", at: R.at }) : undefined);
};
// (A Victorian lot's front door, from x0 to x1 at depth n in its face's frame, recorded for kerbDoors.)
const vicDoor = (side: number) => (dx0: number, dx1: number, n: number, painted = false) => {
  const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
  doorSpot(side, painted ? dx1 - (dx1 - dx0) * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
};
// A Victorian block middle's buildings and yards (buildInfill): a grand building downtown
// (vicTower), a warehouse or mill elsewhere (vicWorks), an industrial yard's stacks (vicYard) and
// a garden square in place of a car park (vicSquare).
DRAW.vicTower = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; vicTower(s, { x0, z0, x1, z1 }, CURB_H, R.hs as number, CS.walls.downtown, rnd); };
DRAW.vicWorks = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; vicWorks(s, { x0, z0, x1, z1 }, CURB_H, R.floorH as number, R.wall as number, rnd); };
DRAW.vicYard = (R, _g, s, rnd) => { vicYard(s, R.w as number, R.d as number, CURB_H, rnd); };
DRAW.vicSquare = (R, g, s, rnd) => { vicSquare(s, g, R.w as number, R.d as number, CURB_H, !!R.big, CS.grass, rnd); };
// A Victorian park's railings, walks and flower bed round its outline (tile-local): vicPark.
DRAW.vicPark = (R, g, s, rnd) => { vicPark(s, g, R.pts as [number, number][], CURB_H, rnd); };
// A block's ground (`pts`, its top at `top`): grass or paving, as the season colours it.
DRAW.ground = (R, g) => { slab(g, R.pts as [number, number][], 0, R.top as number, R.c === "grass" ? CS.grass : CS.pavers); };
// The town's plaza over its block `pts` (buildPlaza).
DRAW.plaza = (R, g, s, rnd) => { buildPlaza(g, s, R.pts as [number, number][], rnd); };
// (A polygon's corners to the centimetre.)
const cmPts = (pts: [number, number][]) => pts.map(([x, z]) => [cm2(x), cm2(z)] as [number, number]);
// A close into block blk off face f (its longest side), or null: where a turning circle (9 m, and
// a pavement round it) fits 20 to 40 m in from the middle of the side, 12 m clear of the block's
// edge, the side being 50 m long at least. m: the lane's place along the side; D: how far in its
// circle starts; (cx, cz): the circle's middle (tile-local).
type Close = { f: number; m: number; D: number; cx: number; cz: number };
function closeOf(G: CityGraph, blk: CBlock, poly: [number, number][], ox: number, oz: number, f: number, seed: number): Close | null {
  const A0 = G.faceA0(f), A1 = G.faceA1(f);
  if (A1 - A0 < 50 || hash2(blk.kx, blk.kz, seed, 0xc1d) >= 0.5) return null;
  const m = (A0 + A1) / 2;
  for (let D = 40; D >= 20; D -= 2) {
    const P = G.facePt(f, m, D + 9), cx = P.x - ox, cz = P.z - oz;
    if (inPoly(poly, cx, cz) && polyDist(poly, cx, cz) >= 12) return { f, m, D, cx, cz };
  }
  return null;
}
// The close's lane, its circle and the houses round it (each fitted inside the block, clear of the
// lots and each other); what it covers, for the block's infill to keep clear of.
function drawClose(g: Batch, s: Batch, G: CityGraph, c: Close, poly: [number, number][], ox: number, oz: number, lots: [number, number][][], rnd: Rand): [number, number][][] {
  const y = CURB_H, at = (a: number, n: number): [number, number] => { const P = G.facePt(c.f, a, n); return [P.x - ox, P.z - oz]; };
  const lane = [at(c.m - 3.5, 0), at(c.m + 3.5, 0), at(c.m + 3.5, c.D + 3), at(c.m - 3.5, c.D + 3)], verge = [at(c.m - 4.7, 0.01), at(c.m + 4.7, 0.01), at(c.m + 4.7, c.D + 2), at(c.m - 4.7, c.D + 2)];   // (its end a cm in from the lane's: shared planes flicker)
  place("close", { lane: cmPts(lane), verge: cmPts(verge), x: cm2(c.cx), z: cm2(c.cz) }, g, s, rnd);
  plantTree(s, c.cx, y + 0.2, c.cz, range(rnd, 5, 7), 1.7, pick(rnd, CS.trees.greens), rnd);
  const covered: [number, number][][] = [verge, [[c.cx - 11, c.cz - 11], [c.cx + 11, c.cz - 11], [c.cx + 11, c.cz + 11], [c.cx - 11, c.cz + 11]]];
  // (In from the side to the circle's middle: the houses at angles round from straight on.)
  const [mx, mz] = at(c.m, 0), il = Math.hypot(c.cx - mx, c.cz - mz), ix = (c.cx - mx) / il, iz = (c.cz - mz) / il;
  const sep = (p: [number, number][], q: [number, number][]) => {
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], nx = bz - az, nz = -(bx - ax), A = p.map(([x, z]) => x * nx + z * nz), B = q.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...A) <= Math.min(...B) + 0.3 || Math.max(...B) <= Math.min(...A) + 0.3) return true;
    }
    return false;
  };
  const houses: [number, number][][] = [];
  for (const deg of [0, -50, 50, -100, 100, -140, 140]) {
    const t = deg * Math.PI / 180, ux = ix * Math.cos(t) - iz * Math.sin(t), uz = ix * Math.sin(t) + iz * Math.cos(t);
    const fr: Frame2 = { ox: c.cx + ux * 10.5, oz: c.cz + uz * 10.5, rot: Math.atan2(ux, uz) };
    const pts = ([[-4.5, 0], [4.5, 0], [4.5, 10.5], [-4.5, 10.5]] as [number, number][]).map(([x, z]) => frameApply(fr, x, z));
    if (!pts.every(([x, z]) => inPoly(poly, x, z) && polyDist(poly, x, z) > 0.5) || lots.some((l) => !sep(l, pts)) || houses.some((h) => !sep(h, pts))) continue;
    houses.push(pts);
    inFrame(fr, [g, s, DC.lamps], () => { const wall = pick(rnd, CS.walls.residential); place("closeHouse", { wall, floors: irange(rnd, 1, 2) }, g, s, rnd); });
  }
  return [...covered, ...houses];
}

// A close's lane and its verge (polygons), and its turning circle round (x, z) with the kerbed
// bed in its middle (its tree is a tree of its own).
DRAW.close = (R, g, s) => {
  const y = CURB_H, x = R.x as number, z = R.z as number;
  slab(g, R.verge as [number, number][], y, y + 0.012, CS.pavers);
  modernPave(g, PAVE_ASPHALT);
  slab(g, R.lane as [number, number][], y, y + 0.025, C.asphalt, true);
  g.aux.set(0, 0, -1);
  g.cyl(x, y + 0.012, z, 10.5, 0.024, CS.pavers, 24);
  g.cyl(x, y + 0.025, z, 9, 0.05, C.asphalt, 24);
  s.cyl(x, y + 0.1, z, 2.2, 0.2, C.curb, 16);
  g.cyl(x, y + 0.21, z, 2.0, 0.02, CS.grass, 16);
};
// A house round a close, facing in to it from its own frame: its path, its wall and floors.
DRAW.closeHouse = (R, g, s, rnd) => {
  const y = CURB_H, h: Rect = { x0: -4, z0: 2.5, x1: 4, z1: 10 }, wall = R.wall as number;
  g.box(0, y + 0.02, 1.25, 1.2, 0.02, 2.5, CS.pavers);
  const top = facadeBox(s, h.x0, h.z0, h.x1, h.z1, y, [{ tile: FACADE.RESIDENTIAL, floors: R.floors as number, floorH: 3.1 }], wall, 2, FACADE.DOOR);
  flatRoof(s, h, top, wall, rnd, 0);
};
// What fills a big block's middle, deeper than its lots reach (tile-local `poly`): set-back
// towers downtown, car parks and the odd low building commercially, sheds in industry, back-garden
// trees and sheds where people live, behind each house its own fenced garden. Each piece is
// centred on a grid point, square to the street nearest it (so it follows a bent block round),
// inside the block, clear of the lots and a site's square (`keep`), and 2 m deeper than the
// district's lots from every street (in industry, 5 m: its yards reach the street; car parks
// anywhere clear of the shops, up to the sidewalk where there are none).
// (kerbDoors only looks for a wall to put a door in on a side with no lot, and every side has one
// where it can.) Its own random stream, so the rest of the block is drawn as it was.
type InfillLot = { f: number; a0: number; a1: number; d: number; pts: [number, number][]; corner?: unknown };
function buildInfill(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, poly: [number, number][], ox: number, oz: number, district: District, lots: InfillLot[], keep: [number, number][] | null, hs: number, extra: [number, number][][] = []) {
  if (district === "park") return;
  // (Industry's yards come up near the street: sheds and stacked containers behind a fence line.)
  const G = plan.graph, rnd = mulberry32(hash2(blk.kx, blk.kz, plan.seed, 0x1f11)), taken = lots.map((l) => l.pts);
  const depth = district === "industrial" ? 5 : LOT_DEPTH[district] + 2;
  const deep = (x: number, z: number, dep = depth) => inPoly(poly, x, z) && polyDist(poly, x, z) >= dep;
  const sep = (p: [number, number][], q: [number, number][], gap = 2) => {   // (separated, `gap` apart at least)
    for (const P of [p, q]) for (let i = 0; i < 4; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l;
      const A = p.map(([x, z]) => x * nx + z * nz), B = q.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...A) + gap <= Math.min(...B) + 1e-6 || Math.max(...B) + gap <= Math.min(...A) + 1e-6) return true;
    }
    return false;
  };
  // The way along the street nearest (x, z): the block's nearest edge.
  const along = (x: number, z: number): [number, number] => {
    let best = Infinity, ex = 1, ez = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < best) { best = d; const l = Math.sqrt(l2); ex = dx / l; ez = dz / l; }
    }
    return [ex, ez];
  };
  const placed: [number, number][][] = [...extra];
  // (A piece whose corners are all inside a concave block can still span its notch: none of the
  // block's own corners may be inside the piece.)
  const spans = (pts: [number, number][]) => poly.some(([x, z]) => inPoly(pts, x, z));
  // A w by d rectangle centred on (x, z), w along (ex, ez), if it fits: its corners deep inside, clear of the rest.
  const fit = (x: number, z: number, ex: number, ez: number, w: number, d: number, gap = 2, dep = depth) => {
    const nx = -ez, nz = ex, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + ex * a * w / 2 + nx * b * d / 2, z + ez * a * w / 2 + nz * b * d / 2] as [number, number]);
    if (!pts.every(([px, pz]) => deep(px, pz, dep)) || spans(pts)) return false;
    if (taken.some((t) => !sep(t, pts, gap)) || placed.some((t) => !sep(t, pts, gap)) || (keep && !sep(keep, pts, 2))) return false;
    placed.push(pts);
    return true;
  };
  if (district === "residential") {
    // Behind each house its garden, as wide as its lot and as deep as the block allows (14 m at
    // most), fenced on three sides; in it a tree, perhaps a shed at the back, perhaps a patio. (A
    // corner house has none: its back is the rows' gardens' corner.)
    for (const L of lots) if (!L.corner) for (const gd of [14, 11, 8, 5]) {
      const A0 = L.a0 + 0.3, A1 = L.a1 - 0.3, pts = [[A0, L.d], [A1, L.d], [A1, L.d + gd], [A0, L.d + gd]].map(([a, n]) => { const P = G.facePt(L.f, a, n); return [P.x - ox, P.z - oz] as [number, number]; });
      if (!pts.every(([x, z]) => inPoly(poly, x, z) && polyDist(poly, x, z) > 0.3) || spans(pts)) continue;
      if (lots.some((o) => o !== L && !sep(o.pts, pts, 0)) || placed.some((t) => !sep(t, pts, 0.3)) || (keep && !sep(keep, pts, 1))) continue;   // (other gardens a little off: their fences never coincide)
      placed.push(pts);
      const P = G.facePt(L.f, 0, 0), fence = rnd() < 0.5 ? 0xece8dc : 0x8a6a48, n0 = L.d, n1 = L.d + gd;
      inFrame({ ox: P.x - ox, oz: P.z - oz, rot: P.h }, [g, s, DC.lamps], () => {
        const patio = rnd() < 0.35, shed = gd >= 8 && rnd() < 0.3;
        place("garden", { rect: [cm2(A0), cm2(n0), cm2(A1), cm2(n1)], fence, ...(patio ? { patio: true } : {}), ...(shed ? { shed: pick(rnd, CS.walls.residential) } : {}) }, g, s, rnd);
        // (The tree clear of the shed: in front of it, a crown's width off.)
        if (rnd() < 0.75) plantTree(s, range(rnd, A0 + 1.5, Math.max(A0 + 1.5, A1 - 3.5)), CURB_H, range(rnd, n0 + 4, Math.max(n0 + 4, n1 - (shed ? 5 : 2))), range(rnd, 5, 8), range(rnd, 1.4, 2.2), pick(rnd, CS.trees.greens), rnd);
      });
      break;
    }
  }
  if (district === "commercial") {
    // Car parks first, as big as the space allows (a row of bays and its aisle 11 m deep, up to
    // two pairs of rows), anywhere clear of the shops: where a side has none, up to the sidewalk.
    const PARK = 3;
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    for (let z = Math.min(...zs) + PARK; z <= Math.max(...zs) - PARK; z += 3) for (let x = Math.min(...xs) + PARK; x <= Math.max(...xs) - PARK; x += 3) {
      // (The smallest car park, 11 m deep, needs its middle PARK + 5.5 m in from the block's edge;
      // and not in a car park already.)
      if (!deep(x, z, PARK + 5.5) || placed.some((t) => inPoly(t, x, z))) continue;
      const [ex, ez] = along(x, z);
      let wd: [number, number] | null = null;
      for (const d of [27, 22, 16, 11]) { for (const w of [44, 36, 28, 20, 13]) if (fit(x, z, ex, ez, w, d, 0.6, PARK)) { wd = [w, d]; break; } if (wd) break; }
      if (!wd) continue;
      const [w, d] = wd, b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
      if (CS.victorian) {
        // The Victorian city has garden squares where others park, trees of its own over the lawns.
        inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
          const big = w >= 20 && d >= 16;
          place("vicSquare", { w, d, ...(big ? { big: true } : {}) }, g, s, rnd);
          for (let k = 0; k < Math.floor(w * d / 70); k++) {
            const tx = range(rnd, b.x0 + 3, b.x1 - 3), tz = range(rnd, b.z0 + 3, b.z1 - 3);
            if (big && Math.hypot(tx, tz) < Math.min(w, d) / 2 - 1) continue;
            plantTree(s, tx, CURB_H + 0.04, tz, range(rnd, 7, 11), range(rnd, 2, 3), pick(rnd, CS.trees.greens), rnd);
          }
        });
        continue;
      }
      if (CS.sketch) {
        // The sketch city has paved courts where others park (sketch-buildings-town.ts skCourt).
        inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => place("skCourt", { w, d }, g, s, rnd));
        continue;
      }
      if (CS.storybook) {
        // The storybook city has gardens where others park: a lawn ringed by a path, trees of its
        // kinds dotted over it, a bowl fountain in the middle of a big one.
        inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
          const big = w >= 20 && d >= 16;
          place("storyGarden", { w, d, ...(big ? { fountain: true } : {}) }, g, s, rnd);
          for (let k = 0; k < Math.floor(w * d / 45); k++) {
            const tx = range(rnd, b.x0 + 3, b.x1 - 3), tz = range(rnd, b.z0 + 3, b.z1 - 3);
            if (big && Math.hypot(tx, tz) < Math.min(w, d) / 2 - 1) continue;
            plantTree(s, tx, CURB_H + 0.04, tz, range(rnd, 4.5, 7), range(rnd, 1.3, 2), pick(rnd, CS.trees.greens), rnd);
          }
        });
        continue;
      }
      inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
        // (Its bays' cars: a colour for each bay with one in, 0 for an empty bay, row by row.)
        const cars: number[] = [];
        for (let zz = b.z0 + 0.3, k = 0; zz + 5 <= b.z1 - 0.3; zz += k % 2 ? 5 : 11, k++) for (let xx = b.x0 + 0.3; xx + 2.6 <= b.x1 - 0.3; xx += 2.6) cars.push(rnd() < 0.5 ? pick(rnd, PARKED_COLORS) : 0);
        place("carPark", { w, d, cars }, g, s, rnd);
      });
    }
    // Then what paving is left, too narrow for a car park: trees in kerbed planters, every 6 m or so.
    for (let z = Math.min(...zs) + PARK; z <= Math.max(...zs) - PARK; z += 6) for (let x = Math.min(...xs) + PARK; x <= Math.max(...xs) - PARK; x += 6) {
      if (!deep(x, z, PARK)) continue;
      const [ex, ez] = along(x, z);
      if (!fit(x, z, ex, ez, 2.2, 2.2, 0.8, PARK)) continue;
      inFrame({ ox: x, oz: z, rot: Math.atan2(-ez, ex) }, [g, s, DC.lamps], () => {
        place("planter", {}, g, s, rnd);
        plantTree(s, 0, CURB_H + 0.35, 0, range(rnd, 4.5, 6.5), range(rnd, 1.3, 1.9), pick(rnd, CS.trees.greens), rnd);
      });
    }
  }
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), step = district === "residential" ? 4 : 3;
  for (let z = Math.min(...zs) + depth; z <= Math.max(...zs) - depth; z += step) for (let x = Math.min(...xs) + depth; x <= Math.max(...xs) - depth; x += step) {
    if (!deep(x, z)) continue;
    const [ex, ez] = along(x, z), fr: Frame2 = { ox: x, oz: z, rot: Math.atan2(-ez, ex) };
    if (district === "residential") {
      // Back gardens: a tree here and there, now and then a shed.
      if (rnd() < 0.6 && fit(x, z, ex, ez, 2.5, 2.5)) inFrame(fr, [g, s, DC.lamps], () => {
        if (rnd() < 0.15) place("shed", { wall: pick(rnd, CS.walls.residential) }, g, s, rnd);
        else plantTree(s, range(rnd, -1, 1), CURB_H, range(rnd, -1, 1), range(rnd, 5, 8), range(rnd, 1.4, 2.2), pick(rnd, CS.trees.greens), rnd);
      });
      continue;
    }
    const [w, d] = district === "industrial" ? [range(rnd, 18, 30), range(rnd, 12, 20)] : district === "downtown" ? [range(rnd, 14, 20), range(rnd, 12, 18)] : [range(rnd, 14, 24), range(rnd, 8, 14)];
    let built = false;
    for (const k of district === "industrial" ? [1, 0.75, 0.55, 0.45] : [1, 0.75, 0.55]) {
      if (!fit(x, z, ex, ez, w * k, d * k)) continue;
      const b: Rect = { x0: -w * k / 2, z0: -d * k / 2, x1: w * k / 2, z1: d * k / 2 };
      inFrame(fr, [g, s, DC.lamps], () => {
        const rect = [cm2(b.x0), cm2(b.z0), cm2(b.x1), cm2(b.z1)];
        if (CS.sketch) {
          if (district === "downtown") place("skTower", { rect, hs: cm2(hs) }, g, s, rnd);
          else place("skWorks", { rect, floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
        } else if (CS.victorian) {
          if (district === "downtown") place("vicTower", { rect, hs: cm2(hs) }, g, s, rnd);
          else place("vicWorks", { rect, wall: pick(rnd, district === "industrial" ? CS.walls.industrial : CS.walls.commercial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
        } else if (district === "downtown" && CS.storybook) place("storyTower", { r: cm2(Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 - 0.3), storeys: Math.max(4, Math.min(11, Math.round(4 + hs * range(rnd, 3, 10)))) }, g, s, rnd);
        else if (district === "downtown") {
          const wall = pick(rnd, CS.walls.downtown), floors = Math.max(4, Math.round((5 + hs * range(rnd, 6, 18)) * CS.towerScale));
          place("lotBuilding", { use: "tower", side: -1, rect, wall, floors, ground: FACADE.LOBBY, tile: pick(rnd, CS.towerTiles) }, g, s, rnd);
        } else place("lotBuilding", { use: "works", side: -1, rect, wall: pick(rnd, district === "industrial" ? CS.walls.industrial : CS.walls.commercial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
      });
      built = true;
      break;
    }
    // (An industrial yard with no room for a shed: shipping containers, in a row or two, stacked.)
    if (!built && district === "industrial" && rnd() < 0.7) {
      const rows = rnd() < 0.5 ? 2 : 1, n = 2 + Math.floor(rnd() * 3), W = n * 2.6, D = rows * 6.3;
      if (fit(x, z, ex, ez, W, D)) inFrame(fr, [g, s, DC.lamps], () => {
        // (Each stack's containers' colours, bottom up: n along, `rows` deep.)
        const stacks: number[][] = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const hgt = 1 + Math.floor(rnd() * 2), st: number[] = []; for (let lv = 0; lv < hgt; lv++) st.push(pick(rnd, CONTAINER_COLORS)); stacks.push(st); }
        if (CS.victorian) place("vicYard", { w: cm2(W), d: cm2(D) }, g, s, rnd);
        else if (CS.sketch) place("skYard", { w: cm2(W), d: cm2(D) }, g, s, rnd);
        else place("containers", { n, rows, stacks }, g, s, rnd);   // (the storybook city's yard draws in their place: DRAW.containers)
      });
    }
  }
}
const CONTAINER_COLORS = [0x9b2f24, 0x2f5d8a, 0x3f7a4a, 0xc78a2c, 0x6d6f73, 0x8a4f2a];
// A house's back garden (buildInfill), `rect` (a0, n0, a1, n1) in its face's frame: fenced on
// three sides in `fence`, perhaps a patio, perhaps a shed (its wall's colour) at the back.
DRAW.garden = (R, g, s, rnd) => {
  const [A0, n0, A1, n1] = R.rect as number[], fence = R.fence as number, gd = n1 - n0;
  if (CS.victorian) { vicBackYard(s, g, A0, n0, A1, n1, CURB_H, CS.grass, rnd); return; }   // (a back yard walled in brick: victorian-buildings-town.ts)
  if (CS.sketch) { const p = skPen(s, DC.ink, frameRot(), CURB_H); skGarden(p, A0, n0, A1, n1, !!R.patio); if (R.shed !== undefined) skShed(p, A1 - 1.8, n1 - 1.5); return; }   // (a picket fence: sketch-buildings-town.ts)
  if (CS.storybook) {   // (a picket fence and a pod shed: storybook-buildings-town.ts)
    if (R.patio) slab(g, [[A0 + 0.5, n0], [A1 - 0.5, n0], [A1 - 0.5, n0 + 3], [A0 + 0.5, n0 + 3]], CURB_H, CURB_H + 0.03, CS.pavers);
    storyGarden(s, A0, n0, A1, n1, CURB_H, R.shed as number | undefined, rnd);
    return;
  }
  for (const a of [A0, A1]) s.box(a, CURB_H + 0.6, (n0 + n1) / 2, 0.08, 1.2, gd, fence);
  s.box((A0 + A1) / 2, CURB_H + 0.6, n1, A1 - A0, 1.2, 0.08, fence);
  if (R.patio) slab(g, [[A0 + 0.5, n0], [A1 - 0.5, n0], [A1 - 0.5, n0 + 3], [A0 + 0.5, n0 + 3]], CURB_H, CURB_H + 0.03, CS.pavers);
  if (R.shed !== undefined) { const sx = A1 - 1.8; s.box(sx, CURB_H + 1.1, n1 - 1.5, 2.4, 2.2, 2.0, R.shed as number); s.box(sx, CURB_H + 2.3, n1 - 1.5, 2.7, 0.2, 2.3, 0x5a4a3a); }
};
// A garden shed, its wall's colour.
DRAW.shed = (R, _g, s, rnd) => {
  const x = (R.x as number | undefined) ?? 0, z = (R.z as number | undefined) ?? 0;
  if (CS.victorian && R.x === undefined) { vicShed(s, CURB_H, R.wall as number, rnd); return; }
  if (CS.storybook) { storyShed(s, x, CURB_H, z, R.wall as number, rnd); return; }
  if (CS.sketch) { skShed(skPen(s, DC.ink, frameRot(), CURB_H), x, z); return; }
  s.box(x, CURB_H + 1.1, z, 2.4, 2.2, 2.0, R.wall as number);
  if (R.x === undefined) s.box(x, CURB_H + 2.3, z, 2.7, 0.2, 2.3, 0x5a4a3a);   // (a back garden's has a roof; a grid block's middle's, as it always was, none)
};
// The storybook city's garden where others park: a lawn ringed by a path, w by d, a bowl
// fountain in the middle of a big one (its trees are trees of their own).
DRAW.storyGarden = (R, g, s) => {
  const w = R.w as number, d = R.d as number, b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
  sbPave(g);
  slab(g, [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], CURB_H, CURB_H + 0.02, C.path, !!CS.storybook);
  g.aux.set(0, 0, -1);
  slab(g, [[b.x0 + 1.4, b.z0 + 1.4], [b.x1 - 1.4, b.z0 + 1.4], [b.x1 - 1.4, b.z1 - 1.4], [b.x0 + 1.4, b.z1 - 1.4]], CURB_H + 0.02, CURB_H + 0.04, CS.grass);
  if (R.fountain) storyFountain(s, 0, CURB_H + 0.04, 0, Math.min(w, d) / 2 - 3);
};
// A car park w by d: rows of bays 5 m deep, 2.6 m wide, with 6 m aisles between, each row facing
// its aisle (rows 0, 2... have it on their +z side, rows 1, 3... on their -z side, so their cars
// are mirrored, cabin set back from the aisle); `cars` a colour for each bay with a car in.
DRAW.carPark = (R, g, s) => {
  const w = R.w as number, d = R.d as number, cars = R.cars as number[], b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
  modernPave(g, PAVE_ASPHALT);
  slab(g, [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], CURB_H, CURB_H + 0.02, C.asphalt, true);
  g.aux.set(0, 0, -1);
  let bay = 0;
  for (let zz = b.z0 + 0.3, k = 0; zz + 5 <= b.z1 - 0.3; zz += k % 2 ? 5 : 11, k++) {
    const back = k % 2 ? -1 : 1;
    let xx = b.x0 + 0.3;
    for (; xx + 2.6 <= b.x1 - 0.3; xx += 2.6) {
      g.box(xx, CURB_H + 0.03, zz + 2.5, 0.12, 0.01, 5, C.white);
      const cc = cars[bay++] ?? 0;
      if (cc) { const cx = xx + 1.3, cz = zz + 2.5; s.box(cx, CURB_H + 0.62, cz, 1.8, 0.75, 4.3, cc); s.box(cx, CURB_H + 1.25, cz - 0.2 * back, 1.6, 0.55, 2.2, cc); s.box(cx, CURB_H + 1.25, cz - 0.2 * back, 1.62, 0.4, 1.4, 0x2a3440); }
    }
    g.box(xx, CURB_H + 0.03, zz + 2.5, 0.12, 0.01, 5, C.white);   // (the last bay's other line)
  }
};
// A kerbed planter (its tree is a tree of its own).
DRAW.planter = (_R, g, s) => {
  if (CS.victorian) { vicPlanter(s, CURB_H); return; }
  if (CS.sketch) { skPlanter(skPen(s, DC.ink, frameRot(), CURB_H)); return; }
  slab(s, [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]], CURB_H, CURB_H + 0.35, C.curb);
  slab(g, [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], CURB_H + 0.36, CURB_H + 0.36, 0x4a3a2a);
};
// Shipping containers in an industrial yard: n along, `rows` deep, each stack's colours bottom up.
DRAW.containers = (R, _g, s, rnd) => {
  if (CS.storybook) { storyYard(s, (R.n as number) * 2.6, (R.rows as number) * 6.3, CURB_H, rnd); return; }   // (barrels, spools, crates and yarn bales: storybook-buildings-town.ts)
  const n = R.n as number, rows = R.rows as number, stacks = R.stacks as number[][], W = n * 2.6, D = rows * 6.3;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) (stacks[i * rows + j] ?? []).forEach((c, lv) => s.box(-W / 2 + 1.3 + i * 2.6, CURB_H + 1.3 + lv * 2.6, -D / 2 + 3.15 + j * 6.3, 2.44, 2.59, 6.06, c));
};
// A storybook tower standing on its own (an infill's), its radius and storeys. (Its pods keep
// within its foot's corners, clear of the lots' towers round it.)
DRAW.storyTower = (R, _g, s, rnd) => {
  const r = R.r as number;
  storyTower(s, 0, 0, r, { x: r - 0.3, zf: r - 0.3, zb: r - 0.3 }, CURB_H, { walls: CS.walls.downtown, roofs: CS.roofs, ground: FACADE.STORYBOOK, upper: FACADE.STORYBOOK, storeys: R.storeys as number }, rnd);
};
const PARKED_COLORS = [0xb8bcc2, 0x2a2c30, 0xe8e6e0, 0x8a1e22, 0x24426e, 0x5a6066, 0x6e5a3a];

// A river's stretch of water between its quays, the part of it in this tile (tile-local: a
// winding stretch is drawn by every tile it covers, so whichever of them has streamed in shows
// its part): the water a metre and a half down, and the quay walls round it, faced in stone.
const RIVER = 0x2f6f9a, QUAY = 0x8f8a7e;
// (Its triangles, in world coordinates, worked out once per block: each tile clips them.)
const riverTris = new WeakMap<CBlock, [number, number][][]>();
function buildRiver(g: Batch, blk: CBlock, ox: number, oz: number) {
  const poly = blk.poly.map(([x, z]) => [x - ox, z - oz] as [number, number]), y = -1.5;
  const w = winding(poly);
  let tris = riverTris.get(blk);
  if (!tris) riverTris.set(blk, tris = THREE.ShapeUtils.triangulateShape(blk.poly.map(([x, z]) => new THREE.Vector2(x, z)), []).map((ix) => ix.map((i) => blk.poly[i])));
  for (const tri of tris) {
    let t = tri.map(([x, z]) => [x - ox, z - oz] as [number, number]);
    for (const [nx, nz, c] of [[1, 0, BLOCK], [-1, 0, 0], [0, 1, BLOCK], [0, -1, 0]]) t = clipHalf(t, nx, nz, c);
    // (Each triangle wound as the polygon is, as slab does.)
    for (let m = 1; m + 1 < t.length; m++) {
      const [p, q, r] = [t[0], t[m], t[m + 1]], cr = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (cr * w >= 0) g.tri(p[0], y, p[1], q[0], y, q[1], r[0], y, r[1], RIVER); else g.tri(p[0], y, p[1], r[0], y, r[1], q[0], y, q[1], RIVER);
    }
  }
  for (let i = 0; i < poly.length; i++) {
    const [px, pz] = poly[i], [qx, qz] = poly[(i + 1) % poly.length], c = clipToTile(px, pz, qx, qz);
    if (!c) continue;
    const nx = -(qz - pz) * w, nz = (qx - px) * w, nl = Math.hypot(nx, nz) || 1;   // (facing the water)
    // (A cm out over the water: the streets' and sidewalks' ends at the bank face the same way.)
    const ax = c[0] + nx / nl * 0.01, az = c[1] + nz / nl * 0.01, bx = c[2] + nx / nl * 0.01, bz = c[3] + nz / nl * 0.01;
    g.tri(ax, y, az, bx, y, bz, bx, CURB_H, bz, QUAY, [nx, 0, nz]); g.tri(ax, y, az, bx, CURB_H, bz, ax, CURB_H, az, QUAY, [nx, 0, nz]);
  }
}
// The part of the segment p..q (tile-local) in this tile, or null. One lying along a tile's edge
// belongs to the tile on its far side, as inTile has it (x < BLOCK).
function clipToTile(px: number, pz: number, qx: number, qz: number): [number, number, number, number] | null {
  let t0 = 0, t1 = 1;
  for (const [d, v] of [[qx - px, px], [qz - pz, pz]]) for (const [lim, sgn] of [[0, -1], [BLOCK, 1]]) {
    const num = sgn * (lim - v), den = sgn * d;
    if (Math.abs(den) < 1e-9) { if (num < 0 || (sgn > 0 && num < 1e-6)) t1 = -1; continue; }
    const t = num / den;
    if (den > 0) t1 = Math.min(t1, t); else t0 = Math.max(t0, t);
  }
  return t1 <= t0 ? null : [px + (qx - px) * t0, pz + (qz - pz) * t0, px + (qx - px) * t1, pz + (qz - pz) * t1];
}

// ---- the sea's shore (outline.ts) ---------------------------------------------------------------
export const SEA_COLOR = 0x2f78b8;          // the sea (sea.ts TownSea), as the country road's (countryworld.ts CW.water)
function buildShore(g: Batch, s: Batch, plan: CityPlan, ox: number, oz: number) {
  const port = plan.style.id === "port", c = plan.climate, sunny = !!c && c.season === "summer" && !/rain|storm|snow|fog/.test(c.weather);
  const E = plan.shore;
  E.forEach((e, i) => {
    const ax = e.ax - ox, az = e.az - oz, bx = e.bx - ox, bz = e.bz - oz, L = Math.hypot(bx - ax, bz - az), { nx, nz } = e;
    // (Nothing of an edge's comes more than its beach's width from it: none of it here if it
    // passes further than that from the tile.)
    if (Math.max(ax, bx) < -BEACH_W - 2 || Math.min(ax, bx) > BLOCK + BEACH_W + 2 || Math.max(az, bz) < -BEACH_W - 2 || Math.min(az, bz) > BLOCK + BEACH_W + 2) return;
    const ex = (bx - ax) / L, ez = (bz - az) / L, cl = clipToTile(ax, az, bx, bz);
    if (port) {
      // (The quay's face a cm out from the shore's line, where the streets' and sidewalks' ends stop
      // facing the same way: shared planes flicker.)
      if (cl) { const o = 0.01, [px, pz, qx, qz] = [cl[0] + nx * o, cl[1] + nz * o, cl[2] + nx * o, cl[3] + nz * o]; g.tri(px, SEA_Y, pz, qx, SEA_Y, qz, qx, CURB_H, qz, QUAY, [nx, 0, nz]); g.tri(px, SEA_Y, pz, qx, CURB_H, qz, px, CURB_H, pz, QUAY, [nx, 0, nz]); }
      // Its piers, by the tile their root is in (shoreMoorings: the boats moored along the quay and
      // the piers ride the swell, sealife.ts).
      for (const p of shoreMoorings(plan).piers) if (p.edge === i && inTile(p.x - ox, p.z - oz)) pier(s, p.x - ox, p.z - oz, nx, nz, ex, ez);
      return;
    }
    // The beach: from the sidewalk's back down to under the water, BEACH_W out.
    const y1 = SEA_Y - 0.25;
    if (cl) {
      const [px, pz, qx, qz] = cl, w = BEACH_W * 0.75;
      quadTri(g, [px, CURB_H - 0.02, pz], [qx, CURB_H - 0.02, qz], [qx + nx * BEACH_W, y1, qz + nz * BEACH_W], [px + nx * BEACH_W, y1, pz + nz * BEACH_W], SAND);
      quadTri(g, [px + nx * w, SEA_Y + 0.06, pz + nz * w], [qx + nx * w, SEA_Y + 0.06, qz + nz * w], [qx + nx * BEACH_W, y1 + 0.01, qz + nz * BEACH_W], [px + nx * BEACH_W, y1 + 0.01, pz + nz * BEACH_W], SAND_WET);
    }
    // (Where the shore turns, the gap between two edges' sand filled.)
    const nxt = E[(i + 1) % E.length];
    if (inTile(bx, bz) && Math.hypot(nxt.ax - e.bx, nxt.az - e.bz) < 0.5 && Math.abs(nx * nxt.nz - nz * nxt.nx) > 1e-3)
      g.tri(bx, CURB_H - 0.02, bz, bx + nx * BEACH_W, y1, bz + nz * BEACH_W, bx + nxt.nx * BEACH_W, y1, bz + nxt.nz * BEACH_W, SAND);
    for (let k = 0; k < Math.floor(L / 12); k++) {
      const t = (k + 0.5) / Math.floor(L / 12), d = 4 + 9 * hash2(i, k, plan.seed, 0xbea1), x = ax + (bx - ax) * t + nx * d, z = az + (bz - az) * t + nz * d, r = hash2(i, k, plan.seed, 0xbea2);
      if (!inTile(x, z)) continue;
      const y = CURB_H - 0.02 + (y1 - CURB_H) * (d / BEACH_W);
      if (r < 0.05) lifeguardTower(s, x, y, z, Math.atan2(-nz, nx));
      else if (sunny && r < 0.45) {
        const col = [0xe0402a, 0xf2c200, 0x2a7fd4, 0xf2f0ea, 0x2e9a5a][Math.floor(r * 50) % 5];
        s.cyl(x, y + 1.0, z, 0.03, 2.0, 0xd8d8d8, 4); s.cone(x, y + 2.05, z, 1.1, 0.35, col, 8);
        s.box(x + ex * 1.2, y + 0.02, z + ez * 1.2, 1.7, 0.03, 0.8, [0x2a7fd4, 0xe86a9a, 0xf2c200][Math.floor(r * 70) % 3], Math.atan2(-ez, ex));
      }
    }
  });
}
function quadTri(g: Batch, p: number[], q: number[], r: number[], t: number[], color: number) {
  g.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], color);
  g.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], color);
}
// A pier from the quay at (x, z) out to sea along (nx, nz), across (ex, ez): a plank deck on piles,
// bollards along it, boats lying alongside.
function pier(s: Batch, x: number, z: number, nx: number, nz: number, ex: number, ez: number) {
  const len = PIER_LEN, w = PIER_W, yaw = Math.atan2(-nz, nx), top = CURB_H - 0.02;
  s.box(x + nx * len / 2, top - 0.15, z + nz * len / 2, len, 0.3, w, PIER, yaw);
  for (let d = 4; d <= len; d += 6) for (const sd of [-1, 1]) {
    const px = x + nx * d + ex * sd * (w / 2 - 0.3), pz = z + nz * d + ez * sd * (w / 2 - 0.3);
    s.cyl(px, (SEA_Y - 0.2 + top - 0.3) / 2, pz, 0.18, top - 0.3 - SEA_Y + 0.2, PILE, 6);
    if (d % 12 === 4) s.cyl(px, top + 0.2, pz, 0.12, 0.4, 0x2b2d31, 6);
  }
}
// A port's harbour along its shore (CityPlan.shore), in world coordinates: a container wharf on its
// longest stretch, where a crane works a ship (sealife.ts), then every 30 m or so along the quay a
// pier (buildShore) or a boat moored alongside, and boats along both sides of each pier (sealife.ts
// floats them). The same for every tile and for the sea's life: hashed from the city.
export interface Mooring { kind: BoatKind; x: number; z: number; yaw: number; paint: number }
export interface Wharf { x: number; z: number; nx: number; nz: number; ex: number; ez: number; len: number }
const PIER_LEN = 34, PIER_W = 5, WHARF_LEN = 36;   // (a wharf fits a stretch of quay between two streets' corners)
export const WHARF_SHIP_L = 84;   // the ship moored at it (sealife.ts), overhanging the wharf's stretch both ways
const harbours = new WeakMap<CityPlan, { piers: { edge: number; x: number; z: number }[]; boats: Mooring[]; wharf: Wharf | null }>();
export function shoreMoorings(plan: CityPlan) {
  let H = harbours.get(plan);
  if (H) return H;
  H = { piers: [], boats: [], wharf: null };
  harbours.set(plan, H);
  if (plan.style.id !== "port") return H;
  const E = plan.shore;
  let wi = -1, wl = WHARF_LEN + 4;
  E.forEach((e, i) => { const L = Math.hypot(e.bx - e.ax, e.bz - e.az); if (L > wl) { wl = L; wi = i; } });
  if (wi >= 0) {
    const e = E[wi], L = Math.hypot(e.bx - e.ax, e.bz - e.az);
    H.wharf = { x: (e.ax + e.bx) / 2, z: (e.az + e.bz) / 2, nx: e.nx, nz: e.nz, ex: (e.bx - e.ax) / L, ez: (e.bz - e.az) / L, len: WHARF_LEN };
  }
  const W = H.wharf;
  // (No pier out across the wharf's ship, where it overhangs the stretches either side.)
  const byShip = (x: number, z: number) => !!W && Math.abs((x - W.x) * W.ex + (z - W.z) * W.ez) < WHARF_SHIP_L / 2 + PIER_W + 4 && (x - W.x) * W.nx + (z - W.z) * W.nz > -PIER_LEN;
  E.forEach((e, i) => {
    if (i === wi) return;   // (the wharf's stretch: nothing else moored there)
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az), ex = (e.bx - e.ax) / L, ez = (e.bz - e.az) / L, { nx, nz } = e, yaw = Math.atan2(-ez, ex);
    const paint = (r: number) => BOAT_PAINTS[Math.floor(r * 97) % BOAT_PAINTS.length];
    for (let k = 0; k < Math.floor(L / 30); k++) {
      const t = (k + 0.5) / Math.floor(L / 30), rx = e.ax + (e.bx - e.ax) * t, rz = e.az + (e.bz - e.az) * t, r = hash2(i, k, plan.seed, 0x91e7);
      if (L >= 45 && r < 0.33 && !byShip(rx, rz)) {
        H!.piers.push({ edge: i, x: rx, z: rz });
        const seed = plan.seed + i * 31 + k, py = Math.atan2(-nz, nx);
        for (const sd of [-1, 1]) for (let k2 = 0; k2 < 2; k2++) {
          const r2 = hash2(seed, k2 * 2 + (sd > 0 ? 1 : 0), 0, 0x9e1);
          if (r2 > 0.7) continue;
          const kind: BoatKind = r2 < 0.3 ? "cruiser" : r2 < 0.5 ? "sailboat" : "rowboat", { beam, len: bl } = boatSize(kind), d = 9 + k2 * 15, off = PIER_W / 2 + 0.8 + beam / 2;
          if (d + bl / 2 > PIER_LEN + 2) continue;
          H!.boats.push({ kind, x: rx + nx * d + ex * sd * off, z: rz + nz * d + ez * sd * off, yaw: py + (r2 < 0.4 ? Math.PI : 0), paint: paint(r2) });
        }
      } else if (r < 0.75) {
        const kind: BoatKind = r < 0.45 ? "cruiser" : r < 0.6 ? "sailboat" : "rowboat", { beam } = boatSize(kind);
        H!.boats.push({ kind, x: rx + nx * (1 + beam / 2), z: rz + nz * (1 + beam / 2), yaw: yaw + (r < 0.55 ? Math.PI : 0), paint: paint(r) });
      }
    }
  });
  return H;
}
// A lifeguard tower on the sand, facing the sea (yaw): legs, a hut with a red roof, a ramp.
function lifeguardTower(s: Batch, x: number, y: number, z: number, yaw: number) {
  const c = Math.cos(yaw), sn = Math.sin(yaw), at = (u: number, v: number): [number, number] => [x + c * u + sn * v, z - sn * u + c * v];
  for (const [u, v] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const [px, pz] = at(u, v); s.box(px, y + 1.0, pz, 0.12, 2.0, 0.12, 0xf2f0ea, yaw); }
  const [hx, hz] = at(0, 0); s.box(hx, y + 2.6, hz, 2.0, 1.2, 2.0, 0xf2f0ea, yaw); s.prism(hx, y + 3.45, hz, 2.3, 0.5, 2.3, 0xc0392b, yaw);
  const [wx, wz] = at(1.01, 0); s.box(wx, y + 2.75, wz, 0.02, 0.5, 1.4, 0x26313d, yaw);
  const [rx, rz] = at(-2.0, 0); s.boxR(rx, y + 1.0, rz, 2.6, 0.08, 0.8, 0xc8b8a0, 0, yaw, 0.75);
}

// Which way a polygon winds: +1 if its inside is on the left of each edge, (-z, x) from its
// direction (a positive shoelace sum in x, z), else -1. (A winding river's middle can lie outside
// it: this says which side of each edge is the water.)
function winding(poly: [number, number][]) {
  let A = 0;
  for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; A += x0 * z1 - x1 * z0; }
  return A >= 0 ? 1 : -1;
}
// Boats moored along a river stretch's long quays (s: the solid batch, boats.ts models): now and
// then a cruiser, a narrowboat, a yacht or a rowing boat lying alongside, a metre off the wall.
// (None along a bridge's side: water across the street there, or no block at all where the
// town's edge street crosses the river.)
// Boats moored along the river's banks (world coordinates), by water block: every bank's laid out
// together, then any that would lie in one laid out before it left out (round a bend, across a
// narrow stretch from the far bank, where two blocks' banks meet). Worked out once a city.
interface RiverBoat { kind: BoatKind; x: number; z: number; yaw: number; paint: number; r: number }
const RIVER_BOATS = new WeakMap<CityGraph, Map<number, RiverBoat[]>>();
function riverBoats(G: CityGraph, seed: number): Map<number, RiverBoat[]> {
  let out = RIVER_BOATS.get(G);
  if (out) return out;
  out = new Map();
  const kept: RiverBoat[] = [];
  for (const blk of G.blocks) {
    if (!blk.water) continue;
    const poly = blk.poly, wd = winding(poly), mine: RiverBoat[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 30) continue;
      const across = G.blockAt((ax + bx) / 2 + (bz - az) / L * wd * 24, (az + bz) / 2 - (bx - ax) / L * wd * 24);
      if (!across || across.water) continue;
      for (let k = 0; k < Math.floor(L / 25); k++) {
        const r = hash2(blk.id * 31 + i, k, seed, 0xb0a7);
        if (r > 0.45) continue;
        const t = (k + 0.5) / Math.floor(L / 25), ex = (bx - ax) / L, ez = (bz - az) / L;
        const nx = -ez * wd, nz = ex * wd;
        // (The Victorian city has no motor cruisers: narrowboats in their place.)
        const kind: BoatKind = r < 0.1 ? "narrowboat" : r < 0.25 ? (CS.victorian ? "narrowboat" : "cruiser") : r < 0.37 ? "sailboat" : "rowboat", { beam, len } = boatSize(kind);
        const b: RiverBoat = { kind, x: ax + (bx - ax) * t + nx * (1 + beam / 2), z: az + (bz - az) * t + nz * (1 + beam / 2),
          yaw: Math.atan2(-ez, ex) + (hash2(blk.id, i * 7 + k, seed, 0xb0a8) < 0.5 ? Math.PI : 0), paint: BOAT_PAINTS[Math.floor(r * 97) % BOAT_PAINTS.length], r: Math.hypot(len, beam) / 2 };
        if (kept.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < o.r + b.r + 0.5)) continue;
        kept.push(b); mine.push(b);
      }
    }
    out.set(blk.id, mine);
  }
  RIVER_BOATS.set(G, out);
  return out;
}
function buildBoats(s: Batch, blk: CBlock, ox: number, oz: number, seed: number, G: CityGraph) {
  for (const b of riverBoats(G, seed).get(blk.id) ?? []) if (inTile(b.x - ox, b.z - oz)) boatAt(s, b.kind, b.x - ox, -1.5, b.z - oz, b.yaw, b.paint);   // (each boat by the tile it lies in)
}

// A city block (tile-local): its site or district buildings. A block of the old grid's shape (a
// 42 m square, sides north, south, west and east) is drawn by the grid's builders in the tile's
// own axes; others, as a plain lot for now.
function buildBlockPart(ground: Batch, solid: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, rnd: Rand, takeSlot: ((text: string, style: SignStyle) => ReturnType<SignAtlas["uv"]> | null) | null) {
  const cx = blk.kx, cz = blk.kz, seed = plan.seed, district: District = blk.park ? "park" : plan.district(cx, cz);
  // The freeway's off-ramp and its (super)block: drawn on the freeway's line, whatever its shape.
  if (plan.interchangeAt(cx, cz)) { buildInterchange(ground, solid, plan, blk, ox, oz); return { stalls: [] as StallPose[], site: siteLayout(plan, cx, cz) }; }
  // A city that lists its contents: the block's recipes, as listed.
  if (plan.contents) {
    const dcx = DC.cx, dcz = DC.cz;
    DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz); DC.stalls = [];
    // (A site on an anchored block: what is drawn in its frame has its door spots on the anchor's
    // side, as the rules draw it.)
    const site = siteLayout(plan, cx, cz);
    let at: [number, number, number] | null = null, map: typeof DOOR_SPOTS.map = null;
    if (blk.anchor && (site.kind === "dock" || site.kind === "garage" || site.kind === "lot" || site.kind === "stand")) {
      const { face, delta } = blk.anchor, W = plan.graph.facePt(face, delta, 0), [rx, rz] = frameApply({ ox: 0, oz: 0, rot: W.h }, 9, 18), real = blk.sides.indexOf(face);
      at = [W.x - rx, W.z - rz, W.h]; map = (side, a) => (side === 0 ? [real, a + delta] : null);
    }
    const inSite = (r: Recipe) => !!at && !!r.at && Math.abs(r.at[0] - at[0]) < 0.02 && Math.abs(r.at[1] - at[1]) < 0.02;
    for (const r of plan.contents.blocks.get(blk.id) ?? []) {
      DOOR_SPOTS.map = inSite(r) ? map : null;
      try { drawRecipe(r, ground, solid, (fr, fn) => inFrame(fr, [ground, solid, DC.lamps], fn)); } finally { DOOR_SPOTS.map = null; }
    }
    DC.cx = dcx; DC.cz = dcz;
    return { stalls: DC.stalls, site };
  }
  const x0 = Math.min(...blk.poly.map((p) => p[0])), z0 = Math.min(...blk.poly.map((p) => p[1]));
  // (The pop-up city's blocks are each one panel, buildPopupBlock, but its box works, which has the
  // grid block's dock: buildDockSite.)
  if (CS.popup && facilityAt(plan, cx, cz) !== "boxWorks") {
    const dcx = DC.cx, dcz = DC.cz;
    DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
    buildPopupBlock(ground, solid, plan, blk, ox, oz, district, rnd);
    DC.cx = dcx; DC.cz = dcz;
    return { stalls: [] as StallPose[], site: siteLayout(plan, cx, cz) };
  }
  // (The storybook city's blocks are all built by their lots, whatever their shape; so is a
  // hand-shaped block, square or not, but for a square one with a site, which keeps the grid's.)
  if (!blk.square || CS.storybook || CS.victorian || (plan.fileLots(blk.id) && siteLayout(plan, cx, cz).kind === "kerb")) {
    const dcx = DC.cx, dcz = DC.cz, site = siteLayout(plan, cx, cz);
    DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
    let stalls: StallPose[] = [];
    if (blk.anchor && (site.kind === "dock" || site.kind === "garage" || site.kind === "lot" || site.kind === "stand")) {
      // A site on its anchor: drawn as on the grid's block (its side 0 against the anchor's
      // face, `delta` along), in that frame; lots round it.
      const { face, delta } = blk.anchor, G = plan.graph, W = G.facePt(face, delta, 0), [rx, rz] = frameApply({ ox: 0, oz: 0, rot: W.h }, 9, 18);
      const fr: Frame2 = { ox: W.x - ox - rx, oz: W.z - oz - rz, rot: W.h }, real = blk.sides.indexOf(face);
      const keep = siteSquare(G, blk.anchor).map(([x, z]) => [x - ox, z - oz] as [number, number]);
      buildLots(ground, solid, plan, blk, ox, oz, district, rnd, keep);
      const L = { ...site, side: 0 } as typeof site;
      DOOR_SPOTS.map = (side, a) => (side === 0 ? [real, a + delta] : null);
      DC.stalls = [];
      try {
        inFrame(fr, [ground, solid, DC.lamps], () => {
          place("asphalt", {}, ground, solid, rnd);
          if (L.kind === "garage") place("garage", { side: 0, open: !CS.storybook }, ground, solid, rnd);
          else if (L.kind === "dock") place("dock", { L: plainOf(L), district, hs: cm2(plan.downtownHeight(cx, cz)) }, ground, solid, rnd);
          else if (L.kind === "lot") place("rentalLot", { L: plainOf(L) }, ground, solid, rnd);
          else if (L.kind === "stand") {
            // (A stand stands in its district's ground, as on the grid's block: a park round it, or
            // an industrial yard with its warehouse behind; not on bare asphalt.)
            const B = { x0: STREET, z0: STREET, x1: BLOCK, z1: BLOCK };
            if (district === "industrial") buildIndustrial(ground, solid, B, rnd, L);
            else if (district === "park") buildPark(ground, solid, B, rnd, standKeepOut(L));
            place("stand", { L: plainOf(L) }, ground, solid, rnd);
          }
        });
      } finally { DOOR_SPOTS.map = null; }
      stalls = DC.stalls;
    } else buildLots(ground, solid, plan, blk, ox, oz, district, rnd);
    DC.cx = dcx; DC.cz = dcz;
    return { stalls, site };
  }
  const f: Frame2 = { ox: x0 - STREET - ox, oz: z0 - STREET - oz, rot: 0 };
  let stalls: StallPose[] = [];
  const site = siteLayout(plan, cx, cz);
  const dcx = DC.cx, dcz = DC.cz;
  DC.cx = cx; DC.cz = cz; DC.fac = facilityAt(plan, cx, cz);
  DC.stalls = [];
  inFrame(f, [ground, solid, DC.lamps], () => {
    // Asphalt under the block (where its buildings leave it bare).
    place("asphalt", {}, ground, solid, rnd);
    const B = { x0: STREET, z0: STREET, x1: BLOCK, z1: BLOCK }, square: [number, number][] = [[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]];
    if (site.kind === "garage") place("garage", { side: site.side, open: !CS.storybook }, ground, solid, rnd);
    else if (site.kind === "dock") place("dock", { L: plainOf(site), district, hs: cm2(plan.downtownHeight(cx, cz)) }, ground, solid, rnd);
    else if (site.kind === "lot") place("rentalLot", { L: plainOf(site) }, ground, solid, rnd);
    else if (CS.townSquare && district === "downtown" && plan.coreDistance(cx, cz) < 0.8) place("townSquare", { rect: rectOf(B) }, ground, solid, rnd);
    else if (plan.graph.block(cx, cz)?.id === plan.plaza) { place("ground", { pts: square, top: LOT_TOP, c: "pavers" }, ground, solid, rnd); place("plaza", { pts: square }, ground, solid, rnd); }
    else {
      switch (district) {
        case "downtown": buildDowntown(ground, solid, B, plan.downtownHeight(cx, cz), rnd); break;
        case "commercial": buildCommercial(ground, solid, B, rnd); break;
        case "residential": buildResidential(ground, solid, B, rnd); break;
        case "industrial": buildIndustrial(ground, solid, B, rnd, site.kind === "stand" ? site : null); break;
        case "park": buildPark(ground, solid, B, rnd, site.kind === "stand" ? standKeepOut(site) : null); break;
      }
      if (site.kind === "stand") place("stand", { L: plainOf(site) }, ground, solid, rnd);
      if (facilitySign(plan, cx, cz)) place("bladeSigns", {}, ground, solid, rnd);
      // Main Street towns have a water tower with the town's name, over a back garden.
      if (CS.townSquare && district === "residential" && hash2(cx, cz, seed, 0x77e) < 0.06) place("waterTower", { x: 39, z: 39 }, ground, solid, rnd);
    }
    if ((district === "commercial" || district === "downtown" || district === "industrial") && rnd() < CS.billboards) {
      const sp = billboardSpot(B, rnd);
      if (sp) place("billboard", { r: rectOf(sp.r), top: cm2(sp.top), side: sp.side, ad: sp.ad }, ground, solid, rnd);
    }
  });
  stalls = DC.stalls;
  DC.cx = dcx; DC.cz = dcz;
  return { stalls, site };
}

// (A site's layout as plain data, for its recipe.)
const plainOf = <T,>(L: T): T => JSON.parse(JSON.stringify(L));
// The facility's sign's slot in the sign atlas (null in probe builds, or with no sign).
function facilityUV() {
  const sign = DC.takeSlot ? facilitySign(DC.plan, DC.cx, DC.cz) : null;
  return sign ? DC.takeSlot!(sign.text, sign.style) : null;
}
// The asphalt under a grid block or a site's square (where its buildings leave it bare).
DRAW.asphalt = (_R, g) => {
  modernPave(g, PAVE_ASPHALT);
  g.box((STREET + BLOCK) / 2, -0.05, (STREET + BLOCK) / 2, BLOCK - STREET, 0.1, BLOCK - STREET, C.asphalt);
  g.aux.set(0, 0, -1);
};
// A parking garage (garage.ts), its ramp on side `side`; `open`, its top deck open.
DRAW.garage = (R, g, s, rnd) => { buildGarage(g, s, R.side as number, rnd, DC.plan.seed, !!R.open); };
// A dock site (facilities.ts DockLayout `L`): its warehouse (or the knitting works) and yard.
DRAW.dock = (R, g, s, rnd) => { buildDockSite(g, s, R.L as DockLayout, R.district as District, R.hs as number, rnd, DC.quads, facilityUV()); };
// A rental lot (facilities.ts LotLayout `L`): its office and stalls; the stalls' trucks' places,
// tile-local, for the fleet.
DRAW.rentalLot = (R, g, s, rnd) => {
  const rot = frameRot();
  for (const p of buildRentalLot(g, s, R.L as LotLayout, rnd, DC.quads, facilityUV())) { [p.x, p.z] = toTile(p.x, p.z); p.h += rot; DC.stalls.push(p); }
};
// A park's or a yard's stand (facilities.ts StandLayout `L`).
DRAW.stand = (R, g, s, rnd) => { buildStand(g, s, R.L as StandLayout, rnd); };
// The Main Street town's square on `rect` (decor.ts buildTownSquare).
DRAW.townSquare = (R, g, s, rnd) => {
  const B = rectFrom(R.rect), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  buildTownSquare(g, s, B, rnd);
  for (const [dx, dz] of [[-1, 1], [1, 1], [1, -1]]) cityTree(s, cx + dx * 16, CURB_H, cz + dz * 14, range(rnd, 6, 8), range(rnd, 1.8, 2.4), pick(rnd, CS.trees.greens), rnd);
};
// A facility's blade signs, one on each side of its grid block.
DRAW.bladeSigns = (_R, _g, s) => { const uv = facilityUV(); if (uv) for (let side = 0; side < 4; side++) bladeSign(s, side, DC.quads, uv); };
// The town's water tower with its name, at (x, z).
DRAW.waterTower = (R, _g, s) => { waterTower(s, R.x as number, R.z as number, DC.takeSlot ? DC.takeSlot(DC.plan.name.toUpperCase(), { bg: "#a8c4d8", fg: "#1d2f5a", logo: false }) : null); };
// A billboard on the roof `r` (its top `top`), facing side `side`, its ad (decor.ts AD_POOLS).
DRAW.billboard = (R, _g, s) => { drawBillboard(s, rectFrom(R.r), R.top as number, R.side as number, R.ad as [string, number]); };

// A generator (see ChunkStreamer): the doors in one stage, the block in the next. (Each stage
// runs whole: cityBatches works through module state, CS and DC, that a stage leaves as it found
// it for whatever runs between stages. Sign slots and lamp sites are taken only in the last stage,
// after the last yield, so a build dropped at a yield, ChunkStreamer.clear, holds nothing.)
export function makeCityChunkBuilder(mats: CityMaterials, plan: CityPlan, fleet: FleetBuilder | null = null): (cx: number, cz: number) => ChunkBuild {
  return function* (cx, cz) {
    // The entrance doors of the tile's kerb facilities (one per side, where kerbDoors found the building).
    const G = plan.graph, doors = G.tile(cx, cz).blocks.map((b) => G.blocks[b]).filter((b) => b.inCity).flatMap((b) => kerbDoors(plan, b.kx, b.kz).map((d, side) => d && { d, f: b.sides[side], b }));
    yield;
    const slots: number[] = [];
    const takeSlot = (text: string, style: SignStyle) => { const k = signAtlas.alloc(text, style); if (k >= 0) slots.push(k); return k >= 0 ? signAtlas.uv(k) : null; };
    const { ground, solid, lamps, stalls, district } = cityBatches(plan, cx, cz, takeSlot);
    // (Each drawn as on the grid's side 0, in a frame on its face: local (a + 9, n + 18) is the face's (a, n).)
    doors.forEach((e) => {
      if (!e) return;
      const P = G.facePt(e.f, 0, 0), [rx, rz] = frameApply({ ox: 0, oz: 0, rot: P.h }, 9, 18);
      inFrame({ ox: P.x - cx * BLOCK - rx, oz: P.z - cz * BLOCK - rz, rot: P.h }, [solid, ground, lamps], () => {
        entranceDoor(solid, { ...e.d, side: 0 });
        // (The storybook city's trades have their emblem over the door: storybook-trades.ts.)
        // (The sketch city's trades have their sign hung over the door: sketch-trades.ts.)
        if (plan.style.sketch) { const y0 = e.d.y ?? CURB_H, [x, z] = frontPt(0, e.d.a, e.d.n); skEmblem(solid, DC.ink, facilityAt(plan, e.b.kx, e.b.kz), x, z, y0, y0 + e.d.h); }
        if (plan.style.storybook) { const y0 = e.d.y ?? CURB_H, [x, z] = frontPt(0, e.d.a, e.d.n), l = storyEmblem(solid, facilityAt(plan, e.b.kx, e.b.kz), x, z, y0, y0 + e.d.h, true); if (l) DC.lampSites.push(...l); }
        // (The Victorian city's facilities have their name over the door, on a signwriter's board
        // in gilt edged in gilt: signs.ts facilitySign.)
        const sign = plan.style.victorian && !e.d.plain ? facilitySign(plan, e.b.kx, e.b.kz) : null, uv = sign ? takeSlot(sign.text, sign.style) : null;
        if (uv) {
          const d = FRONT_NODE[0][2], w = 3.4, y = (e.d.y ?? CURB_H) + e.d.h + 0.45;
          fspan(solid, 0, e.d.a - w / 2 - 0.07, e.d.a + w / 2 + 0.07, y - 0.32, y + 0.32, e.d.n - 0.1, e.d.n - 0.02, 0xc9a44a);
          signQuad(DC.quads, uv, 0, e.d.a, e.d.n - 0.11, y, w, w / 8, -RIGHT[d][0], -RIGHT[d][1]);
        }
      });
    });
    const group = new THREE.Group();
    for (const [b, m] of [[ground, mats.ground], [solid, mats.solid], [lamps, mats.lamp]] as const) {
      const mesh = b.build(m);
      if (mesh) group.add(mesh);
    }
    const ink = DC.ink.build();   // (the sketch city's lines: sketch.ts)
    if (ink) group.add(ink);
    const cards = DC.pp?.build(popupCardMaterial(), ppShadowMaterial());   // (the pop-up city's cards: city-popup/popup-cards.ts)
    if (cards) group.add(cards);
    let signMesh: SignMesh | null = null;
    if (DC.quads.length) {
      const mesh = new THREE.Mesh(quadGeometry(DC.quads), signAtlas.material);
      group.add(mesh); signMesh = signAtlas.attach(mesh, slots, DC.ads);
    }
    if (DC.mquads.length) group.add(new THREE.Mesh(quadGeometry(DC.mquads), marquee.material));
    const plateMesh = DC.plates?.build() ?? null;
    if (plateMesh) group.add(plateMesh.mesh);
    const pools = DC.pools.build(); if (pools) group.add(pools);
    const lampSites = DC.lampSites.slice();
    if (lampSites.length) LAMP_SITES.set(group, lampSites);   // their light: applyLampLight
    if (plan.style.victorian) group.userData.lampPool = 0.45;   // (a gas flame lights less of the street than an electric lamp)
    group.userData.onDispose = () => { for (const k of slots) signAtlas.release(k); if (signMesh) signAtlas.detach(signMesh); plateMesh?.dispose(); LAMP_SITES.delete(group); };
    // Kept out of the scene (ChunkStreamer's cache): its lamps light nothing meanwhile. Its sign and
    // plate slots stay held, so it comes back as it was.
    group.userData.onStash = () => { LAMP_SITES.delete(group); };
    group.userData.onRestore = () => { if (lampSites.length) LAMP_SITES.set(group, lampSites); };
    if (stalls.length && fleet) { const f = fleet(stalls); if (f) group.add(f); }
    group.userData.district = district;
    registerTradeSpins(group);   // (the emblems' moving parts: storybook-trades.ts TradeSpinners)
    return group;
  };
}

// ---- shared pieces --------------------------------------------------------------------------
// A city tree's recipe (plantTree): its place (x, y, z), height, crown, kind (CS.trees.kinds) and green
// (CS.trees.greens, as the season colours it; or its own colour, c).
DRAW.tree = (R, g, s, rnd) => {
  const greens = CS.trees.greens;
  if (R.pit) DRAW.pit(R, g, s, rnd);
  PLACED.trees.push(...toTile(R.x as number, R.z as number));   // (its trunk's place, for trees drawn by rule after it: treeRoom)
  drawTree(s, R.x as number, (R.y as number | undefined) ?? CURB_H, R.z as number, R.h as number, R.r as number, CS.trees.kinds[R.kind as number] ?? CS.trees.kinds[0], R.g !== undefined ? greens[(R.g as number) % greens.length] : R.c as number, rnd);
};
// A streetlight (x, z), its lamp at the end of its arm over the road (hx, hz); in the storybook
// city a shepherd's crook.
DRAW.lamp = (R, _g, s) => {
  const px = R.x as number, pz = R.z as number, hx = R.hx as number, hz = R.hz as number;
  pavementObstacle(px, pz, 0.15, PK.lamp);
  if (CS.storybook) { const l = storyLamp(s, px, pz, hx, hz, 0); DC.lampSites.push(l[0], l[1], l[2]); return; }
  if (CS.popup) { popupLamp(px, pz, CURB_H); return; }
  if (CS.sketch) { const l = skLamp(s, DC.ink, px, pz, hx, hz, CURB_H); DC.lampSites.push(l[0], l[1], l[2]); return; }
  if (CS.victorian) { const l = vicLamp(s, px, pz, hx, hz, 0); DC.lampSites.push(l[0], l[1], l[2]); return; }
  const along = Math.abs(hz - pz) > Math.abs(hx - px);   // (the arm across an east-west street: along z)
  s.cyl(px, 3.75, pz, 0.1, 7.5, C.pole, 6);
  s.span(Math.min(px, hx) - 0.06, 7.35, Math.min(pz, hz) - 0.06, Math.max(px, hx) + 0.06, 7.47, Math.max(pz, hz) + 0.06, C.pole);
  s.aux.set(0, 0, -2); s.box(hx, 7.3, hz, along ? 0.35 : 0.7, 0.16, along ? 0.7 : 0.35, C.lampHead); s.aux.set(0, 0, -1);
  DC.lampSites.push(hx, 7.2, hz);
};
// A street tree's pit (the tree itself is a tree of its own).
DRAW.pit = (R, g) => {
  if (CS.popup) return;   // (the pop-up town's trees stand on the paper)
  if (CS.sketch) { const x = R.x as number, z = R.z as number, y = CURB_H + 0.01; DC.ink.poly([[x - 0.7, y, z - 0.7], [x + 0.7, y, z - 0.7], [x + 0.7, y, z + 0.7], [x - 0.7, y, z + 0.7]], true, 0.05); return; }   // (the sketch city's: its edge inked)
  g.box(R.x as number, CURB_H + 0.0125, R.z as number, 1.4, 0.025, 1.4, 0x5a4a38); };   // (its top over a path's it can meet: shared planes flicker)
// The storybook city's bunting across a street, between striped poles at (x, z) and (bx, bz).
DRAW.bunting = (R, _g, s) => {
  const ax = R.x as number, az = R.z as number, bx = R.bx as number, bz = R.bz as number;
  // (One in five is the Very Long Scarf instead: storybook-street.ts.)
  if (hash2(Math.round(ax * 10), Math.round(az * 10), R.salt as number, 0x5ca4) < 0.2) storyScarf(s, ax, az, bx, bz, 0, R.salt as number);
  else bunting(s, ax, az, bx, bz, 0, R.salt as number);
  pavementObstacle(ax, az, 0.15, PK.lamp); pavementObstacle(bx, bz, 0.15, PK.lamp);
};

// ---- Ryder rental lot -------------------------------------------------------------------------
// A lot of rental trucks parked nose to the street (main.ts bakes the real models in), a
// tractor-trailer along the back, the rental office on the front corner and a pylon sign. Swaps
// happen at the kerb in front, where the next truck waits.
function buildRentalLot(g: Batch, s: Batch, L: LotLayout, rnd: Rand, quads: Quad[], uv: ReturnType<SignAtlas["uv"]> | null): StallPose[] {
  const side = L.side, d = FRONT_NODE[side][2], face = FACE_OF[side];
  const ox = -RIGHT[d][0], oz = -RIGHT[d][1];
  fspan(g, side, 9, 51, 0, 0.02, 0, 42, 0x3b3c40);
  for (const st of L.stalls) for (const k of [-2.1, 2.1]) fspan(g, side, st.a + k - 0.06, st.a + k + 0.06, 0.02, 0.03, 3, LOT_STALL_REAR + 0.6, C.white);
  fspan(g, side, 13, 41, 0.02, 0.03, LOT_TRACTOR_N - 1.9, LOT_TRACTOR_N - 1.8, C.white);
  // Office: white with a Ryder-red fascia.
  const o = frontRect(side, 38.6, 48.5, 3, 13);
  const top = facadeBox(s, o.x0, o.z0, o.x1, o.z1, 0, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }], 0xf2f2ee, face, FACADE.LOBBY);
  s.span(o.x0 - 0.06, top, o.z0 - 0.06, o.x1 + 0.06, top + 0.7, o.z1 + 0.06, 0xce1126);
  flatRoof(s, o, top + 0.7, 0xf2f2ee, rnd, 1);
  // Pylon sign by the street corner.
  const [px, pz] = frontPt(side, 11.4, 1.0);
  s.cyl(px, 3.6, pz, 0.2, 7.2, 0x8a8f94, 8);
  fspan(s, side, 9.2, 13.6, 6.9, 8.3, 0.75, 1.25, 0xce1126);
  // Fence round the back and sides.
  const fence = (a0: number, a1: number, n0: number, n1: number) => {
    const len = Math.hypot(a1 - a0, n1 - n0), k = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k, n = n0 + (n1 - n0) * i / k; fspan(s, side, a - 0.05, a + 0.05, 0, 1.9, n - 0.05, n + 0.05, 0x8a8f94); }
    for (const y of [1.0, 1.85]) fspan(s, side, Math.min(a0, a1) - 0.03, Math.max(a0, a1) + 0.03, y, y + 0.05, Math.min(n0, n1) - 0.03, Math.max(n0, n1) + 0.03, 0x8a8f94);
  };
  fence(9.3, 50.7, 41.6, 41.6); fence(9.3, 9.3, 2, 41.6); fence(50.7, 50.7, 14, 41.6);
  for (const k of [0, 1, 2]) { const [fx, fz] = frontPt(side, 15 + k * 1.8, 0.6); flagpole(s, fx, fz, 7.5, k === 1 ? [0xffffff, 0xce1126] : [0xce1126, 0xffffff], d * Math.PI / 2); }
  if (uv) {
    for (const k of [1, -1]) signQuad(quads, uv, side, 11.4, 1.0 - k * 0.26, 7.6, 4.2, 0.52, ox * k, oz * k);
    signQuad(quads, uv, side, 43.55, 2.88, top + 0.35, 5.2, 0.65, ox, oz);
  }
  // Parked trucks: noses to the street, and the tractor along the back.
  const out: StallPose[] = [];
  const hOut = ((d + 1) % 4) * Math.PI / 2, hAlong = d * Math.PI / 2;
  for (const st of L.stalls) {
    if (!st.model) continue;
    const [x, z] = frontPt(side, st.a, LOT_STALL_REAR + truckExtents(st.model).rear);
    out.push({ model: st.model, x, z, h: hOut });
  }
  const [tx, tz] = frontPt(side, L.tractorA, LOT_TRACTOR_N);
  out.push({ model: "tractor", x: tx, z: tz, h: hAlong });
  return out;
}
// doorWalls gives, for each side's door, how far behind its plane the wall it stands in is: the
// worst of three level rays across its width at waist height. It is Infinity where nothing faces the street within
// 3 m, and null where the side has no door. (Tests only: test/orphandoors.ts.)
export function doorWalls(plan: CityPlan, bx: number, bz: number): (number | null)[] {
  const ds = kerbDoors(plan, bx, bz), blk = plan.blockOf(bx, bz);
  if (!blk || !ds.some((d) => d)) return ds.map(() => null);
  const tx = Math.floor(blk.cx / BLOCK), tz = Math.floor(blk.cz / BLOCK), ox = tx * BLOCK, oz = tz * BLOCK;
  // (The pop-up city's buildings are cards, standing as drawn, in their own batch beside the solid one.)
  const solid = cityBatches(plan, tx, tz, null).solid.view().pos, cards = DC.pp?.b.view().pos;
  const pos = cards ? new Float32Array(solid.length + cards.length) : solid;
  if (cards) { pos.set(solid); pos.set(cards, solid.length); }
  if (!pos.length) return ds.map((d) => (d ? Infinity : null));
  const probe = new LevelProbe(pos, 4), o = new THREE.Vector3(), dir = new THREE.Vector3();
  const out = ds.map((d) => {
    if (!d) return null;
    let worst = 0;
    for (const k of [-0.7, 0, 0.7]) {
      const tx2 = -d.nz, tz2 = d.nx;   // tx2 and tz2 point along the face.
      o.set(d.x + d.nx * 1 + tx2 * k * d.half - ox, (d.y ?? CURB_H) + 1.1, d.z + d.nz * 1 + tz2 * k * d.half - oz);
      dir.set(-d.nx, 0, -d.nz);
      let dist = Infinity;
      for (const h of probe.hits(o, dir)) if (h.nx * -d.nx + h.nz * -d.nz < -0.5) { dist = h.distance - 1; break; }
      worst = Math.max(worst, dist);
    }
    return worst;
  });
  return out;
}
function buildPopupBlock(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand) {
  const xs = blk.poly.map((p) => p[0] - ox), zs = blk.poly.map((p) => p[1] - oz), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  // (A panel needs the grid's square: four corners, 42 m a side to a few centimetres.)
  const square = blk.poly.length === 4 && Math.abs(x1 - x0 - (BLOCK - STREET)) < 0.1 && Math.abs(z1 - z0 - (BLOCK - STREET)) < 0.1;
  if (!square) { buildLots(g, s, plan, blk, ox, oz, "park", rnd); return; }
  const L = popupLayout(district, rnd(), rnd());
  // (A field left out where it has none: a row's empty fields read back as absent.)
  place("ppBlock", { rect: [cm2(x0), cm2(z0), cm2(x1), cm2(z1)], ...(L.rows ? { rows: L.rows } : {}), corners: L.corners === "fire" ? "fire" : L.corners ? 1 : 0, ...(L.centre ? { centre: L.centre } : {}) }, g, s, rnd);
}
const KERB_DOORS = new Map<string, (KerbDoor | null)[]>();
// (Tests: when `out` is set, kerbDoors adds a line for each painted door it leaves showing beside a
// real one. Only blocks worked out while it is set: the doors are cached.)
export const DOOR_CLASHES: { out: string[] | null } = { out: null };
let kerbDoorsSeed = NaN;
const DOOR_PROBE_MAT = new THREE.MeshBasicMaterial();
// The probe's rays, all level: the same test three.js's raycaster makes against a front-side mesh
// (ray.intersectTriangle with back faces culled, hits in order of distance, the face's normal),
// but only against the triangles that reach the ray's height, found once per height. The
// raycaster tries every triangle in the block for every ray, which made a block's doors cost
// several times the block itself.
class LevelProbe {
  private byY = new Map<number, number[]>();
  private ray = new THREE.Ray(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3();
  private p = new THREE.Vector3(); private nrm = new THREE.Vector3();
  constructor(private pos: ArrayLike<number>, private far: number) {}
  private trisAt(y: number) {
    let t = this.byY.get(y);
    if (t) return t;
    t = [];
    const P = this.pos;
    for (let i = 0; i + 8 < P.length; i += 9) {
      const y0 = P[i + 1], y1 = P[i + 4], y2 = P[i + 7];
      if (Math.min(y0, y1, y2) <= y + 1e-6 && Math.max(y0, y1, y2) >= y - 1e-6) t.push(i);
    }
    this.byY.set(y, t);
    return t;
  }
  // Every hit along the ray from `o` in direction `d` (level), nearest first: distance and the face normal's x and z.
  hits(o: THREE.Vector3, d: THREE.Vector3): { distance: number; nx: number; nz: number }[] {
    const out: { distance: number; nx: number; nz: number }[] = [], P = this.pos;
    this.ray.set(o, d);
    for (const i of this.trisAt(o.y)) {
      this.a.set(P[i], P[i + 1], P[i + 2]); this.b.set(P[i + 3], P[i + 4], P[i + 5]); this.c.set(P[i + 6], P[i + 7], P[i + 8]);
      if (!this.ray.intersectTriangle(this.a, this.b, this.c, true, this.p)) continue;
      const distance = o.distanceTo(this.p);
      if (distance > this.far) continue;
      THREE.Triangle.getNormal(this.a, this.b, this.c, this.nrm);
      out.push({ distance, nx: this.nrm.x, nz: this.nrm.z });
    }
    return out.sort((x, y) => x.distance - y.distance);
  }
  first(o: THREE.Vector3, d: THREE.Vector3) { const h = this.hits(o, d); return h.length ? h[0] : null; }
}
// What stands on the pavements round block (bx, bz) and in front of its buildings (street trees,
// lights, furniture, sign posts, yard trees), as world circles, for the driver's walks
// (chores.ts): found by building the chunks that hold the block and its four streets with the
// recorder on. Cached per block, like the doors: a pure function of the city.
export interface PavementObstacle { x: number; z: number; r: number; kind?: number }   // kind: decor.ts PK
// A vehicle parked in a dock's yard, axis-aligned: its middle and half its size along x and z.
export interface ParkedObstacle { x: number; z: number; hx: number; hz: number }
const PAVEMENT_CACHE = new Map<string, PavementObstacle[]>();
let pavementSeed = NaN;
export function pavementObstacles(plan: CityPlan, bx: number, bz: number): PavementObstacle[] {
  if (plan.dressing !== pavementSeed) { PAVEMENT_CACHE.clear(); PARKED_CACHE.clear(); pavementSeed = plan.dressing; }
  const key = `${plan.seed}|${plan.dressing}|${plan.style.id}|${bx},${bz}`;
  const hit = PAVEMENT_CACHE.get(key);
  if (hit) return hit;
  const out: PavementObstacle[] = [], parked: ParkedObstacle[] = [];
  // The tiles that draw the block and its streets (on the grid: its own, which holds its north
  // and west streets, and the next ones east and south).
  const G = plan.graph, blk = plan.blockOf(bx, bz);
  if (!blk) { PAVEMENT_CACHE.set(key, []); PARKED_CACHE.set(key, []); return []; }
  const own = [Math.floor(blk.cx / BLOCK), Math.floor(blk.cz / BLOCK)], tiles = [own];
  for (const f of blk.faces) { const p = G.streetPt(f >> 1, G.streets[f >> 1].len / 2, 0), t = [Math.floor(p.x / BLOCK), Math.floor(p.z / BLOCK)]; if (!tiles.some((q) => q[0] === t[0] && q[1] === t[1])) tiles.push(t); }
  for (const [cx, cz] of tiles) {
    const rec: number[] = [], boxes: number[] = [];
    PAVEMENT.out = rec; PAVEMENT.boxes = boxes; BATCH.dry = true;   // placement only: no geometry (its yard's vehicles, and those parked in its streets)
    try { cityBatches(plan, cx, cz, null); } finally { PAVEMENT.out = PAVEMENT.boxes = null; BATCH.dry = false; }
    for (let i = 0; i < rec.length; i += 4) out.push({ x: cx * BLOCK + rec[i], z: cz * BLOCK + rec[i + 1], r: rec[i + 2], kind: rec[i + 3] });
    for (let i = 0; i < boxes.length; i += 4)
      parked.push({ x: cx * BLOCK + (boxes[i] + boxes[i + 2]) / 2, z: cz * BLOCK + (boxes[i + 1] + boxes[i + 3]) / 2, hx: Math.abs(boxes[i + 2] - boxes[i]) / 2, hz: Math.abs(boxes[i + 3] - boxes[i + 1]) / 2 });
  }
  PAVEMENT_CACHE.set(key, out); PARKED_CACHE.set(key, parked);
  return out;
}
// The vehicles parked in a block's dock yard (world space), from the same probe build.
const PARKED_CACHE = new Map<string, ParkedObstacle[]>();
export function parkedObstacles(plan: CityPlan, bx: number, bz: number): ParkedObstacle[] {
  pavementObstacles(plan, bx, bz);
  return PARKED_CACHE.get(`${plan.seed}|${plan.dressing}|${plan.style.id}|${bx},${bz}`) ?? [];
}
// ---- entrance doors -----------------------------------------------------------------------------
// Where a kerb facility's front door is on each side of its block: found by building the block
// (without signs) and looking in from the sidewalk at head height for the first wall that faces
// the street, near where a truck stopping on that side has its back. The chunk draws a door
// there (entranceDoor), the driver walks to it (journey.ts DOOR_PROBE), and FrontDoorFx opens it.
// Cached per block: a pure function of the city.
export function kerbDoors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] {
  if (plan.seed !== kerbDoorsSeed) { KERB_DOORS.clear(); kerbDoorsSeed = plan.seed; }   // one city's doors at a time
  const G = plan.graph, blk = plan.blockOf(bx, bz), own = blk ? plan.fileDoors(blk.id) : undefined;
  const key = `${plan.seed}|${plan.style.id}|${bx},${bz}${own ? "|file" : ""}`;   // (a file's doors apart from those worked out: test/doors.ts compares them)
  const hit = KERB_DOORS.get(key);
  if (hit) return hit;
  const none: (KerbDoor | null)[] = (blk?.sides ?? [0, 0, 0, 0]).map(() => null);
  const fac = facilityAt(plan, bx, bz), site = siteLayout(plan, bx, bz);
  if (!blk) { KERB_DOORS.set(key, none); return none; }
  // A side's frontage point (world) and the way out of the block to the street there.
  const fp = (side: number, a: number, n: number) => G.facePt(blk.sides[side], a, n);
  const outward = (side: number, a: number): [number, number] => { const h = fp(side, a, 0).h; return [-Math.sin(h), -Math.cos(h)]; };
  // A catalogue city's doors: its file's. (Only a city with none listed for the block works them
  // out from its buildings, below: the drafting tool, tools/cityfiles.ts.)
  if (own) {
    const out = none.map((_, side) => {
      const d = own.find((o) => o.side === side);
      if (!d) return null;
      const P = fp(side, d.a, d.n), [nx, nz] = outward(side, d.a);
      return { side, a: d.a, n: d.n, x: P.x, z: P.z, nx, nz, frame: d.frame, panel: d.panel, half: d.half, h: d.h, plain: !!d.plain, wide: !!d.wide, ...(d.y !== undefined ? { y: d.y } : {}) };
    });
    KERB_DOORS.set(key, out); return out;
  }
  if (fac && site.kind === "garage") {
    // On the roof: the stair tower's door, beside the lane where trucks stop.
    const [a0, n] = GARAGE_DOOR, a = a0 + plan.siteDelta(bx, bz), P = fp(site.side, a, n), [nx, nz] = outward(site.side, a), out = none.slice();
    out[site.side] = { side: site.side, a, n, x: P.x, z: P.z, nx, nz, frame: 0xf2efe8, panel: 0x23365e, half: DOOR_HALF, h: DOOR_H, plain: false, wide: false, y: GARAGE_H };
    KERB_DOORS.set(key, out); return out;
  }
  if (!fac || (site.kind !== "kerb" && site.kind !== "stand")) { KERB_DOORS.set(key, none); return none; }
  // (The block is drawn by the tile its centroid is in, in that tile's coordinates.)
  const tx = Math.floor(blk.cx / BLOCK), tz = Math.floor(blk.cz / BLOCK), ox = tx * BLOCK, oz = tz * BLOCK;
  const spots: number[] = [];
  DOOR_SPOTS.out = spots; DOOR_SPOTS.bx = bx; DOOR_SPOTS.bz = bz;
  let built: ReturnType<typeof cityBatches>;
  try { built = cityBatches(plan, tx, tz, null); } finally { DOOR_SPOTS.out = null; }
  const out = none.slice();
  // A facility that loads flatbeds by forklift, or takes pallets in and out on the pallet jack,
  // has wide double service doors (facilities.ts wideDoor).
  const [half, dh] = wideDoor(fac) ? [WIDE_DOOR_HALF, WIDE_DOOR_H] : [DOOR_HALF, DOOR_H];
  const door = (side: number, a: number, n: number): KerbDoor => {
    const P = fp(side, a, n), [nx, nz] = outward(side, a);
    const r = (salt: number) => hash2(bx * 7 + side, bz, plan.seed, salt);
    return { side, a, n, x: P.x, z: P.z, nx, nz,
      frame: [0xf2efe8, 0x2a2b2e, 0x5b4636][Math.floor(r(1) * 3)], panel: [0x7a2b22, 0x23365e, 0x2e5a3a, 0x5b4636, 0xd8d2c4, 0x3a3c40][Math.floor(r(2) * 6)], half, h: dh, plain: false, wide: half > DOOR_HALF };
  };
  // Where the truck's back is, stopped centred on a side.
  const back = (side: number) => (G.faceA0(blk.sides[side]) + G.faceA1(blk.sides[side])) / 2 - 5;
  // Doors the builders placed themselves (row houses, park stands): the one nearest the truck's back.
  for (let i = 0; i < spots.length; i += SPOT) {
    const side = spots[i], a = spots[i + 1], cur = out[side];
    if (cur && Math.abs(a - back(side)) >= Math.abs(cur.a - back(side))) continue;
    const dd = out[side] = door(side, a, spots[i + 2]), [, , , h, hf, panel, frame, plain, y] = spots.slice(i, i + SPOT);
    if (h) dd.h = h;
    if (hf) { dd.half = hf; dd.wide = hf > DOOR_HALF; }
    if (panel >= 0) dd.panel = panel;
    if (frame >= 0) dd.frame = frame;
    dd.plain = plain > 0;
    if (y >= 0) dd.y = y;
  }
  // The walls the tile's facades paint a door on (overPaintedDoor), taken before the probe's mesh
  // takes the batch.
  const walls = paintedDoorWalls(built.solid.view());
  // Elsewhere, look for a wall to put one in (a park has none).
  const mesh = site.kind === "kerb" && out.some((d) => !d) ? built.solid.build(DOOR_PROBE_MAT) : null;
  if (mesh) {
    const probe = new LevelProbe(mesh.geometry.getAttribute("position").array, 24), o = new THREE.Vector3(), dir = new THREE.Vector3();
    // (In the tile's coordinates, as the probe mesh is.)
    const lp = (side: number, a: number, n: number): [number, number] => { const P = fp(side, a, n); return [P.x - ox, P.z - oz]; };
    for (let side = 0; side < out.length; side++) {
      if (out[side]) continue;
      const f = blk.sides[side], A0 = G.faceA0(f), A1 = G.faceA1(f), a25 = back(side);
      for (let k = 0; k <= 30; k++) {
        let a = a25 + (k % 2 ? -1 : 1) * Math.ceil(k / 2);   // 25, 24, 26, 23, ... out to 10 and 40 (on the grid)
        // From the middle of the pavement (n is measured from the block's edge, the back of the
        // pavement), in towards the block: the first wall facing the street at or behind the
        // block's edge (trees, poles and signs on the pavement don't count), not too far back.
        const [px, pz] = lp(side, a, -1.8), [onx, onz] = outward(side, a), rx = -onx, rz = -onz;
        o.set(px, 2.0, pz); dir.set(rx, 0, rz);
        let n = -99;
        for (const h of probe.hits(o, dir)) {
          const nn = -1.8 + h.distance;
          if (nn < -0.3) continue;
          if (h.nx * rx + h.nz * rz > -0.7) break;   // something else in the way
          n = nn; break;
        }
        if (n < -0.3 || n > 16) continue;
        // The facade's windows are painted one to a bay, centred, so the door goes between two
        // of them: find the wall's ends (where the ray stops meeting it at the same depth), split
        // it into bays as facadeBox does, and take the bay boundary nearest the truck's back.
        const at = (aa: number) => {
          const [qx, qz] = lp(side, aa, -1.8);
          o.set(qx, 1.0, qz);
          const h2 = probe.first(o, dir);
          return h2 ? -1.8 + h2.distance : 99;
        };
        let w0 = a, w1 = a;
        while (w0 > A0 && Math.abs(at(w0 - 0.25) - n) < 0.05) w0 -= 0.25;
        while (w1 < A1 && Math.abs(at(w1 + 0.25) - n) < 0.05) w1 += 0.25;
        const len = w1 - w0, bays = Math.max(1, Math.round(len / BAY));
        // (A wide service door takes a whole bay, over its window.)
        const wideD = half > DOOR_HALF;
        if (wideD ? len < 2 * half + 0.6 : bays < 2) continue;    // one window, nowhere to put a door
        let best = -1;
        for (let i = wideD ? 0 : 1; i < bays; i++) { const b = w0 + (len * (wideD ? i + 0.5 : i)) / bays; if (best < 0 || Math.abs(b - a25) < Math.abs(best - a25)) best = b; }
        a = best;
        // Room for the door: the wall is there a door's width either side too.
        let wide = true;
        for (const da of [-half - 0.1, half + 0.1]) {
          const [qx, qz] = lp(side, a + da, n - 0.4);
          o.set(qx, 1.2, qz);
          const h2 = probe.first(o, dir);
          if (!h2 || h2.distance > 0.6) { wide = false; break; }
        }
        if (!wide) continue;
        out[side] = door(side, a, n);
        break;
      }
    }
    mesh.geometry.dispose();
  }
  for (let side = 0; side < out.length; side++) { const d = out[side]; if (d && !d.plain) out[side] = overPaintedDoor(walls, d, fp, ox, oz); }
  // (Tests: a painted door left within a metre of a door it doesn't cover. A wide door can't
  // cover the next shop's door 3.4 m on, and doesn't try.)
  if (DOOR_CLASHES.out) for (const d of out) {
    if (!d || d.plain || d.wide) continue;
    const F = d.half + 0.1;
    for (const p of paintedDoorsAlong(walls, d, fp, ox, oz)) {
      if (p.l >= -F - 0.01 && p.r <= F + 0.01) continue;
      const gap = Math.max(-F - p.r, p.l - F);
      if (gap < 1) DOOR_CLASHES.out.push(`block ${bx},${bz} side ${d.side}: a painted door ${gap.toFixed(2)} m from the real one at a=${d.a.toFixed(2)}`);
    }
  }
  KERB_DOORS.set(key, out);
  return out;
}
