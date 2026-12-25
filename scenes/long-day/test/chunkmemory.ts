// Test: finished city chunks hold the geometry they draw and little else. The chunks of a city are built and
// kept, and the bytes their buffers leave in use after a collection must stay under SPARE times the bytes of
// their own geometries. A batch whose arrays outlive its mesh (geom.ts Batch.letGo) roughly doubles them.
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { cityById } from "../src/visits.ts";
import { cityStyleOf } from "../src/citylooks.ts";

const SPARE = 1.25, CHUNKS = 80;
const proc = (globalThis as any).process, load = (m: string) => proc.getBuiltinModule(m);
load("node:v8").setFlagsFromString("--expose-gc");
const gc = load("node:vm").runInNewContext("gc") as () => void, inUse = () => { gc(); gc(); return proc.memoryUsage().arrayBuffers as number; };
const mats = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };

let failed = false;
for (const id of ["port-ferryport", "coastal-seacliff"]) {   // (one flat, one a hill town)
  const plan = new CityPlan(cityById(id)!.key, cityStyleOf(cityById(id)!));
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  while (!plan.prepare(1));
  const build = makeCityChunkBuilder(mats, plan), kept: THREE.Object3D[] = [];
  const next = (cx: number, cz: number) => { const it = build(cx, cz); let r = it.next(); while (!r.done) r = it.next(); return r.value ?? null; };
  // (A first few chunks fill the caches every later chunk shares.)
  let before = 0, n = 0;
  for (let cx = CITY_LO; cx <= CITY_HI && n < CHUNKS; cx++) for (let cz = CITY_LO; cz <= CITY_HI && n < CHUNKS; cz++) {
    if (cityDistance(cx, cz) > 0) continue;
    const g = next(cx, cz);
    if (n++ === 9) { before = inUse(); kept.length = 0; before = inUse(); }
    if (g) kept.push(g);
  }
  const seen = new Set<ArrayBufferLike>(); let own = 0;
  for (const g of kept) g.traverse((o: any) => { for (const a of Object.values(o.geometry?.attributes ?? {}) as any[]) { const b = (a.array ?? a.data?.array).buffer; if (!seen.has(b)) { seen.add(b); own += b.byteLength; } } });
  const held = inUse() - before, bad = held > own * SPARE;
  console.log(`${bad ? "FAIL " : ""}${id}: ${kept.length} chunks hold ${(held / 1e6).toFixed(1)} MB of buffers for ${(own / 1e6).toFixed(1)} MB of geometry`);
  failed ||= bad;
}
if (failed) proc.exit(1);
