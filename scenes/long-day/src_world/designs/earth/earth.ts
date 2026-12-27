// What Saguaro Springs' buildings share (houses.ts, shops.ts and towers.ts): soft masses of earth, beam ends,
// timber porches on corbelled posts, brick copings, deep windows in painted frames, domes and bell walls.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts: a point is [t along the front, o out of it, y up].
import type { Batch } from "../../../src/geom.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { frontPt } from "../../../src/shapes.ts";
import { sbArch, sbFlat, sbQ, sbSlope, sbTri, sbWall } from "../../../src/streetblocks.ts";

// A parapet standing up from the front of a wall along `line`, [t, y] from left to right, `th` thick, from y0 up at `o`. Two points at one y make a step's flat, and
// points in an arc a curved gable. 8 triangles a stretch, 4 of them afar.
export function ercGable(F: SbFace, line: readonly (readonly [number, number])[], y0: number, o: number, c: number, th = 0.34) {
  const lid = shade(c, 1.08);
  for (let i = 1; i < line.length; i++) {
    const [a, p] = line[i - 1], [d, q] = line[i];
    if (d - a < 0.01) { if (Math.abs(q - p) > 0.01) kitFineIn(F.s, () => sbWall(F, a, o - th, a, o, q > p ? -1 : 1, 0, Math.min(p, q), Math.max(p, q), c)); continue; }
    if (p > y0) sbTri(F, [a, o, y0], [d, o, Math.max(y0, q)], [a, o, p], [0, 1, 0], c); if (q > y0 || p > y0) sbTri(F, [a, o, y0], [d, o, y0], [d, o, Math.max(y0 + 0.001, q)], [0, 1, 0], c);
    sbSlope(F, [a, o - th, p], [d, o - th, q], [d, o, q], [a, o, p], [-(q - p) / (d - a), 0, 1], lid);
    kitFineIn(F.s, () => sbSlope(F, [a, o - th, y0], [d, o - th, y0], [d, o - th, q], [a, o - th, p], [0, -1, 0], shade(c, 0.92)));
  }
}
// The outline of a stepped parapet from t0 to t1, for ercGable: `n` steps each side up from y to y + rise, the middle flat `mid` of the width.
export function ercSteps(t0: number, t1: number, y: number, rise: number, n: number, mid = 0.4): [number, number][] {
  const w = t1 - t0, run = w * (1 - mid) / 2 / n, up: [number, number][] = [[t0, y]];
  for (let i = 1; i <= n; i++) up.push([t0 + run * i, y + rise * (i - 1) / n], [t0 + run * i, y + rise * i / n]);
  return [...up, ...up.map(([t, h]): [number, number] => [t0 + t1 - t, h]).reverse()];
}
// The outline of a mission's curved gable from t0 to t1, for ercGable: shoulders at y, scooped up to a round head y + rise.
export function ercCurve(t0: number, t1: number, y: number, rise: number): [number, number][] {
  const m = (t0 + t1) / 2, w = (t1 - t0) / 2, half: [number, number][] = [[1, 0], [0.8, 0], [0.7, 0.3], [0.52, 0.45], [0.44, 0.72], [0.24, 0.94], [0, 1]];
  return [...half.map(([k, h]): [number, number] => [m - w * k, y + rise * h]), ...half.slice(0, -1).reverse().map(([k, h]): [number, number] => [m + w * k, y + rise * h])];
}
// A porch or gallery of timber over t0..t1, from the wall at `back` out to `out`: posts under corbels, a beam, and a flat roof whose top is at y. `skip` keeps a
// stretch [t, t] clear of posts (the lane to the door). `bays` posts' spaces. About 12 triangles a post, 2 of them afar.
export function ercPortal(F: SbFace, t0: number, t1: number, back: number, out: number, y0: number, y: number, bays: number, wood: number, roof: number, skip?: readonly [number, number]) {
  const r = 0.12, beam = 0.3, z = y - 0.16, u = z - beam;
  sbQ(F, t0, t1, out, u, z, wood); sbQ(F, t0, t1, out + 0.013, z, y, roof); sbFlat(F, t0, t1, back, out + 0.013, y, shade(roof, 1.05));
  for (const [t, h] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, back, t, out, h, 0, u, y, shade(wood, 0.92));
  kitFineIn(F.s, () => { sbFlat(F, t0, t1, back, out, z, shade(wood, 0.7), -1); sbWall(F, t0, out - 0.01, t1, out - 0.01, 0, -1, u, z, shade(wood, 0.8)); });
  for (let i = 0; i <= bays; i++) {
    const t = t0 + r + 0.03 + (t1 - t0 - 2 * r - 0.06) * i / bays; if (skip && t > skip[0] - r && t < skip[1] + r) continue;
    const o1 = out - 0.05, o0 = o1 - 2 * r; sbQ(F, t - r, t + r, o1, y0, u, wood);
    kitFineIn(F.s, () => {
      sbWall(F, t - r, o0, t - r, o1, -1, 0, y0, u, shade(wood, 0.86)); sbWall(F, t + r, o0, t + r, o1, 1, 0, y0, u, shade(wood, 0.86));
      const a = Math.max(t0, t - 0.5), d = Math.min(t1, t + 0.5); for (const k of [1, -1]) sbSlope(F, [a, o1 + 0.01 + k * 0.01, u], [d, o1 + 0.01 + k * 0.01, u], [t + r, o1 + 0.01 + k * 0.01, u - 0.26], [t - r, o1 + 0.01 + k * 0.01, u - 0.26], [0, k, 0], shade(wood, k > 0 ? 1.12 : 0.8));
      sbWall(F, t - r, o0, t + r, o0, 0, -1, y0, u, shade(wood, 0.8));
    });
  }
}
// A brick coping along the top of a wall: `rows` courses, each a little prouder, with teeth under them. It tops out at y.
export function ercBrick(F: SbFace, t0: number, t1: number, y: number, c: number, rows = 3, at = 0) {
  const h = 0.13; for (let i = 0; i < rows; i++) { const o = at + 0.05 * (rows - i), y1 = y - i * h; sbQ(F, t0, t1, o, y1 - h, y1, shade(c, i % 2 ? 0.88 : 1.04)); }
  const o = at + 0.05 * rows; sbFlat(F, t0, t1, at - 0.3, o, y, shade(c, 1.1));
  kitFineIn(F.s, () => { const n = Math.max(3, Math.round((t1 - t0) / 0.46)), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * (i + 0.2), t0 + w * (i + 0.8), at + 0.03, y - rows * h - 0.16, y - rows * h, c); });
}
// A dome of `r` m on (a, n) of the building's side, from y up `h`, in `ribs` ribs, on a ring that goes `foot` m on down to a roof. 4 triangles a rib and 2 for the ring.
export function ercDome(b: Building, s: Batch, a: number, n: number, y: number, r: number, h: number, c: number, ring: number, ribs = 8, foot = 0) {
  const [x, z] = frontPt(b.side, a, n), P = (i: number, k: number): [number, number, number] => { const q = i / ribs * Math.PI * 2, e = [1, 0.74, 0][k] * r; return [x + Math.cos(q) * e, y + 0.35 + h * [0, 0.68, 1][k], z + Math.sin(q) * e]; };
  for (let i = 0; i < ribs; i++) {
    const m = (i + 0.5) / ribs * Math.PI * 2, H: [number, number, number] = [Math.cos(m), 0.6, Math.sin(m)], [p, q, u, v, t] = [P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), P(i, 2)], d = shade(c, i % 2 ? 1 : 0.95), g: [number, number, number] = [Math.cos(m), 0, Math.sin(m)];
    s.tri(...p, ...q, ...u, d, H); s.tri(...p, ...u, ...v, d, H); s.tri(...v, ...u, ...t, d, H);
    s.tri(p[0], y - foot, p[2], q[0], y - foot, q[2], ...q, ring, g); s.tri(p[0], y - foot, p[2], ...q, ...p, ring, g);
  }
}
// The back of a wall over an arched opening and the underside of the arch: round x with radius r from ys, from the back at `e` out to `o`, up to yt. 24 triangles.
function ercVault(F: SbFace, x: number, r: number, ys: number, yt: number, e: number, o: number, c: number, dark: number, n = 6) {
  const at = (i: number) => [x - Math.cos(Math.PI * i / n) * r, Math.min(yt, ys + Math.sin(Math.PI * i / n) * r)] as const;
  for (let i = 0; i < n; i++) { const [a, p] = at(i), [d, q] = at(i + 1); sbSlope(F, [a, e, p], [d, e, q], [d, e, yt], [a, e, yt], [0, -1, 0], c); sbSlope(F, [a, e, p], [d, e, q], [d, o, q], [a, o, p], [x - (a + d) / 2, 0, ys - (p + q) / 2], dark); }
}
// A bell wall on a parapet: `n` arched openings with a bell in each, over t0..t1 from y up `h`, `th` thick. About 64 triangles an opening, 20 of them afar.
export function ercBells(F: SbFace, t0: number, t1: number, y: number, h: number, n: number, o: number, c: number, bell = 0xb0823c, th = 0.4) {
  const w = (t1 - t0) / n, p = Math.min(0.32, w * 0.24), ys = y + h * 0.5, dark = shade(c, 0.72);
  for (let i = 0; i < n; i++) {
    const a = t0 + w * i, d = a + w, x = (a + d) / 2, r = w / 2 - p;
    for (const [k, e] of [[1, o], [-1, o - th]] as const) { const m = F.s.mark(); for (const [q, v] of [[a, a + p], [d - p, d]] as const) sbWall(F, q, e, v, e, 0, k, y, ys, c); if (k > 0) sbArch(F, a + p, d - p, ys, r, y + h, e, c); else { for (const [q, v] of [[a, a + p], [d - p, d]] as const) sbWall(F, q, e, v, e, 0, -1, ys, y + h, c); ercVault(F, x, r, ys, y + h, e, o, c, dark); } if (k > 0) for (const [q, v] of [[a, a + p], [d - p, d]] as const) sbQ(F, q, v, e, ys, y + h, c); if (k < 0) F.s.fineFrom(m); }
    kitFineIn(F.s, () => { sbWall(F, a + p, o - th, a + p, o, 1, 0, y, ys + r * 0.6, dark); sbWall(F, d - p, o - th, d - p, o, -1, 0, y, ys + r * 0.6, dark); });
    const g = r * 0.62, yb = ys + r * 0.55; for (const k of [1, -1]) sbSlope(F, [x - g, o - th / 2, yb - g * 1.7], [x + g, o - th / 2, yb - g * 1.7], [x + g * 0.55, o - th / 2, yb], [x - g * 0.55, o - th / 2, yb], [0, k, 0], bell);
  }
  sbFlat(F, t0, t1, o - th, o, y + h, shade(c, 1.08)); for (const [t, k] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, o - th, t, o, k, 0, y, y + h, shade(c, 0.94));
}
// A fence of bound poles over t0..t1 with uneven tops, `h` tall. 2 triangles a pole, and afar one band.
export function ercFence(F: SbFace, t0: number, t1: number, o: number, y: number, h: number, c: number) {
  sbQ(F, t0, t1, o, y, y + h * 0.9, shade(c, 0.86)); sbWall(F, t0, o - 0.06, t1, o - 0.06, 0, -1, y, y + h * 0.9, shade(c, 0.8));
  kitFineIn(F.s, () => { const n = Math.round((t1 - t0) / 0.34), w = (t1 - t0) / n; for (let i = 0; i < n; i++) { const k = (i * 7 + 3) % 5; sbQ(F, t0 + w * (i + 0.12), t0 + w * (i + 0.88), o + 0.014, y, y + h * (0.88 + 0.05 * k), shade(c, 0.94 + 0.04 * k)); } });
}
