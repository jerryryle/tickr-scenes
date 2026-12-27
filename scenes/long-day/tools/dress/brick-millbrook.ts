// Millbrook's dressing script (make dress CITY=brick-millbrook). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { MBK_MARKS, MBK_ROOM } from "../../src/city-brick/millbrook-look.ts";
import { frameApply } from "../../src/placed.ts";
import { SDL_KINDS } from "../../src_world/designs/spindle/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns } from "./hillhouses.ts";

const D = await dresser("brick-millbrook", { stock: "6dd07f6" });
// The buildings of the streets' history go up first. make streets ARGS=brick-millbrook comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, SDL_KINDS, [0xf0ebdc, 0xa8452f, 0xd8c890, 0x8fa8b8, 0xb8c4a0, 0xe4d8b4, 0x7f9a90, 0xc88a78, 0x4a5058, 0xe8e4d8], [0x4a5560, 0x5a5358, 0x6a6258, 0x6f7a72, 0x7a5a4c, 0x3f4448, 0x5a5a58]);
// No tree, rock or garden stands under a landmark, and no building or road is in its way.
const mbkdNear = (x: number, z: number, r: number) => MBK_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < MBK_ROOM[k] + r);
const mbkdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !mbkdNear(...(mbkdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock"].includes(r.k) && r.x !== undefined ? mbkdNear(...(mbkdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && mbkdNear(...(mbkdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of MBK_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, MBK_ROOM[k] / 2, MBK_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
