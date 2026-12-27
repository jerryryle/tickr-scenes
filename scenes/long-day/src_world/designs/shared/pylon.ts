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
import { Batch } from "../../../src/geom.ts";
import { PY_ARMS, PY_PEAK, PY_STRING, pyBar } from "../../../src/pylon.ts";

const PY_STEEL = 0x9aa0a6, PY_INSUL = 0x6a7a70;
// The body's half width at each panel level up to the waist, and above it; the cross-arms' heights
// and reaches; the peak's height; the insulator strings' length.
const PY_LEVELS: [number, number][] = [[-1, 3.7], [0, 3.5], [5, 2.8], [9.5, 2.2], [13.5, 1.7], [17, 1.3], [19.5, 1.1], [23, 1.1], [26.5, 1.1], [29, 0.9]];
export function pyTower(b: Batch) {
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
