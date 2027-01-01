// Test: whole visits to the surreal town (src/cities, `surreal-otherwise`), in by each of its roads. Each visit ends, a truck in one piece keeps off the
// carriers' roads and a tractor-trailer off the marvels' streets, the truck never stands still in a marvel, between them the visits drive every marvel that has a way,
// and at least four in five of them cross the plain.
// It prints when each marvel begins, for a run spec's `at`, and the kerb stops and which of them were impossible ones. It passes with a word where the catalogue has no such town.
// Args (all optional): the journey's seed, 40 by default, how many visits by each road, 3 by default, and the one road to try
// (0 to 4), without which it tries them all and also checks that every marvel with a way is driven.
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { catalogue } from "../src/world.ts";
import { MARVEL_WAYS } from "../src/city-surreal/marvel-ways.ts";
import type { MarvelId } from "../src/city-surreal/marvels.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { climbWall } from "../src/city-surreal/surreal-climb.ts";
import { waysFrom } from "../src/visits.ts";
import "../tools/ruleblocks.ts";
{
  const proc = (globalThis as any).process, seed0 = Number(proc.argv[2] ?? 40), each = Number(proc.argv[3] ?? 3), only = proc.argv[4], errs: string[] = [], err = (s: string) => { if (errs.length < 40) errs.push(s); };
  const town = catalogue().find((F) => F.id === "surreal-otherwise");
  if (!town) console.log("there is no surreal town in the catalogue yet");
  else {
    const roads = catalogue().flatMap((F) => waysFrom(F).filter((w) => w.to === town)).filter((_, i) => only === undefined || i === Number(only)), driven = new Set<MarvelId>();
    let over = 0;   // (the visits that crossed the plain)
    for (const w of roads) for (let n = 0; n < each; n++) {
      const seed = seed0 + n, j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { 0: { city: town.id, arriveBy: w.road.id } }, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles, climb: climbWall } } as any), runs: string[] = [], odd: string[] = [], name = `${w.road.id} seed ${seed}`;
      let was = "", still = 0, mins = 0, stops = 0, kerb = 0, dwelt = -1;
      for (let k = 0; k < 90 * 600 && j.st.city === 0; k++) {
        mins = j.st.step / 600; stops = j.st.stopsDone; j.step();
        const st = j.st, M = st.marvel, on = M && M.t < MARVEL_WAYS[M.id]!.secs ? `${M.id} ${M.street}` : "", at = `${name}, ${(st.step * 0.1).toFixed(1)} s`;
        if (on && on !== was) { runs.push(`${M!.id} ${(st.step * 0.1).toFixed(1)}`); driven.add(M!.id); }
        still = on && st.v < 0.04 ? still + 1 : 0;
        if (still === 20) err(`${at}: the truck stands still in ${M!.id}`);
        if (st.mode === "drive") { const n = j.path?.nodes.findLast((q) => q.sOut <= st.s), s = n ? j.plan.graph.streets[n.to >> 1] : null; if (s?.marvel && st.truck === "tractor") err(`${at}: a tractor-trailer is on the street of ${s.marvel}`); if (s?.tags.service && st.truck !== "tractor") err(`${at}: a truck in one piece is on the carriers' road ${s.id}`); }
        // (No two impossible stops running are of one kind.)
        if (st.mode === "dwell" && dwelt !== st.stopsDone) {
          dwelt = st.stopsDone; const stop = st.stops[0], by = stop?.by as string | undefined;
          if (stop && (stop.kind === "pickup" || stop.kind === "drop") && !j.isDockStop(stop)) { kerb++; if (by) { if (odd.at(-1)?.startsWith(by)) err(`${at}: two stops running are both by ${by}`); odd.push(`${by} ${(st.step * 0.1).toFixed(1)}`); } }
        }
        was = on;
      }
      if (j.st.city === 0) err(`${name}: the visit has not ended after 90 minutes`);
      if (mins > 45) err(`${name}: the visit took ${mins.toFixed(0)} minutes`);
      if (runs.some((r) => r.startsWith("plain "))) over++;
      console.log(`${name}: ${mins.toFixed(1)} min, ${stops} stops, ${runs.length} marvels: ${runs.join(", ")}; ${odd.length} of ${kerb} kerb stops impossible: ${odd.join(", ")}`);
    }
    const never = (Object.keys(MARVEL_WAYS) as MarvelId[]).filter((id) => !driven.has(id));
    if (over < 0.8 * roads.length * each) err(`only ${over} of ${roads.length * each} visits crossed the plain`);
    if (never.length && only === undefined) err(`no visit drove ${never.join(", ")}`);
  }
  if (errs.length) { console.log(errs.join("\n")); proc.exit(1); }
}
