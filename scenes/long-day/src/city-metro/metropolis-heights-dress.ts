// What Metropolis Heights' dressing (src_world/designs/dress/metro-metropolis-heights.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { Recipe } from "../contents.ts";
import { NEON_FONT } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

// (`R: any`: a recipe's fields are those of MHE_FIELDS in metropolis-heights-look.ts, whose types no file states.)
export const MHE_JADE = 0x1f8f70, MHE_RED = 0xd8392a, MHE_GOLD = 0xf2b632, MHE_CREAM = 0xfff0cc, MHE_INK = 0x2a2220, MHE_BLUE = 0x2a5fa8;
export const MHE_GLOW = -6, MHE_WARM = -2;
export const MHE_BOARD = [MHE_JADE, 0x9a241c, MHE_BLUE, 0x5a3426, 0x6a2f7a], MHE_CLOTH = [MHE_JADE, MHE_RED, MHE_BLUE, 0xe8801e];
// What each trade's picture is called, in the pictures' order.
export const MHE_TRADE = ["TEA", "NOODLES", "BAKERY", "SILK", "FISH", "CLOCKS", "BOOTS", "KEYS", "RAINWEAR", "DUMPLINGS", "FLOWERS", "BOOKS"];

// ---- walls --------------------------------------------------------------------------------------
export type MhePt = [number, number, number];
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
export class MheWall {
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
  awning(a: number, b: number, v: number, ct: boolean, at = 0) {   // (`at`: how far out the wall is)
    if (b - a < 1) return;
    const y0 = CURB_H + 3.25, y1 = CURB_H + 3.95, o = at + 1.2, P = this.at.bind(this), c = MHE_CLOTH[v % 4], n = ct ? 1 : Math.max(2, Math.round((b - a) / 0.85));
    for (let i = 0; i < n; i++) {
      const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n, k = ct ? MHE_JADE : i % 2 ? MHE_CREAM : c;
      this.s.quad(P(p, y0, o), P(q, y0, o), P(q, y1, at + 0.04), P(p, y1, at + 0.04), k, MHE_GLOW);
      if (!ct) this.g(p, q, y0 - (i % 2 ? 0.22 : 0.3), y0, o, k);
    }
    this.s.quad(P(a, y0, at + 0.04), P(b, y0, at + 0.04), P(b, y0, o - 0.01), P(a, y0, o - 0.01), 0xa8642c, -1);
    if (!ct) return;
    this.g(a, b, y0 - 0.14, y0 + 0.1, o + 0.03); const m = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i < m; i++) this.bead(a + (i + 0.5) * (b - a) / m, y0 - 0.42, o - 0.2, 0.24, 0.6, i % 3 === 1 ? MHE_GOLD : MHE_RED);
  }
  // A tall sign standing out from the wall, its word read from both ways along the street.
  tall(u: number, y0: number, y1: number, i: number, v: number, o = 0) {
    const w = MHE_TRADE[i], c = MHE_BOARD[v % 5], step = Math.min(1.05, (y1 - y0 - 0.5) / w.length), t = 0.15, top = y0 + 0.4 + step * w.length;
    if (step < 0.6) return false;
    this.slab(u - t, u + t, y0, top, o + 1.35, MHE_GOLD, 7, MHE_GLOW, o + 0.15);
    for (const k of [-1, 1]) { const f = this.fin(u + k * t, o + 0.15, o + 1.35, k); f.q(0.07, 1.13, y0 + 0.07, top - 0.07, 0.02, c, MHE_GLOW); const n0 = this.s.mark(); [...w].forEach((ch, n) => f.word(ch, 0.6, top - 0.2 - step * (n + 0.9), step * 0.74, 0.05, MHE_CREAM, 0.22)); this.s.fineFrom(n0); }
    return true;
  }
  // One large picture high on a plain brick wall, where it has room for one.
  mural(v: number, top: number, ct = false) {
    if (top > 9.2 && this.len > 8) { const b = Math.min(6, top - 6.4); this.pic(this.len / 2, 5.6, b / 0.89, 0.12, mheMural(v, ct), MHE_INK, 0.2); }
  }
}
export const mheNew = (...a: ConstructorParameters<typeof MheWall>) => new MheWall(...a);
// The painted walls' picture number v. The red lantern's is for Lantern Street's quarter (`ct`).
export const mheMural = (v: number, ct: boolean) => ct ? 18 + v % 6 : [18, 19, 20, 21, 23][v % 5];
// An eight-sided bead, r across its half and h tall, which shines after dark.
export function mheBead(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number) {
  const K = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, MHE_GLOW);
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, c, [ax + bx, k * r * 0.6, az + bz], true); }
  s.aux.set(0, 0, -1);
}

// ---- what flies ---------------------------------------------------------------------------------
export const MHE_KITE_Y = 15.5;
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const mhePose1 = (S: Recipe[]): CityMover["pose"] => (t, i, p) => {
        const [x, z, rot] = S[i].at!, a = t * 0.5 + i * 2.3;
        p.x = x; p.z = z; p.y = MHE_KITE_Y + Math.sin(a) * 1.1; p.yaw = rot + Math.sin(a * 0.7) * 0.3; p.roll = Math.sin(a * 1.3) * 0.28;
      };
export const mhePose2 = (G: Recipe[], up: 9): CityMover["pose"] => (t, i, p) => {
          const [x, z] = G[Math.floor(i / up)].at!, u = (t / 48 + (i % up) / up) % 1, a = i * 2.4;
          p.x = x + Math.cos(a) * (2 + 9 * u); p.z = z + Math.sin(a) * (2 + 9 * u); p.y = 17 + u * 60; p.scale = Math.min(1, u * 12, (1 - u) * 8);
        };
