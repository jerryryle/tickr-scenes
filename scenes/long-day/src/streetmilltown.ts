// Taverns, iron-fronted shops, halls and churches of a brick mill town on street fronts (streetbuild.ts).
//
// Each building is put together as the shops are (streetshops.ts). A solid core (facadeBox, which hides what is
// behind it) stands `rec` behind the street fronts, and each street front is a skin of wall in front of it, which
// gives windows, doorways and arcades real depth. A front is drawn on an MtFace, a plane measured by t along it, e
// out of it and y up, so the same code draws the front, a corner's second front and a bay's cheek on any block side.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import { CURB_H } from "./grid.ts";
import { hash2 } from "./rng.ts";
import { shade } from "./colour.ts";
import { frontPt } from "./shapes.ts";
import { frontRect, sideDoorSpot } from "./citykit.ts";
import { facadeBox } from "./facade.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import type { Entry } from "./streetdoors.ts";
import { SHUTTER } from "./doors.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";

const MT_LOW = 3.4;    // below this nothing stands out over the pavement (3.25 m over the kerb)
const MT_LIT = -6;     // a "tile" that glows after dark in the piece's own colour (facade.ts)
const MT_DARK = 0x26282c;

// ---- faces ------------------------------------------------------------------------------------
type MtPt = [number, number];
interface MtFace { L: number; P: (t: number, e: number) => MtPt; flip: boolean }
// The face from world point p to q, looking towards `out`.
function mtFaceBetween(p: MtPt, q: MtPt, out: MtPt): MtFace {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
  const flip = -dz * (out[0] - p[0]) + dx * (out[1] - p[1]) < 0, k = flip ? -1 : 1, nx = -dz * k, nz = dx * k;
  return { L, flip, P: (t, e) => [p[0] + dx * t + nx * e, p[1] + dz * t + nz * e] };
}
const mtFace = (side: number, a0: number, n0: number, a1: number, n1: number, oa: number, on: number) =>
  mtFaceBetween(frontPt(side, a0, n0), frontPt(side, a1, n1), frontPt(side, a0 + oa, n0 + on));
// The face on F's frame from (t0, e0) to (t1, e1), looking towards (ot, oe) from its middle.
const mtOn = (F: MtFace, t0: number, e0: number, t1: number, e1: number, ot = 0, oe = 5) => mtFaceBetween(F.P(t0, e0), F.P(t1, e1), F.P((t0 + t1) / 2 + ot, (e0 + e1) / 2 + oe));

// A piece of the facade atlas: its tile, and where in it u and v start and how far they run.
interface MtTex { tile: number; u: number; ul: number; v: number; vl: number }
const mtPlain = (tile = -1): MtTex => ({ tile, u: 0, ul: 0, v: 0, vl: 0 });
const MT_NONE = mtPlain(), MT_GLOW = mtPlain(MT_LIT);
function mtRect(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number, x: MtTex = MT_NONE) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const p = F.P(F.flip ? t1 : t0, e), q = F.P(F.flip ? t0 : t1, e);
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, x.tile, x.u, x.ul, x.v, x.vl);
}
// A flat quad through four [t, e, y] points, in order anticlockwise as seen from in front with t to the right.
type MtP3 = readonly [number, number, number];
function mtQuad(s: Batch, F: MtFace, a: MtP3, b: MtP3, c: MtP3, d: MtP3, col: number, tile = -1, ul = 1, vl = 1) {
  const w = (p: MtP3) => { const [x, z] = F.P(p[0], p[1]); return [x, p[2], z]; };
  // (Batch.quad takes its normal at its first corner, so a triangle, two of whose corners meet, starts at another.)
  const q = F.flip ? [w(b), w(a), w(d), w(c)] : [w(a), w(b), w(c), w(d)], near = (i: number, j: number) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]) < 1e-3;
  const k = near(0, 1) ? 2 : near(0, 3) ? 1 : 0;
  s.quad(q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4], col, tile, ul, vl);
}
// One triangle through three [t, e, y] points, facing away from the point `from`.
function mtTri(s: Batch, F: MtFace, a: MtP3, b: MtP3, c: MtP3, from: MtP3, col: number) {
  const w = (p: MtP3): [number, number, number] => { const [x, z] = F.P(p[0], p[1]); return [x, p[2], z]; }, m = w([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]), o = w(from);
  s.tri(...w(a), ...w(b), ...w(c), col, [m[0] - o[0], m[1] - o[1], m[2] - o[2]]);
}
// A box on a face, with only the sides named: its front, top, underside, two ends and back.
const MT_F = 1, MT_T = 2, MT_B = 4, MT_L = 8, MT_K = 16, MT_R = 32, MT_E = MT_L | MT_R;
function mtSlab(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e0: number, e1: number, c: number, m = MT_F | MT_T | MT_B | MT_E, tile = -1) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.01 || e1 - e0 < 0.005) return;
  if (m & MT_F) mtQuad(s, F, [t0, e1, y0], [t1, e1, y0], [t1, e1, y1], [t0, e1, y1], c, tile);
  if (m & MT_T) mtQuad(s, F, [t0, e1, y1], [t1, e1, y1], [t1, e0, y1], [t0, e0, y1], c, tile);
  if (m & MT_B) mtQuad(s, F, [t0, e0, y0], [t1, e0, y0], [t1, e1, y0], [t0, e1, y0], c, tile);
  if (m & MT_L) mtQuad(s, F, [t0, e0, y0], [t0, e1, y0], [t0, e1, y1], [t0, e0, y1], c, tile);
  if (m & MT_R) mtQuad(s, F, [t1, e1, y0], [t1, e0, y0], [t1, e0, y1], [t1, e1, y1], c, tile);
  if (m & MT_K) mtQuad(s, F, [t1, e0, y0], [t0, e0, y0], [t0, e0, y1], [t1, e0, y1], c, tile);
}
const mtFine = (s: Batch, draw: () => void) => { const m = s.mark(); draw(); s.fineFrom(m); };

// ---- materials and glass ----------------------------------------------------------------------
const mtTile = (kind: number, v: number) => kind + FACADE_KINDS * v;
// A wall's texture, whose courses run on from one piece of a wall to the next.
function mtWall(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, e = 0) {
  const [tile, m] = mat === "brick" ? [mtTile(FACADE.VICT_PLAIN, 0), 3] : mat === "stone" ? [mtTile(FACADE.VICT_PLAIN, 2), 2.6] : mat === "tile" ? [mtTile(FACADE.BLANK, 1), 0.8] : mat === "concrete" ? [mtTile(FACADE.BLANK, 1), 2.8] : [mtTile(FACADE.BLANK, 0), 4];
  mtRect(s, F, t0, t1, y0, y1, e, c, { tile, u: (F.flip ? F.L - t1 : t0) / m, ul: (t1 - t0) / m, v: y0 / m, vl: (y1 - y0) / m });
}
// Upright boards or ribs in colour c.
const mtBoards = (s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number) => mtRect(s, F, t0, t1, y0, y1, e, c, { tile: mtTile(FACADE.INDUSTRIAL, 2), u: 0, ul: (t1 - t0) / 2.4, v: 0.82, vl: 0.08 });
// Glass, cropped from the atlas's windows so that it lights up after dark: [kind, variant, left, right, top,
// foot] in the tile's pixels. Those in the second row hold some of the wall round an arched head, which takes the
// colour they are drawn in.
const MT_GL = {
  sashA: [19, 0, 44, 84, 24, 98], sashB: [19, 1, 44, 84, 24, 98], sashC: [19, 2, 44, 84, 26, 98], light: [1, 0, 40, 88, 26, 90], slide: [1, 3, 36, 92, 24, 88], pane: [12, 2, 48, 80, 22, 88], steel: [25, 0, 41, 87, 28, 98], steelB: [25, 1, 41, 87, 28, 98],
  arch: [24, 2, 38, 90, 9, 108], brickArch: [25, 2, 33, 95, 10, 100], mill: [25, 0, 17, 111, 8, 105], lancets: [22, 0, 28, 100, 9, 109], lancet: [22, 2, 38, 90, 5, 115],
  blue: [0, 0, 8, 62, 12, 92], bronze: [0, 1, 8, 62, 12, 92], strip: [0, 3, 8, 62, 12, 34], lobby: [14, 1, 4, 39, 42, 124], lobbyB: [14, 0, 4, 39, 42, 124],
  shop0: [4, 0, 8, 86, 38, 110], shop1: [4, 1, 8, 86, 38, 110], shop2: [4, 0, 8, 86, 38, 90], shop3: [4, 3, 8, 86, 38, 110], vic0: [26, 0, 49, 81, 47, 104], vic1: [26, 1, 49, 81, 47, 104], vic3: [26, 3, 49, 81, 47, 104],
} as const;
type MtGlass = keyof typeof MT_GL;
function mtGl(k: MtGlass, room: number, floor = 0, part = 0, parts = 1): MtTex {
  const [kind, v, x0, x1, yt, yb] = MT_GL[k], w = (x1 - x0) / parts;
  return { tile: mtTile(kind, v), u: Math.abs(room) + (x0 + w * part) / 128, ul: w / 128, v: floor + 1 - yb / 128, vl: (yb - yt) / 128 };
}

// ---- the body ---------------------------------------------------------------------------------
const mtH = (b: Building, k: number) => hash2(b.model, k, 0x317, 23);
const mtShopH = (b: Building, k: number) => hash2(b.shop, k, 0x6d1, 29);
const mtPick = <T,>(h: number, l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(h * l.length))];
const mtHas = (b: Building, d: string) => b.done.includes(d);
const mtClamp = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));
const mtEven = (n: number, t0: number, t1: number) => Array.from({ length: n }, (_, i) => t0 + (t1 - t0) * (i + 0.5) / n);
// How far a piece may stand out: over the pavement (above MT_LOW), and below that, where it may only fill the setback.
const mtOut = (b: Building, e: number) => Math.min(e, b.n0 + 0.83);
const mtProud = (b: Building, e: number) => Math.min(e, Math.max(0, b.n0 - 0.02));

// A building's own entrance (Building.entry), measured along its front: the stretch of the front it takes (t0 to t1), how
// far that reaches from the middle of the door (half), the height the wall over it is clear from (y), and a recess's
// opening (a centimetre inside its lining all round).
interface MtWay { E: Entry; t0: number; t1: number; half: number; y: number; hole: MtHole | null }
function mtWay(b: Building): MtWay | null {
  const E = entryOf(b), C = entryCut(b); if (!E) return null;
  return { E, t0: E.keep[0] - b.a0, t1: E.keep[1] - b.a0, half: Math.max(b.door - E.keep[0], E.keep[1] - b.door), y: E.top + 0.56, hole: C && { t0: C.a0 + 0.01 - b.a0, t1: C.a1 - 0.01 - b.a0, y0: CURB_H, y1: C.y1 - 0.01, rise: 0 } };
}
// What `draw` puts over t0..t1 and y0..y1 of the front, in pieces round the hole.
function mtRound(q: MtHole | null | undefined, t0: number, t1: number, y0: number, y1: number, draw: (t0: number, t1: number, y0: number, y1: number) => void) {
  if (!q || q.t1 <= t0 || q.t0 >= t1 || q.y1 <= y0) { draw(t0, t1, y0, y1); return; }
  if (q.t0 > t0) draw(t0, q.t0, y0, y1); if (q.t1 < t1) draw(q.t1, t1, y0, y1); if (q.y1 < y1) draw(Math.max(t0, q.t0), Math.min(t1, q.t1), q.y1, y1);
}
// A solid box from a0 to a1 and n0 to n1, up to `top`. A recess that reaches into it parts its foot into what stands either
// side of the recess and what is behind it. (`storey`: how much of its height one tile covers.)
function mtCore(b: Building, s: Batch, a0: number, a1: number, n0: number, n1: number, top: number, tile: number, c: number, storey = 99) {
  const C = entryCut(b), box = (p: number, q: number, m0: number, m1: number, y0: number, y1: number) => { const r = frontRect(b.side, p, q, m0, m1), n = Math.max(1, Math.round((y1 - y0) / storey)); facadeBox(s, r.x0, r.z0, r.x1, r.z1, y0, [{ tile, floors: n, floorH: (y1 - y0) / n }], c); };
  if (!C || b.n0 + C.d + 0.06 <= n0 || C.a1 <= a0 || C.a0 >= a1) { box(a0, a1, n0, n1, CURB_H, top); return; }
  const n = b.n0 + C.d + 0.06, y = C.y1 + 0.02; box(a0, a1, n, n1, CURB_H, y); box(a0, a1, n0, n1, y, top);
  if (C.a0 - 0.01 - a0 > 0.1) box(a0, C.a0 - 0.01, n0, n, CURB_H, y); if (a1 - C.a1 - 0.01 > 0.1) box(C.a1 + 0.01, a1, n0, n, CURB_H, y);
}

interface MtBody { F: MtFace; sides: [MtFace, MtFace]; W: number; D: number; door: number; top: number; st: [boolean, boolean]; rec: number }
// The core up to `top` with its roof, and the ends of the front's skin up to `skin`.
function mtBody(b: Building, s: Batch, top: number, skin: number, rec = 0.9, roof = true): MtBody {
  const { a0, a1, n0 } = b, st: [boolean, boolean] = [b.flank[0] === "street", b.flank[1] === "street"], W = a1 - a0, side = shade(b.wall, 0.93);
  mtCore(b, s, a0 + (st[0] ? rec : 0), a1 - (st[1] ? rec : 0), n0 + rec, n0 + b.d, top, b.mat === "brick" || b.mat === "stone" ? FACADE.VICT_PLAIN : -1, side, 3);
  const F = mtFace(b.side, a0, n0, a1, n0, 0, -1);
  const sides: [MtFace, MtFace] = [mtFace(b.side, a0, n0, a0, n0 + b.d, -1, 0), mtFace(b.side, a1, n0, a1, n0 + b.d, 1, 0)];
  sides.forEach((E, i) => { if (!st[i]) { mtRect(s, E, 0, rec, CURB_H, skin, 0, side); if (rec > 0.5 && skin > top + 0.3) mtSlab(s, E, 0.27, rec, top, skin, -0.02, 0, shade(side, 0.9), MT_K); } if (b.flank[i] === "gap") mtWall(s, E, 0.01, E.L - 0.01, CURB_H, top - 0.01, side, b.mat, 0.01); });
  // (What lies between a corner's side wall and the core is open at the back without this.)
  st.forEach((on, i) => { if (on) mtSlab(s, F, i ? W - rec : 0, i ? W : rec, CURB_H, top, -b.d, 0, side, MT_K); });
  if (roof) mtSlab(s, F, 0, W, top - 0.02, top - 0.004, -b.d, -0.01, b.roof, MT_T);   // (out to the walls and a hair under their tops, which leaves no slit along its edge)
  return { F, sides, W, D: b.d, door: b.entry ? b.door - a0 : mtClamp(b.door - a0, 0.7, W - 0.7), top, st, rec };
}
// Every street front of the building: the front, then a corner's side with the end it is at (0 at a0, 1 at a1).
const mtFronts = (B: MtBody): [MtFace, boolean, number][] => [[B.F, true, -1], ...[0, 1].filter((i) => B.st[i]).map((i): [MtFace, boolean, number] => [B.sides[i], false, i])];
// A straight parapet from the roof up to y1 on every street front: its back, top and ends (the skin is its front).
function mtParapet(s: Batch, B: MtBody, y1: number, c: number, cope: number) {
  for (const [F] of mtFronts(B)) mtSlab(s, F, 0.01, F.L - 0.01, B.top, y1, -0.28, 0, c, MT_K | MT_E), mtSlab(s, F, 0.01, F.L - 0.01, B.top, y1, -0.28, 0, cope, MT_T);
}
// A shaped parapet: the wall over yb under the outline `pts` ([t, y] from left to right), its edge in `cope`.
function mtShape(s: Batch, F: MtFace, pts: [number, number][], yb: number, c: number, cope: number, e = 0, th = 0.28, band = 0.18) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, y0] = pts[i], [t1, y1] = pts[i + 1];
    if (t1 - t0 < 0.03) { mtSlab(s, F, t0 - 0.01, t0 + 0.01, Math.min(y0, y1), Math.max(y0, y1), e - th, e, cope, MT_E); continue; }
    if (Math.max(y0, y1) > yb + 0.01) {
      mtQuad(s, F, [t0, e, yb], [t1, e, yb], [t1, e, y1], [t0, e, y0], c);
      mtQuad(s, F, [t1, e - th, yb], [t0, e - th, yb], [t0, e - th, y0], [t1, e - th, y1], c);
    }
    mtQuad(s, F, [t0, e + 0.05, y0], [t1, e + 0.05, y1], [t1, e - th, y1], [t0, e - th, y0], cope);
    if (band) mtQuad(s, F, [t0, e + 0.05, y0 - band], [t1, e + 0.05, y1 - band], [t1, e + 0.05, y1], [t0, e + 0.05, y0], cope);
  }
}
// The outline of a stepped gable from t0 to t1, `n` steps a side, rising `h` over y.
function mtSteps(t0: number, t1: number, y: number, h: number, n: number): [number, number][] {
  const m = (t0 + t1) / 2, w = (t1 - t0) / 2, top = 0.3, l: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const x = t0 + w * (1 - top) * i / n, yy = y + h * i / n; l.push([x, yy]); if (i < n) l.push([t0 + w * (1 - top) * (i + 1) / n, yy]); }
  return [...l, ...l.slice().reverse().map(([t, q]): [number, number] => [2 * m - t, q])];
}
const mtArc = (t0: number, t1: number, y0: number, rise: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, y0 + rise * (1 - (2 * i / n - 1) ** 2)]);
// A cornice along the top of each street front, its underside at y.
type MtCornice = "iron" | "corbel" | "mould" | "cope";
function mtCornice(b: Building, s: Batch, B: MtBody, y: number, kind: MtCornice, c: number, all = true) {   // (its top stands over the parapet, so its back shows)
  for (const [F, front] of mtFronts(B)) {
    if (!front && !all) continue;
    const slab = (y0: number, y1: number, e: number, m: number, k = c) => { const o = mtOut(b, e); mtSlab(s, F, front && B.st[0] ? -o : 0.02, front && B.st[1] ? F.L + o : F.L - 0.02, y0, y1, 0, o, k, m); };
    if (kind === "iron") {
      slab(y + 0.22, y + 0.5, 0.82, MT_F | MT_T | MT_B | MT_E | MT_K); slab(y, y + 0.22, 0.5, MT_F | MT_B | MT_E | (!all && (B.st[0] || B.st[1]) ? MT_K : 0), shade(c, 0.88)); slab(y - 0.78, y - 0.6, 0.14, MT_F | MT_T | MT_B);
      if (front) { const n = mtClamp(Math.round(F.L / 2.4), 2, 4); for (let i = 0; i <= n; i++) { const t = 0.2 + (F.L - 0.4) * i / n; mtSlab(s, F, t - 0.13, t + 0.13, y - 0.6, y, 0.03, mtOut(b, 0.42), shade(c, 0.8), MT_F | MT_E); } }
    } else if (kind === "corbel") {
      slab(y + 0.3, y + 0.62, 0.3, MT_F | MT_T | MT_B | MT_E | MT_K); slab(y, y + 0.3, 0.16, MT_F | MT_B);
      if (front) mtFine(s, () => { const n = Math.min(12, Math.round(F.L / 0.85)); for (let i = 0; i < n; i++) { const t = F.L * (i + 0.5) / n; mtRect(s, F, t - 0.17, t + 0.17, y - 0.5, y, 0.11, c); } });
    } else if (kind === "mould") { slab(y, y + 0.3, 0.36, MT_F | MT_T | MT_B | MT_E | MT_K); slab(y - 0.24, y, 0.14, MT_F | MT_B); } else slab(y, y + 0.18, 0.08, MT_F | MT_T | MT_B | MT_E);
  }
}

// ---- openings ---------------------------------------------------------------------------------
// The height of an arch's edge x of the way (-1..1) across it, as a share of its rise.
const mtArchY = (x: number, pointed: boolean) => pointed ? Math.sqrt(Math.max(0, 4 - (1 + Math.abs(x)) ** 2)) / Math.sqrt(3) : Math.sqrt(Math.max(0, 1 - x * x));
const mtArchX = (n: number, pointed: boolean) => Array.from({ length: n + 1 }, (_, i) => pointed ? 2 * i / n - 1 : -Math.cos(Math.PI * i / n));
interface MtHole { t0: number; t1: number; y0: number; y1: number; rise: number }   // (y1 is the arch's crown, `rise` its height over its springing)
// A wall with openings through it, side by side, and their reveals `depth` deep. What fills them is the caller's.
function mtHoled(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, holes: MtHole[], c: number, mat: Material, depth: number, reveal = shade(c, 0.8), n = 5) {
  let at = t0;
  for (const h of [...holes].sort((p, q) => p.t0 - q.t0)) {
    mtWall(s, F, at, h.t0, y0, y1, c, mat); mtWall(s, F, h.t0, h.t1, h.y1, y1, c, mat); mtWall(s, F, h.t0, h.t1, y0, h.y0, c, mat); at = h.t1;
    const yS = h.y1 - h.rise, m = (h.t0 + h.t1) / 2, k = (h.t1 - h.t0) / 2;
    mtQuad(s, F, [h.t0, 0, h.y0], [h.t0, -depth, h.y0], [h.t0, -depth, yS], [h.t0, 0, yS], reveal); mtQuad(s, F, [h.t1, -depth, h.y0], [h.t1, 0, h.y0], [h.t1, 0, yS], [h.t1, -depth, yS], reveal);
    if (h.y0 > y0 + 0.01) mtQuad(s, F, [h.t0, 0, h.y0], [h.t1, 0, h.y0], [h.t1, -depth, h.y0], [h.t0, -depth, h.y0], shade(reveal, 1.2));
    const X = h.rise ? mtArchX(n, false) : [-1, 1], Y = (x: number) => h.rise ? yS + h.rise * mtArchY(x, false) : h.y1;
    for (let i = 0; i + 1 < X.length; i++) {
      const p = m + X[i] * k, q = m + X[i + 1] * k, a = Y(X[i]), z = Y(X[i + 1]);
      if (h.rise) mtQuad(s, F, [p, 0, a], [q, 0, z], [q, 0, h.y1], [p, 0, h.y1], shade(c, 0.94));
      mtQuad(s, F, [p, -depth, a], [q, -depth, z], [q, 0, z], [p, 0, a], shade(reveal, 0.8));
    }
  }
  mtWall(s, F, at, t1, y0, y1, c, mat);
}
// The ring of an arch w across springing at y, `band` wide.
function mtRing(s: Batch, F: MtFace, t: number, w: number, y: number, rise: number, band: number, e: number, c: number, pointed = false, n = 5) {
  const X = mtArchX(n, pointed), P = (x: number, o: number): MtP3 => [t + x * (w / 2 + o), e, y + (rise + o) * mtArchY(x, pointed)];
  for (let i = 0; i < n; i++) mtQuad(s, F, P(X[i], 0), P(X[i + 1], 0), P(X[i + 1], band), P(X[i], band), c);
}
// A flat arched panel, w across, from y0 to its springing at y and up over it.
function mtArched(s: Batch, F: MtFace, t: number, w: number, y0: number, y: number, rise: number, e: number, c: number, pointed = false, n = 4) {
  mtRect(s, F, t - w / 2, t + w / 2, y0, y, e, c);
  const X = mtArchX(n, pointed), P = (x: number): MtP3 => [t + x * w / 2, e, y + rise * mtArchY(x, pointed)];
  for (let i = 0; i < n / 2; i++) mtQuad(s, F, P(X[i]), P(X[n - i]), P(X[n - i - 1]), P(X[i + 1]), c);
}
// An eight-sided disc of radius r round (t, y).
function mtDisc(s: Batch, F: MtFace, t: number, y: number, r: number, e: number, c: number, tile = -1) {
  const P = (i: number): MtP3 => [t + r * Math.cos((i + 0.5) * Math.PI / 4), e, y + r * Math.sin((i + 0.5) * Math.PI / 4)];
  mtQuad(s, F, P(0), P(1), P(2), P(3), c, tile); mtQuad(s, F, P(0), P(3), P(4), P(7), c, tile); mtQuad(s, F, P(4), P(5), P(6), P(7), c, tile);
}
// A round window: glass behind a ring and a cross of bars.
function mtRose(s: Batch, F: MtFace, t: number, y: number, r: number, e: number, c: number) {
  mtRect(s, F, t - r * 0.72, t + r * 0.72, y - r * 0.72, y + r * 0.72, e + 0.01, 0xffffff, { ...mtGl("steel", 2), v: 0.4, vl: 0.14 });
  const P = (i: number, k: number): MtP3 => [t + k * Math.cos(i * Math.PI / 4), e + 0.035, y + k * Math.sin(i * Math.PI / 4)];
  for (let i = 0; i < 8; i++) mtQuad(s, F, P(i, r * 0.76), P(i, r * 1.1), P(i + 1, r * 1.1), P(i + 1, r * 0.76), c);
  mtFine(s, () => { mtRect(s, F, t - 0.05, t + 0.05, y - r * 0.72, y + r * 0.72, e + 0.025, c); mtRect(s, F, t - r * 0.72, t + r * 0.72, y - 0.05, y + 0.05, e + 0.03, c); });
}
interface MtWin { gl: readonly MtGlass[]; trim?: number; tw?: number; sill?: number; out?: number; hood?: number }   // (`out`: how far its sill stands out)
// A window w wide in the middle of t, its glass from y up by h. `i` and `fl` are its place and storey.
function mtWin(s: Batch, F: MtFace, t: number, w: number, y: number, h: number, W: MtWin, i: number, fl: number, e = 0) {
  const tw = W.tw ?? 0.12;
  if (W.trim !== undefined) mtRect(s, F, t - w / 2 - tw, t + w / 2 + tw, y - tw * 0.6, y + h + tw, e + 0.02, W.trim);
  mtRect(s, F, t - w / 2, t + w / 2, y, y + h, e + 0.04, 0xffffff, mtGl(W.gl[(i * 3 + fl * 5) % W.gl.length], i, fl));
  if (W.sill !== undefined) mtFine(s, () => mtSlab(s, F, t - w / 2 - 0.18, t + w / 2 + 0.18, y - 0.2, y - 0.05, 0, e + (W.out ?? 0.14), W.sill!, MT_F | MT_T));
  if (W.hood !== undefined) mtSlab(s, F, t - w / 2 - 0.2, t + w / 2 + 0.2, y + h + 0.06, y + h + 0.32, 0, e + 0.1, W.hood, MT_F | MT_T | MT_B);
}
// A run of glass from t0 to t1 in panes about `w` wide, edge to edge.
function mtPanes(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e: number, w: number, k: MtGlass, room: number, fl: number) {
  const n = Math.max(1, Math.round((t1 - t0) / w)), p = (t1 - t0) / n; for (let i = 0; i < n; i++) mtRect(s, F, t0 + p * i, t0 + p * (i + 1), y0, y1, e, 0xffffff, mtGl(k, room + i, fl));
}
// A window filled in, its outline still showing.
const mtFilled = (s: Batch, F: MtFace, t: number, w: number, y: number, h: number, wall: number, sill: number) => { mtRect(s, F, t - w / 2, t + w / 2, y, y + h, 0.02, shade(wall, 0.82)); mtFine(s, () => mtSlab(s, F, t - w / 2 - 0.18, t + w / 2 + 0.18, y - 0.2, y - 0.05, 0, 0.12, sill, MT_F | MT_T)); };
// A column of windows up a plainer wall, one a storey, in a single quad: a strip of a whole atlas tile, whose
// wall takes the building's colour. [kind, variant, left, right] in the tile, which is MT_STACK_W m across.
type MtStack = readonly [number, number, number, number];
const MT_STACK_W = 3.3;
const mtStack = (b: Building): MtStack => b.mat === "brick" ? [FACADE.VICT_SASH, b.model % 2, 34, 94] : [FACADE.VICT_SASH, 2, 34, 94];
function mtColumn(s: Batch, E: MtFace, t: number, y0: number, fh: number, n: number, k: MtStack, c: number, room: number) {
  if (n < 1) return;
  const w = (k[3] - k[2]) / 128 * MT_STACK_W;
  mtRect(s, E, t - w / 2, t + w / 2, y0, y0 + n * fh, 0.02, c, { tile: mtTile(k[0], k[1]), u: room + k[2] / 128, ul: (k[3] - k[2]) / 128, v: 1, vl: n });
}
// Windows on the sides of a building: a corner's along its street from t = `from`, and two columns beside a gap.
function mtSides(b: Building, s: Batch, B: MtBody, y0: number, floors: number, fh: number, k = mtStack(b), from = 0.4, every = 3.4) {
  B.sides.forEach((E, i) => {
    if (b.flank[i] === "gap") for (const x of [0.36, 0.7]) mtColumn(s, E, E.L * x, y0, fh, floors, k, shade(b.wall, 0.93), 7 + i);
    else if (B.st[i]) mtEven(Math.max(2, Math.round((E.L - from) / every)), from, E.L - 0.3).forEach((t, j) => mtColumn(s, E, t, y0, fh, floors, k, b.wall, 9 + j));
  });
}
// The building's own door, in a surround flush with the front wall, from the ground to yT.
function mtDoor(s: Batch, F: MtFace, t: number, yT: number, c: number, leaf: number, glass: MtGlass | null, half = 0.68, back = -0.3) {
  const y0 = CURB_H;
  mtSlab(s, F, t - half, t + half, y0, yT, back, 0, c, MT_F | MT_E);
  mtRect(s, F, t - 0.5, t + 0.5, y0, y0 + 2.3, 0.015, leaf); if (glass) mtRect(s, F, t - 0.34, t + 0.34, y0 + (glass === "strip" ? 1.25 : 0.4), y0 + 2.1, 0.03, 0xffffff, mtGl(glass, 3));
  if (yT > y0 + 2.75) mtRect(s, F, t - 0.5, t + 0.5, y0 + 2.42, Math.min(yT - 0.1, y0 + 3.1), 0.015, 0xffffff, mtGl("strip", 3));
}
// The plain service door near the back of a corner building's side.
function mtSideDoor(b: Building, s: Batch, E: MtFace) {
  if (E.L < 8) return;
  const t = E.L - 1.5, frame = shade(b.trim, 0.8), panel = shade(b.accent, 0.8); sideDoorSpot(E.P, t, panel, frame);
  mtRect(s, E, t - 0.6, t + 0.6, CURB_H, CURB_H + 2.4, 0.02, frame); mtRect(s, E, t - 0.48, t + 0.48, CURB_H, CURB_H + 2.28, 0.03, panel);
}
// A tenant's glass from t0 to t1 and the ground to yT, set back from the piers either side.
interface MtShopfront { frame: number; bulk: number; sill: number; goods: MtGlass; pane: number; transom: number }
function mtShopfront(s: Batch, F: MtFace, t0: number, t1: number, yT: number, T: MtShopfront, room: number, e = -0.22) {
  const w = t1 - t0, y0 = CURB_H; if (w < 0.03) return;
  mtRect(s, F, t0, t1, y0, yT, e, T.frame); if (w < 0.7) return;
  mtSlab(s, F, t0, t1, y0, y0 + T.sill, e, e + 0.13, T.bulk, MT_F | MT_T);
  const n = Math.max(1, Math.round(w / T.pane)), k = (w - 0.08) / n, yG = yT - 0.1 - (T.transom ? T.transom + 0.1 : 0);
  for (let i = 0; i < n; i++) mtRect(s, F, t0 + 0.08 + k * i, t0 + k * (i + 1), y0 + T.sill + 0.05, yG, e + 0.03, 0xffffff, mtGl(T.goods, room, 0, T.goods.startsWith("vic") ? 0 : i % 2, T.goods.startsWith("vic") ? 1 : 2));
  if (T.transom) mtRect(s, F, t0 + 0.08, t1 - 0.08, yG + 0.1, yT - 0.1, e + 0.03, 0xffffff, { ...mtGl("steel", room), v: 0.42, vl: 0.17 });
}
const MT_INKS = [0x24382f, 0x26282c, 0x5c1f22, 0x20304c, 0x7a4a2a, 0x3f5d60, 0x4a2c20];
function mtTenant(b: Building, frame: number): MtShopfront {
  const h = (k: number) => mtShopH(b, k);
  return { frame, bulk: mtPick(h(1), [shade(frame, 1.3), mtPick(h(2), MT_INKS), b.accent]), sill: mtPick(h(3), [0.4, 0.6, 0.75]), goods: mtPick(h(4), ["shop0", "shop1", "shop2", "shop3", "vic0", "vic1", "vic3"] as const), pane: mtPick(h(5), [1.25, 1.6, 1.6]), transom: h(6) < 0.6 ? 0.55 : 0 };
}
// A bay standing out from the wall between t0 and t1, `floors` storeys of fh from y0, its cheeks canted.
function mtBay(s: Batch, F: MtFace, t0: number, t1: number, out: number, y0: number, floors: number, fh: number, trim: number, panel: number, gl: MtGlass, cap: number, hat = 0) {
  const k = Math.min(out * 0.8, (t1 - t0) * 0.27), y1 = y0 + floors * fh - 0.15, m = (t0 + t1) / 2;
  const faces: [MtFace, number][] = [[mtOn(F, t0 + k, out, t1 - k, out), 2], [mtOn(F, t0, 0, t0 + k, out, -9, 1), 1], [mtOn(F, t1 - k, out, t1, 0, 9, 1), 1]];
  faces.forEach(([f, n], j) => {
    mtRect(s, f, 0, f.L, y0, y1, 0, trim); if (j && f.L < 0.45) return;
    for (let q = 0; q < floors; q++) {
      const y = y0 + q * fh, p = (f.L - 0.1) / n; mtRect(s, f, 0.1, f.L - 0.1, y + 0.15, y + 0.72, 0.015, panel);
      for (let i = 0; i < n; i++) mtRect(s, f, 0.1 + p * i, p * (i + 1), y + 0.85, y + fh - 0.45, 0.02, 0xffffff, mtGl(gl, j, q + 1));
    }
  });
  mtSlab(s, F, t0 - 0.05, t1 + 0.05, y1, y1 + 0.24, 0, out + 0.08, cap); mtSlab(s, F, t0 + 0.05, t1 - 0.05, y0 - 0.22, y0, 0, out - 0.04, cap, MT_F | MT_B | MT_E);
  // A pointed hat over it, against the wall.
  if (hat) { const y = y1 + 0.24, o = out + 0.08, a: MtP3 = [m, 0.02, y + hat], l: MtP3 = [t0 - 0.05, 0.02, y], r: MtP3 = [t1 + 0.05, 0.02, y], p: MtP3 = [t0 + k, o, y], q: MtP3 = [t1 - k, o, y], c: MtP3 = [m, -1, y]; mtTri(s, F, l, r, a, [m, 1, y], shade(cap, 0.7)); mtTri(s, F, l, p, a, c, shade(cap, 0.8)); mtTri(s, F, p, q, a, c, shade(cap, 0.9)); mtTri(s, F, q, r, a, c, shade(cap, 0.75)); }
}
// An emblem with no words: a disc, a lozenge or a shield in the accent on a field of the trim.
function mtEmblem(s: Batch, F: MtFace, t: number, y: number, r: number, e: number, kind: number, field: number, c: number, tile = -1) {
  if (kind === 0) { mtDisc(s, F, t, y, r, e + 0.02, field); mtDisc(s, F, t, y, r * 0.62, e + 0.04, c, tile); }
  else if (kind === 1) { const q = (k: number, ee: number, col: number, x = -1) => mtQuad(s, F, [t, ee, y - k], [t + k, ee, y], [t, ee, y + k], [t - k, ee, y], col, x); q(r * 1.15, e + 0.02, field); q(r * 0.72, e + 0.04, c, tile); }
  else { const q = (k: number, ee: number, col: number, x = -1) => { mtRect(s, F, t - k * 0.8, t + k * 0.8, y, y + k, ee, col, mtPlain(x)); mtQuad(s, F, [t - k * 0.8, ee, y], [t, ee, y - k], [t + k * 0.8, ee, y], [t, ee, y], col, x); }; q(r, e + 0.02, field); q(r * 0.68, e + 0.04, c, tile); }
}
// A sign hung out from the wall, seen along the street: a lit box, a lit disc, or a mug on a lit board.
function mtSign(b: Building, s: Batch, F: MtFace, t: number, y: number, kind: number, c: number, mark: number) {
  const o = mtOut(b, 0.86), y0 = Math.max(MT_LOW + 0.05, y); if (o < 0.5) return;
  const cheek = (e0: number, e1: number, a: number, z: number, k: number, col: number, tile = -1) => mtSlab(s, F, t - k, t + k, a, z, e0, e1, col, MT_E, tile);
  if (kind === 1) {
    // (A disc's two faces look along the street.)
    const r = o * 0.46, m = o - r, yy = y0 + r + 0.1; mtFine(s, () => mtSlab(s, F, t - 0.03, t + 0.03, yy + r * 0.9, yy + r * 0.9 + 0.08, 0, o, MT_DARK, MT_F | MT_T | MT_E));
    for (const d of [-1, 1]) { const f = mtOn(F, t + d * 0.08, 0, t + d * 0.08, o, d * 9, 0); mtDisc(s, f, m, yy, r, 0, c); mtDisc(s, f, m, yy, r * 0.74, 0.015, mark, MT_LIT); }
    mtSlab(s, F, t - 0.08, t + 0.08, yy - r * 0.38, yy + r * 0.38, m, o - r * 0.08, c, MT_F); return;
  }
  const h = kind === 0 ? 2.3 : 1.15; mtSlab(s, F, t - 0.1, t + 0.1, y0, y0 + h, 0.1, o, c);
  cheek(0.18, o - 0.08, y0 + 0.1, y0 + h - 0.1, 0.112, mark, MT_LIT);
  if (kind === 0) cheek(0.26, o - 0.16, y0 + h * 0.42, y0 + h * 0.58, 0.124, c);
  else { cheek(0.3, o - 0.3, y0 + 0.24, y0 + 0.7, 0.124, 0xd8892a); cheek(0.27, o - 0.27, y0 + 0.7, y0 + 0.88, 0.124, 0xffffff); mtFine(s, () => cheek(o - 0.3, o - 0.18, y0 + 0.36, y0 + 0.6, 0.124, 0xb86a1c)); }
}
// The plants, solar panels, terraces and added floors on a flat roof.
function mtLater(b: Building, s: Batch, B: MtBody, rnd: Rand) {
  const { F, W, D, top } = B;
  if (mtHas(b, "storey") && D > 7) {
    const H = 2.9, o = 2.4, c = mtPick(mtH(b, 90), [0x4b5156, 0x8a5a44, 0x6f767a, 0xc9c0ac]), r = frontRect(b.side, b.a0 + 0.35, b.a1 - 0.35, b.n0 + o, b.n0 + D - 0.8), n = Math.max(2, Math.round(W / 2.7));
    facadeBox(s, r.x0, r.z0, r.x1, r.z1, top, [{ tile: -1, floors: 1, floorH: H }], c);
    mtEven(n, 0.7, W - 0.7).forEach((t, i) => mtRect(s, F, t - 0.95, t + 0.95, top + 0.7, top + 2.5, -o + 0.03, 0xffffff, mtGl("steel", 40 + i))); mtSlab(s, F, 0.15, W - 0.15, top + H, top + H + 0.18, -D + 0.6, -o + 0.45, shade(c, 0.7), MT_F | MT_T | MT_B | MT_E | MT_K);
  } else if (mtHas(b, "solar")) { const n = mtClamp(Math.floor((W - 1) / 2), 2, 4), p = (W - 1) / n; for (const e of [-D * 0.4, -D * 0.68]) mtSlab(s, F, 0.56, W - 0.56, top + 0.02, top + 0.94, e - 1.7, e, 0x8d9296, MT_K); for (let i = 0; i < n; i++) for (const e of [-D * 0.4, -D * 0.68]) mtQuad(s, F, [0.5 + p * i + 0.06, e, top + 0.25], [0.5 + p * (i + 1) - 0.06, e, top + 0.25], [0.5 + p * (i + 1) - 0.06, e - 1.7, top + 0.95], [0.5 + p * i + 0.06, e - 1.7, top + 0.95], 0x1f2c45); }
  else if (mtHas(b, "deck") && D > 7) {
    mtSlab(s, F, 0.6, W - 0.6, top + 0.03, top + 0.12, -6, -1.2, 0x9a7650, MT_T | MT_F);
    for (const y of [0.75, 1.15]) mtSlab(s, F, 0.6, W - 0.6, top + y, top + y + 0.08, -1.3, -1.22, 0x3a3c40, MT_F | MT_K | MT_T);
    const n = Math.min(5, Math.round(W / 2)); for (let i = 0; i <= n; i++) { const t = 0.6 + (W - 1.2) * i / n; mtSlab(s, F, t - 0.04, t + 0.04, top + 0.13, top + 1.2, -1.3, -1.21, 0x3a3c40, MT_F | MT_K); }
    const [x, z] = F.P(W * 0.3, -3.2); s.cone(x, top + 2.4, z, 1.3, 0.55, mtPick(rnd(), [0xe9e2cf, 0xc65a3a, 0x3f6d70]), 6); s.box(x, top + 1.2, z, 0.08, 2.2, 0.08, 0x5a4a3a);
  } else if (rnd() < 0.6) {
    // A brick chimney, or a tank or plant room.
    const t = W * (0.2 + 0.6 * rnd()), e = -D * (0.35 + 0.35 * rnd()), brick = rnd() < 0.6, w = brick ? 0.42 : 0.9, h = brick ? 1.9 : 1.2; mtSlab(s, F, t - w, t + w, top, top + h, e - w * 2, e, brick ? shade(b.wall, 0.85) : 0x8f9496, MT_F | MT_T | MT_E | MT_K);
  }
}
// The upper front hidden from y0 to y1 behind the cladding of the 1950s and 60s: ribbed metal, square panels or plain
// render, with a strip of window or none.
function mtClad(b: Building, s: Batch, B: MtBody, y0: number, y1: number, floors: number, fh: number) {
  const [rib, c] = mtPick(mtH(b, 80), [[1, 0x8fb0ac], [0, 0xc6bfa8], [1, 0xb5ae9c], [0, 0x7f9aa0], [1, 0x6e8088], [0, 0xc9a868]] as const), k = Math.floor(mtH(b, 81) * (floors > 2 ? 2 : 3));
  for (const [F, front] of mtFronts(B)) {
    const L = front ? F.L : Math.min(F.L, 5.4), e = 0.16, p = front && B.st[0] ? -e : 0.03, q = front && B.st[1] ? F.L + e : L - 0.03;
    if (rib) mtBoards(s, F, p, q, y0, y1, e, c); else mtWall(s, F, p, q, y0, y1, c, "tile", e);
    mtSlab(s, F, p, q, y0, y1, 0, e, shade(c, 0.75), MT_B | MT_E); mtSlab(s, F, p, q, y1, y1 + 0.12, -0.3, e + 0.04, shade(c, 0.6)); mtSlab(s, F, p, q, y1 - 0.16, y1 + 0.12, -0.3, e, shade(c, 0.6), MT_K);
    if (!front) continue;
    if (k < 2) for (let f = 0; f < floors; f++) { const y = y0 + 1.0 + f * fh; mtRect(s, F, 0.6, F.L - 0.6, y - 0.1, y + 1.4, e + 0.02, MT_DARK); const n = Math.max(2, Math.round(F.L / 1.9)), w = (F.L - 1.4) / n; for (let i = 0; i < n; i++) mtRect(s, F, 0.75 + w * i, 0.65 + w * (i + 1), y, y + 1.3, e + 0.04, 0xffffff, mtGl(k ? "slide" : "light", i, f + 1)); }
    else mtEmblem(s, F, F.L * 0.5, (y0 + y1) / 2, Math.min(1.5, F.L * 0.13), e, Math.floor(mtH(b, 82) * 3), shade(c, 1.2), b.accent, MT_LIT);
  }
}

// ---- the types --------------------------------------------------------------------------------
type MtDraw = (b: Building, g: Batch, s: Batch, rnd: Rand) => void;

// A commercial building behind a front of cast iron, all thin columns and glass. The city lays its canopy, columns and
// picture over the ground floor (city-brick/ironworks-dress.ts iroFront), whose bays these are.
const mtIronfront: MtDraw = (b, _g, s, rnd) => {
  const h = (k: number) => mtH(b, k), W = b.a1 - b.a0, f = b.floors, G = CURB_H + 4.4, U = 3.45 + 0.55 * h(1), top = G + (f - 1) * U + 0.3, P = top + 1.05 + 0.25 * h(2), re = mtHas(b, "reface"), kind = Math.floor(h(3) * 5);
  const iron = b.trim, dk = shade(iron, 0.72), B = mtBody(b, s, top, P), { F, door } = B, N = Math.max(1, Math.round(W / 3.4)), bw = W / N, yT = CURB_H + 3.85, e0 = -0.26, T = mtTenant(b, MT_DARK), way = mtWay(b);
  // The ground floor: glass in dark frames between iron columns, under an iron beam.
  for (const [E, front] of mtFronts(B)) {
    const L = front ? W : Math.min(E.L, 5.2), n = front ? N : 2, at: [number, number][] = [];
    for (let i = 0; i <= n; i++) { const t = mtClamp(i * L / n, 0.2, L - 0.2); if (!front || (way ? t + 0.2 < way.t0 || t - 0.2 > way.t1 : Math.abs(t - door) > 1.15)) at.push([t - 0.2, t + 0.2]); }
    for (const [p, q] of at) mtSlab(s, E, p, q, CURB_H, yT, -0.22, 0, shade(iron, 0.9), MT_F | (p > 0.05 ? MT_L : 0) | (q < E.L - 0.05 ? MT_R : 0));
    if (front && way) {   // its entrance, in a front of iron as wide as it needs
      // (It takes in a scrap too narrow for glass beside it.)
      const l = Math.max(0, ...at.map((k) => k[1]).filter((x) => x <= way.t0)), r = Math.min(L, ...at.map((k) => k[0]).filter((x) => x >= way.t1)), p = way.t0 - l < 0.5 ? l : way.t0, q = r - way.t1 < 0.5 ? r : way.t1, c = shade(iron, 0.9);
      mtRound(way.hole, p, q, CURB_H, yT, (a, z, y0, y1) => mtRect(s, E, a, z, y0, y1, 0, c)); mtSlab(s, E, p, q, CURB_H, yT, -0.22, 0, c, (p > 0.05 ? MT_L : 0) | (q < L - 0.05 ? MT_R : 0));
      drawEntry(s, b, { wood: MT_DARK, wall: shade(iron, 0.75) }); at.push([p, q]);
    } else if (front) { mtDoor(s, E, door, yT, MT_DARK, b.accent, "lobbyB", 0.68, -0.22); at.push([door - 0.68, door + 0.68]); }
    at.sort((p, q) => p[0] - q[0]);
    if (at[0][0] > 0.01) at.unshift([0, 0]); if (at[at.length - 1][1] < L - 0.01) at.push([L, L]);
    for (let i = 0; i + 1 < at.length; i++) mtShopfront(s, E, at[i][1], at[i + 1][0], yT, { ...T, pane: 1.6, transom: f > 3 ? 0 : T.transom }, front ? i : i + 9);
    mtSlab(s, E, 0, L, yT, G, -0.22, 0, iron, MT_F | MT_B); mtSlab(s, E, 0.02, L - 0.02, G - 0.12, G + 0.1, 0, mtOut(b, 0.2), shade(iron, 1.08), MT_F | MT_T | MT_B | MT_E);
    if (!front) { mtWall(s, E, L, E.L, CURB_H, G, b.wall, b.mat); mtSideDoor(b, s, E); mtWall(s, E, 0, E.L, G, P, b.wall, b.mat); }
  }
  mtParapet(s, B, P, shade(b.wall, 0.8), dk);
  if (re) { mtWall(s, F, 0, W, G, P, b.wall, b.mat); mtClad(b, s, B, G + 0.12, P + 0.15, f - 1, U); }
  else {
    // Upstairs: a dark back wall, glass on it, and in front the columns and the beams that part the storeys.
    const ew = 0.36, brick = h(4) < 0.35, pc = brick ? b.wall : iron, k = Math.max(1, Math.min(Math.round((W - 2 * ew) / N / [1.3, 1.65, 2.6, 1.3, 1.45][kind]), Math.floor((f > 3 ? 8 : 9) / N))), M = N * k, p = (W - 2 * ew) / M, yb = top - 0.1;
    mtRect(s, F, ew, W - ew, G, yb, e0, dk); mtSlab(s, F, ew, W - ew, G, G + 0.1, e0, 0, shade(iron, 1.08), MT_T); mtWall(s, F, 0, W, yb, P, iron, "stucco");   // (with the shop cornice's top for its floor)
    for (const [q0, q1, m] of [[0, ew, MT_R], [W - ew, W, MT_L]]) { mtWall(s, F, q0, q1, G, yb, pc, brick ? b.mat : "stucco"); mtSlab(s, F, q0, q1, G, yb, e0, 0, shade(pc, 0.8), m); }
    for (let i = 1; i < M; i++) { const t = ew + p * i, big = i % k === 0, w = kind === 2 ? 0.16 : big ? 0.15 : 0.09; mtSlab(s, F, t - w, t + w, G + 0.1, yb, e0, big && kind !== 2 ? 0.07 : 0.02, iron, MT_F | MT_E); }
    for (let q = 0; q < f - 1; q++) {
      const y = G + q * U, minor = kind === 3 && q % 2 === 1 && f > 3, arched = kind === 0 || (kind === 3 && (q % 2 === 1 || q === f - 2)) || (kind === 4 && q === f - 2);
      if (q) mtSlab(s, F, minor ? ew : 0.02, minor ? W - ew : W - 0.02, y - 0.2, y + 0.3, e0, minor ? -0.08 : 0.13, minor ? b.accent : shade(iron, 1.06), MT_F | MT_T | MT_B);
      for (let i = 0; i < M; i++) {
        const side = (j: number) => j % M === 0 ? 0.04 : kind === 2 ? 0.16 : j % k === 0 ? 0.15 : 0.09, x0 = ew + p * i + side(i), x1 = ew + p * (i + 1) - side(i + 1), t = (x0 + x1) / 2, w = x1 - x0, g0 = y + (q ? 0.36 : 0.2), g1 = y + U - (q === f - 2 ? 0.1 : 0.24);   // (from one column's side to the next's)
        if (mtHas(b, "bricked") && (i * 3 + q * 5 + b.model) % 7 < 2) { mtRect(s, F, t - w / 2, t + w / 2, g0, g1, e0 + 0.03, shade(iron, 0.85)); continue; }
        if (arched) mtRect(s, F, x0, x1, g0, g1, e0 + 0.02, iron, mtGl("arch", i, q + 1));
        else if (kind === 2 && w > 1.9) for (const d of [0, 1]) mtRect(s, F, t - w / 2 + d * (w / 2 + 0.03), t - 0.03 + d * (w / 2 + 0.03), g0 + 0.1, g1, e0 + 0.02, 0xffffff, mtGl("light", i, q + 1, d, 2));
        else mtRect(s, F, t - w / 2, t + w / 2, g0 + 0.05, g1, e0 + 0.02, 0xffffff, mtGl(h(5) < 0.5 ? "sashC" : "pane", i, q + 1));
      }
    }
    // The cornice, with a pediment, a name tablet or urn blocks over it.
    mtCornice(b, s, B, P - 0.42, "iron", iron, false); const o = mtOut(b, 0.6), m = W / 2, crown = Math.floor(h(6) * 4), y = P + 0.08, c = shade(iron, 0.95);
    if (crown === 1) mtShape(s, F, [[m - W * 0.2, y], [m, y + 0.55 + W * 0.05], [m + W * 0.2, y]], y, c, iron, o, 0.5, 0.2);
    else if (crown === 2) mtShape(s, F, [[m - W * 0.2, y], [m - W * 0.2, y + 0.45], ...mtArc(m - W * 0.15, m + W * 0.15, y + 0.45, 0.65, 4), [m + W * 0.2, y + 0.45], [m + W * 0.2, y]], y, c, iron, o, 0.5, 0.15);
    if (crown !== 3) for (const t of [0.35, W - 0.35]) mtSlab(s, F, t - 0.28, t + 0.28, y, y + 0.7, o - 0.55, o, iron, MT_F | MT_E | MT_T | MT_K);
    if (crown === 1 || crown === 2) mtFine(s, () => mtRect(s, F, m - W * 0.09, m + W * 0.09, y + 0.12, y + 0.42, o + 0.07, b.accent));
  }
  B.sides.forEach((E, i) => { if (B.st[i] && !re) mtCornice(b, s, { ...B, F: E, W: E.L, st: [false, false] }, P - 0.62, "corbel", shade(b.wall, 0.85)); });
  mtSides(b, s, B, G + 0.2, f - 1, U, undefined, re ? 5.8 : 0.4);
  mtLater(b, s, B, rnd);
};

// A neighbourhood bar with flats over it: a mostly solid front with small high windows, and a sign hung out over the street.
const mtTavern: MtDraw = (b, _g, s, rnd) => {
  const h = (k: number) => mtH(b, k), t2 = (k: number) => mtShopH(b, k), W = b.a1 - b.a0, f = b.floors, G = CURB_H + 3.85 + 0.3 * h(1), U = 3.05 + 0.3 * h(2), top = G + (f - 1) * U + 0.2, re = mtHas(b, "reface"), bayed = f > 1 && Math.floor(h(4) * 4) % 2 === 1 && (re || Math.floor(h(5) * 4) > 1), P = top + Math.max(bayed ? 0.8 : 0, (f === 1 ? 0.95 : 0.6) + 0.3 * h(3)), yT = G - 0.6;   // (a bay's head stays under a cornice)
  const B = mtBody(b, s, top, P), { F, door } = B, wd = shade(b.wall, 0.85), stone = b.trim, up = Math.floor(h(4) * 4), gable = Math.floor(h(5) * 4), ink = mtPick(t2(1), MT_INKS), glow = mtPick(t2(2), [0xffb84a, 0xff6a3c, 0x58d0a8, 0xffd98a]);
  const bar = re || b.year > 1933 && t2(3) < 0.6 ? 3 : mtPick(t2(3), [0, 0, 1, 1, 2]), tile = mtPick(t2(4), [0x2f5f4c, 0x7a2c28, 0x2c4668, 0xc9a45a, 0x3a3330]), CUT = 1.75, way = mtWay(b), dh = way ? way.half : 0.75;
  for (const [E, front] of mtFronts(B)) mtWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  mtParapet(s, B, P, shade(b.wall, 0.8), stone);
  const cuts = [0, 1].map((i) => B.st[i] && (i ? W - door : door) > CUT + Math.max(1.3, dh + 0.2));
  for (const [E, front, end] of mtFronts(B)) {
    const lo = cuts[front ? 0 : end] ? CUT : 0, hi = front ? (cuts[1] ? W - CUT : W) : Math.min(E.L, lo + 4.6), y0 = CURB_H, runs: [number, number][] = front ? [[lo, way && way.t0 < 0.1 ? 0 : door - dh], [way && way.t1 > W - 0.1 ? W : door + dh, hi]] : [[lo, hi]];
    if (front) {
      // Its door under a fanlight, in a surround of the front's own stuff.
      const c = bar === 0 ? shade(ink, 0.85) : bar === 1 ? shade(tile, 0.8) : bar === 2 ? stone : MT_DARK;
      if (way) {
        const p = runs[0][1], q = runs[1][0]; mtRound(way.hole, p, q, y0, yT, (a, z, ya, yb) => mtRect(s, F, a, z, ya, yb, 0, c)); mtSlab(s, F, p, q, y0, yT, -0.24, 0, c, MT_E);
        drawEntry(s, b, { wood: bar === 2 ? shade(stone, 0.8) : shade(c, 1.35), wall: shade(c, 0.8) });
      } else { mtSlab(s, F, door - 0.75, door + 0.75, y0, yT, -0.24, 0, c, MT_F | MT_E); mtRect(s, F, door - 0.52, door + 0.52, y0, y0 + 2.25, 0.015, b.accent); }
      if (way) { /* (drawn whole) */ } else if (bar === 3) mtDisc(s, F, door, y0 + 1.6, 0.27, 0.03, 0xd9b46a, MT_LIT); else mtRect(s, F, door - 0.36, door + 0.36, y0 + 1.15, y0 + 2.05, 0.03, 0xffffff, mtGl("steel", 3));
      if (way) { /* (and its light) */ } else if (bar === 2) mtRect(s, F, door - 0.55, door + 0.55, y0 + 2.35, yT - 0.05, 0.015, stone, { ...mtGl("arch", 3), v: 1 - 50 / 128, vl: 41 / 128 }); else mtRect(s, F, door - 0.52, door + 0.52, y0 + 2.38, yT - 0.12, 0.015, 0xffffff, mtGl("strip", 3));
    } else { mtWall(s, E, hi, E.L, y0, yT, b.wall, b.mat); mtSlab(s, E, hi, hi + 0.03, y0, yT, -0.24, 0, b.wall, MT_L); mtSideDoor(b, s, E); if (E.L - hi > 5) for (const t of mtEven(Math.floor((E.L - hi - 3) / 2.6), hi + 0.3, E.L - 2.6)) mtWin(s, E, t, 0.9, y0 + 1.75, 0.95, { gl: ["steel"] }, 5, 0); }
    runs.forEach(([p, q], j) => {
      const w = q - p, r = front ? j : 6 + j; if (w < 0.05) return;
      if (bar === 0) {
        // Dark timber: pilasters, a panelled foot and leaded lights over it.
        mtRect(s, E, p, q, y0, yT, -0.2, ink); if (w < 0.8) return; const n = Math.max(1, Math.round(w / 1.9)), k = w / n;
        for (let i = 0; i <= n; i++) { const t = mtClamp(p + k * i, p + 0.12, q - 0.12); mtSlab(s, E, t - 0.12, t + 0.12, y0, yT, -0.2, 0, shade(ink, 1.25), MT_F | (i ? MT_L : 0) | (i < n ? MT_R : 0)); }
        for (let i = 0; i < n; i++) { const a = p + k * i + 0.25, z = p + k * (i + 1) - 0.25; mtRect(s, E, a, z, y0 + 1.35, y0 + 2.6, -0.17, 0xffffff, mtGl("steel", r + i)); mtFine(s, () => mtRect(s, E, a, z, y0 + 0.25, y0 + 1.1, -0.18, shade(ink, 1.45))); }
      } else if (bar === 1) {
        // Glazed tile with pale bands, and small windows in it.
        mtWall(s, E, p, q, y0, yT, tile, "tile"); mtRect(s, E, p, q, y0 + 1.12, y0 + 1.28, 0.012, 0xe8dcb8); mtRect(s, E, p, q, yT - 0.3, yT - 0.12, 0.012, 0xe8dcb8);
        if (w > 1.2) mtEven(Math.max(1, Math.round(w / 2.3)), p, q).forEach((t, i) => mtWin(s, E, t, Math.min(1.35, w - 0.5), y0 + 1.6, 1.0, { gl: ["steel"], trim: MT_DARK, tw: 0.09 }, r + i, 0));
      } else if (bar === 2) {
        // The building's own brick with arched windows on a stone foot.
        mtWall(s, E, p, q, y0 + 0.8, yT, b.wall, b.mat); mtRect(s, E, p, q, y0, y0 + 0.8, 0.0, shade(stone, 0.88));
        if (w > 1.3) mtEven(Math.max(1, Math.round(w / 2.4)), p, q).forEach((t, i) => mtRect(s, E, t - Math.min(0.85, w * 0.42), t + Math.min(0.85, w * 0.42), y0 + 1.2, y0 + 3.0, 0.02, b.wall, mtGl("brickArch", r + i)));
      } else {
        // A front of the 1930s to 50s: smooth coloured panels, bands of steel, and glass block that glows.
        const c = mtPick(t2(5), [0x31343a, 0x6a2a2a, 0x2f5450, 0xd8ccb0]); mtRect(s, E, p, q, y0, yT, 0, c); for (const y of [0.55, 0.8]) mtRect(s, E, p, q, y0 + y, y0 + y + 0.1, 0.012, 0xb9bdba);
        if (w > 1.1) mtPanes(s, E, p + 0.35, q - 0.35, y0 + 1.5, y0 + 2.45, 0.02, 1.7, "steel", r, 0);
      }
    });
    // The fascia over it, and its moulding.
    const fc = bar === 0 ? ink : bar === 1 ? shade(tile, 0.75) : bar === 2 ? stone : b.accent; mtRect(s, E, 0.02, front ? W - 0.02 : hi, yT + 0.02, G - 0.05, 0.03, fc);
    mtSlab(s, E, 0.02, front ? W - 0.02 : hi, G - 0.05, G + 0.13, 0, mtOut(b, bar === 0 ? 0.42 : 0.2), bar === 3 ? 0xb9bdba : shade(fc, 1.2)); if (front) mtFine(s, () => { const k = W * (0.16 + 0.12 * t2(6)), m = t2(7) < 0.5 ? W / 2 : door < W / 2 ? W - k - 0.6 : k + 0.6; mtRect(s, F, m - k, m + k, yT + 0.17, G - 0.18, 0.045, bar === 3 ? glow : bar === 2 ? ink : 0xe2c070, bar === 3 ? MT_GLOW : MT_NONE); });
    if (bar === 0) mtSlab(s, E, lo, hi, yT, yT + 0.02, -0.2, 0, shade(ink, 0.7), MT_B);
  }
  // The corner entrance: its door across the corner, under the wall's square corner.
  cuts.forEach((on, i) => {
    if (!on) return;
    const c = i ? W : 0, k = i ? -1 : 1, q = mtOn(F, c, -CUT, c + k * CUT, 0, -k * 5, 5), m = q.L / 2, y0 = CURB_H, wc = bar === 0 ? ink : bar === 1 ? tile : bar === 2 ? stone : MT_DARK;
    mtRect(s, q, 0, q.L, y0, yT, 0, wc); mtRect(s, q, m - 0.62, m + 0.62, y0, y0 + 2.3, 0.015, b.accent); mtRect(s, q, m - 0.46, m + 0.46, y0 + 0.9, y0 + 2.1, 0.03, 0xffffff, mtGl("steel", 5)); mtRect(s, q, m - 0.62, m + 0.62, y0 + 2.42, yT - 0.1, 0.015, glow, MT_GLOW);
    mtTri(s, F, [c, 0, yT], [c, -CUT, yT], [c + k * CUT, 0, yT], [c, 0, yT + 1], shade(stone, 0.7));
  });
  // The flats.
  const win: MtWin = re ? { gl: ["slide"], trim: 0xc8cccd, tw: 0.07 } : { gl: [mtPick(h(6), ["sashA", "sashB", "sashC"] as const)], trim: h(7) < 0.6 ? stone : b.accent, tw: 0.09, sill: stone, hood: h(8) < 0.6 ? stone : undefined }, turret = up === 3 && f > 1 ? cuts.findIndex((x) => x) : -1, y1 = G + 0.45, metal = h(9) < 0.5 ? b.accent : shade(stone, 0.8);
  if (f > 1) {
    const bay = up === 1 || (up === 3 && turret < 0), bwid = Math.min(3, W * 0.42), left = door > W / 2, bc = up === 1 && W < 7.6 ? W / 2 : left ? 0.5 + bwid / 2 : W - 0.5 - bwid / 2;
    // (Its pointed hat ends below the top of the gable behind it, and there is none under a cornice.)
    const off = Math.abs(bc - W / 2) / (W / 2 - 0.7), up1 = re || gable > 1 ? 0 : gable === 0 ? Math.min(2.4, W * 0.24) * Math.min(1, (1 - off) / 0.7) - 0.3 : Math.min(1.7, W * 0.2) * (1 - off * off), hat = up === 3 ? Math.min(1.5, P + up1 - (G + 0.54 + (f - 1) * U) - 0.1) : 0;
    if (bay) mtBay(s, F, bc - bwid / 2, bc + bwid / 2, mtOut(b, 0.75), y1, f - 1, U, metal, shade(metal, 0.78), win.gl[0], metal, hat > 0.5 ? hat : 0);
    const spans: [number, number][] = bay ? [[0.35, bc - bwid / 2 - 0.2], [bc + bwid / 2 + 0.2, W - 0.35]] : [[turret === 0 ? 2.1 : 0.4, W - (turret === 1 ? 2.1 : 0.4)]];
    for (const [p, q] of spans) if (q - p > 1.3) { const n = Math.max(1, Math.round((q - p) / (up === 2 ? 1.7 : 2.1))); for (let j = 0; j < f - 1; j++) mtEven(n, p, q).forEach((t, i) => {
      const y = G + 0.8 + j * U; if (mtHas(b, "bricked") && (i + j * 2 + b.model) % 3 === 0) { mtFilled(s, F, t, 1, y, U - 1.4, b.wall, stone); return; }
      if (up === 2 && !re) mtRect(s, F, t - 0.68, t + 0.68, y - 0.1, y + U - 1.1, 0.02, b.wall, mtGl("brickArch", i, j + 1)); else mtWin(s, F, t, 0.95, y, U - 1.4, win, i, j + 1);
    }); }
  }
  // A round tower on the corner, under a cone.
  if (turret >= 0) {
    const R = 1.45, o = mtOut(b, 0.8), c = turret ? W - R + o : R - o, e = o - R, y2 = P + 0.7, [x, z] = F.P(c, e), ang = (i: number) => (i + 0.5) * Math.PI / 4;
    const pts = Array.from({ length: 9 }, (_, i): [number, number] => [c + R * Math.cos(ang(i)), e + R * Math.sin(ang(i))]);
    for (let i = 0; i < 8; i++) {
      const [ta, ea] = pts[i], [tb, eb] = pts[i + 1], mt = (ta + tb) / 2 - c, me = (ea + eb) / 2 - e, out = turret ? mt > -0.5 || me > 0.5 : mt < 0.5 || me > 0.5; const q = mtOn(F, ta, ea, tb, eb, mt * 5, me * 5);
      if (!out) { mtRect(s, q, 0, q.L, top, y2, 0, shade(metal, 0.85)); continue; }   // (over the roof)
      mtRect(s, q, 0, q.L, yT + 0.35, y2, 0, metal); mtTri(s, F, [ta, ea, yT + 0.35], [tb, eb, yT + 0.35], [c + (turret ? -0.4 : 0.4), e - 0.4, yT + 0.05], [c, e, yT + 2], shade(metal, 0.7));
      const g = (turret ? mt * me < -0.5 : mt * me > 0.5) ? 0.28 : 0.14;   // (a side that runs into a wall has a narrower window, clear of it)
      if (turret ? mt > 0.5 || me > 0.9 : mt < -0.5 || me > 0.9) for (let j = 0; j < f - 1; j++) mtRect(s, q, g, q.L - g, y1 + 0.65 + j * U, y1 + U - 0.45 + j * U, 0.02, 0xffffff, mtGl(win.gl[0], i, j + 1));
    }
    s.cone(x, y2 + 1.3, z, R + 0.15, 2.6, b.roof === 0x7a4a40 ? 0x4d5052 : shade(b.roof, 0.85), 8, 0, Math.PI / 8);
  }
  mtSides(b, s, B, G + 0.1, f - 1, U, undefined, turret >= 0 ? 2 : 0.4);
  // Its top: a stepped or a curved gable with the brewery's badge, a corbelled brick cornice, or a metal one.
  const Bt: MtBody = turret < 0 ? B : { ...B, st: [false, false] };   // (a cornice ends inside the tower)
  const wc = shade(b.wall, 0.95), m = W / 2, g0 = turret === 0 ? 2.2 : 0.02, g1 = turret === 1 ? W - 2.2 : W - 0.02, gm = (g0 + g1) / 2;
  if (gable === 0 && !re) { const r = Math.min(2.4, W * 0.24); mtShape(s, F, mtSteps(g0 + 0.3, g1 - 0.3, P, r, 3), P, wc, stone); mtEmblem(s, F, gm, P + r * 0.3, 0.62, 0, Math.floor(h(10) * 3), stone, b.accent); }
  else if (gable === 1 && !re) { const r = Math.min(1.7, W * 0.2); mtShape(s, F, mtArc(g0 + 0.7, g1 - 0.7, P, r, 6), P, wc, stone); mtEmblem(s, F, gm, P + r * 0.25, 0.55, 0, 0, stone, b.accent); }
  else if (gable === 2 && !re) mtCornice(b, s, Bt, P - 0.45, "corbel", shade(b.wall, 0.8), turret < 0);
  else mtCornice(b, s, Bt, P - 0.2, re ? "cope" : "mould", re ? stone : metal, turret < 0);
  if (f === 1 && gable > 1) mtSlab(s, F, m - W * 0.24, m + W * 0.24, G + 0.25, P - 0.6, 0, 0.1, ink);
  { const k = re ? 0 : Math.floor(t2(8) * 3); mtSign(b, s, F, turret >= 0 ? door : door < W / 2 ? 0.3 : W - 0.3, f > 1 ? G + 0.3 : Math.min(G + 0.3, P - [2.35, 1, 1.2][k]), k, ink, glow); }   // (at the end of the front, clear of the windows, and no higher than a low wall)
  if (mtHas(b, "awning")) { const o = mtOut(b, 1.1), p = door - 1.3 > 0.1 ? door - 1.3 : 0.1, q = Math.min(W - 0.1, door + 1.3), y = G - 0.08, yb = MT_LOW + 0.15, c = b.accent; mtQuad(s, F, [p, o, yb], [q, o, yb], [q, 0.05, y], [p, 0.05, y], c); mtRect(s, F, p, q, yb - 0.14, yb, o, 0xe9dfc6); mtQuad(s, F, [p, 0.05, y - 0.02], [q, 0.05, y - 0.02], [q, o, yb - 0.02], [p, o, yb - 0.02], shade(c, 0.6)); mtTri(s, F, [p, 0.05, y], [p, o, yb], [p, 0.05, yb], [p + 1, 0, y], shade(c, 0.8)); mtTri(s, F, [q, 0.05, y], [q, o, yb], [q, 0.05, yb], [q - 1, 0, y], shade(c, 0.8)); }
  mtLater(b, s, B, rnd);
};

// A union's, lodge's or club's hall: a tall assembly room with great windows over a lower ground floor.
const mtHall: MtDraw = (b, _g, s, rnd) => {
  const h = (k: number) => mtH(b, k), W = b.a1 - b.a0, f = b.floors, deco = b.year > 1922 && h(1) < 0.6, kind = deco ? 3 : Math.floor(h(1) * 997) % 3, G = CURB_H + 4.1 + 0.3 * h(2), mid = f > 2 ? 3.4 : 0, HA = 5.3 + 0.9 * h(3), Y = G + mid, top = Y + HA, P = top + 0.75, rec = 0.34;
  const B = mtBody(b, s, top, P, rec), { F, door } = B, stone = b.trim, n = W < 12.5 ? 3 : 5, m = W / 2, wd = shade(b.wall, 0.85), base = kind === 2 || h(4) < 0.4 ? stone : b.wall, bm: Material = base === stone ? "stone" : b.mat, ew = kind === 1 ? 0.9 : 0.7, bw = (W - 2 * ew) / n, bays = mtEven(n, ew, W - ew);
  // The ground floor: offices' windows, or shops to pay the rent, either side of the great door.
  const way = mtWay(b), dw = way ? way.half + 0.1 : 1.35, T = mtTenant(b, mtPick(mtShopH(b, 9), [MT_DARK, shade(b.accent, 0.8), 0x4a3626])), yS = G - 0.75;
  const yD = Math.max(CURB_H + 3.25, way ? way.y : 0), foot = (t0: number, t1: number, y1: number) => mtRound(way && { t0: way.t0, t1: way.t1, y0: CURB_H, y1: Math.min(yD, y1), rise: 0 }, t0, t1, CURB_H, y1, (a, z, ya, yb) => mtWall(s, F, a, z, ya, yb, base, bm));   // (the wall, round the entrance's portal)
  if (b.shop) {
    mtWall(s, F, 0, W, yS, G, base, bm); const solids: [number, number][] = [[0, 0.5], [door - dw, door + dw], [W - 0.5, W]]; foot(Math.max(0.5, door - dw), Math.min(W - 0.5, door + dw), yS);
    for (const [p, q] of [solids[0], solids[2]]) mtWall(s, F, p, q, CURB_H, yS, base, bm);
    for (const [p, q] of [[0.5, door - dw], [door + dw, W - 0.5]]) if (q - p > 0.05) { mtShopfront(s, F, p, q, yS, T, p < door ? 0 : 1); mtQuad(s, F, [p, 0, CURB_H], [p, -0.22, CURB_H], [p, -0.22, yS], [p, 0, yS], shade(base, 0.8)); mtQuad(s, F, [q, -0.22, CURB_H], [q, 0, CURB_H], [q, 0, yS], [q, -0.22, yS], shade(base, 0.8)); mtSlab(s, F, p, q, yS, yS + 0.02, -0.22, 0, shade(base, 0.6), MT_B); mtRect(s, F, p + 0.05, q - 0.05, yS + 0.05, G - 0.2, 0.03, T.bulk); }
  } else { foot(0, W, G); bays.forEach((t, i) => { if (Math.abs(t - door) > (way ? way.half + Math.min(1.5, bw - 0.7) / 2 + 0.2 : 1.35 + 0.7)) mtWin(s, F, t, Math.min(1.5, bw - 0.7), 1.35, 1.75, { gl: [kind === 3 ? "steel" : "sashC"], trim: shade(stone, 0.9) }, i, 0); }); }
  // The assembly room's front.
  const sill = Y + 0.95, glass: MtGlass = kind === 3 || h(5) < 0.5 ? "steel" : "steelB", shut = mtHas(b, "bricked");   // (it has its outer windows bricked up)
  const pane = (t: number, w: number, y0: number, y1: number, i: number) => { if (shut && Math.abs(t - m) > Math.max(W * 0.22, bw * 1.5)) mtRect(s, F, t - w / 2, t + w / 2, y0, y1, -rec + 0.05, shade(b.wall, 0.75)); else for (const q of [0, 1]) mtRect(s, F, t - w / 2, t + w / 2, q ? y0 + (y1 - y0) * 0.55 : y0, q ? y1 : y0 + (y1 - y0) * 0.55, -rec + 0.04, 0xffffff, mtGl(glass, i, 2 + q)); };
  if (kind < 2) {
    // Great windows set deep in the wall: a row of round arches, or an arch between tall lights.
    const three = n === 3 || kind === 1, wide = kind === 0 ? Math.min(2.3, bw - 0.7) : 0, holes: MtHole[] = [];
    if (kind === 0) for (const t of three ? bays : bays.slice(1, 4)) holes.push({ t0: t - wide / 2, t1: t + wide / 2, y0: sill, y1: Math.min(top - 0.55, sill + 2.6 + wide / 2), rise: wide / 2 });
    else { const c = Math.min(4.2, W * 0.34), l = Math.min(1.5, W * 0.13), g = c / 2 + 0.7 + l / 2; holes.push({ t0: m - c / 2, t1: m + c / 2, y0: sill, y1: top - 0.5, rise: Math.min(c / 2, 1.7) }); for (const d of [-1, 1]) holes.push({ t0: m + d * g - l / 2, t1: m + d * g + l / 2, y0: sill, y1: top - 1.9, rise: 0 }); }
    mtHoled(s, F, 0, W, G, P, holes, b.wall, b.mat, rec - 0.02, shade(b.wall, 0.75));
    holes.forEach((q, i) => { const w = q.t1 - q.t0, t = (q.t0 + q.t1) / 2; pane(t, w, q.y0, q.y1, i); if (w > 2.6) for (const d of [-1, 1]) mtSlab(s, F, t + d * w * 0.17 - 0.09, t + d * w * 0.17 + 0.09, q.y0, q.y1 - 0.12, -rec, -0.1, stone, MT_F | MT_E); if (q.rise) mtRing(s, F, t, w, q.y1 - q.rise, q.rise, 0.34, 0.03, stone); else mtRect(s, F, q.t0 - 0.12, q.t1 + 0.12, q.y1, q.y1 + 0.32, 0.03, stone); });
    if (kind === 0 && !three) for (const t of [bays[0], bays[4]]) if (shut) mtFilled(s, F, t, bw * 0.6, sill, 3.2, b.wall, stone); else mtRect(s, F, t - bw * 0.36, t + bw * 0.36, sill - 0.05, sill + 3.6, 0.02, b.wall, mtGl("brickArch", 5, 2));
    mtSlab(s, F, 0.02, W - 0.02, sill - 0.28, sill - 0.08, 0, 0.12, stone, MT_F | MT_T | MT_B);
    if (kind === 1) for (const t of [0.4, W - 0.4]) mtSlab(s, F, t - 0.36, t + 0.36, G + 0.2, P + 0.35, -0.29, 0.14, shade(b.wall, 1.05), MT_F | MT_E | MT_T | MT_K);
  } else {
    // Tall lights between piers: stone pilasters under a pediment, or brick fins that climb past the roof.
    const w = bw - (kind === 2 ? 1.0 : 0.8), y1 = top - (kind === 2 ? 0.55 : 0.35), holes = bays.map((t): MtHole => ({ t0: t - w / 2, t1: t + w / 2, y0: sill - 0.25, y1, rise: 0 }));
    mtHoled(s, F, 0, W, G, P, holes, b.wall, b.mat, rec - 0.02, shade(b.wall, 0.75)); bays.forEach((t, i) => { pane(t, w, sill - 0.25, y1, i); if (kind === 3) mtRect(s, F, t - w / 2, t + w / 2, sill + 1.75, sill + 2.35, -rec + 0.06, b.accent); });
    for (let i = 0; i <= n; i++) { const t = mtClamp(ew + bw * i, 0.4, W - 0.4), c = Math.abs(i - n / 2) < 1, pw = kind === 2 ? 0.3 : 0.2; if (kind === 2) { mtSlab(s, F, t - pw, t + pw, G + 0.24, top - 0.2, 0, 0.18, stone, MT_F | MT_E); } else mtSlab(s, F, t - pw, t + pw, G + 0.2, P + (c ? 1.5 : 0.35), -0.29, 0.22, c ? stone : shade(b.wall, 1.08), MT_F | MT_E | MT_T | MT_K); }
  }
  if (mid) for (let i = 0; i < n; i++) mtWin(s, F, bays[i], Math.min(1.25, bw - 0.9), G + 0.95, 1.75, { gl: ["sashA", "sashC"], trim: stone, tw: 0.09 }, i, 1);
  mtSlab(s, F, 0.02, W - 0.02, G, G + 0.2, 0, 0.16, stone, MT_F | MT_T | MT_B);
  // The door: a stone portal flush with the wall, under a hood with a lamp-lit light.
  if (way) {
    const c = kind === 3 ? b.accent : shade(stone, 1.05), y1 = Math.min(yD, b.shop ? yS : G); mtRound(way.hole, way.t0, way.t1, CURB_H, y1, (a, z, ya, yb) => mtRect(s, F, a, z, ya, yb, 0, c));
    drawEntry(s, b, { stone: shade(stone, 0.92), wood: kind === 3 ? stone : MT_DARK, wall: shade(c, 0.75) });
  } else { mtRect(s, F, door - 1.15, door + 1.15, CURB_H, yD, 0.012, kind === 3 ? b.accent : shade(stone, 1.05)); mtRect(s, F, door - 0.8, door + 0.8, CURB_H, CURB_H + 2.95, 0.025, MT_DARK); for (const d of [-1, 1]) mtRect(s, F, door + d * 0.385 - 0.355, door + d * 0.385 + 0.355, CURB_H, CURB_H + 2.2, 0.035, kind === 3 ? shade(stone, 0.75) : b.accent); mtRect(s, F, door - 0.74, door + 0.74, CURB_H + 2.3, CURB_H + 2.85, 0.035, 0xffffff, mtGl("strip", 3)); }
  const o = mtOut(b, 0.55); if (kind === 3) mtSlab(s, F, door - 1.4, door + 1.4, yD + 0.02, yD + 0.24, 0, o, stone); else { mtSlab(s, F, door - 1.3, door + 1.3, yD + 0.02, yD + 0.2, 0, o, stone, MT_F | MT_B | MT_E | MT_T); mtShape(s, F, kind === 0 ? mtArc(door - 1.2, door + 1.2, yD + 0.2, 0.7, 4) : [[door - 1.25, yD + 0.2], [door, yD + 0.85], [door + 1.25, yD + 0.2]], yD + 0.2, shade(stone, 0.9), stone, o - 0.06, o - 0.07, 0.12); }
  // The sides: brick, with the assembly room's windows along a street.
  B.sides.forEach((E, i) => { if (B.st[i]) { mtWall(s, E, 0, E.L, CURB_H, P, b.wall, b.mat); mtSideDoor(b, s, E); mtEven(Math.round(E.L / 4.6), 0.4, E.L - 0.4).forEach((t, j) => { mtRect(s, E, t - 0.95, t + 0.95, sill, sill + 3.5, 0.02, b.wall, mtGl(kind < 2 ? "brickArch" : "arch", j, 2)); if (t < E.L - 3.4) mtWin(s, E, t, 1.2, 1.5, 1.5, { gl: ["sashA"] }, j, 0); if (mid) mtWin(s, E, t, 1.2, G + 0.95, 1.7, { gl: ["sashA"] }, j, 1); }); mtSlab(s, E, 0.02, E.L - 0.02, G, G + 0.2, 0, 0.16, stone, MT_F | MT_T | MT_B); } else if (b.flank[i] === "gap") for (const x of [0.3, 0.55, 0.8]) mtRect(s, E, E.L * x - 0.8, E.L * x + 0.8, sill, sill + 3.2, 0.02, shade(b.wall, 0.93), mtGl("brickArch", 8, 2)); });
  // Its top and its badge.
  mtParapet(s, B, P, wd, stone); const em = Math.floor(h(6) * 3), wc = shade(b.wall, 0.95), lit = h(7) < 0.4 ? MT_LIT : -1;
  if (kind === 0) { const r = W * 0.17 + 0.5; if (h(8) < 0.5) mtShape(s, F, [[0.02, P], [m, P + r + 0.8], [W - 0.02, P]], P, wc, stone); else mtShape(s, F, [[m - W * 0.3, P], [m - W * 0.3, P + 0.5], ...mtArc(m - W * 0.22, m + W * 0.22, P + 0.5, r * 0.8, 6), [m + W * 0.3, P + 0.5], [m + W * 0.3, P]], P, wc, stone); mtEmblem(s, F, m, P + r * 0.42, Math.min(0.95, W * 0.075), 0, em, stone, b.accent, lit); mtCornice(b, s, B, P - 0.2, "cope", stone); }
  else if (kind === 1) { const r = Math.min(3.4, W * 0.22); mtShape(s, F, mtSteps(0.8, W - 0.8, P, r, W > 13 ? 4 : 3), P, wc, stone); mtEmblem(s, F, m, P + r * 0.42, Math.min(0.95, W * 0.075), 0, em, stone, b.accent, lit); mtCornice(b, s, B, P - 0.2, "cope", stone); }
  else if (kind === 2) { mtCornice(b, s, B, P - 0.42, "mould", stone); mtShape(s, F, [[m - W * 0.34, P], [m, P + W * 0.13], [m + W * 0.34, P]], P, wc, stone, 0.1, 0.5, 0.26); mtEmblem(s, F, m, P + W * 0.045, Math.min(0.6, W * 0.045), 0.1, em, stone, b.accent); }
  else { const k = bw * (n === 3 ? 0.5 : 0.5); mtSlab(s, F, m - k, m + k, P, P + 1.2, -0.28, 0.0, wc, MT_F | MT_K | MT_T); mtCornice(b, s, B, P - 0.18, "cope", stone); mtEmblem(s, F, m, P + 0.45, 0.62, 0, em, stone, b.accent, lit); }
  // A flagstaff on the roof.
  if (h(9) < 0.6) mtFine(s, () => { const t = kind === 3 ? m : W * 0.5, y = P + (kind === 0 ? W * 0.17 + 0.8 : kind === 1 ? Math.min(3.4, W * 0.22) : kind === 2 ? W * 0.13 : 1.3) - 0.3; mtSlab(s, F, t - 0.05, t + 0.05, top, y + 3.4, -0.75, -0.65, 0xd8d4c8, MT_F | MT_E | MT_K); mtQuad(s, F, [t + 0.05, -0.7, y + 2.2], [t + 1.7, -0.7, y + 2.1], [t + 1.7, -0.7, y + 3.2], [t + 0.05, -0.7, y + 3.3], b.accent); mtQuad(s, F, [t + 1.7, -0.71, y + 2.1], [t + 0.05, -0.71, y + 2.2], [t + 0.05, -0.71, y + 3.3], [t + 1.7, -0.71, y + 3.2], b.accent); });
  mtLater(b, s, B, rnd);
};

// A buttress's sloped head from e1 out at y0 to e0, the wall, at y1, with its sides.
function mtCapped(s: Batch, F: MtFace, t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, c: number, side: number) {
  mtQuad(s, F, [t0, e1, y0], [t1, e1, y0], [t1, e0, y1], [t0, e0, y1], c);
  for (const t of [t0, t1]) mtTri(s, F, [t, e1, y0], [t, e0, y0], [t, e0, y1], [(t0 + t1) / 2, e0, y0], side);
}
// What stands on a church tower: a steep four-sided spire, an eight-sided one between pinnacles, an onion dome on a
// drum, or battlements. [t0, t1, e0, e1] is the tower on face F, and y its top.
const MT_ONION: [number, number][] = [[0.6, 0], [1, 0.27], [0.86, 0.48], [0.34, 0.74], [0, 1]];
function mtSteeple(s: Batch, F: MtFace, q: [number, number, number, number], y: number, kind: number, c: number, stone: number, high: number) {
  const [t0, t1, e0, e1] = q, w = t1 - t0, t = (t0 + t1) / 2, e = (e0 + e1) / 2, [x, z] = F.P(t, e), o = 0.12; let tip = y;
  if (kind === 0) {
    const C: MtP3[] = [[t0 - o, e0 - o, y], [t0 - o, e1 + o, y], [t1 + o, e1 + o, y], [t1 + o, e0 - o, y]]; tip = y + high; for (let i = 0; i < 4; i++) mtTri(s, F, C[i], C[(i + 1) % 4], [t, e, tip], [t, e, y], shade(c, [0.86, 1.05, 0.95, 0.8][i]));
  } else if (kind === 1) {
    tip = y + high; s.cone(x, y + high / 2, z, w * 0.5, high, c, 8, 0, Math.PI / 8); mtSlab(s, F, t0, t1, y - 0.02, y, e0, e1, shade(stone, 0.8), MT_T);
    for (const a of [t0 + 0.24, t1 - 0.24]) for (const b of [e0 + 0.24, e1 - 0.24]) { const [px, pz] = F.P(a, b); s.cone(px, y + 0.95, pz, 0.34, 1.9, stone, 4, 0, Math.PI / 4); }
  } else if (kind === 2) {
    const r = w * 0.5, H = r * 2.5; mtSlab(s, F, t0, t1, y - 0.02, y, e0, e1, shade(stone, 0.8), MT_T); s.tubeSeg(x, y + 0.5, z, r * 0.62, 1, stone, 6); s.lathe("mtonion", MT_ONION, x, y + 0.95, z, r * 1.02, H, c, 7); tip = y + 0.95 + H - 0.15;
  } else {
    mtSlab(s, F, t0, t1, y - 0.02, y, e0, e1, 0x55585a, MT_T); const k = w * 0.27;
    for (const a of [t0, t1 - k]) for (const b of [e0, e1 - k]) mtSlab(s, F, a, a + k, y, y + 1.1, b, b + k, stone, MT_F | MT_K | MT_E | MT_T);
    return;
  }
  mtFine(s, () => { const g = 0xd8b45a; mtSlab(s, F, t - 0.06, t + 0.06, tip - 0.2, tip + 1.3, e - 0.06, e + 0.06, g, MT_F | MT_E | MT_K); mtSlab(s, F, t - 0.42, t + 0.42, tip + 0.7, tip + 0.84, e - 0.05, e + 0.07, g, MT_F | MT_T | MT_K); });
}
// A parish church: its nave's gable to the street, and by its design a tower at a corner, one in the middle, a pair, or
// only a belfry on the gable.
const mtChurch: MtDraw = (b, _g, s, _rnd) => {
  const h = (k: number) => mtH(b, k), W = b.a1 - b.a0, D = b.d, door = mtClamp(b.door - b.a0, 0.7, W - 0.7), way = mtWay(b), k = way ? way.half + 0.1 : 1.3, east = h(1) < 0.3, round = east || h(2) < 0.35, stone = b.trim, wd = shade(b.wall, 0.93), F = mtFace(b.side, b.a0, b.n0, b.a1, b.n0, 0, -1);
  // The plan: which end a corner tower stands at follows the door, so that the door keeps clear of it or stands well inside it.
  const pick = Math.floor(h(3) * 100), off = 0.2, plan0 = W > 11.5 && (east ? pick < 55 : pick < 12) ? 2 : pick < 60 ? 1 : pick < 82 || W < 9.8 ? 0 : 3, tw0 = plan0 === 2 ? mtClamp(W * 0.26, 2.9, 3.5) : mtClamp(W * 0.33, 3.2, 4.5);
  // (An entrance of its own stands wholly in a tower or clear of it: where it would straddle a tower's edge, one tower stands at the far end instead.)
  const plan = way && ((plan0 === 0 && Math.abs(door - W / 2) + k > tw0 / 2) || (plan0 === 2 && Math.abs(door - W / 2) + k > W / 2 - off - tw0 && Math.abs(Math.abs(door - W / 2) - (W / 2 - off - tw0 / 2)) + k > tw0 / 2)) ? 1 : plan0;
  const tw = way && plan === 1 ? Math.min(mtClamp(W * 0.33, 3.2, 4.5), Math.max(door, W - door) - k - off) : tw0;
  const mid = (W - tw) / 2, L: [number, number] = [off, off + tw], R: [number, number] = [W - off - tw, W - off], towers: [number, number][] = plan === 2 ? [L, R] : plan === 1 ? [door < W / 2 ? R : L] : plan === 0 ? [[mid, mid + tw]] : [];
  const inside = plan === 0 && door - k > mid && door + k < mid + tw, ns = inside ? 1.1 : 0.06, he = CURB_H + 5.4 + 1.3 * h(4), rise = W * (east ? 0.42 : 0.52 + 0.14 * h(5)), ridge = he + rise, i0 = b.flank[0] === "party" ? 0 : 0.5, i1 = b.flank[1] === "party" ? 0 : 0.5, v0 = i0, v1 = W - i1, m = W / 2, slate = b.roof;
  // The nave: its walls, gables and roof.
  mtCore(b, s, b.a0 + v0 + 0.02, b.a1 - i1 - 0.02, b.n0 + ns + 0.02, b.n0 + D, he, -1, wd);
  const gy = (t: number) => ridge - Math.abs(t - m) * rise / (W / 2), yv = [gy(v0), gy(v1)], tile = mtTile(FACADE.VICT_PLAIN, b.mat === "stone" ? 2 : 0), gl: MtGlass = round ? "arch" : "lancets";
  const hole = way?.hole; mtRound(inside ? null : hole, v0, v1, CURB_H, he, (p, q, y0, y1) => mtWall(s, F, p, q, y0, y1, b.wall, b.mat, -ns));
  for (const [p, q] of [[v0, m], [m, v1]]) { mtQuad(s, F, [p, -ns, he], [q, -ns, he], [q, -ns, gy(q)], [p, -ns, gy(p)], b.wall, tile, (q - p) / 3, rise / 3); mtQuad(s, F, [q, -D, he], [p, -D, he], [p, -D, gy(p) + 0.12], [q, -D, gy(q) + 0.12], wd); }
  // (Its eaves reach the party line, or hang a little over a side wall set in from it.)
  for (const [p, y] of [[i0 ? 0.12 : 0, 0], [i1 ? W - 0.12 : W, 1]]) { const yy = gy(p), A: MtP3 = [p, -D, yy + 0.12];
    if (y ? i1 : i0) { const x = y ? v1 : v0, w = gy(x) - 0.02, k: MtP3[] = [[p, -ns, yy - 0.05], [p, -D, yy - 0.05], [x, -D, w], [x, -ns, w]]; if (y) mtQuad(s, F, k[3], k[2], k[1], k[0], shade(slate, 0.6)); else mtQuad(s, F, k[0], k[1], k[2], k[3], shade(slate, 0.6)); }
    if (y) mtQuad(s, F, [p, -ns, yy - 0.05], [p, -D, yy - 0.05], A, [p, -ns, yy + 0.12], shade(stone, 0.9)); else mtQuad(s, F, [p, -D, yy - 0.05], [p, -ns, yy - 0.05], [p, -ns, yy + 0.12], A, shade(stone, 0.9));
    // (The slates start behind a tower at the front, and the coping stops either side of it.)
    const lo = Math.min(p, m), hi = Math.max(p, m), at = [lo, ...towers.flat().filter((t) => t > lo && t < hi), hi].sort((q, r) => q - r);
    for (let j = 0; j + 1 < at.length; j++) {
      const u = at[j], w = at[j + 1], inT = towers.some(([t0, t1]) => (u + w) / 2 > t0 && (u + w) / 2 < t1), e = inT ? 0.1 - tw : -ns + 0.14, U = gy(u), V = gy(w);
      mtQuad(s, F, [u, e, U + 0.12], [w, e, V + 0.12], [w, -D, V + 0.12], [u, -D, U + 0.12], y ? slate : shade(slate, 0.93)); if (!inT) mtQuad(s, F, [u, e, U - 0.22], [w, e, V - 0.22], [w, e, V + 0.12], [u, e, U + 0.12], stone);
    } }
  // The side walls: windows between buttresses, on a side that can be seen.
  [0, 1].forEach((i) => {
    if (b.flank[i] === "party") return;
    const t = i ? W - 0.5 : 0.5, E = mtFaceBetween(F.P(t, -ns), F.P(t, -D), F.P(t + (i ? 5 : -5), -ns)), n = mtClamp(Math.round((E.L - 1) / 4.6), 3, 4), p = E.L / n; mtWall(s, E, 0, E.L, CURB_H, he, b.wall, b.mat);
    for (let j = 0; j < n; j++) { if (j || !towers.some(([q]) => (i ? q > W / 2 : q < W / 2 - tw / 2))) mtRect(s, E, p * (j + 0.5) - (round ? 0.75 : 0.95), p * (j + 0.5) + (round ? 0.75 : 0.95), CURB_H + 1.7, he - 0.7, 0.02, round ? stone : b.wall, mtGl(gl, j)); if (j) { const x = p * j; mtSlab(s, E, x - 0.24, x + 0.24, CURB_H, he - 1.5, 0, 0.42, wd, MT_F | MT_E); mtCapped(s, E, x - 0.24, x + 0.24, 0, 0.42, he - 1.5, he - 0.7, stone, wd); } }
  });
  // The front: a great window over the door, or a round one.
  const free: [number, number] = plan === 1 ? (towers[0] === L ? [L[1], v1] : [v0, R[0]]) : plan === 2 ? [L[1], R[0]] : [v0, v1], fc = plan === 1 ? mtClamp(m, free[0] + 1.7, free[1] - 1.7) : m, rose = h(6) < 0.45, room = Math.min(fc - free[0], free[1] - fc);
  if (plan !== 0) {
    if (rose) mtRose(s, F, fc, he + rise * 0.16, Math.min(1.75, room - 0.35, rise * 0.27), -ns, stone);
    else { const w = Math.min(3, room * 1.5), y0 = CURB_H + 4.3, y1 = Math.min(ridge - 1.7, y0 + 5.4, gy(fc - w / 2) - 0.4, gy(fc + w / 2) - 0.4); mtRect(s, F, fc - w / 2, fc + w / 2, y0, y1, -ns + 0.015, round ? stone : b.wall, mtGl(gl, 1, 1)); }
    if (rose || plan === 3) for (const d of [-1, 1]) if (room > 2.9 && Math.abs(fc + d * room * 0.62 - door) > (way ? way.half + 0.65 : 1.9)) mtRect(s, F, fc + d * room * 0.62 - 0.6, fc + d * room * 0.62 + 0.6, CURB_H + 1.9, CURB_H + 4.7, -ns + 0.015, round ? stone : b.wall, mtGl(round ? "arch" : "lancet", 2));
  } else for (const d of [-1, 1]) { const t = (d < 0 ? v0 + mid : mid + tw + v1) / 2, w = Math.min(1.7, mid - 0.9); if (w > 0.7 && (inside || Math.abs(t - door) > w / 2 + (way ? way.half + 0.05 : 1.2))) mtRect(s, F, t - w / 2, t + w / 2, CURB_H + 1.9, he - 0.2, -ns + 0.015, round ? stone : b.wall, mtGl(round ? "arch" : "lancet", 2)); }
  // The towers, each with its belfry's louvred openings under a string course.
  const cap = east ? 2 : mtPick(h(7), [0, 0, 1, 1, 3]), copper = east ? mtPick(h(8), [0x6fa893, 0x6fa893, 0xc9a040, 0x4f6f94]) : h(8) < 0.25 ? 0x6f9f8c : slate;
  towers.forEach(([t0, t1], j) => {
    const w = t1 - t0, mine = way && door > t0 && door < t1, e1 = way ? -0.02 : 0.02, e0 = e1 - w, H = plan === 2 ? Math.max(ridge + 0.4, gy(L[1]) + 3.15) : Math.min(19, ridge + 1.6 + 1.8 * h(9)), belf = H - 3.4, c = (t0 + t1) / 2;
    mtCore(b, s, b.a0 + t0 + 0.02, b.a0 + t1 - 0.02, b.n0 + (way ? 0.04 : 0), b.n0 + w - (way ? 0 : 0.04), H, -1, wd);
    const faces: [MtFace, number][] = [[mtOn(F, t0, e1, t1, e1), 0], [mtOn(F, t0, e1, t0, e0, -9, 0), 1], [mtOn(F, t1, e1, t1, e0, 9, 0), 1], [mtOn(F, t0, e0, t1, e0, 0, -9), 2]];
    for (const [f, k] of faces) { if (mine && !k && hole) mtRound({ ...hole, t0: hole.t0 - t0, t1: hole.t1 - t0 }, 0, w, CURB_H, H, (p, q, ya, yb) => mtWall(s, f, p, q, ya, yb, b.wall, b.mat)); else mtWall(s, f, 0, w, k === 2 ? he : CURB_H, H, b.wall, b.mat); if ((k === 2 ? gy(mtClamp(m, t0, t1)) : gy(f === faces[1][0] ? t0 : f === faces[2][0] ? t1 : -99)) + 0.12 > belf + 0.5) continue;   /* (the nave's roof stands in front of this one's opening) */ const g = Math.min(1.7, w * 0.42); mtArched(s, f, w / 2, g, belf + 0.5, belf + 1.7, g * (round ? 0.5 : 0.8), 0.02, 0x2c2b2a, !round); if (k < 2) mtFine(s, () => { for (let i = 0; i < 2; i++) mtRect(s, f, w / 2 - g / 2, w / 2 + g / 2, belf + 0.75 + i * 0.5, belf + 0.91 + i * 0.5, 0.035, shade(stone, 0.7)); }); }
    for (const [y, m] of [[belf, MT_T], [H - 0.3, MT_B]]) mtSlab(s, F, t0 - 0.14, t1 + 0.14, y, y + 0.3, e0 - 0.14, e1 + 0.14, stone, MT_F | MT_E | MT_K | m);
    // Buttresses at its front corners, above a man's reach where the door or the pavement is near.
    if (cap !== 2) for (const t of [t0 + 0.28, t1 - 0.28]) { const k = Math.min(0.42, mtOut(b, 0.42)), y0 = Math.abs(t - door) > (way ? way.half + 0.33 : 1.5) && b.n0 > k + 0.05 ? CURB_H : Math.max(3.45, way ? way.y + 0.05 : 0); mtSlab(s, F, t - 0.28, t + 0.28, y0, belf - 1.6, e1, k, wd, MT_F | MT_E | (y0 > 1 ? MT_B : 0)); mtCapped(s, F, t - 0.28, t + 0.28, e1, k, belf - 1.6, belf - 0.7, stone, wd); }
    if (plan === 0) { const yw = CURB_H + 4.3; mtRect(s, F, c - w * 0.24, c + w * 0.24, yw, Math.min(belf - 0.4, yw + 3.6), e1 + 0.015, round ? stone : b.wall, mtGl(round ? "arch" : "lancet", 3, 1)); }
    else mtRect(s, F, c - 0.45, c + 0.45, mine ? way.y + 1 : CURB_H + 3.6, CURB_H + 5.9, e1 + 0.015, round ? stone : b.wall, mtGl(round ? "arch" : "lancet", 4 + j, 1));
    mtSteeple(s, F, [t0, t1, e0, e1], H, cap, copper, stone, Math.min(33 - H - 1.4, w * (2.1 + 0.9 * h(10))));
  });
  if (plan === 3) {
    // A little open belfry astride the ridge.
    const y = ridge - 0.3, k = 0.85; mtSlab(s, F, m - k, m + k, y, y + 1.0, -1.7, -0.05, b.wall, MT_F | MT_K | MT_E); for (const d of [-1, 1]) mtSlab(s, F, m + d * (k - 0.17) - 0.17, m + d * (k - 0.17) + 0.17, y + 1.0, y + 2.5, -1.7, -0.05, stone, MT_F | MT_K | MT_E); mtSlab(s, F, m - 0.24, m + 0.24, y + 1.5, y + 2.1, -1.1, -0.6, 0xb08a3a, MT_F | MT_K | MT_E);
    mtSlab(s, F, m - k - 0.12, m + k + 0.12, y + 2.5, y + 2.52, -1.82, 0.07, shade(stone, 0.6), MT_B);
    mtSteeple(s, F, [m - k, m + k, -1.7, -0.05], y + 2.5, east ? 2 : 0, copper, stone, 2.6);
  }
  if (way) {   // its entrance, in a portal of stone standing out from the wall, a gablet over it
    const c = shade(stone, 0.95), back = -(inside ? 0.02 : ns), y = way.y + 0.12, g = Math.min(0.75, CURB_H + 4.25 - y), T = way.t0, Z = way.t1; mtRound(hole, T, Z, CURB_H, y, (p, q, ya, yb) => mtRect(s, F, p, q, ya, yb, 0, c)); mtSlab(s, F, T, Z, CURB_H, y, back - 0.02, 0, c, MT_E);
    mtShape(s, F, round ? mtArc(T, Z, y, g, 4) : [[T, y], [door, y + g], [Z, y]], y, c, shade(stone, 0.8), 0.02, 0.1, 0.12); mtRect(s, F, door - 0.42, door + 0.42, y + 0.04, y + 0.2, 0.045, 0xffd890, MT_GLOW);
    drawEntry(s, b, { stone: shade(stone, 0.85), wood: shade(b.accent, 0.6), wall: shade(stone, 0.7) }); return;
  }
  // The door, in an arch of stone, up a step.
  const e = 0.03, dh = CURB_H + 2.35, dr = round ? 0.85 : 1.3; mtArched(s, F, door, 1.9, CURB_H, dh, dr + 0.12, e, stone, !round); mtArched(s, F, door, 1.45, CURB_H, dh, dr * 0.8, e + 0.012, b.accent, !round); mtRect(s, F, door - 0.03, door + 0.03, CURB_H, dh, e + 0.022, shade(b.accent, 0.6)); mtRect(s, F, door - 0.45, door + 0.45, dh - 0.02, dh + 0.42, e + 0.028, 0xffd890, MT_GLOW);
  if (b.n0 > 0.65) mtSlab(s, F, Math.max(0.02, door - 1.7), Math.min(W - 0.02, door + 1.7), CURB_H, CURB_H + 0.12, 0, Math.min(b.n0 - 0.05, 1.3), shade(stone, 0.8), MT_F | MT_T | MT_E);
};

// A brewery's store, an ice house, a stable or a machine shop: brick walls with few openings and a great wagon door.
const mtIcehouse: MtDraw = (b, _g, s, rnd) => {
  const h = (k: number) => mtH(b, k), W = b.a1 - b.a0, D = b.d, f = b.floors, kind = f > 2 ? Math.floor(h(1) * 2) : Math.floor(h(1) * 4), G = CURB_H + 4.75 + 0.3 * h(2), U = 3.4, top = G + (f - 1) * U + (f === 1 ? 0.8 : 0.2), pitched = kind === 2, P = pitched ? top : top + 0.7, rec = 0.5;
  const B = mtBody(b, s, top, P, rec, !pitched), { F, door } = B, wd = shade(b.wall, 0.8), stone = b.trim, m = W / 2, edge = mtPick(h(3), [stone, wd, shade(b.wall, 1.18)]);
  const way = mtWay(b), dh = way ? way.half + 0.4 : 1.35;
  // The wagon door goes where the people's door leaves most room.
  const l = door - dh - 0.55, r = W - 0.55 - door - dh, left = l > r, free = Math.max(l, r), ww = Math.min(3.3, free), c = left ? mtClamp(m, 0.55 + ww / 2, door - dh - ww / 2) : mtClamp(m, door + dh + ww / 2, W - 0.55 - ww / 2), big = ww > 1.7 && way?.E.look !== SHUTTER, flat = kind === 3, rise = flat ? 0 : h(4) < 0.5 ? ww / 2 : ww * 0.22, y1 = Math.min(G - 0.55, CURB_H + 2.7 + ww * 0.42);
  mtHoled(s, F, 0, W, CURB_H, P, [...(big ? [{ t0: c - ww / 2, t1: c + ww / 2, y0: CURB_H, y1, rise }] : []), ...(way?.hole ? [way.hole] : [])], b.wall, b.mat, rec - 0.02, shade(b.wall, 0.7));
  if (big) {
    const a = c - ww / 2, z = c + ww / 2, e = -rec + 0.04, leaf = mtPick(h(5), [b.accent, 0x3a4a3a, 0x6a4a30, shade(b.accent, 0.75)]);
    if (mtHas(b, "bricked")) { mtWall(s, F, a, z, CURB_H, y1, shade(b.wall, 0.82), b.mat, e + 0.25); if (ww > 2) mtRect(s, F, c - 0.6, c + 0.6, CURB_H + 1.4, CURB_H + 2.5, e + 0.27, 0xffffff, mtGl("steel", 1)); }
    else if (flat) { mtBoards(s, F, a, z, CURB_H, y1, e, leaf); mtRect(s, F, a + 0.2, z - 0.2, CURB_H + 2.0, CURB_H + 2.7, e + 0.02, 0xffffff, mtGl("steel", 1)); }
    else { for (const d of [0, 1]) mtBoards(s, F, a + d * (ww / 2 + 0.03), c - 0.03 + d * (ww / 2 + 0.03), CURB_H, y1, e, leaf); mtRect(s, F, c - 0.03, c + 0.03, CURB_H, y1, e, MT_DARK); mtFine(s, () => { for (const y of [0.55, 2.2]) mtRect(s, F, a, z, CURB_H + y, CURB_H + y + 0.13, e + 0.015, MT_DARK); }); }
    if (rise) mtRing(s, F, c, ww, y1 - rise, rise, 0.34, 0.02, edge); else mtRect(s, F, a - 0.2, z + 0.2, y1, y1 + 0.36, 0.02, edge);
  }
  // The people's door, plain, under a brick arch.
  if (way) { drawEntry(s, b, { wood: shade(b.wall, 0.6) }); mtRect(s, F, way.t0, way.t1, way.y, way.y + 0.3, 0.02, edge); }
  else { mtRect(s, F, door - 0.62, door + 0.62, CURB_H, CURB_H + 2.5, 0.014, shade(b.wall, 0.6)); mtRect(s, F, door - 0.48, door + 0.48, CURB_H, CURB_H + 2.15, 0.028, shade(b.accent, 0.85)); mtRect(s, F, door - 0.7, door + 0.7, CURB_H + 2.5, CURB_H + 2.8, 0.02, edge); }
  // Piers up the front, joined by corbelled brick at the top, make shallow panels of the wall between them.
  const steel = kind === 3, hoist = kind === 1 || kind === 2 ? (big ? c : m) : -99, N = Math.max(2, Math.round(W / 3.8)), bw = W / N, near = (t: number, k: number) => Math.abs(t - door) < k + (way ? way.half + 0.05 : 0.85) || (big && Math.abs(t - c) < k + ww / 2 + 0.4), out = 0.16;
  if (kind !== 2) for (const [E, front] of mtFronts(B)) { const n = front ? N : Math.max(2, Math.round(E.L / 3.8)); for (let i = 0; i <= n; i++) { const t = mtClamp(E.L * i / n, 0.32, E.L - 0.32), low = front && (near(t, 0.3) || b.n0 < out + 0.02), gate = front && big && Math.abs(t - c) < ww / 2 + 0.65; if (front && Math.abs(t - hoist) < 1.35) continue; mtSlab(s, E, t - 0.3, t + 0.3, low ? Math.max(3.45, way ? way.y + 0.32 : 0, gate ? y1 + 0.4 : 0) : CURB_H, P - 0.6, 0, out, shade(b.wall, 1.07), MT_F | MT_E | (low ? MT_B : 0)); } }
  // Its windows: few and small, but a machine shop's are broad and of steel.
  const bays = mtEven(N, 0, W), hy = kind === 2 ? top - 0.5 : G + 0.35;
  for (let q = 0; q < f; q++) bays.forEach((t, i) => {
    const y = q ? G + 0.75 + (q - 1) * U : 1.7; if (q ? Math.abs(t - hoist) < 1.7 : near(t, steel ? bw / 2 - 0.1 : kind === 1 ? Math.max(0.7, bw * 0.25) : 0.7)) return; if (kind === 1 && (i + q) % 2) { mtRect(s, F, t - bw * 0.25, t + bw * 0.25, y - 0.2, y + 1.9, 0.012, shade(b.wall, 0.86)); return; }
    if (steel) mtWin(s, F, t, bw - 1.35, y - 0.1, 2.0, { gl: ["steel", "steelB"], sill: stone, out: q ? 0.14 : mtProud(b, 0.14) }, i, q); else mtRect(s, F, t - 0.62, t + 0.62, y - 0.1, y + 1.75, 0.015, b.wall, mtGl("brickArch", i, q));
  });
  // The hoist: a beam run out over stacked loading doors.
  if (hoist > 0) {
    const n = Math.max(1, f - 1), cb = shade(b.accent, 0.9); for (let q = 0; q < n; q++) { const y = hy + q * U; if (y + 2 > P + (pitched ? W * 0.3 : 0)) break; mtRect(s, F, hoist - 0.95, hoist + 0.95, y - 0.12, y + 2.3, 0.02, edge); mtBoards(s, F, hoist - 0.75, hoist + 0.75, y, y + 2.1, 0.035, cb); mtSlab(s, F, hoist - 0.97, hoist + 0.97, y - 0.3, y - 0.12, 0, mtOut(b, 0.3), stone); }
    const y = hy + (n - 1) * U + 2.65, o = mtOut(b, 1.2); mtSlab(s, F, hoist - 0.13, hoist + 0.13, y, y + 0.32, 0, o, 0x3a3634); if (!pitched && y > P) mtSlab(s, F, hoist - 0.13, hoist + 0.13, P - 0.02, y + 0.32, -0.26, -0.01, 0x3a3634, MT_F | MT_T | MT_E | MT_K);   // (over one storey a post on the parapet holds it)
    mtFine(s, () => { mtSlab(s, F, hoist - 0.03, hoist + 0.03, y - 1.3, y, o - 0.22, o - 0.16, 0x8a7a58, MT_F | MT_E); mtSlab(s, F, hoist - 0.13, hoist + 0.13, y - 1.55, y - 1.3, o - 0.3, o - 0.08, MT_DARK, MT_F | MT_E); });
  }
  B.sides.forEach((E, i) => { if (B.st[i]) mtWall(s, E, 0, E.L, CURB_H, P, b.wall, b.mat); if (b.flank[i] !== "party") mtEven(Math.max(2, Math.round(E.L / 3.8)), 0, E.L).forEach((t, j) => { for (let q = 0; q < f; q++) if (steel) mtWin(s, E, t, 2.4, q ? G + 0.7 + (q - 1) * U : 1.6, 1.9, { gl: ["steel", "steelB"] }, j, q); else if ((j + q) % 2 === 0) mtRect(s, E, t - 0.62, t + 0.62, q ? G + 0.65 + (q - 1) * U : 1.6, q ? G + 2.5 + (q - 1) * U : 3.45, 0.025, b.wall, mtGl("brickArch", j, q)); }); });
  // Its top: a stepped gable, a corbel table, a stable's pitched roof, or a machine shop's lantern of glass.
  const wc = shade(b.wall, 0.95), name = (y: number, k: number) => { mtSlab(s, F, m - k, m + k, y, y + 0.62, 0, 0.2, mtPick(h(6), [0xe4d8b8, shade(b.wall, 0.55), b.accent]), MT_F | MT_T | MT_B | MT_E); };
  if (pitched) {
    const r = W * 0.36, over = 0.12; for (const [p, q] of [[0, m], [m, W]]) { const y = (t: number) => P + r * (1 - Math.abs(t - m) / m); mtQuad(s, F, [p, 0, P], [q, 0, P], [q, 0, y(q)], [p, 0, y(p)], b.wall, mtTile(FACADE.VICT_PLAIN, b.mat === "stone" ? 2 : 0), (q - p) / 3, r / 3); mtQuad(s, F, [q, -D, P], [p, -D, P], [p, -D, y(p) + 0.14], [q, -D, y(q) + 0.14], wd); for (const [n0, n1, y0] of [[-D, over, P], [0, over, P - 0.14]]) if (p) mtQuad(s, F, [W, n1, y0], [W, n0, y0], [W, n0, y0 + 0.14], [W, n1, y0 + 0.14], stone); else mtQuad(s, F, [0, n0, y0], [0, n1, y0], [0, n1, y0 + 0.14], [0, n0, y0 + 0.14], stone); mtQuad(s, F, [p, over, y(p) + 0.14], [q, over, y(q) + 0.14], [q, -D, y(q) + 0.14], [p, -D, y(p) + 0.14], shade(b.roof, p ? 1 : 0.92)); mtQuad(s, F, [p, over, y(p) - 0.14], [q, over, y(q) - 0.14], [q, over, y(q) + 0.14], [p, over, y(p) + 0.14], stone); }
    const e = -D * 0.5; mtSlab(s, F, m - 0.8, m + 0.8, P + r - 0.4, P + r + 1.0, e - 1.8, e, shade(stone, 0.85), MT_F | MT_K | MT_E); mtQuad(s, F, [m - 1, e + 0.2, P + r + 1], [m + 1, e + 0.2, P + r + 1], [m, e - 0.9, P + r + 1.9], [m, e - 0.9, P + r + 1.9], b.roof); mtQuad(s, F, [m + 1, e - 2, P + r + 1], [m - 1, e - 2, P + r + 1], [m, e - 0.9, P + r + 1.9], [m, e - 0.9, P + r + 1.9], b.roof); for (const d of [-1, 1]) mtTri(s, F, [m + d, e + 0.2, P + r + 1], [m + d, e - 2, P + r + 1], [m, e - 0.9, P + r + 1.9], [m, e - 0.9, P + r], shade(b.roof, 0.9));   // (a ventilator on the ridge)
    if (mtHas(b, "solar")) for (const x of [-3.4, -5.6]) if (-x + 2.2 < -e) mtQuad(s, F, [W * 0.1, x - 1.9, P + r * 0.2 + 0.24], [W * 0.1, x, P + r * 0.2 + 0.24], [W * 0.4, x, P + r * 0.8 + 0.24], [W * 0.4, x - 1.9, P + r * 0.8 + 0.24], 0x1f2c45);
    return;
  }
  mtParapet(s, B, P, wd, edge); mtCornice(b, s, B, P - 0.6, "corbel", kind === 1 ? edge : shade(b.wall, 0.85));
  if (kind === 0) { const r = Math.min(3, W * 0.2); mtShape(s, F, h(7) < 0.6 ? mtSteps(W * 0.16, W * 0.84, P + 0.05, r, 3) : mtArc(W * 0.2, W * 0.8, P + 0.05, r * 0.8, 6), P + 0.05, wc, edge); mtEmblem(s, F, m, P + r * 0.36, Math.min(0.8, W * 0.07), 0, Math.floor(h(8) * 3), stone, b.accent); if (f > 1) name(top - 0.85, W * 0.26); }
  else if (steel && !mtHas(b, "solar")) {
    const q = W * 0.24, e1 = -2, e0 = -D + 1.5; mtSlab(s, F, m - q, m + q, top, top + 2.2, e0, e1, 0x6a7074, MT_F | MT_K | MT_E); mtSlab(s, F, m - q - 0.3, m + q + 0.3, top + 2.2, top + 2.4, e0 - 0.3, e1 + 0.3, shade(b.roof, 0.9)); mtPanes(s, F, m - q + 0.2, m + q - 0.2, top + 0.9, top + 2.05, e1 + 0.02, 1.9, "steel", 7, 3);
    if (f === 1) name(G - 0.15, W * 0.28); return;
  } else if (f === 1) name(steel ? G - 0.15 : G - 0.35, W * 0.24);
  mtLater(b, s, B, rnd);
};

// A clinic, a credit union or a union's office of the 1950s to 80s: brick panels, bands of window and a flat roof that
// reaches out over them.
const mtClinic: MtDraw = (b, _g, s, rnd) => {
  const h = (k: number) => mtH(b, k), W = b.a1 - b.a0, D = b.d, f = b.floors, kind = Math.floor(h(1) * 4), H1 = 3.75 + 0.3 * h(2), U = 3.3, top = CURB_H + H1 + (f - 1) * U, rec = 0.5, th = kind === 1 ? 0.75 : 0.42, B = mtBody(b, s, top, top, rec, false), { F, door } = B;
  const pale = b.trim, blue = h(3) < 0.5 ? "blue" as const : "bronze" as const, fr = 0x3a4046, left = door < W / 2, ribbon = (E: MtFace, t0: number, t1: number, y0: number, y1: number, e: number, fl: number) => { if (t1 - t0 < 0.5) return; mtRect(s, E, t0, t1, y0, y1, e, fr); const n = Math.max(1, Math.round((t1 - t0) / 1.6)), w = (t1 - t0 - 0.08) / n; for (let i = 0; i < n; i++) mtRect(s, E, t0 + 0.08 + w * i, t0 + w * (i + 1), y0 + 0.08, y1 - 0.08, e + 0.02, 0xffffff, mtGl(blue, i, fl)); };
  // The entrance: glass doors in a wide metal frame, a lit light over them.
  const way = mtWay(b), dw = way ? way.half + 0.1 : 1.25, d0 = Math.max(0, door - dw), d1 = Math.min(W, door + dw), y0 = CURB_H, yD = y0 + 3.0, pc0 = kind === 3 ? shade(b.accent, 0.95) : shade(pale, 0.92);
  if (way) { mtRound(way.hole, d0, d1, y0, top, (p, q, ya, yb) => mtRect(s, F, p, q, ya, yb, 0, pc0)); drawEntry(s, b, { wood: fr, wall: shade(pc0, 0.8), hood: true }); if (way.y + 0.3 < y0 + H1) mtRect(s, F, door - 0.93, door + 0.93, way.y, way.y + 0.22, 0.025, 0xfff0cc, MT_GLOW); }
  else { mtRect(s, F, d0, d1, y0, top, 0, pc0); mtRect(s, F, door - 1.05, door + 1.05, y0, yD, 0.012, fr); for (const d of [-1, 1]) mtRect(s, F, door + d * 0.49 - 0.44, door + d * 0.49 + 0.44, y0 + 0.12, y0 + 2.3, 0.025, 0xffffff, mtGl("lobbyB", 2)); mtRect(s, F, door - 0.93, door + 0.93, y0 + 2.42, yD - 0.08, 0.025, 0xfff0cc, MT_GLOW); }
  const pc = left ? W - 1.35 : 1.35, slab = (kind === 0 || kind === 2) && Math.abs(pc - door) > 2.5;   // (the upright slab over the front)
  for (const [E, front] of mtFronts(B)) {
    const spans: [number, number][] = front ? [[0, d0], [d1, W]] : [[0, E.L]];
    for (const [p, q] of spans) for (let j = 0; j < f; j++) {
      const w = q - p, a = j ? y0 + H1 + (j - 1) * U : y0, z = j ? a + U : y0 + H1; if (w < 0.03) continue;
      const beside = front && slab && a + (kind === 2 ? z - a : 2.55) > 3.45 && Math.abs((p + q) / 2 - pc) < w / 2, r0 = (t: number) => beside && !left ? Math.max(t, pc + 1.35) : t, r1 = (t: number) => beside && left ? Math.min(t, pc - 1.35) : t;   // (its windows stop beside the slab)
      if (kind === 1) {
        // Brick piers with tall panels of glass and colour set back between them.
        const n = Math.max(1, Math.round(w / (front ? 2.7 : 4.2))), k = w / n; for (let i = 0; i < n; i++) { const t0 = p + k * i, t1 = t0 + k, g = Math.min(1.5, k - 0.9); if (g < 0.5) { mtWall(s, E, t0, t1, a, z, b.wall, b.mat); continue; } const c = (t0 + t1) / 2, x0 = c - g / 2, x1 = c + g / 2;
          mtWall(s, E, t0, x0, a, z, b.wall, b.mat); mtWall(s, E, x1, t1, a, z, b.wall, b.mat); for (const [x, y] of [[x0, 0], [x1, 1]]) mtQuad(s, E, y ? [x, -0.3, a] : [x, 0, a], y ? [x, 0, a] : [x, -0.3, a], y ? [x, 0, z] : [x, -0.3, z], y ? [x, -0.3, z] : [x, 0, z], shade(b.wall, 0.8)); mtRect(s, E, x0, x1, a, a + 0.85, -0.29, b.accent); mtRect(s, E, x0, x1, a + 0.85, z, -0.29, fr); mtRect(s, E, x0 + 0.06, x1 - 0.06, a + 0.92, z - 0.1, -0.27, 0xffffff, mtGl(blue, i, j)); }
      } else if (kind === 2) { mtWall(s, E, p, q, a, z - 0.95, b.wall, b.mat); mtRect(s, E, p, q, z - 0.95, z, 0, shade(pale, 0.9)); ribbon(E, r0(p + 0.25), r1(q - 0.25), z - 0.9, z - 0.12, 0.012, j); if (front && j === 0 && w > 3) for (const t of mtEven(Math.max(1, Math.round(w / 4)), p, q)) mtSlab(s, E, t - 0.14, t + 0.14, 1.2, 2.4, 0, mtProud(b, 0.08), shade(b.wall, 0.8), MT_F | MT_E | MT_T); }
      else { mtWall(s, E, p, q, a, z, b.wall, b.mat); ribbon(E, r0(p + (w > 2 ? 0.7 : 0.25)), r1(q - (kind === 0 ? 0.25 : 0.7)), a + 1.05, a + 2.55, 0.012, j); mtRect(s, E, p + 0.02, q - 0.02, a + 2.55, a + 2.72, 0.02, pale); if (kind === 3) mtRect(s, E, p + 0.02, q - 0.02, a + 0.88, a + 1.05, 0.02, pale); }
    }
    if (f > 1) mtSlab(s, E, 0.02, E.L - 0.02, y0 + H1 - 0.14, y0 + H1 + 0.14, 0, mtOut(b, 0.14), pale, MT_F | MT_T | MT_B);
  }
  // The roof, reaching out all along the street fronts.
  const o = mtOut(b, kind === 1 ? 0.45 : 0.82), r0 = B.st[0] ? -o : 0.02, r1 = B.st[1] ? W + o : W - 0.02, fc = kind === 3 ? shade(b.accent, 1.05) : pale; mtSlab(s, F, r0, r1, top, top + th + 0.02, -D + 0.02, o, fc, MT_F | MT_E | MT_K); mtSlab(s, F, 0.02, W - 0.02, top - 0.1, top, -D + 0.02, -0.02, b.wall, MT_E | MT_K); mtSlab(s, F, r0, r1, top + th, top + th + 0.02, -D + 0.02, o, b.roof, MT_T); mtSlab(s, F, r0, r1, top - 0.02, top, -0.02, o, shade(pale, 0.75), MT_B);
  B.sides.forEach((E, i) => { if (B.st[i]) mtSlab(s, E, -o, E.L, top - 0.02, top, 0, o, shade(pale, 0.75), MT_B); else if (b.flank[i] === "gap") for (const x of [0.35, 0.7]) mtWin(s, E, E.L * x, 1.6, y0 + 1.2, 1.2, { gl: ["slide"], trim: fr }, 3, 0); });
  // An upright slab of wall by the entrance, carrying a lit badge, or a plant room standing on the roof.
  const em = Math.floor(h(4) * 3);
  if (kind === 0 || kind === 2) {
    const c = pc, k = 1.15, yt = top + th + (f > 1 ? 1.5 : 2.2), sc = kind === 0 ? shade(b.wall, 0.8) : b.accent; if (slab) { mtSlab(s, F, c - k, c + k, 3.45, yt, -0.9, o + 0.02, sc, MT_F | MT_B | MT_E | MT_T | MT_K); mtEmblem(s, F, c, yt - 1.05, 0.72, o + 0.02, em, 0xf0eadc, kind === 0 ? b.accent : shade(b.wall, 0.8), MT_LIT); }
  } else mtSlab(s, F, left ? W * 0.5 : W * 0.15, left ? W * 0.85 : W * 0.5, top + th + 0.02, top + th + 1.7, -D * 0.75, -Math.min(3.2, D * 0.3), kind === 1 ? shade(b.wall, 0.9) : shade(pale, 0.85), MT_F | MT_K | MT_E | MT_T);
  if (kind === 1 || kind === 3) mtFine(s, () => { const t = left ? Math.min(W - 1.6, door + 3.6) : Math.max(1.6, door - 3.6); mtRect(s, F, t - 1.3, t + 1.3, top + th * 0.25, top + th * 0.8, o + 0.015, kind === 1 ? b.accent : 0xf4ecd8, MT_GLOW); });
  if (mtHas(b, "solar")) mtLater(b, s, { ...B, top: top + th + 0.02 }, rnd);
};

export const MILLTOWN_TYPES: Record<string, BuildingType> = {
  ironfront: { draw: mtIronfront, years: [1866, 1914], width: [6, 15], depth: [14, 26], floors: [2, 4], mats: ["brick"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 5, 0, 1], w: 3 }, { e: [ENTRY.recess, 5, 1, 1], w: 2 }, { e: [ENTRY.recess, 2, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 1 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 2], w: 1 }],
    done: ["reface", "bricked", "solar", "deck"] },
  tavern: { draw: mtTavern, years: [1884, 1938], width: [5.6, 10], depth: [11, 20], floors: [1, 3], mats: ["brick"], shop: "always", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }, { e: [ENTRY.recess, 2, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 5, 0, 1], w: 2 }, { e: [ENTRY.recess, 0, 1, 0.8], w: 1 }],
    done: ["storey", "reface", "awning", "bricked", "solar", "deck"] },
  hall: { draw: mtHall, years: [1892, 1936], width: [9, 18], depth: [16, 28], floors: [2, 3], mats: ["brick"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.stoop, 5, 2, 0.6], w: 3 }, { e: [ENTRY.stoop, 5, 3, 0.6], w: 1 }, { e: [ENTRY.recess, 5, 1, 1], w: 3 }, { e: [ENTRY.recess, 5, 2, 1.1], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }],
    done: ["bricked", "solar"] },
  church: { draw: mtChurch, years: [1870, 1930], width: [9, 16], depth: [18, 30], floors: [1, 1], mats: ["brick", "brick", "stone"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.stoop, 5, 3, 0.8], w: 3 }, { e: [ENTRY.stoop, 5, 2, 0.6], w: 2 }, { e: [ENTRY.recess, 5, 1, 1], w: 2 }, { e: [ENTRY.recess, 5, 2, 1.1], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }],
    done: [] },
  icehouse: { draw: mtIcehouse, years: [1890, 1935], width: [8, 18], depth: [12, 26], floors: [1, 3], mats: ["brick"], shop: "never", corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.flush, 6], w: 2 }, { e: [ENTRY.recess, 0, 0, 0.8], w: 1 }, { e: [ENTRY.stoop, 3, 2, 0.4], w: 1 }],
    done: ["bricked", "solar"] },
  clinic: { draw: mtClinic, years: [1956, 1986], width: [9, 20], depth: [12, 22], floors: [1, 2], mats: ["brick", "brick", "concrete"], shop: "never", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 1 }, { e: [ENTRY.stoop, 4, 1, 0.5], w: 1 }],
    done: ["solar"] },
};
