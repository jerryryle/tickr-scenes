// A neon strip's dressing, as a city's contents list it (Sun Mesa's 42nd St): roadside pylon signs
// on the pavements, here; at each end a gateway over the street (stripgate.ts `stripGate`); and the
// dressing of the fronts facing it (stripfront.ts `stripFront`).
// Every tube and bulb is in the chunk's lamp batch, which animates them (signallamps.ts: steady,
// blinking and chasing neon), so a pylon adds no draw call or light.
//
// The pylons come in five kinds, each its own silhouette: a tall blade with its word spelt down it
// (`stripBlade`), a cabinet under a bent arrow of bulbs (`stripArrow`), a pill-shaped panel under a
// boomerang and an atom (`stripAtom`), a motel's pennant over a VACANCY plate (`stripMotel`) and a
// roundel (`stripDisc`). Every kind stands in a plane square to the street, so its faces look up and
// down the street, and all share one row: the mast's foot (x, z), the street's direction (sx, sz),
// the word, the neon colour c and two enamels, `body` and `two`. The sign reaches over the road
// along (-sz, sx), so sx is +1 or -1 by the pavement the mast is on; it reaches at most 1.8 m back
// towards the shopfronts, and everything over the road is more than 5.5 m up.
import { DRAW, type Recipe } from "./contents.ts";
import type { Batch } from "./geom.ts";
import { CURB_H } from "./grid.ts";
import { DC, NEON_FONT, pavementObstacle } from "./decor.ts";
import { PK } from "./cityprobes.ts";
import { NEON_BLINK, NEON_CHASE, NEON_STEADY } from "./signallamps.ts";

const PY_MAST = 0xd9d4c6, PY_CREAM = 0xf3ecd8, PY_BULB = 0xfff3c4;
const PY_G = CURB_H;
const PYLON_BULB_W = 0.3, PYLON_BULB_STEP = 0.6;   // m: a bulb's size, and the spacing of a row of them

// A pylon's own frame: u runs from the mast across the street towards the road, v is the height
// over the street's ground and n runs along the street. `s` is the painted batch and `L` the lamps.
class Pylon {
  readonly x: number; readonly z: number; readonly sx: number; readonly sz: number;
  readonly ax: number; readonly az: number; readonly yaw: number;
  readonly word: string; readonly c: number; readonly body: number; readonly two: number;
  readonly L = DC.lamps;
  k = 0;   // (the next bulb's place in its chase)
  constructor(R: Recipe, readonly s: Batch) {
    this.x = R.x as number; this.z = R.z as number; this.sx = R.sx as number; this.sz = R.sz as number;
    this.ax = -this.sz; this.az = this.sx; this.yaw = Math.atan2(-this.az, this.ax);
    this.word = R.word as string; this.c = R.c as number; this.body = R.body as number; this.two = R.two as number;
    pavementObstacle(this.x, this.z, 0.3, PK.lamp);
  }
  px(u: number, n = 0) { return this.x + this.ax * u + this.sx * n; }
  pz(u: number, n = 0) { return this.z + this.az * u + this.sz * n; }
  // A slab in the sign's plane centred at (u, v): w across, h tall, t thick, turned by `a` from
  // level towards the road's side going up. It goes in batch b (the painted one unless given).
  slab(u: number, v: number, w: number, h: number, t: number, color: number, a = 0, b = this.s, n = 0) {
    b.boxR(this.px(u, n), v, this.pz(u, n), w, h, t, color, 0, this.yaw, a);
  }
  // A slab from (u0, v0) to (u1, v1), w wide.
  bar(u0: number, v0: number, u1: number, v1: number, w: number, t: number, color: number, b = this.s, n = 0) {
    this.slab((u0 + u1) / 2, (v0 + v1) / 2, Math.hypot(u1 - u0, v1 - v0) + (b === this.L ? w : 0), w, t, color, Math.atan2(v1 - v0, u1 - u0), b, n);
  }
  // A disc in the sign's plane, r across and t thick, with `seg` sides.
  disc(u: number, v: number, r: number, t: number, color: number, seg: number, b = this.s) {
    b.cyl(this.px(u), v, this.pz(u), r, t, color, seg, 0, Math.PI / 2, this.yaw + Math.PI / 2);
  }
  mast(u: number, top: number, r = 0.2, n = 0) {
    this.s.cyl(this.px(u, n), (PY_G + top) / 2, this.pz(u, n), r, top - PY_G, PY_MAST, 8);
  }
  // A neon tube of colour c from (u0, v0) to (u1, v1), d thick, standing proud of the plane n by
  // `t` (a tube right through a slab, t its thickness and a little more, shows on both faces).
  tube(u0: number, v0: number, u1: number, v1: number, d: number, t: number, c: number, n = 0) {
    this.L.boxR(this.px((u0 + u1) / 2, n), (v0 + v1) / 2, this.pz((u0 + u1) / 2, n), Math.hypot(u1 - u0, v1 - v0) + d, d, t, c, 0, this.yaw, Math.atan2(v1 - v0, u1 - u0));
  }
  // A bulb at (u, v) through a slab t thick, next in a chase of `of` (a steady one, of = 0).
  bulb(u: number, v: number, t: number, of: number) {
    if (of) this.L.aux.set(this.k++ % of, NEON_CHASE, of); else this.L.aux.set(this.x + u, NEON_STEADY, 0);
    this.L.box(this.px(u), v, this.pz(u), PYLON_BULB_W, PYLON_BULB_W, t + 0.12, PY_BULB, this.yaw);
  }
  // Bulbs from (u0, v0) towards (u1, v1), the last one short of it, chasing that way.
  bulbs(u0: number, v0: number, u1: number, v1: number, t: number, of: number) {
    const m = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / PYLON_BULB_STEP));
    for (let i = 0; i < m; i++) this.bulb(u0 + ((u1 - u0) * i) / m, v0 + ((v1 - v0) * i) / m, t, of);
  }
  // Bulbs round a rectangle centred at (u, v), w by h, running clockwise as seen from +n.
  ring(u: number, v: number, w: number, h: number, t: number, of: number) {
    const l = u - w / 2, r = u + w / 2, b = v - h / 2, tp = v + h / 2;
    this.bulbs(l, b, l, tp, t, of); this.bulbs(l, tp, r, tp, t, of); this.bulbs(r, tp, r, b, t, of); this.bulbs(r, b, l, b, t, of);
  }
  // `text` in neon of colour c, letters h tall, centred across at u with its foot at v, on both
  // faces of a slab t thick, each face's copy reading left to right from its own side.
  letters(text: string, u: number, v: number, h: number, t: number, c: number, mode = NEON_STEADY, seed = this.x) {
    const k = h / 4, lw = 2 * k, gap = 0.9 * k, total = text.length * lw + (text.length - 1) * gap, d = Math.max(0.1, h * 0.12);
    this.L.aux.set(seed, mode, 0);
    for (const f of [1, -1]) {
      // (Seen from +n, the reader's right is towards -u.)
      let at = -total / 2;
      for (const ch of text) {
        for (const [a, b, cc, dd] of NEON_FONT[ch] ?? []) this.tube(u - f * (at + a * k), v + b * k, u - f * (at + cc * k), v + dd * k, d, d, c, f * (t / 2 + d / 2));
        at += lw + gap;
      }
    }
    this.L.aux.set(0, 0, -1);
  }
  // A neon arc round (u, v) of radius r from angle a0 to a1 in `seg` straight pieces, through a slab
  // t thick so it shows on both faces.
  arc(u: number, v: number, r: number, a0: number, a1: number, seg: number, t: number, c: number) {
    const pt = (i: number) => { const a = a0 + ((a1 - a0) * i) / seg; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; };
    for (let i = 0; i < seg; i++) { const [u0, v0] = pt(i), [u1, v1] = pt(i + 1); this.tube(u0, v0, u1, v1, 0.13, t, c); }
  }
  // A star of neon rays round (u, v): `rays` of them in the plane, long and short by turns, blinking.
  star(u: number, v: number, r: number, rays: number, t: number, c: number, phase: number) {
    this.L.aux.set(phase, NEON_BLINK, 0);
    for (let i = 0; i < rays; i++) {
      const a = (i * 2 * Math.PI) / rays + Math.PI / 2, l = i % 2 ? r * 0.55 : r, ca = Math.cos(a), sa = Math.sin(a);
      this.tube(u + ca * 0.2, v + sa * 0.2, u + ca * l, v + sa * l, 0.12, t, i % 2 ? PY_BULB : c);
    }
    this.L.aux.set(0, 0, -1);
  }
  // A triangle (u0, v0) (u1, v1) (u2, v2) of enamel, on both faces of a slab t thick.
  tri(u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, t: number, color: number) {
    for (const f of [1, -1]) {
      const n = (f * t) / 2;
      this.s.tri(this.px(u0, n), v0, this.pz(u0, n), this.px(u1, n), v1, this.pz(u1, n), this.px(u2, n), v2, this.pz(u2, n), color, [this.sx * f, 0, this.sz * f]);
    }
  }
}
// The letter height at which `text` spans `w` metres in letters(), capped at `cap`.
const pylonFit = (text: string, w: number, cap: number) => Math.min(cap, w / (0.725 * text.length - 0.225));

// A tall blade with the word spelt down it, one letter under another: enamel in a cream frame lit by
// bulbs chasing up both edges, a stepped crown with a blinking star on a spike, and a pointed foot.
DRAW.stripBlade = (R, _g, s) => {
  const P = new Pylon(R, s), w = P.word, H = 1.9, PITCH = 2.35, T = 0.5, W = 2.5, uc = 1.55;
  const yb = PY_G + 7.0, yt = yb + w.length * PITCH + 0.5, h = yt - yb;
  P.mast(0, yt + 0.6);
  for (const y of [yb + 0.6, yt - 0.6]) P.bar(0, y, uc, y, 0.25, 0.2, PY_MAST);
  P.slab(uc, yb + h / 2, W + 0.4, h + 0.4, T - 0.14, PY_CREAM);
  P.slab(uc, yb + h / 2, W, h, T, P.body);
  // The two-tone band down the blade's back edge, 2 cm proud of it all round (shared planes
  // flicker), and its pointed foot.
  P.slab(uc - W / 2 + 0.25, yb + h / 2, 0.54, h + 0.04, T + 0.04, P.two);
  P.tri(uc - W / 2 - 0.2, yb - 0.2, uc + W / 2 + 0.2, yb - 0.2, uc, yb - 1.1, T - 0.14, PY_CREAM);
  for (let i = 0; i < w.length; i++) P.letters(w[i], uc + 0.15, yt - 0.25 - (i + 1) * PITCH + (PITCH - H) / 2, H, T, P.c, NEON_STEADY, P.x + i);
  // Bulbs up the frame's edges, chasing upwards.
  P.k = 0; P.bulbs(uc - W / 2 - 0.2, yb - 0.1, uc - W / 2 - 0.2, yt + 0.2, T, 3);
  P.k = 0; P.bulbs(uc + W / 2 + 0.2, yb - 0.1, uc + W / 2 + 0.2, yt + 0.2, T, 3);
  // The crown: three steps, alternate enamels, and the star on a spike.
  P.slab(uc, yt + 0.45, W + 0.6, 0.5, T, P.two);
  P.slab(uc, yt + 0.95, W - 0.5, 0.5, T, PY_CREAM);
  P.slab(uc, yt + 1.45, W - 1.5, 0.5, T, P.two);
  s.cyl(P.px(uc), yt + 2.4, P.pz(uc), 0.07, 1.6, PY_MAST, 5);
  P.star(uc, yt + 3.3, 1.2, 8, 0.12, P.c, P.x % 1.3);
  s.ico(P.px(uc), yt + 3.3, P.pz(uc), 0.22, P.c, 1);
  DC.lamps.aux.set(0, 0, -1);
};

// A cabinet with the word across it, framed in bulbs, and over it a bent arrow of bulbs that sweeps
// up off the road side, back over the cabinet and down behind it to point at the door.
DRAW.stripArrow = (R, _g, s) => {
  const P = new Pylon(R, s), w = P.word, T = 0.45, h = pylonFit(w, 4.4, 1.6);
  const W = 0.725 * h * w.length - 0.225 * h + 1.0, CH = h + 1.0, uc = W / 2 - 0.6, vc = PY_G + 7.2 + CH / 2, top = vc + CH / 2;
  P.mast(0, top);
  P.slab(uc, vc, W + 0.4, CH + 0.4, T - 0.14, PY_CREAM);
  P.slab(uc, vc, W, CH, T, P.body);
  P.letters(w, uc, vc - h / 2, h, T, P.c);
  P.k = 0; P.ring(uc, vc, W + 0.2, CH + 0.2, T - 0.14, 2);
  // The arrow: an enamel band in the second colour with bulbs down its middle chasing to the head.
  const uF = uc + W / 2 - 0.4, uB = -1.0, vA = top + 2.1, tip = PY_G + 5.7, headV = tip + 1.1;
  const path: [number, number][] = [[uF, top + 0.5], [uF - 1.4, vA], [uB, vA], [uB, headV]];
  for (let i = 0; i + 1 < path.length; i++) {
    const [u0, v0] = path[i], [u1, v1] = path[i + 1];
    P.bar(u0, v0, u1, v1, 0.75, 0.3, P.two);
    if (i) s.cyl(P.px(u0), v0, P.pz(u0), 0.375, 0.3, P.two, 8, 0, Math.PI / 2, P.yaw + Math.PI / 2);
  }
  P.tri(uB - 0.75, headV, uB + 0.75, headV, uB, tip, 0.3, P.two);
  P.k = 0;
  for (let i = 0; i + 1 < path.length; i++) P.bulbs(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], 0.3, 4);
  P.bulbs(uB, headV, uB, tip + 0.3, 0.3, 4);
  // The head's edges in neon, proud of the bulbs, which are 0.42 m through.
  DC.lamps.aux.set(P.x, NEON_STEADY, 0);
  for (const e of [-1, 1]) P.tube(uB + e * 0.75, headV, uB, tip, 0.14, 0.46, P.c);
  P.tube(uB - 0.75, headV, uB + 0.75, headV, 0.14, 0.46, P.c);
  DC.lamps.aux.set(0, 0, -1);
};

// A pill-shaped panel with the word across it, and over it on the mast a boomerang of two enamel
// arms lined in neon, an atom whose electrons run round their orbits, and sparkles that blink.
DRAW.stripAtom = (R, _g, s) => {
  const P = new Pylon(R, s), w = P.word, T = 0.45, h = pylonFit(w, 3.8, 1.5), RAD = 1.15;
  const len = 0.725 * h * w.length - 0.225 * h + 0.3, uc = -0.6 + RAD + len / 2, vc = PY_G + 8.2;
  P.mast(0, PY_G + 15.2);
  // The pill: a cream one behind, a little bigger, then the enamel one.
  for (const [r, t, col] of [[RAD + 0.22, T - 0.14, PY_CREAM], [RAD, T, P.body]] as const) {
    P.slab(uc, vc, len, 2 * r, t, col);
    for (const e of [-1, 1]) P.disc(uc + (e * len) / 2, vc, r, t, col, 12);
  }
  P.letters(w, uc, vc - h / 2, h, T, P.c);
  // A tube round the pill's ends, which the dark shows as its outline.
  DC.lamps.aux.set(P.x + 0.5, NEON_STEADY, 0);
  for (const e of [-1, 1]) P.arc(uc + (e * len) / 2, vc, RAD - 0.2, (e * -Math.PI) / 2, (e * -Math.PI) / 2 + Math.PI, 6, T + 0.08, PY_BULB);
  DC.lamps.aux.set(0, 0, -1);
  P.k = 0; P.bulbs(uc - len / 2, vc + RAD + 0.11, uc + len / 2, vc + RAD + 0.11, T - 0.14, 2);
  P.k = 0; P.bulbs(uc + len / 2, vc - RAD - 0.11, uc - len / 2, vc - RAD - 0.11, T - 0.14, 2);
  // The boomerang: two arms meeting at a point out over the road, each with a tube down its middle,
  // the upper 2 cm proud of the lower on each face where they cross.
  const a0: [number, number] = [-0.3, PY_G + 10.4], apex: [number, number] = [4.2, PY_G + 12.4], a1: [number, number] = [0.4, PY_G + 14.6];
  for (const [p, col, t] of [[a0, P.two, 0.3], [a1, P.body, 0.34]] as const) {
    P.bar(p[0], p[1], apex[0], apex[1], 0.8, t, col);
    DC.lamps.aux.set(P.x + p[0], NEON_STEADY, 0);
    P.tube(p[0] + 0.3, p[1] + (apex[1] - p[1]) * 0.3 / (apex[0] - p[0]), apex[0] - 0.4, apex[1] - (apex[1] - p[1]) * 0.4 / (apex[0] - p[0]), 0.2, 0.42, p === a0 ? P.c : PY_CREAM);
  }
  DC.lamps.aux.set(0, 0, -1);
  // The atom over the mast: a glowing core and three orbits, an electron running round each.
  const ou = 0.3, ov = PY_G + 16.6, rx = 1.7, ry = 0.6, SEG = 10;
  DC.lamps.aux.set(P.x, NEON_STEADY, 0);
  DC.lamps.ico(P.px(ou), ov, P.pz(ou), 0.35, P.c, 1);
  for (let o = 0; o < 3; o++) {
    const tilt = (o * Math.PI) / 3, ct = Math.cos(tilt), st = Math.sin(tilt);
    const pt = (i: number): [number, number] => { const a = (i * 2 * Math.PI) / SEG, eu = Math.cos(a) * rx, ev = Math.sin(a) * ry; return [ou + eu * ct - ev * st, ov + eu * st + ev * ct]; };
    for (let i = 0; i < SEG; i++) {
      DC.lamps.aux.set((i + o * 3) % SEG, NEON_CHASE, SEG);
      const [u0, v0] = pt(i), [u1, v1] = pt(i + 1);
      P.tube(u0, v0, u1, v1, 0.11, 0.11, o === 1 ? P.c : PY_CREAM);
    }
  }
  // Sparkles: four-pointed stars beside the boomerang, blinking out of step.
  for (const [u, v, ph] of [[2.6, PY_G + 14.4, 0], [5.3, PY_G + 13.6, 0.45], [2.2, PY_G + 10.3, 0.9]]) {
    DC.lamps.aux.set(ph, NEON_BLINK, 0);
    P.tube(u - 0.45, v, u + 0.45, v, 0.1, 0.1, PY_BULB);
    P.tube(u, v - 0.45, u, v + 0.45, 0.1, 0.1, PY_BULB);
  }
  DC.lamps.aux.set(0, 0, -1);
};

// A motel's sign on two legs: a pennant with the word, its point aimed back at the motel and its
// edges in chasing bulbs, under it a cream plate with VACANCY blinking in red, and over it an
// eight-pointed star of enamel whose neon rays blink.
DRAW.stripMotel = (R, _g, s) => {
  const P = new Pylon(R, s), w = P.word, T = 0.45, h = pylonFit(w, 4.4, 1.6);
  const W = 0.725 * h * w.length - 0.225 * h + 0.6, CH = h + 1.1, u0 = -0.5, uc = u0 + W / 2, vc = PY_G + 8.0 + CH / 2, top = vc + CH / 2;
  const vs = top + 2.4;   // (the star's centre)
  // (The legs stand in the sign's plane, so the pennant and the plate hide them where they pass.)
  for (const u of [0.05, 0.85]) P.mast(u, u > 0.5 ? top : vs, 0.15);
  pavementObstacle(P.px(0.85), P.pz(0.85), 0.3, PK.lamp);   // (the constructor kept the mast's foot clear)
  P.slab(0.45, PY_G + 4.0, 0.8, 0.16, 0.16, PY_MAST);
  // The pennant: the oblong, a point behind it, and a cream frame round both.
  P.slab(uc, vc, W + 0.4, CH + 0.4, T - 0.14, PY_CREAM);
  P.tri(u0 + 0.01, vc + CH / 2 + 0.2, u0 + 0.01, vc - CH / 2 - 0.2, u0 - 1.4, vc, T - 0.14, PY_CREAM);
  P.slab(uc, vc, W, CH, T, P.body);
  P.tri(u0, vc + CH / 2, u0, vc - CH / 2, u0 - 1.15, vc, T, P.two);   // (it ends where the oblong starts)
  P.letters(w, uc, vc - h / 2, h, T, P.c);
  const r = u0 + W + 0.2, l = u0 + 0.01, bT = T - 0.14;
  P.k = 0;
  P.bulbs(l - 1.4, vc, l, vc + CH / 2 + 0.2, bT, 3); P.bulbs(l, vc + CH / 2 + 0.2, r, vc + CH / 2 + 0.2, bT, 3);
  P.bulbs(r, vc + CH / 2 + 0.2, r, vc - CH / 2 - 0.2, bT, 3); P.bulbs(r, vc - CH / 2 - 0.2, l, vc - CH / 2 - 0.2, bT, 3);
  P.bulbs(l, vc - CH / 2 - 0.2, l - 1.4, vc, bT, 3);
  // The VACANCY plate, hung under the pennant.
  const vh = 0.75, vw = 0.725 * vh * 7 - 0.225 * vh + 0.5, vu = 0.3 + vw / 2 - 0.6, vv = vc - CH / 2 - 1.3;
  for (const e of [-1, 1]) s.box(P.px(vu + e * (vw / 2 - 0.3)), vv + 0.9, P.pz(vu + e * (vw / 2 - 0.3)), 0.06, 0.8, 0.06, PY_MAST, P.yaw);
  P.slab(vu, vv, vw, vh + 0.45, 0.25, PY_CREAM);
  P.slab(vu, vv + (vh + 0.45) / 2, vw + 0.15, 0.12, 0.3, P.two);
  P.slab(vu, vv - (vh + 0.45) / 2, vw + 0.15, 0.12, 0.3, P.two);
  P.letters("VACANCY", vu, vv - vh / 2, vh, 0.25, 0xff3030, NEON_BLINK, P.x % 1.3);
  // The star: four crossed enamel bars, the cream ones 2 cm behind the others' faces, a neon ray along each point.
  for (let i = 0; i < 4; i++) P.slab(0.05, vs, i % 2 ? 2.2 : 3.2, 0.42, i % 2 ? 0.26 : 0.3, i % 2 ? PY_CREAM : P.two, (i * Math.PI) / 4);
  P.star(0.05, vs, 1.5, 8, 0.42, P.c, (P.x + 0.6) % 1.3);
  DC.lamps.aux.set(P.x, NEON_STEADY, 0);
  DC.lamps.ico(P.px(0.05), vs, P.pz(0.05), 0.3, PY_BULB, 1);
  DC.lamps.aux.set(0, 0, -1);
};

// A roundel: an enamel disc in a cream rim ringed by bulbs that chase round it, a band across it
// in the second colour carrying the word, and on the mast over it a spike with a blinking ball.
DRAW.stripDisc = (R, _g, s) => {
  const P = new Pylon(R, s), w = P.word, T = 0.45, RAD = 2.3, uc = 1.9, vc = PY_G + 9.8, h = pylonFit(w, 4.6, 1.6);
  P.mast(0, vc + RAD + 0.6);
  P.disc(uc, vc, RAD + 0.3, T - 0.14, PY_CREAM, 16);
  P.disc(uc, vc, RAD, T, P.body, 16);
  const bw = 2 * RAD + 1.2, bh = h + 0.7;
  P.slab(uc, vc, bw + 0.3, bh + 0.3, T + 0.02, PY_CREAM);
  P.slab(uc, vc, bw, bh, T + 0.06, P.two);
  P.letters(w, uc, vc - h / 2, h, T + 0.06, P.c);
  // A tube round the disc inside its rim, which the dark shows as its outline.
  DC.lamps.aux.set(P.x + 0.5, NEON_STEADY, 0);
  P.arc(uc, vc, RAD - 0.2, 0, 2 * Math.PI, 16, T + 0.08, PY_BULB);
  DC.lamps.aux.set(0, 0, -1);
  P.k = 0;
  for (let i = 0; i < 20; i++) {
    const a = Math.PI / 2 - (i * Math.PI * 2) / 20;
    if (Math.abs(Math.sin(a)) * (RAD + 0.15) < bh / 2 + 0.15) { P.k++; continue; }
    P.bulb(uc + Math.cos(a) * (RAD + 0.15), vc + Math.sin(a) * (RAD + 0.15), T - 0.14, 5);
  }
  // The spike: a cone on the mast, a ball at its tip, and rays round the ball.
  const sv = vc + RAD + 0.6;
  s.cone(P.px(0), sv + 1.0, P.pz(0), 0.3, 2.0, PY_CREAM, 6);
  DC.lamps.aux.set(P.x % 1.3, NEON_BLINK, 0);
  DC.lamps.ico(P.px(0), sv + 2.25, P.pz(0), 0.3, P.c, 1);
  P.star(0, sv + 2.25, 0.9, 8, 0.12, P.c, P.x % 1.3);
};
