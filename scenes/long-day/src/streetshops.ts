// Shops, with or without flats over them, and small commercial buildings on street fronts (streetbuild.ts).
//
// Every building here is put together the same way. A solid core (facadeBox, which hides what is behind it)
// stands SP_REC behind the street fronts, and each street front is a skin of wall in front of it, so a
// shopfront's glass, a doorway and a loggia have real depth without a hole in the core. A front is drawn on an
// SpFace, a plane measured by t along it, e out of it and y up, so the same code draws the front, a corner's
// second front, a bay's cheek and a splayed doorway on any block side.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import { CURB_H } from "./grid.ts";
import { hash2 } from "./rng.ts";
import { lerpColor, shade } from "./colour.ts";
import { frontPt } from "./shapes.ts";
import { frontRect, sideDoorSpot } from "./citykit.ts";
import { facadeBox } from "./facade.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { drawEntry, entryCut, entryOf } from "./streetdoors.ts";

const SP_REC = 0.9;    // how far the core stands behind a street front: the deepest doorway of its own
const SP_LOW = 3.38;   // below this nothing stands out over the pavement (3.2 m over the kerb)
const SP_LIT = -6;     // a "tile" that glows after dark in the piece's own colour (facade.ts)
const SP_DARK = 0x2b2d30;

// ---- faces ------------------------------------------------------------------------------------
type SpPt = [number, number];
interface SpFace { L: number; P: (t: number, e: number) => SpPt; flip: boolean }
// The face from world point p to q, looking towards `out`.
function spFaceBetween(p: SpPt, q: SpPt, out: SpPt): SpFace {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
  const flip = -dz * (out[0] - p[0]) + dx * (out[1] - p[1]) < 0, k = flip ? -1 : 1, nx = -dz * k, nz = dx * k;
  return { L, flip, P: (t, e) => [p[0] + dx * t + nx * e, p[1] + dz * t + nz * e] };
}
const spFace = (side: number, a0: number, n0: number, a1: number, n1: number, oa: number, on: number) =>
  spFaceBetween(frontPt(side, a0, n0), frontPt(side, a1, n1), frontPt(side, a0 + oa, n0 + on));
// The face on F's frame from (t0, e0) to (t1, e1), looking away from F's wall.
const spOn = (F: SpFace, t0: number, e0: number, t1: number, e1: number, ot = 0, oe = 5) => spFaceBetween(F.P(t0, e0), F.P(t1, e1), F.P((t0 + t1) / 2 + ot, (e0 + e1) / 2 + oe));

// A piece of the facade atlas: its tile, and where in it u and v start and how far they run.
interface SpTex { tile: number; u: number; ul: number; v: number; vl: number }
const spPlain = (tile = -1): SpTex => ({ tile, u: 0, ul: 0, v: 0, vl: 0 });
const SP_NONE = spPlain(), SP_GLOW = spPlain(SP_LIT);

function spRect(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number, x: SpTex = SP_NONE) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const p = F.P(F.flip ? t1 : t0, e), q = F.P(F.flip ? t0 : t1, e);
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, x.tile, x.u, x.ul, x.v, x.vl);
}
// A flat quad through four [t, e, y] points, in order anticlockwise as seen from in front with t to the right.
type SpP3 = readonly [number, number, number];
function spQuad(s: Batch, F: SpFace, a: SpP3, b: SpP3, c: SpP3, d: SpP3, col: number, tile = -1) {
  const w = (p: SpP3) => { const [x, z] = F.P(p[0], p[1]); return [x, p[2], z]; };
  // (Batch.quad takes its normal at its first corner, so a triangle, two of whose corners meet, starts at another.)
  const q = F.flip ? [w(b), w(a), w(d), w(c)] : [w(a), w(b), w(c), w(d)], near = (i: number, j: number) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]) < 1e-3;
  const k = near(0, 1) ? 2 : near(0, 3) ? 1 : 0;
  s.quad(q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4], col, tile);
}
// A box on a face, with only the sides named: its front, top, underside, two ends and back.
const SP_F = 1, SP_T = 2, SP_B = 4, SP_L = 8, SP_R = 32, SP_E = SP_L | SP_R, SP_K = 16;
function spSlab(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e0: number, e1: number, c: number, m = SP_F | SP_T | SP_B | SP_E, tile = -1) {
  if (t1 - t0 < 0.02) return;
  if (m & SP_F) spQuad(s, F, [t0, e1, y0], [t1, e1, y0], [t1, e1, y1], [t0, e1, y1], c, tile);
  if (m & SP_T) spQuad(s, F, [t0, e1, y1], [t1, e1, y1], [t1, e0, y1], [t0, e0, y1], c, tile);
  if (m & SP_B) spQuad(s, F, [t0, e0, y0], [t1, e0, y0], [t1, e1, y0], [t0, e1, y0], c, tile);
  if (m & SP_L) spQuad(s, F, [t0, e0, y0], [t0, e1, y0], [t0, e1, y1], [t0, e0, y1], c, tile);
  if (m & SP_R) spQuad(s, F, [t1, e1, y0], [t1, e0, y0], [t1, e0, y1], [t1, e1, y1], c, tile);
  if (m & SP_K) spQuad(s, F, [t1, e0, y0], [t0, e0, y0], [t0, e0, y1], [t1, e0, y1], c, tile);
}
// The jambs of a pier from p to q: its ends, but for one flush with the building's own end wall.
const spJambs = (s: Batch, F: SpFace, p: number, q: number, y1: number, back: number, c: number) => spSlab(s, F, p, q, CURB_H, y1, back, 0, c, (p > 0.03 ? SP_L : 0) | (q < F.L - 0.03 ? SP_R : 0));
const spFine = (s: Batch, draw: () => void) => { const m = s.mark(); draw(); s.fineFrom(m); };

// ---- materials and glass ----------------------------------------------------------------------
const spTile = (kind: number, v: number) => kind + FACADE_KINDS * v;
// A wall's texture over w by h metres.
function spSkin(mat: Material, w: number, h: number): SpTex {
  if (mat === "wood") return { tile: spTile(FACADE.SIDING, 0), u: 0.03, ul: 0.05, v: 0, vl: h / 3.4 };
  if (mat === "shingle") return { tile: spTile(FACADE.SIDING, 3), u: 0.03, ul: 0.05, v: 0, vl: h / 3.4 };
  if (mat === "brick") return { tile: spTile(FACADE.VICT_PLAIN, 0), u: 0, ul: w / 3, v: 0, vl: h / 3 };
  if (mat === "stone") return { tile: spTile(FACADE.VICT_PLAIN, 2), u: 0, ul: w / 2.6, v: 0, vl: h / 2.6 };
  if (mat === "metal") return { tile: spTile(FACADE.INDUSTRIAL, 2), u: 0, ul: w / 2.4, v: 0.82, vl: 0.08 };
  if (mat === "tile") return { tile: spTile(FACADE.BLANK, 1), u: 0, ul: w / 0.8, v: 0, vl: h / 0.8 };
  if (mat === "concrete") return { tile: spTile(FACADE.BLANK, 1), u: 0, ul: w / 2.8, v: 0, vl: h / 2.8 };
  return { tile: spTile(FACADE.BLANK, 0), u: 0, ul: w / 4, v: 0, vl: h / 4 };
}
const spWall = (s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, e = 0) => spRect(s, F, t0, t1, y0, y1, e, c, spSkin(mat, t1 - t0, y1 - y0));
// Horizontal ribs in colour c (a roller door, a grille): the cladding tile's upright ribs, turned.
function spRibs(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number) {
  const w = (t: number, y: number) => { const [x, z] = F.P(t, e); return [x, y, z]; }, A = F.flip ? t1 : t0, B = F.flip ? t0 : t1;
  s.quad(w(B, y0), w(B, y1), w(A, y1), w(A, y0), c, spTile(FACADE.INDUSTRIAL, 2), (y1 - y0) / 3.2, 0.02);
}
// Glass, cropped from the atlas's windows so that it lights up after dark: [kind, variant, left, right, top,
// foot] in the tile's pixels. A pane's `room` picks whether it is lit, so panes of one room light together.
const SP_GL = {
  sashA: [19, 0, 44, 84, 24, 98], sashB: [19, 1, 44, 84, 24, 98], sashC: [19, 2, 44, 84, 26, 98], sashD: [19, 3, 44, 84, 24, 94],
  curtain: [1, 1, 46, 82, 18, 96], light: [1, 0, 40, 88, 26, 90], slide: [1, 3, 36, 92, 24, 88], slideB: [12, 1, 36, 92, 26, 78], pane: [12, 2, 48, 80, 22, 88],
  blue: [0, 0, 8, 62, 12, 92], bronze: [0, 1, 8, 62, 12, 92], teal: [0, 2, 8, 43, 12, 92], strip: [0, 3, 8, 62, 12, 34],
  steel: [25, 0, 41, 87, 28, 98], steelB: [25, 1, 41, 87, 28, 98], arch: [24, 2, 38, 90, 9, 108], brickArch: [25, 2, 33, 95, 10, 100],
  shop0: [4, 0, 8, 86, 38, 110], shop1: [4, 1, 8, 86, 38, 110], shop2: [4, 0, 8, 86, 38, 90], shop3: [4, 3, 8, 86, 38, 110],
  vic0: [26, 0, 49, 81, 47, 104], vic1: [26, 1, 49, 81, 47, 104], vic2: [26, 2, 49, 81, 47, 104], vic3: [26, 3, 49, 81, 47, 104],
  lobby: [14, 1, 4, 39, 42, 124], lobbyB: [14, 0, 4, 39, 42, 124],
  gilt0: [26, 0, 10, 118, 7, 25], gilt1: [26, 1, 10, 118, 7, 25], gilt2: [26, 2, 10, 118, 7, 25], gilt3: [26, 3, 10, 118, 7, 25],
  stripe0: [4, 0, 0, 128, 17, 28], stripe1: [4, 1, 0, 128, 17, 28], stripe3: [4, 3, 0, 128, 17, 28],
} as const;
type SpGlass = keyof typeof SP_GL;
function spGl(k: SpGlass, room: number, floor = 0, part = 0, parts = 1): SpTex {
  const [kind, v, x0, x1, yt, yb] = SP_GL[k], w = (x1 - x0) / parts;
  return { tile: spTile(kind, v), u: Math.abs(room) + (x0 + w * part) / 128, ul: w / 128, v: floor + 1 - yb / 128, vl: (yb - yt) / 128 };
}

// ---- the body ---------------------------------------------------------------------------------
const spH = (b: Building, k: number) => hash2(b.model, k, 0x5b09, 7);
const spPick = <T,>(h: number, l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(h * l.length))];
const spHas = (b: Building, d: string) => b.done.includes(d);
// How far a piece may stand out over the pavement: the wish, kept within 0.83 m past the back of it.
const spOut = (b: Building, e: number) => Math.min(e, b.n0 + 0.83);

interface SpBody { F: SpFace; sides: [SpFace, SpFace]; W: number; D: number; door: number; top: number; st: [boolean, boolean] }
// The core up to `top` with its roof, and the ends of the front's skin up to `skin`. `side` colours its plain walls.
function spBody(b: Building, s: Batch, top: number, skin: number, side = shade(b.wall, 0.93), roof = true, back = b.d): SpBody {
  const { a0, a1, n0 } = b, st: [boolean, boolean] = [b.flank[0] === "street", b.flank[1] === "street"], W = a1 - a0;
  const r = frontRect(b.side, a0 + (st[0] ? SP_REC : 0), a1 - (st[1] ? SP_REC : 0), n0 + SP_REC, n0 + back);
  // (A recessed entrance deeper than the core's front stands in a gap between two pieces of the core, with a third over it.)
  const cut = entryCut(b), solid = (p: number, q: number, m0: number, m1: number, y: number) => { if (q - p > 0.02) { const o = frontRect(b.side, p, q, m0, m1); facadeBox(s, o.x0, o.z0, o.x1, o.z1, y, [{ tile: -1, floors: 1, floorH: top - y }], side); } };
  if (cut && cut.d + 0.06 > SP_REC) {
    const p = a0 + (st[0] ? SP_REC : 0), q = a1 - (st[1] ? SP_REC : 0), m = n0 + cut.d + 0.06, f = n0 + SP_REC, c0 = Math.max(p, cut.a0), c1 = Math.min(q, cut.a1);
    solid(p, q, m, n0 + back, CURB_H); solid(p, c0, f, m, CURB_H); solid(c1, q, f, m, CURB_H); solid(c0, c1, f, m, cut.y1);
  } else facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: -1, floors: 1, floorH: top - CURB_H }], side);
  const F = spFace(b.side, a0, n0, a1, n0, 0, -1);
  const sides: [SpFace, SpFace] = [spFace(b.side, a0, n0, a0, n0 + b.d, -1, 0), spFace(b.side, a1, n0, a1, n0 + b.d, 1, 0)];
  sides.forEach((E, i) => { if (st[i]) return; spRect(s, E, 0, SP_REC, CURB_H, skin, 0, side); if (skin > top + 0.3) spSlab(s, E, 0.28, SP_REC, top, skin, -0.012, 0, side, SP_K); });   // (over the roof its other side shows)
  // (A corner's side skin stands SP_REC clear of the core as far as the back wall, where a strip closes the gap between them.)
  st.forEach((on, i) => { if (on) spSlab(s, F, i ? W - SP_REC : 0.01, i ? W - 0.01 : SP_REC, CURB_H, top, -b.d + 0.01, 0, side, SP_K); });
  if (roof) spSlab(s, F, 0, W, top - 0.02, top - 0.004, -b.d, -0.01, b.roof, SP_T);   // (out to the walls and a hair under their tops, which leaves no slit along its edge)
  return { F, sides, W, D: b.d, door: b.door - a0, top, st };
}
// The back of what an arch or a barrel closes: the wall under `pts` ([t, y] from left to right) at depth e, looking to the back.
function spBackOf(s: Batch, F: SpFace, pts: [number, number][], e: number, c: number) {
  const n = pts.length, at = (i: number): SpP3 => [pts[i][0], e, pts[i][1]];
  for (let i = 0; i < n - 2; i += 2) spQuad(s, F, at(n - 1), at(i), at(i + 1), at(Math.min(i + 2, n - 2)), c);
}
// Every street front of the building: the front, then a corner's side.
const spFronts = (B: SpBody): [SpFace, boolean][] => [[B.F, true], ...B.sides.filter((_, i) => B.st[i]).map((E): [SpFace, boolean] => [E, false])];
// A straight parapet from the roof up to y1 on every street front: its back, top and ends (the skin is its front).
function spParapet(s: Batch, B: SpBody, y1: number, c: number, cope: number) {
  for (const [F] of spFronts(B)) spSlab(s, F, 0.01, F.L - 0.01, B.top, y1, -0.28, 0, c, SP_K | SP_E), spSlab(s, F, 0.01, F.L - 0.01, B.top, y1, -0.28, 0, cope, SP_T);
}
// A shaped parapet: the wall over yb under the outline `pts` ([t, y] from left to right), its edge in `cope`.
function spShape(s: Batch, F: SpFace, pts: [number, number][], yb: number, c: number, cope: number, th = 0.28, band = 0.2, e = 0) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, y0] = pts[i], [t1, y1] = pts[i + 1];
    if (t1 - t0 < 0.03) { spSlab(s, F, t0 - 0.01, t0 + 0.01, Math.min(y0, y1), Math.max(y0, y1), e - th, e, cope, SP_E); continue; }
    if (Math.max(y0, y1) > yb + 0.01) {
      spQuad(s, F, [t0, e, yb], [t1, e, yb], [t1, e, y1], [t0, e, y0], c);
      spQuad(s, F, [t1, e - th, yb], [t0, e - th, yb], [t0, e - th, y0], [t1, e - th, y1], c);
    }
    spQuad(s, F, [t0, e + 0.05, y0], [t1, e + 0.05, y1], [t1, e - th, y1], [t0, e - th, y0], cope);
    if (band) spQuad(s, F, [t0, e + 0.05, y0 - band], [t1, e + 0.05, y1 - band], [t1, e + 0.05, y1], [t0, e + 0.05, y0], cope);
  }
}
const spArc = (t0: number, t1: number, y0: number, rise: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, y0 + rise * (1 - (2 * i / n - 1) ** 2)]);
// A cornice along the top of each street front, its underside at y. "metal" is a deep one on brackets,
// "mould" a plain moulding, "corbel" courses stepping out, "cope" only a coping.
type SpCornice = "metal" | "mould" | "corbel" | "cope";
function spCornice(b: Building, s: Batch, B: SpBody, y: number, kind: SpCornice, c: number, all = true) {   // (its top stands over the parapet, so its back shows)
  for (const [F, front] of spFronts(B)) {
    if (!front && !all) continue;
    const slab = (y0: number, y1: number, e: number, m: number) => { const o = spOut(b, e); spSlab(s, F, front && B.st[0] ? -o : 0.02, front && B.st[1] ? F.L + o : F.L - 0.02, y0, y1, 0, o, c, m); };
    if (kind === "metal") {
      slab(y + 0.05, y + 0.4, 0.62, SP_F | SP_T | SP_B | SP_E | SP_K); spRect(s, F, 0.02, F.L - 0.02, y - 0.6, y + 0.05, 0.03, shade(c, 0.9)); slab(y - 0.75, y - 0.6, 0.12, SP_F | SP_B);
      if (front) spFine(s, () => { const n = Math.max(3, Math.min(6, Math.round(F.L / 1.6))); for (let i = 0; i <= n; i++) { const t = 0.2 + (F.L - 0.4) * i / n; spSlab(s, F, t - 0.1, t + 0.1, y - 0.5, y + 0.05, 0.03, spOut(b, 0.42), shade(c, 0.8), SP_F | SP_E); } });
    } else if (kind === "mould") { slab(y, y + 0.3, 0.38, SP_F | SP_T | SP_B | SP_E | SP_K); slab(y - 0.25, y, 0.14, SP_F | SP_B); }
    else if (kind === "corbel") { slab(y + 0.25, y + 0.5, 0.28, SP_F | SP_T | SP_B | SP_E | SP_K); slab(y, y + 0.25, 0.15, SP_F | SP_B);
      if (front) spFine(s, () => { const n = Math.min(12, Math.round(F.L / 0.8)); for (let i = 0; i < n; i++) { const t = F.L * (i + 0.5) / n; spRect(s, F, t - 0.16, t + 0.16, y - 0.4, y, 0.1, c); } }); }
    else slab(y, y + 0.16, 0.08, SP_F | SP_T | SP_E);
  }
}

// ---- windows ----------------------------------------------------------------------------------
interface SpWin { gl: readonly SpGlass[]; trim?: number; tw?: number; sill?: number; hood?: number; parts?: number }
// A window w wide in the middle of t, its glass from y up by h. `i` and `fl` are its place and storey.
function spWin(s: Batch, F: SpFace, t: number, w: number, y: number, h: number, W: SpWin, i: number, fl: number, e = 0) {
  const tw = W.tw ?? 0.14, n = W.parts ?? 1;
  if (W.trim !== undefined) spRect(s, F, t - w / 2 - tw, t + w / 2 + tw, y - tw * 0.6, y + h + tw, e + 0.02, W.trim);
  for (let k = 0; k < n; k++) { const p = (w + 0.1) / n, t0 = t - w / 2 + p * k; spRect(s, F, t0, t0 + p - 0.1, y, y + h, e + 0.04, 0xffffff, spGl(W.gl[(i * 3 + fl * 5 + k) % W.gl.length], i * n + k, fl)); }
  if (W.sill !== undefined) spFine(s, () => spSlab(s, F, t - w / 2 - 0.2, t + w / 2 + 0.2, y - 0.2, y - 0.05, 0, e + 0.14, W.sill!, SP_F | SP_T));
  if (W.hood !== undefined) spSlab(s, F, t - w / 2 - 0.25, t + w / 2 + 0.25, y + h + 0.08, y + h + 0.32, 0, e + 0.24, W.hood, SP_F | SP_T | SP_B);
}
// A window filled in, its outline still showing.
const spFilled = (s: Batch, F: SpFace, t: number, w: number, y: number, h: number, wall: number, sill: number) => { spRect(s, F, t - w / 2, t + w / 2, y, y + h, 0.02, shade(wall, 0.84)); spFine(s, () => spSlab(s, F, t - w / 2 - 0.2, t + w / 2 + 0.2, y - 0.2, y - 0.05, 0, 0.12, sill, SP_F | SP_T)); };
const spEven = (n: number, t0: number, t1: number) => Array.from({ length: n }, (_, i) => t0 + (t1 - t0) * (i + 0.5) / n);
// A bay standing out from the wall between t0 and t1, canted or square, `floors` storeys of fh from y0.
function spBay(s: Batch, F: SpFace, t0: number, t1: number, out: number, square: boolean, y0: number, floors: number, fh: number, trim: number, panel: number, gl: readonly SpGlass[], room: number, cap = trim) {
  const k = square ? 0.03 : Math.min(out * 0.75, (t1 - t0) * 0.28), y1 = y0 + floors * fh - 0.15;
  const faces: [SpFace, number][] = [[spOn(F, t0 + k, out, t1 - k, out), t1 - t0 - 2 * k > 1.5 ? 2 : 1], [spOn(F, t0, 0, t0 + k, out, -9, 1), 1], [spOn(F, t1 - k, out, t1, 0, 9, 1), 1]];
  faces.forEach(([f, n], j) => {
    spRect(s, f, 0, f.L, y0, y1, 0, trim);
    if (j && f.L < 0.45) return;
    for (let q = 0; q < floors; q++) {
      const y = y0 + q * fh; spRect(s, f, 0.1, f.L - 0.1, y + 0.18, y + 0.72, 0.015, panel);
      const p = (f.L - 0.2 + 0.1) / n; for (let i = 0; i < n; i++) spRect(s, f, 0.1 + p * i, p * (i + 1), y + 0.85, y + fh - 0.45, 0.02, 0xffffff, spGl(gl[(q + room + (j ? 1 : 0)) % gl.length], room, q));
    }
  });
  spSlab(s, F, t0 - 0.05, t1 + 0.05, y1, y1 + 0.28, 0, out + 0.12, cap); spSlab(s, F, t0 + 0.05, t1 - 0.05, y0 - 0.22, y0, 0, out - 0.04, cap, SP_F | SP_B | SP_E);
}
// A column of windows up a plainer wall, one a storey, in a single quad: a strip of a whole atlas tile, whose
// wall takes the building's colour. [kind, variant, left, right] in the tile, which is SP_STACK_W m across.
type SpStack = readonly [number, number, number, number];
const SP_STACK_W = 3.3;
const spStack = (b: Building): SpStack => b.mat === "wood" || b.mat === "shingle" ? [FACADE.SIDING, 0, 38, 90] : b.mat === "brick" ? [FACADE.VICT_SASH, b.model % 2, 34, 94] : b.mat === "stone" ? [FACADE.VICT_SASH, 2, 34, 94] : [FACADE.PUNCHED, b.model % 2, 34, 94];
function spColumn(s: Batch, E: SpFace, t: number, y0: number, fh: number, n: number, k: SpStack, c: number, room: number) {
  if (n < 1) return;
  const w = (k[3] - k[2]) / 128 * SP_STACK_W;
  spRect(s, E, t - w / 2, t + w / 2, y0, y0 + n * fh, 0.02, c, { tile: spTile(k[0], k[1]), u: room + k[2] / 128, ul: (k[3] - k[2]) / 128, v: 1, vl: n });
}
// Windows on the sides of a building: a corner's along its street from t = `from`, and two columns beside a gap.
function spSides(b: Building, s: Batch, B: SpBody, y0: number, floors: number, fh: number, k = spStack(b), from = 0.4, every = 3.4) {
  B.sides.forEach((E, i) => {
    if (b.flank[i] === "gap") spWall(s, E, 0.01, E.L - 0.01, CURB_H, B.top - 0.01, shade(b.wall, 0.93), b.mat === "glass" ? "concrete" : b.mat, 0.01);
    if (b.flank[i] === "gap") for (const x of [0.36, 0.7]) spColumn(s, E, E.L * x, y0, fh, floors, k, shade(b.wall, 0.93), 7 + i);
    else if (B.st[i]) spEven(Math.max(2, Math.round((E.L - from) / every)), from, E.L - 0.3).forEach((t, j) => spColumn(s, E, t, y0, fh, floors, k, b.wall, 9 + j));
  });
}

// ---- shopfronts -------------------------------------------------------------------------------
// A tenant's front: how its glass, bulkhead and entrance are made, and its colours. "panel" is a timber front
// with a panelled bulkhead and small lights over the glass, "small" the same in small panes, "plate" large
// panes on a low sill, "tile" a high tiled bulkhead, "full" glass to the ground, "solid" a bar's or an
// office's mostly solid front, "open" a greengrocer's open stall, and "shut" one behind its roller grille.
type SpKind = "panel" | "small" | "plate" | "tile" | "full" | "solid" | "open" | "shut";
interface SpTenant { kind: SpKind; frame: number; bulk: number; sign: number; mark: number; goods: number; dress: number; nook: boolean; h: (k: number) => number }
const SP_ERAS: SpKind[][] = [
  ["panel", "panel", "small", "small", "panel", "plate", "open", "solid", "tile"],
  ["plate", "tile", "panel", "tile", "plate", "open", "solid", "small", "full", "plate"],
  ["full", "plate", "full", "tile", "full", "solid", "plate", "plate", "full"],
];
const SP_INKS = [0x24382f, 0x26282c, 0x5c1f22, 0x20304c, 0xe6dcc4, 0x7a4a2a, 0x3f6d70, 0xc9a24a, 0x8d9a86, 0xb4553a];
function spTenant(b: Building, i: number, era: number): SpTenant {
  const h = (k: number) => hash2(b.shop * 13 + i, k, 0x7e2a, 11), kind = b.shop ? SP_ERAS[era][Math.floor(h(1) * 997) % SP_ERAS[era].length] : "solid";
  const ink = spPick(h(2), SP_INKS), own = h(3) < 0.4, frame = era === 2 ? spPick(h(4), [SP_DARK, SP_DARK, 0xb9bdc0, 0x4a3a2c]) : own ? ink : h(4) < 0.45 ? b.trim : h(4) < 0.75 ? b.accent : shade(b.trim, 0.55);
  const sign = b.shop ? (h(5) < 0.35 ? b.accent : h(5) < 0.8 ? ink : frame) : b.trim;
  const lum = (sign >> 16 & 255) * 0.3 + (sign >> 8 & 255) * 0.6 + (sign & 255) * 0.1;
  return { kind, frame, bulk: kind === "tile" ? spPick(h(6), [b.accent, 0x2f5f5c, 0x1f2124, 0xd8c9a0, 0x7c2f2a, 0x9fb7a8]) : era === 2 ? shade(b.wall, 0.7) : frame, sign, mark: lum > 130 ? 0x33302c : 0xe9dfc2, goods: Math.floor(h(7) * 4), dress: Math.max(0, Math.floor(h(9) * 6) - 1), nook: h(8) < 0.65, h };
}
// One glazed bay of a front, from t0 to t1 and the ground to yT, standing back from the piers either side.
function spShop(b: Building, s: Batch, F: SpFace, t0: number, t1: number, yT: number, T: SpTenant, room: number, doorAt = -99, nookOk = true) {
  const w = t1 - t0, y0 = CURB_H, e = -0.24, E = entryOf(b), C = entryCut(b), K = E && T.kind === "open" && (w < 2 || (C && doorAt < 0 && Math.min(C.a0 - b.a0, b.a1 - C.a1) < 1)) ? "plate" : T.kind, near = E ? spHalf(b) + 0.2 : 1.3;
  if (w < 0.03) return;
  if (w < 0.8) { spRect(s, F, t0, t1, y0, yT + 0.1, e, T.frame); return; }
  if (K === "solid") {
    // A panelled wall with one band of window, high enough that nobody looks in.
    const lo = 1.15 + 0.5 * T.h(20), hi = Math.min(yT - 0.45, lo + 0.9 + T.h(21));
    spRect(s, F, t0, t1, y0, yT + 0.1, e, T.frame); spRect(s, F, t0, t1, y0, y0 + 0.5, e + 0.02, shade(T.frame, 0.7));
    const n = Math.max(1, Math.round(w / 2.2)), p = w / n; for (let i = 0; i < n; i++) spRect(s, F, t0 + p * i + 0.22, t0 + p * (i + 1) - 0.22, lo, hi, e + 0.03, 0xffffff, spGl(b.shop ? "steel" : "slide", room + i));
    return;
  }
  if (K === "shut") { spRibs(s, F, t0, t1, y0, yT - 0.35, e, 0x9aa0a2); spRect(s, F, t0, t1, yT - 0.35, yT + 0.1, e + 0.02, T.frame); return; }
  if (K === "open") {
    // The stall stands inside the front's own depth, in three stepped rows of produce. Beside the building's door a
    // panel closes the front to `near` (1.3 m) from the door's middle, which backs a door of the wide kind.
    const L0 = t0 < doorAt + near && t0 > doorAt, R0 = t1 > doorAt - near && t1 < doorAt, m = L0 ? doorAt + near : doorAt - near;
    if (L0 || R0) {
      if (w < 2) { spRect(s, F, t0, t1, y0, yT + 0.1, e, T.frame); return; }
      spSlab(s, F, L0 ? t0 : m, L0 ? m : t1, y0, yT + 0.1, -SP_REC, e, T.frame, SP_F | (L0 ? SP_R : SP_L));
      if (L0) t0 = m; else t1 = m;
    }
    // (Its cheeks, behind the piers. At a corner the other front's stall may show their other sides, and the back's.)
    const c0 = t0 < SP_REC, c1 = doorAt > -99 && t1 > F.L - SP_REC, k0 = c0 ? Math.max(t0, 0.28) : t0, k1 = c1 ? Math.min(t1, F.L - 0.28) : t1;   // (behind the other front's glass)
    if (!L0) spSlab(s, F, k0 - 0.02, k0, y0, yT + 0.1, -SP_REC, -0.3, T.frame, SP_R | (c0 ? SP_L : 0)); if (!R0) spSlab(s, F, k1, k1 + 0.02, y0, yT + 0.1, -SP_REC, -0.3, T.frame, SP_L | (c1 ? SP_R : 0));
    if (c0) spSlab(s, F, t0, SP_REC, y0, yT + 0.1, -SP_REC + 0.01, 0, T.frame, SP_K); if (c1) spSlab(s, F, F.L - SP_REC, t1, y0, yT + 0.1, -SP_REC + 0.01, 0, T.frame, SP_K);
    spRect(s, F, t0, t1, y0, yT + 0.1, -SP_REC + 0.03, 0x3a2f26); spRect(s, F, c0 ? Math.max(t0 + 0.2, SP_REC + 0.05) : t0 + 0.2, c1 ? Math.min(t1 - 0.2, F.L - SP_REC - 0.05) : t1 - 0.2, 1.9, yT - 0.2, -SP_REC + 0.05, 0xffffff, spGl("shop1", room));
    spSlab(s, F, t0, t1, y0, y0 + 0.55, -0.8, -0.06, 0x6a4c30, SP_F);
    const n = Math.max(2, Math.round((t1 - t0) / 0.85)), p = (t1 - t0) / n, C = [0xd8622a, 0x5f8f3a, 0xd9b23a, 0xb5342c, 0x8fb04a, 0x7a3f66];
    for (let i = 0; i < n; i++) spQuad(s, F, [t0 + p * i + 0.04, -0.06, y0 + 0.55], [t0 + p * (i + 1) - 0.04, -0.06, y0 + 0.55], [t0 + p * (i + 1) - 0.04, -0.8, y0 + 1.15], [t0 + p * i + 0.04, -0.8, y0 + 1.15], C[(i * 5 + T.goods) % 6]);
    spSlab(s, F, t0, t1, yT, yT + 0.1, -SP_REC, 0, shade(T.frame, 0.6), SP_B);
    return;
  }
  const sill = K === "full" ? 0.12 : K === "plate" ? 0.38 : K === "tile" ? 0.85 : K === "small" ? 0.75 : 0.62, tr = K === "panel" || K === "small" ? 0.62 : K === "tile" && T.h(22) < 0.5 ? 0.5 : K === "full" && T.h(22) < 0.6 ? 0.7 : 0;
  const goods = (era: "vic" | "shop") => (era + T.goods) as SpGlass, gl: SpGlass = K === "small" ? "steel" : K === "full" && T.h(23) < 0.6 ? "lobby" : T.dress ? "shop2" : K === "panel" ? goods("vic") : goods("shop");
  const yG = yT - (tr ? tr + 0.12 : 0.08);
  // The entrance, set back between splayed cheeks of glass, well clear of the building's own door. (A pair of leaves
  // is the shop's entrance, so the shop beside it has no other. A single door leads to the flats.)
  let runs: [number, number][] = [[t0, t1]];
  const nw = 1.15, far = !E ? 2.3 : E.half > 0.6 ? 5 : near + 1.4, spots = [(t0 + t1) / 2, t0 + 1.7, t1 - 1.7].filter((t) => t - nw > t0 + 0.7 && t + nw < t1 - 0.7 && Math.abs(t - doorAt) > far);
  if (T.nook && nookOk && spots.length) {
    const c = spots[Math.floor(T.h(24) * spots.length)], r = -SP_REC + 0.03;
    runs = [[t0, c - nw], [c + nw, t1]];
    for (const [f, k] of [[spOn(F, c - nw, e, c - 0.55, r, 9, 1), 0], [spOn(F, c + 0.55, r, c + nw, e, -9, 1), 1]] as [SpFace, number][]) { spRect(s, f, 0, f.L, y0, yT + 0.05, 0, T.frame); spRect(s, f, 0.08, f.L - 0.08, y0 + sill, yG, 0.02, 0xffffff, spGl(gl, room, 0, k, 2)); }
    spRect(s, F, c - 0.55, c + 0.55, y0, yT + 0.05, r, T.frame); spRect(s, F, c - 0.4, c + 0.4, y0 + 0.35, y0 + 2.15, r + 0.02, 0xffffff, spGl("lobbyB", room));
    spRect(s, F, c - 0.45, c + 0.45, y0 + 2.4, yT - 0.1, r + 0.02, 0xffffff, spGl("strip", room));
    spSlab(s, F, c - nw, c + nw, yT, yT + 0.1, -SP_REC, 0, shade(T.frame, 0.7), SP_B);
  }
  for (const [p, q] of runs) {
    const L = q - p; spRect(s, F, p, q, y0, yT + 0.1, e, T.frame);
    if (sill > 0.2) spSlab(s, F, p, q, y0, y0 + sill, e, e + 0.14, K === "tile" ? T.bulk : shade(T.bulk, 0.85), SP_F | SP_T);
    if (K === "panel" && L > 1.2) spFine(s, () => { const n = Math.round(L / 1.1), k = L / n; for (let i = 0; i < n; i++) spRect(s, F, p + k * i + 0.12, p + k * (i + 1) - 0.12, y0 + 0.14, y0 + sill - 0.1, e + 0.155, shade(T.bulk, 1.18)); });
    const n = Math.max(1, Math.round(L / (K === "plate" || K === "small" ? 2.3 : K === "full" ? 1.7 : 1.45))), k = (L - 0.08) / n;
    for (let i = 0; i < n; i++) spRect(s, F, p + 0.08 + k * i, p + k * (i + 1), y0 + sill + 0.05, yG, e + 0.03, 0xffffff, spGl(gl, room, 0, K === "tile" || K === "full" ? i % 2 : 0, K === "tile" || (K === "full" && gl !== "lobby") ? 2 : 1));
    // What hangs in clear glass: a café's half curtain, bills stuck to it, a painted band, or a blind half down.
    if (T.dress && K !== "small" && gl === "shop2" && L > 0.9) {
      const lo = y0 + sill + 0.05, C = spPick(T.h(26), [0xe9dcc0, 0xb8432f, 0x3f6d70, 0xd9a441, 0x8fa58a]);
      if (T.dress === 1) spRect(s, F, p + 0.12, q - 0.12, lo + 0.05, lo + (yG - lo) * 0.42, e + 0.045, C);
      else if (T.dress === 2) spFine(s, () => { for (let i = 0; i < n; i++) spRect(s, F, p + 0.08 + k * i + k * 0.2, p + 0.08 + k * i + k * 0.62, lo + 0.25, lo + 1.15, e + 0.045, i % 2 ? C : 0xeee6d2); });
      else if (T.dress === 3) spRect(s, F, p + 0.12, q - 0.12, yG - 0.45, yG - 0.1, e + 0.045, T.sign);
      else spRect(s, F, p + 0.12, q - 0.12, yG - (yG - lo) * 0.38, yG - 0.02, e + 0.045, 0xcfc4a8);
    }
    if (tr) spRect(s, F, p + 0.08, q - 0.08, yT - tr, yT - 0.04, e + 0.03, 0xffffff, K === "full" ? spGl("strip", room) : { ...spGl("steel", room), v: 0.42, vl: 0.17 });
  }
}
// The entrance (Building.entry). Half the width it takes on the front, and the lowest its ground floor may end, given
// the drawer's own height y for it. A drawer lays its front out round `w` either side of the door.
const spHalf = (b: Building, w = 0.68) => { const E = entryOf(b); return E ? (E.keep[1] - E.keep[0]) / 2 : w; };
const spOver = (b: Building, y: number) => { const E = entryOf(b); return E ? Math.max(y, E.top + 0.55) : y; };
// A door's middle along the front: an entrance's exactly, and a plain door's at least `m` from either end.
const spDoorAt = (b: Building, B: { W: number; door: number }, m: number) => b.entry ? B.door : Math.min(B.W - m, Math.max(m, B.door));
// The entrance in a surround in colour c flush with the front wall, from the ground to yT, open in the middle for a recess.
function spEntry(b: Building, s: Batch, F: SpFace, yT: number, c: number, wood: number, inner: number) {
  const E = entryOf(b)!, C = entryCut(b), t = b.door - b.a0, w = spHalf(b), L = E.lane, y0 = CURB_H, lo = E.top + 0.58;
  if (C) { spSlab(s, F, t - w, t - L, y0, yT, -0.3, 0, c, SP_F | SP_L); spSlab(s, F, t + L, t + w, y0, yT, -0.3, 0, c, SP_F | SP_R); spRect(s, F, t - L, t + L, C.y1, yT, 0, c); }
  else spSlab(s, F, t - w, t + w, y0, yT, -0.3, 0, c, SP_F | SP_E);
  if (yT - lo > 0.45) spRect(s, F, t - L, t + L, lo, yT - 0.08, 0.015, 0xffffff, b.year < 1950 ? { ...spGl("steel", 3), v: 0.42, vl: 0.17 } : { ...spGl("blue", 3), vl: 0.2 });   // small lights over it, or one pane
  drawEntry(s, b, { wood, wall: inner });
}
// The building's own door, in a surround flush with the front wall, from the ground to yT.
function spDoor(s: Batch, F: SpFace, t: number, yT: number, c: number, leaf: number, glass: SpGlass | null, half = 0.68) {
  const y0 = CURB_H;
  spSlab(s, F, t - half, t + half, y0, yT, -0.3, 0, c, SP_F | SP_E);
  spRect(s, F, t - 0.5, t + 0.5, y0, y0 + 2.3, 0.015, leaf); if (glass) spRect(s, F, t - 0.34, t + 0.34, y0 + (glass === "strip" ? 1.25 : 0.4), y0 + 2.1, 0.03, 0xffffff, spGl(glass, 3));
  if (yT > y0 + 2.75) spRect(s, F, t - 0.5, t + 0.5, y0 + 2.42, Math.min(yT - 0.1, y0 + 3.1), 0.015, 0xffffff, spGl("strip", 3));
}
// A ground floor of piers, shop bays and the door, up to yT, over the whole front and round a corner. `piers`
// are the middles of the inner piers. On a corner, `cut` sets the corner back at 45 degrees with a door in it.
interface SpGround { T: SpTenant; pier: number; mat: Material; piers?: number[]; pw?: number; ew?: number; doorC?: number; leaf?: number; cut?: boolean; tenant?: (i: number) => SpTenant }
function spGround(b: Building, s: Batch, B: SpBody, yT: number, G: SpGround) {
  const pw = G.pw ?? 0.45, ew = G.ew ?? 0.4, y0 = CURB_H, CUT = 1.7, dw = spHalf(b);
  const cuts = [0, 1].map((i) => !!G.cut && B.st[i] && (i ? B.W - B.door : B.door) > CUT + dw + 0.62);
  const pier = (F: SpFace, p: number, q: number) => { spWall(s, F, p, q, y0, yT, G.pier, G.mat); spJambs(s, F, p, q, yT, -0.3, shade(G.pier, 0.9)); };
  for (const [F, front] of spFronts(B)) {
    const lo = front ? (cuts[0] ? CUT : 0) : (cuts[B.st[0] ? 0 : 1] ? CUT : 0), hi = front && cuts[1] ? F.L - CUT : F.L;
    const door = !front ? -99 : b.entry ? B.door : Math.min(hi - 0.7, Math.max(lo + 0.7, B.door)), solids: [number, number, boolean][] = [];
    const wrap = front ? hi : Math.min(F.L, lo + 5.2);
    const e0 = front && b.entry ? Math.min(lo + ew, door - dw) : lo + ew, e1 = b.entry ? Math.max(hi - ew, door + dw) : hi - ew;   // (the end piers give way to an entrance)
    pier(F, lo, e0); solids.push([lo, e0, false]);
    if (front) { pier(F, e1, hi); solids.push([e1, hi, false], [door - dw, door + dw, true]); if (b.entry) spEntry(b, s, F, yT, G.doorC ?? G.T.frame, G.T.frame, shade(G.T.frame, 0.85)); else spDoor(s, F, door, yT, G.doorC ?? G.T.frame, G.leaf ?? b.accent, b.shop && B.W < 9 ? "lobbyB" : "strip"); }
    else { spWall(s, F, wrap, F.L, y0, yT, b.wall, b.mat); spSlab(s, F, wrap - 0.01, wrap + 0.02, y0, yT, -0.3, 0, b.wall, SP_L); solids.push([wrap, F.L, false]);
      if (F.L - wrap > 3) spSideDoor(b, s, F); }
    for (const c of front ? G.piers ?? [] : [lo + ew + (wrap - lo - ew) / 2]) if (!front || (Math.abs(c - door) > dw + pw / 2 + 0.3 && c > lo + ew + 0.8 && c < hi - ew - 0.8)) { pier(F, c - pw / 2, c + pw / 2); solids.push([c - pw / 2, c + pw / 2, false]); }
    solids.sort((p, q) => p[0] - q[0]);
    let best = -1, bw = 0; for (let i = 0; i + 1 < solids.length; i++) { const w = solids[i + 1][0] - solids[i][1]; if (w > bw) { bw = w; best = i; } }
    for (let i = 0; i + 1 < solids.length; i++) { const p = solids[i][1], q = solids[i + 1][0]; if (q > p) spShop(b, s, F, p, q, yT, G.tenant ? G.tenant(i) : G.T, front ? i : i + 9, door, front && i === best); }
  }
  // The corner entrance: the wall over it stays square.
  cuts.forEach((on, i) => {
    if (!on) return;
    const c = i ? B.W : 0, k = i ? -1 : 1, F = B.F, f = spOn(F, c, -CUT, c + k * CUT, 0, -k * 5, 5), T = G.T, m = f.L / 2;
    spRect(s, f, 0, f.L, y0, yT + 0.05, -0.02, T.frame); spRect(s, f, m - 0.5, m + 0.5, y0 + 0.3, y0 + 2.2, 0.01, 0xffffff, spGl("lobbyB", 5)); spRect(s, f, m - 0.75, m + 0.75, y0 + 2.45, yT - 0.1, 0.01, 0xffffff, spGl("strip", 5));
    const tri: SpP3[] = [[c, 0, yT], [c, -CUT, yT], [c + k * CUT, 0, yT]], w = tri.map(([t, e, y]) => { const [x, z] = F.P(t, e); return [x, y, z]; });
    s.tri(w[0][0], yT, w[0][2], w[1][0], yT, w[1][2], w[2][0], yT, w[2][2], shade(b.trim, 0.8), [0, -1, 0]);
  });
}
// The sign band over the shop, on every street front. Its plate carries a strip that reads as lettering.
function spSign(s: Batch, B: SpBody, y0: number, y1: number, T: SpTenant, style: number, t0 = 0.03, t1 = B.W - 0.03, corner = true) {
  const F = B.F, w = t1 - t0, m = (t0 + t1) / 2, h = y1 - y0;
  for (const [f, front] of spFronts(B)) if (front || corner) { const a = front ? t0 : 0.03, z = front ? t1 : Math.min(f.L, 5.2); spRect(s, f, a, z, y0, y1, 0.03, T.sign); }
  if (style === 0) { const k = Math.min(w * 0.8, 5) / 2; spRect(s, F, m - k, m + k, y0 + h * 0.12, y1 - h * 0.12, 0.045, 0xffffff, spGl((["gilt0", "gilt1", "gilt2", "gilt3"] as const)[T.goods], 0)); }
  else { const k = w * (0.18 + 0.14 * T.h(30)), c = style === 1 ? m : t0 + 0.5 + k; spFine(s, () => { spRect(s, F, c - k, c + k, y0 + h * 0.32, y1 - h * 0.3, 0.045, T.mark, style === 2 ? SP_GLOW : SP_NONE); if (style === 2 && c - k > t0 + 0.6) spRect(s, F, c - k - 0.55, c - k - 0.2, y0 + h * 0.25, y1 - h * 0.22, 0.045, T.frame === T.mark ? 0xd0572c : T.mark, SP_GLOW); }); }
}
// An awning over t0..t1 from its rail at y down to its hem, clear of heads below.
function spAwning(b: Building, s: Batch, F: SpFace, t0: number, t1: number, y: number, c: number, striped: boolean) {
  const o = spOut(b, 1.25), yb = Math.max(SP_LOW + 0.22, y - 0.7), n = striped ? Math.max(2, Math.min(8, Math.round((t1 - t0) / 0.7))) : 1, p = (t1 - t0) / n;
  y = Math.max(y, yb + 0.3);
  for (let i = 0; i < n; i++) { const a = t0 + p * i, z = a + p, k = i % 2 ? 0xece4d0 : c; spQuad(s, F, [a, o, yb], [z, o, yb], [z, 0.04, y], [a, 0.04, y], k); spRect(s, F, a, z, yb - 0.22, yb, o, shade(k, 0.9)); }
  spQuad(s, F, [t0, 0.04, y - 0.02], [t1, 0.04, y - 0.02], [t1, o, yb - 0.02], [t0, o, yb - 0.02], shade(c, 0.6));
  for (const [t, k] of [[t0, 0], [t1, 1]]) { const P = (e: number, yy: number) => { const [x, z] = F.P(t, e); return [x, yy, z] as const; }, A = P(0.04, y), Q = P(o, yb), R = P(0.04, yb), [x0, z0] = F.P(0, 0), [x1, z1] = F.P(k ? 1 : -1, 0); s.tri(...A, ...Q, ...R, shade(c, 0.8), [x1 - x0, 0, z1 - z0]); }
}
// A sign hung out from the wall, seen along the street.
function spBlade(b: Building, s: Batch, F: SpFace, t: number, y0: number, y1: number, out: number, c: number, mark: number, lit = true) {
  const o = spOut(b, out); if (o < 0.35 || y0 < SP_LOW) return;
  spSlab(s, F, t - 0.09, t + 0.09, y0, y1, -0.02, o, c, SP_F | SP_T | SP_B | SP_E | SP_K); spSlab(s, F, t - 0.1, t + 0.1, y0 + (y1 - y0) * 0.14, y1 - (y1 - y0) * 0.14, 0.24, o - 0.12, mark, SP_E, lit ? SP_LIT : -1);
}

// ---- what the years add -----------------------------------------------------------------------
function spLater(b: Building, s: Batch, B: SpBody, rnd: Rand) {
  const { F, W, D, top } = B, back = -D + 0.6;
  if (spHas(b, "storey") && D > 7) {
    // A floor set back behind the parapet: metal or stucco, wide panes and a thin flat roof.
    const H = 3.0, o = 2.3, c = spPick(spH(b, 90), [0x4b5156, 0xd9d3c6, 0x6f5a45, 0x8b9498]), r = frontRect(b.side, b.a0 + 0.35, b.a1 - 0.35, b.n0 + o, b.n0 + D - 0.8);
    facadeBox(s, r.x0, r.z0, r.x1, r.z1, top, [{ tile: -1, floors: 1, floorH: H }], c);
    const n = Math.max(2, Math.round(W / 2.6)); spEven(n, 0.7, W - 0.7).forEach((t, i) => { if (i !== b.model % n || n < 3) spRect(s, F, t - 0.95, t + 0.95, top + 0.5, top + 2.55, -o + 0.03, 0xffffff, spGl(spPick(spH(b, 91), ["blue", "slide", "pane"]), 40 + i)); });
    spSlab(s, F, 0.15, W - 0.15, top + H, top + H + 0.18, -D + 0.6, -o + 0.55, shade(c, 0.75), SP_F | SP_T | SP_B | SP_E | SP_K); return;
  }
  if (spHas(b, "solar")) { for (const e of [-D * 0.4, -D * 0.68]) spSlab(s, F, 0.5, W - 0.5, top, top + 0.94, e - 1.71, e, 0x8d9296, SP_K);   // (the rows stand on a sheet of metal at their backs)
    const n = Math.min(4, Math.max(2, Math.floor((W - 1) / 2))), p = (W - 1) / n; for (let i = 0; i < n; i++) for (const e of [-D * 0.4, -D * 0.68]) spQuad(s, F, [0.5 + p * i + 0.06, e, top + 0.25], [0.5 + p * (i + 1) - 0.06, e, top + 0.25], [0.5 + p * (i + 1) - 0.06, e - 1.7, top + 0.95], [0.5 + p * i + 0.06, e - 1.7, top + 0.95], 0x1f2c45); }
  else if (spHas(b, "deck") && D > 7) {
    spSlab(s, F, 0.6, W - 0.6, top, top + 0.12, -6, -1.2, 0x9a7650, SP_T | SP_F);
    for (const y of [0.75, 1.15]) spSlab(s, F, 0.6, W - 0.6, top + y, top + y + 0.08, -1.3, -1.22, 0x3a3c40, SP_F | SP_K | SP_T);
    const n = Math.min(5, Math.round(W / 2)); for (let i = 0; i <= n; i++) { const t = 0.6 + (W - 1.2) * i / n; spSlab(s, F, t - 0.04, t + 0.04, top + 0.1, top + 1.2, -1.3, -1.21, 0x3a3c40, SP_F | SP_K); }
    const [x, z] = F.P(W * 0.3, -3.2); s.cone(x, top + 2.4, z, 1.3, 0.55, spPick(rnd(), [0xe9e2cf, 0xc65a3a, 0x3f6d70]), 6); s.box(x, top + 1.2, z, 0.08, 2.2, 0.08, 0x5a4a3a);
  } else if (rnd() < 0.6) { const w = 0.8 + rnd() * 0.5, t = W * (0.25 + 0.5 * rnd()), e = back * (0.45 + 0.4 * rnd()), h = 0.9 + rnd() * 0.6; spSlab(s, F, t - w, t + w, top, top + h, e - 1.1, e, 0x9ea3a5, SP_F | SP_T | SP_E | SP_K); }
}
// A front reclad in the 1950s or 60s from y0 to y1: ribbed metal, square panels or smooth stucco, in one of the
// period's colours, with a strip of window or none.
const SP_CLAD: [Material, number][] = [["metal", 0x9fb9b4], ["tile", 0xc9c2ae], ["stucco", 0xd8cdb6], ["metal", 0xb9b3a2], ["tile", 0x7f9fa6], ["stucco", 0xb7a58e], ["metal", 0x6e7f86], ["tile", 0xd8b56a]];
function spClad(b: Building, s: Batch, B: SpBody, y0: number, y1: number, floors: number, fh: number): number {
  const [mat, c] = spPick(spH(b, 80), SP_CLAD), k = Math.floor(spH(b, 81) * 3);
  for (const [F, front] of spFronts(B)) {
    const L = front ? F.L : Math.min(F.L, 5.4), e = 0.14, p = front && B.st[0] ? -e : 0.03, q = front && B.st[1] ? F.L + e : L - 0.03;
    spWall(s, F, p, q, y0, y1, c, mat, e); spSlab(s, F, p, q, y0, y1, 0, e, shade(c, 0.75), SP_B | SP_E); spSlab(s, F, p, q, y1, y1 + 0.1, -0.3, e + 0.04, shade(c, 0.6)); spSlab(s, F, p, q, y1 - 0.2, y1 + 0.1, -0.3, 0, shade(c, 0.6), SP_K);
    if (!front) continue;
    for (let f = 0; f < floors; f++) {
      const y = y0 + 0.5 + f * fh + 0.35, h = 1.35;
      if (k === 0) { spRect(s, F, 0.6, F.L - 0.6, y - 0.12, y + h + 0.12, e + 0.02, SP_DARK); const n = Math.max(2, Math.round(F.L / 1.8)); spEven(n, 0.7, F.L - 0.7).forEach((t, i) => spRect(s, F, t - (F.L - 1.4) / n / 2 + 0.05, t + (F.L - 1.4) / n / 2 - 0.05, y, y + h, e + 0.04, 0xffffff, spGl("slideB", i, f + 1))); }
      else if (k === 1) spEven(Math.max(1, Math.round(F.L / 3.6)), 0.5, F.L - 0.5).forEach((t, i) => spWin(s, F, t, 1.7, y, h, { gl: ["slide", "slideB"], trim: 0xc8cccd, tw: 0.08 }, i, f + 1, e));
    }
    if (k === 2) spFine(s, () => { for (let i = 0; i < 3; i++) spSlab(s, F, F.L * 0.62 + i * 0.5, F.L * 0.62 + i * 0.5 + 0.12, y0 + 0.4, y1 + 0.5, e, e + 0.16, shade(c, 1.2), SP_F | SP_E | SP_K); });
  }
  return c;
}

// ---- the types --------------------------------------------------------------------------------
type SpDraw = (b: Building, g: Batch, s: Batch, rnd: Rand) => void;
const SP_SASH: SpGlass[] = ["sashA", "sashB", "sashC", "sashD"];

const spFalsefront: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, G = CURB_H + 3.55 + 0.35 * h(1), U = 3.0 + 0.3 * h(2), top = G + (f - 1) * U + 0.1, re = spHas(b, "reface");
  const P = top + (f === 1 ? 1.5 + 0.9 * h(3) : 0.95 + 0.6 * h(3)), kind = re ? 4 : Math.floor(h(4) * 5), W = b.a1 - b.a0, mat: Material = re ? "stucco" : b.mat, yT = spOver(b, G - 0.65);
  const B = spBody(b, s, top, P, undefined, false), { F } = B, T = spTenant(b, 0, re ? 2 : 0);
  // The gable roof hides behind the false front.
  { const r = Math.min(W * 0.26, P - top - 0.25), y = top - 0.004, m = W / 2, e0 = -0.28, e1 = -b.d; spQuad(s, F, [0, e1, y], [0, e0, y], [m, e0, y + r], [m, e1, y + r], b.roof); spQuad(s, F, [W, e0, y], [W, e1, y], [m, e1, y + r], [m, e0, y + r], b.roof); spQuad(s, F, [W, e1, top], [0, e1, top], [m, e1, y + r], [m, e1, y + r], shade(b.wall, 0.9)); }
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, E === F ? P : top, b.wall, mat);
  spGround(b, s, B, yT, { T, pier: re ? b.wall : b.trim, mat: re ? mat : "stucco", ew: 0.22, doorC: T.frame });
  spSign(s, B, yT + 0.08, G - 0.02, T, re ? 1 : h(5) < 0.6 ? 0 : 1);
  spSlab(s, F, 0.02, W - 0.02, G - 0.02, G + 0.14, 0, spOut(b, 0.24), b.trim, SP_F | SP_T | SP_B);
  // Its flats: a bay, a bay and a window, or a row of sashes.
  const win: SpWin = re ? { gl: ["slide", "slideB"], trim: 0xc8cccd, tw: 0.07 } : { gl: [spPick(h(6), SP_SASH)], trim: b.trim, tw: 0.16, sill: b.trim, hood: h(7) < 0.6 ? b.trim : undefined }, style = re ? 2 : Math.floor(h(8) * 4), y1 = G + 0.55;
  if (f > 1) {
    const panel = h(9) < 0.5 ? shade(b.wall, 0.85) : b.accent;
    if (style === 0) { const w = Math.min(3, W * 0.5); spBay(s, F, W / 2 - w / 2, W / 2 + w / 2, spOut(b, 0.75), false, y1, f - 1, U, b.trim, panel, win.gl, 0); if (W > 6.6) for (let q = 0; q < f - 1; q++) for (const t of [W / 2 - w / 2 - 0.95, W / 2 + w / 2 + 0.95]) spWin(s, F, t, 0.7, y1 + 0.75 + q * U, 1.55, { ...win, hood: undefined }, 2, q); }
    else if (style === 1) { const l = h(10) < 0.5, w = 2.3, c = l ? 0.45 + w / 2 : W - 0.45 - w / 2; spBay(s, F, c - w / 2, c + w / 2, spOut(b, 0.75), h(11) < 0.4, y1, f - 1, U, b.trim, panel, win.gl, 0); const z = l ? [c + w / 2 + 0.3, W - 0.3] : [0.3, c - w / 2 - 0.3]; for (let q = 0; q < f - 1; q++) spWin(s, F, (z[0] + z[1]) / 2, Math.min(1.1, z[1] - z[0] - 0.5), y1 + 0.7 + q * U, 1.7, win, 3, q); }
    else { const n = W > 6.8 && !re ? 3 : 2, w = re ? 1.6 : 0.95; for (let q = 0; q < f - 1; q++) spEven(n, 0.4, W - 0.4).forEach((t, i) => { if (spHas(b, "bricked") && i === b.model % n && q === 0) spFilled(s, F, t, w, G + 0.85, 1.75, b.wall, b.trim); else spWin(s, F, t, w, G + (re ? 1.05 : 0.85) + q * U, re ? 1.25 : 1.75, win, i, q); }); }
  }
  spSides(b, s, B, G + 0.1, f - 1, U);
  // The false front's top.
  const wc = shade(b.wall, 0.95), all = SP_K | SP_E | SP_T;
  spSlab(s, F, 0.01, W - 0.01, top, P, -0.28, 0, wc, all);
  if (kind === 0) spCornice(b, s, B, P - 0.38, "metal", b.trim, false);
  else if (kind === 1) { spCornice(b, s, B, P - 0.28, "mould", b.trim, false); const m = W / 2, k = W * 0.26; spShape(s, F, [[m - k, P], [m, P + 0.9], [m + k, P]], P, wc, b.trim); }
  else if (kind === 2) { const k = W * 0.24; spCornice(b, s, B, P - 0.18, "cope", b.trim, false); spSlab(s, F, k, W - k, P, P + 0.75, -0.28, 0, wc, SP_F | SP_K | SP_E); spSlab(s, F, k - 0.12, W - k + 0.12, P + 0.75, P + 0.95, -0.3, spOut(b, 0.22), b.trim); }
  else if (kind === 3) { spCornice(b, s, B, P - 0.18, "cope", b.trim, false); spShape(s, F, spArc(0.7, W - 0.7, P, 0.8, 4), P, wc, b.trim); }
  else spCornice(b, s, B, P - (re ? 0.14 : 0.28), re ? "cope" : "mould", b.trim, false);
  if (!re) for (const t of [0.13, W - 0.13]) spRect(s, F, t - 0.11, t + 0.11, G + 0.14, P - 0.35, 0.02, b.trim);
  // A painted panel high on a one-storey front carries the shop's name.
  if (f === 1 && !re) { spRect(s, F, W * 0.16, W * 0.84, G + 0.35, Math.min(P - 0.75, G + 1.35), 0.045, T.sign); spFine(s, () => spRect(s, F, W * 0.24, W * 0.76, G + 0.55, Math.min(P - 0.95, G + 1.15), 0.06, T.mark)); }
  if (spHas(b, "awning")) spAwning(b, s, F, 0.3, W - 0.3, G - 0.05, b.accent, h(12) < 0.5);
  spLaterFlat(b, s, B, rnd);
};
// The false front's gable takes no terrace and no added floor, only solar panels on its sunny slope.
function spLaterFlat(b: Building, s: Batch, B: SpBody, _rnd: Rand) {
  if (!spHas(b, "solar")) return;
  const { F, W, top } = B; for (const e of [-3, -5.2, -7.4]) if (-e + 2 < b.d) spQuad(s, F, [W * 0.12, e - 1.9, top + 0.42], [W * 0.12, e, top + 0.42], [W * 0.42, e, top + 0.42 + W * 0.12], [W * 0.42, e - 1.9, top + 0.42 + W * 0.12], 0x1f2c45);
}

const spBrickshop: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, G = CURB_H + 4.15 + 0.5 * h(1), U = 3.35 + 0.45 * h(2), top = G + (f - 1) * U + 0.25, P = top + 0.75 + 0.5 * h(3), re = spHas(b, "reface"), yT = spOver(b, G - 0.85);
  const B = spBody(b, s, top, P), { F, W } = B, T = spTenant(b, 0, re ? 2 : 1), stone = b.trim, wd = shade(b.wall, 0.8), n = Math.max(W < 7.5 ? 1 : 2, Math.min(f > 2 ? 3 : 4, Math.round(W / (3.4 + h(4))))), style = Math.floor(h(5) * 5);
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  spParapet(s, B, P, wd, stone);
  const pier = h(6) < 0.35 ? stone : b.wall;
  spGround(b, s, B, yT, { T, pier, mat: pier === stone ? "stone" : b.mat, piers: n > 1 && h(7) < 0.7 ? Array.from({ length: n - 1 }, (_, i) => W * (i + 1) / n) : [], ew: 0.5, cut: h(8) < 0.75, doorC: pier });
  spSign(s, B, yT + 0.1, G - 0.1, T, re ? 2 : h(9) < 0.4 ? 0 : 1);
  if (re) { spClad(b, s, B, G + 0.05, P + 0.15, f - 1, U); }
  for (const [E, front] of spFronts(B)) {
    const N = n, bw = E.L / N;
    if (!front || re) continue;
    const sill = stone, sash: SpWin = { gl: [spPick(h(10), SP_SASH), "sashA"], trim: spPick(h(11), [stone, b.accent, shade(stone, 0.5)]), tw: 0.1, sill };
    if (style !== 3) spSlab(s, E, 0.02, E.L - 0.02, G, G + 0.22, 0, 0.14, stone, SP_F | SP_T | SP_B);
    // Brick piers run up between the bays.
    if ((style === 2 || style === 4) && N > 1) for (let i = 0; i <= N; i++) { const k = i % N ? 0.28 : 0.17, t = Math.min(E.L - 0.19, Math.max(0.19, i * bw)); spSlab(s, E, t - k, t + k, G + 0.22, P - 0.5, 0, 0.15, shade(b.wall, 1.06), SP_F | SP_E); }
    for (let q = 0; q < f - 1; q++) {
      const y = G + 0.85 + q * U, H = U - 1.35;
      for (let i = 0; i < N; i++) {
        const t = bw * (i + 0.5);
        if (spHas(b, "bricked") && (i * 3 + q * 5 + b.model) % 4 === 0) { spFilled(s, E, t, Math.min(1.9, bw - 1), y, H, b.wall, sill); continue; }
        if (style === 0) { const m = bw > 3.4 ? 2 : 1; for (let k = 0; k < m; k++) { const x = t + (k - (m - 1) / 2) * 1.55; spWin(s, E, x, 1.25, y - 0.05, H + 0.45, q === f - 2 ? { gl: [b.mat === "brick" ? "brickArch" : "arch"], sill } : { ...sash, hood: stone }, i * 2 + k, q); } }   // arched on the top floor
        else if (style === 1) { const c = Math.min(1.9, bw * 0.42); spRect(s, E, t - bw * 0.42, t + bw * 0.42, y - 0.12, y + H + 0.12, 0.02, sash.trim!); spRect(s, E, t - c / 2, t + c / 2, y, y + H, 0.04, 0xffffff, spGl("pane", i, q)); for (const d of [-1, 1]) spRect(s, E, t + d * (c / 2 + bw * 0.42 - 0.1) / 2 + d * 0.03 - (bw * 0.42 - 0.1 - c / 2) / 2 + 0.05, t + d * (c / 2 + bw * 0.42 - 0.1) / 2 + d * 0.03 + (bw * 0.42 - 0.1 - c / 2) / 2 - 0.05, y, y + H, 0.04, 0xffffff, spGl("sashA", i, q)); spSlab(s, E, t - bw * 0.45, t + bw * 0.45, y + H + 0.12, y + H + 0.42, 0, 0.08, stone, SP_F | SP_B); spFine(s, () => spSlab(s, E, t - bw * 0.45, t + bw * 0.45, y - 0.3, y - 0.12, 0, 0.14, stone, SP_F | SP_T)); }   // a wide middle pane between sashes
        else if (style === 2) spWin(s, E, t, Math.min(bw - 0.9, 2.7), y - 0.1, H + 0.2, { ...sash, gl: ["steel", "steel", "steelB"], hood: stone }, i, q);   // a loft's steel windows
        else if (style === 3) { if (q === 0) spBay(s, E, t - Math.min(1.45, bw * 0.38), t + Math.min(1.45, bw * 0.38), spOut(b, 0.7), h(12) < 0.4, G + 0.5, f - 1, U, spPick(h(13), [stone, b.accent, shade(b.accent, 0.8)]), shade(stone, 0.75), ["sashC", "sashA"], i); }   // metal bays
        else { const m = bw > 3.6 && N * (f - 1) < 6 ? 3 : 2; for (let k = 0; k < m; k++) spWin(s, E, t + (k - (m - 1) / 2) * 1.01, 0.82, y, H, { ...sash, trim: undefined }, i * 3 + k, q); spFine(s, () => spSlab(s, E, t - m * 0.55, t + m * 0.55, y + H, y + H + 0.28, 0, 0.05, stone, SP_F)); }   // grouped sashes
      }
    }
  }
  spSides(b, s, B, G + 0.15, f - 1, U, undefined, re ? 5.8 : 0.4);
  if (!re) {
    const ck = spPick(h(14), ["metal", "corbel", "mould", "corbel", "cope"] as const);
    spCornice(b, s, B, ck === "metal" ? P - 0.35 : ck === "corbel" ? P - 0.48 : P - 0.42, ck, ck === "corbel" ? (h(15) < 0.5 ? shade(b.wall, 0.78) : stone) : ck === "metal" ? spPick(h(15), [stone, shade(b.accent, 0.9), 0x5e7a6e]) : stone);
    if (ck !== "metal" && h(16) < 0.35) { const m = W / 2, k = Math.min(1.8, W * 0.2); spSlab(s, F, m - k, m + k, P, P + 0.8, -0.28, 0.02, b.wall, SP_F | SP_K | SP_E); spSlab(s, F, m - k - 0.08, m + k + 0.08, P + 0.8, P + 0.95, -0.3, 0.1, stone); spRect(s, F, m - k * 0.6, m + k * 0.6, P + 0.18, P + 0.62, 0.035, stone); }
  }
  if (spHas(b, "awning")) spAwning(b, s, F, 0.55, W - 0.55, G - 0.05, b.accent, h(17) < 0.4);
  else if (b.shop && T.h(40) < 0.35) { const at = re || ((style === 2 || style === 4) && n > 1) ? 0.19 : 0.14; spBlade(b, s, F, T.h(41) < 0.5 ? at : W - at, G + 0.5, G + 1.9, 0.8, T.sign, T.mark); }   // (at the end of the front, clear of the windows)
  spLater(b, s, B, rnd);
};

const spTaxpayer: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), W = b.a1 - b.a0, G = CURB_H + 3.95 + 0.35 * h(1), top = G + 0.25, P = top + 0.75 + 0.45 * h(2), kind = Math.floor(h(3) * 5), n = Math.max(2, Math.min(4, Math.round(W / 5.3))), yT = spOver(b, G - 0.85), re = spHas(b, "reface");
  const B = spBody(b, s, top, P), { F } = B, door = spDoorAt(b, B, 0.75), near = b.entry ? spHalf(b) + 0.62 : 1.3, pc = h(4) < 0.4 ? b.trim : b.wall, cope = kind === 2 ? shade(b.wall, 0.8) : b.trim;
  const cut = Array.from({ length: n - 1 }, (_, i) => { const t = W * (i + 1) / n; return Math.abs(t - door) < near ? door + (t < door ? -near : near) : t; }), edge = [0, ...cut, W];
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  spParapet(s, B, P, shade(b.wall, 0.85), cope);
  const units = edge.slice(0, -1).map((_, i) => spTenant(b, i * 3 + 1, i === b.model % n && b.year > 1928 ? 2 : 1)), at = (t: number) => Math.max(0, cut.filter((c) => c < t).length);
  // Each shop has its own front, so the bays between piers and door ask whose they are.
  const pw = 0.4, stops = [[0, 0.45], ...cut.map((c) => [c - pw / 2, c + pw / 2]), [W - 0.45, W]];
  spGroundRow(b, s, B, yT, stops as [number, number][], door, (t) => units[at(t)], pc, b.mat);
  // Their signs: each a height and colour of its own, over the glass or on the parapet.
  const clad = re ? spPick(h(20), SP_CLAD) : null;
  units.forEach((T, i) => {
    const p = edge[i] + (i ? pw / 2 : 0.3), q = edge[i + 1] - (i < n - 1 ? pw / 2 : 0.3), m = (p + q) / 2, st = Math.floor(T.h(31) * 5), y = yT + 0.12;
    if (clad && i !== b.model % n) { spWall(s, F, p, q, y, P + (i % 2 ? 0.55 : 0.2), i % 2 ? clad[1] : T.sign, clad[0], 0.12); spSlab(s, F, p, q, y, P + (i % 2 ? 0.55 : 0.2), -0.2, 0.12, shade(clad[1], 0.7), SP_E | SP_T | SP_K | SP_B); spFine(s, () => spRect(s, F, m - (q - p) * 0.3, m + (q - p) * 0.3, y + 0.55, y + 0.95, 0.14, T.mark, SP_GLOW)); return; }
    if (st === 4) { if (!spHas(b, "awning") || i !== (b.model + 1) % n) spAwning(b, s, F, p + 0.05, q - 0.05, G + 0.1, T.sign, T.h(32) < 0.4); return; }
    if (st === 3) { spSlab(s, F, p, q, y + 0.05, y + 0.25, 0, spOut(b, 0.8), T.sign); spFine(s, () => spRect(s, F, m - (q - p) * 0.28, m + (q - p) * 0.28, y + 0.45, y + 0.85, 0.03, shade(b.wall, 0.45))); return; }   // a flat canopy with letters over it
    const hi = G - 0.1 + 0.35 * T.h(33); spSlab(s, F, p + 0.02, q - 0.02, y, hi, 0, st === 2 ? 0.2 : 0.06, T.sign, SP_F | SP_T | SP_B);
    spFine(s, () => { const k = (q - p) * (0.2 + 0.18 * T.h(34)); spRect(s, F, m - k, m + k, y + 0.22, hi - 0.2, st === 2 ? 0.22 : 0.08, T.mark, st === 2 ? SP_GLOW : SP_NONE); });
  });
  if (spHas(b, "awning")) { const i = (b.model + 1) % n, T = units[i]; spAwning(b, s, F, edge[i] + 0.35, edge[i + 1] - 0.35, G + 0.15, b.accent, T.h(35) < 0.5); }
  // One parapet over them all.
  const wc = shade(b.wall, 0.95), m = W / 2;
  if (!re) {
    if (kind === 0) { const k = W * 0.17; spShape(s, F, [[m - k - 0.5, P], [m - k, P + 0.65], [m + k, P + 0.65], [m + k + 0.5, P]], P, wc, cope); spRect(s, F, m - k * 0.7, m + k * 0.7, P - 0.25, P + 0.3, 0.03, cope); }
    else if (kind === 1) { for (const t of [0, ...cut, W]) { const c = Math.min(W - 0.46, Math.max(0.46, t)); spSlab(s, F, c - 0.38, c + 0.38, G + 0.27, P + 0.45, -0.3, 0.12, wc, SP_F | SP_K | SP_E | SP_B); spSlab(s, F, c - 0.44, c + 0.44, P + 0.45, P + 0.6, -0.33, 0.18, cope); } }
    else if (kind === 2) { const o = spOut(b, 0.6); spQuad(s, F, [1.1, o, P - 0.45], [W - 1.1, o, P - 0.45], [W - 1.1, 0.02, P + 0.15], [1.1, 0.02, P + 0.15], 0xa8553a); spSlab(s, F, 1.1, W - 1.1, P - 0.02, P + 0.15, 0.015, o, wc, SP_K); spSlab(s, F, 1.1, W - 1.1, P - 0.58, P - 0.45, 0, o, 0x7d3f2c, SP_F | SP_B); for (const [t0, t1] of [[0.02, 1.1], [W - 1.1, W - 0.02]]) { spSlab(s, F, t0, t1, P - 0.6, P + 0.7, -0.3, o, wc, SP_F | SP_K | SP_E); spSlab(s, F, t0, t1, P + 0.7, P + 0.85, -0.3, o, 0xa8553a, SP_F | SP_T | SP_E); } }   // a strip of tiled roof between end blocks
    else if (kind === 3) { spCornice(b, s, B, P - 0.3, "mould", cope); spFine(s, () => spEven(n * 2, 0.4, W - 0.4).forEach((t) => spRect(s, F, t - 0.35, t + 0.35, P - 0.85, P - 0.5, 0.03, shade(b.accent, 1.1)))); }
    else { const k = W * 0.2; spShape(s, F, [[m - k, P], [m - k * 0.75, P + 0.25], [m - k * 0.55, P + 0.75], [m, P + 1.0], [m + k * 0.55, P + 0.75], [m + k * 0.75, P + 0.25], [m + k, P]], P, wc, cope); }
  }
  spLater(b, s, B, rnd);
};
// A ground floor of several shops: `stops` are its piers, and `whose` says which shop is at t.
function spGroundRow(b: Building, s: Batch, B: SpBody, yT: number, stops: [number, number][], door: number, whose: (t: number) => SpTenant, c: number, mat: Material) {
  const { F } = B, y0 = CURB_H, dw = spHalf(b);
  if (b.entry) stops = stops.map(([p, q], i): [number, number] => i === 0 ? [p, Math.min(q, door - dw)] : i === stops.length - 1 ? [Math.max(p, door + dw), q] : [p, q]);   // (the end piers give way to an entrance)
  for (const [p, q] of stops) { spWall(s, F, p, q, y0, yT, c, mat); spJambs(s, F, p, q, yT, -0.3, shade(c, 0.9)); }
  const D = whose(door); if (b.entry) spEntry(b, s, F, yT, c, D.frame, shade(D.frame, 0.85)); else spDoor(s, F, door, yT, D.kind === "shut" ? D.sign : D.frame, shade(D.sign, 0.9), "lobbyB");
  const cells = [...stops, [door - dw, door + dw] as [number, number]].sort((p, q) => p[0] - q[0]);
  for (let i = 0; i + 1 < cells.length; i++) { const p = cells[i][1], q = cells[i + 1][0], T = whose((p + q) / 2); if (q > p) spShop(b, s, F, p, q, yT, T.kind === "shut" && Math.abs((p + q) / 2 - door) < 4 ? { ...T, kind: "plate" } : T, i, door); }
  for (const [E, front] of spFronts(B)) if (!front) spFlankGround(b, s, E, yT, whose(B.st[0] ? 0.5 : B.W - 0.5), c, mat);
}
// The plain service door near the back of a corner building's side.
function spSideDoor(b: Building, s: Batch, E: SpFace) {
  const t = E.L - 1.5, frame = shade(b.trim, 0.8), panel = shade(b.accent, 0.8); sideDoorSpot(E.P, t, panel, frame);
  spRect(s, E, t - 0.6, t + 0.6, CURB_H, CURB_H + 2.4, 0.02, frame); spRect(s, E, t - 0.48, t + 0.48, CURB_H, CURB_H + 2.28, 0.03, panel);
}
// The ground floor of a corner building's side: its shop's glass turning the corner, then wall and a service door.
function spFlankGround(b: Building, s: Batch, E: SpFace, yT: number, T: SpTenant, c: number, mat: Material, glass = 4.4) {
  const y0 = CURB_H, g = Math.min(glass, E.L * 0.5);
  spWall(s, E, 0, 0.45, y0, yT, c, mat); spJambs(s, E, 0, 0.45, yT, -0.3, c); spShop(b, s, E, 0.45, g, yT, T, 9, -99, false);
  const own = b.mat === "glass" ? "concrete" : b.mat; spWall(s, E, g, E.L, y0, yT, b.wall, own); spSlab(s, E, g, g + 0.03, y0, yT, -0.3, 0, b.wall, SP_L);
  if (E.L - g > 3) spSideDoor(b, s, E);
}

const spBank: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, W = b.a1 - b.a0, kind = Math.floor(h(1) * 3), H1 = 5.6 + 1.0 * h(2) + (f === 1 ? 1.0 : 0), top = CURB_H + H1 + (f - 1) * 3.4, P = top + 1.0 + 0.4 * h(3), r = 0.36;
  const B = spBody(b, s, top, P), { F } = B, door = spDoorAt(b, B, 1.6), cut = entryCut(b), hw = b.entry ? Math.max(1.15, spHalf(b) + 0.06) : 1.15, stone = b.wall, dk = shade(stone, 0.86), lt = shade(stone, 1.08), ye = top - (kind === 0 ? 0.5 : 0.3), yc = f > 1 ? top - 3.35 : ye;   // (yc: the head of the ground floor)
  for (const [E, front] of spFronts(B)) {
    // The wall stands back between piers, columns or pilasters, which carry the entablature.
    const hole = front && cut ? [[0, cut.a0 - b.a0], [cut.a1 - b.a0, E.L]] : [[0, E.L]];   // (a recessed doorway goes on through the wall)
    for (const [p, q] of hole) spWall(s, E, p, q, CURB_H, ye, front ? stone : dk, "stone", -r);
    if (front && cut) spWall(s, E, cut.a0 - b.a0, cut.a1 - b.a0, cut.y1, ye, stone, "stone", -r);
    spWall(s, E, 0, E.L, ye, P, stone, b.mat === "brick" ? "stone" : b.mat); spSlab(s, E, 0, E.L, ye, P, -r, 0, dk, SP_B);
    for (const [p, q] of hole) spSlab(s, E, Math.max(0.02, p), Math.min(E.L - 0.02, q), CURB_H, CURB_H + 0.8, -r, -0.1, dk, SP_F | SP_T);
    for (const [p, q] of [[0, front && b.entry ? Math.min(0.75, door - hw) : 0.75], [front && b.entry ? Math.max(E.L - 0.75, door + hw) : E.L - 0.75, E.L]]) { spRect(s, E, p, q, CURB_H, ye, -0.02, stone); spJambs(s, E, p, q, ye, -r, stone); }
    // Its bays share out the wall either side of the door, with a column or pilaster between each two.
    const tall = f === 1 ? H1 - 2.3 : H1 - 2.0, runs: [number, number][] = front ? [[0.75, door - hw], [door + hw, E.L - 0.75]] : [[0.75, E.L - 0.75]], bays: [number, number][] = [], posts: number[] = [], hp = kind === 1 ? 0 : kind === 0 && front ? r + 0.05 : 0.28, dp = kind === 1 ? 0 : b.entry ? 0.32 : 0.2;   // (hp: half a post; dp: how far the post beside the door stands from it. A bay is what lies clear between two posts.)
    for (const [p, q] of runs) { const N = Math.max(q - p > 1.3 ? 1 : 0, Math.round((q - p) / (front ? 2.6 : 4.2))), left = p < 1, e0 = front && !left ? p + dp : p, e1 = front && left ? q - dp : q, bw = (e1 - e0) / Math.max(1, N);
      for (let i = 0; i < N; i++) { const l = e0 + bw * i + (i || (front && !left) ? hp : 0), m = e0 + bw * (i + 1) - (i < N - 1 || (front && left) ? hp : 0); if (m - l > 0.6) bays.push([(l + m) / 2, m - l]); if (i) posts.push(e0 + bw * i); }
      if (front && N) posts.push(left ? e1 : e0);
    }
    bays.forEach(([t, bw], i) => {
      if (kind === 2) { spRect(s, E, t - bw * 0.42, t + bw * 0.42, 1.35, yc - (f > 1 ? 0.35 : 0.7), -r + 0.02, shade(b.accent, 0.8)); spRect(s, E, t - bw * 0.42 + 0.1, t + bw * 0.42 - 0.1, 1.5, yc - (f > 1 ? 0.5 : 0.85), -r + 0.03, 0xffffff, spGl("steel", i)); }
      else { const w = Math.min(1.05, bw * (kind ? 0.38 : 0.46)); spRect(s, E, t - w, t + w, 1.25, 1.25 + tall, -r + 0.02, lt, spGl("arch", i)); }
      if (f > 1) spWin(s, E, t, Math.min(1.3, bw * 0.6), top - 2.75, 1.7, { gl: ["sashC", "sashA"], trim: lt, sill: lt }, i, 1, -0.02);
    });
    if (f > 1 && front) spWin(s, E, door, 1.3, top - 2.75, 1.7, { gl: ["sashC"], trim: lt, sill: lt }, 9, 1, -0.02);
    for (const t of posts) {
      if (kind === 0 && front) { const y0 = CURB_H + 0.8, [x, z] = E.P(t, -r - 0.02); s.tubeSeg(x, (y0 + yc) / 2, z, r - 0.03, yc - y0, lt, 7); spSlab(s, E, t - r - 0.05, t + r + 0.05, yc - 0.3, yc, -r, 0.02, lt, SP_F | SP_B | SP_E); }
      else if (kind !== 1) spSlab(s, E, t - 0.28, t + 0.28, CURB_H + 0.8, ye, -r, -0.04, lt, SP_F | SP_E);
    }
    if (f > 1) spSlab(s, E, 0.02, E.L - 0.02, top - 3.35, top - 3.1, -r, spOut(b, 0.12), lt, SP_F | SP_T | SP_B);
  }
  if (f > 1) for (const [E] of spFronts(B)) spWall(s, E, 0.76, E.L - 0.76, top - 3.1, ye, stone, b.mat, -0.06);
  // The doorway: a stone frame flush with the front, under its own pediment or hood.
  const dh = CURB_H + 3.5, hood = b.entry ? Math.min(hw + 0.15, door, W - door) : 1.3;
  if (b.entry) { const p = Math.max(0.01, door - hw), q = Math.min(W - 0.01, door + hw), a0 = cut ? cut.a0 - b.a0 : door, a1 = cut ? cut.a1 - b.a0 : door; spSlab(s, F, p, a0, CURB_H, dh, -r, 0, lt, SP_F | SP_L | SP_T); spSlab(s, F, a1, q, CURB_H, dh, -r, 0, lt, SP_F | SP_R | SP_T); if (cut) spSlab(s, F, a0, a1, cut.y1, dh, -r, 0, lt, SP_F | SP_T); drawEntry(s, b, { stone: dk, wood: shade(b.accent, 0.55), wall: dk }); }
  else { spSlab(s, F, door - 1.15, door + 1.15, CURB_H, dh, -r, 0, lt, SP_F | SP_E | SP_T); spRect(s, F, door - 0.72, door + 0.72, CURB_H, dh - 0.45, 0.012, shade(b.accent, 0.55)); spRect(s, F, door - 0.6, door + 0.6, CURB_H + 2.35, dh - 0.55, 0.025, 0xffffff, spGl("strip", 2)); spRect(s, F, door - 0.55, door + 0.55, CURB_H, CURB_H + 2.25, 0.025, b.accent); }
  if (kind !== 2) spShape(s, F, [[door - hood, dh], [door, dh + 0.6], [door + hood, dh]], dh, lt, lt, r - 0.02, 0.12); else spSlab(s, F, door - hood - 0.05, door + hood + 0.05, dh, dh + 0.35, -r, spOut(b, 0.3), lt);
  spParapet(s, B, P, dk, lt);
  if (kind === 0) { spCornice(b, s, B, P - 0.35, "mould", lt); spShape(s, F, [[0.35, P], [W / 2, P + W * 0.15], [W - 0.35, P]], P, stone, lt, 0.5, 0.26, 0.06); spFine(s, () => spRect(s, F, W * 0.25, W * 0.75, ye + 0.35, P - 0.7, 0.03, shade(stone, 0.62))); }
  else if (kind === 1) { spCornice(b, s, B, P - 0.5, "metal", lt); }
  else { spCornice(b, s, B, P - 0.16, "cope", lt); const m = W / 2, k = W * 0.27; spSlab(s, F, m - k, m + k, P, P + 0.7, -0.3, 0.04, stone, SP_F | SP_K | SP_E); spSlab(s, F, m - k - 0.1, m + k + 0.1, P + 0.7, P + 0.88, -0.33, 0.12, lt); spFine(s, () => spRect(s, F, m - k * 0.75, m + k * 0.75, ye + 0.35, ye + 0.8, 0.03, shade(stone, 0.6))); }
  if (b.flank.includes("gap")) B.sides.forEach((E, i) => { if (b.flank[i] === "gap") for (const k of [0.4, 0.72]) spRect(s, E, E.L * k - 0.8, E.L * k + 0.8, 2, 2 + H1 - 3.2, 0.02, stone, spGl("arch", 8)); });
  spLater(b, s, B, rnd);
};

const spCinema: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), W = b.a1 - b.a0, kind = Math.floor(h(1) * 3), H = 7.6 + (b.floors - 1) * 1.5 + h(2), top = CURB_H + H, P = top + 1.0, yT = spOver(b, CURB_H + 3.15), m = W / 2, acc = b.accent, lit = 0xffe9b8;
  const B = spBody(b, s, top, P, shade(b.wall, 0.85)), { F } = B, door = spDoorAt(b, B, 1), T = spTenant(b, 3, 1);
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  // The street level: tiled piers, poster cases, and doors of glass under the marquee.
  const tl = spPick(h(3), [0x26302f, acc, 0x3c2a2a, 0xcbbf9c]), side = b.shop && W > 13.5 ? 3.2 : 0;
  spGroundRow(b, s, B, yT, [[0, 0.4], ...(side ? [[side, side + 0.4] as [number, number], [W - side - 0.4, W - side] as [number, number]] : [[1.9, 2.2] as [number, number], [W - 2.2, W - 1.9] as [number, number]]), [W - 0.4, W]].filter(([p, q], i, l) => i === 0 || i === l.length - 1 || Math.min(Math.abs(p - door), Math.abs(q - door)) > (b.entry ? spHalf(b) + 0.2 : 0.9)) as [number, number][], door,
    (t) => side && (t < side || t > W - side) ? T : { ...T, dress: 0, h: () => 0.4, kind: !side && (t < 1.9 || t > W - 1.9) ? "solid" : "full", frame: !side && (t < 1.9 || t > W - 1.9) ? tl : shade(b.trim, 0.8), nook: false, sign: acc }, tl, "tile");
  if (!side) for (const t of [1.15, W - 1.15]) if (Math.abs(t - door) > (b.entry ? spHalf(b) + 0.72 : 1.4)) { spRect(s, F, t - 0.62, t + 0.62, 0.7, 2.75, -0.16, 0xc7a45a); spRect(s, F, t - 0.5, t + 0.5, 0.82, 2.63, -0.14, spPick(rnd(), [0xb5452f, 0x3b6a8c, 0xd0a03c, 0x6b8f6a]), SP_GLOW); }
  // The marquee: a lit board with lines of letters between bands of the house colour.
  const o = spOut(b, 1.6), m0 = W * 0.1, m1 = W * 0.9, y0 = SP_LOW + 0.05, y1 = y0 + 1.25; spSlab(s, F, m0, m1, y0, y1, 0.02, o, acc);
  spSlab(s, F, m0 + 0.2, m1 - 0.2, y0 + 0.24, y1 - 0.24, 0.1, o + 0.015, 0xfff2d2, SP_F, SP_LIT); spSlab(s, F, m0 - 0.015, m1 + 0.015, y0 + 0.24, y1 - 0.24, 0.12, o - 0.12, 0xfff2d2, SP_E, SP_LIT); spSlab(s, F, m0 + 0.2, m1 - 0.2, y0 - 0.01, y0 + 0.1, 0.1, o - 0.1, lit, SP_B, SP_LIT);
  spFine(s, () => { for (const [y, a, z] of [[y0 + 0.68, 0.12, 0.8], [y0 + 0.36, 0.3, 0.92]]) spRect(s, F, m0 + (m1 - m0) * a, m0 + (m1 - m0) * z, y, y + 0.17, o + 0.03, 0x3a2c28); });
  // The wall over it is blank but for its relief.
  const bs = kind === 1 ? (h(4) < 0.5 ? 1.6 : W - 1.6) : kind === 2 ? m / 2 - 0.125 : m, hue = spPick(h(5), [0xff5a3c, 0x4ad0c0, 0xffb84a, 0xff6f9a]), up = y1 + 0.5;
  if (kind === 0) {
    // Fins climbing to a stepped top.
    const k = W * 0.2; spSlab(s, F, m - k, m + k, top, P + 1.0, -0.4, 0.04, b.wall, SP_F | SP_K | SP_E | SP_T); spSlab(s, F, m - k * 0.55, m + k * 0.55, P + 1.0, P + 1.9, -0.4, 0.04, b.wall, SP_F | SP_K | SP_E | SP_T);
    for (const d of [-3, -2, -1, 1, 2, 3]) { const t = m + d * k * 0.3; spSlab(s, F, t - 0.13, t + 0.13, up, P + (Math.abs(d) < 2 ? 1.9 : 1.0) + 0.15, 0.04, 0.24, b.trim, SP_F | SP_E | SP_T | SP_K); }
    for (const t of [W * 0.13, W * 0.87]) spRect(s, F, t - 0.5, t + 0.5, up + 0.5, P - 1.0, 0.02, shade(b.wall, 0.82));
  } else if (kind === 1) {
    // Bands running round to the sign.
    for (let i = 0; i < 4; i++) spSlab(s, F, 0.02, W - 0.02, up + 0.5 + i * 0.75, up + 0.72 + i * 0.75, 0, 0.12, i % 2 ? b.trim : acc, SP_F | SP_T | SP_B); spCornice(b, s, B, P - 0.16, "cope", b.trim);
    const n = 3; for (let i = 0; i < n; i++) { const c = W / 2 + (bs < m ? 1 : -1) * (i * 1.6 - 0.2); spWin(s, F, c, 1.0, up + 3.6 < P - 1.6 ? up + 3.6 : P - 1.3, 0.8, { gl: ["steel"], trim: b.trim }, i, 1); }
  } else {
    // A picture palace in the Spanish manner: a tall arch, tiled eaves and towers at its ends.
    spRect(s, F, m - 2.2, m + 2.2, up + 0.1, P - 1.2, 0.02, b.trim, spGl("arch", 2)); const e = spOut(b, 0.65); spQuad(s, F, [1.9, e, P - 0.4], [W - 1.9, e, P - 0.4], [W - 1.9, 0.02, P + 0.3], [1.9, 0.02, P + 0.3], 0xa8553a); spSlab(s, F, 1.9, W - 1.9, P - 0.02, P + 0.3, 0.015, e, shade(b.wall, 0.85), SP_K); spSlab(s, F, 1.9, W - 1.9, P - 0.55, P - 0.4, 0, e, 0x7d3f2c, SP_F | SP_B);
    for (const [p, q] of [[0.02, 1.95], [W - 1.95, W - 0.02]]) { spSlab(s, F, p, q, up, P + 1.3, -1.6, 0.1, b.wall, SP_F | SP_K | SP_E); spSlab(s, F, p, q, P + 1.3, P + 1.5, -1.6, 0.25, 0xa8553a); spRect(s, F, (p + q) / 2 - 0.4, (p + q) / 2 + 0.4, P - 0.9, P + 0.7, 0.12, b.trim, spGl("arch", 6)); }
  }
  // (A corner's side has only a band and shallow panels, as an auditorium has no windows.)
  B.sides.forEach((E, i) => { if (!B.st[i]) return; spRect(s, E, 0.02, E.L - 0.02, y1 - 0.3, y1 - 0.05, 0.05, b.trim); spEven(Math.round(E.L / 4.5), 0.5, E.L - 0.5).forEach((t) => spRect(s, E, t - 1.3, t + 1.3, up + 0.2, P - 1.0, 0.02, shade(b.wall, 0.86))); });
  spParapet(s, B, P, shade(b.wall, 0.85), b.trim);
  // The upright sign.
  if (kind !== 2 || h(6) < 0.5) { const yb = up + 0.2, yt = P + (kind === 0 ? 2.6 : kind === 1 ? 1.8 : -0.65), e = spOut(b, 1.1);   // (a palace's hangs between its arch and a tower, under the eaves)
    spSlab(s, F, bs - 0.2, bs + 0.2, yb, yt, 0.05, e, acc, SP_F | SP_T | SP_B | SP_E | SP_K); spSlab(s, F, bs - 0.215, bs + 0.215, yb + 0.35, yt - 0.35, 0.3, e - 0.14, hue, SP_E, SP_LIT); spSlab(s, F, bs - 0.12, bs + 0.12, yb + 0.2, yt - 0.2, 0.1, e + 0.015, hue, SP_F, SP_LIT); }
  spLater(b, s, B, rnd);
};

const spDecoshop: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, W = b.a1 - b.a0, kind = Math.floor(h(1) * 4), G = CURB_H + 3.85 + 0.4 * h(2), U = 3.1 + 0.3 * h(3), top = G + (f - 1) * U + 0.2, P = top + 0.7 + 0.5 * h(4), yT = spOver(b, G - 0.75), m = W / 2, re = spHas(b, "reface");
  const B = spBody(b, s, top, P, undefined), { F } = B, T0 = spTenant(b, 0, 1), T: SpTenant = { ...T0, kind: T0.kind === "panel" || T0.kind === "small" ? "tile" : T0.kind }, wc = shade(b.wall, 0.95), t2 = b.trim;
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  spParapet(s, B, P, shade(b.wall, 0.85), t2);
  spGround(b, s, B, yT, { T, pier: kind === 2 ? b.accent : h(5) < 0.4 ? shade(b.accent, 0.9) : b.wall, mat: "tile", ew: 0.6, cut: h(6) < 0.5, doorC: kind === 2 ? b.accent : b.wall });
  // A transom band of glass block over the shop, and the sign on a thin rounded canopy.
  const o = spOut(b, 0.8);
  if (kind === 1 || kind === 3) { const q = [0.05, 0.35, W - 0.35, W - 0.05]; for (const y of [G - 0.35]) { spSlab(s, F, q[1], q[2], y, y + 0.24, 0, o, t2, SP_F | SP_T | SP_B); for (const [a, z] of [[0, 1], [3, 2]]) { const f0 = spOn(F, q[a], o - 0.3, q[z], o, a ? 5 : -5, 5); spRect(s, f0, 0, f0.L, y, y + 0.24, 0, t2); const A = (Y: number): SpP3[] => [[Math.min(q[a], q[z]), a ? o : o - 0.3, Y], [Math.max(q[a], q[z]), a ? o - 0.3 : o, Y], [q[z], o - 0.3, Y]], [u, v, w] = A(y + 0.24), [k, l, m1] = A(y); spQuad(s, F, u, v, w, w, t2); spQuad(s, F, l, k, m1, m1, t2); spSlab(s, F, Math.min(q[a], q[z]), Math.max(q[a], q[z]), y, y + 0.24, 0, o - 0.3, t2, SP_T | SP_B | SP_E); } } spRect(s, F, W * 0.3, W * 0.7, G + 0.05, G + 0.5, 0.05, T.sign, SP_GLOW); }
  else spSign(s, B, yT + 0.08, G - 0.08, T, 2);
  const y0 = G + 0.6;
  if (re) spClad(b, s, B, G + 0.1, P + 0.1, f - 1, U);
  else {
    if (kind === 0) {
      // Fluted uprights at the middle, stepping up through the parapet.
      const k = Math.min(1.5, W * 0.17); spSlab(s, F, m - k * 1.7, m + k * 1.7, top, P + 0.55, -0.3, 0.03, wc, SP_F | SP_K | SP_E | SP_T); spSlab(s, F, m - k, m + k, G + 0.1, P + 1.15, -0.3, 0.1, wc, SP_F | SP_K | SP_E | SP_T);
      for (const d of [-0.66, 0, 0.66]) spSlab(s, F, m + d * k - 0.13, m + d * k + 0.13, G + 0.3, P + 1.35, 0.1, 0.24, d ? t2 : b.accent, SP_F | SP_E | SP_T | SP_K);
      for (const t of [0.25, W - 0.25]) spSlab(s, F, t - 0.22, t + 0.22, G, P + 0.25, -0.31, 0.1, t2, SP_F | SP_E | SP_T | SP_K);
    } else if (kind === 1) for (const y of [P - 0.3, P - 0.65, P - 1.0].slice(0, f > 1 ? 2 : 3)) spSlab(s, F, 0.02, W - 0.02, y, y + 0.14, 0, 0.1, y === P - 0.65 ? b.accent : t2, SP_F | SP_T | SP_B);   // speed lines
    else if (kind === 2) { for (const [p, q] of [[0.02, 0.6], [W - 0.6, W - 0.02]]) spRect(s, F, p, q, G, P, 0.02, b.accent, spSkin("tile", 0.6, P - G)); spRect(s, F, 0.02, W - 0.02, P - 0.42, P - 0.02, 0.03, b.accent, spSkin("tile", W, 0.4)); spSlab(s, F, 0.02, W - 0.02, P - 0.5, P - 0.42, 0, 0.08, t2, SP_F | SP_T); }   // glazed tile framing the front
    else { spShape(s, F, [[m - W * 0.3, P], [m - W * 0.3, P + 0.45], [m - W * 0.14, P + 0.45], [m - W * 0.14, P + 0.9], [m + W * 0.14, P + 0.9], [m + W * 0.14, P + 0.45], [m + W * 0.3, P + 0.45], [m + W * 0.3, P]], P, wc, t2); spRect(s, F, m - W * 0.1, m + W * 0.1, P - 0.5, P + 0.5, 0.03, b.accent); }
    for (let q = 0; q < f - 1; q++) {
      const E = F, y = y0 + 0.35 + q * U;
      if (kind === 1) { spRect(s, E, 0.8, E.L - 0.8, y - 0.1, y + 1.55, 0.02, t2); const n = Math.max(2, Math.round((E.L - 1.6) / 1.9)); spEven(n, 0.85, E.L - 0.85).forEach((t, i) => spRect(s, E, t - (E.L - 1.7) / n / 2 + 0.06, t + (E.L - 1.7) / n / 2 - 0.06, y, y + 1.45, 0.04, 0xffffff, spGl("steel", i, q + 1))); spSlab(s, E, 0.7, E.L - 0.7, y + 1.55, y + 1.7, 0, spOut(b, 0.35), t2, SP_F | SP_T | SP_B); }
      else { const ww = Math.min(1.6, W * 0.22, kind ? 9 : W * 0.36 - 1.2), l = kind === 0 ? [m - W * 0.32, m + W * 0.32] : spEven(Math.max(2, Math.round(E.L / 3)), 0.6, E.L - 0.6); l.forEach((t, i) => spHas(b, "bricked") && i === b.model % l.length ? spFilled(s, E, t, Math.min(1.4, ww), y, 1.6, b.wall, t2) : spWin(s, E, t, ww, y, 1.6, { gl: ["steel", "light"], trim: kind === 2 ? b.accent : t2, tw: 0.1, sill: t2 }, i, q + 1)); }
    }
  }
  if (!re) B.sides.forEach((E, i) => { if (B.st[i]) for (const [y, c] of [[P - 0.5, t2], [G - 0.05, kind === 2 ? b.accent : t2]]) spRect(s, E, 0.02, E.L - 0.02, y, y + 0.2, 0.05, c); });   // (its bands turn the corner)
  spSides(b, s, B, G + 0.15, f - 1, U, undefined, re ? 5.8 : 0.4);
  if (spHas(b, "awning")) { if (kind === 0 || kind === 2) spAwning(b, s, F, 0.65, W - 0.65, G + 0.1, b.accent, h(9) < 0.3); }   // (the others have their canopy)
  else if (b.shop && T.h(40) < 0.5 && kind !== 0) spBlade(b, s, F, T.h(41) < 0.5 ? 0.3 : W - 0.3, Math.min(G + 0.55, Math.max(G + 0.12, P - 1.05)), Math.max(G + 1.15, P + 0.05), 0.8, T.sign, T.mark);
  spLater(b, s, B, rnd);
};

const spGarageshop: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), W = b.a1 - b.a0, f = b.floors, kind = Math.floor(h(1) * 4), top = CURB_H + 4.5 + 0.6 * h(2) + (f - 1) * 3.5, rise = Math.min(2.6, W * 0.16), P = top + (kind === 0 ? 0.35 : 0.8), D = b.d;
  const B = spBody(b, s, top, P, undefined, kind > 1), { F } = B, door = spDoorAt(b, B, 0.95), dw2 = spHalf(b), oh = b.entry ? Math.min(Math.max(1.5, dw2 + 0.25) + 1.2 * h(3), Math.max(dw2 + 0.2, Math.max(door, W - door) - 4.3)) : 1.5 + 1.2 * h(3), wc = shade(b.wall, 0.93), t2 = b.trim, yG = CURB_H + 3.45;
  if (kind <= 1) { const A = spArc(0, W, top - 0.004, rise, 6); for (let i = 0; i < 6; i++) spQuad(s, F, [A[i][0], -0.28, A[i][1]], [A[i + 1][0], -0.28, A[i + 1][1]], [A[i + 1][0], -D, A[i + 1][1]], [A[i][0], -D, A[i][1]], shade(b.roof, 1 - Math.abs(i - 2.5) * 0.03)); spBackOf(s, F, A.map(([t, y]): [number, number] => [t, Math.max(top, y)]), -D, shade(b.wall, 0.9)); if (kind === 1) spBackOf(s, F, A.slice().reverse(), -0.29, shade(b.wall, 0.9)); }   // the bow trusses' roof, closed at the back and, where it rises over the low steps of the front, before it
  // Its roller doors go where the office and its door leave room.
  const offL = door - 0.95 < W - door - 0.95, o0 = offL ? 0 : Math.max(0, door - oh), o1 = offL ? Math.min(W, door + oh) : W, z0 = offL ? o1 : 0.35, z1 = offL ? W - 0.35 : o0, room = z1 - z0, n = room > 8.2 ? 2 : 1, dw = Math.min(3.9, (room - 0.5 * (n + 1)) / n), doors = spEven(n, z0, z1), ew = 0.35, ye = yG;
  const cells: [number, number][] = doors.map((t) => [t - dw / 2, t + dw / 2]);
  for (const [E, front] of spFronts(B)) spWall(s, E, 0, E.L, front ? ye : CURB_H, P, b.wall, b.mat);
  // The wall round the doors.
  const solid: [number, number][] = []; let at = z0; for (const [p, q] of cells) { solid.push([at, p]); at = q; } solid.push([at, z1]); if (offL) solid.push([W - 0.35, W]); else solid.push([0, 0.35]);
  for (const [p, q] of solid) if (q - p > 0.03) { spWall(s, F, p, q, CURB_H, ye, b.wall, b.mat); spJambs(s, F, p, q, ye, -0.6, wc); }
  const dc = spPick(h(4), [t2, b.accent, 0x8d9698, shade(b.accent, 1.25), 0xd9d2bf]), open = b.model % 3 === 0;
  cells.forEach(([p, q], i) => {
    if (open && i === n - 1) { spRect(s, F, p, q, CURB_H, ye, -SP_REC + 0.03, 0x2a2826); spRect(s, F, p + 0.3, q - 0.3, CURB_H + 1.6, CURB_H + 2.5, -SP_REC + 0.05, 0xffffff, spGl("steelB", 1)); spRibs(s, F, p, q, ye - 0.55, ye, -0.5, dc); spSlab(s, F, p + 0.5, q - 0.5, CURB_H, CURB_H + 0.9, -SP_REC, -0.62, 0xa8402c, SP_F | SP_T); }
    else { spRibs(s, F, p, q, CURB_H, ye, -0.55, dc); if (h(5) < 0.6) spRect(s, F, p + 0.25, q - 0.25, CURB_H + 1.55, CURB_H + 2.05, -0.53, 0xffffff, spGl("strip", i)); }
    spSlab(s, F, p, q, ye, ye + 0.02, -0.6, 0, shade(b.wall, 0.6), SP_B); spSlab(s, F, p - 0.15, q + 0.15, ye + 0.02, ye + 0.3, 0, 0.08, t2, SP_F | SP_T | SP_B);
  });
  // The office beside them.
  const T = spTenant(b, 0, b.year > 1945 ? 2 : 1), K: SpTenant = { ...T, nook: false, kind: b.shop ? (T.kind === "open" || T.kind === "shut" ? "tile" : T.kind) : "small" }, w0 = b.entry ? Math.min(ew, door - dw2) : ew, w1 = b.entry ? Math.min(ew, W - door - dw2) : ew, p0 = o0 + (offL ? w0 : 0), p1 = o1 - (offL ? 0 : w1);
  spRect(s, F, p0, p1, ye - 0.35, ye, 0, wc); if (offL) spWall(s, F, 0, w0, CURB_H, ye, b.wall, b.mat); else spWall(s, F, W - w1, W, CURB_H, ye, b.wall, b.mat);
  if (offL) spJambs(s, F, 0, w0, ye, -0.3, wc); else spJambs(s, F, W - w1, W, ye, -0.3, wc);
  if (b.entry) spEntry(b, s, F, ye - 0.35, wc, K.frame, shade(b.wall, 0.75)); else spDoor(s, F, door, ye - 0.45, K.frame, b.accent, "lobbyB");
  spShop(b, s, F, p0, door - dw2, ye - 0.35, K, 0, door); spShop(b, s, F, door + dw2, p1, ye - 0.35, K, 1, door);
  // Over it: a painted name along the wall, or a row of steel windows, and a second floor's windows.
  const yb = ye + 0.42; if (f > 1) { const N = Math.max(2, Math.round(W / 3.4)); for (const [E, front] of spFronts(B)) if (!front || !spHas(b, "reface")) spEven(front ? N : Math.round(E.L / 3.8), 0.3, E.L - 0.3).forEach((t, i) => spHas(b, "bricked") && (i + b.model) % 3 === 0 ? spFilled(s, E, t, 2, top - 2.7, 1.8, b.wall, t2) : spWin(s, E, t, Math.min(2.5, W / N - 0.7), top - 2.75, 1.85, { gl: ["steel", "steel", "steelB"], sill: t2 }, i, 1)); }
  else for (const [E, front] of spFronts(B)) if (!front) spEven(Math.round(E.L / 4), 0.3, E.L - 0.3).forEach((t, i) => spWin(s, E, t, 2.4, 1.6, 1.7, { gl: ["steel", "steelB"], sill: t2 }, i, 0));
  const sg = spHas(b, "reface") ? shade(b.accent, 1.1) : h(6) < 0.5 ? b.accent : t2, sy0 = yb, sy1 = yb + 0.7 + (kind < 2 && f === 1 ? 0.35 : 0);
  if (spHas(b, "reface")) { spWall(s, F, 0.03, W - 0.03, yb, Math.max(P, yb + 1.4) + 0.4, sg, "metal", 0.13); spSlab(s, F, 0.03, W - 0.03, yb, Math.max(P, yb + 1.4) + 0.4, -0.3, 0.13, shade(sg, 0.7), SP_B | SP_T | SP_E | SP_K); spFine(s, () => spRect(s, F, W * 0.2, W * 0.62, yb + 0.5, yb + 1.0, 0.15, 0xf0e8d0, SP_GLOW)); }
  else { spRect(s, F, W * 0.14, W * 0.86, sy0, Math.min(sy1, P - 0.1), 0.025, sg); spFine(s, () => spRect(s, F, W * 0.22, W * 0.78, sy0 + 0.2, Math.min(sy1, P - 0.1) - 0.18, 0.04, sg === t2 ? shade(b.accent, 0.9) : 0xeee4cb)); }
  if (kind <= 1) for (const [E, front] of spFronts(B)) if (!front || kind === 0) spSlab(s, E, 0.01, E.L - 0.01, top, P, -0.28, 0, wc, front ? SP_K : SP_K | SP_E | SP_T);   // (the backs of the walls that stand over the roof's edge)
  if (kind === 0) spShape(s, F, spArc(0.01, W - 0.01, P, rise, 6), P, wc, t2);
  else if (kind === 1) { const k = [0, 0.16, 0.33, 0.67, 0.84, 1].map((x) => x * W); spShape(s, F, [[k[0] + 0.01, P + 0.1], [k[1], P + 0.1], [k[1], P + rise * 0.55], [k[2], P + rise * 0.55], [k[2], P + rise], [k[3], P + rise], [k[3], P + rise * 0.55], [k[4], P + rise * 0.55], [k[4], P + 0.1], [k[5] - 0.01, P + 0.1]], P, wc, t2); spSlab(s, F, 0.01, W - 0.01, top, P, -0.28, 0, wc, SP_K); }
  else { spParapet(s, B, P, wc, t2); if (kind === 2 && !spHas(b, "reface")) {
    // (The end piers are slim enough to clear an upper floor's windows, and the middle one starts over them, or over the sign.)
    const k = f > 1 ? 0.22 : 0.33; for (const t of [k + 0.08, W * 0.5, W - k - 0.08]) { spSlab(s, F, t - k, t + k, t === W * 0.5 ? (f > 1 ? top - 0.65 : sy1 + 0.12) : yb, P + 0.45, -0.3, 0.16, shade(b.wall, 1.05), SP_F | SP_K | SP_E | SP_B); spSlab(s, F, t - k - 0.07, t + k + 0.07, P + 0.45, P + 0.62, -0.33, 0.22, t2); }
  } else { spCornice(b, s, B, P - 0.48, "corbel", wc); } }
  if (kind > 1) spLater(b, s, B, rnd);
  else if (h(7) < 0.7) { const e = -D * 0.5; spSlab(s, F, W * 0.4, W * 0.6, top + rise - 0.3, top + rise + 0.75, e - 3, e, 0x8f9698, SP_F | SP_T | SP_E | SP_K); }   // a lantern along the ridge
};

const spMarket: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), W = b.a1 - b.a0, kind = Math.floor(h(1) * 5), top = CURB_H + 4.5 + 0.7 * h(2), yT = spOver(b, CURB_H + 3.35), P = top + (kind === 1 ? 0.5 : 1.1), acc = b.accent, D = b.d;
  const B = spBody(b, s, top, P), { F } = B, door = spDoorAt(b, B, 1.2), dw = spHalf(b, 0.95), T = { ...spTenant(b, 0, 2), kind: "full" as SpKind, dress: 0, nook: false, frame: spPick(h(3), [0xb9bdc0, SP_DARK, b.trim]) };
  for (const [E, front] of spFronts(B)) spWall(s, E, 0, E.L, front ? yT : CURB_H, P, b.wall, b.mat);
  spParapet(s, B, P, shade(b.wall, 0.85), b.trim);
  // Glass across two thirds of the front, and a solid end in stone, tile or slatted boards.
  const left = h(4) < 0.5, solid = Math.min(W * (0.16 + 0.16 * h(5)), left ? door - dw - 0.65 : W - door - dw - 0.65), end0 = b.entry ? Math.min(0.5, door - dw) : 0.5, end1 = b.entry ? Math.max(W - 0.5, door + dw) : W - 0.5, g0 = left ? Math.max(end0, solid) : end0, g1 = left ? end1 : Math.min(end1, W - solid), ec = spPick(h(6), [shade(b.wall, 0.75), acc, 0x8a6f55, 0x9b8f7c]);
  for (const [p, q] of [[0, g0], [g1, W]]) { spWall(s, F, p, q, CURB_H, yT, ec, q - p > 1 ? spPick(h(7), ["stone", "tile", "brick"] as Material[]) : b.mat); spJambs(s, F, p, q, yT, -0.3, shade(ec, 0.8)); }
  const N = Math.max(2, Math.round((g1 - g0) / 5)); let at = g0;
  if (b.entry) spEntry(b, s, F, yT, T.frame, shade(T.frame, 0.9), shade(T.frame, 0.7)); else spDoor(s, F, door, yT - 0.1, T.frame, shade(T.frame, 0.9), "lobbyB", 0.95);
  const stops = [...spEven(N, g0, g1).slice(1).map((t) => t - (g1 - g0) / N / 2).filter((t) => Math.abs(t - door) > dw + 0.55).map((t) => [t - 0.14, t + 0.14]), [door - dw, door + dw], [g1, g1]].sort((p, q) => p[0] - q[0]);
  // (Posters across the foot of some panes, as a supermarket has.)
  stops.forEach(([p, q], i) => { spShop(b, s, F, at, p, yT, T, i, door, false); if (p - at > 2.5 && i % 2 === b.model % 2) spFine(s, () => spRect(s, F, at + 0.4, p - 0.4, CURB_H + 0.5, CURB_H + 1.25, -0.19, spPick(rnd(), [0xe8d9a8, acc, 0xf0ece0]))); if (q - p > 0.1 && q - p < 1) spSlab(s, F, p, q, CURB_H, yT, -0.3, 0, T.frame, SP_F | SP_E); at = q; });
  const o = spOut(b, 1.5), y = yT + 0.06, nm = (t0: number, t1: number, y0: number, y1: number, e: number, c: number) => spFine(s, () => spRect(s, F, t0, t1, y0, y1, e, c, SP_GLOW)), pale = 0xf4ecd6, x0 = left ? W * 0.45 : W * 0.12;
  if (kind === 0) { spSlab(s, F, 0.02, W - 0.02, y, y + 0.95, 0, o, acc); nm(x0, x0 + W * 0.4, y + 0.27, y + 0.7, o + 0.015, pale); }   // a deep fascia the length of the front
  else if (kind === 1) {
    // A barrel roof over the shop hall, its glazed end over the canopy.
    const r = Math.min(3.4, W * 0.15), A = spArc(0.6, W - 0.6, P, r, 7), I = spArc(1.6, W - 1.6, P + 0.1, r - 0.55, 7);
    spShape(s, F, A, P, b.wall, b.trim, 0.3, 0.3); spFine(s, () => { for (let i = 1; i < 6; i++) spQuad(s, F, [I[i][0], 0.03, P + 0.1], [I[i + 1][0], 0.03, P + 0.1], [I[i + 1][0], 0.03, I[i + 1][1]], [I[i][0], 0.03, I[i][1]], i % 2 ? 0x3c5468 : 0x46637a); });
    for (let i = 0; i < 7; i++) spQuad(s, F, [A[i][0], -0.3, A[i][1]], [A[i + 1][0], -0.3, A[i + 1][1]], [A[i + 1][0], -D * 0.85, A[i + 1][1]], [A[i][0], -D * 0.85, A[i][1]], b.roof);
    spSlab(s, F, 0.6, W - 0.6, top, P, -D * 0.85, -0.3, shade(b.wall, 0.9), SP_E); spBackOf(s, F, [[0.6, top], ...A, [W - 0.6, top]], -D * 0.85 + 0.01, shade(b.wall, 0.9));   // (the low walls it stands on, and its other end)
    spSlab(s, F, 0.02, W - 0.02, y, y + 0.4, 0, o, b.trim); nm(W * 0.32, W * 0.68, y + 0.65, y + 1.2, 0.04, acc);
  } else if (kind === 2) {
    // A folded canopy, up and down along the front.
    const n = Math.max(4, Math.round(W / 2.6)), p = (W - 0.04) / n; for (let i = 0; i < n; i++) { const a = 0.02 + p * i, z = a + p, k = a + p / 2, lo = y + 0.05, hi = y + 0.95; for (const [q0, q1, u0, u1] of [[a, k, lo, hi], [k, z, hi, lo]]) { spQuad(s, F, [q0, o, u0 + 0.16], [q1, o, u1 + 0.16], [q1, 0, u1 + 0.16], [q0, 0, u0 + 0.16], shade(b.trim, 0.95)); spQuad(s, F, [q0, 0, u0], [q1, 0, u1], [q1, o, u1], [q0, o, u0], shade(b.trim, 0.7)); spQuad(s, F, [q0, o + 0.01, u0], [q1, o + 0.01, u1], [q1, o + 0.01, u1 + 0.17], [q0, o + 0.01, u0 + 0.17], acc); } }
    nm(x0, x0 + W * 0.35, y + 1.25, Math.min(P - 0.15, y + 1.8), 0.04, acc);
  } else if (kind === 3) {
    // A steep skirt of roofing hung round the top of a plain box.
    const yb = y + 0.02, yt = P + 0.35, e = o; spQuad(s, F, [0.02, e, yb + 0.25], [W - 0.02, e, yb + 0.25], [W - 0.02, 0.0, yt], [0.02, 0.0, yt], shade(b.roof, 0.9), -1); spSlab(s, F, 0.02, W - 0.02, yb, yb + 0.25, 0, e, b.trim, SP_F | SP_B | SP_E); spSlab(s, F, 0.02, W - 0.02, P, yt, -0.5, 0, shade(b.roof, 0.7), SP_K | SP_T);
    for (const t of [0.02, W - 0.02]) { const q = (E: number, Y: number): [number, number, number] => { const [x, z] = F.P(t, E); return [x, Y, z]; }, [u, v] = F.P(0, 0), [w, zz] = F.P(t < 1 ? -1 : 1, 0); s.tri(...q(0, yb + 0.25), ...q(e, yb + 0.25), ...q(0, yt), shade(b.roof, 0.7), [w - u, 0, zz - v]); }
    const m = left ? W * 0.62 : W * 0.38; spSlab(s, F, m - W * 0.17, m + W * 0.17, yb + 0.4, yb + 1.45, 0, e + 0.05, acc, SP_F | SP_T | SP_E); nm(m - W * 0.13, m + W * 0.13, yb + 0.7, yb + 1.15, e + 0.07, pale);
  } else {
    // A name panel standing up out of a thin canopy.
    const m = left ? W * 0.3 : W * 0.7, k = Math.min(4, W * 0.18); spSlab(s, F, 0.02, W - 0.02, y, y + 0.28, 0, o, b.trim); spSlab(s, F, m - k, m + k, y + 0.28, P + 1.5, -0.35, 0.3, acc, SP_F | SP_T | SP_E | SP_K); nm(m - k * 0.75, m + k * 0.75, P - 0.05, P + 0.6, 0.32, pale); spFine(s, () => { for (let i = 0; i < 3; i++) spRect(s, F, m - k * 0.75, m + k * 0.2, y + 0.55 + i * 0.25, y + 0.65 + i * 0.25, 0.32, pale); });
  }
  if (spHas(b, "reface")) { const m = W * (left ? 0.7 : 0.3), k = W * 0.14; spSlab(s, F, m - k, m + k, P - 0.1, P + 1.2, -0.6, 0.1, 0xe5dcc8, SP_F | SP_T | SP_E | SP_K); spSlab(s, F, m - k - 0.15, m + k + 0.15, P + 1.2, P + 1.4, -0.7, 0.2, acc); }
  for (const [E, front] of spFronts(B)) if (!front) { spRect(s, E, 0.02, E.L - 0.02, y + 0.1, y + 0.75, 0.03, acc); spEven(3, 0, E.L * 0.6).forEach((t, i) => spWin(s, E, t, 2, 2.1, 0.9, { gl: ["blue"], trim: b.trim }, i, 0)); }
  if (spHas(b, "solar")) spLater(b, s, B, rnd); else for (let i = 0; i < 2; i++) { const t = W * (0.25 + 0.4 * i + 0.1 * rnd()), e = -D * (0.35 + 0.3 * rnd()); if (kind !== 1) spSlab(s, F, t - 1.1, t + 1.1, top, top + 1.4, e - 1.8, e, 0x9ea3a5, SP_F | SP_T | SP_E | SP_K); }
};

const spMidoffice: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, W = b.a1 - b.a0, kind = Math.floor(h(1) * 5), G = CURB_H + 3.25 + 0.35 * h(2), U = 3.05 + 0.35 * h(3), top = G + (f - 1) * U + 0.15, P = top + 0.45 + 0.3 * h(4), yT = spOver(b, G - 0.4), mat: Material = b.mat === "glass" ? "concrete" : b.mat;
  const B = spBody(b, s, top, P), { F } = B, door = spDoorAt(b, B, 1.2), cut = entryCut(b), gl = spPick(h(5), ["blue", "bronze", "teal", "blue"] as const), T: SpTenant = { ...spTenant(b, 0, 2), nook: false };
  if (T.kind === "open" || T.kind === "shut") T.kind = "full"; if (!b.shop) { T.kind = "full"; T.frame = SP_DARK; T.h = () => 0.55; }
  const fr = kind === 3 ? 0x5e666a : b.wall;
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, fr, mat);
  spParapet(s, B, P, shade(fr, 0.85), kind === 1 ? b.trim : shade(fr, 0.8));
  // The street level: a stone-faced block round the door, thin columns, and glass set well back between.
  const lc = spPick(h(6), [shade(b.accent, 0.9), 0x6c5a49, shade(b.wall, 0.7), 0x3d4a4c]), lw = b.entry ? Math.max(1.1, spHalf(b)) : 1.1, d0 = door - lw - 1.2 * h(7), d1 = door + lw + 1.2 * h(8), l0 = d0 < (B.st[0] ? 0.76 : 0.52) ? 0 : d0, l1 = d1 > W - (B.st[1] ? 0.76 : 0.52) ? W : d1, n = Math.max(2, Math.round(W / 4.2));
  const lm = spPick(h(9), ["stone", "tile", "brick"] as Material[]);
  if (cut) { const c0 = cut.a0 - b.a0, c1 = cut.a1 - b.a0; spWall(s, F, l0, c0, CURB_H, yT, lc, lm); spWall(s, F, c1, l1, CURB_H, yT, lc, lm); spWall(s, F, c0, c1, cut.y1, yT, lc, lm); } else spWall(s, F, l0, l1, CURB_H, yT, lc, lm);
  spJambs(s, F, l0, l1, yT, -SP_REC, shade(lc, 0.85));
  if (b.entry) drawEntry(s, b, { wood: SP_DARK, wall: shade(lc, 0.75) });
  else { spRect(s, F, door - 0.62, door + 0.62, CURB_H, CURB_H + 2.7, 0.012, SP_DARK); spRect(s, F, door - 0.52, door + 0.52, CURB_H + 0.15, CURB_H + 2.6, 0.025, 0xffffff, spGl("lobby", 2)); }
  spSlab(s, F, 0, W, yT, yT + 0.02, -SP_REC, 0, shade(b.trim, 0.75), SP_B);
  for (const [p, q, r] of [[B.st[0] ? 0.25 : 0.01, l0, 1], [l1, W - (B.st[1] ? 0.25 : 0.01), 2]]) if (q - p > 0.5) { const back = spOn(F, p, -0.5, q, -0.5); spShop(b, s, back, 0, q - p, yT, T, r, -99, false); }
  for (let i = 0; i <= n; i++) { const t = Math.min(W - 0.17, Math.max(0.17, W * i / n)); if (t < l0 - 0.2 || t > l1 + 0.2) spSlab(s, F, t - 0.16, t + 0.16, CURB_H, yT, -0.45, -0.02, b.trim, SP_F | SP_E); }
  B.sides.forEach((E, i) => { if (B.st[i]) spFlankGround(b, s, E, yT, T, fr, mat, E.L * 0.7); });
  if (b.shop) spFine(s, () => { const [p, q] = l0 > W - l1 ? [0.4, l0 - 0.3] : [l1 + 0.3, W - 0.4]; if (q - p > 2) { spRect(s, F, p, q, yT + 0.04, G + 0.1, 0.045, T.sign); spRect(s, F, p + (q - p) * 0.2, p + (q - p) * 0.75, yT + 0.17, G - 0.03, 0.06, T.mark, SP_GLOW); } });
  for (const [E, front] of spFronts(B)) {
    const L = E.L, N = Math.max(2, Math.round(L / 3.2)), y0 = G + 0.35;
    if (kind === 0) {
      // Bands of window between bands of wall, each window shaded by a thin ledge.
      for (let q = 0; q < f - 1; q++) { const y = y0 + 0.55 + q * U; spRect(s, E, front ? 0.35 : 0.5, L - 0.35, y - 0.06, y + 1.65, 0.02, SP_DARK); spRect(s, E, 0.4, L - 0.4, y, y + 1.6, 0.035, 0xffffff, { tile: spTile(FACADE.RIBBON, gl === "teal" ? 1 : 0), u: 0, ul: N, v: 1 + q + 0.46, vl: 0.2 }); if (front) spSlab(s, E, 0.2, L - 0.2, y + 1.66, y + 1.8, 0, 0.3, b.trim, SP_F | SP_T | SP_B); }
    } else if (kind === 1 && front) {
      // A screen of blocks hung in front of the glass, in a frame.
      const s0 = L * (h(10) < 0.5 ? 0.04 : 0.3), s1 = s0 + L * 0.66, y1 = P - 0.25, e = 0.34; spRect(s, E, 0.3, L - 0.3, y0 + 0.2, y1, 0.015, 0xffffff, { tile: spTile(FACADE.CURTAIN, 3), u: 0, ul: N, v: 0, vl: f - 1 });
      spSlab(s, E, s0, s1, y0, y1, 0.02, e, b.trim, SP_E | SP_T | SP_B);
      const nx = Math.min(12, Math.round((s1 - s0) / 0.75)), ny = Math.min(8, Math.round((y1 - y0) / 0.85)), pc = shade(b.trim, 0.97); for (let i = 0; i <= nx; i++) { const t = s0 + (s1 - s0) * i / nx; spRect(s, E, Math.max(s0, t - 0.13), Math.min(s1, t + 0.13), y0, y1, e, pc); } for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny; spRect(s, E, s0, s1, Math.max(y0, y - 0.13), Math.min(y1, y + 0.13), e + 0.012, pc); }
    } else if (kind === 2) {
      // A deep concrete frame, each window set back in its own box.
      const y1 = P - 0.3, e = front ? 0.3 : 0.12, bw = (L - 0.3) / N; for (let q = 0; q < f - 1; q++) spRect(s, E, 0.15, L - 0.15, y0 + q * U + 0.55, y0 + q * U + U - 0.45, 0.02, 0xffffff, { ...spGl(gl, 0, q + 1), ul: N });
      for (let i = 0; i <= N; i++) { const t = 0.15 + bw * i; spSlab(s, E, t - 0.13, t + 0.13, y0, y1, 0, e, b.trim, SP_F | SP_E); } for (let q = 0; q < f; q++) { const y = y0 + q * U; spSlab(s, E, 0.02, L - 0.02, y - 0.25, Math.min(y1 + 0.1, y + (q < f - 1 ? 0.5 : 0.25)), 0, e + 0.03, shade(b.trim, 0.96), SP_F | SP_T | SP_B); }
    } else if (kind === 3) {
      // A curtain wall with coloured panels under the glass.
      spRect(s, E, 0.12, L - 0.12, y0, P - 0.12, 0.02, 0xc4c9ca); const M = Math.round(L / 1.6), w = (L - 0.24) / M; for (let q = 0; q < f - 1; q++) { spRect(s, E, 0.2, L - 0.2, y0 + q * U + 0.08, y0 + q * U + 0.9, 0.035, b.accent); if (M <= 8) for (let i = 0; i < M; i++) spRect(s, E, 0.12 + w * i + 0.06, 0.12 + w * (i + 1) - 0.06, y0 + q * U + 1.0, y0 + (q + 1) * U - 0.05, 0.035, 0xffffff, spGl(gl, i, q + 1)); else spRect(s, E, 0.2, L - 0.2, y0 + q * U + 1.0, y0 + (q + 1) * U - 0.05, 0.035, 0xffffff, { tile: spTile(FACADE.RIBBON, 3), u: 0, ul: Math.round(M / 4), v: q + 1 + 0.45, vl: 0.18 }); }
      if (front) for (let i = 0; i <= M; i += M > 8 ? 2 : 1) { const t = 0.12 + w * i; spRect(s, E, Math.max(0.02, t - 0.05), Math.min(L - 0.02, t + 0.05), y0, P - 0.1, 0.07, 0xd6dadb); }
    } else {
      // Stucco with square sliding windows, and a panel of colour up the stair.
      const st = front ? door < L / 2 ? L * 0.22 : L * 0.78 : -9; if (front) { spRect(s, E, st - 0.8, st + 0.8, G, P + 0.02, 0.03, b.accent); spRect(s, E, st - 0.45, st + 0.45, y0 + 0.4, P - 0.7, 0.045, 0xffffff, spGl("steel", 7)); spSlab(s, E, 0.02, L - 0.02, P - 0.1, P + 0.08, -0.3, 0.35, b.trim); }
      for (let q = 0; q < f - 1; q++) spEven(N, 0.2, L - 0.2).forEach((t, i) => { if (Math.abs(t - st) > 1.9) spWin(s, E, t, 1.9, y0 + 0.75 + q * U, 1.3, { gl: ["slide", "slideB"], trim: b.trim, tw: 0.09 }, i, q + 1); });
    }
  }
  spSides(b, s, { ...B, st: [false, false] }, G + 0.15, f - 1, U, [FACADE.PUNCHED, 3, 26, 102]);
  if (spHas(b, "reface")) spRect(s, F, 0.02, W - 0.02, yT + 0.02, G + 0.3, 0.05, 0x5f4a3a, spSkin("wood", W, 1));
  spLater(b, s, B, rnd);
};

const spMixednew: SpDraw = (b, _g, s, rnd) => {
  const h = (k: number) => spH(b, k), f = b.floors, W = b.a1 - b.a0, kind = Math.floor(h(1) * 4), G = CURB_H + 4.3 + 0.5 * h(2), U = 2.95 + 0.15 * h(3), set = f > 4 || h(4) < 0.4 ? 1 : 0, n = f - 1 - set, top = G + n * U, P = top + (set ? 0.9 : 0.6), yT = spOver(b, G - 0.55);
  const B = spBody(b, s, top, P), { F } = B, door = spDoorAt(b, B, 1.2), T: SpTenant = { ...spTenant(b, 0, 2), nook: h(5) < 0.5 }, c2 = spPick(h(6), [b.accent, 0x4a4f54, 0x8a6547, 0xe8e4da, shade(b.wall, 0.62)]), m2: Material = c2 === 0x8a6547 ? "wood" : c2 === 0x4a4f54 ? "metal" : "stucco", gl = spPick(h(7), ["blue", "pane", "teal"] as const), fr = 0x34383c;
  if (T.kind === "open" || T.kind === "tile") T.kind = "full"; else if (T.kind === "solid") T.kind = "plate";
  for (const [E] of spFronts(B)) spWall(s, E, 0, E.L, yT, P, b.wall, b.mat);
  spParapet(s, B, P, shade(b.wall, 0.85), fr);
  const pc = spPick(h(8), [b.wall, 0x55585a, shade(c2, 0.9)]);
  spGround(b, s, B, yT, { T, pier: pc, mat: spPick(h(9), ["concrete", "brick", "tile"] as Material[]), piers: Array.from({ length: Math.max(0, Math.round(W / 5.2) - 1) }, (_, i, ) => W * (i + 1) / Math.round(W / 5.2)), pw: 0.5, ew: 0.5, doorC: c2, leaf: fr, tenant: (i) => i % 3 === 2 ? { ...spTenant(b, i, 2), kind: "full" } : T });
  // A thin steel canopy over the shops, and one bright name on it.
  spSlab(s, F, W * 0.06, W * 0.94, yT + 0.12, yT + 0.27, 0, spOut(b, 0.95), fr); spFine(s, () => { const c = door < W / 2 ? W * 0.68 : W * 0.3; spRect(s, F, c - W * 0.09, c + W * 0.09, yT + 0.31, yT + 0.5, spOut(b, 0.95) - 0.05, 0xf2ead6, SP_GLOW); });
  {
    const E = F, front = true, L = E.L, N = Math.max(2, Math.round(L / (L > 17 ? 4.1 : 3.5))), bw = L / N, o = spOut(b, 0.75), pane = (t: number, w: number, y: number, hh: number, i: number, q: number, e: number) => spRect(s, E, t - w / 2, t + w / 2, y, y + hh, e, 0xffffff, spGl(gl, i, q + 1));
    if (kind === 0) {
      // Boxes in a second material standing out from the wall, one or two of them, with balconies between.
      for (let i = 0; i < N; i++) {
        const t = bw * (i + 0.5), box = (i + (h(10) < 0.5 ? 0 : 1)) % 2 === 0, y0 = G + 0.15, y1 = top + (box ? 0.35 : 0);
        if (box) { spWall(s, E, t - bw * 0.46, t + bw * 0.46, y0, y1, c2, m2, o); if (front) spSlab(s, E, t - bw * 0.46, t + bw * 0.46, y0, y1, 0, o, shade(c2, 0.85), SP_T | SP_B | SP_E); }
        for (let q = 0; q < n; q++) { const y = G + q * U + 0.55; if (box) { pane(t - bw * 0.12, bw * 0.5, y + 0.15, 1.85, i, q, o + 0.03); pane(t + bw * 0.29, bw * 0.16, y + 0.15, 1.85, i, q, o + 0.03); } else { pane(t, bw * 0.55, y - 0.3, 2.2, i, q, 0.03); if (front) spBalcony(b, s, E, t - bw * 0.42, t + bw * 0.42, y - 0.42, fr); } }
      }
    } else if (kind === 1) {
      // A pale frame round loggias.
      spRect(s, E, 0.02, L - 0.02, G + 0.1, P - 0.1, 0.012, c2); const e = front ? Math.min(o, 0.5) : 0.1;
      for (let q = 0; q < n; q++) for (let i = 0; i < N; i++) pane(bw * (i + 0.5), bw * 0.72, G + q * U + 0.3, 2.3, i, q, 0.03);
      for (let i = 0; i <= N; i++) { const t = Math.min(L - 0.19, Math.max(0.19, bw * i)); spSlab(s, E, t - 0.17, t + 0.17, G + 0.1, P, 0, e, b.wall, SP_F | SP_E); } for (let q = 0; q <= n; q++) { const y = q === n ? P - 0.35 : G + q * U; spSlab(s, E, 0.02, L - 0.02, y, y + 0.32, 0, e + 0.015, shade(b.wall, 0.97), SP_F | SP_T | SP_B); if (front && q < n) spRect(s, E, 0.2, L - 0.2, y + 0.32, y + 1.0, e - 0.06, shade(0x8fa3a8, 0.85)); }
    } else if (kind === 2) {
      // Tall windows that shift from floor to floor, in brick or panel, with a corner of another colour.
      const k = front ? (h(11) < 0.5 ? 0 : 1) : 9, cw = bw * Math.max(1, Math.round(N * 0.32));   // (it ends between two bays)
      if (front) { spWall(s, E, k ? L - cw : 0.02, k ? L - 0.02 : cw, G + 0.1, P + 0.4, c2, m2, 0.1); spSlab(s, E, k ? L - cw : 0.02, k ? L - 0.02 : cw, G + 0.1, P + 0.4, -0.31, 0.1, shade(c2, 0.8), SP_B | SP_T | SP_E | SP_K); }
      for (let q = 0; q < n; q++) for (let i = 0; i < N; i++) { const t = bw * (i + 0.5) + ((q + i) % 2 ? 0.35 : -0.35) * Math.min(1, bw - 2.4), w = (q * 2 + i) % 3 ? 1.25 : 2, e = k === 0 && t < cw || k === 1 && t > L - cw ? 0.1 : 0; spRect(s, E, t - w / 2 - 0.09, t + w / 2 + 0.09, G + q * U + 0.42, G + q * U + 2.6, e + 0.02, fr); pane(t, w, G + q * U + 0.5, 2.0, i, q, e + 0.04); }
      if (front) for (let q = 0; q < n; q++) spBalcony(b, s, E, k ? Math.max(0.08, bw / 2 - 1.5) : L - bw / 2 - 1.5, k ? bw / 2 + 1.5 : Math.min(L - 0.08, L - bw / 2 + 1.5), G + q * U + 0.35, fr);
    } else {
      // Tall bays, glazed on the front, the modern cousin of the town's old ones.
      for (let i = 0; i < N; i++) { const t = bw * (i + 0.5), w = Math.min(2.7, bw * 0.72); if (front && i % 2 === (N > 3 ? 1 : 0)) { spWall(s, E, t - w / 2, t + w / 2, G + 0.25, top + 0.5, c2, m2, o); spSlab(s, E, t - w / 2, t + w / 2, G + 0.25, top + 0.5, -0.02, o, shade(c2, 0.82), SP_T | SP_B | SP_E); for (let q = 0; q < n; q++) { pane(t, w - 0.5, G + q * U + 0.75, 2.0, i, q, o + 0.03); } } else for (let q = 0; q < n; q++) { pane(t - 0.62, 1.05, G + q * U + 0.7, 1.75, i, q, 0.03); pane(t + 0.62, 1.05, G + q * U + 0.7, 1.75, i, q, 0.03); } }
      spSlab(s, E, 0.02, L - 0.02, G - 0.02, G + 0.14, 0, 0.12, fr, SP_F | SP_T | SP_B);
    }
  }
  spSides(b, s, B, G + 0.1, n, U, kind === 1 ? [FACADE.OFFICE, 0, 6, 122] : [FACADE.PUNCHED, 3, 26, 102], 2.3, kind === 1 ? 3.6 : 4);   // (past the panel at the corner)
  B.sides.forEach((E, i) => { if (B.st[i]) { spWall(s, E, 0.02, 2.2, G + 0.1, P + 0.3, c2, m2, 0.06); spSlab(s, E, 0.02, 2.2, G + 0.1, P + 0.3, -0.02, 0.06, shade(c2, 0.8), SP_T | SP_E | SP_K); } });
  if (set) {
    const o = 1.8, H = 2.9, r = frontRect(b.side, b.a0 + (B.st[0] ? o : 0.05), b.a1 - (B.st[1] ? o : 0.05), b.n0 + o, b.n0 + b.d - 0.1), c = c2 === b.accent ? 0x63686b : c2; facadeBox(s, r.x0, r.z0, r.x1, r.z1, top, [{ tile: -1, floors: 1, floorH: H }], c);
    spEven(Math.max(2, Math.round(W / 3.4)), o * (B.st[0] ? 1 : 0.2), W - o * (B.st[1] ? 1 : 0.2)).forEach((t, i) => spRect(s, F, t - 1.15, t + 1.15, top + 0.25, top + 2.5, -o + 0.03, 0xffffff, spGl("slide", i, 9))); spSlab(s, F, B.st[0] ? 1 : 0.05, B.st[1] ? W - 1 : W - 0.05, top + H, top + H + 0.2, -b.d + 0.1, -o + 0.7, fr, SP_F | SP_T | SP_B | SP_E | SP_K);
    if (!spHas(b, "solar")) return; B.top = top + H + 0.2;
  }
  spLater(b, s, B, rnd);
};
// A balcony: a slab and a rail of bars or glass.
function spBalcony(b: Building, s: Batch, F: SpFace, t0: number, t1: number, y: number, c: number) {
  const o = spOut(b, 1.1), rail = b.model % 2 ? c : 0x8ea4ac; spSlab(s, F, t0, t1, y, y + 0.15, 0, o, shade(b.wall, 0.8), SP_F | SP_T | SP_B); spSlab(s, F, t0, t1, y, y + 1.05, 0.02, o - 0.03, rail, SP_F | SP_E);
  spSlab(s, F, t0, t0 + 0.03, y + 0.15, y + 1.05, 0.02, o - 0.05, rail, SP_R); spSlab(s, F, t1 - 0.03, t1, y + 0.15, y + 1.05, 0.02, o - 0.05, rail, SP_L);   // (the inner sides of its ends)
}

export const SHOP_TYPES: Record<string, BuildingType> = {
  falsefront: { draw: spFalsefront, years: [1870, 1905], width: [5, 8], depth: [9, 18], floors: [1, 3], mats: ["wood", "wood", "shingle"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [3, 5, 0, 0.8], w: 5 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [3, 5, 1, 0.8], w: 2 }, { e: [3, 2, 0, 0.8], w: 2 }, { e: [1, 2], w: 3 }, { e: [1, 0], w: 2 }, { e: [1, 5], w: 1 }],
    done: ["reface", "awning", "bricked", "solar"] },
  brickshop: { draw: spBrickshop, years: [1890, 1926], width: [6, 14], depth: [12, 22], floors: [2, 3], mats: ["brick", "brick", "stone"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [3, 5, 0, 0.8], w: 4 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [3, 4, 0, 1.2], w: 2 }, { e: [3, 5, 1, 0.8], w: 1 }, { e: [1, 2], w: 4 }, { e: [3, 2, 0, 0.8], w: 2 }, { e: [1, 1], w: 1 }],
    done: ["storey", "reface", "awning", "bricked", "solar", "deck"] },
  taxpayer: { draw: spTaxpayer, years: [1912, 1942], width: [10, 24], depth: [10, 18], floors: [1, 1], mats: ["stucco", "brick", "tile"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [3, 4, 0, 0.8], w: 4 }, { e: [3, 1, 0, 0.8], w: 3 }, { e: [1, 1], w: 3 }, { e: [1, 2], w: 2 }, { e: [3, 4, 0, 1.2], w: 2 }, { e: [1, 4], w: 1 }],
    done: ["storey", "reface", "awning", "solar"] },
  bank: { draw: spBank, years: [1905, 1930], width: [9, 16], depth: [13, 22], floors: [1, 2], mats: ["stone", "concrete"], shop: "never", corner: "may", mid: true, 
    entries: [{ e: [3, 5, 0, 0.8], w: 3 }, { e: [3, 5, 1, 0.8], w: 3 }, { e: [3, 5, 2, 1.0], w: 2 }, { e: [1, 5], w: 3 }, { e: [3, 4, 1, 0.8], w: 1 }],
    done: ["solar"] },
  cinema: { draw: spCinema, years: [1922, 1950], width: [11, 18], depth: [18, 30], floors: [2, 3], mats: ["stucco", "concrete"], shop: "may", corner: "may", mid: true, 
    entries: [{ e: [3, 4, 0, 1.2], w: 4 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [1, 4], w: 3 }, { e: [3, 5, 0, 0.8], w: 1 }],
    done: ["solar"] },
  decoshop: { draw: spDecoshop, years: [1926, 1949], width: [6, 14], depth: [10, 20], floors: [1, 2], mats: ["stucco", "tile", "concrete"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [3, 4, 0, 0.8], w: 4 }, { e: [3, 1, 0, 0.8], w: 3 }, { e: [1, 1], w: 3 }, { e: [1, 4], w: 2 }, { e: [3, 4, 0, 1.2], w: 2 }, { e: [1, 2], w: 1 }],
    done: ["storey", "reface", "awning", "bricked", "solar", "deck"] },
  garageshop: { draw: spGarageshop, years: [1919, 1960], width: [9, 18], depth: [14, 26], floors: [1, 2], mats: ["brick", "stucco", "concrete"], shop: "may", corner: "may", 
    entries: [{ e: [1, 0], w: 4 }, { e: [1, 2], w: 3 }, { e: [1, 1], w: 2 }, { e: [1, 6], w: 2 }, { e: [3, 0, 0, 0.8], w: 1 }],
    done: ["reface", "bricked"] },
  market: { draw: spMarket, years: [1950, 1988], width: [14, 30], depth: [16, 28], floors: [1, 1], mats: ["stucco", "brick", "concrete"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [1, 4], w: 5 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [3, 4, 0, 1.2], w: 2 }, { e: [1, 1], w: 1 }],
    done: ["reface", "solar"] },
  midoffice: { draw: spMidoffice, years: [1955, 1982], width: [8, 20], depth: [12, 22], floors: [2, 4], mats: ["stucco", "concrete", "glass", "brick"], shop: "may", corner: "may", mid: true, 
    entries: [{ e: [1, 4], w: 3 }, { e: [1, 1], w: 3 }, { e: [3, 1, 0, 0.8], w: 2 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [3, 4, 0, 1.2], w: 1 }],
    done: ["solar", "deck"] },
  mixednew: { draw: spMixednew, years: [1994, 2024], width: [10, 26], depth: [14, 24], floors: [4, 5], mats: ["stucco", "brick", "metal", "concrete"], shop: "always", corner: "may", mid: true, 
    entries: [{ e: [1, 4], w: 4 }, { e: [1, 1], w: 3 }, { e: [3, 4, 0, 0.8], w: 3 }, { e: [3, 1, 0, 0.8], w: 2 }, { e: [3, 4, 0, 1.2], w: 1 }],
    done: ["solar", "deck"] },
};
