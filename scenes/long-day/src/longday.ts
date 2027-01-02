// The journey simulation drives the truck through the city from job to job, reversing into
// loading docks, swapping trucks at Ryder rental lots and moving on to a new city every ~30
// minutes; the camera director films it, and the crew (the driver and a dock worker) does the
// work at each stop.
import * as THREE from "three@0.187.0";
import { buildGarage } from "./garage.ts";
import { Batch, keepMaterialWarm, materialSpeck } from "./geom.ts";
import type { Config } from "./env.ts";
import type { Season } from "./climate.ts";
import { applyScifiMist } from "./city-scifi/scifi-air.ts";
import { captureCanvasClass } from "./canvas.ts";
import { ChunkStreamer, disposeTree } from "./chunks.ts";
import type { ChunkBuild } from "./chunks.ts";
import { ChunkCull, chunkSight } from "./chunkcull.ts";
import { OCCLUSION } from "./occlusion.ts";
import { applyCutaway, applyDriverSpot, cutReaches, updateCutaway, updateDriverSpot } from "./cutaway.ts";
import { Engine, EXACT_FOG, applyExactFog, oneOfEachKind } from "./engine.ts";
import { applySketchTone } from "./sketch.ts";
import { themeDesign } from "./designs.ts";
import { applyLampGlow, applyLampLight, SHIP_FLOODS, Atmosphere, domeReaches, HEAD_LIGHTS, HEAD_Y, INTERIOR_LIGHT, lampLightAt, setLampReach, updateHeadDirs, updateLampLights } from "./atmosphere.ts";
import { LAMPS_ON, NIGHT_GLOW } from "./nightlight.ts";
import { applyPaintTint } from "./cars.ts";
import { Hud } from "./hud.ts";
import { PuffSystem } from "./puffs.ts";
import { keepStrapsWarm, Truck, TruckKit } from "./truck.ts";
import type { TruckModel } from "./truckspec.ts";
import { drain } from "./slices.ts";
import { flyShip, parkedShip } from "./ship.ts";
import { makeFacadeMaterial, setFacadeAtlas } from "./facade.ts";
import { surrealFacades, surrealGround } from "./city-surreal/surreal-walls.ts";
import { surrealMovingSample } from "./city-surreal/surreal-moving.ts";
import { paintFacadeAtlas } from "./facadeart.ts";
import { makeLampMaterial, setSignalPreempt, setSignalTime } from "./signallamps.ts";
import { weatherMix } from "./climate.ts";
import { flownOverhead } from "./flight.ts";
import { plSetClock } from "./city-scifi/clock.ts";
import { RouteScenes } from "./city-scifi/life.ts";
import { plMovingSample } from "./city-scifi/moving.ts";
import { scifiMaterials } from "./city-scifi/scifi-walls.ts";
import { Ambushes } from "./city-scifi/ambush.ts";
import { Skirmishes } from "./city-scifi/skirmish.ts";
import { MarvelRunner } from "./city-surreal/marvel-runner.ts";
import { climbWall } from "./city-surreal/surreal-climb.ts";
import { kerbDoors, makeCityChunkBuilder, parkedObstacles, pavementObstacles } from "./city.ts";
import { CITY_HI, CITY_LO, cityDistance } from "./citylimits.ts";
import { applyCraftPaper, PCF, pcfGate } from "./city-popup/popup-craft.ts";
import { applyClay, clayCream, CLAY_REACH } from "./clay.ts";
import { truckLayout } from "./truckspec.ts";
import { ClayShade } from "./clayshade.ts";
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
import { CityMovers } from "./citymovers.ts";
import { StackSmoke } from "./stacksmoke.ts";
import { FreewayReach, FreewayTraffic, HeadSpots } from "./freeway.ts";
import { Frame, FW_BELOW, FW_TIP } from "./freewaygeom.ts";
import { Backdrop } from "./backdrop.ts";
import { SignNight } from "./signlight.ts";
import { pbkGlowMat } from "./city-popup/popup-backdrop.ts";
import { Traffic } from "./traffic.ts";
import { TrafficView } from "./trafficview.ts";
import { Crowd } from "./crowd.ts";
import { CrowdView } from "./crowdview.ts";
import { recordSkipped } from "./snap.ts";
import { Ambient } from "./ambient.ts";
import { ParcelBalloon } from "./city-scifi/scifi-balloon.ts";
import { TubeView, tubeHulls, tubeLines } from "./city-scifi/tubeview.ts";
import { Blimp } from "./blimp.ts";
import { cliffFloor } from "./seacliff.ts";
import { SeaLife } from "./sealife.ts";
import { applySetts, SETT_WET } from "./city-victorian/victorian-street.ts";
import { applyCandyPaving } from "./city-whimsy/whimsy-street.ts";
import { applyModernPaving } from "./paving.ts";
import { FIG_STYLE } from "./bodies.ts";
import { parkedLook } from "./styles.ts";
import type { ThemeId } from "./styles.ts";
import { THEMES } from "./theme.ts";
import { scifiPaintAhead } from "./city-scifi/scifi-theme.ts";
import type { PresPart, SceneParts } from "./parts.ts";
import { SEA_FAR, TownSea } from "./sea.ts";
import { FALLS_FAR, fallsHomes, fallsOf, fallsWaters, setFallsTime, warmFalls } from "./falls.ts";
import { StreetLife, TOWN_BEHIND } from "./life.ts";
import type { Scenario } from "./scenario.ts";
import { newJourney } from "./simrun.ts";
import { popupBlocks } from "./citypopup.ts";
import { forgetRows } from "./rows.ts";

const STREAM_RADIUS = 3;
const CULL_HIDDEN = true;   // (Chunks behind buildings are left out: chunkcull.ts. DEFINE it false to compare.)
const CUT_JUMP = 5;   // m between two frames, in a flown town: a camera that moves so far has cut
// A town with a waterfall is seen further than the others: streamed FALLS_RADIUS cells round the truck,
// with the haze starting FALLS_HAZE of the way to the view distance instead of HAZE_START, easing from
// one to the other over the last HAZE_EASE m of the road to the town's edge.
const FALLS_RADIUS = 5, HAZE_START = 0.5, FALLS_HAZE = 0.75, HAZE_EASE = 240;
// City chunks that leave the view are kept (ChunkStreamer's cache) up to this much geometry
// (about as much again in GPU buffers), so streets driven again come straight back, and the
// cells round the truck's route are built ahead into it. Kept chunks hold their sign and plate
// slots, so the cache sheds its oldest when either atlas runs low. The limit keeps Storybrook,
// whose blocks are the heaviest, inside a board's memory: at 512 MB it ran out within a minute.
const CHUNK_CACHE_BYTES = 128e6;
const SIGN_RESERVE = 64, PLATE_RESERVE = 48;
const LOOK_AHEAD = 10;   // how far ahead on the road (s) a themed land's looks and programs are readied
const FLEET_MS = 2;   // the fleet's templates are baked ahead for about this long a frame (fleet.ts FleetBaker.work)
// The camera's floor in a hill town (director.confine): the cone ahead of a moving camera looks
// CONE_S seconds of its motion ahead, at most CONE_M metres, sampled CONE_N times; a camera comes
// down at most CONE_DROP m/s (the load cameras' own lifts in keepInView move at about 6.6).
const CONE_S = 1, CONE_M = 8, CONE_N = 32, CONE_DROP = 8;
const FORK_SPOT_RADIUS = 1.8;   // the spotlight on the forklift in a docked trailer (m): it and its load, from the side
// Prefetch: the cells within the town's radius of the route ahead (sampled every PREFETCH_STEP m) and
// round the next stops, at most PREFETCH_MAX of them. Past those the streamer builds the next ring out
// as the truck comes to it (chunks.ts aheadCell).
const PREFETCH_STEP = 20, PREFETCH_MAX = 320, PREFETCH_STOPS = 3, ENTRY_PREFETCH = 3;   // ENTRY_PREFETCH: blocks on in from the gate built coming in to town

// What the host settles before the scene is built: the board's (main.ts) or the test entry's
// (tools/run.ts). The journey's config with its seed resolved, the wall clock at journey time 0 and
// the first city's season, the scenario ({} on the board), the journey time at scene time 0
// (simrun.ts startTime), whether to keep snapshots for scrubbing (the preview, or a scrub run), and
// a test render's hooks.
export interface LongDayOptions {
  cfg: Config; wall0: number; season: Season; scenario: Scenario; base: number; snapshots: boolean;
  test?: TestHooks;
}
// A test render's hooks into the scene (tools/run.ts), none of them set on the board. `camera`
// makes a camera asked after the director each tick; `frameTime` warps the frames' scene time (a
// scrub run's timeline); `onTick` is called at every presentation tick, `onRoad` as the road shown
// switches, `onFrame` after each frame is drawn; `journeyLog` and `vigLog` take the journey's and a
// cast vignette's log lines, and `snapSkipped` collects the snapshot fields left unsaved (snap.ts).
// `holdSecs` stands for a sign hold's compile time (a test render's own is nothing: its clock is
// virtual), so a render shows the hold.
// `playOn` plays every tick from the journey's start up to each frame, however far on it is, where
// a jump restarts at the 10 s boundary before it: what a frame shows is then what playing shows.
export interface TestHooks {
  camera?: (parts: SceneParts) => TestCamera;
  frameTime?: (t: number) => number;
  onTick?: (parts: SceneParts) => void;
  onRoad?: (pr: RoadPick) => void;
  onFrame?: (parts: SceneParts, t: number) => void;
  playOn?: boolean;
  holdSecs?: number;
  journeyLog?: (line: string) => void;
  vigLog?: (line: string) => void;
  snapSkipped?: Set<string>;
}
// A test camera (tools/run/views.ts). `frame` places the camera and returns true when it takes the
// frame, after the director has updated; `streams` says whether it streams the city round its own
// view this tick; `drawn` is called after the street life is drawn.
export interface TestCamera { frame(dt: number): boolean; streams(): boolean; drawn?(): void }   // (frame: true when it has placed the camera itself)
// The road the country world draws, and how far along it the truck is (pickRoad).
export type RoadPick = { road: CountryRoad; u: number; s: number; dx: number; dz: number };

export function buildLongDay({ sys }: SceneInputs, o: LongDayOptions): Scene {
  const cfg = o.cfg, T = o.test;
  let engine: Engine, streamer: ChunkStreamer, hud: Hud;
  const chunkCull = new ChunkCull();
  let clayShade: ClayShade, puffs: PuffSystem, kit: TruckKit, fleet: FleetBaker, truck: Truck, journey: Journey, mats: CityMaterials, director: Director, crew: Crew, dockFx: DockFx, frontDoor: FrontDoorFx;
  let other: Truck | null = null;
  const backdrop = new Backdrop();
  let seekMs = 0;   // the last seek's cost (debug HUD)
  let worldOff: [number, number] | null = null;   // (worldOffset's, taken afresh after each move of the world and each city built)
  let traffic: Traffic, trafficView: TrafficView, crowd: Crowd, crowdView: CrowdView, ambient: Ambient, blimp: Blimp, seaLife: SeaLife, countryWorld: CountryWorld, elevatedReach: ElevatedReach, monorail: Monorail, stackSmoke: StackSmoke, cityMovers: CityMovers;
  let freewayReach: FreewayReach, cityCars: FreewayTraffic, roadCars: FreewayTraffic;
  let roadFrame: { road: CountryRoad; F: Frame } | null = null;
  let atmosphere: Atmosphere;
  // (The parts the themes and the test views draw on: parts.ts.)
  const parts: SceneParts = {
    get engine() { return engine; }, get backdrop() { return backdrop; }, get atmosphere() { return atmosphere; }, get journey() { return journey; },
    get truck() { return truck; }, get other() { return other; }, get traffic() { return traffic; }, get trafficView() { return trafficView; }, get crowd() { return crowd; }, get ambient() { return ambient; }, get monorail() { return monorail; }, get cityMovers() { return cityMovers; },
    get crew() { return crew; }, get streamer() { return streamer; }, get focus() { return focus; }, worldOffset: () => worldOffset(),
    get director() { return director; }, get tick() { return presK; }, get fogClear() { return fogClear; },
  };
  const testCam = T?.camera?.(parts) ?? null;
  let sea: TownSea, ambushes: Ambushes, skirmishes: Skirmishes, routeScenes: RouteScenes, marvels: MarvelRunner;
  let roadShown: CountryRoad | null = null;
  const skyTmp = new THREE.Color(), skyTmp2 = new THREE.Color();
  const headSpots = new HeadSpots();   // (the headlight slots' candidates, reused every frame)
  let baked = false, cityShown = -1, tabletKey = "";
  let lastMode: Mode | "" = "";
  const focus = new THREE.Vector3(), aheadDir = { x: 0, z: 0 };
  const pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  let testFilmed = false;   // (a test render's camera has the last step's picture)
  const drawnAt = new THREE.Vector3();   // (where the truck is drawn, which a marvel may move)
  const spotSeat = new THREE.Vector3(), spotChest = new THREE.Vector3();
  let base = 0;          // journey time at scene time 0
  let lastX = NaN, lastZ = 0;   // the truck's last rendered position, for wheel travel



  const HOLDS = !o.snapshots || T?.holdSecs !== undefined;   // (The preview, which scrubs, has no holds, unless a test render asks for one.)
  const readied = new Set<ThemeId>();   // (the themes whose programs are compiled or queued: readyItems)
  // A hold (render), at a road sign: what to compile on the next frame, the journey time held
  // back so far, and while the scene time is under holdTill, the journey time held at holdAt.
  let holdNext: THREE.Object3D[] | null = null, holdBy = 0, holdTill = -1, holdAt = 0;
  let fleetRoad: CountryRoad | null = null;   // (the road whose truck stops' templates are queued: prepareNextCity)
  let cityGround: Record<"modern" | "setts" | "candy", THREE.Material>;   // (the city's blocks' ground, by the paving it adds: setup)
  let buildingFree: THREE.Material;    // (the buildings' material away from the truck: pickBuildings)
  let buildingPaper: THREE.Material[];   // (the buildings' material with the pop-up town's paper finish, by the truck and away from it: setup)
  let roadCandy: THREE.Material;   // (the shared ground with the candy paving too: the country road's stretch by the whimsy city)
  // Each city block's buildings in view take the material for this frame: whole where the cutaway, a spot or
  // the truck's dome lights could reach them, else the one without those. That one never discards a pixel, so
  // the board's GPU skips what is hidden behind it (cutaway.ts cutReaches).
  // The sketch city's lines (sketch.ts) are drawn only for the blocks that come within INK_FAR.
  const reachS = new THREE.Sphere(), INK_FAR = 150;   // m
  const pickBuildings = () => {
    for (const { obj } of streamer.chunks.values()) for (const m of obj.children as THREE.Mesh[]) {
      const ink = (m as THREE.Object3D as THREE.LineSegments).isLineSegments;
      if (!m.visible || (!ink && m.material !== mats.solid && m.material !== buildingFree)) continue;
      m.updateWorldMatrix(true, false);   // (a chunk new this frame has not been placed yet)
      reachS.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
      // (By layer, since `visible` is chunkCull's, which leaves some chunks' pieces as they are.)
      if (ink) { if (reachS.distanceToPoint(engine.camera.position) <= INK_FAR) m.layers.enable(0); else m.layers.disable(0); continue; }
      m.material = cutReaches(reachS) || domeReaches(reachS) ? mats.solid : buildingFree;
    }
  };
  // Stand-ins of what only a theme's land draws, for the programs its city needs: the grounds with
  // its paving (the country road's candy stretch among them), the buildings' paper finish and the
  // theme's samples (theme.ts).
  const readyItems = (id: ThemeId): THREE.Object3D[] => [
    ...(id === "whimsy" ? [cityGround.candy, roadCandy] : id === "victorian" ? [cityGround.setts] : id === "popup" ? buildingPaper : []).map((m) => materialSpeck(m)),
    ...(id === "scifi" ? [...truck.shipMeshes, ...crew.flownMeshes, ...TubeView.samples(), ...ParcelBalloon.samples(), plMovingSample(), ...Object.values(scifiMaterials()).map((m) => materialSpeck(m)), ...ambushes.warm()] : []),
    ...(id === "surreal" ? [surrealMovingSample(), ...surrealFacades().map((m) => materialSpeck(m)), materialSpeck(surrealGround())] : []),
    ...(id === "popup" ? [materialSpeck(buildingPaper[0], "plain")] : []),   // (what the buildings' material draws in instances)
    ...THEMES.flatMap((th) => (th.id === id && th.samples ? th.samples() : [])),
  ];
  // The truck's parts in the looks it takes near Fizzlebury, Ravensgate and Futura, whose morph targets need programs of
  // their own. Each look is made on a truck that is thrown away, and a box truck and a tractor-trailer have every
  // program that the five models need. What rides in the truck in the crew's material is bent with it, so that
  // material is drawn on one of the truck's own bent parts too.
  function* lookItems(): Generator<THREE.Object3D[]> {
    for (const model of ["box26", "tractor"] as const) for (const look of ["toon", "carriage", "atomic"] as const) {
      const t = new Truck(kit, model);
      t[look] = 1;
      drain(t.shapeSteps()); t.update(0);
      const kinds = oneOfEachKind(t.root) as THREE.Mesh[], bent = kinds.find((o) => o.material === kit.paint && o.geometry.morphAttributes.normal && !o.geometry.morphAttributes.color);
      yield bent ? [...kinds, new THREE.Mesh(bent.geometry, crew.material)] : kinds;
      t.dispose();
    }
  }
  // The next city, ahead of the hand-over, a few pieces of it a frame, so no one frame does it all:
  // its street graph (Journey.prepareNext), then its sea and the life on it. (buildCity takes them
  // in; all pure functions of the seed, so when they are built changes nothing else.)
  function prepareNextCity() {
    // (The fleet's templates for the road ahead's truck stops and the next city, baked ahead: fleet.ts.)
    const ex = journey.exitRoadAhead;
    if (ex && ex !== fleetRoad) { fleetRoad = ex; for (const [toon, carriage, atomic, clay] of truckStopLooks(ex)) for (const m of TRUCK_STOP_MODELS) fleet.ahead(m, toon, carriage, atomic, false, clay ? "clay" : null); }
    journey.prepareKerb();   // (the door search for the kerb stop ahead: journey.ts)
    const P = journey.prepareNext(2);
    if (!P) return;
    if (P.flown && scifiPaintAhead()) return;   // (its walls' patterns and signs, before a sign's hold compiles what draws them)
    fleet.aheadCity({ ...parkedLook(P.style), ship: !!P.flown });
    if (!sea.prepare(P)) return;
    seaLife.prepare(P, 1);
    if (P.style.theme?.id !== "surreal") return;
    const G = P.graph;
    if (!PREVIEW) marvels.come(P, G.nodes[G.gates[journey.nextEntryGate]!.node]);
  }
  // (fallsHaze gives where the haze starts in a town with a waterfall, by the camera's distance from
  // the town's edge.)
  const fallsHaze = (c: THREE.Vector3) => {
    const lo = CITY_LO * BLOCK, hi = (CITY_HI + 1) * BLOCK, off = Math.max(lo - c.x, c.x - hi, lo - c.z, c.z - hi, 0);
    return THREE.MathUtils.lerp(FALLS_HAZE, HAZE_START, Math.min(1, off / HAZE_EASE));
  };
  let townRadius = STREAM_RADIUS;   // (This many cells are streamed round the truck in this town: FALLS_RADIUS by a waterfall.)
  function buildCity() {
    worldOff = null;
    streamer?.clear();
    forgetRows();   // (the last city's designs)
    sea.build(journey.plan);
    seaLife.build(journey.plan);
    marvels.city(journey.plan);
    FIG_STYLE.theme = journey.plan.style.theme?.id ?? null;
    const look = { ...parkedLook(journey.plan.style), ship: !!journey.plan.flown };
    if (trafficView) trafficView.ryder = look;
    const dockOf = (bx: number, bz: number) => { const L = siteLayout(journey.plan, bx, bz); return L.kind === "dock" ? L : null; };
    for (const th of THEMES) th.city?.(journey.plan, dockOf);   // (each theme's landmark: theme.ts)
    const falls = journey.plan.hasFalls;
    townRadius = falls ? FALLS_RADIUS : STREAM_RADIUS; engine.hazeStart = falls ? fallsHaze : () => HAZE_START;
    engine.seaFar = journey.plan.outline.sea !== null ? SEA_FAR : falls ? FALLS_FAR : 0;
    setLampReach(!journey.plan.ground.flat || !!journey.plan.flown, journey.plan.flown ? journey.plan.flown.lanes + 28 : journey.plan.ground.peak);   // (a flown town's lamps light their own deck alone)
    EXACT_FOG.value = journey.plan.ground.flat ? 0 : 1;
    engine.setSky(journey.plan.style.sky);
    // (Already up on the road in, as the town's skyline rose: backdropState.)
    backdrop.build(journey.plan.style, journey.st.citySeed, journey.climate.snowCover);
    // Each chunk's tall parts go into the occlusion map the camera consults (occlusion.ts).
    fleet.aheadCity(look);
    // (A themed city's ground draws its own paving, and the sketch city has materials of its own:
    // themebuild.ts ThemeBuild.groundPaving, chunkMaterials.)
    const theme = journey.plan.style.theme, TB = theme ? themeDesign(theme.id) : null;
    const chunkMats = TB?.chunkMaterials?.(mats.lamp) ?? { ...mats, ground: cityGround[TB?.groundPaving ?? "modern"] };
    const build = makeCityChunkBuilder(chunkMats, journey.plan, (st) => fleet.build(look.toon || look.carriage || look.atomic ? st.map((x) => ({ ...x, toon: look.toon, carriage: look.carriage, atomic: look.atomic })) : st, look.body));
    const ground = journey.plan.ground;
    const withOcclusion = function* (cx: number, cz: number): ChunkBuild {
      const g = yield* build(cx, cz);
      // (The block holds its sign slots and lamp sites from here: dropped at one of these yields, as
      // ChunkStreamer.clear does, it hands them back. Measuring a large chunk for the culling takes
      // as long as a small one takes to build, so it has a frame to itself.)
      let dropped = true;
      try {
        yield "frame";
        if (g?.userData.masses) { g.userData.sight = chunkSight(g, g.userData.masses); yield "frame"; }
        dropped = false;
      } finally { if (dropped && g) disposeTree(g); }
      if (g) {
        // (A hill town's ground goes in under the whole chunk: occlusion.ts.)
        const f = OCCLUSION.add(g, cx * BLOCK, cz * BLOCK, [chunkMats.ground, ...fallsWaters()], "city", ground, BLOCK, journey.plan.flown ? flownOverhead(journey.plan.graph, cx, cz, BLOCK) : g.userData.over ?? null), u = g.userData, F = journey.plan.flown;
        // (With a flown town's people tubes over it, each by itself, since they pass over one another.)
        const fs = [f, ...(F?.tubes ? tubeHulls(tubeLines(F.tubes, F.lanes), cx * BLOCK, cz * BLOCK, BLOCK).map((h) => OCCLUSION.add(h, 0, 0, [], "tube", null, 0, "all")) : [])];
        const prev = u.onDispose, stash = u.onStash, restore = u.onRestore;
        u.onDispose = () => { prev?.(); for (const o of fs) OCCLUSION.remove(o); };
        u.onStash = () => { stash?.(); for (const o of fs) OCCLUSION.remove(o); };
        u.onRestore = () => { restore?.(); for (const o of fs) OCCLUSION.restore(o); };
      }
      return g;
    };
    // (A city block is drawn whole from the tile holding its centroid, which a wide one, such as a
    // hill town's bank, can put past the stream's radius: those tiles are built too.)
    const plan = journey.plan, G = plan.graph, hasFalls = fallsOf(plan).length > 0;
    streamer = new ChunkStreamer(engine.world, BLOCK, withOcclusion, townRadius, 1, (cx, cz) => cityDistance(cx, cz) > RING, (cx, cz) => hasFalls ? [...G.homesOver(cx, cz), ...fallsHomes(plan, cx, cz)] : G.homesOver(cx, cz));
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
        if (bx !== lx || bz !== lz) { lx = bx; lz = bz; ring(bx, bz, townRadius); }
      }
    }
    // (Coming in to town, no path yet: the blocks round the gate it comes in by, and on in from it, so
    // they are built while it is still out on the road, not as it arrives: on a board too slow to
    // build them then, the fog that hides what isn't built would roll in over the town.)
    if (st.mode === "inbound") {
      const g = journey.plan.graph.gates[journey.entryGate]!, n = journey.plan.graph.nodes[g.node], ix = -[1, 0, -1, 0][g.dir], iz = -[0, -1, 0, 1][g.dir];
      for (let k = 0; k <= ENTRY_PREFETCH && cells.length < PREFETCH_MAX; k++) ring(Math.floor(n.x / BLOCK) + ix * k, Math.floor(n.z / BLOCK) + iz * k, townRadius);
    }
    for (const p of st.stops.slice(0, PREFETCH_STOPS)) if (p.site && cells.length < PREFETCH_MAX) ring(p.site.bx, p.site.bz, townRadius);
    if (cells.length > PREFETCH_MAX) cells.length = PREFETCH_MAX;
    streamer.setPrefetch(cells);
  }

  const shipPose = parkedShip(), sparePose = { ...parkedShip(), gear: 1 };
  let revFrom: number | null = null;   // the trailer's articulation as reversing began
  function placeTruck(dt: number, jumped: boolean) {
    const p = journey.renderPose(pose);
    const moved = jumped || Number.isNaN(lastX) ? 0 : Math.hypot(p.x - lastX, p.z - lastZ) * (journey.st.mode === "reverse" ? -1 : 1);
    lastX = p.x; lastZ = p.z;
    const wheels = marvels.wheels(journey);   // (in a marvel they turn as it says: marvel-runner.ts)
    truck.follow(p.x, p.z, p.h, p.k, wheels ? wheels.v * dt : moved);
    const m = journey.st.mode, pr = m === "country" || m === "inbound" ? pickRoad0() : null;
    const aboard = journey.countryAboard;
    truck.speed = aboard ? 0 : journey.st.v; truck.accel = aboard ? 0 : journey.accel;
    if (wheels) { truck.speed = wheels.v; truck.accel = wheels.a; }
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
    // Out of town, the road's hills (and up an on-ramp onto a freeway); in town, up a garage's
    // ramps and on its roof, down a freeway's off-ramp, and a hill town's streets, where a trailer
    // swung to its yaw above pitches to stand on the ground (Truck.standOn).
    if (pr && pr.s > 0) truck.standOn(pr.road.truckY(pr.s), pr.road.truckGrade(pr.s, truck.wheelbase), null);
    else { const lift = journey.truckLift(truck.wheelbase); truck.standOn(lift.y, lift.grade, m === "country" || m === "inbound" ? null : journey.plan.ground); }
    // (Flying: its hull's own motion, and its wheels folded away over the first metres up.)
    const H = journey.flight();
    truck.hull = H;
    // (A truck is a ship there, ship.ts, whose tail and tube its crew work.)
    truck.ship = flyShip(shipPose, journey).morph > 0 ? Object.assign(shipPose, journey.shipCrew()) : null;
    // (A billboard ambush, and how the ship takes it: city-scifi/ambush.ts.)
    ambushes.at(m === "drive" ? journey.st.ambush ?? null : null, journey.st.s - (1 - journey.alpha) * journey.lastStep);
    ambushes.act(H, truck.ship);
  }

  // The soft floodlight a ship throws by night on what is under its tail while that is open (atmosphere.ts SHIP_FLOODS).
  const FLOOD = 0.32, FLOOD_TUBE = { y: 0.8, at: [[-5, 0], [-6.5, 3.5]] }, FLOOD_RAMP = { y: 3.4, at: [[-10, 0.5], [-9.5, 4.5]] };
  const floodAt = new THREE.Vector3();
  function shipFloods(t: Truck) {
    SHIP_FLOODS.length = 0;
    const p = t.ship;
    if (!p || p.petal < 0.02) return;
    t.root.updateMatrixWorld();
    const F = p.tubeLen > 0 ? FLOOD_TUBE : FLOOD_RAMP;
    for (const [x, z] of F.at) { floodAt.set(x, F.y, z).applyMatrix4(t.root.matrixWorld); SHIP_FLOODS.push(floodAt.x, floodAt.y, floodAt.z, FLOOD * Math.min(1, 2 * p.petal)); }
  }

  function newTruck(model: TruckModel) {
    const t = new Truck(kit, model, puffs);
    marvels.rig.add(t.root);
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
    t.root.visible = true;   // (a second truck's is step's to set: it may wait for its look)
    return t !== prev;
  }

  // Keep the second truck in step with the journey: the spare parked ahead at a swap stop,
  // which becomes the driven truck at the hand-over, leaving the old one parked.
  function syncTrucks() {
    const st = journey.st;
    // (A new driven truck, somewhere else: its wheels and trailer don't travel from where the last one stood.)
    if (placeTrucks(st.truck, st.spare ?? st.parked?.model ?? null)) { tabletKey = ""; lastX = NaN; }
    if (other) {
      const y = journey.otherPose(pose) ?? 0;
      other.follow(pose.x, pose.z, pose.h, 0, 0); other.standOn(y, 0, null);
      other.ship = journey.plan.flown ? sparePose : null;   // (it hovers in the lane, as the truck does)
      other.speed = 0; other.accel = 0; other.engineOn = false; other.reversing = false; other.hazards = false; other.signal = 0; other.headlights = false;
    }
  }


  // A chase camera that drifts over a block below its roofs either rises over them or, among
  // towers, is pulled in along its line to the truck until it is back over the street.
  const chaseTmp = new THREE.Vector3(), driverChest = new THREE.Vector3();
  // The drive camera's target, moved out of the buildings (Director.avoidBuildings): over low
  // roofs it rises above the roofline; among towers it comes in over the street towards the truck.
  // (Heights are over the ground at the point: a hill town's lots stand on it.)
  function chaseTargetOutOfBuildings(c: THREE.Vector3, t: THREE.Vector3, rise: boolean) {
    const plan = journey.plan;
    let roof = 0, base = 0;
    const inBuildings = (x: number, z: number) => {
      // Lots fill each block right to its sidewalks; keep five metres clear of them (closer, a
      // wall fills half the frame).
      const blk = plan.graph.blockNear(x, z, 5);
      if (!blk?.inCity) return false;
      const bx = blk.kx, bz = blk.kz;
      const d = plan.district(bx, bz);
      if (d === "park") return false;
      roof = d === "downtown" ? 22 + 90 * plan.downtownHeight(bx, bz) * plan.style.towerScale : 17;
      base = plan.decks.at(x, z);
      return c.y < base + roof + 3;
    };
    if (!inBuildings(c.x, c.z)) return false;
    if (rise && roof + 6 <= 40) { c.y = base + roof + 6; return true; }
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
    else if (streamer.radius > townRadius && fogClear >= 0 && fogClear <= (townRadius + 0.6) * BLOCK) streamer.setRadius(townRadius);
  }
  // The city streamed round the truck at that radius. `ahead`: also build ahead of need (prefetch,
  // the next ring out), as frames do.
  function streamRound(ahead: boolean) {
    // (Outside town only as it comes in: the town it is coming to, round its gate.)
    if (ahead) { aheadDir.x = Math.cos(truck.heading); aheadDir.z = -Math.sin(truck.heading); if (!truckOutside() || journey.st.mode === "inbound") updatePrefetch(); }
    streamer.update(truck.root.position, ahead ? aheadDir : null);
  }

  function placeCamera(dt: number) {
    director.update({ journey, truck, other, dt, cargo: crew.cargo, way: crew.wayAt, fork: crew.forkAt, driver: crew.inSeat ? null : driverChest.copy(crew.driver.root.position).setY(crew.driver.root.position.y + 1.1) });
    // (While an ambush has the camera it is outside the ship, though the director's own shot may be the driver's view.)
    const filmed = ambushes.camera(engine.camera), inside = director.interior && !filmed;
    if (testFilmed = !!testCam?.frame(dt)) return;   // (a test render's camera: tools/run/views.ts)
    const cam = engine.camera;
    truck.interiorView = inside;
    focus.copy(truck.root.position);
    updateCutaway(cam, truck.cutBoxes, director.cutaway);   // (only what stands between the camera and the truck)
    // The driver spotlight (cutaway.ts): only while the truck's door is open at a stop (journey.driverSpotOn), and
    // the driver is out of the seat and the camera outside; never following them into a facility.
    const d = crew.driver.root.position;
    const out = !inside && !crew.inSeat && !crew.indoors && journey.driverSpotOn;
    // Otherwise, while the forklift is in a docked trailer, the spotlight is on the forklift
    // (crew.forkSpot), wide enough for it and its load. The teammate on a team lift gets a second
    // spot on the same terms as the driver's (crew.mateSpot).
    const mate = !inside && journey.driverSpotOn ? crew.mateSpot : null;
    if (out) updateDriverSpot(cam, spotChest.copy(d).setY(d.y + 1.1), 1.0, mate);
    else updateDriverSpot(cam, inside ? null : crew.forkSpot, FORK_SPOT_RADIUS, mate);
    // The view: as far as the city is built round the camera (never further, so nothing is seen
    // popping in), and out on the open land the country's longer view; eased across the edge of town.
    // (The camera's height is over the ground under it: a hill town's high street sees no further
    // past what is built than a low one.)
    const gr = journey.plan.ground, up = gr.flat ? cam.position.y : Math.max(0, cam.position.y - gr.at(cam.position.x, cam.position.z));
    // (With nothing unbuilt in range, as at the edge of a town, it is taken as far as the stream keeps. An endless one would leave fogClear NaN from then on, and the haze at the engine's 400 m.)
    const clear = streamer.clearDistance(cam.position.x, cam.position.z), hard = Math.hypot(Number.isFinite(clear) ? clear : (streamer.radius + 1) * BLOCK, up);
    const outside = cityDistance(Math.floor(focus.x / BLOCK), Math.floor(focus.z / BLOCK)) > 0;
    const want = outside ? Math.min(COUNTRY_CLEAR, hard) : streamer.radius > townRadius ? Math.min(hard, (townRadius + 0.5) * BLOCK) : hard;
    // (Over a flown town a cut, whoever makes it, goes straight to the new place's view. Easing there would open the haze in plain sight.)
    const jump = !!journey.plan.flown && !outside && Math.hypot(cam.position.x - camX, cam.position.z - camZ) > CUT_JUMP; camX = cam.position.x; camZ = cam.position.z;
    fogClear = fogClear < 0 || dt === 0 || jump ? want : Math.min(hard, fogClear + (want - fogClear) * (1 - Math.exp(-dt / 1.5)));
    engine.setViewDistance(fogClear, cam.position.distanceTo(focus));
    streamer.setCamera(cam.position.x, cam.position.z);   // (the next stream builds round the camera too)
  }

  // ---- the way in and out of town ---------------------------------------------------------------
  // The road the country world draws, and how far along it the truck is: the road out of town once
  // the way out is planned; after the next city takes over out on the road, that same road moved into
  // the new city's coordinates (continuous playback) or, after a seek, the arrival straight alone;
  // none once the truck is well into town (or the way out is still far off).
  const tmpPose: Pose = { x: 0, z: 0, h: 0, k: 0 }, tmpPose2: Pose = { x: 0, z: 0, h: 0, k: 0 };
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
    // (The trucks too: the next placeTruck drags a trailer from where its tractor stood.)
    for (const t of [truck, other]) if (t) { t.root.position.x += dx; t.root.position.z += dz; }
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
  const PREVIEW = o.snapshots;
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
  type PresOwn = { lastX: number; lastZ: number; camX: number; camZ: number; fogClear: number; lastMode: Mode | ""; tabletKey: string; revFrom: number | null; radius: number };
  const presOwn: PresPart<PresOwn> = {
    save(m = {} as PresOwn) { m.lastX = lastX; m.lastZ = lastZ; m.camX = camX; m.camZ = camZ; m.fogClear = fogClear; m.lastMode = lastMode; m.tabletKey = tabletKey; m.revFrom = revFrom; m.radius = streamer.radius; return m; },
    load(m) { ({ lastX, lastZ, camX, camZ, fogClear, lastMode, tabletKey, revFrom } = m); streamer.setRadius(m.radius); },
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
    T?.onTick?.(parts);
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
    streamer.setRadius(townRadius);   // (A fresh start takes the town's own radius, and step widens it out of town.)
    countryWorld.setRoad(null); roadShown = null;
    presCity = -1; presK = k;
    step(k / TICK_HZ, 0, true);
    if (PREVIEW && onBoundary(k) && !snaps.has(k)) snaps.set(k, presSave());
    T?.onTick?.(parts);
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
      T?.onRoad?.(pr);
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
      elevatedReach.update(journey.plan, rr, fresh);   // (a piece a frame, all at once after a jump)
      freewayReach.update(journey.plan, rr, fresh);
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
    else countryWorld.setBase(truck.root.position.x, truck.root.position.z, (journey.plan.style.theme && journey.plan.style.townGround) ?? countryWorld.groundOf(BIOME_OF[journey.plan.style.id], journey.climate), journey.plan.lowWater ? -1.7 : -0.3);
    const inCountry = journey.st.mode === "country";
    syncTrucks();
    // (The lights run on the city's clock, as the journey and street life see them.)
    setSignalTime(journey.clockTime + journey.frac); setFallsTime(journey.clockTime + journey.frac);
    setSignalPreempt(inCountry ? [] : journey.st.preempt ?? [], journey.clockTime + journey.frac);
    placeTruck(dt, fresh);
    for (const th of THEMES) th.tick?.(parts, time, dt, fresh, part);   // (the pop-up town's panels: theme.ts)
    stopAnimation();
    updateTablet();
    crew.update(dt, journey, truck, other, engine.camera); dockFx.update(journey); frontDoor.update(journey, crew.workerRoot, crew.forkDoor);
    for (const th of THEMES) th.looks?.(parts);   // (the trucks' looks: theme.ts)
    puffs.from = marvels.puffsFrom(journey, truck);
    truck.update(dt, time); crew.ride(truck);
    puffs.from = null;
    truck.honk(journey.honking);   // (out of a gridlock: journey.ts JAM_HONK)
    // (A second truck new to a themed city waits out of sight while lookAhead makes its look, a few
    // steps a frame, rather than having update make it in one: at a jump, or in the preview, at once. So does a spare ship.)
    if (other) other.root.visible = fresh || PREVIEW || !(other.looksPending || (other.ship && other.shipsPending));
    other?.update(dt, time);
    puffs.update(dt);
    // (The preview also streams exactly what is round the truck at every tick, not only when a frame
    // is drawn: the view distance follows what is built, so it then depends only on the tick, and a
    // scrub's catch-up ticks see what playing forward saw. A part-tick leaves both to the frame.)
    if (!testCam?.streams() && !part) { streamRadius(); if (streamer.exact) streamRound(false); }
    placeCamera(dt);
  }
  recordSkipped(T?.snapSkipped ?? null);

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
  let inTown = 0;      // how far the journey's own city stands on the skyline (backdropState)
  let camX = NaN, camZ = NaN;   // (where the camera last stood)
  let fogClear = -1;   // the view distance in use (eased through the edge of town)

  // The engine, the hazards and the brake hiss through a stop (the crew works the doors). A truck
  // switched off at a swap shows no hazards.
  function stopAnimation() {
    const st = journey.st;
    if (st.mode === "dwell" && lastMode !== "dwell") truck.hiss();
    lastMode = st.mode;
    truck.engineOn = journey.switches.engine && (marvels.wheels(journey)?.v ?? 1) > 0.02;   // (off while the truck stands in a marvel)
    truck.hazards = truck.engineOn && (st.mode === "dwell" || st.mode === "reverse" || journey.countryStopped);
    truck.signal = journey.indicator; truck.reversing = st.mode === "reverse";
  }

  function updateTablet() {
    const road = journey.country;
    if (road) {
      const key = "country" + road.inp.toName;
      if (key !== tabletKey && truck.setTablet("Next stop", road.inp.toName, `${journey.aboardUnits} aboard`)) tabletKey = key;
      return;
    }
    const stop = journey.nextStop;
    const name = stop?.site?.name ?? (stop?.kind === "depart" ? "Highway" : "Cruising");
    const head = stop?.kind === "pickup" ? "Pick up" : stop?.kind === "swap" ? "Swap truck" : stop && stop.kind !== "depart" ? "Drop" : "Next stop";
    const what = stop?.kind === "swap" ? `to ${stop.truck}` : stop && stop.kind !== "depart" ? `${stop.units} ${CARGO_BY_ID.get(stop.cargo)!.name}` : `${journey.aboardUnits} aboard`;
    const key = head + name + what;
    if (key !== tabletKey && truck.setTablet(head, name, what)) tabletKey = key;   // (none before canvases exist: drawn on the first frame)
  }

  return {
    async setup() {
      // A steady 30 frames a second, since a busy street's frame takes longer than one of the display's
      // 60 Hz refreshes. (A board on software before 1.4.2 lacks the call and plays at up to 60.)
      sys.requestPacing?.({ fps: 30, queue: 1 });
      engine = new Engine(sys);
      engine.backdrop = backdrop;
      ATLAS_UPLOAD.renderer = engine.renderer;   // (the sign and plate atlases upload just what they draw)
      hud = new Hud();
      const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles, climb: climbWall };
      base = o.base;
      // (Given visits, from the start: the first frame seeks to `base` and plays the first visit up
      // to it with its street life, however long the visit ran past its planned slot. Else at base's
      // planned city, quick however far in: simrun.ts newJourney.)
      const tl = performance.now(), run = newJourney({ cfg, season: o.season, scenario: o.scenario, wall0: o.wall0, probes, journeyLog: T?.journeyLog, vigLog: T?.vigLog }, base);
      seekMs = performance.now() - tl;
      journey = run.journey;
      journey.keyframing = journey.keepNeighbours = o.snapshots;   // (only the preview scrubs)
      puffs = new PuffSystem(engine.scene);
      kit = new TruckKit();
      fleet = new FleetBaker(kit);
      {
        const solid = new THREE.MeshLambertMaterial({ vertexColors: true }); applyLampLight(solid);
        marvels = new MarvelRunner(engine, { solid, glow: pbkGlowMat, get facade() { return mats.solid; } }, solid);
      }
      truck = newTruck(journey.st.truck);
      keepStrapsWarm(engine.scene);
      ambushes = new Ambushes(engine.scene); skirmishes = new Skirmishes(engine.scene);
      placeTruck(0, true);
      syncTrucks();
      director = new Director(engine.camera, cfg.seed);
      director.avoidBuildings = chaseTargetOutOfBuildings;
      director.confine = (pos, from, dt, cut) => {
        // In a hill town, over its ground everywhere in its land: its streets, lots, parks and the
        // countryside's hills (the country road's land is 0 there: ground.ts ring).
        const gr = journey.plan.ground;
        if (!gr.flat) {
          // The floor is the ground lifted 1.2 m, raised ahead of a moving camera by a cone along
          // its motion: over the next CONE_S seconds of it, at most CONE_M metres, the ground less
          // CONE_M metres for each such span. A camera crossing a terrace's edge upwards then
          // climbs a tier over at most CONE_S seconds, in steps of CONE_M / CONE_N metres, and a
          // camera starting or stopping fades the cone in and out with its speed.
          const ground = (x: number, z: number) => cliffFloor(journey.plan, x, z, gr.at(x, z));
          let floor = ground(pos.x, pos.z);
          const dx = pos.x - from.x, dz = pos.z - from.z, d = Math.hypot(dx, dz);
          const L = cut || dt <= 0 ? 0 : Math.min(CONE_M, d / dt * CONE_S);
          if (L > 1e-3) for (let i = 1; i <= CONE_N; i++) {
            const k = L * i / CONE_N;
            floor = Math.max(floor, ground(pos.x + dx / d * k, pos.z + dz / d * k) - CONE_M * i / CONE_N);
          }
          // Coming down (off a raised lot, or once the cone has passed) it sinks at most CONE_DROP
          // metres a second.
          pos.y = Math.max(pos.y, floor + 1.2, cut ? -1e9 : from.y - CONE_DROP * dt);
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
      director.underDeck = (x, z) => {
        for (const F of [journey.plan.freewayFrame, roadFrame && roadShown === roadFrame.road ? roadFrame.F : null]) {
          const c = F?.under(x, z);
          if (c != null && truck.root.position.y < FW_BELOW) return c - 0.6;
        }
        return null;
      };
      clayShade = new ClayShade(engine.renderer, engine.scene);
      const crewMat = engine.mats.ground.clone(); applyLampLight(crewMat);   // streetlight falls on the driver and the load
      // The crew material (driver, worker, loads and tools) never thins out in the driver spotlight.
      crew = new Crew(marvels.rig, crewMat);
      dockFx = new DockFx(engine.scene); frontDoor = new FrontDoorFx(engine.scene);
      // Cars and anything else big enough to stand between the camera and the driver get the
      // driver spotlight, the vignettes' big props (a food truck, a couch) included. Passers-by (the
      // crowd and the vignettes' people) don't: they're small and soon gone, so they may hide the
      // driver for a moment.
      const [movers, rigs] = [0, 1].map(() => { const m = engine.mats.ground.clone(); applyDriverSpot(m); applyLampGlow(m); applyLampLight(m); applyPaintTint(m); return m; });   // (rigs: a city's own vehicles, trafficview.ts)
      const people = engine.mats.ground.clone(); applyLampGlow(people); applyLampLight(people);
      // (In the sketch city the movers, the people, the crew and what the ground material draws are
      // drawn in the sketch's tones: sketch.ts applySketchTone.)
      for (const m of [movers, rigs, engine.mats.ground, crewMat, people]) applySketchTone(m);
      for (const m of [movers, rigs, crewMat, people]) applyCraftPaper(m);   // (their paper finish in the pop-up town: city-popup/popup-craft.ts)
      // (And in clay in Kneadham, with the trucks' own: clay.ts applyClay.)
      for (const m of [kit.paint, kit.doorInside, kit.slatInside, ...Object.values(kit.livery), movers, people, crewMat]) applyClay(m, false, true);
      applyClay(rigs, false, "fleet");
      applyClay(kit.paintInstanced, false, "plain");
      puffs.clay.material = people;   // (the clay trucks' smoke has the clay finish and the lamplight, in a program that is already made)
      clayCream(kit.paint, kit.paintInstanced, ...Object.values(kit.livery));
      traffic = run.life.traffic;
      trafficView = new TrafficView(engine.scene, movers, rigs, (model, look) => fleet.vehicle(model, look));
      crowd = run.life.crowd;
      crowdView = new CrowdView(engine.scene, people, movers); routeScenes = new RouteScenes(crowdView.vig); crowdView.people.lamp = crowdView.vig.lamp = lampLightAt;
      cityCars = new FreewayTraffic(engine.scene, movers); roadCars = new FreewayTraffic(engine.scene, movers);
      ambient = new Ambient(engine.scene, engine.mats.ground);
      blimp = run.life.blimp;
      seaLife = new SeaLife(engine.world, engine.mats.ground);
      sea = new TownSea(engine.world, seaLife.surface);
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
      atmosphere.wall0 = o.wall0 + base * 1000;
      atmosphere.hourOf = (t) => journey.hourAt(base + t - holdBy);   // (less a sign's holds: render)

      // (Made four times: whole, and without what only happens by the truck (pickBuildings), then each of those
      // again with the pop-up town's paper finish always, a stand-in whose program is the one the first takes up
      // as the town nears. readyItems, popup-craft.ts pcfReach)
      const [facadeMat, facadeFree, ...facadePaper] = [0, 1, 2, 3].map((i) => {
        const m = makeFacadeMaterial();
        applyCutaway(m); applyDriverSpot(m); applyCraftPaper(m, PCF.on, true); applyLampLight(m); applyExactFog(m);
        if (i % 2) m.defines = { CUT_FREE: "", DOME_FREE: "" };
        return m;
      });
      PCF.gated = [facadeMat, facadeFree]; for (const m of facadePaper) pcfGate(m, true);
      buildingFree = facadeFree; buildingPaper = facadePaper;
      for (const m of [facadeMat, facadeFree]) keepMaterialWarm(engine.scene, m);   // (either may first be wanted on any frame)
      applyCraftPaper(engine.mats.solid);   // (the pop-up town's street furniture, trees and docks are paper too, flat lit: city-popup/popup-craft.ts)
      for (const m of [engine.mats.solid, seaLife.surface]) applyLampLight(m);   // streetlights and headlights light the world (the sea and the harbour too: their material is the ground's clone, made before this)
      applyLampLight(engine.mats.ground);
      // The shared ground (the country road, the freeway, the docks and the rest) has the modern
      // pavings alone (paving.ts), on what the other pavings read from applySetts. The country road's
      // stretch by the whimsy city is candy cobbles, and its segments with one are drawn with
      // roadCandy, the same ground with the candy paving too (CountryWorld.candyGround).
      applySetts(engine.mats.ground, engine.sky, false); applyModernPaving(engine.mats.ground);
      roadCandy = new THREE.MeshLambertMaterial({ vertexColors: true });
      applySketchTone(roadCandy); applyLampLight(roadCandy); applySetts(roadCandy, engine.sky, false); applyCandyPaving(roadCandy); applyModernPaving(roadCandy);
      for (const m of [engine.mats.ground, engine.mats.solid, roadCandy]) applyExactFog(m);   // (a hill town's fog: engine.ts EXACT_FOG)
      for (const m of [engine.mats.ground, movers]) applyScifiMist(m, true);   // (the land under Overpost's mist: city-scifi/scifi-air.ts)
      // A city's own blocks are drawn with a ground that has only the pavings its style lays (city.ts
      // roadTag, walkTag: setts and flags only in the Victorian city, candy only in the whimsy's,
      // the modern pavings anywhere). Each paving a ground leaves out makes its program quicker to
      // compile: on the board (Raspberry Pi 5, V3D) the ground with all three took 4.2 s at its first
      // draw, and the city grounds 0.8 s (modern), 1.4 s (setts) and 2.9 s (candy). The pavings also
      // cost the frame where no pixel shows them: rendered in software (SwiftShader), a brick city's
      // frame took 37.6 ms without them, 43.5 ms with.
      const groundOf = (setts: boolean, candy: boolean) => {
        const m = new THREE.MeshLambertMaterial({ vertexColors: true });
        applyLampLight(m); applySetts(m, engine.sky, setts); if (candy) applyCandyPaving(m); applyModernPaving(m); applyExactFog(m);
        return m;
      };
      cityGround = { modern: groundOf(false, false), setts: groundOf(true, false), candy: groundOf(false, true) };
      mats = { ground: engine.mats.ground, solid: facadeMat, lamp: makeLampMaterial() };
      buildCity();
      countryWorld = new CountryWorld(engine.scene, mats, (st) => fleet.build(st));
      countryWorld.candyGround = roadCandy;
      countryWorld.exact = PREVIEW;   // (a scrubbed frame shows the same road pieces as the played one)
      elevatedReach = new ElevatedReach(engine.world, mats.solid);
      elevatedReach.exact = PREVIEW;   // (as countryWorld's)
      monorail = new Monorail(engine.world, engine.scene, mats.solid);
      stackSmoke = new StackSmoke(engine.world, puffs.clouds);
      cityMovers = new CityMovers(engine.world, backdrop.scene, engine.mats.ground, applyLampLight);
      cityMovers.exact = PREVIEW;   // (as countryWorld's)
      freewayReach = new FreewayReach(engine.world, mats.ground, mats.solid);   // (not the solid material: the truck's see-through spotlight leaves the freeway be)
      freewayReach.exact = PREVIEW;
      fleet.exact = PREVIEW;   // (as countryWorld's)
      atmosphere.update(0, engine, backdrop, journey.plan.style.sky, weatherMix(journey.climate.weather), journey.plan.style.theme?.id === "whimsy" ? 1 : 0);
      setSignalTime(journey.clockTime + journey.frac); setFallsTime(journey.clockTime + journey.frac);
      streamer.fill(truck.root.position);
      if (testCam?.streams()) { testCam.frame(0); streamer.fill(focus); }
      crew.update(0, journey, truck, other, engine.camera); dockFx.update(journey); frontDoor.update(journey, crew.workerRoot, crew.forkDoor);
      for (const th of THEMES) th.looks?.(parts);
      truck.update(0); crew.ride(truck);
      placeCamera(0);
      // Compile and draw once what only appears later too (rain, snow, stars, the country road and
      // its cars, the horn: truck.ts honk), so its first appearance doesn't stall a frame.
      countryWorld.group.visible = true; atmosphere.prepare(true); for (const th of THEMES) th.compile?.(true); truck.honk(0);
      engine.precompile();
      // (And the town's traffic and passers-by drawn once: after a start out on the road, their
      // first draw came at the first hand-over, 60 ms each on a Mac. The exhaust's puffs are drawn
      // too: their streetlight makes the puffs' program a long one, and the first puff comes in the
      // first seconds.)
      engine.warm((o: any) => o.material === movers || o.material === rigs || o.material === people || o.material === puffs.mesh.material);
      // (And a skyline and its lights, which first show on the road to a city: drawn without fog and
      // with it, since three.js makes the skyline's material another program for each.)
      const skyFog = backdrop.scene.fog;
      for (const fog of [null, engine.fog]) { backdrop.scene.fog = fog; engine.warm((o: any) => o.material === backdrop.mat || o.material === pbkGlowMat); }
      backdrop.scene.fog = skyFog;
      // (And the two materials of the light on roadside signs, which can both first show in one frame of the road.)
      engine.compileNow(SignNight.samples());
      countryWorld.group.visible = false; atmosphere.prepare(false); for (const th of THEMES) th.compile?.(false); truck.honk(-1);
      // The themed towns' programs and those of the truck's looks there, whatever city the run starts in, so that the
      // truck never stops for them on a road. Storybrook's and Overpost's are painted on canvases, which exist only from
      // the first frame, so they wait for a sign's hold (render). The preview leaves them all to be compiled as they are
      // wanted, so that it opens sooner.
      if (!PREVIEW) {
        for (const id of ["whimsy", "victorian", "putty", "fair", "surreal"] as const) {
          readied.add(id);
          await engine.compileEach(readyItems(id));
        }
        for (const kinds of lookItems()) await engine.compileEach(kinds);
        for (const kinds of marvels.samples(1)) await engine.compileEach(kinds);
      }
    },
    render(ctx, frame) {
      let { t, dt } = frame;
      if (T?.frameTime) t = T.frameTime(t);   // (a scrub run's timeline)
      if (!baked) {
        captureCanvasClass(ctx);
        // Canvases exist now: paint the facade atlas (the city's buildings have none until then;
        // a failure throws, every frame).
        setFacadeAtlas([mats.solid, buildingFree, ...surrealFacades()], paintFacadeAtlas());
        kit.paintLiveries();
        // (What only comes into view later, sent and compiled now, at the start: geom.ts keepWarm.)
        kit.warm(engine.renderer, engine.scene);
        signAtlas.warm(engine.renderer, engine.scene); plateAtlas.warm(engine.renderer, engine.scene); marquee.warm(engine.renderer, engine.scene);
        // (The plain ground material too, half a second to compile on a board: a town's own ground is drawn
        // in cityGround's, so the first to need it may be the blimp or the road, well into the run.)
        keepMaterialWarm(engine.scene, engine.mats.ground);
        keepMaterialWarm(engine.scene, mats.lamp); warmFalls(engine.scene); cityMovers.warm(engine.scene);
        // (The modern city ground, and the first city's own paving: another city's is readied on the
        // road before it, readyItems.)
        const paving = journey.plan.style.theme ? themeDesign(journey.plan.style.theme.id).groundPaving : undefined;
        for (const m of [cityGround.modern, ...(paving ? [cityGround[paving]] : []), ...(paving === "candy" ? [roadCandy] : [])]) keepMaterialWarm(engine.scene, m);
        for (const th of THEMES) th.warm?.(parts);
        // (A parking garage takes seven times as long to build the first time, when its ramps' sweeps are worked out: here, before the truck moves.)
        buildGarage(new Batch(), new Batch(), 0, () => 0.5, 1);
        baked = true;
      }
      // A road sign's hold. The programs the next city's theme needs compile on the frame after the
      // first of a sign's shot (set below), which the board shows the while: the journey time stops
      // for as long as they take, so the truck drives into the shot as if it was held for the sign.
      const target = t < holdTill ? holdAt : Math.max(0, base + t - holdBy);
      if (holdNext) {
        const a = performance.now();
        engine.compileNow(holdNext);
        const took = T?.holdSecs ?? (performance.now() - a) / 1000;
        holdNext = null; holdAt = target; holdTill = t + took; holdBy += took;
      }
      // The presentation runs on fixed ticks of journey time (see step); a scrub, a long jump ahead
      // or the first frame lands on a tick from a snapshot or from scratch, and replays from there.
      const K = Math.floor(target * TICK_HZ + 1e-6);
      // (A board keeps no snapshots: after a hitch it ticks on from where it was, keeping the
      // camera and the rest, unless starting afresh at the last 10 s boundary is fewer ticks.)
      const far = !T?.playOn && K > presK + 5 * TICK_HZ;
      if (presK < 0 || K < presK || (far && (PREVIEW || K - presK > K - boundaryAtOrBefore(K) || journey.cityAt(K / TICK_HZ) !== presCity))) {
        const ts = performance.now();
        if (presK < 0 && T?.playOn) freshAt(0); else if (presK < 0 && !PREVIEW) freshAt(K); else jumpTo(K);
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
      // A marvel has the truck and the camera from here until the frame is drawn (marvel-runner.ts).
      marvels.prepare(journey, PREVIEW);
      marvels.take(journey, truck, !testFilmed);
      if (marvels.filming) updateCutaway(engine.camera, truck.cutBoxes, false);
      const pr = lastRoad, inCity = journey.st.mode !== "country", alpha = journey.alphaAt(shown);
      const road = journey.st.mode === "country" ? journey.exitRoad : null;
      // Street life around the truck (none on the open road): simulated with the journey, drawn
      // between its last two steps.
      trafficView.time = shown; trafficView.draw(traffic, alpha, crowd.clowns, journey.plan.lanes, CULL_HIDDEN ? engine.camera : null, inCity || journey.countryS <= TOWN_BEHIND ? journey.plan : null);
      testCam?.drawn?.();   // (the "traffic" view follows a vehicle as drawn this frame: TrafficView.vehiclePose)
      plSetClock(shown);   // (Overpost's people, and the moving parts of its buildings and of Otherwise's: city-scifi/clock.ts)
      const drawPeople = () => { crowd.draw(crowdView, alpha, shown, journey.hourAt(shown)); routeScenes.draw(journey, engine.camera); };   // (routeScenes: Overpost's, in place of the crowd's vignettes: city-scifi/life.ts)
      if (!journey.plan.flown) { crowdView.people.lift = crowdView.vig.lift = 0; drawPeople(); }
      ambient.update(shown, alpha, journey.plan, testCam?.streams() ? focus : truck.root.position, inCity, blimp, cityMovers);
      monorail.update(shown, journey.plan);
      stackSmoke.update(shown, journey.plan, truck.root.position.x, truck.root.position.z);
      seaLife.update(shown);
      for (const th of THEMES) th.life?.(shown);   // (the landmarks' machinery: theme.ts)
      if (!testCam?.streams()) streamRound(true);
      prepareNextCity();
      fleet.work(FLEET_MS);
      {
        const bd = backdropState(pr);
        const bc = bd.city === journey.st.city ? { style: journey.plan.style, seed: journey.st.citySeed, snow: journey.climate.snowCover } : { style: journey.exitRoad!.inp.toStyle, seed: journey.visits.citySeed(bd.city), snow: journey.exitRoad!.inp.toClimate.snowCover };
        backdrop.build(bc.style, bc.seed, bc.snow);
        backdrop.setPresence(marvels.townShown ? bd.p : 0); inTown = bd.city === journey.st.city ? bd.p : 0;
      }
      // (The preview draws every sign before the frame, so a scrubbed frame shows the same signs.)
      if (PREVIEW) { signAtlas.bake(Infinity); plateAtlas.bake(Infinity); } else { signAtlas.bake(); plateAtlas.bake(); }
      marquee.update(shown);
      // Time of day from the clock, weather from the city (blended along the country road).
      const weather = road ? road.weatherAt(journey.countryU) : weatherMix(journey.climate.weather);
      // (A city's own mist is the least fog it has at this hour, and thins out with its skyline on the road.)
      if (journey.plan.style.mist) weather.fog = Math.max(weather.fog, journey.plan.style.mist(journey.hourAt(shown)) * inTown);
      const sky = road ? skyTmp.setHex(journey.plan.style.sky).lerp(skyTmp2.setHex(road.inp.toStyle.sky), road.blendAt(journey.countryS)).getHex() : journey.plan.style.sky;
      atmosphere.update(t, engine, backdrop, sky, weather, journey.themeReach("whimsy"), Math.max(truck.toon, truck.carriage, truck.atomic));
      if (journey.plan.style.glow) NIGHT_GLOW.value = Math.max(NIGHT_GLOW.value, journey.plan.style.glow(journey.hourAt(shown)) * inTown);
      for (const th of THEMES) th.frame?.(parts, shown, weather);   // (the trucks' looks, the themes' skies: theme.ts)
      // What a themed land will want LOOK_AHEAD s on, readied a little a frame: the trucks' looks
      // (Truck.lookAhead) and the programs of what only its city draws (readyItems).
      {
        const soon = (id: ThemeId) => journey.themeReachAhead(id, LOOK_AHEAD) > 0;
        for (const t of [truck, other]) t?.lookAhead(soon("whimsy"), soon("fair"), soon("victorian"));
        // (The ships that the trucks turn into in a flown town, one a frame, and then its vehicles' meshes and its painted textures, a step a frame, before its programs: the spare's too, which waits out of sight for its own.)
        const making = soon("scifi") && ([truck, other].some((t) => t?.makeShips()) || trafficView.readyAir() || scifiPaintAhead());
        // (Those not compiled on a sign's hold, a program a frame.)
        if (!making) for (const th of THEMES) if (!readied.has(th.id) && soon(th.id)) { readied.add(th.id); const s = readyItems(th.id); if (s.length) engine.sampleAhead(s); }
      }
      SETT_WET.value = weather.rain;   // (the Victorian city's wet stone: victorian-street.ts; the whimsy's and the modern cities' too)
      const dark = atmosphere.night > 0.3 || weather.fog > 0.5 || weather.rain > 0.5 || !!journey.country?.tunnelAt(journey.countryS, 40);
      truck.headlights = dark && journey.switches.lights;
      marvels.work(truck, crew.driver.root);
      LAMPS_ON.value = Math.max(THREE.MathUtils.clamp((atmosphere.night - 0.15) * 1.6, 0, 1), weather.fog > 0.5 || weather.rain > 0.5 ? 0.7 : 0);
      for (const t of [truck, other]) if (t) t.nightLights = LAMPS_ON.value;
      if (journey.plan.flown) fleet.nightLights = LAMPS_ON.value;
      // (After the night is set, which its beams and lights read. Its landmarks are drawn from the plan, so they
      // come with their city and rise over 8 s.)
      cityMovers.update(shown, journey.plan, engine.camera.position, inTown * smooth(Math.min(1, (shown - journey.st.cityStart) / 8)), seaLife.lamp);
      shipFloods(truck); crew.floods((x, y, z, w) => SHIP_FLOODS.push(x, y, z, w));
      ambushes.draw(engine.camera, truck, LAMPS_ON.value, shown, truckOutside() ? null : journey.plan, (x, y, z, w) => SHIP_FLOODS.push(x, y, z, w));
      skirmishes.draw(engine.camera, LAMPS_ON.value, shown, truckOutside() ? null : journey.plan, trafficView.flyers, trafficView.flying, truck.root.position, ambushes.busy, (x, y, z, w) => SHIP_FLOODS.push(x, y, z, w));
      routeScenes.lamps(journey);
      updateLampLights(marvels.litRound(drawnAt), marvels.townShown ? null : marvels.showing);
      // (Overpost's people are coloured by the windows and lamps about them, so they are drawn once this frame's are lit.)
      if (journey.plan.flown) { crowdView.people.lift = crowdView.vig.lift = NIGHT_GLOW.value; drawPeople(); }
      // The headlights' light on the road ahead (applyLampLight).
      {
        // (A carriage's oil lamps throw only a faint, short glow round its team.)
        const h = marvels.place.h, ahead = (truck.frontX + 7.5 - 5 * truck.carriage) * marvels.place.scale, patches = dark && atmosphere.night > 0.15, on = patches && truck.headlights;
        HEAD_LIGHTS.value[0].set(marvels.place.x + Math.cos(h) * ahead, marvels.place.z - Math.sin(h) * ahead, h, on ? marvels.place.scale * (1 - 0.85 * truck.carriage) * (1 + (truck.flame ** 2.2 - 1) * truck.carriage) : 0);
        // The patch is held at the truck's own height (up on a freeway or a garage roof) plus the
        // hill town's rise from the truck to the patch, which lies 13 to 16 m ahead of the axle.
        const gr = journey.plan.ground, V = HEAD_LIGHTS.value[0], P = marvels.place;
        HEAD_Y.value[0] = P.y + (gr.flat ? 0 : gr.at(V.x, V.y) - gr.at(P.x, P.z));
        if (!patches || !marvels.townShown) for (let k = 1; k < HEAD_LIGHTS.value.length; k++) HEAD_LIGHTS.value[k].w = 0;   // the other vehicles' too, which a marvel may hide with the town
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
      // Dome lights after dark: the cargo box's is on while its back is open, and the cab's while its
      // door is open (at a swap, whichever truck's door that is). A shut box's light showed through
      // the gap beside its door.
      updateHeadDirs();
      const lit = LAMPS_ON.value > 0, cab = other && other.cabDoor > 0 ? other : truck;
      truck.cargoLight(INTERIOR_LIGHT.value, lit && truck.backOpen > 0 && !marvels.working);   // (a marvel that opens the back lights it itself)
      cab.cabLight(INTERIOR_LIGHT.value, lit && cab.cabDoor > 0);
      atmosphere.applyFog(engine); cityMovers.setFog(weather.fog);
      marvels.dress(journey, { night: LAMPS_ON.value, wet: weather.rain, snow: journey.climate.snowCover ? 1 : 0 }, streamer, [puffs.mesh, puffs.clouds, ...atmosphere.falling], countryWorld.base);
      atmosphere.precipitation(t, engine.camera, journey.plan.ground, marvels.indoors);
      engine.followSun(marvels.filming ? drawnAt : focus);
      crew.firstPerson(engine.camera);
      engine.compileStep();
      chunkCull.update(engine.camera, streamer.chunks.values(), CULL_HIDDEN, journey.plan.ground.flat ? engine.fog.far : Infinity);
      pickBuildings();
      {   // (Kneadham's shadows: the vehicles', and the trucks' by what of each stands off its rear axle.)
        const M: number[] = [], D = trafficView.drawn;
        if (CLAY_REACH.value > 0) {
          for (let i = 0; i < D.length; i += 4) M.push(D[i], D[i + 1], D[i + 2], D[i + 3], D[i + 3] > 3.4 ? 1.3 : 0.95, D[i + 3] > 3.4 ? 3 : 1.4);
          for (const T of [truck, other]) if (T?.root.visible) { const L = truckLayout(T.model), x = (L.rear + L.front) / 2, p = T.root.position; M.push(p.x + Math.cos(T.heading) * x, p.z - Math.sin(T.heading) * x, T.heading, (L.front - L.rear) / 2, L.hw, 3.6); }
        }
        clayShade.update(engine.camera, streamer.chunks.values(), engine.sunDir, engine.fog, CLAY_REACH.value, THREE.MathUtils.smoothstep(atmosphere.elevation, 0.04, 0.2) * (1 - weather.cloud), M);
      }
      engine.draw(ctx);
      marvels.leave();
      // (This frame the first of a sign's shot on the road to a themed city not readied yet: the next
      // compiles for it.)
      if (HOLDS && director.beat === "roadside" && director.variant === "sign" && journey.st.mode === "country") {
        const id = journey.exitRoad?.inp.toStyle.theme?.id;
        if (id && !readied.has(id)) { readied.add(id); holdNext = readyItems(id); }
      }
      if (held) presLoad(held);
      T?.onFrame?.(parts, t);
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
