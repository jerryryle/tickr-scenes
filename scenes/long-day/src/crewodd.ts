// The crew at Otherwise's impossible stops, as their plans have them (city-surreal/surreal-stops.ts): the driver, the goods and
// the hand truck on the way, and what each stop adds to the street. crew.ts calls it. Every pose follows from the plan
// and its time. What stays in the street round a stop is kept as plain data in `left`, which the crew save.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { shade } from "./colour.ts";
import { CURB_H } from "./grid.ts";
import { DRIVER_LOOK, HIP_Y, restPose } from "./character.ts";
import type { BodyPose, Character } from "./character.ts";
import { GLOVE } from "./crewmotion.ts";
import { CARRY_HANDS, CARRY_TOP, HT_BODY, HT_GRIP, HT_HAND_AHEAD, HT_HANDS, HT_HANDS_LOADED, HT_PLATE, HT_WHEEL } from "./crewmotion.ts";
import { HT_LEAD } from "./chores.ts";
import type { Chore } from "./chores.ts";
import type { CarriedLoad } from "./loads.ts";
import type { Truck } from "./truck.ts";
import { farFoot, oddEase, oddLerp, oddTurn, oddV, oddWalked, ROUND_START, roundTrip, WALL_DOOR, WALL_FLAG, WALL_LAT, STOP_WALL_STEP, wallDoor } from "./city-surreal/surreal-stops.ts";
import type { FarPlan, OddGround, OddPlan, OddPt, OddWay, RoundPlan, WallPlan } from "./city-surreal/surreal-stops.ts";

type Side = "L" | "R";
const ODD_UP = oddV(0, 1, 0), ODD_SIDES: readonly [Side, number][] = [["L", -1], ["R", 1]];
const BOOT_HEEL = -0.08, BOOT_TOE = 0.17;   // m: the boot's ends from the ankle

// What stands in the street round an impossible stop, where the truck stood for it (world), and what has happened there:
// `done` once the stop is over, and `swapped` while the truck still has the house's door.
export interface OddLeft {
  key: string; by: OddPlan["by"]; city: number; x: number; y: number; z: number; h: number; done: boolean;
  foot: [number, number, number]; far: number;                                    // far: the tower's foot, and how many times bigger than held it is there
  door: RoundPlan["door"] & { h: number; panel: number }; swapped: boolean;   // round: the house's front door
  wall: { x: number; z: number };                                                 // wall: where the path goes up
}
// Who and what the stop is made with. `front` is how high the house's front door is, and the colour of its leaves.
export interface OddFront { h: number; panel: number }
export interface OddCast { driver: Character; truck: Truck; pose: BodyPose; handTruck: THREE.Group; load: CarriedLoad | null; front: OddFront }
// Where the driver is (the truck's frame), whether they are indoors, and whether the load is on the move.
export interface OddResult { at: OddPt; yaw: number; indoors: boolean; carried: boolean }

// What the crew tell of the stop that the truck is on its way to, or at. `ahead` is its chores, `at` where the truck stands for it, and `now`
// whether the impossible stretch is still to come, on or over (null on the way there). `shut` is once the truck is closed up, and `stopped` while it stands
// at any stop. `tower` is a stop's water tower.
export interface OddStreet {
  city: number; key: string; ahead: readonly Chore[] | null; at: { x: number; y: number; z: number; h: number }; now: "coming" | "on" | "over" | null; shut: boolean; stopped: boolean;
  truck: Truck; front: OddFront; camera: THREE.Camera; tower(key: string): CarriedLoad;
}

export class OddStops {
  left: OddLeft[] = [];
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion();
  private basis = new THREE.Matrix4();
  private boots: { shins: THREE.Mesh[]; ankle: Record<Side, THREE.Group> } | null = null; private bare: THREE.Object3D[] = [];
  private hazed: THREE.MeshLambertMaterial | null = null; private plain: THREE.Material | null = null;
  private piers: THREE.Mesh | null = null;
  private house: { root: THREE.Group; leaf: THREE.Group } | null = null;
  private shutter: { root: THREE.Group; geo: THREE.BufferGeometry; strap: THREE.Mesh } | null = null;
  private leaves: { root: THREE.Group; hinge: THREE.Group[]; panel: number } | null = null;
  private band: { mesh: THREE.Mesh; size: string } | null = null;
  constructor(private scene: THREE.Object3D, private material: THREE.MeshLambertMaterial) {}

  // At the start of every frame: nothing of any stop shows, and the driver has their own boots on.
  begin() {
    for (const o of [this.piers, this.house?.root, this.shutter?.root, this.leaves?.root, this.band?.mesh]) if (o) o.visible = false;
    for (const o of this.bare) o.visible = true;
    this.bare.length = 0;
    if (this.boots) { for (const m of this.boots.shins) m.visible = false; this.boots.ankle.L.visible = this.boots.ankle.R.visible = false; }
  }

  // ---- posing ------------------------------------------------------------------------------------------
  // Everything is posed in the truck's frame, and put into the world by its matrix.
  private frame(truck: Truck) { truck.root.updateMatrixWorld(); this.M.copy(truck.root.matrixWorld); this.Q.setFromRotationMatrix(this.M); }
  private world(v: OddPt) { return v.clone().applyMatrix4(this.M); }
  // Stand `o` at a point, its x along F and its y along U.
  private stand(o: THREE.Object3D, at: OddPt, F: OddPt, U: OddPt) {
    o.position.copy(at).applyMatrix4(this.M);
    o.quaternion.setFromRotationMatrix(this.basis.makeBasis(F, U, oddV().crossVectors(F, U))).premultiply(this.Q);
  }
  private reach(C: OddCast, side: Side, to: OddPt, w = 1) { C.driver.reach(side, this.world(to), C.pose, w); C.driver.apply(C.pose); }
  // The driver stood at `at`, each foot where `print` has it.
  private body(C: OddCast, at: OddPt, F: OddPt, feet: (side: Side, lat: number) => OddPt) {
    this.stand(C.driver.root, at, F, ODD_UP); C.driver.root.visible = true; C.driver.apply(C.pose);
    for (const [side, s] of ODD_SIDES) C.driver.step(side, this.world(feet(side, s * 0.1)), C.pose);
    C.driver.apply(C.pose);
  }
  // The body over the feet as it walks: the hips lowest with the legs spread, the free arms swinging.
  private gait(P: BodyPose, a: number, still: number) {
    const s = Math.sin(a / STRIDE_ODD * Math.PI * 2);
    Object.assign(P, restPose());
    P.drop = 0.03 + 0.045 * s * s * (1 - still); P.bend = -0.04 * (1 - still);
    P.shLP = -0.4 * s * (1 - still); P.shRP = 0.4 * s * (1 - still); P.elL = P.elR = 0.3;
  }
  // The driver walking a way at `a`, the height of their feet evened out over kerbs and ramps. `still` (0 to 1) brings the
  // feet in under the body, to stand. Each foot stands still on its own print and swings to the next.
  private stroll(C: OddCast, way: OddWay, a: number, still: number, F = way.dir(a)): OddPt {
    const at = way.at(a); at.y = 0; for (let k = -2; k <= 2; k++) at.y += way.at(a + k * 0.12).y / 5;
    this.gait(C.pose, a, still);
    this.body(C, at, F, (side, lat) => {
      const o = side === "L" ? 0 : 0.5, n = a / STRIDE_ODD - o, k = Math.round(n), u = n - k, h = STAND_SHARE / 2, print = (j: number) => footing(way, (j + o) * STRIDE_ODD, lat);
      let foot: OddPt, lift = 0;
      if (Math.abs(u) <= h) foot = print(k);
      else { const v = u > 0 ? (u - h) / (1 - 2 * h) : (u + 1 - h) / (1 - 2 * h), j = u > 0 ? k : k - 1; foot = print(j).lerp(print(j + 1), v * v * (3 - 2 * v)); lift = Math.sin(Math.PI * v);
        // (Clear of a kerb's edge as it goes over.)
        const s = (j + o + v * v * (3 - 2 * v)) * STRIDE_ODD; foot.y = Math.max(foot.y, way.at(s + BOOT_TOE, lat).y - 0.11 * lift, way.at(s + BOOT_HEEL, lat).y - 0.11 * lift);
      }
      if (still > 0) { foot.lerp(way.at(a, lat), still); lift *= 1 - still; }
      foot.y += 0.11 * lift; return foot;
    });
    return at;
  }
  // The driver standing at `at` and turning on the spot from facing A to facing B, one foot after the other.
  private turnAt(C: OddCast, at: OddPt, A: OddPt, B: OddPt, k: number) {
    const feet: Record<Side, number> = { L: oddEase(k, 0, 0.55), R: oddEase(k, 0.45, 1) };
    this.body(C, at, oddTurn(A, B, oddEase(k, 0, 1)), (side, lat) => { const f = oddTurn(A, B, feet[side]); return oddV(at.x - f.z * lat, at.y + 0.07 * Math.sin(Math.PI * feet[side]), at.z + f.x * lat); });
  }

  // The stop's stretch at time `t`. `ground` is only the pavement's and the road's height.
  work(C: OddCast, P: OddPlan, t: number): OddResult {
    this.frame(C.truck);
    return P.by === "far" ? this.far(C, P, t) : P.by === "round" ? this.round(C, P, t) : this.wall(C, P, t);
  }

  // ---- the load that was only far away -------------------------------------------------------------------
  private far(C: OddCast, P: FarPlan, t: number): OddResult {
    const D = C.driver, B = C.pose, T = P.T, rest = P.come.at(P.come.len), sets = P.back.at(P.back.len), end = P.over.at(P.over.len);
    const reachF = oddV(0.8, 0, -0.6), aside = oddV(0.45, 0, -0.9).normalize(), sill = oddV(0.72, 0, -0.69), front = oddV(1, 0, 0);
    let at: OddPt;
    if (t < T.turn) { Object.assign(B, restPose()); B.drop = 0.03; at = P.come.at(0); this.turnAt(C, at, front, P.come.dir(0), t / T.turn); }
    else if (t < T.stand) at = this.stroll(C, P.come, oddWalked(t - T.turn, P.come.len, T.stand - T.turn, 0.35, 0.5), Math.max(1 - oddEase(t, T.turn, T.turn + 0.3), oddEase(t, T.stand - 0.45, T.stand)));
    else if (t < T.walk) {
      const lift = oddEase(t, T.reach - 0.2, T.take - 0.4) * (1 - oddEase(t, T.near + 0.4, T.down)); at = rest;
      Object.assign(B, restPose()); B.drop = 0.03; B.bend = 0.05 - 0.1 * lift;
      B.headP = 0.16 * oddEase(t, T.stand, T.stand + 0.6) * (1 - oddEase(t, T.near + 0.5, T.down)) - 0.12 * oddEase(t, T.near + 0.7, T.down);
      if (t < T.down - 0.5) this.turnAt(C, at, P.come.dir(P.come.len), reachF, Math.min(1, (t - T.stand) / 0.5)); else this.turnAt(C, at, reachF, aside, (t - T.down + 0.5) / (T.walk - T.down + 0.5));
    } else if (t < T.tail) {
      // (Turned a little to the street as they walk, so the tower goes before them in plain sight.)
      const still = 1 - oddEase(t, T.walk, T.walk + 0.35) * (1 - oddEase(t, T.tail - 0.45, T.tail));
      at = this.stroll(C, P.back, oddWalked(t - T.walk, P.back.len, T.tail - T.walk, 0.4, 0.5), still, aside);
      if (still > 0) { B.headP = -0.12 * still; D.apply(B); }
    } else if (t < T.over) {
      const lean = oddEase(t, T.tail + 0.1, T.set) * (1 - oddEase(t, T.slid + 0.1, T.over)); at = sets;
      Object.assign(B, restPose()); B.bend = -0.45 * lean; B.drop = 0.03 + 0.06 * lean; B.headP = 0.2 * lean;
      this.turnAt(C, at, aside, sill, (t - T.tail) / (T.set - T.tail));
    } else if (t < T.over + 1.3) {
      // (Turning to face the way they go as they set off.)
      const w = t - T.over, a = oddWalked(w, P.over.len, 1.3, 0.4, 0.3);
      at = this.stroll(C, P.over, a, Math.max(1 - oddEase(w, 0.05, 0.4), oddEase(w, 0.95, 1.3)), oddTurn(sill, P.over.dir(a), oddEase(w, 0, 0.6)));
    }
    else { Object.assign(B, restPose()); B.drop = 0.03; at = end; this.turnAt(C, at, P.over.dir(P.over.len), front, (t - T.over - 1.3) / (P.long - T.over - 1.3)); }
    const F = this.facing(D), yaw = Math.atan2(-F.z, F.x);
    this.tower(C, P, t, yaw);
    // The hands: on either side of the tank from the grasp until it is on the bed.
    const on = oddEase(t, T.reach, T.take) * (1 - oddEase(t, T.slid, T.slid + 0.35));
    if (on > 0) {
      const q = t >= T.near ? this.towerAt(C, P, t).at : P.hold, k = oddEase(t, T.near + 0.43, T.down), across = oddV(0, 0, 1).lerp(oddV(-F.z, 0, F.x), k).normalize();
      const up = oddLerp(0.33, 0.42, k), half = 0.165 + 0.13 * (1 - oddEase(t, T.take - 0.35, T.take + 0.05));
      for (const [side, s] of ODD_SIDES) this.reach(C, side, q.clone().addScaledVector(across, s * half).addScaledVector(ODD_UP, up), on);
    }
    return { at, yaw, indoors: false, carried: t >= T.near && t < T.set };
  }
  // The way the driver faces, in the truck's frame.
  private facing(D: Character) { return oddV(1, 0, 0).applyQuaternion(D.root.quaternion).applyQuaternion(this.Q.clone().invert()); }
  // The tower from the moment it is in the hands: plucked up a little, down to the chest, carried, set on the bed and slid in.
  private towerAt(C: OddCast, P: FarPlan, t: number): { at: OddPt; turn: number } {
    const T = P.T, D = C.driver, chest = () => { D.root.updateMatrixWorld(true); return D.root.localToWorld(oddV(0.47, 0.76 - C.pose.drop, -0.06)).applyMatrix4(this.M.clone().invert()); };
    if (t < T.tail) { const k = oddEase(t, T.near + 0.43, T.down), at = P.hold.clone(); at.y += 0.09 * oddEase(t, T.near, T.near + 0.38); return { at: at.lerp(chest(), k), turn: k }; }
    const s = oddEase(t, T.tail + 0.1, T.set), at = chest().lerp(P.sill, s).lerp(P.stowed, oddEase(t, T.set, T.slid));
    if (t < T.set) at.y += 0.16 * Math.sin(Math.PI * s);
    return { at, turn: 1 - s };
  }
  // Until it is taken it stands on the skyline (street, below). From then on the haze it stood in clears off it.
  private tower(C: OddCast, P: FarPlan, t: number, yaw: number) {
    const load = C.load; if (!load) return;
    if (t < P.T.near) { this.skyline(load, farFoot(P), P.far); return; }
    const q = this.towerAt(C, P, t);
    this.stand(load.group, q.at, oddV(Math.cos(yaw * q.turn), 0, -Math.sin(yaw * q.turn)), ODD_UP); load.group.scale.setScalar(1); load.group.visible = true;
    this.haze(load, P.far * (P.hold.x - P.eye.x), 1 - oddEase(t, P.T.near, P.T.down - 0.4));
  }
  private skyline(load: CarriedLoad, foot: OddPt, far: number) {
    this.stand(load.group, foot, oddV(1, 0, 0), ODD_UP); load.group.scale.setScalar(far); load.group.visible = true; this.haze(load, 0, 0);
  }
  // The load's paint with `k` of the haze that it had `d` m off. The fog is mixed in after the light is turned to the screen's
  // colours, so the paint's own colour and glow are fitted to it at two brightnesses, black and a light grey.
  private haze(load: CarriedLoad, d: number, k: number) {
    let world = this.scene;   // (The crew may stand in a group of the scene. The fog is the scene's own.)
    while (world.parent) world = world.parent;
    const mesh = load.group.children[0] as THREE.Mesh, fog = (world as THREE.Scene).fog as THREE.Fog | null;
    this.plain ??= mesh.material as THREE.Material;
    const s = fog ? THREE.MathUtils.smoothstep(d, fog.near, fog.far) * k : 0;
    if (!fog || s < 0.004) { mesh.material = this.plain; return; }
    if (!this.hazed) { const m = this.hazed = this.material.clone(); m.onBeforeCompile = this.material.onBeforeCompile; m.customProgramCacheKey = this.material.customProgramCacheKey; }
    const m = mesh.material = this.hazed, C = THREE.MathUtils, LIT = 0.45, far = fog.color.clone().convertLinearToSRGB(), lit = 1.055 * LIT ** (1 / 2.4) - 0.055;
    const lin = (q: number) => (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4), glow = [far.r, far.g, far.b].map((c) => lin(c * s)), top = [far.r, far.g, far.b].map((c) => lin(C.lerp(lit, c, s)));
    m.emissive.setRGB(glow[0], glow[1], glow[2]); m.color.setRGB((top[0] - glow[0]) / LIT, (top[1] - glow[1]) / LIT, (top[2] - glow[2]) / LIT).multiplyScalar(this.material.color.r);
  }

  // ---- the delivery that goes round ------------------------------------------------------------------------
  private round(C: OddCast, P: RoundPlan, t: number): OddResult {
    const D = C.driver, B = C.pose, trip = roundTrip(P, t), T = P.T, W = P.door.wall, X = P.door.x, front = oddV(1, 0, 0);
    this.trade(C, P, t - P.ends[2]);
    if (trip) {
      let at: OddPt;
      if (trip.first && t < ROUND_START) { const k = t / ROUND_START; at = this.stroll(C, trip.way, trip.a, 1 - oddEase(k, 0.6, 1), oddTurn(front, trip.way.dir(trip.a), oddEase(k, 0, 0.85))); }
      else at = this.stroll(C, trip.way, trip.a, 0);
      if (C.load) this.carry(C, C.load);
      return { at, yaw: this.yawOf(D), indoors: false, carried: true };
    }
    // They step back out of the front door with nothing in their hands, pull the truck's shutter down over it, and go to the ramp.
    const w = t - P.ends[2], shut = oddEase(w, T.pull, T.shut), stop = P.out.len;
    let at: OddPt;
    if (w < T.stand) at = this.stroll(C, P.out, oddWalked(w, stop, T.stand, 0, 0.4), oddEase(w, T.stand - 0.35, T.stand));
    else if (w < T.turn) {
      // (Beside the door, facing it, the strap drawn down hand and body.)
      const low = shut * (1 - oddEase(w, T.shut, T.turn)); at = P.out.at(stop);
      Object.assign(B, restPose()); B.bend = -0.5 * low; B.drop = 0.03 + 0.24 * low; B.headP = 0.2 * (1 - shut) - 0.1 * low;
      this.turnAt(C, at, P.out.dir(stop), P.face, (w - T.stand) / (T.face - T.stand));
      const edge = CURB_H + (P.door.way?.rise ?? 0) + shutterEdge(C.front.h, 1 - shut);
      // (Facing the door, the strap is to the driver's right.)
      this.reach(C, "R", oddV(X + STRAP_SIDE, THREE.MathUtils.clamp(edge - 0.12, 0.62, 1.8), W + 0.06), oddEase(w, T.pull - 0.3, T.pull) * (1 - oddEase(w, T.shut, T.turn)));
    } else if (w < T.go) { Object.assign(B, restPose()); B.drop = 0.03; at = P.toRamp.at(0); this.turnAt(C, at, P.face, P.toRamp.dir(0), (w - T.turn) / (T.go - T.turn)); }
    else if (w < T.ramp) at = this.stroll(C, P.toRamp, oddWalked(w - T.go, P.toRamp.len, T.ramp - T.go, 0.3, 0.3), Math.max(1 - oddEase(w, T.go, T.go + 0.25), oddEase(w, T.ramp - 0.3, T.ramp)));
    else { Object.assign(B, restPose()); B.drop = 0.03; at = P.toRamp.at(P.toRamp.len); this.turnAt(C, at, P.toRamp.dir(P.toRamp.len), front, Math.min(1, (w - T.ramp) / (P.long - P.ends[2] - T.ramp))); }
    D.root.visible = w > 0.15;   // (still behind the wall till then)
    return { at, yaw: this.yawOf(D), indoors: w < 0.6, carried: false };
  }
  private yawOf(D: Character) { const F = this.facing(D); return Math.atan2(-F.z, F.x); }
  // A load in front of the chest, as crew.ts carryLoad holds one between the hands, with a red band round a box, so that it is plainly the same one each time.
  // (What came off the skyline is too tall for a box, and is plainly itself.)
  private carry(C: OddCast, load: CarriedLoad) {
    const [l, h, w] = load.size, D = C.driver, bottom = Math.max(0.15, Math.min(1.1 - h / 2, CARRY_TOP - h)) - C.pose.drop;
    D.root.updateMatrixWorld(true); load.group.position.copy(D.root.localToWorld(oddV(0.22 + l / 2, bottom, 0))); load.group.quaternion.copy(D.root.quaternion); load.group.scale.setScalar(1); load.group.visible = true;
    const key = load.size.join(), boxed = h < 0.7;
    if (boxed && this.band?.size !== key) {
      const b = new Batch(); b.box(0, h / 2, 0, 0.23 * l, h + 0.015, w + 0.015, 0xc8281e); b.box(0, h / 2, 0, l + 0.015, h + 0.015, 0.22 * w, 0xc8281e);
      this.band?.mesh.geometry.dispose(); this.band?.mesh.removeFromParent();
      this.band = { mesh: b.build(this.material)!, size: key }; this.scene.add(this.band.mesh);
    }
    if (boxed) { const m = this.band!.mesh; m.visible = true; m.position.copy(load.group.position); m.quaternion.copy(load.group.quaternion); }
    const up = Math.max(bottom + Math.min(h / 2, 0.3), Math.min(CARRY_HANDS, bottom + h - 0.12));
    for (const [side, s] of ODD_SIDES) C.driver.reach(side, D.root.localToWorld(oddV(0.22 + Math.min(0.15, l / 2), up, s * (w / 2 + GLOVE))), C.pose);
    D.apply(C.pose);
  }
  // The truck's roller shutter over the house's front door and the house's front door on the truck, `w` s after the driver last
  // went in: both open until they are pulled shut together.
  private trade(C: OddCast, P: RoundPlan, w: number) {
    const shut = oddEase(w, P.T.pull, P.T.shut);
    if (shut <= 0) return;
    this.hangShutter(C.truck, { ...P.door, h: C.front.h }, shut); this.hangDoor(C.truck, C.front.panel, shut);
  }
  private hangShutter(truck: Truck, door: RoundPlan["door"] & { h: number }, shut: number) {
    if (!this.shutter) {
      const S = slatsOf(truck); if (!S) return;
      const geo = S.geo.clone(), root = new THREE.Group(), strap = new THREE.Mesh(S.strap.geometry, S.strap.material);
      truck.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry === S.geo) root.add(new THREE.Mesh(geo, m.material)); });
      root.add(strap); this.scene.add(root); this.shutter = { root, geo, strap };
    }
    const S = this.shutter; S.root.visible = shut > 0.001;
    this.stand(S.root, oddV(door.x, CURB_H + (door.way?.rise ?? 0), door.wall - 0.18), oddV(0, 0, 1), ODD_UP);
    // (Its slats come down out of the wall over the door, where they run back as they do under a truck's roof. x is into the wall.)
    const pos = S.geo.attributes.position as THREE.BufferAttribute, P = pos.array as Float32Array, n = SLATS, m = P.length / 18 / n, H = door.h * 1.08, open = H * 0.94, half = door.half + 0.05, f = 1 - shut;
    const pt = (s: number): [number, number] => (s <= H ? [0, s] : [s - H, H]); let o = 0;
    for (let i = 0; i < n; i++) {
      const [xa, ya] = pt((i * H) / n + f * open), [xb, yb] = pt(((i + 1) * H) / n + f * open);
      for (let j = 0; j < m; j++) { const z0 = half * (2 * j / m - 1), z1 = half * (2 * (j + 1) / m - 1); for (const [x, y, z] of [[xa, ya, z0], [xa, ya, z1], [xb, yb, z1], [xa, ya, z0], [xb, yb, z1], [xb, yb, z0]]) { P[o++] = x; P[o++] = y; P[o++] = z; } }
    }
    pos.needsUpdate = true; S.geo.computeVertexNormals(); S.geo.computeBoundingSphere();
    const edge = f * open, hang = Math.min(edge, 1.1); S.strap.visible = hang > 0.02; S.strap.position.set(-0.04, edge, STRAP_SIDE); S.strap.scale.set(1, Math.max(0.001, hang), 1);
  }
  // Two leaves, folded back on the bed's walls until they close.
  private hangDoor(truck: Truck, panel: number, shut: number) {
    const V = slatsOf(truck); if (!V) return;
    const w = V.halfW + 0.04, h = V.track - V.floor + 0.02;
    if (this.leaves?.panel !== panel || this.leaves.root.parent !== truck.root) {
      if (this.leaves) { this.leaves.root.removeFromParent(); this.leaves.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
      const root = new THREE.Group(), hinge = [-1, 1].map((s) => {
        const leaf = new THREE.Group(), b = new Batch(); b.span(0, 0, -0.03, w - 0.005, h, 0.03, panel);
        for (const [y, t] of [[0.18, 0.62], [1.12, h - 1.3]]) for (const o of [-1, 1]) { b.span(0.14, y, o * 0.034 - 0.006, w - 0.14, y + t, o * 0.034 + 0.006, shade(panel, 0.7)); b.span(0.2, y + 0.06, o * 0.046 - 0.008, w - 0.2, y + t - 0.06, o * 0.046 + 0.008, shade(panel, 1.35)); }
        b.span(w - 0.13, 0.92, -0.12, w - 0.03, 1.02, 0.12, 0xd8ab48); if (s > 0) b.span(w * 0.3, 0.93, -0.05, w * 0.7, 1.01, 0.05, 0xd8ab48);
        leaf.add(b.build(this.material)!); leaf.position.set(V.x - 0.03, V.floor, s * w); root.add(leaf); return leaf;
      });
      truck.root.add(root); this.leaves = { root, hinge, panel };
    }
    this.leaves.root.visible = shut > 0.001; V.strap.visible = false;
    // (They are clear of the walls when open. A leaf looks shut well before it is, so they hang back to land with the shutter.)
    this.leaves.hinge.forEach((leaf, i) => { const s = i ? 1 : -1; leaf.rotation.y = s * Math.PI / 2 * shut ** 1.7; leaf.position.z = s * (w - 0.15 * (1 - shut ** 4)); });
  }

  // ---- the door up the wall ------------------------------------------------------------------------------------
  private wall(C: OddCast, P: WallPlan, t: number): OddResult {
    const T = P.T, D = C.driver, up = climb(P), down = descend(P), Y = CURB_H;
    if (this.house) this.house.leaf.rotation.y = -1.6 * wallDoor(P, t);
    const mid = (T.in + T.out) / 2, end = t > T.end, k = end ? (t - T.end) / (P.long - T.end) : t < T.turn ? 1 - t / T.turn : 0;
    let at: OddPt;
    if (t < mid) { const a = P.up(Math.max(t, T.turn)); this.trudge(C, up, a, Math.max(1 - oddEase(t, T.turn, T.turn + 0.35), oddEase(t, T.in - 0.3, T.in)), -1, true); at = up.world(Math.min(a, 0), 0, 0); }
    else { const a = P.down(Math.min(t, T.end)); this.trudge(C, down, a, Math.max(1 - oddEase(t, T.out, T.out + 0.3), oddEase(t, T.end - 0.4, T.end)), 1, false); at = down.world(0, Math.max(a, 0), 0); }
    if (k > 0) {
      // Turning on the spot between facing the hand truck, both hands on it, and drawing it along behind: at the start in the bed, and at the end on the pavement.
      const loaded = !end, A = end ? oddV(0, 0, -1) : oddV(1, 0, 0), B = end ? oddV(0, 0, 1) : up.dir(P.from, 1, 0), turn = end ? k : 1 - k;
      const spot = end ? oddV(P.x, Y, P.wall - WALL_OUT_AT(P)) : up.world(P.from, P.high(P.from), 0), side = end ? oddV(P.x + WALL_LAT, Y, spot.z) : oddV(spot.x, spot.y, spot.z + WALL_LAT / 2), held = end ? turn : 1 - turn;
      at = spot.clone().lerp(side, oddEase(held, 0, 1));
      this.barefoot(C.driver, false); Object.assign(C.pose, restPose()); C.pose.drop = 0.03; this.turnAt(C, at, A, B, turn);
      // The hand truck between how it trails and how the crew hold it ahead of them (crew.ts handTruckTip).
      const o = C.handTruck, tip = Math.min(Math.acos((loaded ? HT_HANDS_LOADED : HT_HANDS) / HT_GRIP[1] - HT_WHEEL / HT_GRIP[1]), Math.asin((HT_LEAD - HT_HAND_AHEAD) / HT_GRIP[1]), loaded && C.load ? Math.asin(Math.min(1, (HT_LEAD - HT_BODY) / (C.load.size[1] + HT_PLATE + 0.03))) : 9);
      const face = end ? oddV(0, 0, 1) : oddV(1, 0, 0), hp = oddV(side.x + face.x * HT_LEAD, side.y + HT_WHEEL, side.z + face.z * HT_LEAD).applyMatrix4(this.M), h = new THREE.Object3D(), c = Math.cos(tip), s = Math.sin(tip);
      this.stand(h, side, oddV(face.x * c, s, face.z * c), oddV(-face.x * s, c, -face.z * s));
      const m = oddEase(held, 0, 1); o.position.lerp(hp, m); o.quaternion.slerp(h.quaternion, m); this.onTruck(C, loaded);
      o.updateMatrixWorld(true);
      const one = end ? "R" : "L", grip = (z: number) => o.localToWorld(oddV(HT_GRIP[0], HT_GRIP[1], z));
      const lets = 1 - oddEase(held, 0.05, 0.4), takes = oddEase(held, 0.55, 0.95);
      if (lets > 0) D.reach(one, grip(0), C.pose, lets); else if (takes > 0) for (const [q, z] of ODD_SIDES) D.reach(q, grip(z * 0.15), C.pose, takes);
      D.apply(C.pose);
    }
    return { at, yaw: k > 0 ? this.yawOf(D) : 0, indoors: t > T.in - 0.2 && t < T.out + 0.2, carried: t < mid };
  }
  // The load on the hand truck's plate.
  private onTruck(C: OddCast, loaded: boolean) {
    const g = C.load?.group; if (!g || !C.load) return;
    g.visible = loaded; if (!loaded) return;
    g.position.copy(C.handTruck.position); g.quaternion.copy(C.handTruck.quaternion); g.scale.setScalar(1); g.translateX(0.04 + C.load.size[0] / 2); g.translateY(HT_PLATE + 0.03);
  }
  // The driver's boots on ankles of their own, for the walk up the wall alone: the crew's are fast to the shin, and on a surface that stands on end a tipped boot shows.
  private barefoot(D: Character, on: boolean) {
    const j = D as unknown as { knL: THREE.Group; knR: THREE.Group };
    if (!this.boots) {
      const shins: THREE.Mesh[] = [], ankle = { L: new THREE.Group(), R: new THREE.Group() };
      for (const [s, kn] of [["L", j.knL], ["R", j.knR]] as const) {
        const shin = new Batch(), boot = new Batch(); shin.box(0, -0.2, 0, 0.13, 0.4, 0.13, DRIVER_LOOK.trousers); boot.box((BOOT_HEEL + BOOT_TOE) / 2, -0.055, 0, BOOT_TOE - BOOT_HEEL, 0.08, 0.14, DRIVER_LOOK.boots);
        const m = shin.build(this.material)!; shins.push(m); kn.add(m, ankle[s]); ankle[s].position.y = -SHIN_LONG; ankle[s].add(boot.build(this.material)!);
      }
      this.boots = { shins, ankle };
    }
    const B = this.boots;
    if (on && !this.bare.length) for (const kn of [j.knL, j.knR]) for (const m of kn.children) if (m.visible && !B.shins.includes(m as THREE.Mesh) && m !== B.ankle.L && m !== B.ankle.R) { m.visible = false; this.bare.push(m); }
    if (!on) { for (const o of this.bare) o.visible = true; this.bare.length = 0; }
    for (const m of B.shins) m.visible = on; B.ankle.L.visible = B.ankle.R.visible = on;
  }
  // The driver `a` m along the way round a corner, the hand truck drawn along on their `side` (-1 the left).
  private trudge(C: OddCast, K: Corner, a: number, still: number, side: 1 | -1, loaded: boolean) {
    const D = C.driver, P = C.pose, B = cornerBody(K, a), deg = Math.PI / 180, ph = Math.sin((a - CLIMB_PRINT) / CLIMB_PACE * Math.PI * 2);
    this.barefoot(D, true);
    Object.assign(P, restPose()); P.bend = cornerCurve(a, K.turn.lean) * deg * (1 - still); P.headP = -0.55 * P.bend; P.elL = P.elR = 0.3; P.shLP = 0.4 * ph * (1 - still); P.shRP = -P.shLP;
    const F: Pt2 = [Math.cos(B.th), Math.sin(B.th)], U: Pt2 = [-F[1], F[0]], dip = 0.02 * ph * ph;
    // The root is under the hips along the body.
    const hp = B.hp - U[0] * dip, hq = B.hq - U[1] * dip; P.drop = HIP_Y - CLIMB_HIP;
    this.stand(D.root, K.world(hp - U[0] * CLIMB_HIP, hq - U[1] * CLIMB_HIP, 0), K.dir(a, F[0], F[1]), K.dir(a, U[0], U[1])); D.root.visible = true;
    for (const [s] of ODD_SIDES) {
      const ft = cornerFoot(K, a, s), R = THIGH_LONG + SHIN_LONG - 0.002; let { p: fp, q: fq, f } = ft;
      if (still > 0) { const h = cornerRest(K, a); fp = oddLerp(fp, h.p, still); fq = oddLerp(fq, h.q, still); f = oddLerp(f, h.f, still); }
      // (Out of the leg's reach, the heel comes up over the toe, or the toe over the heel.)
      if (Math.hypot(fp - hp, fq - hq) > R) {
        const c = Math.cos(f), z = Math.sin(f), ahead = (hp - fp) * c + (hq - fq) * z > 0, x = ahead ? BOOT_TOE : BOOT_HEEL, tp = fp + x * c + BOOT_SOLE * z, tq = fq + x * z - BOOT_SOLE * c;
        for (let k = 0; k < 60 && Math.hypot(fp - hp, fq - hq) > R; k++) { f += (ahead ? -1 : 1) * 0.015; fp = tp - x * Math.cos(f) - BOOT_SOLE * Math.sin(f); fq = tq - x * Math.sin(f) + BOOT_SOLE * Math.cos(f); }
      }
      // (The leg: the ankle in the body's frame, forward and down from the hip.)
      const dp = fp - hp, dq = fq - hq, fw = dp * F[0] + dq * F[1], dn = -(dp * U[0] + dq * U[1]), d = Math.min(Math.hypot(fw, dn), THIGH_LONG + SHIN_LONG - 1e-3);
      const bend = (x: number) => Math.acos(THREE.MathUtils.clamp(x, -1, 1)), kn = -(Math.PI - bend((THIGH_LONG ** 2 + SHIN_LONG ** 2 - d * d) / (2 * THIGH_LONG * SHIN_LONG))), hip = Math.atan2(fw, dn) + bend((THIGH_LONG ** 2 + d * d - SHIN_LONG ** 2) / (2 * THIGH_LONG * d));
      if (s === "L") { P.hipL = hip; P.knL = kn; } else { P.hipR = hip; P.knR = kn; }
      this.boots!.ankle[s].rotation.z = f - B.th - hip - kn;
    }
    D.apply(P);
    // The hand truck on the driver's far side from the camera, the load on it on the far side from the driver.
    const tr = cornerTrail(K, B.gp, B.gq), H = C.handTruck, axle = K.world(tr.p, tr.q, side * WALL_LAT), hand = K.world(B.gp, B.gq, side * WALL_LAT), bar = hand.clone().sub(axle).normalize();
    const flat = K.dir(tr.p < 0 && a < 0 ? tr.p : a, -Math.sin(tr.al), Math.cos(tr.al)); flat.addScaledVector(bar, -flat.dot(bar)).normalize();
    H.visible = true; this.stand(H, axle, flat, bar); H.updateMatrixWorld(true); this.onTruck(C, loaded);
    D.reach(side > 0 ? "R" : "L", H.localToWorld(oddV(HT_GRIP[0], HT_GRIP[1], 0)), P); D.apply(P);
  }

  // ---- what stands in the street -------------------------------------------------------------------------------
  // The stop ahead, the one being made and the last few made: the tower and what it stood on, the shutter on a house, and
  // the front door up a wall.
  street(o: OddStreet) {
    const plan = o.ahead?.find((c) => c.fly?.odd)?.fly!.odd!.plan, p = o.truck.root.position;
    if (plan && !this.left.some((q) => q.key === o.key && q.city === o.city)) {
      const e: OddLeft = { key: o.key, by: plan.by, city: o.city, ...o.at, done: false, foot: [0, 0, 0], far: 1, door: { x: 0, wall: 0, half: 0, h: 0, panel: 0 }, swapped: false, wall: { x: 0, z: 0 } };
      if (plan.by === "far") { e.foot = farFoot(plan).toArray(); e.far = plan.far; } else if (plan.by === "round") e.door = { ...plan.door, ...o.front }; else e.wall = { x: plan.x, z: plan.wall };
      this.left = [...this.left, e].slice(-4);
    }
    // (One that is done is forgotten once the truck is well away from it.)
    this.left = this.left.filter((q) => q.city === o.city && (!q.done || q.swapped || Math.hypot(p.x - q.x, p.z - q.z) < 250));
    for (const e of this.left) {
      const own = !!plan && e.key === o.key;
      if (own && o.now === "over" && !e.done) { e.done = true; e.swapped = e.by === "round"; }
      this.M.compose(oddV(e.x, e.y, e.z), this.Q.setFromAxisAngle(ODD_UP, e.h), ONE_ODD);
      if (plan?.by === "far" && own && e.done && !o.shut) { const load = o.tower(e.key); this.stand(load.group, plan.stowed, oddV(1, 0, 0), ODD_UP); load.group.scale.setScalar(1); load.group.visible = true; this.haze(load, 0, 0); }
      if (e.by === "far") {
        const foot = oddV(...e.foot); this.standPiers(foot, e.far);
        if (!e.done && !(own && o.now === "on")) this.skyline(o.tower(e.key), foot, e.far);
      } else if (e.by === "wall") this.standHouse(e.wall.x, e.wall.z);
      else if (e.done) {
        this.hangShutter(o.truck, e.door, 1);
        // (The truck keeps the house's door until it is well down the road with its back out of the camera's sight, or at its next stop.)
        if (e.swapped) {
          const h = o.truck.heading, c = o.camera.position, behind = (c.x - p.x) * Math.cos(h) - (c.z - p.z) * Math.sin(h) < 0;
          if (!own && (o.stopped || (Math.hypot(p.x - e.x, p.z - e.z) > 60 && !behind))) e.swapped = false; else this.hangDoor(o.truck, e.door.panel, 1);
        }
      }
    }
  }
  // The four stone piers that a tower stood on, and the stub of its pipe.
  private standPiers(foot: OddPt, far: number) {
    if (!this.piers) {
      const b = new Batch();
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.span(x * 0.13 - 0.033, -1, z * 0.13 - 0.043, x * 0.13 + 0.033, 0, z * 0.13 + 0.043, x < 0 ? 0x4e463c : 0x3e3830);
      b.cyl(0, -0.45, 0, 0.0217, 1.05, 0x2e3a40, 8);
      this.piers = b.build(this.material)!; this.scene.add(this.piers);
    }
    // (As tall as the foot is over the ground.)
    this.stand(this.piers, foot, oddV(1, 0, 0), ODD_UP); this.piers.scale.set(far, Math.max(0.3, foot.y), far); this.piers.visible = true;
  }
  // The house's front as it stands on the wall: x along the street, y out from the wall and z up it.
  private standHouse(x: number, wall: number) {
    this.house ??= buildHouse(this.scene, this.material);
    const h = this.house.root; h.visible = true; this.house.leaf.rotation.y = 0;
    h.position.copy(oddV(x, CURB_H, wall)).applyMatrix4(this.M);
    h.quaternion.setFromRotationMatrix(this.basis.makeBasis(oddV(1, 0, 0), oddV(0, 0, -1), oddV(0, 1, 0))).premultiply(this.Q);
  }
}
const ONE_ODD = oddV(1, 1, 1);
const STRIDE_ODD = 1.3, STAND_SHARE = 0.58;   // a cycle of two steps covers this many m, and a foot stands for this share of it
const STRAP_SIDE = 0.3, SLATS = 10;
const WALL_OUT_AT = (P: WallPlan) => P.down(P.T.end);
// How high the shutter's bottom edge is over the doorstep, open by `f`.
const shutterEdge = (h: number, f: number) => f * h * 1.08 * 0.94;
interface Slats { geo: THREE.BufferGeometry; strap: THREE.Mesh; x: number; floor: number; track: number; halfW: number }
const slatsOf = (t: Truck) => (t as unknown as { slats: Slats | null }).slats;
// The print `s` m along a way: a little on or back from an edge, a kerb's or the ramp's, so the whole boot is on one side of it.
function footing(way: OddWay, s: number, lat: number): OddPt {
  const split = (q: number) => Math.abs(way.at(q + BOOT_TOE, lat).y - way.at(q + BOOT_HEEL, lat).y) > 0.1;
  for (let d = 0; d <= 0.26; d += 0.02) for (const q of [s + d, s - d]) if (!split(q)) return way.at(q, lat);
  return way.at(s, lat);
}

// ---- round a corner ------------------------------------------------------------------------------------------
// The two surfaces of a way round a corner (surreal-stops.ts "the door up the wall"): where (p, q) is, `lat` m to
// the right, the direction (dp, dq) at `a`, how far out the surface is at `s`, and how the body goes round.
type Pt2 = [number, number];
interface Corner { world(p: number, q: number, lat: number): OddPt; dir(a: number, dp: number, dq: number): OddPt; high(s: number): number; turn: Turn }
const CLIMB_HIP = 0.85, TURN_A = -0.9, TURN_B = 1.5, SHIN_LONG = 0.4, BOOT_SOLE = 0.095, THIGH_LONG = 0.43, CLIMB_PACE = 1.1, CLIMB_PRINT = 0.3, FOOT_STAND = 0.6, WHEEL_HOP: Pt2 = [1.3, 1.4];
const STEP_EDGE = WALL_DOOR - 0.42;
const wallHigh = (s: number) => (s > STEP_EDGE ? STOP_WALL_STEP : WALL_FLAG);
function climb(P: WallPlan): Corner {
  const at = (p: number, lat: number) => P.way.at(P.way.len + Math.min(p, 0), lat);
  return {
    world: (p, q, lat) => { const r = at(p, lat); r.y = CURB_H + q; if (p > 0) r.z += p; return r; },
    dir: (a, dp, dq) => P.way.dir(P.way.len + Math.min(a, 0)).multiplyScalar(dp).addScaledVector(ODD_UP, dq),
    high: (s) => (s < 0 ? P.high(s) + WALL_FLAG : wallHigh(s)), turn: CLIMB,
  };
}
const descend = (P: WallPlan): Corner => ({
  world: (p, q, lat) => oddV(P.x + lat, CURB_H - p, P.wall - q), dir: (_a, dp, dq) => oddV(0, -dp, -dq), high: (s) => (s < 0 ? wallHigh(-s) : WALL_FLAG), turn: DESCEND,
});
// How far out the hand truck's axle is over a wheel's touch at `s`: the wheel rides up and down each edge over its own radius.
function cornerAxle(K: Corner, s: number): number {
  let y = -Infinity;
  for (let k = -4; k <= 4; k++) { const d = k * HT_WHEEL / 4, at = s < 0 ? Math.min(s + d, -0.001) : Math.max(s + d, 0.001); y = Math.max(y, K.high(at) + Math.sqrt(Math.max(0, HT_WHEEL ** 2 - d * d))); }
  return y;
}
// A value through points [a, value], a smooth curve from each to the next (monotone cubic, so it never overshoots).
function cornerCurve(a: number, ks: Pt2[]): number {
  const n = ks.length - 1; if (a <= ks[0][0]) return ks[0][1]; if (a >= ks[n][0]) return ks[n][1];
  let i = 0; while (a >= ks[i + 1][0]) i++;
  const s = (j: number) => (ks[j + 1][1] - ks[j][1]) / (ks[j + 1][0] - ks[j][0]);
  const m = (j: number) => { const l = s(Math.max(0, j - 1)), r = s(Math.min(n - 1, j)); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  const h = ks[i + 1][0] - ks[i][0], u = (a - ks[i][0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ks[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * ks[i + 1][1] + (u3 - u2) * h * m(i + 1);
}
// Round the corner, by `a`: the hips, the body's turn, the torso's lean from there, and the hand that draws the hand truck,
// each as (p, q) or in degrees. The hips stay nearly where they are while the feet step on to the new surface.
// Going up, the torso stays upright until both feet are on the wall, leaning into the climb.
interface Turn { up: boolean; hp: Pt2[]; hq: Pt2[]; th: Pt2[]; lean: Pt2[]; gp: Pt2[]; gq: Pt2[] }
const CLIMB: Turn = {
  up: true,
  hp: [[-0.9, -0.9], [-0.5, -0.56], [0, -0.43], [0.3, -0.5], [0.55, -0.62], [0.85, -0.76], [1.1, -0.83], [1.4, -0.85]],
  hq: [[-0.9, 0.85], [-0.4, 0.85], [0, 0.83], [0.3, 0.84], [0.55, 0.88], [0.85, 0.99], [1.1, 1.14], [1.5, 1.5]],
  th: [[-0.5, 0], [0, 8], [0.3, 36], [0.55, 62], [0.85, 84], [1.1, 90]],
  lean: [[-0.9, -3], [0, -22], [0.3, -48], [0.55, -60], [0.85, -54], [1.1, -37], [1.4, -19], [1.8, -9]],
  gp: [[-0.9, -1.24], [-0.4, -0.8], [0, -0.66], [0.3, -0.58], [0.55, -0.5], [0.7, -0.52], [0.85, -0.62], [1.1, -0.76], [1.6, -0.84]],
  gq: [[-0.9, 0.84], [-0.4, 0.88], [0, 1.0], [0.3, 1.18], [0.55, 1.31], [0.7, 1.4], [1.1, 1.46], [1.5, 1.52], [1.9, 1.67], [2.3, 1.96]],
};
// (Coming down, the body is upright by the time the first foot takes its weight on the pavement.)
const DESCEND: Turn = {
  up: false,
  hp: [[-0.9, -0.9], [-0.5, -0.72], [0, -0.66], [0.3, -0.72], [0.55, -0.79], [0.85, -0.84], [1.1, -0.85]],
  hq: [[-0.9, 0.85], [-0.4, 0.8], [0, 0.7], [0.3, 0.66], [0.55, 0.74], [0.85, 0.92], [1.1, 1.1], [1.5, 1.5]],
  th: [[-0.9, 0], [-0.5, 8], [0, 42], [0.3, 65], [0.55, 80], [0.85, 88], [1.1, 90]],
  lean: [[-0.9, -4], [0, -8], [0.55, -10], [1.1, -6], [1.8, -3]],
  gp: [[-0.9, -1.24], [-0.4, -1.1], [0, -0.98], [0.3, -0.9], [0.55, -0.86], [0.85, -0.84], [1.6, -0.84]],
  gq: [[-0.9, 0.84], [-0.4, 0.86], [0, 0.95], [0.3, 1.1], [0.55, 1.22], [0.85, 1.32], [1.1, 1.42], [1.5, 1.5], [1.9, 1.66], [2.3, 1.96]],
};
function cornerBody(K: Corner, a: number) {
  // (Over the step up at the door the hips rise after the feet and come down before them, so the lower leg reaches. Down the ramp and over the kerb the height is evened out.)
  let lift = 0; const first = a < 0, over = first && K.turn.up;
  for (let k = 0; k < 7; k++) lift += K.high(over ? Math.min(-0.001, a + 0.1 * (k - 3)) : a + (K.turn.up ? -0.1 : 0.1) * k) / 7;
  const Q = K.turn, hp = a < TURN_A ? a : cornerCurve(a, Q.hp) - (first ? 0 : lift), hq = a > TURN_B ? a : cornerCurve(a, Q.hq) + (first ? lift : 0);
  const gp = a < TURN_A ? a - 0.34 : cornerCurve(a, Q.gp) - (first ? 0 : lift), gq = a > 2.3 ? a - 0.34 : cornerCurve(a, Q.gq) + (first ? lift : 0);
  return { hp, hq, th: THREE.MathUtils.degToRad(cornerCurve(a, Q.th)), gp, gq };
}
// The hand truck behind the hand at (gp, gq): its axle, and its bar's angle from the first surface. It rolls on the
// one surface, hops the corner as the hand rises from WHEEL_HOP[0] to WHEEL_HOP[1], and rolls on the other.
function cornerTrail(K: Corner, gp: number, gq: number): { p: number; q: number; al: number } {
  const on = (first: boolean) => {
    // (The axle is as far behind the hand as the bar is long.)
    const hand = first ? gp : gq, out = (s: number) => (first ? gq : -gp) - cornerAxle(K, s); let lo = hand - HT_GRIP[1], hi = hand;
    for (let i = 0; i < 18; i++) { const s = (lo + hi) / 2; if (Math.hypot(hand - s, out(s)) > HT_GRIP[1]) lo = s; else hi = s; }
    return first ? Math.atan2(gq - cornerAxle(K, lo), gp - lo) : Math.atan2(gq - lo, gp + cornerAxle(K, lo));
  };
  const k = oddEase(gq, WHEEL_HOP[0], WHEEL_HOP[1]), al = k <= 0 || (K.turn.up && gp < -1) ? on(true) : k >= 1 ? on(false) : oddLerp(on(true), on(false), k);
  return { p: gp - Math.cos(al) * HT_GRIP[1], q: gq - Math.sin(al) * HT_GRIP[1], al };
}
interface CornerStep { p: number; q: number; f: number; wall: boolean }
// A boot flat on the surface at `s`: on the ground it lies along the ramp's slope, and it keeps clear of an edge.
function cornerPrint(K: Corner, s0: number): CornerStep {
  const lies = (s: number) => { const d = K.high(Math.min(s + BOOT_TOE, s < 0 ? -0.001 : 99)) - K.high(s + BOOT_HEEL); return Math.abs(d) < 0.1; }; let s = s0;
  if (s0 < -0.4) for (let d = 0; d <= 0.26; d += 0.02) { if (lies(s0 + d)) { s = s0 + d; break; } if (lies(s0 - d)) { s = s0 - d; break; } }
  const f = s < -0.4 ? Math.atan2(K.high(s + BOOT_TOE) - K.high(s + BOOT_HEEL), BOOT_TOE - BOOT_HEEL) : 0;
  if (s < 0) { const y = K.high(s + BOOT_HEEL) + (K.high(s + BOOT_TOE) - K.high(s + BOOT_HEEL)) * -BOOT_HEEL / (BOOT_TOE - BOOT_HEEL); return { p: s - Math.sin(f) * BOOT_SOLE, q: y + Math.cos(f) * BOOT_SOLE, f, wall: false }; }
  return { p: -K.high(s) - BOOT_SOLE, q: s, f: Math.PI / 2, wall: true };
}
const cornerRest = cornerPrint;
// A foot at `a`: its ankle and its boot's turn. Every print has the whole boot on one surface: CLIMB_PRINT m past the
// corner, and every half pace either way from there.
function cornerFoot(K: Corner, a: number, side: Side): CornerStep {
  const o = CLIMB_PRINT / CLIMB_PACE + (side === "L" ? 0 : 0.5), n = a / CLIMB_PACE - o, k = Math.round(n), u = n - k, h = FOOT_STAND / 2, at = (j: number) => cornerPrint(K, (j + o) * CLIMB_PACE);
  if (Math.abs(u) <= h) return at(k);
  const v = u > 0 ? (u - h) / (1 - 2 * h) : (u + 1 - h) / (1 - 2 * h), j = u > 0 ? k : k - 1, A = at(j), B = at(j + 1), e = v * v * (3 - 2 * v), s = Math.sin(Math.PI * v), turn = A.wall !== B.wall, m = (A.f + B.f) / 2, up = turn ? 0.2 : 0.1;
  const f = oddLerp(A.f, B.f, turn ? oddEase(v, 0.1, 0.8) : e) - 0.35 * Math.sin(2 * Math.PI * v) * (1 - v) * (turn ? 0 : 1);
  let p = oddLerp(A.p, B.p, e) - Math.sin(m) * up * s, q = oddLerp(A.q, B.q, e) + Math.cos(m) * up * s;
  // (In the air it is held clear of both surfaces by its lowest corner.)
  let lp = 0, lq = 0; const c = Math.cos(f), z = Math.sin(f), on = Math.min(1, 6 * s) * 0.012;
  for (const x of [BOOT_HEEL, BOOT_TOE]) {
    const cp = p + x * c + BOOT_SOLE * z, cq = q + x * z - BOOT_SOLE * c;
    lq = Math.max(lq, (cp < 0 ? K.high(Math.min(cp, -0.01)) : WALL_FLAG) + on - cq); lp = Math.max(lp, cp + (cq > 0 ? K.high(Math.max(cq, 0.01)) : WALL_FLAG) + on);
  }
  if (B.wall || turn) p -= lp; if (!A.wall || turn) q += lq;
  return { p, q, f, wall: B.wall };
}

// ---- the front door on the third floor ------------------------------------------------------------------------
// A little house front that stands out from the wall, with a path of flags up to it. x is along the street, y out from the wall, z up it.
function buildHouse(scene: THREE.Object3D, material: THREE.Material): { root: THREE.Group; leaf: THREE.Group } {
  const root = new THREE.Group(), h = new Batch(), lit = new Batch(), D0 = WALL_DOOR, HW = 0.68, DH = 2.15, BW = 1.35, DEEP = 3.0, TOP = 2.75, F = STOP_WALL_STEP, GLASS = 0x2c3742, CREAM = 0xf0ece0, STONE = 0xcfc6b2;
  // (The path of flags up to it, a joint at each, and the pavement's own flags leading to its foot. Each flag is let into the wall.)
  for (let i = 0; i < 5; i++) h.span(-0.68, -0.05, 0.02 + i * 0.77, 0.68, WALL_FLAG, 0.75 + i * 0.77, i % 2 ? 0xb3afa2 : 0xc4c0b2);
  for (let i = 0; i < 3; i++) h.span(-0.68, 0.02 + i * 0.82, -0.02, 0.68, 0.8 + i * 0.82, WALL_FLAG, i % 2 ? 0xb3afa2 : 0xc4c0b2);
  h.span(-0.95, 0, D0 - 0.42, 0.95, F, D0, 0xd8d3c4);                                                    // its step
  for (const s of [-1, 1]) h.span(s < 0 ? -BW : HW, 0, D0, s < 0 ? -HW : BW, TOP, D0 + DEEP, STONE);     // its front, either side of the door
  h.span(-HW, F + DH, D0, HW, TOP, D0 + DEEP, STONE); h.span(-HW, 0, D0, HW, F, D0 + DEEP, 0x6b5138);
  // (The hall, lit from inside: its papered walls, its ceiling and its end wall with a picture on it.)
  for (const s of [-1, 1]) lit.span(s < 0 ? -HW : HW - 0.012, F, D0 + 0.12, s < 0 ? -HW + 0.012 : HW, F + DH, D0 + DEEP - 0.1, 0xd9a45c);
  lit.span(-HW, F + DH - 0.012, D0 + 0.12, HW, F + DH, D0 + DEEP - 0.1, 0xf6dfa6);
  lit.span(-HW, F, D0 + DEEP - 0.1, HW, F + DH, D0 + DEEP, 0xf0c67c); lit.span(-HW, F, D0 + DEEP - 0.12, HW, F + 0.2, D0 + DEEP - 0.1, 0x8a6236);
  lit.span(-0.2, F + 1.25, D0 + DEEP - 0.13, 0.2, F + 1.75, D0 + DEEP - 0.1, 0x6a4526); lit.span(-0.15, F + 1.3, D0 + DEEP - 0.14, 0.15, F + 1.7, D0 + DEEP - 0.12, 0x9fb0a0);
  for (const s of [-1, 1]) h.span(s < 0 ? -HW - 0.14 : HW, F, D0 - 0.06, s < 0 ? -HW : HW + 0.14, F + DH, D0, CREAM);
  h.span(-HW - 0.24, F + DH, D0 - 0.12, HW + 0.24, F + DH + 0.16, D0, CREAM);
  h.prism(0, TOP + 0.34, D0 + DEEP / 2 - 0.05, 2 * BW + 0.4, 0.68, DEEP + 0.3, 0x4c5058);   // its slate roof
  // (The lamp by the door on its bracket, and a clipped bay in a tub on the far side.)
  h.span(1.01, 1.72, D0 - 0.24, 1.05, 1.76, D0, 0x22252a); lit.span(0.94, 1.4, D0 - 0.33, 1.12, 1.7, D0 - 0.15, 0xffe9a8); h.span(0.91, 1.7, D0 - 0.36, 1.15, 1.75, D0 - 0.12, 0x22252a); h.span(0.93, 1.36, D0 - 0.34, 1.13, 1.4, D0 - 0.14, 0x22252a);
  h.span(1.0, 0, D0 - 0.4, 1.34, 0.34, D0 - 0.06, 0x7a5a44); h.cyl(1.17, 0.5, D0 - 0.23, 0.03, 0.4, 0x5a4636, 5); h.ico(1.17, 0.85, D0 - 0.23, 0.27, 0x3f5e3c);
  // (A window in each side, and a chimney.)
  for (const s of [-1, 1]) {
    const side = (w: number, y0: number, z0: number, y1: number, z1: number, c: number) => h.span(Math.min(s * BW, s * (BW + w)), y0, D0 + z0, Math.max(s * BW, s * (BW + w)), y1, D0 + z1, c);
    side(0.05, 0.95, 0.9, 2.1, 1.8, CREAM); side(0.06, 1.05, 1.0, 2.0, 1.7, GLASS); side(0.08, 1.05, 1.33, 2.0, 1.37, 0xe6e2d6); side(0.08, 1.5, 1.0, 1.54, 1.7, 0xe6e2d6);
  }
  h.span(0.5, TOP, D0 + 1.9, 0.85, TOP + 1.0, D0 + 2.25, 0x8a5a48);
  root.add(h.build(material)!, lit.build(new THREE.MeshBasicMaterial({ vertexColors: true }))!);
  const leaf = new THREE.Group(), b = new Batch();
  b.span(0, 0, -0.03, 2 * HW, DH, 0.03, 0x2f4a3c); for (const y of [0.25, 1.2]) b.span(0.18, y, -0.045, 2 * HW - 0.18, y + 0.72, 0.045, 0x3b5a4a); b.span(2 * HW - 0.17, 0.98, -0.09, 2 * HW - 0.09, 1.06, 0.09, 0xd0a84a);
  leaf.add(b.build(material)!); leaf.position.set(-HW, F, D0 + 0.06); root.add(leaf);
  scene.add(root);
  return { root, leaf };
}
