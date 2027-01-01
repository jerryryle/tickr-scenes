// Test: the driver and the dock worker never moonwalk, and the pallet jack never sinks into the
// floor, goes through a wall or is swung round. Steps journeys with the crew animating every stop
// (crew.ts, as longday.ts drives it) and watches each figure's feet: walking, the foot on the ground
// should stay about where it is put down while the body passes over it. A walk cycle run the wrong way for the direction of travel
// (legs striding forwards while the body goes backwards, or the reverse) slides that foot along
// with the body instead, faster than it. Fails on any stretch of 0.5 s or more where it does.
// And while the pallet jack is out, the undersides of its forks along their length are never
// below the ground under them (the bed's floor, the walk ramp, the pavement), as at the ramp's
// top edge; at a front door, it goes through the doorway, never through the wall beside it (nor
// does the pallet on it, as wide as it is; a brush of up to CLIP_WALL let be); and
// it never slides sideways faster than a slip (it is steered, turning about its middle, not
// swung round), nor passes through the truck's sides. And the driver's head is never inside what
// they carry or push, nor do they stand in it (a pallet on the jack: more than CLIP_FOOT in from its edge), and neither they nor it ever jump from place to place; nor does what two
// carry between them go out through the truck's sides.
// In a hill town (Millbrook's cases, from its scenarios) the truck stands on the ground as
// longday.ts places it (Truck.standOn), and everything the crew puts down is on the stop's own
// ground: under the driver's and the worker's feet, the pallet jack, what they hold, the forklift,
// the yard stack and the loads staged on the pavement the ground is the stop's within 1 cm, and
// none of them is below it. The forklift stands where it stands in a flat town, within 1 cm: over
// the road under the truck by 0, by DOCK_PLATFORM on a dock's platform, or by anything up to
// CURB_H as it climbs the kerb. The parked forklift stands so over the stop's ground.
// Args (all optional): the cases to play, by number (all of them by default).
import type { Chore } from "../src/chores.ts";
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { StopWatch } from "../tools/run/stops.ts";
import { SIM_DT } from "../src/sim.ts";
import type { Pose } from "../src/route.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { truckLayout } from "../src/truckspec.ts";
import { CURB_H } from "../src/grid.ts";
import { DOCK_PLATFORM } from "../src/facilities.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { Crew } from "../src/crew.ts";
import { HEAD_POINTS } from "../src/crewmotion.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { ANKLE_H, Character, SOLE_HEEL, SOLE_TOE } from "../src/character.ts";
import { SCENARIOS } from "../src/scenarios.ts";

const proc = (globalThis as any).process;
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
// The cases: a visit with its stops written down (visits.ts VisitSpec), each one batch the journey
// once planned, played as the first visit of a journey through its first `n` stops (StopWatch,
// tools/run/stops.ts). `what` names the stops it is here for.
type StopCase = { what: string; n: number; visit: VisitSpec };
// Pallet jacks at docks, up and down a walk ramp and through front doors, a tractor-trailer's
// beside the truck; hand trucks with kegs, paper and appliances; tires rolled; drums, mattresses and
// parcels carried; a flatbed's lumber.
const CASES: StopCase[] = [
  { what: "box26 pickup kegs at Union Brewery (dock); box26 drop kegs at Elm Park Stadium", n: 2, visit: {"city":"metro-metropolis-heights","arriveBy":"r14","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":0,"dressing":1163695800,"gags":1330303543,"drive":0,"stops":[{"stops":[{"kind":"pickup","at":"-6,-11","cargo":"kegs","units":6,"job":17},{"kind":"drop","at":"-5,-9","cargo":"kegs","units":6,"job":17}],"counter":17,"noSwap":false,"intercity":false}]} },
  { what: "tractor pickup pallets at Summit Distribution Center (dock); tractor drop pallets at Harbor Big-Box Store (dock)", n: 8, visit: {"city":"metro-metropolis-heights","arriveBy":"r14","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":0,"dressing":1163695800,"gags":1330303543,"drive":0,"stops":[{"stops":[{"kind":"swap","at":"1,-3","truck":"tractor","job":18},{"kind":"pickup","at":"-1,-11","cargo":"pallets","units":4,"job":18},{"kind":"drop","at":"-1,-6","cargo":"pallets","units":4,"job":18}],"counter":18,"noSwap":false,"intercity":false}]} },
  { what: "box26 drop mattresses at 924 Willow Ave", n: 1, visit: {"city":"port-north-harbor","arriveBy":"r70","truck":"box26","season":"winter","weather":"snow","snow":true,"freight":{"cargo":"mattresses","units":4,"truck":"box26"},"index":1,"clock":1663.6000000000001,"jobs":0,"dressing":3775459975,"gags":1928852895,"drive":0,"stops":[]} },
  { what: "box26 pickup appliances at Sunset Appliance Warehouse", n: 3, visit: {"city":"mainstreet-elm-grove","arriveBy":"r65","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":"none","index":0,"clock":0,"jobs":2,"dressing":1458180349,"gags":3059081374,"drive":2,"stops":[{"stops":[{"kind":"pickup","at":"-1,5","cargo":"appliances","units":2,"job":21},{"kind":"drop","at":"-1,7","cargo":"appliances","units":1,"job":21},{"kind":"drop","at":"0,7","cargo":"appliances","units":1,"job":21}],"counter":21,"noSwap":false,"intercity":false}]} },
  { what: "box16 pickup restaurantSupply at Dogpatch Food Service Warehouse; box16 drop restaurantSupply at Union Diner", n: 4, visit: {"city":"mainstreet-elm-grove","arriveBy":"r65","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":"none","index":0,"clock":0,"jobs":2,"dressing":1458180349,"gags":3059081374,"drive":2,"stops":[{"stops":[{"kind":"swap","at":"0,-1","truck":"box16","job":23},{"kind":"pickup","at":"3,2","cargo":"restaurantSupply","units":8,"job":23},{"kind":"drop","at":"0,-4","cargo":"restaurantSupply","units":8,"job":23}],"counter":23,"noSwap":false,"intercity":false}]} },
  { what: "box26 pickup parcels at Potrero Parcel Hub", n: 2, visit: {"city":"mainstreet-elm-grove","arriveBy":"r65","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":"none","index":0,"clock":0,"jobs":2,"dressing":1458180349,"gags":3059081374,"drive":2,"stops":[{"stops":[{"kind":"swap","at":"0,-1","truck":"box26","job":34},{"kind":"pickup","at":"0,0","cargo":"parcels","units":8,"job":34},{"kind":"depart"}],"counter":34,"noSwap":false,"intercity":true}]} },
  { what: "box26 pickup bagged at Sunset Mill & Garden Supply (dock)", n: 3, visit: {"city":"coastal-fogcrest","arriveBy":"r42","truck":"box26","season":"winter","weather":"cloudy","snow":false,"freight":{"cargo":"parcels","units":8,"truck":"box26"},"index":1,"clock":1849.5,"jobs":2,"dressing":4178746348,"gags":3453845308,"drive":2,"stops":[{"stops":[{"kind":"pickup","at":"-1,10","cargo":"bagged","units":3,"job":18},{"kind":"drop","at":"-3,9","cargo":"bagged","units":3,"job":18}],"counter":18,"noSwap":false,"intercity":false}]} },
  { what: "box26 drop paper at Baton Tower (dock)", n: 3, visit: {"city":"metro-metropolis-heights","arriveBy":"r66","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":"none","index":0,"clock":0,"jobs":12,"dressing":1896524825,"gags":1585079933,"drive":12,"stops":[{"stops":[{"kind":"pickup","at":"-8,-1","cargo":"paper","units":11,"job":15},{"kind":"drop","at":"-7,-5","cargo":"paper","units":6,"job":15},{"kind":"drop","at":"-7,-8","cargo":"paper","units":5,"job":15}],"counter":15,"noSwap":false,"intercity":false}]} },
  { what: "box26 pickup mattresses at Cedar Hill Furniture Warehouse (dock)", n: 2, visit: {"city":"port-north-harbor","arriveBy":"r70","truck":"box26","season":"winter","weather":"snow","snow":true,"freight":"none","index":1,"clock":1681.6000000000001,"jobs":12,"dressing":2964255010,"gags":1849885444,"drive":12,"stops":[{"stops":[{"kind":"pickup","at":"11,10","cargo":"mattresses","units":2,"job":16},{"kind":"drop","at":"9,10","cargo":"mattresses","units":2,"job":16}],"counter":16,"noSwap":true,"intercity":false}]} },
  { what: "tractor drop pallets at Riverside Grocery; tractor drop pallets at Riverside Grocery", n: 6, visit: {"city":"port-rainier-bay","arriveBy":"r58","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":"none","index":0,"clock":0,"jobs":13,"dressing":914327283,"gags":1166562043,"drive":13,"stops":[{"stops":[{"kind":"swap","at":"9,6","truck":"tractor","job":17},{"kind":"pickup","at":"2,4","cargo":"pallets","units":7,"job":17},{"kind":"drop","at":"5,4","cargo":"pallets","units":7,"job":17}],"counter":17,"noSwap":false,"intercity":false}]} },
  { what: "box26 drop drums at three of Steelton's factories (dock)", n: 4, visit: { city: "brick-steelton", truck: "box26", season: "autumn", weather: "clear", hour: 11, freight: "none", stops: [{ stops: [{ kind: "pickup", at: "-4,1", cargo: "drums", units: 4 }, { kind: "drop", at: "-2,1", cargo: "drums", units: 1 }, { kind: "drop", at: "-4,-2", cargo: "drums", units: 2 }, { kind: "drop", at: "-1,-4", cargo: "drums", units: 1 }] }] } },
  { what: "box16 pickup restaurantSupply at Brickport's food service warehouse (dock)", n: 2, visit: { city: "brick-brickport", truck: "box16", season: "autumn", weather: "clear", hour: 11, freight: "none", stops: [{ stops: [{ kind: "pickup", at: "0,9", cargo: "restaurantSupply", units: 7 }, { kind: "drop", at: "-5,6", cargo: "restaurantSupply", units: 7 }] }] } },
  { what: "flatbed pickup lumber at Lakeview Lumber Yard; flatbed drop lumber at Westside Construction Site", n: 4, visit: {"city":"metro-midtown","arriveBy":"r28","truck":"box26","season":"spring","weather":"overcast","snow":false,"freight":"none","index":2,"clock":3588.7000000000003,"jobs":3,"dressing":722465638,"gags":3649904323,"drive":3,"stops":[{"stops":[{"kind":"swap","at":"-7,11","truck":"flatbed","job":14},{"kind":"pickup","at":"0,-2","cargo":"lumber","units":4,"job":14},{"kind":"drop","at":"0,4","cargo":"lumber","units":4,"job":14}],"counter":14,"noSwap":false,"intercity":false}]} },
  { what: "box26 drop bagged at Brickport's construction site", n: 2, visit: { city: "brick-brickport", truck: "box26", season: "autumn", weather: "clear", hour: 11, freight: "none", stops: [{ stops: [{ kind: "pickup", at: "0,-5", cargo: "bagged", units: 3 }, { kind: "drop", at: "-8,-2", cargo: "bagged", units: 3 }] }] } },
  { what: "box26 pickup carTires at Fogcrest's tire distributor (dock); box26 drop carTires at its dealership and its auto shop", n: 3, visit: { city: "coastal-fogcrest", truck: "box26", season: "winter", weather: "clear", hour: 11, freight: "none", stops: [{ stops: [{ kind: "pickup", at: "-1,-6", cargo: "carTires", units: 4 }, { kind: "drop", at: "6,-4", cargo: "carTires", units: 2 }, { kind: "drop", at: "6,-3", cargo: "carTires", units: 2 }] }] } },
];
// Millbrook's: a hand truck at a kerb stop 22 m up, a tractor-trailer at a dock and its pallet jack
// at a kerb stop 22 m up, a swap 7 m up, a lift gate 7 m up, a garage's roof, a cow, tires into a
// container stand's yard and a flatbed's lumber stacked on the road, 7 m up.
for (const [name, n] of [["hillKerb", 2], ["hillDock", 1], ["hillCrest", 2], ["hillSwap", 1], ["hillGate", 1], ["hillGarage", 1], ["hillStand", 1], ["hillYard", 1], ["hillFlatbed", 2]] as const)
  CASES.push({ what: `${name} (Millbrook)`, n, visit: SCENARIOS[name].visits![0] });
const errs: string[] = [];
let problems = 0, walked = 0, jackFrames = 0, worstJack = 0, worstWall = 0, worstSlip = 0, grounded = 0, worstGround = 0, rested = 0, worstRest = 0, stackN = 0, liftN = 0, stagedN = 0;
const fail = (m: string) => { problems++; if (errs.length < 20) errs.push(m); };
const JUMP = 6;   // m/s: faster than the driver ever goes on foot
const LIFTED = 0.015;   // m
const W_DROP = 0.25;   // m up or down in a step: more than a kerb
// How far a foot may brush into a pallet on the jack, and the pallet jack into a wall beside a
// door, before it counts (m): the jack's moves are checked coarsely, and a little clipping is let
// be. (Anything else carried: 5 cm.)
const CLIP_FOOT = 0.2, CLIP_WALL = 0.12;

const kit = new TruckKit();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();

// A figure's soles, world space.
const SOLE = new THREE.Vector3(0.045, -ANKLE_H, 0);
const soles = (ch: Character): [THREE.Vector3, THREE.Vector3] => {
  ch.root.updateMatrixWorld(true);
  const a = ch as any;
  return [SOLE.clone().applyMatrix4(a.ftL.matrixWorld), SOLE.clone().applyMatrix4(a.ftR.matrixWorld)];
};
// (A sole within a stride of the kerb's edge, of the step between the bed and its ramp, of either end of a dock's steps, or of a step up to a door: which foot is the lower no
// longer tells which is planted there: not judged.)
let nearKerb = (_p: THREE.Vector3) => false;
// How high each foot is over the ground. The driver's at a stop roll, up onto the toe behind and down
// onto the heel ahead (`rolls`: crewsteps.ts), so theirs is the height of the boot's lower end; a
// walk cycle's (character.ts walkPose) is the middle of the sole's.
const TOE_END = new THREE.Vector3(SOLE_TOE, -ANKLE_H, 0), HEEL_END = new THREE.Vector3(-SOLE_HEEL, -ANKLE_H, 0);
type Over = (p: THREE.Vector3) => number;
const heights = (ch: Character, over: Over, rolls: boolean) => rolls
  ? [(ch as any).ftL, (ch as any).ftR].map((k) => Math.min(...[TOE_END, HEEL_END].map((e) => over(e.clone().applyMatrix4(k.matrixWorld)))))
  : soles(ch).map(over);
// Which foot is the planted one: the nearer the ground, by LIFTED, or null when it can't be told.
const planted = ([l, r]: number[]): 0 | 1 | null => r - l > LIFTED ? 0 : l - r > LIFTED ? 1 : null;
// One figure's feet over time: stretches where the planted foot is carried along with the body.
class Feet {
  private prev: [THREE.Vector3, THREE.Vector3] | null = null; private down: 0 | 1 | null = null; private yaw = NaN; private root = new THREE.Vector3();
  private run = 0; private foot = 0; private body = 0; private reported = false;   // (foot, body: how far each has gone over the stretch, m)
  constructor(readonly who: string) {}
  reset() { this.prev = null; this.run = 0; this.foot = this.body = 0; this.reported = false; this.yaw = NaN; }
  // `over`: how high a point is over the ground there.
  see(ch: Character, what: () => string, over: Over, rolls = false) {
    if (!ch.root.visible) { this.reset(); return; }
    const f = soles(ch), r = ch.root.getWorldPosition(new THREE.Vector3());
    if (this.prev) {
      const bx = r.x - this.root.x, bz = r.z - this.root.z, b = Math.hypot(bx, bz);
      // (The planted foot: the one nearer the ground under it by LIFTED, now and before.)
      const k = planted(heights(ch, over, rolls));
      // (Not turning quickly: a turn swings the feet round with the body.)
      const yaw = new THREE.Euler().setFromQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;
      const turn = Number.isNaN(this.yaw) ? Infinity : Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))) / SIM_DT;
      if (b / SIM_DT > 0.3 && turn < 1 && !f.some(nearKerb) && k !== null && k === this.down) {
        walked++;
        // (The stretch is judged by how far the foot and the body each go over it. Averaged by the step,
        // one short step as the driver sets off outweighed all the rest.)
        this.run++; this.body += b; this.foot += ((f[k].x - this.prev[k].x) * bx + (f[k].z - this.prev[k].z) * bz) / b;
        const fw = new THREE.Vector3(1, 0, 0).applyQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion()));
        const along = (fw.x * bx + fw.z * bz) / b;
        // (Side-stepping, round a pallet jack, the legs still swing fore and aft: not a moonwalk,
        // which strides against the way the body goes.)
        if (Math.abs(along) < 0.5) { this.run = 0; this.foot = this.body = 0; }
        if (this.run * SIM_DT >= 0.5 && this.foot / this.body > 1.3 && !this.reported) {
          this.reported = true;
          fail(`${what()}: the ${this.who}'s planted foot slides along with the body (${(this.foot / this.body).toFixed(2)}x its speed), going ${along > 0.5 ? "forwards" : along < -0.5 ? "backwards" : "sideways"}: moonwalking`);
        }
      } else { this.run = 0; this.foot = this.body = 0; if (b / SIM_DT <= 0.3) this.reported = false; }
    }
    this.prev = f; this.root.copy(r); this.down = planted(heights(ch, over, rolls));
    this.yaw = new THREE.Euler().setFromQuaternion(ch.root.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;
  }
}

for (const [ci, c] of CASES.entries()) {
  if (proc.argv.length > 2 && !proc.argv.slice(2).map(Number).includes(ci)) continue;
  const j = new Journey(readConfig({} as SceneEnv), 0, "autumn", { visits: { 0: c.visit }, probes }), watch = new StopWatch(j, c.n);
  const crew = new Crew(scene, new THREE.MeshLambertMaterial()), C = crew as any;
  const trucks = new Map<TruckModel, Truck>();
  const trucks2 = new Map<TruckModel, Truck>();   // (a second of a model: a spare or parked one like the driven one)
  const truckFor = (m: TruckModel, map = trucks) => { let t = map.get(m); if (!t) { t = new Truck(kit, m, null); scene.add(t.root); map.set(m, t); } return t; };
  const pose = {} as Pose, feet = [new Feet("driver"), new Feet("worker")];
  const jack = C.tools.palletJack as THREE.Object3D;
  // The carried load's own box (its group's frame), worked out once a stop (each frame for an
  // animated one, as crew.ts does).
  let loadBox: THREE.Box3 | null = null, boxOf: unknown = null, headBad = false, standBad = false;
  const localBox = (g: THREE.Object3D) => {
    const box = new THREE.Box3(), m = new THREE.Matrix4();
    g.traverse((o: any) => {
      if (!o.geometry || o === g) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      m.identity(); for (let q: THREE.Object3D | null = o; q && q !== g; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); }
      box.union(o.geometry.boundingBox.clone().applyMatrix4(m));
    });
    return box;
  };
  let jackBad = false, wallBad = false, slipBad = false, sideBad = false, prevR: THREE.Vector3 | null = null;
  let sideOut = false;
  let lastAt: THREE.Vector3 | null = null, lastKind: string | undefined, lastLoad: THREE.Vector3 | null = null, lastW: THREE.Vector3 | null = null;   // (the driver last step, what they were doing, and the load)
  while (!watch.over) {
    j.step(); watch.see();
    const st = j.st, truck = truckFor(st.truck);
    if (st.mode !== "dwell") { for (const f of feet) f.reset(); jackBad = wallBad = slipBad = sideBad = false; prevR = null; lastAt = null; lastLoad = null; lastW = null; continue; }
    const p = j.renderPose(pose);
    truck.follow(p.x, p.z, p.h, p.k, 0);
    { const l = j.truckLift(truck.wheelbase); truck.standOn(l.y, l.grade, j.plan.ground); }
    const gr = j.plan.ground, stopG = gr.at(p.x, p.z);   // (the stop's ground: under its rear axle, a garage's roof's included)
    let other: Truck | null = null;
    const om = st.spare ?? st.parked?.model ?? null;
    if (om) {
      other = om === st.truck ? truckFor(om, trucks2) : truckFor(om);
      const oy = j.otherPose(pose);
      if (oy !== null) { other.follow(pose.x, pose.z, pose.h, 0, 0); other.standOn(oy, 0, null); }
    }
    crew.update(SIM_DT, j, truck, other, cam);
    const stop = st.stops[0], ph = j.dwellPhase();
    const what = () => `case ${ci} t${st.simTime.toFixed(1)} ${st.truck} ${stop?.kind ?? ""} ${stop?.cargo ?? ""} at ${stop?.site?.name ?? "?"} (${ph.chore ? ph.chore.kind + (ph.chore.item ? " " + ph.chore.item : "") + (ph.chore.tool ? " " + ph.chore.tool : "") : ph.phase})`;
    {
      const kb = C.kerb as { x: number; z: number; nx: number; nz: number } | null, inv = truck.root.matrixWorld.clone().invert(), TL = truckLayout(truck.model), rampAt = TL.loader === "ramp" ? TL.bedRear : null;
      const at = (C.plan as Chore[]).indexOf(ph.chore!), ends = (C.plan as Chore[]).slice(Math.max(0, at - 1), at + 2).flatMap((w) => w.linear && w.a && w.b && Math.abs(w.b[1] - w.a[1]) > 0.02 ? [w.a, w.b] : []);
      nearKerb = (p) => { const q = p.clone().applyMatrix4(inv); if (rampAt !== null && Math.abs(q.x - rampAt) < 0.4) return true; if (ends.some((e) => Math.hypot(q.x - e[0], q.z - e[2]) < 0.4)) return true; if (!kb) return false; return Math.abs((q.x - kb.x) * kb.nx + (q.z - kb.z) * kb.nz) < 0.4 || Math.abs(C.kerbY(q.x + kb.nx * 0.4, q.z + kb.nz * 0.4) - C.kerbY(q.x - kb.nx * 0.4, q.z - kb.nz * 0.4)) > 0.02; };
    }
    const over = (p: THREE.Vector3) => { const q = p.clone().applyMatrix4(truck.root.matrixWorld.clone().invert()), c = ph.chore, TL = truckLayout(truck.model);
      // (On a dock's steps, and with a foot on them just before or after, the slope of the walk along them is the ground.)
      return q.y - (c ? C.footing(TL, c, q.x, q.z, C.drv[1]) : C.ground(TL, q.x, q.z, 0, true)); };
    // (Climbing into a trailer, the feet hold while the body goes up past them: no walk.)
    if (ph.chore?.kind === "bedUp" || ph.chore?.kind === "bedDown") feet[0].reset(); else feet[0].see(crew.driver, what, over, !!stop && stop.kind !== "swap");
    // On the stop's ground: what lies under each thing, and the thing not below it.
    {
      const on = (who: string, x: number, y: number, z: number) => {
        const e = Math.abs(gr.at(x, z) - stopG);
        grounded++; worstGround = Math.max(worstGround, e);
        if (e > 0.01) fail(`${what()}: the ground under the ${who} at (${x.toFixed(1)}, ${z.toFixed(1)}) is ${gr.at(x, z).toFixed(2)} m, the stop's ${stopG.toFixed(2)}`);
        if (y < stopG - 0.01) fail(`${what()}: the ${who} is ${(stopG - y).toFixed(2)} m below the stop's ground`);
      };
      // (Its height over `base`, against the heights it has in a flat town.)
      const rest = (who: string, y: number, base: number) => {
        const r = y - base, e = r >= 0 && r <= CURB_H ? 0 : Math.min(Math.abs(r), Math.abs(r - CURB_H), Math.abs(r - DOCK_PLATFORM));
        rested++; worstRest = Math.max(worstRest, e);
        if (e > 0.01) fail(`${what()}: the ${who} stands ${r.toFixed(3)} m over its ground`);
      };
      for (const [who, ch] of [["driver", crew.driver], ["worker", crew.helper]] as const) if (ch.root.visible) { const f = soles(ch); const lo = f[0].y < f[1].y ? f[0] : f[1]; on(`${who}'s foot`, lo.x, lo.y + 0.03, lo.z); }
      const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
      if (jack.visible) { const q = wp(jack); on("pallet jack", q.x, q.y, q.z); }
      const lg = (C.load as { group: THREE.Object3D } | null)?.group;
      if (lg?.visible) { const q = wp(lg); on("load held", q.x, q.y + 0.03, q.z); }
      if (C.forklift.visible) { liftN++; const q = wp(C.forklift); on("forklift", q.x, q.y, q.z); rest("forklift", q.y, truck.root.position.y); }
      if (C.stack) { stackN++; const q = C.stack.position as THREE.Vector3; on("yard stack", q.x, q.y, q.z); if (Math.abs(q.y - stopG) > 0.01) fail(`${what()}: the yard stack at ${q.y.toFixed(2)} m, the stop's ground ${stopG.toFixed(2)}`); }
      if (C.parkedForklift.visible) { const q = C.parkedForklift.position as THREE.Vector3; on("parked forklift", q.x, q.y, q.z); rest("parked forklift", q.y, stopG); }
      for (const P of C.pave as { items: { x: number; y: number; z: number }[] }[]) for (const it of P.items) {
        const g = gr.at(it.x, it.z);
        grounded++; stagedN++;
        if (it.y < g - 0.01 || it.y > g + 1.5) fail(`${what()}: a load staged on the pavement at (${it.x.toFixed(1)}, ${it.z.toFixed(1)}) stands at ${it.y.toFixed(2)} m over ground at ${g.toFixed(2)}`);
      }
    }
    // Never from one place to another in a step faster than a run (not climbing in or out of the cab).
    {
      const at = crew.driver.root.getWorldPosition(new THREE.Vector3()), k = ph.chore?.kind;
      const v = lastAt ? Math.hypot(at.x - lastAt.x, at.z - lastAt.z) / SIM_DT : 0;
      if (v > JUMP && k !== "climbDown" && k !== "climbUp" && lastKind !== "climbDown") fail(`${what()}: the driver jumps ${(v * SIM_DT).toFixed(2)} m in a step`);
      lastAt = at; lastKind = k;
      // Nor what they hold, the forklift's load too (not as it goes to or from its place in the bed
      // or a doorway: stow, fetch).
      const lg = (C.load as { group: THREE.Object3D } | null)?.group;
      if (lg && lg.visible && k !== "stow" && k !== "fetch") {
        const lp = lg.getWorldPosition(new THREE.Vector3()), lv = lastLoad ? Math.hypot(lp.x - lastLoad.x, lp.z - lastLoad.z) / SIM_DT : 0;
        if (lv > JUMP) fail(`${what()}: what they hold jumps ${(lv * SIM_DT).toFixed(2)} m in a step`);
        lastLoad = lp;
      } else lastLoad = null;
    }
    // The head (points round it, as crew.ts keeps them out) outside the load.
    const load = C.load as { group: THREE.Object3D } | null;
    if (load && load.group.visible) {
      if (boxOf !== load || (load as any).animate) { boxOf = load; loadBox = localBox(load.group).expandByScalar(-0.03); }
      load.group.updateMatrixWorld(true);
      const inv2 = load.group.matrixWorld.clone().invert(), head = (crew.driver as any).head as THREE.Object3D;
      head.updateMatrixWorld(true);
      const inside = HEAD_POINTS.some(([hx, hy]) => loadBox!.containsPoint(new THREE.Vector3(hx, hy, 0).applyMatrix4(head.matrixWorld).applyMatrix4(inv2)));
      if (inside && !headBad) { const hp = new THREE.Vector3(0.11, 0.17, 0).applyMatrix4(head.matrixWorld).applyMatrix4(inv2); headBad = true; fail(`${what()}: the driver's head is inside the load (face at ${hp.x.toFixed(2)}, ${hp.y.toFixed(2)}, ${hp.z.toFixed(2)} in its box ${loadBox!.min.x.toFixed(2)}..${loadBox!.max.x.toFixed(2)}, ${loadBox!.min.y.toFixed(2)}..${loadBox!.max.y.toFixed(2)}, ${loadBox!.min.z.toFixed(2)}..${loadBox!.max.z.toFixed(2)})`); }
      else if (!inside) headBad = false;
      // Nor, carrying it with the worker or bringing it on the pallet jack, stood in it (a low, wide
      // one: a canoe, a sofa, a pallet): their feet inside its footprint while it is below their hips.
      const notTeam = !["teamLift", "palletJack"].includes(CARGO_BY_ID.get(stop?.cargo ?? "")?.handling ?? "");
      const feetAt = crew.driver.root.getWorldPosition(new THREE.Vector3()), fl = feetAt.clone().applyMatrix4(inv2), hip = feetAt.clone().setY(feetAt.y + 0.85).applyMatrix4(inv2);
      // (A brush past its corner, a few centimetres, is let go: CLIP.)
      const clip = CARGO_BY_ID.get(stop?.cargo ?? "")?.handling === "palletJack" ? CLIP_FOOT : 0.05;
      const inFoot = !notTeam && fl.x > loadBox!.min.x + clip && fl.x < loadBox!.max.x - clip && fl.z > loadBox!.min.z + clip && fl.z < loadBox!.max.z - clip && loadBox!.min.y < Math.max(fl.y, hip.y) && loadBox!.max.y > Math.min(fl.y, hip.y);
      if (inFoot && !standBad) { standBad = true; fail(`${what()}: the driver stands inside the load (feet at ${fl.x.toFixed(2)}, ${fl.y.toFixed(2)}, ${fl.z.toFixed(2)} in its box)`); }
      else if (!inFoot) standBad = false;
    } else headBad = standBad = false;
    feet[1].see(crew.helper, what, over);
    // Nor the worker carrying the far end of a load (a step up or down too: off a ramp's side).
    if (crew.helper.root.visible && C.mate.attached) {
      const hp = crew.helper.root.getWorldPosition(new THREE.Vector3());
      if (lastW && (Math.hypot(hp.x - lastW.x, hp.z - lastW.z) / SIM_DT > JUMP || Math.abs(hp.y - lastW.y) > W_DROP)) fail(`${what()}: the worker jumps ${Math.hypot(hp.x - lastW.x, hp.z - lastW.z).toFixed(2)} m, ${(hp.y - lastW.y).toFixed(2)} m up, in a step`);
      lastW = hp;
    } else lastW = null;
    // (Over the bed: up there, stowed or taken down.)
    const overBed = (() => { if (!load) return false; const L = truckLayout(st.truck), q = load.group.getWorldPosition(new THREE.Vector3()).applyMatrix4(truck.root.matrixWorld.clone().invert()); return q.x >= L.bedRear && Math.abs(q.z) < L.hw; })();
    // Nor, over the bed (stowed or taken down), out through the truck's sides.
    // (Carried by the two of them in a box truck: on a flatbed, with no sides, the forklift takes it.)
    if (load && load.group.visible && overBed && C.mate.attached && !truckLayout(st.truck).flatbed && CARGO_BY_ID.get(stop?.cargo ?? "")?.handling === "teamLift") {
      const L = truckLayout(st.truck), inv4 = truck.root.matrixWorld.clone().invert(), sz = (C.load.size as number[]);
      let out = 0;
      for (const x of [-sz[0] / 2, sz[0] / 2]) for (const z of [-sz[2] / 2, sz[2] / 2]) {
        const q = new THREE.Vector3(x, sz[1] / 2, z).applyMatrix4(load.group.matrixWorld).applyMatrix4(inv4);
        if (q.x > L.bedRear + 0.1) out = Math.max(out, Math.abs(q.z) - L.hw);
      }
      if (out > 0.05 && !sideOut) { sideOut = true; fail(`${what()}: what two carry pokes ${(out * 100).toFixed(0)} cm out through the truck's side`); }
      else if (out <= 0.05) sideOut = false;
    } else sideOut = false;
    // The jack's forks: their undersides, every 10 cm along, above the ground there.
    if (jack.visible) {
      jackFrames++;
      const L = truckLayout(truck.model), inv = truck.root.matrixWorld.clone().invert();
      jack.updateMatrixWorld(true);
      let low = 0, at = 0, where = "";
      for (const z of [-0.25, 0.25]) for (let x = 0.2; x <= 1.36; x += 0.1) {
        const q = new THREE.Vector3(x, 0.015, z).applyMatrix4(jack.matrixWorld).applyMatrix4(inv), g = C.ground(L, q.x, q.z);
        if (g - q.y > low) { low = g - q.y; at = x; where = `${q.x.toFixed(2)}, ${q.z.toFixed(2)} (the bed's back edge at ${L.bedRear.toFixed(2)}), ground ${g.toFixed(2)}`; }
      }
      worstJack = Math.max(worstJack, low);
      if (low > 0.03 && !jackBad) { jackBad = true; fail(`${what()}: the pallet jack's forks are ${(low * 100).toFixed(0)} cm into the ground ${at.toFixed(1)} m along them, at ${where}`); }
      else if (low <= 0.03) jackBad = false;
      // Into the building only through its doorway (world space: the facade is the line through
      // the door's foot across its outward normal).
      // (Across the forks, and across what they carry, a pallet as wide as it is: what's on them, not
      // what was just set down beside them.)
      const onForks = !!load && load.group.visible && load.group.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(0.77, 0, 0).applyMatrix4(jack.matrixWorld)) < 0.3;
      const lw = onForks ? (C.load.size[2] as number) / 2 : 0, acrossZ = lw > 0.3 ? [-0.3, 0.3, -lw, lw] : [-0.3, 0.3];
      const kd = j.kerbDoor;
      if (kd && !j.isDockStop(stop)) {
        let deep = 0;
        for (const z of acrossZ) for (let x = -0.1; x <= 1.4; x += 0.1) {
          const q = new THREE.Vector3(x, 0.1, z).applyMatrix4(jack.matrixWorld), dx = q.x - kd.x, dz = q.z - kd.z;
          const inside = -(dx * kd.nx + dz * kd.nz), across = Math.abs(-dx * kd.nz + dz * kd.nx);
          if (across > kd.half - 0.05) deep = Math.max(deep, inside);
        }
        worstWall = Math.max(worstWall, deep);
        if (deep > CLIP_WALL && !wallBad) { wallBad = true; fail(`${what()}: the pallet jack is ${(deep * 100).toFixed(0)} cm into the building's wall beside its door`); }
        else if (deep <= CLIP_WALL) wallBad = false;
      }
      // Nor through the truck's sides (into its bed only over the back, by the ramp or the gate).
      {
        let through = false;
        for (const z of acrossZ) {
          let prev: THREE.Vector3 | null = null;
          for (let x = -0.1; x <= 1.4; x += 0.1) {
            const q = new THREE.Vector3(x, 0.1, z).applyMatrix4(jack.matrixWorld).applyMatrix4(inv);
            if (prev && Math.max(prev.x, q.x) > L.bedRear + 0.15 && Math.min(prev.x, q.x) < L.bedFront && (Math.abs(prev.z) - L.hw) * (Math.abs(q.z) - L.hw) < 0) through = true;
            prev = q;
          }
        }
        if (through && !sideBad) { sideBad = true; fail(`${what()}: the pallet jack goes through the side of the truck`); }
        else if (!through) sideBad = false;
      }
      // Its middle, which it turns about: along it, not sideways (beyond a slip). (Not while it is
      // taken from its rest or put back, which lifts it.)
      const r = new THREE.Vector3(0.68, 0, 0).applyMatrix4(jack.matrixWorld), ax = new THREE.Vector3(1, 0, 0).transformDirection(jack.matrixWorld);
      const transfer = ph.chore?.kind === "toolGet" || ph.chore?.kind === "toolPut";
      if (prevR && !transfer) {
        const vx = (r.x - prevR.x) / SIM_DT, vz = (r.z - prevR.z) / SIM_DT, side = Math.abs(vx * -ax.z + vz * ax.x) / Math.hypot(ax.x, ax.z);
        worstSlip = Math.max(worstSlip, side);
        if (side > 0.35 && !slipBad) { slipBad = true; fail(`${what()}: the pallet jack slides sideways at ${side.toFixed(2)} m/s, the driver at ${C.drv.slice(0, 3).map((v: number) => v.toFixed(2)).join(", ")} in the truck's frame: swung round, not steered`); }
        else if (side <= 0.35) slipBad = false;
      }
      prevR = transfer ? null : r;
    } else { jackBad = wallBad = slipBad = sideBad = false; prevR = null; }
  }
}
console.log(`crew motion: ${grounded} things checked on their stop's ground (${liftN} frames of the forklift, ${stackN} of a stack, ${stagedN} staged loads), the worst ${(worstGround * 1000).toFixed(1)} mm off; ${rested} at a flat town's height over it, the worst ${(worstRest * 1000).toFixed(1)} mm off; ${(walked * SIM_DT).toFixed(0)} s walking watched; pallet jack out ${(jackFrames * SIM_DT).toFixed(0)} s, at worst ${(worstJack * 100).toFixed(1)} cm into the ground, ${(worstWall * 100).toFixed(1)} cm into a wall, sliding sideways at ${worstSlip.toFixed(2)} m/s`);
if (errs.length) { for (const e of errs) console.error(e); console.error(`${problems} problems`); proc.exit(1); }
