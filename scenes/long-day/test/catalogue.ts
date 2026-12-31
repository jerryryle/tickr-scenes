// Test: every catalogue city (src/world.ts) loads from its file and is fit for normal play
// (tools/cityfiles.ts cityProblems), its file reads back as written (the loader drops nothing, its
// contents included), its id is its style and name, a road leads into it (the visit planner enters
// a first visit or a spec's city by one), and every style has its five cities (WANT gives the exceptions).
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile } from "../src/cityfile.ts";
import { STYLES } from "../src/styles.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { StyleId } from "../src/styles.ts";
import { catalogue } from "../src/world.ts";
import { citiesOfStyle } from "../src/visits.ts";
import { WORLD_ROADS } from "../src/world-roads.ts";
import { cityFileOfPlan, cityProblems, contentsRowsOf, slugOf } from "../tools/cityfiles.ts";
import { unpackWorld } from "../src/worlddata.ts";

const fails: string[] = [], ids = new Set<string>();
for (const F of catalogue()) {
  if (F.id !== `${F.style}-${slugOf(F.name)}`) fails.push(`${F.id}: its id should be ${F.style}-${slugOf(F.name)}`);
  if (ids.has(F.id)) fails.push(`${F.id}: two cities with this id`);
  ids.add(F.id);
  let plan: CityPlan;
  try { plan = new CityPlan(F.key, cityStyleOf(F)); void plan.graph; }
  catch (e) { fails.push(`${F.id}: ${(e as Error).message}`); continue; }
  if (plan.file !== F) { fails.push(`${F.id}: its key ${F.key} is not read as this city`); continue; }
  for (const p of cityProblems(plan)) fails.push(`${F.id}: ${p}`);
  if (!WORLD_ROADS.some((r) => r.a.city === F.id || r.b.city === F.id)) fails.push(`${F.id}: no road into it`);
  // (Its labels' points are where they were drafted; the loader checks each lies in its block.)
  // (Its whole file: its head, and its layout unpacked after it, so its fields compared in any order.)
  const strip = (f: CityFile) => JSON.stringify(Object.entries({ ...f, blocks: f.blocks.map(({ at: _, ...b }) => b) }).sort(([p], [q]) => (p < q ? -1 : 1)));
  if (strip(cityFileOfPlan(plan, F.id, F.name)) !== strip(fileOf(F))) fails.push(`${F.id}: its file does not read back as written`);
  // (Its contents, packed and unpacked: as its contents file lists them.)
  const C = unpackWorld("contents", F.id);
  if (!C) fails.push(`${F.id}: no contents`);
  else if (JSON.stringify(contentsRowsOf(plan)) !== C) fails.push(`${F.id}: its contents do not read back as listed`);
  // (A recipe's own seed comes after all its kind's fields. Listed before a field was added to the kind,
  // it reads as that field: a waterfall's as the mark of a creek.)
  const c = plan.contents;
  if (c) for (const r of [...c.blocks.values(), ...c.tiles.values(), ...c.streets.values(), c.outskirts].flat()) for (const [f, v] of Object.entries(r)) {
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).join() === "s") fails.push(`${F.id}: a ${r.k}'s seed is listed as its ${f}`);
  }
  console.log(`${F.id}: ${plan.graph.nodes.length} nodes, ${plan.graph.streets.length} streets, ${plan.graph.blocks.length} blocks`);
}
// (Every style has five, but there is one whimsy town, and one Victorian, sketch, pop-up and fair
// town, each of which took a whimsy town's place, one flown town, which took a coastal town's, one clay town, which
// took a brick town's, and one surreal town, which took a metro town's.)
const WANT: Partial<Record<StyleId, number>> = { whimsy: 1, victorian: 1, sketch: 1, popup: 1, fair: 1, scifi: 1, putty: 1, surreal: 1, coastal: 4, brick: 4, metro: 4 };
for (const id of Object.keys(STYLES) as StyleId[]) if (citiesOfStyle(id).length !== (WANT[id] ?? 5)) fails.push(`${id}: ${citiesOfStyle(id).length} cities, not ${WANT[id] ?? 5}`);
for (const f of fails) console.log(`FAIL ${f}`);
if (fails.length) (globalThis as any).process.exit(1);
console.log(`ok: ${catalogue().length} cities`);
