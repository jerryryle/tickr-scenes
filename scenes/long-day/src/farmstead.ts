// A farmstead beside the country drive (countryworld.ts drawFarm): a red barn under a gambrel
// roof, a concrete stave silo, a machine shed and round bales of hay; before the motor age (a
// Victorian city's reach) haystacks instead of bales, no silo and a timber shed. Each building is
// built once in its own frame (+x along the road, y up, its middle on the ground at the origin)
// and stamped into a segment's batch where it stands, as parkedCar (cars.ts) stamps a parked car.
//
// Hay is drawn in facets of a few straw shades picked by a hash of where each facet is (fsHay),
// which reads as straw at the board's size: a round bale's sides in bands wrapping round it and
// its ends in the rings of its roll, a haystack in bands round it.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { hash2 } from "./rng.ts";

type FsV = [number, number, number];
const FS_RED = 0xa8322a, FS_RED_DK = 0x8e2a22, FS_DOOR = 0x86261e, FS_WHITE = 0xf0ece2, FS_ROOF = 0x4a4f57, FS_GLASS = 0x2a2c30;
const FS_HAY = [0xd6b85a, 0xc9a94e, 0xe0c56c, 0xbf9e45, 0xd0b060], FS_STACK = [0xc8a850, 0xb89a48, 0xd4b45c, 0xa88c40];
// A straw shade for the facet at (i, j) of a hay surface, its seed telling one bale from another.
const fsHay = (shades: number[], i: number, j: number, seed: number) => shades[Math.floor(hash2(i * 7 + seed * 131, j * 3 + seed) * shades.length) % shades.length];

// A flat quad A B C D (in order round it), facing `out`.
function fsQuad(b: Batch, A: FsV, B: FsV, C: FsV, D: FsV, color: number, out: FsV) {
  b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], color, out);
  b.tri(A[0], A[1], A[2], C[0], C[1], C[2], D[0], D[1], D[2], color, out);
}
// A thin board from A to B in the y-z plane at x (a roof's trim up a gable), `w` wide and `t` thick.
function fsBoard(b: Batch, x: number, z0: number, y0: number, z1: number, y1: number, w: number, t: number, color: number) {
  b.boxR(x, (y0 + y1) / 2, (z0 + z1) / 2, t, Math.hypot(z1 - z0, y1 - y0), w, color, Math.atan2(z1 - z0, y1 - y0), 0, 0);
}

// The barn: 12 m along the road, 9 m across, board walls 4.2 m high under a gambrel roof (a steep
// lower pitch to a knee, a shallow upper pitch to the ridge, 7.6 m up), white trim on its corners,
// eaves and gables. Its big sliding doors are in the gable end toward +x, white-braced, with the
// hayloft door above them under a hay hood; a sliding door and windows down its long sides; a
// cupola on the ridge.
const FS_GAMBREL: [number, number][] = [[4.5, 4.2], [2.7, 6.5], [0, 7.6]];   // (across, up: eave, knee, ridge)
function fsBarn(b: Batch) {
  const W = 6, D = 4.5, H = 4.2;
  b.box(0, 0.2, 0, 12.1, 0.4, 9.1, 0x8a8478);   // the stone foundation
  b.box(0, 2.2, 0, 12, 4.0, 9, FS_RED);
  // Boards up the long sides and the gable ends.
  for (let x = -W + 0.6; x < W; x += 0.75) for (const z of [-1, 1]) b.box(x, 2.2, z * (D + 0.005), 0.05, 4.0, 0.02, FS_RED_DK);
  for (const x of [-1, 1]) {
    for (let z = -D + 0.6; z < D; z += 0.75) b.box(x * (W + 0.005), 2.2, z, 0.02, 4.0, 0.05, FS_RED_DK);
    // The gable above the wall, fanned from its middle.
    const g = FS_GAMBREL, pts: FsV[] = [[x * W, H, -g[0][0]], [x * W, g[1][1], -g[1][0]], [x * W, g[2][1], 0], [x * W, g[1][1], g[1][0]], [x * W, H, g[0][0]]];
    const m: FsV = [x * W, 5.6, 0];
    for (let k = 0; k + 1 < pts.length; k++) b.tri(m[0], m[1], m[2], pts[k][0], pts[k][1], pts[k][2], pts[k + 1][0], pts[k + 1][1], pts[k + 1][2], FS_RED, [x, 0, 0]);
    b.tri(m[0], m[1], m[2], pts[4][0], pts[4][1], pts[4][2], pts[0][0], pts[0][1], pts[0][2], FS_RED, [x, 0, 0]);
    // The gable's trim up each pitch.
    for (const z of [-1, 1]) for (let k = 0; k < 2; k++) fsBoard(b, x * (W + 0.32), z * (g[k][0] + 0.3 * (1 - k)), g[k][1] - 0.2 * (1 - k), z * g[k + 1][0], g[k + 1][1] + 0.05, 0.22, 0.08, FS_WHITE);
  }
  // The roof, its four pitches out past the walls.
  const R = 6.35, e: FsV = [0, 3.98, 4.85], k1: FsV = [0, 6.58, 2.78], r: FsV = [0, 7.7, 0];
  for (const z of [-1, 1]) {
    fsQuad(b, [-R, e[1], z * e[2]], [R, e[1], z * e[2]], [R, k1[1], z * k1[2]], [-R, k1[1], z * k1[2]], FS_ROOF, [0, 0.5, z]);
    fsQuad(b, [-R, k1[1], z * k1[2]], [R, k1[1], z * k1[2]], [R, r[1], 0], [-R, r[1], 0], 0x555b64, [0, 1, z * 0.4]);
    b.box(0, 4.12, z * (D + 0.04), 12.2, 0.16, 0.06, FS_WHITE);   // the eave's fascia
  }
  b.box(0, 7.72, 0, 12.7, 0.08, 0.2, 0x3a3e45);   // the ridge cap
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * W, 2.2, z * D, 0.2, 4.0, 0.2, FS_WHITE);   // corner trim
  // The big doors in the +x gable: two sliding leaves, white framed and cross-braced, their track above.
  b.box(W + 0.03, 1.9, 0, 0.06, 3.6, 3.8, FS_DOOR);
  for (const z of [-1, 0, 1]) b.box(W + 0.07, 1.9, z * 1.85, 0.04, 3.6, 0.14, FS_WHITE);
  for (const y of [0.15, 3.65]) b.box(W + 0.07, y, 0, 0.04, 0.14, 3.84, FS_WHITE);
  for (const z of [-1, 1]) for (const s of [-1, 1]) b.boxR(W + 0.08, 1.9, z * 0.93, 0.03, 3.9, 0.12, FS_WHITE, s * 0.465, 0, 0);
  b.box(W + 0.12, 3.85, 0, 0.1, 0.1, 4.4, 0x2a2a2e);
  // The hayloft door under its hay hood, and a smaller one in the far gable.
  for (const x of [-1, 1]) {
    b.box(x * (W + 0.03), 5.3, 0, 0.06, 1.5, 1.3, FS_DOOR); b.box(x * (W + 0.06), 5.3, 0, 0.03, 1.66, 1.46, FS_WHITE); b.box(x * (W + 0.065), 5.3, 0, 0.035, 1.5, 1.3, FS_DOOR);
  }
  b.boxR(W + 0.55, 7.05, 0, 1.2, 0.1, 1.7, FS_ROOF, 0, 0, -0.35);   // the hay hood
  // Down each long side: a sliding door and two windows, white framed.
  for (const z of [-1, 1]) {
    b.box(1.5, 1.6, z * (D + 0.03), 3.0, 3.2, 0.06, FS_DOOR); b.box(1.5, 1.6, z * (D + 0.05), 3.16, 3.36, 0.03, FS_WHITE); b.box(1.5, 1.6, z * (D + 0.055), 3.0, 3.2, 0.03, FS_DOOR);
    for (const s of [-1, 1]) b.boxR(1.5, 1.6, z * (D + 0.07), 0.12, 3.5, 0.03, FS_WHITE, 0, 0, s * 0.75);
    for (const x of [-4, -1.6]) { b.box(x, 2.8, z * (D + 0.03), 1.0, 0.9, 0.04, FS_WHITE); b.box(x, 2.8, z * (D + 0.05), 0.8, 0.7, 0.03, FS_GLASS); }
  }
  // The cupola on the ridge: louvred, with its own pyramid roof and a weathervane.
  b.box(0, 8.1, 0, 1.2, 0.9, 1.2, FS_WHITE);
  for (const s of [-1, 1]) { b.box(s * 0.61, 8.1, 0, 0.02, 0.55, 0.8, FS_GLASS); b.box(0, 8.1, s * 0.61, 0.8, 0.55, 0.02, FS_GLASS); }
  b.cone(0, 8.9, 0, 1.0, 0.75, FS_ROOF, 4, 0, Math.PI / 4); b.cyl(0, 9.5, 0, 0.025, 0.6, 0x2a2a2e, 4); b.box(0.12, 9.7, 0, 0.4, 0.06, 0.02, 0x2a2a2e);
}

// The silo: a concrete stave silo 2.1 m round and 13 m tall, steel hoops round it, a metal dome,
// and a chute down its side toward the barn.
const FS_DOME = [[1, 0], [0.93, 0.35], [0.72, 0.7], [0.4, 0.93], [0, 1]] as const;
function fsSilo(b: Batch) {
  b.cyl(0, 6.5, 0, 2.1, 13, 0xc8c3b6, 16);
  for (let y = 0.8; y < 12.6; y += 1.1) b.tubeSeg(0, y, 0, 2.14, 0.1, 0x7a7f86, 16);
  b.lathe("fsDome", FS_DOME, 0, 13, 0, 2.16, 1.7, 0x9aa3ab, 16);
  b.cyl(0, 14.85, 0, 0.3, 0.3, 0x7a7f86, 8);
  b.box(-2.3, 7.2, 0, 0.55, 12.6, 0.7, 0x8a9096); b.box(-2.3, 13.6, 0, 0.7, 0.3, 0.85, 0x7a7f86);
}

// The machine shed: 8 m along, 6 m deep, open along its front (+z) on posts, its siding in
// corrugated strips (metal, or boards before the motor age), a lean-to roof falling to the back,
// and dark inside.
function fsShed(b: Batch, period: boolean) {
  const sid = period ? [0x8a7a5e, 0x7a6c52] : [0x8a9aa6, 0x7c8b96], roof = period ? 0x5a5048 : 0x6a737c;
  b.box(0, 1.9, -0.1, 7.7, 3.8, 5.6, 0x2a2826);   // the dark inside
  for (let x = -3.85; x < 3.9; x += 0.35) b.box(x + 0.175, 1.8, -3, 0.35, 3.6, 0.06, sid[Math.round((x + 4) / 0.35) % 2]);
  for (const x of [-1, 1]) for (let z = -2.85; z < 2.9; z += 0.35) b.box(x * 4, 2.0 - z * 0.08, z + 0.175, 0.06, 4.0 - z * 0.16, 0.35, sid[Math.round((z + 3) / 0.35) % 2]);
  for (const x of [-3.9, -1.3, 1.3, 3.9]) b.box(x, 2.15, 3, 0.18, 4.3, 0.18, 0x6a5a48);
  b.box(0, 4.3, 3, 8.1, 0.25, 0.2, 0x6a5a48);
  b.boxR(0, 3.95, 0, 8.6, 0.12, 6.6, roof, -0.16, 0, 0);
}

// A round bale lying on its side, its axis across its own frame (z), `r` round and `len` long:
// its sides in bands of straw round it, its ends in the rings of its roll.
function fsBale(b: Batch, r: number, len: number, seed: number) {
  const seg = 12, bands = 5;
  const P = (a: number, rr: number, z: number): FsV => [Math.cos(a) * rr, r + Math.sin(a) * rr, z];
  for (let j = 0; j < bands; j++) for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, z0 = -len / 2 + (len * j) / bands, z1 = z0 + len / bands, am = (a0 + a1) / 2;
    fsQuad(b, P(a0, r, z0), P(a1, r, z0), P(a1, r, z1), P(a0, r, z1), fsHay(FS_HAY, j, k >> 1, seed), [Math.cos(am), Math.sin(am), 0]);
  }
  // (Each end in rings, light and dark by turns, their sectors' shades jittered: the roll.)
  const rings = [0, 0.3, 0.55, 0.8, 1];
  for (const s of [-1, 1]) for (let q = 0; q + 1 < rings.length; q++) for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, z = s * len / 2;
    const c = fsHay(q % 2 ? [0xc0a048, 0xb8984a, 0xc9a94e] : [0xdcc070, 0xd6b85a, 0xe2c97a], q + s * 5, k >> 2, seed);
    fsQuad(b, P(a0, r * rings[q], z), P(a0, r * rings[q + 1], z), P(a1, r * rings[q + 1], z), P(a1, r * rings[q], z), c, [0, 0, s]);
  }
}
// A haystack (before the motor age): a squat cylinder rising to a domed top, in bands of straw.
const FS_STACK_P: [number, number][] = [[1.5, 0], [1.6, 0.9], [1.55, 1.8], [1.2, 2.7], [0.6, 3.35], [0, 3.6]];
function fsHaystack(b: Batch, seed: number) {
  const seg = 12;
  for (let j = 0; j + 1 < FS_STACK_P.length; j++) for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, [r0, y0] = FS_STACK_P[j], [r1, y1] = FS_STACK_P[j + 1], am = (a0 + a1) / 2;
    const P = (a: number, rr: number, y: number): FsV => [Math.cos(a) * rr, y, Math.sin(a) * rr];
    const A = P(a0, r0, y0), B = P(a1, r0, y0), C = P(a1, r1, y1), Dd = P(a0, r1, y1), c = fsHay(FS_STACK, j, k >> 1, seed);
    if (r1 > 0) fsQuad(b, A, B, C, Dd, c, [Math.cos(am), 0.5, Math.sin(am)]);
    else b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], c, [Math.cos(am), 1, Math.sin(am)]);
  }
}

const fsModels = new Map<string, BatchModel>();
function fsModel(key: string, build: (b: Batch) => void): BatchModel {
  let m = fsModels.get(key);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; build(t); BATCH.dry = dry;
    m = t.take(); fsModels.set(key, m);
  }
  return m;
}
// A round bale at (x, z) on the ground under b's dy, its axis turned `yaw` (`r` round, `len` long);
// seed picks one of a few bales' straw.
export function hayBale(b: Batch, x: number, z: number, yaw: number, seed: number, r = 0.7, len = 1.2) {
  const s = Math.abs(Math.floor(seed)) % 4;
  b.stamp(fsModel(`bale/${r}/${len}/${s}`, (t) => fsBale(t, r, len, s)), x, 0, z, yaw, 0xffffff, false);
}
// The farmstead at (x, z), its frame turned `h` (+x along the road), on the ground under b's dy:
// the barn at its middle, the silo beside it, the shed (most farms have one) behind, and four bales
// (or two haystacks, `period`) out in front. `rnd` places them.
export function farmstead(b: Batch, x: number, z: number, h: number, rnd: () => number, period = false) {
  const c = Math.cos(h), sn = Math.sin(h);
  const at = (a: number, n: number): [number, number] => [x + c * a + sn * n, z - sn * a + c * n];
  b.stamp(fsModel("barn", fsBarn), x, 0, z, h, 0xffffff, false);
  if (!period) { const [sx, sz] = at(9.4, 1.5); b.stamp(fsModel("silo", fsSilo), sx, 0, sz, h, 0xffffff, false); }
  if (rnd() < 0.7) { const [sx, sz] = at(-14, -4); b.stamp(fsModel(period ? "shedOld" : "shed", (t) => fsShed(t, period)), sx, 0, sz, h, 0xffffff, false); }
  for (let k = 0; k < 4; k++) {
    const [bx, bz] = at(-4 + k * 3.2, 10 + rnd() * 6);
    if (period) { if (k % 2 === 0) b.stamp(fsModel(`stack/${k}`, (t) => fsHaystack(t, k)), bx, 0, bz, h + k, 0xffffff, false); }
    else hayBale(b, bx, bz, h + Math.PI / 2 + (k - 1.5) * 0.15, k);
  }
}
