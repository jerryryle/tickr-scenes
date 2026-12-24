// What Sun Mesa's buildings share (src/streetroadhouses.ts, streetroadshops.ts and streetroadtowers.ts): turned shapes (domes, cones, saucers, barrels),
// outlines cut from a thick board, metal huts, rounded corners, fins, banks of sun panels and shade sails.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { Batch } from "./geom.ts";
import type { Building } from "./streetbuild.ts";
import type { SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { shade } from "./colour.ts";
import { frontPt } from "./shapes.ts";
import { sbFace, sbFlat, sbQ, sbSlope, sbTri, sbWall } from "./streetblocks.ts";

const rdcFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };

// A shape turned about an upright axis at (a, n) of the building's side: `line` is its outline as [radius, height], from the foot up (or, for an underside, inwards as it
// goes down), and `c` one colour or one a band. `seg` sides, `from` and `to` the part of the turn it covers (0 to 1, from the street's right hand round), `squash` its depth over its width.
// 2 triangles a side for each band, 1 where a band ends in a point.
export function rdcTurn(b: Building, s: Batch, a: number, n: number, line: readonly (readonly [number, number])[], c: number | readonly number[], seg = 10, o: { from?: number; to?: number; squash?: number } = {}) {
  const f = o.from ?? 0, e = o.to ?? 1, q = o.squash ?? 1;
  const P = (i: number, r: number, y: number): [number, number, number] => { const w = (f + (e - f) * i / seg) * Math.PI * 2, [x, z] = frontPt(b.side, a + Math.cos(w) * r, n + Math.sin(w) * r * q); return [x, y, z]; }, [mx, mz] = frontPt(b.side, a, n);
  for (let k = 1; k < line.length; k++) {
    const [r0, y0] = line[k - 1], [r1, y1] = line[k], dr = r1 - r0, dy = y1 - y0, col = typeof c === "number" ? c : c[(k - 1) % c.length];
    if (Math.abs(dr) < 1e-4 && Math.abs(dy) < 1e-4) continue;
    for (let i = 0; i < seg; i++) {
      const p = P(i, r0, y0), u = P(i + 1, r0, y0), v = P(i + 1, r1, y1), w = P(i, r1, y1), m = P(i + 0.5, 1, 0), l = Math.hypot(dr, dy), h: [number, number, number] = [(m[0] - mx) * dy / l, -dr / l, (m[2] - mz) * dy / l];
      if (r0 > 1e-3) s.tri(...p, ...u, ...(r1 > 1e-3 ? v : w), col, h);
      if (r1 > 1e-3) s.tri(...p, ...v, ...w, col, h);
    }
  }
}
// Half a dome's outline for rdcTurn, r across its foot and h tall from y, in `n` bands.
export const rdcDome = (r: number, y: number, h: number, n = 3): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const w = i / n * Math.PI / 2; return [i === n ? 0 : r * Math.cos(w), y + h * Math.sin(w)]; });

// An outline cut from a board `th` thick, standing at `o` on a face: `line` is its corners [t, y] in order round it, and `mid` a point that sees every one of them.
// `c` is its front, `edge` its rim, and `back` false leaves its back out. A triangle a corner for each face and 2 for the rim, which goes from afar.
export function rdcCut(F: SbFace, line: readonly (readonly [number, number])[], mid: readonly [number, number], o: number, th: number, c: number, edge = shade(c, 0.8), back = true) {
  const n = line.length;
  for (let i = 0; i < n; i++) {
    const p = line[i], q = line[(i + 1) % n]; sbTri(F, [mid[0], o, mid[1]], [p[0], o, p[1]], [q[0], o, q[1]], [0, 1, 0], c);
    if (back) sbTri(F, [mid[0], o - th, mid[1]], [p[0], o - th, p[1]], [q[0], o - th, q[1]], [0, -1, 0], shade(c, 0.86));
  }
  rdcFine(F.s, () => {
    for (let i = 0; i < n; i++) {
      const p = line[i], q = line[(i + 1) % n], dt = q[0] - p[0], dy = q[1] - p[1], k = dy * ((p[0] + q[0]) / 2 - mid[0]) - dt * ((p[1] + q[1]) / 2 - mid[1]) < 0 ? -1 : 1;
      sbSlope(F, [p[0], o - th, p[1]], [q[0], o - th, q[1]], [q[0], o, q[1]], [p[0], o, p[1]], [dy * k, 0, -dt * k], edge);
    }
  });
}
// Outlines for rdcCut: a star of `n` points and a round.
export const rdcStar = (t: number, y: number, r: number, n = 5, inner = 0.42): [number, number][] => Array.from({ length: n * 2 }, (_, i) => { const w = Math.PI / 2 + i * Math.PI / n, k = i % 2 ? r * inner : r; return [t + Math.cos(w) * k, y + Math.sin(w) * k]; });
export const rdcDisc = (t: number, y: number, r: number, n = 10, squash = 1): [number, number][] => Array.from({ length: n }, (_, i) => { const w = (i + 0.5) / n * Math.PI * 2; return [t + Math.cos(w) * r, y + Math.sin(w) * r * squash]; });

// A metal hut over R from y0, its round roof `h` tall: `along` the street, so that its long side shows, or else end-on with a round gable `end` in colour. Its skin is `c`
// with ribs of a darker tone every 1.6 m or so, which go from afar. Its ends are flat walls: a door or a window is drawn on them after it.
export function rdcHut(b: Building, s: Batch, R: SbRect, y0: number, h: number, c: number, end: number, along = false, n = 8) {
  const F = sbFace(b, s, R, 0), L = F.L, D = R.n1 - R.n0, S = along ? D : L, W = along ? L : D;
  const at = (i: number): [number, number] => { const w = Math.PI * i / n; return [S / 2 - Math.cos(w) * S / 2, y0 + Math.sin(w) * h]; };
  const P = (u: number, y: number, w: number): SbP3 => (along ? [w, -u, y] : [u, -w, y]), H = (u: number, y: number): SbP3 => (along ? [0, -u, y] : [u, 0, y]);
  for (let i = 0; i < n; i++) {
    const [u0, v0] = at(i), [u1, v1] = at(i + 1), m = (i + 0.5) / n * Math.PI, g = H(-Math.cos(m), Math.sin(m) * 1.2);
    sbSlope(F, P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, W), P(u0, v0, W), g, shade(c, i % 2 ? 0.96 : 1.03));
    for (const [w, k] of [[0, 1], [W, -1]] as const) sbTri(F, P(S / 2, y0, w), P(u0, v0, w), P(u1, v1, w), along ? [-k, 0, 0] : [0, k, 0], end);
    rdcFine(s, () => {
      const q = Math.max(2, Math.round(W / 1.6)), O = (u: number, v: number): [number, number] => [S / 2 + (u - S / 2) * 1.012, y0 + (v - y0) * 1.012 + 0.02], [a0, c0] = O(u0, v0), [a1, c1] = O(u1, v1);
      for (let j = 1; j < q; j++) { const w = W * j / q; sbSlope(F, P(a0, c0, w - 0.07), P(a1, c1, w - 0.07), P(a1, c1, w + 0.07), P(a0, c0, w + 0.07), g, shade(c, 0.8)); }
    });
  }
}
// A quarter-round corner of radius r on the front at t (its flat side starts there), from y0 to y1, turning back at the left end (`dir` -1) or the right (1), in `n` flat faces.
// `bands` paints it in stripes from the foot up, each [height, colour]. Its top is `lid`.
export function rdcRound(F: SbFace, t: number, r: number, dir: 1 | -1, y0: number, y1: number, c: number, n = 5, lid = shade(c, 1.05), bands: readonly (readonly [number, number])[] = []) {
  const p = (i: number, k = r): [number, number] => { const w = i / n * Math.PI / 2; return [t + dir * Math.sin(w) * k, -r + Math.cos(w) * k]; };
  const rows: [number, number, number][] = []; let y = y0; for (const [h, q] of bands) { if (y + h >= y1) break; rows.push([y, y + h, q]); y += h; } rows.push([y, y1, c]);
  for (let i = 0; i < n; i++) {
    const [a, o0] = p(i), [e, o1] = p(i + 1), m = (i + 0.5) / n * Math.PI / 2;
    for (const [u, v, q] of rows) sbWall(F, a, o0, e, o1, dir * Math.sin(m), Math.cos(m), u, v, q);
    sbTri(F, [t, -r, y1], [a, o0, y1], [e, o1, y1], [0, 0, 1], lid);
  }
}
// A fin standing out from a face at t, from `back` to `out` at its foot y0 and to `tip` at its top y1, `th` thick.
export function rdcFin(F: SbFace, t: number, back: number, out: number, tip: number, y0: number, y1: number, c: number, th = 0.16) {
  const h = th / 2; for (const k of [-1, 1]) sbSlope(F, [t + h * k, back, y0], [t + h * k, out, y0], [t + h * k, tip, y1], [t + h * k, back, y1], [k, 0, 0], shade(c, k < 0 ? 0.92 : 1));
  sbSlope(F, [t - h, out, y0], [t + h, out, y0], [t + h, tip, y1], [t - h, tip, y1], [0, y1 - y0, out - tip], shade(c, 1.1)); sbWall(F, t - h, back, t + h, back, 0, -1, y0, y1, shade(c, 0.86)); if (out > 0.05) sbFlat(F, t - h, t + h, Math.max(0, back), out, y0, shade(c, 0.74), -1); if (Math.abs(tip - back) > 0.02) sbFlat(F, t - h, t + h, Math.min(back, tip), Math.max(back, tip), y1, c);
}
// A bank of sun panels over t0..t1, from `back` at height yb down (or up) to `out` at yo, `th` thick, in a frame `fr`: dark blue glass above in panels about `every` m wide, and
// a pale slatted underside. Its posts are the caller's. 14 triangles and 4 a joint, 12 of them afar.
export function rdcSun(F: SbFace, t0: number, t1: number, back: number, yb: number, out: number, yo: number, fr = 0xe8ecee, every = 1.7, th = 0.14, glass = 0x1c3f7a) {
  const up: SbP3 = [0, (yb - yo) / (out - back), 1], dn: SbP3 = [0, -up[1], -1], P = (t: number, k: number, d: number): SbP3 => [t, back + (out - back) * k, yb + (yo - yb) * k + d];
  sbSlope(F, P(t0, 0, 0), P(t1, 0, 0), P(t1, 1, 0), P(t0, 1, 0), up, glass); sbSlope(F, P(t0, 0, -th), P(t1, 0, -th), P(t1, 1, -th), P(t0, 1, -th), dn, shade(fr, 1.25));
  sbQ(F, t0, t1, out, yo - th, yo, fr); sbWall(F, t0, back, t1, back, 0, -1, yb - th, yb, fr); for (const [t, k] of [[t0, -1], [t1, 1]] as const) sbSlope(F, P(t, 0, -th), P(t, 1, -th), P(t, 1, 0), P(t, 0, 0), [k, 0, 0], fr);
  rdcFine(F.s, () => {
    const n = Math.max(1, Math.round((t1 - t0) / every)), w = 0.05; for (let i = 0; i <= n; i++) { const t = Math.min(t1 - w, Math.max(t0 + w, t0 + (t1 - t0) * i / n)); sbSlope(F, P(t - w, 0, 0.015), P(t + w, 0, 0.015), P(t + w, 1, 0.015), P(t - w, 1, 0.015), up, fr); }
    sbSlope(F, P(t0, 0.48, 0.027), P(t1, 0.48, 0.027), P(t1, 0.52, 0.027), P(t0, 0.52, 0.027), up, fr);
  });
}
// A shade sail between three or four corners, sagging to its middle, seen from both sides. 6 or 8 triangles.
export function rdcSail(F: SbFace, corners: readonly SbP3[], c: number, sag = 0.25) {
  const n = corners.length, m: [number, number, number] = [0, 0, 0]; for (const p of corners) for (let i = 0; i < 3; i++) m[i] += p[i] / n; m[2] -= sag;
  for (let i = 0; i < n; i++) { const p = corners[i], q = corners[(i + 1) % n]; sbTri(F, m, p, q, [0, 0, 1], shade(c, i % 2 ? 0.94 : 1.04)); sbTri(F, [m[0], m[1], m[2] - 0.02], [p[0], p[1], p[2] - 0.02], [q[0], q[1], q[2] - 0.02], [0, 0, -1], shade(c, 0.78)); }
}
// Bright panels over a wall from t0 to t1 and y0 to y1, in `nt` by `ny`: `pick` gives each its colour. Each stands at `o`, a joint's width from the next over a ground `gap`.
export function rdcPanels(F: SbFace, t0: number, t1: number, y0: number, y1: number, nt: number, ny: number, o: number, gap: number, pick: (i: number, j: number) => number, joint = 0.05) {
  const w = (t1 - t0) / nt, h = (y1 - y0) / ny; sbQ(F, t0, t1, o, y0, y1, gap);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nt; i++) sbQ(F, t0 + w * i + joint, t0 + w * (i + 1) - joint, o + 0.014, y0 + h * j + joint, y0 + h * (j + 1) - joint, pick(i, j));
}
