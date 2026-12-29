// Prints when things happen on a journey, without drawing it, so that a film can start at the right moment (make when): the
// journey's own log, which has its legs, stops, climbs and billboard ambushes. RUN is given as to make shot, less what
// only a drawn run has, and a time printed here is one that `at` takes.
// Args: RUN, how many seconds to play, and the words to look for (a regular expression; everything by default).
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { AMBUSH_TEST } from "../src/city-scifi/ambush-plan.ts";
import type { AmbushKind } from "../src/city-scifi/ambush-plan.ts";
import { readConfig } from "../src/env.ts";
import { newJourney, startTime } from "../src/simrun.ts";
import { SIM_DT } from "../src/sim.ts";
import { flownTime } from "./flownplay.ts";
import { OV_SEED, overpostVisits } from "./overpostvisits.ts";
import { parseRunSpec, runClock } from "./run/spec.ts";

(() => {
  const [, , run = "", secs = "600", words = ""] = (globalThis as any).process.argv, spec = parseRunSpec(run), sc = spec.scenario, find = new RegExp(words, "i");
  if (spec.overpost) { sc.visits = overpostVisits({ ...spec.overpost, jobs: spec.overpost.trial ? undefined : sc.seed }); sc.seed = OV_SEED; }
  if (spec.ambush) { AMBUSH_TEST.kind = spec.ambush.kind as AmbushKind; AMBUSH_TEST.from = spec.ambush.from; }
  const cfg = readConfig({} as any), clock = runClock(sc.clock ?? "2026-10-15T12:00:00-07:00 America/Los_Angeles");
  if (sc.seed !== undefined) cfg.seed = sc.seed;
  let t = 0, begun: unknown = null;
  const say = (line: string) => { if (find.test(line)) console.log(`${t.toFixed(1).padStart(7)} s  ${flownTime(t).padStart(6)}  ${line}`); };
  const { base, setup } = startTime({ cfg, season: "autumn", scenario: sc, wall0: clock.wall0, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles }, journeyLog: say });
  const { journey } = newJourney(setup, base);
  for (let k = Math.round(journey.st.simTime / SIM_DT); k * SIM_DT < base + Number(secs); k++) {
    t = k * SIM_DT; journey.step();
    // (The log gives an ambush's time as the leg is planned, a few seconds early. This is when its billboard comes out.)
    const A = journey.st.ambush ?? null;
    if (A && A !== begun && journey.st.mode === "drive" && journey.st.s >= A.s0) { begun = A; say(`the ambush (${A.kind}) begins`); }
  }
})();
