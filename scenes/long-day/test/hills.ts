// Test: a hill town's heights (src/ground.ts) and the stops it keeps (journey.ts stopGoals), with
// Millbrook as the hill town checked (the others are their drafting tools' to check):
//
// 1. Every format-1 catalogue city's plan holds FLAT.
// 2. Millbrook's junction heights are whole metres from 0 to HILL_PEAK (tools/hilldraft.ts), and
//    its rim, gate and outside streets are at 0.
// 3. Every street's grade is within the limit, and every roundabout and site plateau is level.
// 4. Millbrook's deliverable blocks, tractor-trailer blocks and every goal class equal flat
//    Millbrook's. A tractor-trailer has a level kerb stop on each terrace (7, 14, 22 and 30 m),
//    every dock and rental lot is served by one, and every other site is deliverable.
// 5. Every stop's footprint stands at one height within 1 mm: every goal stopGoals gives, for every
//    block, truck and stop kind (a garage's way in and a rental lot's swap included), sampled from
//    its ramp room or lift gate to its nose across its kerb lane, the spare's too for a swap, and
//    every dock's street from its turn into the bay to the nose of the truck pulled past it. A
//    site's whole block, and the full width of every street along it, stand at one height.
// 6. The street profile is continuous, C1 and flat over the mouths, `at` is continuous off the
//    blocks, and it equals `face` on the pavement and each lot's base on its lot (sampled over it:
//    exactly within 5 m of the pavement, and within 5 cm further back).
//    A hill town with no lot above its block's base fails, and so does a land block whose junctions
//    are not at one height and which the height field does not answer (Ground.sloped). A level block
//    that its file marks `field` is answered by the field as well, and the mark changes no other block.
// 7. A microbench of `at` over 10^6 points in the town and around it, and over 10^6 points in the
//    sloped blocks alone, reports its time per call, the least of three runs, which fails nothing,
//    as other work on the machine changes it. Over the first 10^5 points of each, a call looks at
//    AT_MEAN blocks, streets and junctions at most by mean, and at AT_MOST in any one call, so it
//    still finds its place by its index. It makes no object of its own (the comment at the bench says
//    what counts).
//    The height field's samples are at most 1.1 MB.
// 8. Streets and junctions. Every tile a raised street is drawn in is
//    built for the hill town and for flat Millbrook. Every vertex of flat Millbrook's in a climbing
//    street's part is in the hill town's draped over the street's profile (by streetAt), or lifted
//    to the junction it reaches past the mouth from; each of its level top faces stays level over
//    the profile within 2 cm at its middle; every lamp's head, sign, marquee and plate is lifted by
//    the ground under it, or by its lot's base where it reaches over the pavement from a lot; the
//    ground within each lamp's 8 m pool lies under its head and over its head less the lamp's 10 m
//    reach (atmosphere.ts setLampReach); behind every sidewalk's and junction corner's back beside
//    a sloped block, every metre and 5 cm in, the ground drawn lies from the pavement's datum plus
//    FIELD_TOP less 2 cm up to the pavement's top, so the field closes the pavement's side. (A climbing part's triangles against level are reported; the whole city's cost
//    against its flat twin is test/chunkcost.ts's budget.)
// 9. Every path of 300 routes across the town has its height (Path.yAt) the ground under it within
//    1 mm and climbs at most the grade limit between samples; the truck's height in a Millbrook
//    journey, until it has spent 400 frames on a grade, is the ground under its rear axle within 1 cm; and over 60 s of traffic
//    on the steepest street, every car's wheels drawn are on the ground within 5 cm.
// 10. Street life. The crowd and its vignettes, stepped round
//    Millbrook's climbing streets and drawn as on flat ground and on the hill: every part drawn (a
//    person's feet included) is lifted by the ground under its own centre (Ground.at) within 1 cm,
//    over the height it has on flat ground (CURB_H on the pavement, 0.02 in the road). Each
//    vignette kind of the town that fits a climbing face is cast on one and checked so (at least
//    ten kinds); the food truck never stands on one. Each clown part is lifted by the ground under the part, and a car the clowns
//    lift or carry is pitched to the ground along it, so its underside over each clown, front and
//    back, keeps its height on flat ground within 1 cm. Counted by a counting Ground installed as the plan's, street life
//    makes at most 600 ground calls a frame.
// 11. Lots, block ground, sites and doors. Every recipe of a block
//    stands at the ground under its footprint (city.ts recipeLift), sampled 5 cm in from its
//    edges. In every tile built for check 8, the ground drawn over each lot above its block's base
//    is flat Millbrook's lifted by that base within 1 mm, and each of its building's walls below
//    2.5 m is lifted by the base. In each tile, every triangle of the field (city.ts fieldGround)
//    whose centroid lies in a block is the ground under its centroid plus FIELD_TOP within 1 mm,
//    and every point of a sloped block outside its buildings and bank houses, every 2 m, has field
//    drawn over it.
//    Over each building of a sloped block the field lies within its envelope: under the base plus
//    BURY_MAX over its footprint, and at most 3 cm under the base along its walls, since the scene
//    draws no foundation under a lot's building. Every door's base is
//    its lot's, its other fields are flat Millbrook's, and the walk from the pavement to its sill
//    lies on drawn ground: the pavement at its station is at its base, and over its lot the top
//    drawn is flat Millbrook's lifted by the base within 1 cm. A rental lot's parked trucks stand on
//    its ground. Each hill house (a bank house) stands on its foundation: the field along its walls
//    and at the grid's vertices inside it lies over its foundation's foot and at least HILL_CLEAR
//    less 1 cm under its floor.
// 12. The field, park recipes and the countryside ring. Over every chunk of the town the field
//    draws at most 1,800 triangles, none steeper than FIELD_STEEP (with a hundredth for rounding),
//    each with its face's normal. A park recipe stands on a level block. Every vertex of each
//    outskirts tile's land is drawn at the ring's height there less 0.11, so neighbouring tiles
//    share their edges, and each triangle carries its face's normal; a tile's land is at most 300
//    triangles. The ring is 0 within 25 m of the rim, of each gate's road and of each river mouth, and
//    from LAND_SEAM out, the country road's land included; its hills are 5 m high at least and
//    climb 60% at most; the countryside's trees and rocks stand on it within 2 cm.
// 13. Stops, docks and the trucks on them. Every dock's door, for
//    every truck that uses its bay, stands at the ground at its leveller's edge within 1 mm, as
//    does its sign's base. Each of the Millbrook scenarios (src/scenarios.ts, "hill" names) is
//    played through its stops with the truck placed as longday.ts placeTruck places it
//    (Truck.standOn): its root is at pathY under its rear axle within 1 cm, a tractor's trailer's
//    kingpin on the fifth wheel within 1 mm, the tandem's middle and each axle's wheels, lifted on
//    their springs, on the ground within 3 cm, and in every dwell the truck's pitch and its
//    trailer's are exactly 0. The second truck at a swap stands at the ground under it within
//    1 cm, and each truck saved on a grade and loaded back keeps its height and both pitches. The
//    dock lip and the door hole (dockfx.ts) hang at their door's height plus the platform's.
// 14. The camera's view of the ground. Every tile a climbing street
//    is drawn in, the ring's highest hill and the tiles between it and the rim are built for the
//    hill town and for flat Millbrook and mapped for the director (occlusion.ts). Mapping a hill
//    town's tile asks the ground once a cell at most, and a flat city's never. A cell the hill
//    town maps as tall is tall in flat Millbrook too, unless the ground steps within it (a kerb, a
//    bench or a slope of the height field is no wall). From 1.2 m over the foot of each climbing street, the
//    street 20 m and 40 m up it is in view, as it is in flat Millbrook, and from 1.2 m over its top
//    the street 20 m and 40 m down it, past the crest; the ring's highest hill
//    hides the rim road from the country behind it. Each truck's occluder box stands on the
//    truck's own ground.
// 15. A tractor-trailer turns right and left into and out of the steepest street, up it and down
//    it, from and onto every level street at its two ends; its trailer's wheels on both sides and
//    its tandem's middle stay on the ground within 3 cm. (Checks 9, 10 and 15 find that street
//    themselves, by its grade.)
// 16. The height field's code (ground.ts decodeField, tools/cityfiles.ts fieldText) gives back every
//    sample of a made-up field: a tilted plane with relief, level ground, long runs at 0 and steps too
//    large for one letter. Millbrook's field is 0 along its grid's edge and meets the ring within
//    1 cm across the rim.
// Args (optional): "sweep <seed> [truck]" runs only the seed sweep (below).
import { pathEnds } from "../src/housepath.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile } from "../src/cityfile.ts";
import { hitched } from "../src/styles.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { cityById } from "../src/visits.ts";
import { BURY_MAX } from "../tools/hilltown.ts";
import { easeOf, FIELD_STEEP, FIELD_TOP, FLAT, maxRise, VERT_RADIUS } from "../src/ground.ts";
import type { Ground } from "../src/ground.ts";
import { CLASS_MODELS, DOCK_R, levelBack, stopGoals, TRAILER_TRAIL } from "../src/journey.ts";
import { dockBayFor, facilityAt, RENTAL_LOTS, siteLayout } from "../src/facilities.ts";
import { truckExtents } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { cityProbes, fieldStops, HILL_GRADE, HILL_PEAK, isPlateau, lotMap, stopTable } from "../tools/hilltown.ts";
import * as THREE from "three@0.187.0";
import { cityBatches, fieldGround, HILL_CLEAR, recipeLift, TREE_SINK } from "../src/city.ts";
import { buildOutskirts, nearStreet } from "../src/outskirts.ts";
import { mulberry32 } from "../src/rng.ts";
import { decodeField, FIELD_ZERO, RING_CELL } from "../src/ground.ts";
import type { FieldGrid } from "../src/ground.ts";
import { fieldText } from "../tools/cityfiles.ts";
import { drain } from "../src/slices.ts";
import { CITY_HI, CITY_LO, gateEnd } from "../src/citylimits.ts";
import { LAND_SEAM } from "../src/country.ts";
import { Batch } from "../src/geom.ts";
import type { GroundLot } from "../tools/hillbank.ts";
import { frameApply } from "../src/placed.ts";
import { DC } from "../src/decor.ts";
import { inPoly, polyDist, sidewalkCorner, TILE } from "../src/citygraph.ts";
import type { Recipe } from "../src/contents.ts";
import { signalPoles, stopSignPosts } from "../src/signals.ts";
import { Path, planRoute } from "../src/route.ts";
import { Journey } from "../src/journey.ts";
import { readConfig } from "../src/env.ts";
import { parseVisitSpec } from "../src/visits.ts";
import { SIM_DT } from "../src/sim.ts";
import { Traffic } from "../src/traffic.ts";
import { TrafficView } from "../src/trafficview.ts";
import { BLOCK, CURB_H, LOT_TOP, RING, STREET } from "../src/grid.ts";
import type { SignAtlas } from "../src/signs.ts";
import { Crowd } from "../src/crowd.ts";
import { CrowdView } from "../src/crowdview.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";
import { FIG_STYLE } from "../src/bodies.ts";
import type { Figures } from "../src/figure.ts";
import type { VK } from "../src/vignettes.ts";
import { Clowns } from "../src/clowns.ts";
import type { LiftDraw } from "../src/traffic.ts";
import { KINGPIN_Y, Truck, TruckKit } from "../src/truck.ts";
import { FIFTH_WHEEL, KINGPIN_TO_AXLES, TRAILER } from "../src/truckspec.ts";
import { DockFx } from "../src/dockfx.ts";
import { DOCK_PLATFORM } from "../src/facilities.ts";
import { SCENARIOS } from "../src/scenarios.ts";
import type { Pose } from "../src/route.ts";
import { OcclusionMap } from "../src/occlusion.ts";
import { Director } from "../src/director.ts";
// The trucks of a journey in a hill town, frame by frame while it plays its first city and `more`
// says go on (check 13 plays each scenario through its last dwell, the sweep a whole visit), each
// placed as longday.ts placeTruck places it (Truck.standOn). The truck's root is at pathY under its
// rear axle within 1 cm, a tractor's trailer's kingpin on the fifth wheel within 1 mm and its
// tandem on the ground within 3 cm, every dwell level, the second truck on its ground within 1 cm,
// a truck saved on a grade loads back exactly, and the dock lip and door hole hang at their door.
// `each` sees every frame in town after the truck is placed. Counts go into S; it returns the stops
// reached and whether the truck was saved on a grade.
// How far a tractor's trailer's kingpin stands off its fifth wheel (m).
function kingpinOff(truck: Truck): number {
  const T = truck as any, fw = truck.spec.fifthWheel ?? 0, kp = new THREE.Vector3(0, KINGPIN_Y, 0), want = new THREE.Vector3(fw, KINGPIN_Y, 0);
  T.trailer.localToWorld(kp); truck.root.localToWorld(want);
  return kp.distanceTo(want);
}
// The trailer's tandem middle and each of its two axles' wheels on both sides, lifted on their
// springs, each given to `each` with its place, its height off the ground under it (d) and its lift.
function trailerContacts(truck: Truck, gr: Ground, each: (mid: boolean, x: number, z: number, d: number, lift: number) => void) {
  const T = truck as any, w = new THREE.Vector3();
  for (const [ax, lift] of [[-TRAILER.kingpinToAxles, 0], [TRAILER.axles[0], truck.trailerLift[0]], [TRAILER.axles[1], truck.trailerLift[1]]]) for (const z of ax === -TRAILER.kingpinToAxles ? [0] : [-TRAILER.rearZ, TRAILER.rearZ]) {
    w.set(ax, lift, z); T.trailer.localToWorld(w);
    each(ax === -TRAILER.kingpinToAxles, w.x, w.z, Math.abs(w.y - gr.at(w.x, w.z)), lift);
  }
}
type TruckStats = Record<"frames" | "worstRoot" | "axlePts" | "worstAxle" | "worstMid" | "worstPin" | "worstLift" | "onGrade" | "dwells" | "others" | "worstOther" | "saves" | "fxN", number>;
// Block b's lots (tools/hilldraft.ts lotMap's) with their bases: the pavement's height at its
// facility's door on the lot, or at the middle of its frontage where the lot has no door.
type BasedLot = GroundLot & { y: number };
function basedLots(P: CityPlan, GL: Map<number, GroundLot[]>, b: number): BasedLot[] {
  const B = P.graph.blocks[b], ds = P.fileDoors(b) ?? [];
  return (GL.get(b) ?? []).map((L) => { const d = ds.find((o) => B.sides[o.side] === L.f && o.a >= L.a0 && o.a <= L.a1); return { ...L, y: P.ground.face(L.f, d ? d.a : (L.a0 + L.a1) / 2) }; });
}
const truckStats = (): TruckStats => ({ frames: 0, worstRoot: 0, axlePts: 0, worstAxle: 0, worstMid: 0, worstPin: 0, worstLift: 0, onGrade: 0, dwells: 0, others: 0, worstOther: 0, saves: 0, fxN: 0 });
function playTrucks(name: string, j: Journey, gr: Ground, kit: TruckKit, fail: (s: string) => void, S: TruckStats, more: (stops: number, mode: string) => boolean, each?: (j: Journey, p: Pose) => void) {
  const scene = new THREE.Scene(), fx = new DockFx(scene), FX = fx as any, pose = {} as Pose, op = {} as Pose;
  const trucks = new Map<string, Truck>(), truckFor = (m: string, k = "") => { let t = trucks.get(m + k); if (!t) { t = new Truck(kit, m as TruckModel, null); scene.add(t.root); trucks.set(m + k, t); } return t; };
  let stops = 0, was = j.st.mode, savedOnGrade = false;
  for (let guard = 0; guard < 4000 / SIM_DT && more(stops, j.st.mode) && j.st.city === 0; guard++) {
    j.step();
    const st = j.st, m = st.mode;
    if (m === "dwell" && was !== "dwell" && st.stops[0]?.kind !== "depart") stops++;
    was = m;
    if (m === "country" || m === "inbound") continue;
    const truck = truckFor(st.truck), p = j.renderPose(pose), T = truck as any;
    truck.follow(p.x, p.z, p.h, p.k, 0);
    const ty = j.trailerYaw();
    truck.trailerYaw = ty ?? (m === "drive" || m === "dwell" ? j.renderHitchYaw() : 0);
    const lift = j.truckLift(truck.wheelbase);
    truck.standOn(lift.y, lift.grade, gr);
    if (T.trailer) truck.poseTrailer();
    truck.root.updateMatrixWorld(true);
    S.frames++;
    // (pathY under the rear axle, where the truck is drawn between steps.)
    const want = j.pathY(st.s - (1 - j.alpha) * j.lastStep), e = Math.abs(truck.root.position.y - want);
    S.worstRoot = Math.max(S.worstRoot, e);
    if (e > 0.01) { fail(`${name} at ${st.simTime.toFixed(1)} s (${m}): the truck at ${truck.root.position.y.toFixed(3)}, pathY ${want.toFixed(3)}`); break; }
    if (lift.grade !== 0) S.onGrade++;
    // (The kingpin's plate on the fifth wheel within 1 mm. The tandem's middle and each axle's
    // wheels, lifted on their springs, within 3 cm: pitching carries the middle along the street
    // from where standOn reads its ground, and an axle does not tip across where a junction's
    // ease twists the street under it.)
    if (T.trailer) {
      const pin = kingpinOff(truck);
      S.worstPin = Math.max(S.worstPin, pin);
      if (!(pin <= 1e-3)) { fail(`${name} at ${st.simTime.toFixed(1)} s (${m}): the kingpin ${(pin * 1000).toFixed(1)} mm off the fifth wheel`); break; }
      trailerContacts(truck, gr, (mid, x, z, d, lift) => {
        if (mid) S.worstMid = Math.max(S.worstMid, d); else { S.axlePts++; S.worstAxle = Math.max(S.worstAxle, d); S.worstLift = Math.max(S.worstLift, Math.abs(lift)); }
        if (d > 0.03) { fail(`${name} at ${st.simTime.toFixed(1)} s (${m}): ${mid ? "the trailer's tandem middle" : "a trailer axle"} at (${x.toFixed(1)}, ${z.toFixed(1)}) is ${(d * 100).toFixed(1)} cm off the ground`); guard = Infinity; }
      });
    }
    if (m === "dwell") {
      S.dwells++;
      if (truck.root.rotation.z !== 0 || truck.trailerPitch !== 0 || truck.trailerRoll !== 0 || truck.trailerLift[0] !== 0 || truck.trailerLift[1] !== 0) { fail(`${name} at ${st.simTime.toFixed(1)} s: in a dwell, pitched ${truck.root.rotation.z}, its trailer ${truck.trailerPitch}, rolled ${truck.trailerRoll}, its axles lifted ${truck.trailerLift}`); break; }
      const oy = j.otherPose(op), om = st.spare ?? st.parked?.model;
      if (oy !== null && om) {
        const o = truckFor(om, "2");
        o.follow(op.x, op.z, op.h, 0, 0); o.standOn(oy, 0, null);
        const g = gr.at(op.x, op.z), d = Math.abs(o.root.position.y - g);
        S.others++; S.worstOther = Math.max(S.worstOther, d);
        if (d > 0.01) { fail(`${name} at ${st.simTime.toFixed(1)} s: the ${om} beside the truck at ${o.root.position.y.toFixed(3)}, ground ${g.toFixed(3)}`); break; }
      }
    }
    // (Saved on a grade, scrambled and loaded back: as a scrub puts the truck back.)
    if (lift.grade !== 0 && !savedOnGrade && (T.trailer ? truck.trailerPitch !== 0 : true)) {
      savedOnGrade = true; S.saves++;
      const sv = truck.save(), y0 = truck.root.position.y, r0 = truck.root.rotation.z, t0p = truck.trailerPitch, l0 = truck.trailerLift[0], l1 = truck.trailerLift[1], r0t = truck.trailerRoll;
      truck.standOn(y0 + 3, 0.2, null); truck.load(sv);
      if (truck.root.position.y !== y0 || truck.root.rotation.z !== r0 || truck.trailerPitch !== t0p || truck.trailerLift[0] !== l0 || truck.trailerLift[1] !== l1 || truck.trailerRoll !== r0t || (T.trailer && T.trailer.rotation.z !== t0p)) fail(`${name} at ${st.simTime.toFixed(1)} s: the truck loaded back at ${truck.root.position.y}, pitched ${truck.root.rotation.z}, its trailer ${truck.trailerPitch}; saved at ${y0}, ${r0}, ${t0p}`);
    }
    each?.(j, p);
    fx.update(j);
    const dk = (m === "reverse" || m === "dwell") ? j.dock : null;
    if (dk?.geom.door && FX.lip.visible) {
      S.fxN++;
      if (!(Math.abs(FX.lip.position.y - (dk.geom.door.y + DOCK_PLATFORM - 0.02)) <= 1e-6)) fail(`${name} at ${st.simTime.toFixed(1)} s: the dock lip at ${FX.lip.position.y}, its door at ${dk.geom.door.y}`);
      if (FX.hole.visible && !(Math.abs(FX.hole.position.y - FX.hole.scale.y / 2 - (dk.geom.door.y + DOCK_PLATFORM)) <= 1e-6)) fail(`${name} at ${st.simTime.toFixed(1)} s: the door hole's foot at ${FX.hole.position.y - FX.hole.scale.y / 2}, its door at ${dk.geom.door.y}`);
    }
  }
  return { stops, savedOnGrade };
}
// The seed sweep, `sweep <seed> [truck]`: one whole Millbrook visit of
// that journey seed, in `truck` if one is given, from the gate in to the road out. The trucks are
// checked on every frame as check 13 checks them, and the town's traffic round the truck is drawn
// on every tenth frame with each car's wheels on the ground within 5 cm. A visit that never
// leaves the town fails. Nothing else runs.
if ((globalThis as any).process.argv[2] === "sweep") {
  const proc = (globalThis as any).process, seed = Number(proc.argv[3]), model = proc.argv[4], fails: string[] = [];
  const fail = (s: string) => { if (fails.length < 40) fails.push(s); };
  const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { 0: parseVisitSpec(`city=brick-millbrook${model ? `,truck=${model}` : ""}`) } });
  const P = j.plan, gr = P.ground, S = truckStats(), t0 = Date.now();
  const T = new Traffic(), V = new TrafficView(new THREE.Scene(), new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial(), null), m4 = new THREE.Matrix4(), w = new THREE.Vector3();
  const kinds: Record<string, number> = {};
  let frame = 0, wheels = 0, worstWheel = 0, was = j.st.mode;
  const r = playTrucks(`seed ${seed}`, j, gr, new TruckKit(), fail, S, () => true, (j, p) => {
    if (j.st.mode === "dwell" && was !== "dwell" && j.st.stops[0]) kinds[j.st.stops[0].kind] = (kinds[j.st.stops[0].kind] ?? 0) + 1;
    was = j.st.mode;
    T.step(P, j.st.simTime, [], p, [], 0, []);
    if (frame++ % 10) return;
    V.draw(T, 1, null, gr);
    for (const vk of (V as any).kinds as { spec: { len: number; width: number }; mesh: THREE.InstancedMesh | null }[]) {
      if (!vk.mesh) continue;
      for (let k = 0; k < vk.mesh.count; k++) {
        vk.mesh.getMatrixAt(k, m4);
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          w.set(a * 0.31 * vk.spec.len, 0, b * 0.4 * vk.spec.width).applyMatrix4(m4);
          const e = Math.abs(w.y - gr.at(w.x, w.z));
          wheels++; worstWheel = Math.max(worstWheel, e);
          if (e > 0.05) fail(`seed ${seed} at ${j.st.simTime.toFixed(1)} s: a car's wheel at (${w.x.toFixed(1)}, ${w.z.toFixed(1)}) is ${e.toFixed(3)} m off the ground`);
        }
      }
    }
  });
  if (j.st.city === 0) fail(`seed ${seed}: still in Millbrook after ${j.st.simTime.toFixed(0)} s`);
  if (!r.stops) fail(`seed ${seed}: no stop made`);
  console.log(`sweep seed ${seed}${model ? ` (${model})` : ""}: ${(j.st.simTime / 60).toFixed(1)} min in Millbrook, ${r.stops} stops ${JSON.stringify(kinds)}, checked in ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
  console.log(`  ${S.frames} frames, the truck within ${(S.worstRoot * 1000).toFixed(2)} mm of pathY, ${S.onGrade} on a grade, ${S.dwells} dwell frames level; ${S.axlePts} trailer axle points within ${(S.worstAxle * 1000).toFixed(2)} mm, the kingpin within ${(S.worstPin * 1000).toFixed(3)} mm; ${S.others} frames of a second truck within ${(S.worstOther * 1000).toFixed(2)} mm; ${S.saves} saves on a grade; ${S.fxN} frames of the dock lip; ${wheels} traffic wheels within ${(worstWheel * 100).toFixed(2)} cm.`);
  if (fails.length) { console.error(`FAIL (${fails.length}):\n${fails.join("\n")}`); proc.exit(1); }
  console.log("PASS");
  proc.exit(0);
}
{
  const hlProc = (globalThis as any).process, fails: string[] = [];
  const fail = (s: string) => { if (fails.length < 200) fails.push(s); };
  const ID = "brick-millbrook", H = { gmax: HILL_GRADE };
  const t0 = Date.now();

  // 1. Flat cities.
  for (const head of catalogue()) {
    const F = fileOf(head), P = new CityPlan(F.key, cityStyleOf(F));
    if (F.format === 1 && P.ground !== FLAT) fail(`${F.id}: format 1 but not FLAT`);
    if (F.format === 2 && P.ground.flat) fail(`${F.id}: format 2 but flat`);
  }

  // 16. The height field's code, on a made-up field of 150 by 150 cells.
  const codec = (() => {
    const n = 150, W = n + 1, h = new Uint16Array(W * W), rnd = mulberry32(16);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const y = j < 40 ? 0 : i < 50 ? 7 : 0.16 * (i - 50) * 2 + 0.6 * Math.sin(i / 7) * Math.cos(j / 5) + (rnd() < 0.01 ? 30 * rnd() - 9 : 0);
      h[j * W + i] = Math.round(y * 100) + FIELD_ZERO;
    }
    const g: FieldGrid = { x0: -10, z0: 4, cell: 2, n, h }, text = fieldText(g), back = drain(decodeField({ x0: g.x0, z0: g.z0, cell: g.cell, n, h: text }));
    let wrong = 0;
    for (let k = 0; k < h.length; k++) if (back.h[k] !== h[k]) wrong++;
    if (wrong || back.n !== n || back.x0 !== g.x0 || back.z0 !== g.z0) fail(`16. the height field's code gives back ${wrong} of ${h.length} samples wrong`);
    return `16. The height field's code gives back all ${h.length} samples of a made-up field from ${text.length} letters.`;
  })();

  // 2 and 3 on Millbrook's file.
  const F = fileOf(cityById(ID)!), P = new CityPlan(F.key, cityStyleOf(F)), G = P.graph, gr = P.ground, car = hitched(P.style);
  if (F.format !== 2 || gr.flat) fail(`${ID}: not a hill town`);
  // 16 (the rest). Millbrook's field is 0 along its grid's edge, and meets the ring within 1 cm
  // across the rim: every 2 m along the town's outer edge, 1 m out, where the ring is drawn.
  let edge16 = 0, rim16 = 0, worstRim16 = 0;
  {
    const K = gr.grid;
    if (!K) fail("16. Millbrook has no height field");
    else {
      const W = K.n + 1;
      for (let k = 0; k < W; k++) for (const q of [k, (W - 1) * W + k, k * W, k * W + W - 1]) { edge16++; if (K.h[q] !== FIELD_ZERO) { fail(`16. the field's edge sample ${q} is ${(K.h[q] - FIELD_ZERO) / 100}, not 0`); break; } }
      const O = G.outer ?? [];
      for (let e = 0; e < O.length; e++) {
        const [ax, az] = O[e], [bx, bz] = O[(e + 1) % O.length], len = Math.hypot(bx - ax, bz - az);
        for (let t = 1; t < len - 1; t += 2) {
          const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len, nx = (bz - az) / len, nz = -(bx - ax) / len;
          for (const s of [1, -1]) {
            const px = x + s * nx, pz = z + s * nz;
            if (inPoly(O, px, pz) || G.blockAt(px, pz)) continue;
            rim16++;
            const d = Math.abs(gr.field(px, pz) - gr.ring(px, pz));
            worstRim16 = Math.max(worstRim16, d);
            if (d > 0.01) fail(`16. at (${px.toFixed(1)}, ${pz.toFixed(1)}) past the rim the field is ${gr.field(px, pz).toFixed(3)}, the ring ${gr.ring(px, pz).toFixed(3)}`);
          }
        }
      }
    }
  }
  const pinned = new Set<number>(), ends = (f: number) => [G.streets[f >> 1].n0, G.streets[f >> 1].n1];
  for (let f = 0; f < G.streets.length * 2; f++) if (G.faceBlock[f] < 0) ends(f).forEach((n) => pinned.add(n));
  for (const st of G.streets) if (st.gate >= 0 || !st.inCity) { pinned.add(st.n0); pinned.add(st.n1); }
  for (const n of G.nodes) {
    const y = gr.node(n.id);
    if (y !== n.y) fail(`node ${n.id}: ground ${y}, graph ${n.y}`);
    if (y < 0 || y > HILL_PEAK || !Number.isInteger(y)) fail(`node ${n.id}: height ${y}`);
    if (pinned.has(n.id) && y !== 0) fail(`node ${n.id}: on the rim or a gate, at ${y}`);
  }
  let steepest = 0;
  const profiles = () => {
    for (const st of G.streets) {
      const i = st.id, m0 = G.faceA0(i * 2), m1 = G.faceEndMouth(i * 2), E = Math.max(0, st.len - m0 - m1);
      const y0 = gr.node(st.n0), y1 = gr.node(st.n1), { c } = easeOf(E, y1 - y0);
      if (Math.abs(y1 - y0) > maxRise(E, H.gmax) + 1e-9) fail(`street ${i}: rises ${Math.abs(y1 - y0)} m over ${(E - c).toFixed(1)} m`);
      if (st.ring && y0 !== y1) fail(`roundabout street ${i}: not level`);
      // (Continuous and C1 at a 1 cm step, flat over the mouths, and grade the slope of street().)
      const ds = 0.01, curv = y0 === y1 ? 0 : Math.abs(y1 - y0) / (E - c) / c;
      if (curv > 1 / VERT_RADIUS + 1e-9) fail(`street ${i}: its vertical curve's radius is ${(1 / curv).toFixed(1)} m`);
      let py = gr.street(i, 0), pg = gr.grade(i, 0);
      for (let s = ds; s <= st.len; s += ds) {
        const y = gr.street(i, s), g = gr.grade(i, s);
        steepest = Math.max(steepest, Math.abs(g));
        if (Math.abs(y - py) > H.gmax * ds + 1e-9) { fail(`street ${i}: profile jumps at ${s.toFixed(2)}`); break; }
        if (Math.abs(g - pg) > curv * ds + 1e-9) { fail(`street ${i}: grade jumps at ${s.toFixed(2)}`); break; }
        if (s > 0.02 && s < st.len - 0.02 && Math.abs((gr.street(i, s + 0.005) - gr.street(i, s - 0.005)) / 0.01 - g) > 1e-3) { fail(`street ${i}: grade is not the slope at ${s.toFixed(2)}`); break; }
        if ((s <= m0 && y !== y0) || (s >= st.len - m1 && y !== y1)) { fail(`street ${i}: not flat over a mouth at ${s.toFixed(2)}`); break; }
        py = y; pg = g;
      }
    }
  };
  profiles();
  if (steepest > H.gmax + 1e-9) fail(`steepest grade ${steepest}`);
  for (const B of G.blocks) {
    if (!B.inCity) continue;
    const L = siteLayout(P, B.kx, B.kz);
    if (L.kind !== "kerb" && L.kind !== "interchange" && !isPlateau(G, B, (n) => gr.node(n))) fail(`block ${B.kx},${B.kz} (${L.kind}): not a plateau`);
  }
  // The town's climbing streets, steepest first by their straight grade (easeOf), and the middle of
  // the steepest: checks 9, 10 and 15 work there.
  const climbs = G.streets.filter((st) => st.inCity && gr.node(st.n0) !== gr.node(st.n1)).map((st) => ({ street: st.id, g: Math.abs(easeOf(Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), gr.node(st.n1) - gr.node(st.n0)).g) })).sort((p, q) => q.g - p.g);
  const steep = climbs[0].street, steepMid = G.streetPt(steep, G.streets[steep].len / 2, 0);

  // 4. The stops of flat Millbrook.
  const flatF: CityFile = { ...F, format: 1, nodes: F.nodes.map(({ y: _y, ...n }) => n) };
  const flatP = new CityPlan(F.key, cityStyleOf(F), F.key, flatF);
  if (flatP.ground !== FLAT) fail("flat Millbrook is not FLAT");
  const flat = stopTable(flatP, cityProbes, FLAT), hill = stopTable(P, cityProbes, gr);
  if (hill.keys.join(" ") !== flat.keys.join(" ")) fail(`deliverable blocks: ${hill.keys.length}, flat ${flat.keys.length}`);
  if (hill.tractor.join(" ") !== flat.tractor.join(" ")) fail(`tractor-trailer blocks: ${hill.tractor.length}, flat ${flat.tractor.length}`);
  for (const [k, v] of flat.goals) if (hill.goals.get(k)?.cls !== v.cls) fail(`${k}: class ${hill.goals.get(k)?.cls ?? "none"}, flat ${v.cls ?? "none"}`);
  // (On the hill itself: a tractor-trailer's level kerb stop on each terrace, the sites kept, and
  // box trucks at front doors.)
  const tractorAt = new Set<number>();
  for (const k of hill.tractor) for (const f of hill.goals.get(`${k} kerb tractor`)?.faces ?? []) if (gr.levelFace(f)) tractorAt.add(gr.face(f, G.faceLen(f) / 2));
  for (const y of [7, 14, 22, 30]) if (!tractorAt.has(y)) fail(`no tractor-trailer kerb stop at ${y} m`);
  for (const B of G.blocks) {
    const L = siteLayout(P, B.kx, B.kz), k = `${B.kx},${B.kz}`;
    if (!B.inCity || L.kind === "kerb" || L.kind === "interchange") continue;
    if (!hill.keys.includes(k)) fail(`site ${k} (${L.kind}): not deliverable`);
    else if ((L.kind === "dock" || RENTAL_LOTS.includes(facilityAt(P, B.kx, B.kz))) && !hill.tractor.includes(k)) fail(`site ${k} (${L.kind}): no tractor-trailer serves it`);
  }
  // (The share of blocks with a front door to stop at is the town's drafting, the same as flat
  // Millbrook's by the class comparison above; it is reported.)
  const doored = hill.keys.filter((k) => hill.goals.get(`${k} kerb box26`)?.cls === "doored").length;

  // 5. Footprints.
  const models: TruckModel[] = [...CLASS_MODELS, "tractor"];
  let footprints = 0, worst = 0, docks = 0, fixed = 0;
  const KERB_LANE = [-0.4, -1.6, -2.8];
  const sample = (f: number, b0: number, b1: number, what: string, lane = KERB_LANE) => {
    let lo = Infinity, hi = -Infinity;
    for (let a = b0; a <= b1 + 1e-9; a += 0.25) for (const n of lane) {
      const p = G.facePt(f, Math.min(a, b1), -G.streets[f >> 1].kerb + n), y = gr.at(p.x, p.z);
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    footprints++; worst = Math.max(worst, hi - lo);
    if (hi - lo > 1e-3) fail(`${what}: footprint on face ${f} from ${b0.toFixed(1)} to ${b1.toFixed(1)} spans ${(hi - lo).toFixed(3)} m`);
  };
  for (const k of hill.keys) {
    const [kx, kz] = k.split(",").map(Number), L = siteLayout(P, kx, kz);
    for (const m of models) {
      const kinds = L.kind === "stand" ? ["kerb", "yard"] as const : ["kerb"] as const;
      for (const kind of kinds) {
        const r = stopGoals(P, cityProbes, kx, kz, kind, m, m, gr);
        if (r.cls === "fixed") fixed++;
        for (const g of [...r.goals, ...(r.wider ?? [])]) sample(g.d, g.after - levelBack(m, car), g.after + truckExtents(m, car).front, `${k} ${kind} ${m}`);
      }
      if (RENTAL_LOTS.includes(facilityAt(P, kx, kz))) for (const n of models) {
        const r = stopGoals(P, cityProbes, kx, kz, "swap", m, n, gr);
        if (r.cls === "fixed") fixed++;
        for (const g of r.goals) sample(g.d, g.after - (truckExtents(m, car).front + 2.5 - truckExtents(n).rear + levelBack(m, car)), g.after + truckExtents(n, car).front, `${k} swap ${m} ${n}`);
      }
      // (A dock's street as journey.ts makeDockPlan lays it out: from where the truck turns into the
      // bay, both lanes, to its nose pulled past the bay ready to reverse in.)
      if (L.kind === "dock" && DOCK_R[m]) {
        const pa = dockBayFor(L, m) + P.siteDelta(kx, kz), R = DOCK_R[m], st = G.streets[P.face(kx, kz, L.side) >> 1];
        const lanes = Array.from({ length: Math.floor(2 * (st.half - st.kerb) / 1.2) + 1 }, (_, i) => -st.kerb - 0.2 - 1.2 * i);
        docks++;
        sample(P.face(kx, kz, L.side), pa - R, pa + R + (m === "tractor" ? 1.5 + TRAILER_TRAIL : 3) + truckExtents(m, car).front, `${k} dock ${m}`, lanes);
      }
    }
  }
  // (A site's block, every 2 m over it, and every street along it, its whole length and width
  // pavements included, every 0.5 m by 1 m: one height.)
  let sites = 0;
  for (const B of G.blocks) {
    if (!B.inCity || B.water) continue;
    const L = siteLayout(P, B.kx, B.kz);
    if (L.kind === "kerb" || L.kind === "interchange") continue;
    sites++;
    const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), ys = new Set<number>();
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 2) if (G.blockAt(x, z) === B) ys.add(gr.at(x, z));
    for (const f of B.faces) {
      const st = G.streets[f >> 1];
      for (let a = 0; a <= st.len; a += 0.5) for (let n = -0.2; n >= -2 * st.half + 0.2; n -= 1) { const p = G.facePt(f, a, n); ys.add(gr.at(p.x, p.z)); }
    }
    if (ys.size > 1) fail(`site block ${B.kx},${B.kz} (${L.kind}): ground at ${[...ys]}`);
  }

  // 6. Pavement, lots and pads, and continuity off the blocks.
  for (const st of G.streets) for (const f of [st.id * 2, st.id * 2 + 1]) {
    for (let a = 0; a <= st.len; a += 0.5) {
      const p = G.facePt(f, a, -st.kerb / 2), y = gr.at(p.x, p.z);
      if (G.blockAt(p.x, p.z) || !G.hasFrontage(f) || a < G.faceA0(f) || a > G.faceA1(f)) continue;
      if (Math.abs(y - gr.face(f, a)) > 1e-9) { fail(`face ${f}: pavement at ${a} is ${y}, face ${gr.face(f, a)}`); break; }
    }
  }
  // (No two lots of a face overlap. Each lot is sampled on a grid 10 cm in from its edges, where
  // neighbouring lots abut and where a raised lot's closed end may run a few cm over another lot's
  // edge that lies almost along the face (ground.ts closeEnds), and its base lies between the
  // pavement's heights at its ends.)
  let lots = 0, lotPts = 0, terraced = 0;
  const GL = lotMap(P), based = (b: number) => basedLots(P, GL, b);
  // (Each sloped block's lot buildings, as world corners in their footprint's order, with the
  // recipe and its base. The field under a building lies within its envelope, not at its base:
  // check 11.)
  type Foot = { r: Recipe; q: [number, number][]; base: number };
  const feet = new Map<number, Foot[]>();
  // (And its hill houses' footprints: the field is not drawn inside their foundations, check 11.)
  const houses = new Map<number, [number, number][][]>();
  for (const B of G.blocks) {
    if (!gr.sloped(B.id)) continue;
    const fs: Foot[] = [];
    for (const r of P.contents?.blocks.get(B.id) ?? []) {
      const rect = r.rect as number[] | undefined;
      if (r.k !== "lotBuilding" || typeof r.side !== "number" || r.side < 0 || !rect || !r.at) continue;
      const fr = { ox: r.at[0], oz: r.at[1], rot: r.at[2] };
      fs.push({ r, base: recipeLift(P, B, r), q: [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]].map(([x, z]) => frameApply(fr, x, z) as [number, number]) });
    }
    feet.set(B.id, fs);
    houses.set(B.id, (P.contents?.blocks.get(B.id) ?? []).filter((r) => r.k === "hillHouse" && r.rect && r.at).map((r) => {
      const rect = r.rect as number[], fr = { ox: r.at![0], oz: r.at![1], rot: r.at![2] };
      return [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]].map(([x, z]) => frameApply(fr, x, z) as [number, number]);
    }));
  }
  // (Whether (x, z) lies in a sloped block's building, or within 5 cm of one.)
  const underBuilding = (b: number, x: number, z: number) => (feet.get(b) ?? []).some((f) => inPoly(f.q, x, z) || polyDist(f.q, x, z) < 0.05);
  for (const B of G.blocks) {
    const ls = GL.get(B.id) ?? [], bs = based(B.id);
    for (let i = 0; i < ls.length; i++) for (let j = 0; j < i; j++) if (ls[i].f === ls[j].f && Math.min(ls[i].a1, ls[j].a1) - Math.max(ls[i].a0, ls[j].a0) > 0.02) fail(`block ${B.kx},${B.kz}: lots ${j} and ${i} overlap`);
    ls.forEach((L, i) => {
      const y = bs[i].y, e0 = gr.face(L.f, L.a0), e1 = gr.face(L.f, L.a1);
      lots++; if (y > gr.blockBase(B.id)) terraced++;
      if (y < Math.min(e0, e1) - 1e-9 || y > Math.max(e0, e1) + 1e-9) fail(`block ${B.kx},${B.kz} lot ${i}: base ${y} outside its pavement's ${e0} to ${e1}`);
      for (let u = 0; u <= 4; u++) for (let v = 0; v <= 3; v++) {
        const n = 0.1 + (L.d - 0.2) * v / 3, p = G.facePt(L.f, L.a0 + 0.1 + (L.a1 - L.a0 - 0.2) * u / 4, n);
        if (G.blockAt(p.x, p.z) !== B || underBuilding(B.id, p.x, p.z)) continue;
        lotPts++;
        // (The field was baked round the drafted buildings and ran free under them. A history's buildings are shallower, so that ground may lie open behind them.)
        if (Math.abs(gr.at(p.x, p.z) - y) > (n < 5 ? 0 : 0.05)) { fail(`block ${B.kx},${B.kz} lot ${i}: ground ${gr.at(p.x, p.z)} at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}), base ${y}`); return; }
      }
    });
  }
  if (!lots || !terraced) fail(`${lots} lots, ${terraced} above their block's base: a hill town's raised lots go untested`);
  // (Every land block whose junctions are not at one height is answered by the height field.)
  let slopedN = 0;
  for (const B of G.blocks) {
    if (!B.inCity || B.water) continue;
    const hs = B.faces.flatMap((f) => [gr.node(G.streets[f >> 1].n0), gr.node(G.streets[f >> 1].n1)]);
    if (Math.max(...hs) !== Math.min(...hs) && !gr.sloped(B.id)) fail(`block ${B.kx},${B.kz}: sloping, and the height field does not answer it`);
    if (gr.sloped(B.id)) slopedN++;
  }
  // (A level block marked `field` in the file is answered by the height field too, and one that is not stays level.)
  {
    const L = F.blocks.map((b) => G.blockAt(b.at[0], b.at[1])!), levelAt = (B: typeof L[number]) => B.inCity && !B.water && !gr.sloped(B.id), i = L.findIndex(levelAt);
    const M = new CityPlan(F.key, cityStyleOf(F), F.key, { ...F, blocks: F.blocks.map((b, k) => (k === i ? { ...b, field: true as const } : b)) }).ground;
    if (i < 0 || !M.sloped(L[i].id) || M.blockBase(L[i].id) !== gr.blockBase(L[i].id)) fail("a level block marked `field` is not answered by the height field, or its base moves");
    for (const B of L) if (B.id !== L[i].id && M.sloped(B.id) !== gr.sloped(B.id)) fail(`block ${B.kx},${B.kz}: another block's mark changes it`);
  }
  let rnd = 12345;
  const next = () => { rnd = (rnd * 1103515245 + 12345) >>> 0; return rnd / 4294967296; };
  const { x0, z0, x1, z1 } = G.bounds;
  let pairs = 0, jump = 0;
  for (let k = 0; k < 400000; k++) {
    const x = x0 + (x1 - x0) * next(), z = z0 + (z1 - z0) * next(), h = next() * 2 * Math.PI, d = 0.05, xb = x + Math.cos(h) * d, zb = z + Math.sin(h) * d;
    if (G.blockAt(x, z) || G.blockAt(xb, zb) || gr.ring(x, z) !== 0 || gr.ring(xb, zb) !== 0) continue;   // (the ring's hills: check 12)
    pairs++;
    const dy = Math.abs(gr.at(x, z) - gr.at(xb, zb));
    jump = Math.max(jump, dy);
    if (dy > H.gmax * d + 1e-9) fail(`ground steps ${dy.toFixed(3)} m between (${x.toFixed(2)}, ${z.toFixed(2)}) and (${xb.toFixed(2)}, ${zb.toFixed(2)})`);
  }

  // 8. Streets and junctions, tile by tile.
  const extra: string[] = [];
  {
    const UV = (() => ({ u0: 0, v0: 0, u1: 1, v1: 1 })) as unknown as (t: string, st: unknown) => ReturnType<SignAtlas["uv"]>;
    P.climate = flatP.climate = { season: "autumn", weather: "clear", snowCover: false };
    const raised = (st: { n0: number; n1: number }) => gr.node(st.n0) !== 0 || gr.node(st.n1) !== 0;
    const climbs = (sid: number) => gr.node(G.streets[sid].n0) !== gr.node(G.streets[sid].n1);
    type Built = { b: Float32Array[]; lamps: number[]; quads: number[][]; stalls: { x: number; z: number; y?: number }[] };
    const build = (plan: CityPlan, cx: number, cz: number): Built => {
      const r = cityBatches(plan, cx, cz, UV);
      const out = { b: [r.ground, r.solid, r.lamps].map((x) => x.view().pos.slice()), lamps: DC.lampSites.slice(), quads: [...DC.quads, ...DC.mquads, ...(DC.plates?.quads ?? [])].map((q) => [q.x, q.y, q.z]), stalls: r.stalls };
      DC.plates?.discard();
      return out;
    };
    // (Each signal pole's and stop sign post's foot and its ground: what stands on it is lifted by that.)
    const poles: number[][] = [];
    for (const N of G.nodes) { for (const p of signalPoles(G, N)) poles.push([p.px, p.pz, gr.at(p.px, p.pz)]); for (const [x, z] of stopSignPosts(G, N).values()) poles.push([x, z, gr.at(x, z)]); }
    const onPole = (x: number, z: number, dy: number) => poles.some(([px, pz, y]) => Math.hypot(px - x, pz - z) < 14 && Math.abs(dy - y) <= 0.01);
    let poolLow = Infinity, poolHigh = Infinity, tiles = 0, vMatched = 0, vNode = 0, vLot = 0, vBuried = 0, faces = 0, lampN = 0, quadN = 0, worstChord = 0, worstRatio = 0, worstPart = "";
    let padPts = 0, backPts = 0, worstBack = 0, worstBackAt = "", buildings = 0, wallLow = 0, wallVs = 0, doorN = 0, doorLot = 0, walkPts = 0, worstWalk = 0, stallN = 0;
    // (Every lot with its base, by the tile its front's middle is in: what stands on a lot, or reaches
    // over its pavement from it, is lifted by its base.)
    const allLots: BasedLot[] = [], lotTiles = new Map<string, number[]>();
    for (const B of G.blocks) for (const L of based(B.id)) {
      const p = G.facePt(L.f, (L.a0 + L.a1) / 2, 0), k = `${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`;
      let a = lotTiles.get(k); if (!a) lotTiles.set(k, a = []); a.push(allLots.length); allLots.push(L);
    }
    const liftsNear = (x: number, z: number): number[] => {
      const out = [gr.at(x, z)], B = G.blockAt(x, z), tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
      if (B) out.push(gr.blockBase(B.id));
      for (let i = tx - 1; i <= tx + 1; i++) for (let j = tz - 1; j <= tz + 1; j++) for (const k of lotTiles.get(`${i},${j}`) ?? []) {
        const L = allLots[k], [a, n] = G.toFace(L.f, x, z);
        if (a >= L.a0 - 0.5 && a <= L.a1 + 0.5 && n >= -4 && n <= L.d + 0.5) out.push(L.y);
      }
      return out;
    };
    // (A batch's faces turned up, each by the 1 m cells its plan covers. The cells reach 1 cm past
    // it, so a face that lies on a cell's edge is found from either side.)
    const cells = (b: Float32Array, ox: number, oz: number, minUp = 0.98) => {
      const m = new Map<string, number[]>();
      for (let o = 0; o < b.length; o += 9) {
        const ux = b[o + 3] - b[o], uy = b[o + 4] - b[o + 1], uz = b[o + 5] - b[o + 2], vx = b[o + 6] - b[o], vy = b[o + 7] - b[o + 1], vz = b[o + 8] - b[o + 2];
        const ny = uz * vx - ux * vz, nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
        if (nl < 1e-9 || ny / nl < minUp) continue;
        const xs = [b[o], b[o + 3], b[o + 6]].map((v) => v + ox), zs = [b[o + 2], b[o + 5], b[o + 8]].map((v) => v + oz);
        for (let i = Math.floor(Math.min(...xs) - 0.01); i <= Math.floor(Math.max(...xs) + 0.01); i++) for (let j = Math.floor(Math.min(...zs) - 0.01); j <= Math.floor(Math.max(...zs) + 0.01); j++) {
          const k = `${i},${j}`; let a = m.get(k); if (!a) m.set(k, a = []); a.push(o);
        }
      }
      return m;
    };
    // (The highest face turned up over (x, z) at or under `below`, among batches bs, or -Infinity.)
    const topAt = (bs: [Float32Array, Map<string, number[]>][], ox: number, oz: number, x: number, z: number, below: number) => {
      let best = -Infinity;
      for (const [b, m] of bs) for (const o of m.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) {
        const ax = b[o] + ox, az = b[o + 2] + oz, bx = b[o + 3] + ox, bz = b[o + 5] + oz, cx = b[o + 6] + ox, cz = b[o + 8] + oz;
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-12) continue;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const y = l1 * b[o + 1] + l2 * b[o + 4] + l3 * b[o + 7];
        if (y <= below && y > best) best = y;
      }
      return best;
    };
    const partTris = new Map<number, [number, number]>();
    const { x0: bx0, z0: bz0, x1: bx1, z1: bz1 } = G.bounds;
    for (let cx = Math.floor(bx0 / TILE); cx <= Math.floor(bx1 / TILE); cx++) for (let cz = Math.floor(bz0 / TILE); cz <= Math.floor(bz1 / TILE); cz++) {
      const T = G.tile(cx, cz);
      if (!T.streets.some((i) => raised(G.streets[i])) && !T.nodes.some((n) => gr.node(n) !== 0) && !T.blocks.some((b) => gr.blockBase(b) > 0 || based(b).some((L) => L.y > 0))) continue;
      tiles++;
      const ox = cx * TILE, oz = cz * TILE, H = build(P, cx, cz), L = build(flatP, cx, cz);
      // (a) Lamps' heads, signs, marquees and plates: each lifted by the ground under it, or by the
      // base of the lot or block it belongs to where it reaches over the pavement.
      const liftedBy = (x: number, z: number, d: number) => liftsNear(x, z).some((v) => Math.abs(d - v) <= 0.01);
      if (H.lamps.length !== L.lamps.length) fail(`tile ${cx},${cz}: ${H.lamps.length / 3} lamp sites, flat ${L.lamps.length / 3}`);
      else for (let i = 0; i < H.lamps.length; i += 3) {
        const x = H.lamps[i] + ox, z = H.lamps[i + 2] + oz, d = H.lamps[i + 1] - L.lamps[i + 1];
        lampN++;
        if (!liftedBy(x, z, d)) fail(`tile ${cx},${cz}: lamp head at (${x.toFixed(1)}, ${z.toFixed(1)}) lifted ${d.toFixed(3)} m, its ground ${gr.at(x, z).toFixed(3)}`);
        // (Its pool, LM_POOL 8 m round it, lights the ground from its head down LAMP_REACH 10 m
        // (atmosphere.ts setLampReach): all of it lies in that band.)
        const head = H.lamps[i + 1];
        for (let r = 2; r <= 8; r += 2) for (let q = 0; q < 8; q++) {
          const y = gr.at(x + r * Math.cos(q * Math.PI / 4), z + r * Math.sin(q * Math.PI / 4));
          poolLow = Math.min(poolLow, y - (head - 10)); poolHigh = Math.min(poolHigh, head - y);
        }
      }
      if (H.quads.length !== L.quads.length) fail(`tile ${cx},${cz}: ${H.quads.length} quads, flat ${L.quads.length}`);
      else H.quads.forEach((q, i) => {
        const x = q[0] + ox, z = q[2] + oz, d = q[1] - L.quads[i][1];
        quadN++;
        if (!liftedBy(x, z, d) && !onPole(x, z, d)) fail(`tile ${cx},${cz}: quad at (${x.toFixed(1)}, ${z.toFixed(1)}) lifted ${d.toFixed(3)} m, its ground ${gr.at(x, z).toFixed(3)}`);
      });
      // (b) Every flat vertex in a climbing street's part, draped, in the same batch.
      const parts = T.streets.filter(climbs);
      const inPart = (sid: number, x: number, z: number) => {
        const st = G.streets[sid], [sv, o] = G.toStreet(sid, x, z);
        return sv > G.faceA0(sid * 2) + 0.05 && sv < st.len - G.faceEndMouth(sid * 2) - 0.05 && Math.abs(o) <= STREET / 2 + 1e-3 ? sv : -1;
      };
      for (let k = 0; k < 3 && parts.length; k++) {
        const hp = H.b[k], lp = L.b[k], at = new Map<string, number[]>();
        for (let o = 0; o < hp.length; o += 3) { const key = `${hp[o]},${hp[o + 2]}`; let a = at.get(key); if (!a) at.set(key, a = []); a.push(hp[o + 1]); }
        // (A part leaves out the undersides of what lies on it: Batch.splitFrom.)
        const under = new Uint8Array(lp.length / 9);
        for (let t = 0; t < under.length; t++) {
          const o = t * 9, ux = lp[o + 3] - lp[o], uy = lp[o + 4] - lp[o + 1], uz = lp[o + 5] - lp[o + 2], vx = lp[o + 6] - lp[o], vy = lp[o + 7] - lp[o + 1], vz = lp[o + 8] - lp[o + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          under[t] = ny < -0.999 * Math.hypot(nx, ny, nz) && Math.max(lp[o + 1], lp[o + 4], lp[o + 7]) <= CURB_H + 0.03 ? 1 : 0;
        }
        for (let o = 0; o < lp.length; o += 3) {
          const x = lp[o] + ox, z = lp[o + 2] + oz;
          if (lp[o + 1] < -0.101 || under[Math.floor(o / 9)]) continue;   // (the land under the town, below the asphalt's foot; an underside)
          for (const sid of parts) {
            const sv = inPart(sid, x, z);
            if (sv < 0) continue;
            const ys = at.get(`${lp[o]},${lp[o + 2]}`) ?? [], want = gr.streetAt(sid, x, z) + lp[o + 1], st = G.streets[sid];
            if (ys.some((y) => Math.abs(y - want) <= 0.02)) vMatched++;
            else if (ys.some((y) => onPole(x, z, y - lp[o + 1]))) vNode++;
            else if (ys.some((y) => liftsNear(x, z).some((v) => Math.abs(y - lp[o + 1] - v) <= 0.001))) vLot++;   // (a lot's awning, sign or step reaching over the pavement, lifted by its lot)
            else if (lp[o + 1] <= 1e-6 && ys.some((y) => y <= want + 1e-3)) vBuried++;   // (a door step's foot let down under the pavement)
            else fail(`tile ${cx},${cz} batch ${k}: vertex (${x.toFixed(2)}, ${lp[o + 1].toFixed(3)}, ${z.toFixed(2)}) on street ${sid} not draped (heights ${ys.map((y) => y.toFixed(3)).join(" ") || "none"}, wanted ${want.toFixed(3)})`);
            break;
          }
        }
      }
      // (c) Each level top face of the ground batch on a climbing part stays level over the profile.
      const hg = H.b[0];
      for (let o = 0; o < hg.length; o += 9) {
        const P3 = [0, 3, 6].map((d) => [hg[o + d] + ox, hg[o + d + 1], hg[o + d + 2] + oz]);
        const ux = P3[1][0] - P3[0][0], uy = P3[1][1] - P3[0][1], uz = P3[1][2] - P3[0][2], vx = P3[2][0] - P3[0][0], vy = P3[2][1] - P3[0][1], vz = P3[2][2] - P3[0][2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz);
        if (nl < 1e-6 || Math.abs(ny) / nl < 0.98) continue;
        const sid = parts.find((i) => P3.every(([x, , z]) => inPart(i, x, z) >= 0));
        if (sid === undefined) continue;
        const off = P3.map(([x, y, z]) => y - gr.streetAt(sid, x, z)), cxm = (P3[0][0] + P3[1][0] + P3[2][0]) / 3, czm = (P3[0][2] + P3[1][2] + P3[2][2]) / 3;
        const cy = (P3[0][1] + P3[1][1] + P3[2][1]) / 3, mean = (off[0] + off[1] + off[2]) / 3;
        if (Math.max(...off) - Math.min(...off) > 0.02) continue;   // (a face not level before the drape: a kerb's slope, a ramp)
        faces++;
        const ch = Math.abs(cy - gr.streetAt(sid, cxm, czm) - mean);
        worstChord = Math.max(worstChord, ch);
        if (ch > 0.02) fail(`tile ${cx},${cz}: a face on street ${sid} at (${cxm.toFixed(1)}, ${czm.toFixed(1)}) is ${ch.toFixed(3)} m off its profile`);
      }
      // (d) Triangles of each climbing part, against flat.
      for (const sid of parts) {
        let h = 0, l = 0;
        for (const [arr, add] of [[H.b, 1], [L.b, 0]] as const) for (const b of arr) for (let o = 0; o < b.length; o += 9) {
          if (inPart(sid, (b[o] + b[o + 3] + b[o + 6]) / 3 + ox, (b[o + 2] + b[o + 5] + b[o + 8]) / 3 + oz) < 0) continue;
          if (add) h++; else l++;
        }
        const was = partTris.get(sid) ?? [0, 0];
        partTris.set(sid, [was[0] + h, was[1] + l]);
      }
      // (e) The field closes each pavement's side: every metre along each sidewalk back and junction
      // corner back here beside a sloped block, 5 cm in and inside this tile, the ground batch's top
      // lies from the pavement's datum plus FIELD_TOP less 2 cm up to the pavement's top (where the
      // pavement's own slab reaches over the point).
      const hgF = cells(hg, ox, oz, 0.5);
      const closes = (x: number, z: number, y: number, what: string) => {
        if (Math.floor(x / TILE) !== cx || Math.floor(z / TILE) !== cz) return true;
        const t = topAt([[hg, hgF]], ox, oz, x, z, y + 0.5), d = t - y < FIELD_TOP ? FIELD_TOP - (t - y) : Math.max(0, t - y - CURB_H);
        backPts++;
        if (d > worstBack && Number.isFinite(d)) { worstBack = d; worstBackAt = `${what} at (${x.toFixed(1)}, ${z.toFixed(1)}), drawn ${(t - y).toFixed(3)} over its datum`; }
        // (A house's path ends on the pavement's back, 2 cm over its top, and one coming down to it is
        // up to 1 cm higher where this looks, 5 cm short of the end: housepath.ts.)
        if (t - y <= CURB_H + 0.05 && pathEnds(P).some(([px, pz]) => Math.hypot(px - x, pz - z) < 1)) return true;
        if (d <= 0.02 && t - y <= CURB_H + 1e-3) return true;
        fail(`tile ${cx},${cz}: the ground behind ${what} at (${x.toFixed(2)}, ${z.toFixed(2)}) is drawn ${Number.isFinite(t) ? (t - y).toFixed(3) : "nowhere"} over its datum ${y.toFixed(3)}`);
        return false;
      };
      for (const sid of T.streets) for (const f of [sid * 2, sid * 2 + 1]) {
        const b = G.faceBlock[f];
        if (b < 0 || !gr.sloped(b)) continue;
        for (let a = G.faceA0(f) + 0.5; a < G.faceA1(f) - 0.5; a += 1) {
          const p = G.facePt(f, a, 0.05);
          if (G.blockAt(p.x, p.z)?.id === b && !closes(p.x, p.z, gr.face(f, a), `street ${sid}'s sidewalk back`)) break;
        }
      }
      for (const n of T.nodes) {
        const N = G.nodes[n];
        if (N.arms.length < 2) continue;
        N.arms.forEach((_, j) => {
          const sc = sidewalkCorner(G, N, j), back = sc.corner ? [sc.pts[1], sc.pts[2], sc.pts[3]] : [sc.pts[1], sc.pts[2]];
          const m = sc.corner ? sc.pts[2] : [(sc.pts[1][0] + sc.pts[2][0]) / 2, (sc.pts[1][1] + sc.pts[2][1]) / 2], ul = Math.hypot(m[0] - N.x, m[1] - N.z) || 1;
          const B = G.blockAt(m[0] + (m[0] - N.x) / ul * 0.5, m[1] + (m[1] - N.z) / ul * 0.5);
          if (!B || !gr.sloped(B.id)) return;
          for (let k = 0; k + 1 < back.length; k++) {
            const [ax, az] = back[k], [qx, qz] = back[k + 1], len = Math.hypot(qx - ax, qz - az);
            for (let t = 0.3; t < len - 0.3; t += 1) {
              // (5 cm in from the back, away from the junction.)
              const x = ax + (qx - ax) * t / len, z = az + (qz - az) * t / len, ux = x - N.x, uz = z - N.z, ul2 = Math.hypot(ux, uz) || 1;
              const px = x + ux / ul2 * 0.05, pz = z + uz / ul2 * 0.05;
              if (G.blockAt(px, pz) === B && !closes(px, pz, gr.node(n), `junction ${n}'s corner ${j}`)) return;
            }
          }
        });
      }
      // Stage 4 (check 11): the lots, their pads, walls and doors of the blocks drawn here. (A
      // front's foot is sampled 2 cm over the profile: the pavement and the front both follow it in
      // chords, ground.ts CHORD.)
      const hG = cells(H.b[0], ox, oz), hS = cells(H.b[1], ox, oz), lG = cells(L.b[0], ox, oz), lS = cells(L.b[1], ox, oz);
      const hTop = (x: number, z: number, below: number) => topAt([[H.b[0], hG], [H.b[1], hS]], ox, oz, x, z, below), lTop = (x: number, z: number, below: number) => topAt([[L.b[0], lG], [L.b[1], lS]], ox, oz, x, z, below);
      const hs = new Map<string, number[]>();
      for (let o = 0; o < H.b[1].length; o += 3) { const k = `${H.b[1][o]},${H.b[1][o + 2]}`; let a = hs.get(k); if (!a) hs.set(k, a = []); a.push(H.b[1][o + 1]); }
      for (const b of T.blocks) {
        const B = G.blocks[b];
        if (!B.inCity || B.water) continue;
        const base = gr.blockBase(b), ls = based(b);
        // (A tree stands on the ground under its trunk, which may be just off a lot its crown or
        // trunk reaches over: what is lifted by a tree within 3 m is its.)
        const trees = (P.contents?.blocks.get(b) ?? []).filter((r) => r.k === "tree" || r.k === "conifer").map((r) => {
          const at = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number);
          return [x, z, recipeLift(P, B, r)];
        });
        const byTree = (x: number, z: number, dy: number) => trees.some(([tx, tz, ty]) => Math.hypot(tx - x, tz - z) < 3 && Math.abs(ty - dy) <= 1e-3);
        const orig = GL.get(b) ?? [];
        for (const [li, Lt] of ls.entries()) {
          const y = Lt.y, f = Lt.f, Ot = orig[li];   // (Ot: the lot as its file or contents give it, its buildings in it)
          if (y <= base) continue;
          // The ground drawn over the lot: flat Millbrook's, lifted by its base.
          for (let u = 0; u <= 4; u++) for (let v = 0; v <= 3; v++) {
            const p = G.facePt(f, Lt.a0 + 0.1 + (Lt.a1 - Lt.a0 - 0.2) * u / 4, 0.1 + (Lt.d - 0.2) * v / 3);
            if (G.blockAt(p.x, p.z) !== B || underBuilding(b, p.x, p.z)) continue;
            const t = topAt([[H.b[0], hG]], ox, oz, p.x, p.z, y + 0.5), l = topAt([[L.b[0], lG]], ox, oz, p.x, p.z, 0.5);
            if (!Number.isFinite(t) || !Number.isFinite(l)) continue;
            padPts++;
            if (Math.abs(t - l - y) > 1e-3) fail(`tile ${cx},${cz} block ${B.kx},${B.kz}: lot at ${y} has its ground drawn at ${t.toFixed(3)} at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}), flat ${l.toFixed(3)}`);
          }
          const lb = L.b[1];
          for (let o = 0; o < lb.length; o += 3) {
            if (lb[o + 1] < CURB_H - 1e-3 || lb[o + 1] > 2.5) continue;
            const x = lb[o] + ox, z = lb[o + 2] + oz, [a, n] = G.toFace(f, x, z);
            if (a < Ot.a0 + 0.05 || a > Ot.a1 - 0.05 || n < 0.05 || n > Lt.d - 0.05 || G.blockAt(x, z) !== B) continue;
            wallVs++;
            if (!(hs.get(`${lb[o]},${lb[o + 2]}`) ?? []).some((yh) => Math.abs(yh - lb[o + 1] - y) <= 1e-3 || byTree(x, z, yh - lb[o + 1]))) { fail(`tile ${cx},${cz} block ${B.kx},${B.kz}: a vertex at (${x.toFixed(2)}, ${lb[o + 1].toFixed(2)}, ${z.toFixed(2)}) on a lot at ${y} not lifted by it`); break; }
          }
        }
        // A sloped block's buildings: the field along each wall, read at every stop of fieldStops, lies
        // at most 3 cm under the base, since the scene draws no foundation, and inside the footprint
        // under the base plus BURY_MAX.
        for (const { q, base } of feet.get(b) ?? []) {
          buildings++;
          for (let e = 0; e < 4; e++) {
            const [ax, az] = q[e], [qx, qz] = q[(e + 1) % 4];
            for (const t of fieldStops(gr.grid!, ax, az, qx, qz)) {
              const y = gr.field(ax + (qx - ax) * t, az + (qz - az) * t);
              wallLow = Math.max(wallLow, base - y);
              if (y < base - 0.03) { fail(`block ${B.kx},${B.kz}: the field along a wall falls to ${y.toFixed(3)}, more than 3 cm under its base ${base}`); break; }
            }
          }
          let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
          for (const [x, z] of q) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
          for (let x = x0 + 0.5; x < x1; x += 1) for (let z = z0 + 0.5; z < z1; z += 1) if (inPoly(q, x, z) && gr.field(x, z) > base + BURY_MAX + 1e-3) { fail(`block ${B.kx},${B.kz}: the field inside a building at (${x.toFixed(1)}, ${z.toFixed(1)}) is ${gr.field(x, z).toFixed(3)}, over its base ${base} plus BURY_MAX`); x = Infinity; break; }
        }
        // Its doors: the base of their lot, flat Millbrook's otherwise, and the walk in to the sill on drawn ground.
        const hd = kerbDoors(P, B.kx, B.kz), fd = kerbDoors(flatP, B.kx, B.kz);
        hd.forEach((d, side) => {
          if (!d) return;
          const e = fd[side], f = B.sides[side];
          doorN++;
          if (!e || e.a !== d.a || e.n !== d.n || e.x !== d.x || e.z !== d.z || e.y !== d.y || e.h !== d.h || e.half !== d.half) fail(`block ${B.kx},${B.kz} side ${side}: its door differs from flat Millbrook's`);
          const Lt = ls.find((M) => M.f === f && d.a >= M.a0 && d.a <= M.a1 && d.n >= 0 && d.n <= M.d);
          if (Lt) { doorLot++; if (d.base !== Lt.y) fail(`block ${B.kx},${B.kz} side ${side}: door base ${d.base}, its lot's ${Lt.y}`); }
          if (Lt && Math.abs(gr.face(f, d.a) - d.base) > 1e-6) fail(`block ${B.kx},${B.kz} side ${side}: the pavement at its door is at ${gr.face(f, d.a)}, the door at ${d.base}`);
          for (let n = 0.05; n < d.n - 0.1; n += 0.25) {
            const p = G.facePt(f, d.a, n), th = hTop(p.x, p.z, d.base + 1), tl = lTop(p.x, p.z, 1);
            if (!Number.isFinite(th) || !Number.isFinite(tl)) continue;
            walkPts++; worstWalk = Math.max(worstWalk, Math.abs(th - tl - d.base));
            if (Math.abs(th - tl - d.base) > 0.01) { fail(`block ${B.kx},${B.kz} side ${side}: the walk to its door is at ${th.toFixed(3)} at n ${n.toFixed(2)}, flat ${tl.toFixed(3)}, base ${d.base}`); break; }
          }
        });
      }
      for (const st of H.stalls) { stallN++; if (Math.abs((st.y ?? 0) - gr.at(st.x + ox, st.z + oz)) > 1e-3) fail(`tile ${cx},${cz}: a parked truck at (${(st.x + ox).toFixed(1)}, ${(st.z + oz).toFixed(1)}) stands at ${st.y ?? 0}, its ground ${gr.at(st.x + ox, st.z + oz)}`); }
    }
    if (poolLow < 0 || poolHigh < 0) fail(`a lamp's pool reaches ground ${poolLow < 0 ? `${(-poolLow).toFixed(2)} m under its reach` : `${(-poolHigh).toFixed(2)} m over its head`}`);
    const allFeet = [...feet.values()].reduce((n, fs) => n + fs.length, 0);
    if (buildings !== allFeet) fail(`check 11 looked at ${buildings} of the sloped blocks' ${allFeet} buildings`);
    for (const [sid, [h, l]] of partTris) {
      const r = h / Math.max(1, l);
      if (r > worstRatio) { worstRatio = r; worstPart = `street ${sid} (${h} against ${l})`; }
    }
    extra.push(`11. ${padPts} points of raised lots' drawn ground, ${wallVs} of their buildings' vertices lifted with them; ${buildings} buildings on sloped blocks within their envelope, the field along their walls at most ${(wallLow * 1000).toFixed(1)} mm under their bases; ${doorN} doors (${doorLot} on a lot), ${walkPts} points of their walks on drawn ground, the worst ${(worstWalk * 1000).toFixed(1)} mm off; ${stallN} parked trucks.`);
    extra.push(`8. ${tiles} tiles built both ways; ${vMatched} vertices draped, ${vNode} lifted with a signal pole or stop sign past its junction's mouth, ${vLot} of lots reaching over the pavement lifted by their lot, ${vBuried} door steps' feet under it; ${faces} level faces, the worst ${(worstChord * 100).toFixed(2)} cm off; ${lampN} lamp heads and ${quadN} quads on their ground, every lamp's pool on ground from ${poolHigh.toFixed(2)} m under its head to ${poolLow.toFixed(2)} m over its reach; ${backPts} points behind pavements' backs on the field, the worst ${(worstBack * 1000).toFixed(1)} mm off (${worstBackAt || "none"}); the dearest climbing part ${worstPart}, ${((worstRatio - 1) * 100).toFixed(0)}% over level.`);
  }

  // 11 (the rest). Every block recipe stands at the ground under its footprint, 5 cm in from its
  // edges. On a sloped block a building stands at its lot's pad (its envelope is checked above), and
  // a tree at the ground under its trunk less TREE_SINK times the slope there.
  {
    let recipes = 0;
    const kinds = new Map<string, number>();
    for (const B of G.blocks) {
      if (!B.inCity || B.water) continue;
      for (const r of P.contents?.blocks.get(B.id) ?? []) {
        const at = r.at ?? [0, 0, 0], fr = { ox: at[0], oz: at[1], rot: at[2] }, rect = r.rect as number[] | undefined;
        const box = (x0: number, z0: number, x1: number, z1: number) => [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x1 - 0.05, z1 - 0.05], [x0 + 0.05, z1 - 0.05], [(x0 + x1) / 2, (z0 + z1) / 2]];
        let pts: number[][];
        if ((r.k === "lotBuilding" || r.k === "garden") && rect) pts = box(rect[0], rect[1], rect[2], rect[3]);
        else if (r.k === "tree" || r.k === "conifer") pts = [[r.x as number, r.z as number]];
        else if (r.k === "planter") pts = box(-1.1, -1.1, 1.1, 1.1);
        else if (r.k === "carPark") pts = box(-(r.w as number) / 2, -(r.d as number) / 2, (r.w as number) / 2, (r.d as number) / 2);
        else if (r.k === "containers") pts = box(-(r.n as number) * 1.3, -(r.rows as number) * 3.15, (r.n as number) * 1.3, (r.rows as number) * 3.15);
        else continue;
        const sl = gr.sloped(B.id), tree = r.k === "tree" || r.k === "conifer";
        if (sl && r.k === "lotBuilding" && typeof r.side === "number" && r.side >= 0) continue;
        recipes++; kinds.set(r.k, (kinds.get(r.k) ?? 0) + 1);
        const want = recipeLift(P, B, r);
        for (const [x, z] of pts) {
          const [wx, wz] = frameApply(fr, x, z);
          if (G.blockAt(wx, wz) !== B) continue;
          if (Math.abs(gr.at(wx, wz) - (sl && tree ? TREE_SINK * gr.slope(wx, wz) : 0) - want) > 1e-3) { fail(`block ${B.kx},${B.kz}: a ${r.k} stands at ${want}, its ground at (${wx.toFixed(2)}, ${wz.toFixed(2)}) is ${gr.at(wx, wz)}`); break; }
        }
      }
    }
    extra.push(`11. ${recipes} block recipes (${[...kinds].map(([k, n]) => `${n} ${k}`).join(", ")}) stand on the ground under them.`);
  }
  // 11 (bank houses). Each hill house stands on its foundation (city.ts DRAW.hillHouse): the field
  // along its walls, at every stop of fieldStops, and at the grid's vertices inside it lies over its
  // foundation's foot and at least HILL_CLEAR less 1 cm under its floor.
  {
    let houses = 0, worstFoot = Infinity, worstFloor = Infinity;
    for (const B of G.blocks) for (const r of P.contents?.blocks.get(B.id) ?? []) {
      if (r.k !== "hillHouse") continue;
      houses++;
      const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] }, rect = r.rect as number[], foot = recipeLift(P, B, r), floor = foot + (r.plinth as number);
      const q = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]].map(([x, z]) => frameApply(fr, x, z));
      const ys: number[] = [];
      for (let e = 0; e < 4; e++) { const [ax, az] = q[e], [bx, bz] = q[(e + 1) % 4]; for (const t of fieldStops(gr.grid!, ax, az, bx, bz)) ys.push(gr.field(ax + (bx - ax) * t, az + (bz - az) * t)); }
      const g = gr.grid!;
      for (let gx = g.x0 + Math.ceil((Math.min(...q.map((p) => p[0])) - g.x0) / g.cell) * g.cell; gx <= Math.max(...q.map((p) => p[0])); gx += g.cell)
        for (let gz = g.z0 + Math.ceil((Math.min(...q.map((p) => p[1])) - g.z0) / g.cell) * g.cell; gz <= Math.max(...q.map((p) => p[1])); gz += g.cell)
          if (inPoly(q as [number, number][], gx, gz)) ys.push(gr.field(gx, gz));
      const f = Math.min(...ys) - foot, c = floor - Math.max(...ys);
      worstFoot = Math.min(worstFoot, f); worstFloor = Math.min(worstFloor, c);
      if (f < 0) { fail(`block ${B.kx},${B.kz}: a hill house's ground falls ${(-f).toFixed(3)} m under its foundation's foot`); break; }
      if (c < HILL_CLEAR - 0.01) { fail(`block ${B.kx},${B.kz}: a hill house's ground rises within ${c.toFixed(3)} m of its floor`); break; }
    }
    if (!houses) fail("no hill houses: the bank houses go untested");
    extra.push(`11. ${houses} hill houses stand on their foundations: the ground at least ${worstFoot.toFixed(2)} m over their foundations' feet and ${worstFloor.toFixed(2)} m under their floors.`);
  }

  // 12. Park ground and the countryside ring.
  {
    // (A triangle's normal against its face's, up: Batch.tri's own.)
    const normals = (v: { pos: Float32Array; count: number }, n: Float32Array, what: string) => {
      for (let i = 0; i < v.count; i += 3) {
        const p = v.pos, o = i * 3, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], wx = p[o + 6] - p[o], wy = p[o + 7] - p[o + 1], wz = p[o + 8] - p[o + 2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        const l = (ny < 0 ? -1 : 1) * Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        if (Math.abs(nx - n[o]) + Math.abs(ny - n[o + 1]) + Math.abs(nz - n[o + 2]) > 1e-3) { fail(`${what}: a triangle's normal is not its face's`); return; }
      }
    };
    const nrm = (b: Batch) => (b as unknown as { nrm: Float32Array }).nrm;
    // The field, chunk by chunk: every triangle whose centroid lies in a block is the ground under
    // its centroid plus FIELD_TOP; every point of a sloped block outside its buildings and bank houses, every 2 m,
    // has a triangle drawn over it at the ground there plus FIELD_TOP; off the blocks, every 0.5 m,
    // the field drawn lies under the pavement's top; at most 1,800 triangles a chunk; none steeper
    // than FIELD_STEEP; each with its face's normal.
    let offPts = 0, worstOff = -Infinity, fieldTiles = 0, fieldTris = 0, fieldMax = 0, fieldMaxAt = "", centroids = 0, worstCentroid = 0, covPts = 0, steepest = 0, steepAt = "";
    const { x0: fx0, z0: fz0, x1: fx1, z1: fz1 } = G.bounds;
    for (let cx = Math.floor(fx0 / TILE); cx <= Math.floor(fx1 / TILE); cx++) for (let cz = Math.floor(fz0 / TILE); cz <= Math.floor(fz1 / TILE); cz++) {
      const g = new Batch(), ox = cx * TILE, oz = cz * TILE;
      fieldGround(g, P, cx, cz);
      const v = g.view(), p = v.pos, n = v.count / 3;
      if (!n) continue;
      fieldTiles++; fieldTris += n;
      if (n > fieldMax) { fieldMax = n; fieldMaxAt = `${cx},${cz}`; }
      if (n > 1800) fail(`tile ${cx},${cz}: ${n} field triangles`);
      normals(v, nrm(g), `the field in tile ${cx},${cz}`);
      // (The triangles by the 2 m cell their centroid lies in.)
      const byCell = new Map<number, number[]>();
      for (let t = 0; t < n; t++) {
        const o = t * 9, x = (p[o] + p[o + 3] + p[o + 6]) / 3 + ox, y = (p[o + 1] + p[o + 4] + p[o + 7]) / 3, z = (p[o + 2] + p[o + 5] + p[o + 8]) / 3 + oz;
        // (Filed under every 2 m cell its box overlaps: fieldGround draws level cells merged.)
        const xs = [p[o], p[o + 3], p[o + 6]].map((v) => v + ox), zs = [p[o + 2], p[o + 5], p[o + 8]].map((v) => v + oz);
        for (let gx = Math.floor(Math.min(...xs) / 2); gx <= Math.floor(Math.max(...xs) / 2); gx++) for (let gz = Math.floor(Math.min(...zs) / 2); gz <= Math.floor(Math.max(...zs) / 2); gz++) {
          const k = gx * 100003 + gz;
          let a = byCell.get(k); if (!a) byCell.set(k, a = []); a.push(o);
        }
        const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], wx = p[o + 6] - p[o], wy = p[o + 7] - p[o + 1], wz = p[o + 8] - p[o + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, sl = Math.hypot(nx, nz) / Math.max(1e-12, Math.abs(ny));
        if (sl > steepest) { steepest = sl; steepAt = `(${x.toFixed(1)}, ${z.toFixed(1)})`; }
        if (!G.blockAt(x, z)) continue;
        centroids++;
        const d = Math.abs(y - gr.at(x, z) - FIELD_TOP);
        worstCentroid = Math.max(worstCentroid, d);
        if (d > 1e-3) { fail(`tile ${cx},${cz}: a field triangle at (${x.toFixed(2)}, ${z.toFixed(2)}) is drawn at ${y.toFixed(4)}, its ground ${(gr.at(x, z) + FIELD_TOP).toFixed(4)}`); break; }
      }
      // (Each sample point's height on the triangle over it, from the triangles of its cell.)
      const drawnAt = (x: number, z: number) => {
        for (const o of byCell.get(Math.floor(x / 2) * 100003 + Math.floor(z / 2)) ?? []) {
          const ax = p[o] + ox, az = p[o + 2] + oz, bx = p[o + 3] + ox, bz = p[o + 5] + oz, qx = p[o + 6] + ox, qz = p[o + 8] + oz;
          const d = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz), l1 = ((bz - qz) * (x - qx) + (qx - bx) * (z - qz)) / d, l2 = ((qz - az) * (x - qx) + (ax - qx) * (z - qz)) / d, l3 = 1 - l1 - l2;
          if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * p[o + 1] + l2 * p[o + 4] + l3 * p[o + 7];
        }
        return NaN;
      };
      for (let x = ox + 0.25; x < ox + TILE; x += 0.5) for (let z = oz + 0.25; z < oz + TILE; z += 0.5) {
        if (G.blockAt(x, z)) continue;
        const y = drawnAt(x, z);
        if (Number.isNaN(y)) continue;
        offPts++; worstOff = Math.max(worstOff, y - gr.at(x, z) - CURB_H);
        if (y > gr.at(x, z) + CURB_H + 1e-3) { fail(`tile ${cx},${cz}: the field at (${x.toFixed(2)}, ${z.toFixed(2)}) is drawn at ${y.toFixed(3)}, over the pavement's top ${(gr.at(x, z) + CURB_H).toFixed(3)}`); x = Infinity; break; }
      }
      for (let x = ox + 0.5; x < ox + TILE; x += 2) for (let z = oz + 0.5; z < oz + TILE; z += 2) {
        const B = G.blockAt(x, z);
        if (!B || !gr.sloped(B.id) || underBuilding(B.id, x, z) || (houses.get(B.id) ?? []).some((q) => inPoly(q, x, z) || polyDist(q, x, z) < 0.05)) continue;
        covPts++;
        const y = drawnAt(x, z);
        if (!(Math.abs(y - gr.at(x, z) - FIELD_TOP) <= 1e-3)) { fail(`tile ${cx},${cz}: block ${B.kx},${B.kz} at (${x.toFixed(1)}, ${z.toFixed(1)}) has ${Number.isNaN(y) ? "no field drawn" : `its field drawn at ${y.toFixed(4)}, its ground ${(gr.at(x, z) + FIELD_TOP).toFixed(4)}`}`); x = Infinity; break; }
      }
    }
    if (steepest > FIELD_STEEP + 0.01) fail(`the field: a triangle at ${steepAt} is 1:${(1 / steepest).toFixed(2)}, steeper than 1:${(1 / FIELD_STEEP).toFixed(2)}`);
    // (A park recipe's paths, benches, pond or fountain and trees stand on a level block: in a hill
    // town that is a stand's plateau, drawn flat at its base.)
    let parkRecipes = 0;
    for (const B of G.blocks) for (const r of P.contents?.blocks.get(B.id) ?? []) {
      if (r.k !== "park") continue;
      parkRecipes++;
      const hs = B.faces.flatMap((f) => [gr.node(G.streets[f >> 1].n0), gr.node(G.streets[f >> 1].n1)]);
      if (Math.max(...hs) !== Math.min(...hs)) fail(`block ${B.kx},${B.kz}: a park recipe on a block that is not level`);
      const [x0, z0, x1, z1] = r.rect as number[], fr = { ox: r.at![0], oz: r.at![1], rot: r.at![2] }, lift = recipeLift(P, B, r);
      for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) {
        const [wx, wz] = frameApply(fr, x, z);
        if (G.blockAt(wx, wz) === B && Math.abs(gr.at(wx, wz) - lift) > 0.02) { fail(`block ${B.kx},${B.kz}: its park's ground at (${wx.toFixed(1)}, ${wz.toFixed(1)}) is ${gr.at(wx, wz)}, the park at ${lift}`); x = Infinity; break; }
      }
    }
    // The ring: drawn as the ground says, tile by tile, so neighbouring tiles share their edges;
    // within its budget; its triangles with their faces' normals.
    let ringTiles = 0, ringTris = 0, ringVs = 0;
    for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
      const g = new Batch(), s = new Batch();
      buildOutskirts(g, s, P, cx, cz, mulberry32(1));
      const v = g.view();
      if (!v.count) continue;
      ringTiles++; ringTris = Math.max(ringTris, v.count / 3);
      if (v.count / 3 > 300) fail(`outskirts tile ${cx},${cz}: ${v.count / 3} triangles`);
      for (let i = 0; i < v.count; i++) {
        const x = v.pos[i * 3] + cx * BLOCK, y = v.pos[i * 3 + 1], z = v.pos[i * 3 + 2] + cz * BLOCK;
        ringVs++;
        if (Math.abs(y - (gr.ring(x, z) - 0.11)) > 1e-5) { fail(`outskirts tile ${cx},${cz}: drawn at ${y.toFixed(4)} at (${x}, ${z}), the ring ${gr.ring(x, z).toFixed(4)}`); break; }
      }
      normals(v, nrm(g), `outskirts tile ${cx},${cz}`);
    }
    // Where the ring is 0: within RING_IN of the rim (the backs of its outermost pavements, less
    // the gate streets), 25 m either side of each gate's road out and each river mouth, and from
    // where the country road's land begins (LAND_SEAM out from the gate) out across its width.
    const rim = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    for (const [x, z] of G.outer!) if (!G.gates.some((q) => q && Math.hypot(q.x - x, q.z - z) < 2)) { rim.x0 = Math.min(rim.x0, x); rim.z0 = Math.min(rim.z0, z); rim.x1 = Math.max(rim.x1, x); rim.z1 = Math.max(rim.z1, z); }
    let zeroPts = 0, ringTop = 0, ringGrade = 0;
    const zero = (x: number, z: number, why: string) => { zeroPts++; if (gr.ring(x, z) !== 0) { fail(`ring at (${x.toFixed(1)}, ${z.toFixed(1)}) is ${gr.ring(x, z).toFixed(3)}, not 0 (${why})`); return false; } return true; };
    for (let d = 0; d <= 25; d += 2.5) {
      for (let t = rim.x0; t <= rim.x1; t += 3) if (!zero(t, rim.z0 - d, "rim") || !zero(t, rim.z1 + d, "rim")) break;
      for (let t = rim.z0; t <= rim.z1; t += 3) if (!zero(rim.x0 - d, t, "rim") || !zero(rim.x1 + d, t, "rim")) break;
      for (let q = 0; q < 8; q++) { const c = Math.cos(q * Math.PI / 16) * d, n = Math.sin(q * Math.PI / 16) * d; if (!zero(rim.x0 - c, rim.z0 - n, "rim") || !zero(rim.x1 + c, rim.z1 + n, "rim") || !zero(rim.x0 - c, rim.z1 + n, "rim") || !zero(rim.x1 + c, rim.z0 - n, "rim")) break; }
    }
    for (const q of G.gates) {
      if (!q) continue;
      const e = gateEnd(q), fx = Math.cos(e.h), fz = -Math.sin(e.h);
      out: for (let a = 0; a <= RING * BLOCK; a += 3) for (let n = -25; n <= 25; n += 2.5) if (!zero(e.x + fx * a - fz * n, e.z + fz * a + fx * n, "gate corridor")) break out;
      out: for (let a = LAND_SEAM; a <= RING * BLOCK + 60; a += 6) for (let n = -330; n <= 330; n += 6) if (!zero(e.x + fx * a - fz * n, e.z + fz * a + fx * n, "country land")) break out;
    }
    let mouths = 0;
    for (const B of G.blocks) {
      if (!B.water) continue;
      for (const [side, ux, uz] of [[rim.x0, -1, 0], [rim.z0, 0, -1], [rim.x1, 1, 0], [rim.z1, 0, 1]] as const) {
        let lo = Infinity, hi = -Infinity;
        for (const [x, z] of B.poly) if (Math.abs((ux ? x : z) - side) < 25) { const t = ux ? z : x; lo = Math.min(lo, t); hi = Math.max(hi, t); }
        if (hi - lo <= 1) continue;
        mouths++;
        out: for (let a = 0; a <= RING * BLOCK; a += 3) for (let t = lo - 25; t <= hi + 25; t += 2.5) if (!zero(ux ? side + ux * a : t, ux ? t : side + uz * a, "river mouth")) break out;
      }
    }
    for (let x = rim.x0 - RING * BLOCK; x <= rim.x1 + RING * BLOCK; x += RING_CELL) for (let z = rim.z0 - RING * BLOCK; z <= rim.z1 + RING * BLOCK; z += RING_CELL) {
      const dx = Math.max(rim.x0 - x, 0, x - rim.x1), dz = Math.max(rim.z0 - z, 0, z - rim.z1), y = gr.ring(x, z);
      if (Math.hypot(dx, dz) >= LAND_SEAM) zero(x, z, "past LAND_SEAM");
      ringTop = Math.max(ringTop, y);
      ringGrade = Math.max(ringGrade, Math.abs(gr.ring(x + RING_CELL, z) - y) / RING_CELL, Math.abs(gr.ring(x, z + RING_CELL) - y) / RING_CELL);
    }
    if (ringTop < 5) fail(`the ring's hills are only ${ringTop.toFixed(1)} m high`);
    if (ringGrade > 0.6) fail(`the ring climbs ${(ringGrade * 100).toFixed(0)}% between grid points`);
    // The countryside's trees and rocks stand on the ring's ground where it is drawn under them
    // (city.ts lifts each by Ground.at, which is the ring's off the town's blocks and streets).
    let landThings = 0, worstThing = 0;
    for (const rs of P.contents!.tiles.values()) for (const r of rs) {
      if (r.k !== "landTree" && r.k !== "rock") continue;
      const t = r.t as [number, number], x = t[0] * BLOCK + (r.x as number), z = t[1] * BLOCK + (r.z as number);
      if (G.blockAt(x, z) || nearStreet(G, x, z, 1)) continue;
      landThings++;
      const d = Math.abs(gr.at(x, z) - gr.ring(x, z));
      worstThing = Math.max(worstThing, d);
      if (d > 0.02) fail(`a ${r.k} at (${x.toFixed(1)}, ${z.toFixed(1)}) stands ${d.toFixed(3)} m off the ring`);
    }
    extra.push(`12. The field: ${fieldTris} triangles over ${fieldTiles} tiles, the dearest ${fieldMax} (${fieldMaxAt}), the steepest 1:${(1 / steepest).toFixed(2)} at ${steepAt}; ${centroids} centroids in blocks on the ground, the worst ${(worstCentroid * 1000).toFixed(3)} mm off; ${covPts} points of sloped blocks covered; ${offPts} points of it off the blocks, at most ${(worstOff * 1000).toFixed(1)} mm against the pavement's top. ${parkRecipes} park recipes on level blocks. ${ringTiles} outskirts tiles, ${ringVs} vertices on the ring's ground, the dearest ${ringTris} triangles; the hills ${ringTop.toFixed(1)} m high at most, climbing ${(ringGrade * 100).toFixed(0)}% at most; ${zeroPts} points held at 0 (the rim, ${G.gates.filter((q) => q).length} gates and their country land, ${mouths} river mouths, past LAND_SEAM); ${landThings} countryside trees and rocks on the ring, the worst ${(worstThing * 1000).toFixed(2)} mm off.`);
  }

  // 9. Paths, the truck and traffic.
  {
    let samples = 0, worstPath = 0, routes = 0;
    const q = { x: 0, z: 0, h: 0, k: 0 }, D = G.streets.length * 2;
    for (let k = 0; routes < 300 && k < 3000; k++) {
      const d = Math.floor(next() * D), gl = Math.floor(next() * D);
      if (!G.drivable(d) || !G.drivable(gl) || !G.streets[d >> 1].inCity || !G.streets[gl >> 1].inCity) continue;
      const r = planRoute(G, d, G.faceLen(d) / 2, [{ d: gl, after: G.faceLen(gl) / 2 }], 6000, (e) => G.drivable(e));
      if (!r) continue;
      routes++;
      const path = new Path(G, r);
      let py = path.yAt(0);
      for (let sv = 0.5; sv <= path.length; sv += 0.5) {
        const y = path.yAt(sv);
        path.peek(sv, q);
        samples++;
        worstPath = Math.max(worstPath, Math.abs(y - gr.at(q.x, q.z)));
        if (Math.abs(y - gr.at(q.x, q.z)) > 1e-3) { fail(`route ${routes}: path at ${sv} is ${y}, ground ${gr.at(q.x, q.z)}`); break; }
        if (Math.abs(y - py) > H.gmax * 0.5 + 1e-3) { fail(`route ${routes}: path steps ${(y - py).toFixed(3)} m at ${sv} (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`); break; }
        py = y;
      }
    }
    // (The truck in a Millbrook journey, at each step and half a step back from it.)
    const j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: parseVisitSpec(`city=${ID}`) } }), pose = { x: 0, z: 0, h: 0, k: 0 };
    let truckN = 0, worstTruck = 0, climbed = 0;
    for (let i = 0; i < 90 * 60 / SIM_DT && climbed < 400; i++) {
      j.step();
      if (j.st.mode === "country" || j.st.mode === "inbound" || j.st.city !== 0) continue;
      for (const frac of [0, -SIM_DT / 2]) {
        j.frac = frac;
        const lift = j.truckLift(5), p = j.renderPose(pose), want = j.plan.ground.at(p.x, p.z);
        truckN++; worstTruck = Math.max(worstTruck, Math.abs(lift.y - want)); if (lift.grade !== 0) climbed++;
        if (Math.abs(lift.y - want) > 0.01) { fail(`truck at ${j.st.simTime.toFixed(1)} s (${j.st.mode}): ${lift.y.toFixed(3)} m, ground ${want.toFixed(3)}`); break; }
      }
      j.frac = 0;
    }
    // (Traffic round the steepest street's middle, drawn: each car's four wheels' contacts.)
    const T = new Traffic(), V = new TrafficView(new THREE.Scene(), new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial(), null), m4 = new THREE.Matrix4(), w = new THREE.Vector3();
    let wheels = 0, worstWheel = 0;
    for (let i = 0; i < 60 / SIM_DT; i++) {
      T.step(P, i * SIM_DT, [], { x: steepMid.x, z: steepMid.z }, [], 0, []);
      V.draw(T, 1, null, gr);
      for (const vk of (V as any).kinds as { spec: { len: number; width: number }; mesh: THREE.InstancedMesh | null }[]) {
        if (!vk.mesh) continue;
        for (let k = 0; k < vk.mesh.count; k++) {
          vk.mesh.getMatrixAt(k, m4);
          for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            w.set(a * 0.31 * vk.spec.len, 0, b * 0.4 * vk.spec.width).applyMatrix4(m4);
            const e = Math.abs(w.y - gr.at(w.x, w.z));
            wheels++; worstWheel = Math.max(worstWheel, e);
            if (e > 0.05) fail(`traffic at ${(i * SIM_DT).toFixed(1)} s: a wheel at (${w.x.toFixed(1)}, ${w.z.toFixed(1)}) is ${e.toFixed(3)} m off the ground`);
          }
        }
      }
    }
    if (climbed < 400) fail(`the truck spent only ${climbed} frames on a grade in Millbrook`);
    if (wheels < 1000) fail(`only ${wheels} traffic wheels sampled round the steepest street`);
    extra.push(`9. ${routes} routes, ${samples} path samples, the worst ${(worstPath * 1000).toFixed(3)} mm off the ground; the truck on ${truckN} frames within ${(worstTruck * 1000).toFixed(2)} mm, ${climbed} of them on a grade; ${wheels} traffic wheels within ${(worstWheel * 100).toFixed(2)} cm.`);
  }

  // 10. Street life.
  {
    const own = (P as any).groundOf as Ground;
    let calls = 0;
    const counted = new Proxy(own, { get(t, k) { const v = (t as any)[k]; return typeof v === "function" ? (...a: unknown[]) => { calls++; return v.apply(t, a); } : v; } }) as Ground;
    const probes = { doors: kerbDoors, pavement: pavementObstacles };
    const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    const viewH = new CrowdView(new THREE.Scene(), mat(), mat()), viewF = new CrowdView(new THREE.Scene(), mat(), mat());
    FIG_STYLE.theme = P.style.theme?.id ?? null;
    const mh = new THREE.Matrix4(), mf = new THREE.Matrix4();
    let parts = 0, worstPart = 0, frames = 0, maxCalls = 0, sumCalls = 0, raisedParts = 0, sheared = 0;
    // (Every part of one figure set drawn on the hill against the same drawn flat: its lift is the
    // ground under its centre.)
    const compare = (H: Figures, Fl: Figures, who: string) => {
      for (const [a, b, n, nf] of [[H.mesh, Fl.mesh, H.n, Fl.n], [H.bigMesh, Fl.bigMesh, H.b, Fl.b], [H.glowMesh, Fl.glowMesh, H.g, Fl.g]] as const) {
        if (!a || !b) continue;
        if (n !== nf) { fail(`${who}: ${n} parts drawn on the hill, ${nf} flat`); return; }
        for (let i = 0; i < n; i++) {
          a.getMatrixAt(i, mh); b.getMatrixAt(i, mf);
          const e = mh.elements, x = e[12], z = e[14], err = Math.abs(e[13] - mf.elements[13] - gr.at(x, z));
          parts++; worstPart = Math.max(worstPart, err);
          if (gr.at(x, z) > 0.01) raisedParts++;
          if (Math.abs(e[1] - mf.elements[1]) > 1e-4) sheared++;
          if (err > 0.01) { fail(`${who}: a part at (${x.toFixed(2)}, ${z.toFixed(2)}) lifted ${(e[13] - mf.elements[13]).toFixed(3)} m, ground ${gr.at(x, z).toFixed(3)}`); return; }
        }
      }
    };
    // (The crowd drawn both ways: the birds, the free balloons and the window washers keep heights
    // of their own and are left out, and the food truck, held at its face's height, is checked
    // apart below.)
    const both = (crowd: Crowd, alpha: number, t: number, hour: number, who: string) => {
      const C = crowd as any, V = crowd.vig as any, list = V.list;
      if (C.peds.some((p: any) => p.balloon?.free)) return;
      const flocks = C.flocks; C.flocks = []; V.list = list.filter((v: any) => v.k !== "washers" && v.k !== "foodTruck");
      const n0 = calls;
      crowd.draw(viewH, alpha, t, hour);
      C.ground = FLAT; V.ground = FLAT; C.clowns.ground = FLAT;
      crowd.draw(viewF, alpha, t, hour);
      C.ground = counted; V.ground = counted; C.clowns.ground = counted;
      calls = n0; C.flocks = flocks; V.list = list;
      compare(viewH.people, viewF.people, `${who} people at ${t.toFixed(1)} s`);
      compare(viewH.vig, viewF.vig, `${who} vignettes (${crowd.vig.kinds().join(" ")}) at ${t.toFixed(1)} s`);
    };
    // (Each block's doors read their base once, as the chunks that draw them do before street life
    // meets them: kerbDoors keeps them.)
    for (const B of G.blocks) kerbDoors(P, B.kx, B.kz);
    (P as any).groundOf = counted;
    const climb = climbs.slice(0, 3);
    const savedClimate = P.climate;
    // The crowd round the climbing streets, the focus moving up and down each a while, then parked
    // (for the ticket) a while.
    {
      P.climate = { season: "summer", weather: "clear", snowCover: false };
      const crowd = new Crowd(probes);
      crowd.reset(91);
      let k = 0;
      for (const { street } of climb) for (let i = 0; i < 900; i++, k++) {
        const st = G.streets[street], t = k * SIM_DT, u = (i % 300) / 300, sa = st.len * (u < 0.5 ? 2 * u : 2 - 2 * u), q = G.streetPt(street, sa, 4.5);
        const parked = i % 300 > 230 ? { x: q.x, z: q.z, h: q.h, cabX: q.x + Math.cos(q.h) * 5, cabZ: q.z - Math.sin(q.h) * 5 } : null, hour = 8 + (k / 2700) * 12;
        const c0 = calls;
        crowd.step(P, t, [], { x: q.x, z: q.z }, [{ x: q.x, z: q.z, r: 1.3, still: !!parked }], { cars: [], parked, busy: new Set(), hour });
        for (const v of (crowd.vig as any).list) if (v.k === "foodTruck" && !gr.levelFace(G.block(v.bx, v.bz)!.sides[v.side])) fail(`a food truck on a climbing face at ${v.bx},${v.bz}`);
        let stepCalls = calls - c0;
        for (const alpha of [1 / 3, 2 / 3, 1]) {
          const d0 = calls;
          crowd.draw(viewH, alpha, t + alpha * SIM_DT, hour);
          const n = calls - d0 + stepCalls; stepCalls = 0;
          frames++; sumCalls += n; maxCalls = Math.max(maxCalls, n);
        }
        if (k % 10 === 0) both(crowd, 0.5, t, hour, `${G.streets[street].name}`);
      }
    }
    // Each kind of the town cast on a climbing face, in weather and at an hour it comes in.
    const climbing: [number, number, number][] = [];   // block kx, kz, side
    for (const B of G.blocks) if (B.inCity && !B.water) B.sides.forEach((f, side) => { if (!gr.levelFace(f) && G.hasFrontage(f)) climbing.push([B.kx, B.kz, side]); });
    const settings: [string, number, string, boolean][] = [["summer", 13, "clear", false], ["summer", 8.2, "clear", false], ["summer", 15.5, "clear", false], ["summer", 22, "clear", false], ["winter", 12, "snow", true], ["autumn", 12, "rain", false], ["spring", 7.5, "clear", false]];
    // (The kinds a brick town has, but the window washers, which keep heights of their own, the ticket, which comes to a parked truck, and the food truck, refused below.)
    const want: VK[] = ["peeSign", "dogPack", "wetPaint", "pigeons", "umbrella", "iceCream", "chalk", "courier", "couch", "hatch", "guard", "coffee", "couple", "falafel", "bouncer", "sled", "shovel", "snowman", "hydrant", "chess", "taichi", "frisbee", "kite"];
    const cast = new Set<VK>();
    let tried = 0;
    for (const [season, hour, weather, snow] of settings) for (const k of want) {
      if (cast.has(k)) continue;
      P.climate = { season: season as any, weather: weather as any, snowCover: snow };
      for (let j = 0; j < climbing.length && !cast.has(k); j += 7) {
        const [bx, bz, side] = climbing[(j * 13 + k.length * 31) % climbing.length], B = G.block(bx, bz)!;
        const crowd = new Crowd(probes);
        crowd.reset(5);
        const c = G.facePt(B.sides[side], G.faceLen(B.sides[side]) / 2, -6, { x: 0, z: 0, h: 0 });
        try { tried++; crowd.step(P, 0, [], { x: c.x, z: c.z }, [], { cars: [], parked: null, busy: new Set(), hour, vigCast: [{ k, bx, bz, side, seed: 7 }] }); }
        catch { continue; }
        if (!crowd.vig.kinds().includes(k)) continue;
        cast.add(k);
        for (let i = 1; i < 400; i++) {
          crowd.step(P, i * SIM_DT, [], { x: c.x, z: c.z }, [], { cars: [], parked: null, busy: new Set(), hour });
          if (i % 8 === 0) both(crowd, 0.5, i * SIM_DT, hour, `cast ${k} at ${bx},${bz}/${side}`);
        }
      }
    }
    const missed = want.filter((k) => !cast.has(k));
    // The clowns: one at a time, on the steepest street, in the road and on the pavement, lifting a
    // car and carrying it off.
    let clownParts = 0, worstClown = 0, lifts = 0, clownSheared = 0, worstHands = 0;
    {
      const st = G.streets[steep], cl = new Clowns(), C = cl as any, out: LiftDraw[] = [], outF: LiftDraw[] = [];
      const car = { kind: "sedan", color: 0xff0000, model: null, len: 4.5, width: 1.8, id: 3 };
      for (let i = 0; i <= 20; i++) {
        const s = st.len * i / 20, kerb = i % 2 === 1, q = G.streetPt(st.id, s, kerb ? st.half - 1.2 : 2), lift = i % 3, y = [0, 0.9, 1.72][lift];
        // (Clowns at the front and back of a 4.5 m car, as three a side stand. Each is drawn on the
        // car's own line, in the road or on the pavement as the test point is, so that it stays on
        // the street.)
        const clown = (sa: number, sb: number) => ({ sa, sb, kerb, d: 0, v: 0, spread: 0, x: q.x + Math.cos(q.h) * sa, z: q.z - Math.sin(q.h) * sa, h: q.h, px: 0, pz: 0, ph: q.h, phase: s, pphase: s, suit: 0xe8202a, trim: 0xf2c200, wig: 0xff5a00, shoes: 0xd01818, hat: null });
        // (Every fourth car is carried turned round on its carry frame, as one nose-first the other way is.)
        const bodies = [clown(-1.5, -1.2), clown(1.5, 1.2)], flip = i % 4 === 3 ? Math.PI : 0;
        for (const c of bodies) { c.px = c.x; c.pz = c.z; }
        const w = { id: 1, state: lift === 0 ? "in" : lift === 1 ? "lift" : "out", t: 0.5, car: 3, load: lift ? { car } : null, L: 4.5, W: 1.8, x: q.x, z: q.z, h: q.h, y, px: q.x, pz: q.z, ph: q.h, py: y, flip, ox: q.x, oz: q.z, mh: q.h, side: 1, pave: false, route: [q.x, q.z, q.x + 1, q.z], u: 0, clowns: bodies };
        C.waves = [w];
        C.ground = gr; cl.draw(viewH.clowns, 1, 0); cl.lifted(1, out);
        C.ground = FLAT; cl.draw(viewF.clowns, 1, 0); cl.lifted(1, outF);
        // (Each clown part, its feet among them, is lifted by the ground under the part itself.)
        const H = viewH.clowns, Fl = viewF.clowns;
        for (let j = 0; j < H.n; j++) {
          H.mesh.getMatrixAt(j, mh); Fl.mesh.getMatrixAt(j, mf);
          const e = mh.elements, g = gr.at(e[12], e[14]), err = Math.abs(e[13] - mf.elements[13] - g);
          clownParts++; worstClown = Math.max(worstClown, err);
          if (Math.abs(e[1] - mf.elements[1]) > 1e-4) clownSheared++;
          if (err > 0.01) { fail(`a clown at (${q.x.toFixed(1)}, ${q.z.toFixed(1)}): a part at (${e[12].toFixed(2)}, ${e[14].toFixed(2)}) lifted ${(e[13] - mf.elements[13]).toFixed(3)} m, ground ${g.toFixed(3)}`); break; }
        }
        if (lift) {
          // (The car's underside over each clown, less the ground under the clown, which lifts its
          // hands: the same on the hill as on the flat, within 1 cm.)
          lifts++;
          const L = out[0], Lf = outF[0];
          if (Lf.pitch !== 0) fail(`a lifted car on flat ground pitched ${Lf.pitch}`);
          for (const c of bodies) {
            const under = L.y + Math.tan(L.pitch) * c.sa * Math.cos(flip), d = under - Lf.y - gr.at(c.x, c.z);
            worstHands = Math.max(worstHands, Math.abs(d));
            if (Math.abs(d) > 0.01) fail(`a lifted car at (${L.x.toFixed(1)}, ${L.z.toFixed(1)}), ${lift === 1 ? "lifting" : "carried"}: over the clown at ${c.sa} m along it, ${(d * 100).toFixed(1)} cm off its height over flat ground`);
          }
        }
      }
    }
    // (The calls with the clowns at their most: two lots of seven a side, each clown three calls,
    // and each lot's load two, a car's or a carried person's.)
    const clownCalls = 2 * (14 * 3 + 2);
    (P as any).groundOf = own; P.climate = savedClimate;
    if (maxCalls + clownCalls > 600) fail(`street life makes up to ${maxCalls} ground calls a frame, and the clowns up to ${clownCalls} more`);
    // (A kind that needs a building, a door or a park beside it never fits a connector, which has
    // no lots: the kinds missed are reported.)
    if (cast.size < 10) fail(`only ${cast.size} vignette kinds cast on a climbing face (not ${missed.join(", ")})`);
    if (parts < 100000 || raisedParts < parts / 10 || sheared < parts / 20) fail(`only ${parts} street-life parts compared, ${raisedParts} above 0 and ${sheared} on a grade`);
    if (clownSheared < clownParts / 2) fail(`only ${clownSheared} of ${clownParts} clown parts sheared to the steepest street's grade`);
    extra.push(`10. ${parts} parts of the crowd and its vignettes on their ground (${raisedParts} of them above 0, ${sheared} sheared to a grade), the worst ${(worstPart * 1000).toFixed(2)} mm off; ${cast.size} kinds cast on climbing faces (${[...cast].join(", ")})${missed.length ? `, not ${missed.join(", ")}` : ""} in ${tried} tries; ${clownParts} clown parts within ${(worstClown * 1000).toFixed(2)} mm of the ground under each (${clownSheared} sheared to the grade) and ${lifts} lifted cars whose undersides over the clowns front and back are within ${(worstHands * 1000).toFixed(2)} mm of their height on flat ground; ground calls ${(sumCalls / frames).toFixed(0)} a frame on average and ${maxCalls} at most over ${frames} frames, ${clownCalls} more for the clowns at their most.`);
  }

  // 13. Stops, docks and the trucks on them.
  {
    const j0 = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: parseVisitSpec(`city=${ID}`) } }), J0 = j0 as any;
    let doors = 0, worstDoor = 0;
    for (const site of j0.sites) for (const model of Object.keys(DOCK_R) as TruckModel[]) {
      const D = J0.makeDockPlan({ kind: "pickup", site, job: 0, cargo: "pallets", units: 1 }, model);
      if (!D) continue;
      const d = D.geom.door, want = gr.at(d.lx, d.lz);
      doors++; worstDoor = Math.max(worstDoor, Math.abs(d.y - want));
      if (!(Math.abs(d.y - want) <= 1e-3)) fail(`dock at ${site.name} (${site.bx},${site.bz}) for a ${model}: door at ${d.y}, ground at its edge ${want}`);
      if (D.sign && Math.abs(D.sign.y - d.y - ((siteLayout(P, site.bx, site.bz) as { deep?: boolean }).deep ? DOCK_PLATFORM + 5.7 : CURB_H + 5.5)) > 1e-6) fail(`dock at ${site.name}: its sign is not lifted by the door's height`);
    }
    if (doors === 0) fail("no docks in Millbrook");   // (the comparisons are written to fail a NaN height too)
    const kit = new TruckKit(), names = Object.keys(SCENARIOS).filter((n) => n.startsWith("hill")), S = truckStats();
    let climbed = 0;
    for (const name of names) {
      const sc = SCENARIOS[name], v = sc.visits![0], n = (sc.start?.stop ?? 0) + 1;
      const j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: v } });
      let r: { stops: number; savedOnGrade: boolean };
      const graded = S.onGrade;
      try { r = playTrucks(name, j, gr, kit, fail, S, (stops, mode) => stops < n || mode === "dwell"); }   // (through the last stop's dwell)
      catch (e) { fail(`${name}: ${(e as Error).message}`); continue; }   // (a stop the town no longer has)
      if (r.stops < n) fail(`${name}: reached only ${r.stops} of ${n} stops`);
      // (A scenario played wholly on the level foot has no grade to be saved on.)
      if (S.onGrade > graded) { climbed++; if (!r.savedOnGrade) fail(`${name}: the truck stood on a grade but was never saved there`); }
    }
    const { frames, worstRoot, axlePts, worstAxle, worstMid, worstPin, worstLift, onGrade, dwells, others, worstOther, saves, fxN } = S;
    if (axlePts === 0) fail("no tractor-trailer among the hill scenarios");
    if (climbed < 5) fail(`only ${climbed} hill scenarios stood on a grade`);
    extra.push(`13. ${doors} dock doors, the worst ${(worstDoor * 1000).toFixed(2)} mm off the ground; ${names.length} scenarios (${climbed} of them on a grade), ${frames} frames, the truck within ${(worstRoot * 1000).toFixed(2)} mm of pathY, ${onGrade} on a grade; ${axlePts} trailer axle points within ${(worstAxle * 1000).toFixed(2)} mm of the ground on lifts up to ${(worstLift * 100).toFixed(1)} cm, the tandem's middle within ${(worstMid * 1000).toFixed(2)} mm, the kingpin within ${(worstPin * 1000).toFixed(3)} mm of the fifth wheel; ${dwells} dwell frames level; ${others} frames of a second truck within ${(worstOther * 1000).toFixed(2)} mm; ${saves} saves on a grade loaded back; ${fxN} frames of the dock lip at its door.`);
  }

  // 15. A tractor-trailer turning right and left into and out of the steepest street, up it and down
  // it, from and onto each level street at its two ends, its trailer swung as the journey swings it
  // (journey.ts hitchStep) and stood as longday.ts stands it (Truck.standOn): every wheel of the
  // trailer on both sides, and its tandem's middle, on the ground within 3 cm.
  {
    const cs = G.streets[steep], lo = gr.node(cs.n0) < gr.node(cs.n1) ? cs.n0 : cs.n1, hi = lo === cs.n0 ? cs.n1 : cs.n0;
    const face = (st: number, from: number) => G.dedgeFrom(st * 2) === from ? st * 2 : st * 2 + 1;   // (street st's face leaving node `from`)
    const level = (n: number) => G.nodes[n].arms.filter((a) => a.street !== steep && gr.node(G.streets[a.street].n0) === gr.node(G.streets[a.street].n1) && G.streets[a.street].inCity).map((a) => a.street);
    const up = face(steep, lo), truck = new Truck(new TruckKit(), "tractor", null), q = {} as Pose, wb = truck.wheelbase;
    let runs = 0, frames = 0, worstAxle = 0, worstMid = 0, worstPin = 0, worstRoll = 0, turns = "";
    for (const [n0, n1, climb] of [[lo, hi, up], [hi, lo, up ^ 1]] as const) for (const a of level(n0)) for (const b of level(n1)) {
      const d = face(a, G.streets[a].n0 === n0 ? G.streets[a].n1 : G.streets[a].n0), goal = face(b, n1);
      const r = planRoute(G, d, G.faceLen(d) / 2, [{ d: goal, after: G.faceLen(goal) / 2 }], 6000, (e) => G.drivable(e));
      if (!r || !r.edges.includes(climb)) { fail(`15: no route from street ${a} up or down street ${steep} onto street ${b}`); continue; }
      r.wide = true;   // (as the journey routes a tractor-trailer)
      runs++;
      const path = new Path(G, r), turn = (e0: number, e1: number) => { const h0 = G.nodes[G.dedgeTo(e0)], hIn = Math.atan2(-(h0.z - G.nodes[G.dedgeFrom(e0)].z), h0.x - G.nodes[G.dedgeFrom(e0)].x), n2 = G.nodes[G.dedgeTo(e1)], hOut = Math.atan2(-(n2.z - h0.z), n2.x - h0.x); return Math.atan2(Math.sin(hOut - hIn), Math.cos(hOut - hIn)) > 0 ? "L" : "R"; };
      turns += `${climb === up ? "up" : "down"} ${turn(d, climb)}${turn(climb, goal)} `;
      let hy = 0, x0 = 0, z0 = 0, h0 = 0;
      for (let sv = 0; sv <= path.length; sv += 8 * SIM_DT) {
        path.peek(sv, q);
        // (hitchStep: the trailer's axles dragged along the line to the kingpin.)
        if (sv > 0) {
          const th0 = h0 + hy, kx0 = x0 + Math.cos(h0) * FIFTH_WHEEL, kz0 = z0 - Math.sin(h0) * FIFTH_WHEEL;
          const ax = kx0 - Math.cos(th0) * KINGPIN_TO_AXLES, az = kz0 + Math.sin(th0) * KINGPIN_TO_AXLES;
          const kx = q.x + Math.cos(q.h) * FIFTH_WHEEL, kz = q.z - Math.sin(q.h) * FIFTH_WHEEL, th = Math.atan2(-(kz - az), kx - ax);
          hy = THREE.MathUtils.clamp(Math.atan2(Math.sin(th - q.h), Math.cos(th - q.h)), -1.4, 1.4);
        }
        x0 = q.x; z0 = q.z; h0 = q.h;
        const y = path.yAt(sv), s1 = Math.min(sv + wb, path.length), grade = s1 - sv > 0.5 ? (path.yAt(s1) - y) / (s1 - sv) : path.gradeAt(sv);
        truck.follow(q.x, q.z, q.h, q.k, 0);
        truck.trailerYaw = hy;
        truck.standOn(y, grade, gr);
        truck.poseTrailer();
        truck.root.updateMatrixWorld(true);
        frames++;
        worstPin = Math.max(worstPin, kingpinOff(truck)); worstRoll = Math.max(worstRoll, Math.abs(truck.trailerRoll));
        let bad = "";
        trailerContacts(truck, gr, (mid, x, z, dd) => {
          if (mid) worstMid = Math.max(worstMid, dd); else worstAxle = Math.max(worstAxle, dd);
          if (dd > 0.03 && !bad) bad = `${mid ? "the tandem's middle" : "a trailer wheel"} at (${x.toFixed(1)}, ${z.toFixed(1)}) ${(dd * 100).toFixed(1)} cm off the ground`;
        });
        if (bad) { fail(`15: ${climb === up ? "up" : "down"} street ${steep} from street ${a} onto ${b}, ${sv.toFixed(1)} m along, the trailer swung ${hy.toFixed(2)}: ${bad}`); break; }
      }
    }
    if (runs < 4) fail(`15: only ${runs} turning runs at street ${steep}`);
    extra.push(`15. ${runs} runs turning into and out of ${G.streets[steep].name} (street ${steep}, ${(climbs[0].g * 100).toFixed(1)}%: ${turns.trim()}), ${frames} frames: the trailer's wheels within ${(worstAxle * 1000).toFixed(2)} mm of the ground, its tandem's middle within ${(worstMid * 1000).toFixed(2)} mm, rolled up to ${(worstRoll * 180 / Math.PI).toFixed(2)}°, the kingpin within ${(worstPin * 1000).toFixed(3)} mm of the fifth wheel.`);
  }

  // 14. The camera's view of the ground.
  {
    const UV = (() => ({ u0: 0, v0: 0, u1: 1, v1: 1 })) as unknown as (t: string, st: unknown) => ReturnType<SignAtlas["uv"]>;
    P.climate = flatP.climate = { season: "autumn", weather: "clear", snowCover: false };
    const GM = new THREE.MeshBasicMaterial(), SM = new THREE.MeshBasicMaterial(), LM = new THREE.MeshBasicMaterial();
    const hillMap = new OcclusionMap(), flatMap = new OcclusionMap();
    // (The ring's highest point, on a 6 m grid round the town, and the rim straight in from it.)
    let pk = { x: 0, z: 0, y: -1 };
    const { x0: bx0, z0: bz0, x1: bx1, z1: bz1 } = G.bounds;
    for (let x = bx0 - 200; x <= bx1 + 200; x += 6) for (let z = bz0 - 200; z <= bz1 + 200; z += 6) { const y = gr.ring(x, z); if (y > pk.y) pk = { x, z, y }; }
    const rim = (gr as unknown as { rim: number[] }).rim;   // (the town's square, which the ring rises from)
    const rimX = Math.min(Math.max(pk.x, rim[0]), rim[2]), rimZ = Math.min(Math.max(pk.z, rim[1]), rim[3]);
    const outX = pk.x === rimX ? 0 : Math.sign(pk.x - rimX), outZ = pk.z === rimZ ? 0 : Math.sign(pk.z - rimZ);
    const tiles = new Set<string>();
    const addTile = (x: number, z: number) => tiles.add(`${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`);
    const climbing = G.streets.filter((st) => st.inCity && gr.node(st.n0) !== gr.node(st.n1));
    for (const st of climbing) for (let s = 0; s <= st.len; s += 10) { const p = G.facePt(st.id * 2, s, -st.half); for (const dx of [-BLOCK, 0, BLOCK]) for (const dz of [-BLOCK, 0, BLOCK]) addTile(p.x + dx, p.z + dz); }
    for (let d = -20; d <= 260; d += 10) for (const w of [-BLOCK, 0, BLOCK]) addTile(rimX + outX * d + outZ * w, rimZ + outZ * d + outX * w);
    // (And the tiles that draw the blocks over them: flat Millbrook draws an open hillside's trees with
    // its block, the hill town with the tile each stands in.)
    for (const k of [...tiles]) { const [cx, cz] = k.split(",").map(Number), l = G.homesOver(cx, cz); for (let i = 0; i < l.length; i += 2) tiles.add(`${l[i]},${l[i + 1]}`); }
    let calls = 0, flatCalls = 0, cells = 0, hillMs = 0, flatMs = 0, worstMs = 0;
    const counted = (g: Ground, flatOne: boolean) => new Proxy(g, { get(t, k) { const v = (t as any)[k]; return k === "at" ? (x: number, z: number) => { if (flatOne) flatCalls++; else calls++; return (v as Ground["at"]).call(t, x, z); } : v; } }) as Ground;
    const hc = counted(gr, false), fc = counted(FLAT, true);
    for (const key of tiles) {
      const [cx, cz] = key.split(",").map(Number);
      for (const [plan, map, g] of [[P, hillMap, hc], [flatP, flatMap, fc]] as const) {
        const r = cityBatches(plan, cx, cz, UV), grp = new THREE.Group();
        DC.plates?.discard();
        for (const [b, m] of [[r.ground, GM], [r.solid, SM], [r.lamps, LM]] as const) { const mesh = b.build(m); if (mesh) grp.add(mesh); }
        const c0 = calls, t0m = performance.now(), f = map.add(grp, cx * BLOCK, cz * BLOCK, [GM], "", g, BLOCK), ms = performance.now() - t0m;
        grp.traverse((o: any) => o.geometry?.dispose());
        if (plan === P) {
          hillMs += ms; worstMs = Math.max(worstMs, ms);
          if (!f) { fail(`tile ${key}: no occlusion field in the hill town`); continue; }
          cells += f.nx * f.nz;
          if (calls - c0 > f.nx * f.nz) fail(`tile ${key}: ${calls - c0} ground calls for ${f.nx * f.nz} cells`);
        } else flatMs += ms;
      }
    }
    if (flatCalls) fail(`mapping flat Millbrook asked the ground ${flatCalls} times`);
    // (No false wall: tall in the hill town, low in flat Millbrook, where the ground is level
    // across the cell and the cell beside it.)
    let tallCells = 0, falseWalls = 0, lost = 0;
    const walls: string[] = [];
    for (const key of tiles) {
      const [cx, cz] = key.split(",").map(Number);
      for (let x = cx * BLOCK + 1; x < (cx + 1) * BLOCK; x += 2) for (let z = cz * BLOCK + 1; z < (cz + 1) * BLOCK; z += 2) {
        const g = gr.at(x, z), hillTall = hillMap.heightAt(x, z) - hillMap.groundAt(x, z) >= 0.9, flatTall = flatMap.heightAt(x, z) >= 0.9;
        if (Math.abs(hillMap.groundAt(x, z) - Math.fround(g)) > 1e-6) fail(   // (the map holds single floats)
          `(${x}, ${z}): the map's ground ${hillMap.groundAt(x, z)}, the ground ${g}`);
        if (hillTall) tallCells++;
        if (!hillTall && flatTall) lost++;
        if (!hillTall || flatTall) continue;
        let step = 0;
        for (const dx of [-2, -1, 0, 1, 2]) for (const dz of [-2, -1, 0, 1, 2]) step = Math.max(step, Math.abs(gr.at(x + dx, z + dz) - g));
        if (step > 0.3) continue;
        falseWalls++;
        if (walls.length < 5) walls.push(`(${x}, ${z}) ${(hillMap.heightAt(x, z) - g).toFixed(2)} m`);
      }
    }
    if (falseWalls) fail(`${falseWalls} cells mapped tall over level ground in the hill town and low in flat Millbrook: ${walls.join(", ")}`);
    // (Up each climbing street from 1.2 m over its foot, through the sag, and down it from 1.2 m
    // over its top, over the crest, in both lanes: in view 20 m and 40 m on.)
    const A = new THREE.Vector3(), B = new THREE.Vector3();
    let lines = 0, worstLine = 0, worstFlat = 0, groundHid = 0;
    for (const st of climbing) for (const fromTop of [false, true]) {
      const m0 = G.faceA0(st.id * 2), m1 = G.faceEndMouth(st.id * 2), up = (gr.node(st.n1) > gr.node(st.n0)) !== fromTop;
      const foot = up ? m0 : st.len - m1, dir = up ? 1 : -1;
      for (const along of [20, 40]) {
        const s1 = foot + dir * along;
        if (s1 < 0 || s1 > st.len) continue;
        for (const lane of [-2.5, 2.5]) {
          const pa = G.facePt(st.id * 2, foot, -st.half + lane), pb = G.facePt(st.id * 2, s1, -st.half + lane);
          A.set(pa.x, gr.street(st.id, foot) + 1.2, pa.z); B.set(pb.x, gr.street(st.id, s1) + 1.5, pb.z);
          const hb = hillMap.blocked(A, B, []);
          for (let s = 0.5, L = A.distanceTo(B); s < L - 0.7; s += 0.8) { const u = s / L; if (hillMap.groundAt(A.x + (B.x - A.x) * u, A.z + (B.z - A.z) * u) > A.y + (B.y - A.y) * u) { groundHid++; break; } }
          A.y = 1.2; B.y = 1.5;
          const fb = flatMap.blocked(A, B, []);
          lines++; worstLine = Math.max(worstLine, hb - fb); worstFlat = Math.max(worstFlat, fb);
          // (Signal arms and lamp heads over the street hide a cell or two in both towns; the line
          // samples them a little differently on a grade, so a cell's worth of cover is noise.)
          if (hb > fb + 0.3) fail(`${st.name} (street ${st.id}): ${along} m ${fromTop ? "down from its top" : "up from its foot"}, ${(hb * 100).toFixed(0)}% hidden, ${(fb * 100).toFixed(0)}% in flat Millbrook`);
        }
      }
    }
    if (groundHid) fail(`${groundHid} lines up climbing streets hidden by the ground itself`);
    // (The rim road seen from the country behind the ring's highest hill.)
    const C = new THREE.Vector3(pk.x + outX * 60, 0, pk.z + outZ * 60), R = new THREE.Vector3(rimX - outX * 4, 1.8, rimZ - outZ * 4);
    C.y = gr.at(C.x, C.z) + 1.2;
    const ringHid = hillMap.blocked(C, R, []), ringFlat = flatMap.blocked(C.clone().setY(1.2), R, []);
    if (pk.y < 5 || ringHid < 0.9 || ringFlat > 0.1) fail(`the ring's highest hill, ${pk.y.toFixed(1)} m at (${pk.x}, ${pk.z}), hides the rim ${(ringHid * 100).toFixed(0)}% (${(ringFlat * 100).toFixed(0)}% in flat Millbrook)`);
    // (Each truck's occluder box over its own ground; a flat city's over the street's, as before.)
    const dir7 = new Director(new THREE.PerspectiveCamera(), 1) as any, kit7 = new TruckKit(), tk = new Truck(kit7, "box26", null);
    tk.root.position.set(pk.x, 8, pk.z);
    const jP = { plan: P } as unknown as Journey, jF = { plan: flatP } as unknown as Journey;
    const topHill = dir7.truckBoxes({ journey: jP, truck: tk, other: null, dt: 0 })[0].top, topFlat = dir7.truckBoxes({ journey: jF, truck: tk, other: null, dt: 0 })[0].top;
    if (topHill !== 8 + 3.8 || topFlat !== 3.8) fail(`a truck 8 m up has its occluder box's top at ${topHill} in the hill town, ${topFlat} in a flat city`);
    extra.push(`14. ${tiles.size} tiles mapped: ${calls} ground calls for ${cells} cells, none in flat Millbrook; ${(hillMs / tiles.size).toFixed(1)} ms a tile (at most ${worstMs.toFixed(1)}) against ${(flatMs / tiles.size).toFixed(1)} ms flat; ${tallCells} tall cells, ${falseWalls} over level ground that flat Millbrook has low (${walls.join(", ")}), ${lost} tall only in flat Millbrook (its bounding boxes); ${lines} lines up and down ${climbing.length} climbing streets, none by the ground, hidden at most ${(worstLine * 100).toFixed(0)} points more than in flat Millbrook (${(worstFlat * 100).toFixed(0)}% at most there); the ring's highest hill, ${pk.y.toFixed(1)} m at (${pk.x}, ${pk.z}), hides the rim ${(ringHid * 100).toFixed(0)}%; a truck's box stands on its ground.`);
  }

  // 7. The microbench. Its allocations are V8's sampling heap profiler's count of what `at` and the
  // functions it calls allocate, the collected objects included. (V8 boxes a double that crosses a
  // call it has not inlined: the bench's own arguments, which the count leaves out, and `at`'s
  // result where it is not a whole number (on a climbing street, a lot beside one, or the field), which it keeps
  // at 16 bytes a box. The check allows that box on each such result and a quarter byte a call of
  // sampling noise; an object made on every call, at 12 bytes or more, exceeds it.)
  const insp = hlProc.getBuiltinModule("node:inspector");
  // (The height field's samples.)
  const fieldBytes = gr.grid?.h.byteLength ?? 0;
  if (fieldBytes > 1_100_000) fail(`the height field holds ${fieldBytes} bytes`);
  const NPT = 1_000_000, M = 300, pts = new Float64Array(NPT * 2);
  for (let i = 0; i < NPT; i++) { pts[2 * i] = x0 - M + (x1 - x0 + 2 * M) * next(); pts[2 * i + 1] = z0 - M + (z1 - z0 + 2 * M) * next(); }
  const bench = (g: Ground) => { let s = 0; for (let i = 0; i < NPT; i++) s += g.at(pts[2 * i], pts[2 * i + 1]); return s; };
  bench(gr); bench(gr);   // (warm up)
  let boxed = 0; for (let i = 0; i < NPT; i++) if (!Number.isInteger(gr.at(pts[2 * i], pts[2 * i + 1]))) boxed++;
  // (The least of three timed runs, in µs a call, reported only. The bench reads about 0.1 µs on an
  // idle dev machine and about 0.26 µs under `make check`'s parallel load.)
  const timed = (run: () => number) => { let best = Infinity, s = 0; for (let k = 0; k < 3; k++) { const t = performance.now(); s = run(); best = Math.min(best, (performance.now() - t) * 1000 / NPT); } return [best, s]; };
  const [us, sum] = timed(() => bench(gr));
  // (And over points in the sloped blocks alone, which read the height field.)
  const dpts = new Float64Array(NPT * 2);
  for (let i = 0, k = 0; i < NPT; k++) { const x = pts[2 * (k % NPT)] + (k >= NPT ? next() : 0), z = pts[2 * (k % NPT) + 1]; const B = G.blockAt(x, z); if (B && gr.sloped(B.id)) { dpts[2 * i] = x; dpts[2 * i + 1] = z; i++; } }
  const dbench = () => { let s = 0; for (let i = 0; i < NPT; i++) s += gr.at(dpts[2 * i], dpts[2 * i + 1]); return s; };
  dbench();
  const [dus] = timed(dbench);
  const ses = new insp.Session();
  ses.connect();
  ses.post("HeapProfiler.startSampling", { samplingInterval: 64, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }, () => {
    bench(gr);
    ses.post("HeapProfiler.stopSampling", (_e: unknown, r: any) => {
      // (Bytes in `at`'s frames: every node under a frame named "at" whose caller is the bench.)
      let own = 0;
      const walk = (n: any, inAt: boolean, parent: string) => {
        const now = inAt || (n.callFrame.functionName === "at" && parent === "bench");
        if (now) own += n.selfSize;
        for (const c of n.children) walk(c, now, n.callFrame.functionName);
      };
      walk(r.profile.head, false, "");
      ses.disconnect();
      const perCall = own / NPT;
      // (What a call looks at: each block it tests the point against, street it projects the point onto
      // and junction it measures to, counted through a stand-in for the ground's graph. Millbrook has 153
      // blocks, 370 streets and 218 junctions, and a call looks at 1.4 of them by mean and 18 at most.
      // It is counted last: the stand-in slows `at` and makes it allocate.)
      const AT_MEAN = 3, AT_MOST = 30, NCOUNT = 100_000;
      const looks = (p: Float64Array) => {
        let n = 0, all = 0, most = 0;
        const seen = <T extends object>(list: T) => new Proxy(list, { get(t, k) { if (typeof k === "string" && k >= "0" && k <= "9~") n++; return Reflect.get(t, k); } });
        const ground = gr as any, G0 = ground.G, project = ground.project;
        ground.G = Object.create(G0, { nodes: { value: seen(G0.nodes) }, blocks: { value: seen(G0.blocks) } });
        ground.project = function (...a: unknown[]) { n++; return project.apply(this, a); };
        for (let i = 0; i < NCOUNT; i++) { n = 0; gr.at(p[2 * i], p[2 * i + 1]); all += n; most = Math.max(most, n); }
        ground.G = G0; delete ground.project;
        return { mean: all / NCOUNT, most };
      };
      const look = looks(pts), dlook = looks(dpts);
      for (const [l, where] of [[look, ""], [dlook, " in the sloped blocks"]] as const) if (!(l.mean > 0 && l.mean <= AT_MEAN && l.most <= AT_MOST)) fail(`ground.at looks at ${l.mean.toFixed(2)} blocks, streets and junctions a call${where}, ${l.most} at most`);
      if (perCall > 16 * boxed / NPT + 0.25) fail(`ground.at allocates ${perCall.toFixed(2)} bytes a call, more than boxing its ${boxed} fractional results`);
      console.log([
        `hills: ${ID} checked in ${((Date.now() - t0) / 1000).toFixed(0)} s.`,
        `1. Every format-1 catalogue city holds FLAT.`,
        `2-3. ${G.nodes.length} junctions; steepest grade ${(steepest * 100).toFixed(2)}%.`,
        `4. ${hill.keys.length} deliverable blocks, ${hill.tractor.length} to a tractor-trailer, ${flat.goals.size} goal classes compared; tractor-trailer kerb stops at ${[...tractorAt].sort((a, b) => a - b).join(", ")} m; ${doored} of them with a box truck's stop at a front door.`,
        `5. ${footprints} footprints, the widest spanning ${(worst * 1000).toFixed(3)} mm, of them ${fixed} fixed goals (stands, garages, rental lots) and ${docks} docks; ${sites} site blocks and their streets.`,
        `6. ${slopedN} sloped blocks on the height field; ${lots} lots, ${lotPts} points on them outside their buildings, ${terraced} standing above their block's base; ${pairs} pairs 5 cm apart off the blocks, the largest step ${(jump * 1000).toFixed(2)} mm.`,
        `7. The height field holds ${fieldBytes} bytes of samples. ground.at: ${us.toFixed(3)} µs a call over ${NPT} points (sum ${sum.toFixed(0)}), ${dus.toFixed(3)} µs in the sloped blocks alone; it looks at ${look.mean.toFixed(2)} blocks, streets and junctions a call (${look.most} at most), ${dlook.mean.toFixed(2)} (${dlook.most}) in the sloped blocks; ${(boxed / NPT * 100).toFixed(1)}% of results not whole; it allocates ${(own / 1024).toFixed(0)} kB over the run, ${perCall.toFixed(2)} bytes a call.`,
        ...extra,
        codec,
        `16. Millbrook's field is 0 at all ${edge16} edge samples, and within ${(worstRim16 * 1000).toFixed(2)} mm of the ring at ${rim16} points past the rim.`,
      ].join("\n"));
      if (fails.length) { console.error(`FAIL (${fails.length}):\n${fails.join("\n")}`); hlProc.exit(1); }
      console.log("PASS");
    });
  });
}
