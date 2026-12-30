import type { V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, block, carve, circle, facing, hoop, lathe, loft, melt, outline, puck, rect, slab, smooth, tube, turnY, turnZ, type Shape } from "../tool/shapes";
import { awning, door, shop, SIDES, spot, spread, TURN, wall, win, winRound, winTurned } from "./kit";
import { C } from "./palette";

function bakery(): Model {
  const m = new Model("building", [2500, 480], 1), h = 1.75, w = 2.3, d = 1.8, f = d / 2, clay = C.butter;
  m.add(wall(w, h, d), clay, { lumps: 1.4 });
  // The roof is a loaf, proud of the walls all round and scored across the top.
  const loaf = blend(0.5, at(slab(w + 0.36, 0.52, d + 0.32, 0.4, { edge: 0.22 }), 0, h - 0.14, 0), ball(0, h + 0.3, 0, 1.12, 0.62, 0.86)), xs = [-0.62, 0, 0.62];
  const score = (x: number, y: number, r: number, l: number) => at(turnY(ball(0, 0, 0, r, r * 1.3, l), 0.45), x, h + y - Math.abs(x) * 0.22, 0);
  m.add(melt(carve(0.12, loaf, ...xs.map((x) => score(x, 0.86, 0.11, 0.62))), [420, 60], 44), C.bread, { lumps: 1.2 });
  for (const x of xs) m.add(score(x, 0.79, 0.1, 0.58), C.butter, { only: "near", lumps: 0.3 });
  shop(m, -0.46, 0.62, f, 0.92, 0.5, C.cocoa, clay);
  door(m, 0.6, f, C.teal, { frame: C.cocoa, wall: clay });
  awning(m, -0.05, 1.32, f, 2.1, 8, C.tomato, C.cream);
  for (const s of ["left", "right"] as const) win(m, s, 0.1, 0.95, w / 2, { wall: clay });
  win(m, "back", -0.45, 1.05, f, { wall: clay }); door(m, 0.5, f, C.cocoa, { side: "back", arch: false, frame: C.cream, wall: clay });
  // A pretzel stands on the front of the roof.
  const half: V3[] = [[-0.27, -0.42, 0.1], [-0.1, -0.12, 0.1], [0.12, 0.1, 0.02], [0.36, 0.4, 0], [0.62, 0.26, 0], [0.6, -0.12, 0], [0.32, -0.44, 0]];
  const loop: V3[] = [...half, [0, -0.52, 0], ...half.slice().reverse().map(([x, y, z]): V3 => [-x, y, z ? z - 0.17 : 0])];
  m.add(at(tube(smooth(loop, 2), 0.105, 0.105, { sides: [6, 4] }), 0.1, h + 1.42, 0.55), C.crust, { lumps: 0.5 });
  m.warp = hand(2.6, { belly: 0.075, lean: [0.06, 0], seed: 4, wander: 0.12 });
  m.body = [2.3, 1.75, 1.8];
  return m;
}

/** A block of a storey between two heights, for walls stacked of different clay. */
const storey = (w: number, y0: number, y1: number, d: number, r = 0.2, cuts: [number, number] = [3, 2]): Shape =>
  at(slab(w, y1 - y0, d, r, { edge: 0.12, rows: [(y1 - y0) * 0.5], cuts }), 0, y0, 0);
const ring = (R: number, y: number, r: number, n = 12, x = 0, z = 0): Shape =>
  at(tube(Array.from({ length: n }, (_, i): V3 => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * R, 0, -Math.sin(t) * R]; }), r, r, { closed: true, sides: [5, 3] }), x, y, z);
const rod = (a: V3, b: V3, r0: number, r1 = r0): Shape => tube([a, b], r0, r1, { sides: [6, 4] });

function cinema(): Model {
  const m = new Model("building", [2500, 580], 2), w = 3, d = 2, f = d / 2, clay = C.sky;
  m.add(wall(w, 2.35, d), clay, { lumps: 1.4 });
  m.add(storey(w * 0.7, 2.1, 2.85, d * 0.9, 0.2, [2, 1]), clay).add(storey(w * 0.4, 2.7, 3.25, d * 0.8, 0.2, [1, 1]), clay);
  m.add(hoop(w + 0.02, d + 0.02, 2.38, 0.1), C.mustard).add(hoop(w * 0.7, d * 0.9, 2.87, 0.085, 0.2, { cuts: [2, 1] }), C.mustard).add(hoop(w * 0.4, d * 0.8, 3.27, 0.085, 0.2, { cuts: [1, 1] }), C.mustard, { only: "near" });
  // The marquee: a fat tray over the pavement, its lit board, and bulbs along the lip.
  m.add(block(0, 1.2, f + 0.36, 2.5, 0.42, 0.9, 0.12), C.mustard).add(block(0, 1.21, f + 0.82, 2.12, 0.27, 0.12, 0.04), C.white, { glow: true, lumps: 0.2 });
  for (const x of spread(7, 0.36)) m.add(ball(x, 0.97, f + 0.76, 0.08, 0.08, 0.08, [5, 4]), C.lamp, { glow: true, only: "near", lumps: 0 });
  for (const [x, l] of [[-0.75, 0.42], [-0.2, 0.3], [0.32, 0.36], [0.8, 0.24]] as const) m.add(block(x, 1.21, f + 0.9, l, 0.12, 0.09, 0.03), C.plum, { only: "near", lumps: 0 });
  // The fin stands well above the roof with the name down it.
  const z = f + 0.1;
  m.add(at(slab(0.56, 2.7, 0.34, 0.14, { rows: [0.9, 1.8] }), 0, 1.4, z), C.tomato).add(ball(0, 4.22, z, 0.23, 0.23, 0.23, [9, 6]), C.lamp, { glow: true, lumps: 0.3 });
  const letters: Record<string, V3[][]> = {
    C: [[[0.12, 0.13, 0], [0, 0.19, 0], [-0.12, 0.1, 0], [-0.12, -0.1, 0], [0, -0.19, 0], [0.12, -0.13, 0]]], L: [[[-0.09, 0.19, 0], [-0.09, -0.17, 0], [0.12, -0.17, 0]]],
    A: [[[-0.13, -0.19, 0], [0, 0.19, 0], [0.13, -0.19, 0]], [[-0.07, -0.06, 0], [0.07, -0.06, 0]]], Y: [[[-0.13, 0.19, 0], [0, 0.01, 0], [0.13, 0.19, 0]], [[0, 0.01, 0], [0, -0.19, 0]]] };
  [..."CLAY"].forEach((c, i) => letters[c].forEach((path) =>
    m.add(at(tube(path, 0.047, 0.047, { sides: [4, 3], every: 1 }), 0, 3.7 - i * 0.54, z + 0.19), C.butter, { glow: true, lumps: 0 })));
  for (const x of [-0.95, 0.95]) win(m, "front", x, 1.88, f, { w: 0.46, h: 0.5, frame: C.butter, wall: clay });
  for (const x of [-0.42, 0.42]) door(m, x, f, C.plum, { w: 0.5, h: 0.72, frame: C.mustard, arch: false, wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.6, w / 2, { frame: C.butter, wall: clay });
  for (const x of [-0.7, 0.7]) win(m, "back", x, 1.7, f, { frame: C.butter, wall: clay });
  door(m, 0, f, C.cocoa, { side: "back", w: 0.6, arch: false, frame: C.mustard, wall: clay });
  m.warp = hand(3.4, { belly: 0.06, lean: [-0.1, 0], seed: 9, wander: 0.14 });
  m.body = [3, 2.35, 2];
  return m;
}

function tankHouse(): Model {
  const m = new Model("building", [2500, 480], 3), h = 3.4, w = 2, d = 1.9, f = d / 2, clay = C.teal;
  m.add(wall(w, h, d, 0.22, [0.2, 0.86, 1.8, 2.6, h - 0.24]), clay, { lumps: 1.4 });
  m.add(hoop(w + 0.04, d + 0.04, h, 0.14), C.cream).add(hoop(w, d, 0.98, 0.085, 0.24, { cuts: [1, 1], sides: [4, 3] }), C.cream, { only: "near" });
  for (const y of [1.45, 2.15, 2.85]) for (const x of spread(3, 0.56)) win(m, "front", x, y, f, { w: 0.29, h: 0.4, wall: clay });
  for (const s of ["left", "right"] as const) for (const y of [1.45, 2.5]) win(m, s, 0, y, w / 2, { h: 0.5, wall: clay });
  for (const [x, y] of [[-0.45, 1.5], [0.45, 2.6]]) win(m, "back", x, y, f, { h: 0.5, wall: clay, sill: false });
  door(m, -0.5, f, C.tomato, { wall: clay });
  shop(m, 0.4, 0.55, f, 0.72, 0.42, C.cream, clay);
  // The tank: a fat barrel on three splayed legs under a clay hat.
  for (const [x, z] of [[-0.42, 0.34], [0.42, 0.34], [0, -0.42]]) m.add(rod([x * 1.25, h, z * 1.25], [x * 0.8, h + 0.7, z * 0.8], 0.1), C.cocoa, { lumps: 0.4 });
  m.add(at(puck(0.62, 0.86, 0.1, [10, 7]), 0, h + 1.02, 0), C.orange).add(ring(0.62, h + 0.82, 0.055), C.cocoa, { only: "near" }).add(ring(0.62, h + 1.2, 0.055), C.cocoa, { only: "near" });
  m.add(at(lathe([[0.72, 0], [0.8, 0.07], [0.45, 0.31], [0.1, 0.52]], { n: [12, 7], far: [[0.8, 0.04], [0.1, 0.52]], top: 0.56 }), 0, h + 1.4, 0), C.tomato);
  m.warp = hand(4.6, { belly: 0.07, lean: [0.2, 0.02], twist: 0.05, seed: 12, wander: 0.14 });
  m.body = [2, 3.4, 1.9];
  return m;
}

function gableHouse(): Model {
  const m = new Model("building", [2300, 420], 4), h = 2.5, w = 1.6, d = 1.7, f = d / 2, clay = C.mustard, a = Math.atan2(0.88, w / 2 + 0.12), l = Math.hypot(0.88, w / 2 + 0.12);
  // The front and back rise to a point: a wedge from back to front stands on the wall.
  m.add(wall(w, h, d, 0.14, [0.2, 1.0, 1.75, h - 0.3], [3, 3]), clay, { lumps: 1.4 });
  m.add(facing(loft(outline([[w / 2 - 0.05, h - 0.35], [w / 2 - 0.05, h], [0, h + 0.86], [0.05 - w / 2, h], [0.05 - w / 2, h - 0.35]], 0.1), [[0.08, 0.04 - f], [0, 0.14 - f], [0, f - 0.14], [0.08, f - 0.04]], { far: [[0, 0.04 - f], [0, f - 0.04]] })), clay, { lumps: 0.5 });
  for (const s of [-1, 1]) m.add(at(turnZ(at(slab(l + 0.24, 0.2, d + 0.3, 0.09, { edge: 0.07, cuts: [2, 3], bend: [1, 0] }), 0, -0.1, 0), -s * a), s * (w / 4 + 0.05), h + 0.4, 0), C.tomato, { lumps: 1.2 });
  m.add(tube([[0.42, h + 0.2, -0.25], [0.55, h + 0.9, -0.25], [0.47, h + 1.25, -0.25]], 0.15, 0.12, { sides: [8, 4], every: 1 }), C.clay).add(ring(0.12, h + 1.27, 0.065, 8, 0.47, -0.25), C.cream, { lumps: 0.3, only: "near" });
  for (const y of [1.3, 2.0]) for (const x of spread(2, 0.66)) win(m, "front", x, y, f, { arch: true, w: 0.34, h: 0.44, sill: C.teal, wall: clay });
  win(m, "front", 0, 2.66, f, { w: 0.26, h: 0.3, arch: true, wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.6, w / 2, { arch: true, wall: clay });
  win(m, "back", 0.3, 1.9, f, { arch: true, sill: C.teal, wall: clay }); win(m, "back", -0.3, 1.0, f, { arch: true, sill: C.teal, wall: clay });
  door(m, -0.32, f, C.cobalt, { wall: clay });
  win(m, "front", 0.35, 0.52, f, { w: 0.4, h: 0.38, pane: C.lamp, wall: clay });
  m.warp = hand(3.3, { belly: 0.095, lean: [-0.24, 0.04], seed: 21, wander: 0.15 });
  m.body = [1.6, 2.5, 1.7];
  return m;
}

function turretHouse(): Model {
  const m = new Model("building", [2500, 500], 5), h = 2.5, w = 2.2, d = 1.8, f = d / 2, tx = -0.72, tz = 0.52, clay = C.plum;
  m.add(wall(w, h, d), clay, { lumps: 1.4 }).add(hoop(w + 0.02, d + 0.02, h, 0.12), C.lilac);
  m.add(at(lathe([[0.62, -0.1], [0.62, 0.3], [0.62, 0.95], [0.62, 1.7], [0.62, 2.5], [0.62, 3.2], [0.62, 3.6]], { n: [12, 8], far: [[0.62, -0.1], [0.62, 1.8], [0.62, 3.6]], bottom: false }), tx, 0, tz), C.lilac, { lumps: 0.8 });
  m.add(ring(0.63, 3.5, 0.09, 12, tx, tz), C.butter, { only: "near" }).add(ring(0.63, 1.05, 0.07, 12, tx, tz), C.butter);
  m.add(at(lathe([[0.74, -0.04], [0.85, 0.04], [0.55, 0.46], [0.28, 0.88], [0.06, 1.22]], { n: [12, 8], far: [[0.85, 0], [0.06, 1.22]], top: 1.26 }), tx, 3.55, tz), C.cobalt).add(ball(tx, 4.83, tz, 0.13), C.mustard, { lumps: 0.3 });
  const put = (a: number, y: number) => winRound(m, a, y, 0.6, tx, tz, { arch: true, w: 0.29, h: 0.5 });
  put(-0.45, 1.75); put(0.35, 1.75); put(-0.05, 2.85); put(-1.35, 2.85); put(-0.45, 0.6);
  for (const y of [1.42, 2.05]) for (const x of [0.2, 0.66]) win(m, "front", x, y, f, { w: 0.27, h: 0.38, frame: C.butter, wall: clay });
  door(m, 0.48, f, C.mustard, { frame: C.lilac, wall: clay });
  win(m, "right", 0, 1.4, w / 2, { frame: C.butter, wall: clay });
  for (const [x, y] of [[-0.5, 1.6], [0.4, 1.0]]) win(m, "back", x, y, f, { frame: C.butter, wall: clay });
  m.warp = hand(4.4, { belly: 0.055, lean: [-0.16, 0], twist: -0.06, seed: 31, wander: 0.14 });
  m.body = [2.2, 2.5, 1.8];
  return m;
}

function tallHouse(): Model {
  const m = new Model("building", [2500, 500], 6), h = 4.7, w = 1.75, d = 1.7, f = d / 2, clay = C.cobalt;
  m.add(wall(w, h, d, 0.2, [0.95, 1.75, 2.5, 3.2, 3.9, h - 0.28], [2, 2]), clay, { lumps: 1.4 });
  m.add(at(slab(w + 0.1, 1.02, d + 0.1, 0.2, { bottom: false, edge: 0.08, rows: [0.3, 0.65], cuts: [2, 2] }), 0, -0.1, 0), C.butter);
  m.add(hoop(w + 0.14, d + 0.14, h, 0.17), C.orange).add(hoop(w - 0.05, d - 0.05, h + 0.22, 0.12), C.orange);
  for (const [i, y] of [1.4, 2.12, 2.84, 3.56, 4.25].entries()) {
    for (const x of spread(2, 0.72)) win(m, "front", x, y, f, { w: 0.36, h: 0.42, wall: clay, ...((i === 1 || i === 3) && { sill: false }) });
    if (i === 1 || i === 3) m.add(block(0, y - 0.32, f + 0.14, 1.5, 0.14, 0.42, 0.05), C.orange, { lumps: 0.6 }).add(block(0, y - 0.14, f + 0.32, 1.46, 0.26, 0.08, 0.03), C.orange, { lumps: 0.5 });
  }
  for (const s of ["left", "right"] as const) for (const y of [2.1, 3.5]) win(m, s, 0, y, w / 2, { wall: clay });
  for (const [x, y] of [[-0.3, 1.8], [0.3, 3.3]]) win(m, "back", x, y, f, { wall: clay });
  door(m, 0, f + 0.05, C.tomato, { frame: C.cobalt, wall: C.butter });
  m.add(at(puck(0.17, 0.7, 0.05, [8, 4]), -0.35, h + 0.4, -0.2), C.clay).add(at(puck(0.13, 0.5, 0.05, [8, 4]), 0.1, h + 0.3, -0.3), C.clay);
  m.warp = hand(4.9, { belly: 0.085, taper: 0.06, lean: [0.34, 0], twist: 0.1, seed: 44, wander: 0.17 });
  m.body = [1.75, 4.7, 1.7];
  return m;
}

function mansard(): Model {
  const m = new Model("building", [2500, 480], 7), h = 2.1, w = 2.7, d = 1.8, f = d / 2, clay = C.lilac;
  m.add(wall(w, h, d), clay, { lumps: 1.4 }).add(hoop(w + 0.08, d + 0.08, h, 0.13), C.cream);
  // The roof is a pillow narrowing upwards, with a flat pressed top and round-headed dormers in its front.
  m.add(at(loft(rect(w - 0.06, d - 0.06, 0.3, { cuts: [4, 2] }), [[0, 0], [0.01, 0.35], [0.1, 0.68], [0.26, 0.93], [0.42, 1.04]], { far: [[0, 0], [0.06, 0.6], [0.4, 1.04]], bottom: false }), 0, h - 0.06, 0), C.plum, { lumps: 1.2 });
  m.add(hoop(w - 0.84, d - 0.84, h + 1.0, 0.085, 0.14), C.cream);
  for (const x of spread(3, 0.8)) {
    m.add(at(block(0, 0, -0.2, 0.54, 0.76, 0.5, 0.08), x, h + 0.42, f), C.cream, { only: "near", lumps: 0.3 });
    win(m, "front", x, h + 0.44, f + 0.06, { arch: true, w: 0.31, h: 0.44, sill: false, ...(!x && { pane: C.lamp }) });
  }
  for (const x of spread(4, 0.62)) win(m, "front", x, 1.5, f, { w: 0.3, h: 0.46, sill: C.plum, wall: clay });
  shop(m, -0.76, 0.52, f, 0.68, 0.44, C.plum, clay); shop(m, 0.76, 0.52, f, 0.68, 0.44, C.plum, clay);
  door(m, 0, f, C.mustard, { wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 1.4, w / 2, { sill: C.plum, wall: clay });
  for (const x of [-0.7, 0.5]) win(m, "back", x, 1.4, f, { sill: C.plum, wall: clay });
  for (const x of [-0.95, 0.95]) m.add(rod([x, h + 0.6, -0.4], [x * 1.03, h + 1.35, -0.42], 0.15, 0.13), C.clay);
  m.warp = hand(3.3, { belly: 0.055, lean: [0.08, 0], seed: 52, wander: 0.15 });
  m.body = [2.7, 2.1, 1.8];
  return m;
}

function cupCafe(): Model {
  const m = new Model("building", [2500, 520], 8), h = 1.45, w = 2, d = 1.8, f = d / 2, clay = C.orange, y = h + 0.2;
  m.add(wall(w, h, d), clay, { lumps: 1.4 }).add(hoop(w + 0.04, d + 0.04, h, 0.13), C.cream);
  // The cup and its saucer are the sign: the cup's wall goes up its outside, over the lip and down to the coffee.
  m.add(at(puck(0.86, 0.13, 0.05, [16, 7]), 0, y, 0), C.cream);
  m.add(at(lathe([[0.36, 0], [0.46, 0.08], [0.6, 0.45], [0.7, 0.88], [0.67, 0.97], [0.59, 0.95], [0.56, 0.78]], { n: [14, 8], far: [[0.42, 0], [0.7, 0.92], [0.57, 0.92], [0.56, 0.84]] }), 0, y + 0.02, 0), C.tomato, { lumps: 0.6 });
  m.add(at(puck(0.57, 0.1, 0.02, [14, 8]), 0, y + 0.8, 0), C.cocoa, { lumps: 0 });
  m.add(tube(smooth([[0.55, y + 0.75, 0], [0.86, y + 0.82, 0], [1.02, y + 0.6, 0], [0.88, y + 0.34, 0], [0.48, y + 0.27, 0]], 2), 0.1), C.tomato, { lumps: 0.4 });
  m.add(tube(smooth([[-0.05, y + 0.78, 0], [-0.2, y + 1.08, 0], [0.12, y + 1.36, 0], [-0.1, y + 1.68, 0], [0.14, y + 1.95, 0]], 3), 0.18, 0.08, { sides: [8, 4], every: 3 }), C.white, { lumps: 0.6 });
  shop(m, -0.36, 0.6, f, 0.84, 0.5, C.cobalt, clay); door(m, 0.51, f, C.butter, { frame: C.cobalt, wall: clay });
  awning(m, 0, 1.24, f, 1.8, 7, C.cobalt, C.cream);
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.8, w / 2, { frame: C.cobalt, wall: clay });
  win(m, "back", 0.4, 0.85, f, { frame: C.cobalt, wall: clay }); door(m, -0.4, f, C.cobalt, { side: "back", arch: false, wall: clay });
  m.warp = hand(2.6, { belly: 0.075, lean: [-0.06, 0], seed: 63, wander: 0.12 });
  m.body = [2, 1.45, 1.8];
  return m;
}

function stackHouse(): Model {
  const m = new Model("building", [2500, 500], 9);
  // Four lumps of clay set down one on another, none quite over the last. Each one's windows turn with it.
  const lumps: [number, number, number, number, number, number, number][] = [
    [2.1, -0.1, 1.0, 1.9, 0, 0, C.orange], [1.85, 0.95, 1.95, 1.75, 0.16, 0.07, C.butter], [2.05, 1.9, 2.85, 1.8, -0.12, -0.06, C.mustard], [1.5, 2.8, 3.7, 1.5, 0.14, 0.12, C.orange]];
  lumps.forEach(([w, y0, y1, d, x, a, clay], i) => {
    m.add(at(turnY(at(slab(w, y1 - y0, d, 0.2, { edge: 0.17, rows: [(y1 - y0) * 0.5], cuts: [2, 2], ...(!i && { bottom: false as const }) }), 0, y0, 0), a), x, 0, 0), clay, { lumps: 1.6 });
    if (!i) return;
    const y = (y0 + y1) / 2 + 0.03;
    for (const s of SIDES) for (const u of s === "front" ? spread(i === 3 ? 2 : 3, 0.53) : s === "back" && i === 3 ? [] : [0])
      winTurned(m, TURN[s] + a, u, y, s === "front" || s === "back" ? d / 2 : w / 2, x, 0, { w: 0.32, h: 0.42, wall: clay });
  });
  door(m, 0.5, 0.95, C.cobalt, { wall: C.orange }); shop(m, -0.42, 0.52, 0.95, 0.8, 0.44, C.cream, C.orange);
  door(m, -0.4, 0.95, C.mustard, { side: "back", arch: false, wall: C.orange });
  m.add(ball(0.14, 3.74, 0, 0.62, 0.42, 0.6, [10, 5]), C.plum).add(ball(0.18, 4.2, 0, 0.16, 0.16, 0.16, [7, 5]), C.cream, { lumps: 0.4 });
  m.warp = hand(4.1, { belly: 0.045, lean: [-0.1, 0], twist: 0.06, seed: 77, wander: 0.14 });
  m.body = [1.7, 3.6, 1.5];
  return m;
}

function coilHouse(): Model {
  const m = new Model("building", [2500, 620], 10);
  // A coil pot to live in: rings laid one on the last, swelling, then drawn in to a neck.
  const rs = [0.86, 0.97, 1.05, 1.08, 1.04, 0.94, 0.78, 0.6, 0.5], hues = [C.tomato, C.coral, C.pink, C.coral, C.tomato, C.coral, C.pink, C.coral, C.tomato];
  rs.forEach((R, i) => m.add(at(lathe([[R - 0.13, -0.16], [R - 0.02, -0.09], [R, 0], [R - 0.02, 0.09], [R - 0.13, 0.16]], { n: [16, 7], far: [[R - 0.05, -0.16], [R, 0], [R - 0.05, 0.16]] }), 0, 0.14 + i * 0.29, 0), hues[i], { lumps: 0.8 }));
  m.add(ring(0.42, 2.72, 0.15, 12), C.coral, { lumps: 0.6 });
  for (const a of [-0.6, 0.6, 1.75, -1.75, Math.PI]) winRound(m, a, 1.5, 1.0, 0, 0, { arch: true, w: 0.34, h: 0.44, frame: C.teal, bar: 0.09 });
  door(m, 0, 1.0, C.cobalt, { w: 0.5, h: 0.8, frame: C.teal });
  // One big flower grows out of its mouth and looks down the street.
  m.add(tube(smooth([[0, 2.5, 0], [-0.12, 2.95, 0], [0.02, 3.35, 0.05], [0.16, 3.7, 0.12]], 2), 0.1, 0.085), C.leaf, { lumps: 0.4 });
  for (const s of [-1, 1]) m.add(at(turnZ(ball(0, 0, 0, 0.3, 0.1, 0.16, [8, 4]), s * 0.5), s * 0.32 - 0.05, 3.0 + s * 0.06, 0.02), C.grass, { lumps: 0.4 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; m.add(ball(0.18 + Math.cos(a) * 0.36, 3.75 + Math.sin(a) * 0.36, 0.16, 0.21, 0.21, 0.1, [8, 4]), C.mustard, { only: "near", lumps: 0.4 }); }
  m.add(at(facing(puck(0.5, 0.16, 0.05, [8, 7])), 0.18, 3.75, 0.14), C.mustard, { lumps: 0, only: "far" });
  m.add(ball(0.18, 3.75, 0.22, 0.25, 0.25, 0.16, [8, 5]), C.cocoa, { lumps: 0.4 });
  m.warp = hand(3.2, { lean: [0.1, 0], seed: 83, wander: 0.09 });
  m.body = [1.3, 2.0, 1.3];
  return m;
}

function twistTower(): Model {
  const m = new Model("landmark", [3000, 860], 11), clay = C.butter;
  m.add(at(slab(2.7, 1.05, 2.5, 0.3, { bottom: false, edge: 0.14, rows: [0.3, 0.7], cuts: [4, 4] }), 0, -0.1, 0), clay, { lumps: 1.2 }).add(ball(0, 0.85, 0, 1.15, 0.5, 1.1), clay).add(hoop(2.72, 2.52, 0.98, 0.15, 0.3), C.tomato);
  for (const s of ["front", "back"] as const) { door(m, 0, 1.25, C.tomato, { w: 0.62, h: 0.82, side: s, wall: clay }); for (const u of [-0.85, 0.85]) win(m, s, u, 0.55, 1.25, { arch: true, frame: C.cobalt, pane: C.lamp, wall: clay }); }
  // Three ropes of clay twisted together and drawn thinner as they rise.
  [C.tomato, C.mustard, C.cobalt].forEach((c, k) => {
    const path = Array.from({ length: 21 }, (_, i): V3 => { const t = i / 20, a = (k * Math.PI * 2) / 3 + t * 6.6, r = 0.52 - 0.17 * t; return [Math.cos(a) * r, 0.85 + t * 4.05, Math.sin(a) * r]; });
    m.add(tube(path, 0.62, 0.42, { sides: [12, 5] }), c);
  });
  // A clock on each face of a pressed block, then a swirl drawn up to a point.
  m.add(at(slab(1.5, 1.15, 1.5, 0.3, { cuts: [2, 2], rows: [0.55] }), 0, 4.67, 0), C.teal).add(hoop(1.45, 1.45, 4.72, 0.12, 0.3), C.cream).add(hoop(1.4, 1.4, 5.82, 0.12, 0.3), C.cream);
  for (const s of SIDES) {
    const face = spot(TURN[s], 0, 5.27, 0.72);
    m.add(face(facing(loft(circle(0.46, 14, 8), [[0, 0], [0, 0.07], [0.05, 0.1]], { bottom: false, far: [[0, 0], [0, 0.1]] }))), C.white, { glow: true, lumps: 0 });
    m.add(face(tube([[0, 0.3, 0.12], [0, 0, 0.12], [0.2, -0.1, 0.12]], 0.05, 0.05, { sides: [5, 3], every: 1 })), C.ink, { lumps: 0 });
  }
  const swirl = Array.from({ length: 29 }, (_, i): V3 => { const t = i / 28, a = t * 15, r = 0.46 * (1 - t) ** 0.9; return [Math.cos(a) * r + t * t * 0.12, 6.0 + t * 1.12, Math.sin(a) * r]; });
  m.add(tube(swirl, 0.25, 0.07, { sides: [8, 4] }), C.pink, { lumps: 0.6 });
  m.warp = hand(7, { lean: [0.3, 0], seed: 91, wander: 0.14 });
  m.body = [2.5, 1, 2.3];
  return m;
}

export const buildings: Record<string, () => Model> = { bakery, cinema, tankHouse, gableHouse, turretHouse, tallHouse, mansard, cupCafe, stackHouse, coilHouse, twistTower };
