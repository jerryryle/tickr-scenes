// Cedar Junction's dressing script (make dress CITY=mainstreet-cedar-junction). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { CDJ_MARKS, CDJ_ROOM } from "../../src/city-mainstreet/cedar-junction-look.ts";
import { frameApply } from "../../src/placed.ts";
import { LDL_KINDS } from "../../src_world/designs/log/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns } from "./hillhouses.ts";

const D = await dresser("mainstreet-cedar-junction", { stock: "5d7f8e9" });
// The buildings of the streets' history go up first. make streets ARGS=mainstreet-cedar-junction comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, LDL_KINDS, [0xa8482f, 0xd8a848, 0x4f7a5c, 0xb8804c, 0xe8dcb8, 0x5a7a90, 0x8a5a3a, 0xb07a48, 0x7a5236], [0x6a4a38, 0x7a5a44, 0x5a5048, 0x4f5f50, 0x3f4a44, 0x4a5058, 0x8a4a34]);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const cdjdNear = (x: number, z: number, r: number) => CDJ_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < CDJ_ROOM[k] + r);
const cdjdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !cdjdNear(...(cdjdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? cdjdNear(...(cdjdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && cdjdNear(...(cdjdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of CDJ_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, CDJ_ROOM[k] / 2, CDJ_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
