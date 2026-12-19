// The pop-up city's box works (facilities.ts boxWorks), the town's landmark, on one grid block, as
// a six-year-old would cut out a factory (popup-collage.ts). The truck backs into a dock at the
// front of the block, and the rest of the works stands round it:
//   the dock is a blue paper warehouse, a box with a big door of its own colour at every bay and
//   the works' name board on its roof, behind the platform;
//   behind the warehouse the hall is a panel of its own, the largest in town, which opens as the truck comes:
//   the factory stands in its middle, a big red square with a blue saw-tooth roof, rows of window
//   squares, a huge door and a striped chimney puffing cotton wool, and paper box sheds with
//   saw-tooth roofs of their own stand along the panel's front and back;
//   beside the yard the box line runs in the open, left to right as seen from the street: a reel of
//   board turns, a cutter rises and falls and cuts a blank from the web, creasing wheels score it,
//   four arms fold it up into a box under a plunger, and the box rides a belt and falls off its end,
//   folding its sides in flat as it falls, onto a stack of flat boxes on a pallet; stacks
//   of boxes and flat-packed bundles stand along the pavement. Its machines are paper of the
//   child's colours on lolly-stick pallets; the boxes are brown paper.
// Positions are in the site's frame (facilities.ts: `a` along the frontage, `n` in from the
// pavement's back, y up). The chunk draws the dock (boxWorksDock) and the hall's cards
// (buildBoxWorksStatic), and BoxWorksFx the box line, still and moving parts alike, in the world.
// The box line keeps to a >= 32.8, clear of the truck's yard and its swing in, and to n < 14, clear
// of the hall's panel, which never reaches outside its own ground as it folds.
import * as THREE from "three@0.187.0";
import { Batch, materialSpeck } from "../geom.ts";
import type { Quad } from "../geom.ts";
import type { CityPlan } from "../cityplan.ts";
import { DOCK_PLATFORM, dockDoorW, dockSign, dockStair, dockUsedBays, worksAnchor } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { ppCard, ppQBox, ppQPrint, PP_EDGE_WHITE } from "./popup-kit.ts";
import { PP_K, PP_PAGE } from "./popup-buildings-town.ts";
import { kgBox, kgCut, kgCutQ, kgDoor, kgGrass, kgPuff, kgRect, kgSlope, kgWindow, KG_STEP, KG_T, KG_T_DOOR, KG_TG, KG_UP } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";
import type { KgFace, KgV3 } from "./popup-collage.ts";
import { applyCraftPaper, PCF_STICK } from "./popup-craft.ts";
import { mulberry32 } from "../rng.ts";

// Where the works' pop-up cards go: the chunk's cards, a slot for a panel of its own (its middle and
// half sizes, in the tile's coordinates as the cards are), and a point of the site's frame (a, n)
// in the tile's coordinates. (P, the batches' points, are in the frame the batches are drawn in,
// which the chunk moves into place afterwards; the cards are not moved.)
export interface BoxWorksCards { cards: PpCards; slot: (x: number, z: number, hx: number, hz: number) => number; at: (a: number, n: number) => [number, number] }

// The works' layout in the site's frame. The hall's panel spans the block's width from just behind
// the dock wall to the block's back. The box line runs along a at n = line.n, its stations at the
// a given for each.
export const BOX_WORKS = {
  y0: 0.13,                                   // the block's raised base (grid.ts LOT_TOP)
  warehouse: 5.0,                             // metres: the warehouse runs this deep behind its dock wall
  panel: { a0: 9.4, a1: 50.6, back: 41.7, gap: 0.3 },   // (gap: behind the warehouse)
  factory: { a: 6.0, d: 2.3, h: 7.4, teeth: 4, tooth: 2.4, chimney: { u: 3.6, v: 1.0, w: 1.3, h: 3.4 } },   // (half-widths along u and v; heights; teeth must be even, bxwFactory)
  line: { n: 8.5, table: 1.18, reel: 48.9, reelR: 1.25, cutter: 45.3, crease: 43.0, folder: 40.4, belt: [39.6, 35.2] as const, pallet: 34.3 },
  box: { w: 1.0, d: 1.2, h: 0.6 },            // a box: along a, along n, its sides' height
  period: 2.0,                                // seconds between blanks
};
const BXW = BOX_WORKS;
// The works' colours, the child's paper (popup-collage.ts KG): brown paper board and its shaded
// inside, cream paper for the yard and the platform, the machines yellow and red on blue legs.
const BXW_KRAFT = 0xc9955c, BXW_KRAFT_IN = 0x7a5636, BXW_STONE = 0xf3e7cc;
const BXW_OX = KG.red, BXW_MUSTARD = KG.yellow, BXW_NAVY = KG.blue, BXW_CHAR = KG.black, BXW_WOOD = PCF_STICK;
const BXW_INK = KG.black;
// The dock's doors, one colour after another along its bays, and its wall: the child's paper (KG),
// flat lit as the cards are (longday.ts gives the street's solid batch the paper light).
const BXW_DOORS = [KG.yellow, KG.red, KG.green, KG.orange, KG.pink], BXW_DOCK_WALL = KG.blue;

// ---- The hall: a panel of its own ----------------------------------------------------------------

// The works' hall on the dock site of side `side` (P(a, n): a point in the site's frame, a along
// the frontage, n in from the block's edge), behind the platform; its roof's height.
//
// The hall is a panel from just behind the warehouse to the block's back, the block's width
// across, that opens and folds as a block does (popup-blocks.ts), along either of its middle lines.
// Its pieces are drawn in the panel's own frame, u = a less the middle's and v = n less the
// middle's, centred on the panel's middle in the tile, then turned to the site's frame. The factory
// is a spine piece under both lines, within the reach of the panel's half under each (its height
// plus distance from the line). Each shed is an edge piece whose inner faces stand PP_K times its
// height from both middle lines. The sheds leave a band either side of each line as wide as the
// factory folds out in under the other line.
export function buildBoxWorksStatic(s: Batch, g: Batch, side: number, L: DockLayout, P: (a: number, n: number) => [number, number], pp: BoxWorksCards, rnd: () => number): number {
  void s; void g; void side; void P; void rnd;
  const c = pp.cards, b = c.b, T = PP_PAGE, Q = BXW.panel, n0 = L.wall + BXW.warehouse + Q.gap;
  const am = (Q.a0 + Q.a1) / 2, nm = (n0 + Q.back) / 2, hu = (Q.a1 - Q.a0) / 2, hv = (Q.back - n0) / 2;
  // (The panel in the tile: the site's frame is turned by whole quarter turns, never mirrored.)
  const [xa, za] = pp.at(Q.a0, n0), [xb, zb] = pp.at(Q.a1, Q.back), [ox, oz] = pp.at(am, nm), [ux, uz] = pp.at(am + 1, nm);
  const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb), hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  const B: PpBlockRef = { x: ox, z: oz, y0: T.top, slot: pp.slot(ox, oz, hx, hz) };
  // The panel's quarters, as ppBlock draws a block's, the yard's cream paper glued on the card.
  const gq = 0.001;
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) {
    const cx = B.x + qx * (hx + gq) / 2, cz = B.z + qz * (hz + gq) / 2, wq = hx - gq, dq = hz - gq;
    c.piece({ block: B, mech: ["flat", "flat"] });
    b.box(cx, T.top - T.block - T.under / 2, cz, wq, T.under, dq, T.back);
    b.box(cx, T.top - 0.02 - (T.block - 0.02) / 2, cz, wq, T.block - 0.02, dq, T.paper);
    // (The yard's paper lies 4 mm under the panel's top, so a piece folded flat lies just above it.)
    b.box(cx, T.top - 0.014, cz, wq - 0.3, 0.02, dq - 0.3, BXW_STONE);
  }
  // The pieces, in the panel's frame unturned (u along +x, v along +z), then turned about its middle.
  const m = c.mark();
  const r = mulberry32(0xb0c5);
  bxwFactory(c, B, r);
  // (A shed's height: its inner faces stand PP_K times it from both lines.)
  const tall = (uIn: number, vIn: number) => Math.min(uIn, vIn) / PP_K;
  const vf = hv - 0.08;
  for (const e of [-1, 1] as const) {
    // The front row (e -1, towards the dock) and the back row (e 1, towards the back street): a tall
    // shed at each end, and a low one inside the east one; the back row's west end has its low
    // shed too. (The dock wall hides the west end of the front's low shed: it has none.)
    // (deep is how far a shed reaches in from its front: its box, BXW_SHED_D deep, and a margin.)
    const deep = BXW_SHED_D + 0.6, uLow = 7.6, uTall = 12.2;
    for (const sgn of [-1, 1] as const) {
      bxwShed(c, B, sgn, uTall, hu - 0.3, e * vf, -e as 1 | -1, tall(uTall, vf - deep), true, r);
      if (sgn > 0 || e > 0) bxwShed(c, B, sgn, uLow, uTall - 0.4, e * vf, -e as 1 | -1, tall(uLow, vf - deep), false, r);
    }
  }
  c.turn(m, B.x, B.z, Math.atan2(-(uz - oz), ux - ox));
  return 9.5;
}

// A saw-tooth roof's outline, in a card's (u, v): from u0 to u1 along its foot at v0, `n` teeth
// `R` tall, each a slope and a straight drop as a child cuts it, the slopes rising towards +u, or
// towards -u if `flip`. (The card's foot runs 0.2 m down behind what it stands on.)
function bxwTeeth(u0: number, u1: number, v0: number, n: number, R: number, flip = false): number[][] {
  const tw = (u1 - u0) / n, pts: number[][] = [[u0, v0 - 0.2], [u1, v0 - 0.2]];
  if (flip) pts.push([u1, v0]);
  for (let k = n - 1; k >= 0; k--) {
    const a = u0 + k * tw, e = a + tw;
    if (flip) { pts.push([a, v0 + R]); if (k > 0) pts.push([a, v0]); }
    else pts.push([e, v0 + R], [a, v0]);
  }
  return pts;
}

// The factory at the panel's middle: one spine piece. A big red square box, split at the middle
// lines, with a blue saw-tooth roof: the teeth's outline cut on its front (towards the dock) and
// back walls, and for each tooth a sloping sheet and an upright strip of glass at its high end. On
// its front and back each are two rows of window squares, a huge door to two-thirds of its height
// and grass along its foot; and a striped chimney on its roof, puffing cotton wool. Everything keeps to one
// side of each middle line or is split there. Under the line along u, the roof's teeth reach
// 0.85 m and the chimney 1.25 m past the panel's half (11.2 m), since the warehouse took the
// panel's front. They are left so on purpose: the viewer's popupworks route=side shots show nothing past the
// panel's edge as it folds, and the folded panel hides its pieces.
function bxwFactory(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, F = BXW.factory, X = B.x, Z = B.z, Y = B.y0, A = F.a, D = F.d, H = F.h;
  c.piece({ block: B, mech: ["spine", "spine"] });
  ppQBox(b, B, X, Y + H / 2, Z, 2 * A, H, 2 * D, KG.red);
  ppQBox(b, B, X, Y + H + 0.03, Z, 2 * A - 0.1, 0.06, 2 * D - 0.1, KG.blue);   // (the flat roof's paper)
  for (const nz of [-1, 1]) {
    // (The face's frame: U along it as seen from outside, at(d) on its foot's middle d proud of it.)
    const U: KgV3 = [nz, 0, 0], at = (d: number): KgV3 => [X, Y, Z + nz * (D + d)], F0: KgFace = { o: at(0), U, N: [0, 0, nz] };
    kgCutQ(b, B, at(0.04), U, bxwTeeth(-A - 0.2, A + 0.2, H - 0.05, F.teeth, F.tooth, nz > 0), KG_T, KG.blue, false, true);
    // The huge door, split at the middle line, its crayon outline and knob printed.
    const dw = 3.6, dh = H * 0.62;
    kgCutQ(b, B, at(KG_STEP), U, kgRect(r, 0, dh / 2 + 0.02, dw, dh, 0.05), KG_TG, KG.yellow, false, true);
    { const [px, , pz] = at(KG_STEP + KG_TG / 2); ppQPrint(b, B, px, Y + dh / 2 + 0.02, pz, dw * 0.94, dh * 0.97, 0, nz, KG_T_DOOR, KG.yellow); }
    // Window squares either side of the door, two rows of two.
    for (const s of [-1, 1]) for (const [cu, cv] of [[2.7, 2.0], [4.6, 2.0], [2.7, 4.9], [4.6, 4.9]]) kgWindow(b, F0, r, s * cu, cv, 1.3, KG.red);
    kgCutQ(b, B, at(KG_STEP * 2.4), U, bxwGrass(r, 2 * A), KG_TG, KG.grass, true);   // (its front face alone, as kgGrass cuts it)
  }
  // (The teeth rise towards -x on both walls, so a tooth's high end is its -x end. F.teeth is even,
  // so the teeth's ends fall on x = X and no sheet crosses that line; each is split at z = Z.)
  const tw = (2 * A + 0.4) / F.teeth;
  for (let i = 0; i < F.teeth; i++) {
    const hi = X - A - 0.2 + i * tw, lo = hi + tw;
    for (const [z0, z1] of [[Z - D + 0.05, Z], [Z, Z + D - 0.05]]) kgSlope(b, [[lo, Y + H - 0.02, z0], [hi, Y + H - 0.1 + F.tooth, z0], [hi, Y + H - 0.1 + F.tooth, z1], [lo, Y + H - 0.02, z1]], 0.09, KG.blue);
    // (The glass stands just on the tooth's own side of its high end, clear of the line at x = X.)
    kgCutQ(b, B, [hi + 0.04, Y + H, Z], [0, 0, 1], kgRect(r, 0, (F.tooth - 0.15) / 2, 2 * D - 0.3, F.tooth - 0.15, 0.03), 0.06, KG.sky);
  }
  // The chimney: a tall box on the roof in one quarter, two white paper stripes round it, and three
  // cotton-wool puffs drifting up from it.
  const C = F.chimney, cx = X + C.u, cz = Z + C.v, top = H + C.h;
  ppQBox(b, B, cx, Y + (H + top) / 2, cz, C.w, top - H, C.w, KG.orange);
  for (const y of [top - 0.6, top - 1.6]) ppQBox(b, B, cx, Y + y, cz, C.w + 0.06, 0.36, C.w + 0.06, KG.white);
  kgPuff(b, cx + 0.3, Y + top + 0.55, cz, 0.6, r);
  kgPuff(b, cx + 1.5, Y + top + 1.0, cz + 0.05, 0.45, r);
}
// Zigzag grass w across along a card's foot, as popup-collage.ts kgGrass cuts it.
function bxwGrass(r: () => number, w: number): number[][] {
  const n = Math.round(w / 0.45), tw = w / n, pts: number[][] = [[-w / 2, 0], [w / 2, 0]];
  for (let i = n; i >= 0; i--) { pts.push([-w / 2 + i * tw, 0.33]); if (i > 0) pts.push([-w / 2 + (i - 0.5) * tw, 0.55 + 0.1 * r()]); }
  return pts;
}

// A shed of the hall's rows on panel B, as a child folds one: an edge piece on side sgn of the
// middle (-1 west, 1 east), from uIn to uOut out from the middle line across u, its front at v = vf
// facing -e (e: the way into the panel from its front), no taller than `tall`. It is a paper box
// BXW_SHED_D deep with a lid, and on the lid a saw-tooth roof: the teeth's outline cut on its front
// and back walls, and for each tooth a sloping sheet rising outward from the middle and an upright
// strip of glass at its high end. A tall one has a huge door and windows over it on its front, a
// low one a row of windows; each has a window on its outer end.
const BXW_SHED_D = 2.6;
function bxwShed(c: PpCards, B: PpBlockRef, sgn: 1 | -1, uIn: number, uOut: number, vf: number, e: 1 | -1, tall: number, big: boolean, r: () => number) {
  const b = c.b, y0 = B.y0, w = uOut - uIn, xm = B.x + sgn * (uIn + uOut) / 2, D = BXW_SHED_D, d0 = 0.28;
  c.piece({ block: B, mech: ["edge", "edge"] });
  // (The street faces -e; on its front, u runs along -e x: x = xm - e u, and d runs back from the
  // panel's edge, z = B.z + vf + e d. Outward is -e sgn in u.)
  const at = (u: number, y: number, d: number): KgV3 => [xm - e * u, y0 + y, B.z + vf + e * d];
  const U: KgV3 = [-e, 0, 0], R = Math.min(2.2, Math.max(1.2, tall * 0.24)), Hw = tall - R - 0.1, out = -e * sgn, w2 = (w - 0.3) / 2;
  const wall = big ? KG.yellow : KG.sky, roof = big ? KG.purple : KG.red;
  const q = [[-w2, d0], [w2, d0], [w2, d0 + D], [-w2, d0 + D]].map(([u, d]): [number, number] => { const p = at(u, 0, d); return [p[0], p[2]]; });
  const k = kgBox(b, y0, q, [Hw, Hw, Hw, Hw], wall, r, null), fr = k.faces[0];
  // The saw-tooth roof has its outline on the front and back walls, then each tooth's slope and glass.
  const n = Math.max(2, Math.round(w / 2.7)), u0 = -w2 + 0.05, u1 = w2 - 0.05, tw = (u1 - u0) / n;
  for (const d of [d0 + KG_T / 2 - 0.02, d0 + D - KG_T / 2 + 0.02]) kgCut(b, at(0, 0, d), U, KG_UP, bxwTeeth(u0, u1, Hw - 0.05, n, R, out < 0), KG_T, roof);
  for (let i = 0; i < n; i++) {
    const a = u0 + i * tw, z = a + tw, [lo, hi] = out < 0 ? [z, a] : [a, z];
    kgSlope(b, [at(lo, Hw, d0 + 0.05), at(hi, Hw + R - 0.05, d0 + 0.05), at(hi, Hw + R - 0.05, d0 + D - 0.05), at(lo, Hw, d0 + D - 0.05)], 0.09, roof);
    kgCut(b, at(hi - out * 0.04, Hw, d0 + D / 2), [0, 0, e], KG_UP, kgRect(r, 0, (R - 0.1) / 2, D - 0.3, R - 0.1, 0.03), 0.06, KG.sky);
  }
  let door: [number, number] | null = null;
  if (big) {
    const dw = Math.min(3.2, w * 0.38), dh = Math.min(Hw * 0.62, 4.2), du = out * (w * 0.12);
    door = [du, dw];
    kgDoor(b, fr, r, du, dw, dh, wall, KG.blue);
    for (const s of [-1, 1]) if (Hw > dh + 1.6) kgWindow(b, fr, r, du + s * dw * 0.4, dh + 0.9, 1.05, wall);
    kgWindow(b, fr, r, du - out * (dw / 2 + 1.1), Math.min(dh * 0.6, Hw - 1.2), 1.05, wall);
  } else {
    const m = Math.max(1, Math.floor((w - 0.6) / 1.7));
    for (let i = 0; i < m; i++) kgWindow(b, fr, r, -w / 2 + 0.3 + (w - 0.6) * (i + 0.5) / m, Math.min(Hw * 0.55, 2.2), 1.0, wall);
  }
  kgGrass(b, fr, r, 0, w - 0.2, 0.55, door);
  // (The outer end is the side wall whose outward normal points outward along u.)
  for (const j of [1, 3]) {
    const S = k.faces[j];
    if ((S.N[0] * -e) * out <= 0) continue;
    kgWindow(b, S, r, 0, Math.min(Hw * 0.55, 2.2), 1.0, wall);
    kgGrass(b, S, r, 0, k.len[j], 0.5);
  }
}

// ---- The dock ------------------------------------------------------------------------------------

// The works' dock: platform, doors and lamps (lamp heads pushed to `lamps`), and its name board.
// The platform is cream paper with a white cut edge, bumpers at each bay; behind it the warehouse is
// a blue paper box BXW.warehouse deep, its roof a red sheet on a white edge. Its dock wall stands
// where a dock's does (facilities.ts L.wall), so the door the truck uses opens over it as any
// dock's does (dockfx.ts DockFx). The wall has a big door at every bay, each its own colour ringed
// in fat black crayon with a round knob, a lamp over each, and the works' name board stands on two
// lolly sticks on the roof over its middle. Each used bay has its steps.
export function boxWorksDock(s: Batch, g: Batch, side: number, L: DockLayout, P: (a: number, n: number) => [number, number], doorH: number, lamps: number[], quads: Quad[], uv: unknown) {
  void g; void side;
  // (W lies 0.25 m behind the dock wall, and the wall's pieces are placed from it.)
  const Pf = DOCK_PLATFORM, E = L.edge, W = L.wall + 0.25, D = BXW.warehouse, dw = dockDoorW(L), Hd = Pf + doorH + 0.6;
  const span = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, col: number) => {
    const [xa, za] = P(a0, n0), [xb, zb] = P(a1, n1);
    s.span(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), col);
  };
  span(L.a0, L.a1, 0, Pf, E, L.wall, BXW_STONE);
  // (Its white lip stands 1 cm proud at either end, out of the plane of the platform's ends.)
  span(L.a0 - 0.01, L.a1 + 0.01, Pf - 0.2, Pf + 0.01, E - 0.02, E + 0.2, PP_EDGE_WHITE);
  // The warehouse stands behind the platform, with a white edge round its red roof.
  span(L.a0 - 0.3, L.a1 + 0.3, 0, Hd, W - 0.25, L.wall + D, BXW_DOCK_WALL);
  span(L.a0 - 0.32, L.a1 + 0.32, Hd - 0.02, Hd + 0.2, W - 0.27, L.wall + D + 0.02, PP_EDGE_WHITE);
  span(L.a0 - 0.2, L.a1 + 0.2, Hd + 0.2, Hd + 0.23, W - 0.15, L.wall + D - 0.1, BXW_OX);
  L.bays.forEach((bay, i) => {
    span(bay - dw - 0.16, bay + dw + 0.16, Pf, Pf + doorH + 0.16, W - 0.3, W - 0.24, BXW_INK);
    span(bay - dw, bay + dw, Pf, Pf + doorH, W - 0.34, W - 0.3, BXW_DOORS[i % BXW_DOORS.length]);
    span(bay + dw * 0.6 - 0.14, bay + dw * 0.6 + 0.14, Pf + doorH * 0.45, Pf + doorH * 0.45 + 0.28, W - 0.37, W - 0.34, BXW_INK);
    for (const k of [-1.0, 1.0]) span(bay + k - 0.14, bay + k + 0.14, 0.6, 1.1, E - 0.14, E + 0.01, BXW_CHAR);
    // (A lamp over the door: its head dark, its lit face tagged to glow after dark.)
    span(bay - 0.3, bay + 0.3, Pf + doorH + 0.32, Pf + doorH + 0.5, W - 0.6, W - 0.3, BXW_CHAR);
    const ax = s.aux.clone(); s.aux.set(0, 0, -2); span(bay - 0.25, bay + 0.25, Pf + doorH + 0.29, Pf + doorH + 0.32, W - 0.57, W - 0.33, KG.yellow); s.aux.copy(ax);
    const [lx, lz] = P(bay, W - 0.45); lamps.push(lx, Pf + doorH + 0.2, lz);
  });
  // The steps for each used bay, one flight for two that share it.
  const flights = new Set<number>();
  for (const i of dockUsedBays(L)) { const a = L.bays[i]; flights.add(Math.round((a + dockStair(L, a)) * 10) / 10); }
  for (const aS of flights) for (let k = 0; k < 5; k++) span(aS - 0.55, aS + 0.55, 0, (k + 1) * Pf / 5, E - 2.6 + k * 0.52, E, BXW_STONE);
  // The name board: a red card with a white edge on two lolly sticks, its name from the sign atlas.
  const S = dockSign(L, "boxWorks"), amid = S.a, bwid = S.w + 0.5, bh = 1.3, by = S.y;
  for (const a of [amid - 3.6, amid + 3.6]) span(a - 0.14, a + 0.14, Hd, by, W - 0.2, W - 0.05, BXW_WOOD);
  span(amid - bwid / 2 - 0.12, amid + bwid / 2 + 0.12, by - bh / 2 - 0.12, by + bh / 2 + 0.12, W - 0.34, W - 0.22, PP_EDGE_WHITE);
  span(amid - bwid / 2, amid + bwid / 2, by - bh / 2, by + bh / 2, W - 0.38, W - 0.33, BXW_OX);
  if (uv) {
    const [x, z] = P(amid, S.n), [xo, zo] = P(amid, S.n - 1);
    quads.push({ x, z, y: by, w: S.w, h: S.h, rotY: Math.atan2(xo - x, zo - z), ...(uv as object) });
  }
}

// ---- The box line --------------------------------------------------------------------------------

// The box line beside the yard, in the world: its stands, tables and stacks, still, and its moving
// parts, posed by scene time from one angle (update). Everything is built in the site's frame (x =
// a, y up, z = n) inside one group, which the frame's map moves into the world.
//
// A blank's life, from the moment the cutter cuts it from the web: it rides flat to the folder over
// two periods, past the creasing wheels; at the folder the arms fold its four sides up over most of a
// period while the plunger presses its floor; then the box rides the belt to the pallet over three
// periods, and falls off its end onto the flat stack on the pallet, folding its sides in over its
// floor as it falls. It lies on top of the stack until the next one lands on it, and then the next
// one takes its place, a flat box just like it.
const BXW_FLAT = 2, BXW_FOLD = 1, BXW_RIDE = 3, BXW_DROP = 0.5, BXW_STAY = 1.0;
// The flat stack: BXW_STACK flat boxes on the pallet, each BXW_FLAT_H thick (the floor and the three
// layers of sides folded in over it), with the falling one landing on top. A folded side lies at
// its own height over the floor: the two sides along a meet in the middle on the first layer, and
// the two along n, which overlap in the middle, lie one over the other above them.
const BXW_STACK = 3, BXW_FLAT_H = 0.16, BXW_LAYER = [0.08, 0.12, 0.04, 0.04];
const BXW_LIFE = BXW_FLAT + BXW_FOLD + BXW_RIDE + BXW_DROP + BXW_STAY;
export class BoxWorksFx {
  private group = new THREE.Group();
  samples() { return [materialSpeck(this.mat)]; }
  private mat = (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); applyCraftPaper(m); return m; })();   // (the town's paper, by PCF.on: popup-craft.ts)
  private reel: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private blade: THREE.Object3D | null = null;
  private plunger: THREE.Object3D | null = null;
  private arms: THREE.Object3D[] = [];
  private items: { o: THREE.Object3D; sides: THREE.Object3D[] }[] = [];
  private ticks: THREE.Object3D[] = [];
  private cleats: THREE.Object3D[] = [];

  constructor(private readonly world: THREE.Object3D) { world.add(this.group); this.group.matrixAutoUpdate = false; }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse((c) => { if (c instanceof THREE.Mesh) c.geometry.dispose(); }); }
    this.reel = null; this.wheels = []; this.blade = null; this.plunger = null; this.arms = []; this.items = []; this.ticks = []; this.cleats = [];
    this.group.visible = false;
  }

  build(plan: CityPlan, _layout: (bx: number, bz: number) => DockLayout | null) {
    this.clear();
    if (plan.style.theme?.id !== "popup") return;
    const A = worksAnchor(plan); if (!A) return;
    const G = plan.graph;
    this.buildAt((a, n) => { const p = G.facePt(A.face, a + A.delta, n); return [p.x, p.z]; });
  }

  // buildAt builds the line in the frame P maps the site's (a, n) into (a tool scene builds it here
  // directly).
  buildAt(P: (a: number, n: number) => [number, number]) {
    this.clear();
    const [x0, z0] = P(0, 0), [x1, z1] = P(1, 0), [x2, z2] = P(0, 1);
    this.group.matrix.set(x1 - x0, 0, x2 - x0, x0, 0, 1, 0, 0, z1 - z0, 0, z2 - z0, z0, 0, 0, 0, 1);
    this.group.matrixWorldNeedsUpdate = true; this.group.visible = true;
    // A part: its geometry drawn about its pivot (site frame), set there, its parent the group or another part.
    const part = (make: (b: Batch) => void, px: number, py: number, pz: number, parent: THREE.Object3D = this.group) => {
      const b = new Batch(); make(b);
      const o = new THREE.Object3D(), m = b.build(this.mat);
      if (m) { m.geometry.translate(-px, -py, -pz); o.add(m); }
      o.position.set(px, py, pz); parent.add(o); return o;
    };
    const Ln = BXW.line, Y0 = BXW.y0, nL = Ln.n, T = Ln.table, X = BXW.box, webW = X.d + 2 * X.h;
    // The still parts, in one mesh.
    part((b) => {
      const leg = (a: number, n: number, h: number) => b.box(a, Y0 + h / 2, n, 0.16, h, 0.16, BXW_NAVY);
      // The tables under the web and the folder, mustard with white cut edges, on navy legs.
      for (const [a0, a1] of [[Ln.folder - 0.9, Ln.reel - 0.9]] as const) {
        ppCard(b, (a0 + a1) / 2, T - 0.08, nL, a1 - a0, 0.14, webW + 0.3, BXW_MUSTARD);
        for (let a = a0 + 0.3; a < a1; a += 2.4) for (const dn of [-1, 1]) leg(a, nL + dn * (webW / 2), T - 0.15 - Y0);
      }
      // The reel's A-frames.
      for (const dn of [-1, 1]) {
        const n = nL + dn * (webW / 2 + 0.35), ra = Ln.reel, ry = T + Ln.reelR + 0.03;
        for (const da of [-1, 1]) b.boxR(ra + da * 0.55, (Y0 + ry) / 2, n, 0.18, Math.hypot(ry - Y0, 1.1), 0.18, BXW_NAVY, 0, 0, -da * Math.atan2(1.1, ry - Y0));
        b.box(ra, ry, n, 0.36, 0.36, 0.22, BXW_MUSTARD);
      }
      // The cutter's and the folder's gantries: posts either side of the web and a beam over it.
      for (const a of [Ln.cutter, Ln.folder]) {
        for (const dn of [-1, 1]) b.box(a, Y0 + 1.6, nL + dn * (webW / 2 + 0.3), 0.24, 3.2, 0.24, BXW_NAVY);
        b.box(a, Y0 + 3.2, nL, 0.5, 0.4, webW + 0.9, BXW_MUSTARD);
      }
      // The creasing wheels' stand and shaft.
      for (const dn of [-1, 1]) b.box(Ln.crease, (Y0 + T + 0.5) / 2, nL + dn * (webW / 2 + 0.25), 0.22, T + 0.5 - Y0, 0.22, BXW_NAVY);
      b.cyl(Ln.crease, T + 0.47, nL, 0.07, webW + 0.6, BXW_CHAR, 6, Math.PI / 2);
      // The web from the reel to the cutter.
      b.box((Ln.cutter + Ln.reel) / 2, T + 0.015, nL, Ln.reel - Ln.cutter, 0.03, webW, BXW_KRAFT);
      // The belt: its bed, charcoal, between mustard rails, on legs.
      const [b0, b1] = Ln.belt;
      b.box((b0 + b1) / 2, T - 0.06, nL, b0 - b1, 0.12, X.d + 0.4, BXW_CHAR);
      for (const dn of [-1, 1]) ppCard(b, (b0 + b1) / 2, T + 0.02, nL + dn * (X.d / 2 + 0.28), b0 - b1 + 0.2, 0.3, 0.12, BXW_MUSTARD);
      for (let a = b1 + 0.3; a < b0; a += 1.4) for (const dn of [-1, 1]) leg(a, nL + dn * (X.d / 2 + 0.2), T - 0.12 - Y0);
      // The pallet at the belt's end, and its stack of flat boxes, every other one a lighter brown.
      bxwPallet(b, Ln.pallet, nL, Y0);
      for (let l = 0; l < BXW_STACK; l++) ppCard(b, Ln.pallet, Y0 + 0.15 + (l + 0.5) * BXW_FLAT_H, nL, X.w, BXW_FLAT_H - 0.01, X.d, l % 2 ? 0xd6a870 : BXW_KRAFT);
      // Stacks along the pavement: boxes on pallets, and flat-packed bundles strapped in ink.
      const stacks: [number, number, number][] = [[34.6, 2.6, 3], [37.4, 2.6, 2], [42.2, 2.8, 0], [45.2, 2.6, 3], [48.2, 2.8, 0]];
      for (const [a, n, k] of stacks) {
        if (k) { for (const da of [-0.55, 0.55]) for (const dn of [-0.65, 0.65]) { bxwPallet(b, a + da, n + dn, Y0, 1.0, 1.25); for (let l = 0; l < k - (da > 0 && dn > 0 ? 1 : 0); l++) bxwBox(b, a + da, Y0 + 0.15 + l * X.h, n + dn); } }
        else {
          bxwPallet(b, a, n, Y0, 1.3);
          for (let l = 0; l < 9; l++) ppCard(b, a, Y0 + 0.15 + 0.05 + l * 0.1, n, 2.2 - (l % 2) * 0.06, 0.09, 1.4, l % 3 === 1 ? 0xd6a870 : BXW_KRAFT);
          for (const da of [-0.6, 0.6]) b.box(a + da, Y0 + 0.15 + 0.47, n, 0.08, 0.95, 1.44, BXW_INK);
        }
      }
    }, 40, 0, nL);
    // The reel: a drum of board with white ends, turning about its axis along n.
    const ry = T + Ln.reelR + 0.03;
    this.reel = part((b) => {
      b.cyl(Ln.reel, ry, nL, Ln.reelR, webW, BXW_KRAFT, 16, Math.PI / 2);
      for (const dn of [-1, 1]) {
        b.cyl(Ln.reel, ry, nL + dn * (webW / 2 + 0.01), Ln.reelR + 0.02, 0.04, PP_EDGE_WHITE, 16, Math.PI / 2);
        b.cyl(Ln.reel, ry, nL + dn * (webW / 2 + 0.04), 0.35, 0.06, BXW_OX, 8, Math.PI / 2);
        b.box(Ln.reel + 0.6, ry, nL + dn * (webW / 2 + 0.04), 0.9, 0.16, 0.06, BXW_OX);
      }
    }, Ln.reel, ry, nL);
    // The cutter's head, a mustard block with a charcoal blade under it.
    this.blade = part((b) => {
      b.box(Ln.cutter, T + 0.5, nL, 0.5, 0.5, webW + 0.4, BXW_OX);
      b.box(Ln.cutter, T + 0.2, nL, 0.1, 0.12, webW + 0.2, BXW_CHAR);
      b.box(Ln.cutter, T + 1.5, nL, 0.14, 1.5, 0.14, BXW_CHAR);
    }, Ln.cutter, T, nL);
    // The creasing wheels, oxblood discs with white rims, one at each fold the blank's sides make.
    for (const dn of [-1, 1]) this.wheels.push(part((b) => {
      b.cyl(Ln.crease, T + 0.47, nL + dn * X.d / 2, 0.45, 0.14, BXW_OX, 12, Math.PI / 2);
      b.cyl(Ln.crease, T + 0.47, nL + dn * X.d / 2, 0.47, 0.08, PP_EDGE_WHITE, 12, Math.PI / 2);
      b.box(Ln.crease, T + 0.47 + 0.25, nL + dn * X.d / 2, 0.12, 0.4, 0.16, BXW_MUSTARD);
    }, Ln.crease, T + 0.47, nL + dn * X.d / 2));
    // The plunger, which presses the blank's floor as its sides go up.
    this.plunger = part((b) => {
      ppCard(b, Ln.folder, T + 0.15, nL, X.w - 0.2, 0.3, X.d - 0.2, BXW_OX);
      b.box(Ln.folder, T + 1.1, nL, 0.16, 1.7, 0.16, BXW_CHAR);
    }, Ln.folder, T, nL);
    // The folding arms: a paddle beside each side of the blank, hinged where the side folds.
    for (const [da, dn] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const ha = Ln.folder + da * X.w / 2, hn = nL + dn * X.d / 2;
      this.arms.push(part((b) => {
        const along = da === 0;   // (hinged along a)
        const w = along ? X.w - 0.1 : 0.12, d = along ? 0.12 : X.d - 0.1;
        b.box(ha + da * (X.h * 0.5 + 0.1), T - 0.04, hn + dn * (X.h * 0.5 + 0.1), along ? w : X.h, 0.06, along ? X.h : d, BXW_MUSTARD);
      }, ha, T, hn));
    }
    // The blanks and boxes: a pool, each a floor with four sides hinged at its edges.
    for (let i = 0; i < Math.ceil(BXW_LIFE) + 1; i++) {
      const o = part((b) => { ppCard(b, 0, 0.02, 0, X.w, 0.04, X.d, BXW_KRAFT); }, 0, 0, 0);
      const sides: THREE.Object3D[] = [];
      for (const [da, dn] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const ha = da * X.w / 2, hn = dn * X.d / 2, along = da === 0;
        sides.push(part((b) => {
          ppCard(b, ha + da * X.h / 2, 0.02, hn + dn * X.h / 2, along ? X.w : X.h, 0.04, along ? X.h : X.d, BXW_KRAFT);
          b.box(ha + da * 0.01, 0.045, hn + dn * 0.01, along ? X.w - 0.1 : 0.02, 0.01, along ? 0.02 : X.d - 0.1, BXW_KRAFT_IN);
        }, ha, 0.02, hn, o));
      }
      this.items.push({ o, sides });
    }
    // Ticks of ink along the web, and cleats across the belt, which run with them.
    for (let i = 0; i < 7; i++) this.ticks.push(part((b) => { for (const dn of [-0.38, 0.38]) b.box(0, T + 0.035, nL + dn * webW, 0.08, 0.01, 0.3, BXW_INK); }, 0, 0, 0));
    for (let i = 0; i < 8; i++) this.cleats.push(part((b) => { b.box(0, T + 0.01, nL, 0.1, 0.03, X.d + 0.3, KG.white); }, 0, 0, 0));
  }

  update(t: number) {
    if (!this.reel) return;
    const Ln = BXW.line, T = Ln.table, Tp = BXW.period, nL = Ln.n;
    const web = (Ln.cutter - Ln.folder) / (BXW_FLAT * Tp), belt = (Ln.folder - Ln.belt[1]) / (BXW_RIDE * Tp);
    // The reel turns so its underside runs towards the cutter with the web; the creasing wheels roll
    // with the board under them.
    this.reel.rotation.z = -t * web / Ln.reelR;
    for (const w of this.wheels) w.rotation.z = -t * web / 0.45;
    // The cutter comes down as each period starts, cutting a blank, and climbs back.
    const u = ((t / Tp) % 1 + 1) % 1, down = u < 0.12 ? 1 - u / 0.12 : u > 0.88 ? (u - 0.88) / 0.12 : 0;
    this.blade!.position.y = T + 1.0 * (1 - down);
    this.ticks.forEach((o, i) => { const d = ((t * web + i * 0.55) % 3.85 + 3.85) % 3.85; o.position.x = Ln.reel - 0.3 - d; });
    this.cleats.forEach((o, i) => { const d = ((t * belt + i * 0.56) % 4.4 + 4.4) % 4.4; o.position.x = Ln.belt[0] - 0.05 - d; });
    // Each blank in the pool: the one of its slot cut most recently, at its age.
    const n = this.items.length, k0 = Math.floor(t / Tp);
    let fold = 0;
    this.items.forEach((it, j) => {
      const k = k0 - ((k0 - j) % n + n) % n, age = t / Tp - k;
      let a = Ln.folder, y = T, f = 0, q = 0;
      if (age < BXW_FLAT) a = Ln.cutter - (Ln.cutter - Ln.folder) * age / BXW_FLAT;
      else if (age < BXW_FLAT + BXW_FOLD) { const s = (age - BXW_FLAT) / BXW_FOLD; f = Math.min(1, s / 0.7); fold = s; }
      else if (age < BXW_FLAT + BXW_FOLD + BXW_RIDE) { f = 1; a = Ln.folder - (Ln.folder - Ln.belt[1]) * (age - BXW_FLAT - BXW_FOLD) / BXW_RIDE; }
      else {
        // (Off the belt's end in a short arc down to the stack's top, the sides folding in on the way.)
        f = 1; const s = Math.min(1, (age - BXW_FLAT - BXW_FOLD - BXW_RIDE) / BXW_DROP), top = BXW.y0 + 0.15 + BXW_STACK * BXW_FLAT_H;
        a = Ln.belt[1] + (Ln.pallet - Ln.belt[1]) * s; y = T + 0.25 * Math.sin(Math.PI * s) * (1 - s) + (top - T) * s * s;
        q = Math.min(1, s / 0.8); q = q * q * (3 - 2 * q);
      }
      it.o.visible = age >= 0 && age < BXW_LIFE;
      it.o.position.set(a, y, nL);
      // (Up to upright as the arms fold it; then on over the floor, flat, each side raised to its layer.)
      const ph = (f * f * (3 - 2 * f) + q) * Math.PI / 2;
      it.sides[0].rotation.z = -ph; it.sides[1].rotation.z = ph; it.sides[2].rotation.x = ph; it.sides[3].rotation.x = -ph;
      it.sides.forEach((sd, i) => { sd.position.y = 0.02 + q * BXW_LAYER[i]; });
    });
    // The arms lift with the sides and drop back as the box leaves; the plunger presses meanwhile.
    const lift = fold < 0.7 ? fold / 0.7 : fold < 0.8 ? 1 : Math.max(0, 1 - (fold - 0.8) / 0.2), ph = lift * lift * (3 - 2 * lift) * Math.PI / 2;
    this.arms[0].rotation.z = -ph; this.arms[1].rotation.z = ph; this.arms[2].rotation.x = ph; this.arms[3].rotation.x = -ph;
    this.plunger!.position.y = T + 1.3 * (1 - lift) + 0.05;
  }
}

// A pallet at (a, n) on the ground at y0, `w` along a and `d` along n.
function bxwPallet(b: Batch, a: number, n: number, y0: number, w = 1.2, d = 1.4) {
  ppCard(b, a, y0 + 0.13, n, w, 0.04, d, BXW_WOOD);
  for (const dn of [-0.4, 0, 0.4]) b.box(a, y0 + 0.055, n + dn * d, w, 0.11, 0.14, 0xc9a46a);
}
// A closed box standing at (a, y, n): kraft, its tape a lighter band over its top.
function bxwBox(b: Batch, a: number, y: number, n: number) {
  const X = BXW.box;
  b.box(a, y + X.h / 2, n, X.w - 0.04, X.h - 0.02, X.d - 0.04, BXW_KRAFT);
  b.box(a, y + X.h - 0.01, n, 0.22, 0.02, X.d - 0.02, 0xd9b27a);
}
