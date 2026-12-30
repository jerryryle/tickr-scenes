import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, block, dry, facing, lathe, loft, melt, outline, rect, sheet, slab, smooth, tube, turnX, turnY, turnZ, type Shape } from "../tool/shapes";
import { badge, ngon, patch } from "./goods";
import type { Mover } from "./movers";
import { C } from "./palette";

// The rest of Kneadham's traffic. Every body drives along +z, and its main paint is PAINT, which nothing else on it uses.
const PAINT = 0xffffff;   // (The scene paints what is pure white: clay.ts clayModel.)

const flat = { lumps: 0 }, near = { lumps: 0, only: "near" } as const, far = { lumps: 0, only: "far" } as const, lit = { lumps: 0, glow: true };
const oblong = (w: number, h: number): V2[] => [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]];

/** A tyre on an x axis with a hub on both sides and a stud off its middle, so that it is seen to turn. */
function wheel(r: number, w: number, hub: number, seed: number): Model {
  const m = new Model("vehicle", [130, 36], seed, 0.3, null), h = w / 2, e = 0.03;
  m.add(turnZ(lathe([[r - e, -h], [r, -h + e], [r, h - e], [r - e, h]], { n: [8, 8] }), Math.PI / 2), C.ink, { lumps: 0.5, only: "near" });
  m.add(turnZ(lathe([[r, -h], [r, h]], { n: [7, 7], bottom: false, top: false }), Math.PI / 2), C.ink, far);
  for (const s of [-1, 1]) {
    m.add(badge([s * h, 0, 0], [s, 0, 0], ngon(6, r * 0.6), 0.018, 0.01), hub, near).add(patch([s * h, 0, 0], [s, 0, 0], ngon(7, r, r, 0.25)), C.ink, far);
    m.add(patch([s * (h + 0.008), 0, 0], [s, 0, 0], ngon(5, r * 0.6)), hub, far);
    m.add(ball(s * (h + 0.01), r * 0.3, 0, 0.022, 0.026, 0.026, [4, 4]), C.tomato, near);
  }
  return m;
}
/** A body `tall` high. `long` draws it out or in along z, to its exact length. */
export const body = (seed: number, tall: number, long: number): Model => {
  const m = new Model("vehicle", [980, 230], seed, 0.3, null), bend = hand(tall, { wander: 0.012, seed });
  m.warp = (x, y, z) => { const p = bend(x, y, z); return [p[0], p[1], p[2] * long]; };
  return m;
};
const mover = (m: Model, seed: number, [x, r, front, rear]: [number, number, number, number], w = 0.1): Mover => {
  m.parts = { wheelFL: [x, r, front], wheelFR: [-x, r, front], wheelRL: [x, r, rear], wheelRR: [-x, r, rear] };
  return { body: m, parts: { wheelFL: () => wheel(r, w, C.butter, seed) }, share: { wheelFR: "wheelFL", wheelRL: "wheelFL", wheelRR: "wheelFL" } };
};

/** A side view drawn as [z, y] points, anticlockwise with the front to the right, `w` thick across x. */
export const side = (pts: V2[], w: number, r: number, edge: number): Shape =>
  turnY(facing(loft(outline(pts.map(([z, y]): V2 => [-z, y]).reverse(), r), [[edge, -w / 2], [0, -w / 2 + edge], [0, w / 2 - edge], [edge, w / 2]], { far: [[edge * 0.5, -w / 2], [edge * 0.5, w / 2]] })), Math.PI / 2);
/** A front view drawn as [x, y] points and carried from z0 to z1. */
const front = (pts: V2[], z0: number, z1: number, r: number, edge: number): Shape =>
  facing(loft(outline(pts, r), [[edge, z0], [0, z0 + edge], [0, (z0 + z1) / 2], [0, z1 - edge], [edge, z1]], { far: [[edge * 0.5, z0], [edge * 0.5, z1]] }));
/** Glass in a fat frame, pressed on a flat side. */
function glass(m: Model, p: V3, out: V3, w: number, h: number, frame: number, pane = C.pane, glow = false): void {
  m.add(badge(p, out, ngon(8, 1).map(([a, b]): V2 => [Math.sign(a) * (Math.abs(a) > 0.5 ? w / 2 + 0.02 : w / 2 - 0.02), Math.sign(b) * (Math.abs(b) > 0.5 ? h / 2 + 0.02 : h / 2 - 0.02)]), 0.012, 0.03), frame, near);
  const q = p.map((v, k) => v + out[k] * 0.016) as V3;
  m.add(patch(q, out, ngon(8, 1).map(([a, b]): V2 => [Math.sign(a) * (Math.abs(a) > 0.5 ? w / 2 : w / 2 - 0.022), Math.sign(b) * (Math.abs(b) > 0.5 ? h / 2 : h / 2 - 0.022)]), oblong(w, h)), pane, { lumps: 0, glow });
}
/** A pane pressed on an egg's side: `turn` from the front, `half` its half angle round, from `low` to `high` up. */
function curved([cx, cy, cz]: V3, [rx, ry, rz]: V3, turn: number, half: number, low: number, high: number, proud = 1.06): Shape {
  // (Its rim is a narrow band that turns down into the egg, so that no edge stands off it. Far off it stands a little proud.)
  const rim = (t: number, n: number) => (t < 1e-6 || t > 1 - 1e-6 ? Math.round(t) : 0.03 + (0.94 * (t * n - 1)) / (n - 2));
  const point = (u: number, v: number, k: number): V3 => { const a = turn + (u * 2 - 1) * half * (1 - 0.18 * v), e = low + (high - low) * v; return [cx + Math.sin(a) * Math.cos(e) * rx * k, cy + Math.sin(e) * ry * k, cz + Math.cos(a) * Math.cos(e) * rz * k]; };
  const fine = sheet((U, V) => { const u = rim(U, 6), v = rim(V, 4); return point(u, v, u % 1 && v % 1 ? 1 : 0.9); }, [6, 4]), few = sheet((u, v) => point(u, v, proud), [2, 1]);
  return { ...fine, skin: (f) => (f ? few : fine).skin(f) };
}
/** Lamps at the front and the back, and a fat bumper under each. */
export function ends(m: Model, x: number, y: number, z0: number, z1: number, bumper: number, wide = x + 0.03): void {
  for (const s of [-1, 1]) {
    m.add(ball(s * x, y, z1, 0.05, 0.05, 0.04, [8, 4]), C.lamp, lit);
    m.add(ball(s * x, y, z0, 0.036, 0.036, 0.028, [6, 4]), C.tomato, { ...lit, only: "near" });
  }
  for (const [z, s] of [[z0, -1], [z1, 1]]) m.add(tube([[-wide, 0.11, z], [0, 0.11, z + s * 0.02], [wide, 0.11, z]], 0.034, 0.034, { sides: [6, 3] }), bumper, { lumps: 0.2, only: s < 0 ? "near" : undefined });
}

function carBun(): Mover {
  const m = body(440, 0.38, 1), c: V3 = [0, 0.2, 0], r: V3 = [0.172, 0.2, 0.315];
  const guards = [-1, 1].flatMap((s) => [-0.2, 0.2].map((z) => ball(s * 0.1, 0.125, z, 0.058, 0.11, 0.12)));
  m.add(melt(blend(0.06, ball(...c, ...r), block(0, 0.14, 0, 0.28, 0.12, 0.58, 0.05), ...guards), [430, 84], 34), PAINT, { lumps: 0.6, only: "near" });
  const g = r.map((v) => v + 0.008) as V3;
  for (const [t, h] of [[0, 0.62], [Math.PI, 0.62], [Math.PI / 2, 0.75], [-Math.PI / 2, 0.75]]) m.add(curved(c, g, t, h, 0.18, 0.68), C.pane, near);
  // Far off, the glass is one band round it.
  const ring = rect(0.33, 0.62, 0.16, { bend: [2, 2] }), band = (rows: V2[], color: number, top?: false) => m.add(loft(ring, rows, { bottom: false, top }), color, far);
  band([[0.02, 0.07], [0, 0.2], [0.012, 0.245]], PAINT, false); band([[0.008, 0.24], [0.045, 0.325]], C.pane, false); band([[0.042, 0.32], [0.1, 0.39]], PAINT);
  // The cross of a hot cross bun lies over the roof.
  const over = (k: number, along: boolean): V3[] => Array.from({ length: 7 }, (_, i): V3 => { const a = ((i - 3) / 3) * k; return along ? [0, 0.2 + Math.cos(a) * 0.202, Math.sin(a) * 0.318] : [Math.sin(a) * 0.175, 0.2 + Math.cos(a) * 0.202, 0]; });
  for (const along of [true, false]) m.add(tube(over(along ? 0.85 : 1.25, along), 0.026, 0.026, { sides: [5, 3] }), C.mustard, near);
  m.add(tube([[0, 0.325, 0.285], [0, 0.4, 0.2], [0, 0.4, -0.2], [0, 0.325, -0.285]], 0.03, 0.03, { sides: [3, 3], every: 1 }), C.mustard, far).add(tube([[0.14, 0.325, 0], [0.06, 0.4, 0], [-0.06, 0.4, 0], [-0.14, 0.325, 0]], 0.03, 0.03, { sides: [3, 3], every: 1 }), C.mustard, far);
  ends(m, 0.095, 0.17, -0.29, 0.29, C.tomato, 0.11);
  return mover(m, 441, [0.115, 0.1, 0.2, -0.2], 0.085);
}

function carVan(): Mover {
  const m = body(442, 0.5, 0.945);
  // A tin loaf seen from the front: straight sides, and a crust that has risen over them.
  m.add(front([[-0.165, 0.09], [0.165, 0.09], [0.175, 0.34], [-0.175, 0.34]], -0.455, 0.46, 0.04, 0.05), PAINT, { lumps: 0.6 });
  m.add(front([[-0.165, 0.31], [0.165, 0.31], [0.2, 0.36], [0.19, 0.44], [0.1, 0.495], [-0.1, 0.495], [-0.19, 0.44], [-0.2, 0.36]], -0.475, 0.475, 0.03, 0.06), C.bread, { lumps: 0.8 });
  for (const z of [-0.29, -0.02, 0.25]) m.add(tube([[-0.13, 0.476, z - 0.07], [0, 0.496, z], [0.13, 0.476, z + 0.07]], 0.034, 0.034, { sides: [6, 3] }), C.butter, { lumps: 0.3 });
  glass(m, [0, 0.25, 0.453], [0, 0, 1], 0.23, 0.1, C.tomato);
  for (const s of [-1, 1]) {
    glass(m, [s * 0.168, 0.25, 0.3], [s, -0.04, 0], 0.14, 0.1, C.tomato);
    // A pretzel would be a tangle at this size, so the sign on its side is a plain round roll with a cut in it.
    m.add(badge([s * 0.17, 0.235, -0.13], [s, -0.04, 0], ngon(10, 0.1, 0.075), 0.02, 0.03, ngon(6, 0.1, 0.075)), C.crust, flat);
    m.add(patch([s * 0.192, 0.24, -0.13], [s, -0.04, 0], [[0.06, 0.028], [-0.05, 0], [-0.06, -0.02], [0.05, 0.006]]), C.butter, near);
    m.add(badge([s * 0.07, 0.23, -0.452], [0, 0, -1], oblong(0.115, 0.19), 0.012, 0.02), C.tomato, near);
  }
  m.add(block(0, 0.1, 0, 0.3, 0.07, 0.86, 0.02), C.ink, near);
  ends(m, 0.125, 0.148, -0.455, 0.465, C.tomato, 0.15);
  return mover(m, 443, [0.137, 0.105, 0.275, -0.265], 0.09);
}

function carPickup(): Mover {
  const m = body(444, 0.48, 0.95);
  m.add(side([[-0.48, 0.1], [0.46, 0.1], [0.485, 0.15], [0.47, 0.235], [0.3, 0.255], [-0.485, 0.24]], 0.36, 0.03, 0.04), PAINT, { lumps: 0.6 });
  m.add(side([[0, 0.22], [0.3, 0.22], [0.2, 0.42], [0.02, 0.43]], 0.32, 0.03, 0.035), PAINT, { lumps: 0.5 });
  // The sides of the bed are three fat rolls.
  for (const s of [-1, 1]) m.add(tube([[s * 0.16, 0.265, -0.03], [s * 0.16, 0.265, -0.46]], 0.034, 0.034, { sides: [6, 4] }), C.tomato, flat);
  m.add(tube([[-0.15, 0.265, -0.46], [0.15, 0.265, -0.46]], 0.034, 0.034, { sides: [6, 4] }), C.tomato, flat);
  // Three colours are rolled into the ball, and they have not mixed yet.
  const lump = (n: number) => at(turnZ(turnX(ball(0, 0, 0, 0.165, 0.155, 0.17, [n, n]), 0.5), 0.4), 0, 0.385, -0.235);
  const dye = (s: Shape, which: number): Shape => ({ ...s, skin: (f) => {
    const { pos, idx } = s.skin(f), mid = (i: number, k: number) => (pos[idx[i] * 3 + k] + pos[idx[i + 1] * 3 + k] + pos[idx[i + 2] * 3 + k]) / 3;
    return { pos, idx: idx.filter((_, i) => { const o = i - (i % 3), a = Math.atan2(mid(o, 1) - 0.385, mid(o, 2) + 0.235) * 1.5 + mid(o, 0) * 9 + 9; return Math.floor(a / 1.6) % 3 === which; }) };
  } });
  [C.cobalt, C.mustard, C.pink].forEach((c, k) => { m.add(dye(lump(12), k), c, near); m.add(dye(lump(7), k), c, far); });
  m.add(at(turnX(badge([0, 0, 0], [0, 0, 1], oblong(0.25, 0.13), 0.01, 0.03), -0.46), 0, 0.335, 0.243), C.pane, flat);
  for (const s of [-1, 1]) m.add(badge([s * 0.158, 0.335, 0.115], [s, 0, 0], s > 0 ? [[0.07, 0.055], [-0.05, 0.055], [-0.1, -0.055], [0.07, -0.055]] : [[0.05, 0.055], [-0.07, 0.055], [-0.07, -0.055], [0.1, -0.055]], 0.012, 0.02), C.pane, flat);
  m.add(badge([0, 0.36, 0.01], [0, 0, -1], oblong(0.2, 0.08), 0.01, 0.02), C.pane, near);
  ends(m, 0.13, 0.18, -0.482, 0.475, C.mustard, 0.16);
  return mover(m, 445, [0.14, 0.115, 0.275, -0.265], 0.095);
}

function busCoil(): Mover {
  const m = body(446, 0.62, 0.972), w = 0.455, d = 1.86, plan = rect(w, d, 0.13, { bend: [2, 1], cuts: [1, 2] });
  // One coil goes round and round. A row of windows is let into it where two turns were left out.
  const rolls = (y0: number, n: number, h: number): V2[] => Array.from({ length: n }, (_, i): V2[] => [[0.042, y0 + i * h], [0, y0 + (i + 0.3) * h], [0, y0 + (i + 0.7) * h]]).flat().concat([[0.042, y0 + n * h]]);
  m.add(loft(plan, rolls(0.09, 3, 0.075), { far: [[0.02, 0.09], [0, 0.2], [0.02, 0.315]], bottom: false, top: false }), PAINT, { lumps: 0.4 });
  m.add(loft(plan, [[0.036, 0.305], [0.036, 0.46]], { bottom: false, top: false }), C.tomato, flat);
  m.add(loft(plan, [...rolls(0.45, 1, 0.075), [0.012, 0.545], [0.05, 0.58], [0.1, 0.595]], { far: [[0.02, 0.45], [0, 0.49], [0.1, 0.585]], bottom: false }), PAINT, { lumps: 0.4 });
  // The end of the coil is wound up on the roof.
  const curl = Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12, a = t * Math.PI * 3.2, r = 0.16 - 0.12 * t; return [Math.cos(a) * r, 0.587 + 0.02 * t, -0.42 + Math.sin(a) * r * 1.5]; });
  m.add(tube(curl, 0.032, 0.036, { sides: [5, 3] }), C.tomato, near).add(at(lathe([[0.19, 0.575], [0.1, 0.62]], { n: [6, 6], bottom: false }), 0, 0, -0.42), C.tomato, far);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = -0.67 + i * 0.25;
    if (s < 0 && i === 4) continue;   // (the door is there)
    m.add(badge([s * 0.193, 0.383, z], [s, 0, 0], oblong(0.19, 0.12), 0.02, 0.01), C.lamp, { ...lit, only: "near" });
    m.add(patch([s * 0.197, 0.383, z], [s, 0, 0], oblong(0.18, 0.115)), C.lamp, { ...lit, only: "far" });
  }
  glass(m, [0, 0.383, 0.9], [0, 0, 1], 0.26, 0.115, C.tomato); glass(m, [0, 0.383, -0.9], [0, 0, -1], 0.24, 0.1, C.tomato, C.lamp, true);
  m.add(badge([-0.228, 0.275, 0.33], [-1, 0, 0], oblong(0.19, 0.33), 0.012, 0.05), C.cobalt, flat).add(patch([-0.242, 0.36, 0.33], [-1, 0, 0], oblong(0.12, 0.1)), C.lamp, lit);
  m.add(block(0, 0.11, 0, 0.36, 0.08, 1.7, 0.02), C.ink, near);
  ends(m, 0.15, 0.2, -0.93, 0.925, C.mustard, 0.17);
  return mover(m, 447, [0.175, 0.125, 0.57, -0.54], 0.1);
}

function lorrySlip(): Mover {
  const m = body(448, 0.62, 0.957), y = 0.375, R = 0.198, slim = ([r, z]: V2): V2 => [(r * R) / 0.226, z], tank = (rows: V2[], few: V2[], n: V2) => at(facing(lathe(rows.map(slim), { n, far: few.map(slim) })), 0, y, -0.2);
  m.add(tank([[0.12, -0.49], [0.2, -0.45], [0.222, -0.36], [0.226, 0], [0.222, 0.36], [0.2, 0.44], [0.12, 0.47]], [[0.17, -0.48], [0.225, -0.38], [0.225, 0.38], [0.17, 0.46]], [12, 7]), PAINT, { lumps: 1 });
  for (const z of [-0.29, 0.29]) m.add(dry(tank([[0.222, z - 0.035], [0.236, z - 0.02], [0.236, z + 0.02], [0.222, z + 0.035]], [[0.232, z - 0.035], [0.232, z + 0.035]], [12, 7])), C.mustard, near);
  // Slip has run out of the lid and down both sides.
  m.add(at(lathe([[0.1, 0.55], [0.105, 0.585], [0.07, 0.615]], { n: [7, 5], far: [[0.1, 0.55], [0.08, 0.61]], bottom: false }), 0, 0, -0.2), C.tomato, flat);
  const run = (s: number, z: number, low: number, r: number) => {
    const path = Array.from({ length: 5 }, (_, i): V3 => { const a = 0.22 + (i / 4) * low; return [s * Math.sin(a) * (R + 0.004), y + Math.cos(a) * (R + 0.004), -0.2 + z * (0.6 + 0.4 * Math.min(1, i / 2))]; });
    m.add(tube(path, r, (t) => r * (0.75 + 0.35 * t ** 3), { sides: [5, 3] }), C.clay, near);
  };
  run(1, 0.02, 1.95, 0.04); run(1, 0.13, 1.2, 0.034); run(1, -0.11, 1.5, 0.036); run(-1, 0.04, 1.5, 0.036); run(-1, -0.08, 1.95, 0.04); run(-1, 0.15, 1.1, 0.034);
  // Far off, the runs down one side are one.
  for (const s of [-1, 1]) m.add(sheet((u, v) => { const a = 0.3 + (s > 0 ? v : 1 - v) * 1.75; return [s * Math.sin(a) * (R + 0.01), y + Math.cos(a) * (R + 0.01), -0.2 + (u - 0.5) * (0.26 - 0.1 * (s > 0 ? v : 1 - v))]; }, [1, 3]), C.clay, far);
  m.add(at(lathe([[0.15, 0.535], [0.125, 0.588]], { n: [6, 5], bottom: false }), 0, 0, -0.19), C.clay, flat);
  // The cab has a leaning windscreen and a short fat nose.
  m.add(side([[0.32, 0.1], [0.68, 0.1], [0.695, 0.26], [0.63, 0.3], [0.575, 0.48], [0.32, 0.49]], 0.42, 0.04, 0.05), C.tomato, { lumps: 0.6 });
  m.add(at(turnX(badge([0, 0, 0], [0, 0, 1], oblong(0.32, 0.14), 0.01, 0.03), -0.3), 0, 0.395, 0.604), C.pane, flat);
  for (const s of [-1, 1]) m.add(badge([s * 0.208, 0.385, 0.46], [s, 0, 0], oblong(0.16, 0.12), 0.012, 0.02), C.pane, flat);
  m.add(block(0, 0.14, -0.05, 0.32, 0.09, 1.25, 0.02), C.ink, flat);
  ends(m, 0.15, 0.2, -0.68, 0.685, C.mustard, 0.18);
  return mover(m, 449, [0.165, 0.13, 0.47, -0.4], 0.1);
}

function iceCream(): Mover {
  const m = body(450, 0.98, 0.955);
  m.add(side([[-0.49, 0.09], [0.48, 0.09], [0.505, 0.22], [0.44, 0.27], [0.37, 0.44], [-0.485, 0.45]], 0.38, 0.045, 0.05), PAINT, { lumps: 0.6 });
  m.add(dry(side([[-0.495, 0.15], [0.5, 0.15], [0.505, 0.2], [-0.495, 0.2]], 0.396, 0.01, 0.012)), C.pink, flat);
  // The cone stands in a hole in the roof. The ice has run over its rim.
  const cone = (rows: V2[], few: V2[], color: number, n: V2 = [10, 6]) => m.add(at(lathe(rows, { n, far: few, bottom: false }), 0, 0, -0.1), color, { lumps: 0.4 });
  cone([[0.075, 0.42], [0.155, 0.66], [0.175, 0.665], [0.178, 0.71]], [[0.075, 0.42], [0.175, 0.7]], C.crust);
  cone([[0.17, 0.68], [0.215, 0.72], [0.2, 0.81], [0.125, 0.88]], [[0.2, 0.7], [0.19, 0.82], [0.11, 0.885]], C.pink);
  cone([[0.135, 0.86], [0.145, 0.9], [0.105, 0.96], [0.04, 0.99]], [[0.14, 0.87], [0.07, 0.98]], C.white);
  m.add(ball(0.01, 1.01, -0.1, 0.045, 0.045, 0.045, [8, 4]), C.tomato, flat);
  for (const [a, l] of [[0.5, 0.1], [2.3, 0.07], [3.9, 0.11], [5.4, 0.06]]) m.add(tube([[Math.cos(a) * 0.19, 0.72, -0.1 + Math.sin(a) * 0.19], [Math.cos(a) * 0.178, 0.7 - l, -0.1 + Math.sin(a) * 0.178]], 0.036, 0.03, { sides: [5, 3] }), C.pink, near);
  // The rows of the waffle.
  for (const [r, y] of [[0.103, 0.5], [0.133, 0.59]]) m.add(dry(at(lathe([[r - 0.006, y - 0.018], [r + 0.012, y], [r + 0.004, y + 0.018]], { n: [10, 6], bottom: false, top: false }), 0, 0, -0.1)), C.bread, near);
  m.add(at(turnX(badge([0, 0, 0], [0, 0, 1], oblong(0.28, 0.13), 0.01, 0.03), -0.38), 0, 0.352, 0.407), C.pane, flat);
  for (const s of [-1, 1]) {
    m.add(badge([s * 0.188, 0.345, 0.29], [s, 0, 0], oblong(0.12, 0.1), 0.012, 0.02), C.pane, flat);
    // The hatch, and its striped awning.
    m.add(badge([s * 0.188, 0.305, -0.12], [s, 0, 0], oblong(0.4, 0.13), 0.01, 0.02), C.lamp, lit);
    for (let i = 0; i < 5; i++) {
      const z = -0.31 + i * 0.095, c = i % 2 ? C.white : C.tomato, q = s > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2], a = [z - 0.0475, z + 0.0475];
      const pts: V3[] = [[s * 0.187, 0.405, a[1]], [s * 0.187, 0.405, a[0]], [s * 0.208, 0.34, a[0]], [s * 0.208, 0.34, a[1]]];
      m.add({ ...patch(pts[0], [s, 0, 0], oblong(0.1, 0.1)), skin: () => ({ pos: q.flatMap((k) => pts[k]), idx: [0, 2, 1, 0, 3, 2] }) }, c, flat);
    }
  }
  ends(m, 0.135, 0.185, -0.49, 0.5, C.tomato, 0.16);
  return mover(m, 451, [0.15, 0.11, 0.305, -0.305], 0.095);
}

function carSnail(): Mover {
  const m = body(452, 0.46, 1.02);
  // The foot is a car, and the neck is its bonnet.
  m.add(melt(blend(0.07, at(slab(0.27, 0.13, 0.66, 0.1, { edge: 0.05 }), 0, 0.075, 0), ball(0, 0.22, 0.2, 0.13, 0.15, 0.15), ...[-1, 1].flatMap((s) => [-0.2, 0.2].map((z) => ball(s * 0.1, 0.125, z, 0.058, 0.11, 0.125)))), [315, 74], 34), PAINT, { lumps: 0.6 });
  // One coil is wound flat and stood on its edge, fatter towards its middle.
  const wind = (n: number, w: number) => Array.from({ length: n }, (_, i): V3 => { const t = i / (n - 1), a = -0.9 + t * Math.PI * 3.6, r = 0.137 * (1 - t) ** 0.9 + 0.03; return [w * t, 0.285 + Math.sin(a) * r, -0.13 + Math.cos(a) * r]; });
  for (const s of [-1, 1]) m.add(tube(wind(13, s * 0.09), 0.065, 0.05, { sides: [5, 3] }), C.coral, { lumps: 0.3, only: "near" });
  m.add(at(turnZ(lathe([[0.15, -0.1], [0.215, -0.04], [0.215, 0.04], [0.15, 0.1]], { n: [8, 8] }), Math.PI / 2), 0, 0.285, -0.13), C.coral, far);
  for (const s of [-1, 1]) m.add(patch([s * 0.102, 0.285, -0.13], [s, 0, 0], ngon(6, 0.125)), 0xa83c2c, far).add(patch([s * 0.106, 0.275, -0.12], [s, 0, 0], ngon(5, 0.085)), C.coral, far);
  const c: V3 = [0, 0.22, 0.2], g: V3 = [0.138, 0.158, 0.158];
  m.add(curved(c, g, 0, 0.8, 0.1, 0.75), C.pane, flat); for (const s of [-1, 1]) m.add(curved(c, g, s * 1.62, 0.55, 0.1, 0.7, 0.96), C.pane, flat);
  // Its lamps are its eyes, up on two stalks.
  for (const s of [-1, 1]) {
    m.add(tube(smooth([[s * 0.05, 0.34, 0.23], [s * 0.075, 0.42, 0.27], [s * 0.09, 0.455, 0.3]], 2), 0.022, 0.018, { sides: [5, 3], every: 4 }), PAINT, flat);
    m.add(ball(s * 0.092, 0.475, 0.305, 0.044, 0.044, 0.044, [8, 4]), C.lamp, lit).add(ball(s * 0.095, 0.477, 0.338, 0.024, 0.026, 0.016, [5, 4]), C.ink, near);
    m.add(ball(s * 0.09, 0.15, -0.325, 0.03, 0.03, 0.025, [6, 4]), C.tomato, { ...lit, only: "near" });
  }
  m.add(tube(smooth([[-0.075, 0.18, 0.336], [0, 0.145, 0.356], [0.075, 0.18, 0.336]], 2), 0.016, 0.016, { sides: [4, 3] }), C.ink, near);
  return mover(m, 453, [0.115, 0.1, 0.205, -0.205], 0.085);
}

export const traffic: Record<string, () => Mover> = { carBun, carVan, carPickup, busCoil, lorrySlip, iceCream, carSnail };
