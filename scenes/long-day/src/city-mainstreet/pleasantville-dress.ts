// Pleasantville's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// pleasantville-look.ts, its landmarks and its movers. Every top-level name starts with "ple",
// "PLE" or "Ple", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { MoverPath, moverBeam } from "../citymovers.ts";
import type { CityMark, MoverPose } from "../citymovers.ts";
import { CITY_TRIM } from "../contents.ts";
import type { Recipe, Trim } from "../contents.ts";
import { NEON_FONT, frontDoor, overhead, pavementObstacle } from "../decor.ts";
import type { DockLayout } from "../facilities.ts";
import { FACADE, FACADE_KINDS, panelTile } from "../facadetiles.ts";
import { Batch } from "../geom.ts";
import { BAY } from "../facade.ts";
import { CURB_H } from "../grid.ts";
import { shade } from "../colour.ts";
import { hash2 } from "../rng.ts";
import { PLE_BOARDS, PLE_SIGNS, PLE_TALL, PLE_TOWER } from "./pleasantville-look.ts";
import { cityString, stringAcross } from "../citystrings.ts";

const PLE = { red: 0xe0302a, turq: 0x19aaa4, pink: 0xff86ae, yel: 0xffc832, cream: 0xfff2d8, chrome: 0xd5dde2, ink: 0x24262c, blue: 0x3f8fe0, tan: 0xd69a52, brown: 0x7a4526 };
// The saucers' round over the middle of town, the drive-in and Main Street.
const PLE_ROUND: [number, number][] = [[335, 150], [560, 60], [560, -200], [430, -330], [200, -300], [-60, -180], [-250, 60], [-180, 240], [-60, 160]];
const PLE_PAINTS = [0x35b3ad, 0xf47fa4, 0xe8473c, 0xf5c542, 0x6fb7e8, 0xf6ecd2];   // the finned cars'

// What `fn` draws shines in its own colour after dark (facade.ts, aux.z -6), or as a warm lamp (-2).
function pleGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
const PLE_FOUR = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// Once its chunk has drawn this many triangles of trim, a building has less: a shop no fin or bulbs, a house no lanterns.
const pleLean = (most: number) => CITY_TRIM.used > most;

// A word in strokes `w` thick, centred on (x, y) and reading along (dx, dz), its letters h tall; after dark
// it shines. (Most of the town's signs are drawn in the solid batch, since few of its chunks have a lamp
// batch and each more would be a draw call.)
function pleWord(s: Batch, x: number, y: number, z: number, dx: number, dz: number, word: string, h: number, w: number, c: number) {
  const k = h / 4, adv = 2.9 * k, yaw = Math.atan2(-dz, dx);
  pleGlow(s, () => [...word].forEach((ch, i) => { for (const [a, b, e, d] of NEON_FONT[ch] ?? []) { const u = (i - (word.length - 1) / 2) * adv + ((a + e) / 2 - 1) * k; s.boxR(x + dx * u, y + (b + d) / 2 * k, z + dz * u, Math.hypot(e - a, d - b) * k + w, w, w, c, 0, yaw, Math.atan2(d - b, e - a)); } }));
}

// ---- flat shapes on a wall ------------------------------------------------------------------------
// A wall of a trimmed piece, read as a picture: u runs from its left end as seen from the street, y is
// the height and `out` stands off it. L is its length.
interface PleWall { L: number; at(u: number, y: number, out: number): [number, number, number]; n: readonly [number, number, number] }
function pleWall(t: Trim, f: number): PleWall {
  const { x0, z0, x1, z1 } = t, k = f < 2 ? 1 : -1, x = f < 2 ? x0 : x1, z = f < 2 ? z1 : z0, X = f < 2 ? x1 : x0;
  return f % 2 ? { L: z1 - z0, at: (u, y, o) => [X + k * o, y, z - k * u], n: [k, 0, 0] } : { L: x1 - x0, at: (u, y, o) => [x + k * u, y, z + k * o], n: [0, 0, k] };
}
function pleFan(s: Batch, W: PleWall, pts: [number, number][], out: number, c: number, lit = false) {
  const p = pts.map(([u, y]) => W.at(u, y, out));
  pleGlow(s, () => { for (let i = 1; i + 1 < p.length; i++) s.tri(...p[0], ...p[i], ...p[i + 1], c, W.n, lit); }, lit ? -6 : -1);
}
const pleRect = (s: Batch, W: PleWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, lit = false) => pleFan(s, W, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], out, c, lit);
// The age's wall patterns: a starburst of crossed needles, and a boomerang.
function pleBurst(s: Batch, W: PleWall, u: number, y: number, r: number, out: number, c: number, lit = true) {
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + Math.PI / 2, l = r * (i % 2 ? 0.66 : 1), k = r * 0.11, ca = Math.cos(a), sa = Math.sin(a);
    pleFan(s, W, [[u + ca * l, y + sa * l], [u - sa * k, y + ca * k], [u - ca * l, y - sa * l], [u + sa * k, y - ca * k]], out + i * 0.02, c, lit);
  }
}
function pleBoom(s: Batch, W: PleWall, u: number, y: number, r: number, a: number, out: number, c: number, lit = false) {
  const P = (t: number, k: number): [number, number] => { const b = a + t * 1.15, w = r * (k ? 1 : 0.52 + 0.44 * t * t); return [u + Math.cos(b) * w, y + Math.sin(b) * w]; };
  for (let i = 0; i < 6; i++) { const t0 = i / 3 - 1, t1 = (i + 1) / 3 - 1; pleFan(s, W, [P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0)], out, c, lit); }
}
const pleDisc = (s: Batch, W: PleWall, u: number, y: number, rx: number, ry: number, out: number, c: number, lit = true, n = 10) => pleFan(s, W, Array.from({ length: n }, (_, i): [number, number] => [u + Math.cos(i / n * Math.PI * 2) * rx, y + Math.sin(i / n * Math.PI * 2) * ry]), out, c, lit);
// The town's pictures, 1 from the middle to the edge, each layer a colour and its corners or a disc (x, y, radius).
const PLE_ARTS: [number, ...number[]][][] = [
  [[PLE.yel, -0.46, -0.43, -0.11, -0.62, -0.55, -1.01], [PLE.red, 0.14, 0.26, -0.9, -0.36, -0.39, -0.3, -0.04, -0.49, 0.18, -0.96], [PLE.cream, -0.48, -0.42, -0.09, -0.63, 0.28, -0.15, 0.46, 0.38, 0.07, 0.59, -0.28, 0.15], [PLE.red, 0.06, 0.59, 0.47, 0.37, 0.53, 0.97], [PLE.turq, 0.17, 0.11, 0.15]],   // a rocket
  [[PLE.cream, 0, 0, 0.95], [PLE.ink, 0, 0, 0.87], [0x7f8fb0, 0, 0, 0.7, 0.49, 0.47, 0.71], [0x7f8fb0, 0, 0, -0.7, -0.49, -0.47, -0.71], [PLE.red, 0, 0, 0.36], [PLE.cream, 0, 0, 0.09]],   // a record
  [[PLE.brown, 0.3, 0.25, 0.36], [PLE.pink, -0.3, 0.25, 0.36], [PLE.cream, 0, 0.5, 0.36], [PLE.red, 0.02, 0.9, 0.14], [0x7fe0e6, -0.14, -0.65, -0.42, -0.95, 0.42, -0.95, 0.14, -0.65, 0.7, 0.2, -0.7, 0.2]],   // a sundae
  [[PLE.red, 0, 0, 0.26], [PLE.pink, 0.85, 0.53, 0.13], [PLE.pink, -0.85, 0.53, 0.13], [PLE.pink, 0, -0.36, 0.13]],   // an atom, its rounds drawn by pleArt
];
// Picture q, r m in size, lit after dark: 0 and 2 are a starburst and a boomerang in `c`.
function pleArt(s: Batch, W: PleWall, q: number, u: number, y: number, r: number, out: number, c: number) {
  if (!q) return pleBurst(s, W, u, y, r, out, c);
  if (q === 2) return pleBoom(s, W, u, y - r * 0.5, r * 1.1, 1.27, out, c, true);
  if (q === 5) for (const k of [-1, 1]) for (let i = 0; i < 8; i++) pleFan(s, W, [[i, 1], [i + 1, 1], [i + 1, 0.86], [i, 0.86]].map(([j, m]) => { const a = Math.cos(j * Math.PI / 4) * m * r, b = Math.sin(j * Math.PI / 4) * m * r * 0.38; return [u + a * 0.85 - b * 0.53 * k, y + a * 0.53 * k + b * 0.85]; }), out + 0.02 * k + 0.02, k > 0 ? PLE.cream : PLE.yel, true);
  PLE_ARTS[[0, 0, 0, 1, 2, 3][q]].forEach(([d, ...p], i) => {
    const o = out + 0.02 * i + (q === 5 ? 0.06 : 0);
    if (p.length === 3) pleDisc(s, W, u + p[0] * r, y + p[1] * r, p[2] * r, p[2] * r, o, d, true, p[2] > 0.5 ? 10 : p[2] > 0.2 ? 7 : 5);
    else pleFan(s, W, p.flatMap((x, n): [number, number][] => n % 2 ? [] : [[u + x * r, y + p[n + 1] * r]]), o, d, true);
  });
}
// ---- giant things ----------------------------------------------------------------------------------
// Each stands on the origin about 4 m tall, and is the same from its front and its back, so that it can
// turn or be passed on either side. They shine after dark.
const PLE_RING = [[0.45, 0.5], [0.52, 0.22], [0.72, 0], [0.93, 0.18], [1, 0.5], [0.93, 0.82], [0.72, 1], [0.52, 0.78], [0.45, 0.5]] as const;
const PLE_GLASS = [[0.75, 0], [0.75, 0.06], [0.3, 0.1], [0.62, 0.22], [1, 1]] as const;
const PLE_BUN = [[0.9, 0], [1, 0.25], [0.86, 0.66], [0.5, 0.94], [0, 1]] as const;
const PLE_ROCKET = [[0.5, 0], [0.86, 0.2], [1, 0.42], [0.82, 0.7], [0.4, 0.9], [0, 1]] as const;
const PLE_GIANTS: ((s: Batch) => void)[] = [
  (s) => {   // 0: an ice-cream cone
    s.cone(0, 1.15, 0, 0.95, 2.3, PLE.tan, 9, Math.PI); s.cyl(0, 2.3, 0, 1.0, 0.22, PLE.brown, 9);
    s.ico(0, 2.85, 0, 1.0, PLE.pink, 0.9); s.ico(0.1, 3.7, 0, 0.76, PLE.cream, 0.95, 1); s.ico(0.15, 4.4, 0, 0.26, PLE.red);
  },
  (s) => {   // 1: a doughnut, its icing a ring a little proud of each face
    s.lathe("pleRing", PLE_RING, 0, 1.9, -0.5, 1.8, 1.0, PLE.tan, 12, 0, Math.PI / 2);
    for (const k of [-1, 1]) {
      s.lathe("pleRing", PLE_RING, 0, 1.9, k * 0.32 - 0.26, 1.62, 0.52, PLE.pink, 12, 0, Math.PI / 2);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; s.boxR(Math.cos(a) * 1.16, 1.9 + Math.sin(a) * 1.16, k * 0.6, 0.36, 0.12, 0.1, [PLE.cream, PLE.yel, PLE.turq][i % 3], 0, 0, a * 2.3); }
    }
  },
  (s) => {   // 2: a milkshake
    s.lathe("pleGlass", PLE_GLASS, 0, 0, 0, 0.95, 2.9, PLE.pink, 10); s.cyl(0, 2.85, 0, 1.02, 0.2, PLE.chrome, 10);
    s.ico(0, 3.1, 0, 0.92, PLE.cream, 0.75); s.ico(0, 3.7, 0, 0.52, PLE.cream, 0.8, 1); s.ico(0, 4.2, 0, 0.27, PLE.red);
    s.boxR(0.55, 3.7, 0.1, 0.16, 1.9, 0.16, PLE.red, 0, 0, -0.3);
  },
  (s) => {   // 3: an atom: a ball in its starburst
    s.box(0, 0.5, 0, 0.18, 1.2, 0.18, PLE.chrome); s.ico(0, 2.3, 0, 0.62, PLE.red);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.2, c = [PLE.yel, PLE.turq, PLE.pink, PLE.yel][i]; s.boxR(0, 2.3, 0, 3.8, 0.12, 0.12, PLE.cream, 0, i * 0.5, a); for (const k of [-1, 1]) s.box(Math.cos(a) * 1.9 * k * Math.cos(i * 0.5), 2.3 + Math.sin(a) * 1.9 * k, -Math.cos(a) * 1.9 * k * Math.sin(i * 0.5), 0.42, 0.42, 0.42, c, 0.6); }
  },
  (s) => {   // 4: a ringed planet
    s.box(0, 0.5, 0, 0.2, 1, 0.2, PLE.chrome); s.lathe("plePlanet", [[0, 0], [0.55, 0.08], [0.9, 0.28], [1, 0.5], [0.9, 0.72], [0.55, 0.92], [0, 1]], 0, 0.9, 0, 1.35, 2.7, 0xff8a3a, 10);
    s.cyl(0, 2.25, 0, 2.5, 0.12, PLE.yel, 14, 0.42, 0.25); s.ico(1.9, 3.7, 0, 0.34, PLE.turq);
  },
  (s) => {   // 5: a television with its rabbit ears
    s.box(0, 1.9, 0, 3.6, 2.5, 1.1, PLE.brown); for (const k of [-1, 1]) { s.boxR(k * 1.25, 0.35, 0, 0.16, 0.95, 0.16, PLE.tan, 0, 0, k * 0.25); s.boxR(k * 0.55, 3.9, 0, 0.1, 1.7, 0.1, PLE.chrome, 0, 0, -k * 0.6); s.ico(k * 1.05, 4.6, 0, 0.17, PLE.red); }
    for (const k of [-1, 1]) { s.box(-0.35, 1.95, k * 0.56, 2.45, 1.95, 0.06, 0xbfeaf2); s.box(-0.35, 1.95, k * 0.6, 1.5, 0.5, 0.06, PLE.blue); for (const y of [1.4, 2.0, 2.5]) s.box(1.4, y, k * 0.6, 0.34, 0.3, 0.08, PLE.yel); }
  },
  (s) => {   // 6: a hamburger
    s.cyl(0, 0.35, 0, 1.75, 0.7, PLE.tan, 10); s.cyl(0, 0.86, 0, 1.9, 0.34, 0x5a2e1c, 10); s.box(0, 1.1, 0, 3.0, 0.14, 3.0, PLE.yel, 0.5);
    s.cyl(0, 1.28, 0, 1.95, 0.24, 0x58b83a, 9); s.cyl(0, 1.5, 0, 1.7, 0.2, PLE.red, 10); s.lathe("pleBunTop", PLE_BUN, 0, 1.6, 0, 1.85, 1.5, 0xe0a458, 10);
    s.cyl(0, 3.6, 0, 0.06, 1.2, PLE.chrome, 5); s.ico(0, 4.2, 0, 0.3, PLE.red);
  },
  (s) => {   // 7: a rocket on its fins
    s.lathe("pleRocket", PLE_ROCKET, 0, 0.6, 0, 0.8, 3.6, PLE.cream, 10); s.lathe("pleNose", PLE_BUN, 0, 3.2, 0, 0.52, 1.1, PLE.red, 10);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const f of [-1, 1]) s.tri(Math.cos(a) * 0.5, 1.9, -Math.sin(a) * 0.5, Math.cos(a) * 1.5, 0, -Math.sin(a) * 1.5, Math.cos(a) * 0.4, 0.7, -Math.sin(a) * 0.4, PLE.red, [Math.sin(a) * f, 0, Math.cos(a) * f], true); }
    for (const k of [-1, 1]) s.cyl(0, 2.55, k * 0.68, 0.3, 0.12, PLE.turq, 8, Math.PI / 2);
  },
];
function pleGiant(s: Batch, k: number, x: number, y: number, z: number, h: number, yaw = 0, lit = true) {
  const n0 = s.mark();
  pleGlow(s, () => PLE_GIANTS[k](s), lit ? -6 : -1);
  s.scaleFrom(n0, h / 4, 0, 0, 0); s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}

// The star that tops a sign: crossed bars on a ball, lit.
function pleStar(s: Batch, x: number, y: number, z: number, yaw: number) {
  pleGlow(s, () => { for (let i = 0; i < 4; i++) s.boxR(x, y, z, i % 2 ? 1.4 : 2.2, 0.15, 0.15, i % 2 ? PLE.cream : PLE.yel, 0, yaw, i * Math.PI / 4); s.ico(x, y, z, 0.4, PLE.red); });
}

// ---- cars ------------------------------------------------------------------------------------------
// A two-tone car with tail fins, its nose at +x, its wheels on y.
function pleCar(s: Batch, x: number, y: number, z: number, yaw: number, c: number) {
  const n0 = s.mark();
  s.span(-2.7, 0.42, -0.95, 2.6, 0.82, 0.95, c); s.span(-2.5, 0.8, -0.9, 2.35, 1.04, 0.9, c);
  s.span(-1.45, 1.03, -0.8, 0.95, 1.5, 0.8, 0x2b3b4a); s.span(-1.3, 1.48, -0.78, 0.6, 1.6, 0.78, PLE.cream);
  s.span(-2.72, 0.62, -0.97, 1.7, 0.72, 0.97, PLE.cream);
  for (const k of [-1, 1]) {
    for (const f of [-1, 1]) s.tri(-0.9, 1.03, k * 0.86, -2.85, 1.03, k * 0.86, -2.85, 1.46, k * 0.9, c, [0, 0, f]);
    s.box(k * 2.68, 0.5, 0, 0.16, 0.2, 1.94, PLE.chrome);
    pleGlow(s, () => s.box(-2.75, 0.95, k * 0.8, 0.12, 0.24, 0.22, PLE.red));
    s.box(2.6, 0.78, k * 0.68, 0.1, 0.22, 0.3, 0xfff8e0);
    for (const w of [-1.65, 1.6]) s.cyl(w, 0.33, k * 0.84, 0.34, 0.24, PLE.ink, 7, Math.PI / 2);
  }
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}

// ---- trim on the stock buildings --------------------------------------------------------------------
// A striped tent roof over the corners `q`, each side in n stripes, its peak h over (cx, y, cz).
function pleTent(s: Batch, q: number[][], n: number, cx: number, y: number, cz: number, h: number, c: number) {
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], P = (f: number) => [a[0] + (b[0] - a[0]) * f / n, y, a[1] + (b[1] - a[1]) * f / n] as const; for (let k = 0; k < n; k++) s.tri(...P(k), ...P(k + 1), cx, y + h, cz, (n > 1 ? k : i) % 2 ? PLE.cream : c, [(a[0] + b[0]) / 2 - cx, 1.5, (a[1] + b[1]) / 2 - cz]); });
}
// A park's pavilion, as a fair's booth: a striped hipped roof with a flag.
function plePavilion(s: Batch, rnd: () => number, t: Trim) {
  const e = 0.5, y = t.high + 0.02, h = 2.0, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, c = rnd() < 0.5 ? PLE.red : PLE.turq;
  pleTent(s, [[t.x0 - e, t.z0 - e], [t.x0 - e, t.z1 + e], [t.x1 + e, t.z1 + e], [t.x1 + e, t.z0 - e]], 6, cx, y, cz, h, c);
  s.span(t.x0 - e, y - 0.5, t.z0 - e, t.x1 + e, y, t.z1 + e, PLE.cream);
  pleGlow(s, () => s.ico(cx, y + h + 0.1, cz, 0.35, PLE.yel));
}
// ---- the works, docks and warehouses -----------------------------------------------------------------
// Each is clad anew in one of these: its wall, the paint of its pattern, a second paint, and its doors'.
const PLE_CLADS = [
  [0x62b8b0, 0xfff2d8, 0xe0463a, 0xf0c452], [0xf4d878, 0xe0463a, 0xfff2d8, 0x1f9f9a], [0xf6ecd2, 0x1f9f9a, 0xf08a5a, 0xe0463a], [0xe88d78, 0xfff2d8, 0x2f7f86, 0x2f7f86],
  [0xa8d0ec, 0xe0559a, 0xfff2d8, 0xe0463a], [0xf4b0b8, 0x1f9f9a, 0xfff2d8, 0x3f78c0], [0x9adccc, 0xf0b820, 0xe0463a, 0xe0463a],
] as const;
type PlePaint = readonly [wall: number, a: number, b: number, door: number];
const PLE_RIBS = FACADE.INDUSTRIAL + 2 * FACADE_KINDS, PLE_LIGHTS = FACADE.INDUSTRIAL + 3 * FACADE_KINDS;
// A plain ribbed wall, and a strip of a works' windows, `n` lengths of it.
const pleClad = (s: Batch, W: PleWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number) => s.quad(W.at(u0, y0, o), W.at(u1, y0, o), W.at(u1, y1, o), W.at(u0, y1, o), c, PLE_RIBS, Math.max(1, Math.round((u1 - u0) / 3.6)), 0.4);
function pleStrip(s: Batch, W: PleWall, u0: number, u1: number, y0: number, y1: number, o: number, cell: number) {
  const a = W.at(u0, 0, o), b = W.at(u1, 0, o); s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, PLE_LIGHTS, cell, Math.max(1, Math.round((u1 - u0) / 4)), 1 - 40 / 128, 30 / 128);
}
const PLE_WALLS = 8, PLE_CROWNS = 7;
// Pattern `k` painted over a wall from u0 to u1 and y0 to y1, its layers from `o` out: 0 great circles, 1 raking stripes, 2 panels,
// 3 zigzags, 4 a sunburst, 5 diamonds, 6 scallops and 7 boomerangs.
function plePattern(s: Batch, W: PleWall, k: number, u0: number, u1: number, y0: number, y1: number, o: number, [, a, b]: PlePaint, flip: boolean, most = 9) {
  const L = u1 - u0, H = y1 - y0, U = (f: number) => flip ? u1 - f * L : u0 + f * L, R = (f0: number, f1: number, c: number, d = 0, g0 = 0, g1 = 1) => pleRect(s, W, Math.min(U(f0), U(f1)), y0 + g0 * H, Math.max(U(f0), U(f1)), y0 + g1 * H, o + d, c);
  if (L < 1.5 || H < 1.2) return;
  if (k === 0) {
    const r = Math.min(H / 2, L * 0.3), n = L > H * 2.6 ? 2 : 1;
    for (let i = 0; i < n; i++) { const m = n > 1 ? U(0.27 + i * 0.48) : U(0.42), q = r * (i ? 0.7 : 1); pleDisc(s, W, m, y0 + q, q, q, o, i ? b : a, false, 11); pleDisc(s, W, m, y0 + q, q * 0.62, q * 0.62, o + 0.014, i ? a : b, false, 8); pleDisc(s, W, m, y0 + q, q * 0.26, q * 0.26, o + 0.028, a, true, 5); }
  } else if (k === 1) {
    const n = Math.max(1, Math.min(most, Math.round(L / 11))), t = L / n, sk = Math.min(H * 0.8, t * 0.42), w = t * 0.17;
    for (let i = 0; i < n; i++) [[0.04, a], [0.27, b], [0.44, a]].forEach(([f, c], j) => { const q = u0 + i * t + (f as number) * t, e = j === 2 ? w * 0.4 : w; pleFan(s, W, flip ? [[q + sk, y0], [q + sk + e, y0], [q + e, y1], [q, y1]] : [[q, y0], [q + e, y0], [q + e + sk, y1], [q + sk, y1]], o, c as number); });
  } else if (k === 2) {
    R(0.02, 0.17, a); R(0.17, 0.4, b, 0, 0, 0.55); R(0.46, 0.55, a, 0, 0.35); R(0.6, 0.86, a, 0, 0, 0.42); R(0.6, 0.72, b, 0, 0.5); R(0.78, 0.98, b, 0, 0.5, 0.78);
  } else if (k === 3) {
    const n = Math.max(2, Math.min(4, Math.round(L / 3.4))), w = L / n, t = H * 0.26, h = H * 0.44;
    for (const [y, c] of [[y0, a], [y0 + H * 0.36, b]] as const) for (let i = 0; i < n; i++) { const p = u0 + i * w, m = p + w / 2; pleFan(s, W, [[p, y], [m, y + h - t * 0.6], [m, y + h], [p, y + t * 0.6]], o, c); pleFan(s, W, [[m, y + h - t * 0.6], [p + w, y], [p + w, y + t * 0.6], [m, y + h]], o, c); }
  } else if (k === 4) {
    const m = U(0.36), r = Math.min(H * 0.42, L * 0.2);
    for (let i = 0; i < 6; i++) {   // (its rays, each cut off by the wall's edge)
      const c0 = (i + 0.25) * Math.PI / 6, c1 = (i + 0.75) * Math.PI / 6, E = (c: number): [number, number] => { const x = Math.cos(c), y = Math.sin(c), l = Math.min(H / y, x > 0 ? (u1 - m) / x : x < 0 ? (m - u0) / -x : 1e9, H * 2.1); return [m + x * l, y0 + y * l]; };
      pleFan(s, W, [[m, y0], E(c0), E(c1)], o, i % 2 ? b : a);
    }
    pleFan(s, W, Array.from({ length: 9 }, (_, i): [number, number] => [m + Math.cos(i * Math.PI / 8) * r, y0 + Math.sin(i * Math.PI / 8) * r]), o + 0.014, b, true);
  } else if (k === 5) {
    const n = Math.max(1, Math.min(4, Math.round(L / (H * 0.85)))), w = L / n, d = (m: number, q: number, e: number, c: number) => pleFan(s, W, [[m - w * q, (y0 + y1) / 2], [m, y0 + H * (0.5 - q)], [m + w * q, (y0 + y1) / 2], [m, y0 + H * (0.5 + q)]], o + e, c);
    for (let i = 0; i < n; i++) { const m = u0 + (i + 0.5) * w; d(m, 0.49, 0, i % 2 ? b : a); d(m, 0.24, 0.014, i % 2 ? a : b); }
  } else if (k === 6) {
    const n = Math.max(2, Math.min(5, Math.round(L / 3.2))), r = L / n / 2;
    for (let i = 0; i < n; i++) pleFan(s, W, Array.from({ length: 7 }, (_, q): [number, number] => [u0 + r * (1 + i * 2) + Math.cos(q * Math.PI / 6) * r * 0.94, y0 + Math.sin(q * Math.PI / 6) * Math.min(r * 1.2, H)]), o, i % 2 ? b : a);
  } else {
    const n = Math.max(1, Math.min(3, Math.round(L / 6.5))), w = L / n, r = Math.min(H * 0.5, w * 0.42);
    // (Each has two arms that taper from its elbow to a blunt tip, with a disc in its crook.)
    for (let i = 0; i < n; i++) {
      const m = u0 + (i + 0.5) * w, e = i % 2 ? -1 : 1, ym = (y0 + y1) / 2, P = (q: number[][]) => q.map(([x, y]): [number, number] => [m + x * r * 1.1 * (flip ? -1 : 1), ym + y * r * e]), c = i % 2 ? b : a;
      pleFan(s, W, P([[0.05, -0.95], [-0.2, -0.9], [-0.98, 0.5], [-0.98, 0.72], [-0.76, 0.76], [0.1, -0.2]]), o, c); pleFan(s, W, P([[0.05, -0.95], [0.26, -0.8], [0.98, 0.72], [0.92, 0.94], [0.7, 0.94], [0.1, -0.2]]), o, c);
      pleDisc(s, W, m + r * 0.08 * (flip ? -1 : 1), ym + r * 0.5 * e, r * 0.24, r * 0.24, o, i % 2 ? a : b, true, 6);
    }
  }
}
// The outline of crown `k` along a front: how far each point is along it, and how high over its foot, in metres.
function pleCrownLine(k: number, L: number, flip: boolean): [number, number][] {
  const h = Math.min(2.1, 0.9 + L * 0.06), n = Math.max(2, Math.min(3, Math.round(L / 4))), P: [number, number][] =
    k === 0 ? Array.from({ length: n * 2 + 1 }, (_, i) => [i / n / 2, i % 2 ? h : 0.35])                                                      // folds
    : k === 1 ? Array.from({ length: 6 }, (_, i) => [i / 5, 0.35 + Math.sin(i / 5 * Math.PI) * h])                                            // one long bow
    : k === 2 ? [[0, h * 1.25], [0.9, 0.4], [1, 0.4]]                                                                                         // a raking wedge
    : k === 3 ? [[0, 0.4], [0.2, 0.4], [0.2, h * 0.95], [0.27, h * 1.2], [0.5, h * 1.2], [0.57, h * 0.95], [0.57, 0.4], [1, 0.4]]                // a sign board's back
    : k === 4 ? [[0, h * 1.2], [0.42, 0.35], [1, h * 0.85]]                                                                                   // a butterfly
    : k === 5 ? [[0, 0.4], [0.3, 0.4], [0.3, h * 0.6], [0.62, h * 0.6], [0.62, h * 1.2], [0.9, h * 1.2], [0.9, 0.4], [1, 0.4]]                   // steps
    : Array.from({ length: 5 }, (_, i) => [i / 4, 0.4 + h * 1.1 * Math.pow(i / 4, 2.4)]);                                                      // a swoop
  return (flip ? P.map(([f, y]): [number, number] => [1 - f, y]).reverse() : P).map(([f, y]) => [f * L, y]);
}
// A crown: a board along the head of a wall, from `foot` up to its outline over `y`, with a back and an edge of light.
function pleCrown(s: Batch, W: PleWall, k: number, u0: number, u1: number, foot: number, y: number, o: number, c: number, lit: number, flip: boolean) {
  const E = pleCrownLine(k, u1 - u0, flip).map(([u, h]): [number, number] => [u0 + u, y + h]), B: PleWall = { ...W, n: [-W.n[0], 0, -W.n[2]] }, b = o - 0.24, fine = s.mark();
  for (let i = 0; i + 1 < E.length; i++) {
    const [u, h] = E[i], [v, g] = E[i + 1], d = Math.hypot(v - u, g - h), n = [W.n[0] * 0.01 - (g - h) / d * (W.at(1, 0, 0)[0] - W.at(0, 0, 0)[0]), (v - u) / d, W.n[2] * 0.01 - (g - h) / d * (W.at(1, 0, 0)[2] - W.at(0, 0, 0)[2])] as const, p = W.at(u, h, o), q = W.at(v, g, o), r = W.at(v, g, b), t = W.at(u, h, b);
    pleGlow(s, () => { s.tri(...p, ...q, ...r, lit, n, true); s.tri(...p, ...r, ...t, lit, n, true); });
    if (v - u > 0.01) pleFan(s, B, [[u, y], [v, y], [v, g], [u, h]], b, shade(c, 0.8));
  }
  s.fineFrom(fine);
  for (let i = 0; i + 1 < E.length; i++) if (E[i + 1][0] - E[i][0] > 0.01) pleFan(s, W, [[E[i][0], foot], [E[i + 1][0], foot], [E[i + 1][0], E[i + 1][1]], [E[i][0], E[i][1]]], o, c);
}
// A works. Its paints, its pattern and its crown go by where it stands along its street or in its yard, so that neighbours
// differ in all three. A block has up to 71 works in its yard, whose trim must come to under contents.ts TRIM_MAX triangles,
// so each of those has a pattern on two sides at most and no crown.
function pleWorks(r: Recipe, s: Batch, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, y1 = t.top, yh = y1 + 0.7;
  const i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540), base = yard ? 0 : Math.floor(hash2(ax, az, 0x5a, 0x9e1) * 840), K: PlePaint = PLE_CLADS[(base + i * 3) % 7], pat = (base + i * 3) % PLE_WALLS, flip = (base + i) % 2 > 0;
  for (let f = 0; f < 4; f++) {
    const W = pleWall(t, f), L = W.L, front = f === (yard ? (t.x1 - t.x0 > t.z1 - t.z0 ? 2 : 1) : t.front), cell = i * 5 + f;
    if (front && !yard) continue;
    pleClad(s, W, -0.02, L + 0.02, CURB_H, yh, 0.02, K[0]);
    if (yard && front) plePattern(s, W, [0, 5, 2, 4, 7][i % 5], 0.3, L - 0.3, CURB_H + 0.5, y1 - 0.2, 0.034, K, flip);
    else { pleStrip(s, W, 0.4, L - 0.4, y1 - 1.9, y1 - 0.8, 0.034, cell); if (!yard) { pleRect(s, W, 0.05, CURB_H + 0.02, L - 0.05, CURB_H + 1.1, 0.034, K[1]); if (f % 2 !== t.front % 2 && !pleLean(1500)) plePattern(s, W, 1, 0.6, L - 0.6, CURB_H + 1.5, y1 - 2.2, 0.034, K, flip, 1); } }
  }
  if (yard) return;
  const W = pleWall(t, t.front), L = W.L, H = y1 - CURB_H, had = frontDoor(r.at, t.x0, t.x1, t.z0), bays = Math.max(1, Math.round(L / BAY)), du = had ? had[0] : L - L * Math.round(bays / 2) / bays, dw = had ? had[1] + 0.25 : Math.min(1.7, L * 0.3), head = CURB_H + 3.05;
  // The front: a plinth on either side of the door, a strip of windows high up or down at the height of the people inside, and
  // the pattern over the rest of it.
  pleClad(s, W, 0, L, CURB_H, yh, 0.02, K[0]);
  const low = pat % 2 > 0 && H > 6.2, a = Math.max(0.3, du - dw - 0.35), b = Math.min(L - 0.3, du + dw + 0.35), ym = head + 0.25;
  for (const [p, q] of [[0.3, a], [b, L - 0.3]]) if (q - p > 0.8) { pleRect(s, W, p, CURB_H + 0.02, q, CURB_H + 0.75, 0.034, K[2]); if (low) pleStrip(s, W, p, q, CURB_H + 1.15, CURB_H + 2.65, 0.034, i * 5); }
  if (!low) pleStrip(s, W, 0.3, L - 0.3, y1 - 1.35, y1 - 0.4, 0.034, i * 5);
  plePattern(s, W, pat, 0.3, L - 0.3, ym, low ? y1 + 0.3 : y1 - 1.6, 0.034, K, flip);
  // The doors, in two leaves with a round light in each.
  if (!had) for (const e of [-1, 1]) { pleRect(s, W, du + (e < 0 ? -dw : 0.03), CURB_H + 0.03, du + (e < 0 ? -0.03 : dw), head - 0.15, 0.036, K[3]); if (!pleLean(2300)) pleDisc(s, W, du + e * dw / 2, CURB_H + 1.75, 0.34, 0.34, 0.05, 0xffe0a0, true, 4); }
  pleCrown(s, W, (base + i * 2 + (base >> 3)) % PLE_CROWNS, 0.06, L - 0.06, y1 + (low ? 0.34 : -0.3), y1 + 0.66, 0.1, K[2], K[1], flip);
}
// A dock's building over its doors, and its other three sides, which show from the streets round it. A shallow dock's is left as
// it is, since a shop stands before it.
function pleDock(r: Recipe, s: Batch, t: Trim) {
  const D = r.L as DockLayout; if (!D.deep || t.front < 0) return;
  const seed = Math.floor(D.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x9e1), K: PlePaint = PLE_CLADS[Math.floor(h(1) * 7)], y1 = t.top, up = t.high - y1, yh = up > 0.5 ? y1 + 0.7 : y1, pat = Math.floor(h(2) * PLE_WALLS), flip = h(3) < 0.5;
  for (let f = 0; f < 4; f++) {
    const W = pleWall(t, f), L = W.L, turn = (f - t.front + 4) % 4, y0 = turn ? CURB_H + 0.01 : 6.02;
    pleClad(s, W, -0.08, L + 0.08, y0, yh, 0.08, K[0]);
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    if (!turn) { for (const [p, q] of [[0.4, L / 2 - 5.3], [L / 2 + 5.3, L - 0.4]]) if (q - p > 1.6) plePattern(s, W, [0, 5, 1, 2][Math.floor(h(4) * 4)], p, q, 6.4, y1 - 0.3, 0.094, K, p > 1); continue; }
    pleStrip(s, W, 0.5, L - 0.5, y1 - 1.9, y1 - 0.7, 0.094, seed % 97 + f);
    if (turn === 2) plePattern(s, W, pat, 0.5, L - 0.5, CURB_H + 1.0, y1 - 2.3, 0.094, K, flip);
    else { pleRect(s, W, 0, CURB_H + 0.03, L, CURB_H + 1.1, 0.094, K[1]); pleRect(s, W, 0, CURB_H + 1.4, L, CURB_H + 2.0, 0.094, K[2]); }
  }
  const front = pleWall(t, t.front), k = [0, 1, 2, 4, 6][Math.floor(h(5) * 5)];
  pleCrown(s, front, k, 0, front.L, y1 - 0.25, y1 + 0.7, 0.13, K[2], K[1], flip);
}
// A grid block's warehouse: its walls over the dock doors' height in a pattern, and a crown on the two sides that face streets.
function pleWarehouse(r: Recipe, s: Batch, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0x9e1) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x9e1), K: PlePaint = PLE_CLADS[Math.floor(h(1) * 7)], y1 = t.top, yard = r.yardSide as number, far = [2, 3, 0, 1][yard] ?? 0;
  for (let f = 0; f < 4; f++) {
    const W = pleWall(t, f), L = W.L, y0 = f === yard ? CURB_H + 5.03 : CURB_H + 0.01;
    if (r.ghost === f) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    pleClad(s, W, -0.04, L + 0.04, y0, y1 + 0.7, 0.04, K[0]); pleStrip(s, W, 0.6, L - 0.6, y1 - 1.7, y1 - 0.6, 0.054, seed % 97 + f);
    if (f === far) plePattern(s, W, Math.floor(h(2) * PLE_WALLS), 0.6, L - 0.6, CURB_H + 1, y1 - 2.1, 0.054, K, h(3) < 0.5);
    else if (f !== yard) pleRect(s, W, 0, CURB_H + 0.03, L, CURB_H + 2.4, 0.054, K[1]);
  }
  if (r.ghost !== far) { const W = pleWall(t, far); pleCrown(s, W, [0, 1, 2, 4, 6][Math.floor(h(5) * 5)], 0, W.L, y1 - 0.25, y1 + 0.7, 0.1, K[2], K[1], h(6) < 0.5); }
}
function pleLot(r: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  if (r.use === "pavilion") plePavilion(s, rnd, t);
  else pleWorks(r, s, t);
}

// ---- the streetlight --------------------------------------------------------------------------------
// A turquoise mast with a boomerang arm over the road, a saucer for a lamp, a starburst on top, and on
// half of them a banner over the pavement.
function pleLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, yaw = Math.atan2(-(hz - z), hx - x), ux = (hx - x) / L, uz = (hz - z) / L, at = (d: number, y: number) => [x + ux * d, y, z + uz * d] as const, v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, h = v - Math.floor(v);
  s.cyl(x, 3.95, z, 0.11, 7.9, PLE.turq, 6);
  const bar = (a0: number, y0: number, a1: number, y1: number, w: number, c: number) => { const [mx, my, mz] = at((a0 + a1) / 2, (y0 + y1) / 2); s.boxR(mx, my, mz, Math.hypot(a1 - a0, y1 - y0) + 0.1, w, 0.16, c, 0, yaw, Math.atan2(y1 - y0, a1 - a0)); };
  bar(-0.7, 6.6, L * 0.45, 8.1, 0.24, PLE.red); bar(L * 0.45, 8.1, L, 7.6, 0.2, PLE.red);
  s.cone(hx, 7.56, hz, 0.62, 0.34, PLE.cream, 8); pleGlow(s, () => s.cyl(hx, 7.33, hz, 0.44, 0.14, 0xfff4d8, 8), -2);
  pleGlow(s, () => { for (let i = 0; i < 3; i++) s.boxR(x, 8.35, z, 1.15, 0.1, 0.1, PLE.yel, 0, yaw, i * Math.PI / 3); });
  if (h < 0.5) { const [bx, by, bz] = at(-0.52, 4.95), c = [PLE.red, PLE.turq, PLE.yel, PLE.pink][Math.floor(h * 8)]; s.box(bx, by, bz, 0.78, 1.7, 0.06, c, yaw); pleGlow(s, () => s.boxR(bx, by + 0.2, bz, 0.4, 0.4, 0.1, PLE.cream, 0, yaw, Math.PI / 4)); }
}

// ---- what hangs on the fronts (tools/streetledges.ts) ---------------------------------------------------
// The signs' emblems. Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the
// second and 2 the board's own. A piece of six numbers is a bar from one point to another with its width. One of an odd length is
// a polygon's corners in order.
const PLE_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // an ice-cream cone
  [[1, 0.5, 0, 0.76, 0.52, 0.24, 0.52], [0, 0.18, 0.5, 0.82, 0.5, 0.86, 0.72, 0.66, 0.97, 0.34, 0.97, 0.14, 0.72], [2, 0.34, 0.64, 0.6, 0.82, 0.07]],
  // a milkshake and its straw
  [[0, 0.34, 0.02, 0.66, 0.02, 0.8, 0.62, 0.2, 0.62], [1, 0.14, 0.64, 0.86, 0.64, 0.66, 0.86, 0.34, 0.86], [0, 0.54, 0.8, 0.72, 1, 0.08], [2, 0.29, 0.36, 0.71, 0.36, 0.09]],
  // a rocket
  [[0, 0.36, 0.24, 0.64, 0.24, 0.68, 0.62, 0.5, 1, 0.32, 0.62], [1, 0.36, 0.24, 0.33, 0.5, 0.1, 0.16], [1, 0.64, 0.24, 0.9, 0.16, 0.67, 0.5], [1, 0.42, 0.2, 0.5, 0, 0.58, 0.2], [2, 0.5, 0.5, 0.6, 0.6, 0.5, 0.7, 0.4, 0.6]],
  // a record
  [[0, 0.3, 0.02, 0.7, 0.02, 0.98, 0.3, 0.98, 0.7, 0.7, 0.98, 0.3, 0.98, 0.02, 0.7, 0.02, 0.3], [1, 0.5, 0.28, 0.72, 0.5, 0.5, 0.72, 0.28, 0.5], [2, 0.5, 0.43, 0.57, 0.5, 0.5, 0.57, 0.43, 0.5]],
  // a bowling pin
  [[0, 0.38, 0.02, 0.62, 0.02, 0.74, 0.32, 0.58, 0.62, 0.42, 0.62, 0.26, 0.32], [0, 0.42, 0.6, 0.58, 0.6, 0.64, 0.86, 0.5, 1, 0.36, 0.86], [1, 0.4, 0.64, 0.6, 0.64, 0.08]],
  // a pair of scissors, open
  [[0, 0.36, 0.34, 0.8, 0.98, 0.1], [0, 0.64, 0.34, 0.2, 0.98, 0.1], [1, 0.24, 0.02, 0.44, 0.2, 0.28, 0.4, 0.08, 0.22], [1, 0.76, 0.02, 0.92, 0.22, 0.72, 0.4, 0.56, 0.2], [2, 0.26, 0.14, 0.34, 0.21, 0.27, 0.29, 0.18, 0.22], [2, 0.74, 0.14, 0.82, 0.22, 0.73, 0.29, 0.66, 0.21]],
  // a lady's shoe
  [[0, 0.02, 0.1, 0.42, 0.1, 0.72, 0.5, 0.94, 0.82, 0.62, 0.72, 0.3, 0.28], [0, 0.78, 0.02, 0.88, 0.02, 0.94, 0.8, 0.74, 0.54], [1, 0.12, 0.18, 0.28, 0.4, 0.13]],
  // a cup, steaming
  [[0, 0.24, 0.16, 0.6, 0.16, 0.72, 0.58, 0.12, 0.58], [0, 0.7, 0.24, 0.92, 0.26, 0.94, 0.54, 0.72, 0.54], [2, 0.73, 0.33, 0.84, 0.33, 0.85, 0.46, 0.75, 0.46], [1, 0.06, 0.09, 0.8, 0.09, 0.08], [1, 0.32, 0.68, 0.32, 0.94, 0.07], [1, 0.52, 0.68, 0.52, 0.94, 0.07]],
  // a fish
  [[0, 0.02, 0.5, 0.26, 0.24, 0.52, 0.26, 0.74, 0.5, 0.52, 0.74, 0.26, 0.76], [1, 0.68, 0.5, 0.98, 0.22, 0.9, 0.5, 0.98, 0.78], [2, 0.2, 0.56, 0.26, 0.62, 0.2, 0.68, 0.14, 0.62]],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
  // a television
  [[0, 0.04, 0.12, 0.96, 0.12, 0.96, 0.7, 0.04, 0.7], [2, 0.14, 0.22, 0.68, 0.22, 0.68, 0.6, 0.14, 0.6], [1, 0.76, 0.28, 0.88, 0.28, 0.88, 0.54, 0.76, 0.54], [0, 0.48, 0.7, 0.28, 0.98, 0.06], [0, 0.52, 0.7, 0.72, 0.98, 0.06]],
  // a balloon
  [[0, 0.5, 0.3, 0.78, 0.5, 0.84, 0.74, 0.66, 0.97, 0.34, 0.97, 0.16, 0.74, 0.22, 0.5], [1, 0.5, 0.3, 0.42, 0.2, 0.58, 0.2], [1, 0.5, 0.2, 0.6, 0.02, 0.05], [2, 0.3, 0.72, 0.4, 0.88, 0.07]],
];
const pleBoardOf = (v: number) => PLE_BOARDS[Math.floor(v / PLE_SIGNS) % PLE_BOARDS.length];
// The paints of an emblem on a board of colour c: ink and red on the light boards, cream and yellow on the others.
const pleOn = (c: number) => c === PLE_BOARDS[5] ? [0x1f7f86, 0xd8322a, c] : c === PLE_BOARDS[3] ? [0xb8241e, 0x2a5a9a, c] : [0xfff2d8, 0xffd23c, c];
// An emblem on a wall, `h` m square about (u, y).
function pleEmblem(s: Batch, W: PleWall, u: number, y: number, h: number, o: number, k: number, paints: number[]) {
  PLE_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, d = o + 0.005 * n, c = paints[e[0]];
    if (e.length === 6) { const dx = e[3] - e[1], dy = e[4] - e[2], l = Math.hypot(dx, dy), p = dy / l * e[5] / 2, q = dx / l * e[5] / 2; pleFan(s, W, [[X(e[1] + p), Y(e[2] - q)], [X(e[3] + p), Y(e[4] - q)], [X(e[3] - p), Y(e[4] + q)], [X(e[1] - p), Y(e[2] + q)]], d, c, true); }
    else { const P: [number, number][] = []; for (let i = 1; i < e.length; i += 2) P.push([X(e[i]), Y(e[i + 1])]); pleFan(s, W, P, d, c, true); }
  });
}
// The pieces of a pleFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type PleHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// The edge round a board's outline (its corners in order), from the wall out to `d`.
function pleRim(s: Batch, W: PleWall, q: [number, number][], d0: number, d: number, c: number) {
  const R = [W.at(1, 0, 0)[0] - W.at(0, 0, 0)[0], W.at(1, 0, 0)[2] - W.at(0, 0, 0)[2]];
  q.forEach(([u, y], i) => { const [v, g] = q[(i + 1) % q.length], n = [R[0] * (g - y), u - v, R[1] * (g - y)] as const, p = W.at(u, y, d), r = W.at(v, g, d), t = W.at(v, g, d0), b = W.at(u, y, d0); s.tri(...p, ...r, ...t, c, n); s.tri(...p, ...t, ...b, c, n); });
}
// A wall sign: a boomerang, a lozenge or a cloud, with its emblem and two bars of light for its words.
const pleWallSign: PleHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const W: PleWall = { L: w, at: (u, y, d) => [w / 2 - u, y, -o - d], n: [0, 0, -1] }, h = y1 - y0, L = e - a, ym = (y0 + y1) / 2, c = pleBoardOf(v), paints = pleOn(c), rim = c === PLE.cream ? PLE.red : PLE.cream, kind = Math.floor(v / 5) % 3, U = (f: number) => a + f * L, Y = (f: number) => y0 + f * h;
  let em = a + h * 0.75, wu = a + h * 1.35, we = e - h * 0.6, wy = ym;   // (where its emblem's middle and its words are)
  if (kind === 0) {   // a boomerang, its emblem where its arms meet
    em = U(0.36); wu = 0; we = 0;
    const T: [number, number][] = [[0.03, 1], [0.13, 0.94], [0.28, 0.76], [0.46, 0.7], [0.72, 0.84], [0.98, 1]], B: [number, number][] = [[0, 0.76], [0.12, 0.34], [0.27, 0.03], [0.44, 0], [0.7, 0.26], [1, 0.72]], at = (q: [number, number], g: number, m: number): [number, number] => [U(q[0]) + (q[0] < 0.1 ? g : q[0] > 0.9 ? -g : 0), Y(q[1]) + m * g];
    for (const [g, d, k] of [[0, 0.076, rim], [h * 0.055, 0.092, c]]) for (let i = 0; i < 5; i++) pleFan(s, W, [at(B[i], g, 1), at(B[i + 1], g, 1), at(T[i + 1], g, -1), at(T[i], g, -1)], d, k, d > 0.08);
    const f = s.mark(); pleRim(s, W, [...B, ...[...T].reverse()].filter((_, i) => i % 2 === 0 || i > 8).map(([p, q]) => [U(p), Y(q)]), 0, 0.0755, rim);
    // (Its words run up its longer arm.)
    for (const [k, l, m, n] of [[0, 0.04, 0.17, 0.9], [1, -0.15, -0.06, 0.74]]) pleFan(s, W, [[U(0.5), Y(0.36 + l)], [U(n), Y(0.36 + l + (n - 0.5) * 1.02)], [U(n), Y(0.36 + m + (n - 0.5) * 1.02)], [U(0.5), Y(0.36 + m)]], 0.104, paints[k], true);
    s.fineFrom(f);
  } else {
    const O = (g: number): [number, number][] => kind === 1 ? [[a + g * 2, ym], [a + h * 0.62 + g * 0.5, y0 + g], [e - h * 0.62 - g * 0.5, y0 + g], [e - g * 2, ym], [e - h * 0.62 - g * 0.5, y1 - g], [a + h * 0.62 + g * 0.5, y1 - g]]
      : [[0.05, 0.06], [0.95, 0.06], [1, 0.3], [0.97, 0.56], [0.86, 0.64], [0.72, 0.8], [0.55, 0.8], [0.43, 0.96], [0.2, 1], [0.08, 0.72], [0, 0.42]].map(([p, q]): [number, number] => { const x = U(p), y = Y(q), k = Math.hypot(x - U(0.5), y - Y(0.45)); return [x - (x - U(0.5)) / k * g * 1.3, y - (y - Y(0.45)) / k * g * 1.3]; });
    if (kind === 1) { em = (a + e) / 2; wu = 0; we = 0; } else { em = U(0.24); wu = U(0.42); we = U(0.92); wy = Y(0.4); }
    pleFan(s, W, O(0), 0.076, rim); pleFan(s, W, O(h * 0.06), 0.092, c, true);
    const f = s.mark(); pleRim(s, W, O(0), 0, 0.0755, rim); s.fineFrom(f);
  }
  const f = s.mark(); pleEmblem(s, W, em, Y(kind === 0 ? 0.37 : 0.5), h * (kind === 0 ? 0.62 : 0.74), 0.106, v % PLE_SIGNS, paints);
  for (const [p, q] of kind === 1 ? [[a + h * 0.62, em - h * 0.5], [em + h * 0.5, e - h * 0.62]] : [[wu, we]]) if (q - p > 0.3) { pleRect(s, W, p, wy - h * 0.02, q, wy + h * 0.15, 0.104, paints[0], true); pleRect(s, W, p, wy - h * 0.2, p + (q - p) * 0.66, wy - h * 0.1, 0.104, paints[1], true); }
  s.fineFrom(f);
};
// A sign that hangs from a rod over the pavement, its emblem on both sides: a round board in a starburst, an arrow that bends back
// to the shop, or a speech bubble.
const pleHanger: PleHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = pleBoardOf(v), paints = pleOn(c), zm = -o - 0.2 - h * 0.5, kind = Math.floor(v / 5) % 3, ym = y0 + h / 2, rim = c === PLE.cream ? PLE.red : PLE.yel, t = 0.03;
  for (const k of [-1, 1]) {
    const W: PleWall = { L: h, at: (u, y, d) => [x + k * (t + d), y, zm - k * u], n: [k, 0, 0] }, q = -k;   // (q: which way along it the shop is)
    if (kind === 0) {
      for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4 + Math.PI / 8, r = h * 0.38, l = h * (i % 2 ? 0.5 : 0.56); pleFan(s, W, [[Math.cos(b - 0.36) * r, ym + Math.sin(b - 0.36) * r], [Math.cos(b) * l, ym + Math.sin(b) * l * 0.95], [Math.cos(b + 0.36) * r, ym + Math.sin(b + 0.36) * r]], 0, rim === c ? PLE.cream : rim, true); }
      pleDisc(s, W, 0, ym, h * 0.4, h * 0.4, 0.004, c, true, 8);
    } else if (kind === 1) { pleRect(s, W, -h * 0.42, y0 + h * 0.3, h * 0.42, y1, 0, c, true); pleFan(s, W, [[-q * h * 0.42, y0 + h * 0.32], [q * h * 0.1, y0 + h * 0.32], [q * h * 0.36, y0]], 0.004, rim === c ? PLE.cream : rim, true); }
    else { pleFan(s, W, [[-0.3, 0.24], [0.3, 0.24], [0.48, 0.42], [0.48, 0.82], [0.3, 1], [-0.3, 1], [-0.48, 0.82], [-0.48, 0.42]].map(([u, y]) => [u * h, y0 + y * h]), 0, c, true); pleFan(s, W, [[q * h * 0.05, y0 + h * 0.25], [q * h * 0.3, y0 + h * 0.25], [q * h * 0.42, y0]], 0, c, true); }
    const f = s.mark(); pleEmblem(s, W, 0, kind === 0 ? ym : y0 + h * (kind === 1 ? 0.66 : 0.62), h * (kind === 0 ? 0.52 : 0.58), 0.012, v % PLE_SIGNS, paints); s.fineFrom(f);
  }
  const f = s.mark(); s.boxFaces(43, x, y1 + 0.05, (zm - h * 0.5 - o) / 2, 0.06, 0.06, h * 0.5 - o - zm, PLE.chrome); s.fineFrom(f);
};
// A lamp by a door: a globe on a chrome arm, or a bright cone on a plate that throws its light down.
const pleDoorLamp: PleHung = (s, w, a, _e, y0, _y1, o, v) => {
  const x = w / 2 - a, z = -o - 0.24, f = s.mark();
  if ((v + Math.round(a * 10)) % 2) { s.boxFaces(63, x, y0 - 0.18, z / 2 - o / 2, 0.05, 0.05, -z - o, PLE.chrome); pleGlow(s, () => s.lathe("pleGlobe", [[0, 0], [0.8, 0.2], [1, 0.5], [0.8, 0.8], [0, 1]], x, y0 - 0.17, z, 0.17, 0.34, 0xffe6b4, 6), -2); }
  else { s.boxFaces(63, x, y0 + 0.12, z / 2 - o / 2, 0.05, 0.05, -z - o, PLE.chrome); s.lathe("pleShade", [[1, 0], [0.24, 0.8], [0, 1]], x, y0 - 0.1, z, 0.2, 0.36, [PLE.red, PLE.turq, PLE.yel][Math.round(a * 7) % 3], 7); pleGlow(s, () => s.lathe("pleBulb", [[0, 0], [0.9, 0.35], [0.7, 1]], x, y0 - 0.2, z, 0.12, 0.16, 0xffe6b4, 6), -2); }
  s.fineFrom(f);
};
const PLE_HUNG: readonly (PleHung | null)[] = [null, pleWallSign, pleHanger, pleDoorLamp];

// ---- recipes ---------------------------------------------------------------------------------------
const PLE_WORDS = ["MALTS", "EATS", "SODA", "TOYS", "PIES", "HATS", "SHOES", "DRUGS", "CAFE", "BOWL", "RADIO", "DANCE"];
const PLE_DRAWS: CityDress["draws"] = {
  pleFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); PLE_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  // One of the town's pictures: in a shop's window, or giant on an oval (`bg`) on a works' wall.
  pleArt(r, _g, s) {
    const W = pleWall({ x0: -5, x1: 5, z0: 0, z1: 1, top: 0, high: 0, front: 2 }, 2), q = r.r as number, y = r.y as number;
    if (r.bg !== undefined) pleDisc(s, W, 5, y, q * 1.6, q * 1.15, 0.07, r.bg as number, false, 14);   // (over the works' own pattern: pleWorks)
    pleArt(s, W, r.what as number, 5, y, q, r.bg !== undefined ? 0.087 : 0.145, r.c as number);
  },
  pleRoof(r, _g, s) {
    const y = r.y as number, h = r.h as number;
    if (r.turn) { s.cyl(0, y + 0.5, 0, 0.16, 1.0, PLE.chrome, 6); s.cyl(0, y + 0.1, 0, 0.8, 0.2, PLE.red, 8); return; }   // (its head is a mover's)
    for (const [a, b] of PLE_FOUR) s.box(a * 0.62, y + 0.4, b * 0.3, 0.12, 0.8, 0.12, 0x7b868e);
    s.box(0, y + 0.8, 0, 1.6, 0.12, 0.9, PLE.red);
    pleGiant(s, r.what as number, 0, y + 0.86, 0, h);
  },
  pleBunting(r, _g, s) { stringAcross(s, r.half as number, 8.0, PLE.turq, { hang: ["pennant", "pennant", "pennant", "bulb"], colors: [PLE.red, PLE.cream, PLE.turq, 0xffe08a, PLE.yel, PLE.cream, PLE.pink, 0xffe08a], every: 1.15, sag: 0.7 }); },
  pleBlade(r, _g, s) {
    const w = PLE_WORDS[r.w as number], c = r.c as number, lh = 0.74, H = w.length * (lh + 0.2) + 0.4, y0 = CURB_H + 5.7, y1 = y0 + H;   // (over the view of a camera passing it)
    pavementObstacle(0, 0, 0.16); overhead(-0.3, -1.5, 0.3, -0.3);
    s.cyl(0, (y1 + 0.9) / 2, 0, 0.1, y1 + 0.9, PLE.chrome, 6); s.span(-0.17, y0, -1.25, 0.17, y1, -0.22, c);
    for (const z of [-1.3, -0.2]) pleGlow(s, () => s.box(0, (y0 + y1) / 2, z, 0.4, H, 0.1, 0xfff0c0));
    for (const k of [-1, 1]) for (let i = 0; i < w.length; i++) pleWord(s, k * 0.2, y1 - 0.3 - lh - i * (lh + 0.2), -0.75, 0, k > 0 ? -1 : 1, w[i], lh, 0.13, 0xfff6d8);
    pleStar(s, 0, y1 + 0.75, -0.75, Math.PI / 2);
  },
  pleVend(r, _g, s) {
    const c = r.c as number, y = CURB_H; pavementObstacle(0, 0, 0.5);
    s.span(-0.5, y, -0.38, 0.5, y + 1.85, 0.38, c); s.cyl(0, y + 1.85, 0, 0.5, 0.76, c, 12, Math.PI / 2);
    pleGlow(s, () => { s.box(0, y + 1.75, -0.4, 0.74, 0.5, 0.06, PLE.cream); s.box(-0.14, y + 0.95, -0.4, 0.5, 0.8, 0.06, 0xbdf0ff); });
  },
  pleBooth(_r, _g, s) {
    const y = CURB_H; pavementObstacle(0, 0, 0.65);
    for (const [a, b] of PLE_FOUR) s.box(a * 0.46, y + 1.15, b * 0.46, 0.12, 2.3, 0.12, PLE.red);
    s.box(0, y + 0.3, 0, 0.9, 0.6, 0.9, PLE.red); s.box(0, y + 2.62, 0, 1.1, 0.14, 1.1, PLE.red); pleGlow(s, () => { s.box(0, y + 2.42, 0, 1.08, 0.28, 1.08, 0xfff2c8); s.box(0, y + 1.45, 0, 0.8, 1.66, 0.8, 0x9fd8e0); });
  },
  pleFence(r, _g, s) {
    const n = r.n as number, y = CURB_H, m = Math.max(2, Math.round(n / 0.42)), X = [0, 2].map((f) => pleWall({ x0: -n / 2, x1: n / 2, z0: 0, z1: 0, top: 0, high: 0, front: f }, f));
    for (let i = 0; i < m; i++) { const u = n * (i + 0.5) / m; for (const V of X) pleFan(s, V, [[u - 0.13, y], [u + 0.13, y], [u + 0.13, y + 0.82], [u, y + 1.0], [u - 0.13, y + 0.82]], 0.045, 0xfaf8f0); }
    for (const q of [0.6, 0.25]) s.box(0, y + q, 0, n, 0.1, 0.05, 0xfaf8f0);
  },
  pleCarport(r, g, s) {
    const y = CURB_H; g.span(-1.7, y, -3.0, 1.7, y + 0.03, 2.9, 0xc9c2b4); pleCar(s, 0, y + 0.03, 0.1, r.out ? Math.PI / 2 : -Math.PI / 2, r.c as number);
    for (const [a, b] of PLE_FOUR) s.box(a * 1.6, y + 1.15, 1.05 + b * 1.65, 0.1, 2.3, 0.1, PLE.cream);
    s.boxR(0, y + 2.42, 1.0, 3.8, 0.14, 4.2, r.wall as number, 0.06, 0, 0); s.box(0, y + 2.3, -1.12, 3.84, 0.26, 0.1, PLE.cream);
  },

  // ---- the landmarks at street level ----
  // The Starlite drive-in, its screen at the origin facing local -z over its yard.
  pleDrive(_r, g, s) {
    const y = CURB_H;
    g.span(-12, y, -24, 12, y + 0.03, -7, 0xc4b79c);
    const w = 9.2, y0 = 5.2, y1 = 16;
    s.span(-w, y0 - 0.3, 0.05, w, y1 + 0.3, 0.7, PLE.turq); for (const q of [y0 - 0.25, y1 + 0.25]) s.span(-w - 0.3, q - 0.25, -0.15, w + 0.3, q + 0.25, 0.9, PLE.red);
    s.quad([w - 0.2, y0, -0.02], [0.2 - w, y0, -0.02], [0.2 - w, y1, -0.02], [w - 0.2, y1, -0.02], 0xffffff, panelTile("mainstreet-pleasantville", "video", 0));
    for (const x of [-7, 0, 7]) { s.box(x, 2.5, 0.4, 0.35, 5, 0.35, PLE.cream); s.boxR(x, 4.4, 2.5, 0.25, 9.4, 0.25, PLE.cream, -0.38, 0, 0); }
    pleWord(s, 0, 9.2, 0.85, 1, 0, "STARLITE", 3.1, 0.3, 0xffe04a);
    for (let i = 0; i < 9; i++) pleGlow(s, () => { for (const k of [-1, 1]) s.boxR((i - 4) * 2.2, y1 + 1.1, 0.4 + k * 0.1, 1.1, 0.18, 0.16, i % 2 ? PLE.pink : PLE.yel, 0, 0, k * Math.PI / 4); });
    [-9.4, -4.8, 0, 4.8, 9.4].forEach((x, i) => { for (const [z, k] of [[-10.5, 0], [-20.4, 3]]) { if (i === 2 && k) continue; pleCar(s, x, y + 0.03, z, -Math.PI / 2, PLE_PAINTS[(i + k) % 6]); } });
  },
  // Its ticket booth and arrow sign, on a frame whose local -z faces the street.
  pleTicket(_r, _g, s) {
    const y = CURB_H; pavementObstacle(0, 0, 1.4);
    s.cyl(0, y + 1.2, 0, 1.1, 2.4, PLE.cream, 10); pleGlow(s, () => s.cyl(0, y + 1.6, 0, 1.14, 0.8, 0xffe0a0, 10)); s.cone(0, y + 2.9, 0, 1.9, 1.1, PLE.red, 10); pleGiant(s, 3, 0, y + 3.2, 0, 2.6);
    s.cyl(3.4, 4.6, 0, 0.2, 9.2, PLE.chrome, 8); s.span(1.4, 6.0, -0.2, 7.2, 8.6, 0.2, PLE.red); for (const k of [-1, 1]) pleWord(s, 4.4, 6.5, k * 0.28, k, 0, "MOVIES", 1.5, 0.17, 0xfff2c8);
    pleGlow(s, () => { for (const k of [-1, 1]) s.tri(7.2, 9.4, k * 0.12, 9.6, 6.6, k * 0.12, 7.2, 3.9, k * 0.12, PLE.yel, [0, 0, k], true); });
  },
  // The Comet diner, a railway carriage in chrome, its front on local -z.
  pleDiner(_r, g, s) {
    const y = CURB_H, w = 10, d = 3.4;
    for (const x of [-w, w]) s.cyl(x, y + 2.1, 0, d, 4.2, PLE.chrome, 16);
    s.span(-w, y, -d, w, y + 4.2, d, PLE.chrome);
    for (const [a, b, c, o] of [[0.35, 0.95, PLE.red, 0.06], [3.3, 3.75, PLE.red, 0.06], [3.85, 4.0, PLE.turq, 0.08]] as const) { s.span(-w, y + a, -d - o, w, y + b, d + o, c); for (const x of [-w, w]) s.cyl(x, y + (a + b) / 2, 0, d + o, b - a, c, 16); }
    pleGlow(s, () => { s.span(-w, y + 1.35, -d - 0.04, w, y + 2.9, d + 0.04, 0xffd890); for (const x of [-w, w]) s.cyl(x, y + 2.12, 0, d + 0.04, 1.55, 0xffd890, 16); }, -2);
    for (let i = 0; i < 9; i++) for (const k of [-1, 1]) s.box(-w + i * 2.5, y + 2.12, k * (d + 0.06), 0.16, 1.6, 0.1, PLE.chrome);
    for (let i = 0; i < 6; i++) { const x = -6.2 + i * 2.5; for (const k of [-1, 1]) { s.box(x, y + 1.75, k * (d + 0.06), 0.62, 0.8, 0.05, 0x3a2c30); s.ico(x, y + 2.35, k * (d + 0.03), 0.26, 0x3a2c30); } }
    for (const x of [-w, w]) s.cyl(x, y + 4.35, 0, d - 0.4, 0.4, PLE.cream, 16); s.span(-w, y + 4.2, -d + 0.4, w, y + 4.55, d - 0.4, PLE.cream);
    pleGlow(s, () => { for (const k of [-1, 1]) s.span(-w, y + 4.25, k * (d - 0.15) - 0.1, w, y + 4.42, k * (d - 0.15) + 0.1, 0xff4a6a); });
    s.cyl(0, y + 8.3, 0, 0.22, 8, PLE.chrome, 8); s.span(-4.6, y + 5.5, -0.3, 4.6, y + 9.0, 0.3, PLE.red); for (const k of [-1, 1]) pleWord(s, 0, y + 6.1, k * 0.4, k, 0, "EATS", 2.4, 0.3, 0xfff2c8);
    s.span(-1.2, y, -d - 2.2, 1.2, y + 3.0, -d, PLE.cream); g.span(-12, y, d, 12, y + 0.02, d + 12, 0x5c5f66);
    for (const [x, i] of [[-8, 0], [-3, 1], [3, 2], [8, 3]]) pleCar(s, x, y + 0.02, d + 4.9, Math.PI / 2, PLE_PAINTS[i]);
  },
  // The bandstand on its green: eight posts under a striped roof, with strings of bulbs out to poles.
  pleStand(_r, g, s) {
    const y = CURB_H, P = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r];
    for (const [r, c] of [[9.6, 0xe0463a], [8.6, 0xf7d046], [7.6, 0x5cb040]]) g.cyl(0, y + (10 - r) * 0.04, 0, r, 0.16, c, 20);
    s.cyl(0, y + 0.6, 0, 5.4, 1.2, PLE.cream, 8); s.cyl(0, y + 1.22, 0, 5.5, 0.14, PLE.red, 8);
    const E = y + 6.6;   // (its eaves, over the booths' roofs)
    pleTent(s, Array.from({ length: 16 }, (_, i) => P((i + 1) * Math.PI / 8, 6.3)), 1, 0, E, 0, 4.4, PLE.red);
    // (Under it a lit ceiling and a ring of bulbs.)
    pleGlow(s, () => { s.ico(0, E + 4.8, 0, 0.7, PLE.yel); s.cyl(0, E - 0.02, 0, 6.1, 0.1, 0xffe2a8, 16); for (let i = 0; i < 16; i++) { const [x, z] = P(i * Math.PI / 8, 5.9); s.ico(x, E - 0.3, z, 0.24, i % 2 ? 0xffe08a : PLE.red); } });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8, [x, z] = P(a, 5.1), [u, v] = P(a, 9.2), [e, f] = P(a, 6.2);
      s.cyl(x, (y + 1.2 + E) / 2 + 0.1, z, 0.15, E - y - 1.1, PLE.cream, 6); s.box(u, y + 2.9, v, 0.14, 5.8, 0.14, PLE.turq); pleGlow(s, () => s.ico(u, y + 5.95, v, 0.36, [PLE.red, PLE.yel, PLE.turq, PLE.pink][i % 4]));
      cityString(s, e, E + 0.1, f, u, y + 5.8, v, { hang: ["bulb", "pennant"], colors: [0xffe08a, PLE.red, 0xffe08a, PLE.turq], every: 0.7, sag: 0.4 });
    }
  },
  // The sand round the rocket (the rocket is a landmark).
  pleRocket(_r, g) {
    g.cyl(0, CURB_H + 0.02, 0, 9, 0.06, 0xe6d3a0, 18);
  },
};

// ---- what moves --------------------------------------------------------------------------------------
// A flying saucer, the picture's star, on loan to the town.
function pleSaucer(b: Batch) {
  b.lathe("pleSaucer", [[0.2, 0], [0.62, 0.14], [1, 0.46], [0.94, 0.6], [0.5, 0.86], [0.42, 1]], 0, -1.2, 0, 6.2, 2.6, PLE.chrome, 16);
  pleGlow(b, () => { b.ico(0, 1.5, 0, 2.2, 0x8ff6e0, 0.85); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.box(Math.cos(a) * 6.05, 0.15, Math.sin(a) * 6.05, 0.8, 0.6, 0.8, [PLE.red, PLE.yel, 0x5aff9a][i % 3], -a); } b.cyl(0, -1.25, 0, 1.6, 0.3, 0xaaffc8, 10); });
}
// A carhop on roller skates with her tray up.
function pleCarhop(b: Batch) {
  for (const k of [-1, 1]) { b.box(0.05 * k, 0.45, k * 0.12, 0.14, 0.75, 0.13, 0xe8b890); b.box(0.05 * k, 0.07, k * 0.12, 0.42, 0.14, 0.14, PLE.cream); }
  b.cone(0, 1.0, 0, 0.46, 0.7, PLE.red, 8); b.box(0, 1.4, 0, 0.3, 0.5, 0.42, PLE.cream); b.ico(0, 1.88, 0, 0.2, 0xe8b890); b.ico(-0.1, 1.98, 0, 0.22, 0xb04a24); b.box(0, 2.13, 0, 0.26, 0.1, 0.3, PLE.red);
  b.boxR(0.15, 1.75, 0.34, 0.1, 0.7, 0.1, 0xe8b890, 0.2, 0, -0.2); b.cyl(0.22, 2.12, 0.42, 0.42, 0.05, PLE.chrome, 8); b.cyl(0.1, 2.32, 0.42, 0.11, 0.36, PLE.pink, 6); b.box(0.36, 2.24, 0.42, 0.24, 0.2, 0.24, PLE.yel);
}
// A landmark after dark: a giant thing again, a little proud of itself in its own light, and a ring of bulbs.
function pleLit(b: Batch, k: number, y: number, h: number) { const n0 = b.mark(); pleGiant(b, k, 0, 0, 0, h, 0, false); b.scaleFrom(n0, 1.04, 0, h / 2, 0); b.liftFrom(n0, y); }
function pleRing(b: Batch, y: number, r: number) { for (let i = 0; i < 10; i++) { const a = i / 5 * Math.PI; b.box(Math.cos(a) * r, y, Math.sin(a) * r, 0.6, 0.6, 0.6, i % 2 ? 0xffe08a : 0xff6a8a, -a); } }
// The water tower's glass, its straw and its cream.
function pleShake(b: Batch) {
  b.lathe("pleCup", [[0.62, 0], [1, 1]], 0, 16, 0, 5.6, 10, PLE.pink, 14); for (let i = 0; i < 14; i += 2) { const a = i / 14 * Math.PI * 2; b.boxR(Math.cos(a) * 4.62, 21, -Math.sin(a) * 4.62, 0.2, 10, 1.1, PLE.cream, 0, a, -0.21); }
  b.cyl(0, 26.2, 0, 5.9, 0.9, PLE.chrome, 14); b.ico(0, 27.2, 0, 5.2, PLE.cream, 0.7); b.ico(0.4, 30.4, 0, 3.2, PLE.cream, 0.75, 1); b.ico(0.4, 33.1, 0, 1.4, PLE.red); b.boxR(3.2, 31, 0.5, 0.8, 11, 0.8, PLE.red, 0, 0, -0.28);
}

// A carhop's round in a landmark's frame (ox, oz, rot): a ring to x = -h and h, from z = a to b, its
// corners cut, through the gaps between the parked cars.
const pleHops = (ox: number, oz: number, rot: number, h: number, a: number, b: number) => new MoverPath([[-h, a + 1], [1 - h, a], [h - 1, a], [h, a + 1], [h, b - 1], [h - 1, b], [1 - h, b], [-h, b - 1]].map(([x, z]) => [ox + Math.cos(rot) * x + Math.sin(rot) * z, oz - Math.sin(rot) * x + Math.cos(rot) * z]), true);

export const PLE_DRESS: CityDress = {
  draws: PLE_DRAWS,
  trim: {
    lotBuilding: pleLot,
    dock: (r, _g, s, _rnd, t) => pleDock(r, s, t),
    warehouse: (r, _g, s, _rnd, t) => pleWarehouse(r, s, t),
  },
  lamp: pleLamp,
  markReach: 600,
  marks: () => [
    ...PLE_TALL.map(([x, z, k, h, m], i): CityMark => ({ name: `tall sign ${k}`, at: [x, z, i * 0.7], draw(b) {
      for (let j = 0; j < 4; j++) b.cyl(0, m * (j + 0.5) / 4, 0, 0.7, m / 4, j % 2 ? PLE.cream : PLE.red, 8);
      b.cyl(0, m, 0, 2.2, 0.5, PLE.turq, 10); pleGiant(b, k, 0, m, 0, h, 0, false);
    }, lights(b) { pleLit(b, k, m, h); pleRing(b, m, 2.3); } })),
    { name: "rocket", at: [325, -143, 0.3], draw(b) { pleGiant(b, 7, 0, 0, 0, 20.8, 0, false); for (const y of [8.2, 14.5]) b.cyl(0, y, 0, 4.4, 0.5, PLE.turq, 10); },
      lights(b) { pleLit(b, 7, 0, 20.8); pleRing(b, 8.2, 4.5); pleRing(b, 14.5, 4.3); } },
    { name: "milkshake", at: PLE_TOWER, draw(b) {
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.boxR(Math.cos(a) * 4.4, 8, Math.sin(a) * 4.4, 0.5, 16.4, 0.5, PLE.cream, 0, -a, 0.09); }
      b.cyl(0, 8, 0, 4.9, 0.4, PLE.red, 12); b.cyl(0, 15.7, 0, 4.6, 0.8, PLE.red, 14); pleShake(b);
    }, lights(b) { const n0 = b.mark(); pleShake(b); b.scaleFrom(n0, 1.03, 0, 24, 0); pleRing(b, 26.2, 6); pleRing(b, 15.7, 4.7); } },
  ],
  movers: (plan) => {
    const pleRound = new MoverPath(PLE_ROUND, true), spins = [...plan.contents?.blocks.values() ?? []].flat().filter((r) => r.k === "pleRoof" && r.turn), kinds = [...new Set(spins.map((r) => r.what as number))];
    const fly = (t: number, i: number, p: MoverPose, y: number) => { pleRound.at(t * 9 + i * pleRound.length / 3, p); p.y = y + Math.sin(t * 0.7 + i * 2) * 1.8; };
    const hops = [pleHops(-84, 151, -0.054, 5.5, 4.5, 12.3), pleHops(346, 154, Math.PI / 2 - 0.0873, 7.1, -15.45, -6.6)];
    return [
      ...kinds.map((k) => { const at = spins.filter((r) => r.what === k); return { n: at.length, reach: 170, draw: (b: Batch) => pleGiant(b, k, 0, 0, 0, at[0].h as number), pose(t: number, i: number, p: MoverPose) { const r = at[i], h = r.at!; p.x = h[0]; p.z = h[1]; p.y = (r.y as number) + 1; p.yaw = t * 0.63 + i; } }; }),
      { n: 3, reach: 320, draw: pleSaucer, pose(t, i, p) { fly(t, i, p, 33); p.yaw = t * 0.5; p.roll = Math.sin(t * 0.9 + i) * 0.12; p.pitch = Math.cos(t * 0.8 + i) * 0.1; } },
      { n: 4, reach: 130, draw: pleCarhop, pose(t, i, p) { const h = hops[i >> 1]; h.at(t * 1.7 + (i % 2) * h.length / 2, p); p.roll = Math.sin(t * 3) * 0.08; p.y = CURB_H; } },
      { n: 1, reach: 170, draw: (b) => pleGiant(b, 3, 0, 0, 0, 4.6), pose(t, _i, p) { p.x = -84; p.z = 151; p.y = 12; p.yaw = t * 0.78; } },
      // The saucers' beams, and the drive-in's searchlights.
      { n: 3, beam: true, reach: 320, draw: (b) => moverBeam(b, 33, 1.4, 8, 0x8affb0), pose(t, i, p) { fly(t, i, p, 32); p.yaw = 0; p.roll = Math.PI; } },
      { n: 2, beam: true, draw: (b) => moverBeam(b, 190, 0.6, 10, 0xa09070), pose(t, i, p) { p.x = i ? 350 : 356; p.z = i ? 168 : 146; p.y = 3; p.yaw = t * (i % 2 ? 0.21 : -0.17) + i * 1.7; p.pitch = 0.5 + 0.16 * Math.sin(t * 0.3 + i); } },
    ];
  },
};
