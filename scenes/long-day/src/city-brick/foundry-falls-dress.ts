// What Foundry Falls' dressing (src_world/designs/dress/brick-foundry-falls.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import { shade } from "../colour.ts";
import type { Batch } from "../geom.ts";

export type FflP = readonly [number, number, number];
export type FflWall = (u: number, y: number, d: number) => FflP;
// A pane is blue-grey by day and shines in a lantern's gold after dark (facade.ts aux.z -5). `i` picks its shade, and one in nine stays dark.
const FFL_PANES = [0x7f9dac, 0x8caab6, 0x7391a2, 0x86a0a8];
export const fflPane = (i: number): [c: number, tag: number] => [FFL_PANES[i % 4], i % 9 === 4 ? -1 : -5];

// ---- shapes ---------------------------------------------------------------------------------------
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d). `pane` makes it glass.
export function fflFace(s: Batch, P: FflWall, q: readonly FflP[], n: FflP, c: number, tag = -1, pane = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  if (pane >= 0) [c, tag] = fflPane(pane);
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
export const fflRect = (s: Batch, P: FflWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tag);

// ---- the landmarks -------------------------------------------------------------------------------------
// A square beam between two points.
export function fflBeam(b: Batch, p: FflP, q: FflP, t: number, c: number) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: FflP, i: number): FflP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
