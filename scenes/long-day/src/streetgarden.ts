// The planting on New Harbor City's buildings (src/streetgardenhouses.ts, streetgardenshops.ts and streetgardentowers.ts): lawns and small trees on
// roofs and terraces, hedges in troughs, leaves that hang over an edge, and creepers up a wall. Each is a few flat shapes in two or three greens. Its
// storeys' boxes (gnBody and gnGround) are here too.
// Sizes are in metres, on the faces and rectangles of streetblocks.ts. `v` varies a piece.
import type { Batch } from "./geom.ts";
import type { Building } from "./streetbuild.ts";
import type { SbFace, SbRect } from "./streetblocks.ts";
import { SNOW } from "./climate.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { hash2 } from "./rng.ts";
import { frontPt } from "./shapes.ts";
import { sbBody, sbFace, sbFlat, sbGround, sbSeam, sbTri } from "./streetblocks.ts";

export const GN_GREENS = [0x3f9a48, 0x6cb84c, 0x2c7a4c, 0x8cc458];
const gnR = (v: number, k: number) => hash2(Math.round(v * 37), k, 0x6e, 0x6a2d);
const gnLeaf = (v: number, k: number) => { const c = GN_GREENS[Math.floor(gnR(v, k) * 4)]; return DC.plan?.climate?.snowCover ? lerpColor(c, SNOW, 0.35) : c; };

// A hedge or a trough's planting along t0..t1, standing from y to about y + h, its front at `o` and its back at `back`. 3 triangles a metre or so, and one
// more for the back of its front where it stands on a roof (a `back` inside the wall) or well out from the wall, on a balcony. That back goes on
// below y, down behind the roof or the trough.
export function gnHedge(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, back: number, v: number, every = 1.1) {
  const n = Math.max(2, Math.round((t1 - t0) / every)), w = (t1 - t0) / n, top = (i: number) => y + h * (0.62 + 0.38 * gnR(v, i));
  for (let i = 0; i < n; i++) {
    const a = t0 + i * w, b = a + w, p = top(i), q = top(i + 1), c = gnLeaf(v, i + 40);
    sbTri(F, [a, o, y], [b, o, y], [b, o, q], [0, 1, 0], c); sbTri(F, [a, o, y], [b, o, q], [a, o, p], [0, 1, 0], c);
    sbTri(F, [a, o, p], [b, o, q], [(a + b) / 2, back, (p + q) / 2], [0, 0, 1], shade(c, 1.12));
  }
  if (back < 0 || (back > 0.4 && o - back > 0.3)) { const m = F.s.mark(), u = o - 0.01, z = y - 0.16; for (let i = 0; i < n; i++) sbTri(F, [t0, u, z], [t0 + i * w, u, top(i)], [t0 + i * w + w, u, top(i + 1)], [0, -1, 0], GN_GREENS[0]); sbTri(F, [t0, u, z], [t1, u, top(n)], [t1, u, z], [0, -1, 0], GN_GREENS[0]); F.s.fineFrom(m); }
}
// Leaves that hang from height y over t0..t1 at `o`, up to `drop` long. One triangle each, and one more with `both` for those that hang clear of a wall.
export function gnHang(F: SbFace, t0: number, t1: number, y: number, o: number, drop: number, v: number, every = 0.9, both = false) {
  const n = Math.max(1, Math.round((t1 - t0) / every)), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) for (const e of both ? [1, -1] : [1]) { const a = t0 + i * w; sbTri(F, [a, o, y], [a + w, o, y], [a + w * (0.3 + 0.4 * gnR(v, i)), o, y - drop * (0.45 + 0.55 * gnR(v, i + 20))], [0, e, 0], gnLeaf(v, i + 60)); }
}
// A creeper that covers a wall from y0 up to about y1 over t0..t1, with a ragged top. The wall must be plain there. 2 triangles a column.
export function gnCreeper(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, v: number, every = 1.4) {
  const n = Math.max(2, Math.round((t1 - t0) / every)), w = (t1 - t0) / n, top = (i: number) => y0 + (y1 - y0) * (i === 0 || i === n ? 0.35 + 0.3 * gnR(v, i) : 0.6 + 0.4 * gnR(v, i));
  for (let i = 0; i < n; i++) { const a = t0 + i * w, c = gnLeaf(v, i + 80); sbTri(F, [a, o, y0], [a + w, o, y0], [a + w, o, top(i + 1)], [0, 1, 0], c); sbTri(F, [a, o, y0], [a + w, o, top(i + 1)], [a, o, top(i)], [0, 1, 0], shade(c, 0.93)); }
}
// A small tree standing at (a, n) of the building's side, its foot at y and h tall. About 26 triangles.
export function gnTree(b: Building, s: Batch, a: number, n: number, y: number, h: number, v: number) {
  const [x, z] = frontPt(b.side, a, n);
  s.tubeSeg(x, y + h * 0.25, z, h * 0.035, h * 0.5, 0x7a5a40, 3); s.ico(x, y + h * 0.68, z, h * 0.34, gnLeaf(v, 3), 0.92, v);
}
// A planted roof or terrace over R at y: a lawn, and `trees` small trees up to `h` tall kept 1.2 m in from its edge. (Its parapet, if any, is the drawer's.)
export function gnLawn(b: Building, s: Batch, R: SbRect, y: number, trees: number, h: number, v: number) {
  const F = sbFace(b, s, R, 0), w = R.a1 - R.a0, d = R.n1 - R.n0;
  sbFlat(F, 0.02, F.L - 0.02, -d + 0.02, -0.02, y + 0.05, shade(gnLeaf(v, 1), 0.95));
  if (w > 2.6 && d > 2.6) for (let i = 0; i < trees; i++) gnTree(b, s, R.a0 + 1.2 + (w - 2.4) * ((i + 0.2 + 0.6 * gnR(v, i + 100)) / trees), R.n0 + 1.2 + (d - 2.4) * gnR(v, i + 120), y, h * (0.7 + 0.3 * gnR(v, i + 140)), v + i);
}
// The heads of a box's plain walls, carried on 2.2 cm past their tops. They close the slit under a roof or a storey that starts a little over the box.
function gnHeads(b: Building, s: Batch, R: SbRect, y1: number, skins: readonly number[], rec: number) {
  const x = (k: number) => (skins.includes(k) ? rec : 0), Q = { a0: R.a0 + x(1), a1: R.a1 - x(2), n0: R.n0 + x(0), n1: R.n1 - x(3) };
  for (const q of [0, 1, 2, 3]) if (!skins.includes(q)) { const F = sbFace(b, s, Q, q); if (F.L > 0.3) sbSeam(F, 0, 0, F.L, 0, 0, 1, y1, 0.022, y1, 0.0312); }
}
// sbBody and sbGround (streetblocks.ts) with those heads.
export const gnBody: typeof sbBody = (b, s, R, y0, y1, c, skins, rec = 0.06, win = -1, floors = 1) => { sbBody(b, s, R, y0, y1, c, skins, rec, win, floors); gnHeads(b, s, R, y1, skins, rec); };
export const gnGround: typeof sbGround = (b, s, R, y0, y1, c, skins, rec, win = -1) => { sbGround(b, s, R, y0, y1, c, skins, rec, win); gnHeads(b, s, R, y1, skins, rec); };
