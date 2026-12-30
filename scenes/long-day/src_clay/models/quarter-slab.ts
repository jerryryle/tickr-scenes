import { bounds, type Field, type V2, type V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, puck, rect, slab, smooth, tube, turnX, turnY, turnZ, type Shape, type Skin } from "../tool/shapes";
import { door, shop, spot, win, window, type Side, type Win } from "./kit";
import { C } from "./palette";

// Slabside rolls its clay out flat, so its models are folded, hung and leaned sheets.

/** A skin stretched over rings of points at chosen heights, each ring running from +x towards +z, with both ends closed. */
function skein(ring: (y: number, far: boolean) => V3[], near: number[], few: number[], f: Field): Shape {
  const skin = (far: boolean): Skin => {
    const rings = (far ? few : near).map((y) => ring(y, far)), n = rings[0].length, last = rings.length - 1, pos = rings.flat(2), idx: number[] = [];
    for (let r = 0; r < last; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
    for (const [r, up] of [[0, false], [last, true]] as const) {
      const c = pos.length / 3; pos.push(...[0, 1, 2].map((k) => rings[r].reduce((s, p) => s + p[k] / n, 0)));
      for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(...(up ? [b, a, c] : [a, b, c])); }
    }
    return { pos, idx };
  };
  return { skin, f, b: bounds(skin(false).pos) };
}
/** Straight lines through rows of [y, value]. */
const along = (rows: V2[]) => (y: number): number => {
  const i = Math.max(1, rows.findIndex((r) => r[0] >= y)), [a, b] = y > rows[rows.length - 1][0] ? rows.slice(-2) : [rows[i - 1], rows[i]];
  return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
};

function foldHouse(): Model {
  const m = new Model("building", [2500, 500], 220), d = 1.38, f = d / 2, top = 2.85, clay = C.sky, under = C.cobalt;
  // Half the width of the folded sheet at each height: the eaves and the ridge are soft folds.
  const half = along([[-0.1, 0.94], [1.55, 0.94], [1.75, 0.89], [1.95, 0.76], [2.65, 0.23], [2.8, 0.1], [top, 0.03]]);
  const levels = [-0.1, 0.25, 0.85, 1.35, 1.55, 1.75, 1.95, 2.3, 2.65, 2.8, top], few = [-0.1, 1.6, 1.95, 2.7, top];
  const body = skein((y, far) => rect(half(y) * 2, d, Math.min(0.16, half(y) * 0.9), { cuts: [2, 3] }).ring(0, far).map(([x, z]): V3 => [x, y, z]), levels, few,
    (x, y, z) => Math.max((Math.abs(x) - half(y)) * 0.85, Math.abs(z) - f, y - top));
  m.add(body, clay, { lumps: 1.4 });
  // The front is closed by the sheet's two ends. The one beneath shows its darker inside, and the other laps over it.
  const edge = (y: number) => Math.max(-0.06 - half(y), 0.36 - y * 0.38 - 0.055 * Math.max(0, y) ** 3.2);
  m.add(skein((y) => { const b = half(y) - 0.15, a = -b; return [[b, y, f - 0.2], [b, y, f + 0.03], [0, y, f + 0.04], [a, y, f + 0.03], [a, y, f - 0.2]]; }, [-0.1, 0.4, 0.9, 1.5, 1.75, 2.0], [-0.1, 1.6, 2.0],
    (x, y, z) => Math.max(Math.abs(x) - half(y) + 0.15, z - f - 0.03, f - 0.2 - z, y - 2)), under, { lumps: 0.8 });
  // The lap is as thick as a finger. Its rounded edge stands off the front, and more so towards the foot.
  const lap = skein((y, far) => {
    const a = edge(y), b = half(y) + 0.04, w = b - a, z = f + 0.2, q = (v: number) => a + Math.min(v, w * v * 1.4), off = 0.03 + 0.1 * Math.max(0, 1 - y / 1.4);
    return far ? [[b, y, f - 0.2], [b, y, z], [q(0.16), y, z + off], [a, y, z - 0.08], [a, y, f - 0.2]]
      : [[b, y, f - 0.2], [b, y, z - 0.09], [b - w * 0.08, y, z], [b - w * 0.45, y, z], [q(0.24), y, z + off * 0.3], [q(0.14), y, z + off], [q(0.04), y, z + off - 0.04], [a, y, z - 0.1], [a, y, f - 0.2]];
  }, [-0.1, 0.3, 0.75, 1.2, 1.55, 1.75, 1.95, 2.3, 2.65, 2.8, top + 0.03], [-0.1, 0.8, 1.6, 1.95, 2.7, top + 0.03], (x, y, z) => Math.max(edge(y) - x, x - half(y) - 0.04, z - f - 0.2, f - 0.2 - z, y - top));
  m.add(lap, clay, { lumps: 0.8 });
  door(m, -0.38, f + 0.04, C.tomato, { wall: under });
  win(m, "front", -0.51, 1.33, f + 0.06, { w: 0.27, h: 0.42, wall: under });
  win(m, "front", 0.53, 0.6, f + 0.235, { w: 0.35, h: 0.44, wall: clay, pane: C.lamp });
  win(m, "front", 0.46, 1.42, f + 0.22, { w: 0.38, h: 0.42, wall: clay, pane: C.pane });
  win(m, "front", -0.02, 2.12, f + 0.21, { w: 0.32, h: 0.34, wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.05, 0.94, { w: 0.42, h: 0.5, wall: clay });
  win(m, "back", -0.4, 1.4, f, { wall: clay }); door(m, 0.35, f, C.mustard, { side: "back", arch: false, wall: clay });
  m.add(at(puck(0.18, 1.1, 0.06, [9, 5]), 0.5, 2.42, -0.3), C.orange, { lumps: 0.5 });
  m.warp = hand(3, { belly: 0.07, lean: [-0.12, 0], seed: 24, wander: 0.13 });
  m.body = [1.7, 1.9, 1.4];
  return m;
}

function drapeOffice(): Model {
  const m = new Model("building", [2500, 500], 224), H = 3.75, a = 0.9, b = 0.63, wide = 0.14, clay = C.sky;
  // Folds stand at the corners and in the middle of each side, and deepen and spread towards the pavement.
  const corner = Math.atan2(b, a), folds: V2[] = [corner, Math.PI - corner, Math.PI + corner, -corner].map((t): V2 => [t, 1.2]);
  for (const s of [0, 0.5, 1, 1.5]) folds.push([s * Math.PI, 1]);
  const turn = (t: number) => Math.atan2(Math.sin(t), Math.cos(t)), fall = (y: number) => Math.min(1, Math.max(0, (H - y) / H));
  const R = (t: number, y: number, deep = 1): number => {
    const k = fall(y), c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), box = ((c / a) ** 8 + (s / b) ** 8) ** (-1 / 8);
    return box + 0.08 * k + deep * folds.reduce((o, [at, size]) => o + size * Math.exp(-((turn(t - at) / wide) ** 2)), 0) * 0.34 * k ** 0.5;
  };
  // The ring has a point on every fold, two on each side of it and one in every hollow.
  const ts = folds.map((q) => turn(q[0])).sort((p, q) => p - q), gap = (i: number) => (i + 1 < ts.length ? ts[i + 1] : ts[0] + Math.PI * 2) - ts[i];
  const near = ts.flatMap((t, i) => [t, t + 0.12, t + 0.26, t + gap(i) / 2, t + gap(i) - 0.26, t + gap(i) - 0.12]), few = ts.flatMap((t, i) => [t, t + gap(i) / 2]);
  // The top edge sags between its corners, as cloth does between table legs.
  const lift = (t: number, y: number) => y - 0.24 * Math.max(0, (y - H + 0.7) / 0.7) * Math.min(1, Math.min(...folds.slice(0, 4).map((q) => Math.abs(turn(t - q[0])))) / 0.5);
  const inset = (y: number) => (y > H - 0.14 ? 0.16 * ((y - H + 0.14) / 0.14) ** 2 : 0);
  const cloth = (g: number, ys: number[], fs: number[]) => skein((y, far) => (far ? few : near).map((t): V3 => { const r = R(t, y) - inset(y) + g; return [Math.cos(t) * r, lift(t, y), Math.sin(t) * r]; }), ys, fs,
    (x, y, z) => Math.max((Math.hypot(x, z) - R(Math.atan2(z, x), y) - g) * 0.8, y - ys[ys.length - 1], ys[0] - y));
  // The hollows between the folds are darker, by how far the cloth stands off its own wall there.
  const sheet = cloth(0, [-0.1, 0.5, 1.3, 2.2, 3.1, H - 0.14, H - 0.05, H], [-0.1, 1.2, 3.1, H - 0.05]);
  const hollow: Shape = { ...sheet, f: (x, y, z) => (y > H - 0.3 ? 1 : 0.02 + 0.4 * (Math.hypot(x, z) - R(Math.atan2(z, x), y, 0))) };
  m.add(sheet, clay, { lumps: 0.8, against: hollow });
  m.add(cloth(0.06, [-0.1, 0.05, 0.28, 0.34], [-0.1, 0.34]), C.tomato, { lumps: 0.6 });
  // Windows are pressed into the hollows, where the cloth hangs nearly flat.
  const on = (s: Side, u: number, y: number) => { const base = s === "front" || s === "back" ? b : a, r = R(Math.atan2(base, Math.abs(u)), y); return Math.sqrt(r * r - u * u) + 0.02; };
  const o: Win = { w: 0.34, h: 0.42, sill: false, wall: clay };
  for (const y of [1.28, 1.87, 2.46, 3.04]) for (const x of [-0.45, 0.45]) win(m, "front", x, y, on("front", x, y), o);
  door(m, -0.44, on("front", 0.44, 0.3), C.mustard, { wall: clay }); shop(m, 0.44, 0.62, on("front", 0.44, 0.5), 0.42, 0.42, C.tomato, clay);
  for (const s of ["left", "right"] as const) for (const [u, y] of [[-0.32, 1.4], [0.32, 2.6]]) win(m, s, u, y, on(s, u, y), { ...o, w: 0.28 });
  for (const [x, y] of [[0.42, 2.6], [-0.42, 1.7]]) win(m, "back", x, y, on("back", x, y), o);
  door(m, 0.44, on("back", 0.44, 0.3), C.cobalt, { side: "back", arch: false, wall: clay });
  // One leg of the frame has come through its corner, with the inspector's loop on its end.
  m.add(tube(smooth([[0.6, H - 0.4, 0.42], [0.76, H + 0.12, 0.54], [1.04, H + 0.46, 0.58], [0.88, H + 0.84, 0.58], [0.58, H + 0.62, 0.58], [0.72, H + 0.3, 0.66]], 2), 0.09, 0.09, { sides: [6, 4] }), C.ink, { lumps: 0.3 });
  m.warp = hand(4.2, { lean: [0.14, 0], seed: 27, wander: 0.12 });
  m.body = [1.6, 3.8, 1.3];
  return m;
}

/** A tall slab from its foot at (x0, y0) to its head at (x1, y1), its broad faces to the sides. */
const card = (x0: number, y0: number, x1: number, y1: number, thick: number, d: number): Shape => {
  const l = Math.hypot(x1 - x0, y1 - y0);
  return at(turnZ(slab(thick, l, d, 0.09, { edge: 0.08, rows: [l * 0.5], cuts: [1, 2], bend: [1, 0] }), -Math.atan2(x1 - x0, y1 - y0)), x0, y0, 0);
};

function cardTower(): Model {
  const m = new Model("building", [3000, 700], 222), thick = 0.24, wall = C.cobalt;
  // Each tier is pairs of slabs leaning head to head, with a darker wall set back between them and a floor laid on top.
  const tiers: { y: number; h: number; w: number; d: number; x: number; n: number; hues: number[] }[] = [
    { y: -0.1, h: 2.15, w: 2.6, d: 1.95, x: 0, n: 2, hues: [C.sky, C.teal, C.sky, C.teal] },
    { y: 2.2, h: 1.85, w: 2.2, d: 1.75, x: 0.05, n: 2, hues: [C.teal, C.sky, C.teal, C.sky] },
    { y: 4.2, h: 1.55, w: 1.5, d: 1.5, x: -0.05, n: 1, hues: [C.sky, C.teal] }];
  for (const { y, h, w, d, x, n, hues } of tiers) {
    const s = w / n, lean = s / 2 - thick / 2 - 0.1, back = d / 2 - 0.24, half = (v: number) => w / 2 - 0.12 - (lean * (v - y)) / h;
    m.add(skein((v, far) => rect(half(v) * 2, back * 2, 0.04, { bend: [0, 0], cuts: [3, 1] }).ring(0, far).map(([p, q]): V3 => [p + x, v, q]), [y, y + h / 4, y + h / 2, y + h * 0.75, y + h], [y, y + h],
      (p, v, q) => Math.max(Math.abs(p - x) - half(v), Math.abs(q) - back, v - y - h)), wall, { lumps: 0.3 });
    for (let i = 0; i < n; i++) {
      const c = x - w / 2 + s * (i + 0.5);
      m.add(card(c - s / 2 + thick / 2, y, c - 0.1, y + h, thick, d), hues[i * 2]).add(card(c + s / 2 - thick / 2, y, c + 0.1, y + h, thick, d - 0.12), hues[i * 2 + 1]);
      for (const side of ["front", "back"] as const) {
        const u = side === "front" ? c : -c, last = y > 4, o: Win = { frame: C.cream, sill: false, wall };
        if (y < 0 && side === "front") { if (i) shop(m, u, 0.5, back, 0.5, 0.42, C.butter, wall); else door(m, u, back, C.tomato, {}); }
        else if (y < 0 && !i) door(m, u, back, C.mustard, { side, arch: false });
        else if (side === "front" || i !== 0 || last) win(m, side, u, y + 0.56, back + 0.03, { ...o, w: 0.42, h: 0.5 });
      }
    }
    if (n > 1) for (const side of y < 0 ? ["front"] as const : ["front", "back"] as const) win(m, side, side === "front" ? x : -x, y + h - 0.46, back + 0.03, { w: 0.4, h: 0.46, sill: false, wall });
    // The outer slabs lean, and their windows lean with them.
    for (const g of [-1, 1]) window(m, (tilt) => (p) => at(turnY(spot(0, 0, 0, 0, tilt)(turnX(p, -Math.atan2(lean, h))), (g * Math.PI) / 2), x + g * (w / 2 - lean * 0.5 + 0.04), y + h * 0.52, 0), [g, y], { w: 0.42, h: 0.5, sill: false, wall: g < 0 ? hues[0] : hues[n * 2 - 1] });
    m.add(at(slab(n > 1 ? w + 0.12 : 1.05, 0.2, d + 0.12, 0.1, { edge: 0.08, cuts: [2, 1], bend: [1, 0] }), x, y + h - 0.04, 0), C.butter);
  }
  // The wire of the frame comes out at the top in three fat loops.
  for (const [x, tall, wide, tip] of [[-0.05, 1.25, 0.3, 0], [-0.32, 0.85, 0.24, -0.35], [0.24, 0.9, 0.24, 0.35]]) {
    const y = 5.75, z = tip ? 0.12 : -0.08, p = (u: number, v: number): V3 => [x + u * wide + tip * v, y + v * tall, z];
    m.add(tube(smooth([p(-0.2, -0.05), p(-0.75, 0.4), p(-0.95, 0.72), p(-0.6, 0.94), p(0, 1.03), p(0.6, 0.94), p(0.95, 0.72), p(0.75, 0.4), p(0.2, -0.05)], 1), 0.1, 0.1, { sides: [5, 3] }), C.ink, { lumps: 0.3 });
  }
  m.warp = hand(6, { lean: [0.16, 0], twist: 0.05, seed: 29, wander: 0.13 });
  m.body = [1.3, 3.6, 1.3];
  return m;
}

export const buildings: Record<string, () => Model> = { foldHouse, drapeOffice, cardTower };
