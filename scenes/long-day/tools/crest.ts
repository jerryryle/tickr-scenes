// This test scene drives a truck over a country road's hill on its own and films it side on, to
// show how its pitch follows the road's grade. The road is r24 (src_world/roads/road-r24.ts),
// driven from CREST_FROM for CREST_LEN metres at CREST_V m/s and drawn as a ribbon on an
// embankment. Build and render it with
//   make crest [CREST_SECS=14] -> build/crest/crest.mp4
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { RoadGeo, ROAD_DS } from "../src/country.ts";
import type { Pose } from "../src/route.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { ROAD_R24 } from "../src_world/roads/road-r24.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const CREST_FROM: number = 1960, CREST_LEN: number = 270, CREST_V: number = 20;
const CREST_MODEL: TruckModel = "box26";

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, truck: Truck, kit: TruckKit;
  const road = new RoadGeo(ROAD_R24), pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  let last = -1, lastS = CREST_FROM;
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.5, 600);
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-30, 50, -20);
      scene.add(sun, new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 1.8));
      // Each road sample is a slab of asphalt on a grass embankment that reaches below the lowest point.
      const b = new Batch();
      for (let s = CREST_FROM - 120; s < CREST_FROM + CREST_LEN + 120; s += ROAD_DS) {
        const y0 = road.baseAt(s), y1 = road.baseAt(s + ROAD_DS), sm = s + ROAD_DS / 2, ym = (y0 + y1) / 2;
        road.center(sm, pose);
        const pitch = Math.atan((y1 - y0) / ROAD_DS);
        b.boxR(pose.x, ym - 0.05, pose.z, ROAD_DS + 0.05, 0.1, 7, 0x3a3c40, 0, pose.h, pitch);
        b.boxR(pose.x, ym - 0.1 - 4, pose.z, ROAD_DS + 0.05, 8, 9, (Math.floor(s / 10) % 2) ? 0x5f8a3e : 0x557d38, 0, pose.h, pitch);
      }
      scene.add(b.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!);
      kit = new TruckKit(); truck = new Truck(kit, CREST_MODEL, null); scene.add(truck.root);
    },
    render(ctx, f) {
      if (last < 0) { captureCanvasClass(ctx); kit.paintLiveries(); }
      const dt = last < 0 ? 0 : Math.max(0, f.t - last); last = f.t;
      const s = CREST_FROM + Math.min(f.t * CREST_V, CREST_LEN), wb = truck.wheelbase;
      const moved = s - lastS; lastS = s;
      road.center(s, pose);
      truck.follow(pose.x, pose.z, pose.h, pose.k, moved);
      truck.setGrade(road.baseAt(s), (road.baseAt(s + wb) - road.baseAt(s)) / wb);
      truck.speed = dt > 0 ? moved / dt : 0; truck.update(dt);
      // The camera stands 26 m out on the truck's left, a little above its middle, and follows it.
      const mx = pose.x + Math.cos(pose.h) * wb / 2, mz = pose.z - Math.sin(pose.h) * wb / 2, my = road.baseAt(s + wb / 2) + 1.6;
      cam.position.set(mx - Math.sin(pose.h) * 26, my + 1.0, mz - Math.cos(pose.h) * 26);
      cam.lookAt(mx, my, mz); cam.updateProjectionMatrix();
      r.setClearColor(0x9cc3e6); r.render(scene, cam); ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
