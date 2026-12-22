// Empire Point's dressing script (make dress CITY=metro-empire-point): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { frontPt } from "../../src/shapes.ts";
import { historyOf, streetBlock } from "../streethistory.ts";

const D = await dresser("metro-empire-point");
const at = (r: Recipe) => r.at as [number, number, number];

// The sides of a rectangle that face a street, and the kerb doors on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
type Door = { side: number; a: number; n: number; half: number; h: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [];
  const doors = kerbDoorsOf(b);
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of doors) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  return { f, ...(d.length ? { d } : {}) };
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
// (A grid block's recipes stand in its tile's frame.)
const originOf = (b: DressBlock): [number, number, number] => [Math.floor(b.x / 60) * 60, Math.floor(b.z / 60) * 60, 0];
// (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the crests.)
for (const b of D.blocks) b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=metro-empire-point comes after this: it puts up the same ones and hangs their canopies, signs and suns.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes, ["empGrand"])) { const [ox, oz] = originOf(b); b.recipes = [...historyOf(D.plan, b.b).map((r) => ({ ...r, at: [ox, oz, 0] as [number, number, number] })), ...b.recipes.filter((r) => r.k === "bladeSigns")]; }
// A grand building's doors stay where the shops in its place had them, and keep their height.
for (const b of grand) for (const q of kerbDoorsOf(b)) if (q && !q.y) D.addToBlock(b.id, "doorSpot", originOf(b), { side: q.side, a: q.a, n: q.n, h: q.h });
D.rebuilt();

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
