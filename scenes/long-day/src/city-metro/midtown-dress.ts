// What Midtown's dressing (src_world/designs/dress/metro-midtown.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { spotAt } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import type { Recipe } from "../contents.ts";
import { DC, NEON_FONT } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { NEON_CHASE } from "../signallamps.ts";

// (`R: any`: a recipe's fields are those of MID_FIELDS in midtown-look.ts, whose types no file states.)
export const MID_GOLD = 0xf0b429, MID_CREAM = 0xfff0d0, MID_INK = 0x1d1a20, MID_RED = 0xd62828, MID_DEEP = 0x8e1620;
export const MID_GLOW = -6, MID_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
export const MID_DRAPES = [[0xd62828, 0x8e1620], [0x7a35b0, 0x45196a], [0x1f8a78, 0x0f5048]];   // a curtain's folds, lit and shaded
export const MID_BOARD = [0xd62828, 0x2b2430, 0x6a2f9a];   // a marquee's and an upright sign's body

// ---- walls --------------------------------------------------------------------------------------
export type MidPt = [number, number, number];
export const MID_T = 1;
const MID_B = 2;
export const MID_E = 4;
const MID_K = 8, MID_TBE = 7;   // a slab's faces besides its front: top, underside, ends, back
// (A five-pointed star, as three triangles that overlap in its middle: each has two points of the star and the
// notch across from them, and all three are one colour.)
export const MID_STAR = [[0, 3, 1.5], [0, 3.5, 2], [4, 2.5, 1]].map((l) => l.flatMap((i) => { const a = i * Math.PI * 0.4, r = i % 1 ? 0.382 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; }));

// ---- pictures and lettering ---------------------------------------------------------------------
// Parts of the city's painted cell (src_world/art/panel-metro-midtown.ts) as [x, y, w, h] in its pixels
// from the top left: the six posters, the four players in their windows, the four titles.
export const MID_PIC = {
  poster: [0, 1, 2, 3, 4, 5].map((i) => [i * 128 / 3, 0, 128 / 3, 76]),
  chorus: [0, 76, 128, 76],
  player: [0, 1, 2, 3].map((i) => [i * 32, 76, 32, 76]),
  title: [0, 1, 2, 3].map((i) => [128, 76 + i * 15, 128, 15]),
};
const MID_MQ0 = 3.5;
export const MID_MQ1 = 4.75;   // a marquee's underside and top
const MID_WORDS = ["STAGE", "VELVET", "REVUE", "DANCE", "DRAMA", "COMEDY", "PALOMA", "MAGIC", "TANGO", "CIRCUS", "ORPHEA"];
export const MID_HUB = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]).flat();
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
export class MidWall {
  constructor(readonly s: Batch, readonly ax: number, readonly az: number, readonly dx: number, readonly dz: number, readonly len: number) {}
  at(u: number, y: number, o: number): MidPt { return [this.ax + this.dx * u - this.dz * o, y, this.az + this.dz * u + this.dx * o]; }
  // The wall that stands out from this one at u, from o0 to o1, facing back along it (k -1) or on along it (k 1).
  fin(u: number, o0: number, o1: number, k: number) { const [ax, , az] = this.at(u, 0, k > 0 ? o1 : o0); return new MidWall(this.s, ax, az, this.dz * k, -this.dx * k, o1 - o0); }
  // The same stretch seen from behind.
  back() { const [x, , z] = this.at(this.len, 0, 0); return new MidWall(this.s, x, z, -this.dx, -this.dz, this.len); }
  q(u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) {
    this.s.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), c, tile);
  }
  // A flat that shines in its own colour after dark.
  g(u0: number, u1: number, y0: number, y1: number, o: number, c = MID_GOLD) { this.q(u0, u1, y0, y1, o, c, MID_GLOW); }
  // A slab from o0 to o out of the wall: its front, and those of its other faces that can be seen.
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
    const P = this.at.bind(this), Q = (a: MidPt, b: MidPt, p: MidPt, q: MidPt) => this.s.quad(a, b, p, q, c, -1);
    this.q(u0, u1, y0, y1, o, c, tile);
    if (faces & MID_T) Q(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0));
    if (faces & MID_B) Q(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o));
    if (faces & MID_E) { Q(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0)); Q(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o)); }
    if (faces & MID_K) Q(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0));
  }
  // A flat shape on a wall, fanned from its first point, each [u, y] from (u0, y0) and times k.
  shape(u0: number, y0: number, k: number, o: number, pts: number[], c: number, tile = MID_GLOW) {
    const P = (i: number) => this.at(u0 + pts[i] * k, y0 + pts[i + 1] * k, o), face = [-this.dz, 0, this.dx] as const;
    this.s.aux.set(0, 0, tile);
    for (let i = 2; i + 3 < pts.length; i += 2) this.s.tri(...P(0), ...P(i), ...P(i + 2), c, face, true);
    this.s.aux.set(0, 0, -1);
  }
  // A five-pointed star, its middle at (u, y).
  star(u: number, y: number, r: number, o: number, c = MID_GOLD, tile = MID_GLOW) { for (const p of MID_STAR) this.shape(u, y, r, o, p, c, tile); }
  pic(u0: number, u1: number, y0: number, y1: number, o: number, [x, y, pw, ph]: number[], tile = panelTile("metro-midtown", "lit")) {
    const a = this.at(u0, 0, o), b = this.at(u1, 0, o);
    this.s.wall(a[0], a[2], b[0], b[2], y0, y1, 0xffffff, tile, x / 256, pw / 256, 1 - (y + ph) / 152, ph / 152);
  }
  // A picture 2w wide in a dark frame, standing out from the wall.
  board(u: number, w: number, y0: number, y1: number, p: number[], tile?: number) { this.slab(u - w - 0.25, u + w + 0.25, y0 - 0.25, y1 + 0.25, 0.35, MID_INK, MID_TBE); this.pic(u - w, u + w, y0, y1, 0.39, p, tile); }
  // One letter in flat strokes, h tall, its middle at u.
  letter(ch: string, u: number, y: number, h: number, o: number, c: number, t = 0.17, tile = MID_GLOW) {
    const k = h / 4, e = h * t / 2;
    for (const [a, b, p, q] of NEON_FONT[ch] ?? []) {
      const du = p - a, dv = q - b, L = Math.hypot(du, dv), x = du / L * e, z = dv / L * e, P = (i: number, j: number, m: number, n: number) => this.at(u + (i - 1) * k + m, y + j * k + n, o);
      this.s.quad(P(a, b, z - x, -x - z), P(a, b, -x - z, x - z), P(p, q, x - z, x + z), P(p, q, x + z, z - x), c, tile);
    }
  }
  word(word: string, u: number, y: number, h: number, o: number, c: number, tile = MID_GLOW) { [...word].forEach((ch, i) => this.letter(ch, u + (i - (word.length - 1) / 2) * h * 0.74, y, h, o, c, 0.17, tile)); }
  // A row of bulbs along a wall. Where the tile has signals, and so a batch of lamps already, one in three
  // is lit at a time and the light runs along them; elsewhere they shine steadily.
  // (`flat`: along an underside, o out from the wall, each a triangle.)
  bulbs(u0: number, u1: number, y: number, o: number, every = 0.75, r = 0.13, flat = false) {
    const G = DC.plan?.graph, run = !!G && G.tile(DC.cx, DC.cz).nodes.some((n) => G.nodes[n].control === "signal"), n = Math.max(2, Math.round((u1 - u0) / every)), d = (u1 - u0) / n, b = run ? DC.lamps : this.s, face: MidPt = flat ? [0, -1, 0] : [-this.dz, 0, this.dx];
    for (let i = 0; i < n; i++) {
      const m = u0 + (i + 0.5) * d, P = (a: number, e: number) => flat ? this.at(m + a * r, y, o + e * r) : this.at(m + a * r, y + e * r, o);
      if (run) b.aux.set(i % 3, NEON_CHASE, 3); else b.aux.set(0, 0, MID_GLOW);
      for (const k of flat ? [-1] : [-1, 1]) b.tri(...P(-1, -1), ...P(1, k), ...P(-k, 1), 0xffd873, face, true);
    }
    b.aux.set(0, 0, -1);
  }
  // A poster of height h with its foot at y, in a gold frame.
  poster(u: number, y: number, h: number, i: number, o: number) {
    const q = h * 0.28;
    this.g(u - q - 0.09, u + q + 0.09, y - 0.09, y + h + 0.09, o); this.pic(u - q, u + q, y, y + h, o + 0.025, MID_PIC.poster[Math.floor(i) % 6]);
  }
  // Curtains in folds from u0 to u1, under a gold pelmet.
  folds(u0: number, u1: number, y0: number, y1: number, o: number, v: number, fold: number) {
    const n = Math.max(2, Math.round((u1 - u0) / fold)), c = MID_DRAPES[v % 3];
    for (let i = 0; i < n; i++) this.g(u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n, y0, y1, o, c[i % 2]);
  }
  // What one window shows, about 2z wide and 2.25z tall with its foot at y: two posters, a little stage, a
  // ticket booth, or the chorus on a blind over gilt panels.
  art(u: number, y: number, z: number, k: number, v: number, o: number) {
    const h = z * 2.25;
    if (k === 0) { this.poster(u - z * 0.53, y + 0.1, z * 1.62, v, o); this.poster(u + z * 0.53, y + 0.1, z * 1.62, v + 2 + (v & 1), o); }
    else if (k === 1) {
      // (Its curtains are one sheet behind it all, with a darker fold down each.)
      const c = MID_DRAPES[v % 3];
      this.g(u - z, u + z, y, y + h, o, c[0]); for (const e of [-0.71, 0.71]) this.g(u + (e - 0.1) * z, u + (e + 0.1) * z, y, y + h, o + 0.025, c[1]);
      this.pic(u - z * 0.42, u + z * 0.42, y, y + h * 0.89, o + 0.025, MID_PIC.player[v % 4]);
      this.g(u - z * 1.04, u + z * 1.04, y + h * 0.86, y + h, o + 0.05);
      this.q(u - z * 1.04, u + z * 1.04, y - 0.02, y + 0.14, o + 0.05, MID_CREAM, MID_WARM);
    } else if (k === 2) {
      const d = o + 0.26;
      this.slab(u - z * 0.9, u + z * 0.9, y - 0.55, y + h * 0.36, d, MID_BOARD[v % 3], MID_E | MID_T); this.slab(u - z, u + z, y + h * 0.8, y + h * 1.04, d + 0.05, MID_GOLD, MID_TBE);
      for (const i of [-0.6, 0, 0.6]) this.g(u + i * z - z * 0.16, u + i * z + z * 0.16, y - 0.4, y + h * 0.3, d + 0.02);
      this.pic(u - z * 0.62, u + z * 0.62, y + h * 0.36, y + h * 0.8, o + 0.04, [32 * (v % 4), 82, 32, 30]); this.pic(u - z * 0.92, u + z * 0.92, y + h * 0.82, y + h * 1.02, d + 0.07, [128, 137, 128 / 3, 15]);
    } else {
      this.g(u - z - 0.08, u + z + 0.08, y + h * 0.36, y + h + 0.06, o); this.pic(u - z, u + z, y + h * 0.39, y + h * 0.98, o + 0.025, MID_PIC.chorus);
      this.q(u - z - 0.08, u + z + 0.08, y - 0.1, y + h * 0.36, o, MID_BOARD[v % 3]); for (const i of [-1, 0, 1]) this.star(u + i * z * 0.64, y + h * 0.13, z * 0.26, o + 0.03);
    }
  }
  // The marquee along a front: a band between two gold lips, bulbs along both and under it, and on its longest
  // stretch the building's one title on a white board.
  marquee(spans: [number, number][], v: number, title: number) {
    const y0 = CURB_H + MID_MQ0, y1 = CURB_H + MID_MQ1, reach = 1.35, c = MID_BOARD[v % 3], long = spans.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p), [0, 0]);
    for (const span of spans) {
      const [a, b] = span;
      if (b - a < 1) continue;
      this.g(a, b, y0, y0 + 0.22, reach); this.g(a, b, y0 + 0.22, y1 - 0.22, reach, c); this.slab(a, b, y1 - 0.22, y1, reach, c, MID_T);
      if (span === long) { const u = (a + b) / 2, w = Math.min(6.15, b - a - 0.5) / 2; this.g(u - w - 0.2, u + w + 0.2, y0 + 0.22, y1 - 0.22, reach + 0.015, MID_CREAM); this.pic(u - w, u + w, y0 + 0.25, y1 - 0.25, reach + 0.03, MID_PIC.title[title]); }
      this.s.quad(this.at(a, y0, 0), this.at(b, y0, 0), this.at(b, y0, reach), this.at(a, y0, reach), 0xffe2a0, MID_WARM);
      for (const [u, k] of [[a, -1], [b, 1]]) {
        const f = this.fin(u, 0, reach, k);
        f.g(0, f.len, y0, y1, 0, c); f.star(f.len / 2, (y0 + y1) / 2, 0.52, 0.03);
      }
      for (const y of [y0, y1 - 0.22]) this.bulbs(a + 0.1, b - 0.1, y + 0.11, reach + 0.03);
      this.bulbs(a + 0.2, b - 0.2, y0 - 0.02, reach / 2, 1.1, 0.155, true);
    }
  }
  // An upright sign standing out from the wall, read from both ways along the street.
  upright(u: number, y0: number, y1: number, v: number, out = 1.35) {
    const word = MID_WORDS[v % 11], c = MID_BOARD[(v + 1) % 3], step = Math.min(1.15, (y1 - y0 - 0.9) / word.length), o0 = 0.15, mid = (out - o0) / 2;
    if (step < 0.75) return;
    const top = y0 + step * word.length + 0.5, t = 0.16;
    this.slab(u - t, u + t, y0, top, out, MID_GOLD, MID_TBE, MID_GLOW, o0);
    for (const k of [-1, 1]) {
      const f = this.fin(u + k * t, o0, out, k);
      f.q(0.1, f.len - 0.1, y0 + 0.1, top - 0.1, 0.02, c); f.star(mid, top + 0.55, 0.75, 0);
      [...word].forEach((ch, i) => f.letter(ch, mid, top - 0.3 - step * (i + 0.86), step * 0.74, 0.05, MID_CREAM, 0.2));
    }
  }
  // The six stage props, each about 3.4 m tall and 3.3 m across at k 1, standing on (u, y): a top hat, a star
  // ringed with bulbs, the two masks, a moon, the ghost light (the bare bulb left burning on an empty stage) and
  // a dancing shoe. What shines is in tile `T`; the rest is left out with `dark` off.
  fig(u: number, y: number, k: number, o: number, kind: number, T = MID_GLOW, dark = true) {
    const q = (p: number[], c: number, d = 0, lit = true, x = 0, up = 0, r = 1) => { if (lit || dark) this.shape(u + x * k, y + up * k, r * k, o + d, p, c, lit ? T : -1); };
    const star = (x: number, up: number, r: number, d: number, c = MID_GOLD) => this.star(u + x * k, y + up * k, r * k, o + d, c, T);
    kind %= 6;
    if (kind === 0) { q([-1, 0.3, 1, 0.3, 1.2, 3.3, -1.2, 3.3], 0x3a3044, 0, false); q([-1.02, 0.4, 1.02, 0.4, 1.07, 1, -1.07, 1], MID_RED, 0.03); q([-1.65, 0.12, -1.4, 0, 1.4, 0, 1.65, 0.12, 1.5, 0.42, -1.5, 0.42], MID_GOLD, 0.06); star(0, 2.1, 0.72, 0.05); }
    else if (kind === 1) { q(MID_HUB, MID_DEEP, 0, false, 0, 1.65, 1.65); for (let i = 0; i < 12; i++) q([-1, -1, 1, -1, 1, 1, -1, 1], 0xffe9a8, 0.03, true, Math.cos(i * Math.PI / 6) * 1.48, 1.65 + Math.sin(i * Math.PI / 6) * 1.48, 0.09); star(0, 1.6, 1.3, 0.04); }
    else if (kind === 2) for (const e of [-1, 1]) this.mask(u + e * 0.82 * k, y + (1.75 + e * 0.4) * k, 0.84 * k, o + (e > 0 ? 0.12 : 0), e, e > 0 ? MID_GOLD : MID_CREAM, T);
    else if (kind === 3) {
      for (let i = 0; i < 9; i++) { const P = (j: number, r: number, x: number, b: number) => { const a = Math.PI * (b + (2.1 - 2 * b) * j / 9); return [x + Math.cos(a) * r, Math.sin(a) * r]; }; q([...P(i, 1.65, 0, 0.32), ...P(i + 1, 1.65, 0, 0.32), ...P(i + 1, 1.42, 0.8, 0.43), ...P(i, 1.42, 0.8, 0.43)], 0xffdc7a, 0, true, 0, 1.65); }
      star(0.95, 1.7, 0.6, 0, MID_CREAM);
    } else if (kind === 4) {
      q([-0.5, 0, 0.5, 0, 0.5, 0.6, -0.5, 0.6], MID_GOLD, 0, false); q([-0.5, 0.6, 0.5, 0.6, 0.95, 1.3, -0.95, 1.3], 0xffcf60); q(MID_HUB, 0xffe08a, 0.03, true, 0, 1.95, 1.15);
      for (const e of [-1, 1]) q([0.28, 0.6, 0.4, 0.6, 0.55, 2, 0.02, 2.3, 0, 2.1, 0.4, 1.9].map((v, i) => i % 2 ? v : v * e), 0xe8641a, 0.06);
      for (let i = 0; i < 7; i++) { const a = (i / 6 * 1.2 - 0.1) * Math.PI, x = Math.cos(a), up = Math.sin(a), n = 0.06; q([x * 1.28 - up * n, up * 1.28 + x * n, x * 1.28 + up * n, up * 1.28 - x * n, x * 1.6 + up * n, up * 1.6 - x * n, x * 1.6 - up * n, up * 1.6 + x * n], MID_GOLD, 0, true, 0, 1.95); }
    } else { q([-1.65, 0.03, -0.4, 0.03, 0.4, 0.8, 1.2, 1.7, 1.65, 2.75, 0.9, 2.95, 0.1, 2, -0.7, 1, -1.65, 0.5], MID_RED); q([1.2, 1.7, 1.65, 2.75, 1.5, 0, 1.28, 0], MID_GOLD, 0.02); star(-1.05, 0.75, 0.4, 0.04, MID_CREAM); }
  }
  // A prop on a parapet, seen from the street and from behind.
  crest(u: number, y: number, k: number) { this.fig(u, y, 0.75, -0.23, k); this.back().fig(this.len - u, y, 0.75, 0.35, k); }
  // A mask r across its half, laughing (k 1) or weeping (k -1).
  mask(u: number, y: number, r: number, o: number, k: number, c: number, tile: number) {
    this.shape(u, y, r, o, [-1, 0.75, -0.95, -0.2, -0.6, -0.8, 0, -1.1, 0.6, -0.8, 0.95, -0.2, 1, 0.75, 0.5, 0.95, 0, 0.85, -0.5, 0.95], c, tile);
    for (const e of [-1, 1]) this.shape(u + e * 0.45 * r, y + 0.25 * r, r, o + 0.05, [-0.28, 0.06 * k, 0, 0.22 * k, 0.28, 0.06 * k, 0.16, -0.12 * k, -0.16, -0.12 * k], 0x2a0c16, tile);
    this.shape(u, y - 0.42 * r, r * k, o + 0.05, [0, -0.36, 0.34, -0.2, 0.55, 0.1, 0, -0.08, -0.55, 0.1, -0.34, -0.2], 0x2a0c16, tile);
  }
}
export const midNew = (...a: ConstructorParameters<typeof MidWall>) => new MidWall(...a);

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: three globes over a dark post, with a show's banner hung along the kerb before a theatre.
export const midGlobe = (s: Batch, x: number, y: number, z: number, r: number) => s.lathe("midGlobe", [[0, 0], [1, 0.5], [0, 1]], x, y - r * 1.15, z, r, r * 2.3, 0xfff0c8, 4);
// Whether a theatre's wall stands within 7 m of a place in the world: on the same side of the street.
export const MID_HOUSES = new WeakMap<CityPlan, number[][]>();

// ---- over the streets ---------------------------------------------------------------------------
export const MID_GATE_Y = 15.6;

// ---- the chorus line ----------------------------------------------------------------------------
export const MID_HIP = 0.26;

// ---- the searchlights ---------------------------------------------------------------------------
// Four stand on roofs round each giant prop, a pair at either end, and each follows one of its two spots (citymovers.ts
// spotAt). The middle of a prop is MID_PROP_MID m up, and `midPhase` sets its spots out of step with the next one's.
export const MID_PROP_MID = MID_GATE_Y + 10.5, midPhase = (x: number, z: number) => hash2(Math.round(x), Math.round(z), 0, 0x5b) * 6.28;
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const midPose2 = (L: Recipe[]): CityMover["pose"] => (t, i, p) => {
  const { at, y, gx, gz, rot, spot } = L[i] as any, [u, v] = spotAt(t, midPhase(gx, gz), spot), dx = gx + Math.sin(rot) * u - at[0], dy = MID_PROP_MID + v - y, dz = gz + Math.cos(rot) * u - at[1];
  p.x = at[0]; p.y = y; p.z = at[1]; p.yaw = Math.atan2(-dz, dx); p.pitch = -Math.atan2(Math.hypot(dx, dz), dy);
};
export const midPose1 = (C: { j: number; x: number; z: number; yaw: number; y: number; size: number; }[], leg: number): CityMover["pose"] => (t, i, p) => {
        const d = C[i], k = Math.max(0, Math.sin((t * 0.55 - d.j * 0.09) * 2 * Math.PI));
        const e = leg * MID_HIP * d.size; p.x = d.x - Math.sin(d.yaw) * e; p.z = d.z - Math.cos(d.yaw) * e; p.yaw = d.yaw; p.scale = d.size; p.y = d.y + d.size * (0.25 * k + leg * 2.35); p.roll = leg * 1.95 * k;
      };
