// Builds a city's street fronts from their history (tools/streethistory.ts): it writes the contents of every
// square block of houses, shops or offices, but the town's plaza and the blocks with a site (a dock, a stand, a
// garage), into the city's contents file, and leaves everything else on file as it is.
//   make streets ARGS=<city id>
// Then redraft the facilities' doors and the pavements' furniture, and the tractors' turns
// (docs/long-day-cities.md, "Authoring").
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import { rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { siteLayout } from "../src/facilities.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { TILE } from "../src/citygraph.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";
import { historyOf, TOWNS } from "./streethistory.ts";

const srProc = (globalThis as any).process, srFs = srProc.getBuiltinModule("node:fs");
const srCity = catalogue().find((c) => c.id === srProc.argv[2]);
if (!srCity || !TOWNS[srCity.id]) { console.error(`usage: streets <city id> (${Object.keys(TOWNS).join(", ")})`); srProc.exit(2); }
const srFile = fileOf(srCity!), srListed = JSON.parse(unpackWorld("contents", srFile.id)!) as CityFileContents;
const srPlan = new CityPlan(srFile.key, cityStyleOf(srFile), srFile.key, srFile), srBlocks: CityFileContents["blocks"] = { ...srListed.blocks };
const srTypes = new Map<string, number>(), srZones: string[] = []; let srCount = 0, srSame = 0, srPairs = 0, srRows = 0;
srFile.blocks.forEach((L, i) => {
  const B = srPlan.graph.blockAt(L.at[0], L.at[1])!, d = srPlan.district(B.kx, B.kz), old = srListed.blocks[i] ?? [];
  if (!B.square || B.id === srPlan.plaza || old.some((r) => r[0] === "plaza") || siteLayout(srPlan, B.kx, B.kz).kind !== "kerb" || (d !== "residential" && d !== "commercial" && d !== "downtown")) return;
  const at: [number, number, number] = [B.kx * TILE, B.kz * TILE, 0], built = historyOf(srPlan, B), rows = built.map((r) => rowOf({ ...r, at } as Recipe));
  if (old.some((r) => r[0] === "bladeSigns")) rows.push(old.find((r) => r[0] === "bladeSigns")!);
  srBlocks[i] = rows; srCount++;
  const list = built.filter((r) => r.k === "bldg");
  for (const r of list) srTypes.set(r.type as string, (srTypes.get(r.type as string) ?? 0) + 1);
  for (let k = 1; k < list.length; k++) if (list[k].side === list[k - 1].side) { srPairs++; if (list[k].type === list[k - 1].type && list[k].model === list[k - 1].model) srSame++; }
  for (let s = 0; s < 4; s++) { const f = list.filter((r) => r.side === s); if (f.length > 3 && f.every((r) => r.model === f[0].model && r.type === f[0].type)) { srRows++; srZones.push(`row: ${B.cx},${B.cz} side ${s} (${f[0].type}, ${f.length})`); } }
});
srFs.writeFileSync(contentsPath(srFile), contentsFileText(srFile, { blocks: srBlocks, streets: srListed.streets, outskirts: srListed.outskirts }));
console.log(`${srFile.id}: ${srCount} blocks built (${contentsPath(srFile)})`);
console.log([...srTypes].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
console.log(`${Math.round(100 * srSame / srPairs)}% of neighbours share a design; ${srRows} matching rows`); for (const z of srZones) console.log(z);
