// Grand Central's own drawing (docs/long-day-cities.md, "Grand Central"): its arcaded stone buildings under
// copper roofs, its box-clock lamps, its docks dressed as engine sheds, and the clock towers and locomotives
// that stand astride its streets. Every top-level name starts with "gct", "GCT" or "Gct", since the build
// joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityPlan } from "../cityplan.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

// (`R: any`: a recipe's fields are those of GCT_FIELDS in grand-central-look.ts, whose types no file states.)
const GCT_STONE = 0xe6dabb, GCT_SHADE = 0xb9a67e, GCT_COPPER = 0x5f9e8a, GCT_PATINA = 0x7cbca4, GCT_MAROON = 0x7a2430, GCT_GREEN = 0x1f5a44, GCT_GOLD = 0xe0a83a, GCT_CREAM = 0xfff0cc, GCT_AMBER = 0xffc45c, GCT_INK = 0x23282b, GCT_RED = 0xd8402e;
const GCT_GLOW = -6, GCT_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const GCT_CLOTH = [GCT_MAROON, GCT_GREEN];

// ---- walls and pictures -------------------------------------------------------------------------
type GctPt = [number, number, number];
const GCT_T = 1, GCT_B = 2, GCT_E = 4, GCT_K = 8;   // a slab's faces besides its front: top, underside, ends, back
const gctDisc = (n: number, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + (a1 - a0 < 6 ? 1 : 0) }, (_, i) => [Math.cos(a0 + i / n * (a1 - a0)), Math.sin(a0 + i / n * (a1 - a0))]).flat();
const GCT_ROUND = gctDisc(12), GCT_HALF = gctDisc(8, 0, Math.PI);
// Parts of the city's painted cell (src_world/art/panel-metro-grand-central.ts) as [x, y, w, h] in its pixels
// from the top left.
const GCT_PIC = {
  board: [0, 0, 104, 60], poster: [0, 1, 2, 3].map((i) => [104 + i * 38, 0, 38, 60]), car: [0, 60, 160, 40], loco: [160, 60, 96, 40],
  arch: [0, 100, 44, 52], stars: [44, 100, 44, 52], clock: [88, 100, 52, 52], front: [140, 100, 52, 52], bags: [192, 100, 64, 52],
};
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
class GctWall {
  constructor(readonly s: Batch, readonly ax: number, readonly az: number, readonly dx: number, readonly dz: number, readonly len: number) {}
  at(u: number, y: number, o: number): GctPt { return [this.ax + this.dx * u - this.dz * o, y, this.az + this.dz * u + this.dx * o]; }
  // The same stretch seen from behind.
  back() { return new GctWall(this.s, this.ax + this.dx * this.len, this.az + this.dz * this.len, -this.dx, -this.dz, this.len); }
  q(u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) {
    this.s.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), c, tile);
  }
  // A flat that shines in its own colour after dark.
  g(u0: number, u1: number, y0: number, y1: number, o: number, c = GCT_AMBER) { this.q(u0, u1, y0, y1, o, c, GCT_GLOW); }
  // A slab from o0 to o out of the wall: its front, and those of its other faces that can be seen.
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
    const P = this.at.bind(this), s = this.s;
    this.q(u0, u1, y0, y1, o, c, tile);
    if (faces & GCT_T) s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
    if (faces & GCT_B) s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
    if (faces & GCT_E) { s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
    if (faces & GCT_K) s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, -1);
  }
  // A flat shape on a wall, fanned from its first point, each [u, y] from (u0, y0) and times k.
  shape(u0: number, y0: number, k: number, o: number, pts: number[], c: number, tile = GCT_GLOW) {
    const P = (i: number) => this.at(u0 + pts[i] * k, y0 + pts[i + 1] * k, o), face = [-this.dz, 0, this.dx] as const;
    this.s.aux.set(0, 0, tile);
    for (let i = 2; i + 3 < pts.length; i += 2) this.s.tri(...P(0), ...P(i), ...P(i + 2), c, face, true);
    this.s.aux.set(0, 0, -1);
  }
  pic(u0: number, u1: number, y0: number, y1: number, o: number, [x, y, pw, ph]: number[]) {
    const a = this.at(u0, 0, o), b = this.at(u1, 0, o);
    this.s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, panelTile("metro-grand-central", "lit"), (x + 0.5) / 256, (pw - 1) / 256, 1 - (y + ph - 0.5) / 152, (ph - 1) / 152);
  }
  // A picture h tall with its foot at y and its middle at u, in a brass frame.
  hang(u: number, y: number, h: number, o: number, p: number[], rim = 0.08) {
    const w = h * p[2] / p[3] / 2;
    if (rim) this.g(u - w - rim, u + w + rim, y - rim, y + h + rim, o, GCT_GOLD);
    this.pic(u - w, u + w, y, y + h, o + (rim ? 0.025 : 0), p);
  }
  // What one window shows, about 2z wide and 2.35z tall with its foot at y: a lit arch, two travel posters, a
  // clock over a bench of maroon tile, the ceiling of stars, a locomotive's face, luggage under a
  // departure board, the board alone, or a carriage standing at the platform.
  art(u: number, y: number, z: number, k: number, v: number, o: number) {
    const tiles = (h: number) => { this.q(u - z, u + z, y, y + h, o, GCT_CLOTH[v & 1]); this.g(u - z, u + z, y + h - 0.16, y + h - 0.04, o + 0.02, GCT_GOLD); };
    if (k === 0) this.hang(u, y, z * 2.36, o, GCT_PIC.arch, 0);
    else if (k === 1) for (const e of [-1, 1]) this.hang(u + e * z * 0.52, y + z * 0.45, z * 1.45, o, GCT_PIC.poster[(v + (e > 0 ? 1 + (v >> 2) % 3 : 0)) % 4], 0.07);
    else if (k === 2) { tiles(z * 0.5); this.hang(u, y + z * 0.62, z * 1.72, o, GCT_PIC.clock); }
    else if (k === 3) this.hang(u, y, z * 2.36, o, GCT_PIC.stars, 0);
    else if (k === 4) { tiles(z * 0.34); this.hang(u, y + z * 0.44, z * 1.9, o, GCT_PIC.front); }
    else if (k === 5) { this.pic(u - z, u + z, y, y + z * 1.62, o, GCT_PIC.bags); this.g(u - z, u + z, y + z * 1.64, y + z * 1.78, o + 0.03, GCT_GOLD); }
    else if (k === 6) { tiles(z * 0.8); this.hang(u, y + z * 0.96, z * 1.12, o, GCT_PIC.board); }
    else { tiles(z * 0.4); this.hang(u, y + z * 0.56, z * 1.24, o, [v % 3 * 31, 60, 62, 40], 0.07); }
  }
  // A train painted along a wall from u0 to u1, its locomotive at the left end.
  train(u0: number, u1: number, y: number, h: number, o: number) {
    let u = u0 + h * 2.4;
    this.pic(u0, Math.min(u, u1), y, y + h, o, GCT_PIC.loco);
    for (; u < u1 - 0.3; u += h * 4) { const w = Math.min(h * 4, u1 - u); this.pic(u, u + w, y, y + h, o, [0, 60, 40 * w / h, 40]); }
    this.g(u0, u1, y + h, y + h + 0.12, o + 0.02, GCT_GOLD); this.q(u0, u1, y - 0.14, y, o + 0.02, GCT_GOLD);
  }
  // A station canopy along a front: a copper roof falling to a brass lip, under it a fringe of pointed
  // boards in two colours, and a lit underside.
  canopy(spans: [number, number][], v: number, y = CURB_H + 3.62, reach = 1.3) {
    const c = GCT_CLOTH[v & 1], s = this.s;
    for (const [a, b] of spans) {
      if (b - a < 0.8) continue;
      const n = Math.max(1, Math.round((b - a) / 0.62)), w = (b - a) / n;
      s.quad(this.at(a, y, reach), this.at(b, y, reach), this.at(b, y + 0.72, 0), this.at(a, y + 0.72, 0), v % 3 ? GCT_COPPER : GCT_PATINA, -1);
      s.quad(this.at(a, y - 0.2, 0), this.at(b, y - 0.2, 0), this.at(b, y - 0.2, reach - 0.02), this.at(a, y - 0.2, reach - 0.02), 0xf2dcae, GCT_WARM);
      this.g(a, b, y - 0.2, y, reach, GCT_GOLD);
      for (let i = 0; i < n; i++) this.shape(a + (i + 0.5) * w, y - 0.2, w / 2, reach, [-1, 0, -1, -0.5, 0, -1.5, 1, -0.5, 1, 0], i % 2 ? GCT_CREAM : c);
      for (const [u, k] of [[a, -1], [b, 1]]) { const p = [this.at(u, y - 0.2, 0), this.at(u, y - 0.2, reach), this.at(u, y, reach), this.at(u, y + 0.72, 0)], f = [this.dx * k, 0, this.dz * k] as const; s.tri(...p[0], ...p[1], ...p[2], c, f); s.tri(...p[0], ...p[2], ...p[3], c, f); }
    }
  }
  // A blank wall at eye level: a train along it, or lit arches and other pictures between stone piers.
  blank(v: number, top: number) {
    const L = this.len, hi = Math.min(top - 0.4, 5.6);
    if (v % 2 && L > 9) this.train(0.7, L - 0.7, CURB_H + 0.85, 2.5, 0.07);
    const n = Math.max(1, Math.round(L / 5.2));
    if (!(v % 2 && L > 9)) for (let i = 0; i < n; i++) this.art((i + 0.5) * L / n, CURB_H + 0.75, 1.36, GCT_ART_OF[(v * 3 + i) % 12], v + i, 0.07);
    for (let i = 0; i <= n; i++) { if (v % 2 && L > 9 && i % n) continue; this.slab(Math.max(0.05, i * L / n - 0.32), Math.min(L - 0.05, i * L / n + 0.32), CURB_H, hi, 0.2, GCT_STONE, GCT_E | GCT_T); }
    this.slab(0.05, L - 0.05, hi - 0.9, hi - 0.35, 0.24, GCT_CLOTH[v >> 1 & 1], GCT_T | GCT_B); this.g(0.05, L - 0.05, hi - 0.7, hi - 0.55, 0.26, GCT_AMBER);
  }
}
const GCT_ART_OF = [0, 4, 1, 3, 6, 2, 5, 0, 7, 1, 3, 4];   // (the windows' turns along a street)
function gctWall(s: Batch, r: Rect, side: number): GctWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return new GctWall(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
const gctFlat = (s: Batch, r: Rect, y: number, c: number) => s.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], c, -1);
// A copper mansard h high over a wall top, its slopes leaning in by `lean` on the sides in `on` and its other
// sides upright.
function gctMansard(s: Batch, r: Rect, y: number, h: number, lean: number, on: number[], c: number) {
  const k = (i: number) => (on.includes(i) ? lean : 0), t = { x0: r.x0 + k(3), x1: r.x1 - k(1), z0: r.z0 + k(2), z1: r.z1 - k(0) };
  for (let i = 0; i < 4; i++) { const a = gctWall(s, r, i), b = gctWall(s, t, i); s.quad(a.at(0, y, 0), a.at(a.len, y, 0), b.at(b.len, y + h, 0), b.at(0, y + h, 0), c, -1); }
  gctFlat(s, t, y + h, GCT_PATINA);
}
// An arched window standing in a mansard's slope, lit after dark.
function gctDormer(w: GctWall, u: number, y: number, h: number, lean: number, k: number) {
  const z = h * 0.4; w.pic(u - z, u + z, y, y + h, -0.12, k % 4 === 1 ? GCT_PIC.stars : GCT_PIC.arch);
  const P = w.at.bind(w), y1 = y + h;
  w.s.quad(P(u - z - 0.1, y1, 0), P(u + z + 0.1, y1, 0), P(u + z + 0.1, y1 + 0.1, -lean), P(u - z - 0.1, y1 + 0.1, -lean), GCT_GREEN, -1);
  for (const e of [-1, 1]) w.s.tri(...P(u + e * z, y, -0.12), ...P(u + e * z, y1, -0.12), ...P(u + e * z, y1, -lean), GCT_SHADE, [w.dx * e, 0, w.dz * e]);
}
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function gctSpans(u0: number, u1: number, cuts: number[][]) {
  const out: [number, number][] = [];
  let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
const gctOf = (L: number[] = [], side: number, n: number) => { const out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };
const gctClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);
const gctRect = (R: any): Rect => { const [x0, z0, x1, z1] = R.rect; return { x0, z0, x1, z1 }; };

// ---- buildings ----------------------------------------------------------------------------------
// One street front: a maroon or green plinth, stone piers, a window's art in each bay but the doors', and a canopy
// along it all, or 9 m over the middle with `mid`.
function gctFront(s: Batch, R: any, f: number, bay: number, big: number, mid = false) {
  const w = gctWall(s, gctRect(R), f), L = w.len, F = R.f, v = R.v, doors = gctOf(R.d, f, 3), posts = gctOf(R.b, f, 2);
  const n = Math.max(1, Math.round(L / bay)), b = L / n, h = Math.floor(hash2(Math.round(R.at![0] + R.rect[0]), Math.round(R.at![1] + R.rect[1]), f, 0x2c7) * 60), shut = [...doors, ...(mid ? [[L / 2, 1.4]] : [])], z = Math.min(big, b * 0.39);
  for (const [a, e] of gctSpans(0, L, doors.map(([u, q]) => [u, q + 0.35]))) w.slab(a, e, CURB_H, CURB_H + 0.48, 0.09, GCT_CLOTH[v & 1], GCT_T);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * b;
    if (gctClear(u, z + 0.25, shut)) w.art(u, CURB_H + 0.56, z, GCT_ART_OF[(h + i) % 12], v + h + i, 0.06);
    else for (const e of [-1, 1]) if (gctClear(u + e * b * 0.3, 0.62, shut)) { w.hang(u + e * b * 0.3, CURB_H + 0.9, 1.5, 0.06, GCT_PIC.poster[(v + i) % 4], 0.06); break; }
  }
  for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.2, Math.max(0.2, i * b)); if (gctClear(u, 0.6, doors)) w.slab(u - 0.18, u + 0.18, CURB_H, CURB_H + 3.5, 0.2, GCT_STONE, GCT_E); }
  const e0 = F.includes((f + 3) % 4) ? 0.45 : 0.08, e1 = F.includes((f + 1) % 4) ? 0.45 : 0.08;
  w.canopy(gctSpans(mid ? Math.max(e0, L / 2 - 4.6) : e0, mid ? Math.min(L - e1, L / 2 + 4.6) : L - e1, posts.map(([u]) => [u, 0.35])), v + f);
  return { w, L, n, h, posts };
}
// A clock turret on a street corner, its faces over the roof: a stone shaft, four lit dials and a copper cap.
function gctTurret(s: Batch, x: number, z: number, top: number, v: number) {
  const r = { x0: x - 1.35, x1: x + 1.35, z0: z - 1.35, z1: z + 1.35 }, y0 = CURB_H + 4.6, y1 = top + 1.2;
  for (let i = 0; i < 4; i++) {
    const w = gctWall(s, r, i);
    w.q(0, 2.7, y0, y1 + 2.9, 0, GCT_STONE); w.pic(0.1, 2.6, y1 + 0.2, y1 + 2.7, 0.03, GCT_PIC.clock); w.g(0, 2.7, y0 + 0.1, y0 + 0.4, 0.03, GCT_GOLD);
    if (y1 - y0 > 3.4) w.hang(1.35, y0 + 0.7, 2.1, 0.03, GCT_PIC.arch, 0);
    const o = 0.25, P = w.at.bind(w); s.tri(...P(-o, y1 + 2.9, o), ...P(2.7 + o, y1 + 2.9, o), x, y1 + 6.4, z, v % 2 ? GCT_COPPER : GCT_PATINA, [-w.dz, 0.4, w.dx]);
  }
  s.quad([r.x0, y0, r.z0], [r.x1, y0, r.z0], [r.x1, y0, r.z1], [r.x0, y0, r.z1], GCT_SHADE, -1);
  s.box(x, y1 + 6.7, z, 0.16, 1.1, 0.16, GCT_GOLD);
}
function gctShop(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile, floors: floors - 1, floorH: 3.4 }] : [])], R.wall);
  const tall = !R.low;
  if (tall) gctMansard(s, r, top + 0.25, 2.5, 1.3, R.f, GCT_COPPER); else gctFlat(s, r, top, CS.roofs[v % 3]);
  for (const f of R.f) {
    const { w, L, n, h } = gctFront(s, R, f, 3.4, 1.28);
    w.slab(0.01, L - 0.01, top - 0.35, top + 0.25, 0.28, GCT_STONE, GCT_T | GCT_B | GCT_E);
    if (tall) for (let i = 0; i < n; i += 2) gctDormer(w, (i + (n % 2 ? 0.5 : 1)) * L / n, top + 0.45, 1.55, 1.1, h + i);
    if (tall && R.f.includes((f + 1) % 4)) { const [x, , z] = w.at(L - 0.9, 0, -0.9); gctTurret(s, x, z, top, v); }
  }
}
function gctRow(R: any, _g: Batch, s: Batch) {
  const side = R.side, r = frontRect(side, R.a0, R.a1, R.n0, R.n0 + 10), f = FACE_OF[side], floors = R.floors, v = R.v, c = GCT_CLOTH[v & 1];
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile, floors, floorH: 3.1 }], R.wall, f, FACADE.DOOR);
  gctMansard(s, r, top + 0.15, 2.2, 1.2, [f, (f + 2) % 4], v % 3 ? GCT_COPPER : GCT_PATINA);
  const w = gctWall(s, r, f), L = w.len, bays = Math.max(1, Math.round(L / 3.4)), dc = Math.floor(bays / 2), door = (dc + 0.5) / bays * L;
  w.slab(0.01, L - 0.01, top - 0.25, top + 0.15, 0.22, GCT_STONE, GCT_T | GCT_B);
  gctDormer(w, L / 2, top + 0.3, 1.5, 1.05, v);
  // The door stands in stone between two lamps of brass, under a little canopy with its own fringe.
  for (const e of [-1, 1]) { w.slab(door + e * 1.02 - 0.16, door + e * 1.02 + 0.16, CURB_H, CURB_H + 2.95, 0.16, GCT_STONE, GCT_E); w.g(door + e * 1.02 - 0.1, door + e * 1.02 + 0.1, CURB_H + 1.7, CURB_H + 2.3, 0.2); }
  w.canopy([[door - 1.35, door + 1.35]], v, CURB_H + 3.3, 0.95);
  for (let i = 0; i < bays; i++) if (i !== dc) {
    const u = (i + 0.5) / bays * L, k = GCT_ART_OF[(v * 5 + i) % 12];
    w.art(u, CURB_H + 0.5, Math.min(1.05, L / bays * 0.4), k, v + i, 0.06);
    if (floors > 1) w.slab(u - 1.05, u + 1.05, CURB_H + 3.12, CURB_H + 3.3, 0.14, c, GCT_T);
  }
  // A gable end that a cross street looks at has its own pictures.
  for (const e of (R.e ?? []) as number[]) gctWall(s, r, e).blank(v + e, top);
}
function gctCourt(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile, floors: floors - 1, floorH: 3.2 }], R.wall, R.side, FACADE.DOOR);
  gctMansard(s, r, top + 0.25, 3.2, 1.7, R.f, GCT_COPPER);
  for (const f of R.f) {
    const { w, L, n, h } = gctFront(s, R, f, 4.2, 1.28, true);
    w.slab(0.01, L - 0.01, top - 0.4, top + 0.25, 0.3, GCT_STONE, GCT_T | GCT_B | GCT_E);
    for (let i = 0; i < n; i += 2) if (Math.abs((i + 0.5) * L / n - L / 2) > 2.8) gctDormer(w, (i + 0.5) * L / n, top + 0.5, 1.9, 1.3, h + i);
    // A clock in a stone gable over the middle.
    w.slab(L / 2 - 2.1, L / 2 + 2.1, top - 0.4, top + 3.2, 0.34, GCT_STONE, GCT_E | GCT_K, -1, -1.6); w.shape(L / 2, top + 3.2, 1, 0.34, [-2.1, 0, 2.1, 0, 0, 1.5], GCT_STONE, -1); w.shape(L / 2, top + 3.2, 1, 0.3, [-2.5, -0.1, 2.5, -0.1, 0, 1.8], GCT_COPPER, -1);
    w.back().shape(L / 2, top + 3.2, 1, 0.3, [-2.5, -0.1, 2.5, -0.1, 0, 1.8], GCT_COPPER, -1);
    w.hang(L / 2, top + 0.1, 2.9, 0.37, GCT_PIC.clock, 0);
  }
}
function gctTower(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), v = R.v, F = R.f, floors = R.floors;
  const pod = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.ground, floors: 1, floorH: 5 }, { tile: R.podTile, floors: R.pod - 1, floorH: 3.6 }], R.wall);
  for (const f of F) {
    const { w, L, n, h, posts } = gctFront(s, R, f, 4.6, 1.34), y = CURB_H + 4.9, hh = Math.min(6.4, pod - y - 0.8), z = Math.min(hh * 0.42, L / n * 0.42);
    // Tall arches over the canopy, some lit and some full of stars.
    if (hh > 2.4) for (let i = 0; i < n; i++) if (gctClear((i + 0.5) * L / n, z + 0.3, posts)) w.hang((i + 0.5) * L / n, y, z / 0.423, 0.08, (h + i) % 3 ? GCT_PIC.arch : GCT_PIC.stars, 0);
    w.slab(0.01, L - 0.01, pod - 0.5, pod + 0.5, 0.3, GCT_STONE, GCT_T | GCT_B | GCT_E | GCT_K, -1, -0.2); w.g(0.1, L - 0.1, pod - 0.15, pod + 0.1, 0.33, GCT_GOLD);
  }
  gctFlat(s, r, pod, CS.roofs[v % 3]);
  if (floors === undefined) return;
  let q = r, top = pod;
  for (const [i, n] of [[R.inset, floors], ...(R.crown !== undefined ? [[2.5, R.crown]] : [])]) {
    q = { x0: q.x0 + i, z0: q.z0 + i, x1: q.x1 - i, z1: q.z1 - i }; top = facadeBox(s, q.x0, q.z0, q.x1, q.z1, top, [{ tile: R.tile, floors: n, floorH: 3.6 }], R.towerWall);
    gctFlat(s, q, top, GCT_COPPER);
    for (let k = 0; k < 4; k++) { const w = gctWall(s, q, k); w.slab(0, w.len, top - 0.9, top + 0.1, 0.35, GCT_STONE, GCT_T | GCT_B); }
  }
  // The head: a copper roof with a lantern on it, and a clock on each street side under its eaves.
  const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, h = Math.min(q.x1 - q.x0, q.z1 - q.z0) * (0.5 + v % 3 * 0.14), y1 = top + h;
  for (let k = 0; k < 4; k++) { const w = gctWall(s, q, k), a = w.at(-0.2, top + 0.1, 0.2), b = w.at(w.len + 0.2, top + 0.1, 0.2); s.tri(...a, ...b, cx, y1, cz, v % 2 ? GCT_COPPER : GCT_PATINA, [-w.dz, 0.5, w.dx]); }
  s.aux.set(0, 0, GCT_GLOW); s.box(cx, y1 + 0.3, cz, 1.5, 2.2, 1.5, GCT_AMBER); s.aux.set(0, 0, -1); s.cone(cx, y1 + 2.5, cz, 1.4, 2.2, GCT_GREEN, 4, 0, Math.PI / 4);
  for (const f of F) { const w = gctWall(s, q, f), d = Math.min(5, w.len - 1.5); w.slab(w.len / 2 - d / 2 - 0.3, w.len / 2 + d / 2 + 0.3, top - d - 1.1, top - 0.5, 0.36, GCT_STONE, GCT_T | GCT_B | GCT_E); w.hang(w.len / 2, top - d - 0.8, d, 0.39, GCT_PIC.clock, 0); }
}

// ---- docks and works ----------------------------------------------------------------------------
// A dock is an engine shed: a locomotive, a carriage or an arch in each door, and tracks out across the yard.
const GCT_DOORS = [4, 0, 2, 3, 4, 6, 5, 1];
function gctDock(R: any, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = gctWall(s, W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const track = (a: number, n0: number, n1: number) => {
    const at = (da: number, n: number, y: number) => { const [x, z] = frontPt(side, a + da, n); return [x, y, z]; }, flat = (d0: number, d1: number, m0: number, m1: number, y: number, c: number) => { const q = [at(d0, m0, y), at(d1, m0, y), at(d1, m1, y), at(d0, m1, y)]; for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) g.tri(q[i][0], y, q[i][2], q[j][0], y, q[j][2], q[k][0], y, q[k][2], c); };
    for (let n = n0 + 0.4; n < n1 - 0.4; n += 1.35) flat(-1.2, 1.2, n, n + 0.5, 0.046, 0x6b4a34);
    for (const k of [-0.72, 0.72]) flat(k - 0.09, k + 0.09, n0, n1, 0.066, 0xc2c6c8);
  };
  L.bays.forEach((b, i) => {
    if (i % 2 === v % 2 || used.includes(i)) track(b, 1.2, L.edge - 0.1);
    // (docksite.ts buildDockSite leaves some doors part open, by this same number.)
    if (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    // (A used door's picture lies under the dark that covers the door from the floor up as it rises, 14 cm out: dockfx.ts.)
    const u = U(b), o = used.includes(i) ? 0.108 : 0.122, y0 = P + 0.08, z = Math.min(dw * 0.96, (H - 0.2) / 2.4);
    w.q(u - dw + 0.03, u + dw - 0.03, P + 0.03, P + H - 0.04, o - 0.004, GCT_CLOTH[(v + i) & 1]);
    w.art(u, y0 + (H - z * 2.36) / 2 - 0.05, z, GCT_DOORS[(v + i) % 8], v + i, o);
  });
  // The platform's face in cream and maroon tile, a departure board and a run of amber over the doors.
  const face = gctWall(s, frontRect(side, L.a0, L.a1, L.edge, L.wall), f), y1 = P + H + 1.15;
  face.g(0.05, face.len - 0.05, 0.16, 0.5, 0.03, GCT_MAROON); face.g(0.05, face.len - 0.05, 0.6, 0.78, 0.03, GCT_GOLD);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  if (t.top > y1 + 1.6) for (const [a, b] of gctSpans(0.1, w.len - 0.1, cut)) {
    if (b - a > 5) { w.train(a + 0.1, b - 0.1, y1, Math.min(1.6, t.top - y1 - 0.3), 0.1); } else { w.slab(a, b, y1, y1 + 0.5, 0.2, GCT_CLOTH[v & 1], GCT_T | GCT_B); w.g(a, b, y1 + 0.16, y1 + 0.34, 0.22); }
  }
  if (L.deep || t.top < 12) gctGable(w, w.len * 0.3, t.top, v);
  for (const k of [1, 2, 3]) gctWall(s, W, (f + k) % 4).blank(v + k, t.top);
}
// An arched gable with a clock in it, standing on a works' parapet.
function gctGable(w: GctWall, u: number, top: number, v: number) {
  const y = top + 0.3;
  for (const [q, m, o] of [[w, u, 0.2], [w.back(), w.len - u, 0.4]] as const) { q.shape(m, y, 3, o, [-1, 0, 1, 0, 0.95, 0.5, 0.6, 1, 0, 1.2, -0.6, 1, -0.95, 0.5], GCT_CLOTH[v & 1], -1); q.q(m - 3.2, m + 3.2, top - 0.3, y + 0.15, o + 0.03, GCT_STONE); q.hang(m, y + 0.35, 2.7, o + 0.03, GCT_PIC.clock, 0); }
}
function gctWorks(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const r = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, v = Math.floor(t.top * 100);
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) gctWall(s, r, i).blank(v + i, t.top);
  const w = gctWall(s, r, R.yardSide);
  gctGable(w, w.len / 2, t.top, v);
}

// ---- streets ------------------------------------------------------------------------------------
function gctGlobe(s: Batch, x: number, y: number, z: number, r: number) {
  const K = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, GCT_WARM);
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * r * 1.1, z, 0xfff0c8, [ax + bx, k * 0.6 * r, az + bz], true); }
  s.aux.set(0, 0, -1);
}
// A clock in a box, w across, with a dial on each of its four sides and a copper cap.
function gctBoxClock(s: Batch, x: number, y: number, z: number, w: number) {
  const h = w / 2, r = { x0: x - h, x1: x + h, z0: z - h, z1: z + h };
  for (let i = 0; i < 4; i++) { const q = gctWall(s, r, i); q.pic(0, w, y - h, y + h, 0, GCT_PIC.clock); s.tri(...q.at(-0.1, y + h, 0.1), ...q.at(w + 0.1, y + h, 0.1), x, y + h + w * 0.6, z, GCT_COPPER, [-q.dz, 0.6, q.dx]); }
  s.quad([r.x0, y - h, r.z0], [r.x1, y - h, r.z0], [r.x1, y - h, r.z1], [r.x0, y - h, r.z1], GCT_GREEN, -1);
}
// The streetlight: a green post with a box clock on it between two globes.
function gctLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  pavementObstacle(x, z, 0.23);
  const d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d;
  s.tubeSeg(x, CURB_H + 0.4, z, 0.22, 0.8, GCT_GOLD, 5); s.tubeSeg(x, 2.9, z, 0.1, 5, GCT_GREEN, 5);
  gctBoxClock(s, x, 5.75, z, 1.12);
  s.boxR(x, 5.12, z, 2.3, 0.1, 0.1, GCT_GREEN, 0, Math.atan2(-nx, -nz), 0);
  for (const k of [-1, 1]) gctGlobe(s, x - nz * k * 1.1, 5.5, z + nx * k * 1.1, 0.36);
}
// A clock face laid in the middle of a junction, inside the crossings and clear of every painted line.
function gctDial(R: any, g: Batch) {
  const n = 16, c = [[0x6d2a32, 0xcdbf9a], [0x2b5a48, 0xcdbf9a], [0x2f3a3c, 0xc9ab62]][R.v % 3], P = (a: number, r: number) => [Math.sin(a) * r, -Math.cos(a) * r];
  for (let i = 0; i < n; i++) for (const [r, y, q] of [[4.3, 0.02, c[0]], [3.6, 0.038, c[1]]] as const) { const [ax, az] = P(i / n * 2 * Math.PI, r), [bx, bz] = P((i + 1) / n * 2 * Math.PI, r); g.tri(0, y, 0, ax, y, az, bx, y, bz, q); }
  const hand = (a: number, r0: number, r1: number, w: number, y: number, q: number) => { const [ux, uz] = P(a, 1), p = (r: number, e: number) => [ux * r - uz * e, y, uz * r + ux * e]; const [A, B, C, D] = [p(r0, -w), p(r1, -w), p(r1, w), p(r0, w)]; g.tri(A[0], y, A[2], B[0], y, B[2], C[0], y, C[2], q); g.tri(A[0], y, A[2], C[0], y, C[2], D[0], y, D[2], q); };
  for (let i = 0; i < 12; i++) hand(i * Math.PI / 6, i % 3 ? 2.9 : 2.5, 3.35, i % 3 ? 0.1 : 0.2, 0.056, GCT_INK);
  hand(-1.05, -0.5, 1.7, 0.2, 0.056, GCT_INK); hand(1.05, -0.6, 2.6, 0.13, 0.074, c[0]);
}

// Railway things left standing on open ground: a trolley of trunks, a little shunting engine, a buffer stop, a
// semaphore, a station's name board and a clock on a post. Each faces local -z and +z alike.
function gctProp(R: any, _g: Batch, s: Batch) {
  const Y = CURB_H - 0.05, k = R.v % 6, w = new GctWall(s, -1.6, 0, 1, 0, 3.2), both = [new GctWall(s, 1.6, -0.1, -1, 0, 3.2), new GctWall(s, -1.6, 0.1, 1, 0, 3.2)];
  if (k === 0) {
    s.box(0, Y + 0.55, 0, 3.4, 0.16, 1.4, GCT_GREEN); for (const x of [-1.1, 1.1]) for (const z of [-0.62, 0.62]) s.cyl(x, Y + 0.32, z, 0.32, 0.14, GCT_RED, 8, Math.PI / 2);
    for (const [x, y, z, a, h, d, c] of [[-0.8, 0.63, 0, 1.7, 0.85, 1.1, GCT_MAROON], [0.9, 0.63, 0, 1.3, 1.15, 1, 0xc8792c], [-0.7, 1.48, 0, 1.3, 0.65, 0.9, 0x2c8fb0], [0.75, 1.78, 0, 0.9, 0.5, 0.8, GCT_CREAM]]) { s.box(x, Y + y + h / 2, z, a, h, d, c); for (const e of [-0.28, 0.28]) s.box(x + e * a, Y + y + h / 2, z, 0.12, h + 0.04, d + 0.04, GCT_GOLD); }
  } else if (k === 1) gctToy(s, 0, Y, 0, 1);
  else if (k === 2) {
    for (const z of [-0.7, 0.7]) { s.box(0, Y + 0.16, z, 4.4, 0.14, 0.12, 0xb4babd); s.boxR(0.75, Y + 0.8, z, 0.2, 1.7, 0.2, GCT_INK, 0, 0, 0.6); s.box(0.1, Y + 0.75, z, 0.2, 1.3, 0.2, GCT_INK); }
    for (let i = -2; i <= 2; i++) s.box(i, Y + 0.06, 0, 0.35, 0.12, 2.2, 0x6b4a34); s.box(0, Y + 1.35, 0, 0.3, 0.5, 2.6, GCT_RED);
    s.aux.set(0, 0, GCT_GLOW); for (const z of [-0.8, 0.8]) s.box(0, Y + 1.35, z, 0.36, 0.34, 0.5, GCT_CREAM); s.box(0, Y + 1.85, 0, 0.5, 0.5, 0.5, GCT_RED); s.aux.set(0, 0, -1);
  } else if (k === 3) {
    s.box(0, Y + 3, 0, 0.26, 6, 0.26, GCT_CREAM); s.box(0, Y + 0.3, 0, 0.9, 0.6, 0.9, GCT_GREEN); s.cone(0, Y + 6.3, 0, 0.25, 0.6, GCT_RED, 4);
    s.aux.set(0, 0, GCT_GLOW); for (const [y, a, c] of [[5.1, 0.5, GCT_RED], [3.6, 0, GCT_GOLD]] as const) { s.boxR(Math.cos(a) * 0.95, Y + y + Math.sin(a) * 0.95, 0.2, 1.9, 0.5, 0.08, c, 0, 0, a); s.boxR(Math.cos(a) * 1.5, Y + y + Math.sin(a) * 1.5, 0.2, 0.22, 0.52, 0.1, GCT_CREAM, 0, 0, a); } s.aux.set(0, 0, -1);
  } else if (k === 4) { for (const x of [-1.5, 1.5]) s.box(x, Y + 1.4, 0, 0.18, 2.8, 0.18, GCT_GREEN); for (const q of both) q.hang(1.6, Y + 0.95, 1.66, 0, GCT_PIC.board); w.slab(0, 3.2, Y + 2.8, Y + 2.95, 0.2, GCT_COPPER, GCT_T | GCT_B | GCT_E | GCT_K, -1, -0.2); }
  else { s.box(0, Y + 0.4, 0, 0.8, 0.8, 0.8, GCT_GREEN); s.tubeSeg(0, Y + 1.5, 0, 0.14, 1.8, GCT_GREEN, 6); gctBoxClock(s, 0, Y + 3.2, 0, 1.7); }
}
// A toy locomotive about 3.4 m long at k 1, its nose along +x and the rail's top at y.
function gctToy(b: Batch, x: number, y: number, z: number, k: number) {
  const box = (u: number, v: number, w: number, h: number, d: number, c: number) => b.box(x + u * k, y + v * k, z, w * k, h * k, d * k, c);
  box(0, 0.55, 3.3, 0.22, 1.1, GCT_RED); b.cyl(x + 0.55 * k, y + 1.15 * k, z, 0.5 * k, 2 * k, GCT_GREEN, 8, 0, Math.PI / 2); box(-1, 1.35, 1.1, 1.4, 1.2, GCT_MAROON); box(-1, 2.12, 1.4, 0.16, 1.4, GCT_INK);
  b.cyl(x + 1.2 * k, y + 1.95 * k, z, 0.2 * k, 0.8 * k, GCT_INK, 6); b.cyl(x + 1.2 * k, y + 2.35 * k, z, 0.3 * k, 0.16 * k, GCT_GOLD, 6); b.ico(x + 0.35 * k, y + 1.7 * k, z, 0.28 * k, GCT_GOLD);
  for (const u of [-1, 0, 1]) for (const e of [-1, 1]) b.cyl(x + u * k, y + 0.42 * k, z + e * 0.58 * k, 0.42 * k, 0.14 * k, GCT_RED, 8, Math.PI / 2);
  b.aux.set(0, 0, GCT_GLOW); b.box(x + 1.58 * k, y + 1.2 * k, z, 0.12 * k, 0.5 * k, 0.5 * k, GCT_CREAM); b.box(x - 1 * k, y + 1.55 * k, z, 0.6 * k, 0.6 * k, 1.24 * k, GCT_AMBER); b.aux.set(0, 0, -1);
}
// On a garage's roof: pictures on the stair tower either side of its door and a clock over it.
function gctGarage(R: any, _g: Batch, s: Batch) {
  const w = gctWall(s, frontRect(R.side, 29.5, 35.5, 40.2, 41.97), FACE_OF[R.side]), Y = GARAGE_H, v = R.v;
  for (const k of [-1, 1]) w.art(3 + k * 1.85, Y + 0.25, 1.05, GCT_ART_OF[(v + k + 12) % 12], v + k + 1, 0.05);
  gctBoxClock(s, ...((p) => [p[0], Y + 5.4, p[2]] as GctPt)(w.at(3, 0, -0.9)), 3);
}

// ---- over the streets ---------------------------------------------------------------------------
const GCT_GATE_Y = 15.6, GCT_RING = 7.1, GCT_RAIL = GCT_GATE_Y + 1.35;
// What stands on the pavements under a gate: a column's foot each side, with a picture on each face.
function gctGate(R: any, _g: Batch, s: Batch) {
  const half = R.half, v = R.v;
  for (const z of [-half, half]) {
    pavementObstacle(0, z, 0.75);
    s.box(0, 0.4, z, 1.5, 0.8, 1.5, GCT_GREEN); s.box(0, 2.1, z, 1.28, 2.6, 1.28, GCT_STONE); s.box(0, 3.55, z, 1.5, 0.3, 1.5, GCT_COPPER);
    for (let i = 0; i < 4; i++) gctWall(s, { x0: -0.64, x1: 0.64, z0: z - 0.64, z1: z + 0.64 }, i).hang(0.64, 1.15, 1.8, 0.03, GCT_PIC.poster[(v + i) % 4], 0.04);
  }
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
}
// The rest of it, over the roofs, is a landmark, which no tile holds: a tile with a piece 20 m up would be
// drawn behind every roof between. `lit` draws only what shines, a little proud.
function gctOver(b: Batch, R: any, lit: boolean) {
  const half = R.half, Y = GCT_GATE_Y, e = lit ? 0.1 : 0;
  if (!lit) for (const z of [-half, half]) { b.box(0, Y / 2 + 1.85, z, 1, Y - 3.7, 1, GCT_STONE); b.box(0, Y - 0.6, z * 0.93, 1.7, 1.2, 2, GCT_SHADE); }
  if (R.kind) {
    // A riveted deck with a lit edge, where the locomotive stands.
    if (!lit) { b.box(0, Y + 0.5, 0, 4, 1, half * 2 + 3, GCT_GREEN); for (const x of [-0.72, 0.72]) b.box(x, Y + 1.08, 0, 0.16, 0.16, half * 2 + 3, 0xb4babd); }
    for (const k of [-1, 1]) { const w = new GctWall(b, 0, k * (half + 1.5), 0, -k, half * 2 + 3); for (let i = 0; i < 8; i++) w.shape((i + 0.5) * w.len / 8, Y + 0.12, 0.72, 2.04 + e, GCT_HALF, i % 2 ? GCT_AMBER : 0xffe2a0, -1); }
    return;
  }
  const ring = gctDisc(16), P = (i: number, r: number, y: number): GctPt => [ring[i % 16 * 2] * r, y, ring[i % 16 * 2 + 1] * r], R1 = 8.3;
  for (let i = 0; i < 16; i++) {
    if (!lit) { b.tri(...P(i, R1, Y), ...P(i + 1, R1, Y), 0, Y, 0, GCT_SHADE, [0, -1, 0]); b.tri(...P(i, R1, Y + 1.2), ...P(i + 1, R1, Y + 1.2), 0, Y + 1.2, 0, GCT_COPPER); }
    b.quad(P(i + 1, R1 + e, Y), P(i, R1 + e, Y), P(i, R1 + e, Y + 1.2), P(i + 1, R1 + e, Y + 1.2), lit ? (i % 2 ? GCT_AMBER : 0x8a3038) : i % 2 ? GCT_STONE : GCT_MAROON, -1);
  }
  const T = { x0: -3.7, x1: 3.7, z0: -3.7, z1: 3.7 }, top = Y + 17;
  for (let i = 0; i < 4; i++) {
    const w = gctWall(b, T, i);
    if (!lit) { w.q(0, 7.4, Y + 1.2, top, 0, GCT_STONE); for (const y of [Y + 9.2, top - 0.5]) w.slab(-0.3, 7.7, y, y + 0.5, 0.35, GCT_SHADE, GCT_T | GCT_B); b.tri(...w.at(-0.5, top, 0.5), ...w.at(7.9, top, 0.5), 0, top + 9, 0, GCT_COPPER, [-w.dz, 0.5, w.dx]); w.shape(3.7, top - 3.7, 3.3, 0.06, GCT_ROUND, GCT_MAROON, -1); }
    w.shape(3.7, top - 3.7, 2.85, 0.1 + e, GCT_ROUND, GCT_CREAM, -1);
    for (const [a, r, t] of [[-1.05, 1.5, 0.24], [1.05, 2.3, 0.16]]) { const u = Math.sin(a), c = Math.cos(a); w.shape(3.7, top - 3.7, 1, 0.15 + e, [-c * t, u * t, c * t, -u * t, u * r + c * t, c * r - u * t, u * r - c * t, c * r + u * t], GCT_INK, -1); }
    for (let k = 0; k < 12; k += 3) { const a = k * Math.PI / 6; w.q(3.7 + Math.sin(a) * 2.35 - 0.2, 3.7 + Math.sin(a) * 2.35 + 0.2, top - 3.9 + Math.cos(a) * 2.35, top - 3.5 + Math.cos(a) * 2.35, 0.15 + e, GCT_INK); }
    for (const u of [1.9, 5.5]) { w.q(u - 1.1, u + 1.1, Y + 1.9, Y + 6.4, 0.08 + e, GCT_AMBER); w.shape(u, Y + 6.4, 1.1, 0.08 + e, GCT_HALF, GCT_AMBER, -1); w.q(u - 0.1, u + 0.1, Y + 1.9, Y + 7.4, 0.12 + e, GCT_INK); w.q(u - 1.1, u + 1.1, Y + 4, Y + 4.2, 0.12 + e, GCT_INK); }
  }
  if (lit) b.box(0, top + 8.6, 0, 0.9, 1.4, 0.9, GCT_CREAM); else b.box(0, top + 9.6, 0, 0.2, 3, 0.2, GCT_GOLD);
}
// The big locomotive, 14 m from its lamp to its tender's end, side on to the street, its nose along +x and the rail's top at 0.
function gctLoco(b: Batch) {
  b.box(-0.6, 1.35, 0, 13.4, 0.4, 2.2, GCT_RED); b.cyl(2.4, 2.85, 0, 1.2, 6.6, GCT_GREEN, 10, 0, Math.PI / 2); b.cyl(5.9, 2.85, 0, 1.26, 0.8, GCT_INK, 10, 0, Math.PI / 2);
  for (const x of [0.4, 2.4, 4.4]) b.cyl(x, 2.85, 0, 1.25, 0.18, GCT_GOLD, 10, 0, Math.PI / 2);
  b.cyl(5.5, 4.6, 0, 0.36, 1.6, GCT_INK, 8); b.cyl(5.5, 5.4, 0, 0.56, 0.3, GCT_GOLD, 8); b.ico(3.4, 4.1, 0, 0.6, GCT_GOLD); b.ico(1.4, 4.1, 0, 0.5, GCT_GOLD);
  b.box(-2, 3, 0, 2.4, 3, 2.5, GCT_MAROON); b.box(-2.1, 4.65, 0, 3.1, 0.3, 2.9, GCT_INK); b.box(-5.3, 2.5, 0, 3.6, 2, 2.4, GCT_GREEN); b.box(-5.3, 3.6, 0, 3.2, 0.5, 2, GCT_INK); b.boxR(6.4, 0.9, 0, 0.9, 1, 2.2, GCT_RED, 0, 0, 0.5);
  for (const x of [-6.3, -4.4]) for (const k of [-1, 1]) b.cyl(x, 0.6, k * 1.05, 0.6, 0.2, GCT_RED, 8, Math.PI / 2);
  b.aux.set(0, 0, GCT_GLOW); b.box(-2, 3.5, 0, 1.4, 1.1, 2.56, GCT_AMBER); b.cyl(6.45, 2.9, 0, 0.5, 0.4, GCT_CREAM, 8, 0, Math.PI / 2); b.box(-5.3, 2.5, 0, 2.6, 0.5, 2.46, GCT_GOLD); b.aux.set(0, 0, -1);
}
// One of its driving wheels with its spokes, turning about z.
function gctWheel(b: Batch) {
  for (const k of [-1, 1]) {
    const w = new GctWall(b, -k, 0, k, 0, 2);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, c = (i + 1) * Math.PI / 6, p = (q: number, r: number) => [Math.cos(q) * r, Math.sin(q) * r]; w.shape(1, 0, 1, 1.28, [...p(a, 1), ...p(c, 1), ...p(c, 0.74), ...p(a, 0.74)], GCT_RED); if (i % 2) w.shape(1, 0, 1, 1.27, [...p(a - 0.16, 0.78), ...p(a + 0.16, 0.78), 0, 0], GCT_GOLD); }
  }
}
// A carriage of the trains that run round the clock towers.
function gctCoach(b: Batch) {
  b.box(0, 0.5, 0, 2.5, 0.2, 1, GCT_INK); b.box(0, 1.15, 0, 2.5, 1.15, 1.15, GCT_MAROON); b.box(0, 1.8, 0, 2.6, 0.2, 1.25, GCT_PATINA);
  b.aux.set(0, 0, GCT_GLOW); b.box(0, 1.35, 0, 2.1, 0.5, 1.2, GCT_AMBER); b.aux.set(0, 0, -1); for (const x of [-0.8, 0.8]) b.box(x, 0.3, 0, 0.6, 0.5, 1.1, GCT_GOLD);
}

function* gctListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
const gctSway = (t: number, i: number) => Math.sin(t * 0.35 + i * 1.9) * 1.3;   // (m along its bridge that a locomotive has rolled)
export const GCT_DRESS: CityDress = {
  draws: { gctRow, gctShop, gctCourt, gctTower, gctDial, gctProp, gctGate, gctGarage },
  trim: { dock: gctDock, warehouse: gctWorks },
  lamp: gctLamp,
  markReach: 1400,
  marks: (plan) => [...gctListed(plan, "gctGate")].map((r, i) => ({ name: `${r.kind ? "loco" : "clock"} ${i}`, at: r.at!, draw: (b) => gctOver(b, r, false), lights: (b) => gctOver(b, r, true) })),
  movers: (plan) => {
    const G = [...gctListed(plan, "gctGate")], C = G.filter((r) => !r.kind), B = G.filter((r) => r.kind), CARS = 4;
    const round = (t: number, i: number, car: number, p: { x: number; y: number; z: number; yaw: number }) => { const [x, z] = C[i].at!, a = t * 0.42 + i * 1.3 - car * 0.42; p.x = x + Math.cos(a) * GCT_RING; p.z = z - Math.sin(a) * GCT_RING; p.y = GCT_RAIL - 0.12; p.yaw = a + Math.PI / 2; };
    const roll = (t: number, i: number, p: { x: number; y: number; z: number; yaw: number }, u: number, y: number) => { const [x, z, rot] = B[i].at!, d = gctSway(t, i) + u; p.x = x + Math.sin(rot) * d; p.z = z + Math.cos(rot) * d; p.y = GCT_GATE_Y + 1.16 + y; p.yaw = rot - Math.PI / 2; };
    return [
      { n: C.length, reach: 320, draw: (b) => gctToy(b, 0, 0, 0, 0.9), pose(t, i, p) { round(t, i, 0, p); } },
      { n: C.length * (CARS - 1), reach: 320, draw: gctCoach, pose(t, i, p) { round(t, Math.floor(i / (CARS - 1)), 1 + i % (CARS - 1), p); } },
      { n: B.length, reach: 400, draw: gctLoco, pose(t, i, p) { roll(t, i, p, 0.4, 0); } },
      { n: B.length * 3, reach: 260, draw: gctWheel, pose(t, i, p) { const j = Math.floor(i / 3); roll(t, j, p, 0.4 + [0.6, 2.7, 4.8][i % 3], 1); p.pitch = -gctSway(t, j); } },
    ];
  },
  smoke: (plan) => [...gctListed(plan, "gctGate")].filter((r) => r.kind).map((r) => { const [x, z, rot] = r.at!; return { x: x + Math.sin(rot) * 5.9, y: GCT_GATE_Y + 7, z: z + Math.cos(rot) * 5.9, size: 0.8, c: 0xeef0ee, kind: "steam" as const }; }),
  // Blue hills behind a stone viaduct that runs all the way round, and a great station with a clock at the end
  // of both sets of streets: nothing in the backdrop moves as the truck does, so every street looks down to one.
  backdrop(b, B) {
    B.ridge(34, 78, 0x6f88a6, B.R + 250, 60);
    const face = (to: Batch, ang: number, d: number, u0: number, u1: number, y0: number, y1: number, c: number, c1 = c) => { const [x, z] = B.at(ang, B.R - d), cs = Math.cos(ang), sn = Math.sin(ang), P = (u: number, y: number): GctPt => [x - sn * u, y, z + cs * u]; to.fade(P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), c, c1); };
    // A flat shape, by its points about (u, y), each k times as large.
    const shape = (to: Batch, ang: number, d: number, u: number, y: number, k: number, pts: number[], c: number) => { const [x, z] = B.at(ang, B.R - d), cs = Math.cos(ang), sn = Math.sin(ang), P = (i: number): GctPt => [x - sn * (u + pts[i] * k), y + pts[i + 1] * k, z + cs * (u + pts[i] * k)]; for (let i = 2; i + 3 < pts.length; i += 2) to.tri(...P(0), ...P(i), ...P(i + 2), c, [-cs, 0, -sn]); };
    const N = 72, stone = B.haze(0xd2c09a, 0.3), W = 2 * Math.PI * B.R / N;
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) / N * Math.PI * 2, near = Math.abs(((a / (Math.PI / 2)) % 1 + 1.5) % 1 - 0.5) < 0.06;
      if (near) continue;
      face(b, a, 0, -W / 2, W / 2, 30, 40, stone); face(b, a, 0, -W / 2, -W / 2 + 12, 0, 30, stone); shape(b, a, 1, -W / 2 + 6, 18, 12, [-0.5, 1, 1.5, 1, 0.5, 0.3, 0.5, 0], stone); shape(b, a, 1, W / 2 + 6, 18, 12, [0.5, 1, -1.5, 1, -0.5, 0.3, -0.5, 0], stone);
      if (i % 9 < 5) { face(b, a, 3, -W / 2, W / 2 - 3, 41, 52, B.haze(i % 9 ? GCT_MAROON : GCT_GREEN, 0.15)); face(B.glow, a, 5, -W / 2 + 4, W / 2 - 8, 45, 49, 0xe8b04c); }
      face(B.glow, a, 4, -W / 2 + 14, W / 2 - 2, 2, 24, 0x7a5426, 0x2a2420);
    }
    for (let q = 0; q < 4; q++) {
      const a = q * Math.PI / 2 + 0.004, S = B.haze(0xe6dabb, 0.08), C = B.haze(GCT_COPPER, 0.1), D = B.haze(0x9c8a66, 0.1);
      for (const k of [-1, 1]) { face(b, a, 20, k * 62 - 15, k * 62 + 15, 0, 72, S); shape(b, a, 20, k * 62, 72, 17, [-1, 0, 1, 0, 0.5, 1, -0.5, 1], C); face(b, a, 22, k * 62 - 15, k * 62 + 15, 66, 70, D); }
      shape(b, a, 18, 0, 50, 48, GCT_HALF, C); face(b, a, 24, -48, 48, 0, 62, S); face(b, a, 26, -50, 50, 60, 65, D);
      shape(b, a, 26, 0, 66, 24, [-1, 0, 1, 0, 1, 0.9, 0, 1.4, -1, 0.9], S);
      shape(b, a, 28, 0, 78, 16.5, GCT_ROUND, GCT_MAROON);
      for (const [to, d] of [[b, 30], [B.glow, 34]] as const) {
        shape(to, a, d, 0, 78, 14, GCT_ROUND, GCT_CREAM); shape(to, a, d + 1, 0, 78, 12, [-0.1, -0.1, 0.1, 0.1, -0.55, 0.5], GCT_INK); shape(to, a, d + 1, 0, 78, 12, [0.12, -0.08, -0.08, 0.1, 0.72, 0.6], GCT_INK);
        for (const u of [-31, 0, 31]) { face(to, a, d, u - 11, u + 11, 6, 40, to === b ? 0xe8b868 : 0xffc45c); shape(to, a, d, u, 40, 11, GCT_HALF, to === b ? 0xe8b868 : 0xffc45c); for (const y of [16, 28, 40]) face(to, a, d + 1, u - 11, u + 11, y - 0.8, y + 0.8, 0x4a3c28); for (const e of [-4, 4]) face(to, a, d + 1, u + e - 0.8, u + e + 0.8, 6, 49, 0x4a3c28); }
      }
      for (const k of [-1, 1]) for (const y of [14, 32, 50]) face(B.glow, a, 30, k * 62 - 8, k * 62 + 8, y, y + 9, 0xc08a3c);
    }
  },
};
