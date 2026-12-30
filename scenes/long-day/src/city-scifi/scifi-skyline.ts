// Overpost's skyline: more of the town in the mist, in its own outlines. They are bulbs on stems, saucers stacked on a mast, domes, spires through
// a hoop, twin towers joined by bridges, and a few plain blocks to rest the eye.
import type { Batch } from "../geom.ts";
import { PO_LOOK } from "./scifi-palette.ts";

// `glow` takes its lit windows, which show after dark.
export function scifiSkyline(b: Batch, glow: Batch, rnd: () => number, R: number, haze: (k: number, far: number) => number) {
  for (let i = 0; i < 84; i++) {
    const a = (i + rnd() * 0.9) / 84 * Math.PI * 2, d = R + rnd() * 220, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 60 + rnd() ** 2 * 150, w = 24 + rnd() * 18, c = haze(0.8 + rnd() * 0.35, (d - R) / 220), kind = rnd(), n0 = b.mark();
    // (`u` m along the horizon from the building's middle. The skyline is unlit, so each piece is flat and faces the town.)
    const on = (u: number): [number, number] => [x - Math.sin(a) * u, z + Math.cos(a) * u];
    const flat = (P: [number, number][]) => b.poly(P.map(([u, y]) => { const [px, pz] = on(u); return [px, y, pz]; }), null, c);
    // (A shaft from y0 to y1, w0 wide at its foot and w1 at its top.)
    const shaft = (u: number, y0: number, y1: number, w0: number, w1 = w0) => flat([[u - w0 / 2, y0], [u + w0 / 2, y0], [u + w1 / 2, y1], [u - w1 / 2, y1]]);
    const mast = (u: number, y: number, high: number, wide = 2.6) => flat([[u - wide / 2, y], [u + wide / 2, y], [u, y + high]]);
    const round = (u: number, y: number, rx: number, ry: number, n = 10) => flat(Array.from({ length: n }, (_, k) => { const q = (k + 0.5) / n * 2 * Math.PI; return [u + Math.cos(q) * rx, y + Math.sin(q) * ry]; }));
    const dome = (u: number, y: number, rx: number, ry: number, n = 6) => flat(Array.from({ length: n + 1 }, (_, k) => { const q = k / n * Math.PI; return [u + Math.cos(q) * rx, y + Math.sin(q) * ry]; }));
    const saucer = (u: number, y: number, rx: number, ry: number) => flat([[u - rx, y], [u - rx * 0.45, y - ry], [u + rx * 0.45, y - ry], [u + rx, y], [u + rx * 0.4, y + ry], [u - rx * 0.4, y + ry]]);
    const rows: [number, number, number][] = [];   // where it has rows of windows: how far along, how high and how wide
    if (kind < 0.2) {          // a bulb on a stem, over a smaller saucer
      const y = h * 0.8, r = w * 0.66;
      shaft(0, 0, y, w * 0.62, w * 0.3); round(0, y, r, r * 0.86); saucer(0, h * 0.44, w * 0.62, 4.4); mast(0, y + r * 0.7, 24);
      rows.push([0, y, r * 1.5], [0, y - r * 0.36, r * 1.1], [0, h * 0.44, w * 0.7]);
    } else if (kind < 0.4) {   // saucers stacked on a mast
      shaft(0, 0, h, w * 0.5, w * 0.24); mast(0, h, 22);
      for (const [q, r] of [[0.46, 0.6], [0.7, 0.86], [0.95, 0.52]]) { saucer(0, h * q, w * r, w * r * 0.26); rows.push([0, h * q, w * r * 1.5]); }
    } else if (kind < 0.56) {  // a large dome and a small one, with a tower behind them
      const y = h * 0.34, s = i % 2 ? 1 : -1;
      shaft(0, 0, y, w * 1.3); dome(0, y - 1, w * 0.65, w * 0.62, 8); shaft(s * w * 0.78, 0, h * 0.62, w * 0.2, w * 0.14); saucer(s * w * 0.78, h * 0.62, w * 0.26, 3.4); mast(s * w * 0.78, h * 0.62, 26); mast(0, y + w * 0.58, 16);
      rows.push([0, y, w * 1.1], [0, y * 0.66, w * 0.8], [s * w * 0.78, h * 0.62, w * 0.34]);
    } else if (kind < 0.7) {   // a spire through a hoop
      const y = h * 0.62, r = w * 0.8, n = 9, at = (k: number, q: number): [number, number] => [Math.cos(k / n * 2 * Math.PI) * r * q, y + Math.sin(k / n * 2 * Math.PI) * r * q];
      shaft(0, 0, h, w * 0.64, w * 0.2); mast(0, h, 26, w * 0.2); for (let k = 0; k < n; k++) flat([at(k, 0.78), at(k, 1), at(k + 1, 1), at(k + 1, 0.78)]);
      rows.push([0, y, r * 1.5], [0, h * 0.2, w * 0.2], [0, y + r * 0.89, r * 0.5]);
    } else if (kind < 0.86) {  // twin towers with round tops, joined by bridges
      const u = w * 0.5, r = w * 0.2, q = h * 0.74;
      shaft(-u, 0, h, r * 2); dome(-u, h - 0.5, r, r * 1.3, 5); shaft(u, 0, q, r * 2); dome(u, q - 0.5, r, r * 1.3, 5); mast(-u, h + r, 18);
      for (const y of [0.36, 0.62]) { shaft(0, h * y - 2, h * y + 2, w * 0.8); rows.push([0, h * y, w * 0.5]); }
      rows.push([-u, h * 0.9, r * 1.2]);
    } else { shaft(0, 0, h * 0.56, w, w * 0.86); dome(0, h * 0.56 - 0.5, w * 0.43, w * 0.16, 5); mast(w * 0.2, h * 0.56 + 3, 16); rows.push([0, h * 0.5, w * 0.6], [0, h * 0.36, w * 0.6]); }
    // Its windows, in rows that hold what is lit, a little nearer than the building.
    for (let k = 0; k < 5; k++) {
      const [ru, y, wide] = rows[k % rows.length], long = Math.max(1.4, wide * (k < rows.length ? 0.32 : 0.12) * (0.6 + 0.8 * rnd())), g = 1.1, [px, pz] = on(ru + (rnd() - 0.5) * Math.max(0, wide - 2 * long)), dx = -Math.sin(a) * long, dz = Math.cos(a) * long, qx = px - Math.cos(a) * 16, qz = pz - Math.sin(a) * 16;
      glow.poly([[qx - dx, y - g, qz - dz], [qx + dx, y - g, qz + dz], [qx + dx, y + g, qz + dz], [qx - dx, y + g, qz - dz]], null, k % 4 ? PO_LOOK.windows[0] : i % 2 ? PO_LOOK.neonA : PO_LOOK.neonB);
    }
    b.shadeFrom(n0, 0, h, 1.16, 0.96);   // (paler where it stands in the mist)
  }
}
