// What the garden style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/garden/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Material } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { SNOW } from "../climate.ts";
import { lerpColor, shade } from "../colour.ts";
import { DC } from "../decor.ts";
import { FACADE } from "../facadetiles.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { SB_ARCHED, SB_CASE, SB_G, SB_LOW, SB_SASH, sbBar, sbBody, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbPic, sbPt, sbQ, sbSeam, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { ENTRY, entryOf } from "../streetdoors.ts";

export const GN_GREENS = [0x3f9a48, 0x6cb84c, 0x2c7a4c, 0x8cc458];
export const gnR = (v: number, k: number) => hash2(Math.round(v * 37), k, 0x6e, 0x6a2d);
export const gnLeaf = (v: number, k: number) => { const c = GN_GREENS[Math.floor(gnR(v, k) * 4)]; return DC.plan?.climate?.snowCover ? lerpColor(c, SNOW, 0.35) : c; };
// A hedge or a trough's planting along t0..t1, standing from y to about y + h, its front at `o` and its back at `back`. 3 triangles a metre or so, and one
// more for the back of its front where it stands on a roof (a `back` inside the wall) or well out from the wall, on a balcony. That back goes on
// below y, down behind the roof or the trough.
export function gnHedge(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, back: number, v: number, every = 1.1) {
  const n = Math.max(2, Math.round((t1 - t0) / every)), w = (t1 - t0) / n, top = (i: number) => y + h * (0.62 + 0.38 * gnR(v, i));
  for (let i = 0; i < n; i++) {
    const a = t0 + i * w, b = a + w, p = top(i), q = top(i + 1), c = gnLeaf(v, i + 40);
    sbTri(F, [a, o, y], [b, o, y], [b, o, q], [0, 1, 0], c); sbTri(F, [a, o, y], [b, o, q], [a, o, p], [0, 1, 0], c);
    sbTri(F, [a, o, p], [b, o, q], [(a + b) / 2, back, (p + q) / 2], [0, 0, 1], shade(c, 1.12));
  }
  if (back < 0 || (back > 0.4 && o - back > 0.3)) { const m = F.s.mark(), u = o - 0.01, z = y - 0.16; for (let i = 0; i < n; i++) sbTri(F, [t0, u, z], [t0 + i * w, u, top(i)], [t0 + i * w + w, u, top(i + 1)], [0, -1, 0], GN_GREENS[0]); sbTri(F, [t0, u, z], [t1, u, top(n)], [t1, u, z], [0, -1, 0], GN_GREENS[0]); F.s.fineFrom(m); }
}
// Leaves that hang from height y over t0..t1 at `o`, up to `drop` long. One triangle each, and one more with `both` for those that hang clear of a wall.
export function gnHang(F: SbFace, t0: number, t1: number, y: number, o: number, drop: number, v: number, every = 0.9, both = false) {
  const n = Math.max(1, Math.round((t1 - t0) / every)), w = (t1 - t0) / n;
  for (let i = 0; i < n; i++) for (const e of both ? [1, -1] : [1]) { const a = t0 + i * w; sbTri(F, [a, o, y], [a + w, o, y], [a + w * (0.3 + 0.4 * gnR(v, i)), o, y - drop * (0.45 + 0.55 * gnR(v, i + 20))], [0, e, 0], gnLeaf(v, i + 60)); }
}
// A small tree standing at (a, n) of the building's side, its foot at y and h tall. About 26 triangles.
export function gnTree(b: Building, s: Batch, a: number, n: number, y: number, h: number, v: number) {
  const [x, z] = frontPt(b.side, a, n);
  s.tubeSeg(x, y + h * 0.25, z, h * 0.035, h * 0.5, 0x7a5a40, 3); s.ico(x, y + h * 0.68, z, h * 0.34, gnLeaf(v, 3), 0.92, v);
}
// The heads of a box's plain walls, carried on 2.2 cm past their tops. They close the slit under a roof or a storey that starts a little over the box.
export function gnHeads(b: Building, s: Batch, R: SbRect, y1: number, skins: readonly number[], rec: number) {
  const x = (k: number) => (skins.includes(k) ? rec : 0), Q = { a0: R.a0 + x(1), a1: R.a1 - x(2), n0: R.n0 + x(0), n1: R.n1 - x(3) };
  for (const q of [0, 1, 2, 3]) if (!skins.includes(q)) { const F = sbFace(b, s, Q, q); if (F.L > 0.3) sbSeam(F, 0, 0, F.L, 0, 0, 1, y1, 0.022, y1, 0.0312); }
}
// sbBody and sbGround (streetblocks.ts) with those heads.
export const gnBody: typeof sbBody = (b, s, R, y0, y1, c, skins, rec = 0.06, win = -1, floors = 1) => { sbBody(b, s, R, y0, y1, c, skins, rec, win, floors); gnHeads(b, s, R, y1, skins, rec); };
const VH_ARCADE = 1.2;   // m
export const VH_FRENCH: SbCrop = [FACADE.VICT_GRAND, 46, 28, 86, 102];
export interface VhKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; fr: number[]; cell: number;
  E: Entry | null; door: number;      // the entrance, and its middle on the front's face
  D: number;                          // how far back the ground floor stands behind an arcade, or 0
  keep: [number, number]; ky: number; // the stretch of the front the entrance takes, and up to where
  white: number;                      // the colour of slabs, frames and posts: white, a little warmed by the wall
}
export function vhStart(b: Building, s: Batch, rnd: Rand): VhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, k = E?.keep ?? [b.door - 0.95, b.door + 0.95];
  return { b, s, rnd, M, Mi, R, F, w: F.L, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), E, door: b.door - b.a0, D: deep >= VH_ARCADE ? deep : 0, keep: [k[0] - b.a0, k[1] - b.a0], ky: (E?.top ?? SB_G + 2.4) + 0.56, white: lerpColor(b.wall, 0xfbf9f2, 0.8) };
}

// ---- pieces ------------------------------------------------------------------------------------------
// A free-standing piece over t0..t1, from o0 out to o1. `parts`: "f" front, "b" back, "l" and "r" its ends ("e" both), "t" top, "u"
// underside. Those in `far` stay afar. It keeps inside the lot at a neighbour's end, and off the pavement below SB_LOW.
export function vhBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, parts = "fet", far = "f") {
  o1 = Math.min(o1, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low)); t0 = F.c0 && F.which === 0 ? (t0 < 0.001 ? -0.013 : t0) : Math.max(0.012, t0); t1 = F.c1 ? (t1 > F.L - 0.001 ? F.L + 0.013 : t1) : Math.min(F.L - 0.012, t1);
  if (t1 - t0 < 0.02 || y1 - y0 < 0.01 || o1 - o0 < 0.01) return;
  const put = (p: string) => {
    if (p === "f") sbQ(F, t0, t1, o1, y0, y1, c); else if (p === "b") sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92));
    else if (p === "l") sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); else if (p === "r") sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c);
    else sbFlat(F, t0, t1, o0, o1, p === "t" ? y1 : y0, p === "t" ? c : shade(c, 0.82), p === "t" ? 1 : -1);
  };
  const all = [...parts.replace("e", "lr")], keep = far.replace("e", "lr"); for (const p of all) if (keep.includes(p)) put(p);
  const m = F.s.mark(); for (const p of all) if (!keep.includes(p)) put(p); F.s.fineFrom(m);
}
// A solid box over R, whose own walls show. A side on a gap and the back have windows (`win`).
export const vhBody = (K: VhKit, R: SbRect, y0: number, y1: number, c: number, floors = 1, win: number = FACADE.RESIDENTIAL) => gnBody(K.b, K.s, R, y0, y1, c, [], 0, win, floors);
export const vhIn = (R: SbRect, n0: number, a0 = 0, a1 = 0, n1 = 0): SbRect => ({ a0: R.a0 + a0, a1: R.a1 - a1, n0: R.n0 + n0, n1: R.n1 - n1 });
// A window with a pale frame, and what goes with it: shutters folded open beside it (`sh` their colour), a round head, a sill, or a hood.
export interface VhWin { sh?: number; crop?: SbCrop; fr?: number; round?: boolean; sill?: boolean; hood?: number; o?: number; leaf?: number }
export function vhWin(K: VhKit, F: SbFace, t: number, y: number, w: number, h: number, q: VhWin = {}) {
  const s = K.s, o = q.o ?? 0, a = t - w / 2, z = t + w / 2, fr = q.fr ?? K.white, fan = (r: number, e: number, c: number) => { const P = [[-1, 0], [-0.7, 0.7], [0, 1], [0.7, 0.7], [1, 0]].map(([u, v]) => [t + u * r, e, y + h + v * r] as const); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c); };
  sbPic(F, a, z, o + 0.028, y, y + h, q.crop ?? VH_FRENCH, 0xffffff, K.cell++, Math.floor(y / 2.7)); if (q.round) fan(w / 2, o + 0.028, 0x2c3b52);
  if (q.sh !== undefined) for (const d of [-1, 1]) { const l = q.leaf ?? w * 0.52, e = d < 0 ? a - 0.04 - l : z + 0.04; if (e > 0.02 && e + l < F.L - 0.02) sbQ(F, e, e + l, o + 0.034, y - 0.04, y + h + 0.04, q.sh); }
  const m = s.mark(); sbQ(F, a - 0.08, z + 0.08, o + 0.014, y - 0.08, y + h + (q.round ? 0 : 0.08), fr); if (q.round) fan(w / 2 + 0.09, o + 0.014, fr);
  if (q.sh !== undefined) for (const d of [-1, 1]) { const l = q.leaf ?? w * 0.52, e = d < 0 ? a - 0.04 - l : z + 0.04; if (e > 0.02 && e + l < F.L - 0.02) sbQ(F, e + 0.08, e + l - 0.08, o + 0.046, y + h * 0.07, y + h * 0.93, shade(q.sh, 0.82)); }
  if (q.sill) vhBox(F, a - 0.14, z + 0.14, y - 0.2, y - 0.08, 0, o + 0.12, fr, "ft"); if (q.hood !== undefined) vhBox(F, a - 0.2, z + 0.2, y + h + 0.16, y + h + 0.3, 0, o + 0.3, q.hood, "feu");
  s.fineFrom(m);
}
// A trough's planting along t0..t1, standing on y at `o` and hanging down its front. A flat strip of green is all of it from afar.
export function vhGreen(F: SbFace, t0: number, t1: number, y: number, o: number, h: number, drop: number, v: number, every = 1.3) {
  t0 = Math.max(t0, 0.03); t1 = Math.min(t1, F.L - 0.03); if (t1 - t0 < 0.4) return; const s = F.s, r = t1 - t0;
  sbQ(F, t0 + 0.05, t1 - 0.05, o - 0.24, y, y + h * 0.66, GN_GREENS[(Math.floor(v) & 1) * 2]); const m = s.mark(); if (o > 0.28 && o <= 0.8) sbWall(F, t0 + 0.05, o - 0.25, t1 - 0.05, o - 0.25, 0, -1, y, y + h * 0.66, GN_GREENS[0]); gnHedge(F, t0, t1, y, h, o - 0.06, o - 0.4, v, every); if (drop) gnHang(F, t0 + r * 0.02, t1 - r * 0.02, y + 0.06, o + 0.065, drop, v + 7, every * 0.8); s.fineFrom(m);
}
export const VS_DARK = 0x34444c;
export interface VsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; fr: number[]; E: Entry | null; cell: number;
  D: number;       // how deep its covered way is, or 0
  hi: number;      // the pale trim: cornices, frames and rails
  sh: number;      // its shutters and boards
  sky: number;     // the ceiling of a covered way or a gallery
  two: boolean;    // whether it is drawn on two fronts, a corner's
  lean: number;    // how much wider its bays are for being drawn on two fronts
}

// ---- pieces --------------------------------------------------------------------------------------------
// A wall's texture. Stucco, concrete, metal and glass walls are plain colour.
export function vsSkin(F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, mat: Material, o = 0) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return;
  if (mat === "wood") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
  else if (mat === "tile" || mat === "stone") { const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0.06, 0.86, y0 / 3.4, (y1 - y0) / 3.4); }
  else sbQ(F, t0, t1, o, y0, y1, c);
}
// A bar `out` proud of `back`, of which only the front stays afar, and that only when it is 0.45 m or more both ways. Over a street's corner
// and along a rounded one it runs on to meet its neighbour.
// (Round a corner a bar has no ends where it meets the next one, and a side street's short bars are flat.)
export interface VsFace extends SbFace { plain?: boolean; j0?: boolean; j1?: boolean; m0?: number; m1?: number }   // a side street's front, the ends that meet a cut corner, and how far past its ends a bar a metre proud runs to meet the next face's
export function vsBar(F: VsFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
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

// ---- a cut corner ----------------------------------------------------------------------------------------
// A building's corner cut off (`n` 1) or rounded in n flat faces, `r` along each street. `end`: 0 at a0, 1 at a1.
export interface VsCut { end: 0 | 1; r: number; n: number }
// How far a bar a metre proud runs on past a joint round it, between two of its faces or (`flat`) between one and a street front.
export const vsMitre = (C: VsCut, flat: boolean) => Math.tan(Math.PI / (flat ? 8 : 4) / C.n);
// The street fronts, less the corner.
export function vsFaces(K: VsKit, C: VsCut | null = null, R = K.R): VsFace[] {
  return K.fr.map((q) => {
    const plain = K.two && q > 0; if (!C) return { ...sbFace(K.b, K.s, R, q), plain };
    const F: VsFace = sbFace(K.b, K.s, q === 0 ? (C.end ? { ...R, a1: R.a1 - C.r } : { ...R, a0: R.a0 + C.r }) : q === C.end + 1 ? { ...R, n0: R.n0 + C.r } : R, q);
    if (q === 0) { if (C.end) F.c1 = false; else F.c0 = false; } else if (q === C.end + 1) F.c0 = false;
    F.plain = plain; F.j0 = q === 0 ? !C.end : q === C.end + 1; F.j1 = q === 0 && !!C.end; if (F.j0) F.m0 = vsMitre(C, true); if (F.j1) F.m1 = vsMitre(C, true);
    return F;
  });
}

// ---- rows: a storey behind posts or arches -------------------------------------------------------------------
export type VsBack = "shop" | "old" | "glass" | "french" | "louvre" | "steel";
export interface VsRowSpec {
  y0: number; y1: number; head: number;   // its floor, its top, and the crown of its openings
  deep: number; kind: "round" | "seg" | "flat"; post: "pier" | "round" | "slim" | "twin"; pitch: number; pw: number;
  c: number; back: VsBack; bc?: number;   // the posts' colour and the wall's over them, and the back wall's
  rail?: number; railC?: number;          // a railing between the posts (vsRail)
  ends?: number;                          // how wide its solid ends are, where the entrance leaves room
  mat?: Material; valance?: boolean;      // a cut board under the beam
}
// A post from y0 to y1 with its middle at t, standing just behind the front line. Afar it is one flat strip.
export function vsPost(F: SbFace, t: number, w: number, y0: number, y1: number, post: VsRowSpec["post"], c: number, o = 0, deep = 0.36, lean = false) {
  const { s } = F;
  if (post === "round") {   // (four-sided where a building has two fronts of them)
    const [x, z] = sbPt(F, t, o - w / 2 - 0.05); sbQ(F, t - w * 0.4, t + w * 0.4, o - w / 2 - 0.05, y0, y1, c); const m = s.mark(); s.tubeSeg(x, (y0 + y1) / 2, z, w / 2, y1 - y0, c, lean ? 4 : 6); if (lean) { s.fineFrom(m); return; }
    for (const [a, b] of [[y0, y0 + 0.28], [y1 - 0.22, y1]]) { sbQ(F, t - w * 0.72, t + w * 0.72, o - 0.004, a, b, c); sbWall(F, t - w * 0.72, o - w - 0.1, t - w * 0.72, o - 0.004, -1, 0, a, b, c); sbWall(F, t + w * 0.72, o - w - 0.1, t + w * 0.72, o - 0.004, 1, 0, a, b, c); } s.fineFrom(m); return;
  }
  const one = (m: number, h: number, d: number) => { sbQ(F, m - h, m + h, o, y0, y1, c); const f = s.mark(); if (o < -0.5 || (!F.which && ((F.c0 && t < 3) || (F.c1 && t > F.L - 3))) || (o > 0.3 && F.which && t > F.L - 0.3)) sbWall(F, m - h, o - d, m + h, o - d, 0, -1, y0, y1, shade(c, 0.85)); sbWall(F, m - h, o - d, m - h, o, -1, 0, y0, y1, shade(c, 0.95)); sbWall(F, m + h, o - d, m + h, o, 1, 0, y0, y1, shade(c, 0.95)); s.fineFrom(f); };
  if (post === "twin") { one(t - w * 0.38, 0.065, 0.13); const m = s.mark(); one(t + w * 0.38, 0.065, 0.13); s.fineFrom(m); } else one(t, w / 2, post === "slim" ? w : deep);
}

// ---- upper fronts ------------------------------------------------------------------------------------------
// A window with its middle at t and its foot at y. `kind`: 0 a casement, 1 a sash, 2 an arched one, 3 closed shutters under a light. `leaf` hangs open shutters beside it.
export function vsWindow(K: VsKit, F: SbFace, t: number, w: number, y: number, h: number, kind: number, leaf: boolean, i: number, v = 0) {
  const { s, sh, hi } = K, c0 = kind === 2 ? K.b.wall : 0xffffff;
  if (kind === 3) { sbQ(F, t - w / 2 - 0.08, t + w / 2 + 0.08, 0.016, y - 0.06, y + h + 0.08, hi); sbQ(F, t - w / 2, t - 0.02, 0.03, y, y + h * 0.8, sh); sbQ(F, t + 0.02, t + w / 2, 0.03, y, y + h * 0.8, shade(sh, 0.88)); if (!K.two) sbQ(F, t - w / 2, t + w / 2, 0.03, y + h * 0.84, y + h, VS_DARK); }
  else sbPic(F, t - w / 2, t + w / 2, 0.02, y, y + h, [SB_CASE, SB_SASH, SB_ARCHED][kind], c0, K.cell + i, v);
  if (leaf) for (const e of [-1, 1]) { const a = t + e * (w / 2 + 0.03), z = a + e * w * 0.42, h1 = kind === 2 ? h * 0.72 : h; sbQ(F, Math.min(a, z), Math.max(a, z), 0.05, y, y + h1, e < 0 ? sh : shade(sh, 0.92)); if (K.two) continue; const m = s.mark(); sbQ(F, Math.min(a, z) + 0.05, Math.max(a, z) - 0.05, 0.063, y + h1 * 0.48, y + h1 * 0.53, shade(sh, 0.72)); s.fineFrom(m); }
  if ((F as VsFace).plain || F.which === 4) return; const m = s.mark(); vsBar(F, t - w / 2 - 0.1, t + w / 2 + 0.1, y - 0.12, y, 0.12, hi, 0, K.two ? "f" : "ft"); s.fineFrom(m);
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only the front stays afar. On a side it always has the end towards the back, and "b" in `parts` gives it a back, for one that stands out past a
// corner or over a roof.
export function vtBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu", near = false) {
  if (back < 0) { if (t0 < 0.02 && !F.c0) t0 = 0.035; if (t1 > F.L - 0.02 && !F.c1) t1 = F.L - 0.035; }   // (A parapet's ends stand clear of the party wall's.)
  const m0 = F.s.mark(), o = Math.min(out, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low)), far = Math.min(t1, F.L - 0.015); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const m = near ? m0 : F.s.mark(), rest = parts.replace("f", "").replace("b", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest);
  if (F.which % 3 && !rest.includes("e") && o > 0.1) sbWall(F, far, Math.max(back, 0), far, o, 1, 0, y0, y1, c); if ((back < 0 && rest.includes("t")) || parts.includes("b")) sbWall(F, t0 < 0.02 && F.c0 ? -o : t0, back, t1 > F.L - 0.02 && F.c1 ? F.L + o : t1, back, 0, -1, y0, y1, shade(c, 0.85)); F.s.fineFrom(m);
}
