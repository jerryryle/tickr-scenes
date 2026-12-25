// Which of a hill town's own houses stands where on its slopes, for the dressing scripts of Red Rock and Dry Gulch.
import { frameApply } from "../../src/placed.ts";
import type { Recipe } from "../../src/contents.ts";
import type { Dresser } from "./kit.ts";

export const hillMiddle = (r: Recipe) => { const [ox, oz, rot] = r.at!, q = r.rect as number[]; return frameApply({ ox, oz, rot }, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2); };
// Gives each hillHouse a `design` and colours that none of its near neighbours has. The town's own drawing takes `design % kinds` as the kind, and the rest of
// the number as the model, whose remainder by the kind's count of shapes picks the shape.
export function hillDesigns(D: Dresser, kinds: number, walls: number[], tops: number[]) {
  const homes: { x: number; z: number; kind: number; wall: number; top: number; shape: number }[] = [];
  for (const b of D.blocks) for (const r of b.recipes) if (r.k === "hillHouse") {
    const [x, z] = hillMiddle(r);
    const pick = (n: number, key: "kind" | "wall" | "top", salt: number) => Array.from({ length: n }, (_, i) => ({ i, c: homes.reduce((s, h) => h[key] === i ? s + Math.max(0, 1 - Math.hypot(h.x - x, h.z - z) / 60) : s, 0) + 0.5 * D.rand(x, z, salt + i) })).sort((m, n) => m.c - n.c)[0].i;
    const h = { x, z, kind: pick(kinds, "kind", 300), wall: pick(walls.length, "wall", 320), top: pick(tops.length, "top", 340), shape: 0 };
    // (Of the shapes of its kind, the one whose nearest copy is furthest off: 30 is a multiple of how many each kind has.)
    const same = homes.filter((q) => q.kind === h.kind), off = (i: number) => Math.min(400, ...same.filter((q) => q.shape % 5 === i % 5 || q.shape % 6 === i % 6).map((q) => Math.hypot(q.x - x, q.z - z))) + 20 * D.rand(x, z, 360 + i);
    h.shape = Array.from({ length: 30 }, (_, i) => i).reduce((m, i) => (off(i) > off(m) ? i : m), 0);
    homes.push(h); r.design = h.kind + kinds * (h.shape + 30 * Math.floor(D.rand(x, z, 400) * 40)); r.wall = walls[h.wall]; r.gable = tops[h.top];
  }
}
// Thins the woods on the slopes: of the trees that have three or more others within 10 m, `share` are felled. Trees are most of a hill town's triangles,
// and one inside a clump is hardly seen.
export function thinWoods(D: Dresser, share: number) {
  const trees: { x: number; z: number; l: Recipe[]; r: Recipe }[] = [], cell = new Map<string, number[]>(), key = (x: number, z: number) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  for (const l of [...D.blocks.map((b) => b.recipes), D.outskirts]) for (const r of l) if (r.k === "tree" && r.x !== undefined) { const [ox, oz, rot] = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number); (cell.get(key(x, z)) ?? cell.set(key(x, z), []).get(key(x, z))!).push(trees.length); trees.push({ x, z, l, r }); }
  const gone = new Set<number>(), around = (i: number) => { const t = trees[i]; let n = 0; for (const dx of [-10, 0, 10]) for (const dz of [-10, 0, 10]) for (const j of cell.get(key(t.x + dx, t.z + dz)) ?? []) if (j !== i && !gone.has(j) && Math.hypot(trees[j].x - t.x, trees[j].z - t.z) < 10) n++; return n; };
  for (let i = 0; i < trees.length; i++) if (around(i) >= 3 && D.rand(trees[i].x, trees[i].z, 500) < share) gone.add(i);
  const fell = new Set([...gone].map((i) => trees[i].r));
  for (const l of new Set(trees.map((t) => t.l))) l.splice(0, l.length, ...l.filter((r) => !fell.has(r)));
  console.log(`${fell.size} of ${trees.length} trees felled`);
}
