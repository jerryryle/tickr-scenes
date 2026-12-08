// Farm animals and machines for the country drive's farm set pieces (country.ts "cattle" and
// "tractor"): a horse with its rider, and a farm tractor towing a hay wagon (the cows are cow.ts's).
// The horse is lofted and walks as the Victorian city's horses do (horse.ts).
// Every model faces +x with its feet (wheels) on the ground at the origin; the horse's origin is
// under the middle of its barrel, the tractor's under its rear axle.
// Each kind's parts are built once and shared (geometry), so a herd costs little to build.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { Character, HIP_Y, restPose } from "./character.ts";
import { HORSE_COATS, HORSE_PARTS, horseParts, poseHorse } from "./horse.ts";
import type { HorseLook, HorseState } from "./horse.ts";

type Parts = Record<string, THREE.BufferGeometry>;
const cache = new Map<string, Parts>();
function parts(key: string, mat: THREE.Material, build: (add: (name: string, f: (b: Batch) => void) => void) => void): Parts {
  let p = cache.get(key);
  if (!p) {
    const out: Parts = {};
    build((name, f) => { const b = new Batch(); f(b); const g = out[name] = b.build(mat)!.geometry; g.userData.shared = true; });
    cache.set(key, p = out);
  }
  return p;
}
// The horse: HORSE_PARTS rigid parts (horse.ts) as meshes under `root`, each placed by the
// matrix poseHorse gives it; the parts' geometry is built once for each `key` and shared.
const animalGeo = new Map<string, THREE.BufferGeometry[]>();
function animalMeshes(key: string, builders: ((b: Batch) => void)[], mat: THREE.Material, root: THREE.Object3D) {
  let g = animalGeo.get(key);
  if (!g) { g = builders.map((f) => { const b = new Batch(); f(b); const geo = b.build(mat)!.geometry; geo.userData.shared = true; return geo; }); animalGeo.set(key, g); }
  return g.map((geo) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; root.add(m); return m; });
}

// ---- the horse and its rider ------------------------------------------------------------------
// The rancher's horse is the Victorian city's (horse.ts), a bay in its ridden bridle and girth,
// with a western saddle on a red blanket. The saddle and the rancher sitting it ride on the
// horse's body, so they bob and pitch with its gait.
const RANCHER = { jacket: 0x8a2a22, trousers: 0x2f4a6e, boots: 0x4a3020, gloves: 0x8a6a40, skin: 0xc89070, hat: 0x5a3a20, hatPatch: 0x4a2e18, vest: 0, hardHat: false };
const RANCH_HORSE: HorseLook = { ...HORSE_COATS[0], ridden: true };
const SADDLE = 0x6a3a1e, SADDLE_DK = 0x4a2814, BLANKET = 0xa83a2a;
const HORSE_X = 0.25;   // from the horse's withers back to the middle of its barrel, where its origin is
function westernSaddle(b: Batch) {
  b.box(-0.42, 1.585, 0, 0.78, 0.03, 0.5, BLANKET);
  for (const z of [-1, 1]) b.boxR(-0.42, 1.44, z * 0.3, 0.72, 0.28, 0.025, BLANKET, z * 0.28, 0, 0);
  b.box(-0.44, 1.635, 0, 0.56, 0.07, 0.38, SADDLE);   // the seat
  b.box(-0.73, 1.7, 0, 0.08, 0.16, 0.34, SADDLE_DK);   // the cantle
  b.box(-0.16, 1.69, 0, 0.12, 0.12, 0.3, SADDLE_DK);   // the fork, and its horn
  b.cyl(-0.14, 1.79, 0, 0.03, 0.1, SADDLE_DK, 6); b.cyl(-0.14, 1.845, 0, 0.055, 0.025, SADDLE_DK, 8);
  for (const z of [-1, 1]) {
    b.boxR(-0.44, 1.48, z * 0.3, 0.5, 0.26, 0.025, SADDLE, z * 0.2, 0, 0);   // the skirt
    b.boxR(-0.4, 1.25, z * 0.35, 0.22, 0.42, 0.025, SADDLE, z * 0.06, 0, 0);   // the fender
    b.box(-0.4, 1.0, z * 0.37, 0.14, 0.07, 0.12, 0x8a6a40);   // the stirrup
  }
}
export class Horse {
  readonly root = new THREE.Group();
  private meshes: THREE.Mesh[];
  private seat = new THREE.Group();
  private out = Array.from({ length: HORSE_PARTS }, () => new THREE.Matrix4());
  private base = new THREE.Matrix4().makeTranslation(HORSE_X, 0, 0);
  private st: HorseState = { odo: 0, v: 0, t: 0, seed: 0 };
  constructor(mat: THREE.Material) {
    this.meshes = animalMeshes("ranchHorse", horseParts(RANCH_HORSE), mat, this.root);
    this.seat.matrixAutoUpdate = false; this.root.add(this.seat);
    let g = animalGeo.get("westernSaddle");
    if (!g) { const b = new Batch(); westernSaddle(b); g = [b.build(mat)!.geometry]; g[0].userData.shared = true; animalGeo.set("westernSaddle", g); }
    this.seat.add(new THREE.Mesh(g[0], mat));
    const rider = new Character(mat, RANCHER), p = restPose();
    p.hipL = p.hipR = 0.4; p.knL = p.knR = -0.6;            // astride: thighs forward and out over the barrel, shins hanging down its sides
    p.shLP = p.shRP = 0.55; p.elL = p.elR = 0.75;           // hands forward on the reins
    p.bend = 0.05;
    rider.apply(p); rider.setLegSpread(0.85, 0.85);
    rider.root.position.set(-0.44, 1.72 - HIP_Y, 0);         // hips in the saddle's seat
    this.seat.add(rider.root);
  }
  // Walking at its pace (odo: how far it has come, v its speed) at time t; seed is a number of its
  // own (horse.ts HorseState).
  pose(odo: number, v: number, t: number, seed: number) {
    const s = this.st; s.odo = odo; s.v = v; s.t = t; s.seed = seed;
    poseHorse(s, this.base, this.out, 0);
    for (let p = 0; p < HORSE_PARTS; p++) this.meshes[p].matrix.copy(this.out[p]);
    this.seat.matrix.copy(this.out[0]);
  }
}

// ---- the tractor and its hay wagon ---------------------------------------------------------------
const FARMER = { jacket: 0x2f4a6e, trousers: 0x2f4a6e, boots: 0x3a2e22, gloves: 0x8a6a40, skin: 0xb5815f, hat: 0xc0392b, hatPatch: 0xf2f2ee, vest: 0, hardHat: false };
export const TRACTOR_REAR_R = 0.8, TRACTOR_FRONT_R = 0.45;
export class Tractor {
  readonly root = new THREE.Group();
  private wheels: { g: THREE.Group; r: number }[] = [];
  readonly beacon: THREE.Mesh;
  constructor(mat: THREE.Material, glowMat: THREE.Material) {
    const G = 0x2e7d32, Y = 0xf2c200, DK = 0x26282b, TIRE = 0x1c1c1c;
    const P = parts("tractor", mat, (add) => {
      add("body", (b) => {
        // Chassis, engine and hood out front, its grille; the fenders over the rear wheels.
        b.box(1.65, 0.62, 0, 2.4, 0.3, 0.6, DK);
        b.box(1.75, 1.15, 0, 2.3, 0.75, 0.82, G);
        b.box(2.92, 1.12, 0, 0.06, 0.62, 0.7, DK);
        b.aux.set(0, 0, -3); for (const k of [-0.15, 0.15]) b.box(2.955, 1.25, k * 2, 0.02, 0.12, 0.16, 0xfff4d0); b.aux.set(0, 0, -1);   // headlamps (lit after dark)
        b.box(1.75, 1.535, 0, 2.25, 0.02, 0.76, 0x256a29);                          // hood seam
        for (const z of [-0.85, 0.85]) { b.box(0.05, 1.68, z, 1.2, 0.08, 0.56, G); b.boxR(0.75, 1.42, z, 0.5, 0.08, 0.56, G, 0, 0, -0.7); }
        // Cab: four posts, a roof, the seat and the steering wheel; the exhaust stack.
        for (const x of [-0.45, 0.85]) for (const z of [-0.62, 0.62]) b.box(x, 2.05, z, 0.08, 1.7, 0.08, DK);
        b.box(0.2, 2.95, 0, 1.6, 0.12, 1.45, G); b.box(0.2, 3.03, 0, 1.4, 0.06, 1.25, 0xf2f2ee);
        b.box(0.0, 1.35, 0, 0.5, 0.12, 0.5, DK); b.box(-0.22, 1.65, 0, 0.1, 0.5, 0.5, DK);
        b.boxR(0.55, 1.75, 0, 0.04, 0.34, 0.34, DK, 0, 0, 0.5);
        b.cyl(2.35, 2.05, -0.28, 0.06, 1.05, 0x4a4d52, 6);
        b.box(2.35, 2.6, -0.28, 0.1, 0.06, 0.1, 0x2a2a2a);
        // The hitch and the hay wagon: a flatbed on four wheels, square bales two high, the
        // slow-moving vehicle triangle on its tail.
        b.box(-0.95, 0.55, 0, 1.2, 0.08, 0.1, DK);
        b.box(-3.55, 0.92, 0, 4.2, 0.14, 2.1, 0x8a5a34);
        for (const z of [-1.0, 1.0]) b.box(-3.55, 1.12, z, 4.2, 0.3, 0.08, 0x7a4a2a);
        for (let k = 0; k < 4; k++) for (const z of [-0.5, 0.5]) for (let lv = 0; lv < 2; lv++) {
          if (lv === 1 && k === 3) continue;
          b.box(-2.0 - k * 1.02, 1.24 + lv * 0.44, z + (lv ? 0.02 : 0), 0.98, 0.42, 0.96, lv ? 0xd8c070 : 0xccb262);
        }
        b.box(-5.68, 1.3, 0.55, 0.03, 0.5, 0.5, 0xff6a00);
        b.aux.set(0, 0, -4); for (const z of [-0.85, 0.85]) b.box(-5.67, 0.95, z, 0.03, 0.12, 0.18, 0x8a1010); b.aux.set(0, 0, -1);   // tail lamps
      });
      add("rear", (b) => { b.cyl(0, 0, 0, TRACTOR_REAR_R, 0.45, TIRE, 14, Math.PI / 2); b.cyl(0, 0, 0, 0.42, 0.47, Y, 10, Math.PI / 2); for (let k = 0; k < 7; k++) b.boxR(0, 0, 0, 0.16, 1.66, 0.43, 0x161616, 0, 0, k / 7 * Math.PI); });   // (tread lugs at the rim, inside the tyre's faces)
      add("front", (b) => { b.cyl(0, 0, 0, TRACTOR_FRONT_R, 0.26, TIRE, 12, Math.PI / 2); b.cyl(0, 0, 0, 0.24, 0.28, Y, 8, Math.PI / 2); });
      add("wagonWheel", (b) => { b.cyl(0, 0, 0, 0.36, 0.22, TIRE, 10, Math.PI / 2); b.cyl(0, 0, 0, 0.18, 0.24, 0xa8a49a, 8, Math.PI / 2); });
    });
    this.root.add(new THREE.Mesh(P.body, mat));
    const wheel = (geo: THREE.BufferGeometry, x: number, y: number, z: number, r: number) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.add(new THREE.Mesh(geo, mat)); this.root.add(g); this.wheels.push({ g, r });
    };
    for (const z of [-0.85, 0.85]) wheel(P.rear, 0, TRACTOR_REAR_R, z, TRACTOR_REAR_R);
    for (const z of [-0.6, 0.6]) wheel(P.front, 2.35, TRACTOR_FRONT_R, z, TRACTOR_FRONT_R);
    for (const x of [-2.2, -4.9]) for (const z of [-0.95, 0.95]) wheel(P.wagonWheel, x, 0.36, z, 0.36);
    const lb = new Batch(); lb.box(0, 0, 0, 0.16, 0.12, 0.16, 0xffa020);
    this.beacon = lb.build(glowMat)!; this.beacon.position.set(0.2, 3.12, -0.55); this.root.add(this.beacon);
    const driver = new Character(mat, FARMER), p = restPose();
    p.hipL = p.hipR = 1.45; p.knL = p.knR = -1.35; p.drop = 0.42; p.shLP = p.shRP = 0.75; p.elL = p.elR = 0.6;
    driver.apply(p); driver.root.position.set(0.02, 1.41 - (0.92 - 0.42), 0); this.root.add(driver.root);
  }
  // dist: how far it has rolled (turns the wheels); flash: the beacon's on.
  pose(dist: number, flash: boolean) {
    for (const w of this.wheels) w.g.rotation.z = -dist / w.r;
    this.beacon.visible = flash;
  }
}
