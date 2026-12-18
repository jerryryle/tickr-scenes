// Test: every door in every catalogue city stands in a wall (tools/doorprobe.ts doorWalls), so that no door is
// left standing on its own on a lawn or a pavement. A door fails when the wall behind it is more
// than 0.3 m back at any of the probe's three rays across its width.
// An optional argument, part of a city's id, limits the check to the cities whose ids contain it.
import { kerbDoors } from "../src/city.ts";
import { doorWalls } from "../tools/doorprobe.ts";
import { CityPlan } from "../src/cityplan.ts";
import { catalogue } from "../src/world.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { facilityAt } from "../src/facilities.ts";
const proc = (globalThis as any).process;
const only: string | undefined = proc.argv[2];
let doors = 0;
const errs: string[] = [];
for (const C of catalogue()) {
  if (only && !C.id.includes(only)) continue;
  const plan = new CityPlan(C.key, cityStyleOf(C));
  for (const B of plan.graph.blocks) {
    if (!B.inCity) continue;
    const ws = doorWalls(plan, B.kx, B.kz), ds = kerbDoors(plan, B.kx, B.kz);
    ws.forEach((w, side) => {
      if (w === null) return;
      doors++;
      if (w > 0.3) { const d = ds[side]!; errs.push(`${C.id} block ${B.kx},${B.kz} (${facilityAt(plan, B.kx, B.kz)}) side ${side}: the door at a=${d.a.toFixed(2)} has ${w === Infinity ? "no wall" : `its wall ${w.toFixed(2)} m`} behind it`); }
    });
  }
}
console.log(`orphandoors: ${doors} doors checked, ${errs.length} without a wall behind them`);
if (errs.length) { for (const e of errs.slice(0, 20)) console.error(e); proc.exit(1); }
