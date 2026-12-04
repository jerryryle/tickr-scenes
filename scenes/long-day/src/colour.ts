// Colour arithmetic on 0xRRGGBB numbers, apart from the geometry helpers (shapes.ts) so that the
// street life's drawing code (the vignettes) can use it without importing three.js.

export function shade(c: number, f: number) {
  const r = Math.min(255, ((c >> 16) & 255) * f), g = Math.min(255, ((c >> 8) & 255) * f), b = Math.min(255, (c & 255) * f);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
