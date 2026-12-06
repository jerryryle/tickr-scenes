// Test: a visit spec's drive spec (visits.ts DriveSpec, country.ts editDrive) sets the events of the
// drive out of the visit. Each kind it adds is put on a road with the map's own pieces of those kinds
// dropped, at the first place along the drive (in 50 m steps) where the drafter's rules allow it, and
// the drive must then do what that kind does: the truck stops for a herd, a rail crossing and an open
// weigh station, keeps to the work zone's speed through it, and passes a tractor. The test also checks
// that `drop: "all"` leaves none of the kinds, that given oncoming cars replace the drawn ones, and
// that a misplaced piece and a weigh station opened where there is none each throw.
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { CountryRoad, editDrive, ZONE_V } from "../src/country.ts";
import type { AddKind, DriveSpec } from "../src/visits.ts";
import { roadMapOf } from "../src/roadmap.ts";
import { WORLD_ROADS } from "../src/world-roads.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";

const proc = (globalThis as any).process;
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const KINDS: AddKind[] = ["cattle", "tractor", "construction", "weigh", "rail"];
const errs: string[] = [];
const err = (m: string) => errs.push(m);

// The drive out of a first visit to `from`, to the road's other city by road `id`, with `spec` set on
// it: the road as the journey builds it, with its motion from a standing start.
function drive(id: string, back: boolean, spec: DriveSpec): CountryRoad {
  const r = WORLD_ROADS.find((x) => x.id === id)!, from = back ? r.b.city : r.a.city, to = back ? r.a.city : r.b.city;
  const j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: { city: from, season: "autumn", weather: "clear", driveOut: spec }, 1: { city: to, arriveBy: id } }, probes });
  const road = j.makeExitRoad(0, j.visits.of(1).arrive.out, 0, "box16");
  road.setMotion(road.fitDuration(road.plannedSeconds, 0, 0), 0, 0);
  return road;
}
// The first place along road `id`'s drive where a `kind` fits.
function fit(id: string, back: boolean, kind: AddKind): number {
  const r = WORLD_ROADS.find((x) => x.id === id)!, L = roadMapOf(r).length;
  for (let at = 0; at < L; at += 50) {
    try { editDrive(roadMapOf(r), { drop: "all", add: [{ kind, at }] }, back); return at; } catch { /* (not here) */ }
  }
  throw new Error(`no place for a ${kind} on ${id}`);
}
const thrown = (f: () => unknown) => { try { f(); return ""; } catch (e) { return (e as Error).message; } };

// Each kind on a road it fits on (test/scenarios.ts --roads lists a city's roads).
const CASES: [AddKind, string, boolean][] = [["cattle", "r16", false], ["tractor", "r29", false], ["construction", "r1", false], ["weigh", "r1", false], ["rail", "r1", false]];
for (const [kind, id, back] of CASES) {
  const at = fit(id, back, kind), road = drive(id, back, { drop: "all", add: [{ kind, at }], weigh: kind === "weigh" ? "open" : undefined });
  const own = road.pieces.filter((p) => !p.away && KINDS.includes(p.kind as AddKind));
  if (own.length !== 1 || own[0].kind !== kind || Math.abs(own[0].s - at) > 1e-6) { err(`${kind} on ${id}: the drive's pieces are ${own.map((p) => `${p.kind}@${p.s}`).join(", ")}`); continue; }
  const stops = road.stops.map((s) => s.kind);
  let what = "";
  if (kind === "cattle" || kind === "rail" || kind === "weigh") {
    if (!stops.includes(kind)) err(`${kind} on ${id}: the truck does not stop for it (its stops: ${stops.join(", ") || "none"})`);
    if (kind === "weigh" && !road.weighOpen) err(`weigh on ${id}: the weigh station is not open`);
    what = `the truck stops for it`;
  } else if (kind === "construction") {
    let vmax = 0, n = 0;   // (The braking curve lands a little over ZONE_V at the zone's start: 12.06 m/s on r1.)
    for (let t = 0; t < road.plannedSeconds; t += 0.1) { const s = road.sAt(t); if (s > at + 60 && s < at + own[0].len - 80) { vmax = Math.max(vmax, road.vAt(t)); n++; } }
    if (!n || vmax > ZONE_V + 0.1) err(`construction on ${id}: ${n ? `${vmax.toFixed(2)} m/s through the zone` : "the truck never passes the zone"}`);
    what = `at most ${vmax.toFixed(1)} m/s through the zone`;
  } else {
    const T = road.tractorRun;
    if (!T || T.pass0 < 0) err(`tractor on ${id}: the truck does not pass it`);
    what = `passed from ${T?.pass0.toFixed(0)} m to ${T?.pass1.toFixed(0)} m along`;
  }
  console.log(`ok   ${kind} on ${id} at ${at} m: ${what}`);
}

// Dropping every kind from a road that has some.
{
  const before = drive("r32", false, {}).pieces.filter((p) => KINDS.includes(p.kind as AddKind)).length;
  const after = drive("r32", false, { drop: "all" }).pieces.filter((p) => KINDS.includes(p.kind as AddKind)).length;
  if (!before || after) err(`r32: ${before} of the kinds before drop "all", ${after} after`);
  console.log(`ok   r32: drop "all" leaves none of its ${before}`);
}
// Oncoming cars given, and none.
{
  const given = drive("r1", false, { oncoming: [30, 75.5] }).meetings, none = drive("r1", false, { oncoming: "none" }).meetings;
  if (given.join() !== "30,75.5" || none.length) err(`r1: oncoming cars met at ${given.join(", ")} given 30 and 75.5, and ${none.length} given none`);
  console.log("ok   r1: oncoming cars as given");
}
// What throws: a herd too near the city, and a weigh station opened where none is.
{
  const near = thrown(() => editDrive(roadMapOf(WORLD_ROADS.find((x) => x.id === "r16")!), { add: [{ kind: "cattle", at: 100 }] }, false));
  if (!/does not lie between/.test(near)) err(`r16: a herd 100 m out ${near ? `threw "${near}"` : "did not throw"}`);
  const shut = thrown(() => drive("r1", false, { drop: "all", weigh: "open" }));
  if (!/no weigh station/.test(shut)) err(`r1: opening a weigh station with none ${shut ? `threw "${shut}"` : "did not throw"}`);
  console.log("ok   misplaced pieces throw");
}
if (errs.length) { console.error(errs.map((e) => `FAIL ${e}`).join("\n")); proc.exit(1); }
