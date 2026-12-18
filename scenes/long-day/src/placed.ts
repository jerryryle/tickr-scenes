// The frames a chunk build draws its parts in, and what it has placed so far: pure bookkeeping, apart
// from the geometry (geom.ts), so that the city's contents (contents.ts) can place a recipe without
// the drawing code.

// A part's local frame (city.ts: a street, intersection or block drawn in its own axes): local
// (x, z) turned by `rot` about y (three.js's sense: local +x goes to (cos rot, -sin rot)), then
// moved by (ox, oz). In a hill town (ground.ts) a frame may also lift what is drawn in it: by `oy`
// whole, or each vertex by `drape` at its own local (x, z), before the turn (city.ts inFrame). The
// recorded recipes' frames (contents.ts frameNow) leave both out.
export interface Frame2 { ox: number; oz: number; rot: number; oy?: number; drape?: (x: number, z: number) => number }
export function frameApply(f: Frame2, x: number, z: number): [number, number] {
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  return [f.ox + c * x + s * z, f.oz - s * x + c * z];
}
// What a chunk build has placed so far, in its tile's coordinates, so later pieces keep out of it
// (city.ts cityBatches clears it; inFrame keeps `frames`, the parts' frames being drawn in, inner
// last): trees' trunks (x, z pairs) and buildings' footprints (four corners each, x, z pairs).
// (masses: each walled box's four corners and its walls' top, nine numbers to a box: chunkcull.ts.)
// (lots: each block lot's four corners in tile coordinates, tools/ruleblocks.ts buildLots, for the city maps: tools/mapsvg.ts.)
export const PLACED = { frames: [] as Frame2[], trees: [] as number[], foot: [] as number[], masses: [] as number[], lots: [] as number[] };
// (x, z) in the frame being drawn in, in the tile's coordinates.
export function toTile(x: number, z: number): [number, number] {
  for (let i = PLACED.frames.length - 1; i >= 0; i--) [x, z] = frameApply(PLACED.frames[i], x, z);
  return [x, z];
}
// The height the frames being drawn in lift what is drawn at their origin (Frame2 oy; a drape is
// left out: what reads this stands in a rigid frame).
export function frameY(): number {
  let y = 0;
  for (const f of PLACED.frames) y += f.oy ?? 0;
  return y;
}
// How far the frames being drawn in lift the lowest of these points, drapes and all.
export function tileLift(pts: readonly (readonly number[])[]): number {
  return Math.min(...pts.map(([x, z]) => {
    let y = 0;
    for (let i = PLACED.frames.length - 1; i >= 0; i--) { const f = PLACED.frames[i]; y += (f.oy ?? 0) + (f.drape ? f.drape(x, z) : 0); [x, z] = frameApply(f, x, z); }
    return y;
  }));
}
// A walled box with these corners, its walls from y0 to y1 in the frame being drawn in, put down as one
// that hides what is behind it (PLACED.masses), if it is solid to the ground: it starts within
// MASS_FOOT m of it, or stands on one put down before it. A room over a street hides nothing.
const MASS_FOOT = 1.5;
export function solidMass(corners: readonly (readonly number[])[], y0: number, y1: number) {
  const lift = tileLift(corners), M = PLACED.masses, at = corners.map(([x, z]) => toTile(x, z));
  const on = (k: number) => M[k + 8] >= y0 + lift - 0.1 && at.every(([x, z]) => {
    for (let i = 0; i < 4; i++) { const a = k + 2 * i, b = k + 2 * ((i + 1) % 4); if ((M[b] - M[a]) * (z - M[a + 1]) - (M[b + 1] - M[a + 1]) * (x - M[a]) > 0.05 * Math.hypot(M[b] - M[a], M[b + 1] - M[a + 1])) return false; }
    return true;
  });
  let solid = y0 <= MASS_FOOT;
  for (let k = M.length - 9; k >= 0 && !solid; k -= 9) solid = on(k);
  if (solid) M.push(...at.flat(), y1 + lift);
}
