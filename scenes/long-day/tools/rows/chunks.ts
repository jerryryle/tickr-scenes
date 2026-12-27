// Hashes every chunk of a city, buildings, dressing and all, and prints the hashes as JSON on one line, in the form
// tools/rows/draw.ts gives its buildings: what tools/rows/same.ts --chunks compares.
//
//   node chunks.mjs <city id> hash [summer|snow]
//   (built without src_world/designs/all.ts it draws from the tables, whose asset is in the folder ROWS_DIR, or build/world)
import * as THREE from "three@0.187.0";
import { LAMP_SITES } from "../../src/atmosphere.ts";
import { makeCityChunkBuilder } from "../../src/city.ts";
import { seasonalStyle } from "../../src/climate.ts";
import type { Climate } from "../../src/climate.ts";
import { CITY_HI, CITY_LO, cityDistance } from "../../src/citylimits.ts";
import { cityStyleOf } from "../../src/citylooks.ts";
import { CityPlan } from "../../src/cityplan.ts";
import { RING } from "../../src/grid.ts";
import { PACKED_DESIGNS } from "../../build/world/designs-packed.ts";
import { hasDesigns } from "../../src/designs.ts";
import { useRows } from "../../src/rows.ts";
import { cityById } from "../../src/visits.ts";

{
  const proc = (globalThis as any).process, [id, , season = "summer"] = proc.argv.slice(2) as string[], { createHash } = proc.getBuiltinModule("node:crypto");
  if (!hasDesigns()) useRows(PACKED_DESIGNS, new Uint8Array(proc.getBuiltinModule("node:fs").readFileSync(`${proc.env.ROWS_DIR ?? "build/world"}/${PACKED_DESIGNS.asset}`)));
  const F = cityById(id); if (!F) throw new Error(`no city ${id}`);
  const climate = { season: season === "snow" ? "winter" : season, weather: season === "snow" ? "snow" : "clear", snowCover: season === "snow" } as Climate;
  const plan = new CityPlan(F.key, seasonalStyle(cityStyleOf(F), climate)); plan.climate = climate;
  const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
  let stalls: unknown[] = []; const out: [string, number, string][] = [], build = makeCityChunkBuilder(mat, plan, (st) => { stalls = st; return null; });
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    if (cityDistance(cx, cz) > RING) continue;
    stalls = []; const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const g = r.value as THREE.Object3D | null; if (!g) continue;
    const h = createHash("sha1"), bytes = (a: ArrayBufferView) => h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); let points = 0;
    g.updateMatrixWorld(true);
    g.traverse((o: any) => {
      h.update(`${o.type} ${o.matrixWorld.elements.join()}`);
      const geo = o.geometry as THREE.BufferGeometry | undefined; if (!geo) return;
      for (const name of Object.keys(geo.attributes).sort()) { h.update(name); bytes((geo.attributes[name] as THREE.BufferAttribute).array as ArrayBufferView); }
      points += geo.attributes.position?.count ?? 0; if (geo.index) bytes(geo.index.array as ArrayBufferView);
      if (o.isInstancedMesh) { bytes(o.instanceMatrix.array); if (o.instanceColor) bytes(o.instanceColor.array); }
    });
    h.update(JSON.stringify([LAMP_SITES.get(g) ?? [], stalls]));
    out.push([`chunk ${cx},${cz}`, points, h.digest("hex")]);
    g.userData.onDispose?.(); g.traverse((o: any) => o.geometry?.dispose?.());
  }
  proc.stdout.write(JSON.stringify(out) + "\n");
}
