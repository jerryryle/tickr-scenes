// What the lantern style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/lantern/.
import type { SbFace } from "../streetblocks.ts";
import { sbBar } from "../streetblocks.ts";

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar with what is under about 0.6 m, a pixel of the board at Batch.fineFrom's distance, behind it: all of a thin band, and the ends, top and
// underside of a shallow pier.
export function lqBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const shallow = out - back < 0.6, m = F.s.mark(); if (!shallow) { sbBar(F, t0, t1, y0, y1, out, c, back, parts); return; }
  if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const n = F.s.mark(); sbBar(F, t0, t1, y0, y1, out, c, back, parts.replace("f", "")); F.s.fineFrom(y1 - y0 < 0.4 || t1 - t0 < 0.3 ? m : n);
}
