// What the metro style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/metro/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbBase, SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry, EntryInk } from "../streetdoors.ts";
import { lerpColor, shade } from "../colour.ts";
import { FACADE } from "../facadetiles.ts";
import { SB_G, SB_OVER, SB_TWO, sbArch, sbBar, sbBase, sbBrackets, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbPlain, sbQ, sbRoof, sbRound, sbShopGlass, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { houseSeg } from "./house.ts";

export type MrPath = readonly (readonly [t: number, o: number])[];
export interface MrKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];    // the stretch of the front (t) and the height the entrance takes
  y: number[]; top: number;          // each storey's floor, the first at the door's sill, then the top of the wall
  clear?: number;                    // the foot of the cornice, which the heads of the windows under it keep below
  frame: number; cell: number;       // the window frames' colour, and the next window's room
}
// `hs`: the storeys' heights from the ground up, the last one for all the rest.
export function mrStart(b: Building, s: Batch, rnd: Rand, hs: readonly number[]): MrKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), y = [E ? E.sill : SB_G + 0.02];
  for (let i = 0; i < b.floors; i++) y.push(y[i] + hs[Math.min(i, hs.length - 1)]);
  const d = b.door - b.a0, keep: MrKit["keep"] = E ? [Math.min(E.keep[0], b.door - E.lane - 0.13) - b.a0, Math.max(E.keep[1], b.door + E.lane + 0.13) - b.a0, E.top + 0.56] : [d - 0.9, d + 0.9, SB_G + 3];
  return { b, s, rnd, M, Mi, R, F, w: F.L, fr: sbFronts(b), E, keep, y, top: y[b.floors], frame: [b.trim, 0x2e2c2a, 0xe6dfcf][Mi(60, 3)], cell: Math.floor(rnd() * 40) };
}
// The stretches of the ground floor beside the entrance that have room for a window, `e` in from the ends, the widest first.
export const mrRooms = (K: MrKit, e = 0.3, min = 1.15) => ([[e, K.keep[0] - 0.17], [K.keep[1] + 0.17, K.w - e]] as [number, number][]).filter(([a, c]) => c - a > min).sort((p, q) => Math.round((q[1] - q[0] - p[1] + p[0]) * 100));
// Draws t0..t1 of something along the front's foot, up to y1, in the pieces that leave the entrance's stretch free.
export function mrSplit(K: MrKit, F: SbFace, y0: number, y1: number, draw: (t0: number, t1: number, y0: number, y1: number) => void) {
  const k0 = K.keep[0] - 0.01, k1 = K.keep[1] + 0.01, ky = K.keep[2];
  if (F.which || y0 >= ky) { draw(0.012, F.L - 0.012, y0, y1); return; }
  if (k0 > 0.1) draw(0.012, k0, y0, Math.min(y1, ky)); if (K.w - k1 > 0.1) draw(k1, K.w - 0.012, y0, Math.min(y1, ky));
  if (y1 > ky + 0.01) draw(0.012, K.w - 0.012, ky, y1);
}

// ---- pieces ------------------------------------------------------------------------------------------
// A cornice or a band along a path, `proj` out from it, its corners mitred.
export function mrCrown(F: SbFace, P: MrPath, y0: number, y1: number, proj: number, c: number) {
  if (F.c0 || F.c1) proj = Math.min(proj, SB_OVER);
  const m0 = F.c0 ? -proj : 0.015, m1 = F.c1 ? F.L + proj : F.L - 0.015;
  const n = P.length - 1, N = P.slice(1).map(([t, o], i) => { const L = Math.hypot(t - P[i][0], o - P[i][1]); return [(P[i][1] - o) / L, (t - P[i][0]) / L]; });
  const Q = P.map(([t, o], i): [number, number] => {
    const [a, d] = N[Math.max(0, i - 1)], [e, f] = N[Math.min(n - 1, i)], k = proj / (1 + a * e + d * f), x = t + (a + e) * k;
    return [i === 0 && t < 0.02 ? m0 : i === n && t > F.L - 0.02 ? m1 : Math.max(m0, Math.min(m1, x)), Math.min(F.high, o + (d + f) * k)];
  });
  const lid = (y: number, up: number, col: number) => { for (let i = 0; i < n; i++) sbSlope(F, [...Q[i], y], [...Q[i + 1], y], [...P[i + 1], y], [...P[i], y], [0, 0, up], col); };
  for (let i = 0; i < n; i++) sbWall(F, ...Q[i], ...Q[i + 1], N[i][0], N[i][1], y0, y1, c);
  if (proj <= 0.1) return;
  const m = F.s.mark(); lid(y1, 1, shade(c, 1.04)); lid(y0, -1, shade(c, 0.6));
  sbWall(F, P[0][0], P[0][1], Q[0][0], Q[0][1], -1, 0, y0, y1, shade(c, 0.85)); sbWall(F, P[n][0], P[n][1], Q[n][0], Q[n][1], 1, 0, y0, y1, shade(c, 0.85)); F.s.fineFrom(m);
}
export const mrFlat = (F: SbFace): MrPath => [[0, 0], [F.L, 0]];
// The panes of sashes and casements, one of a kind's by its tenant, and a wall's plain colour beside its pattern.
export const MR_SASH: SbCrop[] = [[FACADE.VICT_SASH, 44, 24, 84, 98], [sbVar(FACADE.VICT_SASH, 1), 44, 24, 84, 98], [FACADE.BRICK, 42, 30, 86, 92], [sbVar(FACADE.VICT_SASH, 2), 48, 24, 80, 96]];
// `head`: over it nothing (0), a flat lintel (1), a hood on the wall (2), a low arch (3), a pediment (4) or a keystone (5). `round`: it is round-topped.
export interface MrWin { head?: number; hc?: number; sill?: boolean; frame?: number; crops?: SbCrop[]; round?: boolean; pair?: number; plain?: boolean }
export function mrWin(K: MrKit, F: SbFace, t: number, y: number, w: number, h: number, q: MrWin = {}) {
  if (K.clear && y < K.clear - 0.9) {   // (a window that would reach the cornice loses its hood, and then some of its height)
    const lift = q.round ? w / 2 + 0.22 : 0.09, hood = q.round ? 0 : [0, 0.3, 0.32, Math.min(0.5, w * 0.36), 0.52, 0.42][q.head ?? 0]; if (y + h + lift + hood > K.clear) q = { ...q, head: 0 };
    h = Math.min(h, K.clear - 0.03 - lift - y);
  }
  const a = t - w / 2, e = t + w / 2, f = 0.09, hc = q.hc ?? K.b.trim, c = q.frame ?? K.frame, C = q.crops ?? MR_SASH, n = q.pair ?? 1, r = w / 2, yt = y + h;
  if (K.b.done.includes("bricked") && F.which !== 0 && K.rnd() < 0.3) { sbQ(F, a, e, 0.022, y, yt, shade(K.b.wall, 0.8)); return; }
  const m0 = K.s.mark(); sbQ(F, a - f, e + f, 0.022, y - f, yt + (q.round ? 0 : f), c);
  if (q.round) mrFan(F, t, yt, r - 0.02, r - 0.02, 0.034, 0x2c3b52); K.s.fineFrom(m0);
  for (let i = 0; i < n; i++) sbPic(F, a + (w * i) / n + (i ? 0.05 : 0), a + (w * (i + 1)) / n - (i < n - 1 ? 0.05 : 0), 0.034, y, yt, C[Math.floor(K.rnd() * C.length)], 0xffffff, K.cell++, Math.floor(y / 2.7));
  const m = K.s.mark(), y2 = yt + f; if (q.round) { mrFan(F, t, yt, r + f + 0.13, r + f + 0.13, 0.018, hc); mrFan(F, t, yt, r + f, r + f, 0.026, c); }
  if (q.sill) sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y - f - 0.17, y - f, hc);
  if (q.round || !q.head) { /* nothing over it */ }
  else if (q.head === 1) sbQ(F, a - f - 0.14, e + f + 0.14, 0.028, y2, y2 + 0.3, hc);
  else if (q.head === 2) sbBar(F, a - f - 0.145, e + f + 0.145, y2 + 0.05, y2 + 0.32, 0.2, hc, 0, "feu");   // (its ends clear of the sides of a bracket)
  else if (q.head === 3) mrFan(F, t, y2, r + f + 0.14, Math.min(0.5, w * 0.36), 0.028, hc);
  else if (q.head === 4) { sbBar(F, a - f - 0.16, e + f + 0.16, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - f - 0.16, 0.13, y2 + 0.14], [e + f + 0.16, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.52], [0, 1, 0], hc); }
  else { sbQ(F, a - f - 0.1, e + f + 0.1, 0.028, y2, y2 + 0.24, hc); sbQ(F, t - 0.13, t + 0.13, 0.036, y2 - 0.05, y2 + 0.42, shade(hc, 1.06)); }
  K.s.fineFrom(m);
}
// sbBar for a band or a ledge too thin to see from afar.
export function mrBand(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") { const m = F.s.mark(); sbBar(F, t0, t1, y0, y1, out, c, back, parts); F.s.fineFrom(m); }
// Half an ellipse standing on y.
export function mrFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number) {
  const P = [[-1, 0], [-0.72, 0.69], [0, 1], [0.72, 0.69], [1, 0]].map(([u, v]) => [t + u * r, o, y + v * h] as const);
  for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c);
}
export const mrRow = (K: MrKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: MrWin = {}) => { for (let i = 0; i < n; i++) mrWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, Math.min(w, (t1 - t0) / n - 0.34), h, q); };
// The end of a front that turns no corner, from o0 to o1 out, where a gap or the yard behind a side street shows it.
export function mrEnds(b: Building, F: SbFace, y0: number, y1: number, o0: number, o1: number, c: number) {
  if (!F.c0 && (F.which || b.flank[0] === "gap")) sbWall(F, 0.004, o0, 0.004, o1, -1, 0, y0, y1, c);
  if (!F.c1 && (F.which || b.flank[1] === "gap")) sbWall(F, F.L - 0.004, o0, F.L - 0.004, o1, 1, 0, y0, y1, c);
}
// An entrance. From afar it is its leaf and frame, which drawEntry draws first (30 vertices), and a ramp for a tall flight, which is hidden in the steps.
export function mrEntry(s: Batch, b: Building, ink: EntryInk) {
  const E = entryOf(b)!, w = E.way; if (E.kind === ENTRY.stoop && w && E.steps > 3) {
    const F = sbFace(b, s, sbLot(b), 0), d = b.door - F.a, l = E.lane - 0.08, y = E.sill - 0.2, o = E.out - 0.02, c = shade(ink.stone ?? b.trim, 0.8);
    sbSlope(F, [d - l, 0, y], [d + l, 0, y], [d + l, o, SB_G], [d - l, o, SB_G], [0, 1, 1], c); for (const k of [-1, 1]) sbTri(F, [d + k * l, 0, y], [d + k * l, 0, SB_G], [d + k * l, o, SB_G], [k, 0, 0], shade(c, 0.88));
  }
  const m = s.mark(); drawEntry(s, b, ink); s.fineFrom(m + 30);
}
// A flat roof (sbRoof) whose parapet, all but the roof itself (6 vertices), is left out from afar. `tall`: the parapet's front (6 more) stays,
// as does a sheet inside it along each side on a street.
export function mrRoof(b: Building, s: Batch, R: SbRect, y: number, ph: number, c: number, tall = false) {
  const m = s.mark(); sbRoof(b, s, R, y, ph, c); s.fineFrom(m + (tall ? 12 : 6));
  if (tall) for (const q of sbFronts(b)) if (q) { const F = sbFace(b, s, R, q); sbQ(F, 0.3, F.L - 0.3, -0.12, y, y + ph - 0.02, c); }
}
// Brackets under a tenement's cornice, each a console that tapers down to the wall.
function mrBrackets(F: SbFace, y: number, h: number, out: number, n: number, c: number) {
  for (let i = 0; i < n; i++) {
    const t = 0.35 + ((F.L - 0.7) * i) / (n - 1), y0 = y - h; sbSlope(F, [t - 0.12, 0.09, y0], [t + 0.12, 0.09, y0], [t + 0.12, out, y], [t - 0.12, out, y], [0, 1, 0], c);
    for (const k of [-1, 1]) sbTri(F, [t + k * 0.12, 0.05, y0], [t + k * 0.12, 0.05, y], [t + k * 0.12, out, y], [k, 0, 0], shade(c, 0.9));
  }
}
// A cornice of pressed metal or stone at the head of a wall, its top at y, along a path. `kind`: brackets under a deep
// lid (0), square blocks (1), a classical one over dentils (2) or courses of brick (3).
export function mrCornice(K: MrKit, F: SbFace, P: MrPath, y: number, kind: number, c: number, big = 1) {
  if (kind === 3) { for (const [i, o] of [0.06, 0.13, 0.2].entries()) mrCrown(F, P, y - 0.54 + i * 0.18, y - 0.36 + i * 0.18, o, i === 2 ? c : shade(K.b.wall, 0.8)); return; }
  const h = (kind === 2 ? 0.75 : 1) * big, out = (kind === 2 ? 0.62 : 0.55) * big, lid = 0.26 * big;
  const m0 = K.s.mark(); mrCrown(F, P, y - h, y - h + 0.12, 0.1, c); K.s.fineFrom(m0); mrCrown(F, P, y - h + 0.12, y - lid, 0.05, shade(c, 0.86)); mrCrown(F, P, y - lid, y, out, c);
  // (Only what faces the street has them, and a side street's front only the big ones.)
  const seg = P.slice(1).map((q, i) => houseSeg(F, P[i][0], P[i][1], q[0], q[1])).filter((G) => G.L > 0.8 && Math.abs(G.da * F.da + G.dn * F.dn) > 0.99), m = K.s.mark();
  if (big > 1.2 && kind !== 2) for (const G of seg) mrBrackets(G, y - lid - 0.002, (h - lid) * (kind ? 0.66 : 0.95), out * (kind === 1 ? 0.6 : 0.78), Math.max(2, Math.round(G.L / (kind ? 1.5 : 1.05))), shade(c, kind === 1 ? 0.95 : 1));
  else if (kind !== 2) for (const G of seg) sbBrackets(G, y - lid - 0.002, (h - lid) * (kind ? 0.66 : 0.95), out * (kind === 1 ? 0.6 : 0.78), Math.max(2, Math.round(G.L / (kind ? 1.5 : 1.05))), shade(c, kind === 1 ? 0.95 : 1));
  else if (!F.which) for (const G of seg) { const n = Math.round((G.L - 0.2) / 0.62); for (let i = 0; i < n; i++) { const t = 0.12 + ((G.L - 0.24) * (i + 0.5)) / n; sbQ(G, t - 0.14, t + 0.14, 0.2, y - lid - 0.2, y - lid - 0.002, c); } }
  K.s.fineFrom(m);
}
export const mrInk = (b: Building, k: number) => [b.trim, shade(b.wall, 1.2), shade(b.wall, 0.66), lerpColor(b.wall, 0xd8cdb8, 0.55)][k];

// ---- near and far -------------------------------------------------------------------------------------
// What a building keeps past Batch.fineFrom's distance is its boxes, its glass, its roof line and its broad bands. A wall with
// openings through it goes, since the box behind it has its colour and the glass stands before that. These draw the kit's pieces that way.
// sbBar: its front stays, unless it is a line under about 0.55 m, a pixel there. It takes one more part, "k", its back.
export function avBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); if (parts.includes("k")) avBack(F, y0, y1, shade(c, 0.8), back, t0, t1);
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// sbCornice: the fronts of its two members stay, which close the wall up to a roof that starts above it.
export function avCornice(F: SbFace, y: number, h: number, out: number, c: number) {
  const m = F.s.mark(); sbBar(F, 0, F.L, y - h * 0.42, y, out, c, 0, "f"); sbBar(F, 0, F.L, y - h, y - h * 0.42, out * 0.5, shade(c, 0.92), 0, "f"); const n = h > 0.59 ? F.s.mark() : m;
  sbBar(F, 0, F.L, y - h * 0.42, y, out, c, 0, "etu"); sbBar(F, 0, F.L, y - h, y - h * 0.42, out * 0.5, shade(c, 0.92), 0, "eu");
  sbWall(F, F.c0 ? 0.003 : 0.015, -0.003, F.L - (F.c1 ? 0.003 : 0.015), -0.003, 0, -1, y - h, y, shade(c, 0.8)); F.s.fineFrom(n);   // (Its back shows from a roof that lies lower.)
}
// The back of what stands over a roof's edge, at `o`: a plain wall from t0 to t1 that faces away from the street. It ends where the other front's back at a corner starts.
export function avBack(F: SbFace, y0: number, y1: number, c: number, o = 0, t0 = 0, t1 = F.L) {
  const m = F.s.mark(), e = Math.max(0, -o); sbWall(F, t0 < 0.02 ? (F.c0 ? e : 0.015) : t0, o, t1 > F.L - 0.02 ? (F.c1 ? F.L - e : F.L - 0.015) : t1, o, 0, -1, y0, y1, c); if (y1 - y0 < 0.55) F.s.fineFrom(m);
}
// A plain sheet in colour c just behind a ground floor's glass, `rec` back and up to y1, which shows once the ground floor
// before it has gone. A deeper entrance's recess has a dark one of its own, behind its back. `glass` lays a band of shop windows or panes on it, up to `head`.
export function avFar(b: Building, F: SbFace, y0: number, y1: number, rec: number, c: number, glass: SbCrop | null = null, head = 0, end = 0.02) {
  const o = -rec - 0.035, C = F.which ? null : entryCut(b), e0 = Math.max(end, F.c0 ? rec + 0.035 : 0), e1 = F.L - Math.max(end, F.c1 ? rec + 0.035 : 0), g = glass ? SB_G + head : y0;
  const cut = y0 < SB_G + 0.01 && C && C.d > rec; if (cut) sbQ(F, C.a0 - F.a, C.a1 - F.a, -C.d - 0.055, SB_G, C.y1, shade(c, 0.55));
  for (const [p, q] of cut ? [[e0, C.a0 - F.a - 0.03], [C.a1 - F.a + 0.03, e1]] : [[e0, e1]]) {
    if (q - p < 0.4) continue; if (y1 - g > 0.05) sbQ(F, p, q, o, g, y1, c);
    if (glass) for (let i = 0, n = sbRound((q - p) / 5.5, 1); i < n; i++) sbPic(F, p + (q - p) * i / n, p + (q - p) * (i + 1) / n, o, SB_G, g, glass, 0xffffff, i);
  }
}
// sbBase, with that sheet behind it. The sheet starts past the end piers, since sbBase leaves a slot beside each that shows the box.
export function avBase(b: Building, F: SbFace, K: SbBase) {
  const k = K.fill(0, 2, 0); avFar(b, F, SB_G, K.y1, K.rec, K.c, k === "shop" ? sbShopGlass(b.shop) : k === "oldshop" ? sbOldShop(b.shop) : SB_TWO, K.head, K.pier + 0.05); const m = F.s.mark(); sbBase(b, F, K); F.s.fineFrom(m);
}

// ---- pieces ------------------------------------------------------------------------------------------
// A wall's texture over t0..t1 and y0..y1. It is laid in upright strips that each keep inside the tile's edges, since the
// next tile of the atlas shows through as a pale streak wherever a tile repeats along a dark wall.
export function avSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") { sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4); return; }
  const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
export interface UwKit { b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; R: SbRect; fr: number[]; w: number; D: number; E: Entry | null; cell: number; stone: number }
export const uwTop = (F: SbFace, from: number) => F.s.fineFrom(from);   // (what was drawn since `from` is fine work)
// sbBar with its ends, top and underside as fine work, and its front too where it is a thin line. A "k" in `parts` is its back.
export function uwBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); if (parts.includes("k")) avBack(F, y0, y1, shade(c, 0.8), back, t0, t1);
  const n = Math.min(y1 - y0, t1 - t0) < 0.55 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); uwTop(F, n);
}

// ---- walls ---------------------------------------------------------------------------------------------
// A wall's texture, in upright strips that each keep inside the tile's edges, where the atlas's next tile would show.
export function uwSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  const n = Math.ceil((t1 - t0) / 5.6), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// An opening in a wall: y1 is its crown, `rise` how much of its height is an arch (0: a flat head), and what fills it.
export interface UwHole { t0: number; t1: number; y0: number; y1: number; rise: number; crop: SbCrop; tint?: number; cell?: number }
// A wall from t0 to t1 with openings side by side through it, listed from the left, each `deep`. From afar the glass alone stands
// before the box, which has the wall's colour.
export function uwHoles(F: SbFace, t0: number, t1: number, y0: number, y1: number, holes: UwHole[], c: number, mat: Material, deep: number, n = 4) {
  let at = t0; const reveal = shade(c, 0.72);
  for (const h of holes) {
    const ys = h.y1 - h.rise;
    sbPic(F, h.t0, h.t1, -deep, h.y0, h.y1, h.crop, h.tint ?? 0xffffff, h.cell ?? 0); const m = F.s.mark();
    uwSkin(F, at, h.t0, y0, y1, 0, c, mat); uwSkin(F, h.t0, h.t1, y0, h.y0, 0, c, mat); uwSkin(F, h.t0, h.t1, h.y1, y1, 0, c, mat); at = h.t1;
    if (h.rise) sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, 0, shade(c, 0.95), n);
    sbWall(F, h.t0, -deep, h.t0, 0, 1, 0, h.y0, ys, reveal); sbWall(F, h.t1, -deep, h.t1, 0, -1, 0, h.y0, ys, reveal);
    if (h.y0 > SB_G + 0.02) sbFlat(F, h.t0, h.t1, -deep, 0, h.y0, shade(c, 1.1));
    if (!h.rise) sbFlat(F, h.t0, h.t1, -deep, 0, h.y1, shade(reveal, 0.8), -1);
    uwTop(F, m);
  }
  const m = F.s.mark(); uwSkin(F, at, t1, y0, y1, 0, c, mat); uwTop(F, m);
}
// Half an ellipse standing on y, and a round plaque.
export function uwFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, to = 1) {
  const P = [[-1, 0], [-0.7, 0.71], [0, 1], [0.7, 0.71], [1, 0]].map(([u, v]): SbP3 => [t + u * r, o, y + v * h]); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, to, 0], c);
}
// A window on a wall. `head`: over it nothing (0), a lintel (1), a low arch (2), a hood on the wall (3) or a pediment (4).
export interface UwPane { head?: number; hc?: number; frame?: number; sill?: boolean; cell?: number }
export function uwPane(K: UwKit, F: SbFace, t: number, y: number, w: number, h: number, crop: SbCrop, q: UwPane = {}) {
  const a = t - w / 2, e = t + w / 2, hc = q.hc ?? K.stone, f = 0.08, y2 = y + h + f;
  if (K.b.done.includes("bricked") && K.rnd() < 0.1) { sbQ(F, a, e, 0.022, y, y + h, shade(K.b.wall, 0.78)); return; }
  sbPic(F, a, e, 0.034, y, y + h, crop, 0xffffff, q.cell ?? K.cell++, Math.floor(y / 3));
  const m = F.s.mark(); sbQ(F, a - f, e + f, 0.022, y - f, y2, q.frame ?? K.b.trim); if (q.sill !== false) sbQ(F, a - 0.2, e + 0.2, 0.028, y - f - 0.17, y - f, hc);
  if (q.head === 1) sbQ(F, a - 0.22, e + 0.22, 0.028, y2, y2 + 0.28, hc);
  if (q.head === 2) uwFan(F, t, y2, w / 2 + 0.2, Math.min(0.5, w * 0.3), 0.028, hc);
  else if (q.head === 3) uwBar(F, a - 0.24, e + 0.24, y2 + 0.05, y2 + 0.3, 0.2, hc, 0, "ftu");
  else if (q.head === 4) { uwBar(F, a - 0.24, e + 0.24, y2, y2 + 0.14, 0.16, hc, 0, "fu"); sbTri(F, [a - 0.24, 0.13, y2 + 0.14], [e + 0.24, 0.13, y2 + 0.14], [t, 0.13, y2 + 0.55], [0, 1, 0], hc); }
  uwTop(F, m);
}
