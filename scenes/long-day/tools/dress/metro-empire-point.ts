// Empire Point's dressing script (make dress CITY=metro-empire-point): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("metro-empire-point");
const at = (r: Recipe) => r.at as [number, number, number];

// The sides of a rectangle that face a street, and the kerb doors and the blade signs' posts on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const doors = (D.file.blocks[D.blocks.indexOf(b)] as any).doors as ({ side: number; a: number; n: number; half: number; y?: number } | null)[] | undefined;
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of doors ?? []) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
}
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- buildings ----------------------------------------------------------------------------------
for (const b of D.blocks) {
  const x = Math.round(b.x / 60), z = Math.round(b.z / 60), salt = x + 2 * z;
  // (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the crests.)
  b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
  const boards = b.recipes.filter((r) => r.k === "billboard").map((r) => r.r as number[]), under = (R: number[]) => boards.some((q) => Math.abs(q[0] - R[0]) < 5 && Math.abs(q[1] - R[1]) < 5 && Math.abs(q[2] - R[2]) < 5);
  if (boards.length && b.recipes.some((r) => r.k === "podiumTower")) b.recipes = b.recipes.filter((r) => r.k !== "billboard");
  let i = 0;
  for (const r of b.recipes) {
    const v = ((salt + i) % 6 + 6) % 6;
    if (r.k === "shop") {
      const F = fronts(b, r, 0.5), R = r.rect as number[];
      into(r, "empShop", { rect: R, floors: r.floors, wall: r.wall, ...(r.tile !== undefined ? { tile: r.tile } : {}), ...F, v, ...(under(R) ? { low: true } : {}) }); i++;
      for (const f of F.f) if (F.f.includes((f + 1) % 4)) {
        const [, [cx, cz]] = corner(R, f), [ox, oz] = at(r), top = 0.15 + 4.2 + 3.4 * ((r.floors as number) - 1);
        D.addToBlock(b.id, "empWheel", [ox + cx, oz + cz, 0], { y: Math.round((top + 2.6 + 1.1 + 1.6) * 100) / 100, v });
      }
    } else if (r.k === "court") { into(r, "empCourt", { rect: r.rect, wall: r.wall, floors: r.floors, side: r.side, tile: r.tile, ...fronts(b, r, 3), v }); i++; }
    else if (r.k === "podiumTower") { const { k: _k, at: _a, t: _t, s: _s, ...q } = r; into(r, "empTower", { ...q, ...fronts(b, r, 0.7), v }); i++; }
  }
  for (let side = 0; side < 4; side++) {
    const row = b.recipes.filter((r) => r.k === "rowHouse" && r.side === side).sort((p, q) => (p.a0 as number) - (q.a0 as number));
    row.forEach((r, j) => into(r, "empRow", { side, a0: r.a0, a1: r.a1, n0: r.n0, wall: r.wall, floors: r.floors, tile: r.tile, rise: Math.min(j, row.length - 1 - j, 3), v: (((salt + side) % 3 + 3) % 3) + 3 * (j % 2) }));
  }
}

// The doors stay where the stock walls had them: the piers and canopies are laid out round them, and
// each is listed as a placed door, as a row house's is, since a pier would otherwise end the wall it is
// looked for in (tools/doorprobe.ts).
D.blocks.forEach((b, i) => {
  if (!b.recipes.some((r) => /^emp(Shop|Court|Tower)$/.test(r.k))) return;
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side));
  for (const q of ((D.file.blocks[i] as any).doors ?? []) as ({ side: number; a: number; n: number; y?: number } | null)[]) if (q && !q.y && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", [b.x, b.z, 0], { side: q.side, a: q.a, n: q.n });
});

// ---- streets ------------------------------------------------------------------------------------
// A sun in every junction of four arms, and gates across the streets the truck drives most.
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) {
  const st = D.streets[n.arms[0].street];
  D.addToStreet(st.id, "empSun", [n.x, n.z, 0], { v: (((n.x + 2 * n.z) / 60 | 0) % 3 + 3) % 3 });
}
const gates: [number, number][] = [];
for (const [st] of D.busiest(400)) {
  if (gates.length >= 44) break;
  if (st.tags.elevated || st.tags.freeway || st.len < 50) continue;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (gates.some(([x, z]) => Math.hypot(x - mx, z - mz) < 110)) continue;
  D.cap = Infinity;
  const G = D.gantry(st.id, st.len / 2, { r: 0.75, reach: 14, over: ["tree", "lamp"] });
  D.cap = 12_000;
  if (!G) continue;
  D.addToStreet(st.id, "empGate", G.at, { half: G.half, v: gates.length % 3 });
  gates.push([mx, mz]);
}
console.log("gates", gates.map((g) => g.map(Math.round).join(",")).join("  "));

// The spire's foot on its park: the trees under it go.
D.edit((r, { block }) => !(block && block.id === 294 && (r.k === "tree" || r.k === "conifer") && Math.abs(at(r)[0] + (r.x as number) - 459) < 15 && Math.abs(at(r)[1] + (r.z as number) - 46) < 15));
D.write();
