// A building on a street front with a history (recipe kind `bldg`): what tools/streethistory.ts decided
// about it, and the drawers that draw it. The history tool runs while a city is drafted and writes one
// recipe a building into the city's contents file. The scene only draws them.
//
// A building stands in its grid block's frame (docs/positions.md, "Block sides and the face frame"): on
// block side `side`, from a0 to a1 along it, its front wall `n0` in from the back of the pavement and its back
// wall at n0 + d. citykit.ts frontRect, fspan and shapes.ts frontPt draw in that frame.
import { frontPt } from "./shapes.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Recipe } from "./contents.ts";
import { DRAW } from "./contents.ts";
import { CS } from "./palette.ts";
import { scifiPaint } from "./city-scifi/scifi-palette.ts";
import { buildingDrawer } from "./designs.ts";

// What a wall is made of. The type decides which it admits, and the history which it has.
export type Material = "wood" | "shingle" | "stucco" | "brick" | "stone" | "concrete" | "metal" | "glass" | "tile";
// What stands at each end of a building: a neighbour's wall against its own ("party": it has no windows, and
// shows as a plain wall where it is taller or deeper than the neighbour), an open gap ("gap": a side wall that may
// have windows), or a street ("street": the building is on a corner, and that side is a front too).
export type Flank = "party" | "gap" | "street";

export interface Building {
  side: number; a0: number; a1: number; n0: number; d: number;
  type: string;       // a type of src_world/designs/ (all.ts BUILDING_TYPES)
  year: number;       // when it was built
  floors: number;     // storeys, the ground floor included
  // The builder's design, a whole number. Everything about a building's design that its other fields leave
  // open comes from this number, so two buildings of one type, size and model are the same design: a builder's
  // matching row. The recipe's own random stream (`rnd`) draws only what a tenant or the years add, such as
  // curtains, a roof's vents or a flower box.
  model: number;
  mat: Material; wall: number; trim: number; accent: number; roof: number;   // colours: the wall, its trim, its door and sign, its roof
  door: number;       // where its front door's middle is along the side (a), which the crews walk to: nothing else stands there
  flank: [Flank, Flank];   // at a0 and at a1
  shop: number;       // 0 none; else a shopfront on the ground floor, its look picked by the number
  // What owners have done to it since: "storey" (a floor added on top, set back from the front, in a later
  // manner; not counted in `floors`), "reface" (its front redone in its period's modern manner, its shape kept), "garage" (a garage door cut into its
  // ground floor), "awning", "bricked" (some windows filled in), "solar", "deck" (a roof deck).
  done: string[];
  entry?: number[];   // its entrance (streetdoors.ts entryOf); left out, a plain door the drawer puts in the front itself
}
export type BuildingDrawer = (b: Building, g: Batch, s: Batch, rnd: Rand) => void;
// What a type of building admits. The history chooses within it, and the drawer copes with all of it.
// (Only the tools and the tests read more of it than its drawer, so the scene has none of these.)
export interface BuildingType {
  draw: BuildingDrawer;
  years: [number, number]; width: [number, number]; depth: [number, number]; floors: [number, number];
  mats: Material[];
  shop?: "always" | "may" | "never";   // whether its ground floor holds a shop (left out: never)
  corner?: "only" | "may" | "never";   // whether it may stand on a corner (left out: may)
  mid?: boolean;   // whether its door may stand in the middle of a wide front
  // Its entrances: [kind, look, steps, depth] (streetdoors.ts entryOf), the weight of each, and the years it was made. Left out: a plain door.
  entries?: { e: number[]; w: number; y?: [number, number] }[];
  done?: string[];                      // which later changes it takes
}
// Draws a building by its type's design (designs.ts).
export const drawDesign: BuildingDrawer = (b, g, s, rnd) => { const m = s.mark(); buildingDrawer(b.type)(b, g, s, rnd); s.closeSeams(m); };

// Draws a building of the contents file. The drawers mark what faces the yard as fine, but the back of a gable
// or a cupola shows over the roofs from afar, so its larger faces are drawn at every distance. (Overpost's towers are designed on every side.)
const SB_BACK = 0.6;   // m
export const drawBuilding: BuildingDrawer = (R, g, s, rnd) => {
  const b = { ...(CS.id === "scifi" ? scifiPaint(R) : R), shop: R.shop ?? 0, done: R.done ?? [] }, m = s.mark(), O = frontPt(b.side, 0, 0), N = frontPt(b.side, 0, 1);
  drawDesign(b, g, s, rnd);
  if (CS.id !== "scifi") s.coarseToward(m, N[0] - O[0], N[1] - O[1], SB_BACK);
};
DRAW.bldg = (R: Recipe, g, s, rnd) => drawBuilding(R as unknown as Building, g, s, rnd);
