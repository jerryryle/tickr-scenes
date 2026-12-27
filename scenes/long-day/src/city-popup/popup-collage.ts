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
//
// What the scene does not need as code is a design, in src_world/designs/themes/popup-collage.ts.
import * as THREE from "three@0.187.0";
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { pcfSheet, ppEdgeOf } from "./popup-craft.ts";
import { ppPrintQuad } from "./popup-kit.ts";
import { KG } from "./popup-palette.ts";
import { ppLitTile, ppTile } from "./popup-print.ts";
import type { Batch } from "../geom.ts";
import { BATCH } from "../geom.ts";

// (No green walls or roofs: they would melt into the lawn and the grass round them.)
export const KG_WALLS = [KG.red, KG.yellow, KG.blue, KG.orange, KG.purple, KG.pink, KG.sky];
export const KG_ROOFS = [KG.red, KG.blue, KG.black, KG.brown, KG.purple, KG.orange];
export const KG_DOORS = [KG.brown, KG.blue, KG.red, KG.black, KG.purple, KG.green];
export const KG_PANES = [KG.cream, KG.white, KG.sky, KG.yellow];
// The crayons, as CSS.
const KGC_INK = "#2a2630", KGC_PINK = "#f47eb8", KGC_ORANGE = "#f7901e", KGC_YELLOW = "#ffd02a";
export const KG_TG = 0.06, KG_STEP = 0.05;   // m: the lowest a door the crew walk through may be.
export const KG_DOOR_H = 1.85;
export type KgV3 = [number, number, number];
export type KgP2 = number[];
export const KG_LAST = { wall: -1 };   // (the last wall colour picked in this block: ppBlock resets it, kgPick keeps neighbours apart)
// A colour from list `a` that is none of `not`, and not the previous wall's.
export function kgPick(a: number[], r: () => number, ...not: number[]) {
  const ok = a.filter((c) => !not.includes(c) && c !== KG_LAST.wall);
  return ok[Math.floor(r() * ok.length)] ?? a[0];
}
// Notes `col` as the last wall colour, for a building drawn outside this file (popup-town.ts).
export function kgWalled(col: number) { KG_LAST.wall = col; }

// ---- The cut-out ---------------------------------------------------------------------------------
// A cut-out: polygon pts (u, v) in the plane through o spanned by U and V (unit vectors; its front
// faces U x V), `t` thick, its faces in `col` toned as a sheet. Its cut edge is a rim: the outline
// grown KG_RIM, lying 4 mm before the back face and facing the front (in the back face's own plane
// it would flicker against the front of the card it is glued on), in `col` dyed or in `edge`. The
// rim is a card's corners less two in triangles, where a strip round its edge would be twice its
// corners, and on the board the outline reads as the edge did. It casts its shadow from its front
// face alone (Batch.unshaded): squashed onto the page, the back face and the rim fall where the
// front face's shadow already lies.
// `tagged`: its faces carry the batch's aux (a lamp's glow, as Batch.tri's tagged does).
// `one`: the cut-out is its front face alone, for a card whose back and cut edge never show (a
// box's wall, kgBox, or grass standing in front of its wall, kgGrass).
// `glued`: the cut-out has no back face, for a card glued flat on another, which hides its back (an
// awning on a wall, a centre piece's wall card on its box).
// A dry build (BATCH.dry, city.ts pavementObstacles) writes nothing, so the cut-out returns before
// it triangulates.
export function kgCut(b: Batch, o: KgV3, U: KgV3, V: KgV3, pts: KgP2[], t: number, col: number, edge = -1, tagged = false, one = false, glued = false) {
  if (pts.length < 3 || BATCH.dry) return;
  col = pcfSheet(col, o[0], o[1], o[2]); if (edge < 0) edge = ppEdgeOf(col);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
  if (area < 0) pts = pts.slice().reverse();
  const N: KgV3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], dy = b.dy;
  const P = (p: KgP2, s: number): KgV3 => [o[0] + U[0] * p[0] + V[0] * p[1] + N[0] * s, o[1] + dy + U[1] * p[0] + V[1] * p[1] + N[1] * s, o[2] + U[2] * p[0] + V[2] * p[1] + N[2] * s];
  const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
  const h = t / 2, nN: KgV3 = [-N[0], -N[1], -N[2]];
  for (const [i, j, k] of tris) b.tri(...P(pts[i], h), ...P(pts[j], h), ...P(pts[k], h), col, N, tagged);
  if (one) return;
  const n0 = b.mark();
  // (The rim's corners move out along their mitres, KG_RIM from each side.)
  const rim = pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length];
    const n1 = kgOut(a, p), n2 = kgOut(p, c), mu = n1[0] + n2[0], mv = n1[1] + n2[1], ml = Math.hypot(mu, mv) || 1;
    const k = KG_RIM / Math.max(0.5, (mu * n1[0] + mv * n1[1]) / ml) / ml;
    return [p[0] + mu * k, p[1] + mv * k];
  });
  const e = -h + Math.min(h, 0.004);
  for (const [i, j, k] of tris) b.tri(...P(rim[i], e), ...P(rim[j], e), ...P(rim[k], e), edge, N, tagged);
  if (!glued) for (const [i, j, k] of tris) b.tri(...P(pts[i], -h), ...P(pts[j], -h), ...P(pts[k], -h), col, nN, tagged);
  b.unshaded(n0);
}
// m: how far a cut-out's rim reaches past its outline.
const KG_RIM = 0.035;
// (The unit outward normal of the edge from p to q of an anticlockwise outline.)
function kgOut(p: KgP2, q: KgP2): KgP2 { const du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1; return [dv / l, -du / l]; }
// (Polygon pts cut by the line u = uc (or v = uc, axis 1), the part where (u - uc) * side > 0, a few
// mm short of it.)
export function kgHalf(pts: KgP2[], uc: number, side: number, axis = 0): KgP2[] {
  const out: KgP2[] = [], g = 0.003, f = (p: KgP2) => (p[axis] - uc) * side - g;
  for (let i = 0; i < pts.length; i++) {
    const A = pts[i], Bq = pts[(i + 1) % pts.length], fa = f(A), fb = f(Bq);
    if (fa >= 0) out.push(A);
    if ((fa >= 0) !== (fb >= 0)) { const s = fa / (fa - fb); out.push([A[0] + (Bq[0] - A[0]) * s, A[1] + (Bq[1] - A[1]) * s]); }
  }
  return out;
}

// ---- Shapes, in (u, v): a child's scissors ----------------------------------------------------------
export const kgJ = (r: () => number, a: number) => (r() * 2 - 1) * a;
// A wonky rectangle w x h about (cu, cv), each corner strayed up to j, turned `ang`.
export function kgRect(r: () => number, cu: number, cv: number, w: number, h: number, j = 0.08, ang = 0): KgP2[] {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => {
    const x = u + kgJ(r, j), y = v + kgJ(r, j);
    return [cu + c * x - s * y, cv + s * x + c * y];
  });
}
// A circle of radius rad about (cu, cv) in n snips.
export function kgDisc(r: () => number, cu: number, cv: number, rad: number, n = 12, j = 0.03): KgP2[] {
  const a0 = r() * Math.PI;
  return Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n, rr = rad * (1 + kgJ(r, j)); return [cu + rr * Math.cos(a), cv + rr * Math.sin(a)]; });
}
// A five-pointed star of radius rad about (cu, cv).
export function kgStar(cu: number, cv: number, rad: number, ang = 0): KgP2[] {
  return Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + ang + i * Math.PI / 5, rr = i % 2 ? rad * 0.45 : rad; return [cu + rr * Math.cos(a), cv + rr * Math.sin(a)]; });
}
// A strip w wide and h tall at the bottom, its top cut in zigzag teeth about `tooth` wide.
export function kgZig(r: () => number, cu: number, v0: number, w: number, h: number, tooth = 0.4): KgP2[] {
  const n = Math.max(2, Math.round(w / tooth)), tw = w / n, pts: KgP2[] = [[cu - w / 2, v0], [cu + w / 2, v0]];
  for (let i = n; i >= 0; i--) {
    pts.push([cu - w / 2 + i * tw, v0 + h * 0.55]);
    if (i > 0) pts.push([cu - w / 2 + (i - 0.5) * tw, v0 + h * (0.85 + 0.15 * r())]);
  }
  return pts;
}

// ---- Crayon tiles ----------------------------------------------------------------------------------
// A window: a fat crayon frame and a cross of two strokes, curtains of coloured paper glued in the
// top corners (pink, or orange).
export const KG_T_WIN = [KGC_PINK, KGC_ORANGE].map((cur, k) => ppLitTile(`kg window ${k}`, (p) => {
  p.poly([[16, 16], [58, 16], [16, 74]], cur); p.poly([[112, 16], [70, 16], [112, 74]], cur);
  p.crayon([[10, 10], [118, 11], [117, 118], [11, 117], [10, 10]], KGC_INK, 15);
  p.crayon([[64, 12], [63, 116]], KGC_INK, 12); p.crayon([[12, 63], [116, 65]], KGC_INK, 12);
}));
// A door: a crayon outline up both sides and over the top, and a fat round yellow knob.
export const KG_T_DOOR = ppTile("kg door", (p) => {
  p.crayon([[12, 128], [11, 10], [117, 12], [116, 128]], KGC_INK, 15);
  p.disc(92, 74, 11, KGC_YELLOW); p.crayon([[86, 66], [99, 67], [99, 82], [85, 81], [86, 66]], KGC_INK, 5);
});
// A clock face: a crayon ring, a fat dot at each quarter.
export const KG_T_CLOCK = ppTile("kg clock", (p) => {
  const ring: number[][] = [];
  for (let i = 0; i <= 24; i++) { const a = i * Math.PI / 12; ring.push([64 + 54 * Math.cos(a), 64 + 54 * Math.sin(a)]); }
  p.crayon(ring, KGC_INK, 12);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, rr = i % 3 ? 40 : 38; p.disc(64 + rr * Math.cos(a), 64 + rr * Math.sin(a), i % 3 ? 4 : 8, KGC_INK); }
});
// A glued-on pane: a print of `tile` over `col` on the wonky rectangle q (four corners (u, v) as
// kgRect gives them) in the upright plane through o along U, lifted `off` in front of it. The pane is
// one print with no cut-out under it, and it casts no shadow, since the card it is glued on casts
// one where it lies.
export function kgPane(b: Batch, o: KgV3, U: KgV3, q: KgP2[], off: number, tile: number, col: number) {
  const W = (p: KgP2) => [o[0] + U[0] * p[0], o[1] + p[1], o[2] + U[2] * p[0]], n0 = b.mark();
  ppPrintQuad(b, W(q[0]), W(q[1]), W(q[2]), W(q[3]), tile, col, 1, 1, off);
  b.unshaded(n0);
}

// ---- Glued-on pieces, on an upright card facing a street ---------------------------------------------
// (Each takes the card's frame: o on the card's front face at its foot, U along it, V up; d is how far
// proud of that face it stands.)
export interface KgFace { o: KgV3; U: KgV3; N: KgV3 }
export const kgAt = (F: KgFace, d: number): KgV3 => [F.o[0] + F.N[0] * d, F.o[1], F.o[2] + F.N[2] * d];
export const KG_UP: KgV3 = [0, 1, 0];
// A window square w across at (cu, cv), a bit crooked, printed with its crayon frame.
export function kgWindow(b: Batch, F: KgFace, r: () => number, cu: number, cv: number, w: number, wall: number, d = KG_STEP) {
  const ang = kgJ(r, 0.09), col = kgPick(KG_PANES, r, wall);
  kgPane(b, kgAt(F, d), F.U, kgRect(r, cu, cv, w, w, 0.04, ang), KG_TG / 2, KG_T_WIN[r() < 0.5 ? 0 : 1], col);
}
// A door w x h standing on the card's foot at cu, printed with its outline and knob.
// It gives the door's width, height and colour (kgDoorPt).
export function kgDoor(b: Batch, F: KgFace, r: () => number, cu: number, w: number, h: number, wall: number, col = -1, d = KG_STEP): number[] {
  const ang = kgJ(r, 0.04);
  if (col < 0) col = kgPick(KG_DOORS, r, wall);
  kgPane(b, kgAt(F, d), F.U, kgRect(r, cu, h / 2 + 0.02, w, h, 0.04, ang), KG_TG / 2, KG_T_DOOR, col);
  return [w, h, col];
}
// A strip of zigzag grass w across along the card's foot at cu, h tall. With a door (its middle du
// and width dw) the strip stops short of it either side, so the door stands clear. The strip is its
// front face alone (kgCut's `one`): it stands just in front of its wall, which hides its back.
export function kgGrass(b: Batch, F: KgFace, r: () => number, cu: number, w: number, h: number, door: [number, number] | null = null, d = KG_STEP * 2.4) {
  const col = r() < 0.6 ? KG.grass : KG.lime;
  for (const [u0, u1] of kgAround(cu, w, door)) kgCut(b, kgAt(F, d), F.U, KG_UP, kgZig(r, (u0 + u1) / 2, 0, u1 - u0, h, 0.42), KG_TG, col, -1, false, true);
}
// The stretches of [cu - w/2, cu + w/2] either side of a door (du, dw) with 0.12 m to spare, each
// at least 0.3 m long; the whole stretch with no door.
export function kgAround(cu: number, w: number, door: [number, number] | null): [number, number][] {
  const a = cu - w / 2, z = cu + w / 2;
  if (!door) return [[a, z]];
  const d0 = door[0] - door[1] / 2 - 0.12, d1 = door[0] + door[1] / 2 + 0.12;
  return ([[a, Math.min(z, d0)], [Math.max(a, d1), z]] as [number, number][]).filter(([u0, u1]) => u1 - u0 >= 0.3);
}
// A flower at cu, h tall: a green stalk, a ring of petal circles and a dot in the middle.
export function kgFlower(b: Batch, F: KgFace, r: () => number, cu: number, h: number, d: number) {
  const o = kgAt(F, d), pr = 0.17 + r() * 0.05, petal = [KG.red, KG.pink, KG.yellow, KG.purple, KG.orange, KG.white][Math.floor(r() * 6)];
  kgCut(b, o, F.U, KG_UP, kgRect(r, cu, h / 2, 0.09, h, 0.02), 0.04, KG.green);
  kgCut(b, o, F.U, KG_UP, [[cu, h * 0.45], [cu + 0.35, h * 0.62], [cu + 0.05, h * 0.55]], 0.04, KG.green);
  for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + 0.3; kgCut(b, [o[0] + F.N[0] * 0.03, o[1], o[2] + F.N[2] * 0.03], F.U, KG_UP, kgDisc(r, cu + Math.cos(a) * pr * 1.3, h + Math.sin(a) * pr * 1.3, pr, 8), 0.04, petal); }
  kgCut(b, [o[0] + F.N[0] * 0.07, o[1], o[2] + F.N[2] * 0.07], F.U, KG_UP, kgDisc(r, cu, h, pr * 0.9, 8), 0.04, petal === KG.yellow ? KG.orange : KG.yellow);
}
// A cotton-wool puff of smoke at (x, y, z), r across.
export function kgPuff(b: Batch, x: number, y: number, z: number, rad: number, r: () => number) {
  b.ico(x, y, z, rad, KG.white, 0.8, r() * 6);
  b.ico(x + rad * 0.8, y + rad * 0.55, z, rad * 0.8, KG.white, 0.8, r() * 6);
  b.ico(x - rad * 0.5, y + rad * 0.9, z, rad * 0.6, KG.white, 0.8, r() * 6);
}

// ---- The paper box -----------------------------------------------------------------------------------
// A box a child folded from construction paper: four walls standing on a footprint that is not quite
// square, each wall one cut-out in the box's colour, with a prism roof of one loud colour, a little
// too big and lopsided, or a flat lid. The box is closed, so its walls and lid are their outer faces
// alone (kgCut's `one`): their insides and cut edges never show. Its parts:
// 1. The footprint q is four corners (x, z) going round the box, the outer faces' corners; wall i
//    runs from corner i to corner i + 1, and hs[i] is how tall the box stands at corner i.
// 2. With a roof, walls `gable` and `gable` + 2 are pentagons whose apexes carry the ridge, and the
//    other two walls each carry a slope from their top edge up to the ridge, reaching `over` of the way
//    further down past the eaves and 0.35 m past each gable.
// 3. Without one, the walls stand to a level top (the mean of hs) and a lid closes it.
// It gives each wall's face (o at the middle of its foot on its outer face, U along it, N outward),
// its length, and the roof's slopes as [eave, eave, ridge, ridge] so that a chimney can stand on one.
export interface KgRoof { h: number; col: number; gable: number; over?: number }
export interface KgBox { faces: KgFace[]; len: number[]; slopes: KgV3[][] }
export function kgBox(b: Batch, y0: number, q: KgP2[], hs: number[], col: number, r: () => number, roof: KgRoof | null): KgBox {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cz = q.reduce((s, p) => s + p[1], 0) / 4, t = 0.1;
  if (!roof) { const m = hs.reduce((s, h) => s + h, 0) / 4; hs = [m, m, m, m]; }
  const faces: KgFace[] = [], len: number[] = [], apex: KgV3[] = [];
  for (let i = 0; i < 4; i++) {
    const P = q[i], Q = q[(i + 1) % 4], L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), M: KgV3 = [(P[0] + Q[0]) / 2, y0, (P[1] + Q[1]) / 2];
    // (N is the wall's outward normal; U = (Nz, 0, -Nx), so that U x up = N as on every card.)
    let N: KgV3 = [-(Q[1] - P[1]) / L, 0, (Q[0] - P[0]) / L];
    if (N[0] * (M[0] - cx) + N[2] * (M[2] - cz) < 0) N = [-N[0], 0, -N[2]];
    const U: KgV3 = [N[2], 0, -N[0]], uP = (P[0] - M[0]) * U[0] + (P[1] - M[2]) * U[2];
    // (The wall's ends are the footprint's corners, where its neighbours' outer faces meet it.)
    const [uA, hA, uB, hB] = uP < 0 ? [uP, hs[i], -uP, hs[(i + 1) % 4]] : [-uP, hs[(i + 1) % 4], uP, hs[i]];
    const pts: KgP2[] = [[uA, 0.002], [uB, 0.002], [uB, hB]];
    if (roof && (i === roof.gable || i === roof.gable + 2)) {
      const au = kgJ(r, L * 0.13), ah = (hA + hB) / 2 + roof.h * (1 + kgJ(r, 0.16));
      pts.push([au, ah]); apex[i] = [M[0] + U[0] * au, y0 + ah, M[2] + U[2] * au];
    }
    pts.push([uA, hA]);
    kgCut(b, [M[0] - N[0] * t / 2, y0, M[2] - N[2] * t / 2], U, KG_UP, pts, t, col, -1, false, true);
    faces.push({ o: M, U, N }); len.push(L);
  }
  const slopes: KgV3[][] = [];
  if (roof) {
    const g = roof.gable, A0 = apex[g], A2 = apex[g + 2], over = roof.over ?? 0.22, rl = Math.hypot(A2[0] - A0[0], A2[2] - A0[2]);
    const R: KgV3 = [(A2[0] - A0[0]) / rl * 0.35, 0, (A2[2] - A0[2]) / rl * 0.35];
    // (A point at the gable-g end moves out by -R, one at the other end by +R.)
    const out = (p: KgV3, end: number): KgV3 => [p[0] + R[0] * end, p[1], p[2] + R[2] * end];
    for (const s of [g + 1, (g + 3) % 4]) {
      // (Slope s runs from corner s to corner s + 1; the ridge's end over each corner is the apex of
      // the gable wall that corner belongs to.)
      const ends = [s, (s + 1) % 4], nearA = ends.map((k) => (k === g || k === (g + 1) % 4 ? A0 : A2)), sign = nearA.map((A) => (A === A0 ? -1 : 1));
      const E = ends.map((k, j): KgV3 => { const A = nearA[j], e: KgV3 = [q[k][0], y0 + hs[k], q[k][1]]; return out([e[0] + (e[0] - A[0]) * over, e[1] + (e[1] - A[1]) * over, e[2] + (e[2] - A[2]) * over], sign[j]); });
      const Ar = nearA.map((A, j) => out([A[0], A[1] + 0.03, A[2]], sign[j]));
      const sl = [E[0], E[1], Ar[1], Ar[0]];
      kgSlope(b, sl, 0.09, roof.col); slopes.push(sl);
    }
  } else kgCut(b, [0, y0 + hs[0] - t / 2, 0], [1, 0, 0], [0, 0, -1], q.map(([x, z]) => [x, -z]), t, col, -1, false, true);
  return { faces, len, slopes };
}
// A roof slope: a card `t` thick on the four corners p, in order round it. Each face is two
// triangles, so the corners need not lie in one plane. It is toned and edged as a cut-out, and casts
// its shadow from its top face alone (kgCut). Its rim is the slope grown KG_RIM * 1.4 out at each
// corner, at its underside, facing up.
export function kgSlope(b: Batch, p: KgV3[], t: number, col: number) {
  if (BATCH.dry) return;
  col = pcfSheet(col, p[0][0], p[0][1], p[0][2]);
  const edge = ppEdgeOf(col), d = (i: number, j: number) => [0, 1, 2].map((k) => p[i][k] - p[j][k]);
  // (The normal is the diagonals' cross product, turned up and made t / 2 long.)
  const a = d(2, 0), c = d(3, 1);
  let n: KgV3 = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const l = (n[1] < 0 ? -2 : 2) * (Math.hypot(...n) || 1) / t; n = [n[0] / l, n[1] / l, n[2] / l];
  const F = (i: number, s: number): KgV3 => [p[i][0] + n[0] * s, p[i][1] + n[1] * s, p[i][2] + n[2] * s], nN: KgV3 = [-n[0], -n[1], -n[2]];
  b.tri(...F(0, 1), ...F(1, 1), ...F(2, 1), col, n); b.tri(...F(0, 1), ...F(2, 1), ...F(3, 1), col, n);
  const n0 = b.mark();
  b.tri(...F(0, -1), ...F(1, -1), ...F(2, -1), col, nN); b.tri(...F(0, -1), ...F(2, -1), ...F(3, -1), col, nN);
  const m = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4);
  const G = (i: number): KgV3 => { const q = F(i, -1), d = [0, 1, 2].map((k) => p[i][k] - m[k]), l = Math.hypot(...d) || 1; return [q[0] + d[0] / l * KG_RIM * 1.4, q[1] + d[1] / l * KG_RIM * 1.4, q[2] + d[2] / l * KG_RIM * 1.4]; };
  b.tri(...G(0), ...G(1), ...G(2), edge, n); b.tri(...G(0), ...G(2), ...G(3), edge, n);
  b.unshaded(n0);
}
// Leans what was drawn since mark n0 as a child's box leans: each point at height h over y0 moves
// (kx, kz) h sideways and turns tw h radians about the upright line through (cx, cz). (The normals
// keep; the lean is a few degrees.)
export function kgLean(b: Batch, n0: number, cx: number, y0: number, cz: number, kx: number, kz: number, tw: number) {
  const P = b.view().pos;
  for (let o = n0 * 3; o < P.length; o += 3) {
    const h = P[o + 1] - y0, c = Math.cos(tw * h), s = Math.sin(tw * h), x = P[o] - cx, z = P[o + 2] - cz;
    P[o] = cx + c * x + s * z + kx * h; P[o + 2] = cz - s * x + c * z + kz * h;
  }
}
// Squeezes what was drawn since mark n0 into its lot, x0 to x1 and z0 to z1: along each axis where it
// reaches past, every point moves towards the lot's middle line by the one factor that brings it in.
// (A row piece that stays in its lot open cannot meet its neighbours folded: popup-cards.ts.)
export function kgFit(b: Batch, n0: number, x0: number, x1: number, z0: number, z1: number) {
  const P = b.view().pos;
  for (const [a, lo, hi] of [[0, Math.min(x0, x1), Math.max(x0, x1)], [2, Math.min(z0, z1), Math.max(z0, z1)]]) {
    let mn = Infinity, mx = -Infinity;
    for (let o = n0 * 3 + a; o < P.length; o += 3) { mn = Math.min(mn, P[o]); mx = Math.max(mx, P[o]); }
    const c = (lo + hi) / 2, k = Math.min(1, mx > c ? (hi - c) / (mx - c) : 1, mn < c ? (c - lo) / (c - mn) : 1);
    if (k < 1) for (let o = n0 * 3 + a; o < P.length; o += 3) P[o] = c + (P[o] - c) * k;
  }
}
// A wonky footprint: a box bw across and bd deep in a lot's frame, its front's middle at (cu, d0), each
// corner strayed up to j and the whole turned `ang`, front wall first; `map` takes (u, d) to (x, z).
export function kgFoot(r: () => number, map: (u: number, d: number) => KgP2, cu: number, d0: number, bw: number, bd: number, j: number, ang: number): KgP2[] {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-bw / 2, 0], [bw / 2, 0], [bw / 2, bd], [-bw / 2, bd]].map(([u, d]) => {
    const x = u + kgJ(r, j), y = d - bd / 2 + kgJ(r, j);
    return map(cu + c * x - s * y, d0 + bd / 2 + s * x + c * y);
  });
}
// A chimney on a slope [eave, eave, ridge, ridge]: a little box stuck on halfway up at fraction f
// along, leaning, `ch` above the roof, and its cotton-wool puff if it fits under `top`.
export function kgChimney(b: Batch, sl: KgV3[], f: number, ch: number, top: number, roof: number, r: () => number) {
  const L = (p: KgV3, q2: KgV3, k: number): KgV3 => [p[0] + (q2[0] - p[0]) * k, p[1] + (q2[1] - p[1]) * k, p[2] + (q2[2] - p[2]) * k];
  const P = L(L(sl[0], sl[1], f), L(sl[3], sl[2], f), 0.5), rotY = Math.atan2(-(sl[1][2] - sl[0][2]), sl[1][0] - sl[0][0]);
  const h = ch + 0.6, lean = kgJ(r, 0.2) || 0.1, col = pcfSheet(kgPick([KG.brown, KG.red, KG.black, KG.orange, KG.yellow], r, roof), P[0], P[1], P[2]);
  b.boxR(P[0], P[1] + h / 2 - 0.5, P[2], 0.6, h, 0.6, col, 0, rotY, lean);
  const py = P[1] + ch + 0.45;
  if (py + 0.75 <= top) kgPuff(b, P[0] - Math.sin(lean) * h * 0.6 * Math.cos(rotY), py, P[2] + Math.sin(lean) * h * 0.6 * Math.sin(rotY), 0.38, r);
}
// Where the point (x, z) falls along face F, as a u on it: the door goes where the lot's door spot is
// (popup-buildings-town.ts ppBlock's fronts), so a delivery opens it.
export const kgUOf = (F: KgFace, x: number, z: number) => (x - F.o[0]) * F.U[0] + (z - F.o[2]) * F.U[2];
// Where the door drawn from mark m0 to mark m1 stands in plan once its box has leaned and been
// squeezed into its lot: the middle of its cut-out's points, on its wall. The lot's door spot goes
// there (popup-buildings-town.ts ppBlock), so that the delivery's door is the one glued on the wall.
// It gives [x, z, half width, height, colour, sill], the rest from kgDoor's `d` and the sill from
// `y`, the foot of the box it is glued on, so a delivery opens a doorway the paper door's size.
export function kgDoorPt(b: Batch, m0: number, m1: number, d: number[], y: number): KgP2 {
  const P = b.view().pos;
  let x = 0, z = 0;
  for (let i = m0; i < m1; i++) { x += P[i * 3]; z += P[i * 3 + 2]; }
  return [x / (m1 - m0), z / (m1 - m0), d[0] / 2, d[1], d[2], y + 0.02];
}
// Windows across a face L long between heights v0 and v1: n in a row, each pw across, in rows every
// `step` up; they keep 0.3 m clear of the face's ends.
export function kgWindowRows(b: Batch, F: KgFace, r: () => number, L: number, v0: number, v1: number, pw: number, step: number, wall: number) {
  const n = Math.max(1, Math.min(3, Math.floor((L - 0.6) / (pw + 0.6))));
  for (let v = v0; v <= v1 + 0.01; v += step) for (let i = 0; i < n; i++) kgWindow(b, F, r, (i - (n - 1) / 2) * (L - 0.6) / n + kgJ(r, 0.12), v + kgJ(r, 0.08), pw, wall);
}

// ---- The row house ---------------------------------------------------------------------------------
// A row building on block B (popup-buildings-town.ts PpRowMaker): the lot from x0 to x1, its front at
// z = F, `depth` back into the block in direction e, nothing taller than `tall`. A paper box with its
// roof, its door, windows and grass glued on the street face and windows and grass on the sides,
// a taller box or a lollipop tree behind it on a lot 4.6 m tall or more, or a stack of flats on a tall
// lot. With `mech` "spine" it is a house in a quarter's middle, which takes its lot's whole depth. It
// gives where its door stands (kgDoorPt).
export function kgHouse(c: PpCards, B: PpBlockRef, x0: number, x1: number, F: number, depth: number, e: 1 | -1, tall: number, r: () => number, mech: "edge" | "spine" = "edge"): KgP2 {
  const b = c.b, w = x1 - x0, xm = (x0 + x1) / 2, top = B.y0 + tall;
  // (The street faces -e; in the lot's frame u runs along -e x, x = xm - e u, and d back from F.)
  const map = (u: number, d: number): KgP2 => [xm - e * u, F + e * d];
  c.piece({ block: B, mech: [mech, mech] });
  const wall = kgPick(KG_WALLS, r); kgWalled(wall);
  const n0 = b.mark(), [lx, lz] = map(0, 2), lean = () => { kgLean(b, n0, lx, B.y0, lz, kgJ(r, 0.04), kgJ(r, 0.04), kgJ(r, 0.014)); kgFit(b, n0, x0, x1, F - e * 0.3, F + e * depth); };
  const front = (k: KgBox) => k.faces[0], sides = (k: KgBox) => [k.faces[1], k.faces[3]];
  let dm0 = 0, dm1 = 0, dd: number[] = [];   // (the door's marks and look: kgDoorPt)
  // The box behind: a taller house in another colour, or a lollipop tree, where there is height for it.
  // (A spine house stands on a lot of its own in a quarter's middle: it takes the whole depth, no box behind.)
  const own = mech === "spine", backD = own ? depth - 0.4 : Math.min(depth * 0.6, 4.7);
  if (!own && tall >= 4.6) {
    const bw = Math.min(w - 0.5, 2.6 + r() * 1.2), bu = (w - bw) / 2 * (r() * 2 - 1) * 0.7, bh = tall - 0.1 - r() * 1.2, col = kgPick(KG_WALLS, r, wall);
    if (r() < 0.85) {
      const bd = Math.min(3.0, depth - backD - 0.4), rh = Math.min(1.6, bd * 0.5), hw = bh - rh - 0.1;
      const k = kgBox(b, B.y0, kgFoot(r, map, bu, backD, bw, bd, 0.1, kgJ(r, 0.05)), [0, 1, 2, 3].map(() => hw + kgJ(r, 0.1)), col, r, { h: rh, col: kgPick(KG_ROOFS, r, col), gable: 1 });
      kgWindowRows(b, front(k), r, k.len[0], 1.6, hw - 1.0, 0.8, 1.7, col);
      for (const S of sides(k)) kgWindowRows(b, S, r, k.len[1], 2.2, hw - 1.0, 0.75, 1.9, col);
    } else kgLolly(b, xm - e * bu, F + e * (backD + 1.2), B.y0, Math.min(bh, 6.5), r, false);
  }
  if (tall >= 7.6 && r() < 0.45) {
    // Flats: boxes stacked one on another, each a little smaller and off the last, with rows of
    // windows round them and a flag on top.
    let y = 0, prev = wall;
    const n = tall >= 9.2 ? 3 : 2, sh = Math.min(3.1, (tall - 0.4) / n);
    for (let k = 0; k < n; k++) {
      const col = k ? kgPick(KG_WALLS, r, prev) : wall, sw = Math.min(w - 0.3, (w - 0.35) * (1 - 0.1 * k)), sd = Math.min(backD - 0.6, 3.8) * (1 - 0.1 * k);
      const bx = kgBox(b, B.y0 + y, kgFoot(r, map, kgJ(r, 0.18), 0.3 + k * 0.15, sw, sd, 0.1, kgJ(r, 0.04)), [sh, sh, sh, sh], col, r, null);
      const nw = sw > 3.6 ? 3 : 2, pw = Math.min(0.95, sw / nw - 0.3), fF = front(bx), du = kgUOf(fF, xm, F);
      for (let i = 0; i < nw; i++) { const cu = (i - (nw - 1) / 2) * sw / nw; if (k === 0 && Math.abs(cu - du) < pw / 2 + 0.7) continue; kgWindow(b, fF, r, cu + kgJ(r, 0.08), sh * (k ? 0.5 : 0.62), pw, col); }
      for (const S of sides(bx)) kgWindowRows(b, S, r, bx.len[1], sh * (k ? 0.5 : 0.62), sh * 0.62, Math.min(0.85, pw), 9, col);
      if (k === 0) {
        dm0 = b.mark(); dd = kgDoor(b, fF, r, du, 1.1, Math.min(2.0, Math.max(sh * 0.62, KG_DOOR_H)), wall); dm1 = b.mark();
        kgGrass(b, fF, r, 0, bx.len[0] + 0.1, 0.55 + r() * 0.2, [du, 1.1]);
        for (const S of sides(bx)) kgGrass(b, S, r, 0, bx.len[1], 0.5 + r() * 0.2);
      }
      prev = col; y += sh;
    }
    if (y + 1.6 <= tall) {   // a flag on a stick on top
      const fu = kgJ(r, 0.6), [fx, fz] = map(fu, 0.3 + 1.6), o: KgV3 = [fx, B.y0 + y, fz];
      kgCut(b, o, [-e, 0, 0], KG_UP, kgRect(r, 0, 0.75, 0.09, 1.5, 0.01), 0.05, KG.brown);
      kgCut(b, o, [-e, 0, 0], KG_UP, [[0.04, 1.5], [0.04, 0.95], [0.8, 1.25]], 0.07, kgPick([KG.red, KG.yellow, KG.blue], r));
    }
    lean(); return kgDoorPt(b, dm0, dm1, dd, B.y0);
  }
  // A house: a box with a big prism roof, its ridge along the street or running back from it, a door to
  // halfway up, windows, a chimney and its puff.
  const ww = Math.min(w - 0.7, w * (0.74 + r() * 0.08)), wu = kgJ(r, (w - ww) / 2 * 0.5), wd = Math.min(backD - 0.7, 3.3 + r() * 0.7);
  const gable = r() < 0.5 ? 0 : 1, span = gable ? wd : ww, roof = kgPick(KG_ROOFS, r, wall);
  // (On a low lot the roof gives way so the wall is KG_DOOR_H and a little more: the crew walk in.)
  const rH = Math.min(3.0, span * (0.5 + r() * 0.18), tall * 0.42, tall - KG_DOOR_H - 0.6), wH = Math.min(4.0, tall - rH - 0.25, 2.9 + r() * 1.1);
  const k = kgBox(b, B.y0, kgFoot(r, map, wu, 0.3, ww, wd, 0.2, kgJ(r, 0.06)), [0, 1, 2, 3].map(() => wH + kgJ(r, 0.2)), wall, r, { h: rH, col: roof, gable, over: 0.2 + r() * 0.08 });
  const fF = front(k), L = k.len[0];
  // (The chimney: on a slope a quarter or three quarters along, leaning.)
  const ch = Math.min(1.1, tall - wH - rH * 0.5 - 0.6);
  if (ch > 0.4) kgChimney(b, k.slopes[r() < 0.5 ? 0 : 1], r() < 0.5 ? 0.3 : 0.7, ch, top, roof, r);
  // The door, to about halfway up but never lower than KG_DOOR_H, and windows either side or above.
  const dw = Math.min(1.25, L * 0.3), dh = Math.min(2.3, Math.max(wH * 0.6, Math.min(KG_DOOR_H, wH - 0.3))), du = kgUOf(fF, xm, F), pw = Math.min(1.05, L * 0.26);
  dm0 = b.mark(); dd = kgDoor(b, fF, r, du, dw, dh, wall); dm1 = b.mark();
  for (const s of [-1, 1]) {
    const u = du + s * (dw / 2 + 0.3 + pw / 2);
    if (Math.abs(u) + pw / 2 < L / 2 - 0.15) kgWindow(b, fF, r, u, Math.min(wH - pw / 2 - 0.35, dh * 0.62), pw, wall);
  }
  if (wH > dh + pw + 0.6) kgWindow(b, fF, r, du + kgJ(r, 0.2), dh + 0.3 + pw / 2, pw, wall);
  // The sides: a window or two each, and a round one up in a gable.
  for (const [j, S] of [[1, k.faces[1]], [3, k.faces[3]]] as const) {
    kgWindowRows(b, S, r, k.len[j], Math.min(wH - 1.0, 1.5), Math.min(wH - 1.0, 1.5), Math.min(0.95, pw), 9, wall);
    if (gable === 1 && rH > 1.5) kgCut(b, kgAt(S, KG_STEP), S.U, KG_UP, kgDisc(r, kgJ(r, 0.2), wH + rH * 0.36, 0.34, 10), KG_TG, kgPick(KG_PANES, r, wall), -1, false, true);
    kgGrass(b, S, r, 0, k.len[j], 0.45 + r() * 0.2);
  }
  kgGrass(b, fF, r, 0, L + 0.1, 0.5 + r() * 0.25, [du, dw]);
  if (r() < 0.45) kgFlower(b, fF, r, (du > 0 ? -1 : 1) * (L / 2 - 0.35), 0.9 + r() * 0.3, KG_STEP * 5);
  lean();
  return kgDoorPt(b, dm0, dm1, dd, B.y0);
}

// ---- Lollipop trees ----------------------------------------------------------------------------------
// A lollipop tree at (x, z) on the ground at y0, h tall: a brown strip for a trunk and a green circle,
// sometimes with red apples, as two crossed cards so it reads from every side. In Batch b (a piece's
// cards, or a city's solid batch).
// (Its cards stand two degrees off the block's lines, so that trees in a row, whose crowns meet, do
// not share a plane and flicker.)
const KG_LEAN = [Math.cos(Math.PI / 90), Math.sin(Math.PI / 90)] as const;
export function kgLolly(b: Batch, x: number, z: number, y0: number, h: number, r: () => number, cross = true, each: ((i: number) => void) | null = null) {
  const rad = Math.min(1.7, h * 0.3), cy = h - rad, green = r() < 0.6 ? KG.green : KG.lime, apples = r() < 0.4;
  ((cross ? [[KG_LEAN[0], 0, KG_LEAN[1]], [-KG_LEAN[1], 0, KG_LEAN[0]]] : [[KG_LEAN[0], 0, KG_LEAN[1]]]) as KgV3[]).forEach((U, i) => {
    each?.(i);
    const o: KgV3 = [x, y0, z];
    kgCut(b, o, U, KG_UP, kgRect(r, 0, cy / 2 + 0.05, 0.36, cy + 0.1, 0.03), 0.1, KG.brown);
    kgCut(b, o, U, KG_UP, kgDisc(r, 0, cy, rad, 12, 0.05), 0.12, green);
    if (apples) for (let k = 0; k < 3; k++) { const a = 0.5 + k * 2.1 + kgJ(r, 0.3); kgCut(b, o, U, KG_UP, kgDisc(r, Math.cos(a) * rad * 0.55, cy + Math.sin(a) * rad * 0.55, 0.2, 7), 0.18, KG.red); }
  });
}
