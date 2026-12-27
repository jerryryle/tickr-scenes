// What the mill style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/mill/.
import type { FacadeBand } from "../facade.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS } from "../facadetiles.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { sbVar } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";

export type MhP3 = [number, number, number];
export interface MhFace { pt: (t: number, o: number) => [number, number]; len: number; back: boolean; out: MhP3 }
function mhFaceOf(pt: MhFace["pt"], len: number): MhFace {
  const [x0, z0] = pt(0, 0), [x1, z1] = pt(1, 0), [ox, oz] = pt(0, 1);
  // (Batch.wall faces (-dz, dx) of its run: `back` says that a run along +t would face inwards.)
  return { pt, len, back: -(z1 - z0) * (ox - x0) + (x1 - x0) * (oz - z0) < 0, out: [ox - x0, 0, oz - z0] };
}
const mhFront = (b: Building) => mhFaceOf((t, o) => frontPt(b.side, b.a0 + t, b.n0 - o), b.a1 - b.a0);
export const mhFlank = (b: Building, i: number) => mhFaceOf((t, o) => frontPt(b.side, i ? b.a1 + o : b.a0 - o, b.n0 + t), b.d);
// The face along a line on face F from (ta, oa) to (tb, ob), its own t = 0 at the first: a bay's front or cheek.
export function mhSeg(F: MhFace, ta: number, oa: number, tb: number, ob: number): MhFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L;
  return mhFaceOf((t, o) => F.pt(ta + ct * t - co * o, oa + co * t + ct * o), L);
}
export interface MhKit {
  b: Building; g: Batch; s: Batch; rnd: Rand; F: MhFace; w: number; door: number;   // `door`: the front door's middle on the front face
  left: boolean;                            // the front's wider side is the one at a0, the door being near a1
  y: number[]; top: number;                 // each storey's floor, then the top of the walls
  E: Entry | null; gf: number;              // its entrance, and its ground floor's level, up the entrance's steps (y[0] is the kerb's)
  W: number; T: number; S: number;          // the front wall's, the stone's or painted trim's and the blank sides' colours
  J: number;                                // its joinery's: the window frames
  mat: Material;                            // what its front is made of now
  m: (salt: number, n: number) => number;   // the model's choice of n
  p: (salt: number, odds: number) => boolean;
  room: number; win: number;                // tells this house's lit rooms from its neighbours', and counts its windows
  drives: [number, number][];               // the stretches before its garage doors, which the front yard keeps open
  plain: boolean;                           // its front was redone: aluminium windows and no ornament
  sides: number[];                          // its flanks on a street
}
export const mhHas = (K: MhKit, what: string) => K.b.done.includes(what);
// How far a piece whose underside is `y` above the kerb may stand out from the front.
export const mhOut = (K: MhKit, want: number, y: number) => Math.min(want, y >= CURB_H + 3.6 ? K.b.n0 + 0.88 : Math.max(0, K.b.n0 - 0.07));
// The stretch of the front the door takes: its entrance's, or `d` either side of a plain door.
export const mhBy = (K: MhKit, d: number): [number, number] => K.E ? [K.E.keep[0] - K.b.a0 - 0.08, K.E.keep[1] - K.b.a0 + 0.08] : [K.door - d, K.door + d];
// The stretches of the ground floor beside the door, `e` in from the front's ends, the widest first. A plain door has only the one on its wider side.
export function mhRooms(K: MhKit, d: number, e: number): [number, number][] {
  const [lo, hi] = mhBy(K, d), A: [number, number] = [e, lo], B: [number, number] = [hi, K.w - e];
  return !K.E ? [K.left ? A : B] : [A, B].filter(([a, c]) => c - a > 1.1).sort((p, q) => Math.round((q[1] - q[0] - p[1] + p[0]) * 1000));   // (to the mm: a door in the middle has the same side first for every `e`)
}
// Draws t0..t1, y0 to y1, of something flat on the front, in up to three pieces round `hole` (its ends along the front and its top).
type MhHole = readonly [number, number, number] | null;
export function mhSplit(t0: number, t1: number, y0: number, y1: number, hole: MhHole, draw: (a: number, c: number, ya: number, yc: number) => void) {
  if (!hole || hole[2] <= y0 || hole[1] <= t0 || hole[0] >= t1) { draw(t0, t1, y0, y1); return; }
  const [a, c, y] = hole;
  if (a - t0 > 0.01) draw(t0, a, y0, y1); if (t1 - c > 0.01) draw(c, t1, y0, y1);
  if (y1 - y > 0.01) draw(Math.max(t0, a), Math.min(t1, c), y, y1);
}
// The entrance's stretch as a hole in what is flat on the front.
export const mhKeep = (K: MhKit): MhHole => K.E && [Math.min(K.E.keep[0], K.b.door - K.E.lane - 0.13) - K.b.a0, Math.max(K.E.keep[1], K.b.door + K.E.lane + 0.13) - K.b.a0, K.E.top + 0.56];

// ---- the pieces ------------------------------------------------------------------------------
export function mhPl(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, tile = -1, u0 = 0, uL = 0, v0 = 0, vL = 0) {
  const [p, q] = F.back ? [F.pt(t1, o), F.pt(t0, o)] : [F.pt(t0, o), F.pt(t1, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, tile, u0, uL, v0, vL);
}
export const mhAt = (F: MhFace, t: number, o: number, y: number): MhP3 => { const [x, z] = F.pt(t, o); return [x, y, z]; };
export function mhQuad(s: Batch, a: MhP3, b: MhP3, c: MhP3, d: MhP3, col: number, face: MhP3 = [0, 1, 0]) {
  s.tri(...a, ...b, ...c, col, face); s.tri(...a, ...c, ...d, col, face);
}
// A plain back at o, for what shows from behind: it looks the other way than mhPl's.
export function mhRear(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) {
  const [p, q] = F.back ? [F.pt(t0, o), F.pt(t1, o)] : [F.pt(t1, o), F.pt(t0, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, -1, 0, 0, 0, 0);
}
// A box against face F, from o0 to o1 out of it, without its back. One that stands free goes without its foot instead, and one behind
// a wall's surface without its front.
export function mhBox(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, open: "back" | "foot" | "front" = "back") {
  const [ax, az] = F.pt(t0, o0), [bx, bz] = F.pt(t1, o1), [ox, , oz] = F.out;
  const back = Math.abs(ox) > Math.abs(oz) ? (ox > 0 ? 1 : 0) : oz > 0 ? 5 : 4;
  s.boxOpen(open === "foot" ? 3 : open === "front" ? back ^ 1 : back, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, Math.abs(bx - ax), y1 - y0, Math.abs(bz - az), c);
}
// A level polygon over face F.
export function mhFlat(s: Batch, F: MhFace, pts: readonly (readonly [number, number])[], y: number, c: number, face: MhP3 = [0, 1, 0]) {
  const P = pts.map(([t, o]) => mhAt(F, t, o, y));
  for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, face);
}
// A wall's surface: a strip of a tile of its material with no window in it, repeated only where it can be. (Stone is the brick at
// twice its size.)
export function mhSkin(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material, from = 0, up = 0) {   // (`from`, `up`: where in the pattern it starts, in m)
  const L = (t1 - t0) / 3.4, H = (y1 - y0) / 3.4, u = from / 3.4, V = up / 3.4, v = (k: number, n: number) => k + FACADE_KINDS * n;
  if (mat === "wood") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 0), 0.02, 0.26, V, H);
  else if (mat === "shingle") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 3), 0.02, 0.13, V, H);
  else if (mat === "stone") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 1), u * 0.45, L * 0.45, V * 0.45, H * 0.45);
  else mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 0), u, L, V, H);
}
// The same over a stretch of the front from the kerb up, round a hole.
export function mhFrontSkin(s: Batch, F: MhFace, t0: number, t1: number, y1: number, o: number, c: number, mat: Material, hole: MhHole) {
  mhSplit(t0, t1, CURB_H, y1, hole, (a, e, ya, ye) => mhSkin(s, F, a, e, ya, ye, o, c, mat, F.back ? t1 - e : a - t0, ya - CURB_H));
}
// Glass, as crops of the tiles' window panes: [tile, x, y, w, h] in the tile's pixels, y from its top. Which of a
// kind's crops a window shows is its tenant's (blinds, curtains).
type MhCrop = readonly [number, number, number, number, number];
const MH_V = FACADE_KINDS;
const MH_GLASS: Record<string, readonly MhCrop[]> = {
  sash: [[FACADE.SIDING, 46, 28, 36, 52], [FACADE.BRICK, 42, 30, 44, 62], [FACADE.VICT_SASH, 44, 24, 40, 74], [FACADE.VICT_SASH + MH_V, 44, 24, 40, 74]],
  pane: [[FACADE.APARTMENT, 70, 22, 38, 48], [FACADE.APARTMENT + 2 * MH_V, 70, 22, 38, 48], [FACADE.SIDING + 2 * MH_V, 48, 22, 32, 66]],
  slide: [[FACADE.SIDING + MH_V, 36, 26, 56, 52], [FACADE.PUNCHED + 3 * MH_V, 36, 24, 56, 64], [FACADE.BRICK + 3 * MH_V, 42, 26, 44, 66]],
  block: [[FACADE.APARTMENT + FACADE_PALE_GLASS, 74, 26, 30, 20]],
};
type MhGlass = "sash" | "pane" | "slide" | "block";
export function mhGlass(K: MhKit, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, kind: MhGlass) {
  const C = MH_GLASS[kind], [tile, x, y, w, h] = C[Math.floor(K.rnd() * C.length)], u = x / 128, uL = w / 128;
  mhPl(K.s, F, t0, t1, y0, y1, o, 0xffffff, tile, K.room + K.win++ + u, uL, Math.floor(y0 / 2.5) + (128 - y - h) / 128, h / 128);
}
// A flat arch's head over t0..t1 at y, r high in the middle.
export function mhArch(s: Batch, F: MhFace, t0: number, t1: number, y: number, r: number, o: number, c: number) {
  const m = (t0 + t1) / 2, e = (t1 - t0) / 2, P = [[-1, 0], [-0.75, 0.66], [0, 1], [0.75, 0.66], [1, 0]].map(([u, v]) => mhAt(F, m + u * e, o, y + v * r));
  for (let i = 1; i < 4; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, F.out);
}
// `split`: the shares of its width its panes take, side by side (left out: one). `head`: over it nothing (0), a flat stone lintel
// (1) or a low arch of it (2). `sill`: whether a stone sill is under it.
export interface MhWin { kind?: MhGlass; frame?: number; c?: number; split?: readonly number[]; head?: 0 | 1 | 2; hc?: number; sill?: boolean; keep?: boolean }
// A window with its middle at t, w by h over its sill at y.
export function mhWin(K: MhKit, F: MhFace, t: number, y: number, w: number, h: number, q: MhWin = {}) {
  const { s } = K, f = K.plain ? 0.06 : q.frame ?? 0.08, kind = K.plain ? "slide" : q.kind ?? "sash", c = K.plain ? 0xd4d6d2 : q.c ?? K.J, a = t - w / 2, b = t + w / 2, hc = q.hc ?? K.T;
  if (mhHas(K, "bricked") && !q.keep && hash2(K.b.model, K.win, 77, 5) < 0.3) { K.win++; mhPl(s, F, a, b, y, y + h, 0.02, shade(K.W, 0.78)); return; }
  mhPl(s, F, a - f, b + f, y - f, y + h + f, 0.02, c);
  const S = q.split ?? [1]; let x = a;
  for (const k of S) { const e = x + k * w; mhGlass(K, F, x === a ? x : x + 0.05, e > b - 0.01 ? b : e - 0.05, y, y + h, 0.035, kind); x = e; }
  if (K.plain) return;
  if (q.sill) mhPl(s, F, a - f - 0.1, b + f + 0.1, y - f - 0.15, y - f, 0.024, hc);
  if (q.head === 1) mhPl(s, F, a - f - 0.14, b + f + 0.14, y + h + f, y + h + f + 0.27, 0.024, hc);
  else if (q.head === 2) mhArch(s, F, a - f - 0.14, b + f + 0.14, y + h + f, Math.min(0.35, w * 0.34) + 0.1, 0.024, hc);
}
// n windows spread evenly over t0..t1.
export function mhRow(K: MhKit, F: MhFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: MhWin = {}) {
  for (let i = 0; i < n; i++) mhWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, w, h, q);
}
// A line across a face, as points (t, o): the plan of a front with a bay in it, which its bands and its crown follow.
export type MhPath = readonly (readonly [number, number])[];
export const mhSegs = (F: MhFace, P: MhPath) => P.slice(1).map((q, i) => mhSeg(F, P[i][0], P[i][1], q[0], q[1]));
// A flat band along a path, y0 to y1.
export function mhBand(K: MhKit, F: MhFace, P: MhPath, y0: number, y1: number, o: number, c: number) {
  for (const G of mhSegs(F, P)) mhPl(K.s, G, 0, G.len, y0, y1, o, c);
}
// The front door, at the wall: its leaf, a light over it, and its frame. `head`: 0 a plain frame, 1 a stone surround under a
// lintel, 2 a round stone arch over it.
export function mhDoor(K: MhKit, q: { h?: number; light?: number; w?: number; c?: number; head?: 0 | 1 | 2; sc?: number } = {}) {
  if (K.E) {
    drawEntry(K.s, K.b, { stone: K.b.mat === "brick" && K.p(80, 0.25) ? K.S : undefined, wood: K.plain ? 0xd4d6d2 : K.J, wall: shade(K.W, 0.72), head: K.plain ? 0 : q.head, headC: q.sc ?? K.T, hood: !!q.head && !K.plain && K.p(81, 0.6) });
    for (let i = q.light === 0 ? 1 : 2; i > 0; i--) { K.rnd(); K.win++; }   // (what the plain door's glass takes, so that the tenants stay the same)
    return;
  }
  const { s, F } = K, t = K.door, w = q.w ?? 1, h = q.h ?? 2.15, l = q.light ?? 0.4, f = K.plain ? 0.07 : 0.11, y = CURB_H, c = q.c ?? K.b.accent, sc = q.sc ?? K.T, top = y + h + (l ? l + 0.07 : 0);
  if (!K.plain && q.head) {
    mhPl(s, F, t - w / 2 - 0.38, t + w / 2 + 0.38, y, top + f + (q.head === 1 ? 0.38 : 0), 0.016, sc);
    if (q.head === 2) { mhArch(s, F, t - w / 2 - 0.38, t + w / 2 + 0.38, top + f, w * 0.5 + 0.4, 0.016, sc); mhArch(s, F, t - w / 2, t + w / 2, top + f - 0.01, w * 0.46, 0.03, shade(K.J, 0.55)); }
  }
  mhPl(s, F, t - w / 2 - f, t + w / 2 + f, y, top + f, 0.024, K.plain ? 0xd4d6d2 : K.J);
  mhPl(s, F, t - w / 2, t + w / 2, y, y + h, 0.034, c);
  if (l) mhGlass(K, F, t - w / 2, t + w / 2, y + h + 0.07, top, 0.034, "pane");
  const m = s.mark();
  mhGlass(K, F, t - w * 0.26, t + w * 0.26, y + h * 0.52, y + h * 0.88, 0.046, "pane");
  mhPl(s, F, t - w / 2 - 0.25, t + w / 2 + 0.25, y, y + 0.12, 0.3, shade(K.T, 0.85)); mhFlat(s, F, [[t - w / 2 - 0.25, 0], [t + w / 2 + 0.25, 0], [t + w / 2 + 0.25, 0.3], [t - w / 2 - 0.25, 0.3]], y + 0.12, K.T);   // (its step)
  s.fineFrom(m);
}

// ---- the kit --------------------------------------------------------------------------------------
// It starts a house: works out its storeys (`hs`, each one's height), and draws its solid body and its walls' surface.
// A front that was redone has cement stone over brick (Formstone), and over wood pale metal siding. `lee` shades the wall about an entrance that is under
// the building's own porches.
export function mhStart(b: Building, g: Batch, s: Batch, rnd: Rand, hs: number[], lee = 1): MhKit {
  const F = mhFront(b), y = [CURB_H], h01 = (k: number) => hash2(b.model, k, 0x317, 9), wood = b.mat === "wood" || b.mat === "shingle", w = b.a1 - b.a0, door = b.door - b.a0;
  const E = entryOf(b), cut = entryCut(b), gf = E ? E.sill : CURB_H;
  hs = hs.map((h, i) => h * (0.95 + 0.1 * h01(91)) + (i ? 0 : gf - CURB_H));   // (no two builders' storeys are of one height)
  for (const h of hs) y.push(y[y.length - 1] + h);
  const top = y[y.length - 1], plain = b.done.includes("reface"), pick = (c: number[], k: number) => c[Math.floor(h01(k) * c.length)];
  const mat: Material = !plain ? b.mat : wood ? "wood" : "stone", W = !plain ? b.wall : wood ? pick([0xdfe3dd, 0xc4d2cc, 0xe8dcb8, 0xb9c4cc], 92) : pick([0xc2b8a6, 0xaaa69c, 0xd0bfa0], 92);
  // (A stone front has common brick behind it.)
  const S = wood ? shade(b.wall, 0.86) : b.mat === "stone" ? pick([0x8a5a48, 0x9a6e56], 90) : pick([shade(b.wall, 0.86), lerpColor(b.wall, 0xa08a74, 0.45), lerpColor(b.wall, 0x80604e, 0.5)], 90);
  const K: MhKit = { b, g, s, rnd, F, w, door, left: door > w / 2, y, top, E, gf, W, T: b.trim, S, J: b.year < 1945 ? pick([0xece6d8, 0xece6d8, b.trim, 0x3d443f, lerpColor(b.accent, 0x808080, 0.2)], 93) : pick([0xd8dad6, 0x4a4e50], 93), mat,
    m: (k, n) => Math.floor(h01(k) * n), p: (k, o) => h01(k) < o, room: Math.floor(rnd() * 90), win: 0, drives: [], plain, sides: ([0, 1] as const).filter((i) => b.flank[i] === "street") };
  // (The body stands 3 cm behind the faces that carry a surface of their own, and behind a recess in the front, before which its sides run on.)
  const lag = cut ? cut.d + 0.06 : 0.03;
  const r = frontRect(b.side, b.a0 + (b.flank[0] === "street" ? 0.03 : 0), b.a1 - (b.flank[1] === "street" ? 0.03 : 0), b.n0 + lag, b.n0 + b.d);
  // (Its back, and a side on a gap, show the stock tiles' windows. facadeBox's sides are +z, +x, -z, -x.)
  const N = [[0, 1], [1, 0], [0, -1], [-1, 0]], sideOf = (f: MhFace) => N.findIndex(([x, z]) => x * f.out[0] + z * f.out[2] > 0.5), tile: number = wood ? FACADE.SIDING : b.year < 1935 ? FACADE.VICT_SASH : FACADE.PUNCHED;
  const tiles = [tile, tile, tile, tile]; tiles[FACE_OF[b.side]] = -1;
  for (const i of [0, 1] as const) if (b.flank[i] !== "gap") tiles[sideOf(mhFlank(b, i))] = -1;
  const bands: FacadeBand[] = hs.length < 2 || hs[0] === hs[hs.length - 1] ? [{ tile: tiles, floors: hs.length, floorH: hs[0] }] : [{ tile: tiles, floors: 1, floorH: hs[0] }, { tile: tiles, floors: hs.length - 1, floorH: (top - y[1]) / (hs.length - 1) }];
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, bands, S);
  // (What lies between a surface and the body shows past the front beside a gap or a lower neighbour, and at a flank's far end.)
  for (const i of [0, 1] as const) if (b.flank[i] !== "street") mhPl(s, mhFlank(b, i), 0, lag, y[0], top, 0, S); else mhRear(s, F, i ? w - 0.03 : 0, i ? w : 0.03, y[0], top, -b.d, S);
  const hole: MhHole = cut && [cut.a0 - b.a0, cut.a1 - b.a0, cut.y1], keep = mhKeep(K);
  if (lee === 1 || !keep) mhFrontSkin(s, F, 0, w, top, 0, W, mat, hole);
  else { mhFrontSkin(s, F, 0, w, top, 0, W, mat, keep); mhFrontSkin(s, F, keep[0], keep[1], keep[2], 0, shade(W, lee), "wood", hole); }
  for (const i of K.sides) mhSkin(s, mhFlank(b, i), 0, b.d, y[0], top, 0, b.wall, b.mat);
  return K;
}

// ---- faces ------------------------------------------------------------------------------------
type MtPt = [number, number];
export interface MtFace { L: number; P: (t: number, e: number) => MtPt; flip: boolean }
// The face from world point p to q, looking towards `out`.
export function mtFaceBetween(p: MtPt, q: MtPt, out: MtPt): MtFace {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
  const flip = -dz * (out[0] - p[0]) + dx * (out[1] - p[1]) < 0, k = flip ? -1 : 1, nx = -dz * k, nz = dx * k;
  return { L, flip, P: (t, e) => [p[0] + dx * t + nx * e, p[1] + dz * t + nz * e] };
}
export const mtFace = (side: number, a0: number, n0: number, a1: number, n1: number, oa: number, on: number) =>
  mtFaceBetween(frontPt(side, a0, n0), frontPt(side, a1, n1), frontPt(side, a0 + oa, n0 + on));
// A piece of the facade atlas: its tile, and where in it u and v start and how far they run.
interface MtTex { tile: number; u: number; ul: number; v: number; vl: number }
export const mtPlain = (tile = -1): MtTex => ({ tile, u: 0, ul: 0, v: 0, vl: 0 });
export const MT_NONE = mtPlain();
export function mtRect(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e: number, c: number, x: MtTex = MT_NONE) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const p = F.P(F.flip ? t1 : t0, e), q = F.P(F.flip ? t0 : t1, e);
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, x.tile, x.u, x.ul, x.v, x.vl);
}
// A flat quad through four [t, e, y] points, in order anticlockwise as seen from in front with t to the right.
export type MtP3 = readonly [number, number, number];
export function mtQuad(s: Batch, F: MtFace, a: MtP3, b: MtP3, c: MtP3, d: MtP3, col: number, tile = -1, ul = 1, vl = 1) {
  const w = (p: MtP3) => { const [x, z] = F.P(p[0], p[1]); return [x, p[2], z]; };
  // (Batch.quad takes its normal at its first corner, so a triangle, two of whose corners meet, starts at another.)
  const q = F.flip ? [w(b), w(a), w(d), w(c)] : [w(a), w(b), w(c), w(d)], near = (i: number, j: number) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]) < 1e-3;
  const k = near(0, 1) ? 2 : near(0, 3) ? 1 : 0;
  s.quad(q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4], col, tile, ul, vl);
}
// A box on a face, with only the sides named: its front, top, underside, two ends and back.
export const MT_F = 1, MT_T = 2, MT_B = 4, MT_L = 8, MT_K = 16, MT_R = 32, MT_E = MT_L | MT_R;
export function mtSlab(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, e0: number, e1: number, c: number, m = MT_F | MT_T | MT_B | MT_E, tile = -1) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.01 || e1 - e0 < 0.005) return;
  if (m & MT_F) mtQuad(s, F, [t0, e1, y0], [t1, e1, y0], [t1, e1, y1], [t0, e1, y1], c, tile);
  if (m & MT_T) mtQuad(s, F, [t0, e1, y1], [t1, e1, y1], [t1, e0, y1], [t0, e0, y1], c, tile);
  if (m & MT_B) mtQuad(s, F, [t0, e0, y0], [t1, e0, y0], [t1, e1, y0], [t0, e1, y0], c, tile);
  if (m & MT_L) mtQuad(s, F, [t0, e0, y0], [t0, e1, y0], [t0, e1, y1], [t0, e0, y1], c, tile);
  if (m & MT_R) mtQuad(s, F, [t1, e1, y0], [t1, e0, y0], [t1, e0, y1], [t1, e1, y1], c, tile);
  if (m & MT_K) mtQuad(s, F, [t1, e0, y0], [t0, e0, y0], [t0, e0, y1], [t1, e0, y1], c, tile);
}

// ---- materials and glass ----------------------------------------------------------------------
// A wall's texture, whose courses run on from one piece of a wall to the next.
export function mtWall(s: Batch, F: MtFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, e = 0) {
  const [tile, m] = mat === "brick" ? [sbVar(FACADE.VICT_PLAIN, 0), 3] : mat === "stone" ? [sbVar(FACADE.VICT_PLAIN, 2), 2.6] : mat === "tile" ? [sbVar(FACADE.BLANK, 1), 0.8] : mat === "concrete" ? [sbVar(FACADE.BLANK, 1), 2.8] : [sbVar(FACADE.BLANK, 0), 4];
  mtRect(s, F, t0, t1, y0, y1, e, c, { tile, u: (F.flip ? F.L - t1 : t0) / m, ul: (t1 - t0) / m, v: y0 / m, vl: (y1 - y0) / m });
}
// Glass, cropped from the atlas's windows so that it lights up after dark: [kind, variant, left, right, top,
// foot] in the tile's pixels. Those in the second row hold some of the wall round an arched head, which takes the
// colour they are drawn in.
const MT_GL = {
  sashA: [19, 0, 44, 84, 24, 98], sashB: [19, 1, 44, 84, 24, 98], sashC: [19, 2, 44, 84, 26, 98], light: [1, 0, 40, 88, 26, 90], slide: [1, 3, 36, 92, 24, 88], pane: [12, 2, 48, 80, 22, 88], steel: [25, 0, 41, 87, 28, 98], steelB: [25, 1, 41, 87, 28, 98],
  arch: [24, 2, 38, 90, 9, 108], brickArch: [25, 2, 33, 95, 10, 100], mill: [25, 0, 17, 111, 8, 105], lancets: [22, 0, 28, 100, 9, 109], lancet: [22, 2, 38, 90, 5, 115],
  blue: [0, 0, 8, 62, 12, 92], bronze: [0, 1, 8, 62, 12, 92], strip: [0, 3, 8, 62, 12, 34], lobby: [14, 1, 4, 39, 42, 124], lobbyB: [14, 0, 4, 39, 42, 124],
  shop0: [4, 0, 8, 86, 38, 110], shop1: [4, 1, 8, 86, 38, 110], shop2: [4, 0, 8, 86, 38, 90], shop3: [4, 3, 8, 86, 38, 110], vic0: [26, 0, 49, 81, 47, 104], vic1: [26, 1, 49, 81, 47, 104], vic3: [26, 3, 49, 81, 47, 104],
} as const;
export type MtGlass = keyof typeof MT_GL;
export function mtGl(k: MtGlass, room: number, floor = 0, part = 0, parts = 1): MtTex {
  const [kind, v, x0, x1, yt, yb] = MT_GL[k], w = (x1 - x0) / parts;
  return { tile: sbVar(kind, v), u: Math.abs(room) + (x0 + w * part) / 128, ul: w / 128, v: floor + 1 - yb / 128, vl: (yb - yt) / 128 };
}

// ---- the body ---------------------------------------------------------------------------------
export const mtH = (b: Building, k: number) => hash2(b.model, k, 0x317, 23);
export const mtShopH = (b: Building, k: number) => hash2(b.shop, k, 0x6d1, 29);
export const mtPick = <T,>(h: number, l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(h * l.length))];
export const mtHas = (b: Building, d: string) => b.done.includes(d);
// How far a piece may stand out: over the pavement (above MT_LOW), and below that, where it may only fill the setback.
export const mtOut = (b: Building, e: number) => Math.min(e, b.n0 + 0.83);
export interface MtBody { F: MtFace; sides: [MtFace, MtFace]; W: number; D: number; door: number; top: number; st: [boolean, boolean]; rec: number }
// Every street front of the building: the front, then a corner's side with the end it is at (0 at a0, 1 at a1).
export const mtFronts = (B: MtBody): [MtFace, boolean, number][] => [[B.F, true, -1], ...[0, 1].filter((i) => B.st[i]).map((i): [MtFace, boolean, number] => [B.sides[i], false, i])];

// ---- openings ---------------------------------------------------------------------------------
// The height of an arch's edge x of the way (-1..1) across it, as a share of its rise.
export const mtArchY = (x: number, pointed: boolean) => pointed ? Math.sqrt(Math.max(0, 4 - (1 + Math.abs(x)) ** 2)) / Math.sqrt(3) : Math.sqrt(Math.max(0, 1 - x * x));
