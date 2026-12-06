// The facade atlas (facade.ts): two canvases, colour and mask, painted by src_world/art/facade.ts,
// which tools/pack.ts records into the world asset; this plays the recording back at startup.
import { makeCanvas } from "./canvas.ts";
import { artItem, playArt } from "./artplay.ts";
import { FACADE_GRID, FACADE_ROWS, FACADE_TILE } from "./facadetiles.ts";

export function paintFacadeAtlas(): { colour: any; mask: any } {
  const ops = artItem<{ colour: unknown[][]; mask: unknown[][] }>("facade");
  const c = makeCanvas(FACADE_TILE * FACADE_GRID, FACADE_TILE * FACADE_ROWS), m = makeCanvas(FACADE_TILE * FACADE_GRID, FACADE_TILE * FACADE_ROWS);
  playArt(c.g, ops.colour); playArt(m.g, ops.mask);
  return { colour: c.canvas, mask: m.canvas };
}
