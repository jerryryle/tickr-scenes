// Twin Peaks Bay's own drawing (docs/long-day-cities.md, "A city's own dressing"): the ribbed iron in ships' paint of its works,
// docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of landmark.
// Every top-level name starts with "tpk", "TPK" or "Tpk", since the build joins all modules in one scope.
//
// Most of it is drawn through a TpkWall, which gives the point u m to the right and y m up on a wall and d m out of it. A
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
import { TPK_BOARDS, TPK_MARKS, TPK_SIGNS } from "./twin-peaks-bay-look.ts";

type TpkP = readonly [number, number, number];
type TpkWall = (u: number, y: number, d: number) => TpkP;
const TPK = { cream: 0xf4ead2, gold: 0xe8b030, teal: 0x2f8a94, red: 0xc8503a, rose: 0xd87a8a, violet: 0x7a5aa0, sea: 0x5fa884, navy: 0x1f4a6a, rust: 0xa8483a, tin: 0x7f8a84, iron: 0x26343c, stone: 0xb4aea0, pane: 0x4a7484, glow: 0xf6b858, lamp: 0xffe2a8 };
// The aux tags of a face that shines in its own colour after dark, of a warm lamp, and of a pane whose room is always lit.
const TPK_LIT = -6, TPK_LAMP = -2, TPK_ROOMLIT = -5;
const tpkDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 150;
// Corrugated iron, which takes the colour it is drawn in: plain, and with a row of lights along its top.
const TPK_RIBS = FACADE.INDUSTRIAL + FACADE_KINDS * 2, TPK_RIBLIGHTS = FACADE.INDUSTRIAL + FACADE_KINDS * 3;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const tpkWallAt = (x: number, z: number, a: number, r: number): TpkWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function tpkFace(s: Batch, P: TpkWall, q: readonly TpkP[], n: TpkP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const TPK_OUT: TpkP = [0, 0, 1];
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
const tpkRect = (s: Batch, P: TpkWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
function tpkBar(s: Batch, P: TpkWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A picture cropped from a tile: the tile, and the crop's left, top, right and bottom in its 128 pixels. `n` repeats it along.
type TpkCrop = readonly [tile: number, x0: number, y0: number, x1: number, y1: number];
const TPK_PANE: TpkCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];   // plain glass, which is always warm after dark
function tpkPic(s: Batch, P: TpkWall, u0: number, u1: number, y0: number, y1: number, d: number, k: TpkCrop, cell: number, n = 1) {
  const a = P(u0, 0, d), b = P(u1, 0, d); s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, k[0], cell + k[1] / 128, n * (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A square beam between two points.
function tpkBeam(b: Batch, p: TpkP, q: TpkP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: TpkP, i: number): TpkP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
// A round tower of n facets about (x, z), turned by `r0`: its outline as height, radius and the colour of the band above.
type TpkTurn = readonly (readonly [y: number, r: number, c: number])[];
function tpkTurned(b: Batch, n: number, x: number, z: number, T: TpkTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): TpkP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o), 1, Math.sin(o)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
const tpkFacet = (n: number, i: number, x: number, z: number, r: number, turn = 0) => tpkWallAt(x, z, turn + (i + 0.5) / n * 2 * Math.PI, r * Math.cos(Math.PI / n));

// An eight-sided disc on a wall.
const tpkDisc = (s: Batch, P: TpkWall, u: number, y: number, r: number, d: number, c: number, tag = -1) => tpkFace(s, P, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [u + r * Math.cos((i + 0.5) * Math.PI / 4), y + r * Math.sin((i + 0.5) * Math.PI / 4), d] as const), TPK_OUT, c, tag);
// A flat four-sided face of ribbed iron that faces n, its corners in order round it, from its foot's left one. It has a tile over
// it, `nu` across.
function tpkSheet(s: Batch, P: TpkWall, q: readonly [TpkP, TpkP, TpkP, TpkP], n: TpkP, c: number, nu = 1, tile = TPK_RIBS) {
  const o = P(0, 0, 0), t = P(...n), [a, b, e, f] = q.map((p) => P(...p)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [f[0] - a[0], f[1] - a[1], f[2] - a[2]];
  const k = (u[1] * v[2] - u[2] * v[1]) * (t[0] - o[0]) + (u[2] * v[0] - u[0] * v[2]) * (t[1] - o[1]) + (u[0] * v[1] - u[1] * v[0]) * (t[2] - o[2]);
  if (k < 0) s.quad(b, a, f, e, c, tile, nu, 1); else s.quad(a, b, e, f, c, tile, nu, 1);
}

// ---- roofs ------------------------------------------------------------------------------------------
// A lookout cabin on a roof, `w` m wide, its foot sunk in the roof at y: glass all round under a pyramid of iron.
function tpkCabin(s: Batch, P: TpkWall, u: number, v: number, y: number, w: number, h: number, c: number, roof: number) {
  const r = w / 2, t = y + h, K = [[-r, r], [r, r], [r, -r], [-r, -r]], N: TpkP[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]], g = t - 1.35, e = 1.3;
  for (let i = 0; i < 4; i++) {
    const [a, b] = K[i], [p, q] = K[(i + 1) % 4], n = N[i], z = (o: number, m: number): TpkP => [u + a * o * (1 - m) + p * o * m, 0, b * o * (1 - m) + q * o * m - v], at = (o: number, m: number, f: number): TpkP => { const k = z(o, m); return [k[0], f, k[2]]; };
    tpkFace(s, P, [at(1, 0, y), at(1, 1, y), at(1, 1, t), at(1, 0, t)], n, c);
    tpkFace(s, P, [at(e, 0, t - 0.03), at(e, 1, t - 0.03), [u, t + w * 0.4, -v]], [n[0], 0.8, n[2]], i % 2 ? roof : shade(roof, 1.12));
    tpkFace(s, P, [at(1.02, 0.1, g), at(1.02, 0.9, g), at(1.02, 0.9, t - 0.25), at(1.02, 0.1, t - 0.25)], n, TPK.pane, TPK_ROOMLIT);
  }
}
// The roof on a building's flat top: u0 to u1 along its front and D m back from it, from the height y up, over walls of `w`. Its
// kinds are 0 a long low gable with vents down its ridge, 1 gables side by side to the street, 2 a hipped roof under a lookout
// cabin, 3 saw teeth, 4 round vaults with their ends to the street, 5 a high front of lights with its roof falling away behind,
// 6 a gable with a raised monitor. 7 and 8 are painted fronts, stepped and round, that stand up before a flat roof.
const TPK_ROOFS = 7;
function tpkRoof(s: Batch, P: TpkWall, kind: number, u0: number, u1: number, D: number, y: number, w: number, w2: number, c: number, seed: number) {
  const W = u1 - u0, mid = (u0 + u1) / 2, b = D + 0.25, o = 0.4, r = D / 2, h = (i: number) => hash2(seed, i, 0x3f, 0x7b1), cell = Math.floor(h(40) * 60), c2 = shade(c, 1.12), nu = Math.max(1, Math.round(W / 6));
  const at = (q: TpkP): TpkP => [q[0], q[1], -q[2]], F = (q: TpkP[], n: TpkP, col: number) => tpkFace(s, P, q.map(at), at(n), col), S = (q: [TpkP, TpkP, TpkP, TpkP], n: TpkP, col: number, k = nu, tile = TPK_RIBS) => tpkSheet(s, P, q.map(at) as unknown as [TpkP, TpkP, TpkP, TpkP], at(n), col, k, tile);
  const slope = (y0: number, v0: number, y1: number, v1: number, col: number, a = u0, e = u1) => S([[a, y0, v0], [e, y0, v0], [e, y1, v1], [a, y1, v1]], [0, 1, Math.sign(y1 - y0) * Math.sign(v0 - v1)], col);
  const ends = (q: [number, number][], a = u0, e = u1, col = w) => { for (const [u, k] of [[a, -1], [e, 1]]) F(q.map(([f, v]) => [u, f, v]), [k, 0, 0], col); };
  if (kind === 0) {
    const t = y + Math.min(3.4, D * 0.3); slope(y, -o, t, r, c); slope(t, r, y, b, c2); ends([[y, -o], [t, r], [y, b]]);
    for (let i = 0, n = Math.max(2, Math.min(3, Math.round(W / 6))); i < n; i++) { const q = P(u0 + W * (i + 0.5) / n, 0, -r); tpkTurned(s, 4, q[0], q[2], [[t - 0.5, 0.55, TPK.cream], [t + 0.8, 0.55, TPK.cream]], Math.PI / 4); tpkTurned(s, 4, q[0], q[2], [[t + 0.72, 1.05, w2], [t + 1.35, 0, w2]], Math.PI / 4); }
  } else if (kind === 1) {
    const n = Math.max(1, Math.min(3, Math.round(W / 8))), p = W / n, g = Math.min(3.8, p * 0.42);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, e = a + p, m = a + p / 2, t = y + g, q = i % 2 ? w : w2;
      F([[a, y, 0], [e, y, 0], [m, t, 0]], [0, 0, -1], q); F([[a, y, D], [e, y, D], [m, t, D]], [0, 0, 1], q);
      S([[a, y, -0.25], [a, y, b], [m, t, b], [m, t, -0.25]], [-1, 1, 0], c, 2); S([[e, y, -0.25], [e, y, b], [m, t, b], [m, t, -0.25]], [1, 1, 0], c2, 2);
      const n0 = s.mark(); tpkDisc(s, P, m, y + g * 0.4, g * 0.21, 0.03, TPK.pane, TPK_ROOMLIT); s.fineFrom(n0);
    }
  } else if (kind === 2) {
    const t = y + Math.min(2.4, D * 0.22), q = Math.min(W * 0.36, r), u = mid + (h(1) - 0.5) * Math.max(0, W - 2 * q - 2);
    S([[u0, y, -o], [u1, y, -o], [u1 - q, t, r], [u0 + q, t, r]], [0, 1, -1], c); S([[u0, y, b], [u1, y, b], [u1 - q, t, r], [u0 + q, t, r]], [0, 1, 1], c2); F([[u0, y, -o], [u0, y, b], [u0 + q, t, r]], [-1, 1, 0], c2); F([[u1, y, -o], [u1, y, b], [u1 - q, t, r]], [1, 1, 0], c2);
    tpkCabin(s, P, u, r, t - 1, Math.min(3.6, D * 0.32), 3.5, w2, shade(c, 0.85));
  } else if (kind === 3) {
    const n = Math.max(2, Math.min(4, Math.round(W / 5))), p = W / n, y1 = y + 0.6, t = y1 + Math.min(2.4, p * 0.55); ends([[y, 0], [y1, 0], [y1, D], [y, D]]); F([[u0, y, 0], [u1, y, 0], [u1, y1, 0], [u0, y1, 0]], [0, 0, -1], w); F([[u0, y, D], [u1, y, D], [u1, y1, D], [u0, y1, D]], [0, 0, 1], w);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, e = a + p, col = i % 2 ? w : w2; F([[a, y1, 0], [e, y1, 0], [a, t, 0]], [0, 0, -1], col); F([[a, y1, D], [e, y1, D], [a, t, D]], [0, 0, 1], col); S([[e, y1, 0], [e, y1, D], [a, t, D], [a, t, 0]], [1, 1, 0], i % 2 ? c2 : c, 2);
      S([[a, y1, D], [a, y1, 0], [a, t, 0], [a, t, D]], [-1, 0, 0], 0xe8e2d0, 3, TPK_RIBLIGHTS);
    }
  } else if (kind === 4) {
    const n = Math.max(1, Math.min(2, Math.round(W / 9))), p = W / n, R = Math.min(p * 0.36, 3.6), k = 6;
    for (let i = 0; i < n; i++) {
      const m = u0 + (i + 0.5) * p, A = (j: number): [number, number] => [m - Math.cos(j * Math.PI / k) * p / 2, y + Math.sin(j * Math.PI / k) * R], col = i % 2 ? w : w2, L = Array.from({ length: k + 1 }, (_, j) => A(j));
      for (let j = 0; j < k; j++) { const [a, e] = L[j], [f, g] = L[j + 1], x = Math.cos((j + 0.5) * Math.PI / k); F([[a, e, -0.3], [a, e, b], [f, g, b], [f, g, -0.3]], [-x, 1, 0], shade(c, 0.95 + 0.07 * j)); }
      F(L.map(([a, e]) => [a, e, 0]), [0, 0, -1], col); F(L.map(([a, e]) => [a, e, D]), [0, 0, 1], col);
      const n0 = s.mark(), Q: TpkWall = (u, e, d) => P(u, e, d + 0.03); tpkPic(s, Q, m - p * 0.24, m + p * 0.24, y + 0.35, y + R * 0.62, 0, TPK_PANE, cell + i); s.fineFrom(n0);
    }
  } else if (kind === 5) {
    const t = y + 2.7; slope(t, -0.55, y, b, c); ends([[y, 0], [t - 0.12, 0], [y, b - 0.1]]); F([[u0, y, 0], [u1, y, 0], [u1, t - 0.12, 0], [u0, t - 0.12, 0]], [0, 0, -1], w2);
    const n = Math.max(2, Math.min(5, Math.round(W / 4))), q = W / n; for (let i = 0; i < n; i++) tpkPic(s, P, u0 + q * i + 0.35, u0 + q * (i + 1) - 0.35, y + 0.55, t - 0.5, 0.03, TPK_PANE, cell + i);
  } else if (kind === 6) {
    const k = D * 0.3, y1 = y + k * 0.36, t = y1 + 1.4, top = t + D * 0.09, e = Math.min(1.4, W * 0.1), a = u0 + e, f = u1 - e; slope(y, -o, y1, k, c); slope(y1, D - k, y, b, c2); F([[u0, y1, k], [u1, y1, k], [u1, y1, D - k], [u0, y1, D - k]], [0, 1, 0], c); ends([[y, -o], [y1, k], [y1, D - k], [y, b]]);
    tpkRect(s, P, a, f, y1, t, 0.02 - k, w2, TPK_RIBLIGHTS, nu, 1); F([[a, y1, D - k - 0.02], [f, y1, D - k - 0.02], [f, t, D - k - 0.02], [a, t, D - k - 0.02]], [0, 0, 1], w2); ends([[y1, k - 0.02], [t, k - 0.02], [top, r], [t, D - k - 0.02], [y1, D - k - 0.02]], a, f, w2);
    slope(t - 0.05, k - 0.35, top + 0.03, r, c, a - 0.3, f + 0.3); slope(top + 0.03, r, t - 0.05, D - k + 0.35, c2, a - 0.3, f + 0.3);
  } else {
    // (Its outline, from the left, the front's face with the sun or the bands on it, its back and its edge.)
    const g = Math.min(W * 0.3, 5), low = kind === 7 ? y + 0.7 : y, O: [number, number][] = kind === 7 ? [[u0, y + 0.7], [mid - g, y + 0.7], [mid - g, y + 2.3], [mid + g, y + 2.3], [mid + g, y + 0.7], [u1, y + 0.7]] : [[u0, y], [mid - g, y], ...[1, 2, 3, 4, 5].map((j): [number, number] => [mid - Math.cos(j * Math.PI / 6) * g, y + Math.sin(j * Math.PI / 6) * 2.6]), [mid + g, y], [u1, y]];
    F([[u0, y - 0.9, 0.34], [u1, y - 0.9, 0.34], [u1, low, 0.34], [u0, low, 0.34]], [0, 0, 1], w); ends([[y - 0.9, -0.02], [low, -0.02], [low, 0.34], [y - 0.9, 0.34]]);
    if (kind === 7) F([[u0, y - 0.1, -0.02], [u1, y - 0.1, -0.02], [u1, low, -0.02], [u0, low, -0.02]], [0, 0, -1], w);
    for (const [v, k] of [[-0.02, -1], [0.34, 1]]) F((kind === 7 ? O.slice(1, 5) : O.slice(1, -1)).map(([u, e]) => [u, e, v]), [0, 0, k], w2);
    for (let i = 0; i + 1 < O.length; i++) { const [a, e] = O[i], [f, q] = O[i + 1], m = Math.atan2(f - a, q - e); F([[a, e, -0.02], [f, q, -0.02], [f, q, 0.34], [a, e, 0.34]], [-Math.cos(m), Math.sin(m), 0], TPK.cream); }
    const n0 = s.mark(); tpkDisc(s, P, mid, y + (kind === 7 ? 1.5 : 1.1), 0.62, 0.05, TPK.cream); s.fineFrom(n0);
  }
}

// ---- walls ------------------------------------------------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const TPK_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function tpkSide(t: Trim, k: number): [TpkWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [tpkWallAt(x, z, TPK_ANG[k], a), b, a * 2] : [tpkWallAt(x, z, TPK_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const tpkCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// A works' paints, as were left from the last ship: its lower and upper walls, a third colour for what is painted on it, its
// roof and its doors.
interface TpkClad { lo: number; hi: number; third: number; roof: number; door: number }
const TPK_CLADS: readonly TpkClad[] = [
  { lo: TPK.rust, hi: TPK.teal, third: TPK.gold, roof: 0x8f9a94, door: TPK.cream },
  { lo: TPK.navy, hi: TPK.gold, third: TPK.red, roof: TPK.rust, door: TPK.cream },
  { lo: 0x3f7a6a, hi: TPK.cream, third: TPK.red, roof: TPK.rust, door: TPK.gold },
  { lo: 0x5a4470, hi: TPK.rose, third: TPK.cream, roof: 0x6a7a80, door: TPK.gold },
  { lo: 0x4a5a64, hi: TPK.red, third: TPK.gold, roof: TPK.tin, door: TPK.teal },
  { lo: 0x8a3a34, hi: TPK.sea, third: TPK.cream, roof: 0x5a6a70, door: TPK.navy },
  { lo: TPK.teal, hi: 0xe0a07a, third: TPK.navy, roof: 0x8a5a48, door: TPK.red },
];
// A picture painted on a wall of `K.hi` from u0 to u1 and y0 to y1, d m out. Its kinds are 0 a ship's side, with her white line and
// portholes; 1 broad stripes; 2 a sun rising; 3 a sea of two rows of waves; 4 three slanting bands; 5 blocks of colour, stepped;
// 6 signal flags.
const TPK_PAINTS = 7;
function tpkPaint(s: Batch, P: TpkWall, kind: number, u0: number, u1: number, y0: number, y1: number, d: number, K: TpkClad, seed: number) {
  const W = u1 - u0, H = y1 - y0, m = (u0 + u1) / 2, R = (a: number, b: number, c: number, e: number, o: number, col: number) => tpkRect(s, P, a, b, c, e, d + o, col), Q = (q: [number, number][], o: number, col: number) => tpkFace(s, P, q.map(([u, y]) => [u, y, d + o] as const), TPK_OUT, col);
  if (kind === 0) {
    R(u0, u1, y0, y0 + 0.42, 0.02, TPK.cream); const n0 = s.mark(), n = Math.max(2, Math.min(3, Math.round(W / 5)));
    for (let i = 0; i < n; i++) { const u = u0 + W * (i + 0.5) / n, y = y0 + Math.min(1.5, H * 0.38), r = Math.min(0.62, H * 0.17); tpkDisc(s, P, u, y, r * 1.35, d + 0.02, TPK.cream); tpkDisc(s, P, u, y, r, d + 0.04, TPK.pane, TPK_ROOMLIT); }
    s.fineFrom(n0);
  } else if (kind === 1) { const n = Math.max(3, Math.min(9, Math.round(W / 4.4) * 2 + 1)); for (let i = 1; i < n; i += 2) R(u0 + W * i / n, u0 + W * (i + 1) / n, y0, y1, 0.02, K.third); }
  else if (kind === 2) {
    const r = Math.min(H * 0.6, W * 0.24), u = m + (hash2(seed, 3, 0x41, 0x7b1) - 0.5) * Math.max(0, W - 4 * r) * 0.8, at = (a: number, k: number): [number, number] => [u + Math.cos(a) * k, y0 + Math.sin(a) * k];
    Q([0, 1, 2, 3, 4, 5, 6].map((i) => at(i * Math.PI / 6, r)), 0.02, K.third); for (const i of [0, 1, 2, 3, 4]) { const a = (i + 0.5) * Math.PI / 5; Q([at(a - 0.13, r * 1.14), at(a + 0.13, r * 1.14), at(a, r * 1.62)], 0.02, K.third); }
    R(u0, u1, y0, y0 + 0.36, 0.04, TPK.cream);
  } else if (kind === 3) {
    const h = Math.min(H * 0.42, 1.7);
    for (const j of [1, 0]) { const n = Math.max(2, Math.min(5, Math.round(W / 4.4))) + j, p = W / n; for (let i = 0; i < n; i++) { const a = u0 + i * p, y = y0 + j * h * 0.62; Q([0, 1, 2, 3, 4].map((g) => [a + p / 2 + Math.cos(g * Math.PI / 4) * p / 2, y + Math.sin(g * Math.PI / 4) * h]), 0.04 - j * 0.02, j ? TPK.cream : K.lo); } }
  } else if (kind === 4) { const l = Math.min(H * 0.9, W * 0.3), p = Math.min(W * 0.13, 1.9), a = m - l / 2 - p * 1.5; [K.third, TPK.cream, K.lo].forEach((c, i) => Q([[a + i * p, y0], [a + (i + 1) * p, y0], [a + (i + 1) * p + l, y1], [a + i * p + l, y1]], 0.02, c)); }
  else if (kind === 5) { const a = u0 + W * 0.3, b = u0 + W * 0.68; R(u0, a, y0, y0 + H * 0.62, 0.02, K.third); R(b, u1, y0, y0 + H * 0.4, 0.02, TPK.cream); R(b + (u1 - b) * 0.4, u1, y0 + H * 0.4, y1, 0.02, K.lo); R(a, b, y0, y0 + H * 0.22, 0.02, K.lo); }
  else {
    const n = Math.max(2, Math.min(3, Math.floor(W / 3.6))), q = Math.min(2.7, H * 0.66, W / n - 0.5), y = y0 + H * 0.46, F = Math.floor(hash2(seed, 4, 0x41, 0x7b1) * 4);
    for (let i = 0; i < n; i++) {
      const u = u0 + W * (i + 0.5) / n, a = u - q / 2, b = u + q / 2, c = y - q / 2, e = y + q / 2, k = (i + F) % 4; R(a, b, c, e, 0.02, k === 1 ? K.third : TPK.cream);
      if (k === 0) Q([[u, c], [b, y], [u, e], [a, y]], 0.04, K.lo); else if (k === 1) { R(u - q * 0.14, u + q * 0.14, c, e, 0.04, TPK.cream); R(a, b, y - q * 0.14, y + q * 0.14, 0.06, TPK.cream); }
      else if (k === 2) { R(a, u, c, y, 0.04, K.lo); R(u, b, y, e, 0.04, K.third); } else R(u - q * 0.24, u + q * 0.24, y - q * 0.24, y + q * 0.24, 0.04, K.lo);
    }
  }
}

// ---- the works, docks and warehouses -------------------------------------------------------------------
// A works on a lot, or in a yard inside a block. Its roof, its paints and its picture go by where it stands along its street or in
// its yard, so that two side by side have different ones.
function tpkWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0x7b1) * 49), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540);
  const [P, hw, D] = tpkSide(t, yard && t.x1 - t.x0 < t.z1 - t.z0 ? 1 : 2), o = 0.05, y0 = CURB_H, y1 = t.top, yb = y1 + 0.95, seed = Math.floor(hash2(ax * 13 + i, az, 0x5b, 0x7b1) * 1e6), K = TPK_CLADS[(Math.floor(base / 7) + i * 2) % 7];
  // (The clutter on its flat top must stay under the roof, so a building with a stair head there keeps it, behind a painted front.)
  const kind = t.high > y1 + 2 ? 7 + (base + i) % 2 : yard ? [0, 1, 4][i % 3] : (base + i) % TPK_ROOFS, paint = (base + i * 3) % TPK_PAINTS;
  const head = CURB_H + 3.02, ym = yard ? y0 + (y1 - y0) * 0.42 : head + 0.12, n = (w: number) => Math.max(1, Math.round(w / 4.2)), lights = paint === 0 || paint === 1 ? TPK_RIBLIGHTS : TPK_RIBS;
  for (let k = 0; k < 4; k++) {
    const [Q, h] = tpkSide(t, k), e = h + o, top = kind < 7 ? yb : y1 + 0.6; if (!yard && k === 2) continue;
    tpkRect(s, Q, -e, e, ym, yard && k === (t.x1 - t.x0 < t.z1 - t.z0 ? 1 : 2) ? yb : top, o, K.hi, TPK_RIBLIGHTS, n(h * 2), 1); tpkRect(s, Q, -e, e, y0, ym, o, K.lo, TPK_RIBS, n(h * 2), 1);
  }
  if (!yard) {
    // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
    const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6);
    for (const [p, q] of [[-hw - o, a], [b, hw + o]]) tpkRect(s, P, p, q, y0, ym, o, K.lo, TPK_RIBS, n(q - p), 1);
    tpkRect(s, P, -hw - o, hw + o, ym, yb, o, K.hi, lights, n(hw * 2), 1);
    tpkRect(s, P, a, b, head, ym, o + 0.03, TPK.cream); tpkRect(s, P, a, b, y0, head, 0.03, K.door);
    tpkPaint(s, P, paint, -hw + 0.02, hw - 0.02, ym + 0.02, paint === 1 ? ym + (yb - ym) * 0.66 : yb - 0.3, o, K, seed);
    const n0 = s.mark(), c = tpkDark(K.door) ? TPK.cream : shade(K.door, 0.6); tpkRect(s, P, du - 0.05, du + 0.05, y0, head, 0.05, c); for (const u of [a + 0.42, b - 1.18]) if (u > a + 0.1 && u + 0.76 < b) tpkPic(s, P, u, u + 0.76, y0 + 1.5, y0 + 2.4, 0.05, TPK_PANE, i); s.fineFrom(n0);
  }
  if (kind < 7) tpkRect(s, P, -hw - 0.12, hw + 0.12, yb - 0.24, yb, [0.38, 0.23, 0.38, 0.12, 0.27, 0.12, 0.38][kind], kind === 1 || kind === 4 ? TPK.cream : shade(K.roof, 0.8));
  tpkRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K.hi, K.third, K.roof, seed);
}
// A dock's building over its doors, and its back, which is a front on the next street, with a picture painted on it. A shallow
// dock's is left as it is, since a shop stands before it.
function tpkDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x7b1), K = TPK_CLADS[Math.floor(h(1) * 7)], y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, yb = y1 + (saw || tall ? 0.7 : 0.95);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = tpkSide(t, k), turn = (k - t.front + 4) % 4, e = hw + o, n = Math.max(1, Math.round(hw / 2.4)), ym = CURB_H + 3.4;
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    if (turn === 0) { tpkRect(s, P, -e, e, 6.02, y1, o, K.hi, TPK_RIBS, n, 1); const q = (hw - 5.6) / 3; for (const j of [-1, 1]) for (const i of [0, 2]) { const a = j * (5.6 + i * q), b = j * (5.6 + (i + 1) * q); tpkRect(s, P, Math.min(a, b), Math.max(a, b), 6.02, y1 - 0.32, o + 0.02, i ? K.third : K.lo); } }
    else { tpkRect(s, P, -e, e, CURB_H + 0.01, ym, o, K.lo, TPK_RIBS, n, 1); tpkRect(s, P, -e, e, ym, y1, o, K.hi, turn === 2 ? TPK_RIBS : TPK_RIBLIGHTS, n, 1); if (turn === 2) tpkPaint(s, P, [1, 2, 3, 4, 5, 6][Math.floor(h(2) * 6)], -hw + 0.3, hw - 0.3, ym + 0.02, y1 - 0.34, o, K, seed); }
    tpkRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, yb, 0.13, TPK.cream);
  }
  if (saw || tall) return;
  const [P, hw, D] = tpkSide(t, t.front), kind = [0, 1, 4, 6, 2][Math.floor(h(3) * 5)];
  tpkRect(s, P, -hw - 0.15, hw + 0.15, yb - 0.24, yb, [0.38, 0.23, 0.38, 0, 0.27, 0, 0.38][kind], shade(K.roof, 0.8)); tpkRoof(s, P, kind, -hw - 0.15, hw + 0.15, D, yb, K.hi, K.third, K.roof, seed);
}
// A grid block's warehouse: its walls over the dock doors' height, and a monitor down its roof, over its vents.
function tpkWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0x7b1) * 1e6), K = TPK_CLADS[seed % 7], y0 = CURB_H + 5.03, y1 = t.top, ghost = r.ghost;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = tpkSide(t, k); tpkRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, y1 + 0.7, 0.13, TPK.cream);
    if (ghost === k) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    tpkRect(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, K.hi, TPK_RIBS, Math.max(1, Math.round(hw / 2.4)), 1); tpkPaint(s, P, k % 2 ? 1 : 3, -hw + 0.1, hw - 0.1, y0 + 0.02, y1 - 0.34, 0.05, K, seed);
  }
  const [P, hw, W] = tpkSide(t, 1), u1 = hw - (r.extra === "tanks" ? 6.4 : 1), Q: TpkWall = (u, y, d) => P(u, y, d - W / 2 + 3.4);
  tpkRoof(s, Q, 6, -hw + 1, u1, 6.8, y1 + 0.12, K.third, TPK.cream, K.roof, seed);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is at most five flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2
// the board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const tpkBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const TPK_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a cable car on its rail
  [tpkBox(0, 0.1, 0.2, 0.9, 0.76), tpkBox(1, 0.02, 0.8, 0.98, 0.94), tpkBox(2, 0.2, 0.46, 0.45, 0.68), tpkBox(2, 0.55, 0.46, 0.8, 0.68), tpkBox(1, 0, 0.04, 1, 0.12)],
  // an anchor
  [[0, 0.5, 0.06, 0.5, 0.86, 0.13], [0, 0.54, 0.04, 0.06, 0.42, 0.14], [0, 0.46, 0.04, 0.94, 0.42, 0.14], [1, 0.22, 0.66, 0.78, 0.66, 0.11], [1, 0.5, 0.76, 0.63, 0.88, 0.5, 1, 0.37, 0.88]],
  // an octopus
  [[0, 0.24, 0.42, 0.76, 0.42, 0.7, 0.96, 0.3, 0.96], [0, 0.32, 0.5, 0.06, 0.08, 0.14], [0, 0.5, 0.46, 0.5, 0.02, 0.14], [0, 0.68, 0.5, 0.94, 0.08, 0.14], [1, 0.36, 0.68, 0.64, 0.68, 0.11]],
  // a sun
  [[1, 0.5, 0, 0.64, 0.5, 0.5, 1, 0.36, 0.5], [1, 0, 0.5, 0.5, 0.36, 1, 0.5, 0.5, 0.64], [1, 0.16, 0.16, 0.6, 0.4, 0.84, 0.84, 0.4, 0.6], [1, 0.84, 0.16, 0.6, 0.6, 0.16, 0.84, 0.4, 0.4], [0, 0.5, 0.2, 0.8, 0.5, 0.5, 0.8, 0.2, 0.5]],
  // a kite with its tail
  [[0, 0.6, 0.3, 0.94, 0.7, 0.6, 1, 0.26, 0.7], [1, 0.6, 0.32, 0.6, 0.98, 0.07], [1, 0.3, 0.7, 0.9, 0.7, 0.07], [0, 0.6, 0.32, 0.1, 0.06, 0.06], [1, 0.22, 0.24, 0.4, 0.06, 0.12]],
  // a loaf of bread
  [[0, 0.06, 0.2, 0.94, 0.2, 0.98, 0.58, 0.02, 0.58], [0, 0.04, 0.56, 0.96, 0.56, 0.78, 0.82, 0.22, 0.82], [2, 0.22, 0.4, 0.34, 0.72, 0.07], [2, 0.46, 0.4, 0.58, 0.72, 0.07], [2, 0.7, 0.4, 0.82, 0.72, 0.07]],
  // scissors
  [[0, 0.34, 0.3, 0.76, 0.98, 0.11], [0, 0.66, 0.3, 0.24, 0.98, 0.11], [1, 0.26, 0.02, 0.44, 0.2, 0.26, 0.38, 0.08, 0.2], [1, 0.74, 0.02, 0.92, 0.2, 0.74, 0.38, 0.56, 0.2]],
  // a cup on its saucer
  [[0, 0.22, 0.2, 0.62, 0.2, 0.74, 0.7, 0.1, 0.7], [0, 0.7, 0.62, 0.95, 0.54, 0.09], [0, 0.94, 0.57, 0.64, 0.32, 0.09], tpkBox(1, 0.04, 0.05, 0.84, 0.16), [1, 0.32, 0.78, 0.5, 1, 0.09]],
  // a heeled shoe
  [[0, 0.04, 0.44, 0.34, 0.4, 0.4, 0.62, 0.04, 0.86], [0, 0.3, 0.4, 0.62, 0.14, 0.72, 0.36, 0.38, 0.62], [0, 0.6, 0.14, 0.98, 0.14, 0.96, 0.26, 0.7, 0.38], tpkBox(1, 0.05, 0.08, 0.15, 0.5), tpkBox(1, 0.58, 0.05, 0.98, 0.13)],
  // a guitar
  [[0, 0.38, 0, 0.72, 0.12, 0.64, 0.42, 0.18, 0.28], [0, 0.3, 0.3, 0.64, 0.34, 0.66, 0.56, 0.4, 0.58], [1, 0.5, 0.4, 0.8, 0.98, 0.09], [2, 0.46, 0.18, 0.56, 0.27, 0.48, 0.38, 0.38, 0.28], [1, 0.72, 0.98, 0.9, 0.9, 0.12]],
  // a key
  [[0, 0.5, 0.48, 0.78, 0.74, 0.5, 1, 0.22, 0.74], [2, 0.5, 0.63, 0.62, 0.74, 0.5, 0.85, 0.38, 0.74], [0, 0.5, 0.54, 0.5, 0, 0.12], tpkBox(1, 0.55, 0.03, 0.82, 0.15), tpkBox(1, 0.55, 0.22, 0.76, 0.33)],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
];
const tpkBoardOf = (v: number) => TPK_BOARDS[Math.floor(v / TPK_SIGNS) % TPK_BOARDS.length];
// What a board of colour c is painted with: the main paint, the second one and the board's own.
const tpkPaints = (c: number) => c === TPK.cream || c === 0xf0ead8 ? [TPK.navy, 0xc83a4a, c] : tpkDark(c) ? [TPK.cream, TPK.gold, c] : [TPK.navy, 0x9a2f3a, c];
// An emblem on a wall, `h` m square about (u, y).
function tpkEmblem(s: Batch, P: TpkWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  TPK_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, TPK_LIT);
    else tpkBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, TPK_LIT);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of a tpkFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type TpkHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A wall sign: a panel of glazed tiles, a ship's side with her waterline, or a swallow-tailed streamer. Each has an emblem and
// raised bars for its words.
const tpkBoard: TpkHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.0113; e += 0.0113;   // (off the round numbers that walls keep to)
  const P: TpkWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = tpkBoardOf(v), paints = tpkPaints(c), ym = (y0 + y1) / 2, kind = Math.floor(v * 7 / 5) % 3, rim = tpkDark(c) ? TPK.gold : TPK.navy, g = 0.06;
  const face = (q: [number, number][], d: number, col: number, lit = true) => tpkFace(s, P, q.map(([u, y]) => [u, y, d] as const), TPK_OUT, col, lit ? TPK_LIT : -1);
  const edge = (q: [number, number][]) => q.forEach(([u, y], i) => { if (i + 1 < q.length) { const [f, t] = q[i + 1]; tpkFace(s, P, [[u, y, 0], [f, t, 0], [f, t, 0.0767], [u, y, 0.0767]], [t - y, u - f, 0], rim); } });
  const words = (p: number, q: number, y = ym) => { if (q - p < 0.4) return; const l = (q - p) * 0.19; tpkRect(s, P, p, q, y - h * 0.02, y + h * 0.16, 0.1013, paints[0], TPK_LIT); tpkRect(s, P, p + l, q - l, y - h * 0.24, y - h * 0.14, 0.1013, paints[1], TPK_LIT); };
  if (kind === 0) {
    // The tiles, in a check of two colours at either end.
    face([[a, y0], [e, y0], [e, y1], [a, y1]], 0.0767, rim, false); face([[a + g, y0 + g], [e - g, y0 + g], [e - g, y1 - g], [a + g, y1 - g]], 0.0923, c);
    const fine = s.mark(), q = (h - 2 * g) / 3, m = (a + e) / 2; edge([[a, y0], [e, y0]]); edge([[e, y1], [a, y1]]);
    for (const x of [a + g, e - g - 2 * q]) for (const [i, j] of [[0, 0], [1, 1], [0, 2]]) tpkRect(s, P, x + i * q, x + (i + 1) * q, y0 + g + j * q, y0 + g + (j + 1) * q, 0.1013, paints[(j + 1) % 2], TPK_LIT);
    tpkEmblem(s, P, m, ym, h * 0.76, 0.1093, v % TPK_SIGNS, paints); words(a + g + 2 * q + h * 0.18, m - h * 0.5); words(m + h * 0.5, e - g - 2 * q - h * 0.18); s.fineFrom(fine);
  } else if (kind === 1) {
    // The hull: a raked bow to the right, a square stern, and red below her white line.
    const L = (t: number, k: number): [number, number] => [a + k + (1 - t) * h * 0.22, y0 + t * h], R = (t: number, k: number): [number, number] => [e - k * 1.6 - (1 - t) * h * 0.85, y0 + t * h], f = g / h, t = 0.27;
    face([L(0, 0), R(0, 0), R(1, 0), L(1, 0)], 0.0767, rim, false); face([L(t, g), R(t, g), R(1 - f, g), L(1 - f, g)], 0.0923, c); face([L(f, g), R(f, g), R(t, g), L(t, g)], 0.0923, c === 0xc83a4a ? TPK.navy : 0xb8402f);
    const fine = s.mark(), x = a + h * 0.72, y = y0 + h * 0.6; edge([L(1, 0), L(0, 0), R(0, 0), R(1, 0), L(1, 0)]); face([L(t - 0.035, g), R(t - 0.035, g), R(t + 0.035, g), L(t + 0.035, g)], 0.1013, TPK.cream);
    tpkEmblem(s, P, x, y, h * 0.6, 0.1093, v % TPK_SIGNS, paints); words(x + h * 0.48, e - h * 0.75, y + h * 0.02); s.fineFrom(fine);
  } else {
    // The streamer: a square of the second paint at its staff, and two tails.
    const n = e - h * 0.42, half = (k: number, i: number, d: number, col: number, lit: boolean) => { const y = k < 0 ? y0 + i : y1 - i; face([[a + i, ym], [n - i * 1.4, ym], [e - i * 2.4, y], [a + i, y]], d, col, lit); };
    for (const k of [-1, 1]) { half(k, 0, 0.0767, rim, false); half(k, g, 0.0923, c, true); }
    const fine = s.mark(), q = a + g + h * 0.86, own = [c, tpkDark(c) ? TPK.navy : 0x9a2f3a, tpkDark(c) ? TPK.cream : TPK.gold]; edge([[a, y0], [e, y0], [n, ym], [e, y1], [a, y1], [a, y0]]);
    face([[a + g, y0 + g], [q, y0 + g], [q, y1 - g], [a + g, y1 - g]], 0.1013, own[2]); tpkEmblem(s, P, (a + g + q) / 2, ym, h * 0.72, 0.1093, v % TPK_SIGNS, own); words(q + h * 0.22, n - h * 0.22); s.fineFrom(fine);
  }
};
// A sign that hangs from an iron arm over the pavement, its emblem on both sides: a tin disc, a pennant or a cable car's side. Each
// outline runs round from its foot, by the sign's height, and goes with the emblem's middle and size.
const TPK_CUTS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number; out: number }[] = [
  { at: Array.from({ length: 8 }, (_, i) => [Math.sin((i + 0.5) * Math.PI / 4) * 0.5, 0.5 - Math.cos((i + 0.5) * Math.PI / 4) * 0.5] as const), y: 0.5, k: 0.62, out: 0.5 },
  { at: [[0, 0], [0.42, 0.34], [0.42, 1], [-0.42, 1], [-0.42, 0.34]], y: 0.52, k: 0.56, out: 0.46 },
  { at: [[-0.44, 0.08], [0.44, 0.08], [0.54, 0.2], [0.54, 0.82], [-0.54, 0.82], [-0.54, 0.2]], y: 0.36, k: 0.44, out: 0.66 },
];
const tpkHanger: TpkHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = tpkBoardOf(v), paints = tpkPaints(c), kind = Math.floor(v * 7 / 5) % 3, H = TPK_CUTS[kind], zm = -o - 0.14 - h * H.out, y = y1 + 0.09, t = 0.035, rim = paints[1], side = (k: number): TpkWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) tpkFace(s, side(k), H.at.map(([p, q]) => [p * h, y0 + q * h, 0] as const), TPK_OUT, c, TPK_LIT);
  const fine = s.mark();
  H.at.forEach(([p, q], i) => { const [g, f] = H.at[(i + 1) % H.at.length]; if (kind && q > 0.8 && f > 0.8) return; s.quad([x + t, y0 + q * h, zm - p * h], [x - t, y0 + q * h, zm - p * h], [x - t, y0 + f * h, zm - g * h], [x + t, y0 + f * h, zm - g * h], rim, -1); });
  for (const k of [-1, 1]) {
    const P = side(k); tpkEmblem(s, P, 0, y0 + H.y * h, h * H.k, 0.012, v % TPK_SIGNS, paints);
    if (kind === 1) tpkRect(s, P, -0.42 * h, 0.42 * h, y0 + 0.86 * h, y1, 0.008, rim, TPK_LIT);
    if (kind === 2) { tpkRect(s, P, -0.62 * h, 0.62 * h, y0 + 0.82 * h, y0 + 0.96 * h, 0.03, rim, TPK_LIT); tpkRect(s, P, -0.46 * h, 0.46 * h, y0 + 0.61 * h, y0 + 0.77 * h, 0.012, TPK.glow, TPK_LIT); }
    // The arm along the top, and its stay.
    const Q: TpkWall = (u, q, d) => [x + k * (0.02 + d), q, -o - k * u], l = k * (h * H.out * 2 + 0.14); tpkBar(s, Q, 0.003 * k, y, l, y, 0.06, 0, TPK.iron); tpkBar(s, Q, 0.003 * k, y + 0.32, l * 0.7, y + 0.02, 0.045, 0.004, TPK.iron);
  }
  s.fineFrom(fine);
};
// A ship's bulkhead lantern by a door: a bellied glass in a brass foot and guard, under a tin hood.
const tpkDoorLamp: TpkHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a + 0.0113, z = -o - 0.2, fine = s.mark(), B = 0xc89a3a;
  tpkDisc(s, (u, y, d) => [x - u, y, -o - d], 0, y0 + 0.05, 0.19, 0.03, TPK.navy); s.boxFaces(7, x, y0 + 0.25, (z - o) / 2, 0.05, 0.05, -z - o, TPK.iron);
  tpkTurned(s, 6, x, z, [[y0 - 0.17, 0.09, TPK.lamp], [y0 - 0.02, 0.145, TPK.lamp], [y0 + 0.16, 0.12, TPK.lamp]], 0, TPK_LIT);
  tpkTurned(s, 6, x, z, [[y0 - 0.24, 0, B], [y0 - 0.15, 0.115, B]]); tpkTurned(s, 6, x, z, [[y0 + 0.135, 0.22, TPK.red], [y0 + 0.31, 0, TPK.red]]);
  s.fineFrom(fine);
};
const TPK_HUNG: readonly (TpkHung | null)[] = [null, tpkBoard, tpkHanger, tpkDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes and lamps alone, a little proud, which
// are what shines after dark. The feet go 3 m into the ground for a slope.
const TPK_DEEP = -3, TPK_SIDES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // (the walls that face -z, +x, +z and -x)
// A window whose head rises `rise` m in an arch, or its light.
function tpkLight(b: Batch, P: TpkWall, u: number, hw: number, y0: number, y1: number, rise: number, lit: boolean, frame?: number, glow = TPK.glow) {
  const at = (g: number, d: number): TpkP[] => { const h = hw + g, L: TpkP[] = [[u - h, y0 - g, d], [u + h, y0 - g, d]]; if (rise < 0.05) return [...L, [u + h, y1 + g, d], [u - h, y1 + g, d]]; const e = y1 - rise; return [...L, [u + h, e, d], [u + h * 0.6, y1 - rise * 0.2 + g, d], [u - h * 0.6, y1 - rise * 0.2 + g, d], [u - h, e, d]]; };
  if (lit) { tpkFace(b, P, at(-0.05, 0.13), TPK_OUT, glow); return; }
  if (frame !== undefined) tpkFace(b, P, at(0.2, 0.035), TPK_OUT, frame);
  tpkFace(b, P, at(0, 0.075), TPK_OUT, TPK.pane);
}
// A clock's face with its hands.
function tpkClock(b: Batch, P: TpkWall, y: number, r: number, lit: boolean) {
  const face = (R: number, d: number, c: number) => tpkFace(b, P, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [R * Math.cos((i + 0.5) * Math.PI / 4), y + R * Math.sin((i + 0.5) * Math.PI / 4), d] as const), TPK_OUT, c);
  if (lit) face(r * 0.96, 0.15, 0xfff0c0); else { face(r * 1.2, 0.05, TPK.gold); face(r, 0.1, 0x2a3440); }
  const d = lit ? 0.18 : 0.13, c = lit ? 0x2a2426 : TPK.gold; tpkBar(b, P, 0, y, 0, y + r * 0.8, r * 0.13, d, c); tpkBar(b, P, 0, y, r * 0.5, y - r * 0.26, r * 0.15, d + 0.02, c);
}
// A lift's upper station: a striped tin hall on stilts with its winding wheel over the roof, and the car on its steep rails before it.
function tpkStation(b: Batch, lit: boolean) {
  const X = 3.7, z0 = -1.2, z1 = 4.8, zc = (z0 + z1) / 2, Z = (z1 - z0) / 2, D = 9.1, E = 13.2, T = 15.7, S = TPK_SIDES.map((a, i) => tpkWallAt(0, zc, a, i % 2 ? X : Z)), wy = 17.6, wr = 2.1;
  const t = 0.5, cy = D + (0 - D - 1) * t, cz = -2.7 - 4 * t;   // (the car's floor, and the middle of its uphill side)
  if (!lit) {
    // The stilts and their braces.
    for (const z of [-1.7, 4.5]) { for (const x of [-3.9, 0, 3.9]) tpkBeam(b, [x, TPK_DEEP, z], [x, D - 0.5, z], 0.42, TPK.navy); for (const k of [-1, 1]) tpkBeam(b, [k * 3.8, 0.6, z], [k * 0.1, D - 0.9, z], 0.24, TPK.teal); }
    for (const x of [-3.9, 3.9]) for (const k of [-1, 1]) tpkBeam(b, [x, 0.8, 1.4 - k * 3], [x, D - 0.9, 1.4 + k * 3], 0.23 + k * 0.01, TPK.teal);
    b.box(0, D - 0.3, 1.45, 9.4, 0.6, 7.7, TPK.stone);
    for (const [a, r, l] of [[1, 4.55, 3.75], [3, 4.55, 3.75], [2, 3.7, 4.55]]) { const P = tpkWallAt(0, 1.45, TPK_SIDES[a], r); for (const k of [1, -1]) tpkFace(b, P, [[-l, D + 0.95, 0], [l, D + 0.95, 0], [l, D + 1.12, 0], [-l, D + 1.12, 0]], [0, 0, k], TPK.cream); for (const u of [-1, 0, 1]) tpkRect(b, P, u * (l - 0.1) - 0.07, u * (l - 0.1) + 0.07, D, D + 1.12, 0.03, TPK.cream); }
    // The hall, in stripes, and its roof.
    S.forEach((P, i) => { const h = i % 2 ? Z : X, n = i % 2 ? 5 : i ? 3 : 7; for (let j = 0; j < n; j++) tpkRect(b, P, -h + 2 * h * j / n, -h + 2 * h * (j + 1) / n, D, E, 0, j % 2 ? TPK.cream : TPK.red); });
    for (const k of [-1, 1]) { const e = X + 0.55, f = E - 0.55 * (T - E) / X; b.quad([k * e, f, k > 0 ? z1 + 0.5 : z0 - 0.7], [k * e, f, k > 0 ? z0 - 0.7 : z1 + 0.5], [0, T, k > 0 ? z0 - 0.7 : z1 + 0.5], [0, T, k > 0 ? z1 + 0.5 : z0 - 0.7], k > 0 ? TPK.teal : shade(TPK.teal, 1.14), -1); tpkFace(b, S[0], [[k * e, f, 0.7], [0, T, 0.7], [0, T - 0.02, -6.5], [k * e, f - 0.02, -6.5]], [0, -1, 0], shade(TPK.teal, 0.6)); tpkBar(b, S[0], k * e, f - 0.12, 0, T - 0.12, 0.36, 0.71 + k * 0.006, TPK.cream); }
    for (const i of [0, 2]) tpkFace(b, S[i], [[-X, E, 0], [X, E, 0], [0, T, 0]], TPK_OUT, TPK.gold);
    // The wheel, on two pairs of legs astride the ridge.
    const n = 8, at = (i: number, r: number, x: number): TpkP => [x, wy + r * Math.sin(i / n * 2 * Math.PI), zc + r * Math.cos(i / n * 2 * Math.PI)];
    for (let i = 0; i < n; i++) { for (const k of [-1, 1]) { const q = [at(i, wr, k * 0.2), at(i, wr - 0.45, k * 0.2), at(i + 1, wr - 0.45, k * 0.2), at(i + 1, wr, k * 0.2)] as const; if (k > 0) b.quad(q[0], q[1], q[2], q[3], TPK.gold, -1); else b.quad(q[3], q[2], q[1], q[0], TPK.gold, -1); } b.quad(at(i, wr, -0.2), at(i, wr, 0.2), at(i + 1, wr, 0.2), at(i + 1, wr, -0.2), shade(TPK.gold, 0.75), -1); b.quad(at(i, wr - 0.45, 0.2), at(i, wr - 0.45, -0.2), at(i + 1, wr - 0.45, -0.2), at(i + 1, wr - 0.45, 0.2), shade(TPK.gold, 0.6), -1); }
    for (const k of [0, Math.PI]) for (const i of [0, 1, 2]) { const a = i * Math.PI / 3 + 0.3; tpkBar(b, tpkWallAt(0, zc, k, 0.06), -Math.cos(a) * 1.75, wy - Math.sin(a) * 1.75, Math.cos(a) * 1.75, wy + Math.sin(a) * 1.75, 0.2, i * 0.02, TPK.gold); }
    for (const x of [-0.55, 0.55]) for (const k of [-1, 1]) tpkBeam(b, [x, T - 0.9, zc + k * 1.7], [x, wy + 0.1, zc + k * 0.06], 0.26 + k * 0.01, TPK.navy); b.box(0, wy, zc, 1.5, 0.4, 0.4, TPK.navy);
    // The rails, and the car, level on its wedge.
    for (const x of [-0.9, 0.9]) tpkBeam(b, [x, D - 0.35, -2.5], [x, -1.6, -6.9], 0.26, TPK.iron);
    b.box(0, cy + 1.35, cz - 0.95, 2.3, 2.5, 1.9, TPK.gold); b.box(0, cy + 2.72, cz - 0.95, 2.7, 0.28, 2.3, TPK.cream); b.box(0, cy - 0.02, cz - 0.95, 2.44, 0.32, 2.04, TPK.navy);
    tpkRect(b, S[0], -0.8, 0.8, D + 0.02, D + 2.5, 0.05, TPK.navy);
  }
  for (const [a, h] of [[0, 1.15], [1, 0.95], [3, 0.95]]) for (const u of [-0.5, 0.5]) tpkLight(b, tpkWallAt(0, cz - 0.95, TPK_SIDES[a], h), u * h, h * 0.36, cy + 1.2, cy + 2.25, 0, lit);
  for (const i of [0, 2]) { const P = S[i], y = E + 0.75, r = 0.75; if (lit) tpkDisc(b, P, 0, y, r * 0.95, 0.13, TPK.glow); else { tpkDisc(b, P, 0, y, r * 1.35, 0.04, TPK.cream); tpkDisc(b, P, 0, y, r, 0.075, TPK.pane); } }
  for (const [i, L] of [[0, [-2.4, 2.4]], [1, [-1.7, 0, 1.7]], [2, [-2.4, 2.4]], [3, [-1.7, 0, 1.7]]] as [number, number[]][]) for (const u of L) tpkLight(b, S[i], u, 0.58, D + 1.35, D + 3.2, 0.35, lit, TPK.navy);
  if (!lit) return; tpkFace(b, S[0], [[-0.6, D + 0.3, 0.13], [0.6, D + 0.3, 0.13], [0.6, D + 2.3, 0.13], [-0.6, D + 2.3, 0.13]], TPK_OUT, 0xd89a48);
}
// The harbour's clock tower: a shaft of glazed tile in diamonds between pale piers, a clock on each side, a gallery and a lantern
// under a tiled dome.
function tpkClockTower(b: Batch, lit: boolean) {
  const W = TPK.cream, sh = 0xdccfb0, S = (r: number) => TPK_SIDES.map((a) => tpkWallAt(0, 0, a, r));
  if (!lit) {
    b.boxFaces(55, 0, (0.8 + TPK_DEEP) / 2, 0, 6, 0.8 - TPK_DEEP, 6, TPK.stone); b.boxFaces(51, 0, 3, 0, 5, 4.4, 5, TPK.gold); b.box(0, 5.35, 0, 5.5, 0.5, 5.5, W);
    b.boxFaces(51, 0, 12.9, 0, 4, 15, 4, TPK.teal);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxFaces(51, x * 1.85, 12.9, z * 1.85, 0.9, 14.8, 0.9, W);
    b.box(0, 20.5, 0, 5.2, 0.5, 5.2, W); b.boxFaces(51, 0, 22.7, 0, 4.7, 4.2, 4.7, TPK.navy); b.box(0, 25, 0, 6.2, 0.5, 6.2, W);
    S(2).forEach((P) => { for (let j = 0; j < 6; j++) { const y = 7 + j * 2.34; if (j === 1 || j === 4) continue; tpkFace(b, P, [[0, y - 1.12, 0.03], [1.2, y, 0.03], [0, y + 1.12, 0.03], [-1.2, y, 0.03]], TPK_OUT, j % 2 ? TPK.gold : W); tpkFace(b, P, [[0, y - 0.5, 0.05], [0.54, y, 0.05], [0, y + 0.5, 0.05], [-0.54, y, 0.05]], TPK_OUT, j % 2 ? TPK.navy : TPK.red); } });
    // The gallery's rail, the lantern and the dome.
    for (const P of S(2.9)) for (const k of [1, -1]) { tpkFace(b, P, [[-2.96, 26.1, 0], [2.96, 26.1, 0], [2.96, 26.3, 0], [-2.96, 26.3, 0]], [0, 0, k], W); if (k > 0) for (const u of [-2.83, 0]) tpkRect(b, P, u - 0.09, u + 0.09, 25.25, 26.1, 0, W); }
    tpkTurned(b, 8, 0, 0, [[25.2, 1.95, W], [28.3, 1.95, W], [28.31, 2.4, sh], [28.65, 2.45, TPK.gold], [29.5, 2.05, TPK.red], [30.3, 1.15, TPK.gold], [30.75, 0.35, TPK.navy], [32, 0, W]], Math.PI / 8);
  }
  S(2.35).forEach((P) => tpkClock(b, P, 22.75, 1.5, lit));
  S(2).forEach((P) => { for (const j of [1, 4]) { const y = 7 + j * 2.34; tpkLight(b, P, 0, 0.55, y - 0.95, y + 0.95, 0.5, lit, W); } });
  for (let i = 0; i < 8; i++) tpkLight(b, tpkFacet(8, i, 0, 0, 1.95, Math.PI / 8), 0, 0.5, 25.9, 27.95, 0.45, lit, undefined, 0xffcf80);
  S(2.5).forEach((P, i) => { if (!lit) tpkLight(b, P, 0, 1.15, 0.8, 4.4, 1, false, W); else tpkLight(b, P, 0, 1.15, i ? 1.6 : 2.6, 4.4, 1, true); });
}
// The lookout: a round terrace on a drum, with a glazed lantern in its middle, and a ramp that winds up to it once round, its
// parapet painted from one ships' colour to the next.
function tpkLookout(b: Batch, lit: boolean) {
  const n = 16, r0 = 5.7, r1 = 7.9, Y = 9.6, hues = [TPK.navy, TPK.teal, TPK.sea, TPK.gold, 0xe08a3a, TPK.red, TPK.rose], at = (i: number, r: number, y: number): TpkP => { const a = -Math.PI / 2 + i / n * 2 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }, W = TPK.cream;
  if (!lit) {
    tpkTurned(b, 8, 0, 0, [[TPK_DEEP, 3.1, TPK.teal], [Y - 1.6, 3.1, W], [Y - 0.35, 5.5, W], [Y + 0.05, 5.7, TPK.stone], [Y + 0.06, 2.6, TPK.stone]]);
    // (The ramp stops short of a whole turn, so that its head does not hang over its foot.)
    const m = 14; for (let i = 0; i < m; i++) {
      const y = (k: number) => 0.15 + (Y - 0.1) * Math.min(1, k / 12), p = y(i), q = y(i + 1), c = hues[Math.floor(i * hues.length / m)], drop = i < 2 ? 3 : 0.45;
      b.quad(at(i, r0, p), at(i + 1, r0, q), at(i + 1, r1, q), at(i, r1, p), 0xd8ccb4, -1);
      b.quad(at(i + 1, r1, q - drop), at(i, r1, p - drop), at(i, r1, p + 0.95), at(i + 1, r1, q + 0.95), c, -1); b.quad(at(i, r1 - 0.12, p), at(i + 1, r1 - 0.12, q), at(i + 1, r1 - 0.12, q + 0.95), at(i, r1 - 0.12, p + 0.95), shade(c, 0.85), -1); b.quad(at(i, r1 - 0.12, p + 0.95), at(i + 1, r1 - 0.12, q + 0.95), at(i + 1, r1, q + 0.95), at(i, r1, p + 0.95), W, -1);
      b.quad(at(i, r0, p - drop), at(i + 1, r0, q - drop), at(i + 1, r0, q), at(i, r0, p), W, -1); b.quad(at(i + 1, r0, q - drop), at(i, r0, p - drop), at(i, r1, p - drop), at(i + 1, r1, q - drop), 0x9a9080, -1);
      if (i > 1 && i % 4 === 1) { const [x, , z] = at(i, 6.8, 0); tpkBeam(b, [x, TPK_DEEP, z], [x, p - 0.3, z], 0.42, W); }
    }
    // The ramp's end, and the terrace's parapet.
    b.quad(at(m, r0, Y - 0.42), at(m, r1, Y - 0.42), at(m, r1, Y + 0.03), at(m, r0, Y + 0.03), W, -1); b.quad(at(m, r0, Y + 0.03), at(m, r1, Y + 0.03), at(m, r1, Y + 0.98), at(m, r0, Y + 0.98), TPK.rose, -1); b.quad(at(m - 0.02, r1, Y + 0.03), at(m - 0.02, r0, Y + 0.03), at(m - 0.02, r0, Y + 0.98), at(m - 0.02, r1, Y + 0.98), TPK.rose, -1);
    // (It is open where the ramp comes in, beside whose last two lengths a landing fills the terrace's edge.)
    for (let i = 0; i < 8; i++) { if (i === 4) continue; const p = (k: number, r: number, y: number): TpkP => { const a = (i + k) / 4 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }, e = Y + 0.97; b.quad(p(1, 5.6, Y + 0.04), p(0, 5.6, Y + 0.04), p(0, 5.6, e), p(1, 5.6, e), TPK.gold, -1); b.quad(p(0, 5.4, Y + 0.04), p(1, 5.4, Y + 0.04), p(1, 5.4, e), p(0, 5.4, e), shade(TPK.gold, 0.85), -1); b.quad(p(1, 5.4, e), p(0, 5.4, e), p(0, 5.6, e), p(1, 5.6, e), W, -1); }
    b.tri(...at(12, 5.7, Y + 0.05), ...at(13, 5.7, Y + 0.05), ...at(14, 5.7, Y + 0.05), 0xd8ccb4);
    // The lantern's room, its wide roof and its mast.
    tpkTurned(b, 10, 0, 0, [[Y, 2.9, TPK.red], [Y + 0.8, 2.9, W], [Y + 3.5, 2.9, W]]); tpkTurned(b, 10, 0, 0, [[Y + 3.3, 2.8, 0xb0a48c], [Y + 3.5, 4.3, TPK.teal], [Y + 5.1, 1.2, W], [Y + 5.9, 1.2, TPK.red], [Y + 6.8, 0, TPK.red]]);
    b.boxFaces(51, 0, Y + 7.3, 0, 0.14, 2.2, 0.14, W); for (const k of [0, Math.PI]) { const f = k ? -1 : 1; tpkFace(b, tpkWallAt(0, 0, k, 0.08), [[f * 0.05, Y + 7.5, 0], [f * 1.4, Y + 7.9, 0], [f * 0.05, Y + 8.35, 0]], TPK_OUT, TPK.gold); }
  }
  for (let i = 0; i < 10; i++) { const P = tpkFacet(10, i, 0, 0, 2.9); tpkLight(b, P, 0, 0.76, Y + 0.95, Y + 3.2, 0, lit, undefined, 0xffc870); if (i < 8 && i % 3 === 1) tpkLight(b, tpkFacet(8, i, 0, 0, 3.1), 0, 0.5, 5, 7, 0.4, lit, W); }
  for (let i = 0; i < 10; i += 2) tpkLight(b, tpkFacet(10, i, 0, 0, 1.2), 0, 0.26, Y + 5.2, Y + 5.75, 0, lit);
}
const TPK_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [tpkStation, tpkClockTower, tpkLookout];
const tpkMarks = (): CityMark[] => TPK_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["liftstation", "clocktower", "lookout"][kind]}${i}`, at: [x, z, rot], draw(b) { TPK_MARK[kind](b, false); }, lights(b) { TPK_MARK[kind](b, true); } }));

export const TPK_DRESS: CityDress = {
  draws: {
    // (16.5 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    tpkFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); TPK_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.0165, CURB_H + y1 + 0.0165, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") tpkWorks(s, r, tpkCm(t)); },
    dock(r, _g, s, _rnd, t) { tpkDock(s, r, tpkCm(t)); },
    warehouse(r, _g, s, _rnd, t) { tpkWarehouse(s, r, tpkCm(t)); },
  },
  building(s, R, b, rnd) { drawHillHouse("cablehill", s, R, b, rnd); },
  // A streetlight is a painted iron post with a cross-arm at its top, from which two globes hang, one over the road and a nearer
  // one over the pavement.
  lamp(s, x, z, hx, hz) {
    const y = CURB_H, l = Math.hypot(hx - x, hz - z), px = (hx - x) / l, pz = (hz - z) / l, a = Math.atan2(pz, px), C = 0x1f6a74, k = Math.min(0.75, l * 0.5), qx = x - px * k, qz = z - pz * k;
    tpkBeam(s, [x, y, z], [x, 8.1, z], 0.17, C); tpkBeam(s, [qx, 8, qz], [hx, 8, hz], 0.1, C);
    for (const [u, v] of [[hx, hz], [qx, qz]]) tpkTurned(s, 5, u, v, [[7.12, 0.1, TPK.lamp], [7.4, 0.32, TPK.lamp], [7.72, 0.14, TPK.lamp]], a, TPK_LAMP);
    const fine = s.mark();
    for (const [u, v] of [[hx, hz], [qx, qz]]) tpkTurned(s, 5, u, v, [[7.66, 0.25, TPK.gold], [7.96, 0, TPK.gold]], a);
    s.boxOpen(3, x, y + 0.45, z, 0.38, 0.9, 0.38, TPK.gold, Math.atan2(px, pz)); s.cone(x, 8.3, z, 0.13, 0.4, TPK.gold, 4);
    s.fineFrom(fine);
  },
  marks: tpkMarks, markReach: 700,
};
