// Test: every unit of every cargo is carried into the truck and set down where it then rides, and
// taken up from there: none appears, vanishes or moves in the truck. Each cargo's stops are staged
// on their own (src/stage.ts) in the truck it needs, picked up and dropped, with the fewest and the
// most units a stop moves and one between, and stepped through every DT seconds. Each step it
// takes every unit the bed shows (chores.ts bedUnits) and every unit the crew holds (loads.ts
// buildCarried's units, a walk-on herd's animals; a dolly under a crate in either, loads.ts bedPieces), and fails on:
//  - a unit that moves in the bed;
//  - a unit that comes into the bed where nothing carried stood, or leaves it with nothing carried
//    standing there (a dolly under the load counts as a unit);
//  - a unit held in the truck that is there one step and gone the next (or the other way round)
//    without coming from or going into the bed;
//  - a unit that is turned another way from the bed's as it goes into or comes out of the bed, or
//    that is spun round as it is stowed;
//  - a unit that changes colour as it goes into or comes out of the bed (a warning only).
// Then the same through whole journeys, every stop of them (with the forklift's stacks beside a
// flatbed, and docks, which a staged stop has not).
// Args (all optional): model:cargo:kind:units ... (staged stops), or "journey" (the journeys alone).
// With none, every cargo, then the journeys (JOURNEYS).
import * as THREE from "three@0.187.0";
import { Crew } from "../src/crew.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { truckLayout } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { makeStage } from "../src/stage.ts";
import { bedPieces } from "../src/loads.ts";
import { bedUnits, handTrips, maxHandUnits } from "../src/chores.ts";
import { CARGO, CARGO_BY_ID, TRUCK_SLOTS } from "../src/cargo.ts";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { StopWatch } from "../tools/run/stops.ts";
import { SIM_DT } from "../src/sim.ts";
import type { Stop } from "../src/journey.ts";
import type { Pose } from "../src/route.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";

const proc = (globalThis as any).process;
// (SET is how near a unit set down must be to where the bed shows it, STILL is how far a unit in
// the bed may drift, STEP is how fast a unit held may go, m/s, faster than anyone carries
// anything. TURN is how far (rad) a unit may be turned from the bed's as it is handed over, and
// STOW_TURN how far one held may turn while it is stowed, as a load carried across is turned to
// lie along the bed.)
const DT = 0.05, SET = 0.06, STILL = 0.005, STEP = 6, TURN = 0.1, STOW_TURN = 2;
type Case = { model: TruckModel; cargo: string; kind: "pickup" | "drop"; units: number };
const args: string[] = proc.argv.slice(2), journeyArgs = args[0] === "journey";
// The journeys: a visit with its stops written down (visits.ts VisitSpec), each one batch the journey
// once planned, played as the first visit of a journey through its first `n` stops (StopWatch,
// tools/run/stops.ts). `what` names the stops it is here for.
type StopCase = { what: string; n: number; visit: VisitSpec };
const JOURNEYS: StopCase[] = [
  { what: "a swap into a tractor, its trailer at docks for pallets", n: 8, visit: {"city":"metro-metropolis-heights","arriveBy":"r14","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":0,"dressing":1163695800,"gags":1330303543,"drive":0,"stops":[{"stops":[{"kind":"swap","at":"1,-3","truck":"tractor","job":18},{"kind":"pickup","at":"-1,-11","cargo":"pallets","units":4,"job":18},{"kind":"drop","at":"-1,-6","cargo":"pallets","units":4,"job":18}],"counter":18,"noSwap":false,"intercity":false}]} },
  { what: "a flatbed with lumber stacked in a yard and at a construction site", n: 4, visit: {"city":"metro-midtown","arriveBy":"r28","truck":"box26","season":"spring","weather":"overcast","snow":false,"freight":"none","index":2,"clock":3588.7000000000003,"jobs":3,"dressing":722465638,"gags":3649904323,"drive":3,"stops":[{"stops":[{"kind":"swap","at":"-7,11","truck":"flatbed","job":14},{"kind":"pickup","at":"0,-2","cargo":"lumber","units":4,"job":14},{"kind":"drop","at":"0,4","cargo":"lumber","units":4,"job":14}],"counter":14,"noSwap":false,"intercity":false}]} },
  { what: "a box truck at docks for boxes and restaurant supply, and at the kerb", n: 8, visit: {"city":"desert-red-rock","arriveBy":"r22","truck":"box26","season":"autumn","weather":"overcast","snow":false,"freight":"none","index":0,"clock":0,"jobs":4,"dressing":1843293042,"gags":831753981,"drive":4,"stops":[{"stops":[{"kind":"pickup","at":"11,-7","cargo":"boxes","units":8,"job":2},{"kind":"pickup","at":"11,-9","cargo":"restaurantSupply","units":6,"job":4},{"kind":"drop","at":"9,-9","cargo":"boxes","units":4,"job":2},{"kind":"drop","at":"8,-10","cargo":"boxes","units":4,"job":2},{"kind":"drop","at":"9,-7","cargo":"restaurantSupply","units":3,"job":4},{"kind":"drop","at":"8,-4","cargo":"restaurantSupply","units":3,"job":4}],"counter":4,"noSwap":false,"intercity":false}]} },
];
function cases(): Case[] {
  if (journeyArgs) return [];
  if (args.length) return args.map((a: string) => { const [model, cargo, kind, units] = a.split(":"); return { model, cargo, kind, units: Number(units) } as Case; });
  const out: Case[] = [];
  for (const c of CARGO) {
    const L = truckLayout(c.truck);
    const most = Math.min(c.units[1], Math.floor(TRUCK_SLOTS[c.truck] / c.slots), handTrips(L, c.handling) ? maxHandUnits(c.id) : Infinity);
    const counts = [...new Set([c.units[0], Math.round((c.units[0] + most) / 2), most])].filter((n) => n >= 1 && n <= most);
    for (const kind of ["pickup", "drop"] as const) for (const units of counts) out.push({ model: c.truck, cargo: c.id, kind, units });
  }
  return out;
}
const kit = new TruckKit();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
type Pt = { p: THREE.Vector3; v: number; key: string; yaw: number };
const yawOf = (o: THREE.Object3D) => new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;
const turned = (a: Pt, b: Pt) => !Number.isNaN(a.yaw) && !Number.isNaN(b.yaw) && Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw))) > TURN;

// A Watch watches one stop step by step.
class Watch {
  readonly tally = new Map<string, { n: number; at: string }>();
  private pBed: Pt[] | null = null; private pHeld: Pt[] = [];
  // (`stow` is the stow under way, and `stowYaw` is the held load's heading as it began.)
  private stow: object | null = null; private stowYaw = NaN;
  private inv = new THREE.Matrix4();
  constructor(private crew: Crew, private truck: Truck, private dt: number) {}
  private bad(what: string, at: string) { const t = this.tally.get(what) ?? { n: 0, at }; t.n++; this.tally.set(what, t); }
  step(j: Journey, stop: Stop, at: string) {
    const C = this.crew as any, truck = this.truck, L = truckLayout(truck.model);
    scene.updateMatrixWorld(true);
    this.inv.copy(truck.root.matrixWorld).invert();
    const inTruck = (w: THREE.Vector3) => { const p = w.clone().applyMatrix4(this.inv); return p.x > L.bedRear - 0.3 && p.x < L.bedFront + 0.1 && Math.abs(p.z) < L.hw + 0.3 && p.y > L.floor - 0.4; };
    // The bed's units are taken by entry and index (as loads.ts BedLoad draws them).
    const bp = truck.bedParent, bed: Pt[] = [], bedYaw = yawOf(bp.parent);
    for (const a of C.bedView(j, truck, stop) as { job: number; dest: string; cargo: string; units: number; slot: number }[]) bedUnits(L, truck.model, a.cargo, a.units, a.slot).forEach((q, u) =>
      bedPieces(a.cargo, q, u).forEach(([x, y, z, v]) => bed.push({ p: new THREE.Vector3(x + bp.offsetX, y, z).applyMatrix4(bp.parent.matrixWorld), v, key: `${a.job}/${a.dest}/${u}/${v}`, yaw: bedYaw })));
    // The units held are the carried load's and the herd's animals.
    const held: Pt[] = [], load = C.load;
    if (load?.group.visible) {
      const mesh = load.group.children[0] as THREE.Object3D, yaw = yawOf(mesh);
      for (const [x, y, z, v] of load.units) held.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrixWorld), v, key: "", yaw });
    }
    if (C.herd) C.herd.animals.forEach((a: any, i: number, all: any[]) => { if (a.root.visible) held.push({ p: a.root.getWorldPosition(new THREE.Vector3()), v: C.herd.reversed ? all.length - 1 - i : i, key: "", yaw: NaN }); });
    const near = (q: Pt, set: Pt[], d: number) => set.find((r) => r.p.distanceTo(q.p) < d);
    const pBed = this.pBed, pHeld = this.pHeld;
    this.pBed = bed; this.pHeld = held;
    if (!pBed) return;
    const xyz = (q: Pt) => q.p.toArray().map((v) => v.toFixed(2)).join(",");
    for (const q of bed) {
      const was = pBed.find((r) => r.key === q.key);
      if (was) { if (was.p.distanceTo(q.p) > STILL) this.bad("a unit moves in the bed", at); continue; }
      const from = near(q, pHeld, SET);
      if (!from) this.bad("a unit comes into the bed where nothing carried stood", `${at} at ${xyz(q)}`);
      else if (from.v !== q.v) this.bad("(warning) a unit changes colour going into the bed", at);
      else if (turned(from, q)) this.bad("a unit turns going into the bed", `${at} at ${xyz(q)}`);
    }
    for (const q of pBed) {
      if (bed.some((r) => r.key === q.key)) continue;
      const to = near(q, held, SET);
      if (!to) this.bad("a unit leaves the bed with nothing carried standing there", `${at} at ${xyz(q)}`);
      else if (to.v !== q.v) this.bad("(warning) a unit changes colour coming out of the bed", at);
      else if (turned(to, q)) this.bad("a unit turns coming out of the bed", `${at} at ${xyz(q)}`);
    }
    const ch = j.dwellPhase().chore ?? null, h0 = held.find((q) => !Number.isNaN(q.yaw));
    if (ch?.kind !== "stow" || !h0) this.stow = null;
    else if (ch !== this.stow) { this.stow = ch; this.stowYaw = h0.yaw; }
    else if (Math.abs(Math.atan2(Math.sin(h0.yaw - this.stowYaw), Math.cos(h0.yaw - this.stowYaw))) > STOW_TURN) { this.bad("a unit held is spun round as it is stowed", `${at} at ${xyz(h0)}`); this.stow = null; }
    for (const q of held) if (inTruck(q.p) && !near(q, pHeld, STEP * this.dt) && !near(q, pBed, SET)) this.bad(`a ${q.v < 0 ? "dolly" : "unit"} held appears in the truck`, `${at} at ${xyz(q)}`);
    for (const q of pHeld) if (inTruck(q.p) && !near(q, held, STEP * this.dt) && !near(q, bed, SET)) this.bad(`a ${q.v < 0 ? "dolly" : "unit"} held vanishes in the truck`, `${at} at ${xyz(q)}`);
  }
  // report prints its findings under `name` and says whether it failed (or only warned).
  report(name: string): "fail" | "warn" | "ok" {
    const out = [...this.tally.entries()].map(([k, v]) => `    ${k}: ${v.n} times (first ${v.at})`);
    const fails = out.filter((o) => !o.includes("(warning)")).length;
    if (out.length) console.log(`${fails ? "FAIL" : "warn"} ${name}`);
    for (const o of out) console.log(o);
    return fails ? "fail" : out.length ? "warn" : "ok";
  }
}

let failed = 0, warned = 0, stops = 0;
const tallyUp = (r: "fail" | "warn" | "ok") => { stops++; if (r === "fail") failed++; else if (r === "warn") warned++; };
for (const cs of cases()) {
  const S = makeStage({ model: cs.model, cargo: cs.cargo, kind: cs.kind, units: cs.units });
  const truck = new Truck(kit, cs.model, null); scene.add(truck.root);
  const before = new Set(scene.children);
  truck.follow(0, 0, 0, 0, 0);
  const crew = new Crew(scene, new THREE.MeshLambertMaterial()), w = new Watch(crew, truck, DT);
  for (let t = 0; t <= S.length + DT; t += DT) {
    S.setTime(Math.min(t, S.length));
    crew.update(DT, S.journey, truck, null, cam);
    const ph = S.journey.dwellPhase(), c = ph.chore;
    w.step(S.journey, S.stop, `t${t.toFixed(2)} ${c ? c.kind + (c.item ? " " + c.item : "") + (c.tool ? " " + c.tool : "") : ph.phase}`);
  }
  for (const o of [...scene.children]) if (!before.has(o) || o === truck.root) scene.remove(o);
  tallyUp(w.report(`${cs.model}:${cs.cargo}:${cs.kind}:${cs.units} (${CARGO_BY_ID.get(cs.cargo)!.handling})`));
}

// Whole journeys follow, each stop (bar a swap's) watched as longday.ts drives the crew.
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const seen = new Map<string, number>();
for (const [ci, c] of (journeyArgs || !args.length ? JOURNEYS : []).entries()) {
  const j = new Journey(readConfig({} as SceneEnv), 0, "autumn", { visits: { 0: c.visit }, probes }), watch = new StopWatch(j, c.n);
  const crew = new Crew(scene, new THREE.MeshLambertMaterial());
  const trucks = new Map<TruckModel, Truck>(), pose = {} as Pose;
  const truckFor = (m: TruckModel) => { let t = trucks.get(m); if (!t) { t = new Truck(kit, m, null); scene.add(t.root); trucks.set(m, t); } return t; };
  let w: Watch | null = null, name = "";
  while (!watch.over) {
    j.step(); watch.see();
    const st = j.st, stop = st.stops[0];
    if (st.mode !== "dwell" || !stop || stop.kind === "swap" || stop.kind === "depart") { if (w) { tallyUp(w.report(name)); w = null; } continue; }
    const truck = truckFor(st.truck);
    truck.follow(...((p) => [p.x, p.z, p.h, p.k, 0] as const)(j.renderPose(pose)));
    crew.update(SIM_DT, j, truck, null, cam);
    if (!w) {
      const how = j.isDockStop(stop) ? " at a dock" : j.stackMode ? ` stacked (${j.stackMode})` : "";
      name = `journey ${ci} t${st.simTime.toFixed(0)} ${st.truck}:${stop.cargo}:${stop.kind}:${stop.units}${how}`;
      seen.set(`${st.truck}${how}`, (seen.get(`${st.truck}${how}`) ?? 0) + 1);
      w = new Watch(crew, truck, SIM_DT);
    }
    const ph = j.dwellPhase(), c = ph.chore;
    w.step(j, stop, `${name} t${st.simTime.toFixed(1)} ${c ? c.kind + (c.item ? " " + c.item : "") + (c.tool ? " " + c.tool : "") : ph.phase}`);
  }
  if (w) tallyUp(w.report(name));
}
if (seen.size) console.log(`journeys' stops: ${[...seen].map(([k, n]) => `${n} ${k}`).join(", ")}`);
console.log(`cargoplace: ${stops} stops, ${failed} failed, ${warned} with warnings`);
if (failed) proc.exit(1);
