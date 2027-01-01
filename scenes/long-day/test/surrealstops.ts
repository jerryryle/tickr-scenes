// Test: Otherwise's impossible stops (src/city-surreal/surreal-stops.ts, src/crewodd.ts), each staged on its own at the kerb with
// the trucks and front doors it can have, and stepped through at 30 frames a second. Fails on:
//  - a stop asked for that is made the ordinary way;
//  - the driver, a glove, a boot, the hand truck or the load further in a frame than it can go, above all where the
//    impossible stretch joins the ordinary chores;
//  - a boot (more than its toe or heel, which tip with the shin as it steps) or the load in the ground, the bed's floor, the ramp or the wall;
//  - a hand off what it holds: the hand truck's grip up the wall, the box going round, the tower's tank;
//  - the tower's picture changing at the moment that it is taken;
//  - a delivery that goes round with a trip that takes no load out of the bed, with an ordinary trip among its own, or with only one load;
//  - the house's door on the truck not riding on its springs with it;
//  - a stop that gives the house's door back being anything but an ordinary one, or the door leaving the truck at the wrong time.
import * as THREE from "three@0.187.0";
import { Crew } from "../src/crew.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { bedRearAt, doorMouth, planChores, rampY, tripCount, tripGroups } from "../src/chores.ts";
import { HT_GRIP } from "../src/crewmotion.ts";
import { wayHeight } from "../src/doorway.ts";
import type { DoorWay } from "../src/doorway.ts";
import { CURB_H } from "../src/grid.ts";
import { DWELL } from "../src/sim.ts";
import { makeStage } from "../src/stage.ts";
import { truckLayout } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { WALL_DOOR, WALL_PROUD, STOP_WALL_STEP } from "../src/city-surreal/surreal-stops.ts";
import type { FarPlan, OddStop } from "../src/city-surreal/surreal-stops.ts";

const proc = (globalThis as any).process, DT = 1 / 30;
// (How far each may go in a frame, m: a run is 0.15, and a swinging arm or leg goes about twice as fast.)
// (The truck's door is opened and shut with a step whose legs end apart, so a boot goes 0.38 in the frame that joins it to standing. The empty hand truck drops from the wall to the pavement faster than it rolls.)
const JUMP = { driver: 0.16, glove: 0.34, boot: 0.4, "hand truck": 0.26, load: 0.22 };
// (The town's ways in to a door: one step up, one step up in a recess, and a stoop of two.)
const ROUND_WAYS = { step: { run: 0.35, rise: 0.17, land: 0.35, tread: 0, steps: 1, half: 0.7 }, recess: { run: 0.8, rise: 0.17, land: 0.8, tread: 0, steps: 1, half: 0.7 }, stoop: { run: 0.99, rise: 0.34, land: 0.7, tread: 0.29, steps: 2, half: 0.7 } };
const CASES: [OddStop, TruckModel, string, number, number?, DoorWay?][] = [
  ["far", "box16", "waterTower", 0], ["far", "box26", "farLighthouse", 0], ["far", "reefer", "farBelfry", 0], ["far", "box16", "farWindmill", 0],
  ["round", "box16", "parcels", 0.9], ["round", "box16", "parcels", -2.4], ["round", "box26", "parcels", -0.8], ["round", "box26", "parcels", 1.4],
  ["round", "box16", "parcels", 0.9, , ROUND_WAYS.step], ["round", "box26", "parcels", -2.4, , ROUND_WAYS.recess], ["round", "box26", "parcels", 0.4, , ROUND_WAYS.stoop],
  ["round", "box16", "noons", 0.9, 4], ["round", "box26", "noons", -0.8, 2], ["round", "box16", "farLighthouse", 0.9, 1], ["round", "box26", "parcels", -0.8, 2],
  ["wall", "box16", "boxes", 0.9], ["wall", "box26", "boxes", -3], ["wall", "box26", "boxes", 1.4, 4],
];
const kit = new TruckKit(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
let failed = 0;
for (const [by, model, cargo, past, units, way] of CASES) {
  const name = `${by} ${model} ${cargo} ${past}${way ? ` up ${way.steps} to a door ${way.run} m back` : ""}`;
  if (!CARGO_BY_ID.has(cargo)) { console.log(`skip ${name}: there is no such cargo yet`); continue; }
  const L = truckLayout(model), F = L.bedRear - L.rampRun, kind = by === "far" ? "pickup" as const : "drop" as const, S = makeStage({ model, cargo, kind, units, way, doorAt: by === "far" ? undefined : F + past });
  // (The stage's own stop, asked for this way.)
  const d = S.kerbDoor!, mouth = doorMouth(d, cargo), own = [{ slot: S.stop.slot!, slotsPerUnit: CARGO_BY_ID.get(cargo)!.slots, units: S.stop.units }], full = bedRearAt(L, model, own), empty = bedRearAt(L, model, []);
  const chores = planChores(model, { ...S.stop, by: by as typeof S.stop.by }, null, S.stop.slot, kind === "pickup" ? empty : full, kind === "pickup" ? full : empty, { x: d.x, z: d.z - mouth.out, yaw: -Math.PI / 2, half: mouth.half, kerb: d.kerb, deep: mouth.deep, way });
  const J = S.journey as any, odd = chores.filter((c) => c.fly?.odd); let s = 0;
  J.chores.splice(0, J.chores.length, ...chores); J.choreStart.length = 0; for (const c of chores) { J.choreStart.push(s); s += c.len; }
  const tally = new Map<string, { n: number; worst: number; at: string }>(), bad = (what: string, v: number, at: string) => { const q = tally.get(what) ?? { n: 0, worst: 0, at: "" }; q.n++; if (v > q.worst) { q.worst = v; q.at = at; } tally.set(what, q); };
  const loads = tripCount(L, cargo, S.stop.units, S.stop.slot), alone = by === "round" && loads < 2;
  if (!odd.length !== alone) bad(alone ? "a single load goes round" : "it is made the ordinary way", 1, "");
  if (by === "round" && !alone && (odd.length !== loads + 1 || chores.some((c) => c.kind === "walk" && c.item))) bad("some of it is carried in the ordinary way, or a trip has no load", odd.length, "");
  const truck = new Truck(kit, model, null); scene.add(truck.root); truck.follow(0, 0, 0, 0, 0);
  const crew = new Crew(scene, new THREE.MeshLambertMaterial({ vertexColors: true })), C = crew as any, D = crew.driver as any, was = new Map<string, THREE.Vector3>(); let ours = false, carried = false;
  const v = new THREE.Vector3(), at3 = (o: THREE.Object3D, x: number, y: number, z: number) => { o.updateWorldMatrix(true, false); return new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld); };
  const path = odd.find((c) => c.fly!.odd!.plan.by === "wall")?.fly!.odd!.plan as { x: number; wall: number } | undefined;
  // How far a point is out of whatever is solid there: the least of its heights over the ground and out from the wall.
  const clear = (q: THREE.Vector3) => {
    const inBed = q.x > L.bedRear && q.x < L.bedFront && Math.abs(q.z) < L.hw, door = path ? false : Math.abs(q.x - d.x) < d.half && q.z > S.wallZ - 0.3;
    const floor = inBed ? L.floor : Math.max(q.z > S.kerbZ ? CURB_H + (way && Math.abs(q.x - d.x) < way.half ? wayHeight(way, S.wallZ - q.z, false) : 0) : 0, truck.ramp > 0.99 && Math.abs(q.z) < 0.45 ? rampY(L, q.x) ?? 0 : 0);
    if (path && q.y > CURB_H + WALL_DOOR - 0.5) return q.y > CURB_H + WALL_DOOR - 0.42 ? path.wall - STOP_WALL_STEP - q.z : 1;
    return Math.min(q.y - floor, door ? 1 : (path ? path.wall : S.wallZ - WALL_PROUD) - q.z);
  };
  for (let t = DWELL.park; t <= S.length + s; t += DT) {
    S.setTime(t); crew.update(DT, S.journey, truck, null, cam); truck.update(DT);
    const c = S.journey.dwellPhase().chore; if (!c) { was.clear(); if (t > DWELL.park + 1) break; continue; }
    const i = chores.indexOf(c), at = `t${(t - DWELL.park).toFixed(2)} ${c.kind}${c.fly ? " (odd)" : ""}`, near = !!c.fly?.odd || !!chores[i - 1]?.fly?.odd || !!chores[i + 1]?.fly?.odd;
    if (!near || (!c.fly && Math.min(t - DWELL.park - J.choreStart[i], J.choreStart[i] + c.len - t + DWELL.park) > 0.05)) { was.clear(); continue; }
    // (Out of sight in the house or behind the truck's side, they go from the one to the other.)
    const away = C.indoors || crew.driver.root.position.z > S.wallZ + 0.35;
    const go = (k: string, what: keyof typeof JUMP, q: THREE.Vector3 | null) => { const p = was.get(k); if (q && p && (ours || P) && q.distanceTo(p) > JUMP[what]) bad(`the ${what} jumps`, q.distanceTo(p), at); if (q && !away) was.set(k, q); else was.delete(k); };
    const seen = crew.driver.root.visible, P = c.fly?.odd, now = P ? P.t0 + t - DWELL.park - J.choreStart[i] : 0, glove = { L: at3(D.elL, 0, -0.32, 0), R: at3(D.elR, 0, -0.32, 0) };
    go("driver", "driver", seen ? at3(crew.driver.root, 0, 0.9, 0) : null);
    for (const e of ["L", "R"] as const) {
      const boot = [at3(D["kn" + e], -0.08, -0.485, 0), at3(D["kn" + e], 0.17, -0.485, 0)];
      go("glove" + e, "glove", seen ? glove[e] : null); go("boot" + e, "boot", seen ? boot[0] : null);
      if (seen && P && !path && boot[0].z < S.wallZ - 0.2) for (const q of boot) { const k = clear(q); if (k < -0.15) bad("a boot is in the ground", -k, at); }
    }
    const ht = C.tools.handTruck as THREE.Object3D, load = C.load, g = load?.group as THREE.Object3D | undefined, held = !!P && !!g?.visible && g.scale.x === 1;
    if (P && now < 0.05 && by !== "far" && !carried) bad("the load comes from nowhere", 1, at);
    carried = !!g?.visible;
    go("hand truck", "hand truck", by === "wall" && ht.visible ? at3(ht, 0, 0, 0) : null); go("load", "load", held && (by !== "round" || seen) ? at3(g!, 0, load.size[1] / 2, 0) : null);
    ours = !!P;
    // (Each trip takes its own load out of the bed.)
    if (P?.plan.by === "round" && t - DWELL.park - J.choreStart[i] > c.len * 0.1) {
      const left = C.bedView(S.journey, truck, S.stop).reduce((n: number, a: { units: number }) => n + a.units, 0), trip = Math.min(loads, odd.indexOf(c) + 1);
      const due = tripGroups(L, cargo, S.stop.units, S.stop.slot).slice(0, loads - trip).reduce((n, g) => n + g[1] - g[0], 0);
      if (left !== due) bad("the bed holds the wrong number of loads", Math.abs(left - due), at);
    }
    if (held && (c.kind !== "stow" || by === "round")) for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) { const k = clear(v.copy(at3(g!, x * load.size[0] / 2, y * load.size[1], z * load.size[2] / 2))); if (k < -0.03 && !(by === "round" && v.z > S.wallZ - 0.3)) bad("the load is in something solid", -k, at); }
    if (P?.plan.by === "wall" && seen && now > P.plan.T.turn && now < P.plan.T.end) { const e = now < (P.plan.T.in + P.plan.T.out) / 2 ? "L" : "R", off = at3(ht, HT_GRIP[0], HT_GRIP[1], 0).distanceTo(glove[e]); if (off > 0.09) bad("the hand is off the hand truck", off, at); }
    if (P?.plan.by === "round" && held && seen) for (const e of ["L", "R"] as const) { const q = g!.worldToLocal(glove[e].clone()), off = Math.max(Math.abs(q.z) - load.size[2] / 2, 0); if (off > 0.1 || Math.abs(q.x) > load.size[0] / 2 + 0.05) bad("a hand is off the box", off, at); }
    if (P?.plan.by === "far" && now > P.plan.T.take && now < P.plan.T.slid - 0.3) for (const e of ["L", "R"] as const) { const o = now < P.plan.T.near ? P.plan.hold : at3(g!, 0, 0, 0), off = Math.hypot(glove[e].x - o.x, glove[e].z - o.z); if (off > 0.28) bad("a hand is off the tower", off, `${at} ${now.toFixed(2)} (set down at ${P.plan.T.set.toFixed(2)}, in at ${P.plan.T.slid.toFixed(2)})`); }
  }
  if (by === "round" && !alone && (truck as any).houseLeaves?.root.parent !== truck.body) bad("the house's door does not ride with the truck's body", 1, "");
  // (The far tower and the held one, seen from the stop's camera.)
  if (by === "far" && odd.length) {
    const p = odd[0].fly!.odd!.plan as FarPlan, j = chores.indexOf(odd[0]), eye = new THREE.PerspectiveCamera(29, 3, 0.1, 999), pics = [-1e-4, 1e-4].map((e) => { S.setTime(DWELL.park + J.choreStart[j] + p.T.near + e); crew.update(DT, S.journey, truck, null, cam); return at3(C.load.group, 0.15, 0.7, 0.1); });
    eye.position.copy(p.eye); eye.lookAt(p.hold); eye.updateMatrixWorld(true); const [a, b] = pics.map((q) => q.project(eye)); if (Math.hypot(a.x - b.x, a.y - b.y) > 0.004) bad("the tower's picture changes as it is taken", Math.hypot(a.x - b.x, a.y - b.y), "");
  }
  const lines = [...tally].map(([k, q]) => `  ${k}: ${q.n} times, worst ${q.worst.toFixed(3)} at ${q.at}`);
  failed += lines.length; console.log(`${lines.length ? "FAIL" : "ok  "} ${name}: ${s.toFixed(1)} s${lines.length ? "\n" + lines.join("\n") : ""}`);
  for (const o of [...scene.children]) scene.remove(o);
}
// The stop where the truck gives the house's door back: an ordinary one in every other way.
for (const [model, cargo, past, way] of [["box16", "parcels", 0.9], ["box26", "boxes", -2.4], ["box26", "parcels", 0.4, ROUND_WAYS.stoop], ["box26", "parcels", 2.4]] as [TruckModel, string, number, DoorWay?][]) {
  const L = truckLayout(model), F = L.bedRear - L.rampRun, S = makeStage({ model, cargo, kind: "drop", way, doorAt: F + past }), d = S.kerbDoor!, mouth = doorMouth(d, cargo), own = [{ slot: S.stop.slot!, slotsPerUnit: CARGO_BY_ID.get(cargo)!.slots, units: S.stop.units }];
  const plan = (by?: "back") => planChores(model, { ...S.stop, by }, null, S.stop.slot, bedRearAt(L, model, own), bedRearAt(L, model, []), { x: d.x, z: d.z - mouth.out, yaw: -Math.PI / 2, half: mouth.half, kerb: d.kerb, deep: mouth.deep, way });
  const chores = plan("back"), J = S.journey as any, wrong: string[] = [], close = chores.findIndex((c) => c.trade), far = past > 1.6; let s = 0;
  if ((close < 0) !== far) wrong.push(far ? "the door is given to a house too far along" : "the door is not given back");
  if (JSON.stringify(chores.map(({ trade: _, ...c }) => c)) !== JSON.stringify(plan())) wrong.push("the rest of it is not the ordinary stop");
  if (!far) {
    J.chores.splice(0, J.chores.length, ...chores); J.choreStart.length = 0; for (const c of chores) { J.choreStart.push(s); s += c.len; }
    J.st.wears = 0x2f4a3c;
    const truck = new Truck(kit, model, null); scene.add(truck.root); truck.follow(0, 0, 0, 0, 0);
    const crew = new Crew(scene, new THREE.MeshLambertMaterial({ vertexColors: true })), D = crew.driver as any, was: Record<string, THREE.Vector3 | null> = { L: null, R: null }, T = truck as any;
    for (let t = DWELL.park; t <= DWELL.park + s; t += DT) {
      S.setTime(t); crew.update(DT, S.journey, truck, null, cam); truck.update(DT);
      const c = S.journey.dwellPhase().chore; if (!c) continue;
      const i = chores.indexOf(c), has = !!truck.houseDoor, open = truck.rearDoor > 0.999;
      if (has !== i <= close) wrong.push(`${c.kind} ${t.toFixed(1)}: the house's door is ${has ? "still" : "no longer"} on the truck`);
      if (i < close && !open && truck.rearDoor > 0.01 && T.slatMeshes[0].visible) wrong.push(`${c.kind} ${t.toFixed(1)}: the shutter shows behind the opening door`);
      for (const e of ["L", "R"]) { D["el" + e].updateWorldMatrix(true, false); const q = new THREE.Vector3(0, -0.32, 0).applyMatrix4(D["el" + e].matrixWorld), p = was[e]; if (c.kind === "doorOpen" && p && q.distanceTo(p) > JUMP.glove) wrong.push(`${c.kind} ${t.toFixed(2)}: a glove jumps ${q.distanceTo(p).toFixed(2)}`); was[e] = c.kind === "doorOpen" ? q : null; }
    }
  }
  failed += wrong.length; console.log(`${wrong.length ? "FAIL" : "ok  "} back ${model} ${cargo} ${past}${wrong.length ? `: ${wrong.length}\n  ` + wrong.slice(0, 6).join("\n  ") : ""}`);
  for (const o of [...scene.children]) scene.remove(o);
}
if (failed) proc.exit(1);
