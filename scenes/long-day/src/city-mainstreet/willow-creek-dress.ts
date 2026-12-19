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
import { frontPt } from "../shapes.ts";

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

// ---- trim on the stock buildings ------------------------------------------------------------------
// With half of its chunk's allowance of trim gone (contents.ts TRIM_MAX), a building has only its signs and
// lanterns, so that every one has some.
const wilLean = () => CITY_TRIM.used > 1500;
const wilShingle = (rnd: () => number) => CS.gables[rnd() * CS.gables.length | 0];
// A gable on a front, x0 to x1 at z0, its foot at y, with its roof behind it back to z1, white boards
// along its slopes and a painted sign under its peak.
function wilGable(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, h: number, wall: number, roof: number, pic: number) {
  const cx = (x0 + x1) / 2, w = x1 - x0, L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), z = z0 - 0.03;
  s.prism(cx, y + h / 2, (z0 + z1) / 2, z1 - z0 - 0.1, h, w - 0.1, roof, Math.PI / 2);
  s.tri(x0, y, z, x1, y, z, cx, y + h, z, wall, [0, 0, -1]);
  for (const k of [-1, 1]) s.boxR(cx + k * w / 4, y + h / 2 + 0.1, z0 - 0.1, L + 0.2, 0.26, 0.7, WIL_WHITE, 0, 0, -k * a);
  const q = Math.min(2.6, w * 0.36);
  wilPic(s, cx, y + h * 0.36, z - 0.04, 0, -1, q * 1.28, q, pic);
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
// Most houses with room for it have a white porch, and the rest have lanterns on the wall. Some have a gable.
// Painted signs along both side walls of a building, at the height of the cameras at a kerb stop.
function wilSides(s: Batch, t: Trim, i: number) {
  for (const k of [-1, 1]) for (let z = t.z0 + 2.2; z < t.z1 - 1.5; z += 4.5) wilPic(s, k < 0 ? t.x0 - 0.1 : t.x1 + 0.1, CURB_H + 2, z, k, 0, 1.9, 1.5, i++);
}
function wilHouse(s: Batch, rnd: () => number, t: Trim) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, bays = Math.round(w / BAY), door = x1 - w * ((bays >> 1) + 0.5) / bays, k = rnd(), roof = wilShingle(rnd), D = Math.min(1.6, z0 - 0.25), y = CURB_H + 2.8;
  // (A narrow or a lean front has a sign and a lantern beside its door.)
  if (w < 4.5 || wilLean()) { wilPic(s, x0 + 0.72, CURB_H + 1.9, z0 - 0.08, 0, -1, 1.2, 0.94, k * 97); wilLantern(s, door + 1.1, y, z0 - 0.35, 1, k * 53); return; }
  if (D > 0.8 && k < 0.8) {
    s.boxR(cx, y + 0.4, z0 - D / 2, w + 0.3, 0.12, D + 0.35, roof, -0.26, 0, 0);
    s.span(x0 - 0.1, y - 0.08, z0 - D - 0.05, x1 + 0.1, y + 0.2, z0 - D + 0.1, WIL_WHITE);
    for (const [a, b] of [[x0 + 0.15, door - 1.1], [door + 1.1, x1 - 0.15]]) { const x = (a + b) / 2; wilLantern(s, x, y - 0.1, z0 - D - 0.02, 0.9, k * 53); if (b - a < 0.8) continue; for (const u of [a, b]) s.box(u, CURB_H + 1.4, z0 - D, 0.2, 2.8, 0.2, WIL_WHITE); s.box(x, CURB_H + 0.6, z0 - D, b - a, 0.75, 0.1, WIL_WHITE); wilFlowers(s, x, CURB_H + 1, z0 - D, (b - a) * 0.45, 0.12, 5, 0.5, rnd, k * 37 | 0); }
  }
  else for (const x of [x0 + 0.7, x1 - 0.7]) wilLantern(s, x, y + 0.3, z0 - 0.35, 1, k * 53);
  // (A painted sign hangs between two windows.)
  for (let i = 1; i < bays; i++) { const x = x0 + w * i / bays; if (Math.abs(x - door) > 1.3) wilPic(s, x, CURB_H + 1.9, z0 - 0.08, 0, -1, 1.4, 1.1, k * 97 + i); }
  if (k > 0.42) { const gw = Math.min(3.8, w / 2), gx = door < cx ? x1 - gw / 2 - 0.2 : x0 + gw / 2 + 0.2; wilGable(s, gx - gw / 2, gx + gw / 2, z0 - 0.5, z0 + 2.2, top, gw * 0.6, WIL_WHITE, roof, k * 400); }
  if (k < 0.3) wilVane(s, cx, t.high, (z0 + z1) / 2, k * 20);
}
// A round of signs, lanterns and flower baskets on a shop, and a shingled gable or a turret over it.
function wilShop(s: Batch, rnd: () => number, t: Trim, use: string, wall: number) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, k = rnd(), roof = wilShingle(rnd), y = top + 0.02, pic = rnd() * 18 | 0;
  if (w < 4.5) return;
  // (Lanterns hang from a timber rail over the awnings.)
  const ly = CURB_H + 3.95, n = Math.round(w / (wilLean() ? 5 : 2.2));
  s.span(x0 + 0.1, ly, z0 - 0.5, x1 - 0.1, ly + 0.18, z0 - 0.3, WIL_WOOD);
  for (let i = 0; i < n; i++) { const x = x0 + w * (i + 0.5) / n; if (i % 2) { wilTuft(s, x, ly - 0.75, z0 - 0.42, 0.4, 0.5, 0x4f9a38, i); wilTuft(s, x, ly - 0.35, z0 - 0.42, 0.42, -0.6, WIL_BLOOM[(pic + i) % 5], i + 1); } else wilLantern(s, x, ly + 0.02, z0 - 0.42, 0.8, pic + (i >> 1)); }
  // A lit poster hangs in every shop window, at eye level, clear of the door between two bays.
  const bays = Math.round(w / BAY), door = x0 + w * Math.round(bays / 2) / bays;
  if (use !== "works") for (let i = 0; i < bays; i++) { const x = x0 + w * (i + 0.5) / bays; if (bays > 1 && Math.abs(x - door) > 1.5) wilPic(s, x, CURB_H + 1.95, z0 - 0.07, 0, -1, 1.66, 1.3, pic + i + 1); }
  // A painted sign stands out from the front, to be read along the street.
  const bx = k < 0.5 ? x0 + 0.5 : x1 - 0.5, by = CURB_H + 5.15;
  if (top > 5.6) { s.box(bx, by, z0 - 1.0, 0.12, 1.5, 1.8, WIL_DARK); for (const f of [-1, 1]) wilPic(s, bx + f * 0.075, by, z0 - 1.0, f, 0, 1.72, 1.42, pic); }
  else wilPic(s, cx, top - 0.02, z0 - 0.52, 0, -1, 1.9, 1.5, pic);
  if (wilLean()) return;
  // (A narrow one is all gable, and a wide one has a roof along the street with a gable in its middle.)
  const d = z1 - z0, big = w > 13, h = big ? Math.min(4.2, d * 0.32) : 0, gw = big ? Math.min(9, w * 0.45) : w - 0.04;
  if (big) s.prism(cx, y + h / 2, z0 + d / 2, w - 0.3, h, d - 0.3, roof, 0);
  if (big || k < 0.7) wilGable(s, cx - gw / 2, cx + gw / 2, z0 - 0.04, z0 + d * (big ? 0.5 : 0.96), y, Math.min(5, gw / 2), k < 0.35 || big ? WIL_WHITE : wall, shade(roof, 0.9), pic + 3);
  if (big) wilCupola(s, cx, y + h - 0.5, z0 + d / 2, 1.7, roof);
}
// A dock's doors are painted with the town's signs, and a string of lanterns runs along the wall over them. (It
// is a recipe in the dock's own frame: a dock's tile holds too much for trim.)
function wilDock(R: Recipe, s: Batch) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = L.look * 997;
  const at = (a: number, n: number) => frontPt(side, a, n), [p0, p1] = [at(20, 0), at(20, -1)], nx = p1[0] - p0[0], nz = p1[1] - p0[1];
  L.bays.forEach((b, i) => {
    // (A bay in use has its picture behind the dark doorway that dockfx.ts draws when the door goes up.)
    const [x, z] = at(b, L.wall - (used.includes(i) ? 0.12 : 0.16)), h = Math.min(H - 0.3, dw * 1.5);
    wilPic(s, x, P + H / 2, z, nx, nz, h * 1.28, h, v + i);
  });
  const [ax, az] = at(L.a0 + 0.4, L.wall - 0.4), [bx, bz] = at(L.a1 - 0.4, L.wall - 0.4), y = P + H + 0.6;
  cityString(s, ax, y, az, bx, y, bz, WIL_HANG);
}
const wilHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const WIL_TRIM: Record<string, TrimDrawer> = {
  lotBuilding(r, _g, s, rnd, t) { wilSides(s, t, rnd() * 18); if (r.use === "house" || r.use === "row") wilHouse(s, rnd, t); else wilShop(s, rnd, t, r.use as string, r.wall as number); },
  closeHouse(_r, _g, s, rnd, t) { wilSides(s, t, rnd() * 18); },
  hillHouse(_r, _g, s, rnd, t) { wilSides(s, t, rnd() * 18); const gw = Math.min(4, (t.x1 - t.x0) / 2); wilGable(s, t.x0 + 0.3, t.x0 + 0.3 + gw, t.z0 - 0.45, t.z0 + 2.2, t.top, gw * 0.6, WIL_WHITE, wilShingle(rnd), rnd() * 18); },
};

// The streetlight: a timber post with an arm, a lantern over the road, and at its back a second
// lantern or a painted sign.
function wilLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, h = wilHash(DC.cx * 60 + x, DC.cz * 60 + z), bx = x - ux * 0.85, bz = z - uz * 0.85;
  wilBar(s, [x, 0.1, z], [x, 7.3, z], 0.26, C.pole); wilBar(s, [bx, 6.9, bz], [hx, 7.15, hz], 0.18, C.pole);
  wilLantern(s, hx, 7.15, hz, 1.15, 2);
  if (h < 0.4) wilLantern(s, bx, 4.9, bz, 1.1, h * 97);
  else { const i = h * 331, px = x - ux * 0.95, pz = z - uz * 0.95; wilPic(s, px, 4.2, pz, -uz, ux, 1.5, 1.2, i); wilPic(s, px, 4.2, pz, uz, -ux, 1.5, 1.2, i); }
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
