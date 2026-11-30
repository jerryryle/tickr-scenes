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
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { mulberry32 } from "./rng.ts";

const ST_WOOD = 0x7a5a3a, ST_WOOD_DK = 0x5e4430, ST_BOARD = 0xa07850, ST_BOARD_DK = 0x86623e, ST_FLOOR = 0x8a7a62, ST_RED = 0xc0392b, ST_WHITE = 0xf2ede0;
const ST_CRATE = 0xb8915a, ST_CRATE_DK = 0x8e6c40, ST_BASKET = 0xa88450, ST_GREEN = 0x3c7a46;
// Each variant's produce: its shades, how big each piece is, and its shape (round fruit, corn
// ears, pumpkins); `extra` is what else it sells (pies, jars of jam, jugs of cider); `tree` is the
// orchard's fruit.
interface StProduce { shades: number[]; r: number; shape: "round" | "ear" | "pumpkin"; extra: "jam" | "pie" | "cider" | null; tree: number[] }
const ST_PRODUCE: StProduce[] = [
  { shades: [0xf2a35a, 0xe8894a, 0xf5b86a, 0xe07a40], r: 0.085, shape: "round", extra: "jam", tree: [0xf2a35a, 0xe8894a] },   // fresh peaches
  { shades: [0xf0d050, 0xe8c040, 0x8ab04a], r: 0.06, shape: "ear", extra: null, tree: [0xc0392b, 0xd04a30] },   // sweet corn (the orchard's apples)
  { shades: [0x8e1a24, 0xa8202c, 0x7a1420], r: 0.05, shape: "round", extra: "pie", tree: [0x8e1a24, 0xa8202c] },   // cherries, and pies
  { shades: [0xe0781e, 0xd06818, 0xe88a2a], r: 0.24, shape: "pumpkin", extra: "cider", tree: [0xc0392b, 0x9ab040] },   // pumpkins, and cider (the orchard's apples)
];

// A piece of produce at (x, y, z), resting on y.
function stPiece(b: Batch, P: StProduce, x: number, y: number, z: number, rnd: () => number) {
  const c = P.shades[Math.floor(rnd() * P.shades.length)];
  if (P.shape === "round") b.ico(x, y + P.r * 0.8, z, P.r, c, 0.9, rnd() * 6);
  else if (P.shape === "ear") { b.boxR(x, y + P.r, z, 0.26, P.r * 1.4, P.r * 1.4, rnd() < 0.3 ? 0x8ab04a : c, 0, rnd() * 3, 0); }
  else { b.ico(x, y + P.r * 0.7, z, P.r, c, 0.75, rnd() * 6); b.cyl(x, y + P.r * 1.45, z, 0.025, 0.1, 0x4a6a2a, 4); }
}
// A heap of produce over a w by d patch at height y (its middle at x, z): a layer, and a few more
// on top toward the middle.
function stHeap(b: Batch, P: StProduce, x: number, y: number, z: number, w: number, d: number, rnd: () => number) {
  const step = Math.max(0.12, P.r * 2.1), nx = Math.max(1, Math.floor(w / step)), nz = Math.max(1, Math.floor(d / step));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) stPiece(b, P, x - w / 2 + (i + 0.5) * w / nx + (rnd() - 0.5) * 0.03, y, z - d / 2 + (j + 0.5) * d / nz + (rnd() - 0.5) * 0.03, rnd);
  if (nx > 1 && nz > 1) for (let k = 0; k < Math.ceil(nx * nz / 4); k++) stPiece(b, P, x + (rnd() - 0.5) * w * 0.5, y + P.r * 1.3, z + (rnd() - 0.5) * d * 0.5, rnd);
}
// A slatted crate at (x, z) on y, w by d and h high, heaped with produce (or empty, `P` null).
function stCrate(b: Batch, x: number, y: number, z: number, w: number, d: number, h: number, P: StProduce | null, rnd: () => number) {
  b.box(x, y + h / 2, z, w, h, d, ST_CRATE);
  for (const s of [-1, 1]) for (const f of [0.3, 0.7]) { b.box(x, y + h * f, z + s * (d / 2 + 0.005), w, 0.03, 0.01, ST_CRATE_DK); b.box(x + s * (w / 2 + 0.005), y + h * f, z, 0.01, 0.03, d, ST_CRATE_DK); }
  if (P) stHeap(b, P, x, y + h - P.r * 0.4, z, w - 0.08, d - 0.08, rnd);
}

function stStand(b: Batch, v: number) {
  const P = ST_PRODUCE[v], rnd = mulberry32(0x57a + v * 977), W = 3.0, D = 1.7, H = 2.8;
  // Floor, posts, the back wall's boards, low side walls.
  b.box(0, 0.1, 0, 6.2, 0.2, 3.6, ST_FLOOR);
  for (const x of [-W + 0.08, 0, W - 0.08]) b.box(x, 1.6, -D + 0.08, 0.15, 3.0, 0.15, ST_WOOD);
  for (const x of [-W + 0.08, W - 0.08]) b.box(x, 1.4, D - 0.08, 0.15, 2.6, 0.15, ST_WOOD);
  b.box(0, 1.45, D - 0.04, 6, 2.5, 0.08, ST_BOARD);
  for (let x = -W + 0.3; x < W; x += 0.4) b.box(x, 1.45, D - 0.09, 0.04, 2.5, 0.02, ST_BOARD_DK);
  for (const s of [-1, 1]) { b.box(s * (W - 0.04), 0.7, 0, 0.08, 1.0, 3.4, ST_BOARD); b.box(s * (W - 0.09), 0.7, 0, 0.02, 0.04, 3.4, ST_BOARD_DK); }
  // The shed roof, higher at the front, and its striped awning out over the counter with a
  // scalloped valance, and bunting along the front beam.
  b.box(0, 3.05, -D + 0.08, 6.2, 0.18, 0.18, ST_WOOD);
  b.boxR(0, 2.95, 0.05, 6.6, 0.1, 3.9, 0x6a4a32, -0.06, 0, 0);
  for (let k = 0; k < 10; k++) {
    const x = -W - 0.1 + (k + 0.5) * 0.62, c = k % 2 ? ST_WHITE : ST_RED;
    b.boxR(x, 2.78, -D - 0.62, 0.62, 0.04, 1.3, c, -0.38, 0, 0);
    b.cone(x, 2.47, -D - 1.24, 0.13, 0.13, c, 3, Math.PI, Math.PI / 2);
  }
  for (let k = 0; k < 14; k++) b.cone(-W + 0.2 + k * 0.43, 2.82, -D - 0.02, 0.11, 0.2, [ST_RED, 0x2e6fb2, 0xf2c200, 0x3c9a46][k % 4], 3, Math.PI, Math.PI / 2);
  // The counter: on legs, a painted skirt, three tilted bins heaped with produce.
  b.box(0, 0.95, -D + 0.35, 5.6, 0.08, 0.7, ST_WOOD);
  b.box(0, 0.55, -D + 0.02, 5.6, 0.7, 0.04, ST_WHITE);
  b.box(0, 0.55, -D + 0.0, 5.6, 0.12, 0.02, ST_GREEN);
  for (const x of [-1.85, 0, 1.85]) {
    b.boxR(x, 1.12, -D + 0.38, 1.7, 0.06, 0.66, ST_CRATE, 0.22, 0, 0);
    for (const s of [-1, 1]) b.boxR(x + s * 0.84, 1.18, -D + 0.38, 0.04, 0.16, 0.66, ST_CRATE_DK, 0.22, 0, 0);
    b.boxR(x, 1.08, -D + 0.06, 1.7, 0.14, 0.04, ST_CRATE_DK, 0.22, 0, 0);
    // (The heap follows the tilt: lower toward the front.)
    for (let i = 0; i < 4; i++) stHeap(b, P, x, 1.08 + i * 0.03, -D + 0.14 + i * 0.15, 1.56, 0.14, rnd);
  }
  // Shelves on the back wall: the variant's extra (jars, pies, jugs), or baskets of produce.
  for (const y of [1.3, 1.9]) {
    b.box(0, y, D - 0.25, 5.6, 0.05, 0.36, ST_WOOD);
    for (let x = -2.6; x <= 2.6; x += P.extra === "pie" ? 0.45 : 0.3) {
      if (P.extra === "jam") { b.cyl(x, y + 0.09, D - 0.25, 0.05, 0.13, 0xc0602a, 6); b.cyl(x, y + 0.165, D - 0.25, 0.052, 0.02, ST_WHITE, 6); }
      else if (P.extra === "pie") { b.cyl(x, y + 0.04, D - 0.25, 0.16, 0.05, 0xd8a050, 8); b.cyl(x, y + 0.07, D - 0.25, 0.12, 0.01, 0x8e1a24, 8); }
      else if (P.extra === "cider") { b.cyl(x, y + 0.13, D - 0.25, 0.07, 0.22, 0x8a5a2a, 6); b.cyl(x, y + 0.27, D - 0.25, 0.025, 0.06, 0xe8e0d0, 4); }
      else if (Math.round(x / 0.3) % 3 === 0) { b.cyl(x, y + 0.08, D - 0.25, 0.14, 0.14, ST_BASKET, 8); stHeap(b, P, x, y + 0.15, D - 0.25, 0.2, 0.2, rnd); }
    }
  }
  // A hanging scale from the front beam, and a cash box on the counter.
  b.cyl(1.0, 2.6, -D + 0.25, 0.008, 0.5, 0x3a3a3a, 3); b.cyl(1.0, 2.3, -D + 0.25, 0.09, 0.12, 0xd8d8d0, 8); b.cyl(1.0, 2.05, -D + 0.25, 0.2, 0.03, 0xb8b8b0, 8);
  b.box(-0.9, 1.05, -D + 0.6, 0.35, 0.14, 0.25, 0x2e5a8a);
  // Crates and baskets on the ground before the counter, and pumpkins or more crates out to its sides.
  for (let k = 0; k < 5; k++) stCrate(b, -2.4 + k * 1.2, 0.2, -D - 0.55, 0.9, 0.6, 0.42, P, rnd);
  for (const s of [-1, 1]) {
    if (P.shape === "pumpkin") for (let k = 0; k < 7; k++) stPiece(b, P, s * (W + 0.6 + rnd() * 0.9), 0, -D + 0.2 + (rnd() - 0.5) * 2.4, rnd);
    else { stCrate(b, s * (W + 0.55), 0, -D + 0.6, 0.8, 0.6, 0.45, P, rnd); stCrate(b, s * (W + 0.55), 0.45, -D + 0.6, 0.8, 0.6, 0.45, null, rnd); stCrate(b, s * (W + 0.55), 0, -D - 0.2, 0.8, 0.6, 0.45, P, rnd); }
  }
  // The chalkboard easel at the counter's end, its prices chalked on it.
  for (const s of [-1, 1]) b.boxR(-W - 1.2, 0.48, -D - 1.0 + s * 0.12, 0.6, 0.95, 0.04, s > 0 ? ST_WOOD : 0x26302a, -s * 0.16, 0, 0);
  for (let k = 0; k < 4; k++) b.boxR(-W - 1.2 + (k % 2) * 0.05, 0.75 - k * 0.15, -D - 1.15, 0.36 - (k % 2) * 0.1, 0.03, 0.01, ST_WHITE, 0.16, 0, 0);
  // The farm wagon beside it, loaded with crates.
  const wx = W + 3.2;
  b.box(wx, 0.85, 0, 2.6, 0.14, 1.5, ST_WOOD);
  for (const s of [-1, 1]) { b.box(wx, 1.08, s * 0.74, 2.6, 0.32, 0.05, ST_WOOD_DK); b.box(wx + s * 1.28, 1.08, 0, 0.05, 0.32, 1.5, ST_WOOD_DK); }
  for (const x of [-0.9, 0.9]) for (const s of [-1, 1]) { b.cyl(wx + x, 0.45, s * 0.82, 0.45, 0.08, ST_WOOD_DK, 10, Math.PI / 2); b.cyl(wx + x, 0.45, s * 0.86, 0.1, 0.06, 0x3a3a3a, 6, Math.PI / 2); }
  b.boxR(wx - 1.9, 0.6, 0, 1.4, 0.05, 0.05, ST_WOOD_DK, 0, 0, 0.35);
  for (const x of [-0.75, 0.0, 0.75]) for (const z of [-0.38, 0.38]) stCrate(b, wx + x, 0.92, z, 0.66, 0.66, 0.4, P, rnd);
}

const stModels = new Map<number, BatchModel>();
// The stand selling variant v's produce at (x, z) on the ground under b's dy, turned `yaw` (its
// front, local -z, toward the road).
export function fruitStand(b: Batch, x: number, z: number, yaw: number, v: number) {
  let m = stModels.get(v);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; stStand(t, v); BATCH.dry = dry;
    m = t.take(); stModels.set(v, m);
  }
  b.stamp(m, x, 0, z, yaw, 0xffffff, false);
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
