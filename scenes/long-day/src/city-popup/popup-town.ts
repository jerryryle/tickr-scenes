// Storybrook's buildings by name: which drawer draws each lot a block names (popup-buildings-town.ts
// PpLayout.lots), from every period of the town's history (docs/histories/storybrook.md).
//
// A block's `lots` has three parts, divided by "|", a letter a building:
// 1. Its eight half rows, divided by commas, in the order ppBlock draws them, each of one or two lots
//    from the block's middle line out towards the corner.
// 2. Its four corners.
// 3. The houses in its quarters' middles, taken in turn and begun again when they run out.
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { kgCorner, kgHouse, kgParkLot } from "./popup-collage.ts";
import { ptCream, ptPrintCorner, ptPrintHouse, ptPrintShop } from "./popup-printed.ts";
import { ptFanTheatre, ptFlapShop, ptMoverCorner, ptTabShop, ptWheelShop } from "./popup-movers.ts";
import { ptCastle, ptConcertina, ptConcertinaCorner, ptHoneycomb, ptHoneycombCorner } from "./popup-engineers.ts";
import { ptCereal, ptEggbox, ptSlotted, ptSlotRow, ptTubeCorner, ptTubes } from "./popup-works.ts";
import { PT_BROOK_BAND } from "./popup-brook.ts";

// The buildings' letters and their types on the history's page.
export const PT_LOTS: Record<string, string> = {
  c: "creamcottage", p: "printhouse", q: "printshop", f: "flapshop", t: "tabshop", w: "wheelshop", s: "scissorhouse", k: "cornershop", K: "cornershop",
  r: "cerealhouse", e: "eggboxworks", u: "tubesilo", n: "concertinaflats", h: "honeycombtower", l: "slotworks",
};   // (K is a corner shop that is the fire station, and g is a park's trees. Any other letter leaves the lot as lawn.)
export type PtCentre = "castle" | "fan" | "honeycomb" | "slots";
// The half-width of the band each folds out within (popup-buildings-town.ts PP_BAND).
export const PT_BAND: Record<string, number> = { castle: 7.4, fan: 5.8, honeycomb: 5.0, slots: 6.4, ...PT_BROOK_BAND };

// A row building, or a house in a quarter's middle when `mech` is "spine": its lot and what it gives are
// kgHouse's (popup-collage.ts).
export function ptRow(kind: string, c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null {
  const lot = [c, B, x0, x1, F, depth, e, tall, r, mech] as const;
  switch (kind) {
    case "s": return kgHouse(...lot);
    case "g": kgParkLot(c, B, x0, x1, F, depth, e, tall, r); return null;
    case "c": return ptCream(...lot);
    case "p": return ptPrintHouse(...lot);
    case "q": return ptPrintShop(...lot);
    case "f": return ptFlapShop(...lot);
    case "t": return ptTabShop(...lot);
    case "w": return ptWheelShop(...lot);
    case "r": return ptCereal(...lot);
    case "e": return ptEggbox(...lot);
    case "u": return ptTubes(...lot);
    case "n": return ptConcertina(...lot);
    case "l": return ptSlotRow(...lot);
  }
  return null;
}
// A corner building: its lot and what it gives (its doors on both streets) are kgCorner's; null where the
// corner is left as lawn.
export function ptCorner(kind: string, c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] | null {
  const lot = [c, B, cx, cz, sx, sz, tall, r] as const;
  switch (kind) {
    case "k": return kgCorner(...lot);
    case "K": return kgCorner(...lot, true);
    case "p": case "q": return ptPrintCorner(kind, ...lot);
    case "f": case "t": case "w": return ptMoverCorner(kind, ...lot);
    case "n": return ptConcertinaCorner(...lot);
    case "h": return ptHoneycombCorner(...lot);
    case "u": return ptTubeCorner(...lot);
  }
  return null;
}
export function ptCentre(c: PpCards, B: PpBlockRef, kind: PtCentre, r: () => number) {
  if (kind === "castle") ptCastle(c, B, r); else if (kind === "fan") ptFanTheatre(c, B, r); else if (kind === "honeycomb") ptHoneycomb(c, B, r); else ptSlotted(c, B, r);
}
