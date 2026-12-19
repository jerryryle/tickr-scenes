// Ironworks's dressing script (make dress CITY=brick-ironworks): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import { frontRect } from "../../src/citykit.ts";
import { GARAGE_H } from "../../src/route.ts";
import { frontPt } from "../../src/shapes.ts";
import { IRO_POURS, IRO_SMITH, IRO_WHEELS } from "../../src/city-brick/ironworks-dress.ts";

const D = await dresser("brick-ironworks");

// The awnings and neon that the iron fronts take the place of go.
D.edit((r) => { if (r.k === "shop") { delete r.awning; delete r.neon; } });

// ---- landmarks -----------------------------------------------------------------------------------
// A tree or a rock goes only from under a landmark, whose foot reaches `a` m along its local x and `b` along its
// local z. None stands in a street, in water or in a building.
const iroFeet = [[...IRO_SMITH, 16, 10, 3], ...IRO_WHEELS.map((q) => [...q, 20.4, 6, 0]), ...IRO_POURS.map((q) => [...q, 7, 10.5, 2])];
const iroUnder = (x: number, z: number, e: number) => iroFeet.some(([u, w, rot, a, b, c]) => { const i = x - u, j = z - w, p = i * Math.cos(rot) - j * Math.sin(rot), q = i * Math.sin(rot) + j * Math.cos(rot); return Math.abs(p - c) < a + e && Math.abs(q) < b + e; });
const iroBad = new Set<string>();
for (const [u, w, rot, a, b, c] of iroFeet) for (let i = -4; i <= 4; i++) for (let k = -2; k <= 2; k++) {
  const p = c + a * i / 4, q = b * k / 2, x = u + p * Math.cos(rot) + q * Math.sin(rot), z = w - p * Math.sin(rot) + q * Math.cos(rot), at = D.G.blockAt(x, z);
  if (at?.water || D.streets.some((st) => { const [x0, z0] = D.onStreet(st.id, 0), [x1, z1] = D.onStreet(st.id, st.len), l = st.len || 1, t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / l / l)); return Math.hypot(x - x0 - (x1 - x0) * t, z - z0 - (z1 - z0) * t) < st.half; }) || D.topAt(x, z) > 8) iroBad.add(`${u}, ${w} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
}
if (iroBad.size) throw new Error(`landmarks are not on open ground: ${[...iroBad].join("; ")}`);
let iroFelled = 0;
D.edit((r, { block }) => {
  if (!["tree", "conifer", "landTree", "rock"].includes(r.k) || r.x === undefined) return;
  const t = r.t as number[] | undefined, [ox, oz] = r.at ?? (t ? [t[0] * 60, t[1] * 60] : [0, 0]);
  if (iroUnder(ox + (r.x as number), oz + (r.z as number), block ? 1.2 : 2)) { iroFelled++; return false; }
});

// ---- fronts -------------------------------------------------------------------------------------
// Every wall of a shop, a court or a podium that stands on a street has an iron front, and the end
// wall of a terrace has a works' wall. (A grid block fills 18 to 60 m of its tile both ways.)
const iroDoors = (b: DressBlock) => ((D.file.blocks[b.id] as any).doors ?? []).filter(Boolean).map((q: { side: number; a: number; n: number }) => D.G.facePt(b.b.sides[q.side], q.a, q.n)) as { x: number; z: number }[];
let iroFronts = 0;
const iroWallAt = (b: DressBlock, ox: number, oz: number, rect: number[], k: number, use: string, top: number) => {
  const [x0, z0, x1, z1] = rect, n = [[0, 1], [1, 0], [0, -1], [-1, 0]][k], at: [number, number] = k % 2 ? [k === 1 ? x1 : x0, (z0 + z1) / 2] : [(x0 + x1) / 2, k ? z0 : z1];
  const out = [60 - z1, 60 - x1, z0 - 18, x0 - 18][k], w = k % 2 ? z1 - z0 : x1 - x0;
  if (out > 4.5 || w < 3) return;
  const rot = Math.atan2(-n[0], -n[1]), X = ox + at[0], Z = oz + at[1], d: number[] = [];
  for (const q of iroDoors(b)) { const e = (q.x - X) * n[0] + (q.z - Z) * n[1], l = (q.x - X) * Math.cos(rot) - (q.z - Z) * Math.sin(rot); if (Math.abs(e) < 1.6 && Math.abs(l) < w / 2 + 0.6) d.push(Math.round((w / 2 - l) * 100) / 100); }
  D.addToBlock(b.id, "iroFront", [X, Z, rot], { w: Math.round(w * 100) / 100, top: Math.round(top * 10) / 10, use, v: Math.floor(D.rand(X, Z, 2) * 60), ...(d.length ? { d } : {}) }); iroFronts++;
};
for (const b of D.blocks) if (b.b.inCity) for (const r of [...b.recipes]) {
  const [ox, oz] = r.at ?? [0, 0];
  if (r.k === "shop") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, "shop", 4.2 + ((r.floors as number) - 1) * 3.4);
  if (r.k === "court") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, "court", 3.4);
  if (r.k === "podiumTower") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, r.sign === "marquee" && r.front === k ? "works" : "podium", 5);
  if (r.k === "rowHouse") {
    // (A row house's side as boxes have them: shapes.ts FRONT_NODE.)
    const side = r.side as number, a0 = r.a0 as number, a1 = r.a1 as number, n0 = r.n0 as number, f = frontRect(side, a0, a1, n0, n0 + 10), own = [2, 0, 3, 1][side];
    for (let k = 0; k < 4; k++) if (k % 2 !== own % 2) iroWallAt(b, ox, oz, [f.x0, f.z0, f.x1, f.z1], k, "works", (r.floors as number) * 3.1);
  }
}

// ---- roofs --------------------------------------------------------------------------------------
// The works that the truck sees most have a great gear or a steam hammer in the middle of their roofs, and the
// ones it sees most of all a burning chimney at a corner too. A gear or a hammer faces the busier of the streets
// round it.
let iroStacks = 0, iroCrowns = 0;
const iroSmoke: [number, number][] = [];   // (which chimneys smoke: far enough apart that few do at once)
// (None stands in these two tiles: a truck at the gate saw them over the roofs, which cost 10 draw calls a frame.)
const iroLow = ["8,-10", "8,-11"];
const iroWorksIn = D.blocks.filter((b) => b.b.inCity && b.site === "dock" && !iroLow.includes(`${Math.floor(b.x / 60)},${Math.floor(b.z / 60)}`)).map((b) => ({ b, n: D.nearShare(b.x, b.z, 150) })).sort((p, q) => q.n - p.n);
for (const { b } of iroWorksIn) {
  const R = D.roof(b.id); if (!R || R.x1 - R.x0 < 9 || R.z1 - R.z0 < 9 || R.y > 16) continue;
  const flat = (u: number, q: number, r: number) => [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].every(([i, j]) => Math.abs(D.topAt(u + i, q + j) - R.y) < 0.12);
  const at = iroCrowns < 90 && [0.5, 0.3, 0.7].flatMap((i) => [0.5, 0.3, 0.7].map((j) => [R.x0 + (R.x1 - R.x0) * i, R.z0 + (R.z1 - R.z0) * j])).find(([x, z]) => flat(x, z, 3.4));
  if (at) {
    const [x, z] = at, across = D.nearShare(x + 45, z, 45) + D.nearShare(x - 45, z, 45) > D.nearShare(x, z + 45, 45) + D.nearShare(x, z - 45, 45);
    D.addToBlock(b.id, "iroCrown", [x, z, across ? Math.PI / 2 : 0], { y: R.y, v: iroCrowns++ });
  }
  if (iroStacks < 45) for (const [u, q] of [[R.x0 + 2.6, R.z0 + 2.6], [R.x1 - 2.6, R.z0 + 2.6], [R.x0 + 2.6, R.z1 - 2.6], [R.x1 - 2.6, R.z1 - 2.6]]) if (flat(u, q, 1.8)) {
    const smoke = !iroSmoke.some(([p, c]) => Math.hypot(p - u, c - q) < 420); if (smoke) iroSmoke.push([u, q]);
    D.addToBlock(b.id, "iroStack", [u, q, 0], { y: R.y, h: 17 + Math.round(D.rand(b.id, 4) * 8), v: iroStacks++, ...(smoke ? { smoke } : {}) }); break;
  }
}

// The stair tower of each parking garage, and up to six fires on its roof's outer wall, those nearest the truck's
// bay, 8 m apart and clear of the tower. (`l` lists where each stands in the garage's frame: x, y and z.)
let iroTowers = 0;
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage" && r.open) {
  const [ox, oz] = r.at!, side = r.side as number, near = frontPt(side, 33, 34), tower = frontPt(side, 32.5, 41), l: number[] = [], spots: [number, number, number, number][] = [];
  for (let x = 1; x < 60; x += 0.25) for (let z = 1; z < 60; z += 0.25) { const y = D.topAt(ox + x, oz + z) - GARAGE_H; if (y > 0.7 && y < 1.3 && [0.1, -0.1].every((e) => Math.abs(D.topAt(ox + x + e, oz + z + e) - GARAGE_H - y) < 0.02)) spots.push([Math.hypot(x - near[0], z - near[1]), x, y + GARAGE_H, z]); }
  for (const [, x, y, z] of spots.sort((p, q) => p[0] - q[0])) {
    if (l.length >= 18) break;
    if (Math.hypot(x - tower[0], z - tower[1]) < 5 || l.some((_, i) => i % 3 === 0 && Math.hypot(l[i] - x, l[i + 2] - z) < 8)) continue;
    l.push(x, Math.round(y * 100) / 100, z);
  }
  D.addToBlock(b.id, "iroTower", r.at as [number, number, number], { side, v: iroTowers++, l });
}

// ---- streets ------------------------------------------------------------------------------------
let iroGantries = 0, iroRails = 0;
const iroOver: [number, number][] = [];
for (const [st] of D.busiest(700)) {
  if (!st.inCity || st.len < 45) continue;
  if (iroRails < 160) { D.addToStreet(st.id, "iroRail", D.onStreet(st.id, st.len / 2), { len: Math.round(st.len - 22) }); iroRails++; }
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (iroGantries >= 230 || iroOver.some(([x, z]) => Math.hypot(x - mx, z - mz) < 52)) continue;
  const G = D.gantry(st.id, st.len / 2, { r: 0.45, reach: 14 }) ?? D.gantry(st.id, st.len / 2, { r: 0.45, reach: 14, over: ["tree"] });   // (a tree goes only where no place is clear of them)
  if (!G) continue;
  D.addToStreet(st.id, "iroGantry", G.at, { half: Math.round(G.half * 100) / 100, v: iroGantries }); iroOver.push([G.at[0], G.at[1]]); iroGantries++;
}
const iroStrips: { x: number; z: number; b: number; at: [number, number, number] }[] = [];
// (Only round the blocks the truck passes, since a strip takes a while to find.)
const iroPassed = D.blocks.filter((b) => b.b.inCity && !b.b.water).map((b) => ({ b, n: D.nearShare(b.x, b.z, 60) })).sort((p, q) => q.n - p.n).slice(0, 140);
for (const { b } of iroPassed) for (const f of D.faces(b.id)) for (const q of D.strips(f, { depth: 1.7, min: 4.4 }).slice(0, 2)) iroStrips.push({ x: q.at[0], z: q.at[1], b: b.id, at: q.at });
const iroPut: [number, number][] = [];
for (const { q } of iroStrips.map((q) => ({ q, n: D.nearShare(q.x, q.z, 45) })).sort((p, q) => q.n - p.n)) {
  if (iroPut.length >= 330 || iroPut.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < 15)) continue;
  D.addToBlock(q.b, "iroPiece", q.at, { v: iroPut.length }); iroPut.push([q.x, q.z]);
}
console.log(`${iroFronts} fronts, ${iroCrowns} roof crowns, ${iroStacks} chimneys, ${iroGantries} gantries, ${iroRails} streets of rails, ${iroPut.length} pieces on ${iroStrips.length} strips, ${iroTowers} garage towers, ${iroFelled} trees felled`);

D.write();
