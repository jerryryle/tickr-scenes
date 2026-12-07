// The render arguments a run spec's scenario asks for (make shot, make scrub): its clock as
// tickr-scene's --clock and its time zone as --tz, so the street life's hours and the sun's date
// read the same on every machine. It prints nothing for a scenario without a clock.
// Args: "<run spec>"
import { parseRunSpec, runClock } from "./run/spec.ts";

const runArgsSc = parseRunSpec((globalThis as any).process.argv[2] ?? "").scenario;
if (runArgsSc.clock) { const c = runClock(runArgsSc.clock); console.log(`--clock ${new Date(c.wall0).toISOString()} --tz ${c.zone}`); }
