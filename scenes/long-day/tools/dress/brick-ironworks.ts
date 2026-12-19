// Ironworks's dressing script (make dress CITY=brick-ironworks): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import { frontRect } from "../../src/citykit.ts";

const D = await dresser("brick-ironworks");

// A third of the street trees go, and the awnings and neon that the iron fronts take the place of.
// (The trees downtown stay: which bay of a podium has its door was worked out with them there.)
const iroDowntown = D.blocks.filter((b) => b.district === "downtown");
D.edit((r, { street }) => {
  if (r.k === "tree" && street) {
    const x = (r.t as number[])[0] * 60 + (r.x as number), z = (r.t as number[])[1] * 60 + (r.z as number);
    if (D.rand(x, z, 1) < 0.34 && !iroDowntown.some((b) => Math.hypot(b.x - x, b.z - z) < 45)) return false;
  }
  if (r.k === "shop") { delete r.awning; delete r.neon; }
});

// ---- landmarks -----------------------------------------------------------------------------------
// The blocks of the Iron Smith, a Great Wheel and three of the Great Pours lose their trees, and so do the outskirts round
// the landmarks that close a street. (What each lists is where ironworks-dress.ts draws it.)
const iroYards = [99, 154, 329, 354, 468], iroEnds: [number, number, number][] = [[768, 489, 28], [609, -768, 28], [-768, 489, 28], [309, 776, 28], [-770, 9, 20], [609, 778, 20]];
D.edit((r, { block }) => {
  if (block && iroYards.includes(block.id) && (r.k === "tree" || r.k === "conifer")) return false;
  if (!block && (r.k === "landTree" || r.k === "rock") && r.x !== undefined) {
    const [ox, oz] = r.at ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60], x = ox + (r.x as number), z = oz + (r.z as number);
    if (iroEnds.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) return false;
  }
});

// ---- the ore railway -----------------------------------------------------------------------------
// Each viaduct runs over the blocks of one street between two sheds, on a pair of columns every 20 m or so
// where there is room for one.
let iroBents = 0;
for (const [name, z, x0, x1] of [["8th St", 429, 9, 429], ["40th St", -531, -51, 249]] as [string, number, number, number][]) for (let x = x0; x <= x1; x += 60) {
  const st = D.streetNear(x + 30, z, name), end = x === x0 ? -1 : x === x1 ? 1 : 0, first = x === x0 + 60, last = x === x1 - 60;
  if (end) D.addToStreet(st.id, "iroShed", [x + 30, z, end < 0 ? 0 : Math.PI], { len: 42 });
  else D.addToStreet(st.id, "iroDeck", [x + 30 + (first ? -4.5 : last ? 4.5 : 0), z, 0], { len: first || last ? 69 : 60 });
  for (const s of end ? [12, 30, 48] : [13, 30, 47]) { const G = D.gantry(st.id, s, { r: 0.45, reach: 7, over: ["tree"] }); if (G) { D.addToStreet(st.id, "iroBent", G.at, { half: Math.round(G.half * 100) / 100 }); iroBents++; } }
}

// ---- fronts -------------------------------------------------------------------------------------
// Every wall of a shop, a court or a podium that stands on a street has an iron front, and the end
// wall of a terrace has a works' wall. (A grid block fills 18 to 60 m of its tile both ways.)
const iroDoors = (b: DressBlock) => ((D.file.blocks[b.id] as any).doors ?? []).filter(Boolean).map((q: { side: number; a: number; n: number }) => D.G.facePt(b.b.sides[q.side], q.a, q.n)) as { x: number; z: number }[];
let iroFronts = 0;
const iroWallAt = (b: DressBlock, ox: number, oz: number, rect: number[], k: number, use: string, top: number, floors: number, skip: (u: number) => boolean = () => false) => {
  const [x0, z0, x1, z1] = rect, n = [[0, 1], [1, 0], [0, -1], [-1, 0]][k], at: [number, number] = k % 2 ? [k === 1 ? x1 : x0, (z0 + z1) / 2] : [(x0 + x1) / 2, k ? z0 : z1];
  const out = [60 - z1, 60 - x1, z0 - 18, x0 - 18][k], w = k % 2 ? z1 - z0 : x1 - x0;
  if (out > 4.5 || w < 3 || skip(w)) return;
  const rot = Math.atan2(-n[0], -n[1]), X = ox + at[0], Z = oz + at[1], d: number[] = [];
  for (const q of iroDoors(b)) { const e = (q.x - X) * n[0] + (q.z - Z) * n[1], l = (q.x - X) * Math.cos(rot) - (q.z - Z) * Math.sin(rot); if (Math.abs(e) < 1.6 && Math.abs(l) < w / 2 + 0.6) d.push(Math.round((w / 2 - l) * 100) / 100); }
  D.addToBlock(b.id, "iroFront", [X, Z, rot], { w: Math.round(w * 100) / 100, top: Math.round(top * 10) / 10, use, floors, v: Math.floor(D.rand(X, Z, 2) * 60), ...(d.length ? { d } : {}) }); iroFronts++;
};
for (const b of D.blocks) if (b.b.inCity) for (const r of [...b.recipes]) {
  const [ox, oz] = r.at ?? [0, 0];
  if (r.k === "shop") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, "shop", 4.2 + ((r.floors as number) - 1) * 3.4, r.floors as number);
  if (r.k === "court") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, "court", 3.4, r.floors as number);
  if (r.k === "podiumTower") for (let k = 0; k < 4; k++) iroWallAt(b, ox, oz, r.rect as number[], k, r.sign === "marquee" && r.front === k ? "works" : "podium", 5, 1);
  if (r.k === "rowHouse") {
    // (A row house's side as boxes have them: shapes.ts FRONT_NODE.)
    const side = r.side as number, a0 = r.a0 as number, a1 = r.a1 as number, n0 = r.n0 as number, f = frontRect(side, a0, a1, n0, n0 + 10), own = [2, 0, 3, 1][side];
    for (let k = 0; k < 4; k++) if (k % 2 !== own % 2) iroWallAt(b, ox, oz, [f.x0, f.z0, f.x1, f.z1], k, "works", (r.floors as number) * 3.1, r.floors as number);
  }
}

// ---- roofs --------------------------------------------------------------------------------------
// A works has a burning chimney at a corner of its roof, and the ones the truck sees most a great gear or a
// steam hammer in the middle of theirs, turned to the busier of the streets round it.
let iroStacks = 0, iroCrowns = 0;
const iroSmoke: [number, number][] = [];   // (which chimneys smoke: far enough apart that few do at once)
const iroWorksIn = D.blocks.filter((b) => b.b.inCity && b.site === "dock").map((b) => ({ b, n: D.nearShare(b.x, b.z, 150) })).sort((p, q) => q.n - p.n);
for (const { b } of iroWorksIn) {
  const R = D.roof(b.id); if (!R || R.x1 - R.x0 < 9 || R.z1 - R.z0 < 9 || R.y > 16) continue;
  const flat = (u: number, q: number, r: number) => [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].every(([i, j]) => Math.abs(D.topAt(u + i, q + j) - R.y) < 0.12);
  const at = iroCrowns < 90 && [0.5, 0.3, 0.7].flatMap((i) => [0.5, 0.3, 0.7].map((j) => [R.x0 + (R.x1 - R.x0) * i, R.z0 + (R.z1 - R.z0) * j])).find(([x, z]) => flat(x, z, 3.4));
  if (at) {
    const [x, z] = at, across = D.nearShare(x + 45, z, 45) + D.nearShare(x - 45, z, 45) > D.nearShare(x, z + 45, 45) + D.nearShare(x, z - 45, 45);
    D.addToBlock(b.id, "iroCrown", [x, z, across ? Math.PI / 2 : 0], { y: R.y, v: iroCrowns++ });
  }
  if (iroStacks < 70) for (const [u, q] of [[R.x0 + 2.6, R.z0 + 2.6], [R.x1 - 2.6, R.z0 + 2.6], [R.x0 + 2.6, R.z1 - 2.6], [R.x1 - 2.6, R.z1 - 2.6]]) if (flat(u, q, 1.8)) {
    const smoke = !iroSmoke.some(([p, c]) => Math.hypot(p - u, c - q) < 260); if (smoke) iroSmoke.push([u, q]);
    D.addToBlock(b.id, "iroStack", [u, q, 0], { y: R.y, h: 17 + Math.round(D.rand(b.id, 4) * 8), v: iroStacks++, ...(smoke ? { smoke } : {}) }); break;
  }
}

// ---- streets ------------------------------------------------------------------------------------
let iroGantries = 0, iroRails = 0;
const iroOver: [number, number][] = [];
for (const [st] of D.busiest(700)) {
  if (!st.inCity || st.len < 45) continue;
  if (iroRails < 160) { D.addToStreet(st.id, "iroRail", D.onStreet(st.id, st.len / 2), { len: Math.round(st.len - 22) }); iroRails++; }
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if ((mz === 429 && mx > 0 && mx < 480) || (mz === -531 && mx > -60 && mx < 310)) continue;   // (under a viaduct)
  if (iroGantries >= 230 || iroOver.some(([x, z]) => Math.hypot(x - mx, z - mz) < 52)) continue;
  const G = D.gantry(st.id, st.len / 2, { r: 0.45, reach: 14, over: ["tree"] });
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
console.log(`${iroFronts} fronts, ${iroCrowns} roof crowns, ${iroStacks} chimneys, ${iroGantries} gantries, ${iroRails} streets of rails, ${iroPut.length} pieces on ${iroStrips.length} strips, ${iroBents} bents`);

D.write();
