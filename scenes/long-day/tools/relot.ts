// This tool relots a catalogue city: it writes its lotted blocks' contents afresh into its contents
// file from today's rules (tools/ruleblocks.ts buildLots and what it builds behind the lots) and leaves
// everything else on file as it is. A **lotted block** is one of the city's shopping, downtown or residential blocks
// with its facility, if any, at the kerb, other than the town's plaza: its lots, their buildings,
// its ground and what stands behind the lots (back yards, garden squares, courts) are its contents.
// Its industry, parks, sites, plaza, streets and countryside keep the recipes on file.
// A rule's recipe takes its frame from the city file's layout, which is written to the centimetre,
// so every recipe of a lotted block comes out a little apart from the drafted one and draws its
// detail (contents.ts seedOf) afresh.
// With --sites it relots instead only the blocks, of any district, whose listed site (a dock, a
// stand, a garage or a rental lot, or none) is not the one the rules now place, or is laid out
// differently, as when a city's facilities or a site's layout change, and leaves every other block's contents as listed.
// Then redraft the facilities' doors and the pavements' furniture, and the tractors' turns
// (docs/long-day-cities.md, "Authoring"):
//   make relot ARGS=<city id> [SITES=1]
//   make clearstops ARGS=<city id> DOORS=1, then without DOORS=1, in turn until neither changes anything
//   make tractorturns ARGS=<city id>
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { rowOf } from "../src/contents.ts";
import { siteLayout } from "../src/facilities.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { cityContentsOf, contentsFileText, contentsPath } from "./cityfiles.ts";

const rlProc = (globalThis as any).process, rlFs = rlProc.getBuiltinModule("node:fs");
const rlCity = catalogue().find((c) => c.id === rlProc.argv[2]);
if (!rlCity) { console.error(`usage: relot <city id> (no city ${rlProc.argv[2]})`); rlProc.exit(2); }
const rlSites = rlProc.argv.includes("--sites"), RL_SITES = new Set(["dock", "stand", "garage", "rentalLot"]);
const rlFile = fileOf(rlCity!), rlListed = JSON.parse(unpackWorld("contents", rlFile.id)!) as CityFileContents;
// (The city by its rules: its file's contents left out.)
const rlRuled: CityFile = { ...rlFile, contents: () => null };
const rlPlan = new CityPlan(rlRuled.key, cityStyleOf(rlRuled), rlRuled.key, rlRuled);
// (Its plaza where its contents put it: cityplan.ts CityPlan.plaza.)
{ const k = rlFile.blocks.findIndex((_, i) => (rlListed.blocks[i] ?? []).some((r) => r[0] === "plaza")); if (k >= 0) rlPlan.listedPlaza = rlPlan.graph.blockAt(rlFile.blocks[k].at[0], rlFile.blocks[k].at[1])!.id; }
const rlNow = cityContentsOf(rlPlan);
const rlBlocks: CityFileContents["blocks"] = { ...rlListed.blocks };
let rlCount = 0;
// (The site a block's rows hold, if any, as text: its kind and its layout, or a garage's side.)
const rlSiteOf = (rows: unknown[][]) => { const r = rows.find((q) => RL_SITES.has(q[0] as string)); return r ? JSON.stringify([r[0], r[3]]) : null; };
rlFile.blocks.forEach((L, i) => {
  const B = rlPlan.graph.blockAt(L.at[0], L.at[1])!, d = rlPlan.district(B.kx, B.kz);
  if (B.id === rlPlan.plaza) return;
  const rows = (rlNow.blocks.get(B.id) ?? []).map(rowOf);
  if (rlSites ? rlSiteOf(rlListed.blocks[i] ?? []) === rlSiteOf(rows) : siteLayout(rlPlan, B.kx, B.kz).kind !== "kerb" || (d !== "residential" && d !== "commercial" && d !== "downtown")) return;
  // (A block with nothing on it, as a river's, is left out, as tools/cityfiles.ts contentsRowsOf leaves it.)
  if (rows.length) rlBlocks[i] = rows; else delete rlBlocks[i];
  rlCount++;
});
rlFs.writeFileSync(contentsPath(rlFile), contentsFileText(rlFile, { blocks: rlBlocks, streets: rlListed.streets, outskirts: rlListed.outskirts }));
console.log(`${rlFile.id}: ${rlCount} blocks relotted (${contentsPath(rlFile)})`);
