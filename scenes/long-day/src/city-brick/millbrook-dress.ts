// Millbrook's own drawing (docs/long-day-cities.md, "A city's own dressing"): the granite, clapboard and steep roofs of its
// works, docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of landmark.
// Every top-level name starts with "mbk", "MBK" or "Mbk", since the build joins all modules in one scope.
//
// Most of it is drawn through an MbkWall, which gives the point u m to the right and y m up on a wall and d m out of it. A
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
import { MBK_BOARDS, MBK_MARKS, MBK_SIGNS } from "./millbrook-look.ts";

type MbkP = readonly [number, number, number];
type MbkWall = (u: number, y: number, d: number) => MbkP;
const MBK = { white: 0xf0ebdc, granite: 0xa8a69e, base: 0x8f8e88, slate: 0x4a5560, plum: 0x5a5358, copper: 0x6f9484, cedar: 0x8a6a50, shingle: 0x9a8a74, iron: 0x2c3230, green: 0x2f4a3c, gold: 0xe0ae4a, pane: 0x5a7484, glow: 0xf2b458, lamp: 0xffe2a8, bronze: 0xa87a3a, wood: 0x6a4c38 };
const MBK_LIT = -6, MBK_LAMP = -2;   // the aux tags of a face that shines in its own colour after dark, and of a warm lamp
const mbkDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 150;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const mbkWallAt = (x: number, z: number, a: number, r: number): MbkWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function mbkFace(s: Batch, P: MbkWall, q: readonly MbkP[], n: MbkP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const MBK_OUT: MbkP = [0, 0, 1];
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
const mbkRect = (s: Batch, P: MbkWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
function mbkBar(s: Batch, P: MbkWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A picture cropped from a tile: the tile, and the crop's left, top, right and bottom in its 128 pixels. `n` repeats it along.
type MbkCrop = readonly [tile: number, x0: number, y0: number, x1: number, y1: number];
const MBK_SASH: MbkCrop = [FACADE.VICT_SASH, 41, 22, 87, 101], MBK_LIGHTS: MbkCrop = [FACADE.INDUSTRIAL + 3 * FACADE_KINDS, 0, 10, 128, 40];
function mbkPic(s: Batch, P: MbkWall, u0: number, u1: number, y0: number, y1: number, d: number, k: MbkCrop, cell: number, n = 1) {
  const a = P(u0, 0, d), b = P(u1, 0, d); s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, k[0], cell + k[1] / 128, n * (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A square beam between two points.
function mbkBeam(b: Batch, p: MbkP, q: MbkP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: MbkP, i: number): MbkP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
// A round tower of n facets about (x, z), turned by `r0`: its outline as height, radius and the colour of the band above.
type MbkTurn = readonly (readonly [y: number, r: number, c: number])[];
function mbkTurned(b: Batch, n: number, x: number, z: number, T: MbkTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): MbkP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o), 1, Math.sin(o)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
const mbkFacet = (n: number, i: number, x: number, z: number, r: number, turn = 0) => mbkWallAt(x, z, turn + (i + 0.5) / n * 2 * Math.PI, r * Math.cos(Math.PI / n));

// ---- roofs ------------------------------------------------------------------------------------------
// A cupola on a roof, `w` m wide, its foot sunk in the roof at y and its eaves `h` m up. Its kinds are 0 windows under a
// pyramid, 1 louvres under a flared copper cap and 2 an open belfry.
function mbkCupola(s: Batch, P: MbkWall, u: number, v: number, y: number, w: number, h: number, kind: number, c: number, cell: number) {
  const r = w / 2, t = y + h, S: [MbkP, MbkP, MbkP, MbkP] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  const box = (a: number, y0: number, y1: number, col: number) => { const K = [[-a, a], [a, a], [a, -a], [-a, -a]]; S.forEach((n, i) => { const [p, q] = K[i], [e, g] = K[(i + 1) % 4]; mbkFace(s, P, [[u + p, y0, q - v], [u + e, y0, g - v], [u + e, y1, g - v], [u + p, y1, q - v]], n, col); }); };
  const cap = (a: number, y0: number, b: number, y1: number, col: number) => { const K = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; S.forEach((n, i) => { const [p, q] = K[i], [e, g] = K[(i + 1) % 4], o: MbkP[] = [[u + p * a, y0, q * a - v], [u + e * a, y0, g * a - v]]; if (b > 0.01) o.push([u + e * b, y1, g * b - v]); o.push([u + p * b, y1, q * b - v]); mbkFace(s, P, o, [n[0], 0.6, n[2]], i % 2 ? col : shade(col, 1.1)); }); };
  if (kind === 2) { box(r, y, y + h * 0.5, MBK.white); for (const [a, b] of [[-1, 1], [1, 1]]) { const k = r - 0.1; mbkRect(s, P, u + a * k - 0.13, u + a * k + 0.13, y + h * 0.5, t, b * k - v, MBK.white); } box(r * 0.42, y + h * 0.5, t, 0x55504a); }
  else box(r, y, t, MBK.white);
  if (kind === 1) { cap(r * 1.28, t - 0.02, r * 0.5, t + w * 0.36, MBK.copper); cap(r * 0.5, t + w * 0.36, 0, t + w * 0.8, MBK.copper); } else cap(r * 1.28, t - 0.02, 0, t + w * 0.62, c);
  const n0 = s.mark(), Q: MbkWall = (a, b, d) => P(u + a, b, d + r - v), y1 = t - 0.22, y0 = t - Math.min(h * 0.55, w * 0.85);
  if (kind === 0) for (const k of [-1, 1]) mbkPic(s, Q, k * r * 0.46 - r * 0.32, k * r * 0.46 + r * 0.32, y0, y1, 0.03, MBK_SASH, cell + k + 2);
  else if (kind === 1) for (let i = 0; i < 3; i++) mbkRect(s, Q, -r * 0.62, r * 0.62, y0 + (y1 - y0) * i / 3, y0 + (y1 - y0) * (i + 0.6) / 3, 0.03, MBK.green);
  s.fineFrom(n0);
}
// The roof on a building's flat top: w m of front from -hw to hw and D m back from it, from the height y up, in the colour c over
// walls of `w`. Its kinds are 0 a long gable with its ridge in the middle or, as on a saltbox, near the front; 1 gables side by
// side to the street; 2 a gambrel with dormers; 3 a mill's trapdoor monitor; 4 a mansard with dormers; 5 a long gable with a
// pediment to the street; 6 a hipped roof under a belfry.
const MBK_ROOFS = 7;
function mbkRoof(s: Batch, P: MbkWall, kind: number, u0: number, u1: number, D: number, y: number, w: number, c: number, seed: number) {
  const W = u1 - u0, mid = (u0 + u1) / 2, h = (i: number) => hash2(seed, i, 0x3f, 0x3b1), cell = Math.floor(h(40) * 60), o = 0.42, b = D + 0.2, pale = mbkDark(w) || kind === 1 ? MBK.white : shade(w, 1.05);
  const F = (q: MbkP[], n: MbkP, col: number) => mbkFace(s, P, q.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col);
  const slope = (y0: number, v0: number, y1: number, v1: number, col: number, a = u0, e = u1) => F([[a, y0, v0], [e, y0, v0], [e, y1, v1], [a, y1, v1]], [0, 1, Math.sign(y1 - y0) * Math.sign(v0 - v1)], col);
  const ends = (q: [number, number][], col = w) => { for (const [u, k] of [[u0, -1], [u1, 1]]) F(q.map(([e, v]) => [u, e, v]), [k, 0, 0], col); };
  const back = shade(c, 1.1), rise = Math.min(4.7, D * 0.44), lone = (v: number, at: number, k = Math.floor(h(5) * 3)) => { const n = W > 24 && h(6) < 0.4 ? 2 : 1, q = Math.min(2.3, 1.3 + W * 0.045); for (let i = 0; i < n; i++) mbkCupola(s, P, mid + (n > 1 ? (i - 0.5) * W * 0.5 : 0) + 0.013, v, at, q, q * 1.15 + 0.5, k, c, cell + i * 4); };
  // A dormer whose front stands at v, over a roof that is steep there.
  const dormer = (u: number, v: number, y0: number, dw: number, dh: number, deep: number, i: number) => {
    const t = y0 + dh, q = dw / 2, p = t + dw * 0.38, n0 = s.mark(); mbkPic(s, P, u - q, u + q, y0, t, -v, MBK_SASH, cell + i);
    for (const k of [-1, 1]) { F([[u + k * q, y0, v], [u + k * q, t, v], [u + k * q, t, v + deep]], [k, 0, 0], pale); F([[u + k * (q + 0.14), t - 0.06, v - 0.14], [u, p, v - 0.14], [u, p, v + deep], [u + k * (q + 0.14), t - 0.06, v + deep]], [k, 1, 0], c); }
    F([[u - q - 0.14, t - 0.06, v - 0.13], [u + q + 0.14, t - 0.06, v - 0.13], [u, p, v - 0.13]], [0, 0, -1], MBK.white); s.fineFrom(n0);
  };
  if (kind === 0 || kind === 5) {
    const r = kind === 0 && h(2) < 0.5 ? D * 0.3 : D / 2, t = y + rise; slope(y, -o, t, r, c); slope(t, r, y, b, back); ends([[y, -o], [t, r], [y, b]]);
    if (kind === 0) {
      if (h(3) < 0.62) lone(r, t - 0.55, Math.floor(h(5) * 2)); else for (const k of [-0.32, 0.32]) { const q = P(mid + k * W, 0, -r); s.boxFaces(55, q[0], t + 0.3, q[2], 1.05, 2.2, 1.05, h(7) < 0.5 ? 0x9a5a48 : MBK.base); }
    } else {
      const q = Math.min(W * 0.24, 4.4), g = Math.min(q * 0.82, rise * 0.9), v = g * (r + o) / rise - o, e = -o - 0.05, hw = q * 0.34; F([[mid - q, y, e], [mid + q, y, e], [mid, y + g, e]], [0, 0, -1], w);
      for (const k of [-1, 1]) F([[mid + k * q, y, e], [mid, y + g, e], [mid, y + g, v]], [k, 1, 0], c);
      const n0 = s.mark(), Q: MbkWall = (u, a, d) => P(mid + u, a, d - e); for (const k of [-1, 1]) mbkBar(s, Q, k * (q + 0.1), y + 0.07, 0, y + g + 0.08, 0.3, 0.03 + (k + 1) * 0.006, MBK.white);
      mbkFace(s, Q, [[-hw, y + g * 0.16, 0.05], [hw, y + g * 0.16, 0.05], [hw * 0.62, y + g * 0.47, 0.05], [0, y + g * 0.58, 0.05], [-hw * 0.62, y + g * 0.47, 0.05]], MBK_OUT, MBK.lamp - 0x503820, -5); s.fineFrom(n0);
      if (h(3) < 0.4) lone(r, t - 0.55, 1);
    }
  } else if (kind === 1) {
    const n = Math.max(1, Math.min(3, Math.round(W / 9))), p = W / n, g = Math.min(4.2, p * 0.46), T = [y, y + 0.02];
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, e = a + p, m = a + p / 2, t = y + g * (n === 3 && i === 1 ? 1.18 : 1), q = Math.min(0.75, p * 0.12);
      F([[a, y, 0], [e, y, 0], [m, t, 0]], [0, 0, -1], w); F([[a, y, D], [e, y, D], [m, t, D]], [0, 0, 1], w);
      F([[a, y, -0.2], [m, t, -0.2], [m, t, b], [a, y, b]], [-1, 1, 0], c); F([[e, y, -0.2], [m, t, -0.2], [m, t, b], [e, y, b]], [1, 1, 0], back);
      const n0 = s.mark(); mbkPic(s, P, m - q, m + q, y + g * 0.14, y + g * 0.14 + q * 2.5, 0.03, MBK_SASH, cell + i);
      for (const k of [-1, 1]) mbkBar(s, P, m + k * (p / 2 - 0.02), T[0] - 0.03, m, t - 0.03, 0.34, 0.21 + (k + 1) * 0.006, MBK.white); s.fineFrom(n0);
    }
  } else if (kind === 2) {
    const k1 = Math.min(1.9, D * 0.17), y1 = y + 2.5, t = y1 + Math.min(1.9, (D / 2 - k1) * 0.36), r = D / 2; slope(y, -o, y1, k1, c); slope(y1, k1, t, r, back); slope(t, r, y1, D - k1, c); slope(y1, D - k1, y, b, back); ends([[y, -o], [y1, k1], [t, r], [y1, D - k1], [y, b]]);
    const n = Math.max(1, Math.min(3, Math.round(W / 7.6))); for (let i = 0; i < n; i++) dormer(u0 + W * (i + 0.5) / n, 0.02, y + 0.42, 1.25, 1.5, 1.5, i);
  } else if (kind === 3) {
    const k = D * 0.3, y1 = y + k * 0.34, t = y1 + 1.35, top = t + D * 0.2 * 0.42, e = 0.9; slope(y, -o, y1, k, c); slope(y1, D - k, y, b, back);
    F([[u0, y1, k], [u1, y1, k], [u1, y1, D - k], [u0, y1, D - k]], [0, 1, 0], c); ends([[y, -o], [y1, k], [y1, D - k], [y, b]]);
    const a = u0 + e, f = u1 - e, n = Math.max(1, Math.round((f - a) / 3.6)); mbkPic(s, P, a, f, y1, t, -k - 0.02, MBK_LIGHTS, cell, n); F([[a, y1, D - k - 0.02], [f, y1, D - k - 0.02], [f, t, D - k - 0.02], [a, t, D - k - 0.02]], [0, 0, 1], MBK.white);
    for (const [u, q] of [[a, -1], [f, 1]]) F([[u, y1, k + 0.02], [u, t, k + 0.02], [u, top, D / 2], [u, t, D - k - 0.02], [u, y1, D - k - 0.02]], [q, 0, 0], w);
    slope(t - 0.05, k - 0.35, top + 0.03, D / 2, c, a - 0.3, f + 0.3); slope(top + 0.03, D / 2, t - 0.05, D - k + 0.35, back, a - 0.3, f + 0.3);
    const n0 = s.mark(); mbkRect(s, P, a - 0.3, f + 0.3, t - 0.24, t - 0.05, 0.36 - k, MBK.white); s.fineFrom(n0);
  } else if (kind === 4) {
    const q = Math.min(1.15, W * 0.1), y1 = y + 2.75, A: MbkP[] = [[u0, y, -o], [u1, y, -o], [u1, y, b], [u0, y, b]], T: MbkP[] = [[u0 + q, y1, q - o], [u1 - q, y1, q - o], [u1 - q, y1, b - q], [u0 + q, y1, b - q]], N: MbkP[] = [[0, 0.4, -1], [1, 0.4, 0], [0, 0.4, 1], [-1, 0.4, 0]];
    for (let i = 0; i < 4; i++) F([A[i], A[(i + 1) % 4], T[(i + 1) % 4], T[i]], N[i], i % 2 ? shade(c, 1.12) : c);
    F(T, [0, 1, 0], shade(c, 1.2)); mbkRect(s, P, u0 + q - 0.1, u1 - q + 0.1, y1 - 0.12, y1 + 0.16, o - q + 0.12, MBK.white);
    const n = Math.max(1, Math.min(3, Math.round(W / 6.6))); for (let i = 0; i < n; i++) dormer(u0 + q + (W - 2 * q) * (i + 0.5) / n, -0.16, y + 0.4, 1.3, 1.55, 1.05, i);
  } else {
    const t = y + Math.min(3.8, D * 0.32), r = D / 2, q = Math.min(W * 0.36, D * 0.5); F([[u0, y, -o], [u1, y, -o], [u1 - q, t, r], [u0 + q, t, r]], [0, 1, -1], c); F([[u0, y, b], [u1, y, b], [u1 - q, t, r], [u0 + q, t, r]], [0, 1, 1], back);
    F([[u0, y, -o], [u0, y, b], [u0 + q, t, r]], [-1, 1, 0], back); F([[u1, y, -o], [u1, y, b], [u1 - q, t, r]], [1, 1, 0], back);
    lone(r, t - 0.4, 2);
  }
}

// ---- walls ------------------------------------------------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const MBK_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function mbkSide(t: Trim, k: number): [MbkWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [mbkWallAt(x, z, MBK_ANG[k], a), b, a * 2] : [mbkWallAt(x, z, MBK_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const mbkCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// How a works is clad: its lower and upper walls, whether each is granite, and its roofs' colour.
interface MbkClad { lo: number; hi: number; loStone: boolean; hiStone: boolean; roof: number; door: number }
const MBK_CLADS: readonly MbkClad[] = [
  { lo: 0xf0ebdc, hi: 0xf0ebdc, loStone: false, hiStone: false, roof: MBK.slate, door: MBK.green },
  { lo: 0xaaa89f, hi: 0xaaa89f, loStone: true, hiStone: true, roof: MBK.plum, door: 0x7a2f2c },
  { lo: 0xa8452f, hi: 0xa8452f, loStone: false, hiStone: false, roof: 0x5a5a58, door: MBK.white },
  { lo: 0x9f9d96, hi: 0x9aaa86, loStone: true, hiStone: false, roof: 0x6a6258, door: 0x3a4a44 },
  { lo: 0xd6b868, hi: 0xd6b868, loStone: false, hiStone: false, roof: MBK.slate, door: 0x5a3a30 },
  { lo: 0xb8b2a4, hi: 0xb8b2a4, loStone: true, hiStone: true, roof: 0x6f7a72, door: 0x2f4468 },
  { lo: 0x7f98a8, hi: 0x7f98a8, loStone: false, hiStone: false, roof: MBK.cedar, door: 0xe8e0cc },
];
const mbkTile = (stone: boolean, v: number) => stone ? FACADE.VICT_SASH + FACADE_KINDS * (2 + v % 2) : FACADE.SIDING + FACADE_KINDS * (v % 4);
const mbkBays = (w: number) => Math.max(1, Math.round(w / 3.3));

// ---- the works, docks and warehouses -------------------------------------------------------------------
// A works in a yard, inside a block: walls of a tile each and a steep roof, whose kinds are 0 a gable, 1 a saltbox, 2 a hipped
// roof and 3 a gambrel. A block has up to 71 of them, and all its trim must come to under contents.ts TRIM_MAX triangles, or
// what is drawn last goes without: this is 14 to 18 of them.
function mbkYard(s: Batch, t: Trim, i: number, seed: number) {
  const k = t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1, [P, hw, D] = mbkSide(t, k), o = 0.05, y1 = t.top + 0.68, v = Math.floor(hash2(seed, 1, 0x5a, 0x3b1) * 12), K = MBK_CLADS[(i * 2 + 3) % 7], kind = t.high > t.top + 2 ? 3 : [0, 2, 0, 1, 3, 0, 1][i % 7];
  for (let j = 0; j < 4; j++) { const [Q, h] = mbkSide(t, j); mbkRect(s, Q, -h - o, h + o, CURB_H, y1, o, K.hi, mbkTile(K.hiStone, v), mbkBays(h * 2), 2); }
  const u0 = -hw - 0.2, u1 = hw + 0.2, b = D + 0.3, F = (q: MbkP[], n: MbkP, col: number) => mbkFace(s, P, q.map(([u, e, w]) => [u, e, -w] as const), [n[0], n[1], -n[2]], col), rise = Math.min(4, D * 0.42), q = kind === 2 ? Math.min(hw * 0.6, D * 0.5) : 0, r = kind === 1 ? D * 0.3 : D / 2;
  const L: [number, number][] = kind === 3 ? [[y1, -0.3], [y1 + 2.2, D * 0.17], [y1 + 2.2 + D * 0.12, r], [y1 + 2.2, D * 0.83], [y1, b]] : [[y1, -0.3], [y1 + rise, r], [y1, b]];
  for (let j = 0; j + 1 < L.length; j++) { const [e, w] = L[j], [f, x] = L[j + 1], a = f > e ? 0 : q, c = f > e ? q : 0; F([[u0 + a, e, w], [u1 - a, e, w], [u1 - c, f, x], [u0 + c, f, x]], [0, 1, Math.sign(e - f)], j < L.length / 2 - 0.5 ? K.roof : shade(K.roof, 1.1)); }
  for (const [u, g] of [[u0, 1], [u1, -1]]) F(L.map(([e, w], j) => [u + (q && j === 1 ? g * q : 0), e, w]), [-g, q ? 1 : 0, 0], q ? shade(K.roof, 1.05) : K.hi);
}
// A works on a lot. Its roof and its cladding go by where it stands along its street or in its yard, so that two side by side
// have different ones.
function mbkWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0x3b1) * 49), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540);
  const [P, hw, D] = mbkSide(t, 2), o = 0.05, y0 = CURB_H, y1 = t.top, H = y1 - y0, seed = Math.floor(hash2(ax * 13 + i, az, 0x5b, 0x3b1) * 1e6), v = Math.floor(hash2(seed, 1, 0x5a, 0x3b1) * 12), K = MBK_CLADS[(Math.floor(base / 7) + i * 2) % 7];
  if (yard) { mbkYard(s, t, i, seed); return; }
  // (The clutter on its flat top must stay under the roof, so a building with a stair head there has a steep one.)
  const kind = t.high > y1 + 2 ? [2, 4, 2, 4, 2, 4, 4][(base + i) % 7] : (base + i) % MBK_ROOFS;
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02, foot = CURB_H + 0.85, ym = Math.max(head + 0.12, y0 + H * 0.5), trim = mbkDark(K.hi) || K.hi === MBK.white ? MBK.white : 0xe8e2d2;
  for (const [p, q] of [[-hw, a], [b, hw]]) { if (!K.loStone) mbkRect(s, P, p, q, y0, foot, o + 0.05, MBK.base, FACADE.VICT_PLAIN + 64, mbkBays(q - p), 0.3); mbkRect(s, P, p, q, K.loStone ? y0 : foot, ym, o, K.lo, mbkTile(K.loStone, v), mbkBays(q - p), 1); }
  mbkRect(s, P, -hw, hw, ym, y1, o, K.hi, mbkTile(K.hiStone, v + 1), mbkBays(hw * 2), 1);
  mbkRect(s, P, a, b, head, ym, o + 0.03, trim); mbkRect(s, P, a, b, y0, head, 0.03, K.door);
  // The side walls and the back, which show at a corner and across a yard, and the board under the roof, all up over the parapet.
  const yb = y1 + 0.95; mbkRect(s, P, -hw - 0.1, hw + 0.1, y1 - 0.04, yb, 0.1, trim);
  for (const k of [0, 1, 3]) {
    const [Q, h] = mbkSide(t, k), lo = K.lo === K.hi ? y0 : ym; mbkRect(s, Q, -h - o, h + o, lo, yb, o, K.hi, mbkTile(K.hiStone, v + 1), mbkBays(h * 2), lo === y0 ? 2 : 1);
    if (lo > y0) mbkRect(s, Q, -h - o, h + o, y0, ym, o, K.lo, mbkTile(K.loStone, v), mbkBays(h * 2), 1);
  }
  // The board along the eaves.
  const e = kind === 1 ? 0.2 : 0.42; mbkRect(s, P, -hw - 0.12, hw + 0.12, yb - 0.2, yb, e, MBK.white);
  const fine = s.mark();
  if (!K.hiStone) for (const k of [-1, 1]) mbkRect(s, P, k * (hw - 0.19) - 0.19, k * (hw - 0.19) + 0.19, K.loStone ? ym : foot, y1 - 0.04, o + 0.035, trim);
  if (K.lo !== K.hi) mbkRect(s, P, b, hw - 0.4, ym - 0.12, ym + 0.12, o + 0.05, trim), mbkRect(s, P, -hw + 0.4, a, ym - 0.12, ym + 0.12, o + 0.05, trim);
  // The doors' two leaves, each braced.
  const brace = mbkDark(K.door) ? MBK.white : shade(K.door, 0.62);
  for (const [p, q] of [[a + 0.1, (a + b) / 2 - 0.03], [(a + b) / 2 + 0.03, b - 0.1]]) { mbkBar(s, P, p, y0 + 0.12, q, head - 0.3, 0.14, 0.045, brace); }
  s.fineFrom(fine);
  mbkRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K.hi, K.roof, seed);
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function mbkDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x3b1), K = MBK_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, yb = y1 + 0.95;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = mbkSide(t, k), turn = (k - t.front + 4) % 4, y0 = turn === 0 ? 6.02 : CURB_H + 0.01, n = Math.max(1, Math.round((y1 - y0) / 3.6));
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    const wall = (a: number, b: number, plain = false) => mbkRect(s, P, a, b, y0, y1, o, K.hi, plain ? FACADE.VICT_PLAIN + 64 : mbkTile(K.hiStone, v), mbkBays(b - a), plain ? (y1 - y0) / 3 : n);
    if (turn === 0) { wall(-hw - o, -5.4); wall(-5.4, 5.4, true); wall(5.4, hw + o); } else wall(-hw - o, hw + o);
    mbkRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, saw || tall ? y1 + 0.7 : yb, 0.13, MBK.white);
  }
  if (saw) return;
  const [P, hw, D] = mbkSide(t, t.front), kind = [0, 1, 5, 3, 6][Math.floor(h(3) * 5)];
  if (!tall) { mbkRect(s, P, -hw - 0.15, hw + 0.15, yb - 0.2, yb, kind === 1 ? 0.2 : 0.42, MBK.white); mbkRoof(s, P, kind, -hw - 0.15, hw + 0.15, D, yb, K.hi, K.roof, seed); }
}
// A grid block's warehouse: its walls over the dock doors' height, and a monitor down its roof, over its vents.
function mbkWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0x3b1) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x3b1), K = MBK_CLADS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y0 = CURB_H + 5.03, y1 = t.top;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = mbkSide(t, k); mbkRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, y1 + 0.7, 0.13, MBK.white);
    if (r.ghost !== k) mbkRect(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, K.hi, mbkTile(K.hiStone, v), mbkBays(hw * 2), Math.max(1, Math.round((y1 - y0) / 3.6)));   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
  }
  const [P, hw, W] = mbkSide(t, 1), u1 = hw - (r.extra === "tanks" ? 6.4 : 1), Q: MbkWall = (u, y, d) => P(u, y, d - W / 2 + 3.4);
  mbkRoof(s, Q, 3, -hw + 1, u1, 6.8, y1 + 0.12, MBK.white, K.roof, seed);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const mbkBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const MBK_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a spindle, wound with thread
  [[0, 0.5, 0.01, 0.5, 0.99, 0.08], [1, 0.5, 0.24, 0.78, 0.48, 0.5, 0.86, 0.22, 0.48], mbkBox(0, 0.3, 0.12, 0.7, 0.22)],
  // a sheep
  [[0, 0.16, 0.34, 0.66, 0.34, 0.76, 0.72, 0.08, 0.72], [0, 0.2, 0.74, 0.64, 0.74, 0.14], [1, 0.7, 0.5, 0.94, 0.46, 0.96, 0.68, 0.7, 0.82], [1, 0.26, 0.08, 0.26, 0.36, 0.1], [1, 0.58, 0.08, 0.58, 0.36, 0.1]],
  // a spinning wheel's wheel
  [[0, 0.5, 0.02, 0.98, 0.5, 0.5, 0.98, 0.02, 0.5], mbkBox(0, 0.16, 0.16, 0.84, 0.84), [2, 0.5, 0.16, 0.84, 0.5, 0.5, 0.84, 0.16, 0.5], [1, 0.5, 0.1, 0.5, 0.9, 0.08], [1, 0.1, 0.5, 0.9, 0.5, 0.08]],
  // a swan
  [[0, 0.24, 0.16, 0.76, 0.16, 0.99, 0.56, 0.2, 0.44], [0, 0.28, 0.36, 0.2, 0.82, 0.12], [0, 0.18, 0.84, 0.4, 0.86, 0.13], [1, 0.4, 0.86, 0.54, 0.78, 0.08], [1, 0.06, 0.08, 0.94, 0.08, 0.07]],
  // a mortar and its pestle
  [[1, 0.52, 0.56, 0.84, 0.97, 0.12], [0, 0.28, 0.26, 0.72, 0.26, 0.92, 0.66, 0.08, 0.66], mbkBox(0, 0.28, 0.06, 0.72, 0.2)],
  // a teapot
  [[0, 0.3, 0.12, 0.68, 0.12, 0.8, 0.62, 0.18, 0.62], [1, 0.32, 0.66, 0.66, 0.66, 0.54, 0.86, 0.44, 0.86], [0, 0.74, 0.3, 0.98, 0.66, 0.11], [0, 0.22, 0.56, 0.04, 0.48, 0.08], [0, 0.04, 0.5, 0.26, 0.2, 0.08]],
  // a whale, spouting
  [[0, 0.1, 0.2, 0.62, 0.2, 0.8, 0.44, 0.04, 0.58], [0, 0.7, 0.36, 0.88, 0.66, 0.12], [0, 0.72, 0.8, 0.99, 0.62, 0.12], [1, 0.24, 0.62, 0.24, 0.9, 0.07], [1, 0.1, 0.92, 0.38, 0.92, 0.07]],
  // an apple
  [[0, 0.32, 0.06, 0.5, 0.12, 0.5, 0.72, 0.06, 0.6], [0, 0.5, 0.12, 0.68, 0.06, 0.94, 0.6, 0.5, 0.72], [1, 0.5, 0.68, 0.54, 0.94, 0.07], [1, 0.56, 0.78, 0.76, 0.76, 0.88, 0.92, 0.68, 0.94]],
  // an open book
  [[0, 0.04, 0.24, 0.48, 0.14, 0.48, 0.74, 0.04, 0.84], [0, 0.52, 0.14, 0.96, 0.24, 0.96, 0.84, 0.52, 0.74], [2, 0.12, 0.6, 0.4, 0.54, 0.06], [2, 0.6, 0.54, 0.88, 0.6, 0.06], [1, 0.5, 0.06, 0.5, 0.8, 0.07]],
  // a boot
  [[0, 0.2, 0.16, 0.94, 0.16, 0.86, 0.42, 0.2, 0.46], [0, 0.2, 0.4, 0.58, 0.4, 0.62, 0.97, 0.18, 0.97], mbkBox(1, 0.18, 0.04, 0.94, 0.14), mbkBox(1, 0.17, 0.82, 0.62, 0.92)],
  // a pineapple
  [[1, 0.5, 0.02, 0.76, 0.32, 0.5, 0.68, 0.24, 0.32], [2, 0.5, 0.2, 0.63, 0.34, 0.5, 0.5, 0.37, 0.34], [0, 0.5, 0.62, 0.5, 0.99, 0.12], [0, 0.48, 0.62, 0.24, 0.88, 0.1], [0, 0.52, 0.62, 0.76, 0.88, 0.1]],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
];
const mbkBoardOf = (v: number) => MBK_BOARDS[Math.floor(v / MBK_SIGNS) % MBK_BOARDS.length];
const mbkPaints = (c: number) => c === 0xb8903c ? [0x2c2a28, 0xf8eed4, c] : mbkDark(c) ? [0xf4ead2, MBK.gold, c] : [0x2f3f50, 0xa8452f, c];
// An emblem on a wall, `h` m square about (u, y).
function mbkEmblem(s: Batch, P: MbkWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  MBK_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, MBK_LIT);
    else mbkBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, MBK_LIT);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of an mbkFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type MbkHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A quarter-board, as a ship carries her name on: a long carved board with a gilt edge, a shell at each end, an emblem in
// its middle and gilt bars for its words.
const mbkQuarter: MbkHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: MbkWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = mbkBoardOf(v), paints = mbkPaints(c), m = (a + e) / 2, ym = (y0 + y1) / 2, rim = c === 0xb8903c ? 0x4a3420 : MBK.gold;
  const O = (g: number, d: number): MbkP[] => { const q = h * 0.42; return [[a + q, y0 + g, d], [e - q, y0 + g, d], [e - g * 1.3, ym - h * 0.17, d], [e - g * 1.3, ym + h * 0.17, d], [e - q, y1 - g, d], [a + q, y1 - g, d], [a + g * 1.3, ym + h * 0.17, d], [a + g * 1.3, ym - h * 0.17, d]]; };
  mbkFace(s, P, O(0, 0.0767), MBK_OUT, rim); mbkFace(s, P, O(0.065, 0.0923), MBK_OUT, c, MBK_LIT);
  const fine = s.mark(), q = h * 0.42;
  s.quad(P(a + q, y1, 0.0767), P(e - q, y1, 0.0767), P(e - q, y1, 0), P(a + q, y1, 0), rim, -1); s.quad(P(a + q, y0, 0), P(e - q, y0, 0), P(e - q, y0, 0.0767), P(a + q, y0, 0.0767), rim, -1);
  // The shells: three ribs that spread towards the board's end.
  for (const [x, k] of [[a, 1], [e, -1]]) for (const j of [-1, 0, 1]) mbkBar(s, P, x + k * h * 0.56, ym + j * h * 0.05, x + k * h * (0.14 + Math.abs(j) * 0.1), ym + j * h * 0.27, h * 0.12, 0.1013, paints[1], MBK_LIT);
  mbkEmblem(s, P, m, ym, h * 0.74, 0.1093, v % MBK_SIGNS, paints);
  for (const [p, g] of [[a + h * 0.72, m - h * 0.52], [m + h * 0.52, e - h * 0.72]]) if (g - p > 0.3) { mbkRect(s, P, p, g, ym - h * 0.02, ym + h * 0.17, 0.1013, paints[0], MBK_LIT); const l = (g - p) * 0.62; mbkRect(s, P, (p + g - l) / 2, (p + g + l) / 2, ym - h * 0.24, ym - h * 0.14, 0.1013, paints[1], MBK_LIT); }
  s.fineFrom(fine);
};
// An oval, an arched or a scrolled board that hangs from a wrought-iron arm over the pavement, its emblem on both sides. Each
// outline runs round from its foot, by the board's height, and goes with the emblem's middle and size.
const MBK_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[-0.2, 0], [0.2, 0], [0.46, 0.27], [0.46, 0.73], [0.2, 1], [-0.2, 1], [-0.46, 0.73], [-0.46, 0.27]], y: 0.5, k: 0.64 },
  { at: [[-0.4, 0], [0.4, 0], [0.4, 0.66], [0.2, 0.96], [-0.2, 0.96], [-0.4, 0.66]], y: 0.43, k: 0.62 },
  { at: [[0, 0], [0.38, 0.2], [0.44, 0.8], [0.16, 1], [-0.16, 1], [-0.44, 0.8], [-0.38, 0.2]], y: 0.54, k: 0.6 },
];
const mbkHanger: MbkHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = mbkBoardOf(v), paints = mbkPaints(c), zm = -o - 0.18 - h * 0.48, H = MBK_HANGERS[Math.floor(v / 5) % 3], y = y1 + 0.13, t = 0.035, side = (k: number): MbkWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) mbkFace(s, side(k), H.at.map(([p, q]) => [p * h, y0 + q * h, 0] as const), MBK_OUT, c, MBK_LIT);
  const fine = s.mark(), rim = c === 0xb8903c ? 0x4a3420 : MBK.gold;
  H.at.forEach(([p, q], i) => { const [g, f] = H.at[(i + 1) % H.at.length]; s.quad([x + t, y0 + q * h, zm - p * h], [x - t, y0 + q * h, zm - p * h], [x - t, y0 + f * h, zm - g * h], [x + t, y0 + f * h, zm - g * h], rim, -1); });
  for (const k of [-1, 1]) mbkEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.012, v % MBK_SIGNS, paints);
  // The arm, and the scroll that carries it.
  s.boxFaces(3, x, y, (zm - h * 0.5 - o) / 2, 0.05, 0.05, h * 0.5 - o - zm, MBK.iron); s.boxFaces(12, x, y, (zm - h * 0.5 - o) / 2, 0.05, 0.05, h * 0.5 - o - zm, MBK.iron);
  for (const k of [-1, 1]) mbkBar(s, (u, q, d) => [x + k * (0.02 + d), q, -o - 0.02 - (k > 0 ? u : -u)], k * 0.02, y + 0.34, k * h * 0.62, y + 0.02, 0.045, 0, MBK.iron);
  s.fineFrom(fine);
};
// A square carriage lantern by a door: glass that widens upward in an iron cap and foot, on a plate.
const mbkDoorLamp: MbkHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.21, fine = s.mark(), q = Math.PI / 4;
  s.boxFaces(39, x, y0 - 0.02, -o - 0.02, 0.13, 0.5, 0.04, MBK.iron); s.boxFaces(15, x, y0 - 0.2, (z - o) / 2, 0.045, 0.045, -z - o, MBK.iron);
  mbkTurned(s, 4, x, z, [[y0 - 0.16, 0.1, MBK.lamp], [y0 + 0.16, 0.17, MBK.lamp]], q, MBK_LIT);
  mbkTurned(s, 4, x, z, [[y0 - 0.23, 0.05, MBK.iron], [y0 - 0.16, 0.12, MBK.iron]], q); mbkTurned(s, 4, x, z, [[y0 + 0.155, 0.21, MBK.iron], [y0 + 0.32, 0.04, MBK.iron], [y0 + 0.4, 0, MBK.iron]], q);
  s.fineFrom(fine);
};
const MBK_HUNG: readonly (MbkHung | null)[] = [null, mbkQuarter, mbkHanger, mbkDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes and lamps alone, a little proud, which
// are what shines after dark. The feet go 3 m into the ground for a slope.
const MBK_DEEP = -3, MBK_SIDES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // (the walls that face -z, +x, +z and -x)
// A window whose head rises `rise` m in an arch, or its light.
function mbkLight(b: Batch, P: MbkWall, u: number, hw: number, y0: number, y1: number, rise: number, lit: boolean, frame?: number, glow = MBK.glow) {
  const at = (g: number, d: number): MbkP[] => { const h = hw + g, L: MbkP[] = [[u - h, y0 - g, d], [u + h, y0 - g, d]]; if (rise < 0.05) return [...L, [u + h, y1 + g, d], [u - h, y1 + g, d]]; const e = y1 - rise; return [...L, [u + h, e, d], [u + h * 0.6, y1 - rise * 0.2 + g, d], [u - h * 0.6, y1 - rise * 0.2 + g, d], [u - h, e, d]]; };
  if (lit) { mbkFace(b, P, at(-0.05, 0.13), MBK_OUT, glow); return; }
  if (frame !== undefined) mbkFace(b, P, at(0.2, 0.035), MBK_OUT, frame);
  mbkFace(b, P, at(0, 0.075), MBK_OUT, MBK.pane);
}
// A clock's face with its hands.
function mbkClock(b: Batch, P: MbkWall, y: number, r: number, lit: boolean) {
  const face = (R: number, d: number, c: number) => mbkFace(b, P, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [R * Math.cos((i + 0.5) * Math.PI / 4), y + R * Math.sin((i + 0.5) * Math.PI / 4), d] as const), MBK_OUT, c);
  if (lit) face(r * 0.96, 0.15, 0xfff0c0); else { face(r * 1.2, 0.05, MBK.gold); face(r, 0.1, 0x2a3440); }
  const d = lit ? 0.18 : 0.13, c = lit ? 0x2a2426 : MBK.gold; mbkBar(b, P, 0, y, 0, y + r * 0.8, r * 0.13, d, c); mbkBar(b, P, 0, y, r * 0.5, y - r * 0.26, r * 0.15, d + 0.02, c);
}
// A bell on its beam, h m tall, its mouth at y; and after dark the light on it.
function mbkBellAt(b: Batch, x: number, y: number, z: number, r: number, lit: boolean) {
  const g = lit ? 0.05 : 0; mbkTurned(b, 6, x, z, [[y, r + g, lit ? 0xf0a848 : MBK.gold], [y + r * 0.3, r * 0.84 + g, lit ? 0xc88838 : MBK.bronze], [y + r * 1.3, r * 0.52 + g, lit ? 0xa06a2a : MBK.bronze], [y + r * 1.6, 0, lit ? 0xa06a2a : MBK.bronze]]);
}
// A gabled roof along z over x -hw..hw and z z0..z1.
function mbkGabled(b: Batch, hw: number, z0: number, z1: number, y: number, t: number, over: number, c: number, wall: number) {
  const e = hw + over, f = y - over * (t - y) / hw;
  b.quad([-e, f, z0 - over], [-e, f, z1 + over], [0, t, z1 + over], [0, t, z0 - over], c, -1); b.quad([e, f, z1 + over], [e, f, z0 - over], [0, t, z0 - over], [0, t, z1 + over], shade(c, 1.1), -1);
  b.tri(-hw, y, z0, hw, y, z0, 0, t - 0.04, z0, wall, [0, 0, -1]); b.tri(-hw, y, z1, hw, y, z1, 0, t - 0.04, z1, wall, [0, 0, 1]);
}
// The meeting house's steeple: a square clapboard tower with a clock, an open belfry, an eight-sided lantern and a spire, before
// the end of the hall.
function mbkSteeple(b: Batch, lit: boolean) {
  const R = 2.5, z0 = -2.6, zt = z0 + R, W = MBK.white, sh = 0xdad4c4;
  if (!lit) {
    b.boxFaces(55, 0, (0.9 + MBK_DEEP) / 2, zt, 5.5, 0.9 - MBK_DEEP, 5.5, MBK.base); b.boxFaces(51, 0, 6.35, zt, R * 2, 11.1, R * 2, W);
    for (const [y, w, h] of [[7.35, 5.3, 0.36], [12.05, 6, 0.7]]) b.box(0, y, zt, w, h, w, sh);
    // The belfry: four posts, an arch on each side and a rail between them.
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxFaces(51, x * 1.72, 14.6, zt + z * 1.72, 0.72, 4.5, 0.72, W);
    for (const a of MBK_SIDES) {
      const P = mbkWallAt(0, zt, a, 1.98); for (const k of [-1, 1]) for (const d of [0, -0.5]) mbkFace(b, P, [[k * 1.38, 16.8, d], [0, 16.8, d], [k * 0.7, 16.35, d], [k * 1.38, 15.4, d]], [0, 0, d < 0 ? -1 : 1], W);
      mbkRect(b, P, -1.4, 1.4, 12.4, 13.05, -0.04, W); mbkRect(b, mbkWallAt(0, zt, a + Math.PI, -1.86), -1.4, 1.4, 12.4, 13.05, 0, sh);
    }
    b.box(0, 17.05, zt, 5, 0.56, 5, sh);
    mbkTurned(b, 8, 0, zt, [[17.3, 1.8, W], [20.3, 1.8, W], [20.32, 2.1, sh], [20.7, 2.1, sh], [20.75, 1.7, W], [22.2, 1.2, W], [28.7, 0, W]], Math.PI / 8);
    // The gilt vane.
    b.boxFaces(51, 0, 29.1, zt, 0.12, 1.8, 0.12, MBK.gold); mbkTurned(b, 4, 0, zt, [[28.45, 0.1, MBK.gold], [28.75, 0.28, MBK.gold], [29.05, 0, MBK.gold]]);
    for (const k of [0, Math.PI]) { const V = mbkWallAt(0, zt, k, 0.03), f = k ? -1 : 1; mbkBar(b, V, -0.9, 29.6, 0.9, 29.6, 0.13, 0, MBK.gold); mbkFace(b, V, [[f * 0.8, 29.35, 0.01], [f * 1.35, 29.6, 0.01], [f * 0.8, 29.85, 0.01]], MBK_OUT, MBK.gold); mbkFace(b, V, [[-f * 0.6, 29.6, 0.01], [-f * 1.2, 29.9, 0.01], [-f * 1.2, 29.3, 0.01]], MBK_OUT, MBK.gold); }
    // The hall's end behind it.
    b.boxFaces(51, 0, (6 + MBK_DEEP) / 2, 3.35, 6.8, 6 - MBK_DEEP, 5.1, W); mbkGabled(b, 3.4, 0.8, 5.9, 6, 9, 0.24, MBK.slate, W);
    // The door, under a pediment on two pilasters.
    const P = mbkWallAt(0, zt, MBK_SIDES[0], R); for (const k of [-1, 1]) mbkRect(b, P, k * 1.3 - 0.24, k * 1.3 + 0.24, 0.9, 3.6, 0.16, sh);
    mbkFace(b, P, [[-1.8, 3.6, 0.3], [1.8, 3.6, 0.3], [0, 4.6, 0.3]], MBK_OUT, sh); mbkFace(b, P, [[-1.8, 3.6, 0.3], [0, 4.6, 0.3], [0, 4.6, 0], [-1.8, 3.6, 0]], [-1, 1.8, 0], MBK.slate); mbkFace(b, P, [[1.8, 3.6, 0.3], [0, 4.6, 0.3], [0, 4.6, 0], [1.8, 3.6, 0]], [1, 1.8, 0], MBK.slate);
    mbkRect(b, P, -0.85, 0.85, 0.9, 2.75, 0.06, MBK.green); b.boxFaces(55, 0, (0.6 + MBK_DEEP) / 2, z0 - 0.75, 3.4, 0.6 - MBK_DEEP, 1.1, MBK.granite);
  }
  mbkBellAt(b, 0, 13.7, zt, 0.95, lit); if (!lit) mbkBeam(b, [-1.7, 15.5, zt], [1.7, 15.5, zt], 0.26, MBK.wood);
  MBK_SIDES.forEach((a, i) => {
    const P = mbkWallAt(0, zt, a, R); mbkClock(b, P, 9.75, 1.15, lit); if (i !== 2) mbkLight(b, P, 0, 0.62, i ? 2.4 : 4.95, i ? 5.6 : 6.9, 0.6, lit, sh);
    const L = mbkWallAt(0, zt, a, 1.8 * Math.cos(Math.PI / 8)); mbkLight(b, L, 0, 0.42, 17.9, 19.8, 0.4, lit, undefined, 0xffcf80);
  });
  mbkLight(b, mbkWallAt(0, zt, MBK_SIDES[0], R), 0, 0.85, 2.85, 3.4, 0, lit); for (const k of [0, Math.PI]) for (const u of [-1.2, 1.2]) mbkLight(b, mbkWallAt(0, 3.35, k, 3.4), u, 0.55, 1.9, 5, 0.5, lit);
}
// The covered water tower: a shingled eight-sided shaft that narrows upward, and on its gallery a tank of staves in iron hoops
// under a wide shingled cap.
function mbkTank(b: Batch, lit: boolean) {
  const n = 8, W = MBK.white, turn = Math.PI / 8;
  if (!lit) {
    mbkTurned(b, n, 0, 0, [[MBK_DEEP, 4.9, MBK.base], [1, 4.75, MBK.granite], [1.1, 4.45, MBK.shingle], [11.8, 3, W], [12.3, 3.1, W], [12.35, 4.5, W], [12.65, 4.5, MBK.wood], [12.66, 3.6, MBK.wood]], turn);
    // (The shaft's shingles run in darker bands.)
    for (const y of [3.6, 6.2, 8.8]) { const r = 4.45 - (y - 1.1) * 0.1355; mbkTurned(b, n, 0, 0, [[y, r + 0.05, shade(MBK.shingle, 0.82)], [y + 0.5, r - 0.02, W]], turn); }
    mbkTurned(b, 12, 0, 0, [[12.6, 3.65, 0xa87a54], [18, 3.5, 0xa87a54]]); for (const y of [14, 16]) mbkTurned(b, 12, 0, 0, [[y, 3.71, MBK.iron], [y + 0.28, 3.71, MBK.iron]]);
    mbkTurned(b, n, 0, 0, [[17.95, 3.3, 0x5a5048], [17.6, 4.5, W], [17.95, 4.55, MBK.slate], [20.6, 1.2, W], [21, 0.85, W], [21.7, 0.85, MBK.copper], [21.72, 1.15, MBK.copper], [22.7, 0, MBK.copper]], turn);
    for (let i = 0; i < n; i++) { const a = turn + i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a); mbkBeam(b, [x * 4.35, 12.6, z * 4.35], [x * 4.35, 13.7, z * 4.35], 0.14, W); for (const k of [-1, 1]) b.tri(x * 3, 10.4, z * 3, x * 4.35, 12.36, z * 4.35, x * 3, 12.36, z * 3, W, [-z * k, 0, x * k]); }
    mbkTurned(b, n, 0, 0, [[13.6, 4.42, W], [13.76, 4.42, W]], turn);
  }
  for (const i of [1, 3, 5, 7]) for (const [y0, y1] of i === 5 ? [[0.1, 3], [5, 6.5], [9.1, 10.4]] : [[4.4, 5.9], [9.1, 10.4]]) { const m = (y0 + y1) / 2, r = 4.47 - (m - 1.1) * 0.1355 + (y0 < 1 ? 0.35 : 0.12); mbkLight(b, mbkFacet(n, i, 0, 0, r, turn), 0, y0 < 1 ? 0.8 : 0.46, y0, y1, y0 < 1 ? 0.5 : 0, lit, W); }
  for (let i = 1; i < n; i += 2) mbkLight(b, mbkFacet(n, i, 0, 0, 0.85, turn), 0, 0.2, 21.12, 21.6, 0, lit);
  // (Lanterns under the cap light the staves.)
  if (lit) mbkTurned(b, 12, 0, 0, [[16.8, 3.75, 0x8a5830], [17.55, 3.75, 0xb87840]]);
}
// The great mill: five floors of granite under a slate roof with a trapdoor monitor, a bell tower before its door and a water
// wheel at its end.
function mbkMill(b: Batch, lit: boolean) {
  const X = 10.6, z0 = -4.6, z1 = 5.8, zc = (z0 + z1) / 2, Z = (z1 - z0) / 2, top = 15.6, R = 2.2, tz = -5.2, G = MBK.granite, W = MBK.white;
  const S = [mbkWallAt(0, zc, MBK_SIDES[0], Z), mbkWallAt(0, zc, 0, X), mbkWallAt(0, zc, MBK_SIDES[2], Z), mbkWallAt(0, zc, Math.PI, X)];
  if (!lit) {
    S.forEach((P, i) => { const h = i % 2 ? Z : X; mbkRect(b, P, -h, h, MBK_DEEP, 0.9, 0.1, MBK.base); mbkRect(b, P, -h, h, 0.9, top, 0, i % 2 ? shade(G, 0.95) : G); mbkRect(b, P, -h - 0.3, h + 0.3, top - 0.4, top, 0.3, W); });
    // The roof, with its ridge along the front, and the monitor's long row of lights.
    const k = 1.5, y1 = 17.4, t = 18.5, r = 19.7, H = X + 0.3, f = S[0], q = (a: number, y: number, z: number): MbkP => [a, y, z];
    for (const [e, n] of [[z0 - 0.35, -1], [z1 + 0.35, 1]]) { const a = [q(-H, top, e), q(H, top, e), q(H, y1, zc + n * k), q(-H, y1, zc + n * k)], m = [q(-H + 0.6, t, zc + n * (k + 0.3)), q(H - 0.6, t, zc + n * (k + 0.3)), q(H - 0.6, r, zc), q(-H + 0.6, r, zc)]; if (n < 0) { a.reverse(); m.reverse(); } b.quad(a[0], a[1], a[2], a[3], MBK.slate, -1); b.quad(m[0], m[1], m[2], m[3], shade(MBK.slate, 1.12), -1); }
    for (const P of [S[1], S[3]]) { mbkFace(b, P, [[-Z, top, 0.02], [Z, top, 0.02], [k, y1, 0.02], [-k, y1, 0.02]], MBK_OUT, shade(G, 0.95)); mbkFace(b, P, [[-k, y1 - 0.05, -0.7], [k, y1 - 0.05, -0.7], [k, t, -0.7], [0, r - 0.05, -0.7], [-k, t, -0.7]], MBK_OUT, W); }
    for (const d of [k - Z, -k - Z]) mbkFace(b, f, [[-X + 0.6, y1, d], [X - 0.6, y1, d], [X - 0.6, t + 0.05, d], [-X + 0.6, t + 0.05, d]], [0, 0, d > -Z ? 1 : -1], W);
    // The tower, its belfry on four posts and its copper dome.
    b.boxFaces(51, 0, (21.4 + MBK_DEEP) / 2, tz, R * 2, 21.4 - MBK_DEEP, R * 2, shade(G, 1.08)); b.boxFaces(55, 0, 15.4, tz, 4.75, 0.45, 4.75, W); b.box(0, 21.6, tz, 5.2, 0.45, 5.2, W);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxFaces(51, x * 1.6, 23.3, tz + z * 1.6, 0.5, 3, 0.5, W); b.box(0, 24.95, tz, 4.6, 0.4, 4.6, W);
    mbkTurned(b, 6, 0, tz, [[25.1, 2.2, MBK.copper], [26, 1.85, MBK.copper], [26.8, 0.9, MBK.copper], [27.2, 0.2, MBK.gold], [28.6, 0, MBK.gold]]);
    mbkRect(b, mbkWallAt(0, tz, MBK_SIDES[0], R), -1, 1, 0.1, 3, 0.05, MBK.green);
    // The wheel, on its axle at the end wall: two rims, eight spokes and the floats.
    const wx = X + 0.95, wy = 2.9, wz = zc + 0.4, wr = 3.3, n = 10, at = (i: number, r: number, x: number): MbkP => [x, wy + r * Math.sin(i / n * 2 * Math.PI), wz + r * Math.cos(i / n * 2 * Math.PI)];
    for (let i = 0; i < n; i++) {
      const o = wx + 0.6, a = wx - 0.6; b.quad(at(i, wr, o), at(i, wr - 0.6, o), at(i + 1, wr - 0.6, o), at(i + 1, wr, o), MBK.wood, -1);
      b.quad(at(i, wr, a), at(i, wr, o), at(i + 1, wr, o), at(i + 1, wr, a), i % 2 ? 0x5a4032 : 0x7a5a44, -1); b.quad(at(i, wr - 0.6, o), at(i, wr - 0.6, a), at(i + 1, wr - 0.6, a), at(i + 1, wr - 0.6, o), 0x4a342a, -1);
    }
    for (const i of [0, 1, 2]) { const a = i * Math.PI / 3 + 0.26; mbkBar(b, mbkWallAt(0, wz, 0, wx + 0.42), -Math.cos(a) * 2.9, wy - Math.sin(a) * 2.9, Math.cos(a) * 2.9, wy + Math.sin(a) * 2.9, 0.26, i * 0.02, MBK.wood); }
    b.boxFaces(49, wx + 0.35, wy, wz, 0.9, 0.6, 0.6, MBK.iron);
  }
  mbkBellAt(b, 0, 22.4, tz, 0.95, lit);
  for (let j = 0; j < 5; j++) { const y = 1.5 + j * 2.8, on = (i: number) => !lit || hash2(i, j, 0x3c, 0x3b1) < 0.62;
    for (const u of [3.7, 6.2, 8.7]) for (const k of [-1, 1]) for (const i of [0, 2]) if (on(u * 10 + k + i * 100)) mbkLight(b, S[i], k * u, 0.66, y, y + 1.8, 0, lit);
    if (on(5) || j === 2) mbkLight(b, S[2], 0, 0.9, y, y + 1.8, 0, lit);
    for (const i of [1, 3]) for (const u of [-2.9, 2.9]) if (on(u * 7 + i * 31) && !(i === 1 && j < 2)) mbkLight(b, S[i], u, 0.6, y, y + 1.8, 0, lit);
    if (j && on(9)) mbkLight(b, mbkWallAt(0, tz, MBK_SIDES[0], R), 0, 0.6, y + 0.1, y + 1.9, 0, lit);
  }
  for (const i of [0, 1, 3]) mbkClock(b, mbkWallAt(0, tz, MBK_SIDES[i], R), 18.6, 1.15, lit);
  for (const [d, a] of [[-1.5, 0], [1.5, 2]]) for (let i = 0; i < 4; i++) { const P = mbkWallAt(0, zc, MBK_SIDES[a], Math.abs(d)); mbkLight(b, P, -7.2 + i * 4.8, 2.05, 17.55, 18.35, 0, lit); }
}
const MBK_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [mbkSteeple, mbkTank, mbkMill];
const mbkMarks = (): CityMark[] => MBK_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["steeple", "watertower", "mill"][kind]}${i}`, at: [x, z, rot], draw(b) { MBK_MARK[kind](b, false); }, lights(b) { MBK_MARK[kind](b, true); } }));

export const MBK_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    mbkFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); MBK_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") mbkWorks(s, r, mbkCm(t)); },
    dock(r, _g, s, _rnd, t) { mbkDock(s, r, mbkCm(t)); },
    warehouse(r, _g, s, _rnd, t) { mbkWarehouse(s, r, mbkCm(t)); },
  },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope. Only the city drawn by its
  // rules alone, in test/contents.ts, has a house on a lot, which has no design, plinth or roof colour.)
  building(s, R, b, rnd) { drawHillHouse("spindlehill", s, R, b, rnd); },
  // A streetlight is a green iron post with a ladder bar under its arm, from whose end a glass lantern hangs over the road.
  lamp(s, x, z, hx, hz) {
    const y = CURB_H, l = Math.hypot(hx - x, hz - z), px = (hx - x) / l, pz = (hz - z) / l, a = Math.atan2(pz, px) + Math.PI / 4, G = MBK.green;
    mbkBeam(s, [x, y, z], [x, 8.15, z], 0.17, G); mbkBeam(s, [x, 8.05, z], [hx, 8.05, hz], 0.1, G);
    mbkTurned(s, 4, hx, hz, [[7.02, 0.2, MBK.lamp], [7.6, 0.36, MBK.lamp]], a, MBK_LAMP); mbkTurned(s, 4, hx, hz, [[7.59, 0.44, G], [8, 0, G]], a);
    const fine = s.mark();
    s.boxOpen(3, x, y + 0.5, z, 0.4, 1, 0.4, G, Math.atan2(px, pz)); s.cone(x, 8.38, z, 0.13, 0.46, MBK.gold, 4);
    // The ladder bar, across the road's line.
    const q = 0.42; s.box(x, 6.75, z, q * 2, 0.07, 0.07, G, Math.atan2(px, pz));
    s.fineFrom(fine);
  },
  marks: mbkMarks, markReach: 700,
};
