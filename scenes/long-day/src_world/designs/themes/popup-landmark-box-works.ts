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
import { PP_PAGE } from "../../../src/city-popup/popup-buildings-town.ts";
import type { PpBlockRef, PpCards } from "../../../src/city-popup/popup-cards.ts";
import type { KgFace, KgV3 } from "../../../src/city-popup/popup-collage.ts";
import { KG_STEP, KG_TG, KG_T_DOOR, KG_UP, kgBox, kgCut, kgDoor, kgGrass, kgPuff, kgRect, kgSlope, kgWindow } from "../../../src/city-popup/popup-collage.ts";
import { PP_EDGE_WHITE, ppQBox, ppQPrint } from "../../../src/city-popup/popup-kit.ts";
import type { BoxWorksCards, BoxWorksDesign } from "../../../src/city-popup/popup-landmark-box-works.ts";
import { BXW, BXW_CHAR, BXW_INK, BXW_OX, BXW_WOOD } from "../../../src/city-popup/popup-landmark-box-works.ts";
import { KG } from "../../../src/city-popup/popup-palette.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import { DOCK_PLATFORM, dockDoorW, dockSign, dockStair, dockUsedBays } from "../../../src/facilities.ts";
import type { Quad } from "../../../src/geom.ts";
import { Batch } from "../../../src/geom.ts";
import { mulberry32 } from "../../../src/rng.ts";
import { PP_K } from "./popup-buildings-town.ts";
import { KG_T, kgCutQ } from "./popup-collage.ts";

const BXW_STONE = 0xf3e7cc;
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
  const flights = dockUsedBays(L).map((i) => { const a = L.bays[i]; return Math.round((a + dockStair(L, a)) * 10) / 10; }).filter((a, i, all) => all.indexOf(a) === i);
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
export const BOX_WORKS_SET: BoxWorksDesign = { still: buildBoxWorksStatic, dock: boxWorksDock };
