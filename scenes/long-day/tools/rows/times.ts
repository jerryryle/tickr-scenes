// How long a city's street buildings take to draw against another build of the scene (tools/rows/draw.ts `time`):
// the mean ms of a block, as a ratio. One city is timed at a time, by turns in each build, so run nothing else.
//
//   node tools/rows/times.ts <folder of a build> <folder of the build to judge> [<city> ...]
//   EVERY=<n>   time one block in n (4). EVERY=1 times every block, about 13 minutes for every city: for the last check of a piece of work
//
// A folder is one that tools/rows/same.ts makes, build/same/rows for the finished scene of a tree.
import { execFileSync } from "node:child_process";
import * as path from "node:path";

const [was, now, ...named] = process.argv.slice(2);
if (!was || !now) { console.error("usage: node tools/rows/times.ts <folder> <folder> [<city> ...]"); process.exit(2); }
const { readFileSync } = await import("node:fs"), packed = readFileSync(path.join(import.meta.dirname, "../../build/world/world-packed.ts"), "utf8");
const ids = named.length ? named : Object.keys(JSON.parse(/WORLD_INDEX.* = (\{.*\});/.exec(packed)![1]).contents);
interface Time { buildings: number; over2ms: number; buildingWorst: number; worstType: string; blockMean: number; blockWorst: number }
const time = (dir: string, id: string) => JSON.parse(execFileSync("node", [path.join(dir, "draw.mjs"), id, "time", process.env.EVERY ?? "4"], { env: { ...process.env, ROWS_DIR: path.join(dir, "world") } }).toString()) as Time;
const ratios: number[] = [];
for (const id of ids) {
  const b = time(now, id); if (!b.buildings) continue;   // (Storybook has none)
  const a = time(was, id), r = b.blockMean / a.blockMean; ratios.push(r);
  console.log(`${id.padEnd(28)} ${r.toFixed(2)}x  block mean ${a.blockMean} -> ${b.blockMean} ms, worst ${a.blockWorst} -> ${b.blockWorst} ms; worst building ${a.buildingWorst} -> ${b.buildingWorst} ms (${b.worstType}), over 2 ms: ${a.over2ms} -> ${b.over2ms} of ${b.buildings}`);
}
ratios.sort((a, b) => a - b);
console.log(`${ratios.length} cities: ${ratios[0].toFixed(2)}x to ${ratios.at(-1)!.toFixed(2)}x, the middle one ${ratios[ratios.length >> 1].toFixed(2)}x`);
