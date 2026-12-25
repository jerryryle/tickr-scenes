// North Harbor's dressing script (make dress CITY=port-north-harbor): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { frontPt } from "../../src/shapes.ts";
import { historyOf, streetBlock } from "../streethistory.ts";

const D = await dresser("port-north-harbor");
const at = (r: Recipe) => r.at as Place, r2 = (v: number) => Math.round(v * 100) / 100;

// The buildings of the streets' history go up first, so that what stands on the streets is placed among them. make streets ARGS=port-north-harbor
// comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as Place, ...r })), ...b.recipes.filter((r) => r.k === "bladeSigns")];
D.rebuilt();

// ---- trees --------------------------------------------------------------------------------------
// Every broad tree stays, and a shrub stands where each conifer did.
// (Each tree keeps its kind's place in the style's list, all of them broad in this look, for the search for doors:
// tools/doorprobe.ts.)
const trees: { x: number; z: number; r: number }[] = [], stood = (r: Recipe) => JSON.stringify([r.at ?? r.t, r.x, r.z]);
const kinds = new Map([...D.plan.contents!.blocks.values(), ...D.plan.contents!.tiles.values()].flat().filter((r) => r.k === "tree").map((r) => [stood(r), r.kind]));
D.edit((r) => {
  if (r.k === "conifer") { r.k = "norShrub"; delete r.c; }
  if (r.k === "tree") {
    const [ox, oz, rot] = (r.at as Place | undefined) ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
    trees.push({ x, z, r: r.r as number });
    r.kind = kinds.get(stood(r)) ?? r.kind;   // (a tree of the history's gardens is not in the stock files)
  }
});

// Whether the sea is within d m of (x, z).
const wet = (x: number, z: number, d: number) => [0, 1, 2, 3].some((i) => D.plan.outline.inSea(x + [d, 0, -d, 0][i], z + [0, d, 0, -d][i]));

// ---- cranes -------------------------------------------------------------------------------------
// The great cranes stand astride the streets where the truck most often has one ahead of it, 45 to 420 m down the
// street it is driving: each in turn where it adds the most.
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
const sees = D.busiest(700).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > 45 && f < 420 && o < 8 ? [i] : []; }) }; });
const seen = new Set<number>(), taken: [number, number][] = [], far = (x: number, z: number, d: number) => taken.every(([a, c]) => Math.hypot(a - x, c - z) > d);
// A post of half width w keeps out of every tree's crown as well as of what stands on the pavement. A street
// with no such place has none.
const bare = (x: number, z: number, w: number) => trees.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + w);
// Streets where a recorded camera had a post or a string at its lens or across the truck most often, which have none.
const filmed = new Set([34, 39, 80, 199, 709, 744, 756, 821, 884]);
let cranes = 0;
D.cap = Infinity;
while (cranes < 8 && sees.length) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((n, h) => n + (seen.has(h) ? 0 : 1), 0), best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p)), st = best.st, half = r2(st.half - st.kerb + 0.6 + 0.3);
  sees.splice(sees.indexOf(best), 1);
  if (st.len < 50 || filmed.has(st.id) || !far(...(D.onStreet(st.id, st.len / 2).slice(0, 2) as [number, number]), 170)) continue;
  let done = false;
  for (const gap of [14, 12, 10, 8]) for (let k = 0; k <= 12 && !done; k++) for (const e of k ? [-1, 1] : [1]) {
    if (done) break;
    const s = st.len / 2 + e * k, L = [-gap / 2, gap / 2].flatMap((g) => [-half, half].map((o) => D.onStreet(st.id, s + g, o)));
    if (!L.every(([x, z]) => D.clear(x, z, 0.6) && bare(x, z, 0.5))) continue;
    // (The boom reaches over the roofs on one side or the other: it needs them under 30 m, and under the box it carries.)
    const c = D.onStreet(st.id, s), side = [0, Math.PI].find((t) => { const q: Place = [c[0], c[1], c[2] + t]; for (let o = -20; o <= 44; o += 2) for (const a of o > -7 && o < 41 ? [-6.1, -3, 0, 3, 6.1] : [0]) if (D.topAt(...frameApply({ ox: q[0], oz: q[1], rot: q[2] }, a, o)) > 26) return false; return true; });
    if (side === undefined) continue;
    for (const [x, z] of L) D.stand(x, z, 0.6);
    D.addToStreet(st.id, "norCrane", [c[0], c[1], c[2] + side], { half, gap, v: cranes }); taken.push([c[0], c[1]]); cranes++; best.hits.forEach((h) => seen.add(h)); done = true;
  }
}
console.log(`cranes ${taken.map((g) => g.map(Math.round).join(",")).join("  ")}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
// Yard gantries over the next streets, and strings of flags over the busiest few by the water.
let gantries = 0, strings = 0, flown = 0;
const span = (st: (typeof D.streets)[number], r: number) => {
  const half = st.half - st.kerb + r + 0.3;
  for (let k = 0; k <= 26; k++) for (const s of k ? [st.len / 2 + k / 2, st.len / 2 - k / 2] : [st.len / 2]) {
    const L = [-half, half].map((o) => D.onStreet(st.id, s, o));
    if (!L.every(([x, z]) => D.fits(x, z) && D.clear(x, z, r) && bare(x, z, r))) continue;
    for (const [x, z] of L) D.stand(x, z, r);
    return { at: D.onStreet(st.id, s), half };
  }
  return null;
};
for (const [st] of D.busiest(700)) {
  if (!st.inCity || st.len < 50 || filmed.has(st.id)) continue;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (gantries < 46 && far(mx, mz, 100)) { const G = span(st, 0.55); if (G) { D.addToStreet(st.id, "norGantry", G.at, { half: r2(G.half), v: gantries++ }); taken.push([mx, mz]); continue; } }
  // (Every place with room is counted, flags or none, so that the rest of the town keeps its places.)
  if (strings < 260 && far(mx, mz, 50)) { const G = span(st, 0.15); if (G) { if (flown < 6 && st.id !== 659 && wet(mx, mz, 200)) { D.addToStreet(st.id, "norFlags", G.at, { half: r2(G.half), v: strings }); flown++; } strings++; taken.push([mx, mz]); } }
}
D.cap = 12_000;
// Yellow hatching at the six busiest crossings by the water.
const crossings = D.G.nodes.filter((n) => n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity) && wet(n.x, n.z, 260)).map((n) => ({ n, w: D.nearShare(n.x, n.z, 30) })).sort((p, q) => q.w - p.w);
for (const { n } of crossings.slice(0, 6)) D.addToStreet(n.arms[0].street, "norHatch", [n.x, n.z, 0]);

// ---- containers ---------------------------------------------------------------------------------
// Stacks behind the pavements of the works, the likeliest to be passed first, and containers on end by the homes.
// (A camera in the street films each truck that backs into a dock, so none stands within 24 m of a dock's mouth.)
const mouths = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "dock").map((r) => { const [x, z] = frontPt((r.L as { side: number }).side, 30, -4), q = at(r); return [q[0] + x, q[1] + z]; }));
// (Strips along two sides of a block can meet at its corner: the first has it.)
const laid: number[][] = [], lay = ([x, z, rot]: Place, len: number) => { const along = Math.abs(Math.cos(rot)) > 0.7, hx = (along ? len : 2.5) / 2 + 0.3, hz = (along ? 2.5 : len) / 2 + 0.3; if (laid.some(([a, b, p, q]) => Math.abs(a - x) < p + hx && Math.abs(b - z) < q + hz)) return false; laid.push([x, z, hx, hz]); return true; };
let stacks = 0, pods = 0;
const strips = D.blocks.flatMap((b) => b.b.inCity && !b.b.water ? D.faces(b.id).flatMap((f) => D.strips(f, { depth: 2.7, min: 2.9 }).slice(0, 2).map((q) => ({ b, q, n: D.nearShare(q.at[0], q.at[1], 45) }))) : []).sort((p, q) => q.n - p.n);
for (const { b, q } of strips) {
  if (D.tris(q.at[0], q.at[1]) > 10_500 || mouths.some(([x, z]) => Math.hypot(x - q.at[0], z - q.at[1]) < 24)) continue;
  if (Math.hypot(q.at[0] - 538.25, q.at[1] - 629) < 1) continue;   // (a yard left open, though its tile has the triangles for a stack)
  const v = Math.floor(D.rand(q.at[0], q.at[1], 5) * 60);
  if (q.len >= 6.6 && b.district !== "residential") { const len = q.len >= 12.8 ? 12.19 : 6.06; if (!lay(q.at, len + 2.2)) continue; D.addToBlock(b.id, "norStack", q.at, { len, n: 1 + (v % 3), v }); stacks++; }
  // (A place with room for a container on end is kept free past the first 40, so that no stack takes it.)
  else if (lay(q.at, 2.5) && pods < 40) { D.addToBlock(b.id, "norPod", q.at, { v }); pods++; }
}
// What is large stands where it may: each leg on a dry pavement, clear of the carriageway and of every building, and
// the box under each girder or boom over nothing that reaches up to it.
const faults: string[] = [], large = [...D.streetRecipes].flatMap(([id, l]) => l.filter((r) => r.k === "norCrane" || r.k === "norGantry").map((r) => ({ id, r })));
for (const { id, r } of large) {
  const [x, z, rot] = at(r), h = r.half as number, crane = r.k === "norCrane", g = crane ? (r.gap as number) / 2 : 0, P = (a: number, o: number) => frameApply({ ox: x, oz: z, rot }, a, o);
  const legs = [-g, g].flatMap((a) => [P(a, -h), P(a, h)]), stop = (why: string) => { faults.push(`the ${r.k} at ${Math.round(x)}, ${Math.round(z)} (street ${id}) ${why}`); };
  for (const [px, pz] of legs) {
    if (D.streets.some((q) => { const [s, o] = D.G.toStreet(q.id, px, pz); return s > 0 && s < q.len && Math.abs(o) < q.half - q.kerb + 0.5; })) stop("has a leg in a carriageway");
    if (D.G.blockAt(px, pz)?.water) stop("has a leg in the water");
    if ([-0.35, 0, 0.35].some((a) => [-0.35, 0, 0.35].some((o) => D.topAt(px + a, pz + o) > 2.5))) stop("has a leg in a building or a tree");
  }
  // (A gantry's box crosses 15.3 m up from kerb to kerb, a crane's 27.2 m up from 4 m behind its middle to 38 m before it.)
  const [o0, o1, y] = crane ? [-4, 38, 27] : [2.2 - h, h - 2.2, 15];
  for (let o = o0 - 1.2; o <= o1 + 1.2; o += 1.2) for (let a = -6.1; a <= 6.1; a += 1.22) if (D.topAt(...P(a, o)) > y) stop("carries its box through something");
  if (D.topAt(x, z) > 1) stop("stands over something");
}
if (faults.length) throw new Error([...new Set(faults)].join("\n"));
console.log(`${cranes} cranes, ${gantries} gantries, ${flown} strings of ${strings} places, ${stacks} stacks of ${strips.length} strips, ${pods} pods`);
D.write();
