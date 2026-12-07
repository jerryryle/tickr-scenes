// The headless assembly of a scenario (scenario.ts): its journey and the journey's street life, as
// the scene (longday.ts), the test entry (tools/run.ts), make replay and the tests all play it.
// Nothing here draws.
import type { Config } from "./env.ts";
import type { Season } from "./climate.ts";
import { Journey } from "./journey.ts";
import type { JourneyClock } from "./journey.ts";
import type { DriverProbes } from "./cityprobes.ts";
import { StreetLife } from "./life.ts";
import type { LifeFocus } from "./life.ts";
import { Traffic } from "./traffic.ts";
import { Crowd } from "./crowd.ts";
import { Blimp } from "./blimp.ts";
import type { Scenario } from "./scenario.ts";
import type { VisitSpec } from "./visits.ts";
import { SIM_DT } from "./sim.ts";

const START_LEAD = 5;   // s: a stop start's lead before the dwell, by default
const HOUR_PROBES = 4;  // how many probes startTime makes for a stop start's hour before it gives up

// What a scenario is played with. `wall0`: the wall clock at journey time 0 (ms), whose hours the
// street life keeps (journey.ts JourneyClock); without it the hour stays 12.5, as in the tests.
// `probes`: the city's front doors and pavement, for the driver and the vignettes (cityprobes.ts).
// `journeyLog` and `vigLog` are a test render's log sinks: the journey's events (J lines) and a cast
// vignette's (VIG lines).
export interface RunSetup {
  cfg: Config; season: Season; scenario: Scenario; wall0?: number; probes?: DriverProbes;
  journeyLog?: (line: string) => void; vigLog?: (line: string) => void;
}

// The place traffic spawns round, from the scenario's `focus`.
export function focusOf(focus: string | undefined): LifeFocus | null {
  if (!focus) return null;
  const b = /^block (-?\d+),(-?\d+)$/.exec(focus), p = /^(-?[\d.]+),(-?[\d.]+)$/.exec(focus);
  if (b) return { at: "block", bx: Number(b[1]), bz: Number(b[2]) };
  if (p) return { at: "point", x: Number(p[1]), z: Number(p[2]) };
  throw new Error(`scenario focus "${focus}": neither "block bx,bz" nor "x,z"`);
}
const clockOf = (s: RunSetup): JourneyClock | undefined => s.wall0 === undefined ? undefined : { wall0: s.wall0, timeOfDay: s.cfg.timeOfDay };
const lifeOf = (s: RunSetup) => new StreetLife(new Traffic(), new Crowd(s.probes ?? null, s.vigLog ?? null), new Blimp(), focusOf(s.scenario.focus));
const wrap24 = (h: number) => ((h % 24) + 24) % 24;
// The setup with visit 0's arrival hour set.
function withHour(s: RunSetup, hour: number): RunSetup {
  const visits: Record<number, VisitSpec> = { ...s.scenario.visits, 0: { ...s.scenario.visits?.[0], hour } };
  return { ...s, scenario: { ...s.scenario, visits } };
}

// Where the scenario starts: `base`, its journey time at scene time 0, and the setup to play it with,
// which has visit 0's arrival hour solved for the scenario's `hour`. A stop start is found by playing
// visit 0 with the same street life and clock as the run. Its hour needs repeated probes, since the
// street life follows the hour and the hour follows the time from arrival to the start; they stop
// once two agree, and give up after HOUR_PROBES. They can disagree when an hour at which the crowd's
// or the vignettes' draws change lies between the two arrival hours.
export function startTime(setup: RunSetup): { base: number; setup: RunSetup } {
  const sc = setup.scenario, st = sc.start ?? {}, hour = sc.hour;
  if (sc.frame) {
    if (sc.start || hour !== undefined) throw new Error("a scenario gives a start frame and a start or an hour both");
    return { base: sc.frame.step * SIM_DT, setup };
  }
  if (hour !== undefined && sc.visits?.[0]?.hour !== undefined) throw new Error("a scenario gives its hour and visit 0's arrival hour both");
  if (st.stop === undefined) {
    const base = st.at ?? 0;
    return { base, setup: hour === undefined ? setup : withHour(setup, wrap24(hour - base / 3600)) };
  }
  if (st.at !== undefined) throw new Error("a scenario starts both at a time and at a stop");
  const lead = st.lead ?? START_LEAD, k = st.stop;
  const probe = (s: RunSetup) => {
    const T = Journey.stopTime(s.cfg, s.season, { visits: s.scenario.visits, probes: s.probes, clock: clockOf(s) }, k, 0, () => lifeOf(s));
    if (T === null) throw new Error(`the journey never stops at visit 0's stop ${k}`);
    return Math.max(0, T - lead);
  };
  if (hour === undefined) return { base: probe(setup), setup };
  const seen: number[] = [];
  let s = withHour(setup, wrap24(hour));
  for (let i = 0; i < HOUR_PROBES; i++) {
    const base = probe(s);
    if (seen.length && Math.abs(base - seen[seen.length - 1]) < 1e-6) return { base, setup: s };
    seen.push(base);
    s = withHour(setup, wrap24(hour - base / 3600));
  }
  throw new Error(`no arrival hour gives the hour ${hour} at stop ${k}: the probes started at ${seen.map((b) => b.toFixed(1)).join(", ")} s`);
}

// The scenario's journey, at journey time `base` (from startTime, with the setup it returned), with
// its street life. Given a start frame, it starts there; given visits, it plays from journey time 0
// and is advanced to `base` by the caller's first seek; otherwise it starts at base's planned city.
export function newJourney(setup: RunSetup, base: number): { journey: Journey; life: StreetLife } {
  const life = lifeOf(setup), visits = setup.scenario.visits;
  const frame = setup.scenario.frame;
  const journey = new Journey(setup.cfg, frame ? base : visits ? 0 : base, setup.season, { visits, probes: setup.probes, clock: clockOf(setup), onEvent: setup.journeyLog, life, frame });
  return { journey, life };
}
