// This test scene shows every road's roadside attraction (attractions.ts) on its own road, one road
// a second in road order. TOOL_CAM picks the view. With 0 it is seen close, from the near edge of
// its car park short of it, and with 1 from across the road as a driver comes up to it. With 2 its
// sign is read from the road short of it, and with 3 its sign's painting is shown alone and flat.
// TOOL_FROM is the road it starts from. Build and render it with
//   make tool SCENE=long-day TOOL=attractions SECS=89   -> build/long-day-attractions/attractions.png
import * as THREE from "three@0.187.0";
import { CountryRoad } from "../src/country.ts";
import type { RoadPiece } from "../src/country.ts";
import { CountryWorld } from "../src/countryworld.ts";
import { ATTRACTIONS } from "../src/attractions.ts";
import { ATTRACTION_SIGNS } from "../src/attsigns.ts";
import { roadMapOf } from "../src/roadmap.ts";
import { signAtlas } from "../src/signs.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { STYLES } from "../src/styles.ts";
import { CATALOGUE } from "../src/world.ts";
import { WORLD_ROADS } from "../src/world-roads.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../src/world-packed.ts";
import type { Climate } from "../src/climate.ts";

const TOOL_FROM = 0;
const TOOL_CAM = 0 as number;   // (1: from across the road, as a driver comes up to it; 2: its sign; 3: its sign's painting)

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, world: CountryWorld;
  const roads = [...WORLD_ROADS].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const summer: Climate = { season: "summer", weather: "clear", snowCover: false };
  const built = new Map<number, { road: CountryRoad; p: RoadPiece }>();
  const at = (k: number) => {
    let b = built.get(k);
    if (!b) {
      const w = roads[k], A = CATALOGUE.find((c) => c.id === w.a.city)!, B = CATALOGUE.find((c) => c.id === w.b.city)!;
      const road = new CountryRoad({
        seed: 0, city: 0, kind: "exit", map: roadMapOf(w), back: false, driveSeed: 1, frame: { x: 0, z: 0, h: 0 }, dEst: 0,
        fromTruck: "box16", toTruck: "box16", fromStyle: STYLES[A.style], toStyle: STYLES[B.style], fromName: A.name, toName: B.name,
        fromClimate: summer, toClimate: summer, toFreeway: false, fromCurve: null, fromKey: 0, toKey: 0,
      });
      b = { road, p: road.pieces.find((q) => q.kind === "attraction")! };
      built.set(k, b);
    }
    return b;
  };
  const P = { x: 0, z: 0, h: 0, k: 0 }, Q = { x: 0, z: 0, h: 0, k: 0 };
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(TOOL_CAM === 1 ? 40 : 32, sys.width / sys.height, 0.5, 1500);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
      scene.add(sun, new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2.0));
      const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
      world = new CountryWorld(scene, { ground: solid, solid, lamp: solid }, null);
      world.exact = true;
    },
    render(ctx, f) {
      const k = TOOL_FROM + Math.floor(f.t);
      if (k >= roads.length) return;
      const { road, p } = at(k), mid = p.s + 50;
      if (TOOL_CAM === 3) {
        // (This view paints the sign alone, flat, as large as the frame takes it.)
        ctx.fillStyle = "#222"; ctx.fillRect(0, 0, sys.width, sys.height);
        const sc = sys.height / 96; ctx.save(); ctx.translate((sys.width - 256 * sc) / 2, 0); ctx.scale(sc, sc);
        ctx.beginPath(); ctx.rect(0, 0, 256, 96); ctx.clip(); ATTRACTION_SIGNS[p.variant](ctx); ctx.restore();
      } else {
        world.setRoad(road); world.update(0, mid, true, false);
        captureCanvasClass(ctx); signAtlas.bake(Infinity);   // (a sign's mesh shows once its lettering is drawn)
        const y = road.baseAt(mid);
        if (TOOL_CAM === 2) {
          const yb = road.baseAt(p.s);
          road.point(p.s - 10, p.side * 8, P); road.point(p.s, p.side * 15, Q);
          cam.position.set(P.x, yb + 3.0, P.z); cam.lookAt(Q.x, yb + 3.8, Q.z);
        } else {
          road.point(mid, p.side * 40, Q);
          // (The camera stands at the near edge of its car park, or across the road and further back.)
          if (TOOL_CAM) road.point(p.s - 40, -p.side * 10, P); else road.point(mid - 30, p.side * 12, P);
          cam.position.set(P.x, y + (TOOL_CAM ? 9 : 5), P.z);
          cam.lookAt(Q.x, y + (TOOL_CAM ? 6 : 7.5), Q.z);
        }
        r.setClearColor(0x9cc4e8); r.render(scene, cam); ctx.drawImage(r.domElement as any, 0, 0);
      }
      ctx.fillStyle = "#000a"; ctx.fillRect(0, 0, sys.width, 11);
      ctx.fillStyle = "#fff"; ctx.font = "9px sans-serif"; ctx.fillText(`${roads[k].id}: ${ATTRACTIONS[p.variant].name}`, 2, 9);
    },
  };
}
