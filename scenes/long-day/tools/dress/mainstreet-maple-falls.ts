// Maple Falls's dressing script (make dress CITY=mainstreet-maple-falls). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { MPF_MARKS, MPF_ROOM } from "../../src/city-mainstreet/maple-falls-look.ts";
import { frameApply } from "../../src/placed.ts";
import { LGL_KINDS } from "../../src_world/designs/alpine/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns, thinWoods } from "./hillhouses.ts";

const D = await dresser("mainstreet-maple-falls", { stock: "5d7f8e9" });
// The buildings of the streets' history go up first. make streets ARGS=mainstreet-maple-falls comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, LGL_KINDS, [0x8a3a2c, 0xc88a44, 0x6a4a38, 0x4f6a54, 0xd8b070, 0xe8d8b4, 0xa85a34, 0xf0e4c8, 0x7a3a44], [0x5a4a40, 0x6a6460, 0x7a4a38, 0x4f5a54, 0x3f4448, 0x7a3f34, 0x6a5a4c]);
thinWoods(D, 0.86);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const mpfdNear = (x: number, z: number, r: number) => MPF_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < MPF_ROOM[k] + r);
const mpfdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !mpfdNear(...(mpfdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? mpfdNear(...(mpfdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && mpfdNear(...(mpfdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of MPF_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, MPF_ROOM[k] / 2, MPF_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
