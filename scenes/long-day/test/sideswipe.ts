// Test: the truck and the traffic never drive into each other. Replays cities where they once did,
// and fails if the truck, moving, comes OVERLAP_MAX into the box of a
// vehicle that has stood still a second or more, or a vehicle, moving, comes that far into the truck.
// Seed 7's city 7: an ice cream van waiting just round a corner the truck turned, its body swinging
// onto it (the truck looked only ahead of its nose: one beside it drops back, but a standing one
// doesn't). Seed 11's city 5: a pickup in the next lane braking hard for its light as the truck
// moved over into that lane to turn. Seed 3's city 20 and seed 3442198800's city 63: a car stopped
// dead against the truck's nose, which then slid on along it. Seed 7's city 20: a car moving back
// into its lane, sideways into the truck beside it. Seed 11's city 6: a car moving over into the
// truck's lane just ahead of it, to turn. Seed 2539665337's city 16: a car turning beside it, its
// tail swinging out into the truck. Seed 11's city 24: a car crossing the truck's nose as it pulled
// out of a bay (pulling out, it looked for nothing short of where it waits for a gap). Every car
// now never steps into the truck, whatever else it misjudges (traffic.ts truckGap). Seed
// 3442198800's city 63 again, with more traffic about: a tractor's trailer swinging across a box
// truck waiting in the oncoming lane for it to go through (the truck looked out for those waiting
// on it with its cab, not its trailer: life.ts truckStop). Seed 1399257032's city 0: the truck
// pulling out of a bay, waiting for a gap with its nose already out across the lane it joins (the
// wait measured along its path, which swings round into the lane), an SUV driving into it side on
// and the two stuck so (life.ts outAt; the SUV, stuck, could not back out either, which
// traffic.ts clearWay's finer circles against the truck fix, but which this no longer reaches).
// Seed 2539665337's city 16 again: a van in the kerb lane moving over into the truck's lane to turn,
// across its nose as it came up behind, its tail swinging into it (traffic.ts TRUCK_CUT_ROOM).
// A case is kept only while a vehicle still comes within NEAR_MIN of the truck in it, and the test
// fails when none does. Seed 11's city 5, seed 7's city 20 and seed 1399257032's city 0 were dropped
// once none came that close (docs/scenario-refactor-plan.md, commit 12).
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { SPECS, TRAILER, truckExtents } from "../src/truckspec.ts";
import { hitched } from "../src/styles.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";

// (The city's doors and pavement for the vignettes, as the scene sets them: cityprobes.ts.)
const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };
// Each case is a city where it happened as the journey once played it, captured as visit specs
// (visits.ts VisitSpec) for that city and the next and played as visits 0 and 1: `city` is the
// city's index when it was found, `from` the seconds into the visit its run starts and `secs` how
// long it runs.
type Case = { seed: number; city: number; from: number; secs?: number; visits: [VisitSpec, VisitSpec] };
const CASES: Case[] = [
  {"seed":7,"city":7,"from":163,"secs":2043,"visits":[{"city":"mainstreet-elm-grove","arriveBy":"r78","truck":"box26","season":"summer","weather":"clear","snow":false,"freight":{"cargo":"paper","units":8,"truck":"box26"},"index":7,"clock":14145,"jobs":7,"dressing":1798161949,"gags":3930663204,"drive":7,"stops":[{"stops":[{"kind":"pickup","at":"4,-11","cargo":"parcels","units":8,"job":4},{"kind":"pickup","at":"1,-9","cargo":"produce","units":10,"job":17},{"kind":"drop","at":"3,-7","cargo":"produce","units":10,"job":17},{"kind":"drop","at":"3,-12","cargo":"parcels","units":3,"job":4},{"kind":"drop","at":"6,-12","cargo":"parcels","units":3,"job":4},{"kind":"drop","at":"8,-12","cargo":"parcels","units":2,"job":4}],"counter":17,"noSwap":false,"intercity":false}]},{"city":"port-puget-point","arriveBy":"r65","freight":{"cargo":"bagged","units":4,"truck":"box26"},"index":8,"season":"autumn","weather":"clear","snow":false}]},
  {"seed":3,"city":20,"from":1047,"secs":2025,"visits":[{"city":"coastal-fogcrest","arriveBy":"r42","truck":"box26","season":"autumn","weather":"overcast","snow":false,"freight":{"cargo":"boxes","units":8,"truck":"box26"},"index":20,"clock":39473,"jobs":3,"dressing":382299606,"gags":375218800,"drive":3,"stops":[{"stops":[{"kind":"pickup","at":"-10,11","cargo":"mattresses","units":4,"job":4},{"kind":"pickup","at":"-1,11","cargo":"bagged","units":3,"job":21},{"kind":"drop","at":"-3,9","cargo":"bagged","units":3,"job":21},{"kind":"drop","at":"-9,10","cargo":"mattresses","units":4,"job":4}],"counter":21,"noSwap":false,"intercity":false}]},{"city":"metro-new-harbor-city","arriveBy":"r80","freight":{"cargo":"bagged","units":4,"truck":"box26"},"index":21,"season":"winter","weather":"clear","snow":true}]},
  {"seed":3442198800,"city":65,"from":1504,"secs":2063,"visits":[{"city":"brick-foundry-falls","arriveBy":"r25","truck":"box16","season":"winter","weather":"snow","snow":true,"freight":{"cargo":"parcels","units":8,"truck":"box16"},"index":65,"clock":128528,"jobs":3442198800,"dressing":235006103,"gags":1214118581,"drive":3442198800,"stops":[{"stops":[{"kind":"swap","at":"-10,-2","truck":"box26","job":21},{"kind":"pickup","at":"1,-12","cargo":"beverages","units":16,"job":21},{"kind":"drop","at":"3,-8","cargo":"beverages","units":5,"job":21},{"kind":"drop","at":"7,-8","cargo":"beverages","units":6,"job":21},{"kind":"drop","at":"3,-6","cargo":"beverages","units":5,"job":21}],"counter":21,"noSwap":false,"intercity":false},{"stops":[{"kind":"pickup","at":"8,-1","cargo":"parcels","units":8,"job":89},{"kind":"depart"}],"counter":89,"noSwap":false,"intercity":true}]},{"city":"metro-empire-point","arriveBy":"r45","freight":{"cargo":"parcels","units":8,"truck":"box26"},"index":66,"season":"spring","weather":"rain","snow":false}]},
  {"seed":11,"city":6,"from":711,"secs":2066,"visits":[{"city":"port-ferryport","arriveBy":"r72","truck":"box26","season":"spring","weather":"rain","snow":false,"freight":{"cargo":"mattresses","units":4,"truck":"box26"},"index":6,"clock":11691,"jobs":11,"dressing":3413278819,"gags":371081055,"drive":11,"stops":[{"stops":[{"kind":"pickup","at":"3,1","cargo":"bagged","units":2,"job":18},{"kind":"drop","at":"5,0","cargo":"bagged","units":2,"job":18}],"counter":18,"noSwap":false,"intercity":false},{"stops":[{"kind":"swap","at":"4,-1","truck":"reefer","job":19},{"kind":"pickup","at":"10,-3","cargo":"seafood","units":9,"job":19},{"kind":"drop","at":"10,7","cargo":"seafood","units":9,"job":19}],"counter":19,"noSwap":false,"intercity":false}]},{"city":"coastal-fogcrest","arriveBy":"r67","freight":{"cargo":"pallets","units":4,"truck":"tractor"},"index":7,"season":"summer","weather":"clear","snow":false}]},
  {"seed":2539665337,"city":15,"from":1643,"secs":1946,"visits":[{"city":"coastal-twin-peaks-bay","arriveBy":"r57","truck":"box26","season":"summer","weather":"clear","snow":false,"freight":{"cargo":"paper","units":13,"truck":"box26"},"index":15,"clock":29509,"jobs":2539665337,"dressing":1061105417,"gags":3462661134,"drive":2539665337,"stops":[{"stops":[{"kind":"pickup","at":"-10,0","cargo":"carTires","units":4,"job":19},{"kind":"pickup","at":"-11,1","cargo":"boxes","units":8,"job":40},{"kind":"drop","at":"-11,-1","cargo":"boxes","units":3,"job":40},{"kind":"drop","at":"-11,-2","cargo":"carTires","units":4,"job":19},{"kind":"drop","at":"-12,-1","cargo":"boxes","units":3,"job":40},{"kind":"drop","at":"-7,-1","cargo":"boxes","units":2,"job":40}],"counter":40,"noSwap":false,"intercity":false},{"stops":[{"kind":"pickup","at":"-11,1","cargo":"boxes","units":8,"job":46},{"kind":"depart"}],"counter":46,"noSwap":true,"intercity":true}]},{"city":"brick-millbrook","arriveBy":"r44","freight":{"cargo":"boxes","units":8,"truck":"box26"},"index":16,"season":"autumn","weather":"clear","snow":false}]},
  {"seed":11,"city":25,"from":260,"secs":2066,"visits":[{"city":"mainstreet-cedar-junction","arriveBy":"r23","truck":"box26","season":"winter","weather":"overcast","snow":true,"freight":{"cargo":"parcels","units":8,"truck":"box26"},"index":25,"clock":49348,"jobs":11,"dressing":2305484063,"gags":480046439,"drive":11,"stops":[{"stops":[{"kind":"pickup","at":"-9,-11","cargo":"boxes","units":7,"job":17},{"kind":"drop","at":"-10,-12","cargo":"boxes","units":7,"job":17}],"counter":17,"noSwap":false,"intercity":false}]},{"city":"port-north-harbor","arriveBy":"r73","freight":{"cargo":"truckTires","units":4,"truck":"box26"},"index":26,"season":"spring","weather":"clear","snow":false}]},
];
{
  const proc = (globalThis as any).process, OVERLAP_MAX = 0.4, NEAR_MIN = 0.5, errs: string[] = [];
  // (How deep vehicle c's box comes into the truck's (its cab's, and a tractor's trailer's), negative
  // for the gap between them.)
  const overlap = (j: Journey, c: any) => {
    const E = truckExtents(j.st.truck, hitched(j.plan.style)), h = j.pose.h, fx = Math.cos(h), fz = -Math.sin(h), fw = SPECS[j.st.truck].fifthWheel;
    const box = (x: number, z: number, ax: number, az: number, a0: number, a1: number, w: number) => [[a0, -w], [a1, -w], [a1, w], [a0, w]].map(([a, b]) => [x + ax * a - az * b, z + az * a + ax * b]);
    const boxes = [box(j.pose.x, j.pose.z, fx, fz, fw !== undefined ? -1.5 : E.rear, E.front, 1.25)];
    if (fw !== undefined) { const th = h + j.hitchYaw; boxes.push(box(j.pose.x + fx * fw, j.pose.z + fz * fw, Math.cos(th), -Math.sin(th), TRAILER.rear, TRAILER.front, TRAILER.hw)); }
    const cb = box(c.x, c.z, Math.cos(c.h), -Math.sin(c.h), -c.kind.len / 2, c.kind.len / 2, c.kind.width / 2);
    let deep = -Infinity;
    for (const T of boxes) {
      let g = -Infinity;
      for (const P of [T, cb]) for (let i = 0; i < 4; i++) {
        const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l;
        const A = T.map(([x, z]) => x * nx + z * nz), B = cb.map(([x, z]) => x * nx + z * nz);
        g = Math.max(g, Math.min(...B) - Math.max(...A), Math.min(...A) - Math.max(...B));
      }
      deep = Math.max(deep, -g);
    }
    return deep;
  };
  for (const { seed, city, from, secs, visits } of CASES) {
    const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), traffic = new Traffic();
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: { 0: visits[0], 1: visits[1] } });
    j.attachLife(new StreetLife(traffic, new Crowd(streetProbes), new Blimp()));
    let deep = 0, deepAt = 0, near = -Infinity;
    while (j.st.simTime < from - 1e-6) j.step();
    const t0 = j.st.simTime;
    while (j.st.simTime < from + secs!) {
      j.step();
      if (j.st.mode === "country" || j.st.mode === "inbound") continue;
      for (const c of (traffic as any).cars as any[]) {
        // (The truck moving into one standing; or one moving into the truck.)
        if (Math.hypot(c.x - j.pose.x, c.z - j.pose.z) > 30) continue;
        if (!(Math.abs(j.st.v) > 0.3 && Math.abs(c.v) < 0.1 && c.stillT >= 1) && !(Math.abs(c.v) > 0.3)) continue;
        const d = overlap(j, c);
        near = Math.max(near, d);
        if (d > 0.3 && d > deep) { deep = d; deepAt = j.st.simTime - t0; }
      }
    }
    console.log(`sideswipe: seed ${seed} city ${city}, deepest contact ${deep.toFixed(2)} m`);
    if (near <= -NEAR_MIN) errs.push(`seed ${seed} city ${city}: no vehicle came within ${NEAR_MIN} m of the truck, so the case no longer reaches its contact`);
    if (deep > OVERLAP_MAX) errs.push(`seed ${seed} city ${city}: the truck and a vehicle came ${deep.toFixed(2)} m into each other (at ${deepAt.toFixed(0)} s)`);
  }
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
