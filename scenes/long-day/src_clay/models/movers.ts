import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, block, lathe, loft, melt, rect, sheet, slab, tube, turnZ, type Shape } from "../tool/shapes";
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

export const movers: Record<string, () => Mover> = {
  carBeetle: () => car(211, 0xffffff, 0xffffff, true),
  carSaloon: () => car(221, 0xffffff, C.cream, false),
};
