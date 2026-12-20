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
type Door = { side: number; a: number; n: number; half: number; h: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const doors = kerbDoorsOf(b);
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of doors) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
}
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- the grand buildings -------------------------------------------------------------------------
// The Sunburst, the Ziggurat and the Torch, each in place of a block's shops, with its deliveries at the same kerb
// doors. Of 40 visits 19, 12 and 10 drove past them. They stand 250 m or more from each other, and the nearest
// spire is 108 m from one.
const GRAND: [x: number, z: number][] = [[519, -141], [279, -321], [99, -141]];
const grand = GRAND.map(([x, z], v) => {
  const b = D.blockAt(x, z)!, rects = b.recipes.filter((r) => r.k === "shop").map((r) => r.rect as number[]), r = b.recipes.find((q) => q.k === "shop")!;
  r.rect = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...rects.map((q) => q[i])));
  into(r, "empGrand", { rect: r.rect, d: fronts(b, r, 0.5).d, v });
  b.recipes = b.recipes.filter((q) => q === r || !["shop", "bladeSigns", "parkingLot", "billboard"].includes(q.k));
  return b;
});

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

// One picture to a building, on one side, and none where the same one is near by or along the same street.
// (A dock's picture is the panel 0 or 3, which no building has: empDock.)
const pics: [number, number, number][] = [];
for (const b of D.blocks) for (const r of b.recipes) {
  if (!/^emp(Shop|Court|Tower)$/.test(r.k)) continue;
  const all = r.k === "empShop" ? [5, 2, 4, 1, 6] : [1, 2], F = r.f as number[], v = r.v as number, [ox, oz] = at(r);
  const sides = r.k === "empCourt" ? F.filter((f) => f === r.side) : F.map((_, i) => F[(i + v) % F.length]);
  const pick = sides.flatMap((f) => { const [[ax, az], [bx, bz]] = corner(r.rect as number[], f); return all.map((_, i) => ({ f, p: all[(i + v) % all.length], x: ox + (ax + bx) / 2, z: oz + (az + bz) / 2 })); })
    .find((q) => pics.every(([x, z, p]) => { const dx = Math.abs(x - q.x), dz = Math.abs(z - q.z); return p !== q.p || Math.hypot(dx, dz) > (Math.min(dx, dz) < 24 ? 90 : 40); }));
  if (pick) { r.pic = [pick.f, pick.p]; pics.push([pick.x, pick.z, pick.p]); }
}

// The doors stay where the stock walls had them: the piers and canopies are laid out round them, and
// each is listed as a placed door, as a row house's is, since a pier would otherwise end the wall it is
// looked for in (tools/doorprobe.ts). A grand building's keep the height of the shops' doors they stand in place of.
for (const b of D.blocks) {
  if (!b.recipes.some((r) => /^emp(Shop|Court|Tower|Grand)$/.test(r.k))) continue;
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side));
  for (const q of kerbDoorsOf(b)) if (q && !q.y && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", [b.x, b.z, 0], { side: q.side, a: q.a, n: q.n, ...(grand.includes(b) ? { h: q.h } : {}) });
}

// ---- streets ------------------------------------------------------------------------------------
// A sun in every junction of four arms, and gates across the streets the truck drives most.
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) {
  const st = D.streets[n.arms[0].street];
  D.addToStreet(st.id, "empSun", [n.x, n.z, 0], { v: (((n.x + 2 * n.z) / 60 | 0) % 3 + 3) % 3 });
}
const gates: [number, number][] = [];
const span = (st: (typeof D.streets)[number], tower?: number) => {
  if (st.tags.elevated || st.tags.freeway || st.len < 50) return false;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (gates.some(([x, z]) => Math.hypot(x - mx, z - mz) < 110)) return false;
  D.cap = Infinity;
  const G = D.gantry(st.id, st.len / 2, { r: 0.75, reach: 14, over: ["tree", "lamp"] });
  D.cap = 12_000;
  if (!G) return false;
  D.addToStreet(st.id, "empGate", G.at, { half: G.half, v: gates.length % 3, ...(tower ? { tower } : {}) });
  gates.push([mx, mz]);
  return true;
};
// The spire and nine lower ones stand where the truck most often has one ahead of it, 45 to 420 m down
// the street it is driving: each in turn where it adds the most.
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
const sees = D.busiest(600).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > 45 && f < 420 && o < 8 ? [i] : []; }) }; });
const seen = new Set<number>();
for (let towers = 0; towers < 10 && sees.length;) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((n, h) => n + (seen.has(h) ? 0 : 1), 0);
  const best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
  sees.splice(sees.indexOf(best), 1);
  if (span(best.st, towers ? 2 : 1)) { towers++; best.hits.forEach((h) => seen.add(h)); }
}
console.log(`spires ${gates.map((g) => g.map(Math.round).join(",")).join("  ")}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
for (const [st] of D.busiest(400)) if (gates.length < 50) span(st);
// Art on the garages' roofs.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") D.addToBlock(b.id, "empGarage", at(r), { side: r.side, v: (b.id % 12) });
D.write();
