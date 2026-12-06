// Reproduces a moment a board showed (make replay). From the run's start line, which main.ts logs
// once as the scene starts, and the board's local time of the moment, it plays the run headless
// with its street life up to then (simrun.ts), and finds the visit the moment falls in. It writes
// that visit, from its spec, as a run spec for tools/run.ts (defines.txt) that renders from
// shortly before the moment to shortly after, with tickr-scene's --clock, --tz and --env
// (render-args.txt) and the seconds to render (secs.txt). A visit plays the same from its spec as
// in the run (test/visitspec.ts), so the render shows what the board did, from the director's own
// camera. The specs carry each visit's arrival hour, which sets its street life.
//
// With --scenario <name> it also writes the moment as an entry for src/scenarios.ts
// (scenario.txt), started at the moment itself. --no-hour leaves the hours out of the specs, for a
// case that plays at the constant 12.5 of a journey without a clock. To capture from a seed and a
// journey time with no board, write the start line by hand.
// Args: [--scenario <name>] [--no-hour] "<start line>" <moment, the board's local time: HH:MM[:SS]
//       on the run's day, or YYYY-MM-DDTHH:MM[:SS]> <seconds before> <seconds after> <out dir>
import { readConfig } from "../src/env.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { seasonAt } from "../src/climate.ts";
import { newJourney } from "../src/simrun.ts";
import type { Journey } from "../src/journey.ts";

const replayProc = (globalThis as any).process, replayFs = replayProc.getBuiltinModule("node:fs");
const replayFail = (msg: string): never => { console.error(`replay: ${msg}`); replayProc.exit(2); throw new Error(msg); };
const replayArgv: string[] = replayProc.argv.slice(2);
let replayName = "", replayNoHour = false;
while (replayArgv[0]?.startsWith("--")) {
  const f = replayArgv.shift();
  if (f === "--scenario") replayName = replayArgv.shift() ?? replayFail("--scenario needs a name");
  else if (f === "--no-hour") replayNoHour = true;
  else replayFail(`no flag ${f}`);
}
const [replayLine = "", replayAt = "", replayBefore = "30", replayAfter = "60", replayOut = "."] = replayArgv;

// The start line: "Long Day: seed S, starting at journey time Xs, clock C ZONE[, settings {...}]",
// C with its UTC offset. The tool keeps the board's time zone, as the render does (--tz).
const replayM = /seed (\d+), starting at journey time ([\d.]+)s, clock (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d) (\S+?)(?:, settings (\{.*\}))?$/.exec(replayLine.trim())
  ?? replayFail(`no start line in "${replayLine}" (it reads "Long Day: seed ..., starting at journey time ...s, clock ... <zone>")`);
const [, replaySeed, replayBase, replayClock, replayZone, replaySettings] = replayM;
replayProc.env.TZ = replayZone;
const replayWall0 = new Date(replayClock).getTime(), replayStart = Number(replayBase);
const replayEnv = { seed: Number(replaySeed), ...(replaySettings ? JSON.parse(replaySettings) : {}) };

// The moment, as the board's local time: on the run's day (the next day if that is before the
// run began) unless given with its date.
const replayMoment = (() => {
  if (/^\d{4}-/.test(replayAt)) return new Date(replayAt).getTime();
  const hm = /^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(replayAt) ?? replayFail(`no time in "${replayAt}" (HH:MM[:SS], 24-hour)`);
  const d = new Date(replayWall0); d.setHours(Number(hm[1]), Number(hm[2]), Number(hm[3] ?? 0), 0);
  if (d.getTime() < replayWall0) d.setDate(d.getDate() + 1);
  return d.getTime();
})();
const replayScene = (replayMoment - replayWall0) / 1000, replayT = replayStart + replayScene;
if (!(replayScene >= 0)) replayFail(`${replayAt} is before the run began (${replayClock})`);

// The run, headless, as the board plays it: the probes, the clock the street life keeps (the
// board's at journey time 0: the start line gives it at its start), then the street life.
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const replayCfg = readConfig(replayEnv as SceneEnv);
const replayEvents: [number, string][] = [];
let replayJ: Journey | null = null;
replayJ = newJourney({ cfg: replayCfg, season: seasonAt(new Date(replayWall0)), scenario: {}, wall0: replayWall0 - replayStart * 1000, probes,
  journeyLog: (line) => replayEvents.push([replayJ?.st.simTime ?? replayStart, line]) }, replayStart).journey;
replayJ.advanceTo(replayT);

// The visit the moment falls in, as its spec, and the next one's as the run draws it: the render
// keeps the run's seed (--env-file), and the next visit its number and its climate (both counted from
// the visit's place in the run, which is 1 in the render), so its road in and its town are the run's.
const replayN = replayJ.st.city, replayT0 = replayJ.cityStart(replayN), replayInto = replayT - replayT0;
const [replayVisit, replayNext] = replayJ.captureSpecs(), replayNextC = replayJ.climateOf(replayN + 1);
Object.assign(replayNext, { index: replayN + 1, season: replayNextC.season, weather: replayNextC.weather, snow: replayNextC.snowCover });
if (replayNoHour) delete replayVisit.hour;
// The board's clock at the visit's start, which is journey time 0 in the render, written as the
// scenario's clock: its local time with its UTC offset, then its time zone. The next visit keeps
// the board's hours by it.
const replayVisitWall = replayWall0 + Math.round((replayT0 - replayStart) * 1000);
const replayClockText = (ms: number) => {
  const c = new Date(ms), two = (n: number) => String(n).padStart(2, "0"), off = -c.getTimezoneOffset();
  return `${c.getFullYear()}-${two(c.getMonth() + 1)}-${two(c.getDate())}T${two(c.getHours())}:${two(c.getMinutes())}:${two(c.getSeconds())}${c.getMilliseconds() ? `.${String(c.getMilliseconds()).padStart(3, "0")}` : ""}` +
    `${off < 0 ? "-" : "+"}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)} ${replayZone}`;
};
// From shortly before the moment, on a whole second of the visit.
const replayFrom = Math.max(0, Math.floor(replayInto - Number(replayBefore))), replaySecs = Math.ceil(replayInto + Number(replayAfter) - replayFrom);
const replayVisits = JSON.stringify([replayVisit, replayNext]);
const replaySpec = `seed=${replaySeed} visit=${replayVisits} at=${replayFrom} clock="${replayClockText(replayVisitWall)}"`;
replayFs.writeFileSync(`${replayOut}/env.json`, JSON.stringify(replayEnv) + "\n");
replayFs.writeFileSync(`${replayOut}/render-args.txt`, `--clock ${new Date(replayVisitWall + replayFrom * 1000).toISOString()} --tz ${replayZone} --env-file ${replayOut}/env.json\n`);
replayFs.writeFileSync(`${replayOut}/defines.txt`, `RUN_SPEC=${replaySpec}\n`);
replayFs.writeFileSync(`${replayOut}/secs.txt`, `${replaySecs}\n`);
if (replayName) {
  const at = Math.round(replayInto * 10) / 10;
  replayFs.writeFileSync(`${replayOut}/scenario.txt`, `  ${JSON.stringify(replayName)}: { note: "captured from ${replayLine.trim().replace(/"/g, "'")} at ${replayAt}", seed: ${replaySeed}, ` +
    `visits: { 0: ${JSON.stringify(replayVisit)}, 1: ${JSON.stringify(replayNext)} }, start: { at: ${at} }, clock: ${JSON.stringify(replayClockText(replayVisitWall))} },\n`);
}

const replayMs = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const replayPose = replayJ.pose;
console.log(`seed ${replaySeed}, run began ${replayClock}; ${replayAt} is scene time ${replayMs(replayScene)}, journey time ${replayMs(replayT)}`);
console.log(`visit ${replayN}: ${replayJ.plan.name} (${replayVisit.city}), in by ${replayVisit.arriveBy}, from journey time ${replayMs(replayT0)}; the moment is ${replayMs(replayInto)} into it`);
console.log(`the truck: ${replayJ.st.truck}, ${replayJ.st.mode}, at ${replayPose.x.toFixed(1)}, ${replayPose.z.toFixed(1)} heading ${replayPose.h.toFixed(2)}`);
for (const [t, line] of replayEvents) if (t >= replayT0 - 1e-6) console.log(`  ${line}`);
console.log(`rendering ${replayMs(replayFrom)} to ${replayMs(replayFrom + replaySecs)} into the visit (the moment at ${replayMs(replayInto - replayFrom)} into the video)`);
if (replayName) console.log(`scenario ${replayName} -> ${replayOut}/scenario.txt`);
