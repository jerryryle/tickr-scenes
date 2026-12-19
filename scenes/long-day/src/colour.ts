// Colour arithmetic on 0xRRGGBB numbers, apart from the geometry helpers (shapes.ts) so that the
// street life's drawing code (the vignettes) can use it without importing three.js.

export function shade(c: number, f: number) {
  const r = Math.min(255, ((c >> 16) & 255) * f), g = Math.min(255, ((c >> 8) & 255) * f), b = Math.min(255, (c & 255) * f);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
// This mixes colour a k of the way (0..1) to colour b, channel by channel.
export function lerpColor(a: number, b: number, k: number) {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k) << sh;
  return ch(16) | ch(8) | ch(0);
}
