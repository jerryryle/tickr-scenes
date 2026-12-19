// Seacliff's own drawing (docs/long-day-cities.md, "A city's own dressing"): its white houses and shops,
// a drawer for each kind in seacliff-look.ts, its streetlight, its backdrop, its landmarks, its movers and
// its lighthouse. Every top-level name starts with "scl", "SCL" or "Scl", since the build joins all
// modules in one scope.
import type { CityDress } from "../citydress.ts";
import { moverBeam } from "../citymovers.ts";
import { stringAcross } from "../citystrings.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY, facadeBox } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { shade } from "../colour.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

type SclRnd = () => number;
const SCL_WHITE = 0xfffaec, SCL_CREAM = 0xe6dcc6, SCL_STONE = 0xd9c9a6, SCL_WOOD = 0x8a6844, SCL_CLAY = 0xc8683f, SCL_LIGHT = 0xffd890, SCL_LEAF = 0x5f8a4a;
const SCL_BLUES = [0x1f5fae, 0x1f5fae, 0x2f86c8, 0x1c8a8a], SCL_BLOOMS = [0xd6317e, 0xe85a9a, 0xd6317e, 0xf08a3c, 0xb04ac8];
const SCL_SHADES = [0xf8f4ea, 0x2f86c8, 0xf0b23c, 0xe8432e];
const sclPick = <T>(rnd: SclRnd, l: readonly T[]) => l[Math.floor(rnd() * l.length)];

// ---- shapes ---------------------------------------------------------------------------------------
// What `fn` draws glows after dark: -2 in a lamp's warm white, -6 in its own colour.
function sclGlow(s: Batch, fn: () => void, tag = -2) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
// The pieces of the painted sheet (src_world/art/panel-coastal-seacliff.ts): each one's place, in pixels.
const SCL_PICS = {
  shutBlue: [0, 0, 44, 50], arch: [47, 1, 26, 50], doorBlue: [76, 0, 34, 56], doorTeal: [112, 0, 34, 56], shutTeal: [148, 0, 44, 50], sun: [194, 0, 56, 56],
  pots: [0, 57, 60, 54], fruit: [62, 57, 60, 54], cafe: [124, 57, 60, 54], fish: [186, 57, 34, 26], boat: [222, 57, 34, 26], jar: [186, 85, 34, 26], cup: [222, 85, 34, 26],
  sea: [0, 113, 150, 39], name: [152, 113, 104, 22],
} as const;
type SclPic = keyof typeof SCL_PICS;
// One piece, w by h m, the middle of its foot at (x, y, z), facing (nx, nz); `lit`, it shines after dark.
// u0..u1 and v0..v1 cut a part of it, from its left and from its foot.
function sclPic(s: Batch, x: number, y: number, z: number, nx: number, nz: number, w: number, h: number, k: SclPic, lit = false, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const [a, b, pw, ph] = SCL_PICS[k], l = (u0 - 0.5) * w, r = (u1 - 0.5) * w;
  s.wall(x + nz * l, z - nx * l, x + nz * r, z - nx * r, y + v0 * h, y + v1 * h, 0xffffff, panelTile("coastal-seacliff", lit ? "lit" : "still"), (a + u0 * pw) / 256, (u1 - u0) * pw / 256, 1 - (b + ph - v0 * ph) / 152, (v1 - v0) * ph / 152);
}
// The same under a round arch: the piece in slices, each narrower than the one below.
const SCL_ROUND = [[0, 0.56, 0], [0.56, 0.72, 0.03], [0.72, 0.84, 0.1], [0.84, 0.93, 0.2], [0.93, 1, 0.33]] as const;
function sclArched(s: Batch, x: number, y: number, z: number, nx: number, nz: number, w: number, h: number, k: SclPic, lit: boolean) { for (const [a, b, e] of SCL_ROUND) sclPic(s, x, y, z, nx, nz, w, h, k, lit, e, 1 - e, a, b); }
// The place t m along side i of a rectangle (0 +z, 1 +x, 2 -z, 3 -x) from its middle, o m out, and the way out.
function sclSide(b: Rect, i: number, t: number, o: number): [x: number, z: number, nx: number, nz: number] {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  return i === 0 ? [cx + t, b.z1 + o, 0, 1] : i === 1 ? [b.x1 + o, cz + t, 1, 0] : i === 2 ? [cx + t, b.z0 - o, 0, -1] : [b.x0 - o, cz + t, -1, 0];
}
// A flat quad facing up at y.
const sclFlat = (s: Batch, x0: number, z0: number, x1: number, z1: number, y: number, c: number) => s.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, -1);
// Plain walls round b, h m tall from y, which hide what is behind them (facade.ts). It gives their top.
const sclWalls = (s: Batch, b: Rect, y: number, h: number, c: number) => facadeBox(s, b.x0, b.z0, b.x1, b.z1, y, [{ tile: -1, floors: 1, floorH: h }], c);
// A whitewashed cube: plain walls up to a parapet, and the roof inside it, or a `flat` roof with a pale rim for
// an upper storey. It gives the roof's height.
const SCL_PAR = 0.55, SCL_THICK = 0.42;
function sclCube(s: Batch, b: Rect, y0: number, h: number, wall: number, roof: number, flat = false): number {
  const top = sclWalls(s, b, y0, h + SCL_PAR, wall), y = top - SCL_PAR, t = SCL_THICK, c = shade(wall, 1.03), i = shade(wall, 0.97);
  const { x0, z0, x1, z1 } = b, a = x0 + t, e = x1 - t, f = z0 + t, g = z1 - t;
  if (flat) { sclFlat(s, x0, z0, x1, z1, top, c); sclFlat(s, a, f, e, g, top + 0.03, roof); return top + 0.03; }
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
// Bougainvillea over a wall: it spills from (x, y, z) down `drop` m, about 2 m wide, `o` the way out of the wall.
function sclBloom(s: Batch, x: number, y: number, z: number, nx: number, nz: number, drop: number, c: number, rnd: SclRnd, k = 1) {
  const a = rnd() * 6, sd = rnd() < 0.5 ? -1 : 1, at = (u: number, v: number, o: number, r: number, col: number, sy: number, t: number) => s.ico(x + nz * u * sd + nx * o, y - v, z - nx * u * sd + nz * o, r * k, col, sy, a + t);
  at(0, 0.1, 0.1, 1.2, c, 0.72, 0); at(0.8 * k, drop * 0.5, 0.02, 0.9, shade(c, 1.12), 1.05, 2.2);
}
// A pot, r across its half and h tall, with a plant in it.
function sclPot(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, leaf: number, rnd: SclRnd) {
  s.lathe("sclPot", [[0.6, 0], [1, 1]], x, y, z, r, h, c, 5); s.ico(x, y + h + r * 0.75, z, r * 1.25, leaf, 1, rnd() * 6);
}
// A striped awning over x0..x1 on a front at z, from y down to y - 0.65 and `out` m towards the road.
function sclAwning(s: Batch, x0: number, x1: number, z: number, y: number, out: number, c: number) {
  const n = Math.max(3, 2 * Math.round((x1 - x0) / 1.3) + 1), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, k = i % 2 ? 0xf8f4ea : c, p: [number, number, number][] = [[a, y, z], [b, y, z], [b, y - 0.65, z - out], [a, y - 0.65, z - out]];
    s.quad(p[0], p[1], p[2], p[3], k, -1); s.quad(p[3], p[2], p[1], p[0], shade(k, 0.75), -1);
    s.quad([b, y - 0.95, z - out], [a, y - 0.95, z - out], p[3], p[2], k, -1);
  }
}
// A lantern on a wall or a post: a lit box under a blue cap, its middle at (x, y, z).
function sclLantern(s: Batch, x: number, y: number, z: number, k: number, c = SCL_BLUES[0]) {
  sclGlow(s, () => s.boxOpen(2, x, y, z, 0.3 * k, 0.42 * k, 0.3 * k, SCL_LIGHT)); s.cone(x, y + 0.34 * k, z, 0.32 * k, 0.28 * k, c, 4, 0, Math.PI / 4);
}
// A parasol, its top at y + 2.5, over a table.
function sclParasol(s: Batch, x: number, y: number, z: number, c: number, r = 1.3) {
  s.boxOpen(2, x, y + 1.15, z, 0.09, 2.3, 0.09, SCL_WOOD); s.cone(x, y + 2.35, z, r, 0.6, c, 6); s.cone(x, y + 2.03, z, r * 0.98, 0.02, shade(c, 1.3), 6, Math.PI);
}
// A timber pergola over x0..x1, z0..z1 with blossom on it, its beams 2.3 m over y.
function sclPergola(s: Batch, b: Rect, y: number, c: number, rnd: SclRnd) {
  for (const x of [b.x0, b.x1]) s.boxOpen(3, x, y + 1.15, b.z0, 0.14, 2.3, 0.14, SCL_WHITE);
  const n = Math.ceil((b.x1 - b.x0) / 1.5);
  s.box((b.x0 + b.x1) / 2, y + 2.3, b.z0, b.x1 - b.x0 + 0.5, 0.14, 0.14, SCL_WOOD);
  for (let i = 0; i <= n; i++) { const x = b.x0 + (b.x1 - b.x0) * i / n; for (const q of [-0.08, 0.08]) s.quad([x - q, y + 2.4, b.z1], [x + q, y + 2.4, b.z1], [x + q, y + 2.4, b.z0 - 0.3], [x - q, y + 2.4, b.z0 - 0.3], SCL_WOOD, -1); }
  s.ico(b.x0 + 0.7, y + 2.6, b.z0 + 0.5, 1.15, c, 0.5, rnd() * 6);
}
// A line of washing from (x0, z) to (x1, z) at y.
function sclWash(s: Batch, x0: number, x1: number, z: number, y: number, rnd: SclRnd) {
  for (const x of [x0, x1]) s.box(x, y - 0.8, z, 0.08, 1.7, 0.08, SCL_WOOD);
  s.wall(x1, z, x0, z, y - 0.03, y, 0xf8f4ea, -1, 0, 1, 0, 1);
  for (let x = x0 + 0.3; x < x1 - 0.9; x += 0.95) { const c = sclPick(rnd, [0xf8f4ea, 0x2f86c8, 0xe8432e, 0xf0b23c, 0xf8f4ea]), h = 0.7 + rnd() * 0.5; s.wall(x + 0.72, z - 0.02, x, z - 0.02, y - h, y, c, -1, 0, 1, 0, 1); s.wall(x, z + 0.02, x + 0.72, z + 0.02, y - h, y, c, -1, 0, 1, 0, 1); }
}

// ---- houses and shops -----------------------------------------------------------------------------
// The windows of a wall, with a painted tile here and there in place of one: side i of b, its storey's floor at y, one every `every` m clear of `keep` (a door's place).
function sclWindows(s: Batch, b: Rect, i: number, y: number, every: number, shut: SclPic, rnd: SclRnd, keep = NaN) {
  const len = i % 2 ? b.z1 - b.z0 : b.x1 - b.x0, n = Math.floor((len - 0.5) / every);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5 - n / 2) * len / n, [x, z, nx, nz] = sclSide(b, i, t, 0.03);
    if (Math.abs(x - keep) < 1.75) continue;
    const q = rnd();
    const lit = q * 7 % 1 < 0.8;
    if (q > 0.82) sclPic(s, x, y + 0.95, z, nx, nz, 1.7, q > 0.91 ? 1.3 : 1.7, q > 0.955 ? "fish" : q > 0.91 ? "boat" : "sun", true); else if (i % 2 || q < 0.22) sclPic(s, x, y + 0.75, z, nx, nz, 0.95, 1.85, "arch", lit); else sclPic(s, x, y + 0.6, z, nx, nz, 1.85, 2.1, shut, lit);
  }
}
// What stands on a roof r at y: a dome, a vault, tiles, or a terrace with a pergola, a parasol or washing.
function sclTop(s: Batch, b: Rect, y: number, wall: number, rnd: SclRnd, blue: number, big = false) {
  const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, k = rnd(), bloom = sclPick(rnd, SCL_BLOOMS);
  if (k < 0.3 && Math.min(w, d) > 2.4) { sclDome(s, cx, y + 0.02, cz, Math.min(big ? 2.9 : 2.3, Math.min(w, d) / 2 - 0.3), blue); return; }
  if (w < 3.4 || d < 2.6) return;
  if (k < 0.52) sclPergola(s, { x0: cx - Math.min(w / 2 - 0.6, 2.2), x1: cx + Math.min(w / 2 - 0.6, 2.2), z0: b.z0 + 0.5, z1: Math.min(b.z1 - 0.5, b.z0 + 3) }, y, bloom, rnd);
  else if (k < 0.68) { sclParasol(s, cx - 0.8, y, b.z0 + 1.6, sclPick(rnd, SCL_SHADES)); sclPot(s, b.x1 - 0.8, y, b.z0 + 0.8, 0.35, 0.6, SCL_CLAY, bloom, rnd); }
  else if (k < 0.84) sclWash(s, b.x0 + 0.6, b.x1 - 0.6, cz, y + 1.75, rnd);
  else s.boxOpen(3, b.x1 - 1, y + 0.7, b.z1 - 1, 0.8, 1.4, 0.8, shade(wall, 0.96));
}
function sclHouse(s: Batch, R: Recipe, b: Rect, rnd: SclRnd) {
  const hill = R.k === "hillHouse", wall = R.wall as number, w = b.x1 - b.x0, d = b.z1 - b.z0, plinth = hill ? R.plinth as number : 0, y0 = hill ? plinth : CURB_H, floors = R.floors as number;
  const blue = sclPick(rnd, SCL_BLUES), teal = blue === SCL_BLUES[3], shut: SclPic = teal ? "shutTeal" : "shutBlue", dr: SclPic = teal ? "doorTeal" : "doorBlue", roof = sclPick(rnd, [SCL_CREAM, 0xefe7d6, 0xdccdb0]), bloom = sclPick(rnd, SCL_BLOOMS);
  const bays = Math.max(1, Math.round(w / BAY)), doorX = b.x1 - w * (Math.floor(bays / 2) + 0.5) / bays;
  if (hill) {
    // (The foundation is pale stone, with a door and arches in its downhill front where it is a storey high.)
    sclWalls(s, b, 0, plinth, SCL_STONE);
    if (plinth > 2.8) { sclPic(s, doorX, 0.22, b.z0 - 0.03, 0, -1, 1.5, 2.45, dr); sclWindows(s, b, 2, plinth - 2.75, 3, shut, rnd, doorX); }
    s.span(b.x0 - 0.1, plinth - 0.2, b.z0 - 0.1, b.x1 + 0.1, plinth, b.z1 + 0.1, SCL_WHITE);
  }
  const y1 = sclCube(s, b, y0, 3.1, wall, roof), back = hill ? 0 : 2, backDoor = b.x0 + w * (Math.floor(bays / 2) + 0.5) / bays;
  const [dx, dz, nx, nz] = sclSide(b, back, (hill ? backDoor : doorX) - (b.x0 + b.x1) / 2, 0.03);
  sclPic(s, dx, y0 + 0.02, dz, nx, nz, 1.6, 2.6, dr); sclLantern(s, dx + 1.1, y0 + 2.25, dz + nz * 0.2, 0.8, blue);
  for (let i = 0; i < 4; i++) sclWindows(s, b, i, y0, i % 2 ? 3.8 : 2.7, shut, rnd, i === back ? dx : NaN);
  // (A painted foot, as these towns keep their walls clean.)
  if (!hill && rnd() < 0.5) s.wall(b.x1, b.z0 - 0.02, b.x0, b.z0 - 0.02, y0, y0 + 0.5, sclPick(rnd, [blue, 0xe0b060, blue]), -1, 0, 1, 0, 1);
  // The storey above stands back from the front, so each house is a stair of cubes with a terrace.
  const k = rnd(), wide = floors > 1 || hill, deep = Math.max(2.6, d * (wide ? 0.58 : 0.62)), uw = wide ? (k < 0.5 ? w : w * 0.66) : Math.max(3.2, w * 0.5), left = rnd() < 0.5;
  if (d < 4.2 || w < 5 || (!wide && k > 0.8)) { if (rnd() < 0.35) sclBloom(s, b.x0 + 1, y0 + 3.3, b.z0, 0, -1, 2.2, bloom, rnd); sclTop(s, b, y1, wall, rnd, blue); return; }
  const u: Rect = { x0: left ? b.x0 : b.x1 - uw, x1: left ? b.x0 + uw : b.x1, z0: b.z1 - deep, z1: b.z1 }, q = rnd();
  u.z1 -= 0.02;
  if (q < 0.2 && uw < 6.5) { const t = sclWalls(s, u, y1, 2.5, wall); sclVault(s, u, t, shade(wall, 1.03)); }
  else if (q < 0.34) { const t = sclWalls(s, u, y1, 2.6, wall); s.prism((u.x0 + u.x1) / 2, t + 0.6, (u.z0 + u.z1) / 2, uw + 0.4, 1.2, deep + 0.4, sclPick(rnd, [SCL_CLAY, 0xd07a48, 0xb55a38])); }
  else sclTop(s, u, sclCube(s, u, y1, 2.45, wall, roof, true), wall, rnd, blue);
  for (const i of [2, 0]) sclWindows(s, u, i, y1 + 0.05, 2.7, shut, rnd);
  // The terrace in front of it.
  const T: Rect = { x0: b.x0, x1: b.x1, z0: b.z0, z1: u.z0 }, td = T.z1 - T.z0, m = rnd();
  if (m < 0.42) sclBloom(s, left ? b.x1 - 1.6 : b.x0 + 1.6, y1 + SCL_PAR, b.z0, 0, -1, 2.4, bloom, rnd);
  if (td > 2.6 && m > 0.3) { if (m < 0.6) sclPergola(s, { x0: T.x0 + 0.6, x1: T.x0 + Math.min(w - 0.6, 4.4), z0: T.z0 + 0.5, z1: T.z1 - 0.4 }, y1, bloom, rnd); else if (m < 0.8) sclParasol(s, (T.x0 + T.x1) / 2, y1, T.z0 + td / 2, sclPick(rnd, SCL_SHADES)); else sclWash(s, T.x0 + 0.7, T.x1 - 0.7, T.z0 + td / 2, y1 + 1.75, rnd); }
}
function sclShop(s: Batch, R: Recipe, b: Rect, rnd: SclRnd) {
  const wall = R.wall as number, w = b.x1 - b.x0, d = b.z1 - b.z0, floors = R.floors as number, blue = sclPick(rnd, SCL_BLUES), shut: SclPic = blue === SCL_BLUES[3] ? "shutTeal" : "shutBlue", bloom = sclPick(rnd, SCL_BLOOMS), roof = sclPick(rnd, [SCL_CREAM, 0xefe7d6]);
  const y0 = CURB_H, up = floors > 1 ? Math.max(3, Math.min(d - 1.6, d * 0.8)) : d, y1 = sclCube(s, b, y0, 4.2, wall, roof);
  // The arcade, lit after dark, with a striped awning over each arch or a lantern between them. Its piers
  // are a door wide, since the shop's own door stands on the one in the middle.
  const n = Math.max(1, Math.round(w / BAY)), aw = w / n - 1.16, k = rnd(), goods = sclPick(rnd, ["pots", "fruit", "cafe"] as const), cut = R.ground ? 0.82 : 0, stripe = sclPick(rnd, [blue, 0xe0a83a, blue, 0xd0483a]), awn = k < 0.62;
  const pier = Math.round(n / 2);
  for (let i = 0; i < n; i++) {
    // (A double door, which the script marks with a `ground`, needs a wider pier: the arch on either side of it is narrower.)
    const q = i === pier ? 1 : i === pier - 1 ? -1 : 0, x = b.x0 + (i + 0.5) * w / n + q * cut / 2, a = aw - (q ? cut : 0);
    if (cut && n < 2) break;
    sclArched(s, x, y0, b.z0 - 0.04, 0, -1, a, 3.55, goods, true);
    if (awn) sclAwning(s, x - a / 2 - 0.12, x + a / 2 + 0.12, b.z0 - 0.02, y0 + 3.95, 1.25, stripe);
    else sclLantern(s, b.x0 + i * w / n + 0.3, y0 + 3.1, b.z0 - 0.28, 1, blue);
  }
  s.wall(b.x1, b.z0 - 0.02, b.x0, b.z0 - 0.02, y0 + 4.18, y0 + 4.42, blue, -1, 0, 1, 0, 1);
  // A sign hung out over the pavement.
  const sx = k * 13 % 1 < 0.5 ? b.x0 + 0.25 : b.x1 - 0.25, sg = sclPick(rnd, ["fish", "boat", "jar", "cup"] as const);
  s.box(sx, y0 + 4.72, b.z0 - 0.75, 0.07, 0.07, 1.5, SCL_WOOD); for (const q of [-1, 1]) sclPic(s, sx + q * 0.04, y0 + 3.62, b.z0 - 0.8, q, 0, 1.35, 1.05, sg, true);
  for (const i of [1, 3]) if (d > 8) { const [x, z, nx, nz] = sclSide(b, i, 0, 0.03); sclPic(s, x, y0 + 1.1, z, nx, nz, Math.min(8, d - 2), Math.min(8, d - 2) * 0.26, "sea", true); }
  if (floors === 1) { if (rnd() < 0.5) sclBloom(s, b.x0 + w * rnd(), y1 + SCL_PAR + 0.2, b.z0, 0, -1, 0.9, bloom, rnd); sclTop(s, b, y1, wall, rnd, blue, true); return; }
  const u: Rect = { x0: b.x0 + 0.02, x1: b.x1 - 0.02, z0: b.z1 - up, z1: b.z1 - 0.02 }, h = (floors - 1) * 3.2;
  const y2 = sclCube(s, u, y1, h, wall, roof);
  for (let f = 0; f < floors - 1; f++) for (let i = 0; i < 4; i++) sclWindows(s, u, i, y1 + f * 3.2 + (f ? 0 : 0.1), i % 2 ? 4.4 : 2.9, shut, rnd);
  if (b.z1 - b.z0 - up > 1.5) { if (rnd() < 0.6) sclBloom(s, b.x0 + w * (0.2 + 0.6 * rnd()), y1 + SCL_PAR + 0.1, b.z0, 0, -1, 0.9, bloom, rnd); else for (let x = b.x0 + 1; x < b.x1; x += 2.6) sclPot(s, x, y1, b.z0 + 0.75, 0.32, 0.75, SCL_CLAY, sclPick(rnd, [bloom, SCL_LEAF]), rnd); }
  sclTop(s, u, y2, wall, rnd, blue, true);
}

// ---- the streets ----------------------------------------------------------------------------------
// The streetlight: a white post with a blue foot, a lantern over the road and a basket of flowers at its back.
const sclHash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
function sclLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, c = SCL_BLOOMS[Math.floor(sclHash(DC.cx * 60 + x, DC.cz * 60 + z) * 5)], bx = x - ux * 0.75, bz = z - uz * 0.75, yaw = Math.atan2(-uz, ux);
  s.cyl(x, 4.05, z, 0.11, 7.9, SCL_WHITE, 4); s.cyl(x, 0.75, z, 0.2, 1.3, SCL_BLUES[0], 4);
  s.box((bx + hx) / 2, 7.95, (bz + hz) / 2, L + 0.95, 0.12, 0.12, SCL_BLUES[0], yaw);
  sclLantern(s, hx, 7.3, hz, 1.6);
  s.ico(x - ux * 0.35, 4.9, z - uz * 0.35, 0.5, c, 0.85, x + z);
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
    else if (q === 2) for (let k = 0; k < 3; k++) s.cone(x + (k - 1) * 0.62, 1.25, 1.1, 0.42, 1.5, k % 2 ? 0x9a78d8 : 0x7f5cc8, 5, 0, rnd() * 6);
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
  for (const k of [-1, 1]) { s.box(k * 0.68, CURB_H + 0.45, 0, 0.36, 0.06, 0.36, SCL_BLUES[0]); s.box(k * 0.85, CURB_H + 0.7, 0, 0.05, 0.5, 0.36, SCL_BLUES[0]); }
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
// A dock's wall: painted seas over its shut doors, a tiled sun and lanterns between them (L: its layout; `top`: its roof).
function sclDock(r: Recipe, _g: Batch, s: Batch) {
  const L = r.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), at = (a: number, n: number) => frontPt(side, a, n), [p0, p1] = [at(20, 0), at(20, -1)], nx = p1[0] - p0[0], nz = p1[1] - p0[1], top = r.top as number;
  L.bays.forEach((b, i) => {
    const [x, z] = at(b, L.wall - 0.16); if (!used.includes(i)) sclPic(s, x, P + 0.1, z, nx, nz, Math.min(2.7, dw * 1.7), Math.min(2.7, H - 0.2), i % 2 ? "sun" : "doorBlue", true);
    if (b + 2.3 < L.a1) { const [lx, lz] = at(b + 2.31, L.wall - 0.4); sclLantern(s, lx, P + H + 0.2, lz, 1.4, SCL_BLUES[i % 4]); }
  });
  // (On a dock with a canopy the town's name is on boards along the canopy's edge, and the seas are over it.)
  const row = (n: number, y: number, h: number, w: number, name: number) => { for (let a = L.a0 + w / 2 + 0.5, i = 0; a + w / 2 < L.a1 && (i < 2 || !L.deep); a = L.deep ? 60 - a : a + w + 1.4, i++) { const [x, z] = at(a, n); sclPic(s, x, y, z, nx, nz, w, h, sclHash(L.look * 991, i) < name ? "name" : "sea", true); } };
  const y = P + (r.can ? 5.2 : H + 0.9), h = Math.min(3.3, top - y - 0.5);
  if (h > 1.2) row(L.wall - 0.21, y, h, h * 3.85, r.can ? 0 : 0.3);
  if (r.can) row(L.edge - 0.56, P + 4, 1.4, 6.6, 1);
}
// Painted seas on the walls of a works, a shed or a dock, lit after dark: high over the doors of its front, and from
// 1 m up on the others, where a camera at the kerb sees them. Side `skip` has its own.
function sclMural(s: Batch, t: Trim, skip: number) {
  for (let i = 0; i < 4; i++) {
    const len = i % 2 ? t.z1 - t.z0 : t.x1 - t.x0, h = Math.min(4.2, t.top - 3.7, (len - 1) / 3.85), w = h * 3.85, n = Math.floor((len - 1) / (w + 1.5)) || 1;
    if (i !== skip && h > 1.4) for (let k = 0; k < n; k++) { const [x, z, nx, nz] = sclSide(t, i, (k + 0.5 - n / 2) * len / n, 0.11); sclPic(s, x, i === t.front ? t.top - h - 0.45 : 1, z, nx, nz, w, h, "sea", true); }
  }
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
  building(s, R, b, rnd) { if (R.use === "shop") sclShop(s, R, b, rnd); else sclHouse(s, R, b, rnd); },
  lamp: sclLamp,
  trim: {
    lotBuilding: (r, _g, s, _rnd, t) => { if (r.use === "works") sclMural(s, t, -1); },
    dock: (_r, _g, s, _rnd, t) => sclMural(s, t, t.front), shed: (_r, _g, s, _rnd, t) => sclMural(s, t, -1),
  },
  draws: {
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
    // The lighthouse's two beams, which sweep over the town and the sea.
    { n: 2, beam: true, draw: (b) => moverBeam(b, 420, 1, 11, 0x6a6250), pose(t, i, p) { p.x = -646; p.z = 57; p.y = 89.4; p.yaw = t * 0.42 + i * Math.PI; p.pitch = -Math.PI / 2 - 0.045; } },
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
