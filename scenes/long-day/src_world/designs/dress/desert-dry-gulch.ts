// Dry Gulch's own drawing (docs/long-day-cities.md, "A city's own dressing"): what tools/streetledges.ts hangs on its
// fronts, its streetlight, its three kinds of landmark and its works' trim. Every top-level name starts with "dgu",
// "DGU" or "Dgu", since the build joins all modules in one scope.
//
// It is all timber and iron. dguBeam draws a squared timber between two points, and dguStrap a flat one that is seen from
// both sides, which costs half as much. After dark the light is an oil lamp's: amber lamps, and paint that shines
// in its own colour where a lamp hangs over it.
import type { CityDress } from "../../../src/citydress.ts";
import type { CityMark } from "../../../src/citymovers.ts";
import { shade } from "../../../src/colour.ts";
import type { Batch } from "../../../src/geom.ts";
import { BAY } from "../../../src/facade.ts";
import { CURB_H } from "../../../src/grid.ts";
import { hash2 } from "../../../src/rng.ts";
import { drawHillHouse } from "../../../src/designs.ts";
import { DGU_BOARDS, DGU_MARKS, DGU_SIGNS } from "../../../src/city-desert/dry-gulch-look.ts";
import type { DguP } from "../../../src/city-desert/dry-gulch-dress.ts";
import { dguAdd } from "../../../src/city-desert/dry-gulch-dress.ts";

const DGU = { timber: 0x6e5644, dark: 0x4c3a2e, silver: 0x95836c, iron: 0x2e2a28, sheet: 0x969c98, amber: 0xffb860, cream: 0xf2dcaa, gold: 0xe0a83c, red: 0x9c3a28, stone: 0x9a7a5c };
const DGU_RUST = [0xa0532f, 0xb4683c, 0x8a4429, 0xa95d36];
const DGU_LIT = -6;   // the aux tag of a face that shines in its own colour after dark

// ---- shapes ---------------------------------------------------------------------------------------
const dguCross = (a: DguP, b: DguP): DguP => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dguUnit = (a: DguP): DguP => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dguMix = (a: DguP, b: DguP, k: number): DguP => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// A squared timber from p to q, `t` thick: its four long sides, since its ends are in the ground or in other timbers.
function dguBeam(b: Batch, p: DguP, q: DguP, t: number, c: number, tag = -1) {
  const d = dguUnit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), e = dguUnit(dguCross(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d)), f = dguCross(d, e), h = t / 2;
  const at = (o: DguP, k: number) => dguAdd(dguAdd(o, e, k === 0 || k === 3 ? h : -h), f, k < 2 ? h : -h);
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; b.quad(at(p, k), at(p, n), at(q, n), at(q, k), k % 2 ? c : shade(c, 0.92), tag); }
}
// A flat timber from p to q, `t` wide, in the plane whose normal is n: two faces, back to back. `o` m out of the plane, it crosses another without lying in it.
function dguStrap(b: Batch, p: DguP, q: DguP, n: DguP, t: number, c: number, o = 0) {
  const w = dguCross(n, dguUnit([q[0] - p[0], q[1] - p[1], q[2] - p[2]])), h = t / 2;
  for (const k of [1, -1]) { const at = (P: DguP, e: number) => dguAdd(dguAdd(P, w, e * k * h), n, o + k * 0.04); b.quad(at(p, -1), at(q, -1), at(q, 1), at(p, 1), k > 0 ? c : shade(c, 0.9), -1); }
}
// A board on a wall that faces local -z: its front, its two ends, its top and its foot.
function dguSlab(s: Batch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, tag = -1) {
  s.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, tag); s.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, -1); s.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, -1);
  s.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, -1); s.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, -1);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a board 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second,
// 2 the third and 3 the board's own. A piece of six numbers is a bar from one point to another with its width,
// and one of nine is a quad's corners, anticlockwise.
const dguRing = (x: number, y: number, r: number, n: number, t: number, c: number) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 6.2832, e = (i + 1.5) / n * 6.2832; return [c, x + r * Math.cos(a), y + r * Math.sin(a), x + r * Math.cos(e), y + r * Math.sin(e), t]; });
const dguBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const DGU_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a pick and a shovel, crossed
  [[1, 0.8, 0.12, 0.38, 0.64, 0.08], [1, 0.2, 0.12, 0.72, 0.8, 0.08], [0, 0.26, 0.54, 0.5, 0.73, 0.32, 0.95, 0.08, 0.78], [0, 0.48, 0.93, 0.73, 0.82, 0.11], [0, 0.73, 0.82, 0.92, 0.56, 0.11]],
  // a barrel
  [[1, 0.3, 0.1, 0.7, 0.1, 0.8, 0.5, 0.2, 0.5], [1, 0.2, 0.5, 0.8, 0.5, 0.7, 0.9, 0.3, 0.9], dguBox(0, 0.23, 0.24, 0.77, 0.32), dguBox(0, 0.23, 0.68, 0.77, 0.76)],
  // a boot
  [[1, 0.32, 0.2, 0.9, 0.2, 0.84, 0.4, 0.32, 0.5], [1, 0.32, 0.4, 0.6, 0.4, 0.64, 0.92, 0.28, 0.92], dguBox(0, 0.27, 0.8, 0.65, 0.92), dguBox(0, 0.32, 0.08, 0.5, 0.2), dguBox(0, 0.58, 0.12, 0.92, 0.2)],
  // a horseshoe
  [[0, 0.3, 0.14, 0.2, 0.5, 0.14], [0, 0.2, 0.5, 0.33, 0.8, 0.14], [0, 0.33, 0.8, 0.67, 0.8, 0.14], [0, 0.67, 0.8, 0.8, 0.5, 0.14], [0, 0.8, 0.5, 0.7, 0.14, 0.14]],
  // a mug
  [dguBox(1, 0.18, 0.12, 0.62, 0.74), [0, 0.12, 0.7, 0.68, 0.7, 0.6, 0.92, 0.2, 0.92], [1, 0.64, 0.6, 0.84, 0.6, 0.09], [1, 0.84, 0.6, 0.84, 0.3, 0.09], [1, 0.84, 0.3, 0.64, 0.3, 0.09]],
  // a key
  [...dguRing(0.27, 0.5, 0.17, 6, 0.09, 0), [0, 0.42, 0.5, 0.92, 0.5, 0.1], [0, 0.74, 0.48, 0.74, 0.28, 0.09], [0, 0.88, 0.48, 0.88, 0.24, 0.09]],
  // an anvil
  [[0, 0.3, 0.56, 0.9, 0.56, 0.9, 0.8, 0.3, 0.8], [0, 0.05, 0.74, 0.3, 0.56, 0.3, 0.8, 0.05, 0.8], [0, 0.44, 0.3, 0.72, 0.3, 0.66, 0.56, 0.5, 0.56], [0, 0.26, 0.14, 0.88, 0.14, 0.78, 0.32, 0.36, 0.32]],
  // a hat
  [[1, 0.04, 0.32, 0.96, 0.32, 0.88, 0.45, 0.12, 0.45], [1, 0.27, 0.44, 0.73, 0.44, 0.66, 0.82, 0.32, 0.82], [2, 0.27, 0.45, 0.73, 0.45, 0.72, 0.55, 0.28, 0.55]],
  // a pair of scissors
  [[0, 0.36, 0.36, 0.74, 0.94, 0.1], [0, 0.64, 0.36, 0.26, 0.94, 0.1], [2, 0.3, 0.05, 0.47, 0.22, 0.3, 0.39, 0.13, 0.22], [2, 0.7, 0.05, 0.87, 0.22, 0.7, 0.39, 0.53, 0.22], [3, 0.3, 0.14, 0.38, 0.22, 0.3, 0.3, 0.22, 0.22], [3, 0.7, 0.14, 0.78, 0.22, 0.7, 0.3, 0.62, 0.22]],
  // a wagon wheel
  [...dguRing(0.5, 0.5, 0.39, 8, 0.1, 0), [1, 0.5, 0.12, 0.5, 0.88, 0.07], [1, 0.12, 0.5, 0.88, 0.5, 0.07], [1, 0.24, 0.24, 0.76, 0.76, 0.07], [1, 0.24, 0.76, 0.76, 0.24, 0.07], dguBox(0, 0.41, 0.41, 0.59, 0.59)],
  // a star
  Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + i * 1.25664, P = (e: number, r: number) => [0.5 + r * Math.cos(e), 0.48 + r * Math.sin(e)]; return [i % 2, 0.5, 0.48, ...P(a - 0.62832, 0.19), ...P(a, 0.47), ...P(a + 0.62832, 0.19)]; }),
  // a coffee pot
  [[1, 0.24, 0.12, 0.72, 0.12, 0.62, 0.7, 0.34, 0.7], [1, 0.32, 0.4, 0.1, 0.68, 0.1], [0, 0.66, 0.62, 0.88, 0.58, 0.08], [0, 0.88, 0.58, 0.8, 0.26, 0.08], [0, 0.32, 0.7, 0.64, 0.7, 0.54, 0.84, 0.42, 0.84]],
];
// The paints on a board: pale ones on a dark board, and dark ones on a pale board.
const dguPaints = (c: number) => { const dark = ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 125; return dark ? [DGU.cream, DGU.gold, 0xd8593c, c] : [0x33261e, 0x7a2f24, 0x2f4f4a, c]; };
// An emblem on a board: P gives the point u across, v up and d out of it (0 to 1, and m).
function dguEmblem(s: Batch, P: (u: number, v: number, d: number) => DguP, k: number, paints: number[]) {
  DGU_EMBLEMS[k].forEach((e, n) => {
    const d = 0.02 + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) { s.quad(P(e[1], e[2], d), P(e[3], e[4], d), P(e[5], e[6], d), P(e[7], e[8], d), c, DGU_LIT); return; }
    const [, x0, y0, x1, y1, t] = e, l = Math.hypot(x1 - x0, y1 - y0), a = (x1 - x0) / l * t / 2, b = (y1 - y0) / l * t / 2;
    s.quad(P(x0 + b - a * 0.4, y0 - a - b * 0.4, d), P(x1 + b + a * 0.4, y1 - a + b * 0.4, d), P(x1 - b + a * 0.4, y1 + a + b * 0.4, d), P(x0 - b - a * 0.4, y0 + a - b * 0.4, d), c, DGU_LIT);
  });
}
const dguBoardOf = (v: number) => DGU_BOARDS[Math.floor(v / DGU_SIGNS) % DGU_BOARDS.length];

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// An oil lantern, its middle at (x, y, z) and `k` times 0.5 m tall: a flared glass under a cap, on an iron foot unless it stands on a bracket.
function dguOil(s: Batch, x: number, y: number, z: number, k = 1, foot = true) {
  s.aux.set(0, 0, DGU_LIT); s.lathe("dguGlass", [[0.7, 0], [1, 1]], x, y - 0.16 * k, z, 0.17 * k, 0.32 * k, DGU.amber, 4); s.aux.set(0, 0, -1);
  s.cone(x, y + 0.26 * k, z, 0.27 * k, 0.2 * k, DGU.iron, 4); if (foot) s.box(x, y - 0.19 * k, z, 0.22 * k, 0.06 * k, 0.22 * k, DGU.iron);
}
// A hooded lamp over a sign, on an arm from the wall at z1.
function dguHood(s: Batch, x: number, y: number, z0: number, z1: number) {
  s.boxFaces(3, x, y + 0.13, (z0 + z1) / 2, 0.05, 0.05, z1 - z0, DGU.iron);
  s.cone(x, y + 0.1, z0, 0.26, 0.2, DGU.iron, 4);
  s.quad([x + 0.15, y - 0.012, z0 - 0.15], [x + 0.15, y - 0.012, z0 + 0.15], [x - 0.15, y - 0.012, z0 + 0.15], [x - 0.15, y - 0.012, z0 - 0.15], DGU.amber, DGU_LIT);
}
// The pieces of a dguFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type DguHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A long painted board: an emblem at each end, and between them a line of carved letters over a thin rule.
const dguSign: DguHung = (s, w, a, e, y0, y1, o, v) => {
  const h = y1 - y0, c = dguBoardOf(v), paints = dguPaints(c), z = -o - 0.1, cut = hash2(v, Math.round(a * 100), 3, 5) < 0.5 ? h * 0.2 : 0;
  const X = (u: number) => w / 2 - u, flat = (u0: number, u1: number, v0: number, v1: number, d: number, col: number) => s.quad([X(u0), y0 + v0 * h, z - d], [X(u1), y0 + v0 * h, z - d], [X(u1), y0 + v1 * h, z - d], [X(u0), y0 + v1 * h, z - d], col, DGU_LIT);
  dguSlab(s, X(e - cut), X(a + cut), y0, y1, z, -o, shade(c, 0.62), DGU_LIT); flat(a + cut + 0.06, e - cut - 0.06, 0.08, 0.92, 0.012, c);
  // (Half the boards have stepped ends.)
  if (cut) for (const k of [-1, 1]) {
    const p = k < 0 ? a : e - cut, x = X(k < 0 ? a : e), lo = y0 + h * 0.22, hi = y1 - h * 0.22, zf = z + 0.03, c1 = shade(paints[1], 0.75);
    s.quad([X(p), lo, zf], [X(p + cut), lo, zf], [X(p + cut), hi, zf], [X(p), hi, zf], c1, -1);
    s.quad([x, lo, k > 0 ? zf : -o], [x, lo, k > 0 ? -o : zf], [x, hi, k > 0 ? -o : zf], [x, hi, k > 0 ? zf : -o], c1, -1);
  }
  const m = h * 0.46, L = a + cut + 0.12, R = e - cut - 0.12, u0 = L + m * 2 + 0.16, u1 = R - m * 2 - 0.16;
  const fine = s.mark();
  for (const p of [L + m, R - m]) dguEmblem(s, (u, q, d) => [X(p + (u - 0.5) * h * 0.86), y0 + h * (0.07 + q * 0.86), z - d], v % DGU_SIGNS, paints);
  // (The letters are plain bars of two widths, a tall one at the head of each word.)
  const l = h * 0.17, step = l + h * 0.07, N = Math.floor((u1 - u0 + h * 0.07) / step), at = (u0 + u1 - N * step + h * 0.07) / 2;
  for (let i = 0, word = 0; i < N; i++, word++) {
    if (word > 2 && i < N - 2 && (word > 5 || hash2(v, i, 4, 7) < 0.4)) { word = -1; continue; }
    flat(at + i * step, at + i * step + l * (word && hash2(i, v, 9, 1) < 0.35 ? 0.55 : 1), 0.42, word ? 0.66 : 0.76, 0.024, paints[0]);
  }
  flat(u0 + (u1 - u0) * 0.12, u1 - (u1 - u0) * 0.12, 0.28, 0.34, 0.024, paints[1]);
  if (hash2(v, Math.round(e * 100), 1, 8) < 0.55) dguHood(s, X((a + e) / 2), y1 + 0.06, z - 0.32, -o);
  s.fineFrom(fine);
};
// A shingle that hangs from an iron bracket over the pavement, its emblem on both sides and a small lamp over it.
// Its outline is by its number: a board with cut corners, a round one or a shield.
const DGU_SHINGLES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0.14], [0.14, 0], [0.86, 0], [1, 0.14], [1, 1], [0, 1]],
  [[0, 0.3], [0.3, 0], [0.7, 0], [1, 0.3], [1, 0.7], [0.7, 1], [0.3, 1], [0, 0.7]],
  [[0, 0.36], [0.5, 0], [1, 0.36], [1, 1], [0.5, 1], [0, 1]],
];
const dguShingle: DguHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a, h = y1 - y0, c = dguBoardOf(v), paints = dguPaints(c), z0 = -o - 0.14, z1 = z0 - h, S = DGU_SHINGLES[v % 3];
  const P = (k: number, u: number, q: number, d: number): DguP => [x + k * (0.05 + d), y0 + q * h, k < 0 ? z1 + u * h : z0 - u * h];
  for (const k of [-1, 1]) {
    const E = (p: readonly [number, number], d: number, m = 1) => P(k, 0.5 + (p[0] - 0.5) * m, 0.5 + (p[1] - 0.5) * m, d);
    // (A fan of quads fills the outline, and a smaller one on it leaves a painted edge.)
    for (const [d, m, col] of [[0, 1, paints[1]], [0.01, 0.88, c]]) for (let i = 1; i + 1 < S.length; i += 2) s.quad(E(S[0], d, m), E(S[i], d, m), E(S[i + 1], d, m), E(S[i + 2], d, m), col, DGU_LIT);
  }
  S.forEach((p, i) => { const q = S[(i + 1) % S.length], at = (e: readonly [number, number], k: number): DguP => [x + k * 0.05, y0 + e[1] * h, z0 - e[0] * h]; s.quad(at(p, -1), at(p, 1), at(q, 1), at(q, -1), DGU.dark, -1); });
  const y = y1 + 0.14;
  s.boxFaces(43, x, y, (z1 - 0.1 - o) / 2, 0.06, 0.06, -o - z1 + 0.1, DGU.iron);
  const fine = s.mark();
  for (const k of [-1, 1]) dguEmblem(s, (u, q, d) => P(k, 0.14 + u * 0.72, 0.16 + q * 0.72, d + 0.002), v % DGU_SIGNS, paints);
  for (const z of [z0 - h * 0.25, z1 + h * 0.25]) s.boxFaces(3, x, y - 0.07, z, 0.035, 0.15, 0.035, DGU.iron);
  dguOil(s, x, y + 0.16, (z0 + z1) / 2, 0.6, false);
  s.fineFrom(fine);
};
// An oil lantern by a door, hung from an iron hook.
const dguLantern: DguHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.3;
  s.boxFaces(43, x, y0 + 0.46, (z - 0.05 - o) / 2, 0.05, 0.05, -o - z + 0.05, DGU.iron); s.boxFaces(35, x, y0 + 0.36, -o - 0.02, 0.14, 0.4, 0.04, DGU.iron);
  dguOil(s, x, y0 + 0.04, z, 1.05);
};
const DGU_HUNG: readonly (DguHung | null)[] = [null, dguSign, dguShingle, dguLantern];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles, so what shines after dark is in `lights`, a little proud of what it lies on. The feet go
// 3 m into the ground for a slope.
const DGU_DEEP = -3;
// A lamp on a landmark: its iron by day, and its flame after dark.
const DGU_LITS: DguP[][] = [
  [[0, 19.9, -5.5], [0, 4.5, 0.66]],
  [[-3.05, 8.1, -3.05], [3.05, 8.1, 3.05]],
  [[-3.92, 4.4, -8.3], [10.4, 3.9, 0.36], [-5.4, 14, 4]],
];
function dguLamps(b: Batch, kind: number, lit: boolean) {
  for (const [x, y, z] of DGU_LITS[kind]) if (lit) b.box(x, y, z, 0.6, 0.62, 0.6, 0xffc070); else { b.cone(x, y + 0.5, z, 0.62, 0.45, DGU.iron, 5); b.box(x, y, z, 0.5, 0.56, 0.5, DGU.gold); }
}
// A wheel in the plane across x, its rim and its spokes. With `d`, it is the rim alone, d m proud, as lamps light it after dark.
function dguWheel(b: Batch, x: number, y: number, z: number, r: number, c: number, d = 0) {
  const n = 10, P = (i: number, R: number, k: number): DguP => { const a = i / n * Math.PI * 2; return [x + k * (0.16 + d), y + R * Math.cos(a), z + R * Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    b.quad(P(i, r - 0.42, 1), P(i, r + d, 1), P(i + 1, r + d, 1), P(i + 1, r - 0.42, 1), c, -1); b.quad(P(i + 1, r - 0.42, -1), P(i + 1, r + d, -1), P(i, r + d, -1), P(i, r - 0.42, -1), c, -1);
    b.quad(P(i, r + d, -1), P(i + 1, r + d, -1), P(i + 1, r + d, 1), P(i, r + d, 1), shade(c, 1.15), -1);
  }
  if (!d) for (let i = 0; i < 3; i++) dguStrap(b, P(i * 2, r - 0.3, 0), P(i * 2 + 5, r - 0.3, 0), [1, 0, 0], 0.22, c, i * 0.02 - 0.02);
}
// A headframe over a shaft: a braced timber tower with two wheels on its head, two raking legs that hold it against the
// pull of the ropes, and the hoist house the ropes run to. It is 26 m tall and 13 m square, and its ropes run to +z.
function dguHeadframe(b: Batch) {
  const zc = -3.6, top = 21, half = (y: number) => 2.7 - 1.2 * y / top, at = (i: number, y: number): DguP => [(i === 0 || i === 3 ? -1 : 1) * half(y), y, zc + (i < 2 ? -1 : 1) * half(y)];
  const face: DguP[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], L = [1.2, 8.4, 15, top];
  b.box(0, (1.2 + DGU_DEEP) / 2, zc, 5.8, 1.2 - DGU_DEEP, 5.6, DGU.stone);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4; dguBeam(b, at(i, 1), at(i, top), 0.52, DGU.timber);
    for (let k = 0; k < 3; k++) {
      dguStrap(b, at(i, L[k + 1]), at(j, L[k + 1]), face[i], 0.42, DGU.silver, 0.24);
      dguStrap(b, at(i, L[k]), at(j, L[k + 1]), face[i], 0.3, DGU.silver); dguStrap(b, at(j, L[k]), at(i, L[k + 1]), face[i], 0.3, DGU.timber, 0.1);
    }
  }
  const foot = (k: number): DguP => [k * 4.6, DGU_DEEP, 6.1], head = (k: number): DguP => [k * 1.6, top - 0.6, zc + 1.3], m = (y: number) => (y - DGU_DEEP) / (top - 0.6 - DGU_DEEP);
  for (const k of [-1, 1]) dguBeam(b, foot(k), head(k), 0.62, DGU.dark);
  for (const y of [9.6, 15.4]) dguBeam(b, dguMix(foot(-1), head(-1), m(y)), dguMix(foot(1), head(1), m(y)), 0.36, DGU.silver);
  // (The head: a deck, two beams that carry the axle, and the wheels.)
  b.box(0, top + 0.15, zc, 4.4, 0.36, 4.6, DGU.dark);
  for (const k of [-1, 1]) { dguBeam(b, [k * 1.75, top + 0.3, zc - 1.7], [k * 1.75, 23.6, zc], 0.32, DGU.timber); dguBeam(b, [k * 1.75, top + 0.3, zc + 1.7], [k * 1.75, 23.6, zc], 0.32, DGU.timber); dguWheel(b, k * 0.8, 23.5, zc, 2.5, k < 0 ? DGU.red : 0x7f3226); }
  dguBeam(b, [-2, 23.5, zc], [2, 23.5, zc], 0.26, DGU.iron);
  // (The hoist house under the raking legs, its door to -z and its roof falling to +z.)
  const w = 3.1, z0 = 1, z1 = 6.2, P = (x: number, y: number, z: number): DguP => [x, y, z], c = DGU_RUST;
  b.quad(P(w, DGU_DEEP, z0), P(-w, DGU_DEEP, z0), P(-w, 5.4, z0), P(w, 5.4, z0), c[0], -1); b.quad(P(-w, DGU_DEEP, z1), P(w, DGU_DEEP, z1), P(w, 3.6, z1), P(-w, 3.6, z1), c[2], -1);
  b.quad(P(-w, DGU_DEEP, z0), P(-w, DGU_DEEP, z1), P(-w, 3.6, z1), P(-w, 5.4, z0), c[1], -1); b.quad(P(w, DGU_DEEP, z1), P(w, DGU_DEEP, z0), P(w, 5.4, z0), P(w, 3.6, z1), c[1], -1);
  b.boxR(0, 4.62, (z0 + z1) / 2, w * 2 + 0.7, 0.22, 6.1, DGU.sheet, 0.333, 0, 0);
  for (const k of [-1, 1]) dguStrap(b, [k * 0.8, 23.5 + 2.4, zc + 0.6], [k * 0.8, 5.1, 2.2], [1, 0, 0], 0.12, DGU.iron);
  dguGlass(b, 0);
}
// The water tower's star, on a board on each of two sides, `d` m proud: it is drawn once more after dark, lit from its lamps.
function dguStar(b: Batch, d0: number, board: number) {
  for (const k of [-1, 1]) {
    const e = (u: number, q: number, d: number): DguP => [k * (u - 0.5) * 2.7, 10.95 + q * 2.5, k * (3.12 + d0 + d)];
    b.quad(e(0, 0, 0), e(1, 0, 0), e(1, 1, 0), e(0, 1, 0), board, -1);
    dguEmblem(b, (u, q, d) => e(u, q, d * 2), 10, [DGU.cream, DGU.gold, DGU.gold, board]);
  }
}
// A round tank of staves on braced legs under a cone of a roof, 19 m tall and 7 m square.
function dguTower(b: Batch) {
  const n = 12, r = 3, y0 = 9.2, y1 = 15.2, H = 0.6, half = (y: number) => 3.25 - 0.95 * y / y0, at = (i: number, y: number): DguP => [(i === 0 || i === 3 ? -1 : 1) * half(y), y, (i < 2 ? -1 : 1) * half(y)];
  const face: DguP[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], L = [0.3, 4.6, 8.6];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4; dguBeam(b, at(i, DGU_DEEP), at(i, 8.8), 0.46, DGU.timber);
    for (let k = 0; k < 2; k++) { dguBeam(b, at(i, L[k + 1]), at(j, L[k + 1]), 0.32, DGU.dark); dguStrap(b, at(i, L[k]), at(j, L[k + 1]), face[i], 0.24, DGU.silver); dguStrap(b, at(j, L[k]), at(i, L[k + 1]), face[i], 0.24, DGU.silver, 0.1); }
  }
  b.box(0, y0 - 0.22, 0, 6.6, 0.4, 6.6, DGU.dark); b.tubeSeg(0, 4, 0, 0.28, 10, DGU.iron, 6);
  const P = (i: number, R: number, y: number): DguP => [R * Math.cos(i / n * 6.28319), y, R * Math.sin(i / n * 6.28319)];
  const band = (a: number, e: number, R: number, col: (i: number) => number) => { for (let i = 0; i < n; i++) b.quad(P(i + 1, R, a), P(i, R, a), P(i, R, e), P(i + 1, R, e), col(i), -1); };
  band(y0, 11, r, (i) => [0xa08a70, 0x8c765e, 0x967f66][i % 3]); band(11, 13.4, r + 0.05, () => DGU.red); band(13.4, y1, r, (i) => [0xa08a70, 0x8c765e, 0x967f66][(i + 1) % 3]);
  for (const y of [10, 14.3]) band(y, y + 0.16, r + 0.07, () => DGU.iron);
  // (A painted star on two sides, and a ladder up a third.)
  dguStar(b, 0, DGU.dark);
  for (const k of [-1, 1]) dguStrap(b, [r + 0.4, 9, k * 0.3], [r + 0.4, y1, k * 0.3], [1, 0, 0], 0.1, DGU.iron);
  b.cone(0, y1 + 1.5 + H / 4, 0, r + 0.55, 3.2, DGU_RUST[0], n); b.cyl(0, 18.7, 0, 0.14, 0.7, DGU.iron, 4);
}
// The mine's mill: four sheds that climb to +z under one-way roofs, the lowest on a trestle, and a covered conveyor that
// climbs on bents of its own to the highest. It is 24 m wide, 16 m deep and 18 m tall.
const DGU_MILL: readonly (readonly [x0: number, x1: number, z0: number, z1: number, foot: number, front: number, back: number])[] = [
  [-12, 8.2, -8, -3.6, 2.4, 5.4, 6.9], [-11.4, 5, -3.6, 0.4, 5.8, 9.2, 10.6], [-10.6, 2.4, 0.4, 4.3, 9.6, 12.4, 13.7], [-9.8, -1, 4.3, 7.8, 12.8, 15, 16.2],
];
function dguMill(b: Batch) {
  const sheet = (i: number, k: number) => hash2(i, k, 4, 8) < 0.2 ? shade(DGU.sheet, 0.86 + 0.2 * hash2(k, i, 1, 1)) : DGU_RUST[Math.floor(hash2(i, k, 2, 2) * 4)];
  DGU_MILL.forEach(([x0, x1, z0, z1, foot, front, back], t) => {
    const n = Math.round((x1 - x0) / 2.7), w = (x1 - x0) / n, back0 = DGU_DEEP;
    for (let i = 0; i < n; i++) b.quad([x0 + (i + 1) * w, foot, z0], [x0 + i * w, foot, z0], [x0 + i * w, front, z0], [x0 + (i + 1) * w, front, z0], sheet(i, t), -1);
    const low = t ? back0 : foot;
    b.quad([x0, low, z0], [x0, low, z1], [x0, back, z1], [x0, front, z0], sheet(20, t), -1); b.quad([x1, low, z1], [x1, low, z0], [x1, front, z0], [x1, back, z1], sheet(21, t), -1);
    if (t === 3) for (let i = 0; i < n; i++) b.quad([x0 + i * w, low, z1], [x0 + (i + 1) * w, low, z1], [x0 + (i + 1) * w, back, z1], [x0 + i * w, back, z1], sheet(i, 7), -1);
    else b.quad([DGU_MILL[t + 1][1], low, z1], [x1, low, z1], [x1, back, z1], [DGU_MILL[t + 1][1], back, z1], DGU_RUST[2], -1);
    const a = Math.atan2(back - front, z1 - z0), l = Math.hypot(back - front, z1 - z0);
    b.boxR((x0 + x1) / 2, (front + back) / 2 + 0.12, (z0 + z1) / 2 - 0.25, x1 - x0 + 0.7, 0.2, l + 0.5, t % 2 ? DGU.sheet : 0x8a4a30, -a, 0, 0);
  });
  // (The trestle under the lowest shed, with the wall of its cellar set back behind it.)
  b.quad([8, DGU_DEEP, -5.6], [-11.8, DGU_DEEP, -5.6], [-11.8, 2.4, -5.6], [8, 2.4, -5.6], DGU.stone, -1);
  dguBeam(b, [-12.1, 2.35, -7.8], [8.3, 2.35, -7.8], 0.42, DGU.dark);
  for (let i = 0; i < 6; i++) { const x = -11.7 + i * 3.92; dguBeam(b, [x, DGU_DEEP, -7.75], [x, 2.3, -7.75], 0.4, DGU.timber); if (i < 5) dguStrap(b, [x, i % 2 ? 0.1 : 2.2, -7.75], [x + 3.92, i % 2 ? 2.2 : 0.1, -7.75], [0, 0, -1], 0.24, DGU.silver); }
  // (The conveyor, from a loading shed on the ground at its right.)
  const p: DguP = [11, 3.2, 2.2], q: DguP = [-1.4, 15.2, 6], z = (k: number) => dguMix(p, q, k), side = 1.05;
  const C = (k: number, dz: number, dy: number): DguP => { const m = z(k); return [m[0], m[1] + dy, m[2] + dz]; };
  b.quad(C(0, -side, 0), C(1, -side, 0), C(1, -side, 2.1), C(0, -side, 2.1), DGU_RUST[3], -1); b.quad(C(1, side, 0), C(0, side, 0), C(0, side, 2.1), C(1, side, 2.1), DGU_RUST[3], -1);
  b.quad(C(0, -side - 0.25, 2.1), C(1, -side - 0.25, 2.1), C(1, side + 0.25, 2.1), C(0, side + 0.25, 2.1), DGU.sheet, -1); b.quad(C(1, -side, 0), C(0, -side, 0), C(0, side, 0), C(1, side, 0), DGU.dark, -1);
  b.box(10.4, (4.8 + DGU_DEEP) / 2, 2.2, 3, 4.8 - DGU_DEEP, 3.4, DGU_RUST[1]); b.box(10.4, 4.95, 2.2, 3.5, 0.3, 3.9, DGU.sheet);
  for (const k of [0.3, 0.56]) { const m = z(k); for (const e of [-1, 1]) dguBeam(b, [m[0], DGU_DEEP, m[2] + e * 1.7], [m[0], m[1], m[2] + e * 0.8], 0.36, DGU.timber); dguStrap(b, [m[0], 1, m[2] - 1.5], [m[0], m[1] - 0.6, m[2] + 0.9], [1, 0, 0], 0.24, DGU.silver); }
  for (const [x, zz, h] of [[-8.4, 5.6, 18], [-6.9, 5.8, 17.4]]) { b.tubeSeg(x, h - 1.4, zz, 0.34, 2.8, DGU.iron, 6); b.cone(x, h - 0.05, zz, 0.6, 0.4, DGU.iron, 6); }
  dguGlass(b, 2);
}
// The panes of a landmark, dark by day and warm after dark: each is x0, x1, y0, y1 on the plane z, facing -z.
const DGU_PANES: (readonly (readonly [number, number, number, number, number])[])[] = [
  [[-2.5, -1, 2, 3.8, 1], [1, 2.5, 2, 3.8, 1]], [],
  DGU_MILL.flatMap(([x0, x1, z0, , , front]) => { const n = Math.floor((x1 - x0) / 3.6), w = (x1 - x0) / n; return Array.from({ length: n }, (_, i) => [x0 + i * w + 0.6, x0 + (i + 1) * w - 0.6, front - 1.75, front - 0.45, z0] as const); }),
];
function dguGlass(b: Batch, kind: number, lit = false) {
  DGU_PANES[kind].forEach(([x0, x1, y0, y1, z], i) => {
    const q = (g: number, d: number, c: number, a = x0, e = x1) => b.quad([e + g, y0 - g, z - d], [a - g, y0 - g, z - d], [a - g, y1 + g, z - d], [e + g, y1 + g, z - d], c, -1);
    if (!lit) { q(0.14, 0.03, DGU.silver); q(0, 0.06, 0x46525a); }
    else if (hash2(i, kind, 5, 5) < 0.72) for (const [a, e] of [[x0, (x0 + x1) / 2 - 0.07], [(x0 + x1) / 2 + 0.07, x1]]) q(0, 0.1, shade(0xe89a44, 0.8 + 0.3 * hash2(i, 2, kind, 5)), a, e);
  });
}
const DGU_MARK: readonly ((b: Batch) => void)[] = [dguHeadframe, dguTower, dguMill];
const dguMarks = (): CityMark[] => DGU_MARKS.map(([x, z, rot, kind], i) => ({
  name: `${["headframe", "watertower", "mill"][kind]}${i}`, at: [x, z, rot],
  draw(b) { DGU_MARK[kind](b); dguLamps(b, kind, false); },
  lights(b) { dguLamps(b, kind, true); dguGlass(b, kind, true); if (kind === 1) dguStar(b, 0.12, 0x5a2a1c); if (!kind) for (const k of [-1, 1]) dguWheel(b, k * 0.8, 23.5, -3.6, 2.5, 0x5e2616, 0.05); },
}));
export const DGU_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    dguFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); DGU_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  // A works has a cornice of patched sheet iron, one painted board at eye level on the longer side of its door, and on its
  // roof a stovepipe, a roof light or neither.
  trim: {
    lotBuilding(r, _g, s, rnd, t) {
      if (r.use !== "works") return;
      const w = t.x1 - t.x0, bays = Math.max(1, Math.round(w / BAY)), v = Math.floor(rnd() * DGU_SIGNS * DGU_BOARDS.length), n = Math.max(2, Math.min(6, Math.round(w / 4.5)));
      // (Where city.ts DRAW.lotBuilding puts the door.)
      const door = bays > 1 ? t.x0 + w * Math.round(bays / 2) / bays : (t.x0 + t.x1) / 2;
      for (let i = 0; i < n; i++) { const e = 0.02 * (i % 2), k = (w - 0.12) / n, x = t.x0 + 0.06 + i * k; dguSlab(s, x, x + k, t.top - 0.75 - e, t.top + 0.22 + e, t.z0 - 0.12 - e, t.z0 + 0.1, i % 3 === v % 3 ? DGU.sheet : DGU_RUST[(i + v) % 4]); }
      const [a, b] = t.x1 - door > door - t.x0 ? [door + 1.7, t.x1 - 0.8] : [t.x0 + 0.8, door - 1.7], pw = Math.min(4.6, b - a - 0.4);
      if (pw > 2) { const m = (a + b) / 2; dguSign(s, 0, -m - pw / 2, pw / 2 - m, CURB_H + 1.35, CURB_H + 1.35 + pw * 0.24, -t.z0 + 0.02, v); }
      const roof = rnd(), z = (t.z0 + t.z1) / 2;
      if (roof < 0.4) { const x = t.x0 + 1.6; s.tubeSeg(x, t.top + 1.1, z, 0.2, 2.6, DGU.iron, 6); s.cone(x, t.top + 2.55, z, 0.38, 0.3, DGU.iron, 6); }
      else if (roof < 0.75) {
        const x = (t.x0 + t.x1) / 2, k = Math.min(w - 3, 7) / 2, y = t.top;
        s.box(x, y + 0.5, z, k * 2, 1.2, 1.8, DGU_RUST[1]); s.boxR(x, y + 1.24, z, k * 2 + 0.5, 0.14, 2.5, DGU.sheet, -0.14, 0, 0);
        s.quad([x + k - 0.3, y + 0.35, z - 0.93], [x - k + 0.3, y + 0.35, z - 0.93], [x - k + 0.3, y + 0.9, z - 0.93], [x + k - 0.3, y + 0.9, z - 0.93], 0xc89a5c, -5);
      }
    },
  },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope.)
  building(s, R, b, rnd) { drawHillHouse("silverhill", s, R, b, rnd); },
  // A streetlight is a turned timber post with an iron arm and an oil lamp under a tin hood.
  lamp(s, x, z, hx, hz) {
    const a = Math.atan2(x - hx, z - hz), l = Math.hypot(hx - x, hz - z), y = CURB_H;
    s.box(x, y + 0.3, z, 0.42, 0.72, 0.42, DGU.dark, a);
    s.lathe("dguPost", [[1, 0], [0.55, 0.14], [1, 0.5], [0.6, 1]], x, y + 0.64, z, 0.19, 1.5, DGU.silver, 6);
    s.tubeSeg(x, (y + 2.1 + 7.9) / 2, z, 0.115, 5.8 - y, DGU.silver, 6); s.cone(x, 8.1, z, 0.2, 0.5, DGU.dark, 6);
    s.box((x + hx) / 2, 7.68, (z + hz) / 2, 0.07, 0.09, l, DGU.iron, a);
    dguBeam(s, [x, 6.9, z], [x + (hx - x) * 0.5, 7.66, z + (hz - z) * 0.5], 0.06, DGU.iron);
    s.cone(hx, 7.43, hz, 0.56, 0.44, 0x6e3b28, 7);
    s.aux.set(0, 0, DGU_LIT); s.lathe("dguOil", [[0.45, 0], [1, 0.45], [0.7, 1]], hx, 6.84, hz, 0.24, 0.42, DGU.amber, 6); s.aux.set(0, 0, -1);
    s.box(hx, 6.81, hz, 0.24, 0.08, 0.24, DGU.iron);
  },
  marks: dguMarks, markReach: 700,
};
