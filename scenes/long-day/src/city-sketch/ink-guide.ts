// The open frames and guide lines of the unfinished city (docs/histories/inkwell.md, "Inkwell's buildings"): lofts whose
// lines run on past their corners, blocks that stop at one corner, and houses drawn with the front wall removed. Nothing
// here is hatched. What was cut through or left bare is solid ink, and the rest is outline.
import type { Rand } from "../rng.ts";
import type { BuildingType } from "../streetbuild.ts";
import { skGlow } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";
import { inkCut, inkDoor, inkOn } from "./ink-kit.ts";
import type { InkLot } from "./ink-kit.ts";
import type { SkPen } from "./sketch-buildings-town.ts";

type GdPt = readonly [number, number];
const GD_LIT = [0xffc65a, 0xffb347, 0xffd47a], GD_Z = -0.02;
const gdBox = (p: SkPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color = SK_INK) => p.s.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color);
// A flat shape in the plane z, its points in order round it, facing the street (or, with `nz` 1, the yard).
function gdFace(p: SkPen, q: readonly GdPt[], z: number, color: number, nz = -1) {
  for (let i = 1; i + 1 < q.length; i++) p.s.tri(q[0][0], q[0][1], z, q[i][0], q[i][1], z, q[i + 1][0], q[i + 1][1], z, color, [0, 0, nz], p.s.aux.z !== -1);
}
// The strip from z0 to z1 that stands on the line from a to b, facing (nx, ny).
function gdStrip(p: SkPen, a: GdPt, b: GdPt, z0: number, z1: number, color: number, nx: number, ny: number) {
  p.s.tri(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, color, [nx, ny, 0], p.s.aux.z !== -1); p.s.tri(a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1, color, [nx, ny, 0], p.s.aux.z !== -1);
}
// A solid with the outline `q` (counterclockwise in x and y) from z0 back to z1, its front in `front`.
function gdSolid(p: SkPen, q: readonly GdPt[], z0: number, z1: number, front = SK_PAPER) {
  gdFace(p, q, z0, front); gdFace(p, q, z1, SK_PAPER, 1);
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.01) gdStrip(p, a, b, z0, z1, SK_PAPER, (b[1] - a[1]) / l, (a[0] - b[0]) / l); });
}
const gdRing = (p: SkPen, q: readonly GdPt[], z: number) => p.k.poly(q.map(([x, y]) => [x, y, z]), true);
// A window from x0 to x1: its outline (unless it is `bare`, between lines already drawn), `cols` panes across, a rail at `rail` of its height, and its light after dark.
function gdWindow(p: SkPen, x0: number, x1: number, y0: number, y1: number, cols: number, rail: number, r: number, bare = false) {
  const k = p.k;
  if (!bare) k.poly([[x0, y0, GD_Z], [x1, y0, GD_Z], [x1, y1, GD_Z], [x0, y1, GD_Z]], true);
  for (let i = 1; i < cols; i++) k.seg(x0 + (x1 - x0) * i / cols, y0, GD_Z, x0 + (x1 - x0) * i / cols, y1, GD_Z);
  if (rail) k.seg(x0, y0 + (y1 - y0) * rail, GD_Z, x1, y0 + (y1 - y0) * rail, GD_Z);
  skGlow(p.s, 0.1 + 1.3 * r, true); p.s.boxFaces(32, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0 - 0.14, y1 - y0 - 0.14, 0.02, GD_LIT[Math.floor(r * 97) % 3]); p.s.aux.set(0, 0, -1);
}
// What is left of x0 to x1 on the ground floor beside the door, or null where less than a metre is.
function gdBeside(b: InkLot, x0: number, x1: number): [number, number] | null {
  const a = b.door - 1.25, c = b.door + 1.25;
  if (x1 > a && x0 < c) { if (a - x0 > x1 - c) x1 = Math.min(x1, a); else x0 = Math.max(x0, c); }
  return x1 - x0 < 1 ? null : [x0, x1];
}

// A loft. The guide lines along the heads and the sides of its windows were never rubbed out, so they are lines of the
// frame, and they run on past the wall's edges. Over the roof the frame is built as beams.
const gdLoft = inkOn((p, b, rnd) => {
  const { w, d, y0, floors } = b, k = p.k, h = b.h, fh = 3.3 + 0.4 * h(1), top = y0 + floors * fh, n = Math.max(2, Math.round(w / (3.2 + 1.5 * h(2)))), bw = w / n, Z = -0.03, T = 0.1;
  // In half of them the glass fills the grid from line to line. In the others each window stands in white wall.
  const full = h(3) < 0.5, inset = full ? 0 : bw * (0.14 + 0.1 * h(4)), sill = full ? 0 : 0.9, head = full ? fh : fh - 0.55, cols = full ? 1 : 1 + Math.floor(h(5) * 2.5), kind = Math.floor(h(6) * 3), flip = h(7) < 0.5, X = (x: number) => flip ? w - x : x;
  gdBox(p, 0, y0, 0, w, top, d, SK_PAPER);
  k.seg(0, y0, 0, w, y0, 0); k.seg(0, top, d, w, top, d);
  for (const x of [0, w]) { k.seg(x, y0, d, x, top, d); if (b.open[x ? 1 : 0]) k.seg(x, y0, 0, x, y0, d); }
  // How far a line at height y runs on past side i: far over a street, a little into a gap, and beside a neighbour from the roof's edge up.
  const past = (i: number, y: number, s: number) => b.street[i] ? 0.7 + 1.7 * h(s + i * 0.5) : b.open[i] && y < top ? 0.25 + 0.3 * h(s + i * 0.5) : y >= top ? 0.4 + 0.8 * h(s + i * 0.5) : 0;
  const line = (y: number, s: number) => k.seg(-past(0, y, s), y, Z, w + past(1, y, s), y, Z), beam = (y: number, s: number, x0 = 0, x1 = w) => gdBox(p, x0 > 0 ? x0 : -(past(0, y, s) || -0.005), y - T / 2, -0.107, x1 < w ? x1 : w + (past(1, y, s) || -0.005), y + T / 2, 0.013);
  // (The lowest line is a beam, and so are the ends that stand out over the pavement.)
  let low = -1; line(top, 9);
  for (let f = 0; f < floors; f++) if (f || !full) { const y = y0 + f * fh + (full ? 0 : head); if (y > top - 0.1) continue; if (low < 0) beam(low = y, 10 + f); else line(y, 10 + f); }
  for (const i of [0, 1]) { const x = i * w; k.seg(x, top, -0.6 - 0.55 * h(30 + i), x, top, d); if (b.open[i]) k.seg(x, low, 0, x, low, d); }
  for (let i = 0; i <= n; i++) if (i % n === 0 || h(80 + i) < 0.3) { const x = Math.max(T / 2, Math.min(w - T / 2, i * bw)); gdBox(p, x - T / 2, low - T / 2, -0.55 - 0.6 * h(32 + i), x + T / 2, low + T / 2, 0); }
  // The frame over the roof: a storey that was only ruled, or posts of all heights under one long wire, or one tall bay.
  const H = kind === 0 ? 2.3 + 0.7 * h(8) : 3 + 0.5 * h(8), wide = Math.max(1, Math.round(n * 0.35)) * bw, B = Math.min(d - 1, 4);
  const post = (at: number, up: number, z = 0) => { const x = Math.max(T / 2, Math.min(w - T / 2, at)); gdBox(p, x - T / 2, top, z, x + T / 2, top + up, z + T); }, up = [0, 0];
  for (let i = 0; i <= n; i++) {
    const x = i * bw, edge = i % n === 0, tall = kind === 0 ? H + 0.3 + 0.6 * h(40 + i) : kind === 1 ? 1 + 2.8 * h(40 + i) : 0, foot = Math.abs(x - b.door) < 1.25 ? y0 + fh : y0;
    if (edge) { k.seg(x, y0, 0, x, top, 0); up[i ? 1 : 0] = tall; if (kind < 2) post(x, tall); }
    else if (full) k.seg(x, foot, Z, x, top + (kind < 2 ? tall : 0), Z);
    else if (kind < 2 && h(60 + i) < 0.7) k.seg(x + inset, y0 + fh, Z, x + inset, top + tall, Z);
  }
  if (kind === 0) {
    const y = top + H; beam(y, 50); k.seg(0, y, B, w, y, B);
    for (const x of [0, w]) { k.seg(x, y, -1, x, y, B + 0.8); k.seg(x, top, B, x, y + 0.5, B); }
  } else if (kind === 1) {
    const s = (up[1] - up[0]) / w, a = b.open[0] ? 2 : 1, c = b.open[1] ? 2 : 1;
    k.seg(-a, top + up[0] - s * a, Z, w + c, top + up[1] + s * c, Z); beam(top + 0.9, 50);
  } else {
    const y = top + H, e = flip ? 1 : 0;
    if (flip) beam(y, 50, w - wide - 1.4); else beam(y, 50, 0, wide + 1.4);
    for (const x of [X(0), X(wide)]) { post(x, H + 0.8); k.seg(x, y, -1, x, y, B + 0.6); k.seg(x, top, B, x, y + 0.5, B); }
    k.seg(X(-0.6), y, B, X(wide + 0.6), y, B); k.seg(X(-0.6), y + 0.6 * H / wide, Z, X(Math.min(w, wide + 2.5 + e)), top - Math.min(w - wide, 2.5 + e) * H / wide, Z);
  }
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    const y = y0 + f * fh, a = i * bw + inset, c = a + bw - 2 * inset, q: [number, number] | null = f ? [a, c] : gdBeside(b, a, c), r = rnd();
    if (q) gdWindow(p, q[0], q[1], y + (f ? sill : 0.45), y + head, f ? cols : 1, full && f && h(70 + i + f * 7) < 0.3 ? 0.62 : 0, r, full && f > 0);
  }
  inkDoor(p, b);
});

// A block whose drawing stopped at one upper corner. The wall there was never drawn, and the frame, its floors and its
// stairs stand bare.
const gdUnfinished = inkOn((p, b, rnd) => {
  const { w, d, y0, floors } = b, k = p.k, h = b.h, fh = 3.1 + 0.2 * h(1), top = y0 + floors * fh, D = Math.min(d - 3, 3.6 + 1.6 * h(2)), T = 0.2;
  // `flip` puts the bare corner at x = 0. It stands on a side that is seen, where there is one.
  const flip = b.open[0] === b.open[1] ? h(3) < 0.5 : b.open[0], X = (x: number) => flip ? w - x : x;
  const box = (x0: number, ya: number, z0: number, x1: number, yb: number, z1: number, color = SK_INK) => gdBox(p, Math.min(X(x0), X(x1)), ya, z0, Math.max(X(x0), X(x1)), yb, z1, color);
  const seg = (x0: number, ya: number, z0: number, x1: number, yb: number, z1: number, over = 0) => k.seg(X(x0), ya, z0, X(x1), yb, z1, over);
  const bare = Math.max(1, Math.min(floors - 1, Math.round(floors * (0.35 + 0.4 * h(4))))), gap = Math.max(3.6, w * (0.28 + 0.26 * h(5))), step = bare > 1 && gap > 6 && h(6) < 0.6 ? 1 + Math.floor(h(7) * (bare - 1)) : 0;
  // Where the finished wall ends on floor f: in one or two steps.
  const end = (f: number) => f < floors - bare ? w : w - (f < floors - bare + step ? gap * 0.5 : gap);
  gdBox(p, 0, y0, D, w, top, d, SK_PAPER);
  for (const x of [0, w]) { seg(x, y0, d, x, top, d); seg(x, top, x ? D : 0, x, top, d, 0.1); }
  seg(0, top, d, w, top, d); seg(w, y0 + (floors - bare) * fh, D, w, top, D); seg(end(floors), top, D, w, top, D);
  seg(0, y0, 0, 0, top, 0, 0.1); seg(0, y0, 0, w, y0, 0);
  for (let f = 0; f < floors;) {
    let g = f + 1; while (g < floors && end(g) === end(f)) g++;
    const e = end(f), ya = y0 + f * fh, yb = y0 + g * fh, next = g < floors ? end(g) : 0;
    box(0, ya, 0, e, yb, D, SK_PAPER);
    seg(e, ya, 0, e, yb, 0, 0.1); seg(next, yb, 0, e, yb, 0, 0.1); seg(e, yb, 0, e, yb, D);
    f = g;
  }
  // The bare frame: a floor and its posts for each storey, and the posts run on where the next one was to stand.
  const n = Math.max(1, Math.round(gap / 3.4));
  for (let f = floors - bare; f < floors; f++) {
    const e = end(f), ya = y0 + f * fh, yb = ya + fh;
    if (f < floors - 1) { box(e, yb - T, 0.02, w, yb, D, SK_PAPER); box(e, yb - T, 0, w, yb, 0.02); } else box(e, yb - T, 0, w + 0.5 * +b.open[flip ? 0 : 1], yb, T);
    if (f === floors - 1) box(w - T, yb - T, T, w, yb, D);
    for (let i = 0; i <= n; i++) { const x = w - gap + gap * i / n; if (x > e + 0.5) box(x - T, ya, 0.03, x, yb - T + (f === floors - 1 ? T + 0.6 + 0.9 * h(20 + i) : 0), 0.03 + T); }
    // A flight up to the next floor, the other way on each storey.
    const run = Math.min(3.4, w - e - 1.1), xa = e + (w - e - run) * (step ? 0.85 : 0.5), odd = (floors - f) % 2, x0 = odd ? xa : xa + run, x1 = odd ? xa + run : xa, l = Math.hypot(run, fh);
    if (f < floors - 1 || bare === 1 || h(8) < 0.5) {
      p.s.boxR(X((x0 + x1) / 2), ya + fh / 2, 1.5, l, 0.16, 1, SK_PAPER, 0, 0, Math.atan2(fh, X(x1) - X(x0)));
      inkCut(p, [X(x0), ya, 0.98], [X(x1), yb, 0.98], [0, 0, -1], 0.17, false, SK_INK);
      seg(x0, ya + 0.95, 1, x1, yb + 0.95 - (f < floors - 1 ? 0.95 : 0), 1);
    }
  }
  // The finished wall, whose windows keep to one grid.
  const m = Math.max(3, Math.round(w / (2.3 + 1.1 * h(9)))), bw = w / m, ww = bw * (0.42 + 0.26 * h(10)), wh = 1.3 + 0.6 * h(11), cols = ww > 1.3 ? 2 : 1, rail = h(12) < 0.4 ? 0.65 : 0;
  for (let f = 0; f < floors; f++) for (let i = 0; i < m; i++) {
    const c = (i + 0.5) * bw, r = rnd(); if (c + ww / 2 > end(f) - 0.35) continue;
    const a = X(c), y = y0 + f * fh + 0.85;
    if (f || Math.abs(a - b.door) > 1.25 + ww / 2) gdWindow(p, a - ww / 2, a + ww / 2, y, y + wh, cols, rail, r);
  }
  inkDoor(p, b);
});

// ---- the cutaway house ----
// The furniture, each piece drawn from the street at (x, y) and z, in outline on paper. After dark it stands dark
// against its lit room. `glow` turns the pen to the room's light.
type GdPiece = { w: number; h: number; draw: (p: SkPen, x: number, y: number, z: number, glow: () => void) => void };
const gdPart = (p: SkPen, x0: number, y0: number, x1: number, y1: number, z: number, deep: number) => { gdBox(p, x0, y0, z, x1, y1, z + deep, SK_PAPER); gdRing(p, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z - 0.01); };
const GD_ROOM: Record<string, GdPiece> = {
  table: { w: 1.7, h: 1.5, draw: (p, x, y, z) => {
    const q: GdPt[] = [[x, y + 0.75], [x + 1.6, y + 1.35], [x + 1.55, y + 1.5], [x - 0.05, y + 0.9]];
    gdSolid(p, q, z, z + 0.6); gdRing(p, q, z - 0.01);
    p.k.seg(x + 0.4, y, z, x + 1.2, y + 1.18, z); p.k.seg(x + 1.2, y, z, x + 0.4, y + 0.88, z);
  } },
  bed: { w: 2.1, h: 1.1, draw: (p, x, y, z) => { gdPart(p, x, y + 0.2, x + 2, y + 0.6, z, 0.7); gdPart(p, x, y + 0.6, x + 0.5, y + 0.8, z + 0.1, 0.5); gdPart(p, x - 0.1, y, x, y + 1.1, z, 0.7); p.k.seg(x + 1.95, y, z, x + 1.95, y + 0.2, z); } },
  shelves: { w: 1.2, h: 1.9, draw: (p, x, y, z) => {
    gdPart(p, x, y, x + 1.1, y + 1.9, z + 0.3, 0.3);
    for (const [i, a] of [[0, 0.1], [1, 0.5], [2, 0.2]] as const) { const v = y + 0.1 + i * 0.6; if (i) p.k.seg(x, v - 0.05, z + 0.28, x + 1.1, v - 0.05, z + 0.28); gdBox(p, x + a, v, z + 0.26, x + a + 0.45, v + 0.34, z + 0.3); }
  } },
  lamp: { w: 0.6, h: 1.8, draw: (p, x, y, z, glow) => {
    const q: GdPt[] = [[x, y + 1.35], [x + 0.6, y + 1.35], [x + 0.45, y + 1.8], [x + 0.15, y + 1.8]];
    p.k.seg(x + 0.3, y, z, x + 0.3, y + 1.35, z); p.k.seg(x + 0.1, y + 0.02, z, x + 0.5, y + 0.02, z);
    glow(); gdFace(p, q, z, 0xffe27a); p.s.aux.set(0, 0, -1); gdRing(p, q, z - 0.01);
  } },
};
// A flight of stairs from (x0, y) to (x1, y1), its treads towards the street.
function gdStair(p: SkPen, x0: number, y: number, x1: number, y1: number, z0: number, z1: number) {
  const n = 8, dx = (x1 - x0) / n, dy = (y1 - y) / n, q: number[][] = [[x0, y, z0 - 0.01]];
  for (let i = 0; i < n; i++) q.push([x0 + i * dx, y + (i + 1) * dy, z0 - 0.01], [x0 + (i + 1) * dx, y + (i + 1) * dy, z0 - 0.01]);
  p.k.poly(q); p.k.seg(x0 + dx, y, z0 - 0.01, x1, y1 - dy, z0 - 0.01);
  const s: GdPt[] = [[x0, y], [x0 + dx, y], [x1, y1 - dy], [x1, y1]]; gdSolid(p, dx > 0 ? s : s.reverse(), z0, z1);
}
// A house drawn without its front wall. What the cut goes through is solid ink: the floors, the walls and the roof. The
// door keeps a bay of plain wall.
const gdCutaway = inkOn((p, b, rnd) => {
  const { w, d, y0, floors, door } = b, k = p.k, h = b.h, fh = 2.85 + 0.25 * h(1), D = 1.5 + 0.4 * h(2), T = 0.3, shape = Math.floor(h(3) * 3), low = y0 + floors * fh - (shape === 1 ? 0.6 : shape ? 0.3 : 0);
  const at = w * (0.3 + 0.4 * h(4)), hi = low + (shape === 1 ? Math.min(3.2, w * 0.3) : Math.min(1.9, w * 0.18)), R: GdPt[] = shape === 0 ? [[0, low], [w, low]] : shape === 1 ? [[0, low], [at, hi], [w, low]] : h(4) < 0.5 ? [[0, low], [w, hi]] : [[0, hi], [w, low]];
  const roof = (x: number) => { for (let i = 0; i + 1 < R.length; i++) if (x <= R[i + 1][0] || i + 2 === R.length) return R[i][1] + (R[i + 1][1] - R[i][1]) * (x - R[i][0]) / (R[i + 1][0] - R[i][0]); return low; };
  // The outline from x0 to x1 that stands on y and reaches the ceiling `v` or, on the top floor, the roof.
  const shapeOf = (x0: number, x1: number, y: number, v: number | null): GdPt[] => v !== null ? [[x0, y], [x1, y], [x1, v], [x0, v]]
    : [[x0, y], [x1, y], [x1, roof(x1) - T], ...(shape === 1 && at > x0 + 0.01 && at < x1 - 0.01 ? [[at, hi - T] as GdPt] : []), [x0, roof(x0) - T]];
  const bar = (q: readonly GdPt[]) => gdSolid(p, q, 0, D, SK_INK);
  gdSolid(p, [[0, y0], [w, y0], ...[...R].reverse()], D, d);
  for (const [x, y] of R) k.seg(x, y, 0, x, y, d, 0.1);
  k.poly(R.map(([x, y]) => [x, y, d])); for (const [i, x] of [[0, 0], [1, w]] as const) { k.seg(x, y0, d, x, roof(x), d); if (b.open[i]) k.seg(x, y0, 0, x, y0, d); }
  for (let i = 0; i + 1 < R.length; i++) bar([[R[i][0], R[i][1] - T], [R[i + 1][0], R[i + 1][1] - T], R[i + 1], R[i]]);
  // The door's bay, which reaches the roof in some houses.
  let B0 = door - 1.3, B1 = door + 1.3; if (B0 < 1.6) B0 = 0; if (w - B1 < 1.6) B1 = w;
  const tall = (B0 === 0 || B1 === w || w > 11) && h(5) < 0.5 ? floors : 1, y1 = y0 + tall * fh - T, bay = shapeOf(B0, B1, y0, tall === floors ? null : y1);
  gdSolid(p, bay, 0, D); gdRing(p, bay, GD_Z);
  for (let f = 1; f < tall; f++) { const c = (B0 + B1) / 2; gdWindow(p, c - 0.5, c + 0.5, y0 + f * fh + 0.7, y0 + f * fh + 1.7, 1, 0, rnd()); }
  // Each floor's rooms: what the bay leaves, a wide one parted in two.
  const rooms: { x0: number; x1: number; y: number; v: number | null }[] = [];
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * fh, v = f < floors - 1 ? y + fh - T : null, runs = f < tall ? [[0, B0], [B1, w]] : [[0, w]];
    for (const [a, c] of runs) {
      if (c - a < 1) continue;
      if (f) bar([[a, y - T], [c, y - T], [c, y], [a, y]]);
      else gdBox(p, a + 0.01, y0, 0, c - 0.01, y0 + 0.12, 0.08);
      const l = a === 0 ? T : 0, r = c === w ? T : 0, x0 = a + l, x1 = c - r;
      if (l) bar(shapeOf(0, T, y, v)); if (r) bar(shapeOf(w - T, w, y, v));
      if (x1 - x0 < 5.6) rooms.push({ x0, x1, y, v });
      else { const m = x0 + (x1 - x0) * (0.38 + 0.24 * h(10 + f)); bar(shapeOf(m - 0.08, m + 0.08, y, v)); rooms.push({ x0, x1: m - 0.08, y, v }, { x0: m + 0.08, x1, y, v }); }
    }
  }
  // Their light, the stairs, and three or four pieces of furniture in the whole house.
  const ground = rooms.filter((r) => r.y === y0).sort((a, c) => c.x1 - c.x0 - a.x1 + a.x0)[0], want = h(6) < 0.5 ? ["table", "bed", "lamp", "shelves"] : ["bed", "table", "shelves", "lamp"];
  rooms.sort((a, c) => c.x1 - c.x0 - a.x1 + a.x0 || a.x0 - c.x0).forEach((r, i) => {
    const q = shapeOf(r.x0, r.x1, r.y, r.v), t = rnd(), on = t < 0.25 ? 9 : t, color = GD_LIT[Math.floor(rnd() * 3)], glow = () => skGlow(p.s, on, false), G = 0.015;
    glow(); gdFace(p, q, D - 0.02, color); gdStrip(p, [r.x0, r.y + G], [r.x1, r.y + G], 0.02, D - 0.02, color, 0, 1);
    gdStrip(p, [r.x0 + G, r.y], [r.x0 + G, q[q.length - 1][1]], 0.02, D - 0.02, color, 1, 0); gdStrip(p, [r.x1 - G, r.y], [r.x1 - G, q[2][1]], 0.02, D - 0.02, color, -1, 0); p.s.aux.set(0, 0, -1);
    k.poly(q.map(([x, y]) => [x, y, D - 0.03]), true);
    let x0 = r.x0 + 0.3, x1 = r.x1 - 0.3;
    if (r === ground) { const run = Math.min(2.6, x1 - x0), left = h(7) < 0.5, a = left ? x0 : x1, c = left ? x0 + run : x1 - run; gdStair(p, h(8) < 0.5 ? a : c, r.y, h(8) < 0.5 ? c : a, r.y + fh - T, D - 0.9, D - 0.1); if (left) x0 += run + 0.2; else x1 -= run + 0.2; }
    const put: GdPiece[] = []; let wide = 0;
    for (const name of [...want]) { const P = GD_ROOM[name]; if (put.length < 2 && wide + P.w + 0.3 * put.length <= x1 - x0 && (r.v !== null || Math.min(roof(x0), roof(x1)) - T > r.y + P.h)) { put.push(P); wide += P.w; want.splice(want.indexOf(name), 1); } }
    let x = x0 + (x1 - x0 - wide) / (put.length + 1);
    for (const P of put) { P.draw(p, x, r.y + 0.02, 0.45, glow); x += P.w + (x1 - x0 - wide) / (put.length + 1); }
    // The glass: a glint, and nothing else.
    const g = r.x0 + (r.x1 - r.x0) * 0.12; for (const e of [0, 0.3]) k.seg(g + e, r.y + 1.6, 0.03, g + e + 0.5, r.y + 2.2, 0.03);
  });
  inkDoor(p, b, h(9) < 0.4);
});

export const GUIDE_TYPES: Record<string, BuildingType> = {
  guidelineloft: { draw: gdLoft, years: [1978, 2023], width: [9, 24], depth: [10, 18], floors: [2, 9], mats: ["brick"], shop: "may", mid: true },
  unfinishedblock: { draw: gdUnfinished, years: [1985, 2023], width: [11, 24], depth: [10, 18], floors: [3, 9], mats: ["brick"], mid: true },
  cutawayhouse: { draw: gdCutaway, years: [1990, 2023], width: [7, 14], depth: [8, 12], floors: [2, 3], mats: ["brick"], mid: true },
};
