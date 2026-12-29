// A test render's run spec (tools/run.ts, make shot, scrub.txt): words, each "name=value" or a bare
// flag, as tools/view's shot specs are written. A value may hold spaces inside quotes or JSON
// brackets, as a captured visit's does.
//   scenario=<name>  a named scenario (src/scenarios.ts) that the other words then amend
//   seed=<n>         the journey's seed
//   visit=<specs>    the first visits' specs (visits.ts parseVisitSpecs: words or JSON)
//   at=<s>           start this many seconds into the journey
//   stop=<k>         start before the dwell at visit 0's stop k (lead=<s> before it, 5 by default)
//   hour=<h>         the hour of day at the start (simrun.ts startTime)
//   clock=<iso zone> the wall clock at journey time 0, quoted ("2026-12-06T12:00:00-08:00 America/Los_Angeles")
//   focus=<place>    the place traffic spawns round: block:bx,bz or x,z
//   view=<view>      a test camera (tools/run/views.ts); jam=<x,z,h> sets the jam view up there
//   scrub=<s>        a scrub check: play s seconds, scrub back half way and play on (make scrub)
//   camlog           the TICK, ROAD, SNAP and J lines (tools/run/logs.ts)
//   memlog=<s>       GPU and heap counters every s scene seconds
//   glance=<n>       n moments of visit 0, each logged (tools/run/glance.ts, make glance)
//   hold=<s>         a road sign's hold lasts s seconds, standing for the board's compile time (longday.ts)
//   overpost[=<road in>,<road out>]   a visit to Overpost (tools/overpostvisits.ts), by those roads: r71,r41 by default.
//                    It sets the visits, and hour is the hour the truck arrives there. seed=<n> with it is a random
//                    visit's.
//   deliver=<tube|ramp>,<pickup|drop>,<level>[,<cargo>[,<units>]]   (with overpost) that one delivery in place of
//                    its fixed visit's, at a block -14, 0, 14 or 28 m over the lanes: 2 boxes by default
//   truck=<model>    (with overpost) the truck that makes it, by its name in src/truckspec.ts: box26 by default
//   scene[=<kind>]   log the scenes beside a flown town's route as they play, and have every one be this kind, or "off" for none and no knots of people (src/city-scifi/life.ts)
//   ambush=<kind>[,<s>]  a billboard ambush of this kind (AmbushKind, src/city-scifi/ambush-plan.ts) wherever a flown
//                    town's leg has room for one, from s seconds into the journey on
//   swap             the scrub check expects the trucks to change (read by make scrub, not here)
import type { Scenario } from "../../src/scenario.ts";
import { parseVisitSpecs } from "../../src/visits.ts";
import { SPECS } from "../../src/truckspec.ts";
import type { TruckModel } from "../../src/truckspec.ts";
import type { OvTrial } from "../overpostvisits.ts";
import { SCENARIOS } from "../../src/scenarios.ts";

export interface RunSpec { scenario: Scenario; view: string; jam: string; scrub: number; camLog: boolean; memLog: number; glance: number; hold?: number; ambush?: { kind: string; from: number }; scene?: string; overpost?: { hour: number; into?: string; out?: string; trial?: OvTrial; truck?: TruckModel } }

const RUN_WORDS = new Set(["scenario", "seed", "visit", "at", "stop", "lead", "hour", "clock", "focus", "view", "jam", "scrub", "camlog", "memlog", "glance", "hold", "overpost", "deliver", "truck", "ambush", "scene", "swap"]);

// The spec's words, split at spaces outside quotes and brackets; quotes round a value are dropped.
function runWords(spec: string): string[] {
  const out: string[] = [];
  let w = "", depth = 0, quote = false;
  for (const ch of spec.trim()) {
    if (ch === '"' && depth === 0) { quote = !quote; continue; }
    if (!quote && (ch === "{" || ch === "[")) depth++;
    if (!quote && (ch === "}" || ch === "]")) depth--;
    if (/\s/.test(ch) && !quote && depth === 0) { if (w) out.push(w); w = ""; continue; }
    w += ch;
  }
  if (quote || depth !== 0) throw new Error(`run spec "${spec}": an unclosed quote or bracket`);
  if (w) out.push(w);
  return out;
}

function runNum(k: string, v: string): number {
  const n = Number(v);
  if (v === "" || !Number.isFinite(n)) throw new Error(`run spec: ${k}=${v} is not a number`);
  return n;
}

export function parseRunSpec(spec: string): RunSpec {
  const words = runWords(spec).map((w) => { const i = w.indexOf("="); return i < 0 ? [w, ""] : [w.slice(0, i), w.slice(i + 1)]; });
  for (const [k] of words) if (!RUN_WORDS.has(k)) throw new Error(`run spec: no word "${k}" (${[...RUN_WORDS].join(", ")})`);
  const name = words.find(([k]) => k === "scenario")?.[1];
  const named: Scenario | undefined = name === undefined ? {} : SCENARIOS[name];
  if (!named) throw new Error(`run spec: no scenario "${name}" (src/scenarios.ts)`);
  const sc: Scenario = { ...named };
  const out: RunSpec = { scenario: sc, view: "", jam: "", scrub: 0, camLog: false, memLog: 0, glance: 0 };
  for (const [k, v] of words) {
    if (k === "seed") sc.seed = runNum(k, v) >>> 0;
    else if (k === "visit") sc.visits = parseVisitSpecs(v);
    else if (k === "at") { sc.start = { at: runNum(k, v) }; }
    else if (k === "stop") sc.start = { ...sc.start, at: undefined, stop: runNum(k, v) };
    else if (k === "lead") sc.start = { ...sc.start, lead: runNum(k, v) };
    else if (k === "hour") sc.hour = runNum(k, v);
    else if (k === "clock") sc.clock = v;
    else if (k === "focus") sc.focus = v.startsWith("block:") ? `block ${v.slice(6)}` : v;
    else if (k === "view") out.view = v;
    else if (k === "jam") out.jam = v;
    else if (k === "scrub") out.scrub = runNum(k, v);
    else if (k === "camlog") out.camLog = true;
    else if (k === "memlog") out.memLog = runNum(k, v);
    else if (k === "glance") out.glance = runNum(k, v);
    else if (k === "overpost") { const [into, out2] = v ? v.split(",") : []; out.overpost = { hour: 13, into, out: out2 }; }
    else if (k === "ambush") { const [kind, from] = v.split(","); out.ambush = { kind: kind || "shot", from: from ? runNum(k, from) : 0 }; }
    else if (k === "scene") out.scene = v ?? "";
    else if (k === "hold") out.hold = runNum(k, v);
  }
  const trial = words.find(([k]) => k === "deliver")?.[1];
  if (trial !== undefined) {
    const [by, kind, level, cargo = "boxInBox", units = "2"] = trial.split(",");
    if (!out.overpost || (by !== "tube" && by !== "ramp") || (kind !== "pickup" && kind !== "drop")) throw new Error(`run spec: deliver=${trial} (overpost deliver=<tube|ramp>,<pickup|drop>,<level>)`);
    out.overpost.trial = { by, kind, level: runNum("deliver", level), cargo, units: runNum("deliver", units) };
  }
  const truck = words.find(([k]) => k === "truck")?.[1];
  if (truck !== undefined) {
    if (!out.overpost || !(truck in SPECS)) throw new Error(`run spec: truck=${truck} (overpost truck=<${Object.keys(SPECS).join("|")}>)`);
    out.overpost.truck = truck as TruckModel;
  }
  if (out.overpost) { out.overpost.hour = sc.hour ?? 13; sc.hour = undefined; }
  // (A view circling a block or a point spawns traffic round it, unless the spec says otherwise.)
  if (sc.focus === undefined && out.view.startsWith("block:")) sc.focus = `block ${out.view.slice(6)}`;
  if (sc.focus === undefined && out.view.startsWith("at:")) sc.focus = out.view.slice(3).split(",").slice(0, 2).join(",");
  if (sc.focus === undefined && out.view.startsWith("over:")) sc.focus = out.view.slice(5).split(",").slice(0, 2).join(",");
  return out;
}

// A scenario clock: "<ISO date-time with its UTC offset> <time zone>" (scenario.ts Scenario.clock).
export function runClock(clock: string): { wall0: number; zone: string } {
  const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)) (\S+)$/.exec(clock.trim());
  if (!m) throw new Error(`scenario clock "${clock}": not "<ISO date-time with offset> <time zone>"`);
  return { wall0: new Date(m[1]).getTime(), zone: m[2] };
}
