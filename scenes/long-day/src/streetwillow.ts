// The kit of Willow Creek's buildings: a village of painted cottages, shops and mills on hills along a creek (streetwillowhouses.ts, streetwillowshops.ts and
// streetwillowtowers.ts draw with it; streetwillowhill.ts does not).
//
// A building is a few **masses** (wlkMass: a box whose windows are written as a row of letters) under roofs. A straight roof is a **profile** (wlkRoof: a line of points drawn out along
// the lot's depth or along the street). A soft one is a **sheet** (wlkSheet: any curved surface over a small grid, which sags, rolls or sweeps), and the lines wlkRolled, wlkOgee, wlkKeel and
// wlkSwoop make are the town's own outlines. **Lace** (wlkLace, wlkBarge) is one flat board with cut teeth. Shaped panes (wlkGlass) are lit rooms like any sash.
//
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (WlkKit.N), and the porch is what lies before it.
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the posts, and the windows' panes.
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
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbVar, sbWall, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type WlkSkin = "batten" | "lap" | "scallop" | "shingle" | "stone" | "plain";
export type WlkPt = readonly [p: number, n: number, y: number];
export type WlkLine = readonly (readonly [x: number, y: number])[];
export interface WlkPane { a: number; z: number; u: number; v: number; k: string }
export interface WlkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface WlkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the house's body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: WlkPlane[]; big: boolean; many: boolean; skin: WlkSkin; shakes: boolean; lace: number;   // (big: flats and wide fronts, whose pieces are larger and fewer)

  wall: number; trim: number; hue: number; roof: number; alt: number; dark: number; post: number; stone: number; iron: number; brick: number;
}
export const WLK_PALE = [0xc6d6b4, 0xb8d0b8, 0xd2dab0], WLK_GLOW = -6, WLK_AMBER = 0xf0b060, WLK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
export const wlkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

export function wlkStart(b: Building, s: Batch, rnd: Rand, wrap = false): WlkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12), flats = w > 18 || /row$|flats$/.test(b.type);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), pale = wlkLum(b.wall) > 0.55, N = open ? E!.n - b.n0 : 0;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: ky + 0.24, fh: 2.85, ends, left, room, planes: [], big: flats, many: b.floors * w > 16, skin: b.mat === "stone" ? "stone" : b.mat === "wood" ? (["lap", "scallop", "batten", "lap"] as const)[Mi(60, 4)] : "plain", shakes: b.year < 1962, lace: wlkLum(b.trim) > 0.55 ? b.trim : lerpColor(b.wall, 0xfff8e8, 0.75),
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, pale ? 0.4 : 0.3), dark: lerpColor(b.wall, 0x4a3626, 0.68), post: wlkLum(b.trim) > 0.4 ? b.trim : lerpColor(b.wall, 0xf0e2c4, 0.6), stone: b.mat === "stone" ? b.wall : 0xb4a68e, iron: 0x4a5450, brick: 0xa8604a };
}
export const wlkFine = (K: WlkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const wlkTop = (K: WlkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const wlkEnd = (K: WlkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const wlkOut = (K: WlkKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const wlkLo = (K: WlkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.013), wlkHi = (K: WlkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.013));
export const wlkY = (K: WlkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by.
export function wlkTri(K: WlkKit, P: WlkPt, Q: WlkPt, R: WlkPt, h: WlkPt, c: number, tag?: number) {
  const g = (v: WlkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const wlkQuad = (K: WlkKit, P: WlkPt, Q: WlkPt, R: WlkPt, S: WlkPt, h: WlkPt, c: number, tag?: number) => { wlkTri(K, P, Q, R, h, c, tag); wlkTri(K, P, R, S, h, c, tag); };
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const wlkGlow = (K: WlkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) wlkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], WLK_AMBER, WLK_GLOW); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of wlkBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function wlkInset(K: WlkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// How far a side of a box from y up reaches down behind a wall that ends there and stands level with it or a little outside it, so that no sky shows between them.
const wlkTuck = (K: WlkKit, k: string, at: number, a: number, z: number, y: number, least = -0.035): number => {
  const s = k === "f" || k === "l" ? 1 : -1; let d = 0; if (y > 0.7 && "fblr".includes(k)) for (const q of K.planes) { const g = (at - q.at) * s; if (q.k === k && g > least && g < 0.12 && q.v < y + 0.04 && q.v > y - 0.12 && Math.min(q.z, z) - Math.max(q.a, a) > 0.3) d = Math.max(d, 0.2 + 2 * Math.max(0, g) + y - q.v); } return d;
};
// A side of a solid from y up to v that reaches down behind the wall below it: `reach` gives how far for the plane it ends up in. Returns how far it steps in, as wlkInset does, and how far it reaches down.
const wlkSink = (K: WlkKit, k: string, at: number, a: number, z: number, y: number, v: number, reach: (at: number) => number): [number, number] => {
  let d = reach(at), e = wlkInset(K, k, at, a, z, y - d, v); for (let i = 0; i < 5 && reach(at + e) > d + 0.001; i++) { K.planes.pop(); d = reach(at + e); e += wlkInset(K, k, at + e, a, z, y - d, v); } return [e, d];
};
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function wlkBox(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = wlkOut(K, y0, n0); p0 = wlkLo(K, p0, y0); p1 = wlkHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; wlkTop(K, y1);
  const T: Record<string, number> = {}; const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + wlkInset(K, k, at, a, z, u - (T[k] = wlkTuck(K, k, at, a, z, u)), v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0 - T.f, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0 - T.l, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0 - T.r, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// What is left of t0..t1 without the holes that cross u..v.
export function wlkLess(t0: number, t1: number, H: readonly WlkPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function wlkClad(K: WlkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: WlkSkin, H: readonly WlkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "stone" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of wlkLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  wlkFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 2 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : (K.many ? 1 : 0.85) * (K.big ? 2.4 : 1)), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "scallop" && !side && !K.many) { const m = sbRound(L / (0.62 * big), 2, 16), e = L / m; for (let y = y0 + 0.62; y < y1 - 0.3; y += 1.05 * big) { row(y, y + 0.05, 0.012, shade(c, 0.84)); for (let i = 0; i < m; i++) { const q = t0 + e * i, [p0, p1] = span(y + 0.05); if (q < p0 || q + e > p1 || H.some((h) => h.a < q + e + 0.1 && h.z > q - 0.1 && h.u < y + 0.1 && h.v > y - 0.34)) continue; const A = sbPt(F, q + 0.03, o + 0.013), B = sbPt(F, q + e - 0.03, o + 0.013), C = sbPt(F, q + e / 2, o + 0.013), O = sbPt(F, 0, 0), N = sbPt(F, 0, 1); K.s.tri(A[0], y, A[1], B[0], y, B[1], C[0], y - 0.26, C[1], shade(c, 0.84), [N[0] - O[0], 0, N[1] - O[1]]); } } }
    if (k === "lap" || (k === "scallop" && (side || K.many))) { const q = (K.many ? 0.7 : 0.6) * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.8)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, y + (side ? 0.6 : 0.38), 0.014, shade(c, 0.86));
  });
}
// A convex polygon [t, y] on a face, o out from it: in a plain colour, or (`c` null) a lit pane, which is dark by day and one room in two warm after dark.
export function wlkPoly(K: WlkKit, F: SbFace, o: number, v: readonly (readonly [number, number])[], c: number | null) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), q = v.map(([x, y]) => { const [a, b] = sbPt(F, x, o); return [a, y, b] as const; }); if (c === null) K.s.aux.set(WLK_LIGHT[1] / 128 + K.cell++ + 0.03, 1 - 46 / 128, WLK_LIGHT[0]);
  for (let i = 2; i < q.length; i++) K.s.tri(...q[0], ...q[i - 1], ...q[i], c ?? 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], c === null); if (c === null) K.s.aux.set(0, 0, -1);
}
// Points of a round-headed (`rise` tall, from a to z over y), pointed or many-sided shape, to give to wlkPoly.
export const wlkHead = (a: number, z: number, y: number, rise: number, n = 5): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 + Math.cos(f) * (z - a) / 2, y + Math.sin(f) * rise]; });
export const wlkDisc = (t: number, y: number, r: number, n = 8, turn = 0.5): [number, number][] => Array.from({ length: n }, (_, i) => { const f = (i + turn) / n * Math.PI * 2; return [t + Math.sin(f) * r, y + Math.cos(f) * r]; });
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between posts, "S" a shop window over its panel, "x" a sash between shutters, "b" one over a box of flowers, "a" one under a round head,
// "v" one under a pointed head, "o" a round one, "l" a louvred or boarded opening.
export function wlkPane(K: WlkKit, F: SbFace, o: number, h: WlkPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h" || k === "S", e = big ? 0.09 : 0.12, c = big ? K.dark : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  if (k === "o") { const q = Math.min(z - a, v - u) / 2, y = (u + v) / 2; wlkFine(K, () => wlkPoly(K, F, o + 0.03, wlkDisc(m, y, q + 0.1), c)); wlkPoly(K, F, o + 0.045, wlkDisc(m, y, q), null); if (!plain && !K.many) wlkFine(K, () => { sbQ(F, m - q * 0.92, m + q * 0.92, o + 0.06, y - 0.03, y + 0.03, c); sbQ(F, m - 0.03, m + 0.03, o + 0.07, y - q * 0.92, y + q * 0.92, c); }); return; }
  wlkFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (k === "a" || k === "v" ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); wlkFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (k === "S" ? 3.2 : K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, k === "S" ? sbOldShop(K.b.shop + i) : WLK_LIGHT, k === "S" ? lerpColor(K.trim, K.hue, 0.5) : 0xffffff, K.cell++);
  if (k === "a" || k === "v") { const n = z - a > 1.2 ? 6 : 4, at = (q: number): [number, number][] => (k === "a" ? wlkHead(a - q, z + q, v, (z - a) / 2 + q, n) : [[z + q, v], [m, v + (z - a) * 0.85 + q * 1.7], [a - q, v]]); wlkFine(K, () => wlkPoly(K, F, o + 0.03, at(e), c)); wlkPoly(K, F, o + 0.045, at(0), null); }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) sbQ(F, p, q, o + 0.04, u, v, K.hue);
  if (k === "b") wlkFine(K, () => { const y = u - 0.12; sbQ(F, a - 0.06, z + 0.06, o + 0.24, y - 0.24, y, shade(K.hue, 0.85)); sbQ(F, a - 0.02, z + 0.02, o + 0.2, y, y + 0.17, 0x5f8f4a); const m = K.many ? 1 : 2; for (let i = 0; i < m; i++) { const p = a + (z - a) * (i + 0.5) / m; sbQ(F, p - 0.12, p + 0.12, o + 0.215, y + 0.05, y + 0.22, (i + K.b.model) % 2 ? 0xf0d060 : 0xe07a8a); } if (!K.many) sbFlat(F, a - 0.06, z + 0.06, o, o + 0.24, y, 0x5f8f4a); });
  if (plain || k === "S") return; if ((K.big || (K.many && K.b.floors > 2)) && !big) { wlkFine(K, () => sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.045, (u + v) / 2 + 0.045, c)); return; } wlkFine(K, () => {
    const lip = (p: number, q: number, y0: number, y1: number, out: number, parts: string) => { sbQ(F, p, q, o + out, y0, y1, c); if (!K.many) sbFlat(F, p, q, o + 0.03, o + out, parts === "t" ? y1 : y0, shade(c, parts === "t" ? 1.05 : 0.7), parts === "t" ? 1 : -1); };
    const low = Math.abs(u - 0.04 - K.sill) < 0.03 || Math.abs(u - 0.07 - SB_G) < 0.03 ? 0.04 : 0; if (big && F === K.F && lips) lip(a - e - 0.04, z + e + 0.04, v + 0.06, v + 0.18, 0.12, "u"); if (lips) lip(a - e - 0.03, z + e + 0.03, u - 0.14 - low, u - 0.04 - low, 0.12, "t");
    if (big) { const n = sbRound((z - a) / (K.big ? 2.2 : 1.25), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.055, a + (z - a) * i / n + 0.055, o + 0.075, u, v, c); if (v - u > 1.9) sbQ(F, a, z, o + 0.065, v - 0.72, v - 0.62, c); }
    else { sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.035, (u + v) / 2 + 0.035, c); if (z - a > (K.many ? 1.1 : 0.7)) sbQ(F, m - (z - a > 1.4 ? 0.09 : 0.025), m + (z - a > 1.4 ? 0.09 : 0.025), o + 0.07, u, v, c); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, "S" a shop window, and wlkPane's "x", "b", "a", "v", "o" and "l". On the door's wall they leave the entrance clear.
export function wlkPanes(K: WlkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): WlkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: WlkPane[] = [], keep: WlkPane = { a: K.q0 - 0.24, z: K.q1 + 0.24, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h" || k === "S") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.33), u = y0 + 0.92, v = y1 - Math.max(0.42, Math.min(0.75, H * 0.2));
    if (k === "t" || k === "a") { u = y0 + 0.55; if (k === "a") v -= e * 0.8; } else if (k === "v") { u = y0 + 0.7; v = Math.min(v, u + 2.1) - e * 1.7; } else if (k === "o") { e = Math.min(0.55, W * 0.32); const q = Math.min(v - e, y0 + H * 0.62); u = q - e; v = q + e; } else if (k === "S") { e = W / 2 - 0.16; u = y0 + 0.06; v = Math.min(y1 - 0.5, y0 + 3.05); } else if (k === "p") { e = Math.min(1, W * 0.4); v = Math.min(v, u + 1.8); } else if (k === "w" || k === "b") v = Math.min(v, u + 1.75); else if (k === "s") { e = Math.min(0.42, W * 0.3); u = Math.max(u, v - 0.9); } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.24; v = y1 - 0.24; } else if (k === "x") { e = Math.min(0.45, (W - 1.25) / 2); v = Math.min(v, u + 1.8); } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.2; v = y1 - 0.5; }
    if (door && u < K.ky) { if (k === "g" || k === "S") { for (const [a, z] of wlkLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
export interface WlkSpec { k?: WlkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// A solid with walls (one that steps in from the wall below it reaches down behind that wall, so no crack shows): its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function wlkMass(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: WlkSpec = {}) {
  n0 = wlkOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); const was = [p0, p1]; if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; wlkTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "stone" ? sbVar(FACADE.VICT_PLAIN, 2) : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: WlkPane[] = []; for (let r = 0; r < rows; r++) H.push(...wlkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  const T: Record<string, number> = {}, own = (k: string, at: number, u: number, v: number, from = at) => { const t = wlkTuck(K, k, at, u, v, y0, 0.004), [e, d] = wlkSink(K, k, at, u, v, y0, y1, (p) => (y0 < 1 ? 0 : p !== from ? Math.max(t, 0.1) : t)); T[k] = d; return e; }, e0 = parts.includes("f") ? own("f", n0, p0, p1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = all(o.fr ?? ".", p0, p1, door), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, y0 - T.f, y1, c, tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1));
    if (!o.bare) wlkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) wlkPane(K, F, -n0, h, o.trim); if (!o.bare && k !== "plain" && k !== "stone" && tall) wlkFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = wlkEnd(K, e), q = e ? p1 : p0, x = q + own(e ? "r" : "l", q, n0, n1, was[e]), at = e ? x - K.w : -x, low = y0 - T[e ? "r" : "l"], edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, low, y1, shade(c, 0.95), tile, 0, sbRound(len / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (!party && !o.bare) wlkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") wlkPane(K, S, at, h, o.trim); else wlkFine(K, () => wlkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { n1 += own("b", n1, p0, p1); sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (tall) wlkFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : K.many ? 5 : 3.8), 1, 4), q = (p1 - p0) / m, x = Math.max(rows, Math.round((y1 - y0) / 3.4)), h = (y1 - y0) / x; for (let r = 0; r < x; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, WLK_LIGHT, 0xffffff, K.cell++); } }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface WlkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: WlkSkin; wins?: WlkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number; sag?: number; glaze?: boolean; porch?: number; walls?: readonly [number, number] }
// A profile without what would pass the lot: its ends are cut where the neighbours', the pavement's or the back's limits cross it.
function wlkTrim(K: WlkKit, ax: "N" | "P", line: WlkLine): WlkLine {
  const end = line[line.length - 1], y0 = line[0][1] - 0.02, y1 = end[1] - 0.02, lo = ax === "N" ? wlkLo(K, line[0][0], y0) : wlkOut(K, y0, line[0][0]), hi = ax === "N" ? wlkHi(K, end[0], y1) : Math.min(end[0], K.rear); if (lo <= line[0][0] + 0.001 && hi >= end[0] - 0.001) return line;
  return [[lo, wlkAt(line, lo)], ...line.filter((q) => q[0] > lo + 0.03 && q[0] < hi - 0.03), [hi, wlkAt(line, hi)]];
}
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave, and a wall closes the side whose eave stands above that.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one. `sag` lets the ridge hang that much between its ends, and `glaze` makes the slopes glass in white bars. A roof that comes down over a porch before the wall at `porch` has its end walls there down to its eave alone, with an inner side too. `walls` is the stretch of the line that its end walls fill, where its eaves hang out past them.
export function wlkRoof(K: WlkKit, ax: "N" | "P", line: WlkLine, l0: number, l1: number, o: WlkLid = {}) {
  const foot = Math.min(line[0][1], line[line.length - 1][1]); line = wlkTrim(K, ax, line);
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, m = line.length - 1, low = Math.min(...line.map((q) => q[1])), tall = Math.max(...line.map((q) => q[1])) - low || 1, hang = (l: number, y: number) => (o.sag ? o.sag * 4 * Math.max(0, (l - f) * (g - l)) / (g - f) ** 2 * (0.25 + 0.75 * Math.max(0, Math.min(1, (y - low) / tall))) : 0), P = (x: number, l: number, y: number): WlkPt => (ax === "N" ? [x, l, y - hang(l, y)] : [l, x, y - hang(l, y)]), yb = o.base ?? Math.min(foot, line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? wlkOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : wlkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : wlkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? wlkLo(K, x - e, y - 0.3) : wlkHi(K, x + e, y - 0.3)) : k < 0 ? wlkOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && (x2 - x) * k > 0) L[i] = [x2, y + (x2 - x) * s]; }
  if (front && f < -K.room) for (const i of [0, m]) { const [x, y] = line[i], v = L[i][1]; if (v < SB_LOW && y > SB_LOW) L[i] = [x + (L[i][0] - x) * (y - SB_LOW) / (y - v), SB_LOW]; }   // (An eave over the pavement ends before it comes too low.)
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  const drop = [0, 0];   // (An eave that does not hang over the wall below reaches down behind its top, so no sky shows between them.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += wlkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += wlkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const t = wlkTuck(K, k, x, f, g, y), [e, d] = wlkSink(K, k, x, f, g, y, y + th, (p) => (p === x ? t : Math.max(t, 0.1))); drop[i ? 1 : 0] = d; L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  wlkTop(K, Math.max(...line.map((q) => q[1])) + th);
  const cells = o.sag ? 3 : 1, long = (x0: number, y0: number, x1: number, y1: number, h: WlkPt, col: number, tag?: number) => { for (let j = 0; j < cells; j++) { const u = f + (g - f) * j / cells, v = f + (g - f) * (j + 1) / cells; wlkQuad(K, P(x0, u, y0), P(x1, u, y1), P(x1, v, y1), P(x0, v, y0), h, col, tag); } };
  const deep = (i: number) => (front ? l0 - f > 0.65 : i === 0 && line[0][0] - L[0][0] > 0.65);   // (Under a deep eave over the street the sky would show from afar without the roof's underside, so it stays.)
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, P0 = (x: number, y: number): WlkPt => (ax === "N" ? [x, 0, y] : [0, x, y]), h = P0(-dy, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; wlkQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...wlkEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; wlkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); long(x0, y0 + th, x1, y1 + th, h, o.glaze ? WLK_PALE[(i + K.b.model) % 3] : col, o.glaze ? WLK_GLOW : undefined);
    wlkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    wlkFine(K, () => { wlkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); if (!deep(i)) long(x0, y0, x1, y1, P0(dy, -dx), shade(c, 0.5)); }); if (deep(i)) long(x0, y0, x1, y1, P0(dy, -dx), shade(c, 0.5));
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (o.glaze ? "seam" : m > 3 ? "none" : K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) wlkFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); wlkQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") wlkFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : K.many ? 2 : 1.6), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; wlkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, o.glaze ? 0xf4f1e6 : shade(col, 0.8)); } }
      else { const n = sbRound(len / (K.many ? 1.5 : 1.1), 2, 5), e = 0.045 / len; for (let j = 1; j < n; j++) for (let q = 0; q < cells; q++) { const l = f + G * q / cells, l2 = f + G * (q + 1) / cells; wlkQuad(K, at(j / n - e, l, 0.02), at(j / n + e, l, 0.02), at(j / n + e, l2, 0.02), at(j / n - e, l2, 0.02), h, shade(col, 0.82)); } }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i]; long(x, y - drop[i ? 1 : 0], x, y + th, ax === "N" ? [k, 0, 0] : [0, k, 0], shade(edge, 0.96)); }
  if (o.end === null) return; const end = o.end ?? K.wall, [w0, w1] = o.walls ?? [o.porch ?? -99, 999], clip = (q: readonly [number, number]): [number, number] => { const x = Math.max(w0, Math.min(w1, q[0])); return x === q[0] ? [x, q[1]] : [x, wlkAt(line, x)]; };
  if (!o.walls) for (const [i, k] of [[0, -1], [m, 1]]) { const x = line[i][0] - k * 0.04, y = Math.max(line[i][1], L[i][1]); if (y - yb > 0.015 && (front || k < 0 || o.back !== false)) wlkQuad(K, P(x, l0, yb - 0.1), P(x, l1, yb - 0.1), P(x, l1, y), P(x, l0, y), P(k, 0, 0), shade(end, 0.95)); }
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), reach = (p: number) => (Math.abs(p - l) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - l)), [e, d0] = wlkSink(K, k, l, line[0][0], line[m][0], yb, hi, reach), at = q < 0 ? Math.max(l + e, f + 0.01) : Math.min(l + e, g - 0.01), d = Math.max(d0, reach(at)), col = shade(end, front && q < 0 ? 1 : 0.95), lo = yb - d + (d ? 0 : hang(at, yb) - (o.sag ? 0.0009 : 0));   // (It stays inside the roof's edge. Where it steps in from the wall below, it reaches down behind that wall, so no crack shows.)
    for (let i = 0; i < m; i++) { const [x0, y0] = clip(line[i]), [x1, y1] = clip(line[i + 1]); if (x1 - x0 < 0.02) continue; if (y0 - lo > 0.01) wlkTri(K, P(x0, at, lo), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - lo > 0.01) wlkTri(K, P(x0, at, lo), P(x1, at, lo), P(x1, at, y1), P(0, q, 0), col); }
    if (o.porch !== undefined) for (let i = 0; i < m; i++) { const x0 = line[i][0], x1 = Math.min(line[i + 1][0], o.porch), v = line[0][1] - 0.02; if (x1 - x0 < 0.02) break; const side = (n: number, k: -1 | 1, c: number) => wlkQuad(K, P(x0, n, v), P(x1, n, v), P(x1, n, wlkAt(line, x1)), P(x0, n, line[i][1]), P(0, k, 0), c); side(at, q, col); wlkFine(K, () => side(at - q * 0.02, q < 0 ? 1 : -1, shade(end, 0.8))); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      wlkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) wlkPane(K, K.F, -at, h, o.trim);
    }
  }
}
export const wlkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): WlkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const wlkGambrel = (a: number, z: number, y: number, rise: number): WlkLine => [[a, y], [a + (z - a) * 0.17, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.17, y + rise * 0.62], [z, y]];
export const wlkBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): WlkLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
// A pane in the middle of a gable.
export const wlkLoft = (m: number, w: number, u: number, v: number, k = "w"): WlkPane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
export type WlkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function wlkTaper(K: WlkKit, lo: WlkQuadR, y0: number, hi: WlkQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: WlkQuadR, y: number): WlkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: WlkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; wlkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: WlkPt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) wlkTri(K, A[i], A[j], B[j], h, col); if (wide) wlkTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) wlkFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: WlkPt): WlkPt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: WlkPt, Q: WlkPt, u: number): WlkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); wlkQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): WlkPt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; wlkQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) wlkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) wlkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? WLK_AMBER : o.under, o.glow ? WLK_GLOW : undefined);
}
export const wlkGrow = (R: WlkQuadR, e: number): WlkQuadR => [R[0] - e, R[1] + e, R[2] - e, R[3] + e];
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function wlkHip(K: WlkKit, R: WlkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): WlkQuadR {
  const lo: WlkQuadR = [wlkLo(K, R[0] - e, y), wlkHi(K, R[1] + e, y), wlkOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: WlkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  wlkTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); wlkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); wlkFine(K, () => wlkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu")); return hi;
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back.
export function wlkBar(K: WlkKit, P: WlkPt, Q: WlkPt, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: WlkPt, i: number, j: number): WlkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as WlkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as WlkPt; if (th < 0.2 && h[1] > 1.2) continue; wlkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Upright posts, clear of the way to the door: one that would stand in it moves to its edge.
export function wlkPostsAt(K: WlkKit, ps: readonly number[], th: number, y0: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.03, Math.min(K.w - th / 2 - 0.03, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.02 && p < K.w - th / 2 - 0.02 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export function wlkPost(K: WlkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  wlkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flrb" : "f"); wlkFine(K, () => { if (th <= 0.24) wlkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, K.ends.includes("street") ? "lrb" : "lr"); if (turned) wlkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), K.many ? "f" : "flr"); });
}
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function wlkRail(K: WlkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; wlkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  wlkFine(K, () => { wlkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); wlkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); wlkQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.2 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function wlkRails(K: WlkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { const way: WlkPane = { a: K.pd - K.lane - 0.14, z: K.pd + K.lane + 0.14, u: 0, v: K.ky, k: "" }; for (const [a, z] of wlkLess(p0, p1, [way], y + 0.1, y + 0.9)) wlkRail(K, a, z, n, y, c, x); }
// Curved brackets either side of a post's head.
export function wlkKnees(K: WlkKit, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { wlkFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) wlkTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function wlkDeck(K: WlkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: WlkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? wlkLess(p0, p1, [way], 0, 1) : []) wlkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) wlkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? wlkLess(p0, p1, [way], 0, 1) : []) { wlkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, a, z, 0, -f, y, c); }
  wlkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
export interface WlkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function wlkPorch(K: WlkKit, o: WlkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = wlkOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], q0 = wlkLo(K, o.p0, y), q1 = wlkHi(K, o.p1, y), p0 = W[0] ? 0.08 : q0 + wlkInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + wlkInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    wlkQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); if (W[0]) wlkQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) wlkQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) wlkQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  wlkFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; wlkQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  const beam = c === K.post ? K.trim : c; wlkBox(K, p0, p1, no, nw, y, y + t, beam, `f${W[0] ? "" : "l"}${W[1] ? "" : "r"}`); if (o.lit !== false) wlkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { wlkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); wlkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = wlkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { wlkPost(K, p, at, foot, y, th, c, o.turned); wlkKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) wlkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) wlkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { wlkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) wlkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) wlkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function wlkGallery(K: WlkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = wlkOut(K, y - 0.2, no), a = wlkLo(K, p0, y - 0.2), z = wlkHi(K, p1, y - 0.2), at = f + 0.07; wlkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); wlkFine(K, () => wlkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); sbFlat(K.F, a, z, -nw, -f, y + 0.02, lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) wlkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { wlkPost(K, p, at, y + 0.02, head, th, c); wlkKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = wlkPostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { wlkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); wlkKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  wlkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function wlkStair(K: WlkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = true) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.36, 2, 12), dp = (p1 - p0) / n, dy = (y1 - y0) / n; for (const [q, h] of [[n0, -1], [n1, 1]]) wlkQuad(K, [p0, q, y0 - 0.12], [p1, q, y1 - 0.3], [p1, q, y1 + 0.02], [p0, q, y0 + 0.2], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); wlkQuad(K, [p0, n0, y0 - 0.12], [p1, n0, y1 - 0.3], [p1, n1, y1 - 0.3], [p0, n1, y0 - 0.12], [k, 0, -1], shade(c, 0.6));
  wlkQuad(K, [p0, n0 + 0.02, y0 + 0.05], [p1, n0 + 0.02, y1 - 0.12], [p1, n1 - 0.02, y1 - 0.12], [p0, n1 - 0.02, y0 + 0.05], [-k, 0, 1], shade(c, 0.8)); wlkFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); wlkQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.15)); } });
  if (rail) { wlkBar(K, [p0, n0 + 0.05, y0 + 1.05], [p1, n0 + 0.05, y1 + 0.93], 0.09, c); wlkFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; wlkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y, y + 1, c, "flr"); } }); }
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function wlkStack(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); wlkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); wlkBox(K, p0 - 0.1, p1 + 0.1, wlkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  wlkFine(K, () => { wlkBox(K, p0 - 0.1, p1 + 0.1, wlkOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "blr"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.many ? 1 : 2); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.13, 0.46, 0x8a4a34, 5); } });
}
export function wlkPipe(K: WlkKit, p: number, n: number, y0: number, y1: number, r = 0.12) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, 0x5a5650, 5); wlkFine(K, () => K.s.cone(x, y1 + 0.16, z, r * 2.3, 0.22, 0x6a5a4c, 5)); wlkTop(K, y1); }
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house. With `wall`, or a third number in one of `wins`, no window reaches behind the wall at that n.
export function wlkDrum(K: WlkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number, number?])[]; r1?: number; hoops?: number; trim?: number; half?: boolean; every?: boolean; wall?: number } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): WlkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }; wlkTop(K, y1);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: WlkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half && face < -0.3) continue; const A = at(i - 1), B = at(i), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); wlkQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) wlkFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): WlkPt => { const v = at(s, q, t); return v; }; wlkQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v, wall = o.wall] of o.wins ?? []) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), far = (A[1] + B[1]) / 2 + Math.abs(B[1] - A[1]) * (w + 0.12) / L; if (wall === undefined || far < wall) wlkPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// Its roof: a cone or, with `bell`, one that flares at the foot, with a dark underside and a spike.
export function wlkCone(K: WlkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; bell?: boolean; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = o.bell ? [[r, 0], [r * 0.5, h * 0.34], [0, h]] : [[r, 0], [0, h]], at = (i: number, k: number): WlkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; wlkTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: WlkPt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { wlkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) wlkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) wlkFine(K, () => wlkTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// A round tank of staves on a stage of posts: its floor at y.
export function wlkTank(K: WlkKit, p: number, n: number, r: number, y: number, h: number, c: number, roof = K.roof) { wlkDrum(K, p, n, r, y, y + h, c, { hoops: 3, r1: r * 0.94 }); wlkCone(K, p, n, r * 1.12, y + h, r * 0.8, roof, { spike: 0.4 }); const u = r * 1.02; wlkBox(K, p - u, p + u, n - u, n + u, y - 0.22, y, K.dark, "fblru"); }
// Four legs from the square `lo` at y0 to `hi` at y1, with crossed braces on the front and the two ends.
export function wlkLegs(K: WlkKit, lo: WlkQuadR, y0: number, hi: WlkQuadR, y1: number, th: number, c: number, tiers = 1) {
  const V = (i: number, u: number): WlkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }, X = (i: number, j: number, u: number, v: number, e: number) => { const s = (q: WlkPt): WlkPt => (i + j === 1 ? [q[0], q[1] + e, q[2]] : [q[0] + e, q[1], q[2]]); wlkBar(K, s(V(i, u)), s(V(j, v)), th * 0.5, shade(c, 0.9)); };
  for (let i = 0; i < 4; i++) wlkBar(K, V(i, 0), V(i, 1), th, c); for (let t = 0; t < tiers; t++) { const u = t / tiers + 0.03, v = (t + 1) / tiers - 0.04; if (th > 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } wlkFine(K, () => { if (th <= 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } X(0, 3, u, v, 0); X(1, 2, u, v, 0); X(3, 0, u, v, 0.06); X(2, 1, u, v, 0.06); }); if (t) X(0, 1, t / tiers, t / tiers, -0.04); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1, where a wall closes what stands over the slope.
export function wlkDormer(K: WlkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; wlkBox(K, a, z, n, n1, y, y + h, c, "fblr"); wlkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) wlkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, lines: "none" }); else wlkRoof(K, "N", wlkGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function wlkBay(K: WlkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = wlkOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = wlkInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) wlkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; wlkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) wlkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { wlkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); wlkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: WlkPt[] = [[a - e, n, y1], [a + k - e * 0.5, wlkOut(K, y1, N - e), y1], [z - k + e * 0.5, wlkOut(K, y1, N - e), y1], [z + e, n, y1]], T: WlkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; wlkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); wlkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); wlkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); wlkFine(K, () => wlkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
export function wlkCrest(K: WlkKit, P: WlkPt, Q: WlkPt, h = 0.5) { wlkFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): WlkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) wlkTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], 0x33302c); } }); }
// A boxed conveyor gallery that climbs from (p0, y0) to (p1, y1), `h` tall, between n0 and n1, with a strip of small windows.
export function wlkConveyor(K: WlkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, h: number, c: number, roof: number) {
  for (const [q, k] of [[n0, -1], [n1, 1]]) wlkQuad(K, [p0, q, y0], [p1, q, y1], [p1, q, y1 + h], [p0, q, y0 + h], [0, k, 0], k < 0 ? c : shade(c, 0.92)); const s = Math.sign(p1 - p0); wlkQuad(K, [p0, n0, y0], [p1, n0, y1], [p1, n1, y1], [p0, n1, y0], [s, 0, -1], shade(c, 0.55)); wlkQuad(K, [p0, n0 - 0.12, y0 + h], [p1, n0 - 0.12, y1 + h], [p1, n1 + 0.12, y1 + h], [p0, n1 + 0.12, y0 + h], [-s, 0, 1], roof); wlkQuad(K, [p0, n0 - 0.12, y0 + h - 0.14], [p1, n0 - 0.12, y1 + h - 0.14], [p1, n0 - 0.12, y1 + h], [p0, n0 - 0.12, y0 + h], [0, -1, 0], shade(roof, 0.8)); for (const [p, y, k] of [[p0, y0, -s], [p1, y1, s]]) wlkQuad(K, [p, n0, y], [p, n1, y], [p, n1, y + h], [p, n0, y + h], [k, 0, 0], shade(c, 0.9)); wlkTop(K, Math.max(y0, y1) + h);
  const m = sbRound(Math.abs(p1 - p0) / 1.3, 1, 9), at = (u: number) => y0 + (y1 - y0) * u; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, p = p0 + (p1 - p0) * u, w = Math.min(0.36, Math.abs(p1 - p0) / m * 0.32); sbPic(K.F, p - w, p + w, -n0 + 0.02, at(u) + h * 0.34, at(u) + h * 0.72, WLK_LIGHT, 0xffffff, K.cell++); }
}
// The front door, with its steps, path and a lamp beside it. The lamp stands on a post where it falls within `gap`, in which no wall stands behind it.
export function wlkDoor(K: WlkKit, wall = K.wall, gap: readonly [number, number] = [0, 0]) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, K.dark, 0.25);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.trim, wall: shade(wall, 0.8), hood: !K.many }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) wlkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); if (E.steps > 1) wlkBox(K, K.pd - E.lane + 0.01, K.pd + E.lane - 0.01, 0.02, K.N, SB_G - 0.05, K.sill - 0.012, shade(stone, 1.05), "flrt");   // (A landing joins the steps to a door that stands back, and a porch's deck covers it.)
    wlkFine(K, () => { if (b.n0 - E.out > 0.4 || E.steps < 2) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.steps < 2 ? 0.02 - K.N : E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
  wlkFine(K, () => { const t = K.q0 - 0.22, o = -K.N, y = K.sill + 1.7; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, o + 0.1, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); wlkBox(K, t - 0.12, t + 0.12, -o - 0.18, -o, y + 0.3, y + 0.38, 0x33302c, "ftu"); if (t > gap[0] - 0.1 && t < gap[1] + 0.1) wlkBox(K, t - 0.04, t + 0.04, -o - 0.08, -o, SB_G, y + 0.3, 0x33302c, "flr"); });
}
// Galleries over one another before the wall at nw, out to `no`: a deck and posts on the ground floor, and a gallery to each storey above, the last one's posts up to `top`.
export function wlkTiers(K: WlkKit, p0: number, p1: number, nw: number, no: number, f: number, top: number, o: { posts?: number; x?: boolean; turned?: boolean; rail?: boolean; c?: number; th?: number } = {}) {
  const th = o.th ?? 0.18, c = o.c ?? K.post, foot = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G, at = Math.max(no + 0.08, K.open ? 0.03 : -K.room); wlkDeck(K, p0 + 0.02, p1 - 0.02, no, nw); if (o.rail !== false) wlkRails(K, p0 + 0.2, p1 - 0.2, at + 0.06, foot + 0.02, c, o.x);
  for (let i = 1; i < f; i++) wlkGallery(K, p0, p1, nw, no, wlkY(K, i), i === f - 1 ? top : wlkY(K, i + 1) - 0.2, { ...o, th, c, under: i === 1 ? foot : undefined });
  if (f < 2) { const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9); for (const p of wlkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.05 + (p1 - p0 - th - 0.1) * i / m), th, foot)) { wlkPost(K, p, at, foot, top, th, c, o.turned); wlkKnees(K, p, at + th * 0.4, top, 0.6, c, p0, p1); } }
}
// A moulding round a many-sided tower.
export const wlkRing = (K: WlkKit, p: number, n: number, r: number, y: number, c = K.trim, h = 0.22, sides = 8) => wlkFine(K, () => wlkDrum(K, p, n, r + 0.07, y - h / 2, y + h / 2, c, { half: true, sides }));

// ---- soft roofs ----------------------------------------------------------------------------------------
// Outlines of the town's own roofs over a wall from a to z whose top is y, to give to wlkRoof with e0 and e1 at 0: they hold their own eaves, `e` past the wall.
// A rolled one turns down over its eaves as thatch does and is blunt at its ridge. An ogee flares at the foot, swells and comes to a point. A keel is an upturned boat's.
export const wlkRolled = (a: number, z: number, y: number, rise: number, at = 0.5, e = 0.36): WlkLine => { const m = a + (z - a) * at, q = Math.min(0.32, (z - a) * 0.06); return [[a - e, y - 0.3], [a - e * 0.5, y + 0.08], [a + (m - a) * 0.4, y + rise * 0.5], [m - q, y + rise * 0.95], [m + q, y + rise * 0.95], [z - (z - m) * 0.4, y + rise * 0.5], [z + e * 0.5, y + 0.08], [z + e, y - 0.3]]; };
export const wlkOgee = (a: number, z: number, y: number, rise: number, e = 0.3): WlkLine => { const W = z - a, L = [[0, 0.02], [0.17, 0.2], [0.29, 0.58], [0.41, 0.8], [0.5, 1]] as const; return [[a - e, y - 0.06], ...L.map(([u, v]) => [a + W * u, y + rise * v] as const), ...L.slice(0, -1).reverse().map(([u, v]) => [z - W * u, y + rise * v] as const), [z + e, y - 0.06]]; };
export const wlkKeel = (a: number, z: number, y: number, rise: number, e = 0.1): WlkLine => { const W = z - a, L = [[0.07, 0.42], [0.2, 0.74], [0.36, 0.92], [0.5, 1.04]] as const; return [[a - e, y - 0.05], ...L.map(([u, v]) => [a + W * u, y + rise * v] as const), ...L.slice(0, -1).reverse().map(([u, v]) => [z - W * u, y + rise * v] as const), [z + e, y - 0.05]]; };
// A slope from [x0, y0] to [x1, y1] in `n` straight pieces, which hangs `bend` of its height under the straight line (or, under 0, swells over it): a sweep down over a porch.
export const wlkSwoop = (x0: number, y0: number, x1: number, y1: number, bend = 0.16, n = 4): WlkLine => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.abs(y1 - y0) * bend * 4 * u * (1 - u)] as const; });
// The height of a profile at x.
export const wlkAt = (L: WlkLine, x: number): number => { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [p, u] = L[i - 1], [q, v] = L[i]; return q - p < 0.001 ? v : u + (v - u) * (x - p) / (q - p); } return L[0][1]; };
// A roof of any curved shape: f(u, v), both from 0 to 1, is a corner of its underside, v 0 its front edge and u 0 its edge at the lower p. `nu` by `nv` cells, `th` thick. `from` is a point under it that its upper side faces away from (left out: it faces up).
export function wlkSheet(K: WlkKit, f: (u: number, v: number) => WlkPt, nu: number, nv: number, c: number, o: { th?: number; edge?: number; from?: WlkPt; rows?: boolean; glaze?: boolean; back?: boolean } = {}) {
  const th = o.th ?? 0.16, edge = o.edge ?? K.trim, at = (i: number, j: number, e = 0): WlkPt => { const q = f(i / nu, j / nv), n = wlkOut(K, q[2], q[1]); return [Math.max(wlkLo(K, 0, q[2]), Math.min(wlkHi(K, K.w, q[2]), q[0])), Math.min(n, K.rear), q[2] + e]; }, dir = (A: WlkPt, B: WlkPt): WlkPt => (o.from ? [(A[0] + B[0]) / 2 - o.from[0], (A[1] + B[1]) / 2 - o.from[1], (A[2] + B[2]) / 2 - o.from[2]] : [0, 0, 1]);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = at(i, j, th), B = at(i + 1, j, th), C = at(i + 1, j + 1, th), D = at(i, j + 1, th); wlkTop(K, Math.max(A[2], C[2])); wlkQuad(K, A, B, C, D, dir(A, C), o.glaze ? WLK_PALE[(i + j) % 3] : shade(c, 0.97 + 0.05 * ((i + j) % 2)), o.glaze ? WLK_GLOW : undefined); if (o.rows && j) wlkFine(K, () => { const P = at(i, j, th + 0.02), Q = at(i + 1, j, th + 0.02), k = (X: WlkPt, Y: WlkPt): WlkPt => [X[0] + (Y[0] - X[0]) * 0.07, X[1] + (Y[1] - X[1]) * 0.07, X[2] + (Y[2] - X[2]) * 0.07 + 0.02]; wlkQuad(K, P, Q, k(Q, C), k(P, D), dir(A, C), shade(c, 0.82)); }); }
  for (let i = 0; i < nu; i++) { const A = at(i, 0), B = at(i + 1, 0); wlkQuad(K, A, B, at(i + 1, 0, th), at(i, 0, th), [0, -1, 0], edge); wlkQuad(K, A, B, at(i + 1, 1), at(i, 1), [0, 0, -1], shade(c, 0.5)); if (o.back !== false) wlkFine(K, () => wlkQuad(K, at(i, nv), at(i + 1, nv), at(i + 1, nv, th), at(i, nv, th), [0, 1, 0], shade(edge, 0.92))); }
  for (const [i, k] of [[0, -1], [nu, 1]] as const) for (let j = 0; j < nv; j++) wlkQuad(K, at(i, j), at(i, j + 1), at(i, j + 1, th), at(i, j, th), [k, 0, 0], shade(edge, 0.95));
}
// An eyebrow window: a low arched swell, w wide and h tall, in a roof slope that rises to the back from y at n by `s` a metre. (Give the roof's upper side.)
export function wlkBrow(K: WlkKit, p: number, w: number, n: number, y: number, s: number, h: number, c = K.roof) {
  const m = 6, at = (i: number, r = 1): [number, number] => { const f = Math.PI * i / m; return [p - Math.cos(f) * w / 2 * r, Math.sin(f) ** 0.8 * h * r]; }, back = (i: number): WlkPt => { const [q, e] = at(i); return [q, n + e / s, y + e]; }, face = (r: number) => Array.from({ length: m + 1 }, (_, i) => { const [q, e] = at(i, r); return [q, y + e + (r < 1 ? 0.03 : 0)] as [number, number]; });
  for (let i = 0; i < m; i++) { const [q, e] = at(i), [r, g] = at(i + 1); wlkTri(K, [q, n - 0.16, y + e], [r, n - 0.16, y + g], back(i + 1), [0, 0, 1], shade(c, 1.04)); if (i) wlkTri(K, [q, n - 0.16, y + e], back(i + 1), back(i), [0, 0, 1], shade(c, 1.04)); }
  wlkFine(K, () => wlkPoly(K, K.F, 0.16 - n, face(1), K.trim)); wlkPoly(K, K.F, 0.175 - n, face(0.74), null); wlkFine(K, () => { for (const e of [-1, 1]) sbQ(K.F, p + e * w * 0.13 - 0.025, p + e * w * 0.13 + 0.025, 0.19 - n, y + 0.04, y + h * 0.66, K.trim); });
}

// ---- lace and other cut boards ------------------------------------------------------------------------------
export type WlkCut = "tooth" | "drop" | "wave";
// A cut board that hangs from the line P to Q ([p, n, y]), `deep` m in all: a plain band with `m` teeth under it, which are points, long drops with gaps between them, or shallow waves. It is seen from in front, or (`side`) from beside the end that way. All of it goes from afar but its band.
export function wlkLace(K: WlkKit, P: WlkPt, Q: WlkPt, deep: number, c = K.lace, o: { cut?: WlkCut; m?: number; side?: -1 | 1; keep?: boolean } = {}) {
  if (!o.side) { P = [P[0], wlkOut(K, P[2] - deep, P[1]), P[2]]; Q = [Q[0], wlkOut(K, Q[2] - deep, Q[1]), Q[2]]; const lo = wlkLo(K, -9, P[2]), hi = wlkHi(K, 999, P[2]), on = (A: WlkPt, B: WlkPt): WlkPt => { const p = Math.max(lo, Math.min(hi, A[0])), u = p === A[0] ? 0 : (p - A[0]) / (B[0] - A[0]); return [p, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u]; }; if (Math.abs(Q[0] - P[0]) < 0.05 || Math.min(P[0], Q[0]) > hi || Math.max(P[0], Q[0]) < lo) return; const p0 = P; P = on(P, Q); Q = on(Q, p0); }   // (It stops at the lot's ends.)
  const cut = o.cut ?? "tooth", h: WlkPt = o.side ? [o.side, 0, 0] : [0, -1, 0], L = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]), m = o.m ?? sbRound(L / (deep * (K.big ? 2.8 : K.many ? 2.1 : 1.6)), 2, K.many ? 8 : 10), band = deep * (cut === "wave" ? 0.55 : 0.36), at = (u: number, d: number): WlkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u - d];
  const strip = () => wlkQuad(K, at(0, 0), at(1, 0), at(1, band), at(0, band), h, c); if (o.keep) strip(); else wlkFine(K, strip);
  wlkFine(K, () => { for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, e = (cut === "drop" ? 0.3 : 0.5) / m; wlkTri(K, at(u - e, band), at(u + e, band), at(u, cut === "drop" && i % 2 ? (band + deep) / 2 : deep), h, c); } });
}
// The laced bargeboards of a gable from a to z, whose eaves are at y0 and y1 and whose peak is at m and y: cut boards down both rakes at n, and a pierced panel in the peak with a drop or a spike by `peak` (0 none, 1 a drop, 2 a sunburst, 3 a cross-tie on a post).
export function wlkBarge(K: WlkKit, a: number, y0: number, m: number, y: number, z: number, y1: number, n: number, deep = 0.42, o: { c?: number; cut?: WlkCut; peak?: number } = {}) {
  const c = o.c ?? K.lace; wlkLace(K, [a, n, y0], [m, n, y], deep, c, { cut: o.cut }); wlkLace(K, [m, n - 0.012, y], [z, n - 0.012, y1], deep, c, { cut: o.cut }); const s = Math.min((y - y0) / (m - a), (y - y1) / (z - m)), r = Math.min(y - Math.max(y0, y1), Math.max(0.8, (z - a) * 0.17)), k = o.peak ?? 0; if (!k) return;
  wlkFine(K, () => { if (k === 1) { wlkBar(K, [m, n - 0.03, y + 0.5], [m, n - 0.03, y - r], 0.1, c); wlkTri(K, [m - 0.16, n - 0.09, y - r], [m + 0.16, n - 0.09, y - r], [m, n - 0.09, y - r - 0.4], [0, -1, 0], c); } if (k === 2) { const q = 5; for (let i = 0; i < q; i++) { const at = (j: number): WlkPt => { const u = j / q * 2 - 1; return [m + u * r / s, n - 0.03, y - r - 0.02]; }; wlkTri(K, [m, n - 0.03, y - 0.03], at(i), at(i + 1), [0, -1, 0], i % 2 ? K.hue : c); } } if (k === 3) { wlkBox(K, m - r / s, m + r / s, n - 0.05, n + 0.05, y - r - 0.1, y - r + 0.03, c, "ft"); wlkBar(K, [m, n - 0.02, y - r], [m, n - 0.02, y + 0.55], 0.1, c); } });
}
// A fan of rays, a sunburst's half or a shell, r m round [p, y] on a face, in two colours by turns.
export function wlkFan(K: WlkKit, F: SbFace, o: number, p: number, y: number, r: number, c0: number, c1: number, m = 7, tall = 1) { const at = (i: number): [number, number] => { const f = Math.PI * i / m; return [p - Math.cos(f) * r, y + Math.sin(f) * r * tall]; }; for (let i = 0; i < m; i++) wlkPoly(K, F, o, [[p, y], at(i), at(i + 1)], i % 2 ? c1 : c0); }

// ---- small things ----------------------------------------------------------------------------------------
// A chimney of field stone that leans and bends as it goes up, w wide, with a cap and a pot.
export function wlkCrook(K: WlkKit, p: number, n: number, y0: number, y1: number, w = 0.85, c = K.stone, lean = 0.22) {
  const h = w / 2, m = y0 + (y1 - y0) * 0.55, sq = (q: number, e: number): WlkQuadR => { const x = Math.max(e + 0.03, Math.min(K.w - e - 0.03, q)); return [x - e, x + e, n - e, n + e]; }; wlkTaper(K, sq(p, h * 1.15), y0, sq(p + lean, h * 0.95), m, c); wlkTaper(K, sq(p + lean, h * 0.95), m, sq(p + lean * 0.4, h * 0.85), y1, shade(c, 1.05)); const q = sq(p + lean * 0.4, h * 1.08); wlkBox(K, q[0], q[1], q[2], q[3], y1, y1 + 0.16, shade(c, 1.12), "fblrtu"); wlkFine(K, () => { const [x, z] = sbPt(K.F, p + lean * 0.4, -n); K.s.tubeSeg(x, y1 + 0.38, z, 0.14, 0.44, 0xa8604a, 5); });
}
// A lamp in a cage, its foot at y, which shines after dark. It hangs from its top, or stands.
export function wlkLantern(K: WlkKit, p: number, n: number, y: number, r = 0.11) { wlkFine(K, () => { const m = K.s.aux; m.set(0, 0, -2); const [x, z] = sbPt(K.F, p, -n); K.s.boxOpen(3, x, y + 0.17, z, r * 2, 0.32, r * 2, 0xffe0a0); m.set(0, 0, -1); K.s.cone(x, y + 0.42, z, r * 2, 0.2, K.iron, 4, 0, Math.PI / 4); }); }
// A box or bed of flowers from p0 to p1, its foot at y, its leaves `h` over it.
export function wlkFlowers(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y: number, c = K.hue, h = 0.42) { if (p1 - p0 < 0.2) return; wlkFine(K, () => { wlkBox(K, p0, p1, n0, n1, y, y + 0.26, shade(c, 0.8), "flr"); wlkBox(K, p0 + 0.0573, p1 - 0.0573, n0 + 0.0531, n1 - 0.0337, y + 0.26, y + 0.26 + h, 0x6a9a50, "flrt", 0x7dac5c); sbWall(K.F, Math.max(0.02, p0 + 0.0573), 0.0337 - n1, Math.min(K.w - 0.02, p1 - 0.0573), 0.0337 - n1, 0, -1, y, y + 0.26 + h, 0x648f4b); const m = sbRound((p1 - p0) / 0.6, 1, 7); for (let i = 0; i < m; i++) { const q = p0 + (p1 - p0) * (i + 0.5) / m, v = y + 0.36 + h * 0.6 * (i % 3) / 2; sbQ(K.F, q - 0.1037, q + 0.1037, -n0 - 0.0263, v, v + 0.17, [0xf0d060, 0xe07a8a, 0xf6efe2][(i + K.b.model) % 3]); } }); }
// A trellis of crossed laths on a wall that looks the way `F` does, from t0 to t1 and y0 to y1, with a climber on it.
export function wlkTrellis(K: WlkKit, F: SbFace, o: number, t0: number, t1: number, y0: number, y1: number, c = K.lace, leaves = 5) {
  if (t1 - t0 < 0.3) return; wlkFine(K, () => { const w = 0.05, m = Math.max(1, Math.round((y1 - y0) / (t1 - t0) / 1.2)), h = (y1 - y0) / m; for (let i = 0; i < m; i++) for (const k of [0, 1]) { const u = y0 + h * (k ? i + 1 : i), v = y0 + h * (k ? i : i + 1); wlkPoly(K, F, o + 0.02 + 0.012 * k, [[t0, u - w], [t1, v - w], [t1, v + w], [t0, u + w]], c); } for (let i = 0; i < leaves; i++) { const q = hash2(i, K.b.model, 3, 0x71f), t = t0 + (t1 - t0) * (0.15 + 0.7 * q), y = y0 + (y1 - y0) * (i + 0.3) / leaves, r = 0.2 + 0.14 * q; wlkPoly(K, F, o + 0.05 + 0.006 * (i % 3), wlkDisc(t, y + r, r, 5, q), i % 2 ? 0x5f8f4a : 0x78a85a); } });
}
// A runnel of the creek across the front garden, with a little arched bridge over it to the door: its rails stand clear of the way.
export function wlkBridge(K: WlkKit, c = K.lace) {
  if (K.room < 1.05) return; const n0 = -K.room + 0.12, n1 = -Math.max(0.12, K.E?.out ?? 0) - 0.12; if (n1 - n0 < 0.8) return; const u = n0 + (n1 - n0) * 0.24, v = n0 + (n1 - n0) * 0.76, e = K.lane + 0.24, y = SB_G;
  for (const [a, z] of wlkLess(0.06, K.w - 0.06, [{ a: K.pd - K.lane - 0.04, z: K.pd + K.lane + 0.04, u: 0, v: 9, k: "" }], 0, 1)) wlkFine(K, () => { sbFlat(K.F, a, z, -v, -u, y + 0.03, 0x5f9fa8); sbFlat(K.F, a, z, -v - 0.16, -v, y + 0.062, K.stone); sbFlat(K.F, a, z, -u, -u + 0.16, y + 0.062, K.stone); });
  for (const k of [-1, 1]) { const p = K.pd + k * e, m = (n0 + n1) / 2, rail: WlkPt[] = [[p, n0, y + 0.55], [p, n0 + (n1 - n0) * 0.3, y + 0.95], [p, m + (n1 - n0) * 0.2, y + 0.95], [p, n1, y + 0.55]]; if (p < 0.12 || p > K.w - 0.12) continue; for (let i = 1; i < 4; i++) wlkBar(K, rail[i - 1], rail[i], 0.085, c); wlkFine(K, () => { for (const q of rail) wlkBox(K, p - 0.05, p + 0.05, q[1] - 0.05, q[1] + 0.05, y - 0.03, q[2] + 0.06, c, "fblr"); }); }
}
// A rowing boat, its keel at y, `len` long along the front ("P") or into the lot ("N"), turned over (`flip`) or not.
export function wlkBoat(K: WlkKit, p: number, n: number, y: number, len: number, along: "P" | "N", c: number, flip = false) {
  const h = 0.5, w = 0.62, at = (u: number, v: number, e: number): WlkPt => { const f = flip ? h - e : e; return along === "P" ? [p + u * len / 2, n + v * w, y + f] : [p + v * w, n + u * len / 2, y + f]; }, L = [[-1, 0, 0.62], [-0.5, 0.85, 0.42], [0.35, 1, 0.42], [1, 0.1, 0.62]] as const;
  for (const k of [-1, 1]) for (let i = 1; i < 4; i++) { const [u0, v0, e0] = L[i - 1], [u1, v1, e1] = L[i], H: WlkPt = along === "P" ? [0, k, flip ? 0.4 : -0.3] : [k, 0, flip ? 0.4 : -0.3]; wlkQuad(K, at(u0, k * v0, e0), at(u1, k * v1, e1), at(u1 * 0.86, k * v1 * 0.45, 0), at(u0 * 0.86, k * v0 * 0.45, 0), H, shade(c, k < 0 ? 1 : 0.9)); }
  wlkFine(K, () => { for (let i = 1; i < 4; i++) { const [P, Q, S, T] = ([[i - 1, -1], [i, -1], [i, 1], [i - 1, 1]] as const).map(([j, k]) => { const [u, v, e] = L[j]; return flip ? at(u * 0.86, k * v * 0.45, 0) : at(u * 0.99, k * v * 0.97, e - 0.03); }); wlkQuad(K, P, Q, S, T, [0, 0, 1], flip ? c : 0xb08a5c); } });   // (Its flat keel, or the boards inside it.)
}
// Canvas over a window, with a scalloped hem.
export function wlkCanvas(K: WlkKit, p0: number, p1: number, n: number, y: number, out: number, c = K.hue) {
  const no = wlkOut(K, y, n - out), m = sbRound((p1 - p0) / 0.9, 2, 6); if (n - no < 0.25) return; for (let i = 0; i < m; i++) wlkQuad(K, [p0 + (p1 - p0) * i / m, no, y], [p0 + (p1 - p0) * (i + 1) / m, no, y], [p0 + (p1 - p0) * (i + 1) / m, n - 0.02, y + 0.62], [p0 + (p1 - p0) * i / m, n - 0.02, y + 0.62], [0, -1, 1], i % 2 ? 0xf6efe0 : c);
  wlkQuad(K, [p0, no, y], [p1, no, y], [p1, n - 0.02, y + 0.6], [p0, n - 0.02, y + 0.6], [0, 1, -1], shade(c, 0.55)); wlkLace(K, [p0, no - 0.012, y + 0.05], [p1, no - 0.012, y + 0.05], 0.28, c, { cut: "wave", m });
}
