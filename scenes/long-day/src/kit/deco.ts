// What the deco style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/deco/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { lerpColor, shade } from "../colour.ts";
import { FACADE } from "../facadetiles.ts";
import { SB_G, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbPic, sbPlain, sbQ, sbRoof, sbSlope, sbTri, sbWall } from "../streetblocks.ts";
import { entryOf } from "../streetdoors.ts";
import { kitFineIn } from "./kit.ts";
import { towerFlush } from "./tower.ts";

export const phLum = (c: number) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
export interface PhKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; D: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];   // the stretch of the front (t) and the height the entrance takes
  floor: number;                    // the ground floor's own floor, at the door's sill
  cell: number; frame: number;      // the next window's room, and the window frames' colour
  pier: number; dark: number;       // the colours of the piers and of what lies between them
  lit: number;                      // the colour of the head's lit line, or -1
}
export function phStart(b: Building, s: Batch, rnd: Rand, lit = false): PhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), D = b.door - b.a0, pale = phLum(b.wall) > 120;
  const keep: PhKit["keep"] = E ? [Math.min(E.keep[0], b.door - E.lane - 0.13) - b.a0, Math.max(E.keep[1], b.door + E.lane + 0.13) - b.a0, E.top + 0.56] : [D - 0.9, D + 0.9, SB_G + 3];
  const pier = M(64) < 0.45 ? b.wall : Math.abs(phLum(b.trim) - phLum(b.wall)) > 45 ? b.trim : shade(b.wall, pale ? 1.06 : 1.5);
  const dark = [shade(b.wall, pale ? 0.62 : 0.72), lerpColor(b.accent, b.wall, 0.25), pale ? 0x3a3f49 : lerpColor(b.wall, 0xf2ead6, 0.75)][Mi(65, 3)];
  return { b, s, rnd, M, Mi, R, F, w: F.L, D, fr: sbFronts(b), E, keep, floor: E ? E.sill : SB_G + 0.02, cell: Math.floor(rnd() * 40), frame: [b.trim, 0x2e3036, 0xefe6d2][Mi(66, 3)], pier, dark, lit: lit && M(67) < 0.55 ? lerpColor(b.accent, 0xffe9b0, 0.35) : -1 };
}
// How high a ground floor of `h` has to be over this entrance.
export const phY1 = (K: PhKit, h: number) => Math.max(SB_G + h, (K.E ? K.E.top : SB_G + 2.6) + 0.75);

// ---- pieces ----------------------------------------------------------------------------------------------
// sbBar of which only a front over 0.5 m each way is seen from afar.
export function phBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(t1 - t0, y1 - y0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// A wall in the texture of what it is made of, in upright strips that keep inside the tile's edges, where the atlas's next tile would show.
export function phSkin(F: SbFace, y0: number, y1: number, c: number, mat: Material, o = 0, t0 = 0, t1 = F.L) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const n = Math.ceil((t1 - t0) / 6), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// Half an ellipse standing on y, and a disc.
export function phFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, n = 4) {
  const P = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * h]; for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
// A window on a wall. `head`: over it nothing (0), a lintel (1) or a low arch (2).
export interface PhPane { head?: number; hc?: number; frame?: number; sill?: boolean; shut?: number }
export function phPane(K: PhKit, F: SbFace, t: number, y: number, w: number, h: number, crop: SbCrop, q: PhPane = {}) {
  const a = t - w / 2, e = t + w / 2, f = 0.08, hc = q.hc ?? K.b.trim, y2 = y + h + f; sbPic(F, a, e, 0.034, y, y + h, crop, 0xffffff, K.cell++, Math.floor(y / 3));
  kitFineIn(F.s, () => {
    sbQ(F, a - f, e + f, 0.022, y - f, y2, q.frame ?? K.frame); if (q.sill !== false) sbQ(F, a - 0.2, e + 0.2, 0.028, y - f - 0.17, y - f, hc);
    if (q.head === 1) sbQ(F, a - 0.2, e + 0.2, 0.028, y2, y2 + 0.28, hc); if (q.head === 2) phFan(F, t, y2, w / 2 + 0.18, Math.min(0.45, w * 0.32), 0.028, hc);
    if (q.shut !== undefined) for (const x of [a - f - 0.42, e + f + 0.02]) sbQ(F, x, x + 0.4, 0.03, y - 0.04, y + h + 0.04, q.shut);
  });
}
export const phRow = (K: PhKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, crop: SbCrop, q: PhPane = {}) => { const p = (t1 - t0) / n; if (q.shut !== undefined && p < w + 1.05) q = { ...q, shut: undefined }; for (let i = 0; i < n; i++) phPane(K, F, t0 + p * (i + 0.5), y, Math.min(w, p - 0.35), h, crop, q); };
// A shaped parapet or a gable: the wall over y0 under the outline `pts` ([t, y] from left to right; two points at one t are a step), edged in `cope`.
export type PhPts = readonly (readonly [t: number, y: number])[];
export function phCrest(F: SbFace, pts: PhPts, y0: number, c: number, cope: number, th = 0.4, o = 0.012) {
  const s = F.s;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.02) { if (Math.abs(h1 - h0) > 0.01) kitFineIn(s, () => sbWall(F, t0, -th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.86))); continue; }
    sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, h1], [t0, o, h0], [0, 1, 0], c);
    kitFineIn(s, () => {
      sbSlope(F, [t0, o + 0.07, h0 - 0.18], [t1, o + 0.07, h1 - 0.18], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 1, 0], cope); sbSlope(F, [t0, o + 0.07, h0], [t1, o + 0.07, h1], [t1, -th, h1], [t0, -th, h0], [0, 0, 1], shade(cope, 1.05));
      sbSlope(F, [t0, -th, y0], [t1, -th, y0], [t1, -th, h1], [t0, -th, h0], [0, -1, 0], shade(c, 0.8));
    });
  }
  const a = pts[0], z = pts[pts.length - 1]; kitFineIn(s, () => { if (a[1] > y0 + 0.02) sbWall(F, a[0], -th, a[0], o, -1, 0, y0, a[1], shade(c, 0.86)); if (z[1] > y0 + 0.02) sbWall(F, z[0], -th, z[0], o, 1, 0, y0, z[1], shade(c, 0.86)); });
}

// ---- walls -----------------------------------------------------------------------------------------------
export const phEven = (t0: number, t1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => t0 + (t1 - t0) * i / n);
// A flat roof on R at y inside a parapet `ph` tall along its sides and its back, and along its front too with `front`: a head stands there otherwise.
export function phRoof(K: PhKit, R: SbRect, y: number, ph: number, c: number, front = false, in0 = 0) {   // (`in0`: how far back from the front its sheet starts)
  sbRoof(K.b, K.s, in0 ? { ...R, n0: R.n0 + in0 } : R, y, 0, c); if (!ph) return; const cap = shade(c, 0.86);
  for (const k of [1, 2, 3]) { const F = sbFace(K.b, K.s, R, k), e = k === 3 ? 0.03 : 0.48, z = k === 3 ? F.L - 0.03 : F.L, o = -0.028; kitFineIn(K.s, () => { sbQ(F, e, z, o, y, y + ph, c); sbWall(F, e, o - 0.22, z, o - 0.22, 0, -1, y, y + ph, shade(c, 0.8)); sbFlat(F, e, z, o - 0.22, o, y + ph - (k === 3 ? 0.012 : 0), cap); }); }
  if (front) { const F = sbFace(K.b, K.s, R, 0); sbQ(F, 0, F.L, 0, y, y + ph, c); kitFineIn(K.s, () => { sbWall(F, 0, -0.25, F.L, -0.25, 0, -1, y, y + ph, shade(c, 0.8)); sbFlat(F, 0, F.L, -0.25, 0, y + ph, cap); for (const [t, d] of [[0, -1], [F.L, 1]] as const) sbWall(F, t, -0.47, t, 0, d, 0, y, y + ph, c); }); }
}

// ---- curves ----------------------------------------------------------------------------------------------
// A line of points (t, o) along a face, from left to right as the viewer sees it.
export type PhPath = readonly (readonly [t: number, o: number])[];
// A level sheet from a point to a path.
export const phLid = (F: SbFace, P: PhPath, t: number, o: number, y: number, c: number, up = 1) => { for (let i = 0; i + 1 < P.length; i++) sbTri(F, [t, o, y], [...P[i], y], [...P[i + 1], y], [0, 0, up], c); };
export type PkWin = readonly [tile: number, x0: number, x1: number];   // a tile's window column, by its pixels
export interface PkKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; fr: number[]; cell: number;
  con: number;    // the colour that stands out from the wall
  mass: number;   // a quiet colour that stands out from it, for whole piers, towers and ground floors
  own: number;    // the wall's own, a tone off
  neon: number;   // what a lit line shines in
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only the front stays afar, and that only when it is 0.5 m or more both ways.
export function pkBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}

// ---- round work ----------------------------------------------------------------------------------------
// An arc of upright flat faces about (tc, oc), radius r, from angle a0 to a1 (0 along the front, a quarter turn out to the street).
export function pkArc(F: SbFace, tc: number, oc: number, r: number, a0: number, a1: number, n: number, y0: number, y1: number, c: number, win: PkWin | null = null, floors = 1, cell = 0) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, z = a0 + (a1 - a0) * (i + 1) / n, m = (a + z) / 2, u = win ? (win[2] - win[1]) / 128 : 0;
    sbWall(F, tc + Math.cos(a) * r, oc + Math.sin(a) * r, tc + Math.cos(z) * r, oc + Math.sin(z) * r, Math.cos(m), Math.sin(m), y0, y1, c, win ? win[0] : -1, win ? cell + i + win[1] / 128 : 0, u, 0, win ? floors : 0);
  }
}
// One end of a front rounded off (end 0 at a0, 1 at a1), to a radius r. The box is parted in two round the quarter circle.
export interface PkCut { end: 0 | 1; r: number }
export function pkBoxes(K: PkKit, R: SbRect, y0: number, y1: number, c: number, rec: number, floors: number, cut: PkCut | null, ground = false) {
  const { b, s, fr } = K, put = ground ? (P: SbRect, k: number[]) => sbGround(b, s, P, y0, y1, c, k, rec) : (P: SbRect, k: number[]) => sbBody(b, s, P, y0, y1, c, k, rec, FACADE.PUNCHED, floors);
  if (!cut) { put(R, fr); return; }
  put(cut.end ? { ...R, a1: R.a1 - cut.r } : { ...R, a0: R.a0 + cut.r }, fr.filter((q) => q !== cut.end + 1));
  sbBody(b, s, { ...R, n0: R.n0 + cut.r, ...(cut.end ? { a0: R.a1 - cut.r } : { a1: R.a0 + cut.r }) }, y0, y1, c, fr.filter((q) => q === cut.end + 1), rec);
}
// The straight parts of the street fronts.
export function pkFaces(K: PkKit, R: SbRect, cut: PkCut | null = null): SbFace[] {
  return K.fr.map((q) => {
    if (!cut) return sbFace(K.b, K.s, R, q);
    const F = sbFace(K.b, K.s, q === 0 ? (cut.end ? { ...R, a1: R.a1 - cut.r } : { ...R, a0: R.a0 + cut.r }) : q === cut.end + 1 ? { ...R, n0: R.n0 + cut.r } : R, q);
    if (q === 0) { if (cut.end) F.c1 = false; else F.c0 = false; } else if (q === cut.end + 1) F.c0 = false;
    return F;
  });
}
export interface PtKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  pale: number; dark: number;   // the lighter and the darker of the building's masonry colours
  gold: number;                 // its gilding, tinted by its accent
  glow: number;                 // what its lit line shines in
  flip: boolean;                // whether a lopsided design is turned round
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only a broad front stays afar. One with its back in from the wall's face is a parapet, and has an inner side.
export function ptBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  if (back < 0) { if (t0 < 0.02 && !F.c0) t0 = 0.03; if (t1 > F.L - 0.02 && !F.c1) t1 = F.L - 0.03; }   // (Its ends stand clear of the party wall's.)
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); if (back < 0 && rest.includes("t")) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.85)); F.s.fineFrom(n);
}
// A face of a box, whose bars turn each corner that is clear of a neighbour.
export function ptFace({ b, s }: PtKit, R: SbRect, q: number): SbFace {
  const F = sbFace(b, s, R, q); if (q === 0 || q === 3) { F.c0 = !towerFlush(b, R, 0); F.c1 = !towerFlush(b, R, 1); } return F;
}
