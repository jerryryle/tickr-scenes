// Building types: Sun Mesa's shops, filling stations and roadside giants (docs/long-day-histories.md). Each is one big shape on a quiet body.
//
// They are put together with the kits of streetblocks.ts and streetroad.ts. This file adds a **shell** (rdsShell), the solid body behind a front; a **base**
// (rdsBase), a storey of openings between piers with the entrance's bay; and **figures** (RdsO), shapes turned, bent or lofted in a frame of their own, from which the
// giants (RDS_GIANTS) are made. A figure's point is [x along the front, z out of it, y up], in units of its own size.
//
// A giant stands on the ground with the door let into it where the lot has room for it round the door, and on the roof of a low shop where it has not.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { DC } from "./decor.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import { rdcCut, rdcDisc, rdcFin, rdcHut, rdcSail, rdcStar, rdcSun } from "./streetroad.ts";
import {
  SB_G, SB_GLASS, SB_GLASS4, SB_LOW, SB_STEEL, SB_TWO, sbBody, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbOldShop, sbPic, sbQ, sbRound, sbShopGlass, sbSlope,
  sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const RDS_SHINE = -6, RDS_LAMP = -2, RDS_CREAM = 0xfaf2dc, RDS_WARM = 0xffe2b0, RDS_DARK = 0x24303a, RDS_SILVER = 0xccd4d8;   // (facade.ts, aux.z: a face that shines in its own colour after dark, and one that is a warm lamp)
// The enamels: turquoise, tangerine, hot red, butter, cobalt.
const RDS_POPS = [0x18a6a8, 0xee7328, 0xd93a2c, 0xf2bf3a, 0x2c5fbe];
type RdsLine = [number, number][];
interface RdsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number;
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  D: number;        // how deep the covered way before the door is, or 0
  right: boolean;   // whether the longer stretch of front lies to the right of the door
  hi: number; pop: number; two: number; line: number;   // its pale trim, its two enamels, and the colour its edges shine in after dark
}
const rdsLum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
const rdsFar = (a: number, b: number) => Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));
function rdsStart(b: Building, s: Batch, rnd: Rand): RdsKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, t = b.door - b.a0;
  const pops = RDS_POPS.filter((c) => rdsFar(c, b.accent) > 130 && rdsFar(c, b.wall) > 110), two = pops.length ? pops[Mi(100, pops.length)] : RDS_POPS[rdsFar(b.accent, RDS_POPS[3]) > 130 ? 3 : 4];
  return { b, s, rnd, M, Mi, R, F, L: F.L, d: b.d, fr: sbFronts(b), E, cell: Math.floor(rnd() * 40), t, k0: E ? E.keep[0] - b.a0 : t - 0.8, k1: E ? E.keep[1] - b.a0 : t + 0.8, D: deep >= 1.4 ? deep : 0, right: t < F.L / 2,
    hi: rdsLum(b.trim) > 165 ? b.trim : lerpColor(b.wall, RDS_CREAM, 0.8), pop: b.accent, two, line: rdsLum(b.accent) > 70 ? b.accent : two };
}
const rdsFaces = (K: RdsKit, R = K.R) => K.fr.map((q) => sbFace(K.b, K.s, R, q));

// ---- pieces --------------------------------------------------------------------------------------------
// What fn draws in plain colour shines after dark (`tag`). (The kits' triangles do not carry the batch's own tag, so the vertices are tagged once they are written.)
function rdsLit(s: Batch, tag: number, fn: () => void) { const m = s.mark(); fn(); const A = s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = tag; }
const rdsFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
// How far a piece at height y may stand out of a face, at most `want`.
const rdsOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.04));
// A bar `out` proud of `back`, whose front and deep top stay afar. It turns a street corner, and its ends stay inside the lot elsewhere. One that reaches back over the roof has a back. `line` is the colour it shines in after dark.
function rdsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, line: number | null = null, glow = false) {
  const { s } = F; out = rdsOut(F, y0, out); if (out - back < 0.01) return out;
  // (Round a corner the front's bar stops a hair short of the side's front, which covers its end, and the side's has no end there.)
  const m = s.mark(), turn = out - 0.014, e0 = !(F.which && F.c0 && t0 < 0.02), e1 = !(F.which && F.c1 && t1 > F.L - 0.02);
  if (t0 < 0.02) t0 = F.c0 ? (F.which ? -out : -turn) : 0.015; if (t1 > F.L - 0.02) t1 = F.c1 ? F.L + (F.which ? out : turn) : F.L - 0.015;
  sbQ(F, t0, t1, out, y0, y1, line ?? c, line === null ? -1 : RDS_SHINE); if (out - back > 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 0.98)); if (glow) rdsLit(s, RDS_LAMP, () => sbFlat(F, t0, t1, back, out, y0, RDS_WARM, -1));
  const ends = () => { if (e0) sbWall(F, t0, back, t0, out, -1, 0, y0, y1, shade(c, 0.95)); if (e1) sbWall(F, t1, back, t1, out, 1, 0, y0, y1, shade(c, 0.95)); if (back < -0.21) sbWall(F, t0, back + 0.01, t1, back + 0.01, 0, -1, y0, y1, shade(c, 0.9)); }, box = back < -0.5 && y1 - y0 > 0.5; if (box) ends(); const n = y1 - y0 < 0.16 ? m : s.mark();   // (A box on the roof keeps its ends and its back afar.)
  if (out - back <= 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 1.02)); if (!glow) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.74), -1);
  if (!box) ends(); s.fineFrom(n); return out;
}
// A line of light along a bar whose front is at `o`, round a street corner too.
const rdsGlow = (F: SbFace, y0: number, y1: number, o: number, c: number) => { const e = Math.min(o, F.high - 0.02) + 0.014; sbQ(F, F.c0 ? -e : 0.015, F.c1 ? F.L + e : F.L - 0.015, e, y0, y1, c, RDS_SHINE); };
// A box standing free on a face, from o0 out to o1. `top` is its lid's colour, and `under` its underside's.
function rdsBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, far = true, under: number | null = null) {
  const { s } = F, m = s.mark(), ends = () => { sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.94)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.94)); };
  sbQ(F, t0, t1, o1, y0, y1, c); if (far) ends(); const n = far ? s.mark() : m; if (!far) ends();
  sbFlat(F, t0, t1, o0, o1, y1, shade(c, 1.05)); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.9)); if (under !== null) sbFlat(F, t0, t1, o0, o1, y0, under, -1); s.fineFrom(n);
}
// One sheet of glass, its lights about `every` m wide.
const rdsGlass = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, cell: number, every = 2.2) => sbQ(F, t0, t1, o, y0, y1, 0xffffff, SB_GLASS[0], cell, Math.max(1, Math.round((t1 - t0) / every)), 1 - 104 / 128, 104 / 128);
// A convex shape of flat paint, cut to `box` ([t0, t1, y0, y1]).
type RdsBox = readonly [number, number, number, number];
function rdsPoly(F: SbFace, pts: readonly (readonly [number, number])[], o: number, c: number, box?: RdsBox) {
  let P = pts; if (box) for (let e = 0; e < 4 && P.length; e++) {
    const ax = e >> 1, up = e % 2 ? -1 : 1, at = box[e], q: (readonly [number, number])[] = [];
    for (let i = 0; i < P.length; i++) { const a = P[i], z = P[(i + 1) % P.length], da = (a[ax] - at) * up, dz = (z[ax] - at) * up; if (da >= 0) q.push(a); if (da * dz < 0) { const k = da / (da - dz); q.push([a[0] + (z[0] - a[0]) * k, a[1] + (z[1] - a[1]) * k]); } }
    P = q;
  }
  for (let i = 2; i < P.length; i++) { const [a, p, q] = [P[0], P[i - 1], P[i]]; if (Math.abs((p[0] - a[0]) * (q[1] - a[1]) - (q[0] - a[0]) * (p[1] - a[1])) > 0.004) sbTri(F, [a[0], o, a[1]], [p[0], o, p[1]], [q[0], o, q[1]], [0, 1, 0], c); }
}
// A bent band of paint about (t, y) between radii r0 and r1, from angle w0 to w1 (in turns, from the right hand up), cut to each of `boxes`.
function rdsArc(F: SbFace, t: number, y: number, r0: number, r1: number, w0: number, w1: number, n: number, o: number, c: number, boxes: readonly (RdsBox | undefined)[] = [undefined]) {
  const P = (i: number, r: number): [number, number] => { const w = (w0 + (w1 - w0) * i / n) * Math.PI * 2; return [t + Math.cos(w) * r, y + Math.sin(w) * r]; };
  for (let i = 0; i < n; i++) for (const box of boxes) rdsPoly(F, r0 < 0.01 ? [[t, y], P(i, r1), P(i + 1, r1)] : [P(i, r0), P(i, r1), P(i + 1, r1), P(i + 1, r0)], o, c, box);
}
// A shaped head on a wall's top at yb, under the outline `pts`, with its back and its cope.
function rdsHead(F: SbFace, pts: RdsLine, yb: number, c: number, cope: number, o = 0, th = 0.32, line = false) {
  const S = pts.slice(1).map((q, i) => [pts[i], q] as const);
  for (const [[t0, h0], [t1, h1]] of S) if (t1 - t0 > 0.02 && Math.max(h0, h1) > yb + 0.02) sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, Math.max(yb, h1)], [t0, o, Math.max(yb, h0)], [0, 1, 0], c);
  if (line) rdsLit(F.s, RDS_SHINE, () => { for (const [[t0, h0], [t1, h1]] of S) if (t1 - t0 > 0.02) sbSlope(F, [t0, o + 0.014, h0 - 0.16], [t1, o + 0.014, h1 - 0.16], [t1, o + 0.014, h1], [t0, o + 0.014, h0], [0, 1, 0], cope); else if (Math.abs(h1 - h0) > 0.2) { const d = h1 > h0 ? 0.16 : -0.16; sbQ(F, Math.min(t0, t0 + d), Math.max(t0, t0 + d), o + 0.014, Math.min(h0, h1), Math.max(h0, h1) - 0.16, cope); } });
  rdsFine(F.s, () => {
    for (const [[t0, h0], [t1, h1]] of S) {
      if (t1 - t0 < 0.02) { if (Math.abs(h1 - h0) > 0.02) sbWall(F, t0, o - th, t0, o, h1 > h0 ? -1 : 1, 0, Math.max(yb, Math.min(h0, h1)), Math.max(h0, h1), cope); continue; }
      if (Math.max(h0, h1) < yb + 0.02) continue;
      sbSlope(F, [t0, o - th, yb], [t1, o - th, yb], [t1, o - th, h1], [t0, o - th, h0], [0, -1, 0], shade(c, 0.88)); sbSlope(F, [t0, o - th, h0], [t1, o - th, h1], [t1, o, h1], [t0, o, h0], [0, 0, 1], cope);
    }
    for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) if (h > yb + 0.05) sbWall(F, t, o - th, t, o, d, 0, yb, h, shade(c, 0.94));
  });
}
// The solid body over R from y0 to `top`, `rec` behind its fronts' skins, and the lid on both.
function rdsShell(K: RdsKit, R: SbRect, top: number, c: number, rec: number, o: { lid?: boolean; skins?: number[]; y0?: number; free?: boolean } = {}) {
  const { b, s } = K, skins = o.skins ?? K.fr, F = sbFace(b, s, R, 0), D = R.n1 - R.n0, y0 = o.y0 ?? SB_G;
  if (y0 === SB_G && !K.D && R.n0 < b.n0 + 0.1) sbGround(b, s, R, y0, top, c, skins, rec + 0.06); else sbBody(b, s, R, y0, top, c, skins, rec + 0.06);
  sbFlat(F, 0, F.L, -D, 0, top - 0.004, shade(c, 1.03));   // (a hair under the walls' tops, so that its edge draws no line along them)
  if (o.lid ?? true) { sbFlat(F, 0.3, F.L - 0.3, 0.3 - D, -0.3, top + 0.027, b.roof); if (o.free) DC.roofs.push({ r: frontRect(b.side, R.a0, R.a1, R.n0, R.n1), top }); }
  if (skins.includes(0)) rdsFine(s, () => { for (const [k, t, d] of [[1, 0, -1], [2, F.L, 1]]) if (!skins.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, d, 0, y0, top, shade(c, 0.95)); });
}

// ---- storeys -----------------------------------------------------------------------------------------------
type RdsFill = "shop" | "old" | "glass" | "window" | "block" | "eye" | "roll" | "slide" | "wall";
interface RdsBase { y1: number; head: number; pitch: number; pier: number; rec: number; c: number; fill: RdsFill | ((i: number, n: number, seg: number) => RdsFill); pc?: number; most?: number; bay?: number; doors?: number; sill?: number; sc?: number }
function rdsFill(K: RdsKit, F: SbFace, fill: RdsFill, t0: number, t1: number, y0: number, yh: number, o: number, c: number, i: number, col = K.pop) {
  const { b, s, cell, hi } = K, m = (t0 + t1) / 2, w = t1 - t0;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, yh, sbShopGlass(b.shop + (i >> 1)), 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, yh, sbOldShop(b.shop + i), lerpColor(hi, b.accent, 0.25), cell + i);
  else if (fill === "glass") rdsGlass(F, t0, t1, y0, yh, o, cell + i);
  else if (fill === "block") { sbQ(F, t0, t1, o, y0, yh, 0xbfe0dc); rdsFine(s, () => { const n = sbRound(w / 0.8, 2, 4); for (let j = 1; j < n; j++) sbQ(F, t0 + w * j / n - 0.03, t0 + w * j / n + 0.03, o + 0.012, y0, yh, 0x8fbcbc); for (let y = y0 + 0.8; y < yh - 0.3; y += 0.8) sbQ(F, t0, t1, o + 0.024, y - 0.03, y + 0.03, 0x8fbcbc); }); }
  else if (fill === "slide" || fill === "roll") {   // a big door in two coloured leaves, or one that rolls up
    if (fill === "slide") { sbQ(F, t0, m, o, y0, yh, col); sbQ(F, m, t1, o, y0, yh, shade(col, 0.86)); } else sbQ(F, t0, t1, o, y0, yh, lerpColor(col, hi, i % 2 ? 0.6 : 0.15));
    rdsFine(s, () => { const C = shade(col, 0.72); if (fill === "roll") for (let y = y0 + 0.55; y < yh - 0.2; y += 0.6) sbQ(F, t0, t1, o + 0.012, y, y + 0.07, lerpColor(C, hi, 0.2)); else for (const [a, z] of [[t0, m], [m, t1]]) rdsGlass(F, a + 0.25, z - 0.25, yh - 1.3, yh - 0.35, o + 0.012, cell + i, 0.9); });
  } else {
    sbQ(F, t0, t1, o, y0, yh, c); if (fill === "wall" || w < 0.9) return;
    if (fill === "eye") { const r = Math.min(0.75, w / 2 - 0.12); rdsEye(F, m, y0 + 1.75, r, o, hi); return; }
    const h = Math.min(w / 2 - 0.15, 1.3), a = y0 + 0.85, z = Math.min(yh - 0.2, y0 + 2.6); sbQ(F, m - h - 0.12, m + h + 0.12, o + 0.012, a - 0.12, z + 0.12, hi); sbPic(F, m - h, m + h, o + 0.024, a, z, SB_TWO, 0xffffff, cell + i);
  }
}
// A round window in its ring, a warm lamp after dark.
function rdsEye(F: SbFace, t: number, y: number, r: number, o: number, ring: number, n = 8) { rdsFine(F.s, () => rdsPoly(F, rdcDisc(t, y, r + 0.12, n), o + 0.012, ring)); rdsLit(F.s, RDS_LAMP, () => rdsPoly(F, rdcDisc(t, y, r, n), o + 0.024, 0x4d6a78)); }
// The front door in its bay from d0 to d1, on a wall in c up to y1.
function rdsDoor(K: RdsKit, F: SbFace, d0: number, d1: number, y1: number, c: number) {
  const { b, s, E, D } = K;
  if (D && E) { sbQ(F, d0, d1, 0, SB_G, y1, c); rdsFine(s, () => lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.hi, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK)); return; }
  sbCutWall(b, F, d0, d1, SB_G, y1, c); rdsFine(s, () => { if (E) drawEntry(s, b, { wood: K.hi, wall: shade(c, 0.78), stone: lerpColor(c, 0xd8d0c0, 0.6) }); else sbEntry(b, F, b.door - F.a, "plain", y1); });
}
// A storey from the ground to y1: piers and openings laid out from each end to the door's bay. It wants a body `rec` + 0.06 back. It returns its openings.
function rdsBase(K: RdsKit, F: SbFace, o: RdsBase, r0 = 0, r1 = F.L): RdsLine {
  const { b, s } = K, yh = SB_G + o.head, e = -o.rec, x = F.which ? 0 : F.a - b.a0, segs: RdsLine = [], all: RdsLine = [], pc = o.pc ?? o.c;
  if (F.which || K.t - x < r0 || K.t - x > r1) segs.push([r0, r1]);
  else {
    let d0 = Math.max(r0, K.k0 - x - 0.1 - (o.bay ?? 0)), d1 = Math.min(r1, K.k1 - x + 0.1 + (o.bay ?? 0)); if (d0 - r0 < 1.3) d0 = r0; if (r1 - d1 < 1.3) d1 = r1;
    if (d0 > r0) segs.push([r0, d0]); if (d1 < r1) segs.push([d1, r1]); rdsDoor(K, F, d0, d1, o.y1, o.doors ?? o.c);
    rdsFine(s, () => { if (d0 > r0) sbWall(F, d0, e, d0, 0, -1, 0, SB_G, yh, o.c); if (d1 < r1) sbWall(F, d1, e, d1, 0, 1, 0, SB_G, yh, o.c); });
  }
  segs.forEach(([s0, s1], si) => {
    const by0 = s0 > r0, by1 = s1 < r1, len = s1 - s0, n = sbRound(len / (F.which ? o.pitch * 1.4 : o.pitch), 1, o.most ?? 5), p = len / n, pw = Math.min(o.pier, p * 0.4);
    sbQ(F, s0, s1, 0, yh, o.y1, o.c); if (o.sill) rdsFine(s, () => sbQ(F, s0, s1, e + 0.02, SB_G, SB_G + o.sill!, o.sc ?? pc));
    for (let i = 0; i <= n; i++) {
      if ((!i && by0) || (i === n && by1)) continue;
      const m = s0 + p * i, t0 = i ? m - (i === n ? pw : pw / 2) : s0, t1 = i === n ? s1 : m + (i ? pw / 2 : pw), g = s.mark(); sbQ(F, t0, t1, 0, SB_G, yh, pc);
      if (i) sbWall(F, t0, e, t0, 0, -1, 0, SB_G, yh, pc); if (i < n) sbWall(F, t1, e, t1, 0, 1, 0, SB_G, yh, pc); s.fineFrom(g);
    }
    for (let i = 0; i < n; i++) {
      const t0 = s0 + p * i + (i ? pw / 2 : by0 ? 0 : pw), t1 = s0 + p * (i + 1) - (i === n - 1 ? (by1 ? 0 : pw) : pw / 2), fill = typeof o.fill === "function" ? o.fill(i, n, si) : o.fill;
      rdsFill(K, F, fill, t0, t1, SB_G + (o.sill ?? 0), yh, e, shade(o.c, 0.94), i + si * 5); all.push([t0, t1]);
      if (b.done.includes("awning") && fill !== "roll" && fill !== "slide") { const y = Math.max(SB_LOW, yh), w = rdsOut(F, y, 1.1); for (const [h, k] of [[0.75, 1], [0.72, -1]]) sbSlope(F, [t0 + 0.05, w, y], [t1 - 0.05, w, y], [t1 - 0.05, 0.03, y + h], [t0 + 0.05, 0.03, y + h], [0, k, k], k > 0 ? (i % 2 ? shade(b.accent, 1.15) : b.accent) : shade(b.accent, 0.55)); }
    }
    rdsFine(s, () => sbFlat(F, s0, s1, e, 0, yh, shade(o.c, 0.6), -1));
  });
  return all;
}
// A row of windows on a wall, in pale frames.
function rdsRow(K: RdsKit, F: SbFace, t0: number, t1: number, y0: number, h: number, w: number, pitch: number, frame: number, crop = SB_TWO, o = 0) {
  const n = sbRound((t1 - t0) / (F.which ? pitch * 1.5 : pitch), 1, 7), p = (t1 - t0) / n, q = Math.min(w, p * 0.8) / 2;
  for (let i = 0; i < n; i++) { const m = t0 + p * (i + 0.5); rdsFine(F.s, () => sbQ(F, m - q - 0.12, m + q + 0.12, o + 0.012, y0 - 0.12, y0 + h + 0.12, frame)); sbPic(F, m - q, m + q, o + 0.024, y0, y0 + h, crop, 0xffffff, K.cell + i); }
}

// ---- figures ------------------------------------------------------------------------------------------------
interface RdsO { K: RdsKit; F: SbFace; t: number; o: number; y: number; k: number; f: number; hide?: readonly [o: number, y: number] }   // a figure's origin on a face, its scale, whether it is turned about (-1), and the front and the top of the hall that hides what is in it
const rdsAt = (K: RdsKit, t: number, o: number, y: number, k = 1, f = 1, F = K.F): RdsO => ({ K, F, t, o, y, k, f });
const rdsP = (O: RdsO, p: SbP3): SbP3 => [O.t + O.f * O.k * p[0], O.o + O.k * p[1], O.y + O.k * p[2]];
const rdsTri = (O: RdsO, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number) => { const T = [rdsP(O, p), rdsP(O, q), rdsP(O, r)], H = O.hide; if (!H || T.some((v) => v[1] > H[0] || v[2] > H[1])) sbTri(O.F, T[0], T[1], T[2], [h[0] * O.f, h[1], h[2]], c); };
const rdsQuad = (O: RdsO, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number) => { rdsTri(O, p, q, r, h, c); rdsTri(O, p, r, v, h, c); };
type RdsInk = number | readonly number[] | ((band: number, i: number) => number);
const rdsInk = (c: RdsInk, k: number, i: number) => (typeof c === "number" ? c : typeof c === "function" ? c(k, i) : c[k % c.length]);
const rdsTagged = (O: RdsO, on: boolean, tag: number, f: () => void) => { if (on) rdsLit(O.F.s, tag, f); else f(); };
// A shape turned about an axis through `at`: "y" upright, "z" towards the street or "x" along it. `line` is its outline as [radius, height along the axis], and `lit` the bands that shine after dark.
// An upright one with 6, 10 or 14 sides has a flat one to the street.
function rdsTurn(O: RdsO, at: SbP3, ax: "x" | "y" | "z", line: readonly (readonly [number, number])[], c: RdsInk, seg = 10, o: { lit?: number[]; squash?: number; from?: number; to?: number } = {}) {
  const q = o.squash ?? 1, f = o.from ?? 0, e = o.to ?? 1, P = (i: number, r: number, h: number): SbP3 => { const w = (f + (e - f) * i / seg) * Math.PI * 2, u = Math.cos(w) * r, v = Math.sin(w) * r * q; return ax === "y" ? [at[0] + u, at[1] + v, at[2] + h] : ax === "z" ? [at[0] + u, at[1] + h, at[2] + v] : [at[0] + h, at[1] + u, at[2] + v]; };
  for (let k = 1; k < line.length; k++) {
    const [r0, y0] = line[k - 1], [r1, y1] = line[k], dr = r1 - r0, dy = y1 - y0;
    rdsTagged(O, o.lit?.includes(k - 1) ?? false, RDS_SHINE, () => { for (let i = 0; i < seg; i++) { const z = P(0, 0, 0), m = P(i + 0.5, 1, 0), a = P(0, 0, 1), h: SbP3 = [0, 1, 2].map((j) => (m[j] - z[j]) * dy - (a[j] - z[j]) * dr) as unknown as SbP3, col = rdsInk(c, k - 1, i); if (r0 > 1e-3) rdsTri(O, P(i, r0, y0), P(i + 1, r0, y0), P(i + (r1 > 1e-3 ? 1 : 0), r1, y1), h, col); if (r1 > 1e-3) rdsTri(O, P(i, r0, y0), P(i + 1, r1, y1), P(i, r1, y1), h, col); } });
  }
}
// A pile of level ovals [y, middle x, middle z, half width, half depth], skinned from one to the next.
function rdsLoft(O: RdsO, S: readonly (readonly [number, number, number, number, number])[], c: RdsInk, seg = 10, o: { lit?: number[]; wave?: (w: number) => number } = {}) {
  const P = (k: number, i: number): SbP3 => { const [y, x, z, a, d] = S[k], w = i / seg * Math.PI * 2; return [x + Math.cos(w) * a, z + Math.sin(w) * d, y + (o.wave && k === S.length - 1 ? o.wave(w) : 0)]; };
  for (let k = 1; k < S.length; k++) rdsTagged(O, o.lit?.includes(k - 1) ?? false, RDS_SHINE, () => { for (let i = 0; i < seg; i++) {
    const w = (i + 0.5) / seg * Math.PI * 2, dy = S[k][0] - S[k - 1][0], h: SbP3 = [Math.cos(w) * dy, Math.sin(w) * dy, (S[k - 1][3] + S[k - 1][4] - S[k][3] - S[k][4]) / 2], col = rdsInk(c, k - 1, i);
    if (S[k - 1][3] > 1e-3) rdsTri(O, P(k - 1, i), P(k - 1, i + 1), P(k, i + (S[k][3] > 1e-3 ? 1 : 0)), h, col); if (S[k][3] > 1e-3) rdsTri(O, P(k - 1, i), P(k, i + 1), P(k, i), h, col);
  } });
}
// A ball, squashed to half sizes a (along), d (deep) and h (up), in `n` bands. `from` cuts it off level, that share of its height up.
const rdsBall = (O: RdsO, at: SbP3, a: number, d: number, h: number, c: RdsInk, seg = 8, n = 4, from = 0) => rdsLoft(O, Array.from({ length: n + 1 }, (_, i) => { const w = ((from + (1 - from) * i / n) - 0.5) * Math.PI, r = Math.cos(w) < 1e-3 ? 0 : Math.cos(w); return [at[2] + Math.sin(w) * h, at[0], at[1], a * r, d * r] as const; }).flatMap((q, i) => (from && !i ? [[q[0], q[1], q[2], 0, 0] as const, q] : [q])), c, seg);
// A pipe along points in the plane whose normal is `N` ("z": it is seen from the street as it bends), `r` thick at each. A closed one is a ring.
function rdsPipe(O: RdsO, pts: readonly SbP3[], r: number | ((i: number) => number), c: RdsInk, seg = 6, closed = false, N: "z" | "y" = "z") {
  const n = pts.length, R = (i: number) => (typeof r === "number" ? r : r(i % n)), nz: SbP3 = N === "z" ? [0, 1, 0] : [0, 0, 1];
  const side = (i: number): [number, number, number] => { const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], z = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], v: [number, number, number] = N === "z" ? [-d[2], 0, d[0]] : [-d[1], d[0], 0], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dir = (i: number, j: number): SbP3 => { const w = j / seg * Math.PI * 2, u = side(i % n), a = Math.cos(w), e = Math.sin(w); return [nz[0] * a + u[0] * e, nz[1] * a + u[1] * e, nz[2] * a + u[2] * e]; };
  const P = (i: number, j: number): SbP3 => { const p = pts[i % n], v = dir(i, j), q = R(i); return [p[0] + v[0] * q, p[1] + v[1] * q, p[2] + v[2] * q]; };
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < seg; j++) rdsQuad(O, P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), dir(i, j + 0.5), rdsInk(c, j, i));
  if (!closed) for (const [i, k] of [[0, 1], [n - 1, n - 2]]) { const h: SbP3 = [pts[i][0] - pts[k][0], pts[i][1] - pts[k][1], pts[i][2] - pts[k][2]]; for (let j = 1; j < seg - 1; j++) rdsTri(O, P(i, 0), P(i, j), P(i, j + 1), h, rdsInk(c, 0, i)); }
}
// A box of a figure, between x0..x1, z0..z1 and y0..y1.
function rdsBrick(O: RdsO, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: number, under = false) {
  const [a] = rdsP(O, [x0, 0, 0]), [e] = rdsP(O, [x1, 0, 0]); rdsBox(O.F, Math.min(a, e), Math.max(a, e), O.y + O.k * y0, O.y + O.k * y1, O.o + O.k * z0, O.o + O.k * z1, c, true, under ? shade(c, 0.75) : null);
}

// ---- the giants ----------------------------------------------------------------------------------------------
// A giant: how far it reaches to the left and to the right of its middle, how deep it is in front of it, and how tall, all in its own units; the least and the most metres
// a unit may be; and whether it may stand on the ground, `foot` being how far its wall stands before its middle there. `draw` is given `door` when it does.
interface RdsGiant { left: number; rightTo: number; z: number; h: number; k: [number, number]; foot?: number; draw: (O: RdsO, door: boolean) => void }
// Round windows on a figure's front, warm after dark: at x and y, `r` wide, their panes at z.
const rdsPort = (O: RdsO, x: number, y: number, r: number, z: number, ring: number) => { const p = rdsP(O, [x, z, y]), q = O.k * r; rdsFine(O.F.s, () => rdcCut(O.F, rdcDisc(p[0], p[2], q * 1.25, 8), [p[0], p[2]], p[1] - 0.06, q * 0.9, ring, shade(ring, 0.8), false)); rdsLit(O.F.s, RDS_LAMP, () => rdsPoly(O.F, rdcDisc(p[0], p[2], q, 8), p[1] - 0.04, 0x4d6a78)); };
const RDS_TAN = 0xd9a45c, RDS_WAFER = 0xe0a354, RDS_BARK = 0x8a5230;
const RDS_GIANTS: Record<string, RdsGiant> = {
  hat: { left: 1.02, rightTo: 1.02, z: 0.8, h: 0.95, k: [3.4, 5.6], foot: 0.56, draw: (O, door) => {
    const { K, k } = O, c = K.b.model % 3 === 0 ? K.pop : K.b.model % 3 === 1 ? 0xf3ead2 : RDS_TAN, band = c === K.pop ? K.hi : K.pop, y0 = door ? 3.95 / k : 0.2, n = 12;
    // (On the ground its brim is the canopy of a round shop.)
    if (door) { rdsTurn(O, [0, 0, 0], "y", [[0.62, 0], [0.62, 0.75 / k], [0.62, 3.1 / k], [0.62, y0 + 0.05]], (q, i) => (q === 1 ? 0x567684 : q ? K.b.wall : shade(K.pop, i % 2 ? 0.95 : 1)), 14, { squash: 0.86 }); rdsFine(O.F.s, () => { for (let i = 0; i < 14; i++) { const w = i / 14 * Math.PI * 2, x = Math.cos(w) * 0.625, z = Math.sin(w) * 0.54; if (z > 0.1 && Math.abs(x) > 0.28) rdsBrick(O, x - 0.02, x + 0.02, z - 0.04, z + 0.012, 0, 3.1 / k, K.hi); } }); }
    else rdsTurn(O, [0, 0, 0], "y", [[0.5, 0], [0.5, y0 + 0.03]], shade(band, 0.8), 8, { squash: 0.8 });   // (on a roof it sits on a low stand)
    const rim = (i: number, r: number): SbP3 => { const w = i / n * Math.PI * 2, u = Math.cos(w), e = Math.max(0, (r - 0.55) / 0.47); return [u * r, Math.sin(w) * r * 0.8, y0 + 0.02 + 0.3 * Math.abs(u) ** 2.6 * e ** 1.5 - 0.07 * Math.abs(Math.sin(w)) ** 2 * e]; };
    for (const [r0, r1] of [[0.5, 0.82], [0.82, 1.02]]) for (let i = 0; i < n; i++) {
      const a = rim(i, r0), e = rim(i + 1, r0), g = rim(i + 1, r1), j = rim(i, r1), up = (p: SbP3): SbP3 => [p[0], p[1], p[2] + 0.045]; rdsQuad(O, up(a), up(e), up(g), up(j), [0, 0, 1], shade(c, r1 > 1 ? 1.04 : 0.97));
      rdsFine(O.F.s, () => rdsTagged(O, true, RDS_LAMP, () => rdsQuad(O, a, e, g, j, [0, 0, -1], shade(c, 0.78)))); if (r1 > 1) rdsTagged(O, true, RDS_SHINE, () => rdsQuad(O, j, g, up(g), up(j), [Math.cos((i + 0.5) / n * 6.283), Math.sin((i + 0.5) / n * 6.283), 0], shade(band, 1)));
    }
    rdsLoft(O, [[y0 + 0.03, 0, 0, 0.57, 0.47], [y0 + 0.17, 0, 0, 0.55, 0.45], [y0 + 0.42, 0, 0, 0.5, 0.38], [y0 + 0.68, 0, 0, 0.4, 0.25], [y0 + 0.73, 0, 0, 0.32, 0.17], [y0 + 0.6, 0, 0, 0.26, 0]], (q) => (q ? shade(c, q > 3 ? 0.8 : 1) : band), 10);
  } },
  coffeepot: { left: 1.47, rightTo: 1.63, z: 1, h: 2.62, k: [2.7, 3.7], foot: 0.95, draw: (O, door) => {
    const { K } = O, c = K.pop, w = K.hi; rdsTurn(O, [0, 0, 0], "y", [[1, 0], [1, 0.14], [0.94, 0.42], [0.66, 1.9], [0.7, 1.94], [0.7, 2.04], [0.5, 2.28], [0.12, 2.4]], [w, c, c, w, w, c, shade(c, 1.08)], 10, { lit: [3, 4] });
    rdsBall(O, [0, 0, 2.5], 0.15, 0.15, 0.13, RDS_DARK, 5, 2); rdsPipe(O, [[0.72, 0, 0.8], [1.08, 0, 1.12], [1.22, 0, 1.6], [1.5, 0, 1.92]], (i) => [0.27, 0.2, 0.14, 0.12][i], c, 6);
    rdsPipe(O, [[-0.62, 0, 1.76], [-1.1, 0, 1.8], [-1.34, 0, 1.5], [-1.22, 0, 1], [-0.84, 0, 0.62]], 0.1, RDS_DARK, 4); rdsPort(O, 0, 1.62, 0.17, 0.74, w); if (!door) rdsPort(O, 0, 0.98, 0.17, 0.87, w);
    rdsFine(O.F.s, () => { for (let i = 0; i < 9; i++) { const y = 0.5 + 1.3 * K.M(40 + i), r = 1.03 - y * 0.2, x = (K.M(50 + i) - 0.5) * 0.56; if (!(Math.abs(x) < 0.3 && y > 1.3) && (!door || y > 1.25)) rdsBrick(O, x - 0.03, x + 0.03, r * 0.8, r * 0.951 + 0.02, y, y + 0.06, w); } });
  } },
  boot: { left: 0.68, rightTo: 1.36, z: 0.46, h: 2.35, k: [3, 4.4], foot: 0.36, draw: (O) => {
    const { K } = O, c = K.b.model % 2 ? 0xa8552c : K.pop, two = c === K.pop ? K.hi : K.pop, S = 0x4a2c1e;
    rdsLoft(O, [[0, -0.33, 0, 0.26, 0.3], [0.2, -0.33, 0, 0.32, 0.36]], S, 10); rdsLoft(O, [[0, 0.72, 0, 0.5, 0.33], [0.1, 0.72, 0, 0.56, 0.38]], S, 10); rdsLoft(O, [[0.1, 0.33, 0, 0.96, 0.36], [0.22, 0.34, 0, 1.0, 0.42], [0.22, 0.34, 0, 0.94, 0.37]], S, 14);
    rdsLoft(O, [[0.2, 0.33, 0, 0.94, 0.37], [0.42, 0.3, 0, 0.92, 0.42], [0.66, 0.12, 0, 0.7, 0.42], [0.86, -0.08, 0, 0.48, 0.38], [1.15, -0.14, 0, 0.42, 0.37], [1.95, -0.13, 0, 0.5, 0.43], [2.08, -0.13, 0, 0.52, 0.45]], (q) => (q === 5 ? two : shade(c, q === 1 ? 1.06 : 1)), 12, { lit: [5], wave: (w) => 0.2 * Math.abs(Math.sin(w)) - 0.04 });
    const rim = (i: number): SbP3 => { const w = i / 12 * Math.PI * 2; return [-0.13 + Math.cos(w) * 0.52, Math.sin(w) * 0.45, 2.04 + 0.2 * Math.abs(Math.sin(w))]; }; for (let i = 0; i < 12; i++) rdsTri(O, rim(i), rim(i + 1), [-0.13, 0, 2], [0, 0, 1], 0x3a2218);
    // (Its stitching, a star on the shaft, and a pale cap on the toe.)
    const p = rdsP(O, [-0.13, 0.46, 1.56]); rdcCut(O.F, rdcStar(p[0], p[2], O.k * 0.24), [p[0], p[2]], p[1], O.k * 0.12, two, shade(two, 0.8), false);
    rdsLoft(O, [[0.23, 0.92, 0, 0.375, 0.29], [0.36, 0.93, 0, 0.35, 0.32], [0.53, 0.84, 0, 0.26, 0.3], [0.62, 0.72, 0, 0.12, 0.2]], two, 10);
  } },
  doughnut: { left: 1.02, rightTo: 1.02, z: 0.36, h: 2.15, k: [2, 3.6], draw: (O) => {
    const { K } = O, ice = [0xf47fb0, 0x6b3a22, 0xf47fb0][K.b.model % 3], n = 14, pts = Array.from({ length: n }, (_, i): SbP3 => { const w = (i + 0.5) / n * Math.PI * 2; return [Math.cos(w) * 0.67, 0, 1.12 + Math.sin(w) * 0.67]; });
    rdsPipe(O, pts, 0.34, 0xd9934a, 5, true); rdsBrick(O, -0.5, 0.5, -0.3, 0.3, 0, 0.18, K.hi);
    // (The icing lies on the front half, and runs down here and there.)
    const at = (i: number, r: number, z: number): SbP3 => { const w = (i + 0.5) / n * Math.PI * 2; return [Math.cos(w) * r, z, 1.12 + Math.sin(w) * r]; }, drip = (i: number) => 0.97 + 0.045 * ((i % n) % 3 === 0 ? 1 : (i % n) % 3 === 1 ? -0.4 : 0.2);
    for (let i = 0; i < n; i++) { const u = at(i, 1, 0), m: SbP3 = [u[0], 0, u[2] - 1.12]; rdsQuad(O, at(i, 0.5, 0.36), at(i + 1, 0.5, 0.36), at(i + 1, 0.82, 0.36), at(i, 0.82, 0.36), [0, 1, 0], ice); rdsQuad(O, at(i, 0.82, 0.36), at(i + 1, 0.82, 0.36), at(i + 1, drip(i + 1), 0.21), at(i, drip(i), 0.21), [m[0], 1, m[2]], shade(ice, 0.94)); rdsQuad(O, at(i, 0.5, 0.36), at(i + 1, 0.5, 0.36), at(i + 1, 0.37, 0.2), at(i, 0.37, 0.2), [-m[0], 1, -m[2]], shade(ice, 0.88)); }
    rdsFine(O.F.s, () => rdsLit(O.F.s, RDS_SHINE, () => { for (let i = 0; i < 20; i++) { const w = (i + 0.3 * K.M(60 + i)) / 20 * 6.283, r = 0.56 + 0.22 * K.M(80 + i), x = Math.cos(w) * r, y = 1.12 + Math.sin(w) * r, a = K.M(120 + i) * 3.14, u = Math.cos(a) * 0.055, v = Math.sin(a) * 0.055, e = 0.35; rdsQuad(O, [x - u - v * e, 0.368, y - v + u * e], [x + u - v * e, 0.368, y + v + u * e], [x + u + v * e, 0.368, y + v - u * e], [x - u + v * e, 0.368, y - v - u * e], [0, 1, 0], [0xffffff, 0xf2bf3a, 0x18a6a8, 0xd93a2c][i % 4]); } }));
  } },
  softserve: { left: 1.06, rightTo: 1.06, z: 1.05, h: 2.85, k: [3.1, 4], foot: 0.68, draw: (O) => {
    const { K } = O, c = [0xfff6e4, 0xf7a8c4, 0xa8e0c8][K.b.model % 3], e = shade(c, 0.88);
    rdsTurn(O, [0, 0, 0], "y", [[0.7, 0], [0.78, 0.92], [0.98, 0.98], [1.02, 1.24], [0.94, 1.24]], (q, i) => (q === 0 ? (i % 2 ? RDS_WAFER : shade(RDS_WAFER, 0.88)) : q === 2 ? (i % 2 ? shade(RDS_WAFER, 1.06) : shade(RDS_WAFER, 0.92)) : RDS_WAFER), 14, { lit: [] });
    rdsTurn(O, [0, 0, 0], "y", [[0.92, 1.22], [1.0, 1.4], [0.76, 1.6]], [e, c], 10); rdsTurn(O, [0.02, 0, 0], "y", [[0.7, 1.55], [0.8, 1.74], [0.54, 1.94]], [e, c], 10); rdsTurn(O, [0, 0, 0], "y", [[0.5, 1.9], [0.58, 2.08], [0.32, 2.28]], [e, c], 10); rdsTurn(O, [-0.02, 0, 0], "y", [[0.3, 2.24], [0.34, 2.38], [0.1, 2.66]], [e, c], 8); rdsTurn(O, [0.04, 0, 0], "y", [[0.12, 2.6], [0, 2.86]], c, 6);
    rdsFine(O.F.s, () => rdsTurn(O, [0, 0, 0], "y", [[0.735, 0.42], [0.745, 0.5]], shade(RDS_WAFER, 0.72), 14)); rdsTurn(O, [0, 0, 0], "y", [[1.04, 1.18], [1.045, 1.25]], K.line, 14, { lit: [0] });
  } },
  icecream: { left: 0.7, rightTo: 0.7, z: 0.7, h: 3.2, k: [2, 3.3], draw: (O) => {
    const { K } = O, [a, e] = [[0xf7a0c0, 0xfff2d8], [0x9fdcc0, 0x7a4630], [0xfff2d8, 0xf7a0c0]][K.b.model % 3];
    rdsTurn(O, [0, 0, 0], "y", [[0.5, 0], [0.4, 0.42], [0.34, 0.42]], K.pop, 10); rdsTurn(O, [0, 0, 0], "y", [[0.12, 0.1], [0.36, 0.76], [0.6, 1.44], [0.66, 1.48], [0.66, 1.58]], (q, i) => ((q + i) % 2 ? RDS_WAFER : shade(RDS_WAFER, 0.8)), 10);
    rdsTurn(O, [0, 0, 0], "y", [[0.62, 1.5], [0.7, 1.72], [0.66, 1.98], [0.44, 2.22], [0.2, 2.3]], (q, i) => (q ? a : shade(a, i % 2 ? 1 : 0.9)), 10); rdsTurn(O, [0.04, 0, 0], "y", [[0.5, 2.08], [0.56, 2.26], [0.5, 2.54], [0.28, 2.76], [0, 2.84]], (q) => (q ? e : shade(e, 0.9)), 10); rdsBall(O, [0.05, 0, 2.93], 0.15, 0.15, 0.15, 0xd0202c, 6, 3);
    rdsFine(O.F.s, () => rdsPipe(O, [[0.05, 0, 3.02], [0.12, 0, 3.2]], 0.02, 0x4a6a30, 3)); rdsTurn(O, [0, 0, 0], "y", [[0.52, 0.0], [0.52, 0.09]], K.line, 10, { lit: [0] });
  } },
  drum: { left: 1.08, rightTo: 1.08, z: 1.05, h: 1.75, k: [2.9, 4.6], foot: 1, draw: (O, door) => {
    const { K, k } = O, H = Math.min(1.5, Math.max(1.3, 5.6 / k)), n = 14; rdsTurn(O, [0, 0, 0], "y", [[1.06, 0], [1.06, 0.12], [1, 0.12], [1, H - 0.14], [1.06, H - 0.14], [1.06, H], [0.98, H], [0.98, H - 0.03], [0, H - 0.03]], [K.hi, K.hi, K.pop, K.hi, K.hi, K.hi, K.hi, 0xfff8e8], n, { lit: [4] });
    // (Its cords run in a zigzag between the hoops, and stop over the door.)
    for (let i = 0; i < n; i++) { const w0 = i / n * 6.2832, w1 = (i + 1) / n * 6.2832, m = (w0 + w1) / 2, a = 0.12, z = H - 0.14; if (Math.sin(m) < -0.2) continue; const near = door && Math.sin(m) > 0.96, y0 = near ? Math.max(a, 3.9 / k) : a, at = (y: number) => (i % 2 ? 1 - (y - a) / (z - a) : (y - a) / (z - a)), P = (u: number, y: number): SbP3 => [(Math.cos(w0) * (1 - u) + Math.cos(w1) * u) * 1.01, (Math.sin(w0) * (1 - u) + Math.sin(w1) * u) * 1.01, y], e = 0.09, c = (u: number) => Math.max(0, Math.min(1, u)); rdsQuad(O, P(c(at(y0) - e), y0), P(c(at(y0) + e), y0), P(c(at(z) + e), z), P(c(at(z) - e), z), [Math.cos(m), Math.sin(m), 0], K.hi); }
    for (const e of [-1, 1]) { rdsPipe(O, [[-0.95 * e, 0.1 * e, H + 0.045], [0.72 * e, 0.1 * e, H + 0.26]], 0.055, 0xe8b868, 5); rdsBall(O, [0.8 * e, 0.1 * e, H + 0.27], 0.13, 0.1, 0.1, 0xf2d8a0, 6, 3); }
  } },
  camera: { left: 1.18, rightTo: 1.18, z: 0.95, h: 1.75, k: [2.5, 4.4], draw: (O) => {
    const { K } = O, skin = K.b.model % 2 ? 0x2c3036 : K.pop, m = RDS_SILVER; rdsBrick(O, -1.12, 1.12, -0.3, 0.34, 0, 0.16, m); rdsBrick(O, -1.15, 1.15, -0.32, 0.36, 0.16, 1.02, skin); rdsBrick(O, -1.12, 1.12, -0.3, 0.34, 1.02, 1.32, m); rdsBrick(O, -0.36, 0.36, -0.26, 0.4, 1.32, 1.62, m); rdsBrick(O, 0.62, 0.98, -0.12, 0.2, 1.32, 1.42, shade(m, 0.85)); rdsBrick(O, -0.94, -0.6, -0.14, 0.18, 1.32, 1.45, K.pop === skin ? 0xd93a2c : K.pop);
    rdsTurn(O, [0, 0.36, 0.68], "z", [[0.6, 0], [0.6, 0.12], [0.5, 0.12], [0.52, 0.56], [0.42, 0.56]], [m, m, 0x1d2024, m], 12, { lit: [3] }); rdsTurn(O, [0, 0.36, 0.68], "z", [[0.42, 0.56], [0.36, 0.46]], 0x14181c, 12);
    const p = rdsP(O, [0, 0.83, 0.68]); rdsPoly(O.F, rdcDisc(p[0], p[2], O.k * 0.375, 12), p[1], 0x24507a); rdsLit(O.F.s, RDS_SHINE, () => { rdsPoly(O.F, rdcDisc(p[0] - O.k * 0.1, p[2] + O.k * 0.12, O.k * 0.13, 8), p[1] + 0.02, 0xbfe6f4); });
    const g = (x0: number, x1: number, y0: number, y1: number, z: number, c: number, tag: number) => { const a = rdsP(O, [x0, z, y0]), e = rdsP(O, [x1, z, y1]); sbQ(O.F, Math.min(a[0], e[0]), Math.max(a[0], e[0]), a[1], a[2], e[2], c, tag); }; g(-0.2, 0.2, 1.38, 1.56, 0.415, 0x2f4c66, RDS_LAMP); g(0.6, 1, 1.09, 1.25, 0.355, 0xfff4c8, RDS_LAMP); g(-1, -0.7, 1.1, 1.24, 0.355, 0x2f4c66, -1);
  } },
  barrel: { left: 1.02, rightTo: 1.02, z: 1, h: 2, k: [3.1, 4.2], foot: 0.82, draw: (O, door) => {
    const { K } = O, c = K.b.model % 2 ? RDS_BARK : 0xb8763c, line: RdsLine = [[0.8, 0], [0.92, 0.42], [0.98, 0.95], [0.92, 1.48], [0.8, 1.9]]; rdsTurn(O, [0, 0, 0], "y", line, (_, i) => shade(c, i % 2 ? 1.06 : 0.86), 10);
    rdsTurn(O, [0, 0, 0], "y", [[0.8, 1.9], [0.72, 1.9], [0.72, 1.82], [0, 1.82]], [shade(c, 1.15), shade(c, 0.6), shade(c, 0.8)], 10); const hoop = K.pop;
    for (const [y, r, q] of [[0.1, 0.84, 0.86], [0.56, 0.955, 0.97], [1.22, 0.97, 0.955], [1.68, 0.88, 0.855]]) rdsTurn(O, [0, 0, 0], "y", [[r, y], [q, y + 0.13]], hoop, 10, { lit: y > 1 ? [0] : [] });
    rdsPort(O, 0, door ? 1.45 : 0.92, door ? 0.15 : 0.24, door ? 0.93 : 1, K.hi);
  } },
  lemon: { left: 1.3, rightTo: 1.3, z: 0.85, h: 1.8, k: [2.7, 4.6], foot: 0.8, draw: (O, door) => {
    const { K } = O, c = K.b.model % 3 ? 0xf8d22c : 0xb4cc3c, y = door ? 0.68 : 0.74; rdsTurn(O, [0, 0, y], "x", [[0.08, -1.28], [0.2, -1.12], [0.3, -0.98], [0.62, -0.72], [0.84, -0.3], [0.84, 0.3], [0.62, 0.72], [0.3, 0.98], [0.2, 1.12], [0, 1.2]], (q, i) => shade(c, [0.9, 0.96, 1, 1.02, 1.04, 1.02, 1, 0.96, 0.9][q] * (i % 2 ? 1 : 0.985)), 10);
    for (const [x, u, v] of [[-0.05, -0.85, 0.36], [0.1, 0.9, 0.42]]) { const m: SbP3 = [x + u * 0.5, 0.25, y + 0.84 + v], a: SbP3 = [x, 0, y + 0.8], e: SbP3 = [x + u, 0.1, y + 0.84 + v * 0.55], b0: SbP3 = [x + u * 0.5, -0.25, y + 0.9 + v]; for (const h of [1, -1]) { rdsTri(O, a, m, e, [0, 0.4 * h, h], h > 0 ? 0x4f9a3c : 0x3a7430); rdsTri(O, a, b0, e, [0, -0.4 * h, h], h > 0 ? 0x5cab48 : 0x3a7430); } }
    rdsPipe(O, [[0.02, 0, y + 0.76], [0, 0, y + 1.02]], 0.06, 0x6a5a2c, 5); if (door) rdsPort(O, 0, 1.12, 0.17, 0.76, 0xfff6d8); else { rdsPort(O, 0, 0.74, 0.26, 0.92, 0xfff6d8); for (const e of [-1, 1]) rdsBrick(O, 0.45 * e - 0.12, 0.45 * e + 0.12, -0.5, 0.5, 0, 0.3, K.hi); }
  } },
  milkbottle: { left: 0.74, rightTo: 0.74, z: 0.7, h: 2.72, k: [3, 4.2], foot: 0.68, draw: (O, door) => {
    const { K, k } = O, y = Math.max(0.95, 4.5 / k); rdsTurn(O, [0, 0, 0], "y", [[0.7, 0], [0.7, y], [0.7, y + 0.34], [0.66, 1.5], [0.38, 2.02], [0.33, 2.36], [0.41, 2.4], [0.41, 2.52]], [0xfdfaf0, K.pop, 0xfdfaf0, 0xfdfaf0, 0xf2ecd8, 0xd4e8ec, 0xd4e8ec], 10, { lit: [1] });
    rdsTurn(O, [0, 0, 0], "y", [[0.45, 2.48], [0.45, 2.62], [0.36, 2.7], [0, 2.72]], K.pop, 10, { lit: [0] }); if (!door) rdsPort(O, 0, 0.5, 0.2, 0.7, K.pop);
  } },
  teacup: { left: 1.3, rightTo: 1.55, z: 1.3, h: 1.75, k: [2.2, 3.5], draw: (O) => {
    const { K } = O, c = 0xfdf6e6, p = K.pop; rdsTurn(O, [0, 0, 0], "y", [[0.62, 0], [0.66, 0.1], [1.24, 0.28], [1.3, 0.34], [0.7, 0.2]], [c, c, p, c], 10, { lit: [2] }); rdsTurn(O, [0, 0, 0], "y", [[0.45, 0.18], [0.76, 0.54], [0.95, 0.98], [1.0, 1.2], [1.02, 1.36], [0.96, 1.36], [0.93, 1.26], [0, 1.26]], [c, c, p, c, c, c, 0x8a4a22], 10, { lit: [2] });
    rdsPipe(O, [[0.88, 0, 1.18], [1.28, 0, 1.22], [1.46, 0, 0.98], [1.26, 0, 0.72], [0.82, 0, 0.62]], 0.09, p, 5); rdsPort(O, 0, 0.72, 0.13, 0.9, p);
    rdsFine(O.F.s, () => { for (const x of [-0.3, 0.12]) rdsPipe(O, [[x, 0, 1.28], [x + 0.13, 0, 1.44], [x - 0.02, 0, 1.6], [x + 0.1, 0, 1.78]], (i) => [0.06, 0.07, 0.05, 0.01][i], 0xffffff, 4); });
  } },
  bowlingpin: { left: 0.6, rightTo: 1.32, z: 0.5, h: 2.6, k: [2.5, 3.8], draw: (O) => {
    const { K } = O, w = 0xfffaf0, r = 0xd8281e; rdsTurn(O, [0, 0, 0], "y", [[0.3, 0], [0.42, 0.28], [0.52, 0.78], [0.44, 1.22], [0.27, 1.58], [0.235, 1.68], [0.22, 1.78], [0.225, 1.9], [0.3, 2.18], [0.25, 2.44], [0, 2.6]], [w, w, w, w, r, w, r, w, w, w], 10, { lit: [4, 6] });
    const c = K.pop === 0xd93a2c ? 0x2c5fbe : K.pop; rdsBall(O, [0.86, 0.12, 0.45], 0.45, 0.45, 0.45, c, 8, 5); rdsFine(O.F.s, () => { for (const [x, y] of [[0.78, 0.66], [0.94, 0.68], [0.88, 0.52]]) { const p = rdsP(O, [x, 0.12 + Math.sqrt(Math.max(0, 0.2 - (x - 0.86) ** 2 - (y - 0.45) ** 2)) + 0.012, y]); rdsPoly(O.F, rdcDisc(p[0], p[2], O.k * 0.055, 6), p[1], 0x14181c); } });
  } },
  alarmclock: { left: 1.1, rightTo: 1.1, z: 0.42, h: 2.55, k: [2.1, 3.5], draw: (O) => {
    const { K } = O, c = K.pop, y = 1.12, m = RDS_SILVER; rdsTurn(O, [0, 0, y], "z", [[0, -0.34], [0.86, -0.32], [0.96, -0.2], [0.96, 0.24], [0.92, 0.36], [0.79, 0.36]], [shade(c, 0.85), c, c, c, c], 12, { lit: [4] });
    const F = O.F, D = (x: number, v: number, z: number) => rdsP(O, [x, z, y + v]), [pt, po, py] = D(0, 0, 0.345); rdsLit(F.s, RDS_LAMP, () => rdsPoly(F, rdcDisc(pt, py, O.k * 0.82, 12), po, 0xfff8e4));
    rdsFine(F.s, () => { for (let i = 0; i < 12; i++) { const w = i / 12 * 6.2832, u = Math.cos(w), v = Math.sin(w), a = i % 3 ? 0.68 : 0.6, e = i % 3 ? 0.02 : 0.035; rdsQuad(O, [u * a - v * e, 0.351, y + v * a + u * e], [u * a + v * e, 0.351, y + v * a - u * e], [u * 0.75 + v * e, 0.351, y + v * 0.75 - u * e], [u * 0.75 - v * e, 0.351, y + v * 0.75 + u * e], [0, 1, 0], RDS_DARK); } });
    for (const [w, l, e, z] of [[2.5, 0.42, 0.05, 0.357], [0.9, 0.6, 0.035, 0.363]]) { const u = Math.cos(w), v = Math.sin(w); rdsQuad(O, [-u * 0.1 - v * e, z, y - v * 0.1 + u * e], [-u * 0.1 + v * e, z, y - v * 0.1 - u * e], [u * l + v * e * 0.5, z, y + v * l - u * e * 0.5], [u * l - v * e * 0.5, z, y + v * l + u * e * 0.5], [0, 1, 0], 0x1c2026); }
    for (const e of [-1, 1]) { rdsPipe(O, [[0.52 * e, 0, y + 0.78], [0.62 * e, 0, y + 1.3]], 0.06, m, 4); rdsBall(O, [0.62 * e, 0, y + 1.06], 0.42, 0.36, 0.3, m, 8, 2, 0.42); rdsPipe(O, [[0.5 * e, 0, 0.45], [0.74 * e, 0, 0]], 0.09, m, 5); }
    rdsPipe(O, [[0, 0, y + 0.9], [0, 0, y + 1.28]], 0.045, m, 4); rdsBrick(O, -0.12, 0.12, -0.09, 0.09, y + 1.22, y + 1.4, 0x3a4048);
  } },
  dog: { left: 1.76, rightTo: 1.85, z: 0.62, h: 1.3, k: [2.4, 4.2], draw: (O) => {
    const { K } = O, w = [0xfdf4e0, 0xe0a860, 0xfdf4e0][K.b.model % 3], p = [0x9a5a30, 0x8a4a28, 0x34302e][K.b.model % 3];
    rdsLoft(O, [[0, -0.25, 0, 0.95, 0.42], [0.24, -0.25, 0, 1.08, 0.52], [0.55, -0.25, 0, 1.04, 0.5], [0.8, -0.25, 0, 0.8, 0.36], [0.92, -0.25, 0, 0, 0]], (q) => (q > 1 ? p : w), 10);
    rdsBall(O, [-0.88, 0.18, 0.42], 0.5, 0.44, 0.46, p, 8, 4); rdsFine(O.F.s, () => { rdsLoft(O, [[0, -0.55, 0.52, 0.36, 0.14], [0.14, -0.55, 0.52, 0.34, 0.13], [0.2, -0.55, 0.5, 0, 0]], w, 8); rdsLoft(O, [[0, 1.16, -0.2, 0.5, 0.13], [0.2, 1.12, -0.2, 0, 0]], w, 6); }); rdsLoft(O, [[0, 1.16, 0.36, 0.5, 0.13], [0.2, 1.12, 0.36, 0, 0]], w, 6);
    // (The head lies on the paws: skull, muzzle, nose, a hanging ear and a shut eye.)
    rdsBall(O, [0.92, 0.1, 0.62], 0.44, 0.4, 0.42, w, 8, 4); rdsBall(O, [1.32, 0.12, 0.42], 0.4, 0.28, 0.23, w, 8, 3); rdsBall(O, [1.68, 0.12, 0.52], 0.12, 0.13, 0.1, 0x1c1a1a, 6, 3);
    const ear = (z: number) => rdsLoft(O, [[0.1, 0.78, z, 0.06, 0.05], [0.26, 0.76, z + 0.02, 0.22, 0.08], [0.62, 0.76, z, 0.19, 0.09], [0.95, 0.82, z - 0.12, 0, 0]], shade(p, 0.85), 6); ear(0.46); rdsFine(O.F.s, () => ear(-0.3));
    rdsFine(O.F.s, () => rdsPipe(O, [[1.02, 0.49, 0.72], [1.1, 0.49, 0.67], [1.2, 0.46, 0.7]], 0.025, 0x1c1a1a, 4)); rdsPipe(O, [[-1.2, 0.1, 0.2], [-1.45, 0.1, 0.28], [-1.6, 0.1, 0.55], [-1.52, 0.1, 0.85]], (i) => [0.13, 0.12, 0.1, 0.04][i], p, 4);
    rdsTurn(O, [0.48, 0.06, 0.52], "x", [[0.47, -0.02], [0.49, 0.08], [0.45, 0.14]], K.line, 8, { lit: [0] });
  } },
  teapot: { left: 1.62, rightTo: 1.83, z: 1, h: 2.05, k: [2.3, 3.8], foot: 0.84, draw: (O, door) => {
    const { K } = O, c = K.pop, w = K.hi; rdsTurn(O, [0, 0, 0], "y", [[0.78, 0], [0.8, 0.1], [0.98, 0.42], [1.02, 0.78], [0.9, 1.18], [0.56, 1.48], [0.6, 1.5], [0.6, 1.58], [0.4, 1.76], [0.1, 1.84]], [w, c, c, c, c, w, w, c, c], 10, { lit: [6] }); rdsBall(O, [0, 0, 1.93], 0.14, 0.14, 0.13, w, 6, 3);
    rdsPipe(O, [[0.85, 0, 0.55], [1.26, 0, 0.72], [1.4, 0, 1.1], [1.7, 0, 1.42]], (i) => [0.27, 0.2, 0.14, 0.12][i], c, 6); rdsPipe(O, [[-0.82, 0, 1.24], [-1.24, 0, 1.36], [-1.5, 0, 1.08], [-1.38, 0, 0.66], [-0.94, 0, 0.46]], 0.1, w, 5);
    rdsPort(O, 0, door ? 1.18 : 0.92, 0.16, door ? 0.92 : 1.02, w);
  } },
  hamburger: { left: 1.14, rightTo: 1.14, z: 1.1, h: 1.55, k: [2.6, 4.2], draw: (O) => {
    const { K } = O, bun = 0xe09a48, n = 10; rdsTurn(O, [0, 0, 0], "y", [[0.88, 0], [1, 0.1], [1.0, 0.32]], [shade(bun, 0.92), bun], n); rdsTurn(O, [0, 0, 0], "y", [[0.96, 0.32], [1.04, 0.36], [1.04, 0.54], [0.96, 0.58]], 0x6a3a20, n);
    rdsTurn(O, [0, 0, 0], "y", [[0.96, 0.56], [1.06, 0.58], [1.06, 0.65], [0.9, 0.67]], 0xf8b81c, n, { lit: [1] }); rdsTurn(O, [0, 0, 0], "y", [[0.94, 0.65], [1.0, 0.66], [1.0, 0.76], [0.9, 0.77]], 0xd8321e, n);
    for (let i = 0; i < n; i++) { const P = (j: number, r: number, y: number): SbP3 => [Math.cos(j / n * 6.2832) * r, Math.sin(j / n * 6.2832) * r, y], q = (j: number) => 0.76 + (j % 2 ? 0.1 : -0.04), m = (i + 0.5) / n * 6.2832; rdsQuad(O, P(i, 1.14, q(i)), P(i + 1, 1.14, q(i + 1)), P(i + 1, 0.85, 0.88), P(i, 0.85, 0.88), [0, 0, 1], 0x74c04a); rdsQuad(O, P(i, 1.14, q(i)), P(i + 1, 1.14, q(i + 1)), P(i + 1, 0.9, 0.74), P(i, 0.9, 0.74), [Math.cos(m), Math.sin(m), -0.5], 0x4f9a34); }
    rdsTurn(O, [0, 0, 0], "y", [[0.98, 0.86], [1.04, 0.98], [0.92, 1.22], [0.56, 1.47], [0, 1.55]], [shade(bun, 0.9), bun, shade(bun, 1.05), shade(bun, 1.08)], n); rdsFine(O.F.s, () => { for (let i = 0; i < 14; i++) { const w = 0.35 + 2.4 * K.M(60 + i), r = 0.4 + 0.45 * K.M(80 + i), y = 0.98 + 0.56 * Math.sqrt(1 - r * r) + 0.03; rdsBall(O, [Math.cos(w) * r, Math.sin(w) * r, y], 0.05, 0.035, 0.03, 0xfff2cc, 4, 2); } });
  } },
};
const RDS_GIANT_NAMES = Object.keys(RDS_GIANTS);
const rdsGiantshop: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, F, L, d, R, hi, pop, t } = K, G = RDS_GIANTS[RDS_GIANT_NAMES[K.Mi(1, RDS_GIANT_NAMES.length)]], f = M(2) < 0.5 && G.left !== G.rightTo ? -1 : 1, lf = f > 0 ? G.left : G.rightTo, rt = f > 0 ? G.rightTo : G.left, most = Math.min(G.k[1], 10.5 / G.h);
  const room = Math.min((t - 0.15) / lf, (L - t - 0.15) / rt, (d - 2) / 2 / G.z, most), c = b.wall, trim = M(3) < 0.5 ? pop : K.two;
  if (G.foot !== undefined && room >= G.k[0]) {   // it stands on the ground, before a low plain hall
    const k = room, hat = G === RDS_GIANTS.hat, over = hat ? Math.min(0.3 * k, F.high - 0.1) : -0.1, o = Math.min(over - G.z * k, -G.foot * k - 0.95), front = Math.max(1.2, Math.min(d - 3.5, L - (lf + rt) * k > 3 ? 1.4 + M(4) : -o)), top = SB_G + 4, Q: SbRect = { ...R, n0: R.n0 + front };
    const S = { ...K, D: 1 }; rdsShell(S, Q, top, c, 0.2);
    for (const q of K.fr) { const H = sbFace(b, s, Q, q); H.c0 = q ? true : H.c0; sbQ(H, 0, H.L, 0, SB_G + 3, top, c); sbQ(H, 0, H.L, 0, SB_G, SB_G + 0.5, c); rdsGlass(H, 0.35, H.L - 0.35, SB_G + 0.5, SB_G + 3, -0.18, K.cell, 1.9); for (const [a, z] of [[0, 0.35], [H.L - 0.35, H.L]]) sbQ(H, a, z, 0, SB_G + 0.5, SB_G + 3, c); rdsFine(s, () => { for (const [a, e] of [[0.35, 1], [H.L - 0.35, -1]]) sbWall(H, a, -0.18, a, 0, e, 0, SB_G + 0.5, SB_G + 3, c); sbFlat(H, 0.35, H.L - 0.35, -0.18, 0, SB_G + 0.5, c); }); rdsBar(H, 0, H.L, top - 0.05, top + 0.3, 0.14, trim, -0.25, K.line); }
    // The way in: a small porch let into the giant.
    const w = (K.k1 - K.k0) / 2 + 0.12, yp = Math.max(SB_G + 3, (K.E?.top ?? 0) + 0.62), P: SbRect = { a0: R.a0 + t - w, a1: R.a0 + t + w, n0: R.n0, n1: R.n0 + Math.max(1.2, -o - G.foot * k + 0.9) }, own = { ...b, flank: ["party", "party"] as Building["flank"] }, V = { ...sbFace(own, s, P, 0), c0: true, c1: true };
    sbGround(b, s, P, SB_G, yp, hi, [0], 0.06); for (const [x, e] of [[0, -1], [2 * w, 1]]) sbWall(V, x, -0.07, x, 0, e, 0, SB_G, yp, hi); rdsDoor(K, V, 0, 2 * w, yp, hi); rdsBox(V, -0.1, 2 * w + 0.1, yp, yp + 0.22, -(P.n1 - P.n0), 0.03, trim, true); sbQ(V, -0.1, 2 * w + 0.1, 0.045, yp + 0.05, yp + 0.17, K.line, RDS_SHINE);
    G.draw({ ...rdsAt(K, t, o, SB_G, k, f), hide: [-front - 0.3, top] }, true);
  } else {   // it stands on the roof of a low shop
    const k = Math.max(1.2, Math.min((L - 0.3) / (lf + rt), (d - 0.8) / 2 / G.z, most * 0.97)), W = (lf + rt) * k, slack = L - 0.3 - W, u = Math.max(0.15, Math.min(slack + 0.15, 0.15 + slack * (0.2 + 0.6 * M(5)))) + lf * k, y1 = SB_G + 4.2, st = K.Mi(6, 3);
    rdsShell(K, R, y1, c, 0.3); for (const H of rdsFaces(K)) { rdsBase(K, H, { y1, head: 3, pitch: st ? 3.4 : 2.6, pier: st ? 0.3 : 0.6, rec: 0.3, c, pc: st === 1 ? trim : c, fill: st === 2 ? "glass" : "shop", sill: st === 2 ? 0 : 0.45 }); rdsBar(H, 0, H.L, y1, y1 + 0.42, 0.16, trim, -0.25); rdsGlow(H, y1 + 0.1, y1 + 0.24, 0.16, K.line); }
    const o = -Math.min(d / 2, G.z * k + 0.5); rdsBox(F, u - Math.min(lf * k, 1.02 * k), u + Math.min(rt * k, 1.02 * k), y1, y1 + 0.5, o - G.z * k * 0.7, o + G.z * k * 0.75, hi); G.draw(rdsAt(K, u, o, y1 + 0.5, k, f), false);
  }
};


// ---- shapes along a front --------------------------------------------------------------------------------------
// A thick roof bent along the front under `line` ([t, y], its underside), from `back` out to `over`; the space between it and the flat wall's top `base` is filled in `fill`. Its front edge shines
// in `line` colour after dark.
function rdsRoof(K: RdsKit, F: SbFace, line: RdsLine, base: number, o: { over?: number; back?: number; th?: number; c?: number; edge?: number; fill?: number; lit?: number | null; set?: number }) {
  const back = o.back ?? -K.d + 0.02, over = rdsOut(F, line[0][1], o.over ?? 0.5), th = o.th ?? 0.42, edge = o.edge ?? K.hi, c = o.c ?? RDS_SILVER, lit = o.lit === undefined ? K.line : o.lit, fill = o.fill ?? K.b.wall, e = -(o.set ?? 0);
  for (let i = 1; i < line.length; i++) {
    const [p, h] = line[i - 1], [q, k] = line[i]; if (q - p < 0.02) continue;
    sbSlope(F, [p, back, h + th], [q, back, k + th], [q, over, k + th], [p, over, h + th], [-(k - h) / (q - p), 0, 1], shade(c, i % 2 ? 1 : 0.95)); sbSlope(F, [p, over, h], [q, over, k], [q, over, k + th], [p, over, h + th], [0, 1, 0], edge);
    if (lit !== null) rdsLit(F.s, RDS_SHINE, () => sbSlope(F, [p, over + 0.014, h + th * 0.3], [q, over + 0.014, k + th * 0.3], [q, over + 0.014, k + th * 0.62], [p, over + 0.014, h + th * 0.62], [0, 1, 0], lit));
    rdsFine(F.s, () => { sbSlope(F, [p, back, h], [q, back, k], [q, over, k], [p, over, h], [(k - h) / (q - p), 0, -1], shade(edge, 0.8)); sbSlope(F, [p, back, h], [q, back, k], [q, back, k + th], [p, back, h + th], [0, -1, 0], edge); });
    if (Math.max(h, k) > base + 0.02) { const u = Math.max(h, base), v = Math.max(k, base), a = p < 0.03 ? 0 : p, z = q > F.L - 0.03 ? F.L : q; sbSlope(F, [a, e, base], [z, e, base], [z, e, v], [a, e, u], [0, 1, 0], fill); rdsFine(F.s, () => sbSlope(F, [a, back - 0.02, base], [z, back - 0.02, base], [z, back - 0.02, v], [a, back - 0.02, u], [0, -1, 0], shade(fill, 0.9))); }   // (At the lot's ends the wall runs on to its side.)
  }
  for (const [d, [q, h]] of [[-1, line[0]], [1, line[line.length - 1]]] as const) { sbWall(F, q, back, q, over, d, 0, h - 0.06, h + th, edge); if (h > base + 0.03) sbWall(F, q + d * 0.02, back - 0.02, q + d * 0.02, e, d, 0, base, h, shade(fill, 0.94)); }   // (flush with a wall below that runs to the lot's end)
}
const rdsArcLine = (t0: number, t1: number, y: number, rise: number, n = 8): RdsLine => Array.from({ length: n + 1 }, (_, i) => { const w = Math.PI * i / n; return [(t0 + t1) / 2 - Math.cos(w) * (t1 - t0) / 2, y + Math.sin(w) * rise]; });
const rdsCurve = (t0: number, t1: number, y: number, rise: number, f: (u: number) => number, n = 7): RdsLine => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, y + rise * f(i / n)]);
const rdsFolds = (t0: number, t1: number, y: number, rise: number, n: number): RdsLine => Array.from({ length: 2 * n + 1 }, (_, i) => [t0 + (t1 - t0) * i / 2 / n, y + (i % 2) * rise]);
// A fan of rays about (t, y) from angle w0 to w1 (turns), in two colours in turn.
function rdsFan(F: SbFace, t: number, y: number, r: number, n: number, w0: number, w1: number, a: number, e: number, o: number, squash = 1, box?: RdsBox) {
  const P = (i: number): [number, number] => { const w = (w0 + (w1 - w0) * i / n) * Math.PI * 2; return [t + Math.cos(w) * r, y + Math.sin(w) * r * squash]; }; for (let i = 0; i < n; i++) rdsPoly(F, [[t, y], P(i), P(i + 1)], o, i % 2 ? e : a, box);
}
// Ribbed metal on a wall.
function rdsRibs(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, every = 0.8, up = true) {
  sbQ(F, t0, t1, o, y0, y1, c); rdsFine(F.s, () => { const l = up ? t1 - t0 : y1 - y0, n = sbRound(l / every, 2, 18), p = l / n; for (let i = 0; i < n; i++) if (up) sbQ(F, t0 + p * (i + 0.3), t0 + p * (i + 0.62), o + 0.012, y0, y1, shade(c, 0.86)); else sbQ(F, t0, t1, o + 0.012, y0 + p * (i + 0.3), y0 + p * (i + 0.62), shade(c, 0.86)); });
}
// A body with a shop front on each of its faces up to y1, and a plain wall over it to `top`.
function rdsShop(K: RdsKit, top: number, c: number, o: Partial<RdsBase> = {}, R = rdsSet(K), wall = c) {
  const y1 = o.y1 ?? SB_G + 4.15, rec = o.rec ?? 0.3; rdsShell(K, R, top, c, rec);
  return rdsFaces(K, R).map((G) => { const at = rdsBase(K, G, { y1, head: 3, pitch: 3.3, pier: 0.35, rec, c, fill: "glass", ...o }); if (top > y1 + 0.02) sbQ(G, 0, G.L, 0, y1, top, wall); return { G, at }; });
}
// The body's rectangle: behind the covered way, where there is one.
const rdsSet = (K: RdsKit): SbRect => (K.D ? { ...K.R, n0: K.R.n0 + K.D } : K.R);
// Where a tall piece `w` wide stands on the front: at the end away from the door, or over the door.
const rdsEnd = (K: RdsKit, w: number) => (K.right ? K.L - w / 2 - 0.12 : w / 2 + 0.12);
// The stretches of a row of posts along the front that keep clear of the way in.
const rdsPosts = (K: RdsKit, every: number) => { const n = sbRound((K.L - 0.5) / every, 1, 7), P = Array.from({ length: n + 1 }, (_, i) => 0.25 + (K.L - 0.5) * i / n); return P.filter((t) => t < K.k0 - 0.2 || t > K.k1 + 0.2); };

// ---- before the highway ----------------------------------------------------------------------------------------------
// Boarded stores behind false fronts, each cut to an outline of its own, with a walk under a roof on posts.
const rdsBoards = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
const rdsBoomfront: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, L, hi, pop } = K, k = K.Mi(1, 8), up = b.floors - 1, c = b.wall, R = rdsSet(K), y1 = SB_G + 4.1, wall = y1 + up * 3.3 + 0.35, trim = rdsLum(c) > 190 ? pop : hi, D = R.n1 - R.n0;
  for (const { G } of rdsShop(K, wall, c, { fill: "old", pitch: 2.9, pier: 0.32, pc: trim, sill: 0.55, rec: 0.25 }, R)) {
    rdsBoards(G, 0, G.L, y1 - 0.02, wall, 0.012, c); if (up) rdsRow(K, G, 0.4, G.L - 0.4, y1 + 0.75, 1.9, 1.05, 2.5, trim, [FACADE.VICT_SASH, 41, 21, 87, 106], 0.012); rdsBar(G, 0, G.L, y1 - 0.12, y1 + 0.1, 0.12, trim);
    if (G.which) { rdsBar(G, 0, G.L, wall - 0.15, wall + 0.05, 0.2, trim); }
  }
  const F = sbFace(b, s, R, 0), h = 1.7 + M(2) * 0.8, y = wall, lo = y + 0.35, m = L / 2, e = Math.min(1.1, L * 0.14), flip = M(3) < 0.5, a = 0.02, z = L - 0.02, P = ([u, v]: readonly [number, number]): [number, number] => [a + (z - a) * (flip ? 1 - u : u), lo + v * h];
  const pts: RdsLine = k === 0 ? [[a, lo], [a + e, lo], [a + e, lo + h * 0.55], [m - L * 0.2, lo + h * 0.55], [m - L * 0.2, lo + h], [m + L * 0.2, lo + h], [m + L * 0.2, lo + h * 0.55], [z - e, lo + h * 0.55], [z - e, lo], [z, lo]]
    : k === 1 ? [[a, lo + 0.2], [a + e, lo + 0.2], ...rdsArcLine(a + e, z - e, lo + 0.2, h * 1.15, 8), [z, lo + 0.2]]
    : k === 2 ? [[a, lo + h * 0.95], ...rdsCurve(a, z, lo, h, (u) => (2 * u - 1) ** 2, 8)]   // swept up to its two ends
    : k === 3 ? [[a, lo + h], [a + L * 0.24, lo + h], [a + L * 0.24, lo + h * 0.3], [m - L * 0.1, lo + h * 0.3], [m - L * 0.1, lo + h], [m + L * 0.1, lo + h], [m + L * 0.1, lo + h * 0.3], [z - L * 0.24, lo + h * 0.3], [z - L * 0.24, lo + h], [z, lo + h]]
    : k === 4 ? [[a, lo + h * 0.4], [m - L * 0.3, lo + h * 0.4], [m, lo + h * 1.15], [m + L * 0.3, lo + h * 0.4], [z, lo + h * 0.4]]
    : k === 5 ? [[a, lo + h * 0.75], [z, lo + h * 0.75]]
    : k === 6 ? rdsCurve(a, z, lo, h * 1.1, (u) => 0.5 - 0.5 * Math.cos(2 * Math.PI * u), 10)   // a bell
    : ([[0, 1], [0.34, 1], [0.34, 0.66], [0.64, 0.66], [0.64, 0.3], [1, 0.3]] as const).map(P).sort((p, q) => p[0] - q[0]);
  if (k === 7 && flip) { for (let j = 1; j < pts.length; j++) if (Math.abs(pts[j][0] - pts[j - 1][0]) < 0.01 && pts[j][1] < pts[j - 1][1]) [pts[j], pts[j - 1]] = [pts[j - 1], pts[j]]; }
  rdsHead(F, pts, y, c, trim, 0.012, 0.3, true);
  if (k === 5) { rdsBar(F, 0, L, lo + h * 0.75, lo + h * 0.75 + 0.3, 0.45, trim, -0.29); rdsFine(s, () => { const n = sbRound(L / 1.5, 3, 9); for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; rdsBox(F, t - 0.08, t + 0.08, lo + h * 0.45, lo + h * 0.75, 0.012, 0.36, trim); } }); }
  if (k === 1 || k === 4 || k === 0) rdsEye(F, m, k === 4 ? lo + h * 0.6 : lo + h * 0.55, 0.42, 0.012, trim);
  // The long roof behind the front.
  const g = Math.min(h * 0.8, L * 0.2); for (const q of [-1, 1]) sbSlope(F, [m + q * (m - 0.1), -0.3, y], [m + q * (m - 0.1), -D, y], [m, -D, y + g], [m, -0.3, y + g], [q * g, 0, m], shade(b.roof, q < 0 ? 0.95 : 1.05)); for (const [n, q] of [[-0.3, 1], [-D, -1]]) sbTri(F, [0.1, n, y], [L - 0.1, n, y], [m, n, y + g], [0, q, 0], shade(c, 0.9));
  // The walk's roof.
  const yw = SB_LOW + 0.03, o1 = K.D ? K.D - 0.02 : Math.min(b.n0 + 0.8, 1.35), W = rdsOut(F, yw, o1), u = k % 2 ? b.roof : trim; sbSlope(F, [0.02, W, yw + 0.14], [L - 0.02, W, yw + 0.14], [L - 0.02, 0.02, yw + 0.55], [0.02, 0.02, yw + 0.55], [0, 0.3, 1], u); sbQ(F, 0.02, L - 0.02, W, yw, yw + 0.14, trim); rdsFine(s, () => { sbSlope(F, [0.02, W, yw], [L - 0.02, W, yw], [L - 0.02, 0.02, yw + 0.4], [0.02, 0.02, yw + 0.4], [0, -0.3, -1], shade(trim, 0.75)); for (const [t, q] of [[0.02, -1], [L - 0.02, 1]]) sbSlope(F, [t, W, yw], [t, 0.02, yw + 0.4], [t, 0.02, yw + 0.55], [t, W, yw + 0.14], [q, 0, 0], trim); });
  if (K.D) { for (const t of rdsPosts(K, 3)) rdsBox(F, t - 0.09, t + 0.09, SB_G, yw + 0.02, W - 0.24, W - 0.06, trim); sbQ(F, 0.02, L - 0.02, W - 0.02, SB_G - 0.02, SB_G + 0.014, 0xa8845c); sbFlat(F, 0.02, L - 0.02, 0, W - 0.02, SB_G + 0.014, 0xa8845c); }
  else rdsFine(s, () => { const n = sbRound(L / 3.5, 1, 5); for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; for (const q of [-1, 1]) sbSlope(F, [t + 0.03 * q, W - 0.1, yw + 0.14], [t + 0.03 * q, W - 0.02, yw + 0.14], [t + 0.03 * q, 0.02, yw + 1.3], [t + 0.03 * q, 0.02, yw + 1.2], [q, 0, 0], trim); } });
};

// ---- the first years of the highway --------------------------------------------------------------------------------------
// Glazed terracotta in zigzags and suns on cream, under a stepped or fanned top.
const RDS_GOLD = 0xf2bf3a;
const rdsSunburstshops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, L, F, hi, pop } = K, yellow = rdsFar(pop, RDS_GOLD) < 110, gold = yellow ? 0xc8402c : RDS_GOLD, two = K.two === RDS_GOLD ? (rdsFar(pop, 0x18a6a8) > 130 ? 0x18a6a8 : 0xee7328) : K.two, k = K.Mi(1, 9), up = b.floors - 1, c = rdsLum(b.wall) > 150 ? b.wall : lerpColor(b.wall, RDS_CREAM, 0.8), y1 = SB_G + 4.15, u1 = y1 + up * 3.4, top = u1 + 0.9, low = b.wall === c ? pop : b.wall, m = L / 2;
  const bays = sbRound(L / 4.4, 1, 6), faces = rdsShop(K, top, c, { fill: "shop", pitch: 3.6, pier: 0.5, pc: low, sill: 0.5, rec: 0.28 });
  // (The upper windows of the front stand clear of the tower or the crest of fins, or in the bays between the fins.)
  const tw = Math.min(3.6, L * 0.4), tt = k === 3 ? rdsEnd(K, tw) : Math.max(tw / 2 + 0.05, Math.min(L - tw / 2 - 0.05, K.t)), nf = Math.max(3, bays + 1), cr = Math.min(L - 0.06, 14) * 0.122 + 0.1;
  const runs: RdsLine = k === 3 || k === 8 ? [[0, tt - tw / 2], [tt + tw / 2, L]] : k === 4 ? [[0, m - cr], [m + cr, L]] : k === 6 ? [[0.35, L - 0.35]] : [[0, L]];
  for (const { G } of faces) {
    if (up) for (const [u0, u9] of G.which ? [[0, G.L]] : runs) { if (u9 - u0 < 1.3) continue; const n = !G.which && k === 6 ? nf : sbRound((u9 - u0) / (G.which ? 5 : 3.4), 1, 8), p = (u9 - u0) / n; for (let i = 0; i < n; i++) { const t = u0 + p * (i + 0.5), w = Math.min(0.95, p * 0.32); sbPic(G, t - w, t + w, 0.02, y1 + 0.55, y1 + 2.6, SB_STEEL, 0xffffff, K.cell + i); rdsFine(s, () => { rdsPoly(G, [[t - w, y1 + 2.65], [t + w, y1 + 2.65], [t, y1 + 3.3]], 0.02, i % 2 ? two : pop); }); if (i && (G.which || k !== 6)) rdsBar(G, u0 + p * i - 0.16, u0 + p * i + 0.16, y1 + 0.2, top, 0.12, hi); } }
    rdsBar(G, 0, G.L, y1, y1 + 0.18, 0.12, gold); if (G.which) { const n = sbRound(G.L / 1.6, 3, 10), p = G.L / n; for (let i = 0; i < n; i++) rdsPoly(G, [[p * i, u1 + 0.15], [p * (i + 1), u1 + 0.15], [p * (i + 0.5), top - 0.1]], 0.014, i % 2 ? two : pop); rdsBar(G, 0, G.L, top, top + 0.3, 0.1, hi, -0.3); }
  }
  const step = (t: number, w: number, y: number, hs: number[], q = 0.17): RdsLine => { const n = hs.length, P: RdsLine = []; for (let i = 0; i < n; i++) { P.push([t - w / 2 + w * q * i, y + (i ? hs[i - 1] : 0)], [t - w / 2 + w * q * i, y + hs[i]]); } return [...P, ...P.map(([u, v]): [number, number] => [2 * t - u, v]).reverse()]; };
  const rim = (t0: number, t1: number, h = 0.3) => rdsBar(F, t0, t1, top, top + h, 0.1, hi, -0.3);
  const zig = (t0: number, t1: number, y0: number, h: number, n: number, a: number, e: number) => { const p = (t1 - t0) / n; sbQ(F, t0, t1, 0.014, y0, y0 + h, e); for (let i = 0; i < n; i++) rdsPoly(F, [[t0 + p * i, y0], [t0 + p * (i + 1), y0], [t0 + p * (i + 0.5), y0 + h]], 0.028, a); };
  const ch = up ? 0.75 : 0.62;
  if (k === 0) {   // one stepped head with half a sun in it
    const w = Math.min(L * 0.72, 9.5), h = w * 0.3; rdsHead(F, step(m, w, top, [h * 0.45, h * 0.75, h], 0.12), top, c, hi, 0.05, 0.4, true); rdsFan(F, m, top + 0.05, Math.min(h * 0.9, w * 0.32), 9, 0, 0.5, gold, pop, 0.07); rdsArc(F, m, top + 0.05, 0, h * 0.3, 0, 0.5, 6, 0.085, two); for (const [p, q] of [[0, m - w / 2], [m + w / 2, L]]) if (q - p > 0.3) { rim(p, q); zig(p + 0.05, q - 0.05, top - ch, ch, sbRound((q - p) / 1.2, 1, 6), pop, c); }
  } else if (k === 1) {   // a sun over every bay
    const n = Math.max(2, bays), p = L / n, r = Math.min(p * 0.48, 2.2); for (let i = 0; i < n; i++) { const t = p * (i + 0.5); rdsHead(F, rdsArcLine(t - r, t + r, top, r * 0.95, 6), top, hi, hi, 0.03, 0.35, false); rdsFan(F, t, top, r * 0.84, 7, 0, 0.5, i % 2 ? two : pop, gold, 0.05); } rdsLit(s, RDS_SHINE, () => sbQ(F, 0.02, L - 0.02, 0.06, top - 0.2, top, K.line));
  } else if (k === 2) {   // the top itself runs in zigzags, over a band of them
    const n = Math.max(3, sbRound(L / 2.4, 3, 9)), p = (L - 0.04) / n; const pts: RdsLine = [[0.02, top]]; for (let i = 0; i < n; i++) pts.push([0.02 + p * (i + 0.5), top + 1.25], [0.02 + p * (i + 1), top]); rdsHead(F, pts, top, pop, hi, 0.02, 0.35, true); for (let i = 0; i < n; i++) rdsPoly(F, [[0.02 + p * (i + 0.2), top + 0.02], [0.02 + p * (i + 0.8), top + 0.02], [0.02 + p * (i + 0.5), top + 0.75]], 0.036, gold); zig(0.02, L - 0.02, top - ch, ch, n * 1, two, c);
  } else if (k === 3 || k === 8) {   // a stepped tower at one end, or over the door
    const w = tw, t = tt, h = 3.4 + M(4) * 1.6, y0 = y1 + 0.2; for (const [e, g, o] of [[1, 0.62, 0.35], [0.66, 0.84, 0.5], [0.34, 1, 0.64]]) rdsBox(F, t - w * e / 2, t + w * e / 2, y0, top + h * g, -w * e * 0.8, rdsOut(F, y0, o), e === 1 ? low : e < 0.5 ? gold : hi);
    const o = rdsOut(F, y0, 0.5) + 0.014; for (let i = 0; i < 4; i++) { const y = y0 + 0.4 + i * (top + h * 0.8 - y0) / 4.4; for (const q of [-1, 1]) rdsPoly(F, [[t + q * w * 0.18, y + 0.55], [t + q * w * 0.32, y], [t + q * w * 0.32, y + 0.45], [t + q * w * 0.18, y + 1]], o, i % 2 ? two : pop); } rdsBar(F, t - w * 0.17, t + w * 0.17, top + h, top + h + 0.18, 0.66, hi, -w * 0.28, K.line); rim(0, L); zig(0.05, L - 0.05, top - ch, ch, sbRound(L / 1.5, 3, 12), two, c);
  } else if (k === 4) {   // steps up to a crest of three fins
    const w = Math.min(L - 0.06, 14), h = 2.4; rdsHead(F, step(m, w, top, [0.35, 0.8, 1.3, 1.8], 0.1), top, c, hi, 0.04, 0.4, true); for (const [e, g, q] of [[-1, 0.8, pop], [0, 1, gold], [1, 0.8, pop]] as const) rdsBox(F, m + e * w * 0.09 - w * 0.032, m + e * w * 0.09 + w * 0.032, y1 + 0.3, top + 1.4 + h * g * 0.75, -0.3, 0.3, q); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const t = m + q * w * (0.17 + 0.06 * i); rdsPoly(F, [[t, top - 0.5], [t + q * w * 0.04, top - 0.5], [t + q * w * 0.04, top + 1.35 - i * 0.42], [t, top + 1.5 - i * 0.42]], 0.056, i % 2 ? two : pop); } for (const [p, q] of [[0, m - w / 2], [m + w / 2, L]]) if (q - p > 0.3) rim(p, q);
  } else if (k === 5) {   // two quarter suns rising from the ends towards the middle
    const r = Math.min(L * 0.46, 5.2), h = 2.3; rdsHead(F, [[0.02, top + h], [r * 0.3, top + h], [r * 0.3, top + h * 0.66], [r * 0.64, top + h * 0.66], [r * 0.64, top + h * 0.33], [r, top + h * 0.33], [r, top + 0.05], [L - r, top + 0.05], [L - r, top + h * 0.33], [L - r * 0.64, top + h * 0.33], [L - r * 0.64, top + h * 0.66], [L - r * 0.3, top + h * 0.66], [L - r * 0.3, top + h], [L - 0.02, top + h]], top - 0.0, c, hi, 0.03, 0.35, true); const y = top - ch; for (const [t, w0, w1] of [[0.02, 0, 0.25], [L - 0.02, 0.25, 0.5]]) { rdsFan(F, t, y, r * 0.92, 5, w0, w1, pop, gold, 0.05, Math.min(1, (h * 0.6 + ch) / r * 1.05)); rdsArc(F, t, y, 0, r * 0.24, w0, w1, 3, 0.064, two); }
  } else if (k === 6) {   // piers that rise past the wall as pointed fins
    const n = nf; rim(0, L, 0.35); for (let i = 0; i <= n; i++) { const t = 0.35 + (L - 0.7) * i / n, h = 1.1 + 1.1 * (1 - Math.abs(2 * i / n - 1)); rdsBox(F, t - 0.24, t + 0.24, y1 + 0.2, top + h, -0.3, 0.3, i % 2 ? hi : pop); rdsPoly(F, [[t - 0.24, top + h], [t + 0.24, top + h], [t, top + h + 0.8]], 0.3, gold); rdsPoly({ ...F, on: -F.on } as SbFace, [[t - 0.24, top + h], [t + 0.24, top + h], [t, top + h + 0.8]], -0.3 * -1, gold); if (i < n) { const p = (L - 0.7) / n, q = t + p / 2, w = p * 0.3; rdsPoly(F, [[q - w, top - 0.35], [q, top - 0.8], [q + w, top - 0.35], [q, top + 0.12]], 0.014, two); } } rdsLit(s, RDS_SHINE, () => sbQ(F, 0.02, L - 0.02, 0.12, top + 0.12, top + 0.28, K.line));
  } else {   // a fountain: bands of arcs within one another, in a round-shouldered head
    const w = Math.min(L * 0.62, 7.4), r = w / 2; rdsHead(F, [[m - r, top], ...rdsArcLine(m - r, m + r, top + 0.25, r * 0.98, 8), [m + r, top]], top, hi, hi, 0.05, 0.4, true); for (const [e, q, i] of [[0.86, pop, 0], [0.62, gold, 1], [0.38, two, 2]] as const) rdsArc(F, m, top - ch * 0.3, e > 0.4 ? r * (e - 0.16) : 0, r * e, 0, 0.5, 8, 0.066 + i * 0.012, q); for (const [p, q] of [[0, m - r], [m + r, L]]) if (q - p > 0.3) { rim(p, q); const n = sbRound((q - p) / 1.6, 1, 5), z = (q - p) / n; for (let i = 0; i < n; i++) rdsArc(F, p + z * (i + 0.5), top - ch, 0, Math.min(z * 0.45, ch), 0, 0.5, 5, 0.014, i % 2 ? two : pop); }
  }
};

// A quarter-round end to a front: `r` across, its flat faces in rows of [foot, head, colour, tile], where a tile above 0 is how far the row stands proud. The front runs on from it at t towards -dir,
// and it keeps inside the lot unless it is `open` to a street. The row that stands 0.14 proud is the parapet's cope, which has a back and a top.
type RdsRow = readonly [number, number, number, (number | "glass")?];
function rdsBend(F: SbFace, t: number, r: number, dir: number, rows: readonly RdsRow[], n: number, cell: number, lid: [number, number], open: boolean) {
  const p = (i: number, k = r): [number, number] => { const w = i / n * Math.PI / 2; return [t + dir * Math.min(open ? 99 : r - 0.02 + (k > r + 0.145 ? 0.014 : 0), Math.sin(w) * k), -r + Math.cos(w) * k]; };
  for (const [y0, y1, c, tile] of rows) { const f = F.s.mark(); for (let i = 0; i < n; i++) { const m = (i + 0.5) / n * Math.PI / 2, k = tile === "glass" ? r - 0.12 : typeof tile === "number" && tile > 0 ? r + tile : r, [a, o0] = p(i, k), [e, o1] = p(i + 1, k); if (tile === "glass") sbWall(F, a, o0, e, o1, dir * Math.sin(m), Math.cos(m), y0, y1, 0xffffff, SB_GLASS[0], cell + i, 1, 1 - 104 / 128, 104 / 128); else sbWall(F, a, o0, e, o1, dir * Math.sin(m), Math.cos(m), y0, y1, c, tile === 0.15 ? RDS_SHINE : -1); } if (typeof tile === "number" && tile !== 0.14) F.s.fineFrom(f);
    if (tile === 0.14) rdsFine(F.s, () => { for (let i = 0; i < n; i++) { const m = (i + 0.5) / n * Math.PI / 2, [a, o0] = p(i, r - 0.28), [e, o1] = p(i + 1, r - 0.28), [u, w0] = p(i, r + tile), [v, w1] = p(i + 1, r + tile); sbWall(F, a, o0, e, o1, -dir * Math.sin(m), -Math.cos(m), y0, y1, shade(c, 0.9)); sbSlope(F, [a, o0, y1], [e, o1, y1], [v, w1, y1], [u, w0, y1], [0, 0, 1], shade(c, 1.02)); } }); }
  for (let i = 0; i < n; i++) { const [a, o0] = p(i), [e, o1] = p(i + 1); sbTri(F, [t, -r, lid[0]], [a, o0, lid[0]], [e, o1, lid[0]], [0, 0, 1], lid[1]); }
}
// Streamlined shops: a rounded end, bands that run round it, glass blocks, and a fin, a drum or a stack of discs over them.
const rdsLinershops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, d, R, hi, pop, two } = K, k = Mi(1, 9), up = b.floors - 1, c = b.wall, y1 = SB_G + 4.15, fh = 3.2, wall = y1 + up * fh, top = wall + (up ? 0.5 : 0.9 + M(2) * 0.8), band = rdsFar(pop, c) > 110 ? pop : two;
  // (The round end is on a street corner if there is one, or else away from the door.)
  const st = [b.flank[0] === "street", b.flank[1] === "street"], dir = st[0] !== st[1] ? (st[1] ? 1 : -1) : K.right ? 1 : -1, room = (dir > 0 ? L - K.k1 : K.k0) - 0.3, r = Math.min(3.6, room, d * 0.4, L * 0.38), bend = r > 1.1 ? r : 0;
  const Q: SbRect = bend ? { ...R, a0: R.a0 + (dir < 0 ? bend : 0), a1: R.a1 - (dir > 0 ? bend : 0) } : R, F = { ...sbFace(b, s, Q, 0) }; if (bend) { if (dir > 0) F.c1 = false; else F.c0 = false; }
  const skins = K.fr.filter((q) => q === 0 || !bend || q !== (dir > 0 ? 2 : 1)), own = bend ? ({ ...b, flank: [dir < 0 ? "party" : b.flank[0], dir > 0 ? "party" : b.flank[1]] } as Building) : b;
  // (With a round end, the roof runs out to the edge of every wall, over the joint too.)
  rdsShell({ ...K, b: own }, Q, top, c, 0.28, { skins, lid: !bend }); if (bend) sbFlat(F, 0, F.L, -d, 0, top + 0.027, b.roof); const side = dir > 0 ? 2 : 1, E: SbRect = { ...R, a0: dir > 0 ? R.a1 - bend : R.a0, a1: dir > 0 ? R.a1 : R.a0 + bend, n0: R.n0 + bend }, sk = K.fr.includes(side) ? [side] : [];
  if (bend) { sbBody(b, s, E, SB_G, top, c, sk, 0.34); const G = sbFace(b, s, E, 0); sbFlat(G, 0, G.L, -(E.n1 - E.n0), 0, top + 0.027, b.roof); }
  const base = { y1, head: 3.015, pitch: 3.6, pier: 0.4, rec: 0.28, c, fill: (i: number, n: number): RdsFill => (n > 2 && i === n - 1 ? "block" : "glass"), sill: 0.5, pc: Mi(3, 2) ? band : c } satisfies RdsBase;
  const lines: RdsRow[] = [], y3 = up ? wall + 0.02 : y1 + 0.35; for (let i = 0; i < 3; i++) lines.push([y3 + i * 0.26, y3 + i * 0.26 + 0.13, band]);
  const tr = Math.min(2.1, L * 0.2, d * 0.3), tx = Math.max(tr * 1.26 + 0.1, Math.min(L - tr * 1.26 - 0.1, bend ? (dir > 0 ? L - bend : bend) : rdsEnd(K, tr * 2)));   // (where its one tall thing stands)
  const all: SbFace[] = [F]; for (const q of K.fr) if (q) { const G = { ...sbFace(b, s, q === side && bend ? E : R, q) }; if (q === side && bend) G.c0 = false; all.push(G); }
  for (const G of all) {
    // (The upper windows of the front leave out the stretch where the fin or the tower stands before them.)
    const lo = G.c0 || (bend && dir < 0) ? 0 : 0.5, hi1 = G.which || !(bend && dir > 0) ? G.L - 0.5 : G.L, x0 = G.which ? 0 : G.a - b.a0, at = G.which || !(k === 0 || k === 3) ? 0 : k ? tr + 0.15 : 0.75, runs: RdsLine = at ? [[lo, Math.min(hi1, tx - x0 - at)], [Math.max(lo, tx - x0 + at), hi1]] : [[lo, hi1]];
    rdsBase({ ...K }, G, base); sbQ(G, 0, G.L, 0, y1, top, c); if (up) { for (let f = 0; f < up; f++) { for (const [u, v] of runs) if (v - u > 0.6) rdsGlass(G, u, v, y1 + f * fh + 0.75, y1 + f * fh + 2.5, 0.014, K.cell, 1.8); rdsBar(G, 0, G.L, y1 + f * fh + 0.5, y1 + f * fh + 0.72, 0.16, hi); } }
    for (const [p, q, col] of lines) sbQ(G, 0.015, G.L - 0.015, 0.022, p, q, col); rdsBar(G, 0, G.L, top, top + 0.28, 0.14, hi, -0.28); rdsGlow(G, top + 0.07, top + 0.2, 0.14, K.line);
  }
  const yc = SB_LOW + 0.035, co = Math.min(b.n0 + 0.8, K.fr.length > 1 ? 0.82 : 1.1); for (const G of all) rdsBar(G, 0, G.L, yc, yc + 0.22, co, hi, 0);   // an eyebrow over the glass
  const x = dir > 0 ? F.L : 0; if (bend) {
    const rows: RdsRow[] = [[SB_G, SB_G + 0.5, base.pc], [SB_G + 0.5, SB_G + 3, 0, "glass"], [SB_G + 3, top, c], ...lines.map(([p, q, col]) => [p, q, col, 0.022] as RdsRow), [top, top + 0.28, hi, 0.14], [top + 0.07, top + 0.2, K.line, 0.15]]; if (up) for (let f = 0; f < up; f++) rows.push([y1 + f * fh + 0.75, y1 + f * fh + 2.5, 0x4a6a78, 0.014]);
    rdsBend(F, x, bend, dir, rows, 5, K.cell, [top + 0.027, b.roof], K.fr.includes(side)); const e = Math.min(co, 0.8);
    for (let i = 0; i < 5; i++) { const w = (j: number, q: number): [number, number] => { const a = j / 5 * Math.PI / 2; return [x + dir * (K.fr.includes(side) ? Math.sin(a) * (bend + q) : Math.min(bend - 0.012, Math.sin(a) * (bend + q))), -bend + Math.cos(a) * (bend + q)]; }, [a, p] = w(i, e), [z, q] = w(i + 1, e), [a1, p1] = w(i, -0.1), [z1, q1] = w(i + 1, -0.1), m = (i + 0.5) / 5 * Math.PI / 2; sbWall(F, a, p, z, q, dir * Math.sin(m), Math.cos(m), yc, yc + 0.22, hi); sbSlope(F, [a, p, yc + 0.22], [z, q, yc + 0.22], [z1, q1, yc + 0.22], [a1, p1, yc + 0.22], [0, 0, 1], hi); rdsFine(s, () => sbSlope(F, [a, p, yc], [z, q, yc], [z1, q1, yc], [a1, p1, yc], [0, 0, -1], shade(hi, 0.76))); }
  }
  // The one tall thing.
  const T = K.F, h = 2.6 + M(5) * 1.4, O = rdsAt(K, tx, -Math.max(tr, bend) - 0.15, top);
  if (k === 0) { rdcFin(T, tx, -2.6, 0.5, 0.2, y1 + 0.2, top + h + 0.8, band, 0.34); for (const e of [-1, 1]) sbQ(T, tx + e * 0.5 - 0.08, tx + e * 0.5 + 0.08, 0.04, y1 + 0.3, top - 0.05, K.line, RDS_SHINE); rdsLit(s, RDS_SHINE, () => sbSlope(T, [tx - 0.08, 0.52, y1 + 0.3], [tx + 0.08, 0.52, y1 + 0.3], [tx + 0.08, 0.22, top + h + 0.75], [tx - 0.08, 0.22, top + h + 0.75], [0, 1, 0], K.line)); }
  else if (k === 1) { rdsTurn(O, [0, 0, 0], "y", [[tr, 0], [tr, h * 0.35], [tr, h * 0.8], [tr * 1.14, h * 0.8], [tr * 1.14, h], [0, h]], [c, 0xbfe0dc, hi, hi, b.roof], 14, { lit: [] }); rdsTurn(O, [0, 0, 0], "y", [[tr * 1.15, h * 0.86], [tr * 1.15, h * 0.94]], K.line, 14, { lit: [0] }); rdsTurn(O, [0, 0, h], "y", [[0.12, 0], [0.05, 1.8]], hi, 4); }
  else if (k === 2) for (let i = 0; i < 3; i++) { const q = tr * (1.25 - i * 0.28); rdsTurn(O, [0, 0, i * 0.85], "y", [[q * 0.7, 0], [q * 0.7, 0.5], [q, 0.5], [q, 0.85], [0, 0.85]], [i % 2 ? c : 0xbfe0dc, hi, band, hi], 10, { lit: [2] }); }
  else if (k === 3) { rdsBox(T, tx - tr, tx + tr, y1 + 0.3, top + h, -tr * 1.6, 0.35, band); for (let i = 0; i < 5; i++) sbQ(T, tx - tr, tx + tr, 0.365, y1 + 0.7 + i * (top + h - y1 - 1) / 5, y1 + 0.95 + i * (top + h - y1 - 1) / 5, hi); rdsBar(T, tx - tr - 0.1, tx + tr + 0.1, top + h, top + h + 0.25, 0.5, K.line, -tr * 1.6, K.line); }
  else if (k === 4) { const n = sbRound((F.L - 1) / 2.2, 2, 7); rdsBox(F, 0.6, F.L - 0.6, top, top + 1.5, -d * 0.6, -0.9, hi); for (let i = 0; i < n; i++) rdsEye(F, F.L * (i + 0.5) / n, top + 0.88, 0.38, -0.9, band); rdsBar(F, 0.4, F.L - 0.4, top + 1.5, top + 1.68, -0.6, band, -d * 0.6); }
  else if (k === 5) { for (const [i, w] of [[0, 0.42], [1, 0.3], [2, 0.18]] as const) { const e = L * w; rdsHead(T, [[tx - Math.min(e, tx - 0.05), top + i * 0.75], [tx - Math.min(e, tx - 0.05), top + 0.75 + i * 0.75], [tx + Math.min(e, L - tx - 0.05), top + 0.75 + i * 0.75], [tx + Math.min(e, L - tx - 0.05), top + i * 0.75]], top + i * 0.75, i % 2 ? hi : c, i === 2 ? K.line : band, -0.3 - bend * 0.7, 0.9, true); } }
  else if (k === 6) { rdsTurn(O, [0, 0, 0], "y", [[tr * 1.1, 0], [tr * 1.1, 0.9], [tr * 0.95, 1.5], [tr * 0.5, 2.05], [0, 2.25]], [0xbfe0dc, band, band, shade(band, 1.1)], 10); rdsTurn(O, [0, 0, 0], "y", [[tr * 1.14, 0.8], [tr * 1.14, 0.98]], K.line, 10, { lit: [0] }); rdsTurn(O, [0, 0, 2.2], "y", [[0.14, 0], [0.04, 2]], hi, 4); }
  else if (k === 7) { for (const e of [-1, 0, 1]) rdcFin(T, tx + e * 0.75, -1.8, 0.45 - Math.abs(e) * 0.15, 0.1, top - 0.2 - (up ? 0.5 : 0), top + h * (e ? 0.62 : 0.95), e ? hi : band, 0.26); rdsLit(s, RDS_SHINE, () => sbQ(T, tx - 0.09, tx + 0.09, 0.04, y1 + 0.4, top - 0.3, K.line)); }
  else { const w = Math.min(5, F.L * 0.5), t = bend ? (dir > 0 ? F.L - w / 2 - 0.3 : w / 2 + 0.3) : F.L / 2; rdsBox(F, t - w / 2, t + w / 2, top, top + 2.2, -4.2, -1.1, hi); rdsGlass(F, t - w / 2 + 0.15, t + w / 2 - 0.15, top + 0.8, top + 1.9, -1.08, K.cell, 1.2); rdsBar(F, t - w / 2 - 0.4, t + w / 2 + 0.4, top + 2.2, top + 2.45, -0.6, band, -4.6); }   // a bridge
};


// A filling station: an enamel box with a stripe and its garage doors, and a canopy of one strong shape over the pumps.
const rdsPump = (K: RdsKit, F: SbFace, t: number, o: number, c: number) => { const { s, hi } = K; rdsBox(F, t - 0.28, t + 0.28, SB_G, SB_G + 1.45, o - 0.2, o + 0.2, c); rdsFine(s, () => { sbQ(F, t - 0.2, t + 0.2, o + 0.214, SB_G + 0.85, SB_G + 1.3, hi); }); const O = rdsAt(K, t, o, SB_G + 1.45, 1, 1, F); rdsTurn(O, [0, -0.1, 0.24], "z", [[0.24, 0], [0.24, 0.2], [0, 0.2]], RDS_CREAM, 8, { lit: [0, 1] }); };
const rdsFuelstop: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, L, hi, pop, two, right } = K, k = K.Mi(1, 9), R = rdsSet(K), D = K.D, old = b.year < 1942, c = rdsLum(b.wall) > 150 ? b.wall : lerpColor(b.wall, 0xffffff, 0.75), top = SB_G + 4.5 + M(2) * 0.4, y1 = SB_G + 3.5, B = sbFace(b, s, R, 0);
  // (The office is by the door, two or three garage doors stand at the far end of the longer side, and the rest is enamel and glass.)
  const long = right ? (K.k0 > 1.4 ? 1 : 0) : 0, bays = 2 + K.Mi(6, 2);
  for (const { G } of rdsShop(K, top, c, { y1, head: 2.95, pitch: 3.9, pier: 0.5, rec: 0.25, sill: 0, fill: (i, n, seg) => { const e = right ? n - 1 - i : i; return seg === long && e < Math.min(bays, n - 1) ? "roll" : seg === long && e === Math.min(bays, n - 1) && n > 3 ? "wall" : b.shop ? "shop" : "glass"; }, pc: c }, R)) {
    const n = 1 + K.Mi(3, 3); for (let i = 0; i < n; i++) sbQ(G, 0.015, G.L - 0.015, 0.014, top - 0.38 - i * 0.34, top - 0.18 - i * 0.34, i % 2 ? two : pop); rdsBar(G, 0, G.L, top, top + 0.26, 0.1, hi, -0.25); rdsFine(s, () => { for (const [u, v] of G.which ? [[0.015, G.L - 0.015]] : [[0.015, K.k0 - 0.15], [K.k1 + 0.15, G.L - 0.015]]) if (v - u > 0.1) sbQ(G, u, v, 0.014, SB_G, SB_G + 0.4, pop); });
  }
  // The canopy: over the forecourt between the wall and the pavement, or a shallow one on a front with no forecourt.
  // (A shallow canopy's underside falls between two of the wall's stripes.)
  const y = D ? SB_LOW + 1 : top - 0.45 - 0.34 * Math.max(0, Math.floor((top - 0.95 - SB_LOW) / 0.34)), out = D ? Math.min(D + b.n0 + 0.5, D + 0.85) : 0.8, cw = Math.min(L - 0.3, Math.max(10, L * (0.5 + M(4) * 0.15))), m = Math.max(cw / 2 + 0.12, Math.min(L - cw / 2 - 0.12, K.t + (right ? 1 : -1) * cw * 0.18)), a = m - cw / 2, z = m + cw / 2, line = K.line;
  const posts = (ts: number[], y1: (t: number) => number, w = 0.13, pc = hi) => { if (D) for (const t of ts) if (t < K.k0 - w - 0.1 || t > K.k1 + w + 0.1) rdsBox(B, t - w, t + w, SB_G, y1(t), D - 0.5 - w * 2, D - 0.5, pc); };
  const roof = (l: RdsLine, th: number, edge: number, back = -0.02) => rdsRoof(K, B, l, 99, { over: out, back, th, edge, c: hi, lit: line });
  if (k === 0) { roof([[a, y], [z, y]], 0.95, pop); posts([a + 0.5, z - 0.5], () => y); }
  else if (k === 1) { roof([[a, y + 1.5], [m, y], [z, y + 1.5]], 0.75, pop); posts([m < K.t ? Math.min(m, K.k0 - 0.5) : Math.max(m, K.k1 + 0.5)], (t) => y + Math.abs(t - m) / (cw / 2) * 1.5, 0.24, two); }
  else if (k === 2) { const O = rdsAt(K, m, D ? D * 0.42 : -0.9, y, 1, 1, B), r = Math.min(cw / 2, 4.2), q = Math.min(1, (D ? D * 0.58 + 0.8 : 1.6) / r); rdsTurn(O, [0, 0, 0], "y", [[0, 0], [r * 0.4, 0], [r, 0.2], [r, 0.85], [r * 0.45, 1.3], [0, 1.4]], [shade(hi, 0.8), shade(hi, 0.8), pop, hi, hi], 14, { squash: q, lit: [2] }); posts([m - r * 0.55, m + r * 0.55], () => y + 0.05, 0.16); if (D) rdsBox(B, m - 0.5, m + 0.5, y + 0.9, y + 3.2, -0.6, 0.2, pop); }
  else if (k === 3) { roof(rdsFolds(a, z, y, 1.35, sbRound(cw / 3, 3, 4)), 0.6, pop); posts([a + 0.3, z - 0.3], () => y + 0.1); }
  else if (k === 4) { roof(rdsCurve(a, z, y, 2.1, (u) => (right ? u : 1 - u) ** 1.8), 0.75, pop); posts([right ? a + 0.5 : z - 0.5, right ? z - 1.2 : a + 1.2], (t) => y + 2.1 * ((right ? t - a : z - t) / cw) ** 1.8, 0.16); }
  else if (k === 5) { roof(rdsArcLine(a, z, y, Math.min(2.4, cw * 0.22), 8), 0.75, pop); posts([a + 0.25, z - 0.25], () => y + 0.3, 0.2); }
  else if (k === 6) { const p = cw / 3; for (let i = 0; i < 3; i++) { const O = rdsAt(K, a + p * (i + 0.5), D ? D * 0.5 : -0.8, y - 0.2, 1, 1, B), r = p * 0.49; rdsTurn(O, [0, 0, 0], "y", [[0.18, 0.1], [r, 0.7], [r, 1.35], [0, 1.5]], [hi, i % 2 ? two : pop, hi], 10, { squash: Math.min(1, (out * 0.5 + 0.2) / r), lit: [1] }); } posts([0, 1, 2].map((i) => a + p * (i + 0.5)), () => y, 0.16); }   // three mushrooms
  else if (k === 7) { roof([[a, y], [z, y]], 0.8, hi); posts([a + 0.4, z - 0.4], () => y, 0.12, pop); }
  else { roof([[a, y + 1.3], [right ? a + cw * 0.3 : z - cw * 0.3, y], [z, y + 1.3]].map(([t, h], i) => [t, i === (right ? 0 : 2) ? y + 0.55 : h] as [number, number]), 0.8, pop); posts([a + cw * 0.3, z - cw * 0.3], () => y + 0.1, 0.16); }
  const tw = 1.5, te = rdsEnd(K, tw), O = rdsAt(K, te, -1.1, top, 1, 1, B);
  if (k === 0 || k === 5) { rdsBox(B, te - 0.75, te + 0.75, y1 + 0.2, top + 3.2, -1.6, 0.12, pop); for (let i = 0; i < 3; i++) sbQ(B, te - 0.75, te + 0.75, 0.134, top + 0.6 + i * 0.8, top + 0.9 + i * 0.8, hi); rdsBar(B, te - 0.85, te + 0.85, top + 3.2, top + 3.42, 0.3, line, -1.7, line); }
  else if (k === 7) { const r = old ? 1.15 : 1.35, W = rdsAt(K, te + (right ? -0.6 : 0.6), -1.7, top, 1, 1, B); for (const [x, q] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) rdsBrick(W, x - 0.08, x + 0.08, q - 0.08, q + 0.08, 0, 1.7, hi); rdsTurn(W, [0, 0, 1.7], "y", [[0, 0], [r, 0], [r, 1.6], [r + 0.12, 1.6], [0, 2.7]], [hi, c, hi, pop], 10); rdsTurn(W, [0, 0, 1.7], "y", [[r + 0.02, 0.6], [r + 0.02, 1]], line, 10, { lit: [0] }); }   // a water tank
  else if (k === 4 || k === 8) { rdcFin(B, te, -1.8, 0.16, 0.5, y1 + 0.2, top + 3.4, pop, 0.3); rdsTurn(O, [0, 0.6, 3.6], "z", [[0, -0.2], [0.8, -0.2], [0.8, 0.2], [0, 0.2]], [hi, line, hi], 10, { lit: [1] }); }
  if (D) for (const t of [m - cw * 0.3, m + cw * 0.3, m - cw * 0.08]) if ((t < K.k0 - 0.5 || t > K.k1 + 0.5) && Math.abs(t - m) > 0.01 && t > 0.5 && t < L - 0.5) rdsPump(K, B, t, D - 1.05, two);
};

// ---- after the war ----------------------------------------------------------------------------------------------------------
// Army huts as shops: end-on behind a painted front, or side-on behind a long window.
const rdsHutshops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, d, R, F, hi, pop, two } = K, k = Mi(1, 9), metal = rdsLum(b.wall) > 120 ? b.wall : RDS_SILVER, y1 = SB_G + 4.1, along = k > 5, n = along ? 1 : sbRound(L / (7.6 + M(2) * 2.4), 1, 3), ds = 1.25, c = [hi, pop, two, RDS_CREAM][Mi(3, 4)], fr: SbRect = { ...R, n1: R.n0 + ds }, P: number[] = [0];
  // (Huts of unlike width stand side by side, and no joint between them falls on the door.)
  for (let i = 1; i < n; i++) { let t = L * (i + (M(10 + i) - 0.5) * 0.3) / n; if (t > K.k0 - 0.4 && t < K.k1 + 0.4) t = t < K.t ? K.k0 - 0.45 : K.k1 + 0.45; P.push(t); } P.push(L);
  if (along) {
    const h = Math.min(4.6, d * 0.33) + (b.floors > 1 ? 0.8 : 0), sh = SB_G + 3.5; for (const { G } of rdsShop({ ...K, fr: K.fr }, sh + 0.7, c, { y1: sh + 0.7, head: 2.9, pitch: 3, pier: 0.3, fill: "glass", pc: k === 7 ? pop : c, sill: 0.5 }, { ...R, n1: R.n0 + 2.2 })) { if (k !== 8) rdsBar(G, 0, G.L, sh + 0.7, sh + 0.95, 0.5, K.line, -0.3, K.line); if (k === 7) for (let i = 0; i < 3; i++) sbQ(G, 0.015, G.L - 0.015, 0.014, sh - 0.35 + i * 0.32, sh - 0.2 + i * 0.32, i % 2 ? two : pop); }
    const H: SbRect = { ...R, n0: R.n0 + 2.2, n1: R.n1 - 0.12 }, y0 = SB_G + 2.4, D = H.n1 - H.n0; rdsShell(K, H, y0, metal, 0, { skins: [], lid: false }); rdcHut(b, s, { ...H, a0: H.a0 + 0.004, a1: H.a1 - 0.004 }, y0, h, metal, two, true, 8);
    for (const q of K.fr) if (q) { const G = sbFace(b, s, H, q); rdsEye(G, D / 2, y0 + h * 0.45, 0.7, 0.02, hi, 10); rdsRow(K, G, D * 0.2, D * 0.8, SB_G + 0.9, 1.3, 1.6, 3, hi); }
    const O = rdsAt(K, L / 2, -2.2 - D / 2, y0 + h * 0.93); if (k === 8) { const w = Math.min(L * 0.5, 7), t = Math.max(w / 2 + 0.1, Math.min(L - w / 2 - 0.1, K.t)); rdsHead(F, [[t - w / 2, sh + 0.7], ...rdsArcLine(t - w / 2, t + w / 2, sh + 0.75, w * 0.36, 8), [t + w / 2, sh + 0.7]], sh + 0.7, two, hi, 0.02, 0.4, true); rdsEye(F, t, sh + 0.75 + w * 0.16, w * 0.1, 0.02, hi, 10); }
    else for (let i = 0; i < 3; i++) rdsTurn(O, [L * (i - 1) * 0.28, 0, 0], "y", [[0.5, 0], [0.5, 0.7], [0.75, 0.7], [0, 1.15]], [RDS_SILVER, RDS_SILVER, i === 1 ? pop : RDS_SILVER], 8);
    return;
  }
  const paint = [c, k % 2 ? pop : two, hi, k % 2 ? two : pop];
  rdsShop(K, y1, c, { y1, pitch: 3, pier: 0.35, fill: k % 3 ? "glass" : "shop", sill: 0.45 }, fr);
  for (let i = 0; i < n; i++) {
    const t0 = P[i] + 0.015, t1 = P[i + 1] - 0.015, w = t1 - t0, m = (t0 + t1) / 2, H: SbRect = { a0: R.a0 + t0 + 0.07, a1: R.a0 + t1 - 0.07, n0: R.n0 + ds, n1: R.n1 - (i % 2 ? 1.5 : 0.12) }, y0 = SB_G + 2.3 + (i % 2 ? 0 : 0.35), h = Math.min(w * 0.46, 4.6) + (b.floors > 1 ? 0.5 : 0) + (M(20 + i) - 0.5) * 0.7, col = paint[(i + k) % 4], cope = rdsFar(col, hi) > 100 ? hi : pop, u = (k + i) % 5, top = y0 + h + 0.25;
    rdsShell(K, H, y0, metal, 0, { skins: [], lid: false }); rdcHut(b, s, H, y0, h, metal, shade(metal, 0.8), false, n > 1 ? 6 : 8);
    // (Its front hides the hut's round end: the same curve, or steps, a peak, a flat board or a flared one.)
    const g = Math.max(0.7, top - y1), pts: RdsLine = u === 0 || u === 3 ? [[t0, y1], ...Array.from({ length: 9 }, (_, j): [number, number] => { const a = Math.PI * j / 8, v = m - Math.cos(a) * w / 2, r = Math.sqrt(Math.max(0, 1 - ((v - m) / (w / 2)) ** 2)); return [v, Math.max(y1 + 0.02, y0 + r * h + 0.25)]; }), [t1, y1]] : u === 1 ? [[t0, y1 + g * 0.42], [t0 + w * 0.16, y1 + g * 0.42], [t0 + w * 0.16, y1 + g * 0.76], [t0 + w * 0.32, y1 + g * 0.76], [t0 + w * 0.32, y1 + g * 1.05], [t1 - w * 0.32, y1 + g * 1.05], [t1 - w * 0.32, y1 + g * 0.76], [t1 - w * 0.16, y1 + g * 0.76], [t1 - w * 0.16, y1 + g * 0.42], [t1, y1 + g * 0.42]] : u === 2 ? [[t0, y1 + g * 0.5], [m, y1 + g * 1.25], [t1, y1 + g * 0.5]] : [[t0, y1 + g * 1.05], [t1, y1 + g * 1.05]];
    rdsHead(F, pts, y1, col, cope, 0, 0.3, true); const r = Math.min(g * 0.3, 0.8), ye = y1 + g * 0.42; if (u === 0 || u === 4) rdsEye(F, m, ye, r, 0, cope, 10);
    else if (u === 3) rdsFan(F, m, y1 + 0.2, g * 0.72, 9, 0, 0.5, cope, col === two ? pop : two, 0.02); else if (u === 1) for (let j = 0; j < 3; j++) sbQ(F, t0 + w * 0.34, t1 - w * 0.34, 0.014, y1 + g * (0.2 + j * 0.26), y1 + g * (0.33 + j * 0.26), j % 2 ? cope : two === col ? pop : two); else rdsPoly(F, [[m - w * 0.16, y1 + g * 0.35], [m, y1 + g * 0.05], [m + w * 0.16, y1 + g * 0.35], [m, y1 + g * 0.95]], 0.014, cope);
  }
  for (const q of K.fr) if (q) { const Q: SbRect = { ...R, a0: R.a0 + 0.085, a1: R.a1 - 0.085, n0: R.n0 + ds }, G = sbFace(b, s, Q, q); rdsRow(K, G, 0.6, G.L - 2, SB_G + 0.7, 1.35, 1.5, 2.4, hi, SB_TWO); }
};

// The rocket years: diners, drive-ins and drug stores under a saucer, a cone, a wedge, an arch or fins, thick and simple.
const rdsRocketstop: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, L, d, F, hi, pop, two } = K, k = K.Mi(1, 9), up = b.floors - 1, y1 = SB_G + 4.1, top = y1 + (up ? 1.6 : 0.25), c = rdsLum(b.wall) > 120 ? b.wall : lerpColor(b.wall, hi, 0.5), big = Math.min(L, 15), side = K.right ? L - big / 2 : big / 2;
  for (const { G } of rdsShop(K, top, c, { pitch: 2.6 + M(2), pier: 0.16, pc: hi, fill: "glass", sill: k % 3 === 1 ? 0.7 : 0, sc: pop })) { if (up) rdsRibs(G, 0.015, G.L - 0.015, y1 + 0.1, top, 0.014, k % 2 ? two : RDS_SILVER, 0.7); if (k !== 0 && k !== 2 && k !== 7) rdsBar(G, 0, G.L, top, top + 0.42, 0.7, hi, -0.3, null); if (k !== 0 && k !== 2 && k !== 7) rdsGlow(G, top + 0.13, top + 0.3, 0.7, K.line); }
  const O = (t: number, o: number, y: number, f = 1) => rdsAt(K, t, o, y, 1, f), end = K.right ? 1 : -1;
  if (k === 0) {   // a saucer lying on the glass
    const n = L > 19 ? 2 : 1, p = L / n; for (let i = 0; i < n; i++) { const rx = p / 2 - 0.08, rz = Math.min(d / 2 - 0.1, rx), t = p * (i + 0.5), o = -rz + 0.75, h = n > 1 && i ? 0.8 : 1; rdsTurn(O(t, o, top), [0, 0, 0], "y", [[rx * 0.62, 0], [rx, 0.75 * h], [rx, 1.15 * h], [rx * 0.52, 2.1 * h], [rx * 0.4, 2.15 * h], [rx * 0.34, 2.9 * h], [0, 3.3 * h]], [shade(hi, 0.92), pop, hi, hi, 0x8fd0dc, two], n > 1 ? 10 : 14, { squash: rz / rx, lit: [1] }); rdsTurn(O(t, o, top + 3.2 * h), [0, 0, 0], "y", [[0.09, 0], [0.05, 1.7]], RDS_SILVER, 4); rdsBall(O(t, o, top + 3.2 * h), [0, 0, 1.75], 0.22, 0.22, 0.22, pop, 6, 3); }
  } else if (k === 1) {   // a rocket standing at the end
    const h = 8.2, r = 1.05, t = end > 0 ? L - 2 : 2, o = -2.4; rdsTurn(O(t, o, top), [0, 0, 0], "y", [[1.6, 0], [1.1, 0.7]], hi, 10); const Q = O(t, o, top + 0.6); rdsTurn(Q, [0, 0, 0], "y", [[r * 0.5, 0], [r * 0.7, 0.5], [r, 2], [r, 4.4], [r * 0.99, 4.75], [r * 0.6, h - 1.4], [0, h]], [0x3a4048, RDS_SILVER, RDS_SILVER, pop, hi, pop], 10, { lit: [3] }); rdsPort(Q, 0, 3.5, 0.34, r * 0.97, pop);
    for (const w of [0, 1.5708, 3.1416]) { const u = Math.cos(w), v = Math.sin(w), A = (q: number, y: number): SbP3 => [u * q, v * q, y]; for (const e of [-1, 1]) { const g: SbP3 = [-v * e * 0.09, u * e * 0.09, 0], S = (p: SbP3): SbP3 => [p[0] + g[0], p[1] + g[1], p[2]]; rdsQuad(Q, S(A(r * 0.8, 2.6)), S(A(1.95, 0.9)), S(A(1.95, -0.5)), S(A(r * 0.6, 0.3)), [-v * e, u * e, 0], pop); } rdsQuad(Q, [A(1.95, 0.9)[0] - v * 0.09, A(1.95, 0.9)[1] + u * 0.09, 0.9], [A(1.95, 0.9)[0] + v * 0.09, A(1.95, 0.9)[1] - u * 0.09, 0.9], [A(1.95, 0)[0] + v * 0.09, A(1.95, 0)[1] - u * 0.09, -0.5], [A(1.95, 0)[0] - v * 0.09, A(1.95, 0)[1] + u * 0.09, -0.5], [u, v, 0], hi); }
  } else if (k === 2) {   // a leaning wedge, its deep end over the pavement
    const h = Math.min(4.2, 1.6 + L * 0.14), a = 0.02, z = L - 0.02, l: RdsLine = [[a, top + (end < 0 ? h : 0.05)], [z, top + (end < 0 ? 0.05 : h)]]; rdsRoof(K, F, l, top, { over: 0.84, th: 0.85, edge: pop, c: hi, fill: 0x2f5a6a, set: 0.1 }); const n = sbRound(L / 3, 2, 8); rdsFine(s, () => { for (let i = 1; i < n; i++) { const t = L * i / n, y = l[0][1] + (l[1][1] - l[0][1]) * i / n; sbQ(F, t - 0.09, t + 0.09, -0.08, top, y, hi); } }); if (L > 12) rdsBox(F, end > 0 ? L - 1.9 : 0.6, end > 0 ? L - 0.6 : 1.9, top, top + h + 2.4, -d * 0.5, -d * 0.5 + 1.2, two);
  } else if (k === 3) {   // a great arch with glass in it
    const w = Math.min(L - 0.1, 17), t = Math.max(w / 2 + 0.05, Math.min(L - w / 2 - 0.05, side)), l = rdsCurve(t - w / 2, t + w / 2, top + 0.45, Math.min(5.2, w * 0.4), (u) => 1 - (2 * u - 1) ** 2, 10); rdsRoof(K, F, l, top + 0.42, { over: 0.82, back: -Math.min(d * 0.6, 7), th: 0.62, edge: pop, c: hi, fill: 0x2f5a6a, set: 0.25 }); rdsFine(s, () => { for (let i = 1; i < 10; i += 1) sbQ(F, l[i][0] - 0.05, l[i][0] + 0.05, -0.23, top + 0.42, l[i][1], hi); sbQ(F, l[2][0], l[8][0], -0.22, top + 1.9, top + 2.02, hi); });
  } else if (k === 4) {   // a tall striped cone
    const r = Math.min(4.3, L / 2 - 0.15, d / 2 - 0.3), t = end > 0 ? L - r - 0.1 : r + 0.1, h = 5.6 + M(3), Q = O(t, -r + 0.45, top + 0.42); rdsTurn(Q, [0, 0, 0], "y", [[r * 0.84, 0], [r * 0.84, 0.9], [r, 0.9], [r * 0.985, 1.15], [r * 0.74, 1.15 + h * 0.25], [r * 0.5, 1.15 + h * 0.5], [r * 0.25, 1.15 + h * 0.75], [0, 1.15 + h]], [0x3f7484, hi, K.line, pop, hi, pop, hi], 14, { lit: [2] }); rdsBall(Q, [0, 0, 1.3 + h], 0.4, 0.4, 0.4, two, 8, 4);
  } else if (k === 5) {   // three fins sweeping up and out
    const n = 3, g = Math.min(2.2, L * 0.16); for (let i = 0; i < n; i++) { const t = (end > 0 ? L - 0.6 - g * (n - 1 - i) : 0.6 + g * i), h = 6.4 * [0.72, 0.86, 1][end > 0 ? i : 2 - i], q = i % 2 ? hi : pop; for (const e of [-1, 1]) sbSlope(F, [t + e * 0.2, 0.25, y1 + 0.15], [t + e * 0.2, 0.84, top + h], [t + e * 0.2, -0.9, top + h], [t + e * 0.2, -3.4, top], [e, 0, 0], shade(q, e < 0 ? 0.92 : 1)); sbSlope(F, [t - 0.2, 0.25, y1 + 0.15], [t + 0.2, 0.25, y1 + 0.15], [t + 0.2, 0.84, top + h], [t - 0.2, 0.84, top + h], [0, 1, 0], q); rdsLit(s, RDS_SHINE, () => sbSlope(F, [t - 0.09, 0.265, y1 + 0.2], [t + 0.09, 0.265, y1 + 0.2], [t + 0.09, 0.855, top + h], [t - 0.09, 0.855, top + h], [0, 1, 0], K.line)); sbFlat(F, t - 0.2, t + 0.2, -0.9, 0.84, top + h, q); sbSlope(F, [t - 0.2, -3.4, top], [t + 0.2, -3.4, top], [t + 0.2, -0.9, top + h], [t - 0.2, -0.9, top + h], [0, -1, 0.4], shade(q, 0.85)); }
  } else if (k === 6) {   // a glass drum two storeys tall under a wide lid
    const r = Math.min(3.8, L * 0.32, d * 0.36), t = end > 0 ? L - r * 1.1 - 0.06 : r * 1.1 + 0.06, Q = O(t, -r - 0.05, top + 0.42); rdsTurn(Q, [0, 0, 0], "y", [[r, 0], [r, 2.9], [r * 1.1, 3], [r * 1.1, 3.5], [r * 0.55, 3.85], [0, 3.95]], (q, i) => (q === 0 ? (i % 2 ? 0x8fc4d0 : 0x6aa6b6) : q === 2 ? pop : hi), 14, { lit: [2] }); rdsLit(s, RDS_LAMP, () => rdsTurn(Q, [0, 0, 0], "y", [[r + 0.02, 0.3], [r + 0.02, 0.62]], RDS_WARM, 14)); rdsTurn(Q, [0, 0, 3.9], "y", [[0.35, 0], [0.08, 3.4]], hi, 6); for (const [y, q] of [[1.1, 1], [1.8, 0.75], [2.5, 0.5]]) rdsTurn(Q, [0, 0, 3.9 + y], "y", [[0.1, -0.1], [q, 0], [0.1, 0.1]], [two, pop], 8);
  } else if (k === 7) {   // a boomerang, high at both ends, one arm longer
    const at = K.right ? 0.34 : 0.66, l = rdsCurve(0.02, L - 0.02, top + 0.06, Math.min(3.4, 1.4 + L * 0.1), (u) => (Math.abs(u - at) / Math.max(at, 1 - at)) ** 1.35, 8); rdsRoof(K, F, l, top, { over: 0.84, th: 0.7, edge: pop, c: hi, fill: 0x2f5a6a, set: 0.2 }); const t = L * at; rdsBox(F, t - 0.7, t + 0.7, top + 0.8, top + 4.2, -3.4, -1.4, two); rdsBar(F, t - 0.8, t + 0.8, top + 4.2, top + 4.42, -1.3, K.line, -3.5, K.line);
  } else {   // a pylon with a satellite on it, all spikes
    const t = end > 0 ? L - 1.95 : 1.95, h = 4.6; for (const [x, q, g] of [[0, pop, 1], [end * -0.95, two, 0.72]] as const) rdsBox(F, t + x - 0.42, t + x + 0.42, y1 + 0.2, top + h * g, x ? -1.7 : -1.95, x ? -0.1 : 0.1, q); const Q = O(t, -0.95, top + h + 1.5); rdsBall(Q, [0, 0, 0], 0.72, 0.72, 0.72, hi, 8, 4); rdsLit(s, RDS_SHINE, () => { for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 6, q = Math.sqrt(1 - y * y), v: SbP3 = [Math.cos(a) * q, Math.sin(a) * q, y], l = i % 2 ? 1.5 : 1.85, w: SbP3 = Math.abs(y) > 0.8 ? [0.09, 0, 0] : [-v[1] * 0.1, v[0] * 0.1, 0], e: SbP3 = [v[0] * l, v[1] * l, v[2] * l], z: SbP3 = [v[0] * 0.6, v[1] * 0.6, v[2] * 0.6]; for (const g of [1, -1]) rdsTri(Q, [z[0] + w[0], z[1] + w[1], z[2]], [z[0] - w[0], z[1] - w[1], z[2]], e, [0, g, 0.01 * g], i % 2 ? K.line : two); } }); rdsTurn(Q, [0, 0, -1.5], "y", [[0.2, 0], [0.14, 1]], RDS_SILVER, 4);
  }
};
// The commonest shop: a quiet glass front under a brow of enamel panels in one plain pattern.
const rdsEnamelshops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, F, hi, pop, two } = K, k = Mi(1, 12), up = b.floors - 1, y1 = SB_G + 4.15, u1 = y1 + up * 3.1, c = b.wall, ph = Math.min(3.2, 1.7 + M(2) * 1.1 + L * 0.02), top = u1 + 0.35, out = k === 6 ? 0.1 : 0.4 + M(3) * 0.35, quiet = rdsLum(c) > 150 ? c : hi, A = rdsFar(pop, quiet) > 110 ? pop : two, B = A === pop ? two : pop;
  const fill: RdsFill = (["glass", "shop", "glass"] as const)[Mi(4, 3)], pier = [0.14, 0.5, 0.3][Mi(5, 3)], pc = [RDS_SILVER, c, A][Mi(6, 3)];
  const fin = M(9) < 0.45 && L > 9 && k !== 6;
  for (const { G } of rdsShop(K, top, c, { pitch: 2.7 + M(7) * 1.6, pier, pc, fill, sill: Mi(8, 2) ? 0.55 : 0 })) {
    // (The upper windows keep clear of the blade sign at the end of the front.)
    const x0 = fin && !G.which && !K.right ? 0.5 : 0, x1 = G.L - (fin && !G.which && K.right ? 0.5 : 0);
    if (up) { if (k % 2) { rdsGlass(G, x0 + 0.4, x1 - 0.4, y1 + 0.7, y1 + 2.4, 0.02, K.cell, 1.7); rdsBar(G, x0 + 0.25, x1 - 0.25, y1 + 2.4, y1 + 2.56, 0.3, hi); } else rdsRow(K, G, x0 + 0.3, x1 - 0.3, y1 + 0.75, 1.6, 1.9, 3.2, hi); }
    if (k === 6) continue;
    // (The brow, a box standing out from the wall, and its panels.)
    const y0 = top - 0.02, y2 = y0 + ph, l = G.L, e = rdsBar(G, 0, l, y0, y2, out, quiet, -0.9); rdsBar(G, 0, l, y0 - 0.12, y0, out + 0.05, K.line, -0.2, K.line); const o = e + 0.014, N = (w: number, lo: number, hi2 = 12) => sbRound(l / w, lo, hi2), a = 0.03, w = l - 0.06;
    if (k === 0) { const n = N(ph / 2, 3, 16), m = 2; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) sbQ(G, a + w * i / n, a + w * (i + 1) / n, o, y0 + ph * j / m, y0 + ph * (j + 1) / m, A); }
    else if (k === 1) { const n = N(2.2, 2, 9), p = w / n, g = Math.min(ph * 0.34, p * 0.5), x = p * 0.42; for (let i = 0; i < n; i++) { const t = a + p * i + p * 0.08, q = i % 3 === 2 ? B : A; rdsPoly(G, [[t, y0], [t + g, y0], [t + g + x, y0 + ph / 2], [t + x, y0 + ph / 2]], o, q); rdsPoly(G, [[t + x, y0 + ph / 2], [t + g + x, y0 + ph / 2], [t + g, y2], [t, y2]], o, q); } }
    else if (k === 2) { const n = N(1.1, 5, 20), p = w / n; for (let i = 0; i < n; i++) if (i % 2 === 0) sbQ(G, a + p * i, a + p * (i + 1), o, y0, y2, i % 4 ? B : A); }
    else if (k === 3) { const n = N(1.1, 6, 18), f = (t: number) => y0 + ph * (0.45 + 0.3 * Math.sin(t / l * Math.PI * 2 * Math.max(1, Math.round(l / 6.5)))); for (let i = 0; i < n; i++) { const p = a + w * i / n, q = a + w * (i + 1) / n; rdsPoly(G, [[p, y0], [q, y0], [q, f(q)], [p, f(p)]], o, A); rdsPoly(G, [[p, f(p) + ph * 0.07], [q, f(q) + ph * 0.07], [q, f(q) + ph * 0.18], [p, f(p) + ph * 0.18]], o, B); } }
    else if (k === 4) { const n = N(ph * 1.02, 2, 9), p = w / n; for (let i = 0; i < n; i++) rdsPoly(G, rdcDisc(a + p * (i + 0.5), y0 + ph / 2, Math.min(p, ph) * 0.4, 12), o, i % 3 === 1 ? B : A); }
    else if (k === 5) { const n = N(1.5, 4, 12), p = w / n; for (let i = 0; i < n; i++) { const u = (K.right !== (G.which > 0) ? i : n - 1 - i) / (n - 1); sbQ(G, a + p * i + 0.03, a + p * (i + 1) - 0.03, o, y0, y0 + ph * (0.14 + 0.86 * u), lerpColor(A, B, u > 0.66 ? 1 : 0)); } }
    else if (k === 7) { const n = N(1.4, 4, 14), p = w / n; for (let i = 0; i < n; i++) sbQ(G, a + p * i + 0.03, a + p * (i + 1) - 0.03, o, y0 + 0.06, y2 - 0.06, lerpColor(A, hi, i / (n - 1) * 0.9)); }
    else if (k === 8) { rdsRibs(G, a, a + w, y0, y2, o, A, 0.55); const g = Math.min(2.4, l * 0.2); rdsBar(G, K.right ? l - g - 0.4 : 0.4, K.right ? l - 0.4 : g + 0.4, y0 + 0.2, y2 + 0.5, e + 0.12, hi, e - 0.3); sbWall(G, K.right ? l - g - 0.4 : 0.4, e - 0.3, K.right ? l - 0.4 : g + 0.4, e - 0.3, 0, -1, y2, y2 + 0.5, shade(hi, 0.9)); }
    else if (k === 9) { const n = N(ph * 1.15, 2, 9), p = w / n; for (let i = 0; i < n; i++) { const t = a + p * (i + 0.5); rdsPoly(G, [[t - p / 2, y0 + ph / 2], [t, y0], [t + p / 2, y0 + ph / 2], [t, y2]], o, i % 2 ? B : A); rdsFine(s, () => rdsPoly(G, [[t - p / 5, y0 + ph / 2], [t, y0 + ph * 0.3], [t + p / 5, y0 + ph / 2], [t, y0 + ph * 0.7]], o + 0.013, quiet)); } }
    else if (k === 10) { const r = ph * 0.94, n = N(ph * 2.1, 1, 6), p = w / n; for (let i = 0; i < n; i++) for (const [x0, x1, q] of [[0.78, 1, A], [0.46, 0.66, B], [0, 0.32, A]] as const) rdsArc(G, a + p * (i + 0.5), y0, r * x0, r * x1, 0, 0.5, 7, o, q, [[a + p * i, a + p * (i + 1), y0, y2]]); }
    else { const n = N(1.9, 3, 10), p = w / n; for (let i = 0; i < n; i++) rdsPoly(G, i % 2 ? [[a + p * i, y0], [a + p * (i + 1), y0], [a + p * (i + 1), y2]] : [[a + p * i, y0], [a + p * (i + 1), y0], [a + p * i, y2]], o, i % 4 < 2 ? A : B); }
  }
  if (k === 6) {   // a tilted brow, its panels in two tones, deep at one end
    const h0 = 0.7, h1 = ph + 1, r = K.right, y = (t: number) => top + (r ? h0 + (h1 - h0) * t / L : h1 + (h0 - h1) * t / L), o = rdsOut(F, top, 0.8), n = sbRound(L / 1.7, 3, 12);
    for (let i = 0; i < n; i++) { const p = 0.02 + (L - 0.04) * i / n, q = 0.02 + (L - 0.04) * (i + 1) / n; sbSlope(F, [p, o, top], [q, o, top], [q, o, y(q)], [p, o, y(p)], [0, 1, 0], i % 2 ? A : shade(A, 1.18)); } sbSlope(F, [0.02, -1.4, y(0.02)], [L - 0.02, -1.4, y(L)], [L - 0.02, o, y(L)], [0.02, o, y(0.02)], [0, 0, 1], hi); sbSlope(F, [0.02, -1.4, top], [L - 0.02, -1.4, top], [L - 0.02, -1.4, y(L)], [0.02, -1.4, y(0.02)], [0, -1, 0], shade(A, 0.8)); for (const [t, e] of [[0.02, -1], [L - 0.02, 1]]) sbWall(F, t, -1.4, t, o, e, 0, top, y(t), shade(A, 0.92)); sbFlat(F, 0.02, L - 0.02, 0, o, top, shade(hi, 0.8), -1); rdsLit(s, RDS_SHINE, () => sbQ(F, 0.02, L - 0.02, o + 0.014, top + 0.06, top + 0.24, K.line)); for (const G of rdsFaces(K)) if (G.which) rdsBar(G, 0, G.L, top + 0.02, top + 0.7, 0.12, A, -0.3);
  }
  if (fin) { const t = rdsEnd(K, 0.6), h = top + ph + 1.4 + M(10) * 1.6; rdcFin(F, t, -1.6, 0.84, 0.62, y1 + 0.3, h, B, 0.36); rdsLit(s, RDS_SHINE, () => sbSlope(F, [t - 0.08, 0.855, y1 + 0.4], [t + 0.08, 0.855, y1 + 0.4], [t + 0.08, 0.635, h], [t - 0.08, 0.635, h], [0, 1, 0], K.line)); }
};
// A bowling hall, a rink, a cinema or a lodge: one great roof, and one tall shape at the door.
const rdsBowlhall: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { Mi, L, F, hi, pop, two } = K, k = Mi(1, 8), y1 = SB_G + 4.1, tall = b.floors > 1 ? 1.5 : 0, wall = y1 + 0.7 + tall, c = rdsLum(b.wall) > 120 ? b.wall : lerpColor(b.wall, hi, 0.5), a = 0.02, z = L - 0.02, m = L / 2, near = Math.min(5, L * 0.18), pane = 0x2f5a6a;
  for (const { G } of rdsShop(K, wall, c, { pitch: 4.4, pier: 0.7, pc: c, most: 6, rec: 0.35, bay: 1.1, doors: pop, fill: (i, n) => (G0(i, n) ? i % 2 ? "block" : "glass" : b.shop ? "shop" : "block") })) { if (G.which) rdsBar(G, 0, G.L, wall, wall + 0.3, 0.2, hi, -0.3); }
  function G0(i: number, n: number) { return n < 2 || Math.abs((i + 0.5) / n - 0.5) < 0.5 - (b.shop ? 0 : 0.18); }
  let roof: RdsLine = [];
  const R = (l: RdsLine, o: Parameters<typeof rdsRoof>[4] = {}) => rdsRoof(K, F, (roof = l), wall, { over: 0.84, th: 0.6, edge: hi, c: RDS_SILVER, fill: k % 2 ? two : lerpColor(c, pop, 0.25), ...o }), h = Math.min(6.2, 2 + L * 0.13);
  let peak = wall + h; const side = K.right ? 1 : 0;
  if (k === 0) R(rdsArcLine(a, z, wall, h, 10)); else if (k === 1) { const n = sbRound(L / 5, 3, 7); R(rdsFolds(a, z, wall, 2.3, n), { fill: pane }); peak = wall + 2.4; }
  else if (k === 2) R(rdsCurve(a, z, wall, h, (u) => (side ? 1 - u : u) ** 2, 8), { edge: pop }); else if (k === 3) R(rdsCurve(a, z, wall, h * 0.9, (u) => (2 * u - 1) ** 2, 10), { fill: pane });
  else if (k === 4) { const n = sbRound(L / 7.5, 2, 5), l = Array.from({ length: n }, (_, i) => rdsArcLine(a + (z - a) * i / n, a + (z - a) * (i + 1) / n, wall, Math.min(2.4, L / n * 0.34), n > 3 ? 4 : 6).slice(i ? 1 : 0)).flat(); R(l, { th: 0.42 }); peak = wall + 2.4; }
  else if (k === 5) R(rdsCurve(a, z, wall, h, (u) => 1 - Math.abs(2 * u - 1) ** 0.8, 8), { edge: pop }); else if (k === 6) { const n = Math.max(1, Math.round(L / 13)); R(rdsCurve(a, z, wall + 0.3, h * 0.45, (u) => 0.5 + 0.5 * Math.sin(u * n * 2 * Math.PI + 0.6), n * 6)); peak = wall + h * 0.45; }
  else { R([[a, wall + h * 0.55], [m - L * 0.18, wall], [m, wall + h], [m + L * 0.18, wall], [z, wall + h * 0.55]], { fill: pane, edge: pop }); }
  // (The sign of the house at the door: stacked discs, a bowling ball on a post, a tall pin, a star, or a fan of fins. It stands beside the way in, on the longer side.)
  const t = Math.max(2, Math.min(L - 2, K.t + (side ? 1 : -1) * near)), u = Mi(4, 5), y = Math.max(wall + 3.6, Math.min(peak + 2.4, wall + 8)), post = (w: number, q: number, top: number) => { rdsBox(F, t - w, t + w, y1 + 0.3, top, -0.55, 0.62, q, true); sbFlat(F, t - w, t + w, 0, 0.62, y1 + 0.3, shade(q, 0.7), -1); rdsLit(s, RDS_SHINE, () => sbQ(F, t - 0.07, t + 0.07, 0.634, y1 + 0.5, top - 0.1, K.line)); };
  const O = rdsAt(K, t, 0.05, y); if (u === 0) { post(0.24, hi, y); for (let i = 0; i < 3; i++) rdsTurn(O, [0, -0.62, -0.1 - i * 0.85], "y", [[0, 0], [1.42, 0.08], [1.42, 0.34], [0, 0.5]].map(([r, v]) => [r * (1 - i * 0.1), v]) as RdsLine, [hi, i % 2 ? two : pop, hi], 10, { lit: [1] }); }
  else if (u === 1) { post(0.4, two, y - 0.9); rdsBall(O, [0, -0.62, 0.1], 1.35, 1.35, 1.35, pop, 10, 4); for (const [x, v] of [[-0.25, 0.7], [0.3, 0.75], [0.1, 0.25]]) { const [e, , w] = rdsP(O, [x, 0, v]); rdsPoly(F, rdcDisc(e, w, 0.16, 6), rdsP(O, [0, -0.62 + Math.sqrt(1.82 - x * x - (v - 0.1) ** 2) * 0.985, 0])[1] + 0.02, 0x20242a); } }
  else if (u === 2) {   // (The pin and its ball stand clear of the roof they are on, on a plinth where it dips under them.)
    const k9 = Math.max(1.9, (y - wall) / 2.5), f = side ? 1 : -1, u0 = Math.max(0.1, t - (f > 0 ? 0.55 : 1.35) * k9), u1 = Math.min(L - 0.1, t + (f > 0 ? 1.35 : 0.55) * k9), at = (v: number) => { const i = Math.max(1, roof.findIndex(([p]) => p >= v)), [p, h0] = roof[i - 1], [q, h1] = roof[i]; return h0 + (h1 - h0) * (v - p) / (q - p); };
    const hs = [at(u0), at(u1), ...roof.filter(([p]) => p > u0 && p < u1).map(([, v]) => v)], yb = Math.max(...hs) + 0.62; if (yb - Math.min(...hs) > 1.1) rdsBox(F, u0, u1, wall + 0.1, yb, -0.95 - 0.45 * k9, -0.12, hi);
    RDS_GIANTS.bowlingpin.draw({ ...rdsAt(K, t, -0.95, yb, k9), f }, false);
  }
  else if (u === 3) { post(0.26, hi, y + 0.15); const p = rdsP(O, [0, 0, 0.6]); rdcCut(F, rdcStar(p[0], p[2], 1.75, 5, 0.45), [p[0], p[2]], 0.66, 0.4, pop, K.line); rdsLit(s, RDS_SHINE, () => rdsPoly5(F, p[0], p[2], 1.05, 0.676, RDS_GOLD)); }
  else for (let i = -1; i < 2; i++) { const e = t + i * 0.7, g = y + (i ? -0.8 : 0.5); rdcFin(F, e, -1.6, 0.4, 0.8, y1 + 0.3, g, i ? two : pop, 0.28); rdsLit(s, RDS_SHINE, () => sbSlope(F, [e - 0.07, 0.42, y1 + 0.5], [e + 0.07, 0.42, y1 + 0.5], [e + 0.07, 0.815, g], [e - 0.07, 0.815, g], [0, 1, 0], K.line)); }
  const cw = 3.4, ct = Math.max(cw / 2 + 0.1, Math.min(L - cw / 2 - 0.1, K.t)); rdsBar(F, ct - cw / 2, ct + cw / 2, SB_LOW + 0.05, SB_LOW + 0.4, 0.84, pop, 0, K.line, true);
};
const rdsPoly5 = (F: SbFace, t: number, y: number, r: number, o: number, c: number) => { const p = rdcStar(t, y, r, 5, 0.45); for (let i = 0; i < p.length; i++) rdsPoly(F, [[t, y], p[i], p[(i + 1) % p.length]], o, c); };

// ---- after the freeway --------------------------------------------------------------------------------------------------------
// Plain block shops whose whole front is painted with one broad figure: stripes that bend, a sun, arcs, an arrow.
const RDS_SUNS = [[0xf2bf3a, 0xee7328, 0xc8402c, 0x7a2c3a], [0xf6d46a, 0xf0a040, 0xdc6a34, 0x9a3f30], [0x8fd0c4, 0x2f9c9c, 0x1f5f7a, 0xf0a040], [0xf7b0a0, 0xe8604c, 0x9c3a5c, 0xf2bf3a]];
const rdsPaintedshops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, hi, right } = K, k = Mi(1, 9), up = b.floors - 1, y1 = SB_G + 4.1, top = y1 + 1.1 + up * 2.6 + M(2) * 0.8, c = rdsLum(b.wall) > 170 ? b.wall : lerpColor(b.wall, 0xfbf0d8, 0.7), S = [...RDS_SUNS[Mi(3, 4)]]; if (Mi(4, 2)) S.reverse(); if (rdsFar(b.accent, S[1]) > 100) S[3] = b.accent;
  const big = L > 15 ? 0.5 : 0.6;
  for (const { G, at } of rdsShop(K, top, c, { y1, head: 2.9, pitch: 3.2, pier: 1, pc: c, rec: 0.25, sill: 0.35, most: 4, fill: (i, n, g) => (n > 2 && (right === (g > 0)) && (right ? i === n - 1 : i === 0) ? "wall" : "glass") })) {
    // (The paint covers the wall over the windows and the piers between them, and stays clear of the entrance.)
    const l = G.L, x0 = 0.03, x1 = l - 0.03, yh = SB_G + 2.9, boxes: RdsBox[] = [[x0, x1, yh, top]], x = G.which ? 0 : G.a - b.a0, keep: [number, number] = G.which ? [9e9, 9e9] : [K.k0 - x - 0.12, K.k1 - x + 0.12]; let q = x0; for (const [p, e] of [...at, [x1, x1] as [number, number]]) { for (const [u, v] of [[q, Math.min(p, keep[0])], [Math.max(q, keep[1]), p]]) if (v - u > 0.12 && v <= p && (u >= q)) { boxes.push([u, v, SB_G, yh]); if (keep[0] > p || keep[1] < q) break; } q = Math.max(q, e); }
    const h = top - SB_G, r = right !== (G.which > 0), X = (u: number) => (r ? u * l : l - u * l), w = Math.min(0.62, h * 0.1), o = 0.013, band = (y0: number, y2: number, col: number, u0 = 0, u1 = 1) => { for (const B of boxes) rdsPoly(G, [[X(u0), y0], [X(u1), y0], [X(u1), y2], [X(u0), y2]], o, col, B); };
    const quarter = (t: number, y: number, r0: number, w0: number, w1: number, n = 6) => S.forEach((col, i) => rdsArc(G, t, y, r0 + i * w, r0 + (i + 1) * w, w0, w1, n, o, col, boxes));
    if (k === 0) { const R = h * 0.46, u = X(big), y = top - R; S.forEach((col, i) => { const y0 = y + R - (i + 1) * w; band(y0, y0 + w, col, 0, big); }); S.forEach((col, i) => rdsArc(G, u, y, R - (i + 1) * w, R - i * w, r ? 0 : 0.25, r ? 0.25 : 0.5, 6, o, col, boxes)); S.forEach((col, i) => { const e = R - (i + 1) * w, d0 = r ? u + e : u - e - w; for (const B of boxes) rdsPoly(G, [[d0, SB_G], [d0 + w, SB_G], [d0 + w, y], [d0, y]], o, col, B); }); }   // along the top, round a bend and down
    else if (k === 1) { const R = Math.min(h * 0.42, l * 0.3), t = X(0.68), y = top - R * 1.05; S.slice(0, 3).forEach((col, i) => rdsArc(G, t, y, i === 2 ? 0 : R * (1 - (i + 1) * 0.24), R * (1 - i * 0.24), 0, 1, 14, o, col, boxes)); for (let i = 0; i < 3; i++) { const y0 = y - R * 0.55 + i * R * 0.38; for (const B of boxes) rdsPoly(G, r ? [[x0, y0], [t - R * 1.05, y0], [t - R * 1.05, y0 + R * 0.2], [x0, y0 + R * 0.2]] : [[t + R * 1.05, y0], [x1, y0], [x1, y0 + R * 0.2], [t + R * 1.05, y0 + R * 0.2]], o, S[i], B); } }   // a sun and its beams
    else if (k === 2) { const n = Math.max(1, Math.round(l / 8)), p = l / n; for (let i = 0; i < n; i++) quarter(p * (i + 0.5), yh + 0.3, Math.max(0.2, Math.min(p / 2, top - yh - 0.4) - 4 * w), 0, 0.5, 6); band(yh + 0.02, yh + 0.3, S[0]); }   // rainbows
    else if (k === 3) S.forEach((col, i) => { const e = w * 1.35, g = h * 0.9; for (const B of boxes) { const t = X(0.16) + (r ? 1 : -1) * i * e, v = (r ? 1 : -1); rdsPoly(G, [[t, SB_G], [t + v * e, SB_G], [t + v * (e + g), SB_G + h * 1.02], [t + v * g, SB_G + h * 1.02]], o, col, B); } });   // a slant of stripes
    else if (k === 4) { const n = Math.max(2, Math.round(l / 5.5)), p = l / n, a = (top - yh) * 0.36; S.slice(0, 3).forEach((col, j) => { for (let i = 0; i < n * 4; i++) { const f = (u: number) => yh + (top - yh) * 0.2 + j * w * 1.1 + a * (0.5 + 0.5 * Math.sin(u / 4 * 2 * Math.PI)), t0 = p * i / 4, t1 = p * (i + 1) / 4; rdsPoly(G, [[t0, f(i)], [t1, f(i + 1)], [t1, f(i + 1) + w * 1.1], [t0, f(i) + w * 1.1]], o, col, boxes[0]); } }); }   // a long wave
    else if (k === 5) { S.forEach((col, i) => { const y0 = yh + 0.35 + i * w; band(y0, y0 + w, col, 0, 0.72); }); const t = X(0.72), y = yh + 0.35 + 2 * w, v = r ? 1 : -1, g = Math.min(4 * w, top - y - 0.05, y - yh); rdsPoly(G, [[t, y - g], [t + v * g * 1.15, y], [t, y + g]], o, S[1], [x0, x1, yh, top]); }   // an arrow
    else if (k === 6) { const n = sbRound(l / 1.7, 4, 14); for (let i = 0; i < n; i++) { const u = i / (n - 1), y0 = yh + (top - yh) * (0.15 + 0.7 * Math.abs(2 * u - 1)); for (const B of boxes) rdsPoly(G, [[l * i / n, SB_G], [l * (i + 1) / n, SB_G], [l * (i + 1) / n, y0], [l * i / n, y0]], o, S[Math.min(3, Math.floor(Math.abs(2 * u - 1) * 4))], B); } }   // steps down to the middle
    else if (k === 7) { quarter(X(0), SB_G + 0.4, Math.max(0.8, h * 0.98 - 4 * w), r ? 0 : 0.25, r ? 0.25 : 0.5, 7); rdsArc(G, X(0), SB_G + 0.4, 0, h * 0.4, r ? 0 : 0.25, r ? 0.25 : 0.5, 5, o, S[0], boxes); }   // rings from a corner
    else { const n = l > 13 ? 3 : 2, R = Math.min((top - yh) * 0.48, l * 0.2, l / n * 0.47); for (let i = 0; i < n; i++) { const t = l * (i + 0.5) / n, y = (yh + top) / 2; rdsArc(G, t, y, 0, R, 0, 1, 12, o, S[i], boxes); rdsArc(G, t, y, 0, R * 0.55, i % 2 ? 0 : 0.25, i % 2 ? 0.5 : 0.75, 6, o + 0.013, S[(i + 2) % 4], boxes); } }   // discs and halves
    rdsBar(G, 0, l, top, top + 0.26, 0.08, hi, -0.28); rdsGlow(G, top + 0.06, top + 0.18, 0.08, K.line);
  }
  DC.roofs.push({ r: frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), top });
};
// A freight box lying along the front (t0 to t1) or end-on, from o0 to o1: ribbed sides, a framed end, and glass where it is `open`.
function rdsCrate(K: RdsKit, F: SbFace, t0: number, t1: number, y0: number, h: number, o0: number, o1: number, c: number, open: 0 | 1 | 2 = 0) {
  const { s } = K, fr = shade(c, 0.82); rdsBox(F, t0, t1, y0, y0 + h, o0, o1, c, true, shade(c, 0.6)); const o = o1 + 0.014;
  if (open) { const e = open === 2 ? 0.16 : (t1 - t0) * 0.14; rdsGlass(F, t0 + e, t1 - e, y0 + 0.2, y0 + h - 0.22, o, K.cell, 1.5); if (open === 1) rdsFine(s, () => { for (const u of [t0 + e * 0.35, t1 - e * 0.65]) sbQ(F, u, u + e * 0.3, o, y0 + 0.2, y0 + h - 0.2, fr); }); }
  else rdsFine(s, () => { const n = sbRound((t1 - t0) / 0.55, 3, 16), p = (t1 - t0 - 0.3) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + 0.15 + p * (i + 0.28), t0 + 0.15 + p * (i + 0.7), o, y0 + 0.2, y0 + h - 0.2, shade(c, 0.86)); });
  rdsFine(s, () => { for (const [u, v, a, z] of [[t0, t1, y0, y0 + 0.14], [t0, t1, y0 + h - 0.14, y0 + h]]) sbQ(F, u, v, o + 0.012, a, z, fr); for (const u of [t0, t1 - 0.12]) sbQ(F, u, u + 0.12, o + 0.012, y0 + 0.14, y0 + h - 0.14, fr); const l = Math.min(8, Math.round((o1 - o0) / 0.8)), g = (o1 - o0) / l; for (const [t, d] of [[t0 - 0.014, -1], [t1 + 0.014, 1]]) for (let i = 0; i < l; i++) sbWall(F, t, o0 + g * (i + 0.3), t, o0 + g * (i + 0.65), d, 0, y0 + 0.2, y0 + h - 0.2, shade(c, 0.8)); });
}
// Freight boxes, sails and sun panels over a glass front.
const rdsBoxshops: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, d, F, hi, pop, two, right } = K, k = Mi(1, 9), up = b.floors - 1, H = 2.85, y1 = SB_G + 4.1, dark = 0x39434a, c = rdsLum(b.wall) > 90 ? b.wall : lerpColor(b.wall, hi, 0.4), cs = [pop, c, two, hi], third = (pop === RDS_POPS[3] || two === RDS_POPS[3]) ? 0x2c5fbe : RDS_POPS[3], X = (u: number) => (right ? u : L - u), y = y1 + 0.3;
  for (const { G } of rdsShop(K, y1 + 0.25, k % 2 ? dark : c, { pitch: 2.9 + M(2), pier: 0.16, pc: k % 2 ? pop : dark, fill: "glass", rec: 0.35 })) rdsBar(G, 0, G.L, y1 + 0.1, y1 + 0.3, 0.12, K.line, -0.3, K.line);
  const crate = (u0: number, u1: number, lv: number, o0: number, o1: number, col: number, open: 0 | 1 | 2 = 0) => rdsCrate(K, F, Math.max(0.03, Math.min(X(u0), X(u1))), Math.min(L - 0.03, Math.max(X(u0), X(u1))), y + lv * H, H - 0.02, Math.max(o0, 0.1 - d), rdsOut(F, y, o1), col, open), D = d - 0.4, lv = Math.max(1, up);
  const sun = (u0: number, u1: number, yb: number, rise: number) => { const a = Math.max(0.1, Math.min(X(u0), X(u1))), z = Math.min(L - 0.1, Math.max(X(u0), X(u1))); rdcSun(F, a, z, -Math.min(d - 0.6, 7.5), yb + rise, 0.5, yb, hi); for (const t of [a + 0.4, z - 0.4]) { rdsBox(F, t - 0.09, t + 0.09, y, yb - 0.1, 0.1, 0.28, hi); rdsBox(F, t - 0.09, t + 0.09, y, yb + rise * 0.78 - 0.1, -Math.min(d - 0.6, 7.5) + 1.4, -Math.min(d - 0.6, 7.5) + 1.6, hi); } };
  const sail = (u0: number, u1: number, yb: number, col: number) => { const a = X(u0), z = X(u1), o = 0.8; rdcSail(F, [[a, -4.5, yb + 1.6], [z, -4.5, yb + 3.2], [z, o, yb + 0.2], [a, o, yb + 1.9]], col, 0.45); for (const [t, q, h] of [[a, 0.7, 1.9], [z, 0.7, 0.2], [z, -4.4, 3.2], [a, -4.4, 1.6]]) rdsBox(F, Math.max(0.04, Math.min(L - 0.18, t - 0.07)), Math.max(0.18, Math.min(L - 0.04, t + 0.07)), y, yb + h, q - 0.14, q, hi); };
  if (k === 0) { crate(0.4, L * 0.72, 0, -2.9, 0.45, pop, 1); for (let i = 1; i < lv; i++) crate(L * 0.3, L - 0.3, i, -3.6, 0, i % 2 ? two : hi, 0); const l = L * 0.38 - 0.4, u = lv > 1 ? L * 0.62 : L * 0.72 - l * 0.6; crate(u, u + l, lv, -3.4, 0.15, lv > 1 ? c : two, 2); }   // slid out over each other
  else if (k === 1) { const w = 2.5, n = Math.max(2, Math.min(6, Math.floor((L - 0.4) / (w + 0.35)))), g = L / n; for (let i = 0; i < n; i++) for (let j = 0; j < (i % 2 ? lv : Math.max(1, lv - (i % 3 ? 1 : 0))); j++) crate(g * (i + 0.5) - w / 2, g * (i + 0.5) + w / 2, j, -D * 0.6, [0.8, 0.2, 0.55][(i + j) % 3], [pop, hi, two, third][(i + j * 3) % 4], 2); }   // a row of open ends
  else if (k === 2) { crate(0.3, L - 0.3, 0, -3, -0.6, c, 0); const w = 2.6, u = L * (0.3 + 0.3 * M(3)); crate(u, u + w, 1, -D * 0.7, 0.84, pop, 2); if (lv > 1 && L - 0.3 - u - w * 1.3 > 2.2) crate(u + w * 1.3, Math.min(L - 0.3, u + w * 1.3 + 5), 1, -3, -0.4, two, 1); }   // one laid across another, and a third beside it where there is room
  else if (k === 3) { crate(0.3, Math.min(L * 0.42, 6.6), 0, -3.2, 0.4, pop, 1); if (lv > 1) crate(0.3, Math.min(L * 0.42, 6.6), 1, -3.2, -0.2, two, 0); sun(L * 0.45, L - 0.2, y + 1.6 + (lv > 1 ? 1.4 : 0), 2.2); }
  else if (k === 4) { crate(0.3, L * 0.36, 0, -3, 0.3, two, 2); crate(L * 0.7, L - 0.3, 0, -3, 0.3, pop, 1); if (lv > 1) crate(L * 0.66, L - 0.3, 1, -3, 0, hi, 0); sail(L * 0.38, L * 0.68, y + 0.8, third); }   // a sail over the yard between two
  else if (k === 5) { for (let j = 0; j < lv + 1; j++) crate(0.3 + j * L * 0.13, Math.max(3.5 + j * L * 0.13, L - 0.3 - j * L * 0.12), j, -3.4 - j * 0.4, 0.5 - j * 0.45, [pop, hi, two, third][j], j % 2 ? 2 : 1); }   // steps
  else if (k === 6) { sun(0.2, L - 0.2, y + Math.max(2.65, 0.9 + lv * 1.2), 2.6); const n = sbRound(L / 5, 2, 6); for (let i = 0; i < n; i++) if (i % 2 === 0 || lv > 1) crate(L * (i + 0.12) / n, L * (i + 0.88) / n, 0, -4.5, -1.2, cs[i % 3 === 1 ? 2 : i % 3 ? 3 : 0], 1); }   // under one great frame
  else if (k === 7) { const w = 2.5, u = right ? L - w - 0.25 : L - w - 0.25; rdsBox(F, Math.min(X(u), X(u + w)), Math.max(X(u), X(u + w)), y, y + 5.4 + up * 1.2, -2.6, 0.3, pop, true); rdsRibs(F, Math.min(X(u), X(u + w)) + 0.1, Math.max(X(u), X(u + w)) - 0.1, y + 0.1, y + 3.4 + up * 1.2, 0.314, shade(pop, 0.96), 0.5); rdsLit(s, RDS_LAMP, () => sbQ(F, Math.min(X(u), X(u + w)) + 0.2, Math.max(X(u), X(u + w)) - 0.2, 0.32, y + 3.7 + up * 1.2, y + 5.2 + up * 1.2, 0x9fd4dc)); crate(0.3, L - w - 0.6, 0, -3.2, 0.1, two, 1); if (lv > 1) crate(0.3, L * 0.5, 1, -3.2, -0.3, hi, 0); }   // one stood on end
  else { sail(0.3, L * 0.32, y + 0.5, pop); sail(L * 0.34, L * 0.65, y + 1.2, third); sail(L * 0.67, L - 0.3, y + 0.5, two); }   // three sails
};
// Hangars and workshops: a round, sawtoothed or folded roof over great sliding doors in coloured leaves.
const rdsHangarworks: SbDraw = (b, _g, s, rnd) => {
  const K = rdsStart(b, s, rnd), { M, Mi, L, d, R, F, hi, pop, two } = K, k = Mi(1, 9), tall = b.floors > 1 ? 1.4 : 0, wall = SB_G + 4.6 + tall, metal = b.mat === "metal" ? (rdsLum(b.wall) > 90 ? b.wall : RDS_SILVER) : RDS_SILVER, c = b.wall, a = 0.02, z = L - 0.02, late = b.year > 1993;
  let j = Mi(2, 3); for (const { G } of rdsShop(K, wall, c, { y1: wall, head: 3.7 + tall * 0.7, pitch: 5 + M(3) * 1.6, pier: 0.7, rec: 0.3, most: 7, fill: (i, n, g) => ((i + g + j) % 3 === 2 && n > 1 ? "window" : "slide") })) {
    if (b.mat === "metal") rdsFine(s, () => { const n = sbRound(G.L / 1.4, 4, 24); for (let i = 0; i < n; i++) sbQ(G, G.L * (i + 0.42) / n, G.L * (i + 0.56) / n, 0.012, SB_G + 3.75 + tall * 0.7, wall, shade(c, 0.86)); }); if (G.which) rdsBar(G, 0, G.L, wall, wall + 0.25, 0.14, hi, -0.25); j++;
  }
  const RF = (l: RdsLine, o: Parameters<typeof rdsRoof>[4] = {}, G = F) => rdsRoof(K, G, l, wall, { over: 0.4, th: 0.3, edge: hi, c: metal, fill: c, lit: null, ...o }), h = Math.min(5.8, 1.6 + L * 0.13), mid = L / 2;
  const vents = (n: number, y: number, r: number) => { for (let i = 0; i < n; i++) rdsEye(F, L * (i + 0.5) / n, y, r, 0, pop, 10); };
  if (k === 0) { RF(rdsArcLine(a, z, wall + 0.02, h, 10), { edge: pop }); const g = Math.min(L * 0.6, 14), hh = h * 0.62; rdsGlassArc(K, F, mid, wall + 0.25, g / 2, hh); }
  else if (k === 1) { const n = sbRound(L / 5, 2, 7), p = (z - a) / n; for (let i = 0; i < n; i++) { const t = a + p * i; RF([[t, wall + 0.02], [t + p - 0.02, wall + 2.1]], { over: 0.08, fill: i % 2 ? two : pop }); rdsWallGlass(K, F, t + p - 0.02, wall + 0.35, wall + 2.0); } }   // sawteeth, each a colour
  else if (k === 2) RF(rdsFolds(a, z, wall + 0.02, 1.9, sbRound(L / 5.4, 2, 7)), { fill: pop, th: 0.34 });
  else if (k === 3) { const u = mid + (M(4) - 0.5) * L * 0.2; RF(rdsArcLine(a, u - 0.05, wall + 0.02, u * 0.42 > 5 ? 5 : u * 0.42, 8), { edge: pop }); RF(rdsArcLine(u + 0.05, z, wall + 0.02, Math.min(4, (L - u) * 0.34), 8), { edge: two, back: -d + 1.5 }); for (const [t, e] of [[u / 2, u], [(u + L) / 2, L - u]]) rdsEye(F, t, wall + Math.min(1.7, e * 0.16), Math.min(1, e * 0.09), 0, hi, 12); }
  else if (k === 4) { const Q: SbRect = { ...R, n0: R.n0 + 0.9, n1: R.n1 - 0.12 }; rdsShell(K, Q, wall + 0.02, c, 0, { y0: wall, lid: false, skins: [] }); rdcHut(b, s, { ...Q, a0: Q.a0 + 0.004, a1: Q.a1 - 0.004 }, wall, Math.min(5, d * 0.36), metal, c, true, 8); for (const q of K.fr) if (q) rdsEye(sbFace(b, s, Q, q), (d - 0.9) / 2, wall + 1.7, 0.9, 0.02, pop, 12); for (let i = 0; i < 3; i++) rdsTurn(rdsAt(K, L * (i + 0.5) / 3, -0.9 - (d - 0.9) / 2, wall + Math.min(5, d * 0.36) - 0.1), [0, 0, 0], "y", [[0.6, 0], [0.6, 0.6], [0.85, 0.6], [0, 1.1]], [metal, hi, pop], 8); }
  else if (k === 5) { RF(rdsCurve(a, z, wall + 1.3, h * 0.5, (u) => 1 - (2 * u - 1) ** 2, 8), { edge: pop }); vents(sbRound(L / 3.2, 3, 10), wall + 0.8, 0.52); }
  else if (k === 6) { const w = L * 0.4; RF([[a, wall + 0.02], [mid - w / 2, wall + 1.5]]); RF([[mid + w / 2, wall + 1.5], [z, wall + 0.02]]); RF([[mid - w / 2, wall + 2.9], [mid, wall + 4], [mid + w / 2, wall + 2.9]], { edge: pop, fill: two }); rdsGlass(F, mid - w / 2 + 0.3, mid + w / 2 - 0.3, wall + 1.2, wall + 2.6, 0.014, K.cell, 1.5); }
  else if (k === 7) { const w = Math.min(3, L * 0.16); for (const t of [w / 2 + 0.03, L - w / 2 - 0.03]) { rdsBox(F, t - w / 2, t + w / 2, wall, wall + 3, -w, -0.02, c); for (let i = 0; i < 3; i++) sbQ(F, t - w / 2, t + w / 2, -0.006, wall + 0.35 + i * 0.9, wall + 0.8 + i * 0.9, i % 2 ? hi : pop); } const l = rdsArcLine(w + 0.08, L - w - 0.08, wall + 0.02, Math.min(4.6, (L - 2 * w) * 0.3), 10); RF(l, { fill: 0x3f6470 }); rdsFine(s, () => { for (let i = 1; i < 10; i++) sbQ(F, l[i][0] - 0.06, l[i][0] + 0.06, 0.015, wall, l[i][1], hi); }); }
  else { const n = 2 + Mi(5, 2), p = (z - a) / n; for (let i = 0; i < n; i++) RF([[a + p * i, wall + (i % 2 ? 0.02 : 2.3)], [a + p * (i + 1), wall + (i % 2 ? 2.3 : 0.02)]], { edge: i % 2 ? two : pop, fill: i % 2 ? shade(c, 0.94) : c }); }
  if (late && k !== 1 && k !== 4) { rdsBar(F, 0, L, SB_LOW + 0.4 + tall * 0.6, SB_LOW + 0.55 + tall * 0.6, 0.8, hi); }
  rdsLit(s, RDS_SHINE, () => sbQ(F, 0.3, L - 0.3, 0.02, wall - 0.3, wall - 0.16, K.line));
};
// A half-round window in lights over a hangar's doors, and the upright glass of a sawtooth.
function rdsGlassArc(K: RdsKit, F: SbFace, t: number, y: number, r: number, h: number) { const n = 8, P = (i: number): [number, number] => { const w = Math.PI * i / n; return [t + Math.cos(w) * r, y + Math.sin(w) * h]; }; rdsLit(F.s, RDS_LAMP, () => { for (let i = 0; i < n; i++) rdsPoly(F, [[t, y], P(i), P(i + 1)], 0.016, i % 2 ? 0x5b8492 : 0x4f7684); }); rdsFine(F.s, () => { for (let i = 1; i < n; i++) { const [u, v] = P(i), l = Math.hypot(u - t, v - y), e = 0.06; rdsPoly(F, [[t - (v - y) / l * e, y + (u - t) / l * e], [t + (v - y) / l * e, y - (u - t) / l * e], [u + (v - y) / l * e, v - (u - t) / l * e], [u - (v - y) / l * e, v + (u - t) / l * e]], 0.03, K.hi); } }); }
const rdsWallGlass = (K: RdsKit, F: SbFace, t: number, y0: number, y1: number) => sbWall(F, t + 0.014, -K.d + 0.4, t + 0.014, -0.3, 1, 0, y0, y1, 0xffffff, SB_GLASS4[0], K.cell, 5, 1 - 104 / 128, 104 / 128);

const RDS_OLD = [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.flush, 5], w: 1.5 }];
const RDS_NEW = [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.8], w: 1 }];
const RDS_WAY = (looks: number[], depths: number[], w = 1.2) => looks.flatMap((l) => depths.map((d) => ({ e: [ENTRY.recess, l, 0, d], w })));
export const ROADSHOP_TYPES: Record<string, BuildingType> = {
  boomfront: { draw: rdsBoomfront, years: [1907, 1930], width: [6, 18], depth: [10, 16], floors: [1, 2], mats: ["wood"], shop: "always", entries: [...RDS_OLD, ...RDS_WAY([2, 5], [1.8], 1)] },
  sunburstshops: { draw: rdsSunburstshops, years: [1926, 1943], width: [6, 30], depth: [11, 16], floors: [1, 2], mats: ["tile", "stucco"], shop: "always", entries: RDS_OLD },
  linershops: { draw: rdsLinershops, years: [1935, 1956], width: [7, 32], depth: [11, 16], floors: [1, 2], mats: ["stucco", "tile", "metal"], shop: "always", entries: RDS_NEW },
  fuelstop: { draw: rdsFuelstop, years: [1927, 1968], width: [13, 36], depth: [11, 16], floors: [1, 1], mats: ["tile", "metal", "stucco"], shop: "may", entries: [...RDS_WAY([1, 4], [2.4], 2), { e: [ENTRY.flush, 1], w: 1 }] },
  giantshop: { draw: rdsGiantshop, years: [1927, 1970], width: [9, 26], depth: [11, 16], floors: [1, 2], mats: ["stucco", "metal", "wood"], shop: "always", mid: true, entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.flush, 4], w: 1 }] },
  hutshops: { draw: rdsHutshops, years: [1946, 1972], width: [7, 32], depth: [11, 16], floors: [1, 2], mats: ["metal"], shop: "always", entries: RDS_NEW },
  rocketstop: { draw: rdsRocketstop, years: [1953, 1973], width: [9, 32], depth: [11, 16], floors: [1, 2], mats: ["metal", "tile", "concrete"], shop: "always", entries: RDS_NEW },
  enamelshops: { draw: rdsEnamelshops, years: [1950, 1980], width: [7, 34], depth: [11, 16], floors: [1, 2], mats: ["metal", "tile", "concrete"], shop: "always", entries: RDS_NEW },
  bowlhall: { draw: rdsBowlhall, years: [1948, 1974], width: [16, 42], depth: [12, 16], floors: [1, 2], mats: ["concrete", "metal", "stucco"], shop: "may", mid: true, entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }] },
  paintedshops: { draw: rdsPaintedshops, years: [1970, 1993], width: [8, 34], depth: [11, 16], floors: [1, 2], mats: ["stucco", "concrete"], shop: "always", entries: RDS_NEW },
  boxshops: { draw: rdsBoxshops, years: [1995, 2023], width: [8, 34], depth: [12, 16], floors: [1, 3], mats: ["metal", "stucco"], shop: "always", entries: RDS_NEW },
  hangarworks: { draw: rdsHangarworks, years: [1941, 2023], width: [13, 42], depth: [12, 16], floors: [1, 2], mats: ["metal", "concrete"], entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.flush, 3], w: 1 }] },
};
