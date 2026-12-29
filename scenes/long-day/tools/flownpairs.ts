// The legs a truck can be asked to fly in Overpost: from every way it can come to
// stand at each of a sample of its stops, by the ramp, the tube or the dock, to every other of them by each,
// and out of town. It plans each as the journey does (journey.ts routeTo), and measures how much longer it is
// than the shortest way there with no climb to make and nothing hanging over the streets.
import { Journey } from "../src/journey.ts";
import type { Stop } from "../src/journey.ts";
import type { FlownTown } from "../src/flight.ts";
import type { Path } from "../src/route.ts";
import { newJourney } from "../src/simrun.ts";
import { flownSetup } from "./flownplay.ts";
import { overpostVisits } from "./overpostvisits.ts";
import type { TruckModel } from "../src/truckspec.ts";

export interface FlownLeg { from: string; to: string; m: number; s: number; plain: number; plainS: number; dy: number; swoop: boolean }
// About how long a truck takes to drive path P, with nothing in its way: pulling away and braking at 1.5 m/s^2.
function driveTime(P: Path, stops: boolean): number {
  let v = 0, s = P.dockOut, t = 0;
  while (s < P.length - 0.1 && t < 600) {
    v = Math.max(0.3, Math.min(v + 0.15, 11, P.speedLimit(s, 1.5), stops ? Math.sqrt(3 * (P.length - s)) : 11));
    s += v * 0.1; t += 0.1;
  }
  return t;
}
export function flownLegs(truck: TruckModel, sample: number, fail: (m: string) => void): FlownLeg[] {
  const { journey: j } = newJourney(flownSetup(overpostVisits({ jobs: 1, truck })), 0), J = j as any, legs: FlownLeg[] = [];
  for (let k = 0; k < 9000 && (j.country || j.st.city < 1); k++) j.step();
  const F = j.plan.flown!, plainTown: FlownTown = { ...F, grade: 1e6, hanging: [] }, keep = structuredClone(j.st);
  const stops: { name: string; stop: Stop }[] = [{ name: "out", stop: { kind: "depart", site: null, job: -1, cargo: "", units: 0 } }];
  // (The sample: the works with the dock, and every so many of the rest.)
  const all = j.sites, every = all.length / sample, some = new Set(Array.from({ length: sample }, (_, i) => all[Math.floor((i + 0.5) * every)])), hall = all.find((q) => j.isDockStop({ kind: "drop", site: q, job: 1, cargo: "parcels", units: 1 } as Stop));
  if (hall) some.add(hall);
  for (const site of some) for (const by of ["ramp", "tube"] as const) {
    const stop: Stop = { kind: "drop", site, job: 1, cargo: "parcels", units: 1, by };
    if (by === "tube" && j.isDockStop(stop)) continue;
    stops.push({ name: `${site.bx},${site.bz} ${j.isDockStop(stop) ? "dock" : by}`, stop });
  }
  // (Where it can stand, and how it leaves there, each once: found from the way in, on from stop to stop.)
  interface Stand { name: string; at: Journey["st"]["at"]; level: number; hover?: number; exit: unknown }
  const first: Stand = { name: "in", at: keep.at, level: F.lanes, exit: null }, stands: Stand[] = [first], known = new Set<string>();
  const plan = (from: Stand, stop: Stop): Path => {
    Object.assign(j.st, structuredClone(keep), { at: from.at, level: from.level, hover: from.hover, dockExit: from.exit, stops: [stop] });
    J.routeTo(stop);
    return j.path!;
  };
  const file = J.plan.file;
  for (let i = 0; i < stands.length; i++) for (const { name, stop } of stops) {
    const from = stands[i];
    if (name.split(" ")[0] === from.name.split(" ")[0]) continue;
    file.flown = plainTown;
    let P = plan(from, stop); const plain = P.length, plainS = driveTime(P, stop.kind !== "depart");
    file.flown = F;
    try { P = plan(from, stop); } catch (e) { fail(`${truck} ${from.name} -> ${name}: ${(e as Error).message}`); continue; }
    const c = P.route.climb!, to = P.yAt(P.length);
    legs.push({ from: from.name, to: name, m: P.length, s: driveTime(P, stop.kind !== "depart"), plain, plainS, dy: to - c.y0, swoop: !!c.then });
    if (stop.kind === "depart") continue;
    J.st.s = J.st.stopS; J.st.mode = "dwell";
    const key = `${name} ${P.endEdge}`;
    if (known.has(key)) continue;
    known.add(key);
    // (Out of a dock: from its bay, as the journey leaves one.)
    const dock = j.dockPlan(stop);
    if (dock) stands.push({ name, at: { d: dock.face, before: j.plan.graph.faceLen(dock.face) - (dock.pa + dock.R) }, level: j.st.level!, exit: { geom: dock.geom, s: dock.trail } });
    else { J.arriveAtEnd(); stands.push({ name, at: { ...j.st.at }, level: j.st.level!, hover: j.st.hover, exit: null }); }
  }
  return legs;
}
