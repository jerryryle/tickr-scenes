// This tool redraws the blocks of a catalogue city whose kerb facility has no front door on any side
// a truck stops along (tools/doorprobe.ts finds none in their buildings: test/doors.ts). Each such
// block's contents are drawn again by the rules under another seed, one after another, until its
// buildings give a door on one of those sides, and that draw is written into the city's contents file
// in place of the block's listed contents. Every other block keeps its listed contents.
// A **variant draw** is the rules' draw of the block's tile by a plan of the city's own file under
// another seed (city.ts draws a tile's contents from the plan's seed), so the block keeps its shape,
// district and facility and gets other lots and buildings.
// Then redraft the facilities' doors and the pavements' furniture, and the tractors' turns
// (tools/relot.ts gives the order).
// Args: a city's id [--dry]
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { doorsOf, forgetWorkedDoors } from "./doorprobe.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { CONTENTS, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { doorlessPark, facilityAt, holdsNoStop, siteLayout } from "../src/facilities.ts";
import { BLOCK } from "../src/grid.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";

const rdProc = (globalThis as any).process, rdFs = rdProc.getBuiltinModule("node:fs");
const rdCity = catalogue().find((c) => c.id === rdProc.argv[2]);
if (!rdCity) { console.error(`usage: redoor <city id> [--dry] (no city ${rdProc.argv[2]})`); rdProc.exit(2); }
const rdDry = rdProc.argv.includes("--dry"), RD_TRIES = 200;
const rdFile = fileOf(rdCity!), rdListed = JSON.parse(unpackWorld("contents", rdFile.id)!) as CityFileContents;
const rdMats = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
// (The city with the given contents and its file's doors left out, as test/doors.ts works them out.)
function rdBare(blocks: CityFileContents["blocks"]) {
  const F: CityFile = { ...rdFile, blocks: rdFile.blocks.map(({ doors: _d, ...b }) => b), contents: () => ({ blocks, streets: rdListed.streets, outskirts: rdListed.outskirts }) };
  forgetWorkedDoors();
  return new CityPlan(F.key, cityStyleOf(F), F.key, F);
}
// The sides of block i that a truck stops along, when none of them has a door (test/doors.ts asks
// each block for one), else none.
function rdMissing(plan: CityPlan, i: number): number[] {
  const G = plan.graph, B = G.blockAt(rdFile.blocks[i].at[0], rdFile.blocks[i].at[1]);
  if (!B || !B.inCity || ((B.kx + B.kz) & 1) || holdsNoStop(plan, B.kx, B.kz) || doorlessPark(plan, B.kx, B.kz)) return [];
  const L = siteLayout(plan, B.kx, B.kz);
  if (L.kind !== "kerb" && L.kind !== "stand") return [];
  const ds = doorsOf(plan, B.kx, B.kz), out: number[] = [];
  for (let side = 0; side < B.sides.length; side++) {
    if (!G.hasFrontage(B.sides[side]) || (L.kind === "stand" && side !== L.side)) continue;
    if (ds[side]) return [];
    out.push(side);
  }
  return out;
}
// A recipe row's kind and the words it carries (as a warehouse's "stack"): a draw is kept only if
// every row's signature is one the city's listed contents already use, so a redrawn block holds only
// what its style is seen to draw.
const rdSig = (row: unknown[]) => [row[0], ...row.slice(1).filter((v) => typeof v === "string")].join(" ");
const rdSeen = new Set(Object.values(rdListed.blocks).flatMap((rows) => (rows as unknown[][]).map(rdSig)));
// Block i's contents in the variant draw under seed `seed`, or none where that plan gives the block
// another facility or district.
function rdVariant(i: number, seed: number, listed: CityPlan): Recipe[] {
  const F: CityFile = { ...rdFile, contents: () => null }, plan = new CityPlan(seed, cityStyleOf(F), F.key, F);
  const B = plan.graph.blockAt(rdFile.blocks[i].at[0], rdFile.blocks[i].at[1])!;
  if (facilityAt(plan, B.kx, B.kz) !== facilityAt(listed, B.kx, B.kz) || plan.district(B.kx, B.kz) !== listed.district(B.kx, B.kz)) return [];
  const rec = CONTENTS.out = new Map<string, Recipe[]>();
  try {
    const gen = makeCityChunkBuilder(rdMats, plan)(Math.floor(B.cx / BLOCK), Math.floor(B.cz / BLOCK));
    let r = gen.next(); while (!r.done) r = gen.next();
    (r.value as THREE.Group).userData.onDispose?.();
  } finally { CONTENTS.out = null; }
  return rec.get(`b${B.id}`) ?? [];
}
{
  const blocks: CityFileContents["blocks"] = { ...rdListed.blocks };
  const listed = rdBare(blocks), todo = rdFile.blocks.map((_, i) => i).filter((i) => rdMissing(listed, i).length);
  let fixed = 0;
  for (const i of todo) {
    const was = rdMissing(rdBare(blocks), i), K = listed.graph.blockAt(rdFile.blocks[i].at[0], rdFile.blocks[i].at[1])!, at = `${K.kx},${K.kz}`;
    let done = false;
    for (let t = 1; t <= RD_TRIES && !done; t++) {
      const rows = rdVariant(i, (rdFile.key + t * 0x9e3779b1) >>> 0, listed).map(rowOf);
      if (!rows.length || rows.some((r) => !rdSeen.has(rdSig(r as unknown[])))) continue;
      const trial = { ...blocks, [i]: rows };
      if (rdMissing(rdBare(trial), i).length) continue;
      blocks[i] = rows; done = true; fixed++;
      console.log(`${rdFile.id}: block ${i} (${at}) redrawn on try ${t}: a door on one of sides ${was.join(", ")}`);
    }
    if (!done) console.log(`${rdFile.id}: block ${i} (${at}): no draw in ${RD_TRIES} tries gives any of sides ${was.join(", ")} a door`);
  }
  if (fixed && !rdDry) rdFs.writeFileSync(contentsPath(rdFile), contentsFileText(rdFile, { blocks, streets: rdListed.streets, outskirts: rdListed.outskirts }));
  console.log(`${rdFile.id}: ${fixed} of ${todo.length} blocks redrawn${rdDry ? " (dry)" : fixed ? ` (${contentsPath(rdFile)})` : ""}`);
}
