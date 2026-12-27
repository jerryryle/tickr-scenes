// What Gray Haven's dressing (src_world/designs/dress/port-gray-haven.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import type { Recipe } from "../contents.ts";
import { Batch } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";

// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it, and starts with "~" if it is too fine to be seen from afar
// (Batch.fineFrom).
export const gryModels = new Map<string, BatchModel>();
export type GryP = readonly [number, number, number];

// ---- walls --------------------------------------------------------------------------------------
// The pieces of the dressing script that a mover stands on, one kind at a time.
// A GryAt gives the point u m to the right and y m up on a wall and d m out of it. What lies behind the wall, such as its roof,
// has a d below 0.
export type GryAt = (u: number, y: number, d: number) => GryP;
// A flat convex face by its corners [u, y, d] in turn, whichever way round, that faces n. A face of four may carry a tile, `nu`
// across its first edge and `nv` up its second.
export function gryPlate(s: Batch, P: GryAt, q: readonly GryP[], n: GryP, c: number, tile = -1, nu = 1, nv = 1) {
  const o = P(0, 0, 0), t = P(...n), f: GryP = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], w = q.map((p) => P(...p));
  if (tile < 0 || q.length !== 4) { s.aux.set(0, 0, tile); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true); s.aux.set(0, 0, -1); return; }
  const [a, b, , e] = w, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
  const out = (u[1] * v[2] - u[2] * v[1]) * f[0] + (u[2] * v[0] - u[0] * v[2]) * f[1] + (u[0] * v[1] - u[1] * v[0]) * f[2] > 0;
  s.quad(...(out ? [w[0], w[1], w[2], w[3]] as const : [w[1], w[0], w[3], w[2]] as const), c, tile, nu, nv);
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const gryPose1 = (l: Recipe[], c: number): CityMover["pose"] => (t, i, p) => { const r = l[i], a = i * 1.7 + c; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + 0.12; p.yaw = r.at![2]; p.roll = Math.sin(t * 1.5 + a) * 0.13; p.pitch = Math.sin(t * 1.15 + a * 2) * 0.1; };
