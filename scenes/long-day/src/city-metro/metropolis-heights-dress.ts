// Metropolis Heights's own drawing (docs/long-day-cities.md, "Metropolis Heights"): its brownstones, shops,
// docks, lamps, stalls and gates, its three grand halls, and the kites and paper lanterns over its
// streets. Every top-level name starts with "mhe", "MHE" or "Mhe", since the build joins all modules in one
// scope.
import { FACE_OF, frontRect } from "../citykit.ts";
import { seasonGround } from "../climate.ts";
import type { CityDress } from "../citydress.ts";
import type { MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { cityString } from "../citystrings.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

// (`R: any`: a recipe's fields are those of MHE_FIELDS in metropolis-heights-look.ts, whose types no file states.)
const MHE_JADE = 0x1f8f70, MHE_RED = 0xd8392a, MHE_GOLD = 0xf2b632, MHE_CREAM = 0xfff0cc, MHE_INK = 0x2a2220, MHE_IRON = 0x24302c, MHE_BLUE = 0x2a5fa8, MHE_STONE = 0xc9b594;
const MHE_GLOW = -6, MHE_WARM = -2, MHE_AMBER = -5;   // (tiles that shine after dark in their own colour, in lamplight, and in amber)
const MHE_BOARD = [MHE_JADE, 0x9a241c, MHE_BLUE, 0x5a3426, 0x6a2f7a], MHE_BLOOM = [0xf58aa8, MHE_GOLD, MHE_RED, 0xf4f0e6], MHE_CLOTH = [MHE_JADE, MHE_RED, MHE_BLUE, 0xe8801e];
// What each trade's picture is called, in the pictures' order.
const MHE_TRADE = ["TEA", "NOODLES", "BAKERY", "SILK", "FISH", "CLOCKS", "BOOTS", "KEYS", "RAINWEAR", "DUMPLINGS", "FLOWERS", "BOOKS"];

// ---- walls --------------------------------------------------------------------------------------
type MhePt = [number, number, number];
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
class MheWall {
  constructor(readonly s: Batch, readonly ax: number, readonly az: number, readonly dx: number, readonly dz: number, readonly len: number) {}
  at(u: number, y: number, o: number): MhePt { return [this.ax + this.dx * u - this.dz * o, y, this.az + this.dz * u + this.dx * o]; }
  // The wall that stands out from this one at u, from o0 to o1, facing back along it (k -1) or on along it (k 1).
  fin(u: number, o0: number, o1: number, k: number) { const [ax, , az] = this.at(u, 0, k > 0 ? o1 : o0); return new MheWall(this.s, ax, az, this.dz * k, -this.dx * k, o1 - o0); }
  // The same stretch seen from behind.
  back() { return new MheWall(this.s, this.ax + this.dx * this.len, this.az + this.dz * this.len, -this.dx, -this.dz, this.len); }
  q(u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) {
    this.s.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), c, tile);
  }
  // A flat that shines in its own colour after dark.
  g(u0: number, u1: number, y0: number, y1: number, o: number, c = MHE_GOLD) { this.q(u0, u1, y0, y1, o, c, MHE_GLOW); }
  // A slab from o0 to o out of the wall: its front, and those of its other faces that can be seen (`faces`
  // adds 1 for its top, 2 for its underside, 4 for its ends and 8 for its back).
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces = 7, tile = -1, o0 = 0) {
    const P = this.at.bind(this);
    this.q(u0, u1, y0, y1, o, c, tile);
    if (faces & 1) this.s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
    if (faces & 2) this.s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
    if (faces & 4) { this.s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); this.s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
    if (faces & 8) this.s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, -1);
  }
  // Picture i of the city's painted cell (src_world/art/panel-metro-metropolis-heights.ts), w wide with its
  // middle at u and its foot at y, in a frame of colour c.
  pic(u: number, y: number, w: number, o: number, i: number, c = -1, f = 0.1) {
    const h = w * 0.89, a = this.at(u - w / 2, 0, o), b = this.at(u + w / 2, 0, o);
    if (c >= 0) this.g(u - w / 2 - f, u + w / 2 + f, y - f, y + h + f, o - 0.03, c);
    this.s.wall(a[0], a[2], b[0], b[2], y, y + h, 0xffffff, panelTile("metro-metropolis-heights", "lit"), (i % 6 + 0.015) / 6, 0.97 / 6, 1 - (Math.floor(i / 6) + 0.985) / 4, 0.97 / 4);
  }
  // A word in flat strokes, its letters h tall on y, its middle at u.
  word(word: string, u: number, y: number, h: number, o: number, c: number, t = 0.17) {
    [...word].forEach((ch, n) => {
      const at = u + (n - (word.length - 1) / 2) * h * 0.74, k = h / 4, e = h * t / 2;
      for (const [a, b, p, q] of NEON_FONT[ch] ?? []) {
        const du = p - a, dv = q - b, L = Math.hypot(du, dv), x = du / L * e, z = dv / L * e, P = (i: number, j: number, m: number, g: number) => this.at(at + (i - 1) * k + m, y + j * k + g, o);
        this.s.quad(P(p, q, x + z, z - x), P(p, q, x - z, x + z), P(a, b, -x - z, x - z), P(a, b, z - x, -x - z), c, MHE_GLOW);
      }
    });
  }
  // A paper lantern or a bulb, r across its half and h tall, its middle o out from the wall.
  bead(u: number, y: number, o: number, r: number, h: number, c: number) { const [x, , z] = this.at(u, y, o); mheBead(this.s, x, y, z, r, h, c); }
  // A shop window of tins on shelves, about 2z wide and 2z tall with its foot at y.
  tins(u: number, y: number, z: number, v: number) {
    const h = z * 2, o = 0.06;
    this.q(u - z, u + z, y, y + h, o, MHE_CREAM, MHE_WARM);
    for (let r = 0; r < 3; r++) this.q(u - z, u + z, y + r * h * 0.33, y + 0.09 + r * h * 0.33, o + 0.06, 0x7a4a2a);
    const n0 = this.s.mark();
    for (let r = 0; r < 3; r++) for (let n = 0; n < 4; n++) { const m = u + (n - 1.5) * z * 0.46, y0 = y + 0.1 + r * h * 0.33; this.g(m - z * 0.17, m + z * 0.17, y0, y0 + h * (0.2 + ((n * 5 + r * 3 + v) % 3) * 0.03), o + 0.03, [...MHE_CLOTH, MHE_GOLD, 0x8a3fa0][(n * 2 + r * 3 + v) % 6]); }
    this.s.fineFrom(n0);   // (fine: what is too small to see from 110 m, geom.ts)
  }
  // A striped awning over a stretch of front, its valance lit; or, in Lantern Street's quarter, a tiled eave
  // with a row of lanterns under it.
  awning(a: number, b: number, v: number, ct: boolean) {
    if (b - a < 1) return;
    const y0 = CURB_H + 3.25, y1 = CURB_H + 3.95, o = 1.2, P = this.at.bind(this), c = MHE_CLOTH[v % 4], n = ct ? 1 : Math.max(2, Math.round((b - a) / 0.85));
    for (let i = 0; i < n; i++) {
      const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n, k = ct ? MHE_JADE : i % 2 ? MHE_CREAM : c;
      this.s.quad(P(p, y0, o), P(q, y0, o), P(q, y1, 0.04), P(p, y1, 0.04), k, MHE_GLOW);
      if (!ct) this.g(p, q, y0 - (i % 2 ? 0.22 : 0.3), y0, o, k);
    }
    this.s.quad(P(a, y0, 0.04), P(b, y0, 0.04), P(b, y0, o - 0.01), P(a, y0, o - 0.01), 0xa8642c, -1);
    if (!ct) return;
    this.g(a, b, y0 - 0.14, y0 + 0.1, o + 0.03); const m = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i < m; i++) this.bead(a + (i + 0.5) * (b - a) / m, y0 - 0.42, o - 0.2, 0.24, 0.6, i % 3 === 1 ? MHE_GOLD : MHE_RED);
  }
  // A tall sign standing out from the wall, its word read from both ways along the street.
  tall(u: number, y0: number, y1: number, i: number, v: number) {
    const w = MHE_TRADE[i], c = MHE_BOARD[v % 5], step = Math.min(1.05, (y1 - y0 - 0.5) / w.length), t = 0.15, top = y0 + 0.4 + step * w.length;
    if (step < 0.6) return false;
    this.slab(u - t, u + t, y0, top, 1.35, MHE_GOLD, 7, MHE_GLOW, 0.15);
    for (const k of [-1, 1]) { const f = this.fin(u + k * t, 0.15, 1.35, k); f.q(0.07, 1.13, y0 + 0.07, top - 0.07, 0.02, c, MHE_GLOW); const n0 = this.s.mark(); [...w].forEach((ch, n) => f.word(ch, 0.6, top - 0.2 - step * (n + 0.9), step * 0.74, 0.05, MHE_CREAM, 0.22)); this.s.fineFrom(n0); }
    return true;
  }
  // Iron balconies with flowers on them, round u on n floors; or jade ones with lanterns.
  landings(u: number, hw: number, from: number, floorH: number, n: number, ct: boolean) {
    for (let i = 0; i < n; i++) {
      const y = from + i * floorH, c = ct ? MHE_JADE : MHE_IRON, o = 1.05;
      this.slab(u - hw, u + hw, y, y + 0.14, o, c); this.slab(u - hw, u + hw, y + 0.9, y + 1.02, o, ct ? MHE_GOLD : c, 1, ct ? MHE_GLOW : -1, o - 0.1);
      const n0 = this.s.mark(); for (let k = 0; k <= 6; k++) this.q(u + (k / 3 - 1) * hw - 0.05, u + (k / 3 - 1) * hw + 0.05, y + 0.14, y + 0.95, o - 0.01, c); this.s.fineFrom(n0);
      for (const e of [-0.5, 0.5]) if (ct) this.bead(u + e * hw, y + 2.1, 0.7, 0.26, 0.64, MHE_RED); else this.g(u + (e - 0.3) * hw, u + (e + 0.3) * hw, y + 0.2, y + 0.62, o + 0.1, MHE_BLOOM[(i + (e > 0 ? 1 : 0) + Math.floor(u)) % 4]);
    }
  }
  // One large picture high on a plain brick wall, where it has room for one.
  mural(v: number, top: number, ct = false) {
    if (top > 9.2 && this.len > 8) { const b = Math.min(6, top - 6.4); this.pic(this.len / 2, 5.6, b / 0.89, 0.12, mheMural(v, ct), MHE_INK, 0.2); }
  }
}
// The painted walls' picture number v. The red lantern's is for Lantern Street's quarter (`ct`).
const mheMural = (v: number, ct: boolean) => ct ? 18 + v % 6 : [18, 19, 20, 21, 23][v % 5];
function mheWall(s: Batch, r: Rect, side: number): MheWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return new MheWall(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
// An eight-sided bead, r across its half and h tall, which shines after dark.
function mheBead(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number) {
  const K = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, MHE_GLOW);
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, c, [ax + bx, k * r * 0.6, az + bz], true); }
  s.aux.set(0, 0, -1);
}
// A four-sided gas lantern, 2k across its top, its foot at y. One on a wall `w` has no pane towards the
// wall: a camera that swings inside a house as the truck turns would see it fill the frame.
function mheGas(s: Batch, x: number, y: number, z: number, k: number, w?: MheWall) {
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, b = a + Math.PI / 2, P = (t: number, r: number, h: number): MhePt => [x + Math.cos(t) * r * k * 1.41, y + h * k, z + Math.sin(t) * r * k * 1.41];
    if (!w || Math.sin(a + 0.78) * w.dx - Math.cos(a + 0.78) * w.dz > -0.5) s.quad(P(b, 0.6, 0), P(a, 0.6, 0), P(a, 1, 2), P(b, 1, 2), 0xffd98a, MHE_GLOW);
    s.tri(...P(a, 1.15, 2), ...P(b, 1.15, 2), x, y + 2.8 * k, z, MHE_IRON, [Math.cos(a + 0.78), 1, Math.sin(a + 0.78)]);
  }
  s.box(x, y - 0.1 * k, z, k, 0.25 * k, k, MHE_IRON);
}

// ---- roofs --------------------------------------------------------------------------------------
// A wooden water tank on legs, 2k across, with a ring of lamps.
function mheTank(s: Batch, x: number, y: number, z: number, k: number, v: number) {
  const c = [0x9a6238, 0xb07a48, 0x8a4a34][v % 3], leg = k * 1.1;
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.tubeSeg(x + i * k * 0.62, y + leg / 2, z + j * k * 0.62, 0.09 * k, leg, MHE_IRON, 3);
  s.tubeSeg(x, y + leg + k, z, k, k * 2, c, 8, 0, 0, Math.PI / 8); s.cone(x, y + leg + k * 2.42, z, k * 1.12, k * 0.85, 0x4a3424, 8, 0, Math.PI / 8);
  s.aux.set(0, 0, MHE_GLOW); s.tubeSeg(x, y + leg + k * 1.9, z, k * 1.05, k * 0.16, [MHE_GOLD, MHE_RED, 0x4fc0a0][v % 3], 8, 0, 0, Math.PI / 8); s.aux.set(0, 0, -1);
  s.quad([x - k, y + leg, z - k], [x + k, y + leg, z - k], [x + k, y + leg, z + k], [x - k, y + leg, z + k], MHE_IRON, -1);
}
const mheFlat = (s: Batch, r: Rect, y: number, v: number) => s.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], CS.roofs[v % CS.roofs.length], -1);
// A flat roof behind a pressed-metal cornice on its street sides, and what stands on it: a tank, or
// washing on a line. (`low`: nothing under a billboard.)
function mheRoof(s: Batch, r: Rect, y: number, v: number, F: number[], low = false) {
  mheFlat(s, r, y, v);
  for (const f of F) {
    const w = mheWall(s, r, f), c = [0x3f6a58, 0x6a2c22, 0x2f4a6a, 0x4a3426][v % 4];
    w.slab(0.02, w.len - 0.02, y - 0.5, y + 0.45, 0.42, c, 15, -1, -0.15);
    w.g(0.05, w.len - 0.05, y - 0.3, y - 0.05, 0.44, MHE_STONE);
  }
  if (low) return;
  const W = r.x1 - r.x0, D = r.z1 - r.z0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, m = Math.min(W, D);
  if (m > 8 && v % 4 !== 3) { const k = Math.min(1.9, m * 0.17); mheTank(s, x - W * 0.2, y, z + D * 0.18, k, v); if (W > 14) mheTank(s, x + W * 0.24, y, z + D * 0.1, k * 0.85, v + 1); }
  else if (v % 2) mheTank(s, x, y, z + D * 0.12, Math.min(1.25, m * 0.2), v);
  else {   // washing on a line
    const w = Math.min(W * 0.38, 3); 
    for (const e of [-1, 1]) s.box(x + e * w, y + 0.95, z, 0.1, 1.9, 0.1, MHE_IRON);
    const n = 5; for (let i = 0; i < n; i++) { const a = x - w + (i + 0.15) * 2 * w / n, b = a + 1.5 * w / n, c = [...MHE_CLOTH, 0xf4f0e6][(i + v) % 5], d = 0.7 - (i % 2) * 0.3; for (const k of [0, 1]) s.quad([k ? b : a, y + d, z], [k ? a : b, y + d, z], [k ? a : b, y + 1.8, z], [k ? b : a, y + 1.8, z], c, MHE_GLOW); }
  }
}
// ---- fronts -------------------------------------------------------------------------------------
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function mheSpans(u0: number, u1: number, cuts: number[][]) {
  const out: [number, number][] = [];
  let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
const mheOf = (L: number[] = [], side: number, n: number) => { const out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };
const mheClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > (half ?? 0) + h);

// One street front: its plinth, the awning, the trade's name, a tall sign, and balconies over it. One window
// of the building shows what it sells and one of each front has shelves of tins. The rest are plain glass. `up` is the height of the ground floor and of each above it.
function mheFront(s: Batch, R: any, f: number, bay: number, top: number, up: [number, number], floors: number, mid = false) {
  const [x0, z0, x1, z1] = R.rect, w = mheWall(s, { x0, z0, x1, z1 }, f), L = w.len, F = R.f, v = R.v, ct = !!R.ct, doors = mheOf(R.d, f, 3), posts = mheOf(R.b, f, 2), trees = mheOf(R.t, f, 2);
  const n = Math.max(1, Math.round(L / bay)), b = L / n, h = Math.floor(hash2(Math.round(R.at![0] + x0), Math.round(R.at![1] + z0), f, 0x4e1) * 60), shut = [...doors, ...(mid ? [[L / 2, 1.4]] : [])], z = Math.min(1.25, b * 0.36), trade = v * 5 % 12;
  for (const [a, e] of mheSpans(0, L, shut.map(([u, q]) => [u, q + 0.3]))) w.slab(a, e, CURB_H, CURB_H + 0.55, 0.1, ct ? 0x9a241c : 0x4a342c, 1);
  const C = Array.from({ length: n }, (_, i) => (i + 0.45) * b).filter((u) => mheClear(u, z * 1.15 + 0.2, shut)), m = Math.floor(C.length / 2);
  C.forEach((u, i) => { if (i === m && f === F[0]) w.pic(u, CURB_H + 0.78, z * 1.96, 0.09, trade, MHE_GOLD); else if (i === m + 1) w.tins(u, CURB_H + 0.68, z, v + i); });
  const e0 = F.includes((f + 3) % 4) ? 0.45 : 0.08, e1 = F.includes((f + 1) % 4) ? 0.45 : 0.08;
  for (const [a, e] of mheSpans(e0, L - e1, posts.map(([u]) => [u, 0.35]))) w.awning(a, e, v + f, ct);
  const y = CURB_H + 4.1, word = MHE_TRADE[trade], lh = Math.min(0.62, (L - 1.4) / word.length / 0.74);
  if (top > y + 1) { w.slab(0.1, L - 0.1, y, y + 0.95, 0.12, MHE_BOARD[(v + h) % 5], 3, MHE_GLOW); const n0 = s.mark(); if (lh > 0.3) w.word(word, L / 2, y + 0.47 - lh / 2, lh, 0.15, MHE_GOLD); s.fineFrom(n0); }
  const at = [1, L - 1, L * 0.3, L * 0.7].find((u) => mheClear(u, 1, posts) && mheClear(u, 2.6, trees));
  const high = at !== undefined && floors > 2 && w.tall(at, y + 1.1, Math.min(top - 0.6, CURB_H + 14.5), trade, v + h + 2);
  if (floors > 1 && L > 5) {
    const g = at !== undefined && at > L / 2 ? -1 : 1, hw = Math.min(2.5, L / 2 - 1.7), u = L / 2 + (high ? g * 0.7 : 0);
    if (hw > 1 && mheClear(u, hw, trees)) w.landings(u, hw, CURB_H + up[0] + 0.75, up[1], Math.min(3, floors - 1), ct);
  }
  return { w, L, h, posts };
}
const mheRect = (R: any): Rect => { const [x0, z0, x1, z1] = R.rect; return { x0, z0, x1, z1 }; };
function mheHouse(R: any, s: Batch, court: boolean) {
  const r = mheRect(R), floors = R.floors, [h, up, t0] = court ? [3.4, 3.2, FACADE.PUNCHED] : [4.2, 3.4, FACADE.STOREFRONT];
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: t0, floors: 1, floorH: h }, ...(floors > 1 ? [{ tile: R.tile, floors: floors - 1, floorH: up }] : [])], R.wall, ...(court ? [R.side, FACADE.DOOR] : []));
  mheRoof(s, r, top, R.v, R.f, R.low);
  for (const f of R.f) mheFront(s, R, f, 3.4, top, [h, up], floors, court && f === R.side);
}
function mheTower(R: any, _g: Batch, s: Batch) {
  const r = mheRect(R), v = R.v, F = R.f, floors = R.floors;
  const podTop = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.ground, floors: 1, floorH: 5 }, { tile: R.podTile, floors: R.pod - 1, floorH: 3.6 }], R.wall);
  mheRoof(s, r, podTop, v, F, true);
  for (const f of F) mheFront(s, R, f, 5, podTop, [5, 3.6], R.pod);
  if (floors === undefined) return;
  let q = r, top = podTop;
  for (const [i, n] of [[R.inset, floors], ...(R.crown !== undefined ? [[2.5, R.crown]] : [])]) {
    q = { x0: q.x0 + i, z0: q.z0 + i, x1: q.x1 - i, z1: q.z1 - i }; top = facadeBox(s, q.x0, q.z0, q.x1, q.z1, top, [{ tile: R.tile, floors: n, floorH: 3.6 }], R.towerWall); mheFlat(s, q, top, 1);
    for (let k = 0; k < 4; k++) { const w = mheWall(s, q, k); w.slab(0, w.len, top - 0.9, top + 0.7, 0.4, 0x4a3426, 11, -1, -0.2); w.g(0.1, w.len - 0.1, top - 0.45, top + 0.2, 0.43, [MHE_GOLD, 0x4fc0a0, MHE_RED][v % 3]); }
  }
  // (A great painted picture on one side of the tower that looks on a street, and a tank on its top.)
  const i = R.inset, hh = Math.min(11, floors * 3.6 - 2.5);
  if (hh > 4) { const w = mheWall(s, { x0: r.x0 + i, z0: r.z0 + i, x1: r.x1 - i, z1: r.z1 - i }, F[v % F.length]), W = Math.min(hh / 0.89, w.len - 2); w.pic(w.len / 2, podTop + 1.5, W, 0.1, mheMural(v, R.ct), MHE_CREAM, 0.3); }
  const W = q.x1 - q.x0, D = q.z1 - q.z0; mheTank(s, q.x0 + W / 2, top, q.z0 + D / 2, Math.min(2.6, W * 0.2), v);
}
// A brownstone: a deep cornice, a stone hood over the door with a gas lantern on each side of it, and flower
// boxes under its windows. In every third house one window shows what the family keeps there.
function mheRow(R: any, _g: Batch, s: Batch) {
  const side = R.side, r = frontRect(side, R.a0, R.a1, R.n0, R.n0 + 10), f = FACE_OF[side], floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile, floors, floorH: 3.1 }], R.wall, f, FACADE.DOOR);
  mheRoof(s, r, top, v, [f]);
  const w = mheWall(s, r, f), L = w.len, bays = Math.max(1, Math.round(L / 3.4)), dc = Math.floor(bays / 2), door = (dc + 0.5) / bays * L, y = CURB_H + 2.85;
  w.slab(door - 1.1, door + 1.1, y, y + 0.32, 0.85, R.ct ? MHE_RED : MHE_STONE);
  const n0 = s.mark(); for (const e of [-1, 1]) {
    const [x, , z] = w.at(door + e * 0.98, 0, 0.28);
    if (R.ct) mheBead(s, x, y - 0.62, z, 0.26, 0.7, MHE_RED); else mheGas(s, x, y - 0.95, z, 0.2, w);
  }
  s.fineFrom(n0);
  for (let i = 0; i < bays; i++) if (i !== dc) {
    const u = (i + 0.5) / bays * L, c = MHE_BLOOM[(v + i) % 4];
    if (v % 3 === 0 && i === (dc ? 0 : 1)) w.pic(u, CURB_H + 1.0, 1.9, 0.1, 12 + (v / 3 + side) % 6, MHE_STONE, 0.14);
    w.slab(u - 1, u + 1, CURB_H + 0.45, CURB_H + 0.72, 0.32, 0x4a3426, 5); const n1 = s.mark(); if (!DC.plan?.climate?.snowCover) for (let k = 0; k < 4; k++) w.g(u - 0.98 + k * 0.5, u - 0.52 + k * 0.5, CURB_H + 0.7, CURB_H + 0.92 + (k % 2) * 0.08, 0.3, k % 2 ? c : 0x6fae3a); s.fineFrom(n1);
  }
  for (let i = 0; i < bays; i++) if (floors > 1) { const u = (i + 0.5) / bays * L; w.g(u - 0.82, u + 0.82, CURB_H + 3.7, CURB_H + 4.05, 0.28, MHE_BLOOM[(v + i + 1) % 4]); }
  // (One gable end in three that a cross street looks at.)
  if (v % 3 === 1) for (const e of (R.e ?? []) as number[]) mheWall(s, r, e).mural(v + e, top, R.ct);
}

// ---- the halls ----------------------------------------------------------------------------------
// Three grand buildings, each filling a block: a timber hall under a tower of tiled roofs (kind 0), a brick market
// hall that carries the town's water tanks (1), and a flower market of iron and glass under a dome (2).
// A hall's tile draws its ground floor, which the street sees close. The rest is a landmark (mheHallTop).
const MHE_HALL_Y = 5.4;   // m: the ground floor's height
const MHE_HALL_BAYS = [9, 5, 11], MHE_HALL_WALL = [0x7a2219, 0x9a4a36, 0xe6dfc8];
const MHE_GLASS = 0x2f4452, MHE_LIT = [0xffc268, 0xf0a648, 0xffd890, 0xd98c3a], MHE_LACQUER = 0xc4301f;
const mheTop = (c: number, K = DC.plan?.climate) => K?.snowCover ? seasonGround(c, K) : c;
function mheHall(R: any, _g: Batch, s: Batch) {
  const r = mheRect(R), kind = R.kind as number, n = MHE_HALL_BAYS[kind], y0 = CURB_H;
  for (let f = 0; f < 4; f++) {
    const w = mheWall(s, r, f), L = w.len, b = L / n, doors = mheOf(R.d, f, 3), shut = doors.map(([u, q]) => [u, q + 0.35]), open = (u: number, h: number) => mheClear(u, h, doors);
    w.q(0, L, y0, MHE_HALL_Y, 0, MHE_HALL_WALL[kind]);
    for (const [a, e] of mheSpans(0, L, shut)) w.slab(a, e, y0, y0 + 0.7, kind === 1 ? 0.2 : 0.3, [0xa89c88, MHE_STONE, MHE_STONE][kind], 5);
    if (kind === 0) {   // Lattice doors between red columns, under a tiled eave hung with lanterns.
      for (let i = 0; i < n; i++) for (const [a, e] of mheSpans(i * b + 0.5, (i + 1) * b - 0.5, shut)) {
        w.q(a, e, y0 + 0.8, 4.6, 0.05, MHE_GOLD); w.q(a + 0.1, e - 0.1, y0 + 0.9, 4.5, 0.08, MHE_GLASS, MHE_AMBER);
        const n0 = s.mark(), m = Math.max(1, Math.round((e - a) / 0.9));
        for (let k = 1; k < m; k++) w.q(a + (e - a) * k / m - 0.07, a + (e - a) * k / m + 0.07, y0 + 0.9, 4.5, 0.12, 0x5a1a12);
        for (const y of [1.5, 2.5, 3.5]) w.q(a, e, y0 + y - 0.07, y0 + y + 0.07, 0.11, 0x5a1a12);
        s.fineFrom(n0);
      }
      for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.42, Math.max(0.42, i * b)); if (open(u, 0.5)) { w.slab(u - 0.42, u + 0.42, y0, 5.2, 0.6, MHE_LACQUER, 4); w.slab(u - 0.55, u + 0.55, y0, y0 + 0.55, 0.72, 0xb8ac98, 5); w.g(u - 0.43, u + 0.43, 4.2, 4.5, 0.62); } }
      mheEave(w, 4.9, 6.3, 1.5, n * 3);
      for (let i = 0; i < n * 2; i++) w.bead((i + 0.5) * b / 2, 4.3, 1.15, 0.32, 0.8, i % 3 === 1 ? MHE_GOLD : MHE_RED);
    } else if (kind === 1) {   // A shop under each brick arch: a striped awning, and what it sells in crates before it.
      for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.95, Math.max(0.95, i * b)); w.slab(u - 0.95, u + 0.95, y0, MHE_HALL_Y, 0.7, 0x8a4030, 4); w.slab(u - 1.1, u + 1.1, y0, y0 + 1.1, 0.85, MHE_STONE, 5); }
      for (let i = 0; i < n; i++) {
        const u0 = Math.max(1.9, i * b + 1), u1 = Math.min(L - 1.9, (i + 1) * b - 1);
        for (const [a, e] of mheSpans(u0, u1, shut)) {
          w.q(a, e, y0 + 0.7, 3.5, 0.02, 0x24483e); const m = Math.max(1, Math.round((e - a) / 1.6));
          for (let k = 0; k < m; k++) w.q(a + (e - a) * k / m + 0.1, a + (e - a) * (k + 1) / m - 0.1, y0 + 0.8, 3.4, 0.04, MHE_GLASS, MHE_AMBER);
          w.slab(a + 0.1, e - 0.1, y0 + 0.5, y0 + 0.85, 0.75, 0x7a4a2a, 5, -1, 0.1);
          const c = Math.max(1, Math.round((e - a) / 0.7)); for (let k = 0; k < c; k++) w.slab(a + 0.15 + (e - a - 0.3) * k / c, a + 0.1 + (e - a - 0.3) * (k + 0.9) / c, y0 + 0.85, y0 + 1.08, 0.7, [0xe8801e, 0x7cb83a, MHE_RED, 0xf2d04a, 0xb04a8a][(k + i + f) % 5], 1, MHE_GLOW, 0.2);
        }
        if (i % 2 && open((u0 + u1) / 2, 1.3)) w.tins((u0 + u1) / 2, y0 + 1.1, 1.1, i + f); w.awning(u0, u1, i + f, false); w.slab(u0, u1, 4.6, MHE_HALL_Y, 0.2, 0x24483e, 1);
      }
    } else {   // Glass between slim iron columns, ferns behind it and flowers along its foot.
      for (let i = 0; i < n; i++) for (const [a, e] of mheSpans(i * b + 0.3, (i + 1) * b - 0.3, shut)) {
        w.q(a, e, y0 + 0.75, 4.5, 0.04, 0x2c5450, MHE_AMBER);
        const n0 = s.mark(); for (let k = 0; k < 5; k++) { const u = a + (e - a) * (k + 0.5) / 5, h = 1.3 + ((k * 7 + i * 3 + f) % 5) * 0.4, z = (e - a) / 8, o = 0.06 + k % 2 * 0.02; s.tri(...w.at(u - z, y0 + 0.75, o), ...w.at(u + z, y0 + 0.75, o), ...w.at(u + (k % 2 ? 0.2 : -0.2), y0 + 0.75 + h, o), [0x2f6a3a, 0x4a8a3c, 0x245a40][(k + i) % 3], [-w.dz, 0, w.dx]); }
        w.q((a + e) / 2 - 0.05, (a + e) / 2 + 0.05, y0 + 0.75, 4.5, 0.1, 0xe6dfc8); w.q(a, e, 3.3, 3.42, 0.1, 0xe6dfc8); s.fineFrom(n0);
        const c = Math.max(1, Math.round((e - a) / 0.6)); for (let k = 0; k < c; k++) w.slab(a + (e - a) * k / c, a + (e - a) * (k + 1) / c, y0 + 0.7, y0 + 1 + (k % 2) * 0.12, 0.55, MHE_BLOOM[(k + i + f) % 4], 5, MHE_GLOW);
      }
      for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.3, Math.max(0.3, i * b)); if (open(u, 0.4)) { w.slab(u - 0.28, u + 0.28, y0, 4.9, 0.45, 0xf4efdc, 4); w.slab(u - 0.4, u + 0.4, 4.3, 4.55, 0.55, MHE_GOLD, 6, MHE_GLOW); } }
      w.slab(0, L, 4.6, MHE_HALL_Y, 0.5, 0x2f7a66, 3); w.g(0, L, 4.6, 4.75, 0.53);
      for (let i = 0; i < n; i++) if (i % 2) w.bead((i + 0.5) * b, 4.2, 0.5, 0.24, 0.5, 0xffd98a);
    }
  }
}
// A tiled eave along a whole wall, from o out at y0 up to the wall at y1, mitred with the next wall's.
function mheEave(w: MheWall, y0: number, y1: number, o: number, n: number) {
  const L = w.len, U = (k: number, q: number) => -q + (L + 2 * q) * k / n;
  for (let i = 0; i < n; i++) w.s.quad(w.at(U(i, o), y0, o), w.at(U(i + 1, o), y0, o), w.at(U(i + 1, 0), y1, 0), w.at(U(i, 0), y1, 0), mheTop(i % 2 ? 0x2f9c7c : 0x24806a), -1);
  w.g(-o, L + o, y0 - 0.22, y0 + 0.06, o + 0.02); w.s.quad(w.at(0, y0 - 0.1, 0), w.at(L, y0 - 0.1, 0), w.at(L + o, y0 - 0.1, o), w.at(-o, y0 - 0.1, o), 0x8a2a1c, -1);
}

// What a landmark's parts are drawn with: its solid (`lit` false) or its lights, which lie just in front of the
// solid's glass and behind its bars.
const mheBox = (h: number, x = 0, z = 0): Rect => ({ x0: x - h, x1: x + h, z0: z - h, z1: z + h });
const mheLit = (k: number) => MHE_LIT[((k * 7) % 11 + 11) % 4];
function mhePane(w: MheWall, lit: boolean, u0: number, u1: number, y0: number, y1: number, o: number, k = 0) { w.q(u0, u1, y0, y1, lit ? o + 0.12 : o, lit ? mheLit(k) : MHE_GLASS); }
// The top half of a disc, r across its half, flat on a wall.
function mheFan(w: MheWall, u: number, y: number, r: number, o: number, c: number, n = r > 3 ? 12 : r > 1.2 ? 8 : 5) {
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI, e = (i + 1) / n * Math.PI; w.s.tri(...w.at(u, y, o), ...w.at(u + Math.cos(a) * r, y + Math.sin(a) * r, o), ...w.at(u + Math.cos(e) * r, y + Math.sin(e) * r, o), c, [-w.dz, 0, w.dx]); }
}
// A round-headed window 2r wide from y0, its arch springing at y1, in a surround `t` wide (0: none), with m - 1 bars.
function mheArch(w: MheWall, lit: boolean, u: number, y0: number, y1: number, r: number, o: number, t: number, c: number, bar: number, m: number) {
  if (!lit && t) { w.q(u - r - t, u + r + t, y0, y1, o, c); mheFan(w, u, y1, r + t, o, c); }
  mhePane(w, lit, u - r, u + r, y0, y1, o + 0.04, Math.round(u)); mheFan(w, u, y1, r, o + (lit ? 0.16 : 0.04), lit ? mheLit(Math.round(u)) : MHE_GLASS);
  if (lit) return;
  for (let i = 1; i < m; i++) { const x = (i / m * 2 - 1) * r; w.q(u + x - 0.1, u + x + 0.1, y0, y1 + Math.sqrt(r * r - x * x) * 0.97, o + 0.28, bar); }
  w.q(u - r, u + r, y1 - 0.14, y1 + 0.14, o + 0.28, bar);
}
// A tiled roof all round a square tower: from its eave, e from the middle at y, up to i from the middle h higher,
// its corners turned up. After dark its eave is a line of light with a lantern at each corner.
function mheHip(b: Batch, lit: boolean, e: number, i: number, y: number, h: number, K: CityPlan["climate"], n = 8) {
  const up = Math.min(1.9, h * 0.4), P = (f: number, u: number, t: number, o = 0, dy = 0): MhePt => {
    const q = (e + (i - e) * t) * (1 + 0.05 * u ** 4 * (1 - t)) + o, x = u * q; return [[x, 0, q], [q, 0, -x], [-x, 0, -q], [-q, 0, x]][f].map((v, k) => k === 1 ? y + dy + h * t ** 1.5 + up * Math.abs(u) ** 3 * (1 - t) ** 2 : v) as MhePt;
  };
  for (let f = 0; f < 4; f++) {
    for (let k = 0; k < n; k++) {
      const a = k / n * 2 - 1, c = (k + 1) / n * 2 - 1, col = mheTop(k % 2 ? 0x2f9c7c : 0x24806a, K);
      if (lit) { b.quad(P(f, a, 0, 0.15, -0.42), P(f, c, 0, 0.15, -0.42), P(f, c, 0, 0.15, -0.1), P(f, a, 0, 0.15, -0.1), MHE_GOLD, -1); continue; }
      for (const [t, v] of [[0, 0.4], [0.4, 1]]) b.quad(P(f, a, t), P(f, c, t), P(f, c, v), P(f, a, v), col, -1);
      b.quad(P(f, a, 0, 0, -0.5), P(f, c, 0, 0, -0.5), P(f, c, 0), P(f, a, 0), MHE_GOLD, -1);
      b.quad(P(f, a, 1, 0, -h), P(f, c, 1, 0, -h), P(f, c, 0, 0, -0.5), P(f, a, 0, 0, -0.5), 0x8a2a1c, -1);
    }
    const [x, yc, z] = P(f, 1, 0, -0.5, -1.4), r = Math.min(0.55, e * 0.05); mheBead(b, x, yc, z, r, r * 2.6, MHE_RED);
  }
}
// A vat of cedar staves on legs: r across its half and h tall with its foot at y, hooped, under a shingled cone
// and a ring of lamps. Its name, if it has one, goes round it twice.
function mheVat(b: Batch, lit: boolean, x: number, y: number, z: number, r: number, h: number, legs: number, K: CityPlan["climate"], name = "") {
  const n = r > 5 ? 24 : 12, P = (i: number, q: number, v: number): MhePt => [x + Math.sin(i / n * Math.PI * 2) * q, v, z + Math.cos(i / n * Math.PI * 2) * q], cone = r * 0.75;
  const ring = (q: number, y0: number, y1: number, c: number) => { for (let i = 0; i < n; i++) b.quad(P(i, q, y0), P(i + 1, q, y0), P(i + 1, q, y1), P(i, q, y1), c, -1); };
  if (lit) ring(r + 0.45, y + h - 0.5, y + h - 0.1, MHE_GOLD);
  else {
    for (let i = 0; i < n; i++) {
      b.quad(P(i, r, y), P(i + 1, r, y), P(i + 1, r, y + h), P(i, r, y + h), i % 2 ? 0xa86c3e : 0x97602f, -1);
      b.tri(...P(i, r * 1.1, y + h - 0.2), ...P(i + 1, r * 1.1, y + h - 0.2), x, y + h + cone, z, mheTop(i % 2 ? 0x4a3628 : 0x5c4432, K), [Math.sin((i + 0.5) / n * Math.PI * 2), 1, Math.cos((i + 0.5) / n * Math.PI * 2)]);
      b.tri(...P(i, r, y), ...P(i + 1, r, y), x, y, z, MHE_IRON, [0, -1, 0]);
    }
    for (const k of r > 5 ? [0.05, 0.22, 0.78] : [0.1, 0.5]) ring(r + 0.1, y + h * k, y + h * k + 0.35, MHE_IRON);
    ring(r + 0.3, y + h - 0.6, y + h, 0x7a4a2a);
    b.cone(x, y + h + cone + r * 0.08, z, r * 0.1, r * 0.35, MHE_GOLD, 6);
    const m = r > 5 ? 8 : 4, o = r * 0.82; b.box(x, y - 0.3, z, r * 1.6, 0.6, r * 1.6, MHE_IRON);
    for (let i = 0; i < m; i++) { const [a, , c] = P((i + 0.5) / m * n, o, 0); b.box(a, y - legs / 2, c, r * 0.09, legs, r * 0.09, MHE_IRON); }
  }
  const t = h * 0.36, step = t * 0.86 / r;
  for (const turn of [Math.PI / 4, -Math.PI * 3 / 4]) [...name].forEach((ch, i) => {   // (each letter on a flat of its own)
    const a = turn + (i - (name.length - 1) / 2) * step, c = Math.cos(a), q = Math.sin(a), R = r + 0.2 + (lit ? 0.12 : 0), w = new MheWall(b, x + q * R - c * t / 2, z + c * R + q * t / 2, c, -q, t);
    w.word(ch, t / 2, y + h * 0.33, t, 0, lit ? MHE_GOLD : MHE_CREAM, 0.24);
  });
}
// A glass dome on iron ribs: r across its half at y and h to its crown, in n panes round and m up.
function mheDome(b: Batch, lit: boolean, x: number, y: number, z: number, r: number, h: number, n: number, m: number) {
  const P = (i: number, j: number, o: number): MhePt => { const a = i / n * Math.PI * 2, e = j / m * Math.PI / 2, q = Math.cos(e) * r * (1 + 0.1 * Math.sin(2 * e)); return [x + Math.sin(a) * (q + o * Math.cos(e)), y + Math.sin(e) * (h + o), z + Math.cos(a) * (q + o * Math.cos(e))]; };
  const t = 0.16 * n / 2 / Math.PI / r;   // (half a rib, in panes)
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const face = [Math.sin((i + 0.5) / n * Math.PI * 2), 0.6, Math.cos((i + 0.5) / n * Math.PI * 2)] as const, flat = (p: MhePt, q: MhePt, u: MhePt, v: MhePt, c: number) => { b.tri(...p, ...q, ...u, c, face); if (j < m - 1) b.tri(...p, ...u, ...v, c, face); };
    flat(P(i, j, lit ? 0.12 : 0), P(i + 1, j, lit ? 0.12 : 0), P(i + 1, j + 1, lit ? 0.12 : 0), P(i, j + 1, lit ? 0.12 : 0), lit ? [0xffdc90, 0xffc868, 0xf2ac4c, 0xe09440, 0xc87c34][j] : i % 2 ? 0x4f7f86 : 0x447078);
    if (lit) continue;
    const k = Math.min(0.45, t / Math.max(0.2, Math.cos((j + 0.5) / m * Math.PI / 2)));
    b.quad(P(i - k, j, 0.25), P(i + k, j, 0.25), P(i + k, j + 1, 0.25), P(i - k, j + 1, 0.25), 0xf4efdc, -1);
    if (j) b.quad(P(i, j - 0.05, 0.28), P(i + 1, j - 0.05, 0.28), P(i + 1, j + 0.05, 0.28), P(i, j + 0.05, 0.28), j === 1 ? MHE_GOLD : 0xf4efdc, -1);
  }
}
function mheHallTop(b: Batch, half: number, kind: number, lit: boolean, K: CityPlan["climate"]) {
  const H = half, n = MHE_HALL_BAYS[kind], Y = MHE_HALL_Y, sides = (h: number, fn: (w: MheWall, f: number) => void, x = 0, z = 0) => { for (let f = 0; f < 4; f++) fn(mheWall(b, mheBox(h, x, z), f), f); };
  if (!lit) sides(H - 0.12, (w) => w.q(0, w.len, 0, Y, 0, MHE_HALL_WALL[kind]));
  if (kind === 0) {
    // A storey of lattice windows between red columns, its foot at y.
    const storey = (h: number, m: number, y: number, t: number) => sides(h, (w, f) => {
      const L = w.len, d = L / m, p = Math.min(0.45, d * 0.12);
      if (!lit) { w.q(0, L, y, y + t, 0, 0x7a2219); w.slab(-0.05, L + 0.05, y + t - 0.9, y + t, 0.35, MHE_BLUE, 2); }
      for (let i = 0; i < m; i++) {
        const a = i * d + p + 0.2, e = (i + 1) * d - p - 0.2, y0 = y + t * 0.16, y1 = y + t - 1.2; mhePane(w, lit, a, e, y0, y1, 0.05, i + f * 3 + Math.round(y));
        if (!lit) { for (const k of [1, 2]) w.q(a + (e - a) * k / 3 - 0.08, a + (e - a) * k / 3 + 0.08, y0, y1, 0.3, 0x5a1a12); w.q(a, e, (y0 + y1) / 2 - 0.08, (y0 + y1) / 2 + 0.08, 0.31, 0x5a1a12); w.q((i + 0.3) * d, (i + 0.7) * d, y + t - 0.7, y + t - 0.25, 0.38, i % 2 ? MHE_GOLD : MHE_JADE); }
      }
      if (!lit) for (let i = 0; i <= m; i++) { const u = Math.min(L - p, Math.max(p, i * d)); w.slab(u - p, u + p, y, y + t - 0.9, 0.6, MHE_LACQUER, 4); }
    });
    storey(H, n, Y, 6.6);
    mheHip(b, lit, H + 2.4, 11.6, 12, 6.2, K, 12);
    sides(H, (w) => {   // The gable over the middle of each side, and the hall's name under it.
      const u = w.len / 2, o = 0.75, e = lit ? 0.14 : 0, y = 12.2, t = 19.6, q = 8.2, P = (a: number, v: number, k: number) => w.at(u + a, v, k), up = [-w.dz, 0.4, w.dx] as const;
      w.q(u - 7.2, u + 7.2, 7.2, 9.7, o + e, MHE_GOLD); if (!lit) { w.q(u - 7, u + 7, 7.4, 9.5, o + 0.04, 0x1c3f7a); }
      if (lit) w.q(u - 7, u + 7, 7.4, 9.5, o + 0.2, 0x1c2f5a);
      w.word("LANTERN HALL", u, 7.75, 1.4, o + (lit ? 0.28 : 0.1), MHE_GOLD, 0.22);
      if (!lit) {
        b.tri(...P(-q, y, 1.4), ...P(q, y, 1.4), ...P(0, t - 0.6, 1.4), 0x9a1f16, up); mheFan(w, u, y + 1.1, 2.5, 1.5, MHE_GOLD, 8);
        for (const k of [-1, 1]) {   // (its roof runs back into the hall's)
          b.tri(...P(k * (q + 1.6), y - 0.5, 2.4), ...P(0, t, 2.4), ...P(0, t, -9), mheTop(0x2f9c7c, K), [k * w.dx, 1, k * w.dz]); b.tri(...P(k * (q + 1.6), y - 0.5, 2.4), ...P(0, t, -9), ...P(k * (q + 1.6), y - 0.5, -2), mheTop(0x24806a, K), [k * w.dx, 1, k * w.dz]);
        }
      }
      for (const k of [-1, 1]) { const a = P(k * (q + 1.6), y - 1.1, 2.4 + e), c = P(0, t - 0.75, 2.4 + e), d = P(0, t, 2.4 + e), g = P(k * (q + 1.6), y - 0.5, 2.4 + e); b.tri(...a, ...c, ...d, MHE_GOLD, up); b.tri(...a, ...d, ...g, MHE_GOLD, up); }
      mheFan(w, u, y + 1.1, 2.1, lit ? 1.66 : 1.54, lit ? MHE_LIT[0] : MHE_GLASS, 8);
    });
    storey(11.6, 5, 17.8, 5.2); mheHip(b, lit, 15.2, 7.4, 23, 4.2, K);
    let y = 27;
    for (const [h, m] of [[7.4, 3], [6.5, 3], [5.6, 3], [4.7, 3]]) { const last = h < 5; storey(h, m, y, 4.4); mheHip(b, lit, h + 2.8, last ? 0.4 : h - 0.9, y + 4.4, last ? 5.6 : 2.3, K, 6); y += 6.6; }
    y += 3.4; if (!lit) { b.cyl(0, y + 3, 0, 0.3, 8, MHE_GOLD, 6); for (let i = 0; i < 4; i++) b.cyl(0, y + 1.2 + i * 1.3, 0, 1.3 - i * 0.22, 0.35, MHE_GOLD, 8); }
    mheBead(b, 0, y + 7.4, 0, 0.9, 2.2, MHE_GOLD);
  } else if (kind === 1) {
    const d = 2 * H / n, brick = 0x9a4a36, dark = 0x8a4030, iron = 0x24483e;
    sides(H, (w, f) => {
      const L = w.len, y1 = 8.4, r = d / 2 - 1.5;
      if (!lit) w.q(0, L, Y, 15, 0, brick);
      for (let i = 0; i < n; i++) mheArch(w, lit, (i + 0.5) * d, Y, y1, r, 0.06, 0.6, MHE_STONE, iron, 6);
      if (lit) return;
      for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.95, Math.max(0.95, i * d)); w.slab(u - 0.95, u + 0.95, Y, 13, 0.7, dark, 4); w.slab(u - 1.1, u + 1.1, 8.1, 8.7, 0.85, MHE_STONE, 7); }
      w.slab(0, L, 13, 15.4, 0.75, MHE_STONE, 2); w.slab(-0.9, L + 0.9, 15.4, 16.2, 1.2, dark, 7);
      for (let i = 0; i < 24; i++) w.q((i + 0.25) * L / 24, (i + 0.75) * L / 24, 14.9, 15.4, 0.95, dark);
      w.word("TANK ROW MARKET", L / 2, 13.35, 1.3, 0.8, 0x6a2c22, 0.22);
    });
    if (lit) sides(H, (w) => w.word("TANK ROW MARKET", w.len / 2, 13.35, 1.3, 0.94, MHE_GOLD, 0.22)); else mheFlat(b, mheBox(H), 16, 1);
    const m = H - 3.6;
    for (const [x, z] of [[m, m], [m, -m], [-m, -m], [-m, m]]) {   // A brick turret under a tank on each corner.
      sides(3.5, (w) => {
        if (!lit) { w.q(0, 7, 16, 21.6, 0, brick); w.slab(-0.4, 7.4, 21.6, 22.4, 0.4, MHE_STONE, 7); }
        for (const u of [2.1, 4.9]) mheArch(w, lit, u, 17.2, 19.2, 0.8, 0.05, 0.3, MHE_STONE, iron, 1);
      }, x, z);
      if (!lit) mheFlat(b, mheBox(3.5, x, z), 22.4, 1);
      mheVat(b, lit, x, 24, z, 3, 5.4, 1.7, K);
    }
    sides(11, (w) => {   // The lantern storey that lights the hall, with the great tank on it.
      if (!lit) { w.q(0, 22, 16, 22, 0, dark); w.slab(-0.5, 22.5, 22, 22.9, 0.5, MHE_STONE, 7); }
      for (let i = 0; i < 5; i++) mheArch(w, lit, (i + 0.5) * 4.4, 17.3, 19.3, 1.4, 0.05, 0.35, MHE_STONE, iron, 3);
    });
    if (!lit) mheFlat(b, mheBox(11), 22.8, 1);
    mheVat(b, lit, 0, 31, 0, 9, 13, 8.4, K, "MARKET");
  } else {
    const cream = 0xf4efdc, d = 2 * H / n;
    sides(H, (w) => {
      const L = w.len, mid = L / 2;
      if (!lit) { w.q(0, L, Y, 11.4, 0, 0xe6dfc8); w.slab(-0.2, L + 0.2, 10.4, 11.4, 0.6, 0x2f7a66, 3); w.q(-0.2, L + 0.2, 11.1, 11.4, 0.64, MHE_GOLD); }
      for (let i = 0; i < n; i++) { if (Math.abs(i - 5) < 2) continue; mheArch(w, lit, (i + 0.5) * d, Y + 0.3, 8.4, d / 2 - 0.45, 0.05, 0, cream, cream, 3); }
      if (!lit) for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.3, Math.max(0.3, i * d)); w.slab(u - 0.28, u + 0.28, Y, 10.4, 0.45, cream, 4); }
      // The great arch over the middle of each side.
      if (!lit) { w.slab(mid - 6.4, mid + 6.4, Y, 11.6, 0.9, 0x2f7a66, 4); mheFan(w, mid, 11.6, 6.4, 0.9, 0x2f7a66, 14); mheFan(w, mid, 11.6, 6, 0.94, MHE_GOLD, 14); w.s.quad(w.at(mid - 6.4, 11.6, -4), w.at(mid + 6.4, 11.6, -4), w.at(mid + 6.4, 11.6, 0.9), w.at(mid - 6.4, 11.6, 0.9), 0x2f7a66, -1); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, e = (i + 1) / 10 * Math.PI, A = (q: number, o: number) => w.at(mid + Math.cos(q) * 6.4, 11.6 + Math.sin(q) * 6.4, o); b.tri(...A(a, 0.9), ...A(e, 0.9), ...A(e, -6), 0x447078, [w.dx * Math.cos(a), Math.sin(a) + 0.2, w.dz * Math.cos(a)]); b.tri(...A(a, 0.9), ...A(e, -6), ...A(a, -6), 0x447078, [w.dx * Math.cos(a), Math.sin(a) + 0.2, w.dz * Math.cos(a)]); } }
      mheArch(w, lit, mid, Y + 1.9, 11.6, 5.5, 0.96, 0, cream, cream, 8);
      if (!lit) { for (const a of [0.25, 0.5, 0.75]) { const c = Math.cos(a * Math.PI), q = Math.sin(a * Math.PI); b.quad(w.at(mid - q * 0.12, 11.6 + c * 0.12, 1.28), w.at(mid + q * 0.12, 11.6 - c * 0.12, 1.28), w.at(mid + c * 5.5 + q * 0.12, 11.6 + q * 5.5 - c * 0.12, 1.28), w.at(mid + c * 5.5 - q * 0.12, 11.6 + q * 5.5 + c * 0.12, 1.28), cream, -1); } w.slab(mid - 6.4, mid + 6.4, Y, 7.1, 1, 0x2f7a66, 7); }
      w.word("FLOWER MARKET", mid, 5.75, 1.05, lit ? 1.2 : 1.06, lit ? MHE_LIT[2] : MHE_GOLD, 0.22);
    });
    // Glass roofs up to the drum, a small dome on each corner and the great one in the middle.
    for (let f = 0; f < 4; f++) {
      const w = mheWall(b, mheBox(H), f), t = mheWall(b, mheBox(13.6), f), o = lit ? 0.14 : 0;
      for (let i = 0; i < 8; i++) b.quad(w.at(i / 8 * w.len, 11.4 + o, 0), w.at((i + 1) / 8 * w.len, 11.4 + o, 0), t.at((i + 1) / 8 * t.len, 15.6 + o, 0), t.at(i / 8 * t.len, 15.6 + o, 0), lit ? [0x8a5c28, 0x6e4820][i % 2] : i % 2 ? 0x4f7f86 : 0x447078, -1);
    }
    for (const [x, z] of [[H - 4.4, H - 4.4], [H - 4.4, 4.4 - H], [4.4 - H, 4.4 - H], [4.4 - H, H - 4.4]]) {
      sides(4.1, (w) => { if (!lit) { w.q(0, 8.2, 11.4, 15.4, 0, 0xe6dfc8); w.slab(-0.3, 8.5, 15.2, 15.8, 0.3, 0x2f7a66, 7); } for (const u of [1.5, 4.1, 6.7]) mheArch(w, lit, u, 12, 13.6, 0.9, 0.05, 0, cream, cream, 1); }, x, z);
      mheDome(b, lit, x, 15.8, z, 3.9, 4.6, 10, 3); if (!lit) b.cone(x, 21.3, z, 0.4, 2.4, MHE_GOLD, 5);
    }
    const N = 20, R = 13.4, at = (i: number, r: number, y: number): MhePt => [Math.sin(i / N * Math.PI * 2) * r, y, Math.cos(i / N * Math.PI * 2) * r];
    for (let i = 0; i < N; i++) {
      const [ax, , az] = at(i, R, 0), [cx, , cz] = at(i + 1, R, 0), len = Math.hypot(cx - ax, cz - az), w = new MheWall(b, ax, az, (cx - ax) / len, (cz - az) / len, len);
      if (!lit) { w.q(0, len, 13, 21, 0, 0xe6dfc8); w.slab(0, len, 20.2, 21, 0.6, 0x2f7a66, 3); w.q(0, len, 20.8, 21.05, 0.64, MHE_GOLD); w.slab(-0.25, 0.25, 15, 20.2, 0.4, cream, 4); }
      mheArch(w, lit, len / 2, 15.8, 18, 1.35, 0.05, 0, cream, cream, 2);
    }
    mheDome(b, lit, 0, 21, 0, 13, 14, N, 5);
    sides(1.9, (w) => { if (!lit) { w.q(0, 3.8, 34, 38.4, 0, cream); w.slab(-0.4, 4.2, 38.2, 38.8, 0.4, 0x2f7a66, 7); } mheArch(w, lit, 1.9, 35.4, 37, 0.9, 0.05, 0, cream, cream, 1); });
    mheDome(b, lit, 0, 38.8, 0, 2.1, 2.6, 8, 2); if (!lit) b.cone(0, 43, 0, 0.4, 4, MHE_GOLD, 5); else mheBead(b, 0, 45.2, 0, 0.6, 1.4, MHE_GOLD);
  }
}

// ---- docks and works ----------------------------------------------------------------------------
function mheDock(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = mheWall(s, W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0, y0 = P + 0.06, y1 = P + H - 0.12;
  // One shut door, beside a used one where it can be, is painted in broad stripes round what the house deals in.
  // (docksite.ts buildDockSite leaves some doors part open, by the same number as here.)
  const shut = L.bays.map((_, i) => i).filter((i) => !used.includes(i) && (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18 || used.some((q) => Math.abs(q - i) <= 1))).sort((i, j) => Math.abs(i - used[0]) - Math.abs(j - used[0]));
  if (shut.length) {
    const u = U(L.bays[shut[0]]), pw = Math.min(dw * 1.6, (y1 - y0 - 0.5) / 0.89), c = MHE_CLOTH[v % 4];
    for (let k = 0; k < 4; k++) w.g(u - dw + 0.04, u + dw - 0.04, y0 + k * (y1 - y0) / 4, y0 + (k + 1) * (y1 - y0) / 4, 0.12, k % 2 ? MHE_CREAM : c);
    w.pic(u, (y0 + y1) / 2 - pw * 0.445, pw, 0.138, v % 12);
  }
  // Lamps and stripes along the platform's face, and a long board of what the house deals in over the doors.
  const face = mheWall(s, frontRect(side, L.a0, L.a1, L.edge, L.wall), f), yb = P + H + 1.1;
  face.g(0.05, face.len - 0.05, 0.15, 0.45, 0.03);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  const [a, b] = mheSpans(0.1, w.len - 0.1, cut).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] ?? [0, 0];
  if (t.top > yb + 1.7 && b - a > 3) {
    const text = MHE_TRADE[v % 12], lh = Math.min(0.9, (b - a - 1.4) / text.length / 0.74);
    w.g(a, b, yb, yb + 1.6, 0.09, MHE_BOARD[v % 5]); w.g(a, b, yb - 0.12, yb, 0.12);
    if (lh > 0.4) w.word(text, (a + b) / 2, yb + 0.8 - lh / 2, lh, 0.12, MHE_CREAM);
  }
  const m = (t.x0 + t.x1) / 2, q = (t.z0 + t.z1) / 2; if (t.top < 16) { mheTank(s, m - 5, t.top, q, 2, v); mheTank(s, m + 5, t.top, q + 2, 1.6, v + 1); }
  mheWall(s, W, (f + 1 + v % 3) % 4).mural(v, t.top);
}
function mheWorks(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const r = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, v = Math.floor(t.top * 100);
  mheWall(s, r, (R.yardSide + 1 + v % 3) % 4).mural(v, t.top);
}
// A picture on a garage's stair tower, over the door to its roof.
function mheGarageArt(R: any, _g: Batch, s: Batch) {
  const side = R.side; mheWall(s, frontRect(side, 29.5, 35.5, 40.2, 41.97), FACE_OF[side]).pic(3, GARAGE_H + 3.3, 2.6, 0.08, mheMural(R.v, false), MHE_RED);
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a gas lantern on an iron post, and a basket of flowers round it.
function mheLamp(s: Batch, x: number, z: number) {
  pavementObstacle(x, z, 0.2);
  const i = Math.floor(hash2(Math.round(x * 7), Math.round(z * 7), 0, 0x93) * 24), snow = DC.plan?.climate?.snowCover;
  s.tubeSeg(x, 3.2, z, 0.1, 6.2, MHE_IRON, 5);
  mheGas(s, x, 6.3, z, 0.44);
  mheBead(s, x, 5.3, z, 0.6, 1.1, snow ? MHE_CREAM : MHE_BLOOM[i % 4]);
}
// A rose of brick, r from its middle to its edge: petals round a hub, in a ring.
const MHE_ROSE = [[0x9a4434, 0xd0a878, 0x5a2c24], [0x2f7a66, 0xd8c08a, 0x234a40], [0xb0702c, 0xe0c898, 0x5a3426]];
function mheRoseAt(b: Batch, x: number, y: number, z: number, r: number, v: number) {
  const [c, d, e] = MHE_ROSE[v % 3], n = 16, P = (i: number, k: number, up: number): MhePt => [x + Math.cos(i * Math.PI / 8) * r * k, y + up, z + Math.sin(i * Math.PI / 8) * r * k];
  for (let i = 0; i < n; i++) b.tri(x, y, z, ...P(i, 1, 0), ...P(i + 1, 1, 0), i % 2 ? e : d);
  for (let i = 0; i < 8; i++) { b.tri(...P(i * 2, 0.2, 0.022), ...P(i * 2 + 1, 0.55, 0.022), ...P(i * 2, 0.9, 0.022), c); b.tri(...P(i * 2, 0.2, 0.022), ...P(i * 2, 0.9, 0.022), ...P(i * 2 - 1, 0.55, 0.022), c); }
}
// A market stall, its counter towards the road, under a striped roof with its trade's board on top.
function mheStall(R: any, _g: Batch, s: Batch) {
  const v = R.v, c = MHE_CLOTH[v % 4], w = new MheWall(s, 1.5, -0.75, -1, 0, 3), y = CURB_H;
  s.box(0, y + 0.45, -0.35, 2.8, 0.9, 0.8, MHE_BOARD[v % 5]);
  for (const x of [-1.4, 1.4]) s.box(x, y + 1.2, 0.6, 0.1, 2.4, 0.1, MHE_IRON);
  for (let i = 0; i < 5; i++) { w.g(0.2 + i * 0.52, 0.68 + i * 0.52, y + 0.9, y + 1.12 + (i % 2) * 0.1, 0.02, [0xe8801e, 0x7cb83a, MHE_RED, 0xf2d04a, 0xb04a8a][(i + v) % 5]); }
  for (let i = 0; i < 6; i++) { const a = -1.6 + i * 3.2 / 6, b = a + 3.2 / 6, k = i % 2 ? MHE_CREAM : c; for (const e of [-1, 1]) { const Q: MhePt[] = [[e < 0 ? b : a, y + 2.3, e], [e < 0 ? a : b, y + 2.3, e], [e < 0 ? a : b, y + 2.95, 0], [e < 0 ? b : a, y + 2.95, 0]]; s.quad(Q[0], Q[1], Q[2], Q[3], k, MHE_GLOW); } }
  s.quad([-1.6, y + 2.28, -1], [1.6, y + 2.28, -1], [1.6, y + 2.28, 1], [-1.6, y + 2.28, 1], 0xffe2a0, MHE_WARM);
  const b = new MheWall(s, 1.5, 0, -1, 0, 3); for (const q of [b, b.back()]) q.pic(1.5, y + 2.95, 1.9, 0.06, (v * 5) % 12, MHE_GOLD);
  for (const e of [-1.15, 1.15]) mheBead(s, e, y + 1.95, -0.85, 0.2, 0.5, R.ct ? MHE_RED : 0xffb04a);
}

// ---- over the streets ---------------------------------------------------------------------------
const MHE_ARCH = ["TANK ROW", "THE STOOPS", "GINKGO WALK", "MARKET ROW", "LAMPLIGHT", "KITE HILL"];
// A tiled roof with turned-up corners, its ridge along z: dx by dz across its eaves at y, h to its ridge.
function mheTiles(b: Batch, z: number, dx: number, dz: number, y: number, h: number) {
  const A: MhePt = [0, y + h, z - dz * 0.34], B: MhePt = [0, y + h, z + dz * 0.34], up = h * 0.42;
  for (const k of [-1, 1]) {
    const C: MhePt = [k * dx / 2, y + up, z - dz / 2], D: MhePt = [k * dx / 2, y + up, z + dz / 2], M0: MhePt = [k * dx * 0.46, y, z - dz * 0.3], M1: MhePt = [k * dx * 0.46, y, z + dz * 0.3], f = [k, 0.8, 0] as const;
    for (const [p, q, r, c] of [[A, B, M1, 0x2f9c7c], [A, M1, M0, 0x2f9c7c], [A, M0, C, 0x24806a], [B, D, M1, 0x24806a]] as const) b.tri(...p, ...q, ...r, c, f);
    for (const [p, q] of [[M0, M1], [C, M0], [M1, D]]) b.quad([p[0], p[1] - 0.22, p[2]], [q[0], q[1] - 0.22, q[2]], q, p, MHE_GOLD, MHE_GLOW), b.quad(p, q, [q[0], q[1] - 0.22, q[2]], [p[0], p[1] - 0.22, p[2]], MHE_GOLD, MHE_GLOW);
  }
  for (const [p, e] of [[A, -1], [B, 1]] as const) b.tri(...p, dx / 2, y + up, z + e * dz / 2, -dx / 2, y + up, z + e * dz / 2, 0x24806a, [0, 0.5, e]);
  b.box(0, y + h + 0.1, z, 0.3, 0.3, dz * 0.72, MHE_GOLD);
}
// The timber gate of Lantern Street: two red posts, banded beams with the street's name on both faces, three
// tiled roofs over them and a row of lanterns under them. It is drawn about a street's middle, x along it.
function mheTimberGate(b: Batch, half: number) {
  for (const z of [-half, half]) { b.box(0, 5, z, 0.74, 8, 0.74, 0xc4301f); b.box(0, 6.4, z, 0.86, 0.3, 0.86, MHE_GOLD); }
  const L = half * 2;
  b.box(0, 7.35, 0, 0.6, 0.5, L + 1.6, MHE_JADE); b.box(0, 8.25, 0, 0.5, 1.3, L, 0x9a1f16); b.box(0, 9.05, 0, 0.7, 0.35, L + 1.6, MHE_BLUE);
  for (const k of [-1, 1]) {
    const w = new MheWall(b, 0, k * half, 0, -k, L), n = 11;
    for (let i = 0; i < n; i++) { w.g((i + 0.2) * L / n, (i + 0.8) * L / n, 7.2, 7.5, 0.33, i % 2 ? MHE_RED : MHE_GOLD); }
    w.g(half - 5.5, half + 5.5, 7.66, 8.84, 0.3, MHE_GOLD); w.g(half - 5.4, half + 5.4, 7.76, 8.74, 0.33, 0x1c3f7a); w.word("LANTERN STREET", half, 7.93, 0.64, 0.36, MHE_GOLD, 0.2);
  }
  mheTiles(b, 0, 2.8, L * 0.62, 10, 1.7); b.box(0, 9.7, 0, 0.5, 1, L * 0.5, 0xc4301f);
  for (const k of [-1, 1]) mheTiles(b, k * half, 2.4, L * 0.36, 9.25, 1.2);
  for (let i = 0; i < 5; i++) mheBead(b, 0, 6.62, (i - 2) * L / 6, 0.36, 0.92, i % 2 ? MHE_GOLD : MHE_RED);
}
// The iron arch of the other quarters: two posts with a lantern on each, and a bowed truss that carries the
// quarter's name in lights.
function mheIronArch(b: Batch, half: number, v: number) {
  const L = half * 2, n = 8, Y = (i: number) => 8.6 + 1.9 * (1 - (2 * i / n - 1) ** 2), c = [0x2f5f50, 0x3a4a6a, 0x6a2c22][v % 3];
  for (const z of [-half, half]) { b.box(0, 4.8, z, 0.42, 7.8, 0.42, c); mheGas(b, 0, 8.95, z, 0.55); }
  for (const k of [-1, 1]) {
    const w = new MheWall(b, 0, k * half, 0, -k, L);
    for (let i = 0; i < n; i++) {
      const a = L * i / n, e = L * (i + 1) / n;
      b.quad(w.at(a, Y(i) - 0.3, 0.2), w.at(e, Y(i + 1) - 0.3, 0.2), w.at(e, Y(i + 1), 0.2), w.at(a, Y(i), 0.2), MHE_GOLD, MHE_GLOW);
      w.q(a - 0.07, a + 0.07, 7.1, Y(i) - 0.2, 0.15, c);
    }
    w.slab(0, L, 6.9, 7.15, 0.2, c, 3);
    w.g(half - 5, half + 5, 7.3, 8.75, 0.22, MHE_BOARD[(v + 1) % 5]); w.word(MHE_ARCH[v % 6], half, 7.6, 0.86, 0.26, MHE_CREAM, 0.2);
    w.pic(half, 9, 1.5, 0.28, [21, 23, 20, 19, 23, 18][v % 6], MHE_GOLD);
  }
}
function mheGate(R: any, _g: Batch, s: Batch) {
  for (const z of [-R.half, R.half]) pavementObstacle(0, z, 0.55);
  if (R.ct) mheTimberGate(s, R.half); else mheIronArch(s, R.half, R.v);
  overhead(-1.6, 0.7 - R.half, 1.6, R.half - 0.7);
}
function mheString(R: any, _g: Batch, s: Batch) {
  const kites = R.v % 2 > 0, o = R.ct ? { hang: ["lantern" as const], colors: [MHE_RED, MHE_RED, MHE_GOLD], every: 1.7, size: 0.95 } : { hang: [kites ? "kite" as const : "bulb" as const], colors: [...MHE_CLOTH, MHE_GOLD], every: kites ? 1.5 : 0.95, size: kites ? 0.8 : 0.36 };
  cityString(s, 0, R.y, -R.half, 0, R.y, R.half, { ...o, sag: 0.8 });
  overhead(-0.5, -R.half, 0.5, R.half, true);
}

// ---- what flies ---------------------------------------------------------------------------------
// A kite about 6 m across, flat in the plane x = 0 and seen from both sides, with lamps along its tail.
function mheKiteShape(b: Batch, kind: number) {
  b.aux.set(0, 0, MHE_GLOW);
  const f = (p: number[], c: number, d = 0) => { for (const k of [-1, 1]) for (let i = 2; i + 3 < p.length; i += 2) b.tri(k * (0.03 + d), p[1], p[0], k * (0.03 + d), p[i + 1], p[i], k * (0.03 + d), p[i + 3], p[i + 2], c, [k, 0, 0], true); };
  if (kind === 0) { f([-2.9, 0.3, -1.9, 1.3, 0.4, 1.4, 1.7, 0.2, 0.4, -1, -1.9, -0.8], 0xf0701e); f([1.5, 0.2, 3.2, 1.6, 2.7, 0.2, 3.2, -1.3], MHE_RED, 0.02); f([-0.8, 1.3, 0.2, 2.3, 0.6, 1.2], MHE_RED, 0.02); f([-1.1, 1.36, -0.6, 1.38, -0.6, -0.9, -1.1, -0.85], MHE_CREAM, 0.03); }
  else { f([0, 2.7, -2, 0.5, 0, -2.4, 2, 0.5], MHE_RED); f([0, 2.7, -2, 0.5, 0, 0.5], MHE_GOLD, 0.02); f([0, 0.5, 0, -2.4, 2, 0.5], MHE_GOLD, 0.02); f([-0.7, 0.5, 0, 1.2, 0.7, 0.5, 0, -0.3], 0x1f3f8a, 0.04); }
  b.aux.set(0, 0, -1);
  for (let i = 0; i < 6; i++) mheBead(b, 0, -1.9 - i * 0.55, (kind ? 0 : 2.4) + Math.sin(i * 1.1) * 0.5, 0.22, 0.42, [MHE_GOLD, MHE_RED, 0x4fc0a0][i % 3]);
}
function* mheListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
export const MHE_KITE_Y = 15.5;   // m up that a kite flies, beside the street over low roofs or open ground

// ---- the skyline --------------------------------------------------------------------------------
export const MHE_DRESS: CityDress = {
  draws: { mheRow, mheShop: (R, _g, s) => mheHouse(R, s, false), mheCourt: (R, _g, s) => mheHouse(R, s, true), mheTower, mheHall, mheRose: (R, g) => mheRoseAt(g, 0, 0.022, 0, 4.1, R.v as number), mheStall, mheGate, mheString, mheGarage: mheGarageArt, mheKite() {} },
  trim: { dock: mheDock, warehouse: mheWorks },
  lamp: mheLamp,
  markReach: 500, marksFog: true,
  marks: (plan) => [...mheListed(plan, "mheHall")].map((r) => {
    const { x0, x1, z0, z1 } = mheRect(r), half = (x1 - x0) / 2, kind = r.kind as number;
    return { name: ["timber hall", "market hall", "flower market"][kind], at: [r.at![0] + (x0 + x1) / 2, r.at![1] + (z0 + z1) / 2, 0] as [number, number, number], draw: (b: Batch) => mheHallTop(b, half, kind, false, plan.climate), lights: (b: Batch) => mheHallTop(b, half, kind, true, plan.climate) };
  }),
  movers: (plan) => {
    const G = [...mheListed(plan, "mheGate")].filter((r) => r.ct), up = 9;
    return [
      ...[0, 1].map((kind) => { const S = [...mheListed(plan, "mheKite")].filter((r) => (r.v as number) % 2 === kind); return { n: S.length, draw: (b: Batch) => mheKiteShape(b, kind), pose(t: number, i: number, p: MoverPose) {
        const [x, z, rot] = S[i].at!, a = t * 0.5 + i * 2.3;
        p.x = x; p.z = z; p.y = MHE_KITE_Y + Math.sin(a) * 1.1; p.yaw = rot + Math.sin(a * 0.7) * 0.3; p.roll = Math.sin(a * 1.3) * 0.28;
      } }; }).filter((m) => m.n),
      { // Paper lanterns that rise over the timber gates.
        n: G.length * up, reach: 260, draw(b: Batch) { mheBead(b, 0, 0, 0, 0.75, 1.9, 0xffa03c); },
        pose(t: number, i: number, p: MoverPose) {
          const [x, z] = G[Math.floor(i / up)].at!, u = (t / 48 + (i % up) / up) % 1, a = i * 2.4;
          p.x = x + Math.cos(a) * (2 + 9 * u); p.z = z + Math.sin(a) * (2 + 9 * u); p.y = 17 + u * 60; p.scale = Math.min(1, u * 12, (1 - u) * 8);
        },
      },
    ];
  },
  // Two lines of hazy hills, and before them the low flat roofs of the town's far side, a few with a light on
  // after dark.
  backdrop(b, B) {
    B.fog(); B.ridge(24, 52, 0x76809c, B.R + 300, 60); B.ridge(10, 26, 0x80706c, B.R + 220, 48);
    for (let i = 0; i < 72; i++) {
      const a = (i + B.rnd() * 0.6) / 72 * Math.PI * 2, [x, z] = B.at(a, B.R + 60 + B.rnd() * 110), h = 12 + B.rnd() * 18, w = 36 + B.rnd() * 40, cs = Math.cos(a), sn = Math.sin(a);
      b.box(x, h / 2, z, w * 0.5, h, w, B.haze([0x9a6450, 0x84645a, 0xa8806a, 0x74686a][i % 4], 0.55), -a);
      for (let k = 0; k < 2; k++) { const u = (B.rnd() - 0.5) * w * 0.7, y = 4 + B.rnd() * (h - 9), e = w * 0.25 + 1, P = (q: number, v: number): MhePt => [x - cs * e - sn * q, v, z - sn * e + cs * q]; B.glow.fade(P(u - 2, y), P(u + 2, y), P(u + 2, y + 3), P(u - 2, y + 3), 0x8a6428, 0x8a6428); }
    }
  },
};
