// Test: a car a visit casts (visits.ts CarCast, traffic.ts Traffic.castCar). In Grand Central, on
// the way the truck takes to its dock along 38th St:
// 1. A sedan cast to come west along 38th St into its junction with Bryant Ave, turn left there
//    and right at the next junction must be placed once the crowd's focus comes near and take those
//    two turns, reaching the junction of 39th St and Harrison Ave.
// 2. A sedan cast to stand on the truck's way short of Octavia Ave must stand where it was placed,
//    hold the truck up behind it, and be carried off by the clowns (clowns.ts): a jam on demand.
// 3. Each of these must throw: an unknown kind, a kind that does not drive in the town, an unknown
//    junction, a name two junctions share, junctions with no street between them, a move with no
//    way there, and a place further short of the junction than the street is long.
// And junction names (CityGraph junctionName) and node keys both name a junction (Journey.nodeAt).
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, pavementObstacles, parkedObstacles } from "../src/city.ts";
import { SCENARIOS } from "../src/scenarios.ts";
import type { CarCast } from "../src/visits.ts";

const proc = (globalThis as any).process;
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const errs: string[] = [];
type CastCar = Traffic["cars"][number] & { stand?: boolean; way?: number[] };
function run(cast: CarCast[]) {
  const traffic = new Traffic(), j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: { ...SCENARIOS["mattress-dock-pickup"].visits![0], cast } }, probes });
  j.attachLife(new StreetLife(traffic, new Crowd(probes), new Blimp()));
  return { j, cars: () => traffic.cars as CastCar[] };
}
const key = (j: Journey, n: number) => `${j.plan.graph.nodes[n].kx},${j.plan.graph.nodes[n].kz}`;

{
  const { j, cars } = run([{ car: "sedan", at: "Bryant Ave & 38th St", from: "38th St & Fillmore Ave", moves: ["L", "R"] }]);
  const G = j.plan.graph, nodes: string[] = [];
  let placed = -1, id = -1;
  while (j.st.simTime < 200 && nodes.length < 3) {
    j.step();
    const c = cars().find((o) => o.way);
    if (!c) { if (placed >= 0) break; continue; }
    if (placed < 0) { placed = j.st.simTime; id = c.id; }
    const to = key(j, G.dedgeTo(c.path.route.edges[0]));
    if (nodes[nodes.length - 1] !== to) nodes.push(to);
  }
  const want = ["-3,-10", "-4,-10"];
  if (placed < 0) errs.push("the turning sedan was never placed");
  else if (nodes[0] !== want[0] || nodes[1] !== want[1]) errs.push(`the turning sedan (car ${id}) went on to ${nodes.join(", ")}, not ${want.join(", ")}`);
  console.log(`carcast: the turning sedan placed at ${placed.toFixed(1)} s, went on to ${nodes.join(", ")}`);
}
{
  const { j, cars } = run([{ car: "sedan", at: "38th St & Octavia Ave", from: "-2,-11", stand: true }]);
  let placed = -1, held = -1, gone = -1, moved = 0, stood = 0, x0 = 0, z0 = 0;
  while (j.st.simTime < 300 && gone < 0) {
    j.step();
    const t = j.st.simTime, c = cars().find((o) => o.stand);
    if (c && placed < 0) { placed = t; x0 = c.x; z0 = c.z; }
    if (c) { moved = Math.max(moved, Math.hypot(c.x - x0, c.z - z0)); if (c.clownHold && held < 0) held = t; if (j.st.mode === "drive" && j.st.v < 0.05 && Math.hypot(j.pose.x - c.x, j.pose.z - c.z) < 30) stood += 0.1; }
    else if (placed >= 0) gone = t;
  }
  if (placed < 0) errs.push("the standing sedan was never placed");
  if (moved > 0.01) errs.push(`the standing sedan moved ${moved.toFixed(2)} m`);
  if (stood < 30) errs.push(`the truck stood behind the standing sedan only ${stood.toFixed(1)} s`);
  if (held < 0 || gone < 0) errs.push(`the clowns ${held < 0 ? "never came for" : "never carried off"} the standing sedan`);
  console.log(`carcast: the standing sedan placed at ${placed.toFixed(1)} s, the truck stood behind it ${stood.toFixed(1)} s, the clowns held it at ${held.toFixed(1)} s and carried it off at ${gone.toFixed(1)} s`);
}
{
  const G = run([]).j.plan.graph, count = new Map<string, number>();
  for (let n = 0; n < G.nodes.length; n++) { const s = G.junctionName(n); if (s) count.set(s, (count.get(s) ?? 0) + 1); }
  const shared = [...count].find(([, k]) => k > 1)![0];
  const thrown = (e: CarCast) => {
    const { j } = run([{ when: { near: 1e6 }, ...e }]);
    try { for (let k = 0; k < 20; k++) j.step(); return ""; } catch (x) { return (x as Error).message; }
  };
  const base: CarCast = { car: "sedan", at: "Bryant Ave & 38th St", from: "38th St & Fillmore Ave" };
  const cases: [string, CarCast, RegExp][] = [
    ["an unknown kind", { ...base, car: "hovercraft" }, /no such kind/],
    ["a paper car in Grand Central", { ...base, car: "pcarSedan" }, /none drives/],
    ["an unknown junction", { ...base, at: "Nowhere St & Elm Ave" }, /no junction/],
    [`a name two junctions share ("${shared}")`, { ...base, at: shared }, /give one by its key/],
    ["junctions with no street between them", { ...base, from: "38th St & Oak Ave" }, /no street from/],
    ["a move with no way", { ...base, moves: ["R"] }, /no way R/],
    ["a place further off than the street is long", { ...base, before: 500 }, /m short of/],
  ];
  for (const [what, e, re] of cases) { const m = thrown(e); if (!re.test(m)) errs.push(`${what}: ${m ? `threw "${m}"` : "did not throw"}`); }
}
if (errs.length) { console.error(errs.map((e) => `FAIL ${e}`).join("\n")); proc.exit(1); }
