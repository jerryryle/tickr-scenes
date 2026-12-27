// What the cherry style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/cherry/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, solidMass, toTile } from "../placed.ts";
import { SB_FOUR, SB_G, SB_GLASS, SB_LOW, SB_OVER, SB_SASH, sbEntry, sbFace, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbShopGlass, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";
import { houseEnd, houseInset, houseLess, houseOut, houseTop } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine, kitLight } from "./kit.ts";

export type RbkPt = readonly [p: number, n: number, y: number];
export type RbkLine = readonly (readonly [x: number, y: number])[];
export type RbkRect = readonly [p0: number, p1: number, n0: number, n1: number];
export type RbkSkin = "lap" | "batten" | "shake" | "brick" | "stone" | "smooth" | "sheet" | "plain";
export interface RbkPane { a: number; z: number; u: number; v: number; k: string }
export interface RbkKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; rnd: Rand;
  R: SbRect; F: SbFace; w: number; d: number; cell: number;   // (F: the front's face, along p)
  a: number; z: number; W: number;             // where the building's body begins and ends along p, and its width
  back: number;                                // the plane of its back wall: a roof may run on to d
  E: Entry | null; N: number; open: boolean;   // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                       // how far a wing may come before the front line, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its foot
  ky: number; h1: number; fh: number;          // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;   // (room: metres before the front line that are the lot's own)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; heads: { y0: number; y1: number; i: number }[]; big: boolean; skin: RbkSkin;
  wall: number; trim: number; hue: number; roof: number; alt: number; cream: number; fir: number; dark: number; stone: number;   // (hue: the accent. alt: a second paint)
}
export const RBK_LAMP = 0xf7c56a, RBK_PAPER = 0xf6e6c0, RBK_DUSK = 0x2f4654;   // lamplit boards, paper screens, and glass by day
export const RBK_WARM = -2;   // (facade.ts aux.z: a face that shines after dark in its own colour, and one that turns to lamplight)
const RBK_MANY: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 44, 24, 92, 94];   // a plain piece of a sash, and one of many small panes
// The boards under a roof of colour c.
export const rbkUnder = (c: number) => lerpColor(c, 0xc89c6c, 0.55);
export interface RbkSet { h1?: number; fh?: number; big?: boolean; skin?: RbkSkin; eave?: number; back?: number; deep?: number }
// `eave` is how far the body keeps from an end that has no neighbour, `back` how far its back wall stands inside the lot, and `deep` the least recess that sets the whole ground floor back.
export function rbkStart(b: Building, s: Batch, rnd: Rand, o: RbkSet = {}): RbkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, rec = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, open = rec >= (o.deep ?? 1.15), room = Math.max(0, b.n0 - 0.1);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => (ends[e] === "party" ? 0 : Math.max(0, Math.min(o.eave ?? 0.36, (e ? w - q1 : q0) - 0.12)));
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z));
  const h1 = Math.max(o.h1 ?? 0, ky + 0.2); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: h1 };
  const a = set(0), z = w - set(1), N = open ? rec : 0, lum = kitLight(b.wall), cream = kitLight(b.trim) > 0.6 ? b.trim : lerpColor(b.trim, 0xf8f0dc, 0.9), near = Math.abs(kitLight(b.accent) - lum) < 0.12 && ((b.accent >> 16 & 255) - (b.wall >> 16 & 255)) ** 2 + ((b.accent & 255) - (b.wall & 255)) ** 2 < 6000;
  return { b, s, M, Mi, rnd, R, F, w, d: b.d, cell: Math.floor(rnd() * 40), a, z, W: z - a, back: b.d - (o.back ?? 0.35), E, N, open, G: open ? 0 : -Math.max(0, Math.min(1.1, room - 0.35)), po: open ? -Math.min(0.35, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1, fh: o.fh ?? 2.8, ends, left, room, planes: [], heads: [], big: o.big ?? w > 18, skin: o.skin ?? ({ wood: M(60) < 0.6 ? "lap" : "batten", shingle: "shake", stucco: "smooth", brick: "brick", stone: "stone", concrete: "smooth", metal: "sheet", glass: "smooth", tile: "stone" } as const)[b.mat],
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: near ? cream : lerpColor(b.wall, b.accent, 0.62), cream, fir: lerpColor(b.wall, 0xb87a44, 0.85), dark: lerpColor(b.wall, 0x4a3a30, 0.75), stone: lerpColor(b.wall, 0x9a968c, 0.88) };
}
export const rbkLo = (K: RbkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.052), rbkHi = (K: RbkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.052));
export const rbkRow = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag they shine by (KIT_SHINE, RBK_WARM).
export function rbkTri(K: RbkKit, P: RbkPt, Q: RbkPt, R: RbkPt, h: RbkPt, c: number, tag?: number) {
  const g = (v: RbkPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (Math.hypot(...[0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (Q[j] - P[j]) * (R[k] - P[k]) - (Q[k] - P[k]) * (R[j] - P[j]); })) < 1e-4) return;
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const rbkQuad = (K: RbkKit, P: RbkPt, Q: RbkPt, R: RbkPt, S: RbkPt, h: RbkPt, c: number, tag?: number) => { rbkTri(K, P, Q, R, h, c, tag); rbkTri(K, P, R, S, h, c, tag); };
export const rbkFlat = (K: RbkKit, p0: number, p1: number, n0: number, n1: number, y: number, c: number, up = 1, tag?: number) => { if (n0 < -0.02) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.052); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.052); } rbkQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, up], c, tag); };
// A level stretch of boards seen from below, lit like a lamp after dark.
export const rbkGlow = (K: RbkKit, p0: number, p1: number, n0: number, n1: number, y: number, c = RBK_LAMP) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) rbkFlat(K, p0, p1, n0, n1, y, c, -1, KIT_SHINE); };
// How far a wall that stands on another keeps behind its own plane: a few millimetres, and never the same for two that meet, so that their overlap has no two faces in one plane.
const rbkTuck = (K: RbkKit, y0: number, y1: number) => { let i = 0; while (K.heads.some((h) => h.i === i && (Math.abs(h.y1 - y0) < 0.03 || Math.abs(h.y0 - y1) < 0.03))) i++; K.heads.push({ y0, y1, i }); return 0.002 + 0.0016 * i; };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `tag` lights its front and ends.
export function rbkBox(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", o: { top?: number; tag?: number } = {}) {
  const F = K.F, tile = o.tag ?? -1, ahead = n0 < -0.01; n0 = houseOut(K, y0, n0); if (ahead) { p0 = rbkLo(K, p0, y0); p1 = rbkHi(K, p1, y0); } else { p0 = Math.max(p0, K.ends[0] === "street" && y0 >= SB_LOW ? -SB_OVER + 0.02 : 0.013); p1 = Math.min(p1, K.w + (K.ends[1] === "street" && y0 >= SB_LOW ? SB_OVER - 0.02 : -0.013)); }
  n1 = Math.min(n1, K.d); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c, tile); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95), tile); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95), tile);
    else rbkFlat(K, p0, p1, n0, n1, q === "t" ? y1 : y0, q === "t" ? o.top ?? shade(c, 1.06) : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// A flat bar `th` thick from P to Q on a plane of the front, seen from before it (and from behind with `both`).
export function rbkBar(K: RbkKit, P: RbkPt, Q: RbkPt, th: number, c: number, both = false) {
  const dp = Q[0] - P[0], dy = Q[2] - P[2], l = Math.hypot(dp, dy) || 1, a = -dy / l * th / 2, u = dp / l * th / 2;
  for (const k of both ? [-1, 1] : [-1]) rbkQuad(K, [P[0] - a, P[1], P[2] - u], [Q[0] - a, Q[1], Q[2] - u], [Q[0] + a, Q[1], Q[2] + u], [P[0] + a, P[1], P[2] + u], [0, k, 0], c);
}
// The way to the door, as a hole for houseLess.
export const rbkWay = (K: RbkKit): RbkPane => ({ a: K.pd - K.lane - 0.18, z: K.pd + K.lane + 0.18, u: 0, v: K.ky, k: "" });

// ---- walls -------------------------------------------------------------------------------------------
// A stretch of wall in its material: painted boards lying or standing, shingles, brick, stone, render or ribbed sheet, all pieces of the facade atlas. 2 triangles.
export function rbkSkin(F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: RbkSkin) {
  const L = t1 - t0, H = y1 - y0, n = (v: number, by: number) => Math.max(1, Math.round(v / by));
  if (k === "lap") sbQ(F, t0, t1, o, y0, y1, c, FACADE.SIDING, 0.04, 0.22, 0, H / 3);
  else if (k === "batten") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 2), 0, n(L, 3), 0.1, 0.8);
  else if (k === "sheet") sbQ(F, t0, t1, o, y0, y1, c, FACADE.INDUSTRIAL, 0, n(L, 3), 0.04, 0.66);
  else if (k === "shake") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, 0, n(L, 1.7), 0, n(H, 1.5));
  else if (k === "brick") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, 0, n(L, 3.4), 0, n(H, 3.4));
  else if (k === "stone") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0, n(L, 3.4), 0, n(H, 3.4));
  else sbQ(F, t0, t1, o, y0, y1, c, k === "smooth" ? FACADE.BLANK : -1, 0, n(L, 3.4), 0, n(H, 3.4));
}
// Which way a letter's window is: its half width as a share of its bay and at most (m), its foot over the floor, how far its head is under the ceiling, and its casing.
//   w sash   W pair   c a pane under a row of small lights   C three of them side by side   t tall   s small   a round-headed   o round   x between shutters   m one modern pane   q a square of many lights
// and those that join up over neighbouring bays:
//   h a band under the ceiling   g glass from floor to ceiling between posts   b a clerestory of small panes   p paper screens   S an old shop window   N a new one   f a wall of folding glass doors   D a glazed roller door
const RBK_KINDS: Record<string, readonly [share: number, most: number, foot: number, head: number, tall: number]> = {
  w: [0.36, 0.5, 0.9, 0.5, 1.75], W: [0.42, 1.05, 0.85, 0.5, 1.8], c: [0.38, 0.62, 0.85, 0.45, 1.75], C: [0.44, 1.5, 0.85, 0.45, 1.7], t: [0.36, 0.55, 0.45, 0.42, 9], s: [0.3, 0.42, 1.3, 0.5, 0.95], a: [0.36, 0.55, 0.7, 0.95, 9], o: [0.4, 0.62, 1.2, 0.5, 1.24], x: [0.24, 0.48, 0.85, 0.5, 1.75],
  m: [0.42, 1.2, 0.6, 0.42, 9], q: [0.42, 0.85, 0.8, 0.5, 1.7], h: [0.5, 99, 1.5, 0.3, 0.95], g: [0.5, 99, 0.22, 0.26, 9], b: [0.5, 99, 1.1, 0.25, 1.1], p: [0.5, 99, 0.3, 0.3, 9], S: [0.5, 99, 0.02, 0.2, 9], N: [0.5, 99, 0.02, 0.2, 9], f: [0.5, 99, 0.08, 0.3, 9], D: [0.46, 2.4, 0.04, 0.35, 3.4],
};
const RBK_JOIN = "hgbpSNf";
export function rbkPanes(K: RbkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean, head = 0): RbkPane[] {
  const B = (t1 - t0) / fr.length, out: RbkPane[] = [], keep: RbkPane = { a: K.q0 - 0.2, z: K.q1 + 0.2, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i], join = RBK_JOIN.includes(k); if (join) while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; const Q = RBK_KINDS[k]; if (!Q) continue;
    const low = y1 - y0 < 2.2; let e = join ? W / 2 - 0.14 : Math.min(Q[1], W * Q[0]), u = y0 + Math.min(Q[2], (y1 - y0) * (low ? 0.18 : 0.5)), v = y1 - (head && "SNgfpDC".includes(k) ? Math.max(0.2, head) : low ? Math.min(Q[3], (y1 - y0) * 0.14) : Q[3]); if (k === "h" || k === "b" || k === "s") u = Math.max(u, v - Q[4]); else v = Math.min(v, u + Q[4]); { const q = k === "x" ? 0.62 : 0.27; e = Math.min(e, m - t0 - q, t1 - m - q); } if (k === "o") { e = Math.min(e, (v - u) / 2); u = (u + v) / 2 - e; v = u + 2 * e; }
    if (door && u < K.ky) {
      if (join || k === "D") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.24, z: q.z + 0.24 }))], u, v)) if (z - a > 0.55) out.push({ a, z, u, v, k }); continue; }
      let c = m; const r = e + (k === "x" ? 0.56 : 0.2); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.06 || c + r > t1 - 0.06 || out.some((q) => q.z + 0.26 > c - r && q.a - 0.26 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue;
    }
    if (e > 0.16 && v - u > 0.25) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
const rbkOn = (F: SbFace, t: number, y: number, o: number) => { const [x, z] = sbPt(F, t, o); return [x, y, z] as const; };
// A flat many-sided disc on a face, its middle at (t, y), or with `half` the upper half of one. A triangle a side.
export function rbkDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8, tag = -1, half = false, ry = r) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), at = (i: number) => { const f = (i + (half ? 0 : 0.5)) / n * Math.PI * (half ? 1 : 2); return rbkOn(F, t + Math.cos(f) * r, y + Math.sin(f) * ry, o); }, m = rbkOn(F, t, y, o); F.s.aux.set(0, 0, tag);
  for (let i = 0; i < n; i++) F.s.tri(...m, ...at(i), ...at(i + 1), c, [H[0] - O[0], 0, H[1] - O[1]], tag !== -1); F.s.aux.set(0, 0, -1);
}
// The first of the three cells in which all of a shop's windows show one kind of goods: the shader takes a new kind every three cells, counted from 7.13 times the
// tile's number (facade.ts).
const rbkShow = (shop: number, tile: number) => 3 * (1 + shop % 13) - Math.floor(tile * 7.13) % 3;
// One window on a face, `o` out of it: its pane, which stays from afar, on a flat casing, with its bars, sill and head. `plain` leaves the bars and the sill out.
export function rbkPane(K: RbkKit, F: SbFace, o: number, h: RbkPane, trim = K.trim, plain = false) {
  const { a, z, u, v, k } = h, W = z - a, H = v - u, m = (a + z) / 2, modern = "mhgfNDp".includes(k), e = modern ? 0.07 : 0.12, c = trim; if (W < 0.25 || H < 0.2) return;
  const g = (p0: number, p1: number, y0: number, y1: number, d: number, col: number, tile = -1) => sbQ(F, p0, p1, o + d, y0, y1, col, tile);
  if (k === "o") { kitFine(K, () => rbkDisc(F, m, (u + v) / 2, W / 2 + 0.13, o + 0.03, c, 8)); rbkDisc(F, m, (u + v) / 2, W / 2, o + 0.045, RBK_DUSK, 8, K.rnd() < 0.7 ? RBK_WARM : -1); if (!plain) kitFine(K, () => { g(m - 0.03, m + 0.03, u + 0.06, v - 0.06, 0.06, c); g(a + 0.06, z - 0.06, (u + v) / 2 - 0.03, (u + v) / 2 + 0.03, 0.072, c); }); return; }
  kitFine(K, () => g(a - e, z + e, u - (k === "S" || k === "N" || k === "f" ? 0 : e * 0.7), v + (k === "a" ? 0 : e * 1.3), 0.03, c));
  if (k === "S" || k === "N") { const n = sbRound(W / 3.2, 1, 9), show = (k === "S" ? sbOldShop : sbShopGlass)(K.b.shop + K.b.model), run = rbkShow(K.b.shop, show[0]); for (let i = 0; i < n; i++) { const p = a + W * i / n, q = a + W * (i + 1) / n; sbPic(F, p + (i ? 0.05 : 0), q - (i < n - 1 ? 0.05 : 0), o + 0.045, u, v, show, k === "S" ? c : 0xffffff, run + i % 3); } return; }
  if (k === "p") { g(a, z, u, v, 0.045, RBK_PAPER, KIT_SHINE); kitFine(K, () => { const n = sbRound(W / 0.85, 1, 14), q = sbRound(H / 0.8, 1, 4); for (let i = 1; i < n; i++) g(a + W * i / n - 0.03, a + W * i / n + 0.03, u, v, 0.06, c); for (let j = 1; j < q; j++) g(a, z, u + H * j / q - 0.025, u + H * j / q + 0.025, 0.072, c); }); return; }
  if (k === "D") { sbPic(F, a, z, o + 0.045, u, v, SB_GLASS, 0xffffff, K.cell++); kitFine(K, () => { for (let j = 1; j < 5; j++) g(a, z, u + H * j / 5 - 0.04, u + H * j / 5 + 0.04, 0.06, c); for (let i = 1; i < 4; i++) g(a + W * i / 4 - 0.035, a + W * i / 4 + 0.035, u, v, 0.072, c); }); return; }
  const crop = k === "w" || k === "x" || k === "a" || k === "t" ? SB_SASH : k === "q" || k === "b" ? RBK_MANY : k === "m" ? SB_FOUR : KIT_LIGHT, rooms = k === "b" ? sbRound(W / 1.15, 1, 16) : k === "W" ? 2 : k === "C" ? 3 : k === "g" || k === "h" || k === "f" ? sbRound(W / 3.4, 1, 8) : 1;
  if (k === "b") sbQ(F, a, z, o + 0.045, u, v, 0xffffff, sbVar(FACADE.VICT_MILL, 1), K.cell++ + 0.28, 0.44, 0.35, 0.3); else for (let i = 0; i < rooms; i++) { const q = k === "W" || k === "C" ? 0.05 : 0; sbPic(F, a + W * i / rooms + (i ? q : 0), a + W * (i + 1) / rooms - (i < rooms - 1 ? q : 0), o + 0.045, u, v, k === "W" ? SB_SASH : crop, 0xffffff, K.cell++); }
  if (k === "a") { kitFine(K, () => rbkDisc(F, m, v, W / 2 + e, o + 0.03, c, 4, -1, true)); rbkDisc(F, m, v, W / 2, o + 0.045, 0x33404a, 4, -1, true); }
  if (k === "x") for (const [p, q] of [[a - 0.52, a - 0.13], [z + 0.13, z + 0.52]]) g(p, q, u, v, 0.04, K.hue);
  if (plain) return;
  kitFine(K, () => {
    if (k === "c" || k === "C") { const t = v - Math.min(0.5, H * 0.3); g(a, z, t - 0.035, t + 0.035, 0.06, c); const n = k === "C" ? 6 : 3; for (let i = 1; i < n; i++) g(a + W * i / n - 0.025, a + W * i / n + 0.025, t, v, 0.072, c); }
    if (k === "g" || k === "f" || k === "h") { const n = sbRound(W / (k === "h" ? 1.7 : k === "f" ? 0.95 : 1.5), 1, K.big ? 10 : 8); for (let i = 1; i < n; i++) g(a + W * i / n - 0.045, a + W * i / n + 0.045, u, v, 0.06, c); if (H > 1.9) g(a, z, v - 0.7, v - 0.62, 0.072, c); }
    if (modern || k === "S" || k === "N") return; g(a - e - 0.05, z + e + 0.05, u - 0.17, u - 0.06, 0.11, c); if (!K.big) rbkSill(F, a - e - 0.05, z + e + 0.05, o + 0.03, o + 0.11, u - 0.06, shade(c, 1.05));
  });
}
const rbkSill = (F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number) => { const p = rbkOn(F, t0, y, o0), q = rbkOn(F, t1, y, o0), r = rbkOn(F, t1, y, o1), v = rbkOn(F, t0, y, o1); F.s.tri(...p, ...q, ...r, c); F.s.tri(...p, ...r, ...v, c); };
export interface RbkSpec {
  hi?: string;        // the front's windows in the top row, where they are not those under it
  k?: RbkSkin; fr?: string; sd?: string; bk?: string; parts?: string; top?: number; trim?: number; rows?: number;   // the front's windows by letters, those of an end on a street and of the back, and how many storeys it is
  head?: number;      // how far under its top its shop windows and glass walls end
  base?: number;      // a plinth of river stone this tall, in place of the wall's own material
  posts?: number;     // corner boards in this colour
  beside?: number;    // how far back something at the corners covers the ends: a window of theirs nearer the front is left out
  hide?: readonly (readonly [number, number])[];   // stretches of the front that a tower, a bay or a pier covers: a window that touches one is left out
}
// A solid with walls. Its ends have windows where they look on a street (`sd`, or the front's own letters) and small ones over a gap.
export function rbkMass(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: RbkSpec = {}) {
  n0 = Math.max(n0, houseOut(K, y0, -9) + (o.fr ? 0.14 : 0)); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); n1 = Math.min(n1, K.d); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", F = K.F, rows = o.rows ?? 1, H = (y1 - y0) / rows, tall = H > 2, sides = o.sd ?? (o.fr ?? ".");
  const all = (fr: string, t0: number, t1: number, door: boolean, hi = fr) => { const P: RbkPane[] = []; for (let r = 0; r < rows; r++) P.push(...rbkPanes(K, r === rows - 1 ? hi : fr, t0, t1, y0 + H * r, y0 + H * (r + 1), door && r === 0, o.head)); return P; };
  if (parts === "fblr" && p1 - p0 > 5 && n1 - n0 > 5 && y1 - y0 > 2.5) { const r = frontRect(K.b.side, K.left ? K.R.a0 + p0 : K.R.a1 - p1, K.left ? K.R.a0 + p1 : K.R.a1 - p0, K.R.n0 + n0 + 0.1, K.R.n0 + n1 - 0.1); solidMass([[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], y0, y1); }   // (what it hides: chunkcull.ts)
  const tuck = y0 > 1 ? rbkTuck(K, y0, y1) : 0, low = tuck ? 0.04 : 0;   // (an upper wall's foot reaches a little behind the wall under it, so that no light shows in the joint)
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1 && p0 < K.q1 && p1 > K.q0; n0 += door ? 0 : houseInset(K, "f", n0, p0, p1, y0, y1); if (door) K.planes.push({ k: "f", at: n0, a: p0, z: p1, u: y0, v: y1 });
    // (A shallow recess is an opening in the wall, a centimetre inside its lining.)
    const C = door && !K.open && p0 < K.pd && p1 > K.pd ? entryCut(K.b) : null, b0 = o.base && y0 < 1 ? y0 + o.base : y0, q = (a: number, z: number, u: number, v: number) => { if (z - a < 0.02 || v - u < 0.02) return; if (u < b0 - 0.01 && v > b0 + 0.01) { rbkSkin(F, a, z, -n0, u, b0, K.stone, "shake"); rbkSkin(F, a, z, -n0, b0, v, c, k); } else rbkSkin(F, a, z, -n0 - tuck, u - (u === y0 ? low : 0), v, c, k); };
    if (C) { const g0 = K.pd - (C.a1 - C.a0) / 2 + 0.01, g1 = K.pd + (C.a1 - C.a0) / 2 - 0.01, yt = Math.min(y1, C.y1 - 0.01); q(p0, g0, y0, yt); q(g1, p1, y0, yt); q(p0, p1, yt, y1); } else q(p0, p1, y0, y1);
    const P = all(o.fr ?? ".", p0, p1, door, o.hi).filter((h) => !o.hide?.some(([u, v]) => h.z + 0.12 > u && h.a - 0.12 < v)); for (const h of P) rbkPane(K, F, -n0, h, o.trim); if (o.posts !== undefined) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.17], [p1 - 0.17, p1 - 0.01]]) if (!P.some((h) => h.a - 0.16 < t1 && h.z + 0.16 > t0 && h.v > y0) && !(door && K.q0 < t1 && K.q1 > t0)) sbQ(F, t0, t1, -n0 + 0.02, y0, y1, o.posts!); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), x0 = e ? p1 : p0, x = x0 + houseInset(K, e ? "r" : "l", x0, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], len = n1 - n0, col = shade(c, 0.95);
    const fr = !edge || x !== x0 ? "." : fl === "street" ? (len < 2 ? "." : sides.repeat(Math.max(1, Math.round(len / Math.max(2, (p1 - p0) / (o.fr ?? ".").length) / sides.length))) || ".") : fl === "gap" && tall && len > 4 ? (K.big ? "..w.." : ".w..w.") : ".";
    if (o.base && y0 < 1) { rbkSkin(S, n0, n1, at, y0, y0 + o.base, shade(K.stone, 0.95), "shake"); rbkSkin(S, n0, n1, at, y0 + o.base, y1, col, k); } else rbkSkin(S, n0, n1, at - tuck, y0 - low, y1, col, k);
    for (const h of all(fr, n0, n1, false)) if (h.a < (o.beside ?? -9)) continue; else if (fl === "street") rbkPane(K, S, at, h, o.trim, K.big); else kitFine(K, () => rbkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) {
    n1 += houseInset(K, "b", n1, p0, p1, y0, y1); const B: SbFace = { ...F, n: F.n + n1, on: 1 }; rbkSkin(B, p0, p1, -tuck, y0 - low, y1, shade(c, 0.93), k);
    if (tall) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 6.5 : 3.6), 1, 6); for (const h of all(o.bk ?? "w".repeat(m), p0, p1, false)) rbkPane(K, B, 0, h, o.trim, true); });
  }
  if (o.top !== undefined) rbkFlat(K, p0, p1, n0, n1, y1, o.top); else if (y1 > SB_LOW - 1) for (const [e, u, v] of [[0, p0 + 0.006, 0.12], [1, K.w - 0.12, p1 - 0.006]] as const) if (K.ends[e] !== "street" && parts.includes(e ? "r" : "l") && v - u > 0.044 && v - u < 0.14 && n1 - n0 > 0.5) kitFine(K, () => rbkFlat(K, u, v, n0, n1, y1 - 0.012, shade(c, 0.85)));   // (the top of a party wall, which stands 5 to 10 cm out past any roof over it)
  if (y0 > 1) for (const [e, u, v] of [[0, 0, p0], [1, p1, K.w]] as const) if (K.ends[e] !== "street" && v - u > 0.01 && v - u < 0.09) kitFine(K, () => { const o = e ? v - 0.003 : 0.003, i = e ? u : v, f = Math.max(0, n0); rbkQuad(K, [o, f, y0 - 0.03], [o, n1, y0 - 0.03], [i, n1, y0 + 0.3], [i, f, y0 + 0.3], [e ? 1 : -1, 0, 0], shade(c, 0.95)); });   // (where it stands a little inside the wall under it, at a party line, a steep strip that takes the light as the wall does joins the two)
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface RbkLid {
  fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number;   // how far it runs past l0 and l1 and past the line's two ends, its thickness, its colour and its edges'
  end?: number | null; endTag?: number; base?: number; wins?: RbkPane[]; trim?: number; back?: boolean;   // its end walls' colour (null: open), down to `base`, and the windows in the front one
  lift?: number; run?: number;   // how far its ends rise, over how long a run
  clip?: number;                 // the share of its rise at which its front end is cut back into a little hip
  gap?: readonly [number, number];   // along the street: where a front stands up through it, and it ends at the wall line with no eave
  riser?: number; glass?: string;   // a step straight up in the line is a wall in this colour, with windows of this letter
  soffit?: "lamp" | "all" | "none"; ribs?: boolean;
}
// The height of a line at x.
export const rbkAt = (line: RbkLine, x: number) => { for (let i = 1; i < line.length; i++) if (x <= line[i][0] && line[i][0] > line[i - 1][0]) return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * Math.max(0, x - line[i - 1][0]) / (line[i][0] - line[i - 1][0]); return line[line.length - 1][1]; };
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p, and its gable looks at the street) or along the street ("P": x is n).
export function rbkRoof(K: RbkKit, ax: "N" | "P", line: RbkLine, l0: number, l1: number, o: RbkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, m = line.length - 1, L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N", P = (x: number, l: number, y: number): RbkPt => (front ? [x, l, y] : [l, x, y]), eave = Math.min(line[0][1], line[m][1]), base = o.base ?? eave, peak = Math.max(...line.map((q) => q[1])), lift = o.lift ?? 0;
  const foot = Math.min(...line.map((q) => q[1]), ...([[0, 1, o.e0 ?? 0.4], [m, m - 1, o.e1 ?? 0.4]] as const).map(([i, j, e]) => line[i][1] - Math.max(0, (line[j][1] - line[i][1]) / (Math.abs(line[j][0] - line[i][0]) || 1)) * e)) - 0.25;
  let f = front ? houseOut(K, foot, l0 - (o.fo ?? 0.5)) : rbkLo(K, l0 - (o.fo ?? 0.35), foot), g = front ? Math.min(l1 + (o.bo ?? 0.35), K.d) : rbkHi(K, l1 + (o.bo ?? 0.35), foot);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], r = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? rbkLo(K, x - e, y - 0.3) : rbkHi(K, x + e, y - 0.3)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.d); if (Math.abs(line[j][0] - x) > 0.02 && ((x2 - x) * k > 0 || !front || x < 0.06 || x > K.w - 0.06)) L[i] = [x2, y + (x2 - x) * r]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = peak + th + lift; f += houseInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, peak + th + lift);
  // Its stations along l, each with how far it is lifted and the height its line is cut at.
  const q = Math.min(o.run ?? 1.5, (g - f) * 0.3), cap = o.clip ? eave + (peak - eave) * o.clip : 99, cut = o.clip ? Math.min((peak - cap) * 1.1, (g - f) * 0.4) : 0; let S: [number, number, number][] = lift ? [[f, lift, 99], [f + q, 0, 99], [g - q, 0, 99], [g, lift, 99]] : [[f, 0, 99], [g, 0, 99]];
  if (cut) { if (lift) { S[0][2] = cap; S[1] = [f + cut, 0, 99]; } else S = [[f, 0, cap], [f + cut, 0, 99], [g, 0, 99]]; }
  const V = (i: number, j: number, d: number, wall = false): RbkPt => { const [l, up, hi] = S[j], [x, y] = wall ? line[i] : L[i]; return P(x, l, Math.min(y, hi) + up + d); }, at0 = (l: number) => { for (let j = 1; j < S.length; j++) if (l <= S[j][0]) return S[j - 1][1] + (S[j][1] - S[j - 1][1]) * (l - S[j - 1][0]) / (S[j][0] - S[j - 1][0] || 1); return S[S.length - 1][1]; };
  if (cut) for (let i = 0; i < m; i++) { const [x0, y0] = L[i], [x1, y1] = L[i + 1]; if ((y0 - cap) * (y1 - cap) < -0.001) { L.splice(i + 1, 0, [x0 + (x1 - x0) * (cap - y0) / (y1 - y0), cap]); return rbkCutRoof(K, ax, line, L, l0, l1, o, f, g); } }
  const H = !front && o.gap && o.gap[1] > o.gap[0] ? o.gap.map((l) => Math.max(f, Math.min(g, l))) : null; if (H) { S.push(...H.filter((l) => S.every((v) => Math.abs(v[0] - l) > 0.01)).map((l): [number, number, number] => [l, at0(l), 99])); S.sort((u, v) => u[0] - v[0]); }
  const n = L.length - 1, J = S.length - 1, shut = (i: number, j: number) => i === 0 && !!H && S[j][0] > H[0] - 0.02 && S[j + 1][0] < H[1] + 0.02;
  for (let i = 0; i < n; i++) {
    const dx = L[i + 1][0] - L[i][0], dy = L[i + 1][1] - L[i][1], h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(L[i][1], L[i + 1][1]) + th - 0.02, hi = Math.max(L[i][1], L[i + 1][1]) + th, x = L[i][0]; if (hi - lo < 0.05) continue; for (let j = 0; j < J; j++) { const [u, s] = S[j], [v, t] = S[j + 1], low = lo - th + 0.02; const R = [P(x, u, low + s), P(x, v, low + t), P(x, v, hi + t), P(x, u, hi + s)] as const; rbkQuad(K, ...R, h, o.riser ?? K.wall); if (j === 0 || j === J - 1) kitFine(K, () => rbkQuad(K, ...R, P(dy, 0, -dx), o.riser ?? K.wall)); }   // (past the end walls its back shows too)
     
      if (o.glass && hi - lo > 0.45) { const F: SbFace = front ? houseEnd(K, dy > 0 ? 0 : 1) : dy > 0 ? K.F : { ...K.F, n: K.F.n + x, on: 1 }, t = front ? (dy > 0 ? -x : x - K.w) : dy > 0 ? -x : 0; rbkPane(K, F, t, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.1, k: o.glass }, o.trim, K.big); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); for (let j = 0; j < J; j++) { const q = shut(i, j); rbkQuad(K, V(i, j, th, q), V(i + 1, j, th), V(i + 1, j + 1, th), V(i, j + 1, th, q), h, col); }
    const s0 = shut(i, 0), s1 = shut(i, J - 1), F = (k: number, j: number, l: number): RbkPt => { const s = k === 0 && (j ? s1 : s0), v = V(k, j, 0, s); return P(s ? line[0][0] : L[k][0], l, v[2]); }, u0 = o.end !== null ? Math.min(f, l0) : f, u1 = o.end !== null ? Math.max(g, l1) : g;   // (where the roof ends inside the wall under it, its edge's foot stands out on the wall's top)
    rbkQuad(K, F(i, 0, u0), F(i + 1, 0, u0), V(i + 1, 0, th), V(i, 0, th, s0), P(0, -1, 0), edge); if (front && o.back === false) { /* (it runs into the roof behind it) */ } else kitFine(K, () => rbkQuad(K, F(i, J, u1), F(i + 1, J, u1), V(i + 1, J, th), V(i, J, th, s1), P(0, 1, 0), shade(edge, 0.92)));
    if (o.soffit !== "none") kitFine(K, () => { const lamp = o.soffit === "lamp", u = lamp ? RBK_LAMP : rbkUnder(c), t = lamp ? KIT_SHINE : undefined, dn = P(dy, 0, -dx), A = at0(l0), B = (k: number, l: number, up: number, s = false) => { const q = s ? line : L; return P(q[k][0], l, q[k][1] + up); }; if (o.soffit === "all" || o.end === null) for (let j = 0; j < J; j++) rbkQuad(K, V(i, j, 0), V(i + 1, j, 0), V(i + 1, j + 1, 0), V(i, j + 1, 0), dn, u, t); else { if (l0 - f > 0.15) rbkQuad(K, V(i, 0, 0, s0), V(i + 1, 0, 0), B(i + 1, l0 + 0.06, A), B(i, l0 + 0.06, A, s0), dn, u, t); if (g - l1 > 0.15) { const A1 = at0(l1); rbkQuad(K, V(i, J, 0, s1), V(i + 1, J, 0), B(i + 1, l1 - 0.06, A1), B(i, l1 - 0.06, A1, s1), dn, u, t); } } });
    if (o.ribs && Math.hypot(dx, dy) > 0.9) kitFine(K, () => { const r = sbRound((g - f) / (K.big ? 2.6 : 1.6), 2, 8), e = (u: number, l: number) => P(L[i][0] + dx * u, l, L[i][1] + dy * u + th + 0.024); for (let j = 1; j < r; j++) { const l = f + (g - f) * j / r; if (lift && (l < f + q || l > g - q)) continue; rbkQuad(K, e(0.01, l - 0.04), e(0.99, l - 0.04), e(0.99, l + 0.04), e(0.01, l + 0.04), h, shade(col, 0.82)); } });
  }
  // (The eave's ends beside a front that stands up through it.)
  if (H) H.forEach((l, e) => { if (l < f + 0.02 || l > g - 0.02) return; const j = S.findIndex((v) => Math.abs(v[0] - l) < 0.02); rbkQuad(K, V(0, j, 0), V(0, j, 0, true), V(0, j, th, true), V(0, j, th), P(0, e ? -1 : 1, 0), shade(edge, 0.92)); });
  for (const [i, k] of [[0, -1], [n, 1]]) if (Math.abs(L[i][0] - L[i ? i - 1 : 1][0]) > 0.02) for (let j = 0; j < J; j++) { if (shut(i, j)) { rbkQuad(K, V(0, j, 0, true), V(0, j + 1, 0, true), V(0, j + 1, th, true), V(0, j, th, true), P(-1, 0, 0), shade(edge, 0.96)); continue; } const w = line[i ? m : 0], foot = (q: number): RbkPt => (front && (w[0] - L[i][0]) * k > 0 ? P(w[0], S[q][0], w[1]) : V(i, q, 0)); rbkQuad(K, foot(j), foot(j + 1), V(i, j + 1, th), V(i, j, th), P(k, 0, 0), shade(edge, 0.96));   // (at a party line the edge's foot is the wall's top)
    if (o.soffit !== "none" && o.end !== null && (lift || Math.abs(L[i][0] - line[i ? m : 0][0]) > 0.15)) kitFine(K, () => { const [x0, y] = line[i ? m : 0], x = !front ? x0 : k < 0 && K.ends[0] !== "street" ? Math.max(x0, 0.055) : k > 0 && K.ends[1] !== "street" ? Math.min(x0, K.w - 0.055) : x0; rbkQuad(K, V(i, j, 0), V(i, j + 1, 0), P(x, S[j + 1][0], y), P(x, S[j][0], y), P(k * 0.3, 0, -1), o.soffit === "lamp" ? RBK_LAMP : rbkUnder(c), o.soffit === "lamp" ? KIT_SHINE : undefined); }); }
  // (The open end of a lifted eave, between its soffit and its boards.)
  if (lift && o.end !== null && o.soffit !== "none") kitFine(K, () => { for (const [i, w] of [[0, 0], [n, m]]) for (const [j, k] of [[0, -1], [J, 1]]) if (Math.abs(L[i][0] - line[w][0]) > 0.02) { const l = j ? Math.max(g, l1) : Math.min(f, l0); rbkTri(K, V(i, j, 0), P(line[w][0], l, line[w][1]), P(line[w][0], l, line[w][1] + S[j][1]), P(0, k, 0), shade(edge, 0.9)); } });
  if (o.end !== null) rbkEnds(K, ax, line, l0, l1, o, base, [at0(l0), at0(l1)], 99);
  // (The wall under an eave that stands higher than the end walls' foot, such as the high side of a single slope.)
  if (o.end !== null) for (const [i, k, q] of [[0, front ? "l" : "f", -1], [m, front ? "r" : "b", 1]] as const) {
    const [x0, y] = line[i]; if (y - base < 0.08) continue; const x = x0 + houseInset(K, k, x0, l0, l1, base, y); const fx = (Math.abs(x - x0) > 0.01 ? x0 : x) - q * rbkTuck(K, base, y); rbkQuad(K, P(fx, l0, base - 0.04), P(fx, l1, base - 0.04), P(x, l1, y), P(x, l0, y), P(q, 0, 0), shade(o.end ?? K.wall, front ? 0.95 : q < 0 ? 1 : 0.94), q < 0 && !front ? o.endTag : undefined);
    if (o.glass && !front && q < 0 && y - base > 0.6) rbkPane(K, K.F, -x, { a: l0 + 0.25, z: l1 - 0.25, u: base + 0.16, v: y - 0.14, k: o.glass }, o.trim, K.big);
  }
}
// The rest of rbkRoof for a clipped gable: `L` has a point where each slope meets the cut, and the little hip leans back from there.
function rbkCutRoof(K: RbkKit, ax: "N" | "P", line: RbkLine, L: [number, number][], l0: number, l1: number, o: RbkLid, f: number, g: number) {
  const th = o.th ?? 0.18, c = o.c ?? K.roof, edge = o.edge ?? K.trim, eave = Math.min(line[0][1], line[line.length - 1][1]), peak = Math.max(...line.map((q) => q[1])), cap = eave + (peak - eave) * o.clip!, cut = Math.min((peak - cap) * 1.1, (g - f) * 0.4), P = (x: number, l: number, y: number): RbkPt => (ax === "N" ? [x, l, y] : [l, x, y]), up = o.lift ?? 0;
  for (let i = 0; i < L.length - 1; i++) { const [x0, y0] = L[i], [x1, y1] = L[i + 1]; if ((y0 - cap) * (y1 - cap) < -0.001) { L.splice(i + 1, 0, [x0 + (x1 - x0) * (cap - y0) / (y1 - y0), cap]); break; } }
  for (let i = 0; i < L.length - 1; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], h = P(y0 - y1, 0, x1 - x0), col = shade(c, y1 > y0 ? 1.03 : 0.95), hip = y0 > cap + 0.01 || y1 > cap + 0.01, F = (x: number, y: number, d: number) => P(x, f, Math.min(y, cap) + up + d);
    if (hip) { const lo = y0 < y1 ? L[i] : L[i + 1], hi = y0 < y1 ? L[i + 1] : L[i]; rbkTri(K, F(lo[0], lo[1], th), F(hi[0], hi[1], th), P(hi[0], f + cut, hi[1] + th), P(0, -1, 1), shade(c, 0.99)); rbkQuad(K, F(lo[0], lo[1], th), P(lo[0], g, lo[1] + th), P(hi[0], g, hi[1] + th), P(hi[0], f + cut, hi[1] + th), h, col); }
    else rbkQuad(K, F(x0, y0, th), P(x0, g, y0 + th), P(x1, g, y1 + th), F(x1, y1, th), h, col);
    rbkQuad(K, F(x0, y0, 0), F(x1, y1, 0), F(x1, y1, th), F(x0, y0, th), P(0, -1, 0), edge); kitFine(K, () => { rbkQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); if (l0 - f > 0.15) rbkQuad(K, F(x0, y0, 0), F(x1, y1, 0), P(x1, l0, Math.min(y1, cap) + up * 0.5), P(x0, l0, Math.min(y0, cap) + up * 0.5), [0, 0, -1], rbkUnder(c)); });
  }
  for (const [i, k] of [[0, -1], [L.length - 1, 1]]) { const w = line[i ? line.length - 1 : 0], q = ax === "N" && (w[0] - L[i][0]) * k > 0, [x, y] = q ? w : L[i]; rbkQuad(K, P(x, f, y + (q ? 0 : up)), P(x, g, y), P(L[i][0], g, L[i][1] + th), P(L[i][0], f, L[i][1] + th + up), P(k, 0, 0), shade(edge, 0.96)); }
  if (o.end !== null) rbkEnds(K, ax, line, l0, l1, o, o.base ?? eave, [up * 0.5, 0], cap);
}
function rbkEnds(K: RbkKit, ax: "N" | "P", line: RbkLine, l0: number, l1: number, o: RbkLid, base: number, lift: readonly [number, number], cap: number) {
  const front = ax === "N", end = o.end ?? K.wall, m = line.length - 1, P = (x: number, l: number, y: number): RbkPt => (front ? [x, l, y] : [l, x, y]), hi = Math.max(...line.map((v) => v[1]));
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const at = l + houseInset(K, k, l, line[0][0], line[m][0], base, hi), up = lift[q < 0 ? 0 : 1], t = rbkTuck(K, base, hi), on = at - q * t, ft = !front && q < 0 && l > 0.01 && l < 0.09 && K.ends[0] !== "street" ? t : !front && q > 0 && l < K.w - 0.01 && l > K.w - 0.09 && K.ends[1] !== "street" ? K.w - t : (at - l) * q < -0.01 ? l - q * t : on, low = base - 0.04, col = shade(end, front && q < 0 ? 1 : 0.95), top = q < 0 ? cap : 99, tag = q < 0 || !front ? o.endTag : undefined, L: [number, number][] = [];
    for (let i = 0; i <= m; i++) { const [x, y] = line[i]; if (i && (line[i - 1][1] - top) * (y - top) < 0) { const [u, v] = line[i - 1]; L.push([u + (x - u) * (top - v) / (y - v), top]); } L.push([x, Math.min(y, top)]); }
    for (let i = 0; i + 1 < L.length; i++) { const [x0, y0] = L[i], [x1, y1] = L[i + 1]; if (x1 - x0 < 0.02) continue; rbkTri(K, P(x0, ft, low), P(x0, on, y0 + up), P(x1, on, y1 + up), P(0, q, 0), col, tag); if (y1 - base > 0.01 || up || ft !== on) rbkTri(K, P(x0, ft, low), P(x1, ft, low), P(x1, on, y1 + up), P(0, q, 0), col, tag); }
    if (front && q < 0) for (const h of o.wins ?? []) rbkPane(K, K.F, -at, h, o.trim);
  }
}
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a tapered pier, a drum's hopper, a truncated roof or a planter.
export function rbkTaper(K: RbkKit, lo: RbkRect, y0: number, hi: RbkRect, y1: number, c: number, o: { parts?: string; top?: number | null; under?: number; tag?: number } = {}) {
  const V = (R: RbkRect, y: number): RbkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H = [[0, -1], [1, 0], [0, 1], [-1, 0]], parts = o.parts ?? "frbl"; houseTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) { const j = (i + 1) % 4, out = [lo[2] - hi[2], hi[1] - lo[1], hi[3] - lo[3], lo[0] - hi[0]][i]; rbkQuad(K, A[i], A[j], B[j], B[i], [H[i][0], H[i][1], -out / (y1 - y0)], shade(c, [1, 0.94, 0.9, 0.97][i]), o.tag); }
  if (o.top !== null) rbkFlat(K, hi[0], hi[1], hi[2], hi[3], y1, o.top ?? shade(c, 1.05)); if (o.under !== undefined) kitFine(K, () => rbkFlat(K, lo[0], lo[1], lo[2], lo[3], y0, o.under!, -1));
}

// ---- porches, posts and rails -----------------------------------------------------------------------
export type RbkPost = "taper" | "pier" | "square" | "pair" | "round" | "none";
// Where posts may stand: moved clear of the way to the door, inside the lot and apart from one another.
export function rbkPosts(K: RbkKit, ps: readonly number[], th: number, y0 = SB_G): number[] {
  const out: number[] = [], lo = th / 2 + 0.06, hi = K.w - lo; for (const q of ps) { let p = Math.max(lo, Math.min(hi, q)); const g = K.lane + 0.2 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > lo - 0.01 && p < hi + 0.01 && !out.some((v) => Math.abs(v - p) < Math.max(0.5, th + 0.1))) out.push(p); } return out;
}
// n + 1 places evenly over p0..p1, `th` / 2 in from its ends.
export const rbkEven = (p0: number, p1: number, n: number, th = 0) => Array.from({ length: n + 1 }, (_, i) => p0 + th / 2 + (p1 - p0 - th) * i / n);
// A post with its front at n: a tapered one on a pier of river stone, a stone pier alone, a square one, two slim ones side by side, or a round one.
export function rbkPost(K: RbkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, k: RbkPost = "square") {
  if (k === "none" || y1 - y0 < 0.2) return; const at = (w: number, u: number, v: number, col: number, parts: string) => rbkBox(K, p - w / 2, p + w / 2, n + (th - w) / 2, n + (th + w) / 2, u, v, col, parts);
  if (k === "taper") { const y = y0 + Math.min(1.05, (y1 - y0) * 0.42), h = th / 2, q = th * 0.29, m = n + h; at(th, y0, y, K.stone, "f"); rbkTaper(K, [p - h * 0.86, p + h * 0.86, m - h * 0.86, m + h * 0.86], y + 0.08, [p - q, p + q, m - q, m + q], y1, c, { parts: "f", top: null }); kitFine(K, () => { at(th + 0.1, y, y + 0.09, K.cream, "flrt"); at(th, y0, y, K.stone, "lrb"); rbkTaper(K, [p - h * 0.86, p + h * 0.86, m - h * 0.86, m + h * 0.86], y + 0.08, [p - q, p + q, m - q, m + q], y1, c, { parts: "rlb", top: null }); }); return; }
  if (k === "pier") { at(th, y0, y1, K.stone, "f"); kitFine(K, () => { at(th, y0, y1, K.stone, "lrb"); at(th + 0.1, y1 - 0.14, y1 - 0.03, K.cream, "flr"); }); return; }
  if (k === "round") { const [x, z] = sbPt(K.F, p, -(n + th / 2)); K.s.tubeSeg(x, (y0 + y1) / 2, z, th / 2, y1 - y0, c, 6); return; }
  for (const e of k === "pair" ? [-1, 1] : [0]) { const x = p + e * th * 0.75, w = k === "pair" ? th * 0.62 : th, box = (parts: string) => rbkBox(K, x - w / 2, x + w / 2, n, n + w, y0, y1, c, parts); box("f"); kitFine(K, () => box("lrb")); }
}
export type RbkRailKind = "bars" | "x" | "slats" | "panel" | "wire";
// A rail at n over p0..p1, standing on y. Its top bar stays from afar, and so does a boarded one's panel.
export function rbkRail(K: RbkKit, p0: number, p1: number, n: number, y: number, c: number, k: RbkRailKind = "bars", h = 0.95) {
  if (p1 - p0 < 0.3) return; const L = p1 - p0; if (k === "panel") { rbkBox(K, p0, p1, n, n + 0.1, y, y + h, c, "ft"); kitFine(K, () => { rbkBox(K, p0, p1, n, n + 0.1, y, y + h, c, "b"); rbkBox(K, p0, p1, n - 0.05, n, y + h - 0.12, y + h + 0.02, K.cream, "ft"); }); return; }
  rbkBox(K, p0, p1, n, n + 0.07, y + h - 0.12, y + h, c, "f");
  kitFine(K, () => { rbkBox(K, p0, p1, n, n + 0.07, y + h - 0.12, y + h, c, "b"); rbkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.08, y + 0.16, c, "f"); if (k === "wire") { rbkBox(K, p0, p1, n + 0.02, n + 0.05, y + h * 0.5, y + h * 0.55, c, "f"); const m = sbRound(L / 1.8, 1, 10); for (let i = 0; i <= m; i++) { const p = p0 + 0.03 + (L - 0.06) * i / m; rbkBox(K, p - 0.03, p + 0.03, n + 0.01, n + 0.055, y, y + h - 0.12, c, "fb"); } return; }
    if (k === "slats") { for (let q = y + 0.26; q < y + h - 0.2; q += 0.19) sbQ(K.F, p0, p1, -n - 0.02, q, q + 0.1, c); return; }
    const m = sbRound(L / (k === "x" ? 1.6 : K.big ? 1.1 : 0.62), 1, k === "x" ? 8 : 14); for (let i = 0; i < m; i++) { if (k === "x") { const a = p0 + L * (i + 0.04) / m, z = p0 + L * (i + 0.96) / m; rbkBar(K, [a, n + 0.012, y + 0.18], [z, n + 0.012, y + h - 0.14], 0.07, c); rbkBar(K, [z, n + 0.03, y + 0.18], [a, n + 0.03, y + h - 0.14], 0.07, c); } else if (i) { const p = p0 + L * i / m; sbQ(K.F, p - 0.035, p + 0.035, -n - 0.03, y + 0.16, y + h - 0.12, c); } } });
}
// Its boards or slabs over p0..p1 from `no` in to the wall at nw, clear of the steps.
export function rbkFloor(K: RbkKit, p0: number, p1: number, no: number, nw: number, c = lerpColor(K.stone, K.fir, 0.45)) {
  const y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, f = Math.max(no, -K.room), side = shade(K.stone, 0.92), parts = f < -0.05 ? houseLess(p0, p1, [rbkWay(K)], 0, 1) : [];
  for (const [a, z] of parts) rbkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, side, y > SB_G + 0.1 ? "flrt" : "ft", { top: c }); if (nw > 0.05) rbkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, side, "ft", { top: c });
}

// ---- parts --------------------------------------------------------------------------------------------
// Flowers and leaves standing from y to about y + h along p0..p1 at n, in blossom, cream and gold among greens. A triangle every 0.4 m or so, near only with `far` left out.
const RBK_BLOOM = [0xe87a9a, 0x4f9a50, 0xf6c0d0, 0x6cae54, 0xf0b030, 0x3f8a4c, 0xf8f0dc, 0x5fa452, 0xe0482c, 0x4f9a50];
export function rbkBloom(K: RbkKit, p0: number, p1: number, n: number, y: number, h: number, far = false) {
  if (n < K.N) { p0 = Math.max(p0, 0.2); p1 = Math.min(p1, K.w - 0.2); } const f = () => { const m = sbRound((p1 - p0) / 0.42, 1, 22), w = (p1 - p0) / m; for (let i = 0; i < m; i++) { const a = p0 + w * i, t = y + h * (0.65 + 0.35 * K.rnd()); rbkTri(K, [a - (i ? w * 0.25 : 0), n, y], [a + w * (i < m - 1 ? 1.25 : 1), n + 0.02 * (i % 2), y], [a + w * (0.25 + 0.5 * K.rnd()), n + 0.12, t], [0, -1, 0.2], RBK_BLOOM[Math.floor(K.rnd() * 10)]); } }; if (far) f(); else kitFine(K, f);
}
// The front door, with its steps, and the path to it over a garden.
export function rbkDoor(K: RbkKit, wall = K.wall) {
  const { b, s, E } = K, m = s.mark(), stone = lerpColor(K.stone, K.cream, 0.35);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.trim, wall: shade(wall, 0.8), hood: false }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) rbkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); kitFine(K, () => { if (b.n0 - E.out > 0.4) rbkFlat(K, K.pd - E.lane, K.pd + E.lane, -(b.n0 - 0.05), -E.out - 0.01, SB_G + 0.022, shade(stone, 0.9)); });
  }
}
export const rbsBays = (L: number, by: number, lo = 2, hi = 7) => sbRound(L / by, lo, hi);
export interface RbtFront { F: SbFace; e: -1 | 0 | 1; t0: number; t1: number; o: number }   // (e: -1 the street front, else the end it is)
// How far out a piece at height y may stand, from the lot's line of that front.
export const rbtMost = (K: RbkKit, f: RbtFront, y: number) => (f.e < 0 ? (y >= SB_LOW ? K.b.n0 + SB_OVER - 0.05 : K.room) : y >= SB_LOW ? SB_OVER - 0.05 : 0.02);
// A box on a front, from `out0` to `out` before it. Parts as rbkBox's, seen from that front.
export function rbtRib(K: RbkKit, f: RbtFront, t0: number, t1: number, out: number, y0: number, y1: number, c: number, parts = "flrt", o: { out0?: number; tag?: number; top?: number } = {}) {
  const u = f.o + (o.out0 ?? 0), v = Math.min(f.o + out, rbtMost(K, f, y0)); if (v - u < 0.012) return; const m = { tag: o.tag, top: o.top };
  if (f.e < 0) rbkBox(K, t0, t1, -v, -u, y0, y1, c, parts, m); else { const to = f.e ? { f: "r", l: "f", r: "b", b: "l", t: "t", u: "u" } : { f: "l", l: "f", r: "b", b: "r", t: "t", u: "u" }, q = [...parts].map((k) => to[k as "f"]).join(""); if (f.e) rbkBox(K, K.w + u, K.w + v, t0, t1, y0, y1, c, q, m); else rbkBox(K, -v, -u, t0, t1, y0, y1, c, q, m); }
}
