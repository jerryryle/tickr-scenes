// The buildings on a city's rebuilt streets as they stand, for the tools that hang signs on them (tools/streetshows.ts, tools/streetsigns.ts).
import { CityPlan } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { frontRect } from "../src/citykit.ts";
import { recipeOf, rowOf, seedOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { Batch } from "../src/geom.ts";
import { mulberry32 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import { BUILDING_TYPES } from "../src/streetbuild.ts";
import type { Building } from "../src/streetbuild.ts";
import { entryFits, entryOf } from "../src/streetdoors.ts";
import { pavementOf } from "./stopareas.ts";

export const sfCm = (v: number) => Math.round(v * 100) / 100;
export const SF_ROT = [0, Math.PI, Math.PI / 2, -Math.PI / 2];   // a front's turn, its street at -z
export interface SfHouse { b: Building; block: number; ox: number; oz: number; r: { x0: number; z0: number; x1: number; z1: number }; pos: Float32Array | null; aux: Float32Array | null; row: CityFileContents["outskirts"][number] }

// Every building, what stands on the pavements, and how many delivery doors it moved (which it writes into `C`).
export function streetFronts(F: CityFile, C: CityFileContents) {
  const style = cityStyleOf(F), plan = new CityPlan(F.key, style, F.key, { ...F, contents: () => C }), houses: SfHouse[] = [];
  F.blocks.forEach((_, block) => { for (const row of C.blocks[block] ?? []) if (row[0] === "bldg") {
    const q = recipeOf(row), b = q as unknown as Building, [ox, oz] = q.at!, r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d);
    houses.push({ b, block, ox, oz, r: { x0: ox + r.x0, z0: oz + r.z0, x1: ox + r.x1, z1: oz + r.z1 }, pos: null, aux: null, row });
  } });
  // A building's triangles in its block's frame, as the scene draws them.
  const meshOf = (h: SfHouse) => { if (!h.pos) { const s = new Batch(); BUILDING_TYPES[h.b.type].draw(h.b, new Batch(), s, mulberry32(seedOf(h.b as unknown as Recipe))); h.pos = s.view().pos.slice(0, s.mark() * 3) as Float32Array; h.aux = s.view().aux?.slice(0, s.mark() * 3) as Float32Array ?? null; } return h.pos; };
  const { groups, fixed } = pavementOf(plan), things = [...fixed, ...[...groups].flatMap(([by, l]) => l.map((q) => ({ ...q, by })))];
  // A delivery door moves along its front from what cannot be moved off the pavement before it: a gate's foot or a signal's pole.
  let shifted = 0;
  for (const h of houses) {
    const { b } = h, rows = C.blocks[h.block], at = rows.findIndex((row) => { const q = row[0] === "doorSpot" ? recipeOf(row) : null; return q?.side === b.side && q.a === b.door; });
    if (at < 0) continue;
    const E0 = entryOf(b), lane = E0 ? E0.way?.half ?? E0.half : 0.9, was = b.door, open = (a: number) => fixed.every((q) => {
      const [x, z] = frontPt(b.side, a, 0), n = Math.abs(b.side < 2 ? h.oz + z - q.z : h.ox + x - q.x), u = Math.abs(b.side < 2 ? h.ox + x - q.x : h.oz + z - q.z);
      return n > 4.5 || u > lane + q.r + 0.25;
    });
    if (open(was)) continue;
    const to = Array.from({ length: 60 }, (_, k) => was + (k % 2 ? 1 : -1) * 0.1 * (1 + (k >> 1))).find((a) => { b.door = sfCm(a); return a > b.a0 + 1.2 && a < b.a1 - 1.2 && open(a) && (!E0 || entryFits(b)); });
    if (to === undefined) { b.door = was; console.log(`no clear place for the door at ${h.ox}, ${h.oz} side ${b.side}`); continue; }
    b.door = sfCm(to); shifted++;
    rows[at] = rowOf({ ...recipeOf(rows[at]), a: b.door } as Recipe); rows[rows.indexOf(h.row)] = h.row = rowOf(b as unknown as Recipe);
  }
  return { plan, houses, things, shifted, meshOf };
}
