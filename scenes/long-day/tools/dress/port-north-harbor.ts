// North Harbor's dressing script (make dress CITY=port-north-harbor): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock, Place } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { kerbDoors } from "../../src/city.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { CURB_H } from "../../src/grid.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("port-north-harbor");
const at = (r: Recipe) => r.at as Place, r2 = (v: number) => Math.round(v * 100) / 100;

// The sides of a rectangle that face a street, and the kerb doors and the blade signs' posts on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const doors = (D.file.blocks[D.blocks.indexOf(b)] as any).doors as ({ side: number; a: number; n: number; half: number; y?: number } | null)[] | undefined;
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, r2(u)); }
  };
  for (const q of doors ?? []) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
}
// The painted door that facadeBox puts in the middle bay of a home's front (unless the block lists one there).
function painted(r: Recipe, side: number, F: { d?: number[] }) {
  const [[ax, az], [bx, bz]] = corner(r.rect as number[], side), L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3.4)), u = r2((Math.floor(n / 2) + 0.5) / n * L), d = F.d ?? [];
  for (let i = 0; i < d.length; i += 3) if (d[i] === side && Math.abs(d[i + 1] - u) < 1.9) return;
  F.d = [...d, side, u, 0.62];
}

// ---- trees --------------------------------------------------------------------------------------
// A port has few trees: the conifers go, and three in five of the rest, which opens the fronts to the street.
// Street trees within 16 m of a listed door stay, since tools/doorprobe.ts reads a wall's ends between them.
const listed = D.blocks.flatMap(({ b }) => b.inCity && !b.water ? kerbDoors(D.plan, b.kx, b.kz).filter((d) => d !== null) : []);
D.edit((r, { block }) => {
  if (r.k === "conifer") return false;
  if (r.k === "tree") {
    const [x, z] = (r.at as number[] | undefined) ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60], X = x + (r.x as number), Z = z + (r.z as number);
    return (!block && listed.some((d) => Math.hypot(d.x - X, d.z - Z) < 16)) || D.rand(X, Z, 1) > 0.6;
  }
  if (r.k === "shop") { delete r.awning; delete r.neon; }
});

// ---- buildings ----------------------------------------------------------------------------------
for (const b of D.blocks) {
  const salt = Math.round(b.x / 60) * 5 + Math.round(b.z / 60) * 7; let i = 0;
  for (const r of [...b.recipes]) {
    const v = (((salt + i * 3) % 60) + 60) % 60, R = r.rect as number[], put = (k: string, top: number, F: object, more = {}) => { if ((F as { f: number[] }).f.length) D.addToBlock(b.id, k, at(r), { rect: R, top: r2(top), ...F, v, ...more }); };
    if (r.k === "shop") { put("norShop", CURB_H + 4.2 + 3.4 * ((r.floors as number) - 1), fronts(b, r, 0.5)); i++; }
    else if (r.k === "court") { const F = fronts(b, r, 3); painted(r, r.side as number, F); put("norFlats", CURB_H + 3.4 + 3.2 * ((r.floors as number) - 1), F); i++; }
    else if (r.k === "podiumTower") { put("norTower", CURB_H + 5 + 3.6 * ((r.pod as number) - 1), fronts(b, r, 0.7)); i++; }
    else if (r.k === "house") {
      const box = D.rand(b.x + R[0], b.z + R[1], 3) < 0.6, F = fronts(b, r, 5);
      // (A container lies on a flat roof.)
      if (box) { r.bungalow = true; delete r.gable; delete r.chimney; }
      F.f = [r.front as number, ...F.f.filter((f) => f !== r.front)]; painted(r, r.front as number, F); put("norHome", CURB_H + 3 * (r.floors as number), F, box ? { box: true } : {}); i++;
    } else if (r.k === "garage") D.addToBlock(b.id, "norGarage", at(r), { side: r.side, v });
  }
}

// ---- cranes -------------------------------------------------------------------------------------
// The great cranes stand astride the streets where the truck most often has one ahead of it, 45 to 420 m down the
// street it is driving: each in turn where it adds the most.
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
const sees = D.busiest(700).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > 45 && f < 420 && o < 8 ? [i] : []; }) }; });
const seen = new Set<number>(), taken: [number, number][] = [], over = ["tree", "lamp"], far = (x: number, z: number, d: number) => taken.every(([a, c]) => Math.hypot(a - x, c - z) > d);
let cranes = 0;
D.cap = Infinity;
while (cranes < 8 && sees.length) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((n, h) => n + (seen.has(h) ? 0 : 1), 0), best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p)), st = best.st, half = r2(st.half - st.kerb + 0.6 + 0.3);
  sees.splice(sees.indexOf(best), 1);
  if (st.len < 50 || !far(...(D.onStreet(st.id, st.len / 2).slice(0, 2) as [number, number]), 170)) continue;
  let done = false;
  for (const gap of [14, 12, 10, 8]) for (let k = 0; k <= 12 && !done; k++) for (const e of k ? [-1, 1] : [1]) {
    if (done) break;
    const s = st.len / 2 + e * k, L = [-gap / 2, gap / 2].flatMap((g) => [-half, half].map((o) => D.onStreet(st.id, s + g, o)));
    if (!L.every(([x, z]) => D.clear(x, z, 0.6, over))) continue;
    // (The boom reaches over the roofs on one side or the other: it needs them under 30 m.)
    const c = D.onStreet(st.id, s), side = [0, Math.PI].find((t) => { const q: Place = [c[0], c[1], c[2] + t]; for (let o = -20; o <= 44; o += 3) if (D.topAt(q[0] + Math.sin(q[2]) * o, q[1] + Math.cos(q[2]) * o) > 26) return false; return true; });
    if (side === undefined) continue;
    for (const [x, z] of L) D.stand(x, z, 0.6, over);
    D.addToStreet(st.id, "norCrane", [c[0], c[1], c[2] + side], { half, gap, v: cranes }); taken.push([c[0], c[1]]); cranes++; best.hits.forEach((h) => seen.add(h)); done = true;
  }
}
console.log(`cranes ${taken.map((g) => g.map(Math.round).join(",")).join("  ")}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
// Yard gantries over the next streets, and strings of flags over the rest that have room.
let gantries = 0, strings = 0;
for (const [st] of D.busiest(700)) {
  if (!st.inCity || st.len < 50) continue;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (gantries < 46 && far(mx, mz, 100)) { const G = D.gantry(st.id, st.len / 2, { r: 0.55, reach: 13, over }); if (G) { D.addToStreet(st.id, "norGantry", G.at, { half: r2(G.half), v: gantries++ }); taken.push([mx, mz]); continue; } }
  if (strings < 260 && far(mx, mz, 50)) { const G = D.gantry(st.id, st.len / 2, { r: 0.15, reach: 13, over: ["tree"] }); if (G) { D.addToStreet(st.id, "norFlags", G.at, { half: r2(G.half), v: strings++ }); taken.push([mx, mz]); } }
}
D.cap = 12_000;
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) D.addToStreet(n.arms[0].street, "norHatch", [n.x, n.z, 0]);

// ---- containers ---------------------------------------------------------------------------------
// Stacks behind the pavements of the works, the likeliest to be passed first, and containers on end by the homes.
// (A camera in the street films each truck that backs into a dock, so none stands within 24 m of a dock's mouth.)
const mouths = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "dock").map((r) => { const [x, z] = frontPt((r.L as { side: number }).side, 30, -4), q = at(r); return [q[0] + x, q[1] + z]; }));
// (Strips along two sides of a block can meet at its corner: the first has it.)
const laid: number[][] = [], lay = ([x, z, rot]: Place, len: number) => { const along = Math.abs(Math.cos(rot)) > 0.7, hx = (along ? len : 2.5) / 2 + 0.3, hz = (along ? 2.5 : len) / 2 + 0.3; if (laid.some(([a, b, p, q]) => Math.abs(a - x) < p + hx && Math.abs(b - z) < q + hz)) return false; laid.push([x, z, hx, hz]); return true; };
let stacks = 0, pods = 0, roofs = 0;
const strips = D.blocks.flatMap((b) => b.b.inCity && !b.b.water ? D.faces(b.id).flatMap((f) => D.strips(f, { depth: 2.7, min: 2.9 }).slice(0, 2).map((q) => ({ b, q, n: D.nearShare(q.at[0], q.at[1], 45) }))) : []).sort((p, q) => q.n - p.n);
for (const { b, q } of strips) {
  if (D.tris(q.at[0], q.at[1]) > 10_500 || mouths.some(([x, z]) => Math.hypot(x - q.at[0], z - q.at[1]) < 24)) continue;
  const v = Math.floor(D.rand(q.at[0], q.at[1], 5) * 60);
  if (q.len >= 6.6 && b.district !== "residential") { const len = q.len >= 12.8 ? 12.19 : 6.06; if (!lay(q.at, len + 2.2)) continue; D.addToBlock(b.id, "norStack", q.at, { len, n: 1 + (v % 3), v }); stacks++; }
  else if (pods < 300 && lay(q.at, 2.5)) { D.addToBlock(b.id, "norPod", q.at, { v }); pods++; }
}
for (const q of D.buildings("shop")) {
  if ((q.r.floors as number) > 2 || D.rand(q.at[0], q.at[1], 6) > 0.75) continue;
  const S = D.roofSpot(q, 7.2, 2.7); if (!S) continue;
  const v = Math.floor(D.rand(q.at[0], q.at[1], 7) * 60); D.addToBlock(q.block.id, "norRoof", S.at, { y: r2(S.y), n: 1 + (v % 2), v }); roofs++;
}
console.log(`${cranes} cranes, ${gantries} gantries, ${strings} strings, ${stacks} stacks of ${strips.length} strips, ${pods} pods, ${roofs} on roofs`);
D.write();
