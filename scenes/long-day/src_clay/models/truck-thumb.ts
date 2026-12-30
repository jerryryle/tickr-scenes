import { ShapeUtils, Vector2 } from "three";
import { noise, type Field, type V2, type V3 } from "../tool/field";
import { melted } from "../tool/melt";
import { Model } from "../tool/model";
import { at, ball, blend, block, carve, lathe, melt, tube, turnZ, type Shape, type Skin } from "../tool/shapes";
import { ngon, patch } from "./goods";
import { C } from "./palette";

// Kneadham's trucks, each made from a few lumps of plasticine: an egg for a cab, a block for a box, a band round its foot,
// a sausage for a bumper and four discs. Everything here is in metres, z forward from the rear axle (the trailer's from its kingpin),
// and is taken to the model's unit of 5 m at the end. The scene tells the lamps apart by colour: tomato is a tail lamp,
// orange the turn signal of its side, and any other glow a headlamp.
const PAINT = C.mustard, BOX = C.cream, BAND = C.tomato, DARK = C.ink, TRIM = C.butter;
const near = { only: "near" } as const, far = { only: "far" } as const, flat = { lumps: 0 }, lit = { glow: true, lumps: 0 };
type Solid = Pick<Shape, "f" | "b">;

const metres = (budget: V2, seed: number, [ox, oy, oz]: V3 = [0, 0, 0]): Model => {
  const m = new Model("vehicle", budget, seed, 1.5, null);
  m.warp = (x, y, z) => [(x - ox) / 5, (y - oy) / 5, (z - oz) / 5];
  return m;
};
/** A rounded block between two corners. */
const lump = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number): Solid => {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2 - r, (y1 - y0) / 2 - r, (z1 - z0) / 2 - r];
  const f: Field = (x, y, z) => { const a = Math.abs(x - c[0]) - h[0], b = Math.abs(y - c[1]) - h[1], d = Math.abs(z - c[2]) - h[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(0, Math.max(a, b, d)) - r; };
  return { f, b: [x0, y0, z0, x1, y1, z1] };
};
/** The same from one side of the truck to the other. */
const across = (x: number, y0: number, z0: number, y1: number, z1: number, r: number): Solid => lump(-x, y0, z0, x, y1, z1, r);
/** An egg with full cheeks: the higher `n`, the nearer it is to a block, and `nz` is the same along z. Above y `slim` it draws in by `lean` a metre. */
function egg([cy, cz]: V2, [a, b, c]: V3, n: number, slim = 9, lean = 0, nz = n): Solid {
  const e = [n, n, nz], f: Field = (x, y, z) => {
    const k = [x / (a - lean * Math.max(0, y - slim)), (y - cy) / b, (z - cz) / c].map(Math.abs), sum = k.reduce((d, v, i) => d + v ** e[i], 0), r = sum ** (1 / n);
    if (r < 0.2) return -0.8 * Math.min(a, b, c);
    return (r - 1) / Math.hypot(...k.map((v, i) => ((r / sum) * (e[i] / n) * v ** (e[i] - 1)) / [a, b, c][i]));
  };
  return { f, b: [-a, cy - b, cz - c, a, cy + b, cz + c] };
}
/** A round hole across both sides of the truck, outside x0. */
const well = (y: number, z: number, r: number, x0: number): Solid => ({ f: (X, Y, Z) => Math.max(Math.hypot(Y - y, Z - z) - r, x0 - Math.abs(X)), b: [-3, y - r, z - r, 3, y + r, z + r] });

// ------------------------------------------------------------------------------------------------------------------
// The cab, and the door that is cut out of it.

/**
 * `solid` is the cab with its door shut. `door` is the part of it that swings, `hinge` the origin of
 * its model, `front` how far its clay reaches at a place and `side` how far out.
 */
interface Cab { solid: Solid; door: { z: V2; y: V2; x: number }; hinge: V3; front: (x: number, y: number) => number; side: (y: number, z: number) => number; wide: number; tris: V2; cells: number }
interface Lumps { head: Solid; nose: Solid; back: number; base: number; floor: number; screen: { x: number; y: V2; z: number }; window: { y: V2; z: V2 }; room: V2; well: V3; door: Cab["door"]; hinge: V3; wide: number; tris: V2 }
const out = (f: (t: number) => number, a: number, b: number): number => { for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; } return a; };
function sculpt(l: Lumps): Cab {
  const lump0 = blend(0.3, l.head, l.nose), clay: Solid = { b: lump0.b, f: (x, y, z) => lump0.f(x, y, z) + 0.011 * noise(x * 1.7, y * 1.7, z * 1.7, 71) };
  const [wy, wz, wr] = l.well, s = l.screen, w = l.window;
  const solid = carve(0.06, carve(0.16, clay, across(s.x, s.y[0], s.z, s.y[1], 9, 0.22), across(3, w.y[0], w.z[0], w.y[1], w.z[1], 0.22)),
    { b: clay.b, f: (x, y, z) => Math.max(l.head.f(x, y, z) + 0.15, l.floor - y, l.room[0] - z, z - l.room[1]) },
    across(3, -1, -3, l.base, 10, 0.02), across(3, -1, -3, 9, l.back, 0.02), well(wy, wz, wr, l.wide * 0.48));
  return { solid, door: l.door, hinge: l.hinge, wide: l.wide, tris: l.tris, cells: 150, front: (x, y) => out((z) => clay.f(x, y, z), wz, 10), side: (y, z) => out((x) => clay.f(x, y, z), 0.3, 2) };
}
const CAB26 = sculpt({
  head: egg([1.76, 6.15], [1.25, 1.56, 1.38], 3.1, 1.9, 0.09, 5), nose: egg([1.2, 7.3], [1.2, 0.8, 1.0], 2.7), back: 5.43, base: 0.62, floor: 1.16, wide: 1.25, tris: [3500, 770],
  screen: { x: 0.8, y: [2.04, 2.76], z: 6.95 }, window: { y: [2.04, 2.66], z: [6.16, 6.86] }, room: [5.58, 7.12], well: [0.5, 6.6, 0.57], door: { z: [6.03, 7.12], y: [1.05, 2.8], x: 1.0 }, hinge: [1.2, 0, 7.18],
});
const CAB16 = sculpt({
  head: egg([1.6, 3.9], [1.155, 1.45, 1.28], 3.6, 1.8, 0.08, 6.5), nose: egg([1.02, 4.6], [1.1, 0.6, 0.62], 2.7), back: 3.33, base: 0.52, floor: 1.06, wide: 1.13, tris: [3100, 620],
  screen: { x: 0.74, y: [1.86, 2.54], z: 4.75 }, window: { y: [1.86, 2.46], z: [4.13, 4.74] }, room: [3.45, 4.92], well: [0.42, 4.0, 0.48], door: { z: [4.03, 4.94], y: [0.95, 2.6], x: 0.92 }, hinge: [1.05, 0, 5.03],
});
const CABT = sculpt({
  head: egg([1.86, 3.42], [1.25, 1.56, 1.46], 3.1, 2, 0.09, 5.4), nose: egg([1.28, 4.45], [1.2, 0.82, 1.85], 2.7), back: 2.6, base: 0.66, floor: 1.26, wide: 1.25, tris: [3500, 610],
  screen: { x: 0.8, y: [2.14, 2.86], z: 4.3 }, window: { y: [2.14, 2.76], z: [3.51, 4.21] }, room: [2.75, 4.47], well: [0.5, 4.9, 0.57], door: { z: [3.38, 4.47], y: [1.15, 2.9], x: 1.0 }, hinge: [1.22, 0, 4.53],
});

type Tri = { p: V3[]; cap: number };
type Plane = { n: V3; c: number };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], key = (p: V3) => p.map((v) => Math.round(v * 1e5)).join();
/** The part of a triangle in front of a plane and the part behind it, each as triangles. */
function split(t: Tri, { n, c }: Plane): [Tri[], Tri[]] {
  const d = t.p.map((p) => { const v = dot(n, p) - c; return Math.abs(v) < 1e-7 ? 0 : v; });
  if (d.every((v) => v >= 0)) return [[t], []];
  if (d.every((v) => v <= 0)) return [[], [t]];
  const a: V3[] = [], b: V3[] = [];
  t.p.forEach((p, i) => {
    const j = (i + 1) % 3, q = t.p[j];
    if (d[i] >= 0) a.push(p);
    if (d[i] <= 0) b.push(p);
    if (d[i] * d[j] < 0) {   // (taken from the same end of the edge by both the triangles that share it)
      const [u, v, e, g] = key(p) < key(q) ? [p, q, d[i], d[j]] : [q, p, d[j], d[i]], k = e / (e - g), m = u.map((w, r) => w + (v[r] - w) * k) as V3;
      a.push(m); b.push(m);
    }
  });
  const fan = (g: V3[]): Tri[] => g.slice(2).map((_, i) => ({ p: [g[0], g[i + 1], g[i + 2]], cap: t.cap }));
  return [fan(a), fan(b)];
}
/** Closes the open edge that a plane has left. */
function lid(tris: Tri[], { n, c }: Plane, cap: number): Tri[] {
  const next = new Map<string, V3[]>(), at = new Map<string, V3>(), on = (p: V3) => Math.abs(dot(n, p) - c) < 1e-6;
  for (const { p } of tris) for (let i = 0; i < 3; i++) {
    const a = p[(i + 1) % 3], b = p[i], A = key(a), B = key(b);
    if (!on(a) || !on(b) || A === B) continue;
    const back = next.get(B), k = back?.findIndex((q) => key(q) === A) ?? -1;
    if (k >= 0) back!.splice(k, 1); else { at.set(A, a); next.set(A, [...(next.get(A) ?? []), b]); }
  }
  const u: V3 = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], w: V3 = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];   // (u, w and -n are right-handed)
  const flatten = (p: V3) => new Vector2(dot(p, u), dot(p, w)), loops: V3[][] = [];
  for (const [A, ends] of next) while (ends.length) {
    const loop = [at.get(A)!]; let q = ends.pop()!;
    while (key(q) !== A) { loop.push(q); const e = next.get(key(q)); if (!e?.length) break; q = e.pop()!; }
    if (loop.length > 2) loops.push(loop);
  }
  const size = loops.map((l) => ShapeUtils.area(l.map(flatten))), sign = Math.sign(size.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0));
  const inside = (p: Vector2, l: Vector2[]) => l.reduce((h, a, i) => { const b = l[(i + 1) % l.length]; return a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) ? !h : h; }, false);
  return loops.flatMap((l, i) => {
    if (size[i] * sign <= 1e-7) return [];
    const holes = loops.filter((h, j) => size[j] * sign < -1e-7 && inside(flatten(h[0]), l.map(flatten))), all = [l, ...holes].flat();
    return ShapeUtils.triangulateShape(l.map(flatten), holes.map((h) => h.map(flatten))).map((f): Tri => {
      const p = f.map((k) => all[k]), [a, b, d] = p.map(flatten);
      return { cap, p: ((b.x - a.x) * (d.y - a.y) - (d.x - a.x) * (b.y - a.y)) > 0 ? p : [p[0], p[2], p[1]] };
    });
  });
}
const skinOf = (tris: Tri[]): Skin => {
  const seen = new Map<string, number>(), pos: number[] = [];
  const idx = tris.filter(({ p }) => new Set(p.map(key)).size === 3).flatMap(({ p, cap }) => p.map((q) => { const k = `${cap}/${key(q)}`; let i = seen.get(k); if (i === undefined) { seen.set(k, i = pos.length / 3); pos.push(...q); } return i; }));
  return { pos, idx };
};
/**
 * The cab and its door are one sculpted skin parted by flat cuts, so that the seam between them is straight and shut:
 * both have the same corners along it.
 */
const parted = new Map<string, { cab: Skin; door: Skin }>();
function parts(c: Cab, few: boolean): { cab: Skin; door: Skin } {
  const name = `${c.hinge}/${few}`, had = parted.get(name); if (had) return had;
  const { pos, idx } = melted(c.solid.f, c.solid.b, c.tris[few ? 1 : 0], c.cells), { z, y, x } = c.door, near = few ? 0.05 : 0.025;
  // (A corner that is all but on a cut is moved on to it, which leaves no slivers.)
  for (let i = 0; i < pos.length; i += 3) if (pos[i] > 0.6 && pos[i + 1] > y[0] - near && pos[i + 1] < y[1] + near && pos[i + 2] > z[0] - near && pos[i + 2] < z[1] + near)
    for (const [k, v] of [[1, y[0]], [1, y[1]], [2, z[0]], [2, z[1]]]) if (Math.abs(pos[i + k] - v) < near) pos[i + k] = v;
  const l = Math.hypot(1, 0.17), cuts: Plane[] = [{ n: [0, 0, 1], c: z[0] }, { n: [0, 0, -1], c: -z[1] }, { n: [0, 1, 0], c: y[0] }, { n: [0, -1, 0], c: -y[1] }, { n: [1 / l, 0.17 / l, 0], c: (x + 0.17 * y[0]) / l }];
  const whole = Array.from({ length: idx.length / 3 }, (_, i): Tri => ({ cap: -1, p: [0, 1, 2].map((k) => [0, 1, 2].map((q) => pos[idx[i * 3 + k] * 3 + q]) as V3) }));
  let door = whole;
  cuts.forEach((q, i) => { door = door.flatMap((t) => split(t, q)[0]); door = [...door, ...lid(door, q, i)]; });
  const cab = whole.flatMap((t) => { let rest = [t]; const off: Tri[] = []; for (const q of cuts) { const both = rest.map((r) => split(r, q)); rest = both.flatMap((b) => b[0]); off.push(...both.flatMap((b) => b[1])); } return rest.length ? off : [t]; });
  const jamb = door.filter((t) => t.cap >= 0).map(({ p, cap }): Tri => ({ cap, p: [p[0], p[2], p[1]] })), made = { cab: skinOf([...cab, ...jamb]), door: skinOf(door) };
  parted.set(name, made);
  return made;
}
const leaf = ({ door: { z, y, x } }: Cab): Solid => ({ b: [x - 0.35, y[0], z[0], 2, y[1], z[1]], f: (X, Y, Z) => Math.max(z[0] - Z, Z - z[1], y[0] - Y, Y - y[1], x - 0.17 * (Y - y[0]) - X) });

function cab(m: Model, c: Cab): void {
  const way = leaf(c);
  m.add({ b: c.solid.b, f: (x, y, z) => Math.max(c.solid.f(x, y, z), -way.f(x, y, z)), skin: (few) => parts(c, few).cab }, PAINT, flat);
  // The bumper is one rolled sausage, fattest in its middle.
  const k = c.wide / 1.25, small = c === CAB16, low = small ? 0.62 : c === CABT ? 0.74 : 0.69, z = c.front(0, low + 0.4) + (small ? -0.05 : 0.08), d = small ? 0.6 : 1, half: V2[] = [[small ? 1.17 : 1.12, small ? 0.5 : 0.6], [0.95, 0.24], [0.5, 0.06]];
  m.add(tube([...half.map(([x, b]): V3 => [-x * k, low + b * 0.04, z - b * d]), [0, low, z], ...half.map(([x, b]): V3 => [x * k, low + b * 0.04, z - b * d]).reverse()], 0.17, (t) => k * k * (0.15 + 0.04 * Math.sin(Math.PI * t)), { sides: [7, 4], every: 2 }), BOX, { lumps: 0.3 });
  const y = low + (small ? 0.5 : 0.61), hinge = c.door.z[1] + 0.09, high = small ? 2.47 : c === CABT ? 2.56 : 2.48;
  for (const s of [-1, 1]) {
    m.add(ball(s * 0.72 * k, y, c.front(0.72 * k, y) - 0.02, 0.17 * k, 0.17 * k, 0.1, [10, 5]), C.lamp, lit);
    m.add(ball(s * 1.03 * k, y, c.front(1.03 * k, y) - 0.01, 0.09, 0.1, 0.09, [7, 4]), C.orange, lit);
    // A flat pebble on a peg is a mirror.
    const x = c.side(high - 0.04, hinge);
    m.add(tube([[s * (x - 0.08), high - 0.05, hinge], [s * 1.3 * k, high - 0.02, hinge + 0.05]], 0.05, 0.05, { sides: [5, 3] }), DARK, { ...near, lumps: 0 });
    m.add(ball(s * 1.36 * k, high, hinge + 0.05, 0.13, 0.24, 0.07, [10, 5]), DARK, flat);
  }
  // Four pokes of a stick are the grille.
  for (const x of [-0.27, -0.09, 0.09, 0.27].map((v) => v * k)) m.add(tube([[x, y - 0.14, c.front(x, y - 0.14)], [x, y + 0.14, c.front(x, y + 0.14)]], 0.045, 0.045, { sides: [5, 3], every: 1 }), DARK, { ...near, lumps: 0 });
}
function door(c: Cab, budget: V2, seed: number): Model {
  const m = metres(budget, seed, c.hinge), way = leaf(c);
  m.add({ b: way.b, f: (x, y, z) => Math.max(c.solid.f(x, y, z), way.f(x, y, z)), skin: (few) => parts(c, few).door }, PAINT, flat);
  const h = c.door.y[0] + 0.75, z = c.door.z[0] + 0.2;
  return m.add(ball(c.side(h, z), h, z, 0.05, 0.05, 0.11, [6, 4]), DARK, { ...near, lumps: 0 });
}

// ------------------------------------------------------------------------------------------------------------------
// The box. It is a shell with its back open; the scene draws what is inside.

interface Block { back: number; front: number; foot: number; w: number; top: number; r: number; door: V2; room: V2; dents: V3[] }
// (The box that the scene draws inside each stands 1 cm or more within its walls.)
const BOX26: Block = { back: -2.6, front: 5.39, foot: 1.15, w: 1.28, top: 4.17, r: 0.52, door: [1.05, 3.57], room: [1.235, 3.662], dents: [[-1, -1.5, 0.1], [-1, 0.75, 0.12], [-1, 3.3, 0.1], [1, -0.7, 0.12], [1, 1.6, 0.09], [1, 3.9, 0.11]] };
const BOX16: Block = { back: -1.7, front: 3.29, foot: 0.85, w: 1.16, top: 3.55, r: 0.47, door: [0.95, 2.97], room: [1.115, 3.06], dents: [[-1, -0.7, 0.1], [-1, 1.5, 0.11], [1, 0.3, 0.11], [1, 2.2, 0.09]] };
const BOXT: Block = { back: -12, front: 1.29, foot: 1.22, w: 1.31, top: 4.32, r: 0.41, door: [1.27, 3.83], room: [1.29, 3.9], dents: [[-1, -10.4, 0.1], [-1, -7.3, 0.11], [-1, -4.4, 0.09], [-1, -1.2, 0.11], [1, -9.2, 0.11], [1, -6.1, 0.09], [1, -3.2, 0.11], [1, 0.1, 0.09]] };
const FINE = [0, 0.3, 0.6, 0.7, 0.8, 0.9, 1], ROUGH = [0, 0.6, 0.8, 1];
/** Each point of a row, from the left foot over the roof to the right foot: how far up its side it is, and which side. Side 0 is the ridge. */
const round = (half: number[]): V2[] => [...half.map((v): V2 => [v, -1]), [1, 0], ...half.map((v): V2 => [v, 1]).reverse()];
const fine = round(FINE), rough = round(ROUGH);
/** An upright arch w to each side and h high with its shoulders rounded by r. At `v` 0.6 its wall ends and at 1 its shoulder does; `s` is its side. */
function archway(v: number, s: number, w: number, h: number, r: number, foot: number): V2 {
  if (v <= 0.6) return [s * w, foot + (h - r - foot) * (v / 0.6)];
  const a = ((v - 0.6) / 0.4) * Math.PI / 2;
  return [s * (w - r + Math.cos(a) * r), h - r + Math.sin(a) * r];
}
const laid = (rows: V3[][]): Skin => {
  const n = rows[0].length, idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const p = i * n + j, q = p + n; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  return { pos: rows.flat(2), idx };
};
/** How far the block's front edges are rounded: its corners little, for the box inside fills them, and its roof more. */
const END = 0.1, BROW = 0.28;
/** A block with rounded shoulders and ends, and broad shallow thumb dents along its two top edges. */
function shell(b: Block): Shape {
  const lip = b.w - b.door[0];
  const skin = (few: boolean): Skin => {
    const vs = few ? rough : fine, foot = (z: number): V3[] => vs.map(([v, s]) => [s * (1.02 - v) * 0.02, b.foot, z]);
    const ring = (z: number, inset = 0): V3[] => vs.map(([v, s]) => {
      const brow = Math.max(inset, BROW * (1 - Math.sqrt(1 - Math.min(1, Math.max(0, (z - b.front) / BROW + 1)) ** 2)));
      if (!s) return [0, b.top - brow + 0.05 * (1 - brow / b.r), z];
      let [x, y] = archway(v, s, b.w - inset, b.top - brow, b.r - inset * 0.6, b.foot);
      if (!few) for (const [side, at, deep] of b.dents) if (side === s) { const k = deep * Math.exp(-(((v - 0.82) / 0.17) ** 2) - ((z - at) / 0.4) ** 2); x -= s * k * 0.75; y -= k; }
      return [x, y, z];
    });
    const jamb = ([w, h]: V2, z: number): V3[] => vs.map(([v, s]) => (s ? [...archway(v, s, w, h, 0.05, b.foot), z] : [0, h, z]));
    const n = Math.round((b.front - b.back) / 0.43), from = b.front - BROW, to = b.back + lip, quarter = (ts: number[], go: (c: number, s: number) => V3[]) => ts.map((t) => go(Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)));
    const rows = [foot(b.front), ...quarter(few ? [0, 1] : [0, 0.5, 1], (c, s) => ring(b.front - END * (1 - c), END * (1 - s))), ring(from),
      ...(few ? [] : Array.from({ length: n - 1 }, (_, i) => ring(from + ((to - from) * (i + 1)) / n))),
      ...quarter(few ? [0, 0.6] : [0, 0.4, 0.75], (c, s) => ring(b.back + lip * (1 - s), lip * (1 - c))),
      jamb(b.door, b.back), jamb(b.door, b.back + 0.2), jamb(b.room, b.back + 0.21), jamb(b.room, b.front - 0.12), foot(b.front - 0.12)];
    return laid(rows);
  };
  const solid = across(b.w, b.foot - 0.4, b.back, b.top, b.front, b.r * 0.8), room = across(b.room[0], 0, b.back - 1, b.room[1], b.front - 0.12, 0.02);
  return { skin, b: [-b.w - 0.03, b.foot, b.back - 0.03, b.w + 0.03, b.top + 0.08, b.front + 0.03], f: (x, y, z) => {
    let d = solid.f(x, y, z);
    for (const [side, at, deep] of b.dents) if (side * x > 0) d += deep * 1.25 * Math.exp(-(((Math.abs(x) - b.w + 0.2) / 0.4) ** 2) - ((y - b.top + 0.16) / 0.4) ** 2 - ((z - at) / 0.42) ** 2);   // (so that a thumb mark is not shaded as a hole)
    return Math.max(d, -room.f(x, y, z), b.foot - y);
  } };
}
/** The band round the foot of the block, from one jamb round its front to the other, y0 to y1. */
function band(b: Block, y0: number, y1: number, fat: number): Shape {
  const skin = (few: boolean): Skin => {
    const r = END, q = b.w - b.door[0] - 0.03, arc = (few ? [0, 1] : [0, 0.33, 0.67, 1]).map((t) => (t * Math.PI) / 2), w = b.w, side: [V2, V2][] = [
      ...arc.map((a): [V2, V2] => [[-w + q - Math.sin(a) * q, b.back + q - Math.cos(a) * q], [-Math.sin(a), -Math.cos(a)]]),
      ...(few ? [] : [0.2, 0.4, 0.6, 0.8]).map((t): [V2, V2] => [[-w, b.back + q + (b.front - r - b.back - q) * t], [-1, 0]]),
      ...arc.map((a): [V2, V2] => [[-w + r - Math.cos(a) * r, b.front - r + Math.sin(a) * r], [-Math.cos(a), Math.sin(a)]])];
    const path = [...side, ...side.map(([[x, z], [n, k]]): [V2, V2] => [[-x, z], [-n, k]]).reverse()];
    const cut: V2[] = few ? [[-0.09, y0], [fat, y0], [fat, y1], [-0.01, y1]] : [[-0.09, y0], [fat * 0.3, y0], [fat, y0 + 0.06], [fat, y1 - 0.09], [fat * 0.6, y1 - 0.02], [-0.02, y1]];
    const s = laid(path.map(([[x, z], [n, k]]) => cut.map(([o, y]): V3 => { const h = k < 0 ? Math.max(o, -q * 0.9) : o; return [x + n * h, y, z + k * h]; }))), c = cut.length, last = (path.length - 1) * c;
    s.idx = s.idx.map((_, i) => s.idx[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]);
    for (let j = 1; j < c - 1; j++) s.idx.push(0, j, j + 1, last, last + j + 1, last + j);
    return s;
  };
  const f = across(b.w + fat, y0 - 0.5, b.back - fat, y1 + 0.5, b.front + fat, 0.3), hole = across(b.w - 0.1, 0, b.back - 1, 9, b.front - 0.1, 0.2);
  return { skin, b: [-b.w - fat, y0, b.back - fat, b.w + fat, y1, b.front + fat], f: (x, y, z) => Math.max(f.f(x, y, z), -hole.f(x, y, z), y0 - y, y - y1) };
}
function box(m: Model, b: Block, fat = 0.014): void {
  m.add(shell(b), BOX, flat);
  m.add(band(b, b.foot - 0.05, b.foot + 0.47, fat), BAND, flat);
  const mid = (b.back + b.front) / 2, l = (b.front - b.back) / 2, x = b.w, r = b.room[0] + 0.008;
  m.add(patch([0, b.foot - 0.01, mid], [0, -1, 0], [[x, l - 0.08], [x - 0.08, l], [0.08 - x, l], [-x, l - 0.08], [-x, 0.21 - l], [x, 0.21 - l]]), DARK, flat);
  m.add(patch([0, b.foot + 0.003, mid], [0, 1, 0], [[r, l - 0.02], [-r, l - 0.02], [-r, -l], [r, -l]]), C.biscuit, flat);
}
/** The dark lump that the box and the cab stand on, from z0 to z1 with its top at y. */
const spine = (m: Model, y: number, z0: number, z1: number, tall = 0.5): Model => m.add(block(0, y - tall / 2, (z0 + z1) / 2, 1.24, tall, z1 - z0, 0.08), DARK, flat);
/** A dark board across the back of a truck, x to each side with its top at y, and the lamps in it. */
function tail(m: Model, x: number, y: number, z: number, tall = 0.415): Model {
  const h = y - tall / 2, k = Math.min(1, tall / 0.4);
  m.add(block(0, h, z + 0.12, x * 2, tall, 0.24, 0.06), DARK, flat);
  for (const s of [-1, 1]) {
    m.add(ball(s * (x - 0.21), h, z + 0.02, 0.12 * k, 0.12 * k, 0.07, [8, 4]), C.tomato, lit);
    m.add(ball(s * (x - 0.47), h, z + 0.02, 0.09 * k, 0.09 * k, 0.06, [6, 4]), C.orange, lit);
  }
  return m;
}

// ------------------------------------------------------------------------------------------------------------------
// The wheels.

/** A fat disc with a ball pressed into its middle, and holes poked round the ball that turn with it. */
function wheel(m: Model): void {
  const w = 0.2, r = 0.5;
  m.add(turnZ(lathe([[r - 0.13, -w], [r - 0.03, -w + 0.05], [r, -0.07], [r, 0.07], [r - 0.03, w - 0.05], [r - 0.13, w]], { n: [16, 8], far: [[r, -w], [r, w]] }), Math.PI / 2), DARK, flat);
  for (const s of [-1, 1]) {
    m.add(at(turnZ(lathe([[0.3, 0], [0.27, 0.035], [0.13, 0.055]], { n: [12, 6], bottom: false, far: [[0.3, 0], [0.27, 0.04]] }), -s * Math.PI / 2), s * (w - 0.01), 0, 0), TRIM, flat);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; m.add(patch([s * (w + 0.044), Math.cos(a) * 0.17, Math.sin(a) * 0.17], [s, 0, 0], ngon(6, 0.06)), DARK, { ...near, ...flat }); }
    m.add(patch([s * (w + 0.045), 0.16, 0], [s, 0, 0], ngon(4, 0.1)), DARK, { ...far, ...flat });
  }
}

// ------------------------------------------------------------------------------------------------------------------
// The trucks.

/** The cold truck's back is kept clear under its sill for the lift gate. */
function box26(cold = false): Model {
  const m = metres(cold ? [6000, 1500] : [5600, 1400], 710);
  cab(m, CAB26); box(m, BOX26); spine(m, 1.13, -1.95, 5.75);
  if (!cold) return tail(m, 1.17, 1.147, -2.6);
  // The cold-maker is one frosty lump with a grille poked in it.
  m.add(melt(across(0.84, 3.2, 5.3, 4.0, 6.02, 0.24), [300, 60], 28), C.sky, { lumps: 0.5 });
  for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) m.add(tube([[x, 3.5, 6.01], [x, 3.8, 6.01]], 0.05, 0.05, { sides: [5, 3], every: 1 }), DARK, { ...near, ...flat });
  spine(m, 0.86, -2.45, -1.9, 0.28);
  return tail(m, 1.17, 0.87, -2.6, 0.32);
}
/** The bed is one flat slab with grooves pressed across it, a band round its edge and a cream plaque on each side for the name. */
function flatbed(): Model {
  const m = metres([5200, 1350], 713), top = 1.3, z0 = -2.6, z1 = 5.2, mid = (z0 + z1) / 2;
  cab(m, CAB26); spine(m, 1.1, -1.95, 5.75); tail(m, 1.17, 1.1, -2.6, 0.38);
  m.add(block(0, top - 0.1, mid, 2.54, 0.2, z1 - z0, 0.04), C.biscuit, flat);
  for (let i = 1; i < 10; i++) m.add(patch([0, top + 0.004, z0 + ((z1 - z0) * i) / 10], [0, 1, 0], [[1.2, 0.03], [-1.2, 0.03], [-1.2, -0.03], [1.2, -0.03]]), C.bread, flat);
  for (const s of [-1, 1]) {
    m.add(block(s * 1.24, 1.16, mid, 0.1, 0.24, z1 - z0 + 0.04, 0.04), BAND, flat);
    m.add(block(s * 1.23, 0.88, 2.4, 0.13, 0.82, 2.5, 0.045), BOX, flat);
  }
  // Three rolls behind the cab hold the load.
  for (const [i, y] of [1.5, 1.8, 2.1].entries()) m.add(tube([[-1.02, y, 5.27], [0, y + 0.02, 5.27], [1.02, y, 5.27]], 0.155, 0.155, { sides: [8, 4], every: 1 }), i === 1 ? BAND : BOX, { lumps: 0.2 });
  return m;
}
function box16(): Model {
  const m = metres([4800, 1200], 714);
  cab(m, CAB16); box(m, BOX16); spine(m, 0.83, -1.2, 3.6, 0.36);
  return tail(m, 1.07, 0.847, -1.7, 0.37);
}
/** Its back is low, for the trailer to turn over: nothing behind the stacks is higher than y 1.12. */
function tractor(): Model {
  const m = metres([4600, 1150], 715);
  cab(m, CABT); spine(m, 1.02, -1.55, 2.95, 0.42); tail(m, 1.0, 1.02, -1.7, 0.36);
  m.add(at(lathe([[0.52, 1.0], [0.55, 1.04], [0.52, 1.11]], { n: [14, 8], bottom: false }), 0, 0, 0.25), TRIM, flat);
  for (const s of [-1, 1]) {
    // A flat strip over the wheels is its band, a sausage beside the cab's foot is its tank and a roll of clay is its stack.
    m.add(block(s * 0.98, 1.065, 0, 0.6, 0.09, 2.5, 0.035), BAND, flat);
    m.add(tube([1.45, 1.55, 2.0, 2.45, 2.55].map((z): V3 => [s * 0.98, 0.76, z]), 0.25, (t) => 0.25 - 0.09 * (2 * t - 1) ** 8, { sides: [10, 5], every: 2 }), BOX, { lumps: 0.3 });
    m.add(tube([[s * 1.0, 0.95, 2.46], [s * 1.0, 2.4, 2.46], [s * 1.0, 4.02, 2.46]], 0.12, (t) => 0.125 - 0.015 * t, { sides: [8, 4], every: 2 }), TRIM, { lumps: 0.3 });
  }
  return m;
}
/** Its foot is kept narrow and plain at the back, where its doors swing round against its sides. */
function trailer(): Model {
  const m = metres([4100, 900], 716);
  box(m, BOXT, 0.03); spine(m, 1.2, -11.8, -2.32, 0.42);
  // (Its walls are too thin at the back for the band to be closed under them, so a crumb of clay closes each corner.)
  for (const q of [-1, 1]) m.add(block(q * 1.298, 1.195, -11.92, 0.07, 0.064, 0.17, 0.012), BAND, flat);
  return tail(m, 1.28, 1.2, -12);
}

/** A plank from z0 to z1 with its top at y 0 and rows of holes poked in it for grip, and a roll along each side if it has `lips`. */
function plank(seed: number, x: number, thick: number, z0: number, z1: number, rows: number, across: number, lips: boolean): Model {
  const m = metres([300, 80], seed), long = z1 - z0, step = long / rows;
  m.add(block(0, -thick / 2, (z0 + z1) / 2, x * 2, thick, long, 0.015), C.biscuit, flat);
  for (let i = 0; i < rows; i++) for (let k = 0; k < across; k++) m.add(patch([((k + 0.5 + (i % 2 ? 0.2 : -0.2)) / across - 0.5) * 1.6 * x, 0.008, z0 + step * (i + 0.5)], [0, 1, 0], ngon(5, 0.045)), C.brown, { ...near, ...flat });
  for (let i = 0; i < 5; i++) m.add(patch([0, 0.012, z0 + (long * (i + 0.5)) / 5], [0, 1, 0], [[x * 0.7, 0.04], [-x * 0.7, 0.04], [-x * 0.7, -0.04], [x * 0.7, -0.04]]), C.bread, { ...far, ...flat });
  if (lips) for (const s of [-1, 1]) m.add(tube([[s * (x - 0.035), 0.03, z0 + 0.04], [s * (x - 0.035), 0.03, z1 - 0.04]], 0.035, 0.035, { sides: [6, 3], every: 1 }), BAND, flat);
  return m;
}

export const buildings: Record<string, () => Model> = {
  thumb26: () => box26(), "thumb26.door": () => door(CAB26, [850, 300], 711), thumbReefer: () => box26(true), thumbFlat: flatbed,
  thumb16: box16, "thumb16.door": () => door(CAB16, [850, 300], 717),
  thumbTractor: tractor, "thumbTractor.door": () => door(CABT, [850, 300], 718), thumbTrailer: trailer,
  "thumb.wheel": () => { const m = metres([450, 80], 712); wheel(m); return m; },
  "thumb.ramp3": () => plank(719, 0.45, 0.05, -3, 0, 9, 3, true), "thumb.ramp36": () => plank(720, 0.45, 0.05, -3.6, 0, 11, 3, true), "thumb.gate": () => plank(721, 1.12, 0.085, -1.825, -0.005, 6, 6, false),
};
