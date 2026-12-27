// The cabins of 1789 to 1840 and the hatched buildings of the steel pen (docs/histories/inkwell.md, "Inkwell's buildings").
// A steel nib draws a fine even line, so these fronts are the town's busiest: bricks, bars, dentils and crossed
// hatching. Each keeps part of its front blank, so that the detail reads.
import type { Rand } from "../rng.ts";
import type { BuildingType } from "../streetbuild.ts";
import { skGlow } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";
import { inkCut, inkDoor, inkLetters, inkOn } from "./ink-kit.ts";
import type { InkLot } from "./ink-kit.ts";
import { skChimney, skFrame, skGableRoof, skLit, skRing, skWindow } from "./sketch-buildings-town.ts";
import type { SkPen } from "./sketch-buildings-town.ts";

type PnVec = readonly [number, number, number];
const PN_OUT: PnVec = [0, 0, -1], PN_Z = -0.02, PN_GLOW = [0xffc65a, 0xffb347, 0xffd47a];
// A thick stroke of ink across the front.
const pnStroke = (p: SkPen, ax: number, ay: number, bx: number, by: number, w: number, taper = false) => inkCut(p, [ax, ay, PN_Z], [bx, by, PN_Z], PN_OUT, w, taper, SK_INK);
// The lit pane a window shows after dark, a flat quad through four corners that faces n; `r` picks its colour and when it comes on.
function pnLit(p: SkPen, A: PnVec, B: PnVec, C: PnVec, D: PnVec, n: PnVec, r: number) {
  const c = PN_GLOW[Math.floor(r * 97) % 3]; skGlow(p.s, 0.1 + 1.3 * r, true);
  p.s.tri(...A, ...B, ...C, c, n, true); p.s.tri(...A, ...C, ...D, c, n, true); p.s.aux.set(0, 0, -1);
}
const pnPane = (p: SkPen, x0: number, y0: number, x1: number, y1: number, r: number) => pnLit(p, [x0, y0, -0.01], [x1, y0, -0.01], [x1, y1, -0.01], [x0, y1, -0.01], PN_OUT, r);
// The hatching of the steel pen: strokes one way, and as many across them.
function pnCross(p: SkPen, x0: number, y0: number, x1: number, y1: number, gap = 0.36) {
  for (const s of [1, -1]) p.k.hatch([x0, y0, PN_Z], [x1 - x0, 0, 0], [0, y1 - y0, 0], gap, s, 0.06);
}
// Whether the drawing light leaves the front in shade.
const pnShaded = (p: SkPen) => skLit(p, 0, 0, -1) < 0.05;
// The paper body from x0 to x1 and up to `top`, its edges inked. A clear side and the back are hatched when they are turned
// from the light, and so is the ground in the shadow of the front and of a clear side.
function pnBody(p: SkPen, b: InkLot, x0: number, x1: number, top: number) {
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
function pnSideWindow(p: SkPen, side: 0 | 1, X: number, z: number, y: number, w: number, h: number, r: number) {
  const n: PnVec = [side ? 1 : -1, 0, 0], x = X + n[0] * 0.03, k = p.k;
  pnLit(p, [X + n[0] * 0.012, y, z - w / 2], [X + n[0] * 0.012, y, z + w / 2], [X + n[0] * 0.012, y + h, z + w / 2], [X + n[0] * 0.012, y + h, z - w / 2], n, r);
  k.poly([[x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2]], true, 0.05);
  k.seg(x, y, z, x, y + h, z); k.seg(x, y + h / 2, z - w / 2, x, y + h / 2, z + w / 2);
}
// A round window about C, `u` the way across it, facing n.
function pnRound(p: SkPen, C: PnVec, u: PnVec, n: PnVec, r: number, lit: number) {
  const at = (a: number, q: number, o: number): PnVec => [C[0] + u[0] * Math.cos(a) * q + n[0] * o, C[1] + Math.sin(a) * q, C[2] + u[2] * Math.cos(a) * q + n[2] * o], T = Math.PI * 2;
  const pts = Array.from({ length: 13 }, (_, i) => at(i / 12 * T, r, 0.03));
  p.k.poly(pts); p.k.poly(pts.map((_, i) => at(i / 12 * T, r + 0.14, 0.03)));
  p.k.seg(...at(0, r, 0.03), ...at(Math.PI, r, 0.03)); p.k.seg(...at(T / 4, r, 0.03), ...at(-T / 4, r, 0.03));
  for (const a of [0, T / 2]) pnLit(p, at(a - T / 4, r * 0.9, 0.012), at(a - T / 10, r * 0.9, 0.012), at(a + T / 10, r * 0.9, 0.012), at(a + T / 4, r * 0.9, 0.012), n, lit);
}
// A patch of close bricks, its edge ragged.
function pnBricks(p: SkPen, x0: number, x1: number, y0: number, y1: number, rnd: Rand) {
  for (let y = y0, i = 0; y < y1; y += 0.27, i++) for (let x = x0 + (i % 2) * 0.3; x + 0.42 < x1; x += 0.6) if (rnd() < 0.85) p.k.seg(x, y, PN_Z, x + 0.42, y, PN_Z);
}
// A skWindow's draw that is never one of its solid black ones, which read as a second door on the ground floor.
const pnClear = (rnd: Rand) => 0.12 + 0.88 * rnd();
// The windows' middles on a storey, `n` of them. On the ground floor those by the door are left out.
const pnBays = (b: InkLot, x0: number, x1: number, n: number, half: number, ground: boolean) => Array.from({ length: n }, (_, i) => x0 + (i + 0.5) * (x1 - x0) / n).filter((x) => !ground || Math.abs(x - b.door) > 1.2 + half);

// ---- the miner's cabin ----
// Nobody drew it first and no engraver shaded it. A few thick strokes, most of them broken, are the whole of it.
const pnCabin = inkOn((p, b, rnd) => {
  const { y0, h } = b, x0 = 0.5, x1 = b.w - 0.5, d = b.d, W = x1 - x0, eave = y0 + 2.55, rise = d * 0.36, sag = 0.3 + 0.3 * h(1), lean = (h(2) - 0.5) * 0.5, N = 5;
  p.s.box((x0 + x1) / 2, (y0 + eave) / 2, d / 2, W, eave - y0, d, SK_PAPER);
  // The roof sags along its ridge and a little along its eaves.
  const X = (t: number) => x0 - 0.34 + (W + 0.68) * t, S = (t: number) => sag * Math.sin(Math.PI * t), R = (t: number): PnVec => [X(t), eave + rise - S(t) + lean * (t - 0.5), d / 2], E = (t: number, z: number): PnVec => [X(t), eave - S(t) * 0.35, z];
  for (let i = 0; i < N; i++) {
    const a = i / N, c = (i + 1) / N;
    for (const [z, nz] of [[-0.35, -1], [d + 0.35, 1]] as const) { const n: PnVec = [0, 0.8, nz * 0.6]; p.s.tri(...E(a, z), ...E(c, z), ...R(c), SK_PAPER, n); p.s.tri(...E(a, z), ...R(c), ...R(a), SK_PAPER, n); }
    // Its lines are strips of ink, a gap left here and there.
    const cut = 0.06 + 0.3 * h(10 + i) / N, z = -0.37;
    inkCut(p, [R(a)[0], R(a)[1] + 0.02, R(a)[2] - 0.05], [R(c - cut * 0.5)[0], R(c - cut * 0.5)[1] + 0.02, R(c)[2] - 0.05], PN_OUT, 0.2, false, SK_INK);
    inkCut(p, E(a + cut * 0.5, z), E(c, z), PN_OUT, 0.18, false, SK_INK);
  }
  for (const [t, X1, nx] of [[0, x0, -1], [1, x1, 1]] as const) {
    p.s.tri(...E(t, -0.35), ...R(t), ...E(t, d + 0.35), SK_PAPER, [nx, 0, 0]);
    const n: PnVec = [nx, 0, 0], o = nx * 0.02, e = E(t, -0.35), r = R(t), f = E(t, d + 0.35);
    inkCut(p, [e[0] + o, e[1], e[2]], [r[0] + o, r[1], r[2]], n, 0.18, false, SK_INK); inkCut(p, [r[0] + o, r[1], r[2]], [f[0] + o, f[1], f[2]], n, 0.18, false, SK_INK);
    for (let i = 0; i < 3; i++) { const z = 0.4 + d * 0.5 * h(50 + i + nx), y = y0 + 0.55 + i * 0.65; inkCut(p, [X1 + o, y, z], [X1 + o, y + 0.05, Math.min(d - 0.2, z + 1 + 1.4 * h(60 + i))], n, 0.12, true, SK_INK); }
    pnStroke(p, X1 - nx * 0.07, y0, X1 - nx * (0.07 + 0.08 * h(3)), y0 + 1.3 + 0.4 * h(4), 0.17); pnStroke(p, X1 - nx * 0.05, y0 + 1.65 + 0.4 * h(4), X1 - nx * 0.07, eave, 0.15);
  }
  // Slabs on the roof.
  for (let i = 0; i < 4; i++) { const t = 0.2 + 0.2 * i + 0.1 * h(20 + i), v = 0.3 + 0.35 * h(24 + i), a = E(t, -0.35), r = R(t), m = [0, 1, 2].map((q) => a[q] + (r[q] - a[q]) * v); inkCut(p, [m[0] - 0.35, m[1] + 0.03, m[2] - 0.03], [m[0] + 0.45, m[1] + 0.03, m[2] - 0.03], [0, 0.8, -0.6], 0.15, true, SK_INK); }
  inkDoor(p, b);
  // Logs, in short strokes clear of the door, and one small window on the wider side of it.
  const left = b.door - x0 > x1 - b.door, a = left ? x0 + 0.3 : b.door + 1.2, c = left ? b.door - 1.2 : x1 - 0.3, cx = (a + c) / 2, room = c - a > 1.1;
  if (room) {
    pnPane(p, cx - 0.42, y0 + 1.05, cx + 0.42, y0 + 1.8, rnd() * 0.6);
    for (const y of [y0 + 1.02, y0 + 1.83]) pnStroke(p, cx - 0.55, y, cx + 0.5, y + 0.04, 0.13);
    for (const x of [cx - 0.45, cx + 0.45]) pnStroke(p, x, y0 + 1.1, x + 0.03, y0 + 1.76, 0.12);
    pnStroke(p, cx, y0 + 1.1, cx, y0 + 1.76, 0.07);
  }
  for (let i = 0; i < 4; i++) { const y = y0 + 0.4 + (i % 2) * 0.3 + (i > 1 ? 1.65 : 0), s = i % 2 ? a : a + (c - a) * 0.5; if (y < eave - 0.2) pnStroke(p, s, y, Math.min(c, s + 0.5 + 0.7 * h(30 + i)), y + 0.04, 0.12, true); }
  // A chimney of rough stone at one end.
  const cX = h(5) < 0.5 ? x0 + 0.75 : x1 - 0.75, foot = eave + rise * 0.45, top = eave + rise + 0.9;
  p.s.box(cX, (foot + top) / 2, d / 2, 0.8, top - foot, 0.8, SK_PAPER);
  for (const e of [-1, 1]) inkCut(p, [cX + e * 0.38, foot + 0.4, d / 2 - 0.42], [cX + e * (0.36 + 0.06 * h(6)), top - 0.05, d / 2 - 0.42], PN_OUT, 0.15, false, SK_INK);
  inkCut(p, [cX - 0.52, top, d / 2 - 0.42], [cX + 0.5, top + 0.04, d / 2 - 0.42], PN_OUT, 0.2, false, SK_INK);
});

// ---- the terrace ----
const pnTerrace = inkOn((p, b, rnd) => {
  const { w, y0, h } = b, lift = (b.entry?.sill ?? y0) - y0, fh = 3.15 + 0.25 * h(1), first = y0 + lift + fh + 0.1, top = y0 + lift + b.floors * fh + 1.0, k = p.k;
  pnBody(p, b, 0, w, top);
  // The cornice: a deep board on brackets. It may carry a small pediment.
  const out = 0.55, ch = 0.6, kind = h(2), yc = top - 0.05;
  p.s.box(w / 2, yc - ch / 2, -out / 2, w - 0.02, ch, out, SK_PAPER);
  k.box(0.02, yc - ch, -out, w - 0.02, yc, 0, 0.05); k.seg(0.02, yc - 0.16, -out - 0.01, w - 0.02, yc - 0.16, -out - 0.01);
  inkCut(p, [0.03, yc - ch + 0.03, -out - 0.02], [w - 0.03, yc - ch + 0.03, -out - 0.02], PN_OUT, 0.1, false, SK_INK);
  const nb = Math.round(w / (kind < 0.5 ? 2.2 : 1.4));
  for (let i = 0; i <= nb; i++) { const x = 0.22 + (w - 0.44) * i / nb; p.s.box(x, yc - ch - 0.2, -0.17, 0.2, 0.4, 0.3, SK_PAPER); k.poly([[x - 0.1, yc - ch, -0.33], [x - 0.1, yc - ch - 0.4, -0.33], [x + 0.1, yc - ch - 0.4, -0.33], [x + 0.1, yc - ch, -0.33]]); }
  if (kind > 0.6) {
    const c = w / 2, a = Math.min(1.5, w * 0.24), round = kind > 0.8, P: number[][] = Array.from({ length: round ? 7 : 3 }, (_, i) => { const t = Math.PI * i / (round ? 6 : 2); return [c + Math.cos(t) * a, yc + Math.sin(t) * (round ? 0.85 : 0.75), -out + 0.02]; });
    for (let i = 1; i + 1 < P.length; i++) for (const [o, n] of [[0, -1], [0.3, 1]] as const) p.s.tri(P[0][0], P[0][1], P[0][2] + o, P[i][0], P[i][1], P[i][2] + o, P[i + 1][0], P[i + 1][1], P[i + 1][2] + o, SK_PAPER, [0, 0, n]);
    for (let i = 0; i + 1 < P.length; i++) { const [A, B] = [P[i], P[i + 1]]; p.s.tri(A[0], A[1], A[2], B[0], B[1], B[2], B[0], B[1], B[2] + 0.3, SK_PAPER); p.s.tri(A[0], A[1], A[2], B[0], B[1], B[2] + 0.3, A[0], A[1], A[2] + 0.3, SK_PAPER); }
    k.poly(P.map(([x, y, z]) => [x, y, z - 0.02]), false, 0.05);
  }
  // Windows, under arches or flat heads, two or three to a storey.
  const n = w > 6.9 && h(3) < 0.6 ? 3 : 2, arch = h(4) < 0.4, ww = n > 2 ? 1.0 : 1.15 + 0.15 * h(5), wh = fh * 0.58;
  for (let f = 0; f < b.floors; f++) for (const x of pnBays(b, 0.25, w - 0.25, n, ww / 2, !f)) {
    const y = y0 + lift + f * fh + 0.85; skWindow(p, x, y, ww, wh, PN_Z, f ? rnd() : pnClear(rnd), arch);
    if (!arch) { k.seg(x - ww / 2 - 0.2, y + wh + 0.16, -0.05, x + ww / 2 + 0.2, y + wh + 0.16, -0.05, 0.04); k.seg(x - ww / 2 - 0.2, y + wh + 0.34, -0.05, x + ww / 2 + 0.2, y + wh + 0.34, -0.05, 0.04); }
  }
  inkDoor(p, b);
  for (const y of [first, first + 0.2]) k.seg(0, y, -0.04, w, y, -0.04);
  // Bricks at one end of a storey, and crossed hatching: under the cornice, whose shade falls there in any light, and down one end of a front that the light leaves in shade.
  const gap = (w - 0.5) / n - ww, side = h(6) < 0.5, f = Math.floor(h(7) * (b.floors - 1)) + 1, by = y0 + lift + f * fh;
  const bx = n > 2 ? w / 2 - (w - 0.5) / 6 - gap / 2 : w / 2 - gap / 2;
  if (h(9) < 0.35 && !pnShaded(p)) for (let y = y0 + lift + 0.3, i = 0; y < yc - ch - 0.9; y += 0.36, i++) for (const e of [0, 1]) { const q = i % 2 ? 0.28 : 0.48; k.seg(e ? w : 0, y, PN_Z, e ? w - q : q, y, PN_Z); }   // (or bricks at the corners alone)
  else pnBricks(p, bx + 0.22, bx + gap - 0.22, by + 0.4 + 0.5 * h(10), by + 2.4, rnd);
  pnCross(p, 0.05, yc - ch - 0.8, w - 0.05, yc - ch - 0.02, 0.42);
  if (pnShaded(p)) { const e = Math.max(0.5, gap / 2 + 0.2); pnCross(p, side ? 0.05 : w - e, y0 + 0.1, side ? e : w - 0.05, yc - ch - 0.8, 0.4); }
  for (const e of [0, 1] as const) if (b.open[e]) pnSideWindow(p, e, e ? w : 0, b.d * 0.45, y0 + lift + fh + 0.9, 1.0, 1.6, rnd());
  skChimney(p, h(8) < 0.5 ? 0.6 : w - 0.6, top, b.d * 0.35, 1.3);
});

// ---- the cottage ----
// A gable that faces the street, over x0 to x1 and back to z1, its boards doubled along the edge. The height of its peak.
function pnGable(p: SkPen, x0: number, x1: number, z0: number, z1: number, y: number, rise: number) {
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
const pnCottage = inkOn((p, b, rnd) => {
  const { w, d, y0, h } = b, k = p.k, x0 = 0.45, x1 = w - 0.45, W = x1 - x0, fh = 2.95, eave = y0 + b.floors * fh + 0.15, D = b.door, front = W < 9.5 && h(1) < 0.5;
  pnBody(p, b, x0, x1, eave);
  let ridge: number;
  if (front) {
    const rise = Math.min(4.4, W * 0.52);
    ridge = pnGable(p, x0 - 0.35, x1 + 0.35, -0.35, d + 0.35, eave, rise);
    pnRound(p, [w / 2, eave + rise * 0.4, -0.37], [1, 0, 0], PN_OUT, 0.5, rnd() * 0.7);
  } else {
    // (The gable over the front stands away from the door when there is room.)
    ridge = skGableRoof(p, x0, x1, 0, d, eave, Math.min(0.4, 3.6 / (d + 0.7)));
    const g = Math.min(4.4, W * 0.5), rise = Math.min(g * 0.55, ridge - eave - 0.3), at = D > w / 2 ? x0 + g / 2 + 0.2 : x1 - g / 2 - 0.2;
    pnGable(p, at - g / 2, at + g / 2, -0.4, d * 0.42, eave, rise);
    pnRound(p, [at, eave + rise * 0.42, -0.42], [1, 0, 0], PN_OUT, 0.42, rnd() * 0.7);
    for (const e of [0, 1] as const) if (b.open[e]) pnRound(p, [e ? x1 + 0.35 : x0 - 0.35, eave + 1.2, d / 2], [0, 0, 1], [e ? 1 : -1, 0, 0], 0.4, rnd());
  }
  const n = Math.max(2, Math.round(W / 3)), ww = 1.05 + 0.2 * h(2);
  for (let f = 0; f < b.floors; f++) for (const x of pnBays(b, x0 + 0.2, x1 - 0.2, n, ww / 2, !f)) skWindow(p, x, y0 + f * fh + 0.9, ww, 1.5, PN_Z, f ? rnd() : pnClear(rnd));
  if (pnShaded(p)) pnCross(p, x0 + 0.05, eave - 0.6, x1 - 0.05, eave - 0.02, 0.36);
  inkDoor(p, b);
  // The porch covers the door, or runs along the whole front.
  const wide = h(3) < 0.4, a = Math.max(0.02, wide ? Math.min(x0, D - 1.3) : D - 1.3), c = Math.min(w - 0.02, wide ? Math.max(x1, D + 1.3) : D + 1.3), z = -1.12, hi = y0 + 2.85, lo = y0 + 2.5;
  for (const [o, n] of [[0, 1], [-0.05, -1]] as const) { p.s.tri(a, hi + o, 0, c, hi + o, 0, c, lo + o, z, SK_PAPER, [0, n, 0]); p.s.tri(a, hi + o, 0, c, lo + o, z, a, lo + o, z, SK_PAPER, [0, n, 0]); }
  k.poly([[a, hi, -0.02], [a, lo, z], [c, lo, z], [c, hi, -0.02]], true, 0.05); k.seg(a, lo - 0.14, z, c, lo - 0.14, z);
  const posts = wide ? [a + 0.06, ...[x0 + W / 3, x1 - W / 3].filter((x) => Math.abs(x - D) > 1.2), c - 0.06] : [a + 0.06, c - 0.06];
  for (const x of posts) { p.s.box(x, (y0 + lo) / 2, z + 0.07, 0.11, lo - y0, 0.11, SK_PAPER); for (const e of [-0.055, 0.055]) k.seg(x + e, y0, z, x + e, lo, z); }
  // The fence, open where the crews walk.
  for (const [f0, f1] of [[0.1, D - 1.2], [D + 1.2, w - 0.1]]) if (f1 - f0 > 0.3) {
    for (const y of [0.28, 0.6]) k.seg(f0, y0 + y, -1.6, f1, y0 + y, -1.6);
    const m = Math.max(1, Math.round((f1 - f0) / 0.4));
    for (let i = 0; i <= m; i++) { const x = f0 + (f1 - f0) * i / m; k.poly([[x - 0.06, y0, -1.6], [x - 0.06, y0 + 0.78, -1.6], [x, y0 + 0.9, -1.6], [x + 0.06, y0 + 0.78, -1.6], [x + 0.06, y0, -1.6]]); }
  }
  skChimney(p, h(4) < 0.5 ? x0 + 1 : x1 - 1, front ? ridge - 2.2 : ridge - 0.4, d / 2, front ? 2.6 : 1.2);
});

// ---- the arcaded shop ----
const PN_SHOPS = ["PENS", "NIBS", "INKS", "LACE", "GLOVES", "HATS", "TEAS", "MUSIC"];
// A row of `n` round arches on columns from x0 to x1, its sill at y and `h` to the crown, lit behind.
function pnArcade(p: SkPen, x0: number, x1: number, y: number, h: number, n: number, rnd: Rand) {
  const k = p.k, step = (x1 - x0) / n, r = step / 2 - 0.1, spring = y + h - r;
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * step, lit = rnd(), arc = (q: number, m: number): number[][] => Array.from({ length: m + 1 }, (_, j) => [c + Math.cos(Math.PI * j / m) * q, spring + Math.sin(Math.PI * j / m) * q, PN_Z]);
    k.poly(arc(r, 6));
    pnPane(p, c - r + 0.06, y + 0.04, c + r - 0.06, spring, lit); pnLit(p, [c - r + 0.06, spring, -0.01], [c - r / 2, spring + r * 0.8, -0.01], [c + r / 2, spring + r * 0.8, -0.01], [c + r - 0.06, spring, -0.01], PN_OUT, lit);
  }
  for (let i = 0; i <= n; i++) { const x = x0 + i * step; for (const e of [-0.1, 0.1]) k.seg(x + e, y, PN_Z, x + e, spring, PN_Z); k.seg(x - 0.2, spring, -0.03, x + 0.2, spring, -0.03); }
  for (const e of [0, 0.14]) k.seg(x0 - 0.25, y - e, -0.04, x1 + 0.25, y - e, -0.04, 0.04);
}
const pnArcadeShop = inkOn((p, b, rnd) => {
  const { w, y0, h } = b, k = p.k, gf = 4.1, fh = 3.3, top = y0 + gf + (b.floors - 1) * fh + 0.7, D = b.door, m = 0.55 + 0.35 * h(1), pitch = 1.05 + 0.3 * h(2);
  pnBody(p, b, 0, w, top);
  // The arches halve on the top floor of some, and the end of the row is blank wall.
  const n = Math.max(3, Math.round((w - 2 * m) / pitch)), fine = h(3) < 0.5;
  for (let f = 1; f < b.floors; f++) { const last = f === b.floors - 1 && f > 1, y = y0 + gf + (f - 1) * fh + 0.75; pnArcade(p, m, w - m, y, last && fine ? 1.6 : 2.05, last && !fine ? Math.ceil(n / 2) : n, rnd); }
  // The top: a plain coping, or one on a row of small arches.
  p.s.box(w / 2, top - 0.13, -0.14, w - 0.02, 0.26, 0.28, SK_PAPER); k.box(0.02, top - 0.26, -0.28, w - 0.02, top, 0, 0.05);
  if (h(4) < 0.6) { const q = Math.round(w / 0.55), s = (w - 0.1) / q, P: number[][] = []; for (let i = 0; i < q; i++) for (const [u, v] of [[0, -0.3], [0.2, 0], [0.8, 0], [1, -0.3]]) P.push([0.05 + (i + u) * s, top - 0.36 + v, -0.03]); k.poly(P); }
  // The shopfront: glass between slim columns, and the name over it.
  inkDoor(p, b);
  for (const [a, c] of [[0.4, D - 1.2], [D + 1.2, w - 0.4]]) if (c - a > 0.7) {
    const q = Math.max(1, Math.round((c - a) / 1.3)); skFrame(p, a, y0 + 0.6, c - a, 2.0, PN_Z, 0.05);
    for (let i = 0; i < q; i++) pnPane(p, a + (c - a) * i / q + 0.06, y0 + 0.66, a + (c - a) * (i + 1) / q - 0.06, y0 + 2.54, rnd() * 0.5);
    for (let i = 1; i < q; i++) k.seg(a + (c - a) * i / q, y0 + 0.6, PN_Z, a + (c - a) * i / q, y0 + 2.6, PN_Z);
    k.seg(a + 0.2, y0 + 2.1, PN_Z, a + 0.55, y0 + 2.45, PN_Z); k.seg(a + 0.2, y0 + 1.75, PN_Z, a + 0.7, y0 + 2.25, PN_Z);
  }
  p.s.box(w / 2, y0 + 3.3, -0.06, w - 0.3, 0.9, 0.12, SK_PAPER); skFrame(p, 0.15, y0 + 2.85, w - 0.3, 0.9, -0.14, 0.05);
  const word = PN_SHOPS[Math.floor(h(5) * PN_SHOPS.length)], lw = Math.min(w - 1, word.length * 0.85);
  inkLetters(word, (w - lw) / 2, (w + lw) / 2, y0 + 3.02, 0.56, (ax, ay, bx, by) => inkCut(p, [ax, ay, -0.14], [bx, by, -0.14], PN_OUT, 0.12, false, SK_INK));
  if (pnShaded(p)) for (const x of [0.04, w - m + 0.2]) pnCross(p, x, y0 + gf, x + m - 0.24, top - 0.75, 0.3);
  for (const e of [0, 1] as const) if (b.open[e]) pnSideWindow(p, e, e ? w : 0, b.d * 0.4, y0 + gf + 0.8, 1.0, 1.7, rnd());
  if (h(6) < 0.6) skChimney(p, h(7) < 0.5 ? 0.6 : w - 0.6, top, b.d * 0.6, 1.1);
});

// ---- the pen works ----
// A saw-toothed roof from height y, whose glass faces north (the North Light Rule): its teeth run across the frame's
// axis nearest to north, so from the street it shows its glass, its slopes or its profile.
// (The world's north is -z, and the light, whose way in the frame the pen holds, is at x -0.5, z -0.33 there.)
function pnSaw(p: SkPen, w: number, d: number, y: number, rnd: Rand) {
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
const PN_WORKS = ["PENS", "NIBS", "PEN WORKS", "STEEL PENS", "INK"];
const pnWorks = inkOn((p, b, rnd) => {
  const { w, d, y0, h } = b, k = p.k, D = b.door, gf = 5.0, fh = 3.1, top = y0 + gf + (b.floors - 1) * fh;
  pnBody(p, b, 0, w, top); pnSaw(p, w, d, top, rnd);
  for (const y of [top - 0.2, y0 + 0.5]) k.seg(0, y, -0.03, w, y, -0.03);
  // Bays of one width hold the loading doors and wide windows. The bays by the front door stay blank.
  const n = Math.round(w / 4.6), step = w / n, free = pnBays(b, 0, w, n, 1.6, true), first = Math.floor(h(1) * free.length), load = free.filter((_, i) => i === first || (free.length > 3 && i === (first + 1) % free.length));
  for (const x of free) if (load.includes(x)) {
    for (const [a, c] of [[x - 1.6, x], [x, x + 1.6]]) { skFrame(p, a, y0, c - a, 3.3, PN_Z, 0.04); k.seg(a, y0 + 0.15, PN_Z, c, y0 + 1.6, PN_Z); k.seg(c, y0 + 0.15, PN_Z, a, y0 + 1.6, PN_Z); k.seg(a, y0 + 1.7, PN_Z, c, y0 + 1.7, PN_Z); }
    pnStroke(p, x - 1.85, y0 + 3.42, x + 1.85, y0 + 3.42, 0.2);
  } else if (h(20 + Math.round(x)) < 0.6) pnWide(p, x, y0 + 1.3, 2.4, 1.5, rnd() * 0.9);
  for (let f = 1; f < b.floors; f++) for (let i = 0; i < n; i++) pnWide(p, (i + 0.5) * step, y0 + gf + (f - 1) * fh + 0.75, 2.5, 1.5, rnd());
  inkDoor(p, b);
  // The name, written large between the storeys, and bricks beside it.
  const word = PN_WORKS[Math.floor(h(2) * (w > 17 ? PN_WORKS.length : 2))], lw = Math.min(w - 2, word.length * 1.15), lx = h(3) < 0.5 ? (w - lw) / 2 : w - lw - 1;
  inkLetters(word, lx, lx + lw, y0 + 3.72, 0.86, (ax, ay, bx, by) => pnStroke(p, ax, ay, bx, by, 0.17));
  if (lx > 3) pnBricks(p, 0.5, Math.min(2.6, lx - 0.6), y0 + 3.7, y0 + 4.6, rnd);
  if (pnShaded(p)) for (const x of [0.05, w - 0.55]) pnCross(p, x, y0 + 0.55, x + 0.5, top - 0.25, 0.4);
  pnHood(p, D, y0 + 2.75);
  // The round chimney, ringed, its cap solid ink.
  const cx = h(4) < 0.5 ? 1.8 + w * 0.08 : w - 1.8 - w * 0.08, cz = d * 0.62, r = 0.8, ht = 8 + 5 * h(5), Y = top + ht;
  p.s.cyl(cx, (top + Y) / 2, cz, r, ht, SK_PAPER, 12); for (const e of [-1, 1]) k.seg(cx + e * r, top + 1, cz, cx + e * r, Y, cz);
  for (const y of [Y - 0.5, Y - 0.9, Y - ht * 0.4, Y - ht * 0.4 - 0.4]) skRing(p, cx, y, cz, r + 0.04);
  p.s.cyl(cx, Y + 0.2, cz, r + 0.18, 0.45, SK_INK, 12);
});
// A wide window of nine panes.
function pnWide(p: SkPen, cx: number, y: number, w: number, h: number, r: number) {
  const a = cx - w / 2; skFrame(p, a, y, w, h, PN_Z, 0.05); p.k.seg(a - 0.15, y - 0.1, -0.05, a + w + 0.15, y - 0.1, -0.05);
  for (const t of [1 / 3, 2 / 3]) { p.k.seg(a + w * t, y, PN_Z, a + w * t, y + h, PN_Z); p.k.seg(a, y + h * t, PN_Z, a + w, y + h * t, PN_Z); }
  pnPane(p, a + 0.07, y + 0.07, a + w - 0.07, y + h - 0.07, r);
}
// A board on two brackets over a works' door.
function pnHood(p: SkPen, x: number, y: number) {
  p.s.box(x, y, -0.35, 2.0, 0.1, 0.7, SK_PAPER); p.k.box(x - 1, y - 0.05, -0.7, x + 1, y + 0.05, 0, 0.04);
  for (const e of [-0.85, 0.85]) p.k.seg(x + e, y - 0.05, -0.65, x + e, y - 0.6, PN_Z);
}

// ---- the artist's house ----
// Its lower floors are plain, and its top floor is one sloping window from end to end.
const pnAttic = inkOn((p, b, rnd) => {
  const { w, d, y0, h } = b, k = p.k, fh = 3.05, low = b.floors - 1, y1 = y0 + low * fh + 0.55, H = 2.9 + 0.7 * h(1), zr = Math.min(d * 0.42, 2.4 + 0.9 * h(2)), yr = y1 + H, L = Math.hypot(zr, H), n: PnVec = [0, zr / L, -H / L];
  pnBody(p, b, 0, w, y1);
  // The roof: the window's slope, a longer one behind it, and the walls at both ends.
  p.s.tri(0, y1, 0, w, y1, 0, w, yr, zr, SK_PAPER, n); p.s.tri(0, y1, 0, w, yr, zr, 0, yr, zr, SK_PAPER, n);
  p.s.tri(0, yr, zr, w, yr, zr, w, y1, d, SK_PAPER); p.s.tri(0, yr, zr, w, y1, d, 0, y1, d, SK_PAPER);
  for (const [x, e] of [[0, -1], [w, 1]]) { p.s.tri(x, y1, 0, x, yr, zr, x, y1, d, SK_PAPER, [e, 0, 0]); k.poly([[x, y1, 0], [x, yr, zr], [x, y1, d]], false, 0.12); }
  k.seg(0, yr, zr, w, yr, zr, 0.1);
  // A point on the glass, `t` up the slope.
  const at = (x: number, t: number, o = 0.03): PnVec => [x, y1 + H * t + n[1] * o, zr * t + n[2] * o], a = 0.4, c = w - 0.4, t0 = 0.07, t1 = 0.93, m = Math.round((c - a) / (0.85 + 0.4 * h(3))), rows = h(4) < 0.5 ? 2 : 3;
  for (const t of [t0, t1]) inkCut(p, at(a - 0.08, t), at(c + 0.08, t), n, 0.16, false, SK_INK);
  for (const x of [a, c]) inkCut(p, at(x, t0), at(x, t1), n, 0.16, false, SK_INK);
  for (let i = 1; i < m; i++) k.seg(...at(a + (c - a) * i / m, t0), ...at(a + (c - a) * i / m, t1));
  for (let i = 1; i < rows; i++) k.seg(...at(a, t0 + (t1 - t0) * i / rows), ...at(c, t0 + (t1 - t0) * i / rows));
  const on = rnd() * 0.45;
  for (let i = 0; i < m; i++) { const x = a + (c - a) * i / m + 0.05, x2 = a + (c - a) * (i + 1) / m - 0.05; pnLit(p, at(x, t0 + 0.02, 0.012), at(x2, t0 + 0.02, 0.012), at(x2, t1 - 0.02, 0.012), at(x, t1 - 0.02, 0.012), n, on + 0.12 * rnd()); }
  for (const e of [0, 0.28]) k.seg(...at(a + 0.3 + e, 0.45 - e * 0.3), ...at(a + 1.1 + e, 0.8 - e * 0.3));
  // The floors below: a few tall windows and a sill course.
  for (const y of [y1 - 0.02, y1 - 0.22]) k.seg(0, y, -0.05, w, y, -0.05);
  const q = h(5) < 0.5 || w < 6.4 ? 2 : 3, ww = 0.95 + 0.15 * h(6);
  for (let f = 0; f < low; f++) for (const x of pnBays(b, 0.3, w - 0.3, q, ww / 2, !f)) skWindow(p, x, y0 + f * fh + 0.85, ww, 1.65, PN_Z, f ? rnd() : pnClear(rnd));
  inkDoor(p, b);
  if (pnShaded(p)) pnCross(p, 0.05, y1 - 0.85, w - 0.05, y1 - 0.25, 0.32);
  for (const e of [0, 1] as const) if (b.open[e]) pnSideWindow(p, e, e ? w : 0, d * 0.5, y0 + 1, 1.0, 1.5, rnd());
  skChimney(p, h(7) < 0.5 ? 0.55 : w - 0.55, yr - 0.7, zr + 1, 1.6);
});

export const PEN_TYPES: Record<string, BuildingType> = {
  seamcabin: { draw: pnCabin, years: [1789, 1840], width: [5, 9], depth: [4.5, 7], floors: [1, 1], mats: ["brick"] },
  // (Entries, streetdoors.ts ENTRY: 2 is a stoop, of two steps, and 1 a door flush with the front.)
  penterrace: { draw: pnTerrace, years: [1861, 1892], width: [5.4, 7.6], depth: [8, 13], floors: [2, 3], mats: ["brick"], entries: [{ e: [2, 0, 2, 0.35], w: 3 }, { e: [1, 0], w: 2 }] },
  gablecottage: { draw: pnCottage, years: [1861, 1910], width: [7, 14], depth: [7, 11], floors: [1, 2], mats: ["brick"] },
  nibarcade: { draw: pnArcadeShop, years: [1861, 1905], width: [5.5, 11], depth: [8, 14], floors: [2, 5], mats: ["brick"], shop: "always" },
  penworks: { draw: pnWorks, years: [1861, 1930], width: [14, 32], depth: [9, 20], floors: [1, 3], mats: ["brick"], mid: true },
  attichouse: { draw: pnAttic, years: [1866, 1930], width: [5.4, 9], depth: [8, 13], floors: [2, 3], mats: ["brick"] },
};
