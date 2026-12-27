// Ironworks's dressing script (make dress CITY=brick-ironworks): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import { FACE_OF } from "../../src/citykit.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../../src/facilities.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { frontPt } from "../../src/shapes.ts";
import { IRO_POURS, IRO_SMITH, IRO_WHEELS } from "../../src/city-brick/ironworks-dress.ts";
import { iroShut } from "../../src_world/designs/dress/brick-ironworks.ts";

const D = await dresser("brick-ironworks");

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

// ---- pictures -----------------------------------------------------------------------------------
// One of the nine painted signs for a place at (x, z): the one whose nearest copy is furthest off, so that no view
// has the same one twice.
const iroHung: [number, number, number][] = [];
const iroPic = (x: number, z: number) => {
  const far = (p: number) => Math.min(1e4, ...iroHung.filter((q) => q[2] === p).map((q) => Math.hypot(q[0] - x, q[1] - z))), from = Math.floor(D.rand(x, z, 5) * 9);
  const p = Array.from({ length: 9 }, (_, i) => (from + i) % 9).sort((a, b) => far(b) - far(a))[0]; iroHung.push([x, z, p]); return p;
};
// The frame on side k of a rectangle in a tile at (ox, oz), its local -z out of the wall, with the wall's width and
// how far it stands from the edge of its block. (A grid block fills 18 to 60 m of its tile both ways.)
const IRO_OUT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const iroSide = (ox: number, oz: number, [x0, z0, x1, z1]: number[], k: number) => ({
  at: [ox + (k % 2 ? [x1, x0][k >> 1] : (x0 + x1) / 2), oz + (k % 2 ? (z0 + z1) / 2 : [z1, z0][k >> 1]), Math.atan2(-IRO_OUT[k][0], -IRO_OUT[k][1])] as [number, number, number], w: k % 2 ? z1 - z0 : x1 - x0, out: [60 - z1, 60 - x1, z0 - 18, x0 - 18][k],
});
const iroFar = (l: number[][], x: number, z: number, m: number) => !l.some(([p, q]) => Math.hypot(p - x, q - z) < m) && !!l.push([x, z]);

// ---- fronts -------------------------------------------------------------------------------------
// A shop has an iron front on its street side, in place of its awning and neon, and a picture in one window.
const iroDoors = (b: DressBlock) => ((D.file.blocks[b.id] as any).doors ?? []).filter(Boolean).map((q: { side: number; a: number; n: number }) => D.G.facePt(b.b.sides[q.side], q.a, q.n)) as { x: number; z: number }[];
let iroFronts = 0;
for (const b of D.blocks) if (b.b.inCity) for (const r of [...b.recipes]) if (r.k === "shop") {
  const [ox, oz] = r.at ?? [0, 0], { at, w, out } = iroSide(ox, oz, r.rect as number[], r.side as number), [X, Z, rot] = at, d: number[] = [];
  if (out > 4.5 || w < 3) continue;
  for (const q of iroDoors(b)) { const e = (q.x - X) * Math.sin(rot) + (q.z - Z) * Math.cos(rot), l = (q.x - X) * Math.cos(rot) - (q.z - Z) * Math.sin(rot); if (Math.abs(e) < 1.6 && Math.abs(l) < w / 2 + 0.6) d.push(Math.round((w / 2 - l) * 100) / 100); }
  D.addToBlock(b.id, "iroFront", at, { w: Math.round(w * 100) / 100, v: iroFronts++, p: iroPic(X, Z), ...(d.length ? { d } : {}) });
  delete r.awning; delete r.neon;
}

// ---- works --------------------------------------------------------------------------------------
// Some works have one great thing to look at: a picture, a furnace or a gear, on the wall that the truck sees most or on
// one shut door of a dock. The others are plain.
const iroShown: number[][] = []; let iroDoorArt = 0;
for (const { b } of D.blocks.filter((b) => b.b.inCity).map((b) => ({ b, n: D.nearShare(b.x, b.z, 150) })).sort((p, q) => q.n - p.n)) for (const r of [...b.recipes]) {
  const [ox, oz] = r.at ?? [0, 0];
  if (r.k === "warehouse" && r.ghost === undefined) {
    const s = [0, 1, 2, 3].filter((k) => k !== r.yardSide).map((k) => iroSide(ox, oz, r.rect as number[], k)).filter((q) => q.w > 9 && q.out < 12).sort((p, q) => D.nearShare(q.at[0], q.at[1], 40) - D.nearShare(p.at[0], p.at[1], 40))[0];
    if (!s || !iroFar(iroShown, s.at[0], s.at[1], 110)) continue;
    const p = [iroPic(s.at[0], s.at[1]), -1, -2][iroShown.length % 3], h = 4.2;
    D.addToBlock(b.id, "iroArt", s.at, { w: p >= 0 ? 7.5 : p === -1 ? 4.6 : 5, h, y: 0.9, p });
  }
  if (r.k === "dock") {
    const L = r.L as DockLayout, used = dockUsedBays(L), i = L.bays.findIndex((_, i) => !used.some((u) => Math.abs(u - i) <= 1) && iroShut(L, i)), k = FACE_OF[L.side];
    const H = dockDoorH(L), w = dockDoorW(L) * 2;
    if (i < 0) continue;
    const [x, z] = frontPt(L.side, L.bays[i], L.wall);
    if (!iroFar(iroShown, ox + x, oz + z, 110)) continue;
    const pic = iroDoorArt++ % 2 === 0, h = pic ? Math.min(H - 0.3, w / 1.68 - 0.1) : H - 0.45;
    D.addToBlock(b.id, "iroArt", [ox + x, oz + z, Math.atan2(-IRO_OUT[k][0], -IRO_OUT[k][1])], { w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100, y: Math.round((DOCK_PLATFORM + (pic ? (H - h) / 2 : 0.2)) * 100) / 100, p: pic ? iroPic(ox + x, oz + z) : -1, door: true });
  }
}

// ---- roofs --------------------------------------------------------------------------------------
// A few of the works that the truck sees most have a great gear or a steam hammer in the middle of their roofs, and a few
// others a burning chimney at a corner. A gear or a hammer faces the busier of the streets round it.
let iroStacks = 0, iroCrowns = 0;
const iroTops: number[][] = [], iroPipes: number[][] = [];
const iroSmoke: [number, number][] = [];   // (which chimneys smoke: far enough apart that few do at once)
// (None stands in these two tiles: a truck at the gate saw them over the roofs, which cost 10 draw calls a frame.)
const iroLow = ["8,-10", "8,-11"];
const iroWorksIn = D.blocks.filter((b) => b.b.inCity && b.site === "dock" && !iroLow.includes(`${Math.floor(b.x / 60)},${Math.floor(b.z / 60)}`)).map((b) => ({ b, n: D.nearShare(b.x, b.z, 150) })).sort((p, q) => q.n - p.n);
for (const { b } of iroWorksIn) {
  const R = D.roof(b.id); if (!R || R.x1 - R.x0 < 9 || R.z1 - R.z0 < 9 || R.y > 16) continue;
  const flat = (u: number, q: number, r: number) => [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].every(([i, j]) => Math.abs(D.topAt(u + i, q + j) - R.y) < 0.12);
  const at = iroCrowns < 24 && [0.5, 0.3, 0.7].flatMap((i) => [0.5, 0.3, 0.7].map((j) => [R.x0 + (R.x1 - R.x0) * i, R.z0 + (R.z1 - R.z0) * j])).find(([x, z]) => flat(x, z, 3.4));
  if (at && iroFar(iroTops, at[0], at[1], 170)) {
    const [x, z] = at, across = D.nearShare(x + 45, z, 45) + D.nearShare(x - 45, z, 45) > D.nearShare(x, z + 45, 45) + D.nearShare(x, z - 45, 45);
    D.addToBlock(b.id, "iroCrown", [x, z, across ? Math.PI / 2 : 0], { y: R.y, v: iroCrowns++ });
  } else if (iroStacks < 24) for (const [u, q] of [[R.x0 + 2.6, R.z0 + 2.6], [R.x1 - 2.6, R.z0 + 2.6], [R.x0 + 2.6, R.z1 - 2.6], [R.x1 - 2.6, R.z1 - 2.6]]) if (flat(u, q, 1.8) && iroFar(iroPipes, u, q, 170)) {
    const smoke = !iroSmoke.some(([p, c]) => Math.hypot(p - u, c - q) < 420); if (smoke) iroSmoke.push([u, q]);
    D.addToBlock(b.id, "iroStack", [u, q, 0], { y: R.y, h: 17 + Math.round(D.rand(b.id, 4) * 8), v: iroStacks++, ...(smoke ? { smoke } : {}) }); break;
  }
}

// The stair tower of each parking garage: a picture between two fires on every other one, and a hearth on the rest.
let iroTowers = 0;
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage" && r.open) D.addToBlock(b.id, "iroTower", r.at as [number, number, number], { side: r.side, ...(iroTowers++ % 2 ? {} : { p: iroPic(b.x, b.z) }) });

// ---- streets ------------------------------------------------------------------------------------
let iroGantries = 0, iroRails = 0;
const iroOver: [number, number][] = [];
for (const [st] of D.busiest(700)) {
  if (!st.inCity || st.len < 45) continue;
  if (iroRails < 160) { D.addToStreet(st.id, "iroRail", D.onStreet(st.id, st.len / 2), { len: Math.round(st.len - 22) }); iroRails++; }
  const [mx, mz] = D.onStreet(st.id, st.len / 2);
  if (iroGantries >= 80 || iroOver.some(([x, z]) => Math.hypot(x - mx, z - mz) < 130)) continue;
  const G = D.gantry(st.id, st.len / 2, { r: 0.45, reach: 14 }) ?? D.gantry(st.id, st.len / 2, { r: 0.45, reach: 14, over: ["tree"] });   // (a tree goes only where no place is clear of them)
  if (!G) continue;
  D.addToStreet(st.id, "iroGantry", G.at, { half: Math.round(G.half * 100) / 100, v: iroGantries }); iroOver.push([G.at[0], G.at[1]]); iroGantries++;
}
const iroStrips: { x: number; z: number; b: number; at: [number, number, number] }[] = [];
// A cart, ingots or an anvil stands in a few works' yards. (Only the blocks the truck passes are looked at, since a strip
// takes a while to find.)
const iroPassed = D.blocks.filter((b) => b.b.inCity && b.recipes.some((r) => r.k === "warehouse" || r.k === "dock")).map((b) => ({ b, n: D.nearShare(b.x, b.z, 60) })).sort((p, q) => q.n - p.n).slice(0, 140);
for (const { b } of iroPassed) for (const f of D.faces(b.id)) for (const q of D.strips(f, { depth: 1.7, min: 4.4 }).slice(0, 2)) iroStrips.push({ x: q.at[0], z: q.at[1], b: b.id, at: q.at });
const iroPut: [number, number][] = [];
for (const { q } of iroStrips.map((q) => ({ q, n: D.nearShare(q.x, q.z, 45) })).sort((p, q) => q.n - p.n)) {
  if (iroPut.length >= 20 || iroPut.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < 180)) continue;
  D.addToBlock(q.b, "iroPiece", q.at, { v: iroPut.length }); iroPut.push([q.x, q.z]);
}
console.log(`${iroFronts} shop fronts, ${iroShown.length} works with one great thing, ${iroCrowns} roof crowns, ${iroStacks} chimneys, ${iroGantries} gantries, ${iroRails} streets of rails, ${iroPut.length} pieces in yards, ${iroTowers} garage towers, ${iroFelled} trees felled`);

D.write();
