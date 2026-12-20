// Midtown's dressing script (make dress CITY=metro-midtown): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { hash2 } from "../../src/rng.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("metro-midtown");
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
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- buildings ----------------------------------------------------------------------------------
const marquees: [x: number, z: number, side: number, half: number, sign: number][] = [];   // where one hangs over the pavement, and its upright sign (midtown-dress.ts midFront), from the middle
for (const b of D.blocks) {
  const salt = Math.round(b.x / 60) + 2 * Math.round(b.z / 60);
  // (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the crests.)
  b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
  const boards = b.recipes.filter((r) => r.k === "billboard").map((r) => r.r as number[]), under = (R: number[]) => boards.some((q) => Math.abs(q[0] - R[0]) < 5 && Math.abs(q[1] - R[1]) < 5 && Math.abs(q[2] - R[2]) < 5);
  if (boards.length && b.recipes.some((r) => r.k === "podiumTower")) b.recipes = b.recipes.filter((r) => r.k !== "billboard");
  const hang = (r: Recipe, f: number[]) => { for (const side of f) { const [[ax, az], [bx, bz]] = corner(r.rect as number[], side), [ox, oz] = at(r); const half = Math.hypot(bx - ax, bz - az) / 2, R = r.rect as number[];
    marquees.push([ox + (ax + bx) / 2, oz + (az + bz) / 2, side, half, Math.floor(hash2(Math.round(ox + R[0]), Math.round(oz + R[1]), side, 0x3d1) * 60) % 2 ? 1 - half : half - 1]); } };
  let i = 0;
  for (const r of b.recipes) {
    const v = ((salt + i) % 6 + 6) % 6;
    if (r.k === "shop") { const R = r.rect as number[], F = fronts(b, r, 0.5); into(r, "midShop", { rect: R, floors: r.floors, wall: r.wall, ...(r.tile !== undefined ? { tile: r.tile } : {}), ...F, v, ...(under(R) ? { low: true } : {}) }); hang(r, F.f); i++; }
    else if (r.k === "court") { const F = fronts(b, r, 3); into(r, "midCourt", { rect: r.rect, wall: r.wall, floors: r.floors, side: r.side, tile: r.tile, ...F, v }); hang(r, F.f); i++; }
    else if (r.k === "podiumTower") { const { k: _k, at: _a, t: _t, s: _s, sign: _g, ...q } = r, F = fronts(b, r, 0.7); into(r, "midTower", { ...q, ...F, v }); hang(r, F.f); i++; }
  }
  for (let side = 0; side < 4; side++) {
    const row = b.recipes.filter((r) => r.k === "rowHouse" && r.side === side).sort((p, q) => (p.a0 as number) - (q.a0 as number));
    row.forEach((r, j) => into(r, "midRow", { side, a0: r.a0, a1: r.a1, n0: r.n0, wall: r.wall, floors: r.floors, tile: r.tile, v: ((salt * 5 + side * 2 + j) % 12 + 12) % 12 }));
  }
}

// Each theatre, its walls in the world, and one title for it (`t`), unlike its neighbours' and those across the street.
const houses = D.blocks.flatMap((b) => b.recipes.filter((r) => /^mid(Shop|Court|Tower)$/.test(r.k)).map((r) => { const q = r.rect as number[], [ox, oz] = at(r); return { b, r, x0: ox + q[0], z0: oz + q[1], x1: ox + q[2], z1: oz + q[3] }; }));
type House = (typeof houses)[number];
const gapTo = (h: House, x: number, z: number) => Math.hypot(Math.max(h.x0 - x, 0, x - h.x1), Math.max(h.z0 - z, 0, z - h.z1));
const gap = (p: House, q: House) => Math.hypot(Math.max(p.x0 - q.x1, 0, q.x0 - p.x1), Math.max(p.z0 - q.z1, 0, q.z0 - p.z1));
// (Two theatres with one title cost most as neighbours or face to face over a street, and the rest little. Each in turn takes the title that costs least, until
// none changes, and the best of forty such starts is kept.)
const facing = (p: House, q: House) => p.b !== q.b && (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 1 || Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 1);
const near = houses.map((h) => houses.flatMap((q, i) => { const d = gap(h, q), close = d < 8 || facing(h, q); return q !== h && d < 30 ? [{ i, d, close, w: 31 - d + (close ? 4000 : 0) }] : []; }));
let least = Infinity, titles: number[] = [];
for (let go = 0; go < 40; go++) {
  const T = houses.map((h) => Math.floor(D.rand(h.x0, h.z0, go) * 4)), cost = (i: number, k: number) => near[i].reduce((s, q) => s + (T[q.i] === k ? q.w : 0), 0);
  for (let moved = true, n = 0; moved && n < 60; n++) { moved = false; houses.forEach((_, i) => { const c = [0, 1, 2, 3].map((k) => cost(i, k)), k = c.indexOf(Math.min(...c)); if (c[k] < c[T[i]]) { T[i] = k; moved = true; } }); }
  const all = houses.reduce((s, _, i) => s + cost(i, T[i]), 0);
  if (all < least) { least = all; titles = T; }
}
houses.forEach((h, i) => { h.r.t = titles[i]; });
const pairs = near.flatMap((l, i) => l.filter((q) => q.close && q.i > i).map((q) => ({ i, q })));
console.log(`${houses.length} theatres; ${pairs.filter(({ i, q }) => titles[q.i] === titles[i]).length} of the ${pairs.length} pairs side by side or face to face share a title`);

// The doors stay where the stock walls had them: the marquees and pictures are laid out round them, and
// each is listed as a placed door, as a row house's is, since the plinth would otherwise end the wall it
// is looked for in (tools/doorprobe.ts). A red carpet runs to the kerb from one door of each theatre.
// (None where something already stands in its way, nor over another.)
D.clear(0, 0, 0.1);
const inWay = (D as any).stands as { x: number; z: number; r: number }[], laid: [number, number][] = [], served = new Set<House>();
for (const b of D.blocks) {
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side)), mine = b.recipes.some((r) => /^mid(Shop|Court|Tower)$/.test(r.k));
  for (const q of kerbDoorsOf(b)) if (q && !q.y) {
    if (mine && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", originOf(b), { side: q.side, a: q.a, n: q.n });
    if (q.n < 3) {
      const [lx, lz] = frontPt(q.side, q.a, q.n), [ox, oz] = originOf(b), x = ox + lx, z = oz + lz, house = houses.find((h) => h.b === b && gapTo(h, x, z) < 0.6), rot = [0, Math.PI, Math.PI / 2, -Math.PI / 2][q.side], w = Math.round((q.half * 2 + 1.1) * 10) / 10, len = Math.round((q.n + 2.94) * 100) / 100;
      if (!house || served.has(house)) continue;
      const on = (px: number, pz: number, r: number) => { const dx = px - x, dz = pz - z, u = dx * Math.cos(rot) - dz * Math.sin(rot), o = -dx * Math.sin(rot) - dz * Math.cos(rot); return Math.hypot(Math.max(0, Math.abs(u) - w / 2), Math.max(0, -o, o - len)) < r; };
      if (inWay.some((p) => on(p.x, p.z, p.r)) || laid.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.5)) continue;
      served.add(house); laid.push([x, z]); D.addToBlock(b.id, "midCarpet", [x, z, rot], { w, len });
    }
  }
}

console.log(`${laid.length} carpets`);

// A trio of the chorus kicks on a stage beside a few of the theatres, where the truck is most often near, and one
// stage prop stands in each of five parks. Yards and other open ground have nothing.
const open = D.blocks.filter((b) => !b.recipes.some((r) => /^(rentalLot|dock|warehouse|garage|parkingLot)$/.test(r.k))).flatMap((b) => D.faces(b.id).flatMap((f) => D.strips(f, { depth: 3.6, min: 5, from: 0.6 }).map((st) => ({ b, st, x: st.at[0], z: st.at[1] }))));
const trios = D.bestSpots(open.filter((o) => o.st.len >= 8.5 && houses.some((h) => h.b === o.b && gapTo(h, o.x, o.z) < 12)), 9, 40).picks;
for (const o of trios) D.addToBlock(o.b.id, "midTrio", o.st.at, {});
const lawns = new Map<number, (typeof open)[number]>();
for (const o of open) if (o.b.recipes.some((r) => r.k === "park") && !lawns.has(o.b.id)) lawns.set(o.b.id, o);
const props = D.bestSpots([...lawns.values()], 5, 60).picks;
props.forEach((o, i) => D.addToBlock(o.b.id, "midProp", [o.x, o.z, o.st.at[2] + 0.5], { v: i }));   // (the first five: the sixth, a dancing shoe, looks like a slide in a park)
console.log(`${trios.length} stages, ${props.length} props in ${lawns.size} parks`);
for (const b of D.blocks) for (const r of b.recipes.filter((q) => q.k === "garage")) D.addToBlock(b.id, "midGarage", at(r), { side: r.side });

// ---- streets ------------------------------------------------------------------------------------
// A star in every junction of four arms with theatres at three corners or more. Every stock tree stays. One before a marquee is trained up on a taller
// stem, so that its ball is over the bulbs, and one beside an upright sign is moved along the kerb from it, or left
// out where there is no room. (A gate's foot takes the place of a tree only where the street has no other place for it.)
let stars = 0;
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity) && new Set(houses.filter((h) => gapTo(h, n.x, n.z) < 24).map((h) => (h.x0 + h.x1 > 2 * n.x ? 1 : 0) + (h.z0 + h.z1 > 2 * n.z ? 2 : 0))).size > 2) {
  stars++;
  D.addToStreet(D.streets[n.arms[0].street].id, "midStar", [n.x, n.z, 0], { v: (((n.x + 2 * n.z) / 60 | 0) % 3 + 3) % 3 });
}
console.log(`${stars} stars`);
let up = 0, moved = 0;
D.edit((r, { street }) => {
  if (!street || r.k !== "tree") return;
  const t = r.t as [number, number], x = (r.at ? at(r)[0] : t[0] * 60) + (r.x as number), z = (r.at ? at(r)[1] : t[1] * 60) + (r.z as number);
  const over = marquees.map(([mx, mz, side, half, sign]) => { const along = side % 2 ? mz - z : x - mx, out = side === 0 ? z - mz : side === 1 ? x - mx : side === 2 ? mz - z : mx - x; return { side, u: side < 2 ? along : -along, half, sign, out }; }).find((q) => Math.abs(q.u) < q.half + 1.2 && q.out > -0.5 && q.out < 4);
  if (!over) return;
  r.r = Math.min(r.r as number, 1.1); r.h = Math.max(r.h as number, 9.2); up++;
  const off = over.u - over.sign;
  if (Math.abs(off) > 1.5) return;
  for (let k = 1.5 - Math.abs(off); k < 4; k += 0.25) for (const e of off < 0 ? [-1, 1] : [1, -1]) {
    const go = e * (e * off < 0 ? k + 2 * Math.abs(off) : k), [dx, dz] = [[go, 0], [0, -go], [-go, 0], [0, go]][over.side];
    if (!D.clear(x + dx, z + dz, 0.45)) continue;
    D.stand(x + dx, z + dz, 0.45); r.x = Math.round(((r.x as number) + dx) * 100) / 100; r.z = Math.round(((r.z as number) + dz) * 100) / 100; moved++;
    return;
  }
  console.log(`a tree at ${x}, ${z} is left out: it runs through an upright sign`);
  return false;
});
console.log(`${up} trees on taller stems, ${moved} moved along`);

// What stands across the streets. The chorus lines go first, each where the truck most often has it ahead, 35
// to 260 m down the street it is driving, after those already placed; then the giant props, which are seen
// from further off; then curtains along the streets the truck drives most.
const giants: [number, number, number][] = [];   // (the giant props, each with its turn)
const spanned: [number, number, number][] = [];   // (x, z, and the room it keeps)
const across = (st: (typeof D.streets)[number], k: string, r: number, room: number, fields: (n: number) => Record<string, unknown>, s = st.len / 2) => {
  if (st.tags.elevated || st.tags.freeway || st.len < 50) return false;
  const [mx, mz] = D.onStreet(st.id, s);
  if (spanned.some(([x, z, q]) => Math.hypot(x - mx, z - mz) < Math.max(q, room))) return false;
  D.cap = Infinity;
  const G = D.gantry(st.id, s, { r, reach: 14 }) ?? D.gantry(st.id, s, { r, reach: 14, over: ["tree"] });
  D.cap = 12_000;
  if (!G) return false;
  D.addToStreet(st.id, k, G.at, { half: G.half, ...fields(spanned.length) });
  spanned.push([mx, mz, room]);
  if (fields(0).kind === 2) giants.push(G.at as [number, number, number]);
  return true;
};
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
function closers(n: number, near: number, far: number, put: (st: (typeof D.streets)[number], i: number) => boolean, what: string) {
  const sees = D.busiest(600).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > near && f < far && o < 8 ? [i] : []; }) }; });
  const seen = new Set<number>();
  for (let got = 0; got < n && sees.length;) {
    const adds = (s: (typeof sees)[number]) => s.hits.reduce((m, h) => m + (seen.has(h) ? 0 : 1), 0);
    const best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
    sees.splice(sees.indexOf(best), 1);
    if (put(best.st, got)) { got++; best.hits.forEach((h) => seen.add(h)); }
  }
  console.log(`${what}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
}
closers(9, 35, 260, (st) => across(st, "midGate", 0.75, 110, () => ({ v: 0, kind: 1 })), "chorus lines");
closers(12, 45, 420, (st, i) => across(st, "midGate", 0.75, 110, () => ({ v: i % 6, kind: 2 })), "props");
// Four searchlights for each giant prop, a pair at either end, one on each side of the street where there is a roof: each on a flat roof with room
// for it, under the prop's middle, and the nearest to 32 m from it.
let spots = 0;
for (const [gx, gz, rot] of giants) for (const end of [-1, 1]) for (const k of [0, 1]) {
  let best: { x: number; z: number; y: number; w: number } | null = null;
  for (const side of [1, -1]) for (let f = 16; f <= 74; f += 2) for (let o = 11; o <= 34; o += 1.5) {
    const a = end * f, c = (k ? 1 : -1) * side * o, x = gx + Math.cos(rot) * a + Math.sin(rot) * c, z = gz - Math.sin(rot) * a + Math.cos(rot) * c, y = D.topAt(x, z);
    if (y < 8 || y > 24 || [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [0, 0]].some(([p, q]) => Math.abs(D.topAt(x + p, z + q) - y) > 0.3)) continue;
    const w = Math.abs(Math.hypot(f, o) - 32) + o * 0.3 + (side < 0 ? 60 : 0);
    if (!best || w < best.w) best = { x, z, y, w };
  }
  if (!best) { console.log(`no roof for a searchlight by ${gx}, ${gz}`); continue; }
  D.addToStreet(D.streetNear(gx, gz).id, "midSpot", [Math.round(best.x * 10) / 10, Math.round(best.z * 10) / 10, 0], { y: Math.round((best.y + 2) * 10) / 10, gx, gz, rot, spot: k }); spots++;
}
console.log(`${spots} searchlights for ${giants.length} props`);
let gates = 0;
for (const [st] of D.busiest(400)) if (gates < 20 && across(st, "midGate", 0.75, 100, (n) => ({ v: n % 6, kind: 0 }))) gates++;
console.log(`${gates} curtains`);
D.write();
