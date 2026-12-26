// The building viewer: one test scene that shows a catalogue city's own buildings, each one alone on a
// plain ground, as the city file lists it. No neighbour, tree or truck hides a wall, so a fault in a
// drawer is seen from every side. One still holds one building from its front left, its front right
// and its back. Render it with
//   make buildings CITY=port-rainier-bay [TYPES=liftedroof,swisscraft] [EACH=5] [LOOK=std|close|high|far]
//     -> build/buildings/<city>/sheet00.png, ... (tools/buildingsheet.ts puts the stills on sheets)
// TYPES names building types (streetbuild.ts BUILDING_TYPES), a hill town's houses by their kit's name
// and kind (cablehill4), or single buildings by their place, <block>/<side>/<a0>. EACH is how many of
// a type are shown, spread from the lightest to the heaviest in triangles, since a type's shapes differ
// most in those. `close` fills the frame with the lower floors, `high` looks down on the roofs, and `far`
// shows the building as it is drawn from afar, without its fine pieces (geom.ts fineFrom).
// The scene logs each building as it is shown ("building: <n> <type> <place> m<model> f<floors> ...").
import * as THREE from "three@0.187.0";
import { CityPlan } from "../src/cityplan.ts";
import { cityBatches } from "../src/city.ts";
import { catalogue } from "../src/world.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { drawBuilding } from "../src/streetbuild.ts";
import type { Building } from "../src/streetbuild.ts";
import { seedOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { Batch } from "../src/geom.ts";
import { mulberry32 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { plateAtlas, signAtlas } from "../src/signs.ts";
import { makeFacadeMaterial, setFacadeAtlas } from "../src/facade.ts";
import { paintFacadeAtlas } from "../src/facadeart.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import { lglHouse, LGL_KINDS } from "../src/streetalpinehill.ts";
import { cblHouse, CBL_KINDS } from "../src/streetcablehill.ts";
import { yclHouse, YCL_KINDS } from "../src/streetclayhill.ts";
import { fylHouse, FYL_KINDS } from "../src/streetferryhill.ts";
import { ldlHouse, LDL_KINDS } from "../src/streetloghill.ts";
import { rkhHouse, RKH_KINDS } from "../src/streetrockhill.ts";
import { svlHouse, SVL_KINDS } from "../src/streetsilverhill.ts";
import { sdlHouse, SDL_KINDS } from "../src/streetspindlehill.ts";
import { whlHouse, WHL_KINDS } from "../src/streetwhitehill.ts";
import { wllHouse, WLL_KINDS } from "../src/streetwillowhill.ts";

// (The Makefile gives these: which city, which types or places ("*": every one), how many of each, and the look.)
const BD_CITY: string = "coastal-bayview";
const BD_TYPES: string = "*";
const BD_EACH: number = 5;
const BD_LOOK: string = "std";

// The hill towns' houses (hillHouse recipes with a design): each city's drawer, its number of kinds, and its kit's name.
type HillDrawer = (s: Batch, r: Recipe, B: { x0: number; x1: number; z0: number; z1: number }, rnd: () => number) => void;
const BD_HILLS: Record<string, [HillDrawer, number, string]> = {
  "mainstreet-maple-falls": [lglHouse, LGL_KINDS, "alpinehill"], "coastal-twin-peaks-bay": [cblHouse, CBL_KINDS, "cablehill"], "brick-brickport": [yclHouse, YCL_KINDS, "clayhill"],
  "port-ferryport": [fylHouse, FYL_KINDS, "ferryhill"], "mainstreet-cedar-junction": [ldlHouse, LDL_KINDS, "loghill"], "desert-red-rock": [rkhHouse, RKH_KINDS, "rockhill"],
  "desert-dry-gulch": [svlHouse, SVL_KINDS, "silverhill"], "brick-millbrook": [sdlHouse, SDL_KINDS, "spindlehill"], "coastal-seacliff": [whlHouse, WHL_KINDS, "whitehill"],
  "mainstreet-willow-creek": [wllHouse, WLL_KINDS, "willowhill"],
};
// The three cameras: how far along the front, out behind the building, and up each looks from.
const BD_VIEWS = [[-0.75, -1, 0.45], [0.75, -1, 0.45], [0.6, 1, 0.75]], BD_HIGH = 1.6, BD_FOV = BD_LOOK === "far" ? 3 : 24;
const BD_SKY = 0x9cc4e8, BD_BACK_SKY = 0xb8c8d8, BD_GRASS = 0x7fa862;

interface Shown { type: string; place: string; r: Recipe; hill: boolean; tris: number }

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);
  const C = catalogue().find((c) => c.id === BD_CITY);
  if (!C) throw new Error(`buildings: no city "${BD_CITY}"; the cities are: ${catalogue().map((c) => c.id).join(", ")}`);
  const plan = new CityPlan(C.key, cityStyleOf(C)), hills = BD_HILLS[C.id], want = BD_TYPES === "*" ? null : BD_TYPES.split(",");
  cityBatches(plan, 0, 0, null);   // (It sets the city's style, which its drawers read.)
  const drawOne = (o: Shown): Batch => {
    const s = new Batch(), rnd = mulberry32(seedOf(o.r));
    if (o.hill) { const [x0, z0, x1, z1] = o.r.rect as number[], m = s.mark(); hills[0](s, o.r, { x0, x1, z0, z1 }, rnd); s.closeSeams(m); }   // (as src/city.ts DRAW.hillHouse)
    else drawBuilding(o.r as unknown as Building, new Batch(), s, rnd);
    return s;
  };
  const byType = new Map<string, Shown[]>();
  for (const [id, rows] of plan.contents?.blocks ?? []) rows.forEach((r, i) => {
    let o: Shown;
    if (r.k === "bldg" && r.floors) o = { type: r.type as string, place: `${id}/${r.side}/${r.a0}`, r, hill: false, tris: 0 };
    else if (r.k === "hillHouse" && r.design !== undefined && hills) o = { type: hills[2] + (r.design as number) % hills[1], place: `${id}/hill/${i}`, r, hill: true, tris: 0 };
    else return;
    if (!want || want.includes(o.type) || want.includes(o.place)) byType.set(o.type, [...(byType.get(o.type) ?? []), o]);
  });
  const list = [...byType.keys()].sort().flatMap((t) => {
    const all = byType.get(t)!, step = Math.max(1, Math.floor(all.length / 60)), l = all.filter((_, i) => i % step === 0), n = Math.min(BD_EACH, l.length);
    for (const o of l) o.tris = drawOne(o).mark();
    l.sort((a, b) => a.tris - b.tris);
    return Array.from({ length: n }, (_, i) => l[n > 1 ? Math.round(i * (l.length - 1) / (n - 1)) : 0]);
  });
  if (!list.length) throw new Error(`buildings: ${C.id} has none of ${BD_TYPES}`);
  let r: THREE.WebGLRenderer, mat: THREE.MeshLambertMaterial, atlas = false, now = -1, box = new THREE.Box3();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(BD_FOV, 1, BD_LOOK === "far" ? 20 : 1, 3000), sun = new THREE.DirectionalLight(0xffffff, 2), root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: BD_GRASS }));
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false); r.setScissorTest(true);
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02;
      mat = makeFacadeMaterial(); scene.add(sun, new THREE.HemisphereLight(0xdfeeff, 0x6a6050, 2.4), root, ground);
    },
    render(c2d, f) {
      captureCanvasClass(c2d); signAtlas.bake(Infinity); plateAtlas.bake(Infinity);
      if (!atlas) { setFacadeAtlas([mat], paintFacadeAtlas()); atlas = true; }
      // (One building a second.)
      const i = Math.min(list.length - 1, Math.floor(f.t + 1e-6)), o = list[i], b = o.r as unknown as Building;
      if (i !== now) {
        now = i; root.clear();
        const m = drawOne(o).build(mat)!; root.add(m); m.geometry.computeBoundingBox(); box = m.geometry.boundingBox!;
        sys.log(`building: ${String(i).padStart(3, "0")} ${o.type} ${o.place} ${o.hill ? `m${Math.floor((o.r.design as number) / hills[1])}` : `m${b.model} f${b.floors} ${(b.a1 - b.a0).toFixed(1)}x${b.d.toFixed(1)} ${b.flank.join("/")}`}`);
      }
      const side = o.hill ? 2 : b.side, O = frontPt(side, 0, 0), A = frontPt(side, 1, 0), N = frontPt(side, 0, 1), ax = A[0] - O[0], az = A[1] - O[1], nx = N[0] - O[0], nz = N[1] - O[1];
      const mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2, far = R / Math.tan(BD_FOV / 2 * Math.PI / 180) * (BD_LOOK === "close" ? 0.56 : 0.94), w = sys.width / 3;
      if (BD_LOOK === "close") mid.y = Math.min(mid.y, 5);
      ground.visible = !o.hill;   // (A hill house's foot runs down below its lot.)
      BD_VIEWS.forEach(([u, v, up], k) => {
        const dir = new THREE.Vector3(ax * u + nx * v, BD_LOOK === "high" ? BD_HIGH : up, az * u + nz * v).normalize();
        cam.position.copy(mid).addScaledVector(dir, far); cam.lookAt(mid); cam.updateProjectionMatrix();
        sun.position.copy(dir).add(new THREE.Vector3(ax * 0.6, 0.8, az * 0.6));
        r.setViewport(w * k, 0, w, sys.height); r.setScissor(w * k, 0, w, sys.height); r.setClearColor(v > 0 ? BD_BACK_SKY : BD_SKY); r.clear(); r.render(scene, cam);
      });
      c2d.drawImage(r.domElement as any, 0, 0);
    },
  };
}
