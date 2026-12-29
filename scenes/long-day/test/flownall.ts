// Test: in Overpost there is a way from every place a truck can stand at a stop, by the ramp, the tube and the dock,
// to every other stop, by each, and out of town, and to and from every depot, for a swap with every other truck. It prints how many legs it planned between each pair of levels, and
// how many had no way, which must be none. Run after a change to the town's levels, doors or tubes. It takes long, so it can
// be shared out: args are the truck (box26), which share this is (0) and of how many (200). A share is legs taken at random
// from all of them. A fourth argument, "gates" or "swaps", takes only the legs that come in or go out by one of the five roads,
// or that go to or from a depot.
import { RENTAL_LOTS } from "../src/facilities.ts";
import { stopGoals } from "../src/journey.ts";
import type { Stop } from "../src/journey.ts";
import { newJourney } from "../src/simrun.ts";
import { SPECS } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { flownSetup } from "../tools/flownplay.ts";
import { flownStands } from "../tools/flownstands.ts";
import { overpostVisits } from "../tools/overpostvisits.ts";
import { hash3 } from "../src/rng.ts";
import { HOVER } from "../src/flight.ts";

(function flownAll() {
  const node = (globalThis as any).process, truck = (node.argv[2] ?? "box26") as TruckModel, share = Number(node.argv[3] ?? 0), shares = Number(node.argv[4] ?? 200), only = node.argv[5];
  const { journey: j } = newJourney(flownSetup(overpostVisits({ jobs: 1, truck })), 0), J = j as any;
  for (let k = 0; k < 9000 && (j.country || j.st.city < 1); k++) j.step();
  const T = j.plan.flown!, G = j.plan.graph, keep = structuredClone(j.st);
  const drop = (site: unknown, by: "ramp" | "tube") => ({ kind: "drop", site, job: 1, cargo: "parcels", units: 1, by }) as Stop;
  const gates = G.gates.filter((g) => !!g).map((g) => g!.street * 2 + (g!.out === 1 ? 0 : 1)), leaves = J.leaveOf.bind(J); let gate = 0;
  J.leaveOf = (c: number) => ({ ...leaves(c), out: gate });
  const stops: { level: number; id: number; gate?: number; swap?: boolean; stop: Stop }[] = gates.map((_, i) => ({ level: T.lanes, id: -1 - i, gate: i, stop: { kind: "depart", site: null, job: -1, cargo: "", units: 0 } }));
  const stands: { level: number; id: number; at: unknown; hover?: number; swap?: boolean; exit: unknown }[] = gates.map((d, i) => ({ level: T.lanes, id: -1 - i, at: { ...keep.at, d: d ^ 1 }, exit: null }));
  const serves = new Set<string>(J.deliverableOf(j.plan).keys.map(String)), site = new Map(j.sites.filter((s) => serves.has(`${s.bx},${s.bz}`)).map((s) => [j.plan.blockOf(s.bx, s.bz)!.id, s]));
  for (const [id, s] of site) for (const by of ["ramp", "tube"] as const) {
    const stop = drop(s, by), dock = j.dockPlan(stop), level = T.lanes + T.levels[id];
    if (by === "tube" && (dock || !J.tubeStop(s))) continue;
    stops.push({ level: level + (by === "tube" ? HOVER : 0), id, stop });
    if (dock) stands.push({ level, id, at: { d: dock.face, before: G.faceLen(dock.face) - (dock.pa + dock.R) }, exit: { geom: dock.geom, s: dock.trail } });
  }
  // (Swapped at a depot, the truck stands where the spare did, a truck's length on from where the old one drew up.)
  for (const [id, s] of site) if (RENTAL_LOTS.includes(s.fac)) {
    const level = T.lanes + T.levels[id];
    for (const m of (Object.keys(SPECS) as TruckModel[]).filter((m) => m !== truck)) stops.push({ level, id, swap: true, stop: { kind: "swap", site: s, job: 1, cargo: "", units: 0, truck: m } });
    for (const g of stopGoals(j.plan, null, s.bx, s.bz, "swap", truck).goals) if (T.ramps!.includes(g.d)) stands.push({ level, id, swap: true, at: { d: g.d, before: G.streets[g.d >> 1].len - g.after }, exit: null });
  }
  for (const over of [false, true]) for (const s of flownStands(j.plan, truck, over)) if (site.has(s.block) && (over ? T.stops! : T.ramps!).includes(s.d) && !j.dockPlan(drop(site.get(s.block), "ramp"))) {
    stands.push({ level: T.lanes + T.levels[s.block] + (over ? HOVER : 0), id: s.block, at: { d: s.d, before: G.streets[s.d >> 1].len - s.after }, hover: over ? HOVER : 0, exit: null });
  }
  const count = new Map<string, [number, number]>(), bad: string[] = []; let legs = 0;
  let most = 0, all = 0; const t0 = performance.now();
  for (let i = 0; i < stands.length; i++) for (const [q, { level, id, gate: g, swap, stop }] of stops.entries()) {
    const from = stands[i];
    if (id === from.id || only === "gates" && id >= 0 && from.id >= 0 || only === "swaps" && !swap && !from.swap) continue;
    gate = g ?? 0;
    all++;
    if (Math.floor(hash3(i, q, 0x1f7) * shares) !== share) continue;
    Object.assign(j.st, structuredClone(keep), { at: from.at, level: from.level, hover: from.hover, dockExit: from.exit, stops: [stop] });
    const k = `${from.level - T.lanes} to ${level - T.lanes}`, n = count.get(k) ?? [0, 0]; count.set(k, n); n[0]++; legs++;
    let why = ""; const t1 = performance.now();
    try { J.routeTo(stop); if (j.st.stops[0] !== stop) why = "no route"; } catch (e) { why = (e as Error).message; }
    most = Math.max(most, performance.now() - t1);
    if (why) { n[1]++; bad.push(`block ${from.id} at ${from.level} m, street ${(from.at as { d: number }).d} -> block ${id} at ${level} m${swap ? `, for a ${stop.truck}` : ""}: ${why}`); }
  }
  console.log(`${truck}, share ${share} of ${shares}: ${stands.length} places to stand, ${stops.length} stops; ${legs} of the ${all} legs, ${bad.length} with no way; ${((performance.now() - t0) / legs).toFixed(1)} ms a leg, at most ${most.toFixed(0)}`);
  console.log(JSON.stringify([...count].sort()));
  for (const b of bad.slice(0, 12)) console.log(b);
  if (bad.length) node.exit(1);
})();
