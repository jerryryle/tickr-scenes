// This test scene shows the pop-up town's traffic (src/city-popup/popup-vehicles.ts) close up. The
// seven vehicles drive side by side down parallel lanes at a walking pace, each posed as traffic
// poses it; the bus is bent back and forth as if through a run of turns. The first second shows them
// all, then one vehicle a second, then the bus from above, then all of them from the far side. Render it with
//   make tool TOOL=popupmovers SECS=10  -> build/tool/popupmovers/popupmovers.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { pcarRigs } from "../src/city-popup/popup-vehicles.ts";
import { applyCraftPaper, PCF, PCF_TINT_EDGE } from "../src/city-popup/popup-craft.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const PCAR_LANE = 4.5, PCAR_V = 3;
export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, first = true;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); applyCraftPaper(mat); PCF.on.value = 1;   // (the town's paper, as longday.ts gives the traffic)
  const rigs = pcarRigs(), meshes: THREE.Mesh[][] = [], poses = Array.from({ length: 24 }, () => new THREE.Matrix4()), base = new THREE.Matrix4();
  const tints = rigs.map((rig) => rig.colors[0]);
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe0ea);
      cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.3, 400);
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-4, 10, -6);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.6), sun);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 200), new THREE.MeshBasicMaterial({ color: 0xd8cbb0 }));
      ground.rotation.x = -Math.PI / 2; scene.add(ground);
      rigs.forEach((rig, i) => {
        // (Built as traffic builds them, with part 0's pure white painted the rig's first tint and its
        // white's cut edge that tint dyed, as the shader does: popup-craft.ts PCF_TINT_EDGE.)
        const e = new THREE.Color(PCF_TINT_EDGE);
        meshes.push(rig.parts.map((build, p) => {
          const b = new Batch(); build(b); const m = b.build(mat)!;
          if (p === 0) {
            const C = m.geometry.getAttribute("color"), c = new THREE.Color(tints[i]);
            for (let v = 0; v < C.count; v++) {
              if (C.getX(v) > 0.999 && C.getY(v) > 0.999 && C.getZ(v) > 0.999) C.setXYZ(v, c.r, c.g, c.b);
              else if (Math.abs(C.getX(v) - e.r) < 0.002 && Math.abs(C.getY(v) - e.g) < 0.002 && Math.abs(C.getZ(v) - e.b) < 0.002) C.setXYZ(v, c.r * e.r, c.g * e.g, c.b * e.b);
            }
          }
          m.matrixAutoUpdate = false; scene.add(m); return m;
        }));
      });
    },
    render(ctx, f) {
      if (first) { captureCanvasClass(ctx); first = false; }
      const t = f.t, shot = Math.floor(t), odo = t * PCAR_V;
      rigs.forEach((rig, i) => {
        rig.pose({ odo, v: PCAR_V, t, seed: i, k: 0.12 * Math.sin(t * 1.3) }, poses);
        base.makeTranslation(odo, 0, i * PCAR_LANE);
        // (A close-up shows its own vehicle alone: the others' lanes are between it and the camera.)
        meshes[i].forEach((m, p) => { m.matrix.multiplyMatrices(base, poses[p]); m.visible = shot < 1 || shot > rigs.length || shot - 1 === i; });
      });
      if (shot === 0) { cam.position.set(odo + 26, 11, -16); cam.lookAt(odo, 1, (rigs.length - 1) * PCAR_LANE / 2); }
      else if (shot <= rigs.length) {
        const i = shot - 1, d = Math.max(5.5, rigs[i].len * 1.3);
        cam.position.set(odo + d * 0.55, 2.0, i * PCAR_LANE - d); cam.lookAt(odo, 1.1, i * PCAR_LANE);
      } else if (shot === rigs.length + 1) { const z = PCAR_LANE; cam.position.set(odo + 3, 16, z - 6); cam.lookAt(odo, 0, z); }
      else { cam.position.set(odo - 12, 6, (rigs.length + 3) * PCAR_LANE); cam.lookAt(odo, 1, (rigs.length - 1) * PCAR_LANE / 2); }
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
