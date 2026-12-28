// The viewer's pop-up city cast (tools/view.ts), on the pop-up book's table: its trucks folded from card (truck.ts
// Truck.popupCard), its people and crew (city-popup/popup-figures.ts) and its traffic (city-popup/popup-vehicles.ts).
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import type { TruckModel } from "../../src/truckspec.ts";
import { carryArms, Character, DRIVER_LOOK, gesturePose, restPose, walkPose, WORKER_LOOK } from "../../src/character.ts";
import { Figures } from "../../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, standIdle, walkSwing } from "../../src/bodies.ts";
import type { Body } from "../../src/bodies.ts";
import { PP_PAGE } from "../../src/city-popup/popup-buildings-town.ts";
import { applyCraftPaper, PCF, PCF_TINT_EDGE } from "../../src/city-popup/popup-craft.ts";
import { PFG_DRIVER, PFG_MATE } from "../../src/city-popup/popup-figures.ts";
import { pcarRigs } from "../../src/city-popup/popup-vehicles.ts";
import type { Subject, View } from "./subject.ts";

const VQ_SKY = 0xcfe6ff, VQ_LANE = 4.5, VQ_V = 3;
let vqKit: TruckKit | null = null;
// (The town's paper, as longday.ts gives its people, crew, loads and traffic: popup-craft.ts.)
const vqPaper = () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); applyCraftPaper(m); return m; };
const vqTable = () => { const b = new Batch(); b.box(0, -0.05, 0, 1000, 0.1, 200, PP_PAGE.table); return b.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!; };
const vqView = (eye: View["eye"], at: View["at"]): View => ({ eye, at, fov: 30 });
export const SUBJECTS_POPUPCAST: Record<string, Subject> = {
  popuptruck: {
    about: "a truck as the pop-up town folds it: model=, open=1 its back open, its box's flaps folded down; cam=front|rear|back",
    make(_ctx, p) {
      const model = (p.model ?? "box26") as TruckModel, root = new THREE.Group(), kit = vqKit ??= new TruckKit(), t = new Truck(kit, model, null), long = model === "tractor" ? 1.6 : 1, x = -6 * (long - 1);
      t.rearDoor = t.trailerLeafL = t.trailerLeafR = p.open === "1" ? 1 : 0; root.add(vqTable(), t.root);
      return {
        root, focus: new THREE.Vector3(0, 1.6, 0), size: 5 * long, ground: false, sky: VQ_SKY,
        frame() { PCF.on.value = 1; kit.paintLiveries(); t.popupCard(1); t.update(0); },
        views: { front: vqView([9 * long, 2.6 * long, 11 * long], [0.5, 1.6, 0]), rear: vqView([-10 * long, 2.6 * long, -11 * long], [x, 1.6, 0]), back: vqView([-9 * long, 3.4 * long, 10 * long], [x, 1.6, 0]) },
      };
    },
  },
  popupfolk: {
    about: "the pop-up town's people jointed at split pins: passers-by, one with a dog, two standing about, and the crew behind a truck; cam=side|quarter|edge (a figure edge-on is a line)|crew|crewquarter",
    make() {
      const root = new THREE.Group(), mat = vqPaper(), kit = vqKit ??= new TruckKit(), truck = new Truck(kit, "box16", null), hl = new THREE.Vector3(), hr = new THREE.Vector3(), b = new Batch();
      truck.setPose(-36, 0, 0); truck.rearDoor = 1;
      const driver = new Character(mat, DRIVER_LOOK, false, null, null, null, PFG_DRIVER), mate = new Character(mat, WORKER_LOOK, false, null, null, null, PFG_MATE);
      driver.popup = mate.popup = true; driver.root.position.set(-41.2, 0, 1.4); driver.root.rotation.y = Math.PI / 2 + 0.3;
      b.box(0, 0, 0, 0.42, 0.34, 0.4, 0xc89a64); const carton = b.build(mat)!;
      root.add(vqTable(), truck.root, driver.root, mate.root, carton);
      const F = new Figures(root as unknown as THREE.Scene, mat, 1200), of = (n: number[], i: number) => n[(i * 5 + 3) % n.length];
      return {
        root, focus: new THREE.Vector3(0, 0.9, 4.5), size: 4, ground: false, sky: VQ_SKY,
        frame(t) {
          PCF.on.value = 1; FIG_STYLE.theme = "popup"; kit.paintLiveries(); truck.popupCard(1); truck.update(0);
          // The driver is at the clipboard, and the mate walks a carton to and fro beside the truck.
          driver.apply(gesturePose("clipboard", t, restPose()));
          const mx = -44.8 + 1.2 * Math.sin(t * 0.5);
          mate.root.position.set(mx, 0, -0.2); mate.root.rotation.y = Math.cos(t * 0.5) >= 0 ? 0 : Math.PI;
          mate.apply(carryArms(walkPose(Math.abs(mx) / 1.6, restPose(), false)));
          mate.root.updateMatrixWorld(true); mate.handL.getWorldPosition(hl); mate.handR.getWorldPosition(hr);
          carton.position.copy(hl).add(hr).multiplyScalar(0.5); carton.position.y += 0.08; carton.rotation.y = mate.root.rotation.y;
          F.begin();
          for (let i = 0; i < 8; i++) {
            const way = i % 2 ? -1 : 1, x = way * (((t * 1.25 + i * 2.3) % 18) - 9), phase = t * 1.25 + i, sw = walkSwing(phase), yaw = way > 0 ? 0 : Math.PI;
            F.person({ x, z: 4 + (i % 2) * 0.9, y: sw.bob, yaw, legs: sw.legs, arms: sw.arms, shirt: of(SHIRTS, i) + i, pants: of(PANTS, i), skin: of(SKINS, i), hair: of(HAIRS, i), s: i === 3 ? 0.62 : 1 });
            if (i === 4) F.dog({ x: x + 1.2 * way, z: 4.4, y: 0, yaw, phase, color: 0x8a5a2a });
          }
          for (let i = 0; i < 2; i++) { const body: Body = { x: -2 + i * 0.9, z: 5.8, y: 0, yaw: -Math.PI / 2 + (i ? 0.6 : -0.4), shirt: 0x123456 * (i + 3), pants: PANTS[i], skin: SKINS[i + 2], hair: HAIRS[i] }; standIdle(body, t, i); F.person(body); }
          F.end_();
        },
        views: { side: vqView([0, 1.3, 9.5], [0, 0.9, 4.5]), quarter: vqView([4, 2.2, 9.5], [0, 0.9, 4.5]), edge: vqView([12, 1.2, 4.4], [0, 0.9, 4.4]), crew: vqView([-43, 1.2, 4.6], [-43, 1, 0.6]), crewquarter: vqView([-40, 2, 3.6], [-43, 1, 0.6]) },
      };
    },
  },
  popupcars: {
    about: "the pop-up town's traffic driving down lanes side by side at a walking pace, the bus bent back and forth: only= one vehicle's number, from 0, close; cam=all|above|far",
    make(_ctx, p) {
      const root = new THREE.Group(), mat = vqPaper(), rigs = pcarRigs(), poses = Array.from({ length: 24 }, () => new THREE.Matrix4()), base = new THREE.Matrix4(), e = new THREE.Color(PCF_TINT_EDGE), only = p.only === undefined ? -1 : Number(p.only);
      if (only >= rigs.length) throw new Error(`popupcars: the vehicles are 0 to ${rigs.length - 1}`);
      root.add(vqTable());
      const meshes = rigs.map((rig, i) => rig.parts.map((build, k) => {
        const b = new Batch(); build(b); const m = b.build(mat)!;
        // (As traffic paints them: part 0's pure white in the rig's first tint, and its white's cut edge dyed with it, popup-craft.ts PCF_TINT_EDGE.)
        if (k === 0) {
          const C = m.geometry.getAttribute("color"), c = new THREE.Color(rig.colors[0]), near = (v: number, q: THREE.Color, d: number) => Math.abs(C.getX(v) - q.r) < d && Math.abs(C.getY(v) - q.g) < d && Math.abs(C.getZ(v) - q.b) < d, white = new THREE.Color(1, 1, 1);
          for (let v = 0; v < C.count; v++) if (near(v, white, 0.001)) C.setXYZ(v, c.r, c.g, c.b); else if (near(v, e, 0.002)) C.setXYZ(v, c.r * e.r, c.g * e.g, c.b * e.b);
        }
        m.matrixAutoUpdate = false; m.visible = only < 0 || only === i; root.add(m); return m;
      }));
      const mid = (rigs.length - 1) * VQ_LANE / 2, d = only < 0 ? 0 : Math.max(5.5, rigs[only].len * 1.3);
      return {
        root, focus: new THREE.Vector3(0, 1, mid), size: 12, ground: false, sky: 0xcfe0ea,
        frame(t) {
          PCF.on.value = 1;
          rigs.forEach((rig, i) => { rig.pose({ odo: t * VQ_V, v: VQ_V, t, seed: i, k: 0.12 * Math.sin(t * 1.3) }, poses); base.makeTranslation(0, 0, i * VQ_LANE); meshes[i].forEach((m, k) => m.matrix.multiplyMatrices(base, poses[k])); });
        },
        views: { all: only < 0 ? vqView([26, 11, -16], [0, 1, mid]) : vqView([d * 0.55, 2, only * VQ_LANE - d], [0, 1.1, only * VQ_LANE]), above: vqView([3, 16, VQ_LANE - 6], [0, 0, VQ_LANE]), far: vqView([-12, 6, (rigs.length + 3) * VQ_LANE], [0, 1, mid]) },
      };
    },
  },
};
