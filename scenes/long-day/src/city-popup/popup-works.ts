// Storybrook's lean years and its works (docs/histories/storybrook.md): the houses cut from cereal
// boxes, the egg-box sheds, the cardboard tubes that keep the glue, and the works of slotted sheets.
// They are made with the collage's kit (popup-collage.ts), and each building is one piece.
//
// 1. A **cereal-box house** (ptCereal) is a child's crooked house of thin printed board. The print
//    runs over its walls in one ground colour with a few very large letters, upside down or
//    backwards, which stop where the scissors cut. The board's grey-brown inside shows on the roof,
//    the back and sometimes one side, where the letters show through on the bare board.
// 2. An **egg-box works** (ptEggbox) is a long low shed of grey pulp card over its whole lot, under
//    rows of blunt four-sided bumps. It has one big works door in a plain colour and a small door
//    the crew use.
// 3. A **tube silo** (ptTubes) is two to four brown cardboard tubes in a row under paper cones, with
//    a small card office before them. On a corner (ptTubeCorner) the office has a door on each
//    street, the tallest tube stands at the corner and the rest rise behind the office.
// 4. A **slotted works** (ptSlotRow, and ptSlotted at a block's middle) is a few big plain sheets
//    standing across one another. Wherever two sheets cross, the taller one is cut down from its top
//    by a slot (ptwSheet) and the lower one stands in it, so the open slot shows over every crossing.
//
// The row and corner buildings fold as edge pieces, leaning rigidly in towards the fold. A house in a
// quarter's middle and the centre piece fold as spine pieces (popup-cards.ts), and the centre piece's
// sheets are split at the middle lines.
import type { Batch } from "../geom.ts";
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { kgBox, kgCut, kgCutQ, kgDoor, kgDoorPt, kgFit, kgFoot, kgJ, kgLean, kgPick, kgRect, kgUOf, kgWalled, kgWindow, KG_DOOR_H, KG_DOORS, KG_STEP, KG_T_DOOR, KG_TG, KG_UP, KG_WALLS } from "./popup-collage.ts";
import type { KgFace, KgP2, KgV3 } from "./popup-collage.ts";
import { ppArc, ppQPrint } from "./popup-kit.ts";
import { KG } from "./popup-palette.ts";
import { ppTile } from "./popup-print.ts";

type PtwMech = "edge" | "spine";
// The plain cards of the lean years: a printed box's inside, egg-box pulp and brown kraft card.
const PTW_BOARD = 0xb09a7c, PTW_PULP = 0xa3a29c, PTW_KRAFT = [0xc49c6c, 0xb58d60, 0xd0ab7c];
// c's channels times f.
const ptwTone = (c: number, f: number) => { const k = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f)) << s; return k(16) | k(8) | k(0); };

// ---- The cereal-box house ----------------------------------------------------------------------------

// The letters, as strokes on a square of 1 with y down. They are ones that look wrong upside down.
const PTW_GLYPH: Record<string, number[][][]> = {
  R: [[[0, 1], [0, 0], [0.55, 0], [0.8, 0.13], [0.8, 0.4], [0.55, 0.53], [0, 0.53]], [[0.4, 0.53], [0.85, 1]]],
  K: [[[0, 0], [0, 1]], [[0.8, 0], [0, 0.56]], [[0.28, 0.4], [0.85, 1]]],
  P: [[[0, 1], [0, 0], [0.6, 0], [0.85, 0.15], [0.85, 0.42], [0.6, 0.57], [0, 0.57]]],
  Y: [[[0, 0], [0.42, 0.5], [0.85, 0]], [[0.42, 0.5], [0.42, 1]]],
};
// A stroke through points, w wide, as one outline whose corners are mitred and whose ends are cut square.
function ptwStroke(pts: KgP2[], w: number): KgP2[] {
  const side = (s: number) => pts.map((p, i) => {
    const dir = (a: KgP2, c: KgP2) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
    const d0 = dir(pts[Math.max(0, i - 1)], pts[Math.max(1, i)]), d1 = dir(pts[Math.min(pts.length - 2, i)], pts[Math.min(pts.length - 1, i + 1)]);
    const mx = d0[0] + d1[0], my = d0[1] + d1[1], k = s * w / (mx * mx + my * my), end = i === 0 ? -1 : i === pts.length - 1 ? 1 : 0;
    return [p[0] - my * k + end * d0[0] * w / 2, p[1] + mx * k + end * d0[1] * w / 2];
  });
  return [...side(1), ...side(-1).reverse()];
}
// A tile with letter `a` whole and letter `b` run off its right side, in one colour. (The colour is a
// hair short of opaque, so the strokes cast no paper shadow on each other: PpPaint.poly.)
const ptwLetters = (name: string, a: string, b: string, col: string) => ppTile(name, (p) => {
  [a, b].forEach((g, i) => { for (const line of PTW_GLYPH[g]) p.poly(ptwStroke(line.map(([u, v]) => [20 + i * 92 + u * 68, 22 + v * 84]), 20), col); });
});
// The prints: a ground colour (the wall's) and two tiles of letters in the other colour.
const PTW_PRINTS = ([[KG.yellow, "rgba(226,50,38,0.98)"], [KG.red, "rgba(255,246,220,0.98)"], [KG.blue, "rgba(255,208,42,0.98)"]] as [number, string][])
  .map(([ground, col], i) => ({ ground, tiles: [ptwLetters(`ptw box RK ${i}`, "R", "K", col), ptwLetters(`ptw box PY ${i}`, "P", "Y", col)] }));

// Prints `tile` on the wall already drawn since mark n0 to n1 in face F's plane, `size` m across, its
// middle at (cu, cv) on the face, turned upside down or drawn backwards. The wall's own triangles take
// the tile, so the letters stop at the scissors' edge and there is no second layer.
function ptwPrintWall(b: Batch, n0: number, n1: number, F: KgFace, tile: number, size: number, cu: number, cv: number, over: boolean) {
  const { pos, aux } = b.view();
  if (!aux) return;
  const on = (i: number) => Math.abs((pos[i * 3] - F.o[0]) * F.N[0] + (pos[i * 3 + 2] - F.o[2]) * F.N[2]) < 1e-3;
  for (let i = n0; i < n1; i += 3) if (on(i) && on(i + 1) && on(i + 2)) for (let k = i; k < i + 3; k++) {
    const u = (kgUOf(F, pos[k * 3], pos[k * 3 + 2]) - cu) / size, v = (pos[k * 3 + 1] - F.o[1] - cv) / size;
    aux[k * 3] = 0.5 - u; aux[k * 3 + 1] = over ? 0.5 - v : 0.5 + v; aux[k * 3 + 2] = tile;
  }
}

export function ptCereal(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: PtwMech = "edge"): number[] | null {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  const ground = kgPick(PTW_PRINTS.map((p) => p.ground), r), print = PTW_PRINTS.find((p) => p.ground === ground)!; kgWalled(ground);
  const n0 = b.mark(), ww = Math.min(5.4, w - 0.6), wd = Math.min((mech === "spine" ? depth : depth * 0.6) - 0.9, 3.4 + r() * 0.8), gable = r() < 0.6 ? 0 : 1;
  const rH = Math.min(2.4, (gable ? wd : ww) * 0.55, tall - KG_DOOR_H - 0.6), wH = Math.min(3.3 + r() * 0.7, tall - rH * 1.16 - 0.2);
  const k = kgBox(b, B.y0, kgFoot(r, map, 0, 0.35, ww, wd, 0.16, kgJ(r, 0.05)), [0, 1, 2, 3].map(() => wH + kgJ(r, 0.12)), ground, r, { h: rH, col: PTW_BOARD, gable, over: 0.14 });
  const n1 = b.mark(), fF = k.faces[0], L = k.len[0], raw = r() < 0.5 ? 1 : 3;
  // (The roof's slopes are not quite flat, so the walls' tops are cut 9 cm short of them, under the eaves.)
  { const P = b.view().pos, up = B.y0 + wH * 0.7; for (let i = n0; i < n1; i++) if (P[i * 3 + 1] > up && k.faces.some((S) => Math.abs((P[i * 3] - S.o[0]) * S.N[0] + (P[i * 3 + 2] - S.o[2]) * S.N[2]) < 1e-3)) P[i * 3 + 1] -= 0.09; }
  // (The board's inside: the back, and one side of about half the houses.)
  for (const i of r() < 0.5 ? [2, raw] : [2]) b.recolorFrom(n0, (nx, ny, nz) => Math.abs(ny) < 0.01 && nx * k.faces[i].N[0] + nz * k.faces[i].N[2] > 0.99 ? PTW_BOARD : null);
  // The door stands a little to one side, so a whole letter shows beside it.
  const s = r() < 0.5 ? -1 : 1, dw = Math.min(1.15, L * 0.32), du = kgUOf(fF, xm, F) + s * Math.min(0.9, (L / 2 - dw / 2 - 0.3) * 0.75), m0 = b.mark(), dd = kgDoor(b, fF, r, du, dw, Math.min(2.1, Math.max(KG_DOOR_H, wH * 0.6)), ground), m1 = b.mark();
  if (wH > 3.1) kgWindow(b, fF, r, du, 2.75, 0.9, ground);
  k.faces.forEach((S, i) => {
    if (i === 2) return;
    const h = gable === i % 2 ? wH + rH * 0.5 : wH, size = Math.max(k.len[i], h) * (i ? 1 : 1.05);
    ptwPrintWall(b, n0, n1, S, print.tiles[(i + s + 1) % 2], size, i ? 0 : -s * L * 0.1, h / 2, r() < 0.6);
    if (i) kgWindow(b, S, r, kgJ(r, 0.3) + (i === 1 ? 0.9 : -0.9), 1.4, 0.9, ground);
  });
  const [lx, lz] = map(0, 2);
  kgLean(b, n0, lx, B.y0, lz, kgJ(r, 0.04), kgJ(r, 0.04), kgJ(r, 0.012)); kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  return kgDoorPt(b, m0, m1, dd, B.y0);
}

// ---- The egg-box works -------------------------------------------------------------------------------

export function ptEggbox(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: PtwMech = "edge"): number[] | null {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  const col = ptwTone(PTW_PULP, 0.94 + r() * 0.12); kgWalled(col);
  const n0 = b.mark(), bh = 0.95 + r() * 0.2, wH = Math.min(tall - bh - 0.1, 2.5 + r() * 0.5), bw = w - 0.4, nx = Math.max(3, Math.min(5, Math.round(bw / 1.3))), px = bw / nx;
  const nz = Math.max(2, Math.min(nx > 4 ? 3 : 4, Math.floor((depth - 0.7) / px))), bd = Math.min(depth - 0.7, nz * Math.min(px, 1.5)), pz = bd / nz;
  const k = kgBox(b, B.y0, kgFoot(r, map, 0, 0.35, bw, bd, 0.05, 0), [wH, wH, wH, wH], col, r, null), fF = k.faces[0], L = k.len[0];
  // The bumps: each a blunt pyramid, its sides toned by the way they face so that the rows read.
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + 0.5) * px - bw / 2, d = 0.35 + (j + 0.5) * pz, h = bh * (1 + kgJ(r, 0.06)), y = B.y0 + wH - 0.02;
    const P = (su: number, sd: number, up: boolean): KgV3 => { const f = up ? 0.19 : 0.5, [x, z] = map(u + su * px * f, d + sd * pz * f); return [x, y + (up ? h : 0), z]; };
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    q.forEach(([a, g], m) => {
      const [a2, g2] = q[(m + 1) % 4], out: KgV3 = [-e * (a + a2) / 2, 0.3, e * (g + g2) / 2], tone = ptwTone(col, m === 0 ? 1.06 : m === 2 ? 0.9 : 0.78);
      b.tri(...P(a, g, false), ...P(a2, g2, false), ...P(a2, g2, true), tone, out); b.tri(...P(a, g, false), ...P(a2, g2, true), ...P(a, g, true), tone, out);
    });
    const top = ptwTone(col, 1.24);
    b.tri(...P(-1, -1, true), ...P(1, -1, true), ...P(1, 1, true), top); b.tri(...P(-1, -1, true), ...P(1, 1, true), ...P(-1, 1, true), top);
  }
  // The box's rim: a paler strip round the top of the walls.
  k.faces.forEach((S, i) => kgCut(b, [S.o[0] + S.N[0] * KG_STEP, S.o[1], S.o[2] + S.N[2] * KG_STEP], S.U, KG_UP, kgRect(r, 0, wH - 0.14, k.len[i] + 0.16, 0.3, 0.02), KG_TG, ptwTone(col, 1.16), -1, false, true));
  // The works door and the crew's, side by side about the lot's middle.
  const s = r() < 0.5 ? -1 : 1, narrow = L < 5, big = narrow ? L * 0.42 : 2.5, cw = 1.05, gap = narrow ? 0.22 : 0.5, mid = narrow ? s * (big - cw) / 2 : s * (cw + gap) / 2, dh = Math.min(2.0, wH - 0.4);
  const loud = kgPick([KG.blue, KG.red, KG.yellow, KG.orange, KG.purple], r), bu = mid + s * (gap + cw) / 2, cu = mid - s * (gap + big) / 2;
  kgCut(b, [fF.o[0] + fF.N[0] * KG_STEP, fF.o[1], fF.o[2] + fF.N[2] * KG_STEP], fF.U, KG_UP, kgRect(r, narrow ? bu : s * (cw / 2 + gap / 2 + big / 2), dh / 2 + 0.02, big, dh, 0.03), KG_TG, loud, -1, false, true);
  const m0 = b.mark(), dd = kgDoor(b, fF, r, narrow ? cu : -s * gap / 2, cw, Math.max(KG_DOOR_H, dh - 0.1), col, KG.black), m1 = b.mark();
  if (!narrow) kgWindow(b, fF, r, -s * (L / 2 - 1.2), 1.35, 0.95, col);
  for (const i of [1, 3]) kgWindow(b, k.faces[i], r, 0, 1.35, 0.95, col);
  kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  return kgDoorPt(b, m0, m1, dd, B.y0);
}

// ---- The tubes ---------------------------------------------------------------------------------------

// The seam that winds round a cardboard tube: a thin dark strip across the tile, corner to corner, so it
// joins on to itself when the tile repeats.
const PTW_T_SEAM = ppTile("ptw tube seam", (p) => { for (const o of [-128, 0, 128]) p.poly([[o, 128], [o + 7, 128], [o + 135, 0], [o + 128, 0]], "rgba(70,40,18,0.5)"); });
// A tube at (x, z) from y0 to y1, `rad` in radius, under a cone `ch` tall in colour `cone`. With `band`
// a strip of that colour goes round it a little below the top.
function ptwTube(b: Batch, x: number, z: number, y0: number, y1: number, rad: number, ch: number, kraft: number, cone: number, band: number, r: () => number) {
  const seg = 10, a0 = r() * 6;
  ppArc(b, x, z, rad, a0, a0 + 2 * Math.PI, y0, y1, seg, kraft, PTW_T_SEAM, 1, (y1 - y0) / (2 * Math.PI * rad));
  if (band >= 0) { const h = Math.min(0.9, (y1 - y0) * 0.2), yb = y1 - h * 1.9; ppArc(b, x, z, rad + KG_STEP, a0, a0 + 2 * Math.PI, yb, yb + h, seg, band); }
  b.cone(x, y1 + ch / 2 - 0.05, z, rad * 1.2, ch, cone, seg, 0, a0);
}
const PTW_CONES = [KG.red, KG.blue, KG.yellow, KG.orange, KG.purple, KG.pink];

export function ptTubes(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: PtwMech = "edge"): number[] | null {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  const kraft = PTW_KRAFT[Math.floor(r() * 3)], cone = kgPick(PTW_CONES, r), n = w > 6 ? (r() < 0.5 ? 3 : 4) : 2, n0 = b.mark(); kgWalled(kraft);
  // The tubes, side by side, each cut to its own length. One has a band in the cones' colour.
  const pitch = (w - 0.3) / n, banded = Math.floor(r() * n), most = tall - 0.15;
  for (let i = 0; i < n; i++) {
    const rad = Math.min(1.35, pitch * 0.42) * (0.93 + r() * 0.07), ch = rad * (0.75 + r() * 0.3), y1 = (most - ch) * (i === banded ? 1 : 0.76 + r() * 0.16);
    const [x, z] = map((i - (n - 1) / 2) * pitch, 1.7 + rad + kgJ(r, 0.15));
    ptwTube(b, x, z, B.y0, B.y0 + y1, rad, ch, ptwTone(kraft, 0.94 + r() * 0.1), cone, i === banded ? cone : -1, r);
  }
  // The office: a small box of pale card with a lid of the board's grey-brown.
  const oh = 2.15 + (tall > 5 ? 0.3 : 0), ow = Math.min(2.1, w * 0.5), k = kgBox(b, B.y0, kgFoot(r, map, 0, 0.4, ow, 2.0, 0.06, kgJ(r, 0.04)), [oh, oh, oh, oh], KG.cream, r, null), fF = k.faces[0];
  const [lx, lz] = map(0, 1.4); b.box(lx, B.y0 + oh + 0.07, lz, ow + 0.35, 0.16, 2.35, cone === KG.red ? KG.blue : KG.red);
  const m0 = b.mark(), dd = kgDoor(b, fF, r, kgUOf(fF, xm, F), 1.1, KG_DOOR_H + 0.03, KG.cream), m1 = b.mark();
  for (const i of [1, 3]) kgWindow(b, k.faces[i], r, 0, 1.3, 0.85, KG.cream);
  kgLean(b, n0, lx, B.y0, lz, kgJ(r, 0.02), kgJ(r, 0.02), 0); kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  return kgDoorPt(b, m0, m1, dd, B.y0);
}

export function ptTubeCorner(c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] {
  const b = c.b, map = (u: number, d: number): KgP2 => [cx - sx * u, cz - sz * d];
  c.piece({ block: B, mech: ["edge", "edge"] });
  const kraft = PTW_KRAFT[Math.floor(r() * 3)], cone = kgPick(PTW_CONES, r), n0 = b.mark(), oh = 2.7 + r() * 0.3; kgWalled(kraft);
  const k = kgBox(b, B.y0, kgFoot(r, map, 4.2, 0.9, 6.4, 6.4, 0.08, 0), [oh, oh, oh, oh], KG.cream, r, null);
  // The tubes: the tallest on the ground at the street corner, one along each street and, on some
  // lots, a fourth between them, all three rising out of the office's lid.
  const spots: [number, number, number, number][] = [[2.05, 2.05, 1.7, 1], [5.6, 2.7, 1.3, 0.7 + r() * 0.12], [2.7, 5.6, 1.3, 0.56 + r() * 0.12]];
  if (r() < 0.5) spots.push([5.5, 5.6, 1.35, 0.86]);
  spots.forEach(([u, d, rad, f], i) => {
    const [x, z] = map(u, d), ch = rad * (0.85 + r() * 0.25);
    ptwTube(b, x, z, B.y0 + (i ? oh - 0.05 : 0), B.y0 + (tall - 0.15) * f - ch, rad, ch, ptwTone(kraft, 0.94 + r() * 0.1), cone, i ? -1 : cone, r);
  });
  const doors = [0, 3].map((j) => {
    const S = k.faces[j], du = j === 0 ? kgUOf(S, cx - sx * 4.3, cz) : kgUOf(S, cx, cz - sz * 4.3), away = Math.sign(kgUOf(S, ...(map(8, 8) as [number, number])));
    const m0 = b.mark(), dd = kgDoor(b, S, r, du, 1.25, 2.1, KG.cream); return [m0, b.mark(), ...dd, kgWindow(b, S, r, du + away * 1.75, 1.35, 1.05, KG.cream) ?? 0];
  });
  for (const j of [1, 2]) kgWindow(b, k.faces[j], r, 0, 1.35, 1.05, KG.cream);
  const [fx, fz] = map(-0.3, -0.3), [bx, bz] = map(7.95, 7.95);
  kgFit(b, n0, fx, bx, fz, bz);
  return doors.map(([m0, m1, ...d]) => kgDoorPt(b, m0, m1, d, B.y0));
}

// ---- The slotted sheets ------------------------------------------------------------------------------

// A sheet's top edge, as points (u, height) from its left end to its right.
type PtwTop = KgP2[];
const PTW_SLOT = 0.5;   // m: a slot's width.
const ptwAt = (t: PtwTop, u: number) => {
  for (let i = 0; i + 1 < t.length; i++) if (u <= t[i + 1][0]) { const f = (u - t[i][0]) / (t[i + 1][0] - t[i][0] || 1); return t[i][1] + (t[i + 1][1] - t[i][1]) * f; }
  return t[t.length - 1][1];
};
// The outline of a sheet with top edge `t`: from its foot, with a slot at each crossing [u, the other
// sheet's height there] where the other is the lower. The slot is cut down to half the lower sheet's
// height, as two slotted cards are cut.
function ptwSheet(t: PtwTop, cross: KgP2[], slot = PTW_SLOT): KgP2[] {
  const top: KgP2[] = t.slice();
  for (const [u, h] of cross) {
    if (h > ptwAt(t, u) - 0.05) continue;
    const a = u - slot / 2, z = u + slot / 2, at = top.findIndex((p) => p[0] > a), keep = top.filter((p) => p[0] <= a || p[0] >= z);
    keep.splice(at, 0, [a, ptwAt(t, a)], [a + 0.01, h / 2], [z - 0.01, h / 2], [z, ptwAt(t, z)]);
    top.splice(0, top.length, ...keep);
  }
  return [[t[0][0], 0.002], [t[t.length - 1][0], 0.002], ...top.reverse()];
}
// Tops for a sheet from u0 to u1: its height h at the ends and `up` more at its highest.
const PTW_TOPS: ((u0: number, u1: number, h: number, up: number) => PtwTop)[] = [
  (a, z, h, up) => Array.from({ length: 9 }, (_, i) => [a + (z - a) * i / 8, h + up * Math.sin(Math.PI * i / 8)]),   // round
  (a, z, h, up) => [[a, h], [(a + z) / 2, h + up], [z, h]],   // a gable
  (a, z, h, up) => { const s = (z - a) / 5; return [[a, h], [a + s, h], [a + s + 0.01, h + up], [z - s - 0.01, h + up], [z - s, h], [z, h]]; },   // a step at each end
  (a, z, h, up) => [[a, h], [z, h + up]],   // a slant
];
// (Loud colours that stand out from the sky as well as from each other.)
const PTW_LOUD = KG_WALLS.filter((k) => k !== KG.sky);
const PTW_CARD = 0.16;   // m: a sheet's thickness.

export function ptSlotRow(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: PtwMech = "edge"): number[] | null {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  const n0 = b.mark(), front = kgPick(PTW_LOUD, r), side = kgPick(PTW_LOUD, r, front), back = kgPick(PTW_LOUD, r, front, side); kgWalled(front);
  const D = Math.min(depth - 0.4, 5.6), most = tall - 0.1, hw = w / 2 - 0.1, df = 0.75, db = D * 0.72, wide = w > 6;
  // The front and back sheets, each with its own top, and the low sheets that run back through both.
  const kind = Math.floor(r() * 3), fh = most * (wide ? 0.8 : 0.84), fu = most * 0.14, bk = (kind + 1 + Math.floor(r() * 2)) % 3;
  const fTop = PTW_TOPS[kind](-hw + 0.25, hw - 0.25, fh - fu, fu), bTop = PTW_TOPS[bk](-hw, hw, most * 0.8, most * 0.2);
  const us = wide ? [-hw * 0.72, -hw * 0.3, hw * 0.52] : [-hw * 0.66, hw * 0.66], lo = Math.min(2.7, most * 0.5);
  const sTop: PtwTop = [[0.1, lo], [df, lo], [D, lo * 1.15]];
  const sheet = (d: number, top: PtwTop, col: number) => { const [x, z] = map(0, d); kgCut(b, [x, B.y0, z], [-e, 0, 0], KG_UP, ptwSheet(top, us.map((u) => [u, ptwAt(sTop, d)])), PTW_CARD, col); };
  sheet(df, fTop, front); sheet(db, bTop, back);
  us.forEach((u) => { const [x, z] = map(u, 0); kgCut(b, [x, B.y0, z], [0, 0, e], KG_UP, ptwSheet(sTop, []), PTW_CARD, side); });
  const [ox, oz] = map(0, df - PTW_CARD / 2), fF: KgFace = { o: [ox, B.y0, oz], U: [-e, 0, 0], N: [0, 0, -e] };
  const du = wide ? hw * 0.11 : 0, m0 = b.mark(), dd = kgDoor(b, fF, r, du, 1.15, 2.0, front), m1 = b.mark();
  if (ptwAt(fTop, du) > 4) kgWindow(b, fF, r, du, 3.1, 1.15, front);
  kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  return kgDoorPt(b, m0, m1, dd, B.y0);
}

export function ptSlotted(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, Y = B.y0, A = 6.2, C = 2.9;
  c.piece({ block: B, mech: ["spine", "spine"] });
  // Four sheets, one towards each street, each running A either side of the middle and crossing the
  // two beside it C from the middle. Each has its own height and top, given out from a street picked
  // at random, so that at every crossing one is well over the other.
  const at = Math.floor(r() * 4), look = [[4.6, 1.8, 0], [8.2, 3.4, 2], [11.2, 5.0, 1], [6.8, 2.6, 0]], cols: number[] = [];
  while (cols.length < 4) cols.push(kgPick(PTW_LOUD, r, ...cols));
  const sheets = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const).map(([nx, nz], i) => { const [h, up, k] = look[(i + at) % 4]; return { nx, nz, col: cols[i], top: PTW_TOPS[k](-A, A, h, up) }; });
  sheets.forEach((S, i) => {
    // (U runs to the sheet's right as seen from its street: the sheet before it in turn stands at one end, the next at the other.)
    const { nx, nz } = S, U: KgV3 = [nz, 0, -nx], prev = sheets[(i + 3) % 4], next = sheets[(i + 1) % 4], end = (T: typeof S) => (T.nx * U[0] + T.nz * U[2]) * C;
    const cross = [prev, next].map((T): KgP2 => [end(T), ptwAt(T.top, (nx * T.nz - nz * T.nx) * C)]);
    const o = (d: number): KgV3 => [B.x + nx * (C + d), Y, B.z + nz * (C + d)];
    kgCutQ(b, B, o(0), U, ptwSheet(S.top, cross, 0.8), 0.2, S.col);
    // The door in the middle bay of each sheet, split at the middle line, and one big window either
    // side of the line above it. The rest of the sheet stays plain.
    const dc = kgPick(KG_DOORS, r, S.col), [px, , pz] = o(0.1 + KG_STEP + KG_TG / 2);
    kgCutQ(b, B, o(0.1 + KG_STEP), U, kgRect(r, 0, 1.25, 1.8, 2.5, 0.04), KG_TG, dc, false, true);
    ppQPrint(b, B, px, Y + 1.27, pz, 1.7, 2.42, nx, nz, KG_T_DOOR, dc);
    const F: KgFace = { o: o(0.1), U, N: [nx, 0, nz] };
    for (const s of [-1, 1]) kgWindow(b, F, r, s * 1.15, 4.2, 1.6, S.col);
  });
}
