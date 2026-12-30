import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { arch, ball, blend, block, facing, at, lathe, loft, melt, rect, smooth, tube, turnX, turnY } from "../tool/shapes";
import { C } from "./palette";

function treeRound(): Model {
  const m = new Model("street", [600, 120], 101, 0.8);
  m.add(tube([[0, -0.1, 0], [0.02, 0.4, 0], [0.05, 0.95, 0]], 0.135, 0.095), C.cocoa, { lumps: 0.6 });
  m.add(tube([[0.03, 0.6, 0], [0.3, 0.98, 0.05]], 0.08, 0.07), C.cocoa, { lumps: 0.4, only: "near" });
  const crown = blend(0.24, ball(-0.2, 1.15, 0.05, 0.46, 0.42, 0.44), ball(0.32, 1.1, 0.02, 0.38, 0.35, 0.38), ball(0.06, 1.55, -0.04, 0.42, 0.38, 0.4), ball(0.05, 1.12, 0.3, 0.32));
  m.add(melt(crown, [420, 100], 26), C.grass, { lumps: 1.2 });
  for (const [x, y, z] of [[-0.35, 1.3, 0.44], [0.3, 1.45, 0.35], [0.1, 1.05, 0.62], [0.57, 1.1, 0.29]]) m.add(ball(x, y, z, 0.085, 0.085, 0.085, [6, 4]), C.tomato, { lumps: 0, only: "near" });
  m.warp = hand(1.9, { lean: [0.1, 0], wander: 0.05, seed: 5 });
  return m;
}

function treeSwirl(): Model {
  const m = new Model("street", [600, 240], 102, 0.8), pts: V3[] = [];
  m.add(tube([[0, -0.1, 0], [0, 0.6, 0]], 0.13, 0.11), C.cocoa, { lumps: 0.6 });
  for (let i = 0; i <= 46; i++) { const t = i / 46, a = t * 22, r = 0.36 * (1 - t) ** 0.8; pts.push([Math.cos(a) * r, 0.6 + t * 1.55, Math.sin(a) * r]); }
  m.add(tube(pts, 0.265, (t) => (0.265 - 0.175 * t) * Math.min(1, 0.45 + t * 9), { sides: [5, 4] }), C.leaf, { lumps: 0.6, only: "near" });
  // The dark heart that shows between the turns. (Its box is empty, so that the coil's turns, which it runs through, do not take its faces away.)
  m.add({ ...lathe([[0.27, 0.6], [0.2, 1.3], [0.04, 1.95]], { n: [8, 8] }), b: [0, 0, 0, 0, 0, 0] }, 0x1d5a28, { lumps: 0, only: "near" });
  // Far off it is the same coil with fewer bends, so its outline keeps its turns.
  m.add(tube(pts, 0.265, (t) => (0.265 - 0.175 * t) * Math.min(1, 0.45 + t * 9), { sides: [5, 4], every: 2 }), C.leaf, { lumps: 0, only: "far" });
  m.warp = hand(2.3, { lean: [-0.12, 0.03], wander: 0.04, seed: 8 });
  return m;
}

function lamp(): Model {
  const m = new Model("street", [400, 150], 103, 0.5);
  m.add(lathe([[0.13, -0.05], [0.135, 0.1], [0.09, 0.17]], { bottom: false, n: [8, 4], far: [[0.135, -0.05], [0.09, 0.17]] }), C.ink, { lumps: 0.6 });
  const post: V3[] = [[0, 0.05, 0], [0.02, 0.6, 0], [-0.02, 1.15, 0], [0.05, 1.42, 0], [0.2, 1.52, 0], [0.33, 1.42, 0]];
  m.add(tube(smooth(post, 3), 0.075, 0.055, { sides: [6, 3], every: 4 }), C.ink, { lumps: 0.6 });
  m.add(at(lathe([[0.15, 1.27], [0.185, 1.29], [0.1, 1.41], [0.04, 1.46]], { n: [10, 5], bottom: false, far: [[0.185, 1.28], [0.05, 1.46]] }), 0.34, 0, 0), C.ink, { lumps: 0.2 });
  m.add(ball(0.34, 1.24, 0, 0.13, 0.13, 0.13, [8, 4]), C.lamp, { glow: true, lumps: 0 });
  m.warp = hand(1.5, { lean: [0.03, 0.02], wander: 0.02, seed: 3 });
  return m;
}

function bench(): Model {
  const m = new Model("street", [260, 80], 104, 0.35), plain = { bend: [0, 0] as V2 };
  for (const x of [-0.24, 0.24]) {
    m.add(at(loft(rect(0.09, 0.2, 0.03, plain), [[0, -0.05], [0, 0.13], [0.02, 0.16]], { bottom: false, far: [[0, -0.05], [0, 0.16]] }), x, 0, 0), C.cobalt, { lumps: 0.5 });
    m.add(tube([[x, 0.14, -0.06], [x, 0.36, -0.1]], 0.036, 0.036, { sides: [4, 3] }), C.cobalt, { lumps: 0 });
  }
  m.add(block(0, 0.18, 0.02, 0.72, 0.075, 0.24, 0.035), C.orange, { lumps: 0.8 });
  m.add(at(turnX(block(0, 0, 0, 0.72, 0.17, 0.07, 0.033), -0.12), 0, 0.335, -0.1), C.orange, { lumps: 0.8 });
  m.warp = hand(0.4, { twist: 0.05, wander: 0.015, seed: 4 });
  return m;
}

function hydrant(): Model {
  const m = new Model("street", [300, 110], 105, 0.25);
  m.add(lathe([[0.1, -0.02], [0.105, 0.055], [0.078, 0.085], [0.075, 0.2], [0.092, 0.225], [0.085, 0.275], [0.05, 0.315]], { n: [10, 5], bottom: false, far: [[0.105, -0.02], [0.085, 0.25], [0.04, 0.32]] }), C.tomato, { lumps: 0.5 });
  m.add(tube([[-0.13, 0.17, 0], [0.13, 0.17, 0]], 0.043), C.mustard, { lumps: 0.3 });
  m.add(ball(0, 0.335, 0, 0.036, 0.036, 0.036, [6, 4]), C.mustard, { lumps: 0, only: "near" });
  m.add(ball(0, 0.17, 0.075, 0.042, 0.042, 0.03, [6, 4]), C.mustard, { lumps: 0, only: "near" });
  m.warp = hand(0.35, { lean: [0.02, 0], wander: 0.01 });
  return m;
}

function mailbox(): Model {
  const m = new Model("street", [280, 80], 106, 0.3);
  for (const x of [-0.075, 0.075]) m.add(tube([[x, -0.05, 0], [x, 0.14, 0]], 0.035, 0.035, { sides: [6, 3] }), C.ink, { lumps: 0.2 });
  // Its round top runs from side to side, so its outline is its end.
  m.add(turnY(at(facing(loft(arch(0.24, 0.36, 6), [[0.035, -0.14], [0, -0.105], [0, 0], [0, 0.105], [0.035, 0.14]], { far: [[0, -0.135], [0, 0.135]] })), 0, 0.285, 0), Math.PI / 2), C.cobalt, { lumps: 0.6 });
  m.add(block(0, 0.33, 0.115, 0.18, 0.045, 0.04, 0.016), C.cream, { lumps: 0 });
  m.warp = hand(0.46, { lean: [-0.025, 0], wander: 0.012 });
  return m;
}

export const street: Record<string, () => Model> = { treeRound, treeSwirl, lamp, bench, hydrant, mailbox };
