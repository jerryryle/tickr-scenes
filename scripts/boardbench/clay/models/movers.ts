import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, block, dry, facing, lathe, loft, melt, outline, rect, sheet, slab, tube, turnX, turnY, turnZ, type Shape } from "../tool/shapes";
import { C } from "./palette";

/** Moving models as a body and its parts. Vehicles drive along +z; a part's own origin is what it turns about. */
export interface Mover { body: Model; parts: Record<string, () => Model>; share?: Record<string, string> }

/**
 * A plain prism between two rings of as many points, anticlockwise as seen from ring b's side, for the far parts that have only a few
 * triangles: its ends take two fewer than a loft's, which have a middle point. An end can be left open.
 */
function prism(a: V3[], b: V3[], ends: [boolean, boolean] = [true, true]): Shape {
  const n = a.length, idx: number[] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + i, n + i, j, n + j); }
  for (let i = 1; i < n - 1; i++) { if (ends[0]) idx.push(0, i + 1, i); if (ends[1]) idx.push(n, n + i, n + i + 1); }
  const pos = [...a, ...b].flat(), only = sheet((u, v) => pos.slice(0, 3).map((q) => q + u + v) as V3, [1, 1]);
  const box = [0, 1, 2].flatMap((k) => [Math.min(...[...a, ...b].map((p) => p[k])), Math.max(...[...a, ...b].map((p) => p[k]))]);
  return { ...only, skin: () => ({ pos, idx }), b: [box[0], box[2], box[4], box[1], box[3], box[5]] };
}
/** A ring of n points of radius r in the plane x = `x`, anticlockwise as seen from +x. */
const round = (x: number, r: number, n: number): V3[] => Array.from({ length: n }, (_, i): V3 => { const t = ((i + 0.5) / n) * Math.PI * 2; return [x, Math.cos(t) * r, Math.sin(t) * r]; });

/** A tyre on an x axis with a hub on both sides. An off-centre stud on each makes the turning visible. `n` is its sides near and far. */
function wheel(r: number, w: number, hub: number, budget: V2, seed: number, n: V2, spots: number): Model {
  const m = new Model("vehicle", budget, seed, 0.3, null), h = w / 2, e = 0.03;
  m.add(turnZ(lathe([[r - e, -h], [r, -h + e], [r, h - e], [r - e, h]], { n: [n[0], n[0]] }), Math.PI / 2), C.ink, { lumps: 0.5, only: "near" });
  m.add(turnZ(lathe([[r * 0.58, -h - 0.018], [r * 0.58, h + 0.018]], { n: [spots, spots] }), Math.PI / 2), hub, { lumps: 0, only: "near" });
  for (const s of [-1, 1]) m.add(ball(s * (h + 0.015), r * 0.3, 0, 0.026, 0.026, 0.026, [4, 4]), C.tomato, { lumps: 0, only: "near" });
  m.add(prism(round(-h, r, n[1]), round(h, r, n[1])), C.ink, { lumps: 0, only: "far" });
  const k = n[1] - 2;
  for (const s of [-1, 1]) m.add(fan(round(s * (h + 0.008), r * 0.58, k), s), hub, { lumps: 0, only: "far" });
  return m;
}
/** A flat face over a ring of points, seen from +x or, for `s` -1, from -x. */
function fan(ring: V3[], s: number): Shape {
  const whole = prism(ring, ring), idx: number[] = [];
  for (let i = 1; i < ring.length - 1; i++) idx.push(...(s > 0 ? [0, i, i + 1] : [0, i + 1, i]));
  return { ...whole, skin: () => ({ pos: ring.flat(), idx }) };
}

const four = (x: number, y: number, front: number, rear: number): Model["parts"] => ({ wheelFL: [x, y, front], wheelFR: [-x, y, front], wheelRL: [x, y, rear], wheelRR: [-x, y, rear] });
const sameWheels = { wheelFR: "wheelFL", wheelRL: "wheelFL", wheelRR: "wheelFL" };
/** A side view drawn as [z, y] points, anticlockwise with the front to the right, `w` thick across x. */
const side = (pts: V2[], w: number, r: number, edge: number): Shape =>
  turnY(facing(loft(outline(pts.map(([z, y]): V2 => [-z, y]).reverse(), r), [[edge, -w / 2], [0, -w / 2 + edge], [0, 0], [0, w / 2 - edge], [edge, w / 2]], { far: [[edge * 0.6, -w / 2], [0, -w / 2 + edge], [0, w / 2 - edge], [edge * 0.6, w / 2]] })), Math.PI / 2);

function truck(): Mover {
  const m = new Model("vehicle", [2300, 420], 201, 0.35, null);
  // The box is a fat brick of cream clay with a band round it and a parcel pressed on each side.
  const box = loft(rect(0.53, 1.16, 0.1, { bend: [3, 1], cuts: [3, 6] }), [[0.05, 0.15], [0.015, 0.2], [0, 0.3], [-0.01, 0.42], [0.005, 0.54], [0.035, 0.61], [0.09, 0.65], [0.17, 0.665]], { bottom: false, far: [[0.015, 0.2], [-0.01, 0.42], [0.02, 0.59], [0.1, 0.66]], top: 0.68 });
  m.add(at(box, 0, 0, -0.22), C.cream, { lumps: 1 });
  m.add(at(loft(rect(0.58, 1.2, 0.11, { bend: [3, 1], cuts: [2, 4] }), [[0.05, 0.185], [0.012, 0.195], [0, 0.235], [0.012, 0.275], [0.05, 0.285]], { hollow: "open", far: [[0.02, 0.19], [0, 0.235], [0.005, 0.28], [0.06, 0.295]] }), 0, 0, -0.22), C.tomato, { lumps: 0.5 });
  for (const s of [-1, 1]) {
    m.add(at(turnY(facing(loft(rect(0.32, 0.23, 0.03, { bend: [2, 0] }), [[0, -0.04], [0, 0.012], [0.02, 0.03]], { bottom: false, far: [[0, 0.02]] })), s * Math.PI / 2), s * 0.272, 0.43, -0.24), C.bread, { lumps: 0.3 });
    m.add(at(turnY(facing(loft(rect(0.058, 0.234, 0.02, { bend: [1, 0] }), [[0, -0.02], [0, 0.034], [0.012, 0.044]], { bottom: false, far: [[0, 0.03]] })), s * Math.PI / 2), s * 0.272, 0.43, -0.24), C.mustard, { lumps: 0 });
  }
  // The cab, seen from the side: an upright back, a leaning windscreen and a short nose.
  m.add(side([[0.3, 0.12], [0.79, 0.12], [0.81, 0.3], [0.725, 0.345], [0.655, 0.535], [0.3, 0.545]], 0.48, 0.045, 0.055), C.tomato, { lumps: 0.8 });
  const screen = (w: number, h: number) => at(turnX(facing(loft(rect(w, h, 0.03, { bend: [2, 0] }), [[0, -0.02], [0, 0.012], [0.012, 0.02]], { bottom: false, far: [[0, 0.018]] })), -0.35), 0, 0.437, 0.692);
  m.add(screen(0.385, 0.165), C.cream, { lumps: 0, only: "near" }).add(at(screen(0.345, 0.13), 0, 0.003, 0.009), C.pane, { lumps: 0 });
  for (const s of [-1, 1]) {
    const pane = (g: number, d: number) => at(turnY(facing(loft(rect(0.2 + g, 0.14 + g, 0.03, { bend: [2, 0] }), [[0, -0.02], [0, 0.008 + d], [0.01, 0.014 + d]], { bottom: false, far: [[0, 0.003]] })), s * Math.PI / 2), s * 0.24, 0.42, 0.52);
    m.add(pane(0.035, 0), C.cream, { lumps: 0, only: "near" }).add(pane(0, 0.006), C.pane, { lumps: 0 });
    m.add(ball(s * 0.16, 0.225, 0.803, 0.055, 0.055, 0.04, [8, 4]), C.lamp, { glow: true, lumps: 0 });
    m.add(ball(s * 0.21, 0.235, -0.82, 0.036, 0.036, 0.025, [6, 4]), C.tomato, { glow: true, lumps: 0, only: "near" });
    m.add(ball(s * 0.265, 0.4, 0.66, 0.022, 0.05, 0.03, [6, 4]), C.ink, { lumps: 0, only: "near" });
    // The rear doors, with a handle on each.
    m.add(at(turnY(facing(loft(rect(0.2, 0.32, 0.03, { bend: [2, 0] }), [[0, -0.05], [0, 0.012], [0.015, 0.025]], { bottom: false, far: [[0.035, -0.12], [0.035, 0.014]] })), Math.PI), s * 0.107, 0.415, -0.8), C.butter, { lumps: 0.2 });
    m.add(tube([[s * 0.03, 0.4, -0.828], [s * 0.03, 0.48, -0.828]], 0.012, 0.012, { sides: [5, 3] }), C.cocoa, { lumps: 0, only: "near" });
    // Mudguards over the front wheels.
    m.add(tube([[s * 0.235, 0.17, 0.33], [s * 0.24, 0.275, 0.4], [s * 0.24, 0.305, 0.5], [s * 0.24, 0.275, 0.6], [s * 0.235, 0.17, 0.67]], 0.036), C.tomato, { lumps: 0.3, only: "near" });
  }
  m.add(tube([[-0.23, 0.13, 0.8], [0, 0.128, 0.825], [0.23, 0.13, 0.8]], 0.042, 0.042, { sides: [6, 4] }), C.mustard, { lumps: 0.3 });
  m.add(tube([[-0.09, 0.225, 0.807], [0.09, 0.225, 0.807]], 0.022), C.cream, { lumps: 0, only: "near" });
  m.add(block(0, 0.135, -0.05, 0.36, 0.11, 1.45, 0.03), C.ink, { lumps: 0 });
  m.add(tube([[-0.2, 0.14, -0.83], [0.2, 0.14, -0.83]], 0.03), C.ink, { lumps: 0.2, only: "near" });
  m.parts = four(0.22, 0.145, 0.5, -0.45);
  m.warp = hand(0.65, { belly: 0.05, wander: 0.02, lean: [0.015, -0.02], seed: 6 });
  return { body: m, parts: { wheelFL: () => wheel(0.145, 0.12, C.cream, [175, 45], 202, [12, 8], 8) }, share: sameWheels };
}

/** A pane pressed on an egg's side: `turn` from the front, `half` its half angle round, from `low` to `high` up. */
function glass([cx, cy, cz]: V3, [rx, ry, rz]: V3, turn: number, half: number, low: number, high: number): Shape {
  // (Its rim is a narrow band that turns down into the egg, so that no edge stands off it.)
  const rim = (t: number, n: number) => (t < 1e-6 || t > 1 - 1e-6 ? Math.round(t) : 0.03 + (0.94 * (t * n - 1)) / (n - 2));
  return sheet((U, V) => { const u = rim(U, 8), v = rim(V, 5), k = u % 1 && v % 1 ? 1 : 0.9, a = turn + (u * 2 - 1) * half * (1 - 0.18 * v), e = low + (high - low) * v; return [cx + Math.sin(a) * Math.cos(e) * rx * k, cy + Math.sin(e) * ry * k, cz + Math.cos(a) * Math.cos(e) * rz * k]; }, [8, 5]);
}

function car(seed: number, paint: number, roof: number, tall: boolean): Mover {
  const m = new Model("vehicle", [1000, 180], seed, 0.3, null), z0 = tall ? 0.45 : 0.49;
  if (tall) {
    const guards = [-1, 1].flatMap((s) => [-0.29, 0.29].map((z) => ball(s * 0.17, 0.14, z, 0.07, 0.13, 0.15)));
    m.add(melt(blend(0.08, ball(0, 0.18, 0, 0.23, 0.15, 0.47), block(0, 0.16, 0, 0.36, 0.13, 0.78, 0.06), ...guards), [390, 64], 34), paint, { lumps: 0.8 });
    // A round cabin, its glass pressed on as patches that follow the curve.
    const c: V3 = [0, 0.27, -0.04], r: V3 = [0.205, 0.195, 0.277];
    m.add(ball(...c, 0.2, 0.19, 0.27, [14, 6]), roof, { lumps: 0, only: "near" });
    for (const [t, h] of [[0, 0.55], [Math.PI, 0.55], [Math.PI / 2, 0.68], [-Math.PI / 2, 0.68]]) m.add(glass(c, r, t, h, 0.2, 0.62), C.pane, { lumps: 0, only: "near" });
    // Far off, the glass is one band round the cabin.
    const ring = rect(0.4, 0.54, 0.17, { bend: [1, 1] });
    m.add(at(loft(ring, [[0, 0.27], [0.05, 0.385]], { bottom: false, top: false }), 0, 0, -0.04), C.pane, { lumps: 0, only: "far" });
    m.add(at(loft(ring, [[0.035, 0.375], [0.09, 0.44]], { bottom: false, top: 0.46 }), 0, 0, -0.04), roof, { lumps: 0, only: "far" });
  } else {
    m.add(loft(rect(0.45, 0.98, 0.09, { bend: [2, 1], cuts: [2, 4] }), [[0.03, 0.08], [0, 0.11], [0, 0.2], [0.02, 0.245], [0.06, 0.26]], { far: [[0.01, 0.08], [0, 0.2], [0.05, 0.26]] }), paint, { lumps: 0.8 });
    m.add(at(slab(0.36, 0.08, 0.3, 0.07, { edge: 0.03, bottom: false }), 0, 0.215, 0.32), paint, { lumps: 0.4, only: "near" });
    // One band of pale clay round the cabin is the glass, with a slab of roof on it and a post at each corner.
    m.add(at(loft(rect(0.37, 0.48, 0.07, { bend: [2, 0] }), [[0, 0.23], [0.015, 0.37]], { bottom: false, top: false }), 0, 0, -0.08), 0xd4f4ff, { lumps: 0 });
    m.add(at(loft(rect(0.4, 0.52, 0.08, { bend: [2, 1], cuts: [1, 2] }), [[0.05, 0.35], [0, 0.365], [0, 0.395], [0.035, 0.425], [0.1, 0.435]], { far: [[0, 0.35], [0, 0.39], [0.06, 0.43]], bottom: false }), 0, 0, -0.08), roof, { lumps: 0.6 });
    for (const x of [-0.165, 0.165]) for (const z of [0.135, -0.295]) m.add(tube([[x, 0.23, z], [x * 0.95, 0.385, z * 0.97]], 0.025), roof, { lumps: 0, only: "near" });
  }
  for (const s of [-1, 1]) {
    m.add(ball(s * 0.14, 0.195, z0 - 0.02, 0.055, 0.055, 0.045, [8, 4]), C.lamp, { glow: true, lumps: 0 });
    m.add(ball(s * 0.15, 0.19, -z0 + 0.02, 0.04, 0.04, 0.035, [6, 4]), C.tomato, { glow: true, lumps: 0, only: "near" });
    m.add(tube([[-0.17, 0.11, s * (z0 - 0.01)], [0, 0.11, s * (z0 + 0.012)], [0.17, 0.11, s * (z0 - 0.01)]], 0.036, 0.036, { sides: [6, 3] }), C.cream, { lumps: 0.2 });
  }
  m.parts = four(0.195, 0.115, 0.29, -0.29);
  m.warp = hand(0.42, { wander: 0.015, lean: [0.012, 0], seed });
  return { body: m, parts: { wheelFL: () => wheel(0.115, 0.1, C.cream, [120, 30], seed + 1, [8, 7], 6) }, share: sameWheels };
}

function person(seed: number, coat: number, legs: number, skin: number, hair: number, hat: boolean): Mover {
  const S = 0.16, bit = (budget: V2, n: number) => new Model("person", budget, seed + n, S, null), m = bit([170, 36], 0);
  /** Rows of half widths turned round, then pressed flatter from front to back. */
  const pear = (rows: V2[], far: V2[]): Shape => {
    const s = lathe(rows, { n: [12, 6], far }), k = 0.84;
    return { b: [s.b[0], s.b[1], s.b[2] * k, s.b[3], s.b[4], s.b[5] * k], f: (x, y, z) => s.f(x, y, z / k) * k, skin: (f) => { const q = s.skin(f); return { idx: q.idx, pos: q.pos.map((v, i) => (i % 3 === 2 ? v * k : v)) }; } };
  };
  // A pear of a body: everything about 0.36 tall, a third of it head.
  if (hat) m.add(pear([[0.04, 0.094], [0.064, 0.115], [0.067, 0.15], [0.056, 0.195], [0.044, 0.228], [0.022, 0.248]], [[0.058, 0.098], [0.066, 0.15], [0.036, 0.243]]), coat, { lumps: 0.6 });
  else m.add(pear([[0.055, 0.085], [0.082, 0.102], [0.08, 0.135], [0.056, 0.18], [0.043, 0.225], [0.022, 0.247]], [[0.078, 0.09], [0.076, 0.14], [0.036, 0.242]]), coat, { lumps: 0.6 });
  m.parts = { head: [0, 0.232, 0], armL: [0.055, 0.215, 0], armR: [-0.055, 0.215, 0], legL: [0.03, 0.115, 0], legR: [-0.03, 0.115, 0] };
  const three = (x: number, y: number, z: number, r: number): V3[] => [0, 1, 2].map((i): V3 => { const t = -(i / 3) * Math.PI * 2 + Math.PI / 2; return [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; });
  const arm = (s: number) => () => bit([65, 10], 2 + s)
    .add(tube([[0, 0, 0], [s * 0.026, -0.075, 0.008]], 0.022, 0.019), coat, { lumps: 0.3, only: "near" }).add(ball(s * 0.029, -0.093, 0.01, 0.021, 0.021, 0.021, [6, 4]), skin, { lumps: 0, only: "near" })
    .add(prism(three(s * 0.024, -0.082, 0.007, 0.027), three(0, 0.02, 0, 0.022), [false, true]), coat, { lumps: 0, only: "far" }).add(cap(three(s * 0.024, -0.082, 0.007, 0.027), [s * 0.029, -0.11, 0.01]), skin, { lumps: 0, only: "far" });
  const leg = () => bit([75, 20], 7)
    .add(tube([[0, 0, 0], [0, -0.09, 0]], 0.027, 0.024), legs, { lumps: 0.3, only: "near" }).add(ball(0, -0.097, 0.014, 0.027, 0.02, 0.041, [8, 4]), C.cocoa, { lumps: 0, only: "near" })
    .add(prism(three(0, -0.09, 0, 0.032), three(0, 0.02, 0, 0.034), [false, false]), legs, { lumps: 0, only: "far" })
    .add(prism([[0.024, -0.117, 0.052], [-0.024, -0.117, 0.052], [-0.024, -0.117, -0.024], [0.024, -0.117, -0.024]].reverse() as V3[], [[0.02, -0.08, 0.036], [-0.02, -0.08, 0.036], [-0.02, -0.08, -0.022], [0.02, -0.08, -0.022]].reverse() as V3[]), C.cocoa, { lumps: 0, only: "far" });
  const head = () => {
    const h = bit([250, 66], 5).add(ball(0, 0.062, 0, 0.063, 0.066, 0.06, [10, hat ? 6 : 5]), skin, { lumps: 0.3 });
    if (hat) h.add(lathe([[0.05, 0.088], [0.083, 0.094], [0.08, 0.106], [0.055, 0.112], [0.05, 0.14], [0.028, 0.158]], { n: [10, 6], far: [[0.084, 0.092], [0.056, 0.112], [0.034, 0.158]], bottom: false }), hair, { lumps: 0.3 });
    else h.add(ball(0, 0.082, -0.016, 0.071, 0.062, 0.062, [10, 5]), hair, { lumps: 0.5 }).add(ball(0, 0.147, -0.022, 0.034, 0.034, 0.034, [6, 4]), hair, { lumps: 0.3 });
    for (const s of [-1, 1]) h.add(ball(s * 0.024, 0.066, 0.056, 0.011, 0.014, 0.009, [5, 4]), C.ink, { lumps: 0, only: "near" });
    return h.add(ball(0, 0.048, 0.062, 0.014, 0.013, 0.013, [5, 4]), skin, { lumps: 0, only: "near" });
  };
  return { body: m, parts: { head, armL: arm(1), armR: arm(-1), legL: leg }, share: { legR: "legL" } };
}
/** A point drawn down from a ring: a far hand. */
function cap(ring: V3[], tip: V3): Shape {
  const idx = ring.flatMap((_, i) => [(i + 1) % ring.length, i, ring.length]);
  return { ...dry(prism(ring, ring.map(() => tip))), skin: () => ({ pos: [...ring, tip].flat(), idx }) };
}

export const movers: Record<string, () => Mover> = {
  truck,
  carBeetle: () => car(211, 0xffffff, 0xffffff, true),
  carSaloon: () => car(221, 0xffffff, C.cream, false),
  personHat: () => person(231, C.teal, C.ink, C.skin, C.tomato, true),
  personBun: () => person(241, C.pink, C.cobalt, C.skin2, C.ink, false),
};
