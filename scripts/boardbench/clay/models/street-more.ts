import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { arch, at, ball, blend, block, circle, facing, lathe, loft, melt, puck, rect, sheet, slab, tube, turnX, turnY, turnZ, type Shape } from "../tool/shapes";
import { C } from "./palette";

// More for the pavement: the two trees through the seasons, and small things to stand among them.

const BARK = C.cocoa;
/** Balls set on a tree's crown or anywhere else, each [x, y, z, radius]. */
const dots = (m: Model, at: number[][], color: number, n: V2 = [6, 4], only?: "near"): void => { for (const [x, y, z, r] of at) m.add(ball(x, y, z, r, r, r, n), color, { lumps: 0, only }); };

/** The round tree of the finished street, in other clay, with `snow` a cap pressed over the top of it. */
function roundTree(seed: number, crown: number, fruit: number | null, snow = false): Model {
  const m = new Model("street", [600, 200], seed, 0.8);
  m.add(tube([[0, -0.1, 0], [0.02, 0.4, 0], [0.05, 0.95, 0]], 0.135, 0.095), BARK, { lumps: 0.6 });
  m.add(tube([[0.03, 0.6, 0], [0.3, 0.98, 0.05]], 0.08, 0.07), BARK, { lumps: 0.4, only: "near" });
  const head = blend(0.24, ball(-0.2, 1.15, 0.05, 0.46, 0.42, 0.44), ball(0.32, 1.1, 0.02, 0.38, 0.35, 0.38), ball(0.06, 1.55, -0.04, 0.42, 0.38, 0.4), ball(0.05, 1.12, 0.3, 0.32));
  m.add(melt(head, snow ? [250, 84] : [420, 110], 26), crown, { lumps: 1.2 });
  if (snow) {
    // The cap is the crown again, a little larger, down to an edge that hangs in fat tongues.
    const edge = (x: number, z: number) => 1.4 + 0.13 * Math.sin(Math.atan2(z, x) * 5) - 0.12 * Math.hypot(x, z);
    m.add(melt({ f: (x, y, z) => Math.max(head.f(x, y, z) - 0.09, edge(x, z) - y), b: [head.b[0] - 0.1, 1.1, head.b[2] - 0.1, head.b[3] + 0.1, head.b[4] + 0.1, head.b[5] + 0.1] }, [250, 84], 26), C.white, { lumps: 1 });
  } else if (fruit !== null) {
    // Leaves on the turn, in big flat dabs.
    const dab = (x: number, y: number, z: number, r: number, hue: number) => m.add(ball(x, y, z, r * 1.15, r * 1.05, r, [7, 4]), hue, { lumps: 0 });
    dab(-0.34, 1.3, 0.34, 0.17, fruit); dab(0.2, 1.55, 0.26, 0.15, C.mustard); dab(0.12, 1.02, 0.52, 0.15, fruit); dab(0.58, 1.12, 0.16, 0.16, C.mustard); dab(-0.1, 1.35, -0.36, 0.16, fruit); dab(-0.52, 1.1, -0.1, 0.16, C.mustard);
  }
  m.warp = hand(1.9, { lean: [0.1, 0], wander: 0.05, seed: 5 });
  return m;
}

/** The coiled tree of the finished street. Its coil is `low` at the foot and changes to `high` part of the way up. */
function swirlTree(seed: number, low: number, high: number, heart: number, change: number, snow = false): Model {
  const m = new Model("street", [600, 200], seed, 0.8), n = 40, pts: V3[] = [];
  m.add(tube([[0, -0.1, 0], [0, 0.6, 0]], 0.13, 0.11), BARK, { lumps: 0.6 });
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * 22, r = 0.36 * (1 - t) ** 0.8; pts.push([Math.cos(a) * r, 0.6 + t * 1.55, Math.sin(a) * r]); }
  const thick = (t: number) => (0.265 - 0.175 * t) * Math.min(1, 0.45 + t * 9), cut = Math.round((n * change) / 2) * 2, fat = snow ? 1.22 : 1;
  const part = (from: number, to: number, k: number): Shape => tube(pts.slice(from, to + 1), 0, (t) => thick((from + t * (to - from)) / n) * k, { sides: [5, 4], every: 2 });
  m.add(part(0, cut, 1), low, { lumps: 0.4 }).add(part(cut, n, fat), high, { lumps: 0.4 });
  // The dark heart that shows between the turns. (Its box is empty, so that it takes no faces away from the coil that it runs through.)
  m.add({ ...lathe([[0.27, 0.6], [0.2, 1.3], [0.04, 1.95]], { n: [8, 8] }), b: [0, 0, 0, 0, 0, 0] }, heart, { lumps: 0, only: "near" });
  m.warp = hand(2.3, { lean: [-0.12, 0.03], wander: 0.04, seed: 8 });
  return m;
}

const treeRoundAutumn = (): Model => roundTree(400, C.orange, C.tomato);
const treeSwirlAutumn = (): Model => swirlTree(401, C.tomato, C.orange, 0x7a1c12, 0.5);
const treeRoundSnow = (): Model => roundTree(403, C.leaf, null, true);
const treeSwirlSnow = (): Model => swirlTree(404, C.leaf, C.white, 0x1d5a28, 0.45, true);

function treeBare(): Model {
  const m = new Model("street", [600, 200], 402, 0.8);
  m.add(tube([[0, -0.1, 0], [0.03, 0.45, 0], [0, 0.95, 0.02], [0.05, 1.35, 0]], 0.17, 0.1, { sides: [7, 4], every: 3 }), BARK, { lumps: 0.6 });
  // Every branch was rolled up at its end, and left.
  const limb = (y: number, a: number, out: number, up: number) => {
    const R = 0.15, c = Math.cos(a), s = Math.sin(a), to = (r: number, h: number): V3 => [c * r, h, s * r];
    const curl = [0, 1, 2, 3, 4, 5].map((k): V3 => { const t = -0.5 + k * 1.15, q = R * (1 - k * 0.16); return to(out + Math.cos(t) * q - R * 0.6, y + up + R + Math.sin(t) * q); });
    m.add(tube([to(0.02, y), ...curl], 0.065, (t) => 0.065 + 0.02 * t, { sides: [5, 3] }), BARK, { lumps: 0.2, only: "near" });
    m.add(tube([to(0.02, y), to(out + R * 0.3, y + up + R * 0.6)], 0.075, 0.08, { sides: [3, 3] }), BARK, { lumps: 0, only: "far" }).add(ball(...to(out - R * 0.5, y + up + R), 0.155, 0.155, 0.155, [6, 4]), BARK, { lumps: 0, only: "far" });
  };
  limb(0.7, 0.3, 0.52, 0.3); limb(0.8, 2.9, 0.54, 0.36); limb(0.95, 1.5, 0.42, 0.36); limb(1.0, 4.6, 0.44, 0.4); limb(1.15, 0.9 + Math.PI, 0.34, 0.5); limb(1.2, 0.2, 0.32, 0.5);
  m.warp = hand(1.9, { lean: [0.08, 0], wander: 0.07, seed: 6 });
  return m;
}

function treeBlossom(): Model {
  const m = new Model("street", [600, 200], 405, 0.8);
  m.add(tube([[0, -0.1, 0], [-0.05, 0.4, 0], [0.04, 0.95, 0]], 0.13, 0.1), BARK, { lumps: 0.6 });
  m.add(tube([[-0.02, 0.55, 0], [-0.32, 0.95, 0.05]], 0.08, 0.07), BARK, { lumps: 0.4, only: "near" });
  const puffs = [[-0.4, 1.12, 0.05, 0.3], [0.42, 1.1, 0.0, 0.32], [0.02, 1.08, 0.36, 0.31], [0.0, 1.12, -0.34, 0.3], [-0.24, 1.5, 0.12, 0.31], [0.28, 1.52, 0.1, 0.3], [0.02, 1.52, -0.24, 0.28], [0.04, 1.84, 0.03, 0.27]];
  puffs.forEach(([x, y, z, r], i) => m.add(ball(x, y, z, r, r, r, [9, 5]), i % 3 === 1 ? 0xffb3c8 : C.pink, { lumps: 0.6 }));
  dots(m, [[-0.3, 1.28, 0.36, 0.07], [0.24, 1.26, 0.55, 0.07], [0.44, 1.66, 0.3, 0.07], [0.0, 1.72, 0.28, 0.07]], C.white, [5, 4], "near");
  m.warp = hand(1.9, { lean: [-0.08, 0], wander: 0.05, seed: 7 });
  return m;
}

function bin(): Model {
  const m = new Model("street", [300, 90], 406, 0.25);
  m.add(lathe([[0.075, -0.02], [0.08, 0.05], [0.094, 0.185]], { n: [10, 6], bottom: false, far: [[0.077, -0.02], [0.094, 0.185]] }), C.cobalt, { lumps: 0.4 });
  const band = (y: number, r: number): V2[] => [[0.07, y - 0.026], [r, y - 0.016], [r, y + 0.016], [0.07, y + 0.026]];
  m.add(lathe(band(0.05, 0.093), { n: [10, 6], bottom: false, top: false }), C.mustard, { lumps: 0, only: "near" }).add(lathe(band(0.185, 0.108), { n: [10, 5], bottom: false, far: [[0.1, 0.159], [0.108, 0.201]] }), C.mustard, { lumps: 0 });
  // It is full.
  dots(m, [[-0.035, 0.225, 0.02, 0.042], [0.04, 0.22, -0.01, 0.04]], C.white); dots(m, [[0.005, 0.24, 0.035, 0.03]], C.tomato, [6, 4], "near");
  m.warp = hand(0.3, { lean: [0.015, 0], wander: 0.012, seed: 3 });
  return m;
}

function parkMeter(): Model {
  const m = new Model("street", [300, 90], 407, 0.25);
  m.add(lathe([[0.05, -0.02], [0.05, 0.02], [0.025, 0.04]], { n: [8, 4], bottom: false, far: [[0.05, -0.02], [0.04, 0.03]] }), C.ink, { lumps: 0.2 });
  m.add(tube([[0, 0.02, 0], [0, 0.2, 0]], 0.025, 0.025, { sides: [6, 4] }), C.ink, { lumps: 0.2 });
  m.add(at(facing(loft({ ...arch(0.13, 0.16, 5), ring: (inset) => arch(0.13, 0.16, 5).ring(inset, false) }, [[0.02, -0.045], [0, -0.03], [0, 0.03], [0.02, 0.045]], { far: [[0, -0.045], [0, 0.045]] })), 0, 0.26, 0), C.tomato, { lumps: 0.3 });
  m.add(at(facing(loft(circle(0.045, 8, 6), [[0, 0], [0.006, 0.02]], { bottom: false, far: [[0, 0.016]] })), 0, 0.275, 0.04), C.cream, { lumps: 0 });
  m.add(at(turnZ(block(0, 0.013, 0.062, 0.011, 0.04, 0.012, 0.003), -0.6), 0, 0.272, 0), C.ink, { lumps: 0, only: "near" }).add(block(0, 0.21, 0.045, 0.05, 0.018, 0.02, 0.005), C.mustard, { lumps: 0, only: "near" });
  m.warp = hand(0.35, { lean: [0.02, 0], wander: 0.012, seed: 4 });
  return m;
}

function newsBox(): Model {
  const m = new Model("street", [300, 90], 408, 0.25);
  for (const x of [-0.05, 0.05]) m.add(block(x, 0.015, 0, 0.03, 0.07, 0.1, 0.008), C.ink, { lumps: 0 });
  m.add(at(slab(0.17, 0.2, 0.14, 0.03, { edge: 0.025, bend: [1, 0] }), 0, 0.04, 0), C.mustard, { lumps: 0.4 });
  m.add(block(0, 0.165, 0.068, 0.13, 0.085, 0.02, 0.008), C.lamp, { glow: true, lumps: 0 });
  // The paper shows in the window, and there are more on the top.
  m.add(block(-0.01, 0.155, 0.08, 0.075, 0.055, 0.012, 0.004), C.white, { lumps: 0, only: "near" }).add(block(0, 0.09, 0.07, 0.1, 0.022, 0.025, 0.006), C.tomato, { lumps: 0, only: "near" });
  m.add(at(turnY(block(0, 0, 0, 0.12, 0.035, 0.09, 0.01), 0.25), 0, 0.255, 0), C.white, { lumps: 0.3 });
  m.warp = hand(0.3, { lean: [-0.015, 0], wander: 0.012, seed: 5 });
  return m;
}

function bikeRack(): Model {
  const m = new Model("street", [300, 90], 409, 0.3), n = 24;
  // One coil runs up and down like a wave.
  const pts = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n; return [-0.3 + t * 0.6, 0.095 - 0.085 * Math.cos(t * Math.PI * 2 * 3) - (i % n ? 0 : 0.05), 0]; });
  m.add(tube(pts, 0.033, 0.033, { sides: [4, 3], every: 2 }), C.sky, { lumps: 0.2 });
  for (const x of [-0.3, 0.3]) m.add(at(puck(0.05, 0.03, 0.01, [6, 4]), x, 0.012, 0), C.sky, { lumps: 0, only: "near" });
  m.warp = hand(0.3, { wander: 0.012, seed: 6 });
  return m;
}

function bollard(): Model {
  const m = new Model("street", [300, 90], 410, 0.2);
  m.add(lathe([[0.05, -0.02], [0.05, 0.02], [0.038, 0.035], [0.034, 0.14]], { n: [9, 6], bottom: false, far: [[0.047, -0.02], [0.034, 0.14]] }), C.plum, { lumps: 0.3 });
  m.add(lathe([[0.03, 0.082], [0.046, 0.095], [0.046, 0.115], [0.03, 0.128]], { n: [9, 6], bottom: false, top: false, far: [[0.03, 0.08], [0.046, 0.105], [0.03, 0.13]] }), C.cream, { lumps: 0.2 });
  m.add(ball(0, 0.165, 0, 0.045, 0.04, 0.045, [8, 5]), C.plum, { lumps: 0.2 });
  m.warp = hand(0.2, { lean: [0.01, 0], wander: 0.008, seed: 7 });
  return m;
}

function planter(): Model {
  const m = new Model("street", [300, 90], 411, 0.3);
  m.add(lathe([[0.1, -0.02], [0.13, 0.05], [0.15, 0.11], [0.17, 0.125], [0.165, 0.15], [0.13, 0.15]], { n: [12, 6], bottom: false, far: [[0.11, -0.02], [0.17, 0.12], [0.14, 0.15]] }), C.clay, { lumps: 0.4 });
  m.add(ball(0, 0.15, 0, 0.13, 0.08, 0.13, [9, 4]), C.grass, { lumps: 0.6 });
  [[-0.08, 0.235, 0.05, C.tomato], [0.07, 0.225, 0.075, C.mustard], [0.0, 0.275, -0.01, C.pink], [0.09, 0.24, -0.05, C.white], [-0.075, 0.23, -0.07, C.violet]].forEach(([x, y, z, hue], i) => dots(m, [[x, y, z, 0.05]], hue, [6, 4], i > 2 ? "near" : undefined));
  m.warp = hand(0.3, { wander: 0.012, seed: 8 });
  return m;
}

function shelter(): Model {
  const m = new Model("street", [600, 160], 412, 0.4), h = 0.5;
  for (const x of [-0.36, 0.36]) for (const z of [-0.13, 0.13]) m.add(tube([[x, -0.03, z], [x, h, z]], 0.025, 0.025, { sides: [6, 3] }), C.cobalt, { lumps: 0.2 });
  m.add(at(turnX(slab(0.84, 0.07, 0.38, 0.05, { edge: 0.03, cuts: [4, 1], bend: [1, 0] }), 0.09), 0, h - 0.01, 0), C.tomato, { lumps: 0.8 });
  m.add(block(0, 0.29, -0.13, 0.7, 0.36, 0.025, 0.01), C.pane, { lumps: 0.3 });
  m.add(tube([[-0.36, 0.1, -0.13], [0.36, 0.1, -0.13]], 0.024, 0.024, { sides: [5, 3], every: 1 }), C.cobalt, { lumps: 0.2 });
  // A bench, and at one end a lit poster on both sides.
  m.add(block(-0.08, 0.13, -0.04, 0.46, 0.045, 0.12, 0.015), C.mustard, { lumps: 0.4 }); for (const x of [-0.24, 0.08]) m.add(block(x, 0.05, -0.04, 0.035, 0.14, 0.08, 0.01), C.cobalt, { lumps: 0, only: "near" });
  m.add(block(0.36, 0.27, 0, 0.055, 0.38, 0.24, 0.015), C.cream, { lumps: 0.2 });
  for (const s of [-1, 1]) m.add(at(turnY(facing(loft(rect(0.19, 0.31, 0.02, { bend: [0, 0] }), [[0, -0.02], [0, 0.002]], { bottom: false, far: [[0, 0]] })), (s * Math.PI) / 2), 0.36 + s * 0.031, 0.27, 0), C.lamp, { glow: true, lumps: 0 });
  // The stop's own sign stands on the roof.
  m.add(at(facing(puck(0.075, 0.035, 0.01, [12, 6])), -0.26, h + 0.12, 0.08), C.cobalt, { lumps: 0 }).add(at(facing(loft(circle(0.048, 10, 5), [[0, 0]], { bottom: false })), -0.26, h + 0.12, 0.1), C.butter, { glow: true, lumps: 0 });
  m.warp = hand(0.6, { lean: [0.02, 0], wander: 0.02, seed: 9 });
  return m;
}

function stopSign(): Model {
  const m = new Model("street", [300, 90], 413, 0.3), y = 0.42, oct = (r: number) => circle(r, 8, 8);
  m.add(tube([[0, -0.02, 0], [0.004, 0.2, 0], [0, 0.46, 0]], 0.022, 0.02, { sides: [6, 3], every: 2 }), C.cream, { lumps: 0.2 });
  m.add(at(facing(loft(oct(0.12), [[0.008, 0.008], [0, 0.016], [0, 0.034], [0.008, 0.04]], { far: [[0, 0.008], [0, 0.04]] })), 0, y, 0), C.white, { lumps: 0 });
  m.add(at(facing(loft(oct(0.1), [[0, 0.036], [0.006, 0.05]], { bottom: false, far: [[0, 0.048]] })), 0, y, 0), C.tomato, { lumps: 0 });
  // Its four letters are too small to be seen from far off.
  const letters: V2[][][] = [[[[0.6, 0.8], [-0.4, 0.9], [-0.6, 0.3], [0.5, -0.3], [0.4, -0.9], [-0.6, -0.8]]], [[[-0.8, 0.9], [0.8, 0.9]], [[0, 0.9], [0, -0.9]]], [[[0.6, 0], [0, 0.9], [-0.6, 0], [0, -0.9], [0.6, 0]]], [[[-0.5, -0.9], [-0.5, 0.9], [0.6, 0.6], [0.4, 0], [-0.5, -0.1]]]];
  letters.forEach((l, i) => l.forEach((path) => m.add(tube(path.map(([a, b]): V3 => [(i - 1.5) * 0.043 + a * 0.016, y + b * 0.03, 0.053]), 0.0085, 0.0085, { sides: [3, 3], every: 1 }), C.white, { lumps: 0, only: "near" })));
  m.warp = hand(0.55, { lean: [0.02, 0], wander: 0.012, seed: 10 });
  return m;
}

/** One stripe of a parasol: a gore of n round the axis, from [radius, y] rows, seen from above and from below. */
const gore = (i: number, n: number, rows: V2[]): Shape => sheet((u, v) => {
  const k = Math.min(rows.length - 1, Math.round(Math.abs(u * 2 - 1) * (rows.length - 1))), under = u > 0.5 ? 0.012 : 0, a = ((i + v) / n) * Math.PI * 2, [r, y] = rows[rows.length - 1 - k];
  return [Math.sin(a) * r, y - under, Math.cos(a) * r];
}, [(rows.length - 1) * 2, 1]);

function cafeTable(): Model {
  const m = new Model("street", [300, 90], 414, 0.3);
  m.add(at(lathe([[0.11, -0.015], [0.12, 0], [0.11, 0.015]], { n: [10, 4], far: [[0.13, -0.015], [0.13, 0.015]] }), 0, 0.15, 0), C.cream, { lumps: 0.2 });
  m.add(lathe([[0.018, -0.02], [0.016, 0.52]], { n: [5, 3], bottom: false, top: false }), C.cocoa, { lumps: 0 });
  // The parasol is striped, and its rim hangs a little.
  for (let i = 0; i < 6; i++) m.add(gore(i, 6, [[0.01, 0.53], [0.27, 0.42]]), i % 2 ? C.cream : C.tomato, { lumps: 0 });
  m.add(ball(0, 0.53, 0, 0.025, 0.025, 0.025, [5, 4]), C.mustard, { lumps: 0, only: "near" });
  for (const s of [-1, 1]) {
    m.add(block(s * 0.2, 0.05, 0.02, 0.09, 0.1, 0.09, 0.015), C.sky, { lumps: 0.2 });
    m.add(at(turnZ(block(0, 0, 0, 0.025, 0.12, 0.09, 0.008), -s * 0.12), s * 0.24, 0.145, 0.02), C.sky, { lumps: 0 });
  }
  dots(m, [[0.04, 0.18, 0.05, 0.02]], C.tomato, [5, 4], "near");
  m.warp = hand(0.55, { lean: [0.02, 0], wander: 0.012, seed: 11 });
  return m;
}

function fountain(): Model {
  const m = new Model("street", [600, 160], 415, 0.5);
  m.add(lathe([[0.54, -0.02], [0.57, 0.06], [0.6, 0.13], [0.57, 0.17], [0.5, 0.17], [0.47, 0.1]], { n: [16, 9], bottom: false, top: false, far: [[0.57, -0.02], [0.6, 0.15], [0.46, 0.11]] }), C.cream, { lumps: 0.6 });
  m.add(lathe([[0.52, 0.11]], { n: [16, 9], bottom: false, top: 0.15 }), C.sky, { lumps: 0 });
  m.add(lathe([[0.13, 0.08], [0.08, 0.2], [0.075, 0.34]], { n: [9, 4], bottom: false, top: false, far: [[0.12, 0.08], [0.08, 0.34]] }), C.coral, { lumps: 0.3 });
  m.add(lathe([[0.07, 0.32], [0.2, 0.37], [0.25, 0.43], [0.22, 0.45], [0.1, 0.42]], { n: [12, 6], bottom: false, far: [[0.07, 0.32], [0.25, 0.42]] }), C.coral, { lumps: 0.4 });
  // The water is thick: it stands up in one fat drop, and the rest leave the bowl one at a time.
  m.add(lathe([[0.19, 0.42], [0.2, 0.46], [0.11, 0.51], [0.1, 0.6], [0.07, 0.7]], { n: [9, 5], bottom: false, top: 0.79, far: [[0.2, 0.43], [0.1, 0.56]] }), C.sky, { lumps: 0.4 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, r = i % 2 ? 0.33 : 0.38, drop = lathe([[0.045, 0], [0.06, 0.05], [0.03, 0.12]], { n: [5, 4], bottom: -0.03, top: 0.18, far: [[0.065, 0.03]] });
    m.add(at(drop, Math.sin(a) * r, i % 2 ? 0.34 : 0.2, Math.cos(a) * r), C.sky, { lumps: 0 });
  }
  m.warp = hand(0.8, { wander: 0.025, seed: 12 });
  return m;
}

function statue(): Model {
  const m = new Model("street", [600, 160], 416, 0.5), y = 0.34, bronze = C.bread;
  m.add(block(0, 0.04, 0, 0.56, 0.12, 0.44, 0.04), C.cream, { lumps: 0.4 });
  m.add(block(0, 0.22, 0, 0.44, 0.26, 0.34, 0.035), C.cream, { lumps: 0.4 });
  m.add(block(0, 0.21, 0.17, 0.24, 0.1, 0.03, 0.01), C.mustard, { lumps: 0, only: "near" }).add(at(facing(loft(rect(0.24, 0.1, 0.01, { bend: [0, 0] }), [[0, 0]], { bottom: false })), 0, 0.21, 0.186), C.mustard, { lumps: 0, only: "far" });
  // Ida sits behind the wheel with her sleeves up, and the pot is turning.
  m.add(at(lathe([[0.15, 0], [0.15, 0.08], [0.1, 0.2], [0.11, 0.32], [0.06, 0.4]], { n: [9, 5], bottom: false, far: [[0.15, 0], [0.11, 0.3], [0.06, 0.4]] }), 0, y, -0.07), bronze, { lumps: 0.6 });
  m.add(ball(0, y + 0.49, -0.05, 0.105, 0.11, 0.1, [9, 5]), bronze, { lumps: 0.3 }).add(ball(0, y + 0.61, -0.08, 0.06, 0.055, 0.06, [7, 4]), bronze, { lumps: 0.2 });
  for (const s of [-1, 1]) m.add(tube([[s * 0.09, y + 0.33, -0.05], [s * 0.18, y + 0.22, 0.02], [s * 0.075, y + 0.24, 0.13]], 0.042, 0.036, { sides: [6, 3], every: 2 }), bronze, { lumps: 0.2 });
  m.add(at(lathe([[0.06, 0], [0.05, 0.1]], { n: [7, 4], bottom: false, top: false }), 0, y, 0.1), bronze, { lumps: 0, only: "near" });
  m.add(at(puck(0.14, 0.04, 0.012, [12, 5]), 0, y + 0.12, 0.1), C.cobalt, { lumps: 0.2 });
  m.add(at(lathe([[0.05, 0], [0.075, 0.05], [0.05, 0.11], [0.065, 0.14], [0.03, 0.12]], { n: [9, 5], bottom: false, far: [[0.06, 0], [0.065, 0.14]] }), 0, y + 0.14, 0.1), C.tomato, { lumps: 0.2 });
  m.warp = hand(1, { lean: [0.02, 0], wander: 0.02, seed: 13 });
  return m;
}

function rolledBall(): Model {
  const m = new Model("street", [300, 90], 417, 0.5), R = 0.245, tip = (s: Shape) => at(turnX(turnZ(s, 0.55), 0.3), 0, R, 0);
  // Rolling it up wound the walls and the roof round one another, so it is striped.
  const lat = (t: number): V2 => [Math.cos(t) * R, Math.sin(t) * R], cuts = [-1.571, -0.85, -0.3, 0.25, 0.8, 1.571];
  [C.cream, C.tomato, C.cream, C.tomato, C.cream].forEach((hue, i) => {
    const [a, b] = [cuts[i], cuts[i + 1]], first = !i, last = i === 4, rows = [...(first ? [] : [lat(a)]), lat((a + b) / 2), ...(last ? [] : [lat(b)])];
    const wide = (p: V2[]) => p.map(([r, y]): V2 => [R - r, y]), end = { bottom: first ? -R : false, top: last ? R : false } as const;
    m.add(tip(loft(circle(R, 12, 7), wide(rows), { ...end, far: wide(first ? [lat(b)] : last ? [lat(a)] : [lat(a), lat(b)]) })), hue, { lumps: 0 });
  });
  const put = (s: Shape) => at(turnY(turnX(turnZ(s, 0.3), -0.2), 0.12), 0, R, 0);
  m.add(put(block(0, 0, R - 0.005, 0.19, 0.2, 0.07, 0.015)), C.cobalt, { lumps: 0 });
  m.add(put(at(facing(loft(rect(0.125, 0.135, 0.01, { bend: [0, 0] }), [[0, 0.034]], { bottom: false })), 0, 0, R)), C.lamp, { glow: true, lumps: 0 });
  m.add(put(block(0, 0, R + 0.036, 0.018, 0.135, 0.012, 0.003)), C.cobalt, { lumps: 0, only: "near" });
  m.add(tube([[0.08, R * 1.7, -0.04], [0.14, R * 2.25, -0.06]], 0.05, 0.045, { sides: [7, 4] }), C.mustard, { lumps: 0.2 });
  m.warp = hand(0.5, { wander: 0.02, seed: 14 });
  return m;
}

/** The rim of a boat: a roll of clay round an oval, `l` and `b` its half length and half beam, rising to both ends. */
const gunwale = (l: number, b: number, y: number, rise: number, r: number, n: number): Shape =>
  tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * l, y + rise * Math.cos(a) ** 4, Math.sin(a) * b]; }), r, r, { sides: [6, 3], every: 2 });

/** A barge that brings slip and clay to the presses: a trough with lumps heaped in it, and a hut at the stern. */
function slipBarge(): Model {
  const m = new Model("street", [600, 180], 418, 0.5);
  m.add(ball(0, 0.12, 0, 0.98, 0.26, 0.3, [14, 7]), C.cobalt, { lumps: 0.6 });
  m.add(ball(0, 0.27, 0, 0.88, 0.12, 0.25, [12, 6]), C.cream, { lumps: 0.3 });
  m.add(gunwale(0.95, 0.3, 0.26, 0.09, 0.05, 20), C.tomato, { lumps: 0.4 });
  ([[0.52, 0.36, 0.02, 0.17, C.mustard], [0.24, 0.38, -0.05, 0.2, C.coral], [-0.06, 0.36, 0.05, 0.18, C.violet], [0.36, 0.55, 0.0, 0.14, C.clay], [0.08, 0.55, 0.0, 0.13, C.sky]] as [number, number, number, number, number][]).forEach(([x, y, z, r, hue], i) => m.add(ball(x, y, z, r, r * 0.86, r, [8, 5]), hue, { lumps: 0.7, only: i > 3 ? "near" : undefined }));
  m.add(block(-0.56, 0.45, 0, 0.36, 0.34, 0.34, 0.05), C.butter, { lumps: 0.5 });
  m.add(ball(-0.56, 0.62, 0, 0.25, 0.09, 0.23, [9, 4]), C.tomato, { lumps: 0.4 });
  for (const s of [-1, 1]) m.add(at(turnY(block(0, 0, 0, 0.14, 0.13, 0.02, 0.01), s > 0 ? 0 : Math.PI), -0.56, 0.48, s * 0.175), C.lamp, { glow: true, lumps: 0 });
  m.add(tube([[-0.66, 0.64, 0.06], [-0.67, 0.8, 0.06], [-0.74, 0.88, 0.06]], 0.045, 0.05, { sides: [6, 3], every: 1 }), C.plum, { lumps: 0.2 });
  m.warp = hand(0.8, { lean: [0.01, 0], wander: 0.02, seed: 15 });
  return m;
}

/** A rowing boat pinched out of a bowl, with a plank across it and two spoons for oars. */
function pinchBoat(): Model {
  const m = new Model("street", [300, 100], 419, 0.4);
  m.add(ball(0, 0.1, 0, 0.42, 0.17, 0.17, [11, 6]), C.mustard, { lumps: 0.9 });
  m.add(ball(0, 0.17, 0, 0.36, 0.055, 0.13, [9, 4]), C.cocoa, { lumps: 0.2 });
  m.add(gunwale(0.41, 0.165, 0.17, 0.06, 0.032, 14), C.butter, { lumps: 0.6 });
  m.add(block(0.02, 0.23, 0, 0.1, 0.03, 0.3, 0.01), C.tomato, { lumps: 0.2 });
  for (const s of [-1, 1]) m.add(tube([[-0.05, 0.25, s * 0.02], [-0.02, 0.21, s * 0.2], [0.03, 0.12, s * 0.36]], 0.014, (t) => (t > 0.8 ? 0.04 : 0.014), { sides: [5, 3], every: 2 }), C.cream, { lumps: 0, only: "near" });
  m.warp = hand(0.4, { wander: 0.02, seed: 16 });
  return m;
}

export const buildings: Record<string, () => Model> = {
  slipBarge, pinchBoat,
  treeRoundAutumn, treeSwirlAutumn, treeBare, treeRoundSnow, treeSwirlSnow, treeBlossom,
  bin, parkMeter, newsBox, bikeRack, bollard, planter, shelter, stopSign, cafeTable, fountain, statue, rolledBall,
};
