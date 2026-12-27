// Storybrook's oldest houses, from before there was any crayon (docs/histories/storybrook.md): the First
// Edition's houses and shops, printed in one ink on cream card and die cut by a press, and the mill's plain
// cream cottages.
//
// 1. A **false front** (ptFront) is the whole street face of a printed building, cut to the outline of its
//    gable (ptGable: steps, a bell, a plain pitch or a parapet) and standing a little taller and wider than the
//    box behind it. A line of ink runs round its edge, which parts one cream house from the next.
// 2. A **printed house** (ptPrintHouse) is in brown ink: a door in the middle, small windows in even rows, a
//    ruled line between storeys and a patch or two of ruled brickwork. A **printed shop** (ptPrintShop) is in
//    blue ink: its door stands a little to one side of one shop window, and its trade is engraved in the gable.
// 3. A **printed corner** (ptPrintCorner) has a false front to each of its streets, under a roof of two equal
//    ridges that cross.
// 4. A **cream cottage** (ptCream) has nothing printed on it: a low box under a grey roof, plain cut shapes for its
//    door and windows, and soft creases in its walls. Its corners are a few centimetres off square.
//
// Everything printed is exact and upright. Neighbours differ in cream, gable, storeys, windows and ink.
//
// How they fold: each building is one rigid piece. In a row or at a corner it leans in towards the fold (an
// edge piece), its false front uppermost. In a quarter's middle it shears down flat with its half (a spine piece).
// Nothing on it turns on a flap, since the binder's houses are older than the tab.
import type { PpBlockRef, PpCards } from "../../../src/city-popup/popup-cards.ts";
import type { KgFace, KgP2, KgV3 } from "../../../src/city-popup/popup-collage.ts";
import { KG_DOOR_H, KG_STEP, KG_UP, kgAt, kgBox, kgCut, kgDoorPt, kgFit, kgFoot, kgJ, kgPick, kgSlope, kgWalled } from "../../../src/city-popup/popup-collage.ts";
import { pcfSheet } from "../../../src/city-popup/popup-craft.ts";
import { PT_T_BRICK_BLUE, PT_T_BRICK_BROWN, PT_T_CREASE, PT_T_DOOR, PT_T_SHOP, PT_T_TRADES, PT_T_WIN_BLUE, PT_T_WIN_BROWN, PT_T_WIN_CARD, ptPrint } from "../../../src/city-popup/popup-printed.ts";
import type { Batch } from "../../../src/geom.ts";
import { BATCH } from "../../../src/geom.ts";

// The creams a sheet may be, so that a house differs from the one beside it, and how much darker a side wall is.
const PT_CREAMS = [0xf6ead0, 0xefdfbd, 0xfaf3e2], PT_SIDE = 0.92;
// An ink: its solid colour, its wash (a window's panes by day) and the roofs printed with it.
interface PtInk { ink: number; wash: number; roofs: number[]; win: number; brick: number }
// m: the ink line round a false front, and how much narrower than its front a box is on each side.
const PT_LINE = 0.09, PT_IN = 0.12;

// ---- Tiles -----------------------------------------------------------------------------------------
const PT_TRADES = 8;
const PT_BROWN: PtInk = { ink: 0x7a5230, wash: 0x9c7a55, roofs: [0x8c6a4c, 0x9d7e60, 0x755c4a], win: PT_T_WIN_BROWN, brick: PT_T_BRICK_BROWN };
const PT_BLUE: PtInk = { ink: 0x2f4f86, wash: 0x6a84ae, roofs: [0x5f7192, 0x4e5f80, 0x7484a0], win: PT_T_WIN_BLUE, brick: PT_T_BRICK_BLUE };

// ---- The printed parts -------------------------------------------------------------------------------
type PtGable = "steps" | "bell" | "plain" | "parapet";
// The right-hand half of a false front's outline over its eaves, from the eave to the middle of its top: `a` its
// half-width, `hw` the eaves' height, `gh` the gable's height, `n` its steps a side.
function ptGable(kind: PtGable, a: number, hw: number, gh: number, n: number): KgP2[] {
  const at = (l: number[][]) => l.map(([u, v]) => [u * a, hw + v * gh]);
  if (kind === "bell") return at([[1, 0.16], [0.84, 0.18], [0.68, 0.32], [0.58, 0.56], [0.52, 0.74], [0.4, 0.9], [0.2, 1]]);
  if (kind === "plain") return at([[1, 0.2], [0.86, 0.2], [0.12, 1]]);
  if (kind === "parapet") return at([[1, 0.5], [0.56, 0.5], [0.56, 1]]);
  const top = 0.2, out: number[][] = [];
  for (let i = 0; i <= n; i++) { const u = 1 - (1 - top) * i / n; if (i) out.push([u, i / (n + 1)]); out.push([u, (i + 1) / (n + 1)]); }
  return at(out);
}
// The tallest ridge over the eaves whose roof, `a` to its eaves, stays behind the outline `g`.
const ptRidge = (g: KgP2[], a: number, hw: number) => Math.min(g[g.length - 1][1] - hw, ...g.map(([u, v]) => (v - hw) / Math.max(0.01, 1 - u / a))) - 0.1;
// Outline pts (anticlockwise) drawn in by d on every side.
function ptInsetOf(pts: KgP2[], d: number): KgP2[] {
  const n = pts.length, out = (p: KgP2, q: KgP2) => { const u = q[0] - p[0], v = q[1] - p[1], l = Math.hypot(u, v) || 1; return [v / l, -u / l]; };
  return pts.map((p, i) => {
    const m = out(pts[(i + n - 1) % n], p), k = out(p, pts[(i + 1) % n]), f = d / Math.max(0.3, 1 + m[0] * k[0] + m[1] * k[1]);
    return [p[0] - (m[0] + k[0]) * f, p[1] - (m[1] + k[1]) * f];
  });
}
// The false front on face F: the cream sheet, a line of ink round it in its own plane, and its back in the side
// walls' cream. The ink meets the cream edge to edge: an edge piece folding flat squeezes its layers to a few
// hundredths of their steps, where a sheet of ink behind the cream would show through it in patches.
// It gives the cream as toned, which a print over bare card takes as its colour so that its edges do not show.
function ptFront(b: Batch, F: KgFace, a: number, g: KgP2[], cream: number, ink: number): number {
  const pts = [[-a, 0.002], [a, 0.002], ...g, ...g.slice().reverse().map(([u, v]) => [-u, v])], inner = ptInsetOf(pts, PT_LINE);
  kgCut(b, F.o, F.U, KG_UP, inner, 0, cream, -1, false, true);
  if (!BATCH.dry) pts.forEach((p, i) => {
    const k = (i + 1) % pts.length, P = ([u, v]: KgP2): KgV3 => [F.o[0] + F.U[0] * u, F.o[1] + v, F.o[2] + F.U[2] * u];
    b.tri(...P(p), ...P(pts[k]), ...P(inner[k]), ink, F.N); b.tri(...P(p), ...P(inner[k]), ...P(inner[i]), ink, F.N);
  });
  const n0 = b.mark();
  kgCut(b, kgAt(F, -0.02), [-F.U[0], 0, -F.U[2]], KG_UP, pts.map(([u, v]) => [-u, v]), 0, ptDim(cream), -1, false, true);
  b.unshaded(n0);
  return pcfSheet(cream, ...F.o);
}
const ptDim = (col: number) => [16, 8, 0].reduce((s, k) => s | Math.round(((col >> k) & 255) * PT_SIDE) << k, 0);
// (The steps of what is printed on the cream sheet, and of the tape over that.)
const PT_D = KG_STEP * 2, PT_D_TAPE = KG_STEP * 2.7;
// What is printed on a false front: `S` storeys `sh` tall and `cols` windows across, a ruled line over each
// storey, the door, and brickwork. A shop has its door to one side, one shop window and its trade in the gable.
// It gives the door's marks and look, for kgDoorPt.
interface PtFace { a: number; hw: number; gh: number; S: number; sh: number; cols: number; outline: KgP2[]; ink: PtInk; card: number; trade: number; side: number; tape: boolean }
function ptDress(b: Batch, F: KgFace, f: PtFace, r: () => number): number[] {
  const { a, sh, ink, card, side } = f, shop = f.trade >= 0, pitch = (2 * a - 0.3) / f.cols, ww = Math.min(0.78, pitch * 0.6), wh = Math.min(1.2, sh * 0.52);
  const dw = 1.02, dh = Math.min(2.05, Math.max(KG_DOOR_H, sh * 0.8)), sw = Math.min(1.9, a * 2 - dw - 0.85), du = shop ? -side * Math.min(0.6, a - dw / 2 - 0.35) : 0;
  const m0 = b.mark();
  ptPrint(b, F, PT_D, du, dh / 2 + 0.02, dw, dh, PT_T_DOOR, ink.ink);
  const m1 = b.mark();
  if (shop) for (const s of a > 3 ? [-1, 1] : [side]) {
    // (The shop window fills the wider side of the door; a wide front has one on each side.)
    const e0 = du + s * (dw / 2 + 0.2), w = Math.min(sw, a - 0.25 - Math.abs(e0));
    if (w > 0.6) ptPrint(b, F, PT_D, e0 + s * w / 2, 1.05, w, 1.6, PT_T_SHOP, ink.wash);
  }
  for (let i = 0; i < f.S; i++) {
    // (Under the lowest storey the windows keep clear of the door.)
    if (i || !shop) for (let k = 0; k < f.cols; k++) {
      const u = (k - (f.cols - 1) / 2) * pitch;
      if (!i && Math.abs(u) < (dw + ww) / 2 + 0.12) continue;
      ptPrint(b, F, PT_D, u, i * sh + sh * 0.56, ww, wh, ink.win, ink.wash);
    }
    ptPrint(b, F, PT_D, 0, (i + 1) * sh, 2 * a - 0.3, 0.08, -1, ink.ink);
  }
  if (shop) { const s = Math.min(1.8, f.gh * 0.8); ptPrint(b, F, PT_D, 0, f.hw + 0.1 + s / 2, s, s, PT_T_TRADES[f.trade >> 2], card, f.trade & 3); }
  else if (f.gh > 1.25) ptPrint(b, F, PT_D, 0, f.hw + f.gh * 0.37, ww * 0.85, Math.min(wh, f.gh * 0.46), ink.win, ink.wash);
  // (Brickwork: a patch by a house's gable shoulder where the outline leaves room for it, and on a taller front one
  // low on the other side.)
  const bw = Math.min(0.85, a * 0.34), bu = a * 0.6, bv = f.hw + 0.14 + bw * 0.25;
  if (!shop && f.outline.every(([u, v]) => u > bu + bw / 2 + PT_LINE + 0.03 || v > bv + bw * 0.25 + PT_LINE + 0.03)) ptPrint(b, F, PT_D, side * bu, bv, bw, bw * 0.5, ink.brick, card);
  if (f.S > 1) ptPrint(b, F, PT_D, -side * (a - 0.28 - bw / 2), sh + 0.1 + bw * 0.26, bw, bw * 0.46, ink.brick, card);
  if (f.tape) {
    // A tear at the eaves, and the strip of tape that closes it.
    const u = -side * a * 0.6, v = f.hw - 0.02, t = 0.5 + r() * 0.3;
    ptPrint(b, F, PT_D + 0.015, u, v, 0.07, 1.0, -1, 0x8a7458, -1, -side * (t - 0.2));
    ptPrint(b, F, PT_D_TAPE, u, v, 1.25, 0.34, -1, 0xdcc698, -1, side * t);
  }
  return [m0, m1, dw, dh, ink.ink];
}

// ---- A printed building on a row's lot ------------------------------------------------------------------
// The last gable drawn and its block, so that the next one on the block differs. (A new block starts afresh, so a
// block looks the same whichever was drawn before it.)
const PT_LAST: { B: PpBlockRef | null; gable: string } = { B: null, gable: "" };
function ptPrinted(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine", shop: boolean): KgP2 {
  const b = c.b, w = x1 - x0, a = w / 2 - 0.02, xm = (x0 + x1) / 2, y0 = B.y0, ink = shop ? PT_BLUE : PT_BROWN;
  c.piece({ block: B, mech: [mech, mech] });
  const n0 = b.mark(), cream = kgPick(PT_CREAMS, r), roof = ink.roofs[Math.floor(r() * 3)];
  kgWalled(cream);
  // The storeys: as many as fit under the gable, now and then one fewer.
  const room = tall - 0.1, gh = Math.min(2.5, Math.max(1.3, w * (0.32 + r() * 0.1)), room - 2.2), fit = Math.min(3, Math.max(1, Math.floor((room - gh) / 2.15)));
  const S = fit > 1 && r() < 0.3 ? fit - 1 : fit, sh = Math.min(2.45 + r() * 0.3, (room - gh) / S), hw = S * sh;
  const kinds: [PtGable, number][] = shop ? [["parapet", 0], ["steps", 2], ["plain", 0]] : [["steps", 2], ["steps", 3], ["steps", 4], ["bell", 0], ["plain", 0]];
  const ok = kinds.filter(([k, n]) => (PT_LAST.B !== B || k + n !== PT_LAST.gable) && (n < 4 || gh > 1.7)), [kind, n] = ok[Math.floor(r() * ok.length)];
  PT_LAST.B = B; PT_LAST.gable = kind + n;
  const face: KgFace = { o: [xm, y0, F + e * 0.3], U: [-e, 0, 0], N: [0, 0, -e] }, g = ptGable(kind, a, hw, gh, n);
  const card = ptFront(b, face, a, g, cream, ink.ink), most = Math.max(2, Math.min(5, Math.floor((w - 0.3) / 1.05)));
  const cols = Math.max(2, most - (r() < 0.4 ? 1 : 0)), side = r() < 0.5 ? 1 : -1;
  const [m0, m1, ...dd] = ptDress(b, face, { a, hw, gh, S, sh, cols, outline: g, ink, card, trade: shop ? Math.floor(r() * PT_TRADES) : -1, side, tape: r() < 0.125 }, r);
  // The box behind: two side walls, a back wall and a roof whose ridge runs back from the street.
  const ab = a - PT_IN, d1 = Math.min(depth - 0.25, mech === "spine" ? 9 : 5.6 + r() * 1.8), zf = F + e * 0.33, zr = F + e * 0.38, zb = F + e * d1, L = d1 - 0.33, rh = ptRidge(g, a, hw), wall = ptDim(cream);
  for (const s of [-1, 1]) {
    const S1: KgFace = { o: [xm + s * ab, y0, (zf + zb) / 2], U: [0, 0, -s], N: [s, 0, 0] };
    kgCut(b, S1.o, S1.U, KG_UP, [[-L / 2, 0.002], [L / 2, 0.002], [L / 2, hw], [-L / 2, hw]], 0, wall, -1, false, true);
    for (let i = 0; i < S; i++) for (const k of L > 4 ? [-1, 1] : [0]) ptPrint(b, S1, KG_STEP, k * L * 0.24, i * sh + sh * 0.56, 0.7, Math.min(1.1, sh * 0.5), ink.win, ink.wash);
    // (The slope passes its eaves by 6 cm, which its front hides from the street.)
    const k = 0.06 / ab, eave = (z: number): KgV3 => [xm + s * (ab + 0.06), y0 + hw + 0.04 - rh * k, z], ridge = (z: number): KgV3 => [xm, y0 + hw + 0.04 + rh, z];
    kgSlope(b, [eave(zr), eave(zb + e * 0.12), ridge(zb + e * 0.12), ridge(zr)], 0.07, roof);
  }
  kgCut(b, [xm, y0, zb], [e, 0, 0], KG_UP, [[-ab, 0.002], [ab, 0.002], [ab, hw], [0, hw + rh], [-ab, hw]], 0, wall, -1, false, true);
  kgFit(b, n0, x0, x1, F, F + e * depth);
  return kgDoorPt(b, m0, m1, dd, y0);
}
export function ptPrintHouse(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null {
  return ptPrinted(c, B, x0, x1, F, depth, e, tall, r, mech, false);
}
export function ptPrintShop(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null {
  return ptPrinted(c, B, x0, x1, F, depth, e, tall, r, mech, true);
}

// ---- The printed corner ----------------------------------------------------------------------------------
// A printed building on a corner lot, a house ("p") or a shop ("q"): two or three storeys, a false front of one
// outline to each street, and a roof whose two ridges cross over the middle of its square box. Its lot and what
// it gives are kgCorner's (popup-collage.ts).
export function ptPrintCorner(kind: string, c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number): number[][] {
  const b = c.b, y0 = B.y0, shop = kind === "q", ink = shop ? PT_BLUE : PT_BROWN;
  c.piece({ block: B, mech: ["edge", "edge"] });
  const n0 = b.mark(), cream = kgPick(PT_CREAMS, r), wall = ptDim(cream), roof = ink.roofs[Math.floor(r() * 3)];
  kgWalled(cream);
  // (The box is 7.2 m square, its outer faces 0.35 m in from the lot's edges.)
  const a = 3.6, mx = cx - sx * (0.35 + a), mz = cz - sz * (0.35 + a), S = tall > 9 && r() < 0.6 ? 3 : 2;
  const gh = 2.2 + r() * 0.5, sh = Math.min(2.4 + r() * 0.3, (tall - 0.1 - gh) / S), hw = S * sh;
  const g = shop ? (r() < 0.5 ? ptGable("parapet", a, hw, gh, 0) : ptGable("steps", a, hw, gh, 3)) : r() < 0.3 ? ptGable("bell", a, hw, gh, 0) : ptGable("steps", a, hw, gh, r() < 0.5 ? 3 : 4);
  const trade = shop ? Math.floor(r() * PT_TRADES) : -1, side = r() < 0.5 ? 1 : -1, cols = r() < 0.5 ? 5 : 4, tape = r() < 0.125, doors: KgP2[] = [], marks: number[][] = [];
  const faces: KgFace[] = [{ o: [mx, y0, mz + sz * a], U: [sz, 0, 0], N: [0, 0, sz] }, { o: [mx + sx * a, y0, mz], U: [0, 0, -sx], N: [sx, 0, 0] }];
  faces.forEach((F, i) => {
    const card = ptFront(b, F, a, g, cream, ink.ink);
    marks.push(ptDress(b, F, { a, hw, gh, S, sh, cols, outline: g, ink, card, trade, side: i ? -side : side, tape: tape && !i }, r));
  });
  const rh = ptRidge(g, a, hw), ab = a - 0.03, top = y0 + hw;
  // The two walls away from the streets, each a plain gable with a row of windows a storey.
  for (const F of faces) {
    const N: KgV3 = [-F.N[0], 0, -F.N[2]], G: KgFace = { o: [mx + N[0] * ab, y0, mz + N[2] * ab], U: [-F.U[0], 0, -F.U[2]], N };
    kgCut(b, G.o, G.U, KG_UP, [[-ab, 0.002], [ab, 0.002], [ab, hw], [0, hw + rh], [-ab, hw]], 0, wall, -1, false, true);
    for (let i = 0; i < S; i++) for (const k of [-1, 1]) ptPrint(b, G, KG_STEP, k * 1.5, i * sh + sh * 0.56, 0.78, Math.min(1.2, sh * 0.52), ink.win, ink.wash);
  }
  // The roof: from each corner two triangles rise to the ends of the ridges beside it and to their crossing.
  if (!BATCH.dry) {
    const tone = pcfSheet(roof, mx, top, mz);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const K: KgV3 = [mx + s * ab, top, mz + t * ab], M: KgV3 = [mx, top + rh, mz];
      b.tri(...K, mx + s * ab, top + rh, mz, ...M, tone); b.tri(...K, mx, top + rh, mz + t * ab, ...M, ptDim(tone));
    }
  }
  kgFit(b, n0, cx, cx - sx * 7.95, cz, cz - sz * 7.95);
  for (const [m0, m1, ...dd] of marks) doors.push(kgDoorPt(b, m0, m1, dd, y0));
  return doors;
}

// ---- The cream cottage --------------------------------------------------------------------------------------
const PT_MILL = [0xf5eddb, 0xeee3cb], PT_GREYS = [0x8f9196, 0x7d8087, 0xa09f9f], PT_CARD = 0x8c7c66;
// The mill's cottage on a row's lot or in a quarter's middle: low whatever the lot allows, its ridge along the
// street, two windows and a door.
export function ptCream(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): number[] | null {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2;
  c.piece({ block: B, mech: [mech, mech] });
  const n0 = b.mark(), wall = kgPick(PT_MILL, r), soft = () => 0.5 + (r() - 0.5) * 0.45;
  kgWalled(wall);
  const map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  const bw = Math.min(w - 0.9, 5.4), bd = Math.min(depth - 1, 3.6 + r() * 1.2), rh = Math.min(tall * 0.38, 1.4 + r() * 0.7), wh = Math.min(tall - rh - 0.25, 2.25 + r() * 0.5);
  const k = kgBox(b, B.y0, kgFoot(r, map, 0, 0.45, bw, bd, 0.07, 0), [0, 1, 2, 3].map(() => wh + kgJ(r, 0.07)), wall, soft, { h: rh, col: PT_GREYS[Math.floor(r() * 3)], gable: 1, over: 0.2 });
  const fF = k.faces[0], L = k.len[0], dw = 1.0, dh = Math.min(1.95, wh - 0.2), ww = Math.min(0.85, (L - dw) / 2 - 0.35);
  const [m0, m1] = [b.mark(), (ptPrint(b, fF, PT_D, 0, dh / 2 + 0.02, dw, dh, -1, PT_CARD), b.mark())];
  for (const s of [-1, 1]) ptPrint(b, fF, PT_D, s * (dw / 2 + (L - dw) / 4), wh * 0.56, ww, ww, PT_T_WIN_CARD, 0x75695a);
  // (Each wall's creases lie under its door and windows, over the bare card and in its tone.)
  for (const i of [0, 1, 3]) {
    const G = k.faces[i], tone = pcfSheet(wall, G.o[0] - G.N[0] * 0.05, B.y0, G.o[2] - G.N[2] * 0.05);
    ptPrint(b, G, KG_STEP * 0.6, 0, (wh - 0.12) / 2, k.len[i] - 0.04, wh - 0.14, PT_T_CREASE, tone);
    if (i) ptPrint(b, G, PT_D, 0, wh * 0.56, ww, ww, PT_T_WIN_CARD, 0x75695a);
  }
  kgFit(b, n0, x0, x1, F, F + e * depth);
  return kgDoorPt(b, m0, m1, [dw, dh, PT_CARD], B.y0);
}
