// This test scene shows every truck model as the pop-up town folds it (truck.ts Truck.popupCard), on
// the pop-up book's table, lit as the game lights its day: three shots a model, one a second. The
// first is from its kerb side's front quarter, the second from its street side's rear quarter, both
// shut; the third is from its kerb side's rear quarter with its back open, its box's flaps folded
// down. Render it with
//   make tool TOOL=popuptrucks SECS=15   -> build/tool/popuptrucks/popuptrucks.png
import * as THREE from "three@0.187.0";
import { captureCanvasClass } from "../src/canvas.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { PP_PAGE } from "../src/city-popup/popup-buildings-town.ts";
import { PCF } from "../src/city-popup/popup-craft.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const PTK_MODELS: TruckModel[] = ["box16", "box26", "reefer", "tractor", "flatbed"];
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, kit: TruckKit, first = true;
  const trucks: Truck[] = [];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6ff);
      cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.3, 400);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
      scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2.0), sun);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 200), new THREE.MeshLambertMaterial({ color: PP_PAGE.table }));
      ground.rotation.x = -Math.PI / 2; scene.add(ground);
      kit = new TruckKit(); PCF.on.value = 1;   // (the town's paper on the kit's paint: popup-craft.ts)
      PTK_MODELS.forEach((m, i) => { const t = new Truck(kit, m, null); t.setPose(-40 * i, 0, 0); scene.add(t.root); trucks.push(t); });
    },
    render(ctx, f) {
      if (first) { captureCanvasClass(ctx); kit.paintLiveries(); for (const t of trucks) t.popupCard(1); first = false; }
      const shot = Math.floor(f.t), i = Math.floor(shot / 3) % PTK_MODELS.length, view = shot % 3, x = -40 * i, t = trucks[i];
      const open = view === 2 ? 1 : 0, long = PTK_MODELS[i] === "tractor" ? 1.6 : 1;
      t.rearDoor = open; t.trailerLeafL = open; t.trailerLeafR = open; t.update(0);
      if (view === 0) { cam.position.set(x + 9 * long, 2.6 * long, 11 * long); cam.lookAt(x + 0.5, 1.6, 0); }
      else if (view === 1) { cam.position.set(x - 10 * long, 2.6 * long, -11 * long); cam.lookAt(x - 2 * (long - 1) * 3, 1.6, 0); }
      else { cam.position.set(x - 9 * long, 3.4 * long, 10 * long); cam.lookAt(x - 2 * (long - 1) * 3, 1.6, 0); }
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
