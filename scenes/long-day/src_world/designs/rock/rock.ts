// What Red Rock's buildings share (houses.ts, shops.ts, towers.ts and hill.ts): boulders at a
// wall's foot, timber gables and the stones of an arch.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { SbFace, SbP3 } from "../../../src/streetblocks.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { hash2 } from "../../../src/rng.ts";
import { sbSlope, sbTri } from "../../../src/streetblocks.ts";

export const RCK_WARM = 0xffc070;   // its lamps' light
// Rocks lying at a wall's foot from t0 to t1, `o` out of it, the biggest r across: 20 triangles each, about one every `every` m. They stand in the lot, so out + r stays under n0.
export function rckRocks(F: SbFace, t0: number, t1: number, o: number, r: number, y: number, c: number, seed: number, every = 1.6) {
  kitFineIn(F.s, () => {
    const n = Math.max(1, Math.floor((t1 - t0) / every));
    for (let i = 0; i < n; i++) {
      const q = r * (0.55 + 0.45 * hash2(i, seed, 1, 73)), t = t0 + (t1 - t0) * (i + 0.3 + 0.4 * hash2(i, seed, 2, 73)) / n, col = shade(c, 0.85 + 0.3 * hash2(i, seed, 3, 73));
      const P = (k: number, w: number, h: number): SbP3 => { const a = (k + 0.3 * hash2(i, seed, k % 5, 74)) / 5 * Math.PI * 2; return [t + Math.cos(a) * w, o + Math.sin(a) * w * 0.8, y + h]; };
      for (let k = 0; k < 5; k++) { const m = (k + 0.5) / 5 * Math.PI * 2, h: SbP3 = [Math.cos(m), Math.sin(m), 0.5]; sbSlope(F, P(k, q, -0.05), P(k + 1, q, -0.05), P(k + 1, q * 0.62, q * 0.85), P(k, q * 0.62, q * 0.85), h, shade(col, 0.9 + 0.04 * k)); sbTri(F, P(k, q * 0.62, q * 0.85), P(k + 1, q * 0.62, q * 0.85), [t, o, y + q * 1.05], [0, 0, 1], shade(col, 1.12)); }
    }
  });
}
// A round arch's ring of wedge-shaped stones over an opening t0..t1 that springs at ys: `w` m deep, at `o`, in two tones by turns. 2 triangles a stone.
export function rckRing(F: SbFace, t0: number, t1: number, ys: number, o: number, w: number, c: number, n = 9) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, P = (i: number, k: number): SbP3 => { const a = Math.PI * i / n; return [m - Math.cos(a) * (r + k), o, ys + Math.sin(a) * (r + k)]; };
  for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], shade(c, i % 2 ? 0.9 : 1.12));
}
