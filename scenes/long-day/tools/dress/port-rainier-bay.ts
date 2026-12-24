// Rainier Bay's dressing script (make dress CITY=port-rainier-bay): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { recipeOf } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { dresser } from "./kit.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { BLOCK } from "../../src/grid.ts";
import { RAI_LAWNS } from "../../src/city-port/rainier-bay-look.ts";

const D = await dresser("port-rainier-bay");
// The buildings of the streets' history go up first, so that what stands on the streets is placed among them. make streets ARGS=port-rainier-bay
// comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r) && !b.b.square || r.k === "bladeSigns"), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();
// The stock's broad trees, by place, from the stock files that the dresser has just written out: it gives every
// tree a kind of the look's own.
const treeAt = (r: Recipe) => `${r.at ?? r.t} ${r.x} ${r.z}`;
const stockRows = (Object.values(await import(`file://${(globalThis as any).process.cwd()}/build/dress/port-rainier-bay/stock/rainier-bay-contents.ts`))[0]) as any;
const broad = new Set([...Object.values(stockRows.blocks), ...Object.values(stockRows.streets), stockRows.outskirts].flat().map((q) => recipeOf(q as any)).filter((r) => r.k === "tree" && r.kind === 2).map(treeAt));

// ---- the trees ----------------------------------------------------------------------------------
// Half the broad trees are cherries, a fifth are red maples and the rest are green. A third of the
// stock conifers among those stay conifers. (A tree's place in rainier-bay-look.ts greens is its colour in every season.)
D.edit((r) => {
  if (r.k === "tree") {
    const [ox, oz] = (r.at as number[] | undefined) ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60], u = D.rand(ox + (r.x as number), oz + (r.z as number), 1), v = D.rand(ox + (r.x as number), oz + (r.z as number), 2);
    if (u < 0.56) { r.kind = 0; r.g = Math.floor(v * 3); } else if (u < 0.74) { r.kind = 0; r.g = 3; } else { r.kind = v < 0.35 && !broad.has(treeAt(r)) ? 1 : 0; r.g = v < 0.6 ? 5 : 4; }
  }
});

// ---- the Market Hall ----------------------------------------------------------------------------
// It fills block 357 in place of a park: its walls stand 0.4 m inside the block's edges, where the four
// pavilions' fronts did.
{
  const b = D.blocks[357], g = b.recipes.find((r) => r.k === "ground")!, [ox, oz] = g.at!, O = (g.pts as number[][]).map(([x, z]) => [x + ox, z + oz]);
  const c = [(O[0][0] + O[2][0]) / 2, (O[0][1] + O[2][1]) / 2], near = (sx: number, sz: number) => O.reduce((p, q) => (q[0] * sx + q[1] * sz > p[0] * sx + p[1] * sz ? q : p));
  const C = [near(-1, 1), near(1, 1), near(1, -1), near(-1, -1)];   // (south-west, south-east, north-east, north-west)
  const E = C.map((p, i) => { const q = C[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; return { p: [p[0] + n[0] * 0.4, p[1] + n[1] * 0.4], d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }; });
  const meet = (a: (typeof E)[0], e: (typeof E)[0]) => { const k = a.d[0] * e.d[1] - a.d[1] * e.d[0], t = ((e.p[0] - a.p[0]) * e.d[1] - (e.p[1] - a.p[1]) * e.d[0]) / k; return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; };
  const pts = E.map((e, i) => meet(E[(i + 3) % 4], e)).map((p) => p.map((v, k) => Math.round((v - c[k]) * 100) / 100));
  b.recipes = b.recipes.filter((r) => r.k === "ground");
  D.addToBlock(b.id, "raiHall", [c[0], c[1], 0], { pts });
}
// The hall's doors are the four its block lists.
{
  const b = D.blocks[357];
  for (const q of ((D.file.blocks[357] as any).doors ?? []) as ({ side: number; a: number; n: number; h: number } | null)[]) if (q) D.addToBlock(b.id, "raiDoor", [b.x, b.z, 0], { side: q.side, a: q.a, n: q.n, h: q.h });
}
// The landmarks' lawns lose the trees that would stand in them.
D.edit((r, { block }) => {
  if (!block || (r.k !== "tree" && r.k !== "conifer")) return;
  const [ox, oz, h] = r.at ?? [block.x - 39, block.z - 39, 0], x = r.x as number, z = r.z as number, X = ox + Math.cos(h) * x + Math.sin(h) * z, Z = oz - Math.sin(h) * x + Math.cos(h) * z;
  if (RAI_LAWNS.some(([mx, mz, q]) => Math.hypot(X - mx, Z - mz) < q)) return false;
});

// ---- the river ----------------------------------------------------------------------------------
// Houseboats along both quays, 4 m clear of every bridge, with a seaplane in place of every seventh.
let boats = 0, planes = 0;
for (const st of D.streets) {
  if (st.name !== "39th St" && st.name !== "40th St") continue;
  const n = Math.floor((st.len - 26) / 26) + 1, from = (st.len - (n - 1) * 26) / 2;
  for (const off of [-1, 1]) for (let i = 0; i < n; i++) {
    const s = from + i * 26, [x, z, rot] = D.onStreet(st.id, s, off * 12.4), far = D.onStreet(st.id, s, off * 16), ends = [-7, 7].map((q) => D.onStreet(st.id, s + q, off * 14));
    if (![[x, z], far, ...ends].every(([a, b]) => D.G.blockAt(a, b)?.water)) continue;
    const v = Math.floor(D.rand(x, z, 4) * 60), at: [number, number, number] = [x, z, off > 0 ? rot : rot + Math.PI];
    if (v % 7 === 6) { const [px, pz] = D.onStreet(st.id, s, off * 18); D.addToStreet(st.id, "raiPlane", [px, pz, rot], { v }); planes++; }
    else { D.addToStreet(st.id, "raiBoat", at, { floors: v % 3 ? 2 : 1, v }); boats++; }
  }
}

// ---- over the streets ---------------------------------------------------------------------------
// One pair of leaping fish at the South Gate, and strings of lanterns over the streets round the Market Hall.
const over: [number, number][] = [];
let fish = 0, strings = 0;
const spans = (kind: "raiFish" | "raiString", r: number, apart: number, most: number, streets: typeof D.streets) => {
  let n = 0;
  for (const st of streets) {
    if (n >= most) break;
    if (!st.inCity || st.len < 45 || st.tags.elevated || st.tags.freeway) continue;
    const [mx, mz] = D.onStreet(st.id, st.len / 2);
    if (Math.hypot(mx - 700, mz - 311) < 45 && kind === "raiFish") continue;
    if (over.some(([x, z]) => Math.hypot(x - mx, z - mz) < apart)) continue;
    const G = D.gantry(st.id, st.len / 2, { r, reach: 12, over: ["tree"] });
    if (!G) continue;
    D.addToStreet(st.id, kind, G.at, { half: Math.round(G.half * 100) / 100, v: n }); over.push([G.at[0], G.at[1]]); n++;
  }
  return n;
};
const busy = D.busiest(700).map(([st]) => st);
// (The South Gate, where a visit comes in.)
fish += spans("raiFish", 0.9, 0, 1, [D.streetNear(429, 700, "Spruce Ave")]);
strings = spans("raiString", 0.15, 52, 12, busy.filter((st) => { const [x, z] = D.onStreet(st.id, st.len / 2); return Math.hypot(x - 700, z - 311) < 230; }));

// ---- behind the pavements -----------------------------------------------------------------------
// Market stalls in fives along Market Ave's open side, with rows of tulips beyond them.
let stalls = 0;
const tulips: number[] = [];
for (const st of D.streets) {
  if (st.name !== "Market Ave") continue;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (mx < 700 || mz < -470 || mz > 430) continue;
  if ([-169, 192, 611].some((q) => Math.abs(q - mz) < 31 + st.len / 2 - 30 && Math.abs(q - mz) < 25)) continue;
  D.addToStreet(st.id, "raiTulips", [744, mz, Math.PI / 2], { w: Math.round(Math.min(st.len - 16, 46)), d: 30, v: tulips.length }); tulips.push(mz);
  if (mz > 200) for (let i = -2; i <= 2; i++) { D.addToStreet(st.id, "raiStall", [740.8, mz + i * 5.4, -Math.PI / 2], { v: stalls }); stalls++; }
}
// A few racks of canoes on the open strips near the river, the likeliest to be passed first.
const strips: { x: number; z: number; b: number; at: [number, number, number] }[] = [], water = D.blocks.filter((b) => b.b.water);
for (const b of D.blocks) if (b.b.inCity && !b.b.water && b.id !== D.blocks[357].id && water.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 130)) for (const f of D.faces(b.id)) for (const q of D.strips(f, { depth: 1.8, min: 6.8 }).slice(0, 1)) strips.push({ x: q.at[0], z: q.at[1], b: b.id, at: q.at });
const rank = strips.map((q) => ({ q, n: D.nearShare(q.x, q.z, 45) })).sort((p, q) => q.n - p.n), put: [number, number][] = [];
for (const { q } of rank) {
  if (put.length >= 8) break;
  if (put.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < 120)) continue;
  D.addToBlock(q.b, "raiRack", q.at, { v: put.length }); put.push([q.x, q.z]);
}
console.log(`${boats} houseboats, ${planes} seaplanes, ${fish} pair of fish, ${strings} strings, ${stalls} market stalls, ${put.length} racks of canoes`);

D.write();
