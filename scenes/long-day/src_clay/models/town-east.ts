import { grow, type Field, type V2, type V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, carve, facing, lathe, loft, melt, outline, puck, sheet, slab, smooth, tube, turnX, turnZ, type Shape } from "../tool/shapes";
import { door, spot, TURN, win, winTurned, type Side } from "./kit";
import { C } from "./palette";

// The rest of the two quarters east of the Slip: Pinchbeck, which pinches, and Coilham, which coils.

type Solid = Pick<Shape, "f" | "b">;
/** A shape whose corners are moved after it is made. Its distance stays that of the shape before the move, so the move has to be small. */
const nudged = (s: Shape, go: (x: number, y: number, z: number) => V3): Shape => ({
  ...s, skin: (far) => { const { pos, idx } = s.skin(far), out: number[] = []; for (let i = 0; i < pos.length; i += 3) out.push(...go(pos[i], pos[i + 1], pos[i + 2])); return { pos: out, idx }; },
});
/** A shape k times as deep from front to back. */
const deep = (s: Shape, k: number): Shape => ({ ...nudged(s, (x, y, z) => [x, y, z * k]), f: (x, y, z) => s.f(x, y, z / k) * Math.min(1, k), b: s.b.map((v, i) => (i % 3 === 2 ? v * k : v)) as Shape["b"] });
/** A solid that draws nothing, and only hides and shades. */
const core = (s: Solid): Shape => ({ ...s, skin: () => ({ pos: [], idx: [] }) });
/** Clay that a thumb has pressed is a deeper shade of the same colour. */
export const WORN = { butter: 0xf0b850, mustard: 0xda9010, orange: 0xd2560f, green: 0x3f9430 };

/** A place on a solid: the way it faces, how far along that face, its height, and the size of the thumb. */
export type Thumb = [turn: number, u: number, y: number, r: number];
/** Where a level line towards the axis from outside first meets a solid, and the way its surface faces there. */
function meet(f: Field, [turn, u, y]: Thumb, cx: number): { p: V3; n: V3 } {
  const c = Math.cos(turn), s = Math.sin(turn), on = (t: number): V3 => [cx + c * u + s * t, y, c * t - s * u];
  let t = 2.5; while (t > 0 && f(...on(t)) > 0) t -= 0.005;
  const p = on(t), e = 0.03, g = [0, 1, 2].map((k) => { const a = [...p] as V3, b = [...p] as V3; a[k] += e; b[k] -= e; return f(...a) - f(...b); }), l = Math.hypot(...g);
  return { p, n: g.map((v) => v / l) as V3 };
}
/**
 * A lump with thumbs pressed into it. The near skin has the hollows in it, each lined with the worn shade, and `depth` is how deep
 * one is against its width. The far one is a plain lump, a little larger because few triangles cut inside it, with a worn spot for each.
 * It returns how far out the lump is on each side, for seating windows.
 */
export function thumbed(m: Model, lump: Solid, clay: number, worn: number, thumbs: Thumb[], o: { tris: V2; cells: number; depth?: number; cx?: number; soft?: number }): (side: Side, u: number, y: number) => number {
  const { depth = 0.42, cx = 0, soft = 0.07 } = o, balls: Shape[] = [], linings: Shape[] = [], spots: Shape[] = [];
  for (const thumb of thumbs) {
    const { p, n } = meet(lump.f, thumb, cx), r = thumb[3], h = r * depth, R = (r * r + h * h) / 2 / h, c = p.map((v, k) => v + n[k] * (R - h)) as V3;
    const side = Math.hypot(n[0], n[2]) || 1, s: V3 = [n[2] / side, 0, -n[0] / side], u: V3 = [n[1] * s[2], n[2] * s[0] - n[0] * s[2], -n[1] * s[0]];
    const on = (a: number, lean: number, q: number): V3 => p.map((_, k) => c[k] + q * ((s[k] * Math.cos(a) + u[k] * Math.sin(a)) * Math.sin(lean) - n[k] * Math.cos(lean))) as V3;
    const rim = (a: number) => { let t = Math.asin(Math.min(1, r / R)) * 1.05; while (t > 0.05 && lump.f(...on(a, t, R)) > -0.03 - 0.05 * r) t -= 0.02; return t; };
    const disc = (rings: number, k: number, at: (a: number, t: number) => V3): Shape => ({ f: () => Infinity, b: grow([...p, ...p], r * 1.2), skin: () => {
      const pos: number[] = [...at(0, 0)], idx: number[] = [];
      for (let j = 1; j <= rings; j++) for (let i = 0; i < k; i++) pos.push(...at(((i + 0.5) / k) * Math.PI * 2, j / rings));
      for (let i = 0; i < k; i++) { const q = (i + 1) % k; idx.push(0, 1 + i, 1 + q); for (let j = 1; j < rings; j++) { const a = 1 + (j - 1) * k; idx.push(a + i, a + k + i, a + q, a + q, a + k + i, a + k + q); } }
      return { pos, idx };
    } });
    balls.push(ball(...c, R));
    linings.push(disc(2, 10, (a, t) => on(a, rim(a) * t, R - 0.026)));
    spots.push(disc(1, 6, (a, t) => { let q = 0.3; const lie = (): V3 => p.map((v, k) => v + n[k] * q + (s[k] * Math.cos(a) + u[k] * Math.sin(a)) * r * t * 0.88) as V3; while (q > -0.5 && lump.f(...lie()) > (t ? 0.045 : 0.09)) q -= 0.01; return lie(); }));
  }
  m.add(melt(carve(soft, lump, ...balls), [o.tris[0], 0], o.cells), clay, { only: "near", lumps: 0.3 });
  m.add(melt({ f: (x, y, z) => lump.f(x, y, z) - 0.02, b: grow(lump.b, 0.02) }, [0, o.tris[1]], o.cells), clay, { only: "far", lumps: 0 });
  for (const s of linings) m.add(s, worn, { only: "near", lumps: 0 });
  for (const s of spots) m.add(s, worn, { only: "far", lumps: 0 });
  return (side, u, y) => { const { p } = meet(lump.f, [TURN[side], side === "back" ? u + cx : u - (side === "front" ? cx : 0), y, 0], cx); return Math.abs(side === "front" || side === "back" ? p[2] : p[0]); };
}

function earHouse(): Model {
  const m = new Model("building", [2500, 500], 330), w = 1.62, d = 1.46, f = d / 2, clay = C.orange;
  // What was left over was pinched up at each corner, and the roof sags between the two.
  const ear = (s: number) => deep(tube([[s * 0.42, 1.6, 0], [s * 0.58, 2.2, 0], [s * 0.74, 2.86, 0]], 0.44, 0.13), 0.72);
  const lump = blend(0.4, at(slab(w, 2.25, d, 0.32, { edge: 0.3 }), 0, -0.3, 0), ear(-1), ear(1));
  const seat = thumbed(m, lump, clay, WORN.orange, [[0, -0.5, 0.72, 0.13], [0, 0.5, 0.72, 0.13], [Math.PI / 2, 0, 0.6, 0.22], [-Math.PI / 2, 0, 0.6, 0.22], [Math.PI, 0.05, 1.12, 0.2], [Math.PI, -0.36, 1.64, 0.2], [Math.PI, 0.36, 1.64, 0.2]], { tris: [900, 280], cells: 48 });
  for (const s of [-1, 1]) m.add(at(turnZ(turnX(ball(0, 0, 0, 0.19, 0.4, 0.1, [10, 6]), -0.27), -s * 0.24), s * 0.6, 2.3, 0.27), C.pink, { lumps: 0.3 });
  door(m, 0, f, C.cobalt, { wall: clay });
  for (const x of [-0.4, 0.4]) win(m, "front", x, 1.36, f, { arch: true, w: 0.38, h: 0.48, pane: C.lamp });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.3, seat(s, 0, 1.3), { arch: true });
  win(m, "back", 0.45, 1.25, f, { arch: true }); door(m, -0.4, f, C.plum, { side: "back", arch: false });
  m.warp = hand(2.9, { belly: 0.05, lean: [0.06, 0], seed: 330, wander: 0.1 });
  m.body = [1.4, 1.75, 1.25];
  return m;
}

/** A pile of fruit about a place: `spots` are in fruits of radius r. */
function pile(m: Model, x: number, y: number, z: number, r: number, color: number, spots: V3[]): void {
  for (const [a, b, c] of spots) m.add(ball(x + a * r, y + b * r, z + c * r, r, r * 0.95, r, [8, 4]), color, { only: "near", lumps: 0.3 });
  // (The far wall has no dent for them to lie in, so they stand out from it.)
  for (const [a, b] of [[-0.85, -0.85], [0.85, -0.85], [0, 0.4]]) m.add(ball(x + a * r, y + b * r, z + r * 0.75, r * 1.2, r * 1.1, r * 0.7, [8, 4]), color, { only: "far", lumps: 0 });
}

function dentGrocer(): Model {
  const m = new Model("building", [2500, 500], 333), w = 2.42, d = 1.5, f = d / 2, clay = C.butter;
  const lump = blend(0.35, at(slab(w, 2.0, d, 0.3, { edge: 0.28 }), 0, -0.3, 0), at(slab(w * 0.72, 0.8, d * 0.85, 0.3, { edge: 0.25 }), -0.05, 1.45, 0));
  const xs = [-0.84, -0.18, 0.48], front = xs.map((x): Thumb => [0, x, 0.6, 0.34]);
  const seat = thumbed(m, lump, clay, WORN.butter, [...front, [Math.PI, -0.5, 0.6, 0.3], [Math.PI, 0.82, 0.6, 0.26], [Math.PI / 2, 0, 0.6, 0.28], [-Math.PI / 2, 0, 0.6, 0.28]], { tris: [780, 150], cells: 52, depth: 0.75 });
  // Each dent holds one kind of fruit, heaped so that it shows over the lip.
  const heap: V3[] = [[-1.05, -0.95, 0.1], [0, -1.15, 0.45], [1.05, -0.95, 0.1], [-0.55, 0.3, -0.1], [0.6, 0.35, -0.1]];
  xs.forEach((x, i) => pile(m, x, 0.6, f - 0.06, 0.165, [C.tomato, C.plum, C.orange][i], heap));
  door(m, 0.95, f - 0.02, C.cobalt, { w: 0.38 });
  for (const x of [-0.68, 0, 0.68]) win(m, "front", x - 0.03, 1.42, seat("front", x, 1.42), { w: 0.4, h: 0.42, frame: C.tomato, pane: x ? C.lamp : C.pane });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.25, seat(s, 0, 1.25), { frame: C.tomato });
  for (const x of [-0.5, 0.5]) win(m, "back", x, 1.36, seat("back", x, 1.36), { frame: C.tomato });
  door(m, 0.2, f, C.plum, { side: "back", arch: false });
  // The best apple of the day is up in a dent in the roof.
  m.add(ball(-0.05, 2.5, 0, 0.42, 0.38, 0.42, [12, 7]), C.tomato, { lumps: 0.5 });
  m.add(tube([[-0.05, 2.8, 0], [0.02, 3.02, 0]], 0.05, 0.045, { sides: [5, 3], every: 1 }), C.cocoa, { lumps: 0 }).add(at(turnZ(ball(0, 0, 0, 0.2, 0.06, 0.12, [6, 4]), 0.4), 0.2, 3.0, 0), C.grass, { lumps: 0 });
  m.warp = hand(2.4, { belly: 0.04, lean: [-0.05, 0], seed: 333, wander: 0.1 });
  m.body = [2.1, 1.6, 1.0];
  return m;
}

function thumbTower(): Model {
  const m = new Model("building", [3000, 700], 336), clay = C.mustard;
  const lump = lathe([[1.08, -0.3], [1.08, 0.1], [1.04, 0.8], [0.93, 1.8], [0.82, 2.8], [0.71, 3.8], [0.6, 4.7], [0.46, 5.15], [0.2, 5.38]], { n: [24, 12] });
  const wide = (y: number) => 1.08 - 0.103 * Math.max(0, y - 0.3), step = 1.45, thumbs: Thumb[] = [], first = -0.85;
  // Two spirals climb side by side: one of thumbs and one of windows.
  for (let i = -1; i < 11; i++) { const y = 1.4 + i * 0.33; thumbs.push([first + i * step, 0, y, 0.53 * wide(y) + 0.02]); }
  thumbed(m, lump, clay, WORN.mustard, thumbs, { tris: [1800, 480], cells: 70, depth: 0.42 });
  for (let i = 0; i < 9; i++) { const y = 2.08 + i * 0.33, a = first + (i - 0.15) * step; winTurned(m, a, 0, y, wide(y) - 0.02, 0, 0, { arch: true, w: 0.26, h: 0.34, sill: false }); }
  door(m, 0, 1.03, C.cobalt, { wall: clay }); door(m, 0, 1.03, C.plum, { side: "back", arch: false });
  m.add(tube([[0, 5.2, 0], [0.03, 6.1, 0]], 0.06, 0.03, { sides: [5, 3], every: 1 }), C.ink, { lumps: 0 }).add(ball(0.03, 6.12, 0, 0.1, 0.1, 0.1, [6, 4]), C.tomato, { lumps: 0 });
  m.warp = hand(5.4, { lean: [0.14, 0], seed: 336, wander: 0.1 });
  m.body = [0.85, 4.0, 0.85];
  return m;
}

/** A child's hand, its fingers up, as a flat patch of paint facing +z. */
function print(size: number): Shape {
  const fingers = [[2.75, 0.8], [2.05, 0.98], [1.65, 1.08], [1.25, 1.02], [0.45, 0.88]] as const, near: V2[] = [], few: V2[] = [];
  const to = (list: V2[], a: number, r: number) => list.push([Math.cos(a) * r * size, Math.sin(a) * r * size]);
  for (const [a, r] of fingers.slice().reverse()) { to(near, a - 0.17, r * 0.93); to(near, a + 0.17, r * 0.93); to(near, a + 0.2 + (a < 1 ? 0.1 : 0), 0.5); to(few, a, r * 1.02); to(few, a + 0.2, 0.66); }
  for (const a of [3.7, 4.4, 5.1, 5.8]) { to(near, a, 0.5); to(few, a, 0.52); }
  const skin = (far: boolean) => { const p = far ? few : near; return { pos: [0, 0, 0, ...p.flatMap(([x, y]) => [x, y, 0])], idx: p.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % p.length)]) }; };
  return { skin, f: () => Infinity, b: [-size, -size, 0, size, size, 0] };
}

function pinchSchool(): Model {
  const m = new Model("building", [3000, 700], 339), w = 4.05, d = 1.6, f = d / 2, h = 1.52, clay = C.butter;
  m.add(at(slab(w, h + 0.1, d, 0.24, { bottom: false, edge: 0.12, rows: [0.4, 0.95], cuts: [7, 3] }), 0, -0.1, 0), clay, { lumps: 0.6 });
  // The edge of the roof is pinched all the way round, like a pie's.
  const lap: V3[] = [], a = w / 2 - 0.08, b = f - 0.08, side = (from: V2, to: V2, n: number) => { for (let i = 0; i < n * 2; i++) { const t = i / n / 2; lap.push([from[0] + (to[0] - from[0]) * t, h + 0.04 + (i % 2 ? -0.02 : 0.05), from[1] + (to[1] - from[1]) * t]); } };
  side([-a, b], [a, b], 9); side([a, b], [a, -b], 4); side([a, -b], [-a, -b], 9); side([-a, -b], [-a, b], 4);
  for (const [only, r] of [["near", 0.18], ["far", 0.15]] as const) m.add(tube(lap, 0.17, (t) => (Math.round(t * lap.length) % 2 ? 0.1 : r), { closed: true, sides: [6, 4], every: 2 }), C.orange, { only, lumps: 0.2 });
  // The bell hangs in a gable that was pinched up over the door.
  const gable = [[-0.42, 1.35], [-0.38, 1.8], [-0.29, 2.12], [0, 2.36], [0.29, 2.12], [0.38, 1.8], [0.42, 1.35]].map(([x, y]): V3 => [x, y, f - 0.22]);
  m.add(tube(gable, 0.2, (t) => 0.2 - 0.05 * Math.sin(t * Math.PI), { sides: [8, 4], every: 1 }), clay, { lumps: 0.5 });
  m.add(at(lathe([[0.24, 0], [0.15, 0.14], [0.1, 0.32]], { n: [8, 5], top: 0.36 }), 0, 1.76, f - 0.22), C.tomato, { lumps: 0 });
  door(m, 0, f, C.tomato, { frame: C.cobalt, wall: clay });
  for (const x of [-1.7, -0.7, 0.7, 1.7]) win(m, "front", x, 0.6, f, { w: 0.4, h: 0.42, frame: C.cobalt, ...(Math.abs(x) < 1 && { wall: clay }) });
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.6, w / 2, { frame: C.cobalt });
  for (const x of [-1.3, 0.4, 1.4]) win(m, "back", x, 0.6, f, { frame: C.cobalt });
  door(m, -0.5, f, C.cobalt, { side: "back", arch: false, wall: clay });
  const paints = [C.tomato, C.sky, C.pink, C.plum, C.orange, C.cobalt];
  const hands: [Side, number, number][] = [["front", -1.21, 0.62], ["front", 1.2, 0.6], ["front", -1.56, 1.16], ["front", -1.0, 1.16], ["front", -0.44, 1.18], ["front", 0.46, 1.16], ["front", 1.0, 1.18], ["front", 1.56, 1.15],
    ["back", 1.55, 1.1], ["back", 0.88, 1.0], ["back", 0, 1.1], ["back", -0.95, 1.05], ["back", -1.55, 1.1], ["left", 0.45, 1.1], ["left", -0.45, 1.05], ["right", 0.45, 1.05], ["right", -0.45, 1.1]];
  hands.forEach(([s, u, y], i) => m.add(spot(TURN[s], u, y, (s === "front" || s === "back" ? f : w / 2) + 0.03, (m.dice(u, y)() - 0.5) * 0.7)(print(0.25)), paints[i % 6], { lumps: 0 }));
  m.warp = hand(1.8, { belly: 0.04, seed: 339, wander: 0.1 });
  m.body = [3.8, 1.4, 1.4];
  return m;
}

function greenHouse(): Model {
  const m = new Model("building", [2500, 500], 342), cx = -0.39, w = 1.6, d = 1.5, f = d / 2, clay = C.grass;
  // A lump drawn up to a soft point that has flopped over.
  const lump = blend(0.45, at(slab(w, 1.85, d, 0.4, { edge: 0.3 }), cx, -0.3, 0), ball(cx, 1.4, 0, 0.76, 0.75, 0.66), tube(smooth([[cx, 1.9, 0], [cx + 0.02, 2.3, 0], [cx + 0.16, 2.62, 0], [cx + 0.4, 2.66, 0]], 3), 0.36, 0.1));
  const seat = thumbed(m, lump, clay, WORN.green, [[0, 0.42, 1.6, 0.17], [0, -0.4, 1.62, 0.17], [Math.PI, 0.05, 1.55, 0.2], [-Math.PI / 2, 0, 0.55, 0.22], [Math.PI, 0.55, 0.6, 0.2]], { tris: [820, 225], cells: 48, cx });
  door(m, cx - 0.36, f, C.tomato, { wall: clay });
  win(m, "front", cx + 0.38, 0.62, f, { w: 0.38, h: 0.42, pane: C.lamp }); win(m, "front", cx, 1.42, seat("front", cx, 1.42), { arch: true, w: 0.34, h: 0.42 });
  win(m, "left", 0, 1.2, seat("left", 0, 1.2), { arch: true }); win(m, "right", 0.25, 1.15, seat("right", 0.25, 1.15), { arch: true });
  win(m, "back", 0.75, 1.1, seat("back", 0.75, 1.1), { arch: true }); door(m, 0.1, f, C.cobalt, { side: "back", arch: false });
  // The tree has its own letterbox, with a letter in it.
  const tx = 0.85, tz = 0.42;
  m.add(tube([[tx, -0.1, tz], [tx - 0.02, 0.6, tz], [tx, 1.3, tz]], 0.13, 0.1, { sides: [7, 4], every: 1 }), C.cocoa, { lumps: 0.6 });
  for (const [x, y, z, r] of [[0, 1.55, -0.02, 0.42], [-0.1, 1.95, 0, 0.32], [0.05, 2.22, 0, 0.19]] as const) m.add(ball(tx + x, y, tz + z, r, r * 0.85, r, [10, 6]), C.leaf);
  m.add(at(facing(loft(outline([[-0.21, -0.2], [0.21, -0.2], [0.21, 0.13], [0, 0.27], [-0.21, 0.13]], 0.05), [[0, -0.12], [0, 0.1], [0.03, 0.13]], { far: [[0, -0.12], [0, 0.13]] })), tx, 0.72, tz + 0.2), C.tomato, { lumps: 0.2 });
  m.add(at(turnZ(slab(0.28, 0.18, 0.05, 0.02, { edge: 0.01, bend: [0, 0] }), 0.14), tx, 0.66, tz + 0.34), C.white, { lumps: 0 });
  m.warp = hand(2.6, { seed: 342, wander: 0.08 });
  m.body = [0.74, 1.6, 1.25];
  return m;
}

function basketShop(): Model {
  const m = new Model("building", [2500, 500], 345), h = 1.7, rows = 5, n = 16;
  // The basket is a square rounded almost to a circle, wider at the lip than at the foot.
  const reach = (a: number, y: number) => (0.76 + 0.08 * Math.min(1, Math.max(0, y / h))) / ((Math.abs(Math.sin(a)) / 1.12) ** 3.4 + Math.abs(Math.cos(a)) ** 3.4) ** (1 / 3.4);
  const on = (a: number, y: number, out: number): V3 => { const r = reach(a, y) + out; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const wall = core({ f: (x, y, z) => Math.max(Math.hypot(x, z) - reach(Math.atan2(x, z), y), y - h), b: [-1.05, -0.2, -1, 1.05, h, 1] });
  const inside = (out: number, cells: V2) => sheet((u, v) => on(Math.PI * (1 + u * 2), -0.05 + v * (h + 0.05), out), cells);
  m.add(wall, C.tomato).add(inside(0, [32, 2]), C.tomato, { only: "near", lumps: 0 }).add(inside(0.045, [16, 1]), C.tomato, { only: "far", lumps: 0 });
  // Fat strips go over and under each other: across at every other place, and up between.
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
    const over = (i + k) % 2 === 0, a0 = ((i - (over ? 0.62 : 0.4)) / n) * Math.PI * 2, da = ((over ? 1.24 : 0.8) / n) * Math.PI * 2, t = h / rows, y0 = k * t + (over ? 0.03 : -0.05), dy = over ? t - 0.06 : t + 0.1;
    m.add(sheet((u, v) => on(a0 + da * u, y0 + dy * v, 0.005 + 0.1 * (Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) ** 0.5), [over ? 4 : 2, 2]), over ? C.coral : C.pink, { only: "near", lumps: 0, against: wall });
    m.add(sheet((u, v) => on(a0 + da * (0.07 + 0.86 * u), y0 + dy * (0.07 + 0.86 * v), 0.068), [1, 1]), over ? C.coral : C.pink, { only: "far", lumps: 0 });
  }
  const lip = Array.from({ length: 20 }, (_, i): V3 => on((i / 20) * Math.PI * 2, h, 0.02));
  for (const [only, r] of [["near", 0.12], ["far", 0.13]] as const) m.add(tube(lip, r, r, { closed: true, sides: [6, 4] }), C.tomato, { only, lumps: 0.4 });
  m.add(ball(0, h, 0, 0.84, 0.5, 0.74, [12, 7]), C.cream, { lumps: 0.7 });
  // Two coils twisted together make the handle.
  for (const k of [0, 1]) for (const [only, thick] of [["near", 0.115], ["far", 0.135]] as const)
    m.add(tube(Array.from({ length: 19 }, (_, i): V3 => { const t = i / 18, a = t * Math.PI, q = t * 15 + k * Math.PI, r = 0.09 * Math.sin(q); return [-Math.cos(a) * (0.88 + r), h - 0.1 + Math.sin(a) * (1.4 + r), Math.cos(q) * 0.09]; }), thick, thick, { sides: [6, 3] }), k ? C.pink : C.tomato, { only, lumps: 0.3 });
  const f = 0.89;
  door(m, 0.46, f, C.cobalt, {}); win(m, "front", -0.34, 0.68, f, { w: 0.68, h: 0.5, pane: C.lamp, bar: 0.085 });
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.95, 0.96, {});
  win(m, "back", 0.4, 0.95, f, {}); door(m, -0.35, f, C.plum, { side: "back", arch: false });
  m.warp = hand(3.1, { lean: [0.05, 0], seed: 345, wander: 0.08 });
  m.body = [1.35, 1.6, 1.2];
  return m;
}

function ropeRow(): Model {
  const m = new Model("building", [3000, 700], 348), w = 3.84, d = 1.5, f = d / 2, step = 0.92, doors = [0, 1, 2, 3].map((i) => -1.6 + i * step), rows = 6, t = 0.31;
  // Every turn of coil dips at a door, the more the higher it lies.
  const dip = (x: number) => 0.5 - 0.5 * Math.cos(((x - doors[0]) / step) * Math.PI * 2 + Math.PI), drop = (x: number, y: number) => y - 0.46 * dip(x) * Math.min(1, Math.max(0, (y - 0.75) / 0.8));
  const lap = (few: number, back: number): V2[] => {
    const x = w / 2, z = f, q = 0.12, front = Array.from({ length: few + 1 }, (_, i): V2 => [doors[0] - step / 4 + (i * step * 4) / few - step / 4, z]).filter(([X]) => Math.abs(X) < x - q);
    const ends = (s: number): V2[] => [[s * (x - q), s * z], [s * x, s * (z - q)], [s * x, -s * (z - q)], [s * (x - q), -s * z]], behind = Array.from({ length: back - 1 }, (_, i): V2 => [x - q - ((i + 1) / back) * 2 * (x - q), -z]);
    return [...front, ...ends(1), ...behind, ...ends(-1), front[0]];
  };
  const near = lap(24, 12), few = lap(8, 4);
  for (let k = 0; k < rows; k++) {
    const make = (p: V2[], bands: number) => sheet((u, v) => { const [x, z] = p[Math.round(u * (p.length - 1))], out = bands > 1 ? 0.055 * Math.sin(Math.PI * v) : 0.04, y = (k + v) * t; return [x + Math.sign(x) * (Math.abs(x) > w / 2 - 0.13 ? out : 0), drop(x, y), z + Math.sign(z) * out]; }, [p.length - 1, bands]);
    m.add(make(near, 2), k % 2 ? C.pink : C.coral, { only: "near", lumps: 0 }).add(make(few, 1), k % 2 ? C.pink : C.coral, { only: "far", lumps: 0 });
  }
  m.add(core({ f: (x, y, z) => Math.max(Math.abs(x) - w / 2, Math.abs(z) - f, y - drop(x, rows * t)), b: [-w / 2, -0.2, -f, w / 2, rows * t, f] }), C.coral);
  for (const [only, p] of [["near", near], ["far", few]] as const) {
    const xs = [-w / 2, ...p.slice(0, -1).filter(([, z]) => z === f).map(([x]) => x).sort((a, b) => a - b), w / 2];
    m.add(sheet((u, v) => { const x = xs[Math.round(u * (xs.length - 1))]; return [x, drop(x, rows * t), (f + 0.02) * (1 - 2 * v)]; }, [xs.length - 1, 1]), C.coral, { only, lumps: 0 });
  }
  // The last coil is the fattest. It lies along the whole terrace for a roof, and there was no reason to cut it.
  const top = Array.from({ length: 31 }, (_, i): V3 => { const x = -1.82 + (i / 30) * 3.64; return [x, 2.02 - 0.5 * dip(x), 0]; });
  m.add(deep(tube(top, 0.33, 0.33, { sides: [9, 5], every: 2 }), 2.75), C.tomato, { lumps: 0.6 });
  // The second house's door is the one that is delivered to, so it is made first.
  for (const i of [1, 0, 2, 3]) door(m, doors[i], f + 0.03, [C.cobalt, C.mustard, C.plum, C.teal][i], {});
  doors.forEach((x, i) => {
    win(m, "front", x + step / 2, 0.55, f + 0.03, { w: 0.3, h: 0.38, pane: i % 2 ? C.lamp : C.pane }); win(m, "front", x + step / 2, 1.26, f + 0.03, { w: 0.3, h: 0.38, pane: i % 3 ? C.pane : C.lamp });
    m.add(at(puck(0.12, 0.5, 0.04, [7, 4]), x + step / 2 - 0.1, 2.45, -0.2), C.cream, { lumps: 0.4 });
  });
  for (const x of [-1.14, 1.2]) win(m, "back", x, 0.95, f + 0.03, {});
  for (const x of [-0.45, 0.6]) door(m, x, f + 0.03, C.cobalt, { side: "back", arch: false });
  m.warp = hand(2.4, { seed: 348, wander: 0.07 });
  m.body = [3.7, 1.3, 1.4];
  return m;
}

function springFlats(): Model {
  const m = new Model("building", [2500, 500], 351), R = 0.84, fat = 0.235, pitch = 0.93, inner = 0.63, turns = 3.6, start = 0.8;
  m.add(lathe([[inner, -0.1], [inner, 1.8], [inner, 3.45], [inner - 0.12, 3.65]], { n: [16, 8], far: [[inner + 0.03, -0.1], [inner + 0.03, 3.55]], bottom: false }), C.pink, { lumps: 0.5 });
  // The spring starts beside the door and has gone once round by the time it gets back, high enough to walk under.
  const rise = (n: number) => fat - 0.02 + pitch * n, on = (n: number): V3 => { const a = start + n * Math.PI * 2; return [Math.sin(a) * R, rise(n), Math.cos(a) * R]; };
  const path = Array.from({ length: 53 }, (_, i) => on((i / 52) * turns)), [ex, ey, ez] = path[52];
  const loose = smooth([path[52], [ex * 1.02 + 0.3, ey + 0.28, ez * 0.9], [ex + 0.35, ey + 0.62, ez * 0.6], [ex, ey + 0.8, ez * 0.4]], 3).slice(1);
  for (const [only, more] of [["near", 0], ["far", 0.036]] as const) m.add(tube([...path, ...loose], fat, (t) => fat + more - 0.08 * Math.max(0, (t - 0.9) / 0.1), { sides: [7, 4], every: 2 }), C.tomato, { only, lumps: 0.5 });
  // The flats look out between the turns, and their floors climb with the spring.
  for (const n of [1, 2, 3]) for (const a of [-0.55, 0.3, 1.5, 3.0, -1.7]) {
    const q = ((a - start) / Math.PI / 2 + 1) % 1, y = rise(n - 1 + q) + pitch / 2 + 0.01;
    if (y > 1.1 && y < 3.3 && (a < 1 || a > 2 || n % 2)) winTurned(m, a, 0, y, inner + 0.07, 0, 0, { arch: true, w: 0.27, h: 0.3, bar: 0.06, sill: false, frame: C.cream });
  }
  door(m, 0, 0.82, C.cobalt, {});
  m.add(tube([[0, 3.55, 0], [0.02, 4.4, 0]], 0.05, 0.035, { sides: [5, 3], every: 1 }), C.ink, { lumps: 0 }).add(ball(0.02, 4.42, 0, 0.1, 0.1, 0.1, [6, 4]), C.mustard, { lumps: 0 });
  m.warp = hand(3.7, { lean: [0.1, 0], seed: 351, wander: 0.08 });
  m.body = [0.88, 3.4, 0.88];
  return m;
}

function coilHall(): Model {
  const m = new Model("building", [3000, 700], 354), k = 0.82, rs = [1.4, 1.4, 1.36, 1.27, 1.12, 0.91, 0.62, 0.3], t = 0.36, hues = [C.tomato, C.coral, C.pink];
  rs.forEach((R, i) => m.add(at(deep(lathe([[R - 0.17, -0.2], [R - 0.03, -0.12], [R, 0], [R - 0.03, 0.12], [R - 0.17, 0.2]], { n: [20, 9], far: [[R - 0.05, -0.2], [R + 0.03, 0], [R - 0.05, 0.2]], ...(!i && { bottom: false as const }) }), k), 0, 0.17 + i * t, 0), hues[i % 3], { lumps: 0.7 }));
  const y0 = 0.17 + 7 * t;
  // The flag is on a wire at the top, and it flies as stiffly as clay can.
  m.add(tube([[0, y0, 0], [0, y0 + 1.0, 0]], 0.055, 0.045, { sides: [5, 3], every: 1 }), C.ink, { lumps: 0 }).add(ball(0, y0 + 1.03, 0, 0.09, 0.09, 0.09, [6, 4]), C.mustard, { lumps: 0 });
  const wave = (x: number) => 0.09 * Math.sin(x * 8);
  for (const [c, a, b] of [[C.cobalt, 0.34, 0], [C.cream, 0, -0.3]] as const) m.add(nudged(facing(loft(outline([[0.02, y0 + 0.6 + b], [0.45, y0 + 0.6 + b], [0.88, y0 + 0.6 + b], [0.88, y0 + 0.6 + a], [0.45, y0 + 0.6 + a], [0.02, y0 + 0.6 + a]], 0.01), [[0, -0.04], [0, 0.04]])), (x, y, z) => [x, y + wave(x) * 0.6, z + wave(x)]), c, { lumps: 0 });
  const f = 1.4 * k;
  door(m, 0, f, C.cobalt, { w: 0.5, h: 0.84, frame: C.butter });
  m.add(tube([[-0.42, 0, f + 0.06], [-0.42, 0.62, f + 0.05], ...[0.75, 0.5, 0.25].map((q): V3 => [Math.cos(q * Math.PI) * 0.42, 0.65 + Math.sin(q * Math.PI) * 0.42, f + 0.02]), [0.42, 0.62, f + 0.05], [0.42, 0, f + 0.06]], 0.115, 0.115, { sides: [7, 4], every: 1 }), C.cream, { lumps: 0.3 });
  for (const [y, R, as] of [[0.62, 1.41, [-0.72, 0.72, 1.57, -1.57, 2.5]], [1.44, 1.27, [-0.95, -0.32, 0.32, 0.95, Math.PI]]] as const) for (const a of as)
    winTurned(m, a, 0, y, R / Math.hypot(Math.sin(a), Math.cos(a) / k), 0, 0, { arch: true, w: 0.32, h: 0.44, frame: C.butter, sill: false });
  door(m, 0, f, C.plum, { side: "back", arch: false });
  m.warp = hand(3.2, { seed: 354, wander: 0.08 });
  m.body = [1.6, 1.4, 1.35];
  return m;
}

export const buildings: Record<string, () => Model> = { earHouse, dentGrocer, thumbTower, pinchSchool, greenHouse, basketShop, ropeRow, springFlats, coilHall };
