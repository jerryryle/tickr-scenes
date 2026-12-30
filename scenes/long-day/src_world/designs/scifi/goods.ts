// Overpost's goods (cargo.ts SCIFI_CARGO), as goods.ts draws the rest: each with its bottom centre at (x, y, z), +x its
// length. A good carried across the body (longer than 0.6 m and at least 0.3 m wide) has +z ahead of the driver.
//
// Most have a part that moves in the hands (CargoBuild.loose), whose `motion` names one of loads.ts LOOSE_MOTIONS. The
// part is drawn by one function, about its pivot in the hands and in its place in the truck's bed.
import type { CargoBuild } from "../../../src/cargomodels.ts";
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import type { Batch } from "../../../src/geom.ts";

// The town's palette, and the colours of what is no hull: food, ground, cloud, ice and skin.
const PGL = PO_LOOK.c;
const PGC = {
  hull: PGL.hull, lilac: PGL.lilac, blue: PGL.apricot, plum: PGL.plum, shell: PGL.kraft, white: PGL.white, steel: PGL.steel, iron: PGL.iron, ink: PGL.hullDark, dark: PGL.dark,
  orange: PGL.accentA, lime: PGL.accentB, pink: PGL.neonA, cyan: PGL.neonB, green: PGL.neonC, warn: PGL.warn, leaf: PGL.leaf, leafDark: PGL.green,
  soil: 0x5e3d28, cloud: 0xc3cedb, cloudDark: 0x8f9db3, drop: 0x3f8fd0, ice: 0xbfe6f5, iceDeep: 0x7dbfe0, cheese: 0xf3d876, crater: 0xcfa744, noodle: 0xf4d27a, steam: 0xf7f3ea, skin: 0xe0a67c,
};
const PG_HULLS = [PGC.hull, PGC.lilac, PGC.lime];   // what a good's own shell is painted, by its variant
const PG_GLOW = [PGC.cyan, PGC.pink, PGC.green];    // and its line of light
const PG_BALL = [[0, 0], [0.5, 0.067], [0.866, 0.25], [1, 0.5], [0.866, 0.75], [0.5, 0.933], [0, 1]] as const;
const PG_DOME = [[1, 0], [0.98, 0.35], [0.8, 0.68], [0.45, 0.92], [0, 1]] as const;
const PG_BOWL = [[0.45, 0], [0.8, 0.3], [0.96, 0.7], [1, 1]] as const;
const PG_GRIP = [[0.9, 0], [1, 0.03], [0.5, 0.12], [0.36, 0.2], [0.36, 0.7], [0.66, 0.74], [0.66, 0.94], [0.5, 1], [0, 1]] as const;
const PG_BARREL = [[0.6, 0], [1, 0.04], [1, 0.3], [0.72, 0.36], [0.62, 0.82], [0.95, 0.86], [1, 1]] as const;
const pgPick = <T,>(a: readonly T[], i: number) => a[((i % a.length) + a.length) % a.length];

// A cord from one point to another.
function pgCord(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, color: number) {
  b.skin([[x0, y0, z0], [x1, y1, z1]], () => r, () => color, 4);
}
// A pressed container, w by h by d, its foot at y: its corners are stepped back, a dark band goes round its middle, and each side has a lit line on the band.
function pgShell(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow: number) {
  const m = y + h / 2;
  b.box(x, m, z, w, h * 0.78, d, color); b.box(x, m, z, w * 0.86, h, d * 0.86, color); b.box(x, m, z, w * 1.02, h * 0.2, d * 1.02, PGC.ink);
  for (const s of [-1, 1]) { b.box(x, m, z + s * d * 0.515, w * 0.5, h * 0.09, 0.01, glow); b.box(x + s * w * 0.515, m, z, 0.01, h * 0.09, d * 0.5, glow); }
}
// An open cage, w by h by d: a tray, a post at each corner, and `n` rails a side, the top one lit.
function pgCage(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, n: number, glow: number) {
  b.box(x, y + 0.04, z, w - 0.02, 0.08, d - 0.02, PGC.ink);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * (w / 2 - 0.035), y + h / 2, z + sz * (d / 2 - 0.035), 0.07, h, 0.07, PGC.steel);
  for (let k = 0; k < n; k++) {
    const hy = y + h * (k + 1) / n - 0.035, c = k === n - 1 ? glow : PGC.steel;
    for (const s of [-1, 1]) { b.box(x, hy, z + s * (d / 2 - 0.01), w, 0.05, 0.03, c); b.box(x + s * (w / 2 - 0.01), hy, z, 0.03, 0.05, d, c); }
  }
}
// A wheel on edge, its axle along z: from r0 to r1 out from its middle and w thick, in `seg` sides, without those from `gap` on.
function pgWheel(b: Batch, x: number, y: number, z: number, r0: number, r1: number, w: number, seg: number, gap: number, face: number, rim: number) {
  const at = (k: number, r: number) => [x + Math.cos(k * Math.PI * 2 / seg) * r, y + Math.sin(k * Math.PI * 2 / seg) * r];
  const quad = (p: number[], q: number[], za: number, zb: number, c: number, out: [number, number, number]) => {
    b.tri(p[0], p[1], za, q[0], q[1], za, q[0], q[1], zb, c, out); b.tri(p[0], p[1], za, q[0], q[1], zb, p[0], p[1], zb, c, out);
  };
  for (let k = 0; k < gap; k++) {
    const a = at(k, r1), c = at(k + 1, r1), e = at(k, r0), f = at(k + 1, r0), m = (k + 0.5) * Math.PI * 2 / seg;
    quad(a, c, z - w / 2, z + w / 2, rim, [Math.cos(m), Math.sin(m), 0]);
    if (r0 > 0) quad(e, f, z - w / 2, z + w / 2, rim, [-Math.cos(m), -Math.sin(m), 0]);
    for (const s of [-1, 1]) {
      const zs = z + s * w / 2;
      b.tri(a[0], a[1], zs, c[0], c[1], zs, f[0], f[1], zs, face, [0, 0, s]);
      if (r0 > 0) b.tri(a[0], a[1], zs, f[0], f[1], zs, e[0], e[1], zs, face, [0, 0, s]);
    }
  }
  if (gap < seg) for (const [k, s] of [[0, -1], [gap, 1]]) {
    const m = k * Math.PI * 2 / seg;
    quad(at(k, r0), at(k, r1), z - w / 2, z + w / 2, face, [-Math.sin(m) * s, Math.cos(m) * s, 0]);
  }
}
// A capital letter h tall in the plane of x and y, its foot at (x, y, z). `n` picks it from A, E, H, L and T.
function pgLetter(b: Batch, x: number, y: number, z: number, h: number, n: number, color: number) {
  const w = h * 0.62, t = h * 0.2, d = h * 0.2, m = y + h / 2;
  if (n === 0) {
    for (const s of [-1, 1]) b.boxR(x + s * w * 0.27, m, z, t, h, d, color, 0, 0, s * 0.27);
    b.box(x, y + h * 0.34, z, w * 0.5, t * 0.8, d * 0.9, color);
  } else if (n === 4) { b.box(x, m, z, t, h, d, color); b.box(x, y + h - t / 2, z, w, t, d + 0.01, color); }
  else {
    b.box(x - w / 2 + t / 2, m, z, t, h, d, color);
    if (n === 2) { b.box(x + w / 2 - t / 2, m, z, t, h, d, color); b.box(x, m, z, w - t, t, d * 0.9, color); }
    else for (const q of n === 1 ? [0, 0.5, 1] : [0]) b.box(x + t / 2, y + t / 2 + (h - t) * q, z, w - t, t, d * 0.9, color);
  }
}
// An address label on a load's side, `s` which way it faces along z: a dark plate with two lit lines of address and a block of barcode.
function pgLabel(b: Batch, x: number, y: number, z: number, w: number, s: number) {
  b.box(x, y, z - s * 0.001, w, w * 0.62, 0.008, PGC.ink);
  for (const [q, l] of [[0.05, 0.06], [0.19, 0.03], [0.3, 0.05], [0.4, 0.03]]) b.box(x + w * q, y, z + s * 0.01, w * l, w * 0.4, 0.006, PGC.white);
  for (const q of [0.1, -0.1]) b.box(x - w * 0.23, y + w * q, z + s * 0.01, w * 0.36, w * 0.08, 0.006, PGC.cyan);
}

// ---- the parts that move ----
function pgDrop(b: Batch, x: number, y: number, z: number) { b.ico(x, y, z, 0.04, PGC.drop, 1.5); }
const pgDropAt = (k: number): [number, number, number] => [-0.26 + k * 0.17, 0.1, pgPick([0.12, -0.16, 0.2, -0.05], k)];
function pgSheaf(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  b.box(x, y + 0.085, z, 0.406, 0.165, 0.546, pgPick([PGC.white, PGC.lilac, PGC.lime], i + k));
  b.box(x, y + 0.085, z, 0.428, 0.03, 0.568, PGC.ink);
  // (A magnet, to hold them down.)
  if (k === 5) { b.box(x, y + 0.27, z, 0.12, 0.08, 0.32, PGC.orange); for (const s of [-1, 1]) b.box(x, y + 0.21, z + s * 0.12, 0.12, 0.1, 0.08, PGC.steel); }
}
const pgSheafAt = (k: number): [number, number, number] => [pgPick([0, 0.02, -0.02, 0.015, -0.015, 0.02], k), k * 0.17, pgPick([0, -0.03, 0.04, -0.02, 0.05, 0], k)];
function pgSteam(b: Batch, x: number, y: number, z: number, k: number) { b.ico(x, y, z, 0.11 + 0.02 * k, PGC.steam); b.ico(x + 0.08, y + 0.05, z, 0.08, PGC.steam); }
// The dinner itself, which will not lie down: noodles, an egg and a pair of chopsticks.
function pgNoodles(b: Batch, x: number, y: number, z: number) {
  b.lathe("pgDome", PG_DOME, x, y, z, 0.36, 0.17, PGC.noodle, 14);
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7, c = Math.cos(a), q = Math.sin(a); b.skin([[x + c * 0.08, y + 0.18, z + q * 0.08], [x + c * 0.28, y + 0.17, z + q * 0.28], [x + c * 0.38, y + 0.05, z + q * 0.38]], () => 0.035, () => (k % 2 ? PGC.crater : PGC.cheese), 5); }
  b.ico(x - 0.14, y + 0.17, z + 0.12, 0.1, PGC.steam); b.ico(x - 0.14, y + 0.23, z + 0.14, 0.065, PGC.orange);
  for (const s of [-1, 1]) b.boxR(x + 0.14, y + 0.36, z + s * 0.05, 0.04, 0.62, 0.04, PGC.ink, s * 0.08, 0, -0.45);
}
const pgDinnerAt = (k: number): [number, number, number] => (k === 0 ? [0, 0.38, 0] : [k === 1 ? -0.22 : 0.02, 0.66, k === 1 ? 0 : 0.2]);
// A robot's left foot, as tall as the driver's chest, and its toe, about the ball of the foot.
function pgFoot(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick(PG_HULLS, i);
  b.box(x + 0.15, y + 0.06, z, 0.5, 0.12, 0.44, PGC.dark);
  b.box(x + 0.09, y + 0.325, z, 0.38, 0.41, 0.38, c); b.box(x + 0.38, y + 0.25, z, 0.3, 0.28, 0.4, c);
  for (const s of [-1, 1]) b.cyl(x + 0.09, y + 0.32, z + s * 0.2, 0.08, 0.04, PGC.cyan, 10, Math.PI / 2);
  b.cyl(x + 0.09, y + 0.56, z, 0.2, 0.08, PGC.white, 12); b.cyl(x + 0.09, y + 0.76, z, 0.12, 0.36, PGC.steel, 10);
  for (const q of [0.68, 0.8]) b.cyl(x + 0.09, y + q, z, 0.145, 0.05, PGC.iron, 10);
  b.ico(x + 0.09, y + 0.98, z, 0.16, PGC.iron);
}
function pgToe(b: Batch, x: number, y: number, z: number) { b.box(x + 0.21, y + 0.06, z, 0.42, 0.12, 0.44, PGC.dark); b.box(x + 0.22, y + 0.22, z, 0.38, 0.22, 0.42, PGC.white); }
// One flower, larger than its square of ground deserves.
function pgFlower(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick([PGC.pink, PGC.white, PGC.lilac], i);
  b.cyl(x, y + 0.14, z, 0.03, 0.3, PGC.leafDark, 6);
  for (const s of [-1, 1]) b.boxR(x + s * 0.13, y + 0.1, z, 0.26, 0.04, 0.12, PGC.leafDark, 0, 0, s * 0.5);
  for (let k = 0; k < 7; k++) b.ico(x + Math.cos(k * Math.PI * 2 / 7) * 0.15, y + 0.38 + Math.sin(k * Math.PI * 2 / 7) * 0.15, z, 0.1, c);
  b.ico(x, y + 0.38, z, 0.125, PGC.lime);
}
// A commuter's head in a round helmet with a lit visor, looking out of a coil of tube.
function pgPeeper(b: Batch, x: number, y: number, z: number) {
  b.box(x, y - 0.02, z, 0.17, 0.1, 0.15, PGC.ink);
  b.box(x, y + 0.11, z, 0.17, 0.17, 0.17, PGC.skin);
  b.box(x + 0.05, y + 0.14, z, 0.14, 0.08, 0.2, PGC.cyan);
  b.lathe("pgDome", PG_DOME, x, y + 0.17, z, 0.14, 0.14, PGC.white, 12); b.cyl(x, y + 0.03, z, 0.13, 0.04, PGC.steel, 12);
}
function pgClothPiece(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  b.box(x, y + 0.085, z, 0.4, 0.175, 0.016, pgPick(PG_HULLS, i));
  for (const s of [-1, 1]) b.box(x + s * 0.13, y + 0.085, z, 0.05, 0.176, 0.036, pgPick(PG_GLOW, i + 1));
  if (k === 5) b.box(x, y + 0.19, z, 0.4, 0.04, 0.03, pgPick(PG_GLOW, i + 1));
}
const pgClothAt = (k: number): [number, number, number] => [0.2, 0.2 + k * 0.165, 0.13];
function pgRing(b: Batch, x: number, y: number, z: number) {
  for (const [r0, r1, c, h] of [[0.28, 0.34, PGC.white, 0.02], [0.33, 0.42, PGC.cyan, 0.04]] as const) for (let k = 0; k < 14; k++) {
    const a = k * Math.PI / 7, m = (r0 + r1) / 2;
    b.box(x + Math.cos(a) * m, y, z + Math.sin(a) * m, r1 - r0, h, m * 0.47, c, -a);
  }
}
// The lifter that carries an anvil: a flat ring that floats, lit underneath.
function pgLifter(b: Batch, x: number, y: number, z: number, i: number) {
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, u = x + Math.cos(a) * 0.27, w = z + Math.sin(a) * 0.27;
    b.box(u, y, w, 0.13, 0.1, 0.165, pgPick(PG_HULLS, i), -a); b.box(u, y - 0.06, w, 0.09, 0.04, 0.15, pgPick(PG_GLOW, i), -a);
  }
  for (const s of [-1, 1]) b.box(x + s * 0.27, y + 0.07, z, 0.12, 0.06, 0.12, PGC.steel);
}
const pgLifterAt = (): [number, number, number] => [0, 0.86, 0];
function pgKnocker(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  if (k === 0) {   // (the hatch itself, about its hinge: its corners are cut off, and it has a porthole with a face behind it and a slot)
    const c = pgPick(PG_HULLS, i), f = y + 1.22, m = z + 0.37;
    b.box(x, y + 0.8, m, 0.06, 1.34, 0.72, c); b.box(x, y + 0.8, m, 0.06, 1.58, 0.48, c); for (const u of [-1, 1]) for (const v of [0.13, 1.47]) b.boxR(x, y + v, m + u * 0.24, 0.058, 0.17, 0.17, c, Math.PI / 4, 0, 0);
    b.cyl(x + 0.035, f, m, 0.24, 0.05, PGC.steel, 14, 0, Math.PI / 2); b.cyl(x + 0.055, f, m, 0.18, 0.03, PGC.dark, 14, 0, Math.PI / 2);
    b.box(x + 0.072, f - 0.03, m, 0.02, 0.24, 0.2, PGC.skin); for (const s of [-1, 1]) b.box(x + 0.084, f + 0.02, m + s * 0.05, 0.01, 0.06, 0.04, PGC.dark); b.box(x + 0.084, f - 0.09, m, 0.01, 0.05, 0.08, PGC.dark);
    b.box(x + 0.036, y + 0.78, m, 0.016, 0.13, 0.36, PGC.dark); b.box(x + 0.036, y + 0.4, m, 0.016, 0.06, 0.4, pgPick(PG_GLOW, i));
    b.box(x + 0.06, y + 0.72, z + 0.66, 0.06, 0.2, 0.05, PGC.steel);
    return;
  }
  // (An arm in a pressure suit's sleeve out through the slot, waving.)
  b.box(x + 0.09, y + 0.02, z, 0.2, 0.1, 0.12, PGC.white); b.box(x + 0.2, y + 0.1, z, 0.1, 0.24, 0.12, PGC.white); b.box(x + 0.2, y + 0.2, z, 0.12, 0.05, 0.14, PGC.orange);
  b.box(x + 0.2, y + 0.3, z, 0.07, 0.17, 0.17, PGC.white);
  for (const s of [-1, 0, 1]) b.box(x + 0.2, y + 0.43, z + s * 0.062, 0.06, 0.12, 0.045, PGC.white);
}
const pgKnockerAt = (k: number): [number, number, number] => (k === 0 ? [0.12, 0.08, -0.37] : [0.17, 0.86, 0]);
// A sofa with a cat asleep on it.
function pgSofa(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick([PGC.lilac, PGC.hull, PGC.blue], i), cu = PGC.white;
  b.box(x, y + 0.19, z, 1.16, 0.2, 0.62, c);
  b.box(x, y + 0.42, z - 0.24, 1.16, 0.5, 0.16, c);
  for (const s of [-1, 1]) { b.box(x + s * 0.52, y + 0.33, z + 0.02, 0.16, 0.34, 0.62, c); b.box(x + s * 0.22, y + 0.32, z + 0.06, 0.43, 0.1, 0.46, cu); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(x + s * 0.5, y + 0.05, z + q * 0.24, 0.07, 0.08, PGC.cyan, 8);
  b.ico(x + 0.2, y + 0.75, z - 0.24, 0.14, PGC.orange, 0.8); b.ico(x + 0.02, y + 0.78, z - 0.24, 0.1, PGC.orange);
  for (const s of [-1, 1]) b.cone(x + 0.01, y + 0.89, z - 0.24 + s * 0.05, 0.035, 0.08, PGC.orange, 4);
  b.box(x + 0.34, y + 0.58, z - 0.33, 0.045, 0.3, 0.045, PGC.orange);
}
// A sleeper's blanket, and the Zs that rise from them.
function pgSnore(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  if (k === 0) {
    b.box(x + 0.03, y + 0.07, z, 0.56, 0.15, 0.49, pgPick([PGC.blue, PGC.plum], i)); b.box(x + 0.06, y + 0.14, z, 0.34, 0.12, 0.4, pgPick([PGC.blue, PGC.plum], i));
    for (const q of [-0.12, 0.14]) b.box(x + q, y + 0.08, z, 0.06, 0.16, 0.51, PGC.lilac);
    return;
  }
  const h = 0.14 + 0.05 * k;
  for (const s of [0, 1]) b.box(x, y + s * h, z, h, 0.045, 0.05, PGC.ink);
  b.boxR(x, y + h / 2, z, h * 1.15, 0.045, 0.048, PGC.ink, 0, 0, Math.PI / 4);
}
const pgSnoreAt = (k: number): [number, number, number] => (k === 0 ? [0.03, 0.22, 0] : [k === 1 ? -0.3 : -0.12, 0.88, 0]);
function pgCometTail(b: Batch, x: number, y: number, z: number, k: number) {
  const [dx, dz, h, c] = pgPick([[0, 0, 0.6, PGC.ice], [-0.13, 0.05, 0.42, PGC.iceDeep], [0.13, 0.04, 0.46, PGC.steam], [0.02, 0.13, 0.36, PGC.iceDeep]], k);
  b.cone(x + dx, y + h / 2, z + dz, 0.095, h, c, 6);
}

export const SCIFI_GOODS: Record<string, CargoBuild> = {
  // A capital letter, for a town whose words are owned, stands lit in its frame.
  letterCrates: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.05, z, 0.78, 0.1, 0.42, PGC.ink);
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(x + s * 0.37, y + 0.33, z + q * 0.17, 0.05, 0.56, 0.05, PGC.steel);
    for (const q of [-1, 1]) b.box(x, y + 0.6, z + q * 0.17, 0.79, 0.05, 0.05, PGC.steel);
    pgLetter(b, x, y + 0.1, z, 1.2, pgPick([0, 1, 2, 4], i), pgPick([PGC.pink, PGC.cyan, PGC.green, PGC.lime], i));
  } },
  // A container holds a container that is slightly too large for it.
  boxInBox: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.14, z, 0.426, 0.274, 0.426, PGC.steel); b.box(x, y + 0.08, z, 0.446, 0.06, 0.446, PGC.ink);
    for (const s of [-1, 1]) { b.boxR(x + s * 0.27, y + 0.24, z, 0.2, 0.03, 0.4, PGC.steel, 0, 0, -s * 0.5); b.boxR(x, y + 0.24, z + s * 0.27, 0.4, 0.03, 0.2, PGC.steel, s * 0.5, 0, 0); }
    pgShell(b, x, y + 0.28, z, 0.57, 0.38, 0.57, pgPick([PGC.lilac, PGC.shell, PGC.hull], i), pgPick(PG_GLOW, i));
  } },
  // A tower of forms in three colours leans as it goes, under a magnet.
  triplicate: {
    build: (b, x, y, z, i, still) => { if (still) b.box(x, y + 0.01, z, 0.4, 0.02, 0.5, PGC.iron); else for (let k = 0; k < 6; k++) { const [dx, dy, dz] = pgSheafAt(k); pgSheaf(b, x + dx, y + dy, z + dz, k, i); } },
    loose: { n: 6, at: pgSheafAt, motion: "sway", build: (b, k, i) => pgSheaf(b, 0, 0, 0, k, i) },
  },
  // Hot Wet Dinner is a bowl of noodles as wide as the driver, and it will not lie down.
  hotDinner: {
    build: (b, x, y, z, _i, still) => {
      b.cyl(x, y + 0.03, z, 0.2, 0.06, PGC.iron, 12); b.lathe("pgBowl", PG_BOWL, x, y + 0.04, z, 0.42, 0.36, PGC.plum, 16);
      b.cyl(x, y + 0.36, z, 0.425, 0.07, PGC.pink, 16);
      if (!still) { pgNoodles(b, x, y + 0.38, z); for (let k = 1; k < 3; k++) { const [dx, dy, dz] = pgDinnerAt(k); pgSteam(b, x + dx, y + dy, z + dz, k); } }
    },
    loose: { n: 3, at: pgDinnerAt, motion: "simmer", build: (b, k) => (k === 0 ? pgNoodles(b, 0, 0, 0) : pgSteam(b, 0, 0, 0, k)) },
  },
  // A raincloud bulges out of its cage and rains on the way.
  rainCrate: {
    build: (b, x, y, z, _i, still) => {
      pgCage(b, x, y, z, 0.72, 0.42, 0.54, 2, PGC.cyan);
      b.box(x, y + 0.26, z, 0.6, 0.34, 0.44, PGC.cloudDark);
      b.ico(x - 0.2, y + 0.5, z + 0.04, 0.2, PGC.cloud); b.ico(x + 0.2, y + 0.48, z - 0.03, 0.19, PGC.cloud); b.ico(x + 0.02, y + 0.59, z, 0.23, PGC.steam);
      b.ico(x + 0.36, y + 0.4, z + 0.06, 0.12, PGC.cloud); b.ico(x - 0.36, y + 0.38, z - 0.04, 0.12, PGC.cloud);
      if (!still) for (let k = 0; k < 4; k++) { const [dx, dy, dz] = pgDropAt(k); pgDrop(b, x + dx, y + dy, z + dz); }
    },
    loose: { n: 4, at: pgDropAt, motion: "drip", build: (b) => pgDrop(b, 0, 0, 0) },
  },
  // A left foot for a robot, big and restless. They only ever send left ones.
  leftFeet: {
    build: (b, x, y, z, i, still) => { b.box(x, y + 0.025, z, 0.98, 0.05, 0.5, PGC.steel); pgFoot(b, x - 0.36, y + 0.05, z, i); if (!still) pgToe(b, x + 0.04, y + 0.05, z); },
    loose: { n: 1, at: () => [0.04, 0.05, 0], motion: "tap", build: (b) => pgToe(b, 0, 0, 0) },
  },
  // A gasket as tall as the driver's chest, with a lit seal round its hole.
  gaskets: { build: (b, x, y, z, i) => {
    const y1 = y + 0.5, glow = pgPick(PG_GLOW, i);
    pgWheel(b, x, y1, z, 0.33, 0.5, 0.14, 20, 20, pgPick(PG_HULLS, i), PGC.ink); pgWheel(b, x, y1, z, 0.28, 0.34, 0.12, 20, 20, glow, glow);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; b.cyl(x + Math.cos(a) * 0.42, y1 + Math.sin(a) * 0.42, z, 0.042, 0.155, PGC.dark, 8, Math.PI / 2); }
  } },
  // A coil of spare tube still has a commuter in it, who looks out of the top.
  spareTube: {
    build: (b, x, y, z, _i, still) => {
      const pts: number[][] = [], N = 40;
      for (let k = 0; k <= N; k++) { const a = k * Math.PI / 8, y1 = Math.min(1, k / 36); pts.push([x + Math.cos(a) * 0.33, y + 0.14 + y1 * 0.54, z + Math.sin(a) * 0.33]); }
      const e = pts[N]; pts.push([e[0], e[1] + 0.14, e[2]]);
      b.skin(pts, (k) => (k % 7 < 2 ? 0.14 : 0.115), (k) => (k % 7 === 0 ? PGC.cyan : k % 7 === 1 ? PGC.ink : k % 2 ? PGC.steel : PGC.ice), 8);
      b.cyl(e[0], e[1] + 0.13, e[2], 0.155, 0.06, PGC.cyan, 10);
      if (!still) pgPeeper(b, x, y + 0.84, z);
    },
    loose: { n: 1, at: () => [0, 0.84, 0], motion: "peek", build: (b) => pgPeeper(b, 0, 0, 0) },
  },
  // A tree under glass, on a round base with a lit rim. (Only the frame of the glass is drawn, so that the tree is seen.)
  jarTrees: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.1, z, 0.36, 0.2, PGC.ink, 14); b.cyl(x, y + 0.23, z, 0.37, 0.06, pgPick(PG_GLOW, i + 2), 14); b.cyl(x, y + 0.29, z, 0.32, 0.06, PGC.soil, 12);
    b.cyl(x, y + 0.5, z, 0.05, 0.44, PGC.iron, 6); b.ico(x, y + 0.92, z, 0.26, PGC.leaf, 1.15); b.ico(x - 0.12, y + 0.76, z + 0.08, 0.15, PGC.leafDark); b.ico(x + 0.13, y + 0.8, z - 0.07, 0.15, PGC.leafDark);
    for (let k = 0; k < 4; k++) { const c = Math.cos((k + 0.5) * Math.PI / 2), q = Math.sin((k + 0.5) * Math.PI / 2); b.skin([[0.34, 0.26], [0.35, 0.95], [0.29, 1.24], [0.17, 1.42], [0.02, 1.5]].map(([r, h]) => [x + c * r, y + h, z + q * r]), () => 0.02, () => PGC.white, 4); }
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; b.box(x + Math.cos(a) * 0.35, y + 0.95, z + Math.sin(a) * 0.35, 0.03, 0.035, 0.19, PGC.white, -a); }
    b.cyl(x, y + 1.51, z, 0.07, 0.06, PGC.steel, 8);
  } },
  // Cloth from Gravity by the Yard falls upwards off its bolt.
  risingCloth: {
    build: (b, x, y, z, i, still) => {
      b.cyl(x, y + 0.17, z, 0.1385, 0.774, pgPick(PG_HULLS, i), 12, 0, Math.PI / 2);
      for (const s of [-1, 1]) { b.cyl(x + s * 0.43, y + 0.17, z, 0.05, 0.07, PGC.steel, 8, 0, Math.PI / 2); b.cyl(x + s * 0.392, y + 0.17, z, 0.15, 0.03, PGC.ink, 12, 0, Math.PI / 2); }
      b.cyl(x - 0.2, y + 0.17, z, 0.149, 0.08, pgPick(PG_GLOW, i + 1), 12, 0, Math.PI / 2);
      if (!still) for (let k = 0; k < 6; k++) { const [dx, dy, dz] = pgClothAt(k); pgClothPiece(b, x + dx, y + dy, z + dz, k, i); }
    },
    loose: { n: 6, at: pgClothAt, motion: "wave", build: (b, k, i) => pgClothPiece(b, 0, 0, 0, k, i) },
  },
  // A moon cheese has craters, and somebody has had a slice.
  moonCheese: { build: (b, x, y, z) => {
    const y1 = y + 0.475;
    pgWheel(b, x, y1, z, 0, 0.475, 0.33, 18, 15, PGC.cheese, PGC.crater);
    for (const [r, a, q] of [[0.2, 0.7, 0.1], [0.31, 1.9, 0.075], [0.12, 2.9, 0.06], [0.32, 3.4, 0.09], [0.27, 4.5, 0.065]] as const) b.cyl(x + Math.cos(a) * r, y1 + Math.sin(a) * r, z, q, 0.35, PGC.crater, 10, Math.PI / 2);
  } },
  // A lamp in the shape of a ringed planet, whose ring goes round.
  planetLamps: {
    build: (b, x, y, z, i, still) => {
      b.cyl(x, y + 0.03, z, 0.18, 0.06, PGC.ink, 12); b.cyl(x, y + 0.13, z, 0.035, 0.16, PGC.steel, 6);
      b.lathe("pgBall", PG_BALL, x, y + 0.2, z, 0.26, 0.52, pgPick([PGC.lilac, PGC.lime, PGC.pink], i), 14);
      b.cyl(x, y + 0.57, z, 0.243, 0.06, PGC.white, 14); b.cyl(x, y + 0.34, z, 0.236, 0.04, PGC.plum, 14);
      if (!still) pgRing(b, x, y + 0.46, z);
    },
    loose: { n: 1, at: () => [0, 0.46, 0], motion: "orbit", build: (b) => pgRing(b, 0, 0, 0) },
  },
  // An anvil that weighs nothing, for as long as its lifter floats.
  balloonAnvils: {
    build: (b, x, y, z, i, still) => {
      b.box(x, y + 0.05, z, 0.36, 0.1, 0.3, PGC.iron); b.box(x, y + 0.15, z, 0.18, 0.12, 0.17, PGC.iron);
      b.box(x - 0.03, y + 0.29, z, 0.4, 0.17, 0.24, PGC.dark); b.cone(x + 0.26, y + 0.31, z, 0.09, 0.22, PGC.dark, 8, 0, 0, -Math.PI / 2);
      const [dx, dy, dz] = pgLifterAt(); for (const s of [-1, 1]) pgCord(b, x + s * 0.1, y + 0.36, z, x + dx + s * 0.27, y + dy, z + dz, 0.014, PGC.white);
      if (!still) pgLifter(b, x + dx, y + dy, z + dz, i);
    },
    loose: { n: 1, at: pgLifterAt, motion: "bob", build: (b, _k, i) => pgLifter(b, 0, 0, 0, i) },
  },
  // An airlock, delivered in its frame, has somebody behind it who would like to be let out.
  knockDoors: {
    build: (b, x, y, z, i, still) => {
      b.box(x - 0.03, y + 0.9, z, 0.2, 1.72, 0.8, PGC.dark);
      b.box(x - 0.132, y + 0.9, z, 0.02, 1.76, 0.86, PGC.iron); for (const q of [0.4, 0.9, 1.4]) b.box(x - 0.147, y + q, z, 0.01, 0.1, 0.88, PGC.steel);
      for (const s of [-1, 1]) b.box(x + 0.02, y + 0.9, z + s * 0.42, 0.26, 1.8, 0.08, PGC.steel);
      b.box(x + 0.02, y + 1.75, z, 0.27, 0.1, 0.92, PGC.steel); b.box(x + 0.02, y + 0.035, z, 0.27, 0.07, 0.92, PGC.steel); b.box(x + 0.16, y + 1.75, z, 0.01, 0.04, 0.6, pgPick(PG_GLOW, i));
      if (!still) for (const k of [0, 1]) { const [dx, dy, dz] = pgKnockerAt(k); pgKnocker(b, x + dx, y + dy, z + dz, k, i); }
    },
    loose: { n: 2, at: pgKnockerAt, motion: "knock", build: (b, k, i) => pgKnocker(b, 0, 0, 0, k, i) },
  },
  // An approval seal as tall as the driver: a metal grip on a heavy foot with a lit ring round it.
  rubberStamps: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.05, z, 0.33, 0.1, PGC.dark, 16); b.cyl(x, y + 0.14, z, 0.36, 0.08, pgPick(PG_GLOW, i), 16); b.cyl(x, y + 0.27, z, 0.35, 0.18, pgPick(PG_HULLS, i), 16);
    b.lathe("pgGrip", PG_GRIP, x, y + 0.36, z, 0.27, 1.38, PGC.steel, 14); for (const q of [0.75, 0.9, 1.05, 1.2]) b.cyl(x, y + q, z, 0.115, 0.07, PGC.ink, 12);
  } },
  // A staircase goes up and, being folded, comes down again.
  foldedStairs: { build: (b, x, y, z, i) => {
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const h = 0.68 - k * 0.17, cx = x + s * (0.125 + k * 0.25);
      b.box(cx - s * 0.0125, y + h / 2, z, 0.255, h, 0.59, pgPick([PGC.hull, PGC.lilac], i)); b.box(cx - s * 0.0085, y + h + 0.007, z, 0.263, 0.024, 0.68, PGC.steel); b.box(cx + s * 0.105, y + h + 0.014, z, 0.04, 0.03, 0.6, pgPick(PG_GLOW, i));
      if (k > 0) b.box(cx, y + h / 2 + 0.01, z, 0.02, h, 0.61, PGC.ink);
      b.box(cx, y + h + 0.14, z - 0.3, 0.03, 0.26, 0.03, PGC.iron);
    }
    for (const s of [-1, 1]) b.boxR(x + s * 0.5, y + 0.71, z - 0.3, 1.22, 0.05, 0.05, PGC.white, 0, 0, -s * 0.597);
  } },
  // A sofa that floats too high goes on a tether, with the cat still on it.
  floatSofas: {
    build: (b, x, y, z, i, still) => {
      b.cyl(x, y + 0.03, z - 0.52, 0.035, 0.3, PGC.steel, 8, 0, Math.PI / 2);
      for (const s of [-1, 1]) pgCord(b, x, y + 0.04, z - 0.52, x + s * 0.55, y + 0.88, z + 0.02, 0.013, PGC.white);
      if (!still) pgSofa(b, x, y + 0.8, z + 0.24, i);
    },
    loose: { n: 1, at: () => [0, 0.8, 0.24], motion: "drift", build: (b, _k, i) => pgSofa(b, 0, 0, 0, i) },
  },
  // A berth of the hotel's, sent back with its guest asleep in it.
  sleepers: {
    build: (b, x, y, z, i, still) => {
      const c = pgPick(PG_HULLS, i);
      b.box(x, y + 0.05, z, 0.84, 0.1, 0.76, c); b.box(x, y + 0.75, z, 0.866, 0.1, 0.786, c); b.box(x - 0.39, y + 0.4, z, 0.06, 0.62, 0.74, c);
      for (const s of [-1, 1]) { b.box(x + 0.39, y + 0.4, z + s * 0.34, 0.06, 0.62, 0.08, c); for (const v of [0.14, 0.66]) b.boxR(x + 0.39, y + v, z + s * 0.28, 0.055, 0.12, 0.12, c, Math.PI / 4, 0, 0); }
      b.box(x, y + 0.75, z, 0.886, 0.03, 0.806, pgPick(PG_GLOW, i));
      b.box(x, y + 0.15, z, 0.76, 0.1, 0.56, PGC.white);
      b.box(x - 0.28, y + 0.24, z, 0.14, 0.09, 0.4, PGC.lilac); b.ico(x - 0.23, y + 0.34, z, 0.1, PGC.skin); b.box(x - 0.2, y + 0.41, z, 0.08, 0.05, 0.19, PGC.dark);
      for (const s of [-1, 1]) { b.box(x + 0.4, y + 0.25, z + s * 0.1, 0.16, 0.07, 0.08, PGC.skin); b.box(x + 0.46, y + 0.29, z + s * 0.1, 0.05, 0.15, 0.09, PGC.skin); }
      if (!still) { const [dx, dy, dz] = pgSnoreAt(0); pgSnore(b, x + dx, y + dy, z + dz, 0, i); }
    },
    loose: { n: 3, at: pgSnoreAt, motion: "snore", build: (b, k, i) => pgSnore(b, 0, 0, 0, k, i) },
  },
  // A ladder that goes up to a point.
  pointLadders: { build: (b, x, y, z, i) => {
    const m = y + 0.3, a = Math.atan(0.25 / 2.3);
    for (const s of [-1, 1]) b.boxR(x - 0.05, m + s * 0.135, z, 2.3, 0.07, 0.08, pgPick(PG_HULLS, i), 0, 0, -s * a);
    for (let k = 0; k < 8; k++) b.box(x - 1.08 + k * 0.26, m, z, 0.05, 0.5 - k * 0.055, 0.06, PGC.steel);
    b.cone(x + 1.15, m, z, 0.06, 0.2, pgPick(PG_GLOW, i + 1), 8, 0, 0, -Math.PI / 2);
  } },
  // A refusal laser in ribbon: dark with bright coils, as a ship's is (city-scifi/ship-laser.ts). There is no small one.
  frankLasers: { build: (b, x, y, z, i) => {
    const r = pgPick([PGC.pink, PGC.lime], i);
    for (const q of [-0.5, 0.45]) { b.box(x + q, y + 0.07, z, 0.14, 0.14, 0.6, PGC.steel); b.box(x + q, y + 0.16, z, 0.12, 0.08, 0.4, PGC.iron); }
    b.pod("pgBarrel", PG_BARREL, x - 0.92, y + 0.4, z, 1.84, 0.27, 0.27, PGC.iron, 14);
    for (const q of [0.15, 0.3, 0.45]) b.cyl(x + q, y + 0.4, z, 0.225, 0.06, PGC.warn, 14, 0, Math.PI / 2);
    b.cyl(x + 0.82, y + 0.4, z, 0.285, 0.07, PGC.steel, 14, 0, Math.PI / 2); b.cyl(x + 0.925, y + 0.4, z, 0.2, 0.012, PGC.warn, 14, 0, Math.PI / 2);
    b.cyl(x - 0.86, y + 0.4, z, 0.285, 0.06, PGC.steel, 14, 0, Math.PI / 2); b.cyl(x - 0.94, y + 0.4, z, 0.13, 0.08, PGC.dark, 10, 0, Math.PI / 2);
    b.cyl(x - 0.12, y + 0.4, z, 0.215, 0.13, r, 14, 0, Math.PI / 2);
    for (const s of [-1, 1]) { b.boxR(x - 0.12 + s * 0.16, y + 0.72, z, 0.28, 0.17, 0.1, r, 0, 0, s * 0.45); b.boxR(x - 0.12 + s * 0.1, y + 0.52, z + 0.17, 0.09, 0.3, 0.03, r, -0.5, 0, s * 0.35); }
    b.ico(x - 0.12, y + 0.67, z, 0.08, PGC.white);
  } },
  // A comet kept frozen in a flask, with its tail still going.
  frozenComets: {
    build: (b, x, y, z, i, still) => {
      b.cyl(x, y + 0.185, z, 0.22, 0.35, pgPick(PG_HULLS, i), 12); for (const q of [0.03, 0.34]) b.cyl(x, y + q, z, 0.245, 0.06, PGC.ink, 12); b.cyl(x, y + 0.2, z, 0.228, 0.06, PGC.cyan, 12);
      b.ico(x, y + 0.42, z, 0.22, PGC.iceDeep); b.ico(x + 0.05, y + 0.47, z + 0.05, 0.17, PGC.steam);
      if (!still) for (let k = 0; k < 4; k++) pgCometTail(b, x, y + 0.46, z, k);
    },
    loose: { n: 4, at: () => [0, 0.46, 0], motion: "flicker", build: (b, k) => pgCometTail(b, 0, 0, 0, k) },
  },
  // A parcel that was returned so often that it learned the way. It looks out of a slot.
  walkParcel: { legs: { lx: 0.34, lz: 0.2, h: 0.36, t: 0.11, color: () => PGC.ink }, build: (b, x, y, z, _i, still) => {
    b.box(x, y + 0.6975, z, 0.986, 0.56, 0.67, PGC.shell); b.box(x, y + 0.6975, z, 0.88, 0.675, 0.57, PGC.shell);
    b.box(x, y + 0.5, z, 1.006, 0.08, 0.69, PGC.ink);
    b.box(x + 0.505, y + 0.82, z, 0.02, 0.17, 0.5, PGC.dark);
    for (const s of [-1, 1]) { b.box(x + 0.517, y + 0.82, z + s * 0.12, 0.02, 0.12, 0.12, PGC.cyan); b.box(x + 0.532, y + 0.8, z + s * 0.1, 0.01, 0.06, 0.05, PGC.dark); pgLabel(b, x + 0.1, y + 0.75, z + s * 0.342, 0.36, s); }
    b.box(x - 0.3, y + 1.09, z, 0.03, 0.14, 0.03, PGC.steel); b.box(x - 0.3, y + 1.17, z, 0.07, 0.07, 0.07, PGC.orange);
    if (!still) for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.34, y + 0.18, z + sz * 0.2, 0.11, 0.36, 0.11, PGC.ink);
  } },
  // Noodle comes by the reel, with a fork.
  noodleReels: { build: (b, x, y, z) => {
    const y1 = y + 0.88;
    for (const s of [-1, 1]) {
      pgWheel(b, x, y1, z + s * 0.54, 0.74, 0.86, 0.1, 20, 20, PGC.hull, PGC.ink); pgWheel(b, x, y1, z + s * 0.54, 0.69, 0.75, 0.11, 20, 20, PGC.cyan, PGC.cyan);
      b.cyl(x, y1, z + s * 0.55, 0.2, 0.12, PGC.hull, 12, Math.PI / 2); b.cyl(x, y1, z + s * 0.555, 0.08, 0.13, PGC.dark, 8, Math.PI / 2);
      for (let k = 0; k < 4; k++) b.boxR(x + Math.cos((k + 0.5) * Math.PI / 2) * 0.46, y1 + Math.sin((k + 0.5) * Math.PI / 2) * 0.46, z + s * 0.54, 0.56, 0.1, 0.08, PGC.hull, 0, 0, (k + 0.5) * Math.PI / 2);
      b.box(x + s * 0.55, y + 0.09, z, 0.3, 0.18, 1.0, PGC.iron);
    }
    for (let k = 0; k < 6; k++) b.cyl(x, y1, z - 0.4 + k * 0.16, k % 2 ? 0.66 : 0.69, 0.16, k % 2 ? PGC.cheese : PGC.noodle, 18, Math.PI / 2);
    for (const s of [-1, 1]) for (const q of [0.3, 0.42, 0.54]) pgWheel(b, x, y1, z + s * 0.484, q - 0.02, q + 0.02, 0.012, 18, 18, PGC.crater, PGC.crater);
    b.boxR(x + 0.2, y1 + 0.86, z, 0.07, 0.5, 0.07, PGC.steel, 0, 0, -0.35); b.boxR(x + 0.31, y1 + 1.17, z, 0.06, 0.14, 0.34, PGC.steel, 0, 0, -0.35);
    for (const q of [-0.14, 0, 0.14]) b.boxR(x + 0.36, y1 + 1.33, z + q, 0.05, 0.24, 0.05, PGC.steel, 0, 0, -0.35);
  } },
  // A flat-packed billboard shows as much of its smile as fits, its rocket strapped on top.
  flatBillboards: { build: (b, x, y, z, i) => {
    const bg = pgPick([PGC.hull, PGC.plum, PGC.blue], i), glow = pgPick(PG_GLOW, i), smile = pgPick([PGC.lime, PGC.cyan, PGC.white], i);
    b.box(x, y + 0.025, z, 1.2, 0.05, 1.0, PGC.steel); for (const q of [-0.4, 0, 0.4]) b.box(x, y + 0.08, z + q, 1.2, 0.06, 0.12, PGC.iron); b.box(x, y + 0.13, z, 1.2, 0.04, 1.0, PGC.steel);
    for (let k = 0; k < 5; k++) b.box(x + (k % 2 ? 0.02 : -0.02), y + 0.6, z - 0.32 + k * 0.16, 1.1, 0.88, 0.1, k % 2 ? PGC.ink : bg);
    for (const s of [-1, 1]) {
      const f = z + s * 0.375;
      for (const v of [0.19, 1.01]) b.box(x - 0.02, y + v, f, 1.08, 0.04, 0.02, glow); for (const u of [-0.54, 0.5]) b.box(x + u, y + 0.6, f, 0.04, 0.78, 0.02, glow);
      b.box(x - 0.3, y + 0.76, f, 0.2, 0.26, 0.02, PGC.white); b.box(x - 0.27, y + 0.73, f, 0.1, 0.14, 0.04, PGC.dark);
      for (let k = 0; k < 6; k++) b.box(x - 0.4 + k * 0.165, y + 0.42 - pgPick([0, 0.07, 0.11, 0.12, 0.1, 0.05], k), f, 0.17, 0.1, 0.02, smile);
    }
    for (const q of [-0.45, 0.4]) b.box(x + q, y + 0.61, z, 0.05, 0.92, 0.79, PGC.steel);
    b.cyl(x - 0.05, y + 1.18, z, 0.12, 0.6, PGC.iron, 10, 0, Math.PI / 2); b.cone(x + 0.36, y + 1.18, z, 0.12, 0.22, PGC.white, 10, 0, 0, -Math.PI / 2); b.cyl(x - 0.4, y + 1.18, z, 0.09, 0.1, PGC.orange, 10, 0, Math.PI / 2);
  } },
  // A square of real ground in its tray, with everything that grew on it: one flower, which nods.
  realGround: {
    build: (b, x, y, z, i, still) => {
      b.box(x, y + 0.05, z, 0.82, 0.1, 0.58, PGC.steel); b.box(x, y + 0.15, z, 0.78, 0.1, 0.54, PGC.soil); b.box(x, y + 0.23, z, 0.82, 0.08, 0.58, PGC.leaf);
      if (!still) pgFlower(b, x, y + 0.26, z, i);
    },
    loose: { n: 1, at: () => [0, 0.26, 0], motion: "bob", build: (b, _k, i) => pgFlower(b, 0, 0, 0, i) },
  },
  // A length of tube glass between two of the town's own collars, each a dark clamp with a ring of light.
  tubeGlass: { build: (b, x, y, z) => {
    const y1 = y + 0.425;
    pgWheel(b, x, y1, z, 0.34, 0.385, 0.8, 16, 16, PGC.steam, PGC.ice);
    for (const s of [-1, 1]) { pgWheel(b, x, y1, z + s * 0.36, 0.35, 0.425, 0.13, 16, 16, PGC.ink, PGC.ink); pgWheel(b, x, y1, z + s * 0.25, 0.35, 0.41, 0.07, 16, 16, PGC.cyan, PGC.cyan); }
    for (const a of [0.6, 2.7, 4.8]) b.box(x + Math.cos(a) * 0.386, y1 + Math.sin(a) * 0.386, z, 0.05, 0.05, 0.4, PGC.steam);
  } },
  // A drum of tether cable as high as the driver's waist.
  stringBalls: { build: (b, x, y, z, i) => {
    const y1 = y + 0.425, c = pgPick([PGC.lime, PGC.lilac], i);
    for (const s of [-1, 1]) {
      pgWheel(b, x, y1, z + s * 0.36, 0, 0.425, 0.1, 16, 16, PGC.steel, PGC.ink); b.cyl(x, y1, z + s * 0.375, 0.12, 0.09, PGC.ink, 10, Math.PI / 2);
      for (let k = 0; k < 3; k++) { const a = (k + 0.25) * Math.PI * 2 / 3; b.cyl(x + Math.cos(a) * 0.27, y1 + Math.sin(a) * 0.27, z + s * 0.37, 0.07, 0.09, PGC.ink, 8, Math.PI / 2); }
    }
    for (let k = 0; k < 5; k++) b.cyl(x, y1, z - 0.248 + k * 0.124, k % 2 ? 0.33 : 0.36, 0.124, c, 16, Math.PI / 2);
  } },
};
