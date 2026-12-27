// What Red Rock's dressing (src_world/designs/dress/desert-red-rock.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import type { CityMover } from "../citymovers.ts";
import { shade } from "../colour.ts";
import { hash2 } from "../rng.ts";

// The bands of the rock by height: each starts at its first number, m over the rock's foot.
const RRK_BANDS: readonly (readonly [number, number])[] = [[-9, 0xa65434], [4, 0xb4482a], [8, 0xd26a40], [10.5, 0xa23c24], [14.5, 0xc8552f], [18, 0xe8a070], [19.6, 0xb84a2a], [25, 0xd4683c], [28.5, 0xa4402a], [33, 0xcc5a34], [37.5, 0xeab084], [39.5, 0xc0522e]];
export const rrkBand = (y: number, k = 1) => { let c = RRK_BANDS[0][1]; for (const [from, col] of RRK_BANDS) if (y * k >= from) c = col; return c; };
// A colour in full by day, with the share `l` of it left.
export const rrkDim = (c: number, l: number) => shade(c, Math.min(1.4, l));

// ---- rock in the streets --------------------------------------------------------------------------
// How brightly side `i` of `n` is lit: the light after dark stands to one side of a rock, so it has a shape.
export const rrkSide = (i: number, n: number, seed: number, y: number) => 0.88 + 0.24 * Math.cos(i / n * Math.PI * 2 + seed) + 0.12 * hash2(i, seed, y, 5);

// ---- its movers ------------------------------------------------------------------------------------
// Hot-air balloons on tethers over three fields. Each rises and sinks over three minutes out of step
// with the others, and after dark they stay low and glow.
const RRK_FIELDS_AT: [number, number][] = [[-152, 228], [60, 320], [-268, 130]];
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const rrkPose1 = (i: number): CityMover["pose"] => (t, _i, p) => { const [x, z] = RRK_FIELDS_AT[i], u = 0.5 - 0.5 * Math.cos((t / 180 + i / 3) * Math.PI * 2); p.x = x + Math.sin(t / 23 + i) * 1.2; p.z = z + Math.cos(t / 29 + i) * 1.2; p.y = 17 + u * 20; p.yaw = t / 40 + i; };
