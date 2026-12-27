// What Grand Central's dressing (src_world/designs/dress/metro-grand-central.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { seasonGround } from "../climate.ts";
import type { Recipe } from "../contents.ts";
import { DC } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

export const GCT_COPPER = 0x5f9e8a, GCT_PATINA = 0x7cbca4, GCT_MAROON = 0x7a2430, GCT_GREEN = 0x1f5a44, GCT_GOLD = 0xe0a83a, GCT_CREAM = 0xfff0cc, GCT_AMBER = 0xffc45c;
export const GCT_GLOW = -6, GCT_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const GCT_CLOTH = [GCT_MAROON, GCT_GREEN];
// A roof's colour, under snow where it lies.
export const gctTop = (c: number, K = DC.plan?.climate) => K?.snowCover ? seasonGround(c, K) : c;

// ---- walls and pictures -------------------------------------------------------------------------
export type GctPt = [number, number, number];
export const GCT_T = 1, GCT_B = 2, GCT_E = 4;   // a slab's faces besides its front: top, underside, ends
// Parts of the city's painted cell (src_world/art/panel-metro-grand-central.ts) as [x, y, w, h] in its pixels
// from the top left.
export const GCT_PIC = {
  board: [0, 0, 104, 60], poster: [0, 1, 2, 3].map((i) => [104 + i * 38, 0, 38, 60]), loco: [160, 60, 96, 40],
  arch: [0, 100, 44, 52], stars: [44, 100, 44, 52], clock: [88, 100, 52, 52], front: [140, 100, 52, 52], bags: [192, 100, 64, 52],
};
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
export class GctWall {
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
  // The side of something that sticks out of the wall at u from o0 to o1, which faces along the wall one way (k 1) or the other (-1).
  fin(u: number, o0: number, o1: number, k: number) { const [x, , z] = this.at(u, 0, k > 0 ? o1 : o0); return new GctWall(this.s, x, z, this.dz * k, -this.dx * k, o1 - o0); }
  // A board or a bar out from the wall, `t` either side of u.
  fins(u: number, t: number, o0: number, o1: number, y0: number, y1: number, c: number) {
    for (const k of [-1, 1]) this.fin(u + k * t, o0, o1, k).q(0, o1 - o0, y0, y1, 0, c);
    this.q(u - t, u + t, y0, y1, o1, c);
    for (const [y, a, b] of [[y1, o1, o0], [y0, o0, o1]]) this.s.quad(this.at(u - t, y, a), this.at(u + t, y, a), this.at(u + t, y, b), this.at(u - t, y, b), c, -1);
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
export const gctNew = (...a: ConstructorParameters<typeof GctWall>) => new GctWall(...a);

// ---- over the streets ---------------------------------------------------------------------------
export const GCT_GATE_Y = 15.6, GCT_RING = 7.1, GCT_RAIL = GCT_GATE_Y + 1.35;

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const gctPose1 = (C: Recipe[]): CityMover["pose"] => {
  const round = (t: number, i: number, car: number, p: { x: number; y: number; z: number; yaw: number }) => { const [x, z] = C[i].at!, a = t * 0.42 + i * 1.3 - car * 0.42; p.x = x + Math.cos(a) * GCT_RING; p.z = z - Math.sin(a) * GCT_RING; p.y = GCT_RAIL - 0.12; p.yaw = a + Math.PI / 2; };
  return (t, i, p) => { round(t, i, 0, p); };
};
export const gctPose2 = (C: Recipe[], CARS: 4): CityMover["pose"] => {
  const round = (t: number, i: number, car: number, p: { x: number; y: number; z: number; yaw: number }) => { const [x, z] = C[i].at!, a = t * 0.42 + i * 1.3 - car * 0.42; p.x = x + Math.cos(a) * GCT_RING; p.z = z - Math.sin(a) * GCT_RING; p.y = GCT_RAIL - 0.12; p.yaw = a + Math.PI / 2; };
  return (t, i, p) => { round(t, Math.floor(i / (CARS - 1)), 1 + i % (CARS - 1), p); };
};
export const gctPose3 = (B: Recipe[]): CityMover["pose"] => (t, i, p) => { const [x, z, rot] = B[Math.floor(i / 3)].at!, u = [0.6, 2.7, 4.8][i % 3]; p.x = x + Math.sin(rot) * u; p.z = z + Math.cos(rot) * u; p.y = GCT_GATE_Y + 2.16; p.yaw = rot - Math.PI / 2; p.pitch = -1.6 * t; };
