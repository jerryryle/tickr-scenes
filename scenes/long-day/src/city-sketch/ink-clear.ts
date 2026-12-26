// The bare white buildings of the clear line (docs/histories/inkwell.md, "Inkwell's buildings"): one even outline that
// stops at its corners, few openings and large blank walls. Nothing here is hatched, so no skMass is used. After dark
// the long lit windows carry the picture.
import type { BuildingType } from "../streetbuild.ts";
import { skGlow } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";
import { inkCut, inkDoor, inkLetters, inkOn } from "./ink-kit.ts";
import type { InkLot } from "./ink-kit.ts";
import type { SkPen } from "./sketch-buildings-town.ts";

type ClP = readonly number[];
const CL_LIT = [0xffc65a, 0xffb347, 0xffd47a], CL_OUT: [number, number, number] = [0, 0, -1];
const CL_DOOR = 1.25;   // how far from its door's middle a front stays clear on the ground floor

// The designs are drawn as if the door stood in the half of the front near x = 0. X gives a place along the real front.
interface ClPen { p: SkPen; b: InkLot; X: (x: number) => number; door: number; near: boolean; far: boolean; sun: number }
function clPen(p: SkPen, b: InkLot): ClPen {
  const m = b.door > b.w / 2;
  return { p, b, X: (x) => m ? b.w - x : x, door: m ? b.w - b.door : b.door, near: b.open[m ? 1 : 0], far: b.open[m ? 0 : 1], sun: m ? -p.L[0] : p.L[0] };
}
function clQuad(p: SkPen, a: ClP, b: ClP, c: ClP, d: ClP, color: number, face: [number, number, number], lit = false) {
  p.s.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], color, face, lit); p.s.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], color, face, lit);
}
// A paper block and its twelve edges.
function clBox(c: ClPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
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
function clWindow(c: ClPen, x0: number, x1: number, y0: number, y1: number, z: number, on: () => number, pane = 1.6, room = 99) {
  const n = Math.max(1, Math.round((x1 - x0) / pane));
  clPanes(c.p, (u, y, o) => [c.X(u), y, z - o], x0, x1, y0, y1, n, Math.min(room, n), on, CL_OUT);
}
// One small window in a side wall that stands clear, at x.
function clSide(c: ClPen, x: number, out: number, z: number, y: number, w: number, h: number, on: () => number) {
  const s = Math.sign(c.X(1) - c.X(0)) * out;
  clPanes(c.p, (u, v, o) => [c.X(x) + s * o, v, u], z - w / 2, z + w / 2, y, y + h, 1, 1, on, [s, 0, 0]);
}
// The wider clear part of a ground floor from x0 to x1, beside the door.
const clBeside = (c: ClPen, x0: number, x1: number): [number, number] => c.door - CL_DOOR - x0 > x1 - c.door - CL_DOOR ? [x0, c.door - CL_DOOR] : [c.door + CL_DOOR, x1];

const clHouse = inkOn((p, b, rnd) => {
  const c = clPen(p, b), { w, d, y0, h } = b, fh = 2.9 + 0.2 * h(2), top = y0 + fh * b.floors, y1 = y0 + fh, two = b.floors > 1, H = 1.2 + 0.3 * h(3);
  let kind = two ? ["step", "void", "run", "slab"][Math.floor(h(1) * 4)] : ["slab", "void", "run"][Math.floor(h(1) * 3)];
  let gap = kind === "void" ? Math.min(3.4, w * 0.36) : kind === "run" ? 1.6 + 0.12 * w : 0;
  const long = (z: number, x0: number, x1: number, y: number) => clWindow(c, x0, x1, y + 0.95, y + 0.95 + H, z, rnd, 1.7);
  const [t0, t1] = clBeside(c, 0.5, w - gap - 0.5); if (gap && (w - gap < c.door + CL_DOOR || t1 - t0 < 1.8)) { kind = "slab"; gap = 0; }
  const e = w - gap, slab = kind === "slab" || (kind === "void" && !two);
  const inn = (open: boolean) => slab && open ? 0.45 : 0, a0 = kind === "slab" ? inn(c.near) : 0, a1 = e - (kind === "slab" ? inn(c.far) : 0);
  inkDoor(p, b, true);
  // The ground floor and its long window.
  clBox(c, a0, y0, 0, a1, kind === "slab" ? top : y1, d);
  const [g0, g1] = clBeside(c, a0 + 0.5, a1 - 0.5); if (g1 - g0 > 1) long(0, g0, g1, y0);
  if (kind === "void") {   // (A car stands in the void. A room closes it at the back, and a post or a wall holds its corner.)
    clBox(c, e, y0, d * 0.62, w, y1, d);
    clBox(c, w - (c.far ? 0.16 : 0.2), y0, 0.05, w, y1, c.far ? 0.21 : d * 0.62);
  }
  if (kind === "run") clBox(c, e, y0, 0, w, y0 + 2.1, 0.22);
  if (slab) clBox(c, 0, top, -0.9, w, top + 0.32, d + (c.near || c.far ? 0.3 : 0));
  // The upper floor.
  if (kind === "step") {
    const u = w * (0.6 + 0.1 * h(4)), far = h(5) < 0.6, x0 = far ? w - u : 0, z = 2.2, r = y1 + 0.95;
    clBox(c, x0, y1, z, x0 + u, top, d); long(z, x0 + 0.5, x0 + u - 0.5, y1);
    p.k.poly([[0.08, y1, z], [0.08, r, z], [0.08, r, 0.08], [w - 0.08, r, 0.08], [w - 0.08, r, z], [w - 0.08, y1, z]]);
    for (const x of [0.08, w / 2, w - 0.08]) p.k.seg(x, y1, 0.08, x, r, 0.08);
  } else if (two && kind === "slab") long(0, a0 + 0.5, a1 - 0.5, y1);
  else if (two) { const x1 = kind === "void" ? w : e; clBox(c, 0, y1, 0, x1, top, d); long(0, h(4) < 0.5 ? x1 * 0.4 : 0.5, x1 - 0.5, y1); }
  if (slab || h(6) < 0.35) { const x = Math.min(e, w) * (h(5) < 0.6 ? 0.8 : 0.2), t = top + (slab ? 0.32 : 0); clBox(c, x - 0.35, t, d * 0.45, x + 0.35, t + 1.1, d * 0.45 + 1.5); }
  if (c.near && h(7) < 0.6) clSide(c, a0, -1, d * 0.55, y0 + 1.1, 1.3, 1.1, rnd);
});

const clFlats = inkOn((p, b, rnd) => {
  const c = clPen(p, b), { w, d, y0, h } = b, fh = 3.0, top = y0 + 0.3 + fh * b.floors, D = c.door, FY = (f: number) => y0 + 0.15 + f * fh;
  // The one shadow is cast by a stair shaft on the side away from the town's light, or it lies in the porch.
  const dark = 1.3, s0 = Math.max(0.3, D - 1.45), s1 = D + 1.45, toFar = c.sun < 0, room = toFar ? w - s1 : s0;
  const shaft = h(1) < 0.55 && room > 2.4, zf = shaft ? 1 : 0;
  clBox(c, 0, y0, zf, w, top, d);
  const spans: [number, number][] = [[0.6, s0 - 0.4], [s1 + 0.4, w - 0.6]];
  let g0 = D - CL_DOOR, g1 = D + CL_DOOR;
  if (shaft) {
    clBox(c, s0, y0, 0, s1, top + 1.7, 4);
    const q = toFar ? [s1, s1 + dark] : [s0 - dark, s0], z = zf - 0.015; if (toFar) spans[1][0] = s1 + dark + 0.4; else spans[0][1] = s0 - dark - 0.4;
    clQuad(p, [c.X(q[0]), y0, z], [c.X(q[1]), y0, z], [c.X(q[1]), top, z], [c.X(q[0]), top, z], SK_INK, CL_OUT);
    for (let f = 1; f < b.floors; f++) clWindow(c, D - 0.5, D + 0.5, FY(f) - 0.1, FY(f) + 1.7, 0, rnd);
  } else {
    const wide = Math.min(2.2 + 2.6 * h(2), w - 0.5 - D); g0 = Math.max(0.4, D - 1.5); g1 = D + wide;
    clQuad(p, [c.X(g0), y0, -0.01], [c.X(g1), y0, -0.01], [c.X(g1), y0 + 2.75, -0.01], [c.X(g0), y0 + 2.75, -0.01], SK_INK, CL_OUT);
    clQuad(p, [b.door - 0.55, y0, -0.016], [b.door + 0.55, y0, -0.016], [b.door + 0.55, y0 + 2.2, -0.016], [b.door - 0.55, y0 + 2.2, -0.016], SK_PAPER, CL_OUT);
    clBox(c, g0 - 0.2, y0 + 2.75, -1.1, g1 + 0.2, y0 + 2.97, 0);
  }
  inkDoor(p, b, true);
  // The wider side has the balconies, in ladders or in long decks, and the other has one column of windows or nothing.
  // Ladders stand at the outer end, which leaves a blank wall beside them.
  const big = spans[0][1] - spans[0][0] > spans[1][1] - spans[1][0] ? 0 : 1, deck = h(3) < 0.4;
  spans.forEach(([x0, x1], i) => {
    const L = x1 - x0; if (L < 1.4 || (i !== big && b.floors > 5 && h(4) < 0.6)) return;
    const n = i === big ? Math.max(1, Math.min(deck ? 4 : 2, Math.floor(L / 3.6))) : 1, pitch = Math.min(4.2, L / n), bw = Math.min(2.8, L);
    for (let f = 0; f < b.floors; f++) {
      const y = FY(f);
      if (i === big && f && deck) clBox(c, x0, y - 0.1, zf - 1, x1, y + 0.95, zf);
      for (let j = 0; j < n; j++) {
        const x = deck || i !== big ? x0 + L * (j + 0.5) / n : i ? x1 - pitch * (j + 0.5) : x0 + pitch * (j + 0.5);
        if (i === big && f) { if (!deck) clBox(c, x - bw / 2, y - 0.1, zf - 1, x + bw / 2, y + 0.95, zf); clWindow(c, x - bw * 0.42, x + bw * 0.42, y + 0.95, y + 2.35, zf, rnd, 1.1); }
        else if (f || x + 0.8 < g0 || x - 0.8 > g1) clWindow(c, x - 0.65, x + 0.65, y + 1.05, y + 2.25, zf, rnd);
      }
    }
  });
  for (const [open, x, out] of [[c.near, 0, -1], [c.far, w, 1]] as const) if (open) for (let f = 1; f < b.floors; f++) clSide(c, x, out, d * 0.6, FY(f) + 1.05, 1.2, 1.2, rnd);
  if (!shaft) clBox(c, w * 0.5, top, d * 0.4, w * 0.5 + 3.4, top + 1.9, d * 0.4 + 3);
});

const CL_WORDS = ["BREAD", "SHOES", "PAPER", "TEA", "RADIO", "MILK", "WOOL", "FRAMES", "HATS", "SOAP", "LAMPS", "TOYS"];
const clShop = inkOn((p, b, rnd) => {
  const c = clPen(p, b), { w, d, y0, h } = b, base = 4.7, fh = 3.0, top = y0 + base + fh * (b.floors - 1) + 0.2, word = CL_WORDS[Math.floor(h(1) * CL_WORDS.length)];
  clBox(c, 0, y0, 0, w, top, d); inkDoor(p, b, true);
  // The one large pane, with two strokes of light across it, under the canopy.
  const [g0, g1] = clBeside(c, 0.45, w - 0.45), q0 = Math.max(g0, g1 - 8);
  clWindow(c, q0, g1, y0 + 0.45, y0 + 2.5, 0, () => 0.3 * rnd(), 99);
  for (const t of [0.3, 0.6]) p.k.seg(c.X(q0 + t), y0 + 1.6, -0.03, c.X(q0 + t + 0.5), y0 + 2.2, -0.03);
  const all = h(2) < 0.5; clBox(c, all ? 0 : Math.max(0, q0 - 0.25), y0 + 2.75, -1.1, all ? w : g1 + 0.25, y0 + 2.97, 0);
  // The sign, in thick ink.
  const lh = Math.min(1.15, (w - 0.8) / word.length / 0.9), lw = word.length * lh * 1.0, t = lh * 0.28, free = w - 0.9 - lw, x0 = 0.45 + Math.max(0, free) * (h(3) < 0.5 ? 0.5 : c.X(0) ? 1 : 0), W = Math.min(lw, w - 0.9);
  inkLetters(word, x0, x0 + W, y0 + 3.3, lh, (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay), u = (bx - ax) / l * t / 2, v = (by - ay) / l * t / 2; inkCut(p, [ax - u, ay - v, -0.02], [bx + u, by + v, -0.02], CL_OUT, t, false, SK_INK); });
  for (let f = 1; f < b.floors; f++) {
    const y = y0 + base + (f - 1) * fh + 0.9;
    if (h(4) < 0.6) clWindow(c, w * 0.3, w - 0.6, y, y + 1.25, 0, rnd, 1.7); else for (const t of [0.25, 0.75]) clWindow(c, w * t - 0.7, w * t + 0.7, y, y + 1.4, 0, rnd);
  }
});

const clSchool = inkOn((p, b, rnd) => {
  const c = clPen(p, b), { s, k } = p, { w, d, y0, h } = b, fh = 3.3, eave = y0 + fh * b.floors, n = Math.max(4, Math.round(w / (4 + 1.6 * h(1)))), rise = w / n * (0.34 + 0.1 * h(2)), t = 0.34, ov = 0.9, glass = h(3) < 0.45;
  s.span(0, y0, 0, w, eave, d, SK_PAPER); k.poly([[0, eave, 0], [0, y0, 0], [w, y0, 0], [w, eave, 0]]); k.poly([[0, y0, 0], [0, y0, d], [w, y0, d], [w, y0, 0]]); for (const x of [0, w]) k.seg(x, y0, d, x, eave, d);
  inkDoor(p, b, true);
  // The roof is one folded sheet. Its folds run back from the street, and either a valley or a ridge lies at its ends.
  const ph = h(4) < 0.6 ? 0 : 1, Y = (i: number) => eave + ((i + ph) % 2 ? rise : 0), z0 = -ov, z1 = d + 0.4;
  for (let i = 0; i < 2 * n; i++) {
    const xa = w * i / (2 * n), xb = w * (i + 1) / (2 * n), ya = Y(i), yb = Y(i + 1);
    for (const [z, f] of [[-0.005, -1], [d + 0.005, 1]] as const) clQuad(p, [xa, eave - 0.1, z], [xb, eave - 0.1, z], [xb, yb, z], [xa, ya, z], SK_PAPER, [0, 0, f]);   // (Each laps the wall below, which leaves no pinholes.)
    clQuad(p, [xa, ya + t, z0], [xb, yb + t, z0], [xb, yb + t, z1], [xa, ya + t, z1], SK_PAPER, [0, 1, 0]);
    clQuad(p, [xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1], SK_PAPER, [0, -1, 0]);
    for (const [z, f] of [[z0, -1], [z1, 1]] as const) { clQuad(p, [xa, ya, z], [xb, yb, z], [xb, yb + t, z], [xa, ya + t, z], SK_PAPER, [0, 0, f]); k.seg(xa, ya + t, z, xb, yb + t, z); }
    k.seg(xa, ya, z0, xb, yb, z0); k.seg(xa, ya + t, z0, xa, ya + t, z1);
  }
  k.seg(w, Y(2 * n) + t, z0, w, Y(2 * n) + t, z1);
  for (const [x, f] of [[0, -1], [w, 1]] as const) {
    const y = Y(f < 0 ? 0 : 2 * n); clQuad(p, [x, y, z0], [x, y, z1], [x, y + t, z1], [x, y + t, z0], SK_PAPER, [f, 0, 0]);
    for (const z of [z0, z1]) k.seg(x, y, z, x, y + t, z); k.seg(x, y, z0, x, y, z1);
    if (y > eave) { clQuad(p, [x, eave, 0], [x, eave, d], [x, y, d], [x, y, 0], SK_PAPER, [f, 0, 0]); for (const z of [0, d]) k.seg(x, eave, z, x, y, z); }
  }
  // The band of windows, a classroom to every four panes, with a blank wall at one end.
  const room = rnd, blank = w * (0.12 + 0.14 * h(5)), wl = 1.0, wh = 1.75;
  for (let f = 0; f < b.floors; f++) {
    const y = y0 + f * fh + wl;
    if (f) clWindow(c, 0.7, w - blank, y, y + wh, 0, room, 1.5, 4);
    else { if (c.door - CL_DOOR - 0.7 > 2) clWindow(c, 0.7, c.door - CL_DOOR, y, y + wh, 0, room, 1.5, 4); if (w - blank - c.door - CL_DOOR > 2) clWindow(c, c.door + CL_DOOR, w - blank, y, y + wh, 0, room, 1.5, 4); }
  }
  if (glass) for (let i = 1 - ph; i <= 2 * n; i += 2) if (i > 0 && i < 2 * n) {   // (The gables are lit after dark, and blank by day.)
    const x = w * i / (2 * n), g = w / (2 * n) * 0.62, y = eave + 0.12, T = eave + rise * 0.74;
    skGlow(s, 0.12 + 0.9 * rnd(), true); s.tri(x - g, y, -0.015, x + g, y, -0.015, x, T, -0.015, CL_LIT[i % 3], CL_OUT, true); s.aux.set(0, 0, -1);
  }
});

export const CLEAR_TYPES: Record<string, BuildingType> = {
  clearhouse: { draw: clHouse, years: [1931, 1974], width: [7.5, 13], depth: [7, 11], floors: [1, 2], mats: ["brick"], mid: true },
  clearflats: { draw: clFlats, years: [1946, 1974], width: [10, 24], depth: [9, 15], floors: [3, 9], mats: ["brick"], mid: true },
  outlineshop: { draw: clShop, years: [1931, 1974], width: [6, 15], depth: [7, 14], floors: [1, 3], mats: ["brick"], shop: "always", mid: true },
  sheetschool: { draw: clSchool, years: [1950, 1974], width: [16, 38], depth: [8, 12], floors: [1, 2], mats: ["brick"], mid: true },
};
