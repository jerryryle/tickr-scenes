// Building types: the shops, pavilions and workshops of Empire Point (tools/streettowns.ts), an Art Deco town.
//
// They are put together with the kit of streetblocks.ts: solid boxes with a skin on each face (SbFace) that shows. This
// file adds windows set back between piers (pkShaft), heads that stand over a roof line with a thickness and a back
// (pkSteps, pkFan, pkShape), and round work: arcs, drums and a front whose end is rounded off (PkCut).
//
// What stays past Batch.fineFrom's distance is the boxes, the glass, the window strips, the broad piers and the heads.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbRect } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { frontPt } from "./shapes.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { avBase } from "./streetavenues.ts";
import {
  SB_ARCHED, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_LOW, SB_METAL, SB_SASH, SB_THREE, SB_TWO, sbAdded, sbArch, sbBar, sbBay, sbBlock, sbBody, sbEntry, sbFace, sbFlat,
  sbFronts, sbGround, sbLot, sbModel, sbOwnEntry, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbSkin, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbVault, sbWall,
} from "./streetblocks.ts";

const PK_GLOW = -6;   // (the tile that shines after dark in its own colour)
type PkWin = readonly [tile: number, x0: number, x1: number];   // a tile's window column, by its pixels
const PK_TALL: PkWin = [FACADE.DECO, 34, 94], PK_TALL2: PkWin = [sbVar(FACADE.DECO, 1), 34, 94], PK_TWIN: PkWin = [sbVar(FACADE.DECO, 2), 26, 102], PK_WIDE: PkWin = [sbVar(FACADE.OFFICE, 3), 2, 126];
const PK_PANE: PkWin = [sbVar(FACADE.CURTAIN, 1), 0, 128], PK_SLIT: PkWin = [sbVar(FACADE.BRUTALIST, 1), 22, 60];

const PK_STEEL: SbCrop = [FACADE.VICT_MILL, 26, 42, 102, 98];   // small steel lights

interface PkKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; fr: number[]; cell: number;
  con: number;    // the colour that stands out from the wall
  mass: number;   // a quiet colour that stands out from it, for whole piers, towers and ground floors
  own: number;    // the wall's own, a tone off
  neon: number;   // what a lit line shines in
}
const pkLum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function pkStart(b: Building, s: Batch, rnd: Rand): PkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), dark = pkLum(b.wall) < 115;
  const quiet = dark ? lerpColor(b.wall, 0xf2ead6, 0.85) : lerpColor(b.wall, 0x2c2f36, 0.85), con = Math.abs(pkLum(b.trim) - pkLum(b.wall)) > 60 ? b.trim : quiet, rgb = [con >> 16 & 255, con >> 8 & 255, con & 255], mass = Math.max(...rgb) - Math.min(...rgb) < 70 ? con : quiet;
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, fr: sbFronts(b), cell: Math.floor(rnd() * 40), con, mass, own: shade(b.wall, dark ? 1.3 : 0.84), neon: lerpColor(b.accent, 0xffd890, 0.35) };
}
// Whether this one has a lit line on its head.
const pkLit = (K: PkKit) => K.M(60) < 0.6;

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only the front stays afar, and that only when it is 0.5 m or more both ways.
function pkBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// A slab standing free over a roof, from o0 out to o1: its front and back stay afar.
function pkSlab(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, far = true) {
  const m = F.s.mark(); sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92)); const n = far ? F.s.mark() : m;
  sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.95)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.95)); sbFlat(F, t0, t1, o0, o1, y1, c); if (!far || o1 - o0 < 1.5) F.s.fineFrom(n);   // (A deep one keeps its sides and its top, which may carry a mast.)
}
const pkGlow = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => sbQ(F, t0, t1, o, y0, y1, c, PK_GLOW);
// A stepped head over a wall's top at y, about tm: each step is [half its width, how tall it is, its colour], from the lowest up.
// It returns its top.
function pkSteps(F: SbFace, tm: number, y: number, steps: [number, number, number][], o = 0, th = 0.4) {
  for (const [hw, h, c] of steps) { pkSlab(F, Math.max(0.03, tm - hw), Math.min(F.L - 0.03, tm + hw), y, y + h, o - th, o, c); y += h; }
  return y;
}
// A half-round fan of `n` rays standing over y, in turn in the colours `cs`. With `wavy` every other ray is shorter. One no thicker than it is proud
// (`th` <= `o`) stands against a wall, and has no back.
function pkFan(F: SbFace, tm: number, y: number, r: number, cs: number[], rim: number, n = 7, o = 0, th = 0.4, wavy = false, rise = 1) {
  const P = (i: number, k: number, e: number) => { const a = Math.PI * i / n; return [tm - Math.cos(a) * r * k, e, y + Math.sin(a) * r * k * rise] as const; };
  const ks = (i: number) => (wavy && i % 2 ? 0.86 : 1), from = F.s.mark();
  for (let i = 0; i < n; i++) { sbTri(F, [tm, o, y], P(i, ks(i), o), P(i + 1, ks(i), o), [0, 1, 0], cs[i % cs.length]); if (th > o) sbTri(F, [tm, o - th, y], P(i, ks(i), o - th), P(i + 1, ks(i), o - th), [0, -1, 0], shade(cs[0], 0.9)); }
  const m = r > 1.1 ? F.s.mark() : from;
  if (th > 0.05) for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n; sbSlope(F, P(i, ks(i), o - th), P(i + 1, ks(i), o - th), P(i + 1, ks(i), o), P(i, ks(i), o), [-Math.cos(a), 0, Math.sin(a)], rim); }
  if (wavy) for (let i = 1; i < n; i++) for (const d of [-1, 1]) if (d < 0 ? ks(i) > ks(i - 1) : ks(i - 1) > ks(i)) sbSlope(F, P(i, 0.86, o - th), P(i, 1, o - th), P(i, 1, o), P(i, 0.86, o), [d * Math.sin(Math.PI * i / n), 0, d * Math.cos(Math.PI * i / n)], rim);
  F.s.fineFrom(m);
}
// A head under the outline `pts` ([t, y] from left to right) over yb, with its back and its edge.
function pkShape(F: SbFace, pts: [number, number][], yb: number, c: number, edge: number, o = 0, th = 0.4) {
  const from = F.s.mark(), over = (h: number) => Math.max(yb, h);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1]; if (t1 - t0 < 0.02) continue;
    if (Math.max(h0, h1) > yb + 0.01) for (const [e, d] of [[o, 1], [o - th, -1]]) sbSlope(F, [t0, e, yb], [t1, e, yb], [t1, e, over(h1)], [t0, e, over(h0)], [0, d, 0], d > 0 ? c : shade(c, 0.9));
  }
  const m = F.s.mark(); if (m === from) return;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.02) sbWall(F, t0, o - th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), edge);
    else { sbSlope(F, [t0, o - th, h0], [t1, o - th, h1], [t1, o + 0.05, h1], [t0, o + 0.05, h0], [0, 0, 1], shade(edge, 1.05)); sbSlope(F, [t0, o + 0.05, h0 - 0.2], [t1, o + 0.05, h1 - 0.2], [t1, o + 0.05, h1], [t0, o + 0.05, h0], [0, 1, 0], edge); }
  }
  for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) if (h > yb + 0.05) sbWall(F, t, o - th, t, o, d, 0, yb, h, shade(c, 0.95));
  if (th < 1.5) F.s.fineFrom(m);   // (A deep one is a roof, and stays.)
}
const pkBow = (t0: number, t1: number, y: number, h: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * (1 - Math.cos(Math.PI * i / n)) / 2, y + h * Math.sin(Math.PI * i / n)]);
// A picture in every bay and storey, inset from the edges of its bay.
function pkPics(K: PkKit, F: SbFace, t0: number, t1: number, n: number, o: number, y0: number, fh: number, floors: number, k: SbCrop, gap: number, sill: number, head: number, c = 0xffffff) {
  const p = (t1 - t0) / n; for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    const a = t0 + p * i + gap, z = t0 + p * (i + 1) - gap, y = y0 + fh * f;
    if (K.b.done.includes("bricked") && K.rnd() < 0.1) sbQ(F, a, z, o, y + sill, y + fh - head, shade(K.b.wall, 0.82)); else sbPic(F, a, z, o, y + sill, y + fh - head, k, c, K.cell + i, f);
  }
}
// The upper wall of a front as piers with strips of windows set back between them. The solid box stands `rec` + 0.02 back.
interface PkShaft {
  n: number; pw: number; pe?: number;      // the bays, a pier's width, and an end pier's
  pc: number; sc: number; win: PkWin;      // the piers' colour, the bays', and their window
  rec?: number; over?: number; lc?: number;   // the height of the wall over the bays past the roof, and its colour
  head?: (i: number) => number;            // how far a pier passes the roof
  out?: (i: number) => number;             // how proud it is
}
const PK_REC = 0.3;
function pkShaft(K: PkKit, F: SbFace, y0: number, fh: number, floors: number, o: PkShaft) {
  const { n, pw } = o, rec = o.rec ?? PK_REC, pe = o.pe ?? pw, L = F.L, p = (L - 2 * pe + pw) / n, top = y0 + fh * floors, over = o.over ?? 0.5;
  const at = (i: number) => (i === 0 ? pe - pw / 2 : i === n ? L - pe + pw / 2 : pe - pw / 2 + p * i);
  for (let i = 0; i < n; i++) sbStrip(F, at(i) + pw / 2 - 0.02, at(i + 1) - pw / 2 + 0.02, -rec + 0.02, y0, fh, floors, o.win[0], o.win[1], o.win[2], o.sc, K.cell + i);
  pkBar(F, 0, L, top - 0.35, top + over, -0.05, o.lc ?? o.pc, -rec - 0.3, "ftu");
  for (let i = 0; i <= n; i++) {
    const t0 = i === 0 ? 0 : at(i) - pw / 2, t1 = i === n ? L : at(i) + pw / 2, h = Math.max(over + 0.02, o.head?.(i) ?? 0), m = F.s.mark();
    pkBar(F, t0, t1, y0, top + h, o.out?.(i) ?? 0, o.pc, -rec, "fet");
    if (h > over + 0.3) { const a = Math.max(0.03, t0), z = Math.min(L - 0.03, t1), q = F.s.mark(); sbWall(F, a, -rec, z, -rec, 0, -1, top + over, top + h, shade(o.pc, 0.9)); if (pw < 0.4) F.s.fineFrom(q); }
    if (n > 7 && i % 2) F.s.fineFrom(m);
  }
}
// The wall from t0 to t1 in the front's plane, over a box that stands `rec` back, with its ends.
function pkWall(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Building["mat"], rec = PK_REC) {
  sbSkin(F, y0, y1, c, mat, 0, t0, t1); const m = F.s.mark();
  if (t0 > 0.02 || !F.c0) sbWall(F, Math.max(0.004, t0), -rec - 0.02, Math.max(0.004, t0), 0, -1, 0, y0, y1, c); if (t1 < F.L - 0.02 || !F.c1) sbWall(F, Math.min(F.L - 0.004, t1), -rec - 0.02, Math.min(F.L - 0.004, t1), 0, 1, 0, y0, y1, c);
  F.s.fineFrom(m);
}
// The back of a parapet `in0` thick, over the roof.
function pkBack(F: SbFace, in0: number, y0: number, y1: number, c: number) { const m = F.s.mark(); sbWall(F, 0.02, -in0, F.L - 0.02, -in0, 0, -1, y0, y1, c); F.s.fineFrom(m); }
// A flat roof and its parapet, of which the roof and the parapet's front stay afar.
function pkRoof(K: PkKit, R: SbRect, y: number, ph: number, c = K.b.wall) { const m = K.s.mark(); sbRoof(K.b, K.s, R, y, ph, c); K.s.fineFrom(m + (ph > 0.3 ? 12 : 6)); }
const pkBehind = (K: PkKit, R: SbRect, x: number): SbRect => ({ ...R, n0: R.n0 + x, a0: R.a0 + (K.fr.includes(1) ? x : 0), a1: R.a1 - (K.fr.includes(2) ? x : 0) });
// A mast that tapers to a point, with crossbars.
function pkMast(F: SbFace, t: number, o: number, y: number, h: number, c: number, r = 0.32, bars = 3) {
  const [x, z] = sbPt(F, t, o); F.s.cone(x, y + h / 2, z, r, h, c, 4, 0, Math.PI / 4); const m = F.s.mark();
  for (let i = 0; i < bars; i++) { const y2 = y + h * (0.42 + i * 0.17), e = (0.95 - i * 0.22) * (r / 0.32); sbQ(F, t - e, t + e, o, y2, y2 + 0.1, c); sbWall(F, t - e, o, t + e, o, 0, -1, y2, y2 + 0.1, c); }
  F.s.fineFrom(m);
}

// ---- round work ----------------------------------------------------------------------------------------
// An arc of upright flat faces about (tc, oc), radius r, from angle a0 to a1 (0 along the front, a quarter turn out to the street).
function pkArc(F: SbFace, tc: number, oc: number, r: number, a0: number, a1: number, n: number, y0: number, y1: number, c: number, win: PkWin | null = null, floors = 1, cell = 0) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, z = a0 + (a1 - a0) * (i + 1) / n, m = (a + z) / 2, u = win ? (win[2] - win[1]) / 128 : 0;
    sbWall(F, tc + Math.cos(a) * r, oc + Math.sin(a) * r, tc + Math.cos(z) * r, oc + Math.sin(z) * r, Math.cos(m), Math.sin(m), y0, y1, c, win ? win[0] : -1, win ? cell + i + win[1] / 128 : 0, u, 0, win ? floors : 0);
  }
}
function pkDisc(F: SbFace, tc: number, oc: number, r: number, a0: number, a1: number, n: number, y: number, c: number, up = 1) {
  const P = (i: number) => { const a = a0 + (a1 - a0) * i / n; return [tc + Math.cos(a) * r, oc + Math.sin(a) * r, y] as const; };
  if (a1 - a0 > 6.28) for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 0, up], c); else for (let i = 0; i < n; i++) sbTri(F, [tc, oc, y], P(i), P(i + 1), [0, 0, up], c);
}
// The inside and the level top of a round parapet whose outside is such an arc of radius r.
function pkRim(F: SbFace, tc: number, oc: number, r: number, a0: number, a1: number, n: number, y0: number, y1: number, c: number, cap: number) {
  const P = (a: number, e: number) => [tc + Math.cos(a) * e, oc + Math.sin(a) * e, y1] as const, m = F.s.mark();
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, z = a0 + (a1 - a0) * (i + 1) / n, p = P(a, r - 0.3), q = P(z, r - 0.3); sbWall(F, p[0], p[1], q[0], q[1], -Math.cos((a + z) / 2), -Math.sin((a + z) / 2), y0, y1, c); sbSlope(F, p, q, P(z, r), P(a, r), [0, 0, 1], cap); }
  F.s.fineFrom(m);
}
// A band `out` proud of such an arc. Its top and underside go afar.
function pkHoop(F: SbFace, tc: number, oc: number, r: number, out: number, a0: number, a1: number, n: number, y0: number, y1: number, c: number, tile = -1) {
  const m = F.s.mark(); pkArc(F, tc, oc, r + out, a0, a1, n, y0, y1, c, tile === -1 ? null : [tile, 0, 1]); const q = y1 - y0 > 0.45 ? F.s.mark() : m, P = (a: number, e: number, y: number) => [tc + Math.cos(a) * e, oc + Math.sin(a) * e, y] as const;
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, z = a0 + (a1 - a0) * (i + 1) / n; for (const [y, up] of [[y1, 1], [y0, -1]]) sbSlope(F, P(a, r - 0.02, y), P(z, r - 0.02, y), P(z, r + out, y), P(a, r + out, y), [0, 0, up], up > 0 ? c : shade(c, 0.8)); }
  F.s.fineFrom(q);
}
const PK_TURN = Math.PI * 2;
// A drum or an octagon with its flat top.
function pkDrum(F: SbFace, tc: number, oc: number, r: number, n: number, y0: number, y1: number, c: number, cap: number, win: PkWin | null = null, floors = 1, cell = 0) { const e = Math.PI / n; pkArc(F, tc, oc, r, e, e + PK_TURN, n, y0, y1, c, win, floors, cell); const m = F.s.mark(); pkDisc(F, tc, oc, r, e, e + PK_TURN, n, y1, cap); F.s.fineFrom(m); }

// One end of a front rounded off (end 0 at a0, 1 at a1), to a radius r. The box is parted in two round the quarter circle.
interface PkCut { end: 0 | 1; r: number }
// The stretch of the front the entrance takes.
const pkKeep = (b: Building): [number, number] => entryOf(b)?.keep ?? [b.door - 1.25, b.door + 1.25];
// A cut at the end on a street, or else at the one with more room beside the entrance. `low`: it leaves the entrance room, and may come down to the ground.
function pkCutAt(b: Building, want: number): PkCut & { low: boolean } {
  const fr = sbFronts(b), [p, q] = pkKeep(b), room = [p - b.a0 - 0.35, b.a1 - q - 0.35], end = (fr.includes(1) ? 0 : fr.includes(2) ? 1 : room[0] > room[1] ? 0 : 1) as 0 | 1;
  return { end, r: room[end] > 1.7 ? Math.min(want, room[end]) : want, low: room[end] > 1.7 };
}
function pkBoxes(K: PkKit, R: SbRect, y0: number, y1: number, c: number, rec: number, floors: number, cut: PkCut | null, ground = false) {
  const { b, s, fr } = K, put = ground ? (P: SbRect, k: number[]) => sbGround(b, s, P, y0, y1, c, k, rec) : (P: SbRect, k: number[]) => sbBody(b, s, P, y0, y1, c, k, rec, FACADE.PUNCHED, floors);
  if (!cut) { put(R, fr); return; }
  put(cut.end ? { ...R, a1: R.a1 - cut.r } : { ...R, a0: R.a0 + cut.r }, fr.filter((q) => q !== cut.end + 1));
  sbBody(b, s, { ...R, n0: R.n0 + cut.r, ...(cut.end ? { a0: R.a1 - cut.r } : { a1: R.a0 + cut.r }) }, y0, y1, c, fr.filter((q) => q === cut.end + 1), rec);
}
// The straight parts of the street fronts.
function pkFaces(K: PkKit, R: SbRect, cut: PkCut | null = null): SbFace[] {
  return K.fr.map((q) => {
    if (!cut) return sbFace(K.b, K.s, R, q);
    const F = sbFace(K.b, K.s, q === 0 ? (cut.end ? { ...R, a1: R.a1 - cut.r } : { ...R, a0: R.a0 + cut.r }) : q === cut.end + 1 ? { ...R, n0: R.n0 + cut.r } : R, q);
    if (q === 0) { if (cut.end) F.c1 = false; else F.c0 = false; } else if (q === cut.end + 1) F.c0 = false;
    return F;
  });
}
// The round end's middle on the front's face, and the angles it runs between.
function pkEnd(K: PkKit, R: SbRect, cut: PkCut) { const F = sbFace(K.b, K.s, R, 0), a0 = cut.end ? 0 : Math.PI / 2; return { F, tc: cut.end ? F.L - cut.r : cut.r, oc: -cut.r, a0, a1: a0 + Math.PI / 2 }; }

// Those angles for a band `out` proud of it, which stops short of a neighbour's wall.
function pkSpan(K: PkKit, cut: PkCut, out: number): [number, number] { const { a0, a1 } = pkEnd(K, K.R, cut), e = K.b.flank[cut.end] === "street" ? 0 : Math.acos(cut.r / (cut.r + out + 0.01)); return cut.end ? [a0 + e, a1] : [a0, a1 - e]; }

// ---- ground floors ---------------------------------------------------------------------------------------
// A shop floor `gh` tall on every street front, its fascia left plain for a sign. It returns its top.
function pkShopFloor(K: PkKit, gh: number, o: Partial<SbBase> & { cut?: PkCut | null } = {}) {
  const { b, R, M, Mi } = K, y1 = SB_G + gh, rec = o.rec ?? 0.3, c = o.c ?? b.wall; pkBoxes(K, R, SB_G, y1, b.wall, rec + 0.06, 1, o.cut ?? null, true);
  const look = (["shop", "shop", "lobby", "tall"] as const)[Mi(50, 4)];
  for (const F of pkFaces(K, R, o.cut)) {
    for (const [on, t, h] of [[F.c0, 0, -1], [F.c1, F.L, 1]] as const) if (!on && !F.which) sbWall(F, t, -rec - 0.06, t, -rec, h, 0, SB_G, y1, c);   // (the end of the box's wall, up to the shop front's; on a side street its back wall reaches that far)
    const K2: SbBase = { y1, head: 3.4, pitch: 3.6 + M(51) * 1.6, pier: 0.45, rec, c, entry: "plain", fill: () => (b.shop ? look : "window"), ...o }, fill = K2.fill;
    // (No shop door at the end by a neighbour: the crews' door goes over any painted one near it, doors.ts overPaintedDoor.)
    avBase(b, F, { ...K2, fill: (i, n, seg) => { const f = fill(i, n, seg); return f === "shop" && F.which === 0 && !F.c1 && n > 0 && n < 3 && i === n - 1 && (seg > 0 || b.door - F.a < F.L / 2) ? "lobby" : f; } });
  }
  if (o.cut) {
    const { F, tc, oc, a0, a1 } = pkEnd(K, R, o.cut), r = o.cut.r, n = r > 2.4 ? 6 : 5, yh = SB_G + (o.head ?? 3.4);
    pkArc(F, tc, oc, r - 0.12, a0, a1, n, SB_G, SB_G + 0.55, shade(c, 0.7)); pkArc(F, tc, oc, r - 0.14, a0, a1, n, SB_G + 0.55, yh, 0xffffff, [SB_GLASS[0], 8, 120], 0.8, K.cell); pkArc(F, tc, oc, r, a0, a1, n, yh, y1, c); pkDisc(F, tc, oc, r, a0, a1, n, yh, shade(c, 0.6), -1);
    const [x, z] = [pkCutX(o.cut.end, F.L), 0]; sbFlat(F, Math.min(x, tc), Math.max(x, tc), -r, z, SB_G + 0.012, 0xa9a294);
  }
  return y1;
}
const pkCutX = (end: 0 | 1, L: number) => (end ? L - 0.01 : 0.01);
// A wall floor in the front's own plane, over a box 0.06 back: the entrance alone, for the caller to set windows beside.
function pkWallFloor(K: PkKit, F: SbFace, y1: number, c: number, kind: "stone" | "deco" | "plain" | "arch") {
  const { b } = K; if (F.which) { sbSkin(F, SB_G, y1, c, b.mat); return; }
  const m = F.s.mark(); if (entryOf(b)) sbOwnEntry(b, F, 0, F.L, y1, c, kind); else { sbQ(F, 0, F.L, 0, SB_G, y1, c); sbEntry(b, F, b.door - F.a, kind, y1); } F.s.fineFrom(m);
}
// The stretches of a front clear of the entrance, 0.2 m from it and 0.4 m from the ends.
function pkFree(K: PkKit, F: SbFace): [number, number][] { if (F.which) return [[0.4, F.L - 0.4]]; const [p, q] = pkKeep(K.b); return ([[0.4, p - F.a - 0.2], [q - F.a + 0.2, F.L - 0.4]] as [number, number][]).filter(([a, z]) => z - a > 0.7); }
// A top storey stepped back from the street, as the Sky Law asks.
function pkSetback(K: PkKit, R: SbRect, y: number, fh: number, floors: number, c: number, win: PkWin, front = 2.2): { R: SbRect; y: number } {
  const { b, s } = K, T: SbRect = { a0: R.a0 + (b.flank[0] === "party" ? 0 : front * 0.7), a1: R.a1 - (b.flank[1] === "party" ? 0 : front * 0.7), n0: R.n0 + front, n1: R.n1 - 0.3 }, y1 = y + fh * floors; sbBody(b, s, T, y, y1, c, [0]);
  const F = sbFace(b, s, T, 0), n = sbRound(F.L / 2.6, 2); F.c0 = b.flank[0] !== "party"; F.c1 = b.flank[1] !== "party"; F.high = 0.4;
  sbQ(F, 0, F.L, 0, y, y1 + 0.3, c); for (let i = 0; i < n; i++) sbStrip(F, F.L * (i + 0.14) / n, F.L * (i + 0.86) / n, 0.02, y, fh, floors, win[0], win[1], win[2], c, K.cell + 9 + i);
  pkBar(F, 0, F.L, y1 + 0.28, y1 + 0.5, 0.1, K.con, -0.3, "fetu"); pkRoof(K, T, y1, 0.28, c); return { R: T, y: y1 };
}
// What a roof carries once its head is on.
function pkRoofTop(K: PkKit, R: SbRect, y: number, house = false) { const { b, s, rnd } = K; const T = b.done.includes("storey") ? sbAdded(b, s, { ...R, n0: R.n0 + 0.6 }, y) : { R, y }; const m = s.mark(); sbRoofTop(b, s, T.R, T.y, rnd, { house: house && !b.done.includes("storey"), units: 1 }); s.fineFrom(m); }

// ---- the types ---------------------------------------------------------------------------------------------
// A shop under offices or flats: a vertical front that ends in a crest. Its model picks the crest, and with it the bays.
const pkRayshop: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R } = K, k = Mi(3, 7), up = b.floors - 1, fh = 3.35 + M(2) * 0.45, set = up > 2 && M(6) < 0.55 && k !== 6 ? 1 : 0, main = up - set, lit = pkLit(K);
  const y1 = pkShopFloor(K, 4.35 + M(1) * 0.4, { c: M(4) < 0.45 ? K.mass : M(4) < 0.7 ? K.own : b.wall, sign: M(7) < 0.5 }), top = y1 + main * fh, flip = M(8) < 0.5;
  const pc = M(9) < 0.5 ? b.wall : K.mass, sc = M(9) < 0.5 ? (M(10) < 0.5 ? K.mass : lerpColor(b.accent, b.wall, 0.25)) : (M(10) < 0.5 ? b.wall : lerpColor(b.accent, b.wall, 0.25)), rec = PK_REC;
  pkBoxes(K, R, y1, top, k === 1 || k === 4 || k === 5 || k === 6 ? b.wall : sc, rec + 0.02, main, null); pkRoof(K, pkBehind(K, R, rec), top, 0.45);
  for (const F of pkFaces(K, R)) {
    const L = F.L, m = L / 2, front = !F.which;
    pkBar(F, 0, L, y1 - 0.12, y1 + 0.16, 0.13, b.trim, 0, "ftu");
    if (k === 0) {   // a fan of rays over the middle bays
      const n = sbRound(L / 2.3, 3) | 1, r = Math.min(L * 0.27, 2.5); pkShaft(K, F, y1 + 0.16, fh - 0.16 / main, main, { n, pw: 0.42, pe: 0.8, pc, sc, win: M(11) < 0.5 ? PK_TALL : PK_TALL2, out: (i) => (Math.abs(i - n / 2) < 1 ? 0.12 : 0) });
      pkSlab(F, m - r - 0.35, m + r + 0.35, top + 0.5, top + 0.95, -0.42, 0.04, pc); pkFan(F, m, top + 0.95, r, [b.accent, K.mass === pc ? b.wall : K.mass], b.trim, 7, 0, 0.34, M(12) < 0.5);
      if (lit && front) pkGlow(F, m - r - 0.2, m + r + 0.2, top + 0.66, top + 0.8, 0.055, K.neon);
    } else if (k === 1) {   // one tall window between broad plain walls, under a ziggurat
      const hw = L * (0.24 + M(11) * 0.05) * (front ? 1 : 0.8), c = b.wall; for (const [p, q] of [[0, m - hw], [m + hw, L]]) { pkWall(F, p, q, y1 + 0.16, top + 0.4, c, b.mat); const x = (p + q) / 2, e = Math.min(0.42, (q - p) * 0.3); sbStrip(F, x - e, x + e, 0.02, y1 + 0.16, fh, main, PK_SLIT[0], PK_SLIT[1], PK_SLIT[2], c, K.cell); }
      const n = sbRound(hw * 2 / 1.7, 2, 5); for (let i = 0; i < n; i++) sbStrip(F, m - hw + 2 * hw * i / n, m - hw + 2 * hw * (i + 1) / n, -rec + 0.03, y1, fh, main, PK_PANE[0], 0, 128, 0xffffff, K.cell + i); for (let i = 1; i < n; i++) { const t = m - hw + 2 * hw * i / n; pkBar(F, t - 0.09, t + 0.09, y1 + 0.16, top - 0.2, -0.06, K.con, -rec, "fe"); }
      pkBar(F, m - hw, m + hw, top - 0.3, top + 0.4, -0.03, K.con, -rec, "fu"); const y = pkSteps(F, m, top + 0.4, [[L / 2, 0.45, c], [L * 0.36, 0.6, K.mass], [L * 0.24, 0.65, c], [L * 0.12, 0.9, b.accent]], 0, 0.5);
      if (lit && front) pkGlow(F, m - 0.07, m + 0.07, top - 0.1, y - 0.1, 0.02, K.neon);
    } else if (k === 2) {   // every bay ends in a chevron
      const n = sbRound(L / (2.5 + M(11)), 2), pw = 0.36; pkShaft(K, F, y1 + 0.16, fh - 0.16 / main, main, { n, pw, pe: 0.36, pc, sc, win: L / n > 2.6 ? PK_TWIN : PK_TALL, over: 0.35, head: () => 0.9 }); const p = (L - pw) / n, h = 1.1 + M(12) * 0.7;
      for (let i = 0; i < n; i++) { const a = pw / 2 + p * i + pw / 2, z = a + p - pw, y = top + 0.35; pkShape(F, [[a, y + 0.25], [(a + z) / 2, y + h], [z, y + 0.25]], y, i % 2 && M(13) < 0.5 ? b.accent : K.mass === pc ? b.wall : K.mass, b.trim, -0.08, 0.36); }
    } else if (k === 3) {   // close-set fins that climb to the middle, or to one end
      const n = sbRound(L / 1.25, 5, 12), one = M(11) < 0.4; pkShaft(K, F, y1 + 0.16, fh - 0.16 / main, main, { n, pw: 0.3, pe: 0.45, pc, sc, win: PK_TALL, over: 0.3, head: (i) => { const x = i / n, q = one && front ? (flip ? x : 1 - x) : 1 - Math.abs(2 * x - 1); return 0.6 + Math.round(q * 4) * (0.5 + M(12) * 0.15); }, out: (i) => (i % 2 ? 0 : 0.14) });
    } else if (k === 4) {   // a broad frame of big square windows, under a reeded cap with a panel
      const n = L < 7.5 ? 1 : L < 11 ? 2 : sbRound(L / 4.4, 3), pw = 0.7, p = (L - pw) / n; pkWall(F, 0, L, y1 + 0.16, top, b.wall, b.mat, rec);
      pkPics(K, F, pw / 2, L - pw / 2, n, 0.02, y1 + 0.1, fh, main, p > 3.4 ? SB_FOUR : SB_TWO, pw / 2, 0.75, 0.5); const mk = s.mark(); for (let i = 0; i < n; i++) for (let f = 1; f <= main; f++) sbQ(F, pw + p * i, p * (i + 1), 0.025, y1 + fh * f - 0.32, y1 + fh * f + 0.72 * +(f < main) - 0.1, sc); s.fineFrom(mk);
      const h = 1.5 + M(12) * 0.6; sbQ(F, 0.03, L - 0.03, 0, top, top + h, b.wall); pkBar(F, 0, L, top + h, top + h + 0.24, 0.22, K.con, -0.4); sbWall(F, 0.03, -0.4, L - 0.03, -0.4, 0, -1, top, top + h, K.own); for (const d of [0, 1]) if (!(d ? F.c1 : F.c0)) sbWall(F, d ? L - 0.03 : 0.03, -0.4, d ? L - 0.03 : 0.03, 0, d ? 1 : -1, 0, top, top + h, K.own);
      sbQ(F, L * 0.3, L * 0.7, 0.03, top + 0.2, top + h - 0.25, b.accent); const q = s.mark(); for (let i = 0; i < 3; i++) for (const [a, z] of [[0.3, L * 0.27], [L * 0.73, L - 0.3]]) sbBar(F, a, z, top + 0.25 + i * (h - 0.4) / 3, top + 0.42 + i * (h - 0.4) / 3, 0.1, K.con, 0, "ftu"); s.fineFrom(q);
      if (lit && front) pkGlow(F, L * 0.3, L * 0.7, top + 0.24, top + 0.36, 0.045, K.neon);
    } else if (k === 5) {   // a great round-headed window under a bowed crown
      const n = front ? 1 : sbRound(L / 6, 1), p = L / n; for (let i = 0; i < n; i++) {
        const t0 = p * (i + 0.17), t1 = p * (i + 0.83), rise = Math.min((t1 - t0) / 2, fh * 0.85), yt = top + 0.1; pkWall(F, p * i, t0, y1 + 0.16, yt, b.wall, b.mat); pkWall(F, t1, p * (i + 1), y1 + 0.16, yt, b.wall, b.mat); sbArch(F, t0, t1, yt - 0.25 - rise, rise, yt, 0, b.wall, 6);
        const g = sbRound((t1 - t0) / 1.6, 2, 5); for (let j = 0; j < g; j++) sbStrip(F, t0 + (t1 - t0) * j / g, t0 + (t1 - t0) * (j + 1) / g, -rec + 0.03, y1, fh, main, PK_PANE[0], 0, 128, 0xffffff, K.cell + j);
        const q = s.mark(); for (let f = 1; f < main; f++) sbBar(F, t0, t1, y1 + fh * f - 0.2, y1 + fh * f + 0.35, -0.12, sc, -rec, "ftu"); for (let j = 1; j < g; j++) { const t = t0 + (t1 - t0) * j / g; sbQ(F, t - 0.05, t + 0.05, -0.1, y1 + 0.16, yt - 0.25 - rise * 0.2, K.con); } s.fineFrom(q);
        pkShape(F, [[p * i + 0.03, top + 0.5], [p * (i + 0.1), top + 0.5], ...pkBow(p * (i + 0.1), p * (i + 0.9), top + 0.5, Math.min(2.1, p * 0.28)), [p * (i + 0.9), top + 0.5], [p * (i + 1) - 0.03, top + 0.5]], yt, b.wall, K.con, 0, 0.45);
      }
      if (front) pkFan(F, m, top + 0.55, Math.min(1.25, L * 0.15), [b.accent, K.con], b.trim, 5, 0.03, 0.02);
    } else {   // a small tower at one end, and bands of windows beside it
      const tw = front ? Math.max(1.8, Math.min(3, L * 0.3)) : 0, a = flip ? 0 : L - tw, z = a + tw, e0 = flip ? tw : 0, e1 = flip ? L : L - tw; pkWall(F, e0, e1, y1 + 0.16, top + 0.45, b.wall, b.mat); pkBar(F, e0, e1, top + 0.45, top + 0.7, 0.12, K.con, -0.4, "ftu");
      const n = sbRound((e1 - e0) / 3, 1); pkPics(K, F, e0 + 0.35, e1 - 0.35, n, 0.02, y1 + 0.16, fh, main, SB_FOUR, 0, 0.9, 0.7); const q = s.mark(); for (let f = 0; f < main; f++) sbBar(F, e0 + (e0 ? 0.02 : 0), e1 - (e1 < L ? 0.02 : 0), y1 + fh * f + 0.72, y1 + fh * f + 0.92, 0.1, K.con, 0, "ftu"); s.fineFrom(q);
      if (front) { const h = 2 + M(12) * 1.4, c = M(13) < 0.5 ? K.mass : b.wall; sbBar(F, a, z, y1 + 0.16, top + h, 0.24, c, -0.3, "fe"); const G = { ...F, c0: false, c1: false }; sbWall(G, a + 0.02, -2.2, z - 0.02, -2.2, 0, -1, top, top + h, K.own); for (const [t, d] of [[a + 0.03, -1], [z - 0.03, 1]]) sbWall(F, t, -2.2, t, -0.3, d, 0, top, top + h, c); sbFlat(F, a + 0.03, z - 0.03, -2.2, 0.24, top + h, c);
        sbStrip(F, a + tw * 0.28, z - tw * 0.28, 0.26, y1 + 0.3, fh, main, PK_SLIT[0], 24, 58, c, K.cell + 3); pkSteps(F, (a + z) / 2, top + h, [[tw * 0.36, 0.5, b.accent], [tw * 0.2, 0.7, c]], 0.1, 1.6); if (lit) pkGlow(F, a + 0.3, z - 0.3, top + h - 0.5, top + h - 0.36, 0.26, K.neon); }
    }
  }
  const T = set ? pkSetback(K, pkBehind(K, R, 0.3), top, fh, set, M(14) < 0.5 ? b.wall : K.own, PK_TALL) : { R, y: top }; pkRoofTop(K, { ...T.R, n0: T.R.n0 + 0.6 }, T.y, up > 2);
};

// A cheap streamlined shop of the years after the crash: bands that run round a curve, and a fin tower. Its model picks a rounded end,
// a bowed upper front, a fin beside a glass-block stair, portholes, or a tall banded fascia.
const pkStreamshop: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w } = K, up = b.floors - 1, k = Mi(3, 5), fh = 3.3 + M(2) * 0.3, C = pkCutAt(b, Math.min(w * 0.36, 2.4 + M(4) * 1.4)), round = k === 0 || (k === 4 && w > 8), cut = round ? C : null;
  const low = M(5) < 0.5 ? K.mass : lerpColor(b.accent, b.wall, 0.2), y1 = pkShopFloor(K, 4.25, { cut: cut && C.low ? cut : null, c: low, pitch: 4.4 + M(6), pier: 0.3 }), hi = up ? 0.9 + M(7) * 0.6 : 1.5 + M(7) * 0.9, top = y1 + up * fh, yt = top + hi, band = M(8) < 0.5 ? b.accent : K.con;
  if (cut && !C.low) pkRoof(K, R, y1, 0);
  const win: PkWin = [sbVar(FACADE.RIBBON, [1, 2, 3][Mi(9, 3)]), 0, 128], fin = C.end ? 0.24 : 0.76;
  if (up) pkBoxes(K, R, y1, top, b.wall, 0.06, up, cut); if (!round) pkRoof(K, pkBehind(K, R, 0.06), top, 0.4); else { const F = sbFace(b, s, R, 0); sbFlat(F, 0, F.L, -(R.n1 - R.n0), -C.r, top - 0.004, b.roof); sbFlat(F, C.end ? 0 : C.r, C.end ? F.L - C.r : F.L, -C.r, 0, top - 0.004, b.roof); }
  const lines = k === 3 ? [0.35, 0.65, 0.95] : k === 4 ? [0.2, 0.5, 0.8] : [0.25, 0.9];
  for (const F of pkFaces(K, R, cut)) {
    const L = F.L, front = !F.which, bow = k === 1, port = k === 3;
    if (up && port) { sbSkin(F, y1, top, b.wall, b.mat); const n = sbRound(L / 3.4, 1); for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) if ((i + f) % 2 || n < 2) { const t = L * (i + 0.5) / n, y = y1 + fh * (f + 0.55); pkPort(F, t, y, 0.72, b.trim); } else sbPic(F, L * i / n + 0.4, L * (i + 1) / n - 0.4, 0.02, y1 + fh * f + 0.95, y1 + fh * f + 2.5, SB_FOUR, 0xffffff, K.cell + i, f); }
    else if (up && !(bow && front)) sbTiled(F, 0, L, 0, y1, fh, up, win[0], b.wall, sbRound(L / 3.2, 1), K.cell);
    sbQ(F, 0.004, L - 0.004, 0, top, yt, b.wall); const m = s.mark(); sbWall(F, 0.02, -0.3, L - 0.02, -0.3, 0, -1, top, yt, K.own); sbFlat(F, 0.004, L - 0.004, -0.3, 0, yt, b.trim); if (up && front) for (const [c, e, t, d] of [[F.c0, 0, 0.004, -1], [F.c1, 1, L - 0.004, 1]] as const) if (!c && !(cut && cut.end === e)) sbWall(F, t, -0.07, t, 0, d, 0, y1, top, b.wall); s.fineFrom(m);
    for (const e of lines) pkBar(F, 0, L, top + hi * e - 0.1, top + hi * e + 0.08, 0.1, band, 0, "ftu"); const q = s.mark(); for (let f = 0; f < up && !(bow && front); f++) for (const h of port ? [0.4] : [0.6, 2.7]) sbBar(F, 0, L, y1 + fh * f + h, y1 + fh * f + h + 0.12, 0.09, band, 0, "ftu"); s.fineFrom(q);
    if (bow && front) {   // the upper front swells out over the pavement
      const half = L / 2 - 0.35, o = Math.min(F.high - 0.12, half * 0.42), r = (half * half + o * o) / (2 * o), oc = o - r, a = Math.asin(half / r), a0 = Math.PI / 2 - a, a1 = Math.PI / 2 + a, yb = Math.max(SB_LOW + 0.05, y1 + 0.1), ye = up ? top + hi * 0.55 : yt - 0.1;
      if (up) { sbSkin(F, y1, top, b.wall, b.mat); pkArc(F, L / 2, oc, r, a0, a1, 6, yb, y1 + 0.75, band); pkArc(F, L / 2, oc, r - 0.04, a0, a1, 6, y1 + 0.75, y1 + fh * up - 0.35, b.wall, [SB_GLASS[0], 0, 128], up, K.cell); pkArc(F, L / 2, oc, r, a0, a1, 6, y1 + fh * up - 0.35, ye, b.wall); } else pkArc(F, L / 2, oc, r, a0, a1, 6, yb, ye, b.wall);
      pkCapChord(F, L / 2, oc, r, a0, a1, 6, ye, b.trim, 1); pkCapChord(F, L / 2, oc, r, a0, a1, 6, yb, shade(band, 0.7), -1); const g = s.mark(); for (let f = 1; f < up; f++) pkArc(F, L / 2, oc, r + 0.03, a0, a1, 6, y1 + fh * f - 0.3, y1 + fh * f + 0.45, band); pkHoop(F, L / 2, oc, r, 0.06, a0, a1, 6, ye - 0.45, ye - 0.28, band); s.fineFrom(g);
    }
    if (front && (k === 0 || k === 2)) {   // the fin, before a panel of glass block
      const H = k === 2 ? Math.min(2.1, L * 0.3) : 0.3, t = Math.max(H + 0.05, Math.min(L - H - 0.05, L * fin)), h = yt + 1.6 + M(10) * 2.2, c = M(11) < 0.5 ? K.mass : b.accent, e = k === 2 ? 0.95 : 0.2; if (up && k === 2) sbStrip(F, t - H, t + H, 0.03, y1 + 0.12, fh / 2, up * 2, PK_PANE[0], 0, 128, 0xd8e4e0, K.cell);
      const o = Math.min(0.75, F.high - 0.05), g = { ...F, c0: false, c1: false }; if (k === 0) pkSlab(g, t - e, t + e, y1 + 0.12, h, -1.4, o, c); else { pkSlab(g, t - e, t + e, y1 + 0.12, h - 0.7, -1.4, 0.35, c); for (const x of [-0.55, 0, 0.55]) pkSlab(g, t + x - 0.13, t + x + 0.13, y1 + 0.4, h - Math.abs(x), -0.9, o, x ? K.mass === c ? b.wall : K.mass : b.accent, !x); }
    }
    if (front && k === 4) pkSteps(F, L * fin, yt, [[Math.min(2.6, L * 0.24), 0.5, band], [Math.min(1.7, L * 0.16), 0.45, b.wall], [Math.min(0.8, L * 0.08), 0.9, band]], 0, 0.5);
  }
  if (cut) {
    const { F, tc, oc, a0, a1 } = pkEnd(K, R, cut), r = cut.r, n = r > 2.4 ? 6 : 5; if (up) pkArc(F, tc, oc, r, a0, a1, n, y1, top, b.wall, [win[0], 0, 48], up, K.cell); pkArc(F, tc, oc, r, a0, a1, n, top, yt, b.wall); pkDisc(F, tc, oc, r - 0.02, a0, a1, n, top + 0.02, b.roof);
    const m = s.mark(); pkRim(F, tc, oc, r, a0, a1, n, top, yt, K.own, b.trim); if (b.flank[cut.end] !== "street") sbWall(F, tc + (cut.end ? r - 0.3 : -r), oc, tc + (cut.end ? r : 0.3 - r), oc, 0, -1, top, yt, K.own); const [h0, h1] = pkSpan(K, cut, 0.1); for (const e of lines) pkHoop(F, tc, oc, r, 0.1, h0, h1, n, top + hi * e - 0.1, top + hi * e + 0.08, band); for (let f = 0; f < up; f++) for (const h of [0.6, 2.7]) pkArc(F, tc, oc, r + 0.09, h0, h1, n, y1 + fh * f + h, y1 + fh * f + h + 0.12, band); s.fineFrom(m);
    if (k === 4 && r > 2.2) { pkDrum(F, tc, oc, r * 0.62, 10, top, yt + 0.9, band, b.trim); }
  }
  pkRoofTop(K, { ...R, n0: R.n0 + Math.max(2, cut?.r ?? 0) }, top);
};
// A porthole in its ring.
function pkPort(F: SbFace, t: number, y: number, r: number, ring: number) {
  const P = (i: number, e: number, o: number) => [t + Math.cos(Math.PI * i / 4) * e, o, y + Math.sin(Math.PI * i / 4) * e] as const;
  for (const [e, o, c] of [[r, 0.03, ring], [r * 0.76, 0.045, 0x2f3c4a]]) for (let i = 1; i < 7; i++) sbTri(F, P(0, e, o), P(i, e, o), P(i + 1, e, o), [0, 1, 0], c);
}
// The flat between an arc and its chord.
function pkCapChord(F: SbFace, tc: number, oc: number, r: number, a0: number, a1: number, n: number, y: number, c: number, up: number) { const P = (i: number) => { const a = a0 + (a1 - a0) * i / n; return [tc + Math.cos(a) * r, oc + Math.sin(a) * r, y] as const; }; for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 0, up], c); }

// A hall of the Exposition of Light, turned into shops: a low hall with one great shape over it. Its model picks the shape.
const pkFairpavilion: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w, fr } = K, k = Mi(3, 6), up = b.floors - 1, fh = 4.2 + M(2) * 0.8, y1 = pkShopFloor(K, 4.6, { head: 3.5, c: M(4) < 0.5 ? b.wall : K.own, pitch: 3.6 + M(5) * 1.4, entry: "deco", ...(b.shop ? {} : { fill: () => "tall" as const }) }), top = y1 + up * fh, lit = pkLit(K), rec = PK_REC;
  const F0 = sbFace(b, s, R, 0), L = F0.L, m = L / 2, two = K.mass;
  const half = k === 0 ? Math.min(m - 0.8, 3.4 + M(6) * 1.4) : k === 1 ? Math.min(m - 0.6, 3.6 + M(6) * 1.6, (R.n1 - R.n0) / 2 - 1.2) + 0.4 : k === 4 ? Math.min(m - 0.25, 6.6 + M(6)) : 0, e5 = Math.min(m - 1.2, w * (0.2 + M(6) * 0.08));
  const hidden: [number, number][] = half ? [[m - half, m + half]] : k === 5 ? [[m - e5 - 0.75, m - e5 + 0.75], [m + e5 - 0.75, m + e5 + 0.75]] : [];   // (what the great shape covers of the front, where no window goes)
  if (up) pkBoxes(K, R, y1, top, b.wall, rec + 0.02, 1, null); pkRoof(K, pkBehind(K, R, up ? rec : 0.36), top, 0.4);
  // The hall's own upper wall, plain or in tall windows, where the great shape leaves it.
  for (const F of pkFaces(K, R)) {
    pkBar(F, 0, F.L, y1 - 0.12, y1 + 0.16, 0.13, b.trim, 0, "ftu"); const n = sbRound(F.L / (k === 3 ? 2.3 : 2.9), 4) & ~1;
    if (up && k === 3) {   // a row of giant columns before glass
      sbTiled(F, 0, F.L, -rec + 0.02, y1 + 0.1, fh - 0.1, 1, PK_PANE[0], 0xffffff, n, K.cell); const p = (F.L - 0.9) / n; for (let i = 0; i <= n; i++) { const q = s.mark(); pkArc(F, 0.45 + p * i, -0.1, 0.44, 0, Math.PI, 5, y1 + 0.16, top - 0.2, two); if (n > 6 && i % 2) s.fineFrom(q); }
    } else if (up) { pkStripWall(K, F, y1 + 0.16, top, n, k === 5 ? PK_SLIT : PK_TWIN, F.which ? [] : hidden); }
    if (k !== 3) { sbQ(F, 0.004, F.L - 0.004, 0, top, top + 0.55, b.wall); pkBar(F, 0, F.L, top + 0.55, top + 0.8, 0.12, two, -0.4, "ftu"); pkBack(F, 0.4, top, top + 0.8, K.own); }
    else { sbBar(F, 0, F.L, top - 0.2, top + 1, 0.36, b.wall, -0.4, "fetub"); const h = F.which ? 1 : 1.3; pkSteps(F, F.L / 2, top + 1, [[F.L * 0.42, 0.45, b.wall], [F.L * 0.3, 0.45 * h, b.accent], [F.L * 0.16, 0.6 * h, b.wall]], 0.1, 0.6); const q = s.mark(); for (let i = 0; i <= n; i++) sbQ(F, 0.45 + (F.L - 0.9) * i / n - 0.28, 0.45 + (F.L - 0.9) * i / n + 0.28, 0.375, top + 0.1, top + 0.7, b.accent); s.fineFrom(q); if (lit && !F.which) pkGlow(F, F.L * 0.21, F.L * 0.79, top + 1.12, top + 1.25, 0.12, K.neon); }
  }
  const from = Math.max(y1 + 0.17, SB_LOW), F = F0;
  if (k === 0) {   // frames set one within another round a tall window
    const hw = Math.min(m - 0.8, 3.4 + M(6) * 1.4), h = top + 3 + M(7) * 1.6; sbBlock(b, s, R.a0 + m - hw + 0.012, R.a0 + m + hw - 0.012, R.n0 + 0.05, R.n0 + 6, y1 + 0.3, h - 0.012, b.wall);
    for (let i = 0; i < 4; i++) { const e = hw - i * hw * 0.17, z = h - i * 0.75, t = hw * 0.17, o = [0.62, 0.44, 0.26, 0.12][i], c = i % 2 ? two : b.wall, back = -0.02; for (const d of [-1, 1]) pkBar(F, d < 0 ? m - e : m + e - t, d < 0 ? m - e + t : m + e, from, z, o, c, back, "fe"); pkBar(F, m - e + t, m + e - t, z - 0.75, z, o, c, back, "fu"); if (!i) sbFlat(F, m - e, m + e, -0.02, o, z, c); }
    const g = hw * 0.32 , n = 3, y0 = from, y = h - 3; for (let i = 0; i < n; i++) sbQ(F, m - g + 2 * g * i / n, m - g + 2 * g * (i + 1) / n, 0.03, y0, y, 0xffffff, PK_PANE[0], K.cell + i, 1, 0, (y - y0) / 2.6);
    pkSteps(F, m, h, [[hw * 0.62, 0.6, b.accent], [hw * 0.34, 0.8, b.wall]], -0.1, 1.6); if (lit) pkGlow(F, m - hw + 0.2, m + hw - 0.2, h - 0.3, h - 0.16, 0.64, K.neon);
  } else if (k === 1) {   // a dome behind a round-headed screen
    const r = Math.min(m - 0.6, 3.6 + M(6) * 1.6, (R.n1 - R.n0) / 2 - 1.2), [x, z] = sbPt(F, m, -r - 1.4), y = top + 1.4, g = r * 0.62; pkDrum(F, m, -r - 1.4, r, 10, top, y, two, b.roof, null); s.lathe("pkdome", PK_DOME, x, y, z, r * 0.95, r * 0.8, M(8) < 0.5 ? b.accent : b.roof, 10); s.cyl(x, y + r * 0.8 + 0.2, z, 0.5, 0.9, two, 6);
    pkShape(F, [[m - r - 0.4, top + 0.2], ...pkBow(m - r, m + r, top + 0.8, r * 0.62, 8), [m + r + 0.4, top + 0.2]], up ? y1 + 1.2 : y1 + 0.17, b.wall, two, 0.3, 0.9);
    const yb = up ? y1 + 1.4 : y1 + 0.3; pkFan(F, m, Math.max(yb, top - 0.9), g, [0x34506a, 0x46667f], two, 7, 0.33, 0.02, false, 1); if (top - 0.9 > yb) sbQ(F, m - g, m + g, 0.33, yb, top - 0.9, 0xffffff, PK_PANE[0], K.cell, 3, 0, 1);
  } else if (k === 2) {   // a rotunda in rings
    const r = Math.min(m - 0.5, 3.8 + M(6) * 1.8, (R.n1 - R.n0) / 2 - 0.6), oc = -r - 0.5, n = M(7) < 0.4 ? 8 : 10; let y = top; [[1, 2.6 + M(8), b.wall], [0.8, 1.3, two], [0.6, 1.1, b.wall], [0.4, 0.9, b.accent]].forEach(([f, h, c], i) => { if (i === 1) pkDrum(F, m, oc, r * f, n, y, y + h, 0xffffff, b.trim, [PK_PANE[0], 0, 128], 0.5, K.cell); else pkDrum(F, m, oc, r * f, n, y, y + h, c, shade(c, 0.95), i ? null : PK_SLIT, 1, K.cell); if (!i) pkHoop(F, m, oc, r, 0.16, Math.PI / n, Math.PI / n + PK_TURN, n, y + h - 0.35, y + h + 0.05, two); if (lit && i === 2) pkArc(F, m, oc, r * f + 0.02, Math.PI / n, Math.PI / n + PK_TURN, n, y + 0.4, y + 0.55, K.neon, [PK_GLOW, 0, 0]); y += h; });
    pkSteps(F, m, top + 0.8, [[Math.min(m - 0.2, r * 1.05), 0.6, b.wall]], 0, 0.4);
  } else if (k === 4) {   // the whole front opens as a fan
    const r = Math.min(m - 0.25, up ? 6.6 + M(6) : 5.4 + M(6)), yb = up ? y1 + 0.5 : y1 + 0.2, n = 11; pkFan(F, m, yb, r, [b.wall, M(8) < 0.5 ? b.accent : two], b.trim, n, 0.34, 0.75, M(7) < 0.5); pkFan(F, m, yb, r * 0.42, [0x34506a, 0x46667f], two, 7, 0.38, 0.02);
    const q = s.mark(); for (let i = 1; i < n; i++) { const a = Math.PI * i / n; sbSlope(F, [m - Math.cos(a) * r * 0.44 - 0.06, 0.37, yb + Math.sin(a) * r * 0.44], [m - Math.cos(a) * r * 0.44 + 0.06, 0.37, yb + Math.sin(a) * r * 0.44], [m - Math.cos(a) * r * 0.78 + 0.06, 0.37, yb + Math.sin(a) * r * 0.78], [m - Math.cos(a) * r * 0.78 - 0.06, 0.37, yb + Math.sin(a) * r * 0.78], [0, 1, 0], b.trim); } s.fineFrom(q);
    if (lit) pkFan(F, m, yb, r * 0.16, [K.neon], K.neon, 5, 0.4, 0.02);
  } else if (k === 5) {   // a pair of pylons before a barrel roof
    const e = Math.min(m - 1.2, w * (0.2 + M(6) * 0.08)), hw = 0.75, h = top + 4.5 + M(7) * 3; sbVault(b, s, { a0: R.a0 + m - e, a1: R.a0 + m + e, n0: R.n0 + 0.7, n1: R.n1 - 0.4 }, top, Math.min(3.4, e * 0.75), b.roof, b.wall, true);
    for (const d of [-1, 1]) { const t = m + d * e; pkSlab(F, t - hw, t + hw, from, h - 1.4, -1.5, 0.5, b.wall); pkSlab(F, t - hw * 0.66, t + hw * 0.66, h - 1.4, h - 0.5, -1.2, 0.3, two); pkSlab(F, t - hw * 0.34, t + hw * 0.34, h - 0.5, h + 0.7, -0.9, 0.1, b.accent, false); const q = s.mark(); for (const x of [-0.42, 0, 0.42]) sbQ(F, t + x - 0.08, t + x + 0.08, 0.515, from + 0.6, h - 1.8, two); s.fineFrom(q); if (lit) pkGlow(F, t - 0.1, t + 0.1, h - 1.3, h - 0.6, 0.32, K.neon); }
    pkFan(F, m, top + 0.8, Math.min(e - 1, 2.4), [0x34506a, 0x46667f], two, 7, 0.02, 0.3);
  }
  if (fr.length > 1 && k !== 3) for (const G of pkFaces(K, R)) if (G.which) pkSteps(G, G.L / 2, top + 0.8, [[G.L * 0.3, 0.5, b.wall], [G.L * 0.16, 0.5, b.accent]], 0, 0.4);
};
// A plain wall with columns of windows on it, over a box that stands back.
function pkStripWall(K: PkKit, F: SbFace, y0: number, top: number, n: number, win: PkWin, hidden: [number, number][]) { const { b } = K; pkWall(F, 0, F.L, y0, top, b.wall, b.mat); for (let i = 0; i < n; i++) if (!hidden.some(([a, z]) => F.L * (i + 0.8) / n > a - 0.15 && F.L * (i + 0.2) / n < z + 0.15)) sbStrip(F, F.L * (i + 0.2) / n, F.L * (i + 0.8) / n, 0.02, y0, top - y0, 1, win[0], win[1], win[2], b.wall, K.cell + i); }


// A broadcaster's house: blank studio walls with speed lines, and one tall mast or slab. Its model picks where the tall part stands.
const pkRadiohouse: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w } = K, k = Mi(3, 5), up = b.floors - 1, fh = 3.3 + M(2) * 0.3, lit = pkLit(K);
  const y1 = pkShopFloor(K, 4.5, { c: M(4) < 0.5 ? K.mass : K.own, entry: "deco", pitch: 3.2 + M(5), ...(b.shop ? {} : { fill: () => "tall" as const }) }), top = y1 + up * fh, steel = lerpColor(K.con, 0xb9bdc0, 0.5);
  const side = M(6) < 0.5, tw = Math.min(w * 0.36, 3 + M(7) * 1.6), rec = PK_REC, set = k === 2 && up > 2 ? 1 : 0, mt = top - set * fh;
  pkBoxes(K, R, y1, mt, b.wall, rec + 0.02, up - set, null); pkRoof(K, pkBehind(K, R, rec), mt, 0.4);
  for (const F of pkFaces(K, R)) {
    const L = F.L, front = !F.which, c0 = !front ? L * 0.3 : k === 0 || k === 2 ? (L - tw) / 2 : side ? 0 : L - tw, c1 = !front ? L * 0.7 : c0 + tw, glass = M(8) < 0.5 ? PK_PANE : PK_WIDE, yt = mt + 0.8;
    pkBar(F, 0, L, y1 - 0.12, y1 + 0.16, 0.13, b.trim, 0, "ftu");
    const n = sbRound((c1 - c0) / 1.5, 2, 3), hall = front && k !== 1;   // the tall part's window, or on another street the stair's
    if (!hall || k === 0 || k === 2) { for (let i = 0; i < n; i++) sbStrip(F, c0 + (c1 - c0) * i / n, c0 + (c1 - c0) * (i + 1) / n, -rec + 0.03, y1, fh, up - set, glass[0], glass[1], glass[2], glass === PK_PANE ? 0xffffff : K.own, K.cell + i); pkBar(F, c0, c1, mt - 0.3, yt, -0.04, b.wall, -rec, "ftu"); }
    for (const [a, z] of [[0, c0], [c1, L]]) if (z - a > 0.5) {
      pkWall(F, a, z, y1 + 0.16, yt, b.wall, b.mat); const wide = z - a, m = s.mark();
      if (k === 3) { const j = sbRound(wide / 0.9, 2, 9); for (let i = 1; i < j; i++) { const t = a + wide * i / j; sbBar(F, t - 0.1, t + 0.1, y1 + 0.5, yt - 0.3 - (i % 3) * 0.5, 0.12, K.own, 0, "fe"); } s.fineFrom(m); }
      else { const low = Math.min((yt - y1) * (0.2 + M(13) * 0.2), up > 1 && k !== 1 ? mt - fh * 0.8 - y1 - 2.05 : 99), l = [0, 1, 2].map((e) => y1 + low + e * 0.75);   // (the lines end under the windows)
        l.forEach((y, i) => { const e = M(9) < 0.5 ? i * Math.min(0.9, wide * 0.14) : 0, u = a < 0.01; sbBar(F, u ? 0 : a + 0.02 + e, u ? z - e - 0.03 : L, y, y + 0.36, 0.1, i === 1 && M(10) < 0.5 ? b.accent : K.con, 0, "fetu"); }); if (wide < 3) s.fineFrom(m); }
      if (up > 1 && wide > 2.4 && k !== 3 && k !== 1) { const j = sbRound(wide / 2.6, 1); for (let i = 0; i < j; i++) { const t = a + wide * (i + 0.5) / j; sbPic(F, t - (k === 4 ? wide / j / 2 : 0.7), t + (k === 4 ? wide / j / 2 : 0.7), 0.02, mt - fh * 0.8, mt - fh * (k === 0 ? 0.3 : 0.4), k === 4 ? SB_FOUR : SB_TWO, 0xffffff, K.cell + i); } }
    }
    pkBar(F, 0, L, yt - 0.02, yt + 0.16, 0.12, K.con, -0.35, "ftu"); pkBack(F, 0.35, mt, yt + 0.16, K.own);
  }
  const F = sbFace(b, s, R, 0), L = F.L, m = L / 2, e0 = side ? 0 : L - tw, tm = e0 + tw / 2, G = { ...F, c0: false, c1: false };
  if (k === 0) {   // a slab over the middle, its mast before it
    const h = top + 3.5 + M(11) * 3.5, hw = tw / 2 + 0.25; pkSlab(G, m - hw, m + hw, mt + 0.96, h, -3.4, 0.12, b.wall); for (const d of [-1, 0, 1]) pkSlab(G, m + d * hw * 0.55 - 0.2, m + d * hw * 0.55 + 0.2, mt + 1.2, h + (d ? 0.5 : 1.3), -0.9, 0.3, d ? K.mass : b.accent, !d); pkMast(F, m, -1.8, h, 6 + M(12) * 4, steel); if (lit) pkGlow(F, m - 0.07, m + 0.07, mt + 1.5, h + 1, 0.32, K.neon);
  } else if (k === 1) {   // a stair tower at one end, tall and narrow, round at its top
    const h = top + 3 + M(11) * 3, a = e0 + 0.02, z = e0 + tw - 0.02; sbBar(G, a, z, y1 + 0.16, h, 0.35, K.mass, -rec, "fe"); sbWall(F, a, -2.8, z, -2.8, 0, -1, mt, h, shade(K.mass, 0.9)); for (const [t, d] of [[a, -1], [z, 1]]) sbWall(F, t, -2.8, t, -rec, d, 0, mt, h, shade(K.mass, 0.95));
    pkShape(F, pkBow(a, z, h, tw * 0.4), h, K.mass, b.trim, 0.35, 3.15); sbStrip(F, tm - 0.55, tm + 0.55, 0.37, y1 + 0.4, fh, up, PK_PANE[0], 0, 64, 0xffffff, K.cell); const q = s.mark(); for (let i = 0; i < 4; i++) sbQ(F, a + 0.25, z - 0.25, 0.365, top + 0.8 + i * 0.5, top + 1 + i * 0.5, i % 2 ? b.accent : b.wall); s.fineFrom(q); pkMast(F, tm, -1.3, h + tw * 0.38, 5 + M(12) * 3, steel, 0.24, 2);
  } else if (k === 2) {   // blocks stepping back to a mast
    const T = pkSetback(K, pkBehind(K, R, 0.3), mt, set ? fh : 1.4, 1, b.wall, set ? PK_TALL : [FACADE.BLANK, 0, 40], 1.8); let y = T.y + 0.3; for (const [f, h, c] of [[0.52, 1.9, K.mass], [0.34, 1.5, b.wall], [0.18, 1.2, b.accent]] as const) { sbBlock(b, s, R.a0 + m - w * f / 2, R.a0 + m + w * f / 2, T.R.n0 + 1 + (0.52 - f) * 5, T.R.n0 + 1 + (0.52 - f) * 5 + Math.max(1.6, w * f * 0.6), y, y + h, c); if (lit && f > 0.5) pkGlow(sbFace(b, s, { ...R, n0: T.R.n0 + 1 }, 0), m - w * f / 2 + 0.2, m + w * f / 2 - 0.2, y + h - 0.3, y + h - 0.16, 0.02, K.neon); y += h; }
    pkMast(F, m, -(T.R.n0 - R.n0) - 3.5, y, 7 + M(12) * 4, steel, 0.4, 4);
  } else {   // a thin slab end on to the street, or a tall window under a disc on a pole
    const h = top + 4 + M(11) * 3; if (k === 3) for (const [a, z] of [[e0, tm - 0.42], [tm + 0.42, e0 + tw]]) sbStrip(F, a, z, -rec + 0.03, y1, fh, up, PK_WIDE[0], PK_WIDE[1], PK_WIDE[2], K.own, K.cell); else for (let i = 0; i < pkPanes(tw); i++) sbStrip(F, e0 + tw * i / pkPanes(tw), e0 + tw * (i + 1) / pkPanes(tw), -rec + 0.03, y1, fh, up, PK_WIDE[0], PK_WIDE[1], PK_WIDE[2], K.own, K.cell + i); pkBar(F, e0, e0 + tw, mt - 0.3, mt + 0.8, -0.04, b.wall, -rec, "ftu");
    if (k === 3) { pkSlab(G, tm - 0.42, tm + 0.42, y1 + 0.16, h, -4.5, 0.55, K.mass); const q = s.mark(); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) sbWall(F, tm + d * 0.435, -3.8, tm + d * 0.435, 0.3, d, 0, h - 0.7 - i * 0.55, h - 0.45 - i * 0.55, b.accent); s.fineFrom(q); pkSlab(G, tm - 0.2, tm + 0.2, h, h + 1.1, -2.6, 0.2, b.accent, false); if (lit) pkGlow(F, tm - 0.08, tm + 0.08, y1 + 1, h - 0.5, 0.565, K.neon); }
    else { const [x, z] = sbPt(F, tm, -2.2); s.cyl(x, mt + 0.9, z, 1.35, 1.8, K.mass, 8); pkMast(F, tm, -2.2, mt + 1.8, 9 + M(12) * 3, steel, 0.4, 0); const q = s.mark(); for (let i = 0; i < 3; i++) s.cyl(x, mt + 4.2 + i * 1.5, z, 1.15 - i * 0.28, 0.16, i % 2 ? K.mass : b.accent, 8); s.fineFrom(q); }
  }
  pkRoofTop(K, { ...R, n0: R.n0 + 5 }, mt);
};
const pkPanes = (tw: number) => sbRound(tw / 1.7, 1, 3);

// The corner building's plan: its round corner, the corner's stacked rings, and whether a wheel has room on their flat top.
interface PkDrumRing { r: number; h: number; kind: 0 | 1 | 2 | 3 }   // a ring's radius and height: wall, windows, a coloured band, or a plain cap
function pkDrumPlan(b: Building) {
  const { M, Mi } = sbModel(b), k = Mi(3, 6), w = b.a1 - b.a0, C = pkCutAt(b, Math.min(w * 0.36, b.d * 0.32, 2.9 + M(4) * 1.3)), fh = 3.4 + M(2) * 0.35, y1 = SB_G + 4.55, up = b.floors - 1, top = y1 + up * fh, sides = k === 1 || k === 4 ? 8 : 10, r = sides === 8 ? (C.r + 0.08) / Math.cos(Math.PI / 8) : C.r < 2.4 || k === 2 ? C.r + 0.55 : C.r * 1.075, cap = (f: number) => Math.max(1.8, r * f);
  const rings: PkDrumRing[] = k === 0 ? [{ r, h: 2, kind: 0 }, { r: cap(0.86), h: 1, kind: 3 }, { r: cap(0.7), h: 0.9, kind: 0 }] : k === 1 ? [{ r, h: 3.6 + M(5) * 1.6, kind: 1 }, { r: cap(0.84), h: 0.8, kind: 3 }] : k === 2 ? [{ r, h: 1.5, kind: 0 }, { r: cap(0.78), h: 2.4, kind: 1 }, { r: cap(0.92), h: 0.4, kind: 3 }]
    : k === 3 ? [{ r, h: 1.2, kind: 0 }, { r: cap(0.9), h: 0.55, kind: 2 }, { r: r * 0.97, h: 0.7, kind: 0 }, { r: cap(0.8), h: 0.5, kind: 2 }, { r: cap(0.86), h: 0.5, kind: 3 }] : k === 4 ? [{ r, h: 2.6, kind: 1 }, { r: r * 0.8, h: 0.9, kind: 3 }] : [{ r, h: 1.6, kind: 0 }, { r: r * 0.74, h: 1.5, kind: 1 }, { r: r * 0.5, h: 1.3, kind: 3 }];
  return { k, C, fh, y1, up, top, r, rings, sides, y: rings.reduce((y, q) => y + q.h, top), flat: k < 4 };
}
// (An octagon's flat sides stand 8 cm proud of the fronts. A drum is wide enough that its first facet turns out from them.)
// The middle (x, z in its grid block) and the height of a corner building's flat top, where a wheel 1.6 m in radius has room; null for a model with
// a dome or a spire there.
export function pkDrumTop(b: Building): { x: number; z: number; y: number } | null { const P = pkDrumPlan(b), [x, z] = frontPt(b.side, P.C.end ? b.a1 - P.C.r : b.a0 + P.C.r, b.n0 + P.C.r); return P.flat ? { x, z, y: P.y } : null; }
// A corner building whose street corner is a drum or an octagon that rises over the roof in rings. Its model picks the rings and the wings' windows.
const pkCornerdrum: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R } = K, P = pkDrumPlan(b), { C, fh, y1, up, top, r, sides } = P, rec = PK_REC, wing = Mi(6, 4);
  const low = M(7) < 0.5 ? K.mass : K.own; pkShopFloor(K, 4.55, { cut: C.low ? C : null, c: low, sign: M(8) < 0.5 }); if (!C.low) pkRoof(K, R, y1, 0);
  const dc = M(9) < 0.5 ? b.wall : K.mass, dx = dc === b.wall ? K.con : b.wall; pkBoxes(K, R, y1, top, b.wall, rec + 0.02, up, C);
  const { F: E, tc, oc, a0, a1 } = pkEnd(K, R, C); sbFlat(E, 0, E.L, -(R.n1 - R.n0), -C.r, top - 0.004, b.roof); sbFlat(E, C.end ? 0 : C.r, C.end ? E.L - C.r : E.L, -C.r, 0, top - 0.004, b.roof);
  const sp = sides === 8 ? Math.PI / 8 : Math.acos(C.r / r), hid = r * Math.sin(sp);   // (how far down each front the drum stands before it)
  for (const W of pkFaces(K, R, C)) {
    pkBar(W, 0, W.L, y1 - 0.12, y1 + 0.16, 0.13, b.trim, 0, "ftu"); const u = W.which === C.end + 1 || (!W.which && !C.end) ? hid : 0, v = !W.which && C.end ? hid : 0;
    const F: SbFace = { ...W, a: W.a + W.da * u, n: W.n + W.dn * u, L: W.L - u - v }, L = F.L, n = sbRound(L / (wing === 0 ? 2.4 : 3), L < 3.6 ? 1 : 2), over = 0.7;
    if (wing === 0) pkShaft(K, F, y1 + 0.16, fh - 0.16 / up, up, { n, pw: 0.45, pe: 0.6, pc: b.wall, sc: lerpColor(b.accent, b.wall, 0.3), win: PK_TALL, over, head: (i) => (i % 2 ? 0 : 1.8) });
    else if (wing === 1) { pkWall(F, 0, L, y1 + 0.16, top + over, b.wall, b.mat); pkPics(K, F, 0.2, L - 0.4, n, 0.02, y1 + 0.16, fh, up, SB_FOUR, 0.1, 0.95, 0.7); const q = s.mark(); for (let f = 0; f < up; f++) for (const h of [0.7, 2.85]) sbBar(F, 0, L, y1 + fh * f + h, y1 + fh * f + h + 0.16, 0.12, K.con, 0, "ftu"); s.fineFrom(q); }
    else if (wing === 2) { pkWall(F, 0, L, y1 + 0.16, top + over, b.wall, b.mat); for (let i = 0; i < n; i++) sbStrip(F, L * (i + 0.18) / n, L * (i + 0.82) / n, 0.02, y1 + 0.16, fh, up, PK_TWIN[0], PK_TWIN[1], PK_TWIN[2], b.wall, K.cell + i); pkSteps(F, L / 2, top + over, [[L * 0.26, 0.55, K.con], [L * 0.13, 0.6, b.accent]], 0, 0.4); }
    else pkShaft(K, F, y1 + 0.16, fh - 0.16 / up, up, { n: sbRound(L / 3.6, L < 5 ? 1 : 2), pw: 0.9, pe: 0.9, pc: b.wall, sc: K.own, win: PK_WIDE, over });
    pkBar(F, 0, L, top + over, top + over + 0.2, 0.12, K.con, -0.35, "ftu"); sbWall(F, 0.03, -0.35, L - 0.03, -0.35, 0, -1, top, top + over + 0.2, K.own);
  }
  // The drum: a part of a turn down the street fronts, then the whole of it over the roof.
  const b0 = a0 - sp, b1 = a1 + sp, n = sides === 8 ? 3 : 4, yb = Math.max(SB_LOW + 0.02, y1 - 0.05), slot = M(10) < 0.5 ? PK_TALL2 : PK_PANE, high = Math.PI / sides; if (up) pkArc(E, tc, oc, r, b0, b1, n, y1 + 0.35, top, slot === PK_PANE ? 0xffffff : dc, slot, up, K.cell);
  pkDisc(E, tc, oc, r - 0.02, b0, b1, n, yb, shade(dx, 0.7), -1); pkHoop(E, tc, oc, r, 0.08, b0, b1, n, yb, y1 + 0.35, dx); const q = s.mark(); for (let f = 1; f < up; f++) pkHoop(E, tc, oc, r, 0.06, b0, b1, n, y1 + fh * f - 0.12, y1 + fh * f + 0.2, dc); s.fineFrom(q);
  if (sides === 8) { const m = s.mark(); for (const [b, a, d] of [[b0, a0, -1], [b1, a1, 1]]) for (const [e, y0, y2, c] of [[r, y1 + 0.35, top, dc], [r + 0.08, yb, y1 + 0.35, dx]]) { if (y2 - y0 < 0.1) continue; const u = tc + Math.cos(b) * e, v = oc + Math.sin(b) * e, g = 0.1 + e - r; sbWall(E, u, v, u - Math.cos(a) * g, v - Math.sin(a) * g, -d * Math.sin(a), d * Math.cos(a), y0, y2, c); } s.fineFrom(m); }
  let y = top, under = r; P.rings.forEach((g, i) => {
    const c = g.kind === 3 ? dx : dc, z = y + g.h, cap = i === P.rings.length - 1 ? b.trim : shade(c, 0.94);
    if (g.kind === 2) pkDrum(E, tc, oc, g.r, sides, y, z, b.accent, cap); else pkDrum(E, tc, oc, g.r, sides, y, z, g.kind === 1 && slot === PK_PANE ? 0xffffff : c, cap, g.kind === 1 ? slot : null, 1, K.cell + i);
    if (g.r > under + 0.02) { const m = s.mark(); pkDisc(E, tc, oc, g.r, Math.PI / sides, Math.PI / sides + PK_TURN, sides, y, shade(c, 0.7), -1); s.fineFrom(m); } under = g.r;
    if (!i) pkHoop(E, tc, oc, r, 0.1, high, high + PK_TURN, sides, z - 0.4, z + 0.03, dx); y = z;
  });
  const [x, z] = sbPt(E, tc, oc), e = P.rings[P.rings.length - 1].r; if (P.k === 4) { s.cone(x, y + 1.7, z, e, 3.4, b.accent, 8, 0, Math.PI / 8); s.cone(x, y + 4, z, 0.2, 2.4, dx, 4); } else if (P.k === 5) s.lathe("pkdome", PK_DOME, x, y, z, e, e * 1.1, b.accent, 10);
  if (P.k === 2 || P.k === 0) { const m = s.mark(), at = P.rings[0]; for (let i = 0; i < 8; i++) { const a = PK_TURN * (i + 0.5) / 8, c = Math.cos(a), d = Math.sin(a), q0 = at.r * 0.8, q1 = at.r + 0.14; sbSlope(E, [tc + c * q0 , oc + d * q0, top + at.h], [tc + c * q1, oc + d * q1, top + at.h - 0.6], [tc + c * q1, oc + d * q1, top + at.h + 0.5], [tc + c * q0, oc + d * q0, top + at.h + 1], [-d, c, 0], b.trim); sbSlope(E, [tc + c * q0, oc + d * q0, top + at.h], [tc + c * q1, oc + d * q1, top + at.h - 0.6], [tc + c * q1, oc + d * q1, top + at.h + 0.5], [tc + c * q0, oc + d * q0, top + at.h + 1], [d, -c, 0], b.trim); } s.fineFrom(m); }
  pkRoofTop(K, { ...R, n0: R.n0 + C.r * 2 + 0.5 }, top);
};
const PK_DOME = [[1, 0], [0.93, 0.36], [0.7, 0.7], [0.36, 0.93], [0, 1]] as const;

// The older town's plain shop. Its model picks a stepped, bowed or straight parapet, and its upstairs windows.
const pkClayshop: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R } = K, k = Mi(3, 6), up = b.floors - 1, fh = 3.2 + M(2) * 0.4, y1 = pkShopFloor(K, 4.25 + M(1) * 0.3, { c: M(4) < 0.4 ? K.mass : b.wall, sign: M(5) < 0.6, fill: () => "oldshop", pitch: 3 + M(6), pier: 0.4 }), top = y1 + up * fh;
  const tone = lerpColor(b.accent, b.wall, 0.2), th = 0.35, bay = k === 3; pkBoxes(K, R, y1, top, b.wall, 0.06, up, null); pkRoof(K, pkBehind(K, R, 0.36), top, 0.4);
  for (const F of pkFaces(K, R)) {
    const L = F.L, front = !F.which, m = L / 2; pkBar(F, 0, L, y1 - 0.12, y1 + 0.12, 0.12, b.trim, 0, "ftu");
    pkWall(F, 0, L, y1 + 0.12, top + 0.3, b.wall, b.mat, 0.06);
    const n = k === 1 ? sbRound(L / 4.6, 1) : k === 4 ? sbRound(L / 2.1, 2) : k === 5 ? 2 * sbRound(L / 5, 1) : bay ? sbRound(L / 2.4, 1) : L < 7 ? 2 : sbRound(L / 2.6, 3), p = L / n, crop = k === 1 ? SB_THREE : k === 4 ? SB_ARCHED : k === 2 ? PK_STEEL : SB_SASH, ww = k === 1 ? Math.min(3.6, p * 0.76) : k === 2 ? Math.min(2.2, p * 0.72) : Math.min(1.35, p * 0.62);
    if (bay && front) { const bw = Math.min(4.2, L * 0.56); sbBay(F, m, bw, y1 + 0.3, fh - 0.1, up, tone, b.trim, [FACADE.VICT_SASH, 36, 92, 1.55], K.cell); const rest = (L - bw) / 2; if (rest > 1.5) for (const t of [rest / 2, L - rest / 2]) pkPics(K, F, t - 0.5, t + 0.5, 1, 0.02, y1, fh, up, SB_SASH, 0, 0.85, 0.55); }
    else for (let i = 0; i < n; i++) { const t = p * (i + 0.5); pkPics(K, F, t - ww / 2, t + ww / 2, 1, 0.02, y1, fh, up, crop, 0, 0.8, k === 1 ? 0.7 : 0.45); const q = s.mark(); for (let f = 0; f < up; f++) { sbBar(F, t - ww / 2 - 0.12, t + ww / 2 + 0.12, y1 + fh * f + 0.64, y1 + fh * f + 0.8, 0.12, b.trim, 0, "ftu"); if (k === 1 && f < up - 1) sbQ(F, t - ww / 2, t + ww / 2, 0.02, y1 + fh * (f + 1) - 0.45, y1 + fh * (f + 1) + 0.4, tone); } s.fineFrom(q); }
    if (k === 0 || (k === 3 && M(8) < 0.4)) {   // a stepped gable, narrow or broad
      const steps = 3 + Mi(9, 2), h = Math.min(L * 0.42, 3 + M(10)), e = front ? L * 0.46 : 2.4, l: [number, number][] = [[m - e, top + 0.3]]; for (let i = 1; i <= steps; i++) { const t = m - e + e * 0.8 * (i - 1) / (steps - 1), y = top + 0.3 + h * i / steps; l.push([t, y]); if (i < steps) l.push([m - e + e * 0.8 * i / (steps - 1), y]); }
      pkShape(F, [[0.03, top + 0.3], ...l, ...l.slice().reverse().map(([t, y]): [number, number] => [2 * m - t, y]), [L - 0.03, top + 0.3]], top + 0.3, b.wall, b.trim, 0, th); const y = top + 0.5 + h * 0.4; pkInlay(F, m, y, Math.min(0.55, h * 0.24), b.accent, b.trim, Mi(11, 3));
    } else if (k === 1) {   // a straight parapet, raised in the middle round a tile panel
      const h = 0.95 + M(10) * 0.5, e = Math.max(1.3, L * 0.24); pkShape(F, [[0.03, top + h], [m - e, top + h], [m - e, top + h + 0.85], [m + e, top + h + 0.85], [m + e, top + h], [L - 0.03, top + h]], top + 0.3, b.wall, b.trim, 0, th); sbQ(F, m - e + 0.3, m + e - 0.3, 0.02, top + 0.4, top + h + 0.45, b.accent); const q = s.mark(); for (const d of [-1, 1]) pkInlay(F, m + d * (L / 2 + e) / 2, top + 0.55, 0.28, b.accent, b.trim, 0); pkBar(F, m - e + 0.42, m + e - 0.42, top + 0.55, top + 0.68, 0.05, b.trim, 0, "f"); s.fineFrom(q);
    } else if (k === 2) {   // a bell
      const e = Math.min(m - 0.1, 3.2), h = 1.7 + M(10) * 0.8, y = top + 0.75; pkShape(F, [[0.03, y], [m - e, y], [m - e * 0.8, y + h * 0.18], [m - e * 0.55, y + h * 0.62], [m - e * 0.28, y + h * 0.94], [m, y + h], [m + e * 0.28, y + h * 0.94], [m + e * 0.55, y + h * 0.62], [m + e * 0.8, y + h * 0.18], [m + e, y], [L - 0.03, y]], top + 0.3, b.wall, b.trim, 0, th); pkPort(F, m, y + h * 0.3, 0.5, b.trim);
    } else if (k === 5) {   // two small gables side by side
      const j = n / 2, g = L / j; for (let i = 0; i < j; i++) { const c = g * (i + 0.5), e = g * 0.42, h = 1.7 + M(10) * 0.7; pkShape(F, [[Math.max(0.03, g * i), top + 0.6], [c - e, top + 0.6], [c - 0.35, top + 0.6 + h], [c + 0.35, top + 0.6 + h], [c + e, top + 0.6], [Math.min(L - 0.03, g * (i + 1)), top + 0.6]], top + 0.3, b.wall, b.trim, 0, th); pkInlay(F, c, top + 0.85, 0.4, b.accent, b.trim, 1); }
    } else {   // a frieze of tile under a deep cornice
      const h = 1.2 + M(10) * 0.4; sbQ(F, 0.03, L - 0.03, 0, top + 0.3, top + h, b.wall); sbQ(F, 0.3, L - 0.3, 0.02, top + 0.1, top + h - 0.4, tone); pkBar(F, 0, L, top + h - 0.3, top + h, 0.4, b.trim, -0.35); sbWall(F, 0.03, -0.35, L - 0.03, -0.35, 0, -1, top + 0.3, top + h, K.own); const j = sbRound(L / 1.1, 4, 12), q = s.mark(); for (let i = 0; i < j; i++) sbQ(F, L * (i + 0.38) / j, L * (i + 0.62) / j, 0.035, top + 0.25, top + h - 0.55, b.trim); if (bay) pkSteps(F, m, top + h, [[Math.min(2.2, m * 0.6), 0.5, b.wall], [Math.min(1.2, m * 0.32), 0.5, b.accent]], 0, th); s.fineFrom(q);
    }
  }
  pkRoofTop(K, { ...R, n0: R.n0 + 0.8 }, top);
};
// A tile set in a wall, its middle at (t, y + r): a lozenge, a square in a square, or half a sun.
function pkInlay(F: SbFace, t: number, y: number, r: number, c: number, c2: number, kind: number) {
  const m = F.s.mark(), z = y + r; if (kind === 0) for (const [e, o, k] of [[r, 0.02, c], [r * 0.5, 0.035, c2]]) sbSlope(F, [t - e, o, z], [t, o, z - e], [t + e, o, z], [t, o, z + e], [0, 1, 0], k);
  else if (kind === 1) { sbQ(F, t - r, t + r, 0.02, y, y + 2 * r, c); sbQ(F, t - r * 0.5, t + r * 0.5, 0.035, y + r * 0.5, y + r * 1.5, c2); }
  else for (let i = 0; i < 5; i++) { const a = Math.PI * i / 5, e = Math.PI * (i + 1) / 5; sbTri(F, [t, 0.02, y], [t - Math.cos(a) * r * 1.3, 0.02, y + Math.sin(a) * r * 1.3], [t - Math.cos(e) * r * 1.3, 0.02, y + Math.sin(e) * r * 1.3], [0, 1, 0], i % 2 ? c2 : c); }
  if (r < 0.7) F.s.fineFrom(m);
}

// The tile and glaze factory, which wears its own goods. Its model picks a sawtooth front, stepped ends, a kiln beside it, or a stair tower.
const pkTileworks: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w } = K, k = Mi(3, 5), up = b.floors - 1, fh = 3.5 + M(2) * 0.4, y1 = pkShopFloor(K, 4.3, { c: M(4) < 0.5 ? b.wall : K.own, head: 3.35, pitch: 3.8 + M(5), pier: 0.55, fill: (i, n, g) => ((i + g * 2 + b.model) % 4 === 0 && n > 1 ? "roller" : "steel") }), top = y1 + up * fh, rec = PK_REC, tones = [b.accent, K.con, lerpColor(b.accent, b.wall, 0.4)];
  const kiln = k === 2, half = Math.max(5, w * 0.56), right = b.door - R.a0 < w / 2, P: SbRect = kiln ? (right ? { ...R, a1: R.a0 + half } : { ...R, a0: R.a1 - half }) : R;   // (the works beside a kiln has only a yard's low building under it)
  const F0 = sbFace(b, s, R, 0); sbBody(b, s, P, y1, top, b.wall, kiln ? K.fr.filter((q) => q === 0 || q === (right ? 1 : 2)) : K.fr, rec + 0.02, FACADE.PUNCHED, up); pkRoof(K, { ...pkBehind(K, P, rec), ...(kiln ? (right ? { a1: P.a1 } : { a0: P.a0 }) : {}) }, top, 0.4);   // (The side by the kiln is a flat wall, so the roof runs out to it.)
  const faces = kiln ? [0, 1, 2].filter((q) => q === 0 || (K.fr.includes(q) && q === (right ? 1 : 2))).map((q) => sbFace(b, s, P, q)) : pkFaces(K, R); if (kiln) { faces[0].c0 &&= right; faces[0].c1 &&= !right; }
  for (const F of faces) {
    const L = F.L, front = !F.which, m = L / 2, n = sbRound(L / (3.4 + M(6)), kiln ? 1 : 2), pw = 0.6, p = (L - pw) / n; pkBar(F, 0, L, y1 - 0.12, y1 + 0.16, 0.13, b.trim, 0, "ftu");
    const tw = Math.min(3, L * 0.3), ta = k !== 3 || !front ? -9 : M(8) < 0.5 ? 0.02 : L - tw - 0.02;   // (where the stair tower starts)
    for (let i = 0; i < n; i++) for (let f = 0; f < up; f++) {
      let a = pw + p * i, z = p * (i + 1); const y = y1 + fh * f; if (z > ta && a < ta + tw) { if (ta < 1) a = Math.max(a, ta + tw); else z = Math.min(z, ta); if (z - a < 1.2) { if (!f && z - a > 0.02) sbQ(F, a, z, -0.01, y1 + 0.16, top - 0.28, b.wall); continue; } }   // (a window beside it is narrower, and a sliver is wall)
      sbPic(F, a, z, -rec + 0.03, y + 0.95, y + fh - 0.3, PK_STEEL, 0xffffff, K.cell + i, f); const q = s.mark(); sbQ(F, a, z, -rec + 0.03, y, y + 0.95, tones[k === 3 ? (i + f) % 2 : f % 2 ? 2 : 0]); if (n * up > 12) s.fineFrom(q); }
    for (let i = 0; i <= n; i++) pkBar(F, i ? p * i : 0, i < n ? p * i + pw : L, y1 + 0.16, top + 0.02, 0, b.wall, -rec, "fe"); const gable = k === 0 && front, h = 0.8; pkBar(F, 0, L, top - 0.3, top + h, 0.01, b.wall, -rec - 0.1, "fetub"); sbQ(F, 0.35, L - 0.35, 0.03, top - 0.1, top + h - 0.25, tones[0]); const q = s.mark(), j = sbRound(L / 0.9, 4, 16); for (let i = 0; i < j; i++) sbSlope(F, [0.4 + (L - 0.8) * i / j, 0.045, top + 0.22], [0.4 + (L - 0.8) * (i + 0.5) / j, 0.045, top - 0.04], [0.4 + (L - 0.8) * (i + 1) / j, 0.045, top + 0.22], [0.4 + (L - 0.8) * (i + 0.5) / j, 0.045, top + 0.48], [0, 1, 0], K.con); s.fineFrom(q);
    if (gable) {   // north lights end on, a row of teeth along the sky
      const g = sbRound(L / 4, 2, 6), e = L / g, tall = 1.9 + M(7) * 0.7; for (let i = 0; i < g; i++) { const t0 = Math.max(0.02, e * i), t1 = Math.min(L - 0.02, e * (i + 1)), x = M(8) < 0.5; const A = x ? t0 : t1, Z = x ? t1 : t0, hi = top + h + tall, D = R.n1 - R.n0 - 0.4; for (const [o, d] of [[0, 1], [-D, -1]]) sbTri(F, [A, o, top + h], [Z, o, top + h], [A, o, hi], [0, d, 0], d > 0 ? b.wall : K.own); sbSlope(F, [A, 0.08, hi + 0.03], [Z, 0.08, top + h + 0.03], [Z, -D, top + h + 0.03], [A, -D, hi + 0.03], [0, 0, 1], b.roof); sbWall(F, A, -D, A, 0, x ? -1 : 1, 0, top + h, hi, b.wall); const j = sbRound(D / 3, 2), B = A + (x ? -0.02 : 0.02); for (let q = 0; q < j; q++) sbWall(F, B, -D * (q + 0.93) / j, B, -D * (q + 0.07) / j, x ? -1 : 1, 0, top + h + 0.2, hi - 0.15, 0xffffff, PK_STEEL[0], K.cell + PK_STEEL[1] / 128, (PK_STEEL[3] - PK_STEEL[1]) / 128, 1 - PK_STEEL[4] / 128, (PK_STEEL[4] - PK_STEEL[2]) / 128); const r = s.mark(); pkInlay(F, A + (Z - A) * 0.3, top + h + 0.2, 0.42, b.accent, b.trim, Mi(9, 3)); s.fineFrom(r); }
    } else if (k === 1 || (k === 4 && front)) pkSteps(F, m, top + h, k === 1 ? [[L * 0.4, 0.6, b.wall], [L * 0.27, 0.6, K.con], [L * 0.13, 0.9, b.accent]] : [[L * 0.22, 0.6, b.wall]], 0, 0.4);
    if (k === 1) for (const t of [0.5, L - 0.5]) pkSlab(F, t - 0.48, t + 0.48, top + h, top + h + 1.3, -0.6, 0.01, K.con);
    if (k === 3 && front) {   // a stair tower faced in chequered tile
      const a = ta, z = a + tw, y = top + 3.2 + M(7), G = { ...F, c0: false, c1: false }; sbBar(G, a, z, y1 + 0.16, y, 0.2, K.mass, -rec, "fe"); sbWall(F, a, -3, z, -3, 0, -1, top, y, K.own); for (const [t, d] of [[a, -1], [z, 1]]) sbWall(F, t, -3, t, -rec, d, 0, top, y, K.mass); sbFlat(F, a, z, -3, 0.2, y, b.roof); for (let f = 0; f < up; f++) sbPic(F, a + tw / 2 - 0.45, a + tw / 2 + 0.45, 0.22, y1 + fh * f + 1, y1 + fh * (f + 1) - 0.45, PK_STEEL, 0xffffff, K.cell, f);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2) sbQ(F, a + 0.2 + (tw - 0.4) * c / 4, a + 0.2 + (tw - 0.4) * (c + 1) / 4, 0.22, y - 2.3 + r * 0.65, y - 1.65 + r * 0.65, b.accent);
    }
    if (k === 4) { const i = n >> 1, t = p * (i + 0.5) + pw / 2, e = (p - pw) / 2 + 0.02, z = Math.min(e * 0.86, fh * up * 0.36); sbQ(F, t - e, t + e, -0.02, y1 + 0.16, top - 0.28, b.wall); pkArt(F, t, y1 + fh * up * 0.5 - z * 0.8, z, tones, b.trim); }
  }
  if (kiln || k === 1 || k === 4) {   // a bottle kiln, whole in its yard or as a stub over the roof
    const r = kiln ? Math.min(w - half, 6) * 0.42 : 1.3, t = kiln ? (right ? (half + w) / 2 : (w - half) / 2) : M(9) < 0.5 ? 1.9 : w - 1.9, o = kiln ? -r - 1.4 : -b.d * 0.6, y = kiln ? y1 : top, h = kiln ? Math.max(6.5, up * fh * 0.6 + 4) : 4.5, [x, z] = sbPt(F0, t, o), c = lerpColor(b.wall, 0x9a5a40, 0.45);
    s.lathe("pkkiln", [[1, 0], [0.98, 0.3], [0.74, 0.55], [0.4, 0.78], [0.34, 0.95], [0.42, 1]], x, y, z, r, h, c, kiln ? 10 : 7); const m = s.mark(); s.tubeSeg(x, y + h * 0.3, z, r * 1.02, 0.22, SB_METAL, 10); s.fineFrom(m); if (kiln) { for (const F of pkFaces(K, R)) if (F.which === 0 || K.fr.includes(right ? 2 : 1) && F.which === (right ? 2 : 1)) { const a = F.which ? 0 : right ? half + 0.03 : 0, e = F.which ? F.L : right ? F.L : F.L - half - 0.03; const G = { ...F, c0: F.which ? F.c0 : !right && F.c0, c1: F.which ? F.c1 : right && F.c1 }; pkBar(G, a, e, y1 + 0.16, y1 + 0.75, 0.02, b.wall, -0.34); sbWall(F, a, -0.34, e, -0.34, 0, -1, y1, y1 + 0.75, shade(b.wall, 0.85)); }
      sbFlat(F0, right ? half : 0, right ? w : w - half, R.n0 - R.n1, 0, y1 - 0.004, b.roof); }   // (the low building's roof, which the kiln stands on)
    pkDisc(F0, t, o, r * 0.415, 0, PK_TURN, kiln ? 10 : 7, y + h * 0.997, shade(c, 0.4));
  }
  const clear = k === 1 || k === 4 ? w - Math.max(6, w - 3.7) : 0, near = M(9) < 0.5;   // (what else is on the roof keeps off the kiln)
  if (k !== 0) pkRoofTop(K, { a0: P.a0 + (near ? clear : 0), a1: P.a1 - (near ? 0 : clear), n0: P.n0 + 0.8, n1: P.n1 }, top);
};
// A big panel of the works' tiles: a sun over waves of colour.
function pkArt(F: SbFace, t: number, y: number, r: number, cs: number[], edge: number) { sbQ(F, t - r * 1.1, t + r * 1.1, 0.03, y - 0.1, y + r * 1.7, edge); sbQ(F, t - r, t + r, 0.045, y, y + r * 1.6, cs[1]); for (let i = 0; i < 7; i++) { const a = Math.PI * i / 7, e = Math.PI * (i + 1) / 7; sbTri(F, [t, 0.06, y + r * 0.4], [t - Math.cos(a) * r * 0.95, 0.06, y + r * 0.4 + Math.sin(a) * r * 1.1], [t - Math.cos(e) * r * 0.95, 0.06, y + r * 0.4 + Math.sin(e) * r * 1.1], [0, 1, 0], i % 2 ? cs[2] : cs[0]); } sbQ(F, t - r, t + r, 0.07, y + r * 0.1, y + r * 0.38, cs[0]); }

// A substation: tall slit windows and a great portal in a blank wall. Its model picks the head.
const pkPowerhouse: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w, fr } = K, k = Mi(3, 5), yg = SB_G + 4.4, top = yg + (b.floors - 1) * (3.5 + M(2) * 0.4) + 0.4, deep = 0.06; sbGround(b, s, R, SB_G, yg, b.wall, fr, deep); pkBoxes(K, R, yg, top, b.wall, deep, b.floors - 1, null);
  const vault = k === 1, wide = M(4) < 0.5; if (vault) sbVault(b, s, { a0: R.a0 + 0.5, a1: R.a1 - 0.5, n0: R.n0 + 0.5, n1: R.n1 - 0.3 }, top, Math.min(4.2, w * 0.26), b.roof, b.wall, true); pkRoof(K, pkBehind(K, R, 0.3), top, 0.4);
  for (const F of pkFaces(K, R)) {
    const L = F.L, front = !F.which, D = front ? b.door - F.a : L / 2, [p, q] = front ? [pkKeep(b)[0] - F.a, pkKeep(b)[1] - F.a] : [D, D]; pkWallFloor(K, F, yg, b.wall, "stone"); sbSkin(F, yg, top + 0.4, b.wall, b.mat);
    const hw = front ? Math.max((q - p) / 2 + 0.35, Math.min(2.6, L * 0.17)) : 0, c = front ? Math.max(hw + 0.1, Math.min(L - hw - 0.1, D)) : -9, yp = Math.max(SB_LOW + 0.05, entryOf(b) ? entryOf(b)!.top + 0.75 : 0);
    // Its windows: slits, wide steel ones, or tall round-headed ones, from near the ground to near the top. Those beside the entrance start over it.
    const style = ([k === 0 && wide ? "slit" : "arch", "arch", "steel", "slit", "high"] as const)[k], tall = k === 0 || k === 1 || k === 4, n = sbRound(L / (style === "slit" ? 1.9 : style === "high" ? 2.4 : 3.6), 3), pit = L / n, sw = style === "slit" ? 0.42 : style === "high" ? 0.34 : Math.min(1.15, pit * 0.34), ends: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = pit * (i + 0.5); if (front && tall && Math.abs(t - c) < hw + sw + 0.35) continue; const clash = front && t + sw > p - 0.25 && t - sw < q + 0.25, foot = style === "high" ? top - 3.6 : clash ? yp + (tall ? 0 : 0.6) : SB_G + 1.3, head = top - (style === "arch" ? 0.9 + sw : 0.8), j = sbRound((head - foot) / 2.6, 1); ends.push(t);
      if (style === "steel") for (let f = 0; f < b.floors; f++) { const a = f ? yg + (top - yg) * (f - 1) / (b.floors - 1) + 0.7 : SB_G + 1.2, z = f ? yg + (top - yg) * f / (b.floors - 1) - 0.4 : yg - 0.4; if (f || !clash) sbPic(F, t - pit * 0.36, t + pit * 0.36, 0.02, a, z, PK_STEEL, 0xffffff, K.cell + i, f); }
      else sbQ(F, t - sw, t + sw, 0.02, foot, head, 0xffffff, PK_PANE[0], K.cell + i, style === "arch" ? 1 : 0.5, 0, j);
      if (style === "arch") for (let e = 0; e < 5; e++) { const a = Math.PI * e / 5, z = Math.PI * (e + 1) / 5; sbTri(F, [t, 0.02, head], [t - Math.cos(a) * sw, 0.02, head + Math.sin(a) * sw], [t - Math.cos(z) * sw, 0.02, head + Math.sin(z) * sw], [0, 1, 0], 0x24343c); }
      if (style !== "steel") { const m = s.mark(); sbBar(F, t - sw - 0.12, t + sw + 0.12, foot - 0.16, foot, 0.12, b.trim, 0, "ftu"); s.fineFrom(m); }
    }
    const m = s.mark(); if (style === "slit" || k === 2) for (let i = 1; i < n; i++) { const t = pit * i; if (front && ((tall && Math.abs(t - c) < hw + 0.45) || (t > p - 0.3 && t < q + 0.3))) continue; sbBar(F, t - 0.2, t + 0.2, SB_G, top - 0.6, 0.18, K.own, 0, "fet"); } if (n > 6) s.fineFrom(m);
    if (front && tall) {   // the portal: a tall window over the door, in a stepped frame, or under a round head
      const yt = k === 4 ? top + 1.6 : top - 0.35, g = hw - 0.62; if (k === 1) {
        const r = hw * 0.8, ys = yt - r - 0.3; for (const [e, o, cc] of [[r + 0.3, 0.3, K.con], [r, 0.16, b.accent]]) { for (const d of [-1, 1]) sbBar(F, d < 0 ? c - e : c + e - 0.3, d < 0 ? c - e + 0.3 : c + e, yp, ys, o, cc, 0, "fe"); pkFan(F, c, ys, e, [cc], cc, 8, o, o - 0.01); } sbQ(F, c - r + 0.3, c + r - 0.3, 0.03, yp, ys, 0xffffff, PK_PANE[0], K.cell, 2, 0, Math.max(1, Math.round((ys - yp) / 2.6))); pkFan(F, c, ys, r - 0.3, [0x24343c, 0x34506a], K.con, 6, 0.18, 0.02);
      } else {
        for (let i = 0; i < 3; i++) { const e = hw + 0.05 - i * 0.22, z = yt - i * 0.3, o = [0.42, 0.28, 0.14][i], cc = i % 2 ? b.accent : K.con; for (const d of [-1, 1]) pkBar(F, d < 0 ? c - e : c + e - 0.22, d < 0 ? c - e + 0.22 : c + e, yp, z, o, cc, 0, "fe"); pkBar(F, c - e + 0.22, c + e - 0.22, z - 0.3, z, o, cc, 0, "fu"); if (!i) sbFlat(F, c - e, c + e, k === 4 ? -0.4 : 0, o, z, cc); }
        const a = yp + 0.1, z = yt - 1; if (g > 0.3) sbQ(F, c - g, c + g, 0.03, a, z, 0xffffff, PK_PANE[0], K.cell, 2, 0, Math.max(1, Math.round((z - a) / 2.6)));
      }
      if (k === 4) { sbWall(F, c - hw - 0.05, -0.4, c + hw + 0.05, -0.4, 0, -1, top, yt, K.own); sbQ(F, c - hw + 0.1, c + hw - 0.1, 0.012, top + 0.4, yt, b.wall); for (const d of [-1, 1]) sbWall(F, c + d * (hw + 0.05), -0.4, c + d * (hw + 0.05), 0, d, 0, top, yt, K.con); pkFan(F, c, yt, hw * 0.8, [b.accent, K.con], b.trim, 7, 0.1, 0.4); }
    } else if (front) {   // a canopy, whose ends keep off the planes of the piers' sides
      let e = hw; for (let i = 1; i < n; i++) for (const x of [pit * i - 0.2, pit * i + 0.2]) if (Math.min(Math.abs(c - e - x), Math.abs(c + e - x)) < 0.02) e -= 0.045;
      pkBar(F, c - e, c + e, yp, yp + 0.35, 0.6, K.con, 0, "fetu");
    }
    pkBar(F, 0, L, top + 0.4, top + 0.72, 0.2, K.con, -0.4, "fetub"); const h = top + 0.72;
    if (k === 0) pkSteps(F, front ? c : L / 2, h, [[Math.min(L / 2, hw + 2.6), 0.7, b.wall], [Math.min(L / 2, hw + 1.4), 0.7, K.con], [Math.max(1, hw * 0.6), 1, b.wall]], 0, 0.6);
    else if (vault && front) { const e = L * 0.4, r = Math.min(3.6, w * 0.22); pkShape(F, [[0.03, h + 0.02], ...pkBow(L / 2 - e, L / 2 + e, h + 0.02, r, 8), [L - 0.03, h + 0.02]], h - 0.01, b.wall, K.con, 0, 0.45); pkFan(F, L / 2, h + 0.15, r * 0.66, [0x34506a, 0x46667f], K.con, 7, 0.02, 0.02); }
    else if (k === 2) for (const t of front ? [1.1, L - 1.1] : [L - 1.1]) { pkSlab(F, t - 1, t + 1, h, h + 1.7, -2, 0.02, b.wall); pkSlab(F, t - 0.65, t + 0.65, h + 1.7, h + 2.5, -1.6, -0.35, K.con); const m = s.mark(); for (const x of [-0.45, 0, 0.45]) sbQ(F, t + x - 0.1, t + x + 0.1, 0.035, h + 0.35, h + 1.4, b.accent); s.fineFrom(m); }
    else if (k === 3) { sbBar(F, 0, L, h, h + 0.5, 0.45, b.wall, -0.4, "fetub"); const m = s.mark(), j = sbRound(L / 1.3, 6, 16); for (let i = 0; i < j; i++) sbQ(F, L * (i + 0.3) / j, L * (i + 0.7) / j, 0.02, top - 0.55, top + 0.15, b.accent); s.fineFrom(m); }
  }
  if (k === 3 || k === 2) { const m = s.mark(), F = sbFace(b, s, R, 0); for (let i = 0; i < 3; i++) { const [x, z] = sbPt(F, w * (0.3 + i * 0.2), -4); s.cyl(x, top + 1.1, z, 0.16, 2.2, 0x6b4a3a, 5); for (const y of [1.2, 1.7, 2.2]) s.cyl(x, top + y, z, 0.34, 0.14, 0x8a5a44, 6); } s.fineFrom(m); }
  if (!vault) pkRoofTop(K, { ...R, n0: R.n0 + 5 }, top);
};

// A garage for cars in decks. Its model picks open decks, a gridded front with a lift tower, a ramp that shows, a wheel's arch over the way in, or slats.
const pkMotorhall: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, fr } = K, k = Mi(3, 5), up = b.floors - 1, fh = 2.95 + M(2) * 0.25, y1 = SB_G + 4.3, top = y1 + up * fh, open = k === 0 || k === 2 || k === 4, rec = open ? 0.85 : PK_REC, dark = 0x24272b;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.06); pkBoxes(K, R, y1, top, b.wall, rec + 0.02, up, null); pkRoof(K, pkBehind(K, R, 0.35), top, 0.4); let car = -1;
  for (const F of pkFaces(K, R)) {
    const L = F.L, front = !F.which, low = M(4) < 0.5 ? b.wall : K.own; pkWallFloor(K, F, y1, low, "plain");
    const free = pkFree(K, F).sort((p, q) => q[1] - q[0] - p[1] + p[0]); free.forEach(([a, z], i) => {
      let t = a; if (!i && z - a > 2.9) { const cw = Math.min(4.6, z - a - 0.4), c0 = a + 0.2, c1 = c0 + cw; if (front) car = (c0 + c1) / 2; t = c1 + 0.5; sbQ(F, c0, c1, 0.02, SB_G, SB_G + 3.2, front ? 0x191b1e : dark); if (!front || M(5) < 0.4) sbPic(F, c0, c1, 0.035, SB_G + (front ? 1.7 : 0), SB_G + 3.2, [sbVar(FACADE.DOCK, b.model % 2), 18, 12, 110, front ? 60 : 114], 0xffffff); const m = s.mark(); for (const [p, q] of [[c0 - 0.22, c0], [c1, c1 + 0.22]]) sbBar(F, p, q, SB_G, SB_G + 3.2, 0.1, b.accent, 0, "fe"); sbBar(F, c0 - 0.22, c1 + 0.22, SB_G + 3.2, SB_G + 3.5, 0.1, b.accent, 0, "ftu"); s.fineFrom(m); }
      const n = Math.floor((z - t + 0.4) / 3.4) || +(z - t > 1.6); for (let j = 0; j < n; j++) { const p = t + (z - t) * j / n + 0.2, q = t + (z - t) * (j + 1) / n - 0.2; sbPic(F, p, q, 0.02, SB_G + (b.shop ? 0.5 : 1.1), SB_G + 3.2, b.shop ? SB_GLASS4 : PK_STEEL, 0xffffff, K.cell + j); }
    });
    pkBar(F, 0, L, y1 - 0.14, y1 + 0.14, 0.13, b.trim, -rec - 0.04, "ftu"); const pc = b.wall; if (open) sbQ(F, F.c0 ? rec : 0.02, L - (F.c1 ? rec : 0.02), -rec, y1, top, dark);
    if (open && !(k === 2 && front)) {   // decks behind their parapets
      for (let f = 0; f <= up; f++) { const y = y1 + fh * f; sbBar(F, 0, L, f ? y - 0.35 : y + 0.14, y + 1, 0, pc, -rec, f === up ? "ftub" : "ftu"); } const r = s.mark(); for (let f = 0; f <= up; f++) pkBar(F, 0, L, y1 + fh * f + 0.62, y1 + fh * f + 0.78, 0.06, K.con, 0, "f"); const n = sbRound(L / 4.4, 2); for (let i = 1; i < n; i++) sbQ(F, L * i / n - 0.17, L * i / n + 0.17, -0.3, y1 + 0.9, top, K.own); s.fineFrom(r);
      if (k === 4) { const n = sbRound(L / 0.95, 6, 22), one = front && M(6) < 0.6; for (let i = 0; i < n; i++) { const x = i / (n - 1), t = 0.2 + (L - 0.4) * x, h = one ? 0.7 + 2.2 * Math.abs(Math.sin(x * Math.PI * (1 + Mi(7, 2)))) : 1.4, g = s.mark(); pkSlab({ ...F, c0: false, c1: false }, t - 0.13, t + 0.13, y1 + 0.3, top + h, -0.1, 0.32, i % 4 === 2 ? b.accent : K.mass); if (i % 2) s.fineFrom(g); } }
    } else if (k === 2) {   // the ramp crosses the front from deck to deck
      const n = Math.max(1, up), rise = Math.min(fh * 0.9, L * 0.2); sbBar(F, 0.55, L - 0.55, y1 + 0.14, y1 + 0.6, 0, pc, -rec, "ftu"); for (let f = 0; f < n; f++) { const y = y1 + fh * f + 0.3, d = M(6) < 0.5, h = (t: number) => y + rise * (d ? t / L : 1 - t / L); for (const o of [0, -0.25]) sbSlope(F, [0.02, o - 0.02, h(0)], [L - 0.02, o - 0.02, h(L)], [L - 0.02, o - 0.02, h(L) + 1.05], [0.02, o - 0.02, h(0) + 1.05], [0, o ? -1 : 1, 0], pc); const r = s.mark(); sbSlope(F, [0.02, -0.25, h(0) + 1.05], [L - 0.02, -0.25, h(L) + 1.05], [L - 0.02, 0, h(L) + 1.05], [0.02, 0, h(0) + 1.05], [0, 0, 1], K.con); sbSlope(F, [0.02, -rec, h(0)], [L - 0.02, -rec, h(L)], [L - 0.02, 0, h(L)], [0.02, 0, h(0)], [0, 0, -1], K.own); sbSlope(F, [0.02, -rec, h(0) + 0.02], [L - 0.02, -rec, h(L) + 0.02], [L - 0.02, 0, h(L) + 0.02], [0.02, 0, h(0) + 0.02], [0, 0, 1], dark); sbSlope(F, [0.02, 0.02, h(0) + 0.6], [L - 0.02, 0.02, h(L) + 0.6], [L - 0.02, 0.02, h(L) + 0.8], [0.02, 0.02, h(0) + 0.8], [0, 1, 0], b.accent); s.fineFrom(r); }
      pkWall(F, 0, 0.55, y1 + 0.14, top + 0.93, K.own, b.mat, rec); pkWall(F, L - 0.55, L, y1 + 0.14, top + 0.93, K.own, b.mat, rec); for (const [on, a, z, x] of [[F.c0, 0.02, 0.53, 0.53], [F.c1, L - 0.53, L - 0.02, L - 0.53]] as const) if (on) { sbWall(F, a, -0.02, z, -0.02, 0, -1, y1 + 0.14, top + 0.93, shade(K.own, 0.85)); sbWall(F, x, -rec - 0.02, x, -0.02, a < 1 ? -1 : 1, 0, y1 + 0.14, top + 0.93, shade(K.own, 0.85)); } for (const t of [0.275, L - 0.275]) sbFlat(F, t - 0.27, t + 0.27, -0.8, 0, top + 0.93, K.con); if (up) pkBar(F, 0.55, L - 0.55, top + 0.3, top + 1.1, -0.06, pc, -rec, "ftu"); pkBack(F, rec, top, top + (up ? 1.1 : 0.93), pc);
    } else {   // steel windows in a grid
      const n = sbRound(L / 3.8, 2), pw = 0.5; const p = (L - pw) / n, tm = front && k === 1 ? Math.max(1.5, Math.min(L - 1.5, car < 0 ? L * 0.5 : car)) : -9;   // (the lift tower's middle)
      if (up) for (let i = 0; i < n; i++) { const a = pw + p * i, z = p * (i + 1), by = z > tm - 1.3 && a < tm + 1.3; for (const [c, e] of by ? [[a, tm - 1.3], [tm + 1.3, z]] : [[a, z]]) if (by && e - c < 1.4) { if (e - c > 0.02) sbQ(F, c, e, -0.01, y1 + 0.14, top - 0.25, b.wall); } else for (let f = 0; f < up; f++) sbPic(F, c + (c > a ? 0.15 : 0), e - (e < z ? 0.15 : 0), -rec + 0.03, y1 + fh * f + 0.75, y1 + fh * (f + 1) - 0.3, PK_STEEL, 0xffffff, K.cell + i, f); }
      for (let i = 0; i <= n; i++) if (up) pkBar(F, i ? p * i : 0, i < n ? p * i + pw : L, y1 + 0.14, top + (i % n ? 0.05 : 1.3), i % n ? 0 : 0.1, b.wall, -rec, i % n ? "fet" : "fetb"); pkBar(F, 0, L, top - 0.25, top + 0.85, -0.03, b.wall, -rec - 0.1, "ftub"); const q = s.mark(); pkBar(F, 0, L, top + 0.35, top + 0.55, 0.05, K.con, -0.02, "f"); s.fineFrom(q);
    }
    if (open) for (const [t, d] of [[0.03, -1], [L - 0.03, 1]]) if (!(d < 0 ? F.c0 : F.c1)) for (const e of [d, -d]) sbWall(F, t + (e - d) * 0.006, -rec - 0.02, t + (e - d) * 0.006, -0.012, e, 0, y1, top + 0.9, K.own);
    if (front) {
      const c = car < 0 ? L * 0.5 : car, G = { ...F, c0: false, c1: false }; if (k === 3 || k === 0 && M(8) < 0.5) { const r = Math.min(2.6, L * 0.2, c - 0.2, L - c - 0.2), y = top + (k === 0 ? 1 : 0.85); pkFan(F, c, y, r, [K.con, K.con], b.trim, 8, 0.04, 0.5); pkFan(F, c, y, r * 0.72, [b.accent], b.accent, 8, 0.07, 0.02); pkFan(F, c, y, r * 0.34, [K.con], K.con, 6, 0.09, 0.02); }
      else if (k === 1 || k === 0) { const t = Math.max(1.5, Math.min(L - 1.5, c)), h = top + 3 + M(9) * 1.8; pkSlab(G, t - 1.3, t + 1.3, y1 + 0.14, h - 0.8, -3, 0.25, K.mass); pkSlab(G, t - 0.85, t + 0.85, h - 0.8, h, -2.4, 0.1, b.wall); const q = s.mark(); for (const x of [-0.7, 0, 0.7]) sbQ(F, t + x - 0.14, t + x + 0.14, 0.265, y1 + 0.6, h - 1.2, x ? b.wall : b.accent); s.fineFrom(q); }
    }
  }
  if (k !== 1) pkRoofTop(K, { ...R, n0: R.n0 + 3 }, top, true);
};

// A thin roof plate between four corners, whose height at (t, o) is `y`.
function pkPlate(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: (t: number, o: number) => number, th: number, c: number, edge: number, under: number) {
  const P = (t: number, o: number, d = 0) => [t, o, y(t, o) - d] as const, q: [number, number][] = [[t0, o1], [t1, o1], [t1, o0], [t0, o0]], n = [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]] as const;
  sbSlope(F, P(t0, o1), P(t1, o1), P(t1, o0), P(t0, o0), [0, 0, 1], c); const u = F.s.mark(); sbSlope(F, P(t0, o1, th), P(t1, o1, th), P(t1, o0, th), P(t0, o0, th), [0, 0, -1], under); F.s.fineFrom(u);
  for (let i = 0; i < 4; i++) { const a = q[i], z = q[(i + 1) % 4], m = F.s.mark(); sbSlope(F, P(...a), P(...z), P(...z, th), P(...a, th), n[i], edge); if (i) F.s.fineFrom(m); }
}
// A drive-in diner or a salon of the motor age: glass under one bold roof, and a pylon. Its model picks the roof.
const pkStarlite: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R, w, fr } = K, k = Mi(3, 6), up = b.floors - 1, y1 = pkShopFloor(K, 3.75, { head: 3.2, c: M(4) < 0.5 ? b.accent : K.con, pier: 0.22, pitch: 2.6 + M(5) * 1.2, fill: () => (M(6) < 0.6 ? "lobby" : "shop"), rec: 0.25 }), top = y1 + up * 3.2, F = sbFace(b, s, R, 0), L = F.L, right = b.door - R.a0 < w / 2, hot = b.accent, paint = K.con;
  if (up) { pkBoxes(K, R, y1, top, b.wall, 0.06, 1, null); for (const G of pkFaces(K, R)) { pkWall(G, 0, G.L, y1, top, b.wall, b.mat, 0.06); const n = sbRound(G.L / (M(11) < 0.5 ? 3 : 4.6), 2), tall = M(12) < 0.5; pkPics(K, G, 0.3, G.L - 0.3, n, 0.02, y1, 3.2, 1, tall ? SB_FOUR : SB_TWO, M(11) < 0.5 ? 0.12 : 0.7, tall ? 0.5 : 1, 0.45); pkBar(G, 0, G.L, y1 - 0.02, y1 + 0.3, 0.3, hot, 0); } }
  const e0 = fr.includes(1) ? -0.7 : 0.02, e1 = fr.includes(2) ? L + 0.7 : L - 0.02, out = Math.min(F.high, 1.2), D = R.n1 - R.n0, under = shade(paint, 0.75), roof = lerpColor(b.roof, hot, 0.25); sbFlat(F, 0, L, -D, 0, top - 0.004, b.roof); sbWall(F, 0.02, -D, L - 0.02, -D, 0, -1, top, top + 0.02, b.wall);
  // The glass or wall that fills the space under a raised roof, on every front and at the back.
  const fill = (y: (t: number) => number, o: number, n = 1, glass = true) => { for (let i = 0; i < n; i++) { const a = 0.02 + (L - 0.04) * i / n, z = 0.02 + (L - 0.04) * (i + 1) / n; sbSlope(F, [a, o, top], [z, o, top], [z, o, y(z)], [a, o, y(a)], [0, 1, 0], glass ? 0x3d5a70 : b.wall); } };
  if (k === 0) {   // one tilted plane, high at the street
    const d = Math.min(D, 9), h = 2.3 + M(7), y = (_t: number, o: number) => top + 0.5 + h * (o + d) / (d + out); pkPlate(F, e0, e1, -d, out, y, 0.35, roof, hot, under); fill(() => y(0, -0.2) - 0.33, -0.2); sbWall(F, 0.03, -d + 0.1, L - 0.03, -d + 0.1, 0, -1, top, y(0, -d) - 0.2, b.wall); for (const [t, x] of [[0.03, -1], [L - 0.03, 1]]) sbSlope(F, [t, -d + 0.1, top], [t, -0.2, top], [t, -0.2, y(0, -0.2) - 0.33], [t, -d + 0.1, y(0, -d) - 0.2], [x, 0, 0], b.wall); const m = s.mark(), n = sbRound(L / 2.4, 2); for (let i = 1; i < n; i++) sbQ(F, L * i / n - 0.05, L * i / n + 0.05, -0.18, top, y(0, -0.2) - 0.35, paint); s.fineFrom(m);
  } else if (k === 1) {   // folded plates
    const n = 2 * sbRound(L / 4.6, 2, 5), h = 1.5 + M(7) * 0.6, base = top + 0.35, zig = (i: number) => base + (i % 2 ? h : 0), at = (t: number) => { const u = (t - e0) / (e1 - e0) * n, i = Math.min(n - 1, Math.floor(u)); return zig(i) + (zig(i + 1) - zig(i)) * (u - i) - 0.2; }; for (const [t, d] of [[0.03, -1], [L - 0.03, 1]]) sbWall(F, t, -7.9, t, -0.2, d, 0, top, at(t), b.wall); for (let i = 0; i < n; i++) { const a = e0 + (e1 - e0) * i / n, z = e0 + (e1 - e0) * (i + 1) / n; pkPlate(F, a, z, -8, out, (t) => zig(i) + (zig(i + 1) - zig(i)) * (t - a) / (z - a), 0.28, i % 2 ? paint : roof, hot, under); const A = Math.max(0.02, a), Z = Math.min(L - 0.02, z); sbSlope(F, [A, -0.2, top], [Z, -0.2, top], [Z, -0.2, at(Z)], [A, -0.2, at(A)], [0, 1, 0], 0x3d5a70); sbSlope(F, [A, -7.9, top], [Z, -7.9, top], [Z, -7.9, at(Z)], [A, -7.9, at(A)], [0, -1, 0], b.wall); }
  } else if (k === 2) {   // a saucer on a glazed drum
    const r = Math.min(L / 2 - 0.1, D / 2 - 0.4, 4.6 + M(7)), oc = -r + (r < L / 2 ? 0.3 : 0), m = L / 2; pkArc(F, m, oc, r * 0.66, 0, PK_TURN, 12, top, top + 1.2, 0xffffff, [PK_PANE[0], 0, 64], 0.5, K.cell); const [x, z] = sbPt(F, m, oc); s.lathe("pksaucer", [[0.62, 0], [1, 0.42], [1, 0.58], [0.6, 0.86], [0.22, 1], [0, 1]], x, top + 1.15, z, r, 1.6 + M(8) * 0.5, paint, 14); const q = s.mark(); pkHoop(F, m, oc, r - 0.02, 0.05, 0, PK_TURN, 14, top + 1.95, top + 2.08, hot); s.fineFrom(q); s.cone(x, top + 4, z, 0.22, 2.8, hot, 4);
    for (const G of pkFaces(K, R)) pkBar(G, 0, G.L, y1 + (up ? 3.2 : 0), top + 0.4, 0.4, hot, -0.2);
  } else if (k === 3) {   // a butterfly: two planes that rise from a gutter
    const c = L * (right ? 0.62 : 0.38), h = 1.9 + M(7) * 0.7, y = (t: number) => top + 0.55 + h * Math.abs(t - c) / Math.max(c, L - c); for (const [a, z] of [[e0, c], [c, e1]]) pkPlate(F, a, z, -8, out, y, 0.32, roof, hot, under); for (const [a, z] of [[0.02, c], [c, L - 0.02]]) for (const [o, d] of [[-0.2, 1], [-7.9, -1]]) sbSlope(F, [a, o, top], [z, o, top], [z, o, y(z) - 0.3], [a, o, y(a) - 0.3], [0, d, 0], d > 0 ? 0x3d5a70 : b.wall); for (const [t, d] of [[0.03, -1], [L - 0.03, 1]]) sbWall(F, t, -7.9, t, -0.2, d, 0, top, y(t) - 0.3, b.wall);
  } else if (k === 4) {   // a low arch from one side to the other
    const n = 6, h = 2 + M(7) * 0.9, y = (t: number) => top + 0.4 + h * (1 - (2 * (t - e0) / (e1 - e0) - 1) ** 2); for (const [t, d] of [[0.03, -1], [L - 0.03, 1]]) sbWall(F, t, -7.9, t, -0.2, d, 0, top, y(t) - 0.25, b.wall); for (let i = 0; i < n; i++) { const a = e0 + (e1 - e0) * i / n, z = e0 + (e1 - e0) * (i + 1) / n; pkPlate(F, a, z, -8, out, pkChord(y, a, z), 0.34, paint, hot, under); const A = Math.max(0.02, a), Z = Math.min(L - 0.02, z); for (const [o, d] of [[-0.2, 1], [-7.9, -1]]) sbSlope(F, [A, o, top], [Z, o, top], [Z, o, y(Z) - 0.3], [A, o, y(A) - 0.3], [0, d, 0], d > 0 ? 0x3d5a70 : b.wall); }
  } else {   // a flat slab roof, cut by a leaning wall of stripes
    for (const G of pkFaces(K, R)) pkBar(G, 0, G.L, Math.max(SB_LOW, top), top + 0.6, 0.85, paint, -0.4, "fetub"); for (const [t0, t1, h] of [[0.02, 0.02, -1], [L - 0.02, L - 0.02, 1], [0.02, L - 0.02, 0]]) sbWall(F, t0, -D + 0.1, t1, h ? -0.35 : -D + 0.1, h, h ? 0 : -1, top, top + 0.58, b.wall); sbFlat(F, 0.02, L - 0.02, -D + 0.1, -0.3, top + 0.58, b.roof); const a = right ? L * 0.62 : L * 0.12, z = a + L * 0.26, x = right ? 0.5 : -0.5, y = top + 0.62, h = 2.8 + M(7); for (const [o, d] of [[0.2, 1], [-0.5, -1]]) for (let i = 0; i < 4; i++) { const p = a + (z - a) * i / 4, q = a + (z - a) * (i + 1) / 4; sbSlope(F, [p, o, y], [q, o, y], [q + x, o, y + h], [p + x, o, y + h], [0, d, 0], i % 2 ? paint : hot); } for (const [t, d] of [[a, -1], [z, 1]]) sbSlope(F, [t, -0.5, y], [t, 0.2, y], [t + x, 0.2, y + h], [t + x, -0.5, y + h], [d, 0, 0], hot); sbFlat(F, a + x, z + x, -0.5, 0.2, y + h, paint);
  }
  if (k !== 2 && k !== 5) {   // the pylon
    const t = right ? L - 1.3 : 1.3, y = top + 5.6 + M(9) * 2.6, G = { ...F, c0: false, c1: false }, kind = Mi(10, 3), o = -1.2; if (kind === 0) { for (const x of [-0.45, 0.45]) pkSlab(G, t + x - 0.1, t + x + 0.1, top, y, o - 0.2, o, paint); const c = y - 1; for (const [d, f] of [[1, 0.02], [-1, -0.22]]) { sbSlope(F, [t - 1.15, o + f, c], [t, o + f, c - 1.5], [t + 1.15, o + f, c], [t, o + f, c + 1.5], [0, d, 0], hot); sbSlope(F, [t - 0.6, o + f + d * 0.02, c], [t, o + f + d * 0.02, c - 0.8], [t + 0.6, o + f + d * 0.02, c], [t, o + f + d * 0.02, c + 0.8], [0, d, 0], paint); } }
    else if (kind === 1) { for (const [z0, z1] of [[o - 0.5, o]]) for (const [z, d] of [[z1, 1], [z0, -1]]) sbSlope(F, [t - 0.35, z, top], [t + 0.35, z, top], [t + 1.1, z, y], [t - 1.1, z, y - 0.8], [0, d, 0], hot); for (const d of [-1, 1]) sbSlope(F, [t + d * 0.35, o - 0.5, top], [t + d * 0.35, o, top], [t + d * 1.1, o, d > 0 ? y : y - 0.8], [t + d * 1.1, o - 0.5, d > 0 ? y : y - 0.8], [d, 0, 0], shade(hot, 0.85)); sbSlope(F, [t - 1.1, o - 0.5, y - 0.8], [t + 1.1, o - 0.5, y], [t + 1.1, o, y], [t - 1.1, o, y - 0.8], [0, 0, 1], paint); }
    else { const [x, z] = sbPt(F, t, o); s.tubeSeg(x, (top + y) / 2, z, 0.14, y - top, paint, 5); for (let i = 0; i < 3; i++) pkSlab(G, t - 1 + i * 0.22, t + 1 - i * 0.22, y - 2.6 + i * 0.8, y - 1.95 + i * 0.8, o - 0.2, o + 0.2, i % 2 ? paint : hot); }
  }
  if (k === 5) pkRoofTop(K, { ...R, n0: R.n0 + 6 }, top + 0.6);
};
// The straight line between a curve's heights at a and z.
const pkChord = (y: (t: number) => number, a: number, z: number) => (t: number) => y(a) + (y(z) - y(a)) * (t - a) / (z - a);

// New shops and offices under the Crest Law, which asks for a stepped or a lit head. Its model picks fins, a stone frame, folded glass, blocks that step, a lattice or arches.
const pkFinshop: SbDraw = (b, _g, s, rnd) => {
  const K = pkStart(b, s, rnd), { M, Mi, R } = K, k = Mi(3, 6), up = b.floors - 1, fh = 3.5 + M(2) * 0.3, rec = k === 1 ? 0.6 : PK_REC, dk = lerpColor(b.wall, 0x2c2f36, 0.75), set = k === 3 && up > 1 ? 1 : 0, main = up - set, glass = b.mat === "glass" ? lerpColor(b.wall, 0xffffff, 0.75) : 0xffffff;
  const y1 = pkShopFloor(K, 4.5, { head: 3.7, c: M(4) < 0.5 ? dk : b.wall, pier: 0.3, pitch: 3.8 + M(5) * 1.4, fill: () => (M(6) < 0.5 ? "lobby" : "shop"), sign: M(7) < 0.4 }), top = y1 + main * fh; pkBoxes(K, R, y1, top, k === 0 || k === 2 || k === 4 ? dk : b.wall, rec + 0.02, main, null); pkRoof(K, pkBehind(K, R, rec), top, 0.4);
  const pane = [PK_PANE, [sbVar(FACADE.CURTAIN, 3), 0, 128] as PkWin][Mi(8, 2)];
  for (const F of pkFaces(K, R)) {
    const L = F.L, front = !F.which, m = L / 2, wall = (n: number, o = -rec + 0.03) => { sbTiled(F, 0.01, L - 0.01, o, y1, fh, main, pane[0], glass, n, K.cell); const q = s.mark(); for (const [on, a, z] of [[F.c0, 0.01, rec], [F.c1, L - rec, L - 0.01]] as const) if (on) sbWall(F, a, o - 0.01, z, o - 0.01, 0, -1, y1, top, dk); s.fineFrom(q); }; pkBar(F, 0, L, y1 - 0.1, y1 + 0.12, 0.1, K.con, 0, "ftu");
    if (k === 0) {   // metal fins, their tops in steps
      const n = sbRound(L / 1.3, 6, 18), peak = front ? [0.5, 0.2, 0.8][Mi(9, 3)] : 0.5; wall(sbRound(L / 3, 2)); pkBar(F, 0, L, top - 0.3, top + 0.5, -0.1, dk, -rec, "ftu"); for (let i = 0; i <= n; i++) { const x = i / n, t = 0.12 + (L - 0.24) * x, h = 0.7 + Math.max(0, 4 - Math.floor(Math.abs(x - peak) * 11)) * 0.62, q = s.mark(); pkSlab(F, t - 0.09, t + 0.09, y1 + 0.12, top + h, -rec + 0.05, 0.3, K.con); if (i % 2) s.fineFrom(q); }
    } else if (k === 1) {   // deep stone frames, some two storeys tall, under steps to one side
      const n = sbRound(L / 3.6, 2), p = (L - 0.6) / n; for (let i = 0; i < n; i++) for (let f = 0; f < main; f++) sbPic(F, 0.6 + p * i, p * (i + 1), -rec + 0.03, y1 + fh * f + 0.12, y1 + fh * (f + 1) - 0.45, SB_TWO, glass, K.cell + i, f); for (let i = 0; i <= n; i++) pkBar(F, i ? p * i : 0, i < n ? p * i + 0.6 : L, y1 + 0.12, top - 0.02, 0, b.wall, -rec, "fe"); for (let f = 1; f <= main; f++) if (f === main || (f + Mi(9, 2)) % 2 === 0 || main < 3) pkBar(F, 0, L, y1 + fh * f - 0.45, y1 + fh * f + (f === main ? 0.7 : 0.1), 0.02, b.wall, -rec, f === main && F.which ? "fetu" : "ftu"); const zb = s.mark(); sbWall(F, 0.02, -rec, L - 0.02, -rec, 0, -1, top - 0.01, top + 0.7, shade(b.wall, 0.85)); s.fineFrom(zb); const flip = M(10) < 0.5 && front, e = flip ? L * 0.7 : front ? L * 0.3 : m; let y = top + 0.7; [[0.29, 0.8], [0.19, 0.8], [0.09, 0.9]].forEach(([f, h], i) => { pkSlab(F, Math.max(0.02, e - L * f), Math.min(L - 0.02, e + L * f), y, y + h, -3 + i * 0.6, 0.02, i === 1 ? K.con : b.wall); y += h; });
    } else if (k === 2) {   // glass folded in and out, each fold ending in a point
      const n = sbRound(L / 2.8, 2, 8), p = L / n, o = Math.min(0.62, F.high - 0.05); for (let i = 0; i < n; i++) { const a = i ? p * i : 0.02, z = i < n - 1 ? p * (i + 1) : L - 0.02, c = p * (i + (M(9) < 0.5 ? 0.5 : 0.28)), h = top + 0.6 + (i % 2 ? 0.25 : 0.8) + M(11) * 0.5; for (const [t0, o0, t1, o1, d] of [[a, 0, c, o, -1], [c, o, z, 0, 1]]) { sbWall(F, t0, o0, t1, o1, d * 0.5, 1, y1 + 0.12, top, d < 0 ? glass : shade(glass, 0.82), pane[0], K.cell + i, 0.5, 0, main); sbSlope(F, [t0, o0, top], [t1, o1, top], [t1, o1, t1 === c ? h : top + 0.4], [t0, o0, t0 === c ? h : top + 0.4], [d * 0.5, 1, 0], d < 0 ? K.con : lerpColor(K.con, b.wall, 0.35)); sbTri(F, [t0, o0, y1 + 0.12], [t1, o1, y1 + 0.12], [d < 0 ? t1 : t0, 0, y1 + 0.12], [0, 0, -1], dk); } sbTri(F, [a, 0, top + 0.36], [z, 0, top + 0.36], [c, o, h], [0, -1, 0.3], K.own); }
      for (const [t, d] of [[0.012, -1], [L - 0.012, 1]]) if (!(d < 0 ? F.c0 : F.c1)) sbWall(F, t, -rec - 0.02, t, 0, d, 0, y1, top + 0.4, dk);
      sbFlat(F, front ? 0.012 : rec, L - 0.012, -rec - 0.02, 0, top + 0.385, dk);
    } else if (k === 3) {   // blocks of stone and glass that step up to one end
      const n = 3, up3 = front && M(9) < 0.5; for (let i = 0; i < n; i++) { const a = L * i / n, z = L * (i + 1) / n, c = i % 2 ? K.con : b.wall, h = 0.6 + (up3 ? i : n - 1 - i) * 0.9; pkWall(F, a, z, y1 + 0.12, top + h, c, b.mat); if (i < n) { sbWall(F, a + 0.02, -0.5, z - 0.02, -0.5, 0, -1, top, top + h, shade(c, 0.9)); sbFlat(F, a + 0.01, z - 0.01, -0.5, 0, top + h, shade(c, 1.05)); for (const [t, d] of [[a + 0.012, -1], [z - 0.012, 1]]) sbWall(F, t, -0.5, t, 0, d, 0, top, top + h, c); } const j = sbRound(L / n / 2.8, 1); pkPics(K, F, a + 0.3, z - 0.3, j, 0.02, y1 + 0.1, fh, main, i % 2 ? SB_GLASS : SB_TWO, 0.12, i % 2 ? 0.15 : 0.7, 0.4); }
    } else if (k === 4) {   // a lattice of chevrons before the glass
      wall(sbRound(L / 3, 2)); const ink = pkLum(K.con) > 120 ? K.con : lerpColor(b.wall, 0xf2ead6, 0.8), n = sbRound(L / 2.6, 3, 9), p = L / n, h = fh * main + 0.9, rows = Math.max(1, main); for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) for (const d of [0, 1]) { const g = s.mark(), a = Math.max(0.02, p * i) + d * p / 2, z = Math.min(L - 0.02, a + p / 2), ya = y1 + 0.12 + h * r / rows, H = h / rows - 0.3, u = d ? H : 0, v = d ? 0 : H; sbSlope(F, [a, 0.1, ya + u], [z, 0.1, ya + v], [z, 0.1, ya + v + 0.3], [a, 0.1, ya + u + 0.3], [0, 1, 0], (r + i) % 3 ? ink : b.accent); if ((r + i) % 2) s.fineFrom(g); }
      pkBar(F, 0, L, top - 0.25, top + 0.5, -0.1, dk, -rec, "ftu"); pkShape(F, Array.from({ length: 2 * n + 1 }, (_, i): [number, number] => [Math.max(0.02, Math.min(L - 0.02, p * i / 2)), top + 0.55 + (i % 2 ? 1.1 : 0.1)]), top + 0.5, ink, b.accent, -0.12, 0.16); pkBack(F, rec, top, top + 0.5, dk); const q = s.mark(); for (let f = 1; f < main; f++) sbQ(F, 0.02, L - 0.02, -0.04, y1 + fh * f - 0.12, y1 + fh * f + 0.12, dk); s.fineFrom(q);
    } else {   // tall round-headed openings in a stone wall
      const n = sbRound(L / 3.4, 2), p = L / n, r = p * 0.36; wall(sbRound(L / 3, 2)); for (let i = 0; i < n; i++) { const c = p * (i + 0.5); pkWall(F, p * i, c - r, y1 + 0.12, top + 0.5, b.wall, b.mat); pkWall(F, c + r, p * (i + 1), y1 + 0.12, top + 0.5, b.wall, b.mat); sbArch(F, c - r, c + r, top - r - 0.1, r, top + 0.5, 0, b.wall, 6); const q = s.mark(); for (let f = 1; f < main; f++) sbBar(F, c - r, c + r, y1 + fh * f - 0.12, y1 + fh * f + 0.2, -0.1, dk, -rec, "ftu"); s.fineFrom(q); } pkSteps(F, m, top + 0.5, [[L / 2, 0.5, b.wall], [L * (0.5 - 1 / (n + 1)), 0.6, K.con], [L * (0.5 - 1.6 / (n + 1.4)), 0.6, b.wall]], 0, 0.5);
    }
  }
  const T = set ? pkSetback(K, pkBehind(K, R, 0.3), top, fh, 1, dk, PK_PANE, 2.6) : { R, y: top }; pkRoofTop(K, { ...T.R, n0: T.R.n0 + (k === 1 ? 3.2 : 0.8) }, T.y);
};

const PK_SHOP_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }];
const PK_HALL_DOORS = [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.1], w: 3 }, { e: [ENTRY.recess, 5, 1, 1.1], w: 1 }, { e: [ENTRY.flush, 5], w: 1 }];
const PK_WORK_DOORS = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 0, 0, 0.7], w: 1 }];
const PK_GLASS_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }];
export const DECOSHOP_TYPES: Record<string, BuildingType> = {
  rayshop: { draw: pkRayshop, years: [1922, 1941], width: [5.6, 13], depth: [10, 18], floors: [2, 4], mats: ["stone", "tile", "brick"], shop: "always", entries: PK_SHOP_DOORS, done: ["awning"] },
  streamshop: { draw: pkStreamshop, years: [1933, 1952], width: [6, 16], depth: [10, 18], floors: [1, 3], mats: ["tile", "stucco"], shop: "always", entries: PK_SHOP_DOORS, done: ["awning"] },
  fairpavilion: { draw: pkFairpavilion, years: [1925, 1931], width: [12, 32], depth: [13, 20], floors: [1, 2], mats: ["tile", "stucco", "stone"], shop: "may", mid: true, entries: PK_HALL_DOORS, done: [] },
  radiohouse: { draw: pkRadiohouse, years: [1927, 1948], width: [9, 20], depth: [12, 20], floors: [3, 6], mats: ["stone", "tile"], shop: "may", mid: true, entries: PK_HALL_DOORS, done: [] },
  cornerdrum: { draw: pkCornerdrum, years: [1924, 1942], width: [9, 22], depth: [12, 20], floors: [3, 6], mats: ["stone", "brick", "tile"], shop: "always", corner: "only", entries: PK_SHOP_DOORS, done: ["awning"] },
  clayshop: { draw: pkClayshop, years: [1898, 1922], width: [5.6, 12], depth: [11, 18], floors: [2, 4], mats: ["brick", "stone"], shop: "always", entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 3 }, { e: [ENTRY.recess, 5, 1, 0.8], w: 1 }, { e: [ENTRY.flush, 0], w: 1 }], done: ["awning", "bricked", "storey"] },
  tileworks: { draw: pkTileworks, years: [1904, 1938], width: [9, 24], depth: [12, 20], floors: [2, 5], mats: ["brick", "tile", "concrete"], entries: PK_WORK_DOORS, done: ["solar"] },
  powerhouse: { draw: pkPowerhouse, years: [1922, 1942], width: [10, 26], depth: [12, 20], floors: [2, 4], mats: ["brick", "stone", "concrete"], mid: true, entries: PK_WORK_DOORS, done: ["solar"] },
  motorhall: { draw: pkMotorhall, years: [1924, 1955], width: [10, 26], depth: [13, 20], floors: [2, 6], mats: ["concrete", "brick", "tile"], shop: "may", entries: PK_WORK_DOORS, done: ["solar"] },
  starlite: { draw: pkStarlite, years: [1949, 1966], width: [9, 24], depth: [10, 18], floors: [1, 2], mats: ["glass", "stucco", "metal"], shop: "always", entries: PK_GLASS_DOORS, done: [] },
  finshop: { draw: pkFinshop, years: [1981, 2023], width: [8, 26], depth: [12, 20], floors: [2, 5], mats: ["stone", "glass", "metal"], shop: "always", entries: PK_GLASS_DOORS, done: ["solar", "deck"] },
};
