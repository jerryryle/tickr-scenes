// What the scene's own modules use of the districts' pieces. The pieces themselves are designs, in
// src_world/designs/shared/districts.ts.
import { DC } from "./decor.ts";
import { facilityName } from "./facilities.ts";
import type { Rect } from "./shapes.ts";

export const rectFrom = (a: unknown): Rect => { const [x0, z0, x1, z1] = a as number[]; return { x0, z0, x1, z1 }; };
// Theatres, the concert hall and Baton Tower get a scrolling marquee.
export function wantsMarquee() {
  const f = DC.fac;
  return f === "theater" || f === "concertHall" || (f === "officeTower" && facilityName(DC.plan, f, DC.cx, DC.cz) === "Baton Tower");
}
