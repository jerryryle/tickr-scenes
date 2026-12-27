// A farm's fruit stand beside the country drive (countryworld.ts, piece "fruit") and the orchard
// behind it. The stand is a timber shed open to the road: barn-board walls, a shed roof with a
// striped awning and bunting along its front, a counter of tilted bins heaped with the season's
// produce, crates and baskets on the ground before it, shelves behind, a hanging scale, a
// chalkboard easel, and a farm wagon of crates beside it. What it sells, its variant, is one of
// FS_PRODUCE: peaches, sweet corn, cherries and pies, or pumpkins and cider. It is built once per
// variant in its own frame (+x along the road, front toward -z, its middle on the ground at the
// origin) and stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked car.
//
// The orchard trees are drawn straight into the batch, each with a little of its fruit showing
// on its crown.
//
// How it is built is a design, in src_world/designs/shared/fruitstand.ts.
import { Batch } from "./geom.ts";
import { mulberry32 } from "./rng.ts";
import { roadsideModel } from "./roadside.ts";

export const ST_GREEN = 0x3c7a46;
// Each variant's produce: its shades, how big each piece is, and its shape (round fruit, corn
// ears, pumpkins); `extra` is what else it sells (pies, jars of jam, jugs of cider); `tree` is the
// orchard's fruit.
export interface StProduce { shades: number[]; r: number; shape: "round" | "ear" | "pumpkin"; extra: "jam" | "pie" | "cider" | null; tree: number[] }
export const ST_PRODUCE: StProduce[] = [
  { shades: [0xf2a35a, 0xe8894a, 0xf5b86a, 0xe07a40], r: 0.085, shape: "round", extra: "jam", tree: [0xf2a35a, 0xe8894a] },   // fresh peaches
  { shades: [0xf0d050, 0xe8c040, 0x8ab04a], r: 0.06, shape: "ear", extra: null, tree: [0xc0392b, 0xd04a30] },   // sweet corn (the orchard's apples)
  { shades: [0x8e1a24, 0xa8202c, 0x7a1420], r: 0.05, shape: "round", extra: "pie", tree: [0x8e1a24, 0xa8202c] },   // cherries, and pies
  { shades: [0xe0781e, 0xd06818, 0xe88a2a], r: 0.24, shape: "pumpkin", extra: "cider", tree: [0xc0392b, 0x9ab040] },   // pumpkins, and cider (the orchard's apples)
];
// The stand selling variant v's produce at (x, z) on the ground under b's dy, turned `yaw` (its
// front, local -z, toward the road).
export function fruitStand(b: Batch, x: number, z: number, yaw: number, v: number) {
  b.stamp(roadsideModel("fruitStand", v), x, 0, z, yaw, 0xffffff, false);
}
// An orchard tree at (x, z) (y 0 at b's dy): a trunk, a crown, and a little of variant v's
// fruit on the crown's outside, placed by `seed`.
export function orchardTree(b: Batch, x: number, z: number, v: number, seed: number, trunk: number) {
  const rnd = mulberry32(seed), k = 0.85 + rnd() * 0.3, cr = 1.4 * k, cy = 2 * k, fruit = ST_PRODUCE[v].tree;
  b.cyl(x, 0.6 * k, z, 0.15, 1.2 * k, trunk, 5); b.ico(x, cy, z, cr, ST_GREEN, 1, rnd() * 6);
  for (let n = 0; n < 7; n++) {
    const a = rnd() * Math.PI * 2, e = -0.35 + rnd() * 0.9;   // (round it, mostly on its sides and lower half)
    b.ico(x + Math.cos(a) * Math.cos(e) * cr * 0.92, cy + Math.sin(e) * cr * 0.85, z + Math.sin(a) * Math.cos(e) * cr * 0.92, 0.12, fruit[n % fruit.length], 1, a);
  }
}
