// Twin Peaks Bay's dressing script (make dress CITY=coastal-twin-peaks-bay). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { TPK_MARKS, TPK_ROOM } from "../../src/city-coastal/twin-peaks-bay-look.ts";
import { frameApply } from "../../src/placed.ts";
import { CBL_KINDS } from "../../src/streetcablehill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns } from "./hillhouses.ts";

const D = await dresser("coastal-twin-peaks-bay", { stock: "dc25192" });
// The buildings of the streets' history go up first. make streets ARGS=coastal-twin-peaks-bay comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, CBL_KINDS, [0xd8a030, 0x3f8f9a, 0xc8503a, 0x6fa070, 0xe8c8a0, 0x4a6f9a, 0xd87a8a, 0xf0ead8, 0x8a5a7a, 0x9fc4c0], [0xa8483a, 0x6a7a80, 0x8a5a48, 0x5a6a70, 0x7f8a84, 0x3f4a50, 0xb0683f]);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const tpkdNear = (x: number, z: number, r: number) => TPK_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < TPK_ROOM[k] + r);
const tpkdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !tpkdNear(...(tpkdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? tpkdNear(...(tpkdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && tpkdNear(...(tpkdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of TPK_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, TPK_ROOM[k] / 2, TPK_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
