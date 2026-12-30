// The test entry: Long Day built from a run spec (tools/run/spec.ts) for a test render, in place of
// the board host (src/main.ts). It resolves the scenario's seed, clock and start (src/simrun.ts),
// sets the test camera and the log lines the spec asks for, and builds the scene as the board does
// (src/longday.ts buildLongDay). Render it with make shot RUN='...'; make scrub renders each line
// of scrub.txt with it.
//
// The views (view=, tools/run/views.ts): "jam" (one fixed shot out in front of the cab, set up as
// the truck is first held up, or at jam=x,z,h from the first frame), "sea" (low on the shore of a
// town on the sea), "wharf" (beside a port's container wharf), "exit" (over the freeway off-ramp's
// foot), "aerial" (high over downtown), "fwBend" (an organic town's freeway round its curve),
// "lineBend" (the sharpest bend on the first elevated line, or a cable car's avenue), "monorail"
// (keeping pace with a monorail's first train), "monorailPass" (that train coming by a fixed
// spot), "station0" to "station5" (a monorail's station), "block:kx,kz" (circling low over that
// block), "at:x,z" (circling low over that point; "at:x,z,h" from 16 m out along heading h,
// "at:x,z,h,d" from d m out and 9 m up, looking up over it), "eye:x,y,z,tx,ty,tz;..." (fixed
// shots, each a camera place and the point it looks at, 3 s apiece in turn;
// "look:x,z,dy,tx,tz,tdy;..." the same in the journey's coordinates with each height over the
// ground there), "fly:x,z,y,tx,tz,ty;..." (a flight through camera places in the journey's
// coordinates, each looking at its point, 8 s from each to the next), "chase" (12 m behind the
// truck, 4 m to its left and 5.5 m up, looking 30 m past its nose), "exhaust" (following the
// truck, on its exhaust's first mouth as the puffs leave it), "orbit" or "street" (a tour of
// the nearest downtown); at a stop "rear", "tail" (a flown truck's tail and the top of its tube, from behind), "door", "yard", "dock", "dockIn", "dockSide", "top"
// and "siteEdge", "frontdoor" (a kerb stop's front door, from the kerb beyond the truck's back), and "crewSide", "crewBack", "crewFront", "crewQ" (close on the driver on foot
// with a long lens); "elevated" (panning along the first elevated line out over its
// ramp to the country; "elevatedHigh" from higher up), "elevatedStreet" (east along the street
// beneath it), "elevatedBridge" (a bridge over a road out of town, where a line climbs again),
// "elevatedTrain" (the train nearest the ramp east of town); "baton" (circling Baton Tower;
// "batonNear" close round its crown); "works" and "worksHigh" (the whimsy city's knitting works
// or the Victorian city's brewery, from across its street or circling high), "worksVats",
// "worksSpools", "worksKettle" and "worksClaw" (close on the knitting works), "worksEngine",
// "worksYard", "worksDock" and "worksTop" (close on the brewery); "gate" (from the road in,
// outside the entry gate); "traffic" (following the vehicle nearest the truck, a new one every
// 8 s); "vignette" (the cast vignette, from the street: its VIG lines are logged); "countryTop"
// (over the truck on a country road).
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";
import { PACKED_DESIGNS } from "../build/world/designs-packed.ts";
import { hasDesigns } from "../src/designs.ts";
import { useRows } from "../src/rows.ts";
import { hash2 } from "../src/rng.ts";
import { readConfig, settingsOff } from "../src/env.ts";
import { realSeason, seasonAt, startClock } from "../src/climate.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { buildLongDay } from "../src/longday.ts";
import type { TestHooks } from "../src/longday.ts";
import { AMBUSH_TEST } from "../src/city-scifi/ambush-plan.ts";
import type { AmbushKind } from "../src/city-scifi/ambush-plan.ts";
import { PLS_TEST } from "../src/city-scifi/life.ts";
import { startTime } from "../src/simrun.ts";
import { OV_SEED, overpostVisits } from "./overpostvisits.ts";
import { useClay } from "../src/clay.ts";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { parseRunSpec, runClock } from "./run/spec.ts";
import { TestViews } from "./run/views.ts";
import { RunLogs } from "./run/logs.ts";
import { GlanceLog, glanceMoments } from "./run/glance.ts";

const RUN_SPEC: string = "";

export default function createScene(inputs: SceneInputs): Scene {
  const { sys, env, assets } = inputs;
  setWorldBytes(assets[WORLD_ASSET].bytes);
  if (!hasDesigns()) useRows(PACKED_DESIGNS, assets[PACKED_DESIGNS.asset].bytes);   // (a debug build has them as they are written: designs.ts)
  const spec = parseRunSpec(RUN_SPEC), sc = spec.scenario;
  useClay(assets[PACKED_CLAY.asset].bytes);
  if (spec.overpost) { sc.visits = overpostVisits({ ...spec.overpost, jobs: spec.overpost.trial ? undefined : sc.seed }); sc.seed = OV_SEED; }
  if (spec.ambush) { AMBUSH_TEST.kind = spec.ambush.kind as AmbushKind; AMBUSH_TEST.from = spec.ambush.from; }
  if (spec.scene !== undefined) { PLS_TEST.kind = (spec.scene || null) as typeof PLS_TEST.kind; PLS_TEST.log = (m) => sys.log(m); }
  const cfg = readConfig(env);
  if (sc.seed !== undefined) cfg.seed = sc.seed;
  if (cfg.seed === 0) {   // (as on the board: the preview's random journey is the day's)
    const d = new Date();
    cfg.seed = sys.isPreview ? Math.floor(hash2(d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate(), 7, 0, 0x5eed) * 2 ** 31) || 1 : ((Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0 || 1);
  }
  // The scenario's clock, else the machine's (make shot passes the scenario's to the render as
  // --clock and --tz, so the two agree).
  const clock = sc.clock ? runClock(sc.clock) : null;
  const wall0 = clock ? clock.wall0 : startClock().getTime(), season = clock ? seasonAt(new Date(wall0)) : realSeason();
  const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
  const start = startTime({ cfg, season, scenario: sc, wall0, probes });
  const changed = settingsOff(cfg);
  sys.log(`Long Day: seed ${cfg.seed}, starting at journey time ${start.base.toFixed(1)}s, clock ${sc.clock ?? new Date(wall0).toISOString()}${Object.keys(changed).length ? `, settings ${JSON.stringify(changed)}` : ""}`);
  const logs = spec.camLog || spec.scrub > 0 || spec.memLog > 0 ? new RunLogs((line) => sys.log(line), spec.memLog) : null;
  const ticks = spec.camLog || spec.scrub > 0, S = spec.scrub;
  const glance = spec.glance ? new GlanceLog(glanceMoments(start.setup, spec.glance), (line) => sys.log(line)) : null;
  const test: TestHooks = {
    camera: spec.view ? (parts) => new TestViews(parts, spec.view, spec.jam, (line) => sys.log(line)) : undefined,
    // (A scrub check's timeline: forward to S seconds at one uneven frame rate, then back to half
    // way and forward again at another.)
    frameTime: glance ? glance.time : S > 0 ? (t) => t < S ? t : Math.min(S, S / 2 + (t - S) * 2.1 + 0.004) : undefined,
    onTick: logs && ticks ? (parts) => logs.tick(parts) : undefined,
    onRoad: logs && spec.camLog ? (pr) => logs.road(pr) : undefined,
    playOn: !!glance,
    onFrame: glance ? (parts, t) => glance.frame(parts, t) : logs && spec.memLog > 0 ? (parts, t) => logs.frame(parts, t) : undefined,
    holdSecs: spec.hold,
    journeyLog: spec.camLog ? (line) => sys.log(`J ${line}`) : undefined,
    vigLog: spec.view === "vignette" ? (line) => sys.log(line) : undefined,
    snapSkipped: logs && ticks ? logs.snapSkipped : undefined,
  };
  return buildLongDay(inputs, { cfg, wall0, season, scenario: start.setup.scenario, base: start.base, snapshots: sys.isPreview || S > 0, test });
}
