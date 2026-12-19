// Saguaro Springs's dressing script (make dress CITY=desert-saguaro-springs): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { seedOf } from "../../src/contents.ts";
import { kerbDoors } from "../../src/city.ts";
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
  if (r.k === "conifer" && block) { const [x, z] = frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, r.x as number, r.z as number); sagBlockTrees.push([block.id, [x, z, 0], undefined]); return false; }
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
  // (In the middle of a block little of a cactus shows, so there it is an agave or a prickly pear.)
  const deep = !up && D.nearShare(at[0], at[1], 45) < 0.004;
  D.addToBlock(id, "sagPlant", at, { v: deep ? 3 + (v & 1) : up && v < 2 ? 3 : v, h: Math.round((v < 2 ? 5.5 + sagR(at, 4) * 4 : v === 2 ? 4.4 : 3.6) * 10) / 10, ...(up ? { y } : {}) });
}
console.log(`trees: ${sagStreetTrees.length} on streets, ${sagBlockTrees.length} on blocks`);

// The landmarks stand where they stand, however full the tile.
D.cap = Infinity;
const sagShops = D.buildings("lotBuilding"), sagNear = (x: number, z: number) => sagShops.slice().sort((p, q) => Math.hypot(p.at[0] - x, p.at[1] - z) - Math.hypot(q.at[0] - x, q.at[1] - z))[0];
const sagIn = (b: (typeof sagShops)[number], u: number, v: number): [number, number] => frameApply({ ox: b.at[0], oz: b.at[1], rot: b.at[2] }, u, v);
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
// Beds of cactus and bougainvillea on the sand that is still bare behind the pavements, where the truck stops or turns.
// (Within 26 m the share tells a stop from a street only driven along, where a bed would add to the heaviest views.)
let sagBeds = 0;
const sagSeen = (x: number, z: number, k: number) => D.nearShare(x, z, 40) >= k || D.nearShare(x, z, 26) >= 0.0012;
for (const [id, f] of sagFaces) {
  for (const st of D.strips(f, { depth: 2.8, min: 3, from: 0.4 })) for (let a = st.a0 + 1.5; a <= st.a1 - 1.5; a += 5.5) {
    const [x, z] = D.onFace(f, a, -1.9); if (!sagSeen(x, z, 0.002) || !sagDry(x, z, 1.3)) continue;
    D.addToBlock(id, "sagBed", [x, z, D.rand(x, z, 3) * 6], { r: 1.4, c: sagBeds % 4 }); sagTaken.push([x, z, 1.6]); sagBeds++;
  }
  for (const n of [9, 16]) for (let a = D.span(f)[0] + 4; a < D.span(f)[1] - 3; a += 9) {
    const [x, z] = D.onFace(f, a, -n); if (D.blockAt(x, z)?.id !== id || !sagSeen(x, z, 0.003) || !D.fits(x, z) || !sagDry(x, z, 1.7) || D.use().pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6)) continue;
    D.addToBlock(id, "sagBed", [x, z, D.rand(x, z, 3) * 6], { r: 1.6, c: sagBeds % 4 }); sagTaken.push([x, z, 1.8]); sagBeds++;
  }
}
console.log(`${sagBeds} beds on bare sand`);
console.log(`${sagWalls} walls, ${sagSprings.length} springs, ${sagPotN} pots`);
// A delivery's door in a shop's front stands beside the door painted there (tools/doorprobe.ts), so it gets a surround,
// and plaster over what it cuts. The windows' places are the trim's (saguaro-springs-dress.ts sagLot).
D.cap = Infinity;
let sagDoors = 0;
for (const { b: B } of D.blocks) for (const d of B.inCity ? kerbDoors(D.plan, B.kx, B.kz) : []) {
  if (!d) continue;
  const at = sagShops.find((b) => {
    if (Math.hypot(b.at[0] - d.x, b.at[1] - d.z) > b.w + b.d) return false;
    const [fx, fz] = sagIn(b, 0, -b.d / 2), [ux, uz] = [Math.cos(b.at[2]), -Math.sin(b.at[2])];
    return Math.abs((d.x - fx) * ux + (d.z - fz) * uz) < b.w / 2 && Math.abs((d.x - fx) * uz - (d.z - fz) * ux) < 0.4;
  });
  if (!at || at.r.use === "house" || at.r.use === "works") continue;
  const [fx, fz] = sagIn(at, 0, -at.d / 2), L = at.w, bays = Math.max(1, Math.round(L / 3.4)), bw = L / bays, u = L / 2 - ((d.x - fx) * Math.cos(at.at[2]) - (d.z - fz) * Math.sin(at.at[2]));
  const half = d.half, pieces: [number, number][] = [[bays > 1 ? L - L * Math.round(bays / 2) / bays : L / 2, 0.55]], cuts: number[] = [];
  if (bays > 1) for (let i = 0; i < bays; i++) pieces.push([(i + 0.5) * bw, Math.min(2.15, bw - 1.1) / 2]);
  for (const [m, w] of pieces) if (Math.abs(m - u) < w + half + 0.85 && m - w > 0 && m + w < L) cuts.push(Math.round((m - w - 0.04 - u) * 100) / 100, Math.round((m + w + 0.04 - u) * 100) / 100);
  // (No lantern where a corner pier stands: 1 is the one at the lower u of the recipe's side, 2 the other.)
  const lamps = [-1, 1].reduce((n, e) => { const w = u + e * (half + 0.65); return Math.min(Math.abs(w - 0.38), Math.abs(w - L + 0.38)) < 0.62 ? n : n + (e + 3) / 2; }, 0);
  const [x, z] = sagIn(at, L / 2 - u, -at.d / 2);
  D.addToBlock(at.block.id, "sagDoor", [x, z, at.at[2]], { wall: at.r.wall, half, h: d.h, cuts, lamps });
  sagDoors++;
}
console.log(`${sagDoors} doors framed`);
for (const b of D.blocks) for (const g of b.recipes.filter((r) => r.k === "garage")) D.addToBlock(b.id, "sagStair", (g.at as Place | undefined) ?? [b.b.kx * BLOCK, b.b.kz * BLOCK, 0], { side: g.side });
D.write();
