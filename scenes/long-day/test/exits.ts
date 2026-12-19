// Test: a freeway's off-ramp (interchange.ts), of either kind, comes down to the street clear of
// everything on the pavement: where its track runs at street level, no bench, lamp, tree or sign
// stands within a truck's half width of it (the sidewalk it crosses has a kerb cut, and nothing
// is put on a kerb cut). And that the off-ramp leads on into town: the street on from its node
// along the freeway's line is there (a warped port once had a river across that line with no
// bridge there: the way in looked up a street that wasn't, and the board crashed as the truck came
// into town). Checks every catalogue city with an interchange.
// Args (all optional): a catalogue city id
import { pavementObstacles } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityById } from "../src/visits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { interchangeFace, interchangeTrack } from "../src/interchange.ts";
{
  const proc = (globalThis as any).process;
  const errs: string[] = [], seen: Record<string, number> = {};
  for (const F of proc.argv[2] ? [cityById(proc.argv[2])!] : catalogue()) {
    const plan = new CityPlan(F.key, cityStyleOf(F)), ic = plan.interchange;
    if (!ic) continue;
    seen[ic.kind] = (seen[ic.kind] ?? 0) + 1;
    if (interchangeFace(plan) < 0) errs.push(`${F.id} (${plan.layout}): no street on into town from the interchange`);
    const blk = plan.graph.blocks.find((b) => plan.interchangeAt(b.kx, b.kz));
    if (!blk) { errs.push(`${F.id}: no block for its ${ic.kind} exit`); continue; }
    const obs = pavementObstacles(plan, blk.kx, blk.kz), t = interchangeTrack(plan), q = { x: 0, z: 0, h: 0, k: 0 };
    for (let s = 0; s <= t.length; s += 0.5) {
      if (t.yAt(s) > 0.3) continue;
      t.eval(s, q);
      const o = obs.find((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1.25);
      if (o) { errs.push(`${F.id} (${ic.kind}): pavement obstacle (kind ${o.kind ?? 0}) in the way ${s.toFixed(1)} m down the ramp`); break; }
    }
  }
  console.log(`exits: checked ${JSON.stringify(seen)}, ${errs.length} in the way`);
  if (!seen.slip || !seen.helix) errs.push("not both kinds of exit in the catalogue");
  if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
}
