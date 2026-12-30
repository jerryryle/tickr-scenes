/**
 * Distance functions: how far a point is from a shape, negative inside it. The sculptor meshes most shapes
 * directly, and asks their distances only for the creases between pieces and for which faces are buried.
 */
export type V3 = [number, number, number];
export type V2 = [number, number];
export type Field = (x: number, y: number, z: number) => number;
/** The least x, y, z and the greatest. */
export type Box = [number, number, number, number, number, number];

/** One repeatable number in 0..1 from any numbers. A piece is seeded from its place, so adding one leaves the others alone. */
export function hash(...v: number[]): number {
  let h = 0x9e3779b9;
  for (const n of v) { h = Math.imul(h ^ Math.round(n * 1000), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
  return (h >>> 0) / 4294967296;
}

function corner(i: number, j: number, k: number, seed: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177) ^ Math.imul(seed | 0, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
/** Smooth noise in -1..1, one feature a unit. */
export function noise(x: number, y: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), ease = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const u = ease(x - i), v = ease(y - j), w = ease(z - k), edge = (dj: number, dk: number) => mix(corner(i, j + dj, k + dk, seed), corner(i + 1, j + dj, k + dk, seed), u);
  return mix(mix(edge(0, 0), edge(1, 0), v), mix(edge(0, 1), edge(1, 1), v), w);
}

/** The signed distance from a point to a closed polygon in the plane. */
export function polygon(pts: V2[]): (x: number, y: number) => number {
  return (x, y) => {
    let best = Infinity, inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey;
      const t = l ? Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / l)) : 0;
      best = Math.min(best, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2);
      if (ay > y !== by > y && x < ax + (ex * (y - ay)) / ey) inside = !inside;
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best);
  };
}
/** The distance to a row of round links whose radius runs along it. */
export function chain(pts: V3[], radius: (t: number) => number): Field {
  const n = pts.length - 1;
  return (x, y, z) => {
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], l = ex * ex + ey * ey + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / l));
      best = Math.min(best, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) - radius((i + t) / n));
    }
    return best;
  };
}

/** The lesser of two distances, eased over k where they are close, so the shapes flow together. */
export const soften = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * h * k / 6; };

export const grow = (b: Box, r: number): Box => [b[0] - r, b[1] - r, b[2] - r, b[3] + r, b[4] + r, b[5] + r];
export const join = (bs: Box[]): Box => [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? Math.min : Math.max)(...bs.map((b) => b[i]))) as Box;
export const bounds = (p: ArrayLike<number>): Box => {
  const b: Box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < b[k]) b[k] = p[i]; if (p[i] > b[k + 3]) b[k + 3] = p[i]; }
  return b;
};
/** The distance from a point to a box, 0 inside. */
export const outside = (b: Box, x: number, y: number, z: number): number =>
  Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]), Math.max(b[2] - z, 0, z - b[5]));
