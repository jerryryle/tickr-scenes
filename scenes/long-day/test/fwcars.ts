// Test: the freeway's cars (freeway.ts FreewayTraffic) run round a loop long enough to reach past
// the far side's tip in every catalogue freeway city, so the road coming in and the city draw each
// car in the same place, and no two cars in a lane are ever closer than MIN_GAP.
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { FW_TIP_FAR } from "../src/freewaygeom.ts";
import { FW_CARS_HI, FW_LANES, FW_LOOP, FW_PER_LANE, fwCarD } from "../src/freeway.ts";

const MIN_GAP = 60;
const fails: string[] = [];
let cities = 0;
for (const F of catalogue()) {
  const plan = new CityPlan(F.key, cityStyleOf(F)), Fr = plan.freewayFrame;
  if (!Fr) continue;
  cities++;
  const span = FW_CARS_HI - (Fr.far - FW_TIP_FAR + 10);
  console.log(`${F.id}: drawn span ${span.toFixed(0)} m of a ${FW_LOOP.toFixed(0)} m loop`);
  if (span > FW_LOOP) fails.push(`${F.id}: its freeway's drawn span ${span.toFixed(0)} m is longer than the cars' loop`);
}
for (let li = 0; li < FW_LANES.length; li++) {
  const ds = Array.from({ length: FW_PER_LANE }, (_, k) => fwCarD(li, k, 0)).sort((a, b) => a - b);
  for (let k = 0; k < ds.length; k++) {
    const gap = k + 1 < ds.length ? ds[k + 1] - ds[k] : ds[0] + FW_LOOP - ds[k];
    if (gap < MIN_GAP) fails.push(`lane ${li}: two cars ${gap.toFixed(1)} m apart`);
  }
}
if (!cities) fails.push("no freeway city in the catalogue");
for (const f of fails) console.log(`FAIL ${f}`);
if (fails.length) (globalThis as any).process.exit(1);
console.log(`ok: ${cities} freeway cities`);
