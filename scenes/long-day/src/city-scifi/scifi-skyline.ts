// Overpost's skyline: more of the town in the mist, in its own outlines. They are stamps on edge, pipe organs, villages on stalks, twisted towers,
// bell-roofed lofts and a few plain blocks to rest the eye.
import type { Batch } from "../geom.ts";
import { PO_LOOK } from "./scifi-palette.ts";

// `glow` takes its lit windows, which show after dark.
export function scifiSkyline(b: Batch, glow: Batch, rnd: () => number, R: number, haze: (k: number, far: number) => number) {
  for (let i = 0; i < 84; i++) {
    const a = (i + rnd() * 0.9) / 84 * Math.PI * 2, d = R + rnd() * 220, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 60 + rnd() ** 2 * 150, w = 24 + rnd() * 18, c = haze(0.8 + rnd() * 0.35, (d - R) / 220), kind = rnd(), n0 = b.mark();
    // (`u` m along the horizon from the building's middle. The skyline is unlit, so each piece is flat and faces the town.)
    const on = (u: number): [number, number] => [x - Math.sin(a) * u, z + Math.cos(a) * u];
    const flat = (P: [number, number][]) => b.poly(P.map(([u, y]) => { const [px, pz] = on(u); return [px, y, pz]; }), null, c);
    const box = (u: number, y: number, wide: number, high: number) => flat([[u - wide / 2, y - high / 2], [u + wide / 2, y - high / 2], [u + wide / 2, y + high / 2], [u - wide / 2, y + high / 2]]);
    const peak = (u: number, y: number, wide: number, high: number) => flat(high > 0 ? [[u - wide / 2, y], [u + wide / 2, y], [u, y + high]] : [[u, y + high], [u + wide / 2, y], [u - wide / 2, y]]);
    if (kind < 0.2) {         // a stamp: a slab with a toothed edge
      box(0, h / 2, w, h); for (let k = 0; k < 6; k++) box((k / 5 - 0.5) * (w - 3), h + 1.5, 3.4, 4);
      for (let k = 1; k * 9 < h - 20; k++) for (const s of [-1, 1]) box(s * w / 2, h - k * 9, 4, 4);
    } else if (kind < 0.38) {  // a pipe organ
      for (let k = 0; k < 5; k++) { const u = (k - 2) * w * 0.26, q = h * (1 - Math.abs(k - 2) * 0.17); box(u, q / 2, w * 0.24, q); peak(u, q, w * 0.24, 6); }
      box(0, h * 0.16, w * 1.4, h * 0.32);
    } else if (kind < 0.56) {  // a village on stalks
      for (const [u, q] of [[-w * 0.6, 0.7], [0, 1], [w * 0.65, 0.55]]) { const y = h * q; box(u, y / 2, 4, y); peak(u, y + 1.5, w * 0.68, -9); box(u, y + 5, w * 0.36, 8); peak(u, y + 8.5, w * 0.55, 9); }
    } else if (kind < 0.72) {  // a twisted tower
      const n = 9; for (let k = 0; k < n; k++) box(0, (k + 0.5) * h / n, w * (0.8 - k * 0.035) * (Math.abs(Math.cos(k * 0.16)) + Math.abs(Math.sin(k * 0.16))), h / n + 0.5);
      peak(0, h, w * 0.6, 15);
    } else if (kind < 0.86) {  // a loft that overhangs its shaft, under a bell of a roof
      box(0, h * 0.4, w * 0.55, h * 0.8); box(0, h * 0.86, w, h * 0.16); peak(0, h * 0.94, w * 1.24, 18); box(w * 0.36, h, 4, h * 0.3);
    } else { box(0, h * 0.3, w, h * 0.6); box(w * 0.2, h * 0.68, w * 0.5, h * 0.2); }
    for (let k = 0; k < 5; k++) {
      const [px, pz] = on((rnd() - 0.5) * w * 0.45), y = h * (0.2 + 0.55 * rnd()), g = 1.7, dx = -Math.sin(a) * g, dz = Math.cos(a) * g, qx = px - Math.cos(a) * 16, qz = pz - Math.sin(a) * 16;
      glow.poly([[qx - dx, y - g, qz - dz], [qx + dx, y - g, qz + dz], [qx + dx, y + g, qz + dz], [qx - dx, y + g, qz - dz]], null, k % 4 ? PO_LOOK.windows[0] : PO_LOOK.neonA);
    }
    b.shadeFrom(n0, 0, h, 1.16, 0.96);   // (paler where it stands in the mist)
  }
}
