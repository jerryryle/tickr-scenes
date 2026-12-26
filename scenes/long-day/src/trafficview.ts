// Town traffic as drawn (traffic.ts steps it). Each kind of vehicle (vehiclekinds.ts) is one
// InstancedMesh, tinted per vehicle with instanceColor; a city's rigs are posed part by part; and a
// Ryder truck is a baked copy of the real model. Main makes one and draws the traffic with it each
// frame, `alpha` of the way from its last step to this one.
import * as THREE from "three@0.187.0";
import { whimsyRigs } from "./whimsyvehicles.ts";
import { skRigs } from "./city-sketch/sketch-vehicles.ts";
import { vicRigs } from "./city-victorian/victorian-vehicles.ts";
import { fairRigs } from "./city-fair/fair-vehicles.ts";
import { pcarRigs } from "./city-popup/popup-vehicles.ts";
import type { WhimsyRig } from "./whimsyvehicles.ts";
import { Batch, keepWarm, markInstances, packGeometry } from "./geom.ts";
import { busBody, cableCarBody, carModel, iceCreamTruck } from "./cars.ts";
import { VEHICLE_KINDS } from "./vehiclekinds.ts";
import type { VehicleKindSpec } from "./vehiclekinds.ts";
import type { TruckModel } from "./truckspec.ts";
import type { ParkedLook } from "./styles.ts";
import type { Pose } from "./route.ts";
import type { LiftDraw, Traffic } from "./traffic.ts";
import { FLAT } from "./ground.ts";
import type { Ground } from "./ground.ts";

const LIFT_CAP = 3;   // instances kept over each kind's cap for those the clowns carry (lifted)

// The models of the kinds that are one mesh each (the rest are rigs, or Ryder trucks).
const KIND_MODELS: Record<string, (b: Batch) => void> = {
  sedan: (b) => carModel(b, "sedan"), hatch: (b) => carModel(b, "hatch"), wagon: (b) => carModel(b, "wagon"),
  suv: (b) => carModel(b, "suv"), pickup: (b) => carModel(b, "pickup"),
  taxi: (b) => { carModel(b, "sedan", 0xf2c200); b.box(-0.35, 1.53, 0, 0.6, 0.2, 0.28, 0xffffff); b.box(-0.35, 1.53, 0, 0.62, 0.08, 0.3, 0x222222); },
  van: (b) => carModel(b, "van"), bus: busBody,
  police: (b) => { carModel(b, "sedan", 0xf4f4f0); for (const z of [-1, 1]) b.box(-0.05, 0.68, z * 0.906, 1.9, 0.3, 0.01, 0x15181c); b.box(-0.35, 1.49, 0, 0.3, 0.1, 1.2, 0x222222); },
  icecream: (b) => iceCreamTruck(b), cablecar: cableCarBody,
};

// A kind as drawn: its mesh, or its rig with the rig's parts' meshes (made the first time one is
// wanted: rigMeshesOf).
interface ViewKind {
  spec: VehicleKindSpec; mesh: THREE.InstancedMesh | null;
  rig?: WhimsyRig; rigMeshes?: { mesh: THREE.InstancedMesh; part: number; tint: boolean }[];
}

export class TrafficView {
  private kinds: ViewKind[] = [];
  private byKind = new Map<string, ViewKind>();
  private view = new THREE.Frustum(); private ball = new THREE.Sphere();
  private beacons: THREE.InstancedMesh;     // the police car's light bar
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  private v3 = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1); private col = new THREE.Color();
  private groups = new Map<number, THREE.Object3D>();   // Ryder trucks' models, by car id
  private spare = new Map<string, THREE.Object3D[]>();   // these are models of Ryder trucks that left, kept for reuse (each is new GPU geometry)
  time = 0;   // render time (the police lights)
  // How the city's Ryder trucks in traffic are drawn (styles.ts parkedLook): a carriage's team walks (draw).
  ryder: ParkedLook = { toon: 0, carriage: 0, atomic: 0, popup: false };
  private get ryderLook() { const L = this.ryder; return `${L.toon}/${L.carriage}/${L.atomic}/${L.popup}`; }
  private drawn: number[] = [];   // per vehicle as last drawn: x, z, heading, half length
  private liftList: LiftDraw[] = [];
  private liftE = new THREE.Euler();
  // The city's ground (ground.ts) as the last draw had it: a hill town's vehicles ride it.
  private ground: Ground = FLAT;
  private lift = { y: 0, pitch: 0, roll: 0 };
  // A vehicle at (x, z) on heading h in a hill town: the height of its origin and its pitch, from
  // the ground under two points `back` and `front` metres along it (its wheels, or for a Ryder truck
  // its rear axle, its origin, and a point ahead), with its origin `at` metres along from (x, z).
  // Its roll is the ground's slope across it, a metre either side of its middle: a car turned
  // across a climbing street leans with it (Euler order YXZ, as the truck's trailer).
  private rideAt(x: number, z: number, h: number, back: number, front: number, at: number) {
    const gr = this.ground, fx = Math.cos(h), fz = -Math.sin(h), mx = x + fx * (back + front) / 2, mz = z + fz * (back + front) / 2;
    const yb = gr.at(x + fx * back, z + fz * back), yf = gr.at(x + fx * front, z + fz * front), t = (yf - yb) / (front - back);
    this.lift.y = yb + t * (at - back); this.lift.pitch = Math.atan(t);
    this.lift.roll = Math.atan((gr.at(mx + fz, mz - fx) - gr.at(mx - fz, mz + fx)) / 2);
    return this.lift;
  }

  constructor(private scene: THREE.Scene, private material: THREE.Material, private makeRyder: ((model: TruckModel, look: ParkedLook) => THREE.Object3D | null) | null) {
    // The cities' rigs (whimsyvehicles.ts and each city's vehicles) have their parts' meshes made the
    // first time one is wanted (rigMeshesOf: the start has a budget, and most journeys meet these late).
    const rigs = new Map<string, WhimsyRig>();
    for (const r of [...whimsyRigs(), ...vicRigs(), ...skRigs(), ...pcarRigs(), ...fairRigs()]) rigs.set(r.id, r);
    for (const spec of VEHICLE_KINDS) {
      const build = KIND_MODELS[spec.id];
      let mesh: THREE.InstancedMesh | null = null;
      if (build) {
        const b = new Batch(); build(b);
        mesh = new THREE.InstancedMesh(packGeometry(b.build(material)!.geometry), material, spec.cap + LIFT_CAP);
        mesh.count = 0; mesh.frustumCulled = false;
        for (let i = 0; i < spec.cap + LIFT_CAP; i++) mesh.setColorAt(i, this.col.set(0xffffff));
        scene.add(mesh);
      }
      const k: ViewKind = { spec, mesh, rig: rigs.get(spec.id) };
      this.kinds.push(k); this.byKind.set(spec.id, k);
    }
    const bb = new Batch(); bb.box(0, 0, 0, 0.28, 0.14, 0.5, 0xffffff);
    const bm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.beacons = new THREE.InstancedMesh(bb.build(bm)!.geometry, bm, 4);
    this.beacons.count = 0; this.beacons.frustumCulled = false;
    for (let i = 0; i < 4; i++) this.beacons.setColorAt(i, this.col.set(0xffffff));
    scene.add(this.beacons);
    keepWarm(scene, this.beacons.geometry, bm, true);
  }

  private release(g: THREE.Object3D) {
    g.removeFromParent();
    const m = `${g.userData.model}/${g.userData.look}`;
    let list = this.spare.get(m);
    if (!list) this.spare.set(m, (list = []));
    list.push(g);
  }

  // Headlight patches on the road ahead of the vehicles nearest `at` (atmosphere.ts HEAD_LIGHTS),
  // into out[from..]; the rest are switched off.
  headlights(out: THREE.Vector4[], from: number, at: { x: number; z: number }, ys: number[]) {
    const d = this.drawn, order: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (Math.hypot(d[i] - at.x, d[i + 1] - at.z) < 120) order.push(i);
    order.sort((a, b) => Math.hypot(d[a] - at.x, d[a + 1] - at.z) - Math.hypot(d[b] - at.x, d[b + 1] - at.z));
    for (let k = from; k < out.length; k++) {
      const i = order[k - from];
      if (i === undefined) { out[k].w = 0; continue; }
      const h = d[i + 2], ahead = d[i + 3] + 5;
      out[k].set(d[i] + Math.cos(h) * ahead, d[i + 1] - Math.sin(h) * ahead, h, 0.7);
      ys[k] = this.ground.flat ? 0 : this.ground.at(out[k].x, out[k].y);   // (town traffic keeps to the streets: the patch's ground)
    }
  }

  // Where vehicle `id` of `traffic` is drawn: between its last two steps as draw last placed it, for
  // test renders (tools/run/views.ts, view=traffic). A camera that follows it moves with it smoothly;
  // its simulated place steps ten times a second.
  vehiclePose(traffic: Traffic, id: number): { x: number; y: number; z: number; h: number; len: number } | null {
    const c = traffic.cars.find((o) => o.id === id), a = this.drawnAlpha;
    if (!c) return null;
    const x = c.px + (c.x - c.px) * a, z = c.pz + (c.z - c.pz) * a;
    return { x, y: this.ground.flat ? 0 : this.ground.at(x, z), z, h: c.pyaw + Math.atan2(Math.sin(c.yaw - c.pyaw), Math.cos(c.yaw - c.pyaw)) * a, len: c.kind.len };
  }
  private drawnAlpha = 1;

  // This makes a contraption's parts as instanced meshes the first time (its first part's pure white is kept
  // apart and tinted per vehicle).
  // A rig's parts are posed (whimsyvehicles.ts) and placed by `base`.
  private rigMeshesOf(k: ViewKind) {
    if (k.rigMeshes) return k.rigMeshes;
    const meshes: { mesh: THREE.InstancedMesh; part: number; tint: boolean }[] = [];
    k.rig!.parts.forEach((build, part) => {
      const b = new Batch(); build(b);
      const g = b.build(this.material)!.geometry;
      (part === 0 ? splitWhite(g) : [g, null]).forEach((geo, i) => {
        if (!geo) return;
        const mesh = new THREE.InstancedMesh(packGeometry(geo), this.material, k.spec.cap + LIFT_CAP);
        mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false;
        for (let j = 0; j < k.spec.cap + LIFT_CAP; j++) mesh.setColorAt(j, this.col.set(0xffffff));
        this.scene.add(mesh); meshes.push({ mesh, part, tint: i === 1 });
      });
    });
    return (k.rigMeshes = meshes);
  }
  private rigPose: THREE.Matrix4[] = Array.from({ length: 24 }, () => new THREE.Matrix4());   // (a rig's most parts: a horse-drawn one's, victorian-vehicles.ts)
  private rigM = new THREE.Matrix4();
  private bendPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  private drawRig(k: ViewKind, base: THREE.Matrix4, s: { odo: number; v: number; t: number; seed: number; k?: number }, color: number) {
    k.rig!.pose(s, this.rigPose);
    for (const r of this.rigMeshesOf(k)) {
      if (r.mesh.count >= r.mesh.instanceMatrix.count) continue;
      const i = r.mesh.count++;
      r.mesh.setMatrixAt(i, this.rigM.multiplyMatrices(base, this.rigPose[r.part]));
      r.mesh.setColorAt(i, this.col.set(r.tint ? color : 0xffffff));
    }
  }

  // Write instance matrices and colours, `alpha` of the way from the last step's poses to these.
  // `clowns` fills in the vehicles they carry (clowns.ts lifted).
  // In a hill town (`ground`, the city's) each rides the ground under its wheels, pitched to it.
  draw(traffic: Traffic, alpha: number, clowns: { lifted(alpha: number, out: LiftDraw[]): void } | null, ground: Ground = FLAT, camera: THREE.Camera | null = null) {
    this.ground = ground;
    if (camera) { camera.updateMatrixWorld(); this.view.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    for (const k of this.kinds) { if (k.mesh) k.mesh.count = 0; if (k.rigMeshes) for (const r of k.rigMeshes) r.mesh.count = 0; }
    let beacon = 0;
    const live = new Set<number>();
    this.drawn.length = 0; this.drawnAlpha = alpha;
    for (const c of traffic.cars) {
      const vk = this.byKind.get(c.kind.id)!;
      const x = c.px + (c.x - c.px) * alpha, z = c.pz + (c.z - c.pz) * alpha;
      // It is drawn at its body's heading (traffic.ts steer), which turns as its wheels roll. The
      // lane's heading is kept for driving.
      const h = c.pyaw + Math.atan2(Math.sin(c.yaw - c.pyaw), Math.cos(c.yaw - c.pyaw)) * alpha;
      if (!c.cable) this.drawn.push(x, z, h, c.kind.len / 2);
      // (A hill town's: on the ground under its wheels, a third of its length either side of its
      // middle, or a Ryder truck's under its rear axle, its origin, and 6 m on.)
      const hl = c.kind.len / 2, ride = ground.flat ? null : c.model ? this.rideAt(x, z, h, -3, 3, -3) : this.rideAt(x, z, h, -0.62 * hl, 0.62 * hl, 0);
      const y = ride ? ride.y : 0;
      this.q.setFromEuler(this.e.set(ride ? ride.roll : 0, h, ride ? ride.pitch : 0, "YXZ"));
      if (c.model) {
        let g = this.groups.get(c.id);
        if (g && g.userData.model !== c.model) { this.release(g); this.groups.delete(c.id); g = undefined; }   // ids restart in each city
        if (g && g.userData.look !== this.ryderLook) { this.release(g); this.groups.delete(c.id); g = undefined; }
        if (!g) { g = this.spare.get(`${c.model}/${this.ryderLook}`)?.pop() ?? this.makeRyder?.(c.model, this.ryder) ?? undefined; if (!g) continue; g.userData.model = c.model; g.userData.look = this.ryderLook; this.scene.add(g); this.groups.set(c.id, g); }
        live.add(c.id);
        g.position.set(x, y, z); g.rotation.set(ride ? ride.roll : 0, h, ride ? ride.pitch : 0, "YXZ"); g.position.addScaledVector(this.v3.set(Math.cos(h), 0, -Math.sin(h)), -3.0);   // the model's origin is its rear axle
        g.userData.team?.((c.podo ?? 0) + ((c.odo ?? 0) - (c.podo ?? 0)) * alpha, c.v, this.time, c.id * 0.37);   // (a carriage's horses: fleet.ts vehicle)
        continue;
      }
      if (vk.rig) {
        const odo = (c.podo ?? 0) + ((c.odo ?? 0) - (c.podo ?? 0)) * alpha;
        const k = c.kind.bends ? c.path.peek(c.s, this.bendPose).k : 0;   // (a bus's bend: popup-vehicles.ts)
        this.drawRig(vk, this.m4.compose(this.v3.set(x, y, z), this.q, this.one), { odo, v: c.v, t: this.time, seed: c.id * 0.37, k }, c.color);
        continue;
      }
      // (One out of the camera's view is left out: the board would work through its triangles all the same.)
      if (camera && !this.view.intersectsSphere(this.ball.set(this.v3.set(x, y + 1.5, z), hl + 2.5))) continue;
      const mesh = vk.mesh!;
      const i = mesh.count++;
      mesh.setMatrixAt(i, this.m4.compose(this.v3.set(x, y, z), this.q, this.one));
      mesh.setColorAt(i, this.col.set(c.color));
      if (c.kind.id === "police" && beacon < 4) {
        for (const side of [-0.32, 0.32]) {
          const on = Math.floor(this.time * 6 + (side > 0 ? 1 : 0)) % 2 === 0;
          const off = this.v3.set(-0.35, 1.6, side).applyQuaternion(this.q);
          off.x += x; off.y += y; off.z += z;
          this.beacons.setMatrixAt(beacon, this.m4.compose(off, this.q, this.one));
          this.beacons.setColorAt(beacon++, this.col.set(on ? (side < 0 ? 0xff2020 : 0x2a6bff) : 0x202024));
        }
      }
    }
    // (Those the clowns carry, up over their heads, rocking as they run: a Ryder truck by its own
    // model, kept under its id turned negative.)
    clowns?.lifted(alpha, this.liftList);
    for (const L of this.liftList) {
      this.q.setFromEuler(this.liftE.set(L.roll, L.h, L.pitch, "YXZ"));
      if (L.car.model) {
        const key = -1 - L.car.id;
        let g = this.groups.get(key);
        if (g && g.userData.model !== L.car.model) { this.release(g); this.groups.delete(key); g = undefined; }
        if (g && g.userData.look !== this.ryderLook) { this.release(g); this.groups.delete(key); g = undefined; }
        if (!g) { g = this.spare.get(`${L.car.model}/${this.ryderLook}`)?.pop() ?? this.makeRyder?.(L.car.model, this.ryder) ?? undefined; if (!g) continue; g.userData.model = L.car.model; g.userData.look = this.ryderLook; this.scene.add(g); this.groups.set(key, g); }
        g.userData.team?.(0, 0, this.time, L.car.id * 0.37);
        live.add(key);
        g.position.set(L.x, L.y - 3.0 * Math.tan(L.pitch), L.z); g.quaternion.copy(this.q); g.position.addScaledVector(this.v3.set(Math.cos(L.h), 0, -Math.sin(L.h)), -3.0);   // (its middle at L.y: the model's origin is its rear axle)
        continue;
      }
      const k = this.byKind.get(L.car.kind), mesh = k?.mesh;
      if (k?.rig) { this.drawRig(k, this.m4.compose(this.v3.set(L.x, L.y, L.z), this.q, this.one), { odo: 0, v: 0, t: this.time, seed: L.car.id * 0.37 }, L.car.color); continue; }
      if (!mesh || mesh.count >= mesh.instanceMatrix.count) continue;
      const i = mesh.count++;
      mesh.setMatrixAt(i, this.m4.compose(this.v3.set(L.x, L.y, L.z), this.q, this.one));
      mesh.setColorAt(i, this.col.set(L.car.color));
    }
    for (const [id, g] of this.groups) if (!live.has(id)) {
      this.release(g); this.groups.delete(id);
    }
    for (const k of this.kinds) if (k.mesh) markInstances(k.mesh);
    for (const k of this.kinds) if (k.rigMeshes) for (const { mesh } of k.rigMeshes) {
      mesh.visible = mesh.count > 0; markInstances(mesh);
    }
    this.beacons.count = beacon; markInstances(this.beacons);
  }
}

// This splits a geometry's triangles in two: those not all pure white, and those that are (or null when
// none are). It keeps a whimsy contraption's tinted body apart from the rest.
function splitWhite(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry | null] {
  const C = g.getAttribute("color"), names = Object.keys(g.attributes), out: [number[][], number[][]] = [names.map(() => []), names.map(() => [])];
  const white = (i: number) => C.getX(i) > 0.999 && C.getY(i) > 0.999 && C.getZ(i) > 0.999;
  for (let i = 0; i + 2 < C.count; i += 3) {
    const o = out[white(i) && white(i + 1) && white(i + 2) ? 1 : 0];
    names.forEach((n, j) => { const a = g.getAttribute(n); for (let v = i; v < i + 3; v++) for (let k = 0; k < a.itemSize; k++) o[j].push(a.getComponent(v, k)); });
  }
  const make = (o: number[][]) => { const r = new THREE.BufferGeometry(); names.forEach((n, j) => r.setAttribute(n, new THREE.BufferAttribute(new Float32Array(o[j]), g.getAttribute(n).itemSize))); r.computeBoundingSphere(); return r; };
  return [make(out[0]), out[1][0].length ? make(out[1]) : null];
}

