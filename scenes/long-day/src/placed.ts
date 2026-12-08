// The frames a chunk build draws its parts in, and what it has placed so far: pure bookkeeping, apart
// from the geometry (geom.ts), so that the city's contents (contents.ts) can place a recipe without
// the drawing code.

// A part's local frame (city.ts: a street, intersection or block drawn in its own axes): local
// (x, z) turned by `rot` about y (three.js's sense: local +x goes to (cos rot, -sin rot)), then
// moved by (ox, oz).
export interface Frame2 { ox: number; oz: number; rot: number }
export function frameApply(f: Frame2, x: number, z: number): [number, number] {
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  return [f.ox + c * x + s * z, f.oz - s * x + c * z];
}
// What a chunk build has placed so far, in its tile's coordinates, so later pieces keep out of it
// (city.ts cityBatches clears it; inFrame keeps `frames`, the parts' frames being drawn in, inner
// last): trees' trunks (x, z pairs) and buildings' footprints (four corners each, x, z pairs).
// (lots: each block lot's four corners in tile coordinates, tools/ruleblocks.ts buildLots, for the city maps: tools/mapsvg.ts.)
export const PLACED = { frames: [] as Frame2[], trees: [] as number[], foot: [] as number[], lots: [] as number[] };
// (x, z) in the frame being drawn in, in the tile's coordinates.
export function toTile(x: number, z: number): [number, number] {
  for (let i = PLACED.frames.length - 1; i >= 0; i--) [x, z] = frameApply(PLACED.frames[i], x, z);
  return [x, z];
}
