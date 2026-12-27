// Maple Falls' own drawing (docs/long-day-cities.md, "A city's own dressing"): the rubble, dark boards and steep roofs of its
// works, docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of landmark.
// Every top-level name starts with "mpf", "MPF" or "Mpf", since the build joins all modules in one scope.
//
// Most of it is drawn through an MpfWall, which gives the point u m to the right and y m up on a wall and d m out of it. A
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
import { MPF_BOARDS, MPF_MARKS, MPF_SIGNS } from "./maple-falls-look.ts";

type MpfP = readonly [number, number, number];
type MpfWall = (u: number, y: number, d: number) => MpfP;
const MPF = { rock: 0xa09a90, base: 0x7f7a72, bark: 0x5a4a40, slate: 0x3f4448, moss: 0x4f5a54, red: 0xb82f24, amber: 0xe8b030, orange: 0xd8772a, green: 0x2f5a44, blue: 0x2f4f6a, cream: 0xf0e4cc, dark: 0x4a2a22, board: 0x6a4a38, honey: 0xc88a44, iron: 0x2e2c2a, pane: 0x4a6070, glow: 0xffb850, lamp: 0xffdc9c, log: 0xd0a878, water: 0x8fb8c4 };
const MPF_LIT = -6, MPF_LAMP = -2;   // the aux tags of a face that shines in its own colour after dark, and of a warm lamp
const mpfDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 150;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const mpfWallAt = (x: number, z: number, a: number, r: number): MpfWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function mpfFace(s: Batch, P: MpfWall, q: readonly MpfP[], n: MpfP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const MPF_OUT: MpfP = [0, 0, 1];
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
const mpfRect = (s: Batch, P: MpfWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
function mpfBar(s: Batch, P: MpfWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A picture cropped from a tile: the tile, and the crop's left, top, right and bottom in its 128 pixels.
type MpfCrop = readonly [tile: number, x0: number, y0: number, x1: number, y1: number];
const MPF_SASH: MpfCrop = [FACADE.VICT_SASH, 41, 22, 87, 101];
function mpfPic(s: Batch, P: MpfWall, u0: number, u1: number, y0: number, y1: number, d: number, k: MpfCrop, cell: number) {
  const a = P(u0, 0, d), b = P(u1, 0, d); s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, k[0], cell + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A square beam between two points, without the faces at its ends.
function mpfBeam(b: Batch, p: MpfP, q: MpfP, t: number, c: number, tag = -1) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: MpfP, i: number): MpfP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), tag); }
}
// A round tower of n facets about (x, z), turned by `turn`: its outline as height, radius and the colour of the band above.
type MpfTurn = readonly (readonly [y: number, r: number, c: number])[];
function mpfTurned(b: Batch, n: number, x: number, z: number, T: MpfTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): MpfP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o), 1, Math.sin(o)] as const, col = tag === -1 && i % 2 ? shade(c, 0.93) : c;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), col, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), col, tag);
    b.aux.set(0, 0, -1);
  }
}

// ---- walls and roofs of the works, docks and warehouses ---------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const MPF_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function mpfSide(t: Trim, k: number): [MpfWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [mpfWallAt(x, z, MPF_ANG[k], a), b, a * 2] : [mpfWallAt(x, z, MPF_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const mpfCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// How a works is clad: its upper walls and what they are of, its roof, its doors, and the border painted round its fronts. The foot of every one is rubble.
interface MpfClad { hi: number; of: "board" | "rock" | "plaster"; roof: number; door: number; border: number }
const MPF_CLADS: readonly MpfClad[] = [
  { hi: 0x8a3a2c, of: "board", roof: MPF.bark, door: MPF.dark, border: MPF.cream },
  { hi: 0xf0e4c8, of: "plaster", roof: 0x7a4a38, door: MPF.green, border: MPF.red },
  { hi: 0x6a4a38, of: "board", roof: MPF.moss, door: MPF.amber, border: MPF.honey },
  { hi: 0xa8a298, of: "rock", roof: MPF.slate, door: MPF.red, border: 0xc8c0b0 },
  { hi: 0xc88a44, of: "board", roof: 0x6a6460, door: MPF.blue, border: MPF.dark },
  { hi: 0xe8cc98, of: "plaster", roof: MPF.moss, door: MPF.dark, border: MPF.blue },
  { hi: 0x4f6a54, of: "board", roof: 0x7a3f34, door: MPF.cream, border: MPF.cream },
];
const MPF_WINDOWS = { board: FACADE.SIDING, rock: FACADE.VICT_SASH, plaster: FACADE.VICT_SASH + FACADE_KINDS * 2 };
const mpfTile = (of: MpfClad["of"], v: number) => MPF_WINDOWS[of] + FACADE_KINDS * (of === "board" ? v % 4 : v % 2);
const mpfBays = (w: number) => Math.max(1, Math.round(w / 3.3));
// The roof on a building's flat top: from u0 to u1 of front and D m back from it, from the height y up. Its kinds are 0 steep gables side
// by side to the street, each of its own height; 1 one long steep roof under a vent cap; 2 a tall false gable or two before a long roof; 3 a
// clipped gable; 4 a steep lid with a flat top and two vent caps; 5 gables that lean one way like broken waves; 6 a barn roof, steep at its foot, with dormers.
// It is 20 to 60 triangles.
const MPF_ROOFS = 7;
function mpfRoof(s: Batch, P: MpfWall, kind: number, u0: number, u1: number, D: number, y: number, K: MpfClad, seed: number) {
  const W = u1 - u0, mid = (u0 + u1) / 2, h = (i: number) => hash2(seed, i, 0x3f, 0x3b7), cell = Math.floor(h(40) * 60), o = 0.42, b = D + 0.2, c = K.roof, w = K.hi, back = shade(c, 1.12);
  const F = (q: MpfP[], n: MpfP, col: number) => mpfFace(s, P, q.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col);
  const slope = (y0: number, v0: number, y1: number, v1: number, col: number, a = u0, e = u1) => F([[a, y0, v0], [e, y0, v0], [e, y1, v1], [a, y1, v1]], [0, 1, Math.sign(y1 - y0) * Math.sign(v0 - v1)], col);
  const ends = (q: [number, number][]) => { for (const [u, k] of [[u0, -1], [u1, 1]]) F(q.map(([e, v]) => [u, e, v]), [k, 0, 0], w); };
  // A vent cap: a boarded box, its louvres lit, under its own small gable along the ridge.
  const vent = (u: number, v: number, at: number, l: number) => { const e = l / 2, q = 0.7, t = at + 1.15, p = t + 0.8; for (const k of [-1, 1]) { F([[u - e, at, v + k * q], [u + e, at, v + k * q], [u + e, t, v + k * q], [u - e, t, v + k * q]], [0, 0, k], w); F([[u + k * e, at, v - q], [u + k * e, at, v + q], [u + k * e, t, v + q], [u + k * e, p, v], [u + k * e, t, v - q]], [k, 0, 0], shade(w, 0.94)); F([[u - e - 0.25, t - 0.12, v + k * (q + 0.3)], [u + e + 0.25, t - 0.12, v + k * (q + 0.3)], [u + e + 0.25, p, v], [u - e - 0.25, p, v]], [0, 1, k], k < 0 ? c : back); } const n0 = s.mark(); mpfFace(s, P, [[u - e + 0.15, t - 0.75, q - v + 0.02], [u + e - 0.15, t - 0.75, q - v + 0.02], [u + e - 0.15, t - 0.25, q - v + 0.02], [u - e + 0.15, t - 0.25, q - v + 0.02]], MPF_OUT, 0xd89a48, MPF_LIT); s.fineFrom(n0); };
  // A gable over a..e whose face stands at v and whose ridge at the share `r` of its width runs back to v1.
  const gable = (a: number, e: number, r: number, g: number, v: number, v1: number, i: number, col = w, y0 = y) => {
    const m = a + (e - a) * r, t = y0 + g, q = Math.min(0.75, (e - a) * 0.11); F([[a, y0, v], [e, y0, v], [m, t, v]], [0, 0, -1], col); const w1 = v1 > D - 0.2 ? D : v1; F([[a, y0, w1], [e, y0, w1], [m, t, w1]], [0, 0, 1], shade(col, 0.94)); F([[a, y0, v - 0.3], [m, t, v - 0.3], [m, t, v1], [a, y0, v1]], [-1, 1, 0], c); F([[e, y0, v - 0.3], [m, t, v - 0.3], [m, t, v1], [e, y0, v1]], [1, 1, 0], back);
    const n0 = s.mark(); mpfPic(s, P, m - q, m + q, y0 + g * 0.16, y0 + g * 0.16 + q * 2.5, 0.03 - v, MPF_SASH, cell + i); for (const [x, k] of [[a, 0], [e, 1]]) mpfBar(s, P, x + (k ? -0.03 : 0.03), y0 - 0.05, m, t - 0.05, 0.36, 0.31 - v + k * 0.006, K.border); s.fineFrom(n0);
  };
  if (kind === 0) { const n = Math.max(1, Math.min(4, Math.round(W / 8))), p = W / n; for (let i = 0; i < n; i++) gable(u0 + i * p, u0 + (i + 1) * p, 0.5, Math.min(6.4, p * (0.56 + 0.2 * h(10 + i))), 0, b, i); }
  else if (kind === 1) { const t = y + Math.min(6, D * 0.52), r = D / 2; slope(y, -o, t, r, c); slope(t, r, y, b, back); ends([[y, -o], [t, r], [y, b]]); vent(mid + (h(3) - 0.5) * W * 0.2, r, t - 0.75, Math.min(W * 0.55, 9)); }
  else if (kind === 2) { const t = y + Math.min(3.6, D * 0.32), r = D * 0.55, n = W > 17 ? 2 : 1, p = Math.min(W / n - 0.8, 8.5); slope(y, 0, t, r, c); slope(t, r, y, b, back); ends([[y, 0], [t, r], [y, b]]); for (let i = 0; i < n; i++) { const m = u0 + W * (i + 0.5) / n, g = p * (i ? 0.62 : 0.78); gable(m - p / 2, m + p / 2, 0.5, g, 0.02, Math.min(b - 1, 3.2 + 1.4 * i), i, shade(w, 1.06)); } }
  else if (kind === 3) {
    const n = W > 16 ? 2 : 1, p = W / n; for (let i = 0; i < n; i++) { const a = u0 + i * p, e = a + p, m = a + p / 2, g = Math.min(6.6, p * 0.62), y1 = y + g * 0.62, t = y + g, q = p * 0.19, v = 1.5; F([[a, y, 0], [e, y, 0], [m + q, y1, 0], [m - q, y1, 0]], [0, 0, -1], w); F([[a, y, D], [e, y, D], [m, t, D]], [0, 0, 1], shade(w, 0.94)); F([[m - q, y1, -0.3], [m + q, y1, -0.3], [m, t, v]], [0, 1, -1], shade(c, 1.22)); F([[a, y, -0.3], [m - q, y1, -0.3], [m, t, v], [m, t, b], [a, y, b]], [-1, 1, 0], c); F([[e, y, -0.3], [m + q, y1, -0.3], [m, t, v], [m, t, b], [e, y, b]], [1, 1, 0], back);
      const n0 = s.mark(); for (const k of [-1, 1]) { mpfPic(s, P, m + k * 0.85 - 0.5, m + k * 0.85 + 0.5, y + g * 0.14, y + g * 0.14 + 1.6, 0.03, MPF_SASH, cell + i * 2 + k + 1); mpfBar(s, P, k < 0 ? a + 0.03 : e - 0.03, y - 0.05, m + k * q, y1 - 0.05, 0.34, 0.31 + (k + 1) * 0.003, K.border); } s.fineFrom(n0); }
  } else if (kind === 4) {
    const q = Math.min(1.9, W * 0.13), y1 = y + 3.9, A: MpfP[] = [[u0, y, -o], [u1, y, -o], [u1, y, b], [u0, y, b]], T: MpfP[] = [[u0 + q, y1, q - o], [u1 - q, y1, q - o], [u1 - q, y1, b - q], [u0 + q, y1, b - q]], N: MpfP[] = [[0, 0.5, -1], [1, 0.5, 0], [0, 0.5, 1], [-1, 0.5, 0]];
    for (let i = 0; i < 4; i++) F([A[i], A[(i + 1) % 4], T[(i + 1) % 4], T[i]], N[i], i % 2 ? back : c); F(T, [0, 1, 0], shade(c, 1.25)); mpfRect(s, P, u0 + q - 0.12, u1 - q + 0.12, y1 - 0.14, y1 + 0.16, o - q + 0.12, K.border); const n = W > 15 ? 2 : 1; for (let i = 0; i < n; i++) vent(u0 + W * (i + 0.5) / n, D * 0.45, y1 - 0.1, Math.min(4, W * 0.3));
  } else if (kind === 5) { const n = Math.max(2, Math.min(4, Math.round(W / 6))), p = W / n, r = h(2) < 0.5 ? 0.2 : 0.8; for (let i = 0; i < n; i++) gable(u0 + i * p, u0 + (i + 1) * p, r, Math.min(5.6, p * (0.6 + 0.16 * (i % 2))), 0, b, i); }
  else {
    const k1 = Math.min(1.7, D * 0.16), y1 = y + 3.5, t = y1 + Math.min(2.6, (D / 2 - k1) * 0.5), r = D / 2; slope(y, -o, y1, k1, c); slope(y1, k1, t, r, back); slope(t, r, y1, D - k1, c); slope(y1, D - k1, y, b, back); ends([[y, -o], [y1, k1], [t, r], [y1, D - k1], [y, b]]);
    const n = Math.max(1, Math.min(3, Math.round(W / 7))); for (let i = 0; i < n; i++) { const m = u0 + W * (i + 0.5) / n, q = 0.95, d0 = y + 0.5, d1 = d0 + 1.9, p = d1 + 1.2, v = 0.02; const n0 = s.mark(); mpfPic(s, P, m - q, m + q, d0, d1, -v, MPF_SASH, cell + i); F([[m - q - 0.2, d1 - 0.1, v - 0.16], [m + q + 0.2, d1 - 0.1, v - 0.16], [m, p, v - 0.16]], [0, 0, -1], K.border); for (const k of [-1, 1]) { F([[m + k * q, d0, v], [m + k * q, d1, v], [m + k * q, d1, k1 + 1.4]], [k, 0, 0], w); F([[m + k * (q + 0.2), d1 - 0.1, v - 0.16], [m, p, v - 0.16], [m, p, k1 + 2], [m + k * (q + 0.2), d1 - 0.1, k1 + 1.2]], [k, 1, 0], c); } s.fineFrom(n0); }
  }
}
// A stack of split logs against a wall, from u0 to u1: a dark box with two rows of pale ends.
function mpfLogs(s: Batch, P: MpfWall, u0: number, u1: number, y: number, h: number, d0: number) {
  if (u1 - u0 < 0.8) return; const d = d0 + 0.5, n0 = s.mark(), n = Math.min(5, Math.floor((u1 - u0) / 0.5)), w = (u1 - u0) / n; mpfRect(s, P, u0, u1, y, y + h, d, shade(MPF.dark, 0.8)); mpfFace(s, P, [[u0, y + h, d0], [u1, y + h, d0], [u1, y + h, d], [u0, y + h, d]], [0, 1, 0], 0x8a6a4c); for (const [u, k] of [[u0, -1], [u1, 1]]) mpfFace(s, P, [[u, y, d0], [u, y, d], [u, y + h, d], [u, y + h, d0]], [k, 0, 0], MPF.dark);
  for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const u = u0 + w * (i + 0.5), v = y + h * (j + 0.5) / 2, r = Math.min(w, h / 2) * 0.42; mpfFace(s, P, [[u, v - r, d + 0.014], [u + r, v, d + 0.014], [u, v + r, d + 0.014], [u - r, v, d + 0.014]], MPF_OUT, (i + j) % 2 ? MPF.log : 0xb88c5c); }
  s.fineFrom(n0);
}

// ---- the works, docks and warehouses -------------------------------------------------------------------
// A works in a yard, inside a block: walls of a tile each and a steep roof, whose kinds are 0 a gable, 1 one with its ridge to one side, 2 a hipped
// roof and 3 a barn roof. A block has up to 71 of them, and all its trim must come to under contents.ts TRIM_MAX triangles, or
// what is drawn last goes without: this is 14 to 18 of them.
function mpfYard(s: Batch, t: Trim, i: number, seed: number) {
  const k = t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1, [P, hw, D] = mpfSide(t, k), o = 0.05, y1 = t.top + 0.68, v = Math.floor(hash2(seed, 1, 0x5a, 0x3b7) * 12), K = MPF_CLADS[(i * 2 + 3) % 7], kind = t.high > t.top + 2 ? 3 : [0, 2, 0, 1, 3, 0, 1][i % 7];
  for (let j = 0; j < 4; j++) { const [Q, h] = mpfSide(t, j); mpfRect(s, Q, -h - o, h + o, CURB_H, y1, o, K.hi, mpfTile(K.of, v), mpfBays(h * 2), 2); }
  const u0 = -hw - 0.2, u1 = hw + 0.2, b = D + 0.3, F = (q: MpfP[], n: MpfP, col: number) => mpfFace(s, P, q.map(([u, e, w]) => [u, e, -w] as const), [n[0], n[1], -n[2]], col), rise = Math.min(5.4, D * 0.6), q = kind === 2 ? Math.min(hw * 0.6, D * 0.5) : 0, r = kind === 1 ? D * 0.3 : D / 2;
  const L: [number, number][] = kind === 3 ? [[y1, -0.3], [y1 + 2.9, D * 0.17], [y1 + 2.9 + D * 0.15, r], [y1 + 2.9, D * 0.83], [y1, b]] : [[y1, -0.3], [y1 + rise, r], [y1, b]];
  for (let j = 0; j + 1 < L.length; j++) { const [e, w] = L[j], [f, x] = L[j + 1], a = f > e ? 0 : q, c = f > e ? q : 0; F([[u0 + a, e, w], [u1 - a, e, w], [u1 - c, f, x], [u0 + c, f, x]], [0, 1, Math.sign(e - f)], j < L.length / 2 - 0.5 ? K.roof : shade(K.roof, 1.1)); }
  for (const [u, g] of [[u0, 1], [u1, -1]]) F(L.map(([e, w], j) => [u + (q && j === 1 ? g * q : 0), e, w]), [-g, q ? 1 : 0, 0], q ? shade(K.roof, 1.05) : K.hi);
}
// A works on a lot. Its roof and its cladding go by where it stands along its street or in its yard, so that two side by side
// have different ones.
function mpfWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0x3b7) * 49), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540);
  const [P, hw, D] = mpfSide(t, 2), o = 0.05, y0 = CURB_H, y1 = t.top, H = y1 - y0, seed = Math.floor(hash2(ax * 13 + i, az, 0x5b, 0x3b7) * 1e6), v = Math.floor(hash2(seed, 1, 0x5a, 0x3b7) * 12), K = MPF_CLADS[(Math.floor(base / 7) + i * 2) % 7];
  if (yard) { mpfYard(s, t, i, seed); return; }
  // (The clutter on its flat top must stay under the roof, so a building with a stair head there has a steep one.)
  const kind = t.high > y1 + 2 ? [6, 4, 6, 4, 6, 4, 4][(base + i) % 7] : (base + i) % MPF_ROOFS;
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02, ym = Math.max(head + 0.12, y0 + H * 0.5), rock = FACADE.VICT_SASH + FACADE_KINDS * (v % 2);
  for (const [p, q] of [[-hw, a], [b, hw]]) mpfRect(s, P, p, q, y0, ym, o, MPF.rock, rock, mpfBays(q - p), 1);
  mpfRect(s, P, -hw, hw, ym, y1, o, K.hi, mpfTile(K.of, v + 1), mpfBays(hw * 2), 1); mpfRect(s, P, a, b, head, ym, o + 0.03, K.border); mpfRect(s, P, a, b, y0, head, 0.03, K.door);
  // The side walls and the back, which show at a corner and across a yard, and the board under the roof, all up over the parapet.
  const yb = y1 + 0.95; mpfRect(s, P, -hw - 0.1, hw + 0.1, y1 - 0.04, yb, 0.1, K.of === "rock" ? K.border : shade(K.hi, 0.8));
  for (const k of [0, 1, 3]) { const [Q, h] = mpfSide(t, k); mpfRect(s, Q, -h - o, h + o, ym, yb, o, K.hi, mpfTile(K.of, v + 1), mpfBays(h * 2), 1); mpfRect(s, Q, -h - o, h + o, y0, ym, o, MPF.rock, rock, mpfBays(h * 2), 1); }
  mpfRect(s, P, -hw - 0.12, hw + 0.12, yb - 0.2, yb, kind === 0 || kind === 3 || kind === 5 ? 0.25 : 0.42, K.border);
  const fine = s.mark();
  // The painted border between the storeys with its diamonds, and the boards at the corners.
  for (const [p, q] of [[-hw + 0.02, a - 0.02], [b + 0.02, hw - 0.02]]) if (q - p > 1) mpfRect(s, P, p, q, ym - 0.2, ym + 0.2, o + 0.04, K.border);
  for (let j = 0, n = Math.min(6, Math.round(hw)); j < n; j++) { const u = -hw + hw * 2 * (j + 0.5) / n, e = u > a - 0.3 && u < b + 0.3 ? o + 0.045 : o + 0.055; mpfFace(s, P, [[u, ym - 0.14, e], [u + 0.18, ym, e], [u, ym + 0.14, e], [u - 0.18, ym, e]], MPF_OUT, mpfDark(K.border) ? MPF.cream : MPF.red); }
  if (K.of !== "rock") for (const k of [-1, 1]) mpfRect(s, P, k * (hw - 0.16) - 0.16, k * (hw - 0.16) + 0.16, ym + 0.2, y1 - 0.04, o + 0.035, K.border);
  // The doors' two leaves, each braced, and the logs beside them.
  const brace = mpfDark(K.door) ? MPF.honey : shade(K.door, 0.62); for (const [p, q] of [[a + 0.1, (a + b) / 2 - 0.03], [(a + b) / 2 + 0.03, b - 0.1]]) mpfBar(s, P, p, y0 + 0.12, q, head - 0.3, 0.14, 0.045, brace);
  s.fineFrom(fine);
  mpfRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K, seed);
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function mpfDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x3b7), K = MPF_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, yb = y1 + 0.95, blank = FACADE.VICT_PLAIN + (K.of === "rock" ? 0 : FACADE_KINDS * 2);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = mpfSide(t, k), turn = (k - t.front + 4) % 4, y0 = turn === 0 ? 6.02 : CURB_H + 0.01, n = Math.max(1, Math.round((y1 - y0) / 3.6));
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    const wall = (a: number, b: number, plain = false) => mpfRect(s, P, a, b, y0, y1, o, K.hi, plain ? blank : mpfTile(K.of, v), mpfBays(b - a), plain ? (y1 - y0) / 3 : n);
    if (turn === 0) { wall(-hw - o, -5.4); wall(-5.4, 5.4, true); wall(5.4, hw + o); } else wall(-hw - o, hw + o);
    mpfRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, saw || tall ? y1 + 0.7 : yb, 0.13, K.border);
    if (turn === 2) { const m = s.mark(); mpfRect(s, P, -hw - 0.11, hw + 0.11, y0, y0 + 0.7, 0.11, MPF.rock, FACADE.VICT_PLAIN, mpfBays(hw * 2), 0.3); s.fineFrom(m); mpfLogs(s, P, -hw + 0.6, -hw + 3.6, y0, 0.74, 0.12); }
  }
  if (saw) return;
  const [P, hw, D] = mpfSide(t, t.front), kind = [0, 1, 5, 3, 2, 6][Math.floor(h(3) * 6)];
  if (!tall) { mpfRect(s, P, -hw - 0.15, hw + 0.15, yb - 0.2, yb, kind === 1 || kind === 6 ? 0.42 : 0.25, K.border); mpfRoof(s, P, kind, -hw - 0.15, hw + 0.15, D, yb, K, seed); }
}
// A grid block's warehouse: its walls over the dock doors' height, and a steep roof with a vent cap along its middle, over its vents.
function mpfWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0x3b7) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x3b7), K = MPF_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y0 = CURB_H + 5.03, y1 = t.top;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = mpfSide(t, k); mpfRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, y1 + 0.7, 0.13, K.border);
    if (r.ghost !== k) mpfRect(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, K.hi, mpfTile(K.of, v), mpfBays(hw * 2), Math.max(1, Math.round((y1 - y0) / 3.6)));   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
  }
  const [P, hw, W] = mpfSide(t, 1), u1 = hw - (r.extra === "tanks" ? 6.4 : 1), Q: MpfWall = (u, y, d) => P(u, y, d - W / 2 + 3.9);
  mpfRoof(s, Q, [1, 6, 5][Math.floor(h(3) * 3)], -hw + 1, u1, 7.8, y1 + 0.12, K, seed);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const mpfBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const MPF_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a maple leaf: a middle point, two broad side points, two low ones and a stalk
  [[1, 0.5, 0.36, 0.68, 0.6, 0.5, 1, 0.32, 0.6], [1, 0.5, 0.3, 0.84, 0.4, 0.99, 0.72, 0.6, 0.62], [1, 0.5, 0.3, 0.4, 0.62, 0.01, 0.72, 0.16, 0.4], [1, 0.5, 0.2, 0.8, 0.16, 0.86, 0.44, 0.5, 0.46], [1, 0.5, 0.2, 0.5, 0.46, 0.14, 0.44, 0.2, 0.16], [0, 0.5, 0, 0.5, 0.6, 0.06]],
  // a waterfall between two rocks
  [[1, 0.02, 0.1, 0.3, 0.1, 0.32, 0.9, 0.06, 0.8], [1, 0.7, 0.1, 0.98, 0.1, 0.94, 0.72, 0.68, 0.9], mpfBox(0, 0.34, 0.16, 0.44, 0.92), mpfBox(0, 0.47, 0.16, 0.55, 0.92), mpfBox(0, 0.58, 0.16, 0.66, 0.92), mpfBox(0, 0.16, 0.02, 0.84, 0.13)],
  // crossed skis with their tips turned up
  [[0, 0.16, 0.04, 0.78, 0.86, 0.1], [0, 0.78, 0.84, 0.94, 0.97, 0.09], [1, 0.84, 0.04, 0.22, 0.86, 0.1], [1, 0.22, 0.84, 0.06, 0.97, 0.09], [0, 0.34, 0.5, 0.66, 0.5, 0.06]],
  // a stag's head
  [[0, 0.5, 0.02, 0.64, 0.4, 0.5, 0.56, 0.36, 0.4], [0, 0.42, 0.5, 0.2, 0.84, 0.07], [0, 0.58, 0.5, 0.8, 0.84, 0.07], [0, 0.1, 0.96, 0.31, 0.66, 0.06], [0, 0.9, 0.96, 0.69, 0.66, 0.06], [1, 0.18, 0.44, 0.82, 0.44, 0.09]],
  // a syrup jug
  [[0, 0.2, 0.06, 0.74, 0.06, 0.8, 0.6, 0.14, 0.6], [0, 0.14, 0.58, 0.8, 0.58, 0.58, 0.8, 0.36, 0.8], mpfBox(1, 0.38, 0.8, 0.56, 0.97), [0, 0.6, 0.86, 0.9, 0.72, 0.07], [0, 0.88, 0.74, 0.76, 0.52, 0.07], mpfBox(1, 0.3, 0.2, 0.62, 0.46)],
  // a stack of pancakes with butter on it
  [mpfBox(1, 0.08, 0.04, 0.92, 0.12), mpfBox(0, 0.16, 0.16, 0.84, 0.29), mpfBox(0, 0.18, 0.33, 0.86, 0.46), mpfBox(0, 0.15, 0.5, 0.83, 0.63), mpfBox(1, 0.4, 0.66, 0.6, 0.8), [1, 0.7, 0.3, 0.7, 0.66, 0.07]],
  // a kettle
  [[0, 0.24, 0.1, 0.76, 0.1, 0.9, 0.4, 0.1, 0.4], [0, 0.1, 0.4, 0.9, 0.4, 0.72, 0.62, 0.28, 0.62], [0, 0.8, 0.36, 1, 0.62, 0.1], [1, 0.2, 0.6, 0.3, 0.94, 0.06], [1, 0.29, 0.92, 0.71, 0.92, 0.06], [1, 0.7, 0.94, 0.8, 0.6, 0.06]],
  // a mitten
  [[0, 0.28, 0.28, 0.72, 0.28, 0.76, 0.78, 0.24, 0.78], [0, 0.24, 0.78, 0.76, 0.78, 0.6, 0.98, 0.4, 0.98], [0, 0.7, 0.4, 0.96, 0.66, 0.17], mpfBox(1, 0.26, 0.06, 0.74, 0.22), [2, 0.5, 0.42, 0.62, 0.56, 0.5, 0.7, 0.38, 0.56]],
  // a boot
  [[0, 0.2, 0.16, 0.94, 0.16, 0.86, 0.42, 0.2, 0.46], [0, 0.2, 0.4, 0.58, 0.4, 0.62, 0.97, 0.18, 0.97], mpfBox(1, 0.18, 0.04, 0.94, 0.14), [1, 0.36, 0.56, 0.62, 0.56, 0.05], [1, 0.36, 0.7, 0.63, 0.7, 0.05]],
  // a trout that leaps
  [[0, 0.5, 0.34, 0.74, 0.5, 0.5, 0.74, 0.18, 0.5], [0, 0.7, 0.5, 0.96, 0.26, 0.9, 0.52, 0.96, 0.76], [1, 0.44, 0.7, 0.62, 0.66, 0.6, 0.86, 0.5, 0.84], [2, 0.3, 0.52, 0.34, 0.56, 0.05], [1, 0.4, 0.5, 0.66, 0.5, 0.05], [1, 0.1, 0.14, 0.9, 0.14, 0.06]],
  // a key
  [[0, 0.26, 0.48, 0.48, 0.72, 0.26, 0.96, 0.04, 0.72], [2, 0.26, 0.6, 0.37, 0.72, 0.26, 0.84, 0.15, 0.72], [0, 0.38, 0.6, 0.92, 0.08, 0.1], [0, 0.72, 0.28, 0.86, 0.42, 0.09], [0, 0.84, 0.16, 0.96, 0.28, 0.09]],
  // a bell
  [[0, 0.16, 0.2, 0.84, 0.2, 0.7, 0.5, 0.3, 0.5], [0, 0.3, 0.5, 0.7, 0.5, 0.6, 0.84, 0.4, 0.84], mpfBox(1, 0.1, 0.12, 0.9, 0.2), [1, 0.5, 0, 0.58, 0.07, 0.5, 0.12, 0.42, 0.07], [1, 0.5, 0.84, 0.5, 0.98, 0.1]],
];
const mpfBoardOf = (v: number) => MPF_BOARDS[Math.floor(v / MPF_SIGNS) % MPF_BOARDS.length];
const mpfPaints = (c: number) => c === MPF.amber ? [0x24465f, 0xa82a20, c] : c === MPF.red ? [0xfff0d0, 0xf2c050, c] : mpfDark(c) ? [MPF.cream, 0xe88a30, c] : [0x24465f, MPF.red, c];
// An emblem on a wall, `h` m square about (u, y).
function mpfEmblem(s: Batch, P: MpfWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  MPF_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, MPF_LIT);
    else mpfBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, MPF_LIT);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of an mpfFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type MpfHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A carved board: either under a steep little shingled roof of its own, or with a leaf at each end. An emblem stands in its middle and carved bars stand for its words.
const mpfBoard: MpfHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: MpfWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = mpfBoardOf(v), paints = mpfPaints(c), m = (a + e) / 2, roofed = Math.floor(v / 5) % 2 === 0, rim = c === MPF.dark ? MPF.honey : MPF.dark, q = roofed ? 0.12 : h * 0.62, p0 = a + q, p1 = e - q, t = roofed ? y1 - h * 0.24 : y1, ym = (y0 + t) / 2, H = t - y0;
  const O = (g: number, d: number): MpfP[] => { const k = H * 0.2; return [[p0 + k, y0 + g, d], [p1 - k, y0 + g, d], [p1 - g, y0 + k + g * 0.4, d], [p1 - g, t - g, d], [p0 + g, t - g, d], [p0 + g, y0 + k + g * 0.4, d]]; };
  mpfFace(s, P, O(0, 0.0767), MPF_OUT, rim); mpfFace(s, P, O(0.06, 0.0923), MPF_OUT, c, MPF_LIT);
  const fine = s.mark();
  if (roofed) {   // A steep roof on brackets, its ridge rising in the middle to a peak.
    const b = 0.17, k = Math.min(0.55, (e - a) * 0.14); mpfFace(s, P, [[a, t, b], [e, t, b], [e - 0.1, y1 - 0.02, 0.01], [a + 0.1, y1 - 0.02, 0.01]], [0, 1, 1], 0x5a4a40); mpfFace(s, P, [[a, t, b], [e, t, b], [e, t, 0.01], [a, t, 0.01]], [0, -1, 0], MPF.dark); mpfFace(s, P, [[a, t - 0.05, b + 0.004], [e, t - 0.05, b + 0.004], [e, t + 0.03, b + 0.004], [a, t + 0.03, b + 0.004]], MPF_OUT, MPF.honey);
    mpfFace(s, P, [[m - k, t + 0.035, b + 0.012], [m + k, t + 0.035, b + 0.012], [m, y1 + 0.05, b + 0.012]], MPF_OUT, c, MPF_LIT); for (const j of [-1, 1]) mpfFace(s, P, [[m + j * k, t + 0.035, b + 0.03], [m, y1 + 0.06, b + 0.03], [m, y1 + 0.06, 0.02]], [j, 1, 0], 0x6a5a50);
  } else {
    s.quad(P(p0, t, 0.0767), P(p1, t, 0.0767), P(p1, t, 0), P(p0, t, 0), rim, -1);
    for (const [x, j] of [[a, 1], [e, -1]]) { const X = (g: number) => x + j * g * h, Y = (g: number) => y0 + g * h, L = (n: number, d: number, col: number, ...g: number[]) => mpfFace(s, P, Array.from({ length: n }, (_, i): MpfP => [X(g[i * 2]), Y(g[i * 2 + 1]), d]), MPF_OUT, col, MPF_LIT); L(4, 0.062, 0xd8772a, 0.02, 0.5, 0.4, 0.3, 0.62, 0.5, 0.4, 0.7); L(3, 0.066, 0xe89a38, 0.62, 0.46, 0.2, 0.02, 0.5, 0.16); L(3, 0.066, 0xe89a38, 0.62, 0.54, 0.2, 0.98, 0.5, 0.84); }
  }
  const g = H * (roofed ? 0.86 : 0.78); mpfEmblem(s, P, m, ym, g, 0.1093, v % MPF_SIGNS, paints);
  for (const [p, k] of [[p0 + H * 0.3, m - g * 0.72], [m + g * 0.72, p1 - H * 0.3]]) if (k - p > 0.3) { mpfRect(s, P, p, k, ym - H * 0.01, ym + H * 0.18, 0.1013, paints[0], MPF_LIT); const l = (k - p) * 0.62; mpfRect(s, P, (p + k - l) / 2, (p + k + l) / 2, ym - H * 0.24, ym - H * 0.13, 0.1013, paints[1], MPF_LIT); }
  s.fineFrom(fine);
};
// A maple leaf, a shield or a round of wood that hangs from a curled iron arm over the pavement, its emblem on both sides. Each
// outline runs round from its foot, by the board's height, and goes with the emblem's middle and size. (The leaf's outline is not convex, so it fans out from its middle.)
const MPF_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[0, 0.02], [0.16, 0.2], [0.4, 0.14], [0.34, 0.42], [0.52, 0.68], [0.24, 0.68], [0, 1], [-0.24, 0.68], [-0.52, 0.68], [-0.34, 0.42], [-0.4, 0.14], [-0.16, 0.2]], y: 0.46, k: 0.46 },
  { at: [[0, 0], [0.43, 0.36], [0.43, 1], [-0.43, 1], [-0.43, 0.36]], y: 0.6, k: 0.6 },
  { at: [[0, 0], [0.46, 0.25], [0.46, 0.75], [0, 1], [-0.46, 0.75], [-0.46, 0.25]], y: 0.5, k: 0.64 },
];
const mpfHanger: MpfHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = mpfBoardOf(v), kind = Math.floor(v / 5) % 3, paints = mpfPaints(c), zm = -o - 0.18 - h * 0.5, H = MPF_HANGERS[kind], y = y1 + 0.13, t = 0.035, n = H.at.length, side = (k: number): MpfWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const [p, q] = H.at[i], [g, f] = H.at[(i + 1) % n]; if (kind && (i === 0 || i === n - 1)) continue; mpfFace(s, side(k), kind ? [[H.at[0][0] * h, y0 + H.at[0][1] * h, 0], [p * h, y0 + q * h, 0], [g * h, y0 + f * h, 0]] : [[0, y0 + 0.45 * h, 0], [p * h, y0 + q * h, 0], [g * h, y0 + f * h, 0]], MPF_OUT, c, MPF_LIT); }
  const fine = s.mark(), rim = c === MPF.dark ? MPF.honey : MPF.dark;
  if (kind) H.at.forEach(([p, q], i) => { const [g, f] = H.at[(i + 1) % n]; s.quad([x + t, y0 + q * h, zm - p * h], [x - t, y0 + q * h, zm - p * h], [x - t, y0 + f * h, zm - g * h], [x + t, y0 + f * h, zm - g * h], rim, -1); });
  // (On a leaf a stag would lose its horns among the points, so the leaf shows its veins.)
  for (const k of [-1, 1]) if (kind) mpfEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.012, v % MPF_SIGNS, paints); else for (const [p, q] of [[0, 0.9], [0.42, 0.62], [-0.42, 0.62]]) mpfBar(s, side(k), 0, y0 + 0.1 * h, p * h, y0 + q * h, 0.045 * h, 0.012 + (p + 1) * 0.004, paints[0], MPF_LIT);
  // The arm, and the curl under it that ends in a hook.
  const len = h * 0.55 - o - zm; s.boxFaces(3, x, y, (zm - h * 0.55 - o) / 2, 0.05, 0.05, len, MPF.iron); s.boxFaces(4, x, y, (zm - h * 0.55 - o) / 2, 0.05, 0.05, len, MPF.iron); const C: [number, number][] = [[0.02, 0.4], [0.36, 0.34], [0.36, 0.04]];
  for (const k of [-1, 1]) for (let i = 0; i < 2; i++) mpfBar(s, (u, q, d) => [x + k * (0.02 + d), q, -o - 0.02 - (k > 0 ? u : -u)], k * C[i][0] * h, y + C[i][1] * h, k * C[i + 1][0] * h, y + C[i + 1][1] * h, 0.045, 0.002 * i, MPF.iron);
  s.fineFrom(fine);
};
// An alpine lantern by a door: a six-sided glass that narrows downward, under a steep little cap with a ring, on a curled bracket.
const mpfDoorLamp: MpfHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.23, fine = s.mark();
  s.boxFaces(39, x, y0 + 0.02, -o - 0.02, 0.12, 0.62, 0.04, MPF.dark); mpfBar(s, (u, q, d) => [x + d, q, -o - 0.02 - u], 0.02, y0 + 0.3, 0.24, y0 + 0.44, 0.05, 0.004, MPF.iron); mpfBar(s, (u, q, d) => [x - d, q, -o - 0.02 + u], -0.02, y0 + 0.3, -0.24, y0 + 0.44, 0.05, 0.004, MPF.iron);
  mpfTurned(s, 6, x, z, [[y0 - 0.2, 0.08, MPF.lamp], [y0 + 0.12, 0.17, MPF.lamp]], 0, MPF_LIT); mpfTurned(s, 6, x, z, [[y0 + 0.115, 0.24, MPF.dark], [y0 + 0.42, 0, MPF.dark]]); mpfTurned(s, 4, x, z, [[y0 - 0.3, 0, MPF.iron], [y0 - 0.19, 0.11, MPF.iron]], 0);
  s.fineFrom(fine);
};
const MPF_HUNG: readonly (MpfHung | null)[] = [null, mpfBoard, mpfHanger, mpfDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes and lamps alone, a little proud, which
// are what shines after dark. The feet go 3 m into the ground for a slope.
const MPF_DEEP = -3, MPF_SIDES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // (the walls that face -z, +x, +z and -x)
// A window with a painted border and its bars, or its light.
function mpfLight(b: Batch, P: MpfWall, u: number, hw: number, y0: number, y1: number, lit: boolean, frame?: number, peak = 0, glow = MPF.glow) {
  const at = (g: number, d: number): MpfP[] => [[u - hw - g, y0 - g, d], [u + hw + g, y0 - g, d], [u + hw + g, y1 + g, d], ...(peak ? [[u, y1 + peak + g * 1.4, d] as MpfP] : []), [u - hw - g, y1 + g, d]];
  if (lit) { mpfFace(b, P, at(-0.04, 0.13), MPF_OUT, glow); return; }
  if (frame !== undefined) mpfFace(b, P, at(0.2, 0.035), MPF_OUT, frame);
  mpfFace(b, P, at(0, 0.075), MPF_OUT, MPF.pane);
}
// A steep roof with four slopes over the square of half width r at (x, z), from its eaves at y0 to its tip at y1, flared at the foot, with its dark underside.
function mpfCap(b: Batch, x: number, z: number, r: number, y0: number, y1: number, c: number) {
  const g = r * Math.SQRT2; mpfTurned(b, 4, x, z, [[y0, g, c], [y0 + (y1 - y0) * 0.16, g * 0.62, shade(c, 1.12)], [y1, 0, c]], Math.PI / 4); b.quad([-r + x, y0 - 0.01, z - r], [r + x, y0 - 0.01, z - r], [r + x, y0 - 0.01, z + r], [-r + x, y0 - 0.01, z + r], MPF.dark, -1);
}
// The lookout: a rubble foot, four raking posts with crossed braces and a stair that climbs between them, a gallery on struts, and a cabin with windows all round under a tall steep cap. It is 28 m tall.
function mpfLookout(b: Batch, lit: boolean) {
  const W = MPF.board, y0 = 2.4, y1 = 17.6, r0 = 2.7, r1 = 1.75, R = (y: number) => r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  if (!lit) {
    b.boxFaces(55, 0, (2.4 + MPF_DEEP) / 2, 0, 6, 2.4 - MPF_DEEP, 6, MPF.rock); b.boxFaces(63, 0, 2.5, 0, 6.3, 0.24, 6.3, 0xb8b0a4);
    for (const x of [-1, 1]) for (const z of [-1, 1]) mpfBeam(b, [x * r0, y0, z * r0], [x * r1, y1, z * r1], 0.42, W);
    // Three tiers of braces on each side, with a girt between them.
    const Y = [2.7, 7.9, 12.9, 17.4]; for (const a of MPF_SIDES) {
      const T: MpfWall = (u, y, d) => mpfWallAt(0, 0, a, R(y))(u * R(y), y, d), bar = (y0: number, y1: number, k: number, t: number, d: number, c: number) => { const l = t / 2, U = y0 === y1 ? 0 : l / 2; for (const f of [1, -1]) { const q: [MpfP, MpfP, MpfP, MpfP] = [T(-k + k * U, y0 - l, d), T(k + k * U, y1 - l, d), T(k - k * U, y1 + l, d), T(-k - k * U, y0 + l, d)]; if (k * f < 0) q.reverse(); b.quad(q[0], q[1], q[2], q[3], f > 0 ? c : shade(c, 0.7), -1); } };
      for (let i = 0; i < 3; i++) { const c = i === 1 ? MPF.red : MPF.honey; bar(Y[i], Y[i + 1], 1, 0.3, 0.24, c); bar(Y[i], Y[i + 1], -1, 0.3, 0.28, c); if (i) bar(Y[i], Y[i], 1, 0.36, 0.32, W); }
    }
    // The stair: six flights that turn from side to side inside the frame.
    for (let i = 0; i < 6; i++) { const u = 1.35 - i * 0.09, a = 2.6 + i * 2.5, k = i % 2 ? -1 : 1, z = i % 2 ? 0.5 : -0.5; const A: MpfP = [-k * u, a, z], B: MpfP = [k * u, a + 2.5, z]; for (const [g, d, c] of [[k, 0, MPF.log], [-k, 0.03, shade(MPF.log, 0.6)]]) b.quad([A[0], A[1] - d, A[2] + 0.42 * g], [B[0], B[1] - d, B[2] + 0.42 * g], [B[0], B[1] - d, B[2] - 0.42 * g], [A[0], A[1] - d, A[2] - 0.42 * g], c, -1); }
    // The gallery on its struts, with a carved parapet.
    b.box(0, 17.75, 0, 6.6, 0.3, 6.6, MPF.dark); for (const a of MPF_SIDES) { const P = mpfWallAt(0, 0, a, 3.24); mpfRect(b, P, -3.24, 3.24, 17.9, 18.95, 0, MPF.honey); mpfRect(b, mpfWallAt(0, 0, a + Math.PI, -3.12), -3.12, 3.12, 17.9, 18.95, 0, shade(MPF.honey, 0.8)); mpfRect(b, P, -3.3, 3.3, 18.88, 19.04, 0.06, MPF.dark); for (const u of [-1.7, 0, 1.7]) mpfFace(b, P, [[u, 18.12, 0.03], [u + 0.26, 18.42, 0.03], [u, 18.72, 0.03], [u - 0.26, 18.42, 0.03]], MPF_OUT, MPF.dark); for (const u of [-1, 1]) mpfBeam(b, mpfWallAt(0, 0, a, 0)(u * 1.75, 15.6, 1.8), mpfWallAt(0, 0, a, 0)(u * 2.5, 17.65, 3.1), 0.22, W); }
    // The cabin, its posts, and the cap with a leaf for a vane.
    b.boxFaces(51, 0, 19.7, 0, 3.9, 3.6, 3.9, MPF.red); for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxFaces(51, x * 2.85, 20.25, z * 2.85, 0.24, 2.5, 0.24, W); b.boxFaces(51, 0, 21.33, 0, 6.1, 0.3, 6.1, MPF.dark);
    mpfCap(b, 0, 0, 3.75, 21.5, 27.2, MPF.bark); b.boxFaces(51, 0, 27.2, 0, 0.1, 1, 0.1, MPF.iron); for (const k of [0, Math.PI]) { const V = mpfWallAt(0, 0, k, 0.07); for (const L of [[0, 27.35, 0.3, 27.6, 0, 28.15, -0.3, 27.6], [0, 27.35, 0.6, 27.75, 0.24, 27.8, 0, 27.6], [0, 27.35, 0, 27.6, -0.24, 27.8, -0.6, 27.75]]) mpfFace(b, V, [0, 1, 2, 3].map((i): MpfP => [L[i * 2], L[i * 2 + 1], 0.01]), MPF_OUT, MPF.orange); }
  }
  for (const a of MPF_SIDES) { const P = mpfWallAt(0, 0, a, 1.95); for (const u of [-0.95, 0, 0.95]) mpfLight(b, P, u, 0.38, 18.9, 20.5, lit, MPF.cream); const Q = mpfWallAt(0, 0, a, 3); if (a === MPF_SIDES[0] && !lit) mpfRect(b, Q, -0.7, 0.7, MPF_DEEP + 3.1, 2.1, 0.05, MPF.dark); }
  // (The eaves glow over the gallery, and a lamp hangs at each corner of it.)
  if (lit) { b.quad([-3, 21.12, -3], [3, 21.12, -3], [3, 21.12, 3], [-3, 21.12, 3], 0xb87430, MPF_LIT); for (const x of [-1, 1]) for (const z of [-1, 1]) mpfTurned(b, 4, x * 2.85, z * 2.85, [[19.7, 0.12, MPF.lamp], [20.1, 0.24, MPF.lamp], [20.35, 0, MPF.lamp]], 0, MPF_LIT); }
}
// A clock's face: a ring, twelve marks and two hands.
function mpfDial(b: Batch, P: MpfWall, y: number, r: number, lit: boolean) {
  const face = (R: number, d: number, c: number) => mpfFace(b, P, Array.from({ length: 10 }, (_, i) => [R * Math.cos((i + 0.5) * Math.PI / 5), y + R * Math.sin((i + 0.5) * Math.PI / 5), d] as const), MPF_OUT, c);
  if (lit) face(r * 0.97, 0.19, 0xffe8b8); else { face(r * 1.22, 0.06, MPF.dark); face(r, 0.12, MPF.cream); }
  const d = lit ? 0.21 : 0.15, c = 0x3a2018; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; mpfBar(b, P, Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, i % 3 ? 0.09 : 0.17, d, c); }
  mpfBar(b, P, 0, y, r * 0.3, y + r * 0.66, r * 0.09, d + 0.02, MPF.red); mpfBar(b, P, 0, y, -r * 0.42, y + r * 0.2, r * 0.12, d + 0.03, MPF.red);
}
// The clock chalet: a cuckoo clock as tall as a house. A great dial fills its front between carved leaves, a cuckoo looks out of a little door under the gable, and a pendulum and two pine-cone weights hang before the arch below. It is 14 m tall.
function mpfClockHouse(b: Batch, lit: boolean) {
  const hx = 2.9, hz = 2.4, y0 = 4, y1 = 9.4, t = 13.3, S = [mpfWallAt(0, 0, MPF_SIDES[0], hz), mpfWallAt(0, 0, 0, hx), mpfWallAt(0, 0, MPF_SIDES[2], hz), mpfWallAt(0, 0, Math.PI, hx)], F = S[0], W = 0x7a4a30, leaf = 0x4f7a48;
  if (!lit) {
    // A stone foot with an open arch in front, whose back wall is red, and boards above that stand out over it.
    b.boxFaces(19, 0, (y0 + MPF_DEEP) / 2, 0.02, 5.2, y0 - MPF_DEEP, 4.2, MPF.rock); const A = mpfWallAt(0, 0, MPF_SIDES[0], 2.08); for (const k of [-1, 1]) mpfRect(b, A, k * 2.05 - 0.55, k * 2.05 + 0.55, MPF_DEEP, y0, 0, MPF.rock); mpfRect(b, A, -1.5, 1.5, 3.3, y0, 0, MPF.rock); mpfRect(b, A, -1.5, 1.5, MPF_DEEP, 3.3, -1.1, 0x8a3a2c); for (const k of [-1, 1]) { mpfFace(b, A, [[k * 1.5, 0, 0], [k * 1.5, 3.3, 0], [k * 1.5, 3.3, -1.1], [k * 1.5, 0, -1.1]], [-k, 0, 0], shade(MPF.rock, 0.8)); mpfFace(b, A, [[k * 1.5, 3.3, 0.01], [k * 0.8, 3.3, 0.01], [k * 1.5, 2.5, 0.01]], MPF_OUT, shade(MPF.rock, 1.1)); }
    b.boxFaces(59, 0, (y0 + y1) / 2, 0, hx * 2, y1 - y0, hz * 2, W); for (const [i, h] of [[0, hx], [1, hz], [2, hx], [3, hz]]) { mpfRect(b, S[i], -h - 0.12, h + 0.12, y0 - 0.05, y0 + 0.4, 0.12, MPF.honey); if (i) for (let k = 1; k < 5; k++) mpfRect(b, S[i], -h + h * 2 * k / 5 - 0.05, -h + h * 2 * k / 5 + 0.05, y0 + 0.4, y1, 0.02, shade(W, 0.75)); }
    // The roof: two steep slabs with thick carved edges, and a leaf at the peak and at each foot.
    const e = hx + 1.05, f = y1 - 1.05 * (t - y1) / hx, z0 = -hz - 1.05, z1 = hz + 0.6, up = 0.3; for (const k of [-1, 1]) {
      const L = (y: number, z: number): MpfP => [k * e, y, z], T = (y: number, z: number): MpfP => [0, y, z], q: [MpfP, MpfP, MpfP, MpfP] = [L(f + up, z0), L(f + up, z1), T(t + up, z1), T(t + up, z0)], u: [MpfP, MpfP, MpfP, MpfP] = [L(f, z1), L(f, z0), T(t, z0), T(t, z1)], g: [MpfP, MpfP, MpfP, MpfP] = [L(f, z0), L(f + up, z0), T(t + up, z0), T(t, z0)], r: [MpfP, MpfP, MpfP, MpfP] = [L(f + up, z1), L(f, z1), T(t, z1), T(t + up, z1)];
      for (const [Q, c] of [[q, MPF.moss], [u, MPF.dark], [g, MPF.honey], [r, MPF.honey]] as const) if (k < 0) b.quad(Q[0], Q[1], Q[2], Q[3], c, -1); else b.quad(Q[3], Q[2], Q[1], Q[0], c, -1); b.boxFaces(k > 0 ? 1 : 2, k * (e - 0.05), f + up / 2, (z0 + z1) / 2, 0.1, up, z1 - z0, MPF.honey);
    }
    for (const [P, d] of [[F, 0], [S[2], 0]] as const) mpfFace(b, P, [[-hx, y1, d], [hx, y1, d], [0, t, d]], MPF_OUT, W);
    const Q: MpfWall = (u, y, d) => F(u, y, d + 1.12), five = (u: number, y: number, r: number, turn: number, c: number, P = Q) => { for (const [a, l] of [[0, 1], [1.05, 0.9], [-1.05, 0.9], [2, 0.6], [-2, 0.6]]) { const g = Math.PI / 2 + turn + a, X = (q: number, w: number): MpfP => [u + Math.cos(g) * q * r - Math.sin(g) * w * r, y + Math.sin(g) * q * r + Math.cos(g) * w * r, a * 0.012 + 0.05]; mpfFace(b, P, [X(0, 0), X(l * 0.55, -0.24), X(l, 0), X(l * 0.55, 0.24)], MPF_OUT, a % 2 ? c : shade(c, 1.15)); } };
    five(0, t + 0.15, 1.05, 0, MPF.orange); for (const k of [-1, 1]) { five(k * (e - 0.35), f + 0.5, 0.95, -k * 1.1, leaf); five(k * 1.65, y1 + 0.75, 0.8, -k * 0.7, leaf, (u, y, d) => Q(u, y, d + 0.02)); const P = (u: number, y: number, d: number) => F(u, y, d + 0.02); five(k * 2.2, y0 + 0.9, 0.85, k * 2.6, leaf, P); five(k * 2.25, y1 - 0.75, 0.75, -k * 0.6, leaf, P); }
    // The cuckoo's door, and the cuckoo on its perch.
    mpfFace(b, F, [[-0.62, y1 + 0.2, 0.07], [0.62, y1 + 0.2, 0.07], [0.62, y1 + 1.25, 0.07], [0, y1 + 1.85, 0.07], [-0.62, y1 + 1.25, 0.07]], MPF_OUT, MPF.cream); for (const k of [-1, 1]) mpfFace(b, F, [[k * 0.62, y1 + 0.22, 0.08], [k * 0.62, y1 + 1.25, 0.08], [k * 1.05, y1 + 1.15, 0.5], [k * 1.05, y1 + 0.18, 0.5]], [-k, 0, 1], MPF.red); b.boxFaces(63, 0, y1 + 0.22, -hz - 0.55, 0.5, 0.1, 1.1, MPF.honey); mpfTurned(b, 5, 0, -hz - 0.75, [[y1 + 0.28, 0.12, 0x4f7f9a], [y1 + 0.55, 0.3, 0x4f7f9a], [y1 + 0.95, 0.2, MPF.cream], [y1 + 1.15, 0, MPF.cream]]); mpfFace(b, mpfWallAt(0, 0, MPF_SIDES[0], hz + 0.95), [[-0.08, y1 + 0.82, 0], [0.08, y1 + 0.82, 0], [0, y1 + 0.7, 0.28]], [0, 1, 1], MPF.amber);
    // The pendulum, a leaf on its rod, and the weights on their chains.
    const D = mpfWallAt(0, 0, MPF_SIDES[0], hz + 0.16); mpfBar(b, D, 0, y0 + 0.1, 0.42, 1.55, 0.12, 0, MPF.honey); five(0.45, 1.25, 0.72, 0.15, MPF.amber, D); for (const [u, y] of [[-1.05, 1.9], [1.3, 2.6]]) { mpfBar(b, D, u, y0, u, y + 0.5, 0.05, 0.01, MPF.iron); const [x, , z] = D(u, 0, 0.02); mpfTurned(b, 5, x, z, [[y - 0.75, 0, 0x5a3a28], [y - 0.35, 0.27, 0x6a4630], [y + 0.2, 0.24, 0x5a3a28], [y + 0.55, 0.05, 0x5a3a28]]); }
    // A chimney of rubble on the back slope.
    b.boxFaces(51, 1.5, 11.9, 1.2, 0.9, 3.6, 0.9, MPF.rock); b.box(1.5, 13.75, 1.2, 1.15, 0.2, 1.15, MPF.base);
  } else mpfFace(b, F, [[-0.34, y1 + 0.32, 0.085], [0.34, y1 + 0.32, 0.085], [0.34, y1 + 1.15, 0.085], [0, y1 + 1.5, 0.085], [-0.34, y1 + 1.15, 0.085]], MPF_OUT, MPF.glow);
  mpfDial(b, F, 6.85, 1.72, lit); for (const i of [1, 3]) for (const u of [-1.15, 1.15]) for (const y of [5, 7.3]) mpfLight(b, S[i], u, 0.45, y, y + 1.35, lit, MPF.cream); for (const u of [-1.4, 1.4]) mpfLight(b, S[2], u, 0.5, 5.6, 7.4, lit, MPF.cream); mpfLight(b, S[2], 0, 0.45, 10, 11.2, lit, MPF.cream, 0.4);
  if (lit) mpfRect(b, mpfWallAt(0, 0, MPF_SIDES[0], 2.08), -1.4, 1.4, 0.3, 3.1, -1.05, 0xa8582c);
}
// The old mill: two floors of rubble and one of dark boards under a steep clipped roof with a hoist gable, and at its end a great wheel in a stone race, fed by a timber flume on trestles.
function mpfOldMill(b: Batch, lit: boolean) {
  const X = 5.6, x0 = -3.4, z = 4.1, xc = x0 + 1.2, y1 = 6.2, y2 = 8.9, t = 14.4, S = [mpfWallAt(xc, 0, MPF_SIDES[0], z), mpfWallAt(xc, 0, 0, X), mpfWallAt(xc, 0, MPF_SIDES[2], z), mpfWallAt(xc, 0, Math.PI, X)], W = 0x6a3a2c;
  if (!lit) {
    b.boxFaces(51, xc, (y1 + MPF_DEEP) / 2, 0, X * 2, y1 - MPF_DEEP, z * 2, MPF.rock); S.forEach((P, i) => { const h = i % 2 ? z : X; mpfRect(b, P, -h - 0.1, h + 0.1, MPF_DEEP, 0.8, 0.1, MPF.base); mpfRect(b, P, -h - 0.25, h + 0.25, y1, y2, 0.25, i % 2 ? shade(W, 0.93) : W); mpfFace(b, P, [[-h - 0.25, y1, 0], [h + 0.25, y1, 0], [h + 0.25, y1, 0.25], [-h - 0.25, y1, 0.25]], [0, -1, 0], MPF.dark); mpfRect(b, P, -h - 0.3, h + 0.3, y1 - 0.02, y1 + 0.3, 0.3, MPF.honey); for (let k = 0, n = i % 2 ? 4 : 5; k < n; k++) { const u = -h + 0.7 + hash2(k, i, 5, 0x3b7) * (h * 2 - 1.4), y = 1 + hash2(k, i, 6, 0x3b7) * 4.6; mpfRect(b, P, u - 0.35, u + 0.35, y, y + 0.4, 0.02, shade(MPF.rock, k % 2 ? 0.82 : 1.14)); } });
    // The roof: long steep slopes whose two ends are clipped.
    const e = z + 0.85, a = X + 0.85, q = 1.9, yc = t - 2.1, zc = e * (t - yc) / (t - y2 + 0.5), f = y2 - 0.5; for (const k of [-1, 1]) {
      const P = mpfWallAt(xc, 0, k < 0 ? MPF_SIDES[0] : MPF_SIDES[2], 0); mpfFace(b, P, [[-a, f, e], [a, f, e], [a, yc, zc], [a - q, t, 0], [q - a, t, 0], [-a, yc, zc]], [0, 1, 1], k < 0 ? MPF.bark : shade(MPF.bark, 1.1)); mpfRect(b, P, -a, a, f - 0.28, f, e, MPF.honey); mpfFace(b, P, [[-a, f - 0.02, e], [a, f - 0.02, e], [a, f + 0.5, z], [-a, f + 0.5, z]], [0, -1, -0.5], MPF.dark);
      const Q = mpfWallAt(xc, 0, k < 0 ? Math.PI : 0, 0); mpfFace(b, Q, [[-zc, yc, a], [zc, yc, a], [0, t, a - q]], [0, 1, 1], shade(MPF.bark, 1.25)); mpfFace(b, Q, [[-zc, yc - 0.03, X], [zc, yc - 0.03, X], [zc, yc - 0.03, a], [-zc, yc - 0.03, a]], [0, -1, 0], MPF.dark); for (const j of [-1, 1]) mpfFace(b, Q, [[j * e, f - 0.03, X], [j * zc, yc - 0.03, X], [j * zc, yc - 0.03, a], [j * e, f - 0.03, a]], [-j, -1, 0], MPF.dark); mpfFace(b, Q, [[-z - 0.25, y2, X + 0.25], [z + 0.25, y2, X + 0.25], [zc - 0.1, yc, X + 0.25], [0.1 - zc, yc, X + 0.25]], MPF_OUT, shade(W, 0.93)); for (const j of [-1, 1]) mpfBar(b, Q, j * e, f, j * zc, yc, 0.32, a + 0.02 + j * 0.004, MPF.honey); }
    // The hoist gable over the front, its beam and a sack on the rope, and doors one over another.
    const G: MpfWall = (u, y, d) => S[0](u - 1.5, y, d + 0.6); for (const k of [-1, 1]) { mpfFace(b, G, [[k * 1.3, y2 - 0.3, 0], [k * 1.3, y2 + 1.9, 0], [k * 1.3, y2 + 1.9, -3], [k * 1.3, y2 - 0.3, -1]], [k, 0, 0], W); mpfFace(b, G, [[k * 1.75, y2 + 1.4, 0.7], [0, y2 + 4, 0.7], [0, y2 + 4, -4.4], [k * 1.75, y2 + 1.4, -3.2]], [k, 1, 0], k < 0 ? MPF.bark : shade(MPF.bark, 1.1)); mpfBar(b, G, k * 1.72, y2 + 1.3, 0, y2 + 3.9, 0.26, 0.72 + k * 0.004, MPF.honey); }
    mpfFace(b, G, [[-1.3, y2 - 0.6, 0], [1.3, y2 - 0.6, 0], [1.3, y2 + 2, 0], [0, y2 + 3.8, 0], [-1.3, y2 + 2, 0]], MPF_OUT, shade(W, 1.12)); mpfBeam(b, G(0, y2 + 3, 0), G(0, y2 + 3, 1.5), 0.24, MPF.dark); mpfBar(b, mpfWallAt(xc, 0, MPF_SIDES[0], 0), -1.5, y2 + 2.9, -1.5, 5.4, 0.06, z + 1.9, MPF.iron); { const [sx, , sz] = G(0, 0, 1.3); mpfTurned(b, 5, sx, sz, [[4.2, 0.3, 0xd8c49a], [4.7, 0.48, 0xd8c49a], [5.2, 0.36, 0xd8c49a], [5.5, 0.08, 0xd8c49a]]); }
    mpfRect(b, S[0], -2.35, -0.65, 3.4, 5.5, 0.06, MPF.red); mpfRect(b, S[0], -2.5, -0.5, 0, 2.6, 0.13, MPF.green);
    // The wheel on its axle at the end, the stone race under it, and the flume that brings the water.
    const wx = xc + X + 1.35, wy = 2.9, r = 3.3, n = 10, at = (i: number, g: number, x: number): MpfP => [x, wy + g * Math.sin(i / n * 2 * Math.PI), g * Math.cos(i / n * 2 * Math.PI)], o = wx + 0.65, c0 = wx - 0.65; for (let i = 0; i < n; i++) { b.quad(at(i, r, o), at(i, r - 0.65, o), at(i + 1, r - 0.65, o), at(i + 1, r, o), 0x8a5a3c, -1); b.quad(at(i, r, c0), at(i, r, o), at(i + 1, r, o), at(i + 1, r, c0), i % 2 ? 0x5a3a2c : 0x7a5038, -1); b.quad(at(i, r - 0.65, o), at(i, r - 0.65, c0), at(i + 1, r - 0.65, c0), at(i + 1, r - 0.65, o), 0x4a3024, -1); }
    for (const i of [0, 1, 2]) { const g = i * Math.PI / 3 + 0.26; mpfBar(b, mpfWallAt(0, 0, 0, wx + 0.45), -Math.cos(g) * 2.8, wy - Math.sin(g) * 2.8, Math.cos(g) * 2.8, wy + Math.sin(g) * 2.8, 0.28, i * 0.02, MPF.honey); } b.boxFaces(49, wx + 0.35, wy, 0, 1, 0.65, 0.65, MPF.iron);
    b.boxFaces(55, wx + 1.35, (0.9 + MPF_DEEP) / 2, 0, 0.6, 0.9 - MPF_DEEP, 9.6, MPF.base); b.quad([wx - 1.3, 0.45, -4.8], [wx - 1.3, 0.45, 4.8], [wx + 1.05, 0.45, 4.8], [wx + 1.05, 0.45, -4.8], MPF.water, -1); for (const k of [-1, 1]) b.boxFaces(k < 0 ? 38 : 22, wx - 0.12, (0.9 + MPF_DEEP) / 2, k * 4.95, 2.4, 0.9 - MPF_DEEP, 0.3, MPF.base);
    const fy = wy + r + 0.15; for (const k of [-1, 1]) b.boxFaces(55, wx + k * 0.6, fy + 0.35, 4.3, 0.14, 0.7, 9.2, 0x7a5038); b.boxFaces(8, wx, fy + 0.05, 4.3, 1.2, 0.1, 9.2, MPF.dark); b.quad([wx - 0.53, fy + 0.5, -0.3], [wx - 0.53, fy + 0.5, 8.9], [wx + 0.53, fy + 0.5, 8.9], [wx + 0.53, fy + 0.5, -0.3], MPF.water, -1); b.quad([wx + 0.5, fy + 0.45, -0.32], [wx - 0.5, fy + 0.45, -0.32], [wx - 0.5, 2.6, -r - 0.1], [wx + 0.5, 2.6, -r - 0.1], 0xc8dce0, -1);
    for (const zf of [5.6, 8.4]) for (const k of [-1, 1]) mpfBeam(b, [wx + k * 1.05, MPF_DEEP, zf], [wx + k * 0.55, fy, zf], 0.26, MPF.board);
    b.boxFaces(51, xc - X + 1.2, 12.6, 1.6, 1.2, 5, 1.2, MPF.rock); b.box(xc - X + 1.2, 15.2, 1.6, 1.5, 0.22, 1.5, MPF.base);
  }
  for (const u of [-4.5, 1, 3.4]) for (const y of [1.2, 3.8]) mpfLight(b, S[0], u, 0.5, y, y + 1.4, lit, u > 2 || y > 2 ? MPF.cream : 0xb8b0a4); for (const u of [-4.2, 0.9, 3.6]) mpfLight(b, (p, y, d) => S[0](p, y, d + 0.25), u, 0.5, 6.95, 8.3, lit, MPF.cream); mpfLight(b, (u, y, d) => S[0](u - 1.5, y, d + 0.6), 0, 0.5, y2 + 0.4, y2 + 1.9, lit, MPF.cream);
  for (const u of [-3.8, 0, 3.8]) { mpfLight(b, S[2], u, 0.55, 3.6, 5.1, lit, 0xb8b0a4); mpfLight(b, (p, y, d) => S[2](p, y, d + 0.25), u, 0.5, 6.95, 8.3, lit, MPF.cream); } for (const i of [1, 3]) { mpfLight(b, (p, y, d) => S[i](p, y, d + 0.25), 0, 0.85, 9.6, 11.1, lit, MPF.cream); if (i === 3) for (const u of [-1.9, 1.9]) mpfLight(b, S[3], u, 0.55, 2, 3.6, lit, 0xb8b0a4); }
}
const MPF_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [mpfLookout, mpfClockHouse, mpfOldMill];
const mpfMarks = (): CityMark[] => MPF_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["lookout", "clockhouse", "oldmill"][kind]}${i}`, at: [x, z, rot], draw(b) { MPF_MARK[kind](b, false); }, lights(b) { MPF_MARK[kind](b, true); } }));

export const MPF_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    mpfFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); MPF_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") mpfWorks(s, r, mpfCm(t)); },
    dock(r, _g, s, _rnd, t) { mpfDock(s, r, mpfCm(t)); },
    warehouse(r, _g, s, _rnd, t) { mpfWarehouse(s, r, mpfCm(t)); },
  },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope.)
  building(s, R, b, rnd) { drawHillHouse("alpinehill", s, R, b, rnd); },
  // A streetlight is a dark timber post on a stone foot, with an arm on a curved knee, from whose end a hipped lantern hangs over the road.
  lamp(s, x, z, hx, hz) {
    const y = CURB_H, l = Math.hypot(hx - x, hz - z), px = (hx - x) / l, pz = (hz - z) / l, a = Math.atan2(pz, px) + Math.PI / 4, G = MPF.dark, k = Math.min(1.1, l * 0.6);
    mpfBeam(s, [x, y, z], [x, 8.3, z], 0.24, G); mpfBeam(s, [x, 8.05, z], [hx + px * 0.2, 8.05, hz + pz * 0.2], 0.16, G);
    mpfTurned(s, 4, hx, hz, [[6.95, 0.2, MPF.lamp], [7.5, 0.34, MPF.lamp]], a, MPF_LAMP); mpfTurned(s, 4, hx, hz, [[7.49, 0.52, MPF.bark], [7.66, 0.3, MPF.bark], [8, 0, MPF.bark]], a);
    const fine = s.mark(), at = (u: number, q: number): MpfP => [x + px * u, q, z + pz * u];
    mpfBeam(s, at(0.05, 6.75), at(k * 0.45, 7.55), 0.13, G); mpfBeam(s, at(k * 0.45, 7.55), at(k, 7.99), 0.13, G); mpfTurned(s, 4, x, z, [[y, 0.42, MPF.rock], [y + 0.8, 0.32, MPF.rock], [y + 0.9, 0.12, MPF.rock]], a); mpfTurned(s, 4, x, z, [[8.28, 0.27, MPF.red], [8.62, 0, MPF.red]], a);
    s.fineFrom(fine);
  },
  marks: mpfMarks, markReach: 700,
};
