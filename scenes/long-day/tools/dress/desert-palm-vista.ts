// Palm Vista's dressing script (make dress CITY=desert-palm-vista): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with. Afterwards run make clearstops, make clearstops
// DOORS=1 and make tractorturns for the city, in turn until they change nothing: each dressing starts from the
// stock files, and some doors move with the trees in front of them.
import { PVI_SKY, PVI_TALL, PVI_TOWER } from "../../src/city-desert/palm-vista-look.ts";
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { frontRect } from "../../src/citykit.ts";
import { GARAGE_H } from "../../src/route.ts";
import { FRONT_NODE, frontPt, RIGHT } from "../../src/shapes.ts";
import { historyOf, streetBlock } from "../streethistory.ts";
import { dresser } from "./kit.ts";
import type { DressBlock, Place } from "./kit.ts";

const D = await dresser("desert-palm-vista");
const pvdPaints = [0xf2583c, 0x10a3a6, 0xf8c42c, 0xff7f9f, 0x4fb4ea, 0x7fdcc0];
const pvdBusy = D.busiest(150), pvdRound = (v: number) => Math.round(v * 100) / 100;

// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=desert-palm-vista comes after this: it puts up the same ones and hangs their stars, words and lamps.
const pvdOrigin = (b: DressBlock): Place => [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0];
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...historyOf(D.plan, b.b).map((r) => ({ at: pvdOrigin(b), ...r })), ...b.recipes.filter((r) => r.k === "bladeSigns")];

// Every tree of the stock city becomes a palm: tall fan palms along the streets, and low date palms and
// beds of agave and bougainvillea on the blocks. One where a landmark stands goes.
const pvdTrees = { street: [] as [number, Place][], block: [] as [number, Place][] };
D.edit((r, { block, street }) => {
  if (block?.id === 103 && r.k === "podiumTower" && r.sign === "neon") r.sign = null;   // (its neon cup hangs in front of a door)
  if (r.k !== "tree" && r.k !== "conifer") return;
  if (r.y !== undefined) return;   // (It stands on a roof or in a tub.)
  const t = r.t as [number, number] | undefined, f = r.at ?? [t![0] * BLOCK, t![1] * BLOCK, 0], [x, z] = frameApply({ ox: f[0], oz: f[1], rot: f[2] }, r.x as number, r.z as number);
  if (street) pvdTrees.street.push([street.id, [x, z, 0]]); else if (block) pvdTrees.block.push([block.id, [x, z, 0]]); else return;
  return false;
});
D.rebuilt();   // (without the trees, whose places the palms take)
const pvdClear = (x: number, z: number, q: number) => Math.hypot(x - PVI_TOWER[0], z - PVI_TOWER[1]) > 5.5 + q && PVI_TALL.every(([a, b]) => Math.hypot(x - a, z - b) > 3 + q);
// A landmark stands on open ground inside a block, and the Skyride's cabins clear every roof, or the script stops.
for (const [x, z] of [...PVI_TALL, PVI_TOWER]) {
  const B = D.blockAt(x, z), r = x === PVI_TOWER[0] ? 4.6 : 3.3;
  if (!B?.b.inCity || B.b.water) throw new Error(`the landmark at ${x}, ${z} stands in a road or water`);
  for (let a = -r; a <= r; a += 0.25) for (let b = -r; b <= r; b += 0.25) if (Math.hypot(a, b) <= r && D.topAt(x + a, z + b) > 1) throw new Error(`the landmark at ${x}, ${z} meets something ${D.topAt(x + a, z + b).toFixed(1)} m high`);
}
for (const [x0, z0, x1, z1] of PVI_SKY) for (let s = 0; s <= 1; s += 0.01) for (const o of [-3, 3]) {
  const across = x0 === x1, x = x0 + (x1 - x0) * s + (across ? o : 0), z = z0 + (z1 - z0) * s + (across ? 0 : o);
  if (D.topAt(x, z) > 15) throw new Error(`the Skyride meets something ${D.topAt(x, z).toFixed(1)} m high at ${x.toFixed(0)}, ${z.toFixed(0)}`);
}
for (const [id, at] of pvdTrees.street) {
  const u = D.rand(at[0], at[1], 1);
  if (!pvdClear(at[0], at[1], 0.8)) continue;
  D.addToStreet(id, "pviPalm", at, { h: pvdRound(u < 0.45 ? 8 + u * 6 : 4.6 + u * 1.2), v: u < 0.45 ? 0 : 1 });
}
const pvdN = { gone: 0, pools: 0, signs: 0, shades: 0, roofs: 0 };
for (const [id, at] of pvdTrees.block) {
  const u = D.rand(at[0], at[1], 2);
  if (!pvdClear(at[0], at[1], 0)) { pvdN.gone++; continue; }
  D.addToBlock(id, "pviPalm", at, { h: pvdRound(u < 0.3 ? 7 + u * 9 : 4.2 + u), v: u < 0.3 ? 0 : u < 0.62 ? 1 : 2 });
}
console.log(`palms: ${pvdTrees.street.length} on streets, ${pvdTrees.block.length - pvdN.gone} on blocks, ${pvdN.gone} trees gone`);

// The Skyride: a pair of masts every 45 m or so along each of its lines, and its cables in lengths of 30 m.
D.cap = Infinity;
for (const [x0, z0, x1, z1] of PVI_SKY) {
  const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, rot = Math.atan2(-uz, ux);
  let last = -99, masts = 0;
  for (let s = 4; s <= L - 4; s += 2) {
    if (s - last < 44) continue;
    const x = x0 + ux * s, z = z0 + uz * s, st = D.streetNear(x, z), [along] = D.G.toStreet(st.id, x, z), G = D.gantry(st.id, along, { r: 0.35, reach: 3, over: ["tree", "pviPalm"] });
    if (G) { D.addToStreet(st.id, "pviPylon", G.at, { half: pvdRound(G.half) }); last = s; masts++; }
  }
  for (let s = 0; s < L; s += 30) { const l = Math.min(30, L - s), x = x0 + ux * (s + l / 2), z = z0 + uz * (s + l / 2); D.addToStreet(D.streetNear(x, z).id, "pviCable", [x, z, rot], { len: pvdRound(l) }); }
  console.log(`the Skyride's line from ${x0}, ${z0}: ${masts} pairs of masts over ${Math.round(L)} m`);
}
D.cap = 9_500;

// Whether (x, z) is at least `far` m from each of `placed`, which it then joins.
const pvdApart = (placed: [number, number][], x: number, z: number, far: number) => placed.every(([a, b]) => Math.hypot(a - x, b - z) >= far) && placed.push([x, z]) > 0;
// Behind the pavements of the streets that the truck drives: a pool here and there, where people live, stay or shop.
const pvdFaces = new Set<number>(), pvdPools: [number, number][] = [];
for (const [st] of pvdBusy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (pvdFaces.has(f) || !block?.b.inCity || block.b.water || block.district === "industrial" || !D.G.hasFrontage(f)) continue;
  pvdFaces.add(f);
  for (const s of D.strips(f, { depth: 7.4, min: 9.4, from: 0.5 }).slice(0, 1)) {
    const [x, z] = s.at; if (!pvdClear(x, z, s.len < 13.6 ? 6 : 8) || !pvdApart(pvdPools, x, z, 95)) continue;
    const w = s.len < 13.6 ? 8.8 : 13;
    D.addToBlock(block.id, "pviPool", s.at, { w, d: 7, v: Math.floor(D.rand(x, z, 5) * 40) }); D.stand(x, z, 4); pvdN.pools++;
  }
}
console.log(`${pvdN.pools} pools`);

// Along the pavements: a tall sign every few blocks, and a parasol with its table outside shops and parks.
const pvdWords = { residential: [2, 0, 8], commercial: [0, 3, 4, 9], downtown: [4, 8, 9, 0], park: [1, 7, 5] } as Record<string, number[]>;
// Where the crews work once the finishing tools have redrawn the doors: no parasol stands there.
const pvdCrews = [[376.7, -363.9], [518.6, -238.7], [638.4, -43.3]];
const pvdSigns: [number, number][] = [], pvdShades: [number, number][] = [];
// Whether a tall sign here would reach under something higher than its foot, such as the freeway's deck.
const pvdUnder = (x: number, z: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => D.topAt(x + a, z + b) > 9);
for (const f of pvdFaces) {
  const block = D.blocks.find((b) => b.b.faces.includes(f))!, W = pvdWords[block.district] ?? pvdWords.park, id = f >> 1;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.25, out: 0.75, every: 26, max: 1, over: ["tree"] })) { if (pvdUnder(x, z) || !pvdClear(x, z, 60) || !pvdApart(pvdSigns, x, z, 170)) continue; D.addToStreet(id, "pviSign", [x, z, rot], { w: W[pvdN.signs % W.length], c: [0x10a3a6, 0xf2583c, 0xd83a6a, 0x2c7fc4][pvdN.signs % 4], v: Math.floor(D.rand(x, z) * 8) }); pvdN.signs++; }
  for (const [x, z, rot] of block.district === "residential" ? [] : D.kerbSpots(f, { r: 0.85, out: 1.3, every: 12, max: 1 })) { if (!pvdApart(pvdShades, x, z, 75) || pvdCrews.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue; D.addToStreet(id, "pviParasol", [x, z, rot], { c: pvdPaints[Math.floor(D.rand(x, z, 2) * 5)] }); pvdN.shades++; }
}
console.log(`${pvdN.signs} signs, ${pvdN.shades} parasols`);

// A poster on the stair tower of each garage's roof, beside the trucks that stop there.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") {
  const side = r.side as number, [x, z] = frontPt(side, 32.5, 40.2), [nx, nz] = RIGHT[FRONT_NODE[side][2]];
  D.addToBlock(b.id, "pviRoof", [r.at![0] + x, r.at![1] + z, Math.atan2(nx, nz)], { what: 8, y: GARAGE_H, h: 4 });
}
// Giant things on a few roofs where the truck goes, out of sight of one another and of the landmarks.
const pvdGiants: [number, number][] = [...PVI_TALL.map(([x, z]): [number, number] => [x, z]), PVI_TOWER];
// (A shop or a motel of the boom has one, on the flat part of its roof.)
const pvdHouses = D.blocks.flatMap((block) => block.recipes.filter((r) => r.k === "bldg" && (r.shop || r.type === "motorcourt") && (r.year as number) > 1946 && (r.floors as number) < 3).map((r) => {
  const q = frontRect(r.side as number, r.a0 as number, r.a1 as number, r.n0 as number, (r.n0 as number) + (r.d as number)), [ox, oz] = r.at!;
  return { r, block, at: [ox + (q.x0 + q.x1) / 2, oz + (q.z0 + q.z1) / 2, 0] as Place, w: q.x1 - q.x0, d: q.z1 - q.z0 };
}));
const pvdRoofs = pvdHouses.filter((b) => b.w > 5.5 && b.d > 5.5).map((b) => ({ b, x: b.at[0], z: b.at[1] })), { picks: pvdPicks } = D.bestSpots(pvdRoofs, 170, 38);
for (const p of pvdPicks) {
  const R = D.roofSpot(p.b, 3.4, 2.4);
  if (!R || pvdN.roofs > 7 || !pvdApart(pvdGiants, R.at[0], R.at[1], 130)) continue;
  D.addToBlock(p.b.block.id, "pviRoof", R.at, { what: pvdN.roofs, y: pvdRound(R.y), h: 4.4 }); pvdN.roofs++;
}
console.log(`${pvdN.roofs} giant things on roofs`);
D.write();
