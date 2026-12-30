// Overpost's goods (cargo.ts SCIFI_CARGO), as goods.ts draws the rest: each with its bottom centre at (x, y, z), +x its
// length. A good carried across the body (longer than 0.6 m and at least 0.3 m wide) has +z ahead of the driver.
//
// Most have a part that moves in the hands (CargoBuild.loose), whose `motion` names one of loads.ts LOOSE_MOTIONS. The
// part is drawn by one function, about its pivot in the hands and in its place in the truck's bed.
import type { CargoBuild } from "../../../src/cargomodels.ts";
import type { Batch } from "../../../src/geom.ts";

const PGC = {
  vermilion: 0xe4572e, saffron: 0xf2b632, ink: 0x27406b, teal: 0x3f7f86, brick: 0xc2483a, plum: 0x7a3550, apricot: 0xe88a4a, cream: 0xf0dfb8,
  brass: 0xc99a3b, card: 0xb98350, cardDark: 0x8a5c34, wood: 0xa06a3c, woodDark: 0x6f4526, string: 0xe2c48e, dark: 0x1d2430, iron: 0x3c4657,
  glass: 0xb9dedb, leaf: 0x4f8f45, leafDark: 0x37703a, soil: 0x5e3d28, cloud: 0xc3cedb, cloudDark: 0x8f9db3, drop: 0x3f8fd0, ice: 0xbfe6f5, iceDeep: 0x7dbfe0,
  cheese: 0xf3d876, crater: 0xcfa744, noodle: 0xf4d27a, steam: 0xf7f3ea, skin: 0xe0a67c, paper: 0xfaf4e4, pink: 0xf0a6a0, steel: 0xa9b4bd,
};
const PG_BALL = [[0, 0], [0.5, 0.067], [0.866, 0.25], [1, 0.5], [0.866, 0.75], [0.5, 0.933], [0, 1]] as const;
const PG_DOME = [[1, 0], [0.98, 0.35], [0.8, 0.68], [0.45, 0.92], [0, 1]] as const;
const PG_POT = [[0.7, 0], [0.82, 0.7], [1, 0.72], [1, 1]] as const;
const PG_BOWL = [[0.45, 0], [0.8, 0.3], [0.96, 0.7], [1, 1]] as const;
const PG_KNOB = [[0.45, 0], [0.36, 0.25], [0.42, 0.45], [0.85, 0.65], [1, 0.8], [0.8, 0.95], [0, 1]] as const;
const PG_BARREL = [[0.6, 0], [1, 0.04], [1, 0.3], [0.72, 0.36], [0.62, 0.82], [0.95, 0.86], [1, 1]] as const;
const pgPick = <T,>(a: readonly T[], i: number) => a[((i % a.length) + a.length) % a.length];

// A cord from one point to another.
function pgCord(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, color: number) {
  b.skin([[x0, y0, z0], [x1, y1, z1]], () => r, () => color, 4);
}
// An open crate of slats, w by h by d: corner posts, `n` slats a side and a floor.
function pgCrate(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, n: number) {
  b.box(x, y + 0.02, z, w - 0.02, 0.04, d - 0.02, PGC.woodDark);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * (w / 2 - 0.035), y + h / 2, z + sz * (d / 2 - 0.035), 0.06, h, 0.06, PGC.woodDark);
  for (let k = 0; k < n; k++) {
    const hy = y + h * (k + 0.5) / n, t = h / n * 0.62;
    for (const s of [-1, 1]) { b.box(x, hy, z + s * (d / 2 - 0.01), w, t, 0.03, PGC.wood); b.box(x + s * (w / 2 - 0.01), hy, z, 0.03, t, d, PGC.wood); }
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
// An address label on a load's side, `s` which way it faces along z, with a stamp in its corner.
function pgLabel(b: Batch, x: number, y: number, z: number, w: number, s: number) {
  b.box(x, y, z - s * 0.001, w, w * 0.62, 0.008, PGC.cream);
  b.box(x + w * 0.3, y + w * 0.13, z + s * 0.01, w * 0.24, w * 0.24, 0.006, PGC.vermilion);
  for (const q of [0.05, -0.14]) b.box(x - w * 0.14, y + w * q, z + s * 0.01, w * 0.48, w * 0.07, 0.006, PGC.ink);
}

// ---- the parts that move ----
function pgDrop(b: Batch, x: number, y: number, z: number) { b.ico(x, y, z, 0.04, PGC.drop, 1.5); }
const pgDropAt = (k: number): [number, number, number] => [-0.26 + k * 0.17, 0.1, pgPick([0.12, -0.16, 0.2, -0.05], k)];
function pgSheaf(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  b.box(x, y + 0.085, z, 0.406, 0.165, 0.546, pgPick([PGC.paper, PGC.pink, PGC.saffron], i + k));
  b.box(x, y + 0.085, z, 0.428, 0.03, 0.568, PGC.ink);
  if (k === 5) b.box(x, y + 0.23, z, 0.2, 0.12, 0.26, PGC.brick);   // (a brick, to hold them down)
}
const pgSheafAt = (k: number): [number, number, number] => [pgPick([0, 0.02, -0.02, 0.015, -0.015, 0.02], k), k * 0.17, pgPick([0, -0.03, 0.04, -0.02, 0.05, 0], k)];
function pgSteam(b: Batch, x: number, y: number, z: number, k: number) { b.ico(x, y, z, 0.11 + 0.02 * k, PGC.steam); b.ico(x + 0.08, y + 0.05, z, 0.08, PGC.steam); }
// The dinner itself, which will not lie down: noodles, an egg and a pair of chopsticks.
function pgNoodles(b: Batch, x: number, y: number, z: number) {
  b.lathe("pgDome", PG_DOME, x, y, z, 0.36, 0.17, PGC.noodle, 14);
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7, c = Math.cos(a), q = Math.sin(a); b.skin([[x + c * 0.08, y + 0.18, z + q * 0.08], [x + c * 0.28, y + 0.17, z + q * 0.28], [x + c * 0.38, y + 0.05, z + q * 0.38]], () => 0.035, () => (k % 2 ? PGC.crater : PGC.cheese), 5); }
  b.ico(x - 0.14, y + 0.17, z + 0.12, 0.1, PGC.paper); b.ico(x - 0.14, y + 0.23, z + 0.14, 0.065, PGC.saffron);
  for (const s of [-1, 1]) b.boxR(x + 0.14, y + 0.36, z + s * 0.05, 0.04, 0.62, 0.04, PGC.ink, s * 0.08, 0, -0.45);
}
const pgDinnerAt = (k: number): [number, number, number] => (k === 0 ? [0, 0.38, 0] : [k === 1 ? -0.22 : 0.02, 0.66, k === 1 ? 0 : 0.2]);
// A robot's left foot, as tall as the driver's chest, and its toe, about the ball of the foot.
function pgFoot(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick([PGC.vermilion, PGC.saffron, PGC.teal], i);
  b.box(x + 0.15, y + 0.06, z, 0.5, 0.12, 0.44, PGC.dark);
  b.box(x + 0.09, y + 0.325, z, 0.38, 0.41, 0.38, c); b.box(x + 0.38, y + 0.25, z, 0.3, 0.28, 0.4, c);
  for (const s of [-1, 1]) b.cyl(x + 0.09, y + 0.32, z + s * 0.2, 0.08, 0.04, PGC.brass, 10, Math.PI / 2);
  b.cyl(x + 0.09, y + 0.56, z, 0.2, 0.08, PGC.cream, 12); b.cyl(x + 0.09, y + 0.76, z, 0.12, 0.36, PGC.steel, 10);
  for (const q of [0.68, 0.8]) b.cyl(x + 0.09, y + q, z, 0.145, 0.05, PGC.iron, 10);
  b.ico(x + 0.09, y + 0.98, z, 0.16, PGC.iron);
}
function pgToe(b: Batch, x: number, y: number, z: number) { b.box(x + 0.21, y + 0.06, z, 0.42, 0.12, 0.44, PGC.dark); b.box(x + 0.22, y + 0.22, z, 0.38, 0.22, 0.42, PGC.cream); }
// One flower, larger than its square of ground deserves.
function pgFlower(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick([PGC.vermilion, PGC.paper, PGC.pink], i);
  b.cyl(x, y + 0.14, z, 0.03, 0.3, PGC.leafDark, 6);
  for (const s of [-1, 1]) b.boxR(x + s * 0.13, y + 0.1, z, 0.26, 0.04, 0.12, PGC.leafDark, 0, 0, s * 0.5);
  for (let k = 0; k < 7; k++) b.ico(x + Math.cos(k * Math.PI * 2 / 7) * 0.15, y + 0.38 + Math.sin(k * Math.PI * 2 / 7) * 0.15, z, 0.1, c);
  b.ico(x, y + 0.38, z, 0.125, PGC.saffron);
}
// A commuter's head and hat, looking out of a coil of tube.
function pgPeeper(b: Batch, x: number, y: number, z: number) {
  b.box(x, y - 0.02, z, 0.17, 0.1, 0.15, PGC.ink);
  b.box(x, y + 0.11, z, 0.17, 0.17, 0.17, PGC.skin);
  for (const s of [-1, 1]) { b.box(x + 0.09, y + 0.13, z + s * 0.04, 0.01, 0.04, 0.03, PGC.dark); b.box(x + s * 0.04, y + 0.13, z + 0.09, 0.03, 0.04, 0.01, PGC.dark); }
  b.cyl(x, y + 0.2, z, 0.16, 0.03, PGC.dark, 12);
  b.lathe("pgDome", PG_DOME, x, y + 0.21, z, 0.11, 0.13, PGC.dark, 12);
}
function pgClothPiece(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  b.box(x, y + 0.085, z, 0.4, 0.175, 0.016, pgPick([PGC.saffron, PGC.vermilion, PGC.teal], i));
  for (const s of [-1, 1]) b.box(x + s * 0.13, y + 0.085, z, 0.05, 0.176, 0.036, PGC.cream);
  if (k === 5) for (const q of [-0.15, -0.05, 0.05, 0.15]) b.box(x + q, y + 0.2, z, 0.04, 0.07, 0.03, PGC.cream);
}
const pgClothAt = (k: number): [number, number, number] => [0.2, 0.2 + k * 0.165, 0.13];
function pgRing(b: Batch, x: number, y: number, z: number) {
  for (const [r0, r1, c, h] of [[0.28, 0.34, PGC.cream, 0.02], [0.33, 0.42, PGC.saffron, 0.04]] as const) for (let k = 0; k < 14; k++) {
    const a = k * Math.PI / 7, m = (r0 + r1) / 2;
    b.box(x + Math.cos(a) * m, y, z + Math.sin(a) * m, r1 - r0, h, m * 0.47, c, -a);
  }
}
function pgBalloon(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  b.lathe("pgBall", PG_BALL, x, y, z, 0.17, 0.4, pgPick([PGC.vermilion, PGC.saffron, PGC.teal, PGC.cream, PGC.plum], i + k), 10);
  b.cone(x, y - 0.01, z, 0.035, 0.05, PGC.dark, 5);
}
const pgBalloonAt = (k: number): [number, number, number] => [pgPick([-0.24, 0.22, 0, -0.2, 0.24], k), pgPick([0.72, 0.76, 0.98, 1.0, 1.04], k), pgPick([-0.02, 0.0, 0.05, 0.12, 0.12], k)];
function pgKnocker(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  if (k === 0) {   // (the door itself, about its hinge)
    const c = pgPick([PGC.vermilion, PGC.ink, PGC.teal], i);
    b.box(x, y + 0.8, z + 0.37, 0.06, 1.58, 0.72, c);
    for (const [q, h] of [[1.2, 0.5], [0.36, 0.44]] as const) for (const s of [-1, 1]) b.box(x + 0.034, y + q, z + 0.37 + s * 0.16, 0.012, h, 0.24, PGC.cream);
    b.box(x + 0.036, y + 0.78, z + 0.37, 0.016, 0.12, 0.34, PGC.brass);
    b.ico(x + 0.07, y + 0.72, z + 0.66, 0.045, PGC.brass);
    return;
  }
  // (An arm in a striped sleeve out through the letter box, waving.)
  b.box(x + 0.09, y + 0.02, z, 0.2, 0.1, 0.12, PGC.saffron); b.box(x + 0.2, y + 0.1, z, 0.1, 0.24, 0.12, PGC.saffron);
  b.box(x + 0.2, y + 0.3, z, 0.07, 0.17, 0.17, PGC.paper);
  for (const s of [-1, 0, 1]) b.box(x + 0.2, y + 0.43, z + s * 0.062, 0.06, 0.12, 0.045, PGC.paper);
}
const pgKnockerAt = (k: number): [number, number, number] => (k === 0 ? [0.12, 0.08, -0.37] : [0.17, 0.86, 0]);
// A sofa with a cat asleep on it.
function pgSofa(b: Batch, x: number, y: number, z: number, i: number) {
  const c = pgPick([PGC.vermilion, PGC.teal, PGC.plum], i), cu = pgPick([PGC.cream, PGC.apricot, PGC.cream], i);
  b.box(x, y + 0.19, z, 1.16, 0.2, 0.62, c);
  b.box(x, y + 0.42, z - 0.24, 1.16, 0.5, 0.16, c);
  for (const s of [-1, 1]) { b.box(x + s * 0.52, y + 0.33, z + 0.02, 0.16, 0.34, 0.62, c); b.box(x + s * 0.22, y + 0.32, z + 0.06, 0.43, 0.1, 0.46, cu); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(x + s * 0.5, y + 0.05, z + q * 0.24, 0.035, 0.1, PGC.brass, 6);
  b.ico(x + 0.2, y + 0.75, z - 0.24, 0.14, PGC.saffron, 0.8); b.ico(x + 0.02, y + 0.78, z - 0.24, 0.1, PGC.saffron);
  for (const s of [-1, 1]) b.cone(x + 0.01, y + 0.89, z - 0.24 + s * 0.05, 0.035, 0.08, PGC.saffron, 4);
  b.box(x + 0.34, y + 0.58, z - 0.33, 0.045, 0.3, 0.045, PGC.saffron);
}
// A sleeper's blanket, and the Zs that rise from them.
function pgSnore(b: Batch, x: number, y: number, z: number, k: number, i: number) {
  if (k === 0) {
    b.box(x + 0.03, y + 0.07, z, 0.56, 0.15, 0.49, pgPick([PGC.teal, PGC.ink], i)); b.box(x + 0.06, y + 0.14, z, 0.34, 0.12, 0.4, pgPick([PGC.teal, PGC.ink], i));
    for (const q of [-0.12, 0.14]) b.box(x + q, y + 0.08, z, 0.06, 0.16, 0.51, PGC.cream);
    return;
  }
  const h = 0.14 + 0.05 * k;
  for (const s of [0, 1]) b.box(x, y + s * h, z, h, 0.045, 0.05, PGC.ink);
  b.boxR(x, y + h / 2, z, h * 1.15, 0.045, 0.048, PGC.ink, 0, 0, Math.PI / 4);
}
const pgSnoreAt = (k: number): [number, number, number] => (k === 0 ? [0.03, 0.22, 0] : [k === 1 ? -0.3 : -0.12, 0.88, 0]);
function pgCometTail(b: Batch, x: number, y: number, z: number, k: number) {
  const [dx, dz, h, c] = pgPick([[0, 0, 0.6, PGC.ice], [-0.13, 0.05, 0.42, PGC.iceDeep], [0.13, 0.04, 0.46, PGC.cream], [0.02, 0.13, 0.36, PGC.iceDeep]], k);
  b.cone(x + dx, y + h / 2, z + dz, 0.095, h, c, 6);
}

export const SCIFI_GOODS: Record<string, CargoBuild> = {
  // A crate of letters is a crate of capitals, for a town that posts them.
  letterCrates: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.05, z, 0.78, 0.1, 0.42, PGC.woodDark);
    pgLetter(b, x, y + 0.1, z, 1.2, pgPick([0, 1, 2, 4], i), pgPick([PGC.vermilion, PGC.saffron, PGC.teal, PGC.apricot], i));
  } },
  // A box holds a box that is slightly too large for it.
  boxInBox: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.14, z, 0.426, 0.274, 0.426, PGC.cardDark);
    b.box(x, y + 0.14, z, 0.446, 0.28, 0.07, PGC.string);
    for (const s of [-1, 1]) { b.boxR(x + s * 0.27, y + 0.24, z, 0.2, 0.02, 0.42, PGC.card, 0, 0, -s * 0.5); b.boxR(x, y + 0.24, z + s * 0.27, 0.42, 0.02, 0.2, PGC.card, s * 0.5, 0, 0); }
    b.box(x, y + 0.47, z, 0.566, 0.364, 0.566, pgPick([PGC.saffron, PGC.cream, PGC.apricot], i));
    b.box(x, y + 0.47, z, 0.586, 0.384, 0.07, PGC.vermilion); b.box(x, y + 0.47, z, 0.07, 0.384, 0.586, PGC.vermilion);
    for (const s of [-1, 1]) b.boxR(x + s * 0.08, y + 0.69, z, 0.15, 0.05, 0.08, PGC.vermilion, 0, 0, s * 0.5);
  } },
  // A tower of forms in three colours leans as it goes, under a brick.
  triplicate: {
    build: (b, x, y, z, i, still) => { if (still) b.box(x, y + 0.01, z, 0.4, 0.02, 0.5, PGC.cardDark); else for (let k = 0; k < 6; k++) { const [dx, dy, dz] = pgSheafAt(k); pgSheaf(b, x + dx, y + dy, z + dz, k, i); } },
    loose: { n: 6, at: pgSheafAt, motion: "sway", build: (b, k, i) => pgSheaf(b, 0, 0, 0, k, i) },
  },
  // Hot Wet Dinner is a bowl of noodles as wide as the driver, and it will not lie down.
  hotDinner: {
    build: (b, x, y, z, _i, still) => {
      b.cyl(x, y + 0.03, z, 0.2, 0.06, PGC.brick, 12); b.lathe("pgBowl", PG_BOWL, x, y + 0.04, z, 0.42, 0.36, PGC.vermilion, 16);
      b.cyl(x, y + 0.36, z, 0.425, 0.07, PGC.cream, 16);
      if (!still) { pgNoodles(b, x, y + 0.38, z); for (let k = 1; k < 3; k++) { const [dx, dy, dz] = pgDinnerAt(k); pgSteam(b, x + dx, y + dy, z + dz, k); } }
    },
    loose: { n: 3, at: pgDinnerAt, motion: "simmer", build: (b, k) => (k === 0 ? pgNoodles(b, 0, 0, 0) : pgSteam(b, 0, 0, 0, k)) },
  },
  // A raincloud bulges out of its crate and rains on the way.
  rainCrate: {
    build: (b, x, y, z, _i, still) => {
      pgCrate(b, x, y, z, 0.72, 0.42, 0.54, 3);
      b.box(x, y + 0.26, z, 0.6, 0.34, 0.44, PGC.cloudDark);
      b.ico(x - 0.2, y + 0.5, z + 0.04, 0.2, PGC.cloud); b.ico(x + 0.2, y + 0.48, z - 0.03, 0.19, PGC.cloud); b.ico(x + 0.02, y + 0.59, z, 0.23, PGC.steam);
      b.ico(x + 0.36, y + 0.4, z + 0.06, 0.12, PGC.cloud); b.ico(x - 0.36, y + 0.38, z - 0.04, 0.12, PGC.cloud);
      if (!still) for (let k = 0; k < 4; k++) { const [dx, dy, dz] = pgDropAt(k); pgDrop(b, x + dx, y + dy, z + dz); }
    },
    loose: { n: 4, at: pgDropAt, motion: "drip", build: (b) => pgDrop(b, 0, 0, 0) },
  },
  // A left foot for a robot, big and restless. They only ever send left ones.
  leftFeet: {
    build: (b, x, y, z, i, still) => { b.box(x, y + 0.025, z, 0.98, 0.05, 0.5, PGC.card); pgFoot(b, x - 0.36, y + 0.05, z, i); if (!still) pgToe(b, x + 0.04, y + 0.05, z); },
    loose: { n: 1, at: () => [0.04, 0.05, 0], motion: "tap", build: (b) => pgToe(b, 0, 0, 0) },
  },
  // A gasket as tall as the driver's chest.
  gaskets: { build: (b, x, y, z, i) => {
    const c = pgPick([PGC.vermilion, PGC.teal, PGC.saffron], i), y1 = y + 0.5;
    pgWheel(b, x, y1, z, 0.3, 0.5, 0.14, 20, 20, c, PGC.dark);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; b.cyl(x + Math.cos(a) * 0.4, y1 + Math.sin(a) * 0.4, z, 0.042, 0.155, PGC.dark, 8, Math.PI / 2); }
  } },
  // A coil of spare tube still has a commuter in it, who looks out of the top.
  spareTube: {
    build: (b, x, y, z, _i, still) => {
      const pts: number[][] = [], N = 40;
      for (let k = 0; k <= N; k++) { const a = k * Math.PI / 8, y1 = Math.min(1, k / 36); pts.push([x + Math.cos(a) * 0.33, y + 0.14 + y1 * 0.54, z + Math.sin(a) * 0.33]); }
      const e = pts[N]; pts.push([e[0], e[1] + 0.14, e[2]]);
      b.skin(pts, (k) => (k % 7 < 2 ? 0.14 : 0.115), (k) => (k % 7 === 0 ? PGC.vermilion : k % 7 === 1 ? PGC.cream : k % 2 ? PGC.glass : PGC.ice), 8);
      b.cyl(e[0], e[1] + 0.13, e[2], 0.155, 0.06, PGC.vermilion, 10);
      if (!still) pgPeeper(b, x, y + 0.84, z);
    },
    loose: { n: 1, at: () => [0, 0.84, 0], motion: "peek", build: (b) => pgPeeper(b, 0, 0, 0) },
  },
  // A tree on its way to a bell jar wears the jar, which will not do.
  jarTrees: { build: (b, x, y, z, i) => {
    b.lathe("pgPot", PG_POT, x, y, z, 0.27, 0.34, pgPick([PGC.vermilion, PGC.teal, PGC.saffron], i), 12);
    b.cyl(x, y + 0.36, z, 0.21, 0.04, PGC.soil, 10); b.cyl(x, y + 0.55, z, 0.055, 0.4, PGC.woodDark, 6);
    b.ico(x, y + 0.98, z, 0.36, PGC.leaf); b.ico(x - 0.17, y + 0.8, z + 0.12, 0.2, PGC.leafDark); b.ico(x + 0.18, y + 0.84, z - 0.1, 0.2, PGC.leafDark);
    b.lathe("pgDome", PG_DOME, x + 0.05, y + 1.22, z, 0.2, 0.28, PGC.glass, 12, 0, 0, -0.2);
    b.cyl(x + 0.05, y + 1.22, z, 0.22, 0.035, PGC.brass, 12, 0, -0.2); b.ico(x + 0.11, y + 1.52, z, 0.045, PGC.brass);
    for (const s of [-1, 1]) pgLabel(b, x + 0.1, y + 0.9, z + s * 0.36, 0.22, s);
  } },
  // Cloth from Gravity by the Yard falls upwards off its bolt.
  risingCloth: {
    build: (b, x, y, z, i, still) => {
      const c = pgPick([PGC.saffron, PGC.vermilion, PGC.teal], i);
      b.cyl(x, y + 0.17, z, 0.1385, 0.774, c, 12, 0, Math.PI / 2);
      for (const s of [-1, 1]) { b.cyl(x + s * 0.43, y + 0.17, z, 0.05, 0.07, PGC.woodDark, 8, 0, Math.PI / 2); b.cyl(x + s * 0.392, y + 0.17, z, 0.1, 0.01, PGC.cream, 12, 0, Math.PI / 2); }
      b.cyl(x - 0.2, y + 0.17, z, 0.149, 0.08, PGC.cream, 12, 0, Math.PI / 2);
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
      b.cyl(x, y + 0.03, z, 0.18, 0.06, PGC.ink, 12); b.cyl(x, y + 0.13, z, 0.035, 0.16, PGC.ink, 6);
      b.lathe("pgBall", PG_BALL, x, y + 0.2, z, 0.26, 0.52, pgPick([PGC.vermilion, PGC.teal, PGC.apricot], i), 14);
      b.cyl(x, y + 0.57, z, 0.243, 0.06, PGC.cream, 14); b.cyl(x, y + 0.34, z, 0.236, 0.04, PGC.plum, 14);
      if (!still) pgRing(b, x, y + 0.46, z);
    },
    loose: { n: 1, at: () => [0, 0.46, 0], motion: "orbit", build: (b) => pgRing(b, 0, 0, 0) },
  },
  // An anvil that weighs nothing, for as long as its balloons last.
  balloonAnvils: {
    build: (b, x, y, z, i, still) => {
      b.box(x, y + 0.05, z, 0.36, 0.1, 0.3, PGC.iron); b.box(x, y + 0.15, z, 0.18, 0.12, 0.17, PGC.iron);
      b.box(x - 0.03, y + 0.29, z, 0.4, 0.17, 0.24, PGC.dark); b.cone(x + 0.26, y + 0.31, z, 0.09, 0.22, PGC.dark, 8, 0, 0, -Math.PI / 2);
      for (let k = 0; k < 5; k++) { const [dx, dy, dz] = pgBalloonAt(k); pgCord(b, x, y + 0.38, z, x + dx, y + dy, z + dz, 0.009, PGC.cream); if (!still) pgBalloon(b, x + dx, y + dy, z + dz, k, i); }
    },
    loose: { n: 5, at: pgBalloonAt, motion: "bob", build: (b, k, i) => pgBalloon(b, 0, 0, 0, k, i) },
  },
  // A front door, delivered in its frame, has somebody behind it who would like to be let out.
  knockDoors: {
    build: (b, x, y, z, i, still) => {
      b.box(x - 0.03, y + 0.9, z, 0.2, 1.72, 0.8, PGC.dark);
      b.box(x - 0.132, y + 0.9, z, 0.02, 1.76, 0.86, PGC.wood); for (const q of [0.4, 1.4]) b.box(x - 0.147, y + q, z, 0.01, 0.1, 0.88, PGC.woodDark);
      for (const s of [-1, 1]) b.box(x + 0.02, y + 0.9, z + s * 0.42, 0.26, 1.8, 0.08, PGC.cream);
      b.box(x + 0.02, y + 1.75, z, 0.27, 0.1, 0.92, PGC.cream); b.box(x + 0.02, y + 0.035, z, 0.27, 0.07, 0.92, PGC.cream);
      if (!still) for (const k of [0, 1]) { const [dx, dy, dz] = pgKnockerAt(k); pgKnocker(b, x + dx, y + dy, z + dz, k, i); }
    },
    loose: { n: 2, at: pgKnockerAt, motion: "knock", build: (b, k, i) => pgKnocker(b, 0, 0, 0, k, i) },
  },
  // A rubber stamp as tall as the driver.
  rubberStamps: { build: (b, x, y, z, i) => {
    const c = pgPick([PGC.vermilion, PGC.ink], i);
    b.cyl(x, y + 0.05, z, 0.34, 0.1, c, 16); b.cyl(x, y + 0.19, z, 0.36, 0.18, PGC.wood, 16); b.cyl(x, y + 0.31, z, 0.25, 0.06, PGC.brass, 14);
    b.lathe("pgKnob", PG_KNOB, x, y + 0.34, z, 0.27, 1.4, PGC.woodDark, 14); b.cyl(x, y + 0.98, z, 0.125, 0.07, PGC.brass, 12);
  } },
  // A staircase goes up and, being folded, comes down again.
  foldedStairs: { build: (b, x, y, z, i) => {
    const c = pgPick([PGC.vermilion, PGC.teal], i);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const h = 0.68 - k * 0.17, cx = x + s * (0.125 + k * 0.25);
      b.box(cx - s * 0.0125, y + h / 2, z, 0.255, h, 0.59, PGC.cream); b.box(cx - s * 0.0085, y + h + 0.007, z, 0.263, 0.024, 0.68, PGC.woodDark); b.box(cx + s * 0.004, y + h + 0.014, z, 0.258, 0.03, 0.34, c);
      if (k > 0) b.box(cx, y + h / 2 + 0.01, z, 0.02, h, 0.61, PGC.wood);
      b.box(cx, y + h + 0.14, z - 0.3, 0.03, 0.26, 0.03, PGC.woodDark);
    }
    for (const s of [-1, 1]) b.boxR(x + s * 0.5, y + 0.71, z - 0.3, 1.22, 0.05, 0.05, PGC.woodDark, 0, 0, -s * 0.597);
    b.ico(x, y + 1.0, z - 0.3, 0.05, PGC.brass);
  } },
  // A sofa that floats too high goes on a string, with the cat still on it.
  floatSofas: {
    build: (b, x, y, z, i, still) => {
      b.cyl(x, y + 0.03, z - 0.52, 0.035, 0.3, PGC.vermilion, 8, 0, Math.PI / 2);
      for (const s of [-1, 1]) pgCord(b, x, y + 0.04, z - 0.52, x + s * 0.55, y + 0.88, z + 0.02, 0.013, PGC.string);
      if (!still) pgSofa(b, x, y + 0.8, z + 0.24, i);
    },
    loose: { n: 1, at: () => [0, 0.8, 0.24], motion: "drift", build: (b, _k, i) => pgSofa(b, 0, 0, 0, i) },
  },
  // A room of the pigeonhole hotel, sent back with its guest asleep in it.
  sleepers: {
    build: (b, x, y, z, i, still) => {
      const c = pgPick([PGC.saffron, PGC.vermilion, PGC.apricot], i);
      b.box(x, y + 0.05, z, 0.84, 0.1, 0.76, c); b.box(x, y + 0.75, z, 0.866, 0.1, 0.786, c); b.box(x - 0.39, y + 0.4, z, 0.06, 0.62, 0.74, c);
      for (const s of [-1, 1]) b.box(x + 0.39, y + 0.4, z + s * 0.34, 0.06, 0.62, 0.08, c);
      b.box(x, y + 0.75, z, 0.886, 0.03, 0.806, PGC.brass);
      b.box(x, y + 0.15, z, 0.76, 0.1, 0.56, PGC.paper);
      b.box(x - 0.28, y + 0.24, z, 0.14, 0.09, 0.4, PGC.cream); b.ico(x - 0.23, y + 0.34, z, 0.1, PGC.skin);
      b.cone(x - 0.3, y + 0.42, z, 0.09, 0.2, PGC.vermilion, 8, 0, 0, 0.7);
      for (const s of [-1, 1]) { b.box(x + 0.4, y + 0.25, z + s * 0.1, 0.16, 0.07, 0.08, PGC.skin); b.box(x + 0.46, y + 0.29, z + s * 0.1, 0.05, 0.15, 0.09, PGC.skin); }
      if (!still) { const [dx, dy, dz] = pgSnoreAt(0); pgSnore(b, x + dx, y + dy, z + dz, 0, i); }
    },
    loose: { n: 3, at: pgSnoreAt, motion: "snore", build: (b, k, i) => pgSnore(b, 0, 0, 0, k, i) },
  },
  // A ladder that goes up to a point.
  pointLadders: { build: (b, x, y, z, i) => {
    const c = pgPick([PGC.saffron, PGC.vermilion, PGC.apricot], i), m = y + 0.3, a = Math.atan(0.25 / 2.3);
    for (const s of [-1, 1]) b.boxR(x - 0.05, m + s * 0.135, z, 2.3, 0.07, 0.08, c, 0, 0, -s * a);
    for (let k = 0; k < 8; k++) b.box(x - 1.08 + k * 0.26, m, z, 0.05, 0.5 - k * 0.055, 0.06, PGC.woodDark);
    b.cone(x + 1.15, m, z, 0.06, 0.2, PGC.vermilion, 8, 0, 0, -Math.PI / 2);
  } },
  // A franking laser in ribbon. There is no small one.
  frankLasers: { build: (b, x, y, z, i) => {
    const r = pgPick([PGC.vermilion, PGC.teal], i);
    for (const q of [-0.5, 0.45]) { b.box(x + q, y + 0.07, z, 0.14, 0.14, 0.6, PGC.woodDark); b.box(x + q, y + 0.16, z, 0.12, 0.08, 0.4, PGC.wood); }
    b.pod("pgBarrel", PG_BARREL, x - 0.92, y + 0.4, z, 1.84, 0.27, 0.27, PGC.brass, 14);
    b.cyl(x + 0.925, y + 0.4, z, 0.2, 0.012, PGC.vermilion, 14, 0, Math.PI / 2);
    b.ico(x - 0.9, y + 0.4, z, 0.13, PGC.ink);
    b.cyl(x - 0.12, y + 0.4, z, 0.215, 0.13, r, 14, 0, Math.PI / 2);
    for (const s of [-1, 1]) { b.boxR(x - 0.12 + s * 0.16, y + 0.72, z, 0.28, 0.17, 0.1, r, 0, 0, s * 0.45); b.boxR(x - 0.12 + s * 0.1, y + 0.52, z + 0.17, 0.09, 0.3, 0.03, r, -0.5, 0, s * 0.35); }
    b.ico(x - 0.12, y + 0.67, z, 0.08, PGC.cream);
  } },
  // A comet kept frozen in a bucket, with its tail still going.
  frozenComets: {
    build: (b, x, y, z, i, still) => {
      b.lathe("pgPot", PG_POT, x, y, z, 0.24, 0.36, pgPick([PGC.vermilion, PGC.teal], i), 12); b.cyl(x, y + 0.2, z, 0.206, 0.06, PGC.cream, 12);
      b.ico(x, y + 0.42, z, 0.22, PGC.iceDeep); b.ico(x + 0.05, y + 0.47, z + 0.05, 0.17, PGC.steam);
      for (const s of [-1, 1]) b.cone(x + s * 0.24, y + 0.3, z + 0.06 * s, 0.035, 0.2, PGC.ice, 5, Math.PI);
      if (!still) for (let k = 0; k < 4; k++) pgCometTail(b, x, y + 0.46, z, k);
    },
    loose: { n: 4, at: () => [0, 0.46, 0], motion: "flicker", build: (b, k) => pgCometTail(b, 0, 0, 0, k) },
  },
  // A parcel that was returned so often that it learned the way. It looks out of its handholds.
  walkParcel: { legs: { lx: 0.34, lz: 0.2, h: 0.36, t: 0.11, color: () => PGC.ink }, build: (b, x, y, z, _i, still) => {
    b.box(x, y + 0.6975, z, 0.986, 0.675, 0.67, PGC.card);
    b.box(x, y + 0.7, z, 1.006, 0.69, 0.06, PGC.string); b.box(x - 0.1, y + 0.7, z, 0.06, 0.69, 0.69, PGC.string);
    b.box(x + 0.505, y + 0.84, z, 0.02, 0.17, 0.46, PGC.dark);
    for (const s of [-1, 1]) { b.box(x + 0.517, y + 0.84, z + s * 0.12, 0.02, 0.12, 0.12, PGC.paper); b.box(x + 0.532, y + 0.82, z + s * 0.1, 0.01, 0.06, 0.05, PGC.dark); pgLabel(b, x + 0.22, y + 0.72, z + s * 0.342, 0.36, s); }
    for (const s of [-1, 1]) b.boxR(x - 0.1 + s * 0.1, y + 1.09, z, 0.2, 0.05, 0.09, PGC.vermilion, 0, 0, s * 0.4);
    if (!still) for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.34, y + 0.18, z + sz * 0.2, 0.11, 0.36, 0.11, PGC.ink);
  } },
  // Noodle comes by the reel, with a fork.
  noodleReels: { build: (b, x, y, z) => {
    const y1 = y + 0.88;
    for (const s of [-1, 1]) {
      pgWheel(b, x, y1, z + s * 0.54, 0.7, 0.86, 0.1, 20, 20, PGC.vermilion, PGC.brick);
      b.cyl(x, y1, z + s * 0.55, 0.2, 0.12, PGC.vermilion, 12, Math.PI / 2); b.cyl(x, y1, z + s * 0.555, 0.08, 0.13, PGC.dark, 8, Math.PI / 2);
      for (let k = 0; k < 4; k++) b.boxR(x + Math.cos((k + 0.5) * Math.PI / 2) * 0.46, y1 + Math.sin((k + 0.5) * Math.PI / 2) * 0.46, z + s * 0.54, 0.56, 0.1, 0.08, PGC.vermilion, 0, 0, (k + 0.5) * Math.PI / 2);
      b.box(x + s * 0.55, y + 0.09, z, 0.3, 0.18, 1.0, PGC.woodDark);
    }
    for (let k = 0; k < 6; k++) b.cyl(x, y1, z - 0.4 + k * 0.16, k % 2 ? 0.66 : 0.69, 0.16, k % 2 ? PGC.cheese : PGC.noodle, 18, Math.PI / 2);
    for (const s of [-1, 1]) for (const q of [0.3, 0.42, 0.54]) pgWheel(b, x, y1, z + s * 0.484, q - 0.02, q + 0.02, 0.012, 18, 18, PGC.crater, PGC.crater);
    b.boxR(x + 0.2, y1 + 0.86, z, 0.07, 0.5, 0.07, PGC.steel, 0, 0, -0.35); b.boxR(x + 0.31, y1 + 1.17, z, 0.06, 0.14, 0.34, PGC.steel, 0, 0, -0.35);
    for (const q of [-0.14, 0, 0.14]) b.boxR(x + 0.36, y1 + 1.33, z + q, 0.05, 0.24, 0.05, PGC.steel, 0, 0, -0.35);
  } },
  // A flat-packed billboard shows as much of its smile as fits, its rocket strapped on top.
  flatBillboards: { build: (b, x, y, z, i) => {
    const bg = pgPick([PGC.teal, PGC.vermilion, PGC.saffron], i), sun = pgPick([PGC.saffron, PGC.cream, PGC.ink], i);
    b.box(x, y + 0.025, z, 1.2, 0.05, 1.0, PGC.wood); for (const q of [-0.4, 0, 0.4]) b.box(x, y + 0.08, z + q, 1.2, 0.06, 0.12, PGC.woodDark); b.box(x, y + 0.13, z, 1.2, 0.04, 1.0, PGC.wood);
    for (let k = 0; k < 5; k++) b.box(x + (k % 2 ? 0.02 : -0.02), y + 0.6, z - 0.32 + k * 0.16, 1.1, 0.88, 0.1, k % 2 ? PGC.cream : bg);
    for (const s of [-1, 1]) {
      const f = z + s * 0.375;
      for (let k = 0; k < 7; k++) { b.box(x - 0.5 + k * 0.165, y + 1.02, f, 0.09, 0.05, 0.02, PGC.cream); b.box(x - 0.5 + k * 0.165, y + 0.18, f, 0.09, 0.05, 0.02, PGC.cream); }
      b.box(x - 0.3, y + 0.76, f, 0.2, 0.26, 0.02, PGC.paper); b.box(x - 0.27, y + 0.73, f, 0.1, 0.14, 0.04, PGC.dark);
      for (let k = 0; k < 6; k++) b.box(x - 0.4 + k * 0.165, y + 0.42 - pgPick([0, 0.07, 0.11, 0.12, 0.1, 0.05], k), f, 0.17, 0.1, 0.02, sun);
    }
    for (const q of [-0.45, 0.4]) b.box(x + q, y + 0.61, z, 0.05, 0.92, 0.79, PGC.string);
    b.cyl(x - 0.05, y + 1.18, z, 0.12, 0.6, PGC.vermilion, 10, 0, Math.PI / 2); b.cone(x + 0.36, y + 1.18, z, 0.12, 0.22, PGC.cream, 10, 0, 0, -Math.PI / 2); b.cyl(x - 0.4, y + 1.18, z, 0.09, 0.1, PGC.dark, 10, 0, Math.PI / 2);
  } },
  // A square of real ground, with everything that grew on it: one flower, which nods.
  realGround: {
    build: (b, x, y, z, i, still) => {
      b.box(x, y + 0.1, z, 0.78, 0.2, 0.54, PGC.soil); b.box(x, y + 0.23, z, 0.82, 0.08, 0.58, PGC.leaf);
      if (!still) pgFlower(b, x, y + 0.26, z, i);
    },
    loose: { n: 1, at: () => [0, 0.26, 0], motion: "bob", build: (b, _k, i) => pgFlower(b, 0, 0, 0, i) },
  },
  // A length of tube glass between its two collars.
  tubeGlass: { build: (b, x, y, z) => {
    const y1 = y + 0.425;
    pgWheel(b, x, y1, z, 0.34, 0.385, 0.8, 16, 16, PGC.steam, PGC.glass);
    for (const s of [-1, 1]) { pgWheel(b, x, y1, z + s * 0.36, 0.35, 0.425, 0.13, 16, 16, PGC.vermilion, PGC.vermilion); pgWheel(b, x, y1, z + s * 0.23, 0.35, 0.405, 0.09, 16, 16, PGC.cream, PGC.cream); }
    for (const a of [0.6, 2.7, 4.8]) b.box(x + Math.cos(a) * 0.386, y1 + Math.sin(a) * 0.386, z, 0.05, 0.05, 0.5, PGC.steam);
  } },
  // A ball of parcel string as high as the driver's waist.
  stringBalls: { build: (b, x, y, z) => {
    const y1 = y + 0.425;
    b.lathe("pgBall", PG_BALL, x, y, z, 0.4, 0.85, PGC.cream, 14);
    for (const [rx, rz, c] of [[Math.PI / 2, 0, PGC.vermilion], [Math.PI / 2, 0.55, PGC.vermilion], [Math.PI / 2, -0.55, PGC.string], [0.85, 0.4, PGC.vermilion], [-0.85, 0.3, PGC.vermilion], [0.35, 0.2, PGC.string]] as const) b.cyl(x, y1, z, 0.418, 0.045, c, 16, rx, rz);
    b.boxR(x + 0.36, y1 + 0.2, z + 0.1, 0.03, 0.2, 0.03, PGC.vermilion, 0.4, 0, 0.5);
  } },
};
