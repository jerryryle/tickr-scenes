// Draws every building of a city that has a design of its own (street buildings and hill houses) and prints what
// came out, as JSON on one line: the check that a change to the designs, their kits or the row tables draws the
// same buildings (test/rows.ts), and how long drawing takes.
//
//   node draw.mjs <city id> hash [autumn|snow]   each building's type, its triangles and a hash of all it drew
//   (ROWS_DIR names the folder of the designs asset, for a build that tools/rows/build.ts has finished)
//   node draw.mjs <city id> time [<n>]           the least ms of several goes: each building, and each block's together, of one block in n
import "../../src/city.ts";
import { seasonalStyle } from "../../src/climate.ts";
import type { Climate } from "../../src/climate.ts";
import type { CityFileContents } from "../../src/cityfile.ts";
import { cityStyleOf } from "../../src/citylooks.ts";
import { CityPlan } from "../../src/cityplan.ts";
import { DRAW, recipeOf, seedOf, WALLS } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { DC } from "../../src/decor.ts";
import { Batch } from "../../src/geom.ts";
import { setCityStyle } from "../../src/palette.ts";
import { PLACED } from "../../src/placed.ts";
import { mulberry32 } from "../../src/rng.ts";
import { ROW_ASSET, setRowBytes } from "../../src/rows.ts";
import { cityById } from "../../src/visits.ts";
import { unpackWorld } from "../../src/worlddata.ts";

{
  const proc = (globalThis as any).process, [id, mode = "hash", season = "summer"] = proc.argv.slice(2) as string[];
  if (ROW_ASSET) setRowBytes(new Uint8Array(proc.getBuiltinModule("node:fs").readFileSync(`${proc.env.ROWS_DIR ?? "build/world"}/${ROW_ASSET}`)));
  const F = cityById(id); if (!F) throw new Error(`no city ${id}`);
  const climate = { season: season === "snow" ? "winter" : season, weather: season === "snow" ? "snow" : "clear", snowCover: season === "snow" } as Climate;
  const style = seasonalStyle(cityStyleOf(F), climate), plan = new CityPlan(F.key, style);
  plan.climate = climate; DC.plan = plan; setCityStyle(style, null);
  const designed = (R: Recipe) => (R.k === "bldg" && !!R.floors) || (R.k === "hillHouse" && R.design !== undefined);
  const listed = JSON.parse(unpackWorld("contents", id)!) as CityFileContents;
  const every = mode === "time" ? +(season ?? 1) || 1 : 1, blocks = Object.values(listed.blocks).map((rows) => rows.map(recipeOf).filter(designed)).filter((b, i) => b.length && i % every === 0), all = blocks.flat();
  const clear = () => { PLACED.frames.length = PLACED.foot.length = PLACED.masses.length = DC.roofs.length = DC.tankRoofs.length = 0; WALLS.at = null; };
  const draw = (R: Recipe, ground: Batch, solid: Batch) => { const rnd = mulberry32(seedOf(R)); DRAW[R.k](R, ground, solid, rnd); return rnd(); };

  if (mode === "hash") {
    const { createHash } = proc.getBuiltinModule("node:crypto"), type = (R: Recipe) => String(R.type ?? R.k);
    const hashOf = (R: Recipe) => {
      clear();
      const s = new Batch() as any, g = new Batch() as any, h = createHash("sha1"), after = draw(R, g, s);   // (`after`: the stream's next number, so it was drawn from as often)
      for (const b of [s, g]) for (const k of ["pos", "nrm", "col", "auxArr"]) h.update(new Uint8Array(b[k].slice(0, b.n * 3).buffer));
      h.update(JSON.stringify([s.n, g.n, s.fine, s.bare, s.auxUsed, after, PLACED.frames, PLACED.foot, PLACED.masses, DC.roofs, DC.tankRoofs, WALLS.at]));
      return [type(R), s.n / 3, h.digest("hex")];
    };
    const W = (globalThis as any).rowSwitches as { on: Uint8Array; called: Set<number> } | undefined;
    if (!W) proc.stdout.write(JSON.stringify(all.map(hashOf)) + "\n");
    else {   // (a build of tools/rows/faults.ts: the functions whose tables draw something else, by number, and how many buildings each spoils)
      const guilty = new Map<number, number>(), unexplained: string[] = [], as = (R: Recipe, on: (i: number) => void) => { W.on.fill(0); on(0); W.called.clear(); try { return String(hashOf(R)); } catch (e) { return String(e); } };
      for (const R of all) {
        const code = as(R, () => {}), called = [...W.called]; if (code === as(R, () => W.on.fill(1))) continue;
        const bad = called.filter((i) => as(R, () => { W.on[i] = 1; }) !== code);
        for (const i of bad) guilty.set(i, (guilty.get(i) ?? 0) + 1); if (!bad.length) unexplained.push(type(R));
      }
      proc.stdout.write(JSON.stringify({ drawn: all.length, guilty: [...guilty], unexplained }) + "\n");
    }
  } else {
    const goes = 6, least = (n: number, one: (i: number) => void) => { const ms = new Float64Array(n).fill(Infinity); for (let k = 0; k < goes; k++) for (let i = 0; i < n; i++) { clear(); const t = performance.now(); one(i); ms[i] = Math.min(ms[i], performance.now() - t); } return ms; };
    const each = least(all.length, (i) => draw(all[i], new Batch(), new Batch()));
    const block = least(blocks.length, (i) => { const g = new Batch(), s = new Batch(); for (const R of blocks[i]) draw(R, g, s); });
    const mean = (a: Float64Array) => a.reduce((x, y) => x + y, 0) / a.length, worst = each.indexOf(Math.max(...each));
    proc.stdout.write(JSON.stringify({ city: id, buildings: all.length, over2ms: each.filter((x) => x > 2).length, buildingWorst: +each[worst].toFixed(2), worstType: all[worst].type ?? all[worst].k, blockMean: +mean(block).toFixed(2), blockWorst: +Math.max(...block).toFixed(2) }) + "\n");
  }
}
