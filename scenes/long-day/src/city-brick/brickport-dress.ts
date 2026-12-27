// Brickport's own drawing (docs/long-day-cities.md, "A city's own dressing"): what tools/streetledges.ts hangs on its
// fronts, its streetlight, its three kinds of landmark and its works' trim. Every top-level name starts with "bkp",
// "BKP" or "Bkp", since the build joins all modules in one scope.
//
// Most of it is drawn on a wall through a BkpWall, which gives the point u m to the right and y m up on the wall, d m
// out of it, for a flat wall, a facet of a round tower and a sign alike.
import type { CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import { shade } from "../colour.ts";
import type { Batch } from "../geom.ts";
import { BAY } from "../facade.ts";
import { FACADE } from "../facadetiles.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { drawHillHouse } from "../designs.ts";
import { BKP_BOARDS, BKP_MARKS, BKP_SIGNS } from "./brickport-look.ts";

type BkpP = readonly [number, number, number];
type BkpWall = (u: number, y: number, d: number) => BkpP;
const BKP = { rose: 0xb8604a, buff: 0xd0a870, plum: 0x7a3f42, cream: 0xe8d8b4, green: 0x2f6f62, iron: 0x2b2f31, gold: 0xe0a83c, slate: 0x4f565c, tile: 0x8a4a3a, globe: 0xffe6b4, pane: 0x3c4a52, glow: 0xf0a850 };
const BKP_LIT = -6;   // the aux tag of a face that shines in its own colour after dark
const bkpDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 125;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z). A round tower's r is by the height.
const bkpWallAt = (x: number, z: number, a: number, r: number | ((y: number) => number)): BkpWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => { const o = (typeof r === "number" ? r : r(y)) + d; return [x + c * o + s * u, y, z + s * o - c * u]; };
};
// A flat piece on a wall: its corners as u, y pairs, anticlockwise.
function bkpFlat(b: Batch, P: BkpWall, q: readonly number[], d: number, c: number, tag = -1) { b.quad(P(q[0], q[1], d), P(q[2], q[3], d), P(q[4], q[5], d), P(q[6], q[7], d), c, tag); }
const bkpRect = (b: Batch, P: BkpWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => bkpFlat(b, P, [u0, y0, u1, y0, u1, y1, u0, y1], d, c, tag);
const bkpGem = (b: Batch, P: BkpWall, u: number, y: number, hw: number, hh: number, d: number, c: number, tag = -1) => bkpFlat(b, P, [u, y - hh, u + hw, y, u, y + hh, u - hw, y], d, c, tag);
// A square iron bar from p to q, `t` thick: its four long sides.
function bkpBar(b: Batch, p: BkpP, q: BkpP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, h = t / 2, up = Math.abs(v[1]) > 0.95 * l;
  const k = Math.hypot(v[0], v[2]) || 1, e = up ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h];
  const f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: BkpP, i: number): BkpP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
// A round tower of n facets about (x, z): its outline as height and radius pairs from the foot up, and each band's colour.
type BkpTurn = readonly (readonly [y: number, r: number, c: number])[];
function bkpTurned(b: Batch, n: number, x: number, z: number, T: BkpTurn) {
  const P = (i: number, r: number, y: number): BkpP => [x + r * Math.cos(i / n * 6.28319), y, z + r * Math.sin(i / n * 6.28319)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], a = P(i + 1, r0, y0), e = P(i, r0, y0), g = P(i, r1, y1), h = P(i + 1, r1, y1), o = (i + 0.5) / n * 6.28319;
    if (r1 < 0.01) b.tri(...a, ...e, ...g, c, [Math.cos(o), 1, Math.sin(o)]); else b.quad(a, e, g, h, c, -1);
  }
}
// Facet i of such a tower, as a wall.
const bkpFacet = (n: number, i: number, x: number, z: number, T: BkpTurn): BkpWall => bkpWallAt(x, z, (i + 0.5) / n * 6.28319, (y) => {
  let k = 0; while (k + 2 < T.length && T[k + 1][0] < y) k++;
  return (T[k][1] + (T[k + 1][1] - T[k][1]) * (y - T[k][0]) / (T[k + 1][0] - T[k][0])) * Math.cos(Math.PI / n);
});

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second,
// 2 the third and 3 the tile's own. A piece of six numbers is a bar from one point to another with its width,
// and one of nine is a quad's corners, anticlockwise.
const bkpBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const BKP_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a stack of bricks
  [bkpBox(0, 0.04, 0.16, 0.33, 0.36), bkpBox(1, 0.36, 0.16, 0.64, 0.36), bkpBox(0, 0.67, 0.16, 0.96, 0.36), bkpBox(1, 0.2, 0.4, 0.48, 0.6), bkpBox(0, 0.52, 0.4, 0.8, 0.6), bkpBox(0, 0.36, 0.64, 0.64, 0.84)],
  // a trowel
  [[0, 0.06, 0.06, 0.6, 0.24, 0.62, 0.62, 0.24, 0.6], [0, 0.58, 0.58, 0.74, 0.7, 0.08], [1, 0.7, 0.7, 0.93, 0.93, 0.16]],
  // a jug
  [[0, 0.3, 0.08, 0.66, 0.08, 0.78, 0.4, 0.18, 0.4], [0, 0.18, 0.4, 0.78, 0.4, 0.6, 0.7, 0.36, 0.7], [0, 0.38, 0.7, 0.58, 0.7, 0.66, 0.92, 0.28, 0.92], bkpBox(1, 0.19, 0.34, 0.77, 0.44), [0, 0.6, 0.82, 0.88, 0.74, 0.08], [0, 0.87, 0.76, 0.76, 0.5, 0.08]],
  // a fish
  [[0, 0.03, 0.5, 0.34, 0.24, 0.72, 0.5, 0.34, 0.78], [0, 0.6, 0.5, 0.95, 0.2, 0.84, 0.5, 0.95, 0.8], [1, 0.42, 0.34, 0.42, 0.66, 0.07], bkpBox(3, 0.18, 0.5, 0.26, 0.58)],
  // an anchor
  [[0, 0.5, 0.12, 0.5, 0.78, 0.11], [0, 0.26, 0.64, 0.74, 0.64, 0.1], [1, 0.5, 0.74, 0.62, 0.86, 0.5, 0.98, 0.38, 0.86], [0, 0.5, 0.1, 0.18, 0.28, 0.11], [0, 0.5, 0.1, 0.82, 0.28, 0.11], [0, 0.04, 0.26, 0.3, 0.26, 0.17, 0.52, 0.12, 0.44], [0, 0.7, 0.26, 0.96, 0.26, 0.88, 0.44, 0.83, 0.52]],
  // a bell
  [bkpBox(1, 0.41, 0.06, 0.59, 0.22), [0, 0.08, 0.2, 0.92, 0.2, 0.75, 0.4, 0.25, 0.4], [0, 0.25, 0.4, 0.75, 0.4, 0.64, 0.82, 0.36, 0.82], [1, 0.36, 0.82, 0.64, 0.82, 0.56, 0.95, 0.44, 0.95]],
  // a key
  [[0, 0.28, 0.24, 0.54, 0.5, 0.28, 0.76, 0.02, 0.5], [3, 0.28, 0.38, 0.4, 0.5, 0.28, 0.62, 0.16, 0.5], [0, 0.48, 0.5, 0.96, 0.5, 0.11], [0, 0.76, 0.48, 0.76, 0.26, 0.1], [0, 0.91, 0.48, 0.91, 0.2, 0.1]],
  // a loaf
  [[0, 0.06, 0.2, 0.94, 0.2, 0.96, 0.5, 0.04, 0.5], [0, 0.04, 0.5, 0.96, 0.5, 0.8, 0.8, 0.2, 0.8], [1, 0.24, 0.42, 0.34, 0.7, 0.08], [1, 0.46, 0.42, 0.56, 0.7, 0.08], [1, 0.68, 0.42, 0.78, 0.7, 0.08]],
  // a boot
  [[0, 0.24, 0.2, 0.92, 0.2, 0.86, 0.42, 0.24, 0.5], [0, 0.24, 0.42, 0.56, 0.42, 0.6, 0.92, 0.2, 0.92], bkpBox(1, 0.17, 0.78, 0.62, 0.94), bkpBox(1, 0.22, 0.08, 0.44, 0.2)],
  // a cup on its saucer, steaming
  [[0, 0.28, 0.22, 0.6, 0.22, 0.74, 0.62, 0.14, 0.62], [0, 0.68, 0.56, 0.9, 0.52, 0.08], [0, 0.89, 0.54, 0.64, 0.34, 0.08], [1, 0.12, 0.08, 0.76, 0.08, 0.9, 0.18, 0, 0.18], [1, 0.34, 0.7, 0.34, 0.92, 0.07], [1, 0.54, 0.7, 0.54, 0.92, 0.07]],
  // the sun coming up
  [[0, 0.22, 0.22, 0.78, 0.22, 0.64, 0.5, 0.36, 0.5], ...[0, 45, 90, 135, 180].map((g, i) => { const a = g * Math.PI / 180, P = (r: number, e: number) => [0.5 + r * Math.cos(a + e), 0.25 + r * Math.sin(a + e)]; return [i % 2 ? 1 : 0, ...P(0.33, -0.17), ...P(0.5, -0.2), ...P(0.5, 0.2), ...P(0.33, 0.17)].map((v, j) => j && !(j % 2) ? Math.max(0.2, v) : v); }), bkpBox(1, 0.02, 0.08, 0.98, 0.17)],
  // a heron
  [[0, 0.06, 0.34, 0.44, 0.34, 0.64, 0.6, 0.36, 0.62], [0, 0.52, 0.52, 0.7, 0.68, 0.1], [0, 0.69, 0.64, 0.58, 0.86, 0.09], [0, 0.54, 0.87, 0.74, 0.87, 0.12], [1, 0.72, 0.88, 0.99, 0.8, 0.06], [1, 0.34, 0.38, 0.34, 0.04, 0.05], [1, 0.46, 0.38, 0.52, 0.04, 0.05]],
];
// The glazes on a board: pale ones on a dark board, and dark ones on a pale board.
const bkpPaints = (c: number) => bkpDark(c) ? [0xf6e8c4, BKP.gold, 0xd8705a, c] : [0x4a2430, 0x2f6058, 0x9a3f34, c];
// An emblem on a wall, `h` m square about (u, y).
function bkpEmblem(s: Batch, P: BkpWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  BKP_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) { bkpFlat(s, P, e.slice(1).map((v, i) => i % 2 ? Y(v) : X(v)), o, c, BKP_LIT); return; }
    const [, x0, y0, x1, y1, t] = e, l = Math.hypot(x1 - x0, y1 - y0), a = (x1 - x0) / l * t / 2, b = (y1 - y0) / l * t / 2;
    bkpFlat(s, P, [X(x0 + b), Y(y0 - a), X(x1 + b), Y(y1 - a), X(x1 - b), Y(y1 + a), X(x0 - b), Y(y0 + a)], o, c, BKP_LIT);
  });
}
const bkpBoardOf = (v: number) => BKP_BOARDS[Math.floor(v / BKP_SIGNS) % BKP_BOARDS.length];

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// A globe lamp, its middle at (x, y, z), under an iron cap.
function bkpGlobe(s: Batch, x: number, y: number, z: number, r: number, seg = 6) {
  s.aux.set(0, 0, BKP_LIT); s.lathe("bkpGlobe", [[0.5, 0], [1, 0.45], [0.55, 1]], x, y - r, z, r, r * 2, BKP.globe, seg); s.aux.set(0, 0, -1);
  s.cone(x, y + r * 1.1, z, r * 0.8, r * 0.6, BKP.iron, seg);
}
// The pieces of a bkpFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type BkpHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A plate on a wall: its face at d m out, and its four edges back to the wall.
function bkpPlate(s: Batch, P: BkpWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number) {
  const e = shade(c, 0.7); bkpRect(s, P, u0, u1, y0, y1, d, c);
  s.quad(P(u0, y0, 0), P(u0, y0, d), P(u0, y1, d), P(u0, y1, 0), e, -1); s.quad(P(u1, y0, d), P(u1, y0, 0), P(u1, y1, 0), P(u1, y1, d), e, -1);
  s.quad(P(u0, y1, d), P(u1, y1, d), P(u1, y1, 0), P(u0, y1, 0), e, -1); s.quad(P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, d), P(u0, y0, d), e, -1);
}
// A plaque of glazed tiles (its depths are odd, so that no trim's face lies in its plane): a taller tile with the emblem, in the middle or at one end, and a lower panel of raised letters
// on each side of it, edged with tiles of a second colour.
const bkpPlaque: BkpHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const h = y1 - y0, c = bkpBoardOf(v), paints = bkpPaints(c), rim = bkpDark(c) ? BKP.cream : BKP.green, kind = hash2(v, Math.round(a * 100), 3, 5);
  const P: BkpWall = (u, y, d) => [w / 2 - u, y, -o - d], m = kind < 0.6 ? (a + e) / 2 : kind < 0.8 ? a + h / 2 : e - h / 2, ym = (y0 + y1) / 2, lo = y0 + h * 0.15, hi = y1 - h * 0.15;
  const wings = [[a, m - h / 2], [m + h / 2, e]].filter(([p, q]) => q - p > 0.5);
  bkpPlate(s, P, m - h / 2, m + h / 2, y0, y1, 0.1367, rim);
  for (const [p, q] of wings) { bkpPlate(s, P, p, q, lo, hi, 0.0967, rim); bkpRect(s, P, p + 0.09, q - 0.09, lo + 0.09, hi - 0.09, 0.1123, c, BKP_LIT); }
  bkpRect(s, P, m - h * 0.41, m + h * 0.41, y0 + h * 0.09, y1 - h * 0.09, 0.1487, c, BKP_LIT);
  const fine = s.mark(), l = h * 0.2, step = l + h * 0.09;
  bkpEmblem(s, P, m, ym, h * 0.7, 0.1607, v % BKP_SIGNS, paints);
  // (The letters are plain bars, a tall one at the head of each word.)
  wings.forEach(([p, q], k) => {
    const n = Math.min(8, Math.floor((q - p - 0.4) / step)), at = (p + q - n * step + h * 0.09) / 2, gap = n > 5 ? 2 + Math.floor(hash2(v, k, 4, 7) * (n - 4)) : -1;
    for (let i = 0; i < n; i++) if (i !== gap) bkpRect(s, P, at + i * step, at + i * step + l * (hash2(i, v, 9, k) < 0.3 ? 0.55 : 1), ym - h * 0.17, ym + h * (i && i !== gap + 1 ? 0.1 : 0.2), 0.1243, paints[i === 0 ? 1 : 0], BKP_LIT);
  });
  s.fineFrom(fine);
};
// A tiled shield, roundel or arched tile that hangs from an iron arm over the pavement, its emblem on both sides and a
// small globe at the arm's end. Its outline is by its number, and the emblem's middle and size by the outline.
const BKP_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[0.5, 0], [0.92, 0.32], [1, 1], [0.5, 0.93], [0, 1], [0.08, 0.32]], y: 0.6, k: 0.6 },
  { at: [[0.3, 0], [0.7, 0], [1, 0.3], [1, 0.7], [0.7, 1], [0.3, 1], [0, 0.7], [0, 0.3]], y: 0.5, k: 0.62 },
  { at: [[0, 0], [1, 0], [1, 0.66], [0.74, 1], [0.26, 1], [0, 0.66]], y: 0.46, k: 0.66 },
];
const bkpHanger: BkpHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a, h = y1 - y0, c = bkpBoardOf(v), paints = bkpPaints(c), rim = bkpDark(c) ? BKP.cream : BKP.green, zm = -o - 0.16 - h / 2, H = BKP_HANGERS[v % 3], y = y1 + 0.13;
  for (const k of [-1, 1]) {
    const P: BkpWall = (u, q, d) => [x + k * (0.05 + d), q, zm - k * u];
    // (A fan of quads fills the outline, and a smaller one on it leaves a border, which stays dark at night.)
    for (const [d, m, col, tag] of [[0, 1, rim, -1], [0.012, 0.83, c, BKP_LIT]]) for (let i = 1; i + 1 < H.at.length; i += 2) {
      const E = [0, i, i + 1, i + 2].flatMap((j) => [(H.at[j][0] - 0.5) * m * h, y0 + (0.5 + (H.at[j][1] - 0.5) * m) * h]);
      bkpFlat(s, P, E, d, col, tag);
    }
  }
  const fine = s.mark();
  H.at.forEach((p, i) => { const q = H.at[(i + 1) % H.at.length], at = (r: readonly [number, number], k: number): BkpP => [x + k * 0.05, y0 + r[1] * h, zm + (r[0] - 0.5) * h]; s.quad(at(p, 1), at(q, 1), at(q, -1), at(p, -1), shade(rim, 0.6), -1); });
  s.boxFaces(15, x, y, (zm - h / 2 - 0.12 - o) / 2, 0.055, 0.055, h / 2 + 0.12 - o - zm, BKP.iron);
  for (const k of [-1, 1]) bkpEmblem(s, (u, q, d) => [x + k * (0.05 + d), q, zm - k * u], 0, y0 + H.y * h, h * H.k, 0.024, v % BKP_SIGNS, paints);
  s.boxFaces(3, x, y - 0.08, zm, 0.03, 0.18, h * 0.5, BKP.iron);
  s.aux.set(0, 0, BKP_LIT); s.lathe("bkpBead", [[0, 0], [1, 0.5], [0, 1]], x, y - 0.1, zm - h / 2 - 0.16, 0.1, 0.2, BKP.globe, 4); s.aux.set(0, 0, -1);
  s.fineFrom(fine);
};
// A globe by a door, on an iron arm that swings up from a tiled plate.
const bkpDoorLamp: BkpHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, P: BkpWall = (u, y, d) => [x - u, y, -o - d], z = -o - 0.3;
  bkpPlate(s, P, -0.1, 0.1, y0 - 0.32, y0 + 0.06, 0.04, BKP.green);
  bkpBar(s, [x, y0 - 0.2, -o - 0.03], [x, y0 - 0.12, z], 0.05, BKP.iron);
  s.cone(x, y0 - 0.12, z, 0.1, 0.16, BKP.iron, 5, Math.PI); bkpGlobe(s, x, y0 + 0.14, z, 0.18);
};
const BKP_HUNG: readonly (BkpHung | null)[] = [null, bkpPlaque, bkpHanger, bkpDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes and lamps alone, a little proud, which
// are what shines after dark. The feet go 3 m into the ground for a slope.
const BKP_DEEP = -3;
// A window or a doorway with an arched head, `hw` m half as wide, in a frame of `c` (none: it has no frame).
function bkpArch(b: Batch, P: BkpWall, u: number, y0: number, y1: number, hw: number, lit: boolean, c?: number, glow = BKP.glow) {
  const one = (g: number, d: number, col: number) => { const s = y1 - hw * 0.9; bkpRect(b, P, u - hw - g, u + hw + g, y0 - g * 0.6, s, d, col); bkpFlat(b, P, [u - hw - g, s, u + hw + g, s, u + hw * 0.45, y1 + g, u - hw * 0.45, y1 + g], d, col); };
  if (lit) { one(-0.06, 0.12, glow); return; }
  if (c !== undefined) one(0.24, 0.04, c); one(0, 0.08, BKP.pane);
}
// A gable that goes up in steps of `h` m, its foot at y, `t` m thick along the axis it faces: the half width of each step.
function bkpSteps(b: Batch, x: number, y: number, z: number, H: readonly number[], h: number, t: number, turned: boolean, c: number, cap: number) {
  H.forEach((w, i) => { const e = t - i * 0.05; b.boxOpen(3, x, y + (i + 0.5) * h, z, turned ? e : w * 2, h, turned ? w * 2 : e, i % 2 ? cap : c); });
}
const BKP_SIDES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // the walls that face -z, +x, +z and -x
// Two bottle ovens, one a little lower, a stepped gatehouse between them and their chimney behind.
const bkpOven = (k: number, c: number, e: number): BkpTurn => ([[BKP_DEEP, 3.95, c], [4.6, 4.05, e], [5.3, 4.1, c], [9.4, 3.45, e], [10.1, 3.28, c], [14.8, 1.72, e], [15.5, 1.55, c], [19.2, 1.25, e], [21, 1.55, c]] as const).map(([y, r, q]) => [y > 0 ? y * k : y, r, q] as const);
const BKP_STACK: BkpTurn = [[BKP_DEEP, 1.6, BKP.plum], [9, 1.3, BKP.cream], [10.4, 1.26, BKP.rose], [19, 1.04, BKP.cream], [20.4, 1.0, BKP.rose], [28, 0.84, BKP.cream], [30, 1.2, BKP.plum]];
function bkpKilns(b: Batch, lit: boolean) {
  for (const [x, k, c, e, n] of [[-4.55, 1, BKP.rose, BKP.cream, 9], [4.55, 0.88, BKP.buff, BKP.plum, 9]]) {
    const T = bkpOven(k, c, e), z = 0.4;
    if (!lit) {
      bkpTurned(b, n, x, z, T); bkpTurned(b, n, x, z, [[21 * k - 0.4, 1.4, BKP.iron], [21 * k - 0.3, 0, BKP.iron]]);
      for (let i = 0; i < n; i++) bkpGem(b, bkpFacet(n, i, x, z, T), 0, 7.35 * k, 0.8, 1.35, 0.05, e);
    }
    for (const i of x < 0 ? [5, 7] : [6, 8]) bkpArch(b, bkpFacet(n, i, x, z, T), 0, 0.2, 2.9, 0.72, lit, e, 0xf08038);
  }
  if (!lit) {
    bkpTurned(b, 6, 0, 5.4, BKP_STACK);
    b.boxFaces(51, 0, (4.4 + BKP_DEEP) / 2, -4.2, 5, 4.4 - BKP_DEEP, 3.4, BKP.plum);
    bkpSteps(b, 0, 4.35, -5.6, [2.6, 1.7, 0.8], 0.95, 0.7, false, BKP.plum, BKP.cream);
    for (const k of [-1, 1]) { const q = [[k * 2.6, 4.4, -2.4], [k * 2.6, 4.4, -5.3], [0, 6.5, -5.3], [0, 6.5, -2.4]]; if (k < 0) q.reverse(); b.quad(q[0], q[1], q[2], q[3], BKP.tile, -1); }
  }
  const P = bkpWallAt(0, -4.2, BKP_SIDES[0], 1.75); bkpArch(b, P, 0, 0.1, 3.4, 1, lit, BKP.cream); bkpArch(b, bkpWallAt(0, -4.2, BKP_SIDES[0], 1.76), 0, 4.8, 6, 0.36, lit);
  if (lit) bkpTurned(b, 9, -4.55, 0.4, [[20.2, 1.5, 0xb85a28], [21.02, 1.62, 0xb85a28]]);   // (the glow of the oven that is firing)
}
// A water tower of patterned brick: a shaft with bands, a tank that flares out over it with a lattice of glazed tile, and a tiled cone.
const BKP_TANK: BkpTurn = [[BKP_DEEP, 3.7, BKP.plum], [2, 3.5, BKP.cream], [2.5, 3.15, BKP.rose], [7.6, 3, BKP.cream], [8.4, 2.98, BKP.rose], [13, 2.85, BKP.plum], [15.6, 4.3, BKP.cream], [16.3, 4.3, BKP.rose], [20.2, 4.3, BKP.green], [20.6, 4.85, BKP.tile], [23, 2.45, BKP.green], [23.5, 2.1, BKP.tile], [26, 0, BKP.tile]];
function bkpTank(b: Batch, lit: boolean) {
  const n = 12;
  if (!lit) {
    bkpTurned(b, n, 0, 0, BKP_TANK); b.lathe("bkpBead", [[0, 0], [1, 0.5], [0, 1]], 0, 25.6, 0, 0.36, 1, BKP.gold, 5);
    for (let i = 0; i < n; i++) { const P = bkpFacet(n, i, 0, 0, BKP_TANK); bkpGem(b, P, 0, 18.25, 0.98, 1.7, 0.03, BKP.cream); bkpGem(b, P, 0, 18.25, 0.5, 0.87, 0.06, BKP.green); }
  }
  // (After dark the tank's green tiles are floodlit.)
  else for (let i = 0; i < n; i++) bkpGem(b, bkpFacet(n, i, 0, 0, BKP_TANK), 0, 18.25, 0.5, 0.87, 0.1, 0x3f8a74);
  for (let i = 2; i < n; i += 3) { const P = bkpFacet(n, i, 0, 0, BKP_TANK); bkpArch(b, P, 0, 9.6, 12.2, 0.42, lit); bkpArch(b, P, 0, i === 8 ? 0.1 : 3.6, i === 8 ? 3 : 6.2, i === 8 ? 0.75 : 0.42, lit, i === 8 ? BKP.gold : undefined); }
}
// The old brick exchange: a hall under stepped gables, and at its corner a clock tower under a green spire.
function bkpClock(b: Batch, P: BkpWall, y: number, r: number, lit: boolean) {
  const face = (R: number, d: number, c: number) => { const q = R * 0.414; for (const v of [[-q, -R, q, -R, R, -q, -R, -q], [-R, -q, R, -q, R, q, -R, q], [-R, q, R, q, q, R, -q, R]]) bkpFlat(b, P, v.map((e, i) => i % 2 ? y + e : e), d, c); };
  if (lit) face(r * 0.96, 0.14, 0xfff0c0); else { face(r * 1.22, 0.05, BKP.gold); face(r, 0.1, 0xf6ecd0); }
  const d = lit ? 0.17 : 0.13, k = r * 0.08; bkpRect(b, P, -k, k, y - k, y + r * 0.8, d, 0x2a2426); bkpFlat(b, P, [0, y - k, r * 0.55, y + r * 0.2, r * 0.5, y + r * 0.36, 0, y + k], d + 0.01, 0x2a2426);
}
function bkpExchange(b: Batch, lit: boolean) {
  const X = 6.7, z0 = -4.4, z1 = 6.9, top = 9, zc = (z0 + z1) / 2, tx = -4.4, tz = -4.6, R = 2.6, D = BKP_DEEP;
  const hall = [bkpWallAt(0, zc, BKP_SIDES[0], zc - z0), bkpWallAt(0, zc, 0, X), bkpWallAt(0, zc, BKP_SIDES[2], z1 - zc), bkpWallAt(0, zc, Math.PI, X)], half = [X, zc - z0, X, zc - z0];
  if (!lit) {
    // (The front's end behind the tower is left out. u runs towards -x on it.)
    hall.forEach((P, i) => { const h = half[i], u1 = i ? h : 1.9; bkpRect(b, P, -h, u1, D, top, 0, BKP.rose); for (const y of [1.6, 8.3]) bkpRect(b, P, -h, u1, y - 0.25, y + 0.25, 0.03, BKP.cream); });
    for (const z of [z0 + 0.3, z1 - 0.3]) bkpSteps(b, 0, top - 0.02, z, [X + 0.1, 5.4, 4.05, 2.7, 1.3], 1.5, 0.8, false, BKP.rose, BKP.buff);
    b.quad([X, top, z1 - 0.5], [X, top, z0 + 0.5], [0, 15, z0 + 0.5], [0, 15, z1 - 0.5], BKP.tile, -1); b.quad([-X, top, z0 + 0.5], [-X, top, z1 - 0.5], [0, 15, z1 - 0.5], [0, 15, z0 + 0.5], BKP.tile, -1);
  }
  for (const u of [0.3, -2.3, -4.9]) bkpArch(b, hall[0], u, u === -2.3 ? 0.1 : 2.6, 7.4, 0.85, lit, BKP.cream);
  for (const u of [-3.4, 0, 3.4]) { bkpArch(b, hall[1], u, 2.6, 7.4, 0.85, lit); if (u !== -3.4) bkpArch(b, hall[3], u, 2.6, 7.4, 0.85, lit); }
  bkpArch(b, bkpWallAt(0, z0 + 0.3, BKP_SIDES[0], 0.45), -0.4, 10.4, 13.6, 0.7, lit);
  BKP_SIDES.forEach((a, i) => {
    const P = bkpWallAt(tx, tz, a, R), out = i === 0 || i === 3;
    if (!lit) {
      for (const [y0, y1, c] of [[D, 7.4, BKP.rose], [7.4, 8.2, BKP.cream], [8.2, 15.6, BKP.rose], [15.6, 16.4, BKP.cream], [16.4, 21.6, BKP.plum]]) if (out || y1 > 8) bkpRect(b, P, -R, R, y0, y1, 0, c);
      // (A gable of two steps over each clock.)
      const g = bkpWallAt(tx, tz, a, R - 0.3)(0, 0, 0), t = i % 2 === 1; bkpSteps(b, g[0], 21.55, g[2], [t ? R - 0.72 : R + 0.06, 1.3], 1.1, 0.74, t, BKP.plum, BKP.cream);
    }
    bkpClock(b, P, 19, 1.5, lit); for (const u of [-0.95, 0.95]) bkpArch(b, P, u, i === 0 || i === 3 ? 9.4 : 12.4, 14.6, 0.42, lit);
  });
  if (lit) return;
  const S = (r: number, y: number, k: number): BkpP => [tx + (k === 1 || k === 2 ? r : -r), y, tz + (k > 1 ? r : -r)];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; b.quad(S(2.3, 21.6, n), S(2.3, 21.6, k), S(1.5, 24.4, k), S(1.5, 24.4, n), BKP.green, -1); b.quad(S(1.5, 24.4, n), S(1.5, 24.4, k), S(0.05, 29.4, k), S(0.05, 29.4, n), shade(BKP.green, 1.1), -1); }
  b.lathe("bkpBead", [[0, 0], [1, 0.5], [0, 1]], tx, 28.9, tz, 0.34, 1.1, BKP.gold, 5);
}
const BKP_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [bkpKilns, bkpTank, bkpExchange];
const bkpMarks = (): CityMark[] => BKP_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["kilns", "watertower", "exchange"][kind]}${i}`, at: [x, z, rot], draw(b) { BKP_MARK[kind](b, false); }, lights(b) { BKP_MARK[kind](b, true); } }));

// ---- the works ------------------------------------------------------------------------------------------
// A works' corrugated walls get a brick skin up to their windows, with a pattern, brick piers, and along the front a parapet
// with steps, teeth or one stepped gable, and a tile plaque. The doorway keeps its corrugated shutter.
function bkpWorks(s: Batch, wall: number, x0: number, x1: number, z0: number, z1: number, top: number, rnd: () => number) {
  const w = x1 - x0, H = top - CURB_H, n = Math.max(1, Math.round(w / 7)), pitch = w / n, style = Math.floor(rnd() * 3), v = Math.floor(rnd() * BKP_SIGNS * BKP_BOARDS.length), sill = CURB_H + H * 0.54;
  const pale = bkpDark(wall) ? BKP.buff : BKP.cream, brick = shade(wall, 1.08), dark = shade(wall, 0.72), tile = FACADE.VICT_PLAIN, D = (z1 - z0) / 2;
  // (Where city.ts DRAW.lotBuilding puts the door.)
  const bays = Math.max(1, Math.round(w / BAY)), dx = bays > 1 ? x0 + w * Math.round(bays / 2) / bays : (x0 + x1) / 2, lintel = Math.min(sill - 0.3, CURB_H + 3.1);
  const F: BkpWall = (u, y, d) => [-u, y, z0 - d], skin = (P: BkpWall, u0: number, u1: number, y0: number, y1: number) => s.quad(P(u0, y0, 0.05), P(u1, y0, 0.05), P(u1, y1, 0.05), P(u0, y1, 0.05), brick, tile, Math.max(1, Math.round((u1 - u0) / 3.4)), (y1 - y0) / 3.4);
  skin(F, -x1, -dx - 1.7, CURB_H, sill); skin(F, -dx + 1.7, -x0, CURB_H, sill); skin(F, -dx - 1.7, -dx + 1.7, lintel, sill);
  // The piers, clear of the door.
  const foot = top - 0.5, pw = 0.8;
  for (let i = 0; i <= n; i++) {
    const c = Math.max(x0 + pw / 2 - 0.12, Math.min(x1 - pw / 2 + 0.12, x0 + i * pitch)); if (Math.abs(c - dx) < 1.7 + pw / 2) continue;
    s.boxFaces(35, c, (CURB_H + foot) / 2, z0 - 0.04, pw, foot - CURB_H, 0.44, dark);
  }
  // The parapet, and what stands on it.
  const zp = z0 + 0.03, yp = top + 0.72; s.boxOpen(3, (x0 + x1) / 2, (foot + yp) / 2, zp, w + 0.3, yp - foot, 0.8, brick);
  bkpRect(s, F, -x1 - 0.1, -x0 + 0.1, foot + 0.14, foot + 0.44, 0.385, pale);
  const gable = style === 2 || n === 1, mid = x0 + (Math.floor(n / 2) + 0.5) * pitch;
  if (gable) bkpSteps(s, mid, yp - 0.01, zp, [pitch * 0.42, pitch * 0.27, pitch * 0.13], 0.72, 0.7, false, brick, pale);
  else for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * pitch, h = pitch * 0.36;
    if (style) { for (const k of [-1, 1]) s.tri(c - h, yp, zp + k * 0.33, c + h, yp, zp + k * 0.33, c, yp + 1.5, zp + k * 0.33, brick, [0, 0, k]); s.quad([c - h, yp, zp - 0.33], [c - h, yp, zp + 0.33], [c, yp + 1.5, zp + 0.33], [c, yp + 1.5, zp - 0.33], pale, -1); s.quad([c + h, yp, zp + 0.33], [c + h, yp, zp - 0.33], [c, yp + 1.5, zp - 0.33], [c, yp + 1.5, zp + 0.33], pale, -1); }
    else if (i % 2 === 0 || n === 2) s.boxOpen(3, c, yp + 0.42, zp, h * 1.6, 0.86, 0.7, pale);
  }
  // The pattern: diamonds, or bands round the front.
  const lo = CURB_H + 0.5, hi = sill - 0.3;
  if (style === 1) for (const [u0, u1] of [[-x1, -dx - 1.7], [-dx + 1.7, -x0]]) for (const k of [0.3, 0.66, 0.98]) bkpRect(s, F, u0, u1, lo + (hi - lo) * k - 0.2, lo + (hi - lo) * k + 0.14, 0.065, pale);
  else for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * pitch, g = Math.min(pitch * 0.3, (hi - lo) * 0.62); if (Math.abs(c - dx) < 1.7 + g) continue;
    bkpGem(s, F, -c, (lo + hi) / 2, g, (hi - lo) / 2, 0.065, pale); bkpGem(s, F, -c, (lo + hi) / 2, g * 0.6, (hi - lo) * 0.3, 0.08, dark);
  }
  // The side walls, which show at a corner and across a yard.
  for (const P of [bkpWallAt(x0, (z0 + z1) / 2, Math.PI, 0), bkpWallAt(x1, (z0 + z1) / 2, 0, 0)]) {
    skin(P, -D, D, CURB_H, sill); bkpRect(s, P, -D, D, sill - 0.2, sill + 0.1, 0.07, pale);
    if (style === 1) bkpRect(s, P, -D, D, lo + (hi - lo) * 0.3 - 0.2, lo + (hi - lo) * 0.3 + 0.14, 0.065, pale);
    else if (D > 4) for (const k of [-0.45, 0.5]) bkpGem(s, P, k * D, (lo + hi) / 2, Math.min(D * 0.36, (hi - lo) * 0.62), (hi - lo) / 2, 0.065, pale);
  }
  // The plaque, on the gable or in the parapet's middle.
  const c = bkpBoardOf(v), q = gable ? 1.5 : 1.15, y = gable ? yp + 0.66 : yp - 0.3, d = 0.39;
  bkpRect(s, F, -mid - q / 2, -mid + q / 2, y - q / 2, y + q / 2, d, bkpDark(c) ? BKP.cream : BKP.green); bkpRect(s, F, -mid - q * 0.42, -mid + q * 0.42, y - q * 0.42, y + q * 0.42, d + 0.012, c, BKP_LIT);
  const fine = s.mark(); bkpEmblem(s, F, -mid, y, q * 0.7, d + 0.024, v % BKP_SIGNS, bkpPaints(c)); s.fineFrom(fine);
}

export const BKP_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    bkpFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7), n0 = s.mark(); BKP_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); if (k === 3) s.fineFrom(n0); }   // (A lamp by a door is too small to see from afar.)
    },
  },
  trim: { lotBuilding(r, _g, s, rnd, t) { if (r.use === "works") bkpWorks(s, r.wall as number, t.x0, t.x1, t.z0, t.z1, t.top, rnd); } },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope.)
  building(s, R, b, rnd) { drawHillHouse("clayhill", s, R, b, rnd); },
  // A streetlight is a cast-iron post on a tiled base, with a pair of globes hung from a crossbar at its arm's end.
  lamp(s, x, z, hx, hz) {
    const a = Math.atan2(x - hx, z - hz), l = Math.hypot(hx - x, hz - z), y = CURB_H, px = (hz - z) / l, pz = -(hx - x) / l;
    s.box(x, y + 0.42, z, 0.5, 0.9, 0.5, BKP.green, a); s.box(x, y + 4.4, z, 0.13, 6.9, 0.13, BKP.iron, a);
    for (const k of [-0.42, 0.42]) s.box(hx + px * k, 7.42, hz + pz * k, 0.4, 0.4, 0.4, BKP.cream, a);   // (a globe's core, which is all that shows from afar)
    const fine = s.mark();
    s.boxOpen(3, x, y + 0.92, z, 0.6, 0.14, 0.6, BKP.cream, a);
    s.lathe("bkpPost", [[1, 0], [0.5, 0.13], [0.72, 0.5], [0.38, 0.55], [0.34, 1]], x, y + 0.98, z, 0.25, 6.9, BKP.iron, 6);
    s.cone(x, 8.3, z, 0.15, 0.5, BKP.gold, 5);
    bkpBar(s, [x, 7.9, z], [hx, 7.9, hz], 0.08, BKP.iron); bkpBar(s, [x, 7, z], [x + (hx - x) * 0.55, 7.87, z + (hz - z) * 0.55], 0.06, BKP.iron);
    bkpBar(s, [hx - px * 0.5, 7.88, hz - pz * 0.5], [hx + px * 0.5, 7.88, hz + pz * 0.5], 0.07, BKP.iron);
    for (const k of [-0.42, 0.42]) bkpGlobe(s, hx + px * k, 7.42, hz + pz * k, 0.27, 5);
    s.fineFrom(fine);
  },
  marks: bkpMarks, markReach: 700,
};
