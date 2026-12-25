// Saguaro Springs's dressing script (make dress CITY=desert-saguaro-springs): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { seedOf } from "../../src/contents.ts";
import { kerbDoors } from "../../src/city.ts";
import { SAG_ASPECT } from "../../src/city-desert/saguaro-springs-look.ts";
import { BLOCK } from "../../src/grid.ts";
import { frontRect } from "../../src/citykit.ts";
import { frameApply } from "../../src/placed.ts";
import { HY_CLEARED, historyOf, streetBlock } from "../streethistory.ts";
import { dresser } from "./kit.ts";
import type { DressBlock, DressBuilding, Place } from "./kit.ts";

const D = await dresser("desert-saguaro-springs");
const sagR = (p: Place, k: number) => D.rand(p[0], p[1], k);

// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=desert-saguaro-springs comes after this: it puts up the same ones and hangs their signs, murals, lanterns and flowers.
const sagOrigin = (b: DressBlock): Place => [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0];
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...(b.b.square ? b.recipes.filter((r) => r.k === "bladeSigns") : b.recipes.filter((r) => !HY_CLEARED.includes(r.k))), ...historyOf(D.plan, b.b).map((r) => ({ at: sagOrigin(b), ...r }))];

// Every tree becomes cactus, ocotillo or agave, or now and then a palo verde, and on a shopping street one in eight is a pinwheel.
const sagStreetTrees: [number, Place][] = [], sagBlockTrees: [number, Place, number | undefined][] = [];
D.edit((r, { block, street }) => {
  if (r.k === "lotBuilding" && r.awning) { r.s ??= seedOf(r); delete r.awning; }
  if (r.k === "conifer" && block) { const [x, z] = frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, r.x as number, r.z as number); sagBlockTrees.push([block.id, [x, z, 0], undefined]); return false; }
  if (r.k !== "tree") return;
  const t = r.t as [number, number] | undefined, f = r.at ?? [t![0] * BLOCK, t![1] * BLOCK, 0], [x, z] = frameApply({ ox: f[0], oz: f[1], rot: f[2] }, r.x as number, r.z as number), at: Place = [x, z, f[2]], u = sagR(at, 1);
  if (u > 0.86) return;   // (a palo verde, as the stock tree is drawn in this city's look)
  if (street) sagStreetTrees.push([street.id, at]); else if (block) sagBlockTrees.push([block.id, at, r.y as number | undefined]); else return;
  return false;
});
D.rebuilt();   // (without the trees, whose places the cactus takes)
// The history's buildings, each with the frame of its front's middle turned to its street at -z.
const sagHouses = D.blocks.flatMap((block) => block.recipes.filter((r) => r.k === "bldg" && (r.floors as number) > 0).map((r): DressBuilding => {
  const side = r.side as number, q = frontRect(side, r.a0 as number, r.a1 as number, r.n0 as number, (r.n0 as number) + (r.d as number)), [ox, oz, rot] = r.at!, [x, z] = frameApply({ ox, oz, rot }, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2);
  return { r, block, at: [x, z, rot + [0, Math.PI, Math.PI / 2, -Math.PI / 2][side]], w: (r.a1 as number) - (r.a0 as number), d: r.d as number };
}));
// (v: 0 a saguaro, 1 one lit after dark, 2 ocotillo, 3 prickly pear, 4 agave.)
const sagKind = (u: number) => u < 0.16 ? 0 : u < 0.56 ? 1 : u < 0.7 ? 2 : u < 0.86 ? 3 : 4;
// (A street is for shopping where most of the buildings beside its trees are shops.)
const sagFronts = [...D.buildings("lotBuilding"), ...sagHouses], sagBeside = new Map<number, boolean[]>(), sagTrade = (id: number) => { const l = sagBeside.get(id)!; return l.length > 3 && l.filter(Boolean).length > l.length * 0.6; };
for (const [id, at] of sagStreetTrees) { const b = sagFronts.reduce((p, q) => Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) < Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) ? q : p); if (!sagBeside.has(id)) sagBeside.set(id, []); sagBeside.get(id)!.push(!!b.r.shop && Math.hypot(b.at[0] - at[0], b.at[1] - at[1]) < 16); }
let sagWheels = 0;
for (const [id, at] of sagStreetTrees) {
  const u = sagR(at, 2), v = sagKind(sagR(at, 3));
  if (u < 0.13 && sagTrade(id)) sagWheels++, D.addToStreet(id, "sagWhirl", at, { h: Math.round((3.4 + sagR(at, 4) * 1.1) * 10) / 10, c: Math.floor(sagR(at, 5) * 3), pit: true });
  else D.addToStreet(id, "sagPlant", at, { v, h: Math.round((v < 2 ? 5 + sagR(at, 4) * 2.8 : v === 2 ? 4.4 : 3.6) * 10) / 10, pit: true });
}
console.log(`${sagWheels} pinwheels`);
// (A tree's place within a garden's spring moves out to its edge.)
const SAG_BASINS = [[-125.98, 468.78], [-136.91, 286.28]];
for (const [id, at, y] of sagBlockTrees) {
  for (const [x, z] of SAG_BASINS) { const d = Math.hypot(at[0] - x, at[1] - z); if (d < 5.3) { at[0] = x + (at[0] - x) / d * 5.3; at[1] = z + (at[1] - z) / d * 5.3; } }
  const v = sagKind(sagR(at, 3)), up = y !== undefined;
  // (In the middle of a block little of a cactus shows, so there it is an agave or a prickly pear.)
  const deep = !up && D.nearShare(at[0], at[1], 45) < 0.004;
  D.addToBlock(id, "sagPlant", at, { v: deep ? 3 + (v & 1) : up && v < 2 ? 3 : v, h: Math.round((v < 2 ? 5.5 + sagR(at, 4) * 4 : v === 2 ? 4.4 : 3.6) * 10) / 10, ...(up ? { y } : {}) });
}
console.log(`trees: ${sagStreetTrees.length} on streets, ${sagBlockTrees.length} on blocks`);

// The landmarks stand where they stand, however full the tile.
D.cap = Infinity;
const sagWorks = D.buildings("lotBuilding"), sagNear = (x: number, z: number) => [...sagWorks, ...sagHouses].sort((p, q) => Math.hypot(p.at[0] - x, p.at[1] - z) - Math.hypot(q.at[0] - x, q.at[1] - z))[0];
const sagIn = (b: DressBuilding, u: number, v: number): [number, number] => frameApply({ ox: b.at[0], oz: b.at[1], rot: b.at[2] }, u, v);
// Bare ground of radius r inside a block, at least `edge` m behind every pavement and off the truck's way, nearest (x, z).
const sagTaken: [number, number, number][] = [];
function sagOpen(id: number, r: number, edge: number, near?: [number, number]): [number, number] | null {
  const b = D.blocks.find((q) => q.id === id)!, G = D.G, [cx, cz] = near ?? [b.x, b.z], pts = D.use().pts, spots: [number, number][] = [];
  for (let x = b.x - 34; x <= b.x + 34; x += 2) for (let z = b.z - 34; z <= b.z + 34; z += 2) spots.push([x, z]);
  const bare = (x: number, z: number) => {
    if (G.blockAt(x, z)?.id !== id || sagTaken.some(([a, c, q]) => Math.hypot(a - x, c - z) < q + r + 0.5)) return false;
    if (b.b.faces.some((f) => { const st = G.streets[f >> 1], [s, n] = G.toStreet(st.id, x, z); return s > -4 && s < st.len + 4 && Math.abs(n) < st.half + r + edge; })) return false;
    for (let i = 0; i < 17; i++) { const a = i * 0.785, k = i ? r * (i > 8 ? 0.55 : 1) : 0, y = D.topAt(x + Math.cos(a) * k, z + Math.sin(a) * k); if (y > 0.45) return false; }
    return !pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 5);
  };
  return spots.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cz) - Math.hypot(q[0] - cx, q[1] - cz)).find(([x, z]) => bare(x, z)) ?? null;
}
const sagAt = (x: number, z: number): number => D.blockAt(x, z)!.id;
// The mission stands on a roof across from the hot-spring plaza, and a great sun on each of
// the others listed. Of all the roofs in the city those are the ones the truck most often drives towards with a clear
// view, over 24 visits replayed. The great jar stands where 43rd and 44th St end.
{
  const b = sagNear(295, -188), [x, z] = sagIn(b, 0, -b.d / 2);
  b.r.wall = 0xf4ead8;
  D.addToBlock(b.block.id, "sagMission", [x, z, b.at[2]], { y: Math.round(D.topAt(...sagIn(b, 0, 0)) * 100) / 100 });
  for (const [px, pz] of [[-328, -69], [-254, -333], [-21, -200], [-451, 320], [126, -131], [-223, -19], [-530, -15]]) {
    const c = sagNear(px, pz), q = D.roofSpot(c, 5, 4) ?? D.roofSpot(c, 3, 3);
    console.log(`sun at ${q?.at} up ${q?.y}`);
    if (q) { D.addToBlock(c.block.id, "sagSun", q.at, { y: q.y }); }
  }
  const id = sagAt(694, -324), p = sagOpen(id, 7, 2) ?? sagOpen(id, 5.5, 1);
  console.log(`jar at ${p}`);
  if (p) { D.addToBlock(id, "sagOlla", [p[0], p[1], 0]); sagTaken.push([p[0], p[1], 7]); }
}
// The hot-spring plaza, and cactus gardens in the parks.
const sagPools: [number, number][] = [], sagGreens = new Set([sagAt(694, -324)]);
for (const [x, z] of [[286, -146], [337, -138], [527, -79], [699, 290], [-137, 288], [-34, 386], [-126, 469], [-321, 399]]) {
  const id = sagAt(x, z), big = sagOpen(id, 4.6, 4), p = big ?? sagOpen(id, 3.4, 3);
  if (p) { D.addToBlock(id, "sagSpring", [p[0], p[1], D.rand(x, z, 4) * 6], { r: big ? 3.6 : 2.5, steam: true }); sagTaken.push([p[0], p[1], big ? 4.6 : 3.4]); sagPools.push(p); if (x !== -321) sagGreens.add(id); }
  let beds = 0, cacti = 0;
  for (let i = 0; i < 4; i++) { const q = sagOpen(id, 1.7, 1, [x + Math.cos(i * 1.6) * 14, z + Math.sin(i * 1.6) * 14]); if (q) { D.addToBlock(id, "sagBed", [q[0], q[1], i], { r: 1.6, c: i }); sagTaken.push([q[0], q[1], 1.7]); beds++; } }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = sagOpen(id, 0.8, 0.5, [x + Math.cos(a) * (8 + i * 1.5), z + Math.sin(a) * (8 + i * 1.5)]); if (q) { D.addToBlock(id, "sagPlant", [q[0], q[1], a], { v: i % 4 === 3 ? 2 : i % 4 === 2 ? 4 : 1, h: i % 4 < 2 ? 7.5 + (i % 3) * 1.3 : 4.2 }); sagTaken.push([q[0], q[1], 1.4]); cacti++; } }
  console.log(`garden ${id}: ${p ? "spring" : "no spring"}, ${beds} beds, ${cacti} cacti`);
}
D.cap = 12_000;
// Windpumps in the open middles of blocks, where the truck most often passes.
{
  const pumps = D.blocks.filter((b) => b.b.inCity && !b.b.water && !sagGreens.has(b.id) && D.fits(b.x, b.z)).flatMap((b) => { const p = sagOpen(b.id, 2.4, 2); return p ? [{ x: p[0], z: p[1], id: b.id }] : []; });
  const got = D.bestSpots(pumps, 22, 75);
  for (const p of got.picks) { D.addToBlock(p.id, "sagPump", [p.x, p.z, D.rand(p.x, p.z) * 6]); sagTaken.push([p.x, p.z, 4]); }
  console.log(`pumps near ${got.share.toFixed(2)} of the time`);
}

// Garden walls, springs and beds in the open ground behind the pavements, busiest streets first.
// (A spring keeps 1.5 m from every wall: from the stock pieces by their height, and from the garden walls by their
// ends, each way round since either may be put down first.)
let sagWalls = 0, sagPotN = 0;
const sagRuns: [number, number, number, number][] = [];
const sagToRun = (x: number, z: number, [a, b, c, d]: number[]) => { const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z); };
const sagDry = (x: number, z: number, r: number) => sagRuns.every((q) => sagToRun(x, z, q) > r + 0.3) && sagTaken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r) && [...Array(48).keys()].every((i) => D.topAt(x + Math.cos(i * 0.393) * r * (1 - (i >> 4) * 0.3), z + Math.sin(i * 0.393) * r * (1 - (i >> 4) * 0.3)) < 0.45);
const sagSprings = sagPools.slice();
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
      const [x, z] = D.onFace(f, (st.a0 + st.a1) / 2, -4.6); if (sagDry(x, z, 4.1)) { D.addToBlock(id, "sagSpring", [x, z, st.at[2]], { r: 2.6, ...(sagSprings.every((q) => Math.hypot(q[0] - x, q[1] - z) > 290) ? { steam: true } : {}) }); sagSprings.push([x, z]); sagTaken.push([x, z, 4.1]); continue; }
    }
    const [x, z] = D.onFace(f, (st.a0 + st.a1) / 2, -0.95), [ax, az] = D.onFace(f, (st.a0 + st.a1 - len) / 2, -0.95), [bx, bz] = D.onFace(f, (st.a0 + st.a1 + len) / 2, -0.95);
    if (sagTaken.some(([p, q, rr]) => sagToRun(p, q, [ax, az, bx, bz]) < rr + 0.3)) continue;
    sagRuns.push([ax, az, bx, bz]);
    D.addToBlock(id, "sagWall", [x, z, st.at[2]], { len: Math.round(len * 10) / 10, gate: len > 6 }); sagWalls++;
  }
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.62, every: 13, max: 3 })) { D.addToBlock(id, "sagPots", [x, z, rot], { c: sagPotN % 12 }); sagPotN++; }
}
// A bed of cactus or bougainvillea on the bare sand at a few corners, well apart, and none in a block with a loading dock.
let sagBeds = 0;
const sagCorners = sagFaces.filter(([id]) => !D.blocks.find((b) => b.id === id)!.recipes.some((r) => r.k === "dock")).flatMap(([id, f]) => [D.span(f)[0] + 5, D.span(f)[1] - 5].map((a) => { const [x, z] = D.onFace(f, a, -2.6); return { id, x, z, seen: D.nearShare(x, z, 40) }; })).sort((p, q) => q.seen - p.seen);
const sagSet: { x: number; z: number }[] = [];
for (const { id, x, z } of sagCorners) {
  if (sagBeds >= 140) break;
  if (D.blockAt(x, z)?.id !== id || sagSet.some((q) => Math.hypot(q.x - x, q.z - z) < 55) || !D.fits(x, z) || !sagDry(x, z, 1.8) || D.use().pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5)) continue;
  D.addToBlock(id, "sagBed", [x, z, D.rand(x, z, 3) * 6], { r: 1.6, c: sagBeds % 4 }); sagTaken.push([x, z, 1.8]); sagSet.push({ x, z }); sagBeds++;
}
console.log(`${sagBeds} beds at corners`);
console.log(`${sagWalls} walls, ${sagSprings.length} springs, ${sagPotN} pots`);
for (const b of D.blocks) for (const g of b.recipes.filter((r) => r.k === "garage")) D.addToBlock(b.id, "sagStair", (g.at as Place | undefined) ?? [b.b.kx * BLOCK, b.b.kz * BLOCK, 0], { side: g.side });
// One mural on a works in three, on the wall with no door in it that the truck sees most. The same one never hangs twice within 170 m.
D.cap = Infinity;
const sagHung: [number, number, number][] = [], sagAllDoors = D.blocks.flatMap(({ b: B }) => B.inCity ? kerbDoors(D.plan, B.kx, B.kz).filter((d) => d !== null) : []), sagMills = sagWorks.filter((b) => b.r.use === "works");
for (const b of sagMills) {
  if (D.rand(b.at[0], b.at[1], 11) > 0.36) continue;
  const top = D.topAt(...sagIn(b, 0, 0)), c = [...Array(8).keys()].map((k) => ({ k, near: Math.min(...sagHung.filter((q) => q[2] === k).map((q) => Math.hypot(q[0] - b.at[0], q[1] - b.at[1])), 1e4 + D.rand(b.at[0], b.at[1], 20 + k)) })).filter((q) => q.near > 170).sort((p, q) => q.near - p.near)[0]?.k;
  if (c === undefined) continue;
  // (Each wall: the middle of its picture, its turn and the room along it. The front has its door in the middle.)
  const m = [[-b.w / 2, 0, Math.PI / 2, b.d - 1], [b.w / 2, 0, -Math.PI / 2, b.d - 1], [0, b.d / 2, Math.PI, b.w - 1], [b.w / 4 + 0.6, -b.d / 2, 0, b.w / 2 - 2.6]].flatMap(([u, v, turn, room]) => {
    const h = Math.min(3, top - 1.6, room / SAG_ASPECT[c]), w = h * SAG_ASPECT[c], [x, z] = sagIn(b, u, v), rot = b.at[2] + turn, out: [number, number] = [-Math.sin(rot), -Math.cos(rot)];
    if (h < 1.6) return [];
    for (const n of [0.6, 2, 4]) for (const e of [-0.5, 0, 0.5]) if (D.topAt(x + out[0] * n + Math.cos(rot) * w * e, z + out[1] * n - Math.sin(rot) * w * e) > 2.5) return [];
    if (sagAllDoors.some((d) => Math.hypot(d.x - x, d.z - z) < w / 2 + d.half + 0.8)) return [];
    const seen = D.nearShare(x + out[0] * 8, z + out[1] * 8, 30); return seen > 0.0003 ? [{ x, z, rot, w, seen }] : [];
  }).sort((p, q) => q.seen - p.seen)[0];
  if (m) { D.addToBlock(b.block.id, "sagPicture", [m.x, m.z, m.rot], { c, w: Math.round(m.w * 10) / 10, y: 1 }); sagHung.push([m.x, m.z, c]); }
}
console.log(`murals on ${sagHung.length} of ${sagMills.length} works`);
D.write();
