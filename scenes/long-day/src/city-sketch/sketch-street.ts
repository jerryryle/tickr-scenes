// What the scene keeps as code of src_world/designs/themes/sketch-street.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import type { InkBatch } from "../sketch.ts";

// A point in a street's frame: `u` along it, `v` across it, at height y (citystreets.ts buildStreet's axes).
export type SkAt = (u: number, y: number, v: number) => [number, number, number];
// A line along the street from u0 to u1 at (y, v), in pieces so it wanders as a hand's does.
export function skAlong(k: InkBatch, at: SkAt, u0: number, u1: number, y: number, v: number, step = 5) {
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (let i = 0; i < n; i++) { const a = at(u0 + (u1 - u0) * i / n, y, v), b = at(u0 + (u1 - u0) * (i + 1) / n, y, v); k.seg(a[0], a[1], a[2], b[0], b[1], b[2]); }
}
export function skSegAt(k: InkBatch, at: SkAt, u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, over = 0) {
  const a = at(u0, y0, v0), b = at(u1, y1, v1); k.seg(a[0], a[1], a[2], b[0], b[1], b[2], over);
}
