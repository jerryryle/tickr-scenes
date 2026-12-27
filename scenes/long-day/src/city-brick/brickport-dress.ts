// What Brickport's dressing (src_world/designs/dress/brick-brickport.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { Batch } from "../geom.ts";

export type BkpP = readonly [number, number, number];
export type BkpWall = (u: number, y: number, d: number) => BkpP;

// ---- shapes ---------------------------------------------------------------------------------------
// A flat piece on a wall: its corners as u, y pairs, anticlockwise.
export function bkpFlat(b: Batch, P: BkpWall, q: readonly number[], d: number, c: number, tag = -1) { b.quad(P(q[0], q[1], d), P(q[2], q[3], d), P(q[4], q[5], d), P(q[6], q[7], d), c, tag); }
