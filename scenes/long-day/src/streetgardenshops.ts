// Building types: the shops, markets and workshops of New Harbor City (tools/streettowns.ts), a white town of shade and gardens.
//
// They are put together with the kit of streetblocks.ts: solid boxes with a skin on each face (SbFace) that shows. This file adds
// **rows** (vsRow): a storey whose wall stands back behind posts or arches on the front line, which makes the covered ways, the
// loggias and the galleries. It also adds roofs drawn from an outline along the front (vsProfile), sun screens (vsScreen), and fronts
// whose corner is cut off or rounded (VsCut).
//
// A type's model picks one of its **designs**, a ground floor, an upper front and a roof that belong together, and then varies their
// measures. A building has a covered way when its entrance is a recess of 1.4 m or more, and the way is as deep as that recess.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { avBase } from "./streetavenues.ts";
import { gnBody, gnCreeper, gnGround, gnHang, gnHedge, gnLawn, gnTree } from "./streetgarden.ts";
import {
  SB_ARCHED, SB_CASE, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_IRON, SB_LOW, SB_OVER, SB_SASH, SB_TWO, sbArch, sbBlock, sbFace, sbFlat, sbFronts,
  sbHip, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSlope, sbStrip, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const VS_WHITE = 0xf6f3ea, VS_PANE = 0x7ea4b2, VS_DARK = 0x34444c, VS_HONEY = 0xb98d58;

const VS_STEEL: SbCrop = [FACADE.VICT_MILL, 32, 52, 98, 98];   // small steel lights, inside their brick head
interface VsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; fr: number[]; E: Entry | null; cell: number;
  D: number;       // how deep its covered way is, or 0
  hi: number;      // the pale trim: cornices, frames and rails
  sh: number;      // its shutters and boards
  sky: number;     // the ceiling of a covered way or a gallery
  two: boolean;    // whether it is drawn on two fronts, a corner's
  lean: number;    // how much wider its bays are for being drawn on two fronts
}
const vsLum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function vsStart(b: Building, s: Batch, rnd: Rand): VsKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, pale = vsLum(b.trim) > 150;
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, fr: sbFronts(b), two: sbFronts(b).length > 1, lean: sbFronts(b).length > 1 ? Math.max(1.35, Math.min(1.9, (R.a1 - R.a0 + b.d) / 18)) : 1, E, cell: Math.floor(rnd() * 40), D: deep >= 1.4 ? deep : 0,
    hi: pale ? b.trim : lerpColor(b.wall, VS_WHITE, 0.75), sh: pale || M(61) < 0.5 ? b.accent : b.trim, sky: lerpColor(lerpColor(b.wall, b.accent, 0.18), 0x9cc0c4, 0.35) };
}

// ---- pieces --------------------------------------------------------------------------------------------
// A wall's texture. Stucco, concrete, metal and glass walls are plain colour.
function vsSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, o = 0) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
  else if (mat === "tile" || mat === "stone") { const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0.06, 0.86, y0 / 3.4, (y1 - y0) / 3.4); }
  else sbQ(F, t0, t1, o, y0, y1, c);
}
// A bar `out` proud of `back`, of which only the front stays afar, and that only when it is 0.45 m or more both ways. Over a street's corner
// and along a rounded one it runs on to meet its neighbour.
// (Round a corner a bar has no ends where it meets the next one, and a side street's short bars are flat.)
interface VsFace extends SbFace { plain?: boolean; j0?: boolean; j1?: boolean; m0?: number; m1?: number }   // a side street's front, the ends that meet a cut corner, and how far past its ends a bar a metre proud runs to meet the next face's
function vsBar(F: VsFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); out = Math.min(out, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low)); if (out - back < 0.01) return;
  const e0 = F.which !== 4 && !(t0 < 0.02 && (F.c0 || F.j0)), e1 = F.which !== 4 && !(t1 > F.L - 0.02 && (F.c1 || F.j1));
  if (F.plain && t1 - t0 < 3 && y1 - y0 < 9 && back >= 0) { parts = "f"; out = Math.min(out, 0.05); } else if ((F.plain || F.which === 4) && back >= 0 && out < 0.25) parts = parts.replace("t", "");
  if (t0 < 0.02) t0 = F.m0 !== undefined ? -out * F.m0 : F.c0 ? -out : 0.015; if (t1 > F.L - 0.02) t1 = F.m1 !== undefined ? F.L + out * F.m1 : F.c1 ? F.L + out : F.L - 0.015;
  if (parts.includes("f")) sbQ(F, t0, t1, out, y0, y1, c); if (parts.includes("T")) sbFlat(F, t0, t1, back, out, y1, c);   // (T: a floor that carries something, which stays afar with its front)
  const n = Math.min(y1 - y0, t1 - t0) < 0.45 && !parts.includes("T") ? m : F.s.mark();
  if (parts.includes("e")) { if (e0) sbWall(F, t0, back, t0, out, -1, 0, y0, y1, shade(c, 0.95)); if (e1) sbWall(F, t1, back, t1, out, 1, 0, y0, y1, shade(c, 0.95)); }
  if (parts.includes("t")) sbFlat(F, t0, t1, back, out, y1, c); if (parts.includes("u")) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.72), -1);
  if (parts.includes("b")) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.85));
  F.s.fineFrom(n);
}
// The back of a sheet at `o` where it runs on past the recessed box behind it, across a street corner, from `e` to `rec` from the corner.
function vsPast(F: VsFace, e: number, rec: number, o: number, y0: number, y1: number, c: number) {
  const m = F.s.mark(); if (F.c0 || F.j0) sbWall(F, e, o - 0.014, rec, o - 0.014, 0, -1, y0, y1, shade(c, 0.8)); if (F.c1 || F.j1) sbWall(F, F.L - rec, o - 0.014, F.L - e, o - 0.014, 0, -1, y0, y1, shade(c, 0.8)); F.s.fineFrom(m);
}
// A thin slab of roof standing out to `o1` from o0, whose front edge stays afar.
function vsSlab(F: VsFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, under = shade(c, 0.66)) {
  o1 = Math.min(o1, F.high); const on0 = t0 < 0.02 && F.m0 !== undefined, on1 = t1 > F.L - 0.02 && F.m1 !== undefined;   // (an end that meets the next face's slab round a corner)
  if (t0 < 0.02) t0 = on0 ? -o1 * F.m0! : F.c0 ? -o1 : 0.028; if (t1 > F.L - 0.02) t1 = on1 ? F.L + o1 * F.m1! : F.c1 ? F.L + o1 : F.L - 0.028;
  sbQ(F, t0, t1, o1, y0, y1, c); const m = F.s.mark(); sbFlat(F, t0, t1, o0, o1, y0, under, -1); sbFlat(F, t0, t1, o0, o1, y1, shade(c, 0.97));
  if (t0 > -0.5 && !on0) sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.93)); if (t1 < F.L + 0.5 && !on1) sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.93)); F.s.fineFrom(m);
}
// A head over a wall's top at yb, under the outline `pts` ([t, y] from left to right), with its back and its cope.
function vsShape(F: SbFace, pts: [number, number][], yb: number, c: number, cope: number, o = 0.03, th = 0.33) {
  const segs = pts.slice(1).map((q, i) => [pts[i], q] as const);
  for (const [[t0, h0], [t1, h1]] of segs) if (t1 - t0 > 0.02) sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, h1], [t0, o, h0], [0, 1, 0], c);
  const m = F.s.mark();
  for (const [[t0, h0], [t1, h1]] of segs) {
    if (t1 - t0 < 0.02) { sbWall(F, t0, o - th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), cope); continue; }
    sbSlope(F, [t0, o - th, yb], [t1, o - th, yb], [t1, o - th, h1], [t0, o - th, h0], [0, -1, 0], shade(c, 0.88));
    sbSlope(F, [t0, o - th, h0], [t1, o - th, h1], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 0, 1], cope); sbSlope(F, [t0, o + 0.07, h0 - 0.16], [t1, o + 0.07, h1 - 0.16], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 1, 0], cope);
  }
  for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) if (h > yb + 0.05) sbWall(F, t, o - th, t, o, d, 0, yb, h, shade(c, 0.94));
  F.s.fineFrom(m);
}
// The part of a circle's top from t0 to t1, `h` tall over y.
const vsBow = (t0: number, t1: number, y: number, h: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * (1 - Math.cos(Math.PI * i / n)) / 2, y + h * Math.sin(Math.PI * i / n)]);
// A roof whose section along the front is `pts`: it runs from `over` in front of the face back over D. Its edge is `th` thick, and the wall under it
// from yb is in `fill`, `set` back. A steep step in the outline is a wall of its own, in `step`. Its edge
// is fine, and the wall runs up behind it to the roof.
interface VsRoof { over?: number; th?: number; c: number; edge: number; fill: number; set?: number; step?: number }
function vsProfile(F: SbFace, D: number, pts: [number, number][], yb: number, o: VsRoof) {
  const over = Math.min(o.over ?? 0, F.high), th = o.th ?? 0.2, set = -(o.set ?? 0.02), late: (() => void)[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1], n: SbP3 = [h0 - h1, 0, Math.abs(t1 - t0)];
    if (t1 - t0 < 0.02) { sbWall(F, t0, -D, t0, over, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), o.step ?? o.edge); if (over - set > 0.1) late.push(() => sbWall(F, t0, set, t0, over, h1 > h0 ? 1 : -1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(o.step ?? o.edge, 0.85))); continue; }
    sbSlope(F, [t0, over, h0], [t1, over, h1], [t1, -D, h1], [t0, -D, h0], n, o.c); late.push(() => sbSlope(F, [t0, over, h0 - th], [t1, over, h1 - th], [t1, over, h1], [t0, over, h0], [0, 1, 0], o.edge));
    if (Math.max(h0, h1) - th > yb + 0.02) { const a = Math.max(yb, h0 - 0.01), z = Math.max(yb, h1 - 0.01); sbSlope(F, [t0, set, yb], [t1, set, yb], [t1, set, z], [t0, set, a], [0, 1, 0], o.fill); late.push(() => sbSlope(F, [t0, 0.02 - D, yb], [t1, 0.02 - D, yb], [t1, 0.02 - D, z], [t0, 0.02 - D, a], [0, -1, 0], shade(o.fill, 0.9))); }
    if (over - set > 0.1) late.push(() => sbSlope(F, [t0, over, h0 - th], [t1, over, h1 - th], [t1, set, h1 - th], [t0, set, h0 - th], [-n[0], 0, -n[2]], shade(o.edge, 0.78)));
  }
  const m = F.s.mark(); for (const f of late) f();
  for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) { if (h - th > yb + 0.02) sbWall(F, t, -D, t, set, d, 0, yb, h - th, shade(o.fill, 0.94)); sbWall(F, t, -D, t, over, d, 0, h - th, h, o.edge); }
  F.s.fineFrom(m);
}
// A tiled roof over R whose ridge runs along the street, `h` tall, its eave out over the pavement, or only along `spans` of the front, between what stands up from it.
function vsEave(K: VsKit, R: SbRect, y: number, h: number, over: number, gable = K.b.wall, spans?: [number, number][]) {
  const { b, s } = K, F = sbFace(b, s, R, 0), D = R.n1 - R.n0, o = Math.min(over, F.high), k = h / (D / 2), t0 = F.c0 ? 0 : 0.012, t1 = F.L - (F.c1 ? 0 : 0.012), c = b.roof, ye = y - o * k * 0.6, yw = y + h - (D / 2) * (y + h - ye - 0.16) / (o + D / 2);
  if (spans) sbSlope(F, [t0, 0, yw], [t1, 0, yw], [t1, -D / 2, y + h], [t0, -D / 2, y + h], [0, k, 1], c); else sbSlope(F, [t0, o, ye + 0.16], [t1, o, ye + 0.16], [t1, -D / 2, y + h], [t0, -D / 2, y + h], [0, k, 1], c); sbSlope(F, [t0, -D, y], [t1, -D, y], [t1, -D / 2, y + h], [t0, -D / 2, y + h], [0, -k, 1], shade(c, 0.92));
  for (const [a, z] of spans ?? [[t0, t1]]) { sbQ(F, a, z, o, ye, ye + 0.16, K.hi); if (spans) sbSlope(F, [a, o, ye + 0.16], [z, o, ye + 0.16], [z, 0, yw], [a, 0, yw], [0, k, 1], c); } for (const [t, d] of [[t0, -1], [t1, 1]]) sbSlope(F, [t, 0, y], [t, -D, y], [t, -D / 2, y + h], [t, 0, yw], [d, 0, 0], gable);
  const m = s.mark(); for (const [a, z] of spans ?? [[t0, t1]]) { sbSlope(F, [a, o, ye], [z, o, ye], [z, 0, y], [a, 0, y], [0, 0, -1], shade(K.hi, 0.62)); for (const [t, d] of [[a, -1], [z, 1]]) sbSlope(F, [t, o, ye], [t, 0, y], [t, 0, yw], [t, o, ye + 0.16], [d, 0, 0], K.hi); } sbSlope(F, [t0, -D / 2 + 0.16, y + h - 0.02], [t1, -D / 2 + 0.16, y + h - 0.02], [t1, -D / 2, y + h + 0.1], [t0, -D / 2, y + h + 0.1], [0, 1, 1], shade(c, 1.15)); s.fineFrom(m);
}
// A hipped roof over R whose eaves stand out over the street, on a pale fascia. `f` is how much of it is flat on top. It returns its box.
function vsHipped(K: VsKit, R: SbRect, y: number, h: number, over: number, f = 0.12, c = K.b.roof): SbRect {
  const { b, s, fr } = K, F = sbFace(b, s, R, 0), o = Math.min(over, F.high), e = (k: 1 | 2) => (fr.includes(k) && Math.abs((k === 1 ? R.a0 - b.a0 : b.a1 - R.a1)) < 0.05 ? Math.min(o, SB_OVER) : Math.min(o, Math.max(0, k === 1 ? R.a0 - b.a0 : b.a1 - R.a1) - 0.01));
  const Q = { a0: R.a0 - e(1), a1: R.a1 + e(2), n0: R.n0 - o, n1: R.n1 }, G = sbFace(b, s, Q, 0); G.high = 9;
  for (const q of [0, 1, 2, 3]) sbQ(sbFace(b, s, Q, q), 0, sbFace(b, s, Q, q).L, 0, y, y + 0.18, K.hi); sbFlat(G, 0, G.L, -(Q.n1 - Q.n0), 0, y, shade(K.hi, 0.62), -1); sbHip(b, s, Q, y + 0.18, h, c, f); return Q;
}
// A small hipped roof over R, whose eaves have an underside.
function vsCap(K: VsKit, R: SbRect, y: number, h: number, f = 0) { const G = sbFace(K.b, K.s, R, 0), m = K.s.mark(); sbFlat(G, 0, G.L, R.n0 - R.n1, 0, y, shade(K.hi, 0.65), -1); K.s.fineFrom(m); sbHip(K.b, K.s, R, y, h, K.b.roof, f); }
// A flat roof inside its parapet, of which the parapet's back and ends are fine.
function vsFlatRoof(K: VsKit, R: SbRect, y: number, ph: number, c = K.b.wall) { const m = K.s.mark(); sbRoof(K.b, K.s, R, y, ph, c); K.s.fineFrom(m + (ph > 0.3 ? 12 : 6)); }

// ---- a cut corner ----------------------------------------------------------------------------------------
// A building's corner cut off (`n` 1) or rounded in n flat faces, `r` along each street. `end`: 0 at a0, 1 at a1.
interface VsCut { end: 0 | 1; r: number; n: number }
// How far a bar a metre proud runs on past a joint round it, between two of its faces or (`flat`) between one and a street front.
const vsMitre = (C: VsCut, flat: boolean) => Math.tan(Math.PI / (flat ? 8 : 4) / C.n);
// The faces round it, as faces of their own (SbFace.which 4), from the side street to the front.
function vsFacets(K: VsKit, C: VsCut, R = K.R, r = C.r): VsFace[] {
  const { b, s } = K, k = C.end ? 1 : -1, ac = C.end ? R.a1 - r : R.a0 + r, nc = R.n0 + r, P = (i: number) => { const g = Math.PI / 2 * i / C.n; return [ac + k * Math.cos(g) * r, nc - Math.sin(g) * r]; };
  return Array.from({ length: C.n }, (_, i) => { const p = P(i), q = P(i + 1), g = Math.PI / 2 * (i + 0.5) / C.n, L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { s, side: b.side, which: 4, a: p[0], n: p[1], da: (q[0] - p[0]) / L, dn: (q[1] - p[1]) / L, oa: k * Math.cos(g), on: -Math.sin(g), L, low: 0.1, high: b.n0 + 0.6, c0: false, c1: false, m0: vsMitre(C, !i), m1: vsMitre(C, i === C.n - 1) }; });
}
// The street fronts, less the corner.
function vsFaces(K: VsKit, C: VsCut | null = null, R = K.R): VsFace[] {
  return K.fr.map((q) => {
    const plain = K.two && q > 0; if (!C) return { ...sbFace(K.b, K.s, R, q), plain };
    const F: VsFace = sbFace(K.b, K.s, q === 0 ? (C.end ? { ...R, a1: R.a1 - C.r } : { ...R, a0: R.a0 + C.r }) : q === C.end + 1 ? { ...R, n0: R.n0 + C.r } : R, q);
    if (q === 0) { if (C.end) F.c1 = false; else F.c0 = false; } else if (q === C.end + 1) F.c0 = false;
    F.plain = plain; F.j0 = q === 0 ? !C.end : q === C.end + 1; F.j1 = q === 0 && !!C.end; if (F.j0) F.m0 = vsMitre(C, true); if (F.j1) F.m1 = vsMitre(C, true);
    return F;
  });
}
// The solid box of some storeys, `rec` behind its street fronts, in two parts round a cut corner, whose floor or roof at `y` is a fan.
function vsBox(K: VsKit, y0: number, y1: number, c: number, rec: number, C: VsCut | null = null, R = K.R, floors = 1) {
  const { b, s, fr } = K; if (!C) { gnBody(b, s, R, y0, y1, c, fr, rec, FACADE.PUNCHED, floors); return; }
  gnBody(b, s, C.end ? { ...R, a1: R.a1 - C.r } : { ...R, a0: R.a0 + C.r }, y0, y1, c, fr.filter((q) => q !== C.end + 1), rec, FACADE.PUNCHED, floors);
  gnBody(b, s, { ...R, n0: R.n0 + C.r, ...(C.end ? { a0: R.a1 - C.r } : { a1: R.a0 + C.r }) }, y0, y1, c, fr.filter((q) => q === C.end + 1), rec, C.r < 2.6 ? -1 : FACADE.PUNCHED, floors);   // (too narrow for a window at the back)
}
function vsFan(K: VsKit, C: VsCut, y: number, c: number, up = 1) { const r = C.r; for (const F of vsFacets(K, C)) { const d = r * Math.cos(Math.PI / 4 / C.n); sbTri(F, [0, 0, y], [F.L, 0, y], [F.L / 2, -d, y], [0, 0, up], c); } }

// ---- rows: a storey behind posts or arches -------------------------------------------------------------------
type VsBack = "shop" | "old" | "glass" | "french" | "louvre" | "steel";
interface VsRowSpec {
  y0: number; y1: number; head: number;   // its floor, its top, and the crown of its openings
  deep: number; kind: "round" | "seg" | "flat"; post: "pier" | "round" | "slim" | "twin"; pitch: number; pw: number;
  c: number; back: VsBack; bc?: number;   // the posts' colour and the wall's over them, and the back wall's
  rail?: number; railC?: number;          // a railing between the posts (vsRail)
  ends?: number;                          // how wide its solid ends are, where the entrance leaves room
  mat?: Material; valance?: boolean;      // a cut board under the beam
}
// The openings along a face, from left to right, kept clear of the entrance on the front's ground floor.
function vsHoles(K: VsKit, F: SbFace, pitch: number, pw: number, door: boolean, ends = Math.max(pw, 0.26)): [number, number][] {
  const L = F.L, k0 = K.E && door ? K.E.keep[0] - F.a + 0.06 : 9e9, k1 = K.E && door ? K.E.keep[1] - F.a - 0.06 : -9e9, e0 = Math.max(0.1, Math.min(ends, k0)), e1 = Math.max(0.1, Math.min(ends, L - k1));
  const run = (a: number, z: number): [number, number][] => { const n = sbRound((z - a + pw) / pitch, 1), p = (z - a + pw) / n; return Array.from({ length: n }, (_, i) => [a + p * i, a + p * (i + 1) - pw]); };
  const even = run(e0, L - e1); if (!door || !K.E || even.some(([a, z]) => a <= k0 && z >= k1)) return even;
  let d0 = k0 - 0.04, d1 = k1 + 0.04; if (d0 - pw - e0 < 0.9) d0 = e0; if (L - e1 - d1 - pw < 0.9) d1 = L - e1;
  return [...(d0 > e0 ? run(e0, d0 - pw) : []), [d0, d1], ...(d1 < L - e1 ? run(d1 + pw, L - e1) : [])];
}
// What a hedge or a hanging edge keeps afar: one band of leaves inside it.
function vsLeafBand(F: SbFace, t0: number, t1: number, y: number, h: number, o: number) { sbQ(F, t0, t1, o, y, y + h, 0x4a8a48); }
// A railing from t0 to t1 on a floor at y: 0 iron, 1 crossed timber, 2 a solid parapet, 3 slats, 4 a planted trough.
function vsRail(K: VsKit, F: SbFace, t0: number, t1: number, o: number, y: number, kind: number, c: number) {
  const { s } = K, q = (a: number, z: number, y0: number, y1: number, col = c) => sbQ(F, a, z, o, y + y0, y + y1, col), L = t1 - t0;
  if (kind > 1 && K.two && (t0 < 1 || t1 > F.L - 1)) { const m = s.mark(); for (const [a, z] of kind === 3 ? [[0.1, 0.3], [0.4, 0.6], [0.7, 0.9]] : [[0, kind === 2 ? 0.92 : 0.5]]) sbWall(F, t0, o - 0.03, t1, o - 0.03, 0, -1, y + a, y + z, shade(c, 0.85)); s.fineFrom(m); }   // (its back shows round a corner)
  if (kind === 2) { q(t0, t1, 0, 0.92); if (K.two) return; const m = s.mark(); sbFlat(F, t0, t1, o - 0.14, o, y + 0.92, shade(c, 1.05)); sbQ(F, t0 + 0.14, t1 - 0.14, o + 0.013, y + 0.2, y + 0.7, shade(c, 0.87)); s.fineFrom(m); return; }
  if (kind === 4) { q(t0, t1, 0, 0.5); vsLeafBand(F, t0 + 0.05, t1 - 0.05, y + 0.5, 0.28, o - 0.05); const m = s.mark(); gnHang(F, t0 + 0.05, t1 - 0.05, y + 0.5, o + 0.03, 0.5, K.b.model + t0, 0.8 * K.lean ** 2); gnHedge(F, t0 + 0.05, t1 - 0.05, y + 0.5, 0.5, o, o - 0.3, K.b.model + t0 * 3, 1.1 * K.lean ** 2); s.fineFrom(m); return; }
  if (kind === 3) { q(t0, t1, 0.4, 0.6); const m = s.mark(); for (const h of [0.1, 0.7]) q(t0, t1, h, h + 0.2); s.fineFrom(m); return; }
  const m = s.mark(); q(t0, t1, 0.86, 0.95); q(t0, t1, 0.08, 0.14);
  if (kind === 1) { const n = sbRound(L / (K.two ? 2.4 : 1.1), 1), p = L / n; for (let i = 0; i < n; i++) for (const e of [0, 1]) { const a = t0 + p * (i + e), z = t0 + p * (i + 1 - e); sbSlope(F, [a, o, y + 0.14], [z, o, y + 0.78], [z, o, y + 0.86], [a, o, y + 0.22], [0, 1, 0], c); } }
  else { const n = sbRound(L / (K.two ? 1.2 : 0.42), 2, K.two ? 3 : 12); for (let i = 1; i < n; i++) q(t0 + L * i / n - 0.022, t0 + L * i / n + 0.022, 0.14, 0.86); }
  s.fineFrom(m);
}
// The wall at the back of a row or a plain ground floor: its windows, and on the front's ground floor the entrance's own door.
function vsBackWall(K: VsKit, F: SbFace, y0: number, y1: number, back: VsBack, c: number, door: boolean) {
  const { b, s, E } = K, mid = door && E ? [E.keep[0] - F.a - 0.08, E.keep[1] - F.a + 0.08] : null, segs = mid ? [[0.3, mid[0]], [mid[1], F.L - 0.3]] : [[0.3, F.L - 0.3]];
  sbQ(F, 0, F.L, 0, y0, y1, c);
  segs.forEach(([a, z], si) => {
    if (z - a < 0.75) return; const wide = (back === "french" || back === "louvre" ? 1.9 : 3.4) * (K.two ? (y0 > SB_LOW ? 2.5 : 1.8) : 1), n = sbRound((z - a) / wide, 1), p = (z - a) / n, top = Math.min(y1 - 0.2, y0 + (back === "french" || back === "louvre" ? 2.5 : 2.85));
    for (let i = 0; i < n; i++) {
      const x0 = a + p * i + 0.12, x1 = a + p * (i + 1) - 0.12, v = b.shop + si + i;
      if (back === "louvre" || back === "french") { const m = (x0 + x1) / 2, h = Math.min(0.72, (x1 - x0) / 2); if (back === "louvre" && (i + K.b.model) % 3) { sbQ(F, m - h, m - 0.02, 0.02, y0 + 0.05, top, K.sh); sbQ(F, m + 0.02, m + h, 0.02, y0 + 0.05, top, shade(K.sh, 0.88)); } else sbPic(F, m - h, m + h, 0.02, y0 + 0.05, top, SB_CASE, 0xffffff, K.cell + i, si); }
      else if (back === "steel") sbPic(F, x0, x1, 0.02, y0 + 0.8, top, VS_STEEL, 0xffffff, K.cell + i);
      else sbPic(F, x0, x1, 0.02, y0, top, back === "shop" || (back === "glass" && b.shop && v % 2) ? sbShopGlass(v >> 1) : back === "old" ? sbOldShop(v) : SB_GLASS, back === "old" ? lerpColor(b.wall, VS_WHITE, 0.7) : 0xffffff, K.cell + i);
    }
  });
  if (door && E) { const m = s.mark(); lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.hi, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); sbWall(F, b.door - F.a - E.half - 0.075, F.n - E.n - 0.01, b.door - F.a + E.half + 0.075, F.n - E.n - 0.01, 0, -1, E.sill, E.sill + E.h + 0.108, shade(K.hi, 0.8)); s.fineFrom(m); }   // (its back shows past the wall's end, from the yard)
}
// A post from y0 to y1 with its middle at t, standing just behind the front line. Afar it is one flat strip.
function vsPost(F: SbFace, t: number, w: number, y0: number, y1: number, post: VsRowSpec["post"], c: number, o = 0, deep = 0.36, lean = false) {
  const { s } = F;
  if (post === "round") {   // (four-sided where a building has two fronts of them)
    const [x, z] = sbPt(F, t, o - w / 2 - 0.05); sbQ(F, t - w * 0.4, t + w * 0.4, o - w / 2 - 0.05, y0, y1, c); const m = s.mark(); s.tubeSeg(x, (y0 + y1) / 2, z, w / 2, y1 - y0, c, lean ? 4 : 6); if (lean) { s.fineFrom(m); return; }
    for (const [a, b] of [[y0, y0 + 0.28], [y1 - 0.22, y1]]) { sbQ(F, t - w * 0.72, t + w * 0.72, o - 0.004, a, b, c); sbWall(F, t - w * 0.72, o - w - 0.1, t - w * 0.72, o - 0.004, -1, 0, a, b, c); sbWall(F, t + w * 0.72, o - w - 0.1, t + w * 0.72, o - 0.004, 1, 0, a, b, c); } s.fineFrom(m); return;
  }
  const one = (m: number, h: number, d: number) => { sbQ(F, m - h, m + h, o, y0, y1, c); const f = s.mark(); if (o < -0.5 || (!F.which && ((F.c0 && t < 3) || (F.c1 && t > F.L - 3))) || (o > 0.3 && F.which && t > F.L - 0.3)) sbWall(F, m - h, o - d, m + h, o - d, 0, -1, y0, y1, shade(c, 0.85)); sbWall(F, m - h, o - d, m - h, o, -1, 0, y0, y1, shade(c, 0.95)); sbWall(F, m + h, o - d, m + h, o, 1, 0, y0, y1, shade(c, 0.95)); s.fineFrom(f); };
  if (post === "twin") { one(t - w * 0.38, 0.065, 0.13); const m = s.mark(); one(t + w * 0.38, 0.065, 0.13); s.fineFrom(m); } else one(t, w / 2, post === "slim" ? w : deep);
}
function vsRow(K: VsKit, o: VsRowSpec, C: VsCut | null = null) {
  const { b, s, R, fr } = K, D = o.deep, ground = o.y0 < SB_G + 0.05, yh = o.head, yc = o.kind === "flat" ? yh + 0.02 : yh, bm = Math.min(0.36, D * 0.4), RI: SbRect = { a0: R.a0 + (fr.includes(1) ? D : 0), a1: R.a1 - (fr.includes(2) ? D : 0), n0: R.n0 + D, n1: R.n1 }, bc = shade(o.bc ?? b.wall, 0.74), floor = ground ? 0xb9b0a0 : shade(b.wall, 0.7);
  gnBody(b, s, RI, o.y0, o.y1, o.bc ?? b.wall, fr, 0.06, FACADE.PUNCHED);
  for (const q of fr) vsBackWall(K, sbFace(b, s, RI, q), o.y0, yh + 0.02, o.back, bc, ground && q === 0);
  vsFaces(K, C).forEach((F) => {
    const q = F.which, holes = vsHoles(K, F, o.pitch * K.lean, o.pw, ground && q === 0, o.ends), from = q && !(C && C.end === q - 1) ? D : 0;
    vsSkin(F, 0, F.L, yh, o.y1, o.c, o.mat ?? "stucco"); { const m = s.mark(); sbFlat(F, from, F.L, -D, -bm, yc, K.sky, -1); sbFlat(F, from, F.L, -D, 0, o.y0 + 0.014, floor); s.fineFrom(m); }
    const e0 = holes[0][0], e1 = holes[holes.length - 1][1], shut = (k: number) => !(k ? F.c1 : F.c0) && !(C && ((q === 0 && k === C.end) || (q === C.end + 1 && k === 0)));
    for (const [k, t0, t1] of [[0, 0, e0], [1, e1, F.L]]) {   // the ends: a wall across the way beside a neighbour, a pier on a corner
      vsSkin(F, t0, t1, o.y0, yh, o.c, o.mat ?? "stucco"); const t = k ? t0 : t1; if (shut(k)) sbWall(F, k ? F.L - 0.004 : 0.004, -D - 0.07, k ? F.L - 0.004 : 0.004, 0, k ? 1 : -1, 0, o.y0, o.y1, shade(b.wall, 0.94)); const f = s.mark(); sbWall(F, t, shut(k) ? -D : -Math.min(D, Math.max(0.3, t1 - t0)), t, 0, k ? -1 : 1, 0, o.y0, yh, shade(o.c, 0.78)); if (!shut(k) && !C) sbWall(F, t + (k ? 0.012 : -0.012), -Math.min(D, Math.max(0.3, t1 - t0)), t + (k ? 0.012 : -0.012), 0, k ? 1 : -1, 0, o.y0, yh, shade(o.c, 0.7)); if (!shut(k)) s.fineFrom(f); if (!shut(k) && C) { sbWall(F, k ? F.L : 0, -0.3, k ? F.L : 0, 0, k ? 1 : -1, 0, o.y0, yh, o.c); sbWall(F, t0, -0.3, t1, -0.3, 0, -1, o.y0, yh, shade(o.c, 0.76)); }
    }
    holes.forEach(([t0, t1], i) => {
      const w = t1 - t0; if (i) { const p = holes[i - 1][1]; vsPost(F, (p + t0) / 2, t0 - p, o.y0, yh, o.post, o.post === "pier" ? o.c : o.railC ?? K.hi, 0, 0.36, K.two); }
      if (o.kind === "flat") { const m = s.mark(); sbFlat(F, t0, t1, -bm, 0, yh, shade(o.c, 0.7), -1); if (o.valance) { const n = sbRound(w / (K.two ? 1.3 : 0.7), 2), z = w / n; for (let j = 0; j < n; j++) sbTri(F, [t0 + z * j, -0.02, yh], [t0 + z * (j + 1), -0.02, yh], [t0 + z * (j + 0.5), -0.02, yh - 0.32], [0, 1, 0], K.hi); } s.fineFrom(m); }
      else {
        const rise = o.kind === "round" ? Math.min(w / 2, (yh - o.y0) * 0.42) : Math.min(0.5, w * 0.2), ys = yh - rise, n = w < 1.4 || K.two ? 4 : 6, cx = w * 0.29, cy = rise * 0.58;
        for (const [t, d] of [[t0, 1], [t1, -1]]) sbTri(F, [t, -0.03, yh - cy], [t, -0.03, yh], [t + d * cx, -0.03, yh], [0, 1, 0], o.c);
        if (K.two && (t0 < 1 || t1 > F.L - 1)) { const m = s.mark(); for (const [t, d] of [[t0, 1], [t1, -1]]) for (let j = 0; j < n / 2; j++) { const at = (i: number): SbP3 => [t + d * (1 - Math.cos(Math.PI * i / n)) * w / 2, -0.04, ys + Math.sin(Math.PI * i / n) * rise]; sbTri(F, [t, -0.04, yh], at(j), at(j + 1), [0, -1, 0], shade(o.c, 0.76)); } s.fineFrom(m); }   // (afar the arch is two cut corners, which hide behind it near by)
        const m = s.mark(), P = (j: number, e: number): SbP3 => [(t0 + t1) / 2 - Math.cos(Math.PI * j / n) * w / 2, e, ys + Math.sin(Math.PI * j / n) * rise];
        if (!K.two || (ground && !F.plain && w < 3)) for (let j = 0; j < n; j++) { const a = Math.PI * (j + 0.5) / n; sbSlope(F, P(j, 0), P(j + 1, 0), P(j + 1, -bm), P(j, -bm), [Math.cos(a), 0, -Math.sin(a)], shade(o.c, 0.76)); } sbArch(F, t0, t1, ys, rise, yh, 0, o.c, n); s.fineFrom(m);
        if (o.post === "round" && !ground && w < 3) { const f = s.mark(); vsBar(F, t0 - 0.1, t0 + 0.02, ys - 0.12, ys, 0.05, K.hi, 0, "f"); s.fineFrom(f); }
      }
      if (o.rail !== undefined && !ground) vsRail(K, F, t0, t1, -0.07, o.y0, o.rail, o.railC ?? K.hi);
      if (ground && b.done.includes("awning") && o.kind === "flat" && (q || !K.E || t1 < K.E.keep[0] - F.a || t0 > K.E.keep[1] - F.a)) sbQ(F, t0, t1, -0.1, yh - 0.85, yh, i % 2 ? b.accent : shade(b.accent, 1.15)), K.two && (t0 < 1 || t1 > F.L - 1) && sbWall(F, t0, -0.114, t1, -0.114, 0, -1, yh - 0.85, yh, shade(b.accent, 0.8));   // a sun blind between the posts
    });
  });
  if (C) {   // the way round the corner
    const m = s.mark(); vsFan(K, C, yc, K.sky, -1); vsFan(K, C, o.y0 + 0.014, floor); s.fineFrom(m);
    vsFacets(K, C).forEach((F, i) => {
      vsSkin(F, 0, F.L, yh, o.y1, o.c, "stucco"); if (C.n === 1 && o.kind !== "flat") sbArch(F, 0, F.L, yh - Math.min(F.L / 2, 1.2), Math.min(F.L / 2, 1.2), yh, 0, o.c, 6);
      if (i && i % 2 === 0) vsPost(F, 0, Math.max(0.24, o.pw * 0.7), o.y0, yh, "round", o.c, 0, 0.36, true); if (o.rail !== undefined && !ground) vsRail(K, F, 0, F.L, -0.07, o.y0, o.rail, o.railC ?? K.hi);
    });
  }
}
// A ground floor with its shops: behind a covered way when the entrance gives one, or else at the front line. It returns its top.
interface VsFloor { gh?: number; head?: number; row?: Partial<VsRowSpec>; c?: number; base?: Partial<SbBase> }
function vsShopFloor(K: VsKit, o: VsFloor, C: VsCut | null = null) {
  const { b, s, R, M, fr } = K, gh = o.gh ?? 4.35, y1 = SB_G + gh, head = o.head ?? 3.45, c = o.c ?? b.wall;
  if (K.D) { vsRow(K, { y0: SB_G, y1, head: SB_G + head, deep: K.D, kind: "flat", post: "pier", pitch: 2.8, pw: 0.42, c, back: M(50) < 0.5 ? "shop" : "old", mat: b.mat, ...o.row }, C); return y1; }
  const rec = 0.3; if (C) vsBox(K, SB_G, y1, b.wall, rec + 0.06, C); else gnGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06);
  for (const F of vsFaces(K, C)) vsBase(K, F, { y1, head, pitch: 3.2, pier: 0.4, rec, c, entry: "plain", fill: () => (b.shop ? (b.year < 1946 && M(50) < 0.6 ? "oldshop" : "shop") : "window"), ...o.base });
  if (C) { vsFacets(K, C).forEach((F, i) => { sbQ(F, 0, F.L, -0.02, SB_G + 0.4, SB_G + head, 0xffffff, sbShopGlass(b.shop)[0], (10 + 74 * i / C.n) / 128, 74 / C.n / 128, 1 - 112 / 128, 72 / 128); sbQ(F, 0, F.L, 0, SB_G, SB_G + 0.4, shade(c, 0.8)); sbQ(F, 0, F.L, 0, SB_G + head, y1, c); }); }
  return y1;
}

// A ground floor at the front line (avBase), whose band over the openings is one plain sheet.
// Its steel windows are this file's own crop, laid over dark openings where sbBase puts them.
function vsBase(K: VsKit, F: SbFace, o: SbBase) {
  const { b, s, E } = K, yh = SB_G + o.head; avBase(b, F, { ...o, fill: (i, n, g) => { const f = o.fill(i, n, g); return f === "steel" ? "carport" : f; } });
  let d0 = E && !F.which ? Math.max(0, E.keep[0] - F.a - 0.1) : F.which ? F.L : b.door - F.a - 1.25, d1 = E && !F.which ? Math.min(F.L, E.keep[1] - F.a + 0.1) : F.which ? F.L : b.door - F.a + 1.25; if (!F.which) { if (d0 < 1.5) d0 = 0; if (F.L - d1 < 1.5) d1 = F.L; }
  const m = s.mark(); [[0, d0], [d1, F.L]].filter(([a, z]) => z > a).forEach(([a, z], g) => {
    const n = sbRound((z - a) / o.pitch, 1, o.arch ? 6 : 8), p = (z - a) / n, w = Math.min(o.pier, p * 0.4);
    for (let i = 0; i < n; i++) { if (o.fill(i, n, g) !== "steel") continue; const t0 = a + p * i + (i ? w / 2 : a > 0 ? 0 : w), t1 = a + p * (i + 1) - (i < n - 1 ? w / 2 : z < F.L ? 0 : w), e = 0.013 - o.rec; sbQ(F, t0, t1, e, SB_G, SB_G + 0.85, shade(o.c, 0.8)); sbPic(F, t0, t1, e, SB_G + 0.85, yh, VS_STEEL, 0xffffff, i + g * 7); }
  }); s.fineFrom(m);
  vsSkin(F, 0.012, F.L - 0.012, yh + 0.01, o.y1, o.c, b.mat, 0.012);
}

// ---- upper fronts ------------------------------------------------------------------------------------------
// A window with its middle at t and its foot at y. `kind`: 0 a casement, 1 a sash, 2 an arched one, 3 closed shutters under a light. `leaf` hangs open shutters beside it.
function vsWindow(K: VsKit, F: SbFace, t: number, w: number, y: number, h: number, kind: number, leaf: boolean, i: number, v = 0) {
  const { s, sh, hi } = K, c0 = kind === 2 ? K.b.wall : 0xffffff;
  if (kind === 3) { sbQ(F, t - w / 2 - 0.08, t + w / 2 + 0.08, 0.016, y - 0.06, y + h + 0.08, hi); sbQ(F, t - w / 2, t - 0.02, 0.03, y, y + h * 0.8, sh); sbQ(F, t + 0.02, t + w / 2, 0.03, y, y + h * 0.8, shade(sh, 0.88)); if (!K.two) sbQ(F, t - w / 2, t + w / 2, 0.03, y + h * 0.84, y + h, VS_DARK); }
  else sbPic(F, t - w / 2, t + w / 2, 0.02, y, y + h, [SB_CASE, SB_SASH, SB_ARCHED][kind], c0, K.cell + i, v);
  if (leaf) for (const e of [-1, 1]) { const a = t + e * (w / 2 + 0.03), z = a + e * w * 0.42, h1 = kind === 2 ? h * 0.72 : h; sbQ(F, Math.min(a, z), Math.max(a, z), 0.05, y, y + h1, e < 0 ? sh : shade(sh, 0.92)); if (K.two) continue; const m = s.mark(); sbQ(F, Math.min(a, z) + 0.05, Math.max(a, z) - 0.05, 0.063, y + h1 * 0.48, y + h1 * 0.53, shade(sh, 0.72)); s.fineFrom(m); }
  if ((F as VsFace).plain || F.which === 4) return; const m = s.mark(); vsBar(F, t - w / 2 - 0.1, t + w / 2 + 0.1, y - 0.12, y, 0.12, hi, 0, K.two ? "f" : "ft"); s.fineFrom(m);
}
// The plain wall over y0 with rows of windows in it.
interface VsWins { n: number; w: number; h: number; sill: number; kind: number; leaf: boolean; hood?: boolean; t0?: number; t1?: number }
function vsWindows(K: VsKit, F: SbFace, y0: number, fh: number, floors: number, o: VsWins) {
  const t0 = o.t0 ?? 0, p = ((o.t1 ?? F.L) - t0) / o.n, w = Math.min(o.w, p * (o.leaf ? 0.5 : 0.8));
  for (let f = 0; f < floors; f++) for (let i = 0; i < o.n; i++) {
    const t = t0 + p * (i + 0.5), y = y0 + fh * f + o.sill, h = Math.min(o.h * (f && floors > 1 ? 0.88 : 1), fh - o.sill - 0.3); vsWindow(K, F, t, w, y, h, o.kind, o.leaf, i, f);
    if (o.hood) { const m = K.s.mark(); vsBar(F, t - w / 2 - 0.16, t + w / 2 + 0.16, y + h + 0.05, y + h + 0.17, 0.3, K.hi, 0, K.two ? "fu" : "ftu"); K.s.fineFrom(m); }
  }
}
// Louvred shutters from end to end between pilasters, some folded open, under a band of small lights.
function vsLouvres(K: VsKit, F: VsFace, y0: number, fh: number, floors: number, n: number) {
  const { s, sh, hi, b } = K, p = (F.L - 0.3) / n;
  for (let f = 0; f < floors; f++) { const y = y0 + fh * f + 0.45, z = y0 + fh * (f + 1) - 0.4, yl = z - 0.5;
    for (let i = 0; i < n; i++) { const a = 0.15 + p * i + 0.14, e = 0.15 + p * (i + 1) - 0.14, open = (i * 3 + f + b.model) % 4 === 0, m = (a + e) / 2; if (open) sbPic(F, a, e, 0.02, y, yl, SB_CASE, 0xffffff, K.cell + i, f); else { sbQ(F, a, m - 0.02, 0.02, y, yl, sh); sbQ(F, m + 0.02, e, 0.02, y, yl, shade(sh, 0.87)); }
      const k = s.mark(); sbQ(F, a, e, 0.02, yl + 0.08, z, VS_DARK); if (!open && !K.two) for (const h of [0.33, 0.66]) sbQ(F, a, e, 0.034, y + (yl - y) * h, y + (yl - y) * h + 0.06, shade(sh, 0.7)); s.fineFrom(k); }
    vsBar(F, 0, F.L, y0 + fh * f + 0.24, y0 + fh * f + 0.42, 0.16, hi, 0, "ftu"); }
  for (let i = 0; i <= n; i++) { const t = 0.15 + p * i; vsBar(F, Math.max(F.c0 || F.j0 ? 0 : 0.028, t - 0.13), Math.min(F.L - (F.c1 || F.j1 ? 0 : 0.028), t + 0.13), y0, y0 + fh * floors, 0.1, hi, 0, "fe"); }
}
// A timber window box standing out from the wall under its own little roof.
function vsOriel(K: VsKit, F: SbFace, t: number, w: number, y: number, h: number, c: number) {
  const { s } = K, o = Math.min(0.85, F.high - 0.05), t0 = t - w / 2, t1 = t + w / 2, n = sbRound(w / (K.two ? 1.3 : 0.95), 2);
  sbQ(F, t0, t1, o, y, y + h, c); for (const [e, d] of [[t0, -1], [t1, 1]]) { sbWall(F, e, 0, e, o, d, 0, y, y + h, shade(c, 0.9)); if (!K.two) sbWall(F, e + d * 0.015, 0.12, e + d * 0.015, o - 0.1, d, 0, y + h * 0.4, y + h * 0.88, VS_DARK); }
  sbFlat(F, t0, t1, 0, o, y, shade(c, 0.55), -1); for (let i = 0; i < n; i++) sbPic(F, t0 + w * i / n + 0.07, t0 + w * (i + 1) / n - 0.07, o + 0.015, y + h * 0.38, y + h * 0.9, SB_CASE, 0xffffff, K.cell + i);
  sbSlope(F, [t0 - 0.12, o + 0.1, y + h], [t1 + 0.12, o + 0.1, y + h], [t1 + 0.12, 0, y + h + 0.5], [t0 - 0.12, 0, y + h + 0.5], [0, 1, 1], K.b.roof);
  const m = s.mark(); sbFlat(F, t0 - 0.12, t1 + 0.12, 0, o + 0.1, y + h - 0.004, shade(c, 0.6), -1); if (!K.two) for (const e of [t0 + 0.2, t1 - 0.2]) sbTri(F, [e, 0, y], [e, o * 0.8, y], [e, 0, y - 0.6], [e < t ? -1 : 1, 0, 0], c); for (const [e, d] of [[t0, -1], [t1, 1]]) sbTri(F, [e, 0, y + h], [e, o, y + h], [e, 0, y + h + 0.48], [d, 0, 0], c);
  if (!K.two) for (let i = 0; i < n; i++) sbQ(F, t0 + w * i / n + 0.12, t0 + w * (i + 1) / n - 0.12, o + 0.014, y + h * 0.06, y + h * 0.3, shade(c, 0.86)); s.fineFrom(m);
}
// A balcony on the face, with its rail, `out` proud.
function vsBalcony(K: VsKit, F: SbFace, t0: number, t1: number, y: number, out: number, rail: number, c: number) {
  const o = Math.min(out, F.high - 0.02); vsBar(F, t0, t1, y - 0.16, y, o, K.hi, 0, "feuT"); vsRail(K, F, t0 + 0.02, t1 - 0.02, o - 0.03, y, rail, c);
  const m = K.s.mark(), n = sbRound((t1 - t0) / (K.two ? 9 : 1.8), 2); for (let i = 0; i < n; i++) { const t = t0 + 0.2 + (t1 - t0 - 0.4) * i / (n - 1); sbTri(F, [t, 0, y - 0.16], [t, o * 0.8, y - 0.16], [t, 0, y - 0.75], [t < F.L / 2 ? -1 : 1, 0, 0], K.hi); } K.s.fineFrom(m);
}
// A frieze of patterned tiles: lozenges in the shutters' colour on a pale band.
function vsTiles(K: VsKit, F: SbFace, y: number, h: number) {
  const n = sbRound(F.L / (h * 1.3), 3, 16), p = F.L / n; sbQ(F, 0.02, F.L - 0.02, 0.018, y, y + h, lerpColor(K.b.accent, VS_WHITE, 0.55)); const m = K.s.mark();
  for (let i = 0; i < n; i++) sbSlope(F, [p * (i + 0.5), 0.032, y + 0.05], [p * (i + 0.95), 0.032, y + h / 2], [p * (i + 0.5), 0.032, y + h - 0.05], [p * (i + 0.05), 0.032, y + h / 2], [0, 1, 0], i % 2 ? K.b.accent : K.hi); K.s.fineFrom(m);
}
function vsCornice(K: VsKit, F: VsFace, y: number, out: number, c = K.hi) { vsBar(F, 0, F.L, y - 0.42, y - 0.2, out * 0.5, shade(c, 0.94), 0, "feu"); vsBar(F, 0, F.L, y - 0.2, y + 0.04, out, c); }

// The heads of the old fronts.
type VsHead = "bow" | "step" | "curl" | "pedi" | "horn" | "twin" | "balu" | "flat" | "eave" | "hip" | "gable" | "garden";
function vsHead(K: VsKit, y: number, kind: VsHead, C: VsCut | null = null) {
  const { b, s, R, M, hi } = K, F = sbFace(b, s, R, 0), L = F.L, D = R.n1 - R.n0, k = Math.min(1.35, Math.max(0.75, L / 7)), faces = vsFaces(K, C), wall = b.wall, plaque = lerpColor(b.accent, VS_WHITE, 0.25);
  if (!C && kind === "eave") { for (const G of faces) vsBar(G, 0, G.L, y - 0.3, y - 0.05, 0.12, hi, 0, "fu"); vsEave(K, R, y, Math.min(3.2, D * (0.17 + M(41) * 0.05)), 0.95); return; }
  if (!C && kind === "hip") { vsHipped(K, R, y, 1.7 + Math.min(1.6, L * 0.14), 0.95, 0.1); return; }
  if (!C && kind === "gable") {
    const h = Math.min(3.4, L * (0.3 + M(42) * 0.1)); vsProfile(F, D, [[0.01, y - 0.05], [L / 2, y + h], [L - 0.01, y - 0.05]], y - 0.3, { over: 0.75, th: 0.2, c: b.roof, edge: hi, fill: wall });
    if (M(43) < 0.5) vsWindow(K, F, L / 2, 0.8, y + h * 0.12, Math.min(1.3, h * 0.45), 2, false, 7); else { const m = s.mark(); sbQ(F, L / 2 - 0.45, L / 2 + 0.45, 0.03, y + h * 0.15, y + h * 0.5, K.sh); sbQ(F, L / 2 - 0.45, L / 2 + 0.45, 0.045, y + h * 0.31, y + h * 0.35, hi); s.fineFrom(m); } return;
  }
  const ph = kind === "balu" ? 0.35 : kind === "flat" || kind === "garden" ? 0.75 : 0.55, out = kind === "flat" ? 0.7 : 0.38;
  for (const G of [...faces, ...(C ? vsFacets(K, C) : [])]) vsCornice(K, G, y + 0.02, out);
  if (C) {   // (the roof in two parts round the corner)
    const P = C.end ? { ...R, a1: R.a1 - C.r } : { ...R, a0: R.a0 + C.r }, Q = { ...R, n0: R.n0 + C.r, ...(C.end ? { a0: R.a1 - C.r } : { a1: R.a0 + C.r }) }; for (const T of [P, Q]) vsFlatRoof(K, T, y, 0); vsFan(K, C, y + 0.02, b.roof);
    for (const G of [...faces, ...vsFacets(K, C)]) { sbQ(G, 0, G.L, 0, y, y + ph, wall); const m = s.mark(); sbWall(G, 0, -0.25, G.L, -0.25, 0, -1, y, y + ph, shade(wall, 0.8)); sbFlat(G, 0, G.L, -0.25, 0.02, y + ph, hi); s.fineFrom(m); }
    for (const q of [1, 2]) if (!K.fr.includes(q)) { const G = sbFace(b, s, R, q); sbQ(G, 0, G.L, -0.012, y, y + ph, wall); sbWall(G, 0, -0.25, G.L, -0.25, 0, -1, y, y + ph, shade(wall, 0.8)); }
  } else vsFlatRoof(K, R, y, ph, wall);
  const E = C ? faces[0] : F, W = E.L, x = (f: number) => 0.03 + (W - 0.06) * f, up = (pts: [number, number][]) => vsShape(E, pts.map(([t, h]) => [x(t), y + Math.max(h * k, ph + 0.03)]), y, wall, hi), both = (pts: [number, number][]) => up([...pts, ...pts.map(([t, h]) => [1 - t, h] as [number, number]).reverse()]);
  if (kind === "bow") { up([[0, 0.8], [0.18, 0.8], ...vsBow(0.18, 0.82, 0.8, 1.05, 6), [1, 0.8]]); const m = s.mark(), r = 0.42 * k; for (let i = 0; i < 6; i++) { const p = (j: number): SbP3 => [W / 2 + Math.cos(Math.PI * j / 3) * r, 0.05, y + 1.0 * k + Math.sin(Math.PI * j / 3) * r]; sbTri(E, [W / 2, 0.05, y + k], p(i), p(i + 1), [0, 1, 0], plaque); } s.fineFrom(m); }
  if (kind === "step") { both([[0, 0.75], [0.2, 0.75], [0.2, 1.25], [0.36, 1.25], [0.36, 1.85], [0.5, 1.85]]); const m = s.mark(); sbQ(E, x(0.4), x(0.6), 0.05, y + 0.75 * k, y + 1.4 * k, plaque); s.fineFrom(m); }
  if (kind === "curl") { both([[0, 0.7], [0.1, 0.7], [0.14, 1.1], [0.24, 1.25], [0.28, 1.75], [0.38, 2.15], [0.5, 2.3]]); vsWindow(K, E, W / 2, 0.75, y + 0.55 * k, 1.0, 2, false, 5); }
  if (kind === "pedi") { both([[0, 0.7], [0.16, 0.7], [0.16, 0.85], [0.5, 1.95]]); const m = s.mark(); for (const e of [0.08, 0.92]) { const [px, pz] = sbPt(E, x(e), -0.13); s.cone(px, y + 0.7 * k + 0.45, pz, 0.22, 0.9, hi, 5); } sbTri(E, [x(0.32), 0.05, y + 0.85 * k], [x(0.68), 0.05, y + 0.85 * k], [W / 2, 0.05, y + 1.5 * k], [0, 1, 0], plaque); s.fineFrom(m); }
  if (kind === "horn") both([[0, 1.7], [0.11, 1.7], [0.11, 1.3], [0.2, 0.95], [0.33, 0.78], [0.5, 0.72]]);
  if (kind === "twin") up([[0, 0.7], [0.06, 0.7], ...vsBow(0.06, 0.48, 0.7, 0.95, 5), [0.52, 0.7], ...vsBow(0.52, 0.94, 0.7, 0.95, 5), [1, 0.7]]);
  if (kind === "balu") for (const G of faces) { const n = sbRound(G.L / (K.two ? 4.5 : 1.9), 2), p = G.L / n; for (let i = 0; i <= n; i++) { const t = Math.max(0.19, Math.min(G.L - 0.19, p * i)); vsBar(G, t - 0.16, t + 0.16, y + 0.35, y + 1.35, 0.03, wall, -0.27, K.two ? "feb" : "febt"); } const m = s.mark(); sbQ(G, 0.03, G.L - 0.03, 0.0, y + 1.0, y + 1.18, hi); sbFlat(G, 0.03, G.L - 0.03, -0.24, 0, y + 1.18, hi); sbWall(G, 0.03, -0.24, G.L - 0.03, -0.24, 0, -1, y + 1.0, y + 1.18, hi); const j = sbRound(G.L / (K.two ? 1.6 : 0.45), 4, K.two ? 9 : 26); for (let i = 0; i < j; i++) { const t = 0.3 + (G.L - 0.6) * (i + 0.5) / j; sbQ(G, t - 0.07, t + 0.07, -0.08, y + 0.35, y + 1.0, hi); sbTri(G, [t - 0.07, -0.09, y + 0.35], [t + 0.07, -0.09, y + 0.35], [t, -0.09, y + 1.0], [0, -1, 0], shade(hi, 0.9)); } s.fineFrom(m); }
  if (kind === "garden") {   // a pergola on the roof, and leaves over the parapet
    const n0 = -0.5, dp = Math.min(4, D - 2), n = sbRound(W / (K.two ? 1.9 : 1.1), 4, K.two ? 7 : 12), yp = y + 2.75, c = lerpColor(VS_HONEY, hi, 0.45); gnHang(E, 0.3, W - 0.3, y + ph + 0.06, 0.06, 0.95, b.model, 0.8);
    for (const e of [0.35, W - 0.35]) for (const o of [n0 - 0.1, n0 - dp]) vsPost(E, e, 0.16, y, yp, "slim", c, o); vsBar(E, 0.15, W - 0.15, yp, yp + 0.18, n0, c, n0 - 0.12, "ftu"); sbWall(E, 0.15, n0 - dp, W - 0.15, n0 - dp, 0, 1, yp, yp + 0.18, c); sbWall(E, 0.15, n0 - dp - 0.02, W - 0.15, n0 - dp - 0.02, 0, -1, yp, yp + 0.18, shade(c, 0.85));
    for (let i = 0; i < n; i++) { const t = 0.3 + (W - 0.6) * i / (n - 1); sbFlat(E, t - 0.07, t + 0.07, n0 - dp - 0.3, n0 + 0.35, yp + 0.2, c); const m = s.mark(); sbFlat(E, t - 0.07, t + 0.07, n0 - dp - 0.3, n0 + 0.35, yp + 0.19, shade(c, 0.7), -1); s.fineFrom(m); } gnHedge(E, 0.4, W * 0.62, yp + 0.2, 0.55, n0 + 0.2, n0 - 1.8, b.model + 3, K.two ? 1.6 : 1); const m = s.mark(); gnHang(E, 0.4, W * 0.55, yp + 0.24, n0 + 0.22, 0.9, b.model + 9, K.two ? 1.3 : 0.8, true); const e = sbRound((W * 0.62 - 0.4) / (K.two ? 1.6 : 1), 2), p = (W * 0.62 - 0.4) / e; for (let i = 0; i < e; i++) sbTri(E, [0.4 + p * i, n0 + 0.19, yp + 0.4], [0.4 + p * (i + 1), n0 + 0.19, yp + 0.4], [0.4 + p * (i + 0.5), n0 - 1.79, yp + 0.4], [0, 0, -1], 0x35683a); s.fineFrom(m);
  }
}

// ---- the old streets ---------------------------------------------------------------------------------------
type VsUpper = "shutters" | "louvres" | "loggia" | "oriel" | "triple" | "balcony" | "pilasters" | "arched";
interface VsOld { kind: VsRowSpec["kind"]; post: VsRowSpec["post"]; pitch: number; pw: number; up: VsUpper; head: VsHead }
// What a corner building's storeys keep afar: a tile of windows over each front, `n` across, which stands behind the wall
// that carries the near ones. Louvred storeys keep a band of the shutters' colour with their windows in it.
function vsSheet(K: VsKit, F: VsFace, y: number, fh: number, floors: number, n: number, round: boolean, boards: boolean) {
  const o = -0.045, a = F.c0 || F.j0 ? 0.03 : 0.012, z = F.L - (F.c1 || F.j1 ? 0.03 : 0.012), tile = round ? sbVar(FACADE.VICT_GRAND, 2) : FACADE.VICT_GRAND;
  if (!boards) { sbQ(F, a, z, o, y, y + fh * floors + 0.12, K.b.wall, tile, K.cell, n, 0, floors + 0.12 / fh); return; }
  for (let f = 0; f < floors; f++) { sbQ(F, a, z, o, y + fh * f, y + fh * f + 0.45, K.hi); sbQ(F, a, z, o, y + fh * f + 0.45, y + fh * (f + 1), K.sh, tile, K.cell, n, 0, 1); }
}
// A shop house: the covered way, the upper storeys `up` and the head.
function vsShopHouse(K: VsKit, o: VsOld, C: VsCut | null = null) {
  const { b, s, M, Mi, hi } = K, n = b.floors - 1, y1 = vsShopFloor(K, { gh: 4.3 + M(2) * 0.35, head: 3.4 + M(3) * 0.15, row: { kind: o.kind, post: o.post, pitch: o.pitch, pw: o.pw } }, C), fh = 3.3 + M(4) * 0.4 + (n === 1 ? 0.2 : 0), top = y1 + n * fh;
  let y = y1, m = n; const bayN = (F: SbFace) => (o.up === "louvres" ? sbRound(F.L / (((K.two ? 1.8 : 1.5) + M(12) * 0.4) * K.lean), 3) : sbRound(F.L / ((2.05 + M(10) * 0.7) * K.lean), F.which === 4 ? 1 : 2));
  if (o.up === "loggia" && n) { const deep = 1.35, rail = K.two ? 2 : [0, 2, 0, 1][Mi(5, 4)]; vsRow(K, { y0: y1, y1: y1 + fh, head: y1 + fh - 0.42, deep, kind: !K.two && M(6) < 0.6 ? "round" : "flat", post: "round", pitch: (K.two ? 2.6 : 1.75) + M(7) * 0.5, pw: 0.3, c: b.wall, back: M(8) < 0.5 ? "louvre" : "french", rail, railC: rail ? hi : SB_IRON, ends: 0.45 }, C); y += fh; m--; }
  if (m > 0) vsBox(K, y, top, b.wall, 0.06, C, K.R, m);
  if (!n) return top;
  const faces: VsFace[] = [...vsFaces(K, C), ...(C ? vsFacets(K, C) : [])], round = o.up === "arched" || o.up === "triple" || o.up === "loggia";
  if (K.two && m > 0) for (const F of faces) vsSheet(K, F, y, fh, m, F.which === 4 ? 1 : bayN(F), round, o.up === "louvres" && F.which !== 4);
  const near = s.mark(); for (const F of faces) {
    const L = F.L, slim = F.which === 4, bays = bayN(F), sash = Mi(11, 2);
    if (m > 0) vsSkin(F, 0, L, y, top, b.wall, b.mat);
    vsBar(F, 0, L, y1 - 0.12, y1 + 0.1, 0.16, hi, 0, "ftu");
    if (m <= 0) continue;
    if (slim) { if (L > 1) vsWindows(K, F, y, fh, m, { n: 1, w: 1.05, h: 2.1, sill: 0.6, kind: round ? 2 : sash, leaf: false }); else for (let f = 0; f < m; f++) sbPic(F, 0.12, L - 0.12, 0.02, y + fh * f + 0.7, y + fh * f + 2.6, SB_SASH, 0xffffff, K.cell, f); continue; }
    if (o.up === "louvres") vsLouvres(K, F, y, fh, m, bays);
    else if (o.up === "loggia") vsWindows(K, F, y, fh, m, { n: bays, w: 0.95, h: 1.5, sill: 0.9, kind: 0, leaf: !K.two && M(13) < 0.5 });
    else if (o.up === "arched") { vsWindows(K, F, y, fh, m, { n: bays, w: 1.15, h: 2.5, sill: 0.35, kind: 2, leaf: false }); if (b.mat === "tile" || M(14) < 0.5) for (let f = 0; f < m; f++) vsTiles(K, F, y + fh * (f + 1) - 0.5, 0.42); }
    else if (o.up === "pilasters") {
      const p = L / bays; for (let i = 0; i <= bays; i++) vsBar(F, Math.max(0, p * i - 0.19), Math.min(L, p * i + 0.19), y1 + 0.1, top - 0.4, 0.13, hi, 0, "fe"); vsWindows(K, F, y, fh, m, { n: bays, w: 1.05, h: 2.05, sill: 0.75, kind: sash, leaf: false, hood: true });
      for (let f = 0; f < m; f++) for (let i = 0; i < bays; i++) { const q = s.mark(); sbQ(F, p * (i + 0.5) - 0.5, p * (i + 0.5) + 0.5, 0.02, y + fh * f + 0.2, y + fh * f + 0.55, lerpColor(b.accent, b.wall, 0.35)); if (f) s.fineFrom(q); }
    } else if (o.up === "oriel") {
      const two = L > (K.two ? 13 : 8.5) && !(K.two && F.which), w = two ? 2.4 : Math.min(3.2, L * 0.52), at = two ? [L * 0.27, L * 0.73] : F.which ? [L / 2] : [L * (0.5 + (Mi(15, 3) - 1) * 0.13)];
      for (let f = 0; f < m; f++) { const hs = at.map((t) => { vsOriel(K, F, t, w, y + fh * f + 0.45, Math.min(2.4, fh - 1), K.sh); return t; }); const gaps = [[0, hs[0] - w / 2], [hs[hs.length - 1] + w / 2, L]]; if (two) gaps.push([hs[0] + w / 2, hs[1] - w / 2]); gaps.forEach(([a, z], i) => { if (z - a > 1.25) vsWindow(K, F, (a + z) / 2, 0.72, y + fh * f + 0.95, 1.7, sash, false, 11 + i, f); }); }
    } else if (o.up === "triple") {
      const g = Math.min(4.2, L * 0.62), t = L / 2; for (let f = 0; f < m; f++) { const yf = y + fh * f; if (F.which) { vsWindows(K, F, yf, fh, 1, { n: bays, w: 1.05, h: 2.3, sill: 0.4, kind: 2, leaf: false }); continue; } sbQ(F, t - g / 2 - 0.18, t + g / 2 + 0.18, 0.014, yf + 0.2, yf + fh - 0.3, lerpColor(b.wall, hi, 0.6)); vsWindows(K, F, yf, fh, 1, { n: 3, w: g / 3 - 0.12, h: fh - 0.75, sill: 0.3, kind: 2, leaf: false, t0: t - g / 2, t1: t + g / 2 }); vsBalcony(K, F, t - g / 2 - 0.25, t + g / 2 + 0.25, yf + 0.22, 0.65, 0, SB_IRON); }
      if (!F.which && L > 6.8) for (const e of [(t - g / 2) / 2, (L + t + g / 2) / 2]) for (let f = 0; f < m; f++) vsWindow(K, F, e, 0.62, y + fh * f + 1.0, 1.35, sash, false, 21, f);
    } else if (o.up === "balcony") {
      for (let f = 0; f < m; f++) { const yf = y + fh * f; vsWindows(K, F, yf, fh, 1, { n: bays, w: 1.05, h: 2.35, sill: 0.2, kind: K.two || M(16) < 0.5 ? 3 : 0, leaf: !K.two && M(16) >= 0.5 }); vsBalcony(K, F, 0.25, L - 0.25, yf + 0.16, 0.95, [0, 1, 0][Mi(17, 3)], M(18) < 0.5 ? SB_IRON : K.sh); }
    } else vsWindows(K, F, y, fh, m, { n: bays, w: 0.95 + M(19) * 0.2, h: 1.7 + M(20) * 0.45, sill: 0.7, kind: [0, 1, 3][Mi(21, 3)], leaf: Mi(21, 3) !== 2, hood: M(22) < 0.4 });
  }
  if (K.two) s.fineFrom(near);
  return top;
}
const VS_ARCADES: VsOld[] = [
  { kind: "round", post: "pier", pitch: 2.5, pw: 0.44, up: "shutters", head: "bow" }, { kind: "flat", post: "slim", pitch: 2.6, pw: 0.2, up: "louvres", head: "eave" }, { kind: "round", post: "pier", pitch: 3.6, pw: 0.6, up: "loggia", head: "balu" },
  { kind: "flat", post: "pier", pitch: 2.4, pw: 0.42, up: "oriel", head: "step" }, { kind: "seg", post: "pier", pitch: 3.4, pw: 0.5, up: "triple", head: "curl" }, { kind: "flat", post: "round", pitch: 2.2, pw: 0.34, up: "balcony", head: "hip" },
  { kind: "round", post: "round", pitch: 2, pw: 0.36, up: "shutters", head: "gable" }, { kind: "flat", post: "pier", pitch: 2.8, pw: 0.5, up: "pilasters", head: "garden" }, { kind: "round", post: "pier", pitch: 2.3, pw: 0.4, up: "arched", head: "horn" },
  { kind: "seg", post: "pier", pitch: 2.8, pw: 0.4, up: "louvres", head: "pedi" }, { kind: "flat", post: "twin", pitch: 2.7, pw: 0.4, up: "loggia", head: "eave" }, { kind: "round", post: "pier", pitch: 2.6, pw: 0.46, up: "arched", head: "twin" },
  { kind: "seg", post: "round", pitch: 2.4, pw: 0.36, up: "pilasters", head: "flat" }, { kind: "round", post: "pier", pitch: 9, pw: 0.7, up: "balcony", head: "curl" },
];
// A shop under rooms, over a covered way. One without the way has a pent roof of tiles over its window.
const vsArcadeshop: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), o = VS_ARCADES[K.Mi(1, VS_ARCADES.length)], top = vsShopHouse(K, o); vsHead(K, top, o.head);
  if (!K.D) for (const F of vsFaces(K)) vsPent(K, F, SB_LOW + 0.1);
};
// A strip of tiled roof along a wall over a shop, as far out as the street allows.
function vsPent(K: VsKit, F: SbFace, y: number, c = K.b.roof) {
  const o = Math.min(1.15, F.high), t0 = F.c0 ? -o : 0.012, t1 = F.L + (F.c1 ? o : -0.012); sbSlope(F, [t0, o, y + 0.1], [t1, o, y + 0.1], [t1, 0.02, y + 0.75], [t0, 0.02, y + 0.75], [0, 1, 1], c); sbQ(F, t0, t1, o, y, y + 0.1, K.hi); sbFlat(F, t0, t1, 0, o, y, shade(K.hi, 0.6), -1);
  const m = K.s.mark(); for (const [a, z, on] of [[t0, 0, F.c0], [F.L, t1, F.c1]] as const) if (on) sbSlope(F, [a, o, y + 0.08], [z, o, y + 0.08], [z, 0.02, y + 0.73], [a, 0.02, y + 0.73], [0, 0, -1], shade(c, 0.7)); for (const [t, d, end] of [[t0, -1, F.c0], [t1, 1, F.c1]] as const) if (!end) sbTri(F, [t, o, y], [t, 0, y], [t, 0, y + 0.74], [d, 0, 0], K.hi); K.s.fineFrom(m);
}

// A deep gallery on every floor, of iron or timber, under a wide roof or behind a tall false front.
const vsGalleryshop: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, w, hi, fr } = K, k = Mi(1, 7), iron = k === 0 || k === 4, D = K.D, n = b.floors - 1, pc = iron ? lerpColor(b.accent, SB_IRON, 0.35) : hi, pitch = [2.3, 2.9, 2.6, 3.3, 2.4, 3.8, 2.2][k], rail = [0, 1, 3, 1, 0, 2, 3][k], pw = iron ? 0.13 : 0.2;
  const spec = { post: (k === 5 ? "pier" : k === 6 ? "twin" : "slim") as VsRowSpec["post"], kind: (k === 5 ? "seg" : "flat") as VsRowSpec["kind"], pitch, pw: k === 5 ? 0.45 : k === 6 ? 0.36 : pw, valance: k === 1 || k === 6, railC: k === 5 ? b.wall : pc, ends: k === 4 ? Math.min(2.4, w * 0.2) : undefined };
  const y1 = vsShopFloor(K, { gh: 4.3, head: 3.55, row: { ...spec, c: k === 5 || k === 4 ? b.wall : hi } }), fh = 3.35 + M(2) * 0.3; let y = y1;
  for (let f = 0; f < n; f++) {
    if (D) vsRow(K, { ...spec, y0: y, y1: y + fh, head: y + fh - 0.4, deep: D, c: k === 5 || k === 4 ? b.wall : hi, back: k % 2 ? "louvre" : "french", rail, bc: b.wall });
    else {
      gnBody(b, s, R, y, y + fh, b.wall, fr, 0.06); for (const F of vsFaces(K)) { vsSkin(F, 0, F.L, y, y + fh, b.wall, b.mat); vsWindows(K, F, y, fh, 1, { n: sbRound(F.L / (2.2 * K.lean), 2), w: 1.1, h: 2.4, sill: 0.15, kind: k % 2 ? 3 : 0, leaf: k % 2 === 0 }); const o = Math.min(1.2, F.high); vsBalcony(K, F, 0, F.L, y + 0.14, o, rail, pc); const m = sbRound(F.L / pitch, 2); for (let i = 0; i <= m; i++) { const q = s.mark(); vsPost(F, 0.15 + (F.L - 0.3) * i / m, 0.12, y + 0.14, y + fh, "slim", pc, o - 0.04); if (i % 2) s.fineFrom(q); } if (f === n - 1 && k > 1 && k < 6) vsSlab(F, 0, F.L, y + fh - 0.12, y + fh + 0.09, 0, o + 0.1, hi); }
    }
    if (k === 4) for (const F of vsFaces(K)) if (D) for (const t of [1.2, F.L - 1.2]) if (F.L > 9) vsWindow(K, F, t, 0.85, y + 0.8, 1.8, 1, false, 3, f);
    y += fh;
  }
  const F = sbFace(b, s, R, 0), L = F.L, d = R.n1 - R.n0;
  if (k === 0) { const Q = vsHipped(K, R, y, 2.1 + L * 0.08, 0.95, 0.3); const c0 = (Q.a0 + Q.a1) / 2, yt = y + 2.2 + L * 0.08; sbBlock(b, s, c0 - 0.9, c0 + 0.9, (R.n0 + R.n1) / 2 - 0.9, (R.n0 + R.n1) / 2 + 0.9, yt, yt + 1.1, hi); vsCap(K, { a0: c0 - 1.15, a1: c0 + 1.15, n0: (R.n0 + R.n1) / 2 - 1.15, n1: (R.n0 + R.n1) / 2 + 1.15 }, yt + 1.1, 1); }
  else if (k === 1) {   // a gable over the middle bays of the eave
    vsEave(K, R, y, 2.5, 0.95); const g = Math.min(5, L * 0.5), a = L / 2 - g / 2; sbSlope(F, [a - 0.2, 0.9, y - 0.1], [L / 2, 0.9, y + g * 0.42], [L / 2, -d * 0.45, y + g * 0.42], [a - 0.2, -d * 0.1, y - 0.1], [-1, 0, 1], b.roof); sbSlope(F, [a + g + 0.2, 0.9, y - 0.1], [L / 2, 0.9, y + g * 0.42], [L / 2, -d * 0.45, y + g * 0.42], [a + g + 0.2, -d * 0.1, y - 0.1], [1, 0, 1], b.roof);
    sbTri(F, [a, 0.72, y - 0.1], [a + g, 0.72, y - 0.1], [L / 2, 0.72, y + g * 0.42 - 0.12], [0, 1, 0], hi); const m = s.mark(); for (const e of [-1, 1]) sbSlope(F, [L / 2 + e * (g / 2 + 0.2), 0.92, y - 0.1], [L / 2, 0.92, y + g * 0.42], [L / 2, 0.92, y + g * 0.42 - 0.24], [L / 2 + e * (g / 2 + 0.2), 0.92, y - 0.34], [0, 1, 0], K.sh); sbQ(F, L / 2 - 0.4, L / 2 + 0.4, 0.735, y + 0.2, y + g * 0.2, K.sh); s.fineFrom(m);
  } else if (k === 2 || k === 3) vsHead(K, y, k === 2 ? "step" : "bow"); else if (k === 4) vsHead(K, y, "balu"); else if (k === 5) vsHead(K, y, "gable");
  else vsHipped(K, R, y, 1.5, 0.95, 0.55);
};

// The corner's shop house: the covered way runs round both fronts, and the corner is cut off, rounded, or carries a turret.
const vsCornerarcade: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, E } = K, k = Mi(1, 7), end = (K.fr.includes(1) ? 0 : 1) as 0 | 1, room = E ? (end ? b.a1 - E.keep[1] : E.keep[0] - b.a0) : 3, want = Math.max(K.D + 0.15, [2.4, 3, 2.3, 3.4, 2.6, 2.2, 3][k]), n = [1, 3, 1, 4, 4, 1, 4][k];
  const C: VsCut | null = K.fr.length > 1 && room > K.D + 0.6 ? { end, r: Math.min(want, room - 0.35), n } : null;
  const O: VsOld = [{ kind: "round", post: "pier", pitch: 2.7, pw: 0.5, up: "shutters", head: "bow" }, { kind: "round", post: "round", pitch: 2.9, pw: 0.38, up: "loggia", head: "balu" }, { kind: "flat", post: "pier", pitch: 2.9, pw: 0.45, up: "pilasters", head: "flat" }, { kind: "flat", post: "round", pitch: 2.5, pw: 0.36, up: "balcony", head: "flat" },
    { kind: "seg", post: "pier", pitch: 3.3, pw: 0.5, up: "arched", head: "step" }, { kind: "round", post: "pier", pitch: 3, pw: 0.55, up: "louvres", head: "curl" }, { kind: "flat", post: "slim", pitch: 2.4, pw: 0.22, up: "oriel", head: "garden" }][k] as VsOld;
  const top = vsShopHouse(K, O, C); vsHead(K, top, O.head, C);
  if (!K.D) for (const F of [...vsFaces(K, C), ...(C ? vsFacets(K, C) : [])]) vsSlab(F, 0, F.L, SB_LOW + 0.02, SB_LOW + 0.2, 0, 1.0, hi);
  const F = sbFace(b, s, R, 0), r = C?.r ?? 2.2, tc = end ? F.L - r : r, turret = k === 0 || k === 1 || k === 4 || k === 5;
  if (turret && C) {   // the turret stands back a little from the cut, its windows round it and over the head of the walls beside it
    const q = r * (k === 1 ? 0.92 : 0.8), up = k === 1 ? 1.4 : [1.2, 0, 0, 0, 1.85, 1.75][k] * Math.min(1.35, Math.max(0.75, F.L / 7)) + 0.15, h = up + 1.85 + M(30), sides = k === 0 || k === 5 ? 4 : 6, a0 = Math.PI / sides, e = sides === 4 ? r * 0.9 : q, y0 = top + 0.02, [x, z] = sbPt(F, tc, -r), turn = sides === 4 ? Math.PI / 4 : 0;
    for (let i = 0; i < sides; i++) { const a = a0 + Math.PI * 2 * i / sides, g = a + Math.PI * 2 / sides, P = (u: number, d = 0): [number, number] => [tc + Math.cos(u) * (e + d), -r + Math.sin(u) * (e + d)], p = P(a), v = P(g), m = (a + g) / 2; sbWall(F, ...p, ...v, Math.cos(m), Math.sin(m), y0, y0 + h, b.wall); const W = Math.hypot(v[0] - p[0], v[1] - p[1]), f = Math.min(0.3, 0.5 * (1 - 1 / W)), L = (j: number, o: number): [number, number] => [p[0] + (v[0] - p[0]) * j + Math.cos(m) * o, p[1] + (v[1] - p[1]) * j + Math.sin(m) * o]; { const w = s.mark(); sbWall(F, ...L(f, 0.02), ...L(1 - f, 0.02), Math.cos(m), Math.sin(m), y0 + up, y0 + h - 0.35, b.wall, SB_ARCHED[0], SB_ARCHED[1] / 128, 52 / 128, 1 - 113 / 128, 103 / 128); if (k === 1) s.fineFrom(w); } }
    { const c = s.mark(); s.tubeSeg(x, y0 + h + 0.12, z, e + 0.22, 0.26, hi, sides, 0, 0, turn); s.fineFrom(c); }
    if (k === 1) s.lathe("vsdome", VS_DOME, x, y0 + h + 0.25, z, e + 0.05, e * 0.95, b.roof, sides, turn); else s.cone(x, y0 + h + 0.25 + (k === 4 ? 1.6 : 0.9), z, e + 0.3, k === 4 ? 3.2 : 1.8, b.roof, sides, 0, turn);
    const m = s.mark(); s.cone(x, y0 + h + (k === 1 ? e : k === 4 ? 3.4 : 2) + 0.7, z, 0.12, 1.3, hi, 4); s.fineFrom(m);
  } else if (k === 3 && C) {   // a drum of open columns
    const [x, z] = sbPt(F, tc, -r), m = s.mark(); for (let i = 0; i < 6; i++) { const g = Math.PI * 2 * i / 6, [px, pz] = sbPt(F, tc + Math.cos(g) * r * 0.72, -r + Math.sin(g) * r * 0.72); s.tubeSeg(px, top + 1.5, pz, 0.15, 2.4, hi, 3); } s.fineFrom(m);
    s.tubeSeg(x, top + 1.5, z, r * 0.4, 2.4, VS_PANE, 5); s.tubeSeg(x, top + 0.2, z, r * 0.86, 0.45, hi, 6); s.lathe("vsfloor", [[1, 0], [0, 0]], x, top + 0.425, z, r * 0.86, 1, shade(hi, 0.9), 6); s.tubeSeg(x, top + 2.82, z, r * 0.95, 0.28, hi, 6); s.lathe("vsdisc", [[0, 0], [1, 0]], x, top + 2.69, z, r * 0.95, 1, shade(hi, 0.7), 6); s.lathe("vsdome", VS_DOME, x, top + 2.95, z, r * 0.95, r * 0.55, b.roof, 6);
  }
};
const VS_DOME = [[1, 0], [0.84, 0.54], [0.45, 0.89], [0, 1]] as const;

// ---- the new harbour ---------------------------------------------------------------------------------------
// Sun screens over windows, from t0 to t1, whose glass is `rec` back: 0 an egg-crate, 1 upright fins, 2 pierced blocks, 3 slanted blades, 4 sliding panels, 5 deep hoods, 6 level blades.
function vsScreen(K: VsKit, F: SbFace, t0: number, t1: number, y0: number, fh: number, floors: number, kind: number, rec: number, c: number, ac: number) {
  const { s, b, M, Mi } = K, L = t1 - t0, y1 = y0 + fh * floors, win: readonly [number, number, number] = [sbVar(FACADE.OFFICE, 3), 2, 126], n0 = sbRound(L / 3, 1);
  if (kind === 2) {
    sbQ(F, t0 + 0.02, t1 - 0.02, -0.03, y0, y1, shade(c, 0.8)); { const m = s.mark(); sbQ(F, t0, t1, 0, y0, y1, c); s.fineFrom(m); }   // (afar, one sheet in the tone the holes give it)
    const p = (L > 9 || floors > 2 ? 0.95 : 0.72) * (K.two ? 1.5 : 1), n = sbRound(L / p, 3, 20), m = sbRound((y1 - y0 - 0.4) / p, 3, 9), u = L / n, v = (y1 - y0 - 0.4) / m, lozenge = Mi(1, 9) === 8, from = s.mark();
    for (let j = 0; j < m; j++) { if (j % 2) sbQ(F, t0 + 0.1, t1 - 0.1, 0.012, y0 + 0.2 + v * j, y0 + 0.2 + v * (j + 1), shade(c, 0.9)); } const far = s.mark(); s.fineFrom(from);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (lozenge && (i + j) % 2) continue; const x = t0 + u * (i + 0.5), y = y0 + 0.2 + v * (j + 0.5), h = 0.3 * Math.min(u, v); if (lozenge) sbSlope(F, [x - h * 1.4, 0.026, y], [x, 0.026, y - h * 1.4], [x + h * 1.4, 0.026, y], [x, 0.026, y + h * 1.4], [0, 1, 0], shade(b.wall, 0.42)); else sbQ(F, x - h, x + h, 0.026, y - h, y + h, shade(b.wall, 0.42)); }
    s.fineFrom(far); return;
  }
  for (let i = 0; i < n0; i++) sbStrip(F, t0 + L * i / n0, t0 + L * (i + 1) / n0, -rec + 0.035, y0, fh, floors, ...win, lerpColor(b.wall, VS_WHITE, 0.3), K.cell + i);
  if (kind === 0) {
    const n = sbRound(L / (1.5 + M(32) * 0.5), 2, 12); for (let i = 0; i <= n; i++) { const t = Math.max(t0 + 0.06, Math.min(t1 - 0.06, t0 + L * i / n)); sbQ(F, t - 0.06, t + 0.06, 0, y0, y1, c); const m = s.mark(); sbWall(F, t - 0.06, -rec, t - 0.06, 0, -1, 0, y0, y1, shade(c, 0.88)); sbWall(F, t + 0.06, -rec, t + 0.06, 0, 1, 0, y0, y1, shade(c, 0.88)); s.fineFrom(m); }
    const m = floors * 2; for (let j = 0; j <= m; j++) { const y = Math.min(y1 - 0.12, y0 + (y1 - y0) * j / m), q = s.mark(); sbQ(F, t0, t1, -0.014, y, y + 0.12, c); if (j % 2) s.fineFrom(q); const f = s.mark(); sbFlat(F, t0, t1, -rec, -0.014, y + 0.12, shade(c, 0.95)); sbFlat(F, t0, t1, -rec, -0.014, y, shade(c, 0.62), -1); s.fineFrom(f); }
  } else if (kind === 1) { const n = sbRound(L / 0.95, 3, 18); for (let i = 0; i <= n; i++) { const t = Math.max(t0 + 0.05, Math.min(t1 - 0.05, t0 + L * i / n)), f = s.mark(); sbQ(F, t - 0.05, t + 0.05, 0, y0, y1, c); if (i % 2) s.fineFrom(f); const m = s.mark(); sbWall(F, t - 0.05, -rec, t - 0.05, 0, -1, 0, y0, y1, shade(ac, 0.95)); sbWall(F, t + 0.05, -rec, t + 0.05, 0, 1, 0, y0, y1, ac); s.fineFrom(m); } }
  else if (kind === 3) { const n = sbRound(L / 0.85, 3, 18), p = L / n; for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const e = f % 2 ? 1 : -1, a = t0 + p * (i + (e > 0 ? 0.2 : 0.8)); sbWall(F, a, -rec * 0.9, a + e * p * 0.55, 0, -e, 1, y0 + fh * f + 0.12, y0 + fh * (f + 1) - 0.12, (i + f) % 4 === 0 ? ac : c); } for (let f = 0; f <= floors; f++) { const y = Math.min(y1 - 0.16, y0 + fh * f - 0.08); sbQ(F, t0, t1, 0.012, y, y + 0.16, c); } }
  else if (kind === 6) { const m = sbRound((y1 - y0) / 0.55, 3, 16); for (let j = 0; j < m; j++) { const y = y0 + (y1 - y0) * (j + 0.3) / m, f = s.mark(); sbSlope(F, [t0, 0, y], [t1, 0, y], [t1, -rec * 0.5, y + 0.3], [t0, -rec * 0.5, y + 0.3], [0, 1, 1], c); if (j % 2) s.fineFrom(f); } const n = sbRound(L / 3.4, 1); for (let i = 1; i < n; i++) sbQ(F, t0 + L * i / n - 0.09, t0 + L * i / n + 0.09, 0.012, y0, y1, c); }
  else if (kind === 4) { const n = sbRound(L / 1.5, 2, 14), p = L / n; for (let f = 0; f < floors; f++) { for (let i = 0; i < n; i++) { const q = (i * 5 + f * 3 + b.model) % 7; if (q % 2) continue; sbQ(F, t0 + p * i + 0.03, t0 + p * (i + 1) - 0.03, -0.05, y0 + fh * f + 0.2, y0 + fh * (f + 1) - 0.08, q === 0 ? ac : q === 2 ? lerpColor(ac, VS_WHITE, 0.45) : c); } } for (let f = 0; f <= floors; f++) { const y = Math.min(y1 - 0.2, y0 + fh * f); vsBar(F, t0 + 0.021, t1 - 0.021, y, y + 0.2, 0.03, c, -rec, "ftu"); } }
  else for (let f = 0; f < floors; f++) { sbQ(F, t0, t1, 0, y0 + fh * f, y0 + fh * f + 0.95, c); const m = s.mark(); sbFlat(F, t0, t1, -rec, 0, y0 + fh * f + 0.95, c); s.fineFrom(m); vsSlab(F, t0, t1, y0 + fh * (f + 1) - 0.42, y0 + fh * (f + 1) - 0.24, -rec, Math.min(0.75, F.high), c); sbQ(F, t0, t1, -0.02, y0 + fh * (f + 1) - 0.24, y0 + fh * (f + 1), c); }
}
// The ends of an upper front whose middle stands back: a wall `e` wide at each.
function vsEnds(F: SbFace, e0: number, e1: number, y0: number, y1: number, rec: number, c: number) { for (const [a, z, d] of [[0, e0, 1], [F.L - e1, F.L, -1]]) { if (z - a < 0.02) continue; const m = F.s.mark(); sbQ(F, a, z, 0, y0, y1, c); const t = d > 0 ? z : a, m1 = z - a < 0.4 ? m : F.s.mark(); if (d > 0 ? F.c0 : F.c1) sbWall(F, t - d * 0.012, -rec, t - d * 0.012, 0, -d, 0, y0, y1, shade(c, 0.8)); sbWall(F, t, -rec, t, 0, d, 0, y0, y1, shade(c, 0.85)); F.s.fineFrom(m1); if (!(d > 0 ? F.c0 : F.c1)) { const u = d > 0 ? 0.004 : F.L - 0.004; sbWall(F, u, -rec - 0.05, u, 0, -d, 0, y0, y1, c); } } }
// A flat roof slab floating over a gap of shade, on short posts, over R at y.
function vsFloat(K: VsKit, R: SbRect, y: number, gap: number, th: number, over: number, c: number, tilt = 0) {
  const { b, s } = K, F = sbFace(b, s, R, 0), D = R.n1 - R.n0, o = Math.min(over, F.high), t0 = F.c0 ? -o : 0.012, t1 = F.L + (F.c1 ? o : -0.012), y0 = y + gap, P = (t: number, e: number, h: number): SbP3 => [t, e, y0 + h + (tilt * (e + D)) / (D + o)];
  sbSlope(F, P(t0, o, th), P(t1, o, th), P(t1, -D, th), P(t0, -D, th), [0, 0, 1], shade(c, 0.97)); sbQ(F, t0, t1, o, y0 + tilt, y0 + tilt + th, c); sbSlope(F, P(t0, o, 0), P(t1, o, 0), P(t1, -D, 0), P(t0, -D, 0), [0, 0, -1], shade(K.sky, 0.8));
  const m = s.mark(); for (const [t, d] of [[t0, -1], [t1, 1]]) sbSlope(F, P(t, o, 0), P(t, -D, 0), P(t, -D, th), P(t, o, th), [d, 0, 0], shade(c, 0.94)); const n = sbRound(F.L / 3.4, 2); for (let i = 0; i <= n; i++) vsPost(F, 0.25 + (F.L - 0.5) * i / n, 0.13, y, y0 + tilt, "slim", c, -0.15); s.fineFrom(m);
}
// A row of n shells or folds along t0..t1, as an outline for vsProfile: 0 barrels, 1 folds, 2 waves, 3 upturned wings.
function vsShells(t0: number, t1: number, y: number, h: number, n: number, kind: number): [number, number][] {
  const p = (t1 - t0) / n, out: [number, number][] = kind === 2 ? [] : [[t0, y + (kind === 3 ? h : 0)]];
  if (kind === 2) { const m = n * 6; for (let i = 0; i <= m; i++) out.push([t0 + (t1 - t0) * i / m, y + h * (0.5 - 0.5 * Math.cos(Math.PI * 2 * i / 6))]); return out; }
  for (let i = 0; i < n; i++) { const a = t0 + p * i; if (kind === 0) out.push(...vsBow(a, a + p, y, h, n > 2 ? 4 : 6).slice(1)); else if (kind === 1) out.push([a + p / 2, y + h], [a + p, y]); else out.push([a + p / 2, y], [a + p, y + h]); }
  return out;
}
// A shop of the harbour's rebuilding: glass under a slab, screened storeys, and a roof that floats, folds or curves.
const vsSunshop: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr } = K, k = Mi(1, 9), n = b.floors - 1, gh = n ? 4.3 : 4.6, c = b.wall, rec = 0.5, F0 = sbFace(b, s, R, 0), D = R.n1 - R.n0;
  const y1 = vsShopFloor(K, { gh, head: 3.5, row: { post: k % 3 === 0 ? "round" : "slim", pitch: 4.2, pw: k % 3 === 0 ? 0.3 : 0.18, back: "glass", c: hi, mat: "stucco", railC: hi }, base: { pitch: 4, pier: 0.22, fill: () => "shop", c: hi } }), fh = 3.3 + M(2) * 0.2, top = y1 + n * fh, screen = [0, 2, 3, 5, 1, 4, 6, 0, 2][k], ac = k % 2 ? b.accent : lerpColor(b.accent, VS_WHITE, 0.3);
  for (const F of vsFaces(K)) vsSlab(F, 0, F.L, SB_LOW + 0.05, SB_LOW + 0.24, 0, n && k % 2 ? 1.2 : 0.8, hi);
  if (n) {
    gnBody(b, s, R, y1, top, c, fr, rec + 0.035, FACADE.PUNCHED, n);
    for (const F of vsFaces(K)) {
      const L = F.L, solid = (k === 1 || k === 4 || k === 7) && L > 8, e0 = solid ? L * 0.3 : 0.22, e1 = 0.22; vsEnds(F, e0, e1, y1, top, rec, solid ? (k === 4 ? lerpColor(b.accent, c, 0.25) : c) : c); vsBar(F, 0, L, top - 0.3, top + 0.045, 0.05, hi, -rec, "ft"); sbQ(F, e0, L - e1, 0.014, y1 - 0.02, y1 + 0.25, hi); { const m = s.mark(); sbFlat(F, e0, L - e1, -rec - 0.04, 0.014, y1 + 0.25, hi); s.fineFrom(m); }
      if (solid && k === 7) gnCreeper(F, 0.25, e0 - 0.2, y1 + 0.02, top - 0.4, 0.02, b.model, 1);
      if (solid && k === 1) { const m = s.mark(); for (let f = 0; f < n; f++) sbPic(F, e0 / 2 - 0.5, e0 / 2 + 0.5, 0.02, y1 + fh * f + 1, y1 + fh * f + 2.6, SB_TWO, 0xffffff, K.cell, f); s.fineFrom(m); }
      vsScreen(K, F, e0, L - e1, y1 + 0.25, fh - 0.55 / n, n, screen, rec, hi, ac); if (screen !== 2) vsPast(F, 0.22, rec + 0.035, -rec + 0.03, y1 + 0.25, top - 0.3, c);
    }
  }
  const sh = sbRound(F0.L / (K.two ? 5 : 3.6), 2, 6), P = R, roof = lerpColor(hi, b.roof, 0.12);
  if (k === 1 || k === 5) { vsFlatRoof(K, P, top, 0); vsProfile(F0, D - 0.3, vsShells(0.02, F0.L - 0.02, top + 0.25, k === 1 ? 1.15 : 1.35, k === 1 ? sh : sbRound(F0.L / 2.6, 3, 8), k === 1 ? 0 : 1), top, { over: 0.85, th: 0.17, c: roof, edge: hi, fill: VS_PANE, set: 0.5 }); }
  else if (k === 8) { vsFlatRoof(K, P, top, 0); vsProfile(F0, D - 0.3, vsShells(0.02, F0.L - 0.02, top + 0.35, 1.1, 1, 3), top, { over: 0.85, th: 0.2, c: roof, edge: hi, fill: VS_PANE, set: 0.5 }); }
  else if (k === 2 || k === 7) { vsFlatRoof(K, P, top, 0.35, c); vsFloat(K, { ...R, n1: R.n0 + D * 0.62 }, top + 0.35, 0.9, 0.2, 0.85, hi); }
  else if (k === 3) { vsFlatRoof(K, P, top, 0); vsFloat(K, R, top, 0.3, 0.2, 0.85, hi, 1.1);   // (its walls reach up to the tilted slab)
    const q = shade(c, 0.7), at = (e: number) => top + 0.32 + 1.1 * (e + D) / (D + Math.min(0.85, F0.high)), l = F0.L - 0.014; sbQ(F0, 0.014, l, -0.6, top, at(-0.6), q); sbWall(F0, 0.014, -D, l, -D, 0, -1, top, at(-D), q); for (const [t, d] of [[0.014, -1], [l, 1]]) sbSlope(F0, [t, -0.6, top], [t, -D, top], [t, -D, at(-D)], [t, -0.6, at(-0.6)], [d, 0, 0], q); }
  else if (k === 6) { vsFlatRoof(K, P, top, 0.7, c); const m = s.mark(); gnHang(F0, 0.3, F0.L - 0.3, top + 0.74, 0.07, 0.8, b.model); s.fineFrom(m); gnHedge(F0, 0.2, F0.L - 0.2, top + 0.7, 0.7, 0.02, -0.5, b.model + 1); }
  else { vsFlatRoof(K, P, top, 0.7, c); const L = F0.L, a = L * 0.62; vsBar(F0, a, a + Math.min(2.6, L * 0.24), top + 0.02, top + 2.7, 0.06, k === 4 ? b.accent : c, -0.45, "febtu"); }   // a flat panel standing over the roof
  if (k === 0 || k === 4 || k === 6) sbRoofTop(b, s, R, top, rnd, { units: 1 });
};

// ---- the working waterfront ------------------------------------------------------------------------------
// The market hall. Its ground floor is a row of tall arches or square openings, and its model picks the roof.
const vsFishmarket: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr, w } = K, k = Mi(1, 7), arch = k !== 4 && k !== 5, two = b.floors > 1, gh = two ? 4.6 : 5.3, head = two ? 3.75 : 4.2, D = R.n1 - R.n0, F0 = sbFace(b, s, R, 0), L = F0.L, c = b.wall;
  const y1 = vsShopFloor(K, { gh, head, row: { kind: arch ? "round" : "flat", pitch: 3.4 + M(2) * 0.8, pw: 0.6, back: "shop" }, base: { arch, pitch: 3.5 + M(2) * 0.9, pier: 0.62, fill: (i) => (["shop", "steel", "roller"] as const)[(i + b.model) % (arch ? 2 : 3)] } });
  let y = y1;
  if (two) {
    const fh = 3.6; gnBody(b, s, R, y, y + fh, c, fr, 0.06, FACADE.PUNCHED);
    for (const F of vsFaces(K)) { vsSkin(F, 0, F.L, y, y + fh, c, b.mat); vsBar(F, 0, F.L, y - 0.14, y + 0.12, 0.18, hi, 0, "ftu"); const n = sbRound(F.L / 2.6, 3), p = F.L / n; for (let i = 0; i < n; i++) { const t = p * (i + 0.5); if (arch) vsWindow(K, F, t, 1.3, y + 0.55, 2.4, 2, false, i); else sbPic(F, t - p / 2 + 0.2, t + p / 2 - 0.2, 0.02, y + 0.9, y + 2.9, VS_STEEL, 0xffffff, K.cell + i); } } y += fh;
  } else for (const F of vsFaces(K)) { vsBar(F, 0, F.L, y - 0.3, y - 0.05, 0.22, hi, 0, "ftu"); if (b.mat === "tile") vsTiles(K, F, y - 0.85, 0.42); }
  const lights = (P: SbRect, y0: number, h: number, sides: number[]) => { sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y0, y0 + h, hi); for (const q of sides) { const G = sbFace(b, s, P, q), n = sbRound(G.L / 3.2, 1); for (let i = 0; i < n; i++) sbPic(G, G.L * i / n + 0.12, G.L * (i + 1) / n - 0.12, 0.02, y0 + 0.25, y0 + h - 0.15, VS_STEEL, 0xffffff, K.cell + i); } };
  if (k === 0) {   // a nave under one great curve, between flat aisles
    vsFlatRoof(K, R, y, 0.6, c); const a = L * 0.2, z = L * 0.8, m = (a + z) / 2, r = Math.min(4.4, (z - a) * 0.36), G = sbFace(b, s, { ...R, n0: R.n0 + 0.012 }, 0); vsProfile(G, D - 0.4, [[a, y + 1.3], ...vsBow(a, z, y + 1.3, r, 8).slice(1)], y, { over: 0.45, th: 0.3, c: b.roof, edge: hi, fill: c });
    const q = (z - a) / 2 - 1, P = (i: number): SbP3 => [m - Math.cos(Math.PI * i / 6) * q, 0.03, y + 1.2 + Math.sin(Math.PI * i / 6) * (r - 1)]; for (let i = 0; i < 6; i++) sbTri(F0, [m, 0.03, y + 1.2], P(i), P(i + 1), [0, 1, 0], VS_PANE); const f = s.mark(); for (let i = 1; i < 6; i++) { const [t, , h] = P(i), d = Math.PI * i / 6; sbSlope(F0, [m - Math.sin(d) * 0.05, 0.045, y + 1.2], [m + Math.sin(d) * 0.05, 0.045, y + 1.2], [t + Math.sin(d) * 0.05, 0.045, h], [t - Math.sin(d) * 0.05, 0.045, h], [0, 1, 0], hi); } s.fineFrom(f);
  } else if (k === 1 || k === 6) {   // hipped tiles, a clerestory and a second roof over it
    const Q = vsHipped(K, R, y, 1.9, 0.9, 0.52), g = 0.26, P = { a0: Q.a0 + (Q.a1 - Q.a0) * g, a1: Q.a1 - (Q.a1 - Q.a0) * g, n0: Q.n0 + (Q.n1 - Q.n0) * g, n1: Q.n1 - (Q.n1 - Q.n0) * g }; lights(P, y + 2.05, 1.5, [0, 1, 2]); const e = 0.5, T = { a0: P.a0 - e, a1: P.a1 + e, n0: P.n0 - e, n1: P.n1 + e };
    vsCap(K, T, y + 3.55, k === 1 ? 1.9 : 2.6, k === 1 ? 0.25 : 0); if (k === 1) for (const F of vsFaces(K)) vsBar(F, F.L * 0.3, F.L * 0.7, y - 0.3, y + 0.05, 0.2, hi, 0, "f");
  } else if (k === 2) {   // gables side by side
    const n = sbRound(w / 5.5, 2, 4), p = L / n, h = Math.min(2.6, p * 0.42); vsProfile(F0, D, vsShells(0.01, L - 0.01, y, h, n, 1), y - 0.2, { over: 0.5, th: 0.22, c: b.roof, edge: hi, fill: c }); for (let i = 0; i < n; i++) { const t = p * (i + 0.5), [r, yo] = [0.5, y + h * 0.4]; for (let j = 0; j < 6; j++) { const u = (q: number): SbP3 => [t + Math.cos(Math.PI * q / 3) * r, 0.02, yo + Math.sin(Math.PI * q / 3) * r]; sbTri(F0, [t, 0.02, yo], u(j), u(j + 1), [0, 1, 0], i % 2 ? VS_PANE : K.sh); } }
    for (const q of [1, 2]) if (fr.includes(q)) vsBar(sbFace(b, s, R, q), 0, D, y - 0.1, y + 0.1, 0.3, hi, 0, "ftu");
  } else if (k === 3) {   // a tiled roof between two short towers, over a shaped gable
    const tw = Math.min(3.2, L * 0.17), g = Math.min(6, L * 0.36), a = L / 2 - g / 2; vsEave(K, R, y, 2.6, 0.9, c, [[tw, a], [a + g, L - tw]]); for (const a of [R.a0, R.a1 - tw]) { const P = { a0: a, a1: a + tw, n0: R.n0, n1: R.n0 + tw }; sbBlock(b, s, P.a0 + 0.012, P.a1 - 0.012, P.n0 - 0.02, P.n1, y - 0.6, y + 2.5, c); const G = sbFace(b, s, { ...P, n0: P.n0 - 0.02 }, 0); G.c0 = G.c1 = true; sbPic(G, tw / 2 - 0.5, tw / 2 + 0.5, 0.02, y + 0.4, y + 2.2, SB_ARCHED, c, 3); vsCap(K, { a0: P.a0 + 0.012, a1: P.a1 - 0.012, n0: P.n0 - 0.3, n1: P.n1 + 0.2 }, y + 2.5, 1.5); }
    vsShape(F0, [[a, y + 0.6], [a + g * 0.12, y + 0.7], [a + g * 0.2, y + 1.5], [a + g * 0.34, y + 1.8], [a + g * 0.5, y + 2.5], [a + g * 0.66, y + 1.8], [a + g * 0.8, y + 1.5], [a + g * 0.88, y + 0.7], [a + g, y + 0.6]], y - 0.6, c, hi, 0.03, 0.5);
  } else if (k === 4) { vsFlatRoof(K, R, y, 0.5, c); lights({ a0: R.a0 + 0.6, a1: R.a1 - 0.6, n0: R.n0 + 1, n1: R.n1 - 1 }, y + 0.02, 1.7, fr); vsFloat(K, R, y + 1.72, 0.02, 0.28, 0.86, hi); }   // remodelled: a slab over a band of light
  else {   // one wide gable with a monitor along its ridge
    const h = Math.min(3, L * 0.17), m = L / 2, e = L * 0.16, ym = y + h * 0.7; vsProfile(F0, D, [[0.01, y], [m - e, ym], [m - e, ym + 1.3], [m, ym + 1.3 + e * 0.35], [m + e, ym + 1.3], [m + e, ym], [L - 0.01, y]], y - 0.2, { over: 0.5, th: 0.22, c: b.roof, edge: hi, fill: c, step: VS_PANE }); for (const x of [-0.5, 0.5]) sbPic(F0, m + x * e - e * 0.42, m + x * e + e * 0.42, 0.02, ym + 0.05, ym + 1.1, VS_STEEL, 0xffffff, 3); const n = 3; for (let i = 0; i < n; i++) sbPic(F0, m - e * 1.5 + e * i + 0.12, m - e * 0.5 + e * i - 0.12, 0.02, y + 0.15, y + Math.min(1.5, h * 0.55), VS_STEEL, 0xffffff, i);
  }
};

// The net loft, boat shed or chandlery: wide doors, a hoist, and a roof that shows its shape.
const vsSailmaker: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr, sh } = K, k = Mi(1, 7), n = b.floors - 1, F0 = sbFace(b, s, R, 0), L = F0.L, D = R.n1 - R.n0, c = b.wall, fh = 3.1 + M(2) * 0.3;
  const y1 = vsShopFloor(K, { gh: 4.2, head: 3.4, row: { post: "slim", pw: 0.26, pitch: 3, valance: k === 4 }, base: { pitch: 3.6, pier: 0.5, fill: (i) => (b.shop ? "oldshop" : (i + b.model) % 2 ? "roller" : "steel") } });
  const low = k === 3, tall = low ? { ...R, a1: R.a0 + (R.a1 - R.a0) * 0.52 } : R, top = y1 + n * fh, flip = low && M(5) < 0.5, T = flip ? { ...R, a0: R.a1 - (R.a1 - R.a0) * 0.52 } : tall, ylow = y1 + Math.max(0, n - 1) * fh;
  const loft = (F: SbFace, t: number, y: number, h: number) => { const m = s.mark(); sbQ(F, t - 0.9, t + 0.9, 0.015, y, y + h, hi); s.fineFrom(m); sbQ(F, t - 0.78, t - 0.02, 0.03, y + 0.08, y + h - 0.12, sh); sbQ(F, t + 0.02, t + 0.78, 0.03, y + 0.08, y + h - 0.12, shade(sh, 0.88)); };
  const hoist = (F: SbFace, t: number, y: number) => { const o = Math.min(1.1, F.high); vsBar(F, t - 0.09, t + 0.09, y, y + 0.22, o, shade(sh, 0.8)); const m = s.mark(); sbQ(F, t - 0.02, t + 0.02, o - 0.1, y - 1.3, y, SB_IRON); sbQ(F, t - 0.12, t + 0.12, o - 0.1, y - 1.5, y - 1.3, SB_IRON); s.fineFrom(m); };
  const front = (F: SbFace, y: number, floors: number, mid: boolean) => { vsSkin(F, 0, F.L, y, y + floors * fh, c, b.mat); vsBar(F, 0, F.L, y - 0.1, y + 0.1, 0.1, hi, 0, "ftu"); for (const t of [0, F.L]) vsBar(F, Math.max(0, t - 0.2), Math.min(F.L, t + 0.2), y, y + floors * fh, (F as VsFace).plain ? 0.035 : 0.08, hi, 0, "f");
    const g = F.L / 2, side = (g - 1.2) > 1.3; for (let f = 0; f < floors; f++) { const yf = y + fh * f; if (mid) { loft(F, g, yf + 0.12, 2.35); if (side) for (const [a, z] of [[0.3, g - 1.1], [g + 1.1, F.L - 0.3]]) vsWindows(K, F, yf, fh, 1, { n: sbRound((z - a) / 2, 1), w: 1, h: 1.45, sill: 0.95, kind: f % 2 ? 0 : 1, leaf: false, t0: a, t1: z }); } else vsWindows(K, F, yf, fh, 1, { n: sbRound(F.L / 2.4, 1), w: 1.25, h: 1.35, sill: 1, kind: 0, leaf: M(6) < 0.4 }); } };
  if (n > 0) {
    if (k === 4 && K.D) { for (let f = 0; f < n; f++) vsRow(K, { y0: y1 + fh * f, y1: y1 + fh * (f + 1), head: y1 + fh * (f + 1) - 0.35, deep: K.D, kind: "flat", post: "slim", pitch: 2.4, pw: 0.2, c: hi, back: "louvre", bc: c, rail: 1, railC: sh, valance: false }); }
    else if (low) { gnBody(b, s, T, y1, top, c, [0, ...fr.filter((q) => (flip ? q === 2 : q === 1))]); const U = flip ? { ...R, a1: T.a0 } : { ...R, a0: T.a1 }; if (ylow > y1) gnBody(b, s, U, y1, ylow, c, [0, ...fr.filter((q) => (flip ? q === 1 : q === 2))]); for (const q of fr) { const a = q === 0 || (flip ? q === 2 : q === 1), z = q === 0 || !a; if (a) front(sbFace(b, s, T, q), y1, n, q === 0); if (z && ylow > y1) front(sbFace(b, s, U, q), y1, n - 1, false); } }
    else { gnBody(b, s, R, y1, top, c, fr, 0.06, FACADE.PUNCHED, n); for (const F of vsFaces(K)) front(F, y1, n, F.which === 0); }
  }
  const e0 = 0.01, e1 = L - 0.01, m = L / 2, roof: VsRoof = { over: 0.8, th: 0.22, c: b.roof, edge: hi, fill: c }, h = Math.min(3.4, L * 0.24), yb = top - 0.25;
  if (k === 0) { vsProfile(F0, D, [[e0, top], [m, top + h], [e1, top]], yb, roof); hoist(F0, m, top + h * 0.55); sbPic(F0, m - 0.55, m + 0.55, 0.02, top - 0.1, top + Math.min(1.3, h * 0.45), SB_CASE, 0xffffff, 2); }
  else if (k === 1) { const e = L * 0.2, ym = top + h * 0.6; vsProfile(F0, D, [[e0, top], [m - e, ym], [m - e, ym + 1.15], [m, ym + 1.15 + e * 0.4], [m + e, ym + 1.15], [m + e, ym], [e1, top]], yb, { ...roof, step: VS_PANE }); sbPic(F0, m - e * 0.75, m + e * 0.75, 0.02, ym, ym + 0.95, VS_STEEL, 0xffffff, 1); hoist(F0, m, top + 0.05); }
  else if (k === 2) { vsProfile(F0, D, [[e0, top], ...vsBow(e0, e1, top, h * 1.05, 8).slice(1)], yb, roof); hoist(F0, m, top + 0.25); const r = Math.min(1.1, h * 0.35), y = top + h * 0.5 + 0.1; for (let j = 0; j < 6; j++) { const u = (q: number): SbP3 => [m + Math.cos(Math.PI * q / 6) * r * 1.3, 0.02, y + Math.sin(Math.PI * q / 6) * r]; sbTri(F0, [m, 0.02, y], u(j), u(j + 1), [0, 1, 0], VS_PANE); } }
  else if (low) {
    const G = sbFace(b, s, T, 0), W = G.L, hg = W * 0.42; G.c0 = !flip && F0.c0; G.c1 = flip && F0.c1; vsProfile(G, D, [[0.01, top], [W / 2, top + hg], [W - 0.01, top]], yb, roof); hoist(G, W / 2, top + hg * 0.45); const U = flip ? { ...R, a1: T.a0 } : { ...R, a0: T.a1 }, H = sbFace(b, s, U, 0); H.c0 = flip && F0.c0; H.c1 = !flip && F0.c1;
    if (n > 0) { const x0 = 0.012, x1 = H.L - 0.012, hs = 1.5; vsProfile(H, D, flip ? [[x0, ylow + 0.1], [x1, ylow + hs]] : [[x0, ylow + hs], [x1, ylow + 0.1]], ylow, { ...roof, over: 0.6 }); } else vsFlatRoof(K, U, ylow, 0.4);
  } else if (k === 4) vsEave(K, R, top, Math.min(3, D * 0.2), 0.95); else if (k === 5) { vsHead(K, top, "step"); hoist(F0, m, top + 0.1); }
  else { const g = sbRound(L / 5, 2, 3); vsProfile(F0, D, vsShells(0.01, L - 0.01, top, L / g * 0.45, g, 1), yb, roof); for (let i = 0; i < g; i++) { const t = L * (i + 0.5) / g; sbQ(F0, t - 0.42, t + 0.42, 0.03, top + 0.15, top + Math.min(1.2, L / g * 0.22), sh); } }
};

// The ice works and the fish trade's cold stores: blank white walls that are modelled by ribs, panels and steps, a stair window and a loading gallery.
const vsColdstore: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr, w } = K, k = Mi(1, 7), n = b.floors, gh = 4.4, fh = 3.4, c = b.wall, D = R.n1 - R.n0, F0 = sbFace(b, s, R, 0), L = F0.L, right = b.door - b.a0 < w / 2, tw = Math.min(3.4, Math.max(2.4, L * 0.17)), top = SB_G + gh + (n - 1) * fh, y1 = SB_G + gh;
  gnGround(b, s, R, SB_G, y1, c, fr, 0.36); for (const F of vsFaces(K)) { vsBase(K, F, { y1, head: 3.4, pitch: 4 + M(2), pier: 0.7, rec: 0.3, c: k === 5 ? lerpColor(b.accent, c, 0.35) : c, entry: "plain", fill: (i, m) => (F.which && i % 2 ? "window" : i === m - 1 && M(3) < 0.5 ? "steel" : "roller") }); vsSlab(F, 0, F.L, SB_LOW + 0.05, SB_LOW + 0.27, 0, 1.15, hi); }
  const split = k === 1 && L > 11, tall = split ? (right ? { ...R, a0: R.a0 + L * 0.42 } : { ...R, a1: R.a1 - L * 0.42 }) : R, up = n - 1 + (split ? 1 : 0), yt = y1 + up * fh, stripe = lerpColor(b.accent, VS_WHITE, 0.15);
  const vents = (F: SbFace, t0: number, t1: number, y: number) => { const m = s.mark(), q = sbRound((t1 - t0) / 1.6, 1, 10); for (let i = 0; i < q; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / q; sbQ(F, t - 0.26, t + 0.26, 0.02, y, y + 0.32, shade(c, 0.5)); } s.fineFrom(m); };
  // The stair window: a tall strip of panes in a pale frame.
  const stair = (F: SbFace, t: number, y0: number, y2: number, o = 0) => { sbQ(F, t - 0.62, t + 0.62, o + 0.015, y0 - 0.12, y2 + 0.12, hi); const q = Math.max(1, Math.round((y2 - y0) / 1.5)); sbStrip(F, t - 0.48, t + 0.48, o + 0.03, y0, (y2 - y0) / q, q, sbVar(FACADE.CURTAIN, 1), 4, 60, 0xffffff, K.cell); };
  if (up > 0) {
    if (split) { gnBody(b, s, tall, y1, yt, c, [0, right ? 1 : 2, ...fr.filter((q) => q === (right ? 2 : 1))]); if (n > 1) gnBody(b, s, right ? { ...R, a1: tall.a0 } : { ...R, a0: tall.a1 }, y1, top, c, [0, ...fr.filter((q) => q === (right ? 1 : 2))]); } else gnBody(b, s, R, y1, yt, c, fr, k === 3 ? 0.26 : 0.06);
    for (const F of split ? [sbFace(b, s, tall, 0), sbFace(b, s, tall, right ? 1 : 2), ...fr.filter((q) => q === (right ? 2 : 1)).map((q) => sbFace(b, s, tall, q))] : vsFaces(K)) {
      const W = F.L, st = right ? W - tw / 2 : tw / 2, ribs = (t0: number, t1: number, p: number, rw: number, out: number, col: number) => { const q = sbRound((t1 - t0) / p, 2, 16); for (let i = 0; i <= q; i++) { const t = t0 + rw / 2 + (t1 - t0 - rw) * i / q, m = s.mark(); vsBar(F, t - rw / 2, t + rw / 2, y1 + 0.3, yt + 0.3, out, col, 0, "fet"); if (i % 2 && q > 7) s.fineFrom(m); } };
      if (k !== 3) sbQ(F, 0, W, 0, y1, yt, c);
      if (k === 0 || k === 4) ribs(F.which ? 0.1 : right ? 0.1 : tw + 0.2, F.which ? W - 0.1 : right ? W - tw - 0.2 : W - 0.1, k ? 2.4 : 1.25, k ? 0.42 : 0.26, k ? 0.3 : 0.2, hi);
      if (split) { for (let f = 1; f <= up; f++) vsBar(F, 0, W, y1 + fh * f - 0.55, y1 + fh * f - 0.42, 0.07, shade(c, 0.85), 0, "fu"); vents(F, 0.8, W - 0.8, yt - 1.15); if (!F.which) { sbQ(F, 0.02, W - 0.02, 0.014, yt - 2.6, yt - 1.6, stripe); if (W > 5) stair(F, right ? W - 1.6 : 1.6, y1 + 0.5, yt - 3); } }
      if (k === 2) { for (const h of [0.5, 1.5]) vsBar(F, 0, W, yt - 0.1 - h, yt + 0.25 - h, 0.12, stripe, 0, "ftu"); vents(F, F.which ? 0.6 : right ? 0.6 : tw + 0.6, F.which ? W - 0.6 : right ? W - tw - 0.6 : W - 0.6, y1 + 0.9); const q = sbRound(W / 4, 2, 6); for (let i = 1; i < q; i++) { const m = s.mark(); sbQ(F, W * i / q - 0.05, W * i / q + 0.05, 0.013, y1, yt - 1.7, shade(c, 0.84)); s.fineFrom(m); } }
      if (k === 3) { const q = sbRound(W / (K.two ? 4.8 : 3.6), 2, 7), p = W / q; sbQ(F, 0, W, -0.2, y1, yt, shade(c, 0.88)); for (let i = 0; i < q; i++) { const a = p * i + 0.3, z = p * (i + 1) - 0.3, r = 0.9; sbArch(F, a, z, yt - 0.5 - r, r, yt - 0.5, 0, c, K.two ? 4 : 5); sbQ(F, p * i, a, 0, y1, yt, c); sbQ(F, z, p * (i + 1), 0, y1, yt, c); sbQ(F, a, z, 0, yt - 0.5, yt, c); const m = s.mark(); sbWall(F, a, -0.2, a, 0, 1, 0, y1, yt - 1.2, shade(c, 0.8)); sbWall(F, z, -0.2, z, 0, -1, 0, y1, yt - 1.2, shade(c, 0.8)); s.fineFrom(m); const f = s.mark(); sbQ(F, (a + z) / 2 - 0.3, (a + z) / 2 + 0.3, -0.185, yt - 1.9, yt - 1.4, shade(c, 0.5)); s.fineFrom(f); } }
      if (k === 5) { const q = sbRound(W / 2.3, 2, 11), m = up * 2; for (let j = 0; j < m; j++) for (let i = 0; i < q; i++) { if ((i + j) % 2) continue; const u = W / q, v = (yt - y1 - 0.4) / m; sbSlope(F, [u * i + 0.1, 0.02, y1 + 0.2 + v * j], [u * (i + 1) - 0.1, 0.02, y1 + 0.2 + v * j], [u * (i + 1) - 0.1, 0.16, y1 + 0.2 + v * (j + 1)], [u * i + 0.1, 0.16, y1 + 0.2 + v * (j + 1)], [0, 1, -0.2], lerpColor(shade(c, 0.9), stripe, 0.12)); const f = s.mark(); sbFlat(F, u * i + 0.1, u * (i + 1) - 0.1, 0, 0.16, y1 + 0.2 + v * (j + 1), hi); s.fineFrom(f); } }
      if (k === 6) { for (let f = 0; f < up; f++) { const y = y1 + fh * f; sbQ(F, 0.5, W - 0.5, 0.014, y + 1.9, y + 2.9, shade(c, 0.55)); for (let j = 0; j < 3; j++) vsBar(F, 0.4, W - 0.4, y + 1.92 + j * 0.34, y + 2.08 + j * 0.34, 0.24, hi, 0, "fu"); } }
      if (!F.which && !split && k !== 3 && k !== 5 && k !== 0 && k !== 6) stair(F, st, y1 + 0.4, yt - (k === 2 ? 1.9 : 0.8));
    }
    if (!split) vsFlatRoof(K, R, yt, k === 0 ? 0.15 : 0.6, c); else { const Q = tall; vsFlatRoof(K, Q, yt, 0.6, c); vsFlatRoof(K, right ? { ...R, a1: tall.a0 } : { ...R, a0: tall.a1 }, top, 0.5, c); const G = sbFace(b, s, right ? { ...R, a1: tall.a0 } : { ...R, a0: tall.a1 }, 0); if (n > 1) { sbQ(G, 0, G.L, 0, y1, top, c); for (let f = 0; f < n - 1; f++) { sbPic(G, 0.6, G.L - 0.6, 0.02, y1 + fh * f + 1.1, y1 + fh * f + 2.5, SB_FOUR, 0xffffff, K.cell, f); vsBar(G, 0.5, G.L - 0.5, y1 + fh * f + 2.55, y1 + fh * f + 2.7, 0.7, hi); } } for (const q of fr) if (q === (right ? 1 : 2)) { const H = sbFace(b, s, right ? { ...R, a1: tall.a0 } : { ...R, a0: tall.a1 }, q); sbQ(H, 0, H.L, 0, y1, top, c); vents(H, 1, H.L - 1, top - 1.2); } }
  }
  const y = yt;
  if (k === 0) { const a = right ? L - tw - (F0.c1 ? 0 : 0.034) : F0.c0 ? 0 : 0.034; vsBar(F0, a, a + tw, SB_LOW + 0.3, y + 2.6, 0.3, c, -tw, "fet"); sbWall(F0, a + 0.02, -tw, a + tw - 0.02, -tw, 0, -1, y, y + 2.6, c); stair(F0, a + tw / 2, y1 + 0.5, y + 1.7, 0.3); for (const F of vsFaces(K)) { const own = !F.which; vsBar(F, own && !right ? a + tw : 0, own && right ? a : F.L, y + 0.15, y + 0.55, 0.28, hi, -0.3); } }   // (the cornice ends at the tower)
  if (k === 3) for (const F of vsFaces(K)) vsBar(F, 0, F.L, y + 0.5, y + 0.75, 0.2, hi, -0.2);
  if (k === 4) { const P = { a0: R.a0 + 0.034, a1: R.a1 - 0.034, n0: R.n0 + 1.2, n1: R.n1 - 0.5 }, G = sbFace(b, s, P, 0); G.high = 1; vsProfile(G, P.n1 - P.n0, [[0, y + 0.7], ...vsBow(0, G.L, y + 0.7, Math.min(2.6, G.L * 0.16), 8).slice(1)], y, { over: 0.4, th: 0.22, c: lerpColor(hi, b.roof, 0.25), edge: hi, fill: stripe }); }
  if (k === 5) { const a = right ? L * 0.06 : L * 0.94 - tw; vsBar(F0, a, a + tw, y + 0.02, y + 2.9, 0.05, b.accent, -tw, "fet"); sbWall(F0, a, -tw, a + tw, -tw, 0, -1, y, y + 2.9, b.accent); }
  if (k === 6) { for (const a of [0.24, 0.5, 0.76]) { const [x, z] = sbPt(F0, L * a, -D * 0.35), r = Math.min(1.25, L * 0.08); s.tubeSeg(x, y + 1.15, z, r, 2.3, hi, 8); s.cone(x, y + 2.65, z, r * 1.08, 0.7, stripe, 8); } }   // the ice works' cooling drums
  if (k === 2 || split) sbRoofTop(b, s, split ? tall : R, y, rnd, { house: true, units: 2 });
};

// ---- halls under shells -----------------------------------------------------------------------------------
// A showroom or ferry hall: glass from floor to roof, under thin concrete that is all its architecture.
const vsShellhall: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr } = K, k = Mi(1, 8), two = b.floors > 1, gh = 4.5, y1 = SB_G + gh, D = R.n1 - R.n0, F0 = sbFace(b, s, R, 0), L = F0.L, c = b.wall, ac = lerpColor(b.accent, VS_WHITE, 0.15), roof = lerpColor(c, VS_WHITE, 0.35), edge = lerpColor(hi, VS_WHITE, 0.4);
  vsShopFloor(K, { gh, head: 3.6, row: { post: "round", pw: 0.3, pitch: 5, back: "glass", c: hi, mat: "stucco" }, base: { pitch: 4.2, pier: 0.2, c: hi, fill: () => (b.shop ? "shop" : "lobby") } });
  for (const F of vsFaces(K)) { sbQ(F, 0, F.L, 0.014, SB_LOW + 0.1, y1, k % 2 ? ac : hi); }
  let y = y1; if (two) { const fh = 3.7; gnBody(b, s, R, y, y + fh, c, fr, 0.4, FACADE.PUNCHED); for (const F of vsFaces(K)) { vsEnds(F, 0.3, 0.3, y, y + fh, 0.38, hi); const n = sbRound(F.L / 3.4, 2), p = (F.L - 0.6) / n; for (let i = 0; i < n; i++) sbPic(F, 0.3 + p * i, 0.3 + p * (i + 1), -0.38, y, y + fh, SB_GLASS4, 0xffffff, K.cell + i); const m = s.mark(); for (let i = 1; i < n; i++) vsPost(F, 0.3 + p * i, 0.14, y, y + fh, "slim", hi, 0); s.fineFrom(m); vsRail(K, F, 0.3, F.L - 0.3, -0.05, y, M(5) < 0.5 ? 4 : 2, hi); vsBar(F, 0, F.L, y + fh - 0.2, y + fh + 0.02, 0.03, hi, -0.4, "fu"); } y += fh; }
  const pane = VS_PANE, o: VsRoof = { over: 0.86, th: 0.32, c: roof, edge, fill: pane, set: 0.45 }, D1 = D - 0.2, bars = (n: number, top: (t: number) => number) => { const m = s.mark(); for (let i = 1; i < n; i++) { const t = L * i / n, h = top(t) - 0.25; if (h > y + 0.2) sbQ(F0, t - 0.05, t + 0.05, -0.43, y, h, hi); } s.fineFrom(m); };
  sbFlat(F0, 0, L, -D, 0, y + 0.01, shade(c, 0.8));
  const under = (P: [number, number][]) => (t: number) => { for (let i = 0; i + 1 < P.length; i++) if (t >= P[i][0] && t <= P[i + 1][0] && P[i + 1][0] > P[i][0]) return P[i][1] + (P[i + 1][1] - P[i][1]) * (t - P[i][0]) / (P[i + 1][0] - P[i][0]); return y; };
  if (k === 0 || k === 1 || k === 6) { const n = k === 0 ? sbRound(L / 5, 2, 5) : k === 1 ? sbRound(L / 3.4, 3, 8) : sbRound(L / 7, 1, 3), P = vsShells(0.02, L - 0.02, y + 0.3, k === 0 ? 2.5 : k === 1 ? 2.4 : 2.1, n, k === 0 ? 0 : k === 1 ? 1 : 2); vsProfile(F0, D1, P, y, o); bars(sbRound(L / 1.7, 3, 14), under(P)); }
  else if (k === 2) { const P: [number, number][] = [[0.02, y + 0.25], ...vsBow(0.02, L - 0.02, y + 0.25, Math.min(4.6, L * 0.26), 8).slice(1)]; vsProfile(F0, D1, P, y, o); bars(sbRound(L / 1.9, 3, 12), under(P)); }   // one great barrel
  else if (k === 3 || k === 7) {   // a saddle: high at two corners and low at the others (7: high in front, with its middle low)
    const N = 5, h = 3, z = (t: number, e: number) => { const u = t / L * 2 - 1, v = -e / D * 2 - 1; return y + 0.5 + (k === 3 ? h * (0.5 - 0.5 * u * v * (M(6) < 0.5 ? 1 : -1)) : h * Math.max(0, 0.18 + 0.62 * u * u - 0.35 * v)); }, ov = Math.min(0.86, F0.high);
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const p = (a: number, q: number, d = 0): SbP3 => { const t = 0.02 + (L - 0.04) * a / N, e = ov - (D1 + ov) * q / 4; return [t, e, z(t, Math.min(0, e)) + d]; }; sbSlope(F0, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), [0, 0, 1], (i + j) % 2 ? roof : shade(roof, 0.97));
      if (!j) { sbSlope(F0, p(i, 0, -0.22), p(i + 1, 0, -0.22), p(i + 1, 0), p(i, 0), [0, 1, 0], edge); const a = p(i, 0, -0.22), q = p(i + 1, 0, -0.22); sbSlope(F0, [a[0], -0.45, y], [q[0], -0.45, y], [q[0], -0.45, q[2]], [a[0], -0.45, a[2]], [0, 1, 0], pane); const m = s.mark(); sbSlope(F0, a, q, [q[0], -0.45, q[2]], [a[0], -0.45, a[2]], [0, 0, -1], shade(edge, 0.65)); s.fineFrom(m); }
      if (j === 3) { const a = p(i, 4), q = p(i + 1, 4), m = s.mark(); sbSlope(F0, [a[0], a[1], y], [q[0], q[1], y], q, a, [0, -1, 0], c); s.fineFrom(m); } }
    for (const [t, d] of [[0.02, -1], [L - 0.02, 1]]) for (let j = 0; j < 4; j++) { const e = (q: number) => ov - (D1 + ov) * q / 4, a = Math.min(-0.45, e(j)), q = e(j + 1); sbSlope(F0, [t, a, y], [t, q, y], [t, q, z(t, q)], [t, a, z(t, a)], [d, 0, 0], c); } bars(sbRound(L / 1.8, 3, 12), (t) => z(t, 0) - 0.1);
  } else {   // umbrellas on single stems (4: square dishes, 5: round mushrooms), over a glass wall
    const n = sbRound(L / 5.2, 2, 5), p = L / n, h = 1.35; sbQ(F0, 0.05, L - 0.05, -0.9, y, y + h, pane); const P = { a0: R.a0 + 0.05, a1: R.a1 - 0.05, n0: R.n0 + 0.92, n1: R.n1 - 0.2 }; gnBody(b, s, P, y, y + h - 0.05, c, []); sbFlat(F0, 0.05, L - 0.05, -D + 0.2, -0.92, y + h - 0.04, shade(roof, 0.8)); { const m = s.mark(); for (let i = 1; i < n * 3; i++) sbQ(F0, L * i / (n * 3) - 0.05, L * i / (n * 3) + 0.05, -0.885, y, y + h, hi); s.fineFrom(m); }
    const ov = Math.min(0.86, F0.high), rows = 2, q = Math.min(p, (D + ov) / 2);
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const t = p * (i + 0.5), e = ov - q * (j + 0.5), hw = p / 2 - 0.05, hd = q / 2 - 0.05, dy = (i + j) % 2 ? 0.45 : 0, yt = y + h + 0.75 + dy, [x, z] = sbPt(F0, t, e);
      if (k === 4) { const Cn: SbP3[] = [[t - hw, e + hd, yt], [t + hw, e + hd, yt], [t + hw, e - hd, yt], [t - hw, e - hd, yt]], m: SbP3 = [t, e, yt - 1.15]; for (let g = 0; g < 4; g++) { const u = Cn[g], v = Cn[(g + 1) % 4], ho: SbP3 = [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]][g] as unknown as SbP3; if (j && g !== 0) continue; const f = s.mark(); sbTri(F0, u, v, m, [ho[0], ho[1], -1], shade(edge, g ? 0.8 : 0.72)); sbSlope(F0, u, v, [v[0], v[1], v[2] + 0.16], [u[0], u[1], u[2] + 0.16], ho, edge); if (g || j) s.fineFrom(f); } sbFlat(F0, t - hw, t + hw, e - hd, e + hd, yt + 0.16, roof); }
      else { const r = Math.min(hw, hd) * 1.02, d = r * 0.69; sbQ(F0, t - r * 0.95, t + r * 0.95, e, yt - 0.13, yt + 0.13, edge); sbFlat(F0, t - d, t + d, e - d, e + d, yt + 0.13, edge); const f = s.mark(); s.cyl(x, yt, z, r, 0.3, edge, 8); if (!j) s.lathe("vsstem", VS_STEM, x, yt - 1.4, z, r * 0.62, 1.3, shade(edge, 0.82), 5); s.fineFrom(f); }   // (afar a dish is an edge and a top)
      if (!j) { sbQ(F0, t - 0.12, t + 0.12, e, y, yt - 1, edge); const g = s.mark(); s.tubeSeg(x, (y + yt) / 2 - 0.5, z, 0.16, yt - y - 1, edge, 6); s.fineFrom(g); }
    }
  }
};
const VS_STEM = [[0.2, 0], [0.42, 0.7], [1, 1]] as const;

// ---- the green years -------------------------------------------------------------------------------------
// A storey of glass at the front line, with its frames and the slab over it. `t0`..`t1` and `o` place it on the face.
function vsGlassy(K: VsKit, F: SbFace, t0: number, t1: number, y: number, h: number, o: number, frame: number, pitch = 2.6) {
  const n = sbRound((t1 - t0) / (pitch * (K.two ? 1.8 : 1)), 1), p = (t1 - t0) / n; sbQ(F, t0 + 0.01, t1 - 0.01, o - 0.013, y, y + h, 0xffffff, sbVar(FACADE.CURTAIN, 3), K.cell, n, 1 - 104 / 128, 104 / 128);
  const m = K.s.mark(); for (let i = 0; i < n; i++) sbPic(F, t0 + p * i, t0 + p * (i + 1), o, y, y + h, (i + K.b.model) % 3 ? SB_GLASS : SB_GLASS4, 0xffffff, K.cell + i, Math.round(y));
  for (let i = 0; i <= n; i++) { const t = Math.max(t0 + 0.05, Math.min(t1 - 0.05, t0 + p * i)); sbQ(F, t - 0.05, t + 0.05, o + 0.05, y, y + h, frame); } K.s.fineFrom(m);
}
// Upright timber fins in front of glass.
function vsFins(K: VsKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, every = 0.8) {
  const { s } = K, n = sbRound((t1 - t0) / every, 2, 22); o1 = Math.min(o1, F.high);
  for (let i = 0; i <= n; i++) { const t = t0 + 0.08 + (t1 - t0 - 0.16) * i / n, m = s.mark(); sbQ(F, t - 0.06, t + 0.06, o1, y0, y1, c); if (i % 2) s.fineFrom(m); const f = s.mark(); sbWall(F, t - 0.06, o0, t - 0.06, o1, -1, 0, y0, y1, shade(c, 0.85)); sbWall(F, t + 0.06, o0, t + 0.06, o1, 1, 0, y0, y1, shade(c, 0.85)); s.fineFrom(f); }
}
// The front edge of a planted roof or terrace over R: its white edge, a lawn, a hedge and leaves over the edge.
function vsGreen(K: VsKit, R: SbRect, y: number, trees: number, o: { h?: number; hang?: number; edge?: number; out?: number; faces?: number[] } = {}) {
  const { b, s, hi } = K, out = o.out ?? 0.14, faces = o.faces ?? K.fr; { const m = s.mark(); gnLawn(b, s, R, y, trees, o.h ?? 2.6, b.model); s.fineFrom(m + 6 + 78 * 2); }
  for (const q of faces) { const F = sbFace(b, s, R, q); vsBar(F, 0, F.L, y - 0.3, y + 0.22, out, o.edge ?? hi, -0.2, "fetu"); vsLeafBand(F, 0.2, F.L - 0.2, y + 0.2, 0.36, -0.09); const m = s.mark(); gnHedge(F, 0.2, F.L - 0.2, y + 0.2, 0.6, -0.04, -0.7, b.model + q, K.two ? 1.6 * K.lean : 1.1); if (o.hang) gnHang(F, 0.3, F.L - 0.3, y + 0.2, Math.min(out, F.high) + 0.03, o.hang, b.model + 5 + q, K.two ? 1.3 * K.lean : 0.9); s.fineFrom(m); }
  const m = s.mark(); for (const q of [1, 2, 3]) if (!faces.includes(q)) { const F = sbFace(b, s, R, q); sbQ(F, 0.01, F.L - 0.01, -0.018, y - 0.2, y + 0.22, hi); } s.fineFrom(m);   // (from under the wall's top, where the roof lies a little over it)
}
const vsGardenshop: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr, w } = K, k = Mi(1, 8), n = b.floors - 1, gh = 4.4, fh = 3.6, wood = b.mat === "wood" ? b.wall : lerpColor(VS_HONEY, b.wall, 0.25), c = lerpColor(b.wall, VS_WHITE, 0.4), D = R.n1 - R.n0, F0 = sbFace(b, s, R, 0), L = F0.L, rec = 0.45, y1 = SB_G + gh, top = y1 + n * fh;
  vsShopFloor(K, { gh, head: 3.55, row: { post: k % 2 ? "slim" : "pier", pw: k % 2 ? 0.2 : 0.3, pitch: 4, back: "glass", c: k % 2 ? hi : wood, mat: "stucco", railC: hi }, base: { pitch: 4.4, pier: 0.18, c: hi, fill: (i) => (i % 2 ? "lobby" : "shop") } });
  const floor = (P: SbRect, y: number, h: number, skin: (F: SbFace) => void) => { gnBody(b, s, P, y, y + h, c, fr, rec + 0.035, FACADE.PUNCHED); for (const q of fr) { const F = sbFace(b, s, P, q); vsEnds(F, 0.16, 0.16, y, y + h, rec, hi); vsGlassy(K, F, 0.16, F.L - 0.16, y, h, -rec, hi); vsPast(F, 0.16, rec + 0.035, -rec - 0.013, y, y + h, hi); skin(F); } };
  const slab = (P: SbRect, y: number, out = 0.35) => { for (const q of fr) { const F = sbFace(b, s, P, q); sbQ(F, 0.02, F.L - 0.02, Math.min(out, F.high) - 0.03, y - 0.17, y + 0.13, hi); vsBar(F, 0, F.L, y - 0.18, y + 0.14, out, hi, -rec); } };
  if (k === 0 || k === 5) {   // storeys of glass behind timber fins (5: only over part of the front, beside a green wall)
    for (let f = 0; f < n; f++) floor(R, y1 + fh * f, fh, () => {}); for (let f = 0; f < n; f++) slab(R, y1 + fh * f, 0.2);
    for (const F of vsFaces(K)) { if (!n) continue; if (k === 0) vsFins(K, F, 0, F.L, y1 + 0.14, top - 0.18, -0.05, 0.22, wood, 0.75 + M(2) * 0.3); else { const e = F.L * 0.36; vsFins(K, F, e, F.L, y1 + 0.14, top - 0.18, -0.05, 0.22, wood, 0.6); sbQ(F, 0.02, e, 0.02, y1 + 0.14, top - 0.18, 0x3a6a3c); gnCreeper(F, 0.05, e - 0.05, y1 + 0.14, top - 0.2, 0.05, b.model, 1.1); } }
    vsGreen(K, R, top + 0.14, sbRound(w / 5, 1, 4), { hang: k ? 1 : 0.6, out: 0.6 });
  } else if (k === 1) {   // terraces that step back, each with its garden
    let P = R; for (let f = 0; f < n; f++) { const y = y1 + fh * f, back = Math.min(2.4, D * 0.17), Q = { ...P, n0: P.n0 + back }; vsGreen(K, { ...P, n1: Q.n0 }, y + 0.14, f ? 1 : sbRound(w / 7, 1, 3), { h: 2.2, hang: 0.9, out: 0.3, faces: [0] }); if (f && K.two) sbFlat(F0, P.a0 - R.a0, P.a1 - R.a0, R.n0 - Q.n0, R.n0 - P.n0, y + 0.12, shade(hi, 0.65), -1); sbFlat(F0, 0.02, L - 0.02, R.n0 - Q.n0 - rec - 0.05, R.n0 - Q.n0 + 0.03, y + 0.17, hi); P = Q; floor(P, y, fh, (F) => { if (F.which) vsBar(F, 0, F.L, y - 0.1, y + 0.16, 0.05, hi, -rec); }); } vsGreen(K, P, top + 0.14, sbRound(w / 6, 1, 3), { hang: 0.8, out: 0.6 });
  } else if (k === 2 || k === 6) {   // a green wall that leans out (2) or back (6) over the shop
    const h = Math.max(2.2, n * fh), o = Math.min(0.84, F0.high), y2 = y1 + h; gnBody(b, s, R, y1, y2, c, [0, ...fr.slice(1)], k === 6 ? 2.1 : 0.06); const F = F0, [oa, oz] = k === 2 ? [0, o] : [0, -2], g = 0x35683a;
    sbSlope(F, [0.02, oa, y1], [L - 0.02, oa, y1], [L - 0.02, oz, y2], [0.02, oz, y2], [0, 1, 0], g); for (const [t, d] of [[0.02, -1], [L - 0.02, 1]]) sbSlope(F, [t, oa, y1], [t, oz, y2], [t, -2.2, y2], [t, -2.2, y1], [d, 0, 0], c);
    const cols = sbRound(L / 1.3, 3, 16), rows = Math.max(2, Math.round(h / 1.1)); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const r = K.M(70 + i * 7 + j * 31); if (r < 0.25) continue; const m = s.mark(), a = 0.06 + (L - 0.12) * i / cols, z = a + (L - 0.12) / cols, u = j / rows, v = (j + 1) / rows, O = (e: number) => oa + (oz - oa) * e + 0.03, Y = (e: number) => y1 + h * e; sbTri(F, [a, O(u), Y(u)], [z, O(u), Y(u)], [a + (z - a) * r, O(v), Y(v)], [0, 1, 0], [0x3f9a48, 0x6cb84c, 0x2c7a4c, 0x8cc458][Math.floor(r * 97) % 4]); if ((i + j) % 3) s.fineFrom(m); }
    const slot = L * 0.3, t0 = L * (M(3) < 0.5 ? 0.12 : 0.58); if (n) for (let f = 0; f < n; f++) { const u = (fh * f + 0.8) / h, v = (fh * f + 2.6) / h, O = (e: number) => oa + (oz - oa) * e, bo = (k === 2 ? O(v) : O(u)) + 0.12; vsBlockOn(F, t0, t0 + slot, y1 + h * u, y1 + h * v, bo, bo - 1.2, hi); sbPic(F, t0 + 0.12, t0 + slot - 0.12, bo + 0.015, y1 + h * u + 0.12, y1 + h * v - 0.12, SB_GLASS, 0xffffff, K.cell + f); }
    for (const q of fr) if (q) { const G = sbFace(b, s, R, q); sbSlope(G, [0, 0, y1], [G.L, 0, y1], [G.L, 0, y2], [k === 6 ? 2 : 0, 0, y2], [0, 1, 0], c); vsGlassy(K, G, 2.4, G.L - 0.6, y1 + 0.5, h - 1, 0.02, hi); if (k === 6) { const m = s.mark(); sbWall(G, G.L - 0.012, -2.16, G.L - 0.012, 0, 1, 0, y1, y2, c); s.fineFrom(m); } }
    const T = { ...R, n0: R.n0 + (k === 6 ? 2 : 0) }; vsGreen(K, T, y2, sbRound(w / 6, 1, 3), { hang: k === 2 ? 0.5 : 0 }); if (k === 2) { sbFlat(F, 0.02, L - 0.02, 0, o, y2 + 0.03, hi); vsBar(F, 0.03, L - 0.03, y2 - 0.12, y2 + 0.16, o + 0.02, hi, o - 0.1); }
  } else if (k === 3) {   // boxes pushed out and in, one over another
    for (let f = 0; f < n; f++) { const y = y1 + fh * f, odd = f % 2 === 0, sh = L * 0.18, right = M(4) < 0.5, P = { ...R, n0: R.n0 + (odd ? 0 : 1.6), a0: R.a0 + (odd !== right ? 0 : sh), a1: R.a1 - (odd !== right ? sh : 0) }; const F = sbFace(b, s, P, 0); gnBody(b, s, P, y, y + fh, odd ? wood : c, [0], rec + 0.035); F.c0 = F.c1 = false; const col = odd ? wood : hi; if (f) sbFlat(F, 0, F.L, P.n0 - P.n1, 0, y, shade(col, 0.62), -1); vsSkin(F, 0, F.L, y, y + 0.35, col, odd ? "wood" : "stucco"); vsSkin(F, 0, F.L, y + fh - 0.35, y + fh, col, odd ? "wood" : "stucco"); vsEnds(F, 0.35, 0.35, y + 0.35, y + fh - 0.35, rec, col); { const m = s.mark(); for (const [t, d] of [[0.004, -1], [F.L - 0.004, 1]]) for (const u of [y, y + fh - 0.35]) sbWall(F, t, -rec - 0.05, t, 0, d, 0, u, u + 0.35, col); s.fineFrom(m); } vsGlassy(K, F, 0.35, F.L - 0.35, y + 0.35, fh - 0.7, -rec, col); sbFlat(F, 0.35, F.L - 0.35, -rec, 0, y + 0.35, col); sbFlat(F, 0.35, F.L - 0.35, -rec, 0, y + fh - 0.35, shade(col, 0.65), -1);
      const G = { ...R, n1: P.n0 + 3, a0: odd !== right ? P.a1 : R.a0, a1: odd !== right ? R.a1 : P.a0 }; vsFlatRoof(K, R, y, 0); if (f) sbFlat(F0, 0, L, -D, 0, y + 0.008, shade(hi, 0.62), -1); gnLawn(b, s, G, y, 1, 2.6, b.model + f); const H = sbFace(b, s, G, 0); H.c0 = H.c1 = false; vsBar(H, 0, H.L, y - 0.05, y + 0.3, 0.05, hi, -0.2, "febtu"); gnHang(H, 0.2, H.L - 0.2, y + 0.3, 0.08, 0.9, b.model + f); for (const q of fr) if (q) { const Q = sbFace(b, s, { ...P }, q); vsGlassy(K, Q, 0.4, Q.L - 0.4, y + 0.4, fh - 0.8, 0.03, col); } }
    const l = n ? (n - 1) % 2 === 0 : true, right = M(4) < 0.5; vsGreen(K, n ? { ...R, n0: R.n0 + (l ? 0 : 1.6), a0: R.a0 + (l !== right ? 0 : L * 0.18), a1: R.a1 - (l !== right ? L * 0.18 : 0) } : R, top + 0.02, sbRound(w / 5, 1, 4), { hang: 0.7, faces: [0] });
  } else {   // a lawn on a slope: one plane of green from low in front to high behind (4), or a folded one (7)
    for (let f = 0; f < n; f++) floor(R, y1 + fh * f, fh, (F) => vsRail(K, F, 0.16, F.L - 0.16, -0.05, y1 + fh * f + 0.14, k === 4 ? 4 : 3, k === 4 ? hi : wood)); for (let f = 0; f <= n; f++) slab(R, y1 + fh * f, 0.3); vsFlatRoof(K, R, top, 0); const g = lerpColor(0x6cb84c, 0x3f9a48, M(5));
    if (k === 4) { const h = 2.8, up = M(6) < 0.5, P: [number, number][] = up ? [[0.01, top + 0.35], [L - 0.01, top + h]] : [[0.01, top + h], [L - 0.01, top + 0.35]]; vsProfile(F0, D, P, top, { over: 0.8, th: 0.26, c: g, edge: wood, fill: VS_PANE, set: 0.45 }); const at = (t: number) => P[0][1] + (P[1][1] - P[0][1]) * t / L; const trees = s.mark(); for (let i = 0; i < 3; i++) gnTree(b, s, R.a0 + L * (0.2 + 0.3 * i), R.n0 + 2 + 2.5 * (i % 2), at(L * (0.2 + 0.3 * i)), 1.9, b.model + i); s.fineFrom(trees + 78); const m = s.mark(), q = sbRound(L / 1.8, 2, 10); for (let i = 1; i < q; i++) sbQ(F0, L * i / q - 0.06, L * i / q + 0.06, -0.43, top, at(L * i / q) - 0.26, wood); s.fineFrom(m); }
    else { const q = sbRound(L / 5.5, 1, 4), P = vsShells(0.01, L - 0.01, top + 0.3, 1.9, q, 1); vsProfile(F0, D, P, top, { over: 0.8, th: 0.26, c: g, edge: wood, fill: VS_PANE, set: 0.45 }); gnHang(F0, 0.2, L * 0.2, top + 0.6, 0.83, 0.7, b.model); const m = s.mark(); for (let i = 0; i < q; i++) for (const e of [0.25, 0.5, 0.75]) sbQ(F0, L * (i + e) / q - 0.06, L * (i + e) / q + 0.06, -0.43, top, top + 0.05 + 1.9 * (1 - Math.abs(e - 0.5) * 2), wood); s.fineFrom(m); }
  }
};
// A box standing out of a face, from o0 back to o1: its front, ends, top and underside.
function vsBlockOn(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number) { sbQ(F, t0, t1, o0, y0, y1, c); sbWall(F, t0, o1, t0, o0, -1, 0, y0, y1, shade(c, 0.9)); sbWall(F, t1, o1, t1, o0, 1, 0, y0, y1, shade(c, 0.9)); sbFlat(F, t0, t1, o1, o0, y1, c); sbFlat(F, t0, t1, o1, o0, y0, shade(c, 0.6), -1); }

// Workshops and studios under roofs that take in the north light, behind screens and a strip of planting.
const vsWorkyard: SbDraw = (b, _g, s, rnd) => {
  const K = vsStart(b, s, rnd), { M, Mi, R, hi, fr, w } = K, k = Mi(1, 8), n = b.floors - 1, gh = 4.3, fh = 3.5, y1 = SB_G + gh, top = y1 + n * fh, D = R.n1 - R.n0, F0 = sbFace(b, s, R, 0), L = F0.L, rec = 0.4, wood = b.mat === "wood" ? b.wall : lerpColor(VS_HONEY, b.wall, 0.2), metal = lerpColor(b.wall, 0xdfe4e2, 0.45), c = b.mat === "wood" ? wood : metal, ac = b.accent;
  vsShopFloor(K, { gh, head: 3.5, row: { post: "slim", pw: 0.22, pitch: 3.8, back: "glass", c: hi, mat: "stucco" }, base: { pitch: 4, pier: 0.4, c: k % 2 ? hi : c, fill: (i) => (b.shop && i % 2 === 0 ? "shop" : i % 3 === 1 ? "roller" : "lobby") } });
  const cut = k === 3 && L > 11, ca = L * 0.36, cw = Math.min(4, L * 0.26), parts: SbRect[] = cut ? [{ ...R, a1: R.a0 + ca }, { ...R, a0: R.a0 + ca + cw }] : [R];
  const ribs = (F: SbFace, t0: number, t1: number, y0: number, y2: number, col: number, every = 0.6) => { const m = s.mark(), q = sbRound((t1 - t0) / every, 2, 22); for (let i = 1; i < q; i++) { const t = t0 + (t1 - t0) * i / q; sbQ(F, t - 0.05, t + 0.05, 0.016, y0, y2, shade(col, 0.86)); } s.fineFrom(m); };
  parts.forEach((P, pi) => {
    const own = fr.filter((q) => q === 0 || !cut || q === pi + 1), inner = cut ? [pi ? 1 : 2] : []; if (n) gnBody(b, s, P, y1, top, c, [...own, ...inner], rec + 0.035, FACADE.PUNCHED, n);
    for (const q of [...own, ...inner]) {
      const F: VsFace = sbFace(b, s, P, q), W = F.L; F.plain = K.two && q > 0; if (cut) { if (q === 0) { F.c0 = pi === 0 && F.c0; F.c1 = pi === 1 && F.c1; } } if (!n) continue; vsBar(F, 0, W, y1 - 0.12, y1 + 0.14, 0.08, hi, -rec, "ftu");
      for (let f = 0; f < n; f++) {
        const y = y1 + 0.14 + fh * f, h = fh - (f === n - 1 ? 0.14 : 0), style = inner.includes(q) ? 3 : [0, 1, 2, 3, 0, 2, 4, 3][k];
        if (style === 0) { const a = W * (0.12 + 0.5 * M(10 + f)), z = Math.min(W - 0.4, a + W * 0.4); sbQ(F, 0, a, 0, y, y + h, c); sbQ(F, z, W, 0, y, y + h, c); sbQ(F, a, z, 0, y, y + 0.7, c); sbQ(F, a, z, 0, y + h - 0.5, y + h, c); vsGlassy(K, F, a, z, y + 0.7, h - 1.2, -rec, hi, 2); const m = s.mark(); sbWall(F, a, -rec, a, 0, 1, 0, y + 0.7, y + h - 0.5, ac); sbWall(F, z, -rec, z, 0, -1, 0, y + 0.7, y + h - 0.5, ac); sbFlat(F, a, z, -rec, 0, y + 0.7, ac); sbFlat(F, a, z, -rec, 0, y + h - 0.5, shade(ac, 0.7), -1); s.fineFrom(m); ribs(F, 0, a, y, y + h, c); ribs(F, z, W, y, y + h, c); vsPast(F, 0, rec + 0.035, 0, y, y + h, c); if (!F.c0) sbWall(F, 0.004, -rec - 0.05, 0.004, 0, -1, 0, y, y + h, c); if (!F.c1) sbWall(F, W - 0.004, -rec - 0.05, W - 0.004, 0, 1, 0, y, y + h, c); }
        else if (style === 4) {   // tall slots of glass in a plain wall, each with one coloured reveal
          sbQ(F, 0, W, 0, y, y + h, c); vsEnds(F, 0.02, 0.02, y, y + h, rec, c); const q2 = sbRound(W / 2.3, 2, 10), p = W / q2; for (let i = 0; i < q2; i++) { const t = p * (i + 0.5) + (f % 2 ? 0.35 : -0.35); sbPic(F, t - 0.5, t + 0.5, 0.02, y + 0.35, y + h - 0.35, SB_GLASS4, 0xffffff, K.cell + i, f); sbQ(F, t + 0.5, t + 0.72, 0.02, y + 0.35, y + h - 0.35, ac); }
        } else { vsEnds(F, 0.2, 0.2, y, y + h, rec, hi); vsGlassy(K, F, 0.2, W - 0.2, y, h, -rec, hi, cut && n > 1 ? (K.two && inner.includes(q) ? 9 : 3.8) : 2.6); if (!inner.includes(q)) vsPast(F, 0.2, rec + 0.035, -rec - 0.013, y, y + h, hi); if (style === 1) { const q2 = sbRound((W - 0.4) / 1.6, 2, 14), p = (W - 0.4) / q2; for (let i = 0; i < q2; i++) if ((i * 3 + f * 2 + b.model) % 5 < 3) sbQ(F, 0.2 + p * i + 0.03, 0.2 + p * (i + 1) - 0.03, 0, y + 0.1, y + h - 0.12, (i + f) % 6 === 0 ? ac : (i + f) % 2 ? wood : hi); } else if (style === 2) { const q2 = 5; for (let i = 0; i < q2; i++) { const ys = y + 0.25 + (h - 0.4) * i / q2; sbQ(F, 0.07, W - 0.07, 0.03, ys + 0.01, ys + 0.14, wood); const m = s.mark(); vsBar(F, 0.05, W - 0.05, y + 0.25 + (h - 0.4) * i / q2, y + 0.4 + (h - 0.4) * i / q2, 0.1, wood, -0.06, K.two ? "f" : "fu"); if (i % 2) s.fineFrom(m); } } else vsRail(K, F, 0.2, W - 0.2, -0.04, y, n > 1 && (K.two ? f : f % 2 || inner.includes(q)) ? 2 : 4, hi); if (!cut) sbQ(F, 0.02, W - 0.02, 0.09, y + h - 0.09, y + h + 0.09, hi); vsBar(F, 0, W, y + h - 0.1, y + h + 0.1, 0.12, hi, -rec, "ftu"); }
      }
    }
  });
  if (cut) { const G = { ...R, a0: R.a0 + ca, a1: R.a0 + ca + cw, n1: R.n0 + D * 0.7 }; gnLawn(b, s, G, y1, 0, 2, b.model); const H = sbFace(b, s, G, 0); H.c0 = H.c1 = false; vsBar(H, 0, H.L, y1 - 0.1, y1 + 0.4, 0.05, hi, -0.2, "fetu"); gnHang(H, 0.1, H.L - 0.1, y1 + 0.4, 0.08, 0.9, b.model); gnTree(b, s, (G.a0 + G.a1) / 2, R.n0 + 2, y1, Math.min(6.5, 3 + n * 2), b.model); if (n) gnBody(b, s, { ...G, n0: G.n1, n1: R.n1 }, y1, top, c, []); vsFlatRoof(K, { ...G, n0: G.n1, n1: R.n1 }, top, 0); }
  const yb = top - 0.02, edge = b.mat === "wood" ? hi : lerpColor(hi, ac, 0.1), roof = lerpColor(b.roof, metal, 0.4), o: VsRoof = { over: 0.55, th: 0.22, c: roof, edge, fill: c, step: VS_PANE };
  if (k === 0 || k === 4) {   // saw teeth, their glass to one side (4: the teeth run along the street, and show as steps of glass)
    if (k === 0) { const q = sbRound(L / 3.6, 2, 6), p = L / q, h = 1.9, P: [number, number][] = [], up = M(7) < 0.5; for (let i = 0; i < q; i++) if (up) P.push([p * i + 0.01, top + 0.2], [p * (i + 1) - 0.01, top + h]); else P.push([p * i + 0.01, top + h], [p * (i + 1) - 0.01, top + 0.2]); vsProfile(F0, D, P.map(([t, y], i) => [i && i < P.length - 1 ? Math.round(i / 2 - 0.01 + (i % 2 ? 0.5 : 0)) * p : t, y]), yb, o); }
    else { const q = sbRound(D / 4.2, 2, 4), p = D / q, h = 2; vsFlatRoof(K, R, top, 0); for (let i = 0; i < q; i++) { const e = -p * i, z = e - p; sbSlope(F0, [0.01, e, top + h], [L - 0.01, e, top + h], [L - 0.01, z, top + 0.1], [0.01, z, top + 0.1], [0, -1, 1], roof); for (let j = 0, m = sbRound(L / 3, 2, 8); j < m; j++) sbPic(F0, L * j / m, L * (j + 1) / m, e + (i ? 0 : 0.012), top + 0.1, top + h - 0.2, VS_STEEL, 0xffffff, K.cell + j, i); sbQ(F0, 0, L, e + 0.03, top + h - 0.2, top + h + 0.03, edge); for (const [t, d] of [[0.012, -1], [L - 0.012, 1]]) sbTri(F0, [t, e, top], [t, z, top], [t, e, top + h], [d, 0, 0], c); } }
  } else if (k === 1) { vsProfile(F0, D, [[0.01, top + 1.7], [L * 0.62, top + 0.35], [L - 0.01, top + 1.1]], yb, { ...o, over: 0.8, fill: VS_PANE, set: 0.41 }); }   // two wings of roof lifted off the walls
  else if (k === 2) { const q = sbRound(L / 6, 1, 3); vsProfile(F0, D, vsShells(0.01, L - 0.01, top + 0.15, Math.min(2.2, L / q * 0.3), q, 0), yb, o); }
  else if (k === 3) parts.forEach((P, i) => { const G = sbFace(b, s, P, 0), W = G.L; G.c0 = G.c1 = false; vsProfile(G, D, i ? [[0.01, top + 2], [W - 0.01, top + 0.3]] : [[0.01, top + 0.3], [W - 0.01, top + 2]], yb, o); });
  else if (k === 5) { vsFlatRoof(K, R, top, 0); vsGreen(K, R, top + 0.12, sbRound(w / 5, 1, 4), { hang: 0.8 }); }
  else if (k === 6) { const q = L * (M(8) < 0.5 ? 0.42 : 0.58); vsProfile(F0, D, [[0.01, top + 0.3], [q, top + 2.6], [q, top + 0.9], [L - 0.01, top + 0.3]], yb, { ...o, over: 0.8 }); }
  else { vsFlatRoof(K, R, top, 0.5, c); const P = { a0: R.a0 + L * 0.2, a1: R.a1 - L * 0.2, n0: R.n0 + 2.4, n1: R.n1 - 1.5 }, G = sbFace(b, s, P, 0); G.c0 = G.c1 = true; gnBody(b, s, P, top, top + 2.7, c, [0]); vsGlassy(K, G, 0, G.L, top, 2.7, 0, wood); vsSlab(G, 0.021, G.L - 0.021, top + 2.7, top + 2.92, -(P.n1 - P.n0), 0.8, hi); gnHedge(F0, 0.3, L - 0.3, top + 0.45, 0.7, -0.04, -0.7, b.model); }   // a glass studio on the roof
};

const VS_WAY = (looks: number[], depths: number[]) => looks.flatMap((l, i) => depths.map((d) => ({ e: [ENTRY.recess, l, 0, d], w: i ? 1.2 : 2 })));
const VS_OLD_DOORS = [...VS_WAY([2, 5, 1], [1.6, 1.8, 2.1]), { e: [ENTRY.flush, 2], w: 1.2 }, { e: [ENTRY.flush, 5], w: 0.8 }];
const VS_NEW_DOORS = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, ...VS_WAY([4, 1], [1.6, 2])];
const VS_WORK_DOORS = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 1.5 }];
export const GARDENSHOP_TYPES: Record<string, BuildingType> = {
  arcadeshop: { draw: vsArcadeshop, years: [1889, 1938], width: [4.8, 9], depth: [11, 18], floors: [2, 3], mats: ["stucco", "tile"], shop: "always", entries: VS_OLD_DOORS, done: ["awning"] },
  galleryshop: { draw: vsGalleryshop, years: [1885, 1930], width: [7, 16], depth: [11, 18], floors: [2, 3], mats: ["wood", "stucco"], shop: "always", entries: [...VS_WAY([2, 5], [1.8, 2.1, 2.4]), { e: [ENTRY.flush, 2], w: 1.4 }, { e: [ENTRY.flush, 5], w: 1 }], done: ["awning"] },
  cornerarcade: { draw: vsCornerarcade, years: [1892, 1940], width: [8, 20], depth: [11, 20], floors: [2, 4], mats: ["stucco", "tile"], shop: "always", corner: "only", entries: [...VS_WAY([5, 2, 1], [1.7, 2]), { e: [ENTRY.flush, 5], w: 0.8 }], done: ["awning"] },
  sunshop: { draw: vsSunshop, years: [1936, 1967], width: [7, 20], depth: [12, 18], floors: [1, 4], mats: ["concrete", "stucco", "tile"], shop: "always", entries: VS_NEW_DOORS, done: [] },
  fishmarket: { draw: vsFishmarket, years: [1890, 1935], width: [12, 26], depth: [13, 20], floors: [1, 2], mats: ["stucco", "tile", "metal"], shop: "always", mid: true, entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2 }, ...VS_WAY([5], [1.8, 2.2])], done: [] },
  sailmaker: { draw: vsSailmaker, years: [1880, 1935], width: [7, 18], depth: [12, 20], floors: [2, 3], mats: ["wood", "stucco"], shop: "may", entries: [...VS_WORK_DOORS, ...VS_WAY([2], [1.7])], done: [] },
  coldstore: { draw: vsColdstore, years: [1936, 1970], width: [10, 28], depth: [13, 20], floors: [2, 5], mats: ["concrete", "stucco"], entries: VS_WORK_DOORS, done: ["solar"] },
  shellhall: { draw: vsShellhall, years: [1950, 1968], width: [12, 28], depth: [13, 20], floors: [1, 2], mats: ["concrete"], shop: "may", mid: true, entries: VS_NEW_DOORS, done: [] },
  gardenshop: { draw: vsGardenshop, years: [1986, 2023], width: [6, 24], depth: [12, 18], floors: [1, 4], mats: ["glass", "wood", "metal"], shop: "always", entries: VS_NEW_DOORS, done: [] },
  workyard: { draw: vsWorkyard, years: [1986, 2023], width: [9, 26], depth: [12, 20], floors: [2, 4], mats: ["metal", "wood", "glass"], shop: "may", entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }, ...VS_WAY([4], [1.6])], done: [] },
};
