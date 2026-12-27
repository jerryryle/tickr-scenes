// Dry Gulch's dressing script (make dress CITY=desert-dry-gulch). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { DGU_MARKS, DGU_ROOM } from "../../src/city-desert/dry-gulch-look.ts";
import { frameApply } from "../../src/placed.ts";
import { SVL_KINDS } from "../../src_world/designs/silver/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns } from "./hillhouses.ts";

const D = await dresser("desert-dry-gulch", { stock: "6dd07f6" });
// The buildings of the streets' history go up first. make streets ARGS=desert-dry-gulch comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, SVL_KINDS, [0xb8a88c, 0x8a4a34, 0xd8c49c, 0x7f8f8a, 0xc49a64, 0x6f5a48, 0xa8a49a, 0x9a5a38, 0xe0d0a8, 0x5f7268], [0x9a5538, 0x8f9694, 0x6a5444, 0xb06a40, 0x5a5f60, 0x7a4632, 0xa8a69c]);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const dgdNear = (x: number, z: number, r: number) => DGU_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < DGU_ROOM[k] + r);
const dgdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !dgdNear(...(dgdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? dgdNear(...(dgdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && dgdNear(...(dgdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of DGU_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, DGU_ROOM[k] / 2, DGU_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
