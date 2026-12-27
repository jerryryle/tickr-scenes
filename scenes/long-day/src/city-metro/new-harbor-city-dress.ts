// What New Harbor City's dressing (src_world/designs/dress/metro-new-harbor-city.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { MoverPath } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch } from "../geom.ts";

// (`R: any`: a recipe's fields are those of NHC_FIELDS in new-harbor-city-look.ts, whose types no file states.)
export const NHC_WHITE = 0xeef4ee, NHC_TEAL = 0x38d8cc, NHC_GREENS = [0x3f9a48, 0x6cc04c, 0x2c7a4c];
export const NHC_HUES = [0xff5fa2, 0xffc21f, 0x40c8ff, 0xc070ff, 0xff7a3c, 0x50e0a0], NHC_EDGES = [NHC_TEAL, 0xa8f05a, 0x68c8ff, 0xff8fc0];
export const NHC_GLOW = -6, NHC_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)

// ---- flat art -----------------------------------------------------------------------------------
// Each kind is a list of flat shapes from back to front, about 2 across round its middle, every one fanned
// from its first point: 0 a flower, 1 a butterfly, 2 a koi, 3 a dragonfly.
export type NhcLayers = [c: number, pts: number[]][];
export const nhcRing = (n: number, r: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r]).flat();
export const nhcPetals = (n: number, r: number, c: number, d: number, turn = 0): NhcLayers => Array.from({ length: n }, (_, i) => {
  const a = turn + i / n * 2 * Math.PI, e = 2.5 / n, P = (q: number, k: number) => [Math.cos(q) * k * r, Math.sin(q) * k * r];
  return [i % 2 ? c : d, [0, 0, ...P(a - e, 0.66), ...P(a, 1), ...P(a + e, 0.66)]];
});
const nhcPair = (c: number, p: number[]): NhcLayers => [[c, p], [c, p.map((v, i) => (i % 2 ? v : -v))]];
const nhcArts = new Map<number, NhcLayers>();
export function nhcArt(kind: number, v: number): NhcLayers {
  const key = kind * 6 + v % 6, c = NHC_HUES[v % 6], d = NHC_HUES[(v + 1) % 6];
  let L = nhcArts.get(key);
  if (!L) nhcArts.set(key, L = kind === 0 ? [...nhcPetals(8, 1, c, 0xfff4e8), [v % 6 === 1 ? 0xa04a1c : 0xffd23c, nhcRing(6, 0.3)]]
    : kind === 1 ? [...nhcPair(c, [0.02, 0, 0.3, 0.8, 0.95, 0.9, 0.86, 0.06]), ...nhcPair(d, [0.02, 0, 0.8, -0.08, 0.6, -0.8, 0.14, -0.62]), ...nhcPair(0xfff4e8, [0.22, 0.16, 0.4, 0.62, 0.78, 0.7, 0.68, 0.2]), [0x12303c, [-0.06, 0.45, 0.06, 0.45, 0.06, -0.55, -0.06, -0.55]]]
    : kind === 2 ? [[0xff9c4a, [-0.45, 0, -1, 0.45, -0.85, 0, -1, -0.4]], [0xff9c4a, [0.4, 0.3, 0.02, 0.52, -0.25, 0.5, -0.15, 0.25]], [0xff7a2a, [0.95, 0, 0.5, 0.36, -0.2, 0.3, -0.55, 0, -0.2, -0.26, 0.5, -0.32]], [0xfff4e8, [0.3, 0.3, -0.05, 0.28, 0, -0.28, 0.4, -0.3]], [0x12303c, [0.63, 0.08, 0.7, 0.14, 0.77, 0.08, 0.7, 0.02]]]
    : [...nhcPair(d, [0, 0.34, 0.55, 0.78, 0.95, 0.72, 0.9, 0.46]), ...nhcPair(0xfff4e8, [0, 0.26, 0.9, 0.26, 0.86, -0.06, 0.45, -0.1]), [c, [-0.1, 0.6, 0.1, 0.6, 0.04, -1, -0.04, -1]], [0x12303c, nhcRing(6, 0.17).map((q, i) => (i % 2 ? q + 0.66 : q))]]);
  return L;
}

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
export const NHC_T = 1, NHC_B = 2, NHC_E = 4;   // a slab's faces besides its front: top, underside, ends
export class NhcWall {
  constructor(readonly s: Batch, readonly ax: number, readonly az: number, readonly dx: number, readonly dz: number, readonly len: number) {}
  at(u: number, y: number, o: number): [number, number, number] { return [this.ax + this.dx * u - this.dz * o, y, this.az + this.dz * u + this.dx * o]; }
  // The wall that stands out from this one at u, from o0 to o1, facing back along it (k -1) or on along it (k 1).
  fin(u: number, o0: number, o1: number, k: number) { const [x, , z] = this.at(u, 0, k > 0 ? o1 : o0); return new NhcWall(this.s, x, z, this.dz * k, -this.dx * k, o1 - o0); }
  // The same stretch seen from behind, t further back.
  back(t = 0) { const [x, , z] = this.at(this.len, 0, -t); return new NhcWall(this.s, x, z, -this.dx, -this.dz, this.len); }
  q(u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) { this.s.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), c, tile); }
  g(u0: number, u1: number, y0: number, y1: number, o: number, c: number) { this.q(u0, u1, y0, y1, o, c, NHC_GLOW); }
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
    const P = this.at.bind(this);
    this.q(u0, u1, y0, y1, o, c, tile);
    if (faces & NHC_T) this.s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
    if (faces & NHC_B) this.s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
    if (faces & NHC_E) { this.s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); this.s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
  }
  shape(u: number, y: number, k: number, o: number, p: number[], c: number, tile = NHC_GLOW) {
    const P = (i: number) => this.at(u + p[i] * k, y + p[i + 1] * k, o), face = [-this.dz, 0, this.dx] as const;
    this.s.aux.set(0, 0, tile);
    for (let i = 2; i + 3 < p.length; i += 2) this.s.tri(...P(0), ...P(i), ...P(i + 2), c, face, true);
    this.s.aux.set(0, 0, -1);
  }
  art(kind: number, u: number, y: number, k: number, o: number, v: number, tile = NHC_GLOW) { nhcArt(kind, v).forEach(([c, p], i) => this.shape(u, y, k, o + i * 0.004 * Math.max(1, k), p, c, tile)); }
  // Picture i of the city's painted cell (src_world/art/panel-metro-new-harbor-city.ts), w wide, its foot at y.
  pic(u: number, y: number, w: number, i: number, o: number) {
    const a = this.at(u - w / 2, 0, o), b = this.at(u + w / 2, 0, o), n = ((i % 12) + 12) % 12;
    this.s.wall(a[0], a[2], b[0], b[2], y, y + w * NHC_TALL, 0xffffff, panelTile("metro-new-harbor-city", "lit"), (n % 4 + 0.01) / 4, 0.245, (2 - Math.floor(n / 4) + 0.01) / 3, 0.98 / 3);
  }
  // Leaves that hang from a height y along u0 to u1, in two greens.
  leaves(u0: number, u1: number, y: number, o: number, drop = 0.5, every = 1.05) {
    const n = Math.max(2, Math.round((u1 - u0) / every)), b = (u1 - u0) / n;
    for (let i = 0; i < n; i++) this.shape(u0 + (i + 0.5) * b, y, 1, o, [-b * 0.55, 0, b * 0.55, 0, b * 0.1, -drop * (i % 3 ? 1 : 0.6)], NHC_GREENS[i % 2]);
  }
  // A planted awning: a white edge over a band of light, leaves hanging from it, planting on top, and its
  // underside lit. Its foot is at y and it reaches `out`.
  awning(u0: number, u1: number, y: number, out: number, v: number) {
    if (u1 - u0 < 1) return;
    const P = this.at.bind(this), c = NHC_EDGES[v % 4];
    this.g(u0, u1, y, y + 0.26, out, c); this.q(u0, u1, y + 0.26, y + 0.5, out, NHC_WHITE);
    this.s.quad(P(u0, y + 0.5, out), P(u1, y + 0.5, out), P(u1, y + 0.72, 0.02), P(u0, y + 0.72, 0.02), NHC_GREENS[v % 2], -1);
    this.s.quad(P(u0, y, 0.02), P(u1, y, 0.02), P(u1, y, out), P(u0, y, out), 0xdff0e4, NHC_WARM);
    for (const [u, k] of [[u0, -1], [u1, 1]]) { const f = this.fin(u, 0, out, k); f.q(0, f.len, y, y + 0.5, 0, NHC_WHITE); }
    this.leaves(u0 + 0.1, u1 - 0.1, y + 0.04, out + 0.02);
  }
  // A ring standing in the wall's plane.
  hoop(u: number, y: number, r0: number, r1: number, o: number, c: number, n: number, tile = -1) {
    for (let i = 0; i < n; i++) { const P = (j: number, r: number) => { const a = j / n * 2 * Math.PI; return this.at(u + Math.cos(a) * r, y + Math.sin(a) * r, o); }; this.s.quad(P(i, r1), P(i + 1, r1), P(i + 1, r0), P(i, r0), c, tile); }
  }
}
export const nhcNew = (...a: ConstructorParameters<typeof NhcWall>) => new NhcWall(...a);
const NHC_TALL = 152 / 3 / 64;   // a picture's height over its width

// ---- street fronts ------------------------------------------------------------------------------
// A bell of flowers that hangs from a short arm, lit after dark: the streetlight's, smaller.
export function nhcBell(w: NhcWall, u: number, y: number, out: number, c: number, r: number) {
  const [x, , z] = w.at(u, 0, out); w.slab(u - 0.03, u + 0.03, y, y + 0.06, out + 0.03, NHC_WHITE, NHC_T | NHC_E);
  w.s.aux.set(0, 0, NHC_GLOW); w.s.cone(x, y - 0.24, z, r, 0.48, c, 4); w.s.aux.set(0, 0, -1);
}

// ---- the gondolas -------------------------------------------------------------------------------
export const NHC_CABLE = 12.9;   // m from a pylon to the line it holds, and the cable's height

// ---- the Halos ----------------------------------------------------------------------------------
export function* nhcListed(plan: CityPlan, k: string): Generator<any> {
  const C = plan.contents!;
  for (const l of [...C.blocks.values(), ...C.streets.values(), C.outskirts]) for (const r of l) if (r.k === k) yield r;
}
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const nhcPose1 = (C: { p: MoverPath; d: number; }[]): CityMover["pose"] => (t, i, p) => { const q = C[i]; q.p.at((q.d + t * 4) % q.p.length, p); p.y = NHC_CABLE; p.roll = Math.sin(t * 1.1 + i) * 0.04; };
export const nhcPose2 = (H: { x: any; z: any; a: any; }[], k: 1 | -1): CityMover["pose"] => (t, i, p) => {
        const h = H[i], a = t * 0.5 + i * 2.4; p.x = h.x + Math.cos(a) * 1.1; p.z = h.z + Math.sin(a) * 1.1; p.y = 6.6 + Math.sin(t * 0.7 + i * 1.7) * 1.1; p.yaw = h.a + Math.sin(a) * 0.3 + k * (0.45 + 0.45 * Math.sin(t * 7 + i)); p.scale = 1.3;
      };
