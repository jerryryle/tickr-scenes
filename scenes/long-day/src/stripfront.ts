// A neon strip's shopfronts (Sun Mesa's 42nd St): each building facing the strip is dressed in one
// of a few looks, by its city file's `stripFront` row. A look is painted parts that read by day and
// bulbs and neon that read after dark:
//   deco     a stepped false front over the roof with the shop's word, a neon outline round its
//            steps and a sunburst on top, and a bulb-lit canopy over the storefront;
//   googie   a folded-plate canopy edged in neon, racing stripes at the floor line, and a capsule
//            sign with the word and two starbursts on the parapet;
//   theatre  a deep marquee with chasing bulbs and the word, and over the roof a big name panel
//            framed in chasing bulbs;
//   awning   a striped awning with a scalloped hem, its cream stripes backlit, a festoon of bulbs
//            along its hem, and the word in big flat letters standing on the roof;
//   canopy   a bulb-lit canopy, and the word in big flat letters on the roof;
//   podium   an office podium's word in tall letters on its roof edge, and a bulb-lit canopy over
//            its door;
//   side     a corner building's flank: racing stripes and a neon tube along the parapet.
// Everything is in the chunk's solid and lamp batches (the lamp batch animates the bulbs and neon:
// signallamps.ts), so a front adds no draw call, object or light.
import { DRAW } from "./contents.ts";
import { CURB_H } from "./grid.ts";
import { DC } from "./decor.ts";
import { NEON_BLINK, NEON_CHASE, NEON_STEADY } from "./signallamps.ts";
import type { Batch } from "./geom.ts";

const SF_BULB = 0xfff0c0, SF_STEEL = 0x2e3236, SF_CREAM = 0xf6ecd2;

// Strokes of the letters the strip spells, on a 2 by 4 grid (decor.ts NEON_FONT's, with an X).
const SF_FONT: Record<string, number[][]> = {
  A: [[0, 0, 0, 3], [2, 0, 2, 3], [0, 3, 1, 4], [1, 4, 2, 3], [0, 2, 2, 2]],
  B: [[0, 0, 0, 4], [0, 4, 1.6, 4], [1.6, 4, 1.6, 2], [0, 2, 2, 2], [2, 2, 2, 0], [0, 0, 2, 0]],
  C: [[2, 0, 0, 0], [0, 0, 0, 4], [0, 4, 2, 4]],
  D: [[0, 0, 0, 4], [0, 4, 1.3, 4], [1.3, 4, 2, 3.2], [2, 3.2, 2, 0.8], [2, 0.8, 1.3, 0], [1.3, 0, 0, 0]],
  E: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.5, 2], [0, 0, 2, 0]],
  F: [[0, 0, 0, 4], [0, 4, 2, 4], [0, 2, 1.5, 2]],
  G: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 2], [2, 2, 1, 2]],
  H: [[0, 0, 0, 4], [2, 0, 2, 4], [0, 2, 2, 2]],
  I: [[1, 0, 1, 4], [0.4, 0, 1.6, 0], [0.4, 4, 1.6, 4]],
  K: [[0, 0, 0, 4], [0, 2, 2, 4], [0, 2, 2, 0]],
  L: [[0, 4, 0, 0], [0, 0, 2, 0]],
  M: [[0, 0, 0, 4], [0, 4, 1, 2], [1, 2, 2, 4], [2, 4, 2, 0]],
  N: [[0, 0, 0, 4], [0, 4, 2, 0], [2, 0, 2, 4]],
  O: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 0], [2, 0, 0, 0]],
  P: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [2, 2, 0, 2]],
  R: [[0, 0, 0, 4], [0, 4, 2, 4], [2, 4, 2, 2], [2, 2, 0, 2], [0.8, 2, 2, 0]],
  S: [[2, 4, 0, 4], [0, 4, 0, 2], [0, 2, 2, 2], [2, 2, 2, 0], [2, 0, 0, 0]],
  T: [[0, 4, 2, 4], [1, 4, 1, 0]],
  U: [[0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 4]],
  V: [[0, 4, 1, 0], [1, 0, 2, 4]],
  W: [[0, 4, 0, 0], [0, 0, 1, 2], [1, 2, 2, 0], [2, 0, 2, 4]],
  X: [[0, 0, 2, 4], [0, 4, 2, 0]],
  Y: [[0, 4, 1, 2], [2, 4, 1, 2], [1, 2, 1, 0]],
  Z: [[0, 4, 2, 4], [2, 4, 0, 0], [0, 0, 2, 0]],
};
// A word's width at letter height h (letters 2 units wide on a 4-unit height, 0.9 apart).
const sfWordW = (word: string, h: number) => (h / 4) * (word.length * 2 + (word.length - 1) * 0.9);

// One front's drawing context: the wall runs along x from x0 to x1 in the plane z, facing o (+1 for
// +z, -1 for -z). A part is placed u metres along the wall in its reading direction (left to right
// as seen from the street, so +x on a wall facing +z and -x on one facing -z), y up and `out`
// metres proud: X(u) and Z(out) are its world x and z.
class FrontWall {
  readonly len: number;
  readonly xs: number;
  constructor(readonly s: Batch, readonly L: Batch, readonly x0: number, readonly x1: number, readonly z: number, readonly o: number) { this.len = x1 - x0; this.xs = o > 0 ? x0 : x1; }
  X(u: number) { return this.xs + this.o * u; }
  Z(out: number) { return this.z + this.o * out; }
  // A box with its centre u along, y up and `out` proud, w along the wall, h tall and d deep.
  box(u: number, y: number, out: number, w: number, h: number, d: number, c: number) { this.s.box(this.X(u), y, this.Z(out), w, h, d, c); }
  // A bar from (ua, ya) to (ub, yb) in the wall's plane, `out` proud, t thick and d deep.
  bar(ua: number, ya: number, ub: number, yb: number, out: number, t: number, d: number, c: number, b = this.s) {
    const du = ub - ua, dv = yb - ya;
    b.boxR(this.X((ua + ub) / 2), (ya + yb) / 2, this.Z(out), Math.hypot(du, dv) + t, t, d, c, 0, 0, Math.atan2(dv, du * this.o));
  }
  // A neon tube from (ua, ya) to (ub, yb), `out` proud and w thick, in the lamp batch's current mode.
  tube(ua: number, ya: number, ub: number, yb: number, out: number, c: number, w = 0.07) {
    const du = ub - ua, dv = yb - ya;
    this.L.boxR(this.X((ua + ub) / 2), (ya + yb) / 2, this.Z(out), Math.hypot(du, dv) + w, w, w, c, 0, Math.atan2(0, this.o), Math.atan2(dv, du));
  }
  // A bulb at (u, y), `out` proud: a low pyramid pointing out from the wall, or down when `down`
  // (under a canopy). Its four faces cost a third of a box's twelve.
  bulb(u: number, y: number, out: number, down = false) {
    const x = this.X(u), z = this.Z(out), r = 0.085, o = this.o;
    const ax: [number, number, number] = down ? [0, -1, 0] : [0, 0, o], e2: [number, number, number] = down ? [0, 0, 1] : [0, 1, 0];
    const tip = [x + ax[0] * 0.09, y + ax[1] * 0.09, z + ax[2] * 0.09];
    const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [x + p * r, y + q * r * e2[1], z + q * r * e2[2]]);
    for (let i = 0; i < 4; i++) {
      const A = c[i], B = c[(i + 1) % 4], mx = (A[0] + B[0]) / 2 - x, my = (A[1] + B[1]) / 2 - y, mz = (A[2] + B[2]) / 2 - z;
      this.L.tri(A[0], A[1], A[2], B[0], B[1], B[2], tip[0], tip[1], tip[2], SF_BULB, [ax[0] + mx * 6, ax[1] + my * 6, ax[2] + mz * 6], true);
    }
  }
  steady(seed: number) { this.L.aux.set(seed, NEON_STEADY, 0); }
  // A word centred at u with its foot at y, letters h tall: each stroke a painted bar in `face`
  // (none: tubes only) with a neon tube of colour c on it. `blink`: the word blinks.
  word(word: string, u: number, y: number, h: number, out: number, face: number | null, c: number, blink = false, thick = 0.13) {
    const k = h / 4, t = Math.max(0.12, h * thick), tw = Math.max(0.07, h * 0.05);
    let a = u - sfWordW(word, h) / 2;
    this.L.aux.set(blink ? (this.x0 % 1.3) : this.x0, blink ? NEON_BLINK : NEON_STEADY, 0);
    for (const ch of word) {
      for (const [p, q, r, v] of SF_FONT[ch] ?? []) {
        if (face !== null) this.bar(a + p * k, y + q * k, a + r * k, y + v * k, out, t, 0.16, face);
        this.tube(a + p * k, y + q * k, a + r * k, y + v * k, out + (face !== null ? 0.1 : 0.04), c, tw);
      }
      a += 2.9 * k;
    }
  }
  // A row of chasing bulbs from (ua, ya) to (ub, yb), `out` proud, about `step` apart, chasing in
  // threes from index k; returns the index after the last.
  bulbs(ua: number, ya: number, ub: number, yb: number, out: number, step: number, k: number) {
    const n = Math.max(1, Math.round(Math.hypot(ub - ua, yb - ya) / step));
    for (let i = 0; i < n; i++) { this.L.aux.set(k % 3, NEON_CHASE, 3); this.bulb(ua + ((ub - ua) * i) / n, ya + ((yb - ya) * i) / n, out); k++; }
    return k;
  }
  // A burst of 8 rays round (u, y), long and short by turns, painted in `paint` with neon of c on
  // the long ones; the rays sweep round (chase) when `sweep`.
  burst(u: number, y: number, out: number, r: number, paint: number, c: number, sweep: boolean) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, l = i % 2 ? r * 0.55 : r, ca = Math.cos(a), sa = Math.sin(a);
      this.bar(u + ca * 0.12, y + sa * 0.12, u + ca * l, y + sa * l, out, 0.1, 0.08, paint);
      if (i % 2 === 0) {
        if (sweep) this.L.aux.set(i / 2, NEON_CHASE, 4); else this.L.aux.set(u + y, NEON_BLINK, 0);
        this.tube(u + ca * 0.12, y + sa * 0.12, u + ca * l, y + sa * l, out + 0.07, c);
      }
    }
    this.s.ico(this.X(u), y, this.Z(out), 0.18, c, 1);
  }
}

// A canopy over the storefront, w wide centred at u, `dep` deep, its fascia from yb to yt: its
// fascia in `trim` with a stripe of `band`, chasing bulbs along its front and ends, and two rows of
// steady bulbs under it.
function sfCanopy(F: FrontWall, u: number, w: number, dep: number, yb: number, yt: number, trim: number, band: number) {
  F.box(u, (yb + yt) / 2, dep / 2, w, yt - yb, dep, trim);
  F.box(u, (yb + yt) / 2, dep + 0.01, w - 0.1, (yt - yb) * 0.4, 0.04, band);
  const ym = (yb + yt) / 2, h = w / 2;
  let k = F.bulbs(u - h + 0.1, yt + 0.02, u + h - 0.1, yt + 0.02, dep + 0.05, 0.42, 0);
  k = F.bulbs(u + h + 0.06, ym, u + h + 0.06, ym, 0.3, 1, k);
  k = F.bulbs(u + h + 0.06, ym, u + h + 0.06, ym, dep - 0.2, 1, k);
  k = F.bulbs(u - h - 0.06, ym, u - h - 0.06, ym, dep - 0.2, 1, k);
  F.bulbs(u - h - 0.06, ym, u - h - 0.06, ym, 0.3, 1, k);
  F.steady(F.x0 + 0.5);
  for (const out of [0.45, dep - 0.3]) for (let a = u - h + 0.5; a < u + h - 0.3; a += 0.9) F.bulb(a, yb - 0.02, out, true);
}

// The word in big flat letters standing on a roof at `top`, set back `back` behind the wall, h
// tall: painted in `face` on a steel frame, with neon of colour c.
function sfRoofLetters(F: FrontWall, word: string, u: number, top: number, back: number, h: number, face: number, c: number) {
  const w = sfWordW(word, h), y = top + 0.35;
  for (const yy of [y + h * 0.25, y + h * 0.7]) F.box(u, yy, -back - 0.2, w + 0.4, 0.1, 0.1, SF_STEEL);
  for (let a = u - w / 2; a <= u + w / 2 + 0.01; a += w / Math.max(1, Math.round(w / 2.2))) F.box(a, top + (h + 0.35) / 2, -back - 0.25, 0.12, h + 0.35, 0.12, SF_STEEL);
  F.word(word, u, y, h, -back, face, c, false, 0.19);
}

DRAW.stripFront = (R, _g, s) => {
  const F = new FrontWall(s, DC.lamps, R.x0 as number, R.x1 as number, R.z as number, R.o as number);
  const top = R.top as number, word = R.word as string, c = R.c as number, body = R.body as number, trim = R.trim as number;
  const len = F.len, mid = len / 2, y0 = CURB_H;
  // The parapet's front tube and the stripes at the floor line, which several looks share.
  const parapetTube = (from: number, to: number) => { F.steady(F.x0 + 0.3); F.tube(from, top + 0.45, to, top + 0.45, 0.06, c); };
  const stripes = (cols: number[]) => cols.forEach((col, i) => F.box(mid, y0 + 4.32 + i * 0.2, 0.025, len - 0.04, 0.14, 0.05, col));
  switch (R.style) {
    case "deco": {
      // Three steps rising over the roof, each capped in cream, the word on the lowest.
      const W = Math.min(len - 1.6, Math.max(sfWordW(word, 1.2) + 2.6, 7.5)), steps = [[W, 1.5], [W * 0.66, 2.5], [W * 0.32, 3.3]];
      let yb = top - 0.6;
      steps.forEach(([w, h], i) => {
        const yt = top + h;
        F.box(mid, (yb + yt) / 2, 0.06 - i * 0.03 - 0.15, w, yt - yb, 0.3, body);
        F.box(mid, yt + 0.07, 0.05 - i * 0.03 - 0.15, w + 0.2, 0.14, 0.42, trim);
        F.bulbs(mid - w / 2, yt + 0.2, mid + w / 2, yt + 0.2, -0.05, 0.45, i);
        yb = yt;
      });
      // The neon outline up the steps' faces and across their treads, one polyline.
      const ink = trim === SF_CREAM ? c : trim, e = 0.18, left: [number, number][] = [];
      steps.forEach(([w, h], i) => left.push([-w / 2 + e, i ? top + steps[i - 1][1] - e : top - 0.4], [-w / 2 + e, top + h - e]));
      const pts = [...left, ...left.slice().reverse().map(([a, b]) => [-a, b] as [number, number])];
      F.steady(F.x0 + 1.7);
      for (let i = 0; i + 1 < pts.length; i++) F.tube(mid + pts[i][0], pts[i][1], mid + pts[i + 1][0], pts[i + 1][1], 0.1, ink);
      F.word(word, mid, top - 0.35, Math.min(1.2, (W - 2.6) / sfWordW(word, 1)), 0.1, 0x22252b, c, false, 0.17);
      F.burst(mid, top + 3.3 + 1.0, -0.15, 1.0, trim, c, true);
      sfCanopy(F, mid, Math.min(len - 2, 9), 1.4, y0 + 3.2, y0 + 3.8, trim, body);
      break;
    }
    case "googie": {
      // A folded-plate canopy, its front edge a zigzag of neon.
      const n = Math.max(3, Math.round((len - 1.6) / 1.7)), pw = (len - 1.6) / n, dep = 1.45, yc = y0 + 3.55;
      F.steady(F.x0 + 2.1);
      for (let i = 0; i < n; i++) {
        const a = 0.8 + i * pw, up = i % 2 ? 0.3 : -0.3, ya = yc - up, yb = yc + up;
        F.bar(a, ya, a + pw, yb, dep / 2, 0.1, dep, i % 2 ? body : trim);
        F.tube(a, ya, a + pw, yb, dep + 0.02, c);
      }
      F.steady(F.x0 + 0.9);
      for (let a = 1.3; a < len - 1; a += 1.0) F.bulb(a, yc - 0.38, 0.6, true);
      stripes([body, trim, c]);
      // The capsule sign on the parapet, with a starburst at each end.
      const W = sfWordW(word, 0.9) + 1.2, sy = top + 1.1;
      F.box(mid, sy, -0.1, W, 1.3, 0.24, trim);
      for (const e of [-1, 1]) F.s.cyl(F.X(mid + (e * W) / 2), sy, F.Z(-0.1), 0.65, 0.24, trim, 10, Math.PI / 2);
      for (const e of [-1, 1]) F.box(mid + e * W * 0.3, top + 0.2, -0.15, 0.16, 0.6, 0.16, SF_STEEL);
      F.word(word, mid, sy - 0.45, 0.9, 0.04, null, c);
      for (const e of [-1, 1]) { F.box(mid + e * (W / 2 + 1.5), top + 0.75, -0.2, 0.12, 1.5, 0.12, SF_STEEL); F.burst(mid + e * (W / 2 + 1.5), top + 1.55, -0.2, 0.85, SF_CREAM, c, false); }
      parapetTube(0.1, len - 0.1);
      break;
    }
    case "theatre": {
      // The marquee: a deep box, its board white with the word in red, bulbs chasing round it and
      // a grid of them under it.
      const w = Math.min(len - 2, 12), dep = 1.45, yb = y0 + 3.15, yt = y0 + 4.5, h = w / 2;
      F.box(mid, (yb + yt) / 2, dep / 2, w, yt - yb, dep, trim);
      F.box(mid, (yb + yt) / 2, dep + 0.01, w - 0.6, 0.9, 0.04, SF_CREAM);
      F.word("TONITE", mid, yb + 0.33, 0.7, dep + 0.02, null, 0xff2a3a);
      let k = F.bulbs(mid - h + 0.1, yt - 0.1, mid + h - 0.1, yt - 0.1, dep + 0.04, 0.36, 0);
      k = F.bulbs(mid + h - 0.1, yb + 0.12, mid - h + 0.1, yb + 0.12, dep + 0.04, 0.36, k);
      for (const e of [-1, 1]) F.bulbs(mid + e * (h + 0.04), yt - 0.15, mid + e * (h + 0.04), yb + 0.15, dep - 0.2, 0.4, 0);
      F.steady(F.x0);
      for (const out of [0.4, 0.95]) for (let a = mid - h + 0.4; a < mid + h - 0.2; a += 0.7) F.bulb(a, yb - 0.02, out, true);
      // The name panel over the roof, framed in chasing bulbs, its letters gold.
      const N = Math.min(len - 1, sfWordW(word, 2.0) + 2.4), ny0 = top - 1.2, ny1 = top + 3.0, hn = N / 2;
      F.box(mid, (ny0 + ny1) / 2, -0.1, N, ny1 - ny0, 0.3, body);
      F.box(mid, ny1 + 0.08, -0.1, N + 0.2, 0.16, 0.4, SF_CREAM);
      for (const e of [-1, 1]) F.box(mid + e * 1.5, top + 0.5, -1.2, 0.16, 5, 0.16, SF_STEEL);
      F.word(word, mid, ny0 + 1.4, 2.0, 0.08, 0xe8b830, c);
      k = F.bulbs(mid - hn + 0.2, ny1 - 0.2, mid + hn - 0.2, ny1 - 0.2, 0.1, 0.4, 0);
      k = F.bulbs(mid + hn - 0.2, ny1 - 0.2, mid + hn - 0.2, ny0 + 0.35, 0.1, 0.4, k);
      k = F.bulbs(mid + hn - 0.2, ny0 + 0.35, mid - hn + 0.2, ny0 + 0.35, 0.1, 0.4, k);
      F.bulbs(mid - hn + 0.2, ny0 + 0.35, mid - hn + 0.2, ny1 - 0.2, 0.1, 0.4, k);
      F.burst(mid, ny1 + 1.1, -0.1, 0.9, SF_CREAM, c, true);
      break;
    }
    case "awning": {
      // Stripes of the awning sloping out and down from the wall, a scallop hanging under each.
      const dep = 1.4, ya = y0 + 4.0, yf = y0 + 3.35, n = Math.max(6, Math.round((len - 1.2) / 0.55)), sw = (len - 1.2) / n;
      const tilt = Math.atan2(ya - yf, dep) * F.o;
      for (let i = 0; i < n; i++) {
        const a = 0.6 + (i + 0.5) * sw, col = i % 2 ? SF_CREAM : body;
        // (The cream stripes are in the lamp batch: a backlit awning, glowing after dark.)
        const b = i % 2 ? F.L : F.s;
        F.steady(F.x0 + 0.7);
        b.boxR(F.X(a), (ya + yf) / 2, F.Z(dep / 2), sw + 0.005, 0.05, Math.hypot(dep, ya - yf), col, tilt, 0, 0);
        const zc = F.Z(dep + 0.005), r = sw / 2;
        for (let j = 0; j < 3; j++) {
          const p = Math.PI + (j * Math.PI) / 3, q = Math.PI + ((j + 1) * Math.PI) / 3;
          b.tri(F.X(a), yf, zc, F.X(a) + Math.cos(p) * r, yf + Math.sin(p) * r, zc, F.X(a) + Math.cos(q) * r, yf + Math.sin(q) * r, zc, col, [0, 0, F.o], b === F.L);
        }
      }
      F.bulbs(0.6, yf + 0.03, len - 0.6, yf + 0.03, dep + 0.06, sw, 0);
      sfRoofLetters(F, word, mid, top, 0.7, Math.min(2.2, (len - 2) / sfWordW(word, 1)), c, c);
      parapetTube(0.1, len - 0.1);
      break;
    }
    case "canopy": {
      sfCanopy(F, mid, Math.min(len - 2, 10), 1.4, y0 + 3.2, y0 + 3.8, trim, body);
      sfRoofLetters(F, word, mid, top, 0.7, Math.min(2.2, (len - 2) / sfWordW(word, 1)), c, c);
      parapetTube(0.1, len - 0.1);
      break;
    }
    case "podium": {
      const door = (R.door as number | undefined) ?? F.X(mid), du = (door - F.xs) * F.o;
      sfRoofLetters(F, word, mid, top, 0.9, Math.min(3.2, (len - 3) / sfWordW(word, 1)), c, c);
      parapetTube(0.1, len - 0.1);
      sfCanopy(F, Math.max(5, Math.min(len - 5, du)), 8, 1.4, y0 + 4.2, y0 + 4.8, trim, c);
      break;
    }
    case "side": {
      stripes([trim, body]);
      parapetTube(0.1, len - 0.1);
      break;
    }
  }
  F.L.aux.set(0, 0, -1);
};
