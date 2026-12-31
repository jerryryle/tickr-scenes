// City v1: a street grid with one 60 m block per chunk. Each chunk owns, in local coordinates,
//   the intersection          [0, 18) x [0, 18)
//   an east-west street        x in [18, 60), z in [0, 18)
//   a north-south street       x in [0, 18),  z in [18, 60)
//   the block                  [18, 60) x [18, 60)
// Streets are four 3 m lanes (two each way) between 3 m sidewalks raised 0.15 m. Traffic keeps
// right: eastbound (+x) uses z in [9, 15) of its street, southbound (+z) uses x in [3, 9).
// Every intersection is signalised (signals.ts). Districts come from CityPlan, and every
// choice is hashed from the seed and the block, so a block is identical whenever it is rebuilt.
import { CLAY, clayMeshes } from "./clay.ts";
import * as THREE from "three@0.187.0";
import { hash2, mulberry32, irange, pick, range } from "./rng.ts";
import { Batch, BATCH, packSteps, quadGeometry } from "./geom.ts";
import { frameApply, frameY, PLACED, toTile } from "./placed.ts";
import { FIELD_STEEP, FIELD_TOP } from "./ground.ts";
import { CW } from "./biomes.ts";
import type { Ground } from "./ground.ts";
import { InkBatch } from "./sketch.ts";
import { CONTENTS, DRAW, drawRecipe, CITY_TRIM } from "./contents.ts";
import type { Recipe } from "./contents.ts";
import type { Quad } from "./geom.ts";
import type { Frame2 } from "./placed.ts";
import { disposeTree } from "./chunks.ts";
import type { ChunkBuild } from "./chunks.ts";
import { LAMP_SITES, PoolBuilder } from "./atmosphere.ts";
import { truckExtents } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { BAY, facadeBox, setFacadeChunk } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { registerTradeSpins } from "./city-whimsy/whimsy-trades.ts";
import { PAVE_ASPHALT } from "./paving.ts";
import type { FacadeBand } from "./facade.ts";
import { signalPoles, stopSignPosts, STOP_PLATE } from "./signals.ts";
import { buildSignals, buildStopSigns } from "./signallamps.ts";
import { PlateSet, facilitySign, marquee, signAtlas, SignAtlas } from "./signs.ts";
import { boatAt, BOAT_PAINTS, boatSize } from "./boats.ts";
import type { BoatKind } from "./boats.ts";
import { buildGarage } from "./garage.ts";
import { buildInterchange } from "./interchangebuild.ts";
import { buildFreewayStreet } from "./freeway.ts";
import { FW_HALF } from "./freewaygeom.ts";
import { buildCableTracks, buildElevated, buildTownSquare, DC, fireEscape, flagpole, PAVEMENT, pavementObstacle, drawBillboard, shopNeon, viewTower, waterTower, FURNITURE } from "./decor.ts";
import { PK } from "./cityprobes.ts";
import type { FurnitureItem } from "./decor.ts";
import { facilityAt, hasSign, LOT_STALL_REAR, LOT_TRACTOR_N, siteLayout } from "./facilities.ts";
import type { DockLayout, LotLayout, SiteLayout } from "./facilities.ts";
import type { SignMesh, SignStyle } from "./signs.ts";
import { BLOCK, STREET, CURB_H, KERB } from "./grid.ts";
import { angleDiff, CityGraph, clipHalf, inPoly, sidewalkCorner } from "./citygraph.ts";
import type { CBlock, CNode, CStreet } from "./citygraph.ts";
import { MONO, monorailWay } from "./monorail.ts";
import { insideCity } from "./citylimits.ts";
import { C, CS, CT, setCityStyle } from "./palette.ts";
import { themeDesign } from "./designs.ts";
import type { Rand } from "./rng.ts";
import { FRONT_NODE, RIGHT, faceYaw, frontPt, inset, slab } from "./shapes.ts";
import { shade } from "./colour.ts";
import type { Rect } from "./shapes.ts";
import { CityPlan } from "./cityplan.ts";
import type { District } from "./cityplan.ts";
import { BEACH_W, DOOR_SPOTS, FACE_OF, PIER, PILE, PLAIN_FRONT, SAND, SAND_WET, SEA_Y, awning, bladeAlong, bladeSign, cityTree, doorSpot, drawTree, flatRoof, frameRot, waterTanks, frontRect, fspan, inTile, modernPave, roadTag, signQuad, streetFrontage, walkTag } from "./citykit.ts";
import type { Frontage } from "./citykit.ts";
import { buildCurve, buildPlaza, buildStreet, guardRails } from "./citystreets.ts";
import { drawHousePath } from "./housepath.ts";
import { rectFrom } from "./districts.ts";
import "./streetbuild.ts";   // (the drawer of buildings on street fronts with a history)
import { plMovingMesh } from "./city-scifi/moving.ts";
import { surrealMovingMesh } from "./city-surreal/surreal-moving.ts";
import "./strip.ts";   // (the drawers of a neon strip's pylon signs)
import { buildSeaCliff, cliffFace, seaCliff } from "./seacliff.ts";
import "./city-brick/steelton-landmark-blast-furnace.ts";
import { cityDress } from "./citydress.ts";
import type { WharfShip } from "./citydress.ts";
import { isOwn } from "./citylooks.ts";
import { carKindAt, parkedCar } from "./cars.ts";
import { buildOutskirts } from "./outskirts.ts";
import { FallsBuilder, fallsNear, fallsOf, fallsUnder, RIVER_BLUE } from "./falls.ts";
import { popupBlocks, popupCards } from "./citypopup.ts";
import { buildDockSite } from "./docksite.ts";
import type { KerbDoor } from "./doors.ts";
import { entranceDoor } from "./doors.ts";
import type { PavementObstacle } from "./cityprobes.ts";

const LANE_EAST_OUTER = 13.5; // local z of the eastbound kerb lane's centre

export interface CityMaterials { ground: THREE.Material; solid: THREE.Material; lamp: THREE.Material; clay?: THREE.Material }   // (clay: the clay models', clay.ts)
// A StallPose places a parked truck for a rental lot or a dock, in chunk-local coordinates. longday.ts
// bakes the trucks from the real truck models, and tests have none.
// (y: the ground it stands on, in a hill town: its site's plateau.)
// (`plain` marks another firm's truck at a dock and gives its colour, since it has no Ryder livery and
// its white is repainted. `cab` gives that truck's cab colour, which repaints the cab's off-white:
// fleet.ts CAB_WHITE.)
export interface StallPose { model: TruckModel; x: number; z: number; h: number; y?: number; toon?: number; carriage?: number; atomic?: number; clay?: boolean; plain?: number; cab?: number }   // (fleet.ts describes the looks)
const UNDER_EYE = 0.18;   // m: no camera is as low as this over a town's ground
export type FleetBuilder = (stalls: StallPose[]) => THREE.Object3D | null;

// Everything a city tile is made of, as batches (`takeSlot` null: no sign atlas use, for
// probes): the intersections, streets and blocks the street graph anchors in it (citygraph.ts),
// each drawn in its own frame, and the countryside's land where the tile has no city block. Its
// ground batch starts as `ground`, which holds a hill town's height field over the tile
// (fieldGround) unless a chunk's builder drew that in a stage of its own and passes it in.
export function cityBatches(plan: CityPlan, cx: number, cz: number, takeSlot: TakeSlot | null, ground = fieldBatch(plan, cx, cz)) {
  const g = tileParts(plan, cx, cz, takeSlot, ground); let r = g.next(); while (!r.done) r = g.next();
  return r.value;
}
// (The palette its drawers read: palette.ts.)
const styleOf = (plan: CityPlan) => setCityStyle(plan.style, plan.style.theme ? themeDesign(plan.style.theme.id) : null);
type TakeSlot = (text: string, style: SignStyle) => ReturnType<SignAtlas["uv"]> | null;
// The same as a generator that pauses between one recipe and the next, each time PART_VERTS more
// vertices have been drawn, so that a chunk's builder can spread a tile over several frames. Whoever
// lets anything else draw during a pause puts back what the tile had: setAside.
const PART_VERTS = 2500;
function* tileParts(plan: CityPlan, cx: number, cz: number, takeSlot: TakeSlot | null, ground: Batch) {
  const seed = plan.seed, G = plan.graph, T = G.tile(cx, cz), ox = cx * BLOCK, oz = cz * BLOCK;
  styleOf(plan);
  // (The doors are worked out from the buildings alone, so that a city's trim moves none: tools/doorprobe.ts.)
  const dress = cityDress(plan.style.city); CITY_TRIM.on = BATCH.dry || DOOR_SPOTS.out ? null : dress?.trim ?? null; CITY_TRIM.used = 0;
  const solid = new Batch(), lamps = new Batch();
  solid.tones = ground.tones = CT?.tones ?? null;
  const rnd = mulberry32(Math.floor(hash2(cx, cz, seed, 99) * 4294967296));
  setFacadeChunk(cx, cz, seed);
  const district = plan.district(cx, cz);
  const plates = takeSlot ? new PlateSet() : null;
  const city = T.blocks.map((b) => G.blocks[b]).filter((b) => b.inCity), water = T.blocks.map((b) => G.blocks[b]).filter((b) => b.water);
  CLAY.items = [];
  PLACED.frames.length = 0; PLACED.trees.length = 0; PLACED.foot.length = 0; PLACED.masses.length = 0; PLACED.lots.length = 0;
  Object.assign(DC, { takeSlot, stalls: [], plates, lamps, ink: new InkBatch(), pp: null, quads: [], ads: false, mquads: [], roofs: [], tankRoofs: [], fac: city.length ? facilityAt(plan, city[0].kx, city[0].kz) : "residence", plan, cx, cz, pools: new PoolBuilder(), falls: new FallsBuilder(), lampSites: [] as number[], lampTabs: [] as number[], over: [] });
  CONTENTS.ox = ox; CONTENTS.oz = oz;
  for (const n of T.nodes) buildNode(ground, solid, lamps, plan, G.nodes[n], ox, oz, plates);
  // (Each owner's recipes afresh each time its tile is built: a probe build of the tile makes the same.)
  const own = (o: string, tiled = false) => { CONTENTS.owner = o; CONTENTS.tile = tiled ? [cx, cz] : null; CONTENTS.out?.delete(o); };
  let drawn = 0;
  const due = () => { const n = ground.mark() + solid.mark(); if (n - drawn < PART_VERTS) return false; drawn = n; return true; };
  for (const sid of T.streets) { own(`s${sid}@${cx},${cz}`, true); buildStreetPart(ground, solid, plan, G.streets[sid], ox, oz, city.length ? district : "residential", rnd); }
  // (A city that lists its contents: the streets' and the countryside's items standing in this tile.)
  // (A hill town's street items are draped over their street's profile, as its part is: a tree's
  // or lamp's foot then stands on the pavement all round, and its pit lies on it.)
  const gr = plan.ground;
  if (plan.contents) for (const r of plan.contents.tiles.get(`${cx},${cz}`) ?? []) {
    PAVEMENT.tag = r;   // (what drew its obstacles, for tools/clearstops.ts)
    const sid = gr.flat ? undefined : plan.contents.rowStreet.get(r);
    // (A hill town's: a street's row draped over its street's profile; a tree or a rock of the
    // countryside lifted whole by the ground under it, the ring's hills out of town.)
    const drape = (f: Frame2): Frame2 => {
      if (!gr.flat && (r.k === "landTree" || r.k === "rock")) { const [x, z] = frameApply(f, r.x as number, r.z as number); return { ...f, oy: gr.at(ox + x, oz + z) }; }
      if (sid === undefined) return !gr.flat && isOwn(plan.style, r.k) ? { ...f, oy: gr.at(r.at![0], r.at![1]) } : f;
      if (gr.levelFace(2 * sid)) return { ...f, oy: gr.street(sid, 0) };   // (a level street's profile is one height)
      const c = Math.cos(f.rot), sn = Math.sin(f.rot);
      return { ...f, drape: (x, z) => gr.streetAt(sid, ox + f.ox + c * x + sn * z, oz + f.oz - sn * x + c * z) };
    };
    try { drawRecipe(r, ground, solid, (f, fn) => inFrame(drape(f), [ground, solid, lamps], fn)); } finally { PAVEMENT.tag = null; }
    if (due()) yield;
  }
  let stalls: StallPose[] = [], site: SiteLayout = { kind: "kerb" } as SiteLayout;
  for (const b of city) { own(`b${b.id}`); ({ stalls, site } = yield* buildBlockPart(ground, solid, plan, b, ox, oz, rnd, takeSlot, due)); }
  // (What stands on the open hillsides, by the tile it stands in: hillsideItems.)
  if (!gr.flat && !BATCH.dry) for (const [b, r] of hillsideItems(plan).get(`${cx},${cz}`) ?? []) drawRecipe(r, ground, solid, (f, fn) => inFrame({ ...f, oy: recipeLift(plan, b, r) }, [ground, solid, lamps], fn));
  own(`o@${cx},${cz}`, true);
  for (const id of G.blocksOver(cx, cz)) { const b = G.blocks[id]; if (b.water) { buildRiver(ground, plan, b, ox, oz); if (gr.blockBase(id) === 0) buildBoats(solid, plan, b, ox, oz); } }   // (A river above 0 runs to a waterfall, so it carries no boats.)
  // (Not inside the city's limits, nor where the tile lies inside a block anchored in another
  // tile: a big block, or a river's stretch, drawn whole from there.)
  if (plan.shore.length) buildShore(ground, solid, plan, ox, oz);
  // (Outside the town's land, or where its edge crosses the tile: its land is inside the town's
  // outer edge, citygraph.ts outer, and off the sea.)
  const O = plan.outline, outer = plan.graph.outer, inLand = (x: number, z: number) => !!outer && inPoly(outer, x, z) && !O.inSea(x, z) && !openLand(x, z);
  // (Open land shut in by streets, as Otherwise's plain is, is the countryside's too: a block that is neither the town's nor water.)
  function openLand(x: number, z: number) { const b = G.blockAt(x, z); return !!b && !b.inCity && !b.water; }
  if (!insideCity(cx, cz) || ![[1, 1], [BLOCK - 1, 1], [1, BLOCK - 1], [BLOCK - 1, BLOCK - 1], [BLOCK / 2, BLOCK / 2]].every(([x, z]) => inLand(ox + x, oz + z))) buildOutskirts(ground, solid, plan, cx, cz, rnd);
  waterTanks(solid);
  return { ground, solid, lamps, stalls, district, site };
}

// A part drawn in its own frame `f` (tile-local): what it adds to the batches and to the chunk's
// other lists (signs, plates, lamps, light pools, the probes' obstacles) is turned and moved into
// place afterwards. A hill town's frame lifts it first (Frame2 oy and drape): the batches' and the
// ink's vertices, the lamps' heads and the signs' and plates' middles, each at its own place. The
// probes' records stay flat.
export function inFrame(f: Frame2, bs: Batch[], fn: () => void) {
  const oy = f.oy ?? 0, drape = f.drape, lift = oy !== 0 || !!drape;
  if (!lift && f.ox === 0 && f.oz === 0 && f.rot === 0) { fn(); return; }
  const marks = bs.map((b) => b.mark()), i0 = DC.ink.mark(), q0 = DC.quads.length, m0 = DC.mquads.length, p0 = DC.plates?.quads.length ?? 0, l0 = DC.lampSites.length, o0 = DC.over.length;
  const pl0 = DC.pools.mark(), r0 = PAVEMENT.out?.length ?? 0, x0 = PAVEMENT.boxes?.length ?? 0, k0 = PAVEMENT.keep?.length ?? 0, roofs0 = DC.roofs.length, t0 = DC.tankRoofs.length;
  PLACED.frames.push(f);
  try { fn(); } finally { PLACED.frames.pop(); }
  if (lift) {
    bs.forEach((b, i) => b.liftFrom(marks[i], oy, drape));
    DC.ink.liftFrom(i0, oy, drape);
    const lq = (q: Quad) => { q.y += oy + (drape ? drape(q.x, q.z) : 0); };
    for (let i = q0; i < DC.quads.length; i++) lq(DC.quads[i]);
    for (let i = m0; i < DC.mquads.length; i++) lq(DC.mquads[i]);
    if (DC.plates) for (let i = p0; i < DC.plates.quads.length; i++) lq(DC.plates.quads[i]);
    for (let i = l0; i < DC.lampSites.length; i += 3) DC.lampSites[i + 1] += oy + (drape ? drape(DC.lampSites[i], DC.lampSites[i + 2]) : 0);
    for (let i = t0; i < DC.tankRoofs.length; i++) { const p = DC.tankRoofs[i].spot; p[1] += oy + (drape ? drape(p[0], p[2]) : 0); }
  }
  bs.forEach((b, i) => b.transformFrom(marks[i], f));
  DC.ink.transformFrom(i0, f);
  for (let i = o0; i < DC.over.length; i++) { const q = DC.over[i].q; for (let k = 0; k < 8; k += 2) [q[k], q[k + 1]] = frameApply(f, q[k], q[k + 1]); }
  const tq = (q: Quad) => { [q.x, q.z] = frameApply(f, q.x, q.z); q.rotY = (q.rotY ?? 0) + f.rot; };
  for (let i = q0; i < DC.quads.length; i++) tq(DC.quads[i]);
  for (let i = m0; i < DC.mquads.length; i++) tq(DC.mquads[i]);
  if (DC.plates) for (let i = p0; i < DC.plates.quads.length; i++) tq(DC.plates.quads[i]);
  for (let i = l0; i < DC.lampSites.length; i += 3) [DC.lampSites[i], DC.lampSites[i + 2]] = frameApply(f, DC.lampSites[i], DC.lampSites[i + 2]);
  for (let i = t0; i < DC.tankRoofs.length; i++) { const T = DC.tankRoofs[i]; T.pts = T.pts.map(([x, z]) => frameApply(f, x, z)); [T.spot[0], T.spot[2]] = frameApply(f, T.spot[0], T.spot[2]); }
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

// An intersection (tile-local, about its node): its asphalt, sidewalk corners between its arms
// (the sidewalk running on straight across where no street leaves), and its signals. A hill town's
// is lifted whole to its node's height (ground.ts).
function buildNode(g: Batch, solid: Batch, lamps: Batch, plan: CityPlan, n: CNode, ox: number, oz: number, plates: PlateSet | null) {
  const gr = plan.ground;
  if (n.joint) return;   // (a winding road's two streets meet there with nothing between)
  if (gr.flat) { nodeBody(g, solid, lamps, plan, n, ox, oz, plates); return; }
  inFrame({ ox: 0, oz: 0, rot: 0, oy: gr.node(n.id) }, [g, solid, lamps], () => nodeBody(g, solid, lamps, plan, n, ox, oz, plates));
}
function nodeBody(g: Batch, solid: Batch, lamps: Batch, plan: CityPlan, n: CNode, ox: number, oz: number, plates: PlateSet | null) {
  const G = plan.graph, A = n.arms, cx = n.x - ox, cz = n.z - oz, gr = plan.ground;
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
      // whimsy corner's scales too: whimsy-street.ts applyCandyPaving; and a modern corner's
      // concrete slabs: paving.ts applyModernPaving.)
      g.aux.set(Math.cos(A[i].h), -Math.sin(A[i].h), walkTag());
      CT?.cornerKerb?.(local);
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
    // applySetts; the whimsy's in candy cobbles: whimsy-street.ts applyCandyPaving; a modern
    // city's is asphalt: paving.ts applyModernPaving.)
    g.aux.set(Math.cos(A[0].h), -Math.sin(A[0].h), roadTag());
    for (let i = 1; i < ring.length; i++) g.tri(cx, 0, cz, ring[i - 1][0], 0, ring[i - 1][1], ring[i][0], 0, ring[i][1], C.asphalt, undefined, true);
    g.tri(cx, 0, cz, ring[ring.length - 1][0], 0, ring[ring.length - 1][1], ring[0][0], 0, ring[0][1], C.asphalt, undefined, true);
    g.aux.set(0, 0, -1);
  }
  // (In a hill town, each pole and post on the ground at its foot: past the mouth, a climbing
  // street's.)
  // (In a flown town they hang at its lanes.)
  const rise = plan.flown ? () => plan.flown!.lanes : gr.flat ? null : (x: number, z: number) => gr.at(x, z) - gr.node(n.id);
  buildSignals(solid, lamps, G, n, ox, oz, plan.seed, plates, CT, rise);
  buildStopSigns(solid, G, n, ox, oz, CT, rise);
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
// Where a monorail's beam runs over street st's pavement (monorail.ts), in the street's frame: the
// pavement's across (on the right of the way the trains run, which is `hi` from n0 to n1, or `lo`
// on a north-south grid street), the stretch of its straight, and its station's stretch, if it has
// one; null off the monorail.
function monoFeat(plan: CityPlan, st: CStreet, axis: 0 | 1): { ac: number; a0: number; a1: number; st: [number, number] | null } | null {
  const m = st.tags.monorail ? monorailWay(plan)?.streets.get(st.id) : undefined;
  if (!m) return null;
  const hi = (m.dir === 1) === (axis === 0);
  return { ac: hi ? 9 + MONO.off : 9 - MONO.off, a0: 9 + m.s0, a1: 9 + m.s1, st: m.station ? [9 + m.station[0], 9 + m.station[1]] : null };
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
  const G = plan.graph, A = G.nodes[st.n0], joints: [boolean, boolean] = [A.joint, G.nodes[st.n1].joint];
  if (!plan.ground.flat && (joints[0] || joints[1])) guardRails(s, plan, st, ox, oz);
  if (st.k !== 0) { buildCurve(g, plan, st, ox, oz); return; }
  const mA = G.armOut(st.id * 2).mouth, mB = G.armIn(st.id * 2).mouth;
  const south = Math.abs(angleDiff(st.h0 + Math.PI / 2)) < 1e-9, east = Math.abs(angleDiff(st.h0)) < 1e-9;
  const axis: 0 | 1 = south ? 1 : 0, rot = south || east ? 0 : st.h0;
  const [rx, rz] = frameApply({ ox: 0, oz: 0, rot }, 9, 9);
  const f: Frame2 = { ox: A.x - ox - rx, oz: A.z - oz - rz, rot };
  // In a hill town (ground.ts) a level street is lifted whole to its junctions' height, and a
  // climbing one is draped over its profile along its length, everything in it (its parked cars,
  // furniture and lamps too) and nothing lifted again. Its pieces are cut where the profile bends
  // first, so a long one follows the bend, and the undersides of what lies on it are left out.
  const gr = plan.ground, gy0 = gr.node(st.n0), climbs = !gr.flat && gy0 !== gr.node(st.n1);
  if (climbs) f.drape = (x, z) => gr.street(st.id, (axis ? z : x) - 9);
  else if (!gr.flat && gy0 !== 0) f.oy = gy0;
  const cuts = climbs ? gr.cuts(st.id, 0, st.len).map((c) => 9 + c) : [], marks = [g.mark(), s.mark(), DC.lamps.mark()];
  // The faces either side: `hi` across (z > 9 in the street's frame; east of a north-south street's x), `lo` the other.
  const fwd = st.id * 2, back = fwd + 1, [loFace, hiFace] = axis === 1 ? [fwd, back] : [back, fwd];
  const front = (face: number): Frontage => {
    const b = G.faceBlock[face], side = G.sideOf(face);
    if (b < 0 || !G.blocks[b].inCity) return PLAIN_FRONT(side);
    const F = streetFrontage(plan, G.blocks[b].kx, G.blocks[b].kz, side), d = plan.fileDoors(b)?.find((o) => o.side === side && o.y === undefined);
    return d ? { ...F, door: [d.a - d.half, d.a + d.half] } : F;
  };
  const along = (face: number) => (a: number) => (face === fwd ? 9 + a : 9 + st.len - a);
  // Water either side: a bridge (both), or a quay (one).
  // (A face with no block that looks out over the sea counts too, outline.ts, and so does one whose
  // block a waterfall runs down to or from the street, falls.ts.)
  const water = (face: number) => { const b = G.faceBlock[face]; if (b >= 0) return G.blocks[b].water || fallsUnder(plan, face); if (plan.outline.sea === null) return false; const p = G.facePt(face, st.len / 2, 8); return plan.outline.inSea(p.x, p.z); };
  // Downtown and commercial kerbs the truck can stop at have a loading zone at the middle of the
  // side, where it stops (journey.ts: centred on the side). A side by a driveway or over water has none.
  const zone = (face: number) => {
    const b = G.faceBlock[face], B = b >= 0 ? G.blocks[b] : null;
    if (!B || !B.inCity || water(face) || !G.drivable(face) || front(face).drive) return null;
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
      { el: !!st.tags.elevated && axis === 0, fw: !!fw || fwCurve, joints, buried: climbs && [loFace, hiFace].every((fc) => G.faceBlock[fc] >= 0 && gr.sloped(G.faceBlock[fc])), icClear: ic?.clear ?? null, oneway: st.oneway, ring: !!st.ring, lane: !!st.tags.lane, loading: [zone(loFace), zone(hiFace)], wet: [water(loFace), water(hiFace)], walled: [cliffFace(plan, loFace), cliffFace(plan, hiFace)], median: plan.avenueMedian(st, district) && !front(loFace).drive && !front(hiFace).drive, salt: st.id * 31 + plan.seed,
        posts: junctionPosts(G, st), furniture: fileFurniture(plan, st, axis), mono: monoFeat(plan, st, axis) });
    // (Node to node, a little on past each end where the line bends on along the next street, so the
    // two close up on the outside of the bend; at the line's end, on over the junction as on the grid.)
    if (st.tags.elevated && axis === 0) buildElevated(s, 9 - lineExt(G, st, 0, "elevated", 4.6), 9 + st.len + lineExt(G, st, 1, "elevated", 4.6));
    // (A flat city's north-south tracks are a grid block long. A hill town's streets have lengths of their own.)
    if (st.tags.cable) { if (axis === 1 && gr.flat) buildCableTracks(g, 1, 0, BLOCK); else buildCableTracks(g, axis, 9 - lineExt(G, st, 0, "cable", 3), 9 + st.len + lineExt(G, st, 1, "cable", 3)); }
    if (fwCurve) buildFreewayStreet(g, 0, null, null, 9 - lineExt(G, st, 0, "freeway", FW_HALF + 0.4), 9 + st.len + lineExt(G, st, 1, "freeway", FW_HALF + 0.4), frameRot());
    if (fw) {
      const F = plan.freewayFrame!;
      const gantry = ic?.gantry != null && DC.plates ? { at: ic.gantry, face: ic.face, k: ic.k, text: `EXIT ${F.exitNo} · ${F.name} CENTER`, other: `I-${F.route} ${F.wayOut}`, plates: DC.plates } : null;
      buildFreewayStreet(g, axis, ic ? { a0: ic.open[0], a1: ic.open[1], k: ic.k } : null, gantry, 0, BLOCK, frameRot());
    }   // (the ground batch: the truck's see-through spotlight leaves it be)
    if (cuts.length) [g, s, DC.lamps].forEach((b, i) => b.splitFrom(marks[i], axis ? 2 : 0, cuts, CURB_H + 0.03));
  });
}

// A lot's building (tools/ruleblocks.ts buildLots), in its face's frame (x along the face, z in from it), on `rect`
// (x0, z0, x1, z1), its front door between two of its bays on side `side` of its block: a `tower`
// (downtown: its ground floor's tile, its tower's tile and floors), a `shop` (its floors, its
// upper floors' tile, an awning's colour), a park's `pavilion`, a `house` (set back behind its
// front garden), a `row` of houses side by side along the pavement (a lot of Twin Peaks Bay's),
// or industrial `works` (its one tall floor's height). Its wall's colour; the
// roof's cap and clutter from its own draws.
// Its detail follows its style as the grid's buildings do, drawn from its own seed so the city
// files name none of it: a house is the style's kind (CityStyle houses), gabled with perhaps a
// chimney where detached (and where a coastal town's Victorians are), a punched-window bungalow
// in the desert, else a brick or apartment front under a cornice; a shop may have neon and, three
// floors up or more, a fire escape (CityStyle neon, fireEscapes); a tall, wide tower may step in
// to a crown of a few floors.
// The recipes that draw a lot's building over its lot's rect: the shared one, and the Victorian
// city's (victorian-build.ts lot), which a hill town's field and checks treat alike.
export const LOT_BUILDINGS: ReadonlySet<string> = new Set(["lotBuilding", "vicLot"]);
// Where facadeBox paints the front door of a wall on a building's side 2, from x0 to x1.
export function paintedDoorX(x0: number, x1: number): number {
  const bays = Math.max(1, Math.round((x1 - x0) / BAY));
  return x1 - (x1 - x0) * (Math.floor(bays / 2) + 0.5) / bays;
}
// A row's houses are each about ROW_HOUSE_W wide.
export const ROW_HOUSE_W = 5.6;
// A row house (shared/districts.ts `rowHouse`) in the frame being drawn in, its front on z = z0.
function rowHouseAt(g: Batch, s: Batch, rnd: Rand, x0: number, x1: number, z0: number, y: number, wall: number, floors: number, gable: number, alt: number) {
  const [ox, oz] = frontPt(0, 0, 0);
  inFrame({ ox: -ox, oz: -oz, rot: 0, oy: y - CURB_H }, [g, s], () => DRAW.rowHouse({ k: "rowHouse", side: 0, a0: x0, a1: x1, n0: z0, wall, floors, tile: FACADE.SIDING, gable, alt }, g, s, rnd));
}
// The city's own houses and shops (citydress.ts CityDress.building), if it has any.
const ownBuilding = () => cityDress(DC.plan.style.city)?.building;
DRAW.lotBuilding = (R, g, s, rnd) => {
  const own = ownBuilding();
  const [x0, z0, x1, z1] = R.rect as number[], b: Rect = { x0, z0, x1, z1 }, wall = R.wall as number, side = R.side as number;
  const door = (dx0: number, dx1: number, n: number, painted = false) => {
    const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
    const a = painted ? paintedDoorX(dx0, dx1) : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2;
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
      if (own) { own(s, R, b, rnd); break; }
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
      if (CT?.pavilion) { CT.pavilion(s, b, wall, rnd); break; }
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4 }], wall);
      flatRoof(s, b, top, wall, rnd, 0);
      break;
    }
    case "house": {
      door(b.x0, b.x1, b.z0, true);
      if (own) { own(s, R, b, rnd); break; }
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
    case "row": {
      // (Touching houses fill the lot's width. The first takes the recipe's wall and the rest the style's,
      // and each has its own roof. `alt` sets neighbours' eaves 4 cm apart.)
      const n = Math.max(2, Math.round((b.x1 - b.x0) / ROW_HOUSE_W)), w = (b.x1 - b.x0) / n, walls = CS.walls.residential;
      let c = wall;
      for (let i = 0; i < n; i++) {
        const x0 = b.x0 + i * w, x = paintedDoorX(x0, x0 + w);
        if (i) c = pick(rnd, walls.filter((v) => v !== c));
        door(x0, x0 + w, b.z0, true);
        rowHouseAt(g, s, rnd, x0, x0 + w, b.z0, CURB_H, c, (R.floors as number) + (rnd() < 0.35 ? 1 : 0), pick(rnd, CS.gables), i);
        g.span(x - 0.6, CURB_H, 0.1, x + 0.6, CURB_H + 0.02, b.z0, C.path);
      }
      break;
    }
    default: {
      door(b.x0, b.x1, b.z0);
      if (CT?.works) { CT.works(s, b, R.floorH as number, rnd); break; }
      const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, [{ tile: FACADE.INDUSTRIAL, floors: 1, floorH: R.floorH as number }], wall);
      flatRoof(s, b, top, wall, rnd, 1);
    }
  }
};
// A block's ground (`pts`, its top at `top`): grass or paving, as the season colours it.
DRAW.ground = (R, g) => { slab(g, R.pts as [number, number][], 0, R.top as number, R.c === "grass" ? CS.grass : CS.pavers); };
// The town's plaza over its block `pts` (buildPlaza).
DRAW.plaza = (R, g, s, rnd) => { buildPlaza(g, s, R.pts as [number, number][], rnd); };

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
// A house's back garden (tools/ruleblocks.ts buildInfill), `rect` (a0, n0, a1, n1) in its face's frame: fenced on
// three sides in `fence`, perhaps a patio, perhaps a shed (its wall's colour) at the back.
DRAW.garden = (R, g, s, rnd) => {
  const [A0, n0, A1, n1] = R.rect as number[], fence = R.fence as number, gd = n1 - n0;
  for (const a of [A0, A1]) s.box(a, CURB_H + 0.6, (n0 + n1) / 2, 0.08, 1.2, gd, fence);
  s.box((A0 + A1) / 2, CURB_H + 0.6, n1, A1 - A0, 1.2, 0.08, fence);
  if (R.patio) slab(g, [[A0 + 0.5, n0], [A1 - 0.5, n0], [A1 - 0.5, n0 + 3], [A0 + 0.5, n0 + 3]], CURB_H, CURB_H + 0.03, CS.pavers);
  if (R.shed !== undefined) { const sx = A1 - 1.8; s.box(sx, CURB_H + 1.1, n1 - 1.5, 2.4, 2.2, 2.0, R.shed as number); s.box(sx, CURB_H + 2.3, n1 - 1.5, 2.7, 0.2, 2.3, 0x5a4a3a); }
};
// A garden shed, its wall's colour.
DRAW.shed = (R, _g, s, rnd) => {
  const x = (R.x as number | undefined) ?? 0, z = (R.z as number | undefined) ?? 0;
  s.box(x, CURB_H + 1.1, z, 2.4, 2.2, 2.0, R.wall as number);
  if (R.x === undefined) s.box(x, CURB_H + 2.3, z, 2.7, 0.2, 2.3, 0x5a4a3a);   // (a back garden's has a roof; a grid block's middle's, as it always was, none)
};
// A car park w by d: rows of bays 5 m deep, 2.6 m wide, with 6 m aisles between, each row facing
// its aisle (rows 0, 2... have it on their +z side, rows 1, 3... on their -z side, so their cars
// are mirrored, each parked nose in); `cars` holds a colour for each bay with a car in (cars.ts parkedCar).
// `park` (a themed city's own drawer passes it: ThemeBuild.draws) parks a car in a bay: its index,
// its place, its heading and its colour. Without it, the bay gets a shared parked car (cars.ts parkedCar).
export type ParkCar = (s: Batch, bay: number, x: number, y: number, z: number, yaw: number, paint: number) => void;
const parkShared: ParkCar = (b, bay, x, y, z, yaw, paint) => parkedCar(b, carKindAt((bay * 0.618034) % 1, false), x, y, z, yaw, paint);
DRAW.carPark = (R, g, s) => {
  const car = (R.park as ParkCar | undefined) ?? parkShared;
  const w = R.w as number, d = R.d as number, cars = R.cars as number[], b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
  modernPave(g, PAVE_ASPHALT);
  slab(g, [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], CURB_H, CURB_H + 0.02, C.asphalt, true);
  g.aux.set(0, 0, -1);
  let bay = 0;
  for (let zz = b.z0 + 0.3, k = 0; zz + 5 <= b.z1 - 0.3; zz += k % 2 ? 5 : 11, k++) {
    const back = k % 2 ? -1 : 1;
    let xx = b.x0 + 0.3;
    for (; xx + 2.6 <= b.x1 - 0.3; xx += 2.6) {
      g.boxTop(xx, CURB_H + 0.03, zz + 2.5, 0.12, 0.01, 5, C.white);
      const cc = cars[bay] ?? 0;
      if (cc) car(s, bay, xx + 1.3, CURB_H + 0.02, zz + 2.5, back * Math.PI / 2, cc);
      bay++;
    }
    g.boxTop(xx, CURB_H + 0.03, zz + 2.5, 0.12, 0.01, 5, C.white);   // (the last bay's other line)
  }
};
// A kerbed planter (its tree is a tree of its own).
DRAW.planter = (_R, g, s) => {
  slab(s, [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]], CURB_H, CURB_H + 0.35, C.curb);
  slab(g, [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], CURB_H + 0.36, CURB_H + 0.36, 0x4a3a2a);
};
// Shipping containers in an industrial yard: n along, `rows` deep, each stack's colours bottom up.
DRAW.containers = (R, _g, s, rnd) => {
  const n = R.n as number, rows = R.rows as number, stacks = R.stacks as number[][], W = n * 2.6, D = rows * 6.3;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) (stacks[i * rows + j] ?? []).forEach((c, lv) => s.box(-W / 2 + 1.3 + i * 2.6, CURB_H + 1.3 + lv * 2.6, -D / 2 + 3.15 + j * 6.3, 2.44, 2.59, 6.06, c));
};

// buildRiver draws the part in this tile of a river's stretch of water between its quays (tile-local: a
// winding stretch is drawn by every tile it covers, so whichever of them has streamed in shows
// its part). The water lies a metre and a half below the block's base, and the quay walls round it are
// faced in stone. Where the base is above 0 and the town has a waterfall, the water is the waterfall's
// moving kind (falls.ts).
const RIVER = RIVER_BLUE, QUAY = 0x8f8a7e;
// (Its triangles, in world coordinates, worked out once per block: each tile clips them.)
const riverTris = new WeakMap<CBlock, [number, number][][]>();
function buildRiver(g: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number) {
  const base = plan.ground.blockBase(blk.id), y = base - 1.5, top = base + CURB_H, moving = base > 0 && fallsOf(plan).length > 0 && !BATCH.dry;
  const poly = blk.poly.map(([x, z]) => [x - ox, z - oz] as [number, number]);
  const w = winding(poly);
  let tris = riverTris.get(blk);
  if (!tris) riverTris.set(blk, tris = THREE.ShapeUtils.triangulateShape(blk.poly.map(([x, z]) => new THREE.Vector2(x, z)), []).map((ix) => ix.map((i) => blk.poly[i])));
  for (const tri of tris) {
    let t = tri.map(([x, z]) => [x - ox, z - oz] as [number, number]);
    for (const [nx, nz, c] of [[1, 0, BLOCK], [-1, 0, 0], [0, 1, BLOCK], [0, -1, 0]]) t = clipHalf(t, nx, nz, c);
    // (Each triangle wound as the polygon is, as slab does.)
    for (let m = 1; m + 1 < t.length; m++) {
      const [p, q, r] = [t[0], t[m], t[m + 1]], cr = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (moving) DC.falls!.river(plan, ox, oz, y, p, q, r);
      else if (cr * w >= 0) g.tri(p[0], y, p[1], q[0], y, q[1], r[0], y, r[1], RIVER); else g.tri(p[0], y, p[1], r[0], y, r[1], q[0], y, q[1], RIVER);
    }
  }
  for (let i = 0; i < poly.length; i++) {
    const [px, pz] = poly[i], [qx, qz] = poly[(i + 1) % poly.length], c = clipToTile(px, pz, qx, qz);
    if (!c) continue;
    const nx = -(qz - pz) * w, nz = (qx - px) * w, nl = Math.hypot(nx, nz) || 1;   // (facing the water)
    // (A cm out over the water: the streets' and sidewalks' ends at the bank face the same way.)
    const ax = c[0] + nx / nl * 0.01, az = c[1] + nz / nl * 0.01, bx = c[2] + nx / nl * 0.01, bz = c[3] + nz / nl * 0.01;
    g.tri(ax, y, az, bx, y, bz, bx, top, bz, QUAY, [nx, 0, nz]); g.tri(ax, y, az, bx, top, bz, ax, top, az, QUAY, [nx, 0, nz]);
  }
  CT?.water?.(g, plan, blk, ox, oz, y);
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
  // (Where the shore road stands high, sea cliffs, and the beaches that run up to them: seacliff.ts.)
  const E = plan.shore, cliff = seaCliff(plan);
  if (cliff) buildSeaCliff(g, s, plan, cliff, ox, oz);
  E.forEach((e, i) => {
    if (cliff?.edges.has(i)) return;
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
    if (!cliff?.edges.has((i + 1) % E.length) && inTile(bx, bz) && Math.hypot(nxt.ax - e.bx, nxt.az - e.bz) < 0.5 && Math.abs(nx * nxt.nz - nz * nxt.nx) > 1e-3)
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
// The ship moored at it (sealife.ts), overhanging the wharf's stretch both ways: the plan's own, where
// its city has one (citydress.ts), or the ports' usual one.
const WHARF_SHIP: WharfShip = { len: 84, beam: 13, deck: 8.5, tiers: 2, along: 2, hull: 0x1f2e45, boot: 0x8a2a22, house: 0xf1f0ea, funnel: 0xc0392b, crane: 0xd8a01c, boxes: [0xc0392b, 0x2a7fd4, 0x2e9a5a, 0xe8701a, 0x8a8f96, 0xd4a017] };
export function wharfShip(plan: CityPlan | null): WharfShip { const own = plan && cityDress(plan.style.city)?.sea?.ship; return own ? { ...WHARF_SHIP, ...own } : WHARF_SHIP; }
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
  const shipL = wharfShip(plan).len;
  const byShip = (x: number, z: number) => !!W && Math.abs((x - W.x) * W.ex + (z - W.z) * W.ez) < shipL / 2 + PIER_W + 4 && (x - W.x) * W.nx + (z - W.z) * W.nz > -PIER_LEN;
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
// No boat lies along a bridge's side. Across the street there is water, which may be a waterfall's
// (falls.ts), or no block at all where the town's edge street crosses the river.
// Boats moored along the river's banks (world coordinates), by water block: every bank's laid out
// together, then any that would lie in one laid out before it left out (round a bend, across a
// narrow stretch from the far bank, where two blocks' banks meet). Worked out once a city.
interface RiverBoat { kind: BoatKind; x: number; z: number; yaw: number; paint: number; r: number }
const RIVER_BOATS = new WeakMap<CityGraph, Map<number, RiverBoat[]>>();
function riverBoats(plan: CityPlan): Map<number, RiverBoat[]> {
  const G = plan.graph, seed = plan.dressing;
  let out = RIVER_BOATS.get(G);
  if (out) return out;
  out = new Map();
  const kept: RiverBoat[] = [], own = cityDress(plan.style.city)?.moorings;
  for (const blk of G.blocks) {
    if (!blk.water || own) continue;
    const poly = blk.poly, wd = winding(poly), mine: RiverBoat[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 30) continue;
      const ox = (ax + bx) / 2 + (bz - az) / L * wd * 24, oz = (az + bz) / 2 - (bx - ax) / L * wd * 24, across = G.blockAt(ox, oz);
      if (!across || across.water || fallsNear(plan, ox, oz) === 0) continue;
      for (let k = 0; k < Math.floor(L / 25); k++) {
        const r = hash2(blk.id * 31 + i, k, seed, 0xb0a7);
        if (r > 0.45) continue;
        const t = (k + 0.5) / Math.floor(L / 25), ex = (bx - ax) / L, ez = (bz - az) / L;
        const nx = -ez * wd, nz = ex * wd;
        // (The Victorian city has no motor cruisers: narrowboats in their place.)
        const kind: BoatKind = r < 0.1 ? "narrowboat" : r < 0.25 ? (CT?.narrowboats ? "narrowboat" : "cruiser") : r < 0.37 ? "sailboat" : "rowboat", { beam, len } = boatSize(kind);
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
function buildBoats(s: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number) {
  for (const b of riverBoats(plan).get(blk.id) ?? []) if (inTile(b.x - ox, b.z - oz)) {   // (Each boat is drawn by the tile it lies in.)
    if (CT?.boat) CT.boat(b.x - ox, -1.5, b.z - oz, b.yaw, b.kind === "rowboat"); else boatAt(s, b.kind, b.x - ox, -1.5, b.z - oz, b.yaw, b.paint);
  }
}

// The rules' builder for a block of a city with no contents file. Only the drafting tools draw
// such a city, and importing tools/ruleblocks.ts installs it here.
export const RULES: { block: ((ground: Batch, solid: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand) => { stalls: StallPose[]; site: SiteLayout }) | null } = { block: null };

// An open hillside is a hill town's sloped block that reaches HILLSIDE_SPAN m or more along x or z.
// Its trees, rocks, hill houses and their paths are drawn each by the chunk of the tile it stands in (its
// recipe's origin), so no one chunk carries a whole hill; its lots' buildings, along its edges, are
// drawn with the block as any block's are. A waterfall (falls.ts) is drawn by the tile its lip stands
// in, whatever block lists it.
const HILLSIDE_SPAN = 180, HILLSIDE_KINDS = new Set(["tree", "conifer", "rock", "hillHouse", "housePath", "flowers"]);
const openHillside = (b: CBlock) => { const xs = b.poly.map((p) => p[0]), zs = b.poly.map((p) => p[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) >= HILLSIDE_SPAN; };
const HILLSIDES = new WeakMap<CityPlan, Map<string, [CBlock, Recipe][]>>();
function hillsideItems(plan: CityPlan): Map<string, [CBlock, Recipe][]> {
  let out = HILLSIDES.get(plan);
  if (out) return out;
  HILLSIDES.set(plan, out = new Map());
  for (const b of plan.graph.blocks) {
    if (!plan.contents) continue;
    const open = plan.ground.sloped(b.id) && openHillside(b);
    for (const r of plan.contents.blocks.get(b.id) ?? []) {
      if (!(r.k === "falls" || (open && HILLSIDE_KINDS.has(r.k))) || !r.at) continue;
      const [x, z] = frameApply({ ox: r.at[0], oz: r.at[1], rot: r.at[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0), k = `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`;
      let a = out.get(k); if (!a) out.set(k, a = []); a.push([b, r]);
    }
  }
  return out;
}

// buildBlockPart draws a city block (tile-local). The freeway's interchange is drawn on the
// freeway's line, and any other block from the recipes its city's contents file lists for it. A
// city with no contents file has its block drawn by the rules (RULES).
// It is a part of tileParts, and pauses where `due` says one is due.
function* buildBlockPart(ground: Batch, solid: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, rnd: Rand, takeSlot: TakeSlot | null, due: () => boolean) {
  const cx = blk.kx, cz = blk.kz, district: District = blk.park ? "park" : plan.district(cx, cz);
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
    // (In a hill town each stands at its height there: recipeLift. A probe's build, which records
    // only where things stand in plan, BATCH.dry, leaves the heights out.)
    const hill = !plan.ground.flat && !BATCH.dry;
    // (A sloped block's ground is the height field's, which fieldGround draws tile by tile in place
    // of its ground recipe.)
    const sloped = hill && plan.ground.sloped(blk.id), open = sloped && openHillside(blk);
    for (const r of plan.contents.blocks.get(blk.id) ?? []) {
      if (hill && r.k === "falls") continue;
      if (sloped && (r.k === "ground" || (open && HILLSIDE_KINDS.has(r.k)))) continue;
      DOOR_SPOTS.map = inSite(r) ? map : null;
      try { drawRecipe(r, ground, solid, (fr, fn) => inFrame(hill ? { ...fr, oy: recipeLift(plan, blk, r) } : plan.flown ? { ...fr, oy: plan.decks.blockBase(blk.id) } : fr, [ground, solid, DC.lamps], fn)); } finally { DOOR_SPOTS.map = null; }
      const foot = sloped ? footingOf(plan, blk, r) : null;
      if (foot) drawRecipe(foot, ground, solid, (fr, fn) => inFrame({ ...fr, oy: recipeLift(plan, blk, r) }, [ground, solid, DC.lamps], fn));
      if (due()) yield;
    }
    DC.cx = dcx; DC.cz = dcz;
    return { stalls: DC.stalls, site };
  }
  if (!RULES.block) throw new Error("a city with no contents file is drawn by the rules, which only the drafting tools load (tools/ruleblocks.ts)");
  return RULES.block(ground, solid, plan, blk, ox, oz, district, rnd);
}

// A hill town's height field over the sloped blocks that tile (cx, cz) overlaps (ground.ts
// HillGround.field), tile-local. It draws each cell of the field's grid inside the tile that touches
// a sloped block, cut from (X, Z) to (X + cell, Z + cell) as the ground cuts it, every corner at its
// sample's height plus FIELD_TOP, and neighbouring cells on one plane (level, or a constant slope)
// of one colour merged into rectangles. A cell touches a block where one of its corners lies in the
// block or one of the block's corners lies in it. A cell with all four corners in one building's or
// hill house's footprint, shrunk by FOOT_IN, lies under the building or inside the house's
// foundation and is left out, in the tile whose chunk draws the block (cityBatches) only. Each triangle carries its face's normal: a level one in the lawn's green,
// a sloping one (its corners more than 2 cm apart in height) in a darker green (slopeGreen), and one
// steeper than FIELD_STEEP in the style's rock colour (CityStyle.rock, CW.rock when unset). A
// cell's corners off the block lie under its pavement, which the field holds at the pavement's datum
// there, so the grass meets every pavement 3 cm under its top and needs no
// clipping to the block.
export const FOOT_IN = 0.1;
// A new ground batch holding tile (cx, cz)'s height field (none in a flat city or a probe's build).
export function fieldBatch(plan: CityPlan, cx: number, cz: number): Batch {
  const g = new Batch();
  if (!plan.ground.flat && !BATCH.dry) { styleOf(plan); fieldGround(g, plan, cx, cz); }
  return g;
}
export function fieldGround(g: Batch, plan: CityPlan, cx: number, cz: number) {
  const gr = plan.ground, F = gr.grid, G = plan.graph;
  if (!F) return;
  const blocks = G.blocksOver(cx, cz).filter((b) => gr.sloped(b));
  if (!blocks.length) return;
  // (The tile's samples, i0 to i1 across and j0 to j1 down the grid, held W across from (i0, j0).)
  const ox = cx * BLOCK, oz = cz * BLOCK, c = F.cell;
  const i0 = Math.max(0, Math.ceil((ox - F.x0) / c)), i1 = Math.min(F.n, Math.floor((ox + BLOCK - F.x0) / c));
  const j0 = Math.max(0, Math.ceil((oz - F.z0) / c)), j1 = Math.min(F.n, Math.floor((oz + BLOCK - F.z0) / c));
  if (i1 <= i0 || j1 <= j0) return;
  const W = i1 - i0 + 1, Hn = j1 - j0 + 1, inB = new Uint8Array(W * Hn), touch = new Uint8Array(W * Hn), foot = new Int32Array(W * Hn).fill(-1);
  const X = (i: number) => F.x0 + (i0 + i) * c, Z = (j: number) => F.z0 + (j0 + j) * c;
  // (Each sample inside a polygon within its box, set to v in `to`.)
  const fill = (poly: [number, number][], to: Uint8Array | Int32Array, v: number) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const ja = Math.max(0, Math.ceil((z0 - Z(0)) / c)), jb = Math.min(Hn - 1, Math.floor((z1 - Z(0)) / c));
    const ia = Math.max(0, Math.ceil((x0 - X(0)) / c)), ib = Math.min(W - 1, Math.floor((x1 - X(0)) / c));
    // (Row by row: where the row crosses the polygon's edges, as inPoly finds it for one point, and a
    // sample with an odd number of crossings past it is inside.)
    for (let j = ja; j <= jb; j++) {
      const z = Z(j), xs: number[] = [];
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [xi, zi] = poly[a], [xj, zj] = poly[b];
        if ((zi > z) !== (zj > z)) xs.push(((xj - xi) * (z - zi)) / (zj - zi) + xi);
      }
      if (xs.length) for (let i = ia; i <= ib; i++) { let n = 0; for (const x of xs) if (X(i) < x) n++; if (n & 1) to[j * W + i] = v; }
    }
  };
  let fid = 0;
  const owns = G.tile(cx, cz).blocks;
  for (const b of blocks) {
    const B = G.blocks[b];
    fill(B.poly, inB, 1);
    // (A corner of the block marks every cell whose square holds it, its edges included.)
    for (const [x, z] of B.poly) {
      const u = (x - X(0)) / c, v = (z - Z(0)) / c;
      for (let j = Math.ceil(v) - 1; j <= Math.floor(v); j++) for (let i = Math.ceil(u) - 1; i <= Math.floor(u); i++) if (i >= 0 && j >= 0 && i < W - 1 && j < Hn - 1) touch[j * W + i] = 1;
    }
    // (Another tile's block: its buildings are drawn with that tile's chunk, so the field stays. An
    // open hillside's houses are drawn with this one where they stand in it.)
    const open = openHillside(B), items = owns.includes(b) ? plan.contents?.blocks.get(b) ?? [] : [];
    for (const r of open ? [...items.filter((q) => !HILLSIDE_KINDS.has(q.k)), ...(hillsideItems(plan).get(`${cx},${cz}`) ?? []).filter((e) => e[0] === B).map((e) => e[1])] : items) {
      const rect = r.rect as number[] | undefined, at = r.at;
      if (!rect || !at || (r.k !== "hillHouse" && (!LOT_BUILDINGS.has(r.k) || typeof r.side !== "number" || r.side < 0))) continue;
      const fr = { ox: at[0], oz: at[1], rot: at[2] }, q = [[rect[0] + FOOT_IN, rect[1] + FOOT_IN], [rect[2] - FOOT_IN, rect[1] + FOOT_IN], [rect[2] - FOOT_IN, rect[3] - FOOT_IN], [rect[0] + FOOT_IN, rect[3] - FOOT_IN]].map(([x, z]) => frameApply(fr, x, z) as [number, number]);
      fill(q, foot, fid++);
    }
  }
  const Y = new Float64Array(W * Hn);
  for (let j = 0; j < Hn; j++) for (let i = 0; i < W; i++) Y[j * W + i] = gr.field(X(i), Z(j)) + FIELD_TOP;
  // (A triangle steeper than FIELD_STEEP is a rock face, bare rock of the style's colour shaded a
  // little from triangle to triangle as the country road's cuttings are; rise is its rise over run.)
  const lawn = CS.grass, slope = slopeGreen(lawn), rock = CS.rock ?? CW.rock;
  // (Beside and under a waterfall the land is bare rock whatever its slope, dark where it is wet.)
  const wet = fallsOf(plan).length > 0;
  const colOf = (ka: number, kb: number, kc: number, rise: number) => {
    const ya = Y[ka], yb = Y[kb], yc = Y[kc];
    if (wet) {
      const d = fallsNear(plan, (X(ka % W) + X(kb % W) + X(kc % W)) / 3, (Z(Math.floor(ka / W)) + Z(Math.floor(kb / W)) + Z(Math.floor(kc / W))) / 3, true), h = hash2(i0 + (ka % W), j0 + Math.floor(ka / W), kc - ka, 0x70d);
      if (d < (rise > 0.3 ? 1.5 + 4 * h : 1 + h)) return shade(rock, (d < 1 + 2.5 * h ? 0.42 : 0.66) * (0.85 + 0.3 * h));
    }
    return rise > FIELD_STEEP + 0.02 ? shade(rock, 0.9 + 0.2 * hash2(i0 + (ka % W), j0 + Math.floor(ka / W), kc - ka, 0x70c)) : Math.max(ya, yb, yc) - Math.min(ya, yb, yc) > 0.02 ? slope : lawn;
  };
  const tri = (ka: number, kb: number, kc: number, rise: number, col = colOf(ka, kb, kc, rise)) => {
    g.tri(X(ka % W) - ox, Y[ka], Z(Math.floor(ka / W)) - oz, X(kb % W) - ox, Y[kb], Z(Math.floor(kb / W)) - oz, X(kc % W) - ox, Y[kc], Z(Math.floor(kc / W)) - oz, col);
  };
  // (Each cell drawn, 1, or drawn and planar, 2: its four corners on one plane, its rise across, dx,
  // and down, dz, in whole centimetres, and its two triangles of one colour, col, that is not rock's.)
  const cw = W - 1, cell = new Uint8Array(cw * (Hn - 1)), cdx = new Int32Array(cw * (Hn - 1)), cdz = new Int32Array(cw * (Hn - 1)), ccol = new Int32Array(cw * (Hn - 1));
  const cm = (k: number) => Math.round((Y[k] - FIELD_TOP) * 100);
  for (let j = 0; j < Hn - 1; j++) for (let i = 0; i < cw; i++) {
    const k00 = j * W + i, k10 = k00 + 1, k01 = k00 + W, k11 = k01 + 1, q = j * cw + i;
    if (!inB[k00] && !inB[k10] && !inB[k01] && !inB[k11] && !touch[k00]) continue;
    if (foot[k00] >= 0 && foot[k00] === foot[k10] && foot[k00] === foot[k01] && foot[k00] === foot[k11]) continue;
    const dx = cm(k10) - cm(k00), dz = cm(k01) - cm(k00), rise = Math.hypot(Y[k10] - Y[k00], Y[k11] - Y[k10]) / c;
    const col = colOf(k00, k10, k11, rise), planar = cm(k11) - cm(k01) === dx && cm(k11) - cm(k10) === dz && rise <= FIELD_STEEP + 0.02 && col === colOf(k00, k11, k01, 0);
    cell[q] = planar ? 2 : 1; cdx[q] = dx; cdz[q] = dz; ccol[q] = col;
  }
  // (Planar cells of one slope merge into rectangles, each grown across its row as far as it goes and
  // then down while the whole span below matches, and drawn as two triangles. Neighbouring cells of
  // one slope share an edge, so the rectangle is one plane, and its edges' inner grid points lie on
  // it, where its neighbours' corners meet it. A level cell is a planar one of slope 0.)
  const lv = (i: number, j: number, dx: number, dz: number, col: number) => { const q = j * cw + i; return cell[q] === 2 && cdx[q] === dx && cdz[q] === dz && ccol[q] === col; };
  for (let j = 0; j < Hn - 1; j++) for (let i = 0; i < cw; i++) {
    const q0 = j * cw + i, t = cell[q0], k00 = j * W + i;
    if (t === 0) continue;
    if (t === 1) {
      const k10 = k00 + 1, k01 = k00 + W, k11 = k01 + 1;
      tri(k00, k10, k11, Math.hypot(Y[k10] - Y[k00], Y[k11] - Y[k10]) / c); tri(k00, k11, k01, Math.hypot(Y[k11] - Y[k01], Y[k01] - Y[k00]) / c);
      continue;
    }
    const dx = cdx[q0], dz = cdz[q0], col = ccol[q0];
    let i1 = i;
    while (i1 + 1 < cw && lv(i1 + 1, j, dx, dz, col)) i1++;
    let j1 = j;
    for (; j1 + 1 < Hn - 1; j1++) { let all = true; for (let q = i; q <= i1 && all; q++) all = lv(q, j1 + 1, dx, dz, col); if (!all) break; }
    for (let r = j; r <= j1; r++) cell.fill(0, r * cw + i, r * cw + i1 + 1);
    const k10 = j * W + i1 + 1, k01 = (j1 + 1) * W + i, k11 = (j1 + 1) * W + i1 + 1;
    tri(k00, k10, k11, 0, col); tri(k00, k11, k01, 0, col);
  }
}
// The sloping field's green: the lawn's, a fifth darker.
function slopeGreen(c: number): number {
  return (Math.round(((c >> 16) & 255) * 0.8) << 16) | (Math.round(((c >> 8) & 255) * 0.8) << 8) | Math.round((c & 255) * 0.8);
}

// In a hill town (ground.ts), how high a block's recipe `r` stands: a building that fronts a side
// (a numbered `side` and a `rect`) at its lot's pad, its face's datum at its front's middle on a
// sloped block and the ground 0.1 m in behind its front's middle elsewhere; a building with a history (`bldg`) and its door at the ground just behind the pavement; a hill house at its
// foundation's foot, HILL_SINK under the lowest ground under it (hillSpan); a thing that stands at
// one point (a tree, a planter, a car park, a yard's containers, a rock, a hill town's keep) at the ground under that point, a
// tree on a sloped block's field let down TREE_SINK times its triangle's slope so its trunk meets
// the grass on its downhill side; a garden at the ground under its middle (on a sloped block, one
// stands only on a lot's level pad); anything else, a site and the block's own
// ground included, at the block's base. A site's block is a plateau (test/hilltowns.ts fails one
// that is not), so its base is the plateau's height.
const POINT_KINDS = new Set(["tree", "conifer", "planter", "shed", "carPark", "containers", "waterTower", "viewTower", "vicKeep", "rock", "flowers"]);
export const TREE_SINK = 0.3;
export function recipeLift(plan: CityPlan, blk: CBlock, r: Recipe): number {
  const gr = plan.ground, at = r.at;
  if (!at) return gr.blockBase(blk.id);
  if (r.k === "falls") return 0;   // (Its heights are absolute: falls.ts.)
  if (r.k === "housePath") return 0;   // (It reads the ground along its line itself: housepath.ts.)
  const W = (x: number, z: number) => frameApply({ ox: at[0], oz: at[1], rot: at[2] }, x, z), P = (x: number, z: number) => { const [wx, wz] = W(x, z); return gr.at(wx, wz); };
  // (A history's building stands on its lot's pad, which is level with the pavement: streetbuild.ts. Off the lots, a footing fills what the ground leaves open under it: footingOf. Its doorSpot draws nothing.)
  if (r.k === "doorSpot") return 0;
  if (r.k === "bldg") return P(...frontPt(r.side as number, ((r.a0 as number) + (r.a1 as number)) / 2, 0.5));
  const rect = r.rect as number[] | undefined;
  if (r.k === "hillHouse" && rect) return hillSpan(gr, { ox: at[0], oz: at[1], rot: at[2] }, rect)[0] - HILL_SINK;
  if (typeof r.side === "number" && r.side >= 0 && rect) {
    if (!gr.sloped(blk.id)) return P((rect[0] + rect[2]) / 2, rect[1] + 0.1);
    const f = blk.sides[r.side], [fx, fz] = W((rect[0] + rect[2]) / 2, rect[1]);
    return gr.face(f, plan.graph.toFace(f, fx, fz)[0]);
  }
  if (POINT_KINDS.has(r.k)) {
    const [wx, wz] = W((r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0), y = gr.at(wx, wz);
    return (r.k === "tree" || r.k === "conifer") && gr.sloped(blk.id) ? y - TREE_SINK * gr.slope(wx, wz) : y;
  }
  if (r.k === "garden" && rect) return P((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2);
  return gr.blockBase(blk.id);
}
// A hill house stands on a slope on a foundation storey of stone: its floor
// HILL_CLEAR above the highest ground under its footprint, and the foundation from HILL_SINK below
// the lowest ground up to the floor, `plinth` m (both as hillSpan finds them: test/hilltowns.ts). On its
// downhill front the foundation is a walk-out storey with windows and a door, where it stands a
// storey high; elsewhere it is plain stone that the slope buries. The house's own door is on its
// uphill back, at the ground there.
export const HILL_SINK = 0.2, HILL_CLEAR = 0.15, HILL_STONE = 0x8d8578;
// The lowest and highest ground under a footprint, `rect` in frame fr: the field is flat on each
// triangle of its grid, so its extremes over the footprint lie on the footprint's edges (sampled
// every 0.25 m, where the grid's lines cross them to within the sampling) or at the grid's vertices
// inside it.
export function hillSpan(gr: Ground, fr: Frame2, rect: number[]): [number, number] {
  let lo = Infinity, hi = -Infinity;
  const take = (y: number) => { if (y < lo) lo = y; if (y > hi) hi = y; };
  const [x0, z0, x1, z1] = rect, edge = (ax: number, az: number, bx: number, bz: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
    for (let i = 0; i <= n; i++) { const [x, z] = frameApply(fr, ax + (bx - ax) * i / n, az + (bz - az) * i / n); take(gr.at(x, z)); }
  };
  edge(x0, z0, x1, z0); edge(x1, z0, x1, z1); edge(x1, z1, x0, z1); edge(x0, z1, x0, z0);
  const g = gr.grid;
  if (g) {
    const c = Math.cos(fr.rot), s = Math.sin(fr.rot), pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => frameApply(fr, x, z));
    const wx0 = Math.min(...pts.map((p) => p[0])), wx1 = Math.max(...pts.map((p) => p[0])), wz0 = Math.min(...pts.map((p) => p[1])), wz1 = Math.max(...pts.map((p) => p[1]));
    for (let gx = g.x0 + Math.ceil((wx0 - g.x0) / g.cell) * g.cell; gx <= wx1; gx += g.cell) for (let gz = g.z0 + Math.ceil((wz0 - g.z0) / g.cell) * g.cell; gz <= wz1; gz += g.cell) {
      const dx = gx - fr.ox, dz = gz - fr.oz, lx = c * dx - s * dz, lz = s * dx + c * dz;
      if (lx >= x0 && lx <= x1 && lz >= z0 && lz <= z1) take(gr.at(gx, gz));
    }
  }
  return [lo, hi];
}
// The footing of a building with a history on a slope: plain stone under each of its walls that the ground
// falls away from by more than FOOTING_MIN. Null where none does. A wall is [x0, z0, x1, z1, d0, d1], its ends
// in the recipe's frame and how deep it reaches under the building's base at each, HILL_SINK or more into the
// ground all along. Where the ground meets the base at one end the wall is a single triangle.
// `top` is the building's outline.
export const FOOTING_MIN = 0.05;   // m
const FOOTING_IN = 0.02;           // m
const FOOTING_STEP = 0.5;          // m between the places the ground is read at
export function footingOf(plan: CityPlan, blk: CBlock, r: Recipe): Recipe | null {
  if (r.k !== "bldg" || !r.at) return null;
  const [ox, oz, rot] = r.at, base = recipeLift(plan, blk, r), side = r.side as number, a0 = r.a0 as number, a1 = r.a1 as number, n0 = r.n0 as number, n1 = n0 + (r.d as number);
  const c = [frontPt(side, a0, n0), frontPt(side, a1, n0), frontPt(side, a1, n1), frontPt(side, a0, n1)], walls: number[][] = [];
  for (let e = 0; e < 4; e++) {
    const [px, pz] = c[e], [qx, qz] = c[(e + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / FOOTING_STEP));
    const gap = Array.from({ length: n + 1 }, (_, i) => { const [x, z] = frameApply({ ox, oz, rot }, px + (qx - px) * i / n, pz + (qz - pz) * i / n); return base - plan.ground.at(x, z); });
    const most = Math.max(...gap); if (most <= FOOTING_MIN) continue;
    const slope = (g: number[]) => Math.max(...g.map((v, i) => (i && v > 0 ? v * n / i : 0))) + HILL_SINK;
    walls.push([px, pz, qx, qz, ...(gap[0] <= 0 ? [0, slope(gap)] : gap[n] <= 0 ? [slope([...gap].reverse()), 0] : [most + HILL_SINK, most + HILL_SINK])]);
  }
  return walls.length ? { k: "footing", at: r.at, walls, top: c } : null;
}
DRAW.footing = (R, _g, s) => {
  // (Walls stand on the lawn's level, CURB_H over the base, so it reaches up to there. Its top, just under the lawn's,
  // shows where a design's walls stand in from its outline.)
  // (It stands FOOTING_IN inside the outline, off the plane of what the building draws there.)
  const y = CURB_H, T = R.top as number[][], mx = (T[0][0] + T[2][0]) / 2, mz = (T[0][1] + T[2][1]) / 2, X = (x: number) => x - Math.sign(x - mx) * FOOTING_IN, Z = (z: number) => z - Math.sign(z - mz) * FOOTING_IN;
  const [a, b, c, d] = T.map(([x, z]) => [X(x), CURB_H - 0.04, Z(z)] as [number, number, number]);
  s.tri(...a, ...b, ...c, HILL_STONE, undefined, true); s.tri(...a, ...c, ...d, HILL_STONE, undefined, true);
  for (const [p0, q0, p1, q1, d0, d1] of R.walls as number[][]) {
    const x0 = X(p0), z0 = Z(q0), x1 = X(p1), z1 = Z(q1);
    const face = [z1 - z0, 0, x0 - x1] as const;   // (outwards: a building's corners, on any side, run one way round)
    if (d1) s.tri(x0, y, z0, x1, y, z1, x1, y - d1, z1, HILL_STONE, face, true);
    if (d0) s.tri(x0, y, z0, x1, y - d1, z1, x0, y - d0, z0, HILL_STONE, face, true);
  }
};
// A house of a stepped row is a hill house with a `stoop`: it fronts a
// climbing street, its foundation is painted as its wall is, and steps climb the `stoop` metres
// from the ground at its front door to its floor, within STOOP_RUN of its front.
export const STOOP_RUN = 1.4;
const STOOP_RISE = 0.28;
DRAW.hillHouse = (R, g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], b: Rect = { x0, z0, x1, z1 }, wall = R.wall as number, plinth = R.plinth as number, tile = R.tile as number;
  const own = ownBuilding();
  if (own) { const m = s.mark(); own(s, R, b, rnd); s.closeSeams(m); return; }
  if (typeof R.stoop === "number") {
    const base = shade(wall, 0.8), x = paintedDoorX(x0, x1), n = Math.max(1, Math.ceil(R.stoop / STOOP_RISE)), mid = (x0 + x1) / 2;
    facadeBox(s, x0, z0, x1, z1, 0, [{ tile: FACADE.BLANK, floors: 1, floorH: plinth }], base);
    // (The foundation stands out under the bay window, which fills the front beside the door.)
    s.span(mid + 0.35, 0, z0 - 0.55, x1 - 0.35, plinth, z0, base);
    rowHouseAt(g, s, rnd, x0, x1, z0, plinth, wall, R.floors as number, R.gable as number, 0);
    for (let i = 0; i < n; i++) s.span(x - 0.6, plinth - R.stoop - 0.4, z0 - STOOP_RUN * (i + 1) / n, x + 0.6, plinth + 0.02 - R.stoop * i / n, z0 - STOOP_RUN * i / n, 0xa8a49a);
    return;
  }
  // (The foundation: a walk-out storey on the front (side 2) where it is a storey high, its door in
  // its lowest storey; blank stone on the other sides, and all round where it is lower.)
  const n = Math.floor(plinth / 2.7), blank = FACADE.BLANK;
  const bands: FacadeBand[] = n >= 1
    ? [{ tile: [blank, blank, FACADE.RESIDENTIAL, blank], floors: 1, floorH: plinth / n }, ...(n > 1 ? [{ tile: [blank, blank, FACADE.RESIDENTIAL, blank], floors: n - 1, floorH: plinth / n }] : [])]
    : [{ tile: blank, floors: 1, floorH: plinth }];
  const floor = facadeBox(s, x0, z0, x1, z1, 0, bands, HILL_STONE, n >= 1 ? 2 : -1, FACADE.DOOR);
  // (A stone course runs round the house where it meets its foundation.)
  s.span(x0 - 0.12, floor - 0.12, z0 - 0.12, x1 + 0.12, floor + 0.12, z1 + 0.12, shade(HILL_STONE, 0.85));
  const top = facadeBox(s, x0, z0, x1, z1, floor, [{ tile, floors: R.floors as number, floorH: 3.1 }], wall, 0, FACADE.DOOR);
  // (With a `gable` colour it has a pitched roof, its ridge along its front.)
  if (typeof R.gable === "number") { const rh = 2.6; s.prism((x0 + x1) / 2, top + rh / 2, (z0 + z1) / 2, x1 - x0 + 0.5, rh, z1 - z0 + 0.8, R.gable, 0); return; }
  flatRoof(s, b, top, wall, rnd, 0);
  s.span(x0, top - 0.35, z0 - 0.35, x1, top + 0.1, z0, shade(wall, 0.7));   // (A cornice runs along its front.)
};
// A house's path from its door to the pavement, `pts` from its frame's origin (housepath.ts).
DRAW.housePath = (R, g) => { const at = R.at!, gr = DC.plan.ground; drawHousePath(g, R.pts as [number, number][], (x, z) => gr.at(at[0] + x, at[1] + z)); };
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
DRAW.garage = (R, g, s, rnd) => {
  buildGarage(g, s, R.side as number, rnd, DC.plan.seed, !!R.open);
};
// A dock site (facilities.ts DockLayout `L`): its warehouse (or the knitting works) and yard.
DRAW.dock = (R, g, s, rnd) => {
  const rot = frameRot(), y = frameY(), stalls: StallPose[] = [];
  buildDockSite(g, s, R.L as DockLayout, R.district as District, R.hs as number, rnd, DC.quads, facilityUV(), stalls);
  for (const p of stalls) { [p.x, p.z] = toTile(p.x, p.z); p.h += rot; if (y) p.y = y; DC.stalls.push(p); }
};
// A rental lot (facilities.ts LotLayout `L`): its office and stalls; the stalls' trucks' places,
// tile-local, for the fleet.
DRAW.rentalLot = (R, g, s, rnd) => {
  const rot = frameRot();
  const y = frameY();
  for (const p of buildRentalLot(g, s, R.L as LotLayout, rnd, DC.quads, facilityUV())) { [p.x, p.z] = toTile(p.x, p.z); p.h += rot; if (y) p.y = y; DC.stalls.push(p); }
};
// The Main Street town's square on `rect` (decor.ts buildTownSquare).
DRAW.townSquare = (R, g, s, rnd) => {
  const B = rectFrom(R.rect), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  buildTownSquare(g, s, B, rnd);
  for (const [dx, dz] of [[-1, 1], [1, 1], [1, -1]]) cityTree(s, cx + dx * 16, CURB_H, cz + dz * 14, range(rnd, 6, 8), range(rnd, 1.8, 2.4), pick(rnd, CS.trees.greens), rnd);
};
// A facility's blade signs, one on each side of its grid block.
DRAW.bladeSigns = (R, _g, s) => { const uv = facilityUV(); if (uv) for (let side = 0; side < 4; side++) { const a = bladeAlong(R, side); if (a !== null) bladeSign(s, side, a, DC.quads, uv); } };
// The town's water tower with its name, at (x, z).
DRAW.waterTower = (R, _g, s) => { waterTower(s, R.x as number, R.z as number, DC.takeSlot ? DC.takeSlot(DC.plan.name.toUpperCase(), { bg: "#a8c4d8", fg: "#1d2f5a", logo: false }) : null); };
// The white view tower on a hill town's crown, at (x, z).
DRAW.viewTower = (R, _g, s) => { viewTower(s, R.x as number, R.z as number); };
// A low clump of flowers `r` across its half, at (x, z) on a hill: in winter a bare bush, or a white one
// where snow lies.
DRAW.flowers = (R, _g, s) => {
  const r = R.r as number, K = DC.plan.climate, color = K?.snowCover ? 0xe4eaee : K?.season === "winter" ? 0x5f6f48 : R.c as number;
  s.ico(R.x as number, CURB_H + 0.1, R.z as number, r, color, 0.65, r * 40);
};
// A billboard on the roof `r` (its top `top`), facing side `side`, its ad (decor.ts AD_POOLS).
DRAW.billboard = (R, _g, s) => { drawBillboard(s, rectFrom(R.r), R.top as number, R.side as number, R.ad as [string, number]); };

// What a tile being drawn (tileParts) has in module state: its style and colours, its lists of what is
// placed and drawn, whose recipe is being drawn, and its salt and count for the facades and the trim.
// setAside is called at a pause and returns what puts it all back, since another tile, or a probe of
// one (pavementObstacles), may be drawn during the pause.
function setAside(plan: CityPlan, cx: number, cz: number): () => void {
  const dc = { ...DC }, placed = { ...PLACED }, contents = { ...CONTENTS }, trim = { ...CITY_TRIM }, clay = CLAY.items;
  Object.assign(PLACED, { frames: [], trees: [], foot: [], masses: [], lots: [] } satisfies typeof PLACED);   // (a tile empties the lists it finds)
  return () => {
    if (CS !== plan.style) styleOf(plan);
    setFacadeChunk(cx, cz, plan.seed);
    Object.assign(DC, dc); Object.assign(PLACED, placed); Object.assign(CONTENTS, contents); Object.assign(CITY_TRIM, trim); CLAY.items = clay;
  };
}

// A generator (see ChunkStreamer): the doors in one stage, the tile's parts in the next ones
// (tileParts), its meshes in another, their packing in the ones after it (packSteps), and the pop-up
// city's cards a pass at a time after them (popupCards). (The parts work through module state, which
// each pause sets aside and puts back, and the meshes' stage takes from DC all the rest needs. Sign and plate slots are taken as the parts are
// drawn. A build dropped at a yield, ChunkStreamer.clear, hands them back: here until there is a
// group, then through the group's onDispose. The tests that read the triangles pass `pack` false, which
// leaves the packing out. Lamp sites go in after the last yield: until then the
// group has no place.)
export function makeCityChunkBuilder(mats: CityMaterials, plan: CityPlan, fleet: FleetBuilder | null = null, pack = true): (cx: number, cz: number) => ChunkBuild {
  return function* (cx, cz) {
    // The entrance doors of the tile's kerb facilities (one per side, where kerbDoors found the building).
    const G = plan.graph, doors = G.tile(cx, cz).blocks.map((b) => G.blocks[b]).filter((b) => b.inCity).flatMap((b) => kerbDoors(plan, b.kx, b.kz).map((d, side) => d && { d, f: b.sides[side], b }));
    yield;
    // (A hill town's height field over the tile, in a stage of its own.)
    const field = fieldBatch(plan, cx, cz);
    if (!plan.ground.flat) yield;
    // (A chunk's signs of one text and style share a slot: a Victorian trade's doors all carry its
    // board.)
    const slots: number[] = [], slotOf = new Map<string, number>();
    const takeSlot = (text: string, style: SignStyle) => {
      const key = `${text}|${JSON.stringify(style)}`;
      let k = slotOf.get(key) ?? -1;
      if (k < 0) { k = signAtlas.alloc(text, style); if (k >= 0) { slots.push(k); slotOf.set(key, k); } }
      return k >= 0 ? signAtlas.uv(k) : null;
    };
    const parts = tileParts(plan, cx, cz, takeSlot, field);
    let part = parts.next(), dropped = true;
    const plates = DC.plates;
    try {
      while (!part.done) { const putBack = setAside(plan, cx, cz); yield; putBack(); part = parts.next(); }
      const putBack = setAside(plan, cx, cz); yield; putBack();
      dropped = false;
    } finally { if (dropped) { for (const k of slots) signAtlas.release(k); plates?.discard(); } }
    const { ground, solid, lamps, stalls, district } = part.value;
    // (Each drawn as on the grid's side 0, in a frame on its face: local (a + 9, n + 18) is the face's (a, n).)
    doors.forEach((e) => {
      if (!e) return;
      // (In a hill town, lifted to its base, its step reaching down to the pavement below it.)
      const P = G.facePt(e.f, 0, 0), [rx, rz] = frameApply({ ox: 0, oz: 0, rot: P.h }, 9, 18), b = e.d.base;
      const foot = b ? Math.min(0, plan.decks.face(e.f, e.d.a - e.d.half - 0.25) - b, plan.decks.face(e.f, e.d.a + e.d.half + 0.25) - b) : 0;
      inFrame({ ox: P.x - cx * BLOCK - rx, oz: P.z - cz * BLOCK - rz, rot: P.h, ...(b ? { oy: b } : {}) }, [solid, ground, lamps], () => {
        entranceDoor(solid, { ...e.d, side: 0 }, foot);
        // (A themed city's trades may have an emblem or sign over the door: ThemeBuild.emblem.)
        if (CT?.emblem) { const y0 = e.d.y ?? CURB_H, [x, z] = frontPt(0, e.d.a, e.d.n); CT.emblem(solid, facilityAt(plan, e.b.kx, e.b.kz), x, z, y0, y0 + e.d.h); }
        // (Or their name over the door, on a signwriter's board in gilt edged in gilt: signs.ts
        // facilitySign, CityTheme.boards.)
        // (Or a board of the theme's own there: ThemeBuild.nameBoard.)
        const fac = facilityAt(plan, e.b.kx, e.b.kz), own = CT?.nameBoard, side0 = FRONT_NODE[0][2];
        let painted = false;
        if (own && hasSign(fac)) { const [x, z] = frontPt(0, e.d.a, e.d.n); painted = own.hang(solid, fac, x, z, e.d.y ?? CURB_H, faceYaw(-RIGHT[side0][0], -RIGHT[side0][1])); }
        const sign = plan.style.theme?.boards && !e.d.plain && !painted ? facilitySign(plan, e.b.kx, e.b.kz) : null, uv = sign ? takeSlot(sign.text, sign.style) : null;
        if (uv && own) signQuad(DC.quads, uv, 0, e.d.a, e.d.n - own.at.out, (e.d.y ?? CURB_H) + own.at.up, own.at.w, own.at.w / 8, -RIGHT[side0][0], -RIGHT[side0][1]);
        else if (uv) {
          const d = FRONT_NODE[0][2], w = 3.4, y = (e.d.y ?? CURB_H) + e.d.h + 0.45;
          fspan(solid, 0, e.d.a - w / 2 - 0.07, e.d.a + w / 2 + 0.07, y - 0.325, y + 0.325, e.d.n - 0.107, e.d.n - 0.02, 0xc9a44a);
          signQuad(DC.quads, uv, 0, e.d.a, e.d.n - 0.117, y, w, w / 8, -RIGHT[d][0], -RIGHT[d][1]);
        }
      });
    });
    const group = new THREE.Group(), gr = plan.ground;
    // (A themed city's blocks and signs move, so it keeps its undersides.)
    const under = plan.style.theme ? -Infinity : gr.flat ? UNDER_EYE : (x: number, z: number) => gr.at(cx * BLOCK + x, cz * BLOCK + z) + UNDER_EYE;
    const toPack: THREE.BufferGeometry[] = [];
    const moving = plan.style.theme?.id === "surreal" ? surrealMovingMesh(solid) : plMovingMesh(solid); if (moving) group.add(moving);   // (the moving parts of Otherwise's buildings and of Overpost's: city-surreal/surreal-moving.ts, city-scifi/moving.ts)
    for (const [b, m] of [[ground, mats.ground], [solid, mats.solid], [lamps, mats.lamp]] as const) {
      const mesh = b.build(m, under);
      if (mesh) { group.add(mesh); toPack.push(mesh.geometry); }
      if (mesh && b === lamps) { mesh.userData.small = true; mesh.userData.tall = CT?.lampTall; }   // (chunkcull.ts)
    }
    // (A group for what an atlas draws: it hides the mesh until that is done, and chunkcull.ts hides the group.)
    const small = (mesh: THREE.Mesh) => { const g = new THREE.Group().add(mesh); g.userData.small = true; return g; };
    const ink = DC.ink.build();   // (the sketch city's lines: sketch.ts)
    if (ink) group.add(ink);
    // (The pop-up city's cards, built after the rest, into a place kept for them among the rest:
    // city-popup/popup-cards.ts.)
    const cards = popupCards(), cardsAt = cards ? new THREE.Group() : null;
    if (cardsAt) group.add(cardsAt);
    let signMesh: SignMesh | null = null;
    if (DC.quads.length) {
      const mesh = new THREE.Mesh(quadGeometry(DC.quads), signAtlas.material);
      group.add(small(mesh)); signMesh = signAtlas.attach(mesh, slots, DC.ads);
    }
    if (DC.mquads.length) group.add(new THREE.Mesh(quadGeometry(DC.mquads), marquee.material));
    const plateMesh = DC.plates?.build() ?? null;
    if (plateMesh) { const g = small(plateMesh.mesh); if (CT?.lampTall) g.userData.tall = plateMesh.tall; group.add(g); }
    const pools = DC.pools.build(); if (pools) group.add(pools);
    for (const m of DC.falls!.build()) group.add(m);
    const lampSites = DC.lampSites.slice();
    if (CT?.lampPool) group.userData.lampPool = CT.lampPool;
    // A pop-up lamp lights only once its tab has stood up, and updateLampLights asks lampLit whether it has.
    if (DC.lampTabs.length) {
      const B = popupBlocks(DC.plan as CityPlan), tabSlots = new Map<number, number>();
      for (let i = 0; i < DC.lampTabs.length; i += 2) tabSlots.set(DC.lampTabs[i], DC.lampTabs[i + 1]);
      group.userData.lampLit = (i: number) => { const s = tabSlots.get(i); return s === undefined || B.lit(s); };
    }
    group.userData.onDispose = () => { for (const k of slots) signAtlas.release(k); if (signMesh) signAtlas.detach(signMesh); plateMesh?.dispose(); LAMP_SITES.delete(group); };
    // Kept out of the scene (ChunkStreamer's cache): its lamps light nothing meanwhile. Its sign and
    // plate slots stay held, so it comes back as it was.
    group.userData.onStash = () => { LAMP_SITES.delete(group); };
    group.userData.onRestore = () => { if (lampSites.length) LAMP_SITES.set(group, lampSites); };
    if (stalls.length && fleet) { const f = fleet(stalls); if (f) { group.add(f); for (const m of f.children) toPack.push((m as THREE.Mesh).geometry); } }
    group.userData.district = district;
    // (What hangs over the ground, as rectangles square to the world: occlusion.ts.)
    if (DC.over.length) group.userData.over = DC.over.map(({ q, open }) => { const xs = [q[0], q[2], q[4], q[6]], zs = [q[1], q[3], q[5], q[7]]; return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), open }; });
    // (Nor a flown town's, which can be seen under.)
    if ((!plan.style.theme || mats.clay) && !plan.flown) group.userData.masses = PLACED.masses.slice();   // (what the chunk's walls hide: chunkcull.ts. Not a themed city's, whose blocks and trades' signs move, but for the clay town's, which stand still)
    registerTradeSpins(group);   // (the emblems' moving parts: whimsy-trades.ts TradeSpinners)
    const clay = CLAY.items;
    dropped = true;
    try {
      if (mats.clay) { yield; const c = yield* clayMeshes(clay, mats.clay); if (c) { group.add(...c.meshes); group.userData.pick = c.pick; group.userData.cast = c.cast; } }
      if (pack) for (const g of toPack) { yield; yield* packSteps(g); }
      if (cards) { const g = yield* cards; if (g) cardsAt!.add(g); }
      dropped = false;
    } finally { if (dropped) disposeTree(group); }
    if (lampSites.length) LAMP_SITES.set(group, lampSites);   // their light: applyLampLight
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
  const size = CS.trees.size ?? 1;
  drawTree(s, R.x as number, (R.y as number | undefined) ?? CURB_H, R.z as number, (R.h as number) * size, (R.r as number) * size, CS.trees.kinds[R.kind as number] ?? CS.trees.kinds[0], R.g !== undefined ? greens[(R.g as number) % greens.length] : R.c as number, rnd);
};
// A streetlight (x, z), its lamp at the end of its arm over the road (hx, hz); a themed city's own
// (ThemeBuild.lamp).
DRAW.lamp = (R, _g, s) => {
  const px = R.x as number, pz = R.z as number, hx = R.hx as number, hz = R.hz as number;
  pavementObstacle(px, pz, 0.15, PK.lamp);
  if (CT?.lamp) { CT.lamp(s, px, pz, hx, hz); return; }
  const own = cityDress(DC.plan.style.city)?.lamp;
  if (own) { own(s, px, pz, hx, hz); DC.lampSites.push(hx, 7.2, hz); return; }
  const along = Math.abs(hz - pz) > Math.abs(hx - px);   // (the arm across an east-west street: along z)
  s.cyl(px, 3.75, pz, 0.1, 7.5, C.pole, 6);
  s.span(Math.min(px, hx) - 0.06, 7.35, Math.min(pz, hz) - 0.06, Math.max(px, hx) + 0.06, 7.47, Math.max(pz, hz) + 0.06, C.pole);
  s.aux.set(0, 0, -2); s.box(hx, 7.3, hz, along ? 0.35 : 0.7, 0.16, along ? 0.7 : 0.35, C.lampHead); s.aux.set(0, 0, -1);
  DC.lampSites.push(hx, 7.2, hz);
};
// A street tree's pit (the tree itself is a tree of its own).
DRAW.pit = (R, g) => {
  if (CT?.pit) { CT.pit(g, R.x as number, R.z as number); return; }   // (the sketch city's: its edge inked)
  g.boxTop(R.x as number, CURB_H + 0.0125, R.z as number, 1.4, 0.025, 1.4, 0x5a4a38); };   // (its top over a path's it can meet: shared planes flicker)

// ---- Ryder rental lot -------------------------------------------------------------------------
// A lot of rental trucks parked nose to the street (longday.ts bakes the real models in), a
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
const KERB_DOORS = new WeakMap<CityPlan, Map<string, (KerbDoor | null)[]>>();
// What stands on the pavements round block (bx, bz) and in front of its buildings (street trees,
// lights, furniture, sign posts, yard trees), as world circles, for the driver's walks
// (chores.ts): found by building the chunks that hold the block and its four streets with the
// recorder on. Cached per block, like the doors: a pure function of the city.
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
// The ground a door at (a, n) on face f stands on (KerbDoor.base): its lot's pad, read just inside
// its wall, or whatever is there (a site's plateau, a park's ground).
export function doorBase(plan: CityPlan, f: number, a: number, n: number): number {
  if (plan.decks.flat) return 0;
  const P = plan.graph.facePt(f, a, Math.max(0.05, n - 0.05));
  return plan.decks.at(P.x, P.z);
}
// How far out in front of a door at depth n on a block's side the kerb's edge is (KerbDoor.kerb):
// the street's, its sidewalk's width out from the frontage. A garage roof's door has a kerb of its
// own, KERB out in front of it on the roof.
export function doorKerb(plan: CityPlan, site: SiteLayout, blk: CBlock, side: number, n: number): number {
  return site.kind === "garage" && site.side === side ? KERB : n + plan.graph.streets[blk.sides[side] >> 1].kerb;
}
// A kerb facility's front door on each side of its block, as its city file lists them (drafted
// from its buildings by tools/doorprobe.ts), or none. The chunk draws a door there
// (entranceDoor), the driver walks to it (journey.ts DOOR_PROBE), and FrontDoorFx opens it.
// Cached per block: a pure function of the city.
export function kerbDoors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] {
  let doors = KERB_DOORS.get(plan);   // (by plan: a hill town's doors stand on its ground, KerbDoor.base)
  if (!doors) KERB_DOORS.set(plan, doors = new Map());
  const key = `${plan.style.id}|${bx},${bz}`, hit = doors.get(key);
  if (hit) return hit;
  const G = plan.graph, blk = plan.blockOf(bx, bz), own = blk ? plan.fileDoors(blk.id) : undefined, site = siteLayout(plan, bx, bz);
  const out: (KerbDoor | null)[] = (blk?.sides ?? [0, 0, 0, 0]).map((_, side) => {
    const d = own?.find((o) => o.side === side);
    if (!blk || !d) return null;
    const f = blk.sides[side], P = G.facePt(f, d.a, d.n), h = G.facePt(f, d.a, 0).h;
    return { side, a: d.a, n: d.n, x: P.x, z: P.z, nx: -Math.sin(h), nz: -Math.cos(h), frame: d.frame, panel: d.panel, half: d.half, h: d.h, plain: !!d.plain, wide: !!d.wide, look: d.look, way: d.way, base: doorBase(plan, f, d.a, d.n), kerb: doorKerb(plan, site, blk, side, d.n), ...(site.kind === "kerb" && !plan.flown && d.n > 0 ? { back: d.n } : {}), ...(d.y !== undefined ? { y: d.y } : {}) };
  });
  doors.set(key, out);
  return out;
}
