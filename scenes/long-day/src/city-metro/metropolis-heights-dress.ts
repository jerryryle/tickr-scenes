// Metropolis Heights's own drawing (docs/long-day-cities.md, "Metropolis Heights"): its brownstones, shops,
// docks, lamps, stalls and gates, the kites and paper lanterns over its streets, and the giants on its
// skyline. Every top-level name starts with "mhe", "MHE" or "Mhe", since the build joins all modules in one
// scope.
import { FACE_OF, frontRect } from "../citykit.ts";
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
import { mheGarage } from "./metropolis-heights-garage.ts";

// (`R: any`: a recipe's fields are those of MHE_FIELDS in metropolis-heights-look.ts, whose types no file states.)
const MHE_JADE = 0x1f8f70, MHE_RED = 0xd8392a, MHE_GOLD = 0xf2b632, MHE_CREAM = 0xfff0cc, MHE_INK = 0x2a2220, MHE_IRON = 0x24302c, MHE_BLUE = 0x2a5fa8, MHE_STONE = 0xc9b594;
const MHE_GLOW = -6, MHE_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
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
        this.s.quad(P(a, b, z - x, -x - z), P(a, b, -x - z, x - z), P(p, q, x - z, x + z), P(p, q, x + z, z - x), c, MHE_GLOW);
      }
    });
  }
  // A paper lantern or a bulb, r across its half and h tall, its middle o out from the wall.
  bead(u: number, y: number, o: number, r: number, h: number, c: number) { const [x, , z] = this.at(u, y, o); mheBead(this.s, x, y, z, r, h, c); }
  // What one shop window shows, about 2z wide and 2z tall with its foot at y: a trade's picture, a wall of
  // tins, or a picture behind a short curtain.
  art(u: number, y: number, z: number, k: number, v: number, o: number, i: number) {
    const c = MHE_BOARD[v % 5], h = z * 2;
    if (k === 0) this.pic(u, y + 0.1, h * 0.98, o + 0.03, i, MHE_GOLD);
    else if (k === 1) {
      this.q(u - z, u + z, y, y + h, o, MHE_CREAM, MHE_WARM);
      for (let r = 0; r < 3; r++) {
        for (let n = 0; n < 4; n++) { const m = u + (n - 1.5) * z * 0.46, y0 = y + 0.1 + r * h * 0.33; this.g(m - z * 0.17, m + z * 0.17, y0, y0 + h * (0.2 + ((n * 5 + r * 3 + v) % 3) * 0.03), o + 0.03, [...MHE_CLOTH, MHE_GOLD, 0x8a3fa0][(n * 2 + r * 3 + v) % 6]); }
        this.q(u - z, u + z, y + r * h * 0.33, y + 0.09 + r * h * 0.33, o + 0.06, 0x7a4a2a);
      }
    } else {
      this.pic(u, y + 0.1, h * 0.9, o + 0.03, i, c);
      for (let n = 0; n < 4; n++) this.g(u + (n - 2) * z * 0.5 + 0.03, u + (n - 1) * z * 0.5 - 0.03, y + h * (0.74 + (n % 3 ? 0 : -0.06)), y + h + 0.1, o + 0.08, MHE_CLOTH[v % 4]);
    }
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
  // A tall sign standing out from the wall, a picture over its word, read from both ways along the street.
  tall(u: number, y0: number, y1: number, i: number, v: number) {
    const w = MHE_TRADE[i], c = MHE_BOARD[v % 5], step = Math.min(1.05, (y1 - y0 - 1.5) / w.length), t = 0.15, top = y0 + 1.4 + step * w.length;
    if (step < 0.6) return false;
    this.slab(u - t, u + t, y0, top, 1.35, MHE_GOLD, 7, MHE_GLOW, 0.15);
    for (const k of [-1, 1]) { const f = this.fin(u + k * t, 0.15, 1.35, k); f.q(0.07, 1.13, y0 + 0.07, top - 0.07, 0.02, c, MHE_GLOW); f.pic(0.6, top - 1.1, 1.06, 0.05, i); [...w].forEach((ch, n) => f.word(ch, 0.6, top - 1.2 - step * (n + 0.9), step * 0.74, 0.05, MHE_CREAM, 0.22)); }
    return true;
  }
  // Iron balconies with flowers on them, round u on n floors; or jade ones with lanterns.
  landings(u: number, hw: number, from: number, floorH: number, n: number, ct: boolean) {
    for (let i = 0; i < n; i++) {
      const y = from + i * floorH, c = ct ? MHE_JADE : MHE_IRON, o = 1.05;
      this.slab(u - hw, u + hw, y, y + 0.14, o, c); this.slab(u - hw, u + hw, y + 0.9, y + 1.02, o, ct ? MHE_GOLD : c, 1, ct ? MHE_GLOW : -1, o - 0.1);
      for (let k = 0; k <= 6; k++) this.q(u + (k / 3 - 1) * hw - 0.05, u + (k / 3 - 1) * hw + 0.05, y + 0.14, y + 0.95, o - 0.01, c);
      for (const e of [-0.5, 0.5]) if (ct) this.bead(u + e * hw, y + 2.1, 0.7, 0.26, 0.64, MHE_RED); else this.g(u + (e - 0.3) * hw, u + (e + 0.3) * hw, y + 0.2, y + 0.62, o + 0.1, MHE_BLOOM[(i + (e > 0 ? 1 : 0) + Math.floor(u)) % 4]);
    }
  }
  // A blank wall at eye level: big painted pictures in turn, with brick piers between, and one picture higher up where the wall has room.
  blank(v: number, top: number, y0 = CURB_H) {
    const n = Math.max(1, Math.round(this.len / 5.6)), w = this.len / n, room = top - y0 - 1.1, W = Math.min(3.5, w - 1.1, room / 0.89);
    if (W < 1) return;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * w, p = [18, 4, 19, 1, 20, 8, 21, 2, 22, 0, 23, 10][(v * 5 + i) % 12], c = MHE_BOARD[(v + i) % 5];
      this.g(u - w / 2 + 0.35, u + w / 2 - 0.35, y0 + 0.35, y0 + Math.min(W * 0.89 + 1.1, room + 0.6), 0.06, c);
      this.pic(u, y0 + 0.65, W, 0.12, p, MHE_CREAM, 0.12);
    }
    for (let i = 0; i <= n; i++) this.slab(Math.max(0.05, i * w - 0.3), Math.min(this.len - 0.05, i * w + 0.3), y0, Math.min(top - 0.3, y0 + 4.6), 0.2, 0x5a3426, 5);
    if (top - y0 > 9 && this.len > 8) { const b = Math.min(6, top - y0 - 6.2); this.pic(this.len / 2, y0 + 5.4, b / 0.89, 0.12, 18 + v % 6, MHE_INK, 0.2); }
  }
  // A picture on a board on a roof's edge, seen from the street and from behind.
  crest(u: number, y: number, w: number, i: number, c: number) {
    for (const [k, at, o] of [[this, u, -0.3], [this.back(), this.len - u, 0.4]] as const) k.pic(at, y + 0.1, w, o, i, c, 0.14);
  }
}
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
// A wooden water tank on legs, 2k across, with a picture on two sides of it and a ring of lamps.
function mheTank(s: Batch, x: number, y: number, z: number, k: number, v: number, pics = true) {
  const c = [0x9a6238, 0xb07a48, 0x8a4a34][v % 3], leg = k * 1.1;
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.tubeSeg(x + i * k * 0.62, y + leg / 2, z + j * k * 0.62, 0.09 * k, leg, MHE_IRON, 3);
  s.tubeSeg(x, y + leg + k, z, k, k * 2, c, 8, 0, 0, Math.PI / 8); s.cone(x, y + leg + k * 2.42, z, k * 1.12, k * 0.85, 0x4a3424, 8, 0, Math.PI / 8);
  s.aux.set(0, 0, MHE_GLOW); s.tubeSeg(x, y + leg + k * 1.9, z, k * 1.05, k * 0.16, [MHE_GOLD, MHE_RED, 0x4fc0a0][v % 3], 8, 0, 0, Math.PI / 8); s.aux.set(0, 0, -1);
  s.quad([x - k, y + leg, z - k], [x + k, y + leg, z - k], [x + k, y + leg, z + k], [x - k, y + leg, z + k], MHE_IRON, -1);
  if (pics) for (let i = 0; i < 4; i++) { const w = mheWall(s, { x0: x - k, x1: x + k, z0: z - k, z1: z + k }, i); w.pic(k, y + leg + k * 0.25, k * 1.5, 0.06, (v * 5 + i) % 2 ? 18 + v % 6 : v % 12); }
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
  else if (v % 2) mheTank(s, x, y, z + D * 0.12, Math.min(1.25, m * 0.2), v, false);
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

// One street front: its plinth, a window's art in each bay but the doors', the awning, the trade's name, a tall
// sign, and landings or balconies over it. `up` is the height of the ground floor and of each above it.
function mheFront(s: Batch, R: any, f: number, bay: number, top: number, up: [number, number], floors: number, mid = false) {
  const [x0, z0, x1, z1] = R.rect, w = mheWall(s, { x0, z0, x1, z1 }, f), L = w.len, F = R.f, v = R.v, ct = !!R.ct, doors = mheOf(R.d, f, 3), posts = mheOf(R.b, f, 2), trees = mheOf(R.t, f, 2);
  const n = Math.max(1, Math.round(L / bay)), b = L / n, h = Math.floor(hash2(Math.round(R.at![0] + x0), Math.round(R.at![1] + z0), f, 0x4e1) * 60), shut = [...doors, ...(mid ? [[L / 2, 1.4]] : [])], z = Math.min(1.25, b * 0.36), trade = (h + v * 5) % 12;
  for (const [a, e] of mheSpans(0, L, shut.map(([u, q]) => [u, q + 0.3]))) w.slab(a, e, CURB_H, CURB_H + 0.55, 0.1, ct ? 0x9a241c : 0x4a342c, 1);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.45) * b, p = i % 3 === 1 ? 18 + (h + i) % 6 : (trade + i * 5) % 12;
    if (mheClear(u, z * 1.15 + 0.2, shut)) w.art(u, CURB_H + 0.68, z, [0, 2, 1, 0, 2][(h + i * 3) % 5], v + h + i, 0.06, p);
    else { const q = [0.42, 0.15, -0.15, -0.35].find((k) => mheClear(u + b * k, 0.75, shut)); if (q !== undefined) w.pic(u + b * q, CURB_H + 1.2, 1.2, 0.1, p, MHE_GOLD); }
  }
  const e0 = F.includes((f + 3) % 4) ? 0.45 : 0.08, e1 = F.includes((f + 1) % 4) ? 0.45 : 0.08;
  for (const [a, e] of mheSpans(e0, L - e1, posts.map(([u]) => [u, 0.35]))) w.awning(a, e, v + f, ct);
  const y = CURB_H + 4.1, word = MHE_TRADE[trade], lh = Math.min(0.62, (L - 1.4) / word.length / 0.74);
  if (top > y + 1) { w.slab(0.1, L - 0.1, y, y + 0.95, 0.12, MHE_BOARD[(v + h) % 5], 3, MHE_GLOW); if (lh > 0.3) w.word(word, L / 2, y + 0.47 - lh / 2, lh, 0.15, MHE_GOLD); }
  const at = [1, L - 1, L * 0.3, L * 0.7].find((u) => mheClear(u, 1, posts) && mheClear(u, 2.6, trees));
  const high = at !== undefined && floors > 2 && w.tall(at, y + 1.1, Math.min(top - 0.6, CURB_H + 14.5), trade, v + h + 2);
  if (floors > 1 && L > 5) {
    const g = at !== undefined && at > L / 2 ? -1 : 1, hw = Math.min(2.5, L / 2 - 1.7), u = L / 2 + (high ? g * 0.7 : 0);
    if (hw > 1 && mheClear(u, hw, trees)) w.landings(u, hw, CURB_H + up[0] + 0.75, up[1], Math.min(3, floors - 1), ct);
  }
  if (!R.low && floors < 4) w.crest(L / 2, top + 0.5, Math.min(3, L * 0.4), trade, MHE_BOARD[(v + 1) % 5]);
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
  // (A great painted picture on each side of the tower that looks on a street, and a tank on its top.)
  const i = R.inset, hh = Math.min(11, floors * 3.6 - 2.5);
  if (hh > 4) for (const f of F) { const w = mheWall(s, { x0: r.x0 + i, z0: r.z0 + i, x1: r.x1 - i, z1: r.z1 - i }, f), W = Math.min(hh / 0.89, w.len - 2); w.pic(w.len / 2, podTop + 1.5, W, 0.1, 18 + (v + f) % 6, MHE_CREAM, 0.3); }
  const W = q.x1 - q.x0, D = q.z1 - q.z0; mheTank(s, q.x0 + W / 2, top, q.z0 + D / 2, Math.min(2.6, W * 0.2), v);
}
// A brownstone: a deep cornice, a stone hood over the door with a gas lantern on each side of it, what the
// family keeps in the window with a flower box under it, and flower boxes on the floor above.
function mheRow(R: any, _g: Batch, s: Batch) {
  const side = R.side, r = frontRect(side, R.a0, R.a1, R.n0, R.n0 + 10), f = FACE_OF[side], floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile, floors, floorH: 3.1 }], R.wall, f, FACADE.DOOR);
  mheRoof(s, r, top, v, [f]);
  const w = mheWall(s, r, f), L = w.len, bays = Math.max(1, Math.round(L / 3.4)), dc = Math.floor(bays / 2), door = (dc + 0.5) / bays * L, y = CURB_H + 2.85;
  w.slab(door - 1.1, door + 1.1, y, y + 0.32, 0.85, R.ct ? MHE_RED : MHE_STONE);
  for (const e of [-1, 1]) {
    const [x, , z] = w.at(door + e * 0.98, 0, 0.28);
    if (R.ct) mheBead(s, x, y - 0.62, z, 0.26, 0.7, MHE_RED); else mheGas(s, x, y - 0.95, z, 0.2, w);
  }
  for (let i = 0; i < bays; i++) if (i !== dc) {
    const u = (i + 0.5) / bays * L, p = R.ct && (v + i) % 2 ? (v * 5 + i) % 12 : 12 + (v * 5 + i) % 6, c = MHE_BLOOM[(v + i) % 4];
    w.pic(u, CURB_H + 1.0, 1.9, 0.1, p, MHE_STONE, 0.14);
    w.slab(u - 1, u + 1, CURB_H + 0.45, CURB_H + 0.72, 0.32, 0x4a3426, 5); if (!DC.plan?.climate?.snowCover) for (let k = 0; k < 4; k++) w.g(u - 0.98 + k * 0.5, u - 0.52 + k * 0.5, CURB_H + 0.7, CURB_H + 0.92 + (k % 2) * 0.08, 0.3, k % 2 ? c : 0x6fae3a);
  }
  for (let i = 0; i < bays; i++) if (floors > 1) { const u = (i + 0.5) / bays * L; w.g(u - 0.82, u + 0.82, CURB_H + 3.7, CURB_H + 4.05, 0.28, MHE_BLOOM[(v + i + 1) % 4]); }
  // A gable end that a cross street looks at has its own pictures.
  for (const e of (R.e ?? []) as number[]) mheWall(s, r, e).blank(v + e, top);
}

// ---- docks and works ----------------------------------------------------------------------------
function mheDock(R: any, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = mheWall(s, W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0, y0 = P + 0.06, y1 = P + H - 0.12;
  L.bays.forEach((b, i) => {
    // (docksite.ts buildDockSite leaves some doors part open, by this same number.)
    const use = used.includes(i);
    if (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    // Each door is painted in broad stripes round one picture.
    // (A used door's lies under the dark that covers the door from the floor up as it rises, 14 cm out: dockfx.ts.)
    const u = U(b), o = use ? 0.112 : 0.12, pw = Math.min(dw * 1.6, (y1 - y0 - 0.5) / 0.89), c = MHE_CLOTH[(v + i) % 4], p = [1, 20, 6, 18, 9, 4, 22, 0, 19, 5, 23, 8, 2, 21][(v + i * 3) % 14];
    for (let k = 0; k < 4; k++) w.g(u - dw + 0.04, u + dw - 0.04, y0 + k * (y1 - y0) / 4, y0 + (k + 1) * (y1 - y0) / 4, o, k % 2 ? MHE_CREAM : c);
    w.pic(u, (y0 + y1) / 2 - pw * 0.445, pw, o + 0.018, p);
  });
  // Lamps and stripes along the platform's face, and a long board of what the house deals in over the doors.
  const face = mheWall(s, frontRect(side, L.a0, L.a1, L.edge, L.wall), f), yb = P + H + 1.1;
  face.g(0.05, face.len - 0.05, 0.15, 0.45, 0.03);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  if (t.top > yb + 1.7) for (const [a, b] of mheSpans(0.1, w.len - 0.1, cut)) {
    if (b - a < 3) continue;
    const k = v + (a > 1 ? 4 : 0), text = MHE_TRADE[k % 12], lh = Math.min(0.9, (b - a - 4.4) / text.length / 0.74);
    w.g(a, b, yb, yb + 1.6, 0.09, MHE_BOARD[k % 5]); w.g(a, b, yb - 0.12, yb, 0.12);
    for (const e of [a + 1, b - 1]) w.pic(e, yb + 0.13, 1.5, 0.12, e < (a + b) / 2 ? k % 12 : 18 + k % 6);
    if (lh > 0.4) w.word(text, (a + b) / 2, yb + 0.8 - lh / 2, lh, 0.12, MHE_CREAM);
  }
  const m = (t.x0 + t.x1) / 2, q = (t.z0 + t.z1) / 2; if (t.top < 16) { mheTank(s, m - 5, t.top, q, 2, v); mheTank(s, m + 5, t.top, q + 2, 1.6, v + 1); }
  // A rose of brick and stone set in the yard's floor.
  const a = (L.bays[used[0]] + (L.a0 + L.a1) / 2) / 2, deep = Math.min(L.edge - 1.2, 15), rr = Math.min(4.4, deep * 0.42), [x, z] = frontPt(side, Math.max(10 + rr, Math.min(50 - rr, a)), L.edge - deep * 0.55);
  mheRoseAt(g, x, 0.052, z, rr, v);
  for (const k of [1, 2, 3]) mheWall(s, W, (f + k) % 4).blank(v + k, t.top);
}
function mheWorks(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const r = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, v = Math.floor(t.top * 100);
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) mheWall(s, r, i).blank(v + i, t.top);
}
// Pictures hung along a garage's ground floor front and back, and on its stair tower either side of the
// door, and a rose laid in the lane of its deck.
function mheGarageArt(R: any, _g: Batch, s: Batch) {
  const side = R.side, v = R.v, f = FACE_OF[side], r = frontRect(side, 25, 41.5, 3, 33.1), w = mheWall(s, frontRect(side, 29.5, 35.5, 40.2, 41.97), f), Y = GARAGE_H;
  for (const k of [f, (f + 2) % 4]) for (const q of [mheWall(s, r, k), mheWall(s, r, k).back()]) for (let i = 0; i < 5; i++) q.pic((i + 0.5) * 3.3, Y - 2.35, 1.9, 0.12, (v * 7 + i * 5 + k) % 24, MHE_BOARD[(v + i) % 5]);
  for (const k of [-1, 1]) w.pic(3 + k * 1.82, Y + 0.55, 1.75, 0.08, (v * 3 + (k > 0 ? 1 : 9)) % 12, MHE_GOLD);
  w.pic(3, Y + 3.3, 2.6, 0.08, 18 + v % 6, MHE_RED);
  const [x, z] = frontPt(side, 34, 33.6); mheRoseAt(s, x, Y + 0.015, z, 3.6, v);
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a gas lantern on an iron post, a basket of flowers round it, and a trade's board hung along
// the kerb.
function mheLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  pavementObstacle(x, z, 0.2);
  const d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d, i = Math.floor(hash2(Math.round(x * 7), Math.round(z * 7), 0, 0x93) * 24), snow = DC.plan?.climate?.snowCover;
  s.tubeSeg(x, 3.2, z, 0.1, 6.2, MHE_IRON, 5);
  mheGas(s, x, 6.3, z, 0.44);
  mheBead(s, x, 5.3, z, 0.6, 1.1, snow ? MHE_CREAM : MHE_BLOOM[i % 4]);
  for (const k of [-1, 1]) new MheWall(s, x, z, -nz * k, nx * k, 1).pic(0, 3.3, 1.3, 0.12, k > 0 ? i : (i + 5) % 24, MHE_GOLD, 0.07);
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
    w.pic(half, 9, 1.5, 0.28, 18 + v % 6, MHE_GOLD);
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
  draws: { mheRow, mheShop: (R, _g, s) => mheHouse(R, s, false), mheCourt: (R, _g, s) => mheHouse(R, s, true), mheTower, mheRose: (R, g) => mheRoseAt(g, 0, 0.022, 0, 4.1, R.v as number), mheStall, mheGate, mheString, mheGarage: mheGarageArt, mheKite() {} },
  trim: { dock: mheDock, warehouse: mheWorks },
  lamp: mheLamp,
  garage: mheGarage,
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
  // A skyline of low roofs under water tanks. A street looks down to one of the giants at either end: a
  // timber gate, and three water tanks as big as hills.
  backdrop(b, B) {
    B.fog(); B.ridge(10, 20, 0x7a5a50, B.R + 250);
    const giant = (deg: number, y: number, k: number, draw: (b: Batch) => void) => {
      const p = new Batch(), a = deg * Math.PI / 180, [x, z] = B.at(a, B.R + 30); draw(p);
      const m = p.take(), lit = (i: number) => (m.aux?.[i * 9 + 2] ?? -1) < -1.5;
      for (let q = 0; q < m.count * 3; q++) m.pos[q] *= k;
      p.stamp(m, x, y, z, -a); B.glow.stamp(p.take(lit), 0, 0, 0, 0);
      for (let j = 0; j < m.count * 3; j += 3) for (let e = j; e < j + 3; e++) m.col[e] *= 0.8 + 0.18 * m.nrm[j + 1] + 0.1 * m.nrm[j];
      b.stamp(m, x, y, z, -a, 0xffffff, false);
    };
    for (const d of [0, 180]) { giant(d, -6, 11, (p) => mheTimberGate(p, 6.8)); giant(d + 14, 20, 17, (p) => mheTank(p, 0, 0, 0, 1.6, 2, false)); }
    for (const d of [90, 270]) { for (const [e, k] of [[-5, 19], [0, 26], [5.5, 21]]) giant(d + e, 16, k, (p) => mheTank(p, 0, 0, 0, 1.6, e & 1, false)); }
    for (let i = 0; i < 72; i++) {
      const a = (i + B.rnd() * 0.6) / 72 * Math.PI * 2, [x, z] = B.at(a, B.R + 70 + B.rnd() * 130), h = 20 + B.rnd() * 26, w = 40 + B.rnd() * 40, cs = Math.cos(a), sn = Math.sin(a), c = B.haze([0x8a4a38, 0x6f4a3a, 0xa8704e, 0x5a4a48][i % 4], 0.32);
      b.box(x, h / 2, z, w * 0.5, h, w, c, -a);
      for (let k = 0; k < 4; k++) { const u = (B.rnd() - 0.5) * w * 0.7, y = 6 + B.rnd() * (h - 12), P = (e: number, q: number): MhePt => [x - cs * (w * 0.25 + 1) - sn * e, q, z - sn * (w * 0.25 + 1) + cs * e]; B.glow.fade(P(u - 4, y), P(u + 4, y), P(u + 4, y + 6), P(u - 4, y + 6), k % 2 ? 0xd89a40 : 0xc86a30, 0x8a5020); }
      if (i % 2) { const r = 5 + B.rnd() * 4; b.cyl(x, h + r * 1.4, z, r, r * 2.6, B.haze(0x7a5236, 0.25), 7); b.cone(x, h + r * 3.2, z, r * 1.15, r, B.haze(0x4a3424, 0.25), 7); }
    }
  },
};
