// What Sun Mesa draws beside the stock recipes (citydress.ts): Joshua trees, roadside figures, turning atoms, its
// streetlight, and the neon that tools/streetneon.ts hangs on its buildings. Every tube and bulb is in the chunk's lamp batch
// (signallamps.ts), which blinks and chases them, so the neon adds no draw call or light.
import type { CityDress } from "../citydress.ts";
import type { Drawer } from "../contents.ts";
import type { CityMover } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import type { Batch } from "../geom.ts";
import { shade } from "../colour.ts";
import { CURB_H } from "../grid.ts";
import { DC, NEON_FONT, pavementObstacle } from "../decor.ts";
import { PK } from "../cityprobes.ts";
import { NEON_BLINK, NEON_CHASE, NEON_STEADY } from "../signallamps.ts";
import { SMN_WORDS } from "./sun-mesa-look.ts";

const SMN = { cream: 0xf8efd8, red: 0xe2452c, teal: 0x1f9aa0, yel: 0xf6b92c, blue: 0x2f62b0, ink: 0x23262e, steel: 0xb9c2c6, bulb: 0xfff0c0 };
const SMN_NEON = [0xff3a4a, 0x35e6f0, 0xffb01c, 0xff5fc0, 0x58ff9a, 0xff7a2a], SMN_BOARD = [SMN.ink, 0xc23a24, 0x147a80, 0x244c90, 0x8a2f6a, 0xd8921c];
const SMN_LIT = -6;   // the aux tag of a face that shines in its own colour after dark

// A front's own wall: u runs from its left end as the street sees it, y up and `o` out from its line, in the recipe's frame.
interface SmnWall { w: number; at(u: number, y: number, o: number): [number, number, number] }
const smnWall = (w: number): SmnWall => ({ w, at: (u, y, o) => [w / 2 - u, y, -o] });
// A tube from (u0, y0) to (u1, y1) on the wall, `t` wide, standing `o` out: its front and, as a second thin face, its upper side.
function smnTube(W: SmnWall, u0: number, y0: number, u1: number, y1: number, o: number, t: number, c: number) {
  const L = DC.lamps, l = Math.hypot(u1 - u0, y1 - y0) || 1, a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  const P = (u: number, y: number) => W.at(u, y, o), p = P(u0 - a - b, y0 - b + a), q = P(u0 - a + b, y0 - b - a), r = P(u1 + a + b, y1 + b - a), v = P(u1 + a - b, y1 + b + a);
  L.tri(...p, ...q, ...r, c, [0, 0, -1], true); L.tri(...p, ...r, ...v, c, [0, 0, -1], true);
}
const smnWordW = (word: string, h: number) => h / 4 * (word.length * 2.9 - 0.9);
function smnWord(W: SmnWall, word: string, u: number, y: number, h: number, o: number, c: number, mode: number, seed: number) {
  const k = h / 4, u0 = u - smnWordW(word, h) / 2; DC.lamps.aux.set(seed, mode, 0);
  [...word].forEach((ch, i) => { for (const [a, b, d, e] of NEON_FONT[ch] ?? []) smnTube(W, u0 + (i * 2.9 + a) * k, y + b * k, u0 + (i * 2.9 + d) * k, y + e * k, o, Math.max(0.1, h * 0.13), c); });
  DC.lamps.aux.set(0, 0, -1);
}
// Bulbs from (u0, y0) to (u1, y1), one every `step` m or so, chasing by threes from number `k`. It returns the next number.
function smnBulbs(W: SmnWall, u0: number, y0: number, u1: number, y1: number, o: number, step: number, k: number) {
  const n = Math.max(1, Math.round(Math.hypot(u1 - u0, y1 - y0) / step)), r = 0.11;
  for (let i = 0; i < n; i++, k++) { const u = u0 + (u1 - u0) * (i + 0.5) / n, y = y0 + (y1 - y0) * (i + 0.5) / n; DC.lamps.aux.set(k % 3, NEON_CHASE, 3); DC.lamps.tri(...W.at(u - r, y - r * 0.8, o), ...W.at(u + r, y - r * 0.8, o), ...W.at(u, y + r, o), SMN.bulb, [0, 0, -1], true); }
  DC.lamps.aux.set(0, 0, -1); return k;
}
// A board on the wall from (u0, y0) to (u1, y1), from `o` out to `o1`, seen from the front, the ends, above and below; with `back` from behind too.
function smnBoard(s: Batch, W: SmnWall, u0: number, y0: number, u1: number, y1: number, o: number, o1: number, c: number, back = false) {
  const q = (a: [number, number, number], b: [number, number, number], d: [number, number, number], e: [number, number, number], n: [number, number, number], k: number) => { s.tri(...a, ...b, ...d, shade(c, k), n); s.tri(...a, ...d, ...e, shade(c, k), n); };
  const P = W.at; q(P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1), [0, 0, -1], 1);
  q(P(u0, y0, o), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o), [1, 0, 0], 0.8); q(P(u1, y0, o), P(u1, y0, o1), P(u1, y1, o1), P(u1, y1, o), [-1, 0, 0], 0.8);
  q(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o1), P(u0, y1, o1), [0, 1, 0], 1.1); q(P(u0, y0, o), P(u1, y0, o), P(u1, y0, o1), P(u0, y0, o1), [0, -1, 0], 0.6);
  if (back) q(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), [0, 0, 1], 0.85);
}
// A square bar from one point to another, `t` thick, its ends left open.
function smnBar(s: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, c: number) {
  const d = [x1 - x0, y1 - y0, z1 - z0], l = Math.hypot(...d) || 1, [a, b, e] = d.map((q) => q / l), f = Math.hypot(a, e), h = t / 2, p = f > 0.01 ? [-e / f, 0, a / f] : [1, 0, 0], q = [b * p[2] - e * p[1], e * p[0] - a * p[2], a * p[1] - b * p[0]];
  const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([m, n]) => [0, 1, 2].map((i) => (p[i] * m + q[i] * n) * h));
  for (let i = 0; i < 4; i++) { const u = C[i], v = C[(i + 1) % 4], n: [number, number, number] = [u[0] + v[0], u[1] + v[1], u[2] + v[2]]; s.tri(x0 + u[0], y0 + u[1], z0 + u[2], x0 + v[0], y0 + v[1], z0 + v[2], x1 + v[0], y1 + v[1], z1 + v[2], c, n); s.tri(x0 + u[0], y0 + u[1], z0 + u[2], x1 + v[0], y1 + v[1], z1 + v[2], x1 + u[0], y1 + u[1], z1 + u[2], c, n); }
}
const smnRing = (u: number, y: number, r: number, n: number, k = 1): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [u + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r * k]);

// Pictures in neon, each its lines on a square from -1 to 1 with the number of its colour in SMN_NEON: a star, a rocket, a cup, a pair of dice, a horseshoe, a sun, an atom and a moon.
type SmnLine = [c: number, p: [number, number][]];
const SMN_PICTURES: SmnLine[][] = [
  [[2, Array.from({ length: 11 }, (_, i): [number, number] => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.4 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })]],
  [[0, [[0, 1], [0.34, 0.45], [0.34, -0.4], [-0.34, -0.4], [-0.34, 0.45], [0, 1]]], [1, [[0.34, -0.05], [0.75, -0.6], [0.34, -0.4]]], [1, [[-0.34, -0.05], [-0.75, -0.6], [-0.34, -0.4]]], [2, [[-0.2, -0.55], [0, -1], [0.2, -0.55]]]],
  [[1, [[-0.7, 0.3], [-0.55, -0.6], [0.35, -0.6], [0.5, 0.3], [-0.7, 0.3]]], [1, [[0.48, 0.15], [0.9, 0.05], [0.75, -0.35], [0.4, -0.3]]], [0, [[-0.35, 0.5], [-0.2, 0.75], [-0.35, 1]]], [0, [[0.1, 0.5], [0.25, 0.75], [0.1, 1]]]],
  [[0, [[-0.95, -0.7], [0.05, -0.7], [0.05, 0.3], [-0.95, 0.3], [-0.95, -0.7]]], [1, [[0.2, 0], [0.95, 0.25], [0.7, 0.95], [-0.05, 0.7]]], [2, [[-0.7, 0.05], [-0.6, 0.05]]], [2, [[-0.3, -0.45], [-0.2, -0.45]]], [2, [[0.4, 0.5], [0.5, 0.5]]]],
  [[2, [[-0.55, -0.85], [-0.8, 0], [-0.55, 0.7], [0, 0.95], [0.55, 0.7], [0.8, 0], [0.55, -0.85]]], [0, [[-0.28, -0.7], [-0.45, 0], [-0.28, 0.45], [0, 0.6], [0.28, 0.45], [0.45, 0], [0.28, -0.7]]]],
  [[2, smnRing(0, 0, 0.45, 8)], ...Array.from({ length: 8 }, (_, i): SmnLine => { const a = i * Math.PI / 4 + 0.39; return [i % 2 ? 5 : 0, [[Math.cos(a) * 0.62, Math.sin(a) * 0.62], [Math.cos(a), Math.sin(a)]]]; })],
  [[1, smnRing(0, 0, 0.98, 10, 0.36)], [3, smnRing(0, 0, 0.98, 10, 0.36).map(([x, y]): [number, number] => [x * 0.5 - y * 0.87, x * 0.87 + y * 0.5])], [2, smnRing(0, 0, 0.16, 5)]],
  [[2, [[0.35, 0.95], [-0.35, 0.75], [-0.7, 0.1], [-0.45, -0.6], [0.2, -0.9], [0.6, -0.75], [0.05, -0.4], [-0.1, 0.15], [0.05, 0.6], [0.35, 0.95]]], [1, [[0.55, 0.3], [0.75, 0.3]]]],
];

// The pieces of a smnFront, each on the wall from a to e (or about a) and from y0 to y1, `o` m out.
const SMN_HUNG: ((s: Batch, W: SmnWall, a: number, e: number, y0: number, y1: number, o: number, v: number) => void)[] = [
  // 0: a word in neon on a board, with bulbs round it on every third
  (s, W, a, e, y0, y1, o, v) => {
    const c = SMN_NEON[v % 6], word = SMN_WORDS[Math.floor(v / 36)], b = SMN_BOARD[Math.floor(v / 6) % 6], h = Math.min((y1 - y0) * 0.62, (e - a - 0.5) / smnWordW(word, 1)), bulbs = v % 3 === 0;
    smnBoard(s, W, a, y0, e, y1, o, o + 0.16, b); smnWord(W, word, (a + e) / 2, (y0 + y1 - h) / 2, h, o + 0.24, c, v % 7 === 0 ? NEON_BLINK : NEON_STEADY, a + y0);
    if (bulbs) { let k = smnBulbs(W, a + 0.12, y1 - 0.13, e - 0.12, y1 - 0.13, o + 0.2, 0.55, 0); k = smnBulbs(W, e - 0.12, y1 - 0.13, e - 0.12, y0 + 0.13, o + 0.2, 0.55, k); k = smnBulbs(W, e - 0.12, y0 + 0.13, a + 0.12, y0 + 0.13, o + 0.2, 0.55, k); smnBulbs(W, a + 0.12, y0 + 0.13, a + 0.12, y1 - 0.13, o + 0.2, 0.55, k); }
  },
  // 1: letters standing on the roof on a steel frame, `o` out (below 0: behind the front's line)
  (s, W, a, e, y0, y1, o, v) => {
    const c = SMN_NEON[v % 6], word = SMN_WORDS[Math.floor(v / 36)], h = y1 - y0 - 0.5, n = word.length, k = h / 4, u0 = (a + e) / 2 - smnWordW(word, h) / 2;
    for (const y of [y0 + 0.5 + h * 0.22, y0 + 0.5 + h * 0.74]) smnBoard(s, W, a, y - 0.05, e, y + 0.05, o - 0.12, o - 0.02, SMN.steel, true);
    for (let i = 0; i <= 2; i++) { const u = a + 0.1 + (e - a - 0.2) * i / 2; smnBoard(s, W, u - 0.06, y0, u + 0.06, y1 - 0.2, o - 0.26, o - 0.14, SMN.steel, true); }
    for (let i = 0; i < n; i++) smnBoard(s, W, u0 + i * 2.9 * k - 0.1 * h, y0 + 0.44, u0 + (i * 2.9 + 2) * k + 0.1 * h, y1 + 0.06, o, o + 0.1, SMN_BOARD[(Math.floor(v / 6) + (v % 2 ? i : 0)) % 6], true);
    smnWord(W, word, (a + e) / 2, y0 + 0.5, h, o + 0.17, c, NEON_STEADY, a);
  },
  // 2: bulbs that run along a flat edge
  (_s, W, a, e, y0, _y1, o) => { smnBulbs(W, a, y0, e, y0, o + 0.06, 0.6, 0); },
  // 3: one, two or three tubes along a flat edge or wall
  (_s, W, a, e, y0, _y1, o, v) => { for (let i = 0; i < 1 + v % 3; i++) { DC.lamps.aux.set(a + i, NEON_STEADY, 0); smnTube(W, a, y0 - i * 0.2, e, y0 - i * 0.2, o + 0.06, 0.09, SMN_NEON[(Math.floor(v / 3) + i * 2) % 6]); } DC.lamps.aux.set(0, 0, -1); },
  // 4: an upright sign standing out from the wall with a bulb-lined arrow, seen from both ways along the street
  (s, W, a, _e, y0, y1, o, v) => {
    const c = SMN_BOARD[1 + v % 5], n = SMN_NEON[Math.floor(v / 5) % 6], d = 1.0, f = y0 + (y1 - y0) * 0.3;
    s.span(Math.min(W.at(a - 0.11, 0, 0)[0], W.at(a + 0.11, 0, 0)[0]), f, -(o + d), Math.max(W.at(a - 0.11, 0, 0)[0], W.at(a + 0.11, 0, 0)[0]), y1, -(o + 0.12), c); s.box(W.at(a, 0, 0)[0], y1 - 0.4, -(o + 0.06), 0.1, 0.1, 0.12, SMN.steel); s.box(W.at(a, 0, 0)[0], f + 0.4, -(o + 0.06), 0.1, 0.1, 0.12, SMN.steel);
    for (const k of [-1, 1]) {
      const x = W.at(a + k * 0.13, 0, 0)[0], N: [number, number, number] = [-k, 0, 0], T = (p: [number, number], q: [number, number], r: [number, number], q1: number) => { DC.lamps.tri(x, p[1], -p[0], x, q[1], -q[0], x, r[1], -r[0], q1, N, true); }, m = o + 0.12 + (d - 0.12) / 2;
      { const x1 = W.at(a + k * 0.11, 0, 0)[0]; s.tri(x1, f, -(o + 0.12), x1, f, -(o + d), x1, y0, -m, shade(c, 0.9), N); }
      DC.lamps.aux.set(a, v % 4 ? NEON_STEADY : NEON_BLINK, 0);
      for (let i = 0; i < 3; i++) { const y = f + 0.25 + (y1 - f - 0.3) * i / 3, h = (y1 - f - 0.3) / 3 - 0.16; T([m - 0.3, y + h], [m + 0.3, y + h], [m, y], i === 1 ? SMN.cream : n); }
      DC.lamps.aux.set(0, NEON_CHASE, 3); for (let i = 0; i < 4; i++) { DC.lamps.aux.set(i % 3, NEON_CHASE, 3); const y = f - 0.02 - i * (f - y0 - 0.2) / 4, r = 0.09; T([m - r, y], [m + r, y], [m, y - 0.18], SMN.bulb); }
      DC.lamps.aux.set(0, 0, -1);
    }
  },
  // 5: a picture in neon on a round board
  (s, W, a, _e, y0, y1, o, v) => {
    const y = (y0 + y1) / 2, r = (y1 - y0) / 2, P = smnRing(a, y, r, 10), c = SMN_BOARD[[0, 3, 0, 4][Math.floor(v / 8) % 4]];
    for (let i = 0; i < 10; i++) { s.tri(...W.at(a, y, o + 0.1), ...W.at(...P[i], o + 0.1), ...W.at(...P[i + 1], o + 0.1), c, [0, 0, -1]); const m = (i + 0.5) / 10 * Math.PI * 2, n: [number, number, number] = [-Math.cos(m), Math.sin(m), 0]; s.tri(...W.at(...P[i], o), ...W.at(...P[i + 1], o), ...W.at(...P[i + 1], o + 0.1), shade(c, 1.3), n); s.tri(...W.at(...P[i], o), ...W.at(...P[i + 1], o + 0.1), ...W.at(...P[i], o + 0.1), shade(c, 1.3), n); }
    for (const [k, l] of SMN_PICTURES[v % 8]) { DC.lamps.aux.set(a + k, k === 2 && v % 3 === 0 ? NEON_BLINK : NEON_STEADY, 0); for (let i = 1; i < l.length; i++) smnTube(W, a + l[i - 1][0] * r * 0.74, y + l[i - 1][1] * r * 0.74, a + l[i][0] * r * 0.74, y + l[i][1] * r * 0.74, o + 0.16 + k * 0.012, r * 0.1, SMN_NEON[k]); }
    DC.lamps.aux.set(0, 0, -1);
  },
  // 6: a round porch lamp
  (s, W, a, _e, y0, _y1, o, v) => { const [x, y, z] = W.at(a, y0, o + 0.16); s.box(x, y + 0.16, z + 0.04, 0.2, 0.06, 0.28, SMN.steel); s.aux.set(0, 0, SMN_LIT); s.ico(x, y, z, 0.13, v % 3 ? 0xffe2a4 : 0xffb870); s.aux.set(0, 0, -1); },
];

// ---- roadside figures -----------------------------------------------------------------------------------
// Each stands on a plinth, faces the street at local -z, and is drawn 1 m tall and scaled to h.
const smnGlow = (s: Batch, f: () => void) => { s.aux.set(0, 0, SMN_LIT); f(); s.aux.set(0, 0, -1); };
type SmnFig = (s: Batch, k: number, y: number) => void;
const SMN_FIGURES: SmnFig[] = [
  // 0: a red and white rocket on three fins
  (s, k, y) => {
    s.lathe("smnRocket", [[0.1, 0.1], [0.145, 0.25], [0.15, 0.5], [0.12, 0.74], [0.06, 0.92], [0, 1]], 0, y, 0, k, k, SMN.cream, 10); s.cyl(0, y + 0.42 * k, 0, 0.156 * k, 0.07 * k, SMN.red, 10); s.cyl(0, y + 0.13 * k, 0, 0.13 * k, 0.06 * k, SMN.teal, 10);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, c = Math.cos(a), d = Math.sin(a), P = (r: number, h: number): [number, number, number] => [c * r * k, y + h * k, d * r * k]; for (const u of [1, -1]) { s.tri(...P(0.12, 0.4), ...P(0.3, 0.12), ...P(0.12, 0.12), SMN.red, [-d * u, 0, c * u]); s.tri(...P(0.3, 0.12), ...P(0.3, 0), ...P(0.12, 0.12), SMN.red, [-d * u, 0, c * u]); } }
    smnGlow(s, () => { s.cyl(0, y + 0.62 * k, -0.115 * k, 0.045 * k, 0.05 * k, 0x9ff0ff, 8, Math.PI / 2); });
  },
  // 1: a green dinosaur with a cream belly
  (s, k, y) => {
    const g = 0x4f9a4c, B = (x: number, h: number, z: number, w: number, t: number, d: number, c: number, r = 0) => s.boxR(x * k, y + h * k, z * k, w * k, t * k, d * k, c, 0, 0, r);
    B(0, 0.42, 0, 0.5, 0.3, 0.26, g); B(0, 0.27, 0, 0.44, 0.06, 0.22, 0xe8d9a0); for (const [x, z] of [[-0.17, -0.08], [-0.17, 0.08], [0.17, -0.08], [0.17, 0.08]]) B(x, 0.13, z, 0.11, 0.27, 0.1, shade(g, 0.85));
    B(0.33, 0.62, 0, 0.13, 0.44, 0.13, g, -0.35); B(0.46, 0.88, 0, 0.26, 0.13, 0.14, g); B(-0.36, 0.38, 0, 0.32, 0.15, 0.14, g, 0.35); B(-0.56, 0.27, 0, 0.2, 0.08, 0.08, g, 0.25);
    for (let i = 0; i < 4; i++) s.cone((-0.2 + i * 0.13) * k, y + 0.62 * k, 0, 0.05 * k, 0.12 * k, SMN.yel, 4); for (const z of [-0.075, 0.075]) B(0.5, 0.9, z, 0.035, 0.035, 0.012, SMN.ink);
  },
  // 2: a silver robot with a lit chest
  (s, k, y) => {
    const m = 0xc2ccd2, B = (x: number, h: number, z: number, w: number, t: number, d: number, c: number, r = 0) => s.boxR(x * k, y + h * k, z * k, w * k, t * k, d * k, c, 0, 0, r);
    for (const x of [-0.1, 0.1]) { B(x, 0.2, 0, 0.11, 0.32, 0.12, shade(m, 0.8)); B(x, 0.03, -0.03, 0.15, 0.06, 0.2, SMN.red); } B(0, 0.53, 0, 0.36, 0.34, 0.22, m); B(0, 0.81, 0, 0.24, 0.17, 0.18, m); B(0, 0.71, 0, 0.12, 0.05, 0.1, SMN.ink);
    B(-0.24, 0.52, 0, 0.09, 0.32, 0.1, shade(m, 0.85)); B(0.27, 0.76, 0, 0.09, 0.32, 0.1, shade(m, 0.85), -0.5); B(0.36, 0.93, 0, 0.12, 0.08, 0.12, SMN.red, -0.5); s.cone(0, y + 0.94 * k, 0, 0.05 * k, 0.1 * k, SMN.red, 6);
    smnGlow(s, () => { for (const x of [-0.055, 0.055]) B(x, 0.83, -0.094, 0.055, 0.05, 0.012, 0xffd23a); B(0, 0.58, -0.114, 0.22, 0.12, 0.012, 0x35e6f0); for (let i = 0; i < 3; i++) B(-0.08 + i * 0.08, 0.44, -0.114, 0.045, 0.045, 0.012, SMN_NEON[[0, 2, 4][i]]); });
  },
  // 3: a big-eared hare, sitting up
  (s, k, y) => {
    const f = 0xc89058, E = (x: number, h: number, z: number, r: number, c: number, t = 1) => s.ico(x * k, y + h * k, z * k, r * k, c, t, 0.4);
    E(0, 0.2, 0.03, 0.19, f, 1.05); E(0, 0.2, -0.09, 0.12, 0xf0dcb8, 1.2); E(0, 0.47, -0.05, 0.125, f); E(0, 0.43, -0.16, 0.05, 0xf0dcb8); for (const x of [-0.14, 0.14]) E(x, 0.07, -0.1, 0.08, shade(f, 0.88), 0.8);
    for (const x of [-1, 1]) { s.boxR(x * 0.075 * k, y + 0.77 * k, -0.02 * k, 0.09 * k, 0.44 * k, 0.045 * k, f, 0, 0, -x * 0.14); s.boxR(x * 0.075 * k, y + 0.77 * k, -0.046 * k, 0.05 * k, 0.34 * k, 0.012 * k, 0xf0a890, 0, 0, -x * 0.14); s.box(x * 0.05 * k, y + 0.51 * k, -0.158 * k, 0.03 * k, 0.04 * k, 0.03 * k, SMN.ink); }
  },
  // 4: a cactus in dark glasses and a yellow hat
  (s, k, y) => {
    const g = 0x3f9a58; s.cyl(0, y + 0.4 * k, 0, 0.12 * k, 0.8 * k, g, 8); for (const x of [-1, 1]) { const h = x < 0 ? 0.36 : 0.46; s.box(x * 0.17 * k, y + h * k, 0, 0.16 * k, 0.09 * k, 0.09 * k, g); s.box(x * 0.255 * k, y + (h + 0.1) * k, 0, 0.09 * k, 0.29 * k, 0.09 * k, g); }
    for (const x of [-0.055, 0.055]) s.box(x * k, y + 0.68 * k, -0.115 * k, 0.09 * k, 0.065 * k, 0.03 * k, SMN.ink); s.box(0, y + 0.7 * k, -0.115 * k, 0.2 * k, 0.018 * k, 0.024 * k, SMN.ink); s.box(0, y + 0.57 * k, -0.116 * k, 0.09 * k, 0.02 * k, 0.02 * k, SMN.cream);
    s.cyl(0, y + 0.82 * k, 0, 0.25 * k, 0.03 * k, SMN.yel, 10); s.cyl(0, y + 0.9 * k, 0, 0.12 * k, 0.14 * k, SMN.yel, 8); s.cyl(0, y + 0.855 * k, 0, 0.125 * k, 0.035 * k, SMN.red, 8);
  },
  // 5: a flying saucer on its beam, its pilot under glass
  (s, k, y) => {
    s.aux.set(0, 0, SMN_LIT); s.cone(0, y + 0.31 * k, 0, 0.2 * k, 0.62 * k, 0x9ff0c8, 8); s.aux.set(0, 0, -1);
    s.lathe("smnSaucer", [[0.1, 0], [0.42, 0.1], [0.46, 0.14], [0.4, 0.18], [0.17, 0.27], [0, 0.28]], 0, y + 0.6 * k, 0, k, k, SMN.steel, 12);
    smnGlow(s, () => { s.ico(0, y + 0.88 * k, 0, 0.14 * k, 0x7fe8f0, 0.8); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; s.box(Math.cos(a) * 0.45 * k, y + 0.74 * k, Math.sin(a) * 0.45 * k, 0.05 * k, 0.05 * k, 0.05 * k, SMN_NEON[i], -a); } });
  },
];

const SMN_ATOM_H = 1.5;   // m: a turning atom's radius
const smnDraws: Record<string, Drawer> = {
  smnTree(r, _g, s, rnd) {
    const h = r.h as number, y = CURB_H;
    // A head of stiff leaves round (x, y, z): blades fanned out and up.
    const head = (x: number, by: number, z: number, q: number, n: number, up: number) => { const t = rnd() * 6; for (let i = 0; i < n; i++) { const a = t + i / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), e = up + 0.5 * (i % 2), w = 0.3 * q; for (const u of [1, -1]) s.tri(x - d * w, by, z + c * w, x + d * w, by, z - c * w, x + c * q, by + e * q, z + d * q, u > 0 ? (i % 2 ? 0x8fb04c : 0xa8c45a) : 0x6f8f46, [-c * u * e, u, -d * u * e]); } };
    if (r.v) { pavementObstacle(0, 0, 0.5, PK.tree); head(0, y, 0, 1.0, 7, 0.7); s.ico(0.8, y + 0.15, 0.4, 0.34, 0xd8a07c, 0.7, 1); s.ico(-0.6, y + 0.12, 0.7, 0.24, 0xc48a68, 0.7, 2); if (rnd() < 0.5) { s.box(0, y + 1.1, 0, 0.06, 1.5, 0.06, 0x8a9a58); s.cone(0, y + 2.0, 0, 0.2, 0.9, 0xfaf0d4, 5); } return; }
    pavementObstacle(0, 0, 0.4, PK.tree);
    const b = 0x8a6a4c, limb = (x0: number, y0: number, z0: number, a: number, l: number, lean: number, w: number, d: number) => {
      const x = x0 + Math.cos(a) * l * lean, z = z0 + Math.sin(a) * l * lean, t = y0 + l * Math.sqrt(1 - lean * lean); smnBar(s, x0, y0, z0, x, t, z, w, b);
      if (d) for (const k of [-1, 1]) limb(x, t - 0.04, z, a + k * (0.8 + rnd() * 0.6), h * (0.16 + rnd() * 0.08), 0.62, w * 0.78, d - 1); else head(x, t - 0.1, z, 0.8 + rnd() * 0.2, 6, 0.5);
    };
    const t = h * 0.42, q = rnd() * 6; s.box(0, y + t / 2, 0, 0.34, t, 0.34, shade(b, 0.92), q); for (let i = 0; i < 3; i++) limb(0, y + t * (0.86 + 0.05 * i), 0, q + i * 2.1 + rnd() * 0.5, h * (0.2 + rnd() * 0.12), 0.5, 0.2, i < 2 ? 1 : 0); head(0, y + t, 0, 0.7, 5, 0.9);
  },
  smnFigure(r, _g, s) {
    const k = r.h as number, R = k * 0.42; pavementObstacle(0, 0, R + 0.2); s.cyl(0, CURB_H + 0.25, 0, R, 0.5, 0xd89a78, 10); s.cyl(0, CURB_H + 0.55, 0, R * 0.94, 0.1, SMN.cream, 10); s.lathe("smnRing", [[1.03, 0], [1.03, 1]], 0, CURB_H + 0.12, 0, R, 0.3, SMN.red, 10);
    // (Lamps round the plinth light the figure from below after dark.)
    smnGlow(s, () => { for (let i = 0; i < 6; i++) { const a = (i + 0.5) * Math.PI / 3; s.ico(Math.cos(a) * R * 0.86, CURB_H + 0.66, Math.sin(a) * R * 0.86, 0.13, 0xffe2a4); } });
    SMN_FIGURES[r.v as number](s, k, CURB_H + 0.6);
  },
  smnSpin(r, _g, s) { const h = r.h as number; pavementObstacle(0, 0, 0.3); s.cyl(0, CURB_H + h / 2, 0, 0.13, h, SMN.cream, 6); s.cyl(0, CURB_H + 0.4, 0, 0.24, 0.8, r.c as number, 6); s.cone(0, CURB_H + h - 0.35, 0, 0.28, 0.5, r.c as number, 6, Math.PI); },
  smnFront(r, _g, s) { const W = smnWall(r.w as number), P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); SMN_HUNG[k](s, W, a, e, CURB_H + y0, CURB_H + y1, o + 0.02, v); } },
};

export const SMN_DRESS: CityDress = {
  draws: smnDraws,
  // A slim leaning mast with a saucer lamp over the road.
  lamp(s, x, z, hx, hz) {
    const l = Math.hypot(hx - x, hz - z), a = Math.atan2(-(hz - z), hx - x), t = Math.atan2(l * 0.8, 6.9), mx = x + (hx - x) * 0.4, mz = z + (hz - z) * 0.4;
    s.cyl(x, 0.45, z, 0.2, 0.9, SMN.teal, 6); s.boxR(mx, 3.75, mz, 0.13, Math.hypot(6.9, l * 0.8) + 0.1, 0.13, SMN.cream, 0, a, -t);
    smnBar(s, x + (hx - x) * 0.8, 7.18, z + (hz - z) * 0.8, hx, 7.2, hz, 0.1, SMN.cream); s.cone(hx, 7.25, hz, 0.5, 0.26, SMN.teal, 8);
    s.aux.set(0, 0, SMN_LIT); s.cyl(hx, 7.08, hz, 0.34, 0.09, 0xffe6b0, 8); s.aux.set(0, 0, -1);
  },
  movers(plan: CityPlan): CityMover[] {
    const at = [...(plan.contents?.streets.values() ?? []), ...(plan.contents?.blocks.values() ?? [])].flat().filter((r) => r.k === "smnSpin");
    if (!at.length) return [];
    // The atom: three rings of balls and a sun in the middle, turning about its pole.
    return [{ n: at.length, reach: 130, draw(b: Batch) {
      smnGlow(b, () => { b.ico(0, 0, 0, 0.4, SMN.yel); for (let j = 0; j < 3; j++) { const q = j * Math.PI / 3; for (let i = 0; i < 6; i++) { const u = i / 6 * Math.PI * 2, v = (i + 1) / 6 * Math.PI * 2, P = (w: number): [number, number, number] => { const e = Math.cos(w) * SMN_ATOM_H, f = Math.sin(w) * SMN_ATOM_H * 0.4; return [e * Math.cos(q) - f * Math.sin(q), e * Math.sin(q) + f * Math.cos(q), Math.sin(w) * SMN_ATOM_H * 0.5 * (j % 2 ? 1 : -1)]; }; smnBar(b, ...P(u), ...P(v), 0.09, SMN_NEON[[1, 0, 3][j]]); } const e = SMN_ATOM_H; b.ico(e * Math.cos(q), e * Math.sin(q), 0, 0.2, SMN.cream); } });
    }, pose(t, i, p) { const r = at[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + (r.h as number) + SMN_ATOM_H * 0.96; p.yaw = t * (i % 2 ? 0.9 : -0.8) + i; } }];
  },
};
