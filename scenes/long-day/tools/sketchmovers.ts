// This test scene shows the sketch city's movers close up, drawn as the city draws them (sketch.ts):
// the truck in ink, each of its own vehicles running down a street, and its goods in rows. One
// subject a second; a clip shows them moving. Render it with
//   make tool TOOL=sketchmovers SECS=14   -> build/tool/sketchmovers/sketchmovers.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { applySketchTone, InkBatch, SK, Sketch, skFillMaterial, sketchDrawing } from "../src/sketch.ts";
import { SK_PAPER } from "../src/city-sketch/sketch-style.ts";
import { skRigs } from "../src/city-sketch/sketch-vehicles.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { INK_CARGO } from "../src/cargo.ts";
import { Character, DRIVER_LOOK, restPose, SK_DRIVER, SK_MATE, walkPose, WORKER_LOOK } from "../src/character.ts";
import { Figures } from "../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, walkSwing } from "../src/bodies.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const MV_Y0 = 0;
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sketch: Sketch, kit: TruckKit, truck: Truck, first = true, F: Figures, crew: Character[] = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); applySketchTone(mat);
  const rigs = skRigs(), rigMeshes: THREE.Mesh[][] = [], poses = Array.from({ length: 24 }, () => new THREE.Matrix4()), base = new THREE.Matrix4();
  const goods = [...INK_CARGO];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.3, 400);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2), new THREE.DirectionalLight(0xffffff, 2));
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 200), new THREE.MeshBasicMaterial({ color: SK_PAPER }));
      ground.rotation.x = -Math.PI / 2; scene.add(ground);
      const k = new InkBatch(); k.seg(-50, 0.01, -3, 400, 0.01, -3); k.seg(-50, 0.01, 3, 400, 0.01, 3); scene.add(k.build()!);
      for (const rig of rigs) {
        rigMeshes.push(rig.parts.map((build) => { const b = new Batch(); build(b); const m = b.build(mat)!; m.matrixAutoUpdate = false; scene.add(m); return m; }));
      }
      kit = new TruckKit(); truck = new Truck(kit, "box26", null); truck.root.position.set(-30, 0, 0); scene.add(truck.root);
      const gb = new Batch();
      goods.forEach((id, i) => CARGO_MODELS[id]?.build(gb, 600 + (i % 8) * 1.8, MV_Y0, Math.floor(i / 8) * 2.2, 0));
      scene.add(gb.build(mat)!);
      // The crew beside the truck, and passers-by walking along the pavement past them.
      crew = [new Character(mat, DRIVER_LOOK, false, null, null, SK_DRIVER), new Character(mat, WORKER_LOOK, false, null, null, SK_MATE)];
      crew.forEach((c, i) => { c.sketch = true; c.root.position.set(-33 + i * 1.6, 0, -2.2); c.root.rotation.y = -Math.PI / 2 + 0.4; scene.add(c.root); });
      F = new Figures(scene, mat, 400); FIG_STYLE.theme = "sketch";
      sketch = new Sketch(sys.width, sys.height); sketch.weight = 1; SK.tone.value = 1;
      void skFillMaterial;
    },
    render(ctx, f) {
      if (first) { captureCanvasClass(ctx); kit.paintLiveries(); truck.sketchLines(1); first = false; }
      const shot = Math.floor(f.t), t = f.t;
      // Each rig drives down its own street (z 0, x from its own start), at its walking pace.
      rigs.forEach((rig, i) => {
        const v = Math.min(rig.vmax, 4), x0 = 40 * (i + 1), odo = t * v;
        rig.pose({ odo, v, t, seed: i }, poses);
        base.makeTranslation(x0 + odo, MV_Y0, 0);
        rigMeshes[i].forEach((m, p) => m.matrix.multiplyMatrices(base, poses[p]));
      });
      crew.forEach((c, i) => c.apply(i ? walkPose(t * 1.6, restPose()) : restPose()));
      F.begin();
      for (let i = 0; i < 6; i++) {
        const x = -40 + ((t * 1.3 + i * 3.1) % 18), sw = walkSwing(t * 5 + i), c = (n: number[]) => n[(i * 7) % n.length];
        F.person({ x, z: -4.2 - (i % 2) * 0.9, y: 0, yaw: 0, legs: sw.legs, arms: sw.arms, shirt: c(SHIRTS), pants: c(PANTS), skin: c(SKINS), hair: c(HAIRS), s: i === 3 ? 0.65 : 1 });
      }
      F.end_();
      if (shot === 0) { cam.position.set(-24, 3.2, -9); cam.lookAt(-30, 1.6, 0); }
      else if (shot === rigs.length + 4) { cam.position.set(-19.5, 2.6, -8.5); cam.lookAt(-24.5, 1.7, 0); }
      else if (shot === rigs.length + 3) { cam.position.set(-32, 1.6, -9); cam.lookAt(-34, 1.0, -2.5); }
      else if (shot <= rigs.length) { const i = shot - 1, rig = rigs[i], x = 40 * (i + 1) + t * Math.min(rig.vmax, 4); const d = Math.max(5, rig.len * 1.4); cam.position.set(x + d * 0.5, 1.8, -d); cam.lookAt(x, 0.9, 0); }
      else { const row = shot - rigs.length - 1; cam.position.set(604, 1.6, row * 2.2 - 3.2); cam.lookAt(604, 0.3, row * 2.2); }
      cam.updateProjectionMatrix();
      sketchDrawing(t);
      r.setRenderTarget(sketch.target); r.setClearColor(SK_PAPER, 1); r.clear(); r.render(scene, cam);
      sketch.finish(r, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
