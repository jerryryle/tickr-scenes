// Houses of a brick mill town on street fronts (streetbuild.ts): the mills' own rows, the townhouses, wooden and brick
// flats and cottages of the people who worked in them, and the bungalows and flats that came after.
//
// A drawer works in faces. A face (MhFace) is one wall of the building seen from outside it: `t` runs along
// it, `o` out of it, `y` up. The street front is the face mhFront gives, and a flank the face mhFlank
// gives, so one set of pieces (windows, bays, crowns) goes on either, and on a bay's canted sides too. A kit (MhKit) is
// what the pieces share: the building's batches, colours and storeys.
//
// On the front, the wall's own surface is at o = 0 and what is flat on it lies in layers a centimetre or so apart: a base at
// 0.008, shadows and bands up to 0.016, frames and stone at 0.02 and glass from 0.034. What stands out over the pavement
// keeps to mhOut's limits: nothing over it below 3.6 m, and at most 0.9 m above that. Nothing stands within MH_CLEAR of the
// front door's middle below 3 m, so that a crew can reach it.
//
// A building with an entrance of its own (streetdoors.ts entryOf) has its ground floor as high over the kerb as the entrance's
// steps climb (MhKit.gf), and all its storeys with it. What is on its front keeps off the entrance's stretch (mhBy, mhSplit).
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import { hash2 } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import { drawEntry, ENTRY, entryCut, entryOf, besides, standClear } from "./streetdoors.ts";
import type { Entry } from "./streetdoors.ts";
import { FACE_OF, frontRect } from "./citykit.ts";
import { frontPt } from "./shapes.ts";
import { lerpColor, shade } from "./colour.ts";
import { facadeBox } from "./facade.ts";
import type { FacadeBand } from "./facade.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS } from "./facadetiles.ts";

type MhP3 = [number, number, number];
interface MhFace { pt: (t: number, o: number) => [number, number]; len: number; back: boolean; out: MhP3 }
function mhFaceOf(pt: MhFace["pt"], len: number): MhFace {
  const [x0, z0] = pt(0, 0), [x1, z1] = pt(1, 0), [ox, oz] = pt(0, 1);
  // (Batch.wall faces (-dz, dx) of its run: `back` says that a run along +t would face inwards.)
  return { pt, len, back: -(z1 - z0) * (ox - x0) + (x1 - x0) * (oz - z0) < 0, out: [ox - x0, 0, oz - z0] };
}
const mhFront = (b: Building) => mhFaceOf((t, o) => frontPt(b.side, b.a0 + t, b.n0 - o), b.a1 - b.a0);
const mhFlank = (b: Building, i: number) => mhFaceOf((t, o) => frontPt(b.side, i ? b.a1 + o : b.a0 - o, b.n0 + t), b.d);
// The face along a line on face F from (ta, oa) to (tb, ob), its own t = 0 at the first: a bay's front or cheek.
function mhSeg(F: MhFace, ta: number, oa: number, tb: number, ob: number): MhFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L;
  return mhFaceOf((t, o) => F.pt(ta + ct * t - co * o, oa + co * t + ct * o), L);
}

interface MhKit {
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
const mhHas = (K: MhKit, what: string) => K.b.done.includes(what);
// How far a piece whose underside is `y` above the kerb may stand out from the front.
const mhOut = (K: MhKit, want: number, y: number) => Math.min(want, y >= CURB_H + 3.6 ? K.b.n0 + 0.88 : Math.max(0, K.b.n0 - 0.07));

// The stretch of the front the door takes: its entrance's, or `d` either side of a plain door.
const mhBy = (K: MhKit, d: number): [number, number] => K.E ? [K.E.keep[0] - K.b.a0 - 0.08, K.E.keep[1] - K.b.a0 + 0.08] : [K.door - d, K.door + d];
// The stretches of the ground floor beside the door, `e` in from the front's ends, the widest first. A plain door has only the one on its wider side.
function mhRooms(K: MhKit, d: number, e: number): [number, number][] {
  const [lo, hi] = mhBy(K, d), A: [number, number] = [e, lo], B: [number, number] = [hi, K.w - e];
  return !K.E ? [K.left ? A : B] : [A, B].filter(([a, c]) => c - a > 1.1).sort((p, q) => Math.round((q[1] - q[0] - p[1] + p[0]) * 1000));   // (to the mm: a door in the middle has the same side first for every `e`)
}
// Draws t0..t1, y0 to y1, of something flat on the front, in up to three pieces round `hole` (its ends along the front and its top).
type MhHole = readonly [number, number, number] | null;
function mhSplit(t0: number, t1: number, y0: number, y1: number, hole: MhHole, draw: (a: number, c: number, ya: number, yc: number) => void) {
  if (!hole || hole[2] <= y0 || hole[1] <= t0 || hole[0] >= t1) { draw(t0, t1, y0, y1); return; }
  const [a, c, y] = hole;
  if (a - t0 > 0.01) draw(t0, a, y0, y1); if (t1 - c > 0.01) draw(c, t1, y0, y1);
  if (y1 - y > 0.01) draw(Math.max(t0, a), Math.min(t1, c), y, y1);
}
// The entrance's stretch as a hole in what is flat on the front.
const mhKeep = (K: MhKit): MhHole => K.E && [Math.min(K.E.keep[0], K.b.door - K.E.lane - 0.13) - K.b.a0, Math.max(K.E.keep[1], K.b.door + K.E.lane + 0.13) - K.b.a0, K.E.top + 0.56];

// ---- the pieces ------------------------------------------------------------------------------
function mhPl(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, tile = -1, u0 = 0, uL = 0, v0 = 0, vL = 0) {
  const [p, q] = F.back ? [F.pt(t1, o), F.pt(t0, o)] : [F.pt(t0, o), F.pt(t1, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, tile, u0, uL, v0, vL);
}
const mhAt = (F: MhFace, t: number, o: number, y: number): MhP3 => { const [x, z] = F.pt(t, o); return [x, y, z]; };
function mhQuad(s: Batch, a: MhP3, b: MhP3, c: MhP3, d: MhP3, col: number, face: MhP3 = [0, 1, 0]) {
  s.tri(...a, ...b, ...c, col, face); s.tri(...a, ...c, ...d, col, face);
}
const MH_DOWN: MhP3 = [0, -1, 0];
// A plain back at o, for what shows from behind: it looks the other way than mhPl's.
function mhRear(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) {
  const [p, q] = F.back ? [F.pt(t0, o), F.pt(t1, o)] : [F.pt(t1, o), F.pt(t0, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, -1, 0, 0, 0, 0);
}
// A box against face F, from o0 to o1 out of it, without its back. One that stands free goes without its foot instead, and one behind
// a wall's surface without its front.
function mhBox(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, open: "back" | "foot" | "front" = "back") {
  const [ax, az] = F.pt(t0, o0), [bx, bz] = F.pt(t1, o1), [ox, , oz] = F.out;
  const back = Math.abs(ox) > Math.abs(oz) ? (ox > 0 ? 1 : 0) : oz > 0 ? 5 : 4;
  s.boxOpen(open === "foot" ? 3 : open === "front" ? back ^ 1 : back, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, Math.abs(bx - ax), y1 - y0, Math.abs(bz - az), c);
}
// A level polygon over face F.
function mhFlat(s: Batch, F: MhFace, pts: readonly (readonly [number, number])[], y: number, c: number, face: MhP3 = [0, 1, 0]) {
  const P = pts.map(([t, o]) => mhAt(F, t, o, y));
  for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, face);
}

// A wall's surface: a strip of a tile of its material with no window in it, repeated only where it can be. (Stone is the brick at
// twice its size.)
function mhSkin(s: Batch, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material, from = 0, up = 0) {   // (`from`, `up`: where in the pattern it starts, in m)
  const L = (t1 - t0) / 3.4, H = (y1 - y0) / 3.4, u = from / 3.4, V = up / 3.4, v = (k: number, n: number) => k + FACADE_KINDS * n;
  if (mat === "wood") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 0), 0.02, 0.26, V, H);
  else if (mat === "shingle") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 3), 0.02, 0.13, V, H);
  else if (mat === "stone") mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 1), u * 0.45, L * 0.45, V * 0.45, H * 0.45);
  else mhPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 0), u, L, V, H);
}
// The same over a stretch of the front from the kerb up, round a hole.
function mhFrontSkin(s: Batch, F: MhFace, t0: number, t1: number, y1: number, o: number, c: number, mat: Material, hole: MhHole) {
  mhSplit(t0, t1, CURB_H, y1, hole, (a, e, ya, ye) => mhSkin(s, F, a, e, ya, ye, o, c, mat, F.back ? t1 - e : a - t0, ya - CURB_H));
}
// A base course h high from the ground floor down, and by a flight of steps a cellar window under each of `rooms`.
function mhBase(K: MhKit, h: number, c: number, mat: Material) { mhFrontSkin(K.s, K.F, 0.01, K.w - 0.01, K.gf + h, 0.008, c, mat, mhKeep(K)); }
function mhCellar(K: MhKit, rooms: readonly (readonly [number, number])[]) {
  if (K.gf < CURB_H + 0.5) return;
  const m = K.s.mark(); for (const [a, e] of rooms) mhPl(K.s, K.F, (a + e) / 2 - 0.4, (a + e) / 2 + 0.4, CURB_H + 0.22, CURB_H + 0.58, 0.02, 0x2a3036); K.s.fineFrom(m);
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
function mhGlass(K: MhKit, F: MhFace, t0: number, t1: number, y0: number, y1: number, o: number, kind: MhGlass) {
  const C = MH_GLASS[kind], [tile, x, y, w, h] = C[Math.floor(K.rnd() * C.length)], u = x / 128, uL = w / 128;
  mhPl(K.s, F, t0, t1, y0, y1, o, 0xffffff, tile, K.room + K.win++ + u, uL, Math.floor(y0 / 2.5) + (128 - y - h) / 128, h / 128);
}
// A flat arch's head over t0..t1 at y, r high in the middle.
function mhArch(s: Batch, F: MhFace, t0: number, t1: number, y: number, r: number, o: number, c: number) {
  const m = (t0 + t1) / 2, e = (t1 - t0) / 2, P = [[-1, 0], [-0.75, 0.66], [0, 1], [0.75, 0.66], [1, 0]].map(([u, v]) => mhAt(F, m + u * e, o, y + v * r));
  for (let i = 1; i < 4; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, F.out);
}
// `split`: the shares of its width its panes take, side by side (left out: one). `head`: over it nothing (0), a flat stone lintel
// (1) or a low arch of it (2). `sill`: whether a stone sill is under it.
interface MhWin { kind?: MhGlass; frame?: number; c?: number; split?: readonly number[]; head?: 0 | 1 | 2; hc?: number; sill?: boolean; keep?: boolean }
const MH_TRIPLE = [0.25, 0.5, 0.25], MH_PAIR = [0.5, 0.5];
// A window with its middle at t, w by h over its sill at y.
function mhWin(K: MhKit, F: MhFace, t: number, y: number, w: number, h: number, q: MhWin = {}) {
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
function mhRow(K: MhKit, F: MhFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: MhWin = {}) {
  for (let i = 0; i < n; i++) mhWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, w, h, q);
}

// A line across a face, as points (t, o): the plan of a front with a bay in it, which its bands and its crown follow.
type MhPath = readonly (readonly [number, number])[];
const mhSegs = (F: MhFace, P: MhPath) => P.slice(1).map((q, i) => mhSeg(F, P[i][0], P[i][1], q[0], q[1]));
// A flat band along a path, y0 to y1.
function mhBand(K: MhKit, F: MhFace, P: MhPath, y0: number, y1: number, o: number, c: number) {
  for (const G of mhSegs(F, P)) mhPl(K.s, G, 0, G.len, y0, y1, o, c);
}
// A crown along a path, y0 to y1 and `proj` out from it: a cornice, a coping or a gutter. `turn` says how far its ends run on
// round a corner, at the path's first point and its last.
function mhCrown(K: MhKit, F: MhFace, P: MhPath, y0: number, y1: number, proj: number, c: number, turn: readonly [number, number] = [0, 0]) {
  const { s } = K, N = P.slice(1).map(([t, o], i) => { const L = Math.hypot(t - P[i][0], o - P[i][1]); return [(P[i][1] - o) / L, (t - P[i][0]) / L]; }), n = P.length - 1;
  const len = P[n][0] + turn[1], from = P[0][0] - turn[0], lim = F === K.F ? mhOut(K, 9, y0) : 0.85;
  const Q = P.map(([t, o], i): [number, number] => {
    if (i === 0 || i === n) return [t + (i ? turn[1] : -turn[0]), Math.min(lim, o + proj)];
    const [a, b] = N[i - 1], [d, e] = N[i], k = proj / (1 + a * d + b * e); return [Math.max(from, Math.min(len, t + (a + d) * k)), Math.min(lim, o + (b + e) * k)];
  });
  const I = P.map(([t, o], i): [number, number] => [i === 0 ? Q[0][0] : i === n ? Q[n][0] : t, o]), dark = shade(c, 0.55);
  for (let i = 0; i < n; i++) {
    if (Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]) > 0.02) { const G = mhSeg(F, ...Q[i], ...Q[i + 1]); mhPl(s, G, 0, G.len, y0, y1, 0, c); }
    if (proj > 0.12) mhFlat(s, F, [I[i], I[i + 1], Q[i + 1], Q[i]], y0, dark, MH_DOWN); mhFlat(s, F, [I[i], I[i + 1], Q[i + 1], Q[i]], y1, shade(c, 1.05));
  }
  mhRear(s, F, I[0][0], I[n][0], y0, y1, 0.005, shade(c, 0.8));   // (its back shows over a parapet and past a corner)
  const [ex, , ez] = mhSeg(F, 0, 1, 0, 0).out;   // (the way t runs)
  for (const [i, k] of [[0, 1], [n, -1]] as const) { const sg = Math.sign(F.pt(1, 0)[0] - F.pt(0, 0)[0] + F.pt(1, 0)[1] - F.pt(0, 0)[1]) * Math.sign(ex + ez) * -k; mhQuad(s, mhAt(F, I[i][0], I[i][1], y0), mhAt(F, Q[i][0], Q[i][1], y0), mhAt(F, Q[i][0], Q[i][1], y1), mhAt(F, I[i][0], I[i][1], y1), shade(c, 0.85), [ex * sg, 0, ez * sg]); }
}
// n brackets under a crown at y, across t0..t1.
function mhBrackets(K: MhKit, F: MhFace, t0: number, t1: number, y: number, d: number, n: number, c: number, h = 0.5) {
  const { s } = K, m = s.mark(), w = 0.16;
  for (let i = 0; i < n; i++) {
    const t = t0 + 0.12 + ((t1 - t0 - 0.24 - w) * i) / (n - 1), A = mhAt(F, t, d, y), B = mhAt(F, t + w, d, y), C = mhAt(F, t + w, 0.03, y - h), D = mhAt(F, t, 0.03, y - h);
    mhQuad(s, A, B, C, D, c, F.out);
    s.tri(...A, ...D, ...mhAt(F, t, 0.03, y), shade(c, 0.8), mhFlank(K.b, 0).out); s.tri(...B, ...C, ...mhAt(F, t + w, 0.03, y), shade(c, 0.8), mhFlank(K.b, 1).out);
  }
  s.fineFrom(m);
}
// The front wall carried up over the roof by h along t0..t1: its street face is the wall's own.
function mhParapet(K: MhKit, F: MhFace, t0: number, t1: number, y0: number, h: number) {
  mhSkin(K.s, F, t0, t1, y0, y0 + h, 0, K.W, K.mat);
  mhBox(K.s, F, t0 + 0.01, t1 - 0.01, y0 - 0.02, y0 + h - 0.01, -0.3, -0.02, shade(K.W, 0.85), "front");
}

interface MhStorey { y: number; h: number }   // a sill and the glass over it
// The sills and heights of the windows of storeys i to j-1.
const mhLevels = (K: MhKit, i: number, j: number, sill: number, h: number): MhStorey[] => K.y.slice(i, j).map((y, k) => ({ y: (i + k ? y : K.gf) + sill, h }));
type MhShape = "cant" | "square" | "bow";
interface MhBay { shape: MhShape; out: number; split?: readonly number[]; win?: MhWin; cap?: number; c?: number; side?: boolean }
// A bay across t0..t1 of face F, from y0 to y1, with a window on each of its faces for each storey in `at`. `cap` is the
// colour of its own flat roof (left out where something covers it). It returns its plan.
function mhBay(K: MhKit, F: MhFace, t0: number, t1: number, y0: number, y1: number, at: readonly MhStorey[], q: MhBay): MhPath {
  const { s } = K, w = t1 - t0, { shape, out } = q, c = q.c ?? K.W, k = shape === "cant" ? Math.min(out * 0.85, w * 0.24) : 0;
  const pts: [number, number][] = shape === "bow" ? [[t0, 0], [t0 + w * 0.09, out * 0.6], [t0 + w * 0.3, out], [t1 - w * 0.3, out], [t1 - w * 0.09, out * 0.6], [t1, 0]] : [[t0, 0], [t0 + k, out], [t1 - k, out], [t1, 0]];
  const Gs = mhSegs(F, pts), mid = (Gs.length - 1) / 2;
  Gs.forEach((G, i) => {
    mhSkin(s, G, 0, G.len, y0, y1, 0, i === mid ? c : shade(c, 0.88), K.mat);
    if (i === mid && q.split) { for (const e of at) mhWin(K, G, G.len / 2, e.y, G.len - 0.5, e.h, { ...q.win, split: q.split, keep: true }); return; }
    if (G.len > 0.62 && (shape !== "square" || i === mid || q.side)) for (const e of at) mhWin(K, G, G.len / 2, e.y, Math.min(i === mid ? 1.15 : 0.95, G.len - 0.42), e.h, { ...q.win, keep: true });
  });
  if (y0 > CURB_H + 1) { mhFlat(s, F, pts, y0, shade(c, 0.5), MH_DOWN); mhPl(s, F, t0, t1, y0 - 0.35, y0, 0.016, shade(c, 0.68)); }   // (the shadow it throws on the wall)
  if (q.cap !== undefined) mhFlat(s, F, pts, y1, q.cap);
  return pts;
}
const MH_CLEAR = 1.14;
// The room for a bay `want` wide beside the front door, at the far end of the wider side, or null where there is too little.
function mhBeside(K: MhKit, want: number, e = 0.15): [number, number] | null {
  const [room] = mhRooms(K, MH_CLEAR, e); if (!room) return null;
  const [a, b] = room, w = Math.min(want, b - a);
  return w < 1.6 ? null : a < K.door ? [a, a + w] : [b - w, b];
}
// The front's plan with a bay's in it.
const mhPlan = (K: MhKit, bay: MhPath | null): MhPath => bay ? [[0, 0], ...bay, [K.w, 0]] : [[0, 0], [K.w, 0]];

// The front door, at the wall: its leaf, a light over it, and its frame. `head`: 0 a plain frame, 1 a stone surround under a
// lintel, 2 a round stone arch over it.
function mhDoor(K: MhKit, q: { h?: number; light?: number; w?: number; c?: number; head?: 0 | 1 | 2; sc?: number } = {}) {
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

// ---- roofs, and what owners have done since ---------------------------------------------------------
// A garage door, w by h, its middle at t: boards or panels in colour c.
function mhGarage(K: MhKit, t: number, w: number, h: number, c: number, lit = false) {
  const { s, F } = K, y = CURB_H; K.drives.push([Math.max(0.02, t - w / 2 - 0.15), Math.min(K.w - 0.02, t + w / 2 + 0.15)]);
  mhPl(s, F, t - w / 2 - 0.12, t + w / 2 + 0.12, y, y + h + 0.12, 0.02, shade(K.plain ? K.W : K.T, 0.8));
  mhPl(s, F, t - w / 2, t + w / 2, y, y + h, 0.03, c, FACADE.SIDING + 2 * FACADE_KINDS, 0.02, 0.26, 0, 0.75);
  mhPl(s, F, t - w / 2, t + w / 2, y + h - 0.16, y + h, 0.038, shade(c, 0.45));   // (the lintel's shadow)
  if (lit) mhGlass(K, F, t - w / 2 + 0.15, t + w / 2 - 0.15, y + h - 0.62, y + h - 0.26, 0.038, "pane");
}
// Where a garage door w wide, or else a narrow one, fits on the ground floor clear of the front door: its middle and
// width, or null.
function mhGarageAt(K: MhKit, w: number): [number, number] | null {
  const l = w / 2 + 0.25, r = K.w - w / 2 - 0.25, d = K.E ? w / 2 + 0.2 + Math.max(K.E.keep[1] - K.b.door, K.b.door - K.E.keep[0]) : Math.max(2.2, w / 2 + 0.8);
  const best = K.door - l > r - K.door ? l : r;
  return Math.abs(best - K.door) >= d && l <= r ? [best, w] : w > 2.1 ? mhGarageAt(K, 2.1) : null;
}
// A gable roof over t0..t1 of face F, its ridge running back from it, its eaves at y and its ridge h higher. It starts
// `over` out from the face and ends at o1 (below 0). Its front triangle is in `fill`, its verge boards in `trim`.
function mhGable(K: MhKit, F: MhFace, t0: number, t1: number, y: number, h: number, over: number, o1: number, roof: number, trim: number, fill: number, o = 0, oe?: number) {   // (`oe`: where its eaves end, when it runs back into another roof, its ridge ending there at o1)
  const { s } = K, tm = (t0 + t1) / 2, up = F.out, b = Math.min(0.3, h * 0.2), P = (t: number, oo: number, yy: number) => mhAt(F, t, oo, yy);
  s.tri(...P(t0, o + 0.005, y), ...P(t1, o + 0.005, y), ...P(tm, o + 0.005, y + h), fill, up);
  if (oe === undefined) s.tri(...P(t0, o1, y), ...P(t1, o1, y), ...P(tm, o1, y + h), shade(K.S, 0.95), [-up[0], 0, -up[2]]);
  for (const t of [t0, t1]) {
    mhQuad(s, P(t, over, y), P(tm, over, y + h), P(tm, o1 - 0.02, y + h), P(t, (oe ?? o1) - 0.02, y), roof);
    mhQuad(s, P(t, over + 0.005, y - b * 0.2), P(tm, over + 0.005, y + h), P(tm, over + 0.005, y + h - b * 1.4), P(t + Math.sign(tm - t) * b * 0.8, over + 0.005, y - b * 0.2), trim, up);
    if (over - o > 0.15) mhQuad(s, P(t, over, y - 0.02), P(tm, over, y + h - 0.02), P(tm, o, y + h - 0.02), P(t, o, y - 0.02), shade(trim, 0.6), MH_DOWN);
  }
}
// How high over its foot something `wide` in the middle of a gable w wide and h high may reach, clear of the verge boards.
const mhUnder = (w: number, h: number, wide: number) => h * (1 - wide / w) - Math.min(0.3, h * 0.2) * 1.4;
// A flat roof's covering, and what stands on it: a skylight or a vent or two.
function mhRoof(K: MhKit, y = K.top, o0 = 0) {
  const { s, F, w, rnd } = K, d = K.b.d;
  mhFlat(s, F, [[0, o0 - 0.01], [w, o0 - 0.01], [w, -d], [0, -d]], y - 0.004, K.b.roof);   // (out to the walls and a hair under their tops, which leaves no slit along its edge)
  const f = s.mark();   // (none where a corner or a change has its own share of the triangles)
  for (let i = K.sides.length || K.b.done.length ? 0 : Math.floor(rnd() * 3); i > 0; i--) mhBox(s, F, w * (0.15 + 0.3 * i), w * (0.15 + 0.3 * i) + 0.4 + rnd() * 0.7, y - 0.03, y + 0.35 + rnd() * 0.5, -d * (0.55 + 0.3 * rnd()) - 0.5, -d * 0.5, rnd() < 0.5 ? 0x8d9296 : 0x6d5a4c, "foot");
  s.fineFrom(f);
}
// A floor added on top, `back` in from the front, from y up by h.
function mhAdded(K: MhKit, y: number, h: number, back: number) {
  const { s, b, F, w } = K, c = [0x4c5358, 0xd9d6cc, 0x8a6a4c, K.W][K.m(61, 4)], e = 0.25, front = -back;
  const r = frontRect(b.side, b.a0 + e, b.a1 - e, b.n0 + back, b.n0 + b.d - 0.4);
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, y, [{ tile: -1, floors: 1, floorH: h }], shade(c, 0.95));
  const G = mhSeg(F, e, front, w - e, front), dark = 0x2e3236, n = Math.max(2, Math.round(G.len / 1.7)), sill = Math.max(0.35, h - 2.25);
  mhPl(s, G, 0.3, G.len - 0.3, y + sill, y + h - 0.25, 0.02, dark);
  for (let i = 0; i < n; i++) { const p = (G.len - 0.7) / n; mhGlass(K, G, 0.38 + p * i, 0.32 + p * (i + 1), y + sill + 0.08, y + h - 0.33, 0.035, "pane"); }
  mhFlat(s, F, [[0.05, front + 0.6], [w - 0.05, front + 0.6], [w - 0.05, 0.35 - b.d], [0.05, 0.35 - b.d]], y + h + 0.2, K.b.roof);
  mhPl(s, F, 0.05, w - 0.05, y + h, y + h + 0.2, front + 0.6, dark); mhRear(s, F, 0.05, w - 0.05, y + h, y + h + 0.2, 0.35 - b.d, dark);
  for (const [t, i] of [[0.05, 0], [w - 0.05, 1]] as const) mhQuad(s, mhAt(F, t, front + 0.6, y + h), mhAt(F, t, 0.35 - b.d, y + h), mhAt(F, t, 0.35 - b.d, y + h + 0.2), mhAt(F, t, front + 0.6, y + h + 0.2), dark, mhFlank(b, i).out);
  mhFlat(s, F, [[0.05, front + 0.6], [w - 0.05, front + 0.6], [w - 0.05, 0.35 - b.d], [0.05, 0.35 - b.d]], y + h, 0x6c6a64, MH_DOWN);
}
// A deck on a flat roof at y, behind the front, with its rail, a table's parasol or planters.
function mhDeck(K: MhKit, y: number, o0: number, deep: number) {
  const { s, F, w } = K, m = s.mark(), glass = K.p(63, 0.5);
  mhFlat(s, F, [[0.3, o0], [w - 0.3, o0], [w - 0.3, o0 - deep], [0.3, o0 - deep]], y + 0.14, 0x9a7a58);
  for (const draw of [mhPl, mhRear]) {
    draw(s, F, 0.3, w - 0.3, y + 1.05, y + 1.17, o0, glass ? 0xb8bcbe : 0x3a3430);
    for (let i = 0; i < 4; i++) { const t = 0.3 + ((w - 0.68) * i) / 3; draw(s, F, t, t + 0.08, y, y + 1.05, o0, glass ? 0xb8bcbe : 0x3a3430); }
  }
  { const t = 0.9 + K.rnd() * (w - 2.2); mhBox(s, F, t, t + 0.7, y + 0.14, y + 0.6, o0 - 0.8, o0 - 0.25, 0x6a4a34, "foot"); s.ico(...mhAt(F, t + 0.35, o0 - 0.5, y + 0.95), 0.5, 0x4c7a40); }
  s.fineFrom(m);
}
// Solar panels: on a flat roof at y two tilted rows, or flat on a slope whose foot and top are given.
function mhSolar(K: MhKit, y: number, slope?: [MhP3, MhP3, MhP3, MhP3]) {
  const { s, F, w } = K, c = 0x1d2b48;
  if (slope) {
    const [a, b, e, f] = slope, mix = (u: number, v: number): MhP3 => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (f[i] * (1 - u) + e[i] * u) * v + (i === 1 ? 0.1 : 0)) as MhP3;
    for (const u of [0.1, 0.37]) mhQuad(s, mix(u, 0.25), mix(u + 0.25, 0.25), mix(u + 0.25, 0.85), mix(u, 0.85), c);
    return;
  }
  for (const o of [-K.b.d * 0.5, -K.b.d * 0.5 - 2.1]) {
    if (o - 1.45 < -K.b.d) continue;
    const P = (t: number, oo: number, yy: number) => mhAt(F, t, oo, yy);
    mhQuad(s, P(0.8, o, y + 0.2), P(w - 0.8, o, y + 0.2), P(w - 0.8, o - 1.4, y + 0.95), P(0.8, o - 1.4, y + 0.95), c);
    mhQuad(s, P(0.8, o - 1.4, y), P(w - 0.8, o - 1.4, y), P(w - 0.8, o - 1.4, y + 0.95), P(0.8, o - 1.4, y + 0.95), 0x8d9296, [-F.out[0], 0, -F.out[2]]);
  }
}
// The flat-roofed types' changes on top.
function mhOnTop(K: MhKit, y = K.top, o0 = 0) {
  const st = mhHas(K, "storey");
  if (st) mhAdded(K, y, 2.85, Math.min(3.4, K.b.d * 0.3) - o0);
  if (mhHas(K, "deck")) mhDeck(K, y, o0 - 0.5, st ? 2.4 : 4);
  if (mhHas(K, "solar")) mhSolar(K, st ? y + 3.05 : y);
}
const mhStoreys = (n: number, ground: number, up: number) => Array.from({ length: n }, (_, i) => (i ? up : ground));
// A dormer on a front slope: a window under a small gable `rise` high, its face at `o`, its foot at y. `back` says how far out the
// slope is at a height, which is where the dormer's sides and its roof run into it.
function mhDormer(K: MhKit, t: number, w: number, y: number, h: number, o: number, back: (y: number) => number, c: number, split?: readonly number[], rise = w * 0.36) {
  const { s, F } = K, a = t - w / 2, b = t + w / 2, e0 = Math.min(o, back(y)), e1 = back(y + h);
  mhPl(s, F, a, b, y, y + h, o, c);
  mhWin(K, mhSeg(F, a, o, b, o), w / 2, y + 0.16, w - 0.5, h - 0.26, { split });
  for (const [e, i] of [[a, 0], [b, 1]] as const) mhQuad(s, mhAt(F, e, o, y), mhAt(F, e, o, y + h), mhAt(F, e, e1, y + h), mhAt(F, e, e0, y), shade(c, 0.85), mhFlank(K.b, i).out);
  mhGable(K, F, a - 0.15, b + 0.15, y + h, rise, o + 0.18, back(y + h + rise), K.b.roof, K.T, c, o, e1);
}
// A hipped roof over the whole house, from `over` before its front to its back, its eaves at y. They stop at the line of a
// neighbour's lot, and hang over a side street.
function mhHip(K: MhKit, y: number, h: number, over: number) {
  const { s, F, w } = K, d = K.b.d, r = Math.min(w / 2, d / 2) * 0.9, P = (t: number, o: number, yy: number) => mhAt(F, t, o, yy), roof = K.b.roof, fy = 0.2;
  const e0 = K.b.flank[0] === "street" ? -0.4 : 0.01, e1 = K.b.flank[1] === "street" ? w + 0.4 : w - 0.01;
  const z = -d - 0.02, A = P(e0, over, y + fy), B = P(e1, over, y + fy), C = P(e1, z, y + fy), D = P(e0, z, y + fy), R0 = P(w / 2, over - r, y + fy + h), R1 = P(w / 2, -d + r, y + fy + h);
  s.tri(...A, ...B, ...R0, roof); s.tri(...C, ...D, ...R1, roof); mhQuad(s, A, R0, R1, D, roof); mhQuad(s, B, R0, R1, C, roof);
  mhPl(s, F, e0, e1, y, y + fy, over, K.T);
  mhFlat(s, F, [[e0, 0], [e1, 0], [e1, over], [e0, over]], y, shade(K.T, 0.5), MH_DOWN);
  for (const [e, i] of [[e0, 0], [e1, 1]] as const) { mhQuad(s, P(e, over, y), P(e, over, y + fy), P(e, z, y + fy), P(e, z, y), K.T, mhFlank(K.b, i).out); if (K.b.flank[i] !== "street") mhQuad(s, P(e, 0, y - 0.1), P(e, 0, y), P(e, z, y), P(e, z, y - 0.1), K.T, mhFlank(K.b, i).out); }   // (on a neighbour's side it runs down inside the wall)
  mhRear(s, F, e0, e1, y - 0.06, y + fy, z, K.T);
  for (const i of K.sides) mhFlat(s, F, i ? [[w, -d], [e1, -d], [e1, 0], [w, 0]] : [[e0, -d], [0, -d], [0, 0], [e0, 0]], y, shade(K.T, 0.5), MH_DOWN);
}
// A roof with its ridge along the street, its slopes falling to the front and the back from `h` over the eaves at y.
function mhRidge(K: MhKit, y: number, h: number, over: number, dormer = false) {   // (`dormer`: whether one stands on its front slope)
  const { s, F, w, b } = K, d = b.d, m = -d / 2, e = 0, P = (t: number, o: number, yy: number) => mhAt(F, t, o, yy);
  mhQuad(s, P(e, over, y), P(w - e, over, y), P(w - e, m, y + h), P(e, m, y + h), b.roof); mhQuad(s, P(e, -d, y), P(w - e, -d, y), P(w - e, m, y + h), P(e, m, y + h), b.roof);
  for (const i of [0, 1] as const) { const t = i ? w - e : e; s.tri(...P(t, over, y), ...P(t, -d, y), ...P(t, m, y + h + 0.03), b.flank[i] === "street" ? shade(K.W, 0.94) : K.S, mhFlank(b, i).out); }
  if (mhHas(K, "solar")) { const o = dormer ? -d : over; mhSolar(K, 0, [P(w, o, y), P(0, o, y), P(0, m, y + h), P(w, m, y + h)]); }
}
// A chimney at t, its middle o out (below 0), from y0 to y1.
function mhChimney(K: MhKit, t: number, o: number, y0: number, y1: number, w = 0.6) {
  if (mhHas(K, "storey")) return;   // (an added storey stands where it would)
  mhBox(K.s, K.F, t, t + w, y0, y1, o - 0.45, o + 0.45, K.mat === "brick" ? shade(K.b.wall, 0.8) : 0x8a4f3e, "foot");
  const m = K.s.mark(); mhBox(K.s, K.F, Math.max(0.02, t - 0.07), Math.min(K.w - 0.02, t + w + 0.07), y1 - 0.02, y1 + 0.14, o - 0.52, o + 0.52, 0x6f6860); mhRear(K.s, K.F, Math.max(0.02, t - 0.07), Math.min(K.w - 0.02, t + w + 0.07), y1 - 0.02, y1 + 0.14, o - 0.52, 0x5f5850); K.s.fineFrom(m);
}
// A post, w across, from y0 to y1, its face at o.
function mhPost(K: MhKit, t: number, w: number, y0: number, y1: number, o: number, c: number) {
  const { s, F } = K; mhPl(s, F, t, t + w, y0, y1, o, c); mhRear(s, F, t, t + w, y0, y1, o - w, shade(c, 0.8));
  for (const [e, i] of [[t, 0], [t + w, 1]] as const) mhQuad(s, mhAt(F, e, o, y0), mhAt(F, e, o - w, y0), mhAt(F, e, o - w, y1), mhAt(F, e, o, y1), shade(c, 0.86), mhFlank(K.b, i).out);
}
// An awning of canvas or striped aluminium over a window whose head is at y.
function mhAwning(K: MhKit, F: MhFace, t: number, w: number, y: number, c: number) {
  const out = mhOut(K, 0.7, y - 0.5), { s } = K;
  if (out < 0.35 || Math.abs(t - K.door) < w / 2 + 1.1 && y < K.gf + 3.6) return;
  const a = t - w / 2, b = t + w / 2, A = mhAt(F, a, 0.05, y + 0.12), B = mhAt(F, b, 0.05, y + 0.12), C = mhAt(F, b, out, y - 0.3), D = mhAt(F, a, out, y - 0.3);
  mhQuad(s, A, B, C, D, c); mhPl(s, F, a, b, y - 0.48, y - 0.3, out, shade(c, 0.8));
  s.tri(...A, ...D, ...mhAt(F, a, 0.05, y - 0.3), shade(c, 0.7), mhFlank(K.b, 0).out); s.tri(...B, ...C, ...mhAt(F, b, 0.05, y - 0.3), shade(c, 0.7), mhFlank(K.b, 1).out);
}
const mhAwningColour = (K: MhKit) => [K.b.accent, 0xe4e4dc, 0x4f7f6a][K.m(66, 3)];

// ---- the kit --------------------------------------------------------------------------------------
// It starts a house: works out its storeys (`hs`, each one's height), and draws its solid body and its walls' surface.
// A front that was redone has cement stone over brick (Formstone), and over wood pale metal siding. `lee` shades the wall about an entrance that is under
// the building's own porches.
function mhStart(b: Building, g: Batch, s: Batch, rnd: Rand, hs: number[], lee = 1): MhKit {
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
// Windows up a flank on a street, w by h over their sills, about every `every` m, clear of the corner by `from`.
function mhSideWindows(K: MhKit, i: number, every: number, w: number, h: number, sill: number, q: MhWin = {}, from = 0.8) {
  const G = mhFlank(K.b, i), n = Math.max(1, Math.round((K.b.d - from - 0.6) / every));
  for (let f = 0; f + 1 < K.y.length; f++) mhRow(K, G, from, K.b.d - 0.6, n, (f ? K.y[f] : K.gf) + sill, w, h, q);
}
// The front yard of a house set back from the pavement: grass, a path to the door, and by model a low wall, a hedge or an
// iron fence along it, open at the path and before a garage.
function mhYard(K: MhKit) {
  const { g, s, F, w, rnd } = K, n0 = K.b.n0, y = CURB_H;
  if (n0 < 1.2) return;
  const o = n0 - 0.05, P = (t0: number, t1: number, c: number) => mhFlat(g, F, [[t0, 0.01], [t1, 0.01], [t1, o], [t0, o]], y + 0.02, c);
  const { E, b } = K, side = E?.kind === ENTRY.side, way = E ? E.lane : 0.7, open: readonly [number, number] = side ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [K.door - way, K.door + way], gate = E ? Math.max(1.18, way + 0.2) : 1.18;
  const grass = [0x6f8a4e, 0x7d8f52, 0x86865a][K.m(70, 3)], p0 = Math.max(0.02, open[0]), p1 = Math.min(w - 0.02, open[1]);
  // (Side by side at one height, under the top of the doorstep that doors.ts lays.)
  for (const [e0, e1] of [[0.02, p0], [p1, w - 0.02]]) {
    for (const [t0, t1] of besides(e0, e1, K.drives)) P(t0, t1, grass);
    for (const [t0, t1] of K.drives) if (Math.min(t1, e1) > Math.max(t0, e0)) P(Math.max(t0, e0), Math.min(t1, e1), 0xa39f96);
  }
  if (!E || side) P(p0, p1, 0xb0aaa0);   // (drawEntry lays an entrance's path)
  const kind = K.m(71, 4), f0 = s.mark();
  for (const [t0, t1] of [[0.07, side ? open[0] : K.door - gate], [side ? open[1] : K.door + gate, w - 0.07]]) {
    if (t1 - t0 < 0.3) continue;
    const left = besides(t0, t1, K.drives);
    for (const [a, e] of left) {
      if (e - a < (K.drives.length ? 1.6 : 0.3)) continue;   // (no stub beside a drive)
      if (kind === 0) mhBox(s, F, a, e, y, y + 0.55, o - 0.3, o - 0.05, K.b.mat === "brick" ? shade(K.b.wall, 0.8) : 0xa39c90, "foot");
      else if (kind === 1) mhBox(s, F, a, e, y, y + 0.9, o - 0.6, o - 0.08, 0x44663a, "foot");
      else if (kind === 2) { mhPl(s, F, a, e, y + 0.82, y + 0.9, o - 0.1, 0x2c3032); for (let k = Math.round((e - a) / 0.8), i = 0; i <= k; i++) { const t = a + ((e - a - 0.06) * i) / k; mhPl(s, F, t, t + 0.06, y, y + 0.82, o - 0.1, 0x2c3032); } }
    }
    if (kind !== 2 && rnd() < 0.7) {
      const r = 0.4 + rnd() * 0.3, t = t0 + r + rnd() * Math.max(0, t1 - t0 - 2 * r);
      if (t1 - t0 <= 2 * r || n0 <= 2) continue;
      const c = [0x4c7440, 0x6b8a48, 0x8a6a74, 0x3e5f3c][Math.floor(rnd() * 4)], turn = rnd() * 3, at = standClear(t, r, left);
      if (at !== null) s.ico(...mhAt(F, at, 0.75, y + r * 0.7), r, c, 0.9, turn);
    }
  }
  s.fineFrom(f0);
}

// ---- the types -----------------------------------------------------------------------------------
type MhDraw = BuildingType["draw"];

// The mill's own housing: two low storeys of plain brick, small windows under stone lintels, and a low roof along the street that
// joins the next house's, or by model a plain parapet.
const mhCompanyRow: MhDraw = (b, g, s, rnd) => {
  const K = mhStart(b, g, s, rnd, [2.9, 2.6]), { F, w, y, top } = K, cap = K.m(10, 4), head = ([1, 2, 1] as const)[K.m(11, 3)], hc = head === 2 && K.p(12, 0.6) ? shade(K.W, 0.7) : K.T;
  const q: MhWin = { head, hc, sill: true, frame: 0.07 }, rooms = mhRooms(K, 0.75, 0.2), many = K.p(13, 0.6), cols = rooms.map(([a, e]) => e - a > 3 && many ? 2 : 1), ww = cols[0] === 2 ? 0.8 : 0.95;
  const row = (i: number, y0: number, h: number) => mhRow(K, F, ...rooms[i], cols[i], y0, K.E ? Math.min(ww, (rooms[i][1] - rooms[i][0]) / cols[i] - 0.42) : ww, h, q);
  if (K.p(14, 0.5) && !K.plain) mhSplit(0.01, w - 0.01, CURB_H, K.gf + 0.5, mhKeep(K), (a, e, ya, ye) => mhPl(s, F, a, e, ya, ye, 0.008, shade(K.T, 0.8)));   // (a stone footing)
  mhDoor(K, { h: 2.05, light: 0.3, w: 0.95 });
  if (!K.plain && !K.E) { const e = 0.72, yy = CURB_H + 2.05 + 0.48; if (head === 1) mhPl(s, F, K.door - e, K.door + e, yy, yy + 0.24, 0.024, hc); else mhArch(s, F, K.door - e, K.door + e, yy, 0.32, 0.026, hc); }
  rooms.forEach((_, i) => row(i, K.gf + 0.95, 1.4)); mhCellar(K, rooms);
  const [us, uh] = cap === 2 ? [0.75, 1.25] : head === 2 ? [0.7, 1.05] : [0.75, 1.12];   // (their heads keep under the gutter)
  mhWin(K, F, K.door, y[1] + us, ww, uh, q); rooms.forEach((_, i) => row(i, y[1] + us, uh));
  if (mhHas(K, "awning")) { const c = mhAwningColour(K); mhAwning(K, F, K.door, 1.25, y[1] + 2.05, c); rooms.forEach(([a, e], k) => { for (let i = 0; i < cols[k]; i++) mhAwning(K, F, a + ((e - a) * (i + 0.5)) / cols[k], 1.25, y[1] + 2.05, c); }); }
  const turn = [b.flank[0] === "street" ? 0.2 : 0, b.flank[1] === "street" ? 0.2 : 0] as const;
  if (cap === 2) {   // a parapet with courses of brick stepped out under its coping
    mhParapet(K, F, 0, w, top, 0.75);
    if (!K.plain) { mhCrown(K, F, mhPlan(K, null), top + 0.28, top + 0.5, 0.09, shade(K.W, 0.82)); const m = s.mark(); for (let i = 0; i < 8; i++) { const t = 0.15 + ((w - 0.55) * i) / 7; mhPl(s, F, t, t + 0.25, top + 0.04, top + 0.28, 0.06, shade(K.W, 0.7)); } s.fineFrom(m); }
    mhCrown(K, F, mhPlan(K, null), top + 0.6, top + 0.78, 0.14, K.plain ? 0xb9b6ac : K.T); mhRoof(K); mhChimney(K, K.left ? 0.05 : w - 0.65, -b.d * 0.4, top, top + 1.7);
    if (mhHas(K, "solar")) mhSolar(K, top);
  } else {
    const h = b.d * (0.25 + 0.05 * K.m(15, 2));
    mhRidge(K, top, h, 0.24, cap === 3); mhCrown(K, F, mhPlan(K, null), top - 0.17, top - 0.01, 0.22, cap ? K.T : 0x5c5a56, turn);   // (its gutter)
    if (cap === 3) mhDormer(K, K.left ? w * 0.36 : w * 0.64, 1.3, top + 0.42, 1.05, -0.62, (yy) => 0.24 - ((yy - top) * (b.d / 2 + 0.24)) / h, K.mat === "brick" ? 0xb9b2a2 : K.W);
    mhChimney(K, K.left ? 0.05 : w - 0.65, -b.d / 2, top + h - 0.6, top + h + 0.95);
  }
  for (const i of K.sides) { mhSideWindows(K, i, 4, 0.85, 1.25, 0.85, q); if (cap === 2) mhParapet({ ...K, W: b.wall, mat: b.mat }, mhFlank(b, i), 0.32, b.d, top, 0.6); }
};

// Steps of brick up to a flat top over t0..t1 of the front, each under a coping: a gable from y.
function mhSteps(K: MhKit, t0: number, t1: number, y: number, o: number) {
  const { s, F } = K, m = (t0 + t1) / 2, e = (t1 - t0) / 2, h = 0.72;
  for (let i = 0; i < 3; i++) {
    const r = e * [1, 0.66, 0.3][i], in1 = e * [0.66, 0.3, 0][i], y0 = y + i * h;
    mhSkin(s, mhSeg(F, m - r, o, m + r, o), 0, 2 * r, y0, y0 + h, 0, K.W, K.mat);
    mhQuad(s, mhAt(F, m - r, -0.3, i ? y0 + 0.08 : y0), mhAt(F, m + r, -0.3, i ? y0 + 0.08 : y0), mhAt(F, m + r, -0.3, y0 + h + 0.08), mhAt(F, m - r, -0.3, y0 + h + 0.08), shade(K.W, 0.85), [-F.out[0], 0, -F.out[2]]);
    for (const [k, j] of [[-1, 0], [1, 1]] as const) {
      const a = m + k * r, c = m + k * in1; mhQuad(s, mhAt(F, a, o, y0), mhAt(F, a, -0.3, y0), mhAt(F, a, -0.3, y0 + h), mhAt(F, a, o, y0 + h), shade(K.W, 0.86), mhFlank(K.b, j).out);
      if (i < 2 || k < 0) { const x0 = i < 2 ? Math.min(a, c) : m - r, x1 = i < 2 ? Math.max(a, c) : m + r; mhPl(s, F, x0, x1, y0 + h - 0.06, y0 + h + 0.08, o + 0.06, K.T); mhFlat(s, F, [[x0, -0.3], [x1, -0.3], [x1, o + 0.06], [x0, o + 0.06]], y0 + h + 0.08, K.T); }
    }
  }
}
// A storey behind a steep slate slope over the front, h high from y, with a dormer at each place in `at`. (Its side and back walls, 1 cm in, reach down behind the walls below.)
function mhMansard(K: MhKit, y: number, h: number, at: readonly number[]) {
  const { s, F, w, b } = K, d = b.d, back = 0.75, e = 0.01, P = (t: number, o: number, yy: number) => mhAt(F, t, o, yy), roof = b.roof;
  mhQuad(s, P(e, 0, y), P(w - e, 0, y), P(w - e, -back, y + h), P(e, -back, y + h), roof, F.out);
  for (const i of [0, 1] as const) { const t = i ? w - e : e, c = b.flank[i] === "street" ? K.b.wall : K.S; mhQuad(s, P(t, (back * 0.18) / h, y - 0.18), P(t, -d, y - 0.18), P(t, -d, y + h), P(t, -back, y + h), c, mhFlank(b, i).out); }
  mhQuad(s, P(e, -d + 0.01, y - 0.18), P(w - e, -d + 0.01, y - 0.18), P(w - e, -d + 0.01, y + h), P(e, -d + 0.01, y + h), shade(K.S, 0.95), [-F.out[0], 0, -F.out[2]]);
  mhFlat(s, F, [[e, -back], [w - e, -back], [w - e, -d + 0.01], [e, -d + 0.01]], y + h, 0x5a5c5c);
  mhPl(s, F, e, w - e, y + h - 0.02, y + h + 0.16, -back + 0.06, K.T);
  for (const t of at) mhDormer(K, t, 1.35, y + 0.2, 1.3, -0.06, (yy) => (-back * (yy - y)) / h, K.T);
}

// The better townhouse: tall windows on a flat, bowed or canted front of brick or stone, under a cornice of pressed metal, courses of
// brick, a slate mansard or a stepped gable.
const mhBrickRow: MhDraw = (b, g, s, rnd) => {
  const K = mhStart(b, g, s, rnd, b.floors > 2 ? [3.75, 3.45, 3.05] : [3.75, 3.4]), { F, w, y, top } = K, n = b.floors;
  const form = K.m(10, 5), cap = K.plain ? 4 : K.m(11, 4), head = ([1, 2, 1] as const)[K.m(12, 3)], base = K.p(13, 0.55), door = ([1, 2, 1] as const)[K.m(14, 3)];
  const q: MhWin = { head, hc: head === 2 && K.p(15, 0.4) ? shade(K.W, 0.68) : K.T, sill: true }, hT = Math.min(1.75, y[n] - y[n - 1] - 1.25 - (head === 2 ? 0.22 : 0) - (cap === 2 ? 0.12 : 0));   // (hT: the top windows', whose heads keep under the crown)
  const span = form < 2 ? null : mhBeside(K, Math.min(3.1, w * 0.56)), low = b.n0 > 0.5, y0 = low ? CURB_H : Math.max(CURB_H + 3.62, y[1] - 0.1), ph = cap === 1 ? 0.8 : cap === 0 ? 0.6 : cap === 4 ? 0.5 : 0;
  if (base && !K.plain) mhBase(K, 0.95, lerpColor(K.T, K.W, 0.15), "stone");
  mhDoor(K, { h: 2.4, light: door === 2 ? 0 : 0.5, head: door });
  const rooms = mhRooms(K, 0.95, 0.2), hc = K.door, sash = ([a, e]: readonly [number, number], ww: number, over: number) => { const c = e - a > over ? 2 : 1; mhRow(K, F, a, e, c, K.gf + 1.2, K.E ? Math.min(ww, (e - a) / c - 0.42) : ww, 1.95, q); };
  mhCellar(K, span && low ? rooms.slice(1) : rooms);
  let bay: MhPath | null = null;
  if (span) {
    const shape = (["bow", "cant", "square"] as const)[form - 2], out = mhOut(K, shape === "square" ? 0.55 : 0.75, y0);
    const at = K.y.slice(low ? 0 : 1, n).map((yy, i, a) => ({ y: yy === CURB_H ? K.gf + 1.2 : yy + 0.8, h: yy === CURB_H ? 1.95 : i === a.length - 1 ? hT : 1.85 }));
    bay = mhBay(K, F, span[0], span[1], y0, top + ph, at, { shape, out, split: shape === "square" ? MH_TRIPLE : undefined, win: { ...q, head: shape === "bow" ? 1 : head }, cap: cap === 2 || cap === 3 ? K.T : shade(K.W, 0.8) });
    if (low && base && !K.plain) mhBand(K, F, bay, CURB_H, K.gf + 0.95, 0.012, lerpColor(K.T, K.W, 0.15));
    for (let i = 1; i < n; i++) mhWin(K, F, Math.max(0.75, Math.min(w - 0.75, hc)), y[i] + 0.8, 0.95, i === n - 1 ? hT : 1.85, q);
    if (!low) sash(rooms[0], 0.95, 2.6);
    for (const R of rooms.slice(1)) sash(R, 0.95, 2.6);
    const m = span[0] < hc ? (hc + 0.75 + w - 0.2) / 2 : (0.2 + hc - 0.75) / 2;   // (upstairs, beyond a door near the middle)
    if (K.E && Math.abs(m - hc) > 1.4) for (let i = 1; i < n; i++) mhWin(K, F, m, y[i] + 0.8, 0.8, i === n - 1 ? hT : 1.85, q);
  } else {
    const cols = w > 6.3 ? 3 : 2;
    for (const R of rooms) { const [a0, a1] = R; if (form === 1 && a1 - a0 > 2.4) mhWin(K, F, (a0 + a1) / 2, K.gf + 1.1, Math.min(2.6, a1 - a0 - 0.5), 2, { ...q, head: 1, split: MH_TRIPLE }); else sash(R, 1, 2.7); }
    for (let i = 1; i < n; i++) mhRow(K, F, 0.25, w - 0.25, cols, y[i] + 0.8, cols === 2 ? 1.1 : 0.95, i === n - 1 ? hT : 1.85, q);
  }
  const plan = mhPlan(K, bay), turnBy = (p: number) => [b.flank[0] === "street" ? p : 0, b.flank[1] === "street" ? p : 0] as const;
  if (!K.plain && K.p(16, 0.5)) mhBand(K, F, plan, y[1] + 0.1, y[1] + 0.3, 0.014, K.T);   // (a stone course between the storeys)
  if (ph) mhParapet(K, F, 0, w, top, ph);
  if (cap === 0) {   // pressed metal: a deep cornice over a frieze and brackets
    const p = 0.5, c = K.p(17, 0.4) ? lerpColor(b.accent, K.T, 0.25) : K.T;
    mhBand(K, F, plan, top - 0.05, top + ph - 0.25, 0.04, shade(c, 0.9)); mhCrown(K, F, plan, top + ph - 0.25, top + ph + 0.1, p, c, turnBy(p));
    if (!bay) mhBrackets(K, F, 0, w, top + ph - 0.25, p * 0.8, 5, c, 0.55);
    for (const i of K.sides) mhCrown(K, mhFlank(b, i), [[0, 0], [b.d, 0]], top + ph - 0.25, top + ph + 0.1, p, c);
  } else if (cap === 1) {   // courses of brick stepped out, under a stone coping
    const c = shade(K.W, 0.8); mhBand(K, F, plan, top + 0.02, top + 0.2, 0.05, c); mhCrown(K, F, plan, top + 0.2, top + 0.42, 0.16, shade(K.W, 0.9), turnBy(0.16)); mhCrown(K, F, plan, top + ph - 0.04, top + ph + 0.12, 0.08, K.T, turnBy(0.08));
    if (!bay) { const e = w * 0.24; mhBox(s, F, w / 2 - e, w / 2 + e, top + ph + 0.12, top + ph + 0.6, -0.3, 0.02, K.W, "foot"); mhBox(s, F, w / 2 - e - 0.08, w / 2 + e + 0.08, top + ph + 0.6, top + ph + 0.74, -0.34, 0.1, K.T); mhRear(s, F, w / 2 - e - 0.08, w / 2 + e + 0.08, top + ph + 0.6, top + ph + 0.74, -0.34, shade(K.T, 0.8)); }
  } else if (cap === 2) {
    const m = span ? (span[0] + span[1]) / 2 : w / 2; mhCrown(K, F, plan, top - 0.2, top + 0.1, 0.32, K.T, turnBy(0.32));
    mhMansard(K, top + 0.1, 2.1, !bay && w > 5.6 ? [w * 0.27, w * 0.73] : [Math.max(0.9, Math.min(w - 0.9, m))]);
  } else if (cap === 3) {
    const [t0, t1] = bay ? [bay[1][0], bay[bay.length - 2][0]] : [w * 0.14, w * 0.86], o = bay && form === 4 ? bay[1][1] : 0;
    mhParapet(K, F, 0, w, top, 0.42); mhCrown(K, F, bay && !o ? [[0, 0], [w, 0]] : plan, top + 0.4, top + 0.55, 0.08, K.T, turnBy(0.08)); mhSteps(K, t0, t1, top + 0.55, o);
    mhWin(K, mhSeg(F, t0, o, t1, o), (t1 - t0) / 2, top + 0.85, 0.7, 0.75, { frame: 0.08 });
  } else mhCrown(K, F, plan, top + ph - 0.05, top + ph + 0.1, 0.06, 0xb9b6ac, turnBy(0.06));
  if (mhHas(K, "awning")) for (const t of bay ? [hc] : [w * 0.25, w * 0.75]) mhAwning(K, F, t, 1.4, y[1] + 2.7, mhAwningColour(K));
  for (const i of K.sides) {
    mhSideWindows(K, i, n > 2 ? 6.5 : 4.8, 0.95, 1.75, 0.9, { ...q, head: n > 2 ? 0 : head });
    if (cap !== 2) { const B = { ...K, W: b.wall, mat: b.mat }; mhParapet(B, mhFlank(b, i), 0.32, b.d, top, 0.45); }
  }
  if (cap !== 2) { mhRoof(K); mhChimney(K, K.left ? w - 0.7 : 0.1, -b.d * (mhHas(K, "deck") ? 0.75 : 0.28), top, top + 1.8); mhOnTop(K); }
};

// A wooden three-flat: a stack of porches on posts over all its front, or over the door's half beside a full-height bay, under a flat
// roof with a bracketed cornice or a low gable.
const mhThreeDecker: MhDraw = (b, g, s, rnd) => {
  const stands = b.n0 > 1.35, K = mhStart(b, g, s, rnd, [stands ? 3.5 : 4.1, 3, 3], 0.8), { F, w, y, top, E } = K, lay = K.m(10, 4), gabled = K.p(11, 0.35), solid = K.p(12, 0.6);
  // (A stack over the door's half only, where the door is well inside that half. A deep landing before the door is the lowest porch's floor.)
  const full = lay < 2 || !!E && (K.left ? w - K.door : K.door) > w * 0.5 - E.lane - 0.45, land = E?.kind === ENTRY.stoop && E.steps && E.way!.land > 1 ? E.way!.land : 0;
  const po = stands ? land || Math.min(2.1, b.n0 - 0.4) : Math.min(1.1, b.n0 + 0.86), half = w * 0.5, q: MhWin = { frame: 0.13, c: K.plain ? undefined : K.T };
  const [p0, p1] = full ? [0.02, w - 0.02] : K.left ? [w - half, w - 0.02] : [0.02, half], dark = shade(K.W, 0.8), railC = K.p(13, 0.5) ? K.T : shade(K.W, 0.92);
  if (!K.plain && K.p(14, 0.4)) mhFrontSkin(s, F, 0.01, w - 0.01, y[1] - 0.3, 0.004, lerpColor(K.W, shade(K.W, 0.6), 0.7), "wood", mhKeep(K));
  mhFrontSkin(s, F, p0, p1, top, 0.008, dark, "wood", mhKeep(K));   // (the wall in the porches' shade)
  // The wall behind the porches, and the bay or the windows beside them.
  mhDoor(K, { h: 2.15, light: 0.35 });
  if (full) {
    const rooms = mhRooms(K, 0.85, 0.3), row = (y0: number, h: number) => { for (const [a, e] of rooms) { const c = K.E && e - a < 2.7 ? 1 : 2; mhRow(K, F, a, e, c, y0, K.E ? Math.min(1, (e - a) / c - 0.35) : 1, h, q); } };
    row(K.gf + 0.95, 1.55); if (!land) mhCellar(K, rooms);
    for (let i = 1; i < 3; i++) { mhWin(K, F, K.door, y[i] + 0.12, 0.95, 2.1, { ...q, kind: "pane" }); row(y[i] + 0.8, 1.5); }
  } else {
    const e = K.left ? p0 - 0.12 : p1 + 0.12, [lo, hi] = mhBy(K, MH_CLEAR), [t0, t1] = K.left ? [0.15, Math.min(e, lo)] : [Math.max(e, hi), w - 0.15];
    for (let i = 1; i < 3; i++) { const m = (p0 + p1) / 2, u = (p1 - p0) * 0.24; mhWin(K, F, K.left ? m + u : m - u, y[i] + 0.12, 0.95, 2.1, { ...q, kind: "pane" }); mhWin(K, F, K.left ? m - u : m + u, y[i] + 0.8, 1, 1.5, q); }
    const y0 = stands ? CURB_H : CURB_H + 3.62, square = lay === 3;
    mhBay(K, F, t0, t1, y0, top - 0.02, mhLevels(K, stands ? 0 : 1, 3, 0.8, 1.6), { shape: square ? "square" : "cant", out: mhOut(K, square ? 0.6 : 0.85, y0), split: square ? MH_TRIPLE : MH_PAIR, win: q, cap: K.T });
    if (!stands) mhWin(K, F, (t0 + t1) / 2, K.gf + 1.1, 1.5, 1.6, { ...q, split: MH_PAIR });
  }
  // The porches: each floor's deck and its rail, and posts from the ground, but none before the door.
  const posts = full ? 4 : 2, pw = K.plain ? 0.12 : 0.2, clear = (E ? Math.max(1.1, E.lane + 0.2) : 1.1) + pw / 2;
  const at = (i: number) => {   // (just inside the decks' ends, and an entrance's inner posts moved from before it)
    const t = p0 + 0.012 + ((p1 - p0 - pw - 0.024) * i) / (posts - 1), off = t + pw / 2 - K.door;
    return E && i > 0 && i < posts - 1 && Math.abs(off) < clear ? K.door + (off < 0 ? -clear : clear) - pw / 2 : t;
  };
  for (let i = 1; i < 3; i++) {
    mhBox(s, F, p0, p1, y[i] - 0.24, y[i], 0.01, po, K.T);
    if (solid) { mhPl(s, F, p0, p1, y[i], y[i] + 0.88, po - 0.02, railC); mhRear(s, F, p0, p1, y[i], y[i] + 0.88, po - 0.12, shade(railC, 0.8)); mhFlat(s, F, [[p0, po - 0.02], [p1, po - 0.02], [p1, po - 0.12], [p0, po - 0.12]], y[i] + 0.88, K.T); }
    else {
      mhPl(s, F, p0, p1, y[i] + 0.8, y[i] + 0.92, po - 0.04, K.T); mhRear(s, F, p0, p1, y[i] + 0.8, y[i] + 0.92, po - 0.06, shade(K.T, 0.8));
      const m = s.mark(), k = Math.round((p1 - p0) / 0.7); for (let j = 0; j <= k; j++) { const t = p0 + ((p1 - p0 - 0.08) * j) / k; mhPl(s, F, t, t + 0.08, y[i], y[i] + 0.8, po - 0.05, K.T); } s.fineFrom(m);
    }
    for (const [e, G] of [[p0 + 0.02, 0], [p1 - 0.02, 1]] as const) for (const sg of [0, 1]) mhQuad(s, mhAt(F, e, 0.02, y[i] + (solid ? 0 : 0.78)), mhAt(F, e, po - 0.1, y[i] + (solid ? 0 : 0.78)), mhAt(F, e, po - 0.1, y[i] + 0.88), mhAt(F, e, 0.02, y[i] + 0.88), solid ? shade(railC, 0.85) : K.T, mhFlank(b, sg ? 1 - G : G).out);
  }
  const head = gabled && full ? top : top - 0.02;
  for (let j = 0; j < posts; j++) {
    const t = at(j), near = Math.abs(t + pw / 2 - K.door) < clear - 0.001;
    mhPost(K, t, pw, y[1], head, po - 0.12, K.T);
    if (!stands) continue;
    if (!near) mhPost(K, t, pw, CURB_H, y[1] - 0.24, po - 0.12, K.T);
    else if (Math.abs((j ? p1 - 0.04 : p0 + 0.04) - K.door) > (E ? E.lane + 0.17 : 1.135)) mhPost(K, j ? p1 - 0.08 : p0, 0.08, CURB_H, y[1] - 0.24, po - 0.12, K.T);   // (a slim post, as far from the door as the lot goes)
  }
  if (stands && full) {
    const e = Math.max(1.25, E ? E.lane + 0.2 : 0), floor = land ? K.gf : CURB_H;
    for (const [r0, r1] of E ? [[p0, K.door - e], [K.door + e, p1]] : [K.left ? [p0, K.door - e] : [K.door + e, p1]]) if (!E || r1 - r0 > 0.5) mhBox(s, F, r0, r1, floor, floor + 0.95, po - 0.1, po - 0.02, solid ? railC : shade(K.T, 0.8), "foot");
  }
  if (land) for (const [a, e] of [[p0 + 0.03, K.door - E!.lane - 0.13], [K.door + E!.lane + 0.13, p1 - 0.03]]) if (e - a > 0.1) mhBox(s, F, a, e, CURB_H, K.gf - 0.006, 0.01, po, shade(K.T, 0.72));
  // The roof.
  const over = Math.min(b.n0 + 0.86, po + 0.28);
  if (gabled) {
    const h = w * 0.2, face = full ? po - 0.02 : 0;
    if (full) mhBox(s, F, 0.01, w - 0.01, top, top + 0.24, 0, po, K.T); else mhBox(s, F, p0, p1, top - 0.02, top + 0.22, 0.01, po, K.T);
    mhGable(K, F, 0, w, top + 0.24, h, full ? over : Math.min(b.n0 + 0.88, 0.95), -b.d, b.roof, K.T, shade(K.W, 0.9), face);
    for (const i of [0, 1] as const) mhQuad(s, mhAt(F, i ? w : 0, 0, top), mhAt(F, i ? w : 0, -b.d, top), mhAt(F, i ? w : 0, -b.d, top + 0.24), mhAt(F, i ? w : 0, 0, top + 0.24), K.S, mhFlank(b, i).out);
    mhRear(s, F, 0, w, top, top + 0.24, -b.d, K.S);
    if (!full) mhPl(s, F, 0.01, w - 0.01, top - 0.02, top + 0.24, 0.004, K.T);
    const ww = h > 1.4 ? 1.3 : 0.9; mhWin(K, mhSeg(F, 0, face, w, face), w / 2, top + 0.4, ww, Math.max(0.24, Math.min(0.75, mhUnder(w, h, ww + 0.18) - 0.25)), { ...q, split: MH_PAIR, frame: 0.09 });
    if (mhHas(K, "solar")) mhSolar(K, 0, [mhAt(F, w, -2, top + 0.24), mhAt(F, w, -b.d, top + 0.24), mhAt(F, w / 2, -b.d, top + 0.24 + h), mhAt(F, w / 2, -2, top + 0.24 + h)]);
  } else {
    const ph = 0.45, p = 0.5;
    if (full) { mhBox(s, F, 0.01, w - 0.01, top, top + ph, -0.25, over, K.T); mhRear(s, F, 0.01, w - 0.01, top, top + ph, -0.25, shade(K.T, 0.8)); if (!K.plain) mhBrackets(K, mhSeg(F, 0, po - 0.12, w, po - 0.12), 0.02, w - 0.02, top, 0.3, 5, shade(K.T, 0.92), 0.4); }
    else {
      mhBox(s, F, p0, p1, top - 0.02, top + 0.2, 0.01, po, K.T);
      mhParapet(K, F, 0, w, top, ph); mhCrown(K, F, [[0, 0], [w, 0]], top + ph - 0.2, top + ph + 0.1, Math.min(b.n0 + 0.88, 1.05), K.T, [b.flank[0] === "street" ? p : 0, b.flank[1] === "street" ? p : 0]);
      if (!K.plain) mhBrackets(K, F, 0, w, top + ph - 0.2, 0.6, 5, K.T, 0.4);
    }
    for (const i of K.sides) mhCrown(K, mhFlank(b, i), [[0, 0], [b.d, 0]], top - 0.02, top + ph + 0.04, 0.4, K.T);
    mhRoof(K); mhOnTop(K);
  }
  for (const i of K.sides) mhSideWindows(K, i, 6.5, 1, 1.5, 0.85, q);
  mhYard(K);
};

// A brick or stone two- or three-flat: a canted or squared bay of windows its full height, stone sills run right across, and a parapet
// with a stone cap, steps, a tiled skirt or a thin cornice.
const mhTwoFlat: MhDraw = (b, g, s, rnd) => {
  const K = mhStart(b, g, s, rnd, b.floors > 2 ? [3.85, 3.2, 3.2] : [3.85, 3.35]), { F, w, y, top } = K, n = b.floors, late = b.year > 1914;
  const shape: MhShape = K.p(10, 0.5) ? "cant" : "square", cap = K.m(11, 4), sun = K.p(12, late ? 0.6 : 0.25), low = b.n0 > 0.5, y0 = low ? CURB_H : Math.max(CURB_H + 3.62, y[1] - 0.15), stone = lerpColor(K.T, 0xb8ae9c, 0.25);
  const q: MhWin = { head: 1, sill: false, frame: 0.09 }, span = mhBeside(K, w * 0.56, 0.25), ph = [0.85, 0.6, 0.7, 0.55][cap];
  if (!K.plain) mhBase(K, 1.2, stone, "stone");
  mhDoor(K, { h: 2.3, light: 0.5, head: K.p(13, 0.3) ? 2 : 1, w: 1.05 });
  const at = K.y.slice(low ? 0 : 1, n).map((yy) => ({ y: yy === CURB_H ? K.gf + 1.4 : yy + 0.85, h: yy === CURB_H ? 1.85 : 1.75 }));
  let bay: MhPath | null = null;
  if (span) {
    const out = mhOut(K, shape === "cant" ? 0.85 : 0.6, y0);
    bay = mhBay(K, F, span[0], span[1], y0, cap === 2 && !K.plain ? top - 0.1 : top + ph, at, { shape, out, split: sun ? (n > 2 ? MH_TRIPLE : [0.25, 0.25, 0.25, 0.25]) : shape === "square" ? MH_TRIPLE : span[1] - span[0] > 3.3 ? MH_PAIR : undefined, win: q, cap: shade(K.W, 0.8) });
    if (low && !K.plain) mhBand(K, F, bay, CURB_H, K.gf + 1.2, 0.012, stone);
  }
  const rooms = mhRooms(K, 1, 0.3), far = rooms[1];   // (`far`: beyond a door near the middle)
  for (const [a, d] of span && low ? rooms.slice(1) : rooms) if (d - a > 1.2) mhWin(K, F, (a + d) / 2, K.gf + 1.4, Math.min(2.6, d - a - 0.4), 1.7, { ...q, split: d - a > 2 ? MH_TRIPLE : undefined });
  mhCellar(K, span && low ? rooms.slice(1) : rooms);
  // The door's side: a window to each flat, or between the floors the stair's.
  const c0 = K.left ? (span ? span[1] : w * 0.55) : 0, c1 = K.left ? w : span ? span[0] : w * 0.45, m = (c0 + c1) / 2, stair = K.p(14, 0.4);
  for (let i = 1; i < n; i++) {
    if (span && far) for (const t of [K.door, (far[0] + far[1]) / 2]) mhWin(K, F, t, y[i] + 0.85, 1.05, 1.75, q);
    else if (stair && c1 - c0 < 3.6) { if (i > 1 || n < 3) mhWin(K, F, m, y[i] + 0.55, 0.8, 1.9, { ...q, sill: true, head: 2, hc: K.T }); else mhWin(K, F, m, y[i] + 0.9, 1.1, 1.6, { ...q, sill: true }); }
    else if (!span) mhRow(K, F, 0.3, w - 0.3, 2, y[i] + 0.85, 1.9, 1.75, { ...q, split: MH_PAIR, sill: true });
    else mhRow(K, F, c0, c1, c1 - c0 > 3.4 ? 2 : 1, y[i] + 0.85, 1.05, 1.75, q);
  }
  const plan = mhPlan(K, bay);
  if (!K.plain && (span && far || !(stair && c1 - c0 < 3.6))) for (let i = 1; i < n; i++) mhBand(K, F, plan, y[i] + 0.55, y[i] + 0.74, 0.03, K.T);
  mhParapet(K, F, 0, w, top, ph);
  const turnBy = (p: number) => [b.flank[0] === "street" ? p : 0, b.flank[1] === "street" ? p : 0] as const;
  if (K.plain) mhCrown(K, F, plan, top + ph - 0.05, top + ph + 0.12, 0.06, 0xb9b6ac);
  else {
    if (cap !== 2) mhBand(K, F, plan, top - 0.1, top + 0.08, 0.03, K.T);
    if (cap === 0) mhCrown(K, F, plan, top + ph - 0.05, top + ph + 0.13, 0.08, K.T, turnBy(0.08));
    else if (cap === 1) {   // steps up over the middle
      mhCrown(K, F, plan, top + ph - 0.05, top + ph + 0.11, 0.08, K.T, turnBy(0.08));
      const [t0, t1, o] = bay ? [bay[1][0], bay[bay.length - 2][0], bay[1][1]] : [w * 0.25, w * 0.75, 0];
      mhBox(s, F, t0 + 0.1, t1 - 0.1, top + ph + 0.11, top + ph + 0.62, o - 0.3, o, shade(K.W, 0.95), "foot"); mhBox(s, F, t0, t1, top + ph + 0.62, top + ph + 0.78, o - 0.34, o + 0.08, K.T); mhRear(s, F, t0, t1, top + ph + 0.62, top + ph + 0.78, o - 0.34, shade(K.T, 0.8));
      mhPl(s, mhSeg(F, t0, o, t1, o), (t1 - t0) / 2 - 0.5, (t1 - t0) / 2 + 0.5, top + 0.18, top + ph - 0.12, 0.02, K.T);
    } else if (cap === 2) {   // a skirt of tiles, on the bay's plan
      const tile = [0x9c5236, 0x5c7058, 0x8a4a34][K.m(15, 3)], p = 0.55, o1 = Math.min(b.n0 + 0.88, (bay ? bay[1][1] : 0) + p), P = (t: number, o: number, yy: number) => mhAt(F, t, o, yy);
      mhQuad(s, P(0.01, o1, top - 0.05), P(w - 0.01, o1, top - 0.05), P(w - 0.01, -0.02, top + ph + 0.35), P(0.01, -0.02, top + ph + 0.35), tile, F.out);
      mhPl(s, F, 0.01, w - 0.01, top - 0.2, top - 0.05, o1, K.T); mhFlat(s, F, [[0.01, 0], [w - 0.01, 0], [w - 0.01, o1], [0.01, o1]], top - 0.2, shade(tile, 0.45), MH_DOWN);
      for (const i of [0, 1] as const) { const t = i ? w - 0.01 : 0.01; s.tri(...P(t, o1, top - 0.05), ...P(t, -0.02, top - 0.05), ...P(t, -0.02, top + ph + 0.35), K.W, mhFlank(b, i).out); mhQuad(s, P(t, 0, top - 0.2), P(t, o1, top - 0.2), P(t, o1, top - 0.05), P(t, 0, top - 0.05), shade(K.T, 0.85), mhFlank(b, i).out); }
      mhQuad(s, P(0.01, -0.3, top), P(w - 0.01, -0.3, top), P(w - 0.01, -0.02, top + ph + 0.35), P(0.01, -0.02, top + ph + 0.35), shade(K.W, 0.8), [-F.out[0], 0, -F.out[2]]);
    } else { const c = K.p(16, 0.5) ? K.T : lerpColor(b.accent, 0x8a8a80, 0.25); mhCrown(K, F, plan, top + ph - 0.2, top + ph + 0.12, 0.45, c, turnBy(0.45)); mhBand(K, F, plan, top + 0.08, top + ph - 0.2, 0.026, shade(c, 0.85)); }
  }
  if (mhHas(K, "awning") && span) mhAwning(K, F, far ? K.door : m, 1.4, y[n - 1] + 2.7, mhAwningColour(K));
  for (const i of K.sides) {
    const G = mhFlank(b, i), B = { ...K, W: b.wall, mat: b.mat };
    mhSideWindows(K, i, n > 2 ? 7 : 5, 1.05, 1.65, 0.95, { ...q, sill: true, head: n > 2 ? 0 : 1 }); mhParapet(B, G, 0.32, b.d, top, 0.5); mhCrown(K, G, [[0.35, 0], [b.d, 0]], top + 0.46, top + 0.6, 0.07, K.T);
    if (!K.plain) mhPl(s, G, 0, b.d, CURB_H, CURB_H + 0.75, 0.008, shade(stone, 0.92));
  }
  mhRoof(K); mhChimney(K, K.left ? w - 0.75 : 0.15, -b.d * (mhHas(K, "deck") ? 0.75 : 0.28), top, top + 1.6); mhOnTop(K);
  mhYard(K);
};

// A narrow cottage end on to the street under a steep gable, raised on a base, with a porch, a bay or neither.
const mhWorkerCottage: MhDraw = (b, g, s, rnd) => {
  const n = b.floors, K = mhStart(b, g, s, rnd, n > 1 ? [3.35, 2.65] : [3.55]), { F, w, y, top } = K, brick = b.mat === "brick", d = b.d, lay = K.m(10, 4), fill = brick && !K.plain ? shade(K.W, 0.95) : K.p(11, 0.5) ? shade(K.W, 0.8) : lerpColor(K.W, K.T, 0.4);
  const po = Math.min(1.7, b.n0 - 0.4), porch = lay >= 2 && po > 0.8 && K.E?.kind !== ENTRY.porch, bare = porch && n < 2;   // (`bare`: a low porch roof leaves no room for heads over the windows)
  const q: MhWin = brick ? { head: K.p(12, 0.5) ? 2 : 1, hc: K.p(12, 0.25) ? shade(K.W, 0.7) : K.T, sill: true } : { frame: 0.14, c: K.T, head: K.p(12, 0.4) ? 1 : 0 };
  const h = w * (n > 1 ? 0.36 : 0.44) + 0.06 * w * K.m(13, 3), over = Math.min(brick ? 0.12 : 0.45, mhOut(K, 0.45, top - 0.1));
  mhBase(K, 0.8, brick ? shade(K.T, 0.8) : 0x8a5a48, brick ? "stone" : "brick");
  mhDoor(K, { h: 2.15, light: 0.35, head: brick ? 1 : 0 });
  const rooms = mhRooms(K, 0.85, 0.25), [a0, a1] = rooms[0] ?? [0, 0], span = lay === 1 && b.n0 > 1 ? mhBeside(K, 2.6, 0.3) : null;
  if (span) { const y1 = K.gf + 3.05, out = 0.8; const B = mhBay(K, F, span[0], span[1], CURB_H, y1, [{ y: K.gf + 1.15, h: 1.6 }], { shape: "cant", out, win: { ...q, head: 0 } }); mhCrown(K, F, B, y1, y1 + 0.16, 0.1, K.T); mhFlat(s, F, B, y1 + 0.15, b.roof); }
  for (const [a, e] of span ? rooms.slice(1) : rooms) {
    if (K.p(14, 0.4) && e - a > (K.E ? 2.45 : 2.2)) mhWin(K, F, (a + e) / 2, K.gf + 1.1, 2, 1.6, { ...q, head: brick && !bare ? 1 : 0, split: MH_PAIR });
    else { const c = e - a > 2.6 ? 2 : 1; mhRow(K, F, a, e, c, K.gf + 1.1, K.E ? Math.min(0.95, (e - a) / c - 0.45) : 0.95, 1.65, bare ? { ...q, head: 0 } : q); }
  }
  mhCellar(K, span ? rooms.slice(1) : rooms);
  if (n > 1) mhRow(K, F, 0.4, w - 0.4, 2, y[1] + 0.7, 0.95, 1.45, q);
  // The gable, its attic's windows, and boards or a coping up its verges.
  mhGable(K, F, 0, w, top, h, over, -d, b.roof, K.T, fill);
  { const pair = w > 6.4 || K.p(15, 0.4), ww = pair ? Math.min(1.5, w * 0.22) : 0.8, f = K.plain ? 0.06 : q.frame ?? 0.08; mhWin(K, F, w / 2, top + 0.34, ww, Math.max(0.4, Math.min(pair ? 1.35 : 1.45, mhUnder(w, h, ww + 2 * f) - 0.66 - f)), { ...q, head: 0, split: pair ? MH_PAIR : undefined }); }   // (clear of the boards up its verges)
  if (!K.plain && !brick) { if (K.p(16, 0.5)) mhPl(s, F, 0.02, w - 0.02, top - 0.12, top + 0.14, 0.018, K.T); else for (const t of [0.01, w - 0.91]) mhBox(s, F, t, t + 0.9, top - 0.27, top - 0.02, 0, over, K.T); }   // (a return at each foot of the gable, under the roof)
  // A porch across the front, or a small roof over the door.
  const yy = Math.min(K.gf + 3.02, n > 1 ? 99 : top - 0.44), up = n > 1 ? 0.41 : 0.14;   // (on one storey its roof is low enough to end under the gable)
  if (porch) {
    const [p0, p1] = lay === 2 || w < 6 || rooms.length > 1 ? [0.05, w - 0.05] : K.left ? [w * 0.45, w - 0.05] : [0.05, w * 0.55];
    mhBox(s, F, p0, p1, yy, yy + 0.2, 0.04, po, K.T); mhQuad(s, mhAt(F, p0, po + 0.12, yy + 0.21), mhAt(F, p1, po + 0.12, yy + 0.21), mhAt(F, p1, 0.04, yy + 0.21 + up), mhAt(F, p0, 0.04, yy + 0.21 + up), b.roof);
    for (const [e, i] of [[p0, 0], [p1, 1]] as const) mhQuad(s, mhAt(F, e, po, yy + 0.2), mhAt(F, e, 0.04, yy + 0.2), mhAt(F, e, 0.04, yy + 0.21 + up), mhAt(F, e, po, yy + 0.21 + up * 0.12 / (po + 0.08)), shade(K.T, 0.85), mhFlank(b, i).out);
    for (let j = 0, k = p1 - p0 > 5 ? 3 : 2; j < k; j++) { const t = p0 + 0.04 + ((p1 - p0 - 0.24) * j) / (k - 1); if (Math.abs(t + 0.08 - K.door) > 1.2) mhPost(K, t, 0.16, CURB_H, yy, po - 0.04, K.T); }
    for (const [r0, r1] of K.E ? [[p0, K.door - 1.2], [K.door + 1.2, p1]] : [K.left ? [p0, K.door - 1.2] : [K.door + 1.2, p1]]) if (r1 - r0 > 0.6) mhBox(s, F, r0, r1, CURB_H, CURB_H + 0.8, po - 0.14, po - 0.06, K.p(17, 0.5) ? K.T : shade(K.W, 0.85), "foot");
  }
  if (mhHas(K, "awning") && lay < 2 && !span) mhAwning(K, F, (a0 + a1) / 2, Math.min(2.4, a1 - a0 - 0.2), K.gf + 2.9, mhAwningColour(K));
  if (mhHas(K, "solar")) { const t = K.left ? w : 0; mhSolar(K, 0, [mhAt(F, t, -2, top), mhAt(F, t, -d, top), mhAt(F, w / 2, -d, top + h), mhAt(F, w / 2, -2, top + h)]); }   // (on the slope without the chimney)
  mhChimney(K, K.p(18, 0.5) ? w * 0.5 - 0.3 : K.left ? w * 0.24 : w * 0.68, -d * 0.5, top + h * 0.4, top + h + 0.75);
  for (const i of K.sides) mhSideWindows(K, i, 3.4, 0.95, 1.45, 1.15, q);
  mhYard(K);
};

// A low brick house of one storey under a broad hipped roof with a dormer: a broad bay of windows, an enclosed sun porch or an open
// porch on brick piers stands out beside its door.
const mhBrickBungalow: MhDraw = (b, g, s, rnd) => {
  const K = mhStart(b, g, s, rnd, [3.6]), { F, w, y, top } = K, d = b.d, lay = K.m(10, 4), over = Math.min(0.6, mhOut(K, 0.6, top)), st = mhHas(K, "storey"), h = st ? 0.5 : Math.min(w, d) * (0.27 + 0.04 * K.m(11, 3)), stone = lerpColor(K.T, 0xa09a8c, 0.3);   // (an added storey stands on a low roof)
  // (How far out the front slope is at a height, and how high the side slopes are over the eaves at t.)
  const r = Math.min(w / 2, d / 2) * 0.9, back = (yy: number) => over - ((yy - top - 0.2) * r) / h, side = (t: number) => (h * Math.min(t, w - t)) / (w / 2);
  const q: MhWin = { head: 1, sill: true, frame: 0.09 }, room = b.n0 - 0.45, rooms = mhRooms(K, 0.95, 0.3), span = rooms.length > 1 && lay === 0 ? null : mhBeside(K, w * 0.6, 0.35), P = (t: number, o: number, yy: number) => mhAt(F, t, o, yy);
  mhBase(K, 0.75, stone, "stone");
  mhDoor(K, { h: 2.15, light: 0.35, head: K.p(12, 0.3) ? 2 : 1, w: 1.05 });
  let gable = false;
  if (span && room > 0.8) {
    const [t0, t1] = span, bw = t1 - t0, y1 = top - 0.04;
    if (lay <= 1) {   // a bay with a window on each face, under the eaves or a roof of its own
      const out = Math.min(lay ? 1.3 : 1, room), B = mhBay(K, F, t0, t1, CURB_H, y1, [{ y: K.gf + 1.2, h: 1.6 }], { shape: "cant", out, split: lay ? [0.25, 0.25, 0.25, 0.25] : MH_TRIPLE, win: q });
      mhBand(K, F, B, CURB_H, K.gf + 0.75, 0.012, stone); mhCrown(K, F, B, y1, top + 0.2, 0.3, K.T);
      const Q = B.map(([t, o]) => P(t + Math.sign((t0 + t1) / 2 - t) * (o ? -0.1 : 0), o ? o + 0.3 : 0.05, top + 0.21)), yr = top + 0.17 + Math.min(bw * 0.42, side((t0 + t1) / 2)), R = P((t0 + t1) / 2, back(yr) - 0.04, yr);   // (its peak ends in the slope behind)
      for (let i = 0; i + 1 < Q.length; i++) s.tri(...Q[i], ...Q[i + 1], ...R, b.roof);
    } else if (lay === 2) {   // a sun porch, all windows
      const out = Math.min(1.9, room), B = mhBay(K, F, t0, t1, CURB_H, y1, [{ y: K.gf + 1.15, h: 1.75 }], { shape: "square", out, split: [0.2, 0.2, 0.2, 0.2, 0.2], win: { ...q, c: K.J }, side: true });
      mhBand(K, F, B, CURB_H, K.gf + 0.75, 0.012, stone); mhCrown(K, F, B, y1, top + 0.18, 0.28, K.T);
      const yr = top + 0.18 + Math.min(0.87, side(t0 + bw * 0.34) - 0.04, side(t1 - bw * 0.34) - 0.04), oi = Math.min(-1.6, back(yr) - 0.04), A = P(t0 - 0.28, out + 0.28, top + 0.18), C = P(t1 + 0.28, out + 0.28, top + 0.18), R0 = P(t0 + bw * 0.34, out - 1, yr), R1 = P(t1 - bw * 0.34, out - 1, yr), D = P(t0 - 0.28, -1, top + 0.18), E = P(t1 + 0.28, -1, top + 0.18), I0 = P(t0 + bw * 0.34, oi, yr), I1 = P(t1 - bw * 0.34, oi, yr);
      mhQuad(s, A, C, R1, R0, b.roof); mhQuad(s, A, R0, I0, D, b.roof); mhQuad(s, C, R1, I1, E, b.roof); mhQuad(s, R0, R1, I1, I0, b.roof);
    } else {   // an open porch behind brick piers, under a gable
      const out = Math.min(2, room), pw = 0.5; gable = true;
      mhWin(K, F, (t0 + t1) / 2, K.gf + 1.1, Math.min(2.6, bw - 0.8), 1.65, { ...q, split: MH_TRIPLE });
      mhBox(s, F, t0, t1, CURB_H, K.gf + 0.95, out - 0.3, out, K.W, "foot"); mhBox(s, F, t0 - 0.03, t1 + 0.03, K.gf + 0.95, K.gf + 1.07, out - 0.36, out + 0.06, K.T); mhRear(s, F, t0 - 0.03, t1 + 0.03, K.gf + 0.95, K.gf + 1.07, out - 0.36, shade(K.T, 0.8));
      for (const t of [t0, t1 - pw]) mhBox(s, F, t, t + pw, K.gf + 1.07, top - 0.3, out - pw + 0.05, out - 0.01, K.W, "foot");
      mhBox(s, F, t0, t1, top - 0.3, top + 0.05, 0, out + 0.02, K.T);
      const gh = Math.min(bw * 0.3, side((t0 + t1) / 2) + 0.1); mhGable(K, F, t0 - 0.2, t1 + 0.2, top + 0.05, gh, out + 0.3, back(top + 0.05 + gh) - 0.04, b.roof, K.T, K.p(13, 0.5) ? shade(K.T, 0.9) : K.W, out, -0.1);
    }
  } else for (const [a0, a1] of rooms.slice(0, rooms.length > 1 && lay === 0 ? 2 : 1)) { mhWin(K, F, (a0 + a1) / 2, K.gf + 1.15, Math.min(3.2, a1 - a0 - 0.3), 1.6, { ...q, split: a1 - a0 > 2 ? MH_TRIPLE : undefined }); }
  const [lo, hi] = mhBy(K, 0.95), [a, e] = K.left ? [hi, w - 0.2] : [0.2, lo];   // (the narrow side)
  if (rooms.length > 1) { if (lay) { const [c0, c1] = rooms[1]; mhWin(K, F, (c0 + c1) / 2, K.gf + 1.15, Math.min(2, c1 - c0 - 0.45), 1.6, { ...q, split: c1 - c0 > 1.9 ? MH_PAIR : undefined }); } }
  else if (e - a > 1.1) mhWin(K, F, (a + e) / 2, K.gf + 1.4, 0.7, 1.2, q);
  mhHip(K, top, h, over);
  if (!st) {   // (on the front slope, whose height over a point o out is `at`)
    // (The dormer stands near the eaves and is low enough for its roof to run into the slope, or is left out.)
    const o = 0.1, at = top + 0.2 + (h * (over - o)) / r, t = gable || lay < 3 && span ? (K.left ? w * 0.64 : w * 0.36) : w / 2, room = top + 0.2 + side(t) - 0.04 - (at - 0.1), dw = K.p(14, 0.5) && room > 1.35 ? 2.1 : 1.5, rise = dw * 0.2, dh = Math.min(0.95, room - rise);
    if (dh > 0.6) mhDormer(K, t, dw, at - 0.1, dh, o, back, K.p(15, 0.5) ? shade(K.b.roof, 0.85) : K.T, MH_PAIR, rise); else { K.rnd(); K.rnd(); K.win += 2; }
    if (mhHas(K, "solar")) { const x = K.left ? w - 0.01 : 0.01, z = w / 2, far = -d + r; mhSolar(K, 0, [P(x, far, top + 0.2), P(x, over - r, top + 0.2), P(z, over - r, top + 0.2 + h), P(z, far, top + 0.2 + h)]); }   // (on the slope without the chimney)
  } else mhAdded(K, top + 0.2, 2.9, Math.min(4, d * 0.38));
  if (mhHas(K, "awning") && (!span || lay === 3)) mhAwning(K, F, span ? (span[0] + span[1]) / 2 : rooms.length > 1 ? (rooms[0][0] + rooms[0][1]) / 2 : w / 2, 2.6, K.gf + 2.85, mhAwningColour(K));
  if (!st) mhChimney(K, K.left ? 0.12 : w - 0.77, -d * 0.42, top, top + h * 0.6 + 1.1, 0.65);
  for (const i of K.sides) mhSideWindows(K, i, 3.8, 1.1, 1.4, 1.3, q, 1.2);
  mhYard(K);
};

// Flats of the 1950s to 70s in buff or orange brick: low storeys of broad picture windows, a stair behind a strip of glass blocks over
// the door, a thin canopy and a thin roof edge.
const mhPostwarFlat: MhDraw = (b, g, s, rnd) => {
  const n = b.floors, K = mhStart(b, g, s, rnd, mhStoreys(n, 2.85, 2.7)), { F, w, y, top } = K, look = K.m(10, 4), alu = K.p(11, 0.6) ? 0xdadcd8 : 0x53585a, second = [shade(K.W, 0.62), 0xcfc8b8, lerpColor(K.W, 0x7a3f2e, 0.7)][K.m(12, 3)], panel = [0x5f8a90, 0xc9b26a, 0xe6e2d6, shade(K.W, 0.7), 0x8a4a3a][K.m(13, 5)];
  const [lo, hi] = mhBy(K, 1.05), keep = mhKeep(K), spans = ([[0.25, lo], [hi, w - 0.25]] as const).filter(([a, e]) => e - a > 1.3), q: MhWin = { kind: "pane", frame: 0.07, c: alu };
  if (look === 1) mhFrontSkin(s, F, 0.01, w - 0.01, y[1] - 0.05, 0.008, second, K.p(14, 0.5) ? "stone" : "brick", keep);   // (a ground floor of another brick, or of stone)
  // The stair: a strip of glass blocks over the door.
  const g0 = K.gf + 3.28, g1 = top - 0.35, gw = K.p(15, 0.5) ? 1.1 : 0.8;
  if (look === 2) { const f = K.E ? K.E.top + 0.56 : CURB_H; mhPl(s, F, K.door - 0.95, K.door + 0.95, f, top, 0.012, second, FACADE.VICT_PLAIN, 0, 0.55, 0, (top - f) / 3.4); }
  mhPl(s, F, K.door - gw / 2 - 0.07, K.door + gw / 2 + 0.07, g0 - 0.07, g1 + 0.07, 0.02, alu);
  for (let f = 0, k = Math.max(1, Math.round((g1 - g0) / 1.35)), p = (g1 - g0) / k; f < k; f++) for (const u of [0, 1]) mhGlass(K, F, K.door - gw / 2 + (u * gw) / 2 + u * 0.025, K.door - gw / 2 + ((u + 1) * gw) / 2 - (1 - u) * 0.025, g0 + f * p + (f ? 0.05 : 0), g0 + (f + 1) * p, 0.035, "block");
  mhDoor(K, { h: 2.1, light: 0.35, w: 1.15 });
  const cd = Math.min(1.2, b.n0 - 0.1); if (cd > 0.3) mhBox(s, F, Math.max(0.05, K.door - 1.15), Math.min(w - 0.05, K.door + 1.15), K.gf + 3.03 - (K.E ? 0 : 0.01), K.gf + 3.16, 0, cd, alu === 0xdadcd8 ? 0xe4e4de : 0x44484a);
  // The flats' windows, a column to a room.
  const garage = mhHas(K, "garage") ? mhGarageAt(K, 2.5) : null;
  for (const [a, e] of spans) {
    const cols = Math.max(1, Math.round((e - a) / 3.3)), cw = (e - a) / cols;
    for (let c = 0; c < cols; c++) {
      const t = a + (c + 0.5) * cw, big = cols === 1 || (c + K.m(16, 2)) % 2 === 0 || look === 3, ww = Math.min(big ? 2.5 : 1.4, cw - 0.45), balcony = big && look === 0 && cw > 2.7 && w > 9;
      if (look === 3 && ww > 1) mhPl(s, F, t - ww / 2 - 0.12, t + ww / 2 + 0.12, K.gf + 0.3, top - 0.25, 0.014, panel);   // (coloured panels up each column)
      for (let i = 0; i < n; i++) {
        if (!i && garage && Math.abs(t - garage[0]) < ww / 2 + garage[1] / 2 + 0.2) continue;
        const o = balcony && i ? mhOut(K, 1.0, y[i] - 0.14) : 0;
        if (o > 0.4) {
          mhWin(K, F, t, y[i] + 0.12, ww, 2.05, { ...q, split: MH_PAIR });
          mhBox(s, F, t - cw / 2 + 0.15, t + cw / 2 - 0.15, y[i] - 0.14, y[i] + 0.04, 0, o, 0xd6d2c6); const c0 = t - cw / 2 + 0.15, c1 = t + cw / 2 - 0.15; mhPl(s, F, c0, c1, y[i] + 0.04, y[i] + 1, o - 0.03, panel); mhRear(s, F, c0, c1, y[i] + 0.04, y[i] + 1, o - 0.04, shade(panel, 0.8));
          for (const e of [c0, c1]) for (const j of [0, 1] as const) mhQuad(s, mhAt(F, e, 0, y[i] + 0.04), mhAt(F, e, o - 0.03, y[i] + 0.04), mhAt(F, e, o - 0.03, y[i] + 1), mhAt(F, e, 0, y[i] + 1), shade(panel, 0.86), mhFlank(b, j).out);
        } else mhWin(K, F, t, (i ? y[i] : K.gf) + (big ? 0.85 : 1.05), ww, big ? 1.4 : 1.1, { ...q, split: ww > 2 ? MH_TRIPLE : ww > 1.2 ? MH_PAIR : undefined });
      }
      if (mhHas(K, "awning") && big && !balcony) mhAwning(K, F, t, ww + 0.2, y[n - 1] + 2.3, mhAwningColour(K));
    }
  }
  if (garage) mhGarage(K, garage[0], garage[1], 2.2, 0xd8d4c8);
  if (look === 1) for (let i = 1; i < n; i++) mhSplit(0.01, w - 0.01, y[i] - 0.05, y[i] + 0.12, keep, (a, e, ya, ye) => mhPl(s, F, a, e, ya, ye, 0.014, K.T));
  // The roof's edge: a deep flat eave, or a parapet under a metal strip.
  if (K.p(17, 0.45)) { mhBox(s, F, 0.01, w - 0.01, top, top + 0.24, -0.3, Math.min(0.6, b.n0 + 0.85), K.p(18, 0.5) ? K.T : 0x5a5c5c); mhRear(s, F, 0.01, w - 0.01, top, top + 0.24, -0.3, 0x4c4e4e); mhPl(s, F, 0.01, w - 0.01, top - 0.24, top, 0.024, shade(K.W, 0.7)); }
  else { mhParapet(K, F, 0, w, top, 0.4); mhCrown(K, F, mhPlan(K, null), top + 0.34, top + 0.48, 0.06, K.p(18, 0.5) ? K.T : 0x5a5c5c); }
  for (const i of K.sides) { const G = mhFlank(b, i); mhSideWindows(K, i, 4, 1.9, 1.25, 0.95, { ...q, split: MH_PAIR }, 1); mhBox(s, G, 0.32, b.d, top - 0.02, top + 0.3, -0.3, 0.05, K.T); mhRear(s, G, 0.32, b.d, top - 0.02, top + 0.3, -0.3, shade(K.T, 0.8)); }
  mhRoof(K); mhOnTop(K); mhYard(K);
};

export const MILLHOUSE_TYPES: Record<string, BuildingType> = {
  companyrow: { draw: mhCompanyRow, years: [1868, 1902], width: [4.6, 6.4], depth: [7.5, 11], floors: [2, 2], mats: ["brick"], done: ["reface", "awning", "bricked", "solar"],
    entries: [{ e: [ENTRY.stoop, 3, 1, 0.4], w: 4 }, { e: [ENTRY.stoop, 0, 2, 0.4], w: 3 }, { e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.recess, 3, 1, 0.8], w: 1, y: [1882, 1902] }, { e: [ENTRY.porch, 3, 1, 1], w: 1 }] },
  brickrow: { draw: mhBrickRow, years: [1884, 1916], width: [4.8, 7.4], depth: [10, 16], floors: [2, 3], mats: ["brick", "stone"], done: ["storey", "reface", "awning", "bricked", "solar", "deck"],
    entries: [{ e: [ENTRY.stoop, 3, 2, 0.5], w: 3 }, { e: [ENTRY.stoop, 2, 4, 0.9], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.9], w: 2, y: [1890, 1916] }, { e: [ENTRY.stoop, 2, 5, 1], w: 1, y: [1884, 1902] }, { e: [ENTRY.stoop, 5, 3, 0.9], w: 1.5 }, { e: [ENTRY.recess, 5, 1, 1], w: 1, y: [1890, 1916] }, { e: [ENTRY.side, 2, 6], w: 0.4, y: [1884, 1905] }] },
  threedecker: { draw: mhThreeDecker, years: [1888, 1930], width: [7, 10], depth: [11, 16], floors: [3, 3], mats: ["wood", "shingle"], done: ["reface", "bricked", "solar", "deck"],
    mid: true, entries: [{ e: [ENTRY.stoop, 2, 3, 1.4], w: 3 }, { e: [ENTRY.stoop, 0, 2, 1.5], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.stoop, 3, 2, 0.4], w: 2 }, { e: [ENTRY.recess, 2, 1, 1], w: 1 }, { e: [ENTRY.stoop, 5, 3, 1.4], w: 0.7, y: [1888, 1912] }] },
  twoflat: { draw: mhTwoFlat, years: [1904, 1932], width: [6.4, 9], depth: [11, 17], floors: [2, 3], mats: ["brick", "stone"], done: ["storey", "reface", "awning", "bricked", "solar", "deck"],
    mid: true, entries: [{ e: [ENTRY.stoop, 2, 3, 0.9], w: 3 }, { e: [ENTRY.stoop, 1, 2, 0.8], w: 3 }, { e: [ENTRY.recess, 1, 1, 1], w: 2 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.porch, 2, 2, 1.2], w: 1.5, y: [1904, 1922] }, { e: [ENTRY.recess, 2, 0, 0.9], w: 1 }, { e: [ENTRY.stoop, 4, 1, 0.7], w: 0.7, y: [1918, 1932] }] },
  workercottage: { draw: mhWorkerCottage, years: [1872, 1916], width: [5.4, 8], depth: [8, 13], floors: [1, 2], mats: ["wood", "brick"], done: ["reface", "awning", "solar"],
    mid: true, entries: [{ e: [ENTRY.stoop, 3, 2, 0.4], w: 3 }, { e: [ENTRY.stoop, 0, 3, 0.5], w: 3 }, { e: [ENTRY.porch, 2, 2, 1.2], w: 2, y: [1884, 1916] }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.porch, 3, 1, 1.1], w: 1.5 }, { e: [ENTRY.flush, 0], w: 1.5 }] },
  brickbungalow: { draw: mhBrickBungalow, years: [1914, 1940], width: [7, 10], depth: [9, 14], floors: [1, 1], mats: ["brick"], done: ["storey", "awning", "solar"],
    mid: true, entries: [{ e: [ENTRY.stoop, 2, 2, 0.7], w: 3 }, { e: [ENTRY.stoop, 0, 3, 0.7], w: 2 }, { e: [ENTRY.porch, 2, 2, 1.4], w: 3 }, { e: [ENTRY.porch, 3, 3, 1.4], w: 1.5 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 3, 1, 0.9], w: 1.5, y: [1924, 1940] }] },
  postwarflat: { draw: mhPostwarFlat, years: [1948, 1974], width: [7, 15], depth: [10, 17], floors: [2, 3], mats: ["brick"], done: ["storey", "garage", "awning", "solar", "deck"],
    mid: true, entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 1, 1, 1], w: 2.5 }, { e: [ENTRY.stoop, 1, 1, 1], w: 2.5 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 2, y: [1955, 1974] }, { e: [ENTRY.flush, 4], w: 1.5, y: [1955, 1974] }, { e: [ENTRY.stoop, 4, 2, 1], w: 1 }] },
};
