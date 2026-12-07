# Scenario refactor plan (Long Day)

This plan replaces seed searches and build-time `DEBUG_` defines with one value, a **scenario**, that a
test entry hands to the scene's constructors. A scenario names a city, a visit, a start moment and
anything placed in it. A scenario starts from a recipe or a pinned start frame, and its visits can place
vignettes, people and drive events. Cameras and logging stop being scene behaviour and become hooks that
only the test entry installs. When the plan is done, `src/debug.ts` is deleted, the published scene
imports no test code, and every scrub case, test render, themed-city scan, regression test, feature run,
catalogue sweep and tool sets up its situation directly. The exceptions are the regression cases
that no longer arise and wait for traffic placement (section 9, "Deferred", items 2 and 7). Only the variety
sweeps keep their seeds, because ranging over seeds is their purpose (section 5.2, "Tests that keep
their seeds").

Paths are relative to `scenes/long-day` unless they start with `scripts/`. Line numbers are those of
commit 2a41202.

## 1. The ideas everything hangs off

1. **A situation is a value.** The visit level is already injectable: `VisitSpec` (`src/visits.ts`),
   `JourneyOptions.visits` (`src/journey.ts:218`) and the named scenarios in `src/scenarios.ts`. The
   plan gives the scenario a seed, a start, a clock, a focus and an hour, gives its visit specs a
   cast, and threads the value through constructors. No module below the entry reads a define.
2. **The scene is built by a function, and hosted by two entries.** `buildLongDay(inputs, opts)` holds
   today's `createScene` body. The board host (`src/main.ts`) calls it with an empty scenario; the test
   entry (`tools/run.ts`) calls it with a scenario, a test camera and log sinks. `tools/stage.ts` and
   `tools/view.ts` already work this way.
3. **Placement goes through the same commit path as the random spawner.** The vignettes and the crowd
   split their `spawn` into "draw" and "place" now. Traffic splits when a case needs placement in it.
   The random spawner keeps its draws in today's order, so every seed-named test still covers the
   situation it names while the plan runs, and a scripted cast calls the same `place`. This split is
   also where a later dispatch-only game would plug in a decider. Drive events are set separately, by a
   `DriveSpec` that edits the drive's copy of its road map (section 2.9, "The placement API", item 5).

## 2. Target architecture

### 2.1 The cast of modules

The plan adds or reshapes the structure of these modules. Later sections lean on these names.

1. `src/main.ts` is the board host, about 40 lines after the split.
2. `src/longday.ts` holds `buildLongDay`, today's `createScene` body moved as it stands.
3. `src/simrun.ts` is the headless assembly of a `Journey` and its `StreetLife` from a scenario. It
   joins `HEADLESS` in the Makefile (`Makefile:117`) and imports no rendering code.
4. `src/dayclock.ts` holds the clock functions moved out of `src/atmosphere.ts:240-275` (`clockHour`,
   `sunTimes`, `elevationAt`, `glowAt`), so the journey can use them headless.
5. `src/scenario.ts` declares the types `Scenario` and `TestHooks` and holds no data. `CastEntry` and
   `DriveSpec` are declared beside `VisitSpec` in `src/visits.ts`, which uses them, and `Frame` beside
   `JourneyOptions` in `src/journey.ts`.
6. `src/scenarios.ts` stays where it is and keeps the named scenarios as data. Only the test entry and
   tests import it.
7. `tools/run.ts` is the test entry. `tools/run/views.ts` is today's `src/testviews.ts`, and
   `tools/run/logs.ts` formats the TICK, ROAD, SNAP, J and MEMLOG lines. The VIG line stays built
   inside `Vignettes` (section 2.7, "Cameras and logging", item 2).

The types live apart from the data because flatten bundles modules imported for types only as well
(`scripts/flatten.ts:44-46` and the `typeOnly` loop at `:166`). `buildLongDay` needs the `Scenario`
type, so if the type were declared in `src/scenarios.ts`, every board build would bundle the scenario
data.

### 2.2 The board host and the scene builder

`src/main.ts` keeps only board policy. It calls `setWorldBytes`, builds `cfg = readConfig(env)`,
resolves seed 0 to the preview's day seed or a random seed (`main.ts:684-688`), takes the wall clock
and the real season, logs the start line unchanged (`main.ts:707-711`, which `tools/replay.ts:30`
parses), and returns `buildLongDay(inputs, { cfg, wall0, season, scenario: {}, base: 0, snapshots:
sys.isPreview })`. It imports neither `debug.ts`, `scenarios.ts` nor `testviews.ts`. Flatten follows
imports from the entry (`scripts/flatten.ts:7`), so the published `scene.ts` sheds `testviews.ts`
(330 lines) and the log formatting.

`buildLongDay` takes these options:

```ts
export interface LongDayOptions {
  cfg: Config;           // seed already resolved
  wall0: number;         // wall clock (ms) at journey time 0 (section 2.5)
  season: Season;        // the first city's season
  scenario: Scenario;    // {} on the board
  base: number;          // journey time at scene time 0, resolved by the entry (today's `base`, main.ts:696)
  snapshots: boolean;    // today's PREVIEW (main.ts:448, :702): sys.isPreview, or a scrub run
  test?: TestHooks;      // absent on the board
}
export interface TestHooks {
  camera?: (parts: SceneParts) => TestCamera;
  frameTime?: (t: number) => number;     // the scrub timeline (main.ts:623-626, applied at :830)
  onTick?: (p: SceneParts) => void;      // TICK lines (main.ts:502, :535)
  onRoad?: (pr: RoadPick) => void;       // ROAD lines, at the moment the road switches (main.ts:567-569)
  onFrame?: (p: SceneParts, t: number) => void;   // MEMLOG (main.ts:931-942)
  journeyLog?: (line: string) => void;   // J lines
  vigLog?: (line: string) => void;       // VIG lines
  snapSkipped?: Set<string>;             // snap.ts:20, :59
}
```

The ROAD line has its own hook because `step()` logs it when the road switches, which can fall on a
frame's part-tick or in `freshAt`, with `pr.u` and `pr.s` from that moment.

`SceneParts` (`src/parts.ts:25-44`) gains read-only getters for the director, the tick number, the fog
state, the road shown and the country world, which the TICK line reads (`main.ts:634`). The getter
object at `main.ts:106-110` already shows how this works without copying state. The log hooks only read
through these getters. The test camera (section 2.7, "Cameras and logging") is the one hook that writes
presentation state: it sets `engine.camera`, `focus` and the streamer.

### 2.3 The scenario value

`Scenario` already names a type, `{ note, visits, stop }` at `src/scenarios.ts:7`. The plan extends
that type and moves its declaration to `src/scenario.ts`.

```ts
export interface Scenario {
  note?: string;
  seed?: number;                          // today's DEBUG_SEED; draws whatever the specs leave out
  visits?: Record<number, VisitSpec>;     // today's DEBUG_VISIT / DEBUG_SCENARIO
  start?: { at: number } | { stop: number; lead?: number };   // seconds into visit 0, or lead s (default 5, today's DEBUG_STOP_LEAD) before a stop's dwell
  clock?: string;                         // wall clock at journey time 0: ISO date-time, UTC offset and zone
  focus?: string;                         // a place traffic spawns round (today's DEBUG_AT / DEBUG_BLOCK)
  hour?: number;                          // the hour of day at the start moment (section 2.5.1)
  frame?: Frame;                          // a pinned start frame, in place of start and hour (section 2.8)
  recipe?: { seed: number; t: number } | { line: string; at: string };   // how a pinned frame is recaptured
  expect?: { within: number; holds: (j: Journey, life: StreetLife) => boolean };   // what a pinned frame must reach
}
```

`VisitSpec` gains two fields. `cargo?: string` means every job the visit draws carries that cargo; it
replaces `DEBUG_CARGO` with the four reads in `makeJob` (`journey.ts:783-805`) turned into
`this.visit.spec?.cargo`. `cast?: CastEntry[]` holds placed things (section 2.9, "The placement API").
Season, weather, snow and hour already exist on `VisitSpec` (`visits.ts:82-85`).

Only traffic spawns round `focus` (`life.ts:224-225`). The crowd and the vignettes keep spawning
round the truck or the nearest gate (`life.ts:231`), and that crowd focus is also what a cast
entry's distance is measured from (section 2.9, "The placement API", item 2).

The scenario has no `every` field that would apply settings to every drawn visit; a scenario that
crosses into a second visit gives both visits' specs (section 6, "Decisions", item 5).

### 2.4 The headless assembly

`src/simrun.ts` replaces three copies of the same wiring (`main.ts:689-701`, `tools/replay.ts:47-57`,
`test/scenarios.ts:22`). It exports two functions over a setup `{ cfg, season, wall0?, scenario,
probes? }`, where `probes` are the street probes `JourneyOptions.probes` already takes
(`journey.ts:218`):

1. `startTime(setup)` resolves the start. It returns `{ base, setup }`: `base` is `start.at`, or the
   `start.stop` time found through `Journey.stopTime` with the same street life and clock as the
   render, less `lead`. The returned setup has visit 0's arrival hour filled in from
   `scenario.hour` (section 2.5.1, "The hour at the start").
2. `newJourney(setup)` builds the journey with its street life passed in through
   `JourneyOptions.life`. The entry hands it the setup `startTime` returned.

Building the `JourneyOptions` and composing `Traffic`, `Crowd`, `Blimp` and `StreetLife` with the
scenario's focus stay internal helpers. `buildLongDay`, `tools/run.ts`, `tools/replay.ts` and the
tests all call `simrun`, so tests and renders play the same journey. Today `test/scenarios.ts` finds a
stop time without street life while the render finds it with street life (`main.ts:694`).

### 2.5 The day clock moves into the journey

The hour of day is a hidden switch of the same kind as a define, and today it breaks test starts. The
vignettes' `CLOCK` object (`vignettes.ts:60`) is a module global that crowd spawning
(`crowd.ts:212, 216`) and vignette choice (`vignettes.ts:1438`) read. Both can hold the truck up, so
the hour changes the journey's timing. `main.ts` sets `CLOCK` only at `main.ts:778-779`, after
`Journey.stopTime` has already run at `main.ts:695`. The probe journey therefore plays at the default
hour 12.5 while the render plays the real or pinned hour, and a `DEBUG_STOP` or scenario lead can miss
its stop. The board never runs that probe, because `DEBUG_STOP` defaults to -1 (`debug.ts:13`) and
`main.ts:695` probes only when `watch >= 0`. `tools/replay.ts:52-53` and `test/vignettes.ts:42-43`
each set `CLOCK` their own way, and `test/scenarios.ts` never sets it, so a spec with `hour: 17.5`
runs its street life at 12.5 in tests.

The vignette draw also reads the clock at the wrong time. `CLOCK.hourAt` expects journey clock time
(`main.ts:778`, `journey.ts:471`), but `Vignettes.draw` passes the scene time it is given
(`vignettes.ts:1514`), which comes from `crowd.draw(crowdView, alpha, shown)` (`main.ts:872`,
`crowd.ts:502`). The two agree only when `base` is 0 and the visit's clock starts at its city start,
which holds on the board and fails in a test start or a captured visit.

The fix gives `JourneyOptions` a `clock: { wall0, timeOfDay }`, where `wall0` is the wall clock at
journey time 0. `Journey.hourAt(t)` applies the visit spec's hour pin (today's `atmosphere.hourPin`,
`main.ts:780-783`) over `clockHour`. `StreetLife` hands the hour to `Crowd` and `Vignettes` through
the inputs it already passes (`life.ts:233`), and the vignettes compute the glow with
`dayclock.glowAt(clock.wall0, hour, weather)`, since the glow depends only on those three
(`atmosphere.ts:271`). The `Atmosphere` asks the journey for its hour, and `main.ts` hands
`crowd.draw` the hour from `journey.hourAt` at the shown journey time. A journey given no clock keeps
the constant 12.5 and a glow of 0, so the roughly 40 tests that construct `Journey` directly do not
change. Without a clock, `hourAt` still applies a spec's hour pin, running on from arrival, so a spec
that pins its hour plays at that hour in tests too.

The clock is defined at journey time 0 because the start depends on it: `startTime` runs the probe
with the clock to find `base`, so a clock defined at scene time 0 would need `base` first. The board
passes `base` 0, so its hours are unchanged. The test entry gives the `Atmosphere` the scenario's
`wall0` and `base`, and the `Atmosphere` adds them itself to find the wall clock at scene time 0.

The zone in `scenario.clock` cannot be applied inside the scene. `clockHour` reads hours in the host's
zone (`atmosphere.ts:249-250`), and `START_CLOCK` is `Date.now()` at module load (`climate.ts:21`). The
test entry parses the date-time itself, and `make shot` passes the zone as tickr-scene `--tz` and the
date-time as `--clock`, as `tools/replay.ts:76` does.

#### 2.5.1 The hour at the start

`scenario.hour` is the hour of day the first frame shows. `VisitSpec.hour` keeps its one meaning, the
hour at the visit's arrival, which is also what a capture writes. The entry turns the scenario's hour
into visit 0's arrival hour by subtracting the time from arrival to the start, modulo 24. A scenario
that gives both `hour` and visit 0's `VisitSpec.hour` is an error, and so is one whose start falls
outside visit 0, because the hour pin is per visit (`main.ts:780-783`) and the entry writes only
visit 0's.

1. With `start.at`, the time from arrival is `start.at` itself, so the arrival hour is
   `hour - start.at / 3600`, wrapped into 0 to 24.
2. With `start.stop`, the time from arrival is the start time the probe finds, which is the stop time
   less `lead` (`main.ts:696`). The probe's street life depends on the hour, because crowd spawns and
   vignette choice read it (section 2.5, "The day clock moves into the journey", first paragraph).
   `simrun.startTime` therefore solves it by a fixed-point iteration. It probes with the scenario's hour
   taken as the arrival hour, sets the arrival hour to `hour - (T - lead) / 3600` for the stop time T
   found, and probes again, until two probes give the same `T - lead`.
3. The second probe's arrival hour differs from the first's by the whole run-up, which can be tens
   of minutes. The second probe matches when no hour threshold of the street life lies between the
   two arrival hours. A threshold is an hour at which the crowd's or the vignettes' hour-dependent
   draws change, such as the parasols' 10 to 18 and the paper cups' 6.5 to 10 (`crowd.ts:212-216`)
   or a vignette's window (`vignettes.ts:689, 894, 952`). Crossing one shifts that system's random
   stream and can move T. The iteration gives up after four probes and throws with the stop times it
   found.
4. Every stop start therefore costs at least two probes with street life, and the check in
   `test/scenarios.ts` (commit 8, item 7) pays that for each stop scenario.

### 2.6 The test entry

`tools/run.ts` is a `createScene` with one top-level define, `RUN_SPEC`, read in the entry and nowhere
below it, as `STAGE_SPEC` and `VIEW_SPEC` are. It parses the spec, builds the scenario, resolves the
start through `simrun`, builds the camera and the log sinks, and calls `buildLongDay`.

The spec uses the word syntax of `tools/view`: for example `scenario=mattress-drop view=crewQ secs=20`,
or `scenario=scrub-swap scrub=30 swap camlog`. Long specs, such as the visits `make replay` captures,
go in as JSON through `--define-file`, as `Makefile:201` already does. The TICK and MEMLOG lines keep
their formats byte for byte.

A new target, `make shot RUN='...' [SECS=.. VIDEO=1]`, flattens `tools/run.ts`, renders with
`timeout none` with the scenario's `--clock` and `--tz`, and clips as `make stage` does
(`Makefile:170-175`). It replaces the README's `make debug DEFINE="DEBUG_..."` recipes. Test builds
today come from `scripts/flatten.ts --define` and `--define-file`, called by the generic targets in
`scripts/scene.mk` (debug, run, tool, scrub) and by Long Day's replay target; the `tools/build_test.sh`
the comment at `src/debug.ts:2` names does not exist. `DEFINE=` stays for `make run` and `make tool`,
whose programs have top-level consts of their own. After commit 10, `make debug` (`scene.mk:205`) has
no consts left to define and stays only as a plain build of the board entry.

The scrub target stays in `scripts/scene.mk` and gains a `SCRUB_ENTRY` variable. Long Day is the only
scene, so changing `scene.mk` affects nothing else. Two parts of it read `debug.ts` today. `make check`
decides whether to scrub by grepping `^export const DEBUG_SCRUBTEST` in `src/debug.ts`
(`scene.mk:137`), which becomes a test for `scrub.txt`. The case loop parses `DEBUG_SCRUBTEST=` from
each line (`scene.mk:186`), which becomes `scrub=N`. The old `DEBUG_VIEW=scrub` time warp
(`main.ts:831`) is dropped, because `make scrub` covers scrubbing.

### 2.7 Cameras and logging

The director stays the scene's camera and updates every tick. A test camera is an optional override
asked after the director has updated:

```ts
interface TestCamera {
  frame(dt: number): boolean;   // true: it took this frame (camera, focus, streaming, cutaway, view distance)
  streams(): boolean;           // true: it streams the city itself this tick
  drawn?(): void;               // after street life is drawn (the "traffic" follow)
}
```

`placeCamera` becomes `director.update(...); if (testCam?.frame(dt)) return;` (`main.ts:363-365`). The
director does not implement the interface, because many test views decline frames and fall back to it
mid-run (`testviews.ts:43-50, 54, 60, 100`), so it has to stay current every tick anyway, and its state
is in the snapshots and the TICK line. The hand-kept `TOUR_VIEW` list (`main.ts:90`) and the vignette
streaming exception (`main.ts:360`) become `testCam?.streams()` at `main.ts:617, 873, 877`. The site at
`main.ts:817` also places the camera with `views.tour(0)`, so it becomes `testCam?.frame(0)` followed
by the `streams()` fill. The traffic re-call at `main.ts:871` becomes `testCam?.drawn?.()`.

`TestViews` moves to `tools/run/views.ts`, takes its view string in its constructor, and parses the
`at:`, `block:` and `eye:` forms there (today `debug.ts:23-31`), and the jam spot (today
`testviews.ts:75`). Every `DEBUG_VIEW ===` becomes `this.view ===`. `Vignettes.view()` takes the kind
to watch (`vignettes.ts:1531`) in place of reading `DEBUG_VIGNETTE`.

Logging becomes sinks that only the test entry sets:

1. `Journey` takes `onEvent` as a constructor option, and `JOURNEY_LOG` (`journey.ts:67`) is deleted.
   The two duplicate each other today, except that the constructor already logs through `entryState`
   and `advanceTo` (`journey.ts:253-260`) before any caller can set `onEvent` (`journey.ts:477`); the
   constructor option catches those lines too. `simrun` leaves it off the `stopTime` probe, so J lines
   do not double.
2. `VIG_LOG` becomes a `log` field on `Vignettes`, passed through `Crowd`. `main.ts:813` sets it to
   `sys.log` on the board today, but it never fires there because it emits only under
   `DEBUG_VIGNETTE` (`vignettes.ts:1425`), so dropping that line changes nothing on the board.
3. `SNAP_SKIPPED` becomes a set the test entry installs; `saveFields` records only when it is set
   (`snap.ts:59`), so the board allocates nothing.
4. The TICK, ROAD and MEMLOG lines move to `tools/run/logs.ts`, fed by `onTick`, `onRoad` and
   `onFrame`. The TICK line keeps its exact field order, so `scripts/scrubcheck.awk` does not change.

The board keeps exactly one log line, the start line. No step of this plan adds a `sys.log` to the
published scene.

### 2.8 Starts and capture

A start is either a recipe (visit specs plus `start.at` or `start.stop`) or a pinned start frame (item
1, "What a frame holds", and the items after it). For a recipe, the test entry plays the specs from
journey time 0 and seeks to the start, which is what `main.ts:698-701` does today for given visits.

1. `tools/replay.ts` gains a `--scenario <name>` flag that writes the visit specs it already captures
   as a scenario entry, with `start.at` measured into the visit. It captures at the moment it is asked
   for, after `advanceTo` (`replay.ts:58-64`), and fills in the next visit as `replay.ts:63-65` does.
   To capture from a seed and a journey time without a board, it takes a start line written by hand.
   A `--no-hour` flag leaves `hour` out of the captured specs, for regression cases that ran at the
   constant 12.5 (commit 12).
2. `captureSpecs` (`journey.ts:665-674`) writes the visit's arrival hour as `hour`, from
   `Journey.hourAt` at the city's start, when the journey has a clock. A journey without a clock
   writes no `hour`, so a capture from a headless test keeps playing at the constant 12.5. Today it
   writes none, and `replay.ts` gets the hour right only by passing a shifted `--clock`
   (`replay.ts:68-76`). The hour changes crowd spawns and vignette choice, which can hold the truck
   up. The proof in `test/visitspec.ts:71-91` runs both sides at the constant 12.5, so it says nothing
   about the hour.
3. `make replay` becomes "capture the board moment, then render it with `tools/run.ts`". Its
   `DEBUG_VISIT` and `DEBUG_SKIP_MINUTES` defines (`replay.ts:71-74`) go away. Captures stay in the
   build folder unless a test or render keeps them. Renders' scenarios go in `src/scenarios.ts`, and
   tests' scenarios go in their own test files (commit 12).

A **pinned start frame** is a keyframe checked in with a scenario, as its `frame` field, and loaded in
place of the run-up (commit 9). A frame start carries a moment over intact, including any street-life
history, so the moment survives later changes to the simulation that a recipe start would replay
differently. The code after the frame still follows the new code. A scenario that gives `frame`
together with `start` or `hour` is an error. `simrun.newJourney` passes the frame to
`JourneyOptions.frame`.

1. **What a frame holds.** A frame is `{ format, step, fingerprint, journey, life }`. `journey` and
   `life` are the JSON strings a keyframe already holds: `{ st, accel, lastStep, lightAhead }`
   (`journey.ts:1380-1382`) and `StreetLife.save()` (`life.ts:454`). They stay as strings, so doubles
   keep every bit. A frame is about 30 to 50 KB in a quiet district and 100 to 130 KB downtown, by an
   estimate from the saved structures, and it never reaches the board build because only the test
   entry and tests import scenarios.
2. **Frames are normalised to visit 0.** The capture plays the captured specs as visit 0 under another
   seed, which `test/visitspec.ts:71-91` shows is step-identical. It then takes the frame from that
   run, so the frame's city is 0 and its city start is 0. Rewriting the absolute times in
   `JourneyState` (`simTime`, `cityStart`, `swapAt`, `clockBase`, preempt times) was the alternative,
   and it is the error-prone one.
3. **A frame sits on a 10 s boundary.** The capture takes the frame at the last city time at or before
   the start that is a multiple of 10 s, where the journey keeps a keyframe (`step % KEYFRAME_STEPS
   === 0`, `journey.ts:155`) and the presentation keeps a snapshot (`SNAP_TICKS`, `main.ts:447`). A
   scrub run's first frame goes through `jumpTo`, which seeks to the 10 s boundary before the start
   (`main.ts:494-496, 524`). A frame between boundaries would leave the journey ahead of the
   presentation there.
4. **How the journey starts from a frame.** `JourneyOptions` gains `frame?: Frame`, beside the `life`
   option commit 8 adds. Given a frame, the constructor runs `entryState(0, 0)` with the life attached,
   which rebuilds the plan, climate and caches and records the city's start (`journey.ts:314-315`). It
   then restores the frame (`journey.ts:440-448`) and loads the life part. The journey holds the frame
   in a field of its own and puts it back into city 0's keyframes whenever `entryState` prunes them
   (`journey.ts:310`, which keeps only the current city's keyframes when `keepNeighbours` is false), so
   a seek back into city 0 after a hand-over still lands on it. Because the frame sits among the
   keyframes, `seekTo` and `freshAt` land on it with no new path. Seeks before the frame are clamped to
   it, as a guard. `attachLife` clears every keyframe and replays from the city entry
   (`journey.ts:426-433`), so it throws on a journey started from a frame, and no caller needs it:
   `buildLongDay` passes its street life through `JourneyOptions.life` and no longer calls
   `attachLife` (today `main.ts:785`). The `batchLog` (`journey.ts:604`), which `entryState` clears, is
   seeded from the spec's first `st.batch` batches, so `captureSpecs` still works on a journey started
   from a frame.
5. **The fingerprint.** Streets, nodes and gates are numbered by their order in the city file
   (`cityfile.ts:121-127`), and the journey's route, the cars' routes and the pedestrians' sides store
   those numbers. The fingerprint is a hash of the layout's topology (node order, each street's id and
   ends, gate slots), and in country mode also the road's id and length. It is checked on load, and a
   mismatch throws an error that names the recapture command.
6. **Recapture and expectations.** Each pinned scenario keeps its `recipe`, either a seed and journey
   time or the board start line and moment, so `make capture` recaptures it mechanically. Each also
   keeps an `expect`, a predicate over the journey and street life with the seconds it has to come
   true, such as "the truck is held within 20 s". `test/frames.ts` steps the loaded frame for up to
   `within` seconds and fails unless `holds` returns true, so a recapture that no longer reaches its
   situation fails.
7. **What a frame does not carry.** Presentation is not simulation and starts fresh, as `freshAt` does
   today (`main.ts:527-536`): the director, the crew's springs, the puffs, the trucks' moving parts. The
   crew follows the journey's chores, so a frame taken mid-dwell still shows the crew in place. The hour
   comes from the captured visit's arrival hour and the scenario's clock (section 2.5, "The day clock
   moves into the journey"), which the capture sets exactly as the run it reproduces.

A recipe start remains the default. A case is pinned when it depends on history that a recipe could
lose: a deep street-life moment, or a regression case whose precondition guard fails after a traffic
change. Until traffic placement exists (section 9, "Deferred", item 1), every such regression case is
pinned.

### 2.9 The placement API

The vignettes and the crowd each get a `place` function now, and the random spawners call them after
their draws.

1. **`Vignettes.spawn` (`vignettes.ts:1447-1475`) splits** into its draws (block, kind, side, seed) and
   `place({k, bx, bz, side, seed}, {cast})`, which builds the `Vig`, calls `K[k].place` and applies the
   near and in-sight rejections only for drawn vignettes. A cast vignette needs a weight above 0 where
   it is placed, as `DEBUG_VIGNETTE` already requires (`vignettes.ts:1456`), and `place` throws with the
   reason otherwise. It also throws when `K[k].place` refuses a cast vignette, naming the kind, the site
   and the side; a drawn vignette that `K[k].place` refuses is dropped, as today. All nine lines that
   read `DEBUG_VIGNETTE` (`vignettes.ts:1410, 1415, 1416, 1422, 1424, 1425, 1448, 1521, 1532`) and the
   `DEBUG_SKIP_MINUTES` read at `vignettes.ts:1416` go. A vignette placed when the truck comes near
   starts its clock then, and the kind's own trigger turns it on (`vignettes.ts:1415`).
2. **The cast** is `VisitSpec.cast?: CastEntry[]`, so it reaches `StreetLife` through `j.visit.spec`,
   the path the stops already take. An entry takes one of three forms. An omitted `side` is the block's
   side 0, an omitted `dir` is 1, and an omitted `seed` is hashed from the visit's `gags` seed and the
   entry's index in `cast`, so no entry draws from a system's stream.
   1. `{ vignette: VK, at: <site name or "bx,bz">, side?, seed? }` is placed when the crowd's focus
      (the truck or the nearest gate, `life.ts:231`) comes within 100 m of the site. The distance
      sits inside `VIG_SPAWN[1]` (105 m) and `VIG_DESPAWN` (140 m, `vignettes.ts:1356`). A cast
      vignette is exempt from the despawn distance at `vignettes.ts:1410` and goes when its kind's
      `done` says so or the visit ends; without the exemption, a watched vignette would vanish once
      the truck drove 140 m on.
   2. `{ ticket: true, stop: k }` gives a parking ticket at stop k of the visit whose spec holds it,
      counted as `Journey.stopTime` counts. A ticket goes through `spawnTicket`
      (`vignettes.ts:1480-1505`), which places it beside the cab, not at a site. It needs
      `inp.parked`, which `StreetLife` sets only for a kerb dwell that is not a dock or swap stop
      (`life.ts:203-209`), in a town other than the Victorian, storybook, sketch, pop-up and fair
      towns (`vignettes.ts:1420`). The cast throws when stop k is reached and fails either condition.
      It also throws when `spawnTicket` returns without a ticket, which it does when there is no side
      street, when the officer's walk is longer than `TICKET_WALK_MAX`, or when the officer's start is
      in sight (`vignettes.ts:1493-1501`). `spawnTicket` sets `ticketed` first (`vignettes.ts:1422`),
      so it never tries again at that stop. The ticket check at `vignettes.ts:1422` draws `this.rnd()`
      first and then ORs in the cast, so the stream is the same as in a run without the cast up to the
      ticket's placement. After that, `spawnTicket`'s own draw (`vignettes.ts:1485`) and the live
      ticket, which skips later ticket draws, make it differ. Today the `||` skips that draw under
      `DEBUG_VIGNETTE=ticket`.
   3. `{ person: PedKind, at: <site name or "bx,bz">, side, a?, dir?, waiting?, script?, when?, seed? }`
      places a pedestrian. `Crowd.spawn` (`crowd.ts:178-223`) splits as the vignettes' does: its draws
      (block, kind, side, place along it, clothes and props) and `place(ped)`, which sets the pose
      (today's private `place` at `crowd.ts:225`, renamed `pose`), counts a vendor and pushes the
      person. The near and in-sight rejections apply only to drawn people.
      1. `side` is the block side, `a` the metres along it (by default its middle) and `dir` the way
         they walk. `waiting: true` stands them at the kerb at the corner ahead, in the `wait` state,
         where they cross on their green once the way is clear by the existing rules
         (`crowd.ts:369-395`). The `test/scenarios.ts --sites` listing gains each block's sides with
         their street names and lengths, so a scenario can name a side.
      2. `script` is a list of `"cross"` or `"turn"`, one for each corner they reach in turn. It
         replaces the corner's random choice at `crowd.ts:365`, so a cast person crosses where the
         scenario says and never draws from the crowd's stream. Once the list runs out they choose as
         anyone does. The script and an index into it are two new fields on `Ped`, so `Crowd.save`
         (`crowd.ts:92`), which saves the people whole, carries them with no change.
      3. `when` is `{ near: m }` (placed when the crowd's focus comes within m metres, by default
         100, inside `PED_SPAWN[1]`=105 and `PED_DESPAWN`=130 at `crowd.ts:51`) or `{ stop: k }`
         (placed when the dwell begins at stop k of the visit whose spec holds it, counted as
         `Journey.stopTime` counts). A cast person is exempt from the despawn distance at
         `crowd.ts:156` and leaves when the visit ends.
      4. The kind must be one the town has: no jogger in the Victorian or storybook town, and a vendor
         or musician only downtown or in a commercial district, as `spawn` draws them
         (`crowd.ts:186-189`). `place` throws with the reason otherwise.
      5. The rest of a `Ped` comes from the entry's `seed`, as a cast vignette's does. Shirt, pants,
         skin, hair, speed and phase are drawn from `mulberry32(seed)` into a full `Ped`, the draws
         `spawn` makes from the crowd's stream (`crowd.ts:191-205`). The props `spawn` draws after them
         come from the same seed under the same weather and hour rules: the dog's colour, the umbrella
         in rain, the Victorian parasol, a child's size and the morning cup (`crowd.ts:201-216`).
         `place` adds the dog for a dog walker and the balloon for a chaser. A cast person counts toward
         the crowd's `want` (`crowd.ts:162`), so the spawner's calls differ from a run without the cast
         once one is placed.

      A placed person who crosses in front of the truck reaches the existing deadlock handling
      unchanged: `onTruck`, the give-up after 4 s (`crowd.ts:412`), the jam and the clowns, who carry
      people off through `crowd.takePed`.

   `StreetLife.step` places due entries before the systems step, so keyframes and scrubbing carry
   them. The pending entries are one bitmask in `StreetLife.save` (`life.ts:454`), re-armed by
   `reset`, so a seek from scratch places the cast again.
3. **The traffic focus** is a `StreetLife` constructor option `focus?: {x, z}`, replacing `DEBUG_BLOCK`
   and `DEBUG_AT` at `life.ts:224-225`. The test entry resolves `scenario.focus` from "block bx,bz" or
   a point. Without it, the `at:` and `block:` tours of a far junction show empty streets. The
   alternative, filming far junctions only in scenarios whose truck stops nearby, would remove the
   option and the place resolution in the entry, but it would rule out the junction tours.
4. **Traffic placement waits for a case** (section 9, "Deferred", item 1).
5. **A `DriveSpec` sets the events of the drive out of a visit.** A drive's set pieces are baked into
   its road map (`pieces`, `roadmap.ts:60`), and the drive reads them all from its own `RoadGeo`,
   which `CountryRoad` builds from the map for each drive (`country.ts:710`). Its stops, the herd,
   the tractor run and the drawing in `countryworld.ts` all follow from `geo.pieces`
   (`country.ts:755-778`). The spec therefore edits that drive's copy of the map and nothing else.

   ```ts
   interface DriveSpec {
     add?: { kind: AddKind; at: number; side?: 1 | -1; variant?: number }[];
     drop?: AddKind[] | "all";       // the map's pieces of these kinds left off this drive; "all": every AddKind
     weigh?: "open" | "shut";        // drawn from the drive seed today (country.ts:793)
     oncoming?: "none" | number[];   // seconds into the drive an oncoming car meets the truck; drawn today (country.ts:863-870)
   }
   type AddKind = "cattle" | "tractor" | "construction" | "weigh" | "rail";
   ```

   1. `VisitSpec` gains `driveOut?: DriveSpec`, beside the `drive` seed, which already means the drive
      out of the visit. `at` is metres along the drive in the direction it is driven. `variant` is the
      herd's size for cattle, 8 to 11 cows as the drafter draws it (`tools/roadgen.ts:137`), by
      default 10; the other kinds take 0. `side` defaults to 1. A capture writes no `DriveSpec`,
      because the road and the drive seed already reproduce a drawn drive. The `drive` seed and the
      visit's index pin what a `DriveSpec` leaves out: the herd's paths hash the drive seed and the
      crossing point (`country.ts:1050`), and the oncoming cars and the wind hash the index once
      commit 1 keys them by it.
   2. `CountryRoad` builds its `RoadGeo` from a copy of the map with the spec applied. The spec is
      applied inside `Journey.roadInputs` (`journey.ts:1907-1921`), the one place every `CountryRoad` of
      a drive gets its map: the exit road and the road built ahead through `makeExitRoad`, the rebuilt
      road after a hand-over through `previousExit` (`journey.ts:1928-1938`), and the next visit's
      `arrivalRoad` (`journey.ts:1966-1977`). `roadInputs(N, N1, way)` builds the drive from city N to
      city N1, and it takes `visits.of(N).spec?.driveOut` when N1 is N + 1. A drive with no spec builds
      no copy. Added pieces are turned into the map's coordinates for the way the drive runs, as the
      loop at `country.ts:755-758` turns them back. The roadside items inside an added piece's ground
      (`pieceGround`, `country.ts:198`) are left off the copy, so no tree stands in a weigh station. The
      road map itself is never changed.
   3. The added kinds are the ones that sit on the road as it is: a herd crossing, a tractor, a work
      zone, a weigh station and a rail crossing. Ferries, covered bridges, tunnels and overpasses
      shape the land and stay chosen by road. `RoadGeo` derives the ferry's water, the rivers under
      covered bridges and the land round tunnels and overpasses from the map's pieces
      (`country.ts:405-408`). Dropping one would leave a road through a hill or over water with
      nothing under it, so `drop` takes only the five added kinds, and `"all"` means those five.
   4. An added piece follows the drafter's placement rules for its kind, checked in the scene, and the
      spec throws with the reason when one fails. SB below is the hand-over, 480 m short of the far
      city's gate (`ARRIVE_LEN`, `country.ts:271`). Every piece stays outside a Victorian town's period
      stretch, and into a freeway city every piece ends before SB − 1150, where the freeway and the
      flyover begin (`tools/roadgen.ts:107`).
      1. A herd or a tractor lies between 900 m into the drive and SB − 500, or SB − 1150 into a
         freeway city (`tools/roadgen.ts:125`). It keeps 300 m clear of the other pieces by their raw
         extent, and the land is farmland or prairie at s − 200 and s + len + 100
         (`tools/roadgen.ts:134-135`).
      2. A rail crossing lies between 900 m and SB − 700, at least 400 m from a truck stop and 500 m
         clear of a ferry (`tools/roadgen.ts:101-103`).
      3. A work zone starts at 900 m at the earliest and ends before 0.85 · SB − 700
         (`tools/roadgen.ts:86`).
      4. A weigh station lies in the same window as a herd, keeps 120 m clear of the other pieces by
         `pieceSpan`, and stays at least 800 m from a truck stop (`tools/roadgen.ts:157-158`).
   5. `weigh` and `oncoming` are guards on values the code already has (`country.ts:793`, `:863`).
      `weigh: "open"` needs a weigh station facing the drive (`country.ts:792`, `!p.away`) and a drive
      longer than 150 s, and the spec throws otherwise. The `oncoming` list replaces the drawn times
      inside `computeMeetings` (`country.ts:856`), which both `build()` and `setMotion()` call
      (`country.ts:801, 853`), and the spec throws on a time past `D - 6`, the last the draw allows.
   6. The plan also adds a `--roads <city>` listing to `test/scenarios.ts` that prints each road out of
      a city with its pieces, so a scenario can pick a road that already has an event.

The random spawner is today's automatic decider and the cast is a scripted one. A later dispatch
decider would call the same `place` functions. No decider interface is built now.

## 3. The fate of every define

| Define | Read at | Fate | Commit |
|---|---|---|---|
| `DEBUG_SEED` | `env.ts:24` | It becomes `scenario.seed`, applied to `cfg` by the entry. It also stops overriding the seeds of every test that calls `readConfig`. | 5, 8 |
| `DEBUG_SKIP_MINUTES` | `main.ts:696`, `vignettes.ts:1416` | It becomes `scenario.start.at`. The vignette read goes with the vignette cast. | 6, 8 |
| `DEBUG_STOP`, `DEBUG_STOP_LEAD` | `main.ts:691-696` | They become `scenario.start.stop` and `lead`, resolved by `simrun.startTime`. | 8 |
| `DEBUG_VISIT`, `DEBUG_SCENARIO` | `main.ts:689-691` | They become `scenario.visits` and `scenario=<name>` in the run spec. | 8 |
| `DEBUG_CARGO` | `journey.ts:783-805` | It becomes `VisitSpec.cargo`. | 4 |
| `DEBUG_STYLE` | `visits.ts:153-178`, `world.ts:12` | It is deleted with `debugWay`, `WorldRoad.map` and the `r.map ??` lookups in `roadmap.ts:13, 20`. `citiesOfStyle` (`visits.ts:43`) stays, because it is a plain catalogue index that seven tests import; only its `DEBUG_STYLE` use at `visits.ts:175` goes. A scenario names a catalogue city. | 4 |
| `DEBUG_SEA` | `cityplan.ts:97`, `tools/outlinegen.ts:20, 32` | Both reads are deleted. The drafting tool's callers pass its own `seaOff` option (`outlinegen.ts:48`). | 4 |
| `DEBUG_EXIT` | `cityplan.ts:234` | It is deleted. Six catalogue cities have a helix exit and five a slip, so a scenario names one. | 4 |
| `DEBUG_LAYOUT`, `DEBUG_ONEWAY` | `tools/generatedplan.ts:10` | Only the drafting generator reads them, outside the scene and outside normal play. They are deleted (section 6, "Decisions", item 4). The comment at `test/coplanar.ts:30` about building with them has been wrong since the catalogue, because catalogue plans take their layout from the city file. | 4 |
| `DEBUG_CLIMATE` | `climate.ts:44`, `Makefile:165` | It becomes `VisitSpec` season, weather and snow. `make view SEASON=` passes the climate in the viewer's own spec to `tools/view/drive.ts:86`. | 5 |
| `DEBUG_HOUR` | `atmosphere.ts:331` | It becomes `VisitSpec.hour`, which sets the hour at arrival and lets the clock run (section 6, "Decisions", item 9), and `scenario.hour` (commit 8, item 7) sets the hour at the start moment. | 5, 8 |
| `DEBUG_CLOWN_AFTER` | `clowns.ts:27` | It is deleted; clown renders wait the real 30 s (section 6, "Decisions", item 10). | 5 |
| `DEBUG_VIEW` and its derived `DEBUG_AT`, `DEBUG_BLOCK`, `DEBUG_EYES` | `testviews.ts`, `main.ts:90, 360, 831, 871`, `life.ts:224-225` | The view becomes `view=` in the run spec, read by `TestViews`. The spawn focus becomes `scenario.focus`. `traffic.ts:1576` and `trafficview.ts:106` mention `DEBUG_VIEW` only in comments. | 5, 8 |
| `DEBUG_JAM_SHOT`, `DEBUG_EYE_SECS` | `testviews.ts` | They become parts of the view spec. | 8 |
| `DEBUG_VIGNETTE` | `vignettes.ts:1410, 1415, 1416, 1422, 1424, 1425, 1448, 1521, 1532` | It becomes a cast entry, and `view=vignette` watches its kind. | 6 |
| `DEBUG_CAMLOG` | `main.ts:502, 535, 569, 697`, `snap.ts:18` | It becomes `camlog` in the run spec, served by the log sinks. | 3, 8 |
| `DEBUG_MEMLOG` | `main.ts:931-942` | It becomes `memlog=N` in the run spec, served by `onFrame`. | 8 |
| `DEBUG_SCRUBTEST` | `main.ts:448, 502, 535, 623-635, 702, 830`, `snap.ts:18`, `scene.mk:137, 186` | It becomes `scrub=N` in the run spec: snapshots on, `frameTime`, and `onTick`. | 8 |
| `JOURNEY_LOG`, `VIG_LOG`, `SNAP_SKIPPED`, `CLOCK` (module globals, not defines) | `journey.ts:67`, `vignettes.ts:60-61`, `main.ts:813`, `snap.ts:20` | They become constructor options and test sinks. | 2, 3 |

## 4. Phased commits

Each commit leaves the scene shippable and `make check` passing. Until commit 10, `debug.ts` keeps its
remaining consts, and their shipping defaults stay no-ops. Sizes are rough judgement.

1. **Fix two test defects and key the drive's draws by the visit** (about 30 lines).
   1. `test/truck.ts:64` passes the visits record as the fourth argument, which is now
      `JourneyOptions`, so the four "Ravensgate" runs are plain seeds while the log still says
      Ravensgate. The fix is `{ visits }`.
   2. `gridlock.ts:31-32`, `passing.ts:55-56`, `sideswipe.ts:59-60`, `deadline.ts:13-14`,
      `roadstops.ts:11-12` and `spawns.ts:23-27` start at `city * period` with city 0's period, but each
      city's period differs (`journey.ts:270`), so the constructor can land in another city. A probe
      prints `j.st.city` after construction for each case, and the plan records the city each case
      really plays, because commit 12 captures that city so that coverage stays the same. A case that
      plays a city other than its label is relabelled with that city. A case that takes no steps is
      moved to `nominalStart(N)` (`journey.ts:274`), as `test/visitspec.ts` starts its cases. `deadline`
      takes no steps; for `roadstops`, which loops on `simTime` (`roadstops.ts:14`), the probe decides.
      `spawns.ts` is not captured in commit 12: it is relabelled or moved to `nominalStart(N)` in the
      same way and stays a variety sweep on its seeds (section 5.2, "Tests that keep their seeds").
   3. Oncoming cars (`country.ts:863-865`), the turbines' stops and spin rates, the wind heading and the
      weather blend (`countryworld.ts:1323-1324, 1644, 1652`) hash `inp.city`, which is the journey
      position N (`journey.ts:1904, 1973`), not `visit.index`. A visit captured at position N and
      played as visit 0 therefore drives out differently, which breaks the claim at
      `visits.ts:76-78`. `CountryRoad` gains an `index` input, set to `visits.of(N).index`, and those
      four sites hash it. `inp.city` stays the position, because the arrival cache
      (`journey.ts:1969`) and the freeway key (`freeway.ts:277`) compare it with positions. A drawn
      visit's index is its position (`visits.ts:138`), so the board's drives do not change.
2. **Move the day clock into the journey** (about 150 lines). Add `src/dayclock.ts`,
   `JourneyOptions.clock` and `Journey.hourAt`, take the hour into `Crowd`, `Vignettes` and the
   vignette draw from the journey, and delete `CLOCK` with its comments (`vignettes.ts:58-59`,
   `atmosphere.ts:269-270`). Adapt `tools/replay.ts` and `test/vignettes.ts`. The board's hour is
   unchanged, by the same formula, and an early-frame diff checks it. The stop lead now matches the
   render. Re-check the named scenarios' starts with a render.
3. **Replace the log globals with sinks** (about 40 lines). `JOURNEY_LOG` becomes the `onEvent`
   constructor option, `VIG_LOG` a `Vignettes` field, `SNAP_SKIPPED` an installable set. `main.ts`
   still wires them from the debug consts and stops setting the VIG sink on the board.
4. **Delete the catalogue overrides and add `VisitSpec.cargo`** (about 120 lines removed, 20 added).
   1. This removes `DEBUG_STYLE` with `debugWay`, `DEBUG_SEA` (in `cityplan.ts` and
      `tools/outlinegen.ts`), `DEBUG_EXIT`, `DEBUG_LAYOUT`, `DEBUG_ONEWAY` and `DEBUG_CARGO`.
      `citiesOfStyle` stays.
   2. `debugWay` has two callers besides `DEBUG_STYLE`. The spec-city path falls back to it at
      `visits.ts:148`, and `firstVisit` falls back to it at `visits.ts:155` when a city has no road
      into it. Both fallbacks become a throw that names the city, and `test/catalogue.ts` checks that
      every catalogue city has a road into it.
   3. Scrub cases 4 and 5 move to `DEBUG_VISIT="city=storybook-fizzlebury,cargo=knitwear"` and
      `city=popup-storybrook`. Their skips are found again with a render, because the city, its road in
      and the way the start is reached all change. Both start a few minutes into visit 0. Today they
      give no visits, so `main.ts:701` constructs the journey at the skip; with a given visit it
      replays visit 0 from journey time 0.
   4. The recipes that use `DEBUG_STYLE` or `DEBUG_CARGO` change in the same commit: `README.md:376,
      477, 580, 691, 716`, the repo root's `README.md:52`, `scripts/scene.mk:20` and
      `docs/long-day-cities.md:459-460`.
5. **Turn the remaining content flags into options and write the scrub cases as specs** (about 140
   lines of code, `scrub.txt` and spec data).
   1. `DEBUG_CLIMATE` and `DEBUG_HOUR` give way to spec fields, so every scrub case becomes a
      `DEBUG_VISIT` with hour, season and weather. A spec without a city keeps the drawn city.
   2. Giving any `DEBUG_VISIT` makes `main.ts:701` construct at journey time 0 and replay to `base`,
      which moves the hand-overs in cases 2 and 3, so all five cases change in this commit. Case 2
      (`scrub.txt:17`, 42 minutes in) becomes a hand-written visit whose first batch is a swap stop to
      `box16`, started a little before it. Case 3 gives city-less specs for visits 0 and 1 and keeps
      its skip, found again with a render; commit 8 replaces it with a capture. This removes the "move
      the skip" upkeep for case 2 and brings case 2 under the roughly 5 minutes of scene time after
      which renders diverge.
   3. `DEBUG_SEED` leaves `env.ts`, with `main.ts` applying it. `StreetLife` takes `focus`, fed by
      `main.ts` from `DEBUG_AT`/`DEBUG_BLOCK`. `DEBUG_CLOWN_AFTER` is deleted, with `README.md:256`.
   4. `make view SEASON=` (`Makefile:165`) stops defining `DEBUG_CLIMATE` and passes the climate in
      the viewer's own spec to `tools/view/drive.ts:86`.
   5. After this commit only `main.ts`, `testviews.ts`, `vignettes.ts` and `snap.ts` read `debug.ts`.
6. **Add the casts: vignettes, people and drives** (about 420 lines). `CastEntry` and `DriveSpec` are
   declared beside `VisitSpec` in `src/visits.ts` (section 2.1, "The cast of modules", item 5), since
   `src/scenario.ts` only arrives in commit 8.
   1. The vignette cast adds `Vignettes.place`, `VisitSpec.cast` with its scheduling in `StreetLife`,
      the despawn exemption, the ticket trigger and `Vignettes.view(kind)`. This removes
      `DEBUG_VIGNETTE` and the `DEBUG_SKIP_MINUTES` read in `vignettes.ts`. Until commit 8,
      `view=vignette` (`main.ts:360`, `testviews.ts:42`) watches the kind of visit 0's first cast
      vignette. `test/ticket.ts` moves from seed 777's first natural ticket to a cast ticket. The
      seed-named tests pass unchanged, which checks that the random spawner's draw order is
      unchanged.
   2. The `DriveSpec` adds `VisitSpec.driveOut`, the edited map copy applied in `roadInputs`, the
      placement checks, the `weigh` and `oncoming` guards and the `--roads` listing (section 2.9, "The
      placement API", item 5). A new `test/drivespec.ts` adds each kind to a road that has none and
      checks what it does to the drive. The truck stops for a herd, a rail crossing and an open weigh
      station, slows through a work zone (`zone`, `country.ts:766`) and passes a tractor. The test also
      checks that `drop: "all"` leaves the road with none of the added kinds, and that a misplaced piece
      throws. A drive given no `DriveSpec` builds no copy, so its geometry is unchanged by construction.
      The seed-named tests and an early-frame diff of a drive are the evidence; `test/roads.ts` and
      `test/roadside.ts` check invariants, not unchanged geometry.
   3. The person cast adds `Crowd.place`, the `script`, `when` and `seed` fields, the despawn exemption
      and the sides in the `--sites` listing (section 2.9, "The placement API", item 2, entry 3). The
      seed-named tests pass unchanged, which checks that the crowd's draw order is unchanged.
   4. A new `test/pedcast.ts` writes one of `gridlock.ts`'s crossing deadlocks by hand: a person
      waiting at a corner the truck turns across. It checks that the truck is held, honks and is freed
      by the clowns. A scripted "cross" only puts the person into the `wait` state, and they step off
      on the first green once `waitT > 0.8`, whenever the truck arrives (`crowd.ts:391`). If the truck
      is near, `truckSweeps` turns them back along the pavement (`crowd.ts:375`), facing the other way,
      and the `clear` test keeps them at the kerb (`crowd.ts:382`). The commit therefore first runs a
      probe that shows the written case reaches the honk and the clowns, and the test states the
      timing it relies on and carries a precondition guard (commit 12, item 5). If no placement
      works, the case is the deadlock from `gridlock.ts` seed 3442198800 city 66 as a pinned frame,
      and `test/pedcast.ts` moves to commit 9 or later.
7. **Extract the builder** (about 900 lines moved). Add `src/longday.ts` with `buildLongDay` and make
   `src/main.ts` the board host, with no change in behaviour. `main.ts` still reads the remaining
   debug consts and passes them as options. Guard the move with `make scrub` and an early-frame diff
   of a board build, before 5 minutes of scene time.
8. **Add the test entry** (about 300 lines new).
   1. Add `src/scenario.ts`, `src/simrun.ts`, `JourneyOptions.life`, `tools/run.ts` and
      `tools/run/{views,logs}.ts`, delete `src/testviews.ts`, and add `make shot`. `buildLongDay`
      passes its street life through `JourneyOptions.life` and stops calling `attachLife`.
   2. Switch `make replay` to capture plus run spec. Add `tools/replay.ts --scenario`, which captures
      `hour`, and its `--no-hour` flag, which commit 12 uses (section 2.8, "Starts and capture", items
      1-2).
   3. Rewrite `scrub.txt` as run specs (`scenario=<name> scrub=N [swap]`) with each scenario in
      `src/scenarios.ts`. Capture case 3 with `tools/replay.ts --scenario`. Every case gets its fixed
      `clock` here (section 5.1, "The scrub set").
   4. Point `scene.mk`'s scrub target at `SCRUB_ENTRY`, gate `scrub-if` on `scrub.txt` existing, and
      parse `scrub=N` (`scene.mk:32, 137-138, 170-187`).
   5. Switch `test/scenarios.ts` from `sc.stop` to `sc.start.stop` (`test/scenarios.ts:41-53`).
   6. Update the remaining recipes and mentions: `README.md:100-102, 340, 427, 640, 657, 665,
      685-686`, `scripts/scrubcheck.awk:2`, `tools/replay.ts:4` and `docs/long-day-cities.md:485,
      515`.
   7. Add `scenario.hour`, the hour at the start moment, with `simrun.startTime`'s fixed-point iteration
      for a stop start (section 2.5.1, "The hour at the start"). `test/scenarios.ts` checks that
      `journey.hourAt(base)` equals `scenario.hour` for each named scenario that sets one.
9. **Add pinned start frames** (about 250 lines new). This builds section 2.8, "Starts and capture"'s
   frame start.
   1. Add `Scenario.frame`, `recipe` and `expect`, `JourneyOptions.frame`, `Journey.frame()`, the
      frame's own field and its return to city 0's keyframes after pruning, the clamp on seeks before
      the frame, the throw in `attachLife` on a journey started from a frame, and the `batchLog`
      seeded from the spec.
   2. Add the fingerprint, checked on load.
   3. Add frame capture to `tools/replay.ts --scenario --frame`, which takes the frame on the 10 s
      boundary at or before the moment (section 2.8, "Starts and capture", item 3, "A frame sits on a 10
      s boundary"), and recapture through `make capture SCENARIO=<name>`, or every pinned scenario when
      no name is given.
   4. Add `test/frames.ts`. It round-trips a frame taken from a played scenario and steps both
      journeys side by side for a few minutes. It also loads every pinned scenario and checks its
      `expect`.
   5. Settle whether Traffic's step-to-step memo fields (`traffic.ts:277, 499, 917`) are pure caches.
      The round-trip test answers this; any that are not get saved.
   6. Pin a frame for scrub case 3, whose start depends on visit 0's history. The frame sits at
      1640 s, the boundary before today's 1642.2 s start.
   7. Add `test/pedcast.ts` here (commit 6, item 4, fell back to this). Commit 6's probe cast a
      walker at every block side within 45 m of the truck's way to its first stop in the four
      mattress scenarios. It tried them waiting at the corner (placed 20 m to 120 m off) and
      walking with a script of "cross", and in no run did the truck wait on its cast person. The test
      pins a frame of `gridlock.ts` seed 3442198800 city 66 instead. `test/personcast.ts` checks
      the cast person's placement, script and despawn exemption meanwhile.
   8. As built: frames are captured by `make capture` alone (`tools/capture.ts`, with the capture
      shared with `make replay` in `tools/capture/moment.ts`), which writes `src/pinned.ts`; `make
      replay` has no `--frame`. A frame carries the batches of stops planned before it as played
      (`StartFrame.batches`), so `captureSpecs` writes the same stops from a journey started from it.
      The fingerprint is checked once the frame is restored, since a frame on the country road
      includes the road. Scrub case 3's frame sits at 2030 s, the boundary before its 2031.6 s start,
      because visit 0 now starts at journey time 0.
   9. As found for item 5: the traffic's answers for the journey's next step were not caches. Its
      save now holds the truck's way, its booking car and its line (`truckZoneStop`) and the
      vehicles' circles, and its load rebuilds the lookup by id. The other memo fields behave as
      caches: a frame plays as its source for 180 s in `mattress-dock-pickup`, `hydrant` and
      `mattress-door-pickup`.
   10. Item 7 is deferred. None of `test/gridlock.ts`'s ten cases reaches its deadlock today (one
      sends a lot of clowns, none for someone on foot), so there is no moment to pin. A sweep that
      finds a person holding the truck as it holds them would supply one.
10. **Delete `src/debug.ts`** (about 40 lines removed). Fix the stale comments at `test/coplanar.ts:30`,
    `src/visits.ts:206, 218` and `Makefile:155`.
11. **Write the themed-city scans as specs** (five test files). `storycargo.ts`, `faircargo.ts`,
    `inkcargo.ts`, `popcargo.ts` and `viccargo.ts` each scan seeds 0..400 for a themed city at
    positions 2 to 5; a spec with visit 1 set to the city id does it directly. Each is compared by its
    per-case summary line before and after.
12. **Capture the seed-named regression cases** (six test files, 36 cases).
    1. The cases are `gridlock.ts` (10), `sideswipe.ts` (9), `passing.ts` (11), `deadline.ts` (3),
       `roadstops.ts` (1) and `vanish.ts` (2). `passing.ts` has 13 entries. Seed 4's city 5 and seed
       5's city 5 no longer arise with their fixes off (`passing.ts:30-33`), so they are dropped from
       the list and wait for traffic placement (section 9, "Deferred", item 2). Seed 3442198800's
       city 2 is captured, because it still covers the bus `tail` case (`passing.ts:28-29`).
    2. Each case starts a fresh journey at a city's start, so `tools/replay.ts
       --scenario --no-hour` given a hand-written start line for (seed, time) captures each case's
       visit specs at that start, using the city commit 1's probe recorded. `--no-hour` keeps the
       cases at the constant 12.5 they ran at, so this commit depends on commit 8, item 2.
       `deadline.ts` gets its long final pickup written as pinned stops instead of drawn.
    3. `vanish.ts` plays seed 1511948805 for 4700 s across several cities and seed 13 for 300 s
       (`vanish.ts:22-27`). Decided on 2026-12-06, it keeps only the two incidents its header names
       (`vanish.ts:4-6`): the visit of seed 1511948805 whose stops had cars queued behind the truck
       removed after 55 s, and seed 13's first visit, whose cable cars reached the end of their line in
       sight within its first 5 minutes. The header does not say which visit of seed 1511948805 held its
       incident. Since the fix no car vanishes in sight, so the test's output cannot name the visit
       either. The commit therefore first runs a probe over the 4700 s run that logs, for each city,
       every car standing behind the parked truck for 55 s or more.
       Each incident is then captured at its visit's start, as the other regression cases are, and
       played through that visit. The first case's precondition guard is a car standing behind the
       parked truck for 55 s; the second's is a cable car reaching the end of its line. The rest of the
       long run's incidental coverage goes, and its seed, seconds and season arguments are removed.
    4. The captured specs sit in each test file in place of its seed list, as the seed lists do
       today. A spec moves to `src/scenarios.ts` only when a render shares it. This rule holds for
       commits 11 to 15.
    5. Each case gains a one-line precondition guard, modelled on `swap.ts:82`, that fails when the
       situation it covers no longer arises, because a captured spec still draws traffic from its
       dressing seed and a traffic change can move it. A case whose guard fails is pinned (section
       2.8, "Starts and capture", last paragraph).
    6. The acceptance check is each test's per-case summary line (for example `gridlock.ts:47`,
       `sideswipe.ts:74`), unchanged before and after. `ticket.ts` already moved in commit 6.
    7. As built: a case whose guard fails today is dropped, decided on 2026-12-06, and waits for
       traffic placement (section 9, "Deferred", item 7). Each case is captured at the moment its old
       run started, as `from` seconds into its visit, and plays the same length. The guards are a lot
       of clowns sent out (`gridlock.ts`), a vehicle within 0.5 m of the truck (`sideswipe.ts`), a car
       passing the parked truck (`passing.ts`) and the truck leaving town late (`deadline.ts`, which
       now plays its city with street life, without which the truck leaves on time). One of
       `gridlock.ts`'s ten cases is kept, six of `sideswipe.ts`'s nine, all eleven of `passing.ts`'s
       and one of `deadline.ts`'s three. `roadstops.ts` is deleted, because its one case makes no
       stop on the road. `vanish.ts` is deleted, because the item 3 probe found neither incident: no
       car stood 55 s behind the parked truck in seed 1511948805's 4700 s run, and no cable car
       reached the end of its line in seed 13's first 5 minutes.
13. **Replace catalogue sweeps that pass through seeds with city and road ids** (about ten files).
    `citySeedOf(seed, N)` is only `cityHeadOf(seed, N).key` (`country.ts:329`), so these loop the
    catalogue or take ids: `signals.ts:51`, `signalposts.ts:36` (its driven part at `:137` stays a
    sweep), `sites.ts:24`, `doors.ts:16` (a city id argument, the whole catalogue by default),
    `chunkcost.ts:26`, `coplanar.ts:328` and `:490` (its "one of each style" claim and its roads by
    journey minute become catalogue cities and world road ids), `roadside.ts:84`, `traffic.ts:57`
    (and its unexplained `new Journey` at `:20`), `junctions.ts:31` (each case becomes a city id and
    a point) and `exits.ts:35` (every catalogue city with an interchange). `roadside.ts` builds each
    road from a two-visit spec, as commit 15 does, so the freeway way-ins keep their `toFreeway`
    roads. Each sweep is accepted when it covers the same cities or roads as before, compared by its
    summary line.
    1. As built: each sweep names the catalogue cities or world roads its seeds once reached, or
       loops the whole catalogue where that costs little more (`sites.ts`, `signalposts.ts`'s still
       part, `doors.ts` and `exits.ts`). A drive on one world road is built by `worldDrive` in
       `tools/run/drive.ts` from a two-visit spec, which `drivespec.ts` shares; it takes the visit the
       drive leaves, which dresses the road's scenery, and both cities' season.
    2. The wider sweeps found defects the seeds never reached. `doors.ts` leaves out the ten
       catalogue cities whose files lack doors it requires (section 9, "Deferred", item 8), and
       `coplanar.ts` builds r73 in winter, as seed 1 once drove it, because its pond lays two lily pads
       flush in the other seasons (item 9).
14. **Write the feature runs as scenarios with pinned stops** (eight files). `crewmotion.ts:35`,
    `cargoplace.ts:46`, `jackplan.ts:117`, `swap.ts:20` (its precondition guard becomes unnecessary),
    `dockdoor.ts:20` and `ramp.ts:20` (scenarios only, decided on 2026-12-06: one kerb stop with a walk
    ramp and a hand-truck load for each truck model that has a ramp, its seed runs and its
    minutes-and-env arguments removed) pick situations by seed and minute today; each becomes a scenario
    whose stops are written down, kept in its test file by commit 12's rule. Runs that go 80 to 90
    minutes in drop to a few minutes. `offtrack.ts`'s uncovered case (`offtrack.ts:8-10`, a kerb stop
    just short of a right turn) is written as pinned stops, and its "Not covered here" note, which
    points at the `DEBUG_CARGO` sweeps, is replaced. `trailer.ts:169`, `tractorturns.ts:54` and
    `offtrack.ts:21` already use specs and stay in their test files unchanged. `truck.ts`'s named
    moments (seed 7 at 8.9 minutes, seed 11 at 9.97) become scenarios; its 15-seed run stays a sweep.
    Each test's assertions pass on its written scenario, with a precondition guard where commit 12's
    rule applies.
    1. As built: each case is one batch of stops the journey once planned, captured with the visit
       it was in and played as the first visit of a journey through as many stops as the batch makes
       (`StopWatch`, `tools/run/stops.ts`). The batches were chosen from the stops the old runs
       played, one for each kind of stop a test is about: for `crewmotion.ts`, each truck, tool,
       dock or kerb and pickup or drop the runs had, with tires and the walk ramp's pallet jack added.
       Several old header claims no longer held (no pallet jack in seeds 3 and 4, no Christmas trees
       or pipe in `cargoplace.ts`'s runs, seed 16's swap into a box truck), so the headers name what
       the cases now hold.
    2. `crewmotion.ts` runs in seconds. `truck.ts`'s two moments are seeds 7's and 11's first visits
       written down, played beside its sweep. `offtrack.ts`'s case is a Puget Point visit in a
       tractor whose kerb drop at Old Town Grocery pulls away into a right turn 20 m on; no catalogue
       city cut a corner in 25 minutes of tractor pallets.
15. **Move the tools off seeds** (about 60 lines). The drive viewer's `DV_DRIVES`
    (`tools/view/drive.ts:45`, `:83-88`) and `presets-drive.ts:7, 45-48` take a world road id, a
    drive seed and a direction. Each drive is built from a two-visit spec, visit 0's city and visit
    1's `arriveBy` road, so `roadInputs` supplies the freeway, the curves and the climates.
    `dvWorldRoad` (`tools/view/drive.ts:67-81`) cannot serve as it stands: it builds every drive with
    `toFreeway: false`, `fromCurve: null`, summer climates and `driveSeed: 1`, so the `fwsign` shots on
    drive C (`presets-drive.ts:40, 89`) would lose the freeway, which is drawn only when `toFreeway` is
    set (`country.ts:752`), and every preset would move from autumn to summer.
    `tools/citymap.ts:12-17` takes city ids. The drive presets are re-rendered and shown, as any
    visual change is, and the viewer presets must open the same drives as before.
    1. As built: the drives could not stay the same. Seed 1's journey had moved since the presets
       were written, so drives C and D and two of the four bridge minutes no longer fell on a drive,
       and drive B's road had no road works or rail crossing. Each drive letter now names a world
       road and a direction chosen for the pieces its shots use (`DV_DRIVES`), and the bridge shots
       name four roads with a covered bridge. Every drive is built by `worldDrive`
       (`tools/run/drive.ts`), in autumn and clear weather unless the view sets `SEASON`, so `road=`
       shots moved from summer to autumn. Drives F and G, which no preset used, are gone.
    2. `make citymap` takes catalogue city ids in `CITIES` and draws every catalogue city when none
       is named, one `<city id>.png` each.

## 5. The scrub set and the tests that keep their seeds

### 5.1 The scrub set

The scrub set ends as five run-spec lines naming scenarios in `src/scenarios.ts`.

1. Case 1 is `{ seed: 659803215, visits: { 0: { hour: 12, season: "autumn", weather: "clear" } },
   start: { at: 0 } }`. It starts at journey time 0, so it needs no capture.
2. Case 2 is the hand-written swap visit (commit 5).
3. Case 3 is two visits captured from seed 659803215, from 1642 s into visit 0, with a pinned start
   frame at 1640 s (commit 9). It is the one case whose start depends on visit 0's history.
4. Case 4 is `storybook-fizzlebury` with `cargo: "knitwear"`, summer, clear, hour 13.
5. Case 5 is `popup-storybrook`, summer, clear, hour 13, started so the truck drives from about 12 s
   to 28 s.

Every case also gets a fixed `clock`, because the sun's path (`atmosphere.ts:254`), the season of any
unspecified visit (`climate.ts:24`) and the preview's day seed all follow the date, which `DEBUG_HOUR`
never covered. The clocks arrive with `scenario.clock` (commit 8, item 3).

### 5.2 Tests that keep their seeds

The other tests that name cases by seed move off seeds in commits 11 to 15: the themed-city scans,
the regression cases, the catalogue sweeps, the feature runs and the tools. The variety sweeps keep
their seeds, because ranging over seeds is what they test: `test/crossings.ts`, `test/kerb.ts`,
`test/spawns.ts`, `test/slices.ts`, `test/elevated.ts`, `test/journey.ts`, `test/walks.ts`,
`test/world.ts`, `test/storybook.ts`, `test/truck.ts`'s 15-seed run, `test/signalposts.ts`'s driven
part, and the seed-independence tests `test/visitspec.ts` and
`test/scenarios.ts`.

## 6. Decisions

The user settled each of these on 2026-12-06. Each item records the choice and, where the user chose
the larger design, what the alternative would have saved.

1. **Decided on 2026-12-06: the seed-named regression tests, feature runs, catalogue sweeps and tools
   are migrated too** (commits 12 to 15). The alternative was to leave them on their seeds, which would
   have saved about 27 files of churn, the recaptures and a precondition guard per case.
2. **Decided on 2026-12-06: pinned start frames are built now** (commit 9, section 2.8, "Starts and
   capture"). The alternative was to defer them until a case needed one, which would have saved the
   frame start, the fingerprint, the recapture command and the round-trip test.
3. **Decided on 2026-12-06: `DEBUG_STYLE` goes, and scenarios name cities.** This removes
   `debugWay`, its invented roads and `WorldRoad.map`. Five styles have one catalogue city each, so
   naming the city is naming the style. You give up "a whole journey of this style picked by seed"; a
   multi-city style needs its cities listed.
4. **Decided on 2026-12-06: `DEBUG_LAYOUT`, `DEBUG_ONEWAY` and `DEBUG_EXIT` are deleted.** They force
   layouts no catalogue city has, which is outside normal play. Exits are tested on catalogue cities
   of each kind. You give up drafting a city with a forced layout; if wanted, a `GeneratedPlan` option
   fed by a `draftcities` argument replaces it.
5. **Decided on 2026-12-06: the scenario has no `every` field.** A climate or hour applies only to
   visits a scenario gives, and a scenario that crosses a hand-over gives both visits. This removes a
   merge step in `VisitPlan`. It also removes the risk that a scenario with only `every` set would count
   as "visits given" and replay from journey time 0 (`main.ts:701`). You give up setting one climate for
   an entire journey in one word. Snow lying in clear weather now needs `snow: true`, where
   `DEBUG_CLIMATE` laid it in any winter city that was not mild.
6. **Decided on 2026-12-06: a `DriveSpec` sets a drive's events** (section 2.9, "The placement API",
   item 5). The alternative was to choose drive events only by picking a road that has them, which would
   have saved the map copy, the placement checks and the guards.
7. **Decided on 2026-12-06: pedestrians are placed now, with scripted crossings** (section 2.9, "The
   placement API", item 2, entry 3). The alternative was to wait until a case needed them, which would
   have saved the crowd's split, the script fields and the despawn exemption.
8. **Decided on 2026-12-06: the run spec drops "seed plus start time, no visits".** Today
   `DEBUG_SKIP_MINUTES` alone jumps to the planned city at that time. Every run is a scenario;
   `new Journey(cfg, t, ...)` stays for tests. You give up browsing a seeded journey by minute without
   capturing it first.
9. **Decided on 2026-12-06: `DEBUG_HOUR`'s frozen clock becomes a running one.** `VisitSpec.hour`
   sets the hour at the visit's arrival and the clock runs on (`main.ts:782`). This removes the
   override at the top of `Atmosphere.hourAt`. Over a scrub case's 20-160 s the clock moves under 3
   minutes and stays deterministic. You give up a held hour for long renders. A follow-on decision on
   2026-12-06 made the scenario's `hour` the hour at its start moment, solved by repeated probes for
   a stop start (section 2.5.1, "The hour at the start"); `VisitSpec.hour` stays the hour at arrival.
10. **Decided on 2026-12-06: `DEBUG_CLOWN_AFTER` is deleted.** Clown renders start just before a
    jam's 30 s mark and keep the real timing the director's jam beats are shot on. The alternative was
    a `Clowns` constructor option of about 10 lines that only tests would have used. You give up a
    quicker clown render.

## 7. Behaviour changes on the board

The board's behaviour does not change. Commit 2 moves the hour into the journey with the same
formula, and its early-frame diff checks the board's first frames. Commit 1's drive key equals the
visit's position for every drawn visit.

## 8. Risks

1. **Draw order.** Splitting `spawn` into draw and place must keep every `r()` call in place, or every
   seed-named test silently stops covering its situation. The seed-named tests run unchanged as the
   check, plus an early-frame diff of a scrub render.
2. **The builder move.** Commit 7 moves about 900 lines of closures. The scrub check and early-frame
   diffs guard it; later frames do not, because renders of identical builds diverge after about 5
   minutes of scene time. Commit 7 changes no behaviour, so any difference in its diffs is a defect.
3. **Moving stop times.** Commit 2 changes the hour the headless `stopTime` sees. That is the fix, but
   it can move named scenarios' starts and the times in `scrub.txt`'s comments.
4. **Scenario upkeep.** Specs name city ids, road ids and site names. A relot or catalogue edit breaks
   them loudly, since `siteAt` throws, and each catalogue edit then needs scenario upkeep.
5. **Shared scrub machinery.** Changing `scene.mk` must leave `scrub-if` skipping a scene without
   `scrub.txt`.
6. **Mislabelled cases.** Some regression cases play a different city from their label (commit 1, item
   2). Capturing from the label would quietly change what a case covers, so commit 12 captures the city
   commit 1's probe recorded.
7. **Traffic drift in captured cases.** A captured spec pins the city, stops and seeds, but its traffic
   is still drawn from the dressing seed, so a change to traffic code can move a regression case as a
   seed would. The precondition guards turn that into a loud failure, and the case is then pinned
   (section 2.8, "Starts and capture", last paragraph).
8. **Stale frames.** A pinned frame is tied to the city file's topology, the save format and the
   contents around it. The fingerprint catches topology edits and `test/frames.ts` catches format
   changes, but an edit to a city's contents or a road leaves a frame loadable while its situation
   drifts. The `expect` on each pinned scenario reduces that risk without removing it.
9. **Stored geometry in a frame.** A frame stores the geometry the truck's route was built with: the
   dock geometry (`route.dock`, `dockExit.geom`) and the garage way out (`route.garageOut`). A code
   change to that geometry shows only after the truck leaves the stop or the garage the frame holds.
10. **Workflow churn.** The README has 10 `make debug` recipes and 9 `DEBUG_VIEW` mentions, and both
    the README and habits change to the run spec.

## 9. Deferred

These wait until a test or render asks for them.

1. Traffic placement. It would split `Traffic.spawn` (`traffic.ts:185-245`) into draws,
   `fits(route, kind, opts)` and `place(car)`, keeping every `r()` call in today's order, and add a
   `stand` flag folded into the `clownHold` branch (`traffic.ts:181`) for a jam on demand. Cast cars
   with pinned moves and named junctions ("Pine Ave & 3rd St") come with it. About one junction in
   five shares its pair of street names in its city, so names fall back to node keys, as site names
   fall back to block keys in `Journey.siteAt` (`journey.ts:646-658`).
2. The `passing.ts` cases that its header (`passing.ts:30-33`) says no longer arise even with their
   fix off, to be written again with traffic placement. Seed 4's city 5 (`zoneStop`) and seed 5's city
   5 (`holdTurn`) are dropped from the test in commit 12. The hatch and ice cream van fixes in seed
   3442198800's city 2 stay unguarded, while that captured case still covers the bus `tail` fix.
3. An `ambient` density per system on `VisitSpec`, to turn other street life off around a cast.
4. Event-relative starts such as "the first honk" or "arrived in city 1"; `start.at` covers today's
   cases.
5. A decider interface for a dispatch-only game. The draw-then-place split and constructor options
   leave room for it.
6. The other module globals that tests set (`FIG_STYLE`, `DOOR_CLASHES`, `CONTENTS`) and the render
   singletons. They are presentation state, and one presentation runs per process.
7. The regression cases dropped in commit 12 because their situation no longer arises, to be
   written again with traffic placement: `gridlock.ts`'s seed 2539665337 cities 9 and 4, seed
   3442198800 cities 66, 58, 59 and 60, seed 11 cities 19 and 10 and seed 7 city 7;
   `sideswipe.ts`'s seed 11 city 5, seed 7 city 20 and seed 1399257032 city 0; `deadline.ts`'s seed 3
   city 3 and seed 500 city 11; `roadstops.ts`'s seed 500 city 2; and both of `vanish.ts`'s
   incidents.
8. Ten catalogue cities had kerb facility sides with no front door, which `doors.ts` found once it
   swept the catalogue in commit 13. `make redoor` (`tools/redoor.ts`) redrew the blocks whose buildings could be drawn
   with a door, and the Main Street towns' squares hold no stop (`facilities.ts` onTownSquare), so
   six of the ten cities pass. A block now needs a door on one side only, since the truck stops
   along a side with a door when it can reach one (`journey.ts` kerb stop goals), and a block with
   only paving, lamps and trees holds no stop (`facilities.ts` holdsNoStop). Three more cities pass
   with those rules. Storybrook remains, and `doors.ts` leaves it out until then: its 33 blocks
   have a park centre, whose rows hold park lots with no doors, or are a park facility with no
   building at all.
