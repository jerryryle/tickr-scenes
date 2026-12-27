// What the scene keeps as code of src_world/designs/themes/fair-street.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import type { Batch } from "../geom.ts";

// (Draws into b in a frame at (x, z) turned rot, as a piece's own frame: +z inward from the kerb.)
export function frLocal(b: Batch, x: number, z: number, rot: number, fn: () => void) {
  const n0 = b.mark();
  fn();
  b.transformFrom(n0, { ox: x, oz: z, rot });
}
