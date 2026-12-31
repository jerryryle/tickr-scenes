// The viewer's model subjects (tools/view.ts): the cars, the parking garage, the boats and the
// ferry; the farm animals and the tractor; the trucks with their whimsy cartoon and Victorian
// carriage morphs and their horn. Each stands on the stage at the origin, its front to +x.
//
// Many of them have named views of their own (cam=...), the views the old test scene for each
// thing used (subject.ts View). A subject that moves (an animal walking, a horse in a gait, a truck honking) moves on
// the spot through a video, and a still shows the moment t= of that motion.
import { clayReach } from "../../src/clay.ts";
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { applyPaintTint, busBody, cableCarBody, CAR_KINDS, CAR_PAINTS, CarFleet, carModel, iceCreamTruck, parkedCar } from "../../src/cars.ts";
import { buildGarage } from "../../src/garage.ts";
import { boatAt, boatExtent, boatSize } from "../../src/boats.ts";
import type { BoatKind } from "../../src/boats.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { ferryModel } from "../../src/countryworld.ts";
import { WATER_DROP } from "../../src/country.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { frontPt } from "../../src/shapes.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { buildDockSite, DOCK_LIVERIES, dockTruckBand } from "../../src/docksite.ts";
import type { StallPose } from "../../src/city.ts";
import { Cow, stampCow } from "../../src/cow.ts";
import type { Coat } from "../../src/cow.ts";
import { Horse, Tractor } from "../../src/farm.ts";
import { HORSE_COATS, HORSE_PARTS, horseParts, poseHorse } from "../../src/horse.ts";
import { fruitStand, orchardTree } from "../../src/fruitstand.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { DOCK_TRUCK, SPECS, truckExtents, truckLayout } from "../../src/truckspec.ts";
import { CARTER_DRIVER, Character, DRIVER_LOOK, HIP_Y, restPose, seatedPose, WHIMSY_DRIVER } from "../../src/character.ts";
import { fitStovepipe } from "../../src/crewmotion.ts";
import type { TruckModel } from "../../src/truckspec.ts";
import { FleetBaker } from "../../src/fleet.ts";
import { fairRigs } from "../../src/city-fair/fair-vehicles.ts";
import { Figures } from "../../src/figure.ts";
import { ffgDress } from "../../src/city-fair/fair-figures.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, walkSwing } from "../../src/bodies.ts";
import { DRAW } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import type { ParkCar } from "../../src/city.ts";
import { cityDress } from "../../src/citydress.ts";
import { CS, CT, setCityStyle } from "../../src/palette.ts";
import { STYLE_FAIR } from "../../src/city-fair/fair-style.ts";
import { FAIR_BUILD } from "../../src_world/designs/themes/fair-build.ts";
import { CURB_H } from "../../src/grid.ts";
import "../../src/city.ts";
import { num } from "./subject.ts";
import type { Subject, View } from "./subject.ts";

const VM_WATER = 0x2f6f9a, VM_ASPHALT = 0x6a6d72;
const VM_BOAT_PAINT: Record<BoatKind, number> = { cruiser: 0x1f3f6a, narrowboat: 0x2f5a3a, sailboat: 0x8a2a22, rowboat: 0x2a6fa8, canoe: 0xd35400, kayak: 0x27ae60, jetski: 0xf2c200 };
// The horse's gaits (horse.ts), by their speeds in m/s.
const VM_GAITS: Record<string, number> = { stand: 0, walk: 1.5, trot: 3.5, troton: 8, gallop: 18 };
const VM_TRUCKS: TruckModel[] = ["box16", "box26", "reefer", "flatbed", "tractor"];

// A named view (subject.ts View): the camera's eye, the point it looks at, and its field of view.
const vmView = (x: number, y: number, z: number, ax: number, ay: number, az: number, fov: number): View => ({ eye: [x, y, z], at: [ax, ay, az], fov });
// The middle and radius of what `root` holds.
function vmBounds(root: THREE.Object3D): { focus: THREE.Vector3; size: number } {
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
  return { focus: s.center, size: s.radius };
}
// A batch built with the stage's material and put under `root`.
function vmAdd(root: THREE.Object3D, b: Batch, mat: THREE.Material) {
  const m = b.build(mat); if (m) root.add(m);
}
// A paint: a colour written as a number (0xb22222), or an index into CAR_PAINTS.
function vmPaint(p: Record<string, string>, def: number) {
  const v = p.paint;
  if (v === undefined) return def;
  const n = Number(v);
  return n < CAR_PAINTS.length ? CAR_PAINTS[n] : n;
}
function vmKind<T extends string>(v: string | undefined, kinds: readonly T[], what: string): T {
  const k = (v === undefined ? kinds[0] : /^\d+$/.test(v) ? kinds[Number(v)] : v) as T;
  if (!kinds.includes(k)) throw new Error(`view: no ${what} "${v}"; they are: ${kinds.join(", ")}`);
  return k;
}

// ---- the cars, the garage, the boats and the ferry ---------------------------------------------
// The cars as traffic draws them: instanced and tinted (cars.ts CarFleet, applyPaintTint), with a
// material of their own, since the tint replaces the stage material's shader.
let vmTinted: THREE.Material | null = null;
function vmTint() {
  if (!vmTinted) { vmTinted = new THREE.MeshLambertMaterial({ vertexColors: true }); applyPaintTint(vmTinted); }
  return vmTinted;
}
const VM_CAR_FRONT: View = vmView(4.6, 2.4, 5.4, 0, 0.75, 0, 38), VM_CAR_REAR: View = vmView(-4.6, 2.4, 5.4, 0, 0.75, 0, 38);
const VM_LOT_GAP = 6.5;
// The lot's paints, front row in turn (the row behind takes the one three on).
const VM_LOT_PAINTS = [0xb22222, 0x1f4fa0, 0xe8e8e8, 0x222428, 0xd4a017, 0x2e7d4f];

const vmCar: Subject = {
  about: "a car (cars.ts): kind= (CAR_KINDS' name or index), paint= (a colour, or CAR_PAINTS' index), parked=1 baked as a parked car; cam=front|rear",
  make(ctx, p) {
    const root = new THREE.Group(), kind = vmKind(p.kind, CAR_KINDS, "car kind"), paint = vmPaint(p, CAR_PAINTS[0]), b = new Batch();
    // (Its bounds are the parked car's: three's bounds of an instanced mesh are its geometry's alone.)
    parkedCar(b, kind, 0, 0, 0, 0, paint);
    const probe = new THREE.Group(); vmAdd(probe, b, ctx.mats.solid);
    if (p.parked === "1") root.add(probe);
    else { const f = new CarFleet(root, vmTint(), 1, [kind]); f.begin(); f.add(kind, new THREE.Matrix4(), paint); f.end(); }
    return { root, ...vmBounds(probe), views: { front: VM_CAR_FRONT, rear: VM_CAR_REAR } };
  },
};
// Every kind in a row on a lot: the front row instanced and tinted, a parked copy of each behind
// it, facing the other way.
const vmCarLot: Subject = {
  about: "every car kind on a lot, instanced in front and parked behind; cam=wide, or front<i>|rear<i> on the i'th car",
  make(ctx) {
    const root = new THREE.Group(), n = CAR_KINDS.length, x0 = -(n - 1) * VM_LOT_GAP / 2, lot = new Batch();
    const fleet = new CarFleet(root, vmTint(), 1);
    fleet.begin();
    CAR_KINDS.forEach((k, i) => {
      const x = x0 + i * VM_LOT_GAP;
      fleet.add(k, new THREE.Matrix4().makeTranslation(x, 0, 0), VM_LOT_PAINTS[i % VM_LOT_PAINTS.length]);
      parkedCar(lot, k, x, 0, -6, Math.PI, VM_LOT_PAINTS[(i + 3) % VM_LOT_PAINTS.length]);
    });
    fleet.end();
    lot.box(0, -0.05, 0, 80, 0.1, 40, 0x55585c);
    vmAdd(root, lot, ctx.mats.solid);
    const views: Record<string, View> = { wide: vmView(0, 14, 26, 0, 0, -3, 34) };
    CAR_KINDS.forEach((_k, i) => {
      const x = x0 + i * VM_LOT_GAP;
      views[`front${i}`] = vmView(x + 4.6, 2.4, 5.4, x, 0.75, 0, 38); views[`rear${i}`] = vmView(x - 4.6, 2.4, 5.4, x, 0.75, 0, 38);
    });
    return { root, focus: new THREE.Vector3(0, 1, -3), size: 20, views };
  },
};
const vmGarage: Subject = {
  about: "a parking garage (garage.ts): seed=, cars=none; cam=1..4 the views the showroom preset uses",
  make(ctx, p) {
    const root = new THREE.Group(), g = new Batch(), s = new Batch(), seed = num(p, "seed", 7);
    buildGarage(g, s, 0, mulberry32(seed), seed, p.cars !== "none");
    vmAdd(root, g, ctx.mats.solid); vmAdd(root, s, ctx.mats.solid);
    const B = vmBounds(root), c = B.focus;
    // ([dx, height, dz from its middle, the height looked at, fov])
    const v = (dx: number, y: number, dz: number, ly: number, fov: number) => vmView(c.x + dx, y, c.z + dz, c.x, ly, c.z, fov);
    return { root, ...B, views: { 1: v(40, 30, 40, 0, 40), 2: v(-40, 30, 40, 0, 40), 3: v(22, 9, 4, 4.8, 44), 4: v(26, 2.0, -8, 1.2, 44) } };
  },
};
const vmBoat: Subject = {
  about: "a boat (boats.ts) afloat on a pond: kind= (cruiser narrowboat sailboat rowboat canoe kayak jetski), paint=, upturned=1 ashore; cam=1 the view the showroom preset uses",
  make(ctx, p) {
    const root = new THREE.Group(), kind = vmKind(p.kind, Object.keys(VM_BOAT_PAINT) as BoatKind[], "boat kind"), b = new Batch(), up = p.upturned === "1";
    const paint = p.paint === undefined ? VM_BOAT_PAINT[kind] : Number(p.paint);
    boatAt(b, kind, 0, up ? -boatExtent(kind, { upturned: true }).lo : 0, 0, 0, paint, { upturned: up });
    vmAdd(root, b, ctx.mats.solid);
    const B = vmBounds(root), L = boatSize(kind).len;
    if (!up) { b.box(0, -0.05, 0, 60, 0.1, 40, VM_WATER); vmAdd(root, b, ctx.mats.solid); }
    return { root, ...B, views: { 1: vmView(L * 0.55, L * 0.32 + 1.2, L * 0.75 + 2, 0, kind === "sailboat" ? 2.6 : 0.6, 0, 40) } };
  },
};
// The cargo boats (cargomodels.ts) and an upturned rowboat on a bank, the water before it.
const vmCargoBoats: Subject = {
  about: "the cargo boats (cargomodels.ts: a sailboat, canoes two ways, a jet ski) and an upturned rowboat ashore; cam=1 the view the showroom preset uses",
  make(ctx) {
    const root = new THREE.Group(), b = new Batch();
    let x = 0;
    for (const [id, v] of [["sailboat", 0], ["canoes", 0], ["canoes", 2], ["jetSki", 0]] as [string, number][]) { CARGO_MODELS[id].build(b, x, 0.15, 0, v); x += 7; }
    boatAt(b, "rowboat", x, 0.15 - boatExtent("rowboat", { upturned: true }).lo, 0, 0, 0x2d5f9a, { upturned: true });
    vmAdd(root, b, ctx.mats.solid);
    const B = vmBounds(root);
    b.box(14, -0.05, 0, 80, 0.4, 12, 0x8f8a7e); b.box(14, -0.05, 26, 80, 0.1, 40, VM_WATER);
    vmAdd(root, b, ctx.mats.solid);
    return { root, ...B, views: { 1: vmView(16, 4.5, 10, 14, 0.6, 0, 75) } };
  },
};
const vmFerry: Subject = {
  about: "the car ferry (countryworld.ts ferryModel), its deck WATER_DROP over the water; cam=1..3 the views the showroom preset uses",
  make(ctx) {
    const root = new THREE.Group(), w = new Batch(), fb = new Batch(), fu = new Batch(), fg = new Batch(), boat = new THREE.Group();
    w.box(0, -0.05, 0, 400, 0.1, 400, VM_WATER); vmAdd(root, w, ctx.mats.solid);
    ferryModel(fb, fu, fg);
    vmAdd(boat, fb, ctx.mats.solid); vmAdd(boat, fu, ctx.mats.solid); vmAdd(boat, fg, ctx.mats.glow);
    boat.position.y = WATER_DROP; root.add(boat);
    return { root, ...vmBounds(boat), ground: false, views: { 1: vmView(30, 10, 24, 0, 4, 0, 44), 2: vmView(-27, 8, -24, 0, 4, 0, 44), 3: vmView(46, 6, 6, 0, 4, 0, 44) } };
  },
};

// ---- the farm animals and the tractor ----------------------------------------------------------
// (The animals are framed round a point over their feet, so that h= and ly= read as heights over
// the ground less that point's.)
const vmCow: Subject = {
  about: "a cow (cow.ts): coat=0..2 (Holstein, Hereford, Angus), graze=0..1 its head lowered, walk= its pace in m/s on the spot, seed=; cam=head (az= round its head, degrees)",
  make(ctx, p) {
    const cow = new Cow(ctx.mats.solid, num(p, "coat", 0) as Coat), v = num(p, "walk", 0), g = num(p, "graze", 0), seed = num(p, "seed", 1);
    const head = cow.root.children[cow.root.children.length - 1], m = new THREE.Vector3();
    return {
      root: cow.root, focus: new THREE.Vector3(0, 0.8, 0), size: 1.4,
      frame(t) { cow.pose(v * t, v, 1 + t, g, seed); },
      // (Close on the middle of its head, its part the root's last child, wherever the pose carries it.)
      views: {
        head: (q) => {
          const a = num(q, "az", 0) * Math.PI / 180, d = num(q, "d", 1);
          m.set(0.12, -0.2, 0).applyMatrix4(head.matrix);
          return { eye: [m.x + Math.cos(a) * d, m.y + 0.12, m.z - Math.sin(a) * d], at: [m.x, m.y, m.z] };
        },
      },
    };
  },
};
const vmRanchHorse: Subject = {
  about: "the rancher on his horse (farm.ts Horse): walk= its pace in m/s on the spot",
  make(ctx, p) {
    const h = new Horse(ctx.mats.solid), v = num(p, "walk", 0);
    return { root: h.root, focus: new THREE.Vector3(0, 0.8, 0), size: 2, frame(t) { h.pose(v * t, v, 1 + t, 3); } };
  },
};
// The roadside catalogue's herd: three cows, one of each coat, the middle one grazing, and the
// rancher on his horse beside them.
const vmHerd: Subject = {
  about: "three cows, one of each coat, and the rancher on his horse (farm.ts): rider=0 the cows alone",
  make(ctx, p) {
    const root = new THREE.Group();
    ([0, 1, 2] as Coat[]).forEach((c, i) => {
      const cow = new Cow(ctx.mats.solid, c); cow.pose(0, 0, 2 + i, i === 1 ? 1 : 0, i);
      cow.root.position.set(-1 + i * 0.4, 0, -3 + i * 3); cow.root.rotation.y = 0.4 - i * 0.3; root.add(cow.root);
    });
    if (p.rider !== "0") { const h = new Horse(ctx.mats.solid); h.pose(0, 0, 1, 3); h.root.position.set(2.5, 0, 0.5); h.root.rotation.y = 0.3; root.add(h.root); }
    return { root, focus: new THREE.Vector3(0.5, 0.8, 0), size: 4 };
  },
};
// The herd walking along +x at a cow's pace with the rider behind, the camera keeping up; after
// 8 s the middle cow stops and lowers its head to graze.
const vmHerdWalk: Subject = {
  about: "the herd walking past, the rider behind, the middle cow stopping to graze after 8 s; its own camera follows",
  make(ctx) {
    const root = new THREE.Group(), cows = ([0, 1, 2] as Coat[]).map((c) => new Cow(ctx.mats.solid, c)), horse = new Horse(ctx.mats.solid), v = 1.5;
    for (const c of cows) root.add(c.root);
    root.add(horse.root);
    let fx = 0;
    return {
      root, focus: new THREE.Vector3(), size: 6,
      frame(t) {
        const d = t * v;
        cows.forEach((c, i) => {
          const stop = i === 1 && t > 8, dd = stop ? 8 * v : d, g = stop ? Math.min(1, (t - 8) / 1.5) : 0;
          c.root.position.set(-6 + dd + i * 0.6, 0, -1.4 + i * 1.6); c.pose(dd, stop ? 0 : v, t, g, i);
        });
        horse.root.position.set(-10 + d, 0, 0.6); horse.pose(d, v, t, 5);
        fx = -6 + Math.min(d, 8 * v) + 1;
      },
      camera(cam) { cam.position.set(fx - 2, 2.2, 9); cam.up.set(0, 1, 0); cam.lookAt(fx + 1, 0.9, 0); cam.fov = 46; return true; },
    };
  },
};
const vmBakedCows: Subject = {
  about: "six cows baked into a batch as the fields have them (cow.ts stampCow), every other one grazing",
  make(ctx) {
    const root = new THREE.Group(), b = new Batch();
    for (let k = 0; k < 6; k++) stampCow(b, -4 + (k % 3) * 4 + (k > 2 ? 2 : 0), -2 + (k > 2 ? 4 : 0), k * 1.3, (k % 3) as Coat, k % 2 === 0, k);
    vmAdd(root, b, ctx.mats.solid);
    return { root, focus: new THREE.Vector3(0, 0.6, 0), size: 6 };
  },
};
// The horse every horse-drawn thing has (horse.ts), its parts placed each frame by poseHorse.
function vmHorseParts(root: THREE.Object3D, mat: THREE.Material, coat: number, ridden = false) {
  return horseParts({ ...HORSE_COATS[coat % HORSE_COATS.length], ridden }).map((f) => {
    const b = new Batch(); f(b); const m = new THREE.Mesh(b.build(mat)!.geometry, mat);
    m.matrixAutoUpdate = false; root.add(m); return m;
  });
}
function vmPoseHorse(meshes: THREE.Mesh[], base: THREE.Matrix4, out: THREE.Matrix4[], v: number, t: number, seed: number) {
  poseHorse({ odo: v * t, v, t, seed }, base, out, 0);
  for (let j = 0; j < HORSE_PARTS; j++) meshes[j].matrix.copy(out[j]);
}
const vmHorse: Subject = {
  about: "a horse (horse.ts) on the spot: gait=stand|walk|trot|troton|gallop, or v= its speed in m/s; coat= (HORSE_COATS' index), ridden=1 in a ridden horse's bridle; cam=head (az= round its head, degrees)",
  make(ctx, p) {
    const root = new THREE.Group(), meshes = vmHorseParts(root, ctx.mats.solid, num(p, "coat", 0), p.ridden === "1"), m = new THREE.Vector3();
    const out = Array.from({ length: HORSE_PARTS }, () => new THREE.Matrix4()), base = new THREE.Matrix4();
    const g = p.gait ?? "stand";
    if (p.v === undefined && VM_GAITS[g] === undefined) throw new Error(`view: no gait "${g}"; they are: ${Object.keys(VM_GAITS).join(", ")}`);
    const v = p.v === undefined ? VM_GAITS[g] : num(p, "v", 0);
    vmPoseHorse(meshes, base, out, 0, 0, 0.1);
    return {
      root, ...vmBounds(root), frame(t) { vmPoseHorse(meshes, base, out, v, t, 0.1); },
      // (Close on the middle of its head, which the neck's part, the second, carries.)
      views: {
        head: (q) => {
          const a = num(q, "az", 0) * Math.PI / 180, d = num(q, "d", 1.2);
          m.set(0.5, 0.42, 0).applyMatrix4(out[1]);
          return { eye: [m.x + Math.cos(a) * d, m.y + 0.12, m.z - Math.sin(a) * d], at: [m.x, m.y, m.z] };
        },
      },
    };
  },
};
// Five horses side by side, 3.4 m apart along +x, in the five gaits, slowest first.
const vmHorseRow: Subject = {
  about: "five horses in a row, one in each gait from standing to galloping; cam=1 the row side on, 2 and 3 the standing horse close, 4 the trotting horse close",
  make(ctx) {
    const root = new THREE.Group(), out = Array.from({ length: HORSE_PARTS }, () => new THREE.Matrix4()), speeds = Object.values(VM_GAITS);
    const horses = speeds.map((_v, k) => ({ meshes: vmHorseParts(root, ctx.mats.solid, 0), base: new THREE.Matrix4().makeTranslation(k * 3.4, 0, 0) }));
    const pose = (t: number) => horses.forEach((h, k) => vmPoseHorse(h.meshes, h.base, out, speeds[k], t, k * 0.37 + 0.1));
    pose(0);
    return {
      root, ...vmBounds(root), frame: pose,
      views: { 1: vmView(6.8, 1.2, -17, 6.8, 1.0, 0, 34), 2: vmView(0, 1.3, -3.2, -0.2, 1.2, 0, 40), 3: vmView(2.4, 1.9, -2.4, 0.2, 1.3, 0, 40), 4: vmView(6.8, 1.3, -3.2, 6.6, 1.0, 0, 40) },
    };
  },
};
const vmTractor: Subject = {
  about: "the farm tractor and its hay wagon (farm.ts Tractor): roll= its speed in m/s, its wheels turning on the spot; beacon=0 its beacon off",
  make(ctx, p) {
    const tr = new Tractor(ctx.mats.solid, ctx.mats.glow), v = num(p, "roll", 0), on = p.beacon !== "0";
    tr.pose(0, on);
    return { root: tr.root, ...vmBounds(tr.root), frame(t) { tr.pose(v * t, on && (v === 0 || Math.floor(t * 2) % 2 === 0)); } };
  },
};
// A fruit stand (fruitstand.ts) with its orchard behind it, six rows of seven trees.
const VM_STAND_VIEWS: Record<string, View> = {
  1: vmView(-6, 3.2, -12, 0, 1.4, 0, 46), 2: vmView(1.5, 1.8, -5.5, 0, 1.2, -1.2, 46), 3: vmView(-14, 9, -20, 0, 4, 18, 46), 4: vmView(6, 3.2, -12, 0, 1.4, 0, 46),
  5: vmView(-1.5, 1.8, -5.5, 0, 1.2, -1.2, 46), 6: vmView(0.5, 2.0, -5, 0, 1.5, 0, 46), 7: vmView(-7, 1.8, -6, -3.5, 0.6, -1.5, 46), 8: vmView(9, 2.6, -5, 5, 1.0, 0, 46),
};
const vmOrchardStand: Subject = {
  about: "a fruit stand with its orchard behind (fruitstand.ts): variant=; cam=1..8 the views the animals-stand preset uses",
  make(ctx, p) {
    const root = new THREE.Group(), b = new Batch(), v = num(p, "variant", 0);
    fruitStand(b, 0, 0, 0, v);
    vmAdd(root, b, ctx.mats.solid);
    const B = vmBounds(root);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) orchardTree(b, -18 + c * 6, 9 + r * 6, v, v * 1000 + r * 17 + c, 0x5a4636);
    vmAdd(root, b, ctx.mats.solid);
    return { root, ...B, views: VM_STAND_VIEWS };
  },
};

// ---- the trucks ----------------------------------------------------------------------------------
// One truck kit for every truck subject, its liveries painted on the first frame, the first time
// a canvas can be made (canvas.ts).
let vmTruckKit: TruckKit | null = null;
function vmKit() { return vmTruckKit ??= new TruckKit(); }
// A truck's spacing in a row (a tractor's trailer is long), and how far to slide the camera back
// along it.
const vmGap = (m: TruckModel) => m === "tractor" ? 26 : 16;
const vmTrail = (m: TruckModel) => m === "tractor" ? -6 : 0;

// A truck, its nose at the origin. The views are the horn tool's, each looking at the cab: jam
// from out ahead and up, front from a front quarter, side from its left, low from ahead, rear from
// a rear quarter. The rest look at the body: tail from a high rear quarter, fin closer on the roof's
// back, wheel low on the rear wheels, and whole at the whole truck broadside.
const vmTruck: Subject = {
  about: "a truck (truck.ts): model= (box16 box26 reefer flatbed tractor), toon=0..1, carriage=0..1, atomic=0..1, honk= seconds into a horn blast (running on through a video), street=1 a dark street under it, work=1 its rear door and lift gate or ramp working in a loop, door=0..1 its rear door, ramp, gate or swing doors open; cam=jam|front|side|low|rear|tail (a high rear quarter on the body's back)|fin (closer on the roof's back corners)|wheel (low on the rear wheels)|whole (the whole truck broadside)",
  make(ctx, p) {
    const kit = vmKit(), model = vmKind(p.model, VM_TRUCKS, "truck model"), t = new Truck(kit, model), root = new THREE.Group();
    t.toon = num(p, "toon", 0); t.carriage = num(p, "carriage", 0); t.atomic = num(p, "atomic", 0);
    if (p.clay) { t.clayBody(num(p, "clay", 1)); clayReach(1); }
    const door = num(p, "door", 0); t.rearDoor = t.trailerLeafL = t.trailerLeafR = door; t.ramp = t.liftgate = door;
    t.root.position.set(-SPECS[model].noseFront, 0, 0); t.update(0, 0); root.add(t.root);
    // (The tail, fin, wheel and whole views are placed from the truck's back, rx, and its length.)
    const E = truckExtents(model), rx = E.rear - SPECS[model].noseFront, len = -rx;
    const honk = num(p, "honk", -1), B = vmBounds(t.root), street = p.street === "1";
    if (street) {
      const st = new Batch(); st.box(0, -0.05, 0, 200, 0.1, 200, 0x2a2c30);
      for (let x = -60; x < 60; x += 6) st.box(x, 0.01, 0, 3, 0.02, 0.15, 0xd8b020);
      st.box(0, 0.1, 9, 200, 0.2, 4, 0x6a6a6a); st.box(0, 6, 14, 200, 12, 6, 0x3a3f58);
      vmAdd(root, st, ctx.mats.solid);
    }
    const v = (x: number, y: number, z: number, fov: number) => vmView(x, y, z, -1, 1.8, 0, fov);
    return {
      root, ...B, sky: street ? 0x101828 : undefined,
      frame(time) {
        // (work=1: the rear door goes up, the lift gate folds out and goes down and up, and all of it closes again, every 12 s.)
        if (p.work === "1") {
          const u = time % 12, up = (a: number, b: number) => THREE.MathUtils.clamp((u - a) / (b - a), 0, 1);
          t.rearDoor = up(0, 1.5) - up(10.5, 12); t.ramp = t.liftgate = up(1.5, 4) - up(8, 10.5); t.liftgateDrop = up(4.5, 6) - up(6.3, 7.8);
        }
        kit.paintLiveries(); t.update(0, 0); t.honk(honk < 0 ? -1 : (honk + time) % 0.8);
      },
      views: { jam: v(18, 6, -5, 40), front: v(6, 2.2, 5, 44), side: v(2, 2, 9, 44), low: v(10, 2, -3, 30), rear: v(-26, 3, 6, 40),
        tail: vmView(rx - 6.5, 5.5, 6.5, rx + 2.6, 2.6, 0, 38), fin: vmView(rx - 5, 5.6, 5, rx + 1.8, 3.4, 0, 20), fin2: vmView(rx - 5, 5.6, -5, rx + 1.8, 3.4, 0, 20), back: vmView(rx - 9, 4.4, 0, rx, 3.4, 0, 24), wheel: vmView(rx + 1, 1.2, 6, rx + 2.5, 0.7, 0, 30), whole: vmView(-len / 2, 2.4, 1.15 * len + 3, -len / 2, 2, 0, 44) },
    };
  },
};
// This subject seats the whimsy driver in a cartoon truck's cab as the crew seats them (crew.ts
// seat). Its views look at the driver's head: side from the driver's side, back from behind and
// above on that side, front from a front quarter, and in from the passenger's seat.
const vmWhimsyDriver: Subject = {
  about: "the whimsy driver seated in a truck's cab (crew.ts fitStovepipe bends the hat to stay inside): model=, toon=0..1 (1), fit=0 the hat as drawn; cam=side|back|front|in",
  make(ctx, p) {
    const kit = vmKit(), model = vmKind(p.model, VM_TRUCKS, "truck model"), L = truckLayout(model), t = new Truck(kit, model), root = new THREE.Group();
    t.toon = num(p, "toon", 1);
    t.update(0, 0); root.add(t.root);
    const d = new Character(ctx.mats.solid, DRIVER_LOOK, false, CARTER_DRIVER, WHIMSY_DRIVER), fit = p.fit !== "0";
    d.whimsy = true; d.apply(seatedPose(restPose()));
    d.root.position.set(L.seat.x, L.seat.y - HIP_Y, L.seat.z); t.root.add(d.root);
    // (The views are aimed at the driver's head, wherever the truck's pose puts the cab.)
    root.updateMatrixWorld(true);
    const h = root.worldToLocal(d.headNode.getWorldPosition(new THREE.Vector3())), x = h.x, y = h.y + 0.6, z = h.z;
    return {
      root, focus: new THREE.Vector3(x, y, z), size: 1.6,
      frame() { kit.paintLiveries(); t.update(0, 0); if (fit) fitStovepipe(d, [t]); },
      views: { side: vmView(x, y + 0.2, z - 4, x, y, z, 40), back: vmView(x - 3.6, y + 1.6, z - 2.2, x, y, z, 40), front: vmView(x + 3.2, y + 1.2, z - 2.4, x, y, z, 40), in: vmView(x + 0.9, y - 0.3, z + 1.3, x, y - 0.2, z, 75) },
    };
  },
};
// One model three times side by side along +x at none, half and all of a morph, on a lot.
const vmTruckRow: Subject = {
  about: "a truck model three times at none, half and all of a morph: model=, morph=carriage|toon|atomic; cam=side (all three broadside), quarter (the whole morph close), seat (a carriage's seat from the kerb side)",
  make(ctx, p) {
    const kit = vmKit(), model = vmKind(p.model, VM_TRUCKS, "truck model"), toon = p.morph === "toon", root = new THREE.Group(), G = vmGap(model);
    const trucks = [0, 0.5, 1].map((k, j) => {
      const t = new Truck(kit, model);
      if (toon) t.toon = k; else if (p.morph === "atomic") t.atomic = k; else t.carriage = k;
      t.setPose(j * G, 0, 0); t.update(0); root.add(t.root); return t;
    });
    const B = vmBounds(root), lot = new Batch(); lot.box(0, -0.05, 0, 600, 0.1, 600, VM_ASPHALT); vmAdd(root, lot, ctx.mats.solid);
    const sx = 1.5 * G + 2 + vmTrail(model), X = 2 * G;
    const side = vmView(sx, 2.4, -26 - (G - 16), sx, 2, 0, 42);
    const views: Record<string, View> = toon || p.morph === "atomic"
      ? { side, quarter: vmView(X + 14, 4.5, -12, X + 1, 1.8, 0, 34) }
      : { side, quarter: vmView(X + 15, 3.2, -9, X + 5, 1.8, 0, 30), seat: vmView(X + 6.5, 1.6, -5.5, X + 6, 1.1, 0, 40) };
    return { root, ...B, ground: false, frame() { kit.paintLiveries(); for (const t of trucks) t.update(0); }, views };
  },
};
// A carriage's speed (m/s) at time t: a trot, slowing to a walk, walking on, pulling up and standing.
const vmClipV = (t: number) => t < 4 ? 4 : t < 6 ? 4 - 2.5 * (t - 4) / 2 : t < 9 ? 1.5 : t < 11 ? 1.5 * (11 - t) / 2 : 0;
// Kerb stones along the street, to see a moving carriage against.
function vmKerb(root: THREE.Object3D, mat: THREE.Material) {
  const b = new Batch(); b.box(0, -0.05, 100, 600, 0.1, 600, VM_ASPHALT);
  for (let x = -40; x < 80; x += 2) b.box(x, 0.06, 3.2, 1.0, 0.12, 0.4, 0x8a8c90);
  vmAdd(root, b, mat);
}
const vmCarriageClip: Subject = {
  about: "a truck as a carriage trotting past, slowing to a walk, pulling up and standing (12 s): model=, view=side|front|key (close on a cartoon's roof)|wide (the whole truck from its left), toon=1 a whimsy cartoon in place of the carriage, atomic=1 an atomic truck in its place, morph=1 growing from none of it to all over its first 12 s; its own camera follows",
  make(ctx, p) {
    const kit = vmKit(), root = new THREE.Group(), t = new Truck(kit, vmKind(p.model, VM_TRUCKS, "truck model")), morph = p.morph === "1", toon = p.toon === "1", atomic = p.atomic === "1";
    const look = (k: number) => { if (toon) t.toon = k; else if (atomic) t.atomic = k; else t.carriage = k; };
    look(1);
    root.add(t.root); vmKerb(root, ctx.mats.solid);
    let cs = 0, ct = 0;
    return {
      root, focus: new THREE.Vector3(), size: 10, ground: false,
      // (Its distance from the speed, stepped finely from the last frame, and from the start again for a still before it.)
      frame(time) {
        kit.paintLiveries();
        if (time < ct - 0.2) cs = ct = 0;
        for (; ct < time; ct += 0.01) cs += vmClipV(ct) * 0.01;
        const v = vmClipV(time), s0 = -30;
        t.speed = v; t.accel = (vmClipV(time + 0.05) - v) / 0.05;
        if (morph) look(THREE.MathUtils.clamp((time - 0.5) / 12, 0, 1));
        t.follow(s0 + cs, 0, 0, 0, s0 + cs - t.root.position.x);
        t.update(1 / 10, time);
      },
      camera(cam, s) {
        const hx = t.root.position.x + 8.4;
        if (s.params.view === "front") { cam.fov = 34; cam.position.set(hx + 8, 2.4, -6); cam.lookAt(hx, 1.2, 0); }
        else if (s.params.view === "wide") { cam.fov = 30; cam.position.set(hx - 9, 4.5, -21); cam.lookAt(hx - 7, 1.8, 0); }
        else if (s.params.view === "key") { cam.fov = 12; cam.position.set(hx - 10, 5.2, -6); cam.lookAt(hx - 10, 4.3, 0); }
        else { cam.fov = 26; cam.position.set(hx, 1.3, -6.5); cam.lookAt(hx, 1.0, 0); }
        cam.up.set(0, 1, 0);
        return true;
      },
    };
  },
};
// A rental lot's carriages, baked and unhitched (fleet.ts), and two carriages as traffic draws
// them walking past, their teams walking: the camera on the lot for 4 s, then following them.
const vmCarriageFleet: Subject = {
  about: "every truck model baked as a rental lot parks it as a carriage, unhitched (fleet.ts), and two walking past as traffic draws them; its own camera",
  make(ctx) {
    const kit = vmKit(), baker = new FleetBaker(kit), root = new THREE.Group();
    vmKerb(root, ctx.mats.solid);
    root.add(baker.build(VM_TRUCKS.map((model, i) => ({ model, x: i * 14 - 10, z: 9, h: 0, carriage: 1 })))!);
    const walkers = (["box16", "box26"] as TruckModel[]).map((m, i) => { const g = baker.vehicle(m, { toon: 0, carriage: 1, atomic: 0, body: null })!; root.add(g); return { g, x: i * 16 }; });
    let time = 0;
    return {
      root, focus: new THREE.Vector3(), size: 10, ground: false,
      frame(t) {
        kit.paintLiveries(); time = t;
        for (const w of walkers) { w.g.position.set(w.x + t * 1.5, 0, 0); w.g.userData.team?.(t * 1.5, 1.5, t, w.x); }
      },
      camera(cam) {
        if (time < 4) { cam.fov = 40; cam.position.set(20, 4, -10); cam.lookAt(20, 1, 9); }
        else { cam.fov = 34; cam.position.set(10 + time * 1.5, 2.5, -9); cam.lookAt(10 + time * 1.5, 1.4, 0); }
        cam.up.set(0, 1, 0);
        return true;
      },
    };
  },
};

// Futura's concept cars on a pale street: every one in a row (or id= one of them, copies=n in its
// tints in turn), standing still or, with go=1, driving by in a loop.
const vmFairRide: Subject = {
  about: "Futura's concept cars (fair-vehicles.ts): id= one (else every one), copies=n of it in its tints; go=1 driving by in a loop; cam=row|close|low|pass",
  make(ctx, p) {
    const all = fairRigs(), pick = p.id ? all.filter((r) => r.id === p.id) : all;
    if (!pick.length) throw new Error(`view: no fair rig "${p.id}"; the rigs are: ${all.map((r) => r.id).join(", ")}`);
    const copies = num(p, "copies", 1), list = pick.flatMap((r) => Array.from({ length: copies }, (_, c) => ({ r, c })));
    const root = new THREE.Group(), g = new Batch(), go = p.go === "1";
    g.box(0, 0, 0, 400, 0.04, 8, 0xb8bcc0);
    for (let x = -200; x < 200; x += 6) g.box(x, 0.025, 0, 3, 0.01, 0.15, 0xf4f1e8);
    for (const s of [-1, 1]) { g.box(0, 0.08, s * 5, 400, 0.16, 2, 0xe6ecef); g.box(0, 0.09, s * 4, 400, 0.18, 0.15, 0x9fd8d6); }
    root.add(g.build(ctx.mats.solid)!);
    const tmp = Array.from({ length: 8 }, () => new THREE.Matrix4()), base = new THREE.Matrix4();
    let x0 = 0;
    const rows = list.map(({ r, c }, i) => {
      const meshes = r.parts.map((build, k) => {
        const b = new Batch(); build(b); const m = b.build(ctx.mats.solid)!;
        if (k === 0) {
          const col = m.geometry.getAttribute("color"), tint = new THREE.Color(r.colors[(i + num(p, "tint", 0)) % r.colors.length]);
          for (let v = 0; v < col.count; v++) if (col.getX(v) > 0.99 && col.getY(v) > 0.99 && col.getZ(v) > 0.99) col.setXYZ(v, tint.r, tint.g, tint.b);
        }
        m.matrixAutoUpdate = false; root.add(m); return m;
      });
      const x = x0 + r.len / 2; x0 += r.len + 3;
      return { r, c, meshes, x };
    });
    const span = x0, mid = (span - 3) / 2, speed = 7;
    return {
      root, focus: new THREE.Vector3(mid, 1, 0), size: span / 2,
      frame(t) {
        for (const { r, c, meshes, x } of rows) {
          const odo = go ? t * speed : 0, at = go ? ((x + odo) % (span + 30)) - 15 : x;
          r.pose({ odo, v: go ? speed : 0, t, seed: c * 1.7 }, tmp);
          base.makeTranslation(at, 0, 0);
          meshes.forEach((m, k) => { m.matrix.multiplyMatrices(base, tmp[k]); m.matrixWorldNeedsUpdate = true; });
        }
      },
      views: {
        row: vmView(mid, 3.0, -Math.max(9, span * 0.42), mid, 1.0, 0, 50),
        close: vmView(rows[0].x + 3.5, 1.7, -5.5, rows[0].x, 0.8, 0, 42),
        pass: vmView(mid + 4, 1.7, -9, mid - 1, 1.0, 0, 52),
        low: vmView(mid - 6, 1.4, -9, mid + 4, 1.0, 0, 50),
      },
    };
  },
};

// Futura's people in early-1960s dress (city-fair/fair-figures.ts): a row of adults and a row of
// children standing, a row walking by and two sitting on a bench.
const vmFairPeople: Subject = {
  about: "Futura's people in early-1960s dress (fair-figures.ts): rows standing, walking and sitting, and skirted walkers and runners walking in place; cam=rows|close|close2|walk|skirts|skirtsQ|sit",
  make(ctx) {
    const root = new THREE.Group(), g = new Batch();
    g.box(6, -0.05, 0, 30, 0.1, 12, 0xd8dde2); g.box(13.5, 0.22 + 0.15, -3.2, 1.6, 0.06, 0.45, 0xe0b450);
    root.add(g.build(ctx.mats.solid)!);
    const F = new Figures(root as unknown as THREE.Scene, ctx.mats.solid, 3000);
    const who = (i: number) => ({ shirt: SHIRTS[(i * 5 + 1) % SHIRTS.length], pants: PANTS[(i * 3 + 2) % PANTS.length], skin: SKINS[(i * 7) % SKINS.length], hair: HAIRS[(i * 11 + 3) % HAIRS.length] });
    // (The skirted: two swing skirts, two shifts and two girls, the last of each pair running.)
    const skirted: [number, number][] = [];
    for (const [want, s] of [["swing", 1], ["swing", 1], ["shift", 1], ["shift", 1], ["girl", 0.62], ["girl", 0.62]] as const)
      for (let i = 200 + skirted.length * 50; ; i++) if (ffgDress({ ...who(i), s, x: 0, z: 0, yaw: 0 }) === want) { skirted.push([i, s]); break; }
    return {
      root, focus: new THREE.Vector3(6, 0.9, -1), size: 9,
      frame(t) {
        const was = FIG_STYLE.theme; FIG_STYLE.theme = "fair";
        try {
          F.begin();
          for (let i = 0; i < 14; i++) F.person({ x: i * 0.95, z: 0, yaw: Math.PI / 2, ...who(i) });
          for (let i = 0; i < 8; i++) F.person({ x: 1 + i * 1.1, z: -1.6, s: 0.62, yaw: Math.PI / 2, ...who(40 + i) });
          for (let i = 0; i < 8; i++) { const w = walkSwing(t * 1.2 + i * 0.4); F.person({ x: ((i * 2.2 + t * 1.2) % 18) - 2, z: -4.6, yaw: 0, y: undefined, legs: w.legs, arms: w.arms, ...who(80 + i) }); }
          for (let i = 0; i < 2; i++) F.person({ x: 13 + i * 0.8, z: -3.0, yaw: Math.PI / 2, hip: 0.43, legs: [1.45, 1.45], shins: [0.1, 0.1], ...who(120 + i * 3) });
          skirted.forEach(([w, s], i) => { const g = walkSwing(t * 1.2 + i * 0.3, i % 2 === 1); F.person({ x: 2 + i * 1.6, z: -11, s, yaw: 0, legs: g.legs, arms: g.arms, ...who(w) }); });
          F.end_();
        } finally { FIG_STYLE.theme = was; }
      },
      views: {
        rows: vmView(6, 2.0, -12, 6, 0.9, -2, 50),
        close: vmView(3.5, 1.3, -3.4, 3.5, 0.9, 0, 54),
        close2: vmView(10.5, 1.3, -3.4, 11, 0.8, -1.5, 54),
        walk: vmView(7, 1.6, -9, 7, 0.9, -4.6, 44),
        skirts: vmView(6.8, 0.8, -6.2, 6.8, 0.7, -11, 40),
        skirtsQ: vmView(13, 1.3, -13.5, 6.5, 0.6, -11, 40),
        sit: vmView(12, 1.4, -5.6, 13.4, 0.6, -3, 40),
      },
    };
  },
};


// vmYards shows every lot and yard that parks a vehicle in a modern city, side by side: the car park in a block's
// corner (city.ts carPark), the car park in a grid block's middle (districts.ts parkingLot), a
// warehouse's yard with its trailers (districts.ts warehouse), and traffic's own models in a row.
const vmYards: Subject = {
  about: "the modern city's car parks, a warehouse yard's trailers and traffic's models; cam=wide|park|lot|yard|yardlow|traffic|under (the trailers close)|parkclose",
  make(ctx) {
    cityDress(undefined);   // (which puts the drawers that every city shares in DRAW)
    const root = new THREE.Group(), g = new Batch(), s = new Batch(), rnd = mulberry32(7);
    const at = (ox: number, oz: number, f: () => void) => { const m0 = g.mark(), m1 = s.mark(); f(); g.transformFrom(m0, { ox, oz, rot: 0 }); s.transformFrom(m1, { ox, oz, rot: 0 }); };
    const cols = [0xb22222, 0x1f4fa0, 0xe8e8e8, 0, 0x222428, 0xd4a017, 0x2e7d4f, 0, 0x8a3fa0, 0x7a7f86];
    at(-40, 0, () => DRAW.carPark({ k: "carPark", w: 26, d: 22, cars: [...cols, ...cols, ...cols] }, g, s, rnd));
    at(-8, 0, () => DRAW.parkingLot({ k: "parkingLot", rect: [-10, -8, 10, 8], cars: [[1.5, 0.1], [-1.5, 0.35], [1.5, 0.6], [-1.5, 0.85]] }, g, s, rnd));
    at(14, -6, () => DRAW.warehouse({ k: "warehouse", lot: [0, -16, 32, 16], rect: [0, -16, 32, -2], yardSide: 0, wall: 0x9a6a4a, height: 9, trailers: [0xeeeeea, 0xb03a2e, 0x2d5f9a, 0, 0x8a8f94, 0xeeeeea] }, g, s, rnd));
    const kinds: [string, (b: Batch) => void][] = [["sedan", (b) => carModel(b, "sedan")], ["hatch", (b) => carModel(b, "hatch")], ["wagon", (b) => carModel(b, "wagon")], ["suv", (b) => carModel(b, "suv")], ["pickup", (b) => carModel(b, "pickup")], ["van", (b) => carModel(b, "van")], ["bus", busBody], ["icecream", (b) => iceCreamTruck(b)], ["cablecar", cableCarBody]];
    kinds.forEach(([, f], i) => { const m = s.mark(); f(s); s.transformFrom(m, { ox: -40 + i * 7, oz: 30, rot: 0 }); });
    g.box(0, -0.05, 5, 140, 0.1, 80, 0x55585c);
    const gm = g.build(ctx.mats.solid), sm = s.build(ctx.mats.facade()); if (gm) root.add(gm); if (sm) root.add(sm);
    return { root, focus: new THREE.Vector3(0, 1, 5), size: 50, views: {
      wide: vmView(-5, 45, 75, -5, 0, 5, 40), park: vmView(-40, 16, 30, -40, 0, 0, 40), lot: vmView(-8, 12, 22, -8, 0, 0, 40),
      yard: vmView(30, 10, 34, 30, 1.5, 4, 40), yardlow: vmView(4, 2.2, 24, 20, 1.8, 3, 40), traffic: vmView(-12, 6, 46, -12, 1, 30, 46), under: vmView(8, 1.4, 8, 18, 1.2, -1, 46), parkclose: vmView(-46, 4, 14, -40, 0.6, 4, 44) } };
  },
};


// The docks subject lays out dock sites (docksite.ts) from the catalogue's own layouts in a row: two deep industrial yards
// (their parked trailers) and two shallow downtown docks whose looks park another firm's box truck.
const VM_DEEP: DockLayout = { kind: "dock", side: 0, deep: true, edge: 22.5, wall: 24.5, a0: 11.5, a1: 48.5, bays: [13.56, 17.67, 21.78, 25.89, 30, 34.11, 38.22, 42.33, 46.44], active: 0, activeBox: 4, stair: "end", look: 0.7867 };
const VM_SHALLOW: DockLayout = { kind: "dock", side: 0, deep: false, edge: 12, wall: 14, a0: 11.5, a1: 29.5, bays: [13.3, 16.9, 20.5, 24.1, 27.7], active: 0, activeBox: 0, stair: "end", look: 0.5 };
const vmDocks: Subject = {
  about: "dock sites (docksite.ts): two deep yards with parked trailers, two shallow docks with a parked box truck; cam=d0..d3 (yard), c0..c3 (close, low), f0..f3",
  make(ctx) {
    const root = new THREE.Group(), g = new Batch(), s = new Batch(), views: Record<string, View> = {}, stalls: StallPose[] = [], kit = vmKit();
    // (These shallow looks park a box truck in their unused bays: docksite.ts lr(500 + i) < 0.3.)
    const shallow: number[] = [];
    for (let k = 1; shallow.length < 2 && k < 500; k++) {
      const look = k / 997, lr = (salt: number) => hash2(Math.floor(look * 1e6), salt, 0x77, 0);
      if ([3, 4].filter((i) => lr(500 + i) < 0.3).length === 2) shallow.push(look);
    }
    const docks: [DockLayout, string][] = [[VM_DEEP, "industrial"], [{ ...VM_DEEP, look: 0.1495 }, "industrial"], [{ ...VM_SHALLOW, look: shallow[0] }, "downtown"], [{ ...VM_SHALLOW, look: shallow[1] }, "downtown"]];
    docks.forEach(([L, d], i) => {
      const ox = i * 90, m0 = g.mark(), m1 = s.mark();
      const own: StallPose[] = [];
      buildDockSite(g, s, L, d as "industrial", 0, mulberry32(11 + i), [], null, own);
      for (const st of own) stalls.push({ ...st, x: st.x + ox });
      g.transformFrom(m0, { ox, oz: 0, rot: 0 }); s.transformFrom(m1, { ox, oz: 0, rot: 0 });
      const mid = (L.a0 + L.a1) / 2, [ex, ez] = frontPt(0, mid, -16), [ax, az] = frontPt(0, mid, L.edge - 5);
      views[`d${i}`] = vmView(ex + ox, 9, ez, ax + ox, 1.5, az, 50);
      const [cx, cz] = L.deep ? frontPt(0, L.a1 - 16, L.edge - 20) : frontPt(0, L.a1 + 9, L.edge - 6), [tx, tz] = L.deep ? frontPt(0, L.a1 - 4, L.edge - 8) : frontPt(0, L.a1 - 3, L.edge - 3);
      views[`c${i}`] = vmView(cx + ox, 2.0, cz, tx + ox, 1.4, tz, 50);
      const [fx, fz] = frontPt(0, L.a1 - 1, L.edge - 20), [gx, gz] = frontPt(0, L.a1 - 4, L.edge - 4);
      views[`f${i}`] = vmView(fx + ox, 2.4, fz, gx + ox, 1.6, gz, 46);
    });
    const gm = g.build(ctx.mats.solid), sm = s.build(ctx.mats.facade()); if (gm) root.add(gm); if (sm) root.add(sm);
    const fleet = new FleetBaker(kit).build(stalls); if (fleet) root.add(fleet);
    return { root, ...vmBounds(root), views, frame() { kit.paintLiveries(); } };
  },
};


// vmFairParks shows the fair town's car parks three ways, side by side (x = -45, 0, 45): the box cars the city drew
// before (three boxes each), the shared parked cars (cars.ts), and its own concept cars (fair-vehicles.ts, as it parks them now),
// each in one of Futura's own car parks (13 by 11, three cars) and in a full one (26 by 22).
const vmFairParks: Subject = {
  about: "the fair town's car parks three ways: the old box cars, shared cars, concept cars; cam=all|a|b|c (each column)|ca|cb|cc (close)|la|lb|lc (low, the wheels)",
  make(ctx) {
    // (The fair's style holds while its car parks are drawn, and the one before it returns after, so later subjects keep theirs.)
    const style = CS, build = CT;
    setCityStyle(STYLE_FAIR, FAIR_BUILD);
    const root = new THREE.Group(), g = new Batch(), s = new Batch();
    const boxes: ParkCar = (b, _bay, x, y, z, yaw, cc) => {
      const back = yaw > 0 ? 1 : -1, cz = z, y0 = y - 0.02 - CURB_H;
      b.box(x, y0 + CURB_H + 0.62, cz, 1.8, 0.75, 4.3, cc); b.box(x, y0 + CURB_H + 1.25, cz - 0.2 * back, 1.6, 0.55, 2.2, cc); b.box(x, y0 + CURB_H + 1.25, cz - 0.2 * back, 1.62, 0.4, 1.4, 0x2a3440);
    };
    const real: Recipe = { k: "carPark", w: 13, d: 11, cars: [12106946, 2763824, 9051682, 0] };
    const full: Recipe = { k: "carPark", w: 26, d: 22, cars: [0xb22222, 0x1f4fa0, 0xe8e8e8, 0, 0x222428, 0xd4a017, 0x2e7d4f, 0, 0x8a3fa0, 0x7a7f86, 0x1f4fa0, 0xe8e8e8, 0xb22222, 0, 0x2e7d4f, 0xd4a017, 0x222428, 0x7a7f86, 0xe8e8e8, 0, 0x1f4fa0, 0xb22222, 0x8a3fa0, 0, 0x2e7d4f, 0xd4a017, 0xe8e8e8, 0x222428, 0, 0x1f4fa0] };
    // (B and C are drawn as the cities draw them, by the shared drawer and by the fair town's own, FAIR_BUILD.draws.)
    const drawers = [(R: Recipe) => DRAW.carPark({ ...R, park: boxes }, g, s, Math.random), (R: Recipe) => DRAW.carPark(R, g, s, Math.random), (R: Recipe) => FAIR_BUILD.draws!.carPark!(R, g, s, Math.random)];
    drawers.forEach((draw, i) => {
      for (const [R, oz] of [[real, -12], [full, 10]] as [Recipe, number][]) {
        const m0 = g.mark(), m1 = s.mark();
        draw(R);
        g.transformFrom(m0, { ox: (i - 1) * 45, oz, rot: 0 }); s.transformFrom(m1, { ox: (i - 1) * 45, oz, rot: 0 });
      }
    });
    setCityStyle(style, build);
    g.box(0, -0.05, 0, 160, 0.1, 80, 0x9aa09a);
    const gm = g.build(ctx.mats.solid), sm = s.build(ctx.mats.solid); if (gm) root.add(gm); if (sm) root.add(sm);
    const views: Record<string, View> = { all: vmView(0, 55, 70, 0, 0, 0, 40) };
    ["a", "b", "c"].forEach((k, i) => {
      const x = (i - 1) * 45;
      views[k] = vmView(x, 15, 30, x, 0, 1, 50);
      views["c" + k] = vmView(x - 5, 2.4, -3.5, x + 0.5, 0.8, -12, 46);
      views["l" + k] = vmView(x - 1.5, 0.9, -5.2, x + 2.5, 0.5, -12, 46);
    });
    return { root, focus: new THREE.Vector3(0, 1, 0), size: 40, views };
  },
};

const vmDockTrucks: Subject = {
  about: "the dock box trucks' liveries (docksite.ts DOCK_LIVERIES) in a row, nose out from a warehouse wall; cam=side (three-quarter), far (40 m), front",
  make(ctx) {
    const root = new THREE.Group(), g = new Batch(), s = new Batch(), stalls: StallPose[] = [], kit = vmKit();
    DOCK_LIVERIES.forEach((lv, i) => {
      const x = i * 6;   // (Its rear axle stands at (x, 0) and its nose points to +z, so h = -pi/2.)
      stalls.push({ model: DOCK_TRUCK, x, z: 0, h: -Math.PI / 2, plain: lv.box, cab: lv.cab });
      if (lv.band) dockTruckBand((x0, x1, y0, y1, z0, z1, c) => s.span(Math.min(x - z0, x - z1), y0, x0, Math.max(x - z0, x - z1), y1, x1, c), lv.cab);
    });
    g.box(12, 4, -3.2, 40, 8, 0.5, 0x9ea3a8);   // (This is the warehouse wall behind.)
    g.box(12, -0.05, 10, 120, 0.1, 100, 0x55585c);
    const gm = g.build(ctx.mats.solid), sm = s.build(ctx.mats.solid); if (gm) root.add(gm); if (sm) root.add(sm);
    const fleet = new FleetBaker(kit).build(stalls); if (fleet) root.add(fleet);
    const views: Record<string, View> = { side: vmView(-7, 2.6, 10, 9, 1.4, 0.5, 42), far: vmView(-22, 4, 38, 12, 1.6, 1, 18), front: vmView(12, 2.2, 22, 12, 1.7, 2, 34) };
    return { root, focus: new THREE.Vector3(12, 1.5, 0), size: 30, views, frame() { kit.paintLiveries(); } };
  },
};
export const SUBJECTS_MODELS: Record<string, Subject> = {
  car: vmCar, carlot: vmCarLot, garage: vmGarage, boat: vmBoat, cargoboats: vmCargoBoats, ferry: vmFerry,
  cow: vmCow, ranchhorse: vmRanchHorse, herd: vmHerd, herdwalk: vmHerdWalk, bakedcows: vmBakedCows,
  horse: vmHorse, horserow: vmHorseRow, tractor: vmTractor, orchardstand: vmOrchardStand,
  truck: vmTruck, truckrow: vmTruckRow, whimsydriver: vmWhimsyDriver, carriageclip: vmCarriageClip, carriagefleet: vmCarriageFleet,
  fairride: vmFairRide, fairpeople: vmFairPeople, yards: vmYards, docks: vmDocks, fairparks: vmFairParks, docktrucks: vmDockTrucks,
};
