// What Puget Point's dressing (src_world/designs/dress/port-puget-point.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { BARE } from "../climate.ts";
import type { Recipe } from "../contents.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { newBatch } from "../kit/dress.ts";

// (Under snow its moss roofs are white, like the roofs round them.)
export const pugSnow = () => BARE.includes(CS.trees.greens[0]);
// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it. `fix` may move or recolour its vertices. One that
// stands on the ground (`low`) leaves out what faces down below the eye.
const pugModels = new Map<string, BatchModel>();
export function pugPut(s: Batch, key: string, draw: (b: Batch) => void, x: number, y: number, z: number, rot = 0, fix?: (m: BatchModel) => void, low = false) {
  if (BATCH.dry) return;
  key += pugSnow();
  let m = pugModels.get(key);
  if (!m) {
    const b = newBatch(); draw(b);
    m = b.take();
    if (low) { const { nrm, pos } = m; b.stamp(m, 0, 0, 0, 0); m = b.take((i) => nrm[i * 9 + 1] > -0.7 || pos[i * 9 + 1] > 1.3); }
    fix?.(m); pugModels.set(key, m);
  }
  s.stamp(m, x, y, z, rot);
}
export type PugP = [number, number, number];
export function pugQuad(b: Batch, p: PugP, q: PugP, r: PugP, o: PugP, c: number, f: PugP) { b.tri(...p, ...q, ...r, c, f); b.tri(...p, ...r, ...o, c, f); }

// A flat shape seen from both sides: its corners in order, on the plane z = `z` (or x = `z` with `side`),
// its faces `t` m either way from it. With `one` it shows only to local -z.
export function pugFlat(b: Batch, c: number, z: number, pts: number[], side = false, tagged = false, t = 0.02, one = false) {
  for (const k of one ? [-1] : [-1, 1]) for (let i = 2; i + 3 < pts.length; i += 2) {
    const P = (j: number) => side ? [z + k * t, pts[j + 1], pts[j]] as const : [pts[j], pts[j + 1], z + k * t] as const;
    b.tri(...P(0), ...P(i), ...P(i + 2), c, side ? [k, 0, 0] : [0, 0, k], tagged);
  }
}
// A ball of flat facets, `n` round and `m` up, its radii `r`, leaning by `lean` about z and narrower at the top by `egg`.
// `c` may give a colour for each facet by its direction.
export function pugBlob(b: Batch, [x, y, z]: PugP, [rx, ry, rz]: PugP, c: number | ((x: number, y: number, z: number) => number), n: number, m: number, lean = 0, egg = 0) {
  const C = Math.cos(lean), S = Math.sin(lean);
  const at = (i: number, j: number): PugP => { const a = (i + 0.5) / n * 2 * Math.PI, v = (j / m - 0.5) * Math.PI, w = Math.cos(v) * (1 - egg * Math.sin(v)), u = Math.cos(a) * w * rx, h = Math.sin(v) * ry; return [x + u * C - h * S, y + u * S + h * C, z + Math.sin(a) * w * rz]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = (i + 1) / n * 2 * Math.PI, v = ((j + 0.5) / m - 0.5) * Math.PI, d: PugP = [Math.cos(a) * Math.cos(v), Math.sin(v), Math.sin(a) * Math.cos(v)], col = typeof c === "number" ? c : c(...d);
    const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), o = at(i, j + 1), f: PugP = [d[0] * C - d[1] * S, d[0] * S + d[1] * C, d[2]];
    if (j) b.tri(...p, ...q, ...r, col, f);
    if (j < m - 1) b.tri(...p, ...r, ...o, col, f);
  }
}

// ---- walls ----------------------------------------------------------------------------------------
// A point of an upright wall: u to the right as seen from in front, its height, and d out from the wall.
export type PugWall = (u: number, y: number, d: number) => PugP;
// A flat face with its corners in order round it, turned towards `n` (in u, y and d).
export function pugFace(s: Batch, P: PugWall, q: readonly (readonly number[])[], n: readonly number[], c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f: PugP = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
// An upright rectangle with a tile over it, `nu` across and `nv` up, or with one of the solid batch's tags.
export function pugRect(s: Batch, P: PugWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) {
  if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv);
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const pugPose1 = (saws: [number, number, number][]): CityMover["pose"] => (t, i, p) => { const a = saws[i]; p.x = a[0]; p.z = a[1]; p.y = CURB_H + 9.35; p.yaw = a[2] + Math.PI / 2; p.pitch = -t * 1.6; };
export const pugPose2 = (flumes: Recipe[]): CityMover["pose"] => (t, i, p) => {
        const f = flumes[i >> 1], [x, z, rot] = f.at!, h = f.half as number, u = (t / 9 + i * 0.5 + (i >> 1) * 0.31) % 1, d = h * (1 - 2 * u);
        p.x = x + Math.sin(rot) * d; p.z = z + Math.cos(rot) * d; p.y = CURB_H + 7.62 + Math.sin(t * 5 + i) * 0.04; p.yaw = rot + Math.PI / 2; p.show = u < 0.97;
      };
export const pugPose3: CityMover["pose"] = (t, _i, p) => { p.x = 460; p.y = 33.2; p.z = -75; p.pitch = -1.36; p.yaw = t * 0.36; };
