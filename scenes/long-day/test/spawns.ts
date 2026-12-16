// Test: street life never appears in sight of the truck. Every car, pedestrian and vignette is set down where
// the town's blocks hide it from the truck (citygraph.ts outOfSight): spawned where the cameras that
// follow it could see, it would appear from nowhere. Steps the first city through to its end (the
// way in, its stops and the way out) and the next two cities' first 200 s, and checks each one new that step, where it first stands, and each new street
// vignette where it is set. (Vignettes' people, handed on to the crowd as they finish, aren't new:
// they are skipped by where they came from. The parking officer's ticket is set by the kerb stop,
// its officer coming from round the corner: spawnTicket checks that way itself.)
// It also steps a visit to Maple Falls, whose air is clear past where people are taken away elsewhere
// (longday.ts FALLS_HAZE), and checks that no pedestrian or vignette 100 m off or more goes while it is
// in sight of the truck.
// Args (all optional): seed
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { outOfSight } from "../src/citygraph.ts";
import { parseVisitSpec } from "../src/visits.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";

// (The city's doors and pavement for the vignettes, as the scene sets them: cityprobes.ts.)
const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };
{
  const proc = (globalThis as any).process, seed = Number(proc.argv[2] ?? 12345), errs: string[] = [];
  const j0 = new Journey(readConfig({ seed } as any), 0, "autumn"), period = j0.period;
  let checked = 0;
  for (const city of [0, 1, 2]) {
    const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), traffic = new Traffic(), crowd = new Crowd(streetProbes);
    // (From the city's nominal start: city × city 0's period can fall in another city.)
    const t0 = j0.nominalStart(city), j = new Journey(readConfig({ seed } as any), t0, "autumn");
    j.attachLife(new StreetLife(traffic, crowd, new Blimp()));
    const seen = new WeakSet<object>();
    for (const o of [...(traffic as any).cars, ...(crowd as any).peds]) seen.add(o);
    const V = (crowd as any).vig, vigs = () => (V.list as any[]).map((v) => V.where(v) as [number, number]);
    for (const v of V.list) seen.add(v);
    let near = vigs();
    while (j.st.simTime < t0 + (city === 0 ? period - 1 : 200)) {
      j.step();
      const G = j.plan.graph, eye = j.pose;   // (street life steps after the truck: where it was as they were set down)
      for (const [kind, list] of [["car", (traffic as any).cars], ["pedestrian", (crowd as any).peds]] as [string, any[]][]) for (const o of list) {
        if (seen.has(o)) continue;
        seen.add(o);
        if (kind === "pedestrian" && near.some(([x, z]) => Math.hypot(x - o.px, z - o.pz) < 15)) continue;   // (from a vignette)
        checked++;
        // (Where it was set down, px/pz: it has moved on from there since, in the same step.)
        if (!outOfSight(G, eye, o.px, o.pz) && errs.length < 10) errs.push(`seed ${seed} city ${city} t=${(j.st.simTime - t0).toFixed(1)} (${j.st.mode}): a ${kind} appeared in sight of the truck, ${Math.hypot(o.px - eye.x, o.pz - eye.z).toFixed(0)} m off`);
      }
      for (const v of V.list) {
        if (seen.has(v)) continue;
        seen.add(v);
        if (v.k === "ticket") continue;
        const [x, z] = V.where(v);
        checked++;
        if (!outOfSight(G, eye, x, z) && errs.length < 10) errs.push(`seed ${seed} city ${city} t=${(j.st.simTime - t0).toFixed(1)} (${j.st.mode}): a ${v.k} vignette appeared in sight of the truck`);
      }
      near = vigs();
    }
  }
  {
    const traffic = new Traffic(), crowd = new Crowd(streetProbes);
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: { 0: parseVisitSpec("city=mainstreet-maple-falls,truck=box26") } });
    j.attachLife(new StreetLife(traffic, crowd, new Blimp()));
    const V = (crowd as any).vig, at = new Map<any, { x: number; z: number; kind: string }>();
    let gone = 0, vanished = 0, most = 0, mostVig = 0;
    while (j.st.city === 0 && j.st.simTime < 1800) {
      j.step();
      const peds = (crowd as any).peds as any[], now = new Set<any>([...peds, ...V.list]), eye = j.pose;
      for (const [o, w] of at) if (!now.has(o)) {
        at.delete(o);
        const d = Math.hypot(w.x - eye.x, w.z - eye.z);
        if (d < 100 || j.st.mode !== "drive") continue;
        gone++;
        if (outOfSight(j.plan.graph, eye, w.x, w.z)) continue;
        vanished++;
        if (errs.length < 10) errs.push(`Maple Falls t=${j.st.simTime.toFixed(1)}: a ${w.kind} went in sight of the truck, ${d.toFixed(0)} m off`);
      }
      for (const p of peds) at.set(p, { x: p.x, z: p.z, kind: "pedestrian" });
      for (const v of V.list) { const [x, z] = V.where(v); at.set(v, { x, z, kind: `${v.k} vignette` }); }
      most = Math.max(most, peds.length); mostVig = Math.max(mostVig, V.list.length);
    }
    console.log(`Maple Falls: ${gone} pedestrians and vignettes went 100 m off or more as the truck drove, ${vanished} in sight of it; at most ${most} people and ${mostVig} vignettes at once`);
    if (gone < 50) errs.push(`only ${gone} went in Maple Falls: too few to judge`);
  }
  console.log(`spawns: ${checked} cars, pedestrians and vignettes set down, ${errs.length} in sight of the truck`);
  if (checked < 100) errs.push(`only ${checked} set down: too few to judge`);
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
