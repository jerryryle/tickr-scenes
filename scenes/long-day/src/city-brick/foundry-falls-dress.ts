// Foundry Falls's own drawing (docs/long-day-cities.md, "A city's own dressing"): the glass roofs and tall windows of its
// works, docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of
// landmark. Every top-level name starts with "ffl", "FFL" or "Ffl", since the build joins all modules in one scope.
//
// Most of it is drawn through an FflWall, which gives the point u m to the right and y m up on a wall and d m out of it.
// A roof is drawn through its front wall's, with d below 0.
import type { CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import type { Recipe, Trim } from "../contents.ts";
import { shade } from "../colour.ts";
import { DC } from "../decor.ts";
import { BAY } from "../facade.ts";
import { FACADE } from "../facadetiles.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { FFL_BARE, FFL_BOARDS, FFL_MARKS, FFL_SIGNS } from "./foundry-falls-look.ts";

type FflP = readonly [number, number, number];
type FflWall = (u: number, y: number, d: number) => FflP;
const FFL = { white: 0xeae4d4, buff: 0xd8c096, slate: 0x7f8a8c, stucco: 0xcdd2c8, steel: 0x394148, roof: 0x4a5058, zinc: 0x7a8488, spark: 0xd8622c, gold: 0xe8b04a, bronze: 0xb07a34, pane: 0x86a4b2, glow: 0xf2b458, lamp: 0xffe2a8 };
const FFL_LIT = -6, FFL_LAMP = -2;   // the aux tags of a face that shines in its own colour after dark, and of a warm lamp
// A pane is blue-grey by day and shines in a lantern's gold after dark (facade.ts aux.z -5). `i` picks its shade, and one in nine stays dark.
const FFL_PANES = [0x7f9dac, 0x8caab6, 0x7391a2, 0x86a0a8];
const fflPane = (i: number): [c: number, tag: number] => [FFL_PANES[i % 4], i % 9 === 4 ? -1 : -5];
const fflDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 125;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const fflWallAt = (x: number, z: number, a: number, r: number): FflWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d). `pane` makes it glass.
function fflFace(s: Batch, P: FflWall, q: readonly FflP[], n: FflP, c: number, tag = -1, pane = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  if (pane >= 0) [c, tag] = fflPane(pane);
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const FFL_OUT: FflP = [0, 0, 1];
const fflRect = (s: Batch, P: FflWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tag);
// A bar flat on a wall from one point to another, `t` m wide.
function fflBar(s: Batch, P: FflWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A shelf or a board on a wall from d0 to d1 m out of it: its front and top and, with `ends`, its underside and two ends.
function fflShelf(s: Batch, P: FflWall, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: number, ends = true) {
  const e = shade(c, 0.78); fflRect(s, P, u0, u1, y0, y1, d1, c);
  s.quad(P(u0, y1, d1), P(u1, y1, d1), P(u1, y1, d0), P(u0, y1, d0), c, -1); if (!ends) return;
  s.quad(P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1), e, -1);
  s.quad(P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0), e, -1); s.quad(P(u1, y0, d1), P(u1, y0, d0), P(u1, y1, d0), P(u1, y1, d1), e, -1);
}
// The outline of a window hw m half as wide whose head rises `rise` m over y1 - rise in `n` steps.
function fflArchOf(u: number, hw: number, y0: number, y1: number, rise: number, n: number): [number, number][] {
  const L: [number, number][] = [[u - hw, y0], [u + hw, y0]];
  if (rise < 0.05) return [...L, [u + hw, y1], [u - hw, y1]];
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; L.push([u + hw * Math.cos(a), y1 - rise + rise * Math.sin(a)]); }
  return L;
}
// A window: its pane, and near by its bars, its transom and a sill. A `light` one has fewer bars and no sill.
function fflWindow(s: Batch, P: FflWall, u: number, hw: number, y0: number, y1: number, rise: number, d: number, cell: number, bar: number, sill: number, light = false) {
  fflFace(s, P, fflArchOf(u, hw, y0, y1, rise, hw > 2 ? 6 : 4).map(([a, y]) => [a, y, d] as const), FFL_OUT, 0xffffff, -1, cell);
  const n0 = s.mark(), n = Math.max(2, Math.round(hw * 2 / (light ? 1.9 : 0.95))), y = y1 - rise;
  for (let i = 1; i < n; i++) { const a = -hw + 2 * hw * i / n; fflRect(s, P, u + a - 0.05, u + a + 0.05, y0, y + rise * Math.sqrt(1 - (a / hw) ** 2) * 0.96, d + 0.02, bar); }
  if (y - y0 > 1.2) fflRect(s, P, u - hw, u + hw, y - 0.06, y + 0.06, d + 0.035, bar);
  if (!light) fflRect(s, P, u - hw - 0.15, u + hw + 0.15, y0 - 0.26, y0 - 0.01, d + 0.05, sill);
  s.fineFrom(n0);
}

// ---- roofs of glass ---------------------------------------------------------------------------------
// The roof on a building's flat top, from u0 to u1 along its front and from v0 to v1 m back from it. `y` is the height of the
// flat top, `w` the walls' colour and `c` the roof's. Its kinds are 0 saw teeth, 1 a long monitor, 2 a row of lanterns, 3 glass
// slopes towards the street and 4 vaults with glass ends.
const FFL_ROOFS = 5;
function fflRoof(s: Batch, P: FflWall, kind: number, u0: number, u1: number, v0: number, v1: number, y: number, w: number, c: number, seed: number) {
  const W = u1 - u0, D = v1 - v0, yb = y + 0.52, h = (i: number) => hash2(seed, i, 0x3f, 0xff1), cell = (i: number) => Math.floor(h(i + 40) * 60), flip = h(1) < 0.5;
  const F = (q: FflP[], n: FflP, col: number, pane = -1) => fflFace(s, P, q.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col, -1, pane);
  const front: FflP = [0, 0, -1], back: FflP = [0, 0, 1], up: FflP = [0, 1, 0];
  // The upstand it stands on, whose front hides the parapet.
  const curb = (a: number, b: number, p: number, q: number) => { const e = shade(w, 0.9), lo = y + 0.07; F([[a, lo, p], [b, lo, p], [b, yb, p], [a, yb, p]], front, w); F([[a, lo, q], [b, lo, q], [b, yb, q], [a, yb, q]], back, e); F([[a, lo, p], [a, lo, q], [a, yb, q], [a, yb, p]], [-1, 0, 0], e); F([[b, lo, p], [b, lo, q], [b, yb, q], [b, yb, p]], [1, 0, 0], e); };
  if (kind === 0) {
    const n = Math.max(1, Math.round(W / (W > 30 ? 6.2 : 5))), p = W / n, big = Math.min(2.7, p * 0.62), odd = h(2) < 0.4 && n > 2, lit = h(3) < 0.65; curb(u0, u1, v0, v1);
    for (let i = 0; i < n; i++) {
      const l = u0 + i * p, r = l + p, [g, e] = flip ? [r, l] : [l, r], t = yb + (odd && i % 2 ? big * 0.55 : big), k = flip ? 1 : -1, m = (g * 2 + e) / 3;
      for (const [v, f] of [[v0, front], [v1, back]] as const) F([[g, yb, v], [e, yb, v], [g, t, v]], f, w);
      if (lit) F([[g, yb, v0 - 0.03], [e, yb, v0 - 0.03], [g, t, v0 - 0.03]].map(([a, b, q]) => [m + (a - m) * 0.7, yb + (t - yb) / 3 + (b - yb - (t - yb) / 3) * 0.66, q] as const), front, 0xffffff, cell(i));
      F([[g, t, v0], [g, t, v1], [e, yb, v1], [e, yb, v0]], up, i % 2 ? c : shade(c, 1.08));
      F([[g, yb, v0], [g, yb, v1], [g, t, v1], [g, t, v0]], [k, 0, 0], 0xffffff, cell(i + 9));
    }
    const n0 = s.mark(), m = Math.max(2, Math.round(D / 1.6)), k = flip ? 1 : -1;
    for (let i = 0; i < n; i++) { const g = u0 + i * p + (flip ? p : 0) + k * 0.03, t = yb + (odd && i % 2 ? big * 0.55 : big); for (let j = 1; j < m; j += 2) { const v = v0 + D * j / m; F([[g, yb, v - 0.06], [g, yb, v + 0.06], [g, t, v + 0.06], [g, t, v - 0.06]], [k, 0, 0], FFL.steel); } }
    s.fineFrom(n0);
  } else if (kind === 1) {
    const e = Math.min(1.1, W * 0.1), a = u0 + e, b = u1 - e, p = v0 + Math.min(1.3, D * 0.16), q = Math.min(v1 - 0.6, p + 4.4), gh = 1.5 + h(4) * 0.5, y0 = y + 0.05, t = yb + gh, m = Math.max(1, Math.min(6, Math.round((b - a) / 5))), mid = (p + q) / 2, top = t + 0.45 + (q - p) * 0.24, o = 0.3;
    for (let i = 0; i < m; i++) { const l = a + (b - a) * i / m, r = a + (b - a) * (i + 1) / m; F([[l, y0, p], [r, y0, p], [r, t, p], [l, t, p]], front, 0xffffff, cell(i)); }
    F([[a, y0, q], [b, y0, q], [b, t, q], [a, t, q]], back, 0xffffff, cell(8));
    for (const [u, k] of [[a, -1], [b, 1]]) F([[u, y0, p], [u, y0, q], [u, t, q], [u, top, mid], [u, t, p]], [k, 0, 0], w);
    F([[a - o, t - 0.06, p - o], [b + o, t - 0.06, p - o], [b + o, top + 0.06, mid], [a - o, top + 0.06, mid]], [0, 1, -1], c); F([[a - o, t - 0.06, q + o], [b + o, t - 0.06, q + o], [b + o, top + 0.06, mid], [a - o, top + 0.06, mid]], [0, 1, 1], shade(c, 1.08));
    const n0 = s.mark(), n = Math.max(2, Math.round((b - a) / (W > 30 ? 3 : 1.7))); F([[a - o, t - 0.3, p - o + 0.02], [b + o, t - 0.3, p - o + 0.02], [b + o, t - 0.05, p - o + 0.02], [a - o, t - 0.05, p - o + 0.02]], front, w);
    for (let i = 0; i <= n; i++) { const u = a + 0.08 + (b - a - 0.16) * i / n; F([[u - 0.07, y0, p - 0.03], [u + 0.07, y0, p - 0.03], [u + 0.07, t, p - 0.03], [u - 0.07, t, p - 0.03]], front, FFL.steel); }
    s.fineFrom(n0);
  } else if (kind === 2) {
    const n = Math.max(1, Math.round(W / (W > 30 ? 8 : 6.6))), p = W / n, r = Math.min(1.55, p * 0.36, D * 0.3), v = v0 + Math.min(D / 2, r + 1.1), gh = 1.7 + h(4) * 0.8, y0 = y + 0.05, drum = h(5) < 0.4;
    for (let i = 0; i < n; i++) {
      const u = u0 + (i + 0.5) * p + 0.0113, t = yb + gh * (n > 2 && i === n >> 1 ? 1.35 : 1), K = drum ? [0, 1, 2, 3, 4, 5].map((j) => [Math.cos((j + 0.5) * Math.PI / 3), Math.sin((j + 0.5) * Math.PI / 3)]) : [[-1, -1], [1, -1], [1, 1], [-1, 1]], R = drum ? r * 1.12 : r;
      K.forEach(([a, b], j) => {
        const [e, g] = K[(j + 1) % K.length], f: FflP = [a + e, 0, b + g], q = 1.2;
        F([[u + a * R, y0, v + b * R], [u + e * R, y0, v + g * R], [u + e * R, t, v + g * R], [u + a * R, t, v + b * R]], f, 0xffffff, cell(i));
        F([[u + a * R * q, t - 0.08, v + b * R * q], [u + e * R * q, t - 0.08, v + g * R * q], [u, t + R * 0.85, v]], [f[0], 2, f[2]], j % 2 ? c : shade(c, 1.12));
      });
      const n0 = s.mark();
      for (const [a, b] of K) if (b < 0.2) { const x = u + a * R * 1.02, z = v + b * R * 1.03, k = 0.09; F([[x - k, y0, z], [x + k, y0, z], [x + k, t, z], [x - k, t, z]], front, FFL.steel); }
      F([[u - R * 1.02, t - 0.75, v - R * 1.05], [u + R * 1.02, t - 0.75, v - R * 1.05], [u + R * 1.02, t - 0.63, v - R * 1.05], [u - R * 1.02, t - 0.63, v - R * 1.05]], front, FFL.steel);
      const b = P(u, t + R * 0.85 + 0.2, -v); s.cone(b[0], b[1], b[2], 0.14, 0.7, FFL.spark, 4);
      s.fineFrom(n0);
    }
  } else if (kind === 3) {
    const rows = D > 11.5 ? 2 : 1, a = 2 + h(4) * 0.8, b = Math.min(3.2, (D - 0.8) / rows - a); curb(u0, u1, v0, v1);
    for (let j = 0; j < rows; j++) {
      const p = v0 + 0.02 + j * (a + b + 0.6), t = yb + (2.3 + h(6) * 0.7) * (j ? 1.12 : 1), m = Math.max(1, Math.min(j ? 4 : 8, Math.round(W / (j ? 9 : 4)))), g = p + a, q = g + b;
      for (let i = 0; i < m; i++) { const l = u0 + W * i / m, r = u0 + W * (i + 1) / m; F([[l, yb, p], [r, yb, p], [r, t, g], [l, t, g]], [0, 1, -1], 0xffffff, cell(i + j * 9)); }
      F([[u0, t, g], [u1, t, g], [u1, yb, q], [u0, yb, q]], [0, 1, 1], c);
      for (const [u, k] of [[u0, -1], [u1, 1]]) F([[u, yb, p], [u, t, g], [u, yb, q]], [k, 0, 0], w);
      const n0 = s.mark(), n = Math.max(2, Math.round(W / (W > 30 ? 3.4 : 2))), l = Math.hypot(a, t - yb), oy = a / l * 0.08, ov = (t - yb) / l * 0.08;
      if (!j) for (let i = 0; i <= n; i++) { const u = u0 + 0.08 + (W - 0.16) * i / n; F([[u - 0.07, yb + oy, p - ov], [u + 0.07, yb + oy, p - ov], [u + 0.07, t + oy, g - ov], [u - 0.07, t + oy, g - ov]], [0, 1, -1], FFL.steel); }
      s.fineFrom(n0);
    }
    F([[u0, yb, v0], [u1, yb, v0], [u1, yb, v1], [u0, yb, v1]], up, shade(c, 0.9));
  } else {
    const n = Math.max(1, Math.round(W / (W > 30 ? 12 : 9))), p = W / n, m = 5, R = p / 2 - 0.12, rise = Math.min(R * 0.92, 3.4); curb(u0, u1, v0, v1);
    for (let i = 0; i < n; i++) {
      const u = u0 + (i + 0.5) * p, at = (k: number, j: number, v: number): FflP => [u + R * k * Math.cos(j / m * Math.PI), yb + rise * k * Math.sin(j / m * Math.PI), v], J = [0, 1, 2, 3, 4, 5];
      F(J.map((j) => at(1, j, v0)), front, w); F(J.map((j) => at(0.76, j, v0 - 0.03)), front, 0xffffff, cell(i)); F(J.map((j) => at(1, j, v1)), back, shade(w, 0.9));
      // (The crown of the vault is glass too.)
      for (let j = 0; j < m; j++) F([at(1, j, v0), at(1, j + 1, v0), at(1, j + 1, v1), at(1, j, v1)], [Math.cos((j + 0.5) / m * Math.PI), Math.sin((j + 0.5) / m * Math.PI), 0], j === 2 ? 0xffffff : c, j === 2 ? cell(i + 9) : -1);
      const n0 = s.mark(); for (const a of [-0.5, 0, 0.5]) { const x = u + a * R * 0.76; F([[x - 0.07, yb, v0 - 0.05], [x + 0.07, yb, v0 - 0.05], [x + 0.07, yb + rise * 0.72 * Math.sqrt(1 - a * a), v0 - 0.05], [x - 0.07, yb + rise * 0.72 * Math.sqrt(1 - a * a), v0 - 0.05]], front, FFL.steel); }
      s.fineFrom(n0);
    }
  }
}

// ---- walls of windows -------------------------------------------------------------------------------
// What a wall must keep free: no window from u0 to u1 below y.
interface FflKeep { u0: number; u1: number; y: number }
// Tall windows along a wall hw m to each side of its middle, from y0 up to y1. Its kinds are 0 round-headed windows, 1 piers with
// wide panes between them, 2 a long light under the roof with small round heads below it, and 3 great half-round lights.
const FFL_WALLS = 4;
function fflWindows(s: Batch, P: FflWall, kind: number, hw: number, y0: number, y1: number, o: number, w: number, keep: readonly FflKeep[], seed: number, light = false) {
  const H = y1 - y0, pale = fflDark(w) || w === FFL.slate ? FFL.white : shade(w, 1.12), trim = fflDark(w) ? pale : shade(w, 0.8), W = hw * 2, d = o + 0.03;
  if (H < 1.1 || W < 2.2) return;
  const n = Math.max(1, Math.round(W / [4.4, 5.4, 5, 8.6][kind] / (light ? 1.4 : 1))), p = W / n, cell = (i: number) => Math.floor(hash2(seed, i, 0x71, 0xff1) * 60);
  // (Over what must be kept free a window starts higher, or is left out.)
  const one = (i: number, u: number, h: number, a: number, b: number, rise: number) => {
    const lo = keep.reduce((m, k) => u + h > k.u0 - 0.15 && u - h < k.u1 + 0.15 ? Math.max(m, k.y + 0.3) : m, a), r = Math.min(rise, h, (b - lo) * 0.8);
    if (b - lo > 0.75) fflWindow(s, P, u, h, lo, b, r, d, cell(i), FFL.steel, pale, light);
  };
  for (let i = 0; i < n; i++) {
    const u = -hw + (i + 0.5) * p;
    if (kind === 0) one(i, u, Math.min(light ? 1.7 : 1.35, p * 0.33), y0, y1, 9);
    else if (kind === 1) one(i, u, Math.max(0.7, p / 2 - 0.62), y0, y1, 0);
    else if (kind === 2) { const cut = y1 - Math.min(1.7, H * 0.42); one(i, u, p / 2 - 0.12, cut, y1, 0); if (cut - y0 > 1.7) one(i + 20, u, Math.min(0.8, p * 0.24), y0, cut - 0.8, 9); }
    else one(i, u, Math.min(p / 2 - 0.6, light ? 4.4 : 3.6), y0, y1, 9);
  }
  if (kind === 1) for (let i = 0; i <= n; i++) {
    const u = Math.max(-hw + 0.3, Math.min(hw - 0.3, -hw + i * p)); if (keep.some((k) => u + 0.35 > k.u0 && u - 0.35 < k.u1 && k.y > y0)) continue;
    const f = 0.24, a = u - 0.3, b = u + 0.3, lo = y0 - 0.5, hi = y1 + 0.35; fflRect(s, P, a, b, lo, hi, o + f, trim);
    s.quad(P(a, lo, o), P(a, lo, o + f), P(a, hi, o + f), P(a, hi, o), shade(trim, 0.85), -1); s.quad(P(b, lo, o + f), P(b, lo, o), P(b, hi, o), P(b, hi, o + f), shade(trim, 0.85), -1);
  }
}
// The four walls of a box, by facade.ts facadeBox's order of sides, and half of each one's length.
const FFL_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function fflSide(t: Trim, k: number): [FflWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [fflWallAt(x, z, FFL_ANG[k], a), b, a * 2] : [fflWallAt(x, z, FFL_ANG[k], b), a, b * 2];
}
// A skin of painted brick or stucco over a wall.
const fflSkin = (s: Batch, P: FflWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile: number) => { if (u1 > u0 && y1 > y0) s.quad(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), c, tile, Math.max(1, Math.round((u1 - u0) / 2.2)), (y1 - y0) / 2.2); };
const FFL_COATS = [FFL.white, FFL.buff, FFL.stucco, FFL.slate], FFL_CAPS = [FFL.roof, 0x565c60, FFL.zinc];

// ---- the works, docks and warehouses -------------------------------------------------------------------
// A works on a lot. Its roof and its walls go by where it stands along its street, so that two side by side have different ones.
function fflWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], base = Math.floor(hash2(Math.round(at[0]), Math.round(at[1]), 0x5a, 0xff1) * 60), i = Math.floor((t.x0 + 60) / 5.2), seed = base * 97 + i;
  const roof = (base + i) % FFL_ROOFS, kind = (base * 3 + i) % FFL_WALLS, wall = r.wall as number, c = shade(wall, 1.06), tile = FACADE.VICT_PLAIN + (wall === FFL.buff || i % 2 ? 0 : 64), cap = FFL_CAPS[Math.floor(hash2(seed, 2, 0x5a, 0xff1) * 3)];
  const [P, hw, D] = fflSide(t, 2), w = hw * 2, o = 0.05, y0 = CURB_H, y1 = t.top;
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(w / BAY)), du = -(bays > 1 ? w * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.7), b = Math.min(hw, du + 1.7), head = CURB_H + 3.1;
  fflSkin(s, P, -hw, a, y0, y1, o, c, tile); fflSkin(s, P, b, hw, y0, y1, o, c, tile); fflSkin(s, P, a, b, head, y1, o, c, tile);
  fflWindows(s, P, kind, hw - 0.3, y0 + (kind === 3 ? 2.4 : 1.35), y1 - 0.75, o, c, [{ u0: a, u1: b, y: head }], seed);
  // The band under the roof.
  fflShelf(s, P, -hw + 0.02, hw - 0.02, y1 - 0.3, y1 + 0.16, 0, 0.26, fflDark(c) || wall === FFL.slate ? FFL.white : shade(c, 0.74), false);
  // The side walls, which show at a corner and across a yard.
  for (const k of [1, 3]) {
    const [Q, h] = fflSide(t, k); fflSkin(s, Q, -h, h, y0, y1, o, c, tile);
    if (h > 2) fflFace(s, Q, [[-h + 0.7, y1 - 2.3, o + 0.03], [h - 0.7, y1 - 2.3, o + 0.03], [h - 0.7, y1 - 0.8, o + 0.03], [-h + 0.7, y1 - 0.8, o + 0.03]], FFL_OUT, 0xffffff, -1, Math.floor(hash2(seed, k, 0x5b, 0xff1) * 60));
    const n0 = s.mark(), n = Math.round(h / 0.9); if (h > 2) for (let j = 1; j < n; j++) { const u = -h + 0.7 + (2 * h - 1.4) * j / n; fflRect(s, Q, u - 0.05, u + 0.05, y1 - 2.3, y1 - 0.8, o + 0.05, FFL.steel); }
    s.fineFrom(n0);
  }
  fflRoof(s, P, D < 7 && roof === 4 ? 2 : roof, -hw + 0.0463, hw - 0.0463, -0.0913, D - 0.3627, y1, shade(c, 0.97), cap, seed);
  // An orange steel hood over the door.
  const n0 = s.mark(); fflShelf(s, P, a + 0.15, b - 0.15, head + 0.02, head + 0.24, o, 0.9, FFL.spark); s.fineFrom(n0);
}
// What a block's works leave bare for (FFL_BARE): whether a billboard stands on its roof, and the middle of each wall with a mural.
function fflArt(r: Recipe) {
  const e = FFL_BARE.find(([x, z]) => x === r.at?.[0] && z === r.at?.[1]); if (!e) return undefined;
  const [, , board, ...walls] = e; return { board: board === 1, walls };
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function fflDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0xff1), c = FFL_COATS[Math.floor(h(1) * 4)], kind = Math.floor(h(2) * FFL_WALLS), roof = Math.floor(h(3) * FFL_ROOFS), cap = FFL_CAPS[Math.floor(h(4) * 3)];
  const art = fflArt(r), o = 0.08, y1 = t.top, tile = FACADE.VICT_PLAIN + (h(5) < 0.5 ? 0 : 64), edge = c === FFL.slate ? FFL.white : shade(c, 0.74);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = fflSide(t, k), turn = (k - t.front + 4) % 4, x = P(0, 0, 0), n = P(0, 0, 1);
    if (art?.walls.some(([a, b]) => { const u = (a - x[0]) * (n[0] - x[0]) + (b - x[2]) * (n[2] - x[2]); return Math.abs(u) < 0.5; })) continue;
    // (Over the doors, their lamps and their canopy it begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    const y0 = turn === 0 ? 6.02 : CURB_H + 0.01, name = [{ u0: -5.2, u1: 5.2, y: 7.7 }];
    fflSkin(s, P, -hw - o, hw + o, y0, y1, o, c, tile);
    if (turn % 2) fflWindows(s, P, kind === 1 ? 0 : kind, hw - 0.8, y1 - Math.min(5.2, y1 - 2.4), y1 - 0.9, o, c, [], seed + k, true);
    else fflWindows(s, P, turn ? (kind + 1) % FFL_WALLS : kind, hw - 0.3, turn ? 2.6 : 6.5, y1 - 0.9, o, c, turn ? [] : name, seed + k, true);
    fflShelf(s, P, -hw - o, hw + o, y1 - 0.3, y1 + 0.16, 0, turn % 2 ? 0.2 : 0.27, edge, false);
  }
  const [P, hw, D] = fflSide(t, t.front), spot = DC.roofs[DC.roofs.length - 1], up = spot ? spot.top - y1 : 0;
  if (up > 1.5 && up < 1.7) {
    // (districts.ts buildWarehouse has given it saw teeth, whose glass is a dark box 0.5 m wide. Panes go on that.)
    for (let a = L.a0 + 0.5, i = 0; a < L.a1 - 3; a += 4.5, i++) {
      const [x0, z0] = frontPt(L.side, a + 4.115, L.wall + 0.4), [x1, z1] = frontPt(L.side, a + 4.115, 39.1), [xo, zo] = frontPt(L.side, a, L.wall + 0.4);
      const [pc, tag] = fflPane(Math.floor(h(20 + i) * 60)); s.aux.set(0, 0, tag);
      for (const [p, q] of [[[x0, y1 + 0.2, z0], [x1, y1 + 1.6, z1]], [[x1, y1 + 0.2, z1], [x0, y1 + 1.6, z0]]]) s.tri(p[0], p[1], p[2], q[0], p[1], q[2], q[0], q[1], q[2], pc, [x0 - xo, 0, z0 - zo], true);
      s.aux.set(0, 0, -1);
    }
  } else if (!art?.board) {
    // (A rooftop office stands at one end or the other, and tanks at the back: buildWarehouse.)
    const tall = t.high > y1 + 3.6, e = tall ? 9.2 : 0.4; fflRoof(s, P, roof, -hw + e, hw - e, tall ? 0.36 : -0.11, Math.min(D - 0.4, 7.8), y1, shade(c, 0.97), cap, seed);
  }
}
// A grid block's warehouse: its walls over the dock doors' height, and a monitor down its roof, over its vents.
function fflWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 10), Math.round(t.z0 * 10), 0x5d, 0xff1) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0xff1), c = FFL_COATS[Math.floor(h(1) * 4)], kind = Math.floor(h(2) * FFL_WALLS), y0 = CURB_H + 5.03, y1 = t.top;
  for (let k = 0; k < 4; k++) {
    if (r.ghost === k) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    const [P, hw] = fflSide(t, k); fflSkin(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, c, FACADE.VICT_PLAIN + 64);
    fflWindows(s, P, kind, hw - 0.4, y0 + 0.6, y1 - 0.9, 0.05, c, [], seed + k, true); fflShelf(s, P, -hw - 0.05, hw + 0.05, y1 - 0.3, y1 + 0.16, 0, k % 2 ? 0.2 : 0.27, c === FFL.slate ? FFL.white : shade(c, 0.74), false);
  }
  if (fflArt(r)?.board) return;
  const [P, hw, W] = fflSide(t, 1); fflRoof(s, P, 1, -hw + 1, hw - (r.extra === "tanks" ? 6.4 : 1), W / 2 - 2.8, W / 2 + 2.6, y1, shade(c, 0.97), FFL.roof, seed);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const fflBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const FFL_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a bell
  [[0, 0.08, 0.2, 0.92, 0.2, 0.74, 0.42, 0.26, 0.42], [0, 0.26, 0.42, 0.74, 0.42, 0.62, 0.86, 0.38, 0.86], fflBox(1, 0.4, 0.04, 0.6, 0.2)],
  // a ladle, pouring
  [[0, 0.3, 0.42, 0.82, 0.3, 0.98, 0.72, 0.24, 0.72], [1, 0.27, 0.74, 0.12, 0.06, 0.13], [0, 0.6, 0.72, 0.6, 0.98, 0.09]],
  // a stove
  [fflBox(0, 0.16, 0.2, 0.84, 0.72), fflBox(1, 0.3, 0.3, 0.7, 0.54), fflBox(0, 0.56, 0.72, 0.74, 0.98), fflBox(0, 0.2, 0.04, 0.32, 0.2), fflBox(0, 0.68, 0.04, 0.8, 0.2)],
  // a lamp
  [[1, 0.32, 0.24, 0.68, 0.24, 0.8, 0.66, 0.2, 0.66], [0, 0.14, 0.66, 0.86, 0.66, 0.6, 0.9, 0.4, 0.9], fflBox(0, 0.28, 0.1, 0.72, 0.24)],
  // a flame
  [[0, 0.5, 0.04, 0.88, 0.36, 0.56, 0.98, 0.14, 0.4], [1, 0.5, 0.1, 0.68, 0.32, 0.5, 0.62, 0.32, 0.32]],
  // a gear
  [[0, 0.5, 0.02, 0.5, 0.98, 0.24], [0, 0.02, 0.5, 0.98, 0.5, 0.24], [0, 0.16, 0.16, 0.84, 0.84, 0.24], [0, 0.16, 0.84, 0.84, 0.16, 0.24], [2, 0.5, 0.34, 0.66, 0.5, 0.5, 0.66, 0.34, 0.5]],
  // a hammer
  [[1, 0.2, 0.06, 0.62, 0.7, 0.13], [0, 0.34, 0.9, 0.88, 0.54, 0.28]],
  // the sun
  [[0, 0.5, 0.2, 0.8, 0.5, 0.5, 0.8, 0.2, 0.5], fflBox(0, 0.29, 0.29, 0.71, 0.71), [1, 0.5, 0.86, 0.5, 1, 0.1], [1, 0.5, 0, 0.5, 0.14, 0.1], [1, 0, 0.5, 0.14, 0.5, 0.1], [1, 0.86, 0.5, 1, 0.5, 0.1]],
  // a key
  [[0, 0.28, 0.24, 0.54, 0.5, 0.28, 0.76, 0.02, 0.5], [2, 0.28, 0.39, 0.39, 0.5, 0.28, 0.61, 0.17, 0.5], [0, 0.48, 0.5, 0.97, 0.5, 0.12], [0, 0.88, 0.48, 0.88, 0.22, 0.13]],
  // a cup, steaming
  [[0, 0.28, 0.12, 0.62, 0.12, 0.76, 0.6, 0.14, 0.6], [0, 0.7, 0.5, 0.95, 0.42, 0.1], [1, 0.34, 0.68, 0.34, 0.95, 0.09], [1, 0.56, 0.68, 0.56, 0.95, 0.09]],
  // a shoe
  [[0, 0.16, 0.2, 0.96, 0.2, 0.9, 0.42, 0.16, 0.5], [0, 0.16, 0.42, 0.52, 0.42, 0.54, 0.9, 0.12, 0.9], fflBox(1, 0.14, 0.06, 0.4, 0.2)],
  // a drop
  [[0, 0.5, 0.06, 0.84, 0.36, 0.5, 0.98, 0.16, 0.36], [1, 0.36, 0.34, 0.5, 0.16, 0.1]],
];
const fflPaints = (c: number) => fflDark(c) ? [0xf4ead2, FFL.gold, c] : c === FFL.spark ? [0xfff2da, 0x3a2a24, c] : [0x2f3a42, FFL.spark, c];
// An emblem on a wall, `h` m square about (u, y).
function fflEmblem(s: Batch, P: FflWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  FFL_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, FFL_LIT);
    else fflBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, FFL_LIT);
  });
}
const fflBoardOf = (v: number) => FFL_BOARDS[Math.floor(v / FFL_SIGNS) % FFL_BOARDS.length];

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of an fflFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type FflHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A cast-iron plate with clipped corners: an emblem at one end or in the middle, and raised bars beside it for its words.
const fflPlate: FflHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: FflWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = fflBoardOf(v), paints = fflPaints(c), r = hash2(v, Math.round(a * 100), 3, 5), m = r < 0.4 || e - a < h * 2.6 ? (a + e) / 2 : r < 0.7 ? a + h * 0.62 : e - h * 0.62, k = h * 0.2, ym = (y0 + y1) / 2;
  const oct = (g: number, d: number): FflP[] => [[a + k, y0 + g, d], [e - k, y0 + g, d], [e - g, y0 + k, d], [e - g, y1 - k, d], [e - k, y1 - g, d], [a + k, y1 - g, d], [a + g, y1 - k, d], [a + g, y0 + k, d]];
  fflFace(s, P, oct(0, 0.0967), FFL_OUT, FFL.steel); fflFace(s, P, oct(0.07, 0.1093), FFL_OUT, c, FFL_LIT);
  const fine = s.mark();
  s.quad(P(a + k, y1, 0.0967), P(e - k, y1, 0.0967), P(e - k, y1, 0), P(a + k, y1, 0), FFL.steel, -1); s.quad(P(a + k, y0, 0), P(e - k, y0, 0), P(e - k, y0, 0.0967), P(a + k, y0, 0.0967), FFL.steel, -1);
  s.quad(P(a, y0 + k, 0), P(a, y0 + k, 0.0967), P(a, y1 - k, 0.0967), P(a, y1 - k, 0), FFL.steel, -1); s.quad(P(e, y0 + k, 0.0967), P(e, y0 + k, 0), P(e, y1 - k, 0), P(e, y1 - k, 0.0967), FFL.steel, -1);
  fflEmblem(s, P, m, ym, h * 0.72, 0.1213, v % FFL_SIGNS, paints);
  for (const [p, q] of [[a + h * 0.22, m - h * 0.5], [m + h * 0.5, e - h * 0.22]]) if (q - p > 0.7) {
    fflRect(s, P, p, q, ym + h * 0.02, ym + h * 0.2, 0.1213, paints[0], FFL_LIT); const l = (q - p) * (0.55 + hash2(v, 1, 9, 2) * 0.3); fflRect(s, P, (p + q - l) / 2, (p + q + l) / 2, ym - h * 0.22, ym - h * 0.1, 0.1213, paints[1], FFL_LIT);
  }
  s.fineFrom(fine);
};
// A disc, a bell or a lantern of sheet iron that hangs from an arm over the pavement, its emblem on both sides. Each outline is
// half its width by the height, from its foot up, and the emblem's middle and size.
const FFL_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[0.21, 0], [0.5, 0.29], [0.5, 0.71], [0.21, 1]], y: 0.5, k: 0.62 },
  { at: [[0.52, 0], [0.4, 0.26], [0.33, 0.72], [0.14, 1]], y: 0.42, k: 0.5 },
  { at: [[0.3, 0], [0.44, 0.74], [0.5, 0.74], [0.1, 1]], y: 0.4, k: 0.54 },
];
const fflHanger: FflHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0113, h = y1 - y0, c = fflBoardOf(v), paints = fflPaints(c), zm = -o - 0.16 - h * 0.52, H = FFL_HANGERS[Math.floor(v / 5) % 3], y = y1 + 0.13, t = 0.045, side = (k: number): FflWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) for (let i = 0; i + 1 < H.at.length; i++) { const [p, q] = H.at[i], [g, f] = H.at[i + 1]; if (f > q) s.quad(side(k)(-p * h, y0 + q * h, 0), side(k)(p * h, y0 + q * h, 0), side(k)(g * h, y0 + f * h, 0), side(k)(-g * h, y0 + f * h, 0), c, FFL_LIT); }
  const fine = s.mark(), rim = fflDark(c) ? FFL.gold : FFL.steel;
  for (const k of [-1, 1]) { for (let i = 0; i + 1 < H.at.length; i++) { const [p, q] = H.at[i], [g, f] = H.at[i + 1], z0 = zm - k * p * h, z1 = zm - k * g * h; s.quad([x + k * t, y0 + q * h, z0], [x - k * t, y0 + q * h, z0], [x - k * t, y0 + f * h, z1], [x + k * t, y0 + f * h, z1], rim, -1); } fflEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.012, v % FFL_SIGNS, paints); }
  s.boxFaces(15, x, y, (zm - h * 0.56 - o) / 2, 0.055, 0.055, h * 0.56 - o - zm, FFL.steel);
  s.fineFrom(fine);
};
// A lantern by a door: a glass box in an iron cap and foot, on an arm.
const fflDoorLamp: FflHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.27, fine = s.mark();
  s.boxFaces(15, x, y0 + 0.2, (z - o) / 2, 0.05, 0.05, -z - o, FFL.steel);
  s.aux.set(0, 0, FFL_LIT); s.boxFaces(59, x, y0 - 0.06, z, 0.22, 0.34, 0.22, FFL.lamp); s.aux.set(0, 0, -1);
  s.cone(x, y0 + 0.2, z, 0.22, 0.18, FFL.steel, 4, 0, Math.PI / 4); s.boxFaces(63, x, y0 - 0.26, z, 0.26, 0.06, 0.26, FFL.steel);
  s.fineFrom(fine);
};
const FFL_HUNG: readonly (FflHung | null)[] = [null, fflPlate, fflHanger, fflDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes, lamps and fires alone, a little proud,
// which are what shines after dark. The feet go 3 m into the ground for a slope.
const FFL_DEEP = -3;
// A round tower of n facets about (x, z): its outline as height, radius and the colour of the band above.
type FflTurn = readonly (readonly [y: number, r: number, c: number])[];
function fflTurned(b: Batch, n: number, x: number, z: number, T: FflTurn) {
  const at = (i: number, r: number, y: number): FflP => [x + r * Math.cos(i / n * 2 * Math.PI), y, z + r * Math.sin(i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = (i + 0.5) / n * 2 * Math.PI;
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, [Math.cos(o), 1, Math.sin(o)]);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, -1);
  }
}
// Facet i of such a tower where its radius is r, as a wall.
const fflFacet = (n: number, i: number, x: number, z: number, r: number) => fflWallAt(x, z, (i + 0.5) / n * 2 * Math.PI, r * Math.cos(Math.PI / n));
// A window of a landmark, or its light.
function fflLight(b: Batch, P: FflWall, u: number, hw: number, y0: number, y1: number, rise: number, lit: boolean, glow = FFL.glow) { fflFace(b, P, fflArchOf(u, lit ? hw - 0.04 : hw, y0, y1, rise, 4).map(([a, y]) => [a, y, lit ? 0.12 : 0.06] as const), FFL_OUT, lit ? glow : FFL.pane); }
// A square beam between two points.
function fflBeam(b: Batch, p: FflP, q: FflP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: FflP, i: number): FflP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
// The blast furnace: its shell with the fire at its throat, the inclined hoist that feeds it, three hot-blast stoves and the
// casting house, whose saw teeth are glass.
const FFL_SHELL: FflTurn = [[FFL_DEEP, 4.3, 0x5a5f62], [3.4, 4.3, FFL.spark], [4.2, 4.8, FFL.steel], [23.5, 2.9, FFL.white], [24.6, 2.9, FFL.steel], [27.4, 2.1, FFL.steel]];
function fflFurnace(b: Batch, lit: boolean) {
  const fx = -4.4, fz = 1.6, n = 9;
  if (!lit) {
    fflTurned(b, n, fx, fz, FFL_SHELL);
    // The platform round its throat, the hood on four legs, and the pipe that takes the gas down.
    fflTurned(b, 8, fx, fz, [[24.7, 2.8, FFL.steel], [24.75, 4.3, FFL.spark], [25.25, 4.3, FFL.steel], [25.3, 2.2, FFL.steel]]);
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) fflBeam(b, [fx + x, 25.2, fz + z], [fx + x * 0.8, 31.6, fz + z * 0.8], 0.42, FFL.steel);
    fflTurned(b, 5, fx, fz, [[31.4, 2.6, FFL.spark], [32.1, 2.5, FFL.steel], [34, 0, FFL.steel]]);
    fflBeam(b, [fx - 1.4, 29, fz + 0.6], [fx - 5.6, 22.5, fz + 2.6], 1.1, FFL.zinc); fflBeam(b, [fx - 5.6, 23, fz + 2.6], [fx - 5.6, FFL_DEEP, fz + 2.6], 1.1, FFL.zinc);
    // The hoist: two rails on bents, up from the stock pit at the front.
    for (const x of [-0.9, 0.9]) fflBeam(b, [fx + x, 0.4, -7], [fx + x, 27.6, fz - 1.8], 0.45, FFL.spark);
    for (const k of [0.3, 0.62]) { const y = 0.4 + 27.2 * k, z = -7 + (fz + 5.2) * k; for (const x of [-0.9, 0.9]) fflBeam(b, [fx + x * 1.7, FFL_DEEP, z + 0.4], [fx + x, y, z], 0.34, FFL.steel); }
    b.boxR(fx, 14.7, -3.55, 1.5, 2.6, 1.3, FFL.steel, Math.atan2(fz + 5.2, 27.2), 0, 0);
    // The stoves, in a row behind the casting house, and the main over them.
    for (const x of [1.6, 5.4, 9.2]) fflTurned(b, 7, x, 4.8, [[FFL_DEEP, 1.75, FFL.white], [15.5, 1.75, FFL.spark], [16.1, 1.75, FFL.white], [18.4, 1.7, FFL.steel], [20.2, 0, FFL.steel]]);
    fflBeam(b, [fx + 3, 12.4, fz + 0.8], [11, 12.4, 2.9], 0.9, FFL.zinc);
    // The casting house's walls and its four teeth.
    b.boxFaces(51, 5.3, (6.4 + FFL_DEEP) / 2, -2.4, 11.4, 6.4 - FFL_DEEP, 8.2, FFL.buff); b.boxFaces(55, 5.3, 6.5, -2.4, 11.8, 0.5, 8.6, FFL.white);
  }
  const P = fflWallAt(5.3, -2.4, -Math.PI / 2, 4.1), E = fflWallAt(5.3, -2.4, 0, 5.7);
  for (let i = 0; i < 4; i++) {
    const l = -5.7 + i * 2.85, r = l + 2.85, y = 6.74, t = 9;
    if (!lit) { for (const [d, f] of [[0, 1], [-8.2, -1]]) fflFace(b, P, [[l, y, d], [r, y, d], [l, t, d]], [0, 0, f], FFL.buff); fflFace(b, P, [[l, t, 0], [l, t, -8.2], [r, y, -8.2], [r, y, 0]], [0, 1, 0], FFL.roof); }
    const e = lit ? 0.08 : 0, g = l - e; fflFace(b, P, [[g, y, 0], [g, y, -8.2], [g, t, -8.2], [g, t, 0]], [-1, 0, 0], lit ? FFL.glow : FFL.pane);
    if (i !== 1) fflLight(b, P, (l + r) / 2, 0.85, 1.6, 5.7, 0.85, lit); else fflLight(b, P, (l + r) / 2, 1.15, 0.1, 5.7, 1.15, lit, 0xff8a34);
  }
  for (const u of [-2.4, 0, 2.4]) fflLight(b, E, u, 0.7, 1.6, 5.7, 0.7, lit);
  // The fire at the throat, the peep of the tap hole, and the lamps on the platform.
  if (lit) { fflTurned(b, 8, fx, fz, [[26, 2.6, 0xff7a28], [28, 1.6, 0xffc45a], [31, 0.3, 0xffc45a]]); fflTurned(b, n, fx, fz, [[3.5, 4.5, 0xff7a28], [4.15, 4.78, 0xff7a28]]); fflTurned(b, 8, fx, fz, [[24.85, 4.4, FFL.glow], [25.1, 4.4, FFL.glow]]); }
  else fflTurned(b, 6, fx, fz, [[27.3, 1.7, 0xf08038], [29.6, 0, 0xf0a048]]);
}
// The water tower: a pale shaft with tall arched lights, and on it a tank house of glass between iron ribs under a glass dome.
function fflTank(b: Batch, lit: boolean) {
  const n = 8, R = 4.5, G = 4.36;
  if (!lit) {
    fflTurned(b, n, 0, 0, [[FFL_DEEP, 4.1, FFL.slate], [1.6, 3.9, FFL.white], [1.9, 3.4, FFL.white], [13.4, 2.9, FFL.slate], [14.2, 2.95, FFL.white], [15.6, 4.7, FFL.steel], [16.2, 4.7, FFL.steel], [16.25, 4.2, FFL.steel]]);
    fflTurned(b, n, 0, 0, [[21.6, 4.5, FFL.spark], [22, 5, FFL.steel], [22.4, 4.3, FFL.steel]]);
    fflTurned(b, n, 0, 0, [[26, 0.9, FFL.steel], [26.8, 0.9, FFL.spark], [28, 0, FFL.spark]]);
  }
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * 2 * Math.PI, P = fflFacet(n, i, 0, 0, 3.1), T = fflWallAt(0, 0, a, G * Math.cos(Math.PI / n)), hw = G * Math.sin(Math.PI / n), e = lit ? 0.1 : 0, c = lit ? (i % 3 ? FFL.glow : 0xffcf80) : FFL.pane;
    fflFace(b, T, [[-hw, 16.2, e], [hw, 16.2, e], [hw, 21.7, e], [-hw, 21.7, e]], FFL_OUT, c);
    // (The dome's lower and upper panes, in to the finial.)
    const D = (y: number, r: number): [FflP, FflP] => { const q = (r + e) * Math.cos(Math.PI / n) - G * Math.cos(Math.PI / n), h = r * Math.sin(Math.PI / n); return [[-h, y, q], [h, y, q]]; };
    for (const [y0, r0, y1, r1] of [[22.35, 4.3, 24.7, 3], [24.7, 3, 26.1, 0.85]]) { const [p, q] = D(y0, r0), [g, f] = D(y1, r1); fflFace(b, T, [p, q, f, g], [0, 0.7, 1], c); }
    if (!lit) { const x = Math.cos(i / n * 2 * Math.PI), z = Math.sin(i / n * 2 * Math.PI); fflBeam(b, [x * R, 16.2, z * R], [x * R, 21.9, z * R], 0.3, FFL.steel); fflBeam(b, [x * 4.36, 22.3, z * 4.36], [x * 3.05, 24.75, z * 3.05], 0.2, FFL.steel); }
    if (i % 2) { fflLight(b, P, 0, 0.62, 4.4, 11.6, 0.62, lit); if (i === 5) fflLight(b, fflFacet(n, i, 0, 0, 3.42), 0, 0.9, 0.1, 3.4, 0.9, lit, 0xff9a44); }
  }
}
// The bell tower: four pale piers on an arched base, which hold a bronze bell in the open under a lantern.
function fflBell(b: Batch, lit: boolean) {
  const H = 3.1, S = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  if (!lit) {
    b.boxFaces(51, 0, (8.8 + FFL_DEEP) / 2, 0, H * 2, 8.8 - FFL_DEEP, H * 2, FFL.white); b.box(0, 0.5, 0, 7, 1, 7, FFL.slate); b.box(0, 9.05, 0, 7, 0.6, 7, FFL.slate);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxFaces(51, x * 2.4, 14, z * 2.4, 1.15, 9.5, 1.15, FFL.white);
    b.box(0, 19.1, 0, 6.9, 0.9, 6.9, FFL.slate); b.boxFaces(55, 0, 19.75, 0, 7.4, 0.4, 7.4, FFL.white);
    // (The haunches of its four arches, and the iron it hangs from.)
    for (const a of S) { const P = fflWallAt(0, 0, a, 2.9); for (const k of [-1, 1]) for (const d of [0.02, -0.9]) fflFace(b, P, [[k * 1.85, 18.7, d], [k * 0.4, 18.7, d], [k * 1.35, 17.5, d], [k * 1.85, 16, d]], [0, 0, d > 0 ? 1 : -1], FFL.white); }
    fflBeam(b, [-2.6, 17.6, 0], [2.6, 17.6, 0], 0.5, FFL.steel); fflBeam(b, [0, 17.5, 0], [0, 16.4, 0], 0.7, FFL.spark);
    // The lantern's roof and finial.
    for (const [y0, r0, y1, r1, c] of [[22.5, 2.35, 25, 0.35, FFL.roof], [25, 0.35, 26, 0.02, FFL.gold], [19.9, 3.5, 20.7, 1.95, FFL.roof]]) for (const a of S) fflFace(b, fflWallAt(0, 0, a, 0), [[-r0, y0, r0], [r0, y0, r0], [r1, y1, r1], [-r1, y1, r1]], [0, 1, 1], c);
  }
  // The bell. After dark a lamp under it lights its mouth and its waist.
  const g = lit ? 0.05 : 0, B: FflTurn = lit ? [[11.7, 2.12, 0xf0a040], [12.3, 1.8, 0xd08832], [13.6, 1.42, 0xa86a2a], [15.4, 1.12, 0xa86a2a]] : [[11.6, 1.9, FFL.bronze], [11.7, 2.05, FFL.gold], [12.3, 1.75, FFL.bronze], [13.6, 1.35, FFL.bronze], [15.4, 1.05, FFL.bronze], [16.2, 0.6, FFL.bronze], [16.5, 0, FFL.bronze]];
  fflTurned(b, 10, 0, 0, B); b.cone(0, 11.4, 0, 0.45, 1.1, lit ? 0xffd890 : FFL.steel, 5, Math.PI);
  for (const a of S) {
    const P = fflWallAt(0, 0, a, H), L = fflWallAt(0, 0, a, 1.75 + g); fflLight(b, P, 0, 1.25, a === S[0] ? 0.1 : 2.4, 6.6, 1.25, lit);
    if (!lit) { fflRect(b, P, -H, H, 7.4, 7.75, 0.04, FFL.slate); }
    fflFace(b, L, [[-1.75, 20.6, 0], [1.75, 20.6, 0], [1.75, 22.6, 0], [-1.75, 22.6, 0]], FFL_OUT, lit ? 0xffcf80 : FFL.pane);
  }
}
const FFL_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [fflFurnace, fflTank, fflBell];
const fflMarks = (): CityMark[] => FFL_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["furnace", "watertower", "belltower"][kind]}${i}`, at: [x, z, rot], draw(b) { FFL_MARK[kind](b, false); }, lights(b) { FFL_MARK[kind](b, true); } }));

export const FFL_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    fflFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); FFL_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") fflWorks(s, r, t); },
    dock(r, _g, s, _rnd, t) { fflDock(s, r, t); },
    warehouse(r, _g, s, _rnd, t) { fflWarehouse(s, r, t); },
  },
  // A streetlight is a tall iron post with an arm, from whose end a lantern box hangs over the road.
  lamp(s, x, z, hx, hz) {
    const y = CURB_H, l = Math.hypot(hx - x, hz - z), a = Math.atan2(x - hx, z - hz), px = (hx - x) / l, pz = (hz - z) / l;
    fflBeam(s, [x, y, z], [x, 8.1, z], 0.15, FFL.steel); fflBeam(s, [x - px * 0.3, 7.95, z - pz * 0.3], [hx + px * 0.1, 7.95, hz + pz * 0.1], 0.1, FFL.steel);
    s.aux.set(0, 0, FFL_LAMP); s.boxOpen(2, hx, 7.32, hz, 0.42, 0.56, 0.42, FFL.lamp, a); s.aux.set(0, 0, -1);
    const fine = s.mark();
    s.boxOpen(3, x, y + 0.45, z, 0.36, 0.9, 0.36, FFL.steel, a); s.cone(x, 8.3, z, 0.13, 0.42, FFL.spark, 4);
    s.cone(hx, 7.74, hz, 0.4, 0.3, FFL.steel, 4, 0, a + Math.PI / 4);
    fflBeam(s, [x, 7.05, z], [x + px * l * 0.55, 7.92, z + pz * l * 0.55], 0.07, FFL.steel);
    s.fineFrom(fine);
  },
  marks: fflMarks, markReach: 700,
};
