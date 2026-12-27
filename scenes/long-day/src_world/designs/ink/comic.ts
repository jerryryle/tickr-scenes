// The hotels, newspaper blocks, flats and studios of the funny papers (docs/histories/inkwell.md, "Inkwell's buildings"):
// the town's few loud buildings, drawn by comic artists with a brush. Each has one loud idea in lines that swell and
// thin, and the rest of its walls are calm.
import type { SkPen } from "../../../src/city-sketch/sketch-buildings-town.ts";
import type { CmBox, CmDir, CmPt, CmRing, CmWall } from "../../../src/kit/ink.ts";
import type { BuildingType } from "../../../src/streetbuild.ts";
import { skLit } from "../../../src/city-sketch/sketch-buildings-town.ts";
import { SK_INK, SK_PAPER } from "../../../src/city-sketch/sketch-style.ts";
import { CM_OUT, cmBetween, cmBlock, cmBrush, cmClamp, cmCorners, cmCurl, cmFront, cmMix, cmPanelWindows, cmQuad, cmSide, cmWindow, inkCut, inkDoor, inkLetters, inkOn } from "../../../src/kit/ink.ts";

// ---- the hotel ------------------------------------------------------------------------------------
// A wave of the roofline: a parapet that rises from `h0` at x0 to `h1` at xe and breaks there in a curl of radius r.
function cmWave(p: SkPen, x0: number, xe: number, y: number, h0: number, h1: number, r: number, w: number) {
  const s = xe > x0 ? 1 : -1, T = 0.45, cy = y + h1 - r, col: [number, number, number][] = [];   // (x, foot, top)
  for (let i = 0; i <= 7; i++) { const t = i / 7; col.push([x0 + (xe - x0) * t, y, y + h0 + (h1 - h0) * t * t * (3 - 2 * t)]); }
  const line: CmPt[] = [...col.map(([x, , t]) => [x, t - w * 0.3, -0.03]), ...cmCurl(xe, cy, r - w * 0.3, s, -0.03).slice(1)];
  for (const a of [0, 30, 60, 90]) { const q = a * Math.PI / 180; col.push([xe + s * Math.sin(q) * r, cy - Math.cos(q) * r, cy + Math.cos(q) * r]); }
  for (let i = 1; i < col.length; i++) {
    const [xa, fa, ta] = col[i - 1], [xb, fb, tb] = col[i];
    if (Math.abs(xb - xa) < 1e-6) { cmQuad(p, [xa, fa, 0], [xa, fb, 0], [xa, fb, T], [xa, fa, T], [s, 0, 0]); continue; }
    cmQuad(p, [xa, fa, 0], [xb, fb, 0], [xb, tb, 0], [xa, ta, 0], CM_OUT); cmQuad(p, [xa, fa, T], [xb, fb, T], [xb, tb, T], [xa, ta, T], [0, 0, 1]);
    cmQuad(p, [xa, ta, 0], [xb, tb, 0], [xb, tb, T], [xa, ta, T], [s * 0.2, 1, 0]); if (fa > y || fb > y) cmQuad(p, [xa, fa, 0], [xb, fb, 0], [xb, fb, T], [xa, fa, T], [s * 0.2, -1, 0]);
  }
  cmQuad(p, [x0, y, 0], [x0, y + h0, 0], [x0, y + h0, T], [x0, y, T], [-s, 0, 0]);
  p.k.poly(col.map(([x, , t]) => [x, t, T]));
  cmBrush(p, line, w, CM_OUT, 0.55);
}
// A balcony like a shallow bowl, `half` its width and 1.1 m out, over the floor at y. Its rim is one brush line that
// ends in a curl on the wall at either side.
function cmBowl(p: SkPen, cx: number, y: number, half: number, w: number) {
  const n = 8, out = 1.08, rim = y + 0.95, r = 0.78, sag = Math.min(0.7, 0.35 + half * 0.1), A = (i: number) => Math.PI * i / n;
  const R = Array.from({ length: n + 1 }, (_, i) => [cx - Math.cos(A(i)) * half, rim, -0.02 - Math.sin(A(i)) ** 0.7 * (out - 0.04)]), K = R.map((q, i) => [cx + (q[0] - cx) * 0.94, y + 0.3 - sag * Math.sin(A(i)), -0.02 - 0.3 * Math.sin(A(i))]);
  const N = (i: number): CmDir => { const c = Math.cos(A(cmClamp(i, 0, n))) * 0.8; return [-c, 0, -1]; };
  for (let i = 1; i <= n; i++) { cmQuad(p, R[i - 1], R[i], K[i], K[i - 1], [N(i)[0], -0.4, -1]); if (i < n) p.s.tri(R[0][0], rim - 0.15, -0.02, R[i][0], rim - 0.15, R[i][2], R[i + 1][0], rim - 0.15, R[i + 1][2], SK_PAPER); }
  for (let i = 2; i < n - 1; i += 2) p.k.seg(R[i][0], R[i][1], R[i][2] - 0.02, K[i][0], K[i][1], K[i][2] - 0.02);
  const c0 = cmCurl(cx - half, rim - r, r, -1, -0.05, 1.15, 10).reverse(), c1 = cmCurl(cx + half, rim - r, r, 1, -0.05, 1.15, 10);
  cmBrush(p, [...c0, ...R.slice(1, n).map(([x, v, z]) => [x, v, z - 0.05]), ...c1], w, (i) => i < 10 || i > n + 8 ? CM_OUT : N(i - 9), 0.5, 0.3);
  cmBrush(p, K.map(([x, v, z]) => [x, v, z - 0.05]), w * 0.85, [0, -0.3, -1]);
}
const cmHotel = inkOn((p, b, rnd) => {
  const { w, d, y0 } = b, gf = 5.6, fh = 3.4, top = y0 + gf + (b.floors - 1) * fh, crest = Math.floor(b.h(1) * 3), style = Math.floor(b.h(2) * 3), flip = b.h(3) < 0.5, line = 0.72;
  cmBlock(p, 0, y0, 0, w, top, d);
  for (const i of [0, 1]) if (b.open[i]) cmSide(p, b, i, y0, top, 0, y0 + gf, fh);
  // The roofline is one great wave, two that meet in the middle, or two that break outward at the corners.
  const r = cmClamp(w * 0.12, 1.5, 2.4), h1 = 2 * r + 0.4 + 0.1 * b.floors, X = (x: number) => flip ? w - x : x;
  if (crest === 0) cmWave(p, X(0), X(w - r), top, 0.5, h1 + 0.5, r, line + 0.08);
  else if (crest === 1) for (const s of [0, 1]) cmWave(p, s ? w : 0, w / 2 + (s ? 1 : -1) * (r + 0.35), top, 0.5, h1, r, line);
  else for (const s of [0, 1]) cmWave(p, w / 2, s ? w - r : r, top, 0.7, h1, r, line);
  cmBrush(p, [[0, top - 0.15, -0.03], [w * 0.5, top - 0.22, -0.03], [w, top - 0.15, -0.03]], 0.42);
  // Its windows stand in plain rows, and its balconies are long, in a stack, or by turns to the left and right.
  const n = Math.max(3, Math.round(w / 3.3));
  for (let f = 1; f < b.floors; f++) for (let i = 0; i < n; i++) cmWindow(p, cmFront, (i + 0.5) * w / n, y0 + gf + (f - 1) * fh + 1.0, 1.3, 1.75, rnd());
  for (let f = 1, k = 0; f < b.floors; f += b.floors > 7 ? 3 : 2, k++) {
    const y = y0 + gf + (f - 1) * fh, half = style === 0 ? w / 2 - 1.25 : style === 1 ? Math.max(w / n * 0.62, (w / 2 - 1.25) * (1 - f / b.floors * 0.8)) : w * 0.25 - 0.2, cx = style === 2 ? (k % 2 === (flip ? 1 : 0) ? half + 1.1 : w - half - 1.1) : w / 2;
    cmBowl(p, cx, y, half, 0.66);
  }
  // The ground floor has tall arched windows, its name over them, and a brushed brow over the door.
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n; if (Math.abs(x - b.door) > 2.1 && x > 0.8 && x < w - 0.8) cmWindow(p, cmFront, x, y0 + 0.6, 1.5, 2.3, 0.5 + 0.5 * rnd(), { shape: "arch", bars: 1 }); }
  inkDoor(p, b);
  const by = y0 + 2.75, c = (s: number) => cmCurl(b.door + s * 0.78, by - 0.24, 0.24, s, -0.03, 0.9, 7);
  cmBrush(p, [...c(-1).reverse(), [b.door - 0.4, by + 0.18, -0.03], [b.door, by + 0.25, -0.03], [b.door + 0.4, by + 0.18, -0.03], ...c(1)], 0.26);
  const lw = Math.min(w - 2, 9), lx = cmClamp(b.door - lw / 2, 1, w - lw - 1);
  inkLetters("HOTEL", lx, lx + lw, y0 + 3.45, 1.15, (ax, ay, bx, by1) => inkCut(p, [ax, ay, -0.03], [bx, by1, -0.03], CM_OUT, 0.27, false, SK_INK));
});

// ---- the newspaper --------------------------------------------------------------------------------
const CM_PAPERS = ["GAZETTE", "COMET", "BUGLE", "LEDGER", "HERALD", "ECHO", "ARGUS", "STAR"];
// A water tower on a roof, its tank r across the middle and `leg` over the roof: a barrel that bellies as the corner does.
function cmTank(p: SkPen, x: number, y: number, z: number, r: number, leg: number) {
  const y0 = y + leg, h = 3, V = [[0, 0.86], [0.5, 1], [1, 0.86]], at = (a: number, q: number): CmPt => [x + Math.sin(a) * V[q][1] * r, y0 + V[q][0] * h, z - Math.cos(a) * V[q][1] * r], n = 10;
  for (let k = 0; k < n; k++) for (let q = 0; q < 2; q++) { const a = k / n * Math.PI * 2, c = (k + 1) / n * Math.PI * 2; cmQuad(p, at(a, q), at(c, q), at(c, q + 1), at(a, q + 1), [Math.sin((a + c) / 2), 0, -Math.cos((a + c) / 2)]); if (q === 0 || k % 2) continue; p.k.poly([at(a, 0), at(a, 1), at(a, 2)]); }
  p.s.cone(x, y0 + h + 0.7, z, r * 1.05, 1.4, SK_PAPER, n, 0, Math.PI / n); p.s.cyl(x, y0 - 0.02, z, r * 0.86, 0.04, SK_INK, n);
  for (const q of [0, 1, 2]) p.k.poly(Array.from({ length: n + 1 }, (_, k) => at(k / n * Math.PI * 2, q)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.s.box(x + sx * r * 0.6, y + leg / 2, z + sz * r * 0.6, 0.16, leg, 0.16, SK_INK);
  for (const sx of [-1, 1]) p.k.seg(x - sx * r * 0.6, y, z - r * 0.6, x + sx * r * 0.6, y0, z - r * 0.6);
}
const cmNews = inkOn((p, b, rnd) => {
  const { w, d, y0 } = b, gf = 4.6, fh = 3.4, top = y0 + gf + (b.floors - 1) * fh, up = y0 + gf, H = top - up;
  // The bulge is part of a turned shape about (xc, zc): at a corner that stands clear, a street's first, or on the front.
  const pick = b.h(1) < 0.5 ? [0, 1] : [1, 0], at = pick.find((i) => b.street[i]) ?? pick.find((i) => b.open[i]) ?? -1, out = 1.12;
  const R = at < 0 ? cmClamp(w * 0.25, 3, 5) : cmClamp(w * 0.21, 2.6, 4), zc = R - out, wall = Math.sqrt(R * R - zc * zc);
  const side = at < 0 ? 0 : at ? 1 : -1, reach = at >= 0 && b.street[at] ? 1 : 0, xc = at < 0 ? (b.h(2) < 0.4 ? w / 2 : b.h(2) < 0.7 ? wall + 0.6 : w - wall - 0.6) : at ? w - R + reach : R - reach;
  const rad = (v: number) => { const t = cmClamp((v - up) / H, 0, 1); return zc + (R - zc) * Math.sin(Math.PI * (0.02 + 0.86 * t ** 0.85)); };
  const a0 = -Math.acos(zc / R), a1 = at < 0 ? -a0 : reach ? Math.PI - Math.asin((R - 1) / R) : Math.PI / 2, n = at < 0 ? 5 : 6, sgn = side || 1;
  const turn = (k: number, v: number, o: number): CmPt => { const a = a0 + (a1 - a0) * k / n, q = rad(v) + o; return [xc + sgn * Math.sin(a) * q, v, zc - Math.cos(a) * q]; };
  const S: CmWall = (u, v, o) => { const k = Math.min(n - 1, Math.floor(u)); return cmMix(turn(k, v, o), turn(k + 1, v, o), u - k); };
  const N = (k: number): CmDir => { const a = a0 + (a1 - a0) * k / n; return [sgn * Math.sin(a), 0, -Math.cos(a)]; };
  // The body: the ground floor is square, and the floors over it leave the corner to the bulge.
  p.s.box(w / 2, (y0 + up) / 2, d / 2, w, gf, d, SK_PAPER);
  if (at < 0) p.s.box(w / 2, (up + top) / 2, d / 2, w, H, d, SK_PAPER);
  else {
    p.s.box(at ? xc / 2 : (xc + w) / 2, (up + top) / 2, d / 2, at ? xc : w - xc, H, d, SK_PAPER);
    p.s.box(at ? (xc + w) / 2 : xc / 2, (up + top) / 2, (zc + d) / 2, at ? w - xc : xc, H, d - zc, SK_PAPER);
  }
  for (const i of [0, 1]) {
    const x = i ? w : 0, z = i === at ? zc : 0;
    p.k.seg(x, y0, 0, x, up, 0, 0.1); p.k.seg(x, y0, d, x, top, d, 0.1); p.k.seg(x, top, z, x, top, d, 0.1); if (i !== at) p.k.seg(x, up, 0, x, top, 0, 0.15);
    if (b.open[i]) { if (z) cmSide(p, { ...b, street: [false, false] }, i, y0, up, 0, 0, fh); cmSide(p, b, i, z ? up : y0, top, z ? zc + (reach ? wall : 0) : 0, up, fh); p.k.seg(x, up, 0, x, up, d); }
  }
  p.k.seg(0, top, d, w, top, d, 0.1);
  const V = Array.from({ length: 7 }, (_, i) => up + H * i / 6);
  for (let k = 0; k < n; k++) for (let j = 0; j < 6; j++) { const A = turn(k, V[j], 0), B = turn(k + 1, V[j], 0), C = turn(k + 1, V[j + 1], 0), D = turn(k, V[j + 1], 0), m = N(k + 0.5); cmQuad(p, A, B, C, D, m); }
  for (let k = 1; k < n; k++) { const A = turn(0, top, 0), B = turn(k, top, 0), C = turn(k + 1, top, 0); p.s.tri(A[0], top - 0.02, A[2], B[0], top - 0.02, B[2], C[0], top - 0.02, C[2], SK_PAPER); }
  // Its edges on the front swell as it does, and a heavy line runs round its head and its foot.
  const edge = (s: number): CmPt[] => V.map((v) => [xc + s * Math.sqrt(Math.max(0, rad(v) ** 2 - zc * zc)), v, -0.03]), ring = (v: number, o: number) => Array.from({ length: n + 1 }, (_, k) => turn(k, v, o));
  for (const s of at < 0 ? [-1, 1] : [-sgn]) cmBrush(p, edge(s), 0.7);
  cmBrush(p, ring(top - 0.3, 0.03), 0.7, N, 0.5, 0.6); cmBrush(p, ring(up + 0.2, 0.03), 0.5, N, 0.5, 0.6);
  for (let f = 1; f < b.floors - 1; f++) for (const e of [0, 0.22]) p.k.poly(ring(up + f * fh + e, 0.02));
  for (let f = 1; f < b.floors; f++) for (let k = 1; k < n; k += 2) cmWindow(p, S, k + 0.5, up + (f - 1) * fh + 0.9, 0.8, 1.85, 0.45 + 0.55 * rnd(), {});
  // Newsroom windows, wide and plain, fill the wall beside it.
  const wins = (x0: number, x1: number) => { const m = Math.floor((x1 - x0) / 2.9); for (let f = 1; f < b.floors; f++) for (let i = 0; i < m; i++) cmWindow(p, cmFront, x0 + (i + 0.5) * (x1 - x0) / m, up + (f - 1) * fh + 0.95, 1.9, 1.6, rnd(), { bars: 1 }); };
  if (at <= 0) wins(xc + wall + 0.25, w - 0.2); if (at) wins(0.2, xc - wall - 0.25);
  p.k.seg(0, top, 0, w, top, 0, 0.1); cmBrush(p, [[0, up, -0.03], [w * 0.4, up, -0.03], [w, up, -0.03]], 0.3);
  // The press hall's great windows.
  for (const [x0, x1] of [[0.6, b.door - 1.4], [b.door + 1.4, w - 0.6]]) { const m = Math.max(1, Math.round((x1 - x0) / 3.4)), q = (x1 - x0) / m; if (x1 - x0 > 1.2) for (let i = 0; i < m; i++) cmWindow(p, cmFront, x0 + (i + 0.5) * q, y0 + 0.7, q - 0.6, 2.9, rnd(), { bars: Math.max(1, Math.round(q / 1.2) - 1), rows: 1 }); }
  inkDoor(p, b);
  // The paper's name stands on the roof, black on white or white on black, with the water tower behind it.
  const name = CM_PAPERS[Math.floor(b.h(4) * CM_PAPERS.length)], black = b.h(5) < 0.45, bh = cmClamp(w * 0.22, 3, 4.6), bw = Math.min(w - 0.5, name.length * bh * 0.95 + 1), bx = cmClamp(at < 0 ? w / 2 - bw / 2 : xc - bw / 2, 0.25, w - bw - 0.25), by = top + 0.8, z = 0.5;
  p.s.box(bx + bw / 2, by + bh / 2, z, bw, bh, 0.16, black ? SK_INK : SK_PAPER);
  if (!black) for (const [A, B] of [[[bx, by], [bx + bw, by]], [[bx, by + bh], [bx + bw, by + bh]], [[bx, by], [bx, by + bh]], [[bx + bw, by], [bx + bw, by + bh]]]) inkCut(p, [A[0], A[1], z - 0.11], [B[0], B[1], z - 0.11], CM_OUT, 0.2, false, SK_INK);
  for (let i = 0, m = Math.max(3, Math.round(bw / 3)); i <= m; i++) { const x = bx + 0.3 + (bw - 0.6) * i / m; p.s.box(x, top + 0.4, z, 0.14, 0.8, 0.14, SK_INK); p.k.seg(x, by + bh * 0.8, z + 0.1, x, top, z + 2); }
  inkLetters(name, bx + 0.45, bx + bw - 0.45, by + bh * 0.2, bh * 0.6, (ax, ay, cx, cy) => inkCut(p, [ax, ay, z - 0.115], [cx, cy, z - 0.115], CM_OUT, bh * (black ? 0.16 : 0.115), false, black ? SK_PAPER : SK_INK));
  const tx = at === 1 || (at < 0 && b.h(6) < 0.5) ? w * 0.24 : w * 0.76, tz = Math.min(d - 2.4, 5.4);
  cmTank(p, tx, top, tz, 2, bh + 1.6);
});

// ---- the flats laid out as a comic page -----------------------------------------------------------
const cmFlats = inkOn((p, b, rnd) => {
  const { w, d, y0 } = b, fh = 3.15, top = y0 + b.floors * fh + 0.5, gut = 0.42, m = 0.38, boxes: CmBox[] = [], ground = y0 + fh - 0.05;
  cmBlock(p, 0, y0, 0, w, top, d);
  for (const i of [0, 1]) if (b.open[i]) cmSide(p, b, i, y0, top, 0, y0, fh);
  p.k.seg(0.1, top + 0.01, 0.4, w - 0.1, top + 0.01, 0.4);
  // The door has a box of its own in the lowest row, and what is left on either side of it is one box more.
  const D0 = Math.max(m, b.door - 1.35), D1 = Math.min(w - m, b.door + 1.35), door: CmBox = { x0: D0, x1: D1, y0: y0 + 0.02, y1: ground };
  for (const [x0, x1] of [[m, D0 - gut], [D1 + gut, w - m]]) { const n = Math.max(1, Math.round((x1 - x0) / 5.5)), q = (x1 - x0 + gut) / n; if (x1 - x0 > 1.5) for (let i = 0; i < n; i++) boxes.push({ x0: x0 + i * q, x1: x0 + (i + 1) * q - gut, y0: y0 + 0.45, y1: ground }); }
  const low = boxes.length;
  // Over it the page has rows of one floor or two, each cut into boxes of unequal width, some of them cut again across.
  for (let f = 1, j = 0; f < b.floors; j++) {
    const two = b.floors - f >= 2 && (b.h(10 + j) < 0.6 || b.floors - f === 3) ? 2 : 1, ya = y0 + f * fh + gut - 0.05, yb = f + two >= b.floors ? top - m : y0 + (f + two) * fh - 0.05;
    const n = Math.max(two === 2 && w < 11 ? 2 : j % 2 ? 1 : 2, Math.round(w / (two === 2 ? 5.4 : 5.8) + b.h(20 + j) - 0.6)), wt = Array.from({ length: n }, (_, i) => 0.6 + 1.1 * ((b.h(30 + j) + i * 0.62) % 1)), sum = wt.reduce((a, c) => a + c, 0), W = w - 2 * m - gut * (n - 1);
    for (let i = 0, x = m; i < n; i++) {
      const q = { x0: x, x1: x + W * wt[i] / sum, y0: ya, y1: yb }, cut = ya + (yb - ya) * (b.h(40 + i + j * 7) < 0.5 ? 0.42 : 0.58); x = q.x1 + gut;
      if (two === 2 && (i + Math.floor(b.h(50 + j) * 2)) % 2) boxes.push({ ...q, y1: cut - gut / 2 }, { ...q, y0: cut + gut / 2 }); else boxes.push(q);
    }
    f += two;
  }
  // One box is black, and one stands out from the page as a bay.
  const up = boxes.length - low, black = low + Math.floor(b.h(3) * up), bay = low + (black - low + 1 + Math.floor(b.h(4) * Math.max(1, up - 1))) % up;
  [...boxes, door].forEach((q, i) => {
    const out = i === bay && bay !== black ? 0.7 : 0, S: CmWall = (u, v, o) => [u, v, -o - out], T = 0.17;
    if (out) { p.s.box((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, -out / 2, q.x1 - q.x0, q.y1 - q.y0, out, SK_PAPER); for (const x of [q.x0, q.x1]) for (const y of [q.y0, q.y1]) p.k.seg(x, y, -out, x, y, 0); }
    if (i === black) p.s.box((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, -0.015, q.x1 - q.x0, q.y1 - q.y0, 0.03, SK_INK);
    else for (const [ax, ay, bx, by] of [[q.x0, q.y0, q.x1, q.y0], [q.x0, q.y1, q.x1, q.y1], [q.x0, q.y0, q.x0, q.y1], [q.x1, q.y0, q.x1, q.y1]]) if (i < boxes.length || ay !== by || ay > y0 + 1) { const e = ay === by ? T / 2 : 0; inkCut(p, S(ax - e, ay, 0.03), S(bx + e, by, 0.03), CM_OUT, T, false, SK_INK); }
    if (i < boxes.length) cmPanelWindows(p, S, q, i * 3 + Math.floor(b.h(5) * 12) + (i >> 2), rnd(), i === black);
  });
  inkDoor(p, b);
});

// ---- the studio out of a dream --------------------------------------------------------------------
const cmStudio = inkOn((p, b, rnd) => {
  const { w, d, y0 } = b, F = b.floors, fh = 3.05, cap = y0 + F * fh, flip = b.h(1) < 0.5, tilt = (b.h(2) < 0.5 ? -1 : 1) * (0.25 + 0.03 * w), open = (k: number) => k === 1 ? b.open[1] : k === 3 ? b.open[0] : false;
  // It is narrow at the foot on each open side, and its studio on top fills the lot and leans over the street.
  const i0 = b.open[0] ? cmClamp(b.door - 0.8, 0.3, 0.95) : 0, i1 = b.open[1] ? cmClamp(w - b.door - 0.8, 0.3, 0.95) : 0;
  const foot: CmRing = { x0: i0, x1: w - i1, z0: 0, z1: d, y: y0 }, neck: CmRing = { x0: i0 * 0.8, x1: w - i1 * 0.8, z0: 0, z1: d, y: cap }, brow: CmRing = { x0: 0, x1: w, z0: -1.05, z1: d, y: cap + 0.95, t: tilt * 0.4 }, eave: CmRing = { x0: 0, x1: w, z0: -1.12, z1: d, y: cap + 2.75, t: tilt };
  cmBetween(p, foot, neck, open); cmBetween(p, neck, brow, (k) => k === 0 || open(k)); cmBetween(p, brow, eave, open);
  for (const i of [0, 1]) if (b.open[i] && skLit(p, i ? 1 : -1, 0, 0) < 0.05) p.k.hatch([i ? w - i1 : i0, y0 + 0.03, 0], [0, 0, d], [i ? 4 : -4, 0, 0], 0.4, -1, 0.15);
  // The roof is a nightcap: it narrows, bends to one side and lets its tip hang.
  const s = flip ? -1 : 1, mid = w / 2, rise = cmClamp(w * 0.5, 3.6, 5.2), hang = b.h(3), ring = (t: number, c: number, y: number, q = 0): CmRing => ({ x0: c - w * t / 2, x1: c + w * t / 2, z0: d * 0.34 - (d * 0.34 + 1.12) * t, z1: d * 0.34 + d * 0.66 * t, y: eave.y + y, t: q });
  const caps = [eave, ring(0.62, mid + s * w * 0.05, rise * 0.5, tilt * 0.6), ring(0.3, mid + s * w * 0.13, rise * 0.92, -s * 0.2), ring(0.13, mid + s * w * 0.27, rise * 1.02, s * 0.35), ring(0.05, mid + s * w * 0.38, rise * (0.86 - 0.35 * hang), s * 0.3)];
  for (let i = 1; i < caps.length; i++) cmBetween(p, caps[i - 1], caps[i], (k) => k !== 2);
  const tip = caps[4]; p.s.ico((tip.x0 + tip.x1) / 2, tip.y - 0.2, d * 0.34, 0.42, SK_INK);
  for (const k of [0, 1]) cmBrush(p, caps.map((q) => { const c = cmCorners(q)[k]; return [c[0], c[1], c[2] - 0.04]; }), 0.3, [0, 0.3, -1], 0.4);
  const E = cmCorners(eave), W = cmCorners(brow), line = (A: CmPt, B: CmPt) => p.k.seg(A[0], A[1], A[2] - 0.02, B[0], B[1], B[2] - 0.02, 0.1);
  cmBrush(p, [E[0], cmMix(E[0], E[1], 0.5), E[1]].map(([x, y, z]) => [x, y - 0.1, z - 0.03]), 0.34); line(W[0], W[1]);
  for (const k of [0, 1]) {
    const a = cmCorners(foot)[k], c = cmCorners(neck)[k], q = k ? -0.06 : 0.06; line(E[k], W[k]);
    cmBrush(p, [a, cmMix(a, c, 0.5), c, W[k]].map(([x, y, z]) => [x + q, y, z - 0.043]), 0.24, CM_OUT, 0.8);
    if (b.open[k]) { const e = cmCorners(eave)[k ? 2 : 3]; p.k.seg(E[k][0], E[k][1], E[k][2], e[0], e[1], e[2], 0.1); }
  }
  // The studio's great window, in the plane that leans over the street.
  const T: CmWall = (u, v, o) => { const q = cmMix(cmMix(W[0], W[1], u / w), cmMix(E[0], E[1], u / w), (v - cap - 0.95) / 1.8); return [q[0], q[1], q[2] - o]; };
  cmWindow(p, T, mid - s * w * 0.04, cap + 1.2, w * 0.66, 1.15, 0.3 + 0.6 * rnd(), { shape: "lean", bars: Math.max(3, Math.round(w * 0.66 / 0.9)) });
  // The stair climbs the front from the first floor, one flight a floor by turns, and goes in under the studio.
  const X0 = neck.x0 + 0.3, X1 = neck.x1 - 0.3, lane = Math.min(X1 - X0, 5.6), L0 = flip ? X0 : X1 - lane, ld = 0.95, zf = -1.05, tl = () => (rnd() < 0.5 ? -1 : 1) * (0.05 + 0.05 * rnd());
  for (let f = 1; f < F; f++) {
    const dir = (f % 2 === 1) === flip ? 1 : -1, stop = f < F - 1 ? ld : 0.3, xa = dir > 0 ? L0 + ld : L0 + lane - ld, xb = dir > 0 ? L0 + lane - stop : L0 + stop, ya = y0 + f * fh, yb = ya + fh, end = xa - dir * ld, n = 8, th = 0.42;
    cmBlock(p, Math.min(xa, end), ya - 0.22, zf, Math.max(xa, end), ya, -0.01, 0.05);
    cmQuad(p, [xa, ya - th, zf], [xb, yb - th, zf], [xb, yb, zf], [xa, ya, zf], CM_OUT); cmQuad(p, [xa, ya - th, zf], [xb, yb - th, zf], [xb, yb - th, -0.02], [xa, ya - th, -0.02], [dir * 0.7, -0.7, 0]); cmQuad(p, [xa, ya, zf], [xb, yb, zf], [xb, yb, -0.02], [xa, ya, -0.02], [-dir * 0.7, 0.7, 0]);
    const pts: CmPt[] = [[xa, ya, zf - 0.02]];
    for (let i = 0; i < n; i++) { const x = xa + (xb - xa) * i / n, x1 = xa + (xb - xa) * (i + 1) / n, y = ya + fh * i / n, y1 = ya + fh * (i + 1) / n; p.s.tri(x, y, zf, x, y1, zf, x1, y1, zf, SK_PAPER, CM_OUT); pts.push([x, y1, zf - 0.02], [x1, y1, zf - 0.02]); }
    p.k.poly(pts); cmBrush(p, [[xa - dir * 0.3, ya - 0.3, zf - 0.03], [xa + (xb - xa) * 0.3, ya + fh * 0.27 - th, zf - 0.03], [xa + (xb - xa) * 0.7, ya + fh * 0.7 - th, zf - 0.03], [xb, yb - th, zf - 0.03]], 0.26);
    // (Its rail is one line that sags between two posts.)
    const ry = 0.95; for (const x of [end + dir * 0.06, xa]) p.k.seg(x, ya, zf, x, ya + ry, zf);
    cmBrush(p, [[end, ya + ry, zf - 0.05], [xa, ya + ry, zf - 0.05], [xa + (xb - xa) * 0.4, ya + fh * 0.36 + ry, zf - 0.05], [xb, Math.min(yb + ry, cap + 0.1), zf - 0.05]], 0.14, CM_OUT, 0.5, 0.4);
    p.s.box((xa + end) / 2, ya + 0.95, -0.01, 0.72, 1.9, 0.04, SK_INK);
    cmWindow(p, cmFront, xb - dir * 0.75, ya + 0.65, 0.95, 1.05, 0.15 + rnd(), { tilt: tl(), sill: true });
    for (const [a, c] of [[X0, L0 - 0.2], [L0 + lane + 0.2, X1]]) { const m = Math.floor((c - a) / 2.2); for (let i = 0; i < m; i++) cmWindow(p, cmFront, a + (i + 0.5) * (c - a) / m, ya + 0.85, 1.1, 1.5, 0.15 + rnd(), { tilt: tl(), sill: true }); }
  }
  for (const [a, c] of [[foot.x0 + 0.35, b.door - 1.2], [b.door + 1.2, foot.x1 - 0.35]]) { const m = Math.max(1, Math.floor((c - a) / 2.6)); if (c - a > 1) for (let i = 0; i < m; i++) cmWindow(p, cmFront, a + (i + 0.5) * (c - a) / m, y0 + 0.85, Math.min(1.3, c - a - 0.2), 1.3, 0.15 + rnd(), { tilt: tl(), sill: true }); }
  inkDoor(p, b);
});
export const COMIC_TYPES: Record<string, BuildingType> = {
  curlhotel: { draw: cmHotel, years: [1893, 1929], width: [11, 24], depth: [11, 18], floors: [4, 9], mats: ["brick"], mid: true },
  gazetteblock: { draw: cmNews, years: [1893, 1929], width: [11, 24], depth: [11, 18], floors: [4, 9], mats: ["brick"], shop: "may", mid: true },
  pageflats: { draw: cmFlats, years: [1900, 1930], width: [9, 20], depth: [9, 15], floors: [3, 5], mats: ["brick"], mid: true },
  slumberstudio: { draw: cmStudio, years: [1905, 1929], width: [6, 14], depth: [7, 12], floors: [2, 5], mats: ["brick"] },
};
