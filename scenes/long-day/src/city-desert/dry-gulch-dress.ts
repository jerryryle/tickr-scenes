// What Dry Gulch's dressing (src_world/designs/dress/desert-dry-gulch.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).

export type DguP = readonly [number, number, number];

// ---- shapes ---------------------------------------------------------------------------------------
export const dguAdd = (a: DguP, b: DguP, k = 1): DguP => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
