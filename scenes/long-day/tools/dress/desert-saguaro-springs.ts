// Saguaro Springs's dressing script (make dress CITY=desert-saguaro-springs): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { seedOf } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";

const D = await dresser("desert-saguaro-springs");
const sagR = (p: Place, k: number) => D.rand(p[0], p[1], k);

// The shops lose their awnings to timber porches, and one building in eight is whitewashed. Every tree becomes
// cactus, ocotillo or agave, or now and then a palo verde, and one street tree in nine a pinwheel.
const sagStreetTrees: [number, Place][] = [], sagBlockTrees: [number, Place, number | undefined][] = [];
D.edit((r, { block, street }) => {
  if (r.k === "lotBuilding") {
    const s = seedOf(r);
    delete r.awning;
    if (r.use === "house" || r.use === "shop") { if (D.rand(r.at![0], r.at![1], 9) < 0.12) r.wall = 0xf4ead8; }
    r.s = s;
  }
  if (r.k !== "tree") return;
  const t = r.t as [number, number] | undefined, f = r.at ?? [t![0] * BLOCK, t![1] * BLOCK, 0], [x, z] = frameApply({ ox: f[0], oz: f[1], rot: f[2] }, r.x as number, r.z as number), at: Place = [x, z, f[2]], u = sagR(at, 1);
  if (u > 0.86) return;   // (a palo verde, as the stock tree is drawn in this city's look)
  if (street) sagStreetTrees.push([street.id, at]); else if (block) sagBlockTrees.push([block.id, at, r.y as number | undefined]); else return;
  return false;
});
// (v: 0 a saguaro, 1 one lit after dark, 2 ocotillo, 3 prickly pear, 4 agave.)
const sagKind = (u: number) => u < 0.16 ? 0 : u < 0.56 ? 1 : u < 0.7 ? 2 : u < 0.86 ? 3 : 4;
for (const [id, at] of sagStreetTrees) {
  const u = sagR(at, 2), v = sagKind(sagR(at, 3));
  if (u < 0.13) D.addToStreet(id, "sagWhirl", at, { h: Math.round((3.4 + sagR(at, 4) * 1.1) * 10) / 10, c: Math.floor(sagR(at, 5) * 3), pit: true });
  else D.addToStreet(id, "sagPlant", at, { v, h: Math.round((v < 2 ? 5 + sagR(at, 4) * 2.8 : v === 2 ? 4.4 : 3.6) * 10) / 10, pit: true });
}
for (const [id, at, y] of sagBlockTrees) {
  const v = sagKind(sagR(at, 3)), up = y !== undefined;
  D.addToBlock(id, "sagPlant", at, { v: up && v < 2 ? 3 : v, h: Math.round((v < 2 ? 5.5 + sagR(at, 4) * 4 : v === 2 ? 4.4 : 3.6) * 10) / 10, ...(up ? { y } : {}) });
}
console.log(`trees: ${sagStreetTrees.length} on streets, ${sagBlockTrees.length} on blocks`);

// The mission, on the roof of the shop that closes 46th St; and the great jar where 43rd and 44th St end.
D.cap = Infinity;
const sagShops = D.buildings("lotBuilding"), sagNear = (x: number, z: number) => sagShops.slice().sort((p, q) => Math.hypot(p.at[0] - x, p.at[1] - z) - Math.hypot(q.at[0] - x, q.at[1] - z))[0];
{
  const b = sagNear(593, -153), [x, z] = frameApply({ ox: b.at[0], oz: b.at[1], rot: b.at[2] }, 0, -b.d / 2);
  b.r.wall = 0xf4ead8;
  console.log(`mission on ${JSON.stringify(b.r)} of block ${b.block.id}, ${b.w.toFixed(1)} x ${b.d.toFixed(1)}`);
  D.addToBlock(b.block.id, "sagMission", [x, z, b.at[2]], { y: 4.35 });
}
D.cap = 12_000;

// Garden walls, springs and beds in the open ground behind the pavements, busiest streets first.
let sagWalls = 0, sagSprings: [number, number][] = [], sagPotN = 0;
const sagRank = new Map(D.busiest(400).map(([st], i) => [st.id, i]));
const sagFaces = D.blocks.filter((b) => b.b.inCity).flatMap((b) => D.faces(b.id).map((f) => [b.id, f] as const)).sort((p, q) => (sagRank.get(p[1] >> 1) ?? 999) - (sagRank.get(q[1] >> 1) ?? 999));
const sagUsed = new Set<string>();
for (const [id, f] of sagFaces) {
  if ((sagRank.get(f >> 1) ?? 999) > 260) continue;
  for (const st of D.strips(f, { depth: 2, min: 5, from: 0.5 }).slice(0, 2)) {
    const len = Math.min(st.len, 22), key = st.at.map(Math.round).join();
    if (sagUsed.has(key)) continue;
    sagUsed.add(key);
    if (len >= 7 && sagSprings.every(([x, z]) => Math.hypot(x - st.at[0], z - st.at[1]) > 170) && D.strips(f, { depth: 6, min: 7, from: 0.5 }).some((q) => Math.abs((q.a0 + q.a1) / 2 - (st.a0 + st.a1) / 2) < 1 && q.len >= 7)) {
      const [x, z] = D.onFace(f, (st.a0 + st.a1) / 2, -4); D.addToBlock(id, "sagSpring", [x, z, st.at[2]], { r: 2.6, steam: true }); sagSprings.push([x, z]); continue;
    }
    const [x, z] = D.onFace(f, (st.a0 + st.a1) / 2, -0.95);
    D.addToBlock(id, "sagWall", [x, z, st.at[2]], { len: Math.round(len * 10) / 10, gate: len > 6 }); sagWalls++;
  }
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.62, every: 13, max: 3 })) { D.addToBlock(id, "sagPots", [x, z, rot], { c: sagPotN % 12 }); sagPotN++; }
}
console.log(`${sagWalls} walls, ${sagSprings.length} springs, ${sagPotN} pots`);
D.write();
