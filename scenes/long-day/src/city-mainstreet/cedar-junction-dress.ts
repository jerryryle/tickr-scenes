// Cedar Junction's own drawing (docs/long-day-cities.md, "A city's own dressing"): the boards, log posts and platform roofs of
// its works, docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of landmark.
// Every top-level name starts with "cdj", "CDJ" or "Cdj", since the build joins all modules in one scope.
//
// Most of it is drawn through a CdjWall, which gives the point u m to the right and y m up on a wall and d m out of it. A
// roof is drawn through its front wall's, with d below 0.
import type { CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import type { Recipe, Trim } from "../contents.ts";
import { shade } from "../colour.ts";
import { BAY } from "../facade.ts";
import { FACADE, FACADE_KINDS } from "../facadetiles.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { drawHillHouse } from "../designs.ts";
import { CDJ_BOARDS, CDJ_MARKS, CDJ_SIGNS } from "./cedar-junction-look.ts";

type CdjP = readonly [number, number, number];
type CdjWall = (u: number, y: number, d: number) => CdjP;
const CDJ = { log: 0xb98a56, bark: 0x5a4030, cream: 0xf0e6cc, buff: 0xe8dcb8, red: 0xa8382a, green: 0x2f5a4a, ochre: 0xe0a83a, navy: 0x2f4f7a, stone: 0x9a9488, shake: 0x6a4a38, iron: 0x2c2e2e, tin: 0x4a5a50, brass: 0xd0a040, pane: 0x4a6474, glow: 0xf2b458, lamp: 0xffe2a8 };
const CDJ_LIT = -6, CDJ_LAMP = -2, CDJ_SIGNAL = [0xe0402c, 0x38b870, 0xf4a830];   // the aux tags of a face that shines in its own colour after dark, and of a warm lamp; and the railway's lamp colours
const cdjDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 150;
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const cdjWallAt = (x: number, z: number, a: number, r: number): CdjWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function cdjFace(s: Batch, P: CdjWall, q: readonly CdjP[], n: CdjP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const CDJ_OUT: CdjP = [0, 0, 1];
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
const cdjRect = (s: Batch, P: CdjWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
function cdjBar(s: Batch, P: CdjWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
function cdjPic(s: Batch, P: CdjWall, u0: number, u1: number, y0: number, y1: number, d: number, k: CdjCrop, cell: number, n = 1) {
  const a = P(u0, 0, d), b = P(u1, 0, d); s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, k[0], cell + k[1] / 128, n * (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A square beam between two points.
function cdjBeam(b: Batch, p: CdjP, q: CdjP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: CdjP, i: number): CdjP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
function cdjTurned(b: Batch, n: number, x: number, z: number, T: CdjTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): CdjP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o), 1, Math.sin(o)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
const cdjFacet = (n: number, i: number, x: number, z: number, r: number, turn = 0) => cdjWallAt(x, z, turn + (i + 0.5) / n * 2 * Math.PI, r * Math.cos(Math.PI / n));
type CdjTurn = readonly (readonly [y: number, r: number, c: number])[];
type CdjCrop = readonly [tile: number, x0: number, y0: number, x1: number, y1: number];
const CDJ_LIGHTS: CdjCrop = [FACADE.INDUSTRIAL + 3 * FACADE_KINDS, 0, 10, 128, 40];
// A flat thing on a wall whose corners go round (u, y) at the radius r: `n` of them, the first at the angle `a`.
const cdjRing = (n: number, u: number, y: number, r: number, d: number, a = Math.PI / n): CdjP[] => Array.from({ length: n }, (_, i) => [u + r * Math.cos(a + i / n * 2 * Math.PI), y + r * Math.sin(a + i / n * 2 * Math.PI), d] as const);

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is at most six flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and
// 2 the board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's
// corners, anticlockwise.
const cdjBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const CDJ_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // an engine
  [[0, 0.02, 0.26, 0.98, 0.26, 0.98, 0.58, 0.14, 0.58], cdjBox(0, 0.62, 0.56, 0.98, 0.94), [0, 0.2, 0.56, 0.34, 0.56, 0.4, 0.92, 0.14, 0.92], [1, 0.28, 0.04, 0.46, 0.22, 0.28, 0.4, 0.1, 0.22], [1, 0.74, 0, 0.96, 0.22, 0.74, 0.44, 0.52, 0.22]],
  // an axe
  [[1, 0.24, 0.02, 0.62, 0.92, 0.1], [0, 0.4, 0.62, 0.62, 0.52, 0.76, 0.84, 0.54, 0.94], [0, 0.62, 0.52, 0.92, 0.3, 0.99, 0.84, 0.76, 0.84]],
  // a pine
  [[1, 0.5, 0, 0.5, 0.2, 0.13], [0, 0.1, 0.16, 0.9, 0.16, 0.56, 0.52, 0.44, 0.52], [0, 0.2, 0.42, 0.8, 0.42, 0.55, 0.76, 0.45, 0.76], [0, 0.3, 0.66, 0.7, 0.66, 0.52, 0.99, 0.48, 0.99]],
  // a bear
  [[0, 0.1, 0.36, 0.72, 0.36, 0.7, 0.8, 0.2, 0.74], [0, 0.66, 0.44, 0.99, 0.42, 0.9, 0.68, 0.66, 0.8], [0, 0.18, 0.06, 0.2, 0.42, 0.17], [0, 0.6, 0.06, 0.6, 0.42, 0.17], [1, 0.7, 0.72, 0.8, 0.7, 0.8, 0.86, 0.7, 0.86]],
  // an owl
  [[0, 0.32, 0.04, 0.68, 0.04, 0.84, 0.62, 0.16, 0.62], [0, 0.16, 0.6, 0.5, 0.6, 0.5, 0.86, 0.06, 1], [0, 0.5, 0.6, 0.84, 0.6, 0.94, 1, 0.5, 0.86], [1, 0.32, 0.6, 0.47, 0.75, 0.32, 0.9, 0.17, 0.75], [1, 0.68, 0.6, 0.83, 0.75, 0.68, 0.9, 0.53, 0.75], [2, 0.5, 0.42, 0.58, 0.56, 0.5, 0.64, 0.42, 0.56]],
  // a trout
  [[0, 0.02, 0.5, 0.42, 0.24, 0.76, 0.48, 0.4, 0.74], [0, 0.7, 0.48, 0.98, 0.2, 0.9, 0.5, 0.98, 0.8], [1, 0.36, 0.72, 0.58, 0.62, 0.62, 0.86, 0.46, 0.88], [2, 0.18, 0.5, 0.24, 0.56, 0.18, 0.62, 0.12, 0.56]],
  // a stack of pancakes
  [cdjBox(1, 0.02, 0.06, 0.98, 0.16), cdjBox(0, 0.12, 0.2, 0.88, 0.38), cdjBox(0, 0.16, 0.42, 0.9, 0.6), cdjBox(0, 0.1, 0.64, 0.84, 0.82), [1, 0.36, 0.8, 0.62, 0.8, 0.62, 0.98, 0.36, 0.98]],
  // a boot
  [[0, 0.18, 0.14, 0.96, 0.14, 0.86, 0.42, 0.2, 0.46], [0, 0.2, 0.4, 0.58, 0.4, 0.62, 0.97, 0.18, 0.97], cdjBox(1, 0.16, 0.02, 0.97, 0.13), [1, 0.36, 0.6, 0.62, 0.66, 0.07], [1, 0.36, 0.76, 0.62, 0.82, 0.07]],
  // a cup, steaming
  [[0, 0.24, 0.12, 0.62, 0.12, 0.74, 0.6, 0.12, 0.6], [0, 0.7, 0.52, 0.94, 0.42, 0.09], [0, 0.94, 0.46, 0.66, 0.22, 0.09], [1, 0.32, 0.68, 0.4, 0.96, 0.08], [1, 0.54, 0.68, 0.62, 0.96, 0.08]],
  // a bell
  [[0, 0.16, 0.26, 0.84, 0.26, 0.7, 0.8, 0.3, 0.8], cdjBox(0, 0.06, 0.16, 0.94, 0.28), [1, 0.5, 0, 0.62, 0.1, 0.5, 0.2, 0.38, 0.1], [1, 0.5, 0.78, 0.5, 0.98, 0.16]],
  // a key
  [[0, 0.74, 0.24, 1, 0.5, 0.74, 0.76, 0.48, 0.5], [2, 0.74, 0.4, 0.84, 0.5, 0.74, 0.6, 0.64, 0.5], [0, 0.02, 0.5, 0.56, 0.5, 0.11], [1, 0.1, 0.5, 0.1, 0.24, 0.1], [1, 0.28, 0.5, 0.28, 0.3, 0.1]],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
];
const cdjBoardOf = (v: number) => CDJ_BOARDS[Math.floor(v / CDJ_SIGNS) % CDJ_BOARDS.length];
const cdjPaints = (c: number) => c === 0xe0a83a ? [0x3a3028, 0xa8382a, c] : cdjDark(c) ? [CDJ.cream, 0xe8b24a, c] : [CDJ.green, 0xc8402f, c];
// An emblem on a wall, `h` m square about (u, y).
function cdjEmblem(s: Batch, P: CdjWall, u: number, y: number, h: number, d: number, k: number, paints: number[], tag = CDJ_LIT) {
  CDJ_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, tag);
    else cdjBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, tag);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of a cdjFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type CdjHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A wall sign: a station's name board with stepped ends between two posts, or a sawn plank that keeps its bark, with the growth
// rings at its ends. An emblem stands in its middle and painted bars stand for its words.
const cdjBoard: CdjHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: CdjWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = cdjBoardOf(v), paints = cdjPaints(c), m = (a + e) / 2, ym = (y0 + y1) / 2, plank = Math.floor(v / 5) % 2 === 1, D = 0.0923, word = 0.1013;
  if (plank) {
    const q = [0.06, -0.03, 0.05, 0.02, -0.04, 0.04].map((k) => k * h * 1.6), W = e - a, L = (g: number, d: number): CdjP[] => [[a + g, y0 + h * 0.12 + g, d], [a + W * 0.3, y0 + q[0] + g, d], [a + W * 0.66, y0 + q[1] + g + 0.05 * h, d], [e - g, y0 + h * 0.1 + g, d], [e - g, y1 - h * 0.08 - g, d], [a + W * 0.72, y1 + q[3] - g, d], [a + W * 0.35, y1 + q[4] - g, d], [a + g, y1 - h * 0.12 - g, d]];
    cdjFace(s, P, L(0, 0.0767), CDJ_OUT, CDJ.bark); cdjFace(s, P, L(h * 0.09, D), CDJ_OUT, c, CDJ_LIT);
  } else {
    const q = h * 0.34, L = (g: number, d: number): CdjP[] => [[a + q, y0 + g, d], [e - q, y0 + g, d], [e - g, y0 + q + g * 0.4, d], [e - g, y1 - q - g * 0.4, d], [e - q, y1 - g, d], [a + q, y1 - g, d], [a + g, y1 - q - g * 0.4, d], [a + g, y0 + q + g * 0.4, d]];
    cdjFace(s, P, L(0, 0.0767), CDJ_OUT, paints[0]); cdjFace(s, P, L(h * 0.09, D), CDJ_OUT, c, CDJ_LIT);
  }
  const fine = s.mark(), q = h * 0.4;
  if (plank) for (const [x, k] of [[a, 1], [e, -1]]) { cdjFace(s, P, cdjRing(5, x + k * h * 0.36, ym, h * 0.24, word), CDJ_OUT, 0xd8b078); cdjFace(s, P, cdjRing(4, x + k * h * 0.36, ym, h * 0.12, word + 0.012), CDJ_OUT, 0x9a6a40); }
  else { for (const [y, k] of [[y1, 1], [y0, -1]]) s.quad(P(a + q, y, k > 0 ? 0.0767 : 0), P(e - q, y, k > 0 ? 0.0767 : 0), P(e - q, y, k > 0 ? 0 : 0.0767), P(a + q, y, k > 0 ? 0 : 0.0767), paints[0], -1); for (const [x, k] of [[a, 1], [e, -1]]) cdjFace(s, P, cdjRing(4, x + k * h * 0.38, ym, h * 0.16, word, 0), CDJ_OUT, paints[1], CDJ_LIT); }
  cdjEmblem(s, P, m, ym, h * 0.72, 0.1093, v % CDJ_SIGNS, paints);
  for (const [p, g] of [[a + h * 0.74, m - h * 0.5], [m + h * 0.5, e - h * 0.74]]) if (g - p > 0.3) { cdjRect(s, P, p, g, ym - h * 0.02, ym + h * 0.17, word, paints[0], CDJ_LIT); const l = (g - p) * 0.62; cdjRect(s, P, (p + g - l) / 2, (p + g + l) / 2, ym - h * 0.24, ym - h * 0.14, word, paints[1], CDJ_LIT); }
  s.fineFrom(fine);
};
// A sign that hangs from a log arm over the pavement, its emblem on both sides: a crossing's disc on a ring, a saw blade with its
// teeth, or a board with the outline of a hand lantern.
const cdjHanger: CdjHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = cdjBoardOf(v), paints = cdjPaints(c), zm = -o - 0.18 - h * 0.48, y = y1 + 0.15, ym = (y0 + y1) / 2, t = 0.035, kind = Math.floor(v / 5) % 3, side = (k: number): CdjWall => (u, q, d) => [x + k * (t + d), q, zm - k * u], r = h * 0.5;
  for (const k of [-1, 1]) {
    const S = side(k);
    if (kind === 0) { cdjFace(s, S, cdjRing(8, 0, ym, r, 0), CDJ_OUT, paints[0]); cdjFace(s, S, cdjRing(8, 0, ym, r * 0.86, 0.012), CDJ_OUT, c, CDJ_LIT); }
    else if (kind === 1) { for (let i = 0; i < 7; i++) { const g = (i + 0.5) / 7 * 2 * Math.PI, f = g + Math.PI / 3.5, at = (e: number, q: number): CdjP => [Math.cos(e) * q, ym + Math.sin(e) * q, 0]; cdjFace(s, S, [at(g, r * 0.84), at(f - 0.12, r * 1.02), at(f, r * 0.84)], CDJ_OUT, 0xb8bcb8); } cdjFace(s, S, cdjRing(8, 0, ym, r * 0.85, 0.012), CDJ_OUT, c, CDJ_LIT); }
    else { cdjFace(s, S, [[-0.3, 0], [0.3, 0], [0.44, 0.3], [0.3, 0.78], [-0.3, 0.78], [-0.44, 0.3]].map(([p, q]) => [p * h, y0 + q * h, 0] as const), CDJ_OUT, c, CDJ_LIT); cdjFace(s, S, [[-0.36, 0.78], [0.36, 0.78], [0.14, 1], [-0.14, 1]].map(([p, q]) => [p * h, y0 + q * h, 0] as const), CDJ_OUT, paints[0]); cdjRect(s, S, -0.34 * h, 0.34 * h, y0 - 0.05 * h, y0, 0, paints[0]); }
  }
  const fine = s.mark(), k2 = kind === 2 ? 0.52 : 0.64; for (const k of [-1, 1]) cdjEmblem(s, side(k), 0, kind === 2 ? y0 + h * 0.38 : ym, h * k2, 0.024, v % CDJ_SIGNS, paints);
  // The arm: a peeled log with its cut end to the street, and two iron straps.
  const l = h * 0.54 - o - zm; s.boxFaces(35, x, y, -o - l / 2, 0.1, 0.1, l, CDJ.log); for (const k of [-1, 1]) cdjBar(s, side(k * -1), k * 0.3 * h, y1 - 0.04, k * 0.3 * h, y, 0.04, -0.012, CDJ.iron);
  s.fineFrom(fine);
};
// A railway hand lantern by a door, its glass red, green or amber, in a wire cage under a tin cap, on an iron hook.
const cdjLantern: CdjHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.21, fine = s.mark(), q = Math.PI / 4, c = CDJ_SIGNAL[Math.floor(hash2(Math.round(a * 100), Math.round(w * 100), 0x2b, 0x1d6) * 3)];
  s.boxFaces(39, x, y0 + 0.02, -o - 0.02, 0.13, 0.62, 0.04, CDJ.bark); s.boxFaces(15, x, y0 + 0.34, (z - o) / 2, 0.045, 0.045, -z - o, CDJ.iron); for (const k of [-1, 1]) cdjBar(s, (u, y, d) => [x + u, y, z - d], k * 0.13, y0 + 0.1, 0, y0 + 0.33, 0.025, 0, CDJ.iron);
  cdjTurned(s, 4, x, z, [[y0 - 0.17, 0.12, c], [y0 + 0.06, 0.14, c]], q, CDJ_LIT);
  cdjTurned(s, 4, x, z, [[y0 - 0.28, 0.19, CDJ.brass], [y0 - 0.17, 0.15, CDJ.brass]], q); cdjTurned(s, 4, x, z, [[y0 + 0.055, 0.18, CDJ.brass], [y0 + 0.13, 0.08, CDJ.brass], [y0 + 0.24, 0, CDJ.brass]], q);
  s.fineFrom(fine);
};
const CDJ_HUNG: readonly (CdjHung | null)[] = [null, cdjBoard, cdjHanger, cdjLantern];

// ---- railway heralds -----------------------------------------------------------------------------------
// A railway's painted herald about (u, y), `r` m to its edge: a disc with a bar across it, a diamond, a shield, a keystone or a
// wheel, in two of the railways' colours and with one of the signs' emblems.
function cdjHerald(s: Batch, P: CdjWall, u: number, y: number, r: number, d: number, seed: number) {
  const h = (i: number) => hash2(seed, i, 0x61, 0x1d6), k = Math.floor(h(1) * 5), [c, e] = [[CDJ.red, CDJ.cream], [CDJ.cream, CDJ.green], [CDJ.navy, 0xe8b24a], [0xe8b24a, 0x3a3028], [CDJ.green, CDJ.cream]][Math.floor(h(2) * 5)], n0 = s.mark(), at = (l: readonly (readonly [number, number])[], g: number, o: number): CdjP[] => l.map(([p, q]) => [u + p * r * g, y + q * r * g, o] as const);
  const L = k === 1 ? [[0, -1.12], [1.12, 0], [0, 1.12], [-1.12, 0]] as const : k === 2 ? [[0, -1.05], [0.72, -0.45], [0.86, 0.85], [-0.86, 0.85], [-0.72, -0.45]] as const : k === 3 ? [[-0.6, -0.95], [0.6, -0.95], [0.98, 0.9], [-0.98, 0.9]] as const : null;
  if (L) cdjFace(s, P, at(L, 1, d), CDJ_OUT, e); else cdjFace(s, P, cdjRing(8, u, y, r, d), CDJ_OUT, e); s.fineFrom(n0);
  const n1 = s.mark(); if (L) cdjFace(s, P, at(L, 0.84, d + 0.02), CDJ_OUT, c); else cdjFace(s, P, cdjRing(8, u, y, r * 0.84, d + 0.02), CDJ_OUT, c);
  if (k === 0) { cdjRect(s, P, u - r * 1.25, u + r * 1.25, y - r * 0.24, y + r * 0.24, d + 0.04, e); cdjRect(s, P, u - r * 0.95, u + r * 0.95, y - r * 0.07, y + r * 0.07, d + 0.055, c); } else if (k === 4) for (const a of [0, 1, 2, 3]) cdjBar(s, P, u - Math.cos(a * Math.PI / 4) * r * 0.8, y - Math.sin(a * Math.PI / 4) * r * 0.8, u + Math.cos(a * Math.PI / 4) * r * 0.8, y + Math.sin(a * Math.PI / 4) * r * 0.8, r * 0.13, d + 0.034 + a * 0.013, e);
  else cdjEmblem(s, P, u, y + (k === 2 ? r * 0.08 : 0), r * (k === 1 ? 0.92 : 1.05), d + 0.034, [0, 1, 2, 3, 5, 11][Math.floor(h(3) * 6)], [e, e, c], -1);
  s.fineFrom(n1);
}

// ---- roofs ------------------------------------------------------------------------------------------
// The roof on a building's flat top: W m of front from u0 to u1 and D m back from it, from the height y up, in the colour c over
// walls of `w`. Its kinds are 0 a long gable with vents on its ridge; 1 gables side by side to the street with trusses in them;
// 2 a depot's hipped roof with a gable and its herald in the middle; 3 a long roof with a row of lights raised on it; 4 two roofs
// that lean from a strip of lights; 5 a roundhouse's bowed roof; 6 a steep double slope with a loft's gable.
const CDJ_ROOFS = 7;
function cdjRoof(s: Batch, P: CdjWall, kind: number, u0: number, u1: number, D: number, y: number, w: number, c: number, seed: number, over = 0.42) {
  const W = u1 - u0, mid = (u0 + u1) / 2, h = (i: number) => hash2(seed, i, 0x3f, 0x1d6), cell = Math.floor(h(40) * 60), o = over, b = D + 0.2, back = shade(c, 1.1), T = cdjDark(w) ? CDJ.buff : CDJ.bark, rise = Math.min(4.4, D * 0.4);
  const F = (q: CdjP[], n: CdjP, col: number) => cdjFace(s, P, q.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col);
  const slope = (y0: number, v0: number, y1: number, v1: number, col: number, a = u0, e = u1) => F([[a, y0, v0], [e, y0, v0], [e, y1, v1], [a, y1, v1]], [0, 1, Math.sign(y1 - y0) * Math.sign(v0 - v1)], col);
  const ends = (q: [number, number][], col = w, a = u0, e = u1) => { for (const [u, k] of [[a, -1], [e, 1]]) F(q.map(([f, v]) => [u, f, v]), [k, 0, 0], col); };
  // A gable to the street about `m`, `q` to either side and g tall, whose front stands at v before a slope that climbs `k` a metre. It has a herald or a truss.
  const gable = (m: number, q: number, g: number, v: number, k: number, herald: boolean, i = 0) => {
    const t = y + g, z = v + g / k; F([[m - q, y, v], [m + q, y, v], [m, t, v]], [0, 0, -1], shade(w, 1.06)); for (const e of [-1, 1]) F([[m + e * (q + 0.3), y - 0.1, v - 0.3], [m, t + 0.12, v - 0.3], [m, t + 0.12, z], [m + e * (q + 0.3), y - 0.1, v]], [e, 1, 0], e < 0 ? shade(c, 1.05) : c);
    const n0 = s.mark(), Q: CdjWall = (u, a, d) => P(m + u, a, d - v); for (const e of [-1, 1]) cdjBar(s, Q, e * (q + 0.2), y - 0.02, 0, t + 0.06, 0.24, 0.31 + (e + 1) * 0.006, CDJ.log); s.fineFrom(n0);
    if (herald) cdjHerald(s, Q, 0, y + g * 0.37, Math.min(1.5, g * 0.3), 0.03, seed + i * 7); else { const n1 = s.mark(); cdjRect(s, Q, -q, q, y + 0.02, y + 0.26, 0.05, CDJ.log); cdjRect(s, Q, -0.13, 0.13, y + 0.26, t - 0.2, 0.05, CDJ.log); for (const e of [-1, 1]) cdjBar(s, Q, 0, y + 0.4, e * q * 0.5, y + g * 0.46, 0.2, 0.066 + e * 0.006, CDJ.log); s.fineFrom(n1); }
  };
  // A louvred vent on a ridge.
  const vent = (u: number, v: number, t: number) => { const q = P(u, 0, -v); s.boxFaces(51, q[0], t + 0.35, q[2], 1.2, 1.5, 1.2, T); for (const k of [-1, 1]) F([[u - 0.95, t + 1.02, v + k * 0.95], [u + 0.95, t + 1.02, v + k * 0.95], [u + 0.95, t + 1.6, v], [u - 0.95, t + 1.6, v]], [0, 1, k], k < 0 ? c : back); };
  if (kind === 0) {
    const r = D / 2, t = y + rise, n = Math.max(1, Math.min(2, Math.round(W / 8))); slope(y, -o, t, r, c); slope(t, r, y, b, back); ends([[y, -o], [t, r], [y, b]]); for (let i = 0; i < n; i++) vent(u0 + W * (i + 0.5) / n, r, t);
  } else if (kind === 1) {
    const n = Math.max(1, Math.min(3, Math.round(W / 9))), p = W / n, g = Math.min(4, p * 0.4);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, e = a + p, m = a + p / 2, t = y + g * (n === 3 && i === 1 ? 1.2 : 1), f = -0.18; F([[a, y, 0], [e, y, 0], [m, t, 0]], [0, 0, -1], w); F([[a, y, D], [e, y, D], [m, t, D]], [0, 0, 1], w); F([[a, y, f], [m, t, f], [m, t, b], [a, y, b]], [-1, 1, 0], c); F([[e, y, f], [m, t, f], [m, t, b], [e, y, b]], [1, 1, 0], back);
      const n0 = s.mark(); for (const k of [-1, 1]) cdjBar(s, P, m + k * (p / 2 - 0.02), y - 0.05, m, t - 0.05, 0.34, 0.19 + (k + 1) * 0.006, CDJ.log); cdjRect(s, P, a + 0.1, e - 0.1, y + 0.02, y + 0.28, 0.17, CDJ.log); s.fineFrom(n0);
      if (i === n >> 1) cdjHerald(s, P, m, y + g * 0.42, Math.min(1.5, g * 0.27), 0.03, seed + i * 7); else { const n1 = s.mark(); for (const k of [-1, 1]) cdjBar(s, P, m, y + 0.2, m + k * p * 0.25, y + g * 0.5, 0.2, 0.155 + k * 0.006, CDJ.log); s.fineFrom(n1); }
    }
  } else if (kind === 2) {
    const O = 1, t = y + Math.min(3.8, D * 0.34), r = D / 2, q = Math.min(W * 0.36, D * 0.5), a = u0 - 0.1, e = u1 + 0.1; F([[a, y, -O], [e, y, -O], [e - q, t, r], [a + q, t, r]], [0, 1, -1], c); F([[a, y, b], [e, y, b], [e - q, t, r], [a + q, t, r]], [0, 1, 1], back); F([[a, y, -O], [a, y, b], [a + q, t, r]], [-1, 1, 0], back); F([[e, y, -O], [e, y, b], [e - q, t, r]], [1, 1, 0], back);
    const n0 = s.mark(); F([[a, y - 0.02, -O], [e, y - 0.02, -O], [e, y - 0.02, 0], [a, y - 0.02, 0]], [0, -1, 0], 0x8a6a48); s.fineFrom(n0); const g = Math.min(W * 0.2, 3.4), k = (t - y) / (r + O); gable(mid, g, Math.min(g * 0.8, (t - y) * 0.92), -O + 0.06, k, true); if (W > 18) for (const x of [-1, 1]) vent(mid + x * Math.max(1, W / 2 - q - 1), r, t);
  } else if (kind === 3) {
    const k = D * 0.3, y1 = y + k * 0.42, t = y1 + 1.4, top = t + D * 0.2 * 0.5, a = u0 + 1.1, f = u1 - 1.1, n = Math.max(1, Math.round((f - a) / 3.6)); slope(y, -o, y1, k, c); slope(y1, D - k, y, b, back); F([[u0, y1, k], [u1, y1, k], [u1, y1, D - k], [u0, y1, D - k]], [0, 1, 0], c); ends([[y, -o], [y1, k], [y1, D - k], [y, b]]);
    cdjPic(s, P, a, f, y1, t, -k - 0.02, CDJ_LIGHTS, cell, n); F([[a, y1, D - k - 0.02], [f, y1, D - k - 0.02], [f, t, D - k - 0.02], [a, t, D - k - 0.02]], [0, 0, 1], T); ends([[y1, k + 0.02], [t, k + 0.02], [top, D / 2], [t, D - k - 0.02], [y1, D - k - 0.02]], w, a, f); slope(t - 0.05, k - 0.5, top + 0.03, D / 2, c, a - 0.4, f + 0.4); slope(top + 0.03, D / 2, t - 0.05, D - k + 0.4, back, a - 0.4, f + 0.4);
    const n0 = s.mark(); for (let i = 0; i <= n; i++) { const u = a + (f - a) * i / n; cdjRect(s, P, u - 0.11, u + 0.11, y1, t - 0.05, -k + 0.02, CDJ.log); } cdjRect(s, P, a - 0.4, f + 0.4, t - 0.22, t - 0.05, 0.51 - k, T); s.fineFrom(n0);
  } else if (kind === 4) {
    const m = D * 0.46, t = y + m * 0.3, z = t + 1.5, n = Math.max(1, Math.round(W / 3.6)); slope(y, -o, t, m, c); ends([[y, -o], [t, m], [z, m], [z + 0.1, m - 0.1], [y, b]]); cdjPic(s, P, u0 + 0.4, u1 - 0.4, t + 0.1, z - 0.15, 0.03 - m, CDJ_LIGHTS, cell, n); cdjRect(s, P, u0, u1, t, z, -m, T); slope(z + 0.28, m - 0.7, y, b, back);
    const n0 = s.mark(); cdjRect(s, P, u0, u1, z + 0.08, z + 0.28, 0.71 - m, CDJ.log); s.fineFrom(n0); if (h(3) < 0.5) gable(mid, 2.5, 2.1, -o + 0.06, m * 0.3 / (m + o) + 0.2, true);
  } else if (kind === 5) {
    const L: [number, number][] = [[y, -o], [y + 2.3, D * 0.1], [y + 3.3, D * 0.3], [y + 3.65, D * 0.5], [y + 3.3, D * 0.7], [y + 2.3, D * 0.9], [y, b]]; for (let i = 0; i < 6; i++) slope(L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], [c, shade(c, 1.12), shade(c, 1.22), shade(c, 1.26), shade(c, 1.18), back][i]); ends(L); const n = Math.max(1, Math.min(2, Math.round(W / 11)));
    // (Its dormers' fronts stand at the eaves, where its slope is steepest.)
    for (let i = 0; i < n; i++) { const m = u0 + W * (i + 0.5) / n, q = 1.7; F([[m - q, y, -o - 0.05], [m + q, y, -o - 0.05], [m + q, y + 2.2, -o - 0.05], [m, y + 2.9, -o - 0.05], [m - q, y + 2.2, -o - 0.05]], [0, 0, -1], T); for (const k of [-1, 1]) { F([[m + k * q, y, -o - 0.05], [m + k * q, y + 2.2, -o - 0.05], [m + k * q, y + 2.2, D * 0.1]], [k, 0, 0], shade(T, 0.9)); F([[m + k * (q + 0.2), y + 2.12, -o - 0.35], [m, y + 2.98, -o - 0.35], [m, y + 2.98, D * 0.24], [m + k * (q + 0.2), y + 2.12, D * 0.1]], [k, 2, 0], k < 0 ? shade(c, 1.1) : c); } const Q: CdjWall = (u, a, d) => P(m + u, a, d + o + 0.05); if ((i + seed) % 2) cdjHerald(s, Q, 0, y + 1.25, 0.98, 0.02, seed + i); else { cdjPic(s, Q, -1.3, 1.3, y + 0.4, y + 2, 0.03, CDJ_LIGHTS, cell + i * 3, 1); } }
  } else {
    const k1 = Math.min(1.9, D * 0.17), y1 = y + 2.5, t = y1 + Math.min(1.8, (D / 2 - k1) * 0.36), r = D / 2; slope(y, -o, y1, k1, c); slope(y1, k1, t, r, back); slope(t, r, y1, D - k1, c); slope(y1, D - k1, y, b, back); ends([[y, -o], [y1, k1], [t, r], [y1, D - k1], [y, b]]);
    const q = Math.min(2.6, W * 0.2), g = -o - 0.05; F([[mid - q, y, g], [mid + q, y, g], [mid + q, y1 - 0.4, g], [mid, y1 + 1, g], [mid - q, y1 - 0.4, g]], [0, 0, -1], shade(w, 1.06)); for (const k of [-1, 1]) { F([[mid + k * q, y, g], [mid + k * q, y1 - 0.4, g], [mid + k * q, y1 - 0.4, k1 - 0.2]], [k, 0, 0], w); F([[mid + k * (q + 0.3), y1 - 0.55, g - 0.6], [mid, y1 + 1.1, g - 0.6], [mid, y1 + 1.1, k1 + 2.6], [mid + k * (q + 0.3), y1 - 0.55, k1 - 0.2]], [k, 1, 0], k < 0 ? shade(c, 1.1) : c); }
    const Q: CdjWall = (u, a, d) => P(mid + u, a, d - g); cdjHerald(s, Q, 0, y + 1.45, 1.05, 0.02, seed); const n1 = s.mark(); cdjBeam(s, P(mid, y1 + 0.75, -g), P(mid, y1 + 0.75, 0.9 - g), 0.2, CDJ.log); s.fineFrom(n1); if (W > 15) for (const x of [-0.33, 0.33]) vent(mid + x * W, r, t);
  }
}

// ---- walls ------------------------------------------------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const CDJ_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function cdjSide(t: Trim, k: number): [CdjWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [cdjWallAt(x, z, CDJ_ANG[k], a), b, a * 2] : [cdjWallAt(x, z, CDJ_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const cdjCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// How a works is clad: its lower and upper walls, whether the lower one is field stone, and its roof's and door's colours.
interface CdjClad { lo: number; hi: number; stone: boolean; roof: number; door: number }
const CDJ_CLADS: readonly CdjClad[] = [
  { lo: 0xa8482f, hi: 0xa8482f, stone: false, roof: 0x5a5048, door: CDJ.buff },
  { lo: 0x9a9488, hi: 0xb8804c, stone: true, roof: 0x4f5f50, door: CDJ.red },
  { lo: 0x7a5236, hi: 0xd8a848, stone: false, roof: 0x6a4a38, door: CDJ.green },
  { lo: 0xb0a48c, hi: 0x8a5a3a, stone: true, roof: 0x4a5058, door: CDJ.ochre },
  { lo: 0x4f7a5c, hi: 0x4f7a5c, stone: false, roof: 0x7a5a44, door: CDJ.buff },
  { lo: 0x8a8a84, hi: 0xe8dcb8, stone: true, roof: 0x8a4a34, door: CDJ.navy },
  { lo: 0x5a4030, hi: 0x5a7a90, stone: false, roof: 0x5a5048, door: 0xc8402f },
];
const cdjTile = (stone: boolean, v: number) => stone ? FACADE.VICT_SASH + FACADE_KINDS * (2 + v % 2) : FACADE.SIDING + FACADE_KINDS * (v % 4);
const cdjBays = (w: number) => Math.max(1, Math.round(w / 3.3));

// ---- the works, docks and warehouses -------------------------------------------------------------------
// A works in a yard, inside a block: walls of a tile each and a roof, whose kinds are 0 a gable, 1 a roof that leans one way, 2 a
// hipped roof and 3 a bow. A block has up to 71 of them, and all its trim must come to under contents.ts TRIM_MAX triangles, or
// what is drawn last goes without: this is 14 to 18 of them.
function cdjYard(s: Batch, t: Trim, i: number, seed: number) {
  const k = t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1, [P, hw, D] = cdjSide(t, k), o = 0.05, y1 = t.top + 0.95, v = Math.floor(hash2(seed, 1, 0x5a, 0x1d6) * 12), K = CDJ_CLADS[(i * 2 + 3) % 7], kind = t.high > t.top + 2 ? 3 : [0, 1, 2, 3, 0, 2, 1][i % 7];
  for (let j = 0; j < 4; j++) { const [Q, h] = cdjSide(t, j); cdjRect(s, Q, -h - o, h + o, CURB_H, y1, o, K.hi, cdjTile(false, v), cdjBays(h * 2), 2); }
  const u0 = -hw - 0.3, u1 = hw + 0.3, b = D + 0.35, F = (q: CdjP[], n: CdjP, col: number) => cdjFace(s, P, q.map(([u, e, w]) => [u, e, -w] as const), [n[0], n[1], -n[2]], col), rise = Math.min(3.6, D * 0.36), q = kind === 2 ? Math.min(hw * 0.6, D * 0.5) : 0;
  const L: [number, number][] = kind === 3 ? [[y1, -0.4], [y1 + 2.2, D * 0.17], [y1 + 2.2 + D * 0.12, D / 2], [y1 + 2.2, D * 0.83], [y1, b]] : kind === 1 ? [[y1, -0.4], [y1 + rise * 0.8, b], [y1, b]] : [[y1, -0.4], [y1 + rise, D / 2], [y1, b]];
  for (let j = 0; j + 1 < L.length; j++) { const [e, w] = L[j], [f, x] = L[j + 1], a = f > e ? 0 : q, c = f > e ? q : 0; F([[u0 + a, e, w], [u1 - a, e, w], [u1 - c, f, x], [u0 + c, f, x]], [0, kind === 1 && j ? 0 : 1, Math.abs(w - x) < 0.01 ? 1 : Math.sign(e - f)], kind === 1 && j ? K.hi : j < L.length / 2 - 0.5 ? K.roof : shade(K.roof, 1.1)); }
  for (const [u, g] of [[u0, 1], [u1, -1]]) F(L.map(([e, w], j) => [u + (q && j === 1 ? g * q : 0), e, w]), [-g, q ? 1 : 0, 0], q ? shade(K.roof, 1.05) : K.hi);
}
// A works on a lot. Its roof and its cladding go by where it stands along its street or in its yard, so that two side by side
// have different ones.
function cdjWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0x1d6) * 49), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540);
  const [P, hw, D] = cdjSide(t, 2), o = 0.05, y0 = CURB_H, y1 = t.top, H = y1 - y0, seed = Math.floor(hash2(ax * 13 + i, az, 0x5b, 0x1d6) * 1e6), v = Math.floor(hash2(seed, 1, 0x5a, 0x1d6) * 12), K = CDJ_CLADS[(Math.floor(base / 7) + i * 2) % 7];
  if (yard) { cdjYard(s, t, i, seed); return; }
  // (The clutter on its flat top must stay under the roof, so a building with a stair head there has a steep one.)
  const kind = t.high > y1 + 2 ? [5, 6, 5, 6, 5, 6, 6][(base + i) % 7] : (base + i) % CDJ_ROOFS;
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02, ym = Math.max(head + 0.12, y0 + H * 0.5), trim = cdjDark(K.hi) ? CDJ.buff : CDJ.bark, yb = y1 + 0.95;
  for (const [p, q] of [[-hw, a], [b, hw]]) cdjRect(s, P, p, q, y0, ym, o, K.lo, cdjTile(K.stone, v), cdjBays(q - p), 1);
  cdjRect(s, P, -hw, hw, ym, y1, o, K.hi, cdjTile(false, v + 1), cdjBays(hw * 2), 1); cdjRect(s, P, a, b, head, ym, o + 0.03, trim); cdjRect(s, P, a, b, y0, head, 0.03, K.door);
  // The side walls and the back, which show at a corner and across a yard, and the board under the roof, all up over the parapet.
  cdjRect(s, P, -hw - 0.1, hw + 0.1, y1 - 0.04, yb, 0.1, trim);
  for (const k of [0, 1, 3]) { const [Q, h] = cdjSide(t, k); cdjRect(s, Q, -h - o, h + o, y0, yb, o, K.hi, cdjTile(false, v + 1), cdjBays(h * 2), 2); }
  // Its log frame: posts at the corners and beside the door, and a beam between its two walls.
  for (const u of [-hw + 0.17, hw - 0.17]) cdjRect(s, P, u - 0.17, u + 0.17, y0, y1 - 0.04, o + 0.09, CDJ.log);
  const fine = s.mark(); cdjRect(s, P, -hw + 0.34, hw - 0.34, ym - 0.14, ym + 0.14, o + 0.11, CDJ.log);
  // The braces of the doors' two leaves.
  const brace = cdjDark(K.door) ? CDJ.cream : shade(K.door, 0.6);
  for (const [p, q] of [[a + 0.1, (a + b) / 2 - 0.03], [(a + b) / 2 + 0.03, b - 0.1]]) cdjBar(s, P, p, p < (a + b) / 2 - 0.5 ? y0 + 0.12 : head - 0.3, q, p < (a + b) / 2 - 0.5 ? head - 0.3 : y0 + 0.12, 0.16, 0.045, brace);
  s.fineFrom(fine);
  // Under the plainer roofs a platform roof stands out over the door on brackets.
  if ((kind === 0 || kind === 3 || kind === 4) && H > 5) { const p = Math.max(-hw + 0.05, a - 1), q = Math.min(hw - 0.05, b + 1), y = head + 0.62, e = 1.35; cdjFace(s, P, [[p, y, o + 0.12], [q, y, o + 0.12], [q, y - 0.4, e], [p, y - 0.4, e]], [0, 1, 0.2], K.roof); const n1 = s.mark(); cdjFace(s, P, [[p, y - 0.04, o + 0.12], [q, y - 0.04, o + 0.12], [q, y - 0.5, e], [p, y - 0.5, e]], [0, -1, 0], 0x8a6a48); cdjRect(s, P, p, q, y - 0.52, y - 0.38, e + 0.01, trim); for (const u of [p + 0.3, q - 0.3]) for (const k of [-1, 1]) cdjFace(s, P, [[u + k * 0.05, y - 1.3, o + 0.02], [u + k * 0.05, y - 0.12, o + 0.12], [u + k * 0.05, y - 0.5, e - 0.15]], [k, 0, 0], CDJ.log); s.fineFrom(n1); }
  cdjRect(s, P, -hw - 0.12, hw + 0.12, yb - 0.2, yb, kind === 1 ? 0.12 : kind === 2 ? 1 : 0.42, trim); cdjRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K.hi, K.roof, seed);
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function cdjDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x1d6), K = CDJ_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, yb = y1 + 0.95, trim = cdjDark(K.hi) ? CDJ.buff : CDJ.bark;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = cdjSide(t, k), turn = (k - t.front + 4) % 4, y0 = turn === 0 ? 6.02 : CURB_H + 0.01, n = Math.max(1, Math.round((y1 - y0) / 3.6));
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    const wall = (a: number, b: number, plain = false) => cdjRect(s, P, a, b, y0, y1, o, K.hi, plain ? FACADE.VICT_PLAIN + 64 : cdjTile(false, v), cdjBays(b - a), plain ? (y1 - y0) / 3 : n);
    if (turn === 0) { wall(-hw - o, -5.4); wall(-5.4, 5.4, true); wall(5.4, hw + o); } else wall(-hw - o, hw + o);
    if (turn === 0) for (const u of [-1, 1]) cdjRect(s, P, u * (hw - 0.2) - 0.2, u * (hw - 0.2) + 0.2, y0, y1 - 0.3, o + 0.05, CDJ.log);
    cdjRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, saw || tall ? y1 + 0.7 : yb, 0.13, trim);
  }
  if (saw || tall) return;
  const [P, hw, D] = cdjSide(t, t.front), kind = [0, 1, 3, 4, 2][Math.floor(h(3) * 5)];
  cdjRect(s, P, -hw - 0.15, hw + 0.15, yb - 0.2, yb, kind === 1 ? 0.2 : kind === 2 ? 1 : 0.42, trim); cdjRoof(s, P, kind, -hw - 0.15, hw + 0.15, D, yb, K.hi, K.roof, seed);
}
// A grid block's warehouse: its walls over the dock doors' height, and a row of lights or of vents down its roof.
function cdjWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0x1d6) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x1d6), K = CDJ_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y0 = CURB_H + 5.03, y1 = t.top, trim = cdjDark(K.hi) ? CDJ.buff : CDJ.bark;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = cdjSide(t, k); cdjRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, y1 + 0.7, 0.13, trim);
    if (r.ghost !== k) cdjRect(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, K.hi, cdjTile(false, v), cdjBays(hw * 2), Math.max(1, Math.round((y1 - y0) / 3.6)));   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
  }
  const [P, hw, W] = cdjSide(t, 1), u1 = hw - (r.extra === "tanks" ? 6.4 : 1), Q: CdjWall = (u, y, d) => P(u, y, d - W / 2 + 3.4);
  cdjRoof(s, Q, [3, 0, 4][Math.floor(h(3) * 3)], -hw + 1, u1, 6.8, y1 + 0.12, K.hi, K.roof, seed);
}

// ---- landmarks ----------------------------------------------------------------------------------------
// Each is drawn about its own middle and faces -z, and its feet go 3 m into the ground, for a slope. It is drawn twice: once
// whole and, with `lit`, once as its lit panes and lamps alone, a little proud of the first.
const CDJ_DEEP = -3;
type CdjMark = (b: Batch, lit: boolean) => void;
// A flat board between two points, `w` m wide, whose two faces look along n and against it.
function cdjPlank(b: Batch, p: CdjP, q: CdjP, w: number, n: CdjP, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], m = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]], l = w / 2 / Math.hypot(m[0], m[1], m[2]), at = (o: CdjP, k: number): CdjP => [o[0] + m[0] * l * k, o[1] + m[1] * l * k, o[2] + m[2] * l * k];
  b.quad(at(p, -1), at(q, -1), at(q, 1), at(p, 1), c, -1); b.quad(at(p, 1), at(q, 1), at(q, -1), at(p, -1), shade(c, 0.8), -1);
}
// A braced tower's four legs, from the half width r0 at the height y0 to r1 at y1, with `n` stages of ties and crossed boards between.
function cdjLegs(b: Batch, r0: number, y0: number, r1: number, y1: number, n: number, t: number, c: number) {
  const g = (r0 - r1) / (y1 - y0), at = (y: number) => r1 + g * (y1 - y), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], N: CdjP[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) {
    const P = (k: number, y: number, o = 0): CdjP => { const [x, z] = C[k % 4]; return [x * at(y) + N[i][0] * o, y, z * at(y) + N[i][2] * o]; };
    cdjBeam(b, P(i, CDJ_DEEP), P(i, y1), t, c);
    for (let j = 0; j < n; j++) { const a = y0 + (y1 - y0) * j / n, e = y0 + (y1 - y0) * (j + 1) / n, o = t * 0.55; if (j + 1 < n) cdjPlank(b, P(i, e, o + 0.06), P(i + 1, e, o + 0.06), t * 0.75, N[i], shade(c, 1.12)); cdjPlank(b, P(i, a + 0.25, o), P(i + 1, e - 0.25, o), t * 0.55, N[i], shade(c, 0.88)); cdjPlank(b, P(i + 1, a + 0.25, o + 0.03), P(i, e - 0.25, o + 0.03), t * 0.55, N[i], shade(c, 0.88)); }
  }
}
// 0, a wooden railway water tower, 16 m: a hooped tub on a braced frame under a flat cone, its spout let down in front, a gauge
// with a red ball, and a lamp over the spout.
const cdjTank: CdjMark = (b, lit) => {
  const wood = 0xa05a38, y0 = 7.2, y1 = 13, n = 10, q = -Math.PI / 2 - Math.PI / n;
  const lamp = (x: number, y: number, z: number, c: number, e = lit ? 0.02 : 0) => cdjTurned(b, 4, x, z, [[y - e, 0.24 + e, c], [y + 0.42, 0.28 + e, c]], Math.PI / 4, CDJ_LIT);
  if (lit) { lamp(-1.45, 6.02, -3.2, CDJ.glow); lamp(2.2, 13.7, -2.2, CDJ_SIGNAL[0]); return; }
  cdjLegs(b, 2.7, 0.2, 2.3, 6.6, 2, 0.42, CDJ.log);
  for (const k of [-1, 1]) b.box(0, 6.78, k * 2.2, 6.2, 0.4, 0.42, 0x7a5236); for (const x of [-1.7, 1.7]) b.box(x, 7.05, 0, 0.4, 0.26, 6, 0x8a6240);
  cdjTurned(b, n, 0, 0, [[y0, 2.9, wood], [y1, 2.68, wood]], q); for (let i = 0; i < n; i += 2) { const P = cdjFacet(n, i, 0, 0, 0, q), k = Math.cos(Math.PI / n); cdjFace(b, P, [[-0.72, y0 + 0.02, 2.9 * k + 0.02], [0.72, y0 + 0.02, 2.9 * k + 0.02], [0.66, y1 - 0.02, 2.68 * k + 0.02], [-0.66, y1 - 0.02, 2.68 * k + 0.02]], CDJ_OUT, shade(wood, 1.16)); }
  const under = Array.from({ length: n }, (_, i): CdjP => [2.9 * Math.cos(q + i / n * 2 * Math.PI), y0, 2.9 * Math.sin(q + i / n * 2 * Math.PI)]); for (let i = 1; i < n - 1; i++) b.tri(...under[0], ...under[i], ...under[i + 1], 0x5a4030, [0, -1, 0]);
  for (const y of [7.8, 9, 12.3]) { const r = 2.98 - (y - y0) * 0.038; cdjTurned(b, n, 0, 0, [[y, r, CDJ.iron], [y + 0.18, r, CDJ.iron]], q); }
  cdjTurned(b, n, 0, 0, [[12.9, 2.6, 0x6a4a38], [12.8, 3.3, CDJ.shake], [15.1, 0.5, CDJ.red], [16, 0, CDJ.red]], q);
  // The railway's herald on the tub, the gauge beside it and the spout below.
  const F = cdjWallAt(0, 0, -Math.PI / 2, 2.8); cdjHerald(b, F, 0, 10.7, 0.95, 0.06, 11); b.boxFaces(35, 1.75, 10.2, -2.62, 0.16, 4.4, 0.4, CDJ.cream); b.boxFaces(47, 1.75, 9.6, -2.8, 0.4, 0.4, 0.2, CDJ_SIGNAL[0]);
  cdjBeam(b, [0, 7.5, -2.6], [0, 7.1, -3.3], 0.5, CDJ.iron); cdjBeam(b, [0, 7.1, -3.2], [0, 4.6, -5.2], 0.42, 0x3f4a44); for (const x of [-0.3, 0.3]) cdjPlank(b, [x, 9.1, -2.8], [x * 0.7, 4.95, -5.1], 0.07, [1, 0, 0], CDJ.iron);
  b.box(-1.45, 6.7, -2.85, 0.1, 0.1, 0.94, CDJ.iron); lamp(-1.45, 6.02, -3.2, CDJ.glow); cdjTurned(b, 4, -1.45, -3.2, [[6.42, 0.46, CDJ.tin], [6.66, 0, CDJ.tin]], Math.PI / 4);
  // Its ladder at the back, and the red lamp on its roof's edge.
  for (const x of [-0.3, 0.3]) cdjBeam(b, [x, CDJ_DEEP, 3.35], [x, 12.75, 3.35], 0.09, CDJ.iron); for (let i = 0; i < 6; i++) b.boxFaces(20, 0, 1.4 + i * 2, 3.35, 0.6, 0.1, 0.07, CDJ.iron); b.boxFaces(51, 2.2, 13.35, -2.2, 0.12, 0.7, 0.12, CDJ.iron); lamp(2.2, 13.7, -2.2, CDJ_SIGNAL[0]);
};
// 1, a fire lookout, 30 m, on a foot 6 m square: a glazed cab with a gallery and a tent roof on a tall braced tower, with a
// stair that climbs through it and a mast.
const cdjLookout: CdjMark = (b, lit) => {
  const y0 = 23.4, r = 2.1, e = lit ? 0.02 : 0, panes = () => { for (const a of CDJ_ANG) { const P = cdjWallAt(0, 0, a, r); for (let i = 0; i < 3; i++) { const u = -1.86 + i * 1.27; cdjRect(b, P, u, u + 1.18, y0 + 1.1, y0 + 2.6, 0.03 + e, lit ? CDJ.glow : i === 1 ? CDJ.pane : shade(CDJ.pane, 1.2), lit ? CDJ_LIT : -1); } } };
  const lamp = () => cdjTurned(b, 4, 0, 0, [[28.9 - e, 0.24 + e, CDJ_SIGNAL[0]], [29.35, 0.24 + e, CDJ_SIGNAL[0]]], 0, CDJ_LIT);
  if (lit) { panes(); lamp(); return; }
  cdjLegs(b, 2.8, 0.2, 1.75, y0 - 0.5, 4, 0.38, CDJ.log);
  // The stair's flights, each across the tower from one landing to the next.
  for (let j = 0; j < 4; j++) { const h = (y0 - 0.7) / 4, a = 0.2 + j * h, f = a + h, k = j % 2 ? 1 : -1, q = 1.6 - j * 0.16, z = k * (0.75 - j * 0.05); for (const g of [-0.36, 0.36]) cdjPlank(b, [-k * q, a, z + g], [k * q, f, z + g], 0.3, [0, 0, 1], 0x8a5a3a); cdjPlank(b, [-k * q, a, z], [k * q, f, z], 0.68, [-k * h, q * 2, 0], 0xa87848); if (j < 3) b.boxFaces(63, k * (q + 0.1), f - 0.06, 0, 0.7, 0.1, 2.1, 0xa87848); }
  b.box(0, y0 - 0.2, 0, 5.96, 0.34, 5.96, 0x8a5a3a);
  b.boxFaces(51, 0, y0 + 1.42, 0, r * 2, 2.84, r * 2, CDJ.green); for (const a of CDJ_ANG) cdjRect(b, cdjWallAt(0, 0, a, r), -r, r, y0 + 0.9, y0 + 1.05, 0.04, CDJ.cream); panes();
  // The gallery's rail and posts, with a board on its front that bears the bear.
  for (const a of CDJ_ANG) { const P = cdjWallAt(0, 0, a, 2.86), N: CdjP = [Math.cos(a), 0, Math.sin(a)]; for (const y of [0.55, 1.05]) cdjPlank(b, P(-2.8, y0 + y, 0), P(2.8, y0 + y, 0), 0.13, N, CDJ.log); const [x, , z] = P(2.84, 0, 0); b.boxFaces(51, x, y0 + 0.57, z, 0.18, 1.2, 0.18, CDJ.bark); cdjBeam(b, P(1.2, y0 - 1.9, -1.0), P(1.2, y0 - 0.36, -0.1), 0.16, CDJ.log); }
  const F = cdjWallAt(0, 0, -Math.PI / 2, 2.9); cdjFace(b, F, cdjRing(6, 0, y0 + 0.62, 0.86, 0.02), CDJ_OUT, CDJ.cream); cdjFace(b, F, cdjRing(6, 0, y0 + 0.62, 0.75, 0.04), CDJ_OUT, CDJ.green); cdjEmblem(b, F, 0, y0 + 0.62, 0.95, 0.055, 3, [CDJ.cream, 0xe8b24a, CDJ.green], -1);
  // The roof, with a dark underside, and the mast with its lamp.
  cdjTurned(b, 4, 0, 0, [[y0 + 2.78, 2.6, 0x5a4030], [y0 + 2.72, 4.45, CDJ.red], [y0 + 2.94, 4.45, CDJ.red], [y0 + 4.7, 0, CDJ.red]], Math.PI / 4); b.boxFaces(51, 0, 28.3, 0, 0.12, 1.4, 0.12, CDJ.iron); lamp(); cdjTurned(b, 4, 0, 0, [[29.35, 0.3, CDJ.iron], [30, 0, CDJ.iron]]);
};
// 2, an old engine and its tender on a length of track under a trussed shelter, with a bell in the gable. The engine heads
// towards +x, and the shelter is open on every side.
const cdjEngine: CdjMark = (b, lit) => {
  const g = 0.55, black = 0x2c3230, red = CDJ.red, e = lit ? 0.02 : 0;
  const lamps = () => { for (const k of [-1, 1]) cdjTurned(b, 4, k * 3.2, k * 3.5, [[4.4 - e, 0.2 + e, CDJ.glow], [4.8, 0.2 + e, CDJ.glow]], Math.PI / 4, CDJ_LIT); cdjFace(b, cdjWallAt(0, 0, 0, 5.6 + e), cdjRing(6, 0, g + 3.2, 0.3, 0), CDJ_OUT, CDJ.lamp, CDJ_LIT); };
  // The panes of the cab, in both its sides.
  const cab = () => { for (const a of [-Math.PI / 2, Math.PI / 2]) cdjRect(b, cdjWallAt(-0.9, 0, a, 1.31), -0.6, 0.6, g + 2.55, g + 3.25, 0.02 + e, lit ? CDJ.glow : CDJ.pane, lit ? CDJ_LIT : -1); };
  if (lit) { lamps(); cab(); return; }
  b.boxFaces(55, 0, CDJ_DEEP / 2 + 0.17, 0, 14.6, -CDJ_DEEP + 0.34, 8.6, 0xa09a8c); for (let i = 0; i < 5; i++) b.boxFaces(7, -6 + i * 3, 0.38, 0, 0.4, 0.14, 2.6, 0x5a4030); for (const z of [-0.75, 0.75]) b.boxFaces(52, 0, 0.49, z, 13.4, 0.14, 0.1, 0x8a8a84);
  // The engine: its frame, boiler, cab, stack, dome, pilot and wheels.
  const wheel = (x: number, r: number, z: number) => { const P = cdjWallAt(x, 0, z > 0 ? Math.PI / 2 : -Math.PI / 2, Math.abs(z)); cdjFace(b, P, cdjRing(r > 0.5 ? 8 : 6, 0, g + r + 0.01, r, 0), CDJ_OUT, red); if (r > 0.5) cdjFace(b, P, cdjRing(4, 0, g + r, r * 0.4, 0.02), CDJ_OUT, CDJ.brass); };
  b.boxFaces(48, 2.6, g + 0.98, 0, 6.2, 0.4, 1.5, black); const R = 0.86, yb = g + 2.05, B = (i: number, x: number): CdjP => [x, yb + R * Math.sin(i / 4 * Math.PI + 0.3927), R * Math.cos(i / 4 * Math.PI + 0.3927)];
  for (let i = 0; i < 8; i++) { if (i !== 5) b.quad(B(i, -0.2), B(i + 1, -0.2), B(i + 1, 5.5), B(i, 5.5), i > 4 ? shade(black, 0.8) : [0x3a4a48, 0x46585a, 0x46585a, 0x3a4a48, black][i], -1); if (i > 0 && i < 7) b.tri(...B(0, 5.5), ...B(i, 5.5), ...B(i + 1, 5.5), 0x4a5454, [1, 0, 0]); }
  b.boxFaces(51, -0.9, g + 1.78, 0, 1.9, 1.3, 2.64, red); b.boxFaces(51, -0.9, g + 2.92, 0, 1.8, 1, 2.62, red); cab(); b.box(-0.9, g + 3.5, 0, 2.5, 0.16, 3, black);
  cdjTurned(b, 5, 4.5, 0, [[yb + 0.6, 0.24, black], [g + 4.1, 0.55, black], [g + 4.3, 0, black]]); cdjTurned(b, 5, 2.2, 0, [[yb + 0.7, 0.42, CDJ.brass], [g + 3.3, 0.36, CDJ.brass], [g + 3.55, 0, CDJ.brass]]);
  b.boxFaces(55, 5.3, g + 3.2, 0, 0.56, 0.74, 0.72, black); b.box(5.75, g + 1, 0, 0.3, 0.36, 2.3, red); for (const k of [-1, 1]) b.tri(5.92, g + 0.95, k * 1.05, 6.75, g + 0.08, 0, 5.92, g + 0.08, k * 1.15, shade(red, k > 0 ? 0.85 : 1), [1, 0.5, k]); b.tri(5.92, g + 0.95, 1.05, 5.92, g + 0.95, -1.05, 6.75, g + 0.08, 0, shade(red, 1.1), [1, 1, 0]);
  for (const z of [-1, 1]) { for (const x of [0.4, 2]) wheel(x, 0.78, z); for (const x of [3.6, -5.4, -4.05, -2.7]) wheel(x, 0.45, z); b.boxFaces(z > 0 ? 20 : 36, 2.2, g + 0.8, z * 1.08, 3.6, 0.14, 0.1, 0xb8bcb8); b.boxFaces(z > 0 ? 23 : 39, 4.75, g + 0.98, z * 0.97, 1.1, 0.55, 0.5, black); }
  b.boxFaces(50, -4.05, g + 1.05, 0, 4, 0.28, 2.2, black); b.boxFaces(55, -4.05, g + 1.95, 0, 3.8, 1.5, 2.3, CDJ.green); cdjTurned(b, 4, -4.05, 0, [[g + 2.69, 1.35, 0x4a3426], [g + 3.2, 0, 0x4a3426]], Math.PI / 4); for (const a of [-Math.PI / 2, Math.PI / 2]) { const P = cdjWallAt(-4.05, 0, a, 1.15); cdjFace(b, P, cdjRing(4, 0, g + 1.95, 0.55, 0.02, 0), CDJ_OUT, CDJ.brass); cdjFace(b, P, cdjRing(4, 0, g + 1.95, 0.36, 0.04, 0), CDJ_OUT, red); }
  // The shelter: log posts on stone feet, beams, trusses at its ends, and a shake roof over them.
  const ye = 5.6, yr = 8.2, l = 7.2, w = 4.5;
  for (const x of [-6.4, 6.4]) for (const z of [-3.5, 3.5]) { cdjTurned(b, 4, x, z, [[0.3, 0.75, CDJ.stone], [1.1, 0.4, CDJ.stone]], Math.PI / 4); b.boxFaces(51, x, 3.15, z, 0.44, 4.4, 0.44, CDJ.log); cdjPlank(b, [x, 3.9, z], [x - Math.sign(x) * 1.6, 5.4, z], 0.26, [0, 0, 1], CDJ.log); }
  for (const z of [-3.5, 3.5]) b.box(0, 5.5, z, 13.8, 0.36, 0.5, 0x9a6e44);
  for (const k of [-1, 1]) { const z0 = k * w, y0 = ye - 0.16; for (const [d, c] of [[0, 0x7a5a44], [0.22, CDJ.shake]] as const) { const q: [CdjP, CdjP, CdjP, CdjP] = [[-l, y0 + d, z0], [l, y0 + d, z0], [l, yr + d, 0], [-l, yr + d, 0]]; if ((k > 0) === d > 0) b.quad(...q, c, -1); else b.quad(q[3], q[2], q[1], q[0], c, -1); } cdjFace(b, cdjWallAt(0, 0, k * Math.PI / 2, w), [[-l, y0, 0], [l, y0, 0], [l, y0 + 0.22, 0], [-l, y0 + 0.22, 0]], CDJ_OUT, CDJ.red); for (const x of [-l, l]) cdjFace(b, (u, y, d) => [x + Math.sign(x) * d, y, u], [[z0, y0, 0], [0, yr, 0], [0, yr + 0.22, 0], [z0, y0 + 0.22, 0]], CDJ_OUT, CDJ.red); }
  for (const x of [-6.4, 6.4]) { const n = Math.sign(x); b.boxFaces(15, x, 5.74, 0, 0.3, 0.3, 7.5, 0x9a6e44); b.boxFaces(51, x, 6.95, 0, 0.26, 2.2, 0.26, CDJ.log); for (const k of [-1, 1]) cdjPlank(b, [x + n * 0.06, 5.95, k * 0.1], [x + n * 0.06, 6.98, k * 1.9], 0.26, [1, 0, 0], CDJ.log); }
  // The bell at the engine's end, and a lamp under each long beam.
  cdjPlank(b, [6.4, 6.2, 0], [7.05, 6.2, 0], 0.16, [0, 0, 1], CDJ.iron); cdjTurned(b, 5, 6.95, 0, [[5.4, 0.42, CDJ.brass], [5.95, 0.2, CDJ.brass], [6.15, 0, CDJ.brass]]);
  lamps(); for (const k of [-1, 1]) cdjTurned(b, 4, k * 3.2, k * 3.5, [[4.78, 0.42, CDJ.tin], [5.36, 0, CDJ.tin]], Math.PI / 4);
};
const CDJ_DRAW: readonly CdjMark[] = [cdjTank, cdjLookout, cdjEngine], CDJ_NAMES = ["the railway water tower", "the fire lookout", "the old engine"];
const cdjMarks = (): CityMark[] => CDJ_MARKS.map(([x, z, rot, kind], i) => ({ name: `${CDJ_NAMES[kind]}, ${i}`, at: [x, z, rot] as const, draw(b: Batch) { CDJ_DRAW[kind](b, false); }, lights(b: Batch) { CDJ_DRAW[kind](b, true); } }));

export const CDJ_DRESS: CityDress = {
  draws: {
    // What a building's front has, on its own frame: u from its left and d out of it.
    cdjFront(r, _g, s) {
      const w = r.w as number, p = r.p as number[];
      for (let i = 0; i + 6 < p.length; i += 7) { const [k, a, e, y0, y1, o, v] = p.slice(i, i + 7); CDJ_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); }
    },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") cdjWorks(s, r, cdjCm(t)); },
    dock(r, _g, s, _rnd, t) { cdjDock(s, r, cdjCm(t)); },
    warehouse(r, _g, s, _rnd, t) { cdjWarehouse(s, r, cdjCm(t)); },
  },
  building(s, R, b, rnd) { drawHillHouse("loghill", s, R, b, rnd); },
  // A peeled log post in a stone foot, with an iron band, a braced arm to the street and a tin shade under its end.
  lamp(s, x, z, hx, hz) {
    const l = Math.hypot(hx - x, hz - z) || 1, dx = (hx - x) / l, dz = (hz - z) / l, a = Math.atan2(dz, dx), at = (d: number, y: number): CdjP => [x + dx * d, y, z + dz * d], q = Math.PI / 6;
    cdjTurned(s, 5, x, z, [[CURB_H, 0.17, CDJ.log], [8.2, 0.12, CDJ.log], [8.35, 0, 0xd8b078]], a); cdjBeam(s, at(-0.35, 7.85), at(l + 0.1, 7.85), 0.13, CDJ.log);
    cdjTurned(s, 6, hx, hz, [[7.2, 0.46, CDJ.tin], [7.62, 0.05, CDJ.tin]], q); cdjTurned(s, 4, hx, hz, [[7.0, 0.1, CDJ.lamp], [7.42, 0.2, CDJ.lamp]], a, CDJ_LAMP);
    const fine = s.mark(); cdjTurned(s, 4, x, z, [[CURB_H, 0.34, CDJ.stone], [0.8, 0.26, CDJ.stone]], a + Math.PI / 4); cdjTurned(s, 5, x, z, [[2.6, 0.175, CDJ.red], [2.9, 0.175, CDJ.red]], a);
    cdjBeam(s, at(0.08, 6.7), at(Math.min(1.25, l * 0.6), 7.8), 0.1, CDJ.log); s.boxFaces(51, hx, 7.7, hz, 0.05, 0.2, 0.05, CDJ.iron); cdjTurned(s, 6, hx, hz, [[7.41, 0.1, CDJ.cream], [7.19, 0.44, CDJ.cream]], q);
    s.fineFrom(fine);
  },
  marks: cdjMarks,
  markReach: 700,
};
