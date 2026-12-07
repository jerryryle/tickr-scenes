// Reproduces a moment a board showed (make replay). From the run's start line, which main.ts logs
// once as the scene starts, and the board's local time of the moment, it captures the visit the
// moment falls in as its spec (tools/capture/moment.ts). It writes that visit as a run spec for
// tools/run.ts (defines.txt) that renders from shortly before the moment to shortly after, with
// tickr-scene's --clock, --tz and --env (render-args.txt) and the seconds to render (secs.txt). A
// visit plays the same from its spec as in the run (test/visitspec.ts), so the render shows what
// the board did, from the director's own camera. The specs carry the visit's arrival hour, which
// sets its street life.
//
// With --scenario <name> it also writes the moment as an entry for src/scenarios.ts
// (scenario.txt), started at the moment itself. --no-hour leaves the hour out of the specs, for a
// case that plays at the constant 12.5 of a journey without a clock. To capture from a seed and a
// journey time with no board, write the start line by hand; to pin a start frame of the moment,
// use make capture.
// Args: [--scenario <name>] [--no-hour] "<start line>" <moment, the board's local time: HH:MM[:SS]
//       on the run's day, or YYYY-MM-DDTHH:MM[:SS]> <seconds before> <seconds after> <out dir>
import { captureMoment } from "./capture/moment.ts";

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

let replayM;
try { replayM = captureMoment({ line: replayLine, at: replayAt }, replayNoHour); } catch (e) { replayFail((e as Error).message); }
const M = replayM!, J = M.journey, replayN = J.st.city, replayT0 = J.cityStart(replayN), replayInto = M.into;
const [replayVisit, replayNext] = M.visits;
// From shortly before the moment, on a whole second of the visit.
const replayFrom = Math.max(0, Math.floor(replayInto - Number(replayBefore))), replaySecs = Math.ceil(replayInto + Number(replayAfter) - replayFrom);
const replaySpec = `seed=${M.seed} visit=${JSON.stringify([replayVisit, replayNext])} at=${replayFrom} clock="${M.clock}"`;
replayFs.writeFileSync(`${replayOut}/env.json`, JSON.stringify(M.env) + "\n");
replayFs.writeFileSync(`${replayOut}/render-args.txt`, `--clock ${new Date(M.visitWall! + replayFrom * 1000).toISOString()} --tz ${M.zone} --env-file ${replayOut}/env.json\n`);
replayFs.writeFileSync(`${replayOut}/defines.txt`, `RUN_SPEC=${replaySpec}\n`);
replayFs.writeFileSync(`${replayOut}/secs.txt`, `${replaySecs}\n`);
if (replayName) {
  const at = Math.round(replayInto * 10) / 10;
  replayFs.writeFileSync(`${replayOut}/scenario.txt`, `  ${JSON.stringify(replayName)}: { note: "", seed: ${M.seed}, ` +
    `visits: { 0: ${JSON.stringify(replayVisit)}, 1: ${JSON.stringify(replayNext)} }, start: { at: ${at} }, clock: ${JSON.stringify(M.clock)} },\n`);
}

const replayMs = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const replayPose = J.pose, replayT = replayT0 + replayInto;
console.log(`seed ${M.seed}; ${replayAt} is scene time ${replayMs(M.sceneTime!)}, journey time ${replayMs(replayT)}`);
console.log(`visit ${replayN}: ${J.plan.name} (${replayVisit.city}), in by ${replayVisit.arriveBy}, from journey time ${replayMs(replayT0)}; the moment is ${replayMs(replayInto)} into it`);
console.log(`the truck: ${J.st.truck}, ${J.st.mode}, at ${replayPose.x.toFixed(1)}, ${replayPose.z.toFixed(1)} heading ${replayPose.h.toFixed(2)}`);
for (const [t, line] of M.events) if (t >= replayT0 - 1e-6) console.log(`  ${line}`);
console.log(`rendering ${replayMs(replayFrom)} to ${replayMs(replayFrom + replaySecs)} into the visit (the moment at ${replayMs(replayInto - replayFrom)} into the video)`);
if (replayName) console.log(`scenario ${replayName} -> ${replayOut}/scenario.txt`);
