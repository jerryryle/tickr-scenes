// Midtown's own drawing (docs/long-day-cities.md, "Midtown"): its theatres, lamps, docks, the curtains
// and chorus lines over its streets, and its giant stage props. Every top-level name starts with "mid",
// "MID" or "Mid", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { moverBeam, type MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { FACE_OF, frontRect, standBox } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { NEON_CHASE } from "../signallamps.ts";

// (`R: any`: a recipe's fields are those of MID_FIELDS in midtown-look.ts, whose types no file states.)
const MID_GOLD = 0xf0b429, MID_CREAM = 0xfff0d0, MID_INK = 0x1d1a20, MID_RED = 0xd62828, MID_DEEP = 0x8e1620;
const MID_GLOW = -6, MID_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const MID_DRAPES = [[0xd62828, 0x8e1620], [0x7a35b0, 0x45196a], [0x1f8a78, 0x0f5048]];   // a curtain's folds, lit and shaded
const MID_BOARD = [0xd62828, 0x2b2430, 0x6a2f9a];   // a marquee's and an upright sign's body

// ---- walls --------------------------------------------------------------------------------------
type MidPt = [number, number, number];
const MID_T = 1, MID_B = 2, MID_E = 4, MID_K = 8, MID_TBE = 7;   // a slab's faces besides its front: top, underside, ends, back
// (A five-pointed star, as three triangles that overlap in its middle: each has two points of the star and the
// notch across from them, and all three are one colour.)
const MID_STAR = [[0, 3, 1.5], [0, 3.5, 2], [4, 2.5, 1]].map((l) => l.flatMap((i) => { const a = i * Math.PI * 0.4, r = i % 1 ? 0.382 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; }));

// ---- pictures and lettering ---------------------------------------------------------------------
// Parts of the city's painted cell (src_world/art/panel-metro-midtown.ts) as [x, y, w, h] in its pixels
// from the top left: the six posters, the four players in their windows, the four titles.
const MID_PIC = {
  poster: [0, 1, 2, 3, 4, 5].map((i) => [i * 128 / 3, 0, 128 / 3, 76]),
  chorus: [0, 76, 128, 76],
  player: [0, 1, 2, 3].map((i) => [i * 32, 76, 32, 76]),
  title: [0, 1, 2, 3].map((i) => [128, 76 + i * 15, 128, 15]),
};

const MID_ART_OF = [0, 1, 2, 0, 3, 1, 0, 2, 1, 3];   // (the windows' turns along a street)

const MID_MQ0 = 3.5, MID_MQ1 = 4.75;   // a marquee's underside and top
const MID_WORDS = ["STAGE", "VELVET", "REVUE", "DANCE", "DRAMA", "COMEDY", "PALOMA", "MAGIC", "TANGO", "CIRCUS", "ORPHEA"];
const MID_HUB = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]).flat();
// A prop left standing on a lawn or at a yard's edge, with its feet in a box.
function midProp(R: any, _g: Batch, s: Batch) {
  const w = new MidWall(s, -1.65, 0, 1, 0, 3.3);
  for (const q of [w, w.back()]) { q.fig(1.65, CURB_H + 0.3, 1, 0.06, R.v); q.slab(0.5, 2.8, CURB_H - 0.1, CURB_H + 0.4, 0.3, MID_BOARD[R.v % 3], MID_T | MID_E); }
}
// A low stage on open ground for three of the chorus (MID_DRESS.movers), its edge set with bulbs.
function midTrio(_R: any, _g: Batch, s: Batch) {
  const w = new MidWall(s, -3.6, 0, 1, 0, 7.2);
  for (const q of [w, w.back()]) { q.slab(0, 7.2, CURB_H - 0.1, MID_STAGE_Y, 0.6, MID_RED, MID_T | MID_E); q.bulbs(0.1, 7.1, 0.6, 0.63, 1, 0.16); }
}
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
class MidWall {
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
    const G = DC.plan?.graph, run = !!G?.tile(DC.cx, DC.cz).nodes.some((n) => G.nodes[n].control === "signal"), n = Math.max(2, Math.round((u1 - u0) / every)), d = (u1 - u0) / n, b = run ? DC.lamps : this.s, face: MidPt = flat ? [0, -1, 0] : [-this.dz, 0, this.dx];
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
  // The marquee along a front: a white board of titles between two gold lips, bulbs along both and under it.
  marquee(spans: [number, number][], v: number) {
    const y0 = CURB_H + MID_MQ0, y1 = CURB_H + MID_MQ1, reach = 1.35, c = MID_BOARD[v % 3];
    for (const [a, b] of spans) {
      if (b - a < 1) continue;
      this.g(a, b, y0, y0 + 0.22, reach); this.g(a, b, y0 + 0.22, y1 - 0.22, reach, MID_CREAM); this.slab(a, b, y1 - 0.22, y1, reach, c, MID_T);
      const n = Math.max(1, Math.floor((b - a) / 7.55)), fit = Math.min(6.15, b - a - 0.3);
      for (let i = 0; i < n; i++) { const u = a + (i + 0.5) * (b - a) / n; this.pic(u - fit / 2, u + fit / 2, y0 + 0.25, y1 - 0.25, reach + 0.02, MID_PIC.title[(v + i) % 4]); }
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
  // A blank wall at eye level: posters, little stages and chorus boards in turn between gilt uprights, with a
  // string of bulbs over them.
  blank(v: number, top: number) {
    const l = this.len, n = Math.max(1, Math.round(l / 6)), d = l / n;
    for (let i = 0; i < n; i++) this.art((i + 0.5) * d, CURB_H + 0.85, 1.45, [0, 1, 3, 1][(v + i) % 4], v * 3 + i, 0.07);
    for (let i = 0; i <= n; i++) this.slab(Math.max(0.05, i * d - 0.28), Math.min(l - 0.05, i * d + 0.28), CURB_H, Math.min(top - 0.4, 6), 0.18, MID_BOARD[v % 3], MID_E | MID_T);
    this.q(0.1, l - 0.1, CURB_H + 4.75, CURB_H + 5.35, 0.2, MID_INK); this.bulbs(0.3, l - 0.3, CURB_H + 5.05, 0.23, 1.3, 0.2);
  }
}
function midWall(s: Batch, r: Rect, side: number): MidWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return new MidWall(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
const midFlat = (s: Batch, r: Rect, y: number, v: number) => s.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], CS.roofs[v % CS.roofs.length], -1);
// A flat roof behind a gold-edged parapet.
function midRoof(s: Batch, r: Rect, y: number, v: number, F: number[]) {
  midFlat(s, r, y, v);
  for (const f of F) { const w = midWall(s, r, f); w.slab(0.02, w.len - 0.02, y - 0.55, y + 0.5, 0.16, MID_BOARD[v % 3], MID_T | MID_B | MID_K, -1, -0.2); w.g(0.02, w.len - 0.02, y - 0.1, y + 0.2, 0.18); }
  const R = Math.min(r.x1 - r.x0, r.z1 - r.z0) * 0.3;
  if (R > 2.4) midFlatStar(s, (r.x0 + r.x1) / 2, y + 0.03, (r.z0 + r.z1) / 2, R, v * 0.7, [MID_GOLD, MID_RED, 0x8a5ab8][v % 3]);
}
// A star lying flat, r from its middle to a point.
function midFlatStar(b: Batch, x: number, y: number, z: number, r: number, turn: number, c: number) {
  const cs = Math.cos(turn) * r, sn = Math.sin(turn) * r, P = (p: number[], i: number): MidPt => [x + p[i] * cs + p[i + 1] * sn, y, z + p[i] * sn - p[i + 1] * cs];
  for (const p of MID_STAR) b.tri(...P(p, 0), ...P(p, 2), ...P(p, 4), c, [0, 1, 0]);
}
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function midSpans(u0: number, u1: number, cuts: number[][]) {
  const out: [number, number][] = [];
  let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
const midOf = (L: number[] = [], side: number, n: number) => { const out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };
const midClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);

// One street front of a theatre: its plinth, a window's art in each bay but the doors', the marquee (along it all,
// or 11 m over the middle with `mid`), an upright sign, and what stands on its parapet.
function midFront(s: Batch, R: any, f: number, bay: number, top: number, sign: number, mid = false) {
  const w = midWall(s, midRect(R), f), L = w.len, F = R.f, v = R.v, doors = midOf(R.d, f, 3), posts = midOf(R.b, f, 2);
  const n = Math.max(1, Math.round(L / bay)), b = L / n, h = Math.floor(hash2(Math.round(R.at[0] + R.rect[0]), Math.round(R.at[1] + R.rect[1]), f, 0x3d1) * 60), shut = [...doors, ...(mid ? [[L / 2, 1.4]] : [])], z = Math.min(1.3, b * 0.35);
  for (const [a, e] of midSpans(0, L, doors.map(([u, q]) => [u, q + 0.35]))) w.slab(a, e, CURB_H, CURB_H + 0.5, 0.08, MID_INK, MID_T);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.45) * b;
    if (midClear(u, z * 1.1 + 0.25, shut)) w.art(u, CURB_H + 0.62, z, MID_ART_OF[(h + i) % 10], v + h + i, 0.06);
    else { const q = [0.42, 0.15, -0.15, -0.35].find((k) => midClear(u + b * k, 0.7, shut)); if (q) w.poster(u + b * q, CURB_H + 0.75, 1.7, v + i, 0.06); }
  }
  const e0 = F.includes((f + 3) % 4) ? 0.5 : 0.1, e1 = F.includes((f + 1) % 4) ? 0.5 : 0.1;
  w.marquee(midSpans(mid ? Math.max(e0, L / 2 - 5.5) : e0, mid ? Math.min(L - e1, L / 2 + 5.5) : L - e1, posts.map(([u]) => [u, 0.35])), v + f);
  const at = h % 2 ? 1 : L - 1;
  if (midClear(at, 1, posts)) w.upright(at, CURB_H + MID_MQ1 + 0.5, sign, v + h);
  if (!R.low) w.crest(L / 2, top + 0.5, h);
  return { w, L, h, posts };
}
const midRect = (R: any): Rect => { const [x0, z0, x1, z1] = R.rect; return { x0, z0, x1, z1 }; };
function midShop(R: any, _g: Batch, s: Batch) {
  const r = midRect(R), floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile, floors: floors - 1, floorH: 3.4 }] : [])], R.wall);
  midRoof(s, r, top, v, R.f);
  for (const f of R.f) {
    const { w, L, h } = midFront(s, R, f, 3.4, top, floors > 2 ? Math.min(top - 0.8, CURB_H + 15) : 0);
    if (floors > 2 && L > 7) w.poster(L / 2, CURB_H + MID_MQ1 + 0.9, Math.min(5.4, top - CURB_H - MID_MQ1 - 1.9), v + h + 1, 0.1);
  }
}
function midRow(R: any, _g: Batch, s: Batch) {
  const side = R.side, r = frontRect(side, R.a0, R.a1, R.n0, R.n0 + 10), f = FACE_OF[side], floors = R.floors, v = R.v, c = MID_BOARD[v % 3];
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile, floors, floorH: 3.1 }], R.wall, f, FACADE.DOOR);
  midFlat(s, r, top, v);
  const w = midWall(s, r, f), L = w.len, d = MID_DRAPES[v % 3], bays = Math.max(1, Math.round(L / 3.4)), dc = Math.floor(bays / 2), door = (dc + 0.5) / bays * L;
  w.slab(0.02, L - 0.02, top - 0.75 - (v % 2) * 0.1, top + 0.08, 0.22, c, MID_TBE); w.g(0.1, L - 0.1, top - 0.45, top - 0.2, 0.24);
  // (No higher than the roof: a row that rises over its walls has its tile drawn behind the rows in front.)
  // The hood over the stage door: a striped awning with a lit lip, and a star above it.
  const y = CURB_H + 3.06, o = 0.95, P = w.at.bind(w), a = door - 1.15, b = door + 1.15;
  for (let i = 0; i < 4; i++) { const p = a + i * 0.575, q = p + 0.575; s.quad(P(p, y, o), P(q, y, o), P(q, y + 0.62, 0.02), P(p, y + 0.62, 0.02), i % 2 ? MID_CREAM : d[0], MID_GLOW); }
  w.g(a, b, y - 0.26, y, o); s.quad(P(a, y - 0.02, 0.02), P(b, y - 0.02, 0.02), P(b, y - 0.02, o - 0.01), P(a, y - 0.02, o - 0.01), 0xffe2a0, MID_WARM);
  w.star(door, y + 1.05, 0.42, 0.06);
  // A player behind the blind, or a show's poster, in the ground floor's other windows, and drapery under the next floor's.
  for (let i = 0; i < bays; i++) if (i !== dc) {
    const u = (i + 0.5) / bays * L;
    w.art(u, CURB_H + 0.7, 0.95, (v + i) % 3 ? 1 : 0, v + i, 0.06);
    if (floors > 1) w.g(u - 0.85, u + 0.85, CURB_H + 3.58, CURB_H + 4, 0.12, d[0]);
  }
  // A gable end that a cross street looks at has its own pictures.
  for (const e of (R.e ?? []) as number[]) { const q = midWall(s, r, e); q.blank(v + e, top); if (floors > 2) q.poster(q.len / 2, CURB_H + 5.6, Math.min(5.4, top - 6.8), v + e, 0.1); }
}
function midCourt(R: any, _g: Batch, s: Batch) {
  const r = midRect(R), floors = R.floors, v = R.v;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile, floors: floors - 1, floorH: 3.2 }], R.wall, R.side, FACADE.DOOR);
  midRoof(s, r, top, v, R.f);
  for (const f of R.f) {
    const { w, L, posts } = midFront(s, R, f, 3.4, top, floors > 2 ? Math.min(top - 0.8, CURB_H + 14) : 0, true), n = Math.max(1, Math.round(L / 5.2)), d = MID_DRAPES[(v + f) % 3];
    // Boxes, as in an opera house: a bow of gold rail and drapery under the windows above.
    for (let i = 0; i < n; i++) for (let k = 2; k < Math.min(floors, 4); k++) {
      const u = (i + 0.5) * L / n, y = CURB_H + 0.7 + 3.2 * k; if (!midClear(u, 2.6, [...posts, [0, 0], [L, 0]])) continue;
      w.slab(u - 1.4, u + 1.4, y + 0.55, y + 0.75, 0.62, MID_GOLD, MID_T | MID_E, MID_GLOW); w.slab(u - 1.3, u + 1.3, y - 0.2, y + 0.55, 0.56, d[0], MID_B | MID_E, MID_GLOW); w.g(u - 0.5, u + 0.5, y - 0.2, y + 0.4, 0.58, d[1]);
    }
  }
}
function midTower(R: any, _g: Batch, s: Batch) {
  const r = midRect(R), v = R.v, F = R.f, floors = R.floors;
  const podTop = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.ground, floors: 1, floorH: 5 }, { tile: R.podTile, floors: R.pod - 1, floorH: 3.6 }], R.wall);
  midRoof(s, r, podTop, v, F);
  for (const f of F) {
    const { w, L, h } = midFront(s, R, f, 5, podTop, podTop - 0.8), y = CURB_H + 5.9, hh = Math.min(6.6, podTop - y - 0.8);
    // A screen that changes its picture, over the marquee.
    if (hh > 2 && hh * 1.68 < L - 5) w.board(L / 2, hh * 0.84, y, y + hh, [0, 0, 256, 152], panelTile("metro-midtown", "video", (v + h) % 4));
  }
  if (floors === undefined) return;
  let q = r, top = podTop, hh = Math.min(16, floors * 3.6 - 3);
  // (A gold band runs round the top of each part, and a tall poster down each face of the lowest that looks on a street.)
  for (const [i, n] of [[R.inset, floors], ...(R.crown !== undefined ? [[2.5, R.crown]] : [])]) {
    q = { x0: q.x0 + i, z0: q.z0 + i, x1: q.x1 - i, z1: q.z1 - i }; top = facadeBox(s, q.x0, q.z0, q.x1, q.z1, top, [{ tile: R.tile, floors: n, floorH: 3.6 }], R.towerWall); midFlat(s, q, top, 1);
    for (let k = 0; k < 4; k++) {
      const w = midWall(s, q, k);
      w.slab(0, w.len, top - 0.8, top + 0.8, 0.25, MID_INK, MID_T | MID_B | MID_K, -1, -0.2); w.g(0.1, w.len - 0.1, top - 0.4, top + 0.4, 0.28);
      if (hh > 6 && F.includes(k)) w.board(w.len / 2, hh * 0.28, podTop + 4, podTop + hh + 2, MID_PIC.poster[(v + k) % 6]);
    }
    hh = 0;
  }
}

// ---- docks and works ----------------------------------------------------------------------------
const MID_CRATES = ["SCENERY", "COSTUMES", "PROPS", "LIGHTS", "STAGE DOOR", "ORCHESTRA"];
function midDock(R: any, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = midWall(s, W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  L.bays.forEach((b, i) => {
    // (docksite.ts buildDockSite leaves some doors part open, by this same number.)
    if (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    // Each door is a small stage: a curtain with a star, a player between two curtains, or a pair of posters.
    // (A used door's star lies under the dark that covers the door from the floor up as it rises, 14 cm out: dockfx.ts.)
    const u = U(b), o = used.includes(i) ? 0.115 : 0.122, y0 = P + 0.06, y1 = P + H - 0.12, k = (v + i) % 3;
    if (k === 0 || used.includes(i)) { w.folds(u - dw + 0.04, u + dw - 0.04, y0, y1, o, v + i, 0.42); w.star(u, (y0 + y1) / 2, Math.min(dw, H / 2) * 0.62, o + 0.02); }
    else w.art(u, y0, Math.min(dw * 0.95, (y1 - y0) / 2.25), 2 - k, v + i, o);
  });
  // Dancers and stars along the platform's face, and a valance with bulbs over the doors.
  const face = midWall(s, frontRect(side, L.a0, L.a1, L.edge, L.wall), f), y1 = P + H + 1.15, n = Math.round(face.len / 1.2), e = face.len / n;
  face.g(0.05, face.len - 0.05, 0.1, 1, 0.03, MID_DEEP); for (let i = 0; i < n; i++) if (i % 2) face.star((i + 0.5) * e, 0.54, 0.36, 0.05); else face.pic(i * e, (i + 1) * e, 0.16, 0.94, 0.05, MID_PIC.chorus);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  if (t.top > y1 + 1.6) for (const [a, b] of midSpans(0.1, w.len - 0.1, cut)) {
    w.q(a, b, y1, y1 + 1.5, 0.09, MID_BOARD[v % 3]); for (const y of [0.14, 1.36]) w.bulbs(a + 0.1, b - 0.1, y1 + y, 0.12, 1.1, 0.14);
    const word = MID_CRATES[(v + (a > 1 ? 3 : 0)) % 6], h = Math.min(0.85, (b - a - 0.8) / word.length / 0.74);
    if (h > 0.4) w.word(word, (a + b) / 2, y1 + 0.75 - h / 2, h, 0.13, MID_CREAM);
  }
  if (L.deep || t.top < 12) w.crest(w.len * 0.3, t.top + 0.55, v);
  // Stars on the yard's floor, where the stage hands would mark the actors' places.
  const m = (L.bays[used[0]] + (L.a0 + L.a1) / 2) / 2, deep = Math.min(L.edge - 1.2, 15);
  const put = (a: number, q: number, r: number, c: number) => { const [x, z] = frontPt(side, Math.max(10 + r, Math.min(50 - r, a)), L.edge - q); midFlatStar(g, x, 0.052, z, r, side * Math.PI / 2 + 0.3, c); };
  put(m, deep * 0.55, Math.min(4.6, deep * 0.4), 0xd09a2a); for (const i of L.deep ? [-2, -1, 1, 2] : [-1, 1]) put(m + i * 6.5, deep * (i % 2 ? 0.3 : 0.7), Math.min(2, deep * 0.2), i % 2 ? 0xa02a30 : 0x6f4a90);
  for (const k of [1, 2, 3]) midWall(s, W, (f + k) % 4).blank(v + k, t.top);
}
function midWorks(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const v = Math.floor(t.top * 100);
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) midWall(s, t, i).blank(v + i, t.top);
}

// A stand has a theatre's marquee over its door, a prop on that, and pictures on its other walls. (A container has no marquee.)
function midStand(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as StandLayout, b = standBox(L), r = frontRect(L.side, b.a0, b.a1, b.n0, b.n1), f = FACE_OF[L.side], v = Math.floor(L.look * 99), w = midWall(s, r, f), hut = L.stand !== "container";
  if (hut) w.marquee([[0.1, w.len - 0.1]], v);
  w.crest(w.len / 2, hut ? CURB_H + MID_MQ1 : t.high, v);
  for (const k of [1, 2, 3]) { const q = midWall(s, r, (f + k) % 4); q.art(q.len / 2, CURB_H + 0.3, Math.min(1.15, q.len / 2 - 0.2), k === 2 ? 3 : 1, v + k, 0.15); }
}
// A garage's stair tower has posters on it and a prop on top, and more posters stand on the wall either side of it.
function midGarage(R: any, _g: Batch, s: Batch, rnd: () => number) {
  const f = FACE_OF[R.side], H = GARAGE_H, v = Math.floor(rnd() * 60), back = midWall(s, frontRect(R.side, 25, 41, 41.7, 42), f);
  for (let k = 0; k < 4; k++) { const w = midWall(s, frontRect(R.side, 29.5, 35.5, 40.2, 41.97), (f + k) % 4); for (const u of k % 2 ? [0.885] : [1.25, 4.75]) w.poster(u, H + 0.35, 2.5, v + k + u, 0.06); if (!k) w.crest(3, H + 3.6, v); }
  for (const w of [back, back.back()]) for (const u of [0.65, 2.1, 3.55, 12.45, 13.9, 15.35]) w.poster(u, H + 1.09, 1.9, v + u, -0.12);
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: three globes over a dark post, with a show's banner hung along the kerb.
const midGlobe = (s: Batch, x: number, y: number, z: number, r: number) => s.lathe("midGlobe", [[0, 0], [1, 0.5], [0, 1]], x, y - r * 1.15, z, r, r * 2.3, 0xfff0c8, 4);
function midLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  pavementObstacle(x, z, 0.23);
  const d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d, i = Math.floor(hash2(Math.round(x * 7), Math.round(z * 7), 0, 0x91) * 6);
  s.tubeSeg(x, CURB_H + 0.35, z, 0.23, 0.7, MID_GOLD, 5); s.tubeSeg(x, 3.5, z, 0.1, 6.3, 0x24202a, 4);
  s.aux.set(0, 0, MID_WARM); midGlobe(s, x, 6.95, z, 0.42); for (const k of [-1, 1]) midGlobe(s, x - nz * k * 0.75, 6.2, z + nx * k * 0.75, 0.34); s.aux.set(0, 0, -1);
  s.tubeSeg(x, 6, z, 0.05, 1.7, 0x24202a, 3, Math.abs(nx) > 0.7 ? Math.PI / 2 : 0, Math.abs(nx) > 0.7 ? 0 : Math.PI / 2);
  for (const k of [-1, 1]) new MidWall(s, x, z, -nz * k, nx * k, 1).pic(-0.74, 0.74, 3.5, 5.9, 0.1, MID_PIC.poster[(i + k + 1) % 6]);
}
// A star laid in the middle of a junction, inside the crossings and clear of every painted line.
function midStar(R: any, g: Batch) {
  const c = [0x54283a, 0x3a2c52, 0x23443f][R.v % 3], P = (i: number): MidPt => [MID_HUB[i % 24] * 4.3, 0.022, MID_HUB[i % 24 + 1] * 4.3];
  for (let i = 0; i < 24; i += 2) g.tri(0, 0.022, 0, ...P(i), ...P(i + 2), c);
  midFlatStar(g, 0, 0.044, 0, 4, 0, 0xd9a42e);
}
// A red carpet from a door to the kerb, with gold edges. (None under snow.)
function midCarpet(R: any, g: Batch) {
  if (DC.plan?.climate?.snowCover) return;
  const w = R.w, len = R.len, y = CURB_H + 0.057, at = (x0: number, x1: number, h: number, c: number) => g.quad([x0, h, 0], [x1, h, 0], [x1, h, -len], [x0, h, -len], c, -1);
  at(-w / 2, w / 2, y, 0xc01f28); for (const k of [-1, 1]) at(k * (w / 2 - 0.12) - 0.06, k * (w / 2 - 0.12) + 0.06, y + 0.022, MID_GOLD);
}

// ---- over the streets ---------------------------------------------------------------------------
const MID_GATE_Y = 15.6, MID_SHOUT = ["DOORS OPEN", "TONIGHT", "HATS OFF", "HOORAY", "CURTAIN UP"];
// What stands on the pavements under a gate: a column's foot each side, with a poster on each face.
function midGate(R: any, _g: Batch, s: Batch) {
  const half = R.half, v = R.v;
  for (const z of [-half, half]) {
    pavementObstacle(0, z, 0.75);
    s.box(0, 0.45, z, 1.5, 0.9, 1.5, MID_GOLD); s.box(0, 2.15, z, 1.28, 2.5, 1.28, MID_DRAPES[v % 3][1]); s.box(0, 3.57, z, 1.44, 0.35, 1.44, MID_GOLD);
    for (let i = 0; i < 4; i++) midWall(s, { x0: -0.64, x1: 0.64, z0: z - 0.64, z1: z + 0.64 }, i).pic(0.04, 1.24, 1.1, 3.3, 0.03, MID_PIC.poster[(v + i) % 6]);
  }
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
}
// The rest of it, over the roofs, is a landmark, which no tile holds: a tile with a piece 20 m up would be drawn
// behind every roof between. It faces along the street both ways; `lit` draws only what shines, a little proud.
// Kind 0 is a theatre's curtain, 1 the boards the chorus kicks on, and 2 a prop some 19 m tall.
function midOver(b: Batch, R: any, lit: boolean) {
  const half = R.half, v = R.v, kind = R.kind, Y = MID_GATE_Y, L = half * 2, c = MID_DRAPES[v % 3], e = lit ? 0.08 : 0, o = (kind ? 1.12 : 0.5) + e;
  if (!lit) { for (const z of [-half, half]) b.box(0, Y / 2 + 1.87, z, 0.9, Y - 3.74, 0.9, 0x2b2430); b.box(0, kind ? Y + 0.6 : Y + 5.9, 0, kind ? 2.2 : 0.9, kind ? 1.2 : 2.3, L + 3.8, kind ? MID_DEEP : MID_INK); }
  for (const k of [-1, 1]) {
    const w = new MidWall(b, 0, k * half, 0, -k, L);
    for (const h of kind ? [0.85] : [4.8, 6.8]) w.q(-1.85, L + 1.85, Y + h, Y + h + 0.3, o, MID_GOLD);
    if (kind === 2) w.fig(half, Y + 1.2, 5.5, 0.4 + e * 2, v, -1, !lit);
    if (kind) { if (lit) for (let i = 0; i < 9; i++) w.q((i + 0.22) * L / 9, (i + 0.78) * L / 9, Y + 0.2, Y + 0.7, 1.2, 0xffe9a8); continue; }
    // (The valance hangs in scallops, and its tails over the pavements, 1.9 m out from each post.)
    for (let i = -2; i < 10; i++) {
      const tail = i < 0 || i > 7, q = tail ? 0.95 : L / 8, u = i > 7 ? L + (i - 8) * q : i * q, lo = tail ? 7.5 + (i % 2) : Y + 1.5;
      w.q(u, u + q, lo, Y + 4.8, 0.3 + e, c[i & 1]); w.shape(u + q / 2, lo, q / 2, 0.3 + e, [-1, 0, -0.6, -1, 0, -1.5, 0.6, -1, 1, 0], i & 1 ? MID_GOLD : c[0], -1);
    }
    w.word(MID_SHOUT[v % 5], half, Y + 5.35, 1.25, o, MID_CREAM, -1);
  }
}
// ---- the chorus line ----------------------------------------------------------------------------
// A dancer about 5 m tall in a top hat and tails, facing along x, her kicking leg a copy of its own. Both are
// solid, since the truck drives past them and stops beside them.
const MID_CHORUS_STEP = 2.95, MID_STAGE_Y = 0.9;
const midBoxes = (b: Batch, l: number[][]) => { b.aux.set(0, 0, -6); for (const [x, y, w, h, d, c] of l) b.box(x, y, 0, d, h, w, c); };   // (x ahead, y, wide, high, deep, colour)
const midDancer = (b: Batch) => midBoxes(b, [
  [0, 1.2, 0.4, 2.4, 0.36, 0xffc9a0], [0, 3.05, 0.92, 1.7, 0.6, MID_RED], [0, 3.62, 2.7, 0.26, 0.24, MID_GOLD],
  [0, 4.28, 0.72, 0.78, 0.66, 0xffc9a0], [0, 4.7, 1.24, 0.14, 1.1, MID_GOLD], [0, 5.08, 0.76, 0.66, 0.7, MID_GOLD],
]);
const midLeg = (b: Batch) => midBoxes(b, [[0.31, -1, 0.36, 2, 0.34, 0xffc9a0], [0.37, -2.15, 0.46, 0.5, 0.46, MID_RED]]);   // (it hangs from its hip at the origin and swings about x, ahead of the next one's arm)

function* midListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
export const MID_DRESS: CityDress = {
  draws: { midRow, midShop, midCourt, midTower, midStar, midCarpet, midGate, midProp, midTrio },
  trim: { dock: midDock, warehouse: midWorks, stand: midStand, garage: midGarage },
  lamp: midLamp,
  markReach: 1400,
  marks: (plan) => [...midListed(plan, "midGate")].map((r, i) => ({ name: `${["curtain", "chorus", "prop"][r.kind as number]} ${r.v} ${i}`, at: r.at!, draw: (b) => midOver(b, r, false), lights: (b) => midOver(b, r, true) })),
  movers: (plan) => {
    const G = [...midListed(plan, "midGate")], line = (r: Recipe, n: number, turn: number, y: number, size: number) => Array.from({ length: n }, (_, j) => {
      const [x, z, a] = r.at!, rot = a + turn, u = (j - (n - 1) / 2) * MID_CHORUS_STEP * size; return { j, x: x + Math.sin(rot) * u, z: z + Math.cos(rot) * u, yaw: rot, y, size };
    });
    const C = [...G.filter((r) => r.kind === 1).flatMap((r) => line(r, 5, 0, MID_GATE_Y + 1.6, 1)), ...[...midListed(plan, "midTrio")].flatMap((r) => line(r, 3, Math.PI / 2, MID_STAGE_Y, 0.75))], B = G.filter((r) => r.kind === 2).slice(0, 3);
    // (The line bobs together, and the kick runs along it.)
    return [
      ...[midDancer, midLeg].map((draw, leg) => ({ n: C.length, reach: 200, draw, pose(t: number, i: number, p: MoverPose) {
        const d = C[i], k = Math.max(0, Math.sin((t * 0.55 - d.j * 0.09) * 2 * Math.PI));
        p.x = d.x; p.z = d.z; p.yaw = d.yaw; p.scale = d.size; p.y = d.y + d.size * (0.25 * k + leg * 2.35); p.roll = leg * 2.1 * k;
      } })),
      { // Searchlights from the giants' feet.
        beam: true, n: B.length * 2, draw: (b) => moverBeam(b, 240, 1.4, 13, 0xfff0d0, 10),
        pose(t, i, p) { const [x, z] = B[i >> 1].at!; p.x = x; p.z = z; p.y = 34; p.yaw = t * 0.13 * (i % 2 ? 1 : -1) + i * 2.1; p.pitch = -0.85 - 0.25 * Math.sin(t * 0.19 + i * 2); },
      },
    ];
  },
  // A low skyline of dark roofs under lit signs on frames, all the way round.
  backdrop(b, B) {
    B.fog(); B.ridge(14, 26, 0x4a3f68, B.R + 250);
    for (let i = 0; i < 64; i++) {
      const a = (i + B.rnd() * 0.6) / 64 * Math.PI * 2, [x, z] = B.at(a, B.R + 60 + B.rnd() * 120), h = 24 + B.rnd() * 34, w = 34 + B.rnd() * 34, cs = Math.cos(a), sn = Math.sin(a);
      const face = (to: Batch, u0: number, u1: number, y0: number, y1: number, c: number, e: number) => { const P = (u: number, y: number): MidPt => [x - cs * e - sn * u, y, z - sn * e + cs * u]; to.fade(P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), c, c); };
      b.box(x, h / 2, z, w * 0.6, h, w, B.haze([0x6a3440, 0x4a3f68, 0x3f5560, 0x7a4a38][i % 4], 0.35), -a);
      for (let k = 0; k < 3; k++) face(B.glow, -w * 0.42, w * (0.1 + B.rnd() * 0.3), 5 + k * h / 3.4, 9 + k * h / 3.4, 0xa8742c, w * 0.3 + 1);
      if (i % 2) continue;
      // A roof sign: a board on a leg, with stripes of light for its lines of type.
      const W = 13 + B.rnd() * 13, H = 16 + B.rnd() * 14, c = [MID_RED, MID_GOLD, 0x8a3fc0, 0x1f9a88, 0xff6a9a][(i >> 1) % 5];
      face(b, -2, 2, h, h + 7, B.haze(MID_INK, 0.4), 2);
      for (const [to, e] of [[b, 3], [B.glow, 5]] as const) { face(to, -W, W, h + 6, h + 6 + H, c, e); for (const k of [0.2, 0.52]) face(to, -W * 0.8, W * 0.8, h + 6 + H * k, h + 6 + H * (k + 0.2), 0xffe2a0, e + 1); }
    }
  },
};
