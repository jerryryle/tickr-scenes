// What Maple Falls' buildings share (src/streetalpinehouses.ts, streetalpineshops.ts and streetalpinetowers.ts), a mountain town under steep roofs: rubble, dark boards and
// plaster with painted borders, carved balconies, stones on roofs, clipped and swept gables, folded lids and walls of glass.
//
// A building is a few **masses** (lgkMass: a box whose windows are written as a row of letters) under roofs. A roof is a **profile** (lgkRoof: a line of points drawn out along the
// lot's depth or along the street), a **peak** (lgkPeak: a gable whose ridge runs out as a prow or whose tip is clipped), a **lid** (lgkLid: a steep hip that flares at its foot) or a
// **sheet** (lgkSheet: any flat outline with a thickness). Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is
// written once and mirrors itself. `n` is metres in from the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (LgkKit.N),
// and the porch is what lies before it.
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
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbTri, sbVar, sbWall, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type LgkSkin = "board" | "lap" | "shingle" | "rubble" | "ashlar" | "plain";
export type LgkPt = readonly [p: number, n: number, y: number];
export type LgkLine = readonly (readonly [x: number, y: number])[];
export interface LgkPane { a: number; z: number; u: number; v: number; k: string }
export interface LgkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface LgkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the first upper floor (over a shop, a metre of flat wall lies between them), and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: LgkPlane[]; big: boolean; many: boolean; skin: LgkSkin; shakes: boolean;
  wall: number; trim: number; hue: number; roof: number;            // the building's own four colours
  wood: number; dark: number; rock: number; pale: number; border: number; post: number; iron: number;   // boards, dark timber, rubble, plaster, a window's painted border, posts and rails, and iron
}
export const LGK_GLOW = -6, LGK_AMBER = 0xf0b060, LGK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
const lgkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

// `wrap` sets the body back from a street end wider than 10.5 m, so that a porch can turn the corner. `big` draws fewer lines on a long front, and `high` lifts the first upper floor
// to where a balcony may hang over the pavement, as a shop's always is.
export function lgkStart(b: Building, s: Batch, rnd: Rand, o: { wrap?: boolean; big?: boolean; high?: boolean } = {}): LgkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : o.wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), light = lgkLum(b.trim) > 0.5, rock = lerpColor(0x98948c, b.mat === "stone" ? b.wall : 0xa8a094, 0.6), wood = b.mat === "wood" ? b.wall : lerpColor(0x6a4a34, b.trim, light ? 0 : 0.3), big = o.big ?? w > 18;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.036, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N: open ? E!.n - b.n0 : 0, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: b.shop || o.high ? Math.max(ky + (b.shop ? 0.8 : 0.24), SB_LOW + 0.22) : ky + 0.24, fh: 2.85, ends, left, room, planes: [], big, many: b.floors * w > 19, skin: b.mat === "wood" ? (Mi(60, 3) ? "board" : "lap") : b.mat === "stone" ? "rubble" : "plain", shakes: b.year < 1950 || b.model % 3 === 0,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, wood, dark: lerpColor(wood, 0x3a2820, 0.62), rock, pale: b.mat === "stucco" ? b.wall : 0xeadfc4, border: lgkLum(b.wall) > 0.5 ? b.accent : 0xf0e4cc, post: light ? lerpColor(wood, 0x3a2820, 0.3) : b.trim, iron: 0x3a3c40 };
}
export const lgkFine = (K: LgkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const lgkTop = (K: LgkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const lgkEnd = (K: LgkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const lgkOut = (K: LgkKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const lgkLo = (K: LgkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.052), lgkHi = (K: LgkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.052));
export const lgkY = (K: LgkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by, or LGK_ROOM + i for the glass of room i, which is lit after dark as a window is.
export const LGK_ROOM = 100;
export function lgkTri(K: LgkKit, P: LgkPt, Q: LgkPt, R: LgkPt, h: LgkPt, c: number, tag?: number) {
  const g = (v: LgkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) { if (tag >= LGK_ROOM) K.s.aux.set(tag - LGK_ROOM + 57 / 128, 1 - 46 / 128, LGK_LIGHT[0]); else K.s.aux.set(0, 0, tag); } K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const lgkQuad = (K: LgkKit, P: LgkPt, Q: LgkPt, R: LgkPt, S: LgkPt, h: LgkPt, c: number, tag?: number) => { lgkTri(K, P, Q, R, h, c, tag); lgkTri(K, P, R, S, h, c, tag); };
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const lgkGlow = (K: LgkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (n0 < -0.01) { p0 = lgkLo(K, p0, 0); p1 = lgkHi(K, p1, 0); } if (p1 - p0 > 0.2 && n1 - n0 > 0.1) lgkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], LGK_AMBER, LGK_GLOW); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of lgkBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function lgkInset(K: LgkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// A level ledge at h from the wall face at `at` to e, over a..z, in the wall's colour and lit as the wall is, so that it shows no line across the wall. `k` is the wall's letter of lgkBox's `parts`.
export const lgkLedge = (K: LgkKit, k: string, at: number, e: number, a: number, z: number, h: number, c: number) => lgkFine(K, () => {
  const m = K.s.mark(), [p, q, r, s]: LgkPt[] = k === "b" ? [[a, at, h], [z, at, h], [z, e, h], [a, e, h]] : [[at, a, h], [e, a, h], [e, z, h], [at, z, h]]; lgkQuad(K, p, q, r, s, [0, 0, 1], shade(c, k === "b" ? 0.93 : 0.95));
  const O = sbPt(K.F, 0, 0), H = k === "b" ? sbPt(K.F, 0, -1) : sbPt(K.F, k === "l" ? -1 : 1, 0), N = K.s["nrm"]; for (let i = m * 3; i < K.s.mark() * 3; i += 3) { N[i] = H[0] - O[0]; N[i + 1] = 0; N[i + 2] = H[1] - O[1]; }
});
// The height a wall over y starts at, to stand behind the top of the one under it: `dip` lower. Where another drawn before it lies in its own plane it starts at y, and the wall under it goes on a little past the joint, to keep daylight out of it. A narrow ledge covers the `off` m by which it stands in, once for each side and height.
export function lgkFoot(K: LgkKit, k: string, at: number, a: number, z: number, y: number, c: number, dip = 0.12, off = 0) {
  if (off > 0.004 && off < 0.5 && !K.planes.some((q) => q.k === k + "+" && Math.abs(q.at - at) < 0.15 && Math.abs(q.u - y) < 0.01 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004)) { K.planes.push({ k: k + "+", at, a, z, u: y, v: y }); lgkLedge(K, k, at, k === "l" ? at - off : at + off, k === "b" ? a : Math.max(a, -0.02), z, y - 0.006, c); }
  const u = y - dip; if (K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, y) - Math.max(q.u, u) > 0.004)) {
    const F = K.F; if (k === "l" || k === "r") sbSeam(F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); else if (k === "b") sbSeam(F, a, -at, z, -at, 0, -1, y, 0.03); return y;
  }
  K.planes.push({ k, at, a, z, u, v: y }); return u;
}
// The seam at the foot of a wall that stands on the one under it in the same plane: the lower one goes on a little behind it, so that no daylight shows between two edges whose ends differ.
export const lgkLip = (K: LgkKit, k: string, at: number, a: number, z: number, y: number) => { if (y < 1.5) return; if (k === "f" || k === "b") sbSeam(K.F, a, -at, z, -at, 0, k === "f" ? 1 : -1, y, 0.03); else sbSeam(K.F, at, -a, at, -z, k === "l" ? -1 : 1, 0, y, 0.03); };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function lgkBox(K: LgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = lgkOut(K, y0, n0); p0 = lgkLo(K, p0, y0); p1 = lgkHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; lgkTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + lgkInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
  // (A slab or a wall over most of a side that stops just short of a neighbour or of the back line reaches down behind the top of the wall under it, and leaves no slit there.)
  if (y0 > 2 && n1 - n0 > K.d * 0.3) lgkFine(K, () => {
    for (const [q, p, k, off] of [["l", p0, -1, p0], ["r", p1, 1, K.w - p1]] as const) if (parts.includes(q) && K.ends[k < 0 ? 0 : 1] !== "street" && off > 0.004 && off < 0.14) { const u = lgkFoot(K, q, p, n0, n1, y0, c, 0.12, off); if (u < y0) sbWall(F, p, -Math.max(n0, 0.06), p, -n1, k, 0, u, y0, shade(c, 0.95)); }
    if (parts.includes("b") && K.d - n1 > 0.004 && K.d - n1 < 0.12) { const u = lgkFoot(K, "b", n1, p0, p1, y0, c, 0.12, K.d - n1); if (u < y0) sbWall(F, p0, -n1, p1, -n1, 0, -1, u, y0, shade(c, 0.94)); }
  });
}
// What is left of t0..t1 without the holes that cross u..v.
export function lgkLess(t0: number, t1: number, H: readonly LgkPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function lgkClad(K: LgkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: LgkSkin, H: readonly LgkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "ashlar" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of lgkLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  lgkFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "board") { const n = sbRound(L / (side ? 3 * far : 0.95 * big), 1, 14); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.74)); }
    if (k === "lap") { const q = 0.62 * (side ? 2.4 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.76)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, Math.min(y1 - 0.02, y + (side ? 0.6 : 0.38)), 0.014, shade(c, 0.86));
    if (k === "rubble") { const n = Math.min(side ? 3 : 8, Math.floor(L * (y1 - y0) / (side ? 7 : 2.6))); for (let i = 0; i < n; i++) { const g = (j: number) => hash2(i, j, Math.round(t0 * 40 + y0 * 9), 0x5c1), t = t0 + 0.4 + (L - 0.8) * ((i * 0.618 + g(1) * 0.2) % 1), y = y0 + 0.2 + (y1 - y0 - 0.5) * g(2), w = 0.17 + 0.22 * g(3), h = 0.1 + 0.12 * g(4); if (y + h > Math.min(top(t - w), top(t + w)) - 0.1 || H.some((q) => q.a < t + w + 0.2 && q.z > t - w - 0.2 && q.u < y + h + 0.25 && q.v > y - h - 0.2)) continue; sbQ(F, t - w, t + w, o + 0.014 + 0.0018 * i, y - h, y + h, shade(c, [0.8, 1.14, 0.9, 1.06][i % 4])); } }
  });
}
// A cut heart: a pierced hole that shows light, in three triangles.
export function lgkHeart(F: SbFace, t: number, y: number, o: number, h: number, c: number) { const w = h * 0.5; sbTri(F, [t - w, o, y], [t + w, o, y], [t, o, y - h * 0.6], [0, 1, 0], c); for (const k of [-1, 1]) sbTri(F, [t + k * w, o, y], [t, o, y], [t + k * w * 0.55, o, y + h * 0.36], [0, 1, 0], c); }
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between timbers, "x" a sash between shutters, "b" one in a broad painted border, "a" one under a round head, "c" a wide one under a low arch, "l" a louvred or boarded opening.
export function lgkPane(K: LgkKit, F: SbFace, o: number, h: LgkPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h", round = k === "a" || k === "c", e = big ? 0.09 : k === "b" ? 0.22 : 0.12, c = big ? K.dark : k === "b" ? K.border : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  lgkFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (round ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); lgkFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, LGK_LIGHT, 0xffffff, K.cell++);
  if (round) { const r = (z - a) / 2, sq = k === "c" ? Math.min(1, 0.8 / r) : 1, on = (q: number, i: number): [number, number] => { const f = Math.PI * i / 4; return [m - Math.cos(f) * (r + q), v + Math.sin(f) * (r * sq + q)]; }, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); for (const [q, out, col] of [[e, 0.03, c], [0, 0.045, 0xffffff]] as const) { const draw = () => { if (!q) K.s.aux.set(K.cell - 1 + 57 / 128, 1 - 46 / 128, LGK_LIGHT[0]); for (let i = 0; i < 4; i++) { const A = on(q, i), B = on(q, i + 1), w = (t: readonly [number, number]) => sbPt(F, t[0], o + out), [x0, z0] = w([m, v]), [x1, z1] = w(A), [x2, z2] = w(B); K.s.tri(x0, v, z0, x1, A[1], z1, x2, B[1], z2, col, [H[0] - O[0], 0, H[1] - O[1]], !q); } K.s.aux.set(0, 0, -1); }; if (q) lgkFine(K, draw); else draw(); } }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) { sbQ(F, p, q, o + 0.04, u, v, K.hue); if (!K.many) lgkFine(K, () => lgkHeart(F, (p + q) / 2, (u + v) / 2 + 0.25, o + 0.055, 0.24, 0xf0dcb0)); }
  if (plain) return; if (K.big && !big) { lgkFine(K, () => sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.045, (u + v) / 2 + 0.045, c)); return; } lgkFine(K, () => {
    const lip = (p: number, q: number, y0: number, y1: number, out: number, parts: string) => { if (F === K.F) { p = Math.max(p, 0.055); q = Math.min(q, K.w - 0.055); } sbQ(F, p, q, o + out, y0, y1, c); if (!K.many) sbFlat(F, p, q, o + 0.03, o + out, parts === "t" ? y1 : y0, shade(c, parts === "t" ? 1.05 : 0.7), parts === "t" ? 1 : -1); };
    const low = Math.abs(u - 0.04 - K.sill) < 0.03 || Math.abs(u - 0.07 - SB_G) < 0.03 ? 0.04 : 0; if (big && F === K.F && lips) lip(a - e - 0.04, z + e + 0.04, v + 0.06, v + 0.18, 0.12, "u"); if (lips) lip(a - e - 0.03, z + e + 0.03, u - 0.14 - low, u - 0.04 - low, 0.12, "t");
    if (big) { const n = sbRound((z - a) / (K.big ? 2.2 : 1.25), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.055, a + (z - a) * i / n + 0.055, o + 0.075, u, v, c); if (v - u > 1.9) sbQ(F, a, z, o + 0.065, v - 0.72, v - 0.62, c); }
    else { sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.035, (u + v) / 2 + 0.035, c); if (z - a > (K.many ? 1.1 : 0.7)) sbQ(F, m - (z - a > 1.4 ? 0.09 : 0.025), m + (z - a > 1.4 ? 0.09 : 0.025), o + 0.07, u, v, c); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, and lgkPane's "x", "b", "a", "c" and "l". On the door's wall they leave the entrance clear.
export function lgkPanes(K: LgkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): LgkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: LgkPane[] = [], keep: LgkPane = { a: K.q0 - 0.24, z: K.q1 + 0.24, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.33), u = y0 + 0.92, v = y1 - Math.max(0.42, Math.min(0.75, H * 0.2));
    if (k === "t" || k === "a") { u = y0 + 0.55; if (k === "a") v -= e * 0.8; } else if (k === "c") { e = Math.min(1.5, W * 0.4); u = y0 + 0.4; v -= Math.min(e, 0.8) * 0.75; } else if (k === "p") { e = Math.min(1, W * 0.4); v = Math.min(v, u + 1.8); } else if (k === "w" || k === "b") v = Math.min(v, u + 1.7); else if (k === "s") { e = Math.min(0.42, W * 0.3); u = Math.max(u, v - 0.9); } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.24; v = y1 - 0.24; } else if (k === "x") { e = Math.min(0.45, (W - 1.25) / 2); v = Math.min(v, u + 1.8); } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.2; v = y1 - 0.5; }
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of lgkLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : k === "b" ? 0.24 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// (clear: stretches along the front, and from one height to another where they give it, that another part covers and that get no windows. blank: the letters of `parts` whose walls get none.)
export type LgkGap = readonly [p0: number, p1: number, y0?: number, y1?: number];
export interface LgkSpec { clear?: readonly LgkGap[]; blank?: string; k?: LgkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// The panes H without those that a gap covers. A wall of glass keeps what stands clear of it.
export const lgkUncover = (H: LgkPane[], gaps: readonly LgkGap[] = []): LgkPane[] => gaps.reduce((l, [p0, p1, y0 = 0, y1 = 99]) => l.flatMap((h) => (h.z < p0 - 0.1 || h.a > p1 + 0.1 || h.v < y0 || h.u > y1 ? [h] : h.k !== "g" && h.k !== "h" ? [] : lgkLess(h.a, h.z, [{ ...h, a: p0 - 0.2, z: p1 + 0.2 }], h.u, h.v).filter(([a, z]) => z - a > 0.7).map(([a, z]) => ({ ...h, a, z })))), H);
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function lgkMass(K: LgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: LgkSpec = {}) {
  n0 = lgkOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; lgkTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "rubble" || k === "ashlar" ? FACADE.VICT_PLAIN : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: LgkPane[] = []; for (let r = 0; r < rows; r++) H.push(...lgkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  // (A wall that stands a little in from the one under it starts lower, behind its top, and leaves no slit there.)
  const foot = (e: number, off: number, k: string, at: number, a: number, z: number) => (e || (off > 0.004 && off < 0.13) ? lgkFoot(K, k, at, a, z, y0, c, 0.12, off < 0.13 ? off : 0) : (lgkLip(K, k, at, a, z, y0), y0)), e0 = parts.includes("f") ? lgkInset(K, "f", n0, p0, p1, y0, y1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = lgkUncover(all(o.fr ?? ".", p0, p1, door), o.clear), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, foot(e0, 0, "f", n0, p0, p1), y1, c, tile, 0, sbRound((p1 - p0) / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1));
    if (!o.bare) lgkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) lgkPane(K, F, -n0, h, o.trim); if (!o.bare && (k === "board" || k === "lap" || k === "shingle") && tall) lgkFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = lgkEnd(K, e), q = e ? p1 : p0, x = q + lgkInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge || o.blank?.includes(e ? "r" : "l") ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, foot(x - q, party ? (e ? K.w - q : q) : 0, e ? "r" : "l", x, n0, n1), y1, shade(c, 0.95), tile, 0, sbRound(len / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1)); if (!party && !o.bare) lgkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") lgkPane(K, S, at, h, o.trim); else lgkFine(K, () => lgkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { const e = lgkInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, foot(e, K.d - n1, "b", n1, p0, p1), y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 1.8, 1), 0, sbRound((y1 - y0) / 1.8, 1)); if ((y1 - y0) / rows > 2.3 && !o.blank?.includes("b")) lgkFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, LGK_LIGHT, 0xffffff, K.cell++); } }); }
  // ("L" and "R" are plain side walls, for an end that stands against a tower or a wing which is lower or less deep.)
  for (const [q, t, h] of [["L", p0 + 0.015, -1], ["R", p1 - 0.015, 1]] as const) if (parts.includes(q)) lgkQuad(K, [t, n0, y0], [t, n1, y0], [t, n1, y1], [t, n0, y1], [h, 0, 0], shade(c, 0.93));
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface LgkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: LgkSkin; wins?: LgkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; trim?: number; base?: number; under?: number; stones?: boolean; lace?: number }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
export function lgkRoof(K: LgkKit, ax: "N" | "P", line: LgkLine, l0: number, l1: number, o: LgkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): LgkPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? lgkOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : lgkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : lgkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? lgkLo(K, x - e, y - 0.3) : lgkHi(K, x + e, y - 0.3)) : k < 0 ? lgkOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && ((x2 - x) * k > 0 || front)) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += lgkInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += lgkInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = lgkInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  lgkTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; lgkQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...lgkEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; lgkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); lgkQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    lgkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    lgkFine(K, () => { lgkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); lgkQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), o.under ?? lerpColor(K.dark, 0xa87c50, 0.45)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.stones && len > 1.5) lgkFine(K, () => { const r = sbRound(len / 2.4, 1, 2), q = sbRound(G / 2.6, 2, 4); for (let j = 0; j < r; j++) for (let e = 0; e < q; e++) { const u0 = (dy > 0 ? j + 0.16 : j + 0.62) / r, l = f + G * (e + 0.3 + 0.4 * K.M(300 + e * 3 + j)) / q, v = 0.2 / len, a = 0.2 + 0.09 * K.M(320 + e + j), P0 = at(u0 - v, l - a, 0.01), P1 = at(u0 - v, l + a, 0.01), P2 = at(u0 + v, l + a, 0.01), P3 = at(u0 + v, l - a, 0.01), T = at(u0, l, 0.24), gc = shade(K.rock, 0.95 + 0.1 * (e % 3)); for (const [A, B] of [[P0, P1], [P1, P2], [P2, P3], [P3, P0]]) lgkTri(K, A, B, T, [(A[0] + B[0]) / 2 - T[0], (A[1] + B[1]) / 2 - T[1], 0.2], gc); } });
    if (o.lace !== undefined && len > 0.8) lgkFine(K, () => { const n = sbRound(len / (K.big ? 1.1 : 0.7), 2, 7); for (let j = 0; j < n; j++) { const a = P(x0 + dx * j / n, f - 0.012, y0 + dy * j / n), b = P(x0 + dx * (j + 1) / n, f - 0.012, y0 + dy * (j + 1) / n), t2 = P(x0 + dx * (j + 0.5) / n, f - 0.012, y0 + dy * (j + 0.5) / n - 0.36); lgkTri(K, a, b, t2, P(0, -1, 0), o.lace!); } });
    if (len > 0.9 && lines !== "none") lgkFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; lgkQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const n = sbRound(len / 1.05, 2, 5), e = 0.05 / len; for (let j = 1; j < n; j++) lgkQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.8)); }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], off = !front ? (k > 0 ? K.d - x : 0) : K.ends[k < 0 ? 0 : 1] === "street" ? 0 : k < 0 ? x : K.w - x, w = (line[i][0] - x) * k > 0.004 ? line[i][1] : y, u = off > 0.004 && off < 0.2 ? lgkFoot(K, front ? (k < 0 ? "l" : "r") : "b", x, f, g, Math.min(w, y), o.end ?? K.wall, 0.12, off) : y; lgkQuad(K, P(x, f, u), P(x, g, u), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  // (An end wall stays under its roof: where the roof's edge had to move in, the wall follows it.)
  if (o.end === null) return; const end = o.end ?? K.wall;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), at0 = l + lgkInset(K, k, l, line[0][0], line[m][0], yb, hi), at = q < 0 ? Math.max(at0, f + 0.036) : Math.min(at0, g - 0.036), col = shade(end, front && q < 0 ? 1 : 0.95);
    const off = !front ? (q < 0 ? at : K.w - at) : q > 0 ? K.d - at : 0, u = at === l && !(off > 0.004 && off < 0.14) ? (lgkLip(K, k, at, line[0][0], line[m][0], yb), yb) : lgkFoot(K, k, at, line[0][0], line[m][0], yb, end, 0.25, off);
    for (let i = 0; i < m; i++) { let [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (front && l < -0.01) { x0 = lgkLo(K, x0, 0); x1 = lgkHi(K, x1, 0); } if (x1 - x0 < 0.02) continue; if ((y0 < u) !== (y1 < u)) { const x = x0 + (x1 - x0) * (u - y0) / (y1 - y0); if (y0 < u) { x0 = x; y0 = u; } else { x1 = x; y1 = u; } } if (y0 - u > 0.01) lgkTri(K, P(x0, at, u), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - u > 0.01) lgkTri(K, P(x0, at, u), P(x1, at, u), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      lgkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) lgkPane(K, K.F, -at, h, o.trim);
    }
  }
}
export const lgkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): LgkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const lgkBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): LgkLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
// A pane in the middle of a gable.
export const lgkLoft = (m: number, w: number, u: number, v: number, k = "w"): LgkPane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
export type LgkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard, a tank tower or the hopper of an ore bin. `lines` draws its battens or seams on the front and the ends.
export function lgkTaper(K: LgkKit, lo: LgkQuadR, y0: number, hi: LgkQuadR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; glow?: boolean; lines?: "seam" | "rows"; every?: number } = {}) {
  const V = (R: LgkQuadR, y: number): LgkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: LgkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; lgkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, dn = B[i][1] - A[i][1], dp = B[i][0] - A[i][0], flat = i % 2 ? Math.abs(i === 1 ? B[1][0] - A[1][0] : dp) : Math.abs(i ? B[2][1] - A[2][1] : dn), grow = (hi[1] - hi[0]) + (hi[3] - hi[2]) > (lo[1] - lo[0]) + (lo[3] - lo[2]), lift = flat / (y1 - y0) * (grow ? -1 : 1), h: LgkPt = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]);
    const wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03; if (foot) lgkTri(K, A[i], A[j], B[j], h, col); if (wide) lgkTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) lgkFine(K, () => { const l = Math.hypot(1, lift), e = 0.02, off = (q: LgkPt): LgkPt => [q[0] + h[0] / l * e, q[1] + h[1] / l * e, q[2] + lift / l * e], mix = (P: LgkPt, Q: LgkPt, u: number): LgkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
      if (o.lines === "rows") { const n = sbRound(Math.hypot(y1 - y0, flat) / 0.6, 2, 9); for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / Math.hypot(y1 - y0, flat); lgkQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.78)); } }
      else { const W = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]), X = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), n = sbRound(Math.max(W, X) / (o.every ?? (K.big ? 2.2 : K.many ? 1.8 : 1.4)), 2, 11), ax = i % 2 ? 1 : 0, a0 = A[i][ax], a1 = A[j][ax], b0 = B[i][ax], b1 = B[j][ax]; for (let q = 1; q < n; q++) { const lng = Math.max(W, X) === W, t = lng ? a0 + (a1 - a0) * q / n : b0 + (b1 - b0) * q / n, lim = (u0: number, u1: number) => { const s = Math.sign(a1 - a0 || b1 - b0) || 1, d0 = (t - u0) * s, d1 = (u1 - t) * s; return Math.min(d0, d1); }, near = lim(lng ? b0 : a0, lng ? b1 : a1), run = Math.abs((lng ? a0 - b0 : b0 - a0)) || 1, reach = near >= 0 ? 1 : 1 + near / run; if (reach < 0.15) continue; const f = (u: number, e2: number): LgkPt => { const base = lng ? mix(A[i], B[i], u) : mix(B[i], A[i], u), v = [base[0], base[1], base[2]] as [number, number, number]; v[ax] = t + e2; return off(v); }; lgkQuad(K, f(0.01, -0.035), f(0.01, 0.035), f(reach - 0.01, 0.035), f(reach - 0.01, -0.035), h, shade(col, 0.8)); } } });
  }
  if (o.top !== undefined) lgkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) lgkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.glow ? LGK_AMBER : o.under, o.glow ? LGK_GLOW : undefined);
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back.
export function lgkBar(K: LgkKit, P: LgkPt, Q: LgkPt, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: LgkPt, i: number, j: number): LgkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as LgkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as LgkPt; if (th < 0.2 && h[1] > 1.2) continue; lgkQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Upright posts, clear of the way to the door: one that would stand in it moves to its edge.
export function lgkPostsAt(K: LgkKit, ps: readonly number[], th: number, y0: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.03, Math.min(K.w - th / 2 - 0.03, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.02 && p < K.w - th / 2 - 0.02 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export function lgkPost(K: LgkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  lgkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flr" : "f"); lgkFine(K, () => { lgkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "b" : "lr"); if (turned) lgkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "flr"); });
}
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function lgkRail(K: LgkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; lgkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  lgkFine(K, () => { lgkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); lgkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); lgkQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.2 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function lgkRails(K: LgkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { const way: LgkPane = { a: K.pd - K.lane - 0.14, z: K.pd + K.lane + 0.14, u: 0, v: K.ky, k: "" }; for (const [a, z] of lgkLess(p0, p1, [way], y + 0.1, y + 0.9)) lgkRail(K, a, z, n, y, c, x); }
// Curved brackets either side of a post's head.
export function lgkKnees(K: LgkKit, p: number, n: number, y: number, r: number, c: number, lo = 0, hi = K.w) { lgkFine(K, () => { for (const k of [-1, 1]) if (p + k * r > lo && p + k * r < hi) lgkTri(K, [p, n, y], [p + k * r, n, y], [p, n, y - r * 0.8], [0, -1, 0], c); }); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function lgkDeck(K: LgkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb08a5c, 0.5), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: LgkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? lgkLess(p0, p1, [way], 0, 1) : []) lgkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) lgkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? lgkLess(p0, p1, [way], 0, 1) : []) { lgkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, a, z, 0, -f, y, c); }
  lgkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
export interface LgkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function lgkPorch(K: LgkKit, o: LgkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = lgkOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], q0 = lgkLo(K, o.p0, y), q1 = lgkHi(K, o.p1, y), p0 = W[0] ? 0.08 : q0 + lgkInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + lgkInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    lgkQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); if (W[0]) lgkQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) lgkQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) lgkQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  lgkFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; lgkQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  const beam = c === K.post ? K.trim : c; lgkBox(K, p0, p1, no, nw, y, y + t, beam, `f${W[0] ? "" : "l"}${W[1] ? "" : "r"}`); if (o.lit !== false) lgkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { lgkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); lgkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = lgkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { lgkPost(K, p, at, foot, y, th, c, o.turned); lgkKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) lgkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) lgkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { lgkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) lgkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb08a5c, 0.5), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) lgkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function lgkStair(K: LgkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = true) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.36, 2, 12), dp = (p1 - p0) / n, dy = (y1 - y0) / n; for (const [q, h] of [[n0, -1], [n1, 1]]) lgkQuad(K, [p0, q, y0 - 0.12], [p1, q, y1 - 0.3], [p1, q, y1 + 0.02], [p0, q, y0 + 0.2], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); lgkQuad(K, [p0, n0, y0 - 0.12], [p1, n0, y1 - 0.3], [p1, n1, y1 - 0.3], [p0, n1, y0 - 0.12], [k, 0, -1], shade(c, 0.6));
  lgkQuad(K, [p0, n0 + 0.02, y0 + 0.05], [p1, n0 + 0.02, y1 - 0.12], [p1, n1 - 0.02, y1 - 0.12], [p0, n1 - 0.02, y0 + 0.05], [-k, 0, 1], shade(c, 0.8)); lgkFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); lgkQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.15)); } });
  if (rail) { lgkBar(K, [p0, n0 + 0.05, y0 + 1.05], [p1, n0 + 0.05, y1 + 0.93], 0.09, c); lgkFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; lgkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y, y + 1, c, "flr"); } }); }
}
// A chimney of rubble: a shaft that steps in at `neck`, with a flat cap on it. It moves clear of the entrance where it would stand in its way.
export function lgkStack(K: LgkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.rock, o: { neck?: number; cap?: number; pots?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.06, p0); p1 = Math.min(K.w - 0.06, p1); if (p1 - p0 < 0.3) return;
  const shaft = (a: number, z: number, n: number, m: number, u: number, v: number) => { lgkMass(K, a, z, n, m, u, v, c, { k: "rubble", parts: "f" }); lgkBox(K, a, z, n, m, u, v, c, "blr"); };
  if (o.neck !== undefined && o.neck > y0 + 0.3 && o.neck < y1 - 0.3) { const e = Math.min(0.3, (p1 - p0) * 0.18), f = Math.min(0.25, (n1 - n0) * 0.2); shaft(p0, p1, n0, n1, y0, o.neck); lgkTaper(K, [p0, p1, n0, n1], o.neck, [p0 + e, p1 - e, n0 + f, n1], o.neck + 0.4, shade(c, 1.12), {}); p0 += e; p1 -= e; n0 += f; y0 = o.neck + 0.4; } shaft(p0, p1, n0, n1, y0, y1);
  const cap = o.cap ?? shade(c, 0.72); lgkBox(K, p0 - 0.12, p1 + 0.12, n0 - 0.12, n1 + 0.12, y1, y1 + 0.18, cap, "ft"); lgkFine(K, () => { lgkBox(K, p0 - 0.12, p1 + 0.12, n0 - 0.12, n1 + 0.12, y1, y1 + 0.18, cap, "blr"); for (let i = 0; i < (o.pots ?? 1); i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / (o.pots ?? 1), -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.38, z, 0.13, 0.42, 0x6a4a3a, 5); } });
}
export function lgkPipe(K: LgkKit, p: number, n: number, y0: number, y1: number, r = 0.12) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, 0x5a5650, 5); lgkFine(K, () => K.s.cone(x, y1 + 0.16, z, r * 2.3, 0.22, 0x6a5a4c, 5)); lgkTop(K, y1); }
// The windows of a turret with its head at `y1`, where the edge of the roof it stands in meets it at `top`. Each one keeps clear of that edge: it ends 0.6 m under it, or is left out where that makes it too low.
// A turret tall enough gets one window over the edge.
function lgkTurretWins(wins: readonly (readonly [number, number])[], top: number, y1: number): (readonly [number, number])[] {
  const over = wins.filter((q) => q[0] >= top + 0.5); if (!over.length && y1 - top > 1.7) over.push([top + 0.55, Math.min(y1 - 0.35, top + 2)]);
  return [...wins.filter((q) => q[0] < top + 0.5).map((q) => [q[0], Math.min(q[1], top - 0.6)] as const).filter((q) => q[1] - q[0] > 0.8), ...over];
}
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house. `wall` is the plane and the top of the wall it stands in: a window there keeps to the part of its side before that plane, and at any height on the hand `up` (1 or -1) on which a gable climbs past the drum.
export function lgkDrum(K: LgkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; hoops?: number; trim?: number; half?: boolean; every?: boolean; wall?: readonly [n: number, top: number, up?: number] } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): LgkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }, wins = o.wall ? lgkTurretWins(o.wins ?? [], o.wall[1], y1) : o.wins ?? []; lgkTop(K, y1);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: LgkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half && face < -0.3) continue; const A = at(i - 1), B = at(i), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); lgkQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) lgkFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): LgkPt => { const v = at(s, q, t); return v; }; lgkQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v] of wins) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), dn = (B[1] - A[1]) / L, cut = o.wall && (u < o.wall[1] || h[0] * (o.wall[2] ?? 0) > 0.1) && Math.abs(dn) > 0.1 ? (o.wall[0] - 0.05 - A[1]) / dn : dn > 0 ? L : 0, t0 = dn < 0 ? Math.max(0, cut) : 0, t1 = dn > 0 ? Math.min(L, cut) : L, m = (t0 + t1) / 2; if (t1 - t0 > 2 * w + 0.24) lgkPane(K, G, 0, { a: m - w, z: m + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// Its roof: a cone or, with `bell`, one that flares at the foot, with a dark underside and a spike.
export function lgkCone(K: LgkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; bell?: boolean; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = o.bell ? [[r, 0], [r * 0.5, h * 0.34], [0, h]] : [[r, 0], [0, h]], at = (i: number, k: number): LgkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; lgkTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: LgkPt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { lgkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) lgkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) lgkFine(K, () => lgkTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1.
export function lgkDormer(K: LgkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; lgkBox(K, a, z, n, n1, y, y + h, c, o.back ? "flrb" : "flr"); lgkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) lgkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, lines: "none" }); else lgkRoof(K, "N", lgkGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", back: o.back === true, lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function lgkBay(K: LgkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = lgkOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = lgkInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) lgkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; lgkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) lgkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { lgkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); lgkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: LgkPt[] = [[a - e, n, y1], [a + k - e * 0.5, lgkOut(K, y1, N - e), y1], [z - k + e * 0.5, lgkOut(K, y1, N - e), y1], [z + e, n, y1]], T: LgkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; lgkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); lgkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); lgkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); lgkFine(K, () => lgkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
export function lgkCrest(K: LgkKit, P: LgkPt, Q: LgkPt, h = 0.5) { lgkFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): LgkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) lgkTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], K.iron); } }); }
// The front door, with its steps and its path.
export function lgkDoor(K: LgkKit, wall = K.wall) {
  const { b, s, E, F } = K, m = s.mark(), stone = shade(K.rock, 0.92);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.post, wall: shade(wall, 0.8), hood: true }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.post, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) lgkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); lgkFine(K, () => { if (b.n0 - E.out > 0.4) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
}
// A moulding round a many-sided tower.
export const lgkRing = (K: LgkKit, p: number, n: number, r: number, y: number, c = K.trim, h = 0.22) => lgkFine(K, () => lgkDrum(K, p, n, r + 0.07, y - h / 2, y + h / 2, c, { half: true }));

// ---- alpine roofs ----------------------------------------------------------------------------------------
const lgkSub = (P: LgkPt, Q: LgkPt): LgkPt => [P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]], lgkCross = (a: LgkPt, b: LgkPt): LgkPt => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lgkDot = (a: LgkPt, b: LgkPt) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lgkLen = (a: LgkPt) => Math.hypot(a[0], a[1], a[2]);
export const lgkMix = (P: LgkPt, Q: LgkPt, u: number): LgkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u];
// A flat sheet of roof over a convex outline `q` (its underside, in order round), `th` thick, its upper side facing roughly `h`. The edges listed in `edge` get a fascia (all of them without a list), of which those
// in `near` go from afar with the underside. `lines` is how many battens cross it, each at a share of the way from its first edge (q0 to q1) to its opposite one (q3 to q2).
export function lgkSheet(K: LgkKit, q: readonly LgkPt[], h: LgkPt, th: number, c: number, o: { edge?: readonly number[]; near?: readonly number[]; fascia?: number; lines?: number; under?: number; glow?: boolean } = {}) {
  const up = (P: LgkPt): LgkPt => [P[0], P[1], P[2] + th], m = q.length, mid: LgkPt = [0, 1, 2].map((k) => q.reduce((s, P) => s + P[k], 0) / m) as unknown as LgkPt, f = o.fascia ?? K.trim; lgkTop(K, Math.max(...q.map((P) => P[2])) + th);
  for (let i = 1; i + 1 < m; i++) lgkTri(K, up(q[0]), up(q[i]), up(q[i + 1]), h, c);
  const side = (i: number) => { const A = q[i], B = q[(i + 1) % m], out = lgkSub(lgkMix(A, B, 0.5), mid), e = lgkSub(B, A), l = lgkDot(out, e) / (lgkDot(e, e) || 1); lgkQuad(K, A, B, up(B), up(A), [out[0] - e[0] * l, out[1] - e[1] * l, 0], f); };
  for (const i of o.edge ?? q.map((_, j) => j)) if (!o.near?.includes(i)) side(i);
  lgkFine(K, () => { for (const i of o.near ?? []) side(i); for (let i = 1; i + 1 < m; i++) lgkTri(K, q[0], q[i], q[i + 1], [-h[0], -h[1], -h[2]], o.glow ? LGK_AMBER : o.under ?? lerpColor(K.dark, 0xa87c50, 0.45), o.glow ? LGK_GLOW : undefined);
    if (m === 4) for (let i = 1; i < (o.lines ?? 0); i++) { const u = i / o.lines!, A = lgkMix(q[0], q[3], u), B = lgkMix(q[1], q[2], u), g = lgkMix(q[0], q[3], u + 0.05 / Math.max(0.5, lgkLen(lgkSub(q[3], q[0])))), j = lgkMix(q[1], q[2], u + 0.05 / Math.max(0.5, lgkLen(lgkSub(q[2], q[1])))), l = (P: LgkPt): LgkPt => [P[0], P[1], P[2] + th + 0.03]; lgkQuad(K, l(A), l(B), l(j), l(g), h, shade(c, 0.78)); } });
}
export interface LgkPeakSpec { p0: number; p1: number; y: number; rise: number; n0: number; n1: number; at?: number; e?: number; fo?: number; prow?: number; clip?: number; th?: number; c?: number; end?: number | null; edge?: number; k?: LgkSkin; wins?: LgkPane[]; glow?: boolean; lines?: number; glass?: number; back?: boolean }
// A gable towards the street over the walls p0..p1, its eaves at y and its ridge `rise` over them at the share `at` of the width. Its roof runs `fo` out before the wall at n0 at the eaves and `prow` more at the ridge,
// and `clip` (a share of the rise) cuts its tip off with a small hip. `glass` fills the gable with that many panes. The triangle's walls are of colour `end`.
export function lgkPeak(K: LgkKit, o: LgkPeakSpec) {
  const { p0, p1, y, rise, n0 } = o, m = p0 + (p1 - p0) * (o.at ?? 0.5), c = o.c ?? K.roof, th = o.th ?? 0.2, e = o.e ?? 0.45, nb0 = Math.min(o.n1 + 0.25, K.rear), n1 = nb0 + lgkInset(K, "b", nb0, p0 - e, p1 + e, y - 0.7, y + rise + th), s0 = rise / (m - p0), s1 = rise / (p1 - m), a = lgkLo(K, p0 - e, y - 0.3), z = lgkHi(K, p1 + e, y - 0.3), f0 = lgkOut(K, y - 0.4, n0 - (o.fo ?? 0.55)), f = f0 + (o.fo === 0 ? 0 : lgkInset(K, "f", f0, p0 - e, p1 + e, y - 0.7, y + rise + th)), g = lgkOut(K, y + rise, f - (o.prow ?? 0)), clip = o.clip ?? 0, yc = y + rise * (1 - clip);
  const ya = y - (p0 - a) * s0, yz = y - (z - p1) * s1, hl: LgkPt = [-s0, 0, 1], hr: LgkPt = [s1, 0, 1], top: LgkPt = [m, clip ? f + (y + rise - yc) * 0.75 : g, y + rise], back: LgkPt = [m, n1, y + rise], cl: LgkPt = [m - (y + rise - yc) / s0, f, yc], cr: LgkPt = [m + (y + rise - yc) / s1, f, yc], edge = o.edge ?? K.trim, near = clip ? [3, 4] : [2, 3], n = o.lines ?? (K.shakes ? sbRound(Math.hypot(rise, m - p0) / 0.9, 2, 6) : 0);
  const L: LgkPt[] = clip ? [[a, f, ya], cl, top, back, [a, n1, ya]] : [[a, f, ya], top, back, [a, n1, ya]], R: LgkPt[] = clip ? [[z, f, yz], cr, top, back, [z, n1, yz]] : [[z, f, yz], top, back, [z, n1, yz]], only = clip ? [0, 3, 4] : [0, 2, 3];
  lgkSheet(K, L, hl, th, shade(c, 1.03), { edge: only, near: near.slice(0, 1), fascia: edge, glow: o.glow }); lgkSheet(K, R, hr, th, shade(c, 0.95), { edge: only, near: near.slice(0, 1), fascia: edge, glow: o.glow }); if (clip) lgkSheet(K, [cl, cr, top], [0, -1, 1], th, shade(c, 1.1), { edge: [0], fascia: edge });
  if (n) lgkFine(K, () => { for (const [q, s, h, v] of [[a, 1, hl, ya], [z, -1, hr, yz]] as const) for (let i = 1; i < n; i++) { const u = i / n, Y = v + (y + rise - v) * u, x = q + (m - q) * u, w = 0.05, sl = s > 0 ? s0 : s1, l = clip && Y > yc ? f + (Y - yc) * 0.75 : f + (g - f) * u; lgkQuad(K, [x, l, Y + th + 0.02], [x + s * w, l, Y + w * sl + th + 0.02], [x + s * w, n1, Y + w * sl + th + 0.02], [x, n1, Y + th + 0.02], h, shade(c, 0.76)); } });
  // (Its eaves over a party side reach down behind the wall under them, as a roof's do.)
  for (const [x, v, k, e] of [[a, ya, "l", 0], [z, yz, "r", 1]] as const) { const off = e ? K.w - x : x; if (K.ends[e] !== "street" && off > 0.004 && off < 0.12) { const u = lgkFoot(K, k, x, Math.max(f, 0.06), n1, Math.min(y, v), o.end ?? K.wall, 0.12, off); if (u < v) lgkFine(K, () => lgkQuad(K, [x, Math.max(f, 0.06), u], [x, n1, u], [x, n1, v], [x, Math.max(f, 0.06), v], [e ? 1 : -1, 0, 0], shade(edge, 0.96))); } }
  if (o.end === null) return; const end = o.end ?? K.wall, w0 = m - (y + rise - yc) / s0, w1 = m + (y + rise - yc) / s1, at = n0 + lgkInset(K, "f", n0, p0, p1, y, yc), ahead = at < (o.glass ? 0.08 : -0.01), e0 = ahead ? lgkLo(K, p0, 0) : p0, e1 = ahead ? lgkHi(K, p1, 0) : p1, P: LgkPt[] = clip ? [[e0, at, y], [e1, at, y], [w1, at, yc], [w0, at, yc]] : [[e0, at, y], [e1, at, y], [m, at, y + rise]], front: LgkPt = [0, -1, 0];
  // (Between a clipped gable's wall and the small hip that leans back over it, the wall goes on up to the hip's underside.)
  if (clip) { const yt = Math.min(y + rise - 0.02, yc + (at - f) / 0.75), u = (yt - yc) / (y + rise - yc); if (yt - yc > 0.03) lgkQuad(K, [w0, at, yc], [w1, at, yc], [w1 + (m - w1) * u, at, yt], [w0 + (m - w0) * u, at, yt], front, end); }
  if (o.glass) lgkGlass(K, P, front, { bars: o.glass, cross: 0.36 }); else {
    lgkLip(K, "f", at, e0, e1, y); for (let i = 1; i + 1 < P.length; i++) lgkTri(K, P[0], P[i], P[i + 1], front, end);
    const over = (t: number) => Math.min(yc, t < m ? y + (t - p0) * s0 : y + (p1 - t) * s1); lgkClad(K, K.F, p0, p1, y, yc, -at, end, o.k ?? K.skin, o.wins ?? [], over, (v) => [p0 + (v - y) / s0 + 0.05, p1 - (v - y) / s1 - 0.05]); for (const h of o.wins ?? []) lgkPane(K, K.F, -at, h);
  }
  if (o.back !== false) { const nb = Math.min(o.n1 + lgkInset(K, "b", o.n1, p0, p1, y, y + rise), n1 - 0.036), off = K.d - nb, u = nb === o.n1 && !(off > 0.004 && off < 0.5) ? y : lgkFoot(K, "b", nb, p0, p1, y, end, 0.25, off < 0.09 ? off : 0); if (u < y) lgkQuad(K, [p0, nb, u], [p1, nb, u], [p1, nb, y], [p0, nb, y], [0, 1, 0], shade(end, 0.93)); else lgkLip(K, "b", nb, p0, p1, y); lgkTri(K, [p0, nb, y], [p1, nb, y], [m, nb, y + rise], [0, 1, 0], shade(end, 0.93)); }
}
// A steep lid over R: a hip that flares at its foot (`bell`), `rise` tall, stopped at the share `cut` of the way in to its ridge, with an iron spike or a crest on it. Returns its top's rectangle.
export function lgkLid(K: LgkKit, R: LgkQuadR, y: number, rise: number, e: number, o: { c?: number; edge?: number; cut?: number; bell?: boolean; spike?: number; crest?: boolean } = {}): LgkQuadR {
  const c = o.c ?? K.roof, lo: LgkQuadR = [lgkLo(K, R[0] - e, y), lgkHi(K, R[1] + e, y), lgkOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2 * (o.cut ?? 1), step = (u: number): LgkQuadR => [lo[0] + r * u, lo[1] - r * u, lo[2] + r * u, lo[3] - r * u], t = 0.18, hi = step(1), edge = o.edge ?? K.trim;
  if (o.bell) { lgkTaper(K, lo, y + t, step(0.36), y + t + rise * 0.17, shade(c, 1.06), {}); lgkTaper(K, step(0.36), y + t + rise * 0.17, hi, y + t + rise, c, { lines: K.shakes ? "rows" : undefined, top: (o.cut ?? 1) < 1 ? shade(c, 0.85) : undefined }); } else lgkTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : undefined, top: (o.cut ?? 1) < 1 ? shade(c, 0.85) : undefined });
  lgkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); lgkFine(K, () => lgkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu"));
  const Y = y + t + rise, mn = (hi[2] + hi[3]) / 2; if (o.crest) lgkCrest(K, [hi[0], hi[2] + 0.03, Y], [hi[1], hi[2] + 0.03, Y], 0.5); if (o.spike) for (const p of hi[1] - hi[0] > 0.6 ? [hi[0] + 0.05, hi[1] - 0.05] : [(hi[0] + hi[1]) / 2]) { const [x, z] = sbPt(K.F, p, -mn); K.s.cone(x, Y + o.spike / 2 - 0.05, z, 0.09, o.spike + 0.1, K.iron, 4); } return hi;
}
// A flared gable's line for lgkRoof: its foot runs out nearly level and its upper part is steep.
export const lgkFlare = (a: number, z: number, y: number, rise: number, at = 0.5): LgkLine => { const m = a + (z - a) * at; return [[a, y], [a + (m - a) * 0.34, y + rise * 0.2], [m, y + rise], [z - (z - m) * 0.34, y + rise * 0.2], [z, y]]; };
// A small house on a ridge that lets the steam out: louvres that glow under its own gable. It lies along the street (`P`) or along the depth (`N`), and its walls run on under y to meet the slopes.
export function lgkVent(K: LgkKit, ax: "N" | "P", x: number, l0: number, l1: number, y: number, w: number, h: number, c = K.wood) {
  const [p0, p1, n0, n1] = ax === "P" ? [l0, l1, x - w / 2, x + w / 2] : [x - w / 2, x + w / 2, l0, l1]; lgkBox(K, p0, p1, n0, n1, y - w * 0.8, y + h, c, "fblr"); const m = sbRound((p1 - p0) / 1.4, 1, 8);
  lgkFine(K, () => { for (let i = 0; i < m; i++) { const q0 = p0 + (p1 - p0) * i / m + 0.1, q1 = p0 + (p1 - p0) * (i + 1) / m - 0.1; K.s.aux.set(0, 0, LGK_GLOW); sbQ(K.F, q0, q1, -n0 + 0.016, y + h * 0.42, y + h * 0.88, LGK_AMBER, LGK_GLOW); K.s.aux.set(0, 0, -1); sbQ(K.F, q0, q1, -n0 + 0.032, y + h * 0.6, y + h * 0.68, shade(c, 0.7)); } });
  if (ax === "P") lgkRoof(K, "P", lgkGable(n0, n1, y + h, w * 0.42), p0, p1, { e0: 0.3, e1: 0.3, fo: 0.25, bo: 0.25, th: 0.12, end: c, k: "plain", lines: "none" }); else lgkRoof(K, "N", lgkGable(p0, p1, y + h, w * 0.42), n0, n1, { e0: 0.3, e1: 0.3, fo: 0.25, bo: 0.2, th: 0.12, end: c, k: "plain", lines: "none" });
}

// ---- alpine walls ----------------------------------------------------------------------------------------
// Glass over any flat convex outline whose first edge (q0 to q1) is its foot, facing h: `bars` panes between upright bars, a cross bar at the share `cross` of its height, and an edge of the frame's colour.
// The panes are lit after dark as rooms are, two or three to an outline.
export function lgkGlass(K: LgkKit, q: readonly LgkPt[], h: LgkPt, o: { bars?: number; cross?: number; c?: number; tint?: number; w?: number } = {}) {
  const e = lgkSub(q[1], q[0]), l = lgkLen(e) || 1, U = e.map((v) => v / l) as unknown as LgkPt, hn = lgkLen(h), k0 = lgkDot(h, U) / hn, raw: LgkPt = [h[0] / hn - U[0] * k0, h[1] / hn - U[1] * k0, h[2] / hn - U[2] * k0];
  // (The outline's own normal, turned to the side h points to.)
  let H = lgkCross(U, lgkSub(q[q.length - 1], q[0])); { const b = lgkLen(H) || 1, s = lgkDot(H, raw) < 0 ? -1 : 1; H = [H[0] / b * s, H[1] / b * s, H[2] / b * s]; } const V0 = lgkCross(H, U), V: LgkPt = lgkDot(V0, lgkSub(q[q.length - 1], q[0])) < 0 ? [-V0[0], -V0[1], -V0[2]] : V0;
  const uv = q.map((P) => { const v = lgkSub(P, q[0]); return [lgkDot(v, U), lgkDot(v, V)] as const; }), at = (u: number, v: number, out: number): LgkPt => [0, 1, 2].map((k) => q[0][k] + U[k] * u + V[k] * v + H[k] * out) as unknown as LgkPt, c = o.c ?? K.dark, w = (o.w ?? 0.1) / 2;
  const room = LGK_ROOM + K.cell++; for (let i = 1; i + 1 < q.length; i++) lgkTri(K, q[0], q[i], q[i + 1], H, o.tint ?? 0xffffff, room);
  const reach = (t: number, ax: 0 | 1): [number, number] => { let a = Infinity, z = -Infinity; for (let i = 0; i < uv.length; i++) { const A = uv[i], B = uv[(i + 1) % uv.length], d = B[ax] - A[ax]; if (Math.abs(d) < 1e-6 || (t - A[ax]) * (t - B[ax]) > 1e-9) continue; const y = A[1 - ax] + (B[1 - ax] - A[1 - ax]) * (t - A[ax]) / d; a = Math.min(a, y); z = Math.max(z, y); } return [a, z]; };
  const us = uv.map((v) => v[0]), vs = uv.map((v) => v[1]), u0 = Math.min(...us), u1 = Math.max(...us), v1 = Math.max(...vs), n = o.bars ?? 0;
  lgkFine(K, () => {
    for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n, [a, z] = reach(u, 0); if (z - a > 0.3) lgkQuad(K, at(u - w, a, 0.04), at(u + w, a, 0.04), at(u + w, z - 0.02, 0.04), at(u - w, z - 0.02, 0.04), H, c); }
    if (o.cross) { const v = v1 * o.cross, [a, z] = reach(v, 1); if (z - a > 0.4) lgkQuad(K, at(a, v - w, 0.055), at(z, v - w, 0.055), at(z, v + w, 0.055), at(a, v + w, 0.055), H, c); }
    lgkQuad(K, at(0, 0, 0.07), at(l, 0, 0.07), at(l, w * 2.4, 0.07), at(0, w * 2.4, 0.07), H, c);
  });
}
// Corner stones up the two ends of a front, long and short by turns.
export function lgkQuoins(K: LgkKit, p0: number, p1: number, n: number, y0: number, y1: number, c = shade(K.rock, 1.16)) { p0 = lgkLo(K, p0, 0); p1 = lgkHi(K, p1, 0); lgkFine(K, () => { const m = sbRound((y1 - y0) / (K.big ? 1.4 : 1), 1, 7), h = (y1 - y0) / m; for (let i = 0; i < m; i++) for (const [p, k] of [[p0, 1], [p1, -1]] as const) { const l = i % 2 ? 0.3 : 0.5, a = k > 0 ? p + 0.012 : p - l, z = k > 0 ? p + l : p - 0.012; if (y0 + h * i < K.ky && a < K.q1 + 0.05 && z > K.q0 - 0.05 && Math.abs(n - K.N) < 0.4) continue; sbQ(K.F, a, z, -n + 0.028, y0 + h * i + 0.04, y0 + h * (i + 1) - 0.04, shade(c, i % 2 ? 0.94 : 1.03)); } }); }
// A painted band across a front between two storeys: a flat stripe with a row of diamonds or teeth on it. It leaves the entrance's stretch clear.
export function lgkBand(K: LgkKit, p0: number, p1: number, n: number, y: number, h: number, c = K.border, mark: number | null = K.pale) { p0 = Math.max(p0, lgkLo(K, p0, 0) + 0.004); p1 = Math.min(p1, lgkHi(K, p1, 0) - 0.004); for (const [a, z] of lgkLess(p0, p1, y < K.ky ? [{ a: K.q0 - 0.05, z: K.q1 + 0.05, u: 0, v: K.ky, k: "" }] : [], y, y + h)) { lgkFine(K, () => { sbQ(K.F, a, z, -n + 0.033, y, y + h, c); if (mark !== null) { const m = sbRound((z - a) / (K.big ? 1.6 : 0.95), 1, 14); for (let i = 0; i < m; i++) { const t = a + (z - a) * (i + 0.5) / m, r = h * 0.34; sbTri(K.F, [t - r, -n + 0.05, y + h / 2], [t + r, -n + 0.05, y + h / 2], [t, -n + 0.05, y + h / 2 + r], [0, 1, 0], mark); sbTri(K.F, [t - r, -n + 0.05, y + h / 2], [t + r, -n + 0.05, y + h / 2], [t, -n + 0.05, y + h / 2 - r], [0, 1, 0], mark); } } }); } }
export interface LgkBalconySpec { c?: number; cut?: "heart" | "slot" | "none"; brace?: boolean; head?: number; posts?: number; under?: number; box?: number; lit?: boolean; h?: number; lace?: number }
// A carved balcony from the wall at nw out to `no`, its floor at y: a parapet of upright boards with hearts or slots cut in it, a rail, lamplit boards beneath and curved brackets. `head` is where posts from it reach up
// to, `under` where they come down to, `box` the colour of flower boxes along it.
export function lgkBalcony(K: LgkKit, p0: number, p1: number, nw: number, no: number, y: number, o: LgkBalconySpec = {}) {
  const c = o.c ?? K.wood, h = o.h ?? 0.95, f = lgkOut(K, y - 0.2, no), a = lgkLo(K, p0, y - 0.2), z = lgkHi(K, p1, y - 0.2), dark = shade(c, 0.72), L = z - a; if (L < 0.6 || nw - f < 0.3) return;
  lgkBox(K, a, z, f, nw, y - 0.18, y, dark, "f"); lgkBox(K, a, z, f + 0.03, nw, y, y + h, c, "f"); lgkBox(K, a, z, f + 0.03, f + 0.1, y, y + h, c, "b"); sbFlat(K.F, a, z, -nw, -f, y - 0.004, lerpColor(dark, 0xb08a5c, 0.4)); if (o.lit !== false) lgkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.17); else sbFlat(K.F, a, z, -nw, -f, y - 0.18, shade(dark, 0.7), -1);
  lgkFine(K, () => {
    lgkBox(K, a, z, f, nw, y - 0.18, y, dark, "lr"); lgkBox(K, a, z, f + 0.03, nw, y, y + h, shade(c, 0.94), "lr"); lgkBox(K, a, z, f - 0.02, f + 0.13, y + h, y + h + 0.09, dark, "ftblr"); const m = sbRound(L / (K.big ? 1.6 : 1), 1, 12), o1 = -f - 0.03 + 0.014;
    if (o.cut !== "none") for (let i = 0; i < m; i++) { const t = a + L * (i + 0.5) / m; if (o.cut === "slot") sbQ(K.F, t - 0.05, t + 0.05, o1, y + 0.18, y + h - 0.2, shade(c, 0.5)); else lgkHeart(K.F, t, y + h * 0.56, o1, 0.3, 0xe8cf9c); }
    if (o.box !== undefined) for (let i = 0, k = sbRound(L / 3, 1, 5); i < k; i++) { const t = a + L * (i + 0.5) / k, w = Math.min(0.75, L / k * 0.32); lgkBox(K, t - w, t + w, f - 0.17, f - 0.03, y + h - 0.22, y + h + 0.06, o.box, "flr", 0x4f7a3f); }
    if (o.lace !== undefined) { const k = sbRound(L / 0.75, 2, 12); for (let i = 0; i < k; i++) sbTri(K.F, [a + L * i / k, -f + 0.012, y - 0.16], [a + L * (i + 1) / k, -f + 0.012, y - 0.16], [a + L * (i + 0.5) / k, -f + 0.012, y - 0.42], [0, 1, 0], o.lace); }
    if (o.brace !== false && o.under === undefined) { const k = sbRound(L / 3, 1, 5); for (let i = 0; i <= k; i++) { const t = a + 0.18 + (L - 0.36) * i / k; if (y - 1 < K.ky && t > K.q0 - 0.1 && t < K.q1 + 0.1) continue; const r = y - 1 < SB_LOW ? Math.max(f + 0.2, -K.room) : f + 0.2; if (nw - r < 0.15) continue; for (const s of [-1, 1]) lgkTri(K, [t + s * 0.06, nw, y - 1], [t + s * 0.06, nw, y - 0.18], [t + s * 0.06, r, y - 0.18], [s, 0, 0], dark); lgkQuad(K, [t - 0.06, nw, y - 1], [t + 0.06, nw, y - 1], [t + 0.06, r, y - 0.18], [t - 0.06, r, y - 0.18], [0, -1, -1], shade(dark, 0.9)); } }
  });
  if (o.head !== undefined || o.under !== undefined) { const k = o.posts ?? sbRound(L / 2.7, 1, 8), th = 0.18; for (let i = 0; i <= k; i++) { const t = a + th / 2 + 0.04 + (L - th - 0.08) * i / k; if (o.head !== undefined && o.head > y + h + 0.3) { lgkPost(K, t, f + 0.05, y + h, o.head, th, dark); lgkKnees(K, t, f + 0.08, o.head, 0.5, dark, a, z); } if (o.under !== undefined) { const g = Math.max(f + 0.06, -K.room), on = o.under < K.ky && Math.abs(K.N - g) < 0.5, t1 = on && t > K.pd && t < K.q1 + 0.12 ? K.q1 + 0.12 : on && t < K.pd && t > K.q0 - 0.12 ? K.q0 - 0.12 : t, q = lgkPostsAt(K, [t1], th, o.under)[0]; if (q !== undefined && !(on && q > K.q0 - 0.1 && q < K.q1 + 0.1)) { lgkPost(K, q, g, o.under, y - 0.18, th, dark); const by = (m: number) => y - 0.6 < K.ky + 0.1 && m < K.q1 + 0.1 && m + 0.5 > K.q0 - 0.1; lgkKnees(K, q, g + 0.06, y - 0.18, 0.5, dark, by(q - 0.5) ? q : a, by(q) ? q : z); } } } }
}
// A stack of split logs from p0 to p1 against the wall at n, `h` tall: a dark box whose front is the logs' pale ends.
export function lgkLogs(K: LgkKit, p0: number, p1: number, n: number, y: number, h: number, deep = 0.45) {
  const no = Math.max(-K.room, n - deep); if (p1 > K.q0 - 0.1 && p0 < K.q1 + 0.1) { if (K.q0 - 0.15 - p0 > 0.6) p1 = K.q0 - 0.15; else p0 = K.q1 + 0.15; } p0 = Math.max(0.06, p0); p1 = Math.min(K.w - 0.06, p1); if (n - no < 0.15 || p1 - p0 < 0.4) return; lgkBox(K, p0, p1, no, n, y, y + h, shade(K.dark, 0.8), "ftlr", 0x8a6a4c);
  lgkFine(K, () => { const r = sbRound(h / 0.27, 1, 5), m = sbRound((p1 - p0) / 0.3, 2, 8), w = (p1 - p0) / m, v = h / r; for (let j = 0; j < r; j++) for (let i = 0; i < m; i++) { const t = p0 + w * (i + 0.5), u = y + v * (j + 0.5), q = Math.min(w, v) * 0.42, c = [0xd0a878, 0xb88c5c, 0xc89a68][(i * 2 + j) % 3]; sbTri(K.F, [t - q, -no + 0.014, u], [t + q, -no + 0.014, u], [t, -no + 0.014, u + q], [0, 1, 0], c); sbTri(K.F, [t - q, -no + 0.014, u], [t + q, -no + 0.014, u], [t, -no + 0.014, u - q], [0, 1, 0], c); } });
}
// A water wheel r in radius and w wide about (p, n, y), its axle along the depth ("N": it shows its face to the street) or along the street ("P"). Spokes and paddles go from afar.
export function lgkWheel(K: LgkKit, ax: "N" | "P", p: number, n: number, y: number, r: number, w: number, c = K.dark) {
  const m = 10, A = (i: number, q: number, d: number): LgkPt => { const f = i / m * Math.PI * 2, x = Math.cos(f) * q, v = Math.sin(f) * q; return ax === "N" ? [p + x, n + d, y + v] : [p + d, n + x, y + v]; }, dir = (i: number, s: number): LgkPt => { const P = A(i, s, 0); return [P[0] - p, P[1] - n, P[2] - y]; }, side = (s: number): LgkPt => (ax === "N" ? [0, s, 0] : [s, 0, 0]), q = r * 0.78;
  for (let i = 0; i < m; i++) { lgkQuad(K, A(i, r, 0), A(i + 1, r, 0), A(i + 1, r, w), A(i, r, w), dir(i + 0.5, 1), shade(c, i % 2 ? 1.15 : 0.95)); for (const s of [-1, 1]) { const d = s < 0 ? 0 : w, ring = () => lgkQuad(K, A(i, q, d), A(i + 1, q, d), A(i + 1, r, d), A(i, r, d), side(s), shade(c, 1.3)); if (s < 0) ring(); else lgkFine(K, ring); } }
  lgkFine(K, () => { for (let i = 0; i < m; i++) { lgkQuad(K, A(i, q, 0), A(i + 1, q, 0), A(i + 1, q, w), A(i, q, w), dir(i + 0.5, -1), shade(c, 0.7)); } for (let i = 0; i < 5; i++) lgkBar(K, A(i, q, w * 0.3), A(i + 5, q, w * 0.3), 0.13, shade(c, 1.25)); });
}
// The windows of a shop between p0 and p1 in the wall at n, `y1` their head: plate glass between timber posts over a low sill wall, clear of the entrance. `arch` gives each bay a round head cut from the wall's stone,
// and `small` breaks the panes up with bars. The wall itself is lgkMass's.
export function lgkShop(K: LgkKit, p0: number, p1: number, n: number, o: { y1?: number; bay?: number; arch?: boolean; small?: boolean; c?: number; base?: number; sill?: number } = {}) {
  const y1 = Math.min(o.y1 ?? K.ky - 0.12, K.ky + 0.02), y0 = SB_G + (o.sill ?? 0.55), c = o.c ?? K.trim, gap = K.E ? 0.12 : 0.2; if (p1 - p0 < 0.6) return;
  for (const [a, z] of Math.abs(n - K.N) < 1.2 || n < K.N ? lgkLess(p0 + 0.12, p1 - 0.12, [{ a: K.q0 - gap, z: K.q1 + gap, u: 0, v: 9, k: "" }], y0, y1) : [[p0 + 0.12, p1 - 0.12]] as [number, number][]) {
    if (z - a < 0.7) continue; const m = sbRound((z - a) / (o.bay ?? (K.big ? 4.4 : 2.9)), 1, 9), w = (z - a) / m;
    for (let i = 0; i < m; i++) { const t0 = a + w * i + 0.1, t1 = a + w * (i + 1) - 0.1; if (o.arch) { const e = Math.min(0.75, (t1 - t0) / 2); lgkPane(K, K.F, -n, { a: t0 + 0.12, z: t1 - 0.12, u: y0, v: y1 - e, k: "c" }, c); continue; }
      sbPic(K.F, t0, t1, -n + 0.045, y0, y1, [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 26, 6 + Math.round(116 * Math.min(3, Math.max(1, Math.round((t1 - t0) / 1.2))) / 3), 70], 0xffffff, K.cell++);
      lgkFine(K, () => { sbQ(K.F, t0 - 0.09, t1 + 0.09, -n + 0.03, y0 - 0.09, y1 + 0.12, c); if (o.small) { const k = sbRound((t1 - t0) / 0.8, 2, 5); for (let j = 1; j < k; j++) sbQ(K.F, t0 + (t1 - t0) * j / k - 0.03, t0 + (t1 - t0) * j / k + 0.03, -n + 0.06, y0, y1, c); sbQ(K.F, t0, t1, -n + 0.072, y1 - 0.62, y1 - 0.55, c); } }); }
    if (!o.arch) lgkFine(K, () => sbQ(K.F, a - 0.02, z + 0.02, -n + 0.018, SB_G, y0 - 0.1, o.base ?? shade(c, 0.8)));
  }
}
// Posts and a rail of rough branches at n: each post forks under the beam at y1, and crooked twigs fill the rail.
export function lgkTwigs(K: LgkKit, p0: number, p1: number, n: number, y0: number, y1: number, m: number, c = K.dark, rail = true) {
  const ps = lgkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + 0.14 + (p1 - p0 - 0.28) * i / m), 0.2, y0), at = Math.max(n, -K.room + 0.02);
  for (const p of ps) { lgkPost(K, p, at, y0, y1, 0.2, c); lgkFine(K, () => { for (const k of [-1, 1]) { const q = p + k * 0.75; if (q > p0 && q < p1 && !(y1 - 0.85 < K.ky - 0.4 && Math.max(p, q) > K.pd - K.lane - 0.14 && Math.min(p, q) < K.pd + K.lane + 0.14)) lgkBar(K, [p, at + 0.1, y1 - 0.85], [q, at + 0.1, y1 - 0.04], 0.1, shade(c, 1.12)); } }); }
  if (rail) for (let i = 1; i < ps.length; i++) { const a = ps[i - 1] + 0.1, z = ps[i] - 0.1; if (z - a < 0.5 || (a < K.pd + K.lane + 0.12 && z > K.pd - K.lane - 0.12)) continue; lgkBox(K, a, z, at + 0.05, at + 0.13, y0 + 0.8, y0 + 0.9, c, "f"); lgkFine(K, () => { const k = sbRound((z - a) / 0.6, 2, 6), w = (z - a) / k; for (let j = 0; j < k; j++) { const up = j % 2, q0 = a + w * j, q1 = q0 + w; lgkQuad(K, [q0, at + 0.07, y0 + (up ? 0.1 : 0.72)], [q0, at + 0.07, y0 + (up ? 0.18 : 0.8)], [q1, at + 0.07, y0 + (up ? 0.8 : 0.18)], [q1, at + 0.07, y0 + (up ? 0.72 : 0.1)], [0, -1, 0], shade(c, 1.15)); } }); }
}
