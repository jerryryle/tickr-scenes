// What the common style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/common/.
import type { FacadeBand } from "../facade.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry, EntryInk } from "../streetdoors.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, FACADE_KINDS } from "../facadetiles.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { sbVar } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER } from "../streetdoors.ts";
import { kitFineIn } from "./kit.ts";

export type ShP3 = [number, number, number];
export interface ShFace { pt: (t: number, o: number) => [number, number]; len: number; back: boolean; out: ShP3 }
function shFaceOf(pt: ShFace["pt"], len: number): ShFace {
  const [x0, z0] = pt(0, 0), [x1, z1] = pt(1, 0), [ox, oz] = pt(0, 1);
  // (Batch.wall faces (-dz, dx) of its run: `back` says that a run along +t would face inwards.)
  return { pt, len, back: -(z1 - z0) * (ox - x0) + (x1 - x0) * (oz - z0) < 0, out: [ox - x0, 0, oz - z0] };
}
export const shFront = (b: Building) => shFaceOf((t, o) => frontPt(b.side, b.a0 + t, b.n0 - o), b.a1 - b.a0);
export const shFlank = (b: Building, i: number) => shFaceOf((t, o) => frontPt(b.side, i ? b.a1 + o : b.a0 - o, b.n0 + t), b.d);
// The face along a line on face F from (ta, oa) to (tb, ob), its own t = 0 at the first: a bay's front or cheek.
export function shSeg(F: ShFace, ta: number, oa: number, tb: number, ob: number): ShFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L;
  return shFaceOf((t, o) => F.pt(ta + ct * t - co * o, oa + co * t + ct * o), L);
}
export interface ShKit {
  b: Building; g: Batch; s: Batch; rnd: Rand; F: ShFace; w: number; door: number;   // `door`: the front door's middle on the front face
  y: number[]; top: number;                 // each storey's floor (the ground floor's is up its entrance's steps), then the top of the walls
  E: Entry | null; k0: number; k1: number;  // its entrance (streetdoors.ts), if it has one of its own, and the stretch of the front that takes
  C: { t0: number; t1: number; y1: number; d: number } | null;   // the opening of a recessed entrance
  W: number; T: number; S: number;          // the wall's, the trim's and the blank sides' colours
  m: (salt: number, n: number) => number;   // the model's choice of n
  p: (salt: number, odds: number) => boolean;
  room: number; win: number;                // tells this house's lit rooms from its neighbours', and counts its windows
  drives: [number, number][];               // the stretches before its garage doors, which the front garden keeps open
  plain: boolean;                           // its front was redone: aluminium windows and no ornament
  sides: number[];                          // its flanks on a street
}
export const shHas = (K: ShKit, what: string) => K.b.done.includes(what);
// How far a piece whose underside is `y` above the kerb may stand out from the front.
export const shOut = (K: ShKit, want: number, y: number) => Math.min(want, y >= CURB_H + 3.6 ? K.b.n0 + 0.88 : Math.max(0, K.b.n0 - 0.07));

// ---- the pieces ------------------------------------------------------------------------------
export function shPl(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, tile = -1, u0 = 0, uL = 0, v0 = 0, vL = 0) {
  const [p, q] = F.back ? [F.pt(t1, o), F.pt(t0, o)] : [F.pt(t0, o), F.pt(t1, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, tile, u0, uL, v0, vL);
}
export const shAt = (F: ShFace, t: number, o: number, y: number): ShP3 => { const [x, z] = F.pt(t, o); return [x, y, z]; };
export function shQuad(s: Batch, a: ShP3, b: ShP3, c: ShP3, d: ShP3, col: number, face: ShP3 = [0, 1, 0]) {
  s.tri(...a, ...b, ...c, col, face); s.tri(...a, ...c, ...d, col, face);
}
// A plain back at o, for what shows from behind: it looks the other way than shPl's.
export function shRear(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) {
  const [p, q] = F.back ? [F.pt(t0, o), F.pt(t1, o)] : [F.pt(t1, o), F.pt(t0, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, -1, 0, 0, 0, 0);
}
// A box against face F, from o0 to o1 out of it, without its back. One that stands free goes without its foot instead, and one behind
// a wall's surface without its front.
export function shBox(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, open: "back" | "foot" | "front" = "back") {
  const [ax, az] = F.pt(t0, o0), [bx, bz] = F.pt(t1, o1), [ox, , oz] = F.out;
  const back = Math.abs(ox) > Math.abs(oz) ? (ox > 0 ? 1 : 0) : oz > 0 ? 5 : 4;
  s.boxOpen(open === "foot" ? 3 : open === "front" ? back ^ 1 : back, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, Math.abs(bx - ax), y1 - y0, Math.abs(bz - az), c);
}
// A level polygon over face F.
export function shFlat(s: Batch, F: ShFace, pts: readonly (readonly [number, number])[], y: number, c: number, face: ShP3 = [0, 1, 0]) {
  const P = pts.map(([t, o]) => shAt(F, t, o, y));
  for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, face);
}
// A wall's surface: a strip of a tile of its material with no window in it, repeated only where it can be.
// (Its boards and courses are counted up from `yb`.)
export function shSkin(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material, yb = y0) {
  const L = (t1 - t0) / 3.4, H = (y1 - y0) / 3.4, V = (y0 - yb) / 3.4, v = (k: number, n: number) => k + FACADE_KINDS * n;
  if (mat === "wood") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 0), 0.02, 0.26, V, H);
  else if (mat === "shingle") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 3), 0.02, 0.13, V, H);
  else if (mat === "brick") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 0), 0, L, V, H);
  else if (mat === "metal") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.INDUSTRIAL, 0), 0, L, 0.05, 0.6);
  else shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.BLANK, mat === "concrete" ? 1 : 0), 0, L, V, H);
}
// A stretch of the front wall, drawn round the opening of a recessed entrance.
export function shRound(C: ShKit["C"], t0: number, t1: number, y0: number, y1: number, draw: (t0: number, t1: number, y0: number) => void) {
  if (!C) { draw(t0, t1, y0); return; }
  draw(t0, C.t0, y0); draw(C.t1, t1, y0);
  if (y1 > C.y1) draw(C.t0, C.t1, C.y1);
}
// Glass, as crops of the tiles' window panes: [tile, x, y, w, h] in the tile's pixels, y from its top. Which of a
// kind's crops a window shows is its tenant's (blinds, curtains).
type ShCrop = readonly [number, number, number, number, number];
const SH_V = FACADE_KINDS;
const SH_GLASS: Record<string, readonly ShCrop[]> = {
  sash: [[FACADE.SIDING, 46, 28, 36, 52], [FACADE.BRICK, 42, 30, 44, 62], [FACADE.VICT_SASH, 44, 24, 40, 74], [FACADE.VICT_SASH + SH_V, 44, 24, 40, 74]],
  lite: [[FACADE.RESIDENTIAL, 44, 24, 40, 60], [FACADE.RESIDENTIAL + SH_V, 44, 24, 40, 60], [FACADE.RESIDENTIAL + 2 * SH_V, 44, 24, 40, 60]],
  pane: [[FACADE.APARTMENT, 70, 22, 38, 48], [FACADE.APARTMENT + 2 * SH_V, 70, 22, 38, 48], [FACADE.SIDING + 2 * SH_V, 48, 22, 32, 66]],
  slide: [[FACADE.SIDING + SH_V, 36, 26, 56, 52], [FACADE.PUNCHED + 3 * SH_V, 36, 24, 56, 64], [FACADE.BRICK + 3 * SH_V, 42, 26, 44, 66]],
};
export type ShGlass = "sash" | "lite" | "pane" | "slide";
export function shGlass(K: ShKit, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, kind: ShGlass) {
  const C = SH_GLASS[kind], [tile, x, y, w, h] = C[Math.floor(K.rnd() * C.length)], u = x / 128, uL = w / 128;
  shPl(K.s, F, t0, t1, y0, y1, o, 0xffffff, tile, K.room + K.win++ + u, uL, Math.floor(y0 / 2.5) + (128 - y - h) / 128, h / 128);
}
export interface ShWin { kind?: ShGlass; frame?: number; c?: number; hood?: 0 | 1 | 2; keep?: boolean }
// A window with its middle at t, w by h of glass over its sill at y, in a frame that is a flat border of trim. Its hood is
// none, a moulding (1) or a pediment (2).
export function shWin(K: ShKit, F: ShFace, t: number, y: number, w: number, h: number, q: ShWin = {}) {
  const f = K.plain ? 0.07 : q.frame ?? 0.14, kind = K.plain && q.kind !== "pane" ? "slide" : q.kind ?? "sash", c = K.plain ? 0xc4c6c4 : q.c ?? K.T;
  if (shHas(K, "bricked") && !q.keep && hash2(K.b.model, K.win, 77, 5) < 0.3) { K.win++; shPl(K.s, F, t - w / 2, t + w / 2, y, y + h, 0.02, shade(K.W, 0.8)); return; }
  shPl(K.s, F, t - w / 2 - f, t + w / 2 + f, y - f * 1.3, y + h + f, 0.02, c);
  shGlass(K, F, t - w / 2, t + w / 2, y, y + h, 0.035, kind);
  if (!q.hood || K.plain) return;
  const y1 = y + h + f, e = w / 2 + f + 0.08, d = F === K.F ? shOut(K, 0.2, y1) : 0.2;
  if (q.hood === 1) shBox(K.s, F, t - e, t + e, y1, y1 + 0.2, 0, d, c);
  else {
    const P = [shAt(F, t - e, d, y1 + 0.06), shAt(F, t + e, d, y1 + 0.06), shAt(F, t, d, y1 + 0.5)];
    K.s.tri(...P[0], ...P[1], ...P[2], c, F.out);
    shQuad(K.s, P[0], P[2], shAt(F, t, 0, y1 + 0.5), shAt(F, t - e, 0, y1 + 0.06), c); shQuad(K.s, P[1], P[2], shAt(F, t, 0, y1 + 0.5), shAt(F, t + e, 0, y1 + 0.06), c);
  }
}
// n windows spread evenly over t0..t1.
export function shRow(K: ShKit, F: ShFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: ShWin = {}) {
  for (let i = 0; i < n; i++) shWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, w, h, q);
}
// How far the wall beside the front door is free, on its left and its right: `off` from its middle, or clear of its entrance.
export const shL = (K: ShKit, off: number) => (K.E ? Math.min(K.door - off, K.k0 - 0.15) : K.door - off);
export const shR = (K: ShKit, off: number) => (K.E ? Math.max(K.door + off, K.k1 + 0.15) : K.door + off);
// The front door, at the wall: its leaf, a light over it, and its frame of trim, `wide` for a pair. A house with an entrance of
// its own has that in its place, in `ink`.
export function shDoor(K: ShKit, q: { t?: number; h?: number; light?: number; w?: number; c?: number; arch?: number; dark?: boolean; ink?: EntryInk } = {}) {
  if (K.E && q.t === undefined) { drawEntry(K.s, K.b, { wood: K.plain ? 0xc4c6c4 : q.dark ? shade(K.T, 0.5) : K.T, ...q.ink }); return; }
  const { s, F } = K, t = q.t ?? K.door, w = q.w ?? 1.05, h = q.h ?? 2.2, l = q.light ?? 0.45, f = K.plain ? 0.08 : 0.16, y = CURB_H, c = q.c ?? K.b.accent;
  if (q.arch !== undefined) shPl(s, F, t - w / 2 - 0.45, t + w / 2 + 0.45, y, y + h + l + 0.5, 0.012, q.arch);
  shPl(s, F, t - w / 2 - f, t + w / 2 + f, y, y + h + l + f + (l ? 0.06 : 0), 0.022, K.plain ? 0xc4c6c4 : q.dark ? shade(K.T, 0.5) : K.T);
  shPl(s, F, t - w / 2, t + w / 2, y, y + h, 0.034, c);
  if (l) shGlass(K, F, t - w / 2, t + w / 2, y + h + 0.07, y + h + l + 0.06, 0.034, "pane");
  const m = s.mark();
  shGlass(K, F, t - w * 0.26, t + w * 0.26, y + h * 0.52, y + h * 0.88, 0.046, "pane");
  s.fineFrom(m);
}

// ---- the kit --------------------------------------------------------------------------------------
// It starts a house: works out its storeys (`hs`, each one's height), and draws its solid body and its walls' surface.
// `tone` is how near the wall's colour its trim is painted (0 the trim's own, 1 the wall's).
export function shStart(b: Building, g: Batch, s: Batch, rnd: Rand, hs: number[], q: { tone?: number; mat?: Material; tile?: number; low?: number; upto?: number; o?: number; course?: boolean } = {}): ShKit {
  const F = shFront(b), y = [CURB_H], h01 = (k: number) => hash2(b.model, k, 0x5e11, 9);
  hs = hs.map((h) => h * (0.95 + 0.1 * h01(91)));   // (no two builders' storeys are of one height)
  // (Its entrance's steps lift the ground floor, which is high enough for the entrance whatever its storeys are.)
  const E = entryOf(b), rise = E ? E.steps * SE_RISER : 0, cut = entryCut(b);
  if (E) hs[0] = Math.max(hs[0] + rise, E.top + (E.kind === ENTRY.porch ? 0.87 : 0.67) - CURB_H);
  for (const h of hs) y.push(y[y.length - 1] + h);
  const top = y[y.length - 1], plain = b.done.includes("reface"), W = b.wall, mat = plain ? "stucco" as const : q.mat ?? b.mat;
  const S = [shade(W, 0.86), lerpColor(W, 0xa39e94, 0.6), lerpColor(W, 0x8b857c, 0.45)][Math.floor(h01(90) * 3)];
  const K: ShKit = { b, g, s, rnd, F, w: b.a1 - b.a0, door: b.door - b.a0, y, top, W, E, k0: E ? E.keep[0] - b.a0 : 0, k1: E ? E.keep[1] - b.a0 : 0,
    C: cut && { t0: cut.a0 - b.a0, t1: cut.a1 - b.a0, y1: cut.y1, d: cut.d }, T: lerpColor(b.trim, W, q.tone ?? 0), S, m: (k, n) => Math.floor(h01(k) * n), p: (k, o) => h01(k) < o,
    room: Math.floor(rnd() * 90), win: 0, drives: [], plain, sides: ([0, 1] as const).filter((i) => b.flank[i] === "street") };
  // (The body stands 3 cm behind the faces that carry a surface of their own.)
  const a0 = b.a0 + (b.flank[0] === "street" ? 0.03 : 0), a1 = b.a1 - (b.flank[1] === "street" ? 0.03 : 0), nb = cut ? b.n0 + cut.d + 0.02 : b.n0 + 0.03, r = frontRect(b.side, a0, a1, nb, b.n0 + b.d);
  // (Its back, and a side on a gap, show the stock tiles' windows. facadeBox's sides are +z, +x, -z, -x.)
  const N = [[0, 1], [1, 0], [0, -1], [-1, 0]], sideOf = (f: ShFace) => N.findIndex(([x, z]) => x * f.out[0] + z * f.out[2] > 0.5), tile = q.tile ?? (b.mat === "wood" || b.mat === "shingle" ? FACADE.SIDING : FACADE.PUNCHED);
  const tiles = [tile, tile, tile, tile]; tiles[FACE_OF[b.side]] = -1;
  for (const i of [0, 1] as const) if (b.flank[i] !== "gap") tiles[sideOf(shFlank(b, i))] = -1;
  const bands: FacadeBand[] = hs[0] === hs[hs.length - 1] ? [{ tile: tiles, floors: hs.length, floorH: hs[0] }] : [{ tile: tiles, floors: 1, floorH: hs[0] }, { tile: tiles, floors: hs.length - 1, floorH: (top - y[1]) / (hs.length - 1) }];
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, bands, S);
  // (A recessed entrance leaves the body behind it, and a part on each side of it.)
  if (cut) for (const [p, e] of [[a0, cut.a0], [cut.a1, a1]]) { const f = frontRect(b.side, p, e, b.n0 + 0.03, nb); facadeBox(s, f.x0, f.z0, f.x1, f.z1, CURB_H, [{ tile: -1, floors: 1, floorH: top - CURB_H }], S); }
  shRound(K.C, 0, K.w, CURB_H, top, (t0, t1, yy) => shSkin(s, F, t0, t1, yy, top, 0, W, mat, CURB_H));
  for (const i of K.sides) shSkin(s, shFlank(b, i), 0, b.d, y[0], top, 0, W, mat);
  // (The 3 cm between a surface and the body show from behind: past the front beside a gap or a lower neighbour, and at a flank's far end.)
  for (const i of [0, 1] as const) if (b.flank[i] === "street") shRear(s, F, i ? K.w - 0.03 : 0, i ? K.w : 0.03, CURB_H, top, -b.d, S); else { const G = shFlank(b, i); shPl(s, G, 0, 0.03, CURB_H, top, 0, S); }
  y[0] += rise;
  if (rise > 0.3 && q.course !== false) {   // (the base under a raised ground floor)
    const c = lerpColor(shade(W, 0.8), 0x8d857a, 0.4), y1 = y[0] - 0.05;
    for (const [t0, t1] of [[0, K.k0], [K.k1, K.w]]) shPl(s, F, t0, t1, CURB_H, y1, 0.02, c);
    for (const i of K.sides) shPl(s, shFlank(b, i), 0, b.d, CURB_H, y1, 0.02, c);
  }
  return K;
}
export const shStoreys = (n: number, ground: number, up: number) => Array.from({ length: n }, (_, i) => (i ? up : ground));
export const SP_REC = 0.9;   // how far the core stands behind a street front: the deepest doorway of its own

// ---- faces ------------------------------------------------------------------------------------
type SpPt = [number, number];
export interface SpFace { L: number; P: (t: number, e: number) => SpPt; flip: boolean }
// The face from world point p to q, looking towards `out`.
function spFaceBetween(p: SpPt, q: SpPt, out: SpPt): SpFace {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
  const flip = -dz * (out[0] - p[0]) + dx * (out[1] - p[1]) < 0, k = flip ? -1 : 1, nx = -dz * k, nz = dx * k;
  return { L, flip, P: (t, e) => [p[0] + dx * t + nx * e, p[1] + dz * t + nz * e] };
}
export const spFace = (side: number, a0: number, n0: number, a1: number, n1: number, oa: number, on: number) =>
  spFaceBetween(frontPt(side, a0, n0), frontPt(side, a1, n1), frontPt(side, a0 + oa, n0 + on));
// The face on F's frame from (t0, e0) to (t1, e1), looking away from F's wall.
export const spOn = (F: SpFace, t0: number, e0: number, t1: number, e1: number, ot = 0, oe = 5) => spFaceBetween(F.P(t0, e0), F.P(t1, e1), F.P((t0 + t1) / 2 + ot, (e0 + e1) / 2 + oe));
// A piece of the facade atlas: its tile, and where in it u and v start and how far they run.
interface SpTex { tile: number; u: number; ul: number; v: number; vl: number }
export const spPlain = (tile = -1): SpTex => ({ tile, u: 0, ul: 0, v: 0, vl: 0 });
export const SP_NONE = spPlain();
export function spRect(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number, x: SpTex = SP_NONE) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const p = F.P(F.flip ? t1 : t0, e), q = F.P(F.flip ? t0 : t1, e);
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, x.tile, x.u, x.ul, x.v, x.vl);
}
// A flat quad through four [t, e, y] points, in order anticlockwise as seen from in front with t to the right.
export type SpP3 = readonly [number, number, number];
export function spQuad(s: Batch, F: SpFace, a: SpP3, b: SpP3, c: SpP3, d: SpP3, col: number, tile = -1) {
  const w = (p: SpP3) => { const [x, z] = F.P(p[0], p[1]); return [x, p[2], z]; };
  // (Batch.quad takes its normal at its first corner, so a triangle, two of whose corners meet, starts at another.)
  const q = F.flip ? [w(b), w(a), w(d), w(c)] : [w(a), w(b), w(c), w(d)], near = (i: number, j: number) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]) < 1e-3;
  const k = near(0, 1) ? 2 : near(0, 3) ? 1 : 0;
  s.quad(q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4], col, tile);
}
// A box on a face, with only the sides named: its front, top, underside, two ends and back.
export const SP_F = 1, SP_T = 2, SP_B = 4, SP_L = 8, SP_R = 32, SP_E = SP_L | SP_R, SP_K = 16;
export function spSlab(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e0: number, e1: number, c: number, m = SP_F | SP_T | SP_B | SP_E, tile = -1) {
  if (t1 - t0 < 0.02) return;
  if (m & SP_F) spQuad(s, F, [t0, e1, y0], [t1, e1, y0], [t1, e1, y1], [t0, e1, y1], c, tile);
  if (m & SP_T) spQuad(s, F, [t0, e1, y1], [t1, e1, y1], [t1, e0, y1], [t0, e0, y1], c, tile);
  if (m & SP_B) spQuad(s, F, [t0, e0, y0], [t1, e0, y0], [t1, e1, y0], [t0, e1, y0], c, tile);
  if (m & SP_L) spQuad(s, F, [t0, e0, y0], [t0, e1, y0], [t0, e1, y1], [t0, e0, y1], c, tile);
  if (m & SP_R) spQuad(s, F, [t1, e1, y0], [t1, e0, y0], [t1, e0, y1], [t1, e1, y1], c, tile);
  if (m & SP_K) spQuad(s, F, [t1, e0, y0], [t0, e0, y0], [t0, e0, y1], [t1, e0, y1], c, tile);
}
// The jambs of a pier from p to q: its ends, but for one flush with the building's own end wall.
export const spJambs = (s: Batch, F: SpFace, p: number, q: number, y1: number, back: number, c: number) => spSlab(s, F, p, q, CURB_H, y1, back, 0, c, (p > 0.03 ? SP_L : 0) | (q < F.L - 0.03 ? SP_R : 0));

// ---- materials and glass ----------------------------------------------------------------------
// A wall's texture over w by h metres.
export function spSkin(mat: Material, w: number, h: number): SpTex {
  if (mat === "wood") return { tile: sbVar(FACADE.SIDING, 0), u: 0.03, ul: 0.05, v: 0, vl: h / 3.4 };
  if (mat === "shingle") return { tile: sbVar(FACADE.SIDING, 3), u: 0.03, ul: 0.05, v: 0, vl: h / 3.4 };
  if (mat === "brick") return { tile: sbVar(FACADE.VICT_PLAIN, 0), u: 0, ul: w / 3, v: 0, vl: h / 3 };
  if (mat === "stone") return { tile: sbVar(FACADE.VICT_PLAIN, 2), u: 0, ul: w / 2.6, v: 0, vl: h / 2.6 };
  if (mat === "metal") return { tile: sbVar(FACADE.INDUSTRIAL, 2), u: 0, ul: w / 2.4, v: 0.82, vl: 0.08 };
  if (mat === "tile") return { tile: sbVar(FACADE.BLANK, 1), u: 0, ul: w / 0.8, v: 0, vl: h / 0.8 };
  if (mat === "concrete") return { tile: sbVar(FACADE.BLANK, 1), u: 0, ul: w / 2.8, v: 0, vl: h / 2.8 };
  return { tile: sbVar(FACADE.BLANK, 0), u: 0, ul: w / 4, v: 0, vl: h / 4 };
}
export const spWall = (s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, e = 0) => spRect(s, F, t0, t1, y0, y1, e, c, spSkin(mat, t1 - t0, y1 - y0));
// Horizontal ribs in colour c (a roller door, a grille): the cladding tile's upright ribs, turned.
export function spRibs(s: Batch, F: SpFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number) {
  const w = (t: number, y: number) => { const [x, z] = F.P(t, e); return [x, y, z]; }, A = F.flip ? t1 : t0, B = F.flip ? t0 : t1;
  s.quad(w(B, y0), w(B, y1), w(A, y1), w(A, y0), c, sbVar(FACADE.INDUSTRIAL, 2), (y1 - y0) / 3.2, 0.02);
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
export type SpGlass = keyof typeof SP_GL;
export function spGl(k: SpGlass, room: number, floor = 0, part = 0, parts = 1): SpTex {
  const [kind, v, x0, x1, yt, yb] = SP_GL[k], w = (x1 - x0) / parts;
  return { tile: sbVar(kind, v), u: Math.abs(room) + (x0 + w * part) / 128, ul: w / 128, v: floor + 1 - yb / 128, vl: (yb - yt) / 128 };
}

// ---- the body ---------------------------------------------------------------------------------
export const spH = (b: Building, k: number) => hash2(b.model, k, 0x5b09, 7);
export const spPick = <T,>(h: number, l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(h * l.length))];
export const spHas = (b: Building, d: string) => b.done.includes(d);
// How far a piece may stand out over the pavement: the wish, kept within 0.83 m past the back of it.
export const spOut = (b: Building, e: number) => Math.min(e, b.n0 + 0.83);
export interface SpBody { F: SpFace; sides: [SpFace, SpFace]; W: number; D: number; door: number; top: number; st: [boolean, boolean] }
// Every street front of the building: the front, then a corner's side.
export const spFronts = (B: SpBody): [SpFace, boolean][] => [[B.F, true], ...B.sides.filter((_, i) => B.st[i]).map((E): [SpFace, boolean] => [E, false])];

// ---- windows ----------------------------------------------------------------------------------
export interface SpWin { gl: readonly SpGlass[]; trim?: number; tw?: number; sill?: number; hood?: number; parts?: number }
// A window w wide in the middle of t, its glass from y up by h. `i` and `fl` are its place and storey.
export function spWin(s: Batch, F: SpFace, t: number, w: number, y: number, h: number, W: SpWin, i: number, fl: number, e = 0) {
  const tw = W.tw ?? 0.14, n = W.parts ?? 1;
  if (W.trim !== undefined) spRect(s, F, t - w / 2 - tw, t + w / 2 + tw, y - tw * 0.6, y + h + tw, e + 0.02, W.trim);
  for (let k = 0; k < n; k++) { const p = (w + 0.1) / n, t0 = t - w / 2 + p * k; spRect(s, F, t0, t0 + p - 0.1, y, y + h, e + 0.04, 0xffffff, spGl(W.gl[(i * 3 + fl * 5 + k) % W.gl.length], i * n + k, fl)); }
  if (W.sill !== undefined) kitFineIn(s, () => spSlab(s, F, t - w / 2 - 0.2, t + w / 2 + 0.2, y - 0.2, y - 0.05, 0, e + 0.14, W.sill!, SP_F | SP_T));
  if (W.hood !== undefined) spSlab(s, F, t - w / 2 - 0.25, t + w / 2 + 0.25, y + h + 0.08, y + h + 0.32, 0, e + 0.24, W.hood, SP_F | SP_T | SP_B);
}

// ---- shopfronts -------------------------------------------------------------------------------
// A tenant's front: how its glass, bulkhead and entrance are made, and its colours. "panel" is a timber front
// with a panelled bulkhead and small lights over the glass, "small" the same in small panes, "plate" large
// panes on a low sill, "tile" a high tiled bulkhead, "full" glass to the ground, "solid" a bar's or an
// office's mostly solid front, "open" a greengrocer's open stall, and "shut" one behind its roller grille.
export type SpKind = "panel" | "small" | "plate" | "tile" | "full" | "solid" | "open" | "shut";
export interface SpTenant { kind: SpKind; frame: number; bulk: number; sign: number; mark: number; goods: number; dress: number; nook: boolean; h: (k: number) => number }
// One glazed bay of a front, from t0 to t1 and the ground to yT, standing back from the piers either side.
export function spShop(b: Building, s: Batch, F: SpFace, t0: number, t1: number, yT: number, T: SpTenant, room: number, doorAt = -99, nookOk = true) {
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
    if (K === "panel" && L > 1.2) kitFineIn(s, () => { const n = Math.round(L / 1.1), k = L / n; for (let i = 0; i < n; i++) spRect(s, F, p + k * i + 0.12, p + k * (i + 1) - 0.12, y0 + 0.14, y0 + sill - 0.1, e + 0.155, shade(T.bulk, 1.18)); });
    const n = Math.max(1, Math.round(L / (K === "plate" || K === "small" ? 2.3 : K === "full" ? 1.7 : 1.45))), k = (L - 0.08) / n;
    for (let i = 0; i < n; i++) spRect(s, F, p + 0.08 + k * i, p + k * (i + 1), y0 + sill + 0.05, yG, e + 0.03, 0xffffff, spGl(gl, room, 0, K === "tile" || K === "full" ? i % 2 : 0, K === "tile" || (K === "full" && gl !== "lobby") ? 2 : 1));
    // What hangs in clear glass: a café's half curtain, bills stuck to it, a painted band, or a blind half down.
    if (T.dress && K !== "small" && gl === "shop2" && L > 0.9) {
      const lo = y0 + sill + 0.05, C = spPick(T.h(26), [0xe9dcc0, 0xb8432f, 0x3f6d70, 0xd9a441, 0x8fa58a]);
      if (T.dress === 1) spRect(s, F, p + 0.12, q - 0.12, lo + 0.05, lo + (yG - lo) * 0.42, e + 0.045, C);
      else if (T.dress === 2) kitFineIn(s, () => { for (let i = 0; i < n; i++) spRect(s, F, p + 0.08 + k * i + k * 0.2, p + 0.08 + k * i + k * 0.62, lo + 0.25, lo + 1.15, e + 0.045, i % 2 ? C : 0xeee6d2); });
      else if (T.dress === 3) spRect(s, F, p + 0.12, q - 0.12, yG - 0.45, yG - 0.1, e + 0.045, T.sign);
      else spRect(s, F, p + 0.12, q - 0.12, yG - (yG - lo) * 0.38, yG - 0.02, e + 0.045, 0xcfc4a8);
    }
    if (tr) spRect(s, F, p + 0.08, q - 0.08, yT - tr, yT - 0.04, e + 0.03, 0xffffff, K === "full" ? spGl("strip", room) : { ...spGl("steel", room), v: 0.42, vl: 0.17 });
  }
}
// The entrance (Building.entry). Half the width it takes on the front, and the lowest its ground floor may end, given
// the drawer's own height y for it. A drawer lays its front out round `w` either side of the door.
export const spHalf = (b: Building, w = 0.68) => { const E = entryOf(b); return E ? (E.keep[1] - E.keep[0]) / 2 : w; };
