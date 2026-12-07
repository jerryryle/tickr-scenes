// Test: a city running late never puts the truck on the road with a jump. A city's time is a
// guideline (journey.ts): late, the truck finishes what it is doing and drives out, and the next
// city waits for it. Seed 1457485684's city 9, unloading kegs as the old fixed slot ran out, was put
// on the road at a gate, 588 m in one step. Replays the city from its start through the hand-over to
// the next; fails on a forced leave, or the truck moving further in one step than it can. A case is
// kept only while its truck still leaves town late, and the test fails when it leaves on time. Seed
// 3's city 3 (a final pickup that ran long) and seed 500's city 11 (a jump up into a garage out of
// the inner lane, route.ts) were dropped once their trucks left on time
// (docs/scenario-refactor-plan.md, commit 12).
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import * as THREE from "three@0.187.0";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";
// Each case is a city where it happened as the journey once played it, captured as visit specs
// (visits.ts VisitSpec) for that city and the next and played as visits 0 and 1: `city` is the
// city's index when it was found, `from` the seconds into the visit its run starts (its start).
type Case = { seed: number; city: number; from: number; secs?: number; visits: [VisitSpec, VisitSpec] };
const CASES: Case[] = [
  {"seed":1457485684,"city":9,"from":0,"visits":[{"city":"coastal-golden-hollow","arriveBy":"r54","truck":"tractor","season":"winter","weather":"fog","snow":false,"freight":{"cargo":"pallets","units":4,"truck":"tractor"},"index":9,"clock":17678,"jobs":1457485684,"dressing":3588520196,"gags":2150396040,"drive":1457485684,"stops":[]},{"city":"desert-dry-gulch","arriveBy":"r1","freight":{"cargo":"restaurantSupply","units":6,"truck":"box16"},"index":10,"season":"spring","weather":"clear","snow":false}]},
];
{
  const proc = (globalThis as any).process, errs: string[] = [];
  for (const { seed, city, visits } of CASES) {
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: { 0: visits[0], 1: visits[1] } });
    // (With its street life, which holds the truck up as on a board: without it the truck leaves on time.)
    const scene = new THREE.Scene();
    j.attachLife(new StreetLife(new Traffic(), new Crowd({ doors: kerbDoors, pavement: pavementObstacles }), new Blimp()));
    const period = j.period, t0 = 0;
    let forced = 0, px = j.pose.x, pz = j.pose.z, pm = j.st.mode, pt = j.st.truck;
    j.onEvent = (l) => { if (/forced onto the road/.test(l)) forced++; };
    let dep = -1;
    while (j.st.city === 0 && j.st.simTime < t0 + 3 * period) {
      j.step();
      const d = Math.hypot(j.pose.x - px, j.pose.z - pz);
      // (Not into the next city's frame: the world is moved under the truck there, country -> inbound;
      // nor at a swap, the new truck's pose its own rear axle.)
      // (Further than its step along its way, by a margin: a lane change's shift sideways, rounding.)
      if (d > Math.abs(j.lastStep) * 1.5 + 0.5 && !(pm === "country" && j.st.mode === "inbound") && pt === j.st.truck && errs.length < 10) errs.push(`seed ${seed} city ${city}: the truck jumped ${d.toFixed(0)} m, ${pm} -> ${j.st.mode} (at ${(j.st.simTime - t0).toFixed(1)} s)`);
      if (j.st.city === 0 && j.st.departAt >= 0) dep = j.st.departAt;
      px = j.pose.x; pz = j.pose.z; pm = j.st.mode; pt = j.st.truck;
    }
    console.log(`deadline: seed ${seed} city ${city}, ${forced} forced onto the road`);
    if (dep <= j.cfg.cityMinutes * 60) errs.push(`seed ${seed} city ${city}: the truck left on time, so the case no longer runs late`);
    if (forced) errs.push(`seed ${seed} city ${city}: forced onto the road ${forced} time(s)`);
  }
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
