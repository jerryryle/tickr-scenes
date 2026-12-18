// Willow Creek's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// willow-creek-look.ts, its trim, its streetlight, its backdrop, its landmarks, its movers and its smoke.
// Every top-level name starts with "wil", "WIL" or "Wil", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityMark, CityMover, MoverPose } from "../citymovers.ts";
import { cityString, stringAcross } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { BARE, SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim, TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { C, CS } from "../palette.ts";
import { frontPt } from "../shapes.ts";

const WIL_WHITE = 0xf6f2e4, WIL_WOOD = 0x7a5232, WIL_DARK = 0x4a3422, WIL_STONE = 0xa39c8e, WIL_RED = 0xb03a2a, WIL_TEAL = 0x3a9a96, WIL_GOLD = 0xffcf3a, WIL_LIGHT = 0xffc860, WIL_GLASS = 0x8fb8cc, WIL_LEAF = 0x9cc43e;
const WIL_PAINT = [WIL_RED, WIL_TEAL, WIL_GOLD, 0x3f6fb0, WIL_WHITE, 0xe8743a], WIL_BLOOM = [0xff6f9c, WIL_GOLD, 0xf8f4ff, 0x9a62d8, 0xff8a3c];
const WIL_LAMPS = [0xffb84a, 0xff7a4a, 0xffe08a, 0x7ae0c8];
type WilP = [number, number, number];

// ---- the creek ------------------------------------------------------------------------------------
// The ten reaches as tools/willowdraft.ts WC_REACHES has them: their two ends, and their water as [m
// from the first end, its height, its width]. The script and the movers find their places by it.
export interface WilReach { a: [number, number]; b: [number, number]; water: [number, number, number][] }
export const WIL_REACHES: WilReach[] = [
  { a: [-50, -600], b: [-80, -500], water: [[14, 4.6, 8], [38, 4.6, 34], [54, 4.6, 44], [70, 4.6, 40], [90, 4.55, 20], [104.4, 4.5, 12]] },
  { a: [-80, -500], b: [-105, -400], water: [[0, 4.48, 12], [52, 4.45, 16], [103.1, 4.4, 12]] },
  { a: [-105, -400], b: [-85, -300], water: [[0, 4.38, 12], [102, 4.3, 12]] },
  { a: [-85, -300], b: [-35, -200], water: [[0, 4.28, 12], [35, 4.26, 14], [36.2, 3.36, 14], [55, 3.34, 14], [56.2, 2.44, 14], [75, 2.42, 14], [76.2, 1.52, 14], [111.8, 1.5, 12]] },
  { a: [-35, -200], b: [20, -100], water: [[0, 1.48, 11], [114.1, 1.4, 11]] },
  { a: [20, -100], b: [50, 0], water: [[0, 1.38, 12], [104.4, 1.3, 12]] },
  { a: [50, 0], b: [25, 100], water: [[0, 1.28, 12], [52, 1.25, 18], [103.1, 1.2, 12]] },
  { a: [25, 100], b: [-25, 200], water: [[0, 1.18, 12], [35, 1.17, 20], [50, 1.15, 20], [52, -1.35, 20], [58, -1.36, 22], [75, -1.37, 22], [90, -1.38, 12], [111.8, -1.4, 12]] },
  { a: [-25, 200], b: [-70, 290], water: [[0, -1.42, 12], [50, -1.44, 13], [100.6, -1.45, 13]] },
  { a: [-70, 290], b: [-65, 380], water: [[0, -1.47, 13], [90.1, -1.5, 24]] },
];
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
// What follows glows in its own colour after dark (-6) or a lamp's (-2), until `fn` is done.
function wilGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
// A three-sided bar from p to q, `w` across.
function wilBar(s: Batch, p: WilP, q: WilP, w: number, c: number) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, up = Math.abs(d[1]) > 0.9 * L ? [1, 0, 0] : [0, 1, 0];
  const a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], la = Math.hypot(...a) || 1, u = a.map((v) => v / la);
  const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const at = (o: WilP, t: number) => [0, 1, 2].map((i) => o[i] + (u[i] * Math.cos(t) + v[i] * Math.sin(t)) * w * 0.6) as WilP;
  for (let k = 0; k < 3; k++) {
    const t = k * Math.PI * 2 / 3, e = t + Math.PI * 2 / 3, m = t + Math.PI / 3, n = [0, 1, 2].map((i) => u[i] * Math.cos(m) + v[i] * Math.sin(m)) as WilP;
    s.tri(...at(p, t), ...at(p, e), ...at(q, e), c, n, true); s.tri(...at(p, t), ...at(q, e), ...at(q, t), c, n, true);
  }
}
// A light, an eight-sided bead.
function wilBead(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -6, k = 1.25) {
  wilGlow(s, () => { for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + e * r * k, z, c, [Math.cos(a + 0.785), e * 0.6, Math.sin(a + 0.785)], true); } }, tag);
}
// A three-sided spike: a blade of reed, a flower or a tuft of grass.
function wilTuft(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, a = 0, lean = 0) {
  const P = (k: number): WilP => [x + Math.cos(a + k * 2.0944) * r, y, z + Math.sin(a + k * 2.0944) * r], tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean;
  for (let k = 0; k < 3; k++) { const m = a + (k + 0.5) * 2.0944; s.tri(...P(k), ...P(k + 1), tx, y + h, tz, k ? c : shade(c, 1.12), [Math.cos(m), 0.3, Math.sin(m)], true); }
}
// A flat five-sided leaf on the water.
function wilPad(s: Batch, x: number, y: number, z: number, r: number, c: number, a: number) {
  const P = (k: number): WilP => [x + Math.cos(a + k * 1.2566) * r, y, z + Math.sin(a + k * 1.2566) * r];
  for (let k = 1; k < 4; k++) s.tri(...P(0), ...P(k), ...P(k + 1), c, [0, 1, 0], true);
}
// A pointed hull along x, its gunwale at y, `l` long and `w` wide.
function wilHull(s: Batch, x: number, y: number, z: number, l: number, w: number, d: number, c: number, rim: number) {
  const T: WilP[] = [[l * 0.5, 0.12 * d, 0], [l * 0.15, 0, w / 2], [-l * 0.36, 0, w * 0.42], [-l * 0.5, 0.05 * d, 0], [-l * 0.36, 0, -w * 0.42], [l * 0.15, 0, -w / 2]];
  const at = (p: WilP, k: number, dy: number): WilP => [x + p[0] * k, y + p[1] + dy, z + p[2] * k];
  T.forEach((p, i) => {
    const q = T[(i + 1) % 6], n: WilP = [(p[0] + q[0]) / l, 0, (p[2] + q[2]) / w];
    s.tri(...at(p, 1, 0), ...at(q, 1, 0), ...at(q, 0.7, -d), c, n, true); s.tri(...at(p, 1, 0), ...at(q, 0.7, -d), ...at(p, 0.7, -d), c, n, true);
    s.tri(...at(p, 1.06, 0.02), ...at(q, 1.06, 0.02), ...at(q, 0.84, 0.02), rim, [0, 1, 0], true); s.tri(...at(p, 1.06, 0.02), ...at(q, 0.84, 0.02), ...at(p, 0.84, 0.02), rim, [0, 1, 0], true);
    if (i > 0 && i < 5) s.tri(...at(T[0], 0.84, -0.25 * d), ...at(p, 0.84, -0.25 * d), ...at(q, 0.84, -0.25 * d), shade(WIL_WOOD, 1.2), [0, 1, 0], true);
  });
}
// A piece of the painted sheet (panel-mainstreet-willow-creek.ts), `i` from 0 to 7 for its signs, w by
// h m, its middle at (x, y, z), facing (nx, nz).
const WIL_MILL_PIC = [0, 100, 148, 52], WIL_DERBY_PIC = [148, 100, 108, 52];
function wilPic(s: Batch, x: number, y: number, z: number, nx: number, nz: number, w: number, h: number, i: number | number[], lit = true) {
  const [u, v, a, b] = typeof i === "number" ? [(i % 4) * 64, Math.floor((i % 8) / 4) * 50, 64, 50] : i;
  s.wall(x - nz * w / 2, z + nx * w / 2, x + nz * w / 2, z - nx * w / 2, y - h / 2, y + h / 2, 0xffffff, panelTile("mainstreet-willow-creek", lit ? "lit" : "still"), u / 256, a / 256, 1 - (v + b) / 152, b / 152);
}
// A lantern: a lit box under a small pitched cap, hung from (x, y, z).
function wilLantern(s: Batch, x: number, y: number, z: number, k: number, c: number) {
  const K: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = (i: number, r: number, dy: number): WilP => [x + K[i % 4][0] * r * k, y + dy * k, z + K[i % 4][1] * r * k];
  for (let i = 0; i < 4; i++) { s.quad(P(i, 0.25, -0.9), P(i + 1, 0.25, -0.9), P(i + 1, 0.25, -0.2), P(i, 0.25, -0.2), c, -6); s.tri(...P(i, 0.38, -0.22), ...P(i + 1, 0.38, -0.22), x, y + 0.1 * k, z, WIL_DARK, [K[i][0] + K[(i + 1) % 4][0], 1, K[i][1] + K[(i + 1) % 4][1]]); }
  s.quad(P(3, 0.25, -0.9), P(2, 0.25, -0.9), P(1, 0.25, -0.9), P(0, 0.25, -0.9), c, -6);
}
// A willow's crown about (x, z): two heads of leaves at `top`, rx by rz, and curtains that hang from
// their rim to `low(angle)`. One curtain in three is darker and glows after dark, as if lit from within.
const wilSnowy = (c: number) => BARE.includes(c);
function wilWeep(s: Batch, x: number, top: number, z: number, rx: number, rz: number, c: number, n: number, low: (a: number) => number, turn: number, drops: number) {
  const bare = wilSnowy(c), R = Math.min(rx, rz), y = top - R * 0.52;
  if (!bare) {
    const o = Math.max(0, rx - rz) * 0.55, e = Math.max(0, rz - rx) * 0.55;
    s.ico(x - o - 0.14 * R, y, z - e, R * 0.94, c, 0.56, turn); s.ico(x + o + 0.14 * R, y + 0.12 * R, z + e, R * 0.86, shade(c, 1.14), 0.56, turn + 1.12);
  } else { s.ico(x, y + 0.1 * R, z, R * 0.8, SNOW, 0.28, turn); for (let k = 0; k < 4; k++) { const a = turn + k * Math.PI / 2; wilBar(s, [x, y - 0.3 * R, z], [x + Math.cos(a) * rx * 0.85, y + 0.1, z + Math.sin(a) * rz * 0.85], 0.16, C.trunk); } }
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2, h = Math.sin(i * 7.3 + turn * 5), k = 0.93 + 0.07 * h, w = (bare ? 0.45 : 1.02) * Math.PI * (rx + rz) / n, cs = Math.cos(a), sn = Math.sin(a);
    const l = low(a), y1 = Math.max(l, l + (h + 1) * 0.17 * (y - l)), P = (u: number, q: number, v: number): WilP => [x + cs * rx * q - sn * u, v, z + sn * rz * q + cs * u], N: WilP = [cs, 0.45, sn];
    const glow = i % 3 === 1 && !bare, col = bare ? 0x9a8462 : glow ? shade(c, 0.62) : i % 2 ? shade(c, 0.9) : shade(c, 1.1), m = y1 + (y - y1) * 0.35;
    if (glow) s.aux.set(0, 0, -6);
    const p0 = P(-w / 2, k * 0.86, y + 0.1 * R), p1 = P(w / 2, k * 0.86, y + 0.1 * R), p2 = P(w * 0.46, k * 1.04, m), p3 = P(-w * 0.46, k * 1.04, m);
    s.tri(...p0, ...p1, ...p2, col, N, true); s.tri(...p0, ...p2, ...p3, col, N, true); s.tri(...p3, ...p2, ...P(h * w * 0.3, k * 0.98, y1), col, N, true);
    if (glow) s.aux.set(0, 0, -1);
    if (drops && i % Math.ceil(n / drops) === 0) wilBead(s, ...P(0, 1.1, m), Math.min(0.5, 0.13 * R), WIL_LAMPS[i % 4]);
  }
}
// A drift of flowers inside r.
function wilFlowers(s: Batch, x: number, y: number, z: number, rx: number, rz: number, n: number, h: number, rnd: () => number, c0: number) {
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n); wilTuft(s, x + Math.cos(a) * q * rx, y, z + Math.sin(a) * q * rz, 0.2 + rnd() * 0.12, h * (0.7 + rnd() * 0.5), i % 4 === 3 ? 0x4f9a38 : WIL_BLOOM[(c0 + (i % 5 === 1 ? 1 : 0)) % 5], rnd() * 3); }
}

// ---- trim on the stock buildings ------------------------------------------------------------------
const wilShingle = (rnd: () => number) => CS.gables[Math.floor(rnd() * CS.gables.length)];
// A gable on a front, x0 to x1 at z0, its foot at y, with its roof behind it back to z1, white boards
// along its slopes and a lantern's light under its peak.
function wilGable(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, h: number, wall: number, roof: number, pic: number) {
  const cx = (x0 + x1) / 2, w = x1 - x0, L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), z = z0 - 0.03;
  s.prism(cx, y + h / 2, (z0 + z1) / 2, z1 - z0 - 0.1, h, w - 0.1, roof, Math.PI / 2);
  s.tri(x0, y, z, x1, y, z, cx, y + h, z, wall, [0, 0, -1]);
  for (const k of [-1, 1]) s.boxR(cx + k * w / 4, y + h / 2 + 0.1, z0 - 0.1, L + 0.2, 0.26, 0.7, WIL_WHITE, 0, 0, -k * a);
  const q = Math.min(2.6, w * 0.36);
  if (pic >= 0) wilPic(s, cx, y + h * 0.36, z - 0.04, 0, -1, q * 1.28, q, pic);
  else s.quad([cx + 0.5, y + h * 0.2, z - 0.03], [cx - 0.5, y + h * 0.2, z - 0.03], [cx - 0.5, y + h * 0.2 + 1, z - 0.03], [cx + 0.5, y + h * 0.2 + 1, z - 0.03], WIL_GLASS, -2);
}
// A weathervane, a gold duck or a trout on a staff, its foot at y.
function wilVane(s: Batch, x: number, y: number, z: number, a: number) {
  const c = Math.cos(a), q = Math.sin(a), P = (u: number, v: number): WilP => [x + c * u, y + v, z + q * u];
  wilBar(s, [x, y - 0.3, z], [x, y + 1.2, z], 0.08, WIL_DARK);
  for (const f of [-1, 1]) for (const t of [[P(-0.8, 1.6), P(0.5, 1.5), P(-0.1, 1.05)], [P(0.1, 1.5), P(0.75, 1.95), P(0.5, 1.2)], [P(0.65, 1.95), P(1.1, 1.8), P(0.6, 1.68)]]) s.tri(...t[0], ...t[1], ...t[2], WIL_GOLD, [-q * f, 0, c * f]);
}
// A white open turret under a shingled cap, with a lantern in it.
function wilCupola(s: Batch, x: number, y: number, z: number, k: number, roof: number) {
  s.box(x, y + 0.3 * k, z, 1.5 * k, 0.6 * k, 1.5 * k, WIL_WHITE); wilGlow(s, () => s.box(x, y + 1.1 * k, z, k, k, k, WIL_LIGHT));
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(x + a * 0.62 * k, y + 1.1 * k, z + b * 0.62 * k, 0.2 * k, k, 0.2 * k, WIL_WHITE);
  s.cone(x, y + 2.15 * k, z, 1.2 * k, 1.1 * k, roof, 4, 0, Math.PI / 4); wilVane(s, x, y + 2.7 * k, z, x * 7 + z);
}
// Two thirds of the houses have a white porch with a lantern in it, and most of the rest a front gable.
function wilHouse(s: Batch, rnd: () => number, t: Trim) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, bays = Math.max(1, Math.round(w / BAY)), door = x1 - w * (Math.floor(bays / 2) + 0.5) / bays, k = rnd(), roof = wilShingle(rnd), D = Math.min(1.6, z0 - 0.25), y = CURB_H + 2.8;
  if (w < 4.5) return;
  if (D > 0.8 && k < 0.8) {
    s.boxR((x0 + x1) / 2, y + 0.4, z0 - D / 2, w + 0.3, 0.12, D + 0.35, roof, -0.26, 0, 0);
    s.span(x0 - 0.1, y - 0.08, z0 - D - 0.05, x1 + 0.1, y + 0.2, z0 - D + 0.1, WIL_WHITE);
    for (const x of [x0 + 0.15, door - 1.1, door + 1.1, x1 - 0.15]) if (x > x0 && x < x1) s.box(x, (y + CURB_H) / 2, z0 - D, 0.2, y - CURB_H, 0.2, WIL_WHITE);
    for (const [a, b] of [[x0 + 0.15, door - 1.1], [door + 1.1, x1 - 0.15]]) if (b - a > 0.8) { s.box((a + b) / 2, CURB_H + 0.95, z0 - D, b - a, 0.12, 0.1, WIL_WHITE); s.box((a + b) / 2, CURB_H + 0.5, z0 - D, b - a, 0.5, 0.05, WIL_WHITE); wilFlowers(s, (a + b) / 2, CURB_H + 1, z0 - D, (b - a) * 0.45, 0.12, 5, 0.5, rnd, Math.floor(k * 37)); }
    for (const x of [door - 1.1 < x0 + 0.8 ? door + 1.1 : door - 1.1, x0 + 0.6, x1 - 0.6]) wilLantern(s, x, y - 0.1, z0 - D - 0.02, 0.72, WIL_LAMPS[Math.floor(k * 53) % 3]);
  }
  if (k > 0.42) { const gw = Math.min(3.8, w * 0.5), gx = door < (x0 + x1) / 2 ? x1 - gw / 2 - 0.2 : x0 + gw / 2 + 0.2; wilGable(s, gx - gw / 2, gx + gw / 2, z0 - 0.5, z0 + 2.2, top, gw * 0.6, WIL_WHITE, roof, k > 0.9 ? Math.floor(k * 400) % 8 : -1); }
  if (k < 0.3) wilVane(s, (x0 + x1) / 2, t.high, (z0 + z1) / 2, k * 20);
}
// A round of signs, lanterns and flower baskets on a shop, and a shingled gable or a turret over it.
function wilShop(s: Batch, rnd: () => number, t: Trim, use: string, wall: number) {
  const { x0, x1, z0, z1, top } = t, w = x1 - x0, cx = (x0 + x1) / 2, k = rnd(), roof = wilShingle(rnd), y = top + 0.02, pic = Math.floor(rnd() * 8);
  if (w < 4.5) return;
  // (Lanterns hang from a timber rail along the front, over the awnings.)
  const ly = CURB_H + 3.95, n = Math.max(2, Math.round(w / 2.2));
  s.span(x0 + 0.1, ly, z0 - 0.5, x1 - 0.1, ly + 0.18, z0 - 0.3, WIL_WOOD);
  for (let i = 0; i < n; i++) { const x = x0 + w * (i + 0.5) / n; if (i % 2) { wilTuft(s, x, ly - 0.75, z0 - 0.42, 0.4, 0.5, 0x4f9a38, i); wilTuft(s, x, ly - 0.35, z0 - 0.42, 0.42, -0.6, WIL_BLOOM[(pic + i) % 5], i + 1); } else wilLantern(s, x, ly + 0.02, z0 - 0.42, 0.8, WIL_LAMPS[(pic + (i >> 1)) % 4]); }
  // A painted sign stands out from the front, to be read along the street.
  const bx = k < 0.5 ? x0 + 0.5 : x1 - 0.5, by = CURB_H + 5.15;
  if (top > 5.6) { s.box(bx, by, z0 - 1.0, 0.12, 1.5, 1.8, WIL_DARK); for (const f of [-1, 1]) wilPic(s, bx + f * 0.075, by, z0 - 1.0, f, 0, 1.72, 1.42, pic); }
  else wilPic(s, cx, top - 0.02, z0 - 0.52, 0, -1, 1.9, 1.5, pic);
  if (w <= 13 && k < 0.7) {
    const h = Math.min(5, w * 0.48);
    wilGable(s, x0 + 0.02, x1 - 0.02, z0, z1 - 0.3, y, h, k < 0.35 ? WIL_WHITE : shade(wall, 1.05), roof, (pic + 3) % 8);
    if (k < 0.2) wilCupola(s, cx, y + h - 0.6, (z0 + z1) / 2, 1.1, roof);
  } else if (w > 13) {
    const d = z1 - z0, h = Math.min(4.2, d * 0.32), gw = Math.min(9, w * 0.45);
    s.prism(cx, y + h / 2, (z0 + z1) / 2, w - 0.3, h, d - 0.3, roof, 0);
    wilGable(s, cx - gw / 2, cx + gw / 2, z0 - 0.04, (z0 + z1) / 2, y, gw * 0.5, WIL_WHITE, shade(roof, 0.9), use === "works" ? 2 : (pic + 3) % 8);
    wilCupola(s, cx, y + h - 0.5, (z0 + z1) / 2, 1.7, roof);
  } else { s.box(cx, y + 0.7, z0 + 0.1, w + 0.1, 0.25, 0.5, WIL_WHITE); wilCupola(s, cx, y, (z0 + z1) / 2, 1.8, roof); }
}
// A dock's shut doors are painted with the town's signs, and lanterns hang along the wall over them. (It
// is a recipe in the dock's own frame: a dock's tile holds too much for trim.)
function wilDock(R: Recipe, s: Batch) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const at = (a: number, n: number) => frontPt(side, a, n), [p0, p1] = [at(20, 0), at(20, -1)], nx = p1[0] - p0[0], nz = p1[1] - p0[1], lr = (i: number) => wilHash(L.look * 1e3, i);
  L.bays.forEach((b, i) => {
    const [x, z] = at(b, L.wall - 0.16), h = Math.min(H - 0.3, dw * 1.5);
    if (!used.includes(i)) wilPic(s, x, P + H / 2, z, nx, nz, h * 1.28, h, v + i);
    const [lx, lz] = at(b + dw + 0.3, L.wall - 0.75);
    if (b + dw + 0.6 < L.a1) { const [wx, wz] = at(b + dw + 0.3, L.wall); wilBar(s, [wx, P + H + 0.45, wz], [lx, P + H + 0.45, lz], 0.09, WIL_DARK); wilLantern(s, lx, P + H + 0.45, lz, 0.95, WIL_LAMPS[(v + i) % 4]); }
  });
  // Barrels and tubs of flowers on the platform's far end, and a great sign over the doors of a tall one.
  const far = Math.abs(L.bays[used[0]] - L.a0) > Math.abs(L.bays[used[0]] - L.a1) ? L.a0 + 0.8 : L.a1 - 0.8, [fx, fz] = at(far, L.wall - 0.7);
  s.cyl(fx, P + 0.45, fz, 0.5, 0.9, WIL_WOOD, 8); wilFlowers(s, fx, P + 0.85, fz, 0.5, 0.5, 7, 0.6, () => lr(7), v);
  const y = P + H + 3.4;
  if (R.top as number > y + 1.2) for (const a of [L.a0 + 3, L.a1 - 3]) { const [x, z] = at(a, L.wall - 0.1); wilPic(s, x, y, z, nx, nz, 3.3, 2.6, v + (a > 30 ? 2 : 5)); }
}
const wilHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const WIL_TRIM: Record<string, TrimDrawer> = {
  lotBuilding(r, _g, s, rnd, t) { if (r.use === "house" || r.use === "row") wilHouse(s, rnd, t); else wilShop(s, rnd, t, r.use as string, r.wall as number); },
  hillHouse(_r, _g, s, rnd, t) {
    const w = t.x1 - t.x0, k = rnd(), gw = Math.min(4, w * 0.5);
    wilGable(s, t.x0 + 0.3, t.x0 + 0.3 + gw, t.z0 - 0.45, t.z0 + 2.2, t.top, gw * 0.6, WIL_WHITE, wilShingle(rnd), k < 0.3 ? Math.floor(k * 80) % 8 : -1);
    if (k > 0.5) wilVane(s, (t.x0 + t.x1) / 2, t.high, (t.z0 + t.z1) / 2, k * 20);
  },
};

// The streetlight: a timber post with a braced arm, a lantern over the road, and at its back a second
// lantern, a basket of flowers or a painted sign.
function wilLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, h = wilHash(DC.cx * 60 + x, DC.cz * 60 + z), bx = x - ux * 0.85, bz = z - uz * 0.85;
  wilBar(s, [x, 0.1, z], [x, 7.9, z], 0.26, C.pole); wilBar(s, [bx, 7.5, bz], [hx, 7.75, hz], 0.18, C.pole); wilBar(s, [x, 6.4, z], [x + ux * 1.1, 7.6, z + uz * 1.1], 0.14, C.pole);
  wilLantern(s, hx, 7.75, hz, 1.15, 0xffe0a0);
  if (h < 0.4) wilLantern(s, bx, 4.9, bz, 1.1, WIL_LAMPS[Math.floor(h * 97) % 4]);
  else if (h < 0.6) { wilTuft(s, bx, 3.9, bz, 0.6, 0.7, 0x4f9a38, h * 9); for (let k = 0; k < 4; k++) wilTuft(s, bx + Math.cos(k * 1.6) * 0.3, 4, bz + Math.sin(k * 1.6) * 0.3, 0.28, 0.55, WIL_BLOOM[(k + Math.floor(h * 90)) % 5], k); }
  else { const i = Math.floor(h * 331) % 8, px = x - ux * 0.95, pz = z - uz * 0.95; wilPic(s, px, 4.2, pz, -uz, ux, 1.5, 1.2, i); wilPic(s, px, 4.2, pz, uz, -ux, 1.5, 1.2, i); }
  wilBar(s, [x, 4.95, z], [x - ux * 1.5, 4.95, z - uz * 1.5], 0.1, C.pole);
}

// ---- landmarks --------------------------------------------------------------------------------------
// The mill stands beside the weir in its reach's frame: -x is the creek's side, +x the road's.
export const WIL_MILL: [number, number] = [18, 152];
const WIL_MILL_YAW = wilYaw(WIL_REACHES[7]);
const wilMillWin = (fn: (x: number, y: number, z: number, w: number, d: number) => void) => {
  for (const y of [2, 6.1, 9.6]) { for (const z of [-4.9, -1.6, 1.6, 4.9]) for (const k of [-1, 1]) if (y > 3 || (k > 0 && z !== 1.6)) fn(k * 4.5, y, z, 0.2, 1.3); for (const x of [-2.4, 2.4]) for (const k of [-1, 1]) fn(x, y, k * 7, 1.3, 0.2); }
  for (const k of [-1, 1]) fn(0, 13.4, k * 7, 1.5, 0.2);
};
const wilMill: CityMark = {
  name: "mill", at: [...WIL_MILL, WIL_MILL_YAW],
  draw(b) {
    b.box(0, 0.6, 0, 9.4, 6.4, 14.4, WIL_STONE); b.box(0, 7.6, 0, 9, 7.6, 14, WIL_WHITE); b.box(0, 3.95, 0, 9.7, 0.35, 14.7, WIL_WOOD); b.box(0, 11.3, 0, 9.8, 0.35, 14.8, WIL_WOOD);
    b.prism(0, 14.6, 0, 15.2, 6.6, 10.6, 0x8a6a4a, Math.PI / 2);
    for (const k of [-1, 1]) { b.tri(-4.6, 11.4, k * 7.64, 4.6, 11.4, k * 7.64, 0, 17.2, k * 7.64, WIL_WHITE, [0, 0, k]); b.box(0, 15.9, k * 8.2, 0.4, 0.4, 2, WIL_DARK); }
    // (The hoist's gable over the road and the creek, its beam and its sack.)
    b.prism(0, 14.3, 0, 11.4, 4.4, 4.6, 0x7a5c40, 0);
    for (const k of [-1, 1]) { b.tri(k * 5.74, 12.1, -2.2, k * 5.74, 12.1, 2.2, k * 5.74, 16.2, 0, WIL_RED, [k, 0, 0]); b.box(k * 6.4, 15.2, 0, 1.6, 0.3, 0.3, WIL_DARK); }
    b.box(7, 12.2, 0, 0.08, 5.8, 0.08, WIL_DARK); b.ico(7, 9, 0, 0.75, 0xd8c08a);
    wilMillWin((x, y, z, w, d) => { b.box(x, y, z, w + 0.35, 2.1, d + 0.35, WIL_TEAL); b.box(x, y, z, w + 0.5, 1.6, d, 0x3a5a68); });
    b.box(4.75, 1.4, 1.6, 0.2, 2.8, 1.8, WIL_RED);
    b.box(0, 18.3, 0, 2.6, 1.6, 2.6, WIL_WHITE); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x, 20.2, z, 0.35, 2.6, 0.35, WIL_WHITE);
    b.cone(0, 22.8, 0, 2.3, 2.8, WIL_RED, 4, 0, Math.PI / 4); b.box(0, 20.2, 0, 1.4, 1.8, 1.4, WIL_GOLD); b.box(0, 25, 0, 0.14, 2, 0.14, WIL_DARK);
    b.box(0, 25.6, 0, 2.6, 0.7, 0.2, WIL_GOLD); b.box(1.3, 26.1, 0, 0.8, 0.8, 0.2, WIL_GOLD);
  },
  lights(b) {
    wilMillWin((x, y, z, w, d) => b.box(x, y, z, w + 0.56, 1.6, d + 0.06, 0xffc868)); b.box(0, 20.2, 0, 1.8, 1.9, 1.8, 0xffd880);
    for (const k of [-1, 1]) { b.box(k * 5, 11.05, 0, 0.16, 0.2, 14.4, 0xffb040); b.box(0, 3.7, k * 7.45, 9.4, 0.16, 0.16, 0xffb040); }
  },
};
// The great willows, 19 m tall, hung with lanterns: each one's place and size.
export const WIL_GREAT: [number, number, number][] = [];
const WIL_GREATS: [reach: number, d: number, u: number, k: number][] = [[0, 97, 17, 0.9], [2, 52, -16.5, 1], [5, 62, 16.5, 1], [8, 48, -16.5, 1]];
for (const [r, d, u, k] of WIL_GREATS) WIL_GREAT.push([...wilAt(WIL_REACHES[r], d, u), k]);
WIL_GREAT.push([-78, 512, 1.05]);   // (On an island in Willow Lake.)
const wilGreat = ([x, z, k]: [number, number, number], i: number): CityMark => ({
  name: "great willow", at: [x, z, i],
  draw(b) {
    const c = CS.city === "mainstreet-willow-creek" ? CS.trees.greens[i % 3] : WIL_LEAF;
    if (i === WIL_GREATS.length) { b.ico(0, -2.2, 0, 9, 0x5fa544, 0.3); for (let j = 0; j < 9; j++) { const a = j * 0.7; b.ico(Math.cos(a) * 8, -1.4, Math.sin(a) * 8, 1 + (j % 3) * 0.4, WIL_STONE, 0.7, j); } }
    b.cyl(0, 5 * k, 0, 0.9 * k, 12 * k, 0x6a5038, 7); for (let j = 0; j < 4; j++) wilBar(b, [0, 7 * k, 0], [Math.cos(j * 1.57) * 5 * k, 14 * k, Math.sin(j * 1.57) * 5 * k], 0.9 * k, 0x6a5038);
    wilWeep(b, 0, 19 * k, 0, 7 * k, 7 * k, c, 20, () => 1.6, i, 0); wilWeep(b, 0, 15.5 * k, 0, 5 * k, 5 * k, shade(c, 0.8), 11, () => 2.4, i + 0.5, 0);
  },
  lights(b) { for (let j = 0; j < 26; j++) { const a = j * 2.4, y = (4.2 + (j % 9) * 1.35) * k; wilBead(b, Math.cos(a) * 7.35 * k, y, Math.sin(a) * 7.35 * k, 0.42, WIL_LAMPS[j % 4], -1); } },
});
// The white church on the green at the creek's foot.
const WIL_CHURCH: [number, number, number] = [-36, 668, Math.PI];
const wilChurch: CityMark = {
  name: "steeple", at: WIL_CHURCH,
  draw(b) {
    b.box(0, 3.5, 4, 8.4, 7, 13, WIL_WHITE); b.prism(0, 9.4, 4, 13.6, 4.8, 9.6, 0x6e6254, Math.PI / 2); for (const k of [-1, 1]) b.tri(-4.2, 7, 4 + k * 6.84, 4.2, 7, 4 + k * 6.84, 0, 11.4, 4 + k * 6.84, WIL_WHITE, [0, 0, k]);
    b.box(0, 8, -3.2, 4.2, 16, 4.2, WIL_WHITE); b.box(0, 16.2, -3.2, 4.8, 0.5, 4.8, 0xd8d4c4); b.box(0, 18.8, -3.2, 3.2, 5, 3.2, WIL_WHITE); b.box(0, 21.4, -3.2, 3.8, 0.4, 3.8, 0xd8d4c4); b.cone(0, 28, -3.2, 2.5, 13, 0x5f8f8a, 8); b.ico(0, 34.6, -3.2, 0.5, WIL_GOLD);
    for (const z of [0.5, 4, 7.5]) b.box(0, 4, z, 8.6, 3.4, 1.2, 0x4a7a9a);
    for (const q of [0, 1]) { b.box(0, 18.8, -3.2, q ? 3.3 : 1.5, 3, q ? 1.5 : 3.3, 0x3a5060); b.box(0, 12.6, -3.2, q ? 4.3 : 2, 2, q ? 2 : 4.3, 0x3a5060); } b.box(0, 1.7, -5.3, 2, 3.4, 0.2, WIL_RED);
  },
  lights(b) { [0.5, 4, 7.5].forEach((z, i) => b.box(0, 4, z, 8.7, 3.2, 1.1, [0xff9a5a, 0xffd25a, 0x7ac8ff][i])); for (const q of [0, 1]) { b.box(0, 18.8, -3.2, q ? 3.36 : 1.4, 2.9, q ? 1.4 : 3.36, 0xffd488); b.box(0, 12.6, -3.2, q ? 4.36 : 1.8, 1.8, q ? 1.8 : 4.36, 0xffe6a0); } b.box(0, 21.75, -3.2, 3.5, 0.25, 3.5, 0xffc860); },
};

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
function wilSwan(b: Batch, k: number, people: boolean) {
  const W = 0xf4f2ec, N: WilP[] = [[1.1, 0.7, 0], [1.75, 1.5, 0], [1.5, 2.35, 0], [1.75, 2.95, 0]].map((p) => p.map((v) => v * k) as WilP);
  wilGlow(b, () => {
    wilHull(b, 0, 0.75 * k, 0, 3.6 * k, 1.8 * k, 0.95 * k, W, 0xffffff);
    for (let i = 0; i < 3; i++) wilBar(b, N[i], N[i + 1], (0.62 - i * 0.1) * k, W);
    b.ico(1.85 * k, 2.95 * k, 0, 0.36 * k, 0xffffff, 0.85);
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) wilBar(b, [0.7 * k, (0.7 + i * 0.28) * k, z * 0.85 * k], [(-1.3 - i * 0.25) * k, (1 + i * 0.4) * k, z * (1.05 - i * 0.1) * k], 0.36 * k, i % 2 ? 0xffffff : 0xe4e6ee);
  });
  b.cone(2.3 * k, 2.88 * k, 0, 0.17 * k, 0.6 * k, 0xf0781c, 4, 0, 0, -Math.PI / 2); for (const z of [-1, 1]) b.box(2.02 * k, 3.02 * k, z * 0.27 * k, 0.14 * k, 0.14 * k, 0.08 * k, 0x1c1814);
  if (people) [-0.4, 0.4].forEach((z, i) => { b.box(-0.25, 1.15, z, 0.45, 0.8, 0.5, [0xd84a3a, 0x2f6fb0][i]); b.ico(-0.2, 1.78, z, 0.22, [0xe0b088, 0x8a5a3c][i]); b.cone(-0.2, 2, z, 0.34, 0.22, 0xe8d08a, 6); });
}
// A rowing boat with someone at the oars and a lantern at its bow, facing +x.
function wilRow(b: Batch, c: number) {
  wilHull(b, 0, 0.45, 0, 3.8, 1.5, 0.65, c, WIL_WHITE); b.box(-0.3, 0.75, 0, 0.45, 0.75, 0.5, 0x3f6fb0); b.ico(-0.28, 1.36, 0, 0.23, 0xe0b088); b.cone(-0.28, 1.58, 0, 0.36, 0.24, 0xe8d08a, 6);
  for (const z of [-1, 1]) wilBar(b, [-0.1, 0.85, z * 0.3], [-0.6, 0.05, z * 2.1], 0.1, 0xd8b078);
  wilBar(b, [1.5, 0.45, 0], [1.6, 2, 0], 0.09, WIL_DARK); wilLantern(b, 1.75, 2.05, 0, 0.9, 0xffb84a);
}
// A paper lily with a light in it, pink by day.
function wilLily(b: Batch, c: number) {
  wilGlow(b, () => { wilPad(b, 0, 0.04, 0, 0.75, 0x3c7a34, 0); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, P = (q: number, r: number, y: number): WilP => [Math.cos(a + q) * r, y, Math.sin(a + q) * r], N: WilP = [Math.cos(a), 0.2, Math.sin(a)]; b.tri(...P(-0.5, 0.3, 0.06), ...P(0.5, 0.3, 0.06), ...P(0, 0.75, 0.62), i % 2 ? c : shade(c, 1.2), N, true); } });
  wilBead(b, 0, 0.5, 0, 0.27, 0xffe890);
}
// Down a reach at a steady pace `v` from under one bridge to under the next, u m from its middle line,
// over its drops as well. Copy i of a kind that has n of them.
function wilDrift(t: number, i: number, n: number, v: number, u: number, p: MoverPose) {
  const r = i % 10, R = WIL_REACHES[r], L = wilLen(R), s = ((t * v + (Math.floor(i / 10) + wilHash(r, n)) * L / Math.ceil(n / 10)) % L + L) % L, w = Math.sin(t * 0.21 + i * 2.1) * 0.5;
  const d = r ? s : 20 + s * (L - 20) / L, [y, half] = wilWater(R, d), k = Math.max(-half + 1.6, Math.min(half - 1.6, u * half + w)), dy = wilWater(R, d + 0.4)[0] - wilWater(R, d - 0.4)[0];
  [p.x, p.z] = wilAt(R, d, k); p.y = y + Math.sin(t * 1.7 + i) * 0.05; p.pitch = Math.max(-0.9, dy); p.yaw = wilYaw(R) - Math.PI / 2 + Math.sin(t * 0.33 + i) * 0.35;
  if (r === 0) p.scale = Math.min(1, s / 4);
}
// Round a long loop on level water between d0 and d1 of a reach, r m either side of u.
const WIL_LOOPS: [reach: number, d0: number, d1: number, u: number, r: number][] = [[0, 42, 76, 8, 5], [0, 42, 76, -9, 5], [1, 18, 84, 0, 2.6], [2, 16, 84, 0, 2.2], [4, 14, 48, 0, 2.2], [5, 16, 88, 0, 2.2], [6, 16, 86, 0, 2.8], [8, 16, 84, 0, 2.2], [9, 16, 74, 0, 3], [7, 14, 36, 0, 2.6], [7, 62, 78, 0, 5], [4, 68, 100, 0, 2.2]];
const WIL_LAKE: [number, number][] = [[-40, 430], [-25, 520], [-60, 545], [-55, 470]];
function wilLoop(t: number, i: number, v: number, p: MoverPose) {
  if (i >= WIL_LOOPS.length) { const [x, z] = WIL_LAKE[i - WIL_LOOPS.length], a = t * v / 13 + i; p.x = x + Math.cos(a) * 13; p.z = z + Math.sin(a) * 13; p.yaw = -a - Math.PI / 2; p.y = -1.5; return; }
  const [r, d0, d1, u, q] = WIL_LOOPS[i], R = WIL_REACHES[r], A = d1 - d0 - 2 * q, per = 2 * A + 2 * Math.PI * q, s = (t * v + i * 31) % per, yaw = wilYaw(R) - Math.PI / 2;
  let d: number, k: number, h: number;
  if (s < A) { d = d0 + q + s; k = u + q; h = 0; }
  else if (s < A + Math.PI * q) { const a = (s - A) / q; d = d1 - q + Math.sin(a) * q; k = u + Math.cos(a) * q; h = -a; }
  else if (s < 2 * A + Math.PI * q) { d = d1 - q - (s - A - Math.PI * q); k = u - q; h = Math.PI; }
  else { const a = (s - 2 * A - Math.PI * q) / q; d = d0 + q - Math.sin(a) * q; k = u - Math.cos(a) * q; h = Math.PI - a; }
  [p.x, p.z] = wilAt(R, d, k); p.y = wilWater(R, d)[0]; p.yaw = yaw + h; p.roll = Math.sin(t * 0.9 + i) * 0.03;
}
// A heron in flight, its wings up or half down.
function wilHeron(b: Batch, up: number) {
  wilBar(b, [-0.9, 0, 0], [0.9, 0.05, 0], 0.4, 0xf4f4f0); wilBar(b, [0.9, 0.05, 0], [1.9, 0.25, 0], 0.16, 0xf4f4f0); wilBar(b, [1.9, 0.25, 0], [2.6, 0.2, 0], 0.12, 0xf0a030); wilBar(b, [-0.9, 0, 0], [-2.1, -0.05, 0], 0.1, 0x3a3a40);
  for (const z of [-1, 1]) for (const f of [-1, 1]) { b.tri(0.6, 0.1, z * 0.1, -0.6, 0.1, z * 0.1, 0.1, 0.1 + up, z * 1.6, 0xffffff, [0, f, 0]); b.tri(0.1, 0.1 + up, z * 1.6, -0.6, 0.1, z * 0.1, -0.7, 0.1 + up * 0.5, z * 2.9, 0xb8c4d0, [0, f, 0]); }
}
const WIL_FLOCK: [number, number][] = [[0, 0], [-4, 4], [-4, -4], [-8, 8], [-8, -8]], WIL_FLIGHTS = 9;
const wilFly = (wing: number): CityMover["pose"] => (t, i, p) => {
  const f = Math.floor(i / 5), [dx, dz] = WIL_FLOCK[i % 5], R = 95 + f * 4, a = (t * 8 / R + f * 2.1) * (f % 2 ? 1 : -1), g = f % 2 ? -1 : 1, beat = Math.sin(t * 5 + i * 0.9);
  const cx = -420 + (f % 3) * 420, cz = -400 + Math.floor(f / 3) * 400, h = -a + g * Math.PI / 2, c = Math.cos(h), s = Math.sin(h);
  p.x = cx + Math.cos(a) * R + c * dx + s * dz; p.z = cz + Math.sin(a) * R - s * dx + c * dz; p.y = 33 + f % 4 * 3 + beat * 0.25; p.yaw = h; p.show = (beat > 0) === (wing > 0);
};
// The mill wheel, 8.6 m across, turning about its own z.
function wilWheel(b: Batch) {
  const R = 4.3, n = 12;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, e = a + Math.PI * 2 / n, c = Math.cos(a), q = Math.sin(a);
    b.boxR(c * (R - 0.45), q * (R - 0.45), 0, 1.1, 0.16, 1.9, i % 2 ? 0x8a6038 : 0x6a4628, 0, 0, a);
    for (const z of [-1, 1]) { wilBar(b, [c * R, q * R, z], [Math.cos(e) * R, Math.sin(e) * R, z], 0.34, WIL_WOOD); wilBar(b, [Math.cos(a) * (R - 1), Math.sin(a) * (R - 1), z], [Math.cos(e) * (R - 1), Math.sin(e) * (R - 1), z], 0.2, WIL_WOOD); if (i % 2) wilBar(b, [0, 0, z], [c * R, q * R, z], 0.26, 0x9a6c40); }
    if (i % 3 === 0) wilBead(b, c * (R + 0.1), q * (R + 0.1), 1.2, 0.26, WIL_LIGHT);
  }
  b.cyl(0, 0, 0, 0.45, 3.4, WIL_DARK, 8, Math.PI / 2);
}
const WIL_AXLE = wilAt(WIL_REACHES[7], 55.9, 11.9);
// A cloud of specks over the banks: yellow butterflies by day and fireflies after dark.
function wilSpecks(b: Batch) { for (let i = 0; i < 12; i++) wilBead(b, (wilHash(i, 1) - 0.5) * 13, wilHash(i, 2) * 3.4, (wilHash(i, 3) - 0.5) * 8, 0.13, 0xe8ff5a, -6, 0.8); }
// Paper lanterns let go from the banks, in sevens.
function wilSkyLamps(b: Batch) { for (let i = 0; i < 7; i++) { const x = (wilHash(i, 5) - 0.5) * 22, y = i * 3.4, z = (wilHash(i, 6) - 0.5) * 18, c = WIL_LAMPS[i % 3]; wilGlow(b, () => { b.cyl(x, y, z, 0.72, 1.5, c, 6); b.cone(x, y + 0.98, z, 0.72, 0.46, shade(c, 1.1), 6); }); } }

export const WIL_DRESS: CityDress = {
  markReach: 620,
  marks: () => [wilMill, wilChurch, ...WIL_GREAT.map(wilGreat)],
  movers: () => [
    { draw: wilWheel, reach: 260, pose(t, _i, p) { [p.x, p.z] = WIL_AXLE; p.y = 2; p.yaw = WIL_MILL_YAW - Math.PI / 2; p.pitch = t * 1.6 / 4.3; } },
    { n: 8, draw: (b) => wilSwan(b, 1, true), pose: (t, i, p) => wilLoop(t, [0, 2, 5, 7, 12, 14, 11, 10][i], 1.1, p) },
    { n: 8, draw: (b) => wilRow(b, WIL_RED), pose: (t, i, p) => wilLoop(t, [1, 3, 6, 8, 13, 15, 4, 9][i], 0.8, p) },
    { n: 50, reach: 150, draw: (b) => wilDuck(b, 1), pose: (t, i, p) => wilDrift(t, i, 50, 1.6, (wilHash(i, 8) - 0.5) * 1.1, p) },
    { n: 30, reach: 150, draw: (b) => wilLily(b, 0xff86b4), pose: (t, i, p) => wilDrift(t, i, 30, 0.7, i % 2 ? 0.62 : -0.62, p) },
    { n: 20, reach: 150, draw: (b) => wilLily(b, 0xffa858), pose: (t, i, p) => wilDrift(t, i, 20, 0.75, i % 2 ? -0.4 : 0.4, p) },
    // The great duck on Willow Lake, 11 m tall.
    { reach: 420, draw: (b) => wilDuck(b, 7.5), pose(t, _i, p) { p.x = -42; p.z = 488; p.y = -2.4 + Math.sin(t * 0.8) * 0.25; p.yaw = 1.2 + t * 0.06; p.roll = Math.sin(t * 0.7) * 0.04; } },
    { n: 45, reach: 300, draw: (b) => wilHeron(b, 0.8), pose: wilFly(1) }, { n: 45, reach: 300, draw: (b) => wilHeron(b, -0.5), pose: wilFly(-1) },
    { n: 20, reach: 90, draw: wilSpecks, pose(t, i, p) { const R = WIL_REACHES[i >> 1], L = wilLen(R), d = L * (i % 2 ? 0.28 : 0.72) + Math.sin(t * 0.13 + i) * 6, half = wilWater(R, d)[1]; [p.x, p.z] = wilAt(R, d, (i % 2 ? 1 : -1) * (half + 5)); p.y = wilWater(R, d)[0] + 2 + Math.sin(t * 0.5 + i) * 0.5; p.yaw = Math.sin(t * 0.17 + i) * 1.5; } },
    { n: 10, reach: 320, draw: wilSkyLamps, pose(t, i, p) { const u = ((t / 90 + wilHash(i, 9)) % 1 + 1) % 1; [p.x, p.z] = wilAt(WIL_REACHES[i], 50, 0); p.x += u * 24; p.z -= u * 10; p.y = 8 + u * 46; p.scale = Math.max(0.01, Math.min(1, u * 8, (1 - u) * 8)); p.yaw = u * 1.4; } },
  ],
  smoke: () => [...[-7, 0, 6].map((u) => { const [x, z] = wilAt(WIL_REACHES[7], 53.5, u); return { x, y: -1.2, z, size: 0.5, c: 0xf0f6fa, kind: "spray" as const }; }), ...[36.8, 56.8, 76.8].map((d) => { const [x, z] = wilAt(WIL_REACHES[3], d, 2); return { x, y: wilWater(WIL_REACHES[3], d)[0] + 0.1, z, size: 0.36, c: 0xf0f6fa, kind: "spray" as const }; })],
  // Round hills in two greens and three white steeples.
  backdrop(b, B) {
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2 + B.rnd() * 0.06, [x, z] = B.at(a, B.R + B.rnd() * 200), r = 90 + B.rnd() * 110; b.ico(x, -r * 0.32, z, r, B.haze(i % 2 ? 0x5f8f4e : 0x7ba868, 0.36), 0.56); }
    for (const a of [0.7, 2.9, 4.6]) { const [x, z] = B.at(a, B.R - 70); b.box(x, 16, z, 12, 32, 12, B.haze(WIL_WHITE, 0.25)); b.cone(x, 47, z, 9, 34, B.haze(0x5f7f7a, 0.25), 6); }
  },
  draws: {
    wilDock: (r, _g, s) => wilDock(r, s),
    wilTree(r, g, s, rnd) {
      const n = r.n as number, sg = Math.sign(n), out = r.out as number, h = r.h as number, G = CS.trees.greens, c = G[(r.g as number) % Math.min(3, G.length)], q = rnd() * 3, rz = (out + 1.5) / 2, z = n + sg * (out - 1.5) / 2, rx = r.r as number;
      pavementObstacle(0, n, 0.4, PK.tree);
      g.box(0, CURB_H + 0.0125, n, 1.4, 0.025, 1.4, 0x5a4a38);
      s.tubeSeg(0, CURB_H + 2.6, n, 0.24, 5.2, C.trunk, 5, 0, 0, q); wilBar(s, [0, 4.8, n], [0, h - 1.2, z], 0.4, C.trunk);
      wilFlowers(s, 0, CURB_H, n, 0.6, 0.6, 4, 0.45, rnd, r.g as number);
      // (Towards the road the curtains end over the trucks' roofs, and towards the houses over people's heads.)
      wilWeep(s, 0, h, z, rx, rz, c, 13, (a) => (Math.sin(a) * sg < 0.25 ? 5.7 : 3.1), q, r.lit ? 4 : 0);
      overhead(-rx, n - sg * 1.6, rx, n - sg * 0.4);
    },
    wilWillow(r, _g, s, rnd) {
      const R = r.r as number, h = r.h as number, c = CS.trees.greens[(r.g as number) % 3], q = rnd() * 3;
      s.tubeSeg(0, h * 0.3, 0, 0.14 * R, h * 0.75, C.trunk, 6, 0, 0, q);
      wilWeep(s, 0, h, 0, R, R, c, Math.round(8 + R * 2), () => 0.9, q, r.lit ? 6 : 0);
      if (r.lit) DC.lampSites.push(0, 4.5, 0);
    },
    wilEdge(r, _g, s, rnd) {
      const L = r.len as number, w0 = r.w0 as number, w1 = r.w1 as number, y = r.y as number, n = Math.round(L / 1.5), snow = wilSnowy(CS.trees.greens[0]), reed = snow ? [0xb09a68, 0xc8b484] : [0x6f9a34, 0x8fb840];
      for (const k of r.side ? [1] : [-1, 1]) for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + rnd()) * L / n, w = w0 + (w1 - w0) * (z / L + 0.5), p = rnd(), x = k * (w + 0.2 + rnd() * 0.5);
        if (p < 0.26) { const q = 0.5 + rnd() * 0.5; s.ico(k * (w + 0.5), y + 0.1, z, q, shade(snow ? SNOW : WIL_STONE, 0.85 + rnd() * 0.3), 0.7, rnd() * 3); }
        for (let j = 0; j < 2; j++) wilTuft(s, x + (rnd() - 0.3) * k * 1.5, y - 0.1, z + (rnd() - 0.5) * 1.2, 0.42, 1 + rnd() * 1, reed[j], rnd() * 3, 0.3);
        if (p > 0.8 && !snow) wilFlowers(s, x + k * 1.3, y + 0.25, z, 0.7, 0.9, 5, 0.9, rnd, p > 0.9 ? 1 : 3);
        else if (p > 0.55 && !snow) { const px = k * (w - 1.1 - rnd() * 0.9); wilPad(s, px, y + 0.05, z, 0.55, 0x4a9a3c, rnd() * 3); wilPad(s, px - k * 0.8, y + 0.06, z + 0.8, 0.42, 0x5fae44, rnd() * 3); if (p > 0.68) wilGlow(s, () => wilTuft(s, px, y + 0.08, z, 0.32, 0.4, 0xffa8cc)); }
      }
    },
    wilFoot(r, _g, s) {
      const a = r.a as number, b = r.b as number, ya = r.ya as number, yb = r.yb as number, n = 8, P = (i: number, z: number, dy: number): WilP => [a + (b - a) * i / n, ya + (yb - ya) * i / n + 1.7 * Math.sin(i / n * Math.PI) + dy, z];
      for (let i = 0; i < n; i++) {
        s.quad(P(i, 1, 0.12), P(i + 1, 1, 0.12), P(i + 1, -1, 0.12), P(i, -1, 0.12), i % 2 ? 0xb08a58 : 0x9a7648, -1);
        for (const k of [-1, 1]) {
          const F = (d0: number, d1: number, c: number, tag: number, e: number) => { const q = [P(i, k * e, d0), P(i + 1, k * e, d0), P(i + 1, k * e, d1), P(i, k * e, d1)]; if (k < 0) q.reverse(); s.quad(q[0], q[1], q[2], q[3], c, tag); };
          F(-0.45, 0.14, WIL_WHITE, -1, 1.02); F(-0.1, 0.06, WIL_LIGHT, -6, 1.05);
          wilBar(s, P(i, k, 1.1), P(i + 1, k, 1.1), 0.16, WIL_WHITE); wilBar(s, P(i, k, 0.1), P(i, k, 1.1), 0.12, WIL_WHITE); wilBar(s, P(i, k, 0.2), P(i + 1, k, 1.05), 0.09, WIL_WHITE);
        }
      }
      for (const i of [0, n]) for (const k of [-1, 1]) { wilBar(s, P(i, k * 1.1, -0.6), P(i, k * 1.1, 2.7), 0.22, WIL_WHITE); wilLantern(s, P(i, 0, 0)[0], P(i, 0, 0)[1] + 3.2, k * 1.1, 0.95, WIL_LAMPS[(i + k + 1) % 3]); }
      for (const k of [-1, 1]) cityString(s, ...P(0, k * 1.1, 2.6), ...P(n, k * 1.1, 2.6), { hang: "bulb", colors: WIL_LAMPS, every: 1.5, size: 0.4, sag: -1.1 });
      DC.lampSites.push(a, ya + 5, 0, b, yb + 5, 0);
    },
    wilPost(r, _g, s) { wilBar(s, [0, -0.2, 0], [0, 3.4, 0], 0.18, WIL_WOOD); wilBar(s, [0, 3.3, 0], [0.8, 3.5, 0], 0.13, WIL_WOOD); wilLantern(s, 0.75, 3.45, 0, 1.2, WIL_LAMPS[r.c as number % 4]); DC.lampSites.push(0.7, 4, 0); },
    wilRail(r, _g, s) {
      const a0 = r.a0 as number, a1 = r.a1 as number, H = r.half as number, st = !!r.stone, c = st ? WIL_STONE : WIL_WHITE, L = a1 - a0, m = (a0 + a1) / 2, n = Math.round(L / 3);
      for (const k of [-1, 1]) {
        const z = k * (H + 0.28);
        if (st) { s.box(m, 0.5, z, L, 1.3, 0.4, c); s.box(m, 1.2, z, L + 0.2, 0.16, 0.56, shade(c, 1.18)); }
        else { s.box(m, 1.15, z, L, 0.16, 0.2, c); s.box(m, 0.65, z, L, 0.12, 0.12, c); s.box(m, 0, z, L, 0.5, 0.36, WIL_WOOD); for (let i = 0; i <= n; i++) s.box(a0 + L * i / n, 0.6, z, 0.2, 1.2, 0.24, c); }
        // (The bridge's own face over the water, with a row of lights along it.)
        s.box(m, -0.55, z + k * 0.06, L, 0.9, 0.3, st ? shade(c, 0.85) : WIL_WOOD);
        for (let i = 0; i < n; i++) { const x = a0 + L * (i + 0.5) / n, q = [[x - 0.22 * k, -0.2, z + k * 0.23], [x + 0.22 * k, -0.2, z + k * 0.23], [x + 0.22 * k, 0.12, z + k * 0.23], [x - 0.22 * k, 0.12, z + k * 0.23]]; s.quad(q[0], q[1], q[2], q[3], WIL_LAMPS[i % 3], -6); }
        for (const u of [0.02, 0.35, 0.65, 0.98]) { const x = a0 + L * u; if (st) s.box(x, 0.9, z, 0.7, 2, 0.7, shade(c, 1.1)); wilBar(s, [x, 1, z], [x, 3, z], 0.16, WIL_DARK); wilLantern(s, x, 3.75, z, 1.2, WIL_LAMPS[Math.round(u * 10) % 3]); }
        for (let i = 0; i < 3; i++) wilFlowers(s, a0 + L * (i + 0.5) / 3, 1.25, z, 1.2, 0.12, 6, 0.5, () => 0.5, i + (st ? 2 : 0));
      }
    },
    wilCover(r, _g, s) {
      const L = r.len as number, H = r.half as number, c = r.c as number, n = Math.round(L / 4), e = 6.9, top = 10.2, roof = CS.gables[0], sl = Math.hypot(H + 0.7, top - e), a = Math.atan2(top - e, H + 0.7);
      for (const k of [-1, 1]) {
        const z = k * H;
        s.box(0, 5.35, z, L, 3.1, 0.2, c); s.box(0, 0.5, z, L, 1.3, 0.2, c); s.box(0, 1.2, z, L + 0.1, 0.18, 0.34, WIL_WHITE); s.box(0, 3.75, z, L + 0.1, 0.22, 0.34, WIL_WHITE);
        for (let i = 0; i <= n; i++) { const x = -L / 2 + L * i / n; s.box(x, 3.4, z, 0.35, 7, 0.38, WIL_WHITE); if (i < n) { wilBar(s, [x, 1.2, z], [x + L / n, 3.7, z], 0.2, WIL_WHITE); wilPicWin(s, x + L / n / 2, 5.4, z + k * 0.13, k); } }
        s.boxR(0, (e + top) / 2 + 0.1, k * (H + 0.7) / 2, L + 1.2, 0.22, sl + 0.1, roof, k * a, 0, 0);
        for (let i = 0; i < 4; i++) s.boxR(0, e + (top - e) * (i + 0.5) / 4 + 0.22, k * (H + 0.7) * (1 - (i + 0.5) / 4), L + 1.2, 0.05, 0.18, shade(roof, i % 2 ? 1.25 : 0.75), k * a, 0, 0);
        // (The gable over each end, its boards and its painted sign, and bulbs along its eaves.)
        const x = k * L / 2;
        for (const f of [-1, 1]) s.tri(x + f * 0.1, 6.5, -H, x + f * 0.1, 6.5, H, x + f * 0.1, top - 0.1, 0, c, [f, 0, 0]);
        s.box(x, 6.45, 0, 0.5, 0.34, 2 * H, WIL_WHITE); wilPic(s, x + k * 0.16, 8.05, 0, k, 0, 3, 2.3, c === WIL_RED ? 1 : 0);
        for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12 * 2 - 1; wilBead(s, x + k * 0.6, top - Math.abs(u) * (top - e) - 0.15, u * (H + 0.6), 0.2, WIL_LAMPS[i % 3]); }
      }
      for (let i = 1; i < n; i += 2) { const x = -L / 2 + L * i / n; s.box(x, 6.6, 0, 0.3, 0.3, 2 * H, WIL_WOOD); for (const z of [-3, 3]) wilLantern(s, x, 6.6, z, 0.9, WIL_LIGHT); }
      DC.lampSites.push(-L / 4, 7.2, 0, L / 4, 7.2, 0);
      overhead(-L / 2 - 0.7, -H - 0.8, L / 2 + 0.7, H + 0.8);
    },
    wilBoat(r, _g, s, rnd) {
      const c = r.c as number, y = CURB_H;
      pavementObstacle(-0.6, 0, 0.6); pavementObstacle(0.6, 0, 0.6);
      for (const x of [-0.7, 0.6]) s.box(x, y + 0.15, 0, 0.16, 0.3, 0.8, WIL_DARK);
      wilHull(s, 0, y + 0.95, 0, 2.5, 1.1, 0.7, WIL_PAINT[c % 6], c % 6 === 4 ? WIL_TEAL : WIL_WHITE); wilFlowers(s, -0.1, y + 0.85, 0, 0.95, 0.42, 14, 0.75, rnd, c);
      wilBar(s, [1.05, y + 0.9, 0], [1.05, y + 2.3, 0], 0.09, WIL_DARK); wilLantern(s, 1.05, y + 2.7, 0, 0.75, WIL_LAMPS[c % 4]);
    },
    wilString(r, _g, s) {
      const half = r.half as number;
      stringAcross(s, half, 7.6, C.pole, r.kind ? { hang: ["pennant", "pennant", "bulb"], colors: [WIL_GOLD, WIL_WHITE, WIL_LIGHT, WIL_TEAL, WIL_GOLD, WIL_LIGHT], every: 0.95, sag: 0.5, size: 0.75 } : { hang: ["lantern", "bulb"], colors: [0xffb84a, 0xffe08a, 0xff7a4a, 0xffe08a, 0x7ae0c8, 0xffe08a], every: 1.15, sag: 0.45, size: 0.8 });
    },
    wilMill(_r, _g, s, rnd) {
      // (In the mill's own frame. The trough runs from over the lip to the top of the wheel.)
      for (const k of [-1, 1]) wilPic(s, k * 4.62, 7.75, k > 0 ? -3.2 : 0, k, 0, k > 0 ? 6.2 : 7, 2.2, WIL_MILL_PIC);
      wilBar(s, [-5.8, 1.4, -8], [-5.8, 1.4, -1.5], 0.5, WIL_WOOD); s.box(-6.9, -1.2, 2.2, 0.5, 4.4, 1, WIL_STONE); s.box(-4.9, -1.5, 6.3, 0.8, 4, 12, WIL_STONE);
      for (const [x, z] of [[5.3, -4.6], [5.6, 4.4], [5.2, 5.6]]) { s.cyl(x, 0.65, z, 0.5, 1, WIL_WOOD, 8); wilFlowers(s, x, 1.1, z, 0.45, 0.45, 6, 0.5, rnd, Math.floor(z)); }
      s.cyl(5.3, 0.95, -2, 0.85, 0.3, WIL_STONE, 10, 0, 1.35); for (let i = 0; i < 3; i++) s.ico(5.5, 0.5 + (i === 2 ? 0.6 : 0), 2.9 + (i % 2) * 0.8, 0.5, 0xd8c08a, 0.8, i);
      for (const z of [-6.4, 0, 6.4]) wilLantern(s, 5, 3.9, z, 1.2, WIL_LAMPS[0]); for (const z of [-5, 6.5]) wilLantern(s, -5.1, 3.9, z, 1.3, WIL_LAMPS[1]);
      DC.lampSites.push(-6, 4, 0, 6, 5, 0);
    },
    wilGate(r, _g, s) {
      const H = r.half as number, y = r.y as number;
      for (const k of [-1, 1]) { for (const z of [-0.5, 0.5]) s.box(k * H, y + 2.4, z, 0.3, 6.6, 0.3, WIL_WHITE); s.box(k * H, y + 5.8, 0, 0.6, 0.3, 1.6, WIL_RED); wilLantern(s, k * H, y + 7, 0, 1.3, WIL_LAMPS[1]); wilPic(s, 0, y + 5.3, k * 0.22, 0, k, 7.4, 3.4, WIL_DERBY_PIC); }
      s.box(0, y + 5.3, 0, 7.8, 3.8, 0.3, WIL_WOOD); s.box(0, y + 5.5, 0, 2 * H, 0.3, 0.4, WIL_WHITE);
      for (const z of [-0.6, 0.6]) cityString(s, -H, y + 5.6, z, H, y + 5.6, z, { hang: ["pennant", "bulb"], colors: [WIL_GOLD, WIL_LIGHT, WIL_TEAL, WIL_LIGHT], every: 0.8, sag: 3.6, size: 0.6 });
    },
    wilJetty(r, _g, s) {
      // (It runs out over the water along +z from the bank.)
      const y = r.y as number, c = r.c as number;
      s.box(0, y + 0.55, 1.4, 1.8, 0.16, 5.4, 0xa8845a); for (const x of [-0.8, 0.8]) for (const z of [0.4, 2.2, 3.9]) wilBar(s, [x, y - 0.7, z], [x, y + 1.2, z], 0.2, WIL_DARK);
      s.box(0.2, y + 1.1, 3.5, 0.5, 0.75, 0.4, WIL_PAINT[c % 6]); s.box(0.2, y + 0.8, 3.8, 0.45, 0.25, 0.7, 0x3a4a6a); s.ico(0.2, y + 1.72, 3.5, 0.24, [0xe0b088, 0x8a5a3c][c % 2]); s.cone(0.2, y + 1.95, 3.5, 0.4, 0.26, 0xe8d08a, 6);
      wilBar(s, [0.2, y + 1.2, 3.8], [0.4, y + 3, 6.2], 0.06, WIL_DARK); wilBar(s, [0.4, y + 3, 6.2], [0.4, y, 6.4], 0.025, 0xe8e8e0);
      wilHull(s, 1.9, y + 0.45, 2.4, 3.2, 1.3, 0.6, WIL_PAINT[(c + 2) % 6], WIL_WHITE); wilBar(s, [-0.8, y + 0.6, 4], [-0.8, y + 2.7, 4], 0.14, WIL_DARK); wilLantern(s, -0.8, y + 3.2, 4, 1.1, WIL_LAMPS[c % 4]); DC.lampSites.push(-0.8, y + 4, 4);
    },
    wilPicnic(r, _g, s) {
      const c = r.c as number, A = WIL_PAINT[c % 6], B = c % 6 === 4 ? WIL_TEAL : WIL_WHITE;
      s.box(0.6, 0.06, 0.3, 2.6, 0.06, 2, B, 0.3); s.box(0.6, 0.07, 0.3, 0.7, 0.07, 2.02, A, 0.3); wilBar(s, [0, 0, 0], [0.2, 2.6, 0], 0.1, WIL_WHITE);
      for (let i = 0; i < 8; i++) { const P = (k: number): WilP => [0.2 + Math.cos(k * 0.785) * 1.7, 2.05, Math.sin(k * 0.785) * 1.7]; s.tri(...P(i), ...P(i + 1), 0.2, 2.75, 0, i % 2 ? A : B, [Math.cos((i + 0.5) * 0.785), 1, Math.sin((i + 0.5) * 0.785)]); }
      [[1.2, 0.9], [1.3, -0.3]].forEach(([x, z], i) => { s.box(x, 0.45, z, 0.5, 0.7, 0.5, WIL_PAINT[(c + i + 1) % 6]); s.ico(x, 1, z, 0.23, [0xe0b088, 0x8a5a3c][(c + i) % 2]); }); s.box(0.2, 0.3, 0.8, 0.5, 0.35, 0.4, 0xb08a4a);
      wilLantern(s, 0.9, 2, 0, 0.6, WIL_LIGHT);
    },
    wilGazebo(r, _g, s) {
      const R = 2.5, c = WIL_PAINT[r.c as number % 6], P = (i: number, q: number, y: number): WilP => [Math.cos(i * Math.PI / 3) * q, y, Math.sin(i * Math.PI / 3) * q];
      s.cyl(0, 0.2, 0, R + 0.3, 0.7, WIL_STONE, 6, 0, 0, Math.PI / 6);
      for (let i = 0; i < 6; i++) {
        const n = P(i + 0.5, 1, 0.7) as WilP;
        wilBar(s, P(i, R, 0.5), P(i, R, 3.4), 0.2, WIL_WHITE); wilBar(s, P(i, R, 3.3), P(i + 1, R, 3.3), 0.26, WIL_WHITE); s.tri(...P(i, R + 0.5, 3.3), ...P(i + 1, R + 0.5, 3.3), 0, 5.2, 0, i % 2 ? c : shade(c, 0.85), n);
        if (i) { wilBar(s, P(i, R, 1.4), P(i + 1, R, 1.4), 0.14, WIL_WHITE); wilBar(s, P(i, R, 0.6), P(i + 1, R, 1.4), 0.1, WIL_WHITE); } wilBead(s, ...P(i + 0.5, R, 2.95), 0.22, WIL_LAMPS[i % 3]);
      }
      wilLantern(s, 0, 4, 0, 1.5, WIL_LIGHT); wilVane(s, 0, 5.1, 0, 1); DC.lampSites.push(0, 5, 0);
    },
    wilBed(r, _g, s, rnd) { const R = r.r as number; wilFlowers(s, 0, 0.03, 0, R, R * 0.6, Math.round(R * 14), 0.75, rnd, r.c as number); },
    wilTent(r, _g, s, rnd) {
      const c = WIL_PAINT[r.c as number % 4], y = CURB_H;
      s.box(0, y + 0.5, 0.1, 2.9, 1, 1, WIL_WOOD); for (let i = 0; i < 8; i++) s.ico(-1.2 + i * 0.35, y + 1.1, 0.05 + (i % 2) * 0.2, 0.2, [0xe23c3c, 0xffa83a, 0x7ab83a, 0xffe04a][i % 4]);
      for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.9]) wilBar(s, [x, y, z], [x, y + 2.5, z], 0.12, WIL_WHITE);
      for (let i = 0; i < 6; i++) s.boxR(-1.5 + i * 0.6, y + 2.7, 0, 0.6, 0.08, 2.4, i % 2 ? WIL_WHITE : c, -0.2, 0, 0);
      for (const x of [-1.2, 0, 1.2]) wilLantern(s, x, y + 2.45, -1, 0.65, WIL_LAMPS[(x + 2) & 3]); wilPic(s, 0, y + 0.5, -0.43, 0, -1, 1.15, 0.9, Math.floor(rnd() * 8));
    },
    // The boathouse, over the water on posts: its doors face -z, onto the lake.
    wilShed(_r, _g, s) {
      s.box(0, 0.5, 3, 9, 0.5, 14, WIL_WOOD); for (const x of [-4, 0, 4]) for (const z of [-3.6, 0]) s.box(x, -1, z, 0.4, 3.2, 0.4, WIL_DARK);
      s.box(0, 3, 4, 8, 4.6, 10, WIL_WHITE); s.prism(0, 7, 4, 11.2, 3.6, 9.4, WIL_TEAL, Math.PI / 2); for (const k of [-1, 1]) s.tri(-4, 5.3, 4 + k * 5.64, 4, 5.3, 4 + k * 5.64, 0, 8.4, 4 + k * 5.64, WIL_WHITE, [0, 0, k]);
      for (const x of [-2, 2]) { s.box(x, 2.3, -1.04, 3, 3, 0.1, WIL_TEAL); s.quad([x + 1.2, 0.9, -1.12], [x - 1.2, 0.9, -1.12], [x - 1.2, 3.5, -1.12], [x + 1.2, 3.5, -1.12], 0xd89a4a, -5); }
      for (const k of [-1, 1]) { wilPic(s, 0, 6.2, 4 + k * 5.7, 0, k, 3, 2.3, 5); for (const z of [1.5, 4, 6.5]) s.quad([k * 4.04, 2.4, z + k * 0.6], [k * 4.04, 2.4, z - k * 0.6], [k * 4.04, 4, z - k * 0.6], [k * 4.04, 4, z + k * 0.6], WIL_GLASS, -2); wilLantern(s, k * 4.2, 4.6, -1.3, 1.3, WIL_LAMPS[0]); }
      for (let i = 0; i < 10; i++) { const u = (i + 0.5) / 5 - 1; wilBead(s, u * 4.5, 8.5 - Math.abs(u) * 3.4, -1.75, 0.2, WIL_LAMPS[i % 3]); }
      wilCupola(s, 0, 8.2, 4, 1.2, WIL_RED);
    },
  },
  trim: WIL_TRIM,
  lamp: wilLamp,
};
// A lit window in a covered bridge's boards.
function wilPicWin(s: Batch, x: number, y: number, z: number, k: number) { s.quad([x - k * 0.55, y - 0.5, z], [x + k * 0.55, y - 0.5, z], [x + k * 0.55, y + 0.5, z], [x - k * 0.55, y + 0.5, z], WIL_GLASS, -2); }
