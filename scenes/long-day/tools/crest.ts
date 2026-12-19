// This test scene drives a truck over a country road's hill on its own and films it side on, to
// show how its pitch follows the road's grade. The road is r24 (src_world/roads/road-r24.ts),
// driven from CREST_FROM for CREST_LEN metres at CREST_V m/s and drawn as a ribbon on an
// embankment. Build and render it with
//   make crest [CREST_SECS=14] -> build/crest/crest.mp4
// With CREST_HILL=1 (make crest CREST_HILL=1) it drives a tractor-trailer instead up Millbrook's
// steepest street (HILL_FROM), along a route planned on the town's graph as the journey plans a
// tractor's (wide) and drawn as a ribbon at the route's height (Path.yAt), the truck stood on it as
// longday.ts stands it (Truck.standOn with the town's ground), so the trailer's own pitch over each
// vertical curve shows.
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
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { cityById } from "../src/visits.ts";
import { Path, planRoute } from "../src/route.ts";

const CREST_FROM: number = 1960, CREST_LEN: number = 270, CREST_V: number = 20;
const CREST_MODEL: TruckModel = "box26";
const CREST_HILL: string = "";
// (Millbrook's climb: north along Second Terrace, left up Alder Rise at 19.4%, with Beech Rise its
// steepest street, and right along Third Terrace, each point with its heading.)
const HILL_FROM = [448, 235, Math.PI / 2], HILL_TO = [376, 150, Math.PI / 2];

// The hill route: the town's plan and a path from HILL_FROM to HILL_TO.
function hillPath() {
  const F = fileOf(cityById("brick-millbrook")!), plan = new CityPlan(F.key, cityStyleOf(F)), G = plan.graph;
  const a = G.locate(HILL_FROM[0], HILL_FROM[1], HILL_FROM[2]), b = G.locate(HILL_TO[0], HILL_TO[1], HILL_TO[2]);
  const r = planRoute(G, a.d, a.before, [{ d: b.d, after: G.faceLen(b.d) - b.before }], 6000, (e) => G.drivable(e));
  if (!r) throw new Error("crest: no route up Millbrook's terraces");
  r.wide = true;
  return { plan, path: new Path(G, r) };
}

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, truck: Truck, kit: TruckKit;
  const road = new RoadGeo(ROAD_R24), pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  let last = -1, lastS = CREST_FROM;
  let hill: ReturnType<typeof hillPath> | null = null;
  return {
    setup() {
      if (CREST_HILL) { hill = hillPath(); lastS = 0; }
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, sys.width / sys.height, 0.5, 600);
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-30, 50, -20);
      scene.add(sun, new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 1.8));
      // Each road sample is a slab of asphalt on a grass embankment that reaches below the lowest point.
      const b = new Batch();
      for (let s = CREST_FROM - 120; !hill && s < CREST_FROM + CREST_LEN + 120; s += ROAD_DS) {
        const y0 = road.baseAt(s), y1 = road.baseAt(s + ROAD_DS), sm = s + ROAD_DS / 2, ym = (y0 + y1) / 2;
        road.center(sm, pose);
        const pitch = Math.atan((y1 - y0) / ROAD_DS);
        b.boxR(pose.x, ym - 0.05, pose.z, ROAD_DS + 0.05, 0.1, 7, 0x3a3c40, 0, pose.h, pitch);
        b.boxR(pose.x, ym - 0.1 - 4, pose.z, ROAD_DS + 0.05, 8, 9, (Math.floor(s / 10) % 2) ? 0x5f8a3e : 0x557d38, 0, pose.h, pitch);
      }
      if (hill) {
        // The route's ribbon, a metre a slab, on a bank 10 m deep.
        const P = hill.path;
        for (let s = 0; s < P.length; s += 1) {
          const y0 = P.yAt(s), y1 = P.yAt(Math.min(s + 1, P.length));
          P.eval(s + 0.5, pose);
          const pitch = Math.atan(y1 - y0);
          b.boxR(pose.x, (y0 + y1) / 2 - 0.05, pose.z, 1.05, 0.1, 7, (Math.floor(s / 10) % 2) ? 0x3a3c40 : 0x45474c, 0, pose.h, pitch);
          b.boxR(pose.x, (y0 + y1) / 2 - 0.1 - 5, pose.z, 1.05, 10, 9, 0x5f8a3e, 0, pose.h, pitch);
        }
      }
      scene.add(b.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!);
      kit = new TruckKit(); truck = new Truck(kit, hill ? "tractor" : CREST_MODEL, null); scene.add(truck.root);
    },
    render(ctx, f) {
      if (last < 0) { captureCanvasClass(ctx); kit.paintLiveries(); }
      const dt = last < 0 ? 0 : Math.max(0, f.t - last); last = f.t;
      const wb = truck.wheelbase;
      let s: number, my: number, out = 26;
      if (hill) {
        // (Slower, as up a town's street; the camera further out, for the trailer.)
        const P = hill.path;
        s = Math.min(f.t * 8, P.length - wb); P.eval(s, pose);
        const moved = s - lastS; lastS = s;
        truck.follow(pose.x, pose.z, pose.h, pose.k, moved);
        const y = P.yAt(s), s1 = Math.min(s + wb, P.length);
        truck.standOn(y, (P.yAt(s1) - y) / (s1 - s), hill.plan.ground);
        truck.speed = dt > 0 ? moved / dt : 0;
        my = P.yAt(Math.max(0, s - 4)) + 1.6; out = 34;
      } else {
        s = CREST_FROM + Math.min(f.t * CREST_V, CREST_LEN);
        const moved = s - lastS; lastS = s;
        road.center(s, pose);
        truck.follow(pose.x, pose.z, pose.h, pose.k, moved);
        truck.setGrade(road.baseAt(s), (road.baseAt(s + wb) - road.baseAt(s)) / wb);
        truck.speed = dt > 0 ? moved / dt : 0;
        my = road.baseAt(s + wb / 2) + 1.6;
      }
      truck.update(dt);
      // The camera stands out on the truck's left, a little above its middle (a tractor-trailer's
      // further back, by its fifth wheel), and follows it.
      const back = hill ? -4 : wb / 2, mx = pose.x + Math.cos(pose.h) * back, mz = pose.z - Math.sin(pose.h) * back;
      cam.position.set(mx - Math.sin(pose.h) * out, my + 1.0, mz - Math.cos(pose.h) * out);
      cam.lookAt(mx, my, mz); cam.updateProjectionMatrix();
      r.setClearColor(0x9cc3e6); r.render(scene, cam); ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
