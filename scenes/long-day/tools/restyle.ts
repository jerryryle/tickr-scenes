// This tool drafts a new city of another style on a catalogue city's street plan: the new city keeps
// the old one's nodes, streets, gates, blocks, districts and parks, so it takes the old one's roads,
// and its facilities, doors, lots and contents are drawn afresh by the new style's rules. It writes
// the new city's folder, src_world/city-<style>/<slug>/, and never overwrites a file. Futura took
// Higgle-on-the-Wobble's plan this way.
//   make restyle ARGS="<city id> <style> <name>"
// Then put the new id in the old one's place in src/world.ts and src/world-roads.ts, delete the old
// city's folder, and redraft the doors, furniture and tractors' turns (docs/long-day-cities.md,
// "Authoring").
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { STYLES } from "../src/styles.ts";
import type { StyleId } from "../src/styles.ts";
import { catalogue } from "../src/world.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, contentsFileText, contentsPath, contentsRowsOf, cityProblems, slugOf } from "./cityfiles.ts";

const rsProc = (globalThis as any).process, rsFs = rsProc.getBuiltinModule("node:fs"), rsPath = rsProc.getBuiltinModule("node:path");
const [rsFrom, rsStyle, rsName] = rsProc.argv.slice(2) as [string, StyleId, string];
const rsCity = catalogue().find((c) => c.id === rsFrom);
if (!rsCity || !(rsStyle in STYLES) || !rsName) { console.error(`usage: restyle <city id> <style> <name>`); rsProc.exit(2); }
const rsOld = fileOf(rsCity!);
// (The old plan with only what a style decides left out: the blocks' facilities, doors and lots, and
// the contents. The old landmark's block takes the new style's landmark, and the plaza stays where the
// old contents put it.)
const rsOldWorks = STYLES[rsOld.style].theme?.landmark, rsWorks = STYLES[rsStyle].theme?.landmark;
const rsBare: CityFile = { ...rsOld, style: rsStyle, name: rsName, contents: () => null,
  blocks: rsOld.blocks.map(({ facility, doors: _d, lots: _l, ...B }) => (facility && facility === rsOldWorks && rsWorks ? { ...B, facility: rsWorks } : B)) };
const rsPlan = new CityPlan(rsBare.key, STYLES[rsStyle], rsBare.key, rsBare);
const rsListed = JSON.parse(unpackWorld("contents", rsOld.id)!) as CityFileContents;
{ const k = rsOld.blocks.findIndex((_, i) => (rsListed.blocks[i] ?? []).some((r) => r[0] === "plaza")); if (k >= 0) rsPlan.listedPlaza = rsPlan.graph.blockAt(rsOld.blocks[k].at[0], rsOld.blocks[k].at[1])!.id; }
const rsProblems = cityProblems(rsPlan);
if (rsProblems.length) { console.error(`${rsName}: ${rsProblems.join("; ")}`); rsProc.exit(1); }
const rsF = cityFileOfPlan(rsPlan, `${rsStyle}-${slugOf(rsName)}`, rsName), file = rsPath.resolve(cityPath(rsF));
if (rsFs.existsSync(file)) { console.error(`${file}: exists, left as it is`); rsProc.exit(1); }
rsFs.mkdirSync(rsPath.dirname(file), { recursive: true });
rsFs.writeFileSync(file, cityFileText(rsF, [
  `// ${rsName}, a ${rsStyle} city (docs/long-day-cities.md). Drafted on ${rsOld.name}'s street plan by tools/restyle.ts;`,
  `// edited by hand from here on.`,
]));
rsFs.writeFileSync(contentsPath(rsF), contentsFileText(rsF, contentsRowsOf(rsPlan, cityContentsOf(rsPlan))!));
console.log(`${rsPath.relative(rsProc.cwd(), file)}: ${rsName} on ${rsOld.name}'s plan; then put ${rsF.id} in ${rsFrom}'s place in src/world.ts and src/world-roads.ts`);
