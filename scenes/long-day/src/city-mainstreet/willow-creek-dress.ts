// Willow Creek's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// willow-creek-look.ts, its trim, its streetlight, its backdrop, its landmarks and its movers.
// Every top-level name starts with "wil", "WIL" or "Wil", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import { cityString, stringAcross } from "../citystrings.ts";
import type { CityString } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { BARE, SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import { CITY_TRIM, type Recipe, type Trim, type TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { C, CS } from "../palette.ts";
import { frameApply } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { wllHouse } from "../streetwillowhill.ts";
import { WIL_BOARDS, WIL_SIGNS } from "./willow-creek-look.ts";

const WIL_WHITE = 0xf6f2e4, WIL_WOOD = 0x7a5232, WIL_DARK = 0x4a3422, WIL_STONE = 0xa39c8e, WIL_RED = 0xb03a2a, WIL_TEAL = 0x3a9a96, WIL_GOLD = 0xffcf3a, WIL_LIGHT = 0xffc860;
const WIL_PAINT = [WIL_RED, WIL_TEAL, WIL_GOLD, 0x3f6fb0, WIL_WHITE, 0xe8743a], WIL_BLOOM = [0xff6f9c, WIL_GOLD, 0xf8f4ff, 0x9a62d8, 0xff8a3c];
const WIL_LAMPS = [0xffb84a, 0xff7a4a, 0xffe08a, 0x7ae0c8];
const WIL_HANG: CityString = { hang: ["lantern", "pennant", "bulb"], colors: [0xffb84a, WIL_GOLD, 0xffe08a, 0xff7a4a, WIL_TEAL, 0xffe08a], every: 1, sag: 0.45, size: 0.8 };   // (what hangs on a string)
type WilP = [number, number, number];
const wilNum = (r: Recipe) => r as unknown as Record<string, number>;   // (a recipe whose fields are all numbers)

// ---- the creek ------------------------------------------------------------------------------------
// The ten reaches as tools/willowdraft.ts WC_REACHES has them: their two ends, and their water as [m
// from the first end, its height, its width]. The script and the movers find their places by it.
export interface WilReach { a: [number, number]; b: [number, number]; water: WilP[] }
const WIL_ENDS: [number, number][] = [[-50, -600], [-80, -500], [-105, -400], [-85, -300], [-35, -200], [20, -100], [50, 0], [25, 100], [-25, 200], [-70, 290], [-65, 380]];
const WIL_WATER: WilP[][] = [
  [[14, 4.6, 8], [38, 4.6, 34], [54, 4.6, 44], [70, 4.6, 40], [90, 4.55, 20], [104.4, 4.5, 12]],
  [[0, 4.48, 12], [52, 4.45, 16], [103.1, 4.4, 12]], [[0, 4.38, 12], [102, 4.3, 12]],
  [[0, 4.28, 12], [35, 4.26, 14], [36.2, 3.36, 14], [55, 3.34, 14], [56.2, 2.44, 14], [75, 2.42, 14], [76.2, 1.52, 14], [111.8, 1.5, 12]],
  [[0, 1.48, 11], [114.1, 1.4, 11]], [[0, 1.38, 12], [104.4, 1.3, 12]], [[0, 1.28, 12], [52, 1.25, 18], [103.1, 1.2, 12]],
  [[0, 1.18, 12], [35, 1.17, 20], [50, 1.15, 20], [52, -1.35, 20], [58, -1.36, 22], [75, -1.37, 22], [90, -1.38, 12], [111.8, -1.4, 12]],
  [[0, -1.42, 12], [50, -1.44, 13], [100.6, -1.45, 13]], [[0, -1.47, 13], [90.1, -1.5, 24]],
];
export const WIL_REACHES: WilReach[] = WIL_WATER.map((water, i) => ({ a: WIL_ENDS[i], b: WIL_ENDS[i + 1], water }));
export const wilLen = (R: WilReach) => Math.hypot(R.b[0] - R.a[0], R.b[1] - R.a[1]);
// The heading of the frame whose +z runs downstream and +x to the left of someone looking downstream.
export const wilYaw = (R: WilReach) => Math.atan2(R.b[0] - R.a[0], R.b[1] - R.a[1]);
// The place d m down a reach and u m to its left, and its water there: its height and half its width.
export function wilAt(R: WilReach, d: number, u: number): [number, number] { const w = wilYaw(R), c = Math.cos(w), s = Math.sin(w); return [R.a[0] + s * d + c * u, R.a[1] + c * d - s * u]; }
export function wilWater(R: WilReach, d: number): [y: number, half: number] {
  const W = R.water;
  let i = 1; while (i < W.length - 1 && W[i][0] < d) i++;
  const p = W[i - 1], q = W[i], t = Math.max(0, Math.min(1, (d - p[0]) / (q[0] - p[0])));
  return [p[1] + (q[1] - p[1]) * t, (p[2] + (q[2] - p[2]) * t) / 2];
}

// ---- shapes ---------------------------------------------------------------------------------------
// What follows glows in its own colour after dark.
function wilGlow(s: Batch, fn: () => void) { s.aux.set(0, 0, -6); fn(); s.aux.set(0, 0, -1); }
// A three-sided bar from p to q, `w` across.
function wilBar(s: Batch, p: WilP, q: WilP, w: number, c: number) {
  const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], L = Math.hypot(x, y, z);
  s.tubeSeg((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, w * 0.6, L, c, 3, Math.atan2(z, y), -Math.asin(x / L));
}
// A light, an eight-sided bead.
function wilBead(s: Batch, x: number, y: number, z: number, r: number, c: number) {
  wilGlow(s, () => { for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + e * r * 1.2, z, c, [Math.cos(a + 0.785), e * 0.6, Math.sin(a + 0.785)], true); } });
}
// A three-sided spike: a blade of reed, a flower or a tuft of grass.
function wilTuft(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, a = 0, lean = 0) {
  const P = (k: number): WilP => [x + Math.cos(a + k * 2.0944) * r, y, z + Math.sin(a + k * 2.0944) * r], tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean;
  for (let k = 0; k < 3; k++) { const m = a + (k + 0.5) * 2.0944; s.tri(...P(k), ...P(k + 1), tx, y + h, tz, c, [Math.cos(m), 0.3, Math.sin(m)], true); }
}
// A flat five-sided leaf on the water.
function wilPad(s: Batch, x: number, y: number, z: number, r: number, c: number, a: number) {
  const P = (k: number): WilP => [x + Math.cos(a + k * 1.2566) * r, y, z + Math.sin(a + k * 1.2566) * r];
  for (let k = 1; k < 4; k++) s.tri(...P(0), ...P(k), ...P(k + 1), c, [0, 1, 0], true);
}
// A pointed hull along x, its gunwale at y, `l` long and `w` wide, with a rim and boards inside.
function wilHull(s: Batch, x: number, y: number, z: number, l: number, w: number, d: number, c: number) {
  const T: WilP[] = [[0.5, 0.12 * d, 0], [0.15, 0, 0.5], [-0.36, 0, 0.42], [-0.5, 0.05 * d, 0], [-0.36, 0, -0.42], [0.15, 0, -0.5]], at = (p: WilP, k: number, dy: number): WilP => [x + p[0] * l * k, y + p[1] + dy, z + p[2] * w * k];
  T.forEach((p, i) => {
    const q = T[(i + 1) % 6];
    s.quad(at(q, 1, 0), at(q, 0.7, -d), at(p, 0.7, -d), at(p, 1, 0), c, -1);
    s.quad(at(p, 1.06, 0.02), at(q, 1.06, 0.02), at(q, 0.84, 0.02), at(p, 0.84, 0.02), WIL_WHITE, -1);
    if (i % 5) s.tri(...at(T[0], 0.84, -0.25 * d), ...at(p, 0.84, -0.25 * d), ...at(q, 0.84, -0.25 * d), 0x92623c);
  });
}
// A piece of the painted sheet (panel-mainstreet-willow-creek.ts), `i` from 0 to 17 for its signs, w by
// h m, its middle at (x, y, z), facing (nx, nz).
const WIL_MILL_PIC = [0, 100, 148, 52], WIL_DERBY_PIC = [148, 100, 108, 52];
function wilPic(s: Batch, x: number, y: number, z: number, nx: number, nz: number, w: number, h: number, i: number | number[]) {
  const [u, v, a, b] = Array.isArray(i) ? i : [(i % 6 | 0) * 128 / 3, (i % 18 / 6 | 0) * 100 / 3, 128 / 3, 100 / 3];
  s.wall(x - nz * w / 2, z + nx * w / 2, x + nz * w / 2, z - nx * w / 2, y - h / 2, y + h / 2, 0xffffff, panelTile("mainstreet-willow-creek", "lit"), u / 256, a / 256, 1 - (v + b) / 152, b / 152);
}
// A lantern, a lit box under a small pitched cap, hung from (x, y, z). `i` picks its colour.
function wilLantern(s: Batch, x: number, y: number, z: number, k: number, i: number) {
  const c = WIL_LAMPS[i % 4 | 0], K: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = (i: number, r: number, dy: number): WilP => [x + K[i % 4][0] * r * k, y + dy * k, z + K[i % 4][1] * r * k];
  for (let i = 0; i < 4; i++) { s.quad(P(i, 0.25, -0.9), P(i + 1, 0.25, -0.9), P(i + 1, 0.25, -0.2), P(i, 0.25, -0.2), c, -6); s.tri(...P(i, 0.38, -0.22), ...P(i + 1, 0.38, -0.22), x, y + 0.1 * k, z, WIL_DARK); }
  s.quad(P(3, 0.25, -0.9), P(2, 0.25, -0.9), P(1, 0.25, -0.9), P(0, 0.25, -0.9), c, -6);
}
// A willow's leaves this season, in its i-th green (a snowy winter has fewer), and whether they are down.
const wilGreen = (i: number) => CS.trees.greens[i % CS.trees.greens.length], wilSnowy = () => BARE.includes(CS.trees.greens[0]);
// A willow's crown about (x, z): two heads of leaves at `top`, rx by rz, and curtains that hang from
// their rim to `low(angle)`. One curtain in three is darker and glows after dark, as if lit from within.
function wilWeep(s: Batch, x: number, top: number, z: number, rx: number, rz: number, c: number, n: number, low: (a: number) => number, turn: number, drops: number) {
  const bare = BARE.includes(c), R = Math.min(rx, rz), y = top - R * 0.52;
  // (Under snow the heads are two caps of it, on bare boughs.)
  const o = Math.max(0, rx - rz) * 0.55, e = Math.max(0, rz - rx) * 0.55, top2 = bare ? SNOW : c, flat = bare ? 0.36 : 0.56;
  s.ico(x - o - 0.14 * R, y, z - e, R * 0.94, top2, flat, turn); s.ico(x + o + 0.14 * R, y + 0.12 * R, z + e, R * 0.86, shade(top2, 1.14), flat, turn + 1.12);
  if (bare) { n *= 2; for (let k = 0; k < 4; k++) { const a = turn + k * Math.PI / 2; wilBar(s, [x, y - 0.3 * R, z], [x + Math.cos(a) * rx * 0.85, y + 0.1, z + Math.sin(a) * rz * 0.85], 0.16, C.trunk); } }
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2, h = Math.sin(i * 7.3 + turn * 5), k = 0.93 + 0.07 * h, w = (bare ? 0.28 : 1.02) * Math.PI * (rx + rz) / n, cs = Math.cos(a), sn = Math.sin(a);
    const l = low(a), y1 = Math.max(l, l + (h + 1) * 0.17 * (y - l)), P = (u: number, q: number, v: number): WilP => [x + cs * rx * q - sn * u, v, z + sn * rz * q + cs * u], N: WilP = [cs, 0.45, sn];
    const glow = i % 3 === 1 && !bare, col = bare ? i % 3 ? 0x9a8462 : SNOW : glow ? shade(c, 0.62) : i % 2 ? shade(c, 0.9) : shade(c, 1.1), m = y1 + (y - y1) * 0.35;
    if (glow) s.aux.set(0, 0, -6);
    const p0 = P(-w / 2, k * 0.86, y + 0.1 * R), p1 = P(w / 2, k * 0.86, y + 0.1 * R), p2 = P(w * 0.46, k * 1.04, m), p3 = P(-w * 0.46, k * 1.04, m);
    s.tri(...p0, ...p1, ...p2, col, N, true); s.tri(...p0, ...p2, ...p3, col, N, true); s.tri(...p3, ...p2, ...P(h * w * 0.3, k * 0.98, y1), col, N, true);
    if (glow) s.aux.set(0, 0, -1);
    if (drops && i % Math.ceil(n / drops) === 0) wilBead(s, ...P(0, 1.1, m), Math.min(0.5, 0.13 * R), WIL_LAMPS[i % 4]);
  }
}
// Someone sitting, in a straw hat, in the c-th paint.
function wilSitter(s: Batch, x: number, y: number, z: number, c: number) { s.box(x, y, z, 0.5, 0.8, 0.5, WIL_PAINT[c % 6]); s.ico(x, y + 0.6, z, 0.23, c % 2 ? 0x8a5a3c : 0xe0b088); s.cone(x, y + 0.84, z, 0.36, 0.24, 0xe8d08a, 6); }
// A drift of flowers, or of holly in a snowy winter, inside rx by rz.
function wilFlowers(s: Batch, x: number, y: number, z: number, rx: number, rz: number, n: number, h: number, rnd: () => number, c0: number) {
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n); wilTuft(s, x + Math.cos(a) * q * rx, y, z + Math.sin(a) * q * rz, 0.2 + rnd() * 0.12, h * (0.7 + rnd() * 0.5), wilSnowy() ? i % 3 ? 0x2f6a3a : 0xd03a30 : i % 4 === 3 ? 0x4f9a38 : WIL_BLOOM[(c0 + i % 2) % 5], rnd() * 3); }
}

// ---- flat paintings: the signs' emblems and the murals ----------------------------------------------
type WilWall = (u: number, y: number, d: number) => WilP;   // (a wall's point: u along it, y up and d m out from it)
// A flat face of a convex outline on a wall, d m out, that keeps its colour after dark with the tag -6.
function wilFace(s: Batch, P: WilWall, q: readonly (readonly [number, number])[], d: number, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  s.aux.set(0, 0, tag); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, true); s.aux.set(0, 0, -1);
}
// A strip flat on a wall from one point to another, `t` m wide.
function wilStrip(s: Batch, P: WilWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  wilFace(s, P, [[u0 + b, y0 - a], [u1 + b, y1 - a], [u1 - b, y1 + a], [u0 - b, y0 + a]], d, c, tag);
}
const wilRect = (s: Batch, P: WilWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => wilFace(s, P, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], d, c, tag);
// A painting is a list of flat pieces, each over the one before, that begin with a paint's number. A piece of six numbers is a
// strip from one point to another with its width, and any other a convex outline's corners. (u, y) is its middle's foot, h its size.
type WilArt = readonly (readonly number[])[];
function wilPaint(s: Batch, P: WilWall, art: WilArt, u: number, y: number, h: number, d: number, step: number, paints: readonly number[], tag = -6) {
  art.forEach((e, n) => {
    const c = paints[e[0]], o = d + step * n; if (e.length === 6) { wilStrip(s, P, u + e[1] * h, y + e[2] * h, u + e[3] * h, y + e[4] * h, e[5] * h, o, c, tag); return; }
    const q: [number, number][] = []; for (let i = 1; i < e.length; i += 2) q.push([u + e[i] * h, y + e[i + 1] * h]); wilFace(s, P, q, o, c, tag);
  });
}
// The corners of a round thing for a painting, n of them.
const wilRound = (c: number, x: number, y: number, r: number, n: number, k = 1) => [c, ...Array.from({ length: n }, (_, i) => [x + Math.cos((i + 0.5) / n * Math.PI * 2) * r, y + Math.sin((i + 0.5) / n * Math.PI * 2) * r * k]).flat()];
// The emblems, from -0.5 to 0.5 across and from 0 to 1 up. Paint 0 is the main one, 1 the second and 2 the board's own.
const WIL_EMBLEMS: readonly WilArt[] = [
  // a duck
  [[0, -0.36, 0.16, 0.2, 0.16, 0.42, 0.4, 0.1, 0.5, -0.48, 0.54], [0, 0.06, 0.42, 0.34, 0.42, 0.38, 0.8, 0.22, 0.92, 0.04, 0.8], [1, 0.35, 0.58, 0.54, 0.66, 0.36, 0.76], [1, -0.3, 0.42, -0.02, 0.22, 0.14, 0.4], [2, 0.2, 0.7, 0.28, 0.7, 0.28, 0.79, 0.2, 0.79]],
  // a willow's leaf
  [[0, -0.42, 0.04, 0.02, 0.1, 0.32, 0.44, 0.44, 0.98, -0.06, 0.78, -0.36, 0.44], [2, -0.4, 0.06, 0.3, 0.82, 0.05], [2, -0.12, 0.38, 0.16, 0.38, 0.04], [2, -0.12, 0.38, -0.12, 0.66, 0.04], [1, -0.5, -0.02, -0.38, 0.09, 0.07]],
  // a teapot
  [[0, -0.22, 0.12, 0.2, 0.12, 0.32, 0.4, 0.18, 0.66, -0.2, 0.66, -0.34, 0.4], [1, -0.16, 0.7, 0.14, 0.7, 0.04, 0.88, -0.06, 0.88], [0, 0.26, 0.34, 0.5, 0.68, 0.1], [0, -0.3, 0.58, -0.48, 0.46, 0.08], [0, -0.47, 0.48, -0.24, 0.22, 0.08]],
  // a loaf
  [[0, -0.44, 0.2, 0.44, 0.2, 0.49, 0.5, 0.3, 0.74, -0.3, 0.74, -0.49, 0.5], [1, -0.28, 0.4, -0.18, 0.68, 0.07], [1, -0.05, 0.4, 0.05, 0.68, 0.07], [1, 0.18, 0.4, 0.28, 0.68, 0.07]],
  // a fish
  [[0, -0.24, 0.5, 0.02, 0.24, 0.3, 0.3, 0.5, 0.5, 0.3, 0.7, 0.02, 0.76], [1, -0.18, 0.5, -0.5, 0.78, -0.42, 0.5, -0.5, 0.22], [1, 0.04, 0.44, -0.08, 0.62, 0.16, 0.56], [2, 0.29, 0.52, 0.36, 0.52, 0.36, 0.59, 0.29, 0.59]],
  // a mill's wheel
  [wilRound(0, 0, 0.5, 0.49, 6), wilRound(2, 0, 0.5, 0.36, 6), [1, -0.42, 0.5, 0.42, 0.5, 0.08], [1, -0.21, 0.14, 0.21, 0.86, 0.08], [1, -0.21, 0.86, 0.21, 0.14, 0.08]],
  // a basket
  [[0, -0.32, 0.06, 0.32, 0.06, 0.44, 0.48, -0.44, 0.48], [1, -0.38, 0.27, 0.38, 0.27, 0.08], [0, -0.38, 0.46, -0.2, 0.86, 0.07], [0, -0.22, 0.86, 0.22, 0.86, 0.07], [0, 0.2, 0.86, 0.38, 0.46, 0.07]],
  // a pear
  [[0, -0.18, 0.04, 0.18, 0.04, 0.36, 0.26, 0.18, 0.5, -0.18, 0.5, -0.36, 0.26], [0, -0.2, 0.44, 0.2, 0.44, 0.1, 0.76, -0.1, 0.76], [1, 0, 0.74, 0.05, 0.97, 0.06], [1, 0.05, 0.84, 0.26, 0.8, 0.36, 0.95]],
  // a key
  [wilRound(0, -0.26, 0.5, 0.23, 6), wilRound(2, -0.26, 0.5, 0.11, 4), [0, -0.05, 0.5, 0.49, 0.5, 0.1], [0, 0.42, 0.5, 0.42, 0.24, 0.1], [0, 0.24, 0.5, 0.24, 0.3, 0.09]],
  // a button
  [wilRound(0, 0, 0.5, 0.48, 8), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x + y ? 2 : 1, x * 0.14 - 0.06, 0.5 + y * 0.14 - 0.06, x * 0.14 + 0.06, 0.5 + y * 0.14 - 0.06, x * 0.14 + 0.06, 0.5 + y * 0.14 + 0.06, x * 0.14 - 0.06, 0.5 + y * 0.14 + 0.06])],
  // a heron
  [[0, -0.46, 0.34, 0.06, 0.4, 0.14, 0.58, -0.1, 0.6], [0, 0.08, 0.52, -0.02, 0.76, 0.08], [0, -0.02, 0.74, 0.14, 0.94, 0.09], [1, 0.1, 0.86, 0.5, 0.84, 0.12, 0.98], [1, -0.06, 0.42, -0.02, 0, 0.05], [1, 0.02, 0.42, 0.12, 0, 0.05]],
  // a candle in its dish
  [[0, -0.4, 0.06, 0.24, 0.06, 0.38, 0.22, -0.46, 0.22], [0, -0.14, 0.2, 0.1, 0.2, 0.1, 0.62, -0.14, 0.62], [1, -0.02, 0.64, 0.1, 0.78, -0.02, 1, -0.14, 0.78], [1, 0.32, 0.2, 0.46, 0.36, 0.07]],
];
const wilBoardOf = (v: number) => WIL_BOARDS[Math.floor(v / WIL_SIGNS) % WIL_BOARDS.length], wilPaints = (c: number) => (c === WIL_BOARDS[1] || c === WIL_BOARDS[4] ? [0x2f4a5a, 0x9c3a30, c] : [WIL_WHITE, WIL_GOLD, c]);

// ---- what hangs on the fronts (tools/streetledges.ts) -------------------------------------------------
// The pieces of a wilFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type WilHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A board on the wall. One has a scalloped foot and a hump over its emblem, and the other is an oar with the emblem on its blade.
const wilBoard: WilHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: WilWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, L = e - a, c = wilBoardOf(v), paints = wilPaints(c), m = (a + e) / 2, ym = (y0 + y1) / 2, side = v % 2 ? 1 : -1;
  if (Math.floor(v / 5) % 2) {
    const X = (q: number) => m + side * q * L, B: [number, number][] = [[0.1, 0.1], [0.17, 0.4], [0.3, 0.5], [0.44, 0.47], [0.5, 0.3]], blade = (k: number) => [...B.map(([q, r]) => [X(0.3 + (q - 0.3) * k), ym - r * h * k] as const), ...B.map(([q, r]) => [X(0.3 + (q - 0.3) * k), ym + r * h * k] as const).reverse()];
    wilFace(s, P, blade(1), 0.0767, WIL_WHITE); wilFace(s, P, blade(0.88), 0.0923, c, -6); wilRect(s, P, Math.min(X(-0.46), X(0.13)), Math.max(X(-0.46), X(0.13)), ym - h * 0.085, ym + h * 0.085, 0.0841, 0xc89a62);
    const fine = s.mark(); wilRect(s, P, Math.min(X(-0.5), X(-0.4)), Math.max(X(-0.5), X(-0.4)), ym - h * 0.14, ym + h * 0.14, 0.0923, c); for (const q of [-0.02, 0.05]) wilRect(s, P, X(q) - L * 0.018, X(q) + L * 0.018, ym - h * 0.1, ym + h * 0.1, 0.0963, q > 0 ? c : WIL_WHITE);
    for (const q of [-0.3, 0.08]) wilRect(s, P, X(q) - 0.05, X(q) + 0.05, ym - h * 0.2, ym + h * 0.16, 0.1093, WIL_DARK); const [p, q, r] = [X(-0.42), X(0.12), ym + h * 0.085]; s.quad(P(p, r, 0.0841), P(q, r, 0.0841), P(q, r, 0), P(p, r, 0), 0xa87a48, -1);
    wilPaint(s, P, WIL_EMBLEMS[v % WIL_SIGNS], X(0.3), ym - h * 0.33, h * 0.66, 0.1093, 0.004, paints); s.fineFrom(fine); return;
  }
  const f = y0 + h * 0.2, t = y1 - h * 0.14, n = 7, q = L / n;
  wilRect(s, P, a, e, f, t, 0.0767, WIL_WHITE); wilFace(s, P, [[m - h * 0.55, t], [m + h * 0.55, t], [m + h * 0.3, y1], [m - h * 0.3, y1]], 0.0767, WIL_WHITE); wilRect(s, P, a + 0.06, e - 0.06, f + 0.06, t - 0.06, 0.0923, c, -6);
  const fine = s.mark(); wilFace(s, P, [[m - h * 0.5, t - 0.061], [m + h * 0.5, t - 0.061], [m + h * 0.26, y1 - 0.06], [m - h * 0.26, y1 - 0.06]], 0.0923, c, -6);
  for (let i = 0; i < n; i++) wilFace(s, P, [[a + q * (i + 0.03), f - 0.001], [a + q * (i + 0.25), y0], [a + q * (i + 0.75), y0], [a + q * (i + 0.97), f - 0.001]], 0.0767, i % 2 ? c : WIL_WHITE);
  s.quad(P(a, t, 0.0767), P(e, t, 0.0767), P(e, t, 0), P(a, t, 0), WIL_WHITE, -1); for (const k of [-1, 1]) { const x = m + k * (L * 0.25 + h * 0.18), l = L * 0.2 - h * 0.08; wilRect(s, P, x - l / 2, x + l / 2, ym + h * 0.03, ym + h * 0.13, 0.1013, paints[0], -6); wilRect(s, P, x - l * 0.3, x + l * 0.3, ym - h * 0.13, ym - h * 0.06, 0.1013, paints[1], -6); }
  wilPaint(s, P, WIL_EMBLEMS[v % WIL_SIGNS], m, f + h * 0.05, h * 0.68, 0.1093, 0.004, paints); s.fineFrom(fine);
};
// A leaf, a duck or a drop that hangs from a curled arm over the pavement, its emblem on both sides. Each outline runs round
// from its foot, by the board's height, and goes with the emblem's foot and size.
const WIL_HANGERS: readonly { at: readonly (readonly [number, number])[]; head?: readonly (readonly [number, number])[]; y: number; k: number; x: number }[] = [
  { at: [[0, 0], [0.34, 0.24], [0.42, 0.54], [0.24, 0.84], [0, 1], [-0.24, 0.84], [-0.42, 0.54], [-0.34, 0.24]], y: 0.24, k: 0.5, x: 0 },
  { at: [[-0.3, 0.04], [0.26, 0.04], [0.46, 0.34], [0.3, 0.6], [-0.34, 0.62], [-0.56, 0.5]], head: [[0.08, 0.6], [0.36, 0.58], [0.44, 0.84], [0.28, 1], [0.08, 0.94]], y: 0.08, k: 0.48, x: -0.03 },
  { at: [[-0.2, 0], [0.2, 0], [0.42, 0.24], [0.36, 0.54], [0, 1], [-0.36, 0.54], [-0.42, 0.24]], y: 0.1, k: 0.5, x: 0 },
];
const wilHanger: WilHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = wilBoardOf(v), paints = wilPaints(c), H = WIL_HANGERS[Math.floor(v / 5) % 3], zm = -o - 0.2 - h * 0.56, y = y1 + 0.1, t = 0.035, side = (k: number): WilWall => (u, q, d) => [x + k * (t + d), q, zm - u];
  for (const k of [-1, 1]) { wilFace(s, side(k), H.at.map(([p, q]) => [p * h, y0 + q * h]), 0, c, -6); if (H.head) { wilFace(s, side(k), H.head.map(([p, q]) => [p * h, y0 + q * h]), 0.006, c, -6); wilFace(s, side(k), [[0.41 * h, y0 + 0.7 * h], [0.62 * h, y0 + 0.74 * h], [0.43 * h, y0 + 0.83 * h]], 0.012, WIL_GOLD === c ? WIL_RED : 0xe8743a, -6); } }
  const fine = s.mark(), n = H.at.length; H.at.forEach(([p, q], i) => { const [g, f] = H.at[(i + 1) % n]; if (p > 0.2 && g > 0.2 || p > 0 && i === 0) s.quad([x + t, y0 + q * h, zm - p * h], [x - t, y0 + q * h, zm - p * h], [x - t, y0 + f * h, zm - g * h], [x + t, y0 + f * h, zm - g * h], WIL_WHITE, -1); });
  for (const k of [-1, 1]) wilPaint(s, (u, q, d) => [x + k * (t + d), q, zm - k * u], WIL_EMBLEMS[v % WIL_SIGNS], k * H.x * h, y0 + H.y * h, h * H.k, 0.018, 0.004, paints);
  // The arm, whose end curls up.
  const z1 = zm - h * 0.42; s.boxFaces(3, x, y, (z1 - o) / 2, 0.05, 0.05, -z1 - o, WIL_DARK); for (const k of [-1, 1]) wilStrip(s, (u, q, d) => [x + k * (0.026 + d), q, -u], -z1 - 0.02, y, -z1 + 0.14, y + 0.17, 0.05, 0, WIL_DARK); wilStrip(s, (u, q, d) => [x - 0.03 - d, q, -u], o + 0.02, y + 0.4, -zm, y, 0.045, 0, WIL_DARK); wilStrip(s, (u, q, d) => [x + 0.03 + d, q, -u], o + 0.02, y + 0.4, -zm, y, 0.045, 0, WIL_DARK);
  s.fineFrom(fine);
};
// A lantern by a door, on a shepherd's crook that rises from its plate and bends over.
const wilCrook: WilHung = (s, w, a, _e, y0, _y1, o, v) => {
  const x = w / 2 - a, z = -o - 0.05, fine = s.mark(), at: WilP[] = [[x, y0 - 0.55, z], [x, y0 + 0.42, z], [x, y0 + 0.62, z - 0.14], [x, y0 + 0.6, z - 0.3], [x, y0 + 0.44, z - 0.36]]; s.boxFaces(39, x, y0 - 0.2, -o - 0.012, 0.14, 0.62, 0.024, WIL_WHITE);
  for (let i = 1; i < 5; i++) wilBar(s, at[i - 1], at[i], 0.05, WIL_DARK); wilLantern(s, x, y0 + 0.4, z - 0.36, 0.62, v); s.fineFrom(fine);
};
const WIL_HUNG: readonly (WilHung | null)[] = [null, wilBoard, wilHanger, wilCrook];


// ---- trim on the plain works ------------------------------------------------------------------------
// With nearly half of its chunk's allowance of trim gone (contents.ts TRIM_MAX), a building has only a lantern
// or two, so that every one has some.
const wilLean = () => CITY_TRIM.used > 1350;
const wilShingle = (rnd: () => number) => CS.gables[rnd() * CS.gables.length | 0];
// A gable on a front, x0 to x1 at z0, its foot at y, with its roof behind it back to z1 and white
// boards along its slopes.
function wilGable(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, h: number, wall: number, roof: number) {
  const cx = (x0 + x1) / 2, w = x1 - x0, L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), z = z0 - 0.03;
  s.prism(cx, y + h / 2, (z0 + z1) / 2, z1 - z0 - 0.1, h, w - 0.1, roof, Math.PI / 2);
  s.tri(x0, y, z, x1, y, z, cx, y + h, z, wall, [0, 0, -1]);
  for (const k of [-1, 1]) s.boxR(cx + k * w / 4, y + h / 2 + 0.1, z0 - 0.1, L + 0.2, 0.26, 0.7, WIL_WHITE, 0, 0, -k * a);
}
// A weathervane, a gold duck on a staff, its foot at y.
function wilVane(s: Batch, x: number, y: number, z: number, a: number) {
  s.box(x, y + 0.5, z, 0.08, 1.8, 0.08, WIL_DARK); s.box(x, y + 1.4, z, 1.2, 0.5, 0.1, WIL_GOLD, -a);
}
// A turret with a lit lantern under a shingled cap.
function wilCupola(s: Batch, x: number, y: number, z: number, k: number, roof: number) {
  s.box(x, y + 0.3 * k, z, 1.5 * k, 0.6 * k, 1.5 * k, WIL_WHITE); wilGlow(s, () => s.box(x, y + 1.1 * k, z, k, k, k, WIL_LIGHT));
  s.cone(x, y + 2.15 * k, z, 1.2 * k, 1.1 * k, roof, 4, 0, Math.PI / 4); wilVane(s, x, y + 2.7 * k, z, x * 7 + z);
}
// A works shed has a shingled gable or a roof with a turret over it.
function wilShed(s: Batch, rnd: () => number, t: Trim, wall: number) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, k = rnd(), roof = wilShingle(rnd), y = top + 0.02;
  if (w < 4.5 || wilLean()) return;
  // (A narrow one is all gable, and a wide one has a roof along the street with a gable in its middle.)
  const d = z1 - z0, big = w > 13, h = big ? Math.min(4.2, d * 0.32) : 0, gw = big ? Math.min(9, w * 0.45) : w - 0.04;
  if (big) s.prism(cx, y + h / 2, z0 + d / 2, w - 0.3, h, d - 0.3, roof, 0);
  if (big || k < 0.7) wilGable(s, cx - gw / 2, cx + gw / 2, z0 - 0.04, z0 + d * (big ? 0.5 : 0.96), y, Math.min(5, gw / 2), k < 0.35 || big ? WIL_WHITE : wall, shade(roof, 0.9));
  if (big) wilCupola(s, cx, y + h - 0.5, z0 + d / 2, 1.7, roof);
}
// One of a dock's doors is painted with a sign, and a string of lanterns runs along the wall over them all. (It
// is a recipe in the dock's own frame: a dock's tile holds too much for trim.)
function wilDock(R: Recipe, s: Batch) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = L.look * 997;
  const at = (a: number, n: number) => frontPt(side, a, n), [p0, p1] = [at(20, 0), at(20, -1)], nx = p1[0] - p0[0], nz = p1[1] - p0[1];
  // (A bay in use has its picture behind the dark doorway that dockfx.ts draws when the door goes up.)
  const i = Math.max(0, L.bays.findIndex((_, k) => !used.includes(k))), [x, z] = at(L.bays[i], L.wall - (used.includes(i) ? 0.12 : 0.16)), h = Math.min(H - 0.3, dw * 1.5);
  wilPic(s, x, P + H / 2, z, nx, nz, h * 1.28, h, v);
  const [ax, az] = at(L.a0 + 0.4, L.wall - 0.4), [bx, bz] = at(L.a1 - 0.4, L.wall - 0.4), y = P + H + 0.6;
  cityString(s, ax, y, az, bx, y, bz, WIL_HANG);
}
const wilHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
// ---- paintings, shingles and lattice on the plain works, docks and warehouses --------------------------
// The murals, from -0.8 to 0.8 across and from 0 to 1 up. Their paints are a sky, water or grass, a dark, the subject, its second
// colour and a light.
const WIL_MURALS: readonly WilArt[] = [
  // A willow bends over the creek with the sun behind it.
  [[1, -0.8, 0, 0.8, 0, 0.8, 0.2, -0.8, 0.27], wilRound(5, 0.5, 0.68, 0.16, 7), [2, -0.24, 0.14, -0.04, 0.14, -0.1, 0.62, -0.2, 0.62], wilRound(3, -0.15, 0.72, 0.42, 7, 0.52), ...[-0.56, -0.42, -0.28, -0.02, 0.12, 0.26].map((x, i) => [i % 2 ? 4 : 3, x - 0.07, 0.68, x + 0.07, 0.68, x + 0.035, 0.24 + (i * 0.37 % 1) * 0.16, x - 0.03, 0.2 + (i * 0.37 % 1) * 0.16]), [5, 0.2, 0.1, 0.6, 0.1, 0.03]],
  // A duck swims among reeds.
  [[1, -0.8, 0, 0.8, 0, 0.8, 0.3, -0.8, 0.3], [3, -0.34, 0.16, 0.24, 0.16, 0.42, 0.36, 0.14, 0.48, -0.32, 0.46, -0.54, 0.54], [3, 0.1, 0.42, 0.34, 0.42, 0.4, 0.74, 0.28, 0.88, 0.1, 0.84, 0.05, 0.64], [5, 0.39, 0.6, 0.6, 0.64, 0.4, 0.74], [4, -0.34, 0.42, -0.06, 0.24, 0.12, 0.4], [2, 0.26, 0.68, 0.32, 0.68, 0.32, 0.75, 0.26, 0.75], ...[-0.72, -0.62, 0.66, 0.74].map((x, i) => [2, x - 0.02, 0.05, x + 0.02, 0.05, x + (i % 2 ? 0.03 : -0.04), 0.62 + 0.09 * i]), [5, -0.5, 0.1, 0.1, 0.1, 0.03]],
  // A heron stands under the moon.
  [[1, -0.8, 0, 0.8, 0, 0.8, 0.22, -0.8, 0.16], wilRound(5, -0.44, 0.7, 0.18, 7), [2, 0, 0.34, 0.03, 0.08, 0.03], [2, 0.1, 0.34, 0.15, 0.08, 0.03], [3, -0.3, 0.26, 0.12, 0.3, 0.24, 0.44, 0.1, 0.52, -0.08, 0.5], [3, 0.16, 0.44, 0.06, 0.68, 0.07], [3, 0.05, 0.65, 0.18, 0.84, 0.08], [4, 0.14, 0.79, 0.52, 0.79, 0.16, 0.89], [4, -0.24, 0.3, 0.06, 0.34, 0.08, 0.44], ...[0.56, 0.68, -0.7].map((x, i) => [2, x - 0.03, 0.02, x + 0.03, 0.02, x - 0.05 + 0.06 * i, 0.58 - 0.08 * i])],
  // Three fish follow one another.
  [[1, -0.8, 0, 0.8, 0, 0.8, 0.12, -0.8, 0.2], ...[[-0.42, 0.7, 3], [0.36, 0.56, 4], [-0.2, 0.32, 5]].flatMap(([x, y, c]) => [[c, x - 0.2, y, x - 0.02, y - 0.13, x + 0.22, y - 0.05, x + 0.3, y, x + 0.22, y + 0.06, x - 0.02, y + 0.14], [c, x - 0.16, y, x - 0.34, y + 0.13, x - 0.29, y, x - 0.34, y - 0.12], [2, x + 0.17, y, x + 0.21, y, x + 0.21, y + 0.05, x + 0.17, y + 0.05]]), [5, 0.1, 0.87, 0.6, 0.87, 0.03]],
];
const WIL_SKIES = [[0xbcdcdc, 0x5f9aa0, 0x4a4a3a, 0x7fae48, 0x5f8f3c, 0xffd860], [0xf2d2c4, 0x6a7fb0, 0x3a3f50, WIL_WHITE, 0xd890a0, 0xf2a040], [0xf0e6c0, 0x7aa060, 0x4a3422, 0x3f8f8a, 0xc8503a, 0xe8b83c], [0x5a7898, 0x3a5468, 0x26303c, 0xf0e6c8, 0x9fc0b0, 0xffe8a8]];
// A mural of kind k on a wall, inside u0..u1 and y0..y1 and d m out, in a white frame.
function wilMural(s: Batch, P: WilWall, u0: number, u1: number, y0: number, y1: number, d: number, k: number, c: number) {
  const h = Math.min(y1 - y0 - 0.24, (u1 - u0 - 0.24) / 1.62), m = (u0 + u1) / 2, y = (y0 + y1 - h) / 2, g = h * 0.81, S = WIL_SKIES[c % 4]; if (h < 0.9) return;
  wilRect(s, P, m - g - 0.12, m + g + 0.12, y - 0.12, y + h + 0.12, d, WIL_WHITE); wilRect(s, P, m - g, m + g, y, y + h, d + 0.016, S[0]); const A = WIL_MURALS[k % 4], C = k % 4 ? S : [S[0], S[1], S[2], 0x8fb84a, 0x6a9a3c, S[5]]; wilPaint(s, P, A.slice(0, 4), m, y, h, d + 0.032, 0.013, C, -1);
  const fine = s.mark(); wilPaint(s, P, A.slice(4), m, y, h, d + 0.084, 0.013, C, -1); s.fineFrom(fine);
}
// Rows of scalloped shingles that hang from a batten at y over u0..u1.
function wilScales(s: Batch, P: WilWall, u0: number, u1: number, y: number, rows: number, d: number, c: number, most = 11, h = 0.62) {
  const n = Math.min(most, Math.max(3, Math.round((u1 - u0) / 1.3))), q = (u1 - u0) / n; wilRect(s, P, u0, u1, y, y + 0.16, d + 0.05, WIL_WHITE); if (rows > 1) wilRect(s, P, u0, u1, y - (rows - 1) * h * 0.8 - 0.2, y + 0.02, d - 0.02, shade(c, 0.62));
  for (let r = 0; r < rows; r++) { const e = r % 2 ? 0.5 : 0, t = y - r * h * 0.8 + 0.02; for (let i = 0; i < n - (e ? 1 : 0); i++) { const a = u0 + q * (i + e), z = a + q; wilFace(s, P, rows > 1 ? [[a + q * 0.02, t], [a + q * 0.26, t - h], [z - q * 0.26, t - h], [z - q * 0.02, t]] : [[a + q * 0.03, t], [a + q * 0.2, t - h], [z - q * 0.2, t - h], [z - q * 0.03, t]], d + 0.02 * (rows - r) - 0.012, shade(c, (i + r) % 2 ? 0.92 : 1.08)); } }
}
// A trellis of crossed laths in a frame with a climber on it.
function wilTrellis(s: Batch, P: WilWall, u0: number, u1: number, y0: number, y1: number, d: number, i: number) {
  const n = Math.max(1, Math.round((u1 - u0) / 1.5)), m = Math.max(1, Math.round((y1 - y0) / 1.8)), q = (u1 - u0) / n, h = (y1 - y0) / m, fine = s.mark();
  for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) for (const k of [0, 1]) wilStrip(s, P, u0 + q * (a + k), y0 + h * b, u0 + q * (a + 1 - k), y0 + h * (b + 1), 0.09, d + 0.015 * k, WIL_WHITE);
  s.fineFrom(fine); for (const u of [u0, u1]) wilRect(s, P, u - 0.08, u + 0.08, y0 - 0.2, y1 + 0.14, d + 0.035, WIL_WHITE); wilRect(s, P, u0 - 0.2, u1 + 0.2, y1 - 0.04, y1 + 0.12, d + 0.05, WIL_WHITE);
  const L = 4; for (let j = 0; j < L; j++) { const r = 0.34 + 0.2 * hash2(i, j, 0x71, 5), u = u0 + (u1 - u0) * (0.5 + 0.42 * Math.sin(j * 2.1 + i)), y = y0 + (y1 - y0) * (j + 0.3) / L, a = i + j; wilFace(s, P, [0, 1, 2, 3, 4].map((e) => [u + Math.cos(a + e * 1.2566) * r, y + Math.sin(a + e * 1.2566) * r * 0.9] as const), d + 0.065 + 0.014 * (j % 3), j % 2 ? 0x5f8f4a : 0x78a85a); if (j % 2) wilRect(s, P, u - 0.11, u + 0.11, y - 0.02, y + 0.2, d + 0.11, WIL_BLOOM[(i + j) % 5]); }
}
// A wall of a building's box: the side k by facade.ts facadeBox's order, and half its length. u runs to the right as seen from outside.
function wilSide(t: Trim, k: number): [WilWall, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k === 0 ? [(u, y, d) => [x + u, y, t.z1 + d], a] : k === 1 ? [(u, y, d) => [t.x1 + d, y, z - u], b] : k === 2 ? [(u, y, d) => [x - u, y, t.z0 - d], a] : [(u, y, d) => [t.x0 - d, y, z + u], b];
}
// A works' front below its high windows, by its seed: a mural beside a trellis or shingles, a row of murals, two trellises, or
// shingles across it all. `door` is where its door stands (city.ts DRAW.lotBuilding), which keeps 1.7 m clear on both sides.
function wilWorks(s: Batch, t: Trim, seed: number, door: boolean) {
  const [P, hw] = wilSide(t, 2), h = (i: number) => hash2(seed, i, 0x5e, 0x3b1), y0 = CURB_H + 0.5, y1 = CURB_H + (t.top - CURB_H) * 0.655, flip = h(1) < 0.5 ? -1 : 1, Q: WilWall = (u, y, d) => P(u * flip, y, d), k = Math.floor(h(2) * 4), c = Math.floor(h(3) * 4), paint = [0x3f8f8a, 0xc8743a, 0x6f9a5c, 0xb08a5a, 0x6a7fb0][Math.floor(h(4) * 5)], kind = Math.floor(h(5) * 5), d = 0.05;
  if (hw < 2.5 || y1 - y0 < 1.8) return;
  const row = (rows: number) => wilScales(s, Q, -hw + 0.2, hw - 0.2, y1 - 0.2, Math.min(rows, Math.max(1, Math.floor((y1 - 4.1) / 0.5) + 1)), d, paint, 10), crown = () => wilScales(s, Q, -hw + 0.2, hw - 0.2, t.top - 0.16, 1, d, paint, 9, 0.36);
  if (kind === 2 && y1 > 4.2) { row(2); return; }
  if (door) {
    const n = Math.max(1, Math.round(hw * 2 / BAY)), at = n > 1 ? hw - hw * 2 * Math.round(n / 2) / n : 0, u = at * flip, L: [number, number] = [-hw + 0.4, u - 1.7], R: [number, number] = [u + 1.7, hw - 0.4], [A, B] = L[1] - L[0] >= R[1] - R[0] ? [L, R] : [R, L], mural = ([a, e]: [number, number], j: number) => wilMural(s, Q, a, e, y0, y1, d, k + j, c + j), vine = ([a, e]: [number, number], j: number) => { const m = (a + e) / 2, w = Math.min(e - a - 0.5, 2.8) / 2; if (w > 0.5) wilTrellis(s, Q, m - w, m + w, y0, y1 - 0.5, d, (seed + j) % 97); };
    if (kind === 3) { vine(A, 0); vine(B, 31); } else if (kind === 4) { mural(A, 0); mural(B, 1); } else { mural(A, 0); if (kind) crown(); else vine(B, 0); }
    return;
  }
  const mw = Math.min(hw * 1.1, (y1 - y0) * 1.75);
  if (kind === 0) { wilMural(s, Q, -hw + 0.5, -hw + 0.5 + mw, y0, y1, d, k, c); if (hw * 2 - mw > 3) wilTrellis(s, Q, Math.max(-hw + mw + 1.3, hw - 3.4), hw - 0.7, y0, y1 - 0.5, d, seed % 97); }
  else if (kind < 3) { wilMural(s, Q, -mw / 2, mw / 2, y0, y1, d, k, c); for (const e of [-1, 1]) if (hw - mw / 2 > 2) wilScales(s, Q, e > 0 ? mw / 2 + 0.4 : -hw + 0.3, e > 0 ? hw - 0.3 : -mw / 2 - 0.4, y1 - 0.2, 1, d, paint, 5); }
  else if (kind === 3) { const w = Math.min(3, hw * 0.55); for (const u of [-hw + 0.7 + w / 2, hw - 0.7 - w / 2]) wilTrellis(s, Q, u - w / 2, u + w / 2, y0, y1 - 0.5, d, (seed + (u > 0 ? 31 : 0)) % 97); const r = Math.min(1.5, (y1 - y0) * 0.36); if (hw - w > 1.4 + r) { const ym = (y0 + y1) / 2; wilFace(s, Q, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i + 0.5) * 0.7854) * r, ym + Math.sin((i + 0.5) * 0.7854) * r] as const), d, paint); wilPaint(s, Q, WIL_EMBLEMS[[0, 1, 4, 5, 10][Math.floor(h(6) * 5)]], 0, ym - r * 0.68, r * 1.36, d + 0.016, 0.012, [WIL_WHITE, WIL_GOLD, paint], -1); } }
  else { const n = hw * 2 > 13 ? 2 : 1, g = (hw * 2 - 0.8) / n; for (let i = 0; i < n; i++) wilMural(s, Q, -hw + 0.4 + g * i, -hw + 0.4 + g * (i + 1), y0, y1, d, k + i, c + i); crown(); }
}
// A deep dock's hall: a mural beside its name, which stands in the front's middle, and shingles under the roof's edge in front and behind.
// A shopping street's hall has windows up there (not `plain`), so it gets the shingles alone.
function wilHall(s: Batch, t: Trim, seed: number, plain: boolean) {
  const h = (i: number) => hash2(seed, i, 0x5f, 0x3b1), paint = [0x3f8f8a, 0xc8743a, 0x6f9a5c, 0x6a7fb0][Math.floor(h(1) * 4)], k = Math.floor(h(2) * 4), c = Math.floor(h(3) * 4), y0 = 6.25, y1 = t.top - 0.95;
  for (const e of [0, 2]) { const [P, hw] = wilSide(t, (t.front + e) % 4); wilScales(s, P, -hw + 0.1, hw - 0.1, t.top - 0.16, 1, 0.09, paint, 12); if (e || !plain) continue; const w = Math.min(hw - 6.6, (y1 - y0) * 1.7); const u = (h(4) < 0.5 ? -1 : 1) * (hw + 6) / 2; wilMural(s, P, u - w / 2, u + w / 2, y0, y1, 0.09, k, c); }
}
// A grid block's warehouse: a great mural on one wall without a dock or a painted sign, and two trellises on another.
function wilStore(s: Batch, t: Trim, r: Recipe, seed: number) {
  const [a, b] = [0, 1, 2, 3].filter((k) => k !== r.yardSide && k !== r.ghost), [P] = wilSide(t, a), y = CURB_H + 5, y1 = y + (t.top - y) * 0.66, w = (y1 - y) * 1.7; wilMural(s, P, -w / 2, w / 2, y + 0.25, y1, 0.05, seed, seed >> 2);
  if (b !== undefined) { const [Q, h] = wilSide(t, b); for (const e of [-1, 1]) wilTrellis(s, Q, e * h * 0.5 - 1.4, e * h * 0.5 + 1.4, CURB_H + 0.5, CURB_H + 2.9, 0.05, seed % 50 + e); }
}
const WIL_TRIM: Record<string, TrimDrawer> = {
  lotBuilding(r, _g, s, rnd, t) { if (r.use !== "works") return; wilShed(s, rnd, t, r.wall as number); wilWorks(s, t, Math.floor(rnd() * 1e6), (r.side as number) >= 0); },
  dock(r, _g, s, _rnd, t) { if ((r.L as DockLayout).deep && t.front >= 0) wilHall(s, t, Math.floor((r.L as DockLayout).look * 1e6), r.district !== "commercial"); },
  warehouse(r, _g, s, rnd, t) { wilStore(s, t, r, Math.floor(rnd() * 1e6)); },
};

// The streetlight: a timber post with an arm, a lantern over the road, and at the back of
// some a second lantern.
function wilLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, h = wilHash(DC.cx * 60 + x, DC.cz * 60 + z), bx = x - ux * 0.85, bz = z - uz * 0.85;
  wilBar(s, [x, 0.1, z], [x, 7.3, z], 0.26, C.pole); wilBar(s, [bx, 6.9, bz], [hx, 7.15, hz], 0.18, C.pole);
  wilLantern(s, hx, 7.15, hz, 1.15, 2);
  if (h > 0.4) return;
  wilLantern(s, bx, 4.9, bz, 1.1, h * 97);
  wilBar(s, [x, 4.95, z], [x - ux * 1.5, 4.95, z - uz * 1.5], 0.1, C.pole);
}

// ---- landmarks --------------------------------------------------------------------------------------
// The mill stands beside the weir in its reach's frame: -x is the creek's side, +x the road's.
export const WIL_MILL: [number, number] = [18, 152];
const WIL_MILL_YAW = wilYaw(WIL_REACHES[7]);
const wilMillWin = (fn: (x: number, y: number, z: number, w: number, d: number) => void) => {
  for (const k of [-1, 1]) { fn(0, 13.4, k * 7, 1.5, 0.2); for (const y of [6.1, 9.6]) { for (const z of [-4.9, -1.6, 1.6, 4.9]) fn(k * 4.5, y, z, 0.2, 1.3); for (const x of [-2.4, 2.4]) fn(x, y, k * 7, 1.3, 0.2); } }
};
function wilMill(b: Batch) {
  b.box(0, 0.6, 0, 9.4, 6.4, 14.4, WIL_STONE); b.box(0, 7.6, 0, 9, 7.6, 14, WIL_WHITE); b.box(0, 3.95, 0, 9.7, 0.35, 14.7, WIL_WOOD);
  b.prism(0, 14.6, 0, 15.2, 6.6, 10.6, 0x8a6a4a, Math.PI / 2);
  for (const k of [-1, 1]) { b.tri(-4.6, 11.4, k * 7.64, 4.6, 11.4, k * 7.64, 0, 17.2, k * 7.64, WIL_WHITE, [0, 0, k]); b.box(0, 15.9, k * 8.2, 0.4, 0.4, 2, WIL_DARK); }
  // (The hoist's gable over the road and the creek, and its beam.)
  b.prism(0, 14.3, 0, 11.4, 4.4, 4.6, 0x7a5c40, 0); b.box(0, 15.2, 0, 14.4, 0.3, 0.3, WIL_DARK);
  for (const k of [-1, 1]) b.tri(k * 5.74, 12.1, -2.2, k * 5.74, 12.1, 2.2, k * 5.74, 16.2, 0, WIL_RED, [k, 0, 0]);
  b.box(0, 18.3, 0, 2.6, 1.6, 2.6, WIL_WHITE); b.cone(0, 22.8, 0, 2.3, 2.8, WIL_RED, 4, 0, Math.PI / 4); wilGlow(b, () => b.box(0, 20.2, 0, 1.4, 1.8, 1.4, WIL_GOLD)); wilVane(b, 0, 24, 0, 0);
  // (Its shutters are lit after dark.)
  b.aux.set(0, 0, -2); wilMillWin((x, y, z, w, d) => b.box(x, y, z, w + 0.35, 2.1, d + 0.35, WIL_TEAL)); b.aux.set(0, 0, -1);
}
// A great willow, 19 m tall at size 1, hung with lanterns. The dressing script stands them, and great
// ducks, where the truck's routes look most. One more, with i = 4, is on an island in Willow Lake and
// is drawn with the movers.
export const WIL_ISLE: [number, number] = wilAt(WIL_REACHES[9], 222, -20);
function wilGreat(b: Batch, k: number, i: number) {
  if (i > 3) { b.ico(0, -2.6, 0, 10.5, WIL_STONE, 0.26); b.ico(0, -2.2, 0, 9, wilSnowy() ? SNOW : 0x5fa544, 0.3); }
  b.cyl(0, 5 * k, 0, 0.9 * k, 12 * k, 0x6a5038, 7); for (const [x, z] of [[5, 0], [0, 5], [-5, 0], [0, -5]]) wilBar(b, [0, 7 * k, 0], [x * k, 14 * k, z * k], 0.9 * k, 0x6a5038);
  wilWeep(b, 0, 19 * k, 0, 7 * k, 7 * k, wilGreen(i), 20, () => 1.6, i, 0);
  for (let j = 0; j < 26; j++) wilBead(b, Math.cos(j * 2.4) * 7.35 * k, (4.2 + (j % 9) * 1.35) * k, Math.sin(j * 2.4) * 7.35 * k, 0.42, WIL_LAMPS[j % 4]);
}

// ---- what moves -------------------------------------------------------------------------------------
// A yellow duck riding on the water, `k` times a metre, facing +x.
function wilDuck(b: Batch, k: number) {
  wilGlow(b, () => {
    b.ico(0, 0.32 * k, 0, 0.62 * k, 0xffc81e, 0.74, 0.3); b.ico(0.4 * k, 0.98 * k, 0, 0.4 * k, 0xffd634, 0.95, 1); wilTuft(b, -0.5 * k, 0.42 * k, 0, 0.26 * k, 0.5 * k, 0xffc81e, Math.PI, 0.35 * k);
    b.cone(0.86 * k, 0.94 * k, 0, 0.17 * k, 0.36 * k, 0xf0781c, 4, 0, 0, -Math.PI / 2);
  });
  for (const z of [-1, 1]) b.box(0.66 * k, 1.1 * k, z * 0.27 * k, 0.12 * k, 0.14 * k, 0.1 * k, 0x1c1814);
}
// A swan boat with two people on its bench, facing +x.
function wilSwan(b: Batch) {
  const W = 0xf4f2ec, N: WilP[] = [[1.1, 0.7, 0], [1.75, 1.5, 0], [1.5, 2.35, 0], [1.75, 2.95, 0]];
  wilGlow(b, () => {
    wilHull(b, 0, 0.75, 0, 3.6, 1.8, 0.95, W); b.ico(1.85, 2.95, 0, 0.36, 0xffffff, 0.85);
    for (let i = 0; i < 3; i++) { wilBar(b, N[i], N[i + 1], 0.62 - i * 0.1, W); for (const z of [-1, 1]) wilBar(b, [0.7, 0.7 + i * 0.28, z * 0.85], [-1.4, 1 + i * 0.4, z], 0.36, i % 2 ? 0xffffff : 0xe4e6ee); }
  });
  b.cone(2.3, 2.88, 0, 0.17, 0.6, 0xf0781c, 4, 0, 0, -Math.PI / 2); for (const z of [-1, 1]) b.box(2.02, 3.02, z * 0.27, 0.14, 0.14, 0.08, 0x1c1814);
  wilSitter(b, -0.25, 1.15, -0.4, 0); wilSitter(b, -0.25, 1.15, 0.4, 3);
}
// A rowing boat with someone at the oars and a lantern at its bow, facing +x.
function wilRow(b: Batch) {
  wilHull(b, 0, 0.45, 0, 3.8, 1.5, 0.65, WIL_RED); wilSitter(b, -0.3, 0.75, 0, 3);
  for (const z of [-1, 1]) wilBar(b, [-0.1, 0.85, z * 0.3], [-0.6, 0.05, z * 2.1], 0.1, 0xd8b078);
  b.box(1.6, 1.2, 0, 0.1, 1.6, 0.1, WIL_DARK); wilLantern(b, 1.75, 2.05, 0, 0.9, 0);
}
// A paper lily with a light in it, pink by day.
function wilLily(b: Batch) {
  wilGlow(b, () => { wilPad(b, 0, 0.04, 0, 0.75, 0x3c7a34, 0); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; wilTuft(b, Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36, 0.2, 0.6, i % 2 ? 0xff86b4 : 0xffa8cc, a, 0.3); } });
  wilBead(b, 0, 0.5, 0, 0.27, 0xffe890);
}
// Down a reach at a steady pace `v` from under one bridge to under the next, u m from its middle line,
// over its drops as well. Copy i of a kind that has n of them.
function wilDrift(t: number, i: number, n: number, v: number, u: number, p: MoverPose) {
  const r = i % 10, R = WIL_REACHES[r], L = wilLen(R), s = ((t * v + ((i / 10 | 0) + wilHash(r, n)) * L / Math.ceil(n / 10)) % L + L) % L, w = Math.sin(t * 0.21 + i * 2.1) * 0.5;
  const d = r ? s : 20 + s * (L - 20) / L, [y, half] = wilWater(R, d), k = Math.max(-half + 1.6, Math.min(half - 1.6, u * half + w)), dy = wilWater(R, d + 0.4)[0] - wilWater(R, d - 0.4)[0];
  [p.x, p.z] = wilAt(R, d, k); p.y = y + Math.sin(t * 1.7 + i) * 0.05; p.pitch = Math.max(-0.9, dy); p.yaw = wilYaw(R) - Math.PI / 2 + Math.sin(t * 0.33 + i) * 0.35;
  if (r === 0) p.scale = Math.min(1, s / 4);
}
// Round a long oval on level water: its middle (d, u) on a reach, and its half length and half width.
// (The last four are on Willow Lake, past the foot of the last reach.)
const WIL_LOOPS: [reach: number, d: number, u: number, l: number, w: number][] = [[0, 59, 8, 17, 4.5], [0, 59, -9, 17, 4.5], [1, 51, 0, 33, 2.6], [2, 50, 0, 34, 2.2], [4, 31, 0, 17, 2.2], [5, 52, 0, 36, 2.2], [6, 51, 0, 35, 2.8], [8, 50, 0, 34, 2.2], [9, 45, 0, 29, 3], [7, 25, 0, 11, 2.6], [7, 69, 0, 7, 5], [4, 84, 0, 16, 2.2], [9, 145, 20, 16, 9], [9, 235, 30, 20, 12], [9, 250, -8, 14, 12], [9, 172, 12, 9, 12]];
function wilLoop(t: number, i: number, v: number, p: MoverPose) {
  const [r, d, u, l, w] = WIL_LOOPS[i], R = WIL_REACHES[r], a = t * v / (0.75 * (l + w)) + i, e = d + Math.cos(a) * l;
  [p.x, p.z] = wilAt(R, e, u + Math.sin(a) * w); p.y = wilWater(R, e)[0];
  p.yaw = wilYaw(R) + Math.atan2(Math.cos(a) * w, -Math.sin(a) * l) - Math.PI / 2; p.roll = Math.sin(t * 0.9 + i) * 0.03;
}
// The mill wheel, 8.6 m across, turning about its own z.
function wilWheel(b: Batch) {
  const R = 4.3, n = 12;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, e = a + Math.PI * 2 / n, c = Math.cos(a), q = Math.sin(a);
    b.boxR(c * (R - 0.45), q * (R - 0.45), 0, 1.1, 0.16, 1.9, i % 2 ? 0x8a6038 : 0x6a4628, 0, 0, a);
    for (const z of [-1, 1]) { for (const k of [R, R - 1]) wilBar(b, [c * k, q * k, z], [Math.cos(e) * k, Math.sin(e) * k, z], k * 0.08, WIL_WOOD); if (i % 2) wilBar(b, [0, 0, z], [c * R, q * R, z], 0.26, 0x9a6c40); }
    if (i % 3 === 0) wilBead(b, c * (R + 0.1), q * (R + 0.1), 1.2, 0.26, WIL_LIGHT);
  }
  b.box(0, 0, 0, 0.7, 0.7, 3.4, WIL_DARK);
}
const WIL_AXLE = wilAt(WIL_REACHES[7], 55.9, 11.9);
// Spray thrown up under the weir and at the riffles, which falls back within 2 s. (It is drawn here and
// not as the city's smoke, which would be a draw call of its own.)
// Three of its six places are under the weir.
function wilSpray(t: number, i: number, p: MoverPose) {
  const j = i % 6, weir = j < 3, R = WIL_REACHES[weir ? 7 : 3], d = weir ? 53.5 : j * 20 - 23.2, v = t / 1.8 + i / 96, n = Math.floor(v), f = v - n, k = weir ? 0.5 : 0.36, a = wilHash(i, n) * 6.283, q = k * 3 * f * wilHash(n, i);
  [p.x, p.z] = wilAt(R, d, weir ? j * 6.5 - 7 : 2); p.x += Math.cos(a) * q; p.z += Math.sin(a) * q; p.y = wilWater(R, d)[0] + 0.1 + k * 5 * f * (1 - f);
  p.scale = Math.max(0.01, k * (1.2 + 1.2 * f) * Math.min(1, (1 - f) / 0.35));
}
// Paper lanterns let go from the banks, in sevens.
function wilSkyLamps(b: Batch) { for (let i = 0; i < 7; i++) { const x = (wilHash(i, 5) - 0.5) * 22, y = i * 3.4, z = (wilHash(i, 6) - 0.5) * 18, c = WIL_LAMPS[i % 3]; wilGlow(b, () => { b.cyl(x, y, z, 0.72, 1.5, c, 6); b.cone(x, y + 0.98, z, 0.72, 0.46, shade(c, 1.1), 6); }); } }

export const WIL_DRESS: CityDress = {
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope. Only the city drawn by its
  // rules alone, in test/contents.ts, has a house on a lot, which has no design, plinth or roof colour.)
  building(s, R, b, rnd) { wllHouse(s, { design: 0, plinth: 0, gable: 0x7b6f60, ...R }, b, rnd); },
  movers: (plan) => [
    { draw: (b) => wilGreat(b, 1.05, 4), pose(_t, _i, p) { [p.x, p.z] = WIL_ISLE; p.y = plan.ground.at(p.x, p.z); } },
    { n: 96, reach: 150, draw: (b) => b.ico(0, 0, 0, 0.42, 0xf0f6fa), pose: wilSpray },
    { draw: wilWheel, pose(t, _i, p) { [p.x, p.z] = WIL_AXLE; p.y = 2; p.yaw = WIL_MILL_YAW - Math.PI / 2; p.pitch = t * 1.6 / 4.3; } },
    { n: 8, draw: wilSwan, pose: (t, i, p) => wilLoop(t, [0, 2, 5, 7, 12, 14, 11, 10][i], 1.1, p) },
    { n: 8, draw: wilRow, pose: (t, i, p) => wilLoop(t, [1, 3, 6, 8, 13, 15, 4, 9][i], 0.8, p) },
    { n: 50, reach: 150, draw: (b) => wilDuck(b, 1), pose: (t, i, p) => wilDrift(t, i, 50, 1.6, ((i / 10 & 1) - 0.5) * 1.32, p) },
    { n: 50, reach: 150, draw: wilLily, pose: (t, i, p) => wilDrift(t, i, 50, 0.7, 0, p) },
    // The great duck on Willow Lake, 11 m tall.
    { draw: (b) => wilDuck(b, 7.5), pose(t, _i, p) { p.x = -42; p.z = 488; p.y = -2.4 + Math.sin(t * 0.8) * 0.25; p.yaw = 1.2 + t * 0.06; } },
    { n: 10, draw: wilSkyLamps, pose(t, i, p) { const u = ((t / 90 + wilHash(i, 9)) % 1 + 1) % 1; [p.x, p.z] = wilAt(WIL_REACHES[i], 50, 0); p.x += u * 24; p.z -= u * 10; p.y = 8 + u * 46; p.scale = Math.max(0.01, Math.min(1, u * 8, (1 - u) * 8)); } },
  ],
  // Round hills in two greens.
  backdrop(b, B) {
    // Farm windows, lit after dark, just in front of the hills' nearest slopes.
    B.fog(); for (let i = 0; i < 170; i++) { const a = i * i, k = 2.8 + wilHash(i, 3) * 2.3; B.glow.box(Math.cos(a) * 690, 1.4 + wilHash(i, 4) ** 2 * 12, Math.sin(a) * 690, k, k, k, WIL_LAMPS[i % 3]); }
    // (The snow on them is SNOW with less red: the light of a snowfall warms the skyline, and SNOW turns pink.)
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2 + B.rnd() * 0.06, [x, z] = B.at(a, B.R + B.rnd() * 200), r = 90 + B.rnd() * 110; b.ico(x, -r * 0.32, z, r, B.haze(B.snow ? shade(0xa0d0e0, i % 2 ? 0.9 : 1) : i % 2 ? 0x5f8f4e : 0x7ba868, 0.36), 0.56); }
  },
  draws: {
    wilDock: (r, _g, s) => wilDock(r, s),
    wilTree(r, g, s, rnd) {
      const { n, out, h, g: tint, r: rx, lit } = wilNum(r), sg = Math.sign(n), c = wilGreen(tint), q = rnd() * 3, rz = (out + 1.25) / 2, z = n + sg * (out - 1.25) / 2;
      pavementObstacle(0, n, 0.4, PK.tree);
      const pit = (u: number, v: number) => [u * 0.7, CURB_H + 0.025, n + v * 0.7]; g.quad(pit(-1, 1), pit(1, 1), pit(1, -1), pit(-1, -1), 0x5a4a38, -1);
      s.tubeSeg(0, CURB_H + 1.4, n, 0.2, 2.8, C.trunk, 5, 0, 0, q); for (const k of [-1, 1]) wilBar(s, [0, 2.7, n], [k * rx * 0.5, h - 1.6, z], 0.3, C.trunk);
      // (The flowers at its foot and the lantern on its trunk light the pavement at a kerb stop.)
      wilGlow(s, () => wilFlowers(s, 0, CURB_H, n, 0.6, 0.6, 3, 0.45, rnd, tint)); wilLantern(s, 0.4, 3, n, 1, q * 9);
      // (The crown keeps off the road. Its curtains end over people's heads, and higher beside the kerb.)
      wilWeep(s, 0, h, z, rx, rz, c, 11, (a) => (Math.sin(a) * sg < -0.3 ? 4.5 : 2.5), q, lit ? 4 : 0);
    },
    wilWillow(r, _g, s, rnd) {
      const { r: R, h, g: tint } = wilNum(r), c = wilGreen(tint), q = rnd() * 3;
      s.tubeSeg(0, h * 0.3, 0, 0.14 * R, h * 0.75, C.trunk, 6, 0, 0, q);
      wilWeep(s, 0, h, 0, R, R, c, Math.round(8 + R * 2), () => 0.9, q, r.lit ? 6 : 0);
      if (r.lit) DC.lampSites.push(0, 4.5, 0);
    },
    wilEdge(r, _g, s, rnd) {
      const { len: L, w0, w1, y } = wilNum(r), n = Math.round(L / 1.5), snow = wilSnowy();
      for (const k of r.side ? [1] : [-1, 1]) for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + rnd()) * L / n, w = w0 + (w1 - w0) * (z / L + 0.5), p = rnd(), x = k * (w + 0.2 + rnd() * 0.5);
        if (p < 0.26) { const q = 0.5 + rnd() * 0.5; s.ico(k * (w + 0.5), y + 0.1, z, q, shade(snow ? SNOW : WIL_STONE, 0.85 + rnd() * 0.3), 0.7, rnd() * 3); }
        for (let j = 0; j < 2; j++) wilTuft(s, x + (rnd() - 0.3) * k * 1.5, y - 0.1, z + (rnd() - 0.5) * 1.2, 0.42, 1 + rnd() * 1, snow ? 0xc0aa78 : j ? 0x8fb840 : 0x6f9a34, rnd() * 3, 0.3);
        if (p > 0.8 && !snow) wilFlowers(s, x + k * 1.3, y + 0.25, z, 0.7, 0.9, 5, 0.9, rnd, p > 0.9 ? 1 : 3);
        else if (p > 0.55 && !snow) { const px = k * (w - 1.1 - rnd() * 0.9); wilPad(s, px, y + 0.05, z, 0.55, 0x4a9a3c, rnd() * 3); if (p > 0.68) wilGlow(s, () => wilTuft(s, px, y + 0.08, z, 0.32, 0.4, 0xffa8cc)); }
      }
    },
    wilFoot(r, _g, s) {
      const { a, b, ya, yb } = wilNum(r), n = 8, P = (i: number, z = 0, dy = 0): WilP => [a + (b - a) * i / n, ya + (yb - ya) * i / n + 1.7 * Math.sin(i / n * Math.PI) + dy, z];
      for (let i = 0; i < n; i++) {
        const [x0, y0] = P(i), [x1, y1] = P(i + 1), L = Math.hypot(x1 - x0, y1 - y0) + 0.06, bar = (dy: number, z: number, h: number, d: number, c: number) => s.boxR((x0 + x1) / 2, (y0 + y1) / 2 + dy, z, L, h, d, c, 0, 0, Math.atan2(y1 - y0, x1 - x0));
        bar(0.05, 0, 0.14, 2, i % 2 ? 0xb08a58 : 0x9a7648);
        for (const k of [-1, 1]) { bar(-0.1, k, 0.5, 0.1, WIL_WHITE); wilGlow(s, () => bar(0, k * 1.06, 0.14, 0.06, WIL_LIGHT)); bar(1.1, k, 0.14, 0.14, WIL_WHITE); s.box(x0, y0 + 0.6, k, 0.12, 1.1, 0.12, WIL_WHITE); }
      }
      for (const i of [0, n]) for (const k of [-1, 1]) { const [x, y] = P(i); s.box(x, y + 1, k * 1.1, 0.24, 3.4, 0.24, WIL_WHITE); wilLantern(s, x, y + 3.5, k * 1.1, 0.95, i + k + 1); }
      for (const k of [-1, 1]) cityString(s, ...P(0, k * 1.1, 2.6), ...P(n, k * 1.1, 2.6), { hang: "bulb", colors: WIL_LAMPS, every: 1.5, size: 0.4, sag: -1.1 });
      DC.lampSites.push(a, ya + 5, 0, b, yb + 5, 0);
    },
    wilPost(r, _g, s) { wilBar(s, [0, -0.2, 0], [0, 3.4, 0], 0.18, WIL_WOOD); wilBar(s, [0, 3.3, 0], [0.8, 3.5, 0], 0.13, WIL_WOOD); wilLantern(s, 0.75, 3.45, 0, 1.2, r.c as number); DC.lampSites.push(0.7, 4, 0); },
    wilRail(r, _g, s) {
      const a0 = r.a0 as number, L = r.a1 as number - a0, m = a0 + L / 2, st = !!r.stone, c = st ? WIL_STONE : WIL_WHITE, n = 9;
      for (const k of [-1, 1]) {
        const z = k * (r.half as number + 0.28), box = (y: number, h: number, d: number, q: number) => s.box(m, y, z, L, h, d, q);
        if (st) box(0.65, 1.3, 0.45, c); else { box(1.15, 0.16, 0.2, c); box(0.65, 0.12, 0.12, c); for (let i = 0; i <= n; i++) s.box(a0 + L * i / n, 0.6, z, 0.2, 1.2, 0.24, c); }
        // (The bridge's own face over the water, with a row of lights along it.)
        box(-0.5, 1, 0.5, st ? shade(c, 0.85) : WIL_WOOD);
        for (let i = 0; i < n; i++) wilGlow(s, () => s.box(a0 + L * (i + 0.5) / n, -0.1, z + k * 0.22, 0.44, 0.34, 0.1, WIL_LAMPS[i % 3]));
        for (const u of [0.02, 0.35, 0.65, 0.98]) { const x = a0 + L * u; if (st) s.box(x, 1, z, 0.7, 2.1, 0.7, shade(c, 1.1)); s.box(x, 2, z, 0.16, 2, 0.16, WIL_DARK); wilLantern(s, x, 3.75, z, 1.2, Math.round(u * 10)); }
      }
    },
    wilCover(r, _g, s) {
      const { len: L, half: H, c } = wilNum(r), n = Math.round(L / 4), e = 6.9, rise = 3.3, w = H + 0.7, a = Math.atan2(rise, w);
      for (const k of [-1, 1]) {
        const z = k * H, rail = (y: number, h: number, d: number, q: number) => s.box(0, y, z, L, h, d, q);
        rail(5.35, 3.1, 0.2, c); rail(0.5, 1.3, 0.2, c); for (const y of [1.2, 3.75]) rail(y, 0.2, 0.34, WIL_WHITE);
        for (let i = 0; i <= n; i++) { const x = -L / 2 + L * i / n; s.box(x, 3.3, z, 0.35, 7, 0.38, WIL_WHITE); if (i < n) { wilBar(s, [x, 1.2, z], [x + L / n, 3.7, z], 0.2, WIL_WHITE); wilGlow(s, () => s.box(x + L / n / 2, 5.4, z, 1.1, 1, 0.26, WIL_LIGHT)); } }
        s.boxR(0, e + rise / 2 + 0.1, k * w / 2, L + 1.2, 0.22, Math.hypot(w, rise) + 0.1, CS.gables[0], k * a, 0, 0);
        // (The gable over each end, with its painted sign, and bulbs along its eaves.)
        const x = k * L / 2;
        for (const f of [-1, 1]) s.tri(x + f * 0.1, 6.5, -H, x + f * 0.1, 6.5, H, x + f * 0.1, e + rise - 0.1, 0, c, [f, 0, 0]);
        wilPic(s, x + k * 0.16, 8.05, 0, k, 0, 3, 2.3, c === WIL_RED ? 1 : 0);
        for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 6 - 1; wilBead(s, x + k * 0.6, e + rise * (1 - Math.abs(u)) - 0.15, u * w, 0.2, WIL_LAMPS[i % 3]); }
      }
      for (let i = 1; i < n; i += 2) { const x = -L / 2 + L * i / n; s.box(x, 6.6, 0, 0.3, 0.3, 2 * H, WIL_WOOD); for (const z of [-3, 3]) wilLantern(s, x, 6.6, z, 0.9, 2); }
      DC.lampSites.push(-L / 4, 7.2, 0, L / 4, 7.2, 0); overhead(-L / 2 - 0.7, -H - 0.8, L / 2 + 0.7, H + 0.8);
    },
    wilBoat(r, _g, s, rnd) {
      const c = r.c as number, y = CURB_H;
      for (const x of [-0.6, 0.6]) pavementObstacle(x, 0, 0.6);
      s.box(0, y + 0.15, 0, 1.4, 0.3, 0.5, WIL_DARK);
      wilHull(s, 0, y + 0.95, 0, 2.5, 1.1, 0.7, WIL_PAINT[c % 6]); wilFlowers(s, -0.1, y + 0.85, 0, 0.95, 0.42, 14, 0.75, rnd, c);
      s.box(1.05, y + 1.6, 0, 0.1, 1.4, 0.1, WIL_DARK); wilLantern(s, 1.05, y + 2.7, 0, 0.75, c);
    },
    wilString(r, _g, s) { stringAcross(s, r.half as number, 7.6, C.pole, WIL_HANG); },
    wilGreat: (r, _g, s) => (r.duck ? wilDuck : wilGreat)(s, r.size as number, r.i as number),
    wilMill(_r, _g, s) {
      wilMill(s);
      // (In the mill's own frame. The trough runs from over the lip to the top of the wheel.)
      for (const k of [-1, 1]) wilPic(s, k * 4.95, 7.75, k > 0 ? -3.2 : 0, k, 0, k > 0 ? 6.2 : 7, 2.2, WIL_MILL_PIC);
      wilBar(s, [-5.8, 1.4, -8], [-5.8, 1.4, -1.5], 0.5, WIL_WOOD); s.box(-6.9, -1.2, 2.2, 0.5, 4.4, 1, WIL_STONE); s.box(-4.9, -1.5, 6, 0.8, 4, 12, WIL_STONE);
      for (const z of [-6.4, 0, 6.4]) wilLantern(s, 5, 3.9, z, 1.2, 0); for (const z of [-5, 6.5]) wilLantern(s, -5.1, 3.9, z, 1.3, 1);
      DC.lampSites.push(-6, 4, 0, 6, 5, 0);
    },
    wilGate(r, _g, s) {
      const { half: H, y } = wilNum(r);
      for (const k of [-1, 1]) { for (const z of [-0.5, 0.5]) s.box(k * H, y + 2.4, z, 0.3, 6.6, 0.3, WIL_WHITE); wilLantern(s, k * H, y + 7, 0, 1.3, 1); wilPic(s, 0, y + 5.3, k * 0.22, 0, k, 7.4, 3.4, WIL_DERBY_PIC); }
      s.box(0, y + 5.3, 0, 7.8, 3.8, 0.3, WIL_WOOD); s.box(0, y + 5.5, 0, 2 * H, 0.3, 0.4, WIL_WHITE);
      cityString(s, -H, y + 5.6, 0.6, H, y + 5.6, 0.6, { hang: ["pennant", "bulb"], colors: [WIL_GOLD, WIL_LIGHT, WIL_TEAL, WIL_LIGHT], every: 0.8, sag: 3.6, size: 0.6 });
    },
    wilJetty(r, _g, s) {
      // (It runs out over the water along +z from the bank.)
      const { y, c } = wilNum(r);
      s.box(0, y + 0.55, 1.4, 1.8, 0.16, 5.4, 0xa8845a); for (const x of [-0.8, 0.8]) for (const z of [0.4, 2.2, 3.9]) wilBar(s, [x, y - 0.7, z], [x, y + 1.2, z], 0.2, WIL_DARK);
      wilSitter(s, 0.2, y + 1.1, 3.5, c);
      wilBar(s, [0.2, y + 1.2, 3.8], [0.4, y + 3, 6.2], 0.08, WIL_DARK);
      wilHull(s, 1.9, y + 0.45, 2.4, 3.2, 1.3, 0.6, WIL_PAINT[(c + 2) % 6]); s.box(-0.8, y + 1.6, 4, 0.14, 2.2, 0.14, WIL_DARK); wilLantern(s, -0.8, y + 3.2, 4, 1.1, c); DC.lampSites.push(-0.8, y + 4, 4);
    },
    wilPicnic(r, _g, s) {
      if (wilSnowy()) return;
      const c = r.c as number;
      s.box(0.6, 0.06, 0.3, 2.6, 0.06, 2, WIL_WHITE, 0.3); s.box(0, 1.2, 0, 0.1, 2.6, 0.1, WIL_WHITE); s.cone(0, 2.5, 0, 1.75, 0.8, WIL_PAINT[c % 6], 8);
      wilSitter(s, 1.2, 0.45, 0.9, c + 1); wilSitter(s, 1.2, 0.45, -0.3, c + 2);
    },
    wilFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); WIL_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
    wilBed(r, _g, s, rnd) { const R = r.r as number; wilFlowers(s, 0, 0.03, 0, R, R * 0.6, Math.round(R * 14), 0.75, rnd, r.c as number); },
    wilTent(r, _g, s, rnd) {
      const c = WIL_PAINT[r.c as number % 4], y = CURB_H;
      s.box(0, y + 0.5, 0.1, 2.9, 1, 1, WIL_WOOD); for (let i = 0; i < 8; i++) s.ico(-1.2 + i * 0.35, y + 1.1, 0.05 + (i % 2) * 0.2, 0.2, WIL_PAINT[i % 4]);
      for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.9]) wilBar(s, [x, y, z], [x, y + 2.5, z], 0.12, WIL_WHITE);
      for (let i = 0; i < 6; i++) s.boxR(-1.5 + i * 0.6, y + 2.7, 0, 0.6, 0.08, 2.4, i % 2 ? WIL_WHITE : c, -0.2, 0, 0);
      for (const x of [0, 1, 2]) wilLantern(s, x * 1.2 - 1.2, y + 2.45, -1, 0.65, x); wilPic(s, 0, y + 0.5, -0.43, 0, -1, 1.15, 0.9, rnd() * 18);
    },
  },
  trim: WIL_TRIM,
  lamp: wilLamp,
};
