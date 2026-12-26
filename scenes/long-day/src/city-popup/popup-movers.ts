// Storybrook's moving shopfronts of 1857 to 1913 and its fan theatre (docs/histories/storybrook.md): printed card
// in fairground colours, cut by grown-ups, from before the town had any crayon. A red tab marks whatever moves.
//
// A shop is a plain box with one front card on each street it faces (PmFront), and its front shows one idea:
// 1. **Flap shop** (ptFlapShop): two or three big pictures of its goods, each under a shutter hinged along its top
//    edge. The shutters stand open, and each swings down over its picture as the block shuts.
// 2. **Tab shop** (ptTabShop): a striped front with one big sign cut in the shape of its goods standing on it, and a
//    paper strip that runs from the sign down to a red tab beside the door. The sign lies back on the flat roof as the
//    block shuts.
// 3. **Wheel shop** (ptWheelShop): a front with a round top and a round hole, a ring of card about the hole, and a
//    paper wheel of coloured sectors turning behind it (a volvelle).
// A corner shop (ptMoverCorner) has the same front on both its streets.
//
// The **fan theatre** (ptFanTheatre) is a low striped stage box with a fan standing on each side of it. A fan's
// blades are rings' sectors, so its middle is the stage's opening, and scenery stands behind it in layers in front of
// a tower. Every blade turns in its fan's plane about the fan's foot, towards the upright, as the block shuts. The
// foot is on a middle line and each blade stays on its own side of that line, so no blade is ever cut by the fold.
//
// Shops do not lean as the children's houses do (popup-collage.ts kgLean), because a flap's hinge has to stay where
// its card is.
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import { BATCH } from "../geom.ts";
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { PP_VOLVELLE, PP_WITH, ppFlapAngle } from "./popup-cards.ts";
import { KG_DOOR_H, KG_STEP, KG_UP, kgAt, kgCut, kgCutQ, kgDisc, kgDoorPt, kgFit, kgPane, kgPick, kgRect, kgStar, kgWalled } from "./popup-collage.ts";
import type { KgFace, KgP2, KgV3 } from "./popup-collage.ts";
import { pcfSheet, ppEdgeOf } from "./popup-craft.ts";
import { ppPrint, ppQPrint } from "./popup-kit.ts";
import { KG } from "./popup-palette.ts";
import { PPT_STRIPES, ppLitTile, ppTile } from "./popup-print.ts";

// The printed card's inks.
const PM = { teal: 0x129a90, mustard: 0xe2a016, coral: 0xff6b57, plum: 0x8a2c68, navy: 0x27356f, cream: KG.cream, red: KG.red };
const PM_WALLS = [PM.teal, PM.mustard, PM.coral, PM.plum, KG.blue];
const PM_DOORS = [PM.navy, PM.plum, PM.teal, PM.mustard];

// ---- Tiles ---------------------------------------------------------------------------------------

const PMC_CREAM = "#fff1bf", PMC_DARK = "#27264a", PMC_RED = "#e8392b", PMC_CORAL = "#ff6b57", PMC_TEAL = "#129a90", PMC_PLUM = "#8a2c68", PMC_MUSTARD = "#e2a016";
// A door: a cream frame, a small round-topped light and a knob.
const PM_T_DOOR = ppTile("pm door", (p) => {
  p.rect(0, 0, 13, 128, PMC_CREAM); p.rect(115, 0, 13, 128, PMC_CREAM); p.rect(0, 0, 128, 9, PMC_CREAM);
  p.rect(38, 24, 52, 34, PMC_CREAM); p.rect(45, 30, 38, 22, PMC_DARK); p.disc(97, 78, 7, PMC_CREAM);
});
// A window: a cream frame and cross, its panes clear.
const PM_T_WIN = ppLitTile("pm window", (p) => {
  p.rect(0, 0, 14, 128, PMC_CREAM); p.rect(114, 0, 14, 128, PMC_CREAM); p.rect(0, 0, 128, 14, PMC_CREAM); p.rect(0, 114, 128, 14, PMC_CREAM);
  p.rect(58, 8, 11, 112, PMC_CREAM); p.rect(8, 58, 112, 11, PMC_CREAM);
});
// Nothing printed, for paper that a lamp behind it lights after dark.
const PM_T_GLOW = ppLitTile("pm glow", () => {});
// The pictures behind the flaps, each on the card's own colour, which lights up after dark.
const PM_T_PICS = [
  ppLitTile("pm cake", (p) => {
    p.rect(18, 104, 92, 9, PMC_TEAL); p.rect(26, 66, 76, 38, PMC_CORAL); p.rect(26, 80, 76, 8, "#ffffff"); p.rect(42, 40, 44, 27, PMC_PLUM);
    p.disc(64, 27, 12, PMC_RED);
  }),
  ppLitTile("pm fish", (p) => {
    p.poly([[14, 64], [36, 38], [66, 32], [90, 54], [116, 30], [116, 98], [90, 74], [66, 96], [36, 90]], PMC_TEAL);
    p.poly([[62, 36], [78, 46], [78, 82], [62, 92]], PMC_MUSTARD); p.disc(38, 58, 7, PMC_DARK);
  }),
  ppLitTile("pm hat", (p) => { p.poly([[38, 20], [90, 20], [84, 92], [44, 92]], PMC_DARK); p.rect(43, 72, 43, 17, PMC_RED); p.rect(16, 90, 96, 14, PMC_DARK); }),
  ppLitTile("pm cat", (p) => {
    p.poly([[24, 14], [50, 34], [78, 34], [104, 14], [106, 82], [84, 108], [44, 108], [22, 82]], PMC_DARK);
    p.disc(46, 64, 9, "#ffd02a"); p.disc(82, 64, 9, "#ffd02a"); p.poly([[56, 82], [72, 82], [64, 91]], PMC_CORAL);
  }),
];

// ---- Parts ---------------------------------------------------------------------------------------

type PmDoor = [number, number, number[]];   // (the door's marks and look: kgDoorPt)
// The point u along face F, v up it and d proud of it.
const pmAt = (F: KgFace, u: number, v: number, d: number): KgV3 => [F.o[0] + F.U[0] * u + F.N[0] * d, F.o[1] + v, F.o[2] + F.U[2] * u + F.N[2] * d];
// A horizontal direction as a flap's axis (popup-cards.ts PpFlap).
const pmAxis = (v: KgV3) => Math.atan2(-v[2], v[0]);
// A square-cornered rectangle from (u0, v0) to (u1, v1), its corners strayed by `j`.
const pmRect = (r: () => number, u0: number, v0: number, u1: number, v1: number, j = 0.03) => kgRect(r, (u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0, j);
// A card glued on face F at `d` proud, its front face and rim.
const pmGlue = (b: Batch, F: KgFace, pts: KgP2[], d: number, col: number) => kgCut(b, kgAt(F, d), F.U, KG_UP, pts, 0.05, col, -1, false, false, true);
function pmPrint(b: Batch, F: KgFace, r: () => number, u: number, v: number, w: number, h: number, tile: number, col: number, d = KG_STEP) {
  kgPane(b, kgAt(F, d), F.U, kgRect(r, u, v, w, h, 0.02), 0.02, tile, col);
}
// Stripes in cream and `col` over w x h of the front from its foot, just under a metre a pair.
function pmStripes(b: Batch, F: KgFace, w: number, h: number, col: number) {
  const [x, y, z] = pmAt(F, 0, h / 2 + 0.004, 0.012), n = Math.round(w / 0.85) * 52 / 128;
  ppPrint(b, x, y, z, w, h, F.N[0], F.N[2], PPT_STRIPES, col, n, 1);
}
// The door at the front's middle: its marks, width, height and colour.
function pmDoor(b: Batch, F: KgFace, r: () => number, w: number, h: number, wall: number, not = -1): PmDoor {
  const m0 = b.mark(), col = PM_DOORS.filter((k) => k !== wall && k !== not)[Math.floor(r() * 2.99)] ?? PM.navy;
  pmPrint(b, F, r, 0, h / 2 + 0.02, w, h, PM_T_DOOR, col, KG_STEP * 1.6);
  return [m0, b.mark(), [w, h, col]];
}
// A red tab at hand height at u, at the end of a cream strip that comes down the front from v1.
function pmTab(b: Batch, F: KgFace, r: () => number, u: number, v1: number) {
  pmGlue(b, F, pmRect(r, u - 0.14, 1.4, u + 0.14, v1, 0.01), KG_STEP * 1.6, PM.cream);
  pmGlue(b, F, [[u - 0.33, 1.5], [u - 0.33, 0.98], [u - 0.17, 0.8], [u + 0.17, 0.8], [u + 0.33, 0.98], [u + 0.33, 1.5]], KG_STEP * 2.6, PM.red);
}
// The shop's box behind its front cards: walls and a flat lid from (x0, z0) to (x1, z1), h tall, with no wall where
// a front card stands (`open`: a wall's outward normal), and a window or two on each of the others.
function pmBody(b: Batch, x0: number, x1: number, z0: number, z1: number, y0: number, h: number, wall: number, lid: number, r: () => number, open: KgV3[]) {
  const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, col = pcfSheet(wall, X, y0, Z);
  for (const N of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as KgV3[]) {
    if (open.some((o) => o[0] === N[0] && o[2] === N[2])) continue;
    const L = N[0] ? z1 - z0 : x1 - x0, F: KgFace = { o: [X + N[0] * (x1 - x0) / 2, y0, Z + N[2] * (z1 - z0) / 2], U: [N[2], 0, -N[0]], N };
    b.quad(pmAt(F, -L / 2, 0.002, 0), pmAt(F, L / 2, 0.002, 0), pmAt(F, L / 2, h, 0), pmAt(F, -L / 2, h, 0), col, -1);
    for (let v = 1.5; v + 0.8 < h; v += 2.2) for (const s of L > 4 ? [-1, 1] : [0]) pmPrint(b, F, r, s * L * 0.24, v, 0.95, 1.1, PM_T_WIN, KG.sky);
  }
  b.quad([x0, y0 + h, z1], [x1, y0 + h, z1], [x1, y0 + h, z0], [x0, y0 + h, z0], pcfSheet(lid, X, h, Z), -1);
}

// ---- The three fronts ------------------------------------------------------------------------------

// What a front is given: its face (o at the middle of its foot), its width, the most it may stand over the panel,
// the shop's colours, and which way along the face the block's corner lies (0 on a row). `skip` is the picture or
// the sign that the shop's other front shows. It draws the front card, its idea and its door, and gives the door,
// the height of the box behind it, how far behind the front the box begins, and what it shows.
interface PmFront { w: number; top: number; wall: number; trim: number; corner: number; skip: number }
interface PmDone { door: PmDoor; h: number; gap: number; shows: number }
type PmDraw = (c: PpCards, F: KgFace, f: PmFront, r: () => number) => PmDone;
const pmOther = (n: number, skip: number, r: () => number) => { const k = Math.floor(r() * (skip < 0 ? n : n - 1)); return skip >= 0 && k >= skip ? k + 1 : k; };

// A shutter w across and h long, hinged at height v, standing PM_OPEN round from shut, a red tab on its lower edge.
const PM_OPEN = 2.4;
function pmShutter(c: PpCards, F: KgFace, r: () => number, u: number, v: number, w: number, h: number, col: number) {
  const D: KgV3 = [F.N[0] * Math.sin(PM_OPEN), -Math.cos(PM_OPEN), F.N[2] * Math.sin(PM_OPEN)], o = pmAt(F, 0, v, 0.16), axis = pmAxis(F.U);
  c.flap({ x: o[0], y: o[1], z: o[2], axis, fold: ppFlapAngle(axis, D, [0, -1, 0]), kind: PP_WITH });
  kgCut(c.b, o, F.U, D, pmRect(r, u - w / 2, 0, u + w / 2, h, 0.02), 0.06, col);
  kgCut(c.b, o, F.U, D, [[u - 0.24, h - 0.02], [u + 0.24, h - 0.02], [u + 0.15, h + 0.2], [u - 0.15, h + 0.2]], 0.05, PM.red);
  c.flap(null);
}
// How far up the wall an open shutter h long reaches, and how far out of it.
const pmUp = (h: number) => -Math.cos(PM_OPEN) * (h + 0.2), pmOut = (h: number) => Math.sin(PM_OPEN) * (h + 0.2) + 0.2;
const pmFlapFront: PmDraw = (c, F, f, r) => {
  const b = c.b, dw = Math.min(1.25, f.w * 0.27), dh = f.top > 5 ? 2.15 : KG_DOOR_H + 0.08;
  const pw = Math.min(2.0, (f.w - dw) / 2 - 0.28), ph = Math.min(1.75, pw * 1.08, (f.top - 1.1) / 1.95), v0 = 0.45, up = v0 + ph + pmUp(ph);
  // (A third picture over the door where there is height for it.)
  const q = Math.min(2.5, f.w * 0.5, (f.top - 0.75 - up) / 1.95), big = q >= 1.2, h = Math.min(f.top - 0.15, Math.max(dh + 0.6, (big ? up + 0.2 + q + pmUp(q) : up) + 0.3));
  kgCut(b, kgAt(F, -0.05), F.U, KG_UP, pmRect(r, -f.w / 2, 0.002, f.w / 2, h, 0), 0.1, f.wall);
  pmGlue(b, F, pmRect(r, -f.w / 2 - 0.04, h - 0.22, f.w / 2 + 0.04, h + 0.1), KG_STEP, f.trim);
  const door = pmDoor(b, F, r, dw, dh, f.wall), a = pmOther(4, f.skip, r), flaps = PM_WALLS.filter((k) => k !== f.wall), k0 = Math.floor(r() * flaps.length);
  const pic = (i: number, u: number, v: number, w: number, hh: number) => {
    pmPrint(b, F, r, u, v + hh / 2, w, hh, PM_T_PICS[(a + i) % 4], i === 1 ? KG.white : PM.cream);
    pmShutter(c, F, r, u, v + hh, w + 0.12, hh, flaps[(k0 + (i === 2 ? 1 : 0)) % flaps.length]);
  };
  const pu = dw / 2 + 0.14 + pw / 2;
  pic(0, -pu, v0, pw, ph); pic(1, pu, v0, pw, ph); if (big) pic(2, 0, up + 0.2, q, q);
  return { door, h: h - 0.05, gap: 0.02, shows: a };
};

// The tab shops' signs, each part of one a cut-out in a unit square on (0, 0), its colour (`m`, the sign's own, or
// one of its own) and its layer.
type PmPart = [KgP2[], number, number];
const pmRound = (u: number, v: number, a: number, n = 9): KgP2[] => Array.from({ length: n }, (_, i) => [u + a * Math.cos((i + 0.25) * 2 * Math.PI / n), v + a * Math.sin((i + 0.25) * 2 * Math.PI / n)]);
const PM_SIGNS: ((m: number) => PmPart[])[] = [
  // A boot.
  (m) => [[[[-0.3, 0], [0.48, 0], [0.5, 0.2], [0.4, 0.33], [0.1, 0.44], [0.06, 1], [-0.3, 1]], m, 0], [[[-0.33, 0], [0.52, 0], [0.52, 0.1], [-0.33, 0.1]], KG.black, 1], [[[-0.35, 0.84], [0.11, 0.84], [0.11, 1], [-0.35, 1]], PM.cream, 1]],
  // A teapot.
  (m) => [[pmRound(0, 0.4, 0.36, 10), m, 1], [[[0.2, 0.2], [0.42, 0.3], [0.56, 0.66], [0.42, 0.68], [0.32, 0.45], [0.2, 0.42]], m, 0], [[[-0.25, 0.65], [-0.55, 0.65], [-0.55, 0.2], [-0.25, 0.2], [-0.25, 0.31], [-0.45, 0.31], [-0.45, 0.54], [-0.25, 0.54]], m, 0], [[[-0.24, 0.7], [0.24, 0.7], [0.07, 0.84], [0.07, 0.96], [-0.07, 0.96], [-0.07, 0.84]], PM.cream, 2]],
  // A fish.
  (m) => [[[[0.52, 0.5], [0.34, 0.74], [0.05, 0.84], [-0.22, 0.6], [-0.52, 0.86], [-0.52, 0.14], [-0.22, 0.4], [0.05, 0.16], [0.34, 0.26]], m, 0], [[[0.08, 0.8], [-0.06, 0.68], [-0.06, 0.32], [0.08, 0.2]], PM.cream, 1], [pmRound(0.3, 0.56, 0.06, 6), KG.black, 1]],
  // A key.
  (m) => [[pmRound(0, 0.74, 0.27, 10), m, 0], [pmRound(0, 0.74, 0.12, 8), PM.cream, 1], [[[-0.07, 0.5], [-0.07, 0], [0.32, 0], [0.32, 0.12], [0.07, 0.12], [0.07, 0.2], [0.26, 0.2], [0.26, 0.32], [0.07, 0.32], [0.07, 0.5]], m, 0]],
  // An umbrella.
  (m) => [[[[-0.52, 0.52], [-0.43, 0.78], [-0.2, 0.96], [0, 1], [0.2, 0.96], [0.43, 0.78], [0.52, 0.52], [0.34, 0.6], [0.17, 0.52], [0, 0.6], [-0.17, 0.52], [-0.34, 0.6]], m, 1], [[[-0.17, 0.52], [-0.1, 0.8], [0, 1], [0.1, 0.8], [0.17, 0.52], [0, 0.6]], PM.cream, 2], [[[-0.04, 0.62], [-0.04, 0], [0.24, 0], [0.24, 0.18], [0.15, 0.18], [0.15, 0.08], [0.04, 0.08], [0.04, 0.62]], KG.black, 0]],
  // An ice cream.
  (m) => [[[[0, 0], [0.22, 0.5], [-0.22, 0.5]], PM.mustard, 1], [pmRound(-0.14, 0.58, 0.19), m, 0], [pmRound(0.14, 0.58, 0.19), PM.cream, 2], [pmRound(0, 0.8, 0.18), KG.pink, 3]],
];
const pmTabFront: PmDraw = (c, F, f, r) => {
  const b = c.b, h = f.top < 5 ? 2.4 : Math.min(4.7, f.top * 0.5), dw = Math.min(1.3, f.w * 0.3), dh = Math.min(2.15, h - 0.45), us = f.corner || (r() < 0.5 ? -1 : 1);
  kgCut(b, kgAt(F, -0.05), F.U, KG_UP, pmRect(r, -f.w / 2, 0.002, f.w / 2, h, 0), 0.1, f.wall);
  const base = Math.min(h - 0.2, 2.5);
  pmStripes(b, F, f.w - 0.02, base - 0.01, f.wall);
  pmGlue(b, F, pmRect(r, -f.w / 2 - 0.04, base - 0.12, f.w / 2 + 0.04, base + 0.2), KG_STEP, f.trim);
  if (h > 3.6) for (const s of f.w > 6 ? [-1, 0, 1] : [-1, 1]) pmPrint(b, F, r, s * f.w * (f.w > 6 ? 0.32 : 0.25), (base + 0.2 + h) / 2, 1.05, Math.min(1.3, h - base - 0.5), PM_T_WIN, KG.sky);
  const door = pmDoor(b, F, r, dw, dh, f.wall), ut = us * (dw / 2 + 0.55);
  pmTab(b, F, r, ut, h);
  // (The sign stands on the front's top edge on its strip. On a corner it stands away from the corner, so that the two
  // fronts' signs lie down side by side.)
  const k = pmOther(PM_SIGNS.length, f.skip, r), sh = Math.min(3.2, f.top - h - 0.25, (f.w - 0.2) / 1.08), cu = f.corner ? -f.corner * 1.75 : 0, o = pmAt(F, cu, h + 0.12, -0.12), axis = pmAxis(F.U);
  c.flap({ x: o[0], y: o[1], z: o[2], axis, fold: ppFlapAngle(axis, [0, 1, 0], [-F.N[0], 0, -F.N[2]]), kind: PP_WITH });
  const col = PM_WALLS.concat(PM.red)[(PM_WALLS.indexOf(f.wall) + 1 + Math.floor(r() * PM_WALLS.length)) % (PM_WALLS.length + 1)];
  kgCut(b, [o[0] - F.N[0] * 0.07, o[1], o[2] - F.N[2] * 0.07], F.U, KG_UP, pmRect(r, -0.16, -0.1, 0.16, sh * 0.5, 0), 0.05, PM.cream);
  for (const [pts, pc, l] of PM_SIGNS[k](col)) kgCut(b, [o[0] + F.N[0] * l * 0.05, o[1], o[2] + F.N[2] * l * 0.05], F.U, KG_UP, pts.map(([u, v]) => [u * sh, v * sh]), l ? 0.05 : 0.08, pc);
  c.flap(null);
  return { door, h: h - 0.02, gap: 0.02, shows: k };
};

const pmWheelFront: PmDraw = (c, F, f, r) => {
  const b = c.b, dw = Math.min(1.3, f.w * 0.3), dh = f.top > 5 ? 2.15 : KG_DOOR_H + 0.05, n = 14;
  // (The hole's ring stands just over the door, `ro` out to its outer edge, and the wheel's axle is below the hole's
  // middle, so that the hole shows part of the wheel. The front's round top goes round the ring.)
  const ro = Math.min(2.6, (f.top - dh - 0.45) / 2, (f.w / 2 - 0.15) / 1.17), ri = ro * 0.78, vc = dh + 0.16 + ro, ra = Math.min(ro * 1.1 + 0.1, f.w / 2), va = vc - ro * 0.25, R = ro * 1.16;
  const arc = (a: number, u: number, v: number, k: number, m: number): KgP2 => [u + a * Math.cos(k * Math.PI / m), v + a * Math.sin(k * Math.PI / m)];
  const front: KgP2[] = [[-f.w / 2, 0.002], [f.w / 2, 0.002], [f.w / 2, vc], ...Array.from({ length: 9 }, (_, k) => arc(ra, 0, vc, k, 8)), [-f.w / 2, vc]];
  const hole = Array.from({ length: n }, (_, k) => arc(ri + 0.05, 0, vc, k * 2, n));
  pmHoled(b, F, front, hole, f.wall);
  const ring = pcfSheet(f.trim, F.o[0], 1, F.o[2]);
  for (let k = 0; k < n; k++) {
    const [p, q] = [k, k + 1].map((j) => [ri, ro].map((a) => { const [u, v] = arc(a, 0, vc, j * 2, n); return pmAt(F, u, v, 0.13); }));
    b.quad(p[0], p[1], q[1], q[0], ring, -1);
  }
  // The wheel: six coloured sectors, a star or a spot on each, and every other sector lit after dark.
  const o = pmAt(F, 0, va, -0.16), cols = [PM.red, KG.yellow, KG.blue, PM.coral, PM.cream, PM.teal], W: KgFace = { o, U: F.U, N: F.N }, k0 = Math.floor(r() * 6);
  c.flap({ x: o[0], y: o[1], z: o[2], axis: pmAxis(F.N), fold: 0, kind: PP_VOLVELLE, rate: r() < 0.5 ? 0.5 : -0.5 });
  for (let k = 0; k < 6; k++) {
    const col = cols[(k + k0) % 6], P = (j: number) => { const [u, v] = arc(R, 0, 0, j, 6); return pmAt(W, u, v, 0); };
    b.quad(pmAt(W, 0, 0, 0), P(2 * k), P(2 * k + 1), P(2 * k + 2), pcfSheet(col, k, 0, 0), k % 2 ? PM_T_GLOW : -1);
    const [u, v] = arc(R * 0.64, 0, 0, 2 * k + 1, 6), mark = col === PM.cream || col === KG.yellow ? PM.plum : KG.white;
    kgCut(b, pmAt(W, 0, 0, 0.03), F.U, KG_UP, k % 2 ? kgStar(u, v, R * 0.25, k) : pmRound(u, v, R * 0.17, 8), 0.02, mark, -1, false, true);
  }
  c.flap(null);
  const door = pmDoor(b, F, r, dw, dh, f.wall, f.trim), us = f.corner || (r() < 0.5 ? -1 : 1), ut = us * Math.min(dw / 2 + 0.55, f.w / 2 - 0.4);
  pmTab(b, F, r, ut, vc - Math.sqrt(Math.max(0, ro * ro - ut * ut)) + 0.05);
  if (f.w > 5.6) for (const s of f.corner ? [-f.corner] : [-us]) pmPrint(b, F, r, s * (dw / 2 + 1.0), 1.25, 1.2, 1.3, PM_T_WIN, KG.sky);
  return { door, h: vc, gap: 0.22, shows: 0 };
};
// A front card with a hole through it: its front face has the hole, and its back and rim, which only show over the
// roof, are whole.
function pmHoled(b: Batch, F: KgFace, pts: KgP2[], hole: KgP2[], wall: number) {
  if (BATCH.dry) return;
  const V = (p: KgP2) => new THREE.Vector2(p[0], p[1]), all = [...pts, ...hole], col = pcfSheet(wall, ...F.o), nN: KgV3 = [-F.N[0], 0, -F.N[2]];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(V), [hole.map(V)])) b.tri(...pmAt(F, all[i][0], all[i][1], 0), ...pmAt(F, all[j][0], all[j][1], 0), ...pmAt(F, all[k][0], all[k][1], 0), col, F.N);
  const m0 = b.mark(), edge = ppEdgeOf(col);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(V), [])) b.tri(...pmAt(F, pts[i][0], pts[i][1], -0.24), ...pmAt(F, pts[j][0], pts[j][1], -0.24), ...pmAt(F, pts[k][0], pts[k][1], -0.24), col, nN);
  // (Its cut edge: a strip round the outline from the front face back to the back one.)
  for (let i = 1; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; b.quad(pmAt(F, p[0], p[1], 0), pmAt(F, p[0], p[1], -0.24), pmAt(F, q[0], q[1], -0.24), pmAt(F, q[0], q[1], 0), edge, -1); }
  b.unshaded(m0);
}

// ---- The shops -------------------------------------------------------------------------------------

function pmShop(draw: PmDraw, out: number, c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine"): number[] {
  const b = c.b, w = x1 - x0 - 0.2, xm = (x0 + x1) / 2, own = mech === "spine", d0 = out - 0.3, bd = Math.min(depth - d0 - 0.15, own ? 9 : 4.6 + r() * 1.2);
  c.piece({ block: B, mech: [mech, mech] });
  const n0 = b.mark(), wall = kgPick(PM_WALLS, r), trim = kgPick([PM.cream, PM.cream, PM.mustard], r, wall); kgWalled(wall);
  const face: KgFace = { o: [xm, B.y0, F + e * d0], U: [-e, 0, 0], N: [0, 0, -e] };
  const k = draw(c, face, { w, top: tall, wall, trim, corner: 0, skip: -1 }, r), za = F + e * (d0 + k.gap), zb = F + e * (d0 + bd);
  pmBody(b, xm - w / 2 + 0.03, xm + w / 2 - 0.03, Math.min(za, zb), Math.max(za, zb), B.y0, k.h, wall, trim, r, [face.N]);
  kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth);
  return kgDoorPt(b, k.door[0], k.door[1], k.door[2], B.y0);
}
// (Each stands far enough back from its lot's front, `out`, for what stands out of its wall.)
export function ptFlapShop(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null { return pmShop(pmFlapFront, pmOut(1.75), c, B, x0, x1, F, depth, e, tall, r, mech); }
export function ptTabShop(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null { return pmShop(pmTabFront, 0.7, c, B, x0, x1, F, depth, e, tall, r, mech); }
export function ptWheelShop(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null { return pmShop(pmWheelFront, 0.7, c, B, x0, x1, F, depth, e, tall, r, mech); }

// The corner shops: a square box with one front on the street along x (which faces sz) and one on the street along z.
export function ptMoverCorner(kind: string, c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] {
  const b = c.b, out = kind === "f" ? pmOut(2.0) : 0.7, d0 = out - 0.3, a = Math.min(6.9, 7.8 - d0), draw = kind === "f" ? pmFlapFront : kind === "t" ? pmTabFront : pmWheelFront;
  c.piece({ block: B, mech: ["edge", "edge"] });
  const n0 = b.mark(), wall = kgPick(PM_WALLS, r), trim = kgPick([PM.cream, PM.cream, PM.mustard], r, wall), dm: PmDoor[] = [];
  const mid = d0 + a / 2, faces: KgFace[] = [{ o: [cx - sx * mid, B.y0, cz - sz * d0], U: [sz, 0, 0], N: [0, 0, sz] }, { o: [cx - sx * d0, B.y0, cz - sz * mid], U: [0, 0, -sx], N: [sx, 0, 0] }];
  let h = 0, gap = 0, skip = -1;
  faces.forEach((F, i) => { const k = draw(c, F, { w: a, top: Math.min(tall, 9.2), wall, trim, corner: i ? -sx * sz : sx * sz, skip }, r); dm.push(k.door); h = k.h; gap = k.gap; skip = k.shows; });
  const xs = [cx - sx * (d0 + gap), cx - sx * (d0 + a - 0.03)], zs = [cz - sz * (d0 + gap), cz - sz * (d0 + a - 0.03)];
  pmBody(b, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), B.y0, h, wall, trim, r, faces.map((F) => F.N));
  kgFit(b, n0, cx + sx * 0.3, cx - sx * 7.95, cz + sz * 0.3, cz - sz * 7.95);
  return dm.map(([m0, m1, d]) => kgDoorPt(b, m0, m1, d, B.y0));
}

// ---- The fan theatre --------------------------------------------------------------------------------

// The fan: its blades on one side of the upright, each from angle a0 to a1 off the upright (radians) and as long as
// `R`; its opening's radius; the stage's half-width and height; and the tower's half-width and height.
// (The blades by the ground end short of the next side's fan.)
const PM_BLADES = [{ a0: 0, a1: 0.22, R: 8.6 }, { a0: 0.22, a1: 0.67, R: 7.7 }, { a0: 0.67, a1: 1.12, R: 5.5 }, { a0: 1.12, a1: Math.PI / 2, R: 5.0 }];
const PM_OPENING = 2.7, PM_STAGE = 5.05, PM_STAGE_H = 3.2, PM_TOWER = 3.1, PM_TOWER_H = 7.0;
export function ptFanTheatre(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, Y = B.y0;
  c.piece({ block: B, mech: ["spine", "spine"] });
  const [stage, ca, cb, roof] = [[PM.plum, PM.coral, PM.cream, PM.teal], [PM.teal, KG.yellow, PM.coral, PM.plum], [KG.blue, PM.red, KG.yellow, PM.plum]][Math.floor(r() * 3)], sea = r() < 0.5, side = r() < 0.5 ? -1 : 1;
  const G = 0.002, H = PM_STAGE_H, slit = 0.037;   // (`slit`: a blade's cut edge reaches this far past its face.)
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const N: KgV3 = [nx, 0, nz], U: KgV3 = [nz, 0, -nx], face = (a: number, y: number): KgFace => ({ o: [B.x + nx * a, Y + y, B.z + nz * a], U, N });
    const F = face(PM_STAGE, 0), T = face(PM_TOWER, H), S = PM_STAGE;
    // The stage's walls and floor and the tower's walls and roof, each in two halves.
    for (const s of [-1, 1]) {
      const wallH = (f: KgFace, a: number, v0: number, v1: number, col: number, tile = -1) => { const [ua, ub] = s < 0 ? [-a, -G] : [G, a]; b.quad(pmAt(f, ua, v0, 0), pmAt(f, ub, v0, 0), pmAt(f, ub, v1, 0), pmAt(f, ua, v1, 0), col, tile); };
      wallH(F, S, G, H, stage);
      // (The tower behind the opening is the stage's sky, which lights up after dark behind the scenery.)
      wallH(T, PM_TOWER, G, PM_OPENING, PM.navy, PM_T_GLOW); wallH(T, PM_TOWER, PM_OPENING, PM_TOWER_H - H, PM.navy);
      const a = pmAt(F, s * S, H, 0), m = pmAt(F, s * G, H, 0), t = pmAt(T, s * G, 0, 0), ta = pmAt(T, s * PM_TOWER, 0, 0);
      b.tri(...a, ...m, ...t, PM.mustard); b.tri(...a, ...t, ...ta, PM.mustard);
      b.tri(...pmAt(T, s * (PM_TOWER + 0.25), PM_TOWER_H - H, 0.25), ...pmAt(T, s * G, PM_TOWER_H - H, 0.25), B.x + (U[0] * s + nx) * G, Y + PM_TOWER_H + 4.6, B.z + (U[2] * s + nz) * G, pcfSheet(roof, nx, s, nz), [nx, 0.7, nz]);
    }
    { const [px, , pz] = kgAt(F, 0.012); ppQPrint(b, B, px, Y + H / 2, pz, 2 * S - 0.02, H - 0.02, nx, nz, PPT_STRIPES, stage, 4, 1); }
    kgCutQ(b, B, kgAt(F, KG_STEP), U, pmRect(r, -S - 0.05, H - 0.42, S + 0.05, H + 0.02), 0.05, PM.cream, true);
    { const [px, , pz] = kgAt(F, KG_STEP * 1.6); ppQPrint(b, B, px, Y + 1.12, pz, 1.9, 2.2, nx, nz, PM_T_DOOR, PM.navy); }
    pmTab(b, F, r, side * 1.6, H - 0.4);
    // The scenery, front faces alone: the sun or the moon on the tower, a middle layer, and a low one at the front.
    kgCut(b, kgAt(T, 0.05), U, KG_UP, pmRound(-side * 1.1, 2.0, 0.6, 10), 0.05, KG.yellow, -1, false, true);
    const layer = (a: number, pts: KgP2[], col: number) => kgCutQ(b, B, face(a, H).o, U, pts, 0.06, col, true);
    if (sea) {
      layer(3.7, [[side * 0.15, 0.5], [side * 1.7, 0.5], [side * 2.0, 1.0], [side * 0.05, 1.0]], PM.red);
      layer(3.75, [[side * 0.95, 1.0], [side * 0.95, 2.4], [side * 0.15, 1.1]], KG.white);
      layer(4.05, pmWaves(3.6, 0.9, 7), PM.teal); layer(4.55, pmWaves(4.0, 0.5, 8), KG.sky);
    } else {
      layer(3.7, [[-3.2, 0], [3.2, 0], [3.0, 0.8], [1.5, 1.5], [0, 0.9], [-1.4, 1.6], [-3.0, 0.7]], KG.green);
      for (const u of [side * 0.85, side * 1.9]) layer(4.1, [[u - 0.55, 0], [u + 0.55, 0], [u, 1.9]], PM.teal);
      layer(4.55, pmWaves(4.0, 0.55, 5), KG.lime);
    }
    // The fan. Each blade is a layer of its own, the upright pair in front.
    const foot = kgAt(face(PM_STAGE, H), 0), axis = pmAxis(N);
    PM_BLADES.forEach((bl, k) => { for (const s of [-1, 1]) {
      const P = (a: number, R: number): KgP2 => [s * (slit * Math.cos(bl.a0) + R * Math.sin(a)), R * Math.cos(a) - slit * Math.sin(bl.a0)], o = kgAt(face(PM_STAGE, H), 0.24 - k * 0.055), am = (bl.a0 + bl.a1) / 2;
      const D = (a: number): KgV3 => [U[0] * s * Math.sin(a), Math.cos(a), U[2] * s * Math.sin(a)];
      c.flap(k ? { x: foot[0], y: foot[1], z: foot[2], axis, fold: ppFlapAngle(axis, D(bl.a0), [0, 1, 0]), kind: PP_WITH } : null);
      kgCut(b, o, U, KG_UP, [P(bl.a0, PM_OPENING), P(bl.a0, bl.R), P(am, bl.R * (k ? 1.05 : 1.02)), P(bl.a1, bl.R), P(bl.a1, PM_OPENING)], 0.05, k % 2 ? cb : ca);
    } });
    c.flap(null);
  }
}
// A strip a either side of the middle and h tall, its top cut in n waves, with a point on the middle line.
function pmWaves(a: number, h: number, n: number): KgP2[] {
  const pts: KgP2[] = [[-a, 0], [a, 0]];
  for (let i = 2 * n; i >= 0; i--) pts.push([-a + i * a / n, i % 2 ? h : h * 0.62]);
  return pts;
}
