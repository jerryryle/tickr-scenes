// A power line beside the country drive (countryworld.ts drawPylon): steel lattice towers carrying
// a double circuit, three conductors a side, and an earth wire over their peaks. A tower's body
// tapers from a wide square base to a narrow waist, its four legs braced on each face in X's
// between horizontal girts, and its three cross-arms a side (the middle one the longest) each
// carry an insulator string with a conductor hanging from it. Built once in its own frame (+x along
// the line, +z across it, y 0 the ground at its foot) and stamped into a segment's batch, as
// parkedCar (cars.ts) stamps a parked car.
//
// The wires sag between neighbouring towers. Where a run of towers ends, its wires turn away from
// the road and run off far past the fog (PY_TAIL), so no wire is ever seen ending.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";

const PY_STEEL = 0x9aa0a6, PY_INSUL = 0x6a7a70, PY_WIRE = 0x3a3c40;
// The body's half width at each panel level up to the waist, and above it; the cross-arms' heights
// and reaches; the peak's height; the insulator strings' length.
const PY_LEVELS: [number, number][] = [[-1, 3.7], [0, 3.5], [5, 2.8], [9.5, 2.2], [13.5, 1.7], [17, 1.3], [19.5, 1.1], [23, 1.1], [26.5, 1.1], [29, 0.9]];
const PY_ARMS: [number, number][] = [[19.5, 5.0], [23, 6.2], [26.5, 5.0]];
const PY_PEAK = 31.5, PY_STRING = 2.4;
// How far the wires sag at the middle of a span (per metre of span), and how far a run's wires
// run off past its last tower.
const PY_SAG = 0.03, PY_TAIL = 900;

// A bar from p to q (each [x, y, z]), th thick.
function pyBar(b: Batch, p: number[], q: number[], th: number, color: number) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], run = Math.hypot(dx, dz);
  b.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(run, dy), th, th, color, 0, Math.atan2(-dz, dx), Math.atan2(dy, run));
}

function pyTower(b: Batch) {
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // The legs, and on each face its girts and X bracing panel by panel.
  for (let i = 0; i + 1 < PY_LEVELS.length; i++) {
    const [y0, w0] = PY_LEVELS[i], [y1, w1] = PY_LEVELS[i + 1];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = C[k], [bx, bz] = C[(k + 1) % 4];
      pyBar(b, [ax * w0, y0, az * w0], [ax * w1, y1, az * w1], 0.2, PY_STEEL);
      if (y0 < 0) continue;
      pyBar(b, [ax * w1, y1, az * w1], [bx * w1, y1, bz * w1], 0.1, PY_STEEL);
      pyBar(b, [ax * w0, y0, az * w0], [bx * w1, y1, bz * w1], 0.08, PY_STEEL);
      pyBar(b, [bx * w0, y0, bz * w0], [ax * w1, y1, az * w1], 0.08, PY_STEEL);
    }
  }
  // The footings.
  for (const [cx, cz] of C) b.box(cx * 3.5, 0.1, cz * 3.5, 1.0, 0.4, 1.0, 0x9c9a92);
  // The peak, up from the top of the body to the earth wire's clamp.
  const [yt, wt] = PY_LEVELS[PY_LEVELS.length - 1];
  for (const [cx, cz] of C) pyBar(b, [cx * wt, yt, cz * wt], [0, PY_PEAK, 0], 0.14, PY_STEEL);
  pyBar(b, [-wt, yt + 1.2, 0], [wt, yt + 1.2, 0], 0.08, PY_STEEL); pyBar(b, [0, yt + 1.2, -wt], [0, yt + 1.2, wt], 0.08, PY_STEEL);
  // The cross-arms: two bottom chords from the body's corners to the tip, a top chord from higher
  // up, bracing between them; an insulator string hanging from the tip.
  for (const [y, L] of PY_ARMS) for (const e of [-1, 1]) {
    const w = 1.1, tip = [0, y, e * L];
    for (const sx of [-1, 1]) {
      pyBar(b, [sx * w, y, e * w], tip, 0.12, PY_STEEL);
      pyBar(b, [sx * w, y + 1.8, e * w], [0, y + 0.15, e * L], 0.1, PY_STEEL);
      pyBar(b, [sx * w * 0.55, y, e * (w + (L - w) * 0.45)], [sx * w * 0.55, y + 1.05, e * (w + (L - w) * 0.45)], 0.06, PY_STEEL);
    }
    pyBar(b, [0, y, e * L], [0, y - PY_STRING, e * L], 0.06, PY_STEEL);
    for (let k = 0; k < 7; k++) b.cyl(0, y - 0.35 - k * 0.28, e * L, 0.17, 0.08, PY_INSUL, 8);
  }
}

let pyModel: BatchModel | null = null;
// A tower at (x, z) on the ground under b's dy, its line running along `yaw`.
export function pylonTower(b: Batch, x: number, z: number, yaw: number) {
  if (!pyModel) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; pyTower(t); BATCH.dry = dry;
    pyModel = t.take();
  }
  b.stamp(pyModel, x, 0, z, yaw, 0xffffff, false);
}

// Where a tower holds its wires, in its own frame: the six conductors, then the earth wire.
const PY_HOLDS: [number, number][] = [...PY_ARMS.flatMap(([y, L]): [number, number][] => [[y - PY_STRING, -L], [y - PY_STRING, L]]), [PY_PEAK, 0]];
// A tower's place for its wires: (x, z) in the segment, its ground's height, its line's yaw.
export interface PylonAt { x: number; y: number; z: number; yaw: number }
function pyHold(t: PylonAt, k: number): number[] {
  const [y, w] = PY_HOLDS[k], s = Math.sin(t.yaw), c = Math.cos(t.yaw);
  return [t.x + s * w, t.y + y, t.z + c * w];
}
// One wire from p to q, sagging `sag` at its middle, in `n` straight lengths.
function pySpan(b: Batch, p: number[], q: number[], sag: number, n: number) {
  let prev = p;
  for (let i = 1; i <= n; i++) {
    const t = i / n, pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t), p[2] + (q[2] - p[2]) * t];
    pyBar(b, prev, pt, 0.06, PY_WIRE); prev = pt;
  }
}
// The wires between two neighbouring towers. (Heights are absolute: b's dy is set aside.)
export function pylonSpan(b: Batch, A: PylonAt, B: PylonAt) {
  const keep = b.dy; b.dy = 0;
  const len = Math.hypot(B.x - A.x, B.z - A.z);
  for (let k = 0; k < PY_HOLDS.length; k++) pySpan(b, pyHold(A, k), pyHold(B, k), len * PY_SAG, 8);
  b.dy = keep;
}
// The wires leaving the last tower of a run, off along (dx, dz) (a unit vector) past the fog,
// each sagging to where the next tower would be.
export function pylonTail(b: Batch, A: PylonAt, dx: number, dz: number) {
  const keep = b.dy; b.dy = 0;
  for (let k = 0; k < PY_HOLDS.length; k++) {
    const p = pyHold(A, k);
    pySpan(b, p, [p[0] + dx * PY_TAIL, p[1], p[2] + dz * PY_TAIL], 180 * PY_SAG, 6);
  }
  b.dy = keep;
}
