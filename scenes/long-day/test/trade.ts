// Test: every city takes every other city's exports, whether or not a country road joins the two now, since the
// roads (world-roads.ts) may change. The exports are what each themed style sends on (citytheme.ts CityTheme.freight).
// 1. In every catalogue city, a truck arriving with each export has a place there to drop it.
// 2. Between every two themed styles, both ways, a journey fetches one of the first's exports as the city before's last
//    pickup, or arrives with it aboard, and drops it in the second.
// 3. Every city that is not themed has a source of each good that each themed style is brought.
// Args (optional): the seed of the journeys in 2 (default 2).
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { STYLES, THEMED } from "../src/styles.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { facilityAt } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { waysFrom } from "../src/visits.ts";
import { catalogue } from "../src/world.ts";

const proc = (globalThis as any).process, seed = Number(proc.argv[2] ?? 2), fails: string[] = [];
const cities = catalogue(), themeOf = (F: (typeof cities)[number]) => STYLES[F.style].theme;
let landed = 0;
for (const F of cities) {
  for (const T of THEMED) for (const id of T.freight.out) {
    if (T === themeOf(F)) continue;
    const c = CARGO_BY_ID.get(id)!;
    const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { 0: { city: F.id, truck: c.truck, freight: { cargo: id, units: c.units[0], truck: c.truck } } } });
    if (j.st.stops.some((s) => s.kind === "drop" && s.job === 0 && s.cargo === id)) landed++;
    else fails.push(`${F.id} has no place for ${id}`);
  }
  if (themeOf(F)) continue;
  const plan = new CityPlan(F.key, cityStyleOf(F)), here = new Set<FacilityId>();
  for (const B of plan.graph.blocks) if (B.inCity && !B.water) here.add(facilityAt(plan, B.kx, B.kz));
  for (const T of THEMED) for (const id of T.freight.in) if (!CARGO_BY_ID.get(id)!.from.some((f) => here.has(f))) fails.push(`${F.id} has no source of ${id}`);
}
console.log(`${landed} loads have a place in ${cities.length} cities`);
let fetched = 0, pairs = 0;
const themed = THEMED.map((T) => cities.find((F) => themeOf(F) === T)!);
for (const A of themed) for (const B of themed) {
  if (A === B) continue;
  pairs++;
  // (Two that no road joins are played as if one of B's roads began at A's gate of the same number, so A must have that gate.)
  const into = cities.flatMap((F) => waysFrom(F)).filter((w) => w.to === B), way = into.find((w) => w.from === A) ?? into.find((w) => A.gates[w.out])!;
  const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { 0: { city: A.id }, 1: { city: B.id, arriveBy: way.road.id } } }), cargo = j.freightFor(1)?.cargo ?? "none";
  if (!themeOf(A)!.freight.out.includes(cargo)) fails.push(`${A.id} sends ${cargo} on to ${B.id}`);
  let got = false, dropped = false;
  for (let guard = 400000; guard-- > 0 && j.st.city <= 1 && !dropped;) {
    const s0 = j.st.stops[0], city = j.st.city;
    j.step();
    if (j.st.city !== city || !s0 || j.st.stops[0] === s0 || s0.cargo !== cargo) continue;
    if (city === 0 && s0.kind === "pickup") got = true;
    if (city === 1 && s0.kind === "drop" && s0.job === 0) dropped = true;
  }
  if (got) fetched++;
  if (!dropped) fails.push(`${cargo} from ${A.id} is not dropped in ${B.id}`);
}
console.log(`${pairs} pairs of themed cities, seed ${seed}: the load was seen fetched in ${fetched} and dropped in ${pairs - fails.filter((f) => f.includes("is not dropped")).length}`);
for (const f of fails.slice(0, 40)) console.log("FAIL " + f);
if (fails.length) proc.exit(1);
