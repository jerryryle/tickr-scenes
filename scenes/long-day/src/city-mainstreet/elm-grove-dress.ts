// What Elm Grove's dressing (src_world/designs/dress/mainstreet-elm-grove.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

export type ElmP = [number, number, number];

// ---- shapes ---------------------------------------------------------------------------------------
// A three-sided bar from p to q, `w` across.
export function elmBar(s: Batch, p: ElmP, q: ElmP, w: number, c: number) { const n0 = s.mark();
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), up = Math.abs(d[1]) > 0.9 * L ? [1, 0, 0] : [0, 1, 0];
  const a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], la = Math.hypot(...a) || 1, u = a.map((v) => v / la);
  const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const at = (o: ElmP, k: number): ElmP => { const t = k * Math.PI * 2 / 3, x = Math.cos(t) * w * 0.6, y = Math.sin(t) * w * 0.6; return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]; };
  for (let k = 0; k < 3; k++) {
    const t = (k + 0.5) * Math.PI * 2 / 3, n: ElmP = [0, 1, 2].map((i) => u[i] * Math.cos(t) + v[i] * Math.sin(t)) as ElmP;
    s.tri(...at(p, k), ...at(p, k + 1), ...at(q, k + 1), c, n, true); s.tri(...at(p, k), ...at(q, k + 1), ...at(q, k), c, n, true);
  }
  s.fineFrom(n0);
}
// A clump of leaves: a 20-sided ball stretched to rx, ry and rz, turned by `a` before it is stretched.
// With `f` 1 or -1 it has only the faces towards that side of z, for one whose other side is buried.
const ELM_T = (1 + Math.sqrt(5)) / 2, ELM_K = Math.hypot(1, ELM_T);
const ELM_V = [[-1, ELM_T, 0], [1, ELM_T, 0], [-1, -ELM_T, 0], [1, -ELM_T, 0], [0, -1, ELM_T], [0, 1, ELM_T], [0, -1, -ELM_T], [0, 1, -ELM_T], [ELM_T, 0, -1], [ELM_T, 0, 1], [-ELM_T, 0, -1], [-ELM_T, 0, 1]].map((v) => v.map((q) => q / ELM_K));
const ELM_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
export function elmClump(s: Batch, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, a: number, f = 0) {
  const co = Math.cos(a), si = Math.sin(a), P = ELM_V.map(([u, v, w]): ElmP => [(co * u + si * w) * rx, v * ry, (co * w - si * u) * rz]);
  for (let i = 0; i < 60; i += 3) {
    const p = P[ELM_F[i]], q = P[ELM_F[i + 1]], r = P[ELM_F[i + 2]];
    if (f * (p[2] + q[2] + r[2]) < -0.6 * rz) continue;
    s.tri(x + p[0], y + p[1], z + p[2], x + q[0], y + q[1], z + q[2], x + r[0], y + r[1], z + r[2], c, [p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]], true);
  }
}
// A light: a bead of `n` sides above and as many below that shines in its own colour after dark, or its upper half (`half` 1).
export function elmBead(s: Batch, x: number, y: number, z: number, r: number, c: number, tag = -6, half = -1, n = 4) { const n0 = s.mark();
  s.aux.set(0, 0, tag);
  for (let k = half; k < 2; k += 2) for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n, b = a + Math.PI * 2 / n, m = (a + b) / 2; s.tri(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x, y + k * r * 1.2, z, c, [Math.cos(m), k, Math.sin(m)], true); }
  s.aux.set(0, 0, -1);
  s.fineFrom(n0);
}

// ---- the works, docks and warehouses ----------------------------------------------------------------
// These are still drawn by the shared code, as plain boxes of a tile each under a flat roof. What is put on them is brick
// piers and stone bands on their walls, and one of several roofs over them, by the building's seed.
//
// A wall's frame takes u along it from its middle, to the right as one looks at it, a height, and how far out of it.
export type ElmFrame = (u: number, y: number, d: number) => ElmP;
export const elmRect = (s: Batch, P: ElmFrame, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A flat piece by its corners in a wall's frame, that faces n there.
export function elmFace(s: Batch, P: ElmFrame, q: readonly ElmP[], n: ElmP, c: number, tag = -1) {
  const o = P(0, 0, 0), e = P(...n), f: ElmP = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], w = q.map((p) => P(...p));
  s.aux.set(0, 0, tag); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true); s.aux.set(0, 0, -1);
}

// ---- what moves -------------------------------------------------------------------------------------
// Where the balloons ride at their tethers, over the blocks beside the streets the trucks drive most. Each
// sways about its place and turns, and kind k of the three has every third place. A third number lifts
// one over the roof under it.
export const ELM_AIR: number[][] = [
  [260, -568], [152, -568], [272, -448, 2], [32, -436], [332, -628], [80, -40, 2], [-88, -436], [152, -436], [-196, -436], [-268, -496], [224, -496, 2], [56, 92, 2], [392, -688], [44, 416], [-136, -182, 4], [-28, -64], [224, -676], [-88, -304], [104, 20], [332, -520], [464, -628], [-64, -160], [-208, -88], [140, -628], [212, -568, 6], [-328, -508], [-196, -268], [92, -508], [380, -604], [-40, 44, 2],
];
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const elmPose1 = (k: number): CityMover["pose"] => (t, i, p) => {
  const j = i * 3 + k, [x, z, up = 0] = ELM_AIR[j];
  p.x = x + Math.sin(t * 0.21 + j) * 3; p.z = z + Math.cos(t * 0.17 + j * 2) * 3; p.y = 19.5 + up + (j * 5) % 3 + Math.sin(t * 0.3 + j) * 1.2; p.scale = 0.75; p.yaw = t * 0.16 + j; p.roll = Math.sin(t * 0.5 + j) * 0.05;
};
export const elmPose2: CityMover["pose"] = (t, i, p) => {
      const [x, z, r] = ELM_LAWNS[Math.floor(i / ELM_RANKS)], a = t * 1.2 / r - (i % ELM_RANKS) * 1.7 / r;
      p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.yaw = -a - Math.PI / 2; p.y = CURB_H + Math.abs(Math.sin(t * 5.4)) * 0.07;
    };
// The college band, in ranks of three, marches round a ring on each of these lawns: its middle and radius.
export const ELM_LAWNS = [[-132, -340, 6], [-187.6, -515.4, 5.6], [228, 76, 6], [-84, -80, 6], [-36, -196, 4.6], [262, -516, 4.4]];
export const ELM_RANKS = 4;
