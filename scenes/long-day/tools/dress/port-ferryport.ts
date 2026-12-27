// Ferryport's dressing script (make dress CITY=port-ferryport). tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { FYP_MARKS, FYP_ROOM } from "../../src/city-port/ferryport-look.ts";
import { frameApply } from "../../src/placed.ts";
import { FYL_KINDS } from "../../src_world/designs/ferry/hill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns } from "./hillhouses.ts";

const D = await dresser("port-ferryport", { stock: "6dd07f6" });
// The buildings of the streets' history go up first. make streets ARGS=port-ferryport comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, FYL_KINDS, [0xf6f4ec, 0xf0e2c0, 0xa8d0d8, 0xf0b8a0, 0x3f7a94, 0xe8d088, 0x8fb8b0, 0x5f7484, 0xc8dcc8], [0x4f5f70, 0x5a6470, 0x9a5a44, 0x5f7f88, 0xa85a48, 0xd0d4d0, 0x4a5a68]);
// No tree, rock, shed or garden stands under a landmark, and no building or road is in its way.
const fypdNear = (x: number, z: number, r: number) => FYP_MARKS.some(([a, b, , k]) => Math.hypot(x - a, z - b) < FYP_ROOM[k] + r);
const fypdSpot = (r: Recipe, x: number, z: number) => { const [ox, oz, rot] = r.at ?? [0, 0, 0]; return frameApply({ ox, oz, rot }, x, z); };
for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (let i = l.length - 1; i >= 0; i--) {
  const r = l[i], pts = r.pts as number[][] | undefined, q = r.rect as number[] | undefined;
  if (r.k === "tree" && pts) { r.pts = pts.filter((p) => !fypdNear(...(fypdSpot(r, p[0], p[1]) as [number, number]), 3)); if (!(r.pts as number[][]).length) l.splice(i, 1); }
  else if (["tree", "rock", "shed"].includes(r.k) && r.x !== undefined ? fypdNear(...(fypdSpot(r, r.x as number, r.z as number) as [number, number]), 3) : r.k === "garden" && q && fypdNear(...(fypdSpot(r, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2) as [number, number]), 4)) l.splice(i, 1);
}
D.rebuilt();
for (const [x, z, , k] of FYP_MARKS) for (let t = 0; t < 16; t++) for (const d of [0, FYP_ROOM[k] / 2, FYP_ROOM[k]]) { const p = x + Math.cos(t * Math.PI / 8) * d, q = z + Math.sin(t * Math.PI / 8) * d; if (D.plan.graph.blockAt(p, q)?.water !== false || D.topAt(p, q) > D.plan.ground.at(p, q) + 1) throw new Error(`the landmark at ${x}, ${z} is not on open ground`); }
D.write();
