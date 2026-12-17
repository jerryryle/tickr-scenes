// Test: traffic passes the truck parked at its stop. Replays cities where cars once stood behind it
// or beside it for good while it worked a stop, and fails if a car
// going its way stands still within 30 m behind it and 12 m ahead of it, within a lane either side,
// for longer than STILL_MAX while it is parked. Not counted is one holding at a junction's line,
// where it waits its turn, or at a red light's line, or queued behind one that is. Nor is one held
// by the truck ahead of it in its lane that traffic finds it can't pass in the inner lane (byTruck
// without passStill), because something parked reaches that lane too. The truck angled at its stop
// with its ramp out across the inner lane does so, as do the truck and its spare at a swap.
// Seed 1's cities 0, 4 and 5 and seed 2's city 1: cars out of a left turn behind it, their path
// easing them back into its lane, stopped behind its ramp's work area (traffic.ts, the merge hold),
// and cars part way over to pass it took the oncoming lane for the one they moved into.
// Seed 2's city 4 and seed 5's city 3: cars turning in round the corner just behind it were held in
// their turn behind its ramp's work area until they could move over (traffic.ts, `tail`).
// Seed 11's city 0: an SUV turning right into the kerb lane past it, parked in the inner lane, was
// pointed across the street and took it for just in front of it (traffic.ts, `inLine`). Seed 4's
// city 5: a wagon booked through a junction waited for a sedan that had turned in round the corner
// and stood behind it, its tail in the junction, while the sedan waited for the wagon to clear the lane beside it (traffic.ts
// zoneStop). Seed 5's city 5: a Ryder truck finishing a left turn just behind it found it on its
// way, judged along its path easing back to the kerb lane, and stood in the turn (traffic.ts
// `holdTurn`). Seed 3442198800's city 2: a pickup behind it waited for the lane beside it to clear
// of a hatch still in its turn behind, which stood stuck behind the pickup (traffic.ts,
// otherLaneBlocked). In the same city an ice cream van in the inner lane past it, drawn along its
// path easing into that lane for a left turn on, swung its tail into the truck's nose and stood
// there (traffic.ts sqIn). Seed 34's city 4: a sedan turned in behind it waited for the lane beside
// it, where a wagon stood held at its junction's line behind it, its way out perhaps blocked by the
// sedan (traffic.ts, otherLaneBlocked). Seed 3442198800's city 2 again: a bus 1.7 m behind it, just
// past a left turn and still on the turn's curve, counted as turning and could not move over
// (traffic.ts, `tail`). Traffic has shifted since several of these were found, and four of the
// cases no longer arise with their fix switched off: seed 4's city 5 for zoneStop, seed 5's city 5
// for `holdTurn`, and seed 3442198800's city 2 for the hatch and the ice cream van. Seed 4's city 5
// and seed 5's city 5 are dropped from the cases, and so is seed 4's city 2, a sedan held by where
// it would have been before it moved over (traffic.ts swingsInto), since Ravensgate was redrawn as
// a hill town and its stop's block is gone. Two staged cases at seed 18's second stop, where
// the truck's ramp room reaches back to the corner, take their place. In the first, a Ryder turning
// left in stood in its turn without `holdTurn`, and past it, held in the inner lane, it was drawn on
// the chord of its path easing back to the kerb, 0.35 m toward the truck and too close to pass
// (traffic.ts, where a car drawn square takes no chord). In the second, a Ryder turning right in,
// pulled into the junction before its wide swing, took the ramp room for in its lane and stood
// there (traffic.ts turnAhead). The second is played in winter too: the lane beside the truck was full
// as the Ryder came to its turn, and it drove on against the ramp room with no space left to pull
// out (traffic.ts turnOut). Each fails unless its cast Ryder passes the truck. zoneStop stays
// unguarded: staging it needs a cast car standing in the inner lane, which no cast car can yet.
// It also fails if a car's middle moves more than JUMP_MAX across its heading in one step, or its
// heading turns more than TURN_MAX, or if one standing still moves CREEP_MAX across without rolling on:
// cars wedged behind the truck once crept sideways round it (traffic.ts LAT_PER_V). Seed 5's city 1: cars part way back to the kerb lane after a
// left turn, the merge hold starting with something parked ahead, were snapped up to 2.8 m back into
// the inner lane, and then, kept in place against the easing, swung up to 19 degrees (traffic.ts,
// the merge hold and heldIn). A corner taken at speed turns about 8 degrees in a step.
// A case is kept only while a car going the truck's way passes it parked, from behind it to ahead of
// it, and the test fails when none does.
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
// long it runs. A staged case gives visit 0 alone, its city the seed's first, with cars cast into it
// (visits.ts CarCast).
type Case = { seed: number; city: number; from: number; secs?: number; visits: [VisitSpec, VisitSpec?] };
const CASES: Case[] = [
  {"seed":1,"city":0,"from":0,"secs":1909,"visits":[{"city":"coastal-twin-peaks-bay","arriveBy":"r57","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":1,"dressing":605305889,"gags":3049890883,"drive":1,"stops":[]},{"city":"port-north-harbor","arriveBy":"r26","freight":{"cargo":"drums","units":4,"truck":"box26"},"index":1,"season":"winter","weather":"snow","snow":true}]},
  {"seed":1,"city":4,"from":13.7,"secs":1909,"visits":[{"city":"coastal-seacliff","arriveBy":"r83","truck":"box26","season":"autumn","weather":"overcast","snow":false,"freight":{"cargo":"comicBundles","units":5,"truck":"box26"},"index":4,"clock":7626.3,"jobs":1,"dressing":2423433980,"gags":86789780,"drive":1,"stops":[]},{"city":"fair-futura","arriveBy":"r49","freight":{"cargo":"plasticPellets","units":4,"truck":"box26"},"index":5,"season":"winter","weather":"snow","snow":true}]},
  {"seed":1,"city":5,"from":65.5,"secs":1909,"visits":[{"city":"fair-futura","arriveBy":"r49","truck":"box26","season":"winter","weather":"snow","snow":true,"freight":{"cargo":"plasticPellets","units":4,"truck":"box26"},"index":5,"clock":9484.5,"jobs":1,"dressing":1750964675,"gags":1788265175,"drive":1,"stops":[]},{"city":"metro-empire-point","arriveBy":"r27","freight":{"cargo":"souvenirCrates","units":8,"truck":"box26"},"index":6,"season":"spring","weather":"clear","snow":false}]},
  {"seed":2,"city":1,"from":0,"secs":2017,"visits":[{"city":"coastal-fogcrest","arriveBy":"r42","truck":"box26","season":"winter","weather":"cloudy","snow":false,"freight":{"cargo":"parcels","units":8,"truck":"box26"},"index":1,"clock":2018,"jobs":2,"dressing":4178746348,"gags":3453845308,"drive":2,"stops":[]},{"city":"metro-grand-central","arriveBy":"r24","freight":{"cargo":"boxes","units":8,"truck":"box26"},"index":2,"season":"spring","weather":"clear","snow":false}]},
  {"seed":2,"city":3,"from":1871,"secs":2017,"visits":[{"city":"desert-palm-vista","arriveBy":"r68","truck":"box26","season":"summer","weather":"clear","snow":false,"freight":{"cargo":"appliances","units":3,"truck":"box26"},"index":3,"clock":6201,"jobs":2,"dressing":381437790,"gags":3971942911,"drive":2,"stops":[{"stops":[{"kind":"pickup","at":"-7,10","cargo":"kegs","units":8,"job":16},{"kind":"drop","at":"-6,6","cargo":"kegs","units":4,"job":16},{"kind":"drop","at":"-3,4","cargo":"kegs","units":4,"job":16}],"counter":19,"noSwap":false,"intercity":false},{"stops":[{"kind":"pickup","at":"-5,1","cargo":"bagged","units":2,"job":24},{"kind":"drop","at":"-6,-2","cargo":"bagged","units":2,"job":24}],"counter":24,"noSwap":true,"intercity":false},{"stops":[{"kind":"pickup","at":"-10,4","cargo":"produce","units":9,"job":27},{"kind":"depart"}],"counter":27,"noSwap":true,"intercity":true}]},{"city":"mainstreet-willow-creek","arriveBy":"r29","freight":{"cargo":"produce","units":9,"truck":"box26"},"index":4,"season":"autumn","weather":"overcast","snow":false}]},
  {"seed":5,"city":3,"from":170.2,"secs":1940,"visits":[{"city":"brick-ironworks","arriveBy":"r62","truck":"box26","season":"summer","weather":"clear","snow":false,"freight":{"cargo":"appliances","units":4,"truck":"box26"},"index":3,"clock":5652.8,"jobs":5,"dressing":3752608673,"gags":2011887867,"drive":5,"stops":[]},{"city":"metro-midtown","arriveBy":"r40","freight":{"cargo":"kegs","units":8,"truck":"box26"},"index":4,"season":"autumn","weather":"rain","snow":false}]},
  {"seed":11,"city":0,"from":0,"secs":2066,"visits":[{"city":"mainstreet-willow-creek","arriveBy":"r85","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":11,"dressing":1468887689,"gags":724749465,"drive":11,"stops":[]},{"city":"desert-palm-vista","arriveBy":"r29","freight":{"cargo":"appliances","units":4,"truck":"box26"},"index":1,"season":"winter","weather":"cloudy","snow":false}]},
  {"seed":5,"city":1,"from":0,"secs":1940,"visits":[{"city":"desert-saguaro-springs","arriveBy":"r60","truck":"box26","season":"winter","weather":"overcast","snow":false,"freight":{"cargo":"aleBarrels","units":4,"truck":"box26"},"index":1,"clock":1941,"jobs":5,"dressing":52665795,"gags":4047671132,"drive":5,"stops":[]},{"city":"mainstreet-maple-falls","arriveBy":"r34","freight":{"cargo":"kegs","units":6,"truck":"box26"},"index":2,"season":"spring","weather":"cloudy","snow":false}]},
  {"seed":3442198800,"city":2,"from":154,"secs":2063,"visits":[{"city":"port-north-harbor","arriveBy":"r26","truck":"box26","season":"spring","weather":"rain","snow":false,"freight":{"cargo":"kegs","units":8,"truck":"box26"},"index":2,"clock":3974,"jobs":3442198800,"dressing":1702128717,"gags":2603764643,"drive":3442198800,"stops":[{"stops":[{"kind":"pickup","at":"5,2","cargo":"carTires","units":4,"job":16},{"kind":"drop","at":"6,2","cargo":"carTires","units":2,"job":16},{"kind":"drop","at":"10,3","cargo":"carTires","units":2,"job":16}],"counter":16,"noSwap":false,"intercity":false}]},{"city":"mainstreet-cedar-junction","arriveBy":"r73","freight":{"cargo":"truckTires","units":4,"truck":"box26"},"index":3,"season":"summer","weather":"clear","snow":false}]},
  {"seed":34,"city":4,"from":118.1,"secs":1882,"visits":[{"city":"fair-futura","arriveBy":"r49","truck":"box26","season":"autumn","weather":"rain","snow":false,"freight":{"cargo":"vacuumTubes","units":6,"truck":"box26"},"index":4,"clock":7413.9,"jobs":34,"dressing":2489039941,"gags":3101306192,"drive":34,"stops":[]},{"city":"port-puget-point","arriveBy":"r87","freight":{"cargo":"souvenirCrates","units":8,"truck":"box26"},"index":5,"season":"winter","weather":"snow","snow":true}]},
  // Staged: a Ryder turning left, then one turning right, into the street just behind the truck at
  // seed 18's second stop, its ramp room reaching back to the corner.
  {"seed":18,"city":0,"from":0,"secs":470,"visits":[{"cast":[{"car":"ryder","at":"-2,1009","from":"-2,9","moves":["L"],"when":{"stop":1},"before":25}]}]},
  {"seed":18,"city":0,"from":0,"secs":470,"visits":[{"cast":[{"car":"ryder","at":"-2,1009","from":"-2,10","moves":["R"],"when":{"stop":1},"before":25}]}]},
  {"seed":18,"city":0,"from":0,"secs":470,"visits":[{"season":"winter","cast":[{"car":"ryder","at":"-2,1009","from":"-2,10","moves":["R"],"when":{"stop":1},"before":25}]}]},
];
{
  const proc = (globalThis as any).process, STILL_MAX = 20, CREEP_MAX = 0.01, JUMP_MAX = 0.25, TURN_MAX = 10, errs: string[] = [];
  for (const { seed, city, from, secs, visits } of CASES) {
    const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), traffic = new Traffic();
    const j = new Journey(readConfig({ seed } as any), 0, "autumn", { visits: visits[1] ? { 0: visits[0], 1: visits[1] } : { 0: visits[0] } });
    j.attachLife(new StreetLife(traffic, new Crowd(streetProbes), new Blimp()));
    // (Whether car c waits at a junction's line, or at the line of the light it stops for (traffic.ts
    // drive: its front 0.8 m short), itself or queued behind a few cars. Stopping for a light further
    // on is not waiting at it.)
    const atLight = (x: any) => {
      const k = x.stopFor, n = x.path.signals.length, sg = k < 0 ? null : k < n ? x.path.signals[k] : x.next?.signals[0];
      return !!sg && Math.abs((k < n ? 0 : x.path.length) + sg.sLine - 0.8 - x.kind.len / 2 - x.s) < 1.5;
    };
    const atLine = (c: any) => {
      for (let k = 0, x = c; k < 6 && x; k++, x = (traffic as any).byId.get(x.blockedBy)) if (x.held || atLight(x)) return true;
      return false;
    };
    const held = new Map<number, number>(), last = new Map<number, [number, number, unknown, number]>();
    let most = 0, jumps = 0, passed = 0, castPassed = false;
    const behind = new Set<number>(), cast = new Set<number>();
    while (j.st.simTime < from - 1e-6) j.step();
    const t0 = j.st.simTime;
    while (j.st.simTime < from + secs!) {
      j.step();
      for (const c of (traffic as any).cars) {
        const l = last.get(c.id);
        if (l && l[2] === c.path && !c.cable) {
          const lat = Math.abs((c.x - l[0]) * Math.sin(c.h) + (c.z - l[1]) * Math.cos(c.h));
          const roll = Math.abs((c.x - l[0]) * Math.cos(c.h) - (c.z - l[1]) * Math.sin(c.h));
          const turn = Math.abs(Math.atan2(Math.sin(c.h - l[3]), Math.cos(c.h - l[3]))) * 180 / Math.PI;
          // (A vehicle's wheels take it across only as it rolls on.)
          if (c.v < 0.05 && lat > CREEP_MAX + roll * 0.5 && jumps++ < 3) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} slid ${lat.toFixed(3)} m sideways standing still (at ${(j.st.simTime - t0).toFixed(0)} s)`);
          if (lat > JUMP_MAX && jumps++ < 3) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} jumped ${lat.toFixed(2)} m sideways (at ${(j.st.simTime - t0).toFixed(0)} s)`);
          // (Not one turned round end for end, drawn so at once: drive.)
          if (turn > TURN_MAX && turn < 170 && jumps++ < 3) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} swung ${turn.toFixed(0)} degrees in a step (at ${(j.st.simTime - t0).toFixed(0)} s)`);
        }
        last.set(c.id, [c.x, c.z, c.path, c.h]);
      }
      if (j.st.mode !== "dwell") { held.clear(); behind.clear(); continue; }
      const h = j.pose.h, fx = Math.cos(h), fz = -Math.sin(h);
      for (const c of (traffic as any).cars) {
        const rx = c.x - j.pose.x, rz = c.z - j.pose.z, along = rx * fx + rz * fz, side = rx * -fz + rz * fx;
        const near = !c.cable && Math.cos(c.h - h) > 0.7 && along > -30 && along < 12 && Math.abs(side) < 5;
        const t = near && c.v < 0.05 && !atLine(c) && !(c.byTruck && !c.passStill) ? (held.get(c.id) ?? 0) + SIM_DT : 0;
        held.set(c.id, t);
        // (A car going its way passes it: from behind it to ahead of it in one stop.)
        if (c.way) cast.add(c.id);
        if (!c.cable && Math.cos(c.h - h) > 0.7 && Math.abs(side) < 5) { if (along < -5 && along > -30) behind.add(c.id); else if (along > 5 && behind.delete(c.id)) { passed++; if (cast.has(c.id)) castPassed = true; } }
        if (t > most) most = t;
        if (t > STILL_MAX && t - SIM_DT <= STILL_MAX) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} stood ${STILL_MAX} s by the parked truck (at ${(j.st.simTime - t0).toFixed(0)} s, ${along.toFixed(1)} m along it, ${side.toFixed(1)} m to the side)`);
      }
    }
    console.log(`passing: seed ${seed} city ${city}, longest stand by the parked truck ${most.toFixed(0)} s, ${passed} cars passed it`);
    if (!passed) errs.push(`seed ${seed} city ${city}: no car passed the parked truck, so the case no longer reaches its stop`);
    if (visits[0].cast && !castPassed) errs.push(`seed ${seed} city ${city}: the cast car never passed the parked truck`);
  }
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
