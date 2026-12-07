// A moment of a journey captured as the visit specs that replay it (make replay, make capture):
// the journey is played headless with its street life to the moment (simrun.ts), and the visit
// the moment falls in is written as its spec, with the next visit's way in. pinFrame then takes a
// start frame of the moment from those specs played as visit 0.
import { readConfig } from "../../src/env.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../../src/city.ts";
import { seasonAt } from "../../src/climate.ts";
import { newJourney } from "../../src/simrun.ts";
import type { Journey, StartFrame } from "../../src/journey.ts";
import type { VisitSpec } from "../../src/visits.ts";
import type { FrameRecipe } from "../../src/scenario.ts";

export interface Moment {
  seed: number;
  env: Record<string, unknown>;      // (the run's env: its seed and any settings off their defaults)
  visits: [VisitSpec, VisitSpec];    // the visit the moment falls in, and the next one's way in
  into: number;                      // s: the moment, from the visit's start
  clock?: string;                    // the board's clock at the visit's start (scenario.ts Scenario.clock), with a line recipe
  zone?: string;
  visitWall?: number;                // that clock, in ms
  sceneTime?: number;                // s: the moment, from the run's start (a line recipe)
  journey: Journey;                  // the run, at the moment
  events: [number, string][];        // the run's journey log, with each line's journey time
}

const captureProbes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const captureFail = (msg: string): never => { throw new Error(msg); };

// A clock as a scenario writes it: local time with its UTC offset (milliseconds when there are
// any), then the time zone. (In the time zone the process runs in: captureMoment sets it.)
function clockText(ms: number, zone: string) {
  const c = new Date(ms), two = (n: number) => String(n).padStart(2, "0"), off = -c.getTimezoneOffset();
  return `${c.getFullYear()}-${two(c.getMonth() + 1)}-${two(c.getDate())}T${two(c.getHours())}:${two(c.getMinutes())}:${two(c.getSeconds())}${c.getMilliseconds() ? `.${String(c.getMilliseconds()).padStart(3, "0")}` : ""}` +
    `${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)} ${zone}`;
}

// The moment a recipe names. A line recipe is a board's start line ("Long Day: seed S, starting at
// journey time Xs, clock C ZONE[, settings {...}]") and the board's local time of the moment: on the
// run's day (the next day if that is before the run began), or with its date. The run keeps the
// board's clock and time zone. A seed recipe plays the journey from journey time `at`'s planned
// city with no clock, in autumn, as most tests play one. `noHour` leaves the arrival hour, which a
// journey with a clock writes, out of the specs.
export function captureMoment(recipe: FrameRecipe, noHour = false): Moment {
  const events: [number, string][] = [];
  let j: Journey | null = null;
  const log = (line: string) => events.push([j?.st.simTime ?? 0, line]);
  if ("seed" in recipe) {
    const env = { seed: recipe.seed };
    j = newJourney({ cfg: readConfig(env as SceneEnv), season: "autumn", scenario: {}, probes: captureProbes, journeyLog: log }, recipe.at).journey;
    j.advanceTo(recipe.at);
    const N = j.st.city, into = recipe.at - j.cityStart(N);
    return { seed: recipe.seed, env, visits: specsOf(j, noHour), into, journey: j, events };
  }
  const m = /seed (\d+), starting at journey time ([\d.]+)s, clock (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d) (\S+?)(?:, settings (\{.*\}))?$/.exec(recipe.line.trim())
    ?? captureFail(`no start line in "${recipe.line}" (it reads "Long Day: seed ..., starting at journey time ...s, clock ... <zone>")`);
  const [, seed, base, clock, zone, settings] = m;
  (globalThis as any).process.env.TZ = zone;
  const wall0 = new Date(clock).getTime(), start = Number(base);
  const env = { seed: Number(seed), ...(settings ? JSON.parse(settings) : {}) };
  const moment = (() => {
    if (/^\d{4}-/.test(recipe.at)) return new Date(recipe.at).getTime();
    const hm = /^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(recipe.at) ?? captureFail(`no time in "${recipe.at}" (HH:MM[:SS], 24-hour)`);
    const d = new Date(wall0); d.setHours(Number(hm[1]), Number(hm[2]), Number(hm[3] ?? 0), 0);
    if (d.getTime() < wall0) d.setDate(d.getDate() + 1);
    return d.getTime();
  })();
  const sceneTime = (moment - wall0) / 1000, T = start + sceneTime;
  if (!(sceneTime >= 0)) captureFail(`${recipe.at} is before the run began (${clock})`);
  // (The day's clock reads the board's at journey time 0: the start line gives it at its start.)
  j = newJourney({ cfg: readConfig(env as SceneEnv), season: seasonAt(new Date(wall0)), scenario: {}, wall0: wall0 - start * 1000, probes: captureProbes, journeyLog: log }, start).journey;
  j.advanceTo(T);
  const N = j.st.city, T0 = j.cityStart(N), visitWall = wall0 + Math.round((T0 - start) * 1000);
  return { seed: Number(seed), env, visits: specsOf(j, noHour), into: T - T0, clock: clockText(visitWall, zone), zone, visitWall, sceneTime, journey: j, events };
}

// The visit at the journey's moment and the next one's, as the run draws them: the next keeps its
// number and its climate (both counted from the visit's place in the run, which is 1 in a replay),
// so its road in and its town are the run's.
function specsOf(j: Journey, noHour: boolean): [VisitSpec, VisitSpec] {
  const N = j.st.city, [visit, next] = j.captureSpecs(), c = j.climateOf(N + 1);
  Object.assign(next, { index: N + 1, season: c.season, weather: c.weather, snow: c.snowCover });
  if (noHour) delete visit.hour;
  return [visit, next];
}

// A start frame of the moment: the captured specs played as visit 0, with the same seed, clock and
// street life, to the last keyframe boundary at or before the moment (journey.ts StartFrame).
export function pinFrame(m: Moment): StartFrame {
  const scenario = { seed: m.seed, visits: { 0: m.visits[0], 1: m.visits[1] } };
  const j = newJourney({ cfg: readConfig(m.env as SceneEnv), season: m.visits[0].season ?? "autumn", scenario, wall0: m.visitWall, probes: captureProbes }, 0).journey;
  j.advanceTo(Math.floor(m.into / 10 + 1e-9) * 10);
  return j.frame();
}
