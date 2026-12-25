// What Red Rock's buildings share (src/streetrockhouses.ts, streetrockshops.ts, streetrocktowers.ts and streetrockhill.ts): boulders at a
// wall's foot, timber gables and the stones of an arch.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { Batch } from "./geom.ts";
import type { SbFace, SbP3 } from "./streetblocks.ts";
import { shade } from "./colour.ts";
import { hash2 } from "./rng.ts";
import { sbSlope, sbTri, sbWall } from "./streetblocks.ts";

export const RCK_WARM = 0xffc070;   // its lamps' light
const rckFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };

// Rocks lying at a wall's foot from t0 to t1, `o` out of it, the biggest r across: 20 triangles each, about one every `every` m. They stand in the lot, so out + r stays under n0.
export function rckRocks(F: SbFace, t0: number, t1: number, o: number, r: number, y: number, c: number, seed: number, every = 1.6) {
  rckFine(F.s, () => {
    const n = Math.max(1, Math.floor((t1 - t0) / every));
    for (let i = 0; i < n; i++) {
      const q = r * (0.55 + 0.45 * hash2(i, seed, 1, 73)), t = t0 + (t1 - t0) * (i + 0.3 + 0.4 * hash2(i, seed, 2, 73)) / n, col = shade(c, 0.85 + 0.3 * hash2(i, seed, 3, 73));
      const P = (k: number, w: number, h: number): SbP3 => { const a = (k + 0.3 * hash2(i, seed, k % 5, 74)) / 5 * Math.PI * 2; return [t + Math.cos(a) * w, o + Math.sin(a) * w * 0.8, y + h]; };
      for (let k = 0; k < 5; k++) { const m = (k + 0.5) / 5 * Math.PI * 2, h: SbP3 = [Math.cos(m), Math.sin(m), 0.5]; sbSlope(F, P(k, q, -0.05), P(k + 1, q, -0.05), P(k + 1, q * 0.62, q * 0.85), P(k, q * 0.62, q * 0.85), h, shade(col, 0.9 + 0.04 * k)); sbTri(F, P(k, q * 0.62, q * 0.85), P(k + 1, q * 0.62, q * 0.85), [t, o, y + q * 1.05], [0, 0, 1], shade(col, 1.12)); }
    }
  });
}
// A gabled roof whose ridge runs back from a face: over t0..t1, its eaves at y and its ridge `rise` over them at `at` (a share of the width), from `out` in front to `-back` behind. It is `th` thick, with
// a dark soffit. Its gable end is filled at o = 0 with `end` (null: left open), and `truss` puts timbers on it at the roof's edge. 14 triangles, 40 for the timbers, which go from afar.
export function rckGable(F: SbFace, t0: number, t1: number, y: number, rise: number, out: number, back: number, roof: number, end: number | null, truss: number | null = null, at = 0.5, th = 0.22) {
  const m = t0 + (t1 - t0) * at, e = 0.3, sl = (t: number) => (t === m ? rise : t < m ? -e * rise / (m - t0) : -e * rise / (t1 - m)), P = (t: number, o: number, d = 0): SbP3 => [t, o, y + sl(t) + d];
  for (const t of [t0 - e, t1 + e]) {
    const k = t < m ? -1 : 1, h: SbP3 = [k * rise, 0, Math.abs(t - m)], g: SbP3 = [-k * rise, 0, -Math.abs(t - m)];
    sbSlope(F, P(t, out, th), P(m, out, th), P(m, -back, th), P(t, -back, th), h, shade(roof, k < 0 ? 1.06 : 0.94)); sbSlope(F, P(t, out), P(m, out), P(m, -back), P(t, -back), g, shade(roof, 0.55));
    for (const [o, q] of [[out, 1], [-back, -1]] as const) sbSlope(F, P(t, o), P(m, o), P(m, o, th), P(t, o, th), [0, q, 0], shade(truss ?? roof, 0.9)); sbSlope(F, P(t, out), P(t, -back), P(t, -back, th), P(t, out, th), [k, 0, 0], shade(roof, 0.8));
  }
  if (end !== null) for (const [o, q] of [[0, 1], [-back + 0.02, -1]] as const) sbTri(F, [t0, o, y], [t1, o, y], [m, o, y + rise], [0, q, 0], end);
  if (end !== null) rckFine(F.s, () => sbWall(F, t0, -back + 0.02, t1, -back + 0.02, 0, -1, y - 0.09, y, end));   // (its back end comes lower, inside the wall under it, whose open top would show behind it)
  if (truss !== null) rckFine(F.s, () => {
    const o = out - 0.1, w = 0.13, bar = (p: readonly [number, number], q: readonly [number, number]) => { const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy), a = -dy / l * w, u = dt / l * w; for (const [f, k] of [[o, 1], [o - 0.2, -1]] as const) sbSlope(F, [p[0] + a, f, p[1] + u], [q[0] + a, f, q[1] + u], [q[0] - a, f, q[1] - u], [p[0] - a, f, p[1] - u], [0, k, 0], truss); sbSlope(F, [p[0] - a, o, p[1] - u], [q[0] - a, o, q[1] - u], [q[0] - a, o - 0.2, q[1] - u], [p[0] - a, o - 0.2, p[1] - u], [0, 0, -1], shade(truss, 0.7)); };
    bar([t0, y + 0.1], [t1, y + 0.1]); bar([m, y + 0.1], [m, y + rise - 0.1]); for (const t of [t0, t1]) bar([t + (m - t) * 0.42, y + 0.1], [m, y + rise * 0.62]);
  });
}
// A round arch's ring of wedge-shaped stones over an opening t0..t1 that springs at ys: `w` m deep, at `o`, in two tones by turns. 2 triangles a stone.
export function rckRing(F: SbFace, t0: number, t1: number, ys: number, o: number, w: number, c: number, n = 9) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, P = (i: number, k: number): SbP3 => { const a = Math.PI * i / n; return [m - Math.cos(a) * (r + k), o, ys + Math.sin(a) * (r + k)]; };
  for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], shade(c, i % 2 ? 0.9 : 1.12));
}
