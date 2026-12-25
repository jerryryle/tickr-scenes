// Sun Mesa's dressing script (make dress CITY=desert-sun-mesa): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { historyOf, streetBlock } from "../streethistory.ts";
import { dresser } from "./kit.ts";
import type { DressBlock, Place } from "./kit.ts";

const D = await dresser("desert-sun-mesa");

// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=desert-sun-mesa comes after this: it puts up the same ones and hangs their neon.
const smnOrigin = (b: DressBlock): Place => [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0];
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...historyOf(D.plan, b.b).map((r) => ({ at: smnOrigin(b), ...r })), ...b.recipes.filter((r) => r.k === "bladeSigns")];

// Of the trees, half become Joshua trees and beds of yucca, and three in ten go. The rest are the look's small green trees.
const smnStreetTrees: [number, Place][] = [], smnBlockTrees: [number, Place][] = [];
D.edit((r, { block, street }) => {
  if ((r.k !== "tree" && r.k !== "conifer") || r.y !== undefined) return;   // (One with a height stands on a roof or in a tub.)
  const t = r.t as [number, number] | undefined, f = r.at ?? [t![0] * BLOCK, t![1] * BLOCK, 0], [x, z] = frameApply({ ox: f[0], oz: f[1], rot: f[2] }, r.x as number, r.z as number), u = D.rand(x, z, 1);
  if (u < 0.2 && r.k === "tree") return;
  if (u < 0.7) { if (street) smnStreetTrees.push([street.id, [x, z, 0]]); else if (block) smnBlockTrees.push([block.id, [x, z, 0]]); }
  return false;
});
D.rebuilt();
const smnR = (v: number) => Math.round(v * 100) / 100;
for (const [id, at] of smnStreetTrees) { const u = D.rand(at[0], at[1], 2); D.addToStreet(id, "smnTree", at, { h: smnR(4.4 + u * 2.4), v: 0 }); }
for (const [id, at] of smnBlockTrees) { const u = D.rand(at[0], at[1], 2); D.addToBlock(id, "smnTree", at, { h: smnR(3.4 + u * 2.6), v: u < 0.4 ? 1 : 0 }); }
console.log(`${smnStreetTrees.length} Joshua trees on streets, ${smnBlockTrees.length} and beds of yucca on blocks`);

// Whether (x, z) is at least `far` m from each of `placed`, which it then joins.
const smnApart = (placed: [number, number][], x: number, z: number, far: number) => placed.every(([a, b]) => Math.hypot(a - x, b - z) >= far) && placed.push([x, z]) > 0;
// Along the streets that the truck drives most: a roadside figure on open ground behind the pavement, and a turning atom on its pole at the kerb.
const smnFigures: [number, number][] = [], smnSpins: [number, number][] = [], smnFaces = new Set<number>();
for (const [st] of D.busiest(220)) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (smnFaces.has(f) || !block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  smnFaces.add(f);
  if (smnFigures.length < 18) for (const s of D.strips(f, { depth: 5.4, min: 6, from: 0.5 }).slice(0, 1)) {
    const [x, z] = s.at; if (!smnApart(smnFigures, x, z, 130)) continue;
    D.addToBlock(block.id, "smnFigure", s.at, { v: (smnFigures.length - 1) % 6, h: smnR(5 + 1.4 * D.rand(x, z, 5)) }); D.stand(x, z, 3);
  }
  if (block.district === "residential" || block.district === "industrial" || smnSpins.length >= 14) continue;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.35, out: 0.9, every: 26, max: 1, over: ["tree", "smnTree"] })) {
    if ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => D.topAt(x + a, z + b) > 9) || !smnApart(smnSpins, x, z, 150)) continue;
    D.addToStreet(f >> 1, "smnSpin", [x, z, rot], { h: 7.4, c: [0xe2452c, 0x1f9aa0, 0xf2a81e][smnSpins.length % 3] });
  }
}
console.log(`${smnFigures.length} roadside figures, ${smnSpins.length} turning atoms`);
D.write();
