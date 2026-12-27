// Brickport's dressing script (make dress CITY=brick-brickport). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { BKP_MARKS, BKP_ROOM } from "../../src/city-brick/brickport-look.ts";
import { frameApply } from "../../src/placed.ts";
import { YCL_KINDS } from "../../src_world/designs/clay/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns, thinWoods } from "./hillhouses.ts";

const D = await dresser("brick-brickport", { stock: "5d7f8e9" });
// The buildings of the streets' history go up first. make streets ARGS=brick-brickport comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, YCL_KINDS, [0xb8604a, 0xd0a870, 0x7a3f42, 0xe0cba0, 0xa04a34, 0xc88058, 0x8f5a50, 0xd8c8a8, 0x9a5a68, 0xb87850], [0x8a3f30, 0x5a5f66, 0xa8583c, 0x4f565c, 0x3f5a52, 0x9a4a34, 0x3f4448]);
thinWoods(D, 0.95);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const bkpdNear = (x: number, z: number, r: number) => BKP_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < BKP_ROOM[k] + r);
const bkpdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !bkpdNear(...(bkpdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? bkpdNear(...(bkpdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && bkpdNear(...(bkpdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of BKP_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, BKP_ROOM[k] / 2, BKP_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
