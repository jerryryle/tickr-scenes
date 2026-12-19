// Pleasantville's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// pleasantville-look.ts, its landmarks and its movers. Every top-level name starts with "ple",
// "PLE" or "Ple", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { MoverPath, moverBeam } from "../citymovers.ts";
import type { CityMark, MoverPose } from "../citymovers.ts";
import { CITY_TRIM } from "../contents.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_DEPTH, DOCK_PLATFORM } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { PLE_TALL, PLE_TOWER } from "./pleasantville-look.ts";
import { cityString, stringAcross } from "../citystrings.ts";
import { NEON_CHASE } from "../signallamps.ts";

const PLE = { red: 0xe0302a, turq: 0x19aaa4, pink: 0xff86ae, yel: 0xffc832, cream: 0xfff2d8, chrome: 0xd5dde2, steel: 0x7b868e, ink: 0x24262c, blue: 0x3f8fe0, orange: 0xff8a3a, tan: 0xd69a52, brown: 0x7a4526 };
// The saucers' round over the middle of town, the drive-in and Main Street.
const PLE_ROUND: [number, number][] = [[335, 150], [560, 60], [560, -200], [430, -330], [200, -300], [-60, -180], [-250, 60], [-180, 240], [-60, 160]];
const PLE_PAINTS = [0x35b3ad, 0xf47fa4, 0xe8473c, 0xf5c542, 0x6fb7e8, 0xf6ecd2];   // the finned cars'

// What `fn` draws shines in its own colour after dark (facade.ts, aux.z -6), or as a warm lamp (-2).
function pleGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
const PLE_FOUR = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// With a third of its chunk's allowance of trim gone, a building has less, so that every one has some.
const pleLean = () => CITY_TRIM.used > 1000;
const pleHash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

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
  const { x0, z0, x1, z1 } = t;
  if (f === 0) return { L: x1 - x0, at: (u, y, o) => [x0 + u, y, z1 + o], n: [0, 0, 1] };
  if (f === 1) return { L: z1 - z0, at: (u, y, o) => [x1 + o, y, z1 - u], n: [1, 0, 0] };
  if (f === 2) return { L: x1 - x0, at: (u, y, o) => [x1 - u, y, z0 - o], n: [0, 0, -1] };
  return { L: z1 - z0, at: (u, y, o) => [x0 - o, y, z0 + u], n: [-1, 0, 0] };
}
function pleFan(s: Batch, W: PleWall, pts: [number, number][], out: number, c: number, lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  const p = pts.map(([u, y]) => W.at(u, y, out));
  for (let i = 1; i + 1 < p.length; i++) s.tri(...p[0], ...p[i], ...p[i + 1], c, W.n, lit);
  if (lit) s.aux.set(0, 0, -1);
}
const pleRect = (s: Batch, W: PleWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, lit = false) => pleFan(s, W, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], out, c, lit);
// Rows of checks between two heights, on a white band.
function pleChecks(s: Batch, W: PleWall, u0: number, u1: number, y0: number, q: number, rows: number, c: number, out = 0.04) {
  pleRect(s, W, u0, y0, u1, y0 + q * rows, out, PLE.cream);
  const n = Math.floor((u1 - u0) / q), w = (u1 - u0) / n;
  for (let r = 0; r < rows; r++) for (let i = r % 2; i < n; i += 2) pleRect(s, W, u0 + i * w, y0 + r * q, u0 + (i + 1) * w, y0 + (r + 1) * q, out + 0.025, c);
}
// The age's wall patterns: a starburst of crossed needles, and a boomerang.
function pleBurst(s: Batch, W: PleWall, u: number, y: number, r: number, out: number, c: number, lit = true) {
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + Math.PI / 2, l = r * (i % 2 ? 0.66 : 1), k = r * 0.11, ca = Math.cos(a), sa = Math.sin(a);
    pleFan(s, W, [[u + ca * l, y + sa * l], [u - sa * k, y + ca * k], [u - ca * l, y - sa * l], [u + sa * k, y - ca * k]], out + i * 0.02, c, lit);
  }
}
function pleBoomerang(s: Batch, W: PleWall, u: number, y: number, r: number, a: number, out: number, c: number, lit = false) {
  const P = (t: number, k: number): [number, number] => { const b = a + t * 1.15, w = r * (k ? 1 : 0.52 + 0.44 * t * t); return [u + Math.cos(b) * w, y + Math.sin(b) * w]; };
  for (let i = 0; i < 6; i++) { const t0 = i / 3 - 1, t1 = (i + 1) / 3 - 1; pleFan(s, W, [P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0)], out, c, lit); }
}
const pleDisc = (s: Batch, W: PleWall, u: number, y: number, rx: number, ry: number, out: number, c: number, lit = true, n = 10) => pleFan(s, W, Array.from({ length: n }, (_, i): [number, number] => [u + Math.cos(i / n * Math.PI * 2) * rx, y + Math.sin(i / n * Math.PI * 2) * ry]), out, c, lit);
// The town's pictures, 1 from the middle to the edge, each layer a colour and its corners or a disc (x, y, radius).
type PleLayer = [color: number, ...shape: number[]];
const PLE_ARTS: PleLayer[][] = [
  [[PLE.yel, -0.46, -0.43, -0.11, -0.62, -0.55, -1.01], [PLE.red, 0.14, 0.26, -0.9, -0.36, -0.39, -0.3, -0.04, -0.49, 0.18, -0.96], [PLE.cream, -0.48, -0.42, -0.09, -0.63, 0.28, -0.15, 0.46, 0.38, 0.07, 0.59, -0.28, 0.15], [PLE.red, 0.06, 0.59, 0.47, 0.37, 0.53, 0.97], [PLE.turq, 0.17, 0.11, 0.15]],   // a rocket
  [[PLE.cream, 0, 0, 0.95], [PLE.ink, 0, 0, 0.87], [0x7f8fb0, 0, 0, 0.7, 0.49, 0.47, 0.71], [0x7f8fb0, 0, 0, -0.7, -0.49, -0.47, -0.71], [PLE.red, 0, 0, 0.36], [PLE.cream, 0, 0, 0.09]],   // a record
  [[PLE.brown, 0.3, 0.25, 0.36], [PLE.pink, -0.3, 0.25, 0.36], [PLE.cream, 0, 0.5, 0.36], [PLE.red, 0.02, 0.9, 0.14], [0x7fe0e6, -0.14, -0.65, -0.42, -0.95, 0.42, -0.95, 0.14, -0.65, 0.7, 0.2, -0.7, 0.2]],   // a sundae
  [[PLE.red, 0, 0, 0.26], [PLE.pink, 0.85, 0.53, 0.13], [PLE.pink, -0.85, 0.53, 0.13], [PLE.pink, 0, -0.36, 0.13]],   // an atom, its rounds drawn by pleArt
];
// Picture q, r m in size, lit after dark: 0 and 2 are a starburst and a boomerang in `c`.
function pleArt(s: Batch, W: PleWall, q: number, u: number, y: number, r: number, out: number, c: number) {
  if (q > 2 && pleLean()) q -= 3;   // (the dear ones are the last three)
  if (!q) return pleBurst(s, W, u, y, r, out, c);
  if (q === 2) return pleBoomerang(s, W, u, y - r * 0.5, r * 1.1, 1.27, out, c, true);
  if (q === 5) for (const k of [-1, 1]) for (let i = 0; i < 8; i++) pleFan(s, W, [[i, 1], [i + 1, 1], [i + 1, 0.86], [i, 0.86]].map(([j, m]) => { const a = Math.cos(j * Math.PI / 4) * m * r, b = Math.sin(j * Math.PI / 4) * m * r * 0.38; return [u + a * 0.85 - b * 0.53 * k, y + a * 0.53 * k + b * 0.85]; }), out + 0.02 * k + 0.02, k > 0 ? PLE.cream : PLE.yel, true);
  PLE_ARTS[[0, 0, 0, 1, 2, 3][q]].forEach(([d, ...p], i) => {
    const o = out + 0.02 * i + (q === 5 ? 0.06 : 0);
    if (p.length === 3) pleDisc(s, W, u + p[0] * r, y + p[1] * r, p[2] * r, p[2] * r, o, d, true, p[2] > 0.5 ? 10 : p[2] > 0.2 ? 7 : 5);
    else pleFan(s, W, p.flatMap((x, n): [number, number][] => n % 2 ? [] : [[u + x * r, y + p[n + 1] * r]]), o, d, true);
  });
}
// A long blank wall, from `lo` up to `hi`: ovals in candy colours, each with one of the pictures, the next
// along from its neighbour's, and boomerangs between them.
function pleMural(s: Batch, W: PleWall, lo: number, hi: number, rnd: () => number, from = 0, to = W.L) {
  const h = hi - lo, w = to - from, n = Math.max(1, Math.min(4, Math.round(w / 6))), cols = [PLE.red, PLE.turq, PLE.yel, PLE.pink, PLE.cream, PLE.blue], k0 = Math.floor(rnd() * 6), j = Math.floor(rnd() * 6);
  for (let i = 0; i < n; i++) {
    const u = from + w * (i + 0.5) / n, y = lo + h * (0.42 + 0.1 * rnd()), r = Math.min(h * 0.55, w / n * 0.4), c = cols[(k0 + i) % 6], d = cols[(k0 + i + 2) % 6];
    if ((i + j) % 6 !== 2) { pleDisc(s, W, u, y, r * 1.2, r * 0.85, 0.03, c, false); pleArt(s, W, (i + j) % 6, u, y, r * 0.74, 0.067, c === PLE.cream || c === PLE.yel ? PLE.red : PLE.cream); }
    else { pleBoomerang(s, W, u, y - r * 0.3, r * 1.15, Math.PI / 2 + (rnd() - 0.5), 0.03, c, true); pleBurst(s, W, u, y - r * 0.2, r * 0.42, 0.06, d); }
  }
}

// ---- giant things ----------------------------------------------------------------------------------
// Each stands on the origin about 4 m tall, and is the same from its front and its back, so that it can
// turn or be passed on either side. They shine after dark.
const PLE_RING = [[0.45, 0.5], [0.52, 0.22], [0.72, 0], [0.93, 0.18], [1, 0.5], [0.93, 0.82], [0.72, 1], [0.52, 0.78], [0.45, 0.5]] as const;
const PLE_PIN = [[0.42, 0], [0.72, 0.1], [1, 0.32], [0.82, 0.5], [0.4, 0.68], [0.5, 0.84], [0.36, 0.96], [0, 1]] as const;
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
  (s) => {   // 4: a bowling pin and its ball
    s.lathe("plePin", PLE_PIN, 0, 0, 0, 0.82, 4, PLE.cream, 10); s.cyl(0, 2.62, 0, 0.4, 0.24, PLE.red, 10); s.cyl(0, 2.98, 0, 0.42, 0.2, PLE.red, 10);
    s.ico(1.35, 0.8, 0, 0.8, PLE.turq); s.ico(1.2, 0.95, 0, 0.74, 0x2c8fd0, 1, 0.6);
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
  (s) => {   // 8: a ringed planet
    s.box(0, 0.5, 0, 0.2, 1, 0.2, PLE.chrome); s.lathe("plePlanet", [[0, 0], [0.55, 0.08], [0.9, 0.28], [1, 0.5], [0.9, 0.72], [0.55, 0.92], [0, 1]], 0, 0.9, 0, 1.35, 2.7, PLE.orange, 10);
    s.cyl(0, 2.25, 0, 2.5, 0.12, PLE.yel, 14, 0.42, 0.25); s.ico(1.9, 3.7, 0, 0.34, PLE.turq);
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
    s.aux.set(0, 0, -6); s.box(-2.75, 0.95, k * 0.8, 0.12, 0.24, 0.22, PLE.red); s.aux.set(0, 0, -1);
    s.box(2.6, 0.78, k * 0.68, 0.1, 0.22, 0.3, 0xfff8e0);
    for (const w of [-1.65, 1.6]) s.cyl(w, 0.33, k * 0.84, 0.34, 0.24, PLE.ink, 7, Math.PI / 2);
  }
  s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, y);
}

// ---- trim on the stock buildings --------------------------------------------------------------------
// A striped awning along a wall from u0 to u1, its top at y, `d` deep, with a valance.
function pleAwning(s: Batch, W: PleWall, u0: number, u1: number, y: number, d: number, c: number, pitch = 0.65) {
  const n = Math.max(3, Math.round((u1 - u0) / 0.85)) | 1, w = (u1 - u0) / n, up = [W.n[0] * 0.4, 1, W.n[2] * 0.4] as const, dn = [0, -1, 0] as const;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w, b = a + w, k = i % 2 ? PLE.cream : c, p = W.at(a, y, 0.02), q = W.at(b, y, 0.02), r = W.at(b, y - pitch, d), t = W.at(a, y - pitch, d);
    s.tri(...p, ...q, ...r, k, up); s.tri(...p, ...r, ...t, k, up); pleRect(s, W, a, y - pitch - 0.28, b, y - pitch, d, k);
  }
  const p = W.at(u0, y, 0.02), q = W.at(u1, y, 0.02), r = W.at(u1, y - pitch, d), t = W.at(u0, y - pitch, d);
  s.tri(...p, ...q, ...r, c, dn); s.tri(...p, ...r, ...t, c, dn);
}
// A row of marquee bulbs along a wall.
function pleBulbs(s: Batch, W: PleWall, u0: number, u1: number, y: number, out: number, every = 0.8) {
  const n = Math.floor((u1 - u0) / every);
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; pleFan(s, W, [[u, y - 0.16], [u + 0.16, y], [u, y + 0.16], [u - 0.16, y]], out, 0xffe9b0, true); }
}
function pleHouse(s: Batch, rnd: () => number, t: Trim) {
  const W = pleWall(t, t.front), c = [PLE.red, PLE.turq, 0xe0559a, PLE.blue, 0xf0a020][Math.floor(rnd() * 5)], y = CURB_H + 3.0;
  if (W.L < 4) return;
  pleAwning(s, W, 0.3, W.L - 0.3, y, 1.15, c);
  // After dark it has bulbs along the awning, a lit frame round its door, a lantern either side of the
  // step and a picture in lights beside them, all as low as a truck at the kerb sees.
  const n = Math.max(1, Math.round(W.L / 3.4)), u = W.L * (Math.floor(n / 2) + 0.5) / n, v = u > W.L / 2 ? u - 2.1 : u + 2.1;
  pleBulbs(s, W, 0.4, W.L - 0.4, y - 0.95, 1.19, 0.9);
  for (const k of [-1, 1]) {
    pleRect(s, W, u + k * 0.8 - 0.09, CURB_H + 0.05, u + k * 0.8 + 0.09, CURB_H + 2.35, 0.17, 0xffdc90, true);
    if (pleLean()) continue;
    const [x, , z] = W.at(u + k * 1.25, 0, 1.3); s.box(x, CURB_H + 0.4, z, 0.12, 0.8, 0.12, PLE.cream); pleGlow(s, () => s.box(x, CURB_H + 0.98, z, 0.36, 0.42, 0.36, 0xffe6a0));
  }
  if (v > 0.7 && v < W.L - 0.7) pleArt(s, W, Math.floor(rnd() * 6), v, CURB_H + 1.6, 0.62, 0.145, c);
}
function pleShop(s: Batch, rnd: () => number, t: Trim) {
  const W = pleWall(t, t.front), L = W.L, k = Math.floor(rnd() * 3), c = [PLE.red, PLE.turq, 0xe0559a][Math.floor(rnd() * 3)], d = [PLE.yel, PLE.cream, PLE.yel][k], top = t.top;
  if (L < 4.5) return;
  // A fascia with a chrome lip above the roof's edge, checks along it and a tube of light over it.
  const P = (u: number, y: number, o: number) => W.at(u, y, o), slab = (u0: number, y0: number, u1: number, y1: number, o0: number, o1: number, col: number) => { const a = P(u0, y0, o0), b = P(u1, y1, o1); s.span(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), col); };
  slab(0.04, top - 0.72, L - 0.04, top + 0.72, 0.03, 0.34, c);
  const lean = pleLean();
  if (k !== 1 && !lean) pleChecks(s, W, 0.06, L - 0.06, top - 0.66, 0.46, 2, k ? PLE.ink : c, 0.37);
  pleGlow(s, () => slab(0.04, top + 0.74, L - 0.04, top + 0.9, 0.08, 0.4, k === 2 ? 0x46e0d8 : 0xff5a6a));
  // At one end a fin rises from the pavement's height over the roof, with a star or an arrow's bulbs.
  if (L > 7 && !lean) {
    const left = rnd() < 0.5, u0 = left ? 0.5 : L - 1.5, H = top + 2.3 + rnd() * 0.9;
    slab(u0, CURB_H + 3.6, u0 + 1.0, H, 0.06, 0.62, d === PLE.cream ? PLE.turq : d);
    for (const q of [0.2, 0.5, 0.8]) { const a = P(u0 + q, 0, 0.66); pleGlow(s, () => s.box(a[0], (CURB_H + 3.9 + H) / 2, a[2], 0.12, H - CURB_H - 4.5, 0.12, q === 0.5 ? 0xfff2c8 : 0xff5a6a)); }
    const b = P(u0 + 0.5, 0, 0.34); pleStar(s, b[0], H + 0.75, b[2], t.front % 2 ? Math.PI / 2 : 0);
  }
  if (k === 1 && !lean) pleBulbs(s, W, 0.4, L - 0.4, top, 0.37, 0.7);
  pleChecks(s, W, 0.1, L - 0.1, CURB_H + 0.04, 0.42, 1, k ? PLE.ink : c, 0.155);
  // On the glass of each bay, at the height a truck at the kerb sees, a picture in lights.
  const m = Math.max(1, Math.round(L / 3.4)), j = Math.floor(rnd() * 6);
  for (let i = 0; i < m; i++) pleArt(s, W, (i + j) % 6, L * (i + 0.36) / m, CURB_H + 2.25, 0.8, 0.145, [PLE.red, PLE.turq, PLE.pink, PLE.yel][(i + k) % 4]);
}
// A works: checks along its top and its foot, and the patterns either side of its door, from near the
// ground up, since a truck at the kerb stands under them. `door` is how far along its front the door is.
function pleWorks(s: Batch, rnd: () => number, t: Trim, door: number, lo = CURB_H + 1.0) {
  const W = pleWall(t, t.front), c = [PLE.red, PLE.turq, PLE.ink][Math.floor(rnd() * 3)];
  if (t.top < 5) return;
  pleChecks(s, W, 0.05, W.L - 0.05, t.top - 0.82, 0.8, 1, c);
  for (const [a, b] of door < 0 ? [[0.3, W.L - 0.3]] : [[0.3, door - 1.2], [door + 1.2, W.L - 0.3]]) if (b - a > 1.5) { if (door >= 0) pleChecks(s, W, a, b, CURB_H + 0.05, 0.6, 1, c, 0.155); pleMural(s, W, lo, t.top - 0.9, rnd, a, b); }
  for (const f of [(t.front + 1) % 4, (t.front + 3) % 4]) { const V = pleWall(t, f); if (V.L > 7) pleMural(s, V, CURB_H + 1.2, t.top - 0.5, rnd); }
}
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
function pleLot(r: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  if (r.use === "house") pleHouse(s, rnd, t);
  else if (r.use === "pavilion") plePavilion(s, rnd, t);
  else if (r.use === "works") { const L = t.x1 - t.x0, n = Math.max(1, Math.round(L / 3.4)); pleWorks(s, rnd, t, n > 1 ? L - L * Math.round(n / 2) / n : L / 2); }
  else pleShop(s, rnd, t);
}

// ---- the streetlight --------------------------------------------------------------------------------
// A turquoise mast with a boomerang arm over the road, a saucer for a lamp, a starburst on top, and on
// half of them a banner over the pavement.
function pleLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, yaw = Math.atan2(-(hz - z), hx - x), ux = (hx - x) / L, uz = (hz - z) / L, at = (d: number, y: number) => [x + ux * d, y, z + uz * d] as const, h = pleHash(x, z);
  s.cyl(x, 3.95, z, 0.11, 7.9, PLE.turq, 6);
  const bar = (a0: number, y0: number, a1: number, y1: number, w: number, c: number) => { const [mx, my, mz] = at((a0 + a1) / 2, (y0 + y1) / 2); s.boxR(mx, my, mz, Math.hypot(a1 - a0, y1 - y0) + 0.1, w, 0.16, c, 0, yaw, Math.atan2(y1 - y0, a1 - a0)); };
  bar(-0.7, 6.6, L * 0.45, 8.1, 0.24, PLE.red); bar(L * 0.45, 8.1, L, 7.6, 0.2, PLE.red);
  s.cone(hx, 7.56, hz, 0.62, 0.34, PLE.cream, 8); pleGlow(s, () => s.cyl(hx, 7.33, hz, 0.44, 0.14, 0xfff4d8, 8), -2);
  pleGlow(s, () => { for (let i = 0; i < 3; i++) s.boxR(x, 8.35, z, 1.15, 0.1, 0.1, PLE.yel, 0, yaw, i * Math.PI / 3); });
  if (h < 0.5) { const [bx, by, bz] = at(-0.52, 4.95), c = [PLE.red, PLE.turq, PLE.yel, PLE.pink][Math.floor(h * 8)]; s.box(bx, by, bz, 0.78, 1.7, 0.06, c, yaw); pleGlow(s, () => s.boxR(bx, by + 0.2, bz, 0.4, 0.4, 0.1, PLE.cream, 0, yaw, Math.PI / 4)); }
}

// ---- recipes ---------------------------------------------------------------------------------------
const PLE_WORDS = ["MALTS", "EATS", "SODA", "TOYS", "PIES", "HATS", "SHOES", "DRUGS", "CAFE", "BOWL", "RADIO", "DANCE"];
const PLE_DRAWS: CityDress["draws"] = {
  pleSide(r, _g, s, rnd) { const h = r.w as number / 2, top = r.top as number; pleShop(s, rnd, { x0: -h, x1: h, z0: 0, z1: 1, top, high: top, front: 2 }); },
  pleRoof(r, _g, s) {
    const y = r.y as number, h = r.h as number;
    if (r.turn) { s.cyl(0, y + 0.5, 0, 0.16, 1.0, PLE.chrome, 6); s.cyl(0, y + 0.1, 0, 0.8, 0.2, PLE.red, 8); return; }   // (its head is a mover's)
    for (const [a, b] of PLE_FOUR) s.box(a * 0.62, y + 0.4, b * 0.3, 0.12, 0.8, 0.12, PLE.steel);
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
    s.box(0, y + 0.6, 0, n, 0.1, 0.05, 0xfaf8f0); s.box(0, y + 0.25, 0, n, 0.1, 0.05, 0xfaf8f0);
  },
  pleCarport(r, g, s) {
    const y = CURB_H; g.span(-1.7, y, -3.0, 1.7, y + 0.03, 2.9, 0xc9c2b4); pleCar(s, 0, y + 0.03, 0.1, r.out ? Math.PI / 2 : -Math.PI / 2, r.c as number);
    for (const [a, b] of [[-1, -0.6], [1, -0.6], [-1, 2.7], [1, 2.7]]) s.box(a * 1.6, y + 1.15, b, 0.1, 2.3, 0.1, PLE.cream);
    s.boxR(0, y + 2.42, 1.0, 3.8, 0.14, 4.2, r.wall as number, 0.06, 0, 0); s.box(0, y + 2.3, -1.12, 3.84, 0.26, 0.1, PLE.cream);
  },

  // ---- the landmarks at street level ----
  // The Starlite drive-in, its screen at the origin facing local -z over its yard.
  pleDrive(_r, g, s) {
    const y = CURB_H;
    g.span(-12, y, -24, 12, y + 0.03, -7, 0xc4b79c);
    const w = 9.2, y0 = 5.2, y1 = 16;
    s.span(-w, y0 - 0.3, 0.05, w, y1 + 0.3, 0.7, PLE.turq); for (const q of [y0 - 0.25, y1 + 0.25]) s.span(-w - 0.3, q - 0.25, -0.15, w + 0.3, q + 0.25, 0.9, PLE.red);
    for (const x of [-w - 0.05, w + 0.05]) s.span(x - 0.25, y0, -0.15, x + 0.25, y1, 0.9, PLE.cream);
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
    pleGlow(s, () => { s.cyl(0, E - 0.02, 0, 6.1, 0.1, 0xffe2a8, 16); for (let i = 0; i < 16; i++) { const [x, z] = P(i * Math.PI / 8, 5.9); s.ico(x, E - 0.3, z, 0.24, i % 2 ? 0xffe08a : PLE.red); } });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8, [x, z] = P(a, 5.1), [u, v] = P(a, 9.2), [e, f] = P(a, 6.2);
      s.cyl(x, (y + 1.2 + E) / 2 + 0.1, z, 0.15, E - y - 1.1, PLE.cream, 6); s.box(u, y + 2.9, v, 0.14, 5.8, 0.14, PLE.turq); pleGlow(s, () => s.ico(u, y + 5.95, v, 0.36, [PLE.red, PLE.yel, PLE.turq, PLE.pink][i % 4]));
      cityString(s, e, E + 0.1, f, u, y + 5.8, v, { hang: ["bulb", "pennant"], colors: [0xffe08a, PLE.red, 0xffe08a, PLE.turq], every: 0.7, sag: 0.4 });
    }
    pleGlow(s, () => { s.ico(0, E + 4.8, 0, 0.7, PLE.yel); s.cyl(0, E - 0.1, 0, 1.2, 0.2, 0xfff0c8, 8); });
  },
  // The playground round the rocket (the rocket is a landmark): a slide.
  pleRocket(_r, g, s) {
    const y = CURB_H; g.cyl(0, y + 0.02, 0, 9, 0.06, 0xe6d3a0, 18);
    s.boxR(4.6, y + 2.0, 0, 6.6, 0.16, 1.1, PLE.yel, 0, 0, -0.62); s.box(7.5, y + 0.25, 0, 1.4, 0.16, 1.1, PLE.yel);
  },
  // The Rialto picture house's front, on a shop `w` wide: a canopy of lights over the pavement with
  // tonight's picture on it, and its name up a tall sign. Its front wall is on z = 0.
  pleMarquee(r, _g, s) {
    const w = r.w as number, h = w / 2, L = DC.lamps;
    overhead(-h, -2.5, h, -0.05); s.span(-h, 4.3, -2.4, h, 6.1, -0.06, PLE.red);
    pleGlow(s, () => { s.span(-h + 0.3, 4.6, -2.48, h - 0.3, 5.8, -2.3, 0xfff6dc); s.box(0, 4.27, -1.25, w - 0.8, 0.08, 1.8, 0xffe2a0); });
    for (const [word, x] of [["MOON", -2.0], ["PICNIC", 1.75]] as const) pleWord(s, -x, 4.78, -2.56, -1, 0, word, 0.85, 0.13, 0xb01828);
    for (const y of [4.42, 5.98]) for (let i = 0; i < 15; i++) { L.aux.set(i % 3, NEON_CHASE, 3); L.box(-h + 0.2 + i * (w - 0.4) / 14, y, -2.5, 0.22, 0.22, 0.22, 0xffe2a0); } L.aux.set(0, 0, -1);
    s.span(-0.3, 6.1, -2.1, 0.3, 17.2, -0.1, PLE.turq); for (const z of [-2.15, -0.05]) pleGlow(s, () => s.box(0, 11.6, z, 0.72, 11, 0.12, 0xff5a6a));
    for (const k of [-1, 1]) [..."RIALTO"].forEach((c, i) => pleWord(s, k * 0.36, 15.2 - i * 1.65, -1.1, 0, -k, c, 1.3, 0.2, 0xfff2c8));
    pleGiant(s, 3, 0, 16.6, -1.1, 4, Math.PI / 2);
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
    dock(_r, _g, s, rnd, t) { 
      const W = pleWall(t, t.front), y = t.top; pleChecks(s, W, 0.05, W.L - 0.05, y - 1.0, 0.45, 2, PLE.red, 0.1);
      pleChecks(s, W, 0.05, W.L - 0.05, 0.04, (DOCK_PLATFORM - 0.14) / 2, 2, PLE.red, DOCK_DEPTH + 0.015);   // (the platform's face, where the trucks back up)
      for (const u of [0.4, W.L * 0.68]) pleMural(s, W, y - 3.2, y - 1.1, rnd, u, u + W.L * 0.3);   // (either side of its sign)
       for (const f of [1, 2, 3]) { const V = pleWall(t, (t.front + f) % 4); pleMural(s, V, 2.2, t.top - 1.1, rnd); } },
    warehouse(_r, _g, s, rnd, t) { pleWorks(s, rnd, t, -1, CURB_H + 5.2); },
    shop: (_r, _g, s, rnd, t) => pleShop(s, rnd, t),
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
    const hops = [pleHops(-84, 151, -0.054, 5.5, 4.5, 12.3), pleHops(346, 154, Math.PI / 2 - 0.0873, 7.1, -15.45, -6.6)];
    return [
      ...kinds.map((k) => { const at = spins.filter((r) => r.what === k); return { n: at.length, reach: 170, draw: (b: Batch) => pleGiant(b, k, 0, 0, 0, at[0].h as number), pose(t: number, i: number, p: MoverPose) { const r = at[i], h = r.at!; p.x = h[0]; p.z = h[1]; p.y = (r.y as number) + 1; p.yaw = t * 0.63 + i; } }; }),
      { n: 3, reach: 320, draw: pleSaucer, pose(t, i, p) { pleRound.at(t * 9 + i * pleRound.length / 3, p); p.y = 33 + Math.sin(t * 0.7 + i * 2) * 1.8; p.yaw = t * 0.5; p.roll = Math.sin(t * 0.9 + i) * 0.12; p.pitch = Math.cos(t * 0.8 + i) * 0.1; } },
      { n: 4, reach: 130, draw: pleCarhop, pose(t, i, p) { const h = hops[i >> 1]; h.at(t * 1.7 + (i % 2) * h.length / 2, p); p.roll = Math.sin(t * 3) * 0.08; p.y = CURB_H; } },
      { n: 1, reach: 170, draw: (b) => pleGiant(b, 3, 0, 0, 0, 4.6), pose(t, _i, p) { p.x = -84; p.z = 151; p.y = 12; p.yaw = t * 0.78; } },
      // The saucers' beams, and the searchlights of the drive-in and the Rialto.
      { n: 3, beam: true, reach: 320, draw: (b) => moverBeam(b, 33, 1.4, 8, 0x8affb0), pose(t, i, p) { pleRound.at(t * 9 + i * pleRound.length / 3, p); p.y = 32 + Math.sin(t * 0.7 + i * 2) * 1.8; p.yaw = 0; p.roll = Math.PI; } },
      { n: 4, beam: true, draw: (b) => moverBeam(b, 190, 0.35, 6, 0x6e6350), pose(t, i, p) { p.x = [356, 350, 462, 470][i]; p.z = [146, 168, -206, -206][i]; p.y = 3; p.yaw = t * (i % 2 ? 0.21 : -0.17) + i * 1.7; p.pitch = 0.5 + 0.16 * Math.sin(t * 0.3 + i); } },
    ];
  },
};
