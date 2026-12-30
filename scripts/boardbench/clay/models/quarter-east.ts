import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, facing, lathe, loft, outline, puck, slab, smooth, tube, type Shape } from "../tool/shapes";
import { door, win, winRound } from "./kit";
import { C } from "./palette";
import { thumbed, WORN, type Thumb } from "./town-east";

// Sample buildings for the two quarters east of the Slip: Pinchbeck, which pinches, and Coilham, which coils.

/** A shape whose corners are moved after it is made. Its distance stays that of the shape before the move, so the move has to be small. */
const nudged = (s: Shape, go: (x: number, y: number, z: number) => V3): Shape => ({
  ...s, skin: (far) => { const { pos, idx } = s.skin(far), out: number[] = []; for (let i = 0; i < pos.length; i += 3) out.push(...go(pos[i], pos[i + 1], pos[i + 2])); return { pos: out, idx }; },
});
/** A shape drawn out about k times as deep, its front and back pressed flatter the nearer they come to `r` from its middle. */
const deep = (s: Shape, k: number, r: number): Shape => ({ ...nudged(s, (x, y, z) => [x, y, Math.sign(z) * k * r * (1 - Math.max(0, 1 - Math.abs(z) / r) ** 1.7)]), f: (x, y, z) => s.f(x, y, z / k), b: s.b.map((v, i) => (i % 3 === 2 ? v * k : v)) as Shape["b"] });
/** A shape that draws nothing and only hides what is inside it. */
const core = (s: Shape): Shape => ({ ...s, skin: () => ({ pos: [], idx: [] }) });

function pinchHouse(): Model {
  const m = new Model("building", [2500, 500], 240), w = 1.92, d = 1.4, f = d / 2, clay = C.mustard;
  // One lump, rounded over the top, with a thumb pushed into it in rows all the way round.
  const lump = blend(0.4, at(slab(w, 2.2, d, 0.4, { edge: 0.3 }), 0, -0.3, 0), ball(0, 1.75, 0, 0.92, 0.96, 0.68));
  const thumbs = ([[1.07, 11, 0.5], [2.06, 9, 0]] as const).flatMap(([y, n, off]) => Array.from({ length: n }, (_, i): Thumb => { const a = ((i + off) / n) * Math.PI * 2; return [a, 0, y, 0.24 * (0.9 + m.dice(a, y)() * 0.2)]; }));
  thumbed(m, lump, clay, WORN.mustard, thumbs, { tris: [960, 240], cells: 56 });
  // The ridge was pinched up between finger and thumb, one pinch after another.
  const top = Array.from({ length: 11 }, (_, i): V2 => { const t = i / 10; return [0.86 - t * 1.72, 2.3 + Math.sin(t * Math.PI) * 0.52 + (i % 2 ? 0.17 : -0.01)]; });
  m.add(facing(loft(outline([[-0.72, 1.6], [0.72, 1.6], ...top], 0.09), [[0.05, -0.15], [0, -0.07], [0, 0.07], [0.05, 0.15]], { far: [[0, -0.12], [0, 0.12]] })), C.orange, { lumps: 0.6 });
  door(m, 0.36, f, C.cobalt, { wall: clay });
  win(m, "front", -0.38, 0.52, f, { w: 0.46, h: 0.4, pane: C.lamp, wall: clay });
  for (const x of [-0.4, 0.4]) win(m, "front", x, 1.56, f + 0.02, { arch: true, w: 0.34, h: 0.42, wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.56, w / 2 + 0.02, { arch: true, w: 0.34, h: 0.42 });
  win(m, "back", 0.4, 1.56, f + 0.02, { arch: true, wall: clay }); door(m, -0.35, f, C.plum, { side: "back", arch: false, wall: clay });
  m.warp = hand(2.8, { belly: 0.05, lean: [0.1, 0], seed: 240, wander: 0.12 });
  m.body = [1.6, 2.0, 1.4];
  return m;
}

function potFlats(): Model {
  const m = new Model("building", [2500, 500], 243), step = 0.8, hues = [C.orange, C.butter, C.mustard, C.orange, C.butter], trims = [C.cobalt, C.plum, C.tomato, C.cobalt, C.plum];
  // Each bowl's wall goes up its outside, over the rim and down to its floor, where the next one stands.
  hues.forEach((clay, i) => {
    const R = [0.85, 0.81, 0.83, 0.77, 0.7][i], y = i * step, x = [0, 0.06, -0.06, 0.06, -0.02][i], turn = i * 1.3;
    const bowl = lathe([[R - 0.08, -0.06], [R, 0.12], [R + 0.03, 0.55], [R + 0.24, 0.86], [R + 0.17, 0.94], [R + 0.08, 0.86], [R - 0.02, 0.74]], { n: [18, 8], far: [[R - 0.02, -0.06], [R + 0.02, 0.5], [R + 0.26, 0.92], [R, 0.74]], ...(!i && { bottom: false as const }) });
    const wave = (X: number, Y: number, Z: number): V3 => { const a = Math.atan2(Z, X), k = Math.max(0, (Y - 0.55) / 0.38), q = Math.sin(a * 5 + turn) * k; return [X * (1 + q * 0.05), Y + q * 0.12, Z * (1 + q * 0.05)]; };
    m.add(at(nudged(bowl, wave), x, y, 0), clay, { lumps: 0.7 });
    const put = (a: number) => winRound(m, a, y + 0.4, R, x, 0, { arch: true, w: 0.32, h: 0.4, frame: trims[i], sill: false });
    for (const a of i ? [-0.5, 0.5] : [-0.6]) put(a);
    if (i % 2) put(Math.PI + 0.3);
  });
  door(m, 0.2, 0.84, C.tomato, {}); door(m, 0.1, 0.84, C.cobalt, { side: "back", arch: false });
  // A parasol is up on the top balcony.
  m.add(tube([[0.1, 3.9, 0], [0.14, 4.55, 0]], 0.05, 0.05, { sides: [5, 3], every: 1 }), C.cream, { lumps: 0 });
  m.add(at(lathe([[0.5, 0], [0.54, 0.05], [0.3, 0.24]], { n: [10, 6], far: [[0.54, 0], [0.3, 0.24]], top: 0.34 }), 0.14, 4.45, 0), C.tomato, { lumps: 0.6 });
  m.warp = hand(4.4, { lean: [0.16, 0], seed: 243, wander: 0.1 });
  m.body = [1.2, 4.0, 1.2];
  return m;
}

function snailHouse(): Model {
  const m = new Model("building", [2500, 500], 246), clay = C.coral, cx = -0.12, cy = 1.05, turns = 1.8, depth = 0.56;
  // The coil starts in the middle and winds outwards, then runs along the ground and turns its end to the street.
  const wind = (t: number, z: number): V3 => { const a = -Math.PI / 2 - (1 - t) * turns * Math.PI * 2, r = 0.04 + 0.68 * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]; };
  const path = (n: number, t0: number, z: (t: number) => number) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((1 - t0) * i) / n; return wind(t, z(t)); });
  const fat = (t: number) => 0.18 + 0.15 * t;
  // Few sides cut inside a round coil, so the far one is rolled a little fatter.
  for (const [only, more] of [["near", 0], ["far", 0.035]] as const) m.add(deep(tube(path(32, 0, () => 0), 0.2, (t) => fat(t) + more, { sides: [10, 6], every: 2 }), depth / 0.33, 0.33 + more), clay, { only, lumps: 0.8 });
  // A thinner roll of cream is pressed into the groove on both faces, so the winding shows from down the street.
  for (const s of [1, -1]) m.add(tube(path(24, 0.26, () => s * 0.5).map(([x, y, z], i): V3 => { const t = 0.26 + (0.74 * i) / 24, r = 0.04 + 0.68 * t, q = (r - 0.34 / turns) / r; return [cx + (x - cx) * q, cy + (y - cy) * q, z]; }), 0.075, 0.09, { sides: [5, 3], every: 2 }), C.cream, { lumps: 0.3, ...(s < 0 && { only: "near" as const }) });
  m.add(tube(smooth([[cx - 0.2, 0.36, -0.1], [0.26, 0.38, -0.08], [0.62, 0.42, 0.08], [0.68, 0.42, 0.42]], 3), 0.4, 0.5, { sides: [10, 6], every: 4 }), clay, { lumps: 0.3 });
  m.add(ball(cx + 0.1, 0.36, 0, 0.3, 0.34, 0.5, [8, 4]), clay, { lumps: 0 });
  m.add(at(facing(puck(0.54, 0.24, 0.05, [14, 6])), 0.68, 0.42, 0.58), clay, { lumps: 0.3 });
  door(m, 0.68, 0.81, C.cobalt, {});
  // Two porch lamps stand up on wires over the door.
  for (const s of [-1, 1]) m.add(tube([[0.68 + s * 0.14, 0.8, 0.45], [0.7 + s * 0.24, 1.24, 0.6]], 0.045, 0.04, { sides: [5, 3], every: 1 }), C.cocoa, { lumps: 0 }).add(ball(0.71 + s * 0.25, 1.3, 0.61, 0.1, 0.1, 0.1, [7, 3]), C.lamp, { glow: true, lumps: 0.2 });
  for (const [side, ts] of [["front", [0.91, 0.81, 0.71]], ["back", [0.82, 0.68]]] as const) for (const t of ts) {
    const [x, y] = wind(t, 0).map((v, i) => [cx, cy, 0][i] * 0.07 + v * 0.93);
    win(m, side, side === "front" ? x : -x, y, depth - 0.02, { arch: true, w: 0.26, h: 0.3, bar: 0.065, sill: false, frame: C.cream });
  }
  door(m, -0.25, 0.42, C.plum, { side: "back", arch: false, w: 0.36, h: 0.6 });
  m.warp = hand(2.6, { lean: [-0.05, 0], seed: 246, wander: 0.1 });
  m.body = [1.2, 1.2, 0.6];
  return m;
}

function coilTower(): Model {
  const m = new Model("building", [3000, 700], 249), pitch = 0.56, fat = 0.315, end = 9.3;
  // The middle of the coil runs this far from the axis at each height: wide at the foot, narrow at the waist.
  const reach = (y: number) => 0.32 + 0.51 * Math.max(0, 1 - y / 3) ** 1.4 + 0.48 * Math.min(1, Math.max(0, (y - 3.2) / 1.9)) ** 1.3;
  const rise = (n: number) => n * pitch + 0.1, on = (n: number): V3 => { const a = (n + 0.25) * Math.PI * 2, r = reach(Math.max(0, rise(n))) + Math.min(0, rise(n)) * 0.8; return [Math.cos(a) * r, rise(n), -Math.sin(a) * r]; };
  const wound = (n0: number, n1: number): V3[] => { const k = Math.round((n1 - n0) * 14); return Array.from({ length: k + 1 }, (_, i) => on(n0 + ((n1 - n0) * i) / k)); };
  // Each length of coil was as long as the roller's table, and the next one starts at the back where the last ran out.
  const lengths: [number, number, number][] = [[-1, 2, C.tomato], [2, 4, C.coral], [4, 6, C.pink], [6, 8, C.coral]];
  for (const [a, b, c] of lengths) {
    m.add(tube(wound(a, b), fat, fat, { sides: [7, 4] }), c, { only: "near", lumps: 0.8 });
    const rows = Array.from({ length: b - Math.max(0, a) }, (_, i) => rise(Math.max(0, a) + i + 0.5)).flatMap((y): V2[] => [[reach(y - pitch / 2) + 0.21, y - pitch / 2], [reach(y) + fat + 0.015, y]]);
    // The far turns are a turned wall whose ridges climb as they go round, as the coil does.
    const wall = lathe([...(a < 0 ? [[reach(0) + 0.2, -0.5] as V2] : []), ...rows, [reach(rise(b)) + 0.17, rise(b)]], { n: [8, 8], bottom: false });
    m.add(nudged(wall, (x, y, z) => [x, y + (pitch * Math.atan2(x, z)) / Math.PI / 2, z]), c, { only: "far", lumps: 0.8 });
  }
  m.add(core(lathe(Array.from({ length: 12 }, (_, i): V2 => [reach(i * 0.47) - 0.02, i * 0.47 - 0.1]))), C.ink, { only: "near" });
  // The last length goes once round the top and then off into the air.
  const loose: V3[] = [[0.75, 5.62, 0.72], [1.12, 5.86, 0.42], [1.2, 6.2, 0.2], [0.98, 6.42, 0.1], [0.78, 6.26, 0.08]];
  for (const [only, r] of [["near", fat], ["far", fat + 0.02]] as const) m.add(tube([...wound(8, end).slice(0, -1), ...smooth([on(end), ...loose], 3)], r, (t) => r - 0.17 * Math.max(0, (t - 0.55) / 0.45), { sides: [7, 5] }), C.tomato, { only, lumps: 0.6 });
  m.add(ball(0, 5.3, 0, 0.78, 0.38, 0.78, [10, 6]), C.pink);
  m.add(tube([[0, 5.5, 0], [-0.05, 6.45, 0]], 0.05, 0.035, { sides: [5, 3], every: 1 }), C.ink, { lumps: 0 }).add(ball(-0.05, 6.48, 0, 0.1, 0.1, 0.1, [6, 4]), C.mustard, { lumps: 0 });
  // A window sits on the coil wherever the coil has got to there.
  const put = (n: number, a: number) => { const y = rise(n + a / Math.PI / 2 - 0.5); winRound(m, a, y, reach(y) + fat - 0.03, 0, 0, { arch: true, w: 0.27, h: 0.34, sill: false, frame: n % 2 ? C.cream : C.butter }); };
  for (const [n, a] of [[2, -0.65], [2, 0.65], [3, 0], [4, -0.5], [4, 0.6], [5, 0], [6, 0], [7, -0.5], [7, 0.5], [8, 0], [3, 2.9], [6, 2.9]]) put(n, a);
  door(m, 0, 1.1, C.cobalt, {}); door(m, 0, 1.1, C.plum, { side: "back", arch: false });
  m.warp = hand(6, { lean: [0.12, 0], seed: 249, wander: 0.1 });
  m.body = [1.0, 5.6, 1.0];
  return m;
}

export const buildings: Record<string, () => Model> = { pinchHouse, potFlats, snailHouse, coilTower };
