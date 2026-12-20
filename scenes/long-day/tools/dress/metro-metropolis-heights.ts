// Metropolis Heights's dressing script (make dress CITY=metro-metropolis-heights): what it puts on the streets and
// blocks of its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock, Place } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { BLOCK } from "../../src/grid.ts";
import { frontPt } from "../../src/shapes.ts";
import { MHE_KITE_Y } from "../../src/city-metro/metropolis-heights-dress.ts";

const D = await dresser("metro-metropolis-heights"), G = D.G;
const at = (r: Recipe) => r.at as Place, cm = (v: number) => Math.round(v * 100) / 100, mod = (a: number, n: number) => ((a % n) + n) % n;
// Lantern Street's quarter: 42nd St from Willow Ave to Market Ave West, with the blocks one street either side.
const quarter = (x: number, z: number) => x > -705 && x < -105 && z > -515 && z < -305;

// The street trees' places, which the signs and the strings keep clear of.
const trees: [number, number][] = [];
D.edit((r, { street }) => { if (street && r.k === "tree") { const t = r.t as [number, number]; trees.push([(r.at ? at(r)[0] : t[0] * BLOCK) + (r.x as number), (r.at ? at(r)[1] : t[1] * BLOCK) + (r.z as number)]); } });

// The sides of a rectangle that face a street, and the kerb doors, the blade signs' posts and the street
// trees along them. (A side's corners run as facadeBox's do, and u along it from the first.)
type Door = { side: number; a: number; n: number; half: number; h: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [], t: number[] = [];
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, cm(u)); }
  };
  for (const q of kerbDoorsOf(b)) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  const [ox, oz] = at(r); for (const [x, z] of trees) on(x - ox, z - oz, 4.5, (g, u) => t.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}), ...(t.length ? { t } : {}) };
}
// (A grid block's recipes stand in its tile's frame.)
const originOf = (b: DressBlock): Place => [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0];
// The side of a row house's box at the low or high end of its row.
const endOf = (side: number, hi: number) => { const [ax, az] = frontPt(side, 10, 0), [bx, bz] = frontPt(side, 50, 0), k = hi ? 1 : -1, dx = Math.sign(Math.round(bx - ax)) * k, dz = Math.sign(Math.round(bz - az)) * k; return dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3; };
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- the halls ----------------------------------------------------------------------------------
// Each of the three grand halls fills a whole block in place of the stock buildings there, and takes its
// deliveries at the kerb as they did. Their blocks are the downtown and commercial ones, 180 m or more apart, that
// together the most visits drove past: 13, 8 and 9 of 40, and 25 of them past at least one.
const halls = [[-201, -501], [-141, -21], [219, -261]].map(([x, z]) => D.blockAt(x, z)!), atHall = (x: number, z: number) => halls.some((h) => Math.abs(h.x - x) < 40 && Math.abs(h.z - z) < 40);
halls.forEach((b, kind) => {
  const old = b.recipes.filter((r) => r.k === "shop" || r.k === "podiumTower"), rects = old.map((r) => r.rect as number[]), r = old[0];
  r.rect = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...rects.map((q) => q[i]))); into(r, "mheHall", { rect: r.rect, d: fronts(b, r, 0.7).d, kind });
  b.recipes = b.recipes.filter((q) => q === r || !["shop", "podiumTower", "bladeSigns", "billboard", "antenna"].includes(q.k));
});
// (No street tree stands before a hall: its eaves hang over the pavement.)
D.edit((r, { street }) => { if (street && r.k === "tree") { const t = r.t as [number, number]; return !atHall((r.at ? at(r)[0] : t[0] * BLOCK) + (r.x as number), (r.at ? at(r)[1] : t[1] * BLOCK) + (r.z as number)); } });

// ---- buildings ----------------------------------------------------------------------------------
for (const b of D.blocks) {
  const salt = Math.round(b.x / BLOCK) + 2 * Math.round(b.z / BLOCK), ct = quarter(b.x, b.z) ? { ct: 1 } : {};
  // (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the tanks and boards.)
  b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
  const boards = b.recipes.filter((r) => r.k === "billboard").map((r) => r.r as number[]), under = (R: number[]) => boards.some((q) => Math.abs(q[0] - R[0]) < 5 && Math.abs(q[1] - R[1]) < 5 && Math.abs(q[2] - R[2]) < 5);
  if (boards.length && b.recipes.some((r) => r.k === "podiumTower")) b.recipes = b.recipes.filter((r) => r.k !== "billboard");
  let i = 0;
  for (const r of b.recipes) {
    const v = mod(salt * 3 + i * 5, 12);
    if (r.k === "shop") { const R = r.rect as number[]; into(r, "mheShop", { rect: R, floors: r.floors, wall: r.wall, ...(r.tile !== undefined ? { tile: r.tile } : {}), ...fronts(b, r, 0.5), v, ...(under(R) ? { low: true } : {}), ...ct }); i++; }
    else if (r.k === "court") { into(r, "mheCourt", { rect: r.rect, wall: r.wall, floors: r.floors, side: r.side, tile: r.tile, ...fronts(b, r, 3), v, ...ct }); i++; }
    else if (r.k === "podiumTower") { const { k: _k, at: _a, t: _t, s: _s, sign: _g, ...q } = r; into(r, "mheTower", { ...q, ...fronts(b, r, 0.7), v, ...ct }); i++; }
  }
  for (let side = 0; side < 4; side++) {
    const row = b.recipes.filter((r) => r.k === "rowHouse" && r.side === side).sort((p, q) => (p.a0 as number) - (q.a0 as number));
    // (`e`: the sides of its box that look along the row at a cross street, at either end of the block.)
    row.forEach((r, j) => into(r, "mheRow", { ...((e) => e.length ? { e } : {})([[r.a0, 0], [r.a1, 1]].flatMap(([a, hi]) => (hi ? (a as number) > 46 : (a as number) < 14) ? [endOf(side, hi as number)] : [])), side, a0: r.a0, a1: r.a1, n0: r.n0, wall: r.wall, floors: r.floors, tile: r.tile, v: mod(salt * 5 + side * 2 + j, 12), ...ct }));
  }
  for (const r of [...b.recipes]) if (r.k === "garage") D.addToBlock(b.id, "mheGarage", at(r) ?? originOf(b), { side: r.side, v: mod(salt * 5, 12) });
}
// The doors stay where the stock walls had them, each listed as a placed door, as a row house's is, since a
// plinth would otherwise end the wall it is looked for in (tools/doorprobe.ts). A hall's keep the height of the
// doors they stand in place of.
for (const b of D.blocks) {
  if (!b.recipes.some((r) => /^mhe(Shop|Court|Tower|Hall)$/.test(r.k))) continue;
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side));
  for (const q of kerbDoorsOf(b)) if (q && !q.y && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", originOf(b), { side: q.side, a: q.a, n: q.n, ...(halls.includes(b) ? { h: q.h } : {}) });
}

// ---- open ground --------------------------------------------------------------------------------
// Market stalls behind the pavements of the parks and squares, up to four to a block.
let stalls = 0;
// (Whether anything stock, such as a hanging sign at a corner, is over a stall's footprint.)
const under = (x: number, z: number, rot: number) => [-1.6, -0.8, 0, 0.8, 1.6].some((u) => [-1, 0, 1].some((v) => D.topAt(x + Math.cos(rot) * u + Math.sin(rot) * v, z - Math.sin(rot) * u + Math.cos(rot) * v) > 0.6));
const stood: [number, number][] = [], clearOf = (l: [number, number][], x: number, z: number, d: number) => l.every(([a, b]) => Math.hypot(a - x, b - z) > d);
for (const b of D.blocks) if (b.b.inCity && !b.b.water && b.recipes.some((r) => /^(park|plaza|cornerPlaza)$/.test(r.k)) && !b.recipes.some((r) => /^(dock|warehouse|rentalLot|parkingLot)$/.test(r.k))) for (const f of D.faces(b.id)) {
  const walls = b.recipes.some((r) => /^mhe/.test(r.k)), here = () => b.recipes.filter((r) => r.k === "mheStall").length;
  for (const st of D.strips(f, { depth: walls ? 3.8 : 2.4, min: 5, from: 0.6 })) {
    const n = Math.max(1, Math.min(4, Math.floor(st.len / 9))), [x, z, rot] = st.at;
    for (let i = 0; i < n; i++) { if (here() >= 4) break; const d = ((i + 0.5) / n - 0.5) * st.len, sx = x + Math.cos(rot) * d, sz = z - Math.sin(rot) * d; if (!clearOf(stood, sx, sz, 4) || under(sx, sz, rot)) continue; stood.push([sx, sz]); D.addToBlock(b.id, "mheStall", [sx, sz, rot], { v: stalls++ % 60, ...(quarter(x, z) ? { ct: 1 } : {}) }); }
  }
}

// ---- streets ------------------------------------------------------------------------------------
for (const n of G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) D.addToStreet(D.streets[n.arms[0].street].id, "mheRose", [n.x, n.z, 0], { v: mod(Math.round((n.x + 2 * n.z) / BLOCK), 3) });

// The gates: the two timber gates at either end of Lantern Street, more where the truck enters the quarter,
// and iron arches where the truck most often has one ahead of it, 12 to 120 m down the street it is driving.
const gates: [number, number][] = [];
function gate(id: number, s: number, room: number, ct: boolean) {
  const st = D.streets[id], [mx, mz] = D.onStreet(id, s);
  if (st.tags.elevated || st.tags.freeway || st.len < 50 || atHall(mx, mz) || !clearOf(gates, mx, mz, room)) return false;
  D.cap = Infinity;
  // (The nearest place whose posts stand clear of the street trees' crowns. D.gantry takes the place it
  // finds, so it is asked only about one that is.)
  let at: ReturnType<typeof D.gantry> = null;
  for (let k = 0; k <= 64 && !at; k++) {
    const u = s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / 2, half = st.half - st.kerb + 0.85;
    if ([-1, 1].every((e) => { const [x, z] = D.onStreet(id, u, e * half); return D.topAt(x, z) < 0.6; })) at = D.gantry(id, u, { r: 0.55, reach: 0 });
  }
  D.cap = 12_000;
  if (!at) return false;
  D.addToStreet(id, "mheGate", at.at, { half: cm(at.half), v: gates.length % 6, ...(ct ? { ct: 1 } : {}) });
  gates.push([at.at[0], at.at[1]]);
  return true;
}
for (const [x, z] of [[-637, -411], [-396, -411], [-156, -411]]) {
  const st = D.streetNear(x, z), [s] = G.toStreet(st.id, x, z);
  if (![0, 4, -4, 8, -8, 12, -12, 16, -16].some((d) => s + d > 12 && s + d < st.len - 12 && gate(st.id, s + d, 60, true))) throw new Error(`no room for a timber gate near ${x}, ${z}`);
}
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
const sees = D.busiest(600).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > 12 && f < 120 && o < 8 ? [i] : []; }) }; }), seen = new Set<number>();
for (let n = 0; n < 34 && sees.length;) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((m, h) => m + (seen.has(h) ? 0 : 1), 0), best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
  sees.splice(sees.indexOf(best), 1);
  const [x, z] = D.onStreet(best.st.id, best.st.len / 2);
  if (gate(best.st.id, best.st.len / 2, 100, quarter(x, z))) { n++; best.hits.forEach((h) => seen.add(h)); }
}
console.log(`${gates.length} gates: one is 12 to 120 m ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);

// The strings hang from wall to wall, where the fronts on both sides are tall enough for 0.9 m either way and
// no tree or gate is near. None hangs before a hall.
let strings = 0;
const wallAt = (id: number, s: number, k: number) => { for (let o = 9.1; o < 12.6; o += 0.5) { const y = Math.min(...[-0.9, 0, 0.9].map((d) => D.topAt(...(D.onStreet(id, s + d, k * o).slice(0, 2) as [number, number])))); if (y > 8) return [o, y]; } return null; };
for (const [st] of D.busiest(420)) {
  if (st.tags.elevated || st.tags.freeway || st.len < 40) continue;
  const [mx, mz] = D.onStreet(st.id, st.len / 2), ct = quarter(mx, mz);
  let last = -99;
  // (Off the round decimetre, where no sign's face lies along a string.)
  for (let s = 13.437; s < st.len - 13; s += 1) {
    if (s - last < (ct ? 11 : 24) || strings > 260) continue;
    const [x, z] = D.onStreet(st.id, s), A = wallAt(st.id, s, -1), B = wallAt(st.id, s, 1);
    if (!A || !B || atHall(x, z) || !clearOf(gates, x, z, 9) || trees.some(([a, b]) => { const [u, n] = G.toStreet(st.id, a, b); return Math.abs(n) < 9 && Math.abs(u - s) < 2.4; })) continue;
    D.addToStreet(st.id, "mheString", [x, z, D.onStreet(st.id, s)[2]], { half: cm(Math.max(A[0], B[0]) + 0.15), y: cm(Math.min(9, A[1] - 0.6, B[1] - 0.6)), v: strings++ % 6, ...(ct ? { ct: 1 } : {}) });
    last = s;
  }
}
console.log(`${strings} strings`);

// The giant kites fly beside the streets, over low roofs and open ground, where the truck is most often near.
const clearOfRoads = (x: number, z: number) => D.streets.every((st) => { const [s, n] = G.toStreet(st.id, x, z); return s < 0 || s > st.len || Math.abs(n) > 10; });
const spots: { x: number; z: number; rot: number }[] = [];
for (const [st] of D.busiest(420)) if (!st.tags.elevated && !st.tags.freeway) for (const k of [-1, 1]) for (const f of [0.35, 0.65]) {
  const [x, z, rot] = D.onStreet(st.id, st.len * f, k * 13.5);
  if (D.onLand(x, z) && !atHall(x, z) && clearOfRoads(x, z) && [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, -3], [3, -3], [-3, 3]].every(([a, b]) => D.topAt(x + a, z + b) < MHE_KITE_Y - 7)) spots.push({ x, z, rot });
}
const kites = D.bestSpots(spots, 48, 70);
kites.picks.forEach((p, i) => D.addToStreet(D.streetNear(p.x, p.z).id, "mheKite", [p.x, p.z, p.rot], { v: i }));
console.log(`${kites.picks.length} kites: one is within 70 m for ${(100 * kites.share).toFixed(1)}% of the time in town; ${stalls} stalls`);
D.write();
