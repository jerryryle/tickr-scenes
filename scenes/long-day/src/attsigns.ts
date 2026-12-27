// The roadside attractions' signs, 256x96 paintings in road order like ATTRACTION_SET (src_world/designs/attractions.ts),
// painted by src_world/art/attsigns.ts, which tools/pack.ts records into the world asset; this plays
// them back.
import type { SignPaint } from "./signs.ts";
import { artItem, playArt } from "./artplay.ts";

let signs: SignPaint[] | null = null;
export function attractionSigns(): SignPaint[] {
  return (signs ??= artItem<unknown[][][]>("attsigns").map((ops) => (g: CanvasRenderingContext2D) => playArt(g, ops)));
}
