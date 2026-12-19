// Grand Central's dressing script (make dress CITY=metro-grand-central): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("metro-grand-central");
const at = (r: Recipe) => r.at as [number, number, number];

// The sides of a rectangle that face a street, and the kerb doors and the blade signs' posts on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
type Door = { side: number; a: number; n: number; half: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of kerbDoorsOf(b)) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
}
// (A grid block's recipes stand in its tile's frame.)
const originOf = (b: DressBlock): [number, number, number] => [Math.floor(b.x / 60) * 60, Math.floor(b.z / 60) * 60, 0];
// The side of a row house's box at the low or high end of its row.
const endOf = (side: number, hi: number) => { const [ax, az] = frontPt(side, 10, 0), [bx, bz] = frontPt(side, 50, 0), k = hi ? 1 : -1, dx = Math.sign(Math.round(bx - ax)) * k, dz = Math.sign(Math.round(bz - az)) * k; return dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3; };
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- buildings ----------------------------------------------------------------------------------
const canopies: [x: number, z: number, side: number, half: number][] = [];   // where one hangs over the pavement
for (const b of D.blocks) {
  const salt = Math.round(b.x / 60) + 2 * Math.round(b.z / 60);
  // (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the copper.)
  b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
  const boards = b.recipes.filter((r) => r.k === "billboard").map((r) => r.r as number[]), under = (R: number[]) => boards.some((q) => Math.abs(q[0] - R[0]) < 5 && Math.abs(q[1] - R[1]) < 5 && Math.abs(q[2] - R[2]) < 5);
  if (boards.length && b.recipes.some((r) => r.k === "podiumTower")) b.recipes = b.recipes.filter((r) => r.k !== "billboard");
  const hang = (r: Recipe, f: number[]) => { for (const side of f) { const [[ax, az], [bx, bz]] = corner(r.rect as number[], side), [ox, oz] = at(r); canopies.push([ox + (ax + bx) / 2, oz + (az + bz) / 2, side, Math.hypot(bx - ax, bz - az) / 2]); } };
  let i = 0;
  for (const r of b.recipes) {
    const v = ((salt + i) % 6 + 6) % 6;
    if (r.k === "shop") { const R = r.rect as number[], F = fronts(b, r, 0.5); into(r, "gctShop", { rect: R, floors: r.floors, wall: r.wall, ...(r.tile !== undefined ? { tile: r.tile } : {}), ...F, v, ...(under(R) ? { low: true } : {}) }); hang(r, F.f); i++; }
    else if (r.k === "court") { const F = fronts(b, r, 3); into(r, "gctCourt", { rect: r.rect, wall: r.wall, floors: r.floors, side: r.side, tile: r.tile, ...F, v }); hang(r, F.f); i++; }
    else if (r.k === "podiumTower") { const { k: _k, at: _a, t: _t, s: _s, sign: _g, ...q } = r, F = fronts(b, r, 0.7); into(r, "gctTower", { ...q, ...F, v }); hang(r, F.f); i++; }
  }
  for (let side = 0; side < 4; side++) {
    const row = b.recipes.filter((r) => r.k === "rowHouse" && r.side === side).sort((p, q) => (p.a0 as number) - (q.a0 as number));
    // (`e`: the sides of its box that look along the row at a cross street, at either end of the block.)
    row.forEach((r, j) => into(r, "gctRow", { ...((e) => e.length ? { e } : {})([[r.a0, 0], [r.a1, 1]].flatMap(([a, hi]) => (hi ? (a as number) > 46 : (a as number) < 14) ? [endOf(side, hi as number)] : [])), side, a0: r.a0, a1: r.a1, n0: r.n0, wall: r.wall, floors: r.floors, tile: r.tile, v: ((salt * 5 + side * 2 + j) % 12 + 12) % 12 }));
  }
}
// The doors stay where the stock walls had them: the piers and pictures are laid out round them, and each is
// listed as a placed door, as a row house's is, since the plinth would otherwise end the wall it is looked for
// in (tools/doorprobe.ts).
for (const b of D.blocks) {
  if (!b.recipes.some((r) => /^gct(Shop|Court|Tower)$/.test(r.k))) continue;
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side));
  for (const q of kerbDoorsOf(b)) if (q && !q.y && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", originOf(b), { side: q.side, a: q.a, n: q.n });
}
// Railway things on the open ground behind the pavements, turned a little either way so that the road sees
// their faces as it comes up to them.
let props = 0;
for (const b of D.blocks) for (const f of D.faces(b.id)) for (const st of D.strips(f, { depth: 3.6, min: 7, from: 0.6 })) {
  const n = Math.max(1, Math.min(3, Math.floor(st.len / 12))), [x, z, rot] = st.at;
  for (let i = 0; i < n; i++) { const d = ((i + 0.5) / n - 0.5) * st.len; D.addToBlock(b.id, "gctProp", [x + Math.cos(rot) * d, z - Math.sin(rot) * d, rot + (props % 2 ? 0.45 : -0.45)], { v: props++ % 3 }); }
}

// ---- streets ------------------------------------------------------------------------------------
// A clock face in every junction of four arms. Every tree stays but the odd one whose trunk stands in a canopy.
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) {
  D.addToStreet(D.streets[n.arms[0].street].id, "gctDial", [n.x, n.z, 0], { v: (((n.x + 2 * n.z) / 60 | 0) % 3 + 3) % 3 });
}
let felled = 0;
D.edit((r, { street }) => {
  if (!street || r.k !== "tree") return;
  const t = r.t as [number, number], x = (r.at ? at(r)[0] : t[0] * 60) + (r.x as number), z = (r.at ? at(r)[1] : t[1] * 60) + (r.z as number);
  // (A canopy reaches 1.3 m out from its wall, and a trunk is about 0.2 m thick.)
  if (!canopies.some(([mx, mz, side, half]) => { const along = side % 2 ? Math.abs(z - mz) : Math.abs(x - mx), out = side === 0 ? z - mz : side === 1 ? x - mx : side === 2 ? mz - z : mx - x; return along < half + 0.2 && out > -0.2 && out < 1.5; })) return;
  felled++;
  return false;
});

// What stands astride the streets. Each goes where the truck most often has it ahead, 45 to 420 m down the street
// it is driving, after those already placed: clock towers and locomotives in turn.
const gates: [number, number][] = [];
const across = (st: (typeof D.streets)[number], kind: number) => {
  if (st.tags.elevated || st.tags.freeway || st.len < 50) return false;
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (gates.some(([x, z]) => Math.hypot(x - mx, z - mz) < 110)) return false;
  D.cap = Infinity;
  const G = D.gantry(st.id, st.len / 2, { r: 0.75, reach: 14, over: ["tree", "lamp"] });
  D.cap = 12_000;
  if (!G) return false;
  D.addToStreet(st.id, "gctGate", G.at, { half: G.half, v: gates.length % 4, kind });
  gates.push([mx, mz]);
  return true;
};
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
const sees = D.busiest(600).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > 45 && f < 420 && o < 8 ? [i] : []; }) }; });
const seen = new Set<number>();
for (let got = 0; got < 16 && sees.length;) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((m, h) => m + (seen.has(h) ? 0 : 1), 0);
  const best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
  sees.splice(sees.indexOf(best), 1);
  if (across(best.st, got % 2)) { got++; best.hits.forEach((h) => seen.add(h)); }
}
console.log(`${gates.length} over the streets: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
// Pictures and a clock on the garages' stair towers.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") D.addToBlock(b.id, "gctGarage", at(r), { side: r.side, v: b.id % 12 });
console.log(`${felled} trees stood in a canopy`);
D.write();
