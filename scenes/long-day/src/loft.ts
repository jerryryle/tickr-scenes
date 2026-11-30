// A lofted shape for the animals (horse.ts, cow.ts): elliptical rings wrapped along a path in the
// xy plane, flat-shaded.
import { Batch } from "./geom.ts";

// A ring of a loft: its middle (x, y, z), its half width across (z) and its half depth in the xy
// plane, square to the loft's path there.
export type LoftRing = [number, number, number, number, number];
type LoftP = [number, number, number];
// ringLoft wraps `rings` along their path with `seg` facets round and caps both ends unless `caps`
// is false. `color` is one colour, or a function giving each triangle's colour from its middle
// (for a coat's markings). Each facet's normal points away from the path's middle there.
export function ringLoft(b: Batch, rings: LoftRing[], seg: number, color: number | ((x: number, y: number, z: number) => number), caps = true) {
  const n = rings.length, pts: LoftP[][] = [], mid: LoftP[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z, w, h] = rings[i], p = rings[Math.max(0, i - 1)], q = rings[Math.min(n - 1, i + 1)];
    let tx = q[0] - p[0], ty = q[1] - p[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const vx = -ty, vy = tx;   // (the path's normal in the xy plane: up along a body, forward down a leg)
    const ring: LoftP[] = [];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      ring.push([x + vx * h * s, y + vy * h * s, z + w * c]);
    }
    pts.push(ring); mid.push([x, y, z]);
  }
  const face: LoftP = [0, 0, 0];
  const tri = (A: LoftP, B: LoftP, C: LoftP, m: LoftP) => {
    face[0] = (A[0] + B[0] + C[0]) / 3 - m[0]; face[1] = (A[1] + B[1] + C[1]) / 3 - m[1]; face[2] = (A[2] + B[2] + C[2]) / 3 - m[2];
    const c = typeof color === "number" ? color : color((A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3);
    b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], c, face);
  };
  const m: LoftP = [0, 0, 0];
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg, A = pts[i][j], B = pts[i + 1][j], C = pts[i + 1][k], D = pts[i][k];
    m[0] = (mid[i][0] + mid[i + 1][0]) / 2; m[1] = (mid[i][1] + mid[i + 1][1]) / 2; m[2] = (mid[i][2] + mid[i + 1][2]) / 2;
    tri(A, B, C, m); tri(A, C, D, m);
  }
  if (!caps) return;
  for (const [i, o] of [[0, 1], [n - 1, n - 2]]) {
    // (A cap faces away from its neighbour ring.)
    for (let j = 0; j < seg; j++) tri(mid[i], pts[i][j], pts[i][(j + 1) % seg], mid[o]);
  }
}
