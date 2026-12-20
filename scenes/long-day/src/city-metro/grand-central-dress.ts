// Grand Central's own drawing (docs/long-day-cities.md, "Grand Central"): its stone and brick buildings under
// copper roofs, its lamps, the one picture on a shop or a dock, and the clock towers and locomotives
// that stand astride its streets. Every top-level name starts with "gct", "GCT" or "Gct", since the build
// joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityPlan } from "../cityplan.ts";
import { FACE_OF, awning, frontRect } from "../citykit.ts";
import { SNOW, seasonGround } from "../climate.ts";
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
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

// (`R: any`: a recipe's fields are those of GCT_FIELDS in grand-central-look.ts, whose types no file states.)
const GCT_STONE = 0xe6dabb, GCT_SHADE = 0xb9a67e, GCT_COPPER = 0x5f9e8a, GCT_PATINA = 0x7cbca4, GCT_MAROON = 0x7a2430, GCT_GREEN = 0x1f5a44, GCT_GOLD = 0xe0a83a, GCT_CREAM = 0xfff0cc, GCT_AMBER = 0xffc45c, GCT_INK = 0x23282b, GCT_RED = 0xd8402e;
const GCT_GLOW = -6, GCT_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const GCT_AWN = 4.6;   // half a hotel's canopy, at most
const GCT_CLOTH = [GCT_MAROON, GCT_GREEN];
// A roof's colour, under snow where it lies.
const gctTop = (c: number, K = DC.plan?.climate) => K?.snowCover ? seasonGround(c, K) : c;

// ---- walls and pictures -------------------------------------------------------------------------
type GctPt = [number, number, number];
const GCT_T = 1, GCT_B = 2, GCT_E = 4;   // a slab's faces besides its front: top, underside, ends
const gctDisc = (n: number, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + (a1 - a0 < 6 ? 1 : 0) }, (_, i) => [Math.cos(a0 + i / n * (a1 - a0)), Math.sin(a0 + i / n * (a1 - a0))]).flat();
const GCT_ROUND = gctDisc(10), GCT_HALF = gctDisc(8, 0, Math.PI), GCT_ARCH = gctDisc(5, 0, Math.PI);
// Parts of the city's painted cell (src_world/art/panel-metro-grand-central.ts) as [x, y, w, h] in its pixels
// from the top left.
const GCT_PIC = {
  board: [0, 0, 104, 60], poster: [0, 1, 2, 3].map((i) => [104 + i * 38, 0, 38, 60]), loco: [160, 60, 96, 40],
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
  // A thin flat of gold, which is left out far off (Batch.fineFrom).
  fine(u0: number, u1: number, y0: number, y1: number, o: number) { const n0 = this.s.mark(); this.g(u0, u1, y0, y1, o, GCT_GOLD); this.s.fineFrom(n0); }
  // A slab from o0 to o out of the wall: its front, and those of its other faces that can be seen.
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number) {
    const P = this.at.bind(this), s = this.s;
    this.q(u0, u1, y0, y1, o, c);
    const n0 = s.mark();
    if (faces & GCT_T) s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, 0), P(u0, y1, 0), c, -1);
    if (faces & GCT_B) s.quad(P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, o), P(u0, y0, o), c, -1);
    if (faces & GCT_E) { s.quad(P(u0, y0, 0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, 0), c, -1); s.quad(P(u1, y0, o), P(u1, y0, 0), P(u1, y1, 0), P(u1, y1, o), c, -1); }
    s.fineFrom(n0);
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
    if (rim) this.fine(u - w - rim, u + w + rim, y - rim, y + h + rim, o);
    this.pic(u - w, u + w, y, y + h, o + (rim ? 0.025 : 0), p);
  }
  // A train painted on a wall from u0, its locomotive first, with three carriages or as many as end by u1.
  train(u0: number, u1: number, y: number, h: number, o: number) {
    let u = u0 + h * 2.4;
    this.pic(u0, u, y, y + h, o, GCT_PIC.loco);
    for (let i = 0; i < 3 && u + h * 4 < u1; i++, u += h * 4) this.pic(u, u + h * 4, y, y + h, o, [0, 60, 160, 40]);
    this.g(u0, u, y + h, y + h + 0.12, o + 0.02, GCT_GOLD); this.q(u0, u, y - 0.14, y, o + 0.02, GCT_GOLD);
  }
  // A station canopy along a front: a copper roof falling to a brass lip, under it a fringe of pointed
  // boards in two colours, and a lit underside.
  canopy(spans: [number, number][], v: number, y = CURB_H + 3.62, reach = 1.3) {
    const c = GCT_CLOTH[v & 1], s = this.s;
    for (const [a, b] of spans) {
      if (b - a < 0.8) continue;
      const n = Math.max(1, Math.round((b - a) / 0.62)), w = (b - a) / n;
      s.quad(this.at(a, y, reach), this.at(b, y, reach), this.at(b, y + 0.72, 0), this.at(a, y + 0.72, 0), gctTop(v % 3 ? GCT_COPPER : GCT_PATINA), -1);
      this.g(a, b, y - 0.2, y, reach, GCT_GOLD); const n0 = s.mark();
      s.quad(this.at(a, y - 0.2, 0), this.at(b, y - 0.2, 0), this.at(b, y - 0.2, reach - 0.02), this.at(a, y - 0.2, reach - 0.02), 0xf2dcae, GCT_WARM);
      for (let i = 0; i < n; i++) this.shape(a + (i + 0.5) * w, y - 0.2, w / 2, reach, [-1, 0, 0, -1.6, 1, 0], i % 2 ? GCT_CREAM : c);
      for (const [u, k] of [[a, -1], [b, 1]]) { const p = [this.at(u, y - 0.2, 0), this.at(u, y - 0.2, reach), this.at(u, y, reach), this.at(u, y + 0.72, 0)], f = [this.dx * k, 0, this.dz * k] as const; s.tri(...p[0], ...p[1], ...p[2], c, f); s.tri(...p[0], ...p[2], ...p[3], c, f); }
      s.fineFrom(n0);
    }
  }
}
// What a shop shows in its one picture window, or a dock on its one painted door.
const GCT_SHOW = [GCT_PIC.front, GCT_PIC.poster[0], GCT_PIC.stars, GCT_PIC.bags, GCT_PIC.poster[2], GCT_PIC.board, GCT_PIC.poster[3], GCT_PIC.poster[1]];
function gctWall(s: Batch, r: Rect, side: number): GctWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return new GctWall(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
const gctFlat = (s: Batch, r: Rect, y: number, c: number) => s.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], c, -1);
// A copper mansard h high over a wall top, its slopes leaning in by `lean` on the sides in `on` and its other
// sides upright.
function gctMansard(s: Batch, r: Rect, y: number, h: number, lean: number, on: number[], c: number) {
  const k = (i: number) => (on.includes(i) ? lean : 0), t = { x0: r.x0 + k(3), x1: r.x1 - k(1), z0: r.z0 + k(2), z1: r.z1 - k(0) };
  for (let i = 0; i < 4; i++) { const a = gctWall(s, r, i), b = gctWall(s, t, i); s.quad(a.at(0, y, 0), a.at(a.len, y, 0), b.at(b.len, y + h, 0), b.at(0, y + h, 0), gctTop(c), -1); }
  gctFlat(s, t, y + h, gctTop(GCT_PATINA));
}
// An arched window standing in a mansard's slope, lit after dark.
function gctDormer(w: GctWall, u: number, y: number, h: number, lean: number) {
  const z = h * 0.4; w.pic(u - z, u + z, y, y + h, -0.12, GCT_PIC.arch);
  const P = (a: number, b: number, c: number) => w.at(a, b, c), y1 = y + h;
  w.s.quad(P(u - z - 0.1, y1, 0), P(u + z + 0.1, y1, 0), P(u + z + 0.1, y1 + 0.1, -lean), P(u - z - 0.1, y1 + 0.1, -lean), gctTop(GCT_GREEN), -1); const n0 = w.s.mark();
  for (const e of [-1, 1]) w.s.tri(...P(u + e * z, y, -0.12), ...P(u + e * z, y1, -0.12), ...P(u + e * z, y1, -lean), GCT_SHADE, [w.dx * e, 0, w.dz * e]);
  w.s.fineFrom(n0);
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
// One street front: a maroon or green plinth and stone piers, clear of the doors.
function gctFront(s: Batch, R: any, f: number, bay: number) {
  const w = gctWall(s, gctRect(R), f), L = w.len, doors = gctOf(R.d, f, 3), n = Math.max(1, Math.round(L / bay)), b = L / n;
  for (const [a, e] of gctSpans(0, L, doors.map(([u, q]) => [u, q + 0.35]))) w.slab(a, e, CURB_H, CURB_H + 0.48, 0.09, GCT_CLOTH[R.v & 1], 0);
  for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.2, Math.max(0.2, i * b)), n0 = s.mark(); if (gctClear(u, 0.6, doors)) w.slab(u - 0.18, u + 0.18, CURB_H, CURB_H + 3.5, 0.2, GCT_STONE, GCT_E); s.fineFrom(n0); }
  return { w, L, n, doors };
}
// A clock turret on a street corner, its faces over the roof: a stone shaft, four lit dials and a copper cap.
function gctTurret(s: Batch, x: number, z: number, top: number, v: number, f: number) {
  const r = { x0: x - 1.35, x1: x + 1.35, z0: z - 1.35, z1: z + 1.35 }, y0 = CURB_H + 4.6, y1 = top + 1.2;
  for (let i = 0; i < 4; i++) {
    const w = gctWall(s, r, i);
    w.q(0, 2.7, y0, y1 + 2.9, 0, GCT_STONE); w.pic(0.1, 2.6, y1 + 0.2, y1 + 2.7, 0.03, GCT_PIC.clock);
    if ((i - f + 4) % 4 < 2 && y1 - y0 > 3.4) w.hang(1.35, y0 + 0.7, 2.1, 0.03, GCT_PIC.arch, 0);
    const o = 0.25, P = (a: number, b: number, c: number) => w.at(a, b, c); s.tri(...P(-o, y1 + 2.9, o), ...P(2.7 + o, y1 + 2.9, o), x, y1 + 6.4, z, gctTop(v % 2 ? GCT_COPPER : GCT_PATINA), [-w.dz, 0.4, w.dx]);
  }
  s.quad([r.x0, y0, r.z0], [r.x1, y0, r.z0], [r.x1, y0, r.z1], [r.x0, y0, r.z1], GCT_SHADE, -1);
}
function gctShop(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile, floors: floors - 1, floorH: 3.4 }] : [])], R.wall);
  const tall = !R.low;
  if (tall) gctMansard(s, r, top + 0.25, 2.5, 1.3, R.f, GCT_COPPER); else gctFlat(s, r, top, CS.roofs[v % 3]);
  for (const f of R.f) {
    const { w, L, n, doors } = gctFront(s, R, f, 3.4);
    w.slab(0.01, L - 0.01, top - 0.35, top + 0.25, 0.28, GCT_STONE, GCT_T | GCT_B | GCT_E);
    if (tall) for (let i = 0; i < n; i += 2) gctDormer(w, (i + (n % 2 ? 0.5 : 1)) * L / n, top + 0.45, 1.55, 1.1);
    // One front has the awning and the shop's one picture window, and few shops have a clock on their corner.
    if (f === R.f[0]) {
      awning(s, r, f, GCT_CLOTH[v & 1]);
      const p = GCT_SHOW[R.pic], z = Math.min(1.2, L / n * 0.38), h = Math.min(2.3, 2 * z * p[3] / p[2]);
      for (let i = 0; i < n; i++) { const u = ((v + i) % n + 0.5) * L / n; if (gctClear(u, z + 0.25, doors)) { w.hang(u, CURB_H + 0.65, h, 0.06, p); break; } }
    }
    if (tall && R.clock && R.f.includes((f + 1) % 4)) { const [x, , z] = w.at(L - 0.9, 0, -0.9); gctTurret(s, x, z, top, v, f); }
  }
}
function gctRow(R: any, _g: Batch, s: Batch) {
  const side = R.side, r = frontRect(side, R.a0, R.a1, R.n0, R.n0 + 10), f = FACE_OF[side], v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile, floors: R.floors, floorH: 3.1 }], R.wall, f, FACADE.DOOR);
  gctMansard(s, r, top + 0.15, 2.2, 1.2, [f, (f + 2) % 4], v % 3 ? GCT_COPPER : GCT_PATINA);
  const w = gctWall(s, r, f), L = w.len, bays = Math.max(1, Math.round(L / 3.4)), dc = Math.floor(bays / 2), door = (dc + 0.5) / bays * L;
  w.slab(0.01, L - 0.01, top - 0.25, top + 0.15, 0.22, GCT_STONE, GCT_T | GCT_B);
  gctDormer(w, L / 2, top + 0.3, 1.5, 1.05);
  // The door stands in stone between two lamps of brass, under a stone hood.
  // (Its top is 6 cm over the stock door frame's.)
  w.slab(door - 1.25, door + 1.25, CURB_H + 2.95, CURB_H + 3.21, 0.55, GCT_STONE, GCT_T | GCT_B | GCT_E);
  const n0 = s.mark(); for (const e of [-1, 1]) { w.slab(door + e * 1.02 - 0.16, door + e * 1.02 + 0.16, CURB_H, CURB_H + 2.95, 0.16, GCT_STONE, GCT_E); w.g(door + e * 1.02 - 0.1, door + e * 1.02 + 0.1, CURB_H + 1.7, CURB_H + 2.3, 0.2); } s.fineFrom(n0);
}
function gctCourt(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), floors = R.floors;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile, floors: floors - 1, floorH: 3.2 }], R.wall, R.side, FACADE.DOOR);
  gctMansard(s, r, top + 0.25, 3.2, 1.7, R.f, GCT_COPPER);
  for (const f of R.f) {
    const { w, L, n } = gctFront(s, R, f, 4.2);
    w.slab(0.01, L - 0.01, top - 0.4, top + 0.25, 0.3, GCT_STONE, GCT_T | GCT_B | GCT_E);
    for (let i = 0; i < n; i += 2) gctDormer(w, (i + (n % 2 ? 0.5 : 1)) * L / n, top + 0.5, 1.9, 1.3);
  }
}
function gctTower(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R), v = R.v, F = R.f, floors = R.floors;
  const pod = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.ground, floors: 1, floorH: 5 }, { tile: R.podTile, floors: R.pod - 1, floorH: 3.6 }], R.wall);
  for (const f of F) {
    const { w, L, n } = gctFront(s, R, f, 4.6), y = CURB_H + 4.9, hh = Math.min(6.4, pod - y - 0.8), z = Math.min(hh * 0.42, L / n * 0.42), posts = gctOf(R.b, f, 2);
    // A hotel has a canopy over its door, and tall lit arches over that.
    if (R.hotel && f === R.d[0]) {
      if (hh > 2.4) for (let i = 0; i < n; i++) if (gctClear((i + 0.5) * L / n, z + 0.3, posts)) w.hang((i + 0.5) * L / n, y, z / 0.423, 0.08, GCT_PIC.arch, 0);
      w.canopy(gctSpans(Math.max(0.45, R.d[1] - GCT_AWN), Math.min(L - 0.45, R.d[1] + GCT_AWN), posts.map(([u]) => [u, 0.35])), v);
    }
    w.slab(0.01, L - 0.01, pod - 0.5, pod + 0.5, 0.3, GCT_STONE, GCT_T | GCT_B | GCT_E); w.g(0.1, L - 0.1, pod - 0.15, pod + 0.1, 0.33, GCT_GOLD);
  }
  gctFlat(s, r, pod, CS.roofs[v % 3]);
  if (floors === undefined) return;
  let q = r, top = pod;
  for (const [i, n] of [[R.inset, floors], ...(R.crown !== undefined ? [[2.5, R.crown]] : [])]) {
    q = { x0: q.x0 + i, z0: q.z0 + i, x1: q.x1 - i, z1: q.z1 - i }; top = facadeBox(s, q.x0, q.z0, q.x1, q.z1, top, [{ tile: R.tile, floors: n, floorH: 3.6 }], R.towerWall);
    gctFlat(s, q, top, gctTop(GCT_COPPER));
    for (let k = 0; k < 4; k++) { const w = gctWall(s, q, k); w.slab(0, w.len, top - 0.9, top + 0.1, 0.35, GCT_STONE, 0); }
  }
  // The head: a copper roof with a lantern on it, and on a few a clock on each street side under its eaves.
  const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, h = Math.min(q.x1 - q.x0, q.z1 - q.z0) * (0.5 + v % 3 * 0.14), y1 = top + h;
  for (let k = 0; k < 4; k++) { const w = gctWall(s, q, k), a = w.at(-0.2, top + 0.1, 0.2), b = w.at(w.len + 0.2, top + 0.1, 0.2); s.tri(...a, ...b, cx, y1, cz, gctTop(v % 2 ? GCT_COPPER : GCT_PATINA), [-w.dz, 0.5, w.dx]); }
  s.aux.set(0, 0, GCT_GLOW); s.box(cx, y1 + 0.3, cz, 1.5, 2.2, 1.5, GCT_AMBER); s.aux.set(0, 0, -1); s.cone(cx, y1 + 2.5, cz, 1.4, 2.2, gctTop(GCT_GREEN), 4, 0, Math.PI / 4);
  if (R.clock) for (const f of F) { const w = gctWall(s, q, f), d = Math.min(5, w.len - 1.5); w.slab(w.len / 2 - d / 2 - 0.3, w.len / 2 + d / 2 + 0.3, top - d - 1.1, top - 0.5, 0.36, GCT_STONE, GCT_B | GCT_E); w.hang(w.len / 2, top - d - 0.8, d, 0.39, GCT_PIC.clock, 0); }
}

// ---- docks and works ----------------------------------------------------------------------------
// A dock has one picture: a train over its doors on one in three, and on the others something on one door that stays shut.
function gctDock(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const w = gctWall(s, frontRect(side, L.a0, L.a1, L.wall, 39.5), FACE_OF[side]);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0, y = P + H + 1.15, S = L.deep ? dockSign(L, DC.fac) : null;
  const [a, b] = gctSpans(0.6, w.len - 0.6, S ? [[U(S.a), 5.3]] : []).reduce((p, q) => q[1] - q[0] > p[1] - p[0] ? q : p, [0, 0]);
  if (v % 3 === 0 && t.top > y + 2.1 && b - a > 10.5) { w.train(a, b, y, 1.6, 0.1); return; }
  // (docksite.ts buildDockSite leaves some doors part open, by this same number.)
  const i = L.bays.findIndex((_, i) => !used.includes(i) && hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18);
  if (i < 0) return;
  const p = GCT_SHOW[v % 8], h = Math.min(H - 0.5, (2 * dw - 0.5) * p[3] / p[2]);
  w.hang(U(L.bays[i]), P + (H - h) / 2, h, 0.122, p);
}
// A works has one large picture on the wall that a street sees, or none: a train on one in three, and a poster on another.
function gctWorks(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const v = Math.floor(t.top * 100) % 3, gap = [60 - t.z1, 60 - t.x1, t.z0 - 18, t.x0 - 18], i = [0, 1, 2, 3].filter((i) => i !== R.yardSide).sort((p, q) => gap[p] - gap[q])[0], w = gctWall(s, { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, i);
  if (!v) w.train(1.2, w.len - 1.2, CURB_H + 1.6, 2.5, 0.07); else if (v === 1) w.hang(w.len / 2, CURB_H + 1, Math.min(4.6, t.top - 2.2), 0.07, GCT_PIC.poster[0], 0.12);
}

// ---- streets ------------------------------------------------------------------------------------
function gctGlobe(s: Batch, x: number, y: number, z: number, r: number) {
  const K = [r, 0, -r, 0, r];
  s.aux.set(0, 0, GCT_WARM);
  for (let i = 0; i < 4; i++) for (const k of [-r, r]) s.tri(x + K[i], y, z + K[i + 1 & 3], x + K[i + 1], y, z + K[i + 2 & 3], x, y + k * 1.1, z, 0xfff0c8, [K[i] + K[i + 1], k * 0.6, K[i + 1 & 3] + K[i + 2 & 3]], true);
  s.aux.set(0, 0, -1);
}
// A clock in a box, w across, with a dial on each of its four sides and a copper cap.
function gctBoxClock(s: Batch, x: number, y: number, z: number, w: number) {
  const h = w / 2, r = { x0: x - h, x1: x + h, z0: z - h, z1: z + h };
  for (let i = 0; i < 4; i++) { const q = gctWall(s, r, i); q.pic(0, w, y - h, y + h, 0, GCT_PIC.clock); s.tri(...q.at(-0.1, y + h, 0.1), ...q.at(w + 0.1, y + h, 0.1), x, y + h + w * 0.6, z, gctTop(GCT_COPPER), [-q.dz, 0.6, q.dx]); }
  s.quad([r.x0, y - h, r.z0], [r.x1, y - h, r.z0], [r.x1, y - h, r.z1], [r.x0, y - h, r.z1], GCT_GREEN, -1);
}
// The streetlight: a green post with a copper finial between two globes.
function gctLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  pavementObstacle(x, z, 0.23);
  const d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d;
  s.tubeSeg(x, 2.9, z, 0.1, 5, GCT_GREEN, 4); const n0 = s.mark(); s.tubeSeg(x, CURB_H + 0.4, z, 0.22, 0.8, GCT_GOLD, 4);
  s.tubeSeg(x, 5.12, z, 0.07, 2.3, GCT_GREEN, 3, 0, Math.PI / 2, Math.atan2(-nx, -nz)); s.fineFrom(n0);
  s.cone(x, 5.65, z, 0.22, 0.6, GCT_COPPER, 4);
  for (const k of [-1, 1]) gctGlobe(s, x - nz * k * 1.1, 5.5, z + nx * k * 1.1, 0.36);
}
// A clock face laid in the middle of a junction, inside the crossings and clear of every painted line.
function gctDial(R: any, g: Batch) {
  const n = 12, c = [[0x6d2a32, 0xcdbf9a], [0x2b5a48, 0xcdbf9a], [0x2f3a3c, 0xc9ab62]][R.v];
  // (A flat from angle a, r out and e across, by its points.)
  const flat = (a: number, pts: number[][], h: number, q: number) => { const P = pts.map(([r, e]) => [Math.sin(a) * r + Math.cos(a) * e, Math.sin(a) * e - Math.cos(a) * r]); for (let i = 2; i < P.length; i++) g.tri(P[0][0], h, P[0][1], P[i - 1][0], h, P[i - 1][1], P[i][0], h, P[i][1], q); };
  for (const [r, h, q] of [[4.3, 0.02, c[0]], [3.6, 0.038, c[1]]]) flat(0, Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r]), h, q);
  const hand = (a: number, r0: number, r1: number, w: number, h: number, q: number) => flat(a, [[r0, -w], [r1, -w], [r1, w], [r0, w]], h, q), n0 = g.mark();
  for (let i = 0; i < 12; i++) hand(i * Math.PI / 6, i % 3 ? 2.9 : 2.5, 3.35, i % 3 ? 0.1 : 0.2, 0.056, GCT_INK);
  g.fineFrom(n0);
  hand(-1.05, -0.5, 1.7, 0.2, 0.056, GCT_INK); hand(1.05, -0.6, 2.6, 0.13, 0.074, c[0]);
}

// What stands on a lawn here and there: a little shunting engine, or a clock on a post. Each faces local -z and +z alike.
function gctProp(R: any, _g: Batch, s: Batch) {
  const Y = CURB_H - 0.05;
  if (R.v) gctToy(s, 0, Y, 0, 1);
  else { s.box(0, Y + 0.4, 0, 0.8, 0.8, 0.8, GCT_GREEN); s.tubeSeg(0, Y + 1.5, 0, 0.14, 1.8, GCT_GREEN, 6); gctBoxClock(s, 0, Y + 3.2, 0, 1.7); }
}
// A toy locomotive about 3.4 m long at k 1, its nose along +x and the rail's top at y.
function gctToy(b: Batch, x: number, y: number, z: number, k: number) {
  const box = (u: number, v: number, w: number, h: number, d: number, c: number) => b.box(x + u * k, y + v * k, z, w * k, h * k, d * k, c);
  box(0, 0.55, 3.3, 0.22, 1.1, GCT_RED); b.cyl(x + 0.55 * k, y + 1.15 * k, z, 0.5 * k, 2 * k, GCT_GREEN, 8, 0, Math.PI / 2); box(-1, 1.35, 1.1, 1.4, 1.2, GCT_MAROON); box(-1, 2.12, 1.4, 0.16, 1.4, GCT_INK);
  b.tubeSeg(x + 1.2 * k, y + 1.95 * k, z, 0.2 * k, 0.8 * k, GCT_INK, 6); b.cyl(x + 1.2 * k, y + 2.35 * k, z, 0.3 * k, 0.16 * k, GCT_GOLD, 6); b.cone(x + 0.35 * k, y + 1.75 * k, z, 0.3 * k, 0.5 * k, GCT_GOLD, 5);
  const n0 = b.mark(); for (const u of [-1, 0, 1]) b.cyl(x + u * k, y + 0.42 * k, z, 0.42 * k, 1.3 * k, GCT_RED, 6, Math.PI / 2); b.fineFrom(n0);
  b.aux.set(0, 0, GCT_GLOW); b.box(x + 1.58 * k, y + 1.2 * k, z, 0.12 * k, 0.5 * k, 0.5 * k, GCT_CREAM); b.box(x - 1 * k, y + 1.55 * k, z, 0.6 * k, 0.6 * k, 1.24 * k, GCT_AMBER); b.aux.set(0, 0, -1);
}
// ---- over the streets ---------------------------------------------------------------------------
const GCT_GATE_Y = 15.6, GCT_RING = 7.1, GCT_RAIL = GCT_GATE_Y + 1.35;
// What stands on the pavements under a gate: a column's foot each side.
function gctGate(R: any, _g: Batch, s: Batch) {
  const half = R.half;
  for (const z of [-half, half]) {
    pavementObstacle(0, z, 0.75);
    s.box(0, 0.4, z, 1.5, 0.8, 1.5, GCT_GREEN); s.box(0, 2.1, z, 1.28, 2.6, 1.28, GCT_STONE); s.box(0, 3.55, z, 1.5, 0.3, 1.5, GCT_COPPER);
  }
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
}
// Each landmark of a kind has a colour of its own: the locomotive's boiler, or the tower's train deck and the ground of its dials.
const GCT_COATS = [GCT_MAROON, GCT_GREEN, 0x2c5f9a];
// The rest of it, over the roofs, is a landmark, which no tile holds: a tile with a piece 20 m up would be
// drawn behind every roof between. `lit` draws only what shines, a little proud.
function gctOver(b: Batch, R: any, lit: boolean, K: CityPlan["climate"]) {
  const half = R.half, Y = GCT_GATE_Y, e = lit ? 0.1 : 0, c = GCT_COATS[R.v];
  if (!lit) for (const z of [-half, half]) { b.box(0, Y / 2 + 1.85, z, 1, Y - 3.7, 1, GCT_STONE); b.box(0, Y - 0.6, z * 0.93, 1.7, 1.2, 2, GCT_SHADE); }
  if (R.kind) {
    // A riveted deck with a lit edge, where the locomotive stands.
    if (!lit) b.box(0, Y + 0.5, 0, 4, 1, half * 2 + 3, GCT_GREEN);
    gctLoco(b, lit, K, c);
    for (const k of [-1, 1]) { const w = new GctWall(b, 0, k * (half + 1.5), 0, -k, half * 2 + 3); for (let i = 0; i < 6; i++) w.shape((i + 0.5) * w.len / 6, Y + 0.12, 0.8, 2.04 + e, GCT_ARCH, i % 2 ? GCT_AMBER : 0xffe2a0, -1); }
    return;
  }
  const ring = gctDisc(8), P = (i: number, r: number, y: number): GctPt => [ring[i % 8 * 2] * r, y, ring[i % 8 * 2 + 1] * r], R1 = 8.3;
  for (let i = 0; i < 8; i++) {
    if (!lit) { b.tri(...P(i, R1, Y), ...P(i + 1, R1, Y), 0, Y, 0, GCT_SHADE, [0, -1, 0]); b.tri(...P(i, R1, Y + 1.2), ...P(i + 1, R1, Y + 1.2), 0, Y + 1.2, 0, gctTop(GCT_COPPER, K)); }
    b.quad(P(i + 1, R1 + e, Y), P(i, R1 + e, Y), P(i, R1 + e, Y + 1.2), P(i + 1, R1 + e, Y + 1.2), i % 2 ? lit ? GCT_AMBER : GCT_STONE : c, -1);
  }
  const T = { x0: -3.7, x1: 3.7, z0: -3.7, z1: 3.7 }, top = Y + 17;
  for (let i = 0; i < 4; i++) {
    const w = gctWall(b, T, i);
    if (!lit) { w.q(0, 7.4, Y + 1.2, top, 0, GCT_STONE); for (const y of [Y + 9.2, top - 0.5]) w.slab(-0.3, 7.7, y, y + 0.5, 0.35, GCT_SHADE, GCT_T | GCT_B); b.tri(...w.at(-0.5, top, 0.5), ...w.at(7.9, top, 0.5), 0, top + 9, 0, gctTop(GCT_COPPER, K), [-w.dz, 0.5, w.dx]); w.q(0.4, 7, top - 7, top - 0.5, 0.06, c); }
    w.shape(3.7, top - 3.7, 2.85, 0.1 + e, GCT_ROUND, GCT_CREAM, -1);
    for (const [a, r, t] of [[-1.05, 1.5, 0.24], [1.05, 2.3, 0.16]]) { const u = Math.sin(a), c = Math.cos(a); w.shape(3.7, top - 3.7, 1, 0.15 + e, [-c * t, u * t, c * t, -u * t, u * r + c * t, c * r - u * t, u * r - c * t, c * r + u * t], GCT_INK, -1); }
    if (i % 2) for (const u of [1.9, 5.5]) { w.q(u - 1.1, u + 1.1, Y + 1.9, Y + 6.4, 0.08 + e, GCT_AMBER); w.shape(u, Y + 6.4, 1.1, 0.08 + e, GCT_ARCH, GCT_AMBER, -1); w.q(u - 0.1, u + 0.1, Y + 1.9, Y + 7.4, 0.12 + e, GCT_INK); w.q(u - 1.1, u + 1.1, Y + 4, Y + 4.2, 0.12 + e, GCT_INK); }
  }
  if (lit) b.box(0, top + 8.6, 0, 0.9, 1.4, 0.9, GCT_CREAM); else b.box(0, top + 9.6, 0, 0.2, 3, 0.2, GCT_GOLD);
}
// The big locomotive, 14 m from its lamp to its tender's end and side on to the street. It belongs to the landmark,
// since a mover is lost in the haze 100 m off; only its wheels are movers.
function gctLoco(b: Batch, lit: boolean, K: CityPlan["climate"], c: number) {
  const n0 = b.mark(), e = lit ? 0.1 : 0, up = Math.PI / 2;
  if (!lit) {
    b.box(-0.6, 1.35, 0, 13.4, 0.4, 2.2, GCT_RED); b.tubeSeg(2.4, 2.85, 0, 1.2, 6.6, c, 8, 0, up); b.cyl(5.9, 2.85, 0, 1.26, 0.8, GCT_INK, 8, 0, up);
    for (const x of [0.4, 4]) b.tubeSeg(x, 2.85, 0, 1.27, 0.2, GCT_GOLD, 8, 0, up);
    b.tubeSeg(5.5, 4.6, 0, 0.36, 1.6, GCT_INK, 6); b.tubeSeg(5.5, 5.4, 0, 0.56, 0.3, GCT_GOLD, 6); for (const x of [1.4, 3.4]) b.box(x, 4.2, 0, 0.8, 0.8, 0.8, GCT_GOLD);
    b.box(-2, 3, 0, 2.4, 3, 2.5, c); b.box(-2.1, 4.65, 0, 3.1, 0.3, 2.9, gctTop(GCT_INK, K)); b.box(-5.3, 2.5, 0, 3.6, 2, 2.4, c); b.boxR(6.4, 0.9, 0, 0.9, 1, 2.2, GCT_RED, 0, 0, 0.5);
    b.box(-5.3, 0.7, 0, 3, 0.9, 2.2, GCT_RED);
  }
  b.box(-2, 3.5, 0, 1.4, 1.1, 2.56 + e, GCT_AMBER); b.box(6.4, 2.9, 0, 0.4 + e, 0.8, 0.8, GCT_CREAM); b.box(-5.3, 2.5, 0, 2.6, 0.5, 2.46 + e, GCT_GOLD);
  b.liftFrom(n0, GCT_GATE_Y + 1.16); b.transformFrom(n0, { ox: 0, oz: 0, rot: -up });
}
// One of its driving wheels with its spokes, turning about z.
function gctWheel(b: Batch) {
  for (const k of [-1.28, 1.28]) { b.cyl(0, 0, k, 1, 0.1, GCT_RED, 8, Math.PI / 2); for (const a of [0.4, 1.97]) b.boxR(0, 0, k * 1.04, 1.8, 0.2, 0.08, GCT_GOLD, 0, 0, a); }
}
// A carriage of the trains that run round the clock towers.
function gctCoach(b: Batch) {
  b.box(0, 0.5, 0, 2.5, 0.2, 1, GCT_INK); b.box(0, 1.15, 0, 2.5, 1.15, 1.15, GCT_MAROON); b.box(0, 1.8, 0, 2.6, 0.2, 1.25, GCT_PATINA);
  b.aux.set(0, 0, GCT_GLOW); b.box(0, 1.35, 0, 2.1, 0.5, 1.2, GCT_AMBER); b.aux.set(0, 0, -1);
}

// ---- the station --------------------------------------------------------------------------------
// Grand Central's station, which fills a block: a stone hall with three great arched windows on every side, under
// a copper vault crossed by a lower one, with a clock tower on one corner.
// Its tile draws the ground floor, which the street sees close: the doors' surrounds, the shop windows and the
// canopies. The rest is a landmark (gctHall).
const GCT_HALL_Y = 5.4;   // m: the ground floor's height
function gctStation(R: any, _g: Batch, s: Batch) {
  const r = gctRect(R);
  for (let f = 0; f < 4; f++) {
    const w = gctWall(s, r, f), L = w.len, doors = gctOf(R.d, f, 3), n = 9, b = L / n;
    w.q(0, L, CURB_H, GCT_HALL_Y, 0, GCT_STONE);
    for (const [a, e] of gctSpans(0, L, doors.map(([u, q]) => [u, q + 0.35]))) w.slab(a, e, CURB_H, CURB_H + 0.6, 0.12, GCT_SHADE, GCT_T);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * b; if (gctClear(u, 1.5, doors)) { w.q(u - 1.45, u + 1.45, CURB_H + 0.75, CURB_H + 3.35, 0.05, GCT_GREEN); w.q(u - 1.3, u + 1.3, CURB_H + 0.9, CURB_H + 3.2, 0.08, 0x34495a, GCT_WARM); const n0 = s.mark(); for (const k of [-0.45, 0.45]) w.q(u + k - 0.06, u + k + 0.06, CURB_H + 0.9, CURB_H + 3.2, 0.11, GCT_GREEN); s.fineFrom(n0); } }
    w.canopy([[1.2, L - 1.2]], f & 1);
  }
}
// GRAND CENTRAL in blocks, 5 rows of 4, for the frieze.
const GCT_ABC: Record<string, string[]> = { G: ["####", "#...", "#.##", "#..#", "####"], R: ["####", "#..#", "###.", "#.#.", "#..#"], A: [".##.", "#..#", "####", "#..#", "#..#"], N: ["#..#", "##.#", "#.##", "#..#", "#..#"], D: ["###.", "#..#", "#..#", "#..#", "###."], C: ["####", "#...", "#...", "#...", "####"], E: ["####", "#...", "###.", "#...", "####"], T: ["####", ".##.", ".##.", ".##.", ".##."], L: ["#...", "#...", "#...", "#...", "####"], " ": ["", "", "", "", ""] };
function gctHall(b: Batch, half: number, lit: boolean, K: CityPlan["climate"]) {
  const H = half, e = lit ? 0.1 : 0, box = (x: number, z: number, h: number): Rect => ({ x0: x - h, x1: x + h, z0: z - h, z1: z + h }), glass = lit ? GCT_AMBER : 0x34495a, cu = gctTop(GCT_COPPER, K), dark = gctTop(0x3f7d6c, K);
  // A round-headed window 2 q wide from y0, its arch springing at y1, with its bars.
  const arch = (w: GctWall, u: number, y0: number, y1: number, q: number, o: number, bars: number) => {
    if (!lit) { w.q(u - q - 0.7, u + q + 0.7, y0 - 0.5, y1, o, GCT_SHADE); w.shape(u, y1, q + 0.7, o, GCT_HALF, GCT_SHADE, -1); }
    if (y1 > y0) w.q(u - q, u + q, y0, y1, o + 0.08 + e, glass);
    w.shape(u, y1, q, o + 0.08 + e, GCT_HALF, glass, -1);
    for (let i = 1; i < bars; i++) { const x = (i / bars * 2 - 1) * q; w.q(u + x - 0.14, u + x + 0.14, y0, y1 + Math.sqrt(q * q - x * x) * 0.97, o + 0.16 + e, GCT_INK); }
    for (let y = y1; y > y0 + 1; y -= 3) w.q(u - q, u + q, y - 0.14, y + 0.14, o + 0.16 + e, GCT_INK);
  };
  for (let f = 0; f < 4; f++) {
    const w = gctWall(b, box(0, 0, H), f), L = w.len, n = gctWall(b, box(0, 0, H - 0.12), f);
    if (!lit) {
      n.q(0, n.len, 0, GCT_HALL_Y, 0, GCT_STONE); w.q(0, L, GCT_HALL_Y, 20.4, 0, GCT_STONE);
      w.slab(-0.3, L + 0.3, GCT_HALL_Y - 0.1, GCT_HALL_Y + 0.5, 0.3, GCT_SHADE, GCT_T | GCT_B | GCT_E);
      for (const u of [0.9, L / 3 - 0.95, L / 3 + 0.95, L * 2 / 3 - 0.95, L * 2 / 3 + 0.95, L - 0.9]) { w.slab(u - 0.55, u + 0.55, GCT_HALL_Y + 0.5, 17.3, 0.7, GCT_CREAM, GCT_E); w.slab(u - 0.75, u + 0.75, 16.5, 17.3, 0.85, GCT_SHADE, GCT_B | GCT_E); }
      w.slab(-0.9, L + 0.9, 17.3, 20.4, 0.9, GCT_STONE, GCT_B | GCT_E | GCT_T); w.slab(-1.2, L + 1.2, 20.4, 21.2, 1.2, GCT_SHADE, GCT_T | GCT_B | GCT_E);
    }
    for (let i = 0; i < 3; i++) arch(w, (i + 0.5) * L / 3, GCT_HALL_Y + 1.3, 11.9, 4.1, 0.1, 4);
    // Its name over the front and the back.
    if (f % 2 === 0) { const t = "GRAND CENTRAL", c = 0.42, u0 = L / 2 - (t.length * 5 - 1) * c / 2; [...t].forEach((ch, i) => GCT_ABC[ch].forEach((row, j) => { for (const m of row.matchAll(/#+/g)) w.q(u0 + (i * 5 + m.index!) * c, u0 + (i * 5 + m.index! + m[0].length) * c, 19.9 - (j + 1) * c, 19.9 - j * c, 0.95 + e, lit ? GCT_AMBER : GCT_MAROON); })); }
  }
  if (!lit) gctFlat(b, box(0, 0, H), 21.1, gctTop(GCT_PATINA, K));
  // The vaults: the great one from front to back, the lower one across it, each with a fan window in either end.
  for (const [rad, y, along] of [[11.5, 23.5, 0], [7.5, 23.5, 1]]) {
    const n = 12, len = H - 1.2, Q = (i: number, v: number, g = 0): GctPt => { const a = i / n * Math.PI, u = Math.cos(a) * (rad + g), h = y + Math.sin(a) * (rad + g); return along ? [v, h, u] : [u, h, v]; };
    const strip = (v0: number, v1: number, g: number, c: number) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI, f = along ? [0, Math.sin(a), Math.cos(a)] as const : [Math.cos(a), Math.sin(a), 0] as const; b.tri(...Q(i, v0, g), ...Q(i + 1, v0, g), ...Q(i + 1, v1, g), c, f); b.tri(...Q(i, v0, g), ...Q(i + 1, v1, g), ...Q(i, v1, g), c, f); } };
    if (!lit) { strip(-len, len, 0, cu); for (let v = -len; v <= len + 0.01; v += len / 4) strip(Math.max(-len - 0.3, v - 0.35), Math.min(len + 0.3, v + 0.35), 0.3, dark); }
    for (const f of along ? [1, 3] : [0, 2]) {
      const w = gctWall(b, along ? { x0: -len, x1: len, z0: -rad, z1: rad } : { x0: -rad, x1: rad, z0: -len, z1: len }, f);
      if (!lit) { w.q(0, 2 * rad, 21, y, 0, GCT_STONE); w.shape(rad, y, rad, 0, GCT_HALF, GCT_STONE, -1); }
      w.shape(rad, y, rad - 1.6, 0.1 + e, GCT_HALF, glass, -1);
      for (let i = 1; i < 6; i++) { const a = i / 6 * Math.PI, c = Math.cos(a), q = Math.sin(a), t = 0.16, R1 = rad - 1.6; w.shape(rad, y, 1, 0.2 + e, [-q * t, c * t, q * t, -c * t, c * R1 + q * t, q * R1 - c * t, c * R1 - q * t, q * R1 + c * t], GCT_INK, -1); }
      w.shape(rad, y, rad * 0.36, 0.26 + e, GCT_HALF, lit ? GCT_CREAM : GCT_SHADE, -1);
    }
  }
  // A small copper-capped pavilion on three corners, and the clock tower on the fourth.
  const cap = (x: number, z: number, h: number, y0: number, y1: number, c: number) => { const r = box(x, z, h); for (let i = 0; i < 4; i++) { const w = gctWall(b, r, i); b.tri(...w.at(0, y0, 0), ...w.at(w.len, y0, 0), x, y1, z, c, [-w.dz, 0.5, w.dx]); } };
  const m = H - 4.3;
  if (!lit) for (const [x, z] of [[-m, m], [-m, -m], [m, -m]]) { for (let i = 0; i < 4; i++) { const w = gctWall(b, box(x, z, 3.4), i); w.q(0, 6.8, 21, 25.4, 0, GCT_STONE); w.slab(-0.3, 7.1, 25.4, 26, 0.3, GCT_SHADE, GCT_T | GCT_B); } cap(x, z, 3.7, 26, 31.5, cu); b.box(x, 32, z, 0.25, 2, 0.25, GCT_GOLD); }
  for (let i = 0; i < 4; i++) {
    const w = gctWall(b, box(m, m, 4.6), i), c = gctWall(b, box(m, m, 5.5), i), y = 47, d = 5.5;
    if (!lit) {
      w.q(0, 9.2, 21, y, 0, GCT_STONE); for (const u of [0.6, 8.6]) w.slab(u - 0.6, u + 0.6, 21, y, 0.3, GCT_CREAM, GCT_E);
      w.slab(-0.5, 9.7, 32.6, 33.4, 0.5, GCT_SHADE, GCT_T | GCT_B);
      w.slab(-1.2, 10.4, y - 1, y, 1.2, GCT_SHADE, GCT_T | GCT_B); c.q(0, 11, y, y + 11.4, 0, GCT_STONE); c.slab(-0.7, 11.7, y + 11.4, y + 12.4, 0.7, GCT_SHADE, GCT_T | GCT_B);
      c.shape(d, y + 5.7, 5.05, 0.1, GCT_ROUND, GCT_MAROON, -1);
    }
    for (const u of [3, 6.2]) { arch(w, u, 35.4, 42.4, 0.95, 0.04, 1); arch(w, u, 23.6, 29.4, 0.95, 0.04, 1); }
    c.shape(d, y + 5.7, 4.4, 0.2 + e, GCT_ROUND, GCT_CREAM, -1);
    if (!lit) for (let h = 0; h < 12; h++) { const a = h / 12 * Math.PI * 2, u = Math.sin(a), q = Math.cos(a), t = h % 3 ? 0.12 : 0.22; c.shape(d, y + 5.7, 1, 0.26, [u * 3.4 - q * t, q * 3.4 + u * t, u * 3.4 + q * t, q * 3.4 - u * t, u * 4.1 + q * t, q * 4.1 - u * t, u * 4.1 - q * t, q * 4.1 + u * t], GCT_INK, -1); }
    for (const [a, r, t] of [[-1.05, 2.3, 0.36], [1.05, 3.5, 0.24]]) { const u = Math.sin(a), q = Math.cos(a); c.shape(d, y + 5.7, 1, 0.32 + e, [-q * t, u * t, q * t, -u * t, u * r + q * t, q * r - u * t, u * r - q * t, q * r + u * t], GCT_INK, -1); }
  }
  if (!lit) { cap(m, m, 6, 59.4, 79, dark); b.box(m, 80, m, 0.35, 4, 0.35, GCT_GOLD); } else b.box(m, 79, m, 1, 1.4, 1, GCT_CREAM);
}

function* gctListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
export const GCT_DRESS: CityDress = {
  draws: { gctRow, gctShop, gctCourt, gctTower, gctStation, gctDial, gctProp, gctGate },
  trim: { dock: gctDock, warehouse: gctWorks },
  lamp: gctLamp,
  markReach: 500, marksFog: true,
  marks: (plan) => [
    ...[...gctListed(plan, "gctGate")].map((r, i) => ({ name: `${r.kind ? "loco" : "clock"} ${i}`, at: r.at!, draw: (b: Batch) => gctOver(b, r, false, plan.climate), lights: (b: Batch) => gctOver(b, r, true, plan.climate) })),
    ...[...gctListed(plan, "gctStation")].map((r) => { const { x0, x1, z0, z1 } = gctRect(r), half = (x1 - x0) / 2; return { name: "station", at: [r.at![0] + (x0 + x1) / 2, r.at![1] + (z0 + z1) / 2, 0] as [number, number, number], draw: (b: Batch) => gctHall(b, half, false, plan.climate), lights: (b: Batch) => gctHall(b, half, true, plan.climate) }; }),
  ],
  movers: (plan) => {
    const G = [...gctListed(plan, "gctGate")], C = G.filter((r) => !r.kind), B = G.filter((r) => r.kind), CARS = 4;
    const round = (t: number, i: number, car: number, p: { x: number; y: number; z: number; yaw: number }) => { const [x, z] = C[i].at!, a = t * 0.42 + i * 1.3 - car * 0.42; p.x = x + Math.cos(a) * GCT_RING; p.z = z - Math.sin(a) * GCT_RING; p.y = GCT_RAIL - 0.12; p.yaw = a + Math.PI / 2; };
    return [
      { n: C.length, reach: 200, draw: (b) => gctToy(b, 0, 0, 0, 0.9), pose(t, i, p) { round(t, i, 0, p); } },
      { n: C.length * (CARS - 1), reach: 200, draw: gctCoach, pose(t, i, p) { round(t, Math.floor(i / (CARS - 1)), 1 + i % (CARS - 1), p); } },
      { n: B.length * 3, draw: gctWheel, pose(t, i, p) { const [x, z, rot] = B[Math.floor(i / 3)].at!, u = [0.6, 2.7, 4.8][i % 3]; p.x = x + Math.sin(rot) * u; p.z = z + Math.cos(rot) * u; p.y = GCT_GATE_Y + 2.16; p.yaw = rot - Math.PI / 2; p.pitch = -1.6 * t; } },
    ];
  },
  smoke: (plan) => [...gctListed(plan, "gctGate")].filter((r) => r.kind).map((r) => { const [x, z, rot] = r.at!; return { x: x + Math.sin(rot) * 5.5, y: GCT_GATE_Y + 7, z: z + Math.cos(rot) * 5.5, size: 0.8, c: 0xeef0ee, kind: "steam" as const }; }),
  // Two lines of hazy hills, and before them the low roofs of the town's far side, a few with a light on after dark.
  backdrop(b, B) {
    B.fog(); B.ridge(26, 58, 0x7f97b4, B.R + 300, 60); B.ridge(12, 30, 0x7d9a94, B.R + 220, 48);
    for (let i = 0; i < 72; i++) {
      const a = (i + B.rnd() * 0.6) / 72 * Math.PI * 2, [x, z] = B.at(a, B.R + 60 + B.rnd() * 110), h = 12 + B.rnd() * 20, w = 36 + B.rnd() * 40, cs = Math.cos(a), sn = Math.sin(a);
      b.box(x, h / 2, z, w * 0.5, h, w, B.haze([0xc9b58e, 0xb98a64, 0xd8c8a0][i % 3], 0.55), -a);
      if (i % 3 === 0) b.box(x, h + 2, z, w * 0.4, 4, w * 0.8, B.haze(B.snow ? SNOW : GCT_COPPER, 0.5), -a);
      for (let k = 0; k < 2; k++) { const u = (B.rnd() - 0.5) * w * 0.7, y = 4 + B.rnd() * (h - 9), e = w * 0.25 + 1, P = (q: number, v: number): GctPt => [x - cs * e - sn * q, v, z - sn * e + cs * q]; B.glow.fade(P(u - 2, y), P(u + 2, y), P(u + 2, y + 3), P(u - 2, y + 3), 0x8a6428, 0x8a6428); }
    }
  },
};
