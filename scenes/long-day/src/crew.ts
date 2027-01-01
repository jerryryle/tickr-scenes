// The crew: the driver playing the current stop's chores, and the dock worker (who waves trucks
// into a bay, takes the other end of a team lift and drives the forklift), with the hand tools,
// the forklift and the cargo they move (loads.ts), animals walking alongside, and the load
// riding in the bed.
// Everything is a function of the journey's dwell clock, so a restored journey picks up mid-chore.
// The crew also drives the truck's moving parts (cab door, roll-up door, ramp, lift gate,
// trailer doors) so they open and close exactly when the driver works them.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { CURB_H } from "./grid.ts";
import { loadFields, saveFields } from "./snap.ts";
import { ease, Truck } from "./truck.ts";
import { shipPilot, morphSquash } from "./ship.ts";
import { bargeAt, PAD, padDown, padHole, padSwapAt } from "./crewbarge.ts";
import type { BargeNow } from "./crewbarge.ts";
import { PO_LOOK } from "./city-scifi/scifi-palette.ts";
import { CRANE, craneAt } from "./crewcrane.ts";
import { HOVER } from "./flight.ts";
import type { CraneNow } from "./crewcrane.ts";
import { OddStops } from "./crewodd.ts";
import type { OddFront } from "./crewodd.ts";
import { FLY_HIDE, LOCK, flyAhead, flyAt, flyLean, lockAt, lockLoad, lockRoot } from "./crewfly.ts";
import { GATE_CTL_OUT, GATE_CTL_Y, GATE_LEN, LEAF_OPEN, SPECS, irisOut, petalTurn, shipLayout, tailLong, truckLayout } from "./truckspec.ts";
import type { TruckLayout, TruckModel } from "./truckspec.ts";
import { doorSill, type KerbDoor } from "./doors.ts";
import { doorOut, wayHeight, wayMouth } from "./doorway.ts";
import type { DoorWay } from "./doorway.ts";
import { CARGO_MODELS } from "./cargomodels.ts";
import { DOCK_DEPTH, DOCK_PLATFORM } from "./facilities.ts";
import { CARGO_BY_ID, WHEELED } from "./cargo.ts";
import { DOOR_TURN, FLIP_IN, flipWay, GATE_HAND, BODY_R, heldAcross, needsPlank, PETAL_HW, rideKnees, TUBE, mateTurn, herdBack, herdCount, fetchSpots, jackStays, leafAngle, leafAt, pavementFetch, LONG_TINES, stackGeom, stackTripLegs, TEAM_CLEAR, HIGH_CARRY, teamSpan, bedUnits, DOOR_STAND, HT_LEAD, JACK_LEAD, JACK_PIVOT_AT, JACK_TURN, JACK_TURN_LOADED, pushGap, flipYawIn, flipYawOut, RAMP_HOLD, RAMP_HW, STYLE, toolStore, tripCount, tripGroups, tripUnits, dockForkTrip, DOCK_FORK_FROM, DOCK_FORK_REACH, rampY, tailAt } from "./chores.ts";
import { bootAt, easeTrack, feetAt, planSteps, hipDip, reachLow, trackAt, strideAt } from "./crewsteps.ts";
import type { Plant, BootAt, SteppedPath } from "./crewsteps.ts";
import { buildCrewPath, EASE_T, evenPace, EMPTY_HOLD, flipHandTruck, jackIntoDoor, samplePath, truckClear } from "./crewpath.ts";
import type { CrewPath, Hold, Nominal } from "./crewpath.ts";
import type { Chore, StackGeom, Tail, ToolRest } from "./chores.ts";
import { Journey, siteKey } from "./journey.ts";
import type { Aboard, DwellNow, Stop } from "./journey.ts";
import { swapClear, swapWalkPoint, swapWalkU } from "./director.ts";
import { BedLoad, buildCarried, Herd } from "./loads.ts";
import type { CarriedLoad } from "./loads.ts";
import { blendPose, CARTER_DRIVER, CARTER_MATE, Character, CREW_GAIT, WHIMSY_DRIVER, WHIMSY_MATE, SK_DRIVER, SK_MATE, walkBody, walkDrop, CHARACTER_HIP_Y, DRIVER_LOOK, signalPose, wavePose, HIP_Y, idlePose, restPose, seatedPose, stoopFor, STRIDE, pushArms, walkPose, WORKER_LOOK } from "./character.ts";
import type { BodyPose } from "./character.ts";
import { PFG_DRIVER, PFG_MATE } from "./city-popup/popup-figures.ts";
import { BACK_BEND, BACK_CARRY, CARRY_FACE, CARRY_HANDS, CARRY_TOP, CARRY_UNDER, CLIMB_UP, DOOR_STEP, DRIVER_INSET, FLIP_HIDE, FORK_GUARD, FORK_RISE, FORK_SIT, FORK_TURN, FORK_WALK, GLOVE, HAND_POCKET, HEAD_POINTS, HERD_LOOK, HT_BODY, HT_GRIP, HT_HANDS, HT_HANDS_LOADED, HT_HAND_AHEAD, HT_HEAD_TOP, HT_PLATE, HT_WHEEL, HUNCH_BEND, HUNCH_DROP, HUNCH_HEAD, JACK_FORKS, JACK_HANDLE, JACK_HAND_AHEAD, JACK_PIVOT, JACK_TIP, JACK_TIPPED, JACK_UPRIGHT, MATE_EASE, MATE_LOOK, MATE_ROUND, MATE_SET, MATE_SETTLE, MATE_TRAIL, MATE_V, MATE_WATCH, RAMP_STEP, ROUND_BLEND, TEAM_HANDS, TEAM_SHOULDER, TROPHY_RAISE, WALK_IN_AFTER, bedClimbAt, bedClimbKeys, bedHoldAt, cabGeom, cabGrip, cabGround, climbCuts, climbDoor, climbKeys, climbRoot, onGround, crawlPose, crouchLegs, doorBlend, doorControl, doorMotion, leavesMotion, fitStovepipe, flipDepth, handTruckHold, handTruckUp, HT_STEP_IN, keyed, legsAt, rampControl, rampTip, roundAt, springStepCrew, stageAhead, stageLocal, toolTake, toolTakeK, walksAway, wellClimb, wellMove, wrapYaw } from "./crewmotion.ts";


// The impossible stop that the truck is on its way to: its chores, where the truck will stand for it, and the front door there.
export interface OddAhead { chores: Chore[]; pose: { x: number; z: number; h: number }; y: number; front: OddFront }
const oddFront = (j: Journey): OddFront => ({ h: j.kerbDoor?.h ?? 2.3, panel: j.kerbDoor?.panel ?? 0x2f4a3c });
const LOAD_TALL = 2.4;   // m (Crew.onTheMove)
// A load on the forklift, on its way (Crew.forkAt).
type ForkAt = { x: number; y: number; z: number; h: number } | "down" | null;

// A load on the move at a stop: which of the stop's trips it is, its middle, and its longest side (m).
const LEG_IN = 0.35, LEG_OUT = 0.8;   // a planted foot is never further in or out from the hips than this (legYaw) rad
const HIP_EASE = 1, SILL_EASE = 3;       // (footwork) samples: the second over the step between the bed and the walk ramp
// How far the chest goes with the hips, turned `hips` from the way they face: nothing for a side-step, some of the way beyond.
const chestRound = (hips: number) => Math.sign(hips) * 0.6 * Math.max(0, Math.abs(hips) - 0.45);
const LOAD_BOB = 0.7;     // what is carried in the arms goes this much of the way up and down with the walk
const DOWN_RAMP = 0.65, UP_RAMP = 0.85;   // steps down and up the walk ramp, this much of their length on the level
const SILL_STEP = [0.13, -0.35];   // one step takes them between the bed and the ramp, its feet this far in from the bed's edge (m)
const OVER_KERB = 0.75;     // steps up or down a kerb, this much of their length on the level
const SILL_NEAR = 0.5;      // (m)
const TURN_WAIT = 0.1;     // a walk's pace picked up this much later for each radian first turned (s)
const LIP_LONG = 0.45;     // a dock leveller's lip (m; dockfx.ts)
const WHEEL_REACH = 0.3, WHEEL_STEP = 0.65;   // (wheelGround) m: the second is more than a ramp rises between the driver and the wheels, and less than a bed's height
const ROLL_EVEN = 0.35;     // (pushLoad) the ground under a pushed load's wheels is averaged this far either side (m)
const BARS_AHEAD = 0.6;    // a motorcycle is wheeled with its bars this far ahead of the driver (m)
const SILL_RUN = 0.6;      // a hand truck or a pallet jack comes down onto the walk ramp over this far (m)
const TREAD_IN = 0.14;      // a foot on a stoop's tread has its middle this far in from its edges (m)
const ROUND_OFF = 0.9;      // a corner on foot is rounded from this far before it to as far after (m)
const WALK_LOW = 0.14;      // stooped to something low, they walk with their hips no lower than this (m)
const SQUARE_ON = 0.64;     // a walk goes on out of a doorway without stopping if it is within 50 degrees of straight out (its cosine)
const STAIR_HW = 0.6;   // m: a foot this far from the middle of a stair's way is on it (footing)
const FOOT_STEP = 0.45;    // ground further than this up or down from the driver is no place for a foot: past an edge (m)
export interface CargoNow { trip: number; x: number; y: number; z: number; size: number }
type CrewSave = { f: Record<string, unknown>; odd?: Record<string, unknown> };
// A chore that moves one trip's load into or out of the bed: a stow (by hand) or a forklift's wait.
// The hover jack: how high it floats, its step's top over its underside, its grips over that, and how far behind its handle's foot its rider stands (m).
const LEVER_TIP = 0.9;   // rad: how far the airlock's lever swings
const HJ_OVER = 0.13, HJ_STEP = 0.1, HJ_GRIP = 1.12, HJ_STAND = 0.52;
const isTrip = (c: Chore | null | undefined) => !!c && (c.kind === "stow" || (c.kind === "wait" && !!c.forklift && !c.handoff));

// The pad: which ship it hangs from, where it is in that ship's frame, how much of the ship's motion it has, and how bright the beam to it is.
interface PadNow { of: Truck; x: number; y: number; z: number; share: number; beam: number; sink: number }
const layoutOf = (truck: Truck) => truck.ship ? shipLayout(truck.model) : truckLayout(truck.model);
// The worker of a team lift: their way through the stop (planMate); whether, at a time, they are
// holding their end of the load, have their hands free or are out of sight; and whether a point is
// `by` past the wall of the doorway they go through.
type MateNow = "holding" | "free" | "away";
interface MatePath extends SteppedPath { at: (T: number) => MateNow; indoors: (x: number, z: number, by: number) => boolean }
export class Crew {
  readonly driver: Character;
  readonly helper: Character;
  private tools: { handTruck: THREE.Group; palletJack: THREE.Group };
  private forklift: THREE.Group;
  private forks: THREE.Group;              // the carriage, raised along the mast
  private loads = new Map<string, CarriedLoad>();
  private load: CarriedLoad | null = null;    // the current stop's cargo, as carried
  private herd: Herd | null = null;
  private bed: BedLoad;
  private duckGeo: THREE.BufferGeometry;
  private ducks: THREE.Mesh[] = [];           // spilled rubber ducks, until the stop ends
  private duckMarks = new Set<string>();
  private scene: THREE.Object3D; private material: THREE.MeshLambertMaterial;
  // The loads on the move this frame, whoever or whatever carries them (for the camera's close-ups).
  cargo: CargoNow[] = [];
  // Adds a load to them: its group, how big it is, and how far up it its middle is. (No taller than LOAD_TALL: a sailboat's size has its mast up.)
  private onTheMove(trip: number, g: THREE.Object3D, size: readonly number[], up = Math.min(size[1], LOAD_TALL) / 2) {
    this.cargo.push({ trip, x: g.position.x, y: g.position.y + up, z: g.position.z, size: Math.max(size[0], Math.min(size[1], LOAD_TALL), size[2]) });
  }
  // The trip that a crew member carrying one load at a time is on, by the stows: a pickup's trip ends in one, and a drop's begins with one.
  // (With a forklift at the truck's doors, by its trips: a pickup's begins with one, and a drop's ends in one.)
  private carriedTrip(stop: Stop, c: Chore) {
    const lift = this.plan.some((q) => q.forklift), i = this.plan.indexOf(c), n = this.plan.filter((q, k) => k < i && (lift ? q.forklift : q.kind === "stow")).length;
    return (stop.kind === "pickup") !== lift || (!lift && c.kind === "stow") ? n : Math.max(0, n - 1);
  }
  // Where the driver is on foot, and the way they face, `t` s into chore `i` of this stop (or null where they do not walk): in the truck's frame.
  wayAt = (i: number, t: number): { x: number; z: number; yaw: number } | null =>
    this.path && this.pathPlan === this.plan ? samplePath(this.path, this.path.starts[i] + t, this.wayS) : null;
  private wayS = { x: 0, z: 0, yaw: 0, steps: 0, travel: 0, speed: 0, jx: 0, jz: 0, jyaw: 0 };
  // Where the load on the forklift is, `t` s into this chore, and the way the forks point (world); "down" once it is set down where it
  // stays; null where it is not on the forks, or there is no such trip now.
  forkAt = (t: number): ForkAt => this.forkWay?.(t) ?? null;
  private forkWay: ((t: number) => ForkAt) | null = null;
  private pose = restPose(); private tmpPose = restPose();
  private yaw = 0; private yawV = 0;
  private plan: Chore[] = [];           // the journey's chores for this stop
  private walkPhase = 0;
  private m4 = new THREE.Matrix4(); private toTruck = new THREE.Matrix4(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3();
  private time = 0;
  private qa = new THREE.Quaternion(); private eu = new THREE.Euler();
  private toolHeld: "handTruck" | "palletJack" | null = null;
  private jackHandle!: THREE.Group;
  private hoverJack: THREE.Group; private collar: THREE.Group; private lever: THREE.Group; private panes: THREE.Mesh; private locked = 0; private craneNow: CraneNow | null = null; private arch: THREE.Group; private beam: THREE.Mesh; private podDoor: THREE.Group; private readonly crossing: THREE.Object3D[] = [];   // (the airlock's collar, with its rollers, and how far out it is: showCollar)
  // The pad that a ship's pilot rides, with its ring of light, and the dark hole it leaves in the ship's belly.
  private pad: THREE.Group; private padRing: THREE.Mesh; private padGap: THREE.Mesh; private padNow: PadNow | null = null; private seatDrop = 0; private seatOf: Truck | null = null;
  // The robots of a barge drop, and their clerk with its form.
  private bots: THREE.InstancedMesh; private clerk: THREE.Group; private sheets: THREE.Object3D[] = []; private bargeNow: BargeNow | null = null;
  private odd: OddStops;   // Otherwise's impossible stops
  private flyShare: number | null = null;   // (how much of the ship's motion the hover jack has: ride)
  // The stop's planned way round the truck (crewpath.ts), for the plan it was worked out for.
  private path: CrewPath | null = null; private pathPlan: Chore[] | null = null; private pathKey = "";
  private ps = { x: 0, z: 0, yaw: 0, steps: 0, travel: 0, speed: 0, jx: NaN, jz: NaN, jyaw: NaN, lead: NaN as number | undefined };
  private ps1 = { x: 0, z: 0, yaw: 0, steps: 0, travel: 0, speed: 0, jx: NaN, jz: NaN, jyaw: NaN };   // (the path at another time: the team lift's worker)
  // What the ground does this frame, in the truck's frame: the ramp and lift gate as the chores
  // have them, the platform at a dock, and the kerb (a point on its edge and the normal out into
  // the road) when the stop has a front door to place it by.
  private ctl = { ramp: 0, gate: 0, drop: 0 };
  private docked = false;
  private tail: (Tail & { hover: number }) | null = null;   // (a spaceship's tail at a kerb stop: chores.ts tailAt)
  private disc: THREE.Mesh; private stage: { mesh: THREE.Mesh; plan: Chore[]; wide: number } | null = null;   // (what it lets down and stands by: shipProps)
  // (`out` is how far the door's wall stands behind the edge, KerbDoor.kerb. `way` is the way in to the door, `plank`
  // whether the ramp lies over its steps, and `mouth` how far out from the door the crew turn: doorway.ts doorOut.)
  private kerb: { x: number; z: number; nx: number; nz: number; out: number; way?: DoorWay; plank: boolean; mouth: number } | null = null;
  // The kerb's edge the crew step up over: the front door's kerb, or with no door, the one along
  // the truck's right where its lane leaves it (Journey.kerbSide).
  private kerbEdge: { x: number; z: number; nx: number; nz: number } | null = null;
  // Where the hands go this frame (world), and how firmly (0 free .. 1 on it).
  private gripL = new THREE.Vector3(); private gripR = new THREE.Vector3(); private wL = 0; private wR = 0;
  private gripMate: { L: THREE.Vector3; R: THREE.Vector3 } | null = null;
  private kerbM = new THREE.Matrix4(); private kerbV = new THREE.Vector3();   // (feetOnKerb)
  private v3 = new THREE.Vector3(); private v4 = new THREE.Vector3(); private v5 = new THREE.Vector3();

  constructor(scene: THREE.Object3D, material: THREE.MeshLambertMaterial) {
    this.driver = new Character(material, DRIVER_LOOK, false, CARTER_DRIVER, WHIMSY_DRIVER, SK_DRIVER, PFG_DRIVER);
    this.helper = new Character(material, WORKER_LOOK, true, CARTER_MATE, WHIMSY_MATE, SK_MATE, PFG_MATE);
    this.helper.root.visible = false;
    scene.add(this.driver.root, this.helper.root);
    this.scene = scene; this.material = material; this.odd = new OddStops(scene, material);
    this.bed = new BedLoad(material);
    const build = (f: (b: Batch) => void) => { const g = new THREE.Group(); const b = new Batch(); f(b); g.add(b.build(material)!); g.visible = false; scene.add(g); return g; };
    const STEEL = 0x8d9296, BLACK = 0x1c1c1c;
    this.tools = {
      // Hand truck in its own frame: the axle at the origin (it tips about its wheels), the frame
      // rising along +y to the handle (HT_GRIP), the nose plate forward along +x at the foot.
      handTruck: build((b) => {
        for (const z of [-0.2, 0.2]) { b.cyl(0, 0, z, HT_WHEEL, 0.06, BLACK, 8, Math.PI / 2); b.box(0.02, 0.57, z, 0.04, 1.3, 0.04, 0xc0392b); }
        b.box(0.02, HT_GRIP[1], 0, 0.04, 0.04, 0.44, 0xc0392b);
        b.box(0.14, HT_PLATE + 0.015, 0, 0.24, 0.03, 0.4, STEEL);
        b.box(0.02, 0, 0, 0.03, 0.03, 0.46, STEEL);
      }),
      // Pallet jack: the steering wheel's foot at the origin, forks running forward along +x on
      // rollers at their tips; the handle (jackHandle) pivots on the pump, tipping back for a pull.
      palletJack: build((b) => {
        b.box(0, 0.13, 0, 0.2, 0.2, 0.32, 0xe0a020);
        b.cyl(0, 0.06, 0, 0.06, 0.1, BLACK, 8, Math.PI / 2);
        for (const z of [-0.25, 0.25]) { b.box(0.77, 0.05, z, 1.2, 0.07, 0.16, 0xe0a020); b.cyl(JACK_TIP, 0.035, z, 0.035, 0.1, BLACK, 6, Math.PI / 2); }
      }),
    };
    {
      const hb = new Batch();
      hb.box(0, JACK_HANDLE / 2, 0, 0.04, JACK_HANDLE, 0.04, 0x222222);
      hb.box(0, JACK_HANDLE, 0, 0.05, 0.05, 0.3, 0x222222);
      this.jackHandle = new THREE.Group(); this.jackHandle.add(hb.build(material)!);
      this.jackHandle.position.set(JACK_PIVOT[0], JACK_PIVOT[1], 0);
      this.tools.palletJack.add(this.jackHandle);
    }
    // The hover jack, in the pallet jack's frame, with a step behind for its rider (crewfly.ts).
    this.hoverJack = build((b) => {
      const { hull: BODY, white: PALE, hullDark: INK, steel: STEEL, neonB: GLOW } = PO_LOOK.c;
      for (const z of [-0.25, 0.25]) { b.box(0.77, 0.045, z, 1.2, 0.08, 0.17, BODY); b.box(1.33, 0.03, z, 0.1, 0.05, 0.13, PALE); for (const x of [0.4, 0.8, 1.2]) b.cyl(x, -0.01, z, 0.075, 0.05, GLOW, 8); }
      b.box(0.02, 0.17, 0, 0.36, 0.3, 0.62, BODY); b.box(0.02, 0.335, 0, 0.4, 0.04, 0.66, PALE); b.box(0.02, 0.05, 0, 0.42, 0.07, 0.7, INK);
      b.box(-0.55, 0.045, 0, 0.72, 0.07, 0.62, INK); b.box(-0.55, 0.085, 0, 0.64, 0.02, 0.54, PALE);   // (its top is HJ_STEP up)
      for (const x of [-0.75, -0.55, -0.35]) b.box(x, 0.095, 0, 0.05, 0.012, 0.5, BODY);
      b.box(-0.91, 0.06, 0, 0.05, 0.11, 0.66, BODY);
      for (const z of [-0.2, 0.2]) b.cyl(-0.6, -0.01, z, 0.11, 0.05, GLOW, 10);
      b.box(0.24, 0.25, 0, 0.09, 0.09, 0.16, STEEL);
      for (const z of [-0.13, 0.13]) b.box(-0.06, 0.72, z, 0.045, 0.8, 0.045, INK);
      b.box(-0.06, 0.6, 0, 0.05, 0.26, 0.3, PALE); b.box(-0.09, 0.6, 0, 0.02, 0.16, 0.2, BODY);
      b.box(-0.06, HJ_GRIP, 0, 0.05, 0.05, 0.5, 0x222222); b.cyl(-0.06, HJ_GRIP + 0.06, 0, 0.05, 0.07, STEEL, 8);
    });
    // The airlock's collar, 1 long from the bay's frame at 0 to the ship's tail at 1, about the hold's floor in
    // the middle of the tail: square hoops with clear panes and a roof between them, over the rollers and their rails. It is
    // stretched and leant to reach (showCollar), so the hoops close up like a concertina as it draws in.
    this.collar = build((b) => {
      const { hullDark: INK, steel: STEEL, neonC: LINE, white: PALE } = PO_LOOK.c, W = 1.38, T = 2.62, N = 4;
      for (let i = 0; i <= N; i++) {
        const x = 0.04 + 0.92 * i / N, end = i === 0 || i === N, t = end ? 0.2 : 0.13, d = end ? 0.09 : 0.06, c = end ? INK : STEEL;
        for (const z of [-1, 1]) { b.box(x, T / 2 - 0.05, z * W, d, T, t, c); b.boxR(x, T + 0.02, z * (W - 0.16), d, 0.13, 0.5, c, z * 0.7, 0, 0); }
        b.box(x, T + 0.12, 0, d, t, 2 * W - 0.5, c); b.box(x, -0.18, 0, d, t, 2 * W, c);
        if (end) for (const z of [-1, 1]) b.box(x, T / 2 - 0.05, z * W, d + 0.02, T - 0.3, 0.07, LINE);   // (a line of light up each side, where it meets the bay and the ship)
      }
      b.span(0, -0.2, 0.04 - W, 1, -0.1, W - 0.04, INK);   // (its sides inside the ends of the hoops' beams, not in one plane with them)
      b.span(0, T + 0.1, 0.35 - W, 1, T + 0.15, W - 0.35, INK);
      for (const z of [-0.62, 1.12]) b.span(0, -0.1, z - 0.04, 1, LOCK.over - 0.01, z + 0.04, STEEL);
      for (let i = 0; i < 16; i++) b.cyl((i + 0.5) / 16, LOCK.over - 0.05, 0.25, 0.022, 1.68, PALE, 8, Math.PI / 2);
    });
    {
      const q: number[] = [], W = 1.38, T = 2.62, face = (p: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) q.push(...p[i]); };
      // (Its sides are clear but for a few slanting highlights, so the goods cross in their own colours.)
      for (const z of [-W, W]) for (let i = 0; i < 4; i++) for (const [x, y, w] of [[0.07, 0.5, 0.008], [0.095, 0.7, 0.004]]) { const x0 = 0.04 + 0.23 * i + x; face([[x0, y, z], [x0 + w, y, z], [x0 + w + 0.07, y + 1.3, z], [x0 + 0.07, y + 1.3, z]]); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(q, 3));
      this.panes = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xcfe6e6, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
      this.collar.add(this.panes);
      this.lever = build((b) => { b.box(0, 0.2, 0, 0.2, 0.4, 0.16, PO_LOOK.c.hull); b.box(0, 0.41, 0, 0.24, 0.03, 0.2, PO_LOOK.c.white); });
      const arm = new Batch(); arm.box(0, 0.3, 0, 0.035, 0.6, 0.035, PO_LOOK.c.steel); arm.box(0, 0.62, 0, 0.09, 0.09, 0.09, PO_LOOK.accentA);
      const rod = arm.build(material)!; rod.position.y = 0.35; this.lever.add(rod);
    }
    // The sky crane's arch, about the middle of its underside: its beam, its legs (stretched to stand on the deck's
    // rails), and the arm with its head, which slides out past the tail. And the door in the back of the sled's pod.
    {
      const { hull: BODY, white: PALE, hullDark: INK, steel: STEEL, accentB: LIME, neonB: GLOW } = PO_LOOK.c, part = (draw: (b: Batch) => void) => { const b = new Batch(); draw(b); return b.build(material)!; }, H = CRANE.hatch;
      this.arch = build((b) => {
        b.box(0, 0.12, 0, 0.34, 0.24, 2.88, BODY); b.box(0, 0.26, 0, 0.4, 0.06, 2.5, PALE);
        for (const s of [-1, 1]) { b.box(0, 0.05, s * 1.33, 0.4, 0.42, 0.24, INK); for (const x of [-0.18, 0.18]) b.cyl(x, 0.05, s * 1.46, 0.05, 0.05, STEEL, 8, Math.PI / 2); }
      });
      this.arch.add(part((b) => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0, -(i + 0.5) / 6, s * 1.33, 0.18, 1 / 6, 0.14, i % 2 ? PALE : BODY); }));
      const arm = part((b) => { b.lathe("craneHead", [[0.2, 0], [0.24, 0.12], [0.5, 0.34], [0.52, 0.42]], 0, 0, 0, 1, 1, BODY, 14, 0, Math.PI); b.cyl(0, -0.4, 0, 0.55, 0.07, STEEL, 16); b.cyl(0, -0.445, 0, 0.42, 0.02, LIME, 16); });
      arm.add(part((b) => b.box(0.5, -0.02, 0, 1, 0.16, 0.26, LIME))); this.arch.add(arm);
      this.podDoor = build((b) => {
        for (const s of [-1, 1]) b.box(-0.02, H.h / 2, s * (H.half + 0.03), 0.08, H.h, 0.07, PALE);
        b.box(-0.03, H.h + 0.05, 0, 0.12, 0.12, 2 * H.half + 0.16, BODY); b.box(0.005, H.h / 2, 0, 0.01, H.h, 2 * H.half, 0x121416);
      });
      this.podDoor.add(part((b) => { b.box(-0.02, H.h / 2, 0, 0.03, H.h, 2 * H.half, INK); for (let i = 1; i < 6; i++) b.box(-0.04, H.h * i / 6, 0, 0.02, 0.04, 2 * H.half, LIME); }));
      const [r, g, u] = [16, 8, 0].map((q) => GLOW >> q & 255), px = new Uint8Array([r, g, u, 150, (r + 255) >> 1, (g + 255) >> 1, (u + 255) >> 1, 60]), map = new THREE.DataTexture(px, 1, 2); map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
      this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.0, 1, 20, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      this.beam.visible = false; scene.add(this.beam);
    }
    // The pad, its ring of light and the hole it leaves; and the robots of a barge drop, in the frame of their load's top.
    {
      const { white: PALE, hullDark: INK, steel: STEEL, neonB: GLOW, neonC: LINE, accentA: JET, lilac: SHELL } = PO_LOOK.c, glow = new THREE.MeshBasicMaterial({ color: LINE }), dark = new THREE.MeshBasicMaterial({ color: 0x14110f });
      this.pad = build((b) => { b.cyl(0, -0.05, 0, PAD.r, 0.1, STEEL, 18); b.cyl(0, 0.0, 0, PAD.r - 0.08, 0.02, PALE, 18); b.cyl(0, -0.13, 0, PAD.r - 0.12, 0.08, INK, 18); });
      this.padRing = new THREE.Mesh(new THREE.TorusGeometry(PAD.r + 0.1, 0.045, 6, 24).rotateX(Math.PI / 2).translate(0, -0.06, 0), glow);
      this.padGap = new THREE.Mesh(new THREE.CylinderGeometry(PAD.r + 0.02, PAD.r + 0.02, 0.05, 18), dark);
      this.padRing.visible = this.padGap.visible = false; scene.add(this.padRing, this.padGap);
      // A robot: a round pale drone with a lit visor in front and a jet on each side.
      const body = (b: Batch, y: number) => {
        b.cyl(0, y + 0.3, 0, 0.32, 0.34, PALE, 14); b.lathe("botTop", [[1, 0], [0.9, 0.4], [0.6, 0.8], [0, 1]], 0, y + 0.47, 0, 0.32, 0.2, PALE, 14); b.cyl(0, y + 0.11, 0, 0.27, 0.06, INK, 14); b.cyl(0, y + 0.45, 0, 0.33, 0.05, SHELL, 14);
        b.box(0.22, y + 0.32, 0, 0.24, 0.17, 0.42, INK); b.box(0.335, y + 0.32, 0, 0.02, 0.09, 0.32, GLOW);
        for (const s of [-1, 1]) { b.cyl(0, y + 0.26, s * 0.41, 0.13, 0.3, JET, 12); b.cyl(0, y + 0.08, s * 0.41, 0.1, 0.08, GLOW, 10); b.cyl(0, y + 0.42, s * 0.41, 0.09, 0.04, INK, 10); }
      };
      const bot = new Batch(); body(bot, 0.04);
      for (const s of [-1, 1]) for (const x of [-0.3, 0.3]) { bot.box(x, 0.06, s * 0.4, 0.07, 0.07, 0.3, INK); bot.box(x, -0.17, s * 0.535, 0.08, 0.5, 0.05, INK); }
      const made = bot.build(material)!;
      this.bots = new THREE.InstancedMesh(made.geometry, material, 8); this.bots.visible = false; this.bots.frustumCulled = false; scene.add(this.bots);
      this.clerk = build((b) => {
        body(b, -0.3);
        for (const s of [-1, 1]) b.box(0.42, -0.12, s * 0.27, 0.42, 0.06, 0.06, INK);
        b.boxR(0.66, 0.0, 0, 0.04, 0.44, 0.36, INK, 0, 0, 0.35); b.boxR(0.6, 0.24, 0, 0.05, 0.05, 0.16, STEEL, 0, 0, 0.35);
      });
      for (const c of [PALE, SHELL, PO_LOOK.accentB]) { const g = new THREE.Group(); g.position.x = 0.02 * (3 - this.sheets.length) / 3; const q = new Batch(); q.boxR(0.685, 0.0, 0, 0.012, 0.38, 0.3, c, 0, 0, 0.35); for (let i = 0; i < 4; i++) q.boxR(0.697 + 0.02 * (1.5 - i), 0.1 - i * 0.06, 0, 0.006, 0.018, 0.2, INK, 0, 0, 0.35); g.add(q.build(material)!); this.sheets.push(g); this.clerk.add(g); }
    }
    // In a Victorian city the hand truck is a wooden sack truck in the same frame: oak rails with
    // turned grips past the top rung, iron-tyred wheels and an iron nose plate (update shows one
    // or the other).
    {
      const b = new Batch(), OAK = 0x9a6e40, IRON = 0x2e2e30;
      for (const z of [-0.2, 0.2]) {
        b.cyl(0, 0, z, HT_WHEEL, 0.05, IRON, 10, Math.PI / 2); b.cyl(0, 0, z, HT_WHEEL * 0.55, 0.055, OAK, 8, Math.PI / 2);
        b.box(0.02, 0.57, z * 0.9, 0.05, 1.3, 0.05, OAK);
        b.box(0.02, HT_GRIP[1] + 0.06, z * 0.9, 0.035, 0.14, 0.035, 0x5a3a22);
      }
      for (const y of [0.3, 0.65, HT_GRIP[1] - 0.04]) b.box(0.02, y, 0, 0.03, 0.04, 0.36, OAK);
      b.box(0.14, HT_PLATE + 0.015, 0, 0.24, 0.03, 0.4, IRON);
      b.box(0.02, 0, 0, 0.03, 0.03, 0.46, IRON);
      const sack = b.build(material)!; sack.visible = false;
      this.tools.handTruck.add(sack);
    }
    // Forklift in its own frame: origin on the ground under the fork heels, forks along +x.
    {
      const YEL = 0xe8a317, DARK = 0x2a2b2e, b = new Batch();
      b.box(-1.25, 0.55, 0, 1.7, 0.7, 1.1, YEL);
      b.box(-2.0, 0.8, 0, 0.45, 1.05, 1.16, DARK);   // (counterweight a little wider than the body: no shared faces)
      b.box(-1.2, 1.0, 0, 0.5, 0.12, 0.55, BLACK); b.box(-1.42, 1.3, 0, 0.1, 0.55, 0.49, BLACK);   // seat
      b.cyl(-0.85, 1.25, -0.1, 0.03, 0.5, BLACK, 6, 0, -0.5);
      for (const x of [-0.55, -1.75]) for (const z of [-0.48, 0.48]) b.box(x, 1.55, z, 0.06, 1.3, 0.06, BLACK);
      b.box(-1.15, 2.2, 0, 1.3, 0.06, 1.08, BLACK);   // (overhangs the posts)
      for (const z of [-0.33, 0.33]) b.box(-0.25, 1.15, z, 0.09, 2.1, 0.09, 0x3a3c40);
      for (const [x, r] of [[-0.6, 0.32], [-1.85, 0.25]] as const) for (const z of [-0.5, 0.5]) b.cyl(x, r, z, r, 0.22, BLACK, 10, Math.PI / 2);
      this.forklift = new THREE.Group(); this.forklift.add(b.build(material)!);
      const f = new Batch();
      f.box(-0.12, 0.5, 0, 0.06, 0.9, 0.9, 0x3a3c40);
      for (const z of [-0.25, 0.25]) f.box(0.55, 0.025, z, 1.15, 0.05, 0.12, 0x3a3c40);
      this.forks = new THREE.Group(); this.forks.add(f.build(material)!);
      this.forklift.add(this.forks);
      this.forklift.visible = false; scene.add(this.forklift);
      // A second one, parked by a stack while the first works elsewhere (yardProps; shared geometry).
      this.parkedForklift = this.forklift.clone(); this.parkedForks = this.parkedForklift.children[1] as THREE.Group;
      scene.add(this.parkedForklift);
    }
    {
      const b = new Batch(), { steel: STEEL, neonB: LINE } = PO_LOOK.c;
      b.cyl(0, -0.03, 0, TUBE.disc, 0.06, STEEL, 28); b.cyl(0, 0.002, 0, TUBE.disc - 0.12, 0.01, LINE, 28); b.cyl(0, 0.006, 0, TUBE.disc - 0.2, 0.012, STEEL, 28);
      this.disc = b.build(material)!; this.disc.visible = false; scene.add(this.disc);
    }
    const db = new Batch();
    db.box(0, 0.08, 0, 0.2, 0.16, 0.16, 0xf2c200); db.box(0.08, 0.2, 0, 0.12, 0.12, 0.12, 0xf2c200); db.box(0.16, 0.19, 0, 0.07, 0.03, 0.08, 0xe67e22);
    this.duckGeo = db.build(material)!.geometry;
  }

  // ---- per frame ------------------------------------------------------------------------------
  private feetY = 0;   // the driver's feet this frame (work)
  private drv: [number, number, number, number] = [0, 0, 0, 0];   // the driver this frame: truck-frame x, y, z, yaw
  // The second carrier of a team lift (the facility's worker): truck-frame pose this frame, and
  // whether they are holding their end of the load (on a carry and the reach either side of it).
  // (planned: on footsteps planned for the stop, planMate.)
  private mate = { x: 0, y: 0, z: 0, yaw: 0, attached: false, walking: false, planned: false };
  private matePath: MatePath | null = null; private mateFor: CrewPath | null = null;   // (planMate)
  private mateFeet: [BootAt, BootAt] = [bootAt(), bootAt()]; private mateFootY = [0, 0]; private mateBob = 0;   // (as the driver's: feet, footY, walkBob)
  private doorNow = 0;   // the roll-up door's opening during a door chore (work sets it with the pose)   // a team lift's two carriers, truck frame (work)
  get workerRoot() { return this.helper.root; }   // the dock worker / team-lift carrier, for FrontDoorFx
  forkDoor = 0;   // how far the facility's front door is open for the forklift at a flatbed (FrontDoorFx)
  // The middle of the forklift while it is in a docked trailer (worker() this frame), where main
  // turns the spotlight on it: the driver stands out on the platform then, directing it.
  forkSpot: THREE.Vector3 | null = null;
  private forkDue = 0;   // how far into its trip (s) the driver signals it in for (worker(), signalFork)
  private forkSpotV = new THREE.Vector3();
  // The teammate's chest on a team lift while they are outside (teamMate() this frame), where
  // main turns a second spotlight on.
  mateSpot: THREE.Vector3 | null = null;
  private mateSpotV = new THREE.Vector3();
  private fp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];   // its path out of the door
  inSeat = true;   // the driver is sitting in the cab (seat() this frame); main turns the driver spotlight on otherwise
  indoors = false;   // the driver is in a facility's doorway or past it (work() this frame): no spotlight then (longday.ts)
  // What it draws in Overpost alone, for the programs (longday.ts readyItems): the crane's beam, the airlock's panes, the
  // pad's ring and hole, and the robots of a barge drop.
  get flownMeshes(): THREE.Object3D[] { return [this.beam, this.panes, this.padRing, this.padGap, this.bots]; }

  // The springs and per-stop state that carry over between frames (longday.ts: preview snapshots and
  // part-ticks); everything else follows from the journey each frame.
  private static SAVED = ["yaw", "yawV", "walkPhase", "time", "feetY", "drv", "mate", "doorNow", "toolHeld", "inSeat", "indoors", "pose", "tmpPose", "yard", "pave", "cargo"] as const;
  // (`into`: an earlier save, filled again in place.)
  saveState(into?: CrewSave): CrewSave {
    const s = into ?? { f: {} };
    s.f = saveFields(this, Crew.SAVED, [], s.f);
    s.odd = saveFields(this.odd, ["left", "turned"], [], s.odd);
    return s;
  }
  loadState(s: CrewSave) { loadFields(this, s.f); if (s.odd) loadFields(this.odd, s.odd); }
  update(dt: number, j: Journey, truck: Truck, other: Truck | null, cam: THREE.Camera) {
    this.inSeat = false; this.indoors = false;
    this.time = j.clockTime + j.frac;   // the city's clock: idle motion is the same after a scrub, and wherever the visit comes
    const st = j.st, d = this.driver;
    const controls = { cab: 0, otherCab: 0, rear: 0, ramp: 0, gate: 0, drop: 0, leafL: 0, leafR: 0 };
    this.helper.root.visible = false;
    if (this.load) { this.load.group.visible = false; this.load.group.scale.set(1, 1, 1); }
    for (const o of this.crossing) o.visible = false;
    this.crossing.length = 0;
    for (const o of this.stagedShown) o.visible = false;
    this.stagedShown.length = 0;
    this.herd?.hide(); this.odd.begin();
    this.tools.handTruck.visible = this.tools.palletJack.visible = this.hoverJack.visible = this.collar.visible = this.lever.visible = false; this.flyShare = null; this.locked = 0; this.craneNow = null; this.pad.visible = this.padRing.visible = this.padGap.visible = this.bots.visible = this.clerk.visible = false; this.padNow = null; this.bargeNow = null; this.seatDrop = 0; this.seatOf = null; this.driver.liftCap(0);
    this.arch.visible = this.beam.visible = this.podDoor.visible = false;
    { const [modern, sack] = this.tools.handTruck.children, vic = j.plan?.style.theme?.id === "victorian"; modern.visible = !vic; sack.visible = vic; }
    this.forklift.visible = false; this.stackWorking = false;
    this.forkDoor = 0; this.forkSpot = null; this.mateSpot = null; this.walkBob = this.headDrop = this.stepDrop = 0;
    this.cargo = []; this.forkWay = null;
    d.root.visible = true;
    // In carter's dress in the Victorian city, and on the road while more than half of it has crept
    // in (CountryRoad.themeAt), as the trucks turn cartoons by the whimsy's reach (theme.ts); in
    // whimsy dress, walking its springy walk, in the whimsy city and likewise on its road.
    const road0 = st.mode === "country" ? j.country : null;
    const whimsy = road0 ? road0.themeAt("whimsy", j.countryS) > 0.5 : j.plan.style.theme?.id === "whimsy";
    d.period = this.helper.period = road0 ? road0.themeAt("victorian", j.countryS) > 0.5 : j.plan.style.theme?.id === "victorian";
    d.whimsy = this.helper.whimsy = CREW_GAIT.whimsy = whimsy && !d.period;
    // (In the sketch city, drawn for line: character.ts SK_DRIVER, SK_MATE.)
    d.sketch = this.helper.sketch = !road0 && j.plan.style.theme?.id === "sketch";
    // (In the pop-up town, flat card on split pins: city-popup/popup-figures.ts PFG_DRIVER, PFG_MATE.)
    d.popup = this.helper.popup = !road0 && j.plan.style.theme?.id === "popup";
    d.clay = this.helper.clay = road0 ? road0.themeAt("putty", j.countryS) > 0.5 : j.plan.style.theme?.id === "putty";   // (moulded in clay: character.ts)
    d.vestOn = false;   // (on for a dock stop, below: set on every update, so a scrub back takes it off)
    // (A tractor-trailer's door dwell before or after a dock stop, journey.ts doorDwell: the driver
    // at its doors only, the stop's loads and the dock's worker not in it.)
    // (Nor a stop with no load: a swap, or the way out of town a dwell can end on.)
    const doors = j.doorDwell, stop = doors ?? st.stops[0], stopping = st.mode === "dwell" && !!stop && stop.kind !== "swap" && stop.kind !== "depart" && !doors;
    this.bed.update(truck, stopping ? this.bedView(j, truck, stop) : st.aboard);
    this.prepareCargo(stopping ? stop : null, j);
    this.tail = j.tail;
    if (!doors) this.worker(j, truck, stop);
    this.yardProps(j, truck);
    this.pavementProps(j, truck);
    this.oddProps(j, truck, other, cam);
    this.disc.visible = false; if (this.stage) this.stage.mesh.visible = false;
    this.material.color.setScalar(1);

    this.toolHeld = null;
    // (A trailer's swing doors open from before it backs into a dock's bay until they are closed
    // again once it has pulled out.)
    controls.leafL = controls.leafR = st.leaves ? 1 : 0;
    if (st.mode !== "dwell") {
      this.seat(truck, seatedPose(this.pose, truck.steer));
      this.applyTruck(truck, other, controls);
      fitStovepipe(this.driver, [truck, other]);
      this.firstPerson(cam);
      return;
    }
    const ph = j.dwellPhase();
    this.plan = j.chores;
    const idx = ph.chore ? j.chores.indexOf(ph.chore) : -1;
    // Door, ramp and gate state: the end effect of every finished chore, then the current one
    // (once they are all done, startup: every one's).
    const done = ph.phase === "startup" ? j.chores.length : idx;
    for (let i = 0; i <= Math.min(done, j.chores.length - 1); i++) this.choreControls(j.chores[i], i < done ? 1 : ph.ct / j.chores[i].len, controls, stop.kind === "swap");
    const docked = !doors && j.isDockStop(stop);   // (at its doors, before or after: out in the yard)
    d.vestOn = docked;
    this.ctl.ramp = controls.ramp; this.ctl.gate = controls.gate; this.ctl.drop = controls.drop;
    this.docked = docked;
    this.kerbLine(j, truck, stop.kind !== "swap" && !j.country);
    if (!doors) this.rampMate(j, truck);

    if (!ph.chore) {
      // Park and startup: in the seat (of the new truck after a swap's hand-over).
      this.seat(truck, seatedPose(this.pose, 0));
    } else {
      const c = ph.chore, u = THREE.MathUtils.clamp(ph.ct / c.len, 0, 1);
      const swap = stop.kind === "swap";
      if (c.kind === "climbDown") this.climb(truck, c, ph.ct, swap ? null : stop);
      else if (c.kind === "climbUp") this.climb(swap && other && st.spare ? other : truck, c, ph.ct, swap ? null : stop);   // (st: up to a step ahead, the trucks changed over)
      else if (swap && c.kind === "walk" && other) this.swapWalk(j, truck, other, ph.ct, c.len);
      else if (c.kind === "bedUp" || c.kind === "bedDown") this.bedClimb(truck, c, u);
      else if (c.fly?.on === "lock") this.lockWork(c, u, truck, stop);
      else if (c.fly?.on === "crane") this.craneWork(c, u, truck, stop);
      else if (c.fly?.on === "barge") this.bargeWork(c, u, truck, stop);
      else if (c.fly?.odd) this.oddWork(c, ph.ct, truck, stop, j);
      else if (c.fly?.on === "pad") { if (other) this.padWork(ph, truck, other); }
      else if (c.fly) this.flyWork(c, u, truck, stop);
      else this.work(c, ph.ct, u, truck, dt, stop);
    }
    if (ph.chore && (ph.chore.kind === "doorOpen" || ph.chore.kind === "doorClose")) controls.rear = this.doorNow;
    // A hand truck or pallet jack not in hand rides in the bed, against the front wall.
    if (stop.kind !== "swap" && stop.cargo) {
      const tool = STYLE[CARGO_BY_ID.get(stop.cargo)!.handling].tool;
      const L = layoutOf(truck);
      if (tool && !j.chores[0]?.fly && (!L.trailer || j.chores.some((q) => q.kind === "toolGet")) && !L.flatbed && !(ph.chore && this.toolHeld)) {
        const r = this.toolRest(j, ph, L, tool), h = this.tools[tool];
        truck.root.updateMatrixWorld();
        h.visible = true;
        h.position.set(r.at[0], r.at[1] + (tool === "handTruck" ? HT_WHEEL : 0), r.at[2]).applyMatrix4(truck.root.matrixWorld);
        h.rotation.set(0, truck.heading + r.yaw, 0);
        if (tool === "palletJack") this.jackHandle.rotation.set(0, 0, r.tilt ?? 0);
      }
    }
    if (stop.kind !== "swap" && stop.cargo && !doors) this.stagedLoads(j, truck, stop);
    if (this.tail) this.shipProps(truck, stop);
    if (j.chores[0]?.fly?.on === "lock" && ph.phase !== "park" && ph.phase !== "startup") this.locked = ph.chore?.kind === "tailOpen" || ph.chore?.kind === "tailShut" ? lockAt(ph.ct / ph.chore.len, ph.chore.kind === "tailShut").collar : 1;
    this.showCollar(truck, null);
    // (By night a tube is lit inside: the crew's paint, its disc's and the goods' are brighter while the driver is in it.)
    const near = this.tail?.hover ? 1 - THREE.MathUtils.smoothstep(Math.hypot(this.drv[0] - TUBE.x, this.drv[2]), TUBE.r - 0.3, TUBE.r + 0.7) : 0;
    this.material.color.setScalar(1 + (this.craneNow || this.padNow || this.bargeNow ? 0.5 : 0.8 * near) * truck.nightLights);   // (and at a sky crane, on the pad and by the robots, a little: floods has their lamps)
    // The load lying on its own on the floor (a trailer's, handed over at its doors or left by the
    // jack), when no one has it.
    // (Not once the forklift has taken a drop's: it has gone off with it.)
    const lay = ph.chore?.lay, taken = !!ph.chore?.handoff && stop.kind === "drop" && ph.ct >= ph.chore.len * 0.4;
    if (lay && !taken && this.load && !this.load.group.visible) {
      truck.root.updateMatrixWorld();
      this.load.group.visible = true;
      this.load.group.position.set(lay[0], lay[1], lay[2]).applyMatrix4(truck.root.matrixWorld);
      this.load.group.rotation.set(0, truck.heading, 0);
    }
    this.foldAtDoor(j);
    if (this.bargeNow) controls.leafL = controls.leafR = (this.bargeNow as BargeNow).tail;
    this.applyTruck(truck, other, controls);
    fitStovepipe(this.driver, [truck, other]);
    this.firstPerson(cam);
  }

  // A load too big for the facility's front door squashes to fit as it goes through, whoever
  // carries it (the driver, a team lift, the forklift). Going in (a drop), it eases down to its
  // squashed size over the last metre or so before the doorway; coming out (a pickup), it springs
  // back, wobbling, once it's clear. It depends only on where the load is, so a scrub shows the
  // same thing.
  private foldAtDoor(j: Journey) {
    const load = this.load, d = j.kerbDoor;
    if (!load || !d || !load.group.visible) return;
    const g = load.group, size = load.size;
    g.updateMatrixWorld();
    // The load's own axes in the world: unit vectors, its scale being 1 here (update resets it).
    const e = g.matrixWorld.elements, axes = [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]];
    const dot = (a: number[], vx: number, vy: number, vz: number) => Math.abs(a[0] * vx + a[1] * vy + a[2] * vz);
    const extent = (vx: number, vy: number, vz: number) => axes.reduce((s, a, i) => s + dot(a, vx, vy, vz) * size[i], 0);
    // Whoever carries it takes it through the doorway along the way they go: along its own x, or
    // the forklift's (which may carry it crosswise). So it needs the doorway as wide as it is
    // square to that, however it is turned on the way there. (Measured as it is turned instead, a
    // load walked along the wall to the door is wider than the doorway until it turns in, and
    // squashes and springs back before it gets there.)
    if (this.forklift.visible) this.forklift.updateMatrixWorld();
    const f = this.forklift.visible ? this.forklift.matrixWorld.elements : e;
    const fl = Math.hypot(f[0], f[2]) || 1, px = -f[2] / fl, pz = f[0] / fl;
    const across = extent(px, 0, pz), deep = extent(d.nx, 0, d.nz) / 2, tall = extent(0, 1, 0);
    // How far it is from the doorway (1.2 m a unit): out in front of the wall, and off to the side
    // of the jambs, together, so the squash comes and goes smoothly whichever way it approaches.
    const tx = -d.nz, tz = d.nx, ox = g.position.x - d.x, oz = g.position.z - d.z;
    // (Or from the mouth of the way in to it, which may be as narrow.)
    const half = d.way ? Math.min(d.half, d.way.half) : d.half;
    const ahead = Math.max(0, ox * d.nx + oz * d.nz - (this.kerb ? wayMouth(this.kerb.way, this.kerb.plank) : 0) - deep - 0.15), aside = Math.max(0, Math.abs(ox * tx + oz * tz) - half);
    const out = Math.hypot(ahead, aside) / 1.2, leaving = j.st.stops[0]?.kind === "pickup";
    if (out >= (leaving ? 2.5 : 1)) return;   // clear of it: full size (the spring settled)
    // How it must shrink: under the head of the doorway (from its sill: a garage roof's is up
    // there), and between the jambs.
    const midY = load.round ? g.position.y : g.position.y + axes[1][1] * size[1] / 2;
    const bottom = midY - tall / 2, top = doorSill(d) + d.h - 0.05;
    let fy = Math.min(1, Math.max(0.15, (top - bottom) / tall)), fw = Math.min(1, (half * 2 - 0.1) / across);
    if (fy >= 1 && fw >= 1) return;
    // More than it needs, and always enough to see (a load only just too big still gets squeezed).
    fy = fy < 1 ? Math.min(fy * 0.9, 0.62) : 1; fw = fw < 1 ? Math.min(fw * 0.9, 0.62) : 1;
    // Going in: eased down to the squashed size, no overshoot. Coming out: a damped spring back to
    // full size, overshooting, with squash and stretch (taller while it's narrower, and the other
    // way).
    const u = Math.min(1, out), ease = u * u * (3 - 2 * u);
    const k = out <= 0 ? 0 : leaving ? 1 - Math.exp(-2.5 * out) * Math.cos(8 * out) : ease;
    const wob = out <= 0 || !leaving ? 0 : 0.22 * Math.exp(-2.5 * out) * Math.sin(8 * out);
    const sy = fy + (1 - fy) * k, sw = fw + (1 - fw) * k;
    // Each of its own axes takes the squash of the way it points: across the doorway, up, or
    // along the way through (which keeps its length but wobbles with the width).
    const s = axes.map((a) => {
      const up = dot(a, 0, 1, 0), side = dot(a, px, 0, pz);
      return (1 - (1 - sw) * side - (1 - sy) * up) * (1 - wob + 2 * wob * up);
    });
    g.scale.set(s[0], s[1], s[2]);
  }

  // The trip under way: `i` of `trips` (one per stow). A pickup's trip runs up to and through
  // its stow; a drop's from its stow on.
  private tripNow(j: Journey, stop: Stop): { i: number; trips: number } {
    const ph = j.dwellPhase(), ch = j.chores;
    let trips = 0, before = 0;
    const idx = ph.chore ? ch.indexOf(ph.chore) : ph.phase === "startup" ? ch.length : -1;
    for (let k = 0; k < ch.length; k++) if (isTrip(ch[k])) { trips++; if (k < idx) before++; }
    const i = isTrip(ph.chore) || stop.kind === "pickup" ? before : before - 1;
    return { i: THREE.MathUtils.clamp(i, 0, Math.max(0, trips - 1)), trips };
  }

  // Where the tool rests in the bed right now: where it was taken from until the driver takes
  // it, where it was put back afterwards.
  private toolRest(j: Journey, ph: DwellNow, L: TruckLayout, tool: "handTruck" | "palletJack"): ToolRest {
    const get = j.chores.find((c) => c.kind === "toolGet"), put = j.chores.find((c) => c.kind === "toolPut");
    const idx = ph.chore ? j.chores.indexOf(ph.chore) : ph.phase === "startup" ? j.chores.length : -1;
    const r = get && idx <= j.chores.indexOf(get) ? get.rest : put && idx >= j.chores.indexOf(put) ? put.rest : get?.rest;
    return r ?? toolStore(L, tool);
  }

  // ---- team lifts ------------------------------------------------------------------------------
  // The worker carries the far end. On each carry (a run of walks with the load) they follow the
  // driver's path a load's length behind; between carries they walk (by the ramp, in after the
  // driver, round to the far side) to where the next carry starts. They come out of the facility
  // door and go back in (at a dock: from and to where they stand by the door).
  private teamMate(c: Chore, t: number, truck: Truck) {
    const load = this.load, path = this.path, hp = this.helper, L = layoutOf(truck);
    if (!load || !path) return;
    if (this.mateFor !== path) { this.matePath = this.planMate(L, load, path); this.mateFor = path; }
    const M = this.matePath, T = path.starts[this.plan.indexOf(c)] + t, now = M ? M.at(T) : "away";
    if (!M) return;
    if (now === "away") { hp.root.visible = false; return; }
    // (Between two samples, or at the one of them they are in sight at.)
    const n = M.x.length, i = Math.min(n - 2, Math.floor(T * M.rate)), a = M.at(i / M.rate) === "away", b = M.at((i + 1) / M.rate) === "away";
    const turn = wrapYaw(M.yaw[i + 1] - M.yaw[i]), leap = Math.abs(turn) > 0.8 || Math.hypot(M.x[i + 1] - M.x[i], M.z[i + 1] - M.z[i]) > 0.35;
    const f = a ? 1 : b || leap ? 0 : Math.min(1, T * M.rate - i), m = this.mate, P = idlePose(this.time, this.tmpPose);
    const x = M.x[i] + (M.x[i + 1] - M.x[i]) * f, z = M.z[i] + (M.z[i + 1] - M.z[i]) * f, yaw = M.yaw[i] + turn * f, y0 = this.mateGround(L, x, z);
    const under = (q: { x: number; z: number }) => { const g = this.ground(L, q.x, q.z, 0, true); return Math.abs(g - y0) < FOOT_STEP ? g : y0; };
    const W = this.footwork(M, T, x, y0, z, yaw, P, this.mateFeet, this.mateFootY, under, true, false);
    m.x = x; m.y = W.y; m.z = z; m.yaw = yaw; m.attached = now === "holding"; m.walking = W.swing > 0; m.planned = true;
    this.mateBob = W.bob; P.drop = Math.max(P.drop, W.bob);
    hp.root.visible = !M.indoors(x, z, 0.5);
    this.placeChar(hp, truck, x, W.y, z, yaw);
    hp.apply(P);
    this.plant(hp, truck, this.mateFeet, this.mateFootY, yaw + P.hipY);
    this.mateSpot = M.indoors(x, z, -0.3) ? null : this.mateSpotV.copy(hp.root.position).setY(hp.root.position.y + 1.1);
  }
  // The ground under the worker: the driver's (the bed, ramp, kerb, platform). Off the walk ramp's
  // side, they step down from it over a stride, not at its edge; and up from its top onto the
  // floor, a little above it, over its last quarter metre. (Their boots stand on the ground itself.)
  private mateGround(L: TruckLayout, x: number, z: number): number {
    const g = this.ground(L, x, z), e = Math.abs(z) - RAMP_HW, s0 = L.bedRear - 0.25;
    if (L.loader !== "ramp" || this.ctl.ramp <= 0.999) return g;
    if (e < 0 && x > s0 && x < L.bedRear - 0.02) { const r0 = rampY(L, s0); if (r0 !== null) return r0 + (L.floor - r0) * (x - s0) / (L.bedRear - 0.02 - s0); }
    if (e < -0.05 || e > RAMP_STEP) return g;
    const r = rampY(L, x);
    return r === null ? g : r + (g - r) * THREE.MathUtils.smoothstep(e, -0.05, RAMP_STEP);
  }
  // The worker's whole way through the stop, worked out once from the driver's (`path`), at its
  // rate: where they are, the way they face, and the footsteps they take along it (crewsteps.ts).
  private planMate(L: TruckLayout, load: CarriedLoad, path: CrewPath): MatePath | null {
    const plan = this.plan, start = path.starts, runs = this.teamRuns(plan), rate = path.rate;
    if (!runs.length) return null;
    const dock = !plan.some((q) => q.kind === "rampOut" || q.kind === "gateOut" || (q.kind === "tailOpen" && q.hover !== null));
    const back = teamSpan(load.size[0]);
    const end = (k: number) => start[k] + plan[k].len;
    const span = (r: typeof runs[number]) => [start[r.pre >= 0 ? r.pre : r.i0], end(r.post >= 0 ? r.post : r.i1)];
    // A point on a carry's path at distance D (before its start: back along its first leg).
    const along = (r: typeof runs[number], D: number): [number, number, number] => {
      const p = r.pts, n = p.length;
      let k = 0;
      while (k < n - 2 && (D > r.cum[k + 1] || r.cum[k + 1] - r.cum[k] < 1e-3)) k++;
      let j = k;
      while (j < n - 2 && r.cum[j + 1] - r.cum[j] < 1e-3) j++;   // a lift-gate ride has no length: take the next leg's heading
      const dx = p[j + 1][0] - p[j][0], dz = p[j + 1][1] - p[j][1], m = Math.hypot(dx, dz) || 1;
      const s = D - r.cum[k];
      return [p[k][0] + (dx / m) * s, p[k][1] + (dz / m) * s, Math.atan2(-dz, dx)];
    };
    const fetch = plan.find((q) => q.kind === "fetch");
    let entry: [number, number];
    if (dock) entry = [L.rear - 1.1, L.hw + 1.2];
    // (With no door: along the pavement from well behind the truck, by the kerb, clear of the
    // street side of the row set out there (chores.ts teamRow), and back that way.)
    else if (fetch && this.noDoor()) entry = [L.bedRear - L.rampRun - 14, this.spotFor(fetch)[2] - load.size[2] / 2 - 0.4];
    else if (fetch) { const s = this.spotFor(fetch), f = fetch.face ?? 0; entry = [s[0] + Math.cos(f) * 0.9, s[2] - Math.sin(f) * 0.9]; }
    else entry = [L.bedRear - 2, L.hw + 3];
    // (Through a doorway, past half a metre in: out of sight.)
    const flips = plan.filter((q) => q.kind === "fetch" && q.flip).map((q) => ({ s: this.spotFor(q), f: q.face ?? 0 }));
    const wall = this.kerb ? 0.5 + this.kerb.mouth : 0;
    // (`by`: how far past the wall. The spotlight is off from 0.3 m short of it, as the driver's is
    // (work()), so the building stays solid.)
    const indoors = (x: number, z: number, by: number) => flips.some(({ s, f }) => (x - s[0]) * Math.cos(f) - (z - s[2]) * Math.sin(f) > wall + by && Math.abs((x - s[0]) * Math.sin(f) + (z - s[2]) * Math.cos(f)) < 2);
    // Where on a carry's path the worker stands when the driver is `Dd` along it: back along the
    // path to the load's length (and both bodies' depth) from the driver in a straight line, up
    // and down slopes too (on a bend the path between them is longer than that, and they'd close
    // up on the load). `dp`: the driver's point.
    const mateD = (r: typeof runs[number], Dd: number, dp: [number, number, number]) => {
      const gap = (Dm: number) => {
        const q = along(r, Dm), dy = this.mateGround(L, q[0], q[1]) - dp[1], d = Math.hypot(q[0] - dp[0], q[1] - dp[2]);
        const tilt = Math.max(0, Math.abs(dy) - 0.68) / Math.max(0.5, d);   // (what levelling leaves: teamLoad)
        return Math.hypot(d, dy) - back - load.size[1] * Math.min(0.8, tilt);
      };
      let lo = Dd - 3 * back, hi = Dd;
      if (gap(lo) < 0) return Dd - back;
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (gap(m) >= 0) lo = m; else hi = m; }
      return lo;
    };
    // The driver's point at distance D along a carry (its ends: where it starts and stops).
    const driverAt = (r: typeof runs[number], D: number): [number, number, number] => { const q = along(r, D); return [q[0], this.mateGround(L, q[0], q[1]), q[1]]; };
    // Where the worker takes hold for carry r: the load's length behind the driver back along its
    // way; or, taking it up from a front door (a fetch at the kerb), inside it, the load coming out
    // through the doorway ahead of them.
    const inDoor = (r: typeof runs[number]) => r.pre >= 0 && plan[r.pre].kind === "fetch" && plan[r.pre].face !== undefined && (!!plan[r.pre].flip || (!dock && !!this.kerb));
    // (A flip fetch at either end of carry r: plan.ts flipIn.)
    const flipAt = (k: number) => k >= 0 && plan[k].kind === "fetch" && plan[k].flip ? plan[k] : null;
    // (Out of a doorway behind the driver, after a drop: this far behind them, and where that leaves them.)
    const inward = (q: Chore, d: number, from: ArrayLike<number> = this.spotFor(q)): [number, number] => [from[0] + Math.cos(q.face ?? 0) * d, from[2] - Math.sin(q.face ?? 0) * d];
    const startOf = (r: typeof runs[number]): [number, number] => {
      if (!inDoor(r)) {
        // (On the ramp, gate and all as the chores before the carry leave them.)
        const now = this.ctl, k = { cab: 0, otherCab: 0, rear: 0, ramp: 0, gate: 0, drop: 0, leafL: 0, leafR: 0 };
        for (let i = 0; i < r.i0; i++) this.choreControls(plan[i], 1, k, false);
        const T = this.tail;
        this.ctl = k; if (T) this.tail = { ...tailAt(plan, start, start[r.i0], T.hover), hover: T.hover };
        const at = along(r, mateD(r, 0, driverAt(r, 0)));
        this.ctl = now; this.tail = T;
        return [at[0], at[1]];
      }
      const f = plan[r.pre].face!, q = this.spotFor(plan[r.pre]);
      return [q[0] + Math.cos(f) * back, q[2] - Math.sin(f) * back];
    };
    // (On a walk with the load held rigid (Chore.mate): its end the load's length from the driver,
    // the way the plan turns it.)
    // (`from`: where the worker really is as it starts, after following the driver's footsteps,
    // which the plan only estimates: from there, out or in to the load's length as it goes.)
    const rigidAt = (k: number, T: number, from?: [number, number]): [number, number] => {
      const q = plan[k], u = THREE.MathUtils.clamp((T - start[k]) / q.len, 0, 1), d = samplePath(path, T, this.ps1), dx = d.x, dz = d.z;
      const a = q.a!, b = q.b!, [wa, wb] = q.mate!;
      let ta = Math.atan2(-(wa[1] - a[2]), wa[0] - a[0]), r0 = back;
      if (from) { const d0 = samplePath(path, start[k], this.ps1); ta = Math.atan2(-(from[1] - d0.z), from[0] - d0.x); r0 = Math.hypot(from[0] - d0.x, from[1] - d0.z); }
      const tb = Math.atan2(-(wb[1] - b[2]), wb[0] - b[0]);
      const th = ta + Math.atan2(Math.sin(tb - ta), Math.cos(tb - ta)) * u, rr = r0 + (back - r0) * u;
      return [dx + Math.cos(th) * rr, dz - Math.sin(th) * rr];
    };
    // Following the driver from `s0` at time `t0`, asked for later and later times: in the driver's
    // footsteps (their way round the stop: up the ramp's middle, between the bed's walls) the
    // load's length behind them, never faster than MATE_V (where the carry's way doubles back
    // tighter than that, the last footstep that far away moves on as the driver does, and they
    // cut across rather than leap).
    const follow = (t0: number, s0: [number, number]) => {
      const d0 = samplePath(path, t0, this.ps1), len0 = Math.hypot(s0[0] - d0.x, s0[1] - d0.z), trail = [s0[0], s0[1], d0.x, d0.z];
      let [mx, mz] = s0, k = 0, tt = t0;
      return (T: number): [number, number] => {
        const dt = T - tt;
        if (dt < 1e-6) return [mx, mz];
        tt = T;
        const d = samplePath(path, T, this.ps1), len = len0 + (back - len0) * Math.min(1, (T - t0) / MATE_SETTLE);
        trail.push(d.x, d.z);
        // (The last footstep at least the load's length from the driver, and the way on from it
        // to where the next is nearer: as far along that as is that far.)
        const far = (i: number) => Math.hypot(trail[2 * i] - d.x, trail[2 * i + 1] - d.z);
        const n = trail.length / 2 - 1;
        while (k < n - 1 && far(k + 1) >= len) k++;
        let gx = trail[2 * k], gz = trail[2 * k + 1];
        const f0 = far(k), f1 = far(k + 1);
        if (f0 > len && f1 < len) { const f = (f0 - len) / (f0 - f1); gx += (trail[2 * k + 2] - gx) * f; gz += (trail[2 * k + 3] - gz) * f; }
        const st = Math.hypot(gx - mx, gz - mz), by = st > MATE_V * dt ? MATE_V * dt / st : 1;
        mx += (gx - mx) * by; mz += (gz - mz) * by;
        return [mx, mz];
      };
    };
    const n = Math.ceil(end(plan.length - 1) * rate) + 2, X = new Float32Array(n), Z = new Float32Array(n), yaw = new Float32Array(n);
    const turned = new Uint8Array(n);   // (where they turn towards the way they go with the load, mateTurn)
    // The carries: following the driver, and at the load's length from them on its rigid walks.
    const ends: [number, number][] = [];
    for (const r of runs) {
      const [s0, s1] = span(r), fq = flipAt(r.post), fp = flipAt(r.pre);
      // (Out of a door up a way in: from when they are out of it, the driver having gone in past where the worker starts.)
      let at = startOf(r), t = this.kerb?.mouth && fp ? end(r.pre) : s0, i = Math.ceil(t * rate - 1e-6);
      const go = (until: number, way: (T: number) => [number, number]) => {
        for (; i < n && i / rate < until; i++) { [X[i], Z[i]] = way(i / rate); turned[i] = 1; }
        at = way(until); t = until;
      };
      for (let k = r.i0; k <= r.i1; k++) {
        if (!plan[k].mate) continue;
        if (start[k] > t + 1e-6) go(start[k], follow(t, at));
        // (The first of a run of rigid walks after following: from where the following left them.)
        const from = k > r.i0 && !plan[k - 1].mate ? at : undefined;
        go(end(k), (T) => rigidAt(k, T, from));
      }
      go(s1, follow(t, at));
      ends.push(at);
      // (Facing the load, which hangs between the two: towards the driver; the driver passing
      // close by, the way they last faced it.)
      let face = NaN;
      for (let i = Math.ceil(s0 * rate - 1e-6); i < n && i / rate < s1; i++) {
        const d = samplePath(path, i / rate, this.ps1);
        // Through a doorway, turned round in there (a flip fetch). Leaving a load: in after the
        // driver with it, out of sight, and back out behind them (to stay in after the last).
        // Taking one up: in there with its far end until it comes out, the driver backing ahead.
        const q = fp && i / rate < end(r.pre) ? fp : fq && i / rate >= start[r.post] + fq.len * FLIP_HIDE ? fq : null;
        if (q) { [X[i], Z[i]] = inward(q, q === fp ? back : MATE_TRAIL, [d.x, 0, d.z]); yaw[i] = (q.face ?? 0) + Math.PI; turned[i] = 0; continue; }
        if (Number.isNaN(face) || Math.hypot(d.x - X[i], d.z - Z[i]) > 0.3) face = Math.atan2(-(d.z - Z[i]), d.x - X[i]);
        yaw[i] = face;
      }
    }
    // (Going across the load, turned towards where they go, by the way they go over a moment
    // either side.)
    const look = Math.round(MATE_LOOK * rate), faced = yaw.slice();
    for (let i = 0; i < n; i++) {
      if (!turned[i]) continue;
      let a = i, b = i;
      while (a > i - look && a > 0 && turned[a - 1]) a--;
      while (b < i + look && b < n - 1 && turned[b + 1]) b++;
      const vx = X[b] - X[a], vz = Z[b] - Z[a], v = Math.hypot(vx, vz);
      if (v > 0.03) yaw[i] = faced[i] + mateTurn(wrapYaw(Math.atan2(-vz, vx) - faced[i])) * THREE.MathUtils.smoothstep(v, 0.03, 0.2);
    }
    // Between carries: from where the last one ended to where the next begins, arriving just in time.
    const shown: [number, number][] = [];   // (from when to when they are in sight in each)
    for (let g = 0; g <= runs.length; g++) {
    const prev = g ? runs[g - 1] : null, next = g < runs.length ? runs[g] : null;
    // (Where each carry left and will take the worker: as on the carry itself.)
    const A: [number, number] = prev ? flipAt(prev.post) ? inward(flipAt(prev.post)!, MATE_TRAIL) : ends[g - 1] : entry;
    const B: [number, number] = next ? startOf(next) : entry;
    // (Off a ship's ramp before it is raised.)
    const tA = prev ? span(prev)[1] : 0, tB = next ? span(next)[0] : end(plan.length - (plan[0].kind === "tailOpen" ? 2 : 1));
    // (With no door, the walk in and out along the pavement past the truck's side, to a point by
    // the kerb level with the next load's far end (the ramp's foot, for one in the bed), and on.)
    const kerbWalk = this.noDoor() && !dock && (!prev || !next) && !(next && inDoor(next));
    const inBed = (p: [number, number]) => p[0] >= L.bedRear - 0.05 && Math.abs(p[1]) < L.hw;
    const byKerb = (p: [number, number]): [number, number] => [inBed(p) ? L.bedRear - L.rampRun - 1 : p[0], entry[1]];
    const route = kerbWalk && !prev ? [entry, ...this.teamRoute(L, dock, byKerb(B), B, load.size[2])]
      : kerbWalk && !next ? [...this.teamRoute(L, dock, A, byKerb(A), load.size[2]), entry]
      : this.teamRoute(L, dock, A, B, load.size[2]);
    // (In to take up the next load through the doorway it comes out of: by the spot before it.)
    if (next && inDoor(next)) { const f = plan[next.pre], q = this.spotFor(f); route.splice(route.length - 1, 0, [q[0], q[2]]); }
    const legs: number[] = [];
    let len = 0;
    for (let k = 1; k < route.length; k++) { legs.push(Math.hypot(route[k][0] - route[k - 1][0], route[k][1] - route[k - 1][1])); len += legs[k - 1]; }
    // Distance along the route at time tc. Out of the bed: straight away (ahead of the driver).
    // Into it: up to the ramp's foot first, then in behind the driver as they walk in, arriving
    // MATE_SET before the lift starts, to turn to the load first. Otherwise: arriving just in time.
    // (Walking in from the street and away at the end, an easy pace, setting off in good time.)
    const V = prev && next ? 1.7 : 1.3;
    const leg = (T: number, s0: number, s1: number, t0: number, t1: number) => s0 + (s1 - s0) * THREE.MathUtils.clamp((T - t0) / Math.max(0.01, t1 - t0), 0, 1);
    let sAt: (T: number) => number, done: number, begun: number, off = tA;   // (`off`: turned round from the load by then, to set off)
    if (inBed(A) || !next) {
      if (prev) off += Math.min(MATE_ROUND, Math.max(0, tB - tA) / 10);
      const dur = Math.min(len / V, Math.max(0.01, tB - off));
      sAt = (T) => leg(T, 0, len, off, off + dur); begun = tA; done = off + dur;
    } else if (inBed(B)) {
      let outLen = 0, j = 0;
      while (j < legs.length && !inBed(route[j + 1])) outLen += legs[j++];   // to where the route enters the bed
      let tIn = tB;
      for (let q = 0; q < plan.length && start[q] < tB; q++) { const b = plan[q].b; if (b && b[0] >= L.bedRear - 0.05 && Math.abs(b[2]) < L.hw && end(q) > tA) { tIn = start[q]; break; } }
      const inLen = len - outLen;
      const tC = tB - MATE_SET, t2 = Math.max(tIn, plan[0].kind === "tailOpen" ? end(0) : 0, tC - inLen / V), behind = !!prev && !!flipAt(prev.post), t1 = Math.min(t2, tIn + (behind ? 1.5 * MATE_TRAIL / V : 0)), t0 = behind ? Math.min(tA, t1) : Math.max(tA, t1 - outLen / V);   // (out of a doorway: on, not waiting in it, and to the ramp's foot once the driver is off it)
      // (Walking in along the kerb: setting off just after the truck stops, to wait by the kerb,
      // clear of where the ramp comes down, and on to its foot in time to follow the driver up.)
      const a = kerbWalk && !prev ? Math.min(legs[0], outLen) : 0, tK = tA + WALK_IN_AFTER + a / V, tL = Math.max(tK, t1 - (outLen - a) / V);
      sAt = (T) => a && T < tL ? leg(T, 0, a, tA + WALK_IN_AFTER, tK) : T < t2 ? leg(T, a, outLen, a ? tL : t0, t1) : leg(T, outLen, len, t2, tC);
      begun = a ? tA + WALK_IN_AFTER : t0; done = tB;
    } else {
      const dur = Math.min(len / V, Math.max(0.01, tB - tA)), ts = kerbWalk && !prev ? Math.min(tA + WALK_IN_AFTER, tB - dur) : Math.max(tA, tB - dur);
      sAt = (T) => leg(T, 0, len, ts, ts + dur); begun = ts; done = tB;
    }
    // (Indoors: at a kerb stop, before the first carry and after the last; at a dock, where they
    // stand on the platform, only once they've gone in with the last load.)
    const gone = !next && !!flipAt(prev!.post);
    shown.push(gone || (!dock && !prev && !!flipAt(next!.pre)) ? [Infinity, Infinity] : [!dock && !prev ? begun : -Infinity, !dock && !next ? done : Infinity]);
    const t0 = prev ? span(prev)[1] : 0, t1 = next ? span(next)[0] : Infinity;
    let face = NaN;
    for (let j = Math.ceil(t0 * rate - 1e-6); j < n && j / rate < t1; j++) {
      const T = j / rate, sTot = sAt(T);
      let s = sTot, i = 0;
      while (i < legs.length - 1 && s > legs[i]) { s -= legs[i]; i++; }
      const p0 = route[i], p1 = route[i + 1] ?? route[i], f = legs[i] ? Math.min(1, s / legs[i]) : 1;
      X[j] = p0[0] + (p1[0] - p0[0]) * f; Z[j] = p0[1] + (p1[1] - p0[1]) * f;
      if (T < off || Math.abs(sTot - sAt(T - 0.1)) > 1e-3) { yaw[j] = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]); face = NaN; continue; }
      // (Waiting, they watch the driver, turning round to them once they are well off to one side.)
      const d = samplePath(path, T, this.ps1), to = Math.atan2(-(d.z - Z[j]), d.x - X[j]);
      if (Number.isNaN(face) || Math.abs(wrapYaw(to - face)) > MATE_WATCH) face = to;
      yaw[j] = face;
    }
    }
    // What they are doing at time T.
    const at = (T: number): MateNow => {
      let g = 0;
      for (const r of runs) {
        const [t0, t1] = span(r), fq = flipAt(r.post), fp = flipAt(r.pre);
        if (T >= t1) { g++; continue; }
        if (T < t0) break;
        if (fp && T < end(r.pre)) return (T - start[r.pre]) / fp.len < 1 - FLIP_HIDE ? "away" : "holding";
        const u = fq ? (T - start[r.post]) / fq.len : 0;
        return u < FLIP_HIDE ? "holding" : u <= 1 - FLIP_HIDE || r === runs[runs.length - 1] ? "away" : "free";
      }
      return T > shown[g][0] && T < shown[g][1] ? "free" : "away";
    };
    // Out of sight, they are where they come out next, or where they went in last.
    const cuts: number[] = [], now = Array.from({ length: n }, (_, i) => at(i / rate));
    for (let i = n - 2; i >= 0; i--) if (now[i] === "away" && now[i + 1] !== undefined && (now[i + 1] !== "away" || turned[i + 1] === 2)) { X[i] = X[i + 1]; Z[i] = Z[i + 1]; yaw[i] = yaw[i + 1]; turned[i] = 2; }
    for (let i = 1; i < n; i++) {
      if (now[i] === "away" && turned[i] !== 2) { X[i] = X[i - 1]; Z[i] = Z[i - 1]; yaw[i] = yaw[i - 1]; }
      if ((now[i] === "away") !== (now[i - 1] === "away")) cuts.push(i / rate);
    }
    // Turning and, with their hands free, setting off, stopping and rounding a corner over a moment.
    // (Turning from the load they set down only once they have let go of it.)
    for (let i = 1; i < n; i++) if (now[i - 1] === "holding" && now[i] === "free") for (let k = i; k < i + MATE_EASE && now[k] === "free"; k++) yaw[k] = yaw[i - 1];
    const inSight = now.map((q) => q !== "away"), free = now.map((q) => q === "free");
    for (let i = 1; i < n; i++) yaw[i] = yaw[i - 1] + wrapYaw(yaw[i] - yaw[i - 1]);
    for (let k = 0; k < 2; k++) { easeTrack(yaw, inSight, MATE_EASE); easeTrack(X, free, MATE_EASE); easeTrack(Z, free, MATE_EASE); }
    const W = { rate, x: X, z: Z, yaw };
    return { ...W, feet: planSteps(W, cuts), at, indoors };
  }

  // The carries in a plan: from chore i0 to i1, with the fetch or stow before and after (-1: none), and
  // the way the driver goes (pts), how far along each point is (cum).
  private teamRuns(plan: Chore[]) {
    const runs: { i0: number; i1: number; pre: number; post: number; pts: [number, number][]; cum: number[] }[] = [];
    const carry = (q?: Chore) => !!q && (q.kind === "walk" || q.kind === "gateRide") && !!q.item && !!q.helper;
    const ends = (q?: Chore) => !!q && (q.kind === "fetch" || q.kind === "stow");
    for (let i = 0; i < plan.length; i++) {
      if (!carry(plan[i]) || carry(plan[i - 1])) continue;
      let i1 = i;
      while (carry(plan[i1 + 1])) i1++;
      const pts: [number, number][] = [[plan[i].a![0], plan[i].a![2]]], cum = [0];
      for (let k = i; k <= i1; k++) { const b = plan[k].b!, p = pts[pts.length - 1]; cum.push(cum[cum.length - 1] + Math.hypot(b[0] - p[0], b[2] - p[1])); pts.push([b[0], b[2]]); }
      runs.push({ i0: i, i1, pre: ends(plan[i - 1]) ? i - 1 : -1, post: ends(plan[i1 + 1]) ? i1 + 1 : -1, pts, cum });
    }
    return runs;
  }
  // The worker's way between two points: by the walk ramp between the street and the bed, and
  // past the driver on the left inside it.
  // (In the bed, along the aisle on the left, clear of loads `w` wide down its middle, and across
  // only level with where they're going.)
  private teamRoute(L: TruckLayout, dock: boolean, A: [number, number], B: [number, number], w: number): [number, number][] {
    // (A ship's ramp is as wide as its hold: on it is as good as in the bed.)
    const rear = this.tail ? L.bedRear - L.rampRun + 0.2 : L.bedRear - 0.05, inBed = (p: [number, number]) => p[0] >= rear && Math.abs(p[1]) < L.hw;
    const sill: [number, number] = [L.bedRear + 0.4, 0], foot: [number, number] = [L.bedRear - L.rampRun - 0.4, 0];
    const zA = -Math.min(L.hw - (this.tail ? 0.48 : 0.35), w / 2 + 0.42), aisle = (x: number): [number, number] => [x, zA];
    const along = (p: [number, number], q: [number, number]): [number, number][] => Math.abs(p[0] - q[0]) > 1 ? [aisle(p[0]), aisle(q[0])] : [];
    const a = inBed(A), b = inBed(B);
    if (a === b) return a ? [A, ...along(A, B), B] : [A, B];
    if (dock) return b ? [A, sill, ...along(sill, B), B] : [A, ...along(A, sill), sill, B];
    return b ? [A, foot, sill, ...along(sill, B), B] : [A, sill, foot, B];
  }
  // The load between the two carriers' hands: centred between them, tilted from one to the other.
  private teamLoad(truck: Truck, load: CarriedLoad, high = false, flip = false) {
    // The load along the line from the worker to the driver, each end a body's depth (TEAM_CLEAR)
    // from its carrier, so neither stands inside it whichever way they face; its ends at the two
    // carriers' hand height, tilted from one to the other (up the ramp).
    load.stir?.(this.time);
    const d = this.drv, m = this.mate, grip = Math.min(load.size[1] / 2, 0.65);
    const dx = d[0] - m.x, dz = d[2] - m.z, flat = Math.hypot(dx, dz) || 1, ax = dx / flat, az = dz / flat;
    // (On a slope the one below holds their end high and the one above low, to keep it level.)
    const lv = THREE.MathUtils.clamp((m.y - d[1]) / 2, -0.34, 0.34);
    const hands = high ? TEAM_SHOULDER : TEAM_HANDS, hy = d[1] + hands + lv, gy = m.y + hands - lv, pitch = Math.atan2(hy - gy, Math.max(0.3, flat - 2 * TEAM_CLEAR));
    const yaw = Math.atan2(-az, ax) + (flip ? Math.PI : 0), tilt = flip ? -pitch : pitch;   // (turned round: its tilt the other way in its own frame)
    // Tilted, its ends lean: the top of the lower end and the foot of the upper one come back
    // towards their carriers; centred between those so each keeps its clearance (teamMate spaces
    // the two that much further apart).
    const sp = Math.sin(pitch), lean = ((load.size[1] - grip) - grip) / 2 * Math.abs(sp) * Math.sign(-sp);
    const cx = (d[0] + m.x) / 2 + ax * (sp * grip - lean), cz = (d[2] + m.z) / 2 + az * (sp * grip - lean), cy = (hy + gy) / 2 - Math.cos(pitch) * grip;
    truck.root.updateMatrixWorld();
    load.group.visible = true;
    load.group.position.set(cx, cy, cz).applyMatrix4(truck.root.matrixWorld);
    load.group.rotation.set(0, truck.heading + yaw, tilt, "YXZ");
  }


  // A ship hovers over the ground its crew plan their work on, so what stands on it moves with it: all the way in its
  // hold, and less and less down its ramp or its tube to nothing at the foot. (Called once the truck is posed. Everything
  // moved here is placed afresh by the next update.) In flight the driver sits at the ship's own controls.
  ride(truck: Truck) {
    const F = truck.shipMoved, d = this.driver.root;
    const seat = truck.changing ? truck.seatShown : F ? "ship" : "truck";
    if (this.inSeat && !seat) d.visible = false;
    const press = this.inSeat && !truck.ship ? truck.claySquash : 1;
    d.scale.y = truck.ship ? morphSquash(truck.ship.morph) : press;   // (squashed with the cab or the canopy as it changes)
    if (!F) {
      if (press !== 1) {   // (the seat goes down with a cab that turns to clay, and out from its middle: truck.ts claySquash)
        truck.root.updateMatrixWorld(); const W = truck.root.matrixWorld;
        d.position.applyMatrix4(this.m4.copy(W).invert()); d.position.y *= press; d.position.z /= Math.sqrt(press); d.position.applyMatrix4(W);
      }
      if (this.inSeat && truck.ship) {
        truck.root.updateMatrixWorld(); if (seat === "ship") { const p = shipPilot(truck.model); this.place(truck, p.x, p.y - CHARACTER_HIP_Y, 0, 0); }
        const W = truck.root.matrixWorld; d.position.applyMatrix4(this.m4.copy(W).invert()).applyMatrix4(truck.squashed).applyMatrix4(W);
      }
      return;
    }
    this.showCollar(truck, F); this.showCrane(truck, F); this.showPad();
    truck.root.updateMatrixWorld();
    const W = truck.root.matrixWorld, back = this.toTruck.copy(W).invert(), v = this.v, q = this.v2;
    if (this.inSeat) {
      const S = this.seatOf ?? truck;   // (at the end of a swap, the ship ahead)
      S.root.updateMatrixWorld(); this.m4.copy(S.root.matrixWorld); if (S.shipMoved) this.m4.multiply(S.shipMoved);
      const seat = shipPilot(S.model);
      d.position.set(seat.x, seat.y - CHARACTER_HIP_Y - this.seatDrop, 0).applyMatrix4(this.m4); d.quaternion.setFromRotationMatrix(this.m4);
      this.material.color.setScalar(1.5 + 1.1 * truck.nightLights);   // (seen through its tinted window)
      return;
    }
    if (this.padNow || this.bargeNow) return;   // (showPad has the driver on the pad, and robots fly on their own)
    const T = this.tail, L = layoutOf(truck), fly = this.flyShare, low = T?.hover ? CURB_H - T.hover : 0;
    const share = (p: THREE.Vector3) => {
      if (fly !== null) return fly;
      if (this.craneNow) return THREE.MathUtils.clamp((p.y - CURB_H + HOVER) / (L.floor - CURB_H + HOVER), 0, 1);   // (by how far down the crane's beam it is)
      if (this.locked && p.x <= L.bedRear) return THREE.MathUtils.clamp((p.x - lockRoot(L)) / (L.bedRear - lockRoot(L)), 0, 1);   // (how much of the hull's motion what stands at p, in the truck's frame, has)
      if (p.x > L.bedRear) return Math.abs(p.z) < L.hw + 0.1 && p.x < L.bedFront + 1 ? 1 : 0;
      if (!T) return 0;
      if (T.hover ? p.y < L.floor - 0.5 && Math.hypot(p.x - TUBE.x, p.z) > TUBE.r + 0.2 : p.x < L.bedRear - L.rampRun || Math.abs(p.z) > PETAL_HW) return 0;
      return THREE.MathUtils.clamp((p.y - low) / (L.floor - low), 0, 1);
    };
    // (It tilts with the floor under it too, or a tall load's top would lean out through the hold's side.)
    const tilt = this.rideTilt.setFromRotationMatrix(this.m4.extractRotation(F)), face = this.qa.setFromRotationMatrix(W);
    tilt.premultiply(face).multiply(face.invert());
    const move = (o: THREE.Object3D, k: number) => {
      v.copy(o.position).applyMatrix4(back); q.copy(v).applyMatrix4(F).sub(v).multiplyScalar(k).add(v); o.position.copy(q).applyMatrix4(W);
      if (k > 0) o.quaternion.premultiply(this.rideTurn.identity().slerp(tilt, k));
    };
    const at = (o: THREE.Object3D) => share(v.copy(o.position).applyMatrix4(back));
    // (What the driver holds goes with them. What lies on its own goes by where it lies.)
    const kd = at(d), dx = d.position.x, dz = d.position.z, held = (o: THREE.Object3D) => !this.locked && !this.craneNow && Math.hypot(o.position.x - dx, o.position.z - dz) < 1.7;
    const things = [this.tools.handTruck, this.tools.palletJack, this.hoverJack, this.lever, ...(this.load ? [this.load.group] : []), ...this.crossing, ...this.stagedShown];
    for (const o of things) if (o.visible) move(o, held(o) ? kd : at(o));
    if (this.disc.visible) move(this.disc, at(this.disc));
    if (this.helper.root.visible) move(this.helper.root, at(this.helper.root));
    for (const a of this.herd?.animals ?? []) if (a.root.visible) move(a.root, at(a.root));
    move(d, kd);
  }

  private readonly rideTilt = new THREE.Quaternion(); private readonly rideTurn = new THREE.Quaternion();

  // Seated at the wheel of `truck`.
  private seat(truck: Truck, pose: BodyPose) {
    const L = layoutOf(truck);
    this.inSeat = true;
    this.driver.apply(pose);
    this.place(truck, L.seat.x, L.seat.y - CHARACTER_HIP_Y, L.seat.z, 0);
    this.yaw = 0; this.yawV = 0;
  }

  // Climbing down from the cab (or up into it), `t` seconds into a chore of `len`; returns how far
  // the cab door is open (Truck.cabDoor), which the hands work: climbDoor and the keys below agree.
  // Up: from beside the door (clear of its swing) reach for the handle and pull it open, let it
  // swing, step to the steps with a hand on each grab handle, climb them a foot at a time, duck
  // in, lean out for the door's inside handle and pull it shut as the driver sits. Down: push
  // the door open from the seat, stand and turn to face in, climb down facing the cab (three
  // points on it), step out round the door and push it shut.
  private climb(truck: Truck, c: Chore, t: number, stop: Stop | null): number {
    const len = c.len, up = c.kind === "climbUp";
    const g = cabGeom(truck.model), P = this.pose, d = this.driver;
    const keys = climbKeys(truck.model, up, walksAway(this.plan));
    const T = t * keys[keys.length - 1].t / len;
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1].t <= T) i++;
    const A = keys[i], B = keys[i + 1], f = THREE.MathUtils.clamp((T - A.t) / (B.t - A.t), 0, 1), e = ease(f);
    const door = doorBlend(A, B, f);
    let [x, y, z, yaw] = climbRoot(keys, t / len);
    const seat = A.seat + (B.seat - A.seat) * e;
    // The body: seated, or standing (stooped under the cab's roof, leaning out for the door),
    // stepping when the feet move on the ground.
    blendPose(idlePose(this.time, this.tmpPose), seatedPose(restPose()), seat, P);
    const lean = A.lean + (B.lean - A.lean) * e;
    P.bend += lean; P.drop += (A.duck + (B.duck - A.duck) * e) * (1 - seat); P.twist = (A.twist + (B.twist - A.twist) * e);
    // (On the ground between, the driver takes the steps planned for the stop, crewsteps.ts, or at a
    // truck change the climb's own.)
    const afoot = onGround(A, B) && seat < 0.01, path = afoot && stop ? this.crewPath(truck, stop) : null;
    const plan = !afoot ? null : path ? path as SteppedPath : this.climbSteps(keys, len), T0 = path ? path.starts[this.plan.indexOf(c)] : 0;
    // (There too the path has them, from wherever the walk before really left them.)
    if (path) { const q = samplePath(path, T0 + t, this.ps); x = q.x; z = q.z; yaw = q.yaw; }
    // (The hips as the walk has them too, brought square to the body where the feet leave the ground.)
    if (plan) {
      const w = this.footwork(plan, T0 + t, x, y, z, yaw, P, this.feet, this.footY, () => y, true, true), k = keys[keys.length - 1].t / len, ss = THREE.MathUtils.smoothstep;
      P.drop = Math.max(P.drop, w.bob);
      if (i > 0 && !onGround(keys[i - 1], A)) P.hipY *= ss((T - A.t) / k, 0, 0.2);
      if (i < keys.length - 2 && !onGround(B, keys[i + 2])) P.hipY *= ss((B.t - T) / k, 0, 0.2);
    }
    d.apply(P);
    this.place(truck, x, y, z, yaw);
    this.yaw = yaw; this.yawV = 0;
    this.drv[0] = x; this.drv[1] = y; this.drv[2] = z; this.drv[3] = yaw;
    truck.root.updateMatrixWorld();
    const M = truck.root.matrixWorld;
    // Feet: where the keys put them (a step, the cab floor), lifted over the edge between; planted
    // on the ground under the hips otherwise. (Seated, the legs keep the seated pose.)
    if (seat < 0.5) for (const side of ["L", "R"] as const) {
      const fa = side === "L" ? A.lf : A.rf, fb = side === "L" ? B.lf : B.rf, lat = side === "L" ? -0.1 : 0.1;
      if (plan) {
        const q = this.feet[side === "L" ? 0 : 1];
        this.standOn(d, truck, q, side === "L" ? 0 : 1, y, yaw + P.hipY); continue;
      }
      if (!fa && !fb) { this.footUnder(truck, x, y, z, yaw, lat, this.v3); d.step(side, this.v3, P); continue; }
      const pa = fa ?? this.footAt(x, y, z, yaw, lat), pb = fb ?? this.footAt(x, y, z, yaw, lat);
      const lift = fa && fb && (fa[0] !== fb[0] || fa[1] !== fb[1] || fa[2] !== fb[2]) ? 0.12 * Math.sin(Math.PI * e) : (fa !== fb ? 0.1 * Math.sin(Math.PI * e) : 0);
      this.v3.set(pa[0] + (pb[0] - pa[0]) * e, pa[1] + (pb[1] - pa[1]) * e + lift, pa[2] + (pb[2] - pa[2]) * e).applyMatrix4(M);
      d.step(side, this.v3, P);
    }
    // Hands: on the door's handles, the grab handles, or free; sliding from one to the next.
    for (const side of ["L", "R"] as const) {
      const ha = side === "L" ? A.lh : A.rh, hb = side === "L" ? B.lh : B.rh;
      const wa = ha ? 1 : 0, wb = hb ? 1 : 0, w = wa + (wb - wa) * e;
      if (w <= 0.001) continue;
      // (A hand letting go stays where it did: the door swings on without it.)
      const pa = ha ? cabGrip(g, ha, hb ? door : A.door) : null, pb = hb ? cabGrip(g, hb, door) : null, q = pa ?? pb!, r = pb ?? pa!;
      const k = pa && pb ? e : 0;
      this.v3.set(q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k, q[2] + (r[2] - q[2]) * k).applyMatrix4(M);
      d.reach(side, this.v3, w);
    }
    return door;
  }
  // A climb's own way on the ground and its footsteps, worked out once.
  private climbSteps(keys: ReturnType<typeof climbKeys>, len: number): SteppedPath {
    let W = this.climbPaths.get(keys);
    if (W) return W;
    const rate = 30, n = Math.ceil(len * rate) + 1, at = Array.from({ length: n }, (_, i) => climbRoot(keys, Math.min(1, i / rate / len)));
    const P = { rate, x: Float32Array.from(at, (q) => q[0]), z: Float32Array.from(at, (q) => q[2]), yaw: Float32Array.from(at, (q) => q[3]) };
    this.climbPaths.set(keys, W = { ...P, feet: planSteps(P, climbCuts(keys, len)) });
    return W;
  }
  private climbPaths = new Map<object, SteppedPath>();
  // Up into a trailer at its back from the road, or down out of it (backwards, the same moves):
  // bedClimbKeys says where the body, the feet and the hands are.
  private bedClimb(truck: Truck, c: Chore, u: number) {
    const L = layoutOf(truck), P = this.pose, d = this.driver, K = bedClimbKeys(L, c.a![2]), t = c.kind === "bedUp" ? u : 1 - u;
    const { x, y, z, lean } = bedClimbAt(L, c, u);
    idlePose(this.time, P);
    P.bend += lean; P.headP -= 0.55 * lean;   // (looking where they are going)
    d.apply(P);
    this.place(truck, x, y, z, 0);
    this.yaw = 0; this.yawV = 0;
    this.drv[0] = x; this.drv[1] = y; this.drv[2] = z; this.drv[3] = 0;
    this.feetY = y;
    truck.root.updateMatrixWorld();
    const M = truck.root.matrixWorld, h0 = K.hands[0], h1 = K.hands[K.hands.length - 1];
    for (const side of ["L", "R"] as const) { d.step(side, this.v3.set(...bedHoldAt(K.feet[side], t)).applyMatrix4(M), P); d.level(side, truck.heading, side === "L" ? K.sole(t) : 1); }
    const w = THREE.MathUtils.smoothstep(t, h0.t0 - 0.09, h0.t0) * (1 - THREE.MathUtils.smoothstep(t, h1.t1, h1.t1 + 0.08)), [hx, hy, hz] = bedHoldAt(K.hands, t), z0 = c.a![2];
    if (w > 0.001) for (const side of ["L", "R"] as const) d.reach(side, this.v3.set(hx, hy, side === "L" ? 2 * z0 - hz : hz).applyMatrix4(M), w);
  }
  // A foot's point under the hips (truck frame), `lat` to the side, on the ground there.
  private footAt(x: number, y: number, z: number, yaw: number, lat: number): [number, number, number] {
    return [x + Math.sin(yaw) * lat + Math.cos(yaw) * 0.02, y, z + Math.cos(yaw) * lat - Math.sin(yaw) * 0.02];
  }
  // Walking across the kerb, the body goes up or down onto the pavement as its middle crosses the
  // edge (kerbY): a foot ahead of it on the pavement while the body is still in the street is
  // lifted onto the kerb's top rather than left in it.
  private feetOnKerb(ch: Character, truck: Truck, P: BodyPose) {
    if (!this.kerbEdge) return;
    const M = truck.root.matrixWorld, inv = this.kerbM.copy(M).invert();
    for (const side of ["L", "R"] as const) {
      const q = ch.sole(side, this.kerbV).applyMatrix4(inv), g = this.kerbY(q.x, q.z);
      if (q.y < g - 0.005) { q.y = g; ch.step(side, q.applyMatrix4(M), P); }
    }
  }
  // The worker's hands on their end of a team lift (gm, world points): stooping and crouching to
  // it as the driver does (stoopFor), set down or taken up from the ground, their feet where their
  // steps have them or, standing at the front door's steps (rampMate), under them.
  // (`w`: how far they have taken hold.)
  private mateHands(truck: Truck, gm: { L: THREE.Vector3; R: THREE.Vector3 }, w = 1) {
    const hp = this.helper, P = this.tmpPose, m = this.mate;
    truck.root.updateMatrixWorld();
    const inv = this.m4.copy(truck.root.matrixWorld).invert();
    let h = 0, ahead = 0;
    for (const g of [gm.L, gm.R]) { const q = this.v4.copy(g).applyMatrix4(inv); h += (q.y - m.y) / 2; ahead += ((q.x - m.x) * Math.cos(m.yaw) - (q.z - m.z) * Math.sin(m.yaw)) / 2; }
    const S = stoopFor({ ...P }, h, ahead);
    const round = chestRound(P.hipY), tw = 0.65 * w * (P.twist - round); P.headY += tw; P.twist -= tw; P.bend += (S.bend - 0.4 * P.bend) * w; P.drop += (S.drop + (m.planned ? this.mateBob : 0) - P.drop) * w; P.headP += (S.headP - P.headP) * w;
    if (m.walking && !m.planned) { const [hc, kc] = crouchLegs(P.drop); P.hipL += hc; P.hipR += hc; P.knL += kc; P.knR += kc; }
    hp.apply(P);
    if (m.planned) this.plant(hp, truck, this.mateFeet, this.mateFootY, m.yaw + P.hipY);
    else if (!m.walking) for (const [side, lat] of [["L", -0.1], ["R", 0.1]] as const) { this.footUnder(truck, m.x, m.y, m.z, m.yaw, lat, this.v3); hp.step(side, this.v3, P); }
    hp.reach("L", gm.L, w); hp.reach("R", gm.R, w);
  }
  // The crew mate laying the ramp over the front door's steps, or taking it in (journey.ts doorRamp): their hands on
  // its foot, and their feet on the steps until it is down and on it after.
  private rampMate(j: Journey, truck: Truck) {
    const R = this.kerb ? j.doorRamp : null, k = this.kerb, d = j.kerbDoor, hp = this.helper;
    if (!R || !k || !d || R.mate === null) return;
    const at = (out: number, side: number): [number, number] => [k.x + k.nx * (out - k.out) - k.nz * side, k.z + k.nz * (out - k.out) + k.nx * side];
    const plank = k.plank, [x, z] = at(R.mate, 0), yaw = Math.atan2(k.nz, -k.nx) + Math.PI * R.turn, m = this.mate, P = this.tmpPose;
    k.plank = R.onRamp;
    const y = this.kerbY(x, z, true);
    m.x = x; m.y = y; m.z = z; m.yaw = yaw; m.attached = m.planned = false; m.walking = R.walking;
    hp.root.visible = R.mate > -0.15;   // (behind the dark of the doorway until then: dockfx.ts)
    this.placeChar(hp, truck, x, y, z, yaw);
    idlePose(this.time, P);
    if (R.walking) walkPose(R.gone / STRIDE, P);
    hp.apply(P);
    if (R.hold > 0) {
      const half = Math.min(0.32, d.half - 0.1), y0 = doorSill(d) - d.way!.rise + R.foot[1] + 0.02;
      const gm = { L: new THREE.Vector3(), R: new THREE.Vector3() };
      for (const [s, e] of [["L", -1], ["R", 1]] as const) {
        const [gx, gz] = at(R.foot[0], 0);   // (left and right as the mate faces: across the way they look)
        gm[s].set(gx + Math.sin(yaw) * e * half, 0, gz + Math.cos(yaw) * e * half).applyMatrix4(truck.root.matrixWorld).setY(y0);
      }
      this.mateHands(truck, gm, R.hold);
    }
    this.feetOnKerb(hp, truck, P);
    k.plank = plank;
  }
  private footUnder(truck: Truck, x: number, y: number, z: number, yaw: number, lat: number, out: THREE.Vector3) {
    const p = this.footAt(x, y, z, yaw, lat);
    return out.set(p[0], p[1], p[2]).applyMatrix4(truck.root.matrixWorld);
  }

  // Walking from the old truck's door to the new one's (world space; the camera follows the
  // same point, see swapWalkPoint).
  private swapWalk(j: Journey, oldT: Truck, newT: Truck, t: number, len: number) {
    this.walkBetween(oldT, newT, swapWalkPoint(j, oldT, newT, this.v), t, len);
  }
  // The driver at `p` on a truck change's walk, `t` seconds into it (swapWalkU), taking the
  // footsteps planned for it.
  private walkBetween(oldT: Truck, newT: Truck, p: THREE.Vector3, t: number, len: number) {
    const W = this.swapPath(oldT, newT, len), d = this.driver, P = idlePose(this.time, this.pose);
    const i = Math.min(W.x.length - 2, Math.floor(t * W.rate)), yaw = W.yaw[i] + wrapYaw(W.yaw[i + 1] - W.yaw[i]) * Math.min(1, t * W.rate - i);
    const q = this.v3.copy(p).applyMatrix4(this.m4.copy(oldT.root.matrixWorld).invert()), F = this.footwork(W, t, q.x, q.y, q.z, yaw, P, this.feet, this.footY, () => q.y, true, true);
    P.drop = Math.max(P.drop, F.bob);
    d.apply(P);
    this.yaw = oldT.heading + yaw; this.yawV = 0;
    d.root.position.copy(p);
    d.root.rotation.set(0, this.yaw, 0);
    this.plant(d, oldT, this.feet, this.footY, yaw + P.hipY);
  }
  // The whole of that walk (the old truck's frame), and its footsteps: along swapClear's path, out
  // round the wider truck and back in, turning from where the climb down left the driver to face
  // along the street, and as they slow at the new door to face its handle, as the climb in starts.
  private swapPath(oldT: Truck, newT: Truck, len: number): SteppedPath {
    const a = oldT.anchors.cabDoorGround.getWorldPosition(new THREE.Vector3()), b = newT.anchors.cabDoorGround.getWorldPosition(new THREE.Vector3());
    const key = `${oldT.model}|${newT.model}|${len.toFixed(2)}|${a.distanceTo(b).toFixed(2)}`;
    if (this.swapPlan?.key === key) return this.swapPlan.path;
    const rate = 30, n = Math.ceil(len * rate) + 2, W = { rate, x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n) };
    const inv = oldT.root.matrixWorld.clone().invert(), q = new THREE.Vector3(), ss = THREE.MathUtils.smoothstep;
    const out = climbKeys(oldT.model, false), y0 = out[out.length - 1].root[3], y2 = newT.heading - oldT.heading + climbKeys(newT.model, true)[0].root[3];
    for (let i = 0; i < n; i++) {
      const u = swapWalkU(i / rate, len);
      swapClear(q.copy(a).lerp(b, u), oldT, newT, u).applyMatrix4(inv);
      const yaw = y0 - wrapYaw(y0) * ss(u, 0, 0.12);
      W.x[i] = q.x; W.z[i] = q.z; W.yaw[i] = yaw + wrapYaw(y2 - yaw) * ss(u, 0.8, 1);
    }
    this.swapPlan = { key, path: { ...W, feet: planSteps(W, []) } };
    return this.swapPlan.path;
  }
  private swapPlan: { key: string; path: SteppedPath } | null = null;

  // On the hover jack: it is where its flight has it (crewfly.ts), bobbing over the floor and leaning into
  // its turns, with the driver on its step, a hand on each grip, and any load on its forks. It comes
  // down to the floor to take a load up or set it down.
  private flyWork(c: Chore, u: number, truck: Truck, stop: Stop) {
    const f = c.fly!, q = flyAt(f, u, c.len), lean = flyLean(f, u, c.len), d = this.driver, P = this.pose, jack = this.hoverJack, load = this.load;
    const cos = Math.cos(q.h), sin = Math.sin(q.h), ss = THREE.MathUtils.smoothstep, stow = c.kind === "stow", pickup = stop.kind === "pickup", held = !!c.item || stow || (c.kind === "fetch" && (u < 0.5) === !pickup);
    const near = pickup ? u : 1 - u, set = stow ? ss(near, 0.15, 0.7) : 0, laden = c.item && f.on === "way" ? 0.6 : 1;   // (`set`: how far the load is down in its place. The jack comes down with it, and is up again with the load left there)
    const y = q.y + (HJ_OVER + 0.022 * laden * Math.sin(this.time * 2.9)) * (1 - 0.7 * set * (1 - ss(near, 0.7, 1)));
    this.toolHeld = "palletJack"; this.truckM.copy(truck.root.matrixWorld);
    const x = q.x - cos * HJ_STAND, z = q.z + sin * HJ_STAND;
    this.drv[0] = x; this.drv[1] = y + HJ_STEP; this.drv[2] = z; this.drv[3] = this.yaw = q.h; this.yawV = 0; this.feetY = y + HJ_STEP;
    this.wL = this.wR = 1; this.gripMate = null; this.onBack = this.wellOn = false; this.mate.attached = false; this.pushLean = this.hunch = 0;
    // The rider's knees give as it sets off and swings, and they lean against its turn and look the way it goes.
    idlePose(this.time, P);
    const away = f.on === "way" && !f.home ? ss(u, 0.02, 0.1) * (1 - ss(u, 0.3, 0.62)) : 0;
    P.drop = Math.max(P.drop, 0.05 + 0.5 * Math.abs(lean.bank) + 0.6 * Math.abs(lean.pitch)); P.bend = -0.1 + 0.8 * lean.pitch; P.lean = -0.55 * lean.bank; P.headY = 1.15 * away; P.twist = 0.25 * away;
    truck.root.updateMatrixWorld();
    d.apply(P); this.place(truck, x, this.drv[1], z, q.h);
    jack.visible = true; this.setTF(jack, truck, q.x, y, q.z, q.h);
    this.toolGrips(jack, -0.06, HJ_GRIP, 0.19, 1);
    if (load && held) {
      load.animate?.(this.time);
      load.group.visible = !(stow && (pickup ? u > 0.97 : u < 0.03)); load.group.position.copy(jack.position); load.group.quaternion.copy(jack.quaternion);
      load.group.translateX(flyAhead(load.size[0])); load.group.translateY(0.09);
      if (set > 0) { this.v.set(...f.rest!).applyMatrix4(truck.root.matrixWorld); load.group.position.lerp(this.v, set); load.settle?.(set); }
    }
    for (const [side, lat] of [["L", -0.13], ["R", 0.13]] as const) d.stand(side, this.v3.set(x + sin * lat, this.drv[1], z + cos * lat).applyMatrix4(truck.root.matrixWorld), truck.heading + q.h);
    d.reach("L", this.gripL); d.reach("R", this.gripR);
    // It all leans as one, about the floor under the jack's middle.
    if (lean.bank || lean.pitch) {
      const at = this.v.set(q.x + cos * 0.2, y, q.z - sin * 0.2).applyMatrix4(truck.root.matrixWorld), h = truck.heading + q.h;
      const T = this.rideTilt.setFromEuler(this.eu.set(lean.bank, h, lean.pitch, "YXZ")).multiply(this.qa.setFromEuler(this.eu.set(0, -h, 0, "YXZ")));
      for (const o of [d.root, jack, load?.group]) if (o?.visible) { o.position.sub(at).applyQuaternion(T).add(at); o.quaternion.premultiply(T); }
    }
    this.flyShare = 1 - q.out;
    if (c.kind === "fetch") {
      const k = this.kerb;
      this.indoors = !!k && (x - k.x) * k.nx + (z - k.z) * k.nz + k.out < 0.3;
      if (u > FLY_HIDE[0] && u < FLY_HIDE[1]) { d.root.visible = jack.visible = false; if (load) load.group.visible = false; }
    }
    if (load?.group.visible) this.onTheMove(this.carriedTrip(stop, c), load.group, load.size);
  }

  // At one of Otherwise's impossible stops (crewodd.ts): the driver, the hand truck and the load are where its plan has them.
  private oddWork(c: Chore, ct: number, truck: Truck, stop: Stop, j: Journey) {
    const { plan, t0 } = c.fly!.odd!, load = this.load;
    this.wL = this.wR = 0; this.gripMate = null; this.onBack = this.wellOn = false; this.mate.attached = false;
    this.toolHeld = plan.by === "wall" ? "handTruck" : null;
    const N = this.odd.work({ driver: this.driver, truck, pose: this.pose, handTruck: this.tools.handTruck, load, front: oddFront(j) }, plan, t0 + ct);
    this.drv[0] = N.at.x; this.drv[1] = this.feetY = N.at.y; this.drv[2] = N.at.z; this.drv[3] = this.yaw = N.yaw; this.yawV = 0;
    this.indoors = N.indoors;
    if (load?.group.visible && N.carried) this.onTheMove(this.carriedTrip(stop, c), load.group, load.size);
  }
  // What those stops leave in the street: at the stop ahead, at this one, and at those just made.
  private oddProps(j: Journey, truck: Truck, other: Truck | null, cam: THREE.Camera) {
    const odd = (c: Chore) => c.fly?.odd || c.trade, st = j.st, stop = st.stops[0], ph = st.mode === "dwell" && j.chores.some(odd) ? j.dwellPhase() : null, p = truck.root.position;
    const next = ph || !stop || st.mode !== "drive" ? null : j.oddAhead();
    const at = next ? { x: next.pose.x, y: next.y, z: next.pose.z, h: next.pose.h } : { x: p.x, y: p.y, z: p.z, h: truck.heading }, chores = ph ? j.chores : next?.chores ?? null;
    const last = chores ? chores.findLastIndex(odd) : -1, i = ph?.chore ? j.chores.indexOf(ph.chore) : -1;
    if (other) other.houseDoor = st.parked?.wears !== undefined ? { panel: st.parked.wears, shut: 1, gone: 0 } : null;
    this.odd.street({
      worn: st.wears ?? null, rolled: j.frontDoorOpen, closing: ph?.chore?.trade ? this.doorNow : null, country: st.mode === "country", late: st.mode === "country" && j.countryU > 0.6 * j.countryLength, time: this.time,
      city: st.city, key: stop ? Crew.paveKey(stop) : "", ahead: chores, at, truck, camera: cam, front: next?.front ?? oddFront(j),
      now: ph && (ph.phase === "startup" || i > last ? "over" : i >= j.chores.findIndex(odd) ? "on" : "coming"), shut: ph?.phase === "startup" || ph?.phase === "enter",
      tower: (key) => { const load = this.loadFor(stop.cargo, 1, 0, key); this.stagedShown.push(load.group); return load; },
    });
  }

  // At a sky crane's stop (crewcrane.ts): everyone and everything is where its timeline has them.
  private craneWork(c: Chore, u: number, truck: Truck, stop: Stop) {
    const f = c.fly!.crane!, N = this.craneNow = craneAt(f.plan, f.t0 + u * c.len), L = layoutOf(truck), P = this.pose, hp = this.helper, w = N.worker, q = N.driver, deck = f.plan.deck;
    truck.root.updateMatrixWorld(); this.craneBy = truck;
    this.wL = this.wR = 0; this.gripMate = null; this.onBack = this.wellOn = false; this.mate.attached = false; this.toolHeld = null;
    for (const p of N.loads) {
      const [u0, u1] = tripUnits(L, stop, p.trip), load = this.loadFor(stop.cargo, Math.max(1, u1 - u0), u0);
      this.setTF(load.group, truck, p.x, p.y, p.z, p.yaw); load.group.visible = true; load.animate?.(this.time);
      this.onTheMove(p.trip, load.group, load.size);
      if (load !== this.load) this.crossing.push(load.group);
    }
    if (w) {
      const T = this.tmpPose;
      walkPose(w.gone / STRIDE, idlePose(this.time, T)); if (w.push > 0) { const s = { ...T }; pushArms(T); for (const k of ["shLP", "shRP", "elL", "elR", "shLR", "shRR", "bend"] as const) T[k] = s[k] + (T[k] - s[k]) * w.push; }
      T.headP += w.look; hp.root.visible = true; hp.apply(T); this.placeChar(hp, truck, w.x, deck, w.z, w.yaw);
    }
    this.forkDoor = N.door;
    idlePose(this.time, P); walkPose(q.gone / (1.2 * STRIDE), P, true, q.walk);
    // (Signalling a load down to the worker, or up from them, with one hand, and leaning out to see it.)
    signalPose(f.plan.back ? "come" : "down", false, this.time, q.wave, P);
    P.bend -= 0.12 * q.look; P.headP -= 0.45 * q.look;
    this.drv[0] = q.x; this.drv[1] = this.feetY = L.floor; this.drv[2] = q.z; this.drv[3] = this.yaw = q.yaw; this.yawV = 0;
    this.driver.apply(P); this.place(truck, q.x, L.floor, q.z, q.yaw);
    this.indoors = q.x > CRANE.hatch.x - 0.15; this.driver.root.visible = q.out && q.x < CRANE.hatch.x + 0.4;
  }
  // The sled's own door in the back of its pod, always there, and its crane while that is up. They go with its hull, `F` how it has moved, all but the foot of the beam.
  private showCrane(truck: Truck, F: THREE.Matrix4) {
    if (truck.model !== "flatbed" || truck.changing) return;
    const N = this.craneNow, L = layoutOf(truck), W = this.m4.copy(truck.root.matrixWorld).multiply(F), H = CRANE.hatch;
    const put = (o: THREE.Object3D, x: number, y: number, z: number) => { o.visible = true; o.position.set(x, y, z).applyMatrix4(W); o.quaternion.setFromRotationMatrix(W); };
    put(this.podDoor, H.x, L.floor, H.z);
    const shut = this.podDoor.children[1]; shut.visible = (N?.hatch ?? 0) < 0.98; shut.scale.y = 1 - (N?.hatch ?? 0); shut.position.y = H.h * (N?.hatch ?? 0);
    const A = N?.arch;
    if (!A || A.up < 0.002) return;
    const top = -0.4 + (CRANE.up + 0.4) * A.up, legs = this.arch.children[1], arm = this.arch.children[2], reach = A.x - A.head;
    put(this.arch, A.x, L.floor + top, 0);
    legs.visible = top > 0.02; legs.scale.y = top;
    arm.position.x = -reach; arm.children[0].scale.x = reach + 0.5;
    if (A.beam < 0.01) return;
    const a = this.v.set(A.head, L.floor + top - 0.42, 0).applyMatrix4(W), k = THREE.MathUtils.clamp((A.tip - CURB_H + HOVER) / (L.floor - CURB_H + HOVER), 0, 1), b = this.v2.set(A.head, A.tip, 0);
    b.lerp(this.v3.copy(b).applyMatrix4(F), k).applyMatrix4(truck.root.matrixWorld);
    const B = this.beam, len = a.distanceTo(b), M = B.material as THREE.MeshBasicMaterial;
    B.visible = true; B.position.copy(b); B.quaternion.setFromUnitVectors(this.v3.set(0, 1, 0), a.sub(b).normalize()); B.scale.set(A.beam, len, A.beam);
    M.map!.repeat.set(1, len / 1.3); M.map!.offset.y = -((len / 1.3 - this.time * 0.9) % 1); M.opacity = A.beam;
  }

  // On the pad under a ship: down out of the old one, along to the one ahead, and up into it.
  private padWork(ph: DwellNow, oldT: Truck, newT: Truck) {
    const out = ph.phase === "exit", s = out ? ph.t : ph.phase === "enter" ? ph.len - ph.t : Infinity, of = ph.phase === "enter" ? newT : oldT, D = padDown(of.model, s);
    if (s < PAD.sink) { this.seat(of, seatedPose(this.pose, 0)); this.seatOf = of; this.seatDrop = 0.75 * D.sink; this.driver.root.visible = D.sink < 0.97; return; }
    const p = padSwapAt(ph, oldT, newT, this.v);
    of.root.updateMatrixWorld(); p.applyMatrix4(this.toTruck.copy(of.root.matrixWorld).invert());
    this.padStand({ of, x: p.x, y: p.y, z: p.z, share: THREE.MathUtils.clamp((p.y - PAD.low) / (padHole(of.model).y - PAD.low), 0, 1), beam: s === Infinity ? 0 : THREE.MathUtils.smoothstep(s, PAD.sink, PAD.sink + 0.4) * (1 - THREE.MathUtils.smoothstep(s, ph.len - 0.4, ph.len)), sink: 1 }, ph.phase === "walk" ? Math.sin(Math.PI * ph.t / ph.len) : 0);
  }
  // The driver standing on the pad at N, leaning into its way by `go`: arms a little out, knees giving, and their cap floating up in the beam.
  private padStand(N: PadNow, go: number) {
    const d = this.driver, P = this.pose, low = 1 - N.share, bob = 0.05 * Math.sin(this.time * 2.6) * low;
    this.padNow = N; N.y += bob;
    idlePose(this.time, P);
    P.shLR += 0.4 * low; P.shRR += 0.4 * low; P.elL += 0.25 * low; P.elR += 0.25 * low; P.drop = Math.max(P.drop, 0.03 * low + 0.03 * go); P.lean += 0.04 * Math.sin(this.time * 1.7) * low; P.bend -= 0.12 * go;
    d.apply(P); d.liftCap(0.02 + N.beam * (0.12 + 0.03 * Math.sin(this.time * 5)));
    this.drv[0] = N.x; this.drv[1] = this.feetY = N.y; this.drv[2] = N.z; this.drv[3] = this.yaw = 0; this.yawV = 0;
    this.place(N.of, N.x, N.y, N.z, 0);
    this.showPad();
  }
  // The lamps that the crew work by at night (atmosphere.ts SHIP_FLOODS): over a sled's deck and the place under its crane's beam, over the robots' way from a barge, or over the pad.
  floods(add: (x: number, y: number, z: number, strength: number) => void) {
    if (this.craneNow) for (const [x, k] of [[3.6, 0.4], [0, 0.4], [TUBE.x, 0.35]]) { const p = this.v.set(x, 5.4, 0).applyMatrix4(this.craneBy!.root.matrixWorld); add(p.x, p.y, p.z, k); }
    if (this.bargeNow && this.craneBy) for (const [x, z] of [[-10, 3.2], [-13.5, 2.2]]) { const p = this.v.set(x, 5.6, z).applyMatrix4(this.craneBy.root.matrixWorld); add(p.x, p.y, p.z, 0.6); }
    if (this.padNow) add(this.pad.position.x, this.pad.position.y + 2.6, this.pad.position.z, 0.9);
  }
  private craneBy: Truck | null = null;
  // The pad, with whoever is on it, where it hangs from its ship; its ring, its beam and the hole over it.
  private showPad() {
    const N = this.padNow; if (!N) return;
    const T = N.of, F = T.shipMoved, W = T.root.matrixWorld, H = padHole(T.model), d = this.driver.root;
    T.root.updateMatrixWorld();
    const at = this.v.set(N.x, N.y, N.z), to = this.v2.copy(at); if (F) to.applyMatrix4(F); at.lerp(to, N.share).applyMatrix4(W);
    d.position.copy(at); this.pad.position.copy(at); this.pad.quaternion.setFromRotationMatrix(W); this.pad.visible = true;
    this.padRing.position.copy(at); this.padRing.quaternion.copy(this.pad.quaternion); this.padRing.visible = true;
    const pulse = 1 + 0.05 * Math.sin(this.time * 6); this.padRing.scale.set(pulse, 1, pulse);
    this.m4.copy(W); if (F) this.m4.multiply(F);
    this.padGap.position.set(H.x, H.y, 0).applyMatrix4(this.m4); this.padGap.quaternion.setFromRotationMatrix(this.m4); this.padGap.visible = true;
    if (N.beam < 0.01) return;
    const B = this.beam, M = B.material as THREE.MeshBasicMaterial, top = this.v2.copy(this.padGap.position), len = Math.max(0.05, top.distanceTo(at));
    B.visible = true; B.position.copy(at); B.quaternion.setFromUnitVectors(this.v3.set(0, 1, 0), top.sub(at).normalize()); B.scale.set(0.6 * N.beam, len, 0.6 * N.beam);
    M.map!.repeat.set(1, len / 0.9); M.map!.offset.y = -((len / 0.9 - this.time * 0.9) % 1); M.opacity = 0.45 * N.beam;   // (thin enough to see its rider, and their cap)
  }

  // At a barge drop (crewbarge.ts): the robots, their loads, the clerk and the driver on the pad are where its timeline has them.
  private bargeWork(c: Chore, u: number, truck: Truck, stop: Stop) {
    const f = c.fly!.barge!, now = f.t0 + u * c.len, N = this.bargeNow = bargeAt(f.plan, now), L = layoutOf(truck), h = f.plan.size[1], M = this.m4;
    truck.root.updateMatrixWorld();
    this.toolHeld = null; this.mate.attached = false; this.forkDoor = N.door; this.craneBy = truck;
    N.bots.forEach((b, i) => {
      const y = b.y + (b.load < 0 ? 0.04 * Math.sin(this.time * 7 + i * 2) : 0);
      this.setTF(this.botAt, truck, b.x, y + h, b.z, b.yaw, b.lean); this.botAt.updateMatrix();
      this.bots.setMatrixAt(i, M.copy(this.botAt.matrix));
      if (b.load < 0) return;
      const [u0, u1] = tripUnits(L, stop, b.load), load = this.loadFor(stop.cargo, Math.max(1, u1 - u0), u0);
      this.setTF(load.group, truck, b.x, y, b.z, b.yaw, b.lean); load.group.visible = true; load.animate?.(this.time);
      this.onTheMove(b.load, load.group, load.size);
      if (load !== this.load) this.crossing.push(load.group);
    });
    this.bots.count = N.bots.length; this.bots.visible = N.bots.length > 0; this.bots.instanceMatrix.needsUpdate = true;
    if (N.clerk) {
      const q = N.clerk; this.setTF(this.clerk, truck, q.x, q.y + 0.04 * Math.sin(this.time * 3.1), q.z, q.yaw); this.clerk.visible = true;
      // (Each copy, once signed, is drawn off the top and tucked in behind.)
      this.sheets.forEach((s, i) => { const k = THREE.MathUtils.smoothstep(N.sign - i, 0.78, 1); s.visible = k < 0.99; s.position.set(0.02 * (3 - i) / 3 - 0.3 * k, 0.62 * Math.sin(2.4 * k), 0); s.rotation.set(0, 1.5 * Math.min(1, 2 * k), 0.3 * k); });
    }
    const p = N.pad;
    if (!p || p.sink < 0.999) { this.seat(truck, seatedPose(this.pose, 0)); if (p) { this.seatDrop = 0.75 * p.sink; this.driver.root.visible = p.sink < 0.97; } return; }
    const hole = padHole(truck.model).y;
    this.padStand({ of: truck, x: p.x, y: p.y, z: p.z, share: p.x < padHole(truck.model).x + 0.01 ? THREE.MathUtils.clamp((p.y - PAD.low) / (hole - PAD.low), 0, 1) : 0, beam: p.beam, sink: 1 }, 0);
    // (Signing: the right hand writes on the form that the clerk holds out, and the left steadies it.)
    const w = N.clerk ? THREE.MathUtils.smoothstep(N.sign, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(N.sign, 2.9, 3)) : 0;
    if (w > 0) {
      const P = this.pose, s = N.sign % 1, on = s < 0.7 ? 1 : 0.4, W = truck.root.matrixWorld;
      P.headP += 0.25 * w;
      this.driver.apply(P); this.place(truck, p.x, this.drv[1], p.z, 0);
      this.driver.reach("R", this.v3.set(p.x + 0.44, this.drv[1] + 1.16 + 0.05 * Math.sin(this.time * 13) * on - 0.12 * (s - 0.35), 0.06 + 0.13 * Math.sin(this.time * 9) * on).applyMatrix4(W), w);
      this.driver.reach("L", this.v3.set(p.x + 0.42, this.drv[1] + 1.02, -0.24).applyMatrix4(W), w);
    }
  }
  private readonly botAt = new THREE.Object3D();

  // At an airlock: the driver stands inside the tail with a hand on the rollers' lever, throws it to send
  // each load across, and watches them go by. Several may be on their way at once.
  private lockWork(c: Chore, u: number, truck: Truck, stop: Stop) {
    const f = c.fly!, { x, y, z, h } = f.a, P = this.pose, d = this.driver, L = layoutOf(truck), M = truck.root.matrixWorld, cargo = CARGO_BY_ID.get(stop.cargo)!, ss = THREE.MathUtils.smoothstep;
    this.drv[0] = x; this.drv[1] = this.feetY = y; this.drv[2] = z; this.drv[3] = this.yaw = h; this.yawV = 0; this.toolHeld = STYLE[cargo.handling].tool ?? null;
    this.wL = 0; this.wR = 0; this.gripMate = null; this.onBack = this.wellOn = false; this.mate.attached = false;
    truck.root.updateMatrixWorld();
    // (The lever stands on their left as they face across the hold. It is pushed over as a load sets off. They look at the loads near them.)
    let over = 0, look = 0, near = 0.15;
    const t = (f.lock?.t0 ?? 0) + u * c.len;
    f.lock?.trips.forEach((q, i) => {
      over = Math.max(over, ss(t - q.start, -0.35, 0.1) * (1 - ss(t - q.start, 0.6, 1.1)));
      if (t < q.on || t > q.off) return;
      const [u0, u1] = tripUnits(L, stop, i), load = this.loadFor(stop.cargo, Math.max(1, u1 - u0), u0), g = load.group, p = lockLoad(q, t), r = cargo.handling === "roll" ? load.size[1] / 2 : 0;
      this.setTF(g, truck, p.x, p.y + r, p.z, 0, r ? -p.rolled / r : 0);
      if (r && g.children[0]) g.children[0].position.y = -r;
      load.animate?.(this.time); load.settle?.(1);
      g.visible = true; if (load !== this.load) this.crossing.push(g);
      const w = Math.exp(-(((p.x - x) / 1.6) ** 2)) * Math.min(1, 4 * (t - q.on), 4 * (q.off - t));
      near += w; look += w * THREE.MathUtils.clamp(Math.atan2(-(p.z - z), p.x - x) - h, -1.2, 1.2);
      this.onTheMove(i, g, load.size, r ? 0 : undefined);
    });
    idlePose(this.time, P);
    P.headY = look / near; P.twist = 0.3 * P.headY; P.lean = 0.2 * over; P.drop = 0.03 + 0.05 * over; P.headP -= 0.1 * over;
    d.apply(P); this.place(truck, x, y, z, h);
    for (const [side, lat] of [["L", 0.13], ["R", -0.13]] as const) d.stand(side, this.v3.set(x + lat, y, z).applyMatrix4(M), truck.heading + h);
    const a = LEVER_TIP * (over - 0.5), lx = L.bedRear + LOCK.lever, lz = -(L.hw - 0.14), top = this.v3.set(lx + 0.62 * Math.sin(a), y + 0.35 + 0.62 * Math.cos(a), lz).applyMatrix4(M);
    d.reach("L", top);
    this.lever.visible = true; this.setTF(this.lever, truck, lx, y, lz, 0); this.lever.children[1].rotation.z = -a;
  }
  // The collar from the bay to the ship's tail, `F` how the ship's hull has moved: its end at the ship goes with the hull.
  private showCollar(truck: Truck, F: THREE.Matrix4 | null) {
    const G = this.collar;
    if (!(G.visible = this.locked > 0.02)) return;
    const L = layoutOf(truck), root = lockRoot(L), y = L.floor, end = this.v.set(L.bedRear - 0.02, y, 0);
    if (F) end.applyMatrix4(F);
    truck.root.updateMatrixWorld();
    G.matrixAutoUpdate = false; G.matrixWorldNeedsUpdate = true;
    G.matrix.set((end.x - root) * this.locked, 0, 0, root, (end.y - y) * this.locked, 1, 0, y, end.z * this.locked, 0, 1, 0, 0, 0, 0, 1).premultiply(truck.root.matrixWorld);
  }

  // Chores on foot around the parked truck. The driver's place and facing come from the stop's
  // planned path (crewpath.ts) except where a chore sets them exactly (the roll-up door, the
  // ramp's end, a lift-gate ride); the body is posed for the chore, then whatever is in hand is
  // placed (on its wheels on the ground, or held) and the body stoops and the hands reach for it.
  private work(c: Chore, t: number, u: number, truck: Truck, dt: number, stop: Stop) {
    const d = this.driver, L = layoutOf(truck), P = this.pose;
    const path = this.crewPath(truck, stop), ps = samplePath(path, path.starts[this.plan.indexOf(c)] + t, this.ps);
    let x = ps.x, z = ps.z, y = 0, yaw = ps.yaw, crawling = false;
    this.walkPhase = ps.steps / STRIDE;
    this.walkBob = this.headDrop = this.stepDrop = 0;
    idlePose(this.time, P);
    const doorChore = c.kind === "doorOpen" || c.kind === "doorClose";
    this.wellOn = false;
    if (c.kind === "walk" || c.kind === "gateRide") {
      const a = c.a!, b = c.b!;
      // (A walk in a run with the hand truck (crewpath.ts wheelWalk) is placed by the run, not by
      // how far through the walk it is: at the ground under the driver, the ramp or the bed's floor.)
      const run = !Number.isNaN(ps.lead ?? NaN) && !this.docked;
      y = c.tube ? this.discY(L) : c.kind === "gateRide" ? this.gateY(L, c.dir === "up" ? 1 - u : u) : c.linear && !run ? a[1] + (b[1] - a[1]) * u : this.ground(L, x, z, DRIVER_INSET);
      if (c.tube) P.drop += this.walkBob = rideKnees(c, u);
      if (c.over && c.well) {
        // A walk into an open one and out (a hot tub) is placed along the walk by wellClimb, not
        // the path, and over its walls the driver's hips, hands and feet go where wellMove has
        // them.
        const w = wellClimb(c, u), a = c.a!, b = c.b!, n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        const tx = (b[0] - a[0]) / n, tz = (b[2] - a[2]) / n, way = Math.atan2(-tz, tx);
        if (!w.climb) {
          x = a[0] + tx * w.s; z = a[2] + tz * w.s; y += w.y;
          if (w.walking) { walkPose(w.s / STRIDE, P); this.walkBob = P.drop; }
          crawling = true;
        } else {
          const k = w.climb, M = wellMove(c.well, c.over, k.enter, k.aside, k.out), q = this.wellQ;
          // (at puts a point in the wall's frame into the truck's: along the walk from the wall's
          // middle, along the wall the way the driver faces turned to their right, and up from the
          // bed's floor.)
          const at = (v: number[], o: THREE.Vector3) => o.set(a[0] + tx * (k.m + v[0]) + Math.sin(way) * v[1], a[1] + v[2], a[2] + tz * (k.m + v[0]) + Math.cos(way) * v[1]);
          at(keyed(M.hip, k.t, q), this.v5);
          x = this.v5.x; z = this.v5.z; y = this.v5.y - HIP_Y;
          yaw = way - keyed(M.rot, k.t, q)[0];
          Object.assign(P, restPose());
          keyed(M.body, k.t, q); P.bend = q[0]; P.lean = q[1]; P.headP = q[2]; P.headY = q[3];
          at(keyed(M.footL, k.t, q), this.wellFeet[0]); at(keyed(M.footR, k.t, q), this.wellFeet[1]);
          at(keyed(M.handL, k.t, q), this.wellHands[0]); this.wellGrip[0] = q[3];
          at(keyed(M.handR, k.t, q), this.wellHands[1]); this.wellGrip[1] = q[3];
          this.wellOn = true;
        }
      } else if (c.over) {
        // Over a load on hands and knees: up onto it, across its top, down off its far side.
        const k = ease(Math.min(1, u / CLIMB_UP, (1 - u) / CLIMB_UP));
        y += c.over * k;
        walkPose(this.walkPhase, P);
        if (k > 0.02) crawlPose(P, this.walkPhase, k);
        crawling = true;
      }
    } else if (c.kind === "rampOut" || c.kind === "rampIn") {
      // Holding the ramp's end, a step behind it: walking back as it slides out, crouching as it
      // is set down (rampIn: lifting it and walking it back in).
      y = 0;
    } else if (c.kind === "doorOpen" || c.kind === "doorClose") {
      // At the door: the hands hold its bottom edge, or its strap while that is out of reach; the
      // door's opening follows the hands, and the arms are solved to reach it.
      // (The path has the step up to the middle of the door first, and back at the end.)
      y = this.spotFor(c)[1];
      const g = truck.doorGeom();
      if (g) {
        this.doorNow = (truck.houseDoor && truck.houseDoor.shut === null ? leavesMotion : doorMotion)(c.kind, u * c.len, c.len, x, y, g, idlePose(this.time, P));
      } else { idlePose(this.time, P); this.doorNow = doorControl(c.kind, u); }
    } else {
      // Stationary: where the path has the driver (the spot of the chore, or a step from it).
      y = this.ground(L, x, z, DRIVER_INSET);
      if (c.wave) wavePose(t, P);
      if (c.forklift && !c.handoff) this.signalFork(t, c.len, x, z, yaw, truck, P);
      // (Pumping the jack's handle: down and up, a bob in the knees with each stroke.)
      if (c.kind === "jackUp") P.drop += 0.06 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 1.6)) * (1 - THREE.MathUtils.smoothstep(u, 0.85, 1));
    }
    // On foot, the feet where the driver's steps have them (crewsteps.ts), the body going up and
    // down with the ground under the two of them, and the arms swinging with the steps.
    const afoot = !crawling && !this.wellOn;
    if (afoot) {
      const T = path.starts[this.plan.indexOf(c)] + t, under = (q: { x: number; z: number }) => this.footing(L, c, q.x, q.z, y);
      const mid = L.bedRear + (SILL_STEP[0] + SILL_STEP[1]) / 2, sill = L.loader === "ramp" && !this.docked && !this.tail && Math.abs(z) < RAMP_HW ? 1 - THREE.MathUtils.smoothstep(Math.abs(x - mid), 0.45, 0.95) : 0;
      const w = this.footwork(path as SteppedPath, T, x, y, z, yaw, P, this.feet, this.footY, under, !doorChore, doorChore || c.kind === "gateRide", sill);
      y = w.y; this.walkBob = w.bob;
      this.headDrop = this.stepDrop = Math.max(0, 0.06 * w.swing - this.walkBob);
      if (!c.tube) P.drop = Math.max(P.drop, this.walkBob);
    }
    d.apply(P);
    this.place(truck, x, y, z, yaw);
    this.yaw = yaw; this.yawV = 0;
    this.drv[0] = x; this.drv[1] = y; this.drv[2] = z; this.drv[3] = yaw;
    // In through a facility's doorway (a flip fetch: not just a lean into it), from when the front
    // of the body, 0.3 m ahead, is at its wall (the dock's behind its platform, or a kerb door's,
    // KerbDoor.kerb in from the kerb's edge): the buildings stay solid.
    if (c.kind === "fetch" && c.flip) {
      const k = this.kerb;
      const out = this.docked ? x - (L.rear - DOCK_DEPTH) : k ? (x - k.x) * k.nx + (z - k.z) * k.nz + k.out : Infinity;
      this.indoors = out < 0.3;
    }
    this.feetY = y;
    this.mate.attached = false; this.wL = this.wR = 0; this.gripMate = null; this.pushLean = 0; this.hunch = 0; this.onBack = false;
    if (CARGO_BY_ID.get(stop.cargo)?.handling === "teamLift") {
      this.teamMate(c, t, truck);
      // (Waiting for the worker, or waving them off, the driver's head follows them.)
      if (c.kind === "wait") P.headY = mateTurn(wrapYaw(Math.atan2(z - this.mate.z, this.mate.x - x) - yaw));
    }
    if (c.kind === "walk" && c.round) {
      // Walking round what's held: it turns about itself where it is, whoever is how near (placed
      // as from a driver that far off it, facing it). A crate that stays put: as it was from the
      // end the driver left, then from the end they come to, and let go of on the way round.
      const r = roundAt(L, c, u), sx = this.drv[0], sz = this.drv[2], sy = this.drv[3];
      const fy = c.roundStill ? Math.atan2(-(r.cz - c.a![2]), r.cx - c.a![0]) + (u > 0.5 ? Math.PI : 0) : yaw;
      // (Blended in over the first second or so from where the driver really holds it as they set
      // off, and back out as they come round, so it is where they hold it either side of the walk
      // round: brought round to where it is turned, not jumping there.)
      const w = THREE.MathUtils.smoothstep(Math.min(1, ROUND_BLEND * Math.sin(Math.PI * u)), 0, 1);
      const vx = r.cx - Math.cos(fy) * r.r, vz = r.cz + Math.sin(fy) * r.r;
      if (c.tool === "handTruck" && !c.roundStill) {
        // (A hand truck stays on its wheels, there, the driver walking round them holding it,
        // nearer and more upright where there is no room to go wider: turned, never slid.)
        const d = Math.hypot(r.cx - sx, r.cz - sz);
        this.htLead = Math.max(0.6, d);
        if (d > 0.05) this.drv[3] = Math.atan2(-(r.cz - sz), r.cx - sx);
      } else { this.drv[0] = sx + (vx - sx) * w; this.drv[2] = sz + (vz - sz) * w; this.drv[3] = sy + Math.atan2(Math.sin(fy - sy), Math.cos(fy - sy)) * w; }
      this.props(c, t, u, truck, stop);
      this.drv[0] = sx; this.drv[2] = sz; this.drv[3] = sy; this.htLead = HT_LEAD;
      if (c.roundStill) { const k = THREE.MathUtils.clamp(Math.abs(Math.cos(Math.PI * u)) * 2 - 1, 0, 1); this.wL *= k; this.wR *= k; }
    } else {
      // (A hand truck walked with as planned, nearer and more upright turning it in a tight spot.)
      if (ps.near) this.htLead = ps.near;
      this.props(c, t, u, truck, stop);
      // (Turning round in a ship's hold, whose sides are thin: back from them by as much as the driver
      // or what they hold would go through.)
      const by = CARGO_BY_ID.get(stop.cargo)?.handling;
      if (this.tail && c.kind === "walk" && y > L.floor - 0.01 && (by === "carry" || by === "handTruck")) {
        const over = this.holdOver(truck, L, z), ahead = Math.max(0, x + BODY_R - L.bedFront);
        if (over || ahead) { for (const f of this.feet) { f.x -= ahead; f.z -= over; } this.drv[0] = x -= ahead; this.drv[2] = z -= over; this.place(truck, x, y, z, yaw); this.props(c, t, u, truck, stop); }
      }
      this.htLead = HT_LEAD;
    }
    if (c.kind === "rampOut" || c.kind === "rampIn") this.rampGrips(L, truck, c.kind, u);
    if (c.kind === "gateOut" || c.kind === "gateIn") {
      // The hand on the truck's side on the lift gate's controls.
      const side = Math.sign(z), [g, w] = side < 0 ? [this.gripL, "wL" as const] : [this.gripR, "wR" as const];
      truck.root.updateMatrixWorld();
      g.set(L.bedRear + 0.01, GATE_CTL_Y, side * (L.hw + GATE_CTL_OUT + GLOVE)).applyMatrix4(truck.root.matrixWorld);
      this[w] = THREE.MathUtils.smoothstep(Math.min(t, c.len - t), 0, GATE_HAND);
    }
    if (c.kind === "leafOpen" || c.kind === "leafClose") {
      // Hands on the swing door's handles, then on its face either side of where it's held.
      const q = leafAt(L, c.leaf ?? 1, c.kind === "leafOpen", u);
      truck.root.updateMatrixWorld();
      // (The hand nearer the hinge on the hinge's side of the body: hands[1] is the nearer.)
      const [a, b] = q.hands, hingeRight = (a[0] - b[0]) * -Math.sin(yaw) + (a[2] - b[2]) * -Math.cos(yaw) > 0;
      this.gripL.set(...(hingeRight ? a : b)).applyMatrix4(truck.root.matrixWorld);
      this.gripR.set(...(hingeRight ? b : a)).applyMatrix4(truck.root.matrixWorld);
      this.wL = this.wR = q.grip;
    }
    // The body for what the hands hold: stooping to it, leaning into a push.
    const w = Math.max(this.wL, this.wR);
    if (w > 0.001 && !doorChore) {
      truck.root.updateMatrixWorld();
      const inv = this.m4.copy(truck.root.matrixWorld).invert();
      let h = 0, ahead = 0, n = 0;
      for (const [g, wg] of [[this.gripL, this.wL], [this.gripR, this.wR]] as const) {
        if (wg <= 0) continue;
        const q = this.v4.copy(g).applyMatrix4(inv);
        h += (q.y - y) * wg; ahead += ((q.x - x) * Math.cos(yaw) - (q.z - z) * Math.sin(yaw)) * wg; n += wg;
      }
      h /= n; ahead /= n;
      const S = stoopFor({ ...P }, h, ahead, { lean: this.pushLean });
      // (Walking, they bend further at the waist to a low load in place of walking on deeply
      // bent knees, and hardly bend them at all for one that the hands reach standing up.)
      // (Eased out of the crouch they took it up in, and into the one they set it down in, over half a second.)
      const onFoot = (q?: Chore) => q?.kind === "walk" || q?.kind === "fetch", k0 = this.plan.indexOf(c), still = (q: Chore | undefined, s: number) => onFoot(q) ? 1 : THREE.MathUtils.smoothstep(s, 0, 0.5);
      if (onFoot(c) && !c.helper) { const low = Math.max(0, S.drop - WALK_LOW * THREE.MathUtils.clamp((0.95 - h) / 0.3, 0.25, 1)) * still(this.plan[k0 - 1], u * c.len) * still(this.plan[k0 + 1], (1 - u) * c.len); S.drop -= low; S.bend = Math.max(-1.05, S.bend - 1.6 * low); S.headP += 0.5 * low; }
      // (Held loads keep a third of the chest's turn, but all it goes round with the hips, and some of its lean.)
      const round = chestRound(P.hipY), tw = 0.65 * w * (P.twist - round); P.headY += tw; P.twist -= tw; P.bend += (S.bend - 0.4 * P.bend) * w; P.drop += (S.drop + this.walkBob - P.drop) * w; P.headP += (S.headP - P.headP) * w;
      // (Hunched behind a tall load: knees bent, shoulders rounded, head down.)
      const k = this.hunch * w;
      P.drop = Math.max(P.drop, HUNCH_DROP * k); P.bend -= HUNCH_BEND * k; P.headP += HUNCH_HEAD * k;
      // (A sack on the back: stooped forward under it, as carryLoad lays it there.)
      if (this.onBack) { P.bend = BACK_BEND; P.drop = 0; P.headP = 0.2; }
    }
    d.apply(P);
    // The head never in what's held: leaning in less, and the head held level and then tipped a
    // little back (headP positive), until it's clear. The test puts the head where the walk takes it
    // lowest over what's held (headInLoad), so it gives the same answer all through a step and the
    // head holds steady instead of ducking at each footfall.
    if (w > 0.001 && this.load?.group.visible && !this.onBack) {
      for (let i = 0; i < 8 && this.headInLoad(this.load); i++) { P.bend *= 0.7; P.headP = -P.bend + 0.02 * (i + 1); P.twist *= 0.7; d.apply(P); }
    }
    if (this.wellOn) {
      // (Over a hot tub's wall, the feet and hands go where wellMove puts them.)
      for (const [i, side] of [[0, "L"], [1, "R"]] as const) {
        d.step(side, this.v3.copy(this.wellFeet[i]).applyMatrix4(truck.root.matrixWorld), P, 1, true);
        if (this.wellGrip[i] > 0.001) d.reach(side, this.v3.copy(this.wellHands[i]).applyMatrix4(truck.root.matrixWorld), Math.min(1, this.wellGrip[i]));
      }
    } else if (afoot) {
      this.plant(d, truck, this.feet, this.footY, yaw + P.hipY);
    }
    if (this.wL > 0.001) d.reach("L", this.gripL, this.wL);
    if (this.wR > 0.001) d.reach("R", this.gripR, this.wR);
    const gm = this.gripMate as { L: THREE.Vector3; R: THREE.Vector3 } | null;   // (set by props)
    if (gm && this.helper.root.visible) this.mateHands(truck, gm, Math.max(this.wL, this.wR));   // (taking hold and letting go as the driver does)
    // (Inside a doorway, turning round: out of sight, the driver and all they have with them.)
    if (c.kind === "fetch" && c.flip && u > FLIP_HIDE && u < 1 - FLIP_HIDE) {
      d.root.visible = false; this.tools.handTruck.visible = this.tools.palletJack.visible = false;
      if (this.load) this.load.group.visible = false;
    }
  }
  // How far the driver at `z`, or what they hold, is through the side of the truck's bed (m, less than 0 on the left).
  private holdOver(truck: Truck, L: TruckLayout, z: number): number {
    const room = L.hw - 0.02;
    let hi = z + BODY_R + 0.06, lo = z - BODY_R - 0.06;
    if (this.load?.group.visible) {
      this.headInLoad(this.load, true);
      const box = this.loadBox.get(this.load)!, g = this.load.group;
      truck.root.updateMatrixWorld(); g.updateMatrixWorld();
      const m = this.m4.copy(truck.root.matrixWorld).invert().multiply(g.matrixWorld);
      for (let i = 0; i < 8; i++) {
        this.v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m);
        if (this.v.x > L.bedRear) { hi = Math.max(hi, this.v.z + 0.02); lo = Math.min(lo, this.v.z - 0.02); }
      }
    }
    return Math.max(0, hi - room) + Math.min(0, lo + room);
  }
  // Whether the driver's head (points round it) is within the load's box, 2 cm in, with the head
  // as near the load as the walk's bob takes it (headDrop). The box of a load whose parts move is
  // measured afresh each time, except one in the arms or a team's hands: once, at rest (putLoad).
  private loadBox = new WeakMap<object, THREE.Box3>();
  private headInLoad(load: CarriedLoad, rest = false) {
    let box = this.loadBox.get(load);
    if (!box) {
      box = new THREE.Box3();
      const g = load.group, m = new THREE.Matrix4();
      g.traverse((o: any) => {
        if (!o.geometry || o === g) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        m.identity(); for (let q: THREE.Object3D | null = o; q && q !== g; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); }
        box!.union(o.geometry.boundingBox.clone().applyMatrix4(m));
      });
      box.expandByScalar(-0.02);
      if (!load.animate || rest) this.loadBox.set(load, box);
    }
    if (rest) return false;
    load.group.updateMatrixWorld(true);
    const inv = this.m4.copy(load.group.matrixWorld).invert(), head = this.driver.headNode;
    head.updateWorldMatrix(true, true);   // (the body under it too, as posed now)
    for (const [hx, hy] of HEAD_POINTS) {
      this.v.set(hx, hy, 0).applyMatrix4(head.matrixWorld).y -= this.headDrop;
      if (box.containsPoint(this.v.applyMatrix4(inv))) return true;
    }
    return false;
  }
  // The ground under a foot at (x, z), the driver at height `y0`: a stair's or a slope's (a walk from
  // one height to another: this one, or the one before or after it once the foot is on that) by how
  // far along it the foot is; and where the ground is out of a step's reach, past an edge, the
  // driver's own height.
  private footing(L: TruckLayout, c: Chore, x: number, z: number, y0: number): number {
    const i = this.plan.indexOf(c);
    for (const w of [c, this.plan[i + 1], this.plan[i - 1]]) {
      const a = w?.a, b = w?.b;
      if (!w?.linear || !a || !b || Math.abs(b[1] - a[1]) <= 0.02) continue;
      const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1, k = ((x - a[0]) * dx + (z - a[2]) * dz) / (n * n);
      if (w === c || (k > 0 && k < 1 && Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / n < STAIR_HW)) return a[1] + (b[1] - a[1]) * THREE.MathUtils.clamp(k, 0, 1);
    }
    const g = this.ground(L, x, z, DRIVER_INSET, true);
    return Math.abs(g - y0) < FOOT_STEP ? g : y0;
  }
  // The ground a hand truck's wheels stand on at (x, z): rolling up over an edge or down off one
  // they meet it a little before they are over it, and past the bed's end or walls (taken up from
  // against them) there is none but the driver's.
  private wheelGround(L: TruckLayout, x: number, z: number): number {
    const c = Math.cos(this.drv[3]), s = Math.sin(this.drv[3]);
    let y = -Infinity;
    for (let d = -WHEEL_REACH; d <= WHEEL_REACH + 1e-6; d += WHEEL_REACH / 8) {
      const g = this.rollGround(L, x + c * d, z - s * d);
      if (g - this.drv[1] < WHEEL_STEP) y = Math.max(y, (g < this.drv[1] - WHEEL_STEP ? this.drv[1] : g) - Math.abs(d) / 2);
    }
    return y === -Infinity ? this.drv[1] : y;
  }
  // The ground a hand truck or a pallet jack rolls on: off the bed's end it comes down evenly onto
  // the walk ramp, whose top is a step below the bed, over SILL_RUN.
  private rollGround(L: TruckLayout, x: number, z: number): number {
    const edge = L.bedRear - 0.02, k = (edge - x) / SILL_RUN;
    const on = L.loader === "ramp" && !this.docked && !this.tail && this.ctl.ramp > 0.999 && k > 0 && k < 1 && Math.abs(z) < RAMP_HW;
    return on ? L.floor + (rampY(L, edge - SILL_RUN)! - L.floor) * k : this.ground(L, x, z);
  }
  // The lowest point of a wheel of radius `r` with its middle over (x, z), rolling the way the driver
  // faces: it rests on whatever its rim touches first, so it rolls over an edge, a step or a kerb.
  private rimGround(L: TruckLayout, x: number, z: number, r: number): number {
    const c = Math.cos(this.drv[3]), s = Math.sin(this.drv[3]), under = this.ground(L, x, z);
    let y = under;
    for (let k = -12; k <= 12; k++) {
      const d = k / 12 * r, g = this.ground(L, x + c * d, z - s * d);
      if (g - under < WHEEL_STEP) y = Math.max(y, g + Math.sqrt(r * r - d * d) - r);
    }
    return y;
  }
  // Someone at (x, y, z) in a truck's frame, facing `yaw`, on the footsteps planned along their way
  // (W) at time T: `feet`, the ground under each (`footY`, from `under`) and its slope are filled in,
  // and the hips' turn and sway and, with `arms`, the trunk, head and arms put in the pose. Returns how
  // high the body is (or `y`: `level`), how far the hips are lowered for the legs to reach both feet
  // (bob), and how far the arms swing.
  private footwork(W: SteppedPath, T: number, x: number, y: number, z: number, yaw: number, P: BodyPose, feet: [BootAt, BootAt], footY: number[], under: (q: { x: number; z: number }) => number, arms: boolean, level: boolean, sill = 0) {
    const w = feetAt(W.feet, T, feet), on = (a: Float32Array) => trackAt(a, W.rate, T);
    if (arms) walkBody({ ...w, pitch: on(W.feet.pitch), bank: on(W.feet.bank), look: on(W.feet.look) }, P);
    const aside = on(W.feet.hips), chest = chestRound(aside);
    P.hipY = aside + w.roll; P.sway = w.sway;
    // (The hips turned far, the chest goes some of the way with them and the head comes back.)
    if (arms) { P.twist += chest; P.headY -= 0.6 * chest; }
    // (The ground's slope along each boot; a kerb's edge or a sill under one is none.)
    const tilt = (q: Plant) => { const c = Math.cos(q.yaw) * 0.12, s = Math.sin(q.yaw) * 0.12, d = under({ x: q.x + c, z: q.z - s }) - under({ x: q.x - c, z: q.z + s }); return Math.abs(d) < 0.1 ? Math.atan2(d, 0.24) : 0; };
    for (const [i, f] of feet.entries()) {
      footY[i] = THREE.MathUtils.lerp(under(f.from), under(f.to), f.k);
      f.slope = f.from === f.to ? tilt(f.to) : THREE.MathUtils.lerp(tilt(f.from), tilt(f.to), f.k);
    }
    // (The hips are lowered from a little before a leg needs it to a little after, evenly: the most
    // needed over HIP_EASE samples either side, averaged over as many.)
    const lows = this.lows, mid = 2 * SILL_EASE, tall = level ? null : this.talls;
    const eased = (a: Float64Array, r: number) => { let sum = 0; for (let k = mid - r; k <= mid + r; k++) { let most = -Infinity; for (let j = k - r; j <= k + r; j++) most = Math.max(most, a[j]); sum += most / (2 * r + 1); } return sum; };
    const far = sill > 0 ? mid : 2 * HIP_EASE;
    for (let k = mid - far; k <= mid + far; k++) { lows[k] = this.lowAt(W, T + (k - mid) / W.rate, feet, under, level ? y : null); if (tall) tall[k] = lows[k] - this.lowY; }
    let bob = eased(lows, HIP_EASE);
    if (!level) y = this.bodyY(feet, w.u, under);
    // (Stepping down off the bed or up onto it, they sink into the step and rise out of it over longer.)
    if (tall && sill > 0) bob += (Math.max(bob, y + eased(tall, SILL_EASE)) - bob) * sill;
    return { y, bob: Math.min(0.3, Math.max(bob, CREW_GAIT.whimsy ? walkDrop(w.phase, w.swing) : 0)), swing: w.swing };
  }
  // The body's height over those feet, `u` of the way through a step: evenly from over one plant to over the next.
  private bodyY(feet: [BootAt, BootAt], u: number, under: (q: Plant) => number) {
    const f = feet[0].from !== feet[0].to ? 0 : 1, o = under(feet[1 - f].to);
    return o + (u < 0.5 ? (0.5 - u) * (under(feet[f].from) - o) : (u - 0.5) * (under(feet[f].to) - o));
  }
  // How far the legs need the hips lowered at time T of the way: for the step (hipDip), and for each foot
  // to be reached where it is, less and less while it is in the air. One behind can come up on its toe.
  private lowAt(W: SteppedPath, T: number, feet: [BootAt, BootAt], under: (q: Plant) => number, at: number | null) {
    const F = this.lowFeet, w = feetAt(W.feet, T, F), i = THREE.MathUtils.clamp(T * W.rate, 0, W.x.length - 1.001), a = Math.floor(i), k = i - a;
    const x = W.x[a] + (W.x[a + 1] - W.x[a]) * k, z = W.z[a] + (W.z[a + 1] - W.z[a]) * k, h = W.yaw[a] + wrapYaw(W.yaw[a + 1] - W.yaw[a]) * k + trackAt(W.feet.hips, W.rate, T);
    if (Math.hypot(W.x[a + 1] - W.x[a], W.z[a + 1] - W.z[a]) > 0.35) return 0;   // (a jump)
    const y = this.lowY = at ?? this.bodyY(F, w.u, under), m = F[0].from !== F[0].to ? 0 : 1, o = under(F[1 - m].to);
    let low = hipDip(w.step, w.u, o - under(F[m].from), under(F[m].to) - o);
    for (const j of [0, 1] as const) {
      const f = F[j], dx = f.x - x, dz = f.z - z, behind = dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw) < 0;
      const need = reachLow(dx, dz, h, { yaw: f.yaw, pitch: behind ? Math.min(f.pitch, -0.35) : f.pitch }, feet[j].slope, j, THREE.MathUtils.lerp(under(f.from), under(f.to), f.k) + f.lift - y) - (behind ? 0.03 : 0);
      low = Math.max(low, f.held * need);
    }
    return low;
  }
  // (lows, talls: how far the hips are lowered at samples round now, and that less the body's height then, lowY.)
  private lows = new Float64Array(4 * SILL_EASE + 1); private talls = new Float64Array(4 * SILL_EASE + 1); private lowY = 0; private lowFeet: [BootAt, BootAt] = [bootAt(), bootAt()];
  // The legs to those feet, the hips facing `hips` (after the pose is applied).
  private plant(ch: Character, truck: Truck, feet: [BootAt, BootAt], footY: number[], hips: number) {
    for (const [i, f] of feet.entries()) this.standOn(ch, truck, f, i as 0 | 1, footY[i], hips);
  }
  // One leg to its foot, over ground at `y`. The foot stays pointing as it was put down
  // unless the hips, facing `hips`, have turned further from it than a leg does; then it turns on its ball.
  private standOn(ch: Character, truck: Truck, f: BootAt, foot: 0 | 1, y: number, hips: number) {
    const s = foot ? -1 : 1, yaw = hips + s * THREE.MathUtils.clamp(s * wrapYaw(f.yaw - hips), -LEG_IN, LEG_OUT), o = 0.1;
    this.v3.set(f.x + o * (Math.cos(f.yaw) - Math.cos(yaw)), y + f.lift, f.z - o * (Math.sin(f.yaw) - Math.sin(yaw)));
    ch.stand(foot ? "R" : "L", this.v3.applyMatrix4(truck.root.matrixWorld), truck.heading + yaw, f.pitch, f.slope);
  }
  // The driver's feet this frame (work), and how high the ground under each is, a foot's lift aside.
  private feet: [BootAt, BootAt] = [bootAt(), bootAt()]; private footY = [0, 0];
  // These say whether work has the driver over a hot tub's wall this frame (wellMove), where the
  // feet and hands go then (the truck's frame), and how far each hand holds.
  private wellOn = false; private wellQ: number[] = [];
  private wellFeet = [new THREE.Vector3(), new THREE.Vector3()]; private wellHands = [new THREE.Vector3(), new THREE.Vector3()]; private wellGrip = [0, 0];
  private pushLean = 0;   // props: lean into a push this frame (added to the stoop)
  private htLead = HT_LEAD;   // props: the hand truck's wheels this far ahead of the driver this frame
  private hunch = 0;      // props: how far hunched down behind a tall load this frame (0..1)
  private walkBob = 0;    // work: how far the walk lowers the hips this frame, beyond standing
  private stepDrop = 0;   // work: how much lower the step will take the body than it is now
  private headDrop = 0;   // work: how much nearer the step will take the head to what's held (headInLoad)
  private onBack = false; // props: a sack carried on the back this frame (carryLoad), stooped under it

  // The stop's planned path, worked out once per plan (crewpath.ts).
  private crewPath(truck: Truck, stop: Stop): CrewPath {
    const key = `${truck.model}|${stop.cargo}|${stop.kind}`;
    if (this.path && this.pathPlan === this.plan && this.pathKey === key) return this.path;
    const L = layoutOf(truck), cargo = CARGO_BY_ID.get(stop.cargo)!, plan = this.plan;
    const size = CARGO_MODELS[stop.cargo]?.size ?? [0.5, 0.5, 0.5], tool = STYLE[cargo.handling].tool ?? null;
    const ship = plan[0].kind === "tailOpen", exit = ship ? [...plan[0].a!, Math.PI] : cabGround(truck.model, false, walksAway(plan));
    // (A pallet jack pushed straight on into a doorway, or out of it: walked in, or on out, without
    // stopping at the threshold (flipDepth; crewpath.ts plays the jack's moves either side so).)
    const flowing = new Map<Chore, [boolean, boolean, number?, number?]>();
    plan.forEach((c, i) => { if (c.kind === "fetch" && c.flip && c.tool === "palletJack") flowing.set(c, [jackIntoDoor(plan[i - 1]), jackIntoDoor(plan[i + 1])]); });
    // (A hand truck wheeled on into a doorway, or on out of it, at the pace of the run of walks it
    // comes from or goes on into (crewpath.ts flipHandTruck, wheelAt: even, eased only at its far
    // end): flipDepth's slope there, so it neither slows nor surges at the threshold.)
    const wheeled = (q?: Chore) => !!q && q.kind === "walk" && q.tool === "handTruck" && !q.round && !q.noTurn && !q.backward && !q.jack;
    const runPace = (i: number, step: number) => {
      let d = 0, t = 0;
      for (let k = i; wheeled(plan[k]) && plan[k].forward === plan[i].forward; k += step) { d += Math.hypot(plan[k].b![0] - plan[k].a![0], plan[k].b![2] - plan[k].a![2]); t += plan[k].len; }
      return t > 0 ? d / (t * (1 - Math.min(1 / 3, EASE_T / t) / 2)) : 0;
    };
    const slope = (c: Chore, v: number) => THREE.MathUtils.clamp(v * FLIP_IN * c.len / Math.max(0.1, flipWay(c.flip ?? 1, c.stairs).whole), 0, 3);
    plan.forEach((c, i) => { if (flipHandTruck(c)) { const fi = wheeled(plan[i - 1]), fo = wheeled(plan[i + 1]); flowing.set(c, [fi, fo, fi ? slope(c, runPace(i - 1, -1)) : undefined, fo ? slope(c, runPace(i + 1, 1)) : undefined]); } });
    // (Anyone walking up to a doorway nearly square to it, a team lift backed straight on in too, or
    // out of it on a walk that goes on nearly straight out: in, or out, at the walk's pace, not
    // stopping on the threshold.)
    const afoot = (q?: Chore) => !!q && q.kind === "walk" && !!q.a && !!q.b && !q.tool && !q.mate && !q.round && !q.jack && Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]) > 0.5;
    const square = (q: Chore, f: number, sg: number) => { const dx = q.b![0] - q.a![0], dz = q.b![2] - q.a![2], l = Math.hypot(dx, dz); return sg * (dx * Math.cos(f) - dz * Math.sin(f)) / l > SQUARE_ON; };
    const pace = (q: Chore) => Math.hypot(q.b![0] - q.a![0], q.b![2] - q.a![2]) / q.len;
    plan.forEach((c, i) => {
      if (c.kind !== "fetch" || !c.flip || flowing.has(c)) return;
      const p = plan[i - 1], n = plan[i + 1], f = c.face ?? 0, fi = afoot(p) && square(p!, f, 1), fo = afoot(n) && square(n!, f, -1);
      if (fi || fo) flowing.set(c, [fi, fo, fi ? slope(c, pace(p!)) : undefined, fo ? slope(c, pace(n!)) : undefined]);
    });
    // (A load left on its pallet jack (a hot tub), drawn straight back out of a doorway on a walk the
    // jack's moves weren't planned for: on out at the walk's pace too.)
    plan.forEach((c, i) => {
      const fl = flowing.get(c), n = plan[i + 1];
      if (c.kind !== "fetch" || !c.flip || c.tool !== "palletJack" || fl?.[1] || n?.kind !== "walk" || n.jack || n.tool !== "palletJack" || !n.a || !n.b || !square(n, c.face ?? 0, -1)) return;
      flowing.set(c, [fl?.[0] ?? false, true, fl?.[2], slope(c, pace(n))]);
    });
    // (A corner between two walks with nothing wheeled and no one else on the load: taken on a curve
    // from up to ROUND_OFF before it to as far after, which slows them the more the sharper it is.)
    const free = (q?: Chore) => afoot(q) && !q!.helper && !q!.backward && !q!.noTurn && !q!.faceYaw && !q!.over;
    const rounded = (i: number, u: number): { x: number; z: number } | null => {
      const at = (q: Chore, d: number) => { const l = Math.hypot(q.b![0] - q.a![0], q.b![2] - q.a![2]); return [q.a![0] + (q.b![0] - q.a![0]) * d / l, q.a![2] + (q.b![2] - q.a![2]) * d / l]; };
      const long = (q: Chore) => Math.hypot(q.b![0] - q.a![0], q.b![2] - q.a![2]);
      if (!free(plan[i])) return null;
      const l = long(plan[i]), j = u * l > l / 2 ? i : i - 1, p = plan[j], n = plan[j + 1];   // (the corner at this walk's nearer end, between p and n)
      if (!free(p) || !free(n) || p.turnTo || n.turnFor) return null;
      const T = Math.min(ROUND_OFF, long(p) / 2, long(n) / 2), d = j === i ? u * l - l : u * l;
      if (Math.abs(d) >= T) return null;
      const k = (d + T) / (2 * T), [ax, az] = at(p, long(p) - T), [bx, bz] = at(n, T), c = n.a!;
      return { x: (1 - k) ** 2 * ax + 2 * k * (1 - k) * c[0] + k * k * bx, z: (1 - k) ** 2 * az + 2 * k * (1 - k) * c[2] + k * k * bz };
    };
    const nominal = (c: Chore, u: number): Nominal => {
      if (c.fly?.on === "odd") { const q = u < 0.5 ? c.fly.a : c.fly.b; return { x: q.x, z: q.z, yaw: q.h, exact: true, snap: true, fixed: true }; }   // (its own way is its plan's: crewodd.ts)
      if (c.fly?.on === "lock" || c.fly?.on === "crane") return { x: c.fly.a.x, z: c.fly.a.z, yaw: c.fly.a.h, exact: true };
      if (c.fly) { const q = flyAt(c.fly, u, c.len); return { x: q.x - Math.cos(q.h) * HJ_STAND, z: q.z + Math.sin(q.h) * HJ_STAND, yaw: q.h, exact: true }; }
      if (c.kind === "walk" && c.round) { const r = roundAt(L, c, u); return { x: r.x, z: r.z, yaw: r.yaw, exact: false }; }
      if (c.kind === "walk" || c.kind === "gateRide") {
        // (Up to a walk from a stand and down to one, not at full pace from the first moment.)
        const a = c.a!, b = c.b!, i = plan.indexOf(c), on = (q?: Chore) => !q || q.kind === "walk" && !q.round || flowing.has(q), k = Math.min(c.tool ? 0.2 : 0.25, EASE_T / c.len);
        // (Setting off a long way round from how they stood, they turn first: slower to pick up.)
        const p = plan[i - 1], round = c.kind === "walk" && !c.tool && !c.backward && !c.faceYaw && p && !on(p) ? Math.abs(wrapYaw(Math.atan2(-(b[2] - a[2]), b[0] - a[0]) - nominal(p, 1).yaw)) : 0, k0 = Math.min(0.4, Math.max(k, (EASE_T + TURN_WAIT * round) / c.len));
        // (And stood still for the time a turn is given at either end, Chore.turnFor, turnTo.)
        const t0 = c.turnFor ?? 0, t1 = c.turnTo ?? 0;
        if (t0 || t1) u = THREE.MathUtils.clamp((u * c.len - t0) / (c.len - t0 - t1), 0, 1);
        if (c.kind === "walk") u = evenPace(u, on(plan[i - 1]) ? 0 : k0, on(plan[i + 1]) ? 0 : k);
        const r = c.kind === "walk" ? rounded(i, u) : null;
        if (r) return { ...r, yaw: NaN, exact: false };
        return { x: a[0] + (b[0] - a[0]) * u, z: a[2] + (b[2] - a[2]) * u, yaw: c.kind === "gateRide" ? c.tube ? c.face! : c.dir === "up" ? 0 : Math.PI : NaN, exact: c.kind === "gateRide" };
      }
      // (Stepping back from the door, already turning the way they walk off.)
      const away = (c: Chore, k: number) => { const n = plan[plan.indexOf(c) + 1]; return n?.kind === "walk" && !n.tool && n.a && n.b && Math.hypot(n.b[0] - n.a[0], n.b[2] - n.a[2]) > 0.05 ? k * THREE.MathUtils.clamp(Math.atan2(-(n.b[2] - n.a[2]), n.b[0] - n.a[0]), -DOOR_TURN, DOOR_TURN) : 0; };
      if (c.kind === "tailOpen" || c.kind === "tailShut") return { x: c.a![0], z: c.a![2], yaw: c.face!, exact: false };
      if (c.kind === "climbDown" || c.kind === "climbUp") { const [x, , z, yaw] = climbRoot(climbKeys(truck.model, c.kind === "climbUp", walksAway(plan)), u); return { x, z, yaw, exact: true, snap: true, fixed: true }; }
      if (c.kind === "bedUp" || c.kind === "bedDown") { const q = bedClimbAt(L, c, u); return { x: q.x, z: q.z, yaw: 0, exact: true, fixed: true }; }
      if (c.kind === "rampOut" || c.kind === "rampIn") return { x: rampTip(L, rampControl(c.kind, u))[0] - RAMP_HOLD, z: 0, yaw: 0, exact: true };
      const at = this.spotFor(c);
      if (c.kind === "doorOpen" || c.kind === "doorClose") {
        // (A step up to the middle of the door first, and back at the end.)
        const g = truck.doorGeom(), T = u * c.len, w = g ? ease(T / DOOR_STEP) * (1 - ease((T - c.len + DOOR_STEP) / DOOR_STEP)) : 0;
        return { x: at[0] + (g ? g.x - DOOR_STAND - at[0] : 0) * w, z: at[2] * (1 - w), yaw: away(c, ease((T - c.len + DOOR_STEP) / DOOR_STEP)), exact: true };
      }
      if (c.kind === "leafOpen" || c.kind === "leafClose") { const q = leafAt(L, c.leaf ?? 1, c.kind === "leafOpen", u); return { x: q.x, z: q.z, yaw: q.yaw, exact: true }; }
      if ((c.kind === "toolGet" || c.kind === "toolPut") && c.rest && tool) {
        const q = toolTake(c.rest, tool, at, c.kind === "toolGet" ? u : 1 - u);
        return { x: q.x, z: q.z, yaw: q.yaw, exact: false };
      }
      if (c.kind === "fetch" && this.noDoor() && this.stageable(stop.cargo) && cargo.handling !== "teamLift") {
        // No doorway: stood back from the spot, so the load is set down (or lifted) in front of it.
        // (Not a team lift's: its spot is where the driver holds its end, chores.ts teamRow.)
        // (Stepping back and forward again over the most of it, at a walk, not a leap.)
        const f = c.face ?? 0, k = this.stagedBack(stop.cargo, size) * THREE.MathUtils.smoothstep(u, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(u, 0.6, 1));
        return { x: at[0] - Math.cos(f) * k, z: at[2] + Math.sin(f) * k, yaw: f, exact: false };
      }
      if (c.kind === "fetch" && c.flip) {
        // In through the doorway, out of sight, turned round in there, and back out facing out:
        // what is held ahead of the driver all the way (going in, the tool; coming out, the load).
        // (Coming out square to the doorway, or at the angle Chore.flipOff through it: turned round to
        // that while out of sight, at a walk, so they never jump across inside.)
        const f = c.face ?? 0, d = c.flip, fl = flowing.get(c), k = flipWay(d, c.stairs).at(flipDepth(u, fl?.[0], fl?.[1], fl?.[2], fl?.[3])), g = f + (c.flipOff ?? 0) * THREE.MathUtils.smoothstep(u, FLIP_HIDE, 1 - FLIP_HIDE);
        return { x: at[0] + Math.cos(g) * k, z: at[2] - Math.sin(g) * k, yaw: u >= 0.5 ? flipYawOut(c) : flipYawIn(c), exact: true, snap: true };
      }
      if (c.kind === "fetch" && this.kerbFetch(c)) {
        // Into the doorway for the load (or with it), and back out.
        const f = c.face ?? 0, k = 0.45 * THREE.MathUtils.smoothstep(u, 0.05, 0.35) * (1 - THREE.MathUtils.smoothstep(u, 0.65, 0.95));
        return { x: at[0] + Math.cos(f) * k, z: at[2] - Math.sin(f) * k, yaw: f, exact: false };
      }
      const f = c.face ?? 0, k = stepIn(c, u);
      return { x: at[0] + Math.cos(f) * k, z: at[2] - Math.sin(f) * k, yaw: c.face ?? NaN, exact: false };
    };
    // How far the driver steps in to a hand truck's wheels as they stand it up at a stow.
    const stepIn = (c: Chore, u: number) => {
      const i = plan.indexOf(c), prev = plan[i - 1];
      return c.kind === "stow" && (prev?.tool ?? plan[i + 1]?.tool) === "handTruck" ? HT_STEP_IN * handTruckUp(u, !!prev?.item) : 0;
    };
    const hold = (c: Chore, u: number): Hold => {
      if (c.fly) return EMPTY_HOLD;
      const i = plan.indexOf(c), prev = plan[i - 1], next = plan[i + 1];
      let item = c.item ?? null, t = c.tool ?? null;
      if (c.kind === "stow") { item = prev?.item ? (u < 0.6 ? prev.item : null) : next?.item && u > 0.4 ? next.item : null; t = prev?.tool ?? next?.tool ?? tool; }
      if (c.kind === "fetch") item = next?.item && u > 0.5 ? next.item : prev?.item && u < 0.5 ? prev.item : null;
      if (c.kind === "toolGet") t = u > 0.55 ? tool : null;
      if (c.kind === "toolPut") t = u < 0.45 ? tool : null;
      if (t === "handTruck") { const h = handTruckHold(!!item); return c.kind === "toolGet" || c.kind === "toolPut" ? { ...h, pivot: 0, omega: 12, rate: 6 } : { ...h, lead: h.lead - stepIn(c, u) }; }   // (taken up or set down where it rests: the driver turns, not it)
      if (t === "palletJack") return { lead: JACK_LEAD, tip: JACK_PIVOT_AT, pivot: 0.85, omega: 2.2, rate: item ? JACK_TURN_LOADED : JACK_TURN };
      if (!item) return EMPTY_HOLD;
      switch (cargo.handling) {
        case "push": return WHEELED.has(stop.cargo) ? { lead: 0.3, pivot: 0.5, omega: 2.2, rate: 1.4 } : { lead: pushGap(size[1]) + size[0] / 2, pivot: 0.85, omega: 2.0, rate: 1.2 };
        case "roll": return { lead: 0.35 + size[0] / 2, pivot: 0.75, omega: 2.4, rate: 1.6 };
        case "teamLift": return { lead: 0, pivot: 0, omega: 2.4, rate: 1.4 };
        case "walkOn": return { lead: 0, pivot: 0, omega: 5, rate: 3.5 };
        default: return { lead: 0, pivot: 0, omega: 6, rate: 2.6 };
      }
    };
    // (Under a ship at a tube stop, only the building's front is in the way of a hand truck turned there.)
    const k = this.kerb;
    const open = truckClear(L, ship ? PETAL_HW : RAMP_HW), clear = this.tail?.hover && k ? (x: number, z: number) => (x - k.x) * k.nx + (z - k.z) * k.nz + k.out > 0.35 && (x < L.bedRear || open(x, z)) : open;
    this.path = buildCrewPath(plan, nominal, hold, exit[3], clear);
    // (A doorway walked on into, or out of, by a hand truck or on foot: its walk in at the pace the
    // driver really arrives at, and out at the pace they go on at, as the path has them (turns on
    // the spot, corners, catching up), and the path built again with those.)
    let measured = false;
    plan.forEach((c, i) => {
      const fl = flowing.get(c);
      if (!fl || fl[2] === undefined && fl[3] === undefined) return;
      const P = this.path!, t0 = P.starts[i], t1 = t0 + c.len, at = (t: number) => { const k = Math.max(0, Math.min(P.x.length - 1, Math.round(t * P.rate))); return [P.x[k], P.z[k]]; };
      // (Straight in or out: a turn on the spot there starts from a stand.)
      const f = c.face ?? 0, sp = (ta: number, tb: number, sg: number) => { const [ax, az] = at(ta), [bx, bz] = at(tb); return Math.max(0, sg * ((bx - ax) * Math.cos(f) - (bz - az) * Math.sin(f)) / (tb - ta)); };
      if (fl[2] !== undefined) fl[2] = slope(c, sp(t0 - 0.2, t0 - 0.05, 1));
      if (fl[3] !== undefined) fl[3] = slope(c, sp(t1 + 0.05, t1 + 0.2, -1));
      measured = true;
    });
    if (measured) this.path = buildCrewPath(plan, nominal, hold, exit[3], clear);
    // (A climb into the bed puts the feet itself: the driver stands, feet together, as one begins and ends.)
    const own = (c: Chore) => c.kind === "bedUp" || c.kind === "bedDown" || !!c.over || !!c.fly;
    const starts = this.path.starts;
    const cuts = plan.flatMap((c, i) => i && own(c) !== own(plan[i - 1]) ? [starts[i]] : []);
    // (And within a climb in or out of the cab, where it leaves the ground or comes down to it.)
    plan.forEach((c, i) => {
      if (c.kind !== "climbDown" && c.kind !== "climbUp") return;
      for (const t of climbCuts(climbKeys(truck.model, c.kind === "climbUp", walksAway(plan)), c.len)) cuts.push(starts[i] + t);
    });
    // (Shorter steps on the walk ramp, down it above all.)
    const way = this.kerb?.way, stairs = way && way.rise > 0 && !this.kerb!.plank ? way : null, outAt = (x: number, z: number) => { const k = this.kerb!; return (x - k.x) * k.nx + (z - k.z) * k.nz + k.out; };
    const kerb = this.docked ? null : this.kerbEdge;
    const W = this.path, onRamp = (i: number) => {
      // (Shorter over the kerb too.)
      if (kerb && Math.abs((W.x[i] - kerb.x) * kerb.nx + (W.z[i] - kerb.z) * kerb.nz) < SILL_NEAR) return OVER_KERB;
      // (And one tread at a time up and down a stoop.)
      if (stairs && this.wayY(W.x[i], W.z[i], true) > 0) {
        const out = outAt(W.x[i], W.z[i]), j = Math.min(W.x.length - 1, i + 1), v = Math.hypot(W.x[j] - W.x[i], W.z[j] - W.z[i]) * W.rate;
        if (out > stairs.land - 0.25) return Math.min(1, stairs.tread / strideAt(v));
      }
      if (L.loader !== "ramp" || this.docked || Math.abs(W.z[i]) > RAMP_HW || rampY(L, W.x[i] - SILL_NEAR) === null) return 1;
      if (W.x[i] > L.bedRear + SILL_STEP[1]) return 1;
      return W.x[Math.min(W.x.length - 1, i + 1)] < W.x[i] ? DOWN_RAMP : UP_RAMP;
    };
    // (Each foot is put down whole on a tread, clear of the edges on either side of it.)
    const onTread = (p: { x: number; z: number }) => {
      if (!stairs || Math.abs((p.z - this.kerb!.z) * this.kerb!.nx - (p.x - this.kerb!.x) * this.kerb!.nz) > stairs.half + 0.15) return;
      const out = outAt(p.x, p.z), { land, tread, steps } = stairs, n = THREE.MathUtils.clamp(Math.ceil((out - land) / tread), 0, steps);
      const lo = n ? land + (n - 1) * tread : -Infinity, hi = n < steps ? land + n * tread : Infinity;
      const by = (hi - lo < 2 * TREAD_IN ? (lo + hi) / 2 : THREE.MathUtils.clamp(out, lo + TREAD_IN, hi - TREAD_IN)) - out;
      p.x += by * this.kerb!.nx; p.z += by * this.kerb!.nz;
    };
    // (A foot lands a little behind where the driver then is: BEHIND.)
    const marks: number[] = [];
    if (L.loader === "ramp" && !this.docked && !ship) for (let i = 1; i < W.x.length; i++) {
      const a = W.x[i - 1] - L.bedRear, b = W.x[i] - L.bedRear, lag = 0.05 * Math.sign(b - a);
      if (Math.abs(W.z[i]) < RAMP_HW && SILL_STEP.some((m) => (a - m - lag) * (b - m - lag) < 0)) marks.push(i);
    }
    W.feet = planSteps(W, cuts, onRamp, onTread, marks);
    this.pathPlan = plan; this.pathKey = key;
    return this.path;
  }
  // A fetch at a doorway (a front door, or the building's door at the back of a dock's platform),
  // stepped into, rather than at a spot on the pavement.
  // A kerb stop with no doorway at all: loads are staged on the pavement (props, stagedLoads).
  private noDoor() { return !this.docked && !this.kerb; }
  // Whether a cargo is staged on the pavement there: not animals, nor the forklift's, nor a team
  // lift (carried behind the driver to a worker, who has no doorway to come out of either).
  private stageable(cargo: string) { const h = CARGO_BY_ID.get(cargo)?.handling; return !!h && h !== "walkOn" && h !== "flatbed" && h !== "tow"; }
  // Where trip `k`'s load waits on the ground at fetch chore `f` (world): in front of the fetch spot
  // where it is held (on the hand truck's nose plate stood upright, on the pallet jack's forks, on
  // its dolly, on its rim, set down from the arms), trips side by side across.
  private stagedPose(L: TruckLayout, truck: Truck, stop: Stop, f: Chore, k: number, load: CarriedLoad, pos: THREE.Vector3, q: THREE.Quaternion) {
    // (Each trip's load at its own spot: chores.ts facilityFor.)
    const [x, y, z, yaw] = stageLocal(stop.cargo, load.size, this.spotFor(f), f.face ?? 0, 0, stop.kind === "pickup");
    pos.set(x, this.ground(L, x, z) + y, z).applyMatrix4(truck.root.matrixWorld);
    q.setFromEuler(this.eu.set(0, truck.heading + yaw, 0, "YXZ"));
  }
  // The pavement's staged loads outside a stop's own dwell (the yard's way): a doorless pickup's,
  // set out as the truck nears it; a doorless drop's, left there when it goes. One entry a stop
  // (a few at most), each shown while the truck is in that city and near, with meshes of its own.
  // (World poses, saved.)
  private pave: { key: string; city: number; x: number; z: number; cargo: string; items: { n: number; u0: number; x: number; y: number; z: number; yaw: number }[] }[] = [];
  private pavePath: object | null = null;
  private static paveKey(stop: Stop) { return `${stop.job}|${stop.kind}|${stop.cargo}`; }
  // (`fetches`: the stop's chores' fetches, when known: a pallet jack's each where its own is.)
  private paveFor(stop: Stop, model: TruckModel, px: number, py: number, pz: number, h: number, city: number, pave = 0, fetches: ({ spot: number[]; face: number } | null)[] | null = null) {
    const L = truckLayout(model), f = fetches?.[0] ?? pavementFetch(L, pave), trips = tripCount(L, stop.cargo, stop.units, stop.slot ?? 0), key = Crew.paveKey(stop), items = [];
    for (let k = 0; k < trips; k++) {
      const [u0, u1] = tripUnits(L, stop, k), n = Math.max(1, u1 - u0), load = this.loadFor(stop.cargo, n, u0, key), own = fetches?.[k];
      const [x, y, z, yaw] = own ? stageLocal(stop.cargo, load.size, own.spot, own.face, 0, stop.kind === "pickup") : stageLocal(stop.cargo, load.size, f.spot, f.face, k, stop.kind === "pickup");
      items.push({ n, u0, x: px + Math.cos(h) * x + Math.sin(h) * z, y: py + y, z: pz - Math.sin(h) * x + Math.cos(h) * z, yaw: h + yaw });
    }
    return { key, city, x: px, z: pz, cargo: stop.cargo, items };
  }
  // Add (or replace) a stop's entry, or with null take it away.
  private paveSet(key: string, e: Crew["pave"][number] | null) {
    this.pave = this.pave.filter((q) => q.key !== key);
    if (e) { this.pave.push(e); if (this.pave.length > 4) this.pave.shift(); }
  }
  private pavementProps(j: Journey, truck: Truck) {
    const st = j.st, stop = st.stops[0];
    if (st.mode === "drive" && j.path && j.path !== this.pavePath && j.path.length - st.s <= 150) {
      this.pavePath = j.path;   // (checked once a drive, door or none)
      const a = j.doorlessAhead();
      if (a && stop.kind === "pickup" && this.stageable(stop.cargo)) this.paveSet(Crew.paveKey(stop), this.paveFor(stop, st.truck, a.pose.x, a.y, a.pose.z, a.pose.h, st.city, a.pave, a.fetches));
    }
    const p = truck.root.position;
    this.pave = this.pave.filter((P) => P.city === st.city && Math.hypot(p.x - P.x, p.z - P.z) <= 250);
    const own = st.mode === "dwell" && stop && stop.kind !== "swap" ? Crew.paveKey(stop) : "";   // (the stop's own, in its dwell: stagedLoads)
    for (const P of this.pave) {
      if (P.key === own) continue;
      for (const it of P.items) {
        const load = this.loadFor(P.cargo, it.n, it.u0, P.key), g = load.group;
        g.position.set(it.x, it.y, it.z); g.rotation.set(0, it.yaw, 0, "YXZ"); g.scale.set(1, 1, 1);
        if (g.children[0] && CARGO_BY_ID.get(P.cargo)?.handling === "roll") g.children[0].position.y = -load.size[1] / 2;
        g.visible = true; this.stagedShown.push(g);
      }
    }
  }
  // At a doorless kerb stop, the loads not in hand: a pickup's still waiting on the pavement, a
  // drop's already left there. (The one being picked up or set down is props'.)
  private stagedShown: THREE.Object3D[] = [];
  private stagedLoads(j: Journey, truck: Truck, stop: Stop) {
    const c = CARGO_BY_ID.get(stop.cargo);
    if (!c || !this.noDoor() || !this.stageable(stop.cargo) || stop.kind === "swap") return;
    // (What stays on the pavement once the truck has gone: a drop's every load, a pickup's none.)
    const tp = truck.root.position;
    const key = Crew.paveKey(stop);
    if (stop.kind === "drop") {
      // (Where the chores set it down: the walk to the first fetch ends at its spot. Recorded once.)
      if (!this.pave.some((q) => q.key === key)) this.paveSet(key, this.paveFor(stop, truck.model, tp.x, tp.y, tp.z, truck.heading, j.st.city, 0, fetchSpots(j.chores)));
    }
    else this.paveSet(key, null);
    const ph = j.dwellPhase(), ch = j.chores, idx = ph.chore ? ch.indexOf(ph.chore) : ph.phase === "startup" ? ch.length : -1;
    const fetches = ch.filter((q) => q.kind === "fetch"), L = layoutOf(truck);
    fetches.forEach((f, k) => {
      const fi = ch.indexOf(f);
      if (fi === idx || (stop.kind === "pickup" ? idx > fi : idx < fi)) return;   // (in hand, or not there (yet, or any more))
      const [u0, u1] = tripUnits(L, stop, k), load = this.loadFor(stop.cargo, Math.max(1, u1 - u0), u0);
      if (load === this.load && load.group.visible) return;
      load.stir?.(this.time);
      this.stagedPose(L, truck, stop, f, k, load, load.group.position, load.group.quaternion);
      if (load.group.children[0] && c.handling === "roll") load.group.children[0].position.y = -load.size[1] / 2;
      load.group.scale.set(1, 1, 1); load.group.visible = true; this.stagedShown.push(load.group);
    });
  }
  // How far back from a doorless fetch's spot the driver stands, so what is held lands STAGE_AHEAD
  // in front of the spot (the building is close in front of it).
  private stagedBack(cargo: string, size: number[]) {
    const h = CARGO_BY_ID.get(cargo)!.handling, tool = STYLE[h].tool, [l, , w] = size, across = !tool && h !== "push" && h !== "roll" && l > 0.6 && w >= 0.3;   // (as carryLoad holds it)
    const held = tool === "handTruck" ? HT_LEAD + 0.04 + l / 2 : tool === "palletJack" ? JACK_LEAD + 0.77 : h === "push" ? pushGap(size[1]) + l / 2 : h === "roll" ? 0.35 + l / 2 : 0.22 + (across ? w : l) / 2;
    return Math.max(0, held - stageAhead(tool));
  }
  private kerbFetch(c: Chore) { return c.kind === "fetch" && (this.docked || !!this.kerb) && c.face !== undefined; }

  // Where the ground is under (x, z) in the truck's frame: the bed's floor, the platform at a dock,
  // the walk ramp's slope or the lift gate's platform when they are out, the pavement up the kerb,
  // or the road.
  // (`inset`: the bed's floor only this far in from its walls: the driver's own footing, who hard
  // against the truck's side is beside it, not in it.)
  // (`foot`: for a foot, flat on each step up to a door.)
  private ground(L: TruckLayout, x: number, z: number, inset = 0, foot = false): number {
    if (this.docked) {   // (down the leveller's lip onto the bed's floor: dockfx.ts)
      const e = Math.max(L.rear, L.bedRear);
      if (x >= e - 0.02 && x < e + LIP_LONG && Math.abs(z) < 1) return THREE.MathUtils.lerp(DOCK_PLATFORM, L.floor, THREE.MathUtils.clamp((x - e) / LIP_LONG, 0, 1));
    }
    if (x >= L.bedRear - 0.02 && (x <= L.bedFront || this.tail) && Math.abs(z) < L.hw - (this.tail ? 0 : inset)) return L.floor;
    const T = this.tail;
    if (T?.hover) {
      const r = Math.hypot(x - TUBE.x, z), deck = this.kerbY(x, z, true);
      if (r < TUBE.disc) return T.disc < 0.999 ? this.discY(L) : deck + TUBE.thick * THREE.MathUtils.smoothstep(TUBE.disc - r, 0, 0.1);
      return T.disc < 0.5 && x > TUBE.x && x < L.bedRear && Math.abs(z) < PETAL_HW ? L.floor : deck;
    }
    // (Hard against a ship's side is in its hold still: holdOver.)
    if (T) { const u = (L.bedRear - x) / L.rampRun; return u > 0 && u < 1 && Math.abs(z) < PETAL_HW && T.petal > 0.999 ? L.floor * (1 - u) : this.kerbY(x, z, true); }
    if (this.docked) return x < Math.max(L.rear, L.bedRear) + 0.02 ? DOCK_PLATFORM : 0;   // (the leveller's lip over the gap at the bed's edge)
    if (L.loader === "ramp" && this.ctl.ramp > 0.999 && Math.abs(z) < RAMP_HW) { const r = rampY(L, x); if (r !== null) return r; }
    if (L.loader === "liftgate" && this.ctl.gate > 0.999 && x > L.bedRear - GATE_LEN && Math.abs(z) < L.hw - 0.15) return this.gateY(L, this.ctl.drop);
    return this.kerbY(x, z, !foot);
  }
  // (`body`: for someone's middle or what they hold, smoothly up a stoop: doors.ts wayHeight.)
  // (Under a ship at a tube stop it is Tail.hover down from the truck.)
  private kerbY(x: number, z: number, body = false) {
    const k = this.kerbEdge, y0 = this.tail ? -this.tail.hover : 0;
    if (!k) return y0;
    return y0 + this.wayY(x, z, body) + CURB_H * (1 - THREE.MathUtils.smoothstep((x - k.x) * k.nx + (z - k.z) * k.nz, -0.06, 0.06));
  }
  // How high over the pavement the way in to the stop's front door is at (x, z).
  private wayY(x: number, z: number, body: boolean) {
    const k = this.kerb, w = k?.way;
    if (!k || !w || !(w.rise > 0)) return 0;
    const dx = x - k.x, dz = z - k.z, out = dx * k.nx + dz * k.nz + k.out;
    return out > k.mouth || Math.abs(dz * k.nx - dx * k.nz) > w.half + 0.15 ? 0 : wayHeight(w, out, k.plank, body);
  }
  // The kerb's edge in the truck's frame, from the stop's front door (KerbDoor.kerb in front of it).
  // (`street`: a stop in a city street, whose kerb runs along the truck's right with no door.)
  private kerbLine(j: Journey, truck: Truck, street: boolean) {
    const d = j.kerbDoor, side = street && !this.docked ? j.kerbSide : null;
    this.kerbEdge = !d && side !== null && side !== undefined ? { x: 0, z: side, nx: 0, nz: -1 } : null;
    if (!d || this.docked) { this.kerb = null; return; }
    const h = truck.heading, p = truck.root.position, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
    const cargo = j.st.stops[0]?.cargo, plank = !!cargo && needsPlank(cargo);
    const kx = d.x + d.nx * d.kerb - p.x, kz = d.z + d.nz * d.kerb - p.z;
    this.kerb = { x: kx * fx + kz * fz, z: kx * rx + kz * rz, nx: d.nx * fx + d.nz * fz, nz: d.nx * rx + d.nz * rz, out: d.kerb, way: d.way, plank, mouth: doorOut(d, plank) };
    this.kerbEdge = this.kerb;
  }
  // Both hands on the ramp's end while it slides out and is set down (or lifted and pushed in),
  // and off it as it settles.
  private rampGrips(L: TruckLayout, truck: Truck, kind: "rampOut" | "rampIn", u: number) {
    const tip = rampTip(L, rampControl(kind, u)), v = kind === "rampOut" ? u : 1 - u;
    const w = THREE.MathUtils.smoothstep(v, 0.0, 0.1) * (1 - THREE.MathUtils.smoothstep(v, 0.83, 1));
    truck.root.updateMatrixWorld();
    this.gripL.set(tip[0] + 0.03, tip[1] + 0.05, -0.32).applyMatrix4(truck.root.matrixWorld);
    this.gripR.set(tip[0] + 0.03, tip[1] + 0.05, 0.32).applyMatrix4(truck.root.matrixWorld);
    this.wL = this.wR = w;
    // (Stooped further for the end down at the ground, lower than stoopFor's stoop reaches.)
    this.pushLean = -0.35 * THREE.MathUtils.clamp((0.35 - tip[1]) / 0.3, 0, 1);
  }

  // The driver beside a forklift at work, t into its trip of `len`: their head follows it, and they
  // beckon it in with one hand, held up to stop it as it gets to the truck. (At a dock it drives on
  // past them into the trailer, and the hand just comes down.)
  private signalFork(t: number, len: number, x: number, z: number, yaw: number, truck: Truck, P: BodyPose) {
    const S = THREE.MathUtils.smoothstep, left = this.forkDue - t;
    signalPose("come", false, t, S(t, 0, 0.7) * (1 - S(left, 2.9, 3.6)) * S(left, -1, -0.3), P, this.docked ? 0 : 1 - S(left, 0.4, 0.9));
    if (!this.forklift.visible) return;
    truck.root.updateMatrixWorld();
    const at = this.v.copy(this.forklift.position).applyMatrix4(this.m4.copy(truck.root.matrixWorld).invert());
    P.headY += (mateTurn(wrapYaw(Math.atan2(z - at.z, at.x - x) - yaw)) - P.headY) * S(Math.min(t, len - t), 0, 0.8);
  }

  // ---- the dock worker and the forklift ---------------------------------------------------------
  // At a dock the worker beckons the truck back from the platform, then stands by the door
  // (box trucks; props() borrows them for team lifts) or drives the forklift
  // (tractor-trailers). At a kerb stop with a flatbed or a tractor-trailer the worker forklifts
  // the load across from the facility side. Positions are in the truck's frame once it is
  // parked, and in the bay's frame while it reverses.
  private worker(j: Journey, truck: Truck, stop: Stop | undefined) {
    const st = j.st, hp = this.helper;
    if (!stop || stop.kind === "swap" || stop.kind === "depart" || (st.mode === "dwell" && (j.chores[0]?.fly?.on === "crane" || j.chores[0]?.fly?.on === "barge"))) return;
    const L = layoutOf(truck), P = DOCK_PLATFORM;
    const dock = j.dockPlan(stop);
    const marshal: [number, number, number] = [L.rear - 0.7, P, L.hw + 1.3], off = dock?.lock ? LOCK.gap : 0;
    if (st.mode === "reverse" && dock) {
      // On the platform beside the bay, beckoning the truck back, and the hands held up as it gets there.
      const ox = Math.cos(dock.H), oz = -Math.sin(dock.H), rx = Math.sin(dock.H), rz = Math.cos(dock.H);
      const ax = marshal[0] - L.rear, az = marshal[2];
      hp.root.visible = true;
      hp.root.position.set(dock.edge.x + ox * ax + rx * az, dock.geom.door!.y + P, dock.edge.z + oz * ax + rz * az);
      hp.root.rotation.set(0, dock.H, 0);
      hp.apply(signalPose("come", true, this.time, 1, idlePose(this.time, this.tmpPose), 1 - THREE.MathUtils.smoothstep(st.s - (1 - j.alpha) * j.lastStep - dock.trail, 0.3, 1.2)));
      return;
    }
    if (st.mode !== "dwell") return;
    const ph = j.dwellPhase();
    // (Handing over at a trailer's doors: up to the floor in line with where the load is set down.)
    const hand = ph.chore?.handoff ? ph.chore.lay : j.chores.find((q) => q.handoff)?.lay;
    // (Its fork heels, and the mast behind them, clear of the trailer's underride guard: long tines.)
    const fork = hand && !dock ? { A: [L.rear - 7, 0, hand[2]] as const, B: [L.bedRear - FORK_GUARD, 0, hand[2]] as const, yaw: 0, lift: L.floor + HAND_POCKET + (stop.kind === "pickup" ? 0.06 : 0), travel: 0.15, reach: hand[0] - (L.bedRear - FORK_GUARD), across: false, seat: undefined as number | undefined }
      : this.forkTrip(L, dock !== null, stop, truck.model, this.tripNow(j, stop));
    if (fork && !dock && j.stackMode && j.kerbDoor) { this.stackTrip(j, truck, stop, L, j.kerbDoor, ph, j.stackMode); return; }
    if (!fork) {
      if (!dock) return;
      // Box truck at a dock: by the door (team lifts move them in props()).
      hp.root.visible = true;
      // (Turning to face along the platform from where they beckoned the truck in, as the hands come down.)
      const k = ease(j.dwellTime / FORK_TURN), up = signalPose("come", true, this.time, 1, idlePose(this.time, restPose()), 1);
      this.placeChar(hp, truck, marshal[0] - (0.4 + off) * k, P, marshal[2] - 0.1 * k, (Math.PI / 2 + 0.4) * k);
      hp.apply(blendPose(up, idlePose(this.time, this.tmpPose), k, this.tmpPose));
      return;
    }
    // Forklift: parked at A, one trip to B and back per forklift wait.
    const c = ph.chore, u = c?.forklift ? THREE.MathUtils.clamp(ph.ct / c.len, 0, 1) : 0;
    const pickup = stop.kind === "pickup";
    const kAt = (u: number) => (u < 0.4 ? ease(u / 0.4) : u < 0.5 ? 1 : u < 0.9 ? 1 - ease((u - 0.5) / 0.4) : 0), k = c?.forklift ? kAt(u) : 0;
    const [A, B, yaw, lift, travel, reach] = [fork.A, fork.B, fork.yaw, fork.lift, fork.travel, fork.reach];
    this.forks.scale.x = reach > 0.6 ? (reach + 0.4) / 1.13 : 1;   // long tines to reach across a flatbed's deck
    // At a flatbed with a front door, the forklift lives inside: out through the door (forks
    // first, load and all) and round to the deck's side, and back in; hidden while parked inside.
    const kd = !dock && L.flatbed ? j.kerbDoor : null;
    // (When the driver signals for: as it passes them at a dock, on its way in, and else as it gets to the truck. `ease` turned round.)
    const past = dock ? THREE.MathUtils.clamp((L.rear - 0.9 - A[0]) / (B[0] - A[0]), 0, 1) : 1;
    this.forkDue = 0.4 * (0.5 - Math.sin(Math.asin(1 - 2 * past) / 3)) * (c?.len ?? 0);
    if (kd && k < 0.004) return;
    // (At a trailer's back, up to its floor well before the long tines and what's on them get
    // there, and down again only once they're clear of it.)
    const rise = !dock && L.trailer ? [0.25, 0.6] : [0.55, 1];
    truck.root.updateMatrixWorld();
    const fl = this.forklift;
    fl.visible = true;
    // (Where it is, the way it faces and how high its forks are, k of the way to the truck: world.)
    let place: (k: number) => { x: number; y: number; z: number; h: number; fy: number };
    if (kd) {
      // A cubic from inside the doorway (deep enough to hide the load: it rides ahead of the
      // forks), straight out of the door, to the deck's side, arriving square to the truck.
      const along = this.load ? (fork.across ? this.load.size[2] : this.load.size[0]) : 1.2;
      const [p0, p1, p2, p3] = this.fp, out = reach + along / 2 + 0.3;
      p3.set(B[0], 0, B[2]).applyMatrix4(truck.root.matrixWorld);
      p2.set(p3.x + Math.sin(truck.heading) * 2.5, 0, p3.z + Math.cos(truck.heading) * 2.5);
      p0.set(kd.x - kd.nx * out, 0, kd.z - kd.nz * out);
      const clear = 1.5 + (this.kerb?.mouth ?? 0);   // (out past the buildings beside a door set back)
      p1.set(kd.x + kd.nx * clear, 0, kd.z + kd.nz * clear);
      const ld = this.load?.size, r = ld ? Math.hypot(ld[0], ld[2]) / 2 : 0.6, inv = this.toTruck.copy(truck.root.matrixWorld).invert();
      // (Up to the deck's height before any of the load is over the deck, and down only once it is
      // clear of it again: by how far the load's middle, reach out along the forks, is beyond the
      // deck's side, less the load's half-diagonal, rising over the last FORK_RISE of that.)
      place = (k) => {
        const m = 1 - k, b0 = m * m * m, b1 = 3 * m * m * k, b2 = 3 * m * k * k, b3 = k * k * k;
        const x = p0.x * b0 + p1.x * b1 + p2.x * b2 + p3.x * b3, z = p0.z * b0 + p1.z * b1 + p2.z * b2 + p3.z * b3;
        const t0 = 3 * m * m, t1 = 6 * m * k, t2 = 3 * k * k;
        const dx = (p1.x - p0.x) * t0 + (p2.x - p1.x) * t1 + (p3.x - p2.x) * t2, dz = (p1.z - p0.z) * t0 + (p2.z - p1.z) * t1 + (p3.z - p2.z) * t2;
        const h = Math.atan2(-dz, dx);   // forks along the way it goes out
        this.v.set(x + Math.cos(h) * reach, 0, z - Math.sin(h) * reach).applyMatrix4(inv);
        return { x, y: p3.y, z, h, fy: travel + (lift - travel) * (1 - THREE.MathUtils.smoothstep(this.v.z - L.hw - r, 0, FORK_RISE)) };   // (y: the road's height under the truck: its stop is level)
      };
      this.forkDoor = c?.forklift ? THREE.MathUtils.smoothstep(u, 0, 0.06) * (1 - THREE.MathUtils.smoothstep(u, 0.86, 0.9)) : 0;
    } else {
      place = (k) => {
        const { x, y, z } = this.v.set(A[0] + (B[0] - A[0]) * k, A[1], A[2] + (B[2] - A[2]) * k).applyMatrix4(truck.root.matrixWorld);
        return { x, y, z, h: truck.heading + yaw, fy: travel + (lift - travel) * THREE.MathUtils.smoothstep(k, rise[0], rise[1]) };
      };
    }
    const now = place(k);
    let fy = now.fy;
    fl.position.set(now.x, now.y, now.z); fl.rotation.set(0, now.h, 0);
    // (Set down or picked up, and kept so on the way back: let down out from under what it set
    // down, still up under what it carries; eased back once it stands where it came from, from 0.9,
    // as what it carried goes, at 0.95.)
    if (c?.forklift && u >= 0.4 && u < 0.5) fy += (pickup ? -1 : 1) * 0.06 * ((u - 0.4) / 0.1);   // set down / pick up
    else if (c?.forklift && u >= 0.5) fy += (pickup ? -0.06 : 0.06) * (1 - THREE.MathUtils.smoothstep(u, 0.9, 0.95));
    this.forks.position.y = fy;
    // In a docked trailer from when its mast passes the doors: the spotlight on its middle.
    if (dock && L.trailer && A[0] + (B[0] - A[0]) * k > L.bedRear) {
      fl.updateMatrixWorld();
      this.forkSpot = this.forkSpotV.set(-0.7, 1.1, 0).applyMatrix4(fl.matrixWorld);
    }
    // At a dock the worker first turns from where they waved the truck in, walks to the forklift and
    // steps up into its seat, well before its first trip.
    const x0 = marshal[0], z0 = marshal[2], x1 = A[0] - 1.2, z1 = A[2] + 0.9, far = Math.hypot(x1 - x0, z1 - z0);
    const walkT = far / FORK_WALK, tw = j.dwellTime - FORK_TURN, sit = (tw - walkT) / FORK_SIT;
    hp.root.visible = true;
    if (dock && sit < 1) {
      const w = ease(tw / walkT), up = ease(sit), way = Math.atan2(-(z1 - z0), x1 - x0), P1 = this.tmpPose, idle = idlePose(this.time, restPose());
      this.placeChar(hp, truck, x0 + (x1 - x0) * w, P + (A[1] + 1.06 - CHARACTER_HIP_Y - P) * up, z0 + (z1 - z0) * w + (A[2] - z1) * up, up > 0 ? way + wrapYaw(yaw - way) * up : way * ease(j.dwellTime / FORK_TURN));
      // (The cycle by the ground covered, so the feet don't slide, into it and out of it over a step.)
      if (up > 0) blendPose(idle, seatedPose(restPose()), up, P1);
      else if (tw > 0) blendPose(idle, walkPose(w * far / STRIDE, idlePose(this.time, restPose())), Math.min(1, w * far / 0.5, (1 - w) * far / 0.5), P1);
      else blendPose(signalPose("come", true, this.time, 1, idlePose(this.time, restPose()), 1), idle, ease(j.dwellTime / FORK_TURN), P1);
      hp.apply(P1);
    } else {
      fl.updateMatrixWorld();
      this.v.set(-1.2, 1.06 - CHARACTER_HIP_Y, 0).applyMatrix4(fl.matrixWorld);
      hp.root.position.copy(this.v); hp.root.rotation.set(0, fl.rotation.y, 0);
      hp.apply(seatedPose(this.tmpPose, 0));
    }
    // The load on the forks: to the truck on a pickup, back from it on a drop.
    // (Handing over at a trailer's doors, its tines in the pallet's pockets, HAND_POCKET up: a
    // pickup's set down on the floor, a drop's lifted off it as the forks rise, from 0.4 of the trip.)
    const handing = !!c?.handoff;
    const carries = (u: number) => (pickup ? u < 0.5 : u >= 0.4 && u < 0.95), carrying = !!c?.forklift && carries(u);
    if (carrying) this.forkWay = (t) => {
      const u = t / c!.len; if (!carries(u)) return pickup ? "down" : null;
      const p = place(kAt(u)); return { x: p.x + Math.cos(p.h) * reach, y: p.y + p.fy, z: p.z - Math.sin(p.h) * reach, h: p.h };
    };
    const load = this.load;
    if (carrying && load) {
      fl.updateMatrixWorld();
      load.group.visible = true;
      // On blocks, the bundle's underside rests on the tines (5 cm thick) between them.
      // (Set down on a pickup, it rests where it is as the forks lower out from under it.)
      const dn = CARGO_MODELS[stop.cargo]?.dunnage, onForks = (y: number) => handing ? y - HAND_POCKET : dn ? y + 0.05 - dn : y + 0.06;
      let ly = onForks(pickup && u >= 0.4 ? Math.max(fy, lift) : fy);
      // (Into the bed, from 0.4 to 0.5 of the trip it goes from the forks down to where it rides
      // (`seat`), as they are let down, and out of it the other way, as they rise: the bed shows it
      // from 0.5 of a pickup's trip, and until 0.4 of a drop's, bedView.)
      if (fork.seat !== undefined && u >= 0.4 && u < 0.5) {
        const k = THREE.MathUtils.smoothstep(u, 0.4, 0.5);
        ly = pickup ? onForks(lift) + (fork.seat - onForks(lift)) * k : fork.seat + (onForks(fy) - fork.seat) * k;
      }
      load.group.position.set(reach, ly, 0).applyMatrix4(fl.matrixWorld);
      load.group.rotation.set(0, fl.rotation.y - (fork.across ? Math.PI / 2 : 0), 0);
      load.animate?.(this.time);
      this.onTheMove(this.plan.filter((q, k) => q.forklift && k < this.plan.indexOf(c!)).length, load.group, load.size);
    }
  }

  // ---- the bundle stack ---------------------------------------------------------------------
  // Bundles (lumber, pipe) ride across the forks, too wide for a door, so at the kerb they go to
  // and from a stack (journey.ts stackMode): in the yard beside an industrial facility's end-on
  // container, one column, the forklift backing off the deck, turning round and driving up to it
  // (yardLegs); or on the pavement just behind the truck, the forklift unloading it from the road
  // side and coming round its back (roadLegs: traffic waits, life.ts). One bundle a trip. The
  // stack and its forklift, parked, stay when the truck leaves (`yard`: world space, saved), and
  // are there before it arrives.
  private yard: { city: number; x: number; y: number; z: number; h: number; sx: number; sz: number; count: number; n: number; cargo: string;
    fx: number; fy: number; fz: number; fyaw: number; fork: number } | null = null;
  private stack: THREE.Mesh | null = null; private stackKey = "";
  private parkedForklift!: THREE.Group; private parkedForks!: THREE.Group;
  private stackWorking = false;   // this frame, the forklift is working the stack (stackTrip)
  private aheadPath: object | null = null;   // the drive whose stop's stack is already placed (yardProps)

  // A stop's stack in the truck's frame (parked at x, z, h), from the door: the building's front,
  // the kerb, the column (sx) and its depth (sz), and per trip the bed unit it moves and the layer
  // it goes to or comes from. The trips are the chores' (chores.ts tripCount, tripUnits: one
  // bundle each): drops take the bed's last unit first, onto the stack; pickups fill the bed in
  // order, from the top of a stack that starts full.
  private stackPlan(L: TruckLayout, model: TruckModel, stop: Stop, door: KerbDoor, x: number, z: number, h: number, mode: "yard" | "road") {
    const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
    const px = door.x - x, pz = door.z - z;
    return stackGeom(L, model, stop, px * fx + pz * fz, px * rx + pz * rz, door.kerb, mode);
  }
  private stackLegs(L: TruckLayout, P: StackGeom, i: number, mh: number, pickup: boolean) { return stackTripLegs(L, P, i, mh, pickup); }
  private stackTrip(j: Journey, truck: Truck, stop: Stop, L: TruckLayout, door: KerbDoor, ph: DwellNow, mode: "yard" | "road") {
    const pickup = stop.kind === "pickup", m = CARGO_MODELS[stop.cargo], mh = m.size[1], tp = truck.root.position;
    const P = this.stackPlan(L, truck.model, stop, door, tp.x, tp.z, truck.heading, mode), n = P.trips.length;
    if (!n) return;
    // Which trip, and how far into it (between trips: where the last one ended).
    const waits = j.chores.filter((q) => q.kind === "wait" && !!q.forklift), c = ph.chore;
    const idx = c ? j.chores.indexOf(c) : ph.phase === "close" || ph.phase === "enter" || ph.phase === "startup" ? j.chores.length : -1;
    const i = waits.filter((q) => j.chores.indexOf(q) < idx).length, inTrip = !!c?.forklift;
    const ti = Math.min(n - 1, inTrip ? i : Math.max(0, i - 1)), t = inTrip ? THREE.MathUtils.clamp(ph.ct, 0, c!.len) : i === 0 ? 0 : Infinity;
    const legs = this.stackLegs(L, P, ti, mh, pickup), p = legsAt(legs, t);
    this.forkDue = legs.slice(0, legs.findIndex((g) => g.truck)).reduce((a, g) => a + g.d, 0);
    // The stack now: whole trips done, and this one's bundle once it's taken (pickup) or given (drop).
    const done = Math.min(i, n) + (inTrip && i < n && (pickup ? p.took : p.gave) ? 1 : 0);
    // The forklift, in the truck's frame (up the kerb when on it), into the world.
    truck.root.updateMatrixWorld();
    const fl = this.forklift, up = (p: { cz: number }) => CURB_H * THREE.MathUtils.smoothstep(p.cz, P.kerb - 0.5, P.kerb + 0.5);
    this.v.set(p.x, up(p), p.z).applyMatrix4(truck.root.matrixWorld);
    fl.visible = true; fl.position.copy(this.v); fl.rotation.set(0, truck.heading + p.yaw, 0);
    this.forks.position.y = p.fy; this.forks.scale.x = LONG_TINES;
    this.stackWorking = true;
    this.yard = { city: j.st.city, x: tp.x, y: tp.y, z: tp.z, h: truck.heading, sx: P.sx, sz: P.sz, count: pickup ? n - done : done, n, cargo: stop.cargo,
      fx: fl.position.x, fy: fl.position.y, fz: fl.position.z, fyaw: fl.rotation.y, fork: p.fy };
    // The worker in the seat, and the bundle on the forks.
    const hp = this.helper;
    fl.updateMatrixWorld();
    this.v.set(-1.2, 1.06 - CHARACTER_HIP_Y, 0).applyMatrix4(fl.matrixWorld);
    hp.root.visible = true; hp.root.position.copy(this.v); hp.root.rotation.set(0, fl.rotation.y, 0);
    hp.apply(seatedPose(this.tmpPose, 0));
    const load = this.load;
    if (inTrip && p.took && !p.gave && load) {
      load.group.visible = true;
      load.group.position.set(L.hw + 0.15, p.fy + 0.05 - (m.dunnage ?? 0), 0).applyMatrix4(fl.matrixWorld);
      // (The bundle lies across the forks. On the road side they face the same way at the deck and
      // at the stack, so it is turned half round on them to lie as both have it.)
      load.group.rotation.set(0, fl.rotation.y - Math.PI / 2 + (mode === "road" ? Math.PI : 0), 0);
      this.onTheMove(ti, load.group, load.size);
      this.forkWay = (t) => {
        const q = legsAt(legs, t); if (!q.took || q.gave) return q.gave ? "down" : null;
        const { x, y, z } = this.v.set(q.x + Math.cos(q.yaw) * (L.hw + 0.15), up(q) + q.fy, q.z - Math.sin(q.yaw) * (L.hw + 0.15)).applyMatrix4(truck.root.matrixWorld);
        return { x, y, z, h: truck.heading + q.yaw };
      };
    }
  }

  // The stack and its parked forklift, wherever the last stacking stop left them (or, ahead of
  // one, where they will be: placed once per drive), while the truck is in the same city and near.
  private yardProps(j: Journey, truck: Truck) {
    const st = j.st;
    if ((st.mode !== "dwell" || !j.stackMode) && j.path && j.path !== this.aheadPath) {
      const ahead = j.stackAhead();
      if (ahead) {
        this.aheadPath = j.path;
        const stop = st.stops[0], L = truckLayout(st.truck), pickup = stop.kind === "pickup", ap = ahead.pose;
        const P = this.stackPlan(L, st.truck, stop, ahead.door, ap.x, ap.z, ap.h, ahead.mode), n = P.trips.length;
        if (n) {
          const p = legsAt(this.stackLegs(L, P, 0, CARGO_MODELS[stop.cargo].size[1], pickup), 0), h = ap.h;
          const ry = CURB_H * THREE.MathUtils.smoothstep(p.cz, P.kerb - 0.5, P.kerb + 0.5);
          this.yard = { city: st.city, x: ap.x, y: ahead.y, z: ap.z, h, sx: P.sx, sz: P.sz, count: pickup ? n : 0, n, cargo: stop.cargo,
            fx: ap.x + Math.cos(h) * p.x + Math.sin(h) * p.z, fy: ahead.y + ry, fz: ap.z - Math.sin(h) * p.x + Math.cos(h) * p.z, fyaw: h + p.yaw, fork: p.fy };
        }
      }
    }
    if (this.yard && (this.yard.city !== st.city || Math.hypot(truck.root.position.x - this.yard.x, truck.root.position.z - this.yard.z) > 250)) this.yard = null;
    const Y = this.yard;
    // (Rebuilt when its bundles change; placed every frame.)
    const key = Y ? `${Y.cargo}|${Y.n}|${Y.count}|${Y.sx}|${Y.sz}` : "";
    if (key !== this.stackKey) {
      this.stackKey = key;
      if (this.stack) { this.stack.removeFromParent(); this.stack.geometry.dispose(); this.stack = null; }
      if (Y && Y.count > 0) {
        const m = CARGO_MODELS[Y.cargo], b = new Batch();
        // (Layer k holds the stop's unit n - 1 - k, either way: stackPlan; coloured as in the bed.)
        for (let k = 0; k < Y.count; k++) m.build(b, Y.sx, CURB_H + k * (m.size[1] + 0.005), Y.sz, Y.n - 1 - k);
        const mesh = b.build(this.material);
        if (mesh) { this.scene.add(mesh); this.stack = mesh; }
      }
    }
    if (this.stack && Y) { this.stack.position.set(Y.x, Y.y, Y.z); this.stack.rotation.set(0, Y.h, 0); }
    // Parked by the stack unless it's the one working it this frame (the other may be busy elsewhere).
    const pf = this.parkedForklift;
    pf.visible = !!Y && !this.stackWorking;
    if (Y && pf.visible) {
      pf.position.set(Y.fx, Y.fy, Y.fz); pf.rotation.set(0, Y.fyaw, 0);
      this.parkedForks.position.y = Y.fork; this.parkedForks.scale.x = LONG_TINES;
    }
  }
  // When in a stop's stacking trip i the bundle leaves or reaches the truck's deck (bedView): the
  // end of its leg at the truck.
  private stackTruckAt(j: Journey, truck: Truck, stop: Stop, i: number) {
    const L = layoutOf(truck), tp = truck.root.position;
    const P = this.stackPlan(L, truck.model, stop, j.kerbDoor!, tp.x, tp.z, truck.heading, j.stackMode!);
    if (!P.trips.length) return 0;
    let t = 0;
    for (const g of this.stackLegs(L, P, Math.min(i, P.trips.length - 1), CARGO_MODELS[stop.cargo].size[1], stop.kind === "pickup")) { t += g.d; if (g.truck) return t; }
    return t;
  }

  // Where the forklift works for this stop (truck frame), or null when it isn't needed.
  // `reach`: from the fork heels to the load's middle along the forks; `across`: the load lies
  // across the forks (a flatbed's bundles, along the truck), not along them.
  private forkTrip(L: TruckLayout, docked: boolean, stop: Stop, model: TruckModel, trip: { i: number; trips: number }) {
    const P = DOCK_PLATFORM;
    if (docked && L.trailer) {   // into the trailer across the platform from inside the building, to the pallet's own place
      const f = dockForkTrip(L, model, stop, stop.slot ?? 0, trip.i);
      return { A: [L.rear - DOCK_FORK_FROM, P, f.z] as const, B: [f.x, P, f.z] as const, yaw: 0, lift: 0.1, travel: 0.12, reach: DOCK_FORK_REACH, across: false, seat: f.y - P };
    }
    if (docked) return null;
    if (L.flatbed) {
      // Square to the deck's side, at this trip's unit (chores.ts bedUnits), forks under it and
      // reaching across to its middle; on blocks, the forks go in between them.
      const [u0, u1] = tripUnits(L, stop, trip.i);
      const ps = bedUnits(L, model, stop.cargo, stop.units, stop.slot ?? 0).slice(u0, Math.max(u0 + 1, u1));
      const x = ps.length ? ps.reduce((a, p) => a + p[0], 0) / ps.length : (L.bedRear + L.bedFront) / 2;
      const y = ps.length ? Math.min(...ps.map((p) => p[1])) : L.floor, z = ps.length ? ps.reduce((a, p) => a + p[2], 0) / ps.length : 0;
      const heel = L.hw + 0.15, dn = CARGO_MODELS[stop.cargo]?.dunnage;
      return { A: [x, 0, L.hw + 5.2] as const, B: [x, 0, heel] as const, yaw: Math.PI / 2, lift: dn ? y + 0.05 : L.floor + 0.05, travel: 0.15,
        reach: heel - z, across: true, seat: y };
    }
    return null;
  }

  private placeChar(ch: Character, truck: Truck, x: number, y: number, z: number, yaw: number) {
    truck.root.updateMatrixWorld();
    this.v.set(x, y, z).applyMatrix4(truck.root.matrixWorld);
    ch.root.position.copy(this.v);
    ch.root.rotation.set(0, truck.heading + yaw, 0);
  }

  // What the bed shows during a stop: the ledger, with this stop's units appearing (pickup) or
  // leaving (drop) trip by trip as the driver stows them, rather than all at once when the
  // ledger changes halfway through.
  private bedView(j: Journey, truck: Truck, stop: Stop): Aboard[] {
    const ph = j.dwellPhase();
    const steps = j.chores.filter(isTrip);
    let done = 0;
    // (A water tower is put in by the truck's door, where oddProps has it until that is shut.)
    if (j.chores.some((c) => c.fly?.odd?.plan.by === "far") && ph.phase !== "startup" && ph.phase !== "enter") done = 0;
    else if (ph.phase === "close" || ph.phase === "enter" || ph.phase === "startup") done = steps.length;
    else if (ph.chore) {
      const idx = j.chores.indexOf(ph.chore);
      // A load lands in the bed when it is set down (pickup) and leaves it as it is lifted (drop):
      // late in a stow, early in a drop's; as a forklift trip lets go of it or lifts it (worker).
      const pickup = stop.kind === "pickup";
      const stacking = !!j.stackMode && !!j.kerbDoor;
      const at = (c: Chore) => c.kind === "wait" ? (stacking ? this.stackTruckAt(j, truck, stop, steps.indexOf(c)) : c.len * (pickup ? 0.5 : 0.4)) : pickup ? c.len * 0.97 : c.len * 0.03;
      for (const c of steps) { const k = j.chores.indexOf(c); if (k < idx || (k === idx && ph.ct > at(c))) done++; }
    }
    // The bed changes trip by trip, by exactly what each trip carries (chores.ts tripGroups: a
    // pickup's from the first, a drop's from the last).
    const groups = tripGroups(layoutOf(truck), stop.cargo, stop.units, stop.slot ?? 0), n = Math.min(done, groups.length);
    const moved = !steps.length ? stop.units : stop.kind === "pickup" ? (n ? groups[n - 1][1] : 0) : stop.units - (n ? groups[groups.length - n][0] : stop.units);
    const key = siteKey(stop.site!);
    const c = CARGO_BY_ID.get(stop.cargo)!;
    if (stop.kind === "pickup") {
      const base = j.st.aboard.filter((a) => a.job !== stop.job);
      const units = moved;
      return units > 0 ? [...base, { job: stop.job, cargo: c.id, units, slotsPerUnit: c.slots, dest: "", slot: stop.slot ?? 0 }] : base;
    }
    const base = j.st.aboard.filter((a) => !(a.job === stop.job && a.dest === key));
    const units = stop.units - moved;
    return units > 0 ? [...base, { job: stop.job, cargo: c.id, units, slotsPerUnit: c.slots, dest: key, slot: stop.slot ?? 0 }] : base;
  }

  // Build the current stop's carried load (and herd) when the cargo changes; clear spilled
  // ducks when the stop ends.
  private prepareCargo(stop: Stop | null, j: Journey) {
    const id = stop?.cargo ?? "";
    if (!stop) { for (const dk of this.ducks) dk.removeFromParent(); this.ducks.length = 0; this.duckMarks.clear(); }
    if (!id) { this.load = null; return; }
    // Built for the units on the current trip (a stack's height follows them).
    const trip = this.tripNow(j, stop!), [u0, u1] = tripUnits(truckLayout(j.st.truck), stop!, trip.i);
    // (Each unit coloured as it is in the bed: chores.ts bedUnits, loads.ts BedLoad.)
    this.load = this.loadFor(id, Math.max(1, u1 - u0), u0);
    const c = CARGO_BY_ID.get(id)!;
    const n = herdCount(id, stop!.units), reversed = stop!.kind !== "pickup";
    if (c.handling === "walkOn" && (this.herd?.id !== id || this.herd.animals.length !== n || this.herd.reversed !== reversed)) {
      this.herd?.dispose();
      this.herd = new Herd(id, n, this.material, this.scene, reversed);
    }
  }
  // A load as carried, `n` units from unit `u0` (built once, the last few kept).
  // `tag`: a set of its own (a stop's loads left on the pavement), apart from the ones carried.
  private loadFor(id: string, n: number, u0: number, tag = ""): CarriedLoad {
    const key = `${id}|${n}|${u0}|${tag}`;
    let load = this.loads.get(key);
    if (!load) {
      load = buildCarried(id, this.material, n, u0); load.group.visible = false; this.scene.add(load.group);
      // Keep the last few loads built (a stop's trips reuse them); older ones give back their geometry.
      for (const [k, old] of this.loads) {
        if (this.loads.size < 24) break;
        if (old === this.load || old.group.visible) continue;   // (in use: carried, or staged on the pavement)
        old.group.removeFromParent();
        old.group.traverse((o: any) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); });
        this.loads.delete(k);
      }
      this.loads.set(key, load);
    }
    return load;
  }

  // Where a stationary chore happens: the end of the walk before it in the plan.
  private spotFor(c: Chore): [number, number, number] {
    const i = this.plan.indexOf(c);
    for (let k = i - 1; k >= 0; k--) { const p = this.plan[k]; if (p.b) return p.b; }
    return [0, 0, 0];
  }

  // Tools and loads with the driver: each put where it physically is (a hand truck on its wheels
  // and tipped back to the hands, a pallet jack on its rollers with its handle drawn back, a crate
  // on its dolly and a drum on its rim on whatever ground is under them, a box in the arms), and
  // the hands' holds on them set (gripL/R, wL/R) for work() to reach for. Taking a load or leaving
  // it, the hands hold it all the way to (or from) where it rests.
  private props(c: Chore, t: number, u: number, truck: Truck, stop: Stop) {
    const L = layoutOf(truck), plan = this.plan, i = plan.indexOf(c), prev = plan[i - 1], next = plan[i + 1];
    const cargo = CARGO_BY_ID.get(stop.cargo)!, load = this.load, pickup = stop.kind === "pickup";
    truck.root.updateMatrixWorld(); this.truckM.copy(truck.root.matrixWorld);
    if (cargo.handling === "walkOn" && c.kind === "fetch") this.walkHerd(c, u, truck, stop);   // (in or out through the doorway with the driver)
    let item = c.item ?? null;
    // Stowing: the load moves between the hands (or the tool) and its spot on the bed floor;
    // `stowK` is how far it is from the one to the other, and `hold` how firmly it is held.
    let stowK = -1, hold = 1, ghost = false;
    const fromHands = !!prev?.item;   // (a stow after a carry sets the load down; before one, picks it up)
    if (c.kind === "stow") {
      item = prev?.item ?? next?.item ?? null;
      if (item) stowK = THREE.MathUtils.smoothstep(fromHands ? u : 1 - u, 0.05, 0.65);
      hold = fromHands ? 1 - THREE.MathUtils.smoothstep(u, 0.62, 0.97) : THREE.MathUtils.smoothstep(u, 0.03, 0.38);
    }
    // At the facility door the load is taken from just inside it (hands reaching in first) or
    // handed in there; it is out of sight in the doorway when it appears or goes.
    // With no doorway to take it from (a kerb stop whose building has no door found), the load
    // waits on the pavement: picked up from there, or set down there and left (stagedPose), the
    // way a stow handles the bed.
    const staged = c.kind === "fetch" && this.noDoor() && this.stageable(stop.cargo);
    if (staged) {
      item = next?.item ?? prev?.item ?? null;
      if (item) stowK = THREE.MathUtils.smoothstep(fromHands ? u : 1 - u, 0.05, 0.65);
      hold = fromHands ? 1 - THREE.MathUtils.smoothstep(u, 0.62, 0.97) : THREE.MathUtils.smoothstep(u, 0.03, 0.38);
    } else if (c.kind === "fetch" && cargo.handling !== "walkOn") {
      if (next?.item) { item = next.item; ghost = u <= 0.5; hold = c.flip ? Number(!ghost) : THREE.MathUtils.smoothstep(u, 0.2, 0.45); }   // (turned round inside: empty hands at their sides until it is in them)
      else if (prev?.item) { item = prev.item; ghost = u > 0.5; hold = c.flip ? Number(!ghost) : 1 - THREE.MathUtils.smoothstep(u, 0.55, 0.8); }
    }
    // The tool: the chore's, or the one being taken from (or put back in) the bed.
    const stopTool = STYLE[cargo.handling].tool ?? null;
    const transfer = c.kind === "toolGet" || c.kind === "toolPut";
    const held = c.tool ?? (transfer ? stopTool : c.kind === "stow" ? (prev?.tool ?? next?.tool ?? null) : null);
    this.toolHeld = held;
    // Taking it (or putting it back): from where it rests, upright, to tipped into the hands.
    const tk = transfer ? toolTakeK(c.kind === "toolGet" ? u : 1 - u) : { grip: 1, carry: 1 };
    const rest = transfer && held ? (c.rest ?? toolStore(L, held)) : null;
    const loaded = !!item && !ghost && ((c.kind !== "stow" && !staged) || (fromHands ? u < 0.5 : u > 0.5));
    if (held === "handTruck") {
      const h = this.tools.handTruck; h.visible = true;
      // Tipped back for the hands: further when loaded (its weight over the wheels), and to
      // upright to stand a load down at a stow (and back when it's off the plate).
      let tip = this.handTruckTip(L, this.htLead, item && !ghost ? HT_HANDS_LOADED : HT_HANDS);
      if (load && item && !ghost) tip = Math.min(tip, this.handTruckTipClear(L, this.htLead, load.size[1]));
      if (load && loaded) this.hunch = THREE.MathUtils.clamp((load.size[1] - 1.0) / 0.7, 0, 1);   // (under a tall one, hunched down behind it)
      if ((c.kind === "stow" || staged) && item) {
        tip += (0.04 - tip) * handTruckUp(u, fromHands);
      }
      this.placeHandTruck(L, truck, this.htLead, tip);
      if (load && item) load.stir?.(this.time);
      if (rest) this.restBlend(h, truck, rest, HT_WHEEL, tk.carry, 0);
      this.toolGrips(h, HT_GRIP[0], HT_GRIP[1], 0.15, tk.grip);
      if (load && item && (loaded || c.kind === "stow" || staged)) {
        load.group.visible = !ghost; load.group.position.copy(h.position); load.group.quaternion.copy(h.quaternion);
        load.group.translateX(0.04 + load.size[0] / 2); load.group.translateY(HT_PLATE + 0.03);
        if (c.kind === "stow" || staged) stowK = THREE.MathUtils.smoothstep(fromHands ? u : 1 - u, 0.5, 0.85);
      }
      this.pushLean = -0.1;
    } else if (held === "palletJack") {
      const h = this.tools.palletJack; h.visible = true;
      this.placeJack(L, truck, JACK_LEAD);
      if (rest) { this.restBlend(h, truck, rest, 0, tk.carry, 1); this.jackClear(L, truck); }   // (and on the way to and from its rest)
      this.toolGrips(this.jackHandle, 0, JACK_HANDLE, 0.12, tk.grip);
      if (load && item) {
        load.group.visible = !ghost; load.group.position.copy(h.position); load.group.quaternion.copy(h.quaternion);
        // (Up off the floor on the forks once they're pumped up; set down as they're let down.)
        const raise = c.kind === "jackUp" ? THREE.MathUtils.smoothstep(u, 0.1, 0.9) : c.kind === "jackDown" ? 1 - THREE.MathUtils.smoothstep(u, 0.1, 0.9) : 1;
        load.group.translateX(0.77); load.group.translateY(L.trailer ? 0.06 * raise : 0.09);
        // (A load left on the jack in the bed, jackStays, with the jack facing out of it, rides the
        // forks the other way round, as the bed has it, so it isn't spun round as it is set down or
        // taken up.)
        if (plan.some((q) => q.over) && jackStays(L, stop.cargo)) load.group.rotateY(Math.PI);
        if (stop.cargo === "ducks" && c.kind === "walk") this.spillDucks(c, u, load.group);
      }
      this.pushLean = -0.08;
    } else if (item && load) {
      const [l, hh, w] = load.size;
      load.group.visible = !ghost;
      switch (cargo.handling) {
        case "roll": this.rollLoad(L, truck, load, stowK); break;
        case "push": this.pushLoad(L, truck, load, WHEELED.has(stop.cargo), this.pushFlipped(c, u)); this.pushLean = -0.18; break;
        case "teamLift":
          // (Between the two carriers' hands; on a drop, the other way round, as it lies in the bed with
          // the driver at its back end, so it isn't swung round as it is taken up.)
          if (this.mate.attached) this.teamLoad(truck, load, HIGH_CARRY.has(stop.cargo), !pickup);
          else this.putLoad(truck, load, 0.3 + l / 2, 0.55, 0, 0);
          this.teamGrips(load, !pickup);
          break;
        case "walkOn": load.group.visible = false; this.walkHerd(c, u, truck, stop); break;
        case "flatbed": case "tow": load.group.visible = false; break;
        default: {
          // (Across the body the way it lies in the bed as the driver faces it there.)
          const at = plan.filter((q, k) => q.kind === "stow" && (pickup ? k >= i : k <= i)).at(pickup ? 0 : -1);
          this.carryLoad(L, truck, load, stop.cargo, l, hh, w, (at?.face ?? 0) > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
      }
    }
    // Setting the load down exactly where the bed shows it (or lifting it from there): the trip's
    // units in the bed (chores.ts bedUnits), so nothing jumps when the bed takes over. The bed
    // shows them from late in a pickup's stow (early in a drop's), and the carried copy goes then.
    if (stowK >= 0 && load && load.group.visible && cargo.handling !== "walkOn" && cargo.handling !== "flatbed" && cargo.handling !== "tow") {
      const ti = plan.filter((q, k) => q.kind === "stow" && k < i).length;
      const [u0, u1] = tripUnits(L, stop, ti);
      const ps = staged ? [] : bedUnits(L, truck.model, stop.cargo, stop.units, stop.slot ?? 0).slice(u0, u1);
      if (ps.length || staged) {
        const n = ps.length, inHands = !held && cargo.handling !== "roll";
        // (Held in the hands: where they hold it, in its own frame, to follow it down.)
        const gm = this.gripMate as { L: THREE.Vector3; R: THREE.Vector3 } | null;
        if (inHands) { load.group.updateMatrixWorld(); this.m4.copy(load.group.matrixWorld).invert(); for (const g of [this.gripL, this.gripR, gm?.L, gm?.R]) g?.applyMatrix4(this.m4); }
        if (staged) this.stagedPose(L, truck, stop, c, plan.filter((q, k) => q.kind === "fetch" && k < i).length, load, this.v, this.qa);
        else {
          this.v.set(ps.reduce((a, p) => a + p[0], 0) / n, Math.min(...ps.map((p) => p[1])) + (cargo.handling === "roll" ? load.size[1] / 2 : 0), ps.reduce((a, p) => a + p[2], 0) / n).applyMatrix4(truck.root.matrixWorld);   // a rolled load's group sits at its axle
          this.qa.setFromEuler(this.eu.set(0, truck.heading, 0, "YXZ"));
        }
        load.group.position.lerp(this.v, stowK);
        load.settle?.(stowK);
        load.group.quaternion.slerp(this.qa, stowK);
        if (inHands) { load.group.updateMatrixWorld(); for (const g of [this.gripL, this.gripR, gm?.L, gm?.R]) g?.applyMatrix4(load.group.matrixWorld); }
        else if (cargo.handling === "roll") this.rollGrips(load);
      }
      if (!staged && (stop.kind === "pickup" ? t > c.len * 0.97 : t < c.len * 0.03)) load.group.visible = false;
    }
    // How firmly: tools are held throughout (bar taking and stowing them); loads in the hands
    // only while they're held.
    if (!held && item) { this.wL *= hold; this.wR *= hold; }
    if (ghost && !held && load) load.group.visible = false;
    if (load?.group.visible) this.onTheMove(this.carriedTrip(stop, c), load.group, load.size, load.round ? 0 : undefined);
    void pickup;
  }

  // ---- placing what's in hand ------------------------------------------------------------------
  // A point `ahead` of the driver's feet and `side` to the right, in the truck's frame.
  private fromDriver(ahead: number, side: number): [number, number] {
    const [x, , z, yaw] = this.drv;
    return [x + Math.cos(yaw) * ahead + Math.sin(yaw) * side, z - Math.sin(yaw) * ahead + Math.cos(yaw) * side];
  }
  // Set a group in the truck's frame: at (x, y, z), turned `yaw` from the truck's heading and
  // pitched nose up by `pitch`.
  private setTF(o: THREE.Object3D, truck: Truck, x: number, y: number, z: number, yaw: number, pitch = 0) {
    o.position.set(x, y, z).applyMatrix4(truck.root.matrixWorld);
    o.rotation.set(0, truck.heading + yaw, pitch, "YXZ");
  }
  // The hand truck's tilt (rad back from upright) that brings its handle to `hands` above the
  // driver's feet, its wheels `lead` ahead on whatever ground is there.
  // (Nearer than usual, walked round in a tight space, held more upright: the grip a forearm's
  // length in front of the driver.)
  private handTruckTip(L: TruckLayout, lead: number, hands: number) {
    const [ax, az] = this.fromDriver(lead, 0), axleY = this.wheelGround(L, ax, az) + HT_WHEEL;
    // (Its wheels well below the driver, going down a ramp, it still leans back a little and the
    // driver stoops to it: the upright is come to gradually and never reached.)
    const up = Math.max(0.35, (this.drv[1] + hands - axleY) / HT_GRIP[1]);
    return Math.min(Math.acos(up < 0.8 ? up : 0.93 - 0.13 * Math.exp((0.8 - up) / 0.13)),
      Math.asin(THREE.MathUtils.clamp((lead - HT_HAND_AHEAD) / HT_GRIP[1], 0.1, 0.99)));
  }
  // The most it may be tipped back with a load `h` tall on its plate, for the load's back to stay
  // clear of the driver's face and chest (a tall carton is carried nearer upright, about its
  // balance point, its top over the driver's head only if it is above it).
  private handTruckTipClear(L: TruckLayout, lead: number, h: number) {
    const [ax, az] = this.fromDriver(lead, 0), axleY = this.wheelGround(L, ax, az) + HT_WHEEL;
    // (Its back, up to the top of the head: that height reached along the tipped frame, so the
    // longer the more it is tipped; worked out once from a first guess.)
    const back = h + HT_PLATE + 0.03, head = this.drv[1] + HT_HEAD_TOP - axleY;
    if (head <= 0.05) return Math.PI / 2;
    let tip = 0;
    for (let i = 0; i < 2; i++) tip = Math.asin(THREE.MathUtils.clamp((lead - HT_BODY) / Math.min(back, head / Math.cos(tip)), 0, 1));
    return tip;
  }
  private placeHandTruck(L: TruckLayout, truck: Truck, lead: number, tip: number) {
    const [ax, az] = this.fromDriver(lead, 0);
    this.setTF(this.tools.handTruck, truck, ax, this.wheelGround(L, ax, az) + HT_WHEEL, az, this.drv[3], tip);
  }
  // The pallet jack on its steering wheel and fork rollers, its handle drawn back to the hands.
  // The forks pitch to rest on the highest ground under them, not just the ground at their tips:
  // across the bed's back edge, a kerb or the walk ramp's side they ride over the edge rather
  // than through it (and tips past the bed's walls, where the ground reads as the road, don't
  // pull them down into the floor).
  // Steered (the stop's path has it, crewpath.ts), it lies its own way, its handle swivelled to
  // the driver; otherwise straight out ahead of them.
  private placeJack(L: TruckLayout, truck: Truck, lead: number) {
    const ps = this.ps, steered = !Number.isNaN(ps.jx);
    const yaw = steered ? ps.jyaw : this.drv[3], c = Math.cos(yaw), s = Math.sin(yaw);
    const [ox, oz] = steered ? [ps.jx, ps.jz] : this.fromDriver(lead, 0), y0 = this.rollGround(L, ox, oz);
    let pitch = -Infinity;
    for (let x = JACK_TIP; x > 0.35; x -= 0.15) for (const side of JACK_FORKS) {
      const px = ox + c * x + s * side, pz = oz - s * x + c * side;
      pitch = Math.max(pitch, Math.atan2(this.rollGround(L, px, pz) - y0, x));
    }
    this.setTF(this.tools.palletJack, truck, ox, y0, oz, yaw, pitch);
    this.jackClear(L, truck);   // (an edge right ahead of the wheel, a kerb: lifted over it)
    // The handle: swivelled towards the driver (in the jack's frame, behind it is -x) and tipped
    // back to their hands, a forearm's length in front of them: the closer they stand, the more
    // upright, folded right up when they are at the jack's back, turning it on the spot.
    const dx = this.drv[0] - ox, dz = this.drv[2] - oz, lx = dx * c - dz * s, lz = dx * s + dz * c;
    const swivel = Math.hypot(lx, lz) > 0.1 ? THREE.MathUtils.clamp(Math.atan2(lz, -lx), -Math.PI / 2, Math.PI / 2) : 0;
    const out = Math.hypot(lx - JACK_PIVOT[0], lz) - JACK_HAND_AHEAD;
    this.jackHandle.rotation.set(0, swivel, Math.asin(THREE.MathUtils.clamp(out / JACK_HANDLE, JACK_UPRIGHT, JACK_TIPPED)) - pitch * Math.cos(swivel), "YZX");
  }
  // The pallet jack raised, if need be, so its forks are nowhere below the ground under them (on
  // the way between its rest and the hands, turning as it goes).
  private jackClear(L: TruckLayout, truck: Truck) {
    const o = this.tools.palletJack, inv = this.m4.copy(truck.root.matrixWorld).invert();
    o.updateMatrixWorld(true);
    let low = 0;
    for (let x = 0; x <= JACK_TIP + 0.04; x += 0.05) for (const side of JACK_FORKS) {
      const q = this.v.set(x, 0, side).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      low = Math.max(low, this.rollGround(L, q.x, q.z) - q.y);
    }
    if (low > 0) o.position.y += low;
  }
  // Taking a tool from its rest (or putting it back): from standing there upright (k 0) to in
  // the hands as placed (k 1), the handle of a jack swinging down with it.
  private restBlend(o: THREE.Object3D, truck: Truck, r: ToolRest, lift: number, k: number, jack: number) {
    this.v.set(r.at[0], r.at[1] + lift, r.at[2]).applyMatrix4(truck.root.matrixWorld);
    this.qa.setFromEuler(this.eu.set(0, truck.heading + r.yaw, 0, "YXZ"));
    o.position.lerpVectors(this.v, o.position, k);
    o.quaternion.slerpQuaternions(this.qa, o.quaternion.clone(), k);
    if (jack) { this.jackHandle.rotation.z = (r.tilt ?? 0) + (this.jackHandle.rotation.z - (r.tilt ?? 0)) * k; this.jackHandle.rotation.y *= k; }
  }
  // Both hands on a tool's handle (in the frame of `o`: at (x, y), `half` either side), as firmly as `w`.
  private toolGrips(o: THREE.Object3D, x: number, y: number, half: number, w: number) {
    o.updateMatrixWorld(true);
    this.gripL.set(x - 0.02, y, -half).applyMatrix4(o.matrixWorld);
    this.gripR.set(x - 0.02, y, half).applyMatrix4(o.matrixWorld);
    this.wL = this.wR = w;
  }
  // A load in the arms: in front of the chest (a long one across the body), the hands on its
  // sides near the body, or under its near edge when it's too wide to hold by the sides.
  // The trophy is held up over the head once the driver is clear of the box (TROPHY_RAISE), and in
  // front of the chest inside it, swung out ahead on the way between so it passes the face.
  private carryLoad(L: TruckLayout, truck: Truck, load: CarriedLoad, id: string, l: number, hh: number, w: number, turned: number) {
    if (id === "trophy") {
      const out = Math.max(L.bedRear - this.drv[0], Math.abs(this.drv[2]) - L.hw);
      const k = THREE.MathUtils.smoothstep(out, TROPHY_RAISE[0], TROPHY_RAISE[1]);
      this.putLoad(truck, load, 0.3 - 0.2 * k + 0.15 * Math.sin(Math.PI * k), 0.75 + 1.2 * k, 0, 0);
      this.gripsAt(load, 0, 0.06, Math.min(0.12, w / 2), 1, 1);
      return;
    }
    if (id === "envelope") { this.putLoad(truck, load, 0.42, 1.0, 0.12, 0); this.gripsAt(load, 0, hh / 2, 0, 0, 1); return; }
    if (BACK_CARRY.has(id)) {
      // On the back, as a coalman carries a hundredweight: lying up the stooped back (work bends
      // the body to BACK_BEND), its mouth over the shoulders, held by its top edge.
      const s = Math.sin(-BACK_BEND), c = Math.cos(-BACK_BEND), d = 0.34, off = 0.13 + w / 2;
      const cx = d * s - off * c, cy = HIP_Y + d * c + off * s;
      const [px, pz] = this.fromDriver(cx - s * hh / 2, 0);
      this.setTF(load.group, truck, px, this.drv[1] + cy - c * hh / 2, pz, this.drv[3], BACK_BEND);
      load.animate?.(this.time);
      this.gripsAt(load, w / 2 - 0.02, hh - 0.04, 0.13, 1, 1);
      this.onBack = true;
      return;
    }
    const across = heldAcross(load.size), depth = across ? w : l, span = across ? l : w;   // (a thin carton, a TV's, edgeways, by its sides)
    // By the sides if they're in reach, else under the near edge.
    const side = span / 2 + GLOVE, sides = side <= 0.45;
    // (A tall one lower: its top below the chin, or at the face if it's held from underneath.)
    const bottom = Math.max(0.15, sides ? Math.min(1.1 - hh / 2, CARRY_TOP - hh) : Math.min(Math.max(1.1 - hh / 2, CARRY_UNDER), CARRY_FACE - hh));
    this.putLoad(truck, load, 0.22 + depth / 2, bottom, 0, across ? turned : 0);
    // (In the driver's frame.)
    if (sides) this.gripsDriver(0.22 + Math.min(0.15, depth / 2), Math.max(bottom + Math.min(hh / 2, 0.3), Math.min(CARRY_HANDS, bottom + hh - 0.12)) - LOAD_BOB * this.walkBob, side);
    else this.gripsDriver(0.22 + 0.06, bottom - GLOVE + 0.01 - LOAD_BOB * this.walkBob, 0.28);
  }
  // A crate on its dolly (or a motorcycle on its wheels, walked beside on its left), on the ground
  // front and back, the hands on its near face (on the bike: on its bars).
  // Whether a crate on its dolly is pushed from its other end this carry: walked round it, left as
  // it was, an odd number of times since it was taken up (Chore.roundStill; half way round one).
  private pushFlipped(c: Chore, u: number) {
    let n = c.roundStill && u > 0.5 ? 1 : 0;
    for (let k = this.plan.indexOf(c) - 1; k >= 0 && this.plan[k].kind !== "fetch" && this.plan[k].kind !== "stow"; k--) if (this.plan[k].roundStill) n++;
    return n % 2 === 1;
  }
  private pushLoad(L: TruckLayout, truck: Truck, load: CarriedLoad, bike: boolean, flip = false) {
    const [l, hh, w] = load.size, yaw = this.drv[3] + (flip ? Math.PI : 0), f = flip ? -1 : 1;
    const ahead = bike ? BARS_AHEAD - (load.bars?.[0] ?? 0.36) : pushGap(hh) + l / 2, side = bike ? 0.38 : 0, half = bike ? 0.67 : l / 2 - 0.05;
    const [cx, cz] = this.fromDriver(ahead, side);
    // (Its wheels keep to the walk ramp while the driver is on it or up in the bed: a long one taken out of
    // a column at the side would otherwise be over the ramp's edge as it is turned down it.)
    const onRamp = L.loader === "ramp" && this.drv[1] > 0.1 && Math.abs(this.drv[2]) < RAMP_HW;
    // (The ground under its front and its back wheels, each averaged along its way, so it tips over the
    // bed's edge, onto the ramp's foot and up a kerb in one slow movement.)
    const at = (d: number) => {
      let y = 0;
      for (let k = -4; k <= 4; k++) { const [x, z] = this.fromDriver(ahead + d + k / 4 * ROLL_EVEN, side); y += this.rollGround(L, x, onRamp && x < L.bedRear ? THREE.MathUtils.clamp(z, 0.02 - RAMP_HW, RAMP_HW - 0.02) : z) / 9; }
      return y;
    };
    const yf = at(half), yb = at(-half), y = (yf + yb) / 2, pitch = Math.atan2(yf - yb, 2 * half);
    // (Its near face held in reach as it tips away down a slope: nearer the driver by half what it leans. A
    // bike's bars are kept as far ahead as on the level, whichever way it leans.)
    const gy = THREE.MathUtils.clamp(1.02 - (y - this.drv[1]) / 2, 0.25, hh - 0.06), near = Math.sin(pitch) * (bike ? load.bars?.[1] ?? 1.07 : gy / 2);
    this.setTF(load.group, truck, cx + Math.cos(this.drv[3]) * near, y, cz - Math.sin(this.drv[3]) * near, yaw, pitch * f);
    load.animate?.(this.time);
    // (A wheeled load: the left hand on the bars' near end, the right on their middle, both in front of the driver.)
    if (bike) { const [gx, gy, gz] = load.bars ?? [0.36, 1.07, 0.3]; this.gripsAt(load, gx, gy, gz, 1, 0); this.gripsAt(load, gx - 0.04, gy - 0.05, 0, 0, 1); return; }
    this.gripsAt(load, -f * (l / 2 + GLOVE), gy, f * Math.min(0.22, w / 2 - 0.04), 1, 1);   // (on its end nearer the driver, each hand on its own side)
  }
  // A drum (a tyre, a cheese) rolled on its rim ahead, turning as it goes, the hands on its top
  // behind the crown.
  private rollLoad(L: TruckLayout, truck: Truck, load: CarriedLoad, stowK: number) {
    const [l, hh] = load.size, rad = hh / 2, dist = this.ps.travel;   // (rolled by the ground covered, not by turning on the spot)
    const [cx, cz] = this.fromDriver(0.35 + l / 2, 0);
    this.setTF(load.group, truck, cx, this.rimGround(L, cx, cz, rad) + rad, cz, this.drv[3], -dist / rad);
    if (load.group.children[0]) load.group.children[0].position.y = -rad;
    load.animate?.(this.time);
    if (stowK < 0) this.rollGrips(load);
  }
  private rollGrips(load: CarriedLoad) {
    const [, hh, w] = load.size, rad = hh / 2, yaw = this.drv[3] + 0, gz = Math.min(0.16, w / 2 - 0.03);
    const p = load.group.position, a = 0.65, hx = -rad * Math.sin(a), hy = rad * Math.cos(a) + 0.04;
    // (The truck's heading plus the driver's yaw: the load group's own yaw, without its roll.)
    const H = load.group.rotation.y, fx = Math.cos(H), fz = -Math.sin(H), rx = Math.sin(H), rz = Math.cos(H);
    this.gripL.set(p.x + fx * hx - rx * gz, p.y + hy, p.z + fz * hx - rz * gz);
    this.gripR.set(p.x + fx * hx + rx * gz, p.y + hy, p.z + fz * hx + rz * gz);
    this.wL = this.wR = 1; void yaw;
  }
  // The driver's end of a team lift: both hands on the end of the load nearest the driver; the
  // worker's on the other end.
  private teamGrips(load: CarriedLoad, flip = false) {
    const [l, hh, w] = load.size, gy = Math.min(hh / 2, 0.65), gz = Math.min(0.22, w / 2 - 0.03);   // (its end, a hand either side of its middle)
    // (Between two, the load points at the driver (teamLoad), or away turned round; alone, it is
    // out ahead of them. The hands at its `e` end are those of someone facing it from there.)
    const e = this.mate.attached && !flip ? 1 : -1, x = l / 2 + GLOVE;
    load.group.updateMatrixWorld();
    const hands = (e: number, L: THREE.Vector3, R: THREE.Vector3) => { L.set(e * x, gy, e * gz).applyMatrix4(load.group.matrixWorld); R.set(e * x, gy, -e * gz).applyMatrix4(load.group.matrixWorld); return { L, R }; };
    hands(e, this.gripL, this.gripR); this.wL = this.wR = 1;
    if (this.mate.attached) this.gripMate = hands(-e, new THREE.Vector3(), new THREE.Vector3());
  }
  // A load set in the driver's frame (x ahead, its bottom y above the feet, z right), turned yaw.
  private putLoad(truck: Truck, load: CarriedLoad, x: number, y: number, z: number, yaw: number) {
    const [px, pz] = this.fromDriver(x, z);
    // (It goes most of the way up and down with the walk, so the step
    // brings the head nearer it by only what is left.)
    this.setTF(load.group, truck, px, this.drv[1] + y - LOAD_BOB * this.walkBob, pz, this.drv[3] + yaw, 0);
    this.headDrop = (1 - LOAD_BOB) * this.stepDrop;
    // (Its parts nodding in the hands are no reason to duck: the head clears the load at rest.)
    if (load.animate && !this.loadBox.has(load)) this.headInLoad(load, true);
    load.animate?.(this.time);
  }
  // Grips on a load, in its own frame: at (x, y), `half` either side; wl, wr: which hands.
  private gripsAt(load: CarriedLoad, x: number, y: number, half: number, wl: number, wr: number) {
    load.group.updateMatrixWorld();
    if (wl) { this.gripL.set(x, y, -half).applyMatrix4(load.group.matrixWorld); this.wL = wl; }
    if (wr) { this.gripR.set(x, y, half).applyMatrix4(load.group.matrixWorld); this.wR = wr; }
  }
  // Grips in the driver's frame (ahead, height above the feet, half apart).
  private gripsDriver(ahead: number, y: number, half: number) {
    for (const [g, s] of [[this.gripL, -1], [this.gripR, 1]] as const) {
      const [x, z] = this.fromDriver(ahead, s * half);
      g.set(x, this.drv[1] + y, z).applyMatrix4(this.truckM);
    }
    this.wL = this.wR = 1;
  }
  private truckM = new THREE.Matrix4();

  // Walk-on cargo follows the driver in a line, each animal in the driver's footsteps its own way
  // back (chores.ts herdBack) along the path they walk on this lead (alongTrail), those smoothed
  // over HERD_LOOK either side so it cuts a sharp corner as an animal on a lead does, facing the
  // way it goes, on the ground (or the walk ramp) under it, its legs walking as far as it goes.
  // Short of that far along the lead, it is straight back from where the lead starts, opposite
  // the way its first walk goes. Through a doorway (a fetch next to the lead), the animals walk
  // with the driver: out from where the driver turns round in there, on a pickup, and in as far as
  // the driver goes, on a drop, each out of sight once all of it is half a metre past the wall.
  // Stowing, after a lead (a pickup) each walks on from where the lead leaves it to where it rides
  // in the bed (chores.ts bedUnits), the first in deepest, and turns to face the front there, as
  // the bed shows it; before a lead (a drop), from there into the line the lead starts with,
  // turning round.
  private walkHerd(c: Chore, u: number, truck: Truck, stop: Stop) {
    const herd = this.herd, P = this.path;
    if (!herd || !P) return;
    const n = herd.animals.length, plan = this.plan, i = plan.indexOf(c);
    const isLead = (k: number) => k >= 0 && k < plan.length && plan[k].kind === "walk" && plan[k].item === "animal";
    const door = (k: number) => k >= 0 && plan[k].kind === "fetch" && !!plan[k].flip;
    // (The lead: this walk's run of them, or the one just before or after this chore; and when on
    // it. In a doorway's fetch, the driver is deepest in at its middle.)
    const now = P.starts[i] + u * c.len, mid = (k: number) => P.starts[k] + plan[k].len / 2;
    let k0 = i, k1 = i, T: number;
    if (isLead(i)) T = now;
    else if (isLead(i + 1)) { k0 = k1 = i + 1; T = door(i) ? Math.max(now, mid(i)) : P.starts[k0]; }
    else if (isLead(i - 1)) { k0 = k1 = i - 1; T = door(i) ? Math.min(now, mid(i)) : P.starts[k1] + plan[k1].len; }
    else return;
    while (isLead(k0 - 1)) k0--;
    while (isLead(k1 + 1)) k1++;
    // (Led out of a doorway, a fetch before it: from where the driver turns in there, and before
    // that straight back in through it, square to it.)
    const first = plan[k0], from = plan[k0 - 1], out = door(k0 - 1), T0 = out ? mid(k0 - 1) : P.starts[k0];
    const dir = from?.kind === "fetch" && from.face !== undefined ? [-Math.cos(from.face), Math.sin(from.face)] : [first.b![0] - first.a![0], first.b![2] - first.a![2]];
    const fetch = out ? from : door(k1 + 1) ? plan[k1 + 1] : null, spot = fetch ? this.spotFor(fetch) : null, wall = this.kerb ? 0.5 + this.kerb.mouth : 0;
    const L = layoutOf(truck);
    truck.root.updateMatrixWorld();
    // (How far the driver has walked along the lead by T, and a quarter second before: the animals
    // walk as far, their legs swinging with how fast.)
    let went = this.trailLength(P, T0, T), pace = THREE.MathUtils.clamp((went - this.trailLength(P, T0, T - 0.25)) / 0.25 / 0.6, 0, 1);
    const pickup = stop.kind === "pickup", spots = c.kind === "stow" ? bedUnits(L, truck.model, stop.cargo, stop.units, stop.slot ?? 0) : null;
    for (let k = 0; k < n; k++) {
      const back = herdBack(herd.animals[k].size[0], k);
      // (The footsteps smoothed over HERD_LOOK either side: the corners cut, as an animal on a
      // lead cuts them; facing along that, the way it goes.)
      const at = (b: number): [number, number] => {
        let sx = 0, sz = 0;
        for (let q = -3; q <= 3; q++) { const [px, pz] = this.alongTrail(P, T, T0, Math.max(0, b + q * HERD_LOOK / 3), dir); sx += px; sz += pz; }
        return [sx / 7, sz / 7];
      };
      let [lx, lz] = at(back), [ax, az] = at(back + 0.25), [bx, bz] = at(Math.max(0, back - 0.25)), fy = Math.atan2(-(bz - az), bx - ax);
      const bed = spots?.[pickup ? k : n - 1 - k];
      if (bed) {
        // (From F, facing yF, to G, facing yG: turning to the way there, walking it, turning to yG.)
        const [F, G, yF, yG] = pickup ? [[lx, lz], [bed[0], bed[2]], fy, 0] : [[bed[0], bed[2]], [lx, lz], 0, fy];
        const d = Math.hypot(G[0] - F[0], G[1] - F[1]), h = d > 0.2 ? Math.atan2(-(G[1] - F[1]), G[0] - F[0]) : yF;
        const off = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
        const turn = (a: number, b: number, w: number) => a + off(a, b) * THREE.MathUtils.smoothstep(w, 0, 1);
        // (The turn first takes up to a third of the stow, as far as it turns. Off the lead, a
        // pickup's goes on at its pace and eases to a stand; into one, a drop's sets off and stops.)
        const t0 = Math.abs(off(yF, h)) / Math.PI * 0.33, x = THREE.MathUtils.clamp((u - t0) / (0.85 - t0), 0, 1);
        const w = pickup ? 1 - (1 - x) * (1 - x) : THREE.MathUtils.smoothstep(x, 0, 1);
        lx = F[0] + (G[0] - F[0]) * w; lz = F[1] + (G[1] - F[1]) * w;
        fy = u < t0 ? turn(yF, h, u / t0) : u > 0.85 ? turn(h, yG, (u - 0.85) / 0.15) : h;
        went = d * w + k; pace = Math.min(1, 4 * Math.sin(Math.PI * Math.min(1, u / 0.9)));
      }
      if (spot && (lx - spot[0]) * Math.cos(fetch!.face ?? 0) - (lz - spot[2]) * Math.sin(fetch!.face ?? 0) > wall + 0.5 + herd.animals[k].size[0] / 2) continue;
      this.v.set(lx, this.ground(L, lx, lz), lz).applyMatrix4(truck.root.matrixWorld);
      herd.pose(k, this.v.x, this.v.y, this.v.z, truck.heading + fy, bed ? went : went - back, pace);
    }
    const lead = herd.animals[0].root;
    if (lead.visible) this.onTheMove(0, lead, herd.animals[0].size, herd.animals[0].size[1] * 0.7);
  }
  // How far the driver walks (m, along the ground) from T0 to T.
  private trailLength(P: NonNullable<Crew["path"]>, T0: number, T: number) {
    const last = P.x.length - 1, f = Math.min(last, Math.max(0, T * P.rate)), j0 = Math.min(last, Math.max(0, Math.ceil(T0 * P.rate)));
    const i0 = Math.floor(f), t = f - i0, i1 = Math.min(last, i0 + 1);
    let d = 0;
    for (let j = j0; j < i0; j++) d += Math.hypot(P.x[j + 1] - P.x[j], P.z[j + 1] - P.z[j]);
    return i0 >= j0 ? d + Math.hypot(P.x[i1] - P.x[i0], P.z[i1] - P.z[i0]) * t : 0;
  }
  // A point `back` behind the driver at time T along the way they have walked since T0 (truck
  // frame: x, z); short of that, on straight back from where they started, opposite `dir`.
  private alongTrail(P: NonNullable<Crew["path"]>, T: number, T0: number, back: number, dir: number[]): [number, number] {
    const last = P.x.length - 1, f = Math.min(last, Math.max(0, T * P.rate)), j0 = Math.min(last, Math.max(0, Math.ceil(T0 * P.rate)));
    const i0 = Math.floor(f), t = f - i0, i1 = Math.min(last, i0 + 1);
    let px = P.x[i0] + (P.x[i1] - P.x[i0]) * t, pz = P.z[i0] + (P.z[i1] - P.z[i0]) * t, d = 0;
    for (let j = i0; j >= j0; j--) {
      const qx = P.x[j], qz = P.z[j], seg = Math.hypot(px - qx, pz - qz);
      if (seg > 1e-6 && d + seg >= back) { const k = (back - d) / seg; return [px + (qx - px) * k, pz + (qz - pz) * k]; }
      d += seg; px = qx; pz = qz;
    }
    const dl = Math.hypot(dir[0], dir[1]) || 1;
    return [px - dir[0] / dl * (back - d), pz - dir[1] / dl * (back - d)];
  }

  // Rubber ducks drop off the crate along the way and stay where they land.
  private spillDucks(c: Chore, u: number, crate: THREE.Object3D) {
    const i = this.plan.indexOf(c);
    for (const mark of [0.3, 0.55, 0.8]) {
      const key = `${i}:${mark}`;
      if (u < mark || this.duckMarks.has(key)) continue;
      this.duckMarks.add(key);
      const dk = new THREE.Mesh(this.duckGeo, this.material);
      const a = (i * 7 + mark * 13) % 6.28;
      dk.position.set(crate.position.x + Math.cos(a) * 0.9, crate.position.y - 0.08, crate.position.z + Math.sin(a) * 0.9);
      dk.rotation.y = a * 2;
      this.scene.add(dk); this.ducks.push(dk);
    }
  }

  // Lift-gate platform height for a lowered amount (0 at bed level, 1 on the ground), matching Truck.
  // The height of a ship's disc in its tube.
  private discY(L: TruckLayout) { const T = this.tail!; return L.floor + (CURB_H - T.hover + TUBE.thick - L.floor) * T.disc; }
  // What a ship's tail stands by: a tube's disc, which grows with the opening in the level tail, in its place there (ship.ts
  // draws the tail and the glass), or the landing stage under the ramp's foot. The stage slides out
  // from under the deck, and is as long and as wide as the stop's walks in the street need.
  private shipProps(truck: Truck, stop: Stop) {
    const T = this.tail!, L = layoutOf(truck), M = truck.root.matrixWorld;
    truck.root.updateMatrixWorld();
    if (this.plan[0].level) return;
    if (T.hover) {
      const D = this.disc, th = Math.PI / 2 - petalTurn(T.petal), d = irisOut(tailLong(SPECS[truck.model].cargo!), L.bedRear - TUBE.x, T.iris);
      D.visible = T.iris > 0.01; D.scale.set(T.iris, 1, T.iris);
      D.position.set(L.bedRear - d * Math.cos(th), T.petal < 0.5 ? L.floor + d * Math.sin(th) : this.discY(L), 0).applyMatrix4(M);
      D.rotation.set(0, truck.heading, -th, "YXZ");
      return;
    }
    const k = this.kerbEdge;
    if (!k) return;
    if (this.stage?.plan !== this.plan) {
      if (this.stage) { this.stage.mesh.removeFromParent(); this.stage.mesh.geometry.dispose(); }
      const P = this.crewPath(truck, stop), foot = L.bedRear - L.rampRun, out = 1.9;   // (`out`: what is held reaches this far from the driver)
      let x0 = foot - 1.2, x1 = foot + 0.6, z0 = -PETAL_HW - 0.35;
      for (let i = 0; i < P.x.length; i++) {
        if (P.x[i] > foot || P.z[i] > k.z) continue;
        x0 = Math.min(x0, P.x[i] - out); z0 = Math.min(z0, P.z[i] - 0.8);
      }
      const b = new Batch(), n = Math.round((x1 - x0) / 0.7), w = (x1 - x0) / n;
      b.span(x0, -0.34, z0, x1, 0, k.z, 0xcfc4ad);
      b.span(x0 - 0.02, -0.4, z0 - 0.06, x1 + 0.02, -0.06, z0 + 0.1, 0xc9962f);
      for (let i = 0; i < n; i++) b.span(x0 + i * w, 0, z0, x0 + (i + 1) * w, 0.012, z0 + 0.3, i % 2 ? 0xf1ead8 : 0xb3261e);
      const mesh = b.build(this.material)!; this.scene.add(mesh);
      this.stage = { mesh, plan: this.plan, wide: k.z - z0 + 0.3 };
    }
    const { mesh, wide } = this.stage;
    mesh.visible = T.stage > 0;
    mesh.position.set(0, 0, (1 - T.stage) * wide).applyMatrix4(M); mesh.rotation.set(0, truck.heading, 0);
  }
  private gateY(L: TruckLayout, lowered: number) { return L.floor + (0.06 - L.floor) * ease(lowered); }

  // How a chore moves the truck's parts, at progress u (1 = done).
  private choreControls(c: Chore, u: number, k: { cab: number; otherCab: number; rear: number; ramp: number; gate: number; drop: number; leafL: number; leafR: number }, swap: boolean) {
    switch (c.kind) {
      case "climbDown": k.cab = u < 1 ? climbDoor(u * c.len, c.len, false, walksAway(this.plan)) : 0; break;
      case "climbUp": if (swap) k.otherCab = u < 1 ? climbDoor(u * c.len, c.len, true) : 0; else k.cab = u < 1 ? climbDoor(u * c.len, c.len, true) : 0; break;
      case "doorOpen": case "doorClose": k.rear = doorControl(c.kind, u); break;
      case "tailOpen": case "tailShut": if (c.fly?.on === "lock") k.rear = lockAt(u, c.kind === "tailShut").tail; else if (c.hover === null) k.rear = ease(c.kind === "tailOpen" ? u : 1 - u); break;
      case "rampOut": case "rampIn": k.ramp = rampControl(c.kind, u); break;
      case "gateOut": case "gateIn": {
        // (While the driver's hand is on the controls: out and then down, or up and then in.)
        const s = THREE.MathUtils.clamp((u * c.len - GATE_HAND) / (c.len - 2 * GATE_HAND), 0, 1), v = c.kind === "gateOut" ? s : 1 - s;
        k.gate = Math.min(1, v * 2); k.drop = Math.max(0, v * 2 - 1); break;
      }
      case "gateRide": k.drop = c.dir === "up" ? 1 - u : u; break;   // (eased by Truck and gateY)
      case "leafOpen": case "leafClose": { const a = leafAngle(c.kind === "leafOpen", u) / LEAF_OPEN; if ((c.leaf ?? 1) < 0) k.leafL = a; else k.leafR = a; break; }
    }
  }

  private applyTruck(truck: Truck, other: Truck | null, k: { cab: number; otherCab: number; rear: number; ramp: number; gate: number; drop: number; leafL: number; leafR: number }) {
    truck.cabDoor = k.cab; truck.rearDoor = k.rear; truck.ramp = k.ramp;
    truck.liftgate = k.gate; truck.liftgateDrop = k.drop; truck.trailerLeafL = k.leafL; truck.trailerLeafR = k.leafR;
    if (other) other.cabDoor = k.otherCab;
  }

  private turnTo(target: number, dt: number, lag = 0.2) {
    const tgt = this.yaw + wrapYaw(target - this.yaw);
    [this.yaw, this.yawV] = springStepCrew(this.yaw, this.yawV, tgt, 1 / lag, dt);
  }

  // Place the driver in a truck's frame (x forward, y up, z right).
  private place(truck: Truck, x: number, y: number, z: number, yaw: number) {
    truck.root.updateMatrixWorld();
    this.v.set(x, y, z).applyMatrix4(truck.root.matrixWorld);
    this.driver.root.position.copy(this.v);
    this.driver.root.rotation.set(0, truck.heading + yaw, 0);
  }

  // Hide the driver's head when the camera is looking out through their eyes. (longday.ts calls this
  // again just before drawing, with the camera where this frame has it: update runs before the
  // camera moves, so on its own it would go by wherever the last frame left the camera.)
  firstPerson(cam: THREE.Camera) {
    this.driver.root.updateWorldMatrix(true, false);   // (with its parents': the truck it sits in has moved since the last frame)
    this.v2.set(0, CHARACTER_HIP_Y + 0.74, 0).applyMatrix4(this.driver.root.matrixWorld);
    this.driver.headVisible = cam.position.distanceTo(this.v2) > 0.45;
  }
}
