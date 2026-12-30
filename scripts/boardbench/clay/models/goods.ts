import { bounds, join, type V2, type V3 } from "../tool/field";
import { bake, Model } from "../tool/model";
import { at, ball, dry, facing, lathe, loft, outline, rect, tube, turnX, turnY, turnZ, type Shape, type Skin } from "../tool/shapes";
import { C } from "./palette";

// What the truck delivers in Kneadham. Each is sculpted in metres and then pressed to its exact size.

/** One of the goods, `size` metres long, high and wide. A `round` one rolls, so it is made to size and never pressed. */
const goods = (seed: number, size: V3, fill: (m: Model) => void, round = false) => (): Model => {
  const m = new Model("street", [220, 70], seed, 0.5, null);
  fill(m);
  const b = round ? [-size[0] / 2, 0, -size[2] / 2, size[0] / 2, size[1], size[2] / 2] : join([false, true].map((far) => bounds(bake(m, far).pos)));
  m.warp = (...p) => p.map((v, k) => (((v - b[k]) / (b[k + 3] - b[k]) - (k === 1 ? 0 : 0.5)) * size[k]) / 5) as V3;
  return m;
};

/** A skin given as it is, near and far. It hides nothing and casts no crease. */
const bare = (near: Skin, far = near): Shape => ({ skin: (f) => (f ? far : near), f: () => Infinity, b: bounds(near.pos) });
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
/** Puts flat points in the plane through `p` that faces `out`, `up` of them along it. */
const plane = (p: V3, out: V3): ((q: V2, up?: number) => V3) => {
  const n = unit(out), u: V3 = Math.abs(n[1]) > 0.99 ? [1, 0, 0] : unit(cross([0, 1, 0], n)), v = cross(n, u);
  return ([a, b], up = 0) => p.map((q, k) => q + u[k] * a + v[k] * b + n[k] * up) as V3;
};
const each = (pts: V2[], go: (i: number, j: number) => number[]): number[] => pts.flatMap((_, i) => go(i, (i + 1) % pts.length));
/** A flat patch at `p` that faces `out`. Its outline goes anticlockwise and has no hollows. */
export function patch(p: V3, out: V3, near: V2[], far = near): Shape {
  const put = plane(p, out), fan = (pts: V2[]): Skin => ({ pos: pts.flatMap((q) => put(q)), idx: pts.slice(2).flatMap((_, i) => [0, i + 1, i + 2]) });
  return bare(fan(near), fan(far));
}
/** The same standing `rise` proud, with sides that go `sink` deep into what it is pressed on. */
export function badge(p: V3, out: V3, near: V2[], rise: number, sink: number, far = near): Shape {
  const put = plane(p, out), skin = (pts: V2[]): Skin => {
    const n = pts.length;
    return { pos: [...pts.flatMap((q) => put(q, -sink)), ...pts.flatMap((q) => put([q[0] * 0.92, q[1] * 0.92], rise))], idx: [...each(pts, (i, j) => [i, j, n + i, n + i, j, n + j]), ...pts.slice(2).flatMap((_, i) => [n, n + i + 1, n + i + 2])] };
  };
  return bare(skin(near), skin(far));
}
/** An outline drawn up to a point `rise` in front of it and, for a `back`, to another behind it. */
export function peak(p: V3, out: V3, rise: number, near: V2[], far = near, back?: number): Shape {
  const put = plane(p, out), skin = (pts: V2[]): Skin => {
    const n = pts.length;
    return { pos: [...pts.flatMap((q) => put(q)), ...put([0, 0], rise), ...put([0, 0], -(back ?? 0))], idx: each(pts, (i, j) => (back === undefined ? [i, j, n] : [i, j, n, j, i, n + 1])) };
  };
  return bare(skin(near), skin(far));
}
/** A tube without its two ends, which something else hides. */
const endless = (s: Shape, sides: number): Shape => ({ ...s, skin: (f) => { const k = s.skin(f); return { pos: k.pos, idx: k.idx.slice(0, -6 * sides) }; } });
export const ngon = (n: number, r: number, ry = r, turn = 0.5): V2[] => Array.from({ length: n }, (_, i): V2 => { const t = ((i + turn) / n) * Math.PI * 2; return [Math.cos(t) * r, Math.sin(t) * ry]; });
const oblong = (w: number, h: number): V2[] => [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]];
const flat = { lumps: 0 }, near = { lumps: 0, only: "near" } as const, far = { lumps: 0, only: "far" } as const;

/** A plain box standing at y with four soft corners. */
const brick = (w: number, h: number, d: number, y = 0, r = 0.03): Shape => at(loft(rect(w, d, r, { bend: [0, 0] }), [[0, 0], [0, h]], { bottom: false }), 0, y, 0);
/** An open box with a floor `deep` below its rim, and a band of another colour round it. Far off, its floor is only painted on. */
function crate(m: Model, w: number, h: number, d: number, deep: number, color: number, band: number, t = 0.03): void {
  m.add(loft(rect(w, d, 0.03, { bend: [0, 0] }), [[0, 0], [0, h], [t, h], [t, h - deep]], { bottom: false }), color, near);
  m.add(brick(w, h, d), color, far).add(patch([0, h + 0.002, 0], [0, 1, 0], oblong(w - t * 2.6, d - t * 2.6)), band, far);
  m.add(dry(loft(rect(w + 0.006, d + 0.006, 0.03, { bend: [0, 0] }), [[0, h * 0.34], [0, h * 0.62]], { bottom: false, top: false })), band, near);
}

function teapots(m: Model): void {
  crate(m, 0.6, 0.15, 0.46, 0.05, C.biscuit, C.bread);
  m.add(lathe([[0.1, 0.09], [0.185, 0.19], [0.175, 0.29], [0.09, 0.37]], { n: [10, 5], far: [[0.13, 0.09], [0.185, 0.22], [0.09, 0.37]], bottom: false, top: 0.38 }), C.cobalt, flat);
  m.add(lathe([[0.105, 0.355], [0.05, 0.405]], { n: [8, 4], bottom: false }), C.mustard, near);
  m.add(ball(0, 0.43, 0, 0.038, 0.038, 0.038, [5, 4]), C.mustard, near).add(lathe([[0.1, 0.355]], { n: [4, 4], bottom: false, top: 0.48 }), C.mustard, far);
  m.add(tube([[0.13, 0.19, 0], [0.225, 0.26, 0], [0.275, 0.38, 0]], 0.055, 0.032, { sides: [5, 3] }), C.cobalt, flat);
  m.add(tube([[-0.13, 0.33, 0], [-0.24, 0.35, 0], [-0.275, 0.26, 0], [-0.16, 0.18, 0]], 0.027, 0.027, { sides: [4, 3], every: 3 }), C.mustard, near);
  m.add(endless(tube([[-0.1, 0.33, 0], [-0.27, 0.32, 0], [-0.12, 0.2, 0]], 0.027, 0.027, { sides: [3, 3], every: 1 }), 3), C.mustard, far);
  // It is glazed, so it has a shine on it.
  for (const a of [0.4, 1.4]) {
    const x = Math.cos(a * Math.PI), z = Math.sin(a * Math.PI);
    for (const [k, o] of [[0.176, near], [0.153, far]] as const) m.add(patch([x * k, 0.24, z * k], [x, 0.1, z], [[0.03, 0.038], [-0.03, 0.038], [-0.03, -0.03], [0.012, -0.03]]), C.white, o);
  }
}

/** A pillow of a sack w long and h high, lying on y, with a band of colour round its middle. */
function sack(m: Model, [x, y, z]: V3, turn: number, w: number, h: number, d: number, band: number): void {
  const to = (s: Shape) => at(turnY(s, turn), x, y, z), o = { bend: [1, 0] as V2 };
  m.add(to(loft(rect(w, d, 0.08, o), [[0.05, 0], [0, h * 0.45], [0.07, h]], { far: [[0.01, 0], [0.05, h]], bottom: false })), C.white, { lumps: 0.6 });
  m.add(dry(to(loft(rect(w * 0.26, d + 0.016, 0.01, { bend: [0, 0] }), [[0.045, 0], [0, h * 0.45], [0.062, h + 0.01]], { far: [[0, 0], [0.045, h + 0.012]], bottom: false }))), band, flat);
}
function plasterSacks(m: Model): void {
  sack(m, [0, 0, -0.11], 0, 0.62, 0.17, 0.22, C.tomato);
  sack(m, [0, 0, 0.11], 0, 0.6, 0.17, 0.22, C.tomato);
  sack(m, [0.01, 0.16, 0], 0.28, 0.54, 0.17, 0.27, C.cobalt);
}

function glazeDrums(m: Model): void {
  // The corners of its two outlines lie on one circle, and four of them are at its sides, top and foot.
  const R = 0.29, band = (z0: number, z1: number, color: number) => {
    const s = (n: number) => at(turnZ(facing(lathe([[R, z0], [R, z1]], { n: [n, n], bottom: false, top: false })), Math.PI / n), 0, R, 0);
    m.add(s(16), color, near).add(s(8), color, far);
  };
  band(-0.407, -0.26, C.mustard); band(-0.26, 0.26, C.cobalt); band(0.26, 0.407, C.mustard);
  for (const s of [-1, 1]) {
    m.add(patch([0, R, s * 0.407], [0, 0, s], ngon(16, R, R, 0), ngon(8, R, R, 0)), C.cream, flat);
    // The bung is off the middle and has dribbled, so the drum is seen to turn.
    m.add(patch([0, R + 0.13, s * 0.41], [0, 0, s], ngon(8, 0.085), ngon(4, 0.1)), C.cobalt, flat);
    m.add(patch([0, R, s * 0.41], [0, 0, s], [[0.04, 0.1], [-0.04, 0.1], [-0.045, -0.1], [0, -0.16], [0.045, -0.1]]), C.cobalt, near);
  }
  // Glaze has run down its side in three places, two sides of it wide.
  const run = (a: number, n: number, w: number, long: number, o: typeof near | typeof far) => { const c = Math.cos(a), q = Math.sin(a), k = R * Math.cos(Math.PI / n) + 0.002; m.add(patch([c * k, R + q * k, 0], [c, q, 0], c > 0 ? [[long, w], [-long, w], [-long, -w], [long, -w]] : [[long, w], [-long, w], [-long, -w], [long, -w]]), C.cream, o); };
  for (const [k, long] of [[1, 0.17], [4, 0.12], [6, 0.2]]) { const a = ((k + 0.5) / 8) * Math.PI * 2; run(a, 8, 0.1, long, far); for (const s of [-1, 1]) run(a + (s * Math.PI) / 16, 16, 0.056, long, near); }
}

/** An eyeball turned about the line it looks along, so that its iris is a round cap on it. */
function eye(m: Model, p: V3, r: number, look: V3, n: number, o: typeof flat | typeof near = flat, pupil = o): void {
  const put = plane(p, look), ball = (n: number, rows: V2[]): Skin => {
    const pos = [...rows.flatMap(([k, up]) => ngon(n, r * k).flatMap((q) => put(q, r * up))), ...put([0, 0], -r)], last = rows.length - 1, every = ngon(n, 1);
    return { pos, idx: [...rows.slice(1).flatMap((_, k) => each(every, (i, j) => [k * n + i, (k + 1) * n + i, k * n + j, k * n + j, (k + 1) * n + i, (k + 1) * n + j])), ...each(every, (i, j) => [last * n + j, last * n + i, (last + 1) * n])] };
  };
  m.add(bare(ball(n, [[0.55, 0.82], [0.97, 0.25], [0.8, -0.6]]), ball(5, [[0.58, 0.8], [1, -0.1]])), C.white, o);
  m.add(patch(put([0, 0], r * 0.82), look, ngon(n, r * 0.56), ngon(5, r * 0.6)), C.sky, o).add(patch(put([0, 0], r * 0.85), look, ngon(6, r * 0.36), ngon(4, r * 0.4)), C.ink, pupil);
}
function eyeCrates(m: Model): void {
  crate(m, 0.5, 0.17, 0.4, 0.02, C.orange, C.tomato);
  eye(m, [-0.13, 0.22, 0.07], 0.115, [-0.5, 0.3, 1], 7); eye(m, [0.12, 0.21, 0.08], 0.105, [0.6, 0.8, 0.9], 7); eye(m, [-0.06, 0.28, -0.09], 0.105, [0.1, 0.9, -0.5], 7, flat, near);
  eye(m, [0.16, 0.2, -0.11], 0.08, [0.6, 0.6, -0.9], 6, near);
}

function clayBlocks(m: Model): void {
  // The clay is a plain block inside, and the paper over it is a box with one corner torn away.
  m.add(at(brick(0.596, 0.408, 0.436, 0.01, 0.003), 0, 0, 0), C.tomato, flat);
  const x = 0.3, y = 0.42, z = 0.22, a = 0.02, b = 0.17, c = -0.02;
  const face = (...p: V3[]) => m.add(bare({ pos: p.flat(), idx: p.slice(2).flatMap((_, i) => [0, i + 1, i + 2]) }), C.cream, flat);
  face([-x, 0, z], [x, 0, z], [x, b, z], [0.16, 0.25, z], [a, y, z], [-x, y, z]);
  face([x, 0, -z], [x, y, -z], [x, y, c], [x, 0.25, 0.09], [x, b, z], [x, 0, z]);
  face([-x, y, -z], [-x, y, z], [a, y, z], [0.14, y, 0.08], [x, y, c], [x, y, -z]);
  face([x, 0, -z], [-x, 0, -z], [-x, y, -z], [x, y, -z]); face([-x, 0, -z], [-x, 0, z], [-x, y, z], [-x, y, -z]); face([-x, 0, z], [-x, 0, -z], [x, 0, -z], [x, 0, z]);
  // The torn paper curls back in points.
  const curl = (p: V3, q: V3, back: V3, tip: V3) => m.add(bare({ pos: [...p, ...q, ...back, ...tip], idx: [0, 1, 3, 1, 2, 3, 2, 0, 3] }), C.butter, near);
  curl([0.16, 0.25, z], [a, y - 0.03, z], [0.03, 0.27, z], [0.02, 0.22, z + 0.04]); curl([0.28, b, z], [0.17, 0.24, z], [0.2, 0.13, z], [0.19, 0.1, z + 0.04]);
  curl([0.14, y, 0.07], [0.28, y, c], [0.17, y, -0.05], [0.15, y + 0.04, -0.07]); curl([a, y, 0.21], [0.13, y, 0.08], [0, y, 0.08], [-0.03, y + 0.04, 0.06]);
  m.add(dry(at(brick(0.13, 0.428, 0.448, -0.002, 0.004), -0.17, 0, 0)), C.cobalt, flat);
}

function clayCoils(m: Model): void {
  const turnOf = (a0: number, a1: number, n: number, r: (t: number) => number, y: (t: number) => number): V3[] =>
    Array.from({ length: n }, (_, i): V3 => { const t = i / (n - 1), a = a0 + (a1 - a0) * t; return [Math.cos(a) * r(t), y(t), Math.sin(a) * r(t)]; });
  m.add(lathe([[0.32, 0], [0.39, 0.05], [0.39, 0.14], [0.33, 0.19]], { n: [10, 6], bottom: false }), C.tomato, near);
  m.add(tube(turnOf(0.4, 0.4 + Math.PI * 3.7, 14, (t) => 0.3 - 0.21 * t, (t) => 0.25 + 0.05 * t), 0.105, 0.09, { sides: [5, 3] }), C.tomato, { ...near, lumps: 0.3 });
  m.add(lathe([[0.33, 0], [0.4, 0.09], [0.35, 0.18], [0.39, 0.27], [0.27, 0.37], [0.12, 0.33]], { n: [6, 6], bottom: false }), C.tomato, far);
}

function slabRolls(m: Model): void {
  // Seen from its end it is a round whose loose edge lies out on the ground.
  const r = 0.15, end = (n: number, k: number): V2[] => [...Array.from({ length: n }, (_, i): V2 => { const a = -0.25 + (i / (n - 1)) * (Math.PI * 1.5 + 0.25); return [Math.cos(a) * r * k, Math.sin(a) * r * k]; }), [0.17 * k, -r * k], [0.18 * k, -0.115 * k]];
  const sleeve = (x0: number, x1: number, k: number): Shape => {
    const skin = (n: number): Skin => { const pts = end(n, k), c = pts.length; return { pos: [x0, x1].flatMap((x) => pts.flatMap(([a, b]) => [x, r + b, -a])), idx: each(pts, (i, j) => [i, j, c + i, c + i, j, c + j]) }; };
    return bare(skin(10), skin(6));
  };
  m.add(sleeve(-0.55, 0.55, 1), C.teal, flat).add(sleeve(-0.33, -0.23, 1.02), C.mustard, flat).add(sleeve(0.23, 0.33, 1.02), C.mustard, flat);
  for (const s of [-1, 1]) {
    // (The patch on the left end is seen from the other side, so its outline runs the other way.)
    const side = (n: number): V2[] => (s > 0 ? end(n, 1) : end(n, 1).map(([a, b]): V2 => [-a, b]).reverse()), swirl = (n: number): Skin => {
      const pos: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n, a = 0.6 + t * Math.PI * 3.2, q = 0.012 + 0.115 * t; for (const k of [q - 0.012 - 0.008 * t, q + 0.014]) pos.push(s * 0.552, r + Math.sin(a) * k, Math.cos(a) * k); }
      for (let i = 0; i < n; i++) { const o = i * 2, q = [o, o + 1, o + 2, o + 2, o + 1, o + 3]; idx.push(...(s < 0 ? q : q.reverse())); }
      return { pos, idx };
    };
    m.add(patch([s * 0.55, r, 0], [s, 0, 0], side(10), side(6)), C.butter, flat);
    m.add(bare(swirl(14)), C.teal, near).add(patch([s * 0.552, r, 0], [s, 0, 0], ngon(4, 0.075)), C.teal, far);
  }
}

/** A stick along x striped in two colours that wind round it. Its ends are pale with a coloured heart. */
function rock(m: Model, y: number, z: number, r: number, colors: V2, heart: number, long: number): void {
  const side = (n: number, k: number, cuts: number, wind: number): Skin => {
    const pos: number[] = [], idx: number[] = [];
    for (let i = k; i < n; i += 2) for (let j = 0; j < cuts; j++) {
      const o = pos.length / 3;
      for (const [q, p] of [[j, i], [j, i + 1], [j + 1, i], [j + 1, i + 1]]) { const a = (p / n) * Math.PI * 2 + (q / cuts) * wind; pos.push((q / cuts - 0.5) * long, y + Math.cos(a) * r, z + Math.sin(a) * r); }
      idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
    return { pos, idx };
  };
  colors.forEach((c, k) => m.add(bare(side(6, k, 2, 2), side(4, k, 1, 0.5)), c, flat));
  for (const s of [-1, 1]) {
    const cut = (n: number, wind: number) => ngon(n, r, r, n * (0.25 + (s > 0 ? wind / Math.PI / 2 : 0)));
    m.add(patch([(s * long) / 2, y, z], [s, 0, 0], cut(6, 2), cut(4, 0.5)), C.white, flat);
    m.add(patch([s * (long / 2 + 0.003), y, z], [s, 0, 0], ngon(4, r * 0.55, r * 0.55, 0)), heart, near);
  }
}
function rockSticks(m: Model): void {
  const r = 0.067;
  rock(m, r, -0.133, r, [C.pink, C.white], C.tomato, 0.78); rock(m, r, 0, r, [C.violet, C.white], C.plum, 0.8); rock(m, r, 0.133, r, [C.pink, C.white], C.tomato, 0.79);
  rock(m, r * 2.7, -0.066, r, [C.tomato, C.white], C.cobalt, 0.79); rock(m, r * 2.7, 0.068, r, [C.pink, C.white], C.tomato, 0.77);
}

function loaves(m: Model): void {
  crate(m, 0.56, 0.12, 0.4, 0.05, C.cobalt, C.sky);
  for (const x of [-0.165, 0, 0.165]) {
    m.add(at(loft(rect(0.155, 0.33, 0.06, { bend: [1, 0] }), [[0.02, 0.06], [-0.004, 0.2], [0.028, 0.285]], { far: [[0, 0.06], [0.02, 0.29]], bottom: false, top: 0.325 }), x, 0, 0), x ? C.bread : C.crust, flat);
    for (const z of [-0.07, 0.06]) m.add(at(turnY(brick(0.1, 0.05, 0.045, 0, 0.01), 0.4), x, 0.264, z), C.butter, near);
    m.add(patch([x, 0.323, 0], [0, 1, 0], oblong(0.07, 0.14)), C.butter, far);
  }
}

function moulds(m: Model): void {
  // Two halves with a dark join between them, and straps round both.
  for (const s of [-1, 1]) m.add(at(loft(rect(0.385, 0.56, 0.06, { bend: [1, 0] }), [[0, 0], [0, 0.46], [0.03, 0.5]], { far: [[0, 0], [0, 0.5]], bottom: false }), s * 0.203, 0, 0), s < 0 ? C.white : C.cream, flat);
  m.add(brick(0.7, 0.48, 0.5), C.mud, flat);
  for (const y of [0.07, 0.4]) m.add(dry(at(loft(rect(0.798, 0.566, 0.058, { bend: [1, 0] }), [[0, 0], [0, 0.055]], { bottom: false, top: false }), 0, y, 0)), C.tomato, flat);
  const house: V2[] = [[-0.13, 0.13], [0.13, 0.13], [0.13, 0.29], [0.18, 0.29], [0, 0.45], [-0.18, 0.29], [-0.13, 0.29]];
  m.add(at(facing(loft(outline(house, 0.01), [[-0.02, 0], [-0.01, 0.025], [0.012, 0.025], [0.02, 0.005]], { hollow: "open" })), 0, 0, 0.28), C.white, near);
  m.add(patch([0, 0.28, 0.291], [0, 0, 1], [[-0.14, -0.15], [0.14, -0.15], [0.16, 0.02], [0, 0.17], [-0.16, 0.02]]), C.brown, flat);
}

/** A biscuit cutter: a strip of tin bent to an outline, sharp at the back, leaning in its box. */
function cutter(m: Model, x: number, y: number, z: number, pts: V2[], few: V2[], color: number): void {
  const n = pts.length, pos: number[] = [], idx: number[] = [];
  for (const [k, d] of [[1, -0.05], [1, 0.05], [0.72, 0.05]]) for (const [a, b] of pts) pos.push(a * k, b * k, d);
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = r * n, q = r === 2 ? 0 : o + n; idx.push(o + i, o + j, q + i, q + i, o + j, q + j); }
  const to = (s: Shape) => at(turnX(s, -0.5), x, y, z);
  m.add(to(bare({ pos, idx })), color, near);
  m.add(to(peak([0, 0, 0], [0, 0, 1], 0.03, few, few, 0.03)), color, far);
}
function cutters(m: Model): void {
  crate(m, 0.5, 0.12, 0.4, 0.03, C.butter, C.orange);
  const star = Array.from({ length: 10 }, (_, i): V2 => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.055 : 0.125; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const heart: V2[] = [[0, -0.12], [0.1, 0], [0.095, 0.075], [0.045, 0.1], [0, 0.055], [-0.045, 0.1], [-0.095, 0.075], [-0.1, 0]];
  const petals = Array.from({ length: 10 }, (_, i): V2 => { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.075 : 0.11; return [Math.cos(a) * r, Math.sin(a) * r]; });
  cutter(m, -0.13, 0.18, 0.09, star, star, C.cobalt); cutter(m, 0.13, 0.17, 0.09, heart, [[0, -0.12], [0.1, 0.02], [0.05, 0.1], [-0.05, 0.1], [-0.1, 0.02]], C.tomato);
  cutter(m, 0.01, 0.22, -0.07, petals, ngon(6, 0.11), C.violet);
}

function rollingPins(m: Model): void {
  const pin = (y: number, z: number, wood: number, knob: number, few: number) => {
    const to = (s: Shape) => at(turnZ(s, Math.PI / 2), 0, y, z);
    m.add(to(lathe([[0.075, -0.27], [0.075, 0.27]], { n: [7, few], bottom: -0.3, top: 0.3 })), wood, near);
    m.add(to(lathe([[0.075, -0.29], [0.075, 0.29]], { n: [few, few], bottom: false, top: false })), wood, far).add(to(lathe([[0.038, -0.45], [0.038, 0.45]], { n: [3, 3], bottom: false, top: false })), knob, far);
    for (const s of [-1, 1]) {
      m.add(tube([[s * 0.27, y, z], [s * 0.41, y, z]], 0.028, 0.042, { sides: [5, 3] }), knob, near);
      m.add(patch([s * 0.29, y, z], [s, 0, 0], ngon(few, 0.075, 0.075, few * 0.25 + 0.5)), wood, far).add(patch([s * 0.45, y, z], [s, 0, 0], ngon(3, 0.038, 0.038, 1.25)), knob, far);
    }
  };
  pin(0.075, -0.095, C.crust, C.tomato, 4); pin(0.075, 0.095, C.biscuit, C.cobalt, 5); pin(0.185, 0, C.butter, C.tomato, 5);
}

function hats(m: Model): void {
  const oval = (s: Shape): Shape => ({ b: s.b.map((v, i) => (i % 3 === 2 ? v * 0.8 : v)) as Shape["b"], f: (x, y, z) => s.f(x, y, z / 0.8), skin: (f) => { const k = s.skin(f); return { idx: k.idx, pos: k.pos.map((v, i) => (i % 3 === 2 ? v * 0.8 : v)) }; } });
  m.add(oval(lathe([[0.25, 0.035], [0.17, 0.03], [0.165, 0.1], [0.11, 0.17]], { n: [10, 6], far: [[0.25, 0.03], [0.17, 0.035], [0.13, 0.17]], bottom: false })), C.brown, flat);
  m.add(oval(lathe([[0.19, 0.18], [0.115, 0.175], [0.125, 0.335]], { n: [10, 6], bottom: 0.15 })), C.plum, near);
  m.add(oval(lathe([[0.19, 0.18], [0.125, 0.185], [0.125, 0.335]], { n: [5, 5], bottom: false })), C.plum, far);
  m.add(dry(oval(lathe([[0.119, 0.18], [0.121, 0.225]], { n: [10, 6], bottom: false, top: false }))), C.mustard, near);
  m.add(lathe([[0.085, 0.32], [0.05, 0.4]], { n: [8, 4], bottom: false, top: false }), C.mustard, flat).add(lathe([[0.05, 0.4], [0.02, 0.465]], { n: [8, 4], bottom: false, top: false }), C.tomato, near);
  m.add(lathe([[0.05, 0.4]], { n: [4, 4], bottom: false, top: 0.5 }), C.tomato, far);
  m.add(ball(0, 0.475, 0, 0.034, 0.034, 0.034, [5, 3]), C.white, near);
}

function dampCloths(m: Model): void {
  const fold = (y: number, w: number, d: number, x: number, color: number) =>
    m.add(at(loft(rect(w, d, 0.05, { bend: [1, 0] }), [[0.02, 0], [0, 0.045], [0.02, 0.09]], { far: [[0, 0.005], [0, 0.085]], bottom: false }), x, y, 0), color, { lumps: 0.6 });
  fold(0, 0.48, 0.38, 0, C.cobalt); fold(0.09, 0.45, 0.37, 0.01, C.white); fold(0.18, 0.46, 0.38, -0.01, C.sky);
  // The top one hangs over the front in a wet point, and drips.
  m.add(bare({ pos: [-0.17, 0.275, 0.1, 0.09, 0.275, 0.1, 0.1, 0.255, 0.2, -0.18, 0.255, 0.2, 0.06, 0.15, 0.21, -0.14, 0.17, 0.21, -0.03, 0.09, 0.215], idx: [0, 3, 1, 1, 3, 2, 3, 5, 2, 2, 5, 4, 5, 6, 4] }), C.sky, flat);
  m.add(ball(-0.03, 0.055, 0.21, 0.035, 0.055, 0.028, [6, 3]), C.pane, flat);
}

function spareHeads(m: Model): void {
  crate(m, 0.5, 0.13, 0.4, 0.02, C.cobalt, C.sky);
  // Three stand in front and three on a step behind. Each has one flat side for its face.
  const r = 0.09, faces: { skin: number; eyes: V2; mouth: V2[] }[] = [
    { skin: C.skin, eyes: [0.03, 0.034], mouth: [[0.034, 0.012], [-0.034, 0.012], [-0.014, -0.016], [0.014, -0.016]] },
    { skin: C.mustard, eyes: [0.022, 0.022], mouth: ngon(4, 0.022, 0.028) },
    { skin: C.skin2, eyes: [0.03, 0.012], mouth: oblong(0.05, 0.014) },
    { skin: C.skin2, eyes: [0.026, 0.03], mouth: [[0.034, 0.012], [-0.034, 0.012], [-0.014, -0.016], [0.014, -0.016]] },
    { skin: C.skin, eyes: [0.03, 0.014], mouth: [[0.014, 0.014], [-0.014, 0.014], [-0.034, -0.012], [0.034, -0.012]] },
    { skin: C.pink, eyes: [0.03, 0.034], mouth: oblong(0.04, 0.016) },
  ];
  faces.forEach(({ skin, eyes, mouth }, i) => {
    const x = ((i % 3) - 1) * 0.16, back = i > 2, z = back ? -0.1 : 0.09, y = back ? 0.29 : 0.17, f = z + r * Math.cos(Math.PI / 5) + 0.002;
    const to = (s: Shape) => at(turnY(s, -Math.PI / 2), x, y, z), egg = (n: number, rows: V2[], top?: number | false) => to(lathe(rows, { n: [n, n], bottom: false, top }));
    m.add(egg(5, [[r * 0.9, back ? -0.17 : -0.06], [r, 0.06], [r * 0.68, 0.115]], 0.13), skin, near);
    m.add(egg(back ? 3 : 4, [[r * 1.1, back ? -0.17 : -0.06], [r * 0.75, 0.12]], back ? false : undefined), skin, far);
    if (back) m.add(to(patch([0, 0.12, 0], [0, 1, 0], ngon(3, r * 0.75))), skin, far);
    for (const s of [-1, 1]) m.add(patch([x + s * 0.027, y + 0.032, f], [0, 0, 1], oblong(...eyes)), C.ink, near);
    m.add(patch([x, y - 0.022, f], [0, 0, 1], mouth), C.ink, near);
    if (!back) m.add(patch([x, y + 0.03, z + r * 0.75], [0, 0.15, 1], oblong(0.08, 0.035)), C.ink, far);
  });
}

function wireFrames(m: Model): void {
  const wire = 0xd6d0e4, r = 0.032;
  m.add(loft(rect(0.44, 0.4, 0.03, { bend: [0, 0] }), [[0, 0], [0, 0.07]], { bottom: false }), C.orange, flat);
  const bent = (path: V3[], few: V3[]) => m.add(tube(path, r, r, { sides: [5, 3] }), wire, near).add(endless(tube(few, r, r, { sides: [3, 3], every: 1 }), 3), wire, far);
  bent([[-0.14, 0.05, 0], [-0.1, 0.34, 0.03], [0, 0.6, 0], [0.1, 0.34, 0.03], [0.14, 0.05, 0]], [[-0.14, 0.05, 0], [0, 0.6, 0], [0.14, 0.05, 0]]);
  bent([[0, 0.58, 0], [0, 1.0, 0]], [[0, 0.58, 0], [0, 1.02, 0]]);
  bent([[-0.23, 0.56, 0.06], [-0.18, 0.76, 0], [0, 0.92, 0], [0.19, 0.93, 0], [0.24, 1.24, 0.04]], [[-0.23, 0.56, 0.06], [0, 0.92, 0], [0.19, 0.93, 0], [0.24, 1.24, 0.04]]);
  const loop = (n: number) => tube(Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * 0.1, 1.13 + Math.cos(a) * 0.13, 0]; }), r * 0.9, r * 0.9, { sides: [4, 3], closed: true, every: 1 });
  m.add(loop(7), wire, near).add(loop(4), wire, far);
}

function clayFlowers(m: Model): void {
  m.add(lathe([[0.1, 0], [0.14, 0.19], [0.165, 0.2], [0.165, 0.26]], { n: [8, 5], far: [[0.1, 0], [0.165, 0.25]], bottom: false }), C.clay, flat);
  const flower = (p: V3, r: number, out: V3, color: number, heart: number) => {
    // Five fat petals, each with two corners and a nick after it.
    const petals = Array.from({ length: 15 }, (_, i): V2 => { const a = (Math.floor(i / 3) + [-0.27, 0.27, 0.5][i % 3]) * 0.4 * Math.PI + 0.3, q = i % 3 === 2 ? r * 0.58 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
    const d = unit(out), front = p.map((v, k) => v + d[k] * 0.012) as V3;
    m.add(peak(p, out, 0.03, petals, ngon(6, r), 0.04), color, flat).add(peak(front, out, 0.05, ngon(6, r * 0.42), ngon(4, r * 0.45)), heart, flat);
    m.add(endless(tube([[0, 0.24, 0], p.map((v, k) => v - d[k] * 0.03) as V3], 0.024, 0.024, { sides: [3, 3] }), 3), C.leaf, near);
  };
  flower([0, 0.48, -0.02], 0.14, [0, 0.4, 1], C.pink, C.mustard); flower([-0.13, 0.35, 0.07], 0.12, [-0.5, 0.5, 1], C.mustard, C.tomato); flower([0.13, 0.36, 0.05], 0.12, [0.6, 0.5, 0.9], C.violet, C.butter);
}

function rolledHouse(m: Model): void {
  const R = 0.55, D = 0.434, whole = (n: number) => at(turnZ(facing(ball(0, 0, 0, R, D, R, [n, n])), Math.PI / n), 0, R, 0);
  // The walls and the roof went into the ball together, and the roof is a stripe that winds through it.
  const dye = (s: Shape, roof: boolean): Shape => ({ ...s, skin: (f) => {
    const { pos, idx } = s.skin(f), mid = (i: number, k: number) => (pos[idx[i] * 3 + k] + pos[idx[i + 1] * 3 + k] + pos[idx[i + 2] * 3 + k]) / 3;
    return { pos, idx: idx.filter((_, i) => { const o = i - (i % 3), a = Math.atan2(mid(o, 1) - R, mid(o, 0)) - mid(o, 2) * 1.6; return (Math.cos(a - 1.5) > 0.35) === roof; }) };
  } });
  for (const [n, o] of [[12, near], [8, far]] as const) m.add(dye(whole(n), false), C.butter, o).add(dye(whole(n), true), C.tomato, o);
  /** Presses a door or a window on the ball at an angle round it and a share of the way out from its middle. */
  const press = (s: number, a: number, q: number, pts: V2[], color: number) => {
    const x = Math.cos(a) * q, y = Math.sin(a) * q, z = s * Math.sqrt(1 - q * q), out: V3 = [x / R, y / R, z / D];
    m.add(badge([x * R * 0.97, R + y * R * 0.97, z * D * 0.97], out, pts, 0.015, 0.06), color, near);
    m.add(patch([x * R * 0.96, R + y * R * 0.96, z * D * 0.96], out, pts.length > 4 ? oblong(0.18, 0.28) : pts), color, far);
  };
  for (const s of [-1, 1]) {
    press(s, 4.5, 0.42, [[0.09, -0.16], [0.09, 0.1], [0, 0.17], [-0.09, 0.1], [-0.09, -0.16]], C.cobalt);
    press(s, 2.9, 0.52, oblong(0.2, 0.2), C.pane); press(s, 0.1, 0.52, oblong(0.2, 0.2), C.pane);
  }
}

function moustaches(m: Model): void {
  crate(m, 0.44, 0.12, 0.26, 0.02, C.pink, C.plum);
  const tash = (to: (s: Shape) => Shape, color: number, k: number, o: { lumps: number; only?: "near" | "far" }) => {
    const path = [[-0.18, 0.075, 0], [-0.15, 0.005, 0], [-0.075, -0.01, 0], [0, 0.025, 0], [0.075, -0.01, 0], [0.15, 0.005, 0], [0.18, 0.075, 0]].map((p) => p.map((v) => v * k)) as V3[];
    m.add(to(tube(path, 0.01, (t) => k * (0.008 + 0.042 * Math.sin(Math.PI * Math.abs(2 * t - 1)) + (Math.abs(t - 0.5) < 0.1 ? 0.014 : 0)), { sides: [4, 3], every: 2 })), color, o);
  };
  tash((s) => at(turnX(s, -0.35), 0.01, 0.16, 0.08), C.ink, 1, flat);
  tash((s) => at(turnZ(turnX(s, -0.3), 0.12), -0.01, 0.19, -0.06), C.bread, 0.95, flat);
  // One sticks out over the front.
  tash((s) => at(turnZ(turnX(s, -1.2), -0.5), 0.1, 0.13, 0.13), C.white, 0.6, near);
}

function doorsteps(m: Model): void {
  const step = (y: number, x: number, z: number, w: number, d: number, color: number) => {
    m.add(at(loft(rect(w, d, 0.06, { bend: [2, 0] }), [[0.015, 0], [0, 0.03], [0, 0.085], [0.02, 0.115]], { far: [[0, 0], [0, 0.09], [0.02, 0.115]], bottom: false }), x, y, z), color, flat);
    // Baked clay is glazed, and the shine lies across its top and down its front.
    for (const [u, k] of [[-0.24, 0.05], [-0.13, 0.022]]) m.add(patch([x + u * w, y + 0.1165, z], [0, 1, 0], [[k + 0.05, d * 0.36], [0.05 - k, d * 0.36], [-0.05 - k, -d * 0.36], [k - 0.05, -d * 0.36]]), C.cream, k > 0.03 ? flat : near);
    m.add(patch([x + 0.22 * w, y + 0.057, z + d / 2 + 0.001], [0, 0, 1], oblong(0.16, 0.026)), C.cream, near);
  };
  step(0, 0, 0, 0.9, 0.5, C.clay); step(0.13, 0.03, -0.02, 0.82, 0.42, C.coral);
}

export const buildings: Record<string, () => Model> = {
  "goods-teapots": goods(460, [0.6, 0.46, 0.46], teapots),
  "goods-plasterSacks": goods(461, [0.62, 0.34, 0.44], plasterSacks),
  "goods-glazeDrums": goods(462, [0.58, 0.58, 0.82], glazeDrums, true),
  "goods-eyeCrates": goods(463, [0.5, 0.36, 0.4], eyeCrates),
  "goods-clayBlocks": goods(464, [0.6, 0.42, 0.44], clayBlocks),
  "goods-clayCoils": goods(465, [0.8, 0.4, 0.8], clayCoils),
  "goods-slabRolls": goods(466, [1.1, 0.3, 0.32], slabRolls),
  "goods-rockSticks": goods(467, [0.8, 0.24, 0.4], rockSticks),
  "goods-loaves": goods(468, [0.56, 0.34, 0.4], loaves),
  "goods-moulds": goods(469, [0.8, 0.5, 0.6], moulds),
  "goods-cutters": goods(470, [0.5, 0.3, 0.4], cutters),
  "goods-rollingPins": goods(471, [0.9, 0.26, 0.34], rollingPins),
  "goods-hats": goods(472, [0.5, 0.5, 0.4], hats),
  "goods-dampCloths": goods(473, [0.5, 0.32, 0.42], dampCloths),
  "goods-spareHeads": goods(474, [0.5, 0.42, 0.4], spareHeads),
  "goods-wireFrames": goods(475, [0.5, 1.3, 0.4], wireFrames),
  "goods-clayFlowers": goods(476, [0.46, 0.6, 0.46], clayFlowers),
  "goods-rolledHouse": goods(477, [1.1, 1.1, 0.9], rolledHouse, true),
  "goods-moustaches": goods(478, [0.44, 0.26, 0.3], moustaches),
  "goods-doorsteps": goods(479, [0.9, 0.26, 0.5], doorsteps),
};
