import { noise, type V2, type V3 } from "../tool/field";
import { hand, linear, Model, type Mesh } from "../tool/model";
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

function cloud(): Model {
  const m = new Model("street", [400, 100], 107, 1, null);
  const puffs = [ball(-0.62, 0.32, 0, 0.42, 0.33, 0.34), ball(-0.08, 0.5, 0, 0.55, 0.5, 0.42), ball(0.55, 0.36, 0.03, 0.46, 0.38, 0.36), ball(0.98, 0.24, 0, 0.28, 0.22, 0.25), block(0.1, 0.14, 0, 1.9, 0.26, 0.5, 0.12)];
  m.add(melt(blend(0.2, ...puffs), [400, 100], 32), C.white, { lumps: 1.2 });
  return m;
}

export const street: Record<string, () => Model> = { treeRound, treeSwirl, lamp, bench, hydrant, mailbox, cloud };

// ------------------------------------------------------------------------------------------------------------------
// The ground is sheets of one height per point, in tiles 4 units long in x that meet end to end.

const LONG = 4;
/** Noise that comes back to its start after 4 units of x, so tiles laid end to end meet. */
function lump(x: number, z: number, seed: number): number {
  const a = (x / LONG) * Math.PI * 2, r = 1.5;
  return noise(Math.cos(a) * r + 9, z * 1.7 + Math.sin(a) * 0.7, Math.sin(a) * r + 9, seed);
}

/** Sheets swept along x, each the row of points that `path` gives there, darkened by `shade`. */
class Ground {
  pos: number[] = []; col: number[] = []; idx: number[] = [];
  sweep(xs: number[], path: (x: number, k: number) => V2, ks: number, hex: number, shade: (x: number, k: number) => number): void {
    const o = this.pos.length / 3, c = linear(hex);
    for (const x of xs) for (let k = 0; k < ks; k++) { const [y, z] = path(x, k), s = shade(x, k); this.pos.push(x, y, z); this.col.push(c[0] * s ** 0.85, c[1] * s, c[2] * s ** 1.1); }
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < ks - 1; k++) { const a = o + i * ks + k, b = a + 1, c = a + ks, d = c + 1; this.idx.push(a, b, c, c, b, d); }
  }
  /** Normals from the triangles, averaged across the joint at the tile's two ends so the light has no seam. */
  mesh(): Mesh {
    const p = this.pos, n = p.map(() => 0);
    for (let i = 0; i < this.idx.length; i += 3) {
      const [a, b, c] = this.idx.slice(i, i + 3).map((v) => v * 3), u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), w = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
      const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) n[v + k] += q[k];
    }
    const ends = new Map<string, number>();
    for (let v = 0; v < p.length; v += 3) if (Math.abs(Math.abs(p[v]) - LONG / 2) < 1e-6) {
      const key = `${p[v + 1].toFixed(4)},${p[v + 2].toFixed(4)}`, o = ends.get(key);
      if (o === undefined) { ends.set(key, v); continue; }
      for (let k = 0; k < 3; k++) n[v + k] = n[o + k] = n[v + k] + n[o + k];
    }
    for (let v = 0; v < n.length; v += 3) { const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1; for (let k = 0; k < 3; k++) n[v + k] /= l; }
    return { pos: p, nrm: n, col: this.col, glow: new Array<number>(p.length / 3).fill(0), idx: this.idx };
  }
}

const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** Both levels keep the same rows across the street, so a near tile and a far one also meet without a gap. */
export function ground(name: "road" | "pavement" | "kerb", level: 0 | 1): Mesh {
  const g = new Ground(), edge = (k: number, n: number) => k === 0 || k === n - 1;
  if (name === "road") {
    const z = steps(-1.2, 1.2, 6), y = (x: number, w: number) => -0.03 + 0.035 * lump(x, w, 3) - 0.02 * (w / 1.2) ** 2;
    g.sweep(steps(-2, 2, level ? 8 : 20), (x, k) => [y(x, z[k]), z[k]], 7, C.road, (x, k) => 0.92 + 0.16 * lump(x, z[k] + 4, 8) - (edge(k, 7) ? 0.25 : 0));
    // Two dashes pressed on the middle line, each thinned out at its rim.
    const zs = [-0.085, -0.06, 0.05, 0.075];
    for (const c of [-1, 1]) g.sweep(steps(c - 0.45, c + 0.45, level ? 3 : 6), (x, k) => {
      const e = Math.abs(x - c) > 0.44;
      return [y(x, 0) + (edge(k, 4) || e ? -0.01 : 0.022), zs[k] * (e ? 0.8 : 1) + 0.012 * noise(x * 3, c, 1, 2)];
    }, 4, C.cream, () => 1);
  } else if (name === "pavement") {
    // Fat paving stones on a dark bed: two rows of four, each a pillow with its edges pressed down.
    g.sweep([-2, 2], (_, k) => [0.035, k - 0.5], 2, C.clay, () => 0.45);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const x0 = -2 + i + 0.02, x1 = x0 + 0.96, z0 = -0.5 + r * 0.5 + 0.02, z1 = z0 + 0.46, up = 0.012 * noise(i * 3.3, r * 5.1, 1, 6);
      const xs = level ? [x0, x0 + 0.08, x1 - 0.08, x1] : [x0, x0 + 0.06, x0 + 0.48, x1 - 0.06, x1], zs = level ? [z0, z0 + 0.08, z1 - 0.08, z1] : [z0, z0 + 0.07, z0 + 0.24, z1 - 0.07, z1];
      const rim = (x: number, k: number) => x === x0 || x === x1 || edge(k, zs.length);
      g.sweep(xs, (x, k) => [rim(x, k) ? 0.03 : 0.08 + up + 0.012 * lump(x, zs[k], 5), zs[k]], zs.length, (i + r) % 2 ? C.paving : C.paving2, (x, k) => (rim(x, k) ? 0.6 : 1));
    }
  } else {
    // A fat rolled coil, its section a rounded bar 0.16 wide.
    const sec: V2[] = [[-0.08, -0.08], [0.06, -0.085], [0.1, -0.05], [0.115, 0], [0.1, 0.05], [0.06, 0.085], [-0.08, 0.08]];
    g.sweep(steps(-2, 2, level ? 8 : 20), (x, k) => { const n = 1 + 0.14 * lump(x, k * 0.1, 7); return [sec[k][0] * (sec[k][0] > 0 ? n : 1), sec[k][1] * n]; }, 7, C.kerb, (_, k) => (edge(k, 7) ? 0.45 : 1));
  }
  return g.mesh();
}
