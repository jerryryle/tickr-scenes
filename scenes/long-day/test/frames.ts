// Test: a journey started from a start frame (journey.ts StartFrame) plays as the journey the
// frame was taken from. A scenario is played with its street life to a keyframe boundary, a frame
// is taken there, and a second journey started from the frame is stepped beside the first for
// FOLLOW seconds: the journey's state and the street life's saved state must agree at every
// step. The second journey then seeks before the frame (clamped to it) and ahead into what it
// played, and must land where the first was; its captured specs must keep the batches of stops
// it never played. Last, every pinned scenario (src/pinned.ts) must load and come to its
// `expect` in time.
// Args (all optional): <scenario> <frame time, s>. By default, mattress-dock-pickup at 120 s.
import { readConfig } from "../src/env.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { SCENARIOS } from "../src/scenarios.ts";
import { newJourney, startTime } from "../src/simrun.ts";
import type { Journey } from "../src/journey.ts";
import type { StreetLife } from "../src/life.ts";
import type { Scenario } from "../src/scenario.ts";
import { seasonAt } from "../src/climate.ts";
import { runClock } from "../tools/run/spec.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const FOLLOW = 180;   // s: how long the two journeys are stepped side by side
const WALL0 = Date.UTC(2026, 9, 14, 19);   // (noon on the US west coast: a clock for the street life's hours)
const errs: string[] = [];
// (A scenario with a clock plays on it, as a test render does: tools/run.ts.)
const setupOf = (sc: Scenario) => {
  const wall0 = sc.clock ? runClock(sc.clock).wall0 : WALL0;
  return { cfg: readConfig({ seed: sc.seed ?? 1 } as SceneEnv), season: sc.clock ? seasonAt(new Date(wall0)) : "autumn" as const, scenario: sc, wall0, probes };
};

// The journey's state and the street life's, as a keyframe saves them, with every object's keys
// sorted: a field the state gains after a restore comes last in its object.
const sorted = (_k: string, v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : v;
const stateOf = (j: Journey, life: StreetLife) => JSON.stringify({ st: j.st, accel: j.accel, lastStep: j.lastStep, lightAhead: j.lightAhead }, sorted) + "\n" + JSON.stringify(JSON.parse(life.save()), sorted);
// Where two states first differ, for the report: the key path and a little context.
function firstDiff(a: string, b: string) {
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return `at char ${i}: ...${a.slice(Math.max(0, i - 80), i + 40)}... / ...${b.slice(Math.max(0, i - 80), i + 40)}...`;
}

{
  const name = argv[0] ?? "mattress-dock-pickup", at = Number(argv[1] ?? 120), sc = SCENARIOS[name];
  if (!sc) { console.log(`frames: no scenario ${name}`); proc.exit(2); }
  const { visits } = sc, scA: Scenario = { seed: sc.seed, visits };
  const A = newJourney(setupOf(scA), 0); A.journey.advanceTo(at);
  const frame = A.journey.frame();
  const B = newJourney(setupOf({ ...scA, frame }), at);
  const marks = new Map<number, string>();
  let diverged = -1;
  for (let k = 0; k <= FOLLOW * 10; k++) {
    const sa = stateOf(A.journey, A.life), sb = stateOf(B.journey, B.life);
    if (sa !== sb) { diverged = k; errs.push(`${name}: the journey from the frame at ${at} s differs from the one it was taken from ${(k / 10).toFixed(1)} s on, ${firstDiff(sa, sb)}`); break; }
    if (k % 300 === 150) marks.set(A.journey.st.step, sa);
    A.journey.step(); B.journey.step();
  }
  if (diverged < 0) {
    // (Seeks: before the frame lands on it, and ahead into what it played lands where A was.)
    const ref = newJourney(setupOf({ ...scA, frame }), at);
    B.journey.seekTo(at - 50);
    if (B.journey.st.simTime !== at || stateOf(B.journey, B.life) !== stateOf(ref.journey, ref.life)) errs.push(`${name}: a seek before the frame lands at ${B.journey.st.simTime.toFixed(1)} s, not on the frame`);
    for (const [step, s] of marks) {
      B.journey.seekTo(step / 10);
      const sb = stateOf(B.journey, B.life);
      if (sb !== s) errs.push(`${name}: a seek to ${(step / 10).toFixed(1)} s from the frame lands elsewhere than the journey played there, ${firstDiff(s, sb)}`);
    }
    const ca = JSON.stringify(A.journey.captureSpecs()[0].stops), cb = JSON.stringify(B.journey.captureSpecs()[0].stops);
    if (ca !== cb) errs.push(`${name}: the specs captured from the frame's journey write other stops than its source's: ${firstDiff(ca, cb)}`);
    console.log(`frames: ${name} from a frame at ${at} s (${((frame.journey.length + frame.life.length) / 1000).toFixed(0)} KB) plays as its source for ${FOLLOW} s, and seeks and captures as it does`);
  }
}

// Every pinned scenario: it loads, and comes to its expectation in time.
for (const [name, sc] of Object.entries(SCENARIOS)) {
  if (!sc.frame) continue;
  let run: ReturnType<typeof newJourney>;
  try { const st = startTime(setupOf(sc)); run = newJourney(st.setup, st.base); } catch (e) { errs.push(`${name}: ${(e as Error).message}`); continue; }
  const j = run.journey, t0 = j.st.simTime, ex = sc.expect;
  if (!ex) { console.log(`frames: ${name} loads (no expectation)`); continue; }
  while (!ex.holds(j, run.life) && j.st.simTime - t0 < ex.within) j.step();
  if (ex.holds(j, run.life)) console.log(`frames: ${name} loads, and ${ex.what} ${(j.st.simTime - t0).toFixed(1)} s after its frame`);
  else errs.push(`${name}: ${ex.what} not within ${ex.within} s of its frame (recapture it: make capture SCENARIO=${name})`);
}
if (errs.length) { for (const e of errs) console.log(`FAIL ${e}`); proc.exit(1); }
