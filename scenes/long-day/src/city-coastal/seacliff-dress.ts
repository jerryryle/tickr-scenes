// Seacliff's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each
// kind in seacliff-look.ts, the whitewash and vaults of its works and docks, what tools/streetledges.ts hangs on its
// fronts, its streetlight, its backdrop, its landmarks, its movers and its lighthouse. Every top-level name starts with "scl", "SCL" or "Scl", since the build joins all
// modules in one scope.
import type { CityDress } from "../citydress.ts";
import { stringAcross } from "../citystrings.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY, facadeBox } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { shade } from "../colour.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { drawHillHouse } from "../designs.ts";
import { SCL_BOARDS, SCL_SIGNS } from "./seacliff-look.ts";

type SclRnd = () => number;
const SCL_WHITE = 0xfffaec, SCL_CREAM = 0xe6dcc6, SCL_WOOD = 0x8a6844, SCL_CLAY = 0xc8683f, SCL_LIGHT = 0xffd890, SCL_LEAF = 0x5f8a4a;
const SCL_BLUES = [0x1f5fae, 0x1f5fae, 0x2f86c8, 0x1c8a8a], SCL_BLOOMS = [0xd6317e, 0xe85a9a, 0xd6317e, 0xf08a3c, 0xb04ac8];
const SCL_SHADES = [0xf8f4ea, 0x2f86c8, 0xf0b23c, 0xe8432e];
const sclPick = <T>(rnd: SclRnd, l: readonly T[]) => l[Math.floor(rnd() * l.length)];

// ---- shapes ---------------------------------------------------------------------------------------
// What `fn` draws glows after dark: -2 in a lamp's warm white, -6 in its own colour.
function sclGlow(s: Batch, fn: () => void, tag = -2) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
// The pieces of the painted sheet (src_world/art/panel-coastal-seacliff.ts): each one's place, in pixels.
const SCL_PICS = {
  shutBlue: [0, 0, 44, 50], arch: [47, 1, 26, 50], doorBlue: [76, 0, 34, 56], shutTeal: [148, 0, 44, 50], sea: [0, 113, 150, 39], name: [152, 113, 104, 22],
} as const;
type SclPic = keyof typeof SCL_PICS;
// One piece, w by h m, the middle of its foot at (x, y, z), facing (nx, nz); `lit`, it shines after dark.
function sclPic(s: Batch, x: number, y: number, z: number, nx: number, nz: number, w: number, h: number, k: SclPic, lit = false) {
  const [a, b, pw, ph] = SCL_PICS[k], r = w / 2;
  s.wall(x - nz * r, z + nx * r, x + nz * r, z - nx * r, y, y + h, 0xffffff, panelTile("coastal-seacliff", lit ? "lit" : "still"), a / 256, pw / 256, 1 - (b + ph) / 152, ph / 152);
}
// A flat quad facing up at y.
const sclFlat = (s: Batch, x0: number, z0: number, x1: number, z1: number, y: number, c: number) => s.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, -1);
// Plain walls round b, h m tall from y, which hide what is behind them (facade.ts). It gives their top.
const sclWalls = (s: Batch, b: Rect, y: number, h: number, c: number) => facadeBox(s, b.x0, b.z0, b.x1, b.z1, y, [{ tile: -1, floors: 1, floorH: h }], c);
// A whitewashed cube: plain walls up to a parapet, and the roof inside it. It gives the roof's height.
const SCL_PAR = 0.55, SCL_THICK = 0.42;
function sclCube(s: Batch, b: Rect, y0: number, h: number, wall: number, roof: number): number {
  const top = sclWalls(s, b, y0, h + SCL_PAR, wall), y = top - SCL_PAR, t = SCL_THICK, c = shade(wall, 1.03), i = shade(wall, 0.97);
  const { x0, z0, x1, z1 } = b, a = x0 + t, e = x1 - t, f = z0 + t, g = z1 - t;
  sclFlat(s, a, f, e, g, y, roof);
  for (const [p, q, u, v] of [[e, g, a, g], [a, f, e, f], [a, g, a, f], [e, f, e, g]]) s.wall(p, q, u, v, y, top, i, -1, 0, 1, 0, 1);
  for (const [p, q, u, v] of [[x0, z0, x1, f], [x0, g, x1, z1], [x0, f, a, g], [e, f, x1, g]]) sclFlat(s, p, q, u, v, top, c);
  return y;
}
// A blue dome on a white drum whose windows are lit after dark, r m across its half.
const SCL_DOME = [[1, 0], [0.9, 0.44], [0.6, 0.8], [0, 1]] as const;
function sclDome(s: Batch, x: number, y: number, z: number, r: number, c: number, drum = r * 0.42) {
  s.tubeSeg(x, y + drum / 2, z, r * 0.94, drum, SCL_WHITE, 8);
  sclGlow(s, () => { for (let k = 0; k < 4; k++) { const a = (k + 0.25) * Math.PI / 2, q = r * 0.94 * Math.cos(Math.PI / 8) + 0.03, w = r * 0.13, cs = Math.cos(a), sn = Math.sin(a); s.quad([x + sn * q - cs * w, y + drum * 0.3, z + cs * q + sn * w], [x + sn * q + cs * w, y + drum * 0.3, z + cs * q - sn * w], [x + sn * q + cs * w, y + drum * 0.85, z + cs * q - sn * w], [x + sn * q - cs * w, y + drum * 0.85, z + cs * q + sn * w], SCL_LIGHT, -2); } });
  sclGlow(s, () => s.lathe("sclDome", SCL_DOME, x, y + drum, z, r, r * 0.94, c, 8), -6);
  s.lathe("sclSpike", [[1, 0], [0, 1]], x, y + drum + r * 0.9, z, r * 0.1, r * 0.4, SCL_WHITE, 4);
}
// A vaulted roof along z over b, its round gables at either end.
function sclVault(s: Batch, b: Rect, y: number, c: number) {
  const n = 6, r = (b.x1 - b.x0) / 2, cx = (b.x0 + b.x1) / 2, P = (k: number): [number, number] => [cx - Math.cos(k / n * Math.PI) * r, y + Math.sin(k / n * Math.PI) * r * 0.82];
  for (let k = 0; k < n; k++) {
    const [ax, ay] = P(k), [bx, by] = P(k + 1), m = (k + 0.5) / n * Math.PI, f: [number, number, number] = [-Math.cos(m), Math.sin(m), 0];
    s.tri(ax, ay, b.z0, bx, by, b.z0, bx, by, b.z1, c, f); s.tri(ax, ay, b.z0, bx, by, b.z1, ax, ay, b.z1, c, f);
    if (k && k < n) for (const [z, q] of [[b.z0, -1], [b.z1, 1]] as const) s.tri(b.x0, y, z, ax, ay, z, bx, by, z, c, [0, 0, q]);
  }
}
// A pot, r across its half and h tall, with a plant in it.
function sclPot(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, leaf: number, rnd: SclRnd) {
  const n0 = s.mark(); s.lathe("sclPot", [[0.6, 0], [1, 1]], x, y, z, r, h, c, 5); s.ico(x, y + h + r * 0.75, z, r * 1.25, leaf, 1, rnd() * 6); s.fineFrom(n0);
}
// A lantern on a wall or a post: a lit box under a blue cap, its middle at (x, y, z).
function sclLantern(s: Batch, x: number, y: number, z: number, k: number, c = SCL_BLUES[0]) {
  sclGlow(s, () => s.boxOpen(2, x, y, z, 0.3 * k, 0.42 * k, 0.3 * k, SCL_LIGHT)); const n0 = s.mark(); s.cone(x, y + 0.34 * k, z, 0.32 * k, 0.28 * k, c, 4, 0, Math.PI / 4); s.fineFrom(n0);
}
// A parasol, its top at y + 2.5, over a table.
function sclParasol(s: Batch, x: number, y: number, z: number, c: number, r = 1.3) {
  s.cone(x, y + 2.35, z, r, 0.6, c, 6); const n0 = s.mark(); s.boxOpen(2, x, y + 1.15, z, 0.09, 2.3, 0.09, SCL_WOOD); s.cone(x, y + 2.03, z, r * 0.98, 0.02, shade(c, 1.3), 6, Math.PI); s.fineFrom(n0);
}
// ---- walls ------------------------------------------------------------------------------------------
type SclP = readonly [number, number, number];
type SclWall = (u: number, y: number, d: number) => SclP;   // the point u m to the right and y m up on a wall and d m out of it
const SCL_LIT = -6, SCL_ROOMLIT = -5, SCL_IRON = 0x2a3440, SCL_GLASS = 0xf2c878;   // (the aux tags of a face that shines in its own colour after dark, and of a pane whose room is always lit)
const sclDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 165;
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const sclWallAt = (x: number, z: number, a: number, r: number): SclWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function sclFace(s: Batch, P: SclWall, q: readonly SclP[], n: SclP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(...n), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(...p));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const SCL_OUT: SclP = [0, 0, 1];
// An upright plain face, and a bar flat on a wall from one point to another, `t` m wide.
const sclRect = (s: Batch, P: SclWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tag); };
function sclBar(s: Batch, P: SclWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// Half a disc with its flat side down, `r` m across its half and `h` tall, and an arch: the same on an upright wall of `up` m.
const sclHalf = (u: number, y: number, r: number, h: number, d: number, n = 5): SclP[] => Array.from({ length: n + 1 }, (_, i) => [u + r * Math.cos(i / n * Math.PI), y + h * Math.sin(i / n * Math.PI), d] as const);
const sclArch = (u: number, y: number, r: number, up: number, d: number): SclP[] => [[u - r, y, d], [u + r, y, d], ...sclHalf(u, y + up, r, r, d, 4)];
// A window w by h m on a wall, its foot's middle at (u, y): the painted sheet's arched one up to where its arch springs, under a round
// blue head (its pale corners would shine after dark). And a shuttered one.
function sclLight(s: Batch, P: SclWall, u: number, y: number, d: number, w: number, h: number) {
  const [a, b, pw, ph] = SCL_PICS.arch, k = 0.66, g = 0.05, [x, , z] = P(u - (0.5 - g) * w, 0, d), [q, , r] = P(u + (0.5 - g) * w, 0, d);
  s.wall(x, z, q, r, y, y + k * h, 0xffffff, panelTile("coastal-seacliff", "lit"), (a + g * pw) / 256, (1 - 2 * g) * pw / 256, 1 - (b + ph) / 152, k * ph / 152); sclFace(s, P, sclHalf(u, y + k * h, w * 0.47, w * 0.42, d, 4), SCL_OUT, SCL_BLUES[0]);
}
function sclShut(s: Batch, P: SclWall, u: number, y: number, d: number, w: number, h: number, k: SclPic) { const [x, , z] = P(u, y, d), [a, , b] = P(u, y, d + 1); sclPic(s, x, y, z, a - x, b - z, w, h, k, true); }
// A solid block on a roof: u0..u1 along the front, v0..v1 back from it, without its underside.
function sclBlock(s: Batch, P: SclWall, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, c: number) {
  sclFace(s, P, [[u0, y0, -v0], [u1, y0, -v0], [u1, y1, -v0], [u0, y1, -v0]], SCL_OUT, c); sclFace(s, P, [[u0, y0, -v1], [u1, y0, -v1], [u1, y1, -v1], [u0, y1, -v1]], [0, 0, -1], c);
  for (const [u, k] of [[u0, -1], [u1, 1]]) sclFace(s, P, [[u, y0, -v0], [u, y1, -v0], [u, y1, -v1], [u, y0, -v1]], [k, 0, 0], c);
  sclFace(s, P, [[u0, y1, -v0], [u1, y1, -v0], [u1, y1, -v1], [u0, y1, -v1]], [0, 1, 0], c);
}
// A row of a dovecote's vents, triangles that stand and hang in turn.
function sclVents(s: Batch, P: SclWall, u0: number, u1: number, y: number, h: number, d: number, c: number) {
  const n = Math.max(1, Math.round((u1 - u0) / (h * 0.85))) | 1, w = (u1 - u0) / n;
  for (let i = 0; i < n; i++) { const m = u0 + (i + 0.5) * w, q = w * 0.44, a = i % 2 ? y + h : y, b = i % 2 ? y : y + h; sclFace(s, P, [[m - q, a, d], [m + q, a, d], [m, b, d]], SCL_OUT, c); }
}

// ---- the works and docks ----------------------------------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const SCL_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function sclSide(t: Trim, k: number): [SclWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [sclWallAt(x, z, SCL_ANG[k], a), b, a * 2] : [sclWallAt(x, z, SCL_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const sclCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// How a works is washed: its walls, its foot, its band and doors, what its blind arches are painted, and its roof.
interface SclWash { wall: number; base: number; band: number; bay: number; roof: number }
const SCL_WASHES: readonly SclWash[] = [
  { wall: 0xfffaec, base: 0x1f5fae, band: 0x1f5fae, bay: 0xbcd8e8, roof: 0xf2ecdc },
  { wall: 0xf8f4ea, base: 0xd9a24a, band: 0x2f86c8, bay: 0xf0d8a0, roof: 0xe6dcc6 },
  { wall: 0xfffaec, base: 0xb89a80, band: 0x3f8f7a, bay: 0xd9c9a6, roof: 0xfaf6ea },
  { wall: 0xf8f4ea, base: 0xc8683f, band: 0x1f5fae, bay: 0xf2c4b0, roof: 0xe9e0cc },
  { wall: 0xfffaec, base: 0x3f8f7a, band: 0x1c8a8a, bay: 0xb8dcd0, roof: 0xefe7d6 },
  { wall: 0xfceac6, base: 0xfffaec, band: 0x2f86c8, bay: 0xfffaec, roof: 0xf6f0e2 },
  { wall: 0xf8f8f2, base: 0x35505f, band: 0xc8553a, bay: 0xcfe2ee, roof: 0xe2dccb },
];
// The roof on a building's flat top: u0..u1 of front and D m back from it, from the height y up. Its kinds are 0 a long vault along
// the street, 1 a row of vaults end on to it, 2 a great vault between flat wings, 3 a dovecote tower, 4 quarter vaults with a
// lit side each, 5 a bell wall and 6 a dome with two vaults.
const SCL_ROOFS = 7;
function sclRoof(s: Batch, P: SclWall, kind: number, u0: number, u1: number, D: number, y: number, K: SclWash, seed: number) {
  const W = u1 - u0, mid = (u0 + u1) / 2, h = (i: number) => hash2(seed, i, 0x3f, 0x5c1), v0 = -0.07, v1 = D + 0.07, left = h(1) < 0.5 ? -1 : 1, c = K.roof;
  const F = (q: SclP[], n: SclP, col: number, tag = -1) => sclFace(s, P, q.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col, tag);
  // The flat top, with its pale rim.
  const flat = (a = u0, e = u1) => { F([[a, y, v0], [e, y, v0], [e, y, v1], [a, y, v1]], [0, 1, 0], shade(K.wall, 1.03)); F([[a + 0.4, y + 0.03, 0.4], [e - 0.4, y + 0.03, 0.4], [e - 0.4, y + 0.03, D - 0.4], [a + 0.4, y + 0.03, D - 0.4]], [0, 1, 0], c === 0xfaf6ea ? SCL_CREAM : shade(c, 0.94)); };
  // A vault end on to the street over a..e, from the height g, and the lunette in its front.
  const vault = (a: number, e: number, g: number, rise: number, n: number, f = v0, b = v1, lunette = true) => {
    const m = (a + e) / 2, r = (e - a) / 2, at = (i: number) => [m - r * Math.cos(i / n * Math.PI), g + rise * Math.sin(i / n * Math.PI)] as const;
    for (let i = 0; i < n; i++) { const [p, q] = at(i), [x, w] = at(i + 1), o = (i + 0.5) / n * Math.PI; F([[p, q, f], [x, w, f], [x, w, b], [p, q, b]], [-Math.cos(o), Math.sin(o) + 0.01, 0], c); }
    for (const [v, k] of [[f, -1], [b, 1]]) F(Array.from({ length: n + 1 }, (_, i) => [...at(i), v] as const), [0, 0, k], K.wall);
    if (!lunette) return;
    const n0 = s.mark(), Q: SclWall = (u, w, d) => P(u, w, d - f), z = rise * 0.2; sclFace(s, Q, sclHalf(m, g + z, r * 0.56, rise * 0.56, 0.02, 4), SCL_OUT, K.band); sclFace(s, Q, sclHalf(m, g + z + 0.1, r * 0.44, rise * 0.42, 0.04, 4), SCL_OUT, SCL_GLASS, SCL_ROOMLIT); sclRect(s, Q, m - 0.05, m + 0.05, g + z + 0.1, g + z + rise * 0.5, 0.06, K.band); s.fineFrom(n0);
  };
  // A chimney like a small tower, its foot in the roof at w and v m back: a white shaft under a painted cap.
  const chimney = (u: number, v: number, w: number) => { const n0 = s.mark(); sclBlock(s, P, u - 0.4, u + 0.4, w, w + 1.9, v - 0.4, v + 0.4, K.wall); const [x, , z] = P(u, 0, -v); s.cone(x, w + 2.24, z, 0.78, 0.7, K.band, 4, 0, Math.PI / 4); s.fineFrom(n0); };
  if (kind === 0) {
    const n = 6, rise = Math.min(3.8, D * 0.32), at = (i: number) => [y + rise * Math.sin(i / n * Math.PI), D / 2 - (D / 2 + 0.07) * Math.cos(i / n * Math.PI)] as const;
    for (let i = 0; i < n; i++) { const [p, q] = at(i), [x, w] = at(i + 1), o = (i + 0.5) / n * Math.PI; F([[u0, p, q], [u1, p, q], [u1, x, w], [u0, x, w]], [0, Math.sin(o) + 0.01, -Math.cos(o)], c); }
    for (const [u, k] of [[u0, -1], [u1, 1]]) F(Array.from({ length: n + 1 }, (_, i) => [u, ...at(i)] as const), [k, 0, 0], K.wall);
    for (const k of W > 14 ? [-0.3, 0.3] : [0.2 * left]) chimney(mid + k * W, D * 0.5, y + rise - 0.25);
  } else if (kind === 1) { const n = Math.max(2, Math.min(4, Math.round(W / 5.4))), p = W / n; for (let i = 0; i < n; i++) vault(u0 + i * p, u0 + (i + 1) * p, y, Math.min(2.9, p * 0.46), 5); }
  else if (kind === 2) {
    const q = Math.min(W * 0.25, 4.2), m = mid + left * (W / 2 - q) * 0.3; flat(); sclBlock(s, P, m - q, m + q, y, y + 1.2, 0.1, D - 0.1, K.wall); vault(m - q - 0.05, m + q + 0.05, y + 1.2, q * 0.8, 6, 0.05, D - 0.05);
    if (W > 12) chimney(mid - left * W * 0.38, D * 0.4, y);
  } else if (kind === 3) {
    const q = Math.min(1.9, W * 0.17), m = mid + left * (W / 2 - q - 0.5), t = y + 3.7, e = Math.min(D - 0.4, 0.3 + q * 2), Q: SclWall = (u, w, d) => P(m + u, w, d - 0.3); flat(); sclBlock(s, P, m - q, m + q, y, t, 0.3, e, K.wall);
    for (const a of [m - q + 0.32, m + q - 0.32]) for (const b of [0.62, e - 0.32]) { const [x, , z] = P(a, 0, -b); s.cone(x, t + 0.4, z, 0.4, 0.8, K.wall, 4, 0, Math.PI / 4); }
    sclRect(s, Q, -q, q, y + 0.35, y + 0.62, 0.02, K.band); const f = s.mark();
    for (const w of [1, 1.9]) sclVents(s, Q, -q + 0.25, q - 0.25, y + w, 0.72, 0.02, w > 1.5 ? K.band : K.base === 0xfffaec ? K.band : K.base); sclRect(s, Q, -q, q, t - 0.55, t - 0.35, 0.02, K.band); s.fineFrom(f);
    if (W > 13) chimney(mid - left * W * 0.3, D * 0.5, y);
  } else if (kind === 4) {
    const n = Math.max(2, Math.min(4, Math.round(W / 5.2))), p = W / n, rise = Math.min(2.8, p * 0.55), g = 4;
    for (let i = 0; i < n; i++) {
      const o = left > 0 ? u0 + i * p : u1 - i * p, at = (j: number) => [o + left * p * Math.sin(j / g * Math.PI / 2), y + rise * Math.cos(j / g * Math.PI / 2)] as const;
      for (let j = 0; j < g; j++) { const [a, b] = at(j), [e, f] = at(j + 1); F([[a, b, v0], [e, f, v0], [e, f, v1], [a, b, v1]], [left * 0.5, 1, 0], c); }
      for (const [v, k] of [[v0, -1], [v1, 1]]) F([[o, y, v], ...Array.from({ length: g + 1 }, (_, j) => [...at(j), v] as const)], [0, 0, k], K.wall);
      F([[o, y, v0], [o, y + rise, v0], [o, y + rise, v1], [o, y, v1]], [-left, 0, 0], K.wall); const n0 = s.mark(); F([[o - left * 0.03, y + rise * 0.24, 0.5], [o - left * 0.03, y + rise * 0.84, 0.5], [o - left * 0.03, y + rise * 0.84, D - 0.5], [o - left * 0.03, y + rise * 0.24, D - 0.5]], [-left, 0, 0], SCL_GLASS, SCL_ROOMLIT); s.fineFrom(n0);
    }
  } else if (kind === 5) {
    // The bell wall: two posts and a round head over a bell, on a low wall that steps down to either side.
    const q = 1.45, a = 0.12, b = 0.72; flat(); sclBlock(s, P, mid - q * 1.9, mid + q * 1.9, y, y + 0.85, a, b + 0.06, K.wall);
    for (const k of [-1, 1]) sclBlock(s, P, mid + k * (q - 0.35) - 0.35, mid + k * (q - 0.35) + 0.35, y + 0.85, y + 2.7, a + 0.05, b, K.wall);
    const N = 5, H = sclHalf(mid, y + 2.7, q + 0.12, q * 0.95, 0, N); F(H.map(([u, w]) => [u, w, a] as const), [0, 0, -1], K.wall); F(H.map(([u, w]) => [u, w, b + 0.05] as const), [0, 0, 1], K.wall);
    H.forEach(([u, w], i) => { const [e, f] = H[(i + 1) % (N + 1)], o = (i + 0.5) / N * Math.PI; F([[u, w, a], [e, f, a], [e, f, b + 0.05], [u, w, b + 0.05]], i < N ? [Math.cos(o), Math.sin(o), 0] : [0, -1, 0], i < N ? K.band : shade(K.wall, 0.8)); });
    const n0 = s.mark(), [x, , z] = P(mid, 0, -(a + b) / 2); sclGlow(s, () => s.lathe("sclBell", [[1, 0], [0.62, 0.35], [0.45, 0.85], [0, 1]], x, y + 1.55, z, 0.48, 1.2, 0xe8b040, 6), SCL_LIT); s.fineFrom(n0);
    if (W > 12) chimney(mid + left * W * 0.36, D * 0.55, y);
  } else {
    const r = Math.min(2.7, D / 2 - 0.5, W * 0.2), m = mid + left * (W / 2 - r - 0.6), [x, , z] = P(m, 0, -(r + 0.6)), e = m - left * (r + 0.5), f = mid - left * (W / 2 - 0.01), p = Math.abs(f - e) / 2; flat(); sclDome(s, x, y + 0.02, z, r, K.band === 0xc8553a ? SCL_BLUES[0] : K.band);
    if (p > 1.4) for (const i of [0, 1]) { const a = Math.min(e, f) + i * p; vault(a, a + p, y + 0.02, Math.min(1.8, p * 0.44), 5, 0.02, D - 0.02); }
  }
}
// What is on a works' front, whose door takes a..b up to `head`: 0 blind arches, some with a window in them, 1 a dovecote's vents
// over a band, 2 half-round windows, 3 buttresses with shutters between them, 4 a foot that rises in scallops and 5 the mark of what
// it makes in a disc.
const SCL_FRONTS = 6, SCL_TRADES = [0, 2, 3, 6, 1, 10];   // (the marks: SCL_EMBLEMS)
function sclFrontage(s: Batch, P: SclWall, kind: number, hw: number, a: number, b: number, y1: number, K: SclWash, seed: number) {
  const y0 = CURB_H, foot = y0 + 0.85, head = y0 + 3.14, d = 0.05, W = hw * 2, h = (i: number) => hash2(seed, i, 0x41, 0x5c1), clear = (u: number, r: number) => u + r < a - 0.12 || u - r > b + 0.12, H = y1 - head, m = (head + y1) / 2;
  if (kind !== 4) for (const [p, q] of [[-hw - 0.03, a], [b, hw + 0.03]]) sclRect(s, P, p, q, y0, foot, d + 0.03, K.base);
  const row = (every: number) => { const n = Math.max(2, Math.round(W / every)); return Array.from({ length: n }, (_, i) => -hw + W * (i + 0.5) / n); };
  // (A front whose picture is all over the door has small windows beside it.)
  if (kind === 1 || kind === 5) { const f = s.mark(); for (const u of row(5.2)) if (clear(u, 0.5)) sclLight(s, P, u, y0 + 1.35, d + 0.02, 0.86, 1.65); s.fineFrom(f); }
  if (kind === 0) row(3.5).forEach((u, i, l) => {
    const r = Math.min(1.25, W / l.length * 0.37), top = Math.min(y1 - 0.5, y0 + 5.7), open = clear(u, r), y = open ? foot + 0.02 : head + 0.3; if (top - r - y < 0.1) { sclFace(s, P, sclHalf(u, y, r, Math.min(r, top - y), d + 0.02), SCL_OUT, K.bay); return; }
    sclFace(s, P, sclArch(u, y, r, top - r - y, d + 0.02), SCL_OUT, K.bay); if (open && i % 2 === Math.floor(h(2) * 2)) sclLight(s, P, u, y0 + 1.7, d + 0.04, r * 1.2, r * 2.35);
  });
  else if (kind === 1) {
    const g = Math.min(1.05, H * 0.24); sclRect(s, P, -hw, hw, head + H * 0.14, head + H * 0.14 + 0.42, d + 0.02, K.band); const n = Math.max(2, Math.round(W / 6)), p = W / n, f = s.mark();
    for (let i = 0; i < n; i++) for (const j of [0, 1]) { const u = -hw + p * (i + 0.5), l = Math.min(p * 0.36, 2.1) * (j ? 0.62 : 1); sclVents(s, P, u - l, u + l, head + H * 0.14 + 0.7 + j * (g + 0.14), g, d + 0.02, j ? K.band : K.base === 0xfffaec ? K.band : K.base); } s.fineFrom(f);
  } else if (kind === 2) { row(5.6).forEach((u, _, l) => { const r = Math.min(1.65, W / l.length * 0.38, H * 0.52), y = m - r * 0.5; sclFace(s, P, sclHalf(u, y - 0.14, r + 0.2, r + 0.24, d + 0.02), SCL_OUT, K.band); sclFace(s, P, sclHalf(u, y, r, r, d + 0.04), SCL_OUT, SCL_GLASS, SCL_ROOMLIT); const f = s.mark(); for (const k of [-1, 0, 1]) sclBar(s, P, u, y, u + k * r * 0.62, y + r * (k ? 0.7 : 0.95), 0.09, d + 0.06 + k * 0.003, K.band); s.fineFrom(f); }); }
  else if (kind === 3) {
    const n = Math.max(2, Math.round(W / 4.2)), p = W / n, t = y1 - 0.9, o = 0.3; for (let i = 0; i <= n; i++) { const u = Math.max(-hw + 0.3, Math.min(hw - 0.3, -hw + i * p)), q = 0.28; if (!clear(u, q)) continue;
      // (A buttress leans in to the wall as it rises.)
      sclFace(s, P, [[u - q, y0, o], [u + q, y0, o], [u + q, t, d], [u - q, t, d]], SCL_OUT, shade(K.wall, 1.02)); for (const k of [-1, 1]) sclFace(s, P, [[u + k * q, y0, o], [u + k * q, t, d], [u + k * q, y0, d]], [k, 0, 0], K.wall); }
    const f = s.mark(), g = Math.min(2.1, H * 0.62); for (let i = 0; i < n; i++) sclShut(s, P, -hw + (i + 0.5) * p, m - g / 2, d + 0.02, g * 0.88, g, K.band === 0x1c8a8a || K.band === 0x3f8f7a ? "shutTeal" : "shutBlue"); s.fineFrom(f);
  } else if (kind === 4) {
    const c = K.base === 0xfffaec ? K.band : K.base, y = y0 + 1.5; for (const [p, q] of [[-hw - 0.03, a], [b, hw + 0.03]]) { const n = Math.max(1, Math.round((q - p) / 2.3)), w = (q - p) / n; if (q - p < 0.5) continue; sclRect(s, P, p, q, y0, y, d + 0.03, c); for (let i = 0; i < n; i++) sclFace(s, P, sclHalf(p + (i + 0.5) * w, y, w / 2, Math.min(1.35, w * 0.55), d + 0.03), SCL_OUT, c); }
    const f = s.mark(), g = Math.min(1.9, H * 0.56); for (const u of row(5.2)) sclLight(s, P, u, m - g / 2 + 0.2, d + 0.02, g * 0.52, g); s.fineFrom(f);
  } else {
    const r = Math.min(1.75, H * 0.42), u = (h(3) - 0.5) * Math.max(0, W - 4 * r) * 0.6, R = (q: number, e: number, c: number) => sclFace(s, P, Array.from({ length: 10 }, (_, i) => [u + q * Math.cos(i * Math.PI / 5), m + q * Math.sin(i * Math.PI / 5), d + e] as const), SCL_OUT, c), c = K.band;
    sclRect(s, P, -hw, u - r - 0.25, m - 0.2, m + 0.2, d + 0.02, c); sclRect(s, P, u + r + 0.25, hw, m - 0.2, m + 0.2, d + 0.02, c); R(r, 0.02, c); R(r * 0.88, 0.04, SCL_WHITE);
    const f = s.mark(); sclEmblem(s, P, u, m, r * 1.2, d + 0.06, SCL_TRADES[Math.floor(h(4) * 6)], [c, K.base === 0xfffaec ? c : K.base, SCL_WHITE], -1); s.fineFrom(f);
  }
}
// A works on a lot, or in a yard inside a block. Its roof, its wash and its front go by where it stands along its street or in its
// yard, so that two side by side have different ones.
function sclWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]), yard = (r.side as number) < 0, base = Math.floor(hash2(yard ? 7 : ax, yard ? 3 : az, 0x5a, 0x5c1) * 42), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 700 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540);
  const face = yard && t.x1 - t.x0 < t.z1 - t.z0 ? 1 : 2, [P, hw, D] = sclSide(t, face), o = 0.05, y0 = CURB_H, y1 = t.top, seed = Math.floor(hash2(ax * 13 + i, az, 0x5b, 0x5c1) * 1e6), K = SCL_WASHES[(Math.floor(base / 6) + i * 2) % 7];
  // (The clutter on its flat top must stay under the roof, so a building with a stair head there keeps it, behind a parapet.)
  const open = t.high > y1 + 2, kind = yard ? [0, 1, 4][i % 3] : (base + i) % SCL_ROOFS, yb = y1 + (open ? 0.72 : 0.95);
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02;   // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  for (let k = 0; k < 4; k++) {
    const [Q, h] = sclSide(t, k), e = h + o; if (k === face && !yard) continue;
    sclRect(s, Q, -e, e, y0, yb, o, K.wall); sclRect(s, Q, -e - 0.03, e + 0.03, y0, y0 + 0.85, o + 0.03, K.base); if (yard) continue;
    const n0 = s.mark(), n = Math.floor(h / 3.2), g = Math.min(1.9, (y1 - y0) * 0.27); for (let j = 0; j < n; j++) sclLight(s, Q, -h + h * 2 * (j + 0.5) / n, y0 + (y1 - y0) * 0.52, o + 0.02, g * 0.52, g); s.fineFrom(n0);
  }
  if (!yard) {
    for (const [p, q] of [[-hw - o, a], [b, hw + o]]) sclRect(s, P, p, q, y0, head, o, K.wall);
    sclRect(s, P, -hw - o, hw + o, head, yb, o, K.wall); sclRect(s, P, a, b, y0, head, 0.03, K.band);
    sclFrontage(s, P, (base + i * 5) % SCL_FRONTS, hw, a, b, y1 - 0.02, K, seed);
    // The door's leaves, and the pale frame round it.
    const n0 = s.mark(); sclRect(s, P, du - 0.05, du + 0.05, y0, head, 0.045, SCL_WHITE); for (const [p, q] of [[a + 0.12, du - 0.17], [du + 0.17, b - 0.12]]) if (q - p > 0.3) sclBar(s, P, p, y0 + 0.2, q, head - 0.3, 0.12, 0.045, SCL_WHITE); s.fineFrom(n0);
  }
  for (let k = 0; k < 4; k++) { const [Q, h] = sclSide(t, k); sclRect(s, Q, -h - 0.12, h + 0.12, yb - 0.3, yb, 0.12, K.band); }
  if (!open) { sclRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K, seed); return; }
  // The parapet, whose top and inner face show from above, with rounded merlons or a round gable on its front.
  const w = hw + 0.12, E = D + 0.12, q = 0.5, F = (c: SclP[], n: SclP, col = K.wall) => sclFace(s, P, c.map(([u, e, v]) => [u, e, -v] as const), [n[0], n[1], -n[2]], col), T = [[-w, -0.12], [w, -0.12], [w, E], [-w, E]], I = [[-w + q, q - 0.12], [w - q, q - 0.12], [w - q, E - q], [-w + q, E - q]], N: SclP[] = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4, p = (c: number[], y: number): SclP => [c[0], y, c[1]]; F([p(T[k], yb), p(T[j], yb), p(I[j], yb), p(I[k], yb)], [0, 1, 0]); F([p(I[k], yb), p(I[j], yb), p(I[j], y1 + 0.02), p(I[k], y1 + 0.02)], N[k]); }
  const crest = (u: number, r: number, h: number, n: number) => { const H = sclHalf(u, yb, r, h, 0, n); for (const [v, k] of [[-0.05, -1], [0.3, 1]]) F(H.map(([x, y]) => [x, y, v] as const), [0, 0, k]); for (let k = 0; k < n; k++) { const [x, y] = H[k], [e, f] = H[k + 1], g = (k + 0.5) / n * Math.PI; F([[x, y, -0.05], [e, f, -0.05], [e, f, 0.3], [x, y, 0.3]], [Math.cos(g), Math.sin(g), 0], K.band); } };
  if (kind % 2) crest(0, Math.min(3.4, hw * 0.5), Math.min(2, hw * 0.3), 6); else { const n = Math.max(3, Math.round(hw / 1.7)); for (let k = 0; k < n; k++) crest(-hw + hw * 2 * (k + 0.5) / n, 0.8, 0.8, 4); }
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function sclHall(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0x5c1), K = SCL_WASHES[Math.floor(h(1) * 7)], y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = !saw && up > 1.3, yb = y1 + (saw || tall ? 0.7 : 0.95), y0 = CURB_H + 0.01;
  for (let k = 0; k < 4; k++) {
    // (Over the doors, their lamps and their canopy the front begins 6 m up: facilities.ts dockSign.)
    const [P, hw] = sclSide(t, k), turn = (k - t.front + 4) % 4, e = hw + o; sclRect(s, P, -e, e, turn ? y0 : 6.02, yb, o, K.wall); sclRect(s, P, -hw - 0.14, hw + 0.14, yb - 0.34, yb, 0.14, K.band); if (!turn) continue;
    sclRect(s, P, -e - 0.03, e + 0.03, y0, y0 + 0.9, o + 0.03, K.base); const n = Math.max(2, Math.round(hw / 2.9)), w = hw * 2 / n, q = Math.min(1.75, w * 0.34), n0 = s.mark(), up = y0 + 6.6, g = Math.min(1.9, y1 - up - 1.1);
    // Blind arches, a window in every other one, and on a high wall a band and windows over them.
    for (let i = 0; i < n; i++) { const u = -hw + w * (i + 0.5); sclFace(s, P, sclArch(u, y0 + 0.92, q, Math.min(3.6, y1 - y0 - 2 - q), o + 0.02), SCL_OUT, K.bay); if (i % 2) sclLight(s, P, u, y0 + 1.9, o + 0.04, q * 1.15, q * 2.25); if (g > 1 && turn === 2) sclLight(s, P, u, up + 0.75, o + 0.02, g * 0.52, g); }
    if (g > 1) sclRect(s, P, -e, e, up, up + 0.35, o + 0.02, K.band);
    if (turn !== 2) s.fineFrom(n0);
  }
  if (saw || tall) return;
  const [P, hw, D] = sclSide(t, t.front); sclRoof(s, P, [1, 0, 4, 2, 6][Math.floor(h(3) * 5)], -hw - 0.14, hw + 0.14, D, yb, K, seed);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is at most five flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2
// the board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const sclTile = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const SCL_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a fish
  [[0, 0.02, 0.5, 0.36, 0.2, 0.74, 0.5, 0.36, 0.8], [1, 0.66, 0.46, 0.97, 0.18, 0.97, 0.82, 0.66, 0.54], [1, 0.42, 0.28, 0.42, 0.72, 0.07], sclTile(2, 0.18, 0.5, 0.26, 0.58)],
  // the sun
  [[1, 0.5, 0.01, 0.5, 0.99, 0.09], [1, 0.01, 0.5, 0.99, 0.5, 0.09], [1, 0.16, 0.16, 0.84, 0.84, 0.09], [1, 0.16, 0.84, 0.84, 0.16, 0.09], [0, 0.5, 0.2, 0.8, 0.5, 0.5, 0.8, 0.2, 0.5]],
  // an amphora
  [[1, 0.2, 0.62, 0.36, 0.92, 0.07], [1, 0.8, 0.62, 0.64, 0.92, 0.07], [0, 0.42, 0.04, 0.58, 0.04, 0.8, 0.6, 0.2, 0.6], [0, 0.2, 0.6, 0.8, 0.6, 0.6, 0.78, 0.4, 0.78], sclTile(1, 0.38, 0.78, 0.62, 0.96)],
  // an olive branch
  [[1, 0.12, 0.08, 0.88, 0.92, 0.06], [0, 0.4, 0.4, 0.34, 0.7, 0.08, 0.84, 0.14, 0.54], [0, 0.68, 0.72, 0.62, 0.92, 0.36, 0.99, 0.42, 0.78], [0, 0.3, 0.24, 0.58, 0.1, 0.8, 0.2, 0.52, 0.32], [1, 0.76, 0.34, 0.9, 0.5, 0.76, 0.66, 0.62, 0.5]],
  // an octopus
  [[0, 0.34, 0.5, 0.06, 0.1, 0.11], [1, 0.45, 0.5, 0.35, 0.03, 0.1], [1, 0.55, 0.5, 0.65, 0.03, 0.1], [0, 0.66, 0.5, 0.94, 0.1, 0.11], [0, 0.32, 0.4, 0.68, 0.4, 0.82, 0.92, 0.18, 0.92]],
  // a key
  [[0, 0.5, 0.52, 0.76, 0.76, 0.5, 1, 0.24, 0.76], [2, 0.5, 0.66, 0.6, 0.76, 0.5, 0.86, 0.4, 0.76], [0, 0.5, 0.01, 0.5, 0.58, 0.1], sclTile(1, 0.55, 0.05, 0.78, 0.15), sclTile(1, 0.55, 0.24, 0.72, 0.34)],
  // a loaf
  [[0, 0.04, 0.24, 0.96, 0.24, 0.8, 0.74, 0.2, 0.74], [1, 0.24, 0.36, 0.36, 0.64, 0.07], [1, 0.45, 0.36, 0.57, 0.64, 0.07], [1, 0.66, 0.36, 0.78, 0.64, 0.07], sclTile(1, 0.02, 0.14, 0.98, 0.24)],
  // an open book
  [[0, 0.04, 0.22, 0.48, 0.12, 0.48, 0.74, 0.04, 0.84], [0, 0.52, 0.12, 0.96, 0.22, 0.96, 0.84, 0.52, 0.74], [2, 0.12, 0.6, 0.4, 0.54, 0.06], [2, 0.6, 0.54, 0.88, 0.6, 0.06], [1, 0.5, 0.05, 0.5, 0.8, 0.07]],
  // a comb
  [sclTile(0, 0.06, 0.6, 0.94, 0.88), [1, 0.14, 0.1, 0.14, 0.6, 0.1], [1, 0.38, 0.1, 0.38, 0.6, 0.1], [1, 0.62, 0.1, 0.62, 0.6, 0.1], [1, 0.86, 0.1, 0.86, 0.6, 0.1]],
  // a bell
  [[0, 0.2, 0.26, 0.8, 0.26, 0.66, 0.84, 0.34, 0.84], sclTile(1, 0.1, 0.16, 0.9, 0.27), sclTile(1, 0.42, 0.02, 0.58, 0.16), sclTile(0, 0.44, 0.84, 0.56, 0.98)],
  // a ship's wheel
  [[0, 0.5, 0.1, 0.9, 0.5, 0.5, 0.9, 0.1, 0.5], [2, 0.5, 0.26, 0.74, 0.5, 0.5, 0.74, 0.26, 0.5], [1, 0.5, 0.01, 0.5, 0.99, 0.09], [1, 0.01, 0.5, 0.99, 0.5, 0.09], sclTile(0, 0.4, 0.4, 0.6, 0.6)],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
];
const sclBoardOf = (v: number) => SCL_BOARDS[Math.floor(v / SCL_SIGNS) % SCL_BOARDS.length];
const sclPaints = (c: number) => sclDark(c) ? [0xfffaec, 0xf0c050, c] : c === 0xfffaec ? [0x1f5fae, 0xc8553a, c] : [0x1f3f6a, 0xfffaec, c];
// An emblem on a wall, `h` m square about (u, y).
function sclEmblem(s: Batch, P: SclWall, u: number, y: number, h: number, d: number, k: number, paints: number[], tag = SCL_LIT) {
  SCL_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, tag);
    else sclBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, tag);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of an sclFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type SclHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A wall sign in a white frame, or a blue one round a white board: a panel of tiles, a board with a round head over its emblem, or
// a board with pointed ends like a boat's.
const sclBoard: SclHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.0127; e += 0.0127;   // (off the round numbers that walls keep to)
  const P: SclWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = sclBoardOf(v), paints = sclPaints(c), m = (a + e) / 2, ym = (y0 + y1) / 2, kind = Math.floor(v * 7 / 5) % 3, rim = c === 0xfffaec ? SCL_BLUES[0] : SCL_WHITE, g = 0.08;
  const face = (q: [number, number][], d: number, col: number, tag = SCL_LIT) => sclFace(s, P, q.map(([u, y]) => [u, y, d] as const), SCL_OUT, col, tag);
  const frame = (q: (i: number) => [number, number][]) => { const O = q(0); face(O, 0.0767, rim, -1); face(q(g), 0.0923, c); const n0 = s.mark(); O.forEach(([u, y], i) => { const [f, t] = O[(i + 1) % O.length]; sclFace(s, P, [[u, y, 0], [f, t, 0], [f, t, 0.0767], [u, y, 0.0767]], [t - y, u - f, 0], shade(rim, 0.8)); }); s.fineFrom(n0); };
  const words = (p: number, q: number, y = ym) => { if (q - p < 0.35) return; const l = (q - p) * 0.19; sclRect(s, P, p, q, y - h * 0.02, y + h * 0.15, 0.1013, paints[0], SCL_LIT); sclRect(s, P, p + l, q - l, y - h * 0.23, y - h * 0.13, 0.1013, paints[1], SCL_LIT); };
  if (kind === 0) {
    // The tiles: a diamond in a square of the second paint at either end.
    frame((i) => [[a + i, y0 + i], [e - i, y0 + i], [e - i, y1 - i], [a + i, y1 - i]]); const fine = s.mark(), q = h - 2 * g - 0.1, r = q / 2;
    for (const u of [a + g + 0.05 + r, e - g - 0.05 - r]) { sclRect(s, P, u - r, u + r, ym - r, ym + r, 0.1013, paints[1], SCL_LIT); face([[u, ym - r * 0.86], [u + r * 0.86, ym], [u, ym + r * 0.86], [u - r * 0.86, ym]], 0.1093, c); face([[u, ym - r * 0.4], [u + r * 0.4, ym], [u, ym + r * 0.4], [u - r * 0.4, ym]], 0.1173, paints[0]); }
    sclEmblem(s, P, m, ym, h * 0.72, 0.1093, v % SCL_SIGNS, paints); words(a + g + q + 0.2, m - h * 0.46); words(m + h * 0.46, e - g - q - 0.2); s.fineFrom(fine);
  } else if (kind === 1) {
    const r = h * 0.62, y = y1 - h * 0.3; frame((i) => [[a + i, y0 + i], [e - i, y0 + i], [e - i, y - i], [m + r - i, y - i], [m + (r - i) * 0.62, y1 - i], [m - (r - i) * 0.62, y1 - i], [m - r + i, y - i], [a + i, y - i]]);
    const fine = s.mark(); sclEmblem(s, P, m, ym - h * 0.02, h * 0.74, 0.1093, v % SCL_SIGNS, paints); words(a + h * 0.24, m - h * 0.5, ym - h * 0.12); words(m + h * 0.5, e - h * 0.24, ym - h * 0.12); s.fineFrom(fine);
  } else {
    const q = h * 0.5; frame((i) => [[a + q, y0 + i], [e - q, y0 + i], [e - i * 1.5, ym], [e - q, y1 - i], [a + q, y1 - i], [a + i * 1.5, ym]]); const fine = s.mark(), x = a + h * 0.88;
    sclEmblem(s, P, x, ym, h * 0.72, 0.1093, v % SCL_SIGNS, paints); words(x + h * 0.5, e - h * 0.55); s.fineFrom(fine);
  }
};
// A sign that hangs from a scrolled iron arm over the pavement, its emblem on both sides: a disc, a fish or an amphora. Each is one
// or two outlines by the sign's height, out from its middle and up from its foot, and goes with the emblem's place and size.
const SCL_CUTS: readonly { at: readonly (readonly (readonly [number, number])[])[]; e: number; y: number; k: number; out: number }[] = [
  { at: [Array.from({ length: 8 }, (_, i) => [Math.sin((i + 0.5) * Math.PI / 4) * 0.54, 0.5 - Math.cos((i + 0.5) * Math.PI / 4) * 0.54] as const)], e: 0, y: 0.5, k: 0.68, out: 0.5 },
  { at: [[[0.74, 0.5], [0.38, 0.94], [-0.1, 0.94], [-0.4, 0.5], [-0.1, 0.06], [0.38, 0.06]], [[-0.3, 0.5], [-0.72, 0.98], [-0.6, 0.5], [-0.72, 0.02]]], e: 0.14, y: 0.5, k: 0.58, out: 0.72 },
  { at: [[[-0.14, 0], [0.14, 0], [0.46, 0.44], [0.3, 0.74], [-0.3, 0.74], [-0.46, 0.44]], [[-0.17, 0.74], [0.17, 0.74], [0.28, 1], [-0.28, 1]]], e: 0, y: 0.4, k: 0.5, out: 0.5 },
];
const sclHanger: SclHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = sclBoardOf(v), paints = sclPaints(c), H = SCL_CUTS[Math.floor(v * 7 / 5) % 3], zm = -o - 0.14 - h * H.out, y = y1 + 0.02, t = 0.035, rim = c === 0xfffaec ? SCL_BLUES[0] : SCL_WHITE, side = (k: number): SclWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  // (A fish's tail is not convex, so it is two pieces that meet in its notch.)
  const parts = H.at.flatMap((q) => q.length === 4 && q[2][0] === -0.6 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [q]);
  for (const k of [-1, 1]) for (const q of parts) sclFace(s, side(k), q.map(([p, g]) => [k * p * h, y0 + g * h, 0] as const), SCL_OUT, c, SCL_LIT);
  const fine = s.mark();
  // (The notch of the tail and the shoulders under the neck are too small to see, so they have no rim.)
  for (const q of H.at) q.forEach(([p, g], i) => { const [e, f] = q[(i + 1) % q.length]; if (Math.min(p, e) < -0.7 && Math.max(p, e) === -0.6 || g + f === 1.48) return; const A: SclP[] = [[x + t, y0 + g * h, zm - p * h], [x - t, y0 + g * h, zm - p * h], [x - t, y0 + f * h, zm - e * h], [x + t, y0 + f * h, zm - e * h]]; s.quad(A[0], A[1], A[2], A[3], rim, -1); });
  for (const k of [-1, 1]) {
    sclEmblem(s, side(k), k * H.e * h, y0 + H.y * h, h * H.k, 0.012, v % SCL_SIGNS, paints);
    // The arm along the top, and the scroll that carries it.
    const Q: SclWall = (u, q, d) => [x + k * (0.02 + d), q, -o - k * u], l = k * (h * H.out * 2 + 0.14); sclBar(s, Q, 0.003 * k, y, l, y, 0.06, 0, SCL_IRON); sclBar(s, Q, 0.003 * k, y + 0.32, l * 0.36, y + 0.24, 0.05, 0.004, SCL_IRON); sclBar(s, Q, l * 0.34, y + 0.25, l * 0.66, y + 0.02, 0.05, 0.008, SCL_IRON);
  }
  s.fineFrom(fine);
};
// A sea lantern by a door: a five-sided glass on a blue bracket, under a pointed cap.
const sclSeaLamp: SclHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a + 0.0113, z = -o - 0.23, fine = s.mark(), B = SCL_BLUES[0]; s.boxFaces(39, x, y0 + 0.05, -o - 0.02, 0.16, 0.6, 0.04, B); s.boxFaces(15, x, y0 - 0.2, (z - o) / 2, 0.05, 0.05, -z - o, SCL_IRON);
  sclGlow(s, () => s.lathe("sclGlass", [[0, 0], [0.7, 0.02], [1, 0.6], [0.8, 1]], x, y0 - 0.17, z, 0.17, 0.36, SCL_LIGHT, 5), SCL_LIT); s.lathe("sclCap", [[1, 0], [0.4, 0.4], [0, 1]], x, y0 + 0.18, z, 0.23, 0.34, B, 5);
  s.fineFrom(fine);
};
const SCL_HUNG: readonly (SclHung | null)[] = [null, sclBoard, sclHanger, sclSeaLamp];

// ---- the streets ----------------------------------------------------------------------------------
// The streetlight: a white post with a blue foot, a lantern over the road and a basket of flowers at its back.
const sclHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
function sclLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, c = SCL_BLOOMS[Math.floor(sclHash(DC.cx * 60 + x, DC.cz * 60 + z) * 5)], bx = x - ux * 0.75, bz = z - uz * 0.75, yaw = Math.atan2(-uz, ux);
  s.cyl(x, 4.05, z, 0.11, 7.9, SCL_WHITE, 4);
  s.box((bx + hx) / 2, 7.95, (bz + hz) / 2, L + 0.95, 0.12, 0.12, SCL_BLUES[0], yaw);
  sclLantern(s, hx, 7.3, hz, 1.6);
  const n0 = s.mark(); s.cyl(x, 0.75, z, 0.2, 1.3, SCL_BLUES[0], 4); s.ico(x - ux * 0.35, 4.9, z - uz * 0.35, 0.5, c, 0.85, x + z); s.fineFrom(n0);
}

// ---- what the script places -----------------------------------------------------------------------
// A front garden's low white wall before a house, the house's own rect and side, with its gate at the door.
// `c` picks what grows over it: blossom, lavender or pots. Its foot goes 0.4 m into a pavement that falls away.
function sclYard(r: Recipe, _g: Batch, s: Batch, rnd: SclRnd) {
  const [x0, , x1] = r.rect as number[], w = x1 - x0, bays = Math.max(1, Math.round(w / BAY)), dx = x1 - w * (Math.floor(bays / 2) + 0.5) / bays, c = r.c as number, blue = SCL_BLUES[c % 4], bloom = SCL_BLOOMS[c % 5];
  const wall = (i: number, a: number, b: number) => { if (b - a > 0.7) s.boxOpen(i, (a + b) / 2, 0.31, 0.49, b - a, 1.42, 0.28, SCL_WHITE); };   // (its end i is in the gate's post)
  wall(0, x0 - 0.1, dx - 1.2); wall(1, dx + 1.2, x1 + 0.1);
  for (const k of [-1, 1]) { s.box(dx + k * 1.05, 0.5, 0.49, 0.42, 1.8, 0.42, SCL_WHITE); sclLantern(s, dx + k * 1.05, 1.66, 0.49, 1.05, blue); }
  const spots = [x0 + 0.9, x1 - 0.9].filter((x) => Math.abs(x - dx) > 2.1);
  spots.forEach((x, i) => {
    const q = (c + i) % 4;
    if (q < 2) { s.ico(x, 1.25, 0.6, 0.85, bloom, 0.8, rnd() * 6); s.ico(x + (x < dx ? 0.85 : -0.85), 1.1, 0.5, 0.6, shade(bloom, 1.15), 0.85, rnd() * 6); }
    else if (q === 2) { const n0 = s.mark(); for (let k = 0; k < 3; k++) s.cone(x + (k - 1) * 0.62, 1.25, 1.1, 0.42, 1.5, k % 2 ? 0x9a78d8 : 0x7f5cc8, 5, 0, rnd() * 6); s.fineFrom(n0); }
    else sclPot(s, x, 1.02, 0.49, 0.3, 0.55, sclPick(rnd, [blue, SCL_CLAY, 0xf0b23c]), sclPick(rnd, [SCL_LEAF, bloom]), rnd);
  });
}
// A white gateway over a street, its arch 5.9 m up at the kerbs and 7 m in the middle, with a bell in a
// small belfry under a blue dome, and lamps along the arch. Its frame is the street's, its feet at -half and +half.
function sclGate(r: Recipe, _g: Batch, s: Batch, rnd: SclRnd) {
  const H = r.half as number, c = r.c as number, blue = SCL_BLUES[c % 4], T = 7.7, e = H - 0.55, n = 10, under = (z: number) => 5.9 + 1.15 * Math.sqrt(Math.max(0, 1 - (z / e) ** 2)), t = 0.5, body = c % 3 === 1 ? 0xf4e6c8 : SCL_WHITE;
  for (const k of [-1, 1]) {
    pavementObstacle(0, k * H, 0.65);
    s.box(0, T / 2 - 0.2, k * H, 1.1, T + 0.4, 1.1, body); s.box(0, 0.5, k * H, 1.2, 1.4, 1.2, blue);
    s.lathe("sclDome", SCL_DOME, 0, T + 0.2, k * H, 0.5, 0.55, blue, 8);
    for (const f of [-1, 1]) sclLantern(s, f * 0.75, 3.2, k * H, 1.3, blue);
  }
  for (let i = 0; i < n; i++) {
    const a = -e + 2 * e * i / n, b = a + 2 * e / n, ya = under(a), yb = under(b);
    for (const k of [-1, 1]) { s.tri(k * t, ya, a, k * t, yb, b, k * t, T, b, body, [k, 0, 0]); s.tri(k * t, ya, a, k * t, T, b, k * t, T, a, body, [k, 0, 0]); }
    s.tri(-t, ya, a, t, ya, a, t, yb, b, shade(body, 0.85), [0, -1, 0]); s.tri(-t, ya, a, t, yb, b, -t, yb, b, shade(body, 0.85), [0, -1, 0]);
    if (i % 2 === 0) sclGlow(s, () => { for (const f of [-1, 1]) s.box(f * (t + 0.08), (ya + yb) / 2 + 0.28, (a + b) / 2, 0.14, 0.26, 0.26, SCL_LIGHT); });
  }
  s.span(-t - 0.1, T, -e, t + 0.1, T + 0.2, e, blue);
  for (const k of [-1, 1]) s.box(0, T + 0.95, k * 0.95, 0.8, 1.5, 0.5, body);
  s.box(0, T + 1.8, 0, 0.95, 0.25, 2.5, body); sclDome(s, 0, T + 1.92, 0, 0.8, blue, 0.2);
  sclGlow(s, () => s.lathe("sclBell", [[1, 0], [0.62, 0.35], [0.45, 0.85], [0, 1]], 0, T + 0.75, 0, 0.42, 0.75, 0xe8b040, 7), -6);
  const z = (c % 2 ? -1 : 1) * e * 0.72, b = SCL_BLOOMS[c % 5]; s.ico(0, T + 0.35, z, 1.15, b, 0.6, rnd() * 6); s.ico(0.2, T, z * 1.22, 0.9, shade(b, 1.15), 0.8, rnd() * 6);
  overhead(-0.75, -H, 0.75, H);
}
// Two pots on a pavement, a large and a small.
function sclPots(r: Recipe, _g: Batch, s: Batch, rnd: SclRnd) {
  const c = r.c as number; pavementObstacle(0, 0, 0.6);
  sclPot(s, -0.05, CURB_H, 0.12, 0.42, 0.95, [SCL_BLUES[0], SCL_CLAY, 0xf8f4ea, 0x2f86c8][c % 4], SCL_BLOOMS[c % 5], rnd); sclPot(s, 0.38, CURB_H, -0.2, 0.24, 0.5, [SCL_CLAY, SCL_BLUES[0]][c % 2], SCL_LEAF, rnd);
}
// A café table under a parasol with a lit rim, and two blue chairs.
function sclCafe(r: Recipe, _g: Batch, s: Batch) {
  const c = SCL_SHADES[(r.c as number) % 4]; pavementObstacle(0, 0, 0.95);
  sclParasol(s, 0, CURB_H, 0, c, 1.25); s.cyl(0, CURB_H + 0.7, 0, 0.45, 0.06, 0xf8f4ea, 5); sclGlow(s, () => s.ico(0, CURB_H + 0.88, 0, 0.12, SCL_LIGHT));
  const n0 = s.mark(); for (const k of [-1, 1]) { s.box(k * 0.68, CURB_H + 0.45, 0, 0.36, 0.06, 0.36, SCL_BLUES[0]); s.box(k * 0.85, CURB_H + 0.7, 0, 0.05, 0.5, 0.36, SCL_BLUES[0]); } s.fineFrom(n0);
}
// A painted fishing boat ashore on chocks, full of flowers, or with its lamp lit; along x.
function sclBoat(r: Recipe, _g: Batch, s: Batch, rnd: SclRnd) {
  const c = r.c as number, hull = [0x1f5fae, 0xd0483a, 0x1c8a8a, 0xf0b23c][c % 4], L = 1.75, y = CURB_H + 0.3; pavementObstacle(-0.8, 0, 0.75); pavementObstacle(0.8, 0, 0.75);
  const T: [number, number, number][] = [[L, 1.05, 0], [0.7, 0.8, 0.62], [-L + 0.3, 0.8, 0.55], [-L, 0.85, 0], [-L + 0.3, 0.8, -0.55], [0.7, 0.8, -0.62]];
  T.forEach((p, i) => { const q = T[(i + 1) % 6], f: [number, number, number] = [p[0] + q[0], -0.4, (p[2] + q[2]) * 3], lo = (v: number[]) => [v[0] * 0.72, y, v[2] * 0.35] as const, mi = (v: number[]) => [v[0] * 0.95, y + v[1] - 0.22, v[2] * 0.93] as const, hi = (v: number[]) => [v[0], y + v[1], v[2]] as const;
    s.tri(...lo(p), ...lo(q), ...mi(q), hull, f); s.tri(...lo(p), ...mi(q), ...mi(p), hull, f); s.tri(...mi(p), ...mi(q), ...hi(q), 0xf8f4ea, f); s.tri(...mi(p), ...hi(q), ...hi(p), 0xf8f4ea, f);
    if (i < 4) s.tri(T[0][0], y + 0.72, 0, p[0], y + 0.72, p[2] * 0.95, q[0], y + 0.72, q[2] * 0.95, SCL_WOOD); });
  for (const x of [-0.8, 0.8]) s.box(x, CURB_H + 0.2, 0, 0.18, 0.4, 0.9, SCL_WOOD);
  for (let i = 0; i < 3; i++) s.ico(-1 + i * 0.8, y + 0.95, (i % 2 ? 0.12 : -0.12), 0.4, SCL_BLOOMS[(c + i) % 5], 0.8, rnd() * 6);
  s.cyl(L - 0.45, y + 1.35, 0, 0.04, 1.2, SCL_WOOD, 4); sclLantern(s, L - 0.45, y + 2, 0, 0.9, hull);
}
// A dock's wall: lanterns between its doors and the town's name at one end of it, on the edge of its canopy or on
// the wall. A few docks have a painted sea (`sea`) at the other end. (L: its layout; `top`: its roof.)
function sclDock(r: Recipe, _g: Batch, s: Batch) {
  const L = r.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), at = (a: number, n: number) => frontPt(side, a, n), [p0, p1] = [at(20, 0), at(20, -1)], nx = p1[0] - p0[0], nz = p1[1] - p0[1], top = r.top as number;
  L.bays.forEach((b, i) => {
    if (b + 2.3 < L.a1) { const [lx, lz] = at(b + 2.31, L.wall - 0.4); sclLantern(s, lx, P + H + 0.2, lz, 1.4, SCL_BLUES[i % 4]); }
  });
  const sign = (a: number, n: number, y: number, w: number, h: number, k: SclPic) => { const [x, z] = at(a, n); sclPic(s, x, y, z, nx, nz, w, h, k, true); };
  const y = P + (r.can ? 5.2 : H + 0.9), h = Math.min(3.3, top - y - 0.5);
  if (r.can) sign(L.a0 + 3.8, L.edge - 0.56, P + 4, 6.6, 1.4, "name"); else if (h > 1.2) sign(L.a0 + h * 1.925 + 0.5, L.wall - 0.21, y, h * 3.85, h, "name");   // (clear of the dock's own sign, in the middle)
  if (r.sea && h > 1.2) sign(L.a1 - h * 1.925 - 0.5, L.wall - 0.21, y, h * 3.85, h, "sea");
}
// A chapel: a vaulted nave with a bell gable over its door, and a blue dome behind. It faces local -z.
function sclChapel(s: Batch, k: number, blue: number, y0 = 0) {
  const b: Rect = { x0: -2.6 * k, x1: 2.6 * k, z0: -3.6 * k, z1: 2.2 * k }, h = 3.6 * k;
  const t = sclWalls(s, b, y0, h, SCL_WHITE); sclVault(s, b, t, SCL_WHITE);
  const a: Rect = { x0: -3 * k, x1: 3 * k, z0: 2.2 * k, z1: 8 * k }, u = sclWalls(s, a, y0, 4.6 * k, SCL_WHITE); sclFlat(s, a.x0, a.z0, a.x1, a.z1, u, SCL_CREAM); sclDome(s, 0, u, 5.1 * k, 2.75 * k, blue, 1.3 * k);
  sclPic(s, 0, y0, b.z0 - 0.04, 0, -1, 1.9 * k, 3 * k, "doorBlue", true);
  for (const q of [-1, 1]) { s.box(q * 0.95 * k, t + 2.9 * k, b.z0 + 0.3 * k, 0.5 * k, 1.7 * k, 0.6 * k, SCL_WHITE); for (const z of [-1.8, 0.8, 5]) sclPic(s, q * ((z > 2 ? 3 : 2.6) * k + 0.04), y0 + 1.1 * k, z * k, q, 0, 0.9 * k, 1.7 * k, "arch", true); }
  s.box(0, t + 1.85 * k, b.z0 + 0.3 * k, 2.8 * k, 0.6 * k, 0.6 * k, SCL_WHITE); s.box(0, t + 3.85 * k, b.z0 + 0.3 * k, 2.6 * k, 0.3 * k, 0.8 * k, blue); sclGlow(s, () => s.cone(0, t + 2.9 * k, b.z0 + 0.3 * k, 0.45 * k, 0.9 * k, 0xe8b040, 6), -6);
}
// Lanterns on the sea wall, blue on white, and here and there a pot between them: its frame is on the wall.
function sclRail(r: Recipe, _g: Batch, s: Batch) { const y = CURB_H + 0.9; s.box(0, y + 0.2, 0, 0.42, 0.42, 0.42, SCL_WHITE); sclLantern(s, 0, y + 0.72, 0, 1.6, SCL_BLUES[(r.c as number) % 4]); }
// The bastion the lighthouse stands on: a drum of rock out from the cliff, level with the road at y 0, with a
// white wall round it, lanterns and the keeper's cottage.
const SCL_BEDS = [0xdccba8, 0xc9b48a, 0xbfa67c, 0xd0bb92, 0xb4946a, 0xc4ad84, 0x8d7b60];
function sclBastion(_r: Recipe, _g: Batch, s: Batch) {
  const n = 12, R = [10.4, 10.6, 11.6, 12.1, 13.4, 14, 15.6, 16.4], Y = [0.12, -5, -14, -23, -33, -43, -54, -63.8], P = (i: number, k: number): [number, number, number] => { const a = (i % n) / n * Math.PI * 2, q = R[k] * (k ? 0.92 + 0.16 * sclHash(i % n, k) : 1); return [Math.cos(a) * q, Y[k], Math.sin(a) * q]; };
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const m = (i + 0.5) / n * Math.PI * 2, f: [number, number, number] = [Math.cos(m), 0.1, Math.sin(m)], c = shade(SCL_BEDS[k], 0.86 + 0.2 * sclHash(i, k + 9)); s.tri(...P(i, k), ...P(i + 1, k), ...P(i + 1, k + 1), c, f); s.tri(...P(i, k), ...P(i + 1, k + 1), ...P(i, k + 1), shade(c, 0.95), f); }
  for (let i = 0; i < n; i++) { const a = P(i, 0), b = P(i + 1, 0), m = (i + 0.5) / n * Math.PI * 2; s.tri(0, 0.12, 0, ...a, ...b, SCL_CREAM); s.box(Math.cos(m) * 10.1, 0.6, Math.sin(m) * 10.1, 0.35, 1, 5.35, SCL_WHITE, -m); if (i % 2) sclLantern(s, Math.cos(m) * 10.1, 1.4, Math.sin(m) * 10.1, 1.4); }
  const h: Rect = { x0: -2, x1: 3.2, z0: -8, z1: -4.2 }, t = sclCube(s, h, 0.1, 3, SCL_WHITE, SCL_CREAM); sclDome(s, 0.6, t, -6.1, 1.4, SCL_BLUES[0]);
  sclPic(s, h.x1 + 0.04, 0.1, -6.1, 1, 0, 1.5, 2.4, "doorBlue"); for (const x of [-0.9, 2]) sclPic(s, x, 0.8, h.z1 + 0.04, 0, 1, 1.6, 1.8, "shutBlue", true);
}
// A windmill: a round white tower 11 m to its eaves under a straw cap, a blue door and lit windows. Its
// sails (sclSails) are a mover. It faces its frame's +x.
const SCL_PANES = [[0.5, 5], [-0.6, 7.6], [2.2, 5.5], [3.9, 6.5]];
function sclMill(b: Batch) {
  b.lathe("sclMill", [[1, 0], [0.8, 1]], 0, -0.5, 0, 3.5, 11.2, SCL_WHITE, 12); b.cyl(0, 10.8, 0, 3, 0.3, SCL_BLUES[0], 12); b.cone(0, 12.5, 0, 3.2, 3.3, 0xb08a58, 12); b.box(3.2, 11.3, 0, 1.6, 0.4, 0.4, SCL_WOOD);
  b.box(3.15, 1.2, 0, 0.5, 2.5, 1.5, SCL_BLUES[0]); for (const [a, y] of SCL_PANES) b.box(Math.cos(a) * 3, y, Math.sin(a) * 3, 0.5, 1.2, 0.8, SCL_BLUES[2], -a);
}
function sclMillLights(b: Batch) { for (const [a, y] of SCL_PANES) b.box(Math.cos(a) * 3.03, y, Math.sin(a) * 3.03, 0.5, 0.95, 0.55, 0xffc860, -a); }
function sclSails(b: Batch) {
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, c = Math.cos(a), q = Math.sin(a), e = a + 0.5, R = 5.2, P = (r: number, n: number, x: number): [number, number, number] => [x, Math.cos(n) * r, Math.sin(n) * r];
    b.boxR(0, c * R / 2, q * R / 2, 0.1, R, 0.12, SCL_WOOD, a, 0, 0);
    for (const f of [-1, 1]) { b.aux.set(0, 0, -6); b.tri(...P(1, a, 0.06 * f), ...P(R, a, 0.06 * f), ...P(R * 0.8, e, 0.3 + 0.06 * f), k % 2 ? 0x2f86c8 : 0xe8e4da, [f, 0, 0], k % 2 === 1); b.aux.set(0, 0, -1); }
  }
  b.cyl(0, 0, 0, 0.35, 0.6, SCL_BLUES[0], 8, 0, Math.PI / 2);
}
// The windmills stand on the headland's lawn and at the ends of three streets, past East Road; the yaw is the way the sails face.
export const SCL_MILLS: [x: number, z: number, yaw: number][] = [[-574, 30, Math.PI], [-556, 36, Math.PI], [-538, 40, Math.PI], [757, 165, Math.PI], [757, 57, Math.PI], [757, -171, Math.PI]];
export const SCL_CHURCH: [number, number, number] = [-490, 2, -Math.PI / 2];
// A bell tower on (x, z), 19, 25 or 31 m tall: two to four storeys with a blue band over each, a clock on every
// side of the last, and a belfry under a dome or a tiled cap. After dark its windows, clocks, bands and belfry shine.
const sclClock = (b: Batch, x: number, y: number, z: number, r: number, w: number, c: number) => { b.cyl(x, y, z, r, w, c, 10, Math.PI / 2); b.cyl(x, y, z, r, w, c, 10, 0, Math.PI / 2); };
const sclCross = (b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, c: number) => { b.box(x, y, z, w, h, d, c); b.box(x, y, z, d, h, w, c); };
const sclStoreys = (c: number) => [3, 4, 2, 3, 4][c % 5];
function sclTower(b: Batch, x: number, z: number, c: number) {
  const blue = SCL_BLUES[c % 4], n = sclStoreys(c), T = 6 * n, v = 6.2 - n * 0.6;
  for (let k = 0; k < n; k++) { const y = 6 * k, w = 5.6 - k * 0.6; b.box(x, y + (k ? 3 : 2), z, w, k ? 6 : 8, w, k % 2 ? [0xe9e0cc, 0xf6b8a4, 0xf4d078, 0x9cc8e4][c % 4] : SCL_WHITE); b.box(x, y + 6, z, w + 0.5, 0.4, w + 0.5, blue); if (k < n - 1) sclCross(b, x, y + 3, z, w + 0.1, 2.6, 1.3, blue); }
  sclClock(b, x, T - 3, z, 1.75, v + 0.2, blue); sclClock(b, x, T - 3, z, 1.45, v + 0.3, SCL_WHITE);
  for (const p of [-1, 1]) for (const q of [-1, 1]) b.box(x + p * 1.6, T + 2.1, z + q * 1.6, 0.8, 3.6, 0.8, SCL_WHITE);
  b.cone(x, T + 2, z, 1.1, 1.9, 0xe8b040, 6); b.box(x, T + 4, z, 4.5, 0.4, 4.5, SCL_WHITE);
  if (c % 3 === 2) b.cone(x, T + 6, z, 3.4, 3.6, SCL_CLAY, 4, 0, Math.PI / 4); else b.lathe("sclDome", SCL_DOME, x, T + 4.2, z, 2.2, 2.6, blue, 8);
}
function sclTowerLights(b: Batch, x: number, z: number, c: number) {
  const n = sclStoreys(c), T = 6 * n;
  for (let k = 0; k < n; k++) { const w = 5.6 - k * 0.6; b.box(x, 6 * k + 6, z, w + 0.6, 0.22, w + 0.6, 0xffd890); if (k < n - 1) sclCross(b, x, 6 * k + 3, z, w + 0.16, 2, 0.8, 0xffc860); }
  sclClock(b, x, T - 3, z, 1.3, 6.6 - n * 0.6, 0xfff0c0); b.box(x, T + 2, z, 1.9, 2.4, 1.9, 0xffc060);
}
// The church on the headland, the town's largest dome, with a bell tower beside it.
function sclChurch(b: Batch) {
  sclChapel(b, 1.75, SCL_BLUES[0]);
  // (A landmark's material has no panel, so its door and windows are boxes.)
  b.box(0, 2.5, -6.36, 2.9, 5, 0.2, SCL_BLUES[0]); b.cyl(0, 5, -6.36, 1.45, 0.2, SCL_BLUES[0], 10, Math.PI / 2); b.cyl(0, 8.3, -6.36, 0.8, 0.2, SCL_BLUES[1], 8, Math.PI / 2);
  for (const z of [-3.1, 1.4]) for (const q of [-1, 1]) b.box(q * 4.56, 3.4, z, 0.08, 3.1, 1.8, SCL_BLUES[0]);
  sclTower(b, -9, -2, 0);
}
function sclChurchLights(b: Batch) {
  for (const z of [-3.1, 1.4]) for (const q of [-1, 1]) b.box(q * 4.56, 3.4, z, 0.1, 2.6, 1.3, 0xffc860);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; b.box(Math.sin(a) * 4.5, 9.3, 8.9 + Math.cos(a) * 4.5, 0.5, 1.4, 0.5, 0xffc860, a); }
  sclTowerLights(b, -9, -2, 0);
}
// A triangle seen from both sides, `f` the way one of them faces.
const sclTwo = (b: Batch, p: number[], c: number, f: [number, number, number]) => { const [x, y, z, u, v, w, q, r, s] = p; b.tri(x, y, z, u, v, w, q, r, s, c, f); b.tri(x, y, z, u, v, w, q, r, s, c, [-f[0], -f[1], -f[2]]); };
const SCL_RINGS: [x: number, z: number, y: number, r: number][] = [[-640, 57, 78, 26], [-300, 0, 92, 60], [-10, 57, 42, 55], [305, -60, 78, 60], [-400, 560, 46, 60], [200, 520, 46, 70], [-300, -600, 46, 60]];

export const SCL_DRESS: CityDress = {
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope.)
  building(s, R, b, rnd) { drawHillHouse("whitehill", s, R, b, rnd); },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") sclWorks(s, r, sclCm(t)); },
    dock(r, _g, s, _rnd, t) { sclHall(s, r, sclCm(t)); },
  },
  lamp: sclLamp,
  draws: {
    // (14.3 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    sclFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); SCL_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.0143, CURB_H + y1 + 0.0143, o + 0.02, v); } },
    sclYard,
    sclGate,
    sclPots,
    sclCafe,
    sclBoat,
    sclDock,
    sclChapel: (r, _g, s) => sclChapel(s, r.size as number, SCL_BLUES[(r.c as number) % 4]),
    sclRail,
    sclBastion,
    sclTower: (r, _g, s) => { sclTower(s, 0, 0, r.c as number); sclGlow(s, () => sclTowerLights(s, 0, 0, r.c as number)); },
    // (Blue and white pennants with bulbs among them, or coloured lanterns.)
    sclString(r, _g, s) {
      const l = r.kind === 1;
      stringAcross(s, r.half as number, 7.5, SCL_BLUES[0], l ? { hang: ["lantern", "bulb"], colors: [0xffc04a, 0xffe0a0, 0xf0609a, 0xffe0a0, 0x50b0f0, 0xffe0a0], every: 0.95, size: 0.6, sag: 0.45, wire: 0xe8e0cc } : { hang: ["pennant", "bulb"], colors: [0x1f6fc0, 0xffe0a0, 0xf8f4ea, 0xffe0a0], every: 0.62, size: 0.75, sag: 0.4, wire: 0xe8e0cc });
    },
    // A drift of lavender in rows, w by d m.
    sclRows(r, _g, s, rnd) { const w = r.w as number, d = r.d as number; for (let z = -d / 2; z <= d / 2; z += 1.7) for (let x = -w / 2; x < w / 2; x += 2.4) s.ico(x + 1.2, 0.35, z, 0.85, shade(r.c === 1 ? 0xe0b040 : 0x8a66d0, 0.9 + 0.25 * rnd()), 0.75, rnd() * 6); },
  },
  markReach: 700,
  marks: () => [
    ...SCL_MILLS.map((at, i) => ({ name: `mill${i}`, at, draw: sclMill, lights: sclMillLights })),
    { name: "church", at: SCL_CHURCH, draw: sclChurch, lights: sclChurchLights },
  ],
  movers: (plan) => [
    { n: SCL_MILLS.length, reach: 420, draw: sclSails, pose(t, i, p) { const [x, z, a] = SCL_MILLS[i]; p.x = x + Math.cos(a) * 3.95; p.z = z - Math.sin(a) * 3.95; p.y = plan.ground.at(x, z) + 11.3; p.yaw = a; p.roll = t * (0.55 + 0.05 * (i % 3)) + i; } },
    // (A gull, its wings raised.)
    { n: SCL_RINGS.length * 5, draw(b) { for (const k of [-1, 1]) { sclTwo(b, [0.35, 0, 0, -0.35, 0, 0, -0.1, 0.35, k], 0xf8f8f4, [0, 1, 0]); sclTwo(b, [0.2, 0.3, k * 0.85, -0.3, 0.33, k * 0.95, -0.55, 0.15, k * 2], 0xc8ccd0, [0, 1, 0]); } b.ico(0, 0, 0, 0.24, 0xf8f8f4, 0.8); },
      pose(t, i, p) { const [x, z, y, r] = SCL_RINGS[Math.floor(i / 5)], k = i % 5, w = 8.4 / r * (i % 2 ? 1 : -1), a = t * w + k * 1.3 + i, q = r * (0.7 + 0.12 * k); p.x = x + Math.cos(a) * q; p.z = z + Math.sin(a) * q; p.y = y + k * 1.6 + Math.sin(t * 0.4 + i) * 2; p.yaw = -a - Math.sign(w) * Math.PI / 2; p.roll = 0.35 * Math.sign(w) + 0.2 * Math.sin(t * 3.1 + i); p.scale = 1.25; } },
  ],
  // Open sea to the west with three islands on it, and dry hills to the east, with villages whose lights
  // shine on them after dark.
  backdrop(b, B) {
    const lights = (a: number, d: number, h: number, n: number) => { for (let k = 0; k < n; k++) { const q = a + (B.rnd() - 0.5) * 0.05, [x, z] = B.at(q, d); B.glow.box(x, 4 + h * B.rnd(), z, 4, 4, 5, sclPick(B.rnd, [0xffc860, 0xffe0a0, 0xf09040]), -q); } };
    const land = (a0: number, a1: number, h: number, c: number, k: number) => { const n = 14; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = a0 + (a1 - a0) * u, [x, z] = B.at(a), t = Math.max(3, h * (Math.sin(u * Math.PI) ** 0.7) * (0.72 + 0.28 * Math.sin(u * 17 + k))); b.box(x, t / 2 - 1, z, B.R * Math.abs(a1 - a0) / n * 1.15, t, 14, B.haze(c, 0.45), -a + Math.PI / 2); if (i % 2) lights(a, B.R - 9, t * 0.5, 4); } };
    land(2.72, 2.95, 46, 0x5f86a8, 1); land(3.1, 3.2, 26, 0x5f86a8, 3); land(3.3, 3.62, 64, 0x557ca0, 5);
    for (let i = 0; i < 70; i++) { const a = -2.15 + 4.3 * (i + 0.5) / 70, [p, q] = B.at(a, B.R + 120), h = (30 + 44 * (0.5 + 0.5 * Math.sin(a * 5 + 1) * Math.sin(a * 3.1))) * Math.cos(a * 0.72) ** 0.6; b.box(p, h / 2, q, (B.R + 120) * 4.3 / 70 * 1.1, h, 20, B.haze(0x86905e, 0.72), -a + Math.PI / 2); if (i % 3 !== 1) lights(a, B.R + 108, h * 0.75, 5); }
  },
  sea: { lighthouse: { at: { x: -646, z: 57, y: 57.45, size: 1.55 }, bands: [0xf3efe4, 0x1f5fae] } },
};
