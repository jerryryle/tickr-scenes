// Town traffic as drawn (traffic.ts steps it). Each kind of vehicle (vehiclekinds.ts) is one
// InstancedMesh, tinted per vehicle with instanceColor; a city's rigs are too, their parts posed in the
// vertex shader (applyRigParts); and a Ryder truck is a baked copy of the real model. Main makes one and
// draws the traffic with it each frame, `alpha` of the way from its last step to this one.
import * as THREE from "three@0.187.0";
import { whimsyRigs } from "./whimsyvehicles.ts";
import { skRigs } from "./city-sketch/sketch-vehicles.ts";
import { vicRigs } from "./city-victorian/victorian-vehicles.ts";
import { fairRigs } from "./city-fair/fair-vehicles.ts";
import { pcarRigs } from "./city-popup/popup-vehicles.ts";
import type { WhimsyRig } from "./whimsyvehicles.ts";
import { Batch, coarseAt, coarseSteps, keepWarm, markInstances, packGeometry, pickVertices } from "./geom.ts";
import { busBody, cableCarBody, carModel, iceCreamTruck } from "./cars.ts";
import { VEHICLE_KINDS } from "./vehiclekinds.ts";
import type { VehicleKindSpec } from "./vehiclekinds.ts";
import type { TruckModel } from "./truckspec.ts";
import type { ParkedLook } from "./styles.ts";
import type { Pose } from "./route.ts";
import type { LiftDraw, Traffic } from "./traffic.ts";
import { FLAT } from "./ground.ts";
import { drain } from "./slices.ts";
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

// A kind as drawn: its mesh, which a rig's kind gets the first time one is wanted (rigMeshOf). A rig's
// vehicles keep their parts' poses in the rows of rigPoses from `row` on, and `reach` is how far a
// rig comes from the point RIG_MID over its origin. A rig's vehicles far off are drawn by a second mesh, `far`, of its
// coarse model (geom.ts coarseSteps), which fills the kind's rows from the last one back.
interface ViewKind { spec: VehicleKindSpec; mesh: THREE.InstancedMesh | null; far?: THREE.InstancedMesh; rig?: WhimsyRig; row: number; reach: number }

const RIG_PARTS = 24;    // a rig's most parts: a horse-drawn one's (victorian-vehicles.ts)
const RIG_MID = 1.5;     // m
const RIG_SWING = 1;     // m a rig's parts may swing out past where they stand at rest

// Has `mat` pose the parts of an instanced rig: vertex attribute aPart is twice the vertex's part, plus
// one where the vehicle's colour repaints it (cars.ts applyPaintTint), and instance attribute aRow is the
// row of `poses` that holds the vehicle's parts, each as the three rows of its matrix.
function applyRigParts(mat: THREE.Material, poses: THREE.DataTexture) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uRigPoses = { value: poses };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
attribute float aPart;
attribute float aRow;
uniform highp sampler2D uRigPoses;
// (What is not repainted takes white for the vehicle's colour, wherever that is read below.)
vec3 rigTint() { return mod(aPart, 2.0) < 0.5 ? vec3(1.0) : instanceColor; }
#define instanceColor rigTint()`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  ivec2 rigAt = ivec2(int(aPart) / 2 * 3, int(aRow));
  vec4 rig0 = texelFetch(uRigPoses, rigAt, 0), rig1 = texelFetch(uRigPoses, rigAt + ivec2(1, 0), 0), rig2 = texelFetch(uRigPoses, rigAt + ivec2(2, 0), 0);
  // (A scaled part's normal is divided by its scale squared, as three.js does for an instance's.)
  objectNormal /= max(rig0.xyz * rig0.xyz + rig1.xyz * rig1.xyz + rig2.xyz * rig2.xyz, vec3(1e-9));
  objectNormal = vec3(dot(rig0.xyz, objectNormal), dot(rig1.xyz, objectNormal), dot(rig2.xyz, objectNormal));`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  { vec4 p = vec4(transformed, 1.0); transformed = vec3(dot(rig0, p), dot(rig1, p), dot(rig2, p)); }`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|rigparts-v1";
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

  private rigPoses: THREE.DataTexture;   // every rig's parts' poses (applyRigParts), a row to a vehicle

  // `rigMaterial` is the vehicles' material again, for the rigs alone.
  constructor(private scene: THREE.Scene, private material: THREE.Material, readonly rigMaterial: THREE.Material, private makeRyder: ((model: TruckModel, look: ParkedLook) => THREE.Object3D | null) | null) {
    // The cities' rigs (whimsyvehicles.ts and each city's vehicles) have their meshes made the
    // first time one is wanted (rigMeshOf: the start has a budget, and most journeys meet these late).
    const rigs = new Map<string, WhimsyRig>();
    for (const r of [...whimsyRigs(), ...vicRigs(), ...skRigs(), ...pcarRigs(), ...fairRigs()]) rigs.set(r.id, r);
    let rows = 0;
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
      const k: ViewKind = { spec, mesh, rig: rigs.get(spec.id), row: rows, reach: 0 };
      if (k.rig) rows += spec.cap + LIFT_CAP;
      this.kinds.push(k); this.byKind.set(spec.id, k);
    }
    this.rigPoses = new THREE.DataTexture(new Float32Array(RIG_PARTS * 12 * rows), RIG_PARTS * 3, rows, THREE.RGBAFormat, THREE.FloatType);
    this.rigPoses.needsUpdate = true;
    applyRigParts(rigMaterial, this.rigPoses);
    const rb = new Batch(); rb.box(0, 0, 0, 1, 1, 1, 0xffffff);
    keepWarm(scene, rigGeometry([rb.build(rigMaterial)!.geometry], () => 0, 1), rigMaterial, true);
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

  // A rig's kind's mesh, made the first time, all its parts in one geometry.
  private rigMeshOf(k: ViewKind): THREE.InstancedMesh {
    if (k.mesh) return k.mesh;
    const cap = k.spec.cap + LIFT_CAP;
    const parts = k.rig!.parts.map((build) => { const b = new Batch(); build(b); return b.build(this.rigMaterial)!.geometry; });
    k.rig!.pose({ odo: 0, v: 0, t: 0, seed: 0 }, this.rigPose);
    parts.forEach((g, part) => {
      const P = g.getAttribute("position");
      for (let v = 0; v < P.count; v++) k.reach = Math.max(k.reach, this.v3.fromBufferAttribute(P, v).applyMatrix4(this.rigPose[part]).setY(this.v3.y - RIG_MID).length());
    });
    const make = (parts: THREE.BufferGeometry[], row: (i: number) => number) => {
      const mesh = new THREE.InstancedMesh(rigGeometry(parts, row, cap), this.rigMaterial, cap);
      mesh.count = 0; mesh.frustumCulled = false;
      for (let j = 0; j < cap; j++) mesh.setColorAt(j, this.col.set(0xffffff));
      this.scene.add(mesh);
      return mesh;
    };
    k.far = make(parts.map(coarseGeometry), (i) => k.row + cap - 1 - i);
    return k.mesh = make(parts, (i) => k.row + i);
  }
  private rigPose: THREE.Matrix4[] = Array.from({ length: RIG_PARTS }, () => new THREE.Matrix4());
  private bendPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  // Whether a ball of radius r round the point `up` metres over (x, y, z) is out of the camera's view.
  // (What is out of view is left out: the board would work through its triangles all the same.)
  private outOfView(camera: THREE.Camera | null, x: number, y: number, z: number, up: number, r: number) {
    return camera !== null && !this.view.intersectsSphere(this.ball.set(this.v3.set(x, y + up, z), r));
  }
  private drawRig(k: ViewKind, base: THREE.Matrix4, s: { odo: number; v: number; t: number; seed: number; k?: number }, color: number, coarse = false) {
    const whole = this.rigMeshOf(k), far = k.far!, cap = whole.instanceMatrix.count, mesh = coarse ? far : whole;
    if (whole.count + far.count >= cap) return;
    const i = mesh.count++, row = k.row + (coarse ? cap - 1 - i : i), D = this.rigPoses.image.data as Float32Array, n = k.rig!.parts.length;
    k.rig!.pose(s, this.rigPose);
    for (let part = 0, o = row * RIG_PARTS * 12; part < n; part++) {
      const e = this.rigPose[part].elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o++] = e[c * 4 + r];
    }
    mesh.setMatrixAt(i, base); mesh.setColorAt(i, this.col.set(color));
  }

  // Write instance matrices and colours, `alpha` of the way from the last step's poses to these.
  // `clowns` fills in the vehicles they carry (clowns.ts lifted).
  // In a hill town (`ground`, the city's) each rides the ground under its wheels, pitched to it.
  draw(traffic: Traffic, alpha: number, clowns: { lifted(alpha: number, out: LiftDraw[]): void } | null, ground: Ground = FLAT, camera: THREE.Camera | null = null) {
    this.ground = ground;
    if (camera) { camera.updateMatrixWorld(); this.view.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    for (const k of this.kinds) { if (k.mesh) k.mesh.count = 0; if (k.far) k.far.count = 0; }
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
        this.rigMeshOf(vk);
        if (this.outOfView(camera, x, y, z, RIG_MID, vk.reach + RIG_SWING)) continue;
        const odo = (c.podo ?? 0) + ((c.odo ?? 0) - (c.podo ?? 0)) * alpha;
        const coarse = camera !== null && coarseAt(camera, camera.position.distanceTo(this.v3.set(x, y, z)));
        const k = c.kind.bends ? c.path.peek(c.s, this.bendPose).k : 0;   // (a bus's bend: popup-vehicles.ts)
        this.drawRig(vk, this.m4.compose(this.v3.set(x, y, z), this.q, this.one), { odo, v: c.v, t: this.time, seed: c.id * 0.37, k }, c.color, coarse);
        continue;
      }
      if (this.outOfView(camera, x, y, z, 1.5, hl + 2.5)) continue;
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
    for (const k of this.kinds) { if (k.mesh) markInstances(k.mesh); if (k.far) markInstances(k.far); }
    if (this.kinds.some((k) => k.rig && (k.mesh?.count || k.far?.count))) this.rigPoses.needsUpdate = true;
    this.beacons.count = beacon; markInstances(this.beacons);
  }
}

// A part's coarse model (geom.ts coarseSteps), unindexed as the part is.
function coarseGeometry(part: THREE.BufferGeometry): THREE.BufferGeometry {
  const { pos, keep } = drain(coarseSteps(part.attributes.position.array, part.attributes.color.array)), g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(part.attributes)) g.setAttribute(name, new THREE.BufferAttribute(name === "position" ? pos : pickVertices(a.array, a.itemSize, keep), a.itemSize));
  return g;
}

// The parts' geometries (each a Batch's, unindexed) in one, packed, for a rig's kind with its `cap`
// vehicles, the i-th's poses in row `row(i)` (applyRigParts). The first part's pure white triangles are repainted.
function rigGeometry(parts: THREE.BufferGeometry[], row: (i: number) => number, cap: number): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], aux: number[] = [], tag: number[] = [];
  parts.forEach((g, part) => {
    const { position, normal, color, aAux } = g.attributes, C = color.array;
    for (let v = 0; v < position.count; v += 3) {
      let white = part === 0;
      for (let k = v * 3; k < v * 3 + 9; k++) if (C[k] <= 0.999) white = false;
      for (let k = v * 3; k < v * 3 + 9; k++) { pos.push(position.array[k]); nrm.push(normal.array[k]); col.push(C[k]); aux.push(aAux ? aAux.array[k] : 0); }
      for (let k = 0; k < 3; k++) tag.push(part * 2 + (white ? 1 : 0));
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, a, w] of [["position", pos, 3], ["normal", nrm, 3], ["color", col, 3], ["aAux", aux, 3], ["aPart", tag, 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), w));
  packGeometry(g);
  g.setAttribute("aRow", new THREE.InstancedBufferAttribute(Float32Array.from({ length: cap }, (_, i) => row(i)), 1));
  return g;
}
