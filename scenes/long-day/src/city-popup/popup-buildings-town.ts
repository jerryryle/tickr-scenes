// The pop-up city's blocks and buildings, drawn into a PpCards batch (popup-cards.ts).
//
// A block is a panel in the ground that folds in half along either of its middle lines. It is
// drawn as four quarters, a slab of white card with green paper glued on top and a plain back, so
// each quarter goes with whichever half flips. Its street sides have rows of buildings packed lot to
// lot, the middle of each quarter has houses of its own, and it may have a centre piece standing
// across both middle lines.
//
// The layout keeps the mechanisms clear of each other (popup-cards.ts):
// 1. A row piece leans in towards whichever fold the block uses, so it stands at least 1.25 times
//    its height from either middle line (its clearance k).
// 2. A centre piece folds outward within a band along the other line, so each row leaves a gap
//    at the middle of its side as wide as that band.
// 3. A spine piece (a centre piece, or a house in a quarter's middle) reaches no further than
//    PP_REACH, height plus distance from the fold, under either line, and every centre piece is split
//    at both middle lines so that no face crosses a fold. The quarters' houses and the leaning rows
//    move differently, so a few of them brush past each other partway through a fold.
//
// Most buildings are a kindergarten collage (popup-collage.ts): a wonky box folded from construction
// paper under a prism roof, its door and windows glued on and drawn round in crayon. The town's other periods have
// their own drawers (popup-town.ts), and a block names the building on each lot. A tree is a lollipop of two crossed cards; on a pavement it is an extra on a tab.
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { PP_REACH, PP_TAB, ppFlapAngle } from "./popup-cards.ts";
import { PT_BAND, ptCentre, ptCorner, ptRow } from "./popup-town.ts";
import type { PtCentre } from "./popup-town.ts";
import { ptBrook, ptBrookBy } from "./popup-brook.ts";
import type { PtBrook } from "./popup-brook.ts";
import { kgCentre, kgCorner, kgHedge, kgHouse, kgLolly, kgNewBlock, kgParkLot, kgPond, KG_BAND } from "./popup-collage.ts";
import type { KgCentre } from "./popup-collage.ts";

// The table and what is printed on it, and the panel's layers: its back, then its card, then the
// lots printed on the card, whose top (`top`) is where everything stands and the fold's hinge is.
// The back is what a folded half shows face up: the back of the lot's green construction paper,
// which is the same dye a good deal paler, as the back of a sheet is.
export const PP_PAGE = { table: 0x3fb54a, road: 0x2b2830, dash: 0xffd02a, pavement: 0xf3e7cc, paper: 0xfdfbf4, lot: 0x59c24a, back: 0xb4e29c, under: 0.04, block: 0.22, top: 0.28, y: 0.03 };
// The corner shops' square lots (m).
export const PP_CORNER = 8;
// How far a row piece stands from a middle line, at least, for each unit of its height.
export const PP_K = 1.25;

// A centre piece: what stands across a block's middle lines.
// A park takes the whole block: lollipop trees and flowers on its rows' lots, a pond in the middle, no
// corner buildings.
export type PpCentre = "tower" | "hall" | "vee" | "tree" | "clock" | "market" | "flats" | "church" | "theatre" | "school" | "park" | PtCentre | PtBrook | null;
// The half-width of the band each centre piece folds out within, along the other line: the gap
// each row leaves at the middle of its side.
const PP_BAND: Record<string, number> = { tower: 4.5, hall: 6.8, vee: 5.2, tree: 7.5, ...KG_BAND, ...PT_BAND };
// What a block's rows are built of: the plain prototype building, stepped-gable houses, terrace
// houses, or a mix of the two houses lot by lot.
export type PpRows = "plain" | "gable" | "terrace" | "mixed";
// A row building's maker: on block B, the lot from x0 to x1, its front at z = F, `depth` deep into
// the block in direction e (+1 or -1 in z), everything on it (flaps too) no taller than `tall`. It
// gives where the building's door stands in plan, if it has one.
export type PpRowMaker = (c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, rnd: () => number) => number[] | void;
// How a block is laid out: its rows, whether its four corners hold corner shops (with "fire", one
// of the four is a fire station), its centre piece. `lots` names the building on each lot, by the letters of
// popup-town.ts PT_LOTS: its eight half rows, its corners and its quarters' middle houses. A block without it
// is drawn at random from the crooked houses alone.
export interface PpLayout { rows?: PpRows; corners?: boolean | "fire"; centre?: PpCentre; lots?: string }

// A block on the ground from x0 to x1 and z0 to z1: its four quarters, a row of buildings along
// each of its two long sides (z0 and z1), each facing its street, a tree in a row now and then, and
// its centre piece.
// It gives the fronts where a door may go: each row building's and corner building's door on its
// street front, each a point on it and the way out (ppBlock's caller turns them into door spots).
// `slot`: the block's slot in c.blocks when its caller registered it (a city registers each block
// once, at its place in the city, and draws it in a chunk's own coordinates).
// (half, h, panel, y: its door's half width, height, colour and sill, where the maker gives them: popup-collage.ts kgDoorPt.)
export interface PpFront { x: number; z: number; nx: number; nz: number; half?: number; h?: number; panel?: number; y?: number }
// A door's look from what its maker gives after its place (popup-collage.ts kgDoorPt), if it gives one.
const ppDoorLook = (d: number[]) => d.length >= 6 ? { half: d[2], h: d[3], panel: d[4], y: d[5] } : {};
export function ppBlock(c: PpCards, x0: number, x1: number, z0: number, z1: number, rnd: () => number, layout: PpLayout = {}, slot = -1): PpFront[] {
  const centre = layout.centre ?? null, park = centre === "park", rows = layout.rows ?? "plain", corners = !park && !!layout.corners;
  const b = c.b, T = PP_PAGE, zlo = Math.min(z0, z1), zhi = Math.max(z0, z1), hx = (x1 - x0) / 2, half = (zhi - zlo) / 2, fronts: PpFront[] = [];
  const B: PpBlockRef = { x: (x0 + x1) / 2, z: (zlo + zhi) / 2, y0: T.top, slot: slot >= 0 ? slot : c.blocks.add(false, (x0 + x1) / 2, (zlo + zhi) / 2, hx, half) };
  kgNewBlock();
  const [rowLots, cornerLots, middleLots] = (layout.lots ?? "").split("|"), halfRows = rowLots ? rowLots.split(",") : null;
  const printed = !!cornerLots && /^[pq]+$/.test(cornerLots);   // (a block of the First Edition, from before crayon: its hedges are plain and low)
  let halfRow = 0, corner = 0, middle = 0;
  // (Each quarter stops a millimetre short of the middle lines, so that every vertex lies clearly on
  // one side of either fold and turns with its own half.)
  const gq = 0.001;
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) {
    const cx = B.x + qx * (hx + gq) / 2, cz = B.z + qz * (half + gq) / 2, wq = hx - gq, dq = half - gq;
    c.piece({ block: B, mech: ["flat", "flat"] });
    b.box(cx, T.top - T.block - T.under / 2, cz, wq, T.under, dq, T.back);
    b.box(cx, T.top - 0.02 - (T.block - 0.02) / 2, cz, wq, T.block - 0.02, dq, T.paper);
    // (The lawn's print lies a centimetre under the panel's top, where everything stands, so a
    // building folded flat lies just above it and does not flicker against it.)
    b.box(cx, T.top - 0.022, cz, wq - 0.3, 0.02, dq - 0.3, T.lot);
  }
  // The rows, each facing out to its street, a lot at a time out from the middle line across x,
  // from the centre piece's band (or a one-storey building's clearance) out to the corner lots.
  // Each lot's maker and width follow the block's rows; a lot too near the middle line for one
  // floor gets a tree, or stays lawn.
  const gap = Math.max(4.5, centre ? PP_BAND[centre] ?? 0 : 0), end = corners || park ? hx - PP_CORNER - 0.4 : hx - 3;
  // (A town block's lots are narrow and every one is built on, so its street front is packed; a hedge
  // fills each row's gap at the middle of its side.)
  const tight = !park;
  // (A square block has rows on all four sides: those along x drawn as rows along z and turned a
  // quarter about its middle, so +z goes to +x. Their depth keeps them a few centimetres clear of
  // the rows along z at the corners.)
  const square = Math.abs(hx - half) < 0.5;
  for (const turned of square && (corners || park) ? [false, true] : [false]) {
    const m = c.mark(), f0 = fronts.length;
    for (const front of [zlo, zhi]) for (const e of [-1, 1]) {
      const f = Math.sign(front - B.z);
      if (tight && !ptBrookBy(centre, turned ? (f > 0 ? "e" : "w") : f > 0 ? "s" : "n")) { const lo = B.x + e * 1.6, hi = B.x + e * (gap - 0.2); kgHedge(c, B, Math.min(lo, hi), Math.max(lo, hi), front - f * 0.5, -f as 1 | -1, printed ? 0.8 : 1.1, rnd, printed); }
      const named = halfRows?.[halfRow++] ?? null;
      if (named !== null) {
        // (The half row's lots, as the block names them: one takes it all, and two share it a little unevenly.)
        const cut = named.length > 1 ? (end - gap) * (0.46 + rnd() * 0.08) : end - gap;
        for (let i = 0; i < named.length; i++) {
          const d0 = gap + (i ? cut : 0), d1 = i || named.length < 2 ? end : gap + cut, depth = turned ? 7.85 : 8;
          const tall = Math.min((half - 0.5 - depth) / PP_K, (d0 + 0.25) / PP_K), lo = B.x + e * d0, hi = B.x + e * d1;
          const door = ptRow(named[i], c, B, Math.min(lo, hi) + 0.15, Math.max(lo, hi) - 0.15, front - f * 0.5, depth, -f as 1 | -1, tall, rnd);
          if (door) fronts.push({ x: door[0], z: door[1], nx: 0, nz: f, ...ppDoorLook(door) });
        }
        continue;
      }
      for (let d = gap; d < end - 2;) {
        const kind = rows === "mixed" ? (rnd() < 0.55 ? "gable" : "terrace") : rows;
        const want = tight ? 3.6 + rnd() * 1.0 : kind === "gable" ? 4.2 + rnd() * 0.4 : kind === "terrace" ? 5 : 4 + Math.floor(rnd() * 5);
        // (A remainder too short for a lot of its own goes to this one.)
        const w = end - d - want < 3.5 ? end - d : want, depth = kind === "plain" ? 7 + rnd() * 3 : turned ? 7.85 : 8;
        const tall = Math.min((half - 0.5 - depth) / PP_K, (d + 0.25) / PP_K);
        const lo = B.x + e * d, hi = B.x + e * (d + w), bx0 = Math.min(lo, hi) + 0.15, bx1 = Math.max(lo, hi) - 0.15;
        const make: PpRowMaker = park ? kgParkLot : kgHouse;
        if (tall >= 3.8 && w >= 3.5 && (rnd() < 0.92 || tight)) { const door = make(c, B, bx0, bx1, front - f * 0.5, depth, -f as 1 | -1, tall, rnd); if (door) fronts.push({ x: door[0], z: door[1], nx: 0, nz: f, ...ppDoorLook(door) }); }
        else if ((d + w / 2 - 1.8) / PP_K >= 5.8 && w >= 3.9) ppTree(c, (bx0 + bx1) / 2, front - f * 2.5, rnd, B);
        d += w;
      }
    }
    if (turned) {
      c.turn(m, B.x, B.z, Math.PI / 2);
      for (let i = f0; i < fronts.length; i++) { const F = fronts[i], dx = F.x - B.x, dz = F.z - B.z; fronts[i] = { ...F, x: B.x + dz, z: B.z - dx, nx: F.nz, nz: -F.nx }; }
    }
  }
  // The middle of each quarter: houses on lots of their own, two across and two deep, the outer pair
  // backing onto the rows and the inner pair facing the middle line. They fold as the centre pieces
  // do (spine), so they may stand close to the fold lines, reaching no further than PP_REACH.
  if (!park && corners) {
    // (Two lots across where the quarter's middle is 7 m wide or more, one where it is 3.2 m; two deep
    // where it is 7 m deep, else one backing onto the rows.)
    const g0 = centre ? (PP_BAND[centre] ?? 4.5) + 0.4 : 1.2, X1 = 12.2, Z1 = 11.6, nx = X1 - g0 >= 7 ? 2 : X1 - g0 >= 3.2 ? 1 : 0, two = Z1 - g0 >= 7;
    const zm = (g0 + Z1) / 2, rowsZ: [number, number, number][] = two ? [[Z1, zm + 0.15, -1], [g0, zm - 0.15, 1]] : [[Z1, g0 + 0.2, -1]];
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) for (let k = 0; k < nx; k++) {
      const ua = g0 + k * (X1 - g0) / nx + (k ? 0.15 : 0), ub = g0 + (k + 1) * (X1 - g0) / nx - (k + 1 < nx ? 0.15 : 0), xa = B.x + qx * ua, xb = B.x + qx * ub;
      for (const [fz, back, dir] of rowsZ) {
        const tall = Math.min(10, 1.8 * (ub - ua) + 1.5, PP_REACH - 0.6 - Math.max(ub, fz, back));
        if (tall < 3.8) continue;
        const lot = [c, B, Math.min(xa, xb), Math.max(xa, xb), B.z + qz * fz, Math.abs(fz - back), (dir * qz) as 1 | -1, tall, rnd, "spine"] as const;
        if (middleLots) ptRow(middleLots[middle++ % middleLots.length], ...lot); else kgHouse(...lot);
      }
    }
  }
  // The corner shops: each on a PP_CORNER square lot at a corner of the block, fronting both
  // streets, no taller than its clearance from both middle lines allows.
  const fire = layout.corners === "fire" ? Math.floor(rnd() * 4) : -1;
  if (corners) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = B.x + sx * (hx - 0.4), cz = B.z + sz * (half - 0.5), sIn = Math.min(hx - 0.4, half - 0.5) - PP_CORNER;
    const own = cornerLots ? ptCorner(cornerLots[corner++], c, B, cx, cz, sx as 1 | -1, sz as 1 | -1, sIn / PP_K, rnd) : null;
    if (cornerLots && !own) continue;   // (a corner left as lawn)
    const [dx, dz] = own ?? kgCorner(c, B, cx, cz, sx as 1 | -1, sz as 1 | -1, sIn / PP_K, rnd, fire === (sx + 1) + (sz + 1) / 2);
    fronts.push({ x: dx[0], z: dx[1], nx: 0, nz: sz, ...ppDoorLook(dx) }, { x: dz[0], z: dz[1], nx: sx, nz: 0, ...ppDoorLook(dz) });
  }
  // (The prototype's centres stand in as the collage's nearest kind.)
  const kind = centre === "tower" ? "clock" : centre === "hall" ? "market" : centre === "vee" ? "church" : centre;
  if (kind === "park" || kind === "tree") kgPond(c, B, rnd);
  else if (kind && kind in PT_BAND) { if (kind.startsWith("brook")) ptBrook(c, B, kind as PtBrook, half, rnd); else ptCentre(c, B, kind as PtCentre, rnd); }
  else if (kind) kgCentre(c, B, kind as KgCentre, rnd);
  return fronts;
}

// A lollipop tree at (x, z) (popup-collage.ts kgLolly): on block B it leans in with the rows (an edge
// piece); standing on the table (a pavement's), with no block, it is an extra whose two cards turn up
// about their feet on its own tab (popup-blocks.ts).
export function ppTree(c: PpCards, x: number, z: number, rnd: () => number, B: PpBlockRef | null = null) {
  const y0 = B ? B.y0 : PP_PAGE.y, h = 4.4 + rnd() * 1.6;
  c.piece(B ? { block: B, mech: ["edge", "edge"] } : { block: { x, z, y0, slot: c.blocks.add(true, x, z) }, mech: ["extra", "extra"] });
  kgLolly(c.b, x, z, y0, h, rnd, true, B ? null : (i) => c.flap(i === 0
    ? { x, y: y0, z, axis: 0, fold: ppFlapAngle(0, [0, 1, 0], [0, 0, 1]), kind: PP_TAB }
    : { x, y: y0, z, axis: Math.PI / 2, fold: ppFlapAngle(Math.PI / 2, [0, 1, 0], [1, 0, 0]), kind: PP_TAB }));
  if (!B) c.flap(null);
}
