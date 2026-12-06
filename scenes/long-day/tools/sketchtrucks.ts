// This test scene shows every truck model as the sketch city draws it (truck.ts Truck.sketchLines),
// through the sketch's pass (sketch.ts): one model a second, the even seconds from its kerb side's
// front quarter, the odd ones from its street side's rear quarter. Render it with
//   make tool TOOL=sketchtrucks SECS=10   -> build/tool/sketchtrucks/
import * as THREE from "three@0.187.0";
import { captureCanvasClass } from "../src/canvas.ts";
import { InkBatch, SK, Sketch, sketchDrawing } from "../src/sketch.ts";
import { SK_PAPER } from "../src/city-sketch/sketch-style.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const ST_MODELS: TruckModel[] = ["box16", "box26", "reefer", "tractor", "flatbed"];
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sketch: Sketch, kit: TruckKit, first = true;
  const trucks: Truck[] = [];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.3, 400);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2), new THREE.DirectionalLight(0xffffff, 2));
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 200), new THREE.MeshBasicMaterial({ color: SK_PAPER }));
      ground.rotation.x = -Math.PI / 2; scene.add(ground);
      const k = new InkBatch(); k.seg(-200, 0.01, -3, 50, 0.01, -3); k.seg(-200, 0.01, 3, 50, 0.01, 3); scene.add(k.build()!);
      kit = new TruckKit();
      ST_MODELS.forEach((m, i) => { const t = new Truck(kit, m, null); t.root.position.set(-40 * i, 0, 0); scene.add(t.root); trucks.push(t); });
      sketch = new Sketch(sys.width, sys.height); sketch.weight = 1; SK.tone.value = 1;
    },
    render(ctx, f) {
      if (first) { captureCanvasClass(ctx); kit.paintLiveries(); for (const t of trucks) t.sketchLines(1); first = false; }
      const shot = Math.floor(f.t), i = Math.floor(shot / 2) % ST_MODELS.length, x = -40 * i, far = shot % 2;
      if (!far) { cam.position.set(x + 9, 2.6, 11); cam.lookAt(x + 0.5, 1.6, 0); } else { cam.position.set(x - 10, 2.6, -11); cam.lookAt(x, 1.6, 0); }
      cam.updateProjectionMatrix();
      sketchDrawing(f.t);
      r.setRenderTarget(sketch.target); r.setClearColor(SK_PAPER, 1); r.clear(); r.render(scene, cam);
      sketch.finish(r, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
