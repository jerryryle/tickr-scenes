// The journey simulation drives the truck through the city from job to job, reversing into
// loading docks, swapping trucks at Ryder rental lots and moving on to a new city every ~30
// minutes; the camera director films it, and the crew (the driver and a dock worker) does the
// work at each stop.
import { setWorldBytes } from "./worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import * as THREE from "three@0.187.0";
import { keepMaterialWarm } from "./geom.ts";
import { hash2 } from "./rng.ts";
import { readConfig, settingsOff } from "./env.ts";
import { DEBUG_AT, DEBUG_BLOCK, DEBUG_SEED, DEBUG_VISIT, DEBUG_CAMLOG, DEBUG_MEMLOG, DEBUG_SCENARIO, DEBUG_SCRUBTEST, DEBUG_SKIP_MINUTES, DEBUG_STOP, DEBUG_STOP_LEAD, DEBUG_VIEW } from "./debug.ts";
import { parseVisitSpecs } from "./visits.ts";
import { SCENARIOS } from "./scenarios.ts";
import { captureCanvasClass } from "./canvas.ts";
import { ChunkStreamer, disposeTree } from "./chunks.ts";
import type { ChunkBuild } from "./chunks.ts";
import { OCCLUSION } from "./occlusion.ts";
import { applyCutaway, applyDriverSpot, updateCutaway, updateDriverSpot } from "./cutaway.ts";
import { Engine } from "./engine.ts";
import { applySketchTone } from "./sketch.ts";
import { THEME_BUILDS } from "./themebuild.ts";
import { applyLampGlow, applyLampLight, Atmosphere, HEAD_LIGHTS, HEAD_Y, INTERIOR_LIGHT, updateHeadDirs, updateLampLights } from "./atmosphere.ts";
import { LAMPS_ON } from "./nightlight.ts";
import { applyPaintTint } from "./cars.ts";
import { Hud } from "./hud.ts";
import { PuffSystem } from "./puffs.ts";
import { keepStrapsWarm, Truck, TruckKit } from "./truck.ts";
import type { TruckModel } from "./truckspec.ts";
import { makeFacadeMaterial, setFacadeAtlas } from "./facade.ts";
import { paintFacadeAtlas } from "./facadeart.ts";
import { makeLampMaterial, setSignalPreempt, setSignalTime } from "./signallamps.ts";
import { realSeason, startClock, weatherMix } from "./climate.ts";
import { kerbDoors, makeCityChunkBuilder, parkedObstacles, pavementObstacles } from "./city.ts";
import { cityDistance } from "./citylimits.ts";
import { applyCraftPaper } from "./city-popup/popup-craft.ts";
import { BLOCK, RING } from "./grid.ts";
import type { CityMaterials } from "./city.ts";
import { siteLayout } from "./facilities.ts";
import { ATLAS_UPLOAD, marquee, plateAtlas, signAtlas } from "./signs.ts";
import { CARGO_BY_ID, TRUCK_SLOTS } from "./cargo.ts";
import { smooth } from "./route.ts";
import type { Pose } from "./route.ts";
import { ARRIVE_LEN, BORE_H, BORE_HALF, CountryRoad } from "./country.ts";
import { BIOME_OF } from "./biomes.ts";
import { Journey } from "./journey.ts";
import type { Mode } from "./journey.ts";
import { Director } from "./director.ts";
import { Crew } from "./crew.ts";
import { DockFx, FrontDoorFx } from "./dockfx.ts";
import { FleetBaker } from "./fleet.ts";
import { COUNTRY_CLEAR, CountryWorld, TRUCK_STOP_MODELS, truckStopLooks } from "./countryworld.ts";
import { ElevatedReach } from "./elevated.ts";
import { Monorail } from "./monorail.ts";
import { FreewayReach, FreewayTraffic, HeadSpots } from "./freeway.ts";
import { Frame, FW_TIP } from "./freewaygeom.ts";
import { Backdrop } from "./backdrop.ts";
import { Traffic } from "./traffic.ts";
import { TrafficView } from "./trafficview.ts";
import { Crowd } from "./crowd.ts";
import { CrowdView } from "./crowdview.ts";
import { recordSkipped } from "./snap.ts";
import { Ambient } from "./ambient.ts";
import { Blimp } from "./blimp.ts";
import { SeaLife } from "./sealife.ts";
import { applySetts, SETT_WET } from "./city-victorian/victorian-street.ts";
import { applyCandyPaving } from "./city-storybook/storybook-street.ts";
import { applyModernPaving } from "./paving.ts";
import { FIG_STYLE } from "./bodies.ts";
import { parkedLook } from "./styles.ts";
import { THEMES } from "./theme.ts";
import type { PresPart, SceneParts } from "./parts.ts";
import { TestViews } from "./testviews.ts";
import { SEA_FAR, TownSea } from "./sea.ts";
import { StreetLife } from "./life.ts";
import { watchedVignette } from "./vignettes.ts";
import type { LifeFocus } from "./life.ts";
import { popupBlocks } from "./citypopup.ts";

const STREAM_RADIUS = 3;
// City chunks that leave the view are kept (ChunkStreamer's cache) up to this much geometry
// (about as much again in GPU buffers), so streets driven again come straight back, and the
// cells round the truck's route are built ahead into it. Kept chunks hold their sign and plate
// slots, so the cache sheds its oldest when either atlas runs low.
const CHUNK_CACHE_BYTES = 512e6;
const SIGN_RESERVE = 64, PLATE_RESERVE = 48;
const FLEET_MS = 2;   // the fleet's templates are baked ahead for about this long a frame (fleet.ts FleetBaker.work)
const FORK_SPOT_RADIUS = 1.8;   // the spotlight on the forklift in a docked trailer (m): it and its load, from the side
// Prefetch: the cells within STREAM_RADIUS of the route ahead (sampled every PREFETCH_STEP m) and
// round the next stops, at most PREFETCH_MAX of them.
const PREFETCH_STEP = 20, PREFETCH_MAX = 320, PREFETCH_STOPS = 3, ENTRY_PREFETCH = 3;   // ENTRY_PREFETCH: blocks on in from the gate built coming in to town
const TOUR_VIEW = DEBUG_VIEW !== "" && DEBUG_VIEW !== "scrub" && DEBUG_VIEW !== "countryTop" && DEBUG_VIEW !== "rear" && DEBUG_VIEW !== "door" && DEBUG_VIEW !== "yard" && DEBUG_VIEW !== "dock" && DEBUG_VIEW !== "dockIn" && DEBUG_VIEW !== "dockSide" && DEBUG_VIEW !== "siteEdge" && DEBUG_VIEW !== "jam" && DEBUG_VIEW !== "top" && !DEBUG_VIEW.startsWith("crew");   // test renders with a tour camera

export default function createScene({ sys, env, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (every city and road, packed: worlddata.ts)
  const cfg = readConfig(env);
  if (DEBUG_SEED) cfg.seed = DEBUG_SEED >>> 0;   // (a test render's seed, over the env's)
  let engine: Engine, streamer: ChunkStreamer, hud: Hud;
  let puffs: PuffSystem, kit: TruckKit, fleet: FleetBaker, truck: Truck, journey: Journey, mats: CityMaterials, director: Director, crew: Crew, dockFx: DockFx, frontDoor: FrontDoorFx;
  let other: Truck | null = null;
  const backdrop = new Backdrop();
  let seekMs = 0;   // the last seek's cost (debug HUD)
  let worldOff: [number, number] | null = null;   // (worldOffset's, taken afresh after each move of the world and each city built)
  let traffic: Traffic, trafficView: TrafficView, crowd: Crowd, crowdView: CrowdView, ambient: Ambient, blimp: Blimp, seaLife: SeaLife, countryWorld: CountryWorld, elevatedReach: ElevatedReach, monorail: Monorail;
  let freewayReach: FreewayReach, cityCars: FreewayTraffic, roadCars: FreewayTraffic;
  let roadFrame: { road: CountryRoad; F: Frame } | null = null;
  let atmosphere: Atmosphere;
  // (The parts the themes and the test views draw on: parts.ts.)
  const parts: SceneParts = {
    get engine() { return engine; }, get backdrop() { return backdrop; }, get atmosphere() { return atmosphere; }, get journey() { return journey; },
    get truck() { return truck; }, get other() { return other; }, get traffic() { return traffic; }, get trafficView() { return trafficView; }, get crowd() { return crowd; }, get ambient() { return ambient; }, get monorail() { return monorail; },
    get crew() { return crew; }, get streamer() { return streamer; }, get focus() { return focus; }, worldOffset: () => worldOffset(),
  };
  const views = new TestViews(parts);
  let sea: TownSea;
  let roadShown: CountryRoad | null = null;
  const skyTmp = new THREE.Color(), skyTmp2 = new THREE.Color();
  const headSpots = new HeadSpots();   // (the headlight slots' candidates, reused every frame)
  let memLogSlot = -1;
  let baked = false, cityShown = -1, tabletKey = "";
  let lastMode: Mode | "" = "";
  const focus = new THREE.Vector3(), aheadDir = { x: 0, z: 0 };
  const pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  const spotSeat = new THREE.Vector3(), spotChest = new THREE.Vector3();
  let base = 0, scrubPrev = 0;          // journey time at scene time 0
  let lastX = NaN, lastZ = 0;   // the truck's last rendered position, for wheel travel



  let fleetRoad: CountryRoad | null = null;   // (the road whose truck stops' templates are queued: prepareNextCity)
  let cityGround: Record<"modern" | "setts" | "candy", THREE.Material>;   // (the city's blocks' ground, by the paving it adds: setup)
  // The next city, ahead of the hand-over, a few pieces of it a frame, so no one frame does it all:
  // its street graph (Journey.prepareNext), then its sea and the life on it. (buildCity takes them
  // in; all pure functions of the seed, so when they are built changes nothing else.)
  function prepareNextCity() {
    // (The fleet's templates for the road ahead's truck stops and the next city, baked ahead: fleet.ts.)
    const ex = journey.exitRoadAhead;
    if (ex && ex !== fleetRoad) { fleetRoad = ex; for (const [toon, carriage, atomic] of truckStopLooks(ex)) for (const m of TRUCK_STOP_MODELS) fleet.ahead(m, toon, carriage, atomic); }
    const P = journey.prepareNext(2);
    if (!P) return;
    { const L = parkedLook(P.style); fleet.aheadCity(L.toon, L.carriage, L.atomic, L.popup); }
    if (!sea.prepare(P)) return;
    seaLife.prepare(P, 1);
  }
  function buildCity() {
    worldOff = null;
    streamer?.clear();
    sea.build(journey.plan);
    seaLife.build(journey.plan);
    FIG_STYLE.theme = journey.plan.style.theme?.id ?? null;
    const { toon, carriage, atomic, popup } = parkedLook(journey.plan.style);
    if (trafficView) { trafficView.ryderToon = toon; trafficView.ryderCarriage = carriage; trafficView.ryderAtomic = atomic; }
    const dockOf = (bx: number, bz: number) => { const L = siteLayout(journey.plan, bx, bz); return L.kind === "dock" ? L : null; };
    for (const th of THEMES) th.city?.(journey.plan, dockOf);   // (each theme's landmark: theme.ts)
    engine.seaFar = journey.plan.outline.sea === null ? 0 : SEA_FAR;
    engine.setSky(journey.plan.style.sky);
    // (Already up on the road in, as the town's skyline rose: backdropState.)
    if (backdrop.built !== `${journey.plan.style.id}/${journey.st.citySeed}`) backdrop.build(journey.plan.style, journey.st.citySeed);
    // Each chunk's tall parts go into the occlusion map the camera consults (occlusion.ts).
    fleet.aheadCity(toon, carriage, atomic, popup);
    // (A themed city's ground draws its own paving, and the sketch city has materials of its own:
    // themebuild.ts ThemeBuild.groundPaving, chunkMaterials.)
    const theme = journey.plan.style.theme, TB = theme ? THEME_BUILDS[theme.id] : null;
    const chunkMats = TB?.chunkMaterials?.(mats.lamp) ?? { ...mats, ground: cityGround[TB?.groundPaving ?? "modern"] };
    const build = makeCityChunkBuilder(chunkMats, journey.plan, (st) => fleet.build(toon || carriage || atomic ? st.map((x) => ({ ...x, toon, carriage, atomic })) : st, popup));
    const withOcclusion = function* (cx: number, cz: number): ChunkBuild {
      const g = yield* build(cx, cz);
      // (The block holds its sign slots and lamp sites from here: dropped at this yield, as
      // ChunkStreamer.clear does, it hands them back.)
      let dropped = true;
      try { yield; dropped = false; } finally { if (dropped && g) disposeTree(g); }
      if (g) {
        const f = OCCLUSION.add(g, cx * BLOCK, cz * BLOCK, [chunkMats.ground], "city"), u = g.userData;
        const prev = u.onDispose, stash = u.onStash, restore = u.onRestore;
        u.onDispose = () => { prev?.(); OCCLUSION.remove(f); };
        u.onStash = () => { stash?.(); OCCLUSION.remove(f); };
        u.onRestore = () => { restore?.(); OCCLUSION.restore(f); };
      }
      return g;
    };
    streamer = new ChunkStreamer(engine.world, BLOCK, withOcclusion, STREAM_RADIUS, 1, (cx, cz) => cityDistance(cx, cz) > RING);
    streamer.cacheLimit = CHUNK_CACHE_BYTES;
    streamer.exact = PREVIEW;   // a scrubbed frame shows the same blocks as the played one
    streamer.keepCached = () => signAtlas.freeSlots >= SIGN_RESERVE && plateAtlas.freeSlots >= PLATE_RESERVE;
    prefetchKey.length = 0;
    cityShown = journey.st.city;
  }


  // The cells the truck will want next (ChunkStreamer.setPrefetch): along the rest of its route,
  // nearest the route first, then round its next stops. Worked out again when the route or the
  // stops change.
  // (What they depend on, compared field by field: this runs every frame, and allocates nothing
  // unless something changed. Cleared, with prefetchKey.length = 0, to work them out again.)
  const prefetchKey: (number | string | null)[] = [];
  const prefetchPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  let pfAt = 0, pfChanged = false;
  function pfPut(v: number | string | null) { if (prefetchKey[pfAt] !== v) { prefetchKey[pfAt] = v; pfChanged = true; } pfAt++; }
  function updatePrefetch() {
    const st = journey.st, path = st.mode === "drive" ? journey.path : null, r = path ? st.route : null;
    pfAt = 0; pfChanged = prefetchKey.length === 0;
    pfPut(st.city); pfPut(st.mode); pfPut(r ? r.d : null); pfPut(r ? r.before.toFixed(1) : null); pfPut(r ? r.edges.join(",") : null);
    for (let k = 0; k < PREFETCH_STOPS; k++) { const site = st.stops[k]?.site; pfPut(site ? site.bx : null); pfPut(site ? site.bz : null); }
    if (!pfChanged) return;
    const cells: [number, number][] = [], seen = new Set<string>();
    const ring = (bx: number, bz: number, r: number) => {
      const round: [number, number, number][] = [];
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const k = `${bx + dx},${bz + dz}`;
        if (!seen.has(k)) { seen.add(k); round.push([bx + dx, bz + dz, dx * dx + dz * dz]); }
      }
      round.sort((a, b) => a[2] - b[2]);
      for (const [x, z] of round) cells.push([x, z]);
    };
    if (path) {
      let lx = NaN, lz = NaN;
      for (let s = st.s; s <= path.length && cells.length < PREFETCH_MAX; s += PREFETCH_STEP) {
        path.peek(Math.min(s, path.length), prefetchPose);
        const bx = Math.floor(prefetchPose.x / BLOCK), bz = Math.floor(prefetchPose.z / BLOCK);
        if (bx !== lx || bz !== lz) { lx = bx; lz = bz; ring(bx, bz, STREAM_RADIUS); }
      }
    }
    // (Coming in to town, no path yet: the blocks round the gate it comes in by, and on in from it, so
    // they are built while it is still out on the road, not as it arrives: on a board too slow to
    // build them then, the fog that hides what isn't built would roll in over the town.)
    if (st.mode === "inbound") {
      const g = journey.plan.graph.gates[journey.entryGate]!, n = journey.plan.graph.nodes[g.node], ix = -[1, 0, -1, 0][g.dir], iz = -[0, -1, 0, 1][g.dir];
      for (let k = 0; k <= ENTRY_PREFETCH && cells.length < PREFETCH_MAX; k++) ring(Math.floor(n.x / BLOCK) + ix * k, Math.floor(n.z / BLOCK) + iz * k, STREAM_RADIUS);
    }
    for (const p of st.stops.slice(0, PREFETCH_STOPS)) if (p.site && cells.length < PREFETCH_MAX) ring(p.site.bx, p.site.bz, STREAM_RADIUS);
    if (cells.length > PREFETCH_MAX) cells.length = PREFETCH_MAX;
    streamer.setPrefetch(cells);
  }

  let revFrom: number | null = null;   // the trailer's articulation as reversing began
  function placeTruck(dt: number, jumped: boolean) {
    const p = journey.renderPose(pose);
    const moved = jumped || Number.isNaN(lastX) ? 0 : Math.hypot(p.x - lastX, p.z - lastZ) * (journey.st.mode === "reverse" ? -1 : 1);
    lastX = p.x; lastZ = p.z;
    truck.follow(p.x, p.z, p.h, p.k, moved);
    // Out of town, the road's hills (and up an on-ramp onto a freeway); in town, up a garage's
    // ramps and on its roof, or down a freeway's off-ramp.
    const m = journey.st.mode, pr = m === "country" || m === "inbound" ? pickRoad0() : null;
    if (pr && pr.s > 0) truck.setGrade(pr.road.truckY(pr.s), pr.road.truckGrade(pr.s, truck.wheelbase));
    else { const lift = journey.truckLift(truck.wheelbase); truck.setGrade(lift.y, lift.grade); }
    const aboard = journey.countryAboard;
    truck.speed = aboard ? 0 : journey.st.v; truck.accel = aboard ? 0 : journey.accel;
    // Reversing into a bay, the trailer's axles follow the bay path (journey.ts reversePose);
    // blended over the first metres back from however the hitch left it on the way in.
    const ty = journey.trailerYaw();
    if (ty !== null) {
      if (jumped || revFrom === null) revFrom = jumped ? ty : truck.trailerYaw;
      truck.trailerYaw = revFrom + (ty - revFrom) * THREE.MathUtils.smoothstep(journey.reversed, 0, 4);
    } else {
      revFrom = null;
      // (Driving and stopped in town: at the angle the journey steps it to (hitchStep), the trailer
      // street life and the tests know, rather than the truck's own model, which can drift from it.
      // Out on the road, the truck's own.)
      if (m === "drive" || m === "dwell") truck.trailerYaw = journey.renderHitchYaw();
      else if (jumped) truck.trailerYaw = 0;
    }
  }

  function newTruck(model: TruckModel) {
    const t = new Truck(kit, model, puffs);
    engine.scene.add(t.root);
    freshTruck.set(t, t.save());
    return t;
  }
  // Trucks out of use (swapped out, the spare gone): hidden rather than disposed, so undoing a
  // part-tick or loading a snapshot (presLoad) puts back the very trucks it saved. Past a few the
  // oldest are disposed; a board, which keeps no snapshots, disposes them at the next tick (tick).
  // One taken back into use starts as a new one would, unless its saved state is put back (presLoad).
  const IDLE_TRUCKS = 3;
  const idleTrucks: Truck[] = [];
  const freshTruck = new WeakMap<Truck, ReturnType<Truck["save"]>>();
  function idleTruck(t: Truck) {
    t.root.visible = false; idleTrucks.push(t);
    if (idleTrucks.length > IDLE_TRUCKS) idleTrucks.shift()!.dispose();
  }
  // (The latest idled of the model: the one a part-tick's undo wants back. `fresh`: reset as new,
  // for one whose saved state doesn't follow.)
  function wakeTruck(model: TruckModel, fresh: boolean) {
    let i = idleTrucks.length - 1;
    while (i >= 0 && idleTrucks[i].model !== model) i--;
    if (i < 0) return newTruck(model);
    const t = idleTrucks.splice(i, 1)[0];
    t.root.visible = true;
    if (fresh) { t.load(freshTruck.get(t)!); t.resetLooks(); }
    return t;
  }
  // Make the driven truck and the second one (or none) these models, keeping the trucks already
  // there where they fit: for the driven model the driven truck first (a swap: the second one),
  // for the second model the second truck first. Says whether the driven truck changed.
  function placeTrucks(tm: TruckModel, om: TruckModel | null, fresh = true) {
    const prev = truck, prevOther = other;
    const fits = (x: Truck | null, m: TruckModel, taken: Truck | null) => (x && x !== taken && x.model === m ? x : null);
    const t = fits(prev, tm, null) ?? fits(prevOther, tm, null) ?? wakeTruck(tm, fresh);
    const o = om ? fits(prevOther, om, t) ?? fits(prev, om, t) ?? wakeTruck(om, fresh) : null;
    for (const x of [prev, prevOther]) if (x && x !== t && x !== o) idleTruck(x);
    truck = t; other = o;
    return t !== prev;
  }

  // Keep the second truck in step with the journey: the spare parked ahead at a swap stop,
  // which becomes the driven truck at the hand-over, leaving the old one parked.
  function syncTrucks() {
    const st = journey.st;
    // (A new driven truck, somewhere else: its wheels and trailer don't travel from where the last one stood.)
    if (placeTrucks(st.truck, st.spare ?? st.parked?.model ?? null)) { truck.engineOn = true; tabletKey = ""; lastX = NaN; }
    if (other) {
      if (st.spare) journey.sparePose(pose);
      else if (st.parked) { pose.x = st.parked.x; pose.z = st.parked.z; pose.h = st.parked.h; pose.k = 0; }
      other.follow(pose.x, pose.z, pose.h, 0, 0);
      other.speed = 0; other.accel = 0; other.engineOn = false; other.hazards = false; other.signal = 0; other.headlights = false;
    }
  }


  // A chase camera that drifts over a block below its roofs either rises over them or, among
  // towers, is pulled in along its line to the truck until it is back over the street.
  const chaseTmp = new THREE.Vector3(), driverChest = new THREE.Vector3();
  // The drive camera's target, moved out of the buildings (Director.avoidBuildings): over low
  // roofs it rises above the roofline; among towers it comes in over the street towards the truck.
  function chaseTargetOutOfBuildings(c: THREE.Vector3, t: THREE.Vector3, rise: boolean) {
    const plan = journey.plan;
    let roof = 0;
    const inBuildings = (x: number, z: number) => {
      // Lots fill each block right to its sidewalks; keep five metres clear of them (closer, a
      // wall fills half the frame).
      const blk = plan.graph.blockNear(x, z, 5);
      if (!blk?.inCity) return false;
      const bx = blk.kx, bz = blk.kz;
      const d = plan.district(bx, bz);
      if (d === "park") return false;
      roof = d === "downtown" ? 22 + 90 * plan.downtownHeight(bx, bz) * plan.style.towerScale : 17;
      return c.y < roof + 3;
    };
    if (!inBuildings(c.x, c.z)) return false;
    if (rise && roof + 6 <= 40) { c.y = roof + 6; return true; }
    chaseTmp.set(t.x - c.x, 0, t.z - c.z);
    const len = chaseTmp.length();
    if (len < 1) return false;
    chaseTmp.divideScalar(len);
    for (let k = 1; k < len - 1; k++)
      if (!inBuildings(c.x + chaseTmp.x * k, c.z + chaseTmp.z * k)) { c.x += chaseTmp.x * (k + 1); c.z += chaseTmp.z * (k + 1); return true; }
    return false;
  }

  const truckOutside = () => cityDistance(Math.floor(truck.root.position.x / BLOCK), Math.floor(truck.root.position.z / BLOCK)) > 0;
  // How far the city is streamed round the truck, decided on ticks only (it is presentation state,
  // saved with the snapshots): out of town further (its edge in view from the open land), coming
  // back in once the fog has eased in to match.
  function streamRadius() {
    if (truckOutside()) streamer.setRadius(5);
    else if (streamer.radius > STREAM_RADIUS && fogClear >= 0 && fogClear <= (STREAM_RADIUS + 0.6) * BLOCK) streamer.setRadius(STREAM_RADIUS);
  }
  // The city streamed round the truck at that radius. `ahead`: also build ahead of need (prefetch,
  // the next ring out), as frames do.
  function streamRound(ahead: boolean) {
    // (Outside town only as it comes in: the town it is coming to, round its gate.)
    if (ahead) { aheadDir.x = Math.cos(truck.heading); aheadDir.z = -Math.sin(truck.heading); if (!truckOutside() || journey.st.mode === "inbound") updatePrefetch(); }
    const vk = (DEBUG_VIEW as string) === "vignette" ? watchedVignette(journey.visits.of(0).spec) : null;
    if (!(vk && crowd.vig.view(vk))) streamer.update(truck.root.position, ahead ? aheadDir : null);   // (test renders: streamed round the vignette instead)
  }

  function placeCamera(dt: number) {
    director.update({ journey, truck, other, dt, gag: crew.gagPoint, driver: crew.inSeat ? null : driverChest.copy(crew.driver.root.position).setY(crew.driver.root.position.y + 1.1) });
    if (views.fixed() || views.tour(dt)) return;   // (the test renders' own views: testviews.ts)
    const cam = engine.camera;
    truck.interiorView = director.interior;
    focus.copy(truck.root.position);
    updateCutaway(cam, truck.cutBoxes, director.cutaway);   // (only what stands between the camera and the truck)
    // The driver spotlight (cutaway.ts): only while the truck's door is open at a stop (journey.driverSpotOn), and
    // the driver is out of the seat and the camera outside; never following them into a facility.
    const d = crew.driver.root.position;
    const out = !director.interior && !crew.inSeat && !crew.indoors && journey.driverSpotOn;
    // Otherwise, while the forklift is in a docked trailer, the spotlight is on the forklift
    // (crew.forkSpot), wide enough for it and its load. The teammate on a team lift gets a second
    // spot on the same terms as the driver's (crew.mateSpot).
    const mate = !director.interior && journey.driverSpotOn ? crew.mateSpot : null;
    if (out) updateDriverSpot(cam, spotChest.copy(d).setY(d.y + 1.1), 1.0, mate);
    else updateDriverSpot(cam, director.interior ? null : crew.forkSpot, FORK_SPOT_RADIUS, mate);
    // The view: as far as the city is built round the camera (never further, so nothing is seen
    // popping in), and out on the open land the country's longer view; eased across the edge of town.
    const hard = Math.hypot(streamer.clearDistance(cam.position.x, cam.position.z), cam.position.y);
    const outside = cityDistance(Math.floor(focus.x / BLOCK), Math.floor(focus.z / BLOCK)) > 0;
    const want = outside ? Math.min(COUNTRY_CLEAR, hard) : streamer.radius > STREAM_RADIUS ? Math.min(hard, (STREAM_RADIUS + 0.5) * BLOCK) : hard;
    fogClear = fogClear < 0 || dt === 0 ? want : Math.min(hard, fogClear + (want - fogClear) * (1 - Math.exp(-dt / 1.5)));
    engine.setViewDistance(fogClear, cam.position.distanceTo(focus));
    streamer.setCamera(cam.position.x, cam.position.z);   // (the next stream builds round the camera too)
  }

  // ---- the way in and out of town ---------------------------------------------------------------
  // The road the country world draws, and how far along it the truck is: the road out of town once
  // the way out is planned; after the next city takes over out on the road, that same road moved into
  // the new city's coordinates (continuous playback) or, after a seek, the arrival straight alone;
  // none once the truck is well into town (or the way out is still far off).
  const tmpPose: Pose = { x: 0, z: 0, h: 0, k: 0 }, tmpPose2: Pose = { x: 0, z: 0, h: 0, k: 0 };
  type RoadPick = { road: CountryRoad; u: number; s: number; dx: number; dz: number };
  function pickRoad(): RoadPick | null {
    const r = pickRoad0();
    if (!r) return null;
    // The last city's road, after the hand-over: moved into this city's coordinates.
    if (r.road === journey.previousExit) { r.road.center(r.road.SB, tmpPose); journey.arrivalRoad.center(journey.arrivalRoad.SB, tmpPose2); return { ...r, dx: tmpPose2.x - tmpPose.x, dz: tmpPose2.z - tmpPose.z }; }
    return { ...r, dx: 0, dz: 0 };
  }
  function pickRoad0(): { road: CountryRoad; u: number; s: number } | null {
    const st = journey.st, ex = journey.exitRoadAhead, p = journey.pose;
    if (ex) {
      if (st.mode === "country") { const u = journey.countryU + journey.frac; return { road: ex, u, s: ex.sAt(Math.max(0, u)) }; }
      ex.center(0, tmpPose);
      const s = (p.x - tmpPose.x) * Math.cos(tmpPose.h) - (p.z - tmpPose.z) * Math.sin(tmpPose.h);
      return Math.hypot(p.x - tmpPose.x, p.z - tmpPose.z) < 520 ? { road: ex, u: -1, s } : null;
    }
    const arr = journey.arrivalRoad;
    let sArr: number;
    // (sArr: from where the arrival straight begins, its road's hand-over.)
    if (st.mode === "inbound") sArr = arr.sAt(journey.countryU + journey.frac) - arr.SB;
    else { arr.center(arr.gateS, tmpPose); sArr = ARRIVE_LEN + Math.hypot(p.x - tmpPose.x, p.z - tmpPose.z); }
    if (sArr > ARRIVE_LEN + 450) return null;
    const prev = journey.previousExit;
    if (prev) return { road: prev, u: prev.duration + st.cityTime + journey.frac, s: prev.SB + sArr };
    return { road: arr, u: st.cityTime + journey.frac, s: arr.SB + sArr };
  }
  // How far the world stands from the journey's coordinates (the debug shots placed in them, "at:"
  // and the jam shot's given spot). It changes only when the world is moved (rebase), so it is taken
  // once after each move: the truck's smoothed place less its journey pose differs a little from
  // frame to frame while it drives, and a camera placed by it each frame shook.
  function worldOffset(): [number, number] {
    const p = truck.root.position;
    return worldOff ??= [p.x - journey.pose.x, p.z - journey.pose.z];
  }
  // The world moved by (dx, dz): the next city took over out on the road. Everything on screen
  // that isn't placed from the journey each frame moves with it, so nothing visibly changes.
  // (The road itself is placed from the journey: pickRoad.)
  function rebase(dx: number, dz: number) {
    director.rebase(dx, dz); puffs.rebase(dx, dz); atmosphere.rebase(dx, dz); worldOff = null;
    lastX += dx; lastZ += dz;
  }
  // The skyline's height and whose it is: the city's own in town, sinking away on the road out and
  // the next city's rising on the road in.

  // ---- the presentation's clock -----------------------------------------------------------------
  // Everything that carries state from frame to frame (the camera director, the trucks' moving
  // parts, the crew's springs, the puffs) is updated on fixed ticks of journey time, so where it is
  // at any moment depends only on where it was at an earlier tick. Each frame runs the ticks up to
  // its time, then a part-tick to the exact moment, which it undoes after drawing. In the preview a
  // snapshot every 10 s of journey (with the journey's own keyframes) lets a scrub back land
  // exactly where playing forward would have; a board never scrubs, so it keeps none.
  const TICK_HZ = 30, SNAP_TICKS = 10 * TICK_HZ;
  const PREVIEW = sys.isPreview || DEBUG_SCRUBTEST > 0;
  let presK = -1, presCity = -1;   // the last tick, and the city the presentation is in
  let lastRoad: RoadPick | null = null;
  // A snapshot holds the trucks (which presLoad puts back first, swapping in the models it saved)
  // and one record for each of the parts in presParts, in its order.
  type PresSnap = {
    k: number; city: number;
    truck: { model: TruckModel; s: ReturnType<Truck["save"]> };
    other: { model: TruckModel | null; s: ReturnType<Truck["save"]> | null };   // (model null: no second truck; its record is kept for reuse)
    parts: unknown[];
  };
  // The parts that carry state from tick to tick besides the trucks (parts.ts PresPart): the
  // director, the crew, the puffs, the atmosphere's offset, this presentation's own few values and
  // the themes' state. (Made in setup, once they exist.)
  let presParts: PresPart<any>[] = [];
  type PresOwn = { lastX: number; lastZ: number; fogClear: number; lastMode: Mode | ""; tabletKey: string; revFrom: number | null; radius: number };
  const presOwn: PresPart<PresOwn> = {
    save(m = {} as PresOwn) { m.lastX = lastX; m.lastZ = lastZ; m.fogClear = fogClear; m.lastMode = lastMode; m.tabletKey = tabletKey; m.revFrom = revFrom; m.radius = streamer.radius; return m; },
    load(m) { ({ lastX, lastZ, fogClear, lastMode, tabletKey, revFrom } = m); streamer.setRadius(m.radius); },
  };
  const snaps = new Map<number, PresSnap>();
  // (`into`: an earlier snapshot, filled again in place: the frame's part-tick saves one every frame.)
  function presSave(into?: PresSnap): PresSnap {
    const p = into ?? ({ truck: {}, other: { model: null, s: null }, parts: [] as unknown[] } as PresSnap);
    p.k = presK; p.city = presCity;
    p.truck.model = truck.model; p.truck.s = truck.save(p.truck.s);
    p.other.model = other ? other.model : null; if (other) p.other.s = other.save(p.other.s ?? undefined);
    for (let i = 0; i < presParts.length; i++) p.parts[i] = presParts[i].save(p.parts[i]);
    return p;
  }
  let partSnap: PresSnap | undefined;   // the part-tick's, reused (never one of the snapshots kept in `snaps`)
  function presLoad(p: PresSnap) {
    // (The trucks it saved where they're still about: just idled by the part-tick, say. Their saved
    // state follows, so they aren't reset as new.)
    const changed = placeTrucks(p.truck.model, p.other.model, false);
    truck.load(p.truck.s);
    if (other && p.other.s) other.load(p.other.s);
    for (let i = 0; i < presParts.length; i++) presParts[i].load(p.parts[i]);
    if (changed) tabletKey = "";   // (another driven truck than before: its tablet may not show the saved stop)
    presK = p.k; presCity = p.city;
  }
  // Is tick k on a snapshot boundary (every 10 s of a city's time, the journey's keyframes)?
  function onBoundary(k: number) {
    const N = journey.cityAt(k / TICK_HZ);
    return N === journey.st.city && (k - Math.round(journey.cityStart(N) * TICK_HZ)) % SNAP_TICKS === 0;
  }
  function boundaryAtOrBefore(k: number) {
    const N = journey.cityAt(k / TICK_HZ), k0 = Math.round(journey.cityStart(N) * TICK_HZ);
    return k0 + Math.floor((k - k0) / SNAP_TICKS) * SNAP_TICKS;
  }
  function tick() {
    presK++;
    step(presK / TICK_HZ, 1 / TICK_HZ, false);
    if (!PREVIEW) while (idleTrucks.length) idleTrucks.pop()!.dispose();   // (only a part-tick's undo needs them)
    if (DEBUG_SCRUBTEST || DEBUG_CAMLOG) scrubTestLog();
    if (PREVIEW && onBoundary(presK)) {
      snaps.set(presK, presSave());
      for (const [k, sn] of snaps) if (Math.abs(sn.city - presCity) > 1) snaps.delete(k);
    }
  }
  // Land on tick K: from the latest snapshot at or before it (within 10 s), or else from scratch at
  // the 10 s boundary before it; then the ticks up to K.
  function jumpTo(K: number) {
    let best = -1;
    for (const k of snaps.keys()) if (k <= K && k > best) best = k;
    if (best >= 0 && K - best <= SNAP_TICKS) {
      journey.seekTo(best / TICK_HZ);
      countryWorld.setRoad(null); roadShown = null;
      presLoad(snaps.get(best)!);
      tabletKey = "";   // (the tablet's canvas still shows where the scrub came from: draw it again)
      if (journey.st.city !== cityShown) buildCity();
      streamer.fill(new THREE.Vector3(journey.pose.x, 0, journey.pose.z));
      // Landing on the snapshot itself: no tick follows to put the truck, crew, doors and camera
      // where the snapshot has them (they still show where the scrub came from), so step to its
      // own moment, then put back the state exactly as saved.
      if (best === K) { const h = partSnap = presSave(partSnap); step(K / TICK_HZ, 0, false); presLoad(h); }   // (partSnap: free until the frame's part-tick)
    } else freshAt(boundaryAtOrBefore(K));
    while (presK < K) tick();
  }
  function freshAt(k: number) {
    journey.seekTo(k / TICK_HZ);
    director.reset(); puffs.clear(); lastX = NaN; fogClear = -1; tabletKey = ""; lastMode = journey.st.mode; revFrom = null;
    streamer.setRadius(STREAM_RADIUS);   // (from scratch: in town, the usual radius; step widens it out of town)
    countryWorld.setRoad(null); roadShown = null;
    presCity = -1; presK = k;
    step(k / TICK_HZ, 0, true);
    if (PREVIEW && onBoundary(k) && !snaps.has(k)) snaps.set(k, presSave());
    if (DEBUG_SCRUBTEST || DEBUG_CAMLOG) scrubTestLog();
  }
  // One update of the presentation at journey time `time`, `dt` after the last (0 and `fresh` when
  // starting from scratch; `part` for a frame's part-tick, which is undone after drawing).
  function step(time: number, dt: number, fresh: boolean, part = false) {
    journey.advanceTo(time);
    // A new city: carried straight on from the road out of the last one (continuous playback), or
    // from scratch.
    if (journey.st.city !== presCity) {
      const prev = journey.previousExit;
      if (!fresh && presCity >= 0 && journey.st.city === presCity + 1 && prev) {
        prev.center(prev.SB, tmpPose); journey.arrivalRoad.center(journey.arrivalRoad.SB, tmpPose2);
        rebase(tmpPose2.x - tmpPose.x, tmpPose2.z - tmpPose.z);
        presCity = journey.st.city;
        buildCity();
        // Build what is in view of the new city at once, out on the road as far as it streams there:
        // the view distance never reaches past what is built (placeCamera), so an empty streamer
        // would pull the fog in to the camera and let it wash back out over the land.
        const outside = cityDistance(Math.floor(journey.pose.x / BLOCK), Math.floor(journey.pose.z / BLOCK)) > 0;
        if (outside) streamer.setRadius(5);
        streamer.fill(new THREE.Vector3(journey.pose.x, 0, journey.pose.z));
      } else {
        if (!fresh) { director.reset(); puffs.clear(); lastX = NaN; }
        presCity = journey.st.city;
        if (journey.st.city !== cityShown) buildCity();
        streamer.fill(new THREE.Vector3(journey.pose.x, 0, journey.pose.z));
      }
    }
    // The road out of town or into it (from the journey: pickRoad), placed in this city's coordinates.
    const pr = lastRoad = pickRoad();
    let switched = fresh;
    if (!pr) { if (roadShown) { countryWorld.setRoad(null); roadShown = null; } }
    else if (pr.road !== roadShown) {
      countryWorld.setRoad(pr.road); roadShown = pr.road; countryWorld.setOffset(pr.dx, pr.dz); switched = true;
      if (DEBUG_CAMLOG) sys.log(`ROAD ${pr.road.inp.kind}${pr.road.inp.toFreeway ? " to-freeway" : ""} c${pr.road.inp.city} at u${pr.u.toFixed(1)} s${pr.s.toFixed(0)}: ${pr.road.pieces.map((p) => `${p.kind}${p.open ? "(open)" : ""}@${p.s.toFixed(0)}`).join(" ")} stops ${pr.road.stops.map((x) => `${x.kind}@u${x.arrive.toFixed(1)}`).join(" ")}${pr.road.tractorRun ? ` tractor appear@u${pr.road.tractorRun.appear.toFixed(1)} pass@s${pr.road.tractorRun.pass0.toFixed(0)}-${pr.road.tractorRun.pass1.toFixed(0)}` : ""}`);
    }
    else {
      const o = countryWorld.offset;
      if (o.x !== pr.dx || o.z !== pr.dz) { OCCLUSION.shift("road", pr.dx - o.x, pr.dz - o.z); countryWorld.setOffset(pr.dx, pr.dz); }
    }
    // A metro city's elevated lines out of town, clear of these roads.
    {
      const rr = [{ road: journey.arrivalRoad, dx: 0, dz: 0 }], ex = journey.exitRoadAhead, pv = journey.previousExit;
      if (ex) rr.push({ road: ex, dx: 0, dz: 0 });
      if (pv && pv !== ex) { pv.center(pv.SB, tmpPose); journey.arrivalRoad.center(journey.arrivalRoad.SB, tmpPose2); rr.push({ road: pv, dx: tmpPose2.x - tmpPose.x, dz: tmpPose2.z - tmpPose.z }); }
      elevatedReach.update(journey.plan, rr);
      freewayReach.update(journey.plan, rr);
    }
    // A freeway city's freeway: hidden on the entry side where the road coming in, or the road out
    // by the way in, draws it; its cars (and those on the next city's, out on the road to it).
    {
      const inbound = roadShown && (roadShown === journey.previousExit || roadShown === journey.arrivalRoad) && roadShown.inp.toFreeway;
      const outbound = roadShown && roadShown === journey.exitRoadAhead && roadShown.inp.fromFreeway;
      freewayReach.cover(inbound ? (roadShown === journey.arrivalRoad ? ARRIVE_LEN : FW_TIP) : outbound ? FW_TIP : 0);
      const t = journey.st.simTime + journey.frac, cam = engine.camera.position;
      cityCars.update(journey.plan.freewayFrame, journey.clockTime + journey.frac, cam, false);   // (the city's clock: as its visit plays wherever it comes)
      const ahead = roadShown && roadShown === journey.exitRoadAhead && roadShown.inp.toFreeway ? roadShown : null;
      if (ahead && roadFrame?.road !== ahead) roadFrame = { road: ahead, F: Frame.ofRoad(ahead) };
      roadCars.update(ahead ? roadFrame!.F : null, t, cam, true);
    }
    // The road (its cars and train at this moment), and the far land under everything in the city's
    // own countryside colour in town (below a river's water, in a town with one: city.ts buildRiver).
    if (pr) { countryWorld.update(pr.u, pr.s, switched); if (journey.plan.lowWater) countryWorld.lowerBase(-1.7); }
    else countryWorld.setBase(truck.root.position.x, truck.root.position.z, journey.plan.style.townGround ?? countryWorld.groundOf(BIOME_OF[journey.plan.style.id], journey.climate), journey.plan.lowWater ? -1.7 : -0.3);
    const inCountry = journey.st.mode === "country";
    syncTrucks();
    // (The lights run on the city's clock, as the journey and street life see them.)
    setSignalTime(journey.clockTime + journey.frac);
    setSignalPreempt(inCountry ? [] : journey.st.preempt ?? [], journey.clockTime + journey.frac);
    placeTruck(dt, fresh);
    for (const th of THEMES) th.tick?.(parts, time, dt, fresh, part);   // (the pop-up town's panels: theme.ts)
    stopAnimation();
    updateTablet();
    crew.update(dt, journey, truck, other, engine.camera); dockFx.update(journey); frontDoor.update(journey, crew.workerRoot, crew.forkDoor);
    for (const th of THEMES) th.looks?.(parts);   // (the trucks' looks: theme.ts)
    truck.update(dt, time);
    truck.honk(journey.honking);   // (out of a gridlock: journey.ts JAM_HONK)
    other?.update(dt, time);
    puffs.update(dt);
    // (The preview also streams exactly what is round the truck at every tick, not only when a frame
    // is drawn: the view distance follows what is built, so it then depends only on the tick, and a
    // scrub's catch-up ticks see what playing forward saw. A part-tick leaves both to the frame.)
    if (!TOUR_VIEW && !part) { streamRadius(); if (streamer.exact) streamRound(false); }
    placeCamera(dt);
  }
  // Test renders (DEBUG_SCRUBTEST): the camera and truck at every tick, to compare a scrub with playing forward.
  // Its timeline: forward to DEBUG_SCRUBTEST seconds at one uneven frame rate, then back to half
  // way and forward again at another.
  function scrubTestTime(t: number) {
    const S = DEBUG_SCRUBTEST;
    return t < S ? t : Math.min(S, S / 2 + (t - S) * 2.1 + 0.004);
  }
  let scrubLogged = -1;
  const skipLogged = new Set<string>(), snapSkipped = DEBUG_SCRUBTEST || DEBUG_CAMLOG ? new Set<string>() : null;
  recordSkipped(snapSkipped);
  function scrubTestLog() {
    if (presK === scrubLogged) return;
    scrubLogged = presK;
    if (snapSkipped) for (const f of snapSkipped) if (!skipLogged.has(f)) { skipLogged.add(f); sys.log(`SNAP skipped ${f} (not plain data: not saved)`); }
    const c = engine.camera, p = truck.root.position;
    sys.log(`TICK ${presK} ${c.position.x.toFixed(5)} ${c.position.y.toFixed(5)} ${c.position.z.toFixed(5)} ${c.quaternion.x.toFixed(6)} ${c.quaternion.y.toFixed(6)} ${c.quaternion.z.toFixed(6)} ${c.quaternion.w.toFixed(6)} ${p.x.toFixed(4)} ${p.z.toFixed(4)} ${director.beat}/${director.variant} ${journey.st.mode} ${journey.st.v.toFixed(2)} ${truck.heading.toFixed(4)} ${c.fov.toFixed(2)} ${p.y.toFixed(3)} fog ${fogClear.toFixed(3)} r${streamer.radius} acc ${journey.accel.toFixed(3)}${journey.plan.style.theme?.id === "popup" ? ` pp ${popupBlocks(journey.plan).digest()}` : ""} ${truck.model}/${other?.model ?? "-"}`);
  }

  function backdropState(pr: { road: CountryRoad; s: number } | null): { city: number; p: number } {
    const st = journey.st, ex = journey.exitRoadAhead;
    const rise = (d: number) => 1 - smooth(THREE.MathUtils.clamp(d / 1000, 0, 1));
    if (pr && ex && pr.road === ex) {
      const s = pr.s, L = ex.gateS, fall = (x: number) => 1 - smooth(THREE.MathUtils.clamp((x - 100) / 500, 0, 1));
      let mid = (600 + L - 1000) / 2;
      if (L < 1600) { let lo = 100, hi = L; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (fall(m) > rise(L - m)) lo = m; else hi = m; } mid = lo; }
      return s < mid ? { city: st.city, p: fall(s) } : { city: st.city + 1, p: rise(L - s) };
    }
    if (pr && pr.road === journey.previousExit) return { city: st.city, p: rise(pr.road.gateS - pr.s) };
    if (pr && pr.road === journey.arrivalRoad) return { city: st.city, p: rise(pr.road.gateS - pr.s) };
    return { city: st.city, p: 1 };
  }
  let fogClear = -1;   // the view distance in use (eased through the edge of town)

  // Lights and the brake hiss through a stop (the crew works the doors).
  function stopAnimation() {
    const st = journey.st;
    if (st.mode === "dwell" && lastMode !== "dwell") truck.hiss();
    lastMode = st.mode;
    truck.hazards = st.mode === "dwell" || st.mode === "reverse" || journey.countryStopped;
    truck.signal = journey.indicator;
  }

  function updateTablet() {
    const road = journey.country;
    if (road) {
      const key = "country" + road.inp.toName;
      if (key !== tabletKey && truck.setTablet(road.inp.toName, `${journey.aboardUnits} aboard`)) tabletKey = key;
      return;
    }
    const stop = journey.nextStop;
    const name = stop?.site?.name ?? (stop?.kind === "depart" ? "Highway" : "Cruising");
    const what = stop && stop.kind !== "swap" && stop.kind !== "depart" ? `${stop.kind === "pickup" ? "Pick up" : "Drop"} ${stop.units} ${CARGO_BY_ID.get(stop.cargo)!.name}`
      : stop?.kind === "swap" ? `Swap to ${stop.truck}` : `${journey.aboardUnits} aboard`;
    const key = name + what;
    if (key !== tabletKey && truck.setTablet(name, what)) tabletKey = key;   // (none before canvases exist: drawn on the first frame)
  }

  return {
    async setup() {
      engine = new Engine(sys);
      engine.backdrop = backdrop;
      ATLAS_UPLOAD.renderer = engine.renderer;   // (the sign and plate atlases upload just what they draw)
      hud = new Hud();
      // Seed 0 asks for a random journey: a new one every time the scene starts (nothing is saved or
      // resumed).
      const random = cfg.seed === 0;
      // The preview's random journey is the day's journey: the same on every reload.
      const today = new Date();
      const daySeed = Math.floor(hash2(today.getFullYear() * 1000 + today.getMonth() * 40 + today.getDate(), 7, 0, 0x5eed) * 2 ** 31) || 1;
      if (random) cfg.seed = sys.isPreview ? daySeed : ((Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0 || 1);
      const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
      const scenario = DEBUG_SCENARIO ? SCENARIOS[DEBUG_SCENARIO] : null;
      if (DEBUG_SCENARIO && !scenario) throw new Error(`no scenario ${DEBUG_SCENARIO} (scenarios.ts)`);
      const visits = scenario ? scenario.visits : DEBUG_VISIT ? parseVisitSpecs(DEBUG_VISIT) : undefined, watch = scenario ? scenario.stop : DEBUG_STOP;
      // (From the start: the skip, or a little before a stop; test renders only.)
      // (A test render watching one place: the traffic round it.)
      const trafficFocus: LifeFocus | null = DEBUG_AT ? { at: "point", x: DEBUG_AT[0], z: DEBUG_AT[1] } : DEBUG_BLOCK ? { at: "block", bx: DEBUG_BLOCK[0], bz: DEBUG_BLOCK[1] } : null;
      const lifeFor = () => new StreetLife(new Traffic(), new Crowd(probes), new Blimp(), trafficFocus);
      // (The day's clock reads the board's clock at journey time 0, so a probe for a stop keeps the
      // same hours as the run it starts.)
      const clock = { wall0: startClock().getTime(), timeOfDay: cfg.timeOfDay };
      const stopAt = watch >= 0 ? Journey.stopTime(cfg, realSeason(), { visits, probes, clock }, watch, 0, lifeFor) : null;
      base = stopAt !== null ? Math.max(0, stopAt - DEBUG_STOP_LEAD) : DEBUG_SKIP_MINUTES * 60;
      // (Given visits, from the start: the first frame seeks to `base` and plays the first visit up
      // to it with its street life, however long the visit ran past its planned slot (make replay
      // renders one this way). Else at base's planned city, quick however far in.)
      journey = new Journey(cfg, visits ? 0 : base, realSeason(), { visits, probes, clock, onEvent: DEBUG_CAMLOG ? (line) => sys.log(`J ${line}`) : undefined });
      journey.keyframing = journey.keepNeighbours = sys.isPreview || DEBUG_SCRUBTEST > 0;   // (only the preview scrubs)
      // The one line logged (besides debug builds'), from which `make replay` reproduces any moment
      // of the run: the journey, where it starts (journey time = this + scene time), the board's
      // local clock it starts at with its UTC offset and time zone, whose hours the street life
      // follows, and any setting off its default.
      const c = startClock(), two = (n: number) => String(n).padStart(2, "0"), off = -c.getTimezoneOffset();
      const clockText = `${c.getFullYear()}-${two(c.getMonth() + 1)}-${two(c.getDate())}T${two(c.getHours())}:${two(c.getMinutes())}:${two(c.getSeconds())}` +
        `${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
      const changed = settingsOff(cfg);
      sys.log(`Long Day: seed ${cfg.seed}, starting at journey time ${base.toFixed(1)}s, clock ${clockText}${Object.keys(changed).length ? `, settings ${JSON.stringify(changed)}` : ""}`);
      puffs = new PuffSystem(engine.scene);
      kit = new TruckKit();
      fleet = new FleetBaker(kit);
      truck = newTruck(journey.st.truck);
      keepStrapsWarm(engine.scene);
      placeTruck(0, true);
      syncTrucks();
      director = new Director(engine.camera, cfg.seed);
      director.avoidBuildings = chaseTargetOutOfBuildings;
      director.confine = (pos) => {
        // Under a freeway's deck with the truck: below it.
        for (const F of [journey.plan.freewayFrame, roadFrame && roadShown === roadFrame.road ? roadFrame.F : null]) {
          const c = F?.under(pos.x, pos.z);
          if (c != null && truck.root.position.y < c - 2.5) pos.y = Math.min(pos.y, c - 0.6);
        }
        const pr = pickRoad();
        if (!pr || pr.s < 0) return;
        const r = pr.road, at = r.locate(pos.x - pr.dx, pos.z - pr.dz, pr.s, 160);
        // In a tunnel: within its bore, under its vault.
        if (r.tunnelAt(at.s)) {
          const y = r.heightAt(at.s), n = THREE.MathUtils.clamp(at.n, -BORE_HALF + 1.1, BORE_HALF - 1.1);
          r.point(at.s, n, tmpPose); pos.x = tmpPose.x + pr.dx; pos.z = tmpPose.z + pr.dz;
          pos.y = THREE.MathUtils.clamp(pos.y, y + 1.2, y + BORE_H - 0.9);
          return;
        }
        // Elsewhere above the ground (where the land is level, the shots are as they are in town).
        const g = r.floorAt(at.s, at.n);
        if (Math.abs(g) >= 0.05 && pos.y < g + 1.2) pos.y = g + 1.2;
      };
      const crewMat = engine.mats.ground.clone(); applyLampLight(crewMat);   // streetlight falls on the driver and the load
      // The crew material (driver, worker, loads and tools) never thins out in the driver spotlight.
      crew = new Crew(engine.scene, crewMat);
      dockFx = new DockFx(engine.scene); frontDoor = new FrontDoorFx(engine.scene);
      // Cars and anything else big enough to stand between the camera and the driver get the
      // driver spotlight, the vignettes' big props (a food truck, a couch) included. Passers-by (the
      // crowd and the vignettes' people) don't: they're small and soon gone, so they may hide the
      // driver for a moment.
      const movers = engine.mats.ground.clone(); applyDriverSpot(movers); applyLampGlow(movers); applyLampLight(movers); applyPaintTint(movers);
      const people = engine.mats.ground.clone(); applyLampGlow(people); applyLampLight(people);
      // (In the sketch city the movers, the people, the crew and what the ground material draws are
      // drawn in the sketch's tones: sketch.ts applySketchTone.)
      for (const m of [movers, engine.mats.ground, crewMat, people]) applySketchTone(m);
      for (const m of [movers, crewMat, people]) applyCraftPaper(m);   // (their paper finish in the pop-up town: city-popup/popup-craft.ts)
      traffic = new Traffic();
      trafficView = new TrafficView(engine.scene, movers, (model, toon, carriage, atomic) => fleet.vehicle(model, toon, carriage, atomic, parkedLook(journey.plan.style).popup));
      crowd = new Crowd(probes, (DEBUG_VIEW as string) === "vignette" ? (line) => sys.log(line) : null);   // (test renders watching a cast vignette: VIG lines)
      crowdView = new CrowdView(engine.scene, people, movers);
      cityCars = new FreewayTraffic(engine.scene, movers); roadCars = new FreewayTraffic(engine.scene, movers);
      ambient = new Ambient(engine.scene, engine.mats.ground);
      blimp = new Blimp();
      seaLife = new SeaLife(engine.world, engine.mats.ground);
      sea = new TownSea(engine.world, seaLife.surface);
      // The clock first: attaching street life replays the city so far, and its vignettes and
      // pedestrians keep the hours.
      atmosphere = new Atmosphere(engine.scene, backdrop.scene);
      for (const th of THEMES) th.setup?.(parts);   // (their landmarks' machinery and skies: theme.ts)
      presParts = [
        director,
        { save: (into?: ReturnType<Crew["saveState"]>) => crew.saveState(into), load: (s: ReturnType<Crew["saveState"]>) => crew.loadState(s) },
        puffs,
        { save: (into?: [number, number]) => atmosphere.offsetInto(into ?? [0, 0]), load: (s: [number, number]) => { atmosphere.offset = s; } },
        presOwn,
        ...THEMES.flatMap((th) => (th.pres ? [th.pres] : [])),
      ];
      // (The journey keeps the hours, a visit's pinned hour among them; the sky runs on scene time,
      // which is journey time less base.)
      atmosphere.wall0 = clock.wall0 + base * 1000;
      atmosphere.hourOf = (t) => journey.hourAt(base + t);
      const tl = performance.now();
      journey.attachLife(new StreetLife(traffic, crowd, blimp, trafficFocus));
      seekMs = performance.now() - tl;

      const facadeMat = makeFacadeMaterial();
      applyCutaway(facadeMat); applyDriverSpot(facadeMat);
      for (const m of [facadeMat, engine.mats.solid]) applyCraftPaper(m);   // (the pop-up town's street furniture, trees and docks are paper too, flat lit: city-popup/popup-craft.ts)
      for (const m of [facadeMat, engine.mats.ground, engine.mats.solid, seaLife.surface]) applyLampLight(m);   // streetlights and headlights light the world (the sea and the harbour too: their material is the ground's clone, made before this)
      applySetts(engine.mats.ground, engine.sky);   // (the Victorian city's road: victorian-street.ts)
      applyCandyPaving(engine.mats.ground);   // (the storybook city's, after it: storybook-street.ts)
      applyModernPaving(engine.mats.ground);   // (the modern cities' asphalt and concrete, after them: paving.ts)
      // A city's own blocks are drawn with a ground that has only the pavings its style lays (city.ts
      // roadTag, walkTag: setts and flags only in the Victorian city, candy only in the storybook's,
      // the modern pavings anywhere); the road, the freeway and the rest keep the ground with every
      // one. The pavings it leaves out cost the frame even where no pixel shows them: rendered in
      // software (SwiftShader), a brick city's frame took 37.6 ms without them, 43.5 ms with.
      const groundOf = (setts: boolean, candy: boolean) => {
        const m = new THREE.MeshLambertMaterial({ vertexColors: true });
        applyLampLight(m); applySetts(m, engine.sky, setts); if (candy) applyCandyPaving(m); applyModernPaving(m);
        return m;
      };
      cityGround = { modern: groundOf(false, false), setts: groundOf(true, false), candy: groundOf(false, true) };
      mats = { ground: engine.mats.ground, solid: facadeMat, lamp: makeLampMaterial() };
      buildCity();
      countryWorld = new CountryWorld(engine.scene, mats, (st) => fleet.build(st));
      countryWorld.exact = PREVIEW;   // (a scrubbed frame shows the same road pieces as the played one)
      elevatedReach = new ElevatedReach(engine.world, mats.solid);
      monorail = new Monorail(engine.world, engine.scene, mats.solid);
      freewayReach = new FreewayReach(engine.world, mats.ground, mats.solid);   // (not the solid material: the truck's see-through spotlight leaves the freeway be)
      atmosphere.update(0, engine, backdrop, journey.plan.style.sky, weatherMix(journey.climate.weather), journey.plan.style.theme?.id === "storybook" ? 1 : 0);
      setSignalTime(journey.clockTime + journey.frac);
      streamer.fill(truck.root.position);
      if (TOUR_VIEW) { views.tour(0); streamer.fill(focus); }
      crew.update(0, journey, truck, other, engine.camera); dockFx.update(journey); frontDoor.update(journey, crew.workerRoot, crew.forkDoor);
      for (const th of THEMES) th.looks?.(parts);
      truck.update(0);
      placeCamera(0);
      // Compile what only appears later too (rain, snow, stars, the country road and its cars, the
      // horn: truck.ts honk), so its first appearance doesn't stall a frame.
      countryWorld.group.visible = true; atmosphere.prepare(true); for (const th of THEMES) th.compile?.(true); truck.honk(0);
      engine.precompile(); engine.renderer.compile(backdrop.scene, backdrop.camera);
      countryWorld.group.visible = false; atmosphere.prepare(false); for (const th of THEMES) th.compile?.(false); truck.honk(-1);
    },
    render(ctx, frame) {
      let { t, dt } = frame;
      if (DEBUG_SCRUBTEST) t = scrubTestTime(t);
      if (DEBUG_VIEW === "scrub") { const t2 = t < 6 ? t : t - 4; dt = t2 - scrubPrev; scrubPrev = t2; t = t2; }   // test renders: a scrub back
      if (!baked) {
        captureCanvasClass(ctx);
        // Canvases exist now: paint the facade atlas (the city's buildings have none until then;
        // a failure throws, every frame).
        setFacadeAtlas(mats.solid, paintFacadeAtlas());
        kit.paintLiveries();
        // (What only comes into view later, sent and compiled now, at the start: geom.ts keepWarm.)
        kit.warm(engine.renderer, engine.scene);
        signAtlas.warm(engine.renderer, engine.scene); plateAtlas.warm(engine.renderer, engine.scene); marquee.warm(engine.renderer, engine.scene);
        keepMaterialWarm(engine.scene, mats.lamp);
        for (const m of Object.values(cityGround)) keepMaterialWarm(engine.scene, m);
        for (const th of THEMES) th.warm?.(parts);
        baked = true;
      }
      const target = Math.max(0, base + t);
      // The presentation runs on fixed ticks of journey time (see step); a scrub, a long jump ahead
      // or the first frame lands on a tick from a snapshot or from scratch, and replays from there.
      const K = Math.floor(target * TICK_HZ + 1e-6);
      // (A board keeps no snapshots: after a hitch it ticks on from where it was, keeping the
      // camera and the rest, unless starting afresh at the last 10 s boundary is fewer ticks.)
      const far = K > presK + 5 * TICK_HZ;
      if (presK < 0 || K < presK || (far && (PREVIEW || K - presK > K - boundaryAtOrBefore(K) || journey.cityAt(K / TICK_HZ) !== presCity))) {
        const ts = performance.now();
        if (presK < 0 && !PREVIEW) freshAt(K); else jumpTo(K);
        seekMs = performance.now() - ts;
      }
      while (presK < K) tick();
      // This frame's moment, between two ticks: a part-tick on top of the last one, undone after
      // drawing (never across a hand-over: that frame shows the tick, and the next tick hands over).
      let held: PresSnap | null = null;
      if (target - presK / TICK_HZ > 1e-7 && journey.cityAt(target) === presCity && target < journey.handOverAt) { held = partSnap = presSave(partSnap); step(target, target - presK / TICK_HZ, false, true); }
      // The moment the frame shows: its own, or the last tick's when there was no part-tick (the
      // street life is drawn there too, so it stays with the truck).
      const shown = held ? target : presK / TICK_HZ;
      const pr = lastRoad, inCity = journey.st.mode !== "country", alpha = journey.alphaAt(shown);
      const road = journey.st.mode === "country" ? journey.exitRoad : null;
      // Street life around the truck (none on the open road): simulated with the journey, drawn
      // between its last two steps.
      trafficView.time = shown; trafficView.draw(traffic, alpha, crowd.clowns);
      if (DEBUG_VIEW === "traffic") views.tour(0);   // (the vehicle it follows as drawn this frame: TrafficView.vehiclePose)
      crowd.draw(crowdView, alpha, shown, journey.hourAt(shown));
      ambient.update(shown, alpha, journey.plan, TOUR_VIEW ? focus : truck.root.position, inCity, blimp);
      monorail.update(shown, journey.plan);
      seaLife.update(shown);
      for (const th of THEMES) th.life?.(shown);   // (the landmarks' machinery: theme.ts)
      if (!TOUR_VIEW) streamRound(true);
      prepareNextCity();
      fleet.work(FLEET_MS);
      {
        const bd = backdropState(pr);
        const bc = bd.city === journey.st.city ? { style: journey.plan.style, seed: journey.st.citySeed } : { style: journey.exitRoad!.inp.toStyle, seed: journey.visits.citySeed(bd.city) };
        if (backdrop.built !== `${bc.style.id}/${bc.seed}`) backdrop.build(bc.style, bc.seed);
        backdrop.setPresence(bd.p);
      }
      // (The preview draws every sign before the frame, so a scrubbed frame shows the same signs.)
      if (PREVIEW) { signAtlas.bake(Infinity); plateAtlas.bake(Infinity); } else { signAtlas.bake(); plateAtlas.bake(); }
      marquee.update(shown);
      // Time of day from the clock, weather from the city (blended along the country road).
      const weather = road ? road.weatherAt(journey.countryU) : weatherMix(journey.climate.weather);
      const sky = road ? skyTmp.setHex(journey.plan.style.sky).lerp(skyTmp2.setHex(road.inp.toStyle.sky), road.blendAt(journey.countryS)).getHex() : journey.plan.style.sky;
      atmosphere.update(t, engine, backdrop, sky, weather, truck.toon);
      for (const th of THEMES) th.frame?.(parts, shown, weather);   // (the trucks' looks, the themes' skies: theme.ts)
      SETT_WET.value = weather.rain;   // (the Victorian city's wet stone: victorian-street.ts; the storybook's and the modern cities' too)
      truck.headlights = atmosphere.night > 0.3 || weather.fog > 0.5 || weather.rain > 0.5 || !!journey.country?.tunnelAt(journey.countryS, 40);
      LAMPS_ON.value = Math.max(THREE.MathUtils.clamp((atmosphere.night - 0.15) * 1.6, 0, 1), weather.fog > 0.5 || weather.rain > 0.5 ? 0.7 : 0);
      updateLampLights(truck.root.position);
      // The headlights' light on the road ahead (applyLampLight).
      {
        // (A carriage's oil lamps throw only a faint, short glow round its team.)
        const h = truck.heading, ahead = truck.frontX + 7.5 - 5 * truck.carriage, on = truck.headlights && atmosphere.night > 0.15;
        HEAD_LIGHTS.value[0].set(truck.root.position.x + Math.cos(h) * ahead, truck.root.position.z - Math.sin(h) * ahead, h, on ? 1 - 0.85 * truck.carriage : 0);
        HEAD_Y.value[0] = truck.root.position.y;   // (up on a freeway, a garage roof, a hill)
        if (!on) for (let k = 1; k < HEAD_LIGHTS.value.length; k++) HEAD_LIGHTS.value[k].w = 0;   // the other vehicles' too
        else {
          if (roadShown && journey.st.mode === "country" && journey.countryS > 400) countryWorld.headlights(HEAD_LIGHTS.value, 1, truck.root.position, HEAD_Y.value);
          else trafficView.headlights(HEAD_LIGHTS.value, 1, truck.root.position, HEAD_Y.value);
          // Freeway cars' too: the nearest of them and of the vehicles above share the slots.
          const spots = headSpots;
          spots.clear();
          cityCars.headlights(truck.root.position, 120, spots); roadCars.headlights(truck.root.position, 120, spots);
          if (spots.n) {
            const p = truck.root.position;
            for (let k = 1; k < HEAD_LIGHTS.value.length; k++) { const V = HEAD_LIGHTS.value[k]; if (V.w > 0) spots.add(Math.hypot(V.x - p.x, V.y - p.z), V.x, V.y, V.z, V.w, HEAD_Y.value[k]); }
            for (let k = 1; k < HEAD_LIGHTS.value.length; k++) {
              const q = spots.takeNearest();
              if (q) { HEAD_LIGHTS.value[k].set(q[1], q[2], q[3], q[4]); HEAD_Y.value[k] = q[5]; } else HEAD_LIGHTS.value[k].w = 0;
            }
          }
        }
      }
      // Dome lights after dark: the cargo box always, the cab while the truck is stopped for a job.
      updateHeadDirs();
      truck.interiorLight(INTERIOR_LIGHT.value, LAMPS_ON.value > 0, LAMPS_ON.value > 0 && journey.st.mode === "dwell");
      atmosphere.applyFog(engine);
      atmosphere.precipitation(t, engine.camera);
      engine.followSun(focus);
      crew.firstPerson(engine.camera);
      engine.draw(ctx);
      if (held) presLoad(held);
      if (DEBUG_MEMLOG > 0 && Math.floor(t / DEBUG_MEMLOG) !== memLogSlot) {
        memLogSlot = Math.floor(t / DEBUG_MEMLOG);
        (globalThis as any).gc?.();   // test builds: measure what is actually retained
        let objs = 0, sceneAB = 0; const seenG = new Set<any>(), seenA = new Set<any>();
        engine.scene.traverse((o: any) => {
          objs++;
          const g = o.geometry; if (!g || seenG.has(g)) return; seenG.add(g);
          for (const a of [...Object.values(g.attributes), g.index] as any[]) { const arr = a?.array; if (arr && !seenA.has(arr.buffer)) { seenA.add(arr.buffer); sceneAB += arr.buffer.byteLength; } }
        });
        const mi = engine.renderer.info.memory, pm = (globalThis as any).process?.memoryUsage?.();
        sys.log("MEMLOG " + JSON.stringify({ t: Math.round(t), city: journey.st.city, mode: journey.st.mode, geo: mi.geometries, tex: mi.textures, prog: engine.renderer.info.programs?.length ?? 0, objs, heap: pm ? Math.round(pm.heapUsed / 1e6) : -1, ext: pm ? Math.round(pm.external / 1e6) : -1, ab: pm ? Math.round(pm.arrayBuffers / 1e6) : -1, sceneAB: Math.round(sceneAB / 1e6), gc: typeof (globalThis as any).gc, rss: pm ? Math.round(pm.rss / 1e6) : -1, chunks: streamer.chunks.size, cached: streamer.cache.size, cacheMB: Math.round(streamer.cacheBytes / 1e6), restored: streamer.restored, prefetched: streamer.prefetched, pfPending: streamer.prefetchPending, plateFree: plateAtlas.freeSlots, built: streamer.built, signsFree: signAtlas.freeSlots }));
      }
      if (cfg.debugHud) {
        const st = journey.st, ns = journey.nextStop;
        const t = st.cityTime;
        hud.draw(ctx, engine.renderer, dt, [
          `city ${st.city} ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}  ${st.mode}${st.mode === "dwell" ? ":" + journey.dwellPhase().phase : ""}  ${st.truck}  ${st.v.toFixed(1)}m/s  cam ${director.beat}/${director.variant}`,
          `next ${ns ? ns.kind + " " + (ns.site?.name ?? "") : "-"}  stops ${st.stopsDone}`,
          `ledger in ${st.loaded} out ${st.unloaded} aboard ${journey.aboardUnits} ${st.loaded - st.unloaded === journey.aboardUnits ? "ok" : "MISMATCH"}  slots ${journey.aboardSlots}/${TRUCK_SLOTS[st.truck]}`,
          director.debugLine(truck),
          countryWorld.active ? `segments build ${countryWorld.lastBuildMs.toFixed(1)}/${countryWorld.maxBuildMs.toFixed(1)}ms` : `chunks ${streamer.chunks.size} q${streamer.pending} build ${streamer.lastBuildMs.toFixed(1)}/${streamer.maxBuildMs.toFixed(1)}ms seek ${seekMs.toFixed(0)}ms`,
        ]);
      }
    },
  };
}
