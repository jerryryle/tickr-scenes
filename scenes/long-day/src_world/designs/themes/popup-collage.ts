// Storybrook as a kindergarten collage: a town a six-year-old cut out of construction paper with
// safety scissors and glued down, drawn on with a fat crayon. Every building is made of the same few
// things, so this one file holds the kit and every building.
//
// 1. A **cut-out** (kgCut) is a flat shape of paper with a thickness, cut a little wonky: a wall, a
//    zigzag strip of grass, a circle. It stands in a plane (usually upright), both its faces in its
//    colour, outlined by a rim in its colour dyed darker that stands in for its cut edge.
// 2. A **paper box** (kgBox) is a house as a child folds one: four cut-out walls on a footprint that
//    is not quite square, under a prism roof a little too big and lopsided, the whole leaning a few
//    degrees (kgLean).
// 3. **Glued on** means a smaller cut-out a step proud of the one it sits on, so each layer shows its
//    edge: the grass along a wall's foot. A door or a window is a **pane** (kgPane), a wonky square
//    of print a step proud of the wall with no cut-out under it: at the board's size its edge would
//    not show.
// 4. **Crayon** is printed (popup-print.ts PpPaint.crayon): a fat wobbly frame and cross on each
//    window, the outline and round knob of a door, the numbers' dots on a clock.
//
// The buildings keep the pop-up mechanisms of popup-cards.ts:
// 1. A row house (kgHouse) is one edge piece on its lot: a paper box with its door, windows and grass
//    glued on the street face and the sides, a chimney box with a cotton-wool puff, and on a lot tall
//    enough a taller box or a lollipop tree behind it. A tall lot gets stacked boxes of flats instead.
//    Each piece is squeezed into its lot (kgFit): the pieces on a half fold by one shared map, so
//    pieces clear of each other open stay clear folded. A house in a quarter's middle is the same
//    house as a spine piece, on a lot of its own with nothing behind it.
// 2. A corner shop (kgCorner) is one edge piece: a paper box with its door, awning and star sign
//    glued on a street face; one corner of a "fire" block is the fire station.
// 3. A centre piece (kgCentre) is one spine piece: stacked boxes split at the middle lines (ppQBox),
//    each a little off the one under it, each face covered by a crooked wall card larger than it,
//    so the box reads as four cut sheets glued round it, and every cut-out on them split there too
//    (kgCutQ), within its band and the reach (PP_REACH).
// 4. A park (kgParkLot, kgPond) is lollipop trees and flowers on the rows' lots, and a pond and flower
//    beds lying flat on the panel's quarters.
import type { PpBlockRef, PpCards } from "../../../src/city-popup/popup-cards.ts";
import { PP_VOLVELLE } from "../../../src/city-popup/popup-cards.ts";
import type { KgFace, KgP2, KgV3 } from "../../../src/city-popup/popup-collage.ts";
import { KG_DOORS, KG_LAST, KG_PANES, KG_ROOFS, KG_STEP, KG_TG, KG_T_CLOCK, KG_T_DOOR, KG_T_WIN, KG_UP, KG_WALLS, kgAround, kgAt, kgBox, kgCut, kgDisc, kgDoor, kgDoorPt, kgFit, kgFlower, kgFoot, kgGrass, kgHalf, kgJ, kgLean, kgLolly, kgPane, kgPick, kgRect, kgStar, kgUOf, kgWindow, kgWindowRows, kgZig } from "../../../src/city-popup/popup-collage.ts";
import { ppQBox, ppQPrint, ppTriCard } from "../../../src/city-popup/popup-kit.ts";
import { KG } from "../../../src/city-popup/popup-palette.ts";
import type { Batch } from "../../../src/geom.ts";

// m: a wall card's thickness, a glued-on card's, and each glued layer's step proud of the one under it.
export const KG_T = 0.16;
export function kgNewBlock() { KG_LAST.wall = -1; }

// ---- The cut-out ---------------------------------------------------------------------------------
// A cut-out on a centre piece of block B: upright (V up), split wherever it crosses a middle line, so
// no face crosses a fold.
export function kgCutQ(b: Batch, B: PpBlockRef, o: KgV3, U: KgV3, pts: KgP2[], t: number, col: number, one = false, glued = false) {
  const V: KgV3 = [0, 1, 0];
  // (The middle line its plane crosses, as a u on the card: x = B.x if it runs along x, else z = B.z.)
  const uc = Math.abs(U[0]) > 0.5 ? (B.x - o[0]) / U[0] : (B.z - o[2]) / U[2];
  const us = pts.map((p) => p[0]);
  if (Math.min(...us) < uc && Math.max(...us) > uc) for (const s of [-1, 1]) kgCut(b, o, U, V, kgHalf(pts, uc, s), t, col, -1, false, one, glued);
  else kgCut(b, o, U, V, pts, t, col, -1, false, one, glued);
}

// ---- The corner shop ----------------------------------------------------------------------------------
// The corner shop on block B: its lot's outer corner at (cx, cz), fronts facing sx along x and sz
// along z, the lot running 8 m back from the corner (popup-buildings-town.ts PP_CORNER); no taller
// than `tall`. A paper box on the lot with a prism roof, windows glued on every face and grass round
// its foot; one street face has the shop's door, a striped awning and a star sign stuck on.
// `fire`, the fire station: red, a big black door with a yellow crayon ladder, a bell.
// It gives where its doors stand (kgDoorPt): the one facing the street along x, then the other.
export function kgCorner(c: PpCards, B: PpBlockRef, cx: number, cz: number, sx: 1 | -1, sz: 1 | -1, tall: number, r: () => number, fire = false): KgP2[] {
  const b = c.b;
  c.piece({ block: B, mech: ["edge", "edge"] });
  const n0 = b.mark(), wall = fire ? KG.red : kgPick(KG_WALLS, r, KG.red), roofC = kgPick(KG_ROOFS, r, wall, KG.red);
  const rH = Math.min(2.9, tall * 0.32), H = Math.min(tall - rH - 0.15, fire ? 5.2 : 4.2 + r() * 3.0);
  // (The footprint in the lot's frame: u back from the street along x's front, d back from the other.
  // Wall 0 faces the street along x (+sz), wall 3 the street along z (+sx).)
  const map = (u: number, d: number): KgP2 => [cx - sx * u, cz - sz * d];
  const k = kgBox(b, B.y0, kgFoot(r, map, 3.85, 0.4, 6.9, 6.6, 0.16, kgJ(r, 0.03)), [0, 1, 2, 3].map(() => H + kgJ(r, 0.14)), wall, r, { h: rH, col: roofC, gable: r() < 0.5 ? 0 : 1, over: 0.18 });
  const shop = r() < 0.5 ? 0 : 3, floors = Math.max(1, Math.floor((H - 0.4) / 2.4)), dm: number[][] = [];
  k.faces.forEach((F, j) => {
    // (Each street face's door spot is the middle of its side of the lot.)
    const w = k.len[j], du = j === 0 ? kgUOf(F, cx - sx * 4, cz) : kgUOf(F, cx, cz - sz * 4);
    const door: [number, number] | null = j === shop ? [du, fire ? 3.6 : 1.3] : j === 0 || j === 3 ? [du, 1.2] : null;
    if (fire && j === shop) {
      { const m0 = b.mark(), d = kgDoor(b, F, r, du, 3.6, Math.min(3.3, H * 0.66), wall, KG.black); dm.push([m0, b.mark(), ...d]); }
      for (const s of [-1, 1]) kgCut(b, kgAt(F, KG_STEP * 2), F.U, KG_UP, kgRect(r, s * 0.7, 1.6, 0.16, 2.7, 0.02), 0.04, KG.yellow, -1, false, false, true);
      for (let m = 0; m < 4; m++) kgCut(b, kgAt(F, KG_STEP * 2), F.U, KG_UP, kgRect(r, 0, 0.55 + m * 0.7, 1.55, 0.14, 0.02), 0.04, KG.yellow, -1, false, false, true);
      kgCut(b, kgAt(F, KG_STEP), F.U, KG_UP, kgDisc(r, 0, H - 0.85, 0.55, 10), KG_TG, KG.yellow, -1, false, false, true);
    } else if (j === shop) {
      { const m0 = b.mark(), d = kgDoor(b, F, r, du, 1.3, 2.2, wall); dm.push([m0, b.mark(), ...d]); }
      // A kid's awning: a strip of red and white triangles hanging over the door (the reds a cm behind
      // the strip and the whites two: shared planes flicker).
      const aw = w - 1.4, n = Math.round(aw / 0.7), tw = aw / n, ya = 2.9, o = kgAt(F, KG_STEP * 3);
      kgCut(b, o, F.U, KG_UP, kgRect(r, 0, ya + 0.2, aw + 0.2, 0.4, 0.03), KG_TG, KG.red, -1, false, false, true);
      for (let m = 0; m < n; m++) kgCut(b, kgAt(F, KG_STEP * 3 - (m % 2 ? 0.02 : 0.01)), F.U, KG_UP, [[-aw / 2 + m * tw, ya + 0.02], [-aw / 2 + (m + 1) * tw, ya + 0.02], [-aw / 2 + (m + 0.5) * tw, ya - 0.5]], KG_TG, m % 2 ? KG.white : KG.red, -1, false, false, true);
      // (The shop's sign stands 2 cm proud of the windows upstairs, which it can overlap.)
      if (H > 4.4) { kgCut(b, kgAt(F, KG_STEP + 0.02), F.U, KG_UP, kgDisc(r, du, H - 0.9, 0.62, 12), KG_TG, KG.white, -1, false, false, true); kgCut(b, kgAt(F, KG_STEP * 2), F.U, KG_UP, kgStar(du, H - 0.9, 0.5, kgJ(r, 0.3)), KG_TG, kgPick([KG.red, KG.blue, KG.purple], r, wall), -1, false, false, true); }
    } else if (j === 0 || j === 3) {
      { const m0 = b.mark(), d = kgDoor(b, F, r, du, 1.2, 2.2, wall); dm.push([m0, b.mark(), ...d]); }
      for (const s of [-1, 1]) kgWindow(b, F, r, du + s * 2.0, 1.4, 1.15, wall);
    } else kgWindowRows(b, F, r, w, 1.4, 1.4, 1.15, 9, wall);
    if (!fire || j !== shop) kgWindowRows(b, F, r, w, 3.7, 1.3 + (floors - 1) * 2.4, 1.05, 2.4, wall);
    kgGrass(b, F, r, 0, w, 0.5 + r() * 0.2, door);
  });
  // (The lot runs PP_CORNER back from its outer corner; the rows' lots begin a little past that.)
  const [lx, lz] = map(3.85, 3.7), [fx, fz] = map(-0.3, -0.3), [bx, bz] = map(7.95, 7.95);
  // (Its walls are wide: twisted more than this, their flat triangles would bulge out to the sign's rim.)
  kgLean(b, n0, lx, B.y0, lz, kgJ(r, 0.02), kgJ(r, 0.02), kgJ(r, 0.005)); kgFit(b, n0, fx, bx, fz, bz);
  return dm.map(([m0, m1, ...d]) => kgDoorPt(b, m0, m1, d, B.y0));
}

// ---- Centre pieces --------------------------------------------------------------------------------
// The half-width of the band each centre piece folds out within (popup-buildings-town.ts PP_BAND).
export const KG_BAND = { clock: 4.0, market: 6.2, church: 5.0, flats: 5.9, theatre: 5.8, school: 7.6 };
// m: a centre piece's wall card's thickness, and how far it reaches past its face's sides and top.
export const KG_WALL_CARD = 0.07, KG_WALL_OVER = 0.24;
export type KgCentre = keyof typeof KG_BAND;
// A box of the stack: half-width a, from y0 to y1, its colour, and what goes on each face.
interface KgTier { a: number; y0: number; y1: number; col: number; wins: number; roof?: "tri"; roofCol?: number; roofH?: number }
// A centre piece at block B's middle: one spine piece of stacked boxes, each split at the middle lines,
// with cut-outs glued on all four faces, each split there too. Each face of a box first has its wall
// card (KG_WALL_CARD thick), cut wonky and a little wider and taller than the face, so its cut edges
// stand clear of the box's at the corners and along the top, as the row houses' cards do; whatever
// is glued on the face stands on that card.
export function kgCentre(c: PpCards, B: PpBlockRef, kind: KgCentre, r: () => number) {
  const b = c.b, X = B.x, Z = B.z, Y = B.y0;
  c.piece({ block: B, mech: ["spine", "spine"] });
  const w0 = kgPick(KG_WALLS, r), w1 = kgPick(KG_WALLS, r, w0), w2 = kgPick(KG_WALLS, r, w1), roofC = kgPick(KG_ROOFS, r, w0, w1);
  const tiers: KgTier[] =
    kind === "clock" ? [{ a: 3.2, y0: 0, y1: 7, col: w0, wins: 2 }, { a: 2.5, y0: 7, y1: 14, col: w1, wins: 0, roof: "tri", roofCol: roofC, roofH: 3.6 }]
    : kind === "church" ? [{ a: 4.4, y0: 0, y1: 5.5, col: w0, wins: 2, roof: "tri", roofCol: roofC, roofH: 3.2 }, { a: 1.6, y0: 5.5, y1: 11.5, col: w1, wins: 1, roof: "tri", roofCol: kgPick(KG_ROOFS, r, w1, roofC), roofH: 3.8 }]
    : kind === "school" ? [{ a: 6.6, y0: 0, y1: 5.2, col: w0, wins: 3, roof: "tri", roofCol: roofC, roofH: 3.4 }]
    : kind === "theatre" ? [{ a: 5.0, y0: 0, y1: 6.4, col: w0, wins: 0, roof: "tri", roofCol: roofC, roofH: 5.2 }]
    : kind === "market" ? [{ a: 5.4, y0: 0, y1: 3.4, col: w0, wins: 0, roof: "tri", roofCol: KG.red, roofH: 3.6 }]
    : [{ a: 5.0, y0: 0, y1: 4, col: w0, wins: 3 }, { a: 4.3, y0: 4, y1: 8, col: w1, wins: 3 }, { a: 3.6, y0: 8, y1: 12, col: w2, wins: 2 }, { a: 2.9, y0: 12, y1: 15, col: kgPick(KG_WALLS, r, w2), wins: 2, roof: "tri", roofCol: roofC, roofH: 3.4 }];
  const faces = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  tiers.forEach((T, ti) => {
    // (Each box above the first sits a little off the middle of the one under it, as a child stacks
    // them; X and Z are its middle.)
    const X = B.x + (ti ? kgJ(r, 0.3) : 0), Z = B.z + (ti ? kgJ(r, 0.3) : 0);
    ppQBox(b, B, X, Y + (T.y0 + T.y1) / 2, Z, 2 * T.a, T.y1 - T.y0, 2 * T.a, T.col);
    for (const [nx, nz] of faces) {
      // (The face's frame: its foot's middle o, U along it as seen from outside; at(d) is d proud of
      // the wall card's front.)
      const U: KgV3 = [nz, 0, -nx], at = (d: number): KgV3 => [X + nx * (T.a + KG_WALL_CARD + d), Y, Z + nz * (T.a + KG_WALL_CARD + d)];
      const H = T.y1 - T.y0, y0 = T.y0;
      // The wall card, cut wonky and glued on crooked: its foot on the panel (or a little down over
      // the box below), its top and sides about KG_WALL_OVER past the face's.
      {
        const w = T.a + KG_WALL_OVER, f = ti ? y0 - 0.12 : y0 + 0.002, top = T.y1 + KG_WALL_OVER, ang = kgJ(r, 0.02), vm = (y0 + top) / 2;
        const pts = [[-w + kgJ(r, 0.08), f], [w + kgJ(r, 0.08), f], [w + kgJ(r, 0.14), top + kgJ(r, 0.16)], [-w + kgJ(r, 0.14), top + kgJ(r, 0.16)]]
          .map(([u, v]) => [u * Math.cos(ang) - (v - vm) * Math.sin(ang), (ti || v > vm ? vm + u * Math.sin(ang) + (v - vm) * Math.cos(ang) : v)]);
        kgCutQ(b, B, [X + nx * (T.a + KG_WALL_CARD / 2), Y, Z + nz * (T.a + KG_WALL_CARD / 2)], U, pts, KG_WALL_CARD, T.col, false, true);
      }
      // Windows: rows of squares, a pair either side of the middle (never across it). They stand a cm
      // or two behind the door's front, turn about, since a door or a crooked neighbour can overlap one.
      if (T.wins) {
        const rows = Math.max(1, Math.floor((H - 0.5) / 2.2)), pw = Math.min(1.1, T.a / (T.wins + 0.5));
        for (let k = 0; k < rows; k++) for (let i = 0; i < T.wins; i++) for (const s of [-1, 1]) {
          if (ti === 0 && k === 0 && i === 0 && kind !== "flats") continue;   // (the door's place)
          const cu = s * (0.4 + pw / 2 + i * (T.a - 0.6) / T.wins), cv = y0 + (k + 0.6) * H / (rows + 0.2);
          if (Math.abs(cu) + pw / 2 > T.a - 0.2) continue;
          const ang = kgJ(r, 0.09), col = kgPick(KG_PANES, r, T.col);
          kgPane(b, at(KG_STEP - 0.01 * (1 + i % 2)), U, kgRect(r, cu, cv, pw, pw, 0.04, ang), KG_TG / 2, KG_T_WIN[i % 2], col);
        }
      }
      if (ti === 0) {
        // The door, split at the middle line, and the grass along the foot.
        const dw = kind === "market" ? 2.6 : 1.8, dh = Math.min(H * 0.62, kind === "school" ? 2.6 : 3.0), dc = kind === "theatre" ? KG.red : kgPick(KG_DOORS, r, T.col);
        kgCutQ(b, B, at(KG_STEP), U, kgRect(r, 0, dh / 2, dw, dh, 0.04), KG_TG, dc, false, true);
        { const [px, , pz] = at(KG_STEP + KG_TG / 2); ppQPrint(b, B, px, Y + dh / 2 + 0.02, pz, dw * 0.94, dh * 0.97, nx, nz, KG_T_DOOR, dc); }
        for (const [u0, u1] of kgAround(0, 2 * T.a, [0, dw])) kgCutQ(b, B, at(KG_STEP * 2.4), U, kgZig(r, (u0 + u1) / 2, 0, u1 - u0, 0.6, 0.45), KG_TG, KG.grass, true);   // (its front face alone, as kgGrass cuts it)
        if (kind === "theatre") {
          // Red curtains either side of the door, a big yellow star over it.
          for (const s of [-1, 1]) kgCut(b, at(KG_STEP * 2), U, KG_UP, [[s * (dw / 2 + 0.1), dh + 0.4], [s * (dw / 2 + 1.5), dh + 0.4], [s * (dw / 2 + 1.5), 0.05], [s * (dw / 2 + 0.6), 0.05]], KG_TG, KG.red, -1, false, false, true);
          kgCutQ(b, B, at(KG_STEP), U, kgStar(0, dh + 1.6, 1.2, kgJ(r, 0.2)), KG_TG, KG.yellow, false, true);
        }
        if (kind === "market") {
          // Bunting: a string of little triangles across the front.
          const n = 8, w = 2 * T.a - 0.6;
          for (let k = 0; k < n; k++) { const u0 = -w / 2 + k * w / n; if (u0 < 0 && u0 + w / n > 0) continue; kgCut(b, at(KG_STEP * 2), U, KG_UP, [[u0 + 0.05, H - 0.25], [u0 + w / n - 0.05, H - 0.25], [u0 + w / (2 * n), H - 0.95]], KG_TG, [KG.yellow, KG.blue, KG.green, KG.pink][k % 4], -1, false, false, true); }
        }
      }
      if (kind === "clock" && ti === 1) {
        // The clock: a white circle with its crayon face, its hands volvelles turning with time.
        const cv = y0 + H * 0.55, R = 1.7;
        kgCutQ(b, B, at(KG_STEP), U, kgDisc(r, 0, cv, R, 16, 0.02), KG_TG, KG.white, false, true);
        { const [px, , pz] = at(KG_STEP + KG_TG / 2); ppQPrint(b, B, px, Y + cv, pz, 2 * R, 2 * R, nx, nz, KG_T_CLOCK, KG.white); }
        const [hx, , hz] = at(KG_STEP + 0.08), axis = Math.atan2(nz, -nx), along = nx === 0;
        for (const [rate, len] of [[2 * Math.PI / 60, 1.25], [2 * Math.PI / 6, 0.9]] as const) {
          c.flap({ x: hx, y: Y + cv, z: hz, axis, fold: 0, kind: PP_VOLVELLE, rate });
          b.box(hx + nx * (rate > 0.5 ? 0.04 : 0), Y + cv + len / 2, hz + nz * (rate > 0.5 ? 0.04 : 0), along ? 0.2 : 0.05, len, along ? 0.05 : 0.2, rate > 0.5 ? KG.red : KG.black);
        }
        c.flap(null);
      }
    }
    // The roof: four triangles of paper folded up into a point over the box, as a paper roof is
    // folded, so it reads as one triangle on a square from any side and from above. Each face's
    // triangle is split at the middle line under it, and the point stands on both lines.
    if (T.roof === "tri") {
      // (The roof is a little too big and lopsided: each corner and each face's middle stray out and
      // up or down. The point and each face's middle stay on the middle lines.)
      const rh = (T.roofH ?? 3) * (1 + kgJ(r, 0.1)), rc = T.roofCol ?? roofC, w = T.a + 0.35, y = Y + T.y1 - 0.05, A: KgV3 = [B.x, y + rh, B.z];
      const corners: { sx: number; sz: number; at: KgV3 }[] = [], cAt = (sx: number, sz: number): KgV3 => {
        const made = corners.find((c) => c.sx === sx && c.sz === sz);
        if (made) return made.at;
        const at: KgV3 = [X + sx * (w + r() * 0.3), y + kgJ(r, 0.18), Z + sz * (w + r() * 0.3)];
        corners.push({ sx, sz, at });
        return at;
      };
      for (const [nx, nz] of faces) {
        const mw = w + r() * 0.2, m: KgV3 = [nx ? X + nx * mw : B.x, y + kgJ(r, 0.12), nz ? Z + nz * mw : B.z];
        const c0 = cAt(nx || -nz, nz || nx), c1 = cAt(nx || nz, nz || -nx);
        ppTriCard(b, c0, m, A, 0.05, rc); ppTriCard(b, m, c1, A, 0.05, rc);
        if (kind === "market") {
          // (A white triangle glued on each face of the red roof, a stripe of a market's awning.)
          const L = (p: KgV3, q: KgV3, k: number): KgV3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
          const n = Math.hypot(rh, w), off = (v: KgV3): KgV3 => [v[0] + nx * rh / n * 0.05, v[1] + w / n * 0.05, v[2] + nz * rh / n * 0.05];
          const pm = off(L(m, A, 0.1)), pA = off(L(m, A, 0.62)), p0 = off(L(L(m, c0, 0.5), A, 0.1)), p1 = off(L(L(m, c1, 0.5), A, 0.1));
          ppTriCard(b, p0, pm, pA, 0.03, KG.white); ppTriCard(b, pm, p1, pA, 0.03, KG.white);
        }
      }
      if (kind === "church" && ti === 1) {
        // A cross on the steeple's point, beside the middle line.
        const o: KgV3 = [X, Y, Z + 0.06];
        kgCut(b, o, [1, 0, 0], KG_UP, kgRect(r, 0.22, T.y1 + rh + 0.5, 0.2, 1.3, 0.01), 0.08, KG.yellow);
        kgCut(b, o, [1, 0, 0], KG_UP, kgRect(r, 0.22, T.y1 + rh + 0.7, 0.75, 0.2, 0.01), 0.08, KG.yellow);
      }
      if (kind === "theatre") kgCutQ(b, B, [X, Y, Z + 0.06], [1, 0, 0], kgStar(0, T.y1 + rh + 0.75, 0.85, kgJ(r, 0.2)), 0.08, KG.yellow);
    }
  });
  // A flag on a stick on the school, beside the middle lines.
  if (kind === "school") {
    const T = tiers[0], fx = X + 0.4, fz = Z + 0.4, top = T.y1 + (T.roofH ?? 3);
    b.box(fx, Y + (T.y1 + top + 1.6) / 2, fz, 0.12, top + 1.6 - T.y1, 0.12, KG.brown);
    kgCut(b, [fx, Y, fz + 0.08], [1, 0, 0], KG_UP, [[0.06, top + 1.6], [0.06, top + 0.6], [1.6, top + 1.1]], 0.06, KG.red);
  }
}

// ---- The park ---------------------------------------------------------------------------------------
// A park's lot (a PpRowMaker): a lollipop tree or two and flowers, one edge piece.
export function kgParkLot(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, _depth: number, e: 1 | -1, tall: number, r: () => number) {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, n = w > 4.4 ? 2 : 1;
  c.piece({ block: B, mech: ["edge", "edge"] });
  for (let i = 0; i < n; i++) kgLolly(b, x0 + w * (i + 0.5) / n + kgJ(r, 0.3), F + e * (1.6 + r() * 3), B.y0, Math.min(tall - 0.1, 4 + r() * 2.5), r);
  const F0: KgFace = { o: [xm, B.y0, F + e * 0.4], U: [-e, 0, 0], N: [0, 0, -e] };
  for (let k = 0; k < 3; k++) kgFlower(b, F0, r, (k - 1) * w * 0.3 + kgJ(r, 0.3), 0.8 + r() * 0.4, k * 0.05);
}
// A low hedge along a row's front from x0 to x1, its front at z = F, standing into the block in
// direction e, h tall, with flowers along its street face: what fills a row's gap at the middle of its
// side, where only something this low clears the fold.
export function kgHedge(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, e: 1 | -1, h: number, r: () => number, plain = false) {
  const b = c.b;
  c.piece({ block: B, mech: ["edge", "edge"] });
  const q: KgP2[] = [[x0 + kgJ(r, 0.1), F + e * 0.6], [x1 + kgJ(r, 0.1), F + e * 0.6], [x1, F + e * 1.7], [x0, F + e * 1.7]];
  const k = kgBox(b, B.y0, q, [h, h, h, h].map((v) => v + kgJ(r, 0.08)), r() < 0.5 ? KG.green : KG.grass, r, null);
  if (plain) return;   // (with no crayon flowers on it)
  const f = k.faces.reduce((a, g) => (g.N[2] * -e > a.N[2] * -e ? g : a));
  const n = Math.max(1, Math.floor((x1 - x0) / 1.2));
  for (let i = 0; i < n; i++) kgFlower(b, f, r, (i - (n - 1) / 2) * (x1 - x0) / n + kgJ(r, 0.2), h * (0.6 + r() * 0.3), KG_STEP);
}
// A park's middle: a blue paper pond and round flower beds lying flat on the panel, one flat piece per
// quarter (cut at the middle lines).
export function kgPond(c: PpCards, B: PpBlockRef, r: () => number) {
  const b = c.b, y = B.y0 + 0.007, o: KgV3 = [B.x, y, B.z], U: KgV3 = [1, 0, 0], V: KgV3 = [0, 0, -1];
  const pond = kgDisc(r, kgJ(r, 1.5), kgJ(r, 1.5), 5.5, 16, 0.08), beds = [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2 + 0.6 + kgJ(r, 0.3); return { p: kgDisc(r, Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1.6, 10), col: [KG.pink, KG.yellow, KG.red, KG.purple][k] }; });
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) {
    c.piece({ block: B, mech: ["flat", "flat"] });
    // (u is x - B.x; v is B.z - z.)
    const q = (p: KgP2[]) => kgHalf(kgHalf(p, 0, qx), 0, -qz, 1);
    kgCut(b, o, U, V, q(pond), 0.01, KG.blue);
    for (const bd of beds) kgCut(b, o, U, V, q(bd.p), 0.012, bd.col);
  }
}
