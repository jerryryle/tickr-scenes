// What the silver style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/silver/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, SB_OVER, SB_SASH, SB_STEEL, sbArch, sbFace, sbFlat, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { ENTRY, entryOf } from "../streetdoors.ts";
import { hillLit, hillPt, hillSide } from "./hill.ts";
import { houseEnd, houseInset, houseLess, houseOut, houseQuad, houseTop, houseTri } from "./house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { shopPanes } from "./shop.ts";

export type SvhSkin = "batten" | "lap" | "iron" | "shingle" | "log" | "brick" | "plain";
export type SvhPt = readonly [p: number, n: number, y: number];
export type SvhLine = readonly (readonly [x: number, y: number])[];
export interface SvhPane { a: number; z: number; u: number; v: number; k: string }
interface SvhPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface SvhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;              // where the house's body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the door's wall, and whether that stands back behind a porch
  G: number; po: number;                        // the plane a wing before the door's wall takes, and a porch's outer edge
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number;           // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  planes: SvhPlane[]; big: boolean; many: boolean; skin: SvhSkin; shakes: boolean;
  wall: number; trim: number; hue: number; roof: number; alt: number; dark: number; post: number; stone: number; iron: number; rust: number;
}
export function svhStart(b: Building, s: Batch, rnd: Rand, wrap = false): SvhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess, room = Math.max(0, b.n0 - 0.12), flats = /homes$|bunk/.test(b.type);
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => { const q = ends[e] === "party" ? 0 : ends[e] === "gap" ? 0.34 : wrap && w > 10.5 ? 1.55 : 0.3; return Math.max(0, Math.min(q, (e ? w - q1 : q0) - 0.12)); };
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), pale = kitLight(b.wall) > 0.55, N = open ? E!.n - b.n0 : 0, metal = b.mat === "metal";
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.3, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N, open, G: open ? 0 : -Math.min(1.1, Math.max(0, room - 0.35)), po: open ? -Math.min(0.4, room) : -Math.min(1.9, room), pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: ky + 0.24, fh: 2.85, ends, left, room, planes: [], big: flats, many: b.floors * w > 24, skin: metal ? "iron" : b.mat === "brick" ? "brick" : (["batten", "lap", "batten"] as const)[Mi(60, 3)], shakes: b.year < 1892,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, pale ? 0.42 : 0.3), dark: lerpColor(b.wall, 0x4a3626, 0.72), post: kitLight(b.trim) > 0.4 ? b.trim : lerpColor(b.wall, 0xf0e2c4, 0.6), stone: lerpColor(0xb09a78, b.wall, 0.15), iron: 0xa9aeaa, rust: 0xa05634 };
}
export const svhLo = (K: SvhKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : 0.013), svhHi = (K: SvhKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : -0.013));
// What stands against a neighbour is a little narrower than the wall under it, so its end reaches this far down behind that wall and closes the wall's open top.
const SVH_LAP = 0.1, svhLap = (K: SvhKit, p: number) => ((p < 0.07 && K.ends[0] !== "street") || (p > K.w - 0.07 && K.ends[1] !== "street") ? SVH_LAP : 0);
// The same for a wall that houseInset has moved in by e: how much lower its foot goes.
const svhFoot = (e: number, y0: number) => (y0 > 2 ? Math.abs(e) * 1.6 : 0);
// How far a face in the plane `at` that starts at y may go down by `lap`: only to the top of a wall that ends in that same plane. What it takes is kept from the walls drawn later.
function svhDown(K: SvhKit, k: string, at: number, a: number, z: number, y: number, lap: number): number {
  if (lap <= 0) return 0; let l = lap; for (const q of K.planes) if (q.k === k && Math.abs(q.at - at) < 0.003 && q.u < y - 0.01 && q.v > y - lap && q.v < y + 0.01 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004) l = Math.min(l, Math.max(0, y - q.v));
  if (l > 0.005) K.planes.push({ k, at, a, z, u: y - l, v: y }); return l;
}

// ---- faces -------------------------------------------------------------------------------------------
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function svhBox(K: SvhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = svhLo(K, p0, y0); p1 = svhHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0 - (y0 > 2 ? svhDown(K, "l", p0, n0, n1, y0, svhLap(K, p0)) : 0), y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0 - (y0 > 2 ? svhDown(K, "r", p1, n0, n1, y0, svhLap(K, p1)) : 0), y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// The boards, sheets or shingles of a wall over t0..t1, whose foot is y0 and whose top at t is `top(t)`, clear of the holes. `span` is the stretch at a height. All of it goes from afar.
function svhClad(K: SvhKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: SvhSkin, H: readonly SvhPane[], top: (t: number) => number = () => y1, span: (y: number) => [number, number] = () => [t0, t1]) {
  if (k === "plain" || k === "brick" || t1 - t0 < 0.5) return; const side = F !== K.F, up = (t: number, h: number, e: number, col: number) => {
    let y = y0; const v1 = Math.min(top(t - h), top(t + h)) - 0.04; for (const q of H.filter((g) => g.a < t + h + 0.02 && g.z > t - h - 0.02).sort((p, g) => p.u - g.u)) { if (Math.min(q.u, v1) - y > 0.12) sbQ(F, t - h, t + h, o + e, y, Math.min(v1, q.u), col); y = Math.max(y, q.v); } if (v1 - y > 0.12) sbQ(F, t - h, t + h, o + e, y, v1, col); };
  const row = (u: number, v: number, e: number, col: number) => { const [a, z] = span(v); for (const [p, q] of houseLess(Math.max(t0, a), Math.min(t1, z), H, u, v)) sbQ(F, p, q, o + e, u, v, col); };
  kitFine(K, () => {
    const L = t1 - t0, big = K.big ? 3 : K.many ? 1.5 : 1, far = side && K.big ? 1.8 : 1;
    if (k === "batten") { const n = sbRound(L / (side ? 3 * far : 0.78 * big), 1, 22); for (let i = 1; i < n; i++) up(t0 + L * i / n, 0.035, 0.022, shade(c, 0.76)); }
    if (k === "iron") { const n = sbRound(L / (side ? 3.2 * far : 1.05 * big), 1, 16); for (let i = 0; i < n; i++) up(t0 + L * (i + 0.5) / n, L / n * 0.17, 0.014, shade(c, 0.9)); if (!K.big) for (let y = y0 + 1.9; y < y1 - 0.6; y += 1.9) row(y - 0.025, y + 0.025, 0.021, shade(c, 0.7)); }
    if (k === "lap" || k === "log") { const q = (k === "log" ? 0.42 : 0.5) * (side ? 2.6 : 1) * big; for (let y = y0 + q; y < y1 - 0.1; y += q) row(y - (k === "log" ? 0.045 : 0.025), y + (k === "log" ? 0.045 : 0.025), 0.014, shade(c, k === "log" ? 0.64 : 0.78)); }
    if (k === "shingle") for (let y = y0 + 0.1; y < y1 - 0.12; y += side ? 1.6 : 0.8 * Math.min(big, 1.3)) row(y, y + (side ? 0.6 : 0.38), 0.014, shade(c, 0.86));
  });
}
// A window: a pane, which stays from afar, on a flat casing, with its sill and its bars. "g" is a wall of glass between timbers, "x" a sash between shutters, "a" one under a round head, "l" a louvred or boarded opening.
export function svhPane(K: SvhKit, F: SbFace, o: number, h: SvhPane, trim = K.trim, plain = false, lips = true) {
  const { a, z, u, v, k } = h, big = k === "g" || k === "h", e = big ? 0.09 : 0.12, c = big ? K.dark : trim, m = (a + z) / 2; if (z - a < 0.25 || v - u < 0.25) return;
  kitFine(K, () => sbQ(F, a - e, z + e, o + 0.03, u - e * 0.7, v + (k === "a" ? 0 : e * 1.2), c));
  if (k === "l") { sbQ(F, a, z, o + 0.045, u, v, K.hue); kitFine(K, () => { for (let y = u + 0.25; y < v - 0.1; y += 0.32) sbQ(F, a + 0.05, z - 0.05, o + 0.058, y, y + 0.07, shade(K.hue, 0.7)); }); return; }
  const rooms = big ? sbRound((z - a) / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + (z - a) * i / rooms, a + (z - a) * (i + 1) / rooms, o + 0.045, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  if (k === "a") { const r = (z - a) / 2, on = (s: number, q: number, i: number): [number, number] => { const f = Math.PI * i / 4; return [m - Math.cos(f) * (r + q), v + Math.sin(f) * (r + q) * s]; }; for (const [q, out, col] of [[e, 0.03, c], [0, 0.045, 0x33404a]] as const) for (let i = 0; i < 4; i++) { const A = on(1, q, i), B = on(1, q, i + 1), P = [m, v] as const, w = (t: readonly [number, number]) => sbPt(F, t[0], o + out), [x0, z0] = w(P), [x1, z1] = w(A), [x2, z2] = w(B), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); K.s.tri(x0, v, z0, x1, A[1], z1, x2, B[1], z2, col, [H[0] - O[0], 0, H[1] - O[1]]); } }
  if (k === "x") for (const [p, q] of [[a - 0.14 - 0.42, a - 0.14], [z + 0.14, z + 0.14 + 0.42]]) sbQ(F, p, q, o + 0.04, u, v, K.hue);
  if (plain) return; if (K.big && !big) { kitFine(K, () => sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.045, (u + v) / 2 + 0.045, c)); return; } kitFine(K, () => {
    const lip = (p: number, q: number, y0: number, y1: number, out: number, parts: string) => { sbQ(F, p, q, o + out, y0, y1, c); if (!K.many) sbFlat(F, p, q, o + 0.03, o + out, parts === "t" ? y1 : y0, shade(c, parts === "t" ? 1.05 : 0.7), parts === "t" ? 1 : -1); };
    const low = Math.abs(u - 0.04 - K.sill) < 0.03 || Math.abs(u - 0.07 - SB_G) < 0.03 ? 0.04 : 0; if (big && F === K.F && lips) lip(a - e - 0.04, z + e + 0.04, v + 0.06, v + 0.18, 0.12, "u"); if (lips) lip(a - e - 0.03, z + e + 0.03, u - 0.14 - low, u - 0.04 - low, 0.12, "t");
    if (big) { const n = sbRound((z - a) / (K.big ? 2.2 : 1.25), 1, 14); for (let i = 1; i < n; i++) sbQ(F, a + (z - a) * i / n - 0.055, a + (z - a) * i / n + 0.055, o + 0.075, u, v, c); if (v - u > 1.9) sbQ(F, a, z, o + 0.065, v - 0.72, v - 0.62, c); }
    else { sbQ(F, a, z, o + 0.06, (u + v) / 2 - 0.035, (u + v) / 2 + 0.035, c); if (z - a > (K.many ? 1.1 : 0.7)) sbQ(F, m - (z - a > 1.4 ? 0.09 : 0.025), m + (z - a > 1.4 ? 0.09 : 0.025), o + 0.07, u, v, c); }
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a pair, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, and svhPane's "x", "a" and "l". On the door's wall they leave the entrance clear.
function svhPanes(K: SvhKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): SvhPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: SvhPane[] = [], keep: SvhPane = { a: K.q0 - 0.24, z: K.q1 + 0.24, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.33), u = y0 + 0.92, v = y1 - Math.max(0.42, Math.min(0.75, H * 0.2));
    if (k === "t" || k === "a") { u = y0 + 0.55; if (k === "a") v -= e * 0.8; } else if (k === "p") { e = Math.min(1, W * 0.4); v = Math.min(v, u + 1.8); } else if (k === "w") v = Math.min(v, u + 1.75); else if (k === "s") { e = Math.min(0.42, W * 0.3); u = Math.max(u, v - 0.9); } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.24; v = y1 - 0.24; } else if (k === "x") { e = Math.min(0.45, (W - 1.25) / 2); v = Math.min(v, u + 1.8); } else if (k === "l") { e = Math.min(1.1, W * 0.4); u = y0 + 0.2; v = y1 - 0.5; }
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.7) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.58 : 0.14); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.05 || c + r > t1 - 0.05 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.18 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
interface SvhSpec { k?: SvhSkin; fr?: string; sd?: string; parts?: string; top?: number; trim?: number; bare?: boolean; rows?: number }
// A solid with walls: its front's windows by `fr`, those of an end on a street by `sd`, and small ones on an end over a gap and on its back.
export function svhMass(K: SvhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: SvhSpec = {}) {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.05); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.05); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", tall = y1 - y0 > 2, tile = k === "brick" ? FACADE.VICT_PLAIN : -1, F = K.F, rows = o.rows ?? 1;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: SvhPane[] = []; for (let r = 0; r < rows; r++) H.push(...svhPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  const e0 = parts.includes("f") ? houseInset(K, "f", n0, p0, p1, y0, y1) : 0; n0 += e0;
  if (parts.includes("f")) {
    const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, H = all(o.fr ?? ".", p0, p1, door), holes = door ? [...H, { a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }] : H; sbQ(F, p0, p1, -n0, y0 - svhDown(K, "f", n0, p0, p1, y0, svhFoot(e0, y0)), y1, c, tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1));
    if (!o.bare) svhClad(K, F, p0, p1, y0, y1, -n0, c, k, holes); for (const h of H) svhPane(K, F, -n0, h, o.trim); if (!o.bare && (k === "batten" || k === "lap" || k === "shingle") && tall) kitFine(K, () => { for (const [t0, t1] of [[p0 + 0.01, p0 + 0.15], [p1 - 0.15, p1 - 0.01]]) if (!holes.some((h) => h.a - 0.2 < t1 && h.z + 0.2 > t0)) sbQ(F, t0, t1, -n0 + 0.036, y0, y1, o.trim ?? K.trim); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge ? "." : fl === "street" ? o.sd ?? (tall ? "w".repeat(sbRound(len / 2.7, 1, 6)).split("").join(".") : ".") : !party && tall && len > 4 && !K.big ? ".w.w." : !party && tall && len > 4 ? "..w.." : ".", H = x === q ? all(fr, n0, n1, false) : [];
    sbWall(S, n0, at, n1, at, 0, 1, y0 - svhDown(K, e ? "r" : "l", x, n0, n1, y0, (y0 > 2 && n0 < 0 ? 2 * svhLap(K, q) : 0) + svhFoot(x - q, y0)), y1, shade(c, 0.95), tile, 0, sbRound(len / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (!party && !o.bare) svhClad(K, S, n0, n1, y0, y1, at, shade(c, 0.95), k, H); for (const h of H) if (fl === "street") svhPane(K, S, at, h, o.trim); else kitFine(K, () => svhPane(K, S, at, h, o.trim, true));
  }
  if (parts.includes("b")) { const e1 = houseInset(K, "b", n1, p0, p1, y0, y1); n1 += e1; sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - svhDown(K, "b", n1, p0, p1, y0, svhFoot(e1, y0)), y1, shade(c, 0.93), tile, 0, sbRound((p1 - p0) / 3.4, 1), 0, sbRound((y1 - y0) / 3.4, 1)); if (tall) kitFine(K, () => { const B = { ...F, n: F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows; for (let r = 0; r < rows; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = y0 + h * r + 0.95, v = y0 + h * (r + 1) - 0.6; sbQ(B, t - 0.55, t + 0.55, 0.014, u - 0.1, v + 0.12, o.trim ?? K.trim); sbPic(B, t - 0.44, t + 0.44, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- roofs -------------------------------------------------------------------------------------------
export interface SvhLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: SvhSkin; wins?: SvhPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; patch?: number; trim?: number; base?: number; nip?: 0 | 1 }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`).
// Its end walls reach down to `base`, or to its lower eave.
// `nip` is the eave, at the line's start or its end, that narrows to nothing at l1: that of a wing's roof which svhValley joins, so that it does not come out under the other roof's back eave.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open), with windows `wins` in the front one.
export function svhRoof(K: SvhKit, ax: "N" | "P", line: SvhLine, l0: number, l1: number, o: SvhLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, P = (x: number, l: number, y: number): SvhPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.5)) : svhLo(K, l0 - (o.fo ?? 0.35), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : svhHi(K, l1 + (o.bo ?? 0.35), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.4, -1], [m, m - 1, o.e1 ?? 0.4, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? svhLo(K, x - e, y - 0.3) : svhHi(K, x + e, y - 0.3)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && (x2 - x) * k > 0) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th); const steep = 1 + Math.min(2.5, Math.max(...line.slice(1).map((q, i) => (Math.abs(q[0] - line[i][0]) < 0.02 ? 0 : Math.abs((q[1] - line[i][1]) / (q[0] - line[i][0])))))), lap = (k: string, q: number, p: number) => svhDown(K, k, p, L[0][0], L[m][0], eave, steep * Math.max(front ? 0 : svhLap(K, p), q > 0.004 ? q * 1.8 : 0)), [lf, lg] = [lap(front ? "f" : "l", f - l0, f), lap(front ? "b" : "r", l1 - g, g)];   // (A fascia that lies inside its end wall reaches down behind it.)
  const Z = L.map((q, i) => (o.nip !== undefined && i === (o.nip ? m : 0) ? [line[i][0], line[i][1]] : q));   // the outline at l1
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], [u0, v0] = Z[i], [u1, v1] = Z[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; houseQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall); if (l0 - f > 0.02) houseQuad(K, P(x0, f, hi - th), P(x0, l0, hi - th), P(x0, l0, hi), P(x0, f, hi), h, edge); if (g - l1 > 0.02) kitFine(K, () => houseQuad(K, P(x0, l1, hi - th), P(x0, g, hi - th), P(x0, g, hi), P(x0, l1, hi), h, edge));
      if (o.glass && hi - lo > 0.5) { const F: SbFace = front ? { ...houseEnd(K, dy > 0 ? 0 : 1) } : dy > 0 ? K.F : { ...K.F, n: K.F.n + x0, on: 1 }, at = front ? (dy > 0 ? -x0 : x0 - K.w) : dy > 0 ? -x0 : 0; svhPane(K, F, at, { a: l0 + 0.25, z: l1 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }); } continue;
    }
    const col = shade(c, i % 2 ? 0.95 : 1.03); houseQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(u1, g, v1 + th), P(u0, g, v0 + th), h, col);
    houseQuad(K, P(x0, f, y0 - lf), P(x1, f, y1 - lf), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge);
    kitFine(K, () => { houseQuad(K, P(u0, g, v0 - lg), P(u1, g, v1 - lg), P(u1, g, v1 + th), P(u0, g, v0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuad(K, P(x0, f, y0), P(x1, f, y1), P(u1, g, v1), P(u0, g, v0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy), G = g - f, w = 0.04, at = (u: number, l: number, e: number) => { const t = (l - f) / G; return P(x0 + dx * u + ((u0 - x0) * (1 - u) + (u1 - x1) * u) * t, l, y0 + dy * u + ((v0 - y0) * (1 - u) + (v1 - y1) * u) * t + th + e); }, lines = o.lines ?? (K.shakes ? "rows" : "seam");
    if (o.patch !== undefined && len > 1.6) kitFine(K, () => { const u = 0.12 + 0.3 * K.M(80 + i), q = f + G * (0.15 + 0.5 * K.M(85 + i)); houseQuad(K, at(u, q, 0.012), at(u + 0.42, q, 0.012), at(u + 0.42, q + 1.7, 0.012), at(u, q + 1.7, 0.012), h, o.patch!); });
    if (len > 0.9 && lines !== "none") kitFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (K.big ? 2.4 : 1.5), 2, 9); for (let j = 1; j < n; j++) { const l = f + G * j / n; houseQuad(K, at(0.01, l - w, 0.024), at(0.99, l - w, 0.024), at(0.99, l + w, 0.024), at(0.01, l + w, 0.024), h, shade(col, 0.8)); } }
      else { const n = sbRound(len / 0.75, 2, 7), e = 0.045 / len; for (let j = 1; j < n; j++) houseQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.8)); }
    });
  }
  // (The foot of a side fascia that reaches down leans 6 mm in, so that it does not lie in the plane of a wall under it.)
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], [x0, y0] = line[i], [u, v] = Z[i], l = (x - x0) * k < -0.004 ? Math.max(0, y - y0) + Math.max(SVH_LAP, Math.abs(x - x0) * 1.8) : front ? svhLap(K, x) : 0, lean = l > 0 ? 0.006 * k : 0; houseQuad(K, P(x - lean, f, y - l), P(u - lean, g, v - l), P(u, g, v + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  if (o.end === null) return; const end = o.end ?? K.wall;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), at = l + (houseInset(K, k, l, line[0][0], line[m][0], yb, hi) || (front && q < 0 ? 0 : -0.012 * q)), yf = yb - svhDown(K, k, at, line[0][0], line[m][0], yb, Math.max(svhFoot(at - l, yb), front && q < 0 ? 0 : 0.1)), col = shade(end, front && q < 0 ? 1 : 0.95);
    for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - yf > 0.01) houseTri(K, P(x0, at, yf), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - yf > 0.01) houseTri(K, P(x0, at, yf), P(x1, at, yf), P(x1, at, y1), P(0, q, 0), col); }
    if (front && q < 0) {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const span = (y: number): [number, number] => { let a = line[m][0], z = line[0][0]; for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1], cut = y0 === y1 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0); for (const [x, v] of [[x0, y0], [x1, y1]]) if (v >= y) { a = Math.min(a, x); z = Math.max(z, x); } if ((y0 - y) * (y1 - y) < 0) { a = Math.min(a, cut); z = Math.max(z, cut); } } return [a + 0.03, z - 0.03]; };
      svhClad(K, K.F, line[0][0], line[m][0], yb, hi, -at, end, o.k ?? K.skin, o.wins ?? [], top, span); for (const h of o.wins ?? []) svhPane(K, K.F, -at, h, o.trim);
    }
  }
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A square timber between two points. A thin one has no back unless it stands in the open (`all`).
export function svhBar(K: SvhKit, P: SvhPt, Q: SvhPt, th: number, c: number, all = false) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: SvhPt, i: number, j: number): SvhPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as SvhPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as SvhPt; if (th < 0.2 && !all && h[1] > 1.2) continue; houseQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
export function svhPost(K: SvhKit, p: number, n: number, y0: number, y1: number, th: number, c: number, turned = false) {
  svhBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "flr" : "f"); kitFine(K, () => { svhBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, th > 0.24 ? "b" : "blr"); if (turned) svhBox(K, p - th / 2 - 0.045, p + th / 2 + 0.045, n - 0.045, n + th + 0.045, y0, y0 + 0.75, shade(c, 0.94), "flr"); });
}
export const SVS_GLASS = 0x2c4450;   // (facade.ts, aux.z: a face that shines in its own colour after dark)
export type SvsSkin = "battens" | "boards" | "sheet" | "brick" | "stone" | "plain";
export interface SvsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number; up: number;   // (`up`: the storeys over the ground floor)
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  D: number;       // how deep the walk before the door is, or 0
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  room: number;    // how much it has
  v: number;       // the volumes drawn so far: each one's back wall stands 4 cm inside the last one's, so that no two lie flush
  skin: SvsSkin; c: number; trim: number; pale: number; dark: number; wood: number; stone: number; rust: number; galv: number; roof: number; lit: number;
}

// ---- pieces --------------------------------------------------------------------------------------------
// What fn draws in plain colour shines after dark (`tag`). (The kits' triangles do not carry the batch's own tag, so the vertices are tagged once they are written.)
export function svsLit(s: Batch, fn: () => void, tag = KIT_SHINE) { const m = s.mark(); fn(); const A = s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = tag; }
// A pane that is no crop of the atlas, drawn by fn in its colour: plain glass, or a room with its lamps on, which is amber by day and glows after dark.
export function svsPane(s: Batch, lit: boolean, c: number, fn: (c: number) => void) { if (lit) svsLit(s, () => fn(lerpColor(c, 0xb07c3c, 0.7))); else fn(c); }
// How far a piece whose foot is at y may stand out of a face, at most `want`.
export const svsOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.05));
// The ends of a piece along a face: it turns a street corner by `out`, and stays `off` inside the lot elsewhere.
export const svsEnds = (F: SbFace, t0: number, t1: number, out: number, off = 0.015): [number, number] => [t0 < 0.02 ? (F.c0 ? -Math.max(0, Math.min(out, 0.8)) : off) : t0, t1 > F.L - 0.02 ? (F.c1 ? F.L + Math.max(0, Math.min(out, 0.8)) : F.L - off) : t1];
export const svsBeside = (F: SbFace, t: number) => (t > 0.001 && t < 0.06 && !F.c0) || (t < F.L - 0.001 && t > F.L - 0.06 && !F.c1);
// A small ledge on a wall, drawn only on the sides seen from the street: its front, and its top (a sill) or its underside (a head).
export function svsSlab(F: SbFace, t0: number, t1: number, o: number, y: number, th: number, c: number, head = false) { sbQ(F, t0, t1, o, y - th, y, c); sbFlat(F, t0, t1, 0.01, o, head ? y - th : y, shade(c, head ? 0.6 : 1.08), head ? -1 : 1); }
// Glass set in a roof's end, from y0 up to `drop` under its outline, in timber bars about `every` m apart. Some of its panes are lit.
export function svsGlaze(K: SvsKit, F: SbFace, P: readonly (readonly [number, number])[], y0: number, drop: number, bar: number, every = 1.7) {
  const { s } = K, a = P[0][0] + 0.45, z = P[P.length - 1][0] - 0.45, n = sbRound((z - a) / every, 2, 12), top = (t: number) => { const i = Math.max(1, P.findIndex((p) => p[0] >= t)), [p, q] = [P[i - 1], P[i]]; return p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]) - drop; };
  const cuts = [...new Set([...P.slice(1, -1).map((p) => p[0]).filter((t) => P.length < 6 && t > a && t < z), ...Array.from({ length: n + 1 }, (_, i) => a + (z - a) * i / n)])].sort((p, q) => p - q);
  for (let i = 1; i < cuts.length; i++) { const [u, v] = [cuts[i - 1], cuts[i]], [h, g] = [Math.max(y0, top(u)), Math.max(y0, top(v))]; if (v - u < 0.05 || h + g - 2 * y0 < 0.1) continue; svsPane(s, hash2(i, K.b.model, 5, 805) < 0.5, shade(SVS_GLASS, 0.9 + 0.35 * hash2(i, K.b.model, 6, 805)), (q) => sbSlope(F, [u, 0.03, y0], [v, 0.03, y0], [v, 0.03, g], [u, 0.03, h], [0, 1, 0], q)); }
  kitFineIn(s, () => { for (const t of cuts.slice(1, -1)) if (top(t) > y0 + 0.2) sbQ(F, t - 0.05, t + 0.05, 0.055, y0, top(t), bar); sbQ(F, a, z, 0.07, y0 - 0.12, y0 + 0.08, bar); });
}

// ---- walls ---------------------------------------------------------------------------------------------
// A stretch of wall with no opening, at o. Its plain face stays afar, and the battens, the lines of its boards or the ribs of its iron that lie on it go.
export function svsClad(K: SvsKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, skin: SvsSkin, o = 0, line?: (t: number) => number) {
  if (t1 - t0 < 0.012 || y1 - y0 < 0.012) return; const { s } = F, w = t1 - t0, x = F.which ? 0 : F.a - K.R.a0, over = (K.E?.top ?? 2.6) + 0.62, slim = 0.7 + Math.max(0, F.L - 9) * 0.12;   // (a wide front leaves the short stretches between its openings plain)
  if (line) sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, line(t1)], [t0, o, line(t0)], [0, 1, 0], c); else if (skin === "brick" || skin === "stone") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, skin === "brick" ? 0 : 2), t0 / 3.4, w / 3.4, y0 / 3.4, (y1 - y0) / 3.4); else sbQ(F, t0, t1, o, y0, y1, c);
  // (An upright strip that would cross the entrance starts over it.)
  const foot = (q: number, p: number) => (y0 < over && svsClear(K, F, q, q + p, y0).every(([u, v]) => v - u < p - 0.001) ? over : y0);
  if (w <= slim) return;
  if (skin === "boards" && !line) kitFineIn(s, () => { for (let y = Math.ceil(y0 / 0.9) * 0.9; y < y1 - 0.1; y += 0.9) if (y > y0 + 0.08) for (const [u, v] of svsClear(K, F, t0, t1, y)) sbQ(F, u, v, o + 0.012, y, y + 0.07, shade(c, 0.76)); });
  else if (skin === "battens" || skin === "sheet" || skin === "boards") kitFineIn(s, () => { const p = Math.max(skin === "sheet" ? 0.95 : 0.8, F.L / 15); for (let q = Math.ceil((t0 + x) / p) * p - x, i = 0; q < t1 - 0.06; q += p, i++) if (q > t0 + 0.04) { const u = foot(q, 0.07), v = line ? line(q + 0.035) - 0.02 : y1; if (v - u > 0.05) sbQ(F, q, q + 0.07, o + 0.018, u, v, shade(c, skin === "sheet" ? (i % 2 ? 1.16 : 0.84) : 0.78)); } });
}
// The stretches of t0..t1 on a front that are clear of the entrance, at height y.
function svsClear(K: SvsKit, F: SbFace, t0: number, t1: number, y: number): [number, number][] {
  const x = F.a - K.R.a0; if (F.which || Math.abs(F.n - K.R.n0 - K.D) > 0.05 || y > (K.E?.top ?? 2.6) + 0.6) return [[t0, t1]];
  const g = K.E ? 0.02 : 0.52;   // (a door with no entrance of its own has a surround 2.6 m wide)
  return ([[t0, Math.min(t1, K.k0 - x - g)], [Math.max(t0, K.k1 - x + g), t1]] as [number, number][]).filter(([a, z]) => z - a > 0.05);
}
export type SvsFill = "glass" | "shop" | "old" | "panes" | "roll" | "gate" | "dark" | "none";
export interface SvsHole { a: number; z: number; p: number; q: number; fill: SvsFill; rise?: number; ring?: number; i?: number }
function svsFill(K: SvsKit, F: SbFace, H: SvsHole, o: number) {
  const { b, s, cell } = K, { a, z, p, q, fill } = H, w = z - a, i = H.i ?? 0;
  if (fill === "none") return; if (fill === "dark") { sbQ(F, a, z, o, p, q, 0x2c241f); return; }
  if (fill === "shop") { const n = Math.ceil(w / 4.6); for (let j = 0; j < n; j++) sbPic(F, a + w * j / n, a + w * (j + 1) / n, o, p, q, [sbOldShop(b.shop + i)[0], 6, 26, 122, 106], 0xffffff, cell + i + j); return; }
  if (fill === "old") { sbPic(F, a, z, o, p, q, sbOldShop(b.shop + i), lerpColor(0xffffff, b.accent, 0.12), cell + i); return; }
  if (fill === "panes") { const n = Math.ceil(w / 3), m = q - p > 2.6 ? 2 : 1; for (let j = 0; j < n; j++) for (let v = 0; v < m; v++) sbPic(F, a + w * j / n, a + w * (j + 1) / n, o, p + (q - p) * v / m, p + (q - p) * (v + 1) / m, SB_STEEL, 0xffffff, cell + i + j, v); return; }
  if (fill === "glass") { const n = Math.ceil(w / 4.4), e = w / n; for (let j = 0; j < n; j++) sbPic(F, a + e * j, a + e * (j + 1), o, p, q, shopPanes(Math.min(3, Math.max(1, Math.round(e / 1.4)))), 0xffffff, cell + i + j); return; }
  const c = i % 2 ? shade(b.accent, 0.88) : fill === "roll" ? lerpColor(b.accent, K.stone, 0.45) : lerpColor(b.accent, K.wood, 0.35); sbQ(F, a, z, o, p, q, c);
  kitFineIn(s, () => { if (fill === "roll") for (let y = p + 0.45; y < q - 0.2; y += 0.55) sbQ(F, a, z, o + 0.013, y, y + 0.08, shade(c, 0.74)); else { for (const t of [a + w / 4, a + w / 2, a + 3 * w / 4]) sbQ(F, t - 0.035, t + 0.035, o + 0.013, p, q, shade(c, 0.68)); for (const y of [p + 0.4, q - 0.6]) sbQ(F, a + 0.05, z - 0.05, o + 0.026, y, y + 0.14, shade(c, 0.6)); } });
}
interface SvsWallOpt { skin?: SvsSkin; rec?: number; frame?: number; lintel?: number; trim?: number }
// A wall over t0..t1 and y0..y1 of a face with its openings, which lie side by side: each is as deep as `rec` in a frame of its own colour. It wants a body `rec` + 0.06 back.
export function svsWall(K: SvsKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, holes: SvsHole[], o: SvsWallOpt = {}) {
  const { s } = K, skin = o.skin ?? K.skin, e = -(o.rec ?? 0.4), fr = lerpColor(o.frame ?? K.dark, shade(c, 0.62), 0.62), open = holes.filter((H) => H.z <= t1 + 0.001 && H.z - H.a >= 0.15); let at = t0;
  // (Over the tallest opening and under the lowest the wall is one piece.)
  const top = y1, foot = y0; if (open.length) { y1 = Math.min(top, Math.max(...open.map((H) => H.q))); y0 = Math.max(foot, Math.min(...open.map((H) => H.p))); svsClad(K, F, t0, t1, y1, top, c, skin); svsClad(K, F, t0, t1, foot, y0, c, skin); }
  for (const H of open.sort((p, q) => p.a - q.a)) {
    if (H.a < at - 0.001) continue; const { a, z, p, q } = H; svsClad(K, F, at, a, y0, y1, c, skin); svsClad(K, F, a, z, y0, p, c, skin); svsClad(K, F, a, z, q, y1, c, skin); at = z; if (H.fill === "none") continue;
    svsFill(K, F, H, e); if (H.rise) { const n = 6; for (const [t, d] of [[a, 1], [z, -1]] as const) sbTri(F, [t, -0.03, q - H.rise * 0.62], [t, -0.03, q], [t + d * (z - a) * 0.27, -0.03, q], [0, 1, 0], c); kitFineIn(s, () => sbArch(F, a, z, q - H.rise!, H.rise!, q, 0, c, z - a > 1.8 ? n : 4)); }
    kitFineIn(s, () => { sbWall(F, a, e, a, 0, 1, 0, p, q, fr); sbWall(F, z, e, z, 0, -1, 0, p, q, fr); sbFlat(F, a, z, e, 0, q, shade(fr, 0.7), -1); if (p > foot + 0.01) sbFlat(F, a, z, e, 0, p, shade(c, 1.1)); });
    if (o.lintel !== undefined && !H.rise) kitFineIn(s, () => { const x0 = Math.max(0.015, a - 0.22), x1 = Math.min(F.L - 0.015, z + 0.22); for (const [u, v] of svsClear(K, F, x0, x1, q)) { sbQ(F, u, v, 0.1, q, q + 0.3, o.lintel!); sbFlat(F, u, v, 0, 0.1, q + 0.3, shade(o.lintel!, 1.15)); sbFlat(F, u, v, 0, 0.1, q, shade(o.lintel!, 0.6), -1); } });
    if (o.trim !== undefined) kitFineIn(s, () => { const w = 0.13, x0 = Math.max(0.015, a - w), x1 = Math.min(F.L - 0.015, z + w), g = o.trim!; for (const [u, v] of svsClear(K, F, x0, x1, p)) if (v - u > x1 - x0 - 0.01) { sbQ(F, x0, a, 0.035, p, q, g); sbQ(F, z, x1, 0.035, p, q, g); sbQ(F, x0, x1, 0.05, q, q + 0.18, shade(g, 1.04)); if (p > foot + 0.2) sbQ(F, x0, x1, 0.07, p - 0.14, p, g); } });
  }
  svsClad(K, F, at, t1, y0, y1, c, skin);
}

// ---- windows, rails and walks -----------------------------------------------------------------------------
// A window standing on a wall in a frame of its own: a sash, a pair of them, one with shutters, an arched one, a loft of small panes, plain glass or a round light.
export type SvsLook = "sash" | "pair" | "shut" | "arch" | "loft" | "glass" | "round";
export function svsWin(K: SvsKit, F: SbFace, m: number, w: number, y0: number, y1: number, look: SvsLook, c: number, o: { wall?: number; shut?: number; head?: boolean } = {}) {
  const { s } = K, h = w / 2, e = 0.09, tint = lerpColor(0xffffff, c, 0.18), cell = K.cell++; if (m - h < 0.1 || m + h > F.L - 0.1) return;
  if (look === "round") { const n = 8, r = h, P = (i: number, q: number): SbP3 => { const a = (i + 0.5) / n * Math.PI * 2; return [m + Math.cos(a) * q, 0.027, (y0 + y1) / 2 + Math.sin(a) * q]; }, y = (y0 + y1) / 2; for (let i = 0; i < n; i++) sbTri(F, P(i, r + 0.16), P(i + 1, r + 0.16), [m, 0.027, y], [0, 1, 0], c); svsPane(s, K.M(140) < 0.6, SVS_GLASS, (q) => { for (let i = 0; i < n; i++) sbTri(F, [...P(i, r)].map((v, j) => (j === 1 ? 0.04 : v)) as unknown as SbP3, [...P(i + 1, r)].map((v, j) => (j === 1 ? 0.04 : v)) as unknown as SbP3, [m, 0.04, y], [0, 1, 0], q); }); kitFineIn(s, () => { sbQ(F, m - r, m + r, 0.055, y - 0.04, y + 0.04, c); sbQ(F, m - 0.04, m + 0.04, 0.066, y - r, y + r, c); }); return; }
  const rise = look === "arch" ? Math.min(h, (y1 - y0) * 0.4) : 0; if (rise) { const n = 6, P = (i: number, r: number, u: number): SbP3 => { const a = Math.PI * i / n; return [m - Math.cos(a) * (h + r), u, y1 - rise + Math.sin(a) * (rise + r)]; }, wall = o.wall ?? K.c;
    sbPic(F, m - h, m + h, 0.027, y0, y1, shopPanes(1), 0xffffff, cell); for (const k of [-1, 1]) sbTri(F, [m + k * h, 0.034, y1 - rise * 0.8], [m + k * h, 0.034, y1], [m + k * h * 0.2, 0.034, y1], [0, 1, 0], wall);
    kitFineIn(s, () => { for (let i = 0; i < n; i++) { const r = 0.2, p = P(i, 0, 0.09), q = P(i + 1, 0, 0.09), u = P(i, r, 0.09), v = P(i + 1, r, 0.09); sbSlope(F, p, q, v, u, [0, 1, 0], c); if (i !== 2 && i !== 3) sbTri(F, [i < 3 ? m - h : m + h, 0.036, y1], [p[0], 0.036, p[2]], [q[0], 0.036, q[2]], [0, 1, 0], wall); } sbQ(F, m - 0.03, m + 0.03, 0.05, y0, y1 - 0.02, c); sbQ(F, m - h, m + h, 0.05, y1 - rise - 0.05, y1 - rise + 0.04, c); svsSlab(F, m - h - 0.15, m + h + 0.15, 0.14, y0, 0.12, c); for (const k of [-1, 1]) sbQ(F, m + k * (h + 0.05) - 0.05, m + k * (h + 0.05) + 0.05, 0.05, y0, y1 - rise, c); }); return; }
  sbQ(F, m - h - e, m + h + e, 0.03, y0 - e, y1 + e, c); const pic = (a: number, z: number, k: SbCrop, q = tint) => sbPic(F, a, z, 0.045, y0, y1, k, q, K.cell++);
  if (look === "pair") { pic(m - h, m - 0.06, SB_SASH); pic(m + 0.06, m + h, SB_SASH); } else if (look === "loft") pic(m - h, m + h, SB_STEEL, 0xffffff); else if (look === "glass") { const n = sbRound(w / 1.3, 1, 3); pic(m - h, m + h, shopPanes(n), 0xffffff); } else pic(m - h, m + h, SB_SASH);
  kitFineIn(s, () => { if (look === "shut" || o.shut !== undefined) for (const k of [-1, 1]) { const x = m + k * (h + e + w * 0.24), q = w * 0.21; if (x - q > 0.05 && x + q < F.L - 0.05) { sbQ(F, x - q, x + q, 0.05, y0 - 0.04, y1 + 0.04, o.shut ?? K.b.accent); sbQ(F, x - q * 0.7, x + q * 0.7, 0.062, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, shade(o.shut ?? K.b.accent, 0.7)); } } svsSlab(F, m - h - e - 0.05, m + h + e + 0.05, 0.15, y0 - 0.04, 0.12, c); if (o.head !== false) svsSlab(F, m - h - e - 0.08, m + h + e + 0.08, 0.2, y1 + e + 0.16, 0.16, c, true); });
}
export type SvlP = readonly [p: number, n: number, y: number];
export interface SvlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; top: number; n1: number;   // (top: the walls' top. n1: where the back wall stands)
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; stone: number; wood: number; trim: number; paint: number; rust: number; grey: number; frame: number;
}
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const SVL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function svlBox(K: SvlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.95));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const svlSlim = (K: SvlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top = c) => { svlBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => svlBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
// A square timber `k` thick from A to B, its middle on the line between them. It has `faces` of its front, its two sides and its back, in that order, and `far` of them are seen from afar.
export function svlBeam(K: SvlKit, A: SvlP, B: SvlP, k: number, c: number, far = 1, faces = 3) {
  const a = hillPt(A), b = hillPt(B), D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(D[0], D[1], D[2]); if (l < 0.05) return;
  const [x, o, z] = D.map((q) => q / l), level = Math.abs(o) > 0.97, X = level ? [o, -x, 0] : [z, 0, -x], q = Math.hypot(X[0], X[1], X[2]), U = X.map((e) => e / q), V = [o * U[2] - z * U[1], z * U[0] - x * U[2], x * U[1] - o * U[0]], g = V[1] < 0 ? -1 : 1, r = k / 2;
  const face = (N: number[], T: number[]) => { const at = (e: SbP3, f: number): SbP3 => [e[0] + N[0] * r + T[0] * r * f, e[1] + N[1] * r + T[1] * r * f, e[2] + N[2] * r + T[2] * r * f]; sbSlope(K.F, at(a, -1), at(b, -1), at(b, 1), at(a, 1), [N[0], N[1], N[2]], N[1] < -0.3 ? shade(c, 0.85) : c); };
  const W = V.map((e) => e * g), all: [number[], number[]][] = [[W, U], [U, W], [U.map((e) => -e), W], [W.map((e) => -e), U]];
  all.slice(0, far).forEach((f) => face(...f)); kitFine(K, () => all.slice(far, faces).forEach((f) => face(...f)));
}
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and a bar across at the share `cross` of its height.
export function svlGlass(K: SvlKit, A: SvlP, B: SvlP, C: SvlP, D: SvlP, n: number, h: SbP3, cross = 0, bar = K.frame) {
  const l = Math.hypot(...h), mix = (a: SvlP, b: SvlP, u: number): SvlP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], out = (q: SvlP): SvlP => [q[0] + h[0] / l * 0.03, q[1] - h[1] / l * 0.03, q[2] + h[2] / l * 0.03], m = Math.min(3, Math.ceil(n / 2));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = SVL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1], a = mix(A, B, i / m), b = mix(A, B, (i + 1) / m), c = mix(D, C, (i + 1) / m), e = mix(D, C, i / m); K.s.aux.set(K.cell++ + gu, gv, gt);
    if (c[2] - b[2] > 0.05) hillLit(K, a, b, c, h, 0xffffff); if (e[2] - a[2] > 0.05) hillLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1); const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: SvlP, b: SvlP, c: SvlP, e: SvlP) => sbSlope(K.F, hillPt(out(a)), hillPt(out(b)), hillPt(out(c)), hillPt(out(e)), h, bar);
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = mix(A, B, u), e = mix(D, C, u); if (e[2] - a[2] > 0.3) q(a, mix(A, B, v), mix(D, C, v), e); }
    if (cross) { const up = (v: number) => [mix(A, D, v), mix(B, C, v)]; const [a, b] = up(cross), [e, c] = up(cross + 0.1 / Math.max(1, D[2] - A[2])), f = (g: SvlP): SvlP => [g[0] + h[0] / l * 0.015, g[1] - h[1] / l * 0.015, g[2] + h[2] / l * 0.015]; q(f(a), f(b), f(c), f(e)); }
  });
}
// The same upright on the front.
export const svlPanes = (K: SvlKit, p0: number, p1: number, n: number, y0: number, ya: number, yb = ya, count = Math.max(2, Math.round((p1 - p0) / 1.1)), cross = 0.68, bar = K.frame) => svlGlass(K, [p0, n, y0], [p1, n, y0], [p1, n, yb], [p0, n, ya], count, [0, 1, 0], cross, bar);
// A sash window on a side: a frame round a sheet of glass with `n` panes across and a bar where the sashes meet, and a sill. 2 triangles from afar.
export function svlWin(K: SvlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, n = 2, frame = K.trim) {
  const F = hillSide(K, side, pos), [gu, gv, gt] = SVL_PANES[1], u = K.cell++ + gu, m = y0 + (y1 - y0) * 0.52; if (t1 - t0 < 0.3 || y1 - y0 < 0.3) return;
  sbQ(F, t0, t1, 0.05, y0, y1, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => { sbQ(F, t0 - 0.12, t1 + 0.12, 0.035, y0 - 0.1, y1 + 0.16, frame); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, t - 0.04, t + 0.04, 0.065, y0, y1, frame); } if (side === 0) sbQ(F, t0, t1, 0.08, m, m + 0.08, frame); });
}
// What a wall is clad in: upright boards and battens, corrugated sheet, lapped boards, shingles or squared logs.
export type SvlSkin = "boards" | "iron" | "laps" | "logs" | "none";
// The cladding's lines on a side over t0..t1, from y0 up to `y1` at each t.
export function svlClad(K: SvlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number | ((t: number) => number), c: number, skin: SvlSkin, thin = side ? 3 : 1) {
  if (skin === "none") return; const F = hillSide(K, side, pos), up = typeof y1 === "number" ? () => y1 : y1;
  kitFine(K, () => {
    if (skin === "boards" || skin === "iron") { const e = (skin === "iron" ? 0.78 : 1.02) * thin, n = Math.max(2, Math.round((t1 - t0) / e)), q = (t1 - t0) / n, h = skin === "iron" ? q * 0.22 : 0.04; for (let i = skin === "iron" ? 0 : 1; i < n; i++) { const t = t0 + q * (skin === "iron" ? i + 0.5 : i), z = up(t); if (z - y0 > 0.2) sbQ(F, t - h, t + h, 0.02, y0, z - 0.02, shade(c, skin === "iron" ? 0.86 : 0.8)); } }
    else { const e = skin === "logs" ? 0.6 : 0.9, h = skin === "logs" ? 0.3 : 0.07, z = up((t0 + t1) / 2); const m = (t0 + t1) / 2, end = (t: number, y: number) => { if (up(t) >= y) return t; let a = t, b = m; for (let i = 0; i < 8; i++) { const q = (a + b) / 2; if (up(q) >= y) b = q; else a = q; } return b; };   // (where a course meets a sloping top)
      for (let y = y0 + e * 0.5; y < z - h; y += e * thin) sbQ(F, end(t0, y + h), end(t1, y + h), 0.02, y, y + h, shade(c, skin === "logs" ? 1.14 : 0.8)); }
  });
}
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from. `seams` lays the ribs of iron sheet on it.
export function svlSlab(K: SvlKit, q: readonly SvlP[], th: number, c: number, far = "02", near = "13", under = shade(c, 0.5), seams = 0) {
  const F = K.F, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2, edge = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], shade(c, 0.76)); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); edge(far); kitFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], under); edge(near); });
  if (seams) kitFine(K, () => { const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), n = Math.max(2, Math.round(L / seams / 1.2)), k = 0.06 / L, mix = (a: SvlP, b: SvlP, u: number): SbP3 => [a[0] + (b[0] - a[0]) * u, -(a[1] + (b[1] - a[1]) * u), a[2] + (b[2] - a[2]) * u + th + 0.03]; for (let i = 1; i < n; i++) sbSlope(F, mix(q[0], q[1], i / n - k), mix(q[0], q[1], i / n + k), mix(q[3], q[2], i / n + k), mix(q[3], q[2], i / n - k), [0, 0, 1], shade(c, 0.84)); });
}
// Dry stone on a side over t0..t1 and y0..y1 of a wall `pos` in: courses, and near by stones of their own tones among them. A course lower than skip[2] leaves skip[0]..skip[1] clear.
export function svlStones(K: SvlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c: number, key: number, bed = 0.55, skip?: readonly [number, number, number]) {
  const F = hillSide(K, side, pos), n = Math.max(1, Math.round((y1 - y0) / bed)), R = (i: number, k: number) => hash2(i, K.seed, key, k), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) for (const [a, e] of skip && y0 + h * i < skip[2] ? [[t0, skip[0]], [skip[1], t1]] : [[t0, t1]]) {
    if (e - a < 0.3) continue; const y = y0 + h * i, course = () => sbQ(F, a, e, 0.02, y, y + h - 0.03, shade(c, i % 2 ? 0.93 : 1.08)); if (i % 2) { if (side === 0 && i < 5) course(); else kitFine(K, course); }
    if (side === 0) kitFine(K, () => { const m = Math.max(1, Math.round((e - a) / 3)); for (let j = 0; j < m; j++) { const q = (e - a) / m, x = 0.05 + 0.4 * R(i * 9 + j, 1), t = a + q * (j + x), l = q * Math.min(0.97 - x, 0.3 + 0.35 * R(i * 9 + j, 2)); sbQ(F, t, t + l, 0.045, y + 0.03, y + h - 0.05, shade(lerpColor(c, 0xe0c890, 0.3 * R(i * 9 + j, 3)), 0.78 + 0.42 * R(i * 9 + j, 4))); } });
  }
}
