// Palm Vista's dressing script (make dress CITY=desert-palm-vista): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with. Afterwards run make clearstops, make clearstops
// DOORS=1 and make tractorturns for the city, in turn until they change nothing: each dressing starts from the
// stock files, and some doors move with the trees in front of them.
import { PVI_SKY, PVI_TALL, PVI_TOWER } from "../../src/city-desert/palm-vista-look.ts";
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { GARAGE_H } from "../../src/route.ts";
import { FRONT_NODE, frontPt, RIGHT } from "../../src/shapes.ts";
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";

const D = await dresser("desert-palm-vista");
const pvdPaints = [0xf2583c, 0x10a3a6, 0xf8c42c, 0xff7f9f, 0x4fb4ea, 0x7fdcc0];
const pvdBusy = D.busiest(150), pvdRound = (v: number) => Math.round(v * 100) / 100;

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
const pvdN = { gone: 0, pools: 0, screens: 0, signs: 0, shades: 0, small: 0, roofs: 0, lawn: 0 };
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

// Behind the pavements of the streets that the truck drives: pools where there is room, then walls of pierced blocks.
const pvdFaces = new Set<number>();
for (const [st] of pvdBusy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (pvdFaces.has(f) || !block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  pvdFaces.add(f);
  for (const s of D.strips(f, { depth: 7.4, min: 9.4, from: 0.5 }).slice(0, 2)) {
    const [x, z] = s.at; if (!pvdClear(x, z, s.len < 13.6 ? 6 : 8)) continue;
    const w = s.len < 13.6 ? 8.8 : 13;
    D.addToBlock(block.id, "pviPool", s.at, { w, d: 7, v: Math.floor(D.rand(x, z, 5) * 40) }); D.stand(x, z, 4); pvdN.pools++;
  }
  for (const s of D.strips(f, { depth: 0.6, min: 2.6, from: 0.4 }).slice(0, 3)) {
    if (!pvdClear(s.at[0], s.at[1], 3) || D.blockAt(s.at[0], s.at[1])?.recipes.some((r) => r.k === "pviPool" && Math.hypot(r.at![0] - s.at[0], r.at![1] - s.at[1]) < 9)) continue;
    const u = D.rand(s.at[0], s.at[1], 6);
    D.addToBlock(block.id, "pviScreen", s.at, { n: pvdRound(Math.min(s.len, 3 + u * 3)), c: pvdPaints[Math.floor(u * 6)], v: Math.floor(D.rand(s.at[0], s.at[1], 7) * 4) }); pvdN.screens++;
  }
}
// On the lawns behind the pavements, bigger ones stand, two to a face of a park and one elsewhere.

for (const f of pvdFaces) {
  const block = D.blocks.find((b) => b.b.faces.includes(f))!;
  for (const s of D.strips(f, { depth: 3.4, min: 3.4, from: 0.6 }).slice(0, block.district === "park" ? 2 : 1)) for (const a of block.district === "park" && s.len > 16 ? [s.a0 + s.len * 0.25, s.a0 + s.len * 0.75] : [(s.a0 + s.a1) / 2]) {
    const [x, z, rot] = D.onFace(f, a, -2.4);
    if (!pvdClear(x, z, 2) || block.recipes.some((r) => /^pvi(Pool|Roof)/.test(r.k) && Math.hypot(r.at![0] - x, r.at![1] - z) < (r.k === "pviPool" ? 9 : 6))) continue;
    D.addToBlock(block.id, "pviRoof", [x, z, rot], { what: Math.floor(D.rand(x, z, 8) * 8), y: 0.14, h: 3.6 }); pvdN.lawn++;
  }
}
console.log(`${pvdN.pools} pools, ${pvdN.lawn} giants on lawns, ${pvdN.screens} screens`);

// Along the pavements: tall signs, parasols with tables, and giant things at a man's height.
const pvdWords = { residential: [2, 5, 8], commercial: [0, 1, 3, 4, 9], downtown: [4, 6, 8, 9, 0], industrial: [1, 2, 5, 7, 0], park: [1, 7, 5] } as Record<string, number[]>;
// Where the crews work once the finishing tools have redrawn the doors: no parasol stands there.
const pvdCrews = [[376.7, -363.9], [518.6, -238.7], [638.4, -43.3]];
// Whether a tall sign here would reach under something higher than its foot, such as the freeway's deck.
const pvdUnder = (x: number, z: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => D.topAt(x + a, z + b) > 9);
for (const f of pvdFaces) {
  const block = D.blocks.find((b) => b.b.faces.includes(f))!, W = pvdWords[block.district] ?? pvdWords.park, id = f >> 1;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.25, out: 0.75, every: 26, max: 1, over: ["tree"] })) { if (pvdUnder(x, z) || !pvdClear(x, z, 40)) continue; D.addToStreet(id, "pviSign", [x, z, rot], { w: W[pvdN.signs % W.length], c: [0x10a3a6, 0xf2583c, 0xd83a6a, 0x2c7fc4][pvdN.signs % 4], v: Math.floor(D.rand(x, z) * 8) }); pvdN.signs++; }
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.85, out: 1.3, every: 12, max: 2 })) { if (pvdCrews.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue; D.addToStreet(id, "pviParasol", [x, z, rot], { c: pvdPaints[Math.floor(D.rand(x, z, 2) * 5)] }); pvdN.shades++; }
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.65, out: 1.0, every: 20, max: 1 })) { if (D.rand(x, z, 3) < 0.35) continue; D.addToStreet(id, "pviRoof", [x, z, rot], { what: [0, 1, 2, 6][pvdN.small % 4], y: 0.15, h: 2.3 }); pvdN.small++; }
}
console.log(`${pvdN.signs} signs, ${pvdN.shades} parasols, ${pvdN.small} giants on pavements`);

// Giant things on the roofs near where the truck goes.
// Posters on the stair tower of each garage's roof, beside the trucks that stop there.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") {
  const side = r.side as number, [x, z] = frontPt(side, 32.5, 40.2), [nx, nz] = RIGHT[FRONT_NODE[side][2]];
  D.addToBlock(b.id, "pviRoof", [r.at![0] + x, r.at![1] + z, Math.atan2(nx, nz)], { what: 8, y: GARAGE_H, h: 4 });
}
const pvdRoofs = D.buildings("shop", "house", "podiumTower", "court").filter((b) => b.w > 5.5 && b.d > 5.5).map((b) => ({ b, x: b.at[0], z: b.at[1] })), { picks: pvdPicks, share: pvdShare } = D.bestSpots(pvdRoofs, 170, 38);
for (const p of pvdPicks) {
  const R = D.roofSpot(p.b, 3.4, 2.4);
  if (!R || PVI_TALL.some(([x, z]) => Math.hypot(x - R.at[0], z - R.at[1]) < 16)) continue;
  D.addToBlock(p.b.block.id, "pviRoof", R.at, { what: pvdN.roofs % 8, y: pvdRound(R.y + (p.b.r.k === "house" ? 1 : 0)), h: 4.4 }); pvdN.roofs++;
}
console.log(`${pvdN.roofs} giant things on roofs, one within 38 m for ${Math.round(pvdShare * 100)}% of the time`);
D.write();
