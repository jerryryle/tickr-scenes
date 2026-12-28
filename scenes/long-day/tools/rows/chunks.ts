// Hashes every chunk of a city, buildings, dressing and all, what stands at its blocks' stops, and the rest of what its dressing gives (citydress.ts): its
// skyline, landmarks, movers, smoke and ship. It prints the hashes as JSON on one line, in the form
// tools/rows/draw.ts gives its buildings, which tools/rows/same.ts --chunks compares.
//
//   node chunks.mjs <city id> hash [summer|snow]
//   (built without src_world/designs/all.ts it draws from the tables, whose asset is in the folder ROWS_DIR, or build/world)
import * as THREE from "three@0.187.0";
import { cityDress } from "../../src/citydress.ts";
import type { MoverPose } from "../../src/citymovers.ts";
import { lerpColor } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { mulberry32 } from "../../src/rng.ts";
import { LAMP_SITES } from "../../src/atmosphere.ts";
import { kerbDoors, makeCityChunkBuilder, parkedObstacles, pavementObstacles } from "../../src/city.ts";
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
  // (What the trucks read of each block: its pavement's obstacles, its parked cars and its facility's doors.)
  for (const b of plan.graph.blocks) if (b.inCity) {
    const all = [pavementObstacles(plan, b.kx, b.kz), parkedObstacles(plan, b.kx, b.kz), kerbDoors(plan, b.kx, b.kz)];
    out.push([`stops ${b.kx},${b.kz}`, all.flat().length, createHash("sha1").update(JSON.stringify(all)).digest("hex")]);
  }
  const D = cityDress(id), own = (name: string, batches: Batch[], rest: unknown = null) => {
    const h = createHash("sha1"); for (const b of batches as any[]) for (const k of ["pos", "nrm", "col", "auxArr"]) h.update(new Uint8Array(b[k].slice(0, b.n * 3).buffer));
    h.update(JSON.stringify([rest, batches.map((b: any) => [b.n, b.fine, b.bare, b.auxUsed])])); out.push([name, batches[0]?.mark() ?? 0, h.digest("hex")]);
  };
  for (const m of D?.marks?.(plan) ?? []) { const b = new Batch(), l = new Batch(); m.draw(b); m.lights?.(l); own(`mark ${m.name}`, [b, l], [m.at, m.atSea, m.spot]); }
  (D?.movers?.(plan) ?? []).forEach((m, i) => {
    const b = new Batch(), poses: unknown[] = []; m.draw(b);
    for (let k = 0; k < (m.n ?? 1); k++) for (const t of [0, 3.7, 61.3, 404.9, 1777.1]) { const p: MoverPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true }; m.pose(t, k, p, { x: 40, y: 12, z: -90 }); poses.push({ ...p }); }
    own(`mover ${i}`, [b], [m.n, m.reach, m.beam, poses]);
  });
  if (D?.backdrop) {
    const b = new Batch(), glow = new Batch(), said: unknown[] = [], haze = (c: number, k = 0.4) => lerpColor(c, 0xa0b0c0, k), at = (a: number, d = 900) => [Math.cos(a) * d, Math.sin(a) * d] as const;
    D.backdrop(b, { rnd: mulberry32(7), R: 900, haze, at, ridge: (...a) => { said.push(a); }, snow: season === "snow", glow, fog: () => { said.push("fog"); }, glowNight: (...a) => { said.push(a); } }); own("skyline", [b, glow], said);
  }
  if (D?.sea?.ship?.draw) { const b = new Batch(), l = new Batch(); D.sea.ship.draw(b, l); own("ship", [b, l]); }
  if (D) own("dress", [], [D.smoke?.(plan), D.markReach, D.marksFog, D.moorings, D.sea]);
  proc.stdout.write(JSON.stringify(out) + "\n");
}
