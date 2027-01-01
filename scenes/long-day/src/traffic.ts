// Ambient traffic: cars, taxis, SUVs, pickups, vans, buses, a police car, an ice cream truck,
// other Ryder trucks and, in a coastal city, cable cars. Vehicles drive the same street paths
// as the truck (route.ts) one intersection at a time, stop for signals, queue behind whatever is
// in their lane, and pull into the inner lane to pass a stopped vehicle or to get out of the
// truck's way. The journey ignores traffic (so it stays deterministic and resumable); traffic
// yields to it instead. The kinds of vehicle are data (vehiclekinds.ts), and the vehicles are
// drawn by trafficview.ts, so traffic steps without the drawing code.
import * as THREE from "three@0.187.0";
import { Rng, hash2, pick } from "./rng.ts";
import { HOVER_TRAFFIC, VEHICLE_KINDS } from "./vehiclekinds.ts";
import type { VehicleKindSpec } from "./vehiclekinds.ts";
import { SPECS, TRAILER, truckExtents } from "./truckspec.ts";
import { KINGPIN_TO_AXLES } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { SIGNAL_CYCLE, signalCycle, signalsInStep, signalState } from "./signals.ts";
import type { SignalPreempt } from "./signals.ts";
import { CityPlan } from "./cityplan.ts";
import { angleDiff, outOfSight } from "./citygraph.ts";
import type { CityGraph } from "./citygraph.ts";
import { BLOCK } from "./grid.ts";
import { LANE_GAP, LANE_INNER, LANE_KERB, Path, STOP_BACK } from "./route.ts";
import type { Move, Pose, Route } from "./route.ts";
import { FIRM_BRAKE } from "./journey.ts";
import { SIM_DT } from "./sim.ts";

// A vehicle the clowns have lifted out of the town (clowns.ts), as traffic draws it, and where it is.
export interface LiftedCar { kind: string; color: number; model: TruckModel | null; len: number; width: number; id: number }
export interface LiftDraw { car: LiftedCar; x: number; y: number; z: number; h: number; roll: number; pitch: number }   // pitch: nose up, as a car in traffic is (trafficview.ts)
export interface Obstacle { x: number; z: number; r: number; still?: boolean; owner?: number; sweep?: boolean; vx?: number; vz?: number; body?: boolean; rider?: boolean }   // still: a truck parked in the lane (traffic passes it); owner: the vehicle's id; sweep: where the truck reversing into a bay will be; vx, vz: how it is moving (m/s: someone walking); body: the truck's own body (life.ts), parked or not; rider: a cyclist in the lane, whom a car stays behind however long that takes (vignettes.ts)

// A car a visit casts (visits.ts CarCast), as life.ts resolves it: `i` its place in the cast, `car`
// its kind (vehiclekinds.ts), `d` the dedge it is placed on and `before` how far short of that
// dedge's end, `way` the dedges its pinned moves take from there in turn, and `seed` what its colour
// is drawn from.
export interface CarPlace { i: number; car: string; d: number; before: number; way: number[]; stand: boolean; seed: number }

interface Car {
  kind: VehicleKindSpec; path: Path; s: number; v: number;
  next: Path | null;                   // the plan after this one, from its end (its move picked already): braked for ahead of time
  dodge: number; dodgeTarget: number; dodgeV: number; holdT: number;   // lateral shift into the inner lane (negative = left), and its rate
  stillT: number; committed: number; color: number; beyondT?: number;   // beyondT: s held at its line, on its green, by a light just past the junction   // committed: the signal (index on the path) it is going through
  stopFor: number;                     // the signal (index on the path) it is stopping for, -1: none
  blockedBy: number; slowT: number; pedT: number; acc: number;   // acc: current acceleration (eased)
  byTruck?: boolean;                   // whether the truck set its gap last step, stopping it short (waitsOnTruck)
  passId?: number; passT?: number;      // a car it was let through past out of a deadlock, and for how much longer
  clownHold?: boolean;                 // held where it stands for the clowns coming to carry it off (clowns.ts)
  stand?: boolean;                     // a cast car standing where it was placed for good, as one the clowns hold stands (visits.ts CarCast)
  // A cast car's pinned way (visits.ts CarCast moves): the dedge it takes at each junction in turn
  // from its first, way[wayAt] its path's. Past the last, it draws its moves as any car does.
  way?: number[]; wayAt?: number;
  held?: boolean;                      // holding at a junction's line last step (for a car with priority, or the way out blocked)
  truckHold?: boolean;                 // holding last step for the truck to go by (giveWay, landingWay)
  stopOk?: number;                     // the all-way stop it has stopped at and may now go on from
  // Its booking through the junction ahead (junction): the node and the approach, its place in the
  // order, its footprint (x, z every metre from 1 m short of the line), its conflict zones with
  // earlier bookings (each: that car's id and booking, where this car's middle is as its front
  // comes to the zone and as its back leaves, the same for the other) and where it is clear of it.
  bk?: { node: number; from: number; seq: number; pts: number[]; at?: number[]; zones: number[]; end: number; wide?: boolean; dodge?: number; turn?: boolean; also?: number[] } | null;   // wide: turning from the next lane over; dodge: how far over it booked from (below -1, the next lane over: a cable car on its tracks, a car passing); turn: it turns; also: the nodes on past it booked with it (the truck's, where their lines are inside this one: truckBook)
  gapT: number;                        // the gap (s) it wants in the bookings ahead before it goes, giving way
  waitFor?: number;                    // the car whose booking it is waiting short of a zone for (-1: none)
  passStill?: boolean;                 // passing something parked in its lane (last step)
  // Its driver (spawn): the time gap kept to the car ahead (s), the gap left standing behind it
  // (m), how hard it pulls away and how hard it likes to brake (m/s^2), and its pace (of the
  // vehicle's top speed). A cast car's are the middle of each (DRIVER_MID).
  dT: number; dS0: number; dA: number; dB: number; dV: number;
  lastO?: number; mergeUp?: boolean;   // the path's lane offset last step, and which way it last moved   // pedT: how long a pedestrian has held it up   // the vehicle it is held up close behind (-1: none, or not a vehicle), and how long it has crawled (< 0.5 m/s)
  x: number; z: number; h: number; px: number; pz: number; ph: number;   // pose now and one step ago
  yaw: number; pyaw: number;           // yaw is the heading its body is drawn at (steer), now and one step ago
  odo?: number; podo?: number;         // this is how far it has come (m), now and one step ago (a rig's stride follows it: whimsyvehicles.ts)
  cable: boolean; id: number; model: TruckModel | null;   // model: a Ryder truck's
}

const TRAFFIC_SPAWN = [70, 150], TRAFFIC_DESPAWN = 175;
const STUCK_GONE = 55;   // s a vehicle may stand before it is gone (longer than a red light lasts: signals.ts, five phases at most)
// A driver in the middle of each range spawn draws from: a cast car's.
const DRIVER_MID = { dT: 1.4, dS0: 2, dA: 1.8, dB: 2.4, dV: 1, gapT: 2 };
const CABLE_END = 18;   // m: how far short of its line's end a cable car stands, its middle
const CABLE_ROOM = 18;   // m: the room left behind a cable car at its line's end, where it crosses to the other track (carCircles)
const CABLE_LAYOVER = 8;   // s: how long a cable car stands at the end of its line before it turns round (turnRound)
const TRUCK_CUT_ROOM = 4;   // m: the least room a car leaves before the truck's nose, moving over in front of it (and a second and a half at its speed)
const TRUCK_ROOM = 0.1;   // m: the least a car's circles leave the truck's, moving (truckGap)
const TRUCK_LEVEL = 0.01;   // m: the most a step may close on the truck inside TRUCK_ROOM, or come into it, and still be taken, keeping level with it (drive, slidesBy)
const DROP_DEEP = 0.6;   // m: how deep inside a parked truck's circles a car is dropped (dropInside)
const SLIDE_LOOK = 6;     // m on along its way a car beside the truck may slide by it to come clear (slidesBy)
const LONG_LEN = 7, AXLE_AT = 0.3;   // a long vehicle's length (m), and its axles from its middle, of its length (chordAt)
const LAT_PER_V = 0.5;   // the most a vehicle moves across per metre it rolls on (about 27 degrees: drive)
const PASS_LAT = 0.45;   // how far across a car pulling out round something parked is judged to move per metre it rolls on (drive)
const HAIRPIN = 2.3;   // rad: a turn this sharp a car takes only where there is no other way (validMove)
const PANIC_BRAKE = 9;   // m/s^2: how hard a car brakes told to stop too late to (drive)
const PASS_ROOM = 3.5;   // m: how much further back a car stands behind something parked in its lane where the lanes are 3 m apart, and further by what wider ones take to cross (drive)
const YAW_OFF = 0.6;   // rad: the most a body is drawn turned from its lane's heading (steer)
const HELD_TURN = 0.08;   // rad: the most a car held in the inner lane turns square to the street in a step (drive, heldIn)
const CAR_STOP_PAUSE = 1.0;     // s a car stands at a stop sign's line before going on
const GIVE_WAY_GAP = 3.4;   // m between centre lines: closer than this, a car and the truck would touch (the truck's rear cuts its turns)

// A city's own traffic, if it has any: a themed city's (citytheme.ts), and in a flown town hover vehicles alone.
const ownTraffic = (plan: CityPlan) => (plan.flown ? HOVER_TRAFFIC : plan.style.theme?.traffic);

export class Traffic {
  private kinds = VEHICLE_KINDS;
  cars: Car[] = [];   // (read by its view, trafficview.ts)
  private pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  private rng = new Rng(0x7a4f);
  private rnd = this.rng.next;
  private nextId = 0;
  private byId = new Map<number, Car>(); private ignore: number[] = [];   // (step's, reused)
  readonly obstacles: Obstacle[] = [];      // this frame's vehicles, for pedestrians

  // Remove every vehicle (a new city, or the country).
  clear() {
    this.cars.length = 0; this.truckBk = null; this.truckCar = null; this.truckStillT = 0; this.truckYieldsAt = -1;
    this.obstacles.length = 0;
  }
  // A new city: no vehicles, and the random stream from the city's seed.
  reset(seed: number) { this.clear(); this.rng.s = seed >>> 0; this.nextId = 0; this.bookSeq = 0; }

  // (With what the last step left for the journey's next one to read before this steps again:
  // the truck's way, its booking car and its line, which truckZoneStop answers from, and the
  // vehicles' circles as the step drew them. The lookup by id is the step's, rebuilt.)
  save() {
    const T = this.truckPath, tc = this.truckCar;
    return { rng: this.rng.s, id: this.nextId, seq: this.bookSeq, truckBk: this.truckBk, truckStill: this.truckStillT, truckYields: this.truckYieldsAt, cars: this.cars.map((c) => ({ ...c, kind: c.kind.id, path: c.path.route, next: c.next?.route ?? null })),
      truckPath: T ? { ...T, path: T.path.route } : null, truckLine: this.truckLine, truckCar: tc ? { ...tc, kind: { ...tc.kind }, path: tc.path.route, next: null } : null,
      obstacles: this.obstacles };
  }
  load(o: ReturnType<Traffic["save"]>, plan: CityPlan) {
    this.rng.s = o.rng; this.nextId = o.id; this.bookSeq = o.seq; this.truckBk = o.truckBk; this.truckStillT = o.truckStill; this.truckYieldsAt = o.truckYields; this.truckCar = null;
    // (A saved null `next` is a dead end, no way on: drive.)
    this.cars = o.cars.map((c) => ({ ...c, yaw: c.yaw ?? c.h, pyaw: c.pyaw ?? c.ph, kind: this.kinds.find((k) => k.id === c.kind)!, path: new Path(plan.graph, c.path), next: c.next ? new Path(plan.graph, c.next) : null }));
    for (const c of this.cars) c.path.eval(c.s, this.pose);   // the path remembers its last lane offset
    const T = o.truckPath, tc = o.truckCar;
    this.truckPath = T ? { ...T, path: new Path(plan.graph, T.path) } : null;
    this.truckLine = o.truckLine;
    this.truckCar = tc ? { ...tc, path: this.truckPath?.path ?? new Path(plan.graph, tc.path) } as unknown as Car : null;
    this.obstacles.length = 0; this.obstacles.push(...o.obstacles);
    this.byId.clear();
    for (const c of this.cars) this.byId.set(c.id, c);
    if (this.truckCar) this.byId.set(-2, this.truckCar);
  }

  // `truck` is the truck's body as circles; `peds` the pedestrians. `density` scales how many.
  // One fixed step (the journey's), around `focus`; `prs` are the signals the truck has held.
  // The truck's own path and where it is on it (its rear axle), and how far its body reaches
  // ahead of and behind that, its trailer's angle and kingpin (a tractor's): it books junctions on
  // its way as any car (truckBook), its body's sweep through them.
  private truckPath: { path: Path; s: number; v: number; front: number; rear: number; yaw?: number; fw?: number; from?: number } | null = null;   // (from: where it comes into a flown town's lanes, still over or under them)
  // The truck arriving at the town's gate: the junction inside it, and the gate street.
  private truckGate: { node: number; street: number } | null = null;
  // The truck's way where it lands off a freeway exit ramp, sampled every 1.5 m (x, z pairs).
  private landing: number[] = [];
  private landingAt = 0;   // (where on the way the ramp meets the street)
  private landingS: number[] = [];
  private mailPath: Path | null = null;   // (the way itself, for air mail coming into a flown town's lanes: flight.ts)
  step(plan: CityPlan, simTime: number, prs: SignalPreempt[], focus: { x: number; z: number }, truck: Obstacle[], truckHeading: number, peds: Obstacle[], truckPath: { path: Path; s: number; v: number; front: number; rear: number; yaw?: number; fw?: number; from?: number } | null = null, truckGate: { node: number; street: number } | null = null, landing: { path: Path; s0: number; s1: number; at: number } | null = null, crossers: number[] = [], waiters: number[] = [], eye: { x: number; z: number; h: number } | null = null, cast: CarPlace[] | null = null) {
    this.truckPath = truckPath; this.truckGate = truckGate; this.crossers = crossers; this.waiters = waiters; this.eye = eye;
    // (Its body at each place on that way, from rear to nose along its heading every 1.5 m: pulling
    // out of a bay or off a ramp, its nose swings wide of the way its rear wheels take. landingS:
    // each point's place on the way.)
    this.landing.length = 0; this.landingS.length = 0;
    const fr = truckPath ? truckPath.front : 4, rr = truckPath ? truckPath.rear : -4;
    if (landing) for (let a = landing.s0; a <= Math.min(landing.s1, landing.path.length); a += 1.5) {
      landing.path.peek(a, this.gw0);
      const fx = Math.cos(this.gw0.h), fz = -Math.sin(this.gw0.h);
      for (let b = rr; b <= fr + 0.01; b += 1.5) { this.landing.push(this.gw0.x + fx * b, this.gw0.z + fz * b); this.landingS.push(a); }
    }
    this.landingAt = landing ? landing.at : 0; this.mailPath = landing?.path.route.climb ? landing.path : null;
    this.sweep.length = 0;
    for (const o of truck) if (o.sweep) this.sweep.push(o);
    // (The truck about to turn within 70 m: to the left (1), moving over into the inner lane for
    // it, or the right (-1), swinging its rear across the kerb lane. The next turn on its way.)
    this.truckTurn = 0;
    if (truckPath) for (const tn of truckPath.path.nodes) if (tn.sOut > truckPath.s) { if (tn.sLine - truckPath.s < 70 && tn.move !== "S") this.truckTurn = tn.move === "L" ? 1 : -1; break; }
    const dt = SIM_DT;
    for (const c of this.cars) { c.px = c.x; c.pz = c.z; c.ph = c.h; c.pyaw = c.yaw; c.podo = c.odo ?? 0; }
    // Despawn far vehicles; top up near the truck. (Never where it would be seen going: a far one
    // still in sight down a long street goes once it is out of sight, past the view distance at most.)
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i], far = Math.hypot(c.x - focus.x, c.z - focus.z);
      if (far > TRAFFIC_DESPAWN && this.unseen(plan.graph, c)) this.cars.splice(i, 1);
      // (And one stuck for good, in a knot of traffic nothing undoes: gone, turned off somewhere,
      // once it is out of sight. In sight it stands on in the knot.)
      else if (c.stillT > STUCK_GONE && this.unseen(plan.graph, c)) this.cars.splice(i, 1);
    }
    // (The visit's cast cars due, each where it fits: castPlaced lists those placed, by their place
    // in the cast, and one that does not fit yet is tried again the next step.)
    this.castPlaced.length = 0;
    if (cast) for (const P of cast) if (this.castCar(plan, P, simTime, prs, truck)) this.castPlaced.push(P.i);
    const bx = Math.floor(focus.x / BLOCK), bz = Math.floor(focus.z / BLOCK);
    const d = plan.district(bx, bz);
    const want = d === "downtown" ? 30 : d === "commercial" ? 26 : d === "residential" ? 15 : 12;
    // (Counting only those within reach: far ones kept on in sight down a long street aren't round
    // the truck, and mustn't stop it being topped up.)
    let near = 0;
    for (const c of this.cars) if (Math.hypot(c.x - focus.x, c.z - focus.z) <= TRAFFIC_DESPAWN) near++;
    for (let tries = 0; tries < 3 && near < want; tries++) { const n = this.cars.length; this.spawn(plan, focus, truck, simTime, prs, peds, eye); if (this.cars.length > n) near++; }
    // Drive.
    this.obstacles.length = 0;
    for (const c of this.cars) this.carCircles(c, this.obstacles);
    // (The lookup and the deadlock answers are reused from step to step: seeks replay thousands.)
    const byId = this.byId, ignore = this.ignore;
    byId.clear();
    for (const c of this.cars) byId.set(c.id, c);
    ignore.length = this.cars.length;
    // (Once let through, a car goes on ignoring that one car for 4 s: else, moving, it is no
    // longer stuck behind it, the ring is broken, it stops again and is stuck for good.)
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i], b = this.deadlockBlocker(c, byId);   // from last step's state, before anyone moves
      // (Or until the two are 3 m clear of each other, ends to ends: past each other, it no longer
      // needs to. Measured from their middles plus half their lengths: a bus and a box truck nose
      // to nose are 11 m apart middle to middle.)
      if (b >= 0) { c.passId = b; c.passT = 4; }
      else if ((c.passT ?? 0) > 0) { const o = byId.get(c.passId!); c.passT = o && Math.hypot(o.x - c.x, o.z - c.z) < (c.kind.len + o.kind.len) / 2 + 3 ? c.passT! - dt : 0; }
      ignore[i] = b >= 0 ? b : (c.passT ?? 0) > 0 ? c.passId! : -1;
    }
    // (The bookings by node, as they stand: in their order.)
    this.booked.clear();
    const bks = this.bks; bks.length = 0;
    for (const c of this.cars) if (c.bk) bks.push(c);
    bks.sort(Traffic.bySeq);
    for (const c of bks) this.listAt(c.bk!.node).push(c);
    this.truckBook(plan.graph, simTime, plan.seed, prs);
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (c.clownHold || c.stand) { c.v = 0; c.acc = 0; c.stillT = 0; c.blockedBy = -1; c.slowT = 0; } else this.drive(c, dt, plan, simTime, prs, truck, truckHeading, peds, i, ignore[i]); }
  }


  // A vehicle drawn at random round `focus` and placed where it fits (fits), or none this time. Its
  // draws keep their order: where and what (drawPlace), its way on (planOn) and its driver.
  private spawn(plan: CityPlan, focus: { x: number; z: number }, truck: Obstacle[], simTime: number, prs: SignalPreempt[], peds: Obstacle[], eye: { x: number; z: number; h: number } | null) {
    const G = plan.graph, at = this.drawPlace(plan, focus);
    if (!at) return;
    const fit = this.fits(G, at.route, at.kind, simTime, plan.seed, prs, { truck, peds, eye });
    if (!fit) return;
    const next = this.planOn(G, fit.path, at.cable, fit.path.endA);
    // (Not on a way that leads nowhere, nor on into one: it would only drive on into sight and stand
    // at its end. A cable car, at the end of its line, turns round: turnRound.)
    if (!at.cable && (!next || !this.wayOn(G, next.endEdge, at.cable, 1))) return;
    const r = this.rnd, kind = at.kind;
    const color = kind.colors ? pick(r, kind.colors) : 0xffffff;
    // The driver: one number for how bold, and a little of each on its own.
    const bold = r(), mix = (a: number, b: number) => a + (b - a) * (0.7 * bold + 0.3 * r());
    const big = kind.len > 7;   // (a bus or truck: steady, whoever drives it)
    const dT = mix(1.8, 1.0), dS0 = mix(2.6, 1.6), dA = big ? 1.1 : mix(1.3, 2.4), dB = big ? 1.6 : mix(1.8, 3.0), dV = mix(0.88, 1.08), gapT = mix(3.4, 1.8);
    const model: TruckModel | null = kind.id === "ryder" ? (r() < 0.5 ? "box16" : "box26") : null;
    const odo = kind.rig ? r() * 10 : 0;   // (a rig starts part way through its stride, the same at its first draw)
    this.place({ kind, path: fit.path, next, v: fit.v, cable: at.cable, color, model, odo, dT, dS0, dA, dB, dV, gapT });
  }
  // Where a vehicle drawn round `focus` would go, and what it is: a random point 70 to 150 m off, the
  // nearest of the city's streets to it, one way or the other, 15 to 50 m short of the node it runs
  // to, and its move there; or null where the draw leads nowhere.
  private drawPlace(plan: CityPlan, focus: { x: number; z: number }): { kind: VehicleKindSpec; cable: boolean; route: Route } | null {
    const r = this.rnd;
    const ang = r() * Math.PI * 2, dist = TRAFFIC_SPAWN[0] + r() * (TRAFFIC_SPAWN[1] - TRAFFIC_SPAWN[0]);
    const px = focus.x + Math.cos(ang) * dist, pz = focus.z + Math.sin(ang) * dist;
    // (A cable car goes onto the nearest street with tracks.)
    const G = plan.graph, fwd = r() < 0.5, before0 = 15 + r() * 35;
    let kind = this.pickKind(plan);
    let cable = false;
    if (plan.style.cableCar && r() < 0.25 && this.count("cablecar", focus) < 2) { kind = this.kinds.find((k) => k.id === "cablecar")!; cable = true; }
    if (!kind || this.count(kind.id) >= kind.cap) return null;
    const sid = nearestStreet(G, px, pz, cable);
    // Only on the city's own streets (none out of town).
    if (sid < 0 || !G.streets[sid].inCity) return null;
    const d = sid * 2 + (fwd || G.streets[sid].oneway ? 0 : 1), before = Math.min(before0, G.streets[sid].len - 6);
    if (before < 8) return null;
    const mv = this.validMove(G, d, cable);
    if (mv < 0) return null;
    return { kind, cable, route: { d, before, edges: [mv], after: this.planEnd(G, mv, cable), through: true } };
  }
  // How far along dedge mv a plan ends: half its length at most, where the next plan picks up, short of
  // the corner after it, leaving that turn its room. A cable car on its line's last street goes on to the
  // line's end.
  private planEnd(G: CityGraph, mv: number, cable: boolean) {
    const len = G.faceLen(mv);
    return cable && !this.wayOn(G, mv, true, 1) ? Math.max(len / 2, len - CABLE_END) : Math.min(30, len / 2);
  }
  // Whether a vehicle of `kind` fits on route r now, and the path and the speed it starts at; null
  // where it does not. A drawn one keeps 14 m from everything, is out of the truck's sight (`eye`),
  // clear of anyone in the road, and far enough short of its first junction's line to stop there.
  // A cast one (o.cast) needs only room for its body, and starts standing where it could not stop
  // in time (o.stand: standing in any case).
  private fits(G: CityGraph, route: Route, kind: VehicleKindSpec, simTime: number, seed: number, prs: SignalPreempt[], o: { truck: Obstacle[]; peds: Obstacle[]; eye: { x: number; z: number; h: number } | null; cast?: boolean; stand?: boolean }): { path: Path; v: number } | null {
    const path = new Path(G, route), P = this.pose;
    path.eval(0, P);
    if (o.cast) {
      // (Its body's circles clear of the truck's and every vehicle's.)
      const fx = Math.cos(P.h), fz = -Math.sin(P.h), R = circleRow(kind.len, kind.width), C = this.castC;
      C.length = 0;
      for (const c of this.cars) this.carCircles(c, C);
      for (let i = 0; i < R.n; i++) {
        const q = -R.e + R.d * i, x = P.x + fx * q, z = P.z + fz * q;
        for (const b of o.truck) if (Math.hypot(b.x - x, b.z - z) < b.r + R.r) return null;
        for (const b of C) if (Math.hypot(b.x - x, b.z - z) < b.r + R.r) return null;
      }
    } else {
      // Not on top of anything.
      for (const b of o.truck) if (Math.hypot(b.x - P.x, b.z - P.z) < 14) return null;
      for (const b of this.obstacles) if (Math.hypot(b.x - P.x, b.z - P.z) < 14) return null;
      for (const c of this.cars) if (Math.hypot(c.x - P.x, c.z - P.z) < 14) return null;
      // Nor where it would be seen appearing: nose, middle or tail.
      if (o.eye && !vehicleUnseen(G, o.eye, P.x, P.z, P.h, kind.len, kind.width)) return null;
      // (Nor on anyone in the road, nor just short of someone crossing it.)
      const fx = Math.cos(P.h), fz = -Math.sin(P.h);
      for (const b of o.peds) { const dx = b.x - P.x, dz = b.z - P.z, a = dx * fx + dz * fz; if (a > -8 && a < 14 && Math.abs(dx * fz - dz * fx) < 4) return null; }
      for (let i = 0; i < this.crossers.length; i += 4) if (segDist(P.x, P.z, this.crossers[i], this.crossers[i + 1], this.crossers[i + 2], this.crossers[i + 3]) < 16) return null;
    }
    // Short of a light that isn't green: not past its stop line, and stopped there if it is too
    // close to stop from speed.
    let v = o.stand ? 0 : kind.vmax * 0.7;
    // (No faster than it can stop from, 6 m short of the first junction's line: it may have to
    // give way there, to a car already crossing.)
    // (Nor too close to it to stop: never past its line, in the junction, unbooked. A cast one
    // stands there.)
    const n0 = path.nodes[0];
    if (n0 && n0.sLine - 0.8 - kind.len / 2 < 6) { if (!o.cast) return null; v = 0; }
    if (n0) v = Math.min(v, Math.sqrt(9 * Math.max(0, n0.sLine - 0.8 - kind.len / 2 - 6)));
    const sg = path.signals[0];
    if (sg && signalState(G.nodes[sg.node], sg.phase, simTime, seed, prs) !== "green") {
      const dist = sg.sLine - 0.8 - kind.len / 2;
      if (dist < 0.5 && !o.cast) return null;
      if (dist < v * v / 9 + 1) v = 0;
    }
    return { path, v };
  }
  private castC: Obstacle[] = [];   // (fits's, reused)
  readonly castPlaced: number[] = [];   // (the cast cars the last step placed, by their place in the cast)
  // Cast car P placed on its dedge, if it fits there now: whether it was. Its kind must drive in this
  // city, as the drawn traffic's kinds do. Its move at its first junction is its way's first, or
  // drawn as any car's where its way pins none. It draws nothing from the traffic's stream for itself:
  // its colour comes from its seed, and its driver is the middle one.
  private castCar(plan: CityPlan, P: CarPlace, simTime: number, prs: SignalPreempt[], truck: Obstacle[]): boolean {
    const G = plan.graph, kind = this.kinds.find((k) => k.id === P.car);
    if (!kind) throw new Error(`cast car ${P.car}: no such kind (${this.kinds.map((k) => k.id).join(", ")})`);
    const own = ownTraffic(plan), cable = kind.id === "cablecar";
    if (cable ? !plan.style.cableCar : !(own ? own[kind.id] ?? 0 : kind.weight) || (kind.id === "icecream" && plan.style.id === "port"))
      throw new Error(`cast car ${P.car}: none drives in a ${plan.style.id} town`);
    const mv = P.way[0] ?? this.validMove(G, P.d, cable);
    if (mv < 0) throw new Error(`cast car ${P.car}: no way on from street ${P.d >> 1}`);
    const route: Route = { d: P.d, before: P.before, edges: [mv], after: Math.min(30, G.faceLen(mv) / 2), through: true };
    const fit = this.fits(G, route, kind, simTime, plan.seed, prs, { truck, peds: [], eye: null, cast: true, stand: P.stand });
    if (!fit) return false;
    const next = this.planOn(G, fit.path, cable, fit.path.endA, P.way[1]);
    const color = kind.colors ? kind.colors[Math.floor(hash2(P.seed, 1) * kind.colors.length)] : 0xffffff;
    const model: TruckModel | null = kind.id === "ryder" ? (hash2(P.seed, 2) < 0.5 ? "box16" : "box26") : null;
    this.place({ kind, path: fit.path, next, v: fit.v, cable, color, model, odo: 0, ...DRIVER_MID, ...(P.stand ? { stand: true } : {}), ...(P.way.length ? { way: P.way } : {}) });
    return true;
  }
  // A vehicle onto its path, where fits found room for it (its pose there in this.pose).
  private place(c: { kind: VehicleKindSpec; path: Path; next: Path | null; v: number; cable: boolean; color: number; model: TruckModel | null; odo: number; dT: number; dS0: number; dA: number; dB: number; dV: number; gapT: number; stand?: boolean; way?: number[] }) {
    const P = this.pose;
    this.cars.push({ ...c, s: 0, dodge: c.cable ? -LANE_GAP : 0, dodgeTarget: c.cable ? -LANE_GAP : 0, dodgeV: 0, holdT: 0, stillT: 0, committed: -1, stopFor: -1, blockedBy: -1, slowT: 0, pedT: 0, acc: 0,
      x: P.x, z: P.z, h: P.h, px: P.x, pz: P.z, ph: P.h, yaw: P.h, pyaw: P.h, id: this.nextId++, podo: c.odo, ...(c.way ? { wayAt: 0 } : {}) });
  }
  // How many of kind `id` there are (within TRAFFIC_DESPAWN of `near`, if given: not far ones kept on
  // in sight down a long street).
  private count(id: string, near: { x: number; z: number } | null = null) { let n = 0; for (const c of this.cars) if (c.kind.id === id && (!near || Math.hypot(c.x - near.x, c.z - near.z) <= TRAFFIC_DESPAWN)) n++; return n; }
  private pickKind(plan: CityPlan): VehicleKindSpec | null {
    const own = ownTraffic(plan), w = (k: VehicleKindSpec) => own ? own[k.id] ?? 0 : k.weight;   // (a themed city's own traffic: citytheme.ts)
    const pool = this.kinds.filter((k) => w(k) > 0 && (k.id !== "icecream" || plan.style.id !== "port"));
    let t = this.rnd() * pool.reduce((a, k) => a + w(k), 0);
    for (const k of pool) { if ((t -= w(k)) < 0) return k; }
    return pool[0] ?? null;
  }
  // Where car c is to wait for the truck coming in at the town's gate, its way on not yet known (an
  // s on its path), or null: at the line of the junction inside the gate, on every approach but the
  // gate street's. (Elsewhere the truck is in the junction bookings, as any car.)
  private giveWay(c: Car): number | null {
    const gate = this.truckGate;
    if (!gate) return null;
    // (The node next on its path, or, past the last, on the next path planned: one coming up fast
    // on a junction just round from where its path ends must see it in time to stop. `off` is
    // where that path starts on this one's s.)
    let n = this.nextNode(c), off = 0;
    if (!n && c.next) { const m = c.next.nodes[0]; if (m && c.path.length + m.sLine - c.s <= 30) { n = m; off = c.path.length; } }
    if (!n) return null;
    return n.node === gate.node && (n.from >> 1) !== gate.street ? off + n.sLine : null;
  }
  private gw0: Pose = { x: 0, z: 0, h: 0, k: 0 }; private gw1: Pose = { x: 0, z: 0, h: 0, k: 0 }; private gwS: Pose = { x: 0, z: 0, h: 0, k: 0 };
  // Whether car c's body a little further on along its way (2 m, or 0.8 s at its speed; moved over
  // as it is) would come closer to obstacle o than it is now and touch it: its tail swinging out
  // round a turn into something beside it. (That pose is kept while c stands where it is, moved
  // over as far: standing, it may still move over, and the pose from before it did then stops it.)
  private swId = -1; private swS = NaN; private swP: Path | null = null; private swOk = false; private swHold = false; private swD = 0; private swC = NaN;
  private gwO: Pose = { x: 0, z: 0, h: 0, k: 0 };
  // (`hold` says the car holds the inner lane against its path easing it back to the kerb lane, as
  // the merge hold in drive does. Where it will be is then moved over by as much as the path eases it.)
  // (A car already in the inner lane as its path eases over into it is moved back by as much as the
  // path moves over and kept square to the street, as intoInner in drive does. Judged along the
  // path's angled heading, a Ryder level with the truck at a drop took its tail for one swinging into
  // the truck's back and stood beside it for the whole drop.)
  private swingsInto(c: Car, o: Obstacle, half: number, hold = false): boolean {
    if (this.swId !== c.id || this.swS !== c.s || this.swP !== c.path || this.swHold !== hold || this.swC !== c.dodge) {
      this.swId = c.id; this.swS = c.s; this.swP = c.path; this.swHold = hold; this.swC = c.dodge;
      const b = c.s + Math.max(2, c.v * 0.8);
      this.swOk = true; this.swD = c.dodge;
      if (b <= c.path.length) {
        const D = this.chordAt(c, c.path, b);
        c.path.peek(b, this.gwS);
        if (hold) { const o1 = c.path.peekOffset; if (o1 > c.path.lastOffset) { this.swD -= o1 - c.path.lastOffset; this.gwS.h = c.path.peekLineH; } }
        else { const o1 = c.path.peekOffset, o0 = c.path.lastOffset; if (!c.cable && o1 < o0 && c.dodge < -0.1 && c.dodge + o0 <= LANE_INNER + 0.05) { this.swD = Math.min(0, c.dodge + (o0 - o1)); this.gwS.h = c.path.peekLineH; } }
        this.gwS.x += D.x; this.gwS.z += D.z; this.gwS.h += D.h;
      } else if (c.next && b - c.path.length <= c.next.length) { const D = this.chordAt(c, c.next, b - c.path.length); c.next.peek(b - c.path.length, this.gwS); this.gwS.x += D.x; this.gwS.z += D.z; this.gwS.h += D.h; }
      else this.swOk = false;
    }
    if (!this.swOk) return false;
    // (Its body, a rectangle, from o's middle: within o's radius. Corners and all: a long vehicle's
    // back corner is what swings out.)
    const q = this.gwS, r = Math.min(o.r, 1.3) + 0.1, hw = c.kind.width / 2;
    const dNext = boxDist(o.x, o.z, q.x + Math.sin(q.h) * this.swD, q.z + Math.cos(q.h) * this.swD, q.h, half, hw);
    return dNext < r && dNext < boxDist(o.x, o.z, c.x, c.z, c.h, half, hw) - 0.02;
  }
  // The node car c's path comes to next, within 30 m and its line not yet crossed, or null.
  // (`past`: how far past its line the car may be and the node still count.)
  private nextNode(c: Car, past = 0.5) {
    for (const n of c.path.nodes) if (c.s <= n.sLine + past && n.sLine - c.s <= 30) return n;
    return null;
  }
  // Where car c is to wait for the truck landing off an exit ramp or pulling out of a dock bay (an
  // s, as giveWay's), or null: short of the first point in its next 35 m (on along its next path
  // too) within its half width and 1.5 m of the truck's body anywhere on its way there. A car
  // already on that way 3 m past the landing, going its way (ahead of the truck on it), carries on;
  // one beside the foot, short of it, waits where it is.
  private landingWay(c: Car, half: number): number | null {
    const P = this.landing;
    if (!P.length) return null;
    // (On the street past where the ramp meets it, ahead of the truck and going its way, in its lane
    // or the next: it carries on. Stopping there would stop it in the truck's way.)
    let best = Infinity, bi = -1;
    for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(P[i] - c.x, P[i + 1] - c.z); if (d < best) { best = d; bi = i / 2; } }
    // (Past the foot by 3 m at least: one coming up the street to it isn't ahead of the truck yet.
    // Going its way: as the way runs there.)
    if (best < GIVE_WAY_GAP + 1.5 && this.landingS[bi] >= this.landingAt + 3 && P.length >= 4) {
      if (this.mailPath && Math.cos(this.mailPath.peek(this.landingS[bi], this.gw1).h - c.h) > 0.7) return null;
      let k2 = bi; while (k2 + 1 < this.landingS.length && this.landingS[k2 + 1] === this.landingS[bi]) k2++;
      const k = Math.min(k2, P.length / 2 - 2) * 2, wx = P[k + 2] - P[k], wz = P[k + 3] - P[k + 1];
      if (wx * Math.cos(c.h) - wz * Math.sin(c.h) > 0) return null;
    }
    // (Nowhere near it: no point in its next 35 m can come within GIVE_WAY_GAP + 1.5 of the way.)
    if (best > 35 + GIVE_WAY_GAP + 1.5) return null;
    // (On along its next path past this one's end: the way may cross just round the corner.)
    for (let b = c.s + half; b <= c.s + 35; b += 1.5) {
      if (b <= c.path.length) c.path.peek(b, this.gw1);
      else if (c.next && b - c.path.length <= c.next.length) c.next.peek(b - c.path.length, this.gw1);
      else break;
      let near = false;
      // (Clear of its body by the car's half width and 1.5 m: a car turning in to run alongside its
      // way meets it at a slant, and stopped 2 m short along its own way would still be beside it.)
      const w = 1.25 + c.kind.width / 2 + 1.5;
      for (let i = 0; i < P.length && !near; i += 2) near = Math.hypot(P[i] - this.gw1.x, P[i + 1] - this.gw1.z) < w;
      // (b is where c's middle would be on the truck's way: c is to stop with its front 2 m short
      // of that point, so its "line", as giveWay's, 1.2 m short: the caller stops it 0.8 m and
      // half a length further back.)
      if (near) return b - 1.2;
    }
    return null;
  }
  // ---- junction bookings -----------------------------------------------------------------------
  // Each car books its way through a junction before it crosses the line: its path from the line
  // to past the far mouth, as a footprint (centre-line points every metre and its width). Where
  // that footprint comes within touching distance of an earlier booking's, the two share a
  // conflict zone, and the later booking waits short of the zone until the earlier car has left
  // it. The order of bookings is the order of right of way, so no two cars wait on each other.
  // Who books when is the rules of the road: a car with right of way (straight or right on a
  // green, on round a roundabout) books on its approach; one that must give way (a left turn on
  // a green, at a stop sign once stopped, joining a roundabout, at an unmarked junction) books at
  // its line once the bookings ahead of it leave it a gap, and waits there until then.
  // The node ahead of car c it is to book or has booked (not yet cleared): on its path, or on the
  // next one, planned already (`off`: where that path starts on this one's s); rel is c's middle
  // from its line.
  private nodeAhead(c: Car): { n: Path["nodes"][number]; P: Path; off: number; rel: number } | null {
    const half = c.kind.len / 2;
    for (const n of c.path.nodes) if (c.s <= n.sOut + half + 3) return n.sLine - c.s <= 45 ? { n, P: c.path, off: 0, rel: c.s - n.sLine } : null;
    if (c.next) for (const n of c.next.nodes) { const off = c.path.length; return off + n.sLine - c.s <= 45 ? { n, P: c.next, off, rel: c.s - off - n.sLine } : null; }
    return null;
  }
  // Where an owner of a booking is now, from its line (Infinity: gone on past it, onto a later path).
  private relOf(o: Car): number {
    const b = o.bk!;
    for (const n of o.path.nodes) if (n.node === b.node && n.from === b.from) return o.s - n.sLine;
    if (o.next) for (const n of o.next.nodes) if (n.node === b.node && n.from === b.from) return o.s - o.path.length - n.sLine;
    return Infinity;
  }
  // A footprint: P's centre line from 1 m short of the line to 2 m past the far mouth, every
  // metre (x, z pairs; the i-th is i - 1 m from the line).
  // (Moved over out of its lane (dodge, negative to the left), from where it is: easing back over
  // the first 12 m, `ease`; or not, staying there: a car going straight on, a cable car on its tracks.)
  private footprint(P: Path, n: Path["nodes"][number], dodge = 0, ease = true): number[] {
    const pts: number[] = [];
    for (let s = n.sLine - 1, i = 0; s <= Math.min(n.sOut + 2, P.length); s += 1, i++) {
      P.peek(s, this.gw0);
      const d = ease ? dodge * Math.max(0, 1 - i / 12) : dodge;
      pts.push(cm(this.gw0.x + Math.sin(this.gw0.h) * d), cm(this.gw0.z + Math.cos(this.gw0.h) * d));
    }
    return pts;
  }
  // The conflict zone of two footprints (half lengths and widths), or null: [where A's middle is
  // when its front comes to the zone, where its back leaves it, the same for B], from each line.
  // (A body sweep, the truck's (truckSweep), has `at`: where its middle is, from the line, as it
  // covers each point. Its half width then is its body's; its length is in the points.)
  private zone(A: number[], ha: number, wa: number, B: number[], hb: number, wb: number, atA?: number[], atB?: number[]): number[] | null {
    // (With room to spare: a car stopped at the edge of one isn't in the other's way. And more for
    // a long vehicle, whose back wheels cut inside its front's way round a turn; a sweep has that
    // in it already, and wants only a little for the gaps between its points.)
    if (atA) ha = 0;
    if (atB) hb = 0;
    const near = (wa + wb) / 2 + 0.8 + 0.08 * Math.max(ha, hb) * 2 + (atA || atB ? 0.3 : 0);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < A.length; i += 2) for (let j = 0; j < B.length; j += 2) {
      const dx = A[i] - B[j], dz = A[i + 1] - B[j + 1];
      if (dx > near || dx < -near || dz > near || dz < -near || dx * dx + dz * dz > near * near) continue;
      const ia = atA ? atA[i / 2] : i / 2 - 1, jb = atB ? atB[j / 2] : j / 2 - 1;
      if (ia < a0) a0 = ia; if (ia > a1) a1 = ia; if (jb < b0) b0 = jb; if (jb > b1) b1 = jb;
    }
    return a0 === Infinity ? null : [a0 - ha, a1 + ha, b0 - hb, b1 + hb];
  }
  // Seconds for a car going v to cover d metres, pulling away at 2 m/s^2 up to 7 m/s (or its speed).
  private static tTravel(d: number, v: number): number {
    if (d <= 0) return 0;
    const A = 2, vc = Math.max(v, 7), t1 = (vc - v) / A, d1 = (v + vc) / 2 * t1;
    return d <= d1 ? (-v + Math.sqrt(v * v + 2 * A * d)) / A : t1 + (d - d1) / vc;
  }
  private bookSeq = 0;
  // The truck as a road user in the bookings: it books each junction on its way as it comes within
  // 60 m of it, its way through as a footprint like any car's (its length and width), and so comes
  // in the order: cars booking after it wait for it, and it waits (street life's truckStop) short of
  // a zone a car that booked before it is still crossing. Kept and saved here (truckBk), as the
  // truck isn't one of the cars. Its id: -2.
  private truckCar: Car | null = null;
  private truckBk: Car["bk"] = null;
  // (Its turn, by the same rules as any car's: with right of way, on a green (any way: the lights
  // are held for it, and it doesn't go on the yellow as a car waiting to turn left does), or at an
  // unmarked junction, as on the main road, it books on its approach; it gives way turning right
  // on a red, at an all-way stop once stopped, and joining a roundabout, and books at its line
  // when the bookings ahead leave it a gap. Short of that, it waits at the line: truckZoneStop.)
  private truckBook(G: CityGraph, simTime: number, seed: number, prs: SignalPreempt[]) {
    const T = this.truckPath;
    this.truckLine = null; this.truckYieldsAt = -1;
    if (!T) { this.truckCar = null; this.truckBk = null; this.truckStillT = 0; return; }
    const len = T.front - T.rear, mid = T.s + (T.front + T.rear) / 2;
    const tc = this.truckCar ?? ({ kind: { id: "truck", len, width: 2 * TRAILER.hw }, id: -2, dodge: 0, next: null } as unknown as Car);
    tc.path = T.path; tc.s = mid; tc.v = Math.abs(T.v); tc.kind.len = len;
    T.path.peek(T.s, this.gw0); tc.x = this.gw0.x; tc.z = this.gw0.z; tc.h = this.gw0.h;
    this.truckCar = tc;
    this.byId.set(-2, tc);
    tc.bk = this.truckBk;
    // (Gone through its node: off it. Then the next node on its way within 60 m.)
    if (tc.bk && this.relOf(tc) > tc.bk.end) tc.bk = null;
    const n0 = tc.bk ? T.path.nodes.find((x) => x.node === tc.bk!.node && x.from === tc.bk!.from) : T.path.nodes.find((x) => x.sOut + len / 2 + 2 > mid && x.sOut > (T.from ?? 0) && x.sLine - (T.s + T.front) < 60);
    if (!n0) { this.truckBk = tc.bk = null; this.truckStillT = 0; return; }
    // (With the nodes on past it whose lines are inside it, booked with it: else it would come to
    // their lines still booked through this one, too late to stop at them or book in turn.)
    const { n, also, together } = this.through(G, T.path, n0, seed);
    const N = G.nodes[n.node], dLine = n.sLine - 0.6 - (T.s + T.front), short = dLine > -0.5, stopped = T.v < 0.3 && dLine < 2.5;
    // (How long it has stood at its line: at an all-way stop, anyone who has waited at the kerb
    // longer crosses first, as for a car: pedFirst.)
    this.truckStillT = stopped && short ? this.truckStillT + SIM_DT : 0; tc.stillT = this.truckStillT;
    let sigOk = true, first = true;
    if (N.control === "signal") {
      const sg = T.path.signals.find((x) => x.node === n.node), state = sg ? signalState(N, sg.phase, simTime, seed, prs) : "red";
      sigOk = state !== "red" || (n.move === "R" && stopped);
      first = state !== "red";
    } else if (N.control === "stop") { sigOk = stopped || !!tc.bk; first = false; }
    else if (T.path.yields.some((y) => y.node === n.node)) first = false;
    // (The nodes booked with it, by their own controls too: a red light there holds it at this
    // one's line, rather than waiting in this junction for it, where their lights show its way
    // green together (through); an all-way stop or a give-way there, it books at its line once
    // there is a gap, not on its approach.)
    let alsoRed = false;
    for (const a of also) {
      const A = G.nodes[a];
      if (A.control === "signal" && together) { const sg = T.path.signals.find((x) => x.node === a); if (!sg || signalState(A, sg.phase, simTime, seed, prs) === "red") sigOk = first = false, alsoRed = true; }
      else if (A.control === "stop" || T.path.yields.some((y) => y.node === a)) first = false;
    }
    // (Air mail, in a flown town, has the right of way everywhere: route.ts.)
    if (T.path.route.climb) { sigOk = first = true; alsoRed = false; }
    // (Behind a car in its lane holding at the line for its turn: the truck's comes after that
    // one's, as in any queue. Booked before it, those crossing its way would wait for the truck
    // as the truck waits behind the car, and the car for them. Nor, short of the line, does it keep
    // a booking through a red.)
    const held = this.heldAhead(T, n);
    // (Unless it is too close to stop for the light, as journey.ts then goes on through it: then it
    // keeps its booking, rather than be held at a line it can't stop at.)
    const tooClose = dLine < (T.v * T.v) / (2 * FIRM_BRAKE) - 0.5;
    if (tc.bk && short && ((!sigOk && !tooClose) || held)) tc.bk = null;
    if (!tc.bk && sigOk && !held) {
      // (Its sweep from where it stands, kept while it waits there at its line for a gap.)
      const S = this.tSweep;
      if (S.node !== n.node || S.from !== n.from || Math.abs(S.s - T.s) > 0.05 || S.path !== T.path) { S.node = n.node; S.from = n.from; S.s = T.s; S.path = T.path; S.at = []; S.fp = this.truckSweep(T, n, S.at); }
      const at = S.at, fp = S.fp;
      if (first || !short) this.book(tc, n, fp, at, also);
      else if (dLine < 2.5 && T.v < 4) {
        this.truckYieldsAt = N.control === "stop" && this.pedFirst(tc, fp) ? n.node : -1;
        if (this.truckYieldsAt < 0 && this.gapOk(tc, n, fp, mid - n.sLine, 2.5, at, also)) this.book(tc, n, fp, at, also);
      }
    } else if (tc.bk) for (const nd of [tc.bk.node, ...(tc.bk.also ?? [])]) { const l = this.listAt(nd); if (!l.includes(tc)) l.push(tc); }
    // (Its turn not come, it waits at the line. At a red, the truck's own driving stops it.)
    // (A red at a node booked with it, its own light green: here, at this one's line, too, not at
    // that one's inside this junction, as its own driving would.)
    if (!tc.bk && short && !(N.control === "signal" && !sigOk && !alsoRed)) this.truckLine = n.sLine - 0.6 - T.front;
    this.truckBk = tc.bk ?? null;
  }
  private truckLine: number | null = null;
  private truckStillT = 0;   // (how long the truck has stood at its line: saved)
  // Whether the truck, stopped at an all-way stop, is letting someone waiting at the kerb cross
  // first (pedFirst): that stop's node, or -1. The crowd's next step has them go, close as it is.
  // (Saved.)
  truckYieldsAt = -1;
  private tSweep = { node: -1, from: -1, s: 0, path: null as Path | null, fp: [] as number[], at: [] as number[] };   // (where the truck is to wait at its line: its rear axle's s)
  // Whether a car holding at node n's line for its turn (unbooked) is ahead of the truck in its lane.
  private heldAhead(T: NonNullable<Traffic["truckPath"]>, n: Path["nodes"][number]): boolean {
    for (const o of this.cars) {
      if (!o.held || o.bk) continue;
      const J = this.nodeAhead(o);
      if (!J || J.n.node !== n.node || J.n.from !== n.from) continue;
      const s = n.sLine + J.rel;
      if (s < T.s + T.front || s > n.sLine + 2) continue;
      T.path.peek(s, this.gw0);
      if (Math.hypot(this.gw0.x - o.x, this.gw0.z - o.z) < 1.8) return true;
    }
    return false;
  }
  // The truck's way through node n as its body sweeps it, from where it is now: every metre its
  // rear axle goes, points every 1.5 m down the middle of each rigid part (cab and body; a
  // tractor's trailer, dragged on its kingpin as journey.ts hitchStep drags it), from as its nose
  // comes 3 m short of the line until it has left the far mouth; and in `at` for each, where its
  // middle then is from the line. So its trailer cutting inside a turn and its nose swinging wide
  // are in it: where its body really goes, not its rear wheels' way.
  private truckSweep(T: NonNullable<Traffic["truckPath"]>, n: Path["nodes"][number], at: number[]): number[] {
    const pts: number[] = [], mid0 = (T.front + T.rear) / 2, len = T.front - T.rear, fw = T.fw, K = KINGPIN_TO_AXLES, q = this.gw0;
    let ax = 0, az = 0;
    if (fw !== undefined) {
      T.path.peek(T.s, q);
      const th = q.h + (T.yaw ?? 0), kx = q.x + Math.cos(q.h) * fw, kz = q.z - Math.sin(q.h) * fw;
      ax = kx - Math.cos(th) * K; az = kz + Math.sin(th) * K;
    }
    const cabRear = fw !== undefined ? -1.4 : T.rear, sEnd = Math.min(T.path.length, n.sOut + 2 + len / 2 - mid0);
    for (let s = T.s; s <= sEnd; s += 1) {
      T.path.peek(s, q);
      const fx = Math.cos(q.h), fz = -Math.sin(q.h), rel = s + mid0 - n.sLine, rec = s + T.front >= n.sLine - 3;
      let tx = 0, tz = 0, kx = 0, kz = 0;
      if (fw !== undefined) {
        kx = q.x + fx * fw; kz = q.z + fz * fw;
        const d = Math.hypot(kx - ax, kz - az) || 1;
        ax = kx - (kx - ax) / d * K; az = kz - (kz - az) / d * K;
        tx = (kx - ax) / K; tz = (kz - az) / K;
      }
      if (!rec) continue;
      for (let b = cabRear; b < T.front + 0.74; b += 1.5) { const u = Math.min(b, T.front); pts.push(cm(q.x + fx * u), cm(q.z + fz * u)); at.push(cm(rel)); }
      if (fw !== undefined) for (let b = TRAILER.rear; b < TRAILER.front + 0.74; b += 1.5) { const u = Math.min(b, TRAILER.front); pts.push(cm(kx + tx * u), cm(kz + tz * u)); at.push(cm(rel)); }
    }
    return pts;
  }
  private booked = new Map<number, Car[]>();   // (this step's bookings by node)
  private bkAt: Car[] = [];
  private bks: Car[] = [];   // (the booked cars, in booking order: kept, so a step makes no garbage)
  private static bySeq = (a: Car, b: Car) => a.bk!.seq - b.bk!.seq;
  // Book car c through node n (footprint fp): its conflict zones with every earlier booking there.
  // (`at`: a body sweep's, as zone's.)
  private book(c: Car, n: Path["nodes"][number], fp: number[], at?: number[], also?: number[]) {
    const zones: number[] = [], turn = n.move !== "S", over = c.dodge < -1;
    for (const o of this.bookedAt(n.node, also)) {
      if (o === c || !o.bk || (o.bk.from === n.from && !Traffic.across(turn, over, o.bk)) || this.relOf(o) > o.bk.end) continue;
      const z = this.zone(fp, c.kind.len / 2, c.kind.width, o.bk.pts, o.kind.len / 2, o.kind.width, at, o.bk.at);
      if (z) zones.push(o.id, o.bk.seq, cm(z[0]), cm(z[1]), cm(z[2]), cm(z[3]));
    }
    c.bk = { node: n.node, from: n.from, seq: this.bookSeq++, pts: fp, at, zones, end: n.sOut - n.sLine + 2 + c.kind.len / 2, wide: turn && over, dodge: cm(c.dodge) || undefined, turn: turn || undefined, also: also?.length ? also.slice() : undefined };
    for (const nd of [n.node, ...(also ?? [])]) {
      const list = this.listAt(nd), i = list.indexOf(c);
      if (i >= 0) list.splice(i, 1);
      list.push(c);
    }
  }
  // Whether two bookings from the same approach must look out for each other: not as a rule, as
  // they follow each other, as on any street; but where one turns from the next lane over, across
  // the other's, or where they go side by side, one in the next lane over (a cable car on its
  // tracks, or a car moved over to pass), and either turns (a long vehicle's back swings out round
  // a turn into the lane beside). turn, over: the car booking (or asking)'s, through the node (it
  // turns there; it is moved over, dodge < -1); b: the other's booking.
  private static across(turn: boolean, over: boolean, b: NonNullable<Car["bk"]>): boolean {
    return (turn && over) || !!b.wide || (over !== (b.dodge ?? 0) < -1 && (turn || !!b.turn));
  }
  // This step's bookings at node nd (made if none).
  private listAt(nd: number): Car[] { let l = this.booked.get(nd); if (!l) this.booked.set(nd, (l = [])); return l; }
  // The bookings at node nd and at the nodes booked with it (`also`), each once.
  private bookedAt(nd: number, also?: number[]): Car[] {
    const l = this.booked.get(nd) ?? [];
    if (!also?.length) return l;
    const out = this.bkAt; out.length = 0; out.push(...l);   // (kept: a step makes no garbage)
    for (const a of also) for (const o of this.booked.get(a) ?? []) if (!out.includes(o)) out.push(o);
    return out;
  }
  // Node n on path P, run on through the nodes after it whose lines come before its far mouth (or
  // within 2 m of it): as one, out at the last one's mouth; also: those nodes. together: whether
  // the lights among them, unpreempted, show P's way through each green at once for a second or
  // more of their cycles. Two lights linked for the street between them (signals.ts linkSignals)
  // never do for a way that turns onto that street from the first one's cross street. Held at the
  // first line for all of their reds at once, the truck would then wait there for good (truckBook),
  // so it goes on its own light instead and stops at each red inside, as a car does.
  private thru = { P: null as Path | null, n0: null as Path["nodes"][number] | null, n: null as unknown as Path["nodes"][number], also: [] as number[], together: true };
  private through(G: CityGraph, P: Path, n: Path["nodes"][number], seed: number): { n: Path["nodes"][number]; also: number[]; together: boolean } {
    // (Kept from the step before for the same node: a step makes no garbage.)
    const T = this.thru;
    if (T.P === P && T.n0 === n) return T;
    T.P = P; T.n0 = n;
    const i = P.nodes.indexOf(n);
    let m = n;
    const also: number[] = [];
    for (let k = i + 1; k < P.nodes.length && P.nodes[k].sLine < m.sOut + 2; k++) { m = { ...m, sOut: Math.max(m.sOut, P.nodes[k].sOut) }; also.push(P.nodes[k].node); }
    T.n = m; T.also = also;
    // (Over a whole number of every light's cycle, a second at a time.)
    const lights = P.signals.filter((g) => g.node === n.node || also.includes(g.node));
    let cycle = SIGNAL_CYCLE;
    for (const g of lights) while (cycle % signalCycle(G.nodes[g.node])) cycle += SIGNAL_CYCLE;
    T.together = lights.length < 2;
    for (let t = 0; t < cycle && !T.together; t++) T.together = lights.every((g) => signalState(G.nodes[g.node], g.phase, t, seed, null) === "green");
    return T;
  }
  // Whether car c, at rel from its line going v, could book footprint fp through n now: every
  // earlier booking there whose way it would cross has left the zone `gap` s before c gets to it.
  private gapOk(c: Car, n: Path["nodes"][number], fp: number[], rel: number, gap: number, at?: number[], also?: number[]): boolean {
    const turn = n.move !== "S", over = c.dodge < -1;
    for (const o of this.bookedAt(n.node, also)) {
      if (o === c || !o.bk || (o.bk.from === n.from && !Traffic.across(turn, over, o.bk))) continue;
      const ro = this.relOf(o);
      if (ro > o.bk.end || this.behindOnApproach(o, c, n.from)) continue;
      const z = this.zone(fp, c.kind.len / 2, c.kind.width, o.bk.pts, o.kind.len / 2, o.kind.width, at, o.bk.at);
      if (!z || ro > z[3]) continue;   // (clear of it already)
      const tIn = Traffic.tTravel(z[0] - rel, c.v), tOut = Traffic.tTravel(z[3] - ro, o.v);
      if (tIn < tOut + gap) return false;
    }
    return true;
  }
  // Booked car c (rel from its line, which is at `line` on its path): where to stop (as a stop
  // line) short of any conflict zone an earlier booking is still in or yet to come to, or null.
  private zoneStop(c: Car, rel: number, line: number): number | null {
    let stop = Infinity;
    c.waitFor = -1;
    const Z = c.bk!.zones;
    for (let k = 0; k < Z.length; k += 6) {
      const o = this.byId.get(Z[k]);
      if (!o || !o.bk || o.bk.seq !== Z[k + 1] || this.relOf(o) > Z[k + 5]) continue;
      // (Unless that one is stuck behind this one, waiting on it to move: then this one goes on,
      // out of its way, first. Nor, for the truck, one behind it already, or one holding for it.)
      if (this.stuckBehind(o, c.id) || this.behindOnApproach(o, c, c.bk!.from)) continue;
      // (Nor does it wait for one standing behind the parked truck with its tail in the junction, as
      // byTruck and passStill mark it. The truck holds that one there, not the junction. It may wait in
      // turn for this one to clear the lane beside it, so waiting on it held both for as long as the
      // truck stood. Where that one stands in this one's lane, drive's scan of the lane ahead stops
      // this one. One behind the truck only stopped, as at a light, soon goes on, and is waited for.)
      if (o.byTruck && o.passStill && o.v < 0.5) continue;
      // (Nor, for the truck, one the clowns are coming for: lifted out of its way soon, clowns.ts.)
      if (c.id === -2 && ((o.x - c.x) * Math.cos(c.h) - (o.z - c.z) * Math.sin(c.h) < 0 || o.truckHold || o.clownHold)) continue;
      if (rel < Z[k + 2] && Z[k + 2] - 1 < stop) { stop = Z[k + 2] - 1; c.waitFor = o.id; }
    }
    return stop === Infinity ? null : line + stop + 0.8 + c.kind.len / 2;
  }
  // Car c's way through the junction on its path, replanned straight on (and the plan after it),
  // if there is one: whether it was.
  private straightOn(c: Car, G: CityGraph): boolean {
    const r = c.path.route, d = r.d;
    // (Nor a cast car's way through a junction its way pins.)
    if (c.way && c.wayAt! < c.way.length) return false;
    const ok = (e: number) => G.streets[e >> 1].inCity && (!c.cable || !!G.streets[e >> 1].tags.cable);
    // (Not into a street with no way on from its far end, two streets deep: validMove.)
    const mv = G.movesFrom(d).find((x) => x.move === "S" && ok(x.to) && this.wayOn(G, x.to, c.cable, 2));
    if (!mv) return false;
    const path = new Path(G, { ...r, edges: [mv.to], after: Math.min(30, G.faceLen(mv.to) / 2), through: true });
    if (Math.abs(path.length - c.path.length) > 200) return false;
    // (Its light judged anew for the new way through: a right on red it had begun is no straight on.)
    // (From where it is: moved over as far from the new way's lane as it is now, which must be no
    // further than the next lane over. Else it would jump across.)
    const o = c.path.peek(c.s, this.gw0), ox = o.x, oz = o.z, q = path.peek(c.s, this.gw1);
    const dodge = c.dodge + (ox - q.x) * Math.sin(q.h) + (oz - q.z) * Math.cos(q.h);
    if (dodge < -LANE_GAP - 0.05 || dodge > 0.05) return false;
    c.path = path; c.next = this.planOn(G, path, c.cable, path.endA); c.bk = null; c.committed = -1; c.stopFor = -1;
    c.dodge = c.dodgeTarget = Math.min(0, Math.max(-LANE_GAP, dodge)); c.dodgeV = 0;
    c.path.eval(c.s, this.pose);
    return true;
  }
  // The clowns (clowns.ts): car `id` held where it stands for them (it stops dead, and nothing has
  // it make way), and where it is; whether it is held so (and still here); and taking it out of the
  // town as they lift it, to be drawn as they carry it (lifted).
  holdCar(id: number): { x: number; z: number; h: number; len: number; width: number } | null {
    const c = this.cars.find((o) => o.id === id);
    if (!c) return null;
    // (Not stuck behind anyone any more, as far as a deadlock goes: else, in a ring, one stuck behind
    // it would be let through it, deadlockBlocker. Its junction booking kept: standing in the
    // junction, those booked after it wait clear of it till it is lifted, zoneStop.)
    c.clownHold = true; c.v = 0; c.acc = 0; c.blockedBy = -1; c.byTruck = false; c.slowT = 0; c.truckHold = false; c.held = false;
    return { x: c.x, z: c.z, h: c.yaw, len: c.kind.len, width: c.kind.width };
  }
  // (The car the truck's junction booking has it wait for, or -1: truckZoneStop.)
  get truckWaitsOn(): number { const w = this.truckCar?.waitFor; return w !== undefined && w >= 0 ? w : -1; }
  isHeld(id: number): boolean { return this.cars.some((o) => o.id === id && o.clownHold); }
  takeCar(id: number): LiftedCar | null {
    const i = this.cars.findIndex((o) => o.id === id);
    if (i < 0) return null;
    const c = this.cars[i];
    this.cars.splice(i, 1);
    (c as Car & { taken?: boolean }).taken = true;   // (test/vanish.ts: lifted in plain sight, not vanished)
    for (let k = this.obstacles.length - 1; k >= 0; k--) if (this.obstacles[k].owner === id) this.obstacles.splice(k, 1);
    return { kind: c.kind.id, color: c.color, model: c.model, len: c.kind.len, width: c.kind.width, id: c.id };
  }

  // Where the truck is to wait (its rear axle's s on its path) short of a junction zone a car that
  // booked before it is still crossing, or null. (Its booking: truckBook.)
  truckZoneStop(): number | null {
    const tc = this.truckCar, T = this.truckPath;
    if (!tc || !T) return null;
    if (!tc.bk) return this.truckLine;
    const n = T.path.nodes.find((x) => x.node === tc.bk!.node && x.from === tc.bk!.from);
    if (!n) return null;
    const stop = this.zoneStop(tc, this.relOf(tc), n.sLine);
    // (zoneStop's line: where the truck's front stops 0.8 m short; its rear axle's s then.)
    return stop === null ? null : stop - 0.8 - T.front;
  }
  // Whether there is a gap in the traffic at (x, z) for secs: no vehicle within 8 m of it, nor one
  // coming towards it that would be there sooner.
  gapAt(x: number, z: number, secs: number): boolean {
    for (const c of this.cars) {
      // (Not one holding for the truck already: it has the way.)
      if (c.truckHold) continue;
      const dx = x - c.x, dz = z - c.z;
      if (dx > 70 || dx < -70 || dz > 70 || dz < -70) continue;
      const d = Math.hypot(dx, dz);
      if (d < 8) return false;
      if (d > 70 || c.v < 1) continue;
      if ((dx * Math.cos(c.h) - dz * Math.sin(c.h)) / d > 0.5 && d / c.v < secs) return false;
    }
    return true;
  }
  // Car `id`'s speed (0 for none).
  speedOf(id: number | undefined): number { return id === undefined ? 0 : this.byId.get(id)?.v ?? 0; }
  // This is car `id`'s half width (Infinity for none).
  halfWidth(id: number | undefined): number { return (id === undefined ? undefined : this.byId.get(id))?.kind.width! / 2 || Infinity; }
  // How far car `id` will have moved `secs` from now, on along its way at its speed (with the lane
  // changes and turns its path has, its dodge as it is), and its heading then; null if there is
  // none or it is standing. (`on`: past the end of its path, on along the next one, where its lane change may be.)
  private aheadP: Pose = { x: 0, z: 0, h: 0, k: 0 };
  aheadOf(id: number | undefined, secs: number, on = false): { dx: number; dz: number; h: number } | null {
    const c = id === undefined ? undefined : this.byId.get(id);
    if (!c || c.v < 0.5) return null;
    const far = c.s + c.v * secs, past = far - c.path.length;
    const q = on && c.next && past > 0 ? c.next.peek(Math.min(c.next.length, past), this.aheadP) : c.path.peek(Math.min(c.path.length, far), this.aheadP);
    return { dx: q.x + Math.sin(q.h) * c.dodge - c.x, dz: q.z + Math.cos(q.h) * c.dodge - c.z, h: q.h };
  }
  // Whether car `id` stands waiting on the truck: where its junction booking has it wait for the
  // truck, giving way to it, or stopped short of it, itself or behind a short chain of cars each
  // stopped behind the next (journey.ts jam: a deadlock, where the truck waits on it in turn).
  waitsOnTruck(id: number | undefined): boolean {
    let c = id === undefined ? undefined : this.byId.get(id);
    for (let k = 0; k < 4 && c && c.v < 0.5; k++) {
      if (c.waitFor === -2 || c.truckHold || c.byTruck) return true;
      c = c.blockedBy >= 0 ? this.byId.get(c.blockedBy) : undefined;
    }
    return false;
  }
  // Whether car `id` stands waiting, where its junction booking has it, for the truck to go through.
  waitsForTruck(id: number | undefined): boolean {
    const c = id === undefined ? undefined : this.byId.get(id);
    return !!c && c.waitFor === -2 && c.v < 0.5;
  }
  // Whether car `id` stands holding at its junction's line for its turn to book (held).
  holdsAtLine(id: number | undefined): boolean {
    const c = id === undefined ? undefined : this.byId.get(id);
    return !!c && !!c.held && c.v < 0.5;
  }
  // Whether booking owner o is behind car c on the same approach (from), still short of the line:
  // it can't come to the junction before c, so c doesn't wait for it, as from the lane beside.
  private behindOnApproach(o: Car, c: Car, from: number): boolean {
    if (!o.bk || o.bk.from !== from || c.id === -2) return false;
    return (o.x - c.x) * Math.cos(c.h) - (o.z - c.z) * Math.sin(c.h) < -c.kind.len / 2 && this.relOf(o) + o.kind.len / 2 < 0;
  }
  // Whether car o is held up, through a short chain of cars each stopped behind the next, by car `id`.
  private stuckBehind(o: Car, id: number): boolean {
    for (let k = 0, x: Car | undefined = o; k < 4 && x && x.v < 1 && x.blockedBy >= 0; k++) {
      if (x.blockedBy === id) return true;
      x = this.byId.get(x.blockedBy);
    }
    return false;
  }
  // The junction ahead of car c: book it when its turn comes, and where to stop short of it (as a
  // stop line, the caller stops the car's front 0.8 m short), or null to go on. sigOk: whether the
  // light (if any) lets it go; first: whether it has right of way (books on its approach).
  private junction(c: Car, G: CityGraph, simTime: number, seed: number, prs: SignalPreempt[]): number | null {
    const J = this.nodeAhead(c), half = c.kind.len / 2;
    c.waitFor = -1;
    if (!J) { c.bk = null; return null; }
    const { n, P, off, rel } = J, line = off + n.sLine;
    if (c.bk && (c.bk.node !== n.node || c.bk.from !== n.from)) c.bk = null;   // (an old one, gone past)
    // (Moved over since it booked, or back, or on over from part way, still short of its line:
    // booked again, from where it is now, as the cars beside it judge it by.)
    if (c.bk && rel + half < 0 && Math.abs(c.dodge - (c.bk.dodge ?? 0)) > 1) c.bk = null;
    // The rules: a light must be green (or it was too close to stop on the change: committed); a
    // stop sign stopped at first; a roundabout entered with a gap.
    const N = G.nodes[n.node], dLine = line - 0.8 - half - c.s;
    let sigOk = true, first = false, yellowLeft = -1;
    if (N.control === "signal") {
      const k = P.signals.findIndex((x) => x.node === n.node), sg = P.signals[k];
      const key = P === c.path ? k : c.path.signals.length;
      const state = sg ? signalState(N, sg.phase, simTime, seed, prs) : "red";
      sigOk = state === "green" || c.committed === key;
      first = sigOk && n.move !== "L" && c.committed !== key;   // (on a green; right on red gives way)
      // (A left turn waiting at its line through the green, with the oncoming stream that never
      // left it a gap: on the yellow, as that stops, it goes, as drivers do. It books at once and
      // pulls into the junction, short of where the oncoming cars still booked through it cross its
      // way (zoneStop), and turns as they clear, out of the junction on the red: committed to the
      // light, as a car too close to stop is. Not with its way out blocked, nor queued: it waits.)
      if (state === "yellow" && n.move === "L" && dLine < 2.5 && c.v < 1) { sigOk = true; yellowLeft = key; }
    } else if (N.control === "stop") sigOk = c.stopOk === n.node || c.bk != null;
    else first = P.yields.length === 0 && !!G.streets[n.from >> 1].ring && !!G.streets[n.to >> 1].ring;   // (on round a roundabout)
    // (A booking lapses while the car is still short of its line if the light turns against it,
    // or it stands stuck in a queue: else those booked after it, crossing on the next green, wait
    // for it all that time.)
    // (Nor does it book while it stands queued behind another: its turn comes when it gets there.)
    const queued = c.blockedBy >= 0 && c.v < 1;
    // (Or the way out of the junction has filled up since it booked: it waits at its line, out of
    // the junction, rather than stop in it in others' way.)
    // (A light just past the junction, closer than the car's length beyond its far mouth, that isn't
    // green: it would stop in the junction for it. Not one in step with this one along the street
    // between (signals.ts linkSignals): that turns green as this one's cross traffic does, so it
    // waits there harmlessly.)
    let redBeyond = false;
    const outArm = N.arms.findIndex((a) => a.street === n.to >> 1), outPhase = outArm >= 0 ? N.phaseOf[outArm] : -1;
    for (const [Q, o] of [[c.path, 0], [c.next, c.path.length]] as [Path | null, number][]) if (Q) for (const sg of Q.signals) {
      const at = o + sg.sLine - (off + n.sOut);
      if (sg.node !== n.node && at > -2 && at < c.kind.len + 3 && !(outPhase >= 0 && signalsInStep(N, outPhase, G.nodes[sg.node], sg.phase, seed)) && signalState(G.nodes[sg.node], sg.phase, simTime, seed, prs) !== "green") redBeyond = true;
    }
    // (Kept from going a good while by that light, theirs never green with its own: it goes anyway,
    // as drivers do, and waits at it with its tail in the junction. The while counted standing at
    // its own line through its red too, so it goes on its next green, not after greens' worth.)
    // (Rolling away from its line, not just creeping off it as its green comes and stopping for that
    // light again: else the while starts over on every green, never long enough to go on.)
    if (c.v > 0.5 && dLine > 2.5) c.beyondT = 0;
    else if (redBeyond && (sigOk || dLine < 2.5)) c.beyondT = (c.beyondT ?? 0) + SIM_DT;
    if ((c.beyondT ?? 0) > 15) redBeyond = false;
    const exitBlocked = redBeyond || this.boxBlocked(c) !== null;
    // (Nor while it holds at its line for the truck to go by: its turn comes after the truck's.)
    if (c.bk && rel + half < 0 && (!sigOk || (c.stillT > 2 && queued) || exitBlocked || c.truckHold)) c.bk = null;
    // (Turning, but still moved over out of its lane to pass something: not from there, across the
    // next lane; it waits at the line until it is back in it. Unless what it passes is parked at
    // the corner: then it swings wide round it, as drivers do.)
    // (Kept from its lane a while, it gives the turn up and goes straight on instead, where it can.)
    // (No way straight on, and still kept out after 4 s: it turns from where it is after all, its
    // booking starting from there, across the lane beside it.)
    const wide = n.move !== "S" && c.dodge < -1 && !c.passStill;
    if (wide && rel + half < 0 && !c.bk && c.stillT <= 4) {
      if (c.stillT > 1.5 && P === c.path && this.straightOn(c, G)) return this.junction(c, G, simTime, seed, prs);
      return line;
    }
    if (c.bk) return this.zoneStop(c, rel, line);
    const tooClose = dLine < c.v * c.v / 9 - 0.5;
    // (Its footprint from where it is, moved over or not: turning, easing back over as it goes
    // round; straight on, kept over, as a car passing or a cable car stays out across the junction.
    // But one swinging wide round something parked at the corner, from its lane.)
    const fp = () => this.footprint(P, n, c.dodge < -1 && !(n.move !== "S" && c.passStill) ? c.dodge : 0, n.move !== "S");
    if (sigOk && !exitBlocked && !queued && first && dLine < Math.max(30, c.v * 4)) { this.book(c, n, fp()); return this.zoneStop(c, rel, line); }
    if (sigOk && !exitBlocked && !queued && dLine < 2.5 && c.v < 4) { const f = fp(); if (!(N.control === "stop" && this.pedFirst(c, f)) && this.gapOk(c, n, f, rel, c.gapT)) { this.book(c, n, f); return this.zoneStop(c, rel, line); } }
    // (Too close to stop and not booked, as on a light changing, or turning left on the yellow: in
    // it goes, last in line.)
    if ((tooClose && sigOk) || (yellowLeft >= 0 && !exitBlocked && !queued)) {
      if (yellowLeft >= 0 && !tooClose) c.committed = yellowLeft; this.book(c, n, fp()); return this.zoneStop(c, rel, line); }
    return line;
  }
  // Where car c is to wait (an s, as giveWay's) short of where the truck reversing into a bay will
  // swing (its sweep: still obstacles marked sweep), or null: the first point in its next 30 m (on
  // along its next path too) that comes within the sweep, by the car's half width and 0.5 m, where
  // the car is across the road (moved over to pass or not). One already in it drives on out.
  private sweep: Obstacle[] = [];
  // People crossing the road (crowd.ts crossers): where each is and where their crossing ends.
  private crossers: number[] = [];
  private waiters: number[] = [];   // (crowd.ts waiters: x, z, x1, z1, t each)
  // At an all-way stop, someone at the kerb who has waited longer than car c has stood at its line
  // (for its first 10 s there), whose crossing its way through node n would come over (footprint
  // fp): they go first, and c waits its turn.
  private pedFirst(c: Car, fp: number[]): boolean {
    const W = this.waiters;
    if (!W.length || c.stillT > 10) return false;
    const w = c.kind.width / 2 + 1;
    for (let i = 0; i < W.length; i += 5) {
      if (W[i + 4] <= c.stillT || Math.abs(W[i] - fp[0]) > 40 || Math.abs(W[i + 1] - fp[1]) > 40) continue;
      for (let k = 0; k < fp.length; k += 2) if (segDist(fp[k], fp[k + 1], W[i], W[i + 1], W[i + 2], W[i + 3]) < w) return true;
    }
    return false;
  }
  // Where car c is to wait (an s, as giveWay's) for someone crossing ahead of it, or null: short
  // of the first point in its next 30 m (on along its next path too) on the stretch of crosswalk
  // they have still to cross, or close by them. Once they are past its lane, it goes on behind
  // them. A car already on the crosswalk goes on off it.
  private crosserWay(c: Car, half: number): number | null {
    const X = this.crossers;
    if (!X.length) return null;
    const w = c.kind.width / 2 + 0.7;
    for (let b = c.s + half; b <= c.s + 30; b += 1.5) {
      if (b <= c.path.length) c.path.peek(b, this.gw1);
      else if (c.next && b - c.path.length <= c.next.length) c.next.peek(b - c.path.length, this.gw1);
      else break;
      const x = this.gw1.x + Math.sin(this.gw1.h) * c.dodge, z = this.gw1.z + Math.cos(this.gw1.h) * c.dodge;
      for (let i = 0; i < X.length; i += 4) {
        if (Math.abs(X[i] - x) > 30 || Math.abs(X[i + 1] - z) > 30) continue;
        if (segDist(x, z, X[i], X[i + 1], X[i + 2], X[i + 3]) < w || Math.hypot(X[i] - x, X[i + 1] - z) < w + 0.8) return b === c.s + half ? null : b - 1.2;
      }
    }
    return null;
  }
  // Whether no vehicle would come over the crossing from (x0, z0) to (x1, z1) within secs s: its
  // way in its next 30 m comes within its half width and 1 m of the crossing, and it would get
  // there (at its speed, no less than 3 m/s) in time; or it is on it now.
  crossingClear(x0: number, z0: number, x1: number, z1: number, secs: number): boolean {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, R = Math.hypot(x1 - x0, z1 - z0) / 2 + 45;
    for (const c of this.cars) {
      if (Math.abs(c.x - mx) > R || Math.abs(c.z - mz) > R) continue;
      const w = c.kind.width / 2 + 1, half = c.kind.len / 2;
      const dc = segDist(c.x, c.z, x0, z0, x1, z1);
      if (dc < w + half) return false;   // (on it, or its body over it)
      // (Standing short of it, waiting at a red or for someone crossing: it won't come, and giving
      // way to anyone out on the crossing, it waits for them if it does.)
      if (c.v < 0.5) continue;
      for (let b = c.s + half; b <= c.s + 30; b += 1.5) {
        if (b <= c.path.length) c.path.peek(b, this.gw0);
        else if (c.next && b - c.path.length <= c.next.length) c.next.peek(b - c.path.length, this.gw0);
        else break;
        if (segDist(this.gw0.x, this.gw0.z, x0, z0, x1, z1) < w) { if ((b - c.s - half) / Math.max(c.v, 3) < secs) return false; break; }
      }
    }
    return true;
  }
  private truckTurn = 0;
  private sweepWay(c: Car, half: number): number | null {
    if (!this.sweep.length) return null;
    const w = c.kind.width / 2 + 0.5;
    for (let b = c.s + half; b <= c.s + 30; b += 1.5) {
      if (b <= c.path.length) c.path.peek(b, this.gw1);
      else if (c.next && b - c.path.length <= c.next.length) c.next.peek(b - c.path.length, this.gw1);
      else break;
      // (Where the car will be across the road there: moved over to pass, it is out of its lane.)
      const x = this.gw1.x + Math.sin(this.gw1.h) * c.dodge, z = this.gw1.z + Math.cos(this.gw1.h) * c.dodge;
      for (const o of this.sweep) if (Math.hypot(o.x - x, o.z - z) < o.r + w) return b === c.s + half ? null : b - 1.2;
    }
    return null;
  }
  // The stop line of the node car c comes to next (within 30 m, not yet crossed) if its way
  // through is blocked: a car moving at under 1.5 m/s within 1.8 m of c's path from just past its
  // line, through the junction (one stopped part-way round a turn) and on as far as c would need
  // to be clear of it (its length and 2 m). Else null.
  private boxBlocked(c: Car): number | null {
    const p = c.path, n = this.nextNode(c);
    if (!n) return null;
    for (let b = n.sLine + 3; b <= n.sOut + c.kind.len + 2; b += 2) {
      const pp = b <= p.length ? p.peek(b, this.gw1) : c.next ? c.next.peek(b - p.length, this.gw1) : null;
      if (!pp) break;
      // (Not one that is itself waiting its turn at its line, in the junction's mouth.)
      for (const o of this.cars) if (o !== c && o.v < 1.5 && !(o.held && b < n.sOut) && Math.hypot(o.x - pp.x, o.z - pp.z) < 1.8) return n.sLine;
    }
    return null;
  }
  // Where car c is to stop for the next all-way stop on path P (P's s + off is c's), or null (none
  // within 30 m, or stopped at already, or too close to stop: then it goes on).
  private stopSign(c: Car, P: Path, off: number, half: number): number | null {
    for (const y of P.stops) {
      const target = y.sLine + off - 0.8 - half, dist = target - c.s;
      if (c.s > target + 0.5) { if (c.stopOk === y.node) c.stopOk = -1; continue; }   // (gone through: next time round it stops again)
      if (c.stopOk === y.node || dist > 30) return null;
      if (c.stillT > CAR_STOP_PAUSE && dist < 1.2) { c.stopOk = y.node; return null; }
      if (dist < c.v * c.v / 9 - 0.5) { c.stopOk = y.node; return null; }
      return target;
    }
    return null;
  }
  // The plan on from the end of path p (`a` along its last street): through the next node by a
  // move picked now, as far as planEnd; null where there is no way on.
  private planOn(G: CityGraph, p: Path, cable: boolean, a: number, mv = this.validMove(G, p.endEdge, cable)): Path | null {
    if (mv < 0) return null;
    const d = p.endEdge;
    return new Path(G, { d, before: G.faceLen(d) - a, edges: [mv], after: this.planEnd(G, mv, cable), through: true, lane: p.endLane });
  }
  // The dedge on from the end of dedge d, by a move picked at random, that stays on the city's
  // streets (a cable car: straight on along its tracks), or -1.
  // (Into a street with a way on again from its far end, where there is one: a street with none, a
  // dead end or one leading out of town, leaves a car nowhere to go but out of the world.)
  private validMove(G: CityGraph, d: number, cable: boolean): number {
    const ok = (e: number) => G.streets[e >> 1].inCity && (!cable || !!G.streets[e >> 1].tags.cable);
    // (It takes no hairpin where there is another way: that turn needs more road than its path has.)
    const all = G.movesFrom(d).filter((x) => ok(x.to)), mild = all.filter((x) => Math.abs(x.turn) < HAIRPIN), moves = mild.length ? mild : all;
    // (A way on two streets deep where there is one: one street deep only, a street whose only way
    // on is into a dead end would pass.)
    const on2 = moves.filter((x) => this.wayOn(G, x.to, cable, 2)), on1 = on2.length ? on2 : moves.filter((x) => this.wayOn(G, x.to, cable, 1));
    const from = on1.length ? on1 : moves;
    for (let k = 0; k < 4; k++) {
      const m = this.pickMove(cable), o = from.filter((x) => x.move === m);
      if (o.length) return o[Math.floor(this.rnd() * o.length)].to;
    }
    if (!cable) for (const m of ["S", "R", "L"] as Move[]) { const o = from.find((x) => x.move === m); if (o) return o.to; }
    return -1;
  }
  // Whether there is a way on from the far end of dedge e, `depth` streets deep, on the city's
  // streets (a cable car: straight on along its tracks).
  private wayOn(G: CityGraph, e: number, cable: boolean, depth: number): boolean {
    for (const y of G.movesFrom(e)) {
      const s = G.streets[y.to >> 1];
      if (s.inCity && (!cable || (!!s.tags.cable && y.move === "S")) && (depth <= 1 || this.wayOn(G, y.to, cable, depth - 1))) return true;
    }
    return false;
  }
  // Whether vehicle c is out of the truck's sight (vehicleUnseen), all of it:
  // where it may go without being seen to vanish. (No truck given, as in tests: always.)
  private eye: { x: number; z: number; h: number } | null = null;
  private unseen(G: CityGraph, c: Car, eye = this.eye) {
    if (!eye) return true;
    return vehicleUnseen(G, eye, c.x, c.z, c.h, c.kind.len, c.kind.width);
  }
  private pickMove(cable: boolean): Move {
    if (cable) return "S";
    const x = this.rnd();
    return x < 0.6 ? "S" : x < 0.85 ? "R" : "L";
  }

  // How far car c's circles, were it at s along its way and moved `dodge` across from its lane,
  // stand clear of the truck's (not of the way it is to back into a bay: sweepWay waits for that).
  // (Peeked, not evaluated: the path's cursor and lane offset stay where the car is. Nowhere near
  // the truck, not looked at all: every car asks every step.)
  private truckGap(c: Car, s: number, dodge: number, truck: Obstacle[], hold = false): number {
    const R = c.kind.len + 8;
    if (!truck.some((o) => !o.sweep && Math.abs(o.x - c.x) < R + o.r && Math.abs(o.z - c.z) < R + o.r)) return Infinity;
    // (A car holding the inner lane, the merge hold in drive, is moved over square to the street, as
    // it is drawn.)
    const D = this.chordAt(c, c.path, Math.min(s, c.path.length));
    c.path.peek(Math.min(s, c.path.length), this.pose);
    if (hold && !Number.isNaN(c.path.peekOffset)) this.pose.h = c.path.peekLineH;
    const h = this.pose.h + D.h, x = this.pose.x + D.x + Math.sin(h) * dodge, z = this.pose.z + D.z + Math.cos(h) * dodge, fx = Math.cos(h), fz = -Math.sin(h);
    const { n, r, e, d } = circleRow(c.kind.len, c.kind.width), L = c.kind.len;
    let m = Infinity;
    for (const o of truck) {
      if (o.sweep || Math.abs(o.x - x) > L + 6 || Math.abs(o.z - z) > L + 6) continue;
      // (The truck's circles, 1.5 m, are wider than its body: at their true reach sideways, a wide
      // car in the next lane over, a teacup, came no further than touching them, and stood.)
      const ro = Math.min(o.r, 1.3);
      for (let i = 0; i < n; i++) { const q = -e + d * i; m = Math.min(m, Math.hypot(x + fx * q - o.x, z + fz * q - o.z) - r - ro); }
    }
    return m;
  }
  // Whether car c, close beside the truck, comes clear of it (TRUCK_ROOM) within SLIDE_LOOK m on
  // along its way without touching it on the way.
  // (`square` says the car is judged square to the street, as a car held in the inner lane is drawn.)
  private slidesBy(c: Car, truck: Obstacle[], hold: boolean, square: boolean) {
    for (let a = 0.5; a <= SLIDE_LOOK; a += 0.5) {
      const g = this.truckGap(c, c.s + a, this.heldDodge(c, c.s + a, hold), truck, square);
      if (g < -TRUCK_LEVEL) return false;
      if (g >= TRUCK_ROOM) return true;
    }
    return false;
  }
  // How far a long vehicle's body (longer than LONG_LEN: a bus, a truck, a cable car) at s on path P
  // lies from where P has its middle, in chordD (x, z, and heading): it is drawn and judged on the
  // chord between its axles, each AXLE_AT of its length from its middle and both on its path, so
  // round a turn its body cuts inside the way, as a real one's back wheels do. Drawn on its path at
  // its middle and turned about it, its back swung out into the lane beside. It is added to the pose
  // the car is drawn at (square to the street or along its path), so a car leaving that hold moves on
  // smoothly. (Within AXLE_AT of either end of the path, the chord is shortened evenly about s: the
  // paths join on straights, where it then lies on its path as before.) Peeked, it leaves P's
  // peekOffset and peekLineH at s.
  private chordD = { x: 0, z: 0, h: 0 };
  private chordAt(c: Car, P: Path, s: number) {
    const D = this.chordD, a = c.kind.len > LONG_LEN ? Math.min(c.kind.len * AXLE_AT, s, P.length - s) : 0;
    D.x = D.z = D.h = 0;
    if (a > 0.01) {
      const A = P.peek(s - a, this.axA), B = P.peek(s + a, this.axB), M = P.peek(s, this.axM), h = Math.atan2(A.z - B.z, B.x - A.x);
      D.x = (A.x + B.x) / 2 - M.x; D.z = (A.z + B.z) / 2 - M.z; D.h = Math.atan2(Math.sin(h - M.h), Math.cos(h - M.h));
    }
    return D;
  }
  private noChord = { x: 0, z: 0, h: 0 };
  private axA: Pose = { x: 0, z: 0, h: 0, k: 0 }; private axB: Pose = { x: 0, z: 0, h: 0, k: 0 }; private axM: Pose = { x: 0, z: 0, h: 0, k: 0 };
  // How far car c is moved over at s on along its way: as now, or, holding the inner lane against
  // its path easing it back to the kerb lane (`hold`: the merge hold in drive), as much further as
  // the path eases it by then, so it stays in the inner lane.
  private heldDodge(c: Car, s: number, hold: boolean): number {
    if (!hold) return c.dodge;
    c.path.peek(s, this.gwO);
    const o1 = c.path.peekOffset, o0 = c.path.lastOffset;
    return Number.isNaN(o1) || Number.isNaN(o0) || o1 <= o0 ? c.dodge : Math.max(-LANE_GAP, c.dodge - (o1 - o0));
  }
  // Drops any vehicle deep inside obstacles o[i0..i1) (a parked truck set down where it stood):
  // `fresh`, as it is set down; after that, only one out of the sight of `eye` (the truck where it is
  // now: this runs before step, which keeps its own), never seen to go.
  private dropC: Obstacle[] = [];
  dropInside(G: CityGraph, o: Obstacle[], i0: number, i1: number, fresh = true, eye: { x: number; z: number; h: number } | null = null) {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i], C = this.dropC;
      let near = false;
      for (let k = i0; k < i1 && !near; k++) near = Math.hypot(o[k].x - c.x, o[k].z - c.z) < o[k].r + c.kind.len;
      if (!near) continue;
      C.length = 0; this.carCircles(c, C);
      if (C.some((p) => { for (let k = i0; k < i1; k++) if (Math.hypot(p.x - o[k].x, p.z - o[k].z) < p.r + o[k].r - DROP_DEEP) return true; return false; }) && (fresh || this.unseen(G, c, eye))) this.cars.splice(i, 1);
    }
  }
  // A vehicle as a row of circles about its own width, so long ones block their whole length
  // without reaching into the next lane (a bus's two big circles used to block the lanes
  // beside it and oncoming traffic).
  // (The end circles reach at most 0.3 m past its ends: a short wide one's, a teacup's, reached
  // 0.8 m past its nose, over its line into the junction, and the truck stopped for it there.)
  // (The circles lie along its body as it is drawn, steer. Laid along its lane's heading, they let
  // the truck reversing past a van standing in a bend go 0.3 m into it.)
  private carCircles(c: Car, out: Obstacle[]) {
    const fx = Math.cos(c.yaw), fz = -Math.sin(c.yaw), R = circleRow(c.kind.len, c.kind.width);
    for (let i = 0; i < R.n; i++) { const q = -R.e + R.d * i; out.push({ x: c.x + fx * q, z: c.z + fz * q, r: R.r, owner: c.id }); }
    // (And behind a cable car on its line's last stretch, the room it crosses over in once it turns round.)
    if (c.cable && !c.next) for (let q = R.e + R.d; q <= R.e + CABLE_ROOM; q += R.d) out.push({ x: c.x - fx * q, z: c.z - fz * q, r: R.r, owner: c.id });
  }
  // A true deadlock: following who is stopped behind whom from this car comes back to it (two
  // cars turning left across each other, a ring of cars round an intersection). The lowest id
  // in the ring goes, ignoring the car it is stuck behind; a queue at a red light ends at the
  // signal, not in a ring, so it waits as usual.
  private deadlockBlocker(c: Car, byId: Map<number, Car>): number {
    if (c.slowT < 3 || c.blockedBy < 0) return -1;
    let id = c.blockedBy, minId = c.id;
    for (let k = 0; k < 8; k++) {
      if (id === c.id) return c.id === minId ? c.blockedBy : -1;
      const o = byId.get(id);
      if (!o || o.blockedBy < 0 || o.slowT < 1) return -1;
      minId = Math.min(minId, id);
      id = o.blockedBy;
    }
    return -1;
  }

  private drive(c: Car, dt: number, plan: CityPlan, simTime: number, prs: SignalPreempt[], truck: Obstacle[], truckHeading: number, peds: Obstacle[], index: number, ignoreId = -1): void {
    const p = c.path, half = c.kind.len / 2, o0 = p.lastOffset;
    // (And the turn after this path's end, planned already: on a short street it is close. Read
    // from where the car will be in 0.6 s too, as its speed follows the limit that far behind; and
    // from where it is, so a turn it is in still holds it to the end.)
    const sa = c.s + c.v * 0.6;
    let limit = Math.min(c.kind.vmax * c.dV, p.speedLimit(c.s, 2.5), p.speedLimit(sa, 2.5), c.next ? c.next.speedLimit(sa - p.length, 2.5) : Infinity);
    let hardStop = Infinity, signalBrake = 0;
    const was = c.v;
    // (No way on past the end of its way, a rare dead end (validMove): it stops there, braking to
    // it, not driving on into nothing.)
    if (!c.next) { const end = p.length - 0.5, dist = end - c.s; limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = end; }
    // Signals (the same rule as the truck: right on red after a pause). The next one ahead on this
    // path, or past its end the next node's: a path ends 30 m beyond its last node, so the next
    // stop line is only ~12 m into the next path, too late to stop from city speed. (Key
    // p.signals.length stands for that one; it becomes key 0 on the next path.)
    const G = plan.graph;
    let sg: { node: number; phase: number; sLine: number; move: string } | null = null, key = 0;
    for (; key < p.signals.length; key++) if (c.s <= p.signals[key].sLine - 0.8 - half + 0.5) { sg = p.signals[key]; break; }
    if (!sg) {
      // (From the next path, planned already, where it has one: its own line; else reckoned from the
      // street.)
      const e = p.endEdge, N = G.nodes[G.dedgeTo(e)], ai = G.armIndexIn(e), ns = c.next?.signals[0];
      if (ns && ns.node === N.id) sg = { node: ns.node, phase: ns.phase, sLine: p.length + ns.sLine, move: ns.move };
      else if (N.control === "signal") sg = { node: N.id, phase: N.phaseOf[ai], sLine: p.length + G.faceLen(e) - p.endA - N.arms[ai].mouth - STOP_BACK, move: "?" };
    }
    if (sg) {
      const target = sg.sLine - 0.8 - half, dist = target - c.s;
      const state = signalState(G.nodes[sg.node], sg.phase, simTime, plan.seed, prs);
      if (state === "green") { if (c.stopFor === key) c.stopFor = -1; }
      else if (c.committed !== key) {
        if (state === "red" && sg.move === "R" && !c.cable && c.stillT > 1.2 && dist < 1.2) c.committed = key;
        // Stop if it can (about 4.5 m/s^2 at most); once stopping for a light it never changes its
        // mind and runs it.
        else if (c.stopFor === key || dist >= c.v * c.v / 9 - 0.5) {
          c.stopFor = key;
          limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = Math.min(hardStop, target);
          signalBrake = c.v * c.v / (2 * Math.max(dist, 0.1));
        } else c.committed = key;   // too close to stop: go through
      }
    }
    // The junction ahead: booked through it (or waiting at the line for its turn to book), and
    // short of where an earlier booking is still crossing its way.
    const box = this.junction(c, G, simTime, plan.seed, prs);
    if (c.path !== p) return this.drive(c, dt, plan, simTime, prs, truck, truckHeading, peds, index, ignoreId);   // (Its way planned again straight on, straightOn: the step begins again on the new one.)
    c.held = box !== null && !c.bk;
    if (box !== null) {
      const target = box - 0.8 - half, dist = target - c.s;
      if (dist >= c.v * c.v / 9 - 0.5) { limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = Math.min(hardStop, target); signalBrake = Math.max(signalBrake, c.v * c.v / (2 * Math.max(dist, 0.1))); }
      // (Booked and in the junction, short of a car still crossing its way: it stops, hard if it
      // must; rolling on would take it into the other.)
      else if (c.bk && dist > -1) { limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = Math.min(hardStop, Math.max(target, c.s)); signalBrake = Math.max(signalBrake, Math.min(7, c.v * c.v / (2 * Math.max(dist, 0.1)))); }
    }
    // The truck coming in at the gate, landing off an exit ramp or pulling out of a bay across this
    // car's way, or reversing into one, or someone crossing ahead: wait short of it, unless too
    // close to stop. (At junctions the truck is in the bookings.)
    const gw = this.giveWay(c) ?? this.landingWay(c, half) ?? this.sweepWay(c, half) ?? this.crosserWay(c, half);
    c.truckHold = gw !== null;
    if (gw !== null) {
      // (Creeping at the line, it can still stop there.)
      const target = gw - 0.8 - half, dist = target - c.s;
      // (Braking as for a red light, firmly enough to stop there: the eased limit alone trails it.)
      if (dist >= c.v * c.v / 9 - 0.5 || (c.v < 2 && dist > -1.5)) { limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = Math.min(hardStop, Math.max(target, c.s)); signalBrake = Math.max(signalBrake, c.v * c.v / (2 * Math.max(dist, 0.1))); }
    }
    // An all-way stop ahead (on this path, or past its end on the next): a full stop at the line,
    // a second's pause, then on when its turn to book the junction comes (junction, above, keeps it
    // there). Too close to stop: it rolls on through.
    const sgn = this.stopSign(c, p, 0, half) ?? (c.next ? this.stopSign(c, c.next, p.length, half) : null);
    // (Braking as for a red light: at least what ends at the line, or the eased limit trails it.)
    if (sgn !== null) { limit = Math.min(limit, Math.sqrt(5 * Math.max(0, sgn - c.s))); hardStop = Math.min(hardStop, sgn); signalBrake = Math.max(signalBrake, c.v * c.v / (2 * Math.max(sgn - c.s, 0.1))); }
    // A roundabout ahead: give way at its line while anything is moving round the ring near the
    // entry (the truck too); once on it, carry on. (On the ring: a car whose street is the ring, or
    // that is turning onto it, but not one coming off it here or gone on past it, nor one out on the
    // approaches; the truck unless it is parked.)
    for (const y of p.yields) {
      const target = y.sLine - 0.8 - half, dist = target - c.s;
      if (c.s > target + 0.5) continue;
      if (dist > 25) break;
      const N = G.nodes[y.node];
      let busy = false;
      for (const o of this.cars) {
        if (o === c || o.v <= 1 || Math.hypot(o.x - N.x, o.z - N.z) >= 16) continue;
        // (By the junction its path goes through: every car's path goes through one.)
        const r = o.path.route, from = r.d, to = r.edges.length ? r.edges[0] : -1, into = r.before;
        const onRing = !!G.streets[from >> 1].ring, joining = to >= 0 && !!G.streets[to >> 1].ring;
        if (!onRing && !joining) continue;                       // out on an approach street
        if (G.dedgeTo(from) === y.node && (!joining || o.s > into)) continue;   // coming off the ring here, or gone on past
        busy = true; break;
      }
      if (!busy) for (const o of truck) if (!o.still && Math.hypot(o.x - N.x, o.z - N.z) < 14) { busy = true; break; }   // (not parked)
      if (busy && dist >= c.v * c.v / 9 - 0.5) { limit = Math.min(limit, Math.sqrt(5 * Math.max(0, dist))); hardStop = Math.min(hardStop, target); }
      break;
    }
    // What's ahead in this lane: other vehicles, the truck, pedestrians.
    // (Judged along the street, not the car's own heading: easing across lanes after a turn, that
    // points at the kerb, and a truck parked in the kerb lane would seem to be dead ahead.)
    const turningNow = Number.isNaN(p.lastOffset), hr = turningNow ? c.h : p.lastLineH;
    const fx = Math.cos(hr), fz = -Math.sin(hr), lx = -fz, lz = fx;   // forward, right
    let gap = Infinity, stillGap = NaN, truckBehind = Infinity, otherLaneBlocked = false, stillAhead = Infinity, gapOwner = -1, gapPed = false, truckAhead = Infinity, gapV = 0;
    const look = 10 + c.v * 2.4;   // far enough to stop comfortably from city speed
    // (A car pulling out round something parked is judged to move passLat across per metre it rolls
    // on. That is PASS_LAT, or less at speed, where drive's easing across tops out at 1.4 m/s.)
    const passLat = Math.min(PASS_LAT, 1.2 / Math.max(c.v, 1));
    // The lane we'd move into: the inner lane 3 m to the left, or back to the kerb lane. (`side`
    // below is measured to the right: (lx, lz) points right of the heading.) Its middle is measured
    // from where the car is now: part way over, the lane beyond the one it is moving into is not it.
    const otherLane = (c.dodge < -LANE_GAP / 2 ? 0 : -LANE_GAP) - c.dodge;
    const reach = Math.max(look, 45) + half + 12;   // nothing further away matters
    // (Where the path takes the car sideways over the next dAhead m, as a lane change for a turn
    // ahead does: the truck in the lane it is moving into is ahead of it too.)
    const dAhead = Math.max(8, c.v * 1.6), pe = turningNow ? null : p.peek(Math.min(c.s + dAhead, p.length), this.gw1);
    // (Its path's lane, not where it has moved over to: kept over, it stays there.) A car that holds
    // the inner lane to pass something parked, as the merge hold below does, has the path's easing
    // back to the kerb lane left out. That is so with something parked ahead in the kerb lane last
    // step, or with the car already held in the inner lane past it. Counted, the easing put what is
    // parked in the kerb lane ahead in its way, and the car stopped behind it.
    // (Held over means in the inner lane. One further over, out of a wide swing or carried out of a
    // left turn, is let back as any car is and is not held across the centre line.)
    const latPath = pe ? (pe.x - c.x) * lx + (pe.z - c.z) * lz + c.dodgeTarget : 0;
    const offAhead = pe && !Number.isNaN(p.lastOffset) ? p.peekOffset : NaN;
    // (With a turn begun by dAhead, its way is judged along its path, as in a turn, onWay below. The
    // sideways move to that point, latPath, spread evenly along the way there, cut the corner: a Ryder
    // pulled into the junction before its wide right took the truck's ramp room at the corner for in
    // its lane, its path clear of it, and stood there: seed 18's second stop.)
    const turnAhead = !!pe && Number.isNaN(p.peekOffset);
    const mergeAhead = offAhead > p.lastOffset + 0.05;
    const heldOver = c.dodge < -0.1 && Math.abs(c.dodge - (LANE_INNER - p.lastOffset)) <= 0.05;
    const holdLane = mergeAhead && (!!c.passStill || heldOver) && !c.cable, latAhead = holdLane ? latPath - (offAhead - p.lastOffset) : latPath;
    // (laneOut finds the lane a turn comes out in, as its path's offset. The path still runs on the
    // turn's curve for a few metres past the junction, where it has no offset, and there the car is still
    // in the turn it is coming out of: tn.)
    const laneOut = (n: { sOut: number } | undefined) => { let o = NaN; if (n) for (let s = n.sOut; s < n.sOut + 10 && s <= p.length && Number.isNaN(o); s++) { p.peek(s, this.gwO); o = p.peekOffset; } return o; };
    const inNode = p.nodes.find((x) => c.s >= x.sLine && c.s <= x.sOut);
    let tn = inNode;
    if (!tn && turningNow) for (const n of p.nodes) if (c.s > n.sOut && c.s - n.sOut < 10) tn = n;
    const turnOut = turningNow || turnAhead ? laneOut(tn ?? p.nodes.find((n) => c.s <= n.sOut)) : NaN;
    // (In a turn that comes out in the inner lane with something parked ahead last step, its way past the turn's end is judged in
    // the inner lane too, where the merge hold keeps it. Judged along its path easing back to the kerb
    // lane, it found what is parked there on its way, and stood in the turn till it went.)
    const holdTurn = turningNow && !!c.passStill && !c.cable && Math.abs(turnOut - LANE_INNER) < 0.05;
    // (A long vehicle is drawn on its axles' chord, chordAt, from where its front axle comes to its
    // turn, where the chord still lies along its lane. Kept square till its middle came to the turn,
    // a bus jumped 0.3 m sideways there.)
    const turnBy = (s: number) => { p.peek(Math.min(s, p.length), this.gwO); return Number.isNaN(p.peekOffset); };
    // (sqIn says the car is in the inner lane and was drawn square to the street last step. It is kept
    // so as its path comes over into the inner lane, as intoInner below moves it, and is judged so
    // against the truck. Drawn square, it has no chord: see where it is drawn, below.)
    const sqIn = !c.cable && !Number.isNaN(p.lastOffset) && c.dodge < -0.01 && c.dodge + p.lastOffset <= LANE_INNER + 0.05 && Math.abs(angleDiff(c.h - p.lastLineH)) < 0.01 && !(c.kind.len > LONG_LEN && turnBy(c.s + c.kind.len * AXLE_AT));
    const sameDirT = Math.cos(truckHeading - c.h) > 0.7;
    // (Caught inside where the truck will reverse already: none of that sweep holds it, ahead or
    // not; it drives on out, and the truck waits for it.)
    let inSweep = false, acrossBoth = false;
    // (Any of its body, as the truck reversing sees it: street life's reverseBlocked.)
    const hx = fx * half, hz = fz * half;
    for (const o of this.sweep) if (segDist(o.x, o.z, c.x - hx, c.z - hz, c.x + hx, c.z + hz) < o.r + c.kind.width / 2 + 0.2) { inSweep = true; break; }
    const scan = (o: Obstacle, isTruck: boolean, ped = false) => {
      // (Not a car waiting short of a junction zone for this one to go by: by its booking, it is
      // clear of this one's way.)
      // (Though in the lane beside, the one this car would move back into, it is still there: this
      // one doesn't move over onto it.)
      const rx = o.x - c.x, rz = o.z - c.z;
      if (rx > reach || rx < -reach || rz > reach || rz < -reach) return;
      const along = rx * fx + rz * fz, side = rx * lx + rz * lz;
      if (!isTruck && !ped && o.owner !== undefined && this.byId.get(o.owner)?.waitFor === c.id) {
        if (Math.abs(along) < half + 8 && Math.abs(side - otherLane) < 1.5 + o.r * 0.5) otherLaneBlocked = true;
        return;
      }
      const standingO = !isTruck && !ped && (this.byId.get(o.owner ?? -1)?.v ?? 9) < 1;
      // (Where the truck reversing into a bay will be: ahead, kept clear of; level with or over
      // the car already, driven on out of before it comes.)
      if (o.sweep && (inSweep || along <= half + o.r)) return;
      // Pulling out round a parked truck: judged from where the car will be by the time it gets
      // there, moved over passLat of the way it rolls on to it, so it keeps rolling as it eases
      // out, but doesn't reach the truck still half in its lane.
      const sideEff = o.still && c.dodgeTarget < c.dodge - 0.1 ? side - Math.max(c.dodgeTarget - c.dodge, -passLat * Math.max(0, along - half - o.r)) : side;
      // (Sideways, the truck's circles are wider than its body: passing it in the next lane, its
      // real half-width counts.)
      // (A parked truck is passed with a little room to spare.)
      const rLat = isTruck ? Math.min(o.r, 1.3) + (o.still ? 0.15 : 0) : o.r + 0.2;
      // (The truck about to turn, a car beside it on the side it turns to (into the inner lane for
      // a left, its rear across the kerb lane for a right), the truck's nose ahead of the car's
      // middle: it treats it as in its lane and drops back behind it. Further ahead than that, it
      // goes on, and the truck waits for it: street life's truckStop.) (The truck standing, the car
      // beside it goes on past, as the truck waits for it. Held only while it stood too, it would edge
      // on a few centimetres a step and stop again, a minute to get by.)
      const truckStill = Math.abs(this.truckPath?.v ?? 0) < 0.1;
      if (isTruck && !o.still && !truckStill && this.truckTurn !== 0 && side * this.truckTurn > 0 && Math.abs(side) < 4.5 && along > 0 && Math.abs(along) <= half + o.r && sameDirT) { gap = Math.min(gap, 0.5); truckAhead = Math.min(truckAhead, 0.5); }
      // (A parked truck alongside, not yet clear of it sideways: held there while it eases out.)
      if (o.still && Math.abs(along) <= half && Math.abs(side) < rLat + c.kind.width * 0.5) { gap = Math.min(gap, 0.5); truckAhead = Math.min(truckAhead, 0.5); }
      // (Something standing beside it, a parked truck or a car, that its body would swing into as
      // it turns on: a long vehicle's tail swings out round a turn. It waits rather than clip it.)
      // (Not a car itself waiting on this one: one of the two goes first.)
      if (!ped && !o.sweep && (o.still || (standingO && this.byId.get(o.owner ?? -1)?.blockedBy !== c.id)) && Math.abs(along) <= half + o.r + 1 && Math.abs(side) < c.kind.width / 2 + o.r + 3 && this.swingsInto(c, o, half, holdLane)) { gap = Math.min(gap, 0.5); if (isTruck) truckAhead = Math.min(truckAhead, 0.5); else gapOwner = o.owner ?? -1; }
      // (Moving over into another lane: what's in it ahead counts where the car is going, a truck,
      // or a car standing there.)
      const standing = standingO;
      const sideLane = (isTruck || standing) && Math.abs(latAhead) > 0.5 ? side - latAhead * Math.min(1, Math.max(0, along) / dAhead) : sideEff;
      // (Turning, judged along the car's own way round, not its heading: a car stopped further
      // round the curve sits off to the side of the heading, but on the way.)
      // (So is the parked truck where the street bends, the car's lane the same there as here. Off its
      // heading, a bus in the inner lane took the truck's nose for in its way, and stood beside it.)
      let onWay = false, bend = false;
      if (isTruck && o.still && !turningNow && !turnAhead && along > half && along < look + o.r && c.s + along <= p.length) { p.peek(c.s + along, this.gw1); bend = Math.abs(p.peekOffset - p.lastOffset) < 0.05; }
      if ((turningNow || turnAhead || bend) && !ped && along > half && along < look + o.r) {
        // (A car pulling out round something parked is judged, as in sideEff, where it will be by then.)
        const d0 = o.still && c.dodgeTarget < c.dodge - 0.1 ? c.dodge + Math.max(c.dodgeTarget - c.dodge, -passLat * Math.max(0, along - half - o.r)) : c.dodge;
        const q = p.peek(Math.min(c.s + along, p.length), this.gw1), d = holdTurn && p.peekOffset > LANE_INNER ? d0 - (p.peekOffset - LANE_INNER) : d0;
        onWay = Math.hypot(o.x - q.x - Math.sin(q.h) * d, o.z - q.z - Math.cos(q.h) * d) < rLat + c.kind.width * 0.5;
      }
      // (A car alongside, or the truck, level or ahead, in the lane this one's path is moving it
      // into: it waits, so the other goes on by, and then moves over behind it. Not the truck
      // standing, which waits for this one in turn.)
      if (!ped && !o.sweep && !(isTruck && truckStill) && Math.abs(latAhead) > 0.5 && Math.sign(side) === Math.sign(latAhead) && Math.abs(side) > 0.8 && along > -0.5 && along <= half + o.r && Math.abs(side - latAhead) < rLat + c.kind.width * 0.5 && o.owner !== ignoreId && 0.5 < gap) { gap = 0.5; gapOwner = o.owner ?? -1; }
      // (And the truck coming up close behind in that lane, moving: the car doesn't move over across
      // its nose, which can't stop in the room left (seed 2539665337's city 16: a van moving over to
      // turn, its tail swinging into the truck's nose). It waits, and moves over once the truck has
      // gone by.)
      if (isTruck && !o.still && Math.abs(this.truckPath?.v ?? 0) > 0.3 && Math.abs(latAhead) > 0.5 && Math.sign(side) === Math.sign(latAhead) && Math.abs(side) > 0.8 && along <= -0.5 && -along - half - o.r < TRUCK_CUT_ROOM + Math.abs(this.truckPath?.v ?? 0) * 1.5 && Math.abs(side - latAhead) < rLat + c.kind.width * 0.5 && sameDirT && 0.5 < gap) { gap = 0.5; truckAhead = Math.min(truckAhead, 0.5); }
      // (Turning, straight ahead of its heading is off its way but for just in front of it. The truck
      // parked counts only on its way: pointed across the street it turns into, the car took it parked
      // in the lane beside its own for just in front of it, and stopped in the turn.)
      const inLine = !bend && (Math.abs(sideEff) < rLat + c.kind.width * 0.5 || (!turnAhead && Math.abs(sideLane) < rLat + c.kind.width * 0.5)) && (!turningNow || ped || (along < half + o.r + 1.5 && !(isTruck && o.still)));
      if (along > half && along < look + o.r && (onWay || inLine) && o.owner !== ignoreId) {
        const g = along - half - o.r;
        if (g < gap) { gap = g; gapOwner = o.owner ?? -1; gapPed = ped && !o.rider; gapV = ped || o.still ? 0 : isTruck ? Math.abs(this.truckPath?.v ?? 0) : (this.byId.get(o.owner ?? -1)?.v ?? 0); if (o.still) stillGap = g; }
        if (isTruck) truckAhead = Math.min(truckAhead, g);
      }
      // Something parked in this lane ahead (the truck at a stop, its ramp out behind it) that the
      // car can pass in the inner lane is seen well before the car reaches it. It is measured from the
      // lane the car's path is in by then, round a bend or eased back to the kerb lane after a turn.
      // The inner lane at that point must be clear of everything parked, not only of it. Something
      // parked across both lanes is queued behind instead. (Judged by each circle alone, a truck
      // angled across both lanes, or the truck and its spare at a swap, was taken for one to pass,
      // and a bus moved out into the inner lane and stood against it there. Nor does a part in the lane
      // with the inner lane clear beside it count while another part on along it fills both,
      // acrossBoth: counted, a sedan moved out to pass the truck, its ramp out across the inner lane,
      // and stood behind the ramp.)
      // (What is parked in the car's own lane on along its way, ownLane, never blocks the lane beside:
      // where that lane is clear is judged here. By where it lies square to the car's heading, a part
      // of the truck on round a bend lay off to the side, and a van behind it, taking it for one in
      // the lane beside, waited to move over until the truck left.)
      let ownLane = false;
      if (o.still && !ped && along > half && along < 45 + o.r) {
        const P = c.s + along <= p.length ? p : c.next, sa = P === p ? c.s + along : c.s + along - p.length;
        if (P && sa <= P.length) {
          const q = P.peek(sa, this.gw1), off = P.peekOffset, di = Number.isNaN(off) ? -LANE_GAP : LANE_INNER - off;
          const reachL = rLat + c.kind.width * 0.5;
          const ix = q.x + Math.sin(q.h) * di, iz = q.z + Math.cos(q.h) * di;
          if (Math.hypot(o.x - q.x, o.z - q.z) < reachL) {
            ownLane = true;
            if (truck.every((t) => !t.still || Math.hypot(t.x - ix, t.z - iz) >= Math.min(t.r, 1.3) + 0.15 + c.kind.width * 0.5)) stillAhead = Math.min(stillAhead, along - half - o.r);
            else acrossBoth = true;
          }
        }
      }
      // (Or coming up behind in it, faster: in the mirror, 3 s off at most. Or a vehicle ahead in
      // it, slower, that this one would close on within 3 s: moved over into it, it would come up
      // onto its back. Or coming the other way in it, as in the oncoming lane: 3 s off at their speed and
      // this one's.)
      const oc = ped || o.still ? undefined : isTruck ? null : this.byId.get(o.owner ?? -1);
      const ov = oc === undefined ? 0 : oc === null ? Math.abs(this.truckPath?.v ?? 0) : oc.v;
      const oncoming = oc === null ? Math.cos(truckHeading - c.h) < -0.5 : !!oc && Math.cos(oc.h - c.h) < -0.5;
      // (A car wholly behind this one that stands stuck behind it, part in that lane as a car still in
      // its turn is, doesn't count. Counted, each waited on the other, this one to move over and that
      // one for this one. One level with this one's tail still counts, as this one would swing into it.
      // Nor does one wholly behind that stands held at its junction's line count: it waits there, its
      // way out of the junction perhaps blocked by this one.)
      if (along < half + 8 + (oncoming ? (ov + c.v) * 3 : ped ? 0 : Math.max(0, c.v - ov) * 3) && along > -(half + 8 + (oncoming ? 0 : Math.max(0, ov - c.v) * 3)) && Math.abs(side - otherLane) < 1.5 + o.r * 0.5 && !ownLane && !(oc && along < -(half + o.r) && (this.stuckBehind(oc, c.id) || (!!oc.held && oc.v < 0.5)))) otherLaneBlocked = true;
      // (The truck behind: the gap from its front to this car's back.)
      if (isTruck && along < -half && along > -45 && Math.abs(side) < 2) truckBehind = Math.min(truckBehind, -along - half - o.r);
    };
    for (const o of truck) scan(o, true);
    const obs = this.obstacles;
    for (let k = 0; k < obs.length; k++) if (obs[k].owner !== c.id) scan(obs[k], false);
    // Pedestrians: someone standing at the edge of the lane (waiting to cross) holds a car up
    // for a few seconds at most, then it edges past; they never wait on each other for good.
    // (They never edge past a cyclist in the lane, nor does waiting behind one count toward it.)
    for (const o of peds) if (c.pedT < 5 || o.rider) scan(o, false, true);
    // (In a turn or coming to one, what is parked just past it is found along the car's path, as the heading points
    // elsewhere. Found by the heading alone, it was seen only as the turn ended, too late to swing
    // wide of it, and the car stopped dead against it.)
    if ((turningNow || turnAhead) && !c.cable) for (const o of truck) {
      if (!o.still || o.sweep || Math.abs(o.x - c.x) > 30 || Math.abs(o.z - c.z) > 30) continue;
      for (let a = half; a < 25 && c.s + a <= p.length; a += 1) {
        const q = p.peek(c.s + a, this.gw1), reachL = Math.min(o.r, 1.3) + 0.15 + c.kind.width * 0.5;
        if (Math.hypot(o.x - q.x, o.z - q.z) >= reachL) continue;
        const oq = p.peekOffset;
        // (It is on the car's way unless the car will have moved clear over by there, as in scan. With
        // the lane beside it full, a car drove on into the turn and stood wedged against it. One whose
        // way only comes near it, with none of the 0.15 m to spare, drives on: scan stops it if it must.)
        // (Out of the turn in the inner lane, its path easing back to the kerb lane, it is held in the inner one: the merge hold.)
        const d = (c.dodgeTarget < c.dodge - 0.1 ? Math.max(c.dodgeTarget, c.dodge - passLat * (a - half)) : c.dodge) - (oq > turnOut ? oq - turnOut : 0), g = a - half;
        if (g < gap && Math.hypot(o.x - q.x - Math.sin(q.h) * d, o.z - q.z - Math.cos(q.h) * d) < reachL - 0.15) { gap = stillGap = g; gapOwner = -1; gapPed = false; gapV = 0; truckAhead = Math.min(truckAhead, g); }
        // (The inner lane is measured there from the lane its path comes out in.)
        const di = Number.isNaN(oq) ? -LANE_GAP : LANE_INNER - oq, ix = q.x + Math.sin(q.h) * di, iz = q.z + Math.cos(q.h) * di;
        if (truck.every((t) => !t.still || Math.hypot(t.x - ix, t.z - iz) >= Math.min(t.r, 1.3) + 0.15 + c.kind.width * 0.5)) stillAhead = Math.min(stillAhead, a - half); else acrossBoth = true;
        break;
      }
    }
    if (acrossBoth) stillAhead = Infinity;
    // (Something parked ahead in its lane that it can pass is queued behind PASS_ROOM further back,
    // room to pull out round it from a stand: a car moves across only as it rolls on (LAT_PER_V).
    // One already closer stops short, not dead. passBack keeps how much further back, so byTruck
    // still sees the truck set its gap.)
    let passBack = 0;
    if (gap === stillGap && stillAhead < Infinity && !c.cable) { const g = Math.max(gap - PASS_ROOM - (LANE_GAP - 3) / PASS_LAT, Math.min(gap, 0)); passBack = gap - g; gap = g; }
    // The truck behind, heading our way: move over if we can.
    const sameDir = Math.cos(truckHeading - c.h) > 0.7;
    // (Through a junction straight on, the path has no lane offset either, but the car keeps to its
    // lane: only a turn takes it back to the path.)
    // (Coming out of a turn with something parked in the lane just past it, its heading within
    // 45 degrees of the street's it is turning into, or what is parked within 10 m: it may start
    // moving over now, as a driver swings wide round a truck parked by the corner. Held in the
    // turn, it crept up behind it.) (The same holds up to 10 m past the junction, where its path is still on
    // the turn's curve. Counted as turning there, a bus stood 1.7 m behind a truck parked just past the
    // corner, the lane beside it clear.)
    const tail = Number.isNaN(p.lastOffset) && !!tn && tn.move !== "S" && stillAhead < 35 && !c.cable && (stillAhead < 10 || Math.cos(p.peek(tn.sOut, this.gwO).h - c.h) > 0.7);
    const turning = Number.isNaN(p.lastOffset) && (!inNode || inNode.move !== "S") && !tail, laneChanging = !Number.isNaN(p.lastOffset) && Math.abs(p.lastOffset - LANE_KERB) > 0.1;
    let rightSoon = false;
    for (const t of p.turns) if (t.dir === 1 && t.s - c.s < 30 && t.s > c.s) rightSoon = true;
    // Which way the path's lane offset last moved: up means easing from the inner lane back to
    // the kerb lane (after a turn), which is the wrong way with a truck parked ahead.
    const off = turning ? LANE_INNER : Number.isNaN(p.lastOffset) ? (c.lastO ?? LANE_KERB) : p.lastOffset;
    if (Math.abs(off - (c.lastO ?? off)) > 1e-4) c.mergeUp = off > (c.lastO ?? off);
    c.lastO = off;
    const merging = laneChanging && (!!c.mergeUp || mergeAhead);
    // The truck in this lane close ahead (moving slowly or stopped): pass it now rather than queue.
    const truckClose = truckAhead < 14 && sameDirT;   // (not one coming the other way)
    // (Past what it held the inner lane for, with its path still easing back to the kerb lane, it
    // holds on in the inner lane until the easing ends, then moves over as any car does. Let go part
    // way, it was drawn at once along the eased path, swung up to 19 degrees and jumped sideways.)
    const mergeHold = !c.cable && ((merging && (stillAhead < 40 || truckClose)) || ((merging || mergeAhead) && heldOver));
    if (mergeHold) {
      // Coming out of a turn in the inner lane with a parked truck
      // ahead in the kerb lane: stay in the inner lane rather than merge in behind it, then pass.
      c.dodgeTarget = THREE.MathUtils.clamp(-(p.lastOffset - LANE_INNER), -LANE_GAP, 0); c.holdT = 4;
      // (Taken at once within 0.1 m: it only cancels the path's own easing back to the kerb, so the
      // car isn't moving sideways at all. Eased, it lags and the car drifts toward the truck. A car
      // further back toward the kerb, its hold starting part way through the easing, moves over to
      // the inner lane as any car moves over, and is held in it once it gets within 0.1 m, as heldIn
      // below marks it. Snapped, it jumped up to 2.9 m sideways in a step.)
      if (c.dodge >= c.dodgeTarget && c.dodge - c.dodgeTarget <= 0.1) { c.dodge = c.dodgeTarget; c.dodgeV = 0; }
    } else if (!c.cable) {
      // (A right turn just ahead keeps a car in the kerb lane, but not with the truck stopped in it
      // short of the corner: then it pulls round the truck and swings wide into the turn.)
      const passTruck = stillAhead < 35 || truckClose;
      // (In the inner lane already, its path easing over into it too: it keeps where it is, and is
      // moved back as the path comes over, below. Sent back to its path, it moved out of the inner
      // lane toward the kerb as the path moved in. One further over than the inner lane eases back to it.)
      if (offAhead < p.lastOffset - 0.05 && c.dodge < -0.1 && c.dodge + p.lastOffset <= LANE_INNER + 0.05) c.dodgeTarget = Math.max(c.dodge, LANE_INNER - p.lastOffset);
      // (Back over to the kerb lane only when it is clear alongside: else it stays out, in its own
      // lane, until there is a gap.)
      else if ((laneChanging || turning || (rightSoon && !passTruck)) && c.dodge < -LANE_GAP / 2 && otherLaneBlocked && !turning) c.dodgeTarget = c.dodge;
      else if (laneChanging || turning || (rightSoon && !passTruck)) c.dodgeTarget = 0;
      // (The lane it is moving over into filled before it got half way: back into its own. Kept
      // moving over, it would come up against what is there and stand half across both.)
      else if ((sameDir && truckBehind < 40 && this.truckTurn !== 1) || stillAhead < 35 || truckClose || (gap < 12 && c.stillT > 1.5)) { if (c.dodge < -LANE_GAP / 2 || !otherLaneBlocked) { c.dodgeTarget = -LANE_GAP; c.holdT = 4; } else c.dodgeTarget = 0; }
      else if ((c.holdT -= dt) <= 0 && (c.dodge > -LANE_GAP / 2 || !otherLaneBlocked)) c.dodgeTarget = 0;
      // (Coming out of a turn, in the junction or past it on the turn's curve, it moves over no further than the inner lane of the
      // street it turns into, as the path's lane a little on shows it. There is no lane on the curve
      // to hold it to, so moved over out of a left turn ending in the inner lane, it would cross
      // into the oncoming lane.)
      if (tail) { const oa = laneOut(tn); if (!Number.isNaN(oa)) c.dodgeTarget = Math.max(c.dodgeTarget, Math.min(0, LANE_INNER - oa)); }
    }
    // (heldIn says the car is held in the inner lane, under the merge hold and within 0.1 m of that
    // lane. Only such a car is kept in its place against the path's easing and drawn square to the
    // street. Made so as soon as the hold began, part way back to the kerb, it swung up to 19 degrees
    // in a step.)
    const heldIn = mergeHold && Math.abs(c.dodge - (LANE_INNER - p.lastOffset)) <= 0.1;
    const sq = heldIn || sqIn;
    // Speed, as a driver keeps it (the Intelligent Driver Model): towards the limit (the road's, a
    // turn's, a stop ahead's), easing off as it nears it, and behind whatever is ahead keeping its
    // own time gap and standing gap, closing slower on one going slower. Each driver has their own
    // (spawn). Only an overlap stops a car dead.
    {
      const A = c.dA, B = c.dB, v0 = Math.max(0.1, limit);
      let want = A * (1 - (c.v / v0) ** 4);
      if (gap < Infinity) {
        if (gap < -1) hardStop = Math.min(hardStop, c.s);
        const sStar = c.dS0 + Math.max(0, c.v * c.dT + c.v * (c.v - gapV) / (2 * Math.sqrt(A * B)));
        want -= A * (sStar / Math.max(gap, 0.2)) ** 2;
      }
      want = THREE.MathUtils.clamp(want, -8, A);
      // (No instant changes in braking: the pedal moves at up to 9 m/s^3; stamped on, faster, when
      // something cuts in close ahead.)
      const stamp = want < c.acc - 3 && gap < c.v * 1.2 + 3 ? 30 : 9;
      c.acc += THREE.MathUtils.clamp(want - c.acc, -stamp * dt, 9 * dt);
      if (gap < 0.4 && c.v > 0) c.acc = Math.min(c.acc, -8);   // cut in on: a hard stop, but not a dead one
      // Stopping for a light: at least the braking that ends at the line (the eased pedal above
      // trails the stop and would reach it still rolling).
      if (signalBrake > 1.5) c.acc = Math.min(c.acc, -Math.min(signalBrake, 7));
      c.v = Math.max(0, c.v + c.acc * dt);
      if (c.v === 0 && c.acc < 0) c.acc = 0;
    }
    let ds = c.v * dt;
    // (Moved over off its lane's line round a curve, its own line is longer or shorter than the
    // lane's by its offset times the turn: it goes along the lane that much slower or faster, so the
    // car itself keeps the speed it has, not swinging wide round a corner faster than it drives.)
    if (ds > 0 && Math.abs(c.dodge) > 0.05 && c.s + 1 <= p.length) {
      const h0 = p.peek(c.s, this.gwS).h, h1 = p.peek(c.s + 1, this.gwS).h;
      ds /= THREE.MathUtils.clamp(1 + c.dodge * Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)), 0.5, 2);
    }
    // (Told to stop with no room left to, it brakes at PANIC_BRAKE and runs on past, as a driver
    // does. Held there, it went from its speed to nothing in a step.)
    if (c.s + ds > hardStop) {
      const v = was - PANIC_BRAKE * dt;
      if (v > 0.5 && hardStop - c.s < was * was / (2 * PANIC_BRAKE)) { c.v = Math.min(c.v, v); ds = c.v * dt; }
      else { ds = Math.max(0, hardStop - c.s); c.v = 0; }
    }
    // (Never on into the truck, whatever it has misjudged: a step that would take any of it into
    // the truck's body, or nearer it once there, swinging its tail round a turn beside it, cutting
    // across its nose, it doesn't take. It waits where it is till there is room. (Unless it is only
    // sliding by, close beside it, its way opening out again a little on without touching it.) (Nor
    // does it wait when it keeps level with it, within TRUCK_LEVEL and no further into it. One set down
    // touching its nose at a city's start, its way running on alongside, stood there for good, and
    // the truck, its booking waiting on it, stood behind it.)
    if (ds > 0) {
      const g1 = this.truckGap(c, c.s + ds, this.heldDodge(c, c.s + ds, heldIn), truck, sq), g0 = this.truckGap(c, c.s, c.dodge, truck, sq);
      if (g1 < Math.min(TRUCK_ROOM, g0) && !(g1 >= -TRUCK_LEVEL && (g1 >= g0 - TRUCK_LEVEL || this.slidesBy(c, truck, heldIn, sq)))) { ds = 0; c.v = 0; c.acc = 0; }
    }
    // (A car held in the inner lane is moved over at once by as much as its path eases it back, so it
    // doesn't drift a step's worth toward what it is passing.)
    if (heldIn && ds > 0) { c.dodge = c.dodgeTarget = this.heldDodge(c, c.s + ds, true); c.dodgeV = 0; }
    c.s += ds; c.odo = (c.odo ?? 0) + ds;
    c.stillT = c.v < 0.05 ? c.stillT + dt : 0;
    c.slowT = c.v < 0.5 ? c.slowT + dt : 0;
    c.blockedBy = gap < 3 ? gapOwner : -1;
    c.byTruck = gap < 3 && truckAhead <= gap + passBack;
    c.pedT = gap < 3 && gapPed ? c.pedT + dt : c.v > 2 ? 0 : c.pedT;
    c.passStill = stillAhead < 35;
    // Ease across: the sideways rate builds and fades gently and is tied to forward speed, so a
    // lane change takes 12-15 m of road at speed. It is at most LAT_PER_V of the forward speed, as
    // a car's wheels steer it across, so a car moves across only while it rolls on. Standing, it never
    // moves sideways: one too close behind something parked to pull out round it waits there.
    {
      const rate = Math.min(1.4, 0.2 * c.v + 0.6, LAT_PER_V * c.v);
      const want = THREE.MathUtils.clamp(1.6 * (c.dodgeTarget - c.dodge), -rate, rate);
      c.dodgeV += THREE.MathUtils.clamp(want - c.dodgeV, -1.2 * dt, 1.2 * dt);
      c.dodgeV = THREE.MathUtils.clamp(c.dodgeV, -rate, rate);
      const d0 = c.dodge;
      c.dodge += c.dodgeV * dt;
      // (In a lane: settled. One coming over from beyond the next lane, a cable car crossing over to
      // its own track turned round at the end of its line (turnRound), settles as it gets there.)
      if ((d0 >= -LANE_GAP && c.dodge <= -LANE_GAP) || (d0 <= 0 && c.dodge >= 0) || (d0 < -LANE_GAP && c.dodge >= -LANE_GAP)) { c.dodge = THREE.MathUtils.clamp(c.dodge, -LANE_GAP, 0); c.dodgeV = 0; }
      // (Not sideways into the truck, or anything of it standing: moving back over with the truck
      // alongside, it waits till there is room.)
      if (c.dodge !== d0 && this.truckGap(c, c.s, c.dodge, truck, sq) < Math.min(TRUCK_ROOM, this.truckGap(c, c.s, d0, truck, sq))) { c.dodge = d0; c.dodgeV = 0; }
    }
    // Next intersection: plan on from the end of this path.
    let turned = false;
    if (c.s >= p.length - 0.5 - 1e-6) {
      // (From where the car is, by the move already picked for the next plan; then the one after.)
      const past = p.endA - (p.length - c.s);
      // (With no next plan there is no way on: validMove found none from this street's end, and
      // would find none again.)
      const now = c.next ? this.planOn(G, p, c.cable, past, c.next.route.edges[0]) : null;
      // (No way on, a rare dead end: gone, out of sight; in sight, it stands at the end of its way,
      // where it braked to a stop (drive, endStop), till it is out of sight.)
      // (A cable car, after a layover there (CABLE_LAYOVER), turns round to go back along its line on
      // the other track: turnRound.)
      if (!now) {
        if (this.unseen(G, c)) { this.cars.splice(index, 1); return; }
        c.v = 0; c.acc = 0;
        // (Tried again every couple of seconds where it can't, not every step.)
        if (c.cable && c.stillT > CABLE_LAYOVER && Math.floor((c.stillT - CABLE_LAYOVER) / 2) !== Math.floor((c.stillT - dt - CABLE_LAYOVER) / 2) && this.turnRound(G, c)) turned = true;
      } else {
        const next = p.signals.length;   // the next node's signal, already judged from this path
        c.path = now;
        if (c.way) c.wayAt!++;
        c.next = this.planOn(G, now, c.cable, now.endA, c.way?.[c.wayAt! + 1]);
        c.s = 0; c.committed = c.committed === next ? 0 : -1; c.stopFor = c.stopFor === next ? 0 : -1;
      }
    }
    c.path.eval(c.s, this.pose);
    // (A car in the inner lane, or moving over into it, as its path eases over into the inner lane
    // too, for a left turn on: moved back by as much as its path moves over, it stays in the inner
    // lane, and it is never sent further over than that lane. Measured from its path, as moving
    // over is, it went on with the path past the centre line into the oncoming lane.)
    const o1 = c.path === p ? c.path.lastOffset : NaN, intoInner = !c.cable && o1 < o0 && c.dodge < -0.1 && c.dodge + o0 <= LANE_INNER + 0.05;
    if (intoInner) { c.dodge = Math.min(0, c.dodge + (o0 - o1)); c.dodgeV = Math.max(0, c.dodgeV); }
    if (!c.cable && !Number.isNaN(o1)) c.dodgeTarget = Math.max(c.dodgeTarget, Math.min(0, LANE_INNER - o1));
    // (A car held in the inner lane, as heldIn marks it, against its path easing it back to the kerb
    // lane is drawn square to the street, as it goes. The path's own heading angles across it. One
    // that reaches the inner lane part way through its path's easing into that lane is drawn along
    // its path, as a car moving over is. Square to the street, it swung round by up to 10 degrees
    // there. One already in the inner lane, drawn square, as the easing begins stays square, as sqIn
    // marks it. Drawn along its path, its tail swung into the truck parked beside it.)
    // (Drawn square, it is set straight in its lane, with no chord, chordAt, of a path it doesn't
    // follow. A long vehicle placed on the chord of its path easing back to the kerb lane stood up to
    // 0.35 m out of the inner lane toward the kerb, too close to pass the truck parked there: seed 18's
    // second stop.)
    const square = !Number.isNaN(c.path.lastOffset) && c.path === p && sq;
    const D = square ? this.noChord : this.chordAt(c, c.path, c.s);
    let h = (square ? c.path.lastLineH : this.pose.h) + D.h;
    // (One caught by the hold part way through a steep easing turns square over a few steps, at most
    // HELD_TURN a step. Squared at once, it swung 18 degrees in a step. Drawn along its path until the
    // easing flattened, it slid along at that angle for a second or two.)
    if (heldIn && square) { const d = Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)); if (Math.abs(d) > HELD_TURN) h = c.h + Math.sign(d) * HELD_TURN; }
    c.x = this.pose.x + D.x + Math.sin(h) * c.dodge; c.z = this.pose.z + D.z + Math.cos(h) * c.dodge;   // negative dodge: to the left
    c.h = h;
    // (Turned round, its two ends alike: drawn so from this step on, not swung round between them.)
    if (turned) { c.px = c.x; c.pz = c.z; c.ph = c.h; c.yaw = c.pyaw = c.h; }
    else this.steer(c);
  }
  // The heading car c's body is drawn at (yaw): its rear axle, AXLE_AT of its length behind its
  // middle, rolls along the body and never sideways, so the body turns by as much of the step as its
  // middle moves across it, over the axle's distance from the middle. Round a turn it lags the
  // lane's heading a little, its back wheels cutting inside, and it points the way it moves over
  // into another lane. (Turned about its middle to the lane's heading, as it is judged, its back
  // wheels slid outward up to 25 degrees round a corner.) The body is kept within YAW_OFF of the
  // lane's heading, where a long vehicle's turn is tighter than its wheelbase can follow.
  private steer(c: Car) {
    const b = c.kind.len * AXLE_AT, dx = c.x - c.px, dz = c.z - c.pz;
    let y = c.yaw;
    for (let k = 0; k < 2; k++) { const m = c.yaw + angleDiff(y - c.yaw) / 2; y = c.yaw - (dx * Math.sin(m) + dz * Math.cos(m)) / b; }
    const off = angleDiff(y - c.h);
    c.yaw = c.h + THREE.MathUtils.clamp(off, -YAW_OFF, YAW_OFF);
  }
  // Cable car c, standing at the end of its line, turned round to go back along it on the other
  // track (its two ends alike): its way from where it stands back along the street it is on, the
  // way it came, crossing over to that track as it pulls away (from the next lane over and more).
  // Whether it could be.
  private turnRound(G: CityGraph, c: Car): boolean {
    const p = c.path, e = p.endEdge, a = p.endA - (p.length - c.s), back = e ^ 1;
    const mv = this.validMove(G, back, true);
    if (mv < 0) return false;
    const path = new Path(G, { d: back, before: a, edges: [mv], after: Math.min(30, G.faceLen(mv) / 2), through: true, lane: p.endLane });
    const o = p.peek(c.s, this.gw0), ox = o.x, oz = o.z, q = path.peek(0, this.gw1);
    // (Where it stands, across the new way's lane: its sideways turned round with it.)
    const dodge = -c.dodge + (ox - q.x) * Math.sin(q.h) + (oz - q.z) * Math.cos(q.h);
    if (dodge < -9 || dodge > 0.05 || Math.abs(Math.cos(q.h - o.h) + 1) > 0.05) return false;
    c.path = path; c.next = this.planOn(G, path, true, path.endA); c.s = 0; c.bk = null; c.committed = -1; c.stopFor = -1;
    c.dodge = Math.min(0, dodge); c.dodgeTarget = -LANE_GAP; c.dodgeV = 0; c.stillT = 0;
    return true;
  }

  // For test renders (tools/run/views.ts, view=traffic) these give the vehicle (not a Ryder truck) nearest (x, z),
  // or one by its id, as it stands: where it is, its heading and its length.
  vehicleNear(x: number, z: number): number { let best = -1, bd = Infinity; for (const c of this.cars) { if (c.model) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c.id; } } return best; }
}
// Whether a vehicle `len` by `width` at x, z heading h is out of the truck's sight from `eye`
// (citygraph.ts outOfSight): its middle, nose and tail, and its four corners (its centre line
// hidden behind a block's corner, a corner of it can still show past it).
const SIGHT_AT = [[0, 0], [0.5, 0], [-0.5, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]];
export function vehicleUnseen(G: CityGraph, eye: { x: number; z: number; h: number }, x: number, z: number, h: number, len: number, width: number): boolean {
  const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
  for (const [u, v] of SIGHT_AT) { const a = u * len, b = v * width; if (!outOfSight(G, eye, x + fx * a + rx * b, z + fz * a + rz * b)) return false; }
  return true;
}
// The truck's body as circles for traffic and pedestrians: along the box, and along a trailer at
// its articulation.
// (`carriage`: in the Victorian city, its team's nose: truckspec.ts truckExtents.)
export function truckObstacles(model: TruckModel, x0: number, z0: number, h: number, trailerYaw: number, out: Obstacle[], carriage = false) {
  const spec = SPECS[model], fx = Math.cos(h), fz = -Math.sin(h);
  const trailer = spec.fifthWheel !== undefined;
  const front = truckExtents(model, carriage).front, rear = trailer ? -1.5 : spec.cargo ? spec.cargo.x0 - 0.1 : -1.4;
  // (And one at the nose: the steps can end up to a step short of it, leaving its corners, which
  // swing out wide reversing into a bay, outside every circle.)
  let a = rear + 1.2;
  for (; a <= front - 1.0; a += 2.2) out.push({ x: x0 + fx * a, z: z0 + fz * a, r: 1.5 });
  if (a - 2.2 < front - 1.05) out.push({ x: x0 + fx * (front - 1.0), z: z0 + fz * (front - 1.0), r: 1.5 });
  if (trailer) {
    const th = h + trailerYaw, tx = Math.cos(th), tz = -Math.sin(th), kx = x0 + fx * (spec.fifthWheel ?? 0), kz = z0 + fz * (spec.fifthWheel ?? 0);
    // (Every 1.1 m: a car judges them at 1.3 m, the trailer's half width (truckGap), and at 2.2 m
    // apart the trailer's side between two stood 0.6 m outside both. A bus turning out of the lane
    // beside a tractor turning the other way swung its tail that far into the trailer.)
    for (let a = -1; a >= -14.5; a -= 1.1) out.push({ x: kx + tx * a, z: kz + tz * a, r: 1.5 });
  }
}

// A vehicle's row of circles (Traffic.carCircles): how many, their radius, the end ones' distance
// from its middle and the spacing. (Rows are kept per kind, since every car asks every step.)
const ROWS = new Map<number, { n: number; r: number; e: number; d: number }>();
function circleRow(L: number, w: number): { n: number; r: number; e: number; d: number } {
  const key = Math.round(L * 100) * 10000 + Math.round(w * 100);
  let R = ROWS.get(key);
  if (!R) {
    const n = Math.max(2, Math.ceil(L / (w * 1.1))), step = L / n, r = Math.max(w * 0.55, step * 0.55), e = Math.max(0, Math.min(L / 2 - step / 2, L / 2 - r + 0.3));
    R = { n, r, e, d: 2 * e / (n - 1) };
    ROWS.set(key, R);
  }
  return R;
}

// The street nearest (x, z) by its centre line (with tracks, for a cable car), round the point's
// tile, or -1.
// The distance from (x, z) to the segment (x0, z0)-(x1, z1).
// To the centimetre: a booking's footprint and zones are saved with street life's keyframes (as
// short numbers), and kept so when made, so a scrub replays them as they were.
function cm(v: number): number { return Math.round(v * 100) / 100; }
// How far (x, z) is from a box centred on (cx, cz), heading h, half length hl and half width hw
// (0 inside it).
function boxDist(x: number, z: number, cx: number, cz: number, h: number, hl: number, hw: number): number {
  const dx = x - cx, dz = z - cz, u = dx * Math.cos(h) - dz * Math.sin(h), v = dx * Math.sin(h) + dz * Math.cos(h);
  return Math.hypot(Math.max(0, Math.abs(u) - hl), Math.max(0, Math.abs(v) - hw));
}
function segDist(x: number, z: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l2)) : 0;
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
}
function nearestStreet(G: CityGraph, x: number, z: number, cable: boolean): number {
  let best = -1, bd = Infinity;
  const gx = Math.floor(x / BLOCK), gz = Math.floor(z / BLOCK);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++)
    for (const id of G.tile(gx + dx, gz + dz).streets) {
      if (cable && !G.streets[id].tags.cable) continue;
      const [s, o] = G.toStreet(id, x, z), st = G.streets[id], d = Math.abs(o) + Math.max(0, -s, s - st.len);
      if (d < bd || (d === bd && id < best)) { bd = d; best = id; }
    }
  return best;
}
