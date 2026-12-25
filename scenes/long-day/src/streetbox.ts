// The kit for North Harbor's buildings (streetboxhouses.ts, streetboxshops.ts and streetboxtowers.ts), a container port of ribbed sheet, pale concrete and one bold colour to a building.
//
// A building is a few **masses** (nbkMass: a box whose windows are written as a row of letters, nbkPanes), **cans** (nbkCan: a shipping container used as a room), **drums** (nbkDrum: a silo or a round
// stair) and **profiles** (nbkRoof: a line of points drawn out along the lot's depth or along the street, which makes a gable, a vault, a sawtooth or a stepped front alike), with bars, tubes, hooks and
// painted fields on them. Lengths along the front are `p`, from the end of the longer run beside the door, so the door is always in the farther half and a design is written once and mirrors itself.
// `n` is metres in from the front line, and `y` metres up. Two faces of these pieces that would lie in one plane step apart by themselves (nbkInset).
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the drums, the frames, the painted fields and the windows' panes.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { hash2 } from "./rng.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { PLACED, solidMass, toTile } from "./placed.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbShopGlass, sbTiled, sbVar, sbWall } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type NbkPt = readonly [p: number, n: number, y: number];
export type NbkLine = readonly (readonly [x: number, y: number])[];
export type NbkRect = readonly [p0: number, p1: number, n0: number, n1: number];
export type NbkSkin = "rib" | "brick" | "slab" | "board" | "plain";
export interface NbkPane { a: number; z: number; u: number; v: number; k: string }
interface NbkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface NbkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; cell: number; hide?: NbkRect;   // (F: the front's face, along p)
  a: number; z: number;                         // where a detached body begins and ends along p: a little inside an open end, and at a neighbour's wall
  E: Entry | null; N: number; G: number;        // the entrance, the plane of its door, and the plane of the ground floor's front (0, or N once nbkUnder has set the whole ground floor back)
  pd: number; q0: number; q1: number; lane: number;   // the door's middle, the stretch of the front the entrance takes, and its way's half width
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;   // (room: how far a piece at the ground may stand out before the front line)
  planes: NbkPlane[]; big: boolean; skin: NbkSkin; shop: boolean;
  wall: number; bold: number; pale: number; trim: number; dark: number; roof: number; frame: number; steel: number;   // `wall` the walls, `bold` the building's one strong colour, `pale` its concrete or white, `frame` the windows' bars
}
export const NBK_GLOW = -6, NBK_WARM = -2, NBK_AMBER = 0xffc878, NBK_MILK = 0xf2ecd0, NBK_RED = 0xe0301c;   // (facade.ts aux.z: a face that shines in its own colour after dark, and a warm lamp)
const NBK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 29, 63, 58];   // (the upper light of a sash: plain glass, lit warm, and tall enough to show a blind part of the way down)
// The number of a shop pane. The shader gives a run of three numbers one kind of window (facade.ts), so all of a shop's panes are numbered inside one run.
function nbkShopCell(K: NbkKit, tile: number): number { const c = Math.floor(tile * 7.13) % 3; return 3 * (1 + K.b.model % 997) + (3 - c) % 3 + K.cell++ % 3; }
export const nbkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
export const nbkHued = (c: number) => { const v = [c >> 16 & 255, c >> 8 & 255, c & 255]; return Math.max(...v) - Math.min(...v) > 70; };

// `set` is how far a body stands in from an open side, and `band` the plain wall left over a shop's windows for a sign.
export function nbkStart(b: Building, s: Batch, rnd: Rand, o: { set?: number; band?: number } = {}): NbkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]];
  const set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : o.set ?? 0.3, (e ? w - q1 : q0) - 0.2));
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const shop = b.shop > 0, hued = nbkHued(b.wall) && b.mat !== "brick", bold = hued ? b.wall : b.accent, dark = nbkLum(b.trim) < 0.35 ? b.trim : 0x2f3a44;
  return { b, s, M, Mi, R, F, w, d: b.d, cell: Math.floor(rnd() * 40), a: set(0), z: w - set(1), E, N: E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, G: 0, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7,
    ky, h1: shop ? Math.max(ky, SB_G + 3.15) + (o.band ?? 1.1) : ky + 0.24, fh: 2.95, ends, left, room: Math.max(0, b.n0 - 0.12), planes: [], big: b.floors * w > 34, skin: b.mat === "metal" ? "rib" : b.mat === "brick" ? "brick" : b.mat === "concrete" ? "slab" : b.mat === "wood" ? "board" : "plain", shop,
    wall: b.wall, bold, pale: hued || b.mat === "brick" ? lerpColor(0xe4e8e8, b.wall, 0.06) : b.wall, trim: b.trim, dark, roof: b.roof, frame: nbkLum(b.trim) < 0.35 || nbkHued(b.trim) ? b.trim : hued ? 0xf4f6f6 : dark, steel: 0x9aa4aa };
}
export const nbkFine = (K: NbkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const nbkTop = (K: NbkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const nbkEnd = (K: NbkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece whose foot is at y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const nbkOut = (K: NbkKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const nbkLo = (K: NbkKit, p: number, y = 9, n = 0) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : n < -0.01 ? 0.055 : 0.013), nbkHi = (K: NbkKit, p: number, y = 9, n = 0) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : n < -0.01 ? -0.055 : -0.013));
export const nbkY = (K: NbkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor
// Sets the ground floor back to the door's plane where the entrance is a deep recess, so that what is over it stands on legs. Returns whether it did.
export function nbkUnder(K: NbkKit): boolean { if (K.E && K.N > 0.85) { K.G = K.N; return true; } return false; }
// A place along the front moved clear of the entrance (`m` more on each side), to the side it is nearer to or to `side`.
export function nbkClear(K: NbkKit, p: number, m = 0.15, side = p < K.pd ? -1 : 1) { return p > K.q0 - m && p < K.q1 + m ? (side < 0 ? K.q0 - m : K.q1 + m) : p; }

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by, or from 0 up the room (K.cell) whose window glass it is.
export function nbkTri(K: NbkKit, P: NbkPt, Q: NbkPt, R: NbkPt, h: NbkPt, c: number, tag?: number) {
  const g = (v: NbkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) { if (tag < 0) K.s.aux.set(0, 0, tag); else K.s.aux.set(tag + 57 / 128, 1 - 46 / 128, NBK_LIGHT[0]); } K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const nbkQuad = (K: NbkKit, P: NbkPt, Q: NbkPt, R: NbkPt, S: NbkPt, h: NbkPt, c: number, tag?: number) => { nbkTri(K, P, Q, R, h, c, tag); nbkTri(K, P, R, S, h, c, tag); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of nbkBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function nbkInset(K: NbkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// Where a wall in the plane `at` begins: at y0, or a little lower where nbkInset set it in from the wall it stands on, so that no gap shows between the two.
function nbkFoot(K: NbkKit, k: string, at: number, a: number, z: number, y0: number): number {
  const on = (from: number, to: number) => K.planes.some((q) => { const out = (q.at - at) * (k === "f" || k === "l" ? -1 : 1); return q.k === k && out > from && out < to && Math.abs(q.v - y0) < 0.02 && Math.min(q.z, z) - Math.max(q.a, a) > 0.1; }); return y0 > 1 && on(0.02, 0.2) && !on(-0.02, 0.02) ? y0 - 0.2 : y0;
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. With `tag` all of it shines.
export function nbkBox(K: NbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", o: { top?: number; tag?: number; under?: number } = {}) {
  const F = K.F, T = o.tag ?? -1; n0 = nbkOut(K, y0, n0); p0 = nbkLo(K, p0, y0, n0); p1 = nbkHi(K, p1, y0, n0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; nbkTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + nbkInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1];
  p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c, T); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94), T);
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, nbkFoot(K, "l", p0, n0, n1, Y0), Y1, shade(c, 0.95), T); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, nbkFoot(K, "r", p1, n0, n1, Y0), Y1, shade(c, 0.95), T);
    else { const up = q === "t", y = up ? y1 : y0, col = up ? o.top ?? shade(c, 1.05) : o.under ?? shade(c, 0.7); if (o.tag !== undefined) nbkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, up ? 1 : -1], col, o.tag); else sbFlat(F, p0, p1, -n1, -n0, y, col, up ? 1 : -1); }
  }
}
// The face from [p, n] A to [p, n] B, whose t runs from A and which looks toward (hp, hn).
export function nbkFacet(K: NbkKit, A: readonly [number, number], B: readonly [number, number], h: readonly [number, number]): SbFace {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, l = Math.hypot(h[0], h[1]) || 1; return { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0] / l, on: h[1] / l, L };
}
// What is left of t0..t1 without the holes that cross u..v.
export function nbkLess(t0: number, t1: number, H: readonly NbkPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// A painted field on a face: a convex outline of [t, y], 1.4 cm out, under the ribs and the windows. It stays from afar. With `cell` it is a pane of glass in that
// room, lit after dark as the room is.
export function nbkPaint(F: SbFace, o: number, pts: NbkLine, c: number, e = 0.014, cell?: number) {
  if (cell !== undefined) F.s.aux.set(cell + 57 / 128, 1 - 46 / 128, NBK_LIGHT[0]);   // (the plain middle of NBK_LIGHT)
  const P = pts.map(([t, y]) => { const [x, z] = sbPt(F, t, o + e); return [x, y, z] as const; }), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1);
  for (let i = 1; i + 1 < P.length; i++) F.s.tri(...P[0], ...P[i], ...P[i + 1], c, [H[0] - O[0], 0, H[1] - O[1]], cell !== undefined);
  if (cell !== undefined) F.s.aux.set(0, 0, -1);
}
// The outline of a circle, or of its part from angle a0 to a1 (0 to the right, in turns), kept within the box t0..t1 and y0..y1.
export const nbkRound = (t: number, y: number, r: number, m = 12, a0 = 0, a1 = 1, in4: readonly number[] = [-99, 99, -99, 99]): NbkLine => Array.from({ length: m + (a1 - a0 < 1 ? 1 : 0) }, (_, i) => { const f = (a0 + (a1 - a0) * i / m) * Math.PI * 2; return [Math.max(in4[0], Math.min(in4[1], t + Math.cos(f) * r)), Math.max(in4[2], Math.min(in4[3], y + Math.sin(f) * r))] as const; });
// The ribs of a sheet wall over t0..t1, whose top at t is `top(t)`, clear of the holes. All of them go from afar.
function nbkClad(K: NbkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: NbkSkin, H: readonly NbkPane[], top: (t: number) => number = () => y1, wide = 1) {
  const L = t1 - t0; if (k === "plain" || k === "brick" || L < 0.7 || y1 - y0 < 0.5) return;
  nbkFine(K, () => {
    if (k === "slab" || k === "board") {   // the joints of poured concrete, or of boards laid level
      const q = k === "slab" ? 2.9 : 0.62 * (K.big ? 2 : 1); for (let y = y0 + q; y < Math.min(top(t0 + 0.1), top(t1 - 0.1)) - 0.3; y += q) for (const [a, z] of nbkLess(t0 + 0.02, t1 - 0.02, H, y - 0.03, y + 0.03)) sbQ(F, a, z, o + 0.027, y - 0.022, y + 0.022, shade(c, 0.84)); return;
    }
    const n = sbRound(L / (1.25 * wide * (K.big ? 1.7 : 1)), 1, 9), h = L / n * 0.2;
    for (let i = 0; i < n; i++) { const t = t0 + L * (i + 0.5) / n; let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.05; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.15) sbQ(F, t - h, t + h, o + 0.027, y, Math.min(v1, q.u), shade(c, 0.86)); y = Math.max(y, q.v); } if (v1 - y > 0.15) sbQ(F, t - h, t + h, o + 0.027, y, v1, shade(c, 0.86)); }
  });
}
// A window: a pane, which stays from afar, on a flat casing, with its bars. The kinds are nbkPanes' letters.
export function nbkPane(K: NbkKit, F: SbFace, o: number, h: NbkPane, trim = K.frame, plain = false) {
  const { a, z, u, v, k } = h, W = z - a, m = (a + z) / 2, e = k === "g" || k === "s" ? 0.1 : 0.12; if (W < 0.25 || v - u < 0.2) return;
  if (k === "o") {   // a porthole
    const r = Math.min(W, v - u) / 2, y = (u + v) / 2; nbkFine(K, () => nbkPaint(F, o, nbkRound(m, y, r + 0.15, 10), trim, 0.04)); nbkPaint(F, o, nbkRound(m, y, r, 8), 0xffffff, 0.055, K.cell++); return;
  }
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.bold); nbkFine(K, () => { sbQ(F, a - e, z + e, o + 0.03, u, v + e, trim); const n = sbRound((v - u) / (K.big ? 0.8 : 0.5), 2, 7); for (let i = 1; i < n; i++) { const y = u + (v - u) * i / n; sbQ(F, a, z, o + 0.06, y - 0.035, y + 0.035, shade(K.bold, 0.74)); } }); return; }
  if (k === "d") nbkFrame(K, F, a - 0.02, z + 0.02, u - 0.02, v + 0.02, o, 0.3, 0.13, K.bold); else nbkFine(K, () => sbQ(F, a - e, z + e, o + 0.04, u - e * 0.8, v + (k === "a" ? 0 : e), trim));
  const rooms = W > 3.4 ? sbRound(W / (K.big ? 5 : 3.6), 1) : 1; for (let i = 0; i < rooms; i++) { const t0 = a + W * i / rooms, t1 = a + W * (i + 1) / rooms; if (k === "s") { const glass = sbShopGlass(K.b.shop + (K.b.model >> 3)); sbPic(F, t0, t1, o + 0.055, u, v, glass, 0xffffff, nbkShopCell(K, glass[0])); } else sbPic(F, t0, t1, o + 0.055, u, v, NBK_LIGHT, 0xffffff, K.cell++); }
  if (k === "a") { nbkFine(K, () => nbkPaint(F, o, nbkRound(m, v, W / 2 + e, 6, 0, 0.5), trim, 0.04)); nbkPaint(F, o, nbkRound(m, v, W / 2, K.big ? 4 : 6, 0, 0.5), 0xffffff, 0.055, K.cell - 1); }
  if (plain || k === "d" || k === "t") return;
  nbkFine(K, () => {
    const across = k === "s" ? [] : k === "g" && v - u > 2.2 ? [v - (v - u) * 0.3] : k === "w" || k === "p" ? [] : k === "a" ? [v - 0.04] : [], n = k === "s" ? rooms : sbRound(W / (k === "g" || k === "b" ? (K.big ? 2.4 : 1.5) : 1.15), 1, 9);
    for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.05, a + W * i / n + 0.05, o + 0.068, u, v, trim); for (const y of across) sbQ(F, a, z, o + 0.081, y - 0.045, y + 0.045, trim);
  });
}
// A box frame standing `out` from a face round t0..t1 and u..v, `w` thick, as a deep window or a container's open end has. Its front stays from afar.
export function nbkFrame(K: NbkKit, F: SbFace, t0: number, t1: number, u: number, v: number, o: number, out: number, w: number, c: number) {
  const y0 = u - w, y1 = v + w, a = t0 - w, z = t1 + w, x = o + out;
  sbQ(F, a, z, x, v, y1, c); sbQ(F, a, z, x, y0, u, c); sbQ(F, a, t0, x, u, v, c); sbQ(F, t1, z, x, u, v, c);
  nbkFine(K, () => { sbFlat(F, a, z, o, x, y1, shade(c, 1.08)); sbFlat(F, a, z, o, x, y0, shade(c, 0.6), -1); sbWall(F, a, o, a, x, -1, 0, y0, y1, shade(c, 0.9)); sbWall(F, z, o, z, x, 1, 0, y0, y1, shade(c, 0.9)); sbWall(F, t0, o, t0, x, 1, 0, u, v, shade(c, 0.8)); sbWall(F, t1, o, t1, x, -1, 0, u, v, shade(c, 0.8)); sbFlat(F, t0, t1, o, x, u, shade(c, 0.95)); sbFlat(F, t0, t1, o, x, v, shade(c, 0.55), -1); });
}
// The windows a row of letters makes in a wall, a letter to each bay, of which a capital's is 1.6 times as wide with a larger window and a ":" is half a bay of plain wall: "." none, "w" a window, "t" a tall slit, "p" a wide pair, "b" a band under the ceiling, "g" glass from floor to ceiling, "o" a
// porthole, "d" a window deep in a bold frame, "l" a roll door or louvre in the bold colour, "a" a tall one with a round head and "s" a shop window. Neighbouring "b", "g" and "s" join. On the door's wall they leave the entrance clear.
export function nbkPanes(K: NbkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): NbkPane[] {
  const at = [0]; for (const l of fr) at.push(at[at.length - 1] + (l === ":" ? 0.5 : l === l.toLowerCase() ? 1 : 1.6));
  const B = (t1 - t0) / at[fr.length], H = y1 - y0, out: NbkPane[] = [], keep: NbkPane = { a: K.q0 - 0.42, z: K.q1 + 0.26, u: 0, v: K.ky, k: "" }, g0 = y0 < SB_G + 0.5;
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i].toLowerCase(), large = k !== fr[i], run = k === "g" || k === "b" || k === "s"; if (run) while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (at[i] + at[j]) / 2, W = B * (at[j] - at[i]); i = j; if (k === "." || k === ":") continue;
    let e = Math.min(0.6, W * 0.33), u = y0 + 0.85, v = y1 - Math.max(0.4, Math.min(0.8, H * 0.18));
    if (k === "w") v = Math.min(v, u + 1.6); else if (k === "t") { e = Math.min(0.3, W * 0.2); u = y0 + 0.5; } else if (k === "a") { u = y0 + 0.6; e = Math.min(1.1, W * 0.36); v = Math.max(u + 0.5, y1 - 0.35 - e); } else if (k === "p") { e = Math.min(1.15, W * 0.4); v = Math.min(v, u + 1.7); } else if (k === "b") { e = W / 2 - 0.2; v = y1 - 0.32; u = Math.max(y0 + 0.3, v - 0.95); }
    else if (k === "g") { e = W / 2 - 0.2; u = y0 + 0.28; v = y1 - 0.3; } else if (k === "s") { e = W / 2 - 0.22; u = y0 + 0.45; v = Math.min(y1 - 0.3, SB_G + 3.02); } else if (k === "o") { e = Math.min(0.62, W * 0.34); const q = (y0 + y1) / 2 + 0.1; u = q - e; v = q + e; } else if (k === "d") { e = Math.min(0.85, W * 0.33); v = Math.min(v, u + 1.6); } else if (k === "l") { e = Math.min(1.7, W * 0.42); u = y0 + (g0 ? 0.03 : 0.25); v = Math.min(y1 - 0.45, y0 + 3.1); }
    if (large && !run) { e = Math.min(W * 0.4, e * 1.75); u = Math.max(y0 + 0.4, u - 0.3); v = Math.min(y1 - 0.35, v + 0.3); if (k === "o") { const r = Math.min(e, (v - u) / 2, W / 2 - 0.25), q = (y0 + y1) / 2; e = r; u = q - r; v = q + r; } if (k === "a") v = Math.max(u + 0.5, y1 - 0.3 - e); }
    if (k === "o") e = Math.min(e, Math.max(0.2, W / 2 - 0.24));
    if (door && u < K.ky) {
      if (run) { for (const [a, z] of nbkLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.28, z: q.z + 0.28 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; }
      let c = m; const r = e + (k === "d" ? 0.2 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.32 > c - r && q.a - 0.32 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue;
    }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// The letters of storey r of `rows` in place of `fr`, so that a front does not repeat one window at one spacing. A row of one kind is grouped, staggered, broken by a stair's slits or given a larger window or an odd one, and the storeys
// differ. Which of these a wall gets follows from its building and `key`. A row of mixed letters keeps its bays, and only the kind of some windows changes.
export function nbkMix(K: NbkKit, fr: string, r: number, rows: number, key = 0): string {
  const n = fr.length, k = fr[0], U = (i: number) => hash2(K.b.model, key * 31 + i, 0x6e, 0x3d1), I = (i: number, m: number) => Math.floor(U(i) * m), put = (s: string, i: number, c: string) => s.slice(0, i) + c + s.slice(i + 1); if (n < 2 || !"wtpaobg".includes(k)) return fr;
  const odd = ({ w: "opt", t: "wo", p: "wtg", a: "ow", o: "wt", b: "go", g: "bt" } as Record<string, string>)[k], alt = odd[I(2, odd.length)], j = I(3, n), q = I(20 + r, n);
  if ([...fr].some((c) => c !== k)) { if (rows < 2 || I(1, 3) === 0 || k === "b" || k === "g") return fr; const sw = r === I(2, rows), A = [...fr]; return A.map((c, i) => (c === k && (sw || (I(1, 3) === 1 && i === (I(4, 2) ? 0 : n - 1))) ? alt : c)).join(""); }   // (its bays stand clear of something, so they stay where they are)
  if (k === "b" || k === "g") return n < 3 ? (r === I(1, rows + 1) ? k + alt : fr) : [put(fr, (j + r) % n, "."), k.repeat(n - 1 - r % 2) + alt.repeat(1 + r % 2), r % 2 ? alt + k.repeat(n - 1) : put(fr, n - 1 - I(4, 2), "."), put(put(fr, q, alt), (q + 2) % n, ".")][I(5, 4)];
  const big = k.toUpperCase(); if (n === 2) return [k + big, r % 2 ? k + ":" + k : big + k, k + (r === I(6, rows) ? alt : k) + ":", r % 2 ? big + alt : k + ":" + k][I(5, 4)];
  switch (I(5, 7)) {
    case 0: { const c = 1 + I(6, n - 1); return (r === I(7, rows) ? put(fr, q, big) : fr).replace(new RegExp(`^(.{${c}})`), "$1:") + (n > 4 ? ":" : ""); }   // two groups
    case 1: return put(fr.slice(1), Math.min(n - 2, (j + r) % (n - 1)), big);   // a large one that moves from storey to storey
    case 2: return r % 2 ? (n > 3 ? big + k.repeat(n - 3) + big : big + big) : put(fr, j, alt);   // storeys of few large ones and of many small
    case 3: { let s = ""; for (let i = 0; i < n; i++) { const v = U(40 + r * 11 + i); s += v < 0.2 && s && !s.endsWith(".") ? "." : v < 0.42 ? alt : v < 0.62 ? big : k; } return s; }   // all kinds mixed
    case 4: { const c = I(6, n); return `${k.repeat(c)}:t:${(r % 2 && n - 1 - c > 1 ? big + k.repeat(n - 3 - c) : k.repeat(n - 1 - c))}`; }   // a stair's slits up the front
    case 5: return r % 2 ? `:${k.repeat(n - 1)}` : `${put(k.repeat(n - 1), I(6, n - 1), r ? k : big)}:`;   // staggered
    default: return r === rows - 1 && rows > 1 ? alt.repeat(n - 1) + "." : put(put(fr, j, big), (j + 2) % n, r % 2 ? "." : alt);   // a top storey of its own
  }
}
// A wall of an atlas tile over a..z and u..v, `cols` windows wide and `rows` storeys high, cut at whole windows into parts that differ: plain, with windows half as wide or (but behind a frame, `grid`) twice as wide, two storeys tall, or a
// solid panel.
function nbkTiles(K: NbkKit, F: SbFace, a: number, z: number, o: number, u: number, v: number, c: number, tile: number, cols: number, rows: number, grid: boolean, key: number) {
  const U = (i: number) => hash2(K.b.model, key * 31 + i, 0x71, 0x4b2), I = (i: number, m: number) => Math.floor(U(i) * m), w = (z - a) / cols, h = (v - u) / rows, old = [FACADE.VICT_SASH, FACADE.VICT_MILL, FACADE.VICT_GRAND].some((q) => q % FACADE_KINDS === tile % FACADE_KINDS), cut = (n: number, i: number) => { const out = [0]; if (n > 2) out.push(1 + I(i, n - 1)); if (n > 5) { const q = 1 + I(i + 1, n - 1); if (!out.includes(q)) out.push(q); } return [...out, n].sort((x, y) => x - y); }, X = cut(cols, 1);
  const part = (c0: number, c1: number, r0: number, r1: number, kind: number) => { const C = c1 - c0, H = r1 - r0, solid = kind === 4 && C <= 2 && H <= 2, nu = kind === 1 ? C * 2 : kind === 2 && !grid && C > 1 ? Math.round(C / 2) : C, nv = kind === 3 && H === 2 ? 1 : H; sbQ(F, a + w * c0, a + w * c1, o, u + h * r0, u + h * r1, solid ? (I(9, 2) && !old ? K.bold : shade(c, 0.9)) : c, solid ? -1 : tile, K.cell + c0 * 5 + r0, nu, 0, nv); };
  for (let i = 0; i + 1 < X.length; i++) { const c0 = X[i], c1 = X[i + 1], base = (I(3, 2) + i) % 2 ? 0 : [1, 2, 1][I(4, 3)], r0 = rows > 1 ? I(10 + i, rows) : rows, r1 = Math.min(rows, r0 + (rows > 2 ? 2 : 1)); if (r0 > 0) part(c0, c1, 0, r0, base); if (r1 > r0) part(c0, c1, r0, r1, [3, 4, 2, base ? 0 : 1][I(20 + i, 4)]); if (r1 < rows) part(c0, c1, r1, rows, base); }
}
export interface NbkSpec { k?: NbkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; rows?: number; tile?: number; bays?: number; bare?: boolean; back?: boolean; grid?: boolean; even?: boolean; paint?: (F: SbFace, o: number, e: -1 | 0 | 1) => void }
// Puts a mass with all four walls down as one that hides what is behind it (chunkcull.ts), as facadeBox does for the walls it draws. It counts from 5 cm inside the walls, and from the back of a recessed entrance.
function nbkHides(K: NbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number) {
  const at = (p: number) => (K.left ? K.R.a0 + p : K.R.a1 - p), C = y0 < 1 ? entryCut(K.b) : null, n = Math.max(n0, C ? C.d + 0.06 : 0) + 0.05, [a, z] = [at(p0 + 0.05), at(p1 - 0.05)]; if (n1 - n < 0.3 || p1 - p0 < 0.3) return;
  const r = frontRect(K.b.side, Math.min(a, z), Math.max(a, z), K.R.n0 + n, K.R.n0 + n1 - 0.05); solidMass([[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], y0, y1);
}
// The head of a wall, carried on 2 cm past its top. It closes the slit under a roof, a deck or a storey that starts a little over the wall.
const nbkHead = (F: SbFace, t0: number, t1: number, o: number, y1: number) => sbSeam(F, t0, o, t1, o, 0, 1, y1, 0.02);
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. `rows` storeys repeat the letters. `tile` gives the front and the
// street ends a whole wall of an atlas tile in place of letters, `bays` to each about 3.4 m. `paint` draws fields on the front (e 0) and on the ends (-1, 1) that show, `o` out.
export function nbkMass(K: NbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: NbkSpec = {}) {
  n0 = nbkOut(K, y0, n0); p0 = Math.max(K.ends[0] === "street" && y0 >= SB_LOW ? -SB_OVER + 0.03 : 0, p0); p1 = Math.min(K.w + (K.ends[1] === "street" && y0 >= SB_LOW ? SB_OVER - 0.03 : 0), p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; nbkTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 1.9, plain = k === "brick" ? FACADE.VICT_PLAIN : -1, F = K.F, rows = o.rows ?? 1, up = (L: number) => sbRound(L / 3.4, 1);
  const key = Math.round(p0 * 7 + y0 * 3 + n0), all = (fr: string, t0: number, t1: number, door: boolean) => { const H: NbkPane[] = []; for (let r = 0; r < rows; r++) H.push(...nbkPanes(K, o.even ? fr : nbkMix(K, fr, r, rows, key), t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  // (Windows give way to an oriel that will stand before the wall (K.hide) and to the entrance before a wall that stands back.)
  const show = (H: NbkPane[], door: boolean) => { const C: NbkRect[] = K.hide && n0 > -0.5 ? [K.hide] : []; if (!door && y0 < 1 && n0 < K.G + 1.6) C.push([K.q0 - 0.1, K.q1 + 0.1, 0, K.ky]); return C.reduce((A, [a, z, u, v]) => A.flatMap((h) => { if (h.z <= a || h.a >= z || h.v + (h.k === "a" ? (h.z - h.a) / 2 : 0) <= u || h.u >= v) return [h]; const l = a - h.a, r = h.z - z; return Math.max(l, r) < 0.6 ? [] : [l > r ? { ...h, z: a } : { ...h, a: z }]; }), H); };
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.G) < 0.13 && y0 < 1 && p1 > K.q0 && p0 < K.q1; if (!door) n0 += nbkInset(K, "f", n0, p0, p1, y0, y1); else K.planes.push({ k: "f", at: n0, a: p0, z: p1, u: y0, v: y1 });
    const H = o.tile === undefined ? show(all(o.fr ?? ".", p0, p1, door), door) : [], holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H, C = door && K.G < K.N ? entryCut(K.b) : null, L = p1 - p0, nu = o.tile === undefined ? up(L) : o.bays ?? up(L), nv = o.tile === undefined ? up(y1 - y0) : rows, t = o.tile ?? plain;
    const wall = (a: number, z: number, u: number, v: number) => { if (z - a > 0.004 && v - u > 0.004) sbQ(F, a, z, -n0, u, v, c, t, (a - p0) / L * nu, (z - a) / L * nu, (u - y0) / (y1 - y0) * nv, (v - u) / (y1 - y0) * nv); };
    if (C) { const g = (C.a1 - C.a0) / 2 - 0.01, a = Math.max(p0, K.pd - g), z = Math.min(p1, K.pd + g), v = Math.min(y1, C.y1 - 0.01); wall(p0, a, y0, y1); wall(z, p1, y0, y1); wall(a, z, v, y1); } else if (o.tile !== undefined && !o.even && !door) nbkTiles(K, F, p0, p1, -n0, y0, y1, c, o.tile, nu, nv, !!o.grid, key); else wall(p0, p1, y0, y1);
    nbkHead(F, p0, p1, -n0, y1); o.paint?.(F, -n0, 0); if (!o.bare && o.tile === undefined) nbkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) nbkPane(K, F, -n0, h, o.trim);
    if (K.b.done.includes("awning") && y0 < 1) nbkFine(K, () => { for (const h of H) if (h.k === "s") { const y = Math.max(SB_LOW, h.v + 0.12), n = nbkOut(K, y, n0 - 1), a = nbkLo(K, h.a - 0.12, 0, -1), z = nbkHi(K, h.z + 0.12, 0, -1), hi = Math.min(y + 0.62, y1 - 0.08); if (hi - y < 0.25) continue; nbkQuad(K, [a, n, y], [z, n, y], [z, n0 - 0.04, hi], [a, n0 - 0.04, hi], [0, -1, 1], K.b.accent); nbkQuad(K, [a, n, y - 0.02], [z, n, y - 0.02], [z, n0 - 0.04, hi - 0.02], [a, n0 - 0.04, hi - 0.02], [0, 1, -1], shade(K.b.accent, 0.6)); } });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = nbkEnd(K, e), q = e ? p1 : p0, x = q + nbkInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, fl = K.ends[e], by = fl === "street" ? 0.9 : 0.35, edge = e ? p1 > K.z - by : p0 < K.a + by, party = edge && fl === "party", len = n1 - n0, front = edge && fl === "street";
    nbkHead(S, n0, n1, at, y1); if (front && o.tile !== undefined && !o.even) { nbkTiles(K, S, n0, n1, at, y0, y1, shade(c, 0.97), o.tile, up(len), rows, true, key + 5); o.paint?.(S, at, e ? 1 : -1); continue; }
    if (front && o.tile !== undefined) { sbTiled({ ...S }, n0, n1, at, y0, (y1 - y0) / rows, rows, o.tile, shade(c, 0.97), up(len)); o.paint?.(S, at, e ? 1 : -1); continue; }
    const fr = !edge ? "." : front ? o.sd ?? (tall ? "w".repeat(sbRound(len / 3.2, 1, 5)).split("").join(".") : ".") : !party && tall && len > 4 ? (K.big ? "..w.." : ".w.w.") : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, nbkFoot(K, e ? "r" : "l", x, n0, n1, y0), y1, shade(c, 0.95), plain, 0, up(len), 0, up(y1 - y0)); if (!party) { o.paint?.(S, at, e ? 1 : -1); if (!o.bare) nbkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H, undefined, 2); } for (const h of H) if (front) nbkPane(K, S, at, h, o.trim); else nbkFine(K, () => nbkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { n1 += nbkInset(K, "b", n1, p0, p1, y0, y1); sbWall(F, p0, -n1, p1, -n1, 0, -1, nbkFoot(K, "b", n1, p0, p1, y0), y1, shade(c, 0.93), plain, 0, up(p1 - p0), 0, up(y1 - y0)); sbSeam(F, p0, -n1, p1, -n1, 0, -1, y1, 0.02); if (tall && o.back !== false) nbkFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 8 : 4.2), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; if (v - u > 0.4) sbPic(B, t - 0.5, t + 0.5, 0.03, u, v, NBK_LIGHT, 0xffffff, K.cell++); } }); }
  if ([..."fblr"].every((q) => parts.includes(q))) nbkHides(K, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 + (parts.includes("t") ? nbkInset(K, "t", y1, p0, p1, n0, n1) : 0), o.top);
}
// A flat roof inside a parapet `ph` tall over the rectangle R of a mass whose walls end at y: it draws the roof and the parapet round it. `c` is the parapet's outside.
export function nbkLid(K: NbkKit, R: NbkRect, y: number, ph: number, c: number, o: { roof?: number; cap?: number; over?: number } = {}) {
  const e = o.over ?? 0, n0 = nbkOut(K, y, R[2] - e), p0 = nbkLo(K, R[0] - e, y, n0), p1 = nbkHi(K, R[1] + e, y, n0), n1 = Math.min(K.d - 0.01, R[3]), q = 0.22, cap = o.cap ?? shade(c, 1.08); nbkBox(K, p0, p1, n0, n1, y, y + ph, c, "fblr" + (e > 0.05 ? "u" : ""));
  // (Where the lot line sets the parapet in from the wall below, its side is carried down behind that wall, so no gap shows between them.)
  const set = (p0 > R[0] + 0.004 ? "l" : "") + (p1 < R[1] - 0.004 ? "r" : ""); if (set) nbkBox(K, p0, p1, n0 + 0.02, n1 - 0.02, y - 0.16, y, c, set);
  const r = ph > 0.2 ? 0.012 : 0.002; sbFlat(K.F, p0 + r, p1 - r, -n1 + r, -n0 - r, y + (ph > 0.2 ? 0.05 : ph - 0.004), o.roof ?? K.roof); if (ph <= 0.2) return;
  sbWall(K.F, p0 + q, -n0 - q, p1 - q, -n0 - q, 0, -1, y + 0.05, y + ph, shade(c, 0.8));
  nbkFine(K, () => { const t = y + ph; sbFlat(K.F, p0, p1, -n0 - q, -n0, t, cap); sbFlat(K.F, p0, p1, -n1, -n1 + q, t, cap); for (const [a, z, h] of [[p0, p0 + q, 1], [p1 - q, p1, -1]]) { sbFlat(K.F, a, z, -n1 + q, -n0 - q, t, cap); const x = h > 0 ? z : a; sbWall(K.F, x, -n0 - q, x, -n1 + q, h, 0, y + 0.05, t, shade(c, 0.8)); } sbWall(K.F, p0 + q, -n1 + q, p1 - q, -n1 + q, 0, 1, y + 0.05, t, shade(c, 0.85)); });
}
// A shipping container used as a room, over R from y0 to y1 (2.6 to 3 m): ribbed sides in colour c inside a frame of posts and rails. `end` is what fills its end on the front: "g" glass, "x" its cargo doors, "." sheet, or letters.
export function nbkCan(K: NbkKit, R: NbkRect, y0: number, y1: number, c: number, end = "g", o: { sd?: string; parts?: string; roof?: number; frame?: number; paint?: NbkSpec["paint"] } = {}) {
  const [p0, p1] = R, n0 = nbkOut(K, y0, R[2]), f = o.frame ?? shade(c, 0.72), parts = o.parts ?? (y0 > 1 ? "fblrtu" : "fblrt"); if (parts.includes("u")) sbFlat(K.F, Math.max(p0, 0.06), Math.min(p1, K.w - 0.06), -R[3], -n0, y0 + 0.006, shade(c, 0.5), -1);
  nbkMass(K, p0, p1, n0, R[3], y0, y1, c, { k: "rib", fr: end === "x" ? "." : end, sd: o.sd ?? (R[3] - n0 > 5 ? ".b." : "."), parts: parts.replace("u", ""), top: parts.includes("t") ? o.roof ?? shade(c, 0.9) : undefined, trim: f, bare: end === "g" || end === "x", paint: o.paint, back: false });
  const e = nbkOut(K, y0, n0 - 0.05), a = Math.max(p0, n0 < 0.04 ? 0.055 : 0), z = Math.min(p1, K.w - (n0 < 0.04 ? 0.055 : 0));
  if (parts.includes("f")) nbkFine(K, () => { if (n0 - e < 0.02) return; for (const [q, r, u, v] of [[a, z, y0 + 0.01, y0 + 0.17], [a, z, y1 - 0.17, y1 - 0.01], [a, a + 0.16, y0 + 0.17, y1 - 0.17], [z - 0.16, z, y0 + 0.17, y1 - 0.17]]) for (const [q1, r1] of u < K.ky && n0 < 0.3 ? nbkLess(q, r, [{ a: K.q0 - 0.5, z: K.q1 + 0.5, u: 0, v: K.ky, k: "" }], u, v) : [[q, r]]) sbQ(K.F, q1, r1, -e, u, v, f); if (end === "x" && z - a > 1.2) { const m = (a + z) / 2; sbQ(K.F, m - 0.03, m + 0.03, -n0 + 0.03, y0 + 0.17, y1 - 0.17, shade(c, 0.5)); for (const q of [-0.62, -0.28, 0.28, 0.62]) sbQ(K.F, m + q * (z - a) / 2 - 0.035, m + q * (z - a) / 2 + 0.035, -n0 + 0.04, y0 + 0.17, y1 - 0.17, 0xd4dadc); } });
}

// ---- roofs and fronts drawn from a profile ----------------------------------------------------------------
export interface NbkLidSpec { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; front?: boolean; wins?: NbkPane[]; riser?: number; glass?: boolean; seams?: boolean; base?: number; under?: number; k?: NbkSkin; paint?: (F: SbFace, o: number) => void }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` down to `base` or the lower eave (null: open), with windows `wins` in the front one, but for any that would stand over the entrance.
export function nbkRoof(K: NbkKit, ax: "N" | "P", line: NbkLine, l0: number, l1: number, o: NbkLidSpec = {}) {
  const wins = (o.wins ?? []).filter((q) => ax === "P" || l0 > 1 || q.u > K.ky || q.a > K.q1 + 0.3 || q.z < K.q0 - 0.45), c = o.c ?? K.roof, edge = o.edge ?? shade(c, 0.86), th = o.th ?? 0.16, front = ax === "N", P = (x: number, l: number, y: number): NbkPt => (front ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), eave = Math.min(line[0][1], line[m][1]), many = m > 5;
  let f = front ? nbkOut(K, Math.min(...line.map((q) => q[1])) - 0.2, l0 - (o.fo ?? 0.3)) : nbkLo(K, l0 - (o.fo ?? 0.2), eave, line[0][0] - (o.e0 ?? 0.25)), g = front ? Math.min(l1 + (o.bo ?? 0), K.d - 0.012) : nbkHi(K, l1 + (o.bo ?? 0.2), eave, line[0][0] - (o.e0 ?? 0.25));
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.25, -1], [m, m - 1, o.e1 ?? 0.25, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? nbkLo(K, x - e, y - 0.3, l0 - (o.fo ?? 0.3)) : nbkHi(K, x + e, y - 0.3, l0 - (o.fo ?? 0.3))) : k < 0 ? nbkOut(K, y - 0.3, x - e) : Math.min(x + e, K.d - 0.012); if (Math.abs(line[j][0] - x) > 0.02 && ((e > 0 && (x2 - x) * k > 0) || ((x2 - x) * k < 0 && Math.abs(line[j][0] - x) > Math.abs(x2 - x) + 0.01))) L[i] = [x2, Math.abs(s) < 2 ? y + (x2 - x) * s : y]; }
  if (front) for (const [i, j] of [[0, 1], [m, m - 1]]) if (Math.abs(line[j][0] - line[i][0]) < 0.02) L[i][0] = L[j][0] = nbkHi(K, nbkLo(K, line[i][0], eave, f), eave, f);
  // (Its edges and its end walls keep out of the planes that other pieces lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += nbkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += nbkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = nbkInset(K, k, x, f, g, y, y + th); const s = (line[j][1] - line[i][1]) / (line[j][0] - line[i][0]); L[i] = [x + e, Math.abs(s) < 2 ? y + e * s : y]; } }
  nbkTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx);
    if (Math.abs(dx) < 0.02) {   // a riser
      const lo = i && i < m - 1 ? Math.min(y0, y1) + th - 0.02 : Math.min(y0, y1) - (Math.abs(x0 - line[i][0]) > 0.004 ? 0.2 : 0), hi = Math.max(y0, y1) + th - (Math.abs(dy) < 0.02 && m > 2 && Math.abs(i ? L[m - 1][0] - L[m - 2][0] : L[2][0] - L[1][0]) < 0.02 ? 0.02 : 0); if (hi - lo < 0.05) continue; const x = x0 + nbkInset(K, front ? (dy > 0 ? "l" : "r") : dy > 0 ? "f" : "b", x0, f, g, lo, hi); const u = (!i || i === m - 1) && Math.abs(x - x0) > 0.004 ? lo - 0.15 : lo;   // (One that stands in from the wall under it goes on down behind that wall.)
      nbkQuad(K, P(x, f, u), P(x, g, u), P(x, g, hi), P(x, f, hi), Math.abs(dy) < 0.02 ? P(i ? 1 : -1, 0, 0) : h, Math.abs(dy) < 0.02 ? edge : o.riser ?? edge);
      if (o.glass && hi - lo > 0.5 && !(front && ((x0 < 0.12 && K.ends[0] !== "street") || (x0 > K.w - 0.12 && K.ends[1] !== "street")))) { const G = front ? nbkFacet(K, [x, f], [x, g], [dy > 0 ? -1 : 1, 0]) : nbkFacet(K, [f, x], [g, x], [0, dy > 0 ? -1 : 1]); nbkPane(K, G, 0, { a: 0.25, z: G.L - 0.25, u: Math.min(y0, y1) + th + 0.12, v: hi - 0.16, k: "g" }, undefined, many); } continue;
    }
    const col = shade(c, many ? 0.94 + 0.12 * (dy > 0 ? dy / dx : 0) / (1 + Math.abs(dy / dx)) + (i % 2 ? 0.02 : 0) : i % 2 ? 0.95 : 1.03); nbkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    nbkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    if (f < l0 - 0.1 || g > l1 + 0.1 || o.end === null || o.under !== undefined || (!i && line[0][0] - L[0][0] > 0.1) || (i === m - 1 && L[m][0] - line[m][0] > 0.1)) nbkFine(K, () => nbkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), o.under ?? shade(c, 0.5)));
    nbkFine(K, () => nbkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)));
    if (o.seams !== false && !many && Math.hypot(dx, dy) > 1.2) nbkFine(K, () => { const G = g - f, n = sbRound(G / (K.big ? 3.4 : 2.1), 1, 7), at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.024); for (let j = 1; j < n; j++) { const l = f + G * j / n; nbkQuad(K, at(0.01, l - 0.05), at(0.99, l - 0.05), at(0.99, l + 0.05), at(0.01, l + 0.05), h, shade(col, 0.82)); } });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i]; nbkQuad(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  if (o.end === null) return; const end = o.end ?? K.wall;
  // (Where the roof meets its first or last wall higher than its ends begin, that wall is carried up to it. With `front` false the design draws the first one itself. It stands under the slab where the lot
  // line cuts the slab short. A wall that stands in from the one below begins `lap` lower, behind that one, so no gap shows between them.)
  const lap = 0.45, near = (x: number) => (x > 0.004 && x < 0.08) || (x > K.w - 0.08 && x < K.w - 0.004);
  for (const [i, k] of [[0, -1], [m, 1]]) { if (!i && o.front === false) continue; const [x, y] = line[i], cut = (x - L[i][0]) * k > 0.01 || (front && near(x)), v = (cut ? L[i][0] : x) - k * 0.03, hi = cut ? Math.max(y, L[i][1]) + 0.02 : y; if ((y - yb > 0.05 || cut) && Math.abs(line[i ? i - 1 : 1][0] - x) > 0.02) nbkQuad(K, P(v, l0, yb - lap), P(v, l1, yb - lap), P(v, l1, hi), P(v, l0, hi), P(k, 0, 0), shade(end, 0.95)); }
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), l2 = q < 0 ? Math.max(l, f) : Math.min(l, g), at = l2 + nbkInset(K, k, l2, line[0][0], line[m][0], yb, hi), col = shade(end, front && q < 0 ? 1 : 0.95);
    for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) nbkTri(K, P(x0, at, yb), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - yb > 0.01) nbkTri(K, P(x0, at, yb), P(x1, at, yb), P(x1, at, y1), P(0, q, 0), col); }
    if (at !== l || (!front && near(l))) { const u = at - q * 0.02; nbkQuad(K, P(line[0][0], u, yb - lap), P(line[m][0], u, yb - lap), P(line[m][0], u, yb + 0.02), P(line[0][0], u, yb + 0.02), P(0, q, 0), col); }
    if (front && q < 0) { const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; }; o.paint?.(K.F, -at); nbkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k === "slab" ? "plain" : o.k ?? (K.skin === "rib" ? "rib" : "plain"), wins, top); for (const h of wins) nbkPane(K, K.F, -at, h); }
  }
}
export const nbkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): NbkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const nbkBow = (a: number, z: number, y: number, rise: number, m = 7): NbkLine => Array.from({ length: m + 1 }, (_, i) => { const f = Math.PI * i / m; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) * rise] as const; });
// A shallow curve, for a roof bowed between two walls.
export const nbkArc = (a: number, z: number, y: number, rise: number, m = 4, dz = 0): NbkLine => Array.from({ length: m + 1 }, (_, i) => { const u = i / m; return [a + (z - a) * u, y + 4 * rise * u * (1 - u) + dz * u] as const; });
// `m` teeth, each a slope with a riser at its start (`up`) or at its end.
export const nbkSaw = (a: number, z: number, y: number, rise: number, m: number, up = true): NbkLine => Array.from({ length: m }, (_, i) => { const x0 = a + (z - a) * i / m, x1 = a + (z - a) * (i + 1) / m; return up ? [[x0, y], [x0, y + rise], [x1, y]] as const : [[x0, y], [x1, y + rise], [x1, y]] as const; }).flat().filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > 0.01);
// `m` folds, up and down.
export const nbkFold = (a: number, z: number, y: number, rise: number, m: number): NbkLine => Array.from({ length: 2 * m + 1 }, (_, i) => [a + (z - a) * i / (2 * m), y + (i % 2 ? rise : 0)] as const);
// A stepped front: from each side `m` steps up to `rise`, the middle one `mid` of the width.
export const nbkSteps = (a: number, z: number, y: number, rise: number, m = 2, mid = 0.34): NbkLine => { const L: [number, number][] = [], q = (z - a) * (1 - mid) / 2 / m; for (let i = 0; i <= m; i++) { L.push([a + q * i, y + rise * i / m]); if (i < m) L.push([a + q * (i + 1), y + rise * i / m]); } return [...L, ...L.map(([x, v]) => [a + z - x, v] as [number, number]).reverse()]; };
// The wall under a profile at n that looks to the back (or with `q` -1 to the street), down to yb, for a roof whose ends are open.
export function nbkBack(K: NbkKit, line: NbkLine, n: number, yb: number, c: number, q = 1) {
  for (let i = 0; i + 1 < line.length; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) nbkTri(K, [x0, n, yb], [x0, n, y0], [x1, n, y1], [0, q, 0], c); if (y1 - yb > 0.01) nbkTri(K, [x0, n, yb], [x1, n, yb], [x1, n, y1], [0, q, 0], c); }
}
// A slab that slopes from [n0, y0] to [n1, y1] over p0..p1, or with ax "N" from [p0, y0] to [p1, y1] over n0..n1.
export const nbkShed = (K: NbkKit, R: NbkRect, y0: number, y1: number, ax: "N" | "P", o: NbkLidSpec = {}) => (ax === "P" ? nbkRoof(K, "P", [[R[2], y0], [R[3], y1]], R[0], R[1], o) : nbkRoof(K, "N", [[R[0], y0], [R[1], y1]], R[2], R[3], o));
// A solid whose walls lean: over `lo` at y0 and `hi` at y1, for a hopper, a hipped roof or a wedge.
export function nbkTaper(K: NbkKit, lo: NbkRect, y0: number, hi: NbkRect, y1: number, c: number, o: { parts?: string; top?: number; under?: number; tag?: number } = {}) {
  const V = (R: NbkRect, y: number): NbkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: NbkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl", dy = y1 - y0; nbkTop(K, Math.max(y0, y1));
  const lean = [hi[2] - lo[2], lo[1] - hi[1], lo[3] - hi[3], hi[0] - lo[0]];
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) { const j = (i + 1) % 4, h: NbkPt = [H[i][0], H[i][1], lean[i] / dy], col = shade(c, [1, 0.95, 0.92, 0.97][i]); if (Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03) nbkTri(K, A[i], A[j], B[j], h, col, o.tag); if (Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03) nbkTri(K, A[i], B[j], B[i], h, col, o.tag); }
  if (o.top !== undefined) nbkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) nbkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.under, o.tag);
}
// A hipped roof over R whose eaves pass it by e, `rise` over them. `cut` under 1 stops it short with a flat top.
export function nbkHip(K: NbkKit, R: NbkRect, y: number, rise: number, e: number, c = K.roof, cut = 1) {
  const n0 = nbkOut(K, y, R[2] - e), lo: NbkRect = [nbkLo(K, R[0] - e, y, n0), nbkHi(K, R[1] + e, y, n0), n0, Math.min(R[3] + e, K.d - 0.02)], r = Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2 * cut, t = 0.16; nbkTaper(K, lo, y + t, [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], y + t + rise, c, { top: cut < 1 ? shade(c, 0.9) : undefined }); nbkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, shade(c, 0.8), "flr"); nbkFine(K, () => nbkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, shade(c, 0.8), "bu"));
  // (Where the lot line cuts the eave short, its edge is carried down behind the wall below, so no gap shows between them.)
  const set = (R[0] - lo[0] < 0.004 ? "l" : "") + (lo[1] - R[1] < 0.004 ? "r" : ""); if (set) nbkBox(K, lo[0], lo[1], Math.max(lo[2], R[2]) + 0.02, Math.min(lo[3], R[3]) - 0.02, y - 0.25, y, shade(c, 0.8), set);
}

// ---- round things --------------------------------------------------------------------------------------------
export interface NbkDrumSpec { sides?: number; r1?: number; half?: boolean; top?: number | null; under?: number; tag?: number; arc?: readonly [number, number]; each?: (G: SbFace, i: number, face: number) => void; rest?: readonly [y: number, n: number] }
// An upright drum about (p, n), r to its corners, one face to the front. `each` draws on a side, given its face and how squarely that looks to the street (1 to -1). `half` leaves out the sides that look away from it, and `arc` the
// sides outside its two angles in turns (0 to the street, 0.25 towards the far end of p). `top` is its lid's colour (null: none). With `rest` the
// sides left out are plain ones that begin at the height of the roof behind the drum, or at its foot where they stand before that body's front at n.
// Side i of a drum from the roof behind it up, or from its foot (NbkDrumSpec.rest).
export function nbkRest(K: NbkKit, i: number, at: (i: number, R: number, y: number) => NbkPt, r: number, r1: number, y0: number, y1: number, rest: readonly [y: number, n: number], h: NbkPt, c: number, tag?: number) {
  const y = Math.min(at(i - 1, r, y0)[1], at(i, r, y0)[1]) < rest[1] - 0.02 ? y0 : Math.max(y0, rest[0]), q = r + (r1 - r) * (y - y0) / (y1 - y0); if (y1 - y > 0.03) nbkQuad(K, at(i - 1, q, y), at(i, q, y), at(i, r1, y1), at(i - 1, r1, y1), h, c, tag);
}
export function nbkDrum(K: NbkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: NbkDrumSpec = {}) {
  const m = o.sides ?? 10, r1 = o.r1 ?? r, at = (i: number, R: number, y: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * R, n - Math.cos(f) * R, y]; }; nbkTop(K, y1);
  for (let i = 0; i < m; i++) {
    const f = i / m * Math.PI * 2, h: NbkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1], turn = i / m > 0.5 ? i / m - 1 : i / m; if ((o.half && face < -0.25) || (o.arc && (turn < o.arc[0] || turn > o.arc[1]))) { if (o.rest) nbkRest(K, i, at, r, r1, y0, y1, o.rest, h, shade(c, 0.9), o.tag); continue; }
    const col = shade(c, 0.9 + 0.12 * Math.max(0, face)), A = at(i - 1, r, y0), B = at(i, r, y0); nbkQuad(K, A, B, at(i, r1, y1), at(i - 1, r1, y1), h, col, o.tag); if (o.each) o.each(nbkFacet(K, [A[0], A[1]], [B[0], B[1]], [h[0], h[1]]), i, face);
  }
  const lid = (R: number, y: number, up: number, col: number) => { for (let i = 1; i + 1 < m; i++) nbkTri(K, at(0, R, y), at(i, R, y), at(i + 1, R, y), [0, 0, up], col, o.tag); }; if (o.top !== null) lid(r1, y1, 1, o.top ?? shade(c, 0.9)); if (o.under !== undefined) lid(r, y0, -1, o.under);
}
// A cone or a dome over a drum: rows of [share of r, height].
export function nbkCone(K: NbkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; dome?: boolean; tag?: number } = {}) {
  const m = o.sides ?? 10, rows = o.dome ? [[1, 0], [0.74, 0.62], [0, 1]] : [[1, 0], [0, 1]], at = (i: number, k: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0] * r, n - Math.cos(f) * rows[k][0] * r, y + rows[k][1] * h]; }; nbkTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: NbkPt = [Math.sin(f), -Math.cos(f), 0.6], col = shade(c, i % 2 ? 0.95 : 1.03); for (let k = 1; k < rows.length; k++) { nbkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col, o.tag); if (rows[k][0] > 0) nbkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col, o.tag); } }
}
// A disc that faces the street, th thick from its face at n: a clock, a wheel or a bell's mouth. `rim` colours its edge.
export function nbkDisc(K: NbkKit, p: number, n: number, y: number, r: number, th: number, c: number, o: { m?: number; rim?: number; tag?: number; back?: boolean } = {}) {
  const m = o.m ?? 10, at = (i: number, q: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * r, q, y + Math.cos(f) * r]; }; nbkTop(K, y + r);
  for (let i = 1; i + 1 < m; i++) { nbkTri(K, at(0, n), at(i, n), at(i + 1, n), [0, -1, 0], c, o.tag); if (o.back) nbkTri(K, at(0, n + th), at(i, n + th), at(i + 1, n + th), [0, 1, 0], c, o.tag); }
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2; nbkQuad(K, at(i - 1, n), at(i, n), at(i, n + th), at(i - 1, n + th), [Math.sin(f), 0, Math.cos(f)], o.rim ?? shade(c, 0.8)); }
}
// A round duct through points, `sides`-sided, mitred at each turn. `mouth` closes its last end in that colour, and `foot` its first.
export function nbkTube(K: NbkKit, pts: readonly NbkPt[], r: number, c: number, o: { sides?: number; mouth?: number; foot?: number } = {}) {
  const m = o.sides ?? 6, sub = (A: NbkPt, B: NbkPt) => [B[0] - A[0], B[1] - A[1], B[2] - A[2]], unit = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((q) => q / l); }, x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const D = pts.slice(1).map((q, i) => unit(sub(pts[i], q))); let u = unit(x(D[0], Math.abs(D[0][1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = x(D[0], u); nbkTop(K, Math.max(...pts.map((q) => q[2])) + r);
  let ring = Array.from({ length: m }, (_, i) => { const f = (i + 0.5) / m * Math.PI * 2; return [0, 1, 2].map((k) => pts[0][k] + (u[k] * Math.cos(f) + w[k] * Math.sin(f)) * r); });
  if (o.foot !== undefined) for (let i = 1; i + 1 < m; i++) nbkTri(K, ring[0] as unknown as NbkPt, ring[i] as unknown as NbkPt, ring[i + 1] as unknown as NbkPt, D[0].map((v) => -v) as unknown as NbkPt, o.foot);
  for (let i = 0; i < D.length; i++) {
    const cut = i + 1 < D.length ? unit([0, 1, 2].map((k) => D[i][k] + D[i + 1][k])) : D[i], Q = pts[i + 1] as unknown as number[], next = ring.map((v) => { const t = dot([0, 1, 2].map((k) => Q[k] - v[k]), cut) / dot(D[i], cut); return [0, 1, 2].map((k) => v[k] + D[i][k] * t); }), mid = [0, 1, 2].map((k) => (pts[i][k] + Q[k]) / 2);
    for (let j = 0; j < m; j++) { const A = ring[j], B = ring[(j + 1) % m], C = next[(j + 1) % m], E = next[j], g = [0, 1, 2].map((k) => (A[k] + B[k] + C[k] + E[k]) / 4 - mid[k]), h = g.map((v, k) => v - D[i][k] * dot(g, D[i])) as unknown as NbkPt; nbkQuad(K, A as unknown as NbkPt, B as unknown as NbkPt, C as unknown as NbkPt, E as unknown as NbkPt, h, shade(c, 0.88 + 0.14 * Math.max(0, h[2] / r))); } ring = next;
  }
  if (o.mouth !== undefined) { const h = D[D.length - 1] as unknown as NbkPt; for (let i = 1; i + 1 < m; i++) nbkTri(K, ring[0] as unknown as NbkPt, ring[i] as unknown as NbkPt, ring[i + 1] as unknown as NbkPt, h, o.mouth); }
}
// A ship's vent on a roof: a pipe that bends to the street and opens in a dark mouth (`dir` -1), or to an end of the lot (0: toward p = 0, 1: toward p = w).
export const nbkVent = (K: NbkKit, p: number, n: number, y0: number, h: number, r: number, c: number, dir = -1) => { const e = r * 1.7, q: NbkPt = dir < 0 ? [p, n - e, y0 + h] : [p + (dir ? e : -e), n, y0 + h]; nbkTube(K, [[p, n, y0], [p, n, y0 + h], q], r, c, { mouth: 0x23303a }); };

// ---- bars, hooks and lamps ------------------------------------------------------------------------------------------
// A square bar between two points. A short thin one has no back.
export function nbkBar(K: NbkKit, P: NbkPt, Q: NbkPt, th: number, c: number, o: { tag?: number } = {}) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: NbkPt, i: number, j: number): NbkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as NbkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; nbkTop(K, Math.max(P[2], Q[2]));
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as NbkPt; if (th < 0.2 && th * l < 0.35 && h[1] > 1.2) continue; nbkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i), o.tag); }
}
// Upright posts on the ground, clear of the way to the door: one that would stand in it moves to its edge.
export function nbkPostsAt(K: NbkKit, ps: readonly number[], th: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.06, Math.min(K.w - th / 2 - 0.06, q)); const g = Math.max(K.q1 - K.pd, K.lane + 0.14) + th / 2 + 0.03; if (Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.05 && p < K.w - th / 2 - 0.05 && !out.some((v) => Math.abs(v - p) < th + 0.25)) out.push(p); } return out;
}
export const nbkPost = (K: NbkKit, p: number, n: number, y0: number, y1: number, th: number, c: number) => { nbkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "flr"); nbkFine(K, () => nbkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "b")); };
// A rail over p0..p1 at n on a floor at y. Its top bar stays from afar. `solid` makes it a sheet in colour c.
export function nbkRail(K: NbkKit, p0: number, p1: number, n: number, y: number, c: number, solid = false) {
  n = nbkOut(K, y, n); p0 = nbkLo(K, p0, y, n); p1 = nbkHi(K, p1, y, n); if (p1 - p0 < 0.35) return; if (solid) { nbkBox(K, p0, p1, n, n + 0.07, y + 0.05, y + 1, c, "fb"); return; } nbkBox(K, p0, p1, n, n + 0.07, y + 0.88, y + 0.99, c, "f");
  nbkFine(K, () => { nbkBox(K, p0, p1, n, n + 0.07, y + 0.88, y + 0.99, c, "bt"); nbkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.45, y + 0.52, c, "f"); const m = sbRound((p1 - p0) / 1.7, 1, 10); for (let i = 0; i <= m; i++) { const p = p0 + 0.04 + (p1 - p0 - 0.08) * i / m; sbQ(K.F, p - 0.035, p + 0.035, -n + 0.012, y, y + 0.88, c); } });
}
// A platform or a canopy over p0..p1 from the wall at nw out to `no`, its top at y and `th` thick. `lit` makes its underside shine.
export function nbkShelf(K: NbkKit, p0: number, p1: number, no: number, nw: number, y: number, th: number, c: number, lit = false) { no = nbkOut(K, y - th, no); if (nw - no < 0.1) return no; nbkBox(K, p0, p1, no, nw, y - th, y, c, "ft"); nbkFine(K, () => nbkBox(K, p0, p1, no, nw, y - th, y, c, "lru", lit ? { under: NBK_AMBER } : {})); if (lit) nbkFine(K, () => nbkQuad(K, [nbkLo(K, p0 + 0.1, 0, -1), no + 0.08, y - th - 0.014], [nbkHi(K, p1 - 0.1, 0, -1), no + 0.08, y - th - 0.014], [nbkHi(K, p1 - 0.1, 0, -1), nw - 0.02, y - th - 0.014], [nbkLo(K, p0 + 0.1, 0, -1), nw - 0.02, y - th - 0.014], [0, 0, -1], NBK_AMBER, NBK_GLOW)); return no; }
// A flat ribbon `wd` wide along points [p, y], from n to n + th: a hook, a cable's curve, a letterless sign's outline.
export function nbkCurl(K: NbkKit, pts: NbkLine, n: number, th: number, wd: number, c: number, o: { tag?: number; back?: boolean; taper?: number } = {}) {
  const m = pts.length - 1, nm = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), at = (i: number, k: number, q: number): NbkPt => { const e = k * wd / 2 * (1 - (o.taper ?? 0) * i / m); return [pts[i][0] + nm[i][0] * e, q, pts[i][1] + nm[i][1] * e]; }; nbkTop(K, Math.max(...pts.map((q) => q[1])));
  for (let i = 0; i < m; i++) { nbkQuad(K, at(i, -1, n), at(i + 1, -1, n), at(i + 1, 1, n), at(i, 1, n), [0, -1, 0], c, o.tag); if (o.back !== false) nbkQuad(K, at(i, -1, n + th), at(i + 1, -1, n + th), at(i + 1, 1, n + th), at(i, 1, n + th), [0, 1, 0], c, o.tag); for (const k of [-1, 1]) nbkFine(K, () => nbkQuad(K, at(i, k, n), at(i + 1, k, n), at(i + 1, k, n + th), at(i, k, n + th), [nm[i][0] * k, 0, nm[i][1] * k], shade(c, 0.8), o.tag)); }
}
// A crane's hook, `h` tall, hanging from (p, n, y): a block and the hook under it.
export function nbkHook(K: NbkKit, p: number, n: number, y: number, h: number, c: number, block = K.dark) {
  const r = h * 0.25, yc = y - h + r * 1.25, th = h * 0.13; nbkBox(K, p - h * 0.13, p + h * 0.13, n - th * 0.3, n + th * 1.3, y - h * 0.34, y, block, "fblru"); const L: [number, number][] = [[p, y - h * 0.34], [p, yc + r * 1.1]]; for (let i = 0; i <= 7; i++) { const f = Math.PI * (0.42 - 1.42 * i / 7); L.push([p + Math.cos(f) * r, yc + Math.sin(f) * r]); } L.push([p - r * 1.02, yc + r * 0.45]); nbkCurl(K, L, n, th, h * 0.13, c, { taper: 0.35 });
}
// A small lamp that shines red after dark, on a mast or the corner of a frame.
export const nbkRed = (K: NbkKit, p: number, n: number, y: number, r = 0.14) => nbkBox(K, p - r, p + r, n - r, n + r, y, y + r * 2, NBK_RED, "fblrt", { tag: NBK_GLOW });
// A caged bulkhead lamp on the front wall at n, over or beside the door.
export const nbkBulk = (K: NbkKit, p: number, n: number, y: number) => nbkFine(K, () => { sbQ(K.F, p - 0.15, p + 0.15, -n + 0.05, y - 0.05, y + 0.37, K.dark); nbkQuad(K, [p - 0.09, n - 0.09, y], [p + 0.09, n - 0.09, y], [p + 0.09, n - 0.09, y + 0.32], [p - 0.09, n - 0.09, y + 0.32], [0, -1, 0], 0xffe0a0, NBK_WARM); nbkBox(K, p - 0.11, p + 0.11, n - 0.12, n, y + 0.33, y + 0.38, K.dark, "flrt"); nbkBox(K, p - 0.02, p + 0.02, n - 0.12, n - 0.1, y, y + 0.33, K.dark, "f"); });
// Rails and rungs up a wall face from y0 to y1 at t.
export const nbkLadder = (K: NbkKit, F: SbFace, t: number, o: number, y0: number, y1: number, c: number) => nbkFine(K, () => { for (const q of [-0.22, 0.17]) sbQ(F, t + q, t + q + 0.05, o + 0.1, y0, y1, c); for (let y = y0 + 0.4; y < y1; y += 0.75) sbQ(F, t - 0.17, t + 0.17, o + 0.09, y, y + 0.05, c); });
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function nbkStair(K: NbkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number) {
  const k = Math.sign(p1 - p0); for (const [q, h] of [[n0, -1], [n1, 1]]) nbkQuad(K, [p0, q, y0 - 0.02], [p1, q, y1 - 0.32], [p1, q, y1], [p0, q, y0 + 0.3], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); nbkQuad(K, [p0, n0, y0 - 0.02], [p1, n0, y1 - 0.32], [p1, n1, y1 - 0.32], [p0, n1, y0 - 0.02], [k, 0, -1], shade(c, 0.6)); nbkQuad(K, [p0, n0 + 0.02, y0 + 0.2], [p1, n0 + 0.02, y1 - 0.08], [p1, n1 - 0.02, y1 - 0.08], [p0, n1 - 0.02, y0 + 0.2], [-k, 0, 1], shade(c, 0.8)); nbkFine(K, () => { nbkBar(K, [p0, n0 + 0.05, y0 + 1.1], [p1, n0 + 0.05, y1 + 0.95], 0.08, c); for (let i = 0; i < 4; i++) { const u = i / 3, p = p0 + (p1 - p0) * u, y = y0 + (y1 - y0) * u; nbkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y + 0.1, y + 1, c, "flr"); } });
}
// A chimney, with a pot where it is brick.
export function nbkStack(K: NbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, band?: number) {
  nbkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); nbkBox(K, p0 - 0.09, p1 + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.2, band ?? shade(c, 1.15), "ftlr"); nbkFine(K, () => { nbkBox(K, p0 - 0.09, p1 + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.2, band ?? shade(c, 1.15), "bu"); if (band !== undefined) nbkBox(K, p0 - 0.02, p1 + 0.02, n0 - 0.02, n1 + 0.02, y1 - 0.8, y1 - 0.35, band, "fblr"); const [x, z] = sbPt(K.F, (p0 + p1) / 2, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.4, z, 0.14, 0.42, 0x8a5a44, 5); });
}
// Four legs from the square `lo` at y0 to `hi` at y1, as a yard gantry or a crane's portal has, with a sill beam along each side and braces on the front.
export function nbkLegs(K: NbkKit, lo: NbkRect, y0: number, hi: NbkRect, y1: number, th: number, c: number, brace = false) {
  const V = (i: number, u: number): NbkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }; for (let i = 0; i < 4; i++) nbkBar(K, V(i, 0), V(i, 1), th, c); if (brace) { nbkBar(K, V(0, 0.04), V(1, 0.96), th * 0.55, c); nbkFine(K, () => { nbkBar(K, V(0, 0.96), V(3, 0.04), th * 0.55, c); nbkBar(K, V(1, 0.96), V(2, 0.04), th * 0.55, c); }); }
}
// The front door with its steps, its path and a lamp beside it. A design calls it last. `hood` puts a small bold canopy over a plain one.
export function nbkDoor(K: NbkKit, wall = K.wall, hood = true) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(0xc4ccd0, K.dark, 0.18), wood = K.frame;
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (K.G < K.N || !K.N) drawEntry(s, b, { stone, wood, wall: shade(wall, 0.8), hood });
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: wood, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK);
    for (let k = 0; k < E.steps; k++) nbkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, K.N - E.way!.land - k * SE_TREAD, k ? K.N - E.way!.land - (k - 1) * SE_TREAD : K.N, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); if (b.n0 > 0.45) sbFlat(F, K.pd - E.lane, K.pd + E.lane, 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9));
  }
  s.fineFrom(m + 30); const t = K.q0 - 0.24; if (E && t > 0.3 && K.b.n0 + K.G > 0.14 && (!K.N || K.G === K.N) && E.kind !== ENTRY.porch) nbkBulk(K, t, K.G, E.sill + 1.75);   // (Without an entrance of its own the building may get wide service doors, which reach as far as the lamp.)
}
// The paving of an undercroft before a ground floor that stands back (nbkUnder): the floor at the ground, and the lit ceiling under what is over it at y.
export function nbkCroft(K: NbkKit, p0: number, p1: number, y: number, lit = true) { if (K.G < 0.3) return; for (const [q, r] of [[p0, Math.min(p1, K.pd - K.lane)], [Math.max(p0, K.pd + K.lane), p1]]) if (r - q > 0.1) sbFlat(K.F, q, r, -K.G, -0.02, SB_G + 0.03, 0xb4bcc0); nbkQuad(K, [p0, 0.02, y], [p1, 0.02, y], [p1, K.G, y], [p0, K.G, y], [0, 0, -1], lit ? lerpColor(NBK_AMBER, 0xffffff, 0.2) : shade(K.pale, 0.6), lit ? NBK_GLOW : undefined); }
// Tiles of an atlas kind for a whole wall (NbkSpec.tile): ribbons of glass, a grid of offices and a curtain of glass.
export const NBK_TILE = { ribbon: (v: number) => sbVar(FACADE.RIBBON, v % 4), office: (v: number) => sbVar(FACADE.OFFICE, v % 4), glass: (v: number) => sbVar(FACADE.CURTAIN, [1, 3][v % 2]), slot: (v: number) => sbVar(FACADE.BRUTALIST, v % 4), pair: FACADE.PUNCHED + 64 };
// A row of letters for a wall `L` long: `k` in each bay about `pitch` m wide, at most `most` of them.
export const nbkRow = (L: number, k: string, pitch = 2.8, most = 7) => k.repeat(sbRound(L / pitch, 1, most));
// A body of `f` storeys on the ground, over R: the ground floor's windows by `g` and the upper ones' by `u`. Its height is returned.
export function nbkBody(K: NbkKit, R: NbkRect, f: number, c: number, o: NbkSpec & { g?: string; u?: string; low?: number; extra?: number } = {}) {
  const top = nbkY(K, f) + (o.extra ?? 0), set = (fr?: string): NbkSpec => ({ ...o, fr }); if (f < 2) { nbkMass(K, R[0], R[1], R[2], R[3], SB_G, top, o.low ?? c, set(o.g)); return top; }
  nbkMass(K, R[0], R[1], R[2], R[3], SB_G, K.h1, o.low ?? c, { ...set(o.g), top: undefined, paint: undefined }); nbkMass(K, R[0], R[1], R[2], R[3], K.h1, top, c, { ...set(o.u ?? o.g), rows: f - 1 }); return top;
}
