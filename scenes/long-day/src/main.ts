// The board host: what the board decides before Long Day is built (src/longday.ts buildLongDay).
// The world asset, the journey's seed (seed 0 is a random journey, the preview's the day's), the
// day's clock and the first city's season, and the one line logged. A test render's debug
// constants (debug.ts) are read here too and passed in as options.
import { setWorldBytes } from "./worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import { hash2 } from "./rng.ts";
import { readConfig, settingsOff } from "./env.ts";
import { DEBUG_AT, DEBUG_BLOCK, DEBUG_SEED, DEBUG_VISIT, DEBUG_CAMLOG, DEBUG_MEMLOG, DEBUG_SCENARIO, DEBUG_SCRUBTEST, DEBUG_SKIP_MINUTES, DEBUG_STOP, DEBUG_STOP_LEAD, DEBUG_VIEW } from "./debug.ts";
import { parseVisitSpecs } from "./visits.ts";
import { SCENARIOS } from "./scenarios.ts";
import { realSeason, startClock } from "./climate.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "./city.ts";
import { Journey } from "./journey.ts";
import { StreetLife } from "./life.ts";
import type { LifeFocus } from "./life.ts";
import { Traffic } from "./traffic.ts";
import { Crowd } from "./crowd.ts";
import { Blimp } from "./blimp.ts";
import { buildLongDay } from "./longday.ts";

export default function createScene(inputs: SceneInputs): Scene {
  const { sys, env, assets } = inputs;
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (every city and road, packed: worlddata.ts)
  const cfg = readConfig(env);
  if (DEBUG_SEED) cfg.seed = DEBUG_SEED >>> 0;   // (a test render's seed, over the env's)
  // Seed 0 asks for a random journey: a new one every time the scene starts (nothing is saved or
  // resumed).
  const random = cfg.seed === 0;
  // The preview's random journey is the day's journey: the same on every reload.
  const today = new Date();
  const daySeed = Math.floor(hash2(today.getFullYear() * 1000 + today.getMonth() * 40 + today.getDate(), 7, 0, 0x5eed) * 2 ** 31) || 1;
  if (random) cfg.seed = sys.isPreview ? daySeed : ((Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0 || 1);
  const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles }, season = realSeason();
  const scenario = DEBUG_SCENARIO ? SCENARIOS[DEBUG_SCENARIO] : null;
  if (DEBUG_SCENARIO && !scenario) throw new Error(`no scenario ${DEBUG_SCENARIO} (scenarios.ts)`);
  const visits = scenario ? scenario.visits : DEBUG_VISIT ? parseVisitSpecs(DEBUG_VISIT) : undefined, watch = scenario ? scenario.stop : DEBUG_STOP;
  // (From the start: the skip, or a little before a stop; test renders only.)
  // (A test render watching one place: the traffic round it.)
  const focus: LifeFocus | null = DEBUG_AT ? { at: "point", x: DEBUG_AT[0], z: DEBUG_AT[1] } : DEBUG_BLOCK ? { at: "block", bx: DEBUG_BLOCK[0], bz: DEBUG_BLOCK[1] } : null;
  const lifeFor = () => new StreetLife(new Traffic(), new Crowd(probes), new Blimp(), focus);
  // (The day's clock reads the board's clock at journey time 0, so a probe for a stop keeps the
  // same hours as the run it starts.)
  const clock = { wall0: startClock().getTime(), timeOfDay: cfg.timeOfDay };
  const stopAt = watch >= 0 ? Journey.stopTime(cfg, season, { visits, probes, clock }, watch, 0, lifeFor) : null;
  const base = stopAt !== null ? Math.max(0, stopAt - DEBUG_STOP_LEAD) : DEBUG_SKIP_MINUTES * 60;
  // The one line logged (besides debug builds'), from which `make replay` reproduces any moment
  // of the run: the journey, where it starts (journey time = this + scene time), the board's
  // local clock it starts at with its UTC offset and time zone, whose hours the street life
  // follows, and any setting off its default.
  const c = startClock(), two = (n: number) => String(n).padStart(2, "0"), off = -c.getTimezoneOffset();
  const clockText = `${c.getFullYear()}-${two(c.getMonth() + 1)}-${two(c.getDate())}T${two(c.getHours())}:${two(c.getMinutes())}:${two(c.getSeconds())}` +
    `${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  const changed = settingsOff(cfg);
  sys.log(`Long Day: seed ${cfg.seed}, starting at journey time ${base.toFixed(1)}s, clock ${clockText}${Object.keys(changed).length ? `, settings ${JSON.stringify(changed)}` : ""}`);
  return buildLongDay(inputs, {
    cfg, clock, season, visits, base, focus, snapshots: sys.isPreview || DEBUG_SCRUBTEST > 0,
    view: DEBUG_VIEW, camLog: DEBUG_CAMLOG > 0, scrubTest: DEBUG_SCRUBTEST, memLog: DEBUG_MEMLOG,
  });
}
