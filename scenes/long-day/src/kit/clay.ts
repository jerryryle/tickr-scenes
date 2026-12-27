// What the clay style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/clay/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { seamRake, seamRing } from "./cable.ts";
import { hillLit, hillPt, hillSide } from "./hill.ts";
import { houseArc, houseEnd, houseEven, houseHi, houseHole, houseInsetPast, houseLess, houseLo, houseOut, houseTop } from "./house.ts";
import { KIT_LIGHT, kitFine, kitLight } from "./kit.ts";

export type YchPt = readonly [p: number, n: number, y: number];
export type YchLine = readonly (readonly [x: number, y: number])[];
export interface YchHole { a: number; z: number; u: number; v: number; k: string }
// A wall patterns are laid on: its face and plane, its stretch, and its openings. `top` is its height at t, where that varies.
export interface YchWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: YchHole[]; top?: (t: number) => number; side?: boolean }
export interface YchKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  lean: boolean; planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; shy: (readonly [a: number, z: number])[]; era: 0 | 1 | 2;   // (shy: stretches of the front that a kiln, a turret or a chimney stands before, which have no windows. era: small panes and lintels, the twenties' leaded lights, or plain glass)
  wall: number; two: number; trim: number; hue: number; roof: number; bar: number; stone: number; pale: number; deep: number;   // the brick, a second brick, the trim, glazed tile, the roof, window frames, sills and steps, and the wall lighter and darker
}
export const YCH_IRON = 0x2c2f33;   // (a plain piece of a sash, which is lit in warm light alone)
export function ychStart(b: Building, s: Batch, rnd: Rand, big = false): YchKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) - 0.1)), a = set(0), z = w - set(1), dark = kitLight(b.wall) < 0.5;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14, fh = 2.95, trim = Math.abs(kitLight(b.trim) - kitLight(b.wall)) < 0.13 ? lerpColor(b.trim, dark ? 0xf4ead2 : 0x4a2a28, 0.6) : b.trim, hue = Math.abs(kitLight(b.accent) - kitLight(b.wall)) < 0.07 ? lerpColor(b.accent, dark ? 0xf4ead2 : 0x23303a, 0.45) : b.accent;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), lean: false, planes: [], big, many: big || b.floors * w > 26, shy: [],
    era: b.year < 1920 ? 0 : b.year < 1945 ? 1 : 2, wall: b.wall, two: dark ? lerpColor(b.wall, 0xe8cf9c, 0.55) : lerpColor(b.wall, 0x9a4a38, 0.62), trim, hue, roof: b.roof, bar: b.year < 1945 ? 0xf0e8d6 : kitLight(b.trim) < 0.4 ? b.trim : 0x34393d, stone: lerpColor(0xc8bca0, b.wall, 0.15), pale: lerpColor(b.wall, 0xf4e8cc, 0.35), deep: shade(b.wall, 0.74) };
}

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h.
export function ychTri(K: YchKit, P: YchPt, Q: YchPt, R: YchPt, h: YchPt, c: number) {
  const g = (v: YchPt) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]]);
}
export const ychQuad = (K: YchKit, P: YchPt, Q: YchPt, R: YchPt, S: YchPt, h: YchPt, c: number) => { ychTri(K, P, Q, R, h, c); ychTri(K, P, R, S, h, c); };
// The same on a face, by corners [t, y], `o` out from it. Glass (`lit`) is a point of the sash's own tile, so a pane of any shape is lit as the others are.
export function ychFlat(K: YchKit, F: SbFace, o: number, P: readonly (readonly [number, number])[], c: number, lit = false) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h = [H[0] - O[0], 0, H[1] - O[1]] as const, q = P.map(([t, y]) => { const [x, z] = sbPt(F, t, o); return [x, y, z] as const; }); if (lit) K.s.aux.set(K.cell++ + 57 / 128, 1 - 46 / 128, FACADE.VICT_SASH);
  for (let i = 2; i < q.length; i++) K.s.tri(...q[0], ...q[i - 1], ...q[i], c, h, lit); if (lit) K.s.aux.set(0, 0, -1);
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function ychBox(K: YchKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}

// ---- brick patterns, laid on a wall -------------------------------------------------------------------
// A course of another brick or of tile. `far` keeps it from afar. It stops either side of the door.
export function ychBand(K: YchKit, W: YchWall, y0: number, y1: number, c: number, far = false, a = W.a, z = W.z, e = 0.016) {
  y0 = Math.max(y0, W.u); y1 = Math.min(y1, W.v); if (y1 - y0 < 0.05) return; if (!W.side && W.F.a === K.F.a && W.F.n === K.F.n) { a = Math.max(a, houseLo(K, 0, 0, -1)); z = Math.min(z, houseHi(K, K.w, 0, -1)); } if (W.top) { const lo = (t: number) => W.top!(t) > y1 + 0.02; while (a < z && !lo(a)) a += 0.1; while (z > a && !lo(z)) z -= 0.1; if (z - a < 0.3) return; }
  const m = K.s.mark(); for (const [p, q] of houseLess(a, z, W.H.filter((h) => h.k === "door"), y0, y1)) sbQ(W.F, p, q, W.o + e, y0, y1, c); if (!far) K.s.fineFrom(m);
}
export const ychClear = (W: YchWall, t: number, y: number, r: number, h = r) => t - r > W.a && t + r < W.z && y - h > W.u && (W.top ? Math.min(W.top(t - r * 0.5), W.top(t + r * 0.5)) > y + h * 0.7 && W.top(t) > y + h : y + h < W.v) && !W.H.some((q) => q.a - 0.12 < t + r && q.z + 0.12 > t - r && q.u - 0.16 < y + h && q.v + 0.2 > y - h);
export const ychLoz = (t: number, y: number, r: number, h: number): [number, number][] => [[t, y - h], [t + r, y], [t, y + h], [t - r, y]];

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, with a sill, a head and bars. The letters are ychHoles'.
export function ychPane(K: YchKit, F: SbFace, o: number, h: YchHole, plain = false, trim = K.trim) {
  const { a, z, u, v, k } = h, glass = k === "g" || k === "h", m = (a + z) / 2, W = z - a, H = v - u, old = K.era === 0, bar = K.bar, e = 0.075; if (W < 0.2 || H < 0.2) return;
  if (k === "o") { const r = W / 2, y = (u + v) / 2, at = (q: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [m + Math.cos((i + 0.5) / n * Math.PI * 2) * (r + q), y + Math.sin((i + 0.5) / n * Math.PI * 2) * (r + q)]); kitFine(K, () => ychFlat(K, F, o + 0.03, at(0.17, 8), trim)); ychFlat(K, F, o + 0.044, at(0, 8), 0xffffff, true); kitFine(K, () => { sbQ(F, m - 0.03, m + 0.03, o + 0.058, u + 0.02, v - 0.02, bar); sbQ(F, a + 0.02, z - 0.02, o + 0.064, y - 0.03, y + 0.03, bar); }); return; }
  const arch = k === "a" || k === "b", rise = k === "b" ? W * 0.42 : W * 0.5;
  const rooms = glass ? sbRound(W / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + W * i / rooms, a + W * (i + 1) / rooms, o + 0.044, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  if (arch) { const m0 = K.s.mark(); ychFlat(K, F, o + 0.044, houseArc(m, W / 2, v, rise, K.lean ? 3 : 4), 0xffffff, true); K.s.fineFrom(m0); }
  kitFine(K, () => {
    const c = glass || K.era ? bar : lerpColor(bar, trim, 0.15); sbQ(F, a - e, z + e, o + 0.03, u - e * 0.6, v + (arch ? 0 : e), c);
    if (arch) ychFlat(K, F, o + 0.03, houseArc(m, W / 2, v, rise, K.lean ? 3 : 4, 0.2), trim); else if (old && !glass && k !== "s" && !plain && W > 0.4) ychFlat(K, F, o + 0.024, [[a - 0.1, v], [z + 0.1, v], [z + 0.22, v + 0.34], [a - 0.22, v + 0.34]], trim);
    if (plain) return; const sill = u - SB_G > 0.3 && !glass; if (sill) { const x = W < 0.4 ? 0.04 : 0.14; sbQ(F, a - x, z + x, o + 0.1, u - 0.16, u - 0.045, K.stone); if (!K.big) sbFlat(F, a - x, z + x, o, o + 0.1, u - 0.045, shade(K.stone, 1.05)); }
    if (glass) { const n = sbRound(W / (K.big ? 2.4 : 1.5), 1, 9); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.04, a + W * i / n + 0.04, o + 0.064, u, v, c); if (H > 1.9) sbQ(F, a, z, o + 0.058, v - 0.68, v - 0.6, c); return; }
    if (K.era === 1) { const n = K.big ? 2 : sbRound(H / 0.55, 2, 5); for (let i = 1; i < n; i++) sbQ(F, a, z, o + 0.058, u + H * i / n - 0.025, u + H * i / n + 0.025, c); if (W > 0.6 && !K.big) sbQ(F, m - 0.025, m + 0.025, o + 0.064, u, v, c); return; }
    if (H > 1) sbQ(F, a, z, o + 0.058, u + H * (old ? 0.5 : 0.72) - 0.03, u + H * (old ? 0.5 : 0.72) + 0.03, c); if (W > (K.lean ? 1.6 : K.many ? 1.2 : 0.7)) sbQ(F, m - (W > 1.4 ? 0.07 : 0.025), m + (W > 1.4 ? 0.07 : 0.025), o + 0.064, u, v, c);
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "a" one under a round head, "b" a wide one under an arch, "p" a pair, "q" a wide one, "s" a small high one, "o" a round one, "n" a slit,
// "h" a band under the ceiling and "g" glass from floor to ceiling, which run together. On the door's wall they leave the entrance clear.
export function ychHoles(K: YchKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): YchHole[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: YchHole[] = [], keep: YchHole = { a: K.q0 - 0.16, z: K.q1 + 0.16, u: 0, v: K.ky, k: "" }, pad = 0.2;
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.34), u = y0 + 0.92, v = Math.min(y1 - 0.5, u + 1.65);
    if (k === "t") { u = y0 + 0.5; v = y1 - 0.5; } else if (k === "a") { e = Math.min(0.52, W * 0.34); u = y0 + 0.6; v = y1 - 0.45 - e - 0.12; } else if (k === "b") { e = Math.min(1.15, W * 0.4); u = y0 + 0.7; v = y1 - 0.4 - e * 0.84 - 0.12; } else if (k === "p") { e = Math.min(0.95, W * 0.4); } else if (k === "q") { e = Math.min(1.35, W * 0.41); u = y0 + 0.85; v = Math.min(y1 - 0.45, u + 1.5); }
    else if (k === "s") { e = Math.min(0.42, W * 0.3); v = y1 - 0.5; u = v - 0.8; } else if (k === "o") { e = Math.min(0.55, W * 0.36); const y = y0 + H * 0.56; u = y - e; v = y + e; } else if (k === "n") { e = 0.17; u = y0 + 0.4; v = y1 - 0.4; } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.26; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.22; v = y1 - 0.26; }
    if (k !== "g" && k !== "h") e = Math.min(e, W / 2 - (k === "n" ? 0.1 : 0.24));
    if (door && u < K.ky) { if (k === "g" || k === "h") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + pad; if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.03 || c + r > t1 - 0.03 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// The front's openings that nothing stands before. One that a kiln, a blade or a chimney would cut slides clear of it, or is made narrower to fit the widest clear stretch near it. It is left out only where no stretch holds a window.
export const ychBare = (K: YchKit, H: YchHole[], t0: number, t1: number): YchHole[] => {
  const cut = (h: YchHole) => K.shy.some(([a, z]) => h.a - 0.24 < z && h.z + 0.24 > a), out = H.filter((h) => !cut(h));
  for (const h of H) if (cut(h)) {
    const m = (h.a + h.z) / 2, w = h.z - h.a, block = [...K.shy.map(([a, z]): YchHole => ({ ...h, a: a - 0.2, z: z + 0.2 })), ...out.map((q) => ({ ...q, a: q.a - 0.4, z: q.z + 0.4 })), ...(h.u < K.ky ? [{ ...h, a: K.q0 - 0.3, z: K.q1 + 0.3 }] : [])];
    const fit = houseLess(Math.max(t0 + 0.2, m - w / 2 - 1.5), Math.min(t1 - 0.2, m + w / 2 + 1.5), block, h.u, h.v).map(([a, z]) => { const e = Math.min(w, z - a) / 2, c = Math.max(a + e, Math.min(z - e, m)); return { ...h, a: c - e, z: c + e }; }).filter((q) => q.z - q.a >= Math.min(w, 0.5) - 0.001).sort((p, q) => q.z - q.a - (p.z - p.a) || Math.abs(p.a + p.z - 2 * m) - Math.abs(q.a + q.z - 2 * m));
    if (fit.length) out.push(fit[0]);
  }
  return out;
};
// A row of letters for a wall `len` long: `pat` over and over, one letter to about `step` m.
export const ychRow = (len: number, pat: string, step = 2.3) => Array.from({ length: sbRound(len / step, 1, 16) }, (_, i) => pat[i % pat.length]).join("");

// ---- masses ---------------------------------------------------------------------------------------------
export interface YchSpec { fr?: string; sd?: string; parts?: string; top?: number; bare?: boolean; deco?: (W: YchWall) => void; trim?: number; lv?: number[]; blind?: boolean; thin?: boolean }
export const ychBrick = (F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number) => { if (t1 - t0 > 0.01 && y1 - y0 > 0.01) sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 3.4 + 9, (t1 - t0) / 3.4, y0 / 3.4, (y1 - y0) / 3.4); };
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. `deco` lays patterns on the front and on an end on a street.
export function ychMass(K: YchKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: YchSpec = {}): YchWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: YchWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => ychHoles(K, r, t0, t1, lv[Math.min(i, nr - 1)], lv[Math.min(i, nr - 1) + 1], door && i === 0));
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const C = door ? entryCut(K.b) : null, H0 = all(rows, p0, p1, door), H = n0 > -0.12 ? ychBare(K, H0, p0, p1) : H0; back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; ychBrick(F, p0, a, -n0, y0, y1, c); ychBrick(F, z, p1, -n0, y0, y1, c); ychBrick(F, a, z, -n0, C.y1 - 0.01, y1, c); } else ychBrick(F, p0, p1, -n0, y0, y1, c);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; o.deco?.(back); const many = o.thin || back.H.length > 11; K.lean = K.big && many; back.H.forEach((h, i) => { if (h.k === "door") return; const m0 = K.s.mark(); ychPane(K, F, -n0, h, false, o.trim); if (many && i % 2) K.s.fineFrom(m0); }); K.lean = false;   // (a wide front, or one said to be `thin`, keeps every other pane from afar, and a wide block of flats has fewer bars)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInsetPast(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => ychRow(len, `${/[^.]/.exec(r.replace(/[gh]/g, (g) => g))?.[0] ?? "w"}`, 2.9)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && len > 4 ? rows.map(() => (K.many ? "..w.." : ".w.w.")) : ["."], H = all(sd, n0, n1, false), side = shade(c, 0.95);
    ychBrick(S, n0, n1, at, y0, y1, side); const W: YchWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) o.deco?.(W); H.forEach((h, i) => { const m0 = K.s.mark(); ychPane(K, S, at, h, !street || K.many, o.trim); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); });
  }
  if (parts.includes("b")) { n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); const B = { ...F, n: F.n + n1, on: 1 }; ychBrick(B, p0, p1, 0, y0, y1, shade(c, 0.93)); if (y1 - y0 > 2 && !o.blind) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.95, v = Math.min(lv[r + 1] - 0.5, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; sbQ(B, t - h - 0.11, t + h + 0.11, 0.014, u - 0.1, v + 0.12, K.trim); sbPic(B, t - h, t + h, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.004, o.top);
  if (y1 - y0 > 0.3) seamRing(F, p0, p1, -n1, -n0, y1);
  return back;
}

// ---- roofs ------------------------------------------------------------------------------------------------
export interface YchLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; fr?: YchHole[]; deco?: (W: YchWall) => void; riser?: number; base?: number; rows?: boolean; lite?: 1 | 2 }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall.
// (`lite`: it stands behind a gable, and shows only its slopes, with 1 its back wall too.)
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `fr` and patterns `deco` on the front one.
export function ychLid(K: YchKit, ax: "N" | "P", line: YchLine, l0: number, l1: number, o: YchLid = {}) {
  if (ax === "N" && l0 < -0.01) line = line.map(([x, y]) => [Math.max(houseLo(K, 0, 0, -1), Math.min(houseHi(K, K.w, 0, -1), x)), y] as const); else if (ax === "P" && line[0][0] < -0.01) { l0 = Math.max(l0, houseLo(K, 0, 0, -1)); l1 = Math.min(l1, houseHi(K, K.w, 0, -1)); }
  const c = o.c ?? K.roof, edge = o.edge ?? shade(K.trim, 0.96), th = o.th ?? 0.17, P = (x: number, l: number, y: number): YchPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = front ? Math.min(...line.map((q) => q[1])) : line[0][1]; const ahead = front ? 0 : line[0][0] - (o.e0 ?? 0.32); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.3)) : houseLo(K, l0 - (o.fo ?? 0.25), eave, ahead), g = front ? Math.min(l1 + (o.bo ?? 0.2), K.rear) : houseHi(K, l1 + (o.bo ?? 0.25), eave, ahead);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.32, -1], [m, m - 1, o.e1 ?? 0.32, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? houseLo(K, x - e, y - 0.3, f) : houseHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && Math.abs(x2 - x) > 0.001) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its edges and its end walls keep out of the planes that other faces lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInsetPast(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInsetPast(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInsetPast(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th); if (o.end !== null && !o.lite) for (const [l, k] of [[Math.max(l0, f) + 0.047, -1], [Math.min(l1, g) - 0.047, 1]] as const) { const e = houseInsetPast(K, front ? (k < 0 ? "f" : "b") : k < 0 ? "l" : "r", l, line[0][0], line[m][0], Math.min(line[0][1], line[m][1]) - 0.12, Math.max(...line.map((q) => q[1])) + 0.03); K.planes.pop(); seamRake(K.F, ax, line, l + e, k); }   // (No later wall makes way for it.)
  // (Against a neighbour the roof's edge stands a little inside the wall under it, whose top this closes.)
  if (o.end !== null && !o.lite) kitFine(K, () => { const cap = shade(o.end ?? K.wall, 0.95);
    if (front) { for (const i of [0, m]) if ((i ? line[i][0] - L[i][0] : L[i][0] - line[i][0]) > 0.02) ychQuad(K, P(line[i][0], l0, line[i][1]), P(line[i][0], l1, line[i][1]), P(L[i][0], l1, L[i][1] + 0.02), P(L[i][0], l0, L[i][1] + 0.02), [0, 0, 1], cap); }
    else for (const [l, e] of [[l0, f], [l1, g]]) if ((l === l0 ? e - l : l - e) > 0.02) for (let i = 0; i < m; i++) if (line[i + 1][0] - line[i][0] > 0.02) ychQuad(K, P(line[i][0], l, line[i][1]), P(line[i + 1][0], l, line[i + 1][1]), P(line[i + 1][0], e, line[i + 1][1] + 0.02), P(line[i][0], e, line[i][1] + 0.02), [0, 0, 1], cap); });
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) { const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo > 0.05) ychQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall); continue; }
    const col = shade(c, dy > 0 ? 1.03 : 0.95); ychQuad(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    const m0 = K.s.mark(); ychQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); if (o.lite || o.fo === 0 || m > 3 || K.big) K.s.fineFrom(m0);
    if (o.lite !== 2) kitFine(K, () => { ychQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); ychQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy); if (o.rows !== false && len > 1.2) kitFine(K, () => { const n = sbRound(len / 0.95, 2, K.big ? 4 : 6), e = 0.05 / len, at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.02); for (let j = 1; j < n; j++) ychQuad(K, at(j / n - e, f), at(j / n + e, f), at(j / n + e, g), at(j / n - e, g), h, shade(col, 0.82)); });
  }
  if (o.lite !== 2) for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i]; ychQuad(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  if (o.end === null || o.lite === 2) return; const end = o.end ?? K.wall, hi = Math.max(...line.map((v) => v[1]));
  for (const [i, k] of [[0, front ? "l" : ""], [m, front ? "r" : "b"]] as const) if (k && line[i][1] - yb > 0.3) { const x = line[i][0], e = x + houseInsetPast(K, k, x, l0, l1, yb, line[i][1]); ychQuad(K, P(e, l0, yb), P(e, l1, yb), P(e, l1, line[i][1]), P(e, l0, line[i][1]), P(i ? 1 : -1, 0, 0), shade(end, 0.95)); }   // (the wall under a high end)
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if ((q > 0 && front && o.back === false) || (q < 0 && o.lite)) continue; const at = l + houseInsetPast(K, k, l, line[0][0], line[m][0], yb, hi), col = shade(end, front && q < 0 ? 1 : 0.95);
    for (let i = 0; i < m; i++) { const [x0, h0] = line[i], [x1, h1] = line[i + 1], y0 = Math.max(yb, h0), y1 = Math.max(yb, h1); if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) ychTri(K, P(x0, at, yb), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - yb > 0.01) ychTri(K, P(x0, at, yb), P(x1, at, yb), P(x1, at, y1), P(0, q, 0), col); }
    const e = front ? null : q < 0 ? 0 : 1; if (front ? q < 0 : K.ends[e!] === "street") {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const W: YchWall = { F: front ? K.F : houseEnd(K, e as 0 | 1), o: front ? -at : e ? at - K.w : -at, a: line[0][0], z: line[m][0], u: yb, v: hi, H: front ? (o.fr ?? []).flatMap((h) => ychWithin(K, h, top)) : [], top, side: !front }; if (!front && hi - yb > 2.2) W.H = [houseHole((line[0][0] + line[m][0]) / 2, 0.9, yb + 0.5, yb + 1.5)].filter((h) => top(h.a) > h.v + 0.2 && top(h.z) > h.v + 0.2); o.deco?.(W); for (const h of W.H) ychPane(K, W.F, W.o, h);
    }
  }
}

// ---- shaped gables ------------------------------------------------------------------------------------------
// A gable over a..z at n, its foot at y and h tall, with a coping `g` wide in another colour, which is a slab behind its face, and (unless `roof` is null) a pitched roof behind it back to n1, whose own back is a wall with `shut`.
// A gable's window made small enough, about the middle of its sill, that its case and its head stay under the outline `top`. One too small to be a window is left out.
export function ychWithin(K: YchKit, h: YchHole, top: (t: number) => number): YchHole[] {
  const m = (h.a + h.z) / 2, round = h.k === "o", arch = h.k === "a" || h.k === "b", head = K.era === 0 && h.k !== "s" ? 0.34 : 0.1;
  for (let e = 1; (h.z - h.a) * e > 0.5; e -= 0.06) {
    const r = (h.z - h.a) / 2 * e, v = h.u + (h.v - h.u) * e, y = round ? (h.u + v) / 2 : v, R = arch || round ? r + 0.2 : r + 0.1, up = round ? R : arch ? r * (h.k === "b" ? 0.84 : 1) + 0.2 : head;
    const P = arch || round ? [0, 0.5, 0.87, 1].map((c) => [c * R, y + Math.sqrt(1 - c * c) * up]) : [[R, v], [R + (head > 0.2 ? 0.12 : 0), v + up]];
    if (P.every(([x, q]) => top(m - x) > q && top(m + x) > q)) return [{ ...h, a: m - r, z: m + r, v }];
  }
  return [];
}

// ---- round parts, chimneys, dormers, bays --------------------------------------------------------------------
// The front door, with its steps and path, and a lamp beside it.
export function ychDoor(K: YchKit) {
  const { b, s, E, F } = K, m = s.mark(), old = b.year < 1945; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); return; }
  drawEntry(s, b, { stone: K.stone, wood: old ? K.bar : K.bar, wall: K.deep, hood: b.model % 3 === 0 && old, head: old && b.model % 3 ? 1 : 0, headC: K.trim }); s.fineFrom(m + 30);
  if (E.kind !== ENTRY.porch) kitFine(K, () => { const t = K.q0 - 0.12, y = E.sill + 1.75; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, 0.13, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); sbQ(F, t - 0.11, t + 0.11, 0.14, y + 0.3, y + 0.37, YCH_IRON); });
}
export type YcsP = readonly [t: number, y: number];
const YCS_BRICK = sbVar(FACADE.VICT_PLAIN, 0);   // (a plain piece of a sash's glass, lit warm after dark)

// ---- walls --------------------------------------------------------------------------------------------
// A convex outline filled in a plain colour, or in brick (`tex`).
export function ycsPoly(F: SbFace, P: readonly YcsP[], o: number, c: number, tex = false) {
  const { s } = F; for (let i = 1; i + 1 < P.length; i++) {
    const T = [P[0], P[i], P[i + 1]], m = s.mark(); sbTri(F, [T[0][0], o, T[0][1]], [T[1][0], o, T[1][1]], [T[2][0], o, T[2][1]], [0, 1, 0], c);
    if (tex) ycsMap(s, m, T.map(([t, y]) => [t / 3.4, y / 3.4]), YCS_BRICK);
  }
}
// The picture on the triangle written since mark m, by its corners' places in a tile.
export function ycsMap(s: Batch, m: number, uv: readonly (readonly number[])[], tile: number) { const A = s.view().aux; if (A && s.mark() === m + 3) uv.forEach(([u, v], i) => { A[(m + i) * 3] = u; A[(m + i) * 3 + 1] = v; A[(m + i) * 3 + 2] = tile; }); }
export const ycsBrick = (F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, o = 0) => { if (t1 - t0 > 0.012 && y1 - y0 > 0.012) sbQ(F, t0, t1, o, y0, y1, c, YCS_BRICK, t0 / 3.4, (t1 - t0) / 3.4, y0 / 3.4, (y1 - y0) / 3.4); };

// ---- windows --------------------------------------------------------------------------------------------
export type YcsShape = "flat" | "seg" | "round" | "point";
// The top of an opening from its left shoulder to its right one, its tip at y1: where it springs and the points between.
export function ycsCrown(m: number, w: number, y1: number, shape: YcsShape, grow = 0, n = 6): { ys: number; P: YcsP[] } {
  const h = w / 2 + grow, rise = shape === "flat" ? 0 : shape === "seg" ? w * 0.2 : shape === "round" ? w / 2 : w * 0.78, ys = y1 - rise, r = rise + grow;
  if (shape === "flat") return { ys, P: [[m - h, y1 + grow], [m + h, y1 + grow]] };
  if (shape === "point" && n < 6) return { ys, P: [[m - h, ys], [m - h * 0.7, ys + r * 0.62], [m, ys + r], [m + h * 0.7, ys + r * 0.62], [m + h, ys]] };
  if (shape === "point") return { ys, P: [[m - h, ys], [m - h * 0.82, ys + r * 0.5], [m - h * 0.46, ys + r * 0.82], [m, ys + r], [m + h * 0.46, ys + r * 0.82], [m + h * 0.82, ys + r * 0.5], [m + h, ys]] };
  const g = shape === "seg" ? Math.min(n, 4) - (n < 6 ? 1 : 0) : n; return { ys, P: Array.from({ length: g + 1 }, (_, i): YcsP => { const f = shape === "seg" ? i / g : 0; return shape === "seg" ? [m - h + 2 * h * f, ys + r * (1 - (2 * f - 1) ** 2)] : [m - Math.cos(Math.PI * i / g) * h, ys + Math.sin(Math.PI * i / g) * r]; }) };
}
export type YclP = readonly [p: number, n: number, y: number];
export type YclLine = readonly (readonly [at: number, y: number])[];
export interface YclKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; top: number; n1: number;   // (top: the walls' top. n1: where the back wall stands)
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a terrace may stand out over the slope
  wall: number; roof: number; clay: number; trim: number; tile: number; paint: number; frame: number;   // (clay: the second brick, of foundations and patterns. tile: glazed)
}
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const YCL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and a bar across at the share `cross` of its height.
export function yclGlass(K: YclKit, A: YclP, B: YclP, C: YclP, D: YclP, n: number, h: SbP3, cross = 0, bar = K.frame) {
  const l = Math.hypot(...h), mix = (a: YclP, b: YclP, u: number): YclP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], off = (q: YclP, k: number): YclP => [q[0] + h[0] / l * k, q[1] - h[1] / l * k, q[2] + h[2] / l * k], m = Math.min(3, Math.ceil(n / 2));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = YCL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1], a = mix(A, B, i / m), b = mix(A, B, (i + 1) / m), c = mix(D, C, (i + 1) / m), e = mix(D, C, i / m); K.s.aux.set(K.cell++ + gu, gv, gt);
    if (c[2] - b[2] > 0.05) hillLit(K, a, b, c, h, 0xffffff); if (e[2] - a[2] > 0.05) hillLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1); const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: YclP, b: YclP, c: YclP, e: YclP, o: number) => sbSlope(K.F, hillPt(off(a, o)), hillPt(off(b, o)), hillPt(off(c, o)), hillPt(off(e, o)), h, bar);
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = mix(A, B, u), e = mix(D, C, u); if (e[2] - a[2] > 0.3) q(a, mix(A, B, v), mix(D, C, v), e, 0.03); }
    if (cross) { const u = cross + 0.1 / Math.max(1, D[2] - A[2]); q(mix(A, D, cross), mix(B, C, cross), mix(B, C, u), mix(A, D, u), 0.05); }
  });
}
// The line of an arch from (a, y) to (b, y), round or pointed, in four stretches.
export const yclBow = (a: number, b: number, y: number, rise: number, point = false): [number, number][] => { const m = (a + b) / 2, h = (b - a) / 2; return point ? [[a, y], [a + h * 0.42, y + rise * 0.68], [m, y + rise], [b - h * 0.42, y + rise * 0.68], [b, y]] : [0, 1, 2, 3, 4].map((i): [number, number] => [m - Math.cos(i * Math.PI / 4) * h, y + Math.sin(i * Math.PI / 4) * rise]); };
// An upright shape on a side under such a line, `o` proud of it: a flat colour, or K's glass.
export function yclPanel(K: YclKit, F: SbFace, t0: number, t1: number, y0: number, line: YclLine, o: number, c: number | null) {
  const y = line[0][1], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([line[0][0], o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = YCL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => { K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1); });
}
// A window on a side: a sheet of glass with `n` panes across in a frame, under a flat head, a round one or a pointed one, and a sill of the trim's colour. 2 triangles from afar.
export type YclHead = "flat" | "round" | "point";
export function yclWin(K: YclKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, head: YclHead = "flat", n = 2, trim = K.trim) {
  const F = hillSide(K, side, pos), w = t1 - t0; if (w < 0.3 || y1 - y0 < 0.3) return; if (w < 0.85) n = 1;
  if (head === "flat") {
    const [gu, gv, gt] = YCL_PANES[1], u = K.cell++ + gu; sbQ(F, t0, t1, 0.055, y0, y1, 0xffffff, gt, u, 0, gv, 0);
    kitFine(K, () => { sbQ(F, t0 - 0.1, t1 + 0.1, 0.04, y0 - 0.1, y1 + 0.1, K.frame); if (side === 0) sbQ(F, t0 - 0.2, t1 + 0.2, 0.05, y1 + 0.1, y1 + 0.34, trim); });
  } else {
    const p = head === "point", r = Math.min(p ? w * 0.75 : w / 2, (y1 - y0) * 0.5), y = y1 - r; yclPanel(K, F, t0, t1, y0, yclBow(t0, t1, y, r, p), 0.055, null);
    kitFine(K, () => yclPanel(K, F, t0 - 0.15, t1 + 0.15, y0 - 0.1, yclBow(t0 - 0.15, t1 + 0.15, y, r + (p ? 0.24 : 0.15), p), 0.04, trim));
  }
  kitFine(K, () => { for (let i = 1; i < n; i++) { const t = t0 + w * i / n; sbQ(F, t - 0.04, t + 0.04, 0.068, y0, head === "flat" ? y1 : y1 - 0.12, K.frame); } if (side === 0 && head === "flat" && n < 4 && y1 - y0 > 1) { const m = y0 + (y1 - y0) * 0.5; sbQ(F, t0, t1, 0.08, m, m + 0.08, K.frame); } });
}

// ---- roofs and gables ----------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from.
export function yclSlab(K: YclKit, q: readonly YclP[], th: number, c: number, far = "02", near = "13", under = shade(c, 0.5)) {
  const F = K.F, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2, edge = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], shade(c, 0.76)); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); edge(far); kitFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], under); edge(near); });
}
// How wide such a thing is at y.
export const yclWide = (prof: YclLine, y: number) => { for (let i = 0; i + 1 < prof.length; i++) { const [r, a] = prof[i], [q, b] = prof[i + 1]; if (y <= b) return r + (q - r) * Math.max(0, (y - a) / (b - a)); } return prof[prof.length - 1][0]; };
