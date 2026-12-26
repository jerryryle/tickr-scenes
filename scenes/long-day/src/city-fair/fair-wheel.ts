// Futura's Colour Wheel (docs/histories/futura.md, law 3): accents are all but absent beside the fairground and deepen with distance from it, to gold in the
// north, coral in the west and aqua, then blue, in the south-west.
import { lerpColor } from "../colour.ts";

const FW_FAIR = [428, 160], FW_PALE = 0xf1efe8, FW_FAR = 900;   // the fairground's middle, the accent beside it, and how far from it (m) the colours are full
// The colours round it, by the way they lie from it in degrees: 0 is east, 90 south, 180 west and 270 north. Each is what it is half way out and at the edge.
const FW_ROUND: readonly (readonly [deg: number, half: number, edge: number])[] = [
  [0, 0xe8c878, 0xd8a838], [80, 0x8fd4d0, 0x46b4b4], [140, 0x68c4c4, 0x2f6cb4], [180, 0xf49a7c, 0xe2583c], [235, 0xeea05a, 0xe07830], [270, 0xecbc4c, 0xdc9a14], [360, 0xe8c878, 0xd8a838]];
// How far out a place is, 0 beside the fairground to 1 at the town's edge.
export const fairOut = (x: number, z: number) => Math.min(1, Math.max(0, (Math.hypot(x - FW_FAIR[0], z - FW_FAIR[1]) - 70) / FW_FAR));
export function fairAccent(x: number, z: number): number {
  const t = fairOut(x, z), deg = (Math.atan2(z - FW_FAIR[1], x - FW_FAIR[0]) * 180 / Math.PI + 360) % 360, i = FW_ROUND.findIndex((q) => q[0] >= deg), q = FW_ROUND[Math.max(1, i)], p = FW_ROUND[Math.max(1, i) - 1];
  const u = (deg - p[0]) / (q[0] - p[0]), k = u * u * (3 - 2 * u), half = lerpColor(p[1], q[1], k), edge = lerpColor(p[2], q[2], k);
  return t < 0.5 ? lerpColor(FW_PALE, half, t * 2) : lerpColor(half, edge, t * 2 - 1);
}
