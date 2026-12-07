// Test: no gridlock ever holds the truck for good. Replays a city where it once stood still in the
// street: seed 659803215's city 15, a tractor whose trailer would swing in across a car standing in
// the next lane. Nine more cases (seed 2539665337's cities 9 and 4, seed 3442198800's 66, 58, 59
// and 60, seed 11's 19 and 10 and seed 7's 7) were dropped once none of them reached its deadlock
// (docs/scenario-refactor-plan.md, commit 12). A case is kept only while a lot of clowns is sent out
// in it, and the test fails when none is.
// Held so (journey.ts JAM_HONK) the truck honks, to no avail; then the clowns come and carry off
// whatever holds it up (clowns.ts), as often as it takes. Fails if it stands still in the street
// (not at its stop) longer than HELD_MAX, or if a lot of clowns sent out finds nothing to lift.
// Run with any argument it reports each lot as it goes.
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { SIM_DT } from "../src/sim.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";

// (The city's doors and pavement for the vignettes, as the scene sets them: cityprobes.ts.)
const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };
// Each case is a city where it happened as the journey once played it, captured as visit specs
// (visits.ts VisitSpec) for that city and the next and played as visits 0 and 1: `city` is the
// city's index when it was found, `from` the seconds into the visit its run starts and `secs` how
// long it runs.
type Case = { seed: number; city: number; from: number; secs?: number; visits: [VisitSpec, VisitSpec] };
const CASES: Case[] = [
  {"seed":659803215,"city":15,"from":94.7,"secs":1956,"visits":[{"city":"port-rainier-bay","arriveBy":"r58","truck":"tractor","season":"summer","weather":"overcast","snow":false,"freight":{"cargo":"pallets","units":4,"truck":"tractor"},"index":15,"clock":29260.3,"jobs":659803215,"dressing":2218431125,"gags":795702215,"drive":659803215,"stops":[]},{"city":"coastal-bayview","arriveBy":"r71","freight":{"cargo":"restaurantSupply","units":8,"truck":"box26"},"index":16,"season":"autumn","weather":"overcast","snow":false}]},
];
{
  const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2), HELD_MAX = 75, errs: string[] = [];
  const verbose = argv.length >= 1;
  for (const { seed, city, from, secs, visits } of CASES) {
    const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), traffic = new Traffic(), crowd = new Crowd(streetProbes);
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: { 0: visits[0], 1: visits[1] } });
    j.attachLife(new StreetLife(traffic, crowd, new Blimp()));
    let held = 0, most = 0, at = 0, sent = 0, lifted = 0, seen = new Map<number, string>();
    while (j.st.simTime < from - 1e-6) j.step();
    const t0 = j.st.simTime;
    while (j.st.simTime < from + secs!) {
      j.step();
      const t = j.st.simTime - t0, lots = (crowd.clowns as any).waves as any[];   // (afresh: a load replaces it)
      for (const w of lots) if (seen.get(w.id) !== w.state) {
        if (w.state === "in") sent++;
        if (w.state === "lift") { if (w.load) lifted++; else if (errs.length < 10) errs.push(`seed ${seed} city ${city}: a lot of clowns found nothing to lift (at ${t.toFixed(0)} s)`); }
        if (verbose) console.log(`${t.toFixed(1)} s: lot ${w.id} ${w.state}${w.state === "in" ? ` for ${w.car >= 0 ? "car " + w.car : "someone on foot"} (held ${j.st.jamT!.toFixed(1)} s, ${j.st.mode}, off to the ${w.side < 0 ? "far" : "near"} side)` : w.state === "lift" && w.load ? ` ${"car" in w.load ? w.load.car.kind : "person"}` : ""}`);
      }
      seen = new Map(lots.map((w) => [w.id, w.state]));
      held = Math.abs(j.st.v) < 0.05 && ((j.st.mode === "drive" && j.st.stopS - j.st.s > 1) || (j.st.mode === "reverse" && j.st.s - j.st.backS > 0.05)) ? held + SIM_DT : 0;
      if (held > most) { most = held; at = j.st.simTime - t0; }
    }
    console.log(`gridlock: seed ${seed} city ${city}, longest stand ${most.toFixed(0)} s (to ${at.toFixed(0)} s into the city), ${sent} lots of clowns sent, ${lifted} lifted something`);
    if (!sent) errs.push(`seed ${seed} city ${city}: no lot of clowns was sent out, so the case no longer reaches its deadlock`);
    if (most > HELD_MAX) errs.push(`seed ${seed} city ${city}: the truck stood still in the street ${most.toFixed(0)} s (to ${at.toFixed(0)} s)`);
  }
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
