// Whether every building that has a design still draws what it drew at another commit. It hashes all that each one
// draws (tools/rows/draw.ts), in every city, in summer and under snow, and compares the hashes with a file it wrote
// before. Hashes made on two kinds of machine may differ, so the file is written on the machine that reads it.
//
//   make same ARGS="--write <file> [<city> ...]"     write the hashes
//   make same ARGS="<file> [<city> ...]"             compare with them, and fail on any difference
//   --chunks    compare whole chunks (tools/rows/chunks.ts), which hold the cities' dressing too, in a file of their own
//   --models    compare the cargo models and the roadside attractions (tools/rows/models.ts), which belong to no city
//   --journeys  compare 20 minutes of three journeys (tools/rows/journeys.ts), seeds 0, 2 and 7
//   --rows      draw from the row tables, as the scene does (src/rows.ts), and not with the designs as they are written
//   --jobs <n>  how many cities are drawn at once (4)
import { execFile, execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import { deflateSync, inflateSync } from "node:zlib";

const { values: opts, positionals } = parseArgs({ allowPositionals: true, options: { write: { type: "string" }, rows: { type: "boolean", default: false }, chunks: { type: "boolean", default: false }, models: { type: "boolean", default: false }, journeys: { type: "boolean", default: false }, jobs: { type: "string", default: "4" } } });
const baseline = opts.write ?? positionals.shift(), scene = path.join(import.meta.dirname, "../.."), root = path.join(scene, "../..");
if (!baseline) { console.error("usage: make same ARGS='[--write] <file> [--chunks | --models | --journeys] [--rows] [--jobs <n>] [<city> ...]'"); process.exit(2); }
const what = opts.journeys ? "journeys" : opts.models ? "models" : opts.chunks ? "chunks" : "buildings", file = path.resolve(baseline), dir = path.join(scene, "build/same", (opts.rows ? "rows" : "code") + (what === "buildings" ? "" : `-${what}`));
process.chdir(scene);
execFileSync("node", ["--no-warnings", "tools/pack.ts"], { stdio: "inherit" });

// ---- the drawing check, built from this tree ----
fs.mkdirSync(dir, { recursive: true });
const flat = path.join(dir, "scene.ts"), tool = path.join(dir, "draw.mjs");
fs.writeFileSync(flat, execFileSync("node", [path.join(root, "scripts/flatten.ts"), `tools/rows/${what === "buildings" ? "draw" : what}.ts`, "--root", "src", ...(opts.rows ? [] : ["--first", "src_world/designs/all.ts"])], { maxBuffer: 1 << 30 }));
if (opts.rows) {
  execFileSync("node", ["tools/finish.ts", flat, flat]);
  // (A copy of the asset, so that a folder kept for tools/rows/times.ts holds all it draws from.)
  fs.rmSync(path.join(dir, "world"), { recursive: true, force: true }); fs.mkdirSync(path.join(dir, "world"));
  for (const f of fs.readdirSync("build/world")) if (/^designs_[0-9a-f]+$/.test(f)) fs.copyFileSync(path.join("build/world", f), path.join(dir, "world", f));
}
execFileSync(path.join(root, "node_modules/.bin/esbuild"), [flat, "--bundle", "--platform=node", "--format=esm", "--log-level=error", "--alias:three@0.187.0=three", `--outfile=${tool}`]);

// ---- every city, both seasons ----
type Drawn = [type: string, triangles: number, hash: string];
const packed = fs.readFileSync("build/world/world-packed.ts", "utf8"), index = JSON.parse(/WORLD_INDEX.* = (\{.*\});/.exec(packed)![1]) as Record<string, object>;
const ids = opts.journeys ? ["0", "2", "7"] : opts.models ? ["none"] : positionals.length ? positionals : Object.keys(index.contents), jobs = ids.flatMap((id) => (opts.models || opts.journeys ? ["summer"] : ["summer", "snow"]).map((season) => `${id} ${season}`)), now: Record<string, Drawn[]> = {};
const work = async () => {
  for (let job; (job = jobs.shift());) {
    const [id, season] = job.split(" ");
    now[job] = await new Promise((ok, no) => execFile("node", [tool, id, "hash", season], { maxBuffer: 1 << 30, env: { ...process.env, ROWS_DIR: path.join(dir, "world") } }, (e, out, err) => (e ? no(new Error(`${id}, ${season}: ${err.slice(0, 2000) || e.message}`)) : ok(JSON.parse(out)))));
  }
};
await Promise.all(Array.from({ length: +opts.jobs }, work));
const count = Object.values(now).reduce((n, l) => n + l.length, 0);
if (!count) { console.error("nothing was drawn"); process.exit(1); }

if (opts.write) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, deflateSync(JSON.stringify(now)));
  console.log(`${count} ${what}${opts.models || opts.journeys ? "" : ` of ${ids.length} cities`} written to ${baseline}`);
} else {
  const was = JSON.parse(inflateSync(fs.readFileSync(file)).toString()) as Record<string, Drawn[]>; let bad = 0;
  for (const [job, list] of Object.entries(now)) {
    if (!was[job] || was[job].length !== list.length) { console.log(`${job}: ${list.length} ${what}, and the baseline has ${was[job]?.length ?? "none"}`); bad++; continue; }
    const off = new Map<string, number>(); list.forEach((x, i) => { if (x.join() !== was[job][i].join()) off.set(x[0], (off.get(x[0]) ?? 0) + 1); });
    for (const [type, n] of off) { console.log(`${job}: ${what === "buildings" ? `${n} buildings of type ${type}` : type} differs`); bad += n; }
  }
  console.log(bad ? `FAIL: ${bad} differences in ${count} ${what}` : `ok: ${count} ${what} match`);
  if (bad) process.exit(1);
}
