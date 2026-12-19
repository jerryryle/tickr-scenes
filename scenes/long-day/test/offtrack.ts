// Test: a tractor-trailer never cuts through a corner's building as it turns. Fails if any part of
// it (its cab, or its trailer at its own angle) comes CUT_MAX past the back of the sidewalk into a
// block while it drives a city's streets. It drives built visits: Midtown and Dry Gulch, each
// started in a tractor (visits.ts). Generated cities once showed the fault (3.5 m and 3.3 m in): right turns kerb lane
// to kerb lane, on the 6.5 m radius a box truck takes, the trailer's axles (13 m back then) off-tracking
// across the corner's sidewalk and into the building on it. Its right turns are now wide ones
// (route.ts), from the inner lane round onto the inner lane's far side. A spare tractor parked for
// a swap stands back from the corner by the leg its wide right out needs (journey.ts). And it drives
// a visit to Puget Point with its stops written down (PUGET), whose drop at Old Town Grocery is a
// kerb stop it pulls away from into a right turn 20 m on.
// And on Cedar Junction's, Maple Falls', Twin Peaks Bay's and Brickport's winding roads (docs/long-day-cities.md "Winding roads"), each driven both
// ways, no corner of the rig comes OVER_MAX over the centre line or the kerb: its trailer once cut
// up to 1.8 m over the double yellow line on a left-hand bend. (The first RUN_IN metres, where it
// still comes over from its turn onto the road, and the last, where it pulls over, are not judged.)
// Args (all optional): minutes seed...
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { SIM_DT } from "../src/sim.ts";
import { parseVisitSpec } from "../src/visits.ts";
import type { VisitSpec } from "../src/visits.ts";
import { KINGPIN_TO_AXLES, SPECS, TRAILER, truckExtents } from "../src/truckspec.ts";
import { Path } from "../src/route.ts";
import { roadChains } from "../src/ground.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { cityById } from "../src/visits.ts";
import { TILE } from "../src/citygraph.ts";
{
  const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2), CUT_MAX = 0.3, errs: string[] = [];
  // (Each run a seed, or "seed:spec" with its first visit built (visits.ts parseVisitSpec).)
  const PUGET: VisitSpec = {"city":"port-puget-point","arriveBy":"r65","truck":"tractor","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":1,"dressing":1849033403,"gags":1252721544,"drive":1,"stops":[{"stops":[{"kind":"pickup","at":"7,1","cargo":"pallets","units":5,"job":15},{"kind":"drop","at":"7,-2","cargo":"pallets","units":3,"job":15},{"kind":"drop","at":"5,2","cargo":"pallets","units":2,"job":15}],"counter":15,"noSwap":false,"intercity":false}]};
  const minutes = Number(argv[0] ?? 15), seeds: (string | VisitSpec)[] = argv.length > 1 ? argv.slice(1) : ["1:city=metro-midtown,truck=tractor", "1:city=desert-dry-gulch,truck=tractor", PUGET];
  const TILE_R = 5;
  {
    const OVER_MAX = 0.25, RUN_IN = 30, STEP = 0.1, ROAD = 6, HALF = 1.25;
    const fw = SPECS.tractor.fifthWheel!, nose = truckExtents("tractor").front;
    let worstMid = 0, worstKerb = 0, roads = 0;
    const towns = ["mainstreet-cedar-junction", "mainstreet-maple-falls", "coastal-twin-peaks-bay", "brick-brickport"].map((id) => { const F = cityById(id)!, G = new CityPlan(F.key, cityStyleOf(F)).graph; return { id, G, chains: roadChains(G) }; });
    for (const { id, chains } of towns) if (!chains.length) errs.push(`${id}: no winding roads to drive`);
    for (const { id, G, chains } of towns) for (const one of chains) for (const ch of [one, [...one].reverse().map((d) => d ^ 1)]) {
      const end = ch[ch.length - 1], p = new Path(G, { d: ch[0], before: G.faceLen(ch[0]) - 14, edges: ch.slice(1), after: G.faceLen(end) - 14, wide: true, lane: 1.5 });
      // (The road's centre line every half metre, to measure a point's offset to its right from.)
      const mid = ch.flatMap((d) => { const st = G.streets[d >> 1], n = Math.ceil(G.faceLen(d) * 2); return Array.from({ length: n + 1 }, (_, i) => G.facePt(d, G.faceLen(d) * i / n, -st.half)); });
      const off = (x: number, z: number) => { let c = mid[0], best = Infinity; for (const m of mid) { const D = (x - m.x) ** 2 + (z - m.z) ** 2; if (D < best) { best = D; c = m; } } return (x - c.x) * Math.sin(c.h) + (z - c.z) * Math.cos(c.h); };
      const q = { x: 0, z: 0, h: 0, k: 0 };
      let th = NaN, kx = 0, kz = 0, over = 0, kerb = 0;
      for (let i = 0; i * STEP < p.length - RUN_IN; i++) {
        p.peek(i * STEP, q);
        const nx = q.x + Math.cos(q.h) * fw, nz = q.z - Math.sin(q.h) * fw;
        if (i === 0) th = q.h; else { const ax = kx - Math.cos(th) * KINGPIN_TO_AXLES, az = kz + Math.sin(th) * KINGPIN_TO_AXLES; th = Math.atan2(az - nz, nx - ax); }
        kx = nx; kz = nz;
        if (i % 10 || i * STEP < RUN_IN) continue;
        for (const [x, z, h, a, hw] of [[q.x, q.z, q.h, nose, HALF], [kx, kz, th, TRAILER.front, TRAILER.hw], [kx, kz, th, -KINGPIN_TO_AXLES, TRAILER.hw], [kx, kz, th, TRAILER.rear, TRAILER.hw]])
          for (const sd of [-1, 1]) { const o = off(x + Math.cos(h) * a + Math.sin(h) * hw * sd, z - Math.sin(h) * a + Math.cos(h) * hw * sd); over = Math.max(over, -o); kerb = Math.max(kerb, o - ROAD); }
      }
      roads++; worstMid = Math.max(worstMid, over); worstKerb = Math.max(worstKerb, kerb);
      if (over > OVER_MAX || kerb > OVER_MAX) errs.push(`${id}, ${G.streets[ch[0] >> 1].name}: the rig comes ${over.toFixed(2)} m over the centre line and ${kerb.toFixed(2)} m over the kerb`);
    }
    console.log(`offtrack: ${roads} drives of winding roads, at worst ${worstMid.toFixed(2)} m over the centre line and ${worstKerb.toFixed(2)} m over the kerb`);
  }
  for (const run of seeds) {
    const [seedS, spec] = typeof run === "string" ? [run.split(":")[0], run.split(":").slice(1).join(":")] : ["1", ""], seed = Number(seedS);
    const visit = typeof run === "string" ? (spec ? parseVisitSpec(spec) : undefined) : run;
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: visit ? { 0: visit } : undefined });
    let driven = 0, worst = 0, where = "", lastMode = "", prevMode = "", scrubbed = false;
    for (let i = 0; i < minutes * 60 / SIM_DT; i++) {
      j.step();
      if (j.st.mode !== lastMode) { prevMode = lastMode; lastMode = j.st.mode; }
      // (Not while its trailer is still in a bay it pulled out of, or out on the road it came in by.)
      if (j.st.mode !== "drive" || j.st.truck !== "tractor" || !j.path || (j.path.dockOut > 0 && j.st.s < j.path.dockOut + 20) || (prevMode === "inbound" && j.st.s < 25)) continue;
      driven++;
      // (Scrubbed back a little and played on again, as a seek restores it from a keyframe and
      // rebuilds its path from its route: back where it was, wide turns and all.)
      if (!scrubbed && j.st.route?.wide && j.st.s > 30) {
        scrubbed = true;
        const t = j.st.simTime, x = j.pose.x, z = j.pose.z;
        j.seekTo(t - 5); j.advanceTo(t);
        if (Math.hypot(j.pose.x - x, j.pose.z - z) > 1e-6) errs.push(`seed ${seed}: scrubbed back and played on, the tractor is ${Math.hypot(j.pose.x - x, j.pose.z - z).toFixed(2)} m off`);
      }
      const G = j.plan.graph, h = j.pose.h, fx = Math.cos(h), fz = -Math.sin(h), fw = SPECS.tractor.fifthWheel!;
      const th = h + j.hitchYaw, tx = Math.cos(th), tz = -Math.sin(th), kx = j.pose.x + fx * fw, kz = j.pose.z + fz * fw;
      // (The cab's and the trailer's outlines, every half metre: (x, z) + forward * a + right * b.)
      const pts: [number, number][] = [];
      const outline = (x: number, z: number, ax: number, az: number, a0: number, a1: number, w: number) => {
        for (let a = a0; a <= a1 + 1e-6; a += 0.5) for (const b of [-w, w]) pts.push([x + ax * a + az * b, z + az * a - ax * b]);
      };
      outline(j.pose.x, j.pose.z, fx, fz, -1.5, truckExtents("tractor").front, 1.25);
      outline(kx, kz, tx, tz, TRAILER.rear, TRAILER.front, TRAILER.hw);
      for (const [x, z] of pts) {
        // (How far outside every street's strip, centre line to the back of the sidewalk; a street's
        // end opens into its junction's square.)
        let out = Infinity;
        const gx = Math.floor(x / TILE), gz = Math.floor(z / TILE);
        for (let dz = -TILE_R; dz <= TILE_R; dz++) for (let dx = -TILE_R; dx <= TILE_R; dx++)
          for (const id of G.tile(gx + dx, gz + dz).streets) {
            const st = G.streets[id], [s, o] = G.toStreet(id, x, z), p = G.streetPt(id, s, o);
            out = Math.min(out, Math.max(Math.abs(o) - st.half, Math.hypot(p.x - x, p.z - z) - st.half));
          }
        if (out > worst) { worst = out; where = `t${j.st.simTime.toFixed(0)} city ${j.st.city} at ${x.toFixed(1)},${z.toFixed(1)}`; }
      }
    }
    console.log(`seed ${seed}: ${driven} tractor steps driven, worst ${worst.toFixed(2)} m into a block${where ? ` (${where})` : ""}`);
    if (!driven) errs.push(`seed ${seed}: no tractor-trailer drove`);
    if (!scrubbed) errs.push(`seed ${seed}: no tractor route scrubbed`);
    if (worst > CUT_MAX) errs.push(`seed ${seed}: trailer ${worst.toFixed(2)} m into a block at ${where}`);
  }
  if (errs.length) { console.error(errs.join("\n")); proc.exit(1); }
  console.log("offtrack ok");
}
