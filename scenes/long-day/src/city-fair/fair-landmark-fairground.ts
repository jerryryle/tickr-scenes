// What the scene keeps as code of src_world/designs/themes/fair-landmark-fairground.ts, which says
// what it draws: what is drawn most often, what other modules use, and what the design tables have no
// form for.
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";

// FAIRGROUND holds the layout, in the site frame. The hall spans the dock building's frontage
// (L.a0 to L.a1) from its wall back to `back`.
export const FAIRGROUND = {
  y0: 0.13,                                    // the block's raised base (grid.ts LOT_TOP)
  hall: { over: 0.6, back: 39.5, above: 2.3 },   // (over: past the dock's ends; above: the podium over the doors)
  pavilion: { glass: 6.0, ring: 0.5, column: 0.18, columns: 20, gap: 1.6 },   // (gap: from the glass out to the columns)
  globe: { a: 42, n: 14, pedestal: 4.0, r: 8, pool: 8.6, jets: 12, jetH: 3.5 },   // (the pool fills the 18 m from a = 32.8 to the site's end at a = 51)
  needle: { a: 42.5, n: 32, foot: 8.5, top: 58, saucerR: 10, saucerH: 3.8, mast: 12 },
  flags: { n: 1.4, a0: 33.5, a1: 50.5, h: 6.5 },
};
// What the works' block draws of it (docksite.ts buildDockSite): what stands still over the dock, and the dock itself.
export interface FairgroundDesign { still(s: Batch, P: (a: number, n: number) => [number, number], L: DockLayout): number; dock(s: Batch, P: (a: number, n: number) => [number, number], L: DockLayout): [number, number, number] }
