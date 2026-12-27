// What the ink style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/ink/.
import type { SkPen } from "../city-sketch/sketch-buildings-town.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Building, BuildingDrawer } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { skFrame, skLit, skPen } from "../city-sketch/sketch-buildings-town.ts";
import { SK_INK, SK_PAPER } from "../city-sketch/sketch-style.ts";
import { frameRot } from "../citykit.ts";
import { DC } from "../decor.ts";
import { CURB_H } from "../grid.ts";
import { FRONT_NODE, frontPt } from "../shapes.ts";
import { InkBatch, skGlow, skHash } from "../sketch.ts";
import { entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";

export interface InkLot {
  w: number; d: number; y0: number; floors: number; year: number;
  door: number;                  // where its door's middle is along the front
  open: [boolean, boolean];      // whether its side at x = 0 and at x = w stands clear of a neighbour's
  street: [boolean, boolean];    // whether that side faces a street
  entry: Entry | null;           // its entrance's measures, its planes `n` and `out` from the front wall; null is a flush door 1.1 m by 2.2 m
  seam: number;                  // on a filled trench, how wide the strip of paving is that its front stands behind; else 0
  h: (salt: number) => number;   // a draw from its design (Building.model), the same for a salt each time
}
type InkDrawer = (p: SkPen, b: InkLot, rnd: Rand) => void;
// A building type's drawer from one that draws in the building's own frame.
export function inkOn(draw: InkDrawer): BuildingDrawer {
  return (b: Building, _g: Batch, s: Batch, rnd: Rand) => {
    const k = DC.ink ?? new InkBatch(), turn = FRONT_NODE[b.side][2] * Math.PI / 2, [ox, oz] = frontPt(b.side, b.a0, b.n0), m = s.mark(), i = k.mark();
    const h = (salt: number) => { const t = Math.sin((b.model + 1) * 12.9898 + salt * 78.233) * 43758.5453; return t - Math.floor(t); };
    const E = entryOf(b), seam = b.done.includes("seam") ? b.n0 : 0, p = skPen(s, k, frameRot() + turn, CURB_H), w = b.a1 - b.a0;
    if (seam) for (let i = 1, n = Math.round(w / 1.2); i < n; i++) p.k.seg(w * i / n, CURB_H + 0.02, -0.05, w * i / n, CURB_H + 0.02, -seam + 0.1);
    if (seam) p.k.seg(0, CURB_H + 0.02, -seam + 0.05, w, CURB_H + 0.02, -seam + 0.05);
    draw(p, { w, d: b.d, y0: CURB_H, floors: b.floors, year: b.year, door: b.door - b.a0, open: [b.flank[0] !== "party", b.flank[1] !== "party"], street: [b.flank[0] === "street", b.flank[1] === "street"], entry: E && { ...E, n: E.n - b.n0 }, seam, h }, rnd);
    const f = { ox, oz, rot: turn }; s.transformFrom(m, f); k.transformFrom(i, f);
  };
}
// The front door and the steps up to it, in the plane of the front wall: a panel of ink, or (`plain`) an outline with a
// panel line in it. A type whose `entries` (streetbuild.ts) give it a stoop gets its steps drawn here too, on the crews' way.
export function inkDoor(p: SkPen, b: InkLot, plain = false) {
  const E = b.entry, half = E?.half ?? 0.55, h = E?.h ?? 2.2, y = E?.sill ?? b.y0, x = b.door, z = -0.02, L = E?.lane ?? half;
  if (plain) { p.k.poly([[x - half, y, z], [x - half, y + h, z], [x + half, y + h, z], [x + half, y, z]]); p.k.seg(x + half * 0.6, y + 1, z, x + half * 0.6, y + 1.2, z); }
  else { p.s.box(x, y + h / 2, z, half * 2, h, 0.02, SK_INK); p.k.seg(x - half - 0.12, y + h + 0.1, z - 0.03, x + half + 0.12, y + h + 0.1, z - 0.03, 0.05); }
  for (let i = 0; i < (E?.steps ?? 0); i++) {   // (each a block from the wall out)
    const top = y - i * SE_RISER, out = E!.way!.land + i * SE_TREAD;
    p.s.box(x, (b.y0 + top) / 2, -out / 2, 2 * L, top - b.y0, out, SK_PAPER);
    p.k.box(x - L, b.y0, -out, x + L, top, 0, 0.03);
  }
}
// A flat strip from A to B in the plane whose outward normal is n, `w` wide at its middle. `taper` thins both
// ends to a point, as a cutter's tool enters and leaves the wood.
export function inkCut(p: SkPen, A: readonly number[], B: readonly number[], n: readonly [number, number, number], w: number, taper = false, color = SK_PAPER) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(d[0], d[1], d[2]); if (L < 0.01) return;
  const o = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]].map((v) => v / L * w / 2);
  if (taper) {
    const M = [0, 1, 2].map((i) => A[i] + d[i] * 0.45);
    for (const e of [-1, 1]) p.s.tri(A[0], A[1], A[2], B[0], B[1], B[2], M[0] + o[0] * e, M[1] + o[1] * e, M[2] + o[2] * e, color, n);
    return;
  }
  p.s.tri(A[0] - o[0], A[1] - o[1], A[2] - o[2], B[0] - o[0], B[1] - o[1], B[2] - o[2], B[0] + o[0], B[1] + o[1], B[2] + o[2], color, n);
  p.s.tri(A[0] - o[0], A[1] - o[1], A[2] - o[2], B[0] + o[0], B[1] + o[1], B[2] + o[2], A[0] + o[0], A[1] + o[1], A[2] + o[2], color, n);
}
// Block capitals on a grid of 3 by 5 points, each stroke the points' x and y in turn.
const INK_ABC: Record<string, string> = {
  A: "0003142320 0222", B: "000414231202 12211000", C: "24040020", D: "00041423211000", E: "24040020 0212", F: "240400 0212", G: "240400202212", H: "0004 2024 0222", I: "1014", J: "24201001",
  K: "0004 240220", L: "040020", M: "0004122420", N: "00042024", O: "0004242000", P: "0004242202", R: "0004242202 1220", S: "240402222000", T: "0424 1410", U: "04002024", V: "041024", W: "0400122024", X: "0024 0420", Y: "041224 1210", Z: "04240020",
};
// `text` across a front between x0 and x1, `h` tall from y: each stroke given to `stroke`. Seen from the street x runs
// from right to left, so the first letter stands at x1.
export function inkLetters(text: string, x0: number, x1: number, y: number, h: number, stroke: (ax: number, ay: number, bx: number, by: number) => void) {
  const step = (x1 - x0) / text.length, w = step * 0.68;
  [...text].forEach((c, i) => { for (const l of (INK_ABC[c] ?? "").split(" ")) for (let k = 0; k + 3 < l.length; k += 2) {
    const X = (q: number) => x1 - i * step - (step - w) / 2 - +l[q] / 2 * w, Y = (q: number) => y + +l[q + 1] / 4 * h;
    stroke(X(k), Y(k), X(k + 2), Y(k + 2));
  } });
}
type ClP = readonly number[];
export const CL_LIT = [0xffc65a, 0xffb347, 0xffd47a], CL_OUT: [number, number, number] = [0, 0, -1];
export const CL_DOOR = 1.25;   // how far from its door's middle a front stays clear on the ground floor
// The designs are drawn as if the door stood in the half of the front near x = 0. X gives a place along the real front.
interface ClPen { p: SkPen; b: InkLot; X: (x: number) => number; door: number; near: boolean; far: boolean; sun: number }
export function clPen(p: SkPen, b: InkLot): ClPen {
  const m = b.door > b.w / 2;
  return { p, b, X: (x) => m ? b.w - x : x, door: m ? b.w - b.door : b.door, near: b.open[m ? 1 : 0], far: b.open[m ? 0 : 1], sun: m ? -p.L[0] : p.L[0] };
}
export function clQuad(p: SkPen, a: ClP, b: ClP, c: ClP, d: ClP, color: number, face: [number, number, number], lit = false) {
  p.s.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], color, face, lit); p.s.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], color, face, lit);
}
// A paper block and its twelve edges.
export function clBox(c: ClPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const a = Math.min(c.X(x0), c.X(x1)), e = Math.max(c.X(x0), c.X(x1));
  c.p.s.span(a, y0, z0, e, y1, z1, SK_PAPER); c.p.k.box(a, y0, z0, e, y1, z1, 0);
}
// A window of `n` panes whose place (u along its wall, y) is `at(u, y, out)`, `out` metres proud of the wall. Its rooms
// of `room` panes light one by one, at the glow `on` gives; about five in six are lit at full glow.
function clPanes(p: SkPen, at: (u: number, y: number, out: number) => number[], u0: number, u1: number, y0: number, y1: number, n: number, room: number, on: () => number, face: [number, number, number]) {
  const U = (i: number) => u0 + (u1 - u0) * i / n, g = 0.05;
  for (let i = 0; i < n; i += room) {
    const r = on(), a = U(i) + g, e = U(Math.min(n, i + room)) - g; skGlow(p.s, r < 0.86 ? 0.12 + 0.94 * r : 2, true);
    clQuad(p, at(a, y0 + g, 0.015), at(e, y0 + g, 0.015), at(e, y1 - g, 0.015), at(a, y1 - g, 0.015), CL_LIT[Math.floor(r * 97) % 3], face, true); p.s.aux.set(0, 0, -1);
  }
  p.k.poly([at(u0, y0, 0.03), at(u1, y0, 0.03), at(u1, y1, 0.03), at(u0, y1, 0.03)], true);
  for (let i = 1; i < n; i++) p.k.poly([at(U(i), y0, 0.03), at(U(i), y1, 0.03)]);
}
export function clWindow(c: ClPen, x0: number, x1: number, y0: number, y1: number, z: number, on: () => number, pane = 1.6, room = 99) {
  const n = Math.max(1, Math.round((x1 - x0) / pane));
  clPanes(c.p, (u, y, o) => [c.X(u), y, z - o], x0, x1, y0, y1, n, Math.min(room, n), on, CL_OUT);
}
// One small window in a side wall that stands clear, at x.
export function clSide(c: ClPen, x: number, out: number, z: number, y: number, w: number, h: number, on: () => number) {
  const s = Math.sign(c.X(1) - c.X(0)) * out;
  clPanes(c.p, (u, v, o) => [c.X(x) + s * o, v, u], z - w / 2, z + w / 2, y, y + h, 1, 1, on, [s, 0, 0]);
}
// The wider clear part of a ground floor from x0 to x1, beside the door.
export const clBeside = (c: ClPen, x0: number, x1: number): [number, number] => c.door - CL_DOOR - x0 > x1 - c.door - CL_DOOR ? [x0, c.door - CL_DOOR] : [c.door + CL_DOOR, x1];
export type CmPt = readonly number[];
export type CmDir = [number, number, number];
// A wall to draw on: the point `u` along it at height `v`, `o` proud of it.
export type CmWall = (u: number, v: number, o: number) => CmPt;
export const CM_OUT: CmDir = [0, 0, -1];
const CM_LIT = [0xffc65a, 0xffb347, 0xffd47a];
export const cmFront: CmWall = (u, v, o) => [u, v, -o];
// The side at x = 0 (`i` 0) or x = w, `u` running along it from its street end.
const cmSideWall = (b: InkLot, i: number): CmWall => i ? (u, v, o) => [b.w + o, v, u] : (u, v, o) => [-o, v, u];
export const cmClamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const cmMix = (A: CmPt, B: CmPt, t: number) => A.map((v, i) => v + (B[i] - v) * t);
export function cmQuad(p: SkPen, A: CmPt, B: CmPt, C: CmPt, D: CmPt, n: CmDir, color = SK_PAPER) {
  p.s.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], color, n); p.s.tri(A[0], A[1], A[2], C[0], C[1], C[2], D[0], D[1], D[2], color, n);
}
// A brush line through the points: it enters thin, swells to `w` at `at` of its length and leaves thin. `n` is the way
// it faces, for the whole line or for each point.
export function cmBrush(p: SkPen, pts: readonly CmPt[], w: number, n: CmDir | ((i: number) => CmDir) = CM_OUT, at = 0.5, thin = 0.14) {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const L = len[len.length - 1]; if (L < 0.05) return;
  const N = (i: number) => typeof n === "function" ? n(i) : n, e = pts.map((P, i) => {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], d = c.map((v, k) => v - a[k]), m = N(i), q = len[i] / L;
    const x = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], l = Math.hypot(...x) || 1, s = Math.sin(Math.PI / 2 * (q < at ? q / at : (1 - q) / (1 - at))), r = w / 2 * (thin + (1 - thin) * s) / l;
    return [P.map((v, k) => v - x[k] * r), P.map((v, k) => v + x[k] * r)];
  });
  for (let i = 1; i < pts.length; i++) cmQuad(p, e[i - 1][0], e[i][0], e[i][1], e[i - 1][1], N(i), SK_INK);
}
// The points of a curl that turns in from the top of a circle of radius r about (cx, cy), towards +x (`s` 1) or -x.
export const cmCurl = (cx: number, cy: number, r: number, s: number, z: number, turns = 1.35, n = 14): CmPt[] => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1), a = Math.PI * (0.5 - 2 * turns * t), q = r * (1 - 0.78 * t); return [cx + s * Math.cos(a) * q, cy + Math.sin(a) * q, z];
});
// A window's outline in its own box, from -1/2 to 1/2 across and 0 to 1 up.
type CmShape = "rect" | "arch" | "round" | "diamond" | "fan" | "lean";
const cmArc = (n: number, a0: number, a1: number, cy: number, ry: number) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (a0 + (a1 - a0) * i / n); return [Math.cos(a) / 2, cy + Math.sin(a) * ry]; });
const CM_SHAPES: Record<CmShape, number[][]> = {
  rect: [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], lean: [[-0.38, 0], [0.38, 0], [0.5, 1], [-0.5, 1]], diamond: [[0, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5]],
  arch: [[-0.5, 0], [0.5, 0], ...cmArc(6, 0, 1, 0.68, 0.32)], fan: cmArc(8, 0, 1, 0, 1), round: cmArc(11, 0, 22 / 12, 0.5, 0.5),
};
// A window on a wall, its foot's middle at (u, v): an outline, `bars` and `rows` of glazing bars across it, a sill if asked
// for, and its light after dark. One in ten of the plain ones is dark. `o` is how far proud of the wall it is drawn, and
// `clear` lays paper under it.
export function cmWindow(p: SkPen, S: CmWall, u: number, v: number, w: number, h: number, r: number, q: { shape?: CmShape; bars?: number; rows?: number; tilt?: number; o?: number; clear?: boolean; sill?: boolean } = {}) {
  const o = q.o ?? 0.02, tl = q.tilt ?? 0, shape = CM_SHAPES[q.shape ?? "rect"], at = (a: number, c: number, e = o) => S(u + a * w - tl * (c - 0.5) * h, v + c * h + tl * a * w, e);
  const P0 = at(0, 0, 0), P1 = at(0, 0, 1), n: CmDir = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], dark = r < 0.1 && q.bars === undefined && !q.shape;
  const fill = (e: number, k: number, color: number, lit: boolean) => { const f = shape.map(([a, c]) => at(a * k, 0.5 + (c - 0.5) * k, e)); for (let i = 2; i < f.length; i++) p.s.tri(f[0][0], f[0][1], f[0][2], f[i - 1][0], f[i - 1][1], f[i - 1][2], f[i][0], f[i][1], f[i][2], color, n, lit); };
  if (q.clear) fill(o, 1, SK_PAPER, false);
  p.k.poly(shape.map(([a, c]) => at(a, c, o + 0.012)), true);
  if (q.sill) { const A = at(-0.5, 0, o + 0.05), B = at(0.5, 0, o + 0.05); p.k.seg(A[0], A[1] - 0.1, A[2], B[0], B[1] - 0.1, B[2], 0.15); }
  if (dark) { fill(o + 0.01, 1, SK_INK, false); return; }
  skGlow(p.s, 0.1 + 1.3 * skHash(r * 91.7, u + v), true); fill(o + 0.01, 0.9, CM_LIT[Math.floor(r * 97) % 3], true); p.s.aux.set(0, 0, -1);
  const line = (a: number, c: number, a1: number, c1: number) => { const A = at(a, c, o + 0.014), B = at(a1, c1, o + 0.014); p.k.seg(A[0], A[1], A[2], B[0], B[1], B[2]); };
  if (q.bars !== undefined) {
    const round = q.shape === "round" || q.shape === "diamond";
    if (q.shape === "fan") { for (const a of [0.3, 0.5, 0.7]) line(0, 0, Math.cos(Math.PI * a) / 2, Math.sin(Math.PI * a)); return; }
    for (let i = 1; i <= q.bars; i++) { const a = i / (q.bars + 1) - 0.5; line(a * (q.shape === "lean" ? 0.76 : 1), round ? 0.5 - Math.sqrt(0.25 - a * a) : 0, a, round ? 0.5 + Math.sqrt(0.25 - a * a) : 1); }
    for (let i = 1; i <= (q.rows ?? 0); i++) line(-0.5, i / (q.rows! + 1), 0.5, i / (q.rows! + 1));
  } else if (r < 0.45) { line(0.05, 0.88, 0.3, 0.7); line(0.2, 0.92, 0.38, 0.8); }
  else if (r < 0.7) line(-0.5, 0.52, 0.5, 0.52);
}
// Hatching on the four-cornered face A B C D (A to B its foot), if it is turned from the town's light.
function cmTone(p: SkPen, A: CmPt, B: CmPt, C: CmPt, D: CmPt, n: CmDir, gap = 0.55) {
  const l = Math.hypot(...n); if (skLit(p, n[0] / l, n[1] / l, n[2] / l) > 0.05) return;
  const L = Math.hypot(...A.map((v, i) => v - B[i])), k = Math.max(1, Math.round(L / gap)), e = (Q: CmPt) => Q.map((v, i) => v + n[i] / l * 0.02);
  for (let i = 0; i < k; i++) {
    const t = (i + 0.2) / k, t1 = Math.min(1, t + 0.6 / k), h = skHash(A[0] + i, A[1] + B[2]); if (h < 0.1) continue;
    const a = e(cmMix(cmMix(A, B, t), cmMix(D, C, t), 0.04 + 0.1 * h)), c = e(cmMix(cmMix(A, B, t1), cmMix(D, C, t1), 0.96 - 0.12 * h)); p.k.seg(a[0], a[1], a[2], c[0], c[1], c[2]);
  }
}
// What an open side shows: its hatching if it is turned from the light, the shadow on the ground beside it, and
// windows if it is on a street, from `z0` back and from height `y` up.
export function cmSide(p: SkPen, b: InkLot, i: number, y0: number, top: number, z0: number, y: number, fh: number) {
  const S = cmSideWall(b, i), sx = i ? 1 : -1, h = top - y0, shade = skLit(p, sx, 0, 0) < 0.05, D = b.d - z0;
  if (shade) p.k.hatch(S(z0, y0, 0.02), [0, 0, D], [0, h, 0], 0.5, 1, 0.08);
  if (shade && y0 < b.y0 + 0.5) p.k.hatch([i ? b.w : 0, b.y0 + 0.03, z0], [0, 0, D], [sx * 4, 0, 0], 0.4, -1, 0.15);
  if (!b.street[i]) return;
  const n = Math.max(1, Math.floor(D / 4.6));
  for (let v = y; v < top - fh * 0.7; v += fh) for (let k = 0; k < n; k++) cmWindow(p, S, z0 + (k + 0.5) * D / n, v + fh * 0.28, 1.2, 1.75, skHash(v + k, i + b.d), { o: 0.03, clear: shade });
}
// A plain block of paper with its edges inked.
export function cmBlock(p: SkPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, over = 0.15) {
  p.s.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, SK_PAPER); p.k.box(x0, y0, z0, x1, y1, z1, over);
}

// ---- the flats laid out as a comic page -----------------------------------------------------------
export interface CmBox { x0: number; x1: number; y0: number; y1: number }
// The windows of one box of the page, by its shape and its number.
export function cmPanelWindows(p: SkPen, S: CmWall, q: CmBox, k: number, r: number, clear: boolean) {
  const w = q.x1 - q.x0, h = q.y1 - q.y0, cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, o = { o: 0.045, clear };
  const put = (x: number, y: number, ww: number, hh: number, shape: CmShape, bars = 1, rows = 0) => cmWindow(p, S, x, y - hh / 2, ww, hh, 0.12 + 0.85 * skHash(r, x + y), { ...o, shape, bars, rows });
  const row = (n: number, ww: number, hh: number, shape: CmShape, bars = 1) => { for (let i = 0; i < n; i++) put(q.x0 + (i + 0.5) * w / n, cy, ww, hh, shape, bars); }, m = Math.max(2, Math.round(w / 1.7));
  if (w > h * 1.35) [() => put(cx, cy, w - 1.1, Math.min(1.7, h * 0.55), "rect", m), () => row(m, 1.15, 1.15, "round"), () => row(m, 1.05, Math.min(2.2, h * 0.72), "arch"), () => put(cx, cy, Math.min(w - 1, h * 1.5), h * 0.6, "fan")][k % 4]();
  else if (h > w * 1.35) [() => put(cx, cy, Math.min(1.7, w * 0.55), h * 0.74, "arch", 1, 3), () => { for (const e of [-0.25, 0.25]) put(cx, cy + e * h, Math.min(w * 0.6, h * 0.36), Math.min(w * 0.6, h * 0.36), "round"); }, () => row(2, Math.min(0.8, w * 0.28), h * 0.72, "rect", 0)][k % 3]();
  else { const e = Math.min(w, h); [() => put(cx, cy, e * 0.68, e * 0.68, "round", 1, 1), () => put(cx, cy, w * 0.6, h * 0.6, "rect", 1, 1), () => put(cx, cy, e * 0.76, e * 0.76, "diamond", 1, 1), () => put(cx, cy, w * 0.72, h * 0.5, "fan")][k % 4](); }
}

// ---- the studio out of a dream --------------------------------------------------------------------
export interface CmRing { x0: number; x1: number; z0: number; z1: number; y: number; t?: number }   // (`t`: how much higher it is at x0 than at x1)
export const cmCorners = (q: CmRing): CmPt[] => { const t = (q.t ?? 0) / 2; return [[q.x0, q.y + t, q.z0], [q.x1, q.y - t, q.z0], [q.x1, q.y - t, q.z1], [q.x0, q.y + t, q.z1]]; };
const CM_WAYS: CmDir[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
// The walls between two rings, one over the other, hatched on the sides that are open and turned from the light.
export function cmBetween(p: SkPen, lo: CmRing, hi: CmRing, open: (k: number) => boolean) {
  const A = cmCorners(lo), B = cmCorners(hi);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4, a = A[k], c = A[j], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [B[k][0] - a[0], B[k][1] - a[1], B[k][2] - a[2]], n: CmDir = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = n[0] * CM_WAYS[k][0] + n[2] * CM_WAYS[k][2] < 0 ? -1 : 1, m: CmDir = [n[0] * s, n[1] * s, n[2] * s];
    cmQuad(p, a, c, B[j], B[k], m); if (open(k)) cmTone(p, a, c, B[j], B[k], m);
  }
}
export type GdPt = readonly [number, number];
export const GD_LIT = [0xffc65a, 0xffb347, 0xffd47a], GD_Z = -0.02;
export const gdBox = (p: SkPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color = SK_INK) => p.s.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color);
// A flat shape in the plane z, its points in order round it, facing the street (or, with `nz` 1, the yard).
export function gdFace(p: SkPen, q: readonly GdPt[], z: number, color: number, nz = -1) {
  for (let i = 1; i + 1 < q.length; i++) p.s.tri(q[0][0], q[0][1], z, q[i][0], q[i][1], z, q[i + 1][0], q[i + 1][1], z, color, [0, 0, nz], p.s.aux.z !== -1);
}
// The strip from z0 to z1 that stands on the line from a to b, facing (nx, ny).
export function gdStrip(p: SkPen, a: GdPt, b: GdPt, z0: number, z1: number, color: number, nx: number, ny: number) {
  p.s.tri(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, color, [nx, ny, 0], p.s.aux.z !== -1); p.s.tri(a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1, color, [nx, ny, 0], p.s.aux.z !== -1);
}
// A solid with the outline `q` (counterclockwise in x and y) from z0 back to z1, its front in `front`.
export function gdSolid(p: SkPen, q: readonly GdPt[], z0: number, z1: number, front = SK_PAPER) {
  gdFace(p, q, z0, front); gdFace(p, q, z1, SK_PAPER, 1);
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.01) gdStrip(p, a, b, z0, z1, SK_PAPER, (b[1] - a[1]) / l, (a[0] - b[0]) / l); });
}
export const gdRing = (p: SkPen, q: readonly GdPt[], z: number) => p.k.poly(q.map(([x, y]) => [x, y, z]), true);
// A window from x0 to x1: its outline (unless it is `bare`, between lines already drawn), `cols` panes across, a rail at `rail` of its height, and its light after dark.
export function gdWindow(p: SkPen, x0: number, x1: number, y0: number, y1: number, cols: number, rail: number, r: number, bare = false) {
  const k = p.k;
  if (!bare) k.poly([[x0, y0, GD_Z], [x1, y0, GD_Z], [x1, y1, GD_Z], [x0, y1, GD_Z]], true);
  for (let i = 1; i < cols; i++) k.seg(x0 + (x1 - x0) * i / cols, y0, GD_Z, x0 + (x1 - x0) * i / cols, y1, GD_Z);
  if (rail) k.seg(x0, y0 + (y1 - y0) * rail, GD_Z, x1, y0 + (y1 - y0) * rail, GD_Z);
  skGlow(p.s, 0.1 + 1.3 * r, true); p.s.boxFaces(32, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0 - 0.14, y1 - y0 - 0.14, 0.02, GD_LIT[Math.floor(r * 97) % 3]); p.s.aux.set(0, 0, -1);
}
// What is left of x0 to x1 on the ground floor beside the door, or null where less than a metre is.
export function gdBeside(b: InkLot, x0: number, x1: number): [number, number] | null {
  const a = b.door - 1.25, c = b.door + 1.25;
  if (x1 > a && x0 < c) { if (a - x0 > x1 - c) x1 = Math.min(x1, a); else x0 = Math.max(x0, c); }
  return x1 - x0 < 1 ? null : [x0, x1];
}

// ---- the cutaway house ----
export const gdPart = (p: SkPen, x0: number, y0: number, x1: number, y1: number, z: number, deep: number) => { gdBox(p, x0, y0, z, x1, y1, z + deep, SK_PAPER); gdRing(p, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z - 0.01); };
// A flight of stairs from (x0, y) to (x1, y1), its treads towards the street.
export function gdStair(p: SkPen, x0: number, y: number, x1: number, y1: number, z0: number, z1: number) {
  const n = 8, dx = (x1 - x0) / n, dy = (y1 - y) / n, q: number[][] = [[x0, y, z0 - 0.01]];
  for (let i = 0; i < n; i++) q.push([x0 + i * dx, y + (i + 1) * dy, z0 - 0.01], [x0 + (i + 1) * dx, y + (i + 1) * dy, z0 - 0.01]);
  p.k.poly(q); p.k.seg(x0 + dx, y, z0 - 0.01, x1, y1 - dy, z0 - 0.01);
  const s: GdPt[] = [[x0, y], [x0 + dx, y], [x1, y1 - dy], [x1, y1]]; gdSolid(p, dx > 0 ? s : s.reverse(), z0, z1);
}
export type PnVec = readonly [number, number, number];
export const PN_OUT: PnVec = [0, 0, -1], PN_Z = -0.02;
const PN_GLOW = [0xffc65a, 0xffb347, 0xffd47a];
// A thick stroke of ink across the front.
export const pnStroke = (p: SkPen, ax: number, ay: number, bx: number, by: number, w: number, taper = false) => inkCut(p, [ax, ay, PN_Z], [bx, by, PN_Z], PN_OUT, w, taper, SK_INK);
// The lit pane a window shows after dark, a flat quad through four corners that faces n; `r` picks its colour and when it comes on.
export function pnLit(p: SkPen, A: PnVec, B: PnVec, C: PnVec, D: PnVec, n: PnVec, r: number) {
  const c = PN_GLOW[Math.floor(r * 97) % 3]; skGlow(p.s, 0.1 + 1.3 * r, true);
  p.s.tri(...A, ...B, ...C, c, n, true); p.s.tri(...A, ...C, ...D, c, n, true); p.s.aux.set(0, 0, -1);
}
export const pnPane = (p: SkPen, x0: number, y0: number, x1: number, y1: number, r: number) => pnLit(p, [x0, y0, -0.01], [x1, y0, -0.01], [x1, y1, -0.01], [x0, y1, -0.01], PN_OUT, r);
// The hatching of the steel pen: strokes one way, and as many across them.
export function pnCross(p: SkPen, x0: number, y0: number, x1: number, y1: number, gap = 0.36) {
  for (const s of [1, -1]) p.k.hatch([x0, y0, PN_Z], [x1 - x0, 0, 0], [0, y1 - y0, 0], gap, s, 0.06);
}
// Whether the drawing light leaves the front in shade.
export const pnShaded = (p: SkPen) => skLit(p, 0, 0, -1) < 0.05;
// The paper body from x0 to x1 and up to `top`, its edges inked. A clear side and the back are hatched when they are turned
// from the light, and so is the ground in the shadow of the front and of a clear side.
export function pnBody(p: SkPen, b: InkLot, x0: number, x1: number, top: number) {
  const { d, y0 } = b, h = top - y0, sx = -p.L[0] / p.L[1], sz = -p.L[2] / p.L[1], sl = Math.hypot(sx, sz) || 1, sh = Math.min(5, h * 0.5, sz < 0 ? 2.2 * sl / -sz : 9);   // (it stops short of the kerb)
  p.s.box((x0 + x1) / 2, (y0 + top) / 2, d / 2, x1 - x0, h, d, SK_PAPER);
  p.k.box(x0, y0, 0, x1, top, d, 0.1);
  const faces = [{ n: [0, -1], o: [x0, 0], u: [x1 - x0, 0], on: true }, { n: [-1, 0], o: [x0, 0], u: [0, d], on: b.open[0] }, { n: [1, 0], o: [x1, 0], u: [0, d], on: b.open[1] }, { n: [0, 1], o: [x0, d], u: [x1 - x0, 0], on: true }];
  for (const { n, o, u, on } of faces) if (on && skLit(p, n[0], 0, n[1]) < 0.05) {
    if (n[1] !== -1) p.k.hatch([o[0] + n[0] * 0.02, y0, o[1] + n[1] * 0.02], [u[0], 0, u[1]], [0, h, 0], n[1] ? 0.6 : 0.4, 1);
    if (n[1] !== 1) p.k.hatch([o[0], y0 + 0.03, o[1]], [u[0], 0, u[1]], [sx / sl * sh, 0, sz / sl * sh], 0.42, -1, 0.15);
  }
}
// A window in a clear side (0 at x = 0, 1 at x = w), its middle z in from the front.
export function pnSideWindow(p: SkPen, side: 0 | 1, X: number, z: number, y: number, w: number, h: number, r: number) {
  const n: PnVec = [side ? 1 : -1, 0, 0], x = X + n[0] * 0.03, k = p.k;
  pnLit(p, [X + n[0] * 0.012, y, z - w / 2], [X + n[0] * 0.012, y, z + w / 2], [X + n[0] * 0.012, y + h, z + w / 2], [X + n[0] * 0.012, y + h, z - w / 2], n, r);
  k.poly([[x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2]], true, 0.05);
  k.seg(x, y, z, x, y + h, z); k.seg(x, y + h / 2, z - w / 2, x, y + h / 2, z + w / 2);
}
// A round window about C, `u` the way across it, facing n.
export function pnRound(p: SkPen, C: PnVec, u: PnVec, n: PnVec, r: number, lit: number) {
  const at = (a: number, q: number, o: number): PnVec => [C[0] + u[0] * Math.cos(a) * q + n[0] * o, C[1] + Math.sin(a) * q, C[2] + u[2] * Math.cos(a) * q + n[2] * o], T = Math.PI * 2;
  const pts = Array.from({ length: 13 }, (_, i) => at(i / 12 * T, r, 0.03));
  p.k.poly(pts); p.k.poly(pts.map((_, i) => at(i / 12 * T, r + 0.14, 0.03)));
  p.k.seg(...at(0, r, 0.03), ...at(Math.PI, r, 0.03)); p.k.seg(...at(T / 4, r, 0.03), ...at(-T / 4, r, 0.03));
  for (const a of [0, T / 2]) pnLit(p, at(a - T / 4, r * 0.9, 0.012), at(a - T / 10, r * 0.9, 0.012), at(a + T / 10, r * 0.9, 0.012), at(a + T / 4, r * 0.9, 0.012), n, lit);
}
// A patch of close bricks, its edge ragged.
export function pnBricks(p: SkPen, x0: number, x1: number, y0: number, y1: number, rnd: Rand) {
  for (let y = y0, i = 0; y < y1; y += 0.27, i++) for (let x = x0 + (i % 2) * 0.3; x + 0.42 < x1; x += 0.6) if (rnd() < 0.85) p.k.seg(x, y, PN_Z, x + 0.42, y, PN_Z);
}
// A skWindow's draw that is never one of its solid black ones, which read as a second door on the ground floor.
export const pnClear = (rnd: Rand) => 0.12 + 0.88 * rnd();
// The windows' middles on a storey, `n` of them. On the ground floor those by the door are left out.
export const pnBays = (b: InkLot, x0: number, x1: number, n: number, half: number, ground: boolean) => Array.from({ length: n }, (_, i) => x0 + (i + 0.5) * (x1 - x0) / n).filter((x) => !ground || Math.abs(x - b.door) > 1.2 + half);

// ---- the cottage ----
// A gable that faces the street, over x0 to x1 and back to z1, its boards doubled along the edge. The height of its peak.
export function pnGable(p: SkPen, x0: number, x1: number, z0: number, z1: number, y: number, rise: number) {
  const c = (x0 + x1) / 2, k = p.k, L = Math.hypot(c - x0, rise);
  p.s.prism(c, y + rise / 2, (z0 + z1) / 2, z1 - z0, rise, x1 - x0, SK_PAPER, Math.PI / 2);
  for (const e of [x0, x1]) {
    k.seg(e, y, z0 - 0.02, c, y + rise, z0 - 0.02, 0.15); k.seg(e + (c - e) * 0.13, y, z0 - 0.02, c, y + rise * 0.87, z0 - 0.02); k.seg(e, y, z0, e, y, z1, 0.1);
    if (skLit(p, Math.sign(e - c) * rise / L, (c - x0) / L, 0) < 0.25) k.hatch([e, y, z0], [0, 0, z1 - z0], [c - e, rise, 0], 0.42, 1, 0.1);
    else for (const t of [0.3, 0.55, 0.8]) for (let z = z0 + 0.5 + t; z < z1 - 0.5; z += 1.5) k.seg(e + (c - e) * t, y + rise * t + 0.02, z, e + (c - e) * t, y + rise * t + 0.02, z + 0.45);
  }
  k.seg(c, y + rise, z0, c, y + rise, z1, 0.1);
  return y + rise;
}

// ---- the arcaded shop ----
// A row of `n` round arches on columns from x0 to x1, its sill at y and `h` to the crown, lit behind.
export function pnArcade(p: SkPen, x0: number, x1: number, y: number, h: number, n: number, rnd: Rand) {
  const k = p.k, step = (x1 - x0) / n, r = step / 2 - 0.1, spring = y + h - r;
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * step, lit = rnd(), arc = (q: number, m: number): number[][] => Array.from({ length: m + 1 }, (_, j) => [c + Math.cos(Math.PI * j / m) * q, spring + Math.sin(Math.PI * j / m) * q, PN_Z]);
    k.poly(arc(r, 6));
    pnPane(p, c - r + 0.06, y + 0.04, c + r - 0.06, spring, lit); pnLit(p, [c - r + 0.06, spring, -0.01], [c - r / 2, spring + r * 0.8, -0.01], [c + r / 2, spring + r * 0.8, -0.01], [c + r - 0.06, spring, -0.01], PN_OUT, lit);
  }
  for (let i = 0; i <= n; i++) { const x = x0 + i * step; for (const e of [-0.1, 0.1]) k.seg(x + e, y, PN_Z, x + e, spring, PN_Z); k.seg(x - 0.2, spring, -0.03, x + 0.2, spring, -0.03); }
  for (const e of [0, 0.14]) k.seg(x0 - 0.25, y - e, -0.04, x1 + 0.25, y - e, -0.04, 0.04);
}

// ---- the pen works ----
// A saw-toothed roof from height y, whose glass faces north (the North Light Rule): its teeth run across the frame's
// axis nearest to north, so from the street it shows its glass, its slopes or its profile.
// (The world's north is -z, and the light, whose way in the frame the pen holds, is at x -0.5, z -0.33 there.)
export function pnSaw(p: SkPen, w: number, d: number, y: number, rnd: Rand) {
  const H = p.L[0] ** 2 + p.L[2] ** 2, q = Math.sqrt(H / (0.25 + 0.1089)), nx = (-0.5 * p.L[2] + 0.33 * p.L[0]) / q, nz = (0.5 * p.L[0] + 0.33 * p.L[2]) / q;
  const alongX = Math.abs(nx) > Math.abs(nz), dir = Math.sign(alongX ? nx : nz), T = alongX ? w : d, len = alongX ? d : w, n = Math.max(2, Math.round(T / 4.4)), step = T / n, h = 2.1, k = p.k;
  // A point `t` towards north from the south end, `l` along a tooth.
  const at = (t: number, l: number, v: number): PnVec => { const u = dir > 0 ? t : T - t; return alongX ? [u, y + v, l] : [l, y + v, u]; }, N: PnVec = alongX ? [dir, 0, 0] : [0, 0, dir], up: PnVec = [-N[0] * 0.4, 0.9, -N[2] * 0.4];
  const shade = skLit(p, -N[0] * h / 4.5, 0.88, -N[2] * h / 4.5) < 0.35, cells = Math.max(2, Math.round(len / 2.6));
  for (let i = 0; i < n; i++) {
    const a = i * step, c = a + step, r = c - 0.55, G = (l: number, v: number) => { const s = at(c - 0.55 * v / h, l, v); return [s[0] + N[0] * 0.03, s[1] + 0.01, s[2] + N[2] * 0.03] as const; };
    p.s.tri(...at(a, 0, 0), ...at(a, len, 0), ...at(r, len, h), SK_PAPER, up); p.s.tri(...at(a, 0, 0), ...at(r, len, h), ...at(r, 0, h), SK_PAPER, up);
    p.s.tri(...at(c, 0, 0), ...at(c, len, 0), ...at(r, len, h), SK_PAPER, N); p.s.tri(...at(c, 0, 0), ...at(r, len, h), ...at(r, 0, h), SK_PAPER, N);
    for (const [l, e] of [[0, -1], [len, 1]]) { p.s.tri(...at(a, l, 0), ...at(r, l, h), ...at(c, l, 0), SK_PAPER, alongX ? [0, 0, e] : [e, 0, 0]); k.poly([at(a, l, 0), at(r, l, h), at(c, l, 0)], true, 0.06); }
    k.seg(...at(r, 0, h), ...at(r, len, h), 0.12);
    if (shade) { const o = at(a, 0, 0.03), u = at(a, len, 0.03), v = at(r, 0, h + 0.03); k.hatch(o, [u[0] - o[0], 0, u[2] - o[2]], [v[0] - o[0], h, v[2] - o[2]], 0.75, 1, 0.1); }
    k.seg(...G(0.15, 0.3), ...G(len - 0.15, 0.3)); k.seg(...G(0.15, 1.15), ...G(len - 0.15, 1.15));
    for (let j = 0; j < cells; j++) {
      const l0 = 0.15 + (len - 0.3) * j / cells, l1 = 0.15 + (len - 0.3) * (j + 1) / cells, m = (l0 + l1) / 2;
      k.seg(...G(l0, 0.3), ...G(l0, 1.95)); k.seg(...G(m, 0.3), ...G(m, 1.95));
      const [A, B, C, D] = [G(l0 + 0.08, 0.36), G(l1 - 0.08, 0.36), G(l1 - 0.08, 1.9), G(l0 + 0.08, 1.9)].map((g): PnVec => [g[0] - N[0] * 0.015, g[1], g[2] - N[2] * 0.015]);
      pnLit(p, A, B, C, D, N, rnd() * 0.8);
    }
    k.seg(...G(len - 0.15, 0.3), ...G(len - 0.15, 1.95));
  }
}
// A wide window of nine panes.
export function pnWide(p: SkPen, cx: number, y: number, w: number, h: number, r: number) {
  const a = cx - w / 2; skFrame(p, a, y, w, h, PN_Z, 0.05); p.k.seg(a - 0.15, y - 0.1, -0.05, a + w + 0.15, y - 0.1, -0.05);
  for (const t of [1 / 3, 2 / 3]) { p.k.seg(a + w * t, y, PN_Z, a + w * t, y + h, PN_Z); p.k.seg(a, y + h * t, PN_Z, a + w, y + h * t, PN_Z); }
  pnPane(p, a + 0.07, y + 0.07, a + w - 0.07, y + h - 0.07, r);
}
// A board on two brackets over a works' door.
export function pnHood(p: SkPen, x: number, y: number) {
  p.s.box(x, y, -0.35, 2.0, 0.1, 0.7, SK_PAPER); p.k.box(x - 1, y - 0.05, -0.7, x + 1, y + 0.05, 0, 0.04);
  for (const e of [-0.85, 0.85]) p.k.seg(x + e, y - 0.05, -0.65, x + e, y - 0.6, PN_Z);
}
const YD_OUT: [number, number, number] = [0, 0, -1], YD_Z = -0.03, YD_LIT = [0xffc65a, 0xffb347, 0xffd47a];
// A white line across the front.
export const ydLine = (p: SkPen, ax: number, ay: number, bx: number, by: number, w: number, taper = false) => inkCut(p, [ax, ay, YD_Z], [bx, by, YD_Z], YD_OUT, w, taper);
// A window: its frame and its bars, `cols` by `rows` panes, and the light behind them after dark.
export function ydWindow(p: SkPen, cx: number, y: number, w: number, h: number, cols: number, rows: number, r: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2, t = 0.11;
  skGlow(p.s, 0.1 + 1.3 * r, true); p.s.box(cx, y + h / 2, -0.012, w, h, 0.02, YD_LIT[Math.floor(r * 97) % 3]); p.s.aux.set(0, 0, -1);
  for (let i = 0; i <= cols; i++) ydLine(p, x0 + w * i / cols, y, x0 + w * i / cols, y + h, i % cols ? 0.07 : t);
  for (let i = 0; i <= rows; i++) ydLine(p, x0 - 0.05, y + h * i / rows, x1 + 0.05, y + h * i / rows, i % rows ? 0.07 : t);
}
// A few bricks left standing white, in ones and twos.
export function ydBricks(p: SkPen, x0: number, x1: number, y0: number, y1: number, n: number, rnd: Rand) {
  for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0 - 0.5), y = y0 + Math.floor(rnd() * (y1 - y0) / 0.24) * 0.24; ydLine(p, x, y, x + 0.42, y, 0.14); if (rnd() < 0.5) ydLine(p, x + 0.26, y + 0.24, x + 0.68, y + 0.24, 0.14); }
}
// A black body under a steep roof whose ridge runs along the street, or (`gable`) whose gable faces it, its edges cut white.
// The height of its eaves.
export function ydBody(p: SkPen, b: InkLot, floorH: number, gable: boolean) {
  const { w, d, y0 } = b, eave = y0 + b.floors * floorH, s = p.s, rise = gable ? Math.min(4.6, w * 0.55) : Math.min(3.4, d * 0.34), top = eave + rise;
  s.box(w / 2, (y0 + eave) / 2, d / 2, w, eave - y0, d, SK_INK);
  if (gable) {
    s.prism(w / 2, eave + rise / 2, d / 2, d, rise, w, SK_INK, Math.PI / 2);
    ydLine(p, 0, eave, w / 2, top, 0.2); ydLine(p, w / 2, top, w, eave, 0.2);
  } else {
    s.prism(w / 2, eave + rise / 2, d / 2, w, rise, d + 0.5, SK_INK, 0);
    inkCut(p, [0, top, d / 2 - 0.02], [w, top, d / 2 - 0.02], YD_OUT, 0.16);
    inkCut(p, [0.1, eave, -0.27], [w - 0.1, eave, -0.27], YD_OUT, 0.2);
    // (The roof's courses: a few cuts that enter and leave.)
    const n: [number, number, number] = [0, 0.7, -0.7];
    for (let i = 0; i < 5; i++) { const t = 0.2 + 0.62 * b.h(20 + i), x = w * b.h(30 + i) * 0.7, z = -0.25 + (d / 2 + 0.25) * t - 0.03; inkCut(p, [x, eave + rise * t + 0.03, z], [Math.min(w - 0.1, x + 1 + 1.6 * b.h(40 + i)), eave + rise * t + 0.03, z], n, 0.12, true); }
  }
  for (const [open, x, sx] of [[b.open[0], 0, -1], [b.open[1], w, 1]] as const) if (open) {
    const n: [number, number, number] = [sx, 0, 0], X = x + sx * 0.03;
    inkCut(p, [X, y0, 0.06], [X, eave, 0.06], n, 0.12);
    if (!gable) { inkCut(p, [X, eave, -0.2], [X, top, d / 2], n, 0.18); inkCut(p, [X, top, d / 2], [X, eave, d + 0.2], n, 0.18); }
  }
  ydLine(p, 0.06, y0 + 0.3, 0.06, eave, 0.09); ydLine(p, w - 0.06, y0 + 0.3, w - 0.06, eave, 0.09);
  return eave;
}
export function ydChimney(p: SkPen, x: number, y: number, z: number, h: number) {
  p.s.box(x, y + h / 2, z, 0.9, h, 0.7, SK_INK);
  inkCut(p, [x - 0.5, y + h, z - 0.37], [x + 0.5, y + h, z - 0.37], YD_OUT, 0.16); inkCut(p, [x - 0.45, y, z - 0.37], [x - 0.45, y + h, z - 0.37], YD_OUT, 0.08);
}
export function ydDoor(p: SkPen, x: number, h = 2.3) {
  const y = p.y0, w = 1.1;
  for (const e of [-1, 1]) ydLine(p, x + e * (w / 2 + 0.08), y, x + e * (w / 2 + 0.08), y + h, 0.14);
  ydLine(p, x - w / 2 - 0.2, y + h + 0.05, x + w / 2 + 0.2, y + h + 0.05, 0.2);
  for (const e of [-0.25, 0.25]) { ydLine(p, x + e, y + 0.3, x + e, y + 1.1, 0.08); ydLine(p, x + e, y + 1.3, x + e, y + 2.0, 0.08); }
}
