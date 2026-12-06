// Test: traffic passes the truck parked at its stop. Replays cities where cars once stood behind it
// or beside it for good while it worked a stop, to the end of the city's slot, and fails if a car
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
// city 2: a sedan stopped part way over and moved on over standing, and was held by where it would
// have been from before it did (traffic.ts swingsInto). Seed 4's city 5: a wagon booked through a
// junction waited for a sedan that had turned in round the corner and stood behind it, its tail in
// the junction, while the sedan waited for the wagon to clear the lane beside it (traffic.ts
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
// for `holdTurn`, and seed 3442198800's city 2 for the hatch and the ice cream van. Only a staged
// case would guard those fixes again.
// It also fails if a car's middle moves more than JUMP_MAX across its heading in one step, or its
// heading turns more than TURN_MAX. Seed 5's city 1: cars part way back to the kerb lane after a
// left turn, the merge hold starting with something parked ahead, were snapped up to 2.8 m back into
// the inner lane, and then, kept in place against the easing, swung up to 19 degrees (traffic.ts,
// the merge hold and heldIn). A corner taken at speed turns about 8 degrees in a step.
// Each case starts where it always has, at its slot (the city it was found in) times city 0's
// period, and is named by the city that time falls in, the city it replays.
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { SIM_DT } from "../src/sim.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";

// (The city's doors and pavement for the vignettes, as the scene sets them: cityprobes.ts.)
const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };
{
  const proc = (globalThis as any).process, STILL_MAX = 20, JUMP_MAX = 0.25, TURN_MAX = 10, errs: string[] = [];
  for (const [seed, city, slot] of [[1, 0, 0], [1, 4, 4], [1, 5, 5], [2, 1, 1], [2, 3, 4], [5, 3, 3], [11, 0, 0], [4, 2, 2], [5, 1, 1], [4, 4, 5], [5, 4, 5], [3442198800, 2, 2], [34, 4, 4]]) {
    const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial(), traffic = new Traffic();
    const period = new Journey(readConfig({ seed } as any), 0, "autumn").period;
    const t0 = slot * period, j = new Journey(readConfig({ seed } as any), t0, "autumn");
    if (j.st.city !== city) errs.push(`seed ${seed}: slot ${slot} starts in city ${j.st.city}, not ${city}`);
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
    let most = 0, jumps = 0;
    while (j.st.simTime < t0 + period - 1) {
      j.step();
      for (const c of (traffic as any).cars) {
        const l = last.get(c.id);
        if (l && l[2] === c.path && !c.cable) {
          const lat = Math.abs((c.x - l[0]) * Math.sin(c.h) + (c.z - l[1]) * Math.cos(c.h));
          const turn = Math.abs(Math.atan2(Math.sin(c.h - l[3]), Math.cos(c.h - l[3]))) * 180 / Math.PI;
          if (lat > JUMP_MAX && jumps++ < 3) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} jumped ${lat.toFixed(2)} m sideways (at ${(j.st.simTime - t0).toFixed(0)} s)`);
          // (Not one turned round end for end, drawn so at once: drive.)
          if (turn > TURN_MAX && turn < 170 && jumps++ < 3) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} swung ${turn.toFixed(0)} degrees in a step (at ${(j.st.simTime - t0).toFixed(0)} s)`);
        }
        last.set(c.id, [c.x, c.z, c.path, c.h]);
      }
      if (j.st.mode !== "dwell") { held.clear(); continue; }
      const h = j.pose.h, fx = Math.cos(h), fz = -Math.sin(h);
      for (const c of (traffic as any).cars) {
        const rx = c.x - j.pose.x, rz = c.z - j.pose.z, along = rx * fx + rz * fz, side = rx * -fz + rz * fx;
        const near = !c.cable && Math.cos(c.h - h) > 0.7 && along > -30 && along < 12 && Math.abs(side) < 5;
        const t = near && c.v < 0.05 && !atLine(c) && !(c.byTruck && !c.passStill) ? (held.get(c.id) ?? 0) + SIM_DT : 0;
        held.set(c.id, t);
        if (t > most) most = t;
        if (t > STILL_MAX && t - SIM_DT <= STILL_MAX) errs.push(`seed ${seed} city ${city}: a ${c.kind.id} stood ${STILL_MAX} s by the parked truck (at ${(j.st.simTime - t0).toFixed(0)} s, ${along.toFixed(1)} m along it, ${side.toFixed(1)} m to the side)`);
      }
    }
    console.log(`passing: seed ${seed} city ${city}, longest stand by the parked truck ${most.toFixed(0)} s`);
  }
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
