// What Willow Creek's dressing (src_world/designs/dress/mainstreet-willow-creek.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityPlan } from "../cityplan.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import { BARE, SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import type { Batch } from "../geom.ts";
import { C, CS } from "../palette.ts";
import type { Recipe } from "../contents.ts";

export const WIL_DARK = 0x4a3422, WIL_GOLD = 0xffcf3a;
export const WIL_BLOOM = [0xff6f9c, WIL_GOLD, 0xf8f4ff, 0x9a62d8, 0xff8a3c];
export const WIL_LAMPS = [0xffb84a, 0xff7a4a, 0xffe08a, 0x7ae0c8];
export type WilP = [number, number, number];
export const wilNum = (r: Recipe) => r as unknown as Record<string, number>;   // (a recipe whose fields are all numbers)

// ---- the creek ------------------------------------------------------------------------------------
// The creek's ten reaches, as the town's `falls` recipes draw them: their two ends, and their water as [m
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
export function wilGlow(s: Batch, fn: () => void) { s.aux.set(0, 0, -6); fn(); s.aux.set(0, 0, -1); }
// A three-sided bar from p to q, `w` across.
export function wilBar(s: Batch, p: WilP, q: WilP, w: number, c: number) {
  const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], L = Math.hypot(x, y, z);
  s.tubeSeg((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, w * 0.6, L, c, 3, Math.atan2(z, y), -Math.asin(x / L));
}
// A light, an eight-sided bead.
export function wilBead(s: Batch, x: number, y: number, z: number, r: number, c: number) {
  wilGlow(s, () => { for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + e * r * 1.2, z, c, [Math.cos(a + 0.785), e * 0.6, Math.sin(a + 0.785)], true); } });
}
// A three-sided spike: a blade of reed, a flower or a tuft of grass.
export function wilTuft(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, a = 0, lean = 0) {
  const P = (k: number): WilP => [x + Math.cos(a + k * 2.0944) * r, y, z + Math.sin(a + k * 2.0944) * r], tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean;
  for (let k = 0; k < 3; k++) { const m = a + (k + 0.5) * 2.0944; s.tri(...P(k), ...P(k + 1), tx, y + h, tz, c, [Math.cos(m), 0.3, Math.sin(m)], true); }
}
// A lantern, a lit box under a small pitched cap, hung from (x, y, z). `i` picks its colour.
export function wilLantern(s: Batch, x: number, y: number, z: number, k: number, i: number) {
  const c = WIL_LAMPS[i % 4 | 0], K: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = (i: number, r: number, dy: number): WilP => [x + K[i % 4][0] * r * k, y + dy * k, z + K[i % 4][1] * r * k];
  for (let i = 0; i < 4; i++) { s.quad(P(i, 0.25, -0.9), P(i + 1, 0.25, -0.9), P(i + 1, 0.25, -0.2), P(i, 0.25, -0.2), c, -6); s.tri(...P(i, 0.38, -0.22), ...P(i + 1, 0.38, -0.22), x, y + 0.1 * k, z, WIL_DARK); }
  s.quad(P(3, 0.25, -0.9), P(2, 0.25, -0.9), P(1, 0.25, -0.9), P(0, 0.25, -0.9), c, -6);
}
// A willow's leaves this season, in its i-th green (a snowy winter has fewer), and whether they are down.
export const wilGreen = (i: number) => CS.trees.greens[i % CS.trees.greens.length], wilSnowy = () => BARE.includes(CS.trees.greens[0]);
// A willow's crown about (x, z): two heads of leaves at `top`, rx by rz, and curtains that hang from
// their rim to `low(angle)`. One curtain in three is darker and glows after dark, as if lit from within.
export function wilWeep(s: Batch, x: number, top: number, z: number, rx: number, rz: number, c: number, n: number, low: (a: number) => number, turn: number, drops: number) {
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
// A drift of flowers, or of holly in a snowy winter, inside rx by rz.
export function wilFlowers(s: Batch, x: number, y: number, z: number, rx: number, rz: number, n: number, h: number, rnd: () => number, c0: number) {
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n); wilTuft(s, x + Math.cos(a) * q * rx, y, z + Math.sin(a) * q * rz, 0.2 + rnd() * 0.12, h * (0.7 + rnd() * 0.5), wilSnowy() ? i % 3 ? 0x2f6a3a : 0xd03a30 : i % 4 === 3 ? 0x4f9a38 : WIL_BLOOM[(c0 + i % 2) % 5], rnd() * 3); }
}

// ---- flat paintings: the signs' emblems and the murals ----------------------------------------------
export type WilWall = (u: number, y: number, d: number) => WilP;   // (a wall's point: u along it, y up and d m out from it)
// A flat face of a convex outline on a wall, d m out, that keeps its colour after dark with the tag -6.
export function wilFace(s: Batch, P: WilWall, q: readonly (readonly [number, number])[], d: number, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  s.aux.set(0, 0, tag); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, true); s.aux.set(0, 0, -1);
}

// ---- trim on the plain works ------------------------------------------------------------------------
export const wilHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- landmarks --------------------------------------------------------------------------------------
const WIL_MILL_YAW = wilYaw(WIL_REACHES[7]);
// A great willow, 19 m tall at size 1, hung with lanterns. The dressing script stands them, and great
// ducks, where the truck's routes look most. One more, with i = 4, is on an island in Willow Lake and
// is drawn with the movers.
export const WIL_ISLE: [number, number] = wilAt(WIL_REACHES[9], 222, -20);

// ---- what moves -------------------------------------------------------------------------------------
// Down a reach at a steady pace `v` from under one bridge to under the next, u m from its middle line,
// over its drops as well. Copy i of a kind that has n of them.
function wilDrift(t: number, i: number, n: number, v: number, u: number, p: MoverPose) {
  const r = i % 10, R = WIL_REACHES[r], L = wilLen(R), s = ((t * v + ((i / 10 | 0) + wilHash(r, n)) * L / Math.ceil(n / 10)) % L + L) % L, w = Math.sin(t * 0.21 + i * 2.1) * 0.5;
  const d = r ? s : 20 + s * (L - 20) / L, [y, half] = wilWater(R, d), k = Math.max(-half + 1.6, Math.min(half - 1.6, u * half + w)), dy = wilWater(R, d + 0.4)[0] - wilWater(R, d - 0.4)[0];
  { const [x, z] = wilAt(R, d, k); p.x = x; p.z = z; } p.y = y + Math.sin(t * 1.7 + i) * 0.05; p.pitch = Math.max(-0.9, dy); p.yaw = wilYaw(R) - Math.PI / 2 + Math.sin(t * 0.33 + i) * 0.35;
  if (r === 0) p.scale = Math.min(1, s / 4);
}
// Round a long oval on level water: its middle (d, u) on a reach, and its half length and half width.
// (The last four are on Willow Lake, past the foot of the last reach.)
const WIL_LOOPS: [reach: number, d: number, u: number, l: number, w: number][] = [[0, 59, 8, 17, 4.5], [0, 59, -9, 17, 4.5], [1, 51, 0, 33, 2.6], [2, 50, 0, 34, 2.2], [4, 31, 0, 17, 2.2], [5, 52, 0, 36, 2.2], [6, 51, 0, 35, 2.8], [8, 50, 0, 34, 2.2], [9, 45, 0, 29, 3], [7, 25, 0, 11, 2.6], [7, 69, 0, 7, 5], [4, 84, 0, 16, 2.2], [9, 145, 20, 16, 9], [9, 235, 30, 20, 12], [9, 250, -8, 14, 12], [9, 172, 12, 9, 12]];
function wilLoop(t: number, i: number, v: number, p: MoverPose) {
  const [r, d, u, l, w] = WIL_LOOPS[i], R = WIL_REACHES[r], a = t * v / (0.75 * (l + w)) + i, e = d + Math.cos(a) * l;
  { const [x, z] = wilAt(R, e, u + Math.sin(a) * w); p.x = x; p.z = z; } p.y = wilWater(R, e)[0];
  p.yaw = wilYaw(R) + Math.atan2(Math.cos(a) * w, -Math.sin(a) * l) - Math.PI / 2; p.roll = Math.sin(t * 0.9 + i) * 0.03;
}
const WIL_AXLE = wilAt(WIL_REACHES[7], 55.9, 11.9);
// Spray thrown up under the weir and at the riffles, which falls back within 2 s. (It is drawn here and
// not as the city's smoke, which would be a draw call of its own.)
// Three of its six places are under the weir.
export function wilSpray(t: number, i: number, p: MoverPose) {
  const j = i % 6, weir = j < 3, R = WIL_REACHES[weir ? 7 : 3], d = weir ? 53.5 : j * 20 - 23.2, v = t / 1.8 + i / 96, n = Math.floor(v), f = v - n, k = weir ? 0.5 : 0.36, a = wilHash(i, n) * 6.283, q = k * 3 * f * wilHash(n, i);
  { const [x, z] = wilAt(R, d, weir ? j * 6.5 - 7 : 2); p.x = x; p.z = z; } p.x += Math.cos(a) * q; p.z += Math.sin(a) * q; p.y = wilWater(R, d)[0] + 0.1 + k * 5 * f * (1 - f);
  p.scale = Math.max(0.01, k * (1.2 + 1.2 * f) * Math.min(1, (1 - f) / 0.35));
}
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const wilPose1 = (plan: CityPlan): CityMover["pose"] => (_t, _i, p) => { { const [x, z] = WIL_ISLE; p.x = x; p.z = z; } p.y = plan.ground.at(p.x, p.z); };
export const wilPose2: CityMover["pose"] = (t, _i, p) => { { const [x, z] = WIL_AXLE; p.x = x; p.z = z; } p.y = 2; p.yaw = WIL_MILL_YAW - Math.PI / 2; p.pitch = t * 1.6 / 4.3; };
export const wilPose3: CityMover["pose"] = (t, i, p) => wilLoop(t, [0, 2, 5, 7, 12, 14, 11, 10][i], 1.1, p);
export const wilPose4: CityMover["pose"] = (t, i, p) => wilLoop(t, [1, 3, 6, 8, 13, 15, 4, 9][i], 0.8, p);
export const wilPose5: CityMover["pose"] = (t, i, p) => wilDrift(t, i, 50, 1.6, ((i / 10 & 1) - 0.5) * 1.32, p);
export const wilPose6: CityMover["pose"] = (t, i, p) => wilDrift(t, i, 50, 0.7, 0, p);
export const wilPose7: CityMover["pose"] = (t, _i, p) => { p.x = -42; p.z = 488; p.y = -2.4 + Math.sin(t * 0.8) * 0.25; p.yaw = 1.2 + t * 0.06; };
export const wilPose8: CityMover["pose"] = (t, i, p) => { const u = ((t / 90 + wilHash(i, 9)) % 1 + 1) % 1; { const [x, z] = wilAt(WIL_REACHES[i], 50, 0); p.x = x; p.z = z; } p.x += u * 24; p.z -= u * 10; p.y = 8 + u * 46; p.scale = Math.max(0.01, Math.min(1, u * 8, (1 - u) * 8)); };
