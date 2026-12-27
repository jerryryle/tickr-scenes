// The plain warehouse over a loading dock (docksite.ts).
import type { District } from "./cityplan.ts";
import type { DockLayout } from "./facilities.ts";
import { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Rect } from "./shapes.ts";

// ---- warehouses ----------------------------------------------------------------------------
// (It gives the height of its top.)
export interface WarehouseDesign { build(s: Batch, side: number, face: number, L: DockLayout, r: Rect, district: District, rnd: Rand): number }
