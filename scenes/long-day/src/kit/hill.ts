// What the hill houses of several styles are drawn with.
// A function's K is the style's own record of the building it draws. It names the fields the function reads, so any style's fits.
import type { Batch } from "../geom.ts";
import type { SbFace, SbP3 } from "../streetblocks.ts";
import { shade } from "../colour.ts";
import { sbFlat, sbPt, sbQ, sbWall } from "../streetblocks.ts";
import { kitFine } from "./kit.ts";

export type HillP = readonly [p: number, n: number, y: number];

export const HILL_WARM = 0xb07a3c;
export const hillPt = (q: HillP): SbP3 => [q[0], -q[1], q[2]];
export const hillMix = (a: HillP, b: HillP, u: number): HillP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
// One side of the house, 0 the front, 1 the end at p = 0, 2 the end at p = w and 3 the back, moved in by `pos` m. Its t is p on the front and back and n on the ends.
export function hillSide(K: { F: SbFace; d: number; w: number }, side: number, pos: number): SbFace {
  const F = K.F, da = F.da;
  if (side === 0) return { ...F, n: F.n + pos };
  if (side === 3) return { ...F, n: F.n + K.d - pos, on: 1 };
  return { ...F, a: side === 1 ? F.a + da * pos : F.a + da * (K.w - pos), da: 0, dn: 1, oa: side === 1 ? -da : da, on: 0, L: K.d };
}
// A triangle that carries the batch's aux, so that it glows after dark, and a level board of it seen from below: a porch's lamplit ceiling.
export function hillLit(K: { F: SbFace; s: Batch }, p: HillP, q: HillP, r: HillP, h: SbP3, c: number) {
  const F = K.F, P = sbPt(F, p[0], -p[1]), Q = sbPt(F, q[0], -q[1]), R = sbPt(F, r[0], -r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  K.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function hillBox(K: { F: SbFace }, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, c);
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const hillSlim = (K: { F: SbFace; s: Batch }, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top = c) => { hillBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => hillBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
export function hillCeil(K: { s: Batch; F: SbFace }, p0: number, p1: number, n0: number, n1: number, y: number, c = HILL_WARM) {
  if (p1 - p0 < 0.05 || n1 - n0 < 0.05) return;
  kitFine(K, () => { K.s.aux.set(0, 0, -6); hillLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], c); hillLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], c); K.s.aux.set(0, 0, -1); });
}
