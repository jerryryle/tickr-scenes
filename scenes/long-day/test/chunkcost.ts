// Test: no view of a catalogue city holds more than a board can draw at 30 frames a second. The limits are
// a peak frame's in town, FRAME_SHORT_TRIS triangles and FRAME_CALLS draw calls (tools/framelimits.ts).
//
// The views are from over the middle of every street, along it and across it both ways, at each of the heights
// VIEW_UPS: a camera behind the truck, and a high shot. A view counts the triangles and the draw calls of the
// chunks within VIEW_R that the scene would draw, after it leaves out the pieces behind buildings
// (src/chunkcull.ts) and three.js the meshes out of view. It doesn't count the traffic, the people and the
// truck. make glance counts whole frames, with all of them. A pop-up city's blocks
// are counted folded, as they lie until the truck is near (popup-cards.ts).
//
// A hill town's chunks are then built with their ground lookups counted, those one lookup makes of another
// included (GROUND_FNS): at most HILL_LOOKUPS a chunk by mean, and at most FIELD_LOOKUPS in any one chunk's
// height field stage (city.ts fieldBatch), which reads each of the tile's samples about once. They catch
// ground asked for far more often than a chunk needs.
// Args (optional): city ids
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { ChunkCull, chunkSight } from "../src/chunkcull.ts";
import { disposeTree } from "../src/chunks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { BLOCK, RING } from "../src/grid.ts";
import { catalogue } from "../src/world.ts";
import { FRAME_CALLS, FRAME_SHORT_TRIS } from "../tools/framelimits.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const VIEW_R = 3, VIEW_UPS = [4, 13], VIEW_WAYS = 4;   // (chunks, m over the street, and headings)
// (The catalogue's hill towns make 1,700 to 6,900 lookups a chunk by mean, and at most 961 in a height
// field stage, one for each of the tile's samples.)
const HILL_LOOKUPS = 10000, FIELD_LOOKUPS = 1200, GROUND_FNS = ["at", "street", "streetAt", "grade", "cuts", "face", "ring", "field", "slope"];

const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
// The triangles a mesh draws from a camera: a mesh with fine pieces leaves them out far off (geom.ts Batch.build).
function drawn(o: any, cam: THREE.Camera): number {
  o.onBeforeRender({ getDrawingBufferSize() {} }, null, cam);
  const g = o.geometry as THREE.BufferGeometry, all = g.index ? g.index.count : g.attributes.position.count;
  return Math.min(all - g.drawRange.start, g.drawRange.count) / 3 * (o.isInstancedMesh ? o.count : 1);
}
// The city's heaviest views, by triangles and by draw calls.
function heaviest(plan: CityPlan) {
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  interface Piece { obj: THREE.Object3D; meshes: { o: any; ball: THREE.Sphere }[] }
  // (The clay town's models are meshes of their own, which a chunk has only when it is given a material for them.)
  const mats = plan.style.id === "putty" ? { ...mat, clay: new THREE.MeshLambertMaterial() } : mat;
  const build = makeCityChunkBuilder(mats, plan, null, false), held = new Map<string, { obj: THREE.Object3D; pieces: Piece[] }>(), G = plan.graph;
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const obj = r.value; if (!obj) continue;
    if (obj.userData.masses) obj.userData.sight = chunkSight(obj, obj.userData.masses);
    obj.position.set(cx * BLOCK, 0, cz * BLOCK); obj.updateMatrixWorld(true);
    held.set(`${cx},${cz}`, { obj, pieces: obj.children.map((c) => {
      const meshes: Piece["meshes"] = [];
      c.traverse((o: any) => {
        if (!o.isMesh) return;
        const geo = o.geometry as THREE.BufferGeometry;
        if (o.isInstancedMesh) o.computeBoundingSphere(); else if (!geo.boundingSphere) geo.computeBoundingSphere();
        meshes.push({ o, ball: (o.isInstancedMesh ? o.boundingSphere : geo.boundingSphere).clone().applyMatrix4(o.matrixWorld) });
      });
      return { obj: c, meshes };
    }) });
  }
  const cull = new ChunkCull(), cam = new THREE.PerspectiveCamera(38, 3, 0.5, 400), seen = new THREE.Frustum(), m = new THREE.Matrix4();
  const most = { tris: 0, trisAt: "", calls: 0, callsAt: "", views: 0 };
  for (const st of G.streets) if (st.inCity) {
    const p = G.facePt(st.id * 2, st.len / 2, -st.half), cx = Math.floor(p.x / BLOCK), cz = Math.floor(p.z / BLOCK), near: { obj: THREE.Object3D; pieces: Piece[] }[] = [];
    for (let i = -VIEW_R; i <= VIEW_R; i++) for (let j = -VIEW_R; j <= VIEW_R; j++) { const c = held.get(`${cx + i},${cz + j}`); if (c) near.push(c); }
    for (const up of VIEW_UPS) for (let w = 0; w < VIEW_WAYS; w++) {
      const y = plan.ground.at(p.x, p.z) + up, way = w * 2 * Math.PI / VIEW_WAYS - p.h;
      cam.position.set(p.x, y, p.z); cam.lookAt(p.x + Math.cos(way) * 20, y - up * 0.6 + 1, p.z + Math.sin(way) * 20); cam.updateMatrixWorld(true);
      cull.update(cam, near, true);
      seen.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      let tris = 0, calls = 0;
      for (const c of near) for (const q of c.pieces) if (q.obj.visible) for (const e of q.meshes) if (seen.intersectsSphere(e.ball)) { tris += drawn(e.o, cam); calls++; }
      const at = `${p.x.toFixed(0)},${p.z.toFixed(0)}, ${up} m up`; most.views++;
      if (tris > most.tris) { most.tris = tris; most.trisAt = at; }
      if (calls > most.calls) { most.calls = calls; most.callsAt = at; }
    }
  }
  for (const c of held.values()) disposeTree(c.obj);
  return most;
}
// (The ground lookups a hill town's own chunks make as they are built, header.)
function countLookups(plan: CityPlan) {
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  const gr = plan.ground as any, build = makeCityChunkBuilder(mat, plan, null, false);
  let calls = 0, chunks = 0, all = 0, worst = 0, worstAt = "", field = 0, fieldAt = "";
  for (const k of GROUND_FNS) { const f = gr[k]; gr[k] = function (...a: unknown[]) { calls++; return f.apply(this, a); }; }
  for (let cx = CITY_LO; cx <= CITY_HI; cx++) for (let cz = CITY_LO; cz <= CITY_HI; cz++) {
    if (cityDistance(cx, cz) > 0) continue;
    const gen = build(cx, cz);
    calls = 0;
    gen.next();
    const before = calls;
    let r = gen.next();
    if (calls - before > field) { field = calls - before; fieldAt = `${cx},${cz}`; }
    while (!r.done) r = gen.next();
    if (r.value) disposeTree(r.value);
    chunks++; all += calls;
    if (calls > worst) { worst = calls; worstAt = `${cx},${cz}`; }
  }
  return { mean: all / chunks, worst, worstAt, field, fieldAt };
}

let failed = false;
const fail = (what: string) => { console.log(`FAIL: ${what}`); failed = true; };
for (const id of argv) if (!catalogue().some((c) => c.id === id)) { console.error(`no city ${id}`); proc.exit(2); }
for (const head of catalogue().filter((c) => !argv.length || argv.includes(c.id))) {
  const F = fileOf(head), planOf = () => new CityPlan(F.key, cityStyleOf(F), F.key, F);
  cityDress(F.id);   // (which puts the city's drawers in place)
  const V = heaviest(planOf());
  console.log(`${F.id.padEnd(26)} at most ${String(Math.round(V.tris)).padStart(6)} triangles in view (${V.trisAt}) and ${String(V.calls).padStart(3)} draw calls (${V.callsAt})`);
  if (!(V.tris > 0 && V.tris <= FRAME_SHORT_TRIS)) fail(`${F.id} has ${Math.round(V.tris)} triangles in view at ${V.trisAt}, of ${FRAME_SHORT_TRIS}`);
  if (!(V.calls > 0 && V.calls <= FRAME_CALLS)) fail(`${F.id} has ${V.calls} draw calls in view at ${V.callsAt}, of ${FRAME_CALLS}`);
  if (F.format !== 2) continue;
  const L = countLookups(planOf());
  console.log(`${F.id}: ${L.mean.toFixed(0)} ground lookups a chunk by mean (budget ${HILL_LOOKUPS}), at most ${L.worst} (${L.worstAt}); at most ${L.field} in a height field stage (${L.fieldAt}; budget ${FIELD_LOOKUPS})`);
  if (!(L.mean > 0 && L.mean <= HILL_LOOKUPS && L.field <= FIELD_LOOKUPS)) fail(`the hill town ${F.id}'s chunks ask the ground too often`);
}
if (failed) proc.exit(1);
console.log("PASS");
