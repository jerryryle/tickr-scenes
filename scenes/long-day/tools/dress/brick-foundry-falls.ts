// Foundry Falls's dressing script (make dress CITY=brick-foundry-falls). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { FFL_BARE, FFL_MARKS, FFL_ROOM } from "../../src/city-brick/foundry-falls-look.ts";
import { frameApply } from "../../src/placed.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";

const D = await dresser("brick-foundry-falls", { stock: "5d7f8e9" });
// The buildings of the streets' history go up first. make streets ARGS=brick-foundry-falls comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const ffldNear = (x: number, z: number, r: number) => FFL_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < FFL_ROOM[k] + r);
const ffldSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !ffldNear(...(ffldSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? ffldNear(...(ffldSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && ffldNear(...(ffldSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of FFL_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, FFL_ROOM[k] / 2, FFL_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
// The works leave room for each billboard and mural.
for (const b of D.blocks) for (const r of b.recipes) if ((r.k === "billboard" || r.k === "mural") && !FFL_BARE.some(([x, z, board, ...walls]) => x === r.at?.[0] && z === r.at?.[1] && (r.k === "mural" ? walls.length : board))) throw new Error(`the ${r.k} at ${r.at} is not in FFL_BARE`);
D.write();
