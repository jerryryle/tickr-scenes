// This test scene shows the pop-up town's people and crew close up, cut from card and jointed at
// brass split pins (city-popup/popup-figures.ts), on the pop-up book's table, lit as the game lights
// its day. Passers-by walk along a pavement, a child and a woman with a dog among them, and two
// stand about; behind the truck the driver checks the clipboard while the mate walks a carton past.
// One shot a second: the walkers side on, from a quarter, edge-on from ahead (a figure there is a
// line), the crew side on and from a quarter. Render it with
//   make tool TOOL=popuppeople SECS=5   -> build/tool/popuppeople/popuppeople.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { carryArms, Character, DRIVER_LOOK, gesturePose, restPose, walkPose, WORKER_LOOK } from "../src/character.ts";
import { Figures } from "../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, standIdle, walkSwing } from "../src/bodies.ts";
import type { Body } from "../src/bodies.ts";
import { PP_PAGE } from "../src/city-popup/popup-buildings-town.ts";
import { applyCraftPaper, PCF } from "../src/city-popup/popup-craft.ts";
import { PFG_DRIVER, PFG_MATE } from "../src/city-popup/popup-figures.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, kit: TruckKit, truck: Truck, first = true, F: Figures;
  let driver: Character, mate: Character, carton: THREE.Mesh;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), hl = new THREE.Vector3(), hr = new THREE.Vector3();
  applyCraftPaper(mat); PCF.on.value = 1;   // (the town's paper, as longday.ts gives the people, the crew and the trucks)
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
      kit = new TruckKit(); truck = new Truck(kit, "box16", null); truck.setPose(-36, 0, 0); scene.add(truck.root);
      driver = new Character(mat, DRIVER_LOOK, false, null, null, null, PFG_DRIVER);
      mate = new Character(mat, WORKER_LOOK, false, null, null, null, PFG_MATE);
      driver.popup = mate.popup = true;
      driver.root.position.set(-41.2, 0, 1.4); driver.root.rotation.y = Math.PI / 2 + 0.3;
      scene.add(driver.root, mate.root);
      const b = new Batch(); b.box(0, 0, 0, 0.42, 0.34, 0.4, 0xc89a64); carton = new THREE.Mesh(b.build(mat)!.geometry, mat); scene.add(carton);
      F = new Figures(scene, mat, 1200); FIG_STYLE.theme = "popup";
    },
    render(ctx, f) {
      if (first) { captureCanvasClass(ctx); kit.paintLiveries(); truck.popupCard(1); truck.rearDoor = 1; truck.update(0); first = false; }
      const shot = Math.floor(f.t), t = f.t;
      // The crew: the driver at the clipboard, the mate walking a carton to and fro beside the truck.
      driver.apply(gesturePose("clipboard", t, restPose()));
      const mx = -44.8 + 1.2 * Math.sin(t * 0.5), dir = Math.cos(t * 0.5) >= 0 ? 1 : -1;
      mate.root.position.set(mx, 0, -0.2); mate.root.rotation.y = dir > 0 ? 0 : Math.PI;
      mate.apply(carryArms(walkPose(Math.abs(mx) / 1.6, restPose(), false)));
      mate.root.updateMatrixWorld(true); mate.handL.getWorldPosition(hl); mate.handR.getWorldPosition(hr);
      carton.position.copy(hl).add(hr).multiplyScalar(0.5); carton.position.y += 0.08; carton.rotation.y = mate.root.rotation.y;
      // Passers-by, walking both ways along the pavement at z 4; a woman walking her dog; two standing.
      F.begin();
      for (let i = 0; i < 8; i++) {
        const way = i % 2 ? -1 : 1, x = way * (((t * 1.25 + i * 2.3) % 18) - 9), phase = t * 1.25 + i, sw = walkSwing(phase), c = (n: number[]) => n[(i * 5 + 3) % n.length];
        const body: Body = { x, z: 4 + (i % 2) * 0.9, y: 0, yaw: way > 0 ? 0 : Math.PI, legs: sw.legs, arms: sw.arms, shirt: c(SHIRTS) + i, pants: c(PANTS), skin: c(SKINS), hair: c(HAIRS), s: i === 3 ? 0.62 : 1 };
        body.y = sw.bob;
        F.person(body);
        if (i === 4) F.dog({ x: x + 1.2 * way, z: 4.4, y: 0, yaw: body.yaw, phase, color: 0x8a5a2a });
      }
      for (let i = 0; i < 2; i++) { const body: Body = { x: -2 + i * 0.9, z: 5.8, y: 0, yaw: -Math.PI / 2 + (i ? 0.6 : -0.4), shirt: 0x123456 * (i + 3), pants: PANTS[i], skin: SKINS[i + 2], hair: HAIRS[i] }; standIdle(body, t, i); F.person(body); }
      F.end_();
      if (shot === 0) { cam.position.set(0, 1.3, 9.5); cam.lookAt(0, 0.9, 4.5); }
      else if (shot === 1) { cam.position.set(4, 2.2, 9.5); cam.lookAt(0, 0.9, 4.5); }
      else if (shot === 2) { cam.position.set(12, 1.2, 4.4); cam.lookAt(0, 0.9, 4.4); }
      else if (shot === 3) { cam.position.set(-43, 1.2, 4.6); cam.lookAt(-43, 1.0, 0.6); }
      else { cam.position.set(-40, 2.0, 3.6); cam.lookAt(-43, 1.0, 0.6); }
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
