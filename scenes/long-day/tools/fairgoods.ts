// This test scene lays out the fair town's goods (cargo.ts FAIR_CARGO, cargomodels.ts) on pale
// paving, lit as the game lights its day, and shows them one shot a second, so their look can be
// judged. The first shot shows the first rows from about as far as the game's camera
// stands; each shot after it shows a row of two goods close up, each beside a second variant of
// itself. Render it with
//   make tool TOOL=fairgoods SECS=11   -> build/tool/fairgoods/fairgoods.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { FAIR_CARGO } from "../src/cargo.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const FGS_COLS = 2, FGS_STEP = 2.8, FGS_ROW = 6, FGS_VAR = 1.3;
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera;
  const goods = [...FAIR_CARGO], rows = Math.ceil(goods.length / FGS_COLS);
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6ff);
      cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.1, 400);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
      scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2.0), sun);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new Batch();
      b.box(0, -0.05, 0, 200, 0.1, 200, 0xeae6dc);
      // (Good k in row k / FGS_COLS, column k % FGS_COLS, the rows going away from the camera: its first
      // variant at x, its second FGS_VAR to its right.)
      goods.forEach((id, k) => {
        const x = (k % FGS_COLS) * FGS_STEP, z = -Math.floor(k / FGS_COLS) * FGS_ROW;
        CARGO_MODELS[id].build(b, x, 0, z, 0);
        CARGO_MODELS[id].build(b, x + FGS_VAR, 0, z, 1);
      });
      scene.add(b.build(mat)!);
    },
    render(ctx, f) {
      const shot = Math.floor(f.t), cx = ((FGS_COLS - 1) * FGS_STEP + FGS_VAR) / 2;
      if (shot === 0) { cam.position.set(cx, 5, 12); cam.lookAt(cx, 0.3, -3); }
      else { const z = -(Math.min(shot, rows) - 1) * FGS_ROW; cam.position.set(cx, 1.4, z + 4.2); cam.lookAt(cx, 0.5, z); }
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
