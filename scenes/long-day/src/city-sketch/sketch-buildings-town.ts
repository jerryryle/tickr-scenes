// What the scene keeps as code of src_world/designs/themes/sketch-buildings-town.ts, which says what
// it draws: what is drawn most often, what other modules use, and what the design tables have no form
// for.
import { SK_INK, SK_PAPER } from "./sketch-style.ts";
import type { Batch } from "../geom.ts";
import type { InkBatch } from "../sketch.ts";
import { skGlow, skHash } from "../sketch.ts";

// ---- the pen ------------------------------------------------------------------------------------
// Towards the drawing light in the world: high, from one side and a little behind.
const SK_LIGHT = (() => { const v = [-0.5, 0.8, -0.33], l = Math.hypot(v[0], v[1], v[2]); return v.map((c) => c / l); })();
// What a drawer draws with: the fills' batch, the ink, the light in the skFrame it draws in, and the
// ground's height.
export interface SkPen { s: Batch; k: InkBatch; L: number[]; y0: number }
// A pen for a skFrame turned `rot` from the world's (citykit.ts frameRot).
// (The turn is rounded as a contents file stores a recipe's frame (contents.ts frameNow): the
// hatching is hashed from where its strokes start, so a recipe drawn by its rules and drawn again
// from its file must see the very same light.)
export function skPen(s: Batch, k: InkBatch, rot: number, y0: number): SkPen {
  rot = Math.round(rot * 1e6) / 1e6;
  const c = Math.cos(rot), sn = Math.sin(rot), [X, Y, Z] = SK_LIGHT;
  return { s, k, L: [c * X - sn * Z, Y, sn * X + c * Z], y0 };
}
// How much a face with outward normal (nx, ny, nz) faces the light (-1 to 1).
export const skLit = (p: SkPen, nx: number, ny: number, nz: number) => nx * p.L[0] + ny * p.L[1] + nz * p.L[2];
// A rectangle drawn on a front (the plane z), its lower left corner at (x, y).
export function skFrame(p: SkPen, x: number, y: number, w: number, h: number, z: number, over = 0.06) {
  const k = p.k;
  k.seg(x, y, z, x + w, y, z, over); k.seg(x + w, y, z, x + w, y + h, z, over);
  k.seg(x + w, y + h, z, x, y + h, z, over); k.seg(x, y + h, z, x, y, z, over);
}
// A flat paper or ink skPanel on a front (the plane z), seen from -z.
export function skPanel(p: SkPen, x0: number, y0: number, x1: number, y1: number, z: number, color: number) {
  p.s.box((x0 + x1) / 2, (y0 + y1) / 2, z - 0.01, x1 - x0, y1 - y0, 0.02, color);
}
// A skWindow on a front: its skFrame and sill; by `r`, dark (one in eight), with a glint, a cross of
// glazing bars, or a drawn blind. `arch` rounds its head. Each that isn't dark lights after dark,
// at a glow of its own (skLitPane).
export function skWindow(p: SkPen, cx: number, y: number, w: number, h: number, z: number, r: number, arch = false) {
  const k = p.k, x = cx - w / 2;
  if (r < 0.12 && arch) r = 0.3;   // (an arched window is never dark: a dark one read as a door)
  if (r < 0.12) skPanel(p, x, y, x + w, y + h, z, SK_INK);
  if (arch) {
    k.seg(x, y, z, x + w, y, z, 0.05); k.seg(x, y, z, x, y + h - w / 2, z, 0.03); k.seg(x + w, y, z, x + w, y + h - w / 2, z, 0.03);
    const pts: number[][] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([cx + Math.cos(a) * w / 2, y + h - w / 2 + Math.sin(a) * w / 2, z]); }
    k.poly(pts);
  } else skFrame(p, x, y, w, h, z);
  k.seg(x - 0.15, y - 0.08, z - 0.04, x + w + 0.15, y - 0.08, z - 0.04, 0.03);
  if (r < 0.12) return;
  skLitPane(p, x, y, w, arch ? h - w / 2 : h, z, r);
  if (r < 0.5) { k.seg(cx + 0.05, y + h - 0.2, z, cx + 0.3, y + h - 0.45, z); k.seg(cx + 0.22, y + h - 0.12, z, cx + 0.42, y + h - 0.32, z); }
  else if (r < 0.72) { k.seg(cx, y, z, cx, y + h, z); k.seg(x, y + h * 0.55, z, x + w, y + h * 0.55, z); }
  else if (r < 0.84) for (let i = 1; i <= 3; i++) k.seg(x, y + h - i * 0.14, z, x + w, y + h - i * 0.14, z);
}
// Rows of windows across a front from x0 to x1 (the plane z), a row a floor from y0 up.
// A window's pane lit after dark (sketch.ts skGlow), from x to x + w and y to y + h on the front z:
// inside its frame, a few millimetres proud of the wall, in a lamp's warm colour. The glow it comes
// on at is hashed from `r`, so the town's windows light one by one as the evening comes on; about
// two in three are lit at full glow.
const SK_LIT = [0xffc65a, 0xffb347, 0xffd47a];
export function skLitPane(p: SkPen, x: number, y: number, w: number, h: number, z: number, r: number) {
  const on = 0.1 + 1.3 * skHash(r * 91.7, x + y), i = 0.07;
  skGlow(p.s, on, true);
  p.s.box(x + w / 2, y + h / 2, z - 0.008, w - 2 * i, h - 2 * i, 0.006, SK_LIT[Math.floor(skHash(y, r) * 3)]);
  p.s.aux.set(0, 0, -1);
}

// ---- trees --------------------------------------------------------------------------------------
// A tree at (x, y, z), `h` tall, its crown `r` across: a paper trunk with a bough, a crown of
// paper lumps (the pass draws their outline, a cloud's from any side, and where they overlap),
// leaf marks on it, and its shadow hatched on the ground.
export function skTree(p: SkPen, x: number, y: number, z: number, h: number, r: number) {
  const top = y + h * 0.55, cy = y + h - r * 0.9, k = p.k;
  p.s.cyl(x, (y + top) / 2, z, 0.14, top - y, SK_PAPER, 6);
  k.seg(x - 0.15, y, z, x - 0.1, top, z); k.seg(x + 0.16, y, z, x + 0.1, top, z);
  k.seg(x, top - 0.6, z, x + 0.5, top + 0.2, z);
  p.s.ico(x, cy, z, r * 0.7, SK_PAPER);
  const ph = skHash(x, z) * 6.3;
  for (let i = 0; i < 5; i++) {
    const a = ph + i * 1.257, d = r * 0.48, ly = cy + (i % 2 ? 0.25 : -0.2) * r + (i === 4 ? 0.35 * r : 0);
    p.s.ico(x + Math.cos(a) * d, ly, z + Math.sin(a) * d, r * (0.5 + 0.12 * skHash(i, x)), SK_PAPER);
  }
  for (let i = 0; i < 7; i++) {
    const a = skHash(x + i, z * 1.3) * 6.3, d = r * 0.65 * Math.sqrt(skHash(z + i, x)), b = skHash(i, x + z) * 6.3, ox = Math.cos(b) * r * 0.95, oz = Math.sin(b) * r * 0.95, py = cy + Math.sin(a) * d;
    k.poly([[x + ox, py, z + oz], [x + ox + 0.12, py + 0.12, z + oz], [x + ox + 0.26, py, z + oz]]);
  }
  const sx = -p.L[0] / p.L[1], sz = -p.L[2] / p.L[1], sl = Math.hypot(sx, sz) || 1, gx = x + sx / sl * r * 0.9, gz = z + sz / sl * r * 0.9;
  k.hatch([gx - r * 0.7, y + 0.03, gz - r * 0.5], [r * 1.4, 0, 0], [0, 0, r], 0.32, -1, 0.25);
}
