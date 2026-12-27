// What the willow style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/willow/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbVar, sbWall, sbWalled } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryOf, SE_RISER, SE_TREAD } from "../streetdoors.ts";
import { hillSide } from "./hill.ts";
import { HOUSE_AMBER, houseEnd, houseInset, houseLess, houseOut, houseQuad, houseTop, houseTri, houseY } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine, kitLight } from "./kit.ts";

export type WlkSkin = "batten" | "lap" | "scallop" | "shingle" | "stone" | "plain";
export type WlkPt = readonly [p: number, n: number, y: number];
export type WlkLine = readonly (readonly [x: number, y: number])[];
export interface WlkPane { a: number; z: number; u: number; v: number; k: string }
interface WlkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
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
export const WLK_PALE = [0xc6d6b4, 0xb8d0b8, 0xd2dab0];   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)
export function wlkStart(b: Building, s: Batch, rnd: Rand, wrap = false): WlkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12), flats = w > 18 || /row$|flats$/.test(b.type);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), pale = kitLight(b.wall) > 0.55, N = open ? E!.n - b.n0 : 0;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: ky + 0.24, fh: 2.85, ends, left, room, planes: [], big: flats, many: b.floors * w > 16, skin: b.mat === "stone" ? "stone" : b.mat === "wood" ? (["lap", "scallop", "batten", "lap"] as const)[Mi(60, 4)] : "plain", shakes: b.year < 1962, lace: kitLight(b.trim) > 0.55 ? b.trim : lerpColor(b.wall, 0xfff8e8, 0.75),
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, pale ? 0.4 : 0.3), dark: lerpColor(b.wall, 0x4a3626, 0.68), post: kitLight(b.trim) > 0.4 ? b.trim : lerpColor(b.wall, 0xf0e2c4, 0.6), stone: b.mat === "stone" ? b.wall : 0xb4a68e, iron: 0x4a5450, brick: 0xa8604a };
}
export const wlkLo = (K: WlkKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.013), wlkHi = (K: WlkKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.013));

// ---- faces -------------------------------------------------------------------------------------------
// A level rectangle of boards seen from below, which shines like a lamp after dark.
export const wlkGlow = (K: WlkKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) houseQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], HOUSE_AMBER, KIT_SHINE); };
// How far a side of a box from y up reaches down behind a wall that ends there and stands level with it or a little outside it, so that no sky shows between them.
const wlkTuck = (K: WlkKit, k: string, at: number, a: number, z: number, y: number, least = -0.035): number => {
  const s = k === "f" || k === "l" ? 1 : -1; let d = 0; if (y > 0.7 && "fblr".includes(k)) for (const q of K.planes) { const g = (at - q.at) * s; if (q.k === k && g > least && g < 0.12 && q.v < y + 0.04 && q.v > y - 0.12 && Math.min(q.z, z) - Math.max(q.a, a) > 0.3) d = Math.max(d, 0.2 + 2 * Math.max(0, g) + y - q.v); } return d;
};
// A side of a solid from y up to v that reaches down behind the wall below it: `reach` gives how far for the plane it ends up in. Returns how far it steps in, as houseInset does, and how far it reaches down.
const wlkSink = (K: WlkKit, k: string, at: number, a: number, z: number, y: number, v: number, reach: (at: number) => number): [number, number] => {
  let d = reach(at), e = houseInset(K, k, at, a, z, y - d, v); for (let i = 0; i < 5 && reach(at + e) > d + 0.001; i++) { K.planes.pop(); d = reach(at + e); e += houseInset(K, k, at + e, a, z, y - d, v); } return [e, d];
};
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function wlkBox(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = wlkLo(K, p0, y0); p1 = wlkHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const T: Record<string, number> = {}; const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInset(K, k, at, a, z, u - (T[k] = wlkTuck(K, k, at, a, z, u)), v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0 - T.f, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0 - T.l, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0 - T.r, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
export function wlkClad(K: WlkKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: WlkSkin, H: readonly WlkPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "stone" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of houseLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  kitFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 2 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : (K.many ? 1 : 0.85) * (K.big ? 2.4 : 1)), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "scallop" && !side && !K.many) { const m = sbRound(L / (0.62 * big), 2, 16), e = L / m; for (let y = y0 + 0.62; y < y1 - 0.3; y += 1.05 * big) { row(y, y + 0.05, 0.012, shade(c, 0.84)); for (let i = 0; i < m; i++) { const q = t0 + e * i, [p0, p1] = span(y + 0.05); if (q < p0 || q + e > p1 || H.some((h) => h.a < q + e + 0.1 && h.z > q - 0.1 && h.u < y + 0.1 && h.v > y - 0.34)) continue; const A = sbPt(F, q + 0.03, o + 0.013), B = sbPt(F, q + e - 0.03, o + 0.013), C = sbPt(F, q + e / 2, o + 0.013), O = sbPt(F, 0, 0), N = sbPt(F, 0, 1); K.s.tri(A[0], y, A[1], B[0], y, B[1], C[0], y - 0.26, C[1], shade(c, 0.84), [N[0] - O[0], 0, N[1] - O[1]]); } } }
    if (k === "lap" || (k === "scallop" && (side || K.many))) { const q = (K.many ? 0.7 : 0.6) * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - 0.025, y + 0.025, 0.014, shade(c, 0.8)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, y + (side ? 0.6 : 0.38), 0.014, shade(c, 0.86));
  });
}
// A convex polygon [t, y] on a face, o out from it: in a plain colour, or (`c` null) a lit pane, which is dark by day and one room in two warm after dark.
export function wlkPoly(K: WlkKit, F: SbFace, o: number, v: readonly (readonly [number, number])[], c: number | null) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), q = v.map(([x, y]) => { const [a, b] = sbPt(F, x, o); return [a, y, b] as const; }); if (c === null) K.s.aux.set(KIT_LIGHT[1] / 128 + K.cell++ + 0.03, 1 - 46 / 128, KIT_LIGHT[0]);
  for (let i = 2; i < q.length; i++) K.s.tri(...q[0], ...q[i - 1], ...q[i], c ?? 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], c === null); if (c === null) K.s.aux.set(0, 0, -1);
}
// Points of a round-headed (`rise` tall, from a to z over y), pointed or many-sided shape, to give to wlkPoly.
export const wlkHead = (a: number, z: number, y: number, rise: number, n = 5): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 + Math.cos(f) * (z - a) / 2, y + Math.sin(f) * rise]; });
export const wlkDisc = (t: number, y: number, r: number, n = 8, turn = 0.5): [number, number][] => Array.from({ length: n }, (_, i) => { const f = (i + turn) / n * Math.PI * 2; return [t + Math.sin(f) * r, y + Math.cos(f) * r]; });
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between posts, "S" a shop window over its panel, "x" a sash between shutters, "b" one over a box of flowers, "a" one under a round head,
// "v" one under a pointed head, "o" a round one, "l" a louvred or boarded opening.
export function wlkPane(K: WlkKit, F: SbFace, o: number, h: WlkPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h" || k === "S", e = big ? 0.09 : 0.12, c = big ? K.dark : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  if (k === "o") { const q = Math.min(z - a, v - u) / 2, y = (u + v) / 2; kitFine(K, () => wlkPoly(K, F, o + 0.03, wlkDisc(m, y, q + 0.1), c)); wlkPoly(K, F, o + 0.045, wlkDisc(m, y, q), null); if (!plain && !K.many) kitFine(K, () => { sbQ(F, m - q * 0.92, m + q * 0.92, o + 0.06, y - 0.03, y + 0.03, c); sbQ(F, m - 0.03, m + 0.03, o + 0.07, y - q * 0.92, y + q * 0.92, c); }); return; }
  kitFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (k === "a" || k === "v" ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); kitFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (k === "S" ? 3.2 : K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, k === "S" ? sbOldShop(K.b.shop + i) : KIT_LIGHT, k === "S" ? lerpColor(K.trim, K.hue, 0.5) : 0xffffff, K.cell++);
  if (k === "a" || k === "v") { const n = z - a > 1.2 ? 6 : 4, at = (q: number): [number, number][] => (k === "a" ? wlkHead(a - q, z + q, v, (z - a) / 2 + q, n) : [[z + q, v], [m, v + (z - a) * 0.85 + q * 1.7], [a - q, v]]); kitFine(K, () => wlkPoly(K, F, o + 0.03, at(e), c)); wlkPoly(K, F, o + 0.045, at(0), null); }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) sbQ(F, p, q, o + 0.04, u, v, K.hue);
  if (k === "b") kitFine(K, () => { const y = u - 0.12; sbQ(F, a - 0.06, z + 0.06, o + 0.24, y - 0.24, y, shade(K.hue, 0.85)); sbQ(F, a - 0.02, z + 0.02, o + 0.2, y, y + 0.17, 0x5f8f4a); const m = K.many ? 1 : 2; for (let i = 0; i < m; i++) { const p = a + (z - a) * (i + 0.5) / m; sbQ(F, p - 0.12, p + 0.12, o + 0.215, y + 0.05, y + 0.22, (i + K.b.model) % 2 ? 0xf0d060 : 0xe07a8a); } if (!K.many) sbFlat(F, a - 0.06, z + 0.06, o, o + 0.24, y, 0x5f8f4a); });
  if (plain || k === "S") return; if ((K.big || (K.many && K.b.floors > 2)) && !big) { kitFine(K, () => sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.045, (u + v) / 2 + 0.045, c)); return; } kitFine(K, () => {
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
    if (door && u < K.ky) { if (k === "g" || k === "S") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
export interface WlkSpec { k?: WlkSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// A solid with walls (one that steps in from the wall below it reaches down behind that wall, so no crack shows): its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function wlkMass(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: WlkSpec = {}) {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); const was = [p0, p1]; if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "stone" ? sbVar(FACADE.VICT_PLAIN, 2) : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: WlkPane[] = []; for (let r = 0; r < rows; r++) H.push(...wlkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  const T: Record<string, number> = {}, own = (k: string, at: number, u: number, v: number, from = at) => { const t = wlkTuck(K, k, at, u, v, y0, 0.004), [e, d] = wlkSink(K, k, at, u, v, y0, y1, (p) => (y0 < 1 ? 0 : p !== from ? Math.max(t, 0.1) : t)); T[k] = d; return e; }, e0 = parts.includes("f") ? own("f", n0, p0, p1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = all(o.fr ?? ".", p0, p1, door), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, y0 - T.f, y1, c, tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1));
    if (!o.bare) wlkClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) wlkPane(K, F, -n0, h, o.trim); if (!o.bare && k !== "plain" && k !== "stone" && tall) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + own(e ? "r" : "l", q, n0, n1, was[e]), at = e ? x - K.w : -x, low = y0 - T[e ? "r" : "l"], edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, low, y1, shade(c, 0.95), tile, 0, sbRound(len / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (!party && !o.bare) wlkClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") wlkPane(K, S, at, h, o.trim); else kitFine(K, () => wlkPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { n1 += own("b", n1, p0, p1); sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - T.b, y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (tall) kitFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : K.many ? 5 : 3.8), 1, 4), q = (p1 - p0) / m, x = Math.max(rows, Math.round((y1 - y0) / 3.4)), h = (y1 - y0) / x; for (let r = 0; r < x; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface WlkLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: WlkSkin; wins?: WlkPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number; sag?: number; glaze?: boolean; porch?: number; walls?: readonly [number, number] }
// A profile without what would pass the lot: its ends are cut where the neighbours', the pavement's or the back's limits cross it.
function wlkTrim(K: WlkKit, ax: "N" | "P", line: WlkLine): WlkLine {
  const end = line[line.length - 1], y0 = line[0][1] - 0.02, y1 = end[1] - 0.02, lo = ax === "N" ? wlkLo(K, line[0][0], y0) : houseOut(K, y0, line[0][0]), hi = ax === "N" ? wlkHi(K, end[0], y1) : Math.min(end[0], K.rear); if (lo <= line[0][0] + 0.001 && hi >= end[0] - 0.001) return line;
  return [[lo, wlkAt(line, lo)], ...line.filter((q) => q[0] > lo + 0.03 && q[0] < hi - 0.03), [hi, wlkAt(line, hi)]];
}
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave, and a wall closes the side whose eave stands above that.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one. `sag` lets the ridge hang that much between its ends, and `glaze` makes the slopes glass in white bars. A roof that comes down over a porch before the wall at `porch` has its end walls there down to its eave alone, with an inner side too. `walls` is the stretch of the line that its end walls fill, where its eaves hang out past them.
export function wlkRoof(K: WlkKit, ax: "N" | "P", line: WlkLine, l0: number, l1: number, o: WlkLid = {}) {
  const foot = Math.min(line[0][1], line[line.length - 1][1]); line = wlkTrim(K, ax, line);
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, m = line.length - 1, low = Math.min(...line.map((q) => q[1])), tall = Math.max(...line.map((q) => q[1])) - low || 1, hang = (l: number, y: number) => (o.sag ? o.sag * 4 * Math.max(0, (l - f) * (g - l)) / (g - f) ** 2 * (0.25 + 0.75 * Math.max(0, Math.min(1, (y - low) / tall))) : 0), P = (x: number, l: number, y: number): WlkPt => (ax === "N" ? [x, l, y - hang(l, y)] : [l, x, y - hang(l, y)]), yb = o.base ?? Math.min(foot, line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : wlkLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : wlkHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? wlkLo(K, x - e, y - 0.3) : wlkHi(K, x + e, y - 0.3)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && (x2 - x) * k > 0) L[i] = [x2, y + (x2 - x) * s]; }
  if (front && f < -K.room) for (const i of [0, m]) { const [x, y] = line[i], v = L[i][1]; if (v < SB_LOW && y > SB_LOW) L[i] = [x + (L[i][0] - x) * (y - SB_LOW) / (y - v), SB_LOW]; }   // (An eave over the pavement ends before it comes too low.)
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  const drop = [0, 0];   // (An eave that does not hang over the wall below reaches down behind its top, so no sky shows between them.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const t = wlkTuck(K, k, x, f, g, y), [e, d] = wlkSink(K, k, x, f, g, y, y + th, (p) => (p === x ? t : Math.max(t, 0.1))); drop[i ? 1 : 0] = d; L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th);
  const cells = o.sag ? 3 : 1, long = (x0: number, y0: number, x1: number, y1: number, h: WlkPt, col: number, tag?: number) => { for (let j = 0; j < cells; j++) { const u = f + (g - f) * j / cells, v = f + (g - f) * (j + 1) / cells; houseQuad(K, P(x0, u, y0), P(x1, u, y1), P(x1, v, y1), P(x0, v, y0), h, col, tag); } };
  const deep = (i: number) => (front ? l0 - f > 0.65 : i === 0 && line[0][0] - L[0][0] > 0.65);   // (Under a deep eave over the street the sky would show from afar without the roof's underside, so it stays.)
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, P0 = (x: number, y: number): WlkPt => (ax === "N" ? [x, 0, y] : [0, x, y]), h = P0(-dy, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; houseQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...houseEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; wlkPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); long(x0, y0 + th, x1, y1 + th, h, o.glaze ? WLK_PALE[(i + K.b.model) % 3] : col, o.glaze ? KIT_SHINE : undefined);
    houseQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    kitFine(K, () => { houseQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); if (!deep(i)) long(x0, y0, x1, y1, P0(dy, -dx), shade(c, 0.5)); }); if (deep(i)) long(x0, y0, x1, y1, P0(dy, -dx), shade(c, 0.5));
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => P(x0 + dx * u, l, y0 + dy * u + th + e), lines = o.lines ?? (o.glaze ? "seam" : m > 3 ? "none" : K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) kitFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); houseQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") kitFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : K.many ? 2 : 1.6), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; houseQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, o.glaze ? 0xf4f1e6 : shade(col, 0.8)); } }
      else { const n = sbRound(len / (K.many ? 1.5 : 1.1), 2, 5), e = 0.045 / len; for (let j = 1; j < n; j++) for (let q = 0; q < cells; q++) { const l = f + G * q / cells, l2 = f + G * (q + 1) / cells; houseQuad(K, at(j / n - e, l, 0.02), at(j / n + e, l, 0.02), at(j / n + e, l2, 0.02), at(j / n - e, l2, 0.02), h, shade(col, 0.82)); } }
    });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i]; long(x, y - drop[i ? 1 : 0], x, y + th, ax === "N" ? [k, 0, 0] : [0, k, 0], shade(edge, 0.96)); }
  if (o.end === null) return; const end = o.end ?? K.wall, [w0, w1] = o.walls ?? [o.porch ?? -99, 999], clip = (q: readonly [number, number]): [number, number] => { const x = Math.max(w0, Math.min(w1, q[0])); return x === q[0] ? [x, q[1]] : [x, wlkAt(line, x)]; };
  if (!o.walls) for (const [i, k] of [[0, -1], [m, 1]]) { const x = line[i][0] - k * 0.04, y = Math.max(line[i][1], L[i][1]); if (y - yb > 0.015 && (front || k < 0 || o.back !== false)) houseQuad(K, P(x, l0, yb - 0.1), P(x, l1, yb - 0.1), P(x, l1, y), P(x, l0, y), P(k, 0, 0), shade(end, 0.95)); }
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), reach = (p: number) => (Math.abs(p - l) < 0.004 ? 0 : 0.1 + 2 * Math.abs(p - l)), [e, d0] = wlkSink(K, k, l, line[0][0], line[m][0], yb, hi, reach), at = q < 0 ? Math.max(l + e, f + 0.01) : Math.min(l + e, g - 0.01), d = Math.max(d0, reach(at)), col = shade(end, front && q < 0 ? 1 : 0.95), lo = yb - d + (d ? 0 : hang(at, yb) - (o.sag ? 0.0009 : 0));   // (It stays inside the roof's edge. Where it steps in from the wall below, it reaches down behind that wall, so no crack shows.)
    for (let i = 0; i < m; i++) { const [x0, y0] = clip(line[i]), [x1, y1] = clip(line[i + 1]); if (x1 - x0 < 0.02) continue; if (y0 - lo > 0.01) houseTri(K, P(x0, at, lo), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - lo > 0.01) houseTri(K, P(x0, at, lo), P(x1, at, lo), P(x1, at, y1), P(0, q, 0), col); }
    if (o.porch !== undefined) for (let i = 0; i < m; i++) { const x0 = line[i][0], x1 = Math.min(line[i + 1][0], o.porch), v = line[0][1] - 0.02; if (x1 - x0 < 0.02) break; const side = (n: number, k: -1 | 1, c: number) => houseQuad(K, P(x0, n, v), P(x1, n, v), P(x1, n, wlkAt(line, x1)), P(x0, n, line[i][1]), P(0, k, 0), c); side(at, q, col); kitFine(K, () => side(at - q * 0.02, q < 0 ? 1 : -1, shade(end, 0.8))); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      wlkClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) wlkPane(K, K.F, -at, h, o.trim);
    }
  }
}
export type WlkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back.
export function wlkBar(K: WlkKit, P: WlkPt, Q: WlkPt, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: WlkPt, i: number, j: number): WlkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as WlkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as WlkPt; if (th < 0.2 && h[1] > 1.2) continue; houseQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
export function wlkPost(K: WlkKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  wlkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flrb" : "f"); kitFine(K, () => { if (th <= 0.24) wlkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, K.ends.includes("street") ? "lrb" : "lr"); if (turned) wlkBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), K.many ? "f" : "flr"); });
}
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function wlkDeck(K: WlkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: WlkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? houseLess(p0, p1, [way], 0, 1) : []) wlkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) wlkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? houseLess(p0, p1, [way], 0, 1) : []) { wlkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, a, z, 0, -f, y, c); }
  wlkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function wlkStack(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); wlkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); wlkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  kitFine(K, () => { wlkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "blr"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.many ? 1 : 2); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.13, 0.46, 0x8a4a34, 5); } });
}
// The front door, with its steps, path and a lamp beside it. The lamp stands on a post where it falls within `gap`, in which no wall stands behind it.
export function wlkDoor(K: WlkKit, wall = K.wall, gap: readonly [number, number] = [0, 0]) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, K.dark, 0.25);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: K.trim, wall: shade(wall, 0.8), hood: !K.many }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    for (let k = 1; k < E.steps; k++) wlkBox(K, K.pd - E.lane + 0.01 * k, K.pd + E.lane - 0.01 * k, -k * SE_TREAD, 0, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), shade(stone, k % 2 ? 0.95 : 1.05), "ftlr"); if (E.steps > 1) wlkBox(K, K.pd - E.lane + 0.01, K.pd + E.lane - 0.01, 0.02, K.N, SB_G - 0.05, K.sill - 0.012, shade(stone, 1.05), "flrt");   // (A landing joins the steps to a door that stands back, and a porch's deck covers it.)
    kitFine(K, () => { if (b.n0 - E.out > 0.4 || E.steps < 2) sbFlat(F, K.pd - E.lane, K.pd + E.lane, E.steps < 2 ? 0.02 - K.N : E.out + 0.01, b.n0 - 0.05, SB_G + 0.022, shade(stone, 0.9)); });
  }
  kitFine(K, () => { const t = K.q0 - 0.22, o = -K.N, y = K.sill + 1.7; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, o + 0.1, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); wlkBox(K, t - 0.12, t + 0.12, -o - 0.18, -o, y + 0.3, y + 0.38, 0x33302c, "ftu"); if (t > gap[0] - 0.1 && t < gap[1] + 0.1) wlkBox(K, t - 0.04, t + 0.04, -o - 0.08, -o, SB_G, y + 0.3, 0x33302c, "flr"); });
}

// ---- soft roofs ----------------------------------------------------------------------------------------
// The height of a profile at x.
export const wlkAt = (L: WlkLine, x: number): number => { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [p, u] = L[i - 1], [q, v] = L[i]; return q - p < 0.001 ? v : u + (v - u) * (x - p) / (q - p); } return L[0][1]; };

// ---- lace and other cut boards ------------------------------------------------------------------------------
export type WlkCut = "tooth" | "drop" | "wave";
// A cut board that hangs from the line P to Q ([p, n, y]), `deep` m in all: a plain band with `m` teeth under it, which are points, long drops with gaps between them, or shallow waves. It is seen from in front, or (`side`) from beside the end that way. All of it goes from afar but its band.
export function wlkLace(K: WlkKit, P: WlkPt, Q: WlkPt, deep: number, c = K.lace, o: { cut?: WlkCut; m?: number; side?: -1 | 1; keep?: boolean } = {}) {
  if (!o.side) { P = [P[0], houseOut(K, P[2] - deep, P[1]), P[2]]; Q = [Q[0], houseOut(K, Q[2] - deep, Q[1]), Q[2]]; const lo = wlkLo(K, -9, P[2]), hi = wlkHi(K, 999, P[2]), on = (A: WlkPt, B: WlkPt): WlkPt => { const p = Math.max(lo, Math.min(hi, A[0])), u = p === A[0] ? 0 : (p - A[0]) / (B[0] - A[0]); return [p, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u]; }; if (Math.abs(Q[0] - P[0]) < 0.05 || Math.min(P[0], Q[0]) > hi || Math.max(P[0], Q[0]) < lo) return; const p0 = P; P = on(P, Q); Q = on(Q, p0); }   // (It stops at the lot's ends.)
  const cut = o.cut ?? "tooth", h: WlkPt = o.side ? [o.side, 0, 0] : [0, -1, 0], L = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]), m = o.m ?? sbRound(L / (deep * (K.big ? 2.8 : K.many ? 2.1 : 1.6)), 2, K.many ? 8 : 10), band = deep * (cut === "wave" ? 0.55 : 0.36), at = (u: number, d: number): WlkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u - d];
  const strip = () => houseQuad(K, at(0, 0), at(1, 0), at(1, band), at(0, band), h, c); if (o.keep) strip(); else kitFine(K, strip);
  kitFine(K, () => { for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, e = (cut === "drop" ? 0.3 : 0.5) / m; houseTri(K, at(u - e, band), at(u + e, band), at(u, cut === "drop" && i % 2 ? (band + deep) / 2 : deep), h, c); } });
}

// ---- small things ----------------------------------------------------------------------------------------
// A box or bed of flowers from p0 to p1, its foot at y, its leaves `h` over it.
export function wlkFlowers(K: WlkKit, p0: number, p1: number, n0: number, n1: number, y: number, c = K.hue, h = 0.42) { if (p1 - p0 < 0.2) return; kitFine(K, () => { wlkBox(K, p0, p1, n0, n1, y, y + 0.26, shade(c, 0.8), "flr"); wlkBox(K, p0 + 0.0573, p1 - 0.0573, n0 + 0.0531, n1 - 0.0337, y + 0.26, y + 0.26 + h, 0x6a9a50, "flrt", 0x7dac5c); sbWall(K.F, Math.max(0.02, p0 + 0.0573), 0.0337 - n1, Math.min(K.w - 0.02, p1 - 0.0573), 0.0337 - n1, 0, -1, y, y + 0.26 + h, 0x648f4b); const m = sbRound((p1 - p0) / 0.6, 1, 7); for (let i = 0; i < m; i++) { const q = p0 + (p1 - p0) * (i + 0.5) / m, v = y + 0.36 + h * 0.6 * (i % 3) / 2; sbQ(K.F, q - 0.1037, q + 0.1037, -n0 - 0.0263, v, v + 0.17, [0xf0d060, 0xe07a8a, 0xf6efe2][(i + K.b.model) % 3]); } }); }
// A runnel of the creek across the front garden, with a little arched bridge over it to the door: its rails stand clear of the way.
export function wlkBridge(K: WlkKit, c = K.lace) {
  if (K.room < 1.05) return; const n0 = -K.room + 0.12, n1 = -Math.max(0.12, K.E?.out ?? 0) - 0.12; if (n1 - n0 < 0.8) return; const u = n0 + (n1 - n0) * 0.24, v = n0 + (n1 - n0) * 0.76, e = K.lane + 0.24, y = SB_G;
  for (const [a, z] of houseLess(0.06, K.w - 0.06, [{ a: K.pd - K.lane - 0.04, z: K.pd + K.lane + 0.04, u: 0, v: 9, k: "" }], 0, 1)) kitFine(K, () => { sbFlat(K.F, a, z, -v, -u, y + 0.03, 0x5f9fa8); sbFlat(K.F, a, z, -v - 0.16, -v, y + 0.062, K.stone); sbFlat(K.F, a, z, -u, -u + 0.16, y + 0.062, K.stone); });
  for (const k of [-1, 1]) { const p = K.pd + k * e, m = (n0 + n1) / 2, rail: WlkPt[] = [[p, n0, y + 0.55], [p, n0 + (n1 - n0) * 0.3, y + 0.95], [p, m + (n1 - n0) * 0.2, y + 0.95], [p, n1, y + 0.55]]; if (p < 0.12 || p > K.w - 0.12) continue; for (let i = 1; i < 4; i++) wlkBar(K, rail[i - 1], rail[i], 0.085, c); kitFine(K, () => { for (const q of rail) wlkBox(K, p - 0.05, p + 0.05, q[1] - 0.05, q[1] + 0.05, y - 0.03, q[2] + 0.06, c, "fblr"); }); }
}
// The windows of a wide house's front, by the letters of `fr` (src/kit/willow.ts, wlkPanes): where they leave more than five metres of wall bare, the fewest windows of the same kinds that do not, as even as can be. An `fr` that starts with "!" is kept as it is, for a front that something stands before.
function wlhFront(K: WlkKit, fr: string, p0: number, p1: number, y0: number, y1: number, door: boolean): string {
  const kinds = fr.replace(/\./g, "") || (y1 - y0 < 1.95 && K.b.year > 1880 ? "h" : ""), bare = (f: string) => { const H = wlkPanes(K, f, p0, p1, y0, y1, door).map((h) => [h.a, h.z]); if (door) H.push([K.pd - 0.6, K.pd + 0.6]); let at = p0, most = 0; for (const [q, r] of [...H.sort((g, h) => g[0] - h[0]), [p1, p1]]) { most = Math.max(most, q - at); at = Math.max(at, r); } return most; };
  if (fr[0] === "!") return fr.slice(1); if (K.big || !kinds || p1 - p0 < 7 || bare(fr) < 5.1) return fr;
  let best = fr, low = Infinity; for (let m = 3; m < 7; m++) for (let i = 1; i < 1 << m; i++) { let f = "", n = 0, odd = 0; for (let j = 0; j < m; j++) { f += i >> j & 1 ? kinds[n++ % kinds.length] : "."; if ((i >> j & 1) !== (i >> (m - 1 - j) & 1)) odd++; } const cost = n + odd * 0.2 + m * 0.02; if (cost < low && bare(f) < 5.1) { best = f; low = cost; } }
  return best;
}
// A mass (src/kit/willow.ts, wlkMass) whose front has no wide bare stretch.
export const wlhMass: typeof wlkMass = (K, p0, p1, n0, n1, y0, y1, c, o = {}) => wlkMass(K, p0, p1, n0, n1, y0, y1, c, o.fr && (o.fr[0] === "!" || (o.parts ?? "f").includes("f") && y1 - y0 > 1.15) ? { ...o, fr: wlhFront(K, o.fr, Math.max(0, p0), Math.min(K.w, p1), y0, y0 + (y1 - y0) / (o.rows ?? 1), Math.abs(houseOut(K, y0, n0) - K.N) < 0.13 && y0 < 1) } : o);
// What every house starts from: its kit, which of the type's `n` models it is, places along its front as parts of its width, and where its walls stop.
export function wlhSet(b: Building, s: Batch, rnd: Rand, n: number) { const K = wlkStart(b, s, rnd), { a, W } = K, f = b.floors; return { ...K, K, kind: K.Mi(0, n), x: (t: number) => a + W * t, m: a + W / 2, f, near: K.q0 - 0.2, top: f > 1 ? houseY(K, f) : K.ky + 0.98, front: Math.max(K.po, -K.room) }; }
// What lies before the house: the creek under a footbridge, or beds of flowers either side of the way in, clear of a round `room` that stands forward.
export function wlhYard(K: WlkKit, bridge = 0.4, room: readonly [number, number] = [0, 0]) { if (K.M(6) < bridge) wlkBridge(K); else if (K.room > 0.9) for (const [p0, p1] of houseLess(K.a + 0.1, K.z - 0.1, [{ a: K.pd - K.lane - 0.53, z: K.pd + K.lane + 0.53, u: 0, v: 9, k: "" }, { a: room[0], z: room[1], u: 0, v: 9, k: "" }], 0, 1)) wlkFlowers(K, p0, Math.min(p1, p0 + 3.4), -K.room + 0.0375, -K.room + 0.29, SB_G); }

// ---- eight-sided houses --------------------------------------------------------------------------------------
export type WlhRing = readonly (readonly [p: number, n: number])[];
// The eight corners of R with its own corners cut off by `c`, from the front's lower end round by its upper end.
export function wlhRing([p0, p1, n0, n1]: WlkQuadR, c: number): WlhRing { return [[p0 + c, n0], [p1 - c, n0], [p1, n0 + c], [p1, n1 - c], [p1 - c, n1], [p0 + c, n1], [p0, n1 - c], [p0, n0 + c]]; }
// What stands between the ring A at y0 and the ring B at y1: walls, which take a window by `fr` on each side but the back, or the slopes of a roof. Sides that lie on a neighbour's wall have no window, nor have those that `bare` names.
export function wlhEight(K: WlkKit, A: WlhRing, y0: number, B: WlhRing, y1: number, c: number, o: { fr?: string; door?: boolean; under?: number; glow?: boolean; seams?: boolean; bare?: (side: number) => boolean } = {}) {
  houseTop(K, y1); for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8; let [P, Q, R, S] = [A[i], A[j], B[j], B[i]]; const u = i % 4 ? 0 : 1; if (i % 2 === 0 && Math.abs(P[u] - S[u]) < 0.02) { const e = houseInset(K, "frbl"[i / 2], P[u], Math.min(P[1 - u], Q[1 - u]), Math.max(P[1 - u], Q[1 - u]), y0, y1), v = P[u] + e, m = (q: readonly [number, number]): readonly [number, number] => (u ? [q[0], v] : [v, q[1]]); [P, Q, R, S] = [m(P), m(Q), m(R), m(S)]; }   // (An upright side keeps out of the planes other walls lie in.)
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), d = [(Q[1] - P[1]) / L, -(Q[0] - P[0]) / L], run = (P[0] - S[0]) * d[0] + (P[1] - S[1]) * d[1], h: WlkPt = [d[0], d[1], run / Math.max(0.01, y1 - y0)], col = shade(c, [1.04, 0.97, 0.94, 0.9, 0.9, 0.9, 0.96, 1][i]); if (L < 0.05) continue;
    const V = (q: readonly [number, number], y: number): WlkPt => [q[0], q[1], y]; if (Math.hypot(R[0] - S[0], R[1] - S[1]) > 0.002) houseQuad(K, V(P, y0), V(Q, y0), V(R, y1), V(S, y1), h, col); else houseTri(K, V(P, y0), V(Q, y0), V(R, y1), h, col); if (o.under !== undefined) houseQuad(K, V(P, y0), V(Q, y0), V([Q[0] * 0.4 + R[0] * 0.6, Q[1] * 0.4 + R[1] * 0.6], y0), V([P[0] * 0.4 + S[0] * 0.6, P[1] * 0.4 + S[1] * 0.6], y0), [0, 0, -1], o.glow ? HOUSE_AMBER : o.under, o.glow ? KIT_SHINE : undefined);
    if (o.seams && i !== 4) kitFine(K, () => { const l = Math.hypot(1, h[2]), e = 0.02, W = (q: readonly [number, number], r: readonly [number, number], u: number): WlkPt => [q[0] + (r[0] - q[0]) * u + d[0] * e / l, q[1] + (r[1] - q[1]) * u + d[1] * e / l, y0 + (y1 - y0) * u + h[2] * e / l]; for (const u of [0.34, 0.67]) houseQuad(K, W(P, S, u), W(Q, R, u), W(Q, R, u + 0.03), W(P, S, u + 0.03), h, shade(col, 0.8)); });
    if (o.bare?.(i)) continue; if (o.fr && i === 4) kitFine(K, () => wlkPane(K, { ...K.F, n: K.F.n + P[1], on: 1 }, 0, { a: (P[0] + Q[0]) / 2 - 0.45, z: (P[0] + Q[0]) / 2 + 0.45, u: y0 + 0.95, v: Math.min(y1 - 0.5, y0 + 2.5), k: "w" }, K.trim, true)); if (!o.fr || (i > 2 && i < 6)) continue; const side = i === 2 ? 1 : i === 6 ? 0 : -1; if (side >= 0 && K.ends[side as 0 | 1] === "party") continue; const G: SbFace = { ...K.F, a: K.F.a + K.F.da * P[0], n: K.F.n + P[1], da: K.F.da * (Q[0] - P[0]) / L, dn: (Q[1] - P[1]) / L, oa: K.F.da * d[0], on: d[1], L }; if (L < 0.8) continue;
    if (i === 0) { for (const w of wlkPanes(K, o.fr, P[0], Q[0], y0, y1, !!o.door)) wlkPane(K, { ...K.F }, -P[1], w); continue; } const k = o.fr.replace(/\./g, "")[0], e = Math.min(k === "p" ? 0.8 : 0.48, L * 0.32); if (k) wlkPane(K, G, 0, { a: L / 2 - e, z: L / 2 + e, u: y0 + (k === "s" ? 1.3 : 0.9), v: Math.min(y1 - 0.42, y0 + 2.6), k: k === "p" ? "w" : k }, K.trim, side >= 0);
  }
}
export type WllP = readonly [p: number, n: number, y: number];
export interface WllKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; n1: number;   // (n1: where the back wall stands)
  a: number; b: number; m: number;         // the ends of the walls and the middle, along p
  M: (k: number) => number; seed: number; v: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  wall: number; roof: number; hue: number; alt: number; trim: number; lace: number; door: number; stone: number; wood: number; soft: number; under: number;   // (hue: the second paint. soft: the same paled, for walls. under: the boards beneath a roof. alt: that of gables. wood: bare boards)
}
export const WLL_LEAF = [0x5f8f4a, 0x78a85a], WLL_BLOOMS = [0xf0d060, 0xe07a8a, 0xf6efe2, 0xb088d0];

// ---- faces ---------------------------------------------------------------------------------------------
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function wllBox(K: WllKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = shade(c, 1.05)) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const wllSlim = (K: WllKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top?: number) => { wllBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => wllBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
// A convex polygon [t, y] on a face, o out from it: in a plain colour, or (`c` null) a lit pane, which is dark by day and a warm room after dark.
export function wllPoly(K: WllKit, F: SbFace, o: number, v: readonly (readonly [number, number])[], c: number | null) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), q = v.map(([x, y]) => { const [a, b] = sbPt(F, x, o); return [a, y, b] as const; }); if (c === null) K.s.aux.set(KIT_LIGHT[1] / 128 + K.cell++ + 0.03, 1 - 46 / 128, KIT_LIGHT[0]);
  for (let i = 2; i < q.length; i++) K.s.tri(...q[0], ...q[i - 1], ...q[i], c ?? 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], c === null); if (c === null) K.s.aux.set(0, 0, -1);
}

// ---- windows and doors ---------------------------------------------------------------------------------
// A window on a face about t, its foot at u, `w` by `h` m. Its pane stays from afar. "w" is a sash, "s" one with a single bar, "x" one between shutters, "b" one over a box of flowers, "a" one under a round head, "v" one under a pointed head, "o" a round one,
// "k" a lozenge, "c" a casement in small lights and "g" a wall of glass between posts.
export function wllPane(K: WllKit, F: SbFace, t: number, u: number, w: number, h: number, k = "w", trim = K.trim) {
  const a = t - w / 2, z = t + w / 2, v = u + h, e = 0.11; if (w < 0.25 || h < 0.25) return;
  if (k === "o" || k === "k") { const r = Math.min(w, h) / 2, y = u + h / 2, n = k === "o" ? 8 : 4, f = k === "o" ? 0.5 : 0; kitFine(K, () => wllPoly(K, F, 0.03, wlkDisc(t, y, r + 0.12, n, f), trim)); wllPoly(K, F, 0.045, wlkDisc(t, y, r, n, f), null); if (r > 0.3) kitFine(K, () => { sbQ(F, t - r * 0.9, t + r * 0.9, 0.06, y - 0.03, y + 0.03, trim); sbQ(F, t - 0.03, t + 0.03, 0.072, y - r * 0.9, y + r * 0.9, trim); }); return; }
  if (k === "a" || k === "v") { const r = Math.min(k === "a" ? w / 2 : w * 0.8, h * 0.6), at = (q: number): [number, number][] => [[a - q, u - q * 0.6], [z + q, u - q * 0.6], ...(k === "a" ? wlkHead(a - q, z + q, v - r, r + q, 3) : [[z + q, v - r], [t, v + q * 1.8], [a - q, v - r]] as [number, number][])]; kitFine(K, () => wllPoly(K, F, 0.03, at(e), trim)); wllPoly(K, F, 0.045, at(0), null); kitFine(K, () => { sbQ(F, t - 0.03, t + 0.03, 0.072, u, v - 0.1, trim); sbQ(F, a, z, 0.06, v - r - 0.03, v - r + 0.03, trim); }); return; }
  kitFine(K, () => sbQ(F, a - e, z + e, 0.03, u - e * 0.7, v + e * 1.2, trim)); const n = Math.max(1, Math.round(w / 3)); for (let i = 0; i < n; i++) sbPic(F, a + w * i / n, a + w * (i + 1) / n, 0.045, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  kitFine(K, () => {
    if (k === "x") for (const [p, q] of [[a - 0.52, a - 0.13], [z + 0.13, z + 0.52]]) sbQ(F, p, q, 0.042, u, v, K.hue);
    if (k === "b") { const y = u - 0.1; sbQ(F, a - 0.08, z + 0.08, 0.2, y - 0.24, y, shade(K.hue, 0.88)); sbFlat(F, a - 0.08, z + 0.08, 0, 0.2, y, WLL_LEAF[0]); sbQ(F, a, z, 0.15, y, y + 0.2, WLL_LEAF[1]); for (const q of [0.25, 0.72]) sbQ(F, a + w * q - 0.1, a + w * q + 0.1, 0.17, y + 0.06, y + 0.24, WLL_BLOOMS[(K.seed + (q > 0.5 ? 1 : 0)) % 4]); }
    const m = k === "g" ? Math.max(1, Math.round(w / 1.05)) : k === "c" ? Math.max(2, Math.round(w / 0.6)) : w > 0.75 && k !== "s" ? 2 : 1; for (let i = 1; i < m; i++) sbQ(F, a + w * i / m - 0.035, a + w * i / m + 0.035, 0.072, u, v, trim); const y = k === "g" ? v - Math.min(0.6, h * 0.28) : u + h * (k === "c" ? 0.62 : 0.5); sbQ(F, a, z, 0.06, y - 0.03, y + 0.03, trim);
  });
}
export const wllWin = (K: WllKit, side: number, pos: number, t: number, u: number, w: number, h: number, k = "w", trim = K.trim) => wllPane(K, hillSide(K, side, pos), t, u, w, h, k, trim);

// ---- walls and roofs -------------------------------------------------------------------------------------
// The triangles of a polygon without holes, cut off one corner at a time.
export function wllEars(v: readonly (readonly [number, number])[]) {
  type Q = readonly [number, number]; const L = [...v], out: [Q, Q, Q][] = [], turn = (a: Q, b: Q, c: Q) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), s = Math.sign(v.reduce((t, q, i) => { const r = v[(i + 1) % v.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0));
  while (L.length > 2) {
    const n = L.length, i = L.findIndex((b, j) => { const a = L[(j + n - 1) % n], c = L[(j + 1) % n], t = turn(a, b, c) * s; return Math.abs(t) < 1e-4 || t > 0 && !L.some((q) => q !== a && q !== b && q !== c && turn(a, b, q) * s > 1e-6 && turn(b, c, q) * s > 1e-6 && turn(c, a, q) * s > 1e-6); }); if (i < 0) break;
    const T: [Q, Q, Q] = [L[(i + n - 1) % n], L[i], L[(i + 1) % n]]; if (Math.abs(turn(...T)) >= 1e-4) out.push(T); L.splice(i, 1);
  }
  return out;
}

// ---- lace, posts and porches ------------------------------------------------------------------------------
export const wllPost = (K: WllKit, p: number, n: number, y0: number, y1: number, th = 0.16, c = K.lace, back = true) => wllSlim(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "f", back ? "lrb" : "lr");
// A slanting board between two points on a plane that looks to the front, `t` m wide.
export function wllBrace(K: WllKit, p0: number, y0: number, p1: number, y1: number, n: number, t: number, c: number) { const l = Math.hypot(p1 - p0, y1 - y0), a = (p1 - p0) / l * t / 2, b = (y1 - y0) / l * t / 2; houseQuad(K, [p0 + b, n, y0 - a], [p1 + b, n, y1 - a], [p1 - b, n, y1 + a], [p0 - b, n, y0 + a], [0, -1, 0], c); }

// ---- round things, chimneys and what a house stands on ------------------------------------------------------
// The face of its i-th side, whose t is 0 in the side's middle.
export function wllFacet(K: WllKit, p: number, n: number, r: number, N: number, i: number): SbFace { const a = i / N * Math.PI * 2, F = K.F, u: WllP = [Math.sin(a), -Math.cos(a), 0]; return { ...F, a: F.a + F.da * (p + u[0] * r), n: F.n + n + u[1] * r, da: F.da * Math.cos(a), dn: Math.sin(a), oa: F.da * u[0], on: u[1] }; }
