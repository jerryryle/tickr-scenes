// Test: a truck swap at a Ryder lot plays smoothly. At the hand-over the new truck is drawn where
// it stands from the first frame (not blended over a step from where the old one stood, which slid
// it out of the old truck: journey.ts doStop), with its trailer, if any, straight; and the driver's
// facing never snaps round from the climb down, through the walk, into the climb up (crew.ts
// walkBetween ends facing where the climb in starts), nor stops short of the new door on the
// walk, its start and end ramps apart (director.ts swapWalkU). The cases (CASES) swap into a
// tractor (whose trailer is the one to stand straight) and back to a box truck, and into a smaller
// box truck.
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey, SWAP_RAMP } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { StopWatch } from "../tools/run/stops.ts";
import { SIM_DT } from "../src/sim.ts";
import type { Pose } from "../src/route.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { Crew } from "../src/crew.ts";

const proc = (globalThis as any).process;
// The cases: a visit with its stops written down (visits.ts VisitSpec), each one batch the journey
// once planned, played as the first visit of a journey through its first `n` stops (StopWatch,
// tools/run/stops.ts). `what` names the stops it is here for.
type StopCase = { what: string; n: number; visit: VisitSpec };
const CASES: StopCase[] = [
  { what: "a swap into a tractor, its pallets, and swaps back", n: 8, visit: {"city":"metro-metropolis-heights","arriveBy":"r14","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":0,"dressing":1163695800,"gags":1330303543,"drive":0,"stops":[{"stops":[{"kind":"swap","at":"1,-3","truck":"tractor","job":18},{"kind":"pickup","at":"-1,-11","cargo":"pallets","units":4,"job":18},{"kind":"drop","at":"-1,-6","cargo":"pallets","units":4,"job":18}],"counter":18,"noSwap":false,"intercity":false}]} },
  { what: "a swap into a 16-foot box truck", n: 1, visit: {"city":"coastal-seacliff","arriveBy":"r59","truck":"box26","season":"autumn","weather":"overcast","snow":false,"freight":"none","index":0,"clock":0,"jobs":16,"dressing":3451267537,"gags":3953096323,"drive":16,"stops":[{"stops":[{"kind":"swap","at":"9,-3","truck":"box16","job":4},{"kind":"pickup","at":"-4,-4","cargo":"parcels","units":8,"job":4},{"kind":"drop","at":"-3,-5","cargo":"parcels","units":8,"job":4}],"counter":4,"noSwap":false,"intercity":false}]} },
];
const errs: string[] = [];
const fail = (m: string) => { if (errs.length < 20) errs.push(m); };
const TURN = 0.3;   // rad in a step (0.1 s): a snap round, not a turn on foot
const STROLL = 0.5;   // m/s: slower than this on the walk, away from its ends, is standing about
const kit = new TruckKit();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
const turnBy = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let handovers = 0, walked = 0, intoTractor = 0;

for (const [ci, c] of CASES.entries()) {
  const j = new Journey(readConfig({} as SceneEnv), 0, "autumn", { visits: { 0: c.visit } }), watch = new StopWatch(j, c.n);
  const crew = new Crew(scene, new THREE.MeshLambertMaterial());
  const trucks = new Map<TruckModel, Truck>(), trucks2 = new Map<TruckModel, Truck>();
  const truckFor = (m: TruckModel, map = trucks) => { let t = map.get(m); if (!t) { t = new Truck(kit, m, null); scene.add(t.root); map.set(m, t); } return t; };
  const pose = {} as Pose, rp = {} as Pose;
  let lastYaw: number | null = null, lastKind = "", lastAt: THREE.Vector3 | null = null, runHandovers = 0;
  while (!watch.over) {
    const before = j.st.truck;
    j.step(); watch.see();
    const st = j.st;
    // The hand-over: half a step on, the new truck is drawn where it stands, its trailer straight.
    if (st.truck !== before && st.mode === "dwell") {
      handovers++; runHandovers++; if (st.truck === "tractor") intoTractor++;
      const frac = j.frac;
      j.frac = -SIM_DT / 2;
      j.renderPose(rp);
      const off = Math.hypot(rp.x - j.pose.x, rp.z - j.pose.z), hitch = j.renderHitchYaw();
      j.frac = frac;
      if (off > 1e-6) fail(`case ${ci} t${st.simTime.toFixed(1)} ${before}->${st.truck}: drawn ${off.toFixed(2)} m from where it stands half a step after the hand-over`);
      if (Math.abs(hitch) > 1e-6) fail(`case ${ci} t${st.simTime.toFixed(1)} ${before}->${st.truck}: trailer drawn at ${hitch.toFixed(3)} rad off straight after the hand-over`);
    }
    const stop = st.stops[0];
    // (A doors dwell on the way to the swap, closing a trailer's swing doors, is an ordinary chore:
    // only the swap's own dwell is watched.)
    if (st.mode !== "dwell" || stop?.kind !== "swap" || st.doors) { lastYaw = null; lastKind = ""; lastAt = null; continue; }
    // The driver through the stop, as longday.ts animates it (the spare ahead, then the old truck parked).
    const truck = truckFor(st.truck), p = j.renderPose(pose);
    truck.follow(p.x, p.z, p.h, p.k, 0);
    const om = st.spare ?? st.parked?.model ?? null;
    let other: Truck | null = null;
    if (om) { other = om === st.truck ? truckFor(om, trucks2) : truckFor(om); if (st.spare) j.sparePose(pose); else if (st.parked) { pose.x = st.parked.x; pose.z = st.parked.z; pose.h = st.parked.h; } other.follow(pose.x, pose.z, pose.h, 0, 0); }
    crew.update(SIM_DT, j, truck, other, cam);
    const ph = j.dwellPhase();
    if (!ph.chore) { lastYaw = null; lastKind = ""; lastAt = null; continue; }   // (in the seat)
    // On the walk, going at a walk but for getting going and slowing to a stop at the new door.
    const at = crew.driver.root.getWorldPosition(new THREE.Vector3());
    if (ph.chore.kind === "walk") {
      walked++;
      const v = lastAt && lastKind === "walk" ? Math.hypot(at.x - lastAt.x, at.z - lastAt.z) / SIM_DT : Infinity;
      if (ph.ct > SWAP_RAMP + SIM_DT && ph.ct < ph.chore.len - SWAP_RAMP && v < STROLL)
        fail(`case ${ci} t${st.simTime.toFixed(1)} walk (${ph.ct.toFixed(2)}/${ph.chore.len.toFixed(2)} s): the driver stands about (${v.toFixed(2)} m/s) short of the new truck`);
    }
    lastAt = at;
    // (The walk, and its joins with the climbs: the climbs' own turns are their keys'.)
    const yaw = new THREE.Euler().setFromQuaternion(crew.driver.root.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;
    if (lastYaw !== null && (ph.chore.kind === "walk" || lastKind === "walk") && Math.abs(turnBy(yaw - lastYaw)) > TURN)
      fail(`case ${ci} t${st.simTime.toFixed(1)} ${lastKind}->${ph.chore.kind} (${ph.phase} ${ph.t.toFixed(2)}/${ph.len.toFixed(2)} s): the driver turns ${turnBy(yaw - lastYaw).toFixed(2)} rad in a step`);
    lastYaw = yaw; lastKind = ph.chore.kind;
  }
  if (!runHandovers) fail(`case ${ci}: no swap hand-over`);
}
console.log(`swap: ${handovers} hand-overs, ${(walked * SIM_DT).toFixed(0)} s of walks between trucks watched`);
if (!intoTractor) fail("no swap into a tractor in the cases (its trailer straight at the hand-over)");
if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
