// This test scene lays out the pop-up city's goods (cargo.ts POP_CARGO, cargomodels.ts) on the
// pop-up book's table, lit as the game lights its day, and shows them one shot a second, so their
// look can be judged. The first shot shows the first rows from about as far as the game's camera
// stands; each shot after it shows a row of two goods close up, each beside a second variant of
// itself. Render it with
//   make tool TOOL=popupgoods SECS=11   -> build/tool/popupgoods/popupgoods.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { POP_CARGO } from "../src/cargo.ts";
import { PP_PAGE } from "../src/city-popup/popup-buildings-town.ts";
import { applyCraftPaper, PCF } from "../src/city-popup/popup-craft.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const PGS_COLS = 2, PGS_STEP = 2.8, PGS_ROW = 6, PGS_VAR = 1.3;
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera;
  const goods = [...POP_CARGO], rows = Math.ceil(goods.length / PGS_COLS);
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6ff);
      cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.1, 400);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
      scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2.0), sun);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new Batch();
      applyCraftPaper(mat); PCF.on.value = 1;   // (the town's paper, as longday.ts gives the crew's loads)
      b.box(0, -0.05, 0, 200, 0.1, 200, PP_PAGE.table);
      // (Good k in row k / PGS_COLS, column k % PGS_COLS, the rows going away from the camera: its first
      // variant at x, its second PGS_VAR to its right.)
      goods.forEach((id, k) => {
        const x = (k % PGS_COLS) * PGS_STEP, z = -Math.floor(k / PGS_COLS) * PGS_ROW;
        CARGO_MODELS[id].build(b, x, 0, z, 0);
        CARGO_MODELS[id].build(b, x + PGS_VAR, 0, z, 1);
      });
      scene.add(b.build(mat)!);
    },
    render(ctx, f) {
      const shot = Math.floor(f.t), cx = ((PGS_COLS - 1) * PGS_STEP + PGS_VAR) / 2;
      if (shot === 0) { cam.position.set(cx, 5, 12); cam.lookAt(cx, 0.3, -3); }
      else { const z = -(Math.min(shot, rows) - 1) * PGS_ROW; cam.position.set(cx, 1.1, z + 3.2); cam.lookAt(cx, 0.28, z); }
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
