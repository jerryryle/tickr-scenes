// Building types: the offices, hotels and towers of New Harbor City (tools/streettowns.ts). What tells one from the next is
// how it makes shade (an arcade, galleries, a sun screen, balconies, deep window frames) and where it carries its planting.
//
// They are put together with the kit of streetblocks.ts and the planting of streetgarden.ts. This file adds a ground floor behind
// an arcade (vtArcade), a storey block with a skin on each side that shows (vtTier), open galleries (vtGallery), a grid of fins
// and slabs (vtCrate), folded roofs (vtFold), towers with openings cut in them (vtCarve) and planted terraces (vtGreen).
//
// What stays past Batch.fineFrom's distance is the walls with their tiled windows, the slabs' edges, the terraces' greens and the crowns.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { GN_GREENS, gnBody, gnGround, gnHang, gnHedge, gnLawn, gnTree } from "./streetgarden.ts";
import {
  SB_FOUR, SB_G, SB_GLASS, SB_LOW, sbArch, sbBar, sbBase, sbBlock, sbFace, sbFlat, sbFronts, sbHip, sbLot, sbModel, sbPic,
  sbPt, sbQ, sbRoof, sbRound, sbShopGlass, sbSkin, sbSkirt, sbSlope, sbStorey, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const VT_MAX = 92;   // m: no tower's top storey passes it
const VT_WHITE = 0xfaf7ee, VT_HONEY = 0xdba65f, VT_PANE = 0x9cc9da, VT_SHADE = 0x35475c;
const vtPale = (kind: number, v: number) => sbVar(kind, v) + FACADE_PALE_GLASS;

interface VtKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  white: number;   // its slabs, frames and trim
  hue: number;     // its accent, softened by its wall
  flip: boolean;   // whether a lopsided design is turned round
}
const vtLight = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function vtStart(b: Building, s: Batch, rnd: Rand): VtKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), corner = b.flank[0] === "street" ? true : b.flank[1] === "street" ? false : null;
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), white: lerpColor(vtLight(b.trim) > 190 ? b.trim : VT_WHITE, VT_WHITE, 0.5), hue: lerpColor(b.accent, b.wall, 0.3), flip: corner ?? M(98) < 0.5 };
}

// ---- pieces ------------------------------------------------------------------------------------------
// Whether R stands against a neighbour's side of the lot at end k.
const vtFlush = (b: Building, R: SbRect, k: number) => b.flank[k] !== "street" && (k ? b.a1 - R.a1 : R.a0 - b.a0) < 1.1;
// A face of a box, whose bars turn each corner that is clear of a neighbour.
function vtFace({ b, s }: VtKit, R: SbRect, q: number): SbFace { const F = sbFace(b, s, R, q); if (q % 3 === 0) { F.c0 = !vtFlush(b, R, 0); F.c1 = !vtFlush(b, R, 1); } return F; }
const vtSpan = (R: SbRect) => [R.a1 - R.a0, R.n1 - R.n0] as const;
const vtInset = (R: SbRect, f: number, x: number, bk = 0.6): SbRect => ({ a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + f, n1: R.n1 - bk });
// The stretch u0 to u1 (0 to 1) of R's width, counted from its other end when `flip` is set.
const vtPart = (R: SbRect, u0: number, u1: number, flip = false): SbRect => { const w = R.a1 - R.a0, [p, q] = flip ? [1 - u1, 1 - u0] : [u0, u1]; return { ...R, a0: R.a0 + w * p, a1: R.a0 + w * q }; };
// sbBar, of which only the front stays afar. On a side it always has the end towards the back, and "b" in `parts` gives it a back, for one that stands out past a
// corner or over a roof.
function vtBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu", near = false) {
  if (back < 0) { if (t0 < 0.02 && !F.c0) t0 = 0.035; if (t1 > F.L - 0.02 && !F.c1) t1 = F.L - 0.035; }   // (A parapet's ends stand clear of the party wall's.)
  const m0 = F.s.mark(), o = Math.min(out, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low)), far = Math.min(t1, F.L - 0.015); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const m = near ? m0 : F.s.mark(), rest = parts.replace("f", "").replace("b", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest);
  if (F.which % 3 && !rest.includes("e") && o > 0.1) sbWall(F, far, Math.max(back, 0), far, o, 1, 0, y0, y1, c); if ((back < 0 && rest.includes("t")) || parts.includes("b")) sbWall(F, t0 < 0.02 && F.c0 ? -o : t0, back, t1 > F.L - 0.02 && F.c1 ? F.L + o : t1, back, 0, -1, y0, y1, shade(c, 0.85)); F.s.fineFrom(m);
}
// A slab standing free, over t0..t1 and o0..o1.
function vtPlate(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, under = false) {
  sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92)); const m = F.s.mark();
  sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c); sbFlat(F, t0, t1, o0, o1, y1, c); if (under) sbFlat(F, t0, t1, o0, o1, y0, shade(c, 0.75), -1); F.s.fineFrom(m);
}
// A thin roof bent along the front: its profile's points [t, y], from o0 to o1, `th` thick.
function vtFold(F: SbFace, P: readonly (readonly [number, number])[], o0: number, o1: number, th: number, c: number, under = shade(c, 0.72)) {
  for (let i = 0; i + 1 < P.length; i++) {
    const [t0, y0] = P[i], [t1, y1] = P[i + 1], h: SbP3 = [y0 - y1, 0, t1 - t0], q = (o: number, e: number): [SbP3, SbP3] => [[t0, o, y0 + e], [t1, o, y1 + e]], [a, b] = q(o1, th), [p, r] = q(o0, th), [u, v] = q(o1, 0), [x, z] = q(o0, 0);
    sbSlope(F, a, b, r, p, h, c); sbSlope(F, a, b, v, u, [0, 1, 0], c); const m = F.s.mark(); sbSlope(F, u, v, z, x, [-h[0], 0, -h[2]], under); F.s.fineFrom(m); sbSlope(F, p, r, z, x, [0, -1, 0], c);
  }
  for (const [[t, y], e] of [[P[0], -1], [P[P.length - 1], 1]] as const) sbWall(F, t, o0, t, o1, e, 0, y, y + th, c);
}
// A closed plan of corners [t, o] in F's frame, in order round it, its walls of `n` storeys of a tile, and its flat top.
type VtPlan = readonly (readonly [t: number, o: number])[];
function vtRing(F: SbFace, P: VtPlan, y0: number, y1: number, c: number, tile = -1, bay = 3, n = 1, cell = 0) {
  const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length;
  P.forEach(([t0, o0], i) => { const [t1, o1] = P[(i + 1) % P.length], len = Math.hypot(t1 - t0, o1 - o0); let ht = o1 - o0, ho = t0 - t1; if (ht * ((t0 + t1) / 2 - mt) + ho * ((o0 + o1) / 2 - mo) < 0) { ht = -ht; ho = -ho; } if (len > 0.03) sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, tile, cell + i * 3, Math.max(1, Math.round(len / bay)), 0, n); });
}
const vtCap = (F: SbFace, P: VtPlan, y: number, c: number, up = 1) => { for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, up], c); };
const vtOct = (t: number, o: number, r: number, n = 8): VtPlan => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / n, k = r / Math.cos(Math.PI / n); return [t + Math.cos(a) * k, o + Math.sin(a) * k] as const; });
// A dome of flat faces on a ring `r` wide at y, `h` tall.
function vtDome(F: SbFace, t: number, o: number, r: number, y: number, h: number, c: number, n = 8) {
  const at = (i: number, k: number): SbP3 => { const a = (i + 0.5) * 2 * Math.PI / n, f = [1, 0.8, 0][k]; return [t + Math.cos(a) * r * f, o + Math.sin(a) * r * f, y + h * [0, 0.58, 1][k]]; };
  for (let i = 0; i < n; i++) { const a = (i + 1) * 2 * Math.PI / n, H: SbP3 = [Math.cos(a), Math.sin(a), 0.6], k = i % 2 ? shade(c, 0.94) : c; sbSlope(F, at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), H, k); sbTri(F, at(i, 1), at(i + 1, 1), at(i, 2), H, k); }
}
// A round window: glass with its corners cut off by the wall's colour, in a white ring.
function vtPort(F: SbFace, t: number, y: number, r: number, o: number, wall: number, cell: number, ring = VT_WHITE) {
  sbPic(F, t - r, t + r, o, y - r, y + r, SB_FOUR, 0xffffff, cell); const m = F.s.mark(), e = r * 0.42;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) sbTri(F, [t + a * r * 1.02, o + 0.015, y + b * r * 1.02], [t + a * (r - e * 1.4), o + 0.015, y + b * r * 1.02], [t + a * r * 1.02, o + 0.015, y + b * (r - e * 1.4)], [0, 1, 0], wall);
  if (ring >= 0) sbBar(F, t - r * 0.7, t + r * 0.7, y - r - 0.16, y - r, o + 0.14, ring, o, "ftu"); F.s.fineFrom(m);
}
// A straight beam on a face from [t, y] to [t, y], `wd` wide and from o0 to o1.
function vtBeam(F: SbFace, p: readonly [number, number], q: readonly [number, number], wd: number, o0: number, o1: number, c: number) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = -(q[1] - p[1]) / l * wd / 2, y = (q[0] - p[0]) / l * wd / 2, at = (r: readonly [number, number], e: number, o: number): SbP3 => [r[0] + x * e, o, r[1] + y * e];
  sbSlope(F, at(p, 1, o1), at(q, 1, o1), at(q, -1, o1), at(p, -1, o1), [0, 1, 0], c); const m = F.s.mark(); for (const e of [1, -1]) sbSlope(F, at(p, e, o1), at(q, e, o1), at(q, e, o0), at(p, e, o0), [x * e, 0, y * e], shade(c, e > 0 === y > 0 ? 1 : 0.8)); F.s.fineFrom(m);
}

// Above this height leaves are drawn large: about the fifth floor.
const VT_HIGH = 21;
// ---- planting ------------------------------------------------------------------------------------------
// A trough along t0..t1 whose foot is at y and front at `o`: its wall, a hedge in it, and leaves over its edge.
function vtTrough(F: SbFace, t0: number, t1: number, y: number, o: number, c: number, v: number, k: { h?: number; wall?: number; hang?: number } = {}) {
  const wall = k.wall ?? 0.5, every = Math.max(1.6, (t1 - t0) / 7); if (t1 - t0 < 0.6) return; if (wall) sbQ(F, t0, t1, o, y, y + wall, c); gnHedge(F, t0, t1, y + wall, k.h ?? 0.9, o - 0.08, o - 0.7, v, every);
  const m = F.s.mark(); if (wall) { sbWall(F, t0, o - 0.75, t0, o, -1, 0, y, y + wall, c); sbWall(F, t1, o - 0.75, t1, o, 1, 0, y, y + wall, c); } F.s.fineFrom(m); if (k.hang) gnHang(F, t0 + 0.1, t1 - 0.1, y + wall, o + 0.03, k.hang, v + 3, every * 0.8);
}
// A planted roof on R at y: a lawn, small trees, and on each side that shows a low white edge with a hedge behind it.
function vtGreen(K: VtKit, R: SbRect, y: number, o: { trees?: number; h?: number; hedge?: number; v?: number; sides?: readonly number[]; edge?: number; hang?: number; near?: boolean; lift?: boolean; deep?: number } = {}) {   // (`lift`: it stands over the roof, so that the back of its edge shows)
  const { b, s } = K, [w, d] = vtSpan(R), v = (o.v ?? 1) + b.model % 50; if (w < 0.8 || d < 0.8) return; gnLawn(b, s, R, y, 0, 0, v);
  const flush = vtFlush(b, R, 0) || vtFlush(b, R, 1), h = Math.min(o.h ?? 3.4, d * 1.3, w * 1.3, flush ? 5 : 9), rr = h * 0.36 + 0.1, high = y > VT_HIGH, n = high ? Math.min(o.trees ?? 0, w > 20 ? 2 : 1) : o.trees ?? 0;   // (Afar one tree is left. High up there are fewer leaves, and larger.)
  for (let i = 0; i < n; i++) { const m = s.mark(), q = (k: number) => K.M(900 + v * 3 + i * 7 + k), ht = h * (0.75 + 0.25 * q(2)); gnTree(b, s, R.a0 + rr + Math.max(0, w - 2 * rr) * (i + 0.2 + 0.6 * q(0)) / n, R.n0 + rr + Math.max(0, Math.min(d, o.deep ?? 9) - 2 * rr) * q(1), y, ht, v + i); if ((i || o.near) && ht < 3.5) s.fineFrom(m); }   // (A larger crown shows afar, so its trunk does too.)
  if (o.lift) { const m = s.mark(); for (const q of [1, 2, 3]) if (q === 3 || vtFlush(b, R, q - 1)) { const F = vtFace(K, R, q); sbQ(F, 0.03, F.L - 0.03, q === 3 ? 0.012 : -0.016, y - 0.3, y + 0.04, K.white); } s.fineFrom(m); }   // (its edge at the back and at a neighbour, where nothing else closes it)
  for (const q of o.sides ?? [0, 1, 2]) {
    if (q % 3 && vtFlush(b, R, q - 1)) continue; const F = vtFace(K, R, q), e = q % 3 ? 0.1 : 0.03, m = s.mark(); sbQ(F, e, F.L - e, q % 3 ? 0.02 : 0.035, y - 0.3, y + (o.edge ?? 0.35), K.white); if (q === 3) s.fineFrom(m); if (o.lift) { const z = s.mark(); sbWall(F, e, -0.015, F.L - e, -0.015, 0, -1, y - 0.3, y + (o.edge ?? 0.35), shade(K.white, 0.85)); s.fineFrom(z); }
    if (o.hedge !== 0) { const m2 = s.mark(); gnHedge(F, 0.15, F.L - 0.15, y + 0.1, o.hedge ?? 1, -0.12, -0.8, v + q * 7, Math.max(q ? 4 : 2.6, F.L / (high || q ? 2 : 4))); if (q) s.fineFrom(m2); } if (o.hang && !q) { const m2 = s.mark(); gnHang(F, 0.2, F.L - 0.2, y + 0.3, 0.06, o.hang, v + 9, Math.max(2, F.L / (high ? 3 : 6))); s.fineFrom(m2); }
  }
}

// ---- storeys -------------------------------------------------------------------------------------------
type VtSkin = (F: SbFace, y0: number, n: number, fh: number) => void;
// `n` storeys over R from y0, with `skin` on each side that shows and a plain wall on a lot line. It returns its top.
function vtTier(K: VtKit, R: SbRect, y0: number, n: number, fh: number, skin: VtSkin, o: { back?: boolean; roof?: boolean; front?: boolean; party?: number; bare?: VtSkin; inner?: readonly number[] } = {}): number {
  const { b, s, M } = K, y1 = y0 + n * fh, m = s.mark(); if (n < 1 || R.a1 - R.a0 < 0.6 || R.n1 - R.n0 < 0.6) return y0;
  if (!o.bare && (o.back === false || o.front === false)) { gnBody(b, s, R, y0, y1, b.wall, [0, 1, 2, 3], 0.06); s.fineFrom(m); }   // (Closed by its skins, it needs no body.)
  for (const q of [0, 1, 2, 3]) {
    const F = vtFace(K, R, q);
    if (o.inner?.includes(q)) o.bare?.(F, y0, n, fh);
    else if (q === 3) { if (o.back !== false) sbTiled(F, 0, F.L, 0, y0, fh, n, FACADE.PUNCHED, o.party ?? b.wall, sbRound(F.L / 3.4, 1), K.cell + 7); }
    else if (q && vtFlush(b, R, q - 1)) {
      sbSkin(F, y0, y1, shade(o.party ?? (vtLight(b.wall) > 150 ? b.wall : K.white), 0.95), "stucco", -0.02);
      if (n > 2 && F.L > 6 && M(60 + q) < 0.6) { const z = s.mark(), t = F.L * (0.25 + 0.5 * M(62 + q)); sbStrip(F, t - 0.7, t + 0.7, 0, y0, fh, n, FACADE.PUNCHED, 36, 92, o.party ?? b.wall, q * 5); s.fineFrom(z); }
    } else if (q || o.front !== false) skin(F, y0, n, fh);
  }
  if (o.roof !== false) sbRoof(b, s, R, y1, 0, b.wall); return y1;
}
// Glass or a tiled wall, with a white line at some storeys.
const vtPlain = (K: VtKit, tile: number, c: number, bay: number, line = 0, lc = K.white, out = 0.14): VtSkin => (F, y0, n, fh) => {
  sbTiled(F, 0, F.L, 0, y0, fh, n, tile, c, sbRound(F.L / bay, 1), K.cell + F.which * 9);
  if (line) for (let f = 0; f <= n; f += line) vtBar(F, 0, F.L, y0 + f * fh - 0.16, y0 + f * fh + 0.16, out, lc, 0, "ftu", f % (2 * line) > 0 && n > 9);
};
// Fins at k + 1 places and slabs at every `row` storeys, `out` proud: a sun screen.
function vtCrate(F: SbFace, y0: number, n: number, fh: number, o: { k: number; out: number; fin: number; slab: number; c: number; sc?: number; row?: number; t0?: number; t1?: number; so?: number; near?: number; nib?: readonly boolean[] }) {   // (`nib`: at which ends its slabs run on past a side that has none, and show their backs)
  const t0 = o.t0 ?? 0, t1 = o.t1 ?? F.L, y1 = y0 + n * fh, out = Math.min(o.out, F.high), so = Math.min(o.so ?? out - 0.06, F.high);
  if (o.slab) for (let f = 0; f <= n; f += o.row ?? 1) vtBar(F, t0, t1, y0 + f * fh - o.slab / 2, y0 + f * fh + o.slab / 2, so, o.sc ?? o.c, 0, n > 12 ? "fu" : "ftu");
  if (o.slab && n % (o.row ?? 1) === 0) { const m = F.s.mark(); sbWall(F, t0 < 0.02 && F.c0 ? -so : t0, -0.002, t1 > F.L - 0.02 && F.c1 ? F.L + so : t1, -0.002, 0, -1, y1 - o.slab / 2, y1 + o.slab / 2, o.sc ?? o.c); F.s.fineFrom(m); }   // (The top one stands over the roof.)
  if (o.nib && !F.which) { const m = F.s.mark(); for (const [on, a, z] of [[F.c0 && o.nib[0], -so, 0], [F.c1 && o.nib[1], F.L, F.L + so]] as const) if (on) for (let f = 0; f < n; f++) sbWall(F, a, 0, z, 0, 0, -1, y0 + f * fh - o.slab / 2, y0 + f * fh + o.slab / 2, shade(o.sc ?? o.c, 0.85)); F.s.fineFrom(m); }
  if (o.fin) for (let i = 0; i <= o.k; i++) { const t = t0 + o.fin / 2 + (t1 - t0 - o.fin) * i / o.k; vtBar(F, Math.max(t - o.fin / 2, 0.021), Math.min(t + o.fin / 2, F.L - 0.021), y0, y1, out, o.c, 0, "fe", !!o.near && i % o.near > 0); }
}
// Open galleries over the front: the wall stands `g` back behind posts, a rail and a floor at each storey.
function vtGallery(K: VtKit, R: SbRect, y0: number, n: number, fh: number, o: { g: number; k: number; pw: number; post: number; rail: number; slab: number; wall: VtSkin; side?: VtSkin; arch?: boolean; ends?: number; bars?: boolean; plants?: number; roof?: boolean }): number {
  const { s, b } = K, Q = { ...R, n0: R.n0 + o.g }, y1 = vtTier(K, Q, y0, n, fh, (F, y, m, h) => (F.which ? o.side ?? o.wall : o.wall)(F, y, m, h), { roof: o.roof }), F = vtFace(K, R, 0), L = F.L, e = 0.28, ec = o.ends ?? b.wall, p = (L - o.pw) / o.k;
  for (const [t, z, h] of [[0, e, 1], [L, L - e, -1]]) { sbQ(F, Math.min(t, z), Math.max(t, z), 0, y0, y1, ec); sbWall(F, t, -o.g, t, 0, -h, 0, y0, y1, ec); sbWall(F, t + h * 0.012, -o.g - 0.06, t + h * 0.012, -o.g + 0.05, -h, 0, y0, y1, ec); const m = s.mark(); sbWall(F, z, -o.g, z, 0, h, 0, y0, y1, shade(ec, 0.9)); s.fineFrom(m); }
  for (let f = 0; f <= n; f++) {
    const y = y0 + f * fh; sbQ(F, e, L - e, 0.02, y - 0.2, y + 0.12, o.slab); const m = s.mark(); if (f) sbFlat(F, e, L - e, -o.g, 0.02, y - 0.2, shade(o.slab, 0.72), -1); if (f < n) sbFlat(F, e, L - e, -o.g, 0.02, y + 0.12, shade(o.slab, 0.85)); else sbFlat(F, 0, L, -o.g, 0, y + 0.02, b.roof); s.fineFrom(m);
    if (f === n) continue; if (o.bars) { sbQ(F, e, L - e, -0.02, y + 0.95, y + 1.07, o.rail); sbQ(F, e, L - e, -0.02, y + 0.5, y + 0.57, o.rail); } else sbQ(F, e, L - e, -0.02, y + 0.12, y + 1.02, o.rail);
    if (o.plants && (f * 7 + b.model) % 3 < o.plants) { const j = (f * 5 + b.model) % o.k; gnHang(F, o.pw + p * j, p * (j + 1), y + 0.98, 0.03, 0.9, f + b.model % 9, 0.9); }
  }
  for (let i = 1; i < o.k; i++) { const t = o.pw / 2 + p * i; sbQ(F, t - o.pw / 2, t + o.pw / 2, 0, y0, y1, o.post); const m = s.mark(); for (const h of [-1, 1]) sbWall(F, t + h * o.pw / 2, -0.3, t + h * o.pw / 2, 0, h, 0, y0, y1, shade(o.post, 0.88)); s.fineFrom(m); }
  if (o.arch && p < 5) { const m = s.mark(); for (let f = 0; f < n; f++) for (let i = 0; i < o.k; i++) { const t0 = i ? o.pw + p * i : e, t1 = i < o.k - 1 ? p * (i + 1) : L - e, r = Math.min(1, (t1 - t0) * 0.42); sbArch(F, t0, t1, y0 + (f + 1) * fh - 0.2 - r, r, y0 + (f + 1) * fh - 0.2, -0.012, o.post, 4); } s.fineFrom(m); }
  return y1;
}

// ---- ground floors ---------------------------------------------------------------------------------------
interface VtGround { gh: number; head: number; c: number; pitch: number; pw: number; arch?: boolean; round?: boolean; inner?: number; line?: number }
// The ground floor of a whole lot. With a deep recessed entrance the wall stands back behind an arcade on each street, and
// otherwise in the front's plane. It returns its top.
function vtGround(K: VtKit, A: VtGround): number {
  const { b, s, R, fr } = K, E = entryOf(b), y1 = SB_G + A.gh, F0 = sbFace(b, s, R, 0);
  if (E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.5) vtArcade(K, A);
  else {
    const rec = 0.4; gnGround(b, s, R, SB_G, y1, A.c, fr, rec + 0.06);
    for (const q of fr) {
      const F = vtFace(K, R, q), D = b.door - F.a, l = q ? [[rec + 0.1, F.L - 0.4]] : [[0.4, (E ? E.keep[0] - F.a : D - 1.4) - 0.4], [(E ? E.keep[1] - F.a : D + 1.4) + 0.4, F.L - 0.4]];
      for (const [t0, t1] of l) if (t1 - t0 > 0.5) sbQ(F, t0, t1, -rec - 0.03, SB_G + 0.4, SB_G + A.head, VT_SHADE);
      const m = s.mark(); sbBase(b, F, { y1, head: A.head, pitch: A.pitch, pier: Math.max(0.5, A.pw), rec, c: A.c, arch: A.arch, entry: "plain", mat: "stucco", fill: (i) => (b.shop && i % 3 !== 1 ? "shop" : b.year > 1960 ? "lobby" : "tall") }); s.fineFrom(m);
      sbQ(F, 0.02, F.L - 0.02, 0.012, SB_G + A.head + 0.02, y1, A.c);
    }
  }
  if (A.line) for (const q of fr) vtBar(vtFace(K, R, q), 0, q ? K.d : K.w, y1 - 0.18, y1 + 0.14, 0.24, A.line, 0, "ftu");
  sbFlat(F0, 0, K.w, -K.d, 0, y1 + 0.01, b.roof); return y1;
}
function vtArcade(K: VtKit, A: VtGround) {
  const { b, s, R, fr } = K, E = entryOf(b)!, g = E.n - b.n0, D = b.door, y1 = SB_G + A.gh, yh = SB_G + A.head, inner = A.inner ?? shade(A.c, 0.84);
  // (A side street's front has the arcade too, unless the door stands too near that corner.)
  const open = [1, 2].map((k) => fr.includes(k) && (k === 1 ? E.keep[0] - R.a0 : R.a1 - E.keep[1]) > g + 0.15), Q: SbRect = { ...R, n0: R.n0 + g, a0: R.a0 + (open[0] ? g : 0), a1: R.a1 - (open[1] ? g : 0) }, F0 = vtFace(K, R, 0), w = F0.L, pd = 0.45;
  gnBody(b, s, Q, SB_G, y1, inner, fr, 0.06);
  for (const q of fr) {   // the wall behind, with its windows and door
    const F = sbFace(b, s, Q, q), segs = q ? [[0.3, F.L - 0.4]] : [[0.3, E.keep[0] - 0.1 - F.a], [E.keep[1] + 0.1 - F.a, F.L - 0.3]]; sbQ(F, 0, F.L, 0, SB_G, y1, inner);
    segs.forEach(([t0, t1], j) => { if (t1 - t0 < 0.9) return; sbQ(F, t0, t1, 0.012, SB_G + 0.45, yh - 0.45, VT_SHADE); const m = s.mark(), k = sbRound((t1 - t0) / 3.6, 1, 6), p = (t1 - t0) / k; for (let i = 0; i < k; i++) sbPic(F, t0 + p * i + (i ? 0.12 : 0), t0 + p * (i + 1) - (i < k - 1 ? 0.12 : 0), 0.026, SB_G + 0.2, yh - 0.35, b.shop && (i + j) % 3 !== 2 ? sbShopGlass(b.shop + i + j) : SB_GLASS, 0xffffff, i + j * 5); s.fineFrom(m); });
  }
  const m0 = s.mark(); lookDoor(s, { side: b.side, a: D, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.white, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK);
  sbFlat(F0, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, shade(lerpColor(A.c, 0xc8c0b0, 0.6), 0.86)); sbFlat(F0, 0, w, -g, 0, yh, shade(A.c, 0.7), -1);
  for (const k of [0, 1]) if (open[k]) { const t0 = k ? w - g : 0; sbFlat(F0, t0, t0 + g, -K.d, -g, SB_G + 0.014, shade(lerpColor(A.c, 0xc8c0b0, 0.6), 0.86)); sbFlat(F0, t0, t0 + g, -K.d, -g, yh, shade(A.c, 0.7), -1); for (const e of [1, -1]) sbWall(F0, t0 + (k ? -0.06 : 0.45), -K.d + (e > 0 ? 0.1 : 0), t0 + g + (k ? -0.45 : 0.06), -K.d + (e > 0 ? 0.1 : 0), 0, e, SB_G, yh, shade(A.c, 0.8)); sbWall(F0, t0 - (k ? 0.06 : 0), -K.d, t0 + g + (k ? 0 : 0.06), -K.d, 0, -1, yh, y1, shade(A.c, 0.8)); }
  s.fineFrom(m0);
  // The ends, and the wall over the openings.
  const lo = D - E.lane - 0.13 - R.a0, hi = R.a1 - D - E.lane - 0.13;
  for (const k of [0, 1]) if (!open[k]) { const cw = Math.min(0.4, k ? hi : lo); if (cw > 0.03) sbBlock(b, s, k ? R.a1 - cw : R.a0, k ? R.a1 : R.a0 + cw, R.n0, R.n0 + g, SB_G, yh, A.c); sbWall(F0, k ? w : 0, -g, k ? w : 0, 0, k ? 1 : -1, 0, yh, y1, A.c); }
  const post = (F: SbFace, t0: number, t1: number) => {
    if (A.round) { const [x, z] = sbPt(F, (t0 + t1) / 2, -(t1 - t0) / 2 - 0.02); s.tubeSeg(x, (SB_G + yh) / 2, z, (t1 - t0) / 2, yh - SB_G, A.c, 6); return; }
    sbQ(F, t0, t1, 0, SB_G, yh, A.c); const m2 = s.mark(); sbWall(F, t0, -pd, t0, 0, -1, 0, SB_G, yh, shade(A.c, 0.92)); sbWall(F, t1, -pd, t1, 0, 1, 0, SB_G, yh, shade(A.c, 0.92)); sbWall(F, t0, -pd, t1, -pd, 0, -1, SB_G, yh, shade(A.c, 0.85)); s.fineFrom(m2);
  };
  for (const q of [0, ...(open[0] ? [1] : []), ...(open[1] ? [2] : [])]) {
    const F = vtFace(K, R, q), L = F.L, bays: [number, number][] = []; sbQ(F, 0, L, 0, yh, y1, A.c);
    const run = (t0: number, t1: number, first: boolean, last: boolean) => {   // openings from t0 to t1, with a post at an end that has none
      const len = t1 - t0; if (len < 0.25) return; const pw = Math.min(A.pw, len * 0.4), a = t0 + (first ? pw : 0), z = t1 - (last ? pw : 0); if (first) post(F, t0, t0 + pw); if (last) post(F, z, t1); if (z - a < 0.3) return; const k = sbRound((z - a + pw) / A.pitch, 1, 7), p = (z - a + pw) / k;
      for (let i = 0; i < k; i++) { const u = a + p * i; if (i) post(F, u - pw, u); bays.push([u, u + p - pw]); }
    };
    if (q) { run(A.pw, L, false, true); }
    else {
      const e0 = open[0] ? 0 : Math.min(0.4, lo), e1 = open[1] ? L : L - Math.min(0.4, hi), hb = Math.max(E.keep[1] - D, (A.pitch - A.pw) / 2); let d0 = D - R.a0 - hb, d1 = D - R.a0 + hb;
      if (d0 - e0 < A.pw + 1.1) d0 = open[0] || d0 - e0 > A.pw + 0.3 ? D - R.a0 - (E.keep[1] - D) : e0; if (e1 - d1 < A.pw + 1.1) d1 = open[1] || e1 - d1 > A.pw + 0.3 ? D - R.a0 + (E.keep[1] - D) : e1;
      bays.push([d0, d1]); if (d0 > e0) run(e0, d0, open[0], true); if (d1 < e1) run(d1, e1, true, open[1]);
    }
    if (A.arch) for (const [t0, t1] of bays) { const r = Math.min((t1 - t0) / 2, yh - E.top - 0.22, 1.7); if (r < 0.2) continue; sbArch(F, t0, t1, yh - r, r, yh, 0, A.c, 5); if (bays.length > 6) continue; const m = s.mark(); for (let i = 0; i < 5; i++) { const at = (j: number, o: number): SbP3 => { const f = Math.PI * j / 5; return [(t0 + t1) / 2 - Math.cos(f) * (t1 - t0) / 2, o, yh - r + Math.sin(f) * r]; }; sbSlope(F, at(i, 0), at(i + 1, 0), at(i + 1, -pd), at(i, -pd), [Math.cos(Math.PI * (i + 0.5) / 5), 0, -1], shade(A.c, 0.8)); } s.fineFrom(m); }
  }
}
// A pergola on R at y: posts, beams, slats and a vine.
function vtPergola(K: VtKit, R: SbRect, y: number, h: number, c: number, v: number) {
  const { s } = K, F = vtFace(K, R, 0), [w, d] = vtSpan(R), k = sbRound(w / 3.6, 1, 6); if (w < 2.5 || d < 2) return;
  for (const o of [0, -d + 0.3]) { const m = s.mark(); for (let i = 0; i <= k; i++) { const t = (w - 0.3) * i / k; sbQ(F, t, t + 0.3, o, y, y + h, c); const m2 = s.mark(); for (const [x, e] of [[t, -1], [t + 0.3, 1]]) sbWall(F, x, o - 0.3, x, o, e, 0, y, y + h, shade(c, 0.9)); sbWall(F, t, o - 0.3, t + 0.3, o - 0.3, 0, -1, y, y + h, shade(c, 0.85)); s.fineFrom(m2); } if (o) s.fineFrom(m); }
  for (const o of [0.1, -d + 0.4]) { const m = s.mark(); vtPlate(F, -0.3, w + 0.3, o - 0.35, o, y + h, y + h + 0.3, c, true); if (o < 0) s.fineFrom(m); }
  const m = s.mark(), j = sbRound(w / 1.2, 3, 12); for (let i = 0; i <= j; i++) { const t = -0.2 + (w + 0.1) * i / j; for (const u of [1, -1]) sbFlat(F, t, t + 0.3, -d - 0.2, 0.35, y + h + (u > 0 ? 0.44 : 0.31), shade(c, u > 0 ? 1 : 0.75), u); } s.fineFrom(m);
  gnHedge(F, w * 0.08, w * 0.62, y + h + 0.3, 0.7, 0.14, -d * 0.7, v, w * 0.28); gnHang(F, w * 0.08, w * 0.62, y + h + 0.32, 0.16, 1.5, v + 5, 1.1, true); for (const [a, z] of [[0.08, 0.35], [0.35, 0.62]]) for (const u of [1, -1]) sbTri(F, [w * a, 0.13, y + h + 0.46], [w * z, 0.13, y + h + 0.46], [w * (a + z) / 2, -d * 0.69, y + h + 0.46], [0, 0, u], shade(GN_GREENS[0], u > 0 ? 1 : 0.8));
}
// The lifts' house on a roof.
const vtHouse = (K: VtKit, R: SbRect, y: number, h: number, c: number) => { const [w, d] = vtSpan(R); if (w < 5 || d < 6) return; const x = w * (0.2 + 0.12 * K.M(90)); sbBlock(K.b, K.s, R.a0 + x, R.a1 - x, R.n0 + d * 0.42, R.n1 - d * 0.14, y, y + h, c); };

// ---- 1889 to 1935: the old port's offices and hotels -------------------------------------------------------
// Painted stucco over an arcade. Its model picks tall arched windows under a cupola, open galleries under a hipped roof of tiles,
// a curved gable with a clock, a belvedere tower at one end, or a loggia with a vine-covered pavilion on the roof.
export const vtHarborHouse: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, d, white, flip, cell } = K, kind = Mi(1, 5), gh = 4.7, n = b.floors - 1, fh = 3.55 + 0.35 * M(2), bay = [2.7, 3.1, 3.6][Mi(3, 3)], hue = lerpColor(b.accent, b.wall, 0.15);
  const y1 = vtGround(K, { gh, head: 3.75, c: M(4) < 0.45 ? white : b.wall, pitch: [3.3, 3.9, 2.9][Mi(5, 3)], pw: 0.55, arch: kind !== 1 && M(6) < 0.8, line: white }), top = y1 + n * fh;
  const cornice = (F: SbFace, y: number, h: number, out: number) => { vtBar(F, 0, F.L, y - h * 0.5, y, out, white, -0.3); vtBar(F, 0, F.L, y - h, y - h * 0.5, out * 0.5, shade(white, 0.92), 0, "feu", true); };
  // Windows in a wall, with shutters of its accent.
  const shutters = (F: SbFace, y0: number, m: number, tall: boolean) => { const k = sbRound(F.L / bay, 1, F.which ? 6 : 9), p = F.L / k, z = s.mark(); if (F.which && !K.fr.includes(F.which)) return; if (k * m > 26) return; for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) for (const e of [-1, 1]) { const t = p * (i + 0.5) + e * p * 0.29; sbQ(F, t - p * 0.075, t + p * 0.075, 0.05, y0 + fh * (f + (tall ? 0.2 : 0.28)), y0 + fh * (f + 0.84), hue); } s.fineFrom(z); };
  const arched = sbVar(FACADE.VICT_GRAND, 2), sash = sbVar(FACADE.PUNCHED, 1), casement = sbVar(FACADE.PUNCHED, [0, 3, 1][Mi(7, 3)]);
  if (kind === 0) {
    vtTier(K, R, y1, n, fh, (F, y0, m) => { const k = sbRound(F.L / bay, 1); sbTiled(F, 0, F.L, 0, y0, fh, m, arched, b.wall, k, cell); const st = Math.max(1, Math.ceil(k / 6)); for (let i = 0; i <= k; i += st) { const t = Math.min(F.L - 0.25, Math.max(0.25, F.L * i / k)); vtBar(F, t - 0.24, t + 0.24, y0, top - 0.7, 0.2, white, 0, "fe"); } cornice(F, top + 0.5, 1.2, 0.8); });
    const F = vtFace(K, R, 0), r = Math.min(2.6, w * 0.19), t = M(8) < 0.5 ? w / 2 : flip ? r + 0.9 : w - r - 0.9, o = -r - 0.8, y = top + 0.5; vtPlate(F, 0.03, w - 0.03, -0.3, 0.04, y, y + 0.75, white);
    sbBlock(b, s, R.a0 + t - r - 0.25, R.a0 + t + r + 0.25, R.n0 - o - r - 0.25, R.n0 - o + r + 0.25, top, y + 1.1, b.wall); vtRing(F, vtOct(t, o, r * 0.86), y + 1.1, y + 4, b.wall, arched, 2.2, 1, cell); vtCap(F, vtOct(t, o, r * 1.02), y + 4.25, white); vtRing(F, vtOct(t, o, r * 1.02), y + 3.95, y + 4.25, white); vtCap(F, vtOct(t, o, r * 1.02), y + 3.95, shade(white, 0.7), -1);
    vtDome(F, t, o, r * 1.0, y + 4.25, r * 1.15, M(9) < 0.5 ? b.roof : hue); const [x, z] = sbPt(F, t, o); s.tubeSeg(x, y + 4.25 + r * 1.15 + 0.9, z, 0.07, 2, white, 4);
  } else if (kind === 1) {
    const g = 1.75, k = sbRound(w / 3.1, 2, 7); vtGallery(K, R, y1, n, fh, { g, k, pw: 0.3, post: white, rail: M(8) < 0.5 ? white : hue, bars: M(8) < 0.5, slab: white, wall: vtPlain(K, casement, b.wall, bay), arch: M(9) < 0.5, plants: 1 });
    const P: SbRect = { a0: R.a0 + 0.02, a1: R.a1 - 0.02, n0: R.n0 - 0.65, n1: R.n1 }, F = vtFace(K, P, 0), rh = Math.min(4.6, 1.7 + w * 0.12); sbFlat(F, 0, F.L, -g - 0.6, 0, top + 0.1, shade(white, 0.75), -1); for (const q of [0, 1, 2, 3]) { const G = sbFace(b, s, P, q); sbQ(G, 0, G.L, 0, top + 0.1, top + 0.34, white); } sbHip(b, s, P, top + 0.34, rh, b.roof, 0.42);
    if (w > 11) { const T = { a0: (P.a0 + P.a1) / 2 - w * 0.13, a1: (P.a0 + P.a1) / 2 + w * 0.13, n0: P.n0 + d * 0.32, n1: P.n0 + d * 0.32 + Math.min(5, d * 0.35) }; sbBlock(b, s, T.a0, T.a1, T.n0, T.n1, top + rh * 0.55, top + rh + 1.7, white); const G = vtFace(K, T, 0); sbTiled(G, 0.2, G.L - 0.2, 0.02, top + rh + 0.2, 1.3, 1, FACADE.OFFICE, white, sbRound(G.L / 1.6, 1), 4); sbHip(b, s, { a0: T.a0 - 0.35, a1: T.a1 + 0.35, n0: T.n0 - 0.35, n1: T.n1 + 0.35 }, top + rh + 1.7, 1.5, b.roof); }
  } else if (kind === 2) {
    const m = Math.min(4.6, Math.max(2.6, w * 0.22)); vtTier(K, R, y1, n, fh, (F, y0, k) => { sbTiled(F, 0, F.L, 0, y0, fh, k, sash, b.wall, sbRound(F.L / bay, 1), cell); shutters(F, y0, k, false); const z = s.mark(); for (let f = 1; f < k; f++) sbQ(F, 0.02, F.L - 0.02, 0.03, y0 + fh * f - 0.1, y0 + fh * f + 0.1, white); s.fineFrom(z); cornice(F, top + 0.35, 0.7, 0.5); });
    const F = vtFace(K, R, 0), y = top + 0.35, h = m * 1.25, c = w / 2, P: [number, number][] = [[-1.55, 0], [-1.5, 0.22], [-1.12, 0.3], [-0.92, 0.62], [-0.62, 0.72], [-0.4, 0.95], [0, 1.08], [0.4, 0.95], [0.62, 0.72], [0.92, 0.62], [1.12, 0.3], [1.5, 0.22], [1.55, 0]].map(([u, v]) => [Math.max(0.03, Math.min(w - 0.03, c + u * m)), y + v * h]);
    for (const [t0, t1] of [[0.03, c - 1.55 * m], [c + 1.55 * m, w - 0.03]]) if (t1 - t0 > 0.2) vtPlate(F, t0, t1, -0.35, 0.1, y, y + 0.7, b.wall);
    for (let i = 0; i + 1 < P.length; i++) { const [t0, u0] = P[i], [t1, u1] = P[i + 1]; if (t1 - t0 < 0.01 && Math.abs(u1 - u0) < 0.01) continue; for (const [o, e] of [[0.1, 1], [-0.4, -1]]) sbSlope(F, [t0, o, y], [t1, o, y], [t1, o, u1], [t0, o, u0], [0, e, 0], b.wall); const z = s.mark(); const up = i < 6 ? -1 : 1; sbSlope(F, [t0, 0.2, u0], [t1, 0.2, u1], [t1, -0.45, u1], [t0, -0.45, u0], [up * Math.abs(u1 - u0) + 0.001 * up, 0, t1 - t0 + 0.01], white); sbSlope(F, [t0, 0.2, u0], [t1, 0.2, u1], [t1, 0.2, u1 - 0.24], [t0, 0.2, u0 - 0.24], [0, 1, 0], white); s.fineFrom(z); }
    const r = m * 0.3, ky = y + h * 0.5, disk = (e: number, o: number, col: number) => { const Q = vtOct(0, 0, e); for (let i = 1; i < 7; i++) sbTri(F, [c + Q[0][0], o, ky + Q[0][1]], [c + Q[i][0], o, ky + Q[i][1]], [c + Q[i + 1][0], o, ky + Q[i + 1][1]], [0, 1, 0], col); }; disk(r * 1.2, 0.13, hue); disk(r, 0.15, white); const z = s.mark(); vtBeam(F, [c, ky], [c, ky + r * 0.8], 0.12, 0.16, 0.17, 0x2c3440); vtBeam(F, [c, ky], [c + r * 0.5, ky - r * 0.25], 0.14, 0.16, 0.18, 0x2c3440); s.fineFrom(z); vtHouse(K, R, top, 2.4, shade(b.wall, 0.9));
  } else if (kind === 3) {
    const tw = Math.max(4.2, Math.min(6.4, w * 0.34)), T = vtPart(R, 0, tw / w, !flip), W = vtPart(R, tw / w, 1, !flip), up = 1 + Mi(8, 2); W.n0 += 0.5;
    vtTier(K, W, y1, n, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, casement, b.wall, sbRound(F.L / bay, 1), cell); if (!F.which) sbSkirt({ ...F, [flip ? "c0" : "c1"]: false }, 0, F.L, top + 0.05, 1.3, 0.8, b.roof); }); const yt = vtTier(K, { ...T, n1: T.n0 + Math.min(d, tw + 1) }, y1, n + up, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, arched, white, sbRound(F.L / 2.8, 1), cell + 5); }), P = { ...T, n1: T.n0 + Math.min(d, tw + 1) };
    if (P.n1 < R.n1 - 1) vtTier(K, { ...T, n0: P.n1 }, y1, n, fh, vtPlain(K, casement, b.wall, bay));
    for (const q of [0, 1, 2, 3]) { const G = vtFace(K, P, q); const fl = q % 3 > 0 && vtFlush(b, P, q - 1); sbQ(G, 0.01, G.L - 0.01, fl ? 0 : 0.02, fl ? yt : yt - 0.3, yt + 1, white); for (const t of [0, G.L - 0.6]) sbQ(G, t, t + 0.6, q % 3 ? -0.012 : 0, yt + 1, yt + 3.6, white); const m = s.mark(); sbArch(G, 0.6, G.L - 0.6, yt + 2.4, 1, yt + 3.6, q % 3 ? -0.012 : 0, white, 6); s.fineFrom(m); sbWall(G, 0.3, -0.35, G.L - 0.3, -0.35, 0, -1, yt + 3.4, yt + 3.6, shade(white, 0.8)); const hw = G.L / 2 - 0.6; for (const [t, e] of [[0.6, hw], [G.L - 0.6, -hw]]) [[0, 0], [0.134, 0.5], [0.5, 0.866], [1, 1], [1, 1.2]].reduce((p, q) => { sbTri(G, [t, -0.03, yt + 3.6], [t + e * p[0], -0.03, yt + 2.4 + p[1]], [t + e * q[0], -0.03, yt + 2.4 + q[1]], [0, -1, 0], shade(white, 0.8)); return q; }); for (const [t0, t1, ya, yb] of [[0.02, G.L - 0.02, yt, yt + 1], [0.02, 0.6, yt + 1, yt + 2.9], [G.L - 0.6, G.L - 0.02, yt + 1, yt + 2.9]]) sbWall(G, t0, -0.03, t1, -0.03, 0, -1, ya, yb, shade(white, 0.86)); sbQ(G, 0, G.L, q % 3 ? 0 : 0.03, yt + 3.6, yt + 3.95, white); }
    const E: SbRect = { a0: P.a0 + (vtFlush(b, P, 0) ? 0.02 : -0.5), a1: P.a1 - (vtFlush(b, P, 1) ? 0.02 : -0.5), n0: P.n0 - 0.5, n1: P.n1 + 0.5 }; sbHip(b, s, E, yt + 3.95, 2.8, b.roof); const f = sbFace(b, s, E, 0); sbFlat(f, 0, f.L, E.n0 - E.n1, 0, yt + 3.95, shade(white, 0.7), -1);
  } else {
    const yl = vtTier(K, R, y1, n - 1, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, casement, b.wall, sbRound(F.L / bay, 1), cell); shutters(F, y0, m, true); for (let f = 0; f < m; f++) sbQ(F, 0.02, F.L - 0.02, 0.025, y0 + fh * f + 0.12, y0 + fh * f + 0.62, f % 2 ? hue : lerpColor(hue, white, 0.45)); }, { roof: false });
    vtGallery(K, R, yl, 1, fh + 0.3, { g: 2, k: sbRound(w / 2.5, 2, 9), pw: 0.42, post: white, rail: white, slab: white, wall: vtPlain(K, arched, b.wall, 2.8), arch: true, plants: 3 }); const y = yl + fh + 0.3; for (const q of K.fr) vtBar(vtFace(K, R, q), 0, q ? d : w, y, y + 0.35, 0.75, white, -0.3);
    vtGreen(K, vtInset(R, 0.5, 0.4), y + 0.02, { hedge: 1.1, sides: [0] }); vtPergola(K, { a0: R.a0 + w * 0.2, a1: R.a1 - w * 0.2, n0: R.n0 + 2, n1: R.n0 + 6 }, y, 3, white, b.model % 31);
  }
};

// ---- 1936 to 1964: the Harbor Board's white offices --------------------------------------------------------
// A white slab whose front is one sun screen, under a sculpted roof. Its model picks a deep grid under a wave, tall fins in a frame under
// a butterfly, shutters set at random under a drum and a funnel, or long shelves beside a plain stair tower under shells.
export const vtBoardOffice: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, d, white, hue, flip, cell } = K, kind = Mi(1, 4), gh = 5, y1 = vtGround(K, { gh, head: 4, c: white, pitch: [4.6, 5.6, 6.4][Mi(2, 3)], pw: M(3) < 0.5 ? 0.7 : 0.55, round: M(3) < 0.5, arch: M(8) < 0.35 }), n0 = b.floors - 1, fh = sbStorey(3.4, y1, n0, VT_MAX - 8);
  // Some stand on a low wing the size of the lot, with a garden on its roof.
  const wing = n0 >= 7 && d > 15 && M(4) < 0.45, pf = wing ? 1 + Mi(5, 2) : 0, n = n0 - pf, wall = lerpColor(b.wall, white, 0.35), yb = wing ? vtTier(K, R, y1, pf, fh, (F, y0, m, h) => { sbTiled(F, 0, F.L, 0, y0, h, m, sbVar(FACADE.OFFICE, 3), white, sbRound(F.L / 3.6, 1), cell); vtCrate(F, y0, m, h, { k: 1, out: 0.5, fin: 0, slab: 0.35, c: white }); }) : y1;
  const x = w > 20 ? 1.2 + w * 0.05 * M(6) : 0, T = vtInset(R, wing ? 3.2 : 0.75, wing && w > 18 ? Math.max(x, w * 0.1) : x), [tw, td] = vtSpan(T), top = yb + n * fh, F = vtFace(K, T, 0); if (wing) vtGreen(K, { ...R, n1: T.n0 }, yb, { trees: 3, h: 3.6, hedge: 1 });
  const blank = (G: SbFace, y0: number, m: number) => { sbSkin(G, y0, top, wall, "stucco"); sbStrip(G, G.L * 0.42, G.L * 0.58, 0.02, y0, fh, m, sbVar(FACADE.OFFICE, 1), 6, 122, wall, 3); };
  const screen = (f: VtSkin): VtSkin => (G, y0, m, h) => (G.which && !K.fr.includes(G.which) ? blank(G, y0, m) : f(G, y0, m, h));
  if (kind === 0) {
    const back = lerpColor(hue, wall, 0.25), p = [3.4, 2.6, 4.2][Mi(7, 3)]; vtTier(K, T, yb, n, fh, screen((G, y0, m) => { const k = sbRound(G.L / p, 2, 14); sbTiled(G, 0, G.L, 0, y0, fh, m, FACADE.OFFICE, back, k, cell); vtCrate(G, y0, m, fh, { k, out: 0.85, fin: 0.28, slab: 0.3, c: white, nib: [!K.fr.includes(1), !K.fr.includes(2)] }); }));
    const k = tw > 24 ? 12 : 8, P = Array.from({ length: k + 1 }, (_, i) => [tw * (0.04 + 0.92 * i / k), top + 2.7 + Math.sin(i / k * Math.PI * (tw > 24 ? 4 : 2) + (flip ? Math.PI : 0)) * 1.05] as const); vtFold(F, P, -td * 0.72, 0.5, 0.35, white, lerpColor(hue, white, 0.3)); vtHouse(K, T, top, 1.5, lerpColor(hue, white, 0.4)); const m = s.mark(); for (const u of [0.12, 0.37, 0.63, 0.88]) { const x = (u - 0.04) / 0.92 * k, i = Math.floor(x); vtPlate(F, tw * u - 0.12, tw * u + 0.12, -1, -0.7, top, P[i][1] + (P[i + 1][1] - P[i][1]) * (x - i) + 0.1, white); } s.fineFrom(m);   // (Each post ends in the sheet it carries.)
  } else if (kind === 1) {
    vtTier(K, T, yb, n, fh, screen((G, y0, m) => { const k = sbRound(G.L / 1.5, 4, 24), e = Math.min(1, G.L * 0.06); sbTiled(G, 0, G.L, 0, y0, fh, m, FACADE.RIBBON, lerpColor(hue, wall, 0.4), sbRound(G.L / 4, 1), cell); vtCrate(G, y0 + 0.5, m, fh, { k, out: 0.6, fin: 0.2, slab: 0, c: white, t0: e, t1: G.L - e, near: k > 14 ? 2 : 0 }); for (const [t0, t1] of [[0, e], [G.L - e, G.L]]) vtBar(G, t0, t1, y0, top, 0.85, white, 0, G.which ? "fe" : "feb"); vtBar(G, 0, G.L, top - 0.9, top + 0.6, 0.86, white, -0.3); vtBar(G, 0, G.L, y0 + 0.05, y0 + 0.6, 0.86, white); }));
    const v = flip ? 0.36 : 0.64; vtHouse(K, T, top, 2, wall); vtFold(F, [[tw * 0.05, top + 4], [tw * v, top + 2.1], [tw * 0.95, top + 4.6]], -td * 0.75, 0.3, 0.4, white, lerpColor(hue, white, 0.2));
  } else if (kind === 2) {
    const p = 2.9; vtTier(K, T, yb, n, fh, screen((G, y0, m) => {
      const k = sbRound(G.L / p, 2, 12), q = G.L / k; sbTiled(G, 0, G.L, 0, y0, fh, m, sbVar(FACADE.OFFICE, 3), wall, k, cell); vtCrate(G, y0, m, fh, { k: 1, out: 0.42, fin: 0, slab: 0.26, c: white, nib: [!K.fr.includes(1), !K.fr.includes(2)] }); const cols = [white, hue, lerpColor(hue, white, 0.55)];
      for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) { const r = M(100 + i * 31 + f * 7 + G.which * 5); if (r > (k * m > 90 ? 0.3 : 0.42)) continue; if (G.which && !i) for (const [x, e] of [[r < 0.2 ? 0.08 : q * 0.44, -1], [r < 0.2 ? q * 0.56 : q - 0.08, 1]]) sbWall(G, x, 0.02, x, 0.4, e, 0, y0 + fh * f + 0.14, y0 + fh * (f + 1) - 0.14, shade(white, 0.8)); sbPic(G, q * i + (r < 0.2 ? 0.08 : q * 0.44), q * (i + 1) - (r < 0.2 ? q * 0.44 : 0.08), 0.4, y0 + fh * f + 0.14, y0 + fh * (f + 1) - 0.14, [FACADE.INDUSTRIAL, 4, 40, 124, 126], cols[Math.floor(r * 50) % 3]); }
    }));
    for (const q of [0, 1, 2]) if (!q || !vtFlush(b, T, q - 1)) vtBar(vtFace(K, T, q), 0, q ? td : tw, top - 0.1, top + 0.9, 0.5, white, -0.3); const r = Math.min(3.4, tw * 0.15, td * 0.28), t = tw * (flip ? 0.3 : 0.7), o = -td * 0.45; vtRing(F, vtOct(t, o, r), top, top + 4.2, white); vtCap(F, vtOct(t, o, r), top + 4.2, white); { const m = s.mark(); vtRing(F, vtOct(t, o, r + 0.02), top + 2.9, top + 3.5, VT_SHADE); s.fineFrom(m); }
    const [cx, cz] = sbPt(F, tw - t, o), h = 5.5, z = Math.min(2, r * 0.8); s.cone(cx, top + h / 2, cz, z, h, lerpColor(hue, white, 0.15), 6); vtRing(F, vtOct(tw - t, o, z * 0.62, 6), top + h * 0.55, top + h, white); vtCap(F, vtOct(tw - t, o, z * 0.62, 6), top + h, white);
  } else {
    const e = Math.min(5, tw * 0.26), A = vtPart(T, 0, e / tw, flip), B = vtPart(T, e / tw, 1, flip); A.n0 -= 0.6; const ya = vtTier(K, A, yb, n + 1, fh, (G, y0, m) => { sbSkin(G, y0, y0 + m * fh, G.which ? wall : hue, "stucco"); if (G.which !== 3) { const z = s.mark(); for (let f = 0; f < m; f++) sbPic(G, G.L * 0.3, G.L * 0.7, 0.02, y0 + fh * f + 1.1, y0 + fh * f + 2, SB_FOUR, 0xffffff, f); s.fineFrom(z); } }); vtBar(vtFace(K, A, 0), 0, e, ya - 0.1, ya + 0.6, 0.1, white, -0.3);
    vtTier(K, B, yb, n, fh, screen((G, y0, m) => { sbTiled(G, 0, G.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 1), wall, sbRound(G.L / 4.4, 1), cell); for (let f = 0; f < m; f++) { const y = y0 + fh * f + fh * 0.86, o = Math.min(0.95, G.high); sbSlope(G, [0.03, 0.02, y + 0.3], [G.L - 0.03, 0.02, y + 0.3], [G.L - 0.03, o, y - 0.06], [0.03, o, y - 0.06], [0, 0.4, 1], white); const z = s.mark(); sbSlope(G, [0.03, 0.02, y + 0.12], [G.L - 0.03, 0.02, y + 0.12], [G.L - 0.03, o, y - 0.18], [0.03, o, y - 0.18], [0, -0.3, -1], shade(white, 0.72)); s.fineFrom(z); sbQ(G, 0.03, G.L - 0.03, o, y - 0.18, y - 0.06, white); } }));
    const G = vtFace(K, B, 0), k = sbRound(G.L / 5.2, 2, 5), p = G.L / k, P: [number, number][] = []; for (let i = 0; i < k; i++) for (let j = i ? 1 : 0; j <= 4; j++) P.push([p * (i + j / 4), top + 1 + Math.sin(Math.PI * j / 4) * p * 0.3]); sbBlock(b, s, B.a0 + 0.6, B.a1 - 0.6, B.n0 + 1.4, B.n1 - 1, top, top + 1.05, VT_SHADE); vtFold(G, P, -td + 0.4, 0.55, 0.3, white);
  }
};

// ---- 1950 to 1975: seaside hotels ---------------------------------------------------------------------------
// White balconies over coloured walls. Its model picks folded balconies under a folded roof, balconies that rise and fall in waves under a round
// lounge, white boxes in a chequer under a garden, or long bands that run into a coloured lift tower.
export const vtShadeHotel: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, flip, cell } = K, kind = Mi(1, 4), gh = 5.1, y1 = vtGround(K, { gh, head: 3.95, c: M(9) < 0.4 ? lerpColor(b.accent, white, 0.45) : white, pitch: [5.2, 4, 6.4][Mi(11, 3)], pw: 0.5, round: kind % 3 === 0, arch: kind === 1 }), n = b.floors - 1, fh = sbStorey(3.15, y1, n, VT_MAX - 6), hue = lerpColor(b.accent, white, [0.15, 0.4][Mi(2, 2)]), hue2 = lerpColor(b.wall, hue, 0.25);
  const x = w > 19 ? 1.2 + w * 0.05 * M(3) : 0, T = vtInset(R, 1.35, x), [tw, td] = vtSpan(T), top = y1 + n * fh, F = vtFace(K, T, 0), out = Math.min(1.9, F.high), room = kind === 3 ? sbVar(FACADE.RIBBON, 1) : sbVar(FACADE.APARTMENT, [0, 2, 3][Mi(4, 3)]), k = kind === 2 ? 2 * sbRound(tw / 6, 2, n > 12 ? 4 : 5) : sbRound(tw / [3.4, 3.9, 4.4][Mi(5, 3)], 2, 11);   // (Two windows to each box of a chequer, so that no box cuts one.)
  // The inside of a balcony on G, from the head of its front down to the wall's foot.
  const tray = (G: SbFace, t0: number, t1: number, o: number, y: number, yt: number) => { const m = s.mark(); sbSlope(G, [t0, o, yt], [t1, o, yt], [t1, 0, y], [t0, 0, y], [0, -1, 1], shade(white, 0.86)); s.fineFrom(m); };
  const side: VtSkin = (G, y0, m) => { if (G.which !== 3 && K.fr.includes(G.which)) { sbTiled(G, 0, G.L, 0, y0, fh, m, room, hue2, sbRound(G.L / 3.8, 1), cell); for (let f = 0; f < m; f++) vtBar(G, 0.5, G.L - 0.5, y0 + fh * f - 0.15, y0 + fh * f + 0.95, 0.8, white, 0, "feu", f % 3 > 0), tray(G, 0.5, G.L - 0.5, 0.78, y0 + fh * f - 0.14, y0 + fh * f + 0.93); } else { sbSkin(G, y0, y0 + m * fh, white, "stucco"); sbStrip(G, G.L * 0.4, G.L * 0.6, 0.02, y0, fh, m, sbVar(FACADE.PUNCHED, 2), 14, 114, white, 3); } };
  // A balcony's edge through points [t, o, foot, head], the last two in metres over y, with its underside, its inside and its ends. `c` colours each stretch.
  const edge = (P: readonly (readonly [number, number, number, number])[], y: number, c: (i: number) => number) => { for (let i = 0; i + 1 < P.length; i++) { const [t0, o0, f0, h0] = P[i], [t1, o1, f1, h1] = P[i + 1]; if (Math.hypot(t1 - t0, o1 - o0) < 0.02) continue; sbSlope(F, [t0, o0, y + f0], [t1, o1, y + f1], [t1, o1, y + h1], [t0, o0, y + h0], [0, 1, 0], c(i)); const m = s.mark(); if (t1 - t0 > 0.05) { sbSlope(F, [t0, o0, y + f0], [t1, o1, y + f1], [t1, 0, y - 0.2], [t0, 0, y - 0.2], [0, 0, -1], shade(white, 0.74)); sbSlope(F, [t0, o0 - 0.01, y + h0 - 0.01], [t1, o1 - 0.01, y + h1 - 0.01], [t1, 0, y - 0.19], [t0, 0, y - 0.19], [0, -1, 1], shade(white, 0.86)); } for (const [q, e] of [[0, -1], [P.length - 1, 1]]) if (q === (e < 0 ? i : i + 1) && P[q][1] > 0.1) { const [t, o, f, h] = P[q]; sbTri(F, [t, o, y + f], [t, o, y + h], [t, 0, y - 0.2], [e, 0, 0], c(i)); } s.fineFrom(m); } };
  vtTier(K, T, y1, n, fh, (G, y0, m, h) => { if (G.which) side(G, y0, m, h); else sbTiled(G, 0, G.L, 0, y0, fh, m, room, kind === 3 ? hue2 : hue, k, cell); });
  const most = Math.min(10, Math.max(4, Math.floor(60 / n))), a0 = 0.03, a1 = tw - 0.03;
  if (kind === 0) {   // each floor folds the other way from the one below
    const z = 2 * sbRound(Math.min(most / 2, tw / 5), 2, 4), tint = lerpColor(white, hue, 0.4); for (let f = 0; f < n; f++) { const up = (i: number) => (i + f) % 2 > 0; edge(Array.from({ length: z + 1 }, (_, i) => [a0 + (a1 - a0) * i / z, up(i) ? out : out * 0.2, up(i) && f ? -0.95 : -0.2, up(i) ? 0.75 : 1.05] as const), y1 + fh * f, (i) => (up(i) ? white : tint)); }
  } else if (kind === 1) {
    const turns = tw > 26 ? 2 : 1, j = Math.max(turns * 4, most), ph = flip ? Math.PI : 0; for (let f = 0; f < n; f++) edge(Array.from({ length: j + 1 }, (_, i) => { const u = Math.sin(i / j * Math.PI * 2 * turns + ph), e = f ? 0.55 * u : 0; return [a0 + (a1 - a0) * i / j, out * (0.6 + 0.4 * u), e - 0.2, e + 0.85] as const; }), y1 + fh * f, () => (f % 4 === 2 ? lerpColor(hue, white, 0.35) : white));
  } else if (kind === 2) {   // (Each box is a white frame, two storeys tall on a tall front.)
    const kk = sbRound(tw / 6, 2, n > 12 ? 4 : 5), q = tw / kk, st = n > 7 ? 2 : 1; for (let v = 0; v * st < n; v++) for (let i = (v + (flip ? 1 : 0)) % 2; i < kk; i += 2) {
      const nf = Math.min(st, n - v * st), h = nf * fh, t0 = q * i + 0.1, t1 = q * (i + 1) - 0.1, y = y1 + fh * v * st + 0.1, yt = y + h - 0.2; sbTiled(F, t0, t1, 0.03, y - 0.1, fh, nf, room, white, 2, cell + i); sbQ(F, t0, t1, out, y, y + 1, white); sbQ(F, t0, t1, out, yt - 0.35, yt, white); sbQ(F, t0, t0 + 0.35, out, y + 1, yt - 0.35, white); sbQ(F, t1 - 0.35, t1, out, y + 1, yt - 0.35, white); if (h > fh * 1.5) sbQ(F, t0 + 0.05, t1 - 0.05, out - 0.3, y + fh - 0.3, y + fh + 0.85, lerpColor(hue, white, 0.55));
      const m = s.mark(); for (const [t, e] of [[t0, -1], [t1, 1]]) sbWall(F, t, 0, t, out, e, 0, y, yt, shade(white, 0.95)); if (v) { sbFlat(F, t0, t1, 0, out, y, shade(white, 0.74), -1); sbFlat(F, t0, t1, 0, out, y + 0.02, shade(white, 0.88)); } sbFlat(F, t0, t1, 0, out, yt, white); sbFlat(F, t0, t1, 0, out, yt - 0.02, shade(white, 0.74), -1); for (const [t, e] of [[t0 + 0.35, 1], [t1 - 0.35, -1]]) sbWall(F, t, 0, t, out, e, 0, y, yt, shade(white, 0.88)); s.fineFrom(m);
    }
  } else {   // long bands, round at one end, that run into a tower at the other
    const e = Math.min(4.6, tw * 0.22), S = vtPart({ ...T, a0: T.a0 + 0.06, a1: T.a1 - 0.06 }, 0, e / tw, flip), at = (t: number) => (flip ? tw - t : t), r = Math.min(1.8, tw * 0.1); sbBlock(b, s, S.a0, S.a1, T.n0 - 1.25, T.n0 + 4, y1, top + 5, hue);
    { const G = sbFace(b, s, { ...S, n0: T.n0 - 1.25 }, 0); sbStrip(G, G.L * 0.32, G.L * 0.68, 0.02, y1, fh, n, FACADE.CURTAIN, 4, 124, white, cell); }
    for (let f = 0; f < n; f++) { const o = out * 0.92, P = ([[e, o], [tw - 0.04 - r, o], [tw - 0.04 - r * 0.3, o * 0.72], [tw - 0.04, 0.02]] as const).map(([t, u]) => [at(t), u, -0.3, 0.95] as const); edge(flip ? P.reverse() : P, y1 + fh * f, () => (f % 5 === 3 ? lerpColor(hue, white, 0.3) : white)); }
  }
  const lift = kind === 3 ? Math.min(4.6, tw * 0.22) : 0;   // (The parapet ends at the lift tower.)
  for (const q of [0, 1, 2]) if (!q || !vtFlush(b, T, q - 1)) vtBar(vtFace(K, T, q), q ? (lift && q === (flip ? 2 : 1) ? 4 : 0) : flip ? 0 : lift, q ? td : flip ? tw - lift : tw, top - 0.2, top + 0.85, 0.25, white, -0.3);
  if (kind === 0) { const j = sbRound(tw / 4, 4, 8), P = { a0: T.a0 + tw * 0.14, a1: T.a1 - tw * 0.14, n0: T.n0 + 1.6, n1: T.n1 - 3 }, G = vtFace(K, P, 0); sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, top, top + 2.9, white); sbTiled(G, 0.2, G.L - 0.2, 0.02, top + 0.4, 2.3, 1, FACADE.CURTAIN, 0xffffff, sbRound(G.L / 3, 1), 2); vtFold(F, Array.from({ length: j + 1 }, (_, i) => [tw * (0.06 + 0.88 * i / j), top + (i % 2 ? 4.8 : 3)] as const), -td + 2.4, 0.2, 0.3, white, lerpColor(hue, white, 0.4)); }
  else if (kind === 1) { const r = Math.min(5.2, tw * 0.24, td * 0.32), t = tw * (flip ? 0.36 : 0.64), o = -r - 1.6; vtRing(F, vtOct(t, o, r), top, top + 3, white, FACADE.CURTAIN, 2.4, 1, cell); vtRing(F, vtOct(t, o, r + 1.2), top + 3, top + 3.6, hue); vtCap(F, vtOct(t, o, r + 1.2), top + 3.6, white); const m = s.mark(); vtCap(F, vtOct(t, o, r + 1.2), top + 3, shade(white, 0.75), -1); s.fineFrom(m); const [x, z] = sbPt(F, t, o); s.tubeSeg(x, top + 6.1, z, 0.12, 5, white, 4); }
  else if (kind === 2) { vtGreen(K, T, top + 0.03, { hedge: 1.2, sides: [0] }); vtPergola(K, { a0: T.a0 + tw * 0.25, a1: T.a1 - tw * 0.25, n0: T.n0 + 2, n1: T.n0 + 6 }, top, 2.8, white, b.model % 31); }
  else { const P = vtPart({ ...T, n0: T.n0 + 2.4, n1: T.n1 - 2.6 }, 0.34, 0.86, flip), G = vtFace(K, P, 0); sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, top, top + 2.8, hue2); sbTiled(G, 0.2, G.L - 0.2, 0.02, top + 0.4, 2.1, 1, FACADE.CURTAIN, 0xffffff, sbRound(G.L / 3, 1), 2); vtPlate(G, -0.9, G.L + 0.9, -(P.n1 - P.n0) - 0.6, 1.5, top + 2.9, top + 3.25, white, true); }
  // The wing over the door: a butterfly, an arch, a thick slab, or a blade that rises to one side.
  const L = Math.min(5.5, tw * 0.34), G = vtFace(K, R, 0), c = Math.max(L + 0.1, Math.min(w - L - 0.1, b.door - G.a)), yw = SB_LOW + 0.25, wing: [number, number][] = kind === 0 ? [[c - L, yw + 0.8], [c, yw], [c + L, yw + 0.8]] : kind === 1 ? [-1, -0.62, 0, 0.62, 1].map((u) => [c + L * 0.8 * u, yw + 1.05 * (1 - u * u)]) : kind === 2 ? [[c - L * 0.7, yw], [c + L * 0.7, yw]] : [[c - L, yw + (flip ? 1.1 : 0)], [c + L, yw + (flip ? 0 : 1.1)]];
  vtFold(G, wing, 0.02, G.high - 0.04, kind === 2 ? 0.75 : 0.2, hue, white);
};

// ---- 1966 to 1985: stacked capsules ----------------------------------------------------------------------------
// White boxes with round windows on lift cores. Its model picks boxes plugged into two cores, clusters bridged between round pylons with
// gardens in the gaps, arms reaching left and right of one core, or a heap that steps down to one side.
export const vtCapsule: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, hue, flip, cell } = K, kind = Mi(1, 4), gh = 5, y1 = vtGround(K, { gh, head: 4, c: lerpColor(b.wall, white, 0.3), pitch: 4.8, pw: 0.7 }), n = b.floors - 1, fh = sbStorey(3.1, y1, n, VT_MAX - 10), H = n * fh, dim = lerpColor(shade(b.wall, 0.72), 0x8fa0a6, 0.3), skins = [white, lerpColor(b.wall, white, 0.4), hue];
  // One capsule on a face: a box `out` proud with a window in it.
  const pod = (F: SbFace, t0: number, t1: number, y0: number, y2: number, out: number, c: number, i: number, lean = false) => {
    out = Math.min(out, F.high); sbQ(F, t0, t1, out, y0, y2, c); const r = Math.min((t1 - t0) * 0.3, (y2 - y0) * 0.3); const m = s.mark(); sbWall(F, t0, 0, t0, out, -1, 0, y0, y2, shade(c, 0.94)); sbWall(F, t1, 0, t1, out, 1, 0, y0, y2, shade(c, 0.94)); sbFlat(F, t0, t1, 0, out, y0, shade(c, 0.7), -1); sbFlat(F, t0, t1, 0, out, y2, shade(c, 0.96)); if (out < 1.5) s.fineFrom(m);   // (A box that stands far out keeps its sides.)
    if (lean || (t1 - t0) > (y2 - y0) * 1.7) { const j = Math.max(1, Math.round((t1 - t0) / (y2 - y0) / 1.1)); for (let z = 0; z < j; z++) vtPort(F, t0 + (t1 - t0) * (z + 0.5) / j, (y0 + y2) / 2, Math.min(r, (t1 - t0) / j * 0.34), out + 0.015, c, i + z, -1); } else vtPort(F, (t0 + t1) / 2, (y0 + y2) / 2, r, out + 0.015, c, i, -1);
  };
  const core = (F: SbFace, t: number, o: number, r: number, y0: number, y2: number, c: number, n = 8) => { const [x, z] = sbPt(F, t, o); s.tubeSeg(x, (y0 + y2) / 2, z, r, y2 - y0, c, n); vtCap(F, Array.from({ length: n }, (_, i) => [t + Math.cos(i * 2 * Math.PI / n) * r, o + Math.sin(i * 2 * Math.PI / n) * r] as const), y2, shade(c, 0.94)); }, tint = (i: number) => skins[M(300 + i) < 0.62 ? 0 : M(300 + i) < 0.86 ? 1 : 2];
  if (kind === 0) {
    const T = vtInset(R, 1.3, w > 18 ? 1.3 : 0), [tw] = vtSpan(T), F = vtFace(K, T, 0), cores = tw > 17 ? 2 : 1, cw = Math.min(3.4, tw * 0.2), cols = sbRound((tw - cores * cw) / 3.9, 2, 5), pw = (tw - cores * cw) / cols, rows = sbRound(n * fh / Math.max(4, pw * 0.8), 3, Math.floor(26 / cols)), rh = H / rows, plan: ("c" | "p")[] = [];
    vtTier(K, T, y1, n, fh, (G, y0, m) => { if (!G.which) sbQ(G, 0, G.L, 0, y0, y0 + m * fh, dim); else if (G.which !== 3) { const k = sbRound(G.L / 4, 2, 5); sbQ(G, 0, G.L, 0, y0, y0 + m * fh, white); sbTiled(G, 0, G.L, 0.012, y0, H / rows, rows, sbVar(FACADE.PUNCHED, 2), white, k, cell); } });
    for (let i = 0; i < cols; i++) { if (cores === 2 ? i === 1 || i === cols - 1 : i === cols >> 1) plan.push("c"); plan.push("p"); } let t = 0, col = 0; const tops: [number, number][] = [];
    for (const z of plan) { if (z === "c") { tops.push([t, t + cw]); vtBar(F, t + 0.1, t + cw - 0.1, y1, y1 + H + 2, 0.9, hue, 0, "fetb"); t += cw; continue; } const sh = col % 2 ? rh * 0.5 : 0; for (let r = 0; r < rows; r++) { const y0 = y1 + rh * r + sh + 0.08, y2 = Math.min(y1 + H + 0.4, y1 + rh * (r + 1) + sh - 0.12), i = col * 17 + r; if (y2 - y0 < rh * 0.7) continue; pod(F, Math.max(0.04, t + 0.09), Math.min(tw - 0.04, t + pw - 0.09), y0, y2, [0.55, 1.15, 1.75][Math.floor(M(400 + i) * 3)], tint(i), i); } t += pw; col++; }
    for (const [i, [a, z]] of tops.entries()) { const h = i ? 3 : 5.4; sbSlope(F, [a, -0.4, y1 + H + h], [z, -0.4, y1 + H + h * 0.55], [z, -4.2, y1 + H + h * 0.55], [a, -4.2, y1 + H + h], [0, 0, 1], shade(hue, 1.05)); for (const [o, e] of [[-0.4, 1], [-4.2, -1]]) sbSlope(F, [a, o, y1 + H], [z, o, y1 + H], [z, o, y1 + H + h * 0.55], [a, o, y1 + H + h], [0, e, 0], hue); sbWall(F, a, -4.2, a, -0.4, -1, 0, y1 + H, y1 + H + h, shade(hue, 0.94)); sbWall(F, z, -4.2, z, -0.4, 1, 0, y1 + H, y1 + H + h * 0.55, shade(hue, 0.94)); }
    vtGreen(K, { ...T, n0: T.n0 + 5 }, y1 + H + 0.03, { trees: 1, hedge: 0.9, sides: [] });
  } else if (kind === 1) {
    const T = vtInset(R, 1.7, 1.25), [tw, td] = vtSpan(T), F = vtFace(K, T, 0), k = tw > 26 ? 3 : 2, r = 1.25, g = Math.max(2, Math.round(n / 5)), each = Math.floor(n / g); let y = y1;
    for (let i = 0; i <= k; i++) { const t = r + (tw - 2 * r) * i / k; core(F, t, 0.1, r, y1, y1 + H + (i % 2 ? 2 : 4), lerpColor(b.wall, white, 0.5)); const m = s.mark(); sbBlock(b, s, T.a0 + t - 1, T.a0 + t + 1, T.n1 - 2, T.n1, y1, y1 + H + 2, white); s.fineFrom(m); }
    sbBlock(b, s, T.a0 + tw * 0.32, T.a1 - tw * 0.32, T.n0 + td * 0.4, T.n1 - 1, y1, y1 + H + 2.4, dim);
    for (let i = 0; i < g; i++) {   // each cluster, and the open floor over it
      const m = (i === g - 1 ? n - each * (g - 1) : each), h = (m - 1) * fh, P = { a0: T.a0 + 0.35, a1: T.a1 - 0.35, n0: T.n0 + 0.2, n1: T.n1 - 0.6 }, c = i % 2 ? lerpColor(b.wall, white, 0.4) : white; y += fh; const yt = vtTier(K, P, y, m - 1, fh, (G, y0, q) => { sbQ(G, 0, G.L, 0, y0, y0 + q * fh, c); if (G.which === 3) return; const bay = (tw - 2 * r) / k, per = sbRound((bay - 1.8) / 5, 1, 2), j = k * per, rr = Math.max(1, Math.min(2, Math.round(h / 4.4))), pw = (bay - 1.8) / per, at = (a: number) => r - 0.35 + bay * Math.floor(a / per) + 0.9 + pw * (a % per); if (!G.which) for (let a = 0; a < j; a++) for (let f = 0; f < rr; f++) { const yy = y0 + h * f / rr; if (M(500 + i * 40 + a * 5 + f) < 0.74) pod(G, at(a) + 0.12, at(a) + pw - 0.12, yy + 0.1, yy + h / rr - 0.1, 0.45 + 0.9 * M(520 + a + f * 7 + i * 3), tint(i * 9 + a * 3 + f), a + f * 3); else vtPort(G, at(a) + pw / 2, yy + h / rr / 2, Math.min(1.1, h / rr * 0.3), 0.012, c, a); } else sbTiled(G, 1.4, G.L - 1.4, 0.012, y0, fh, q, sbVar(FACADE.PUNCHED, 2), c, sbRound((G.L - 2.8) / 3.6, 1), cell); }   // (Pods and side windows stand clear of the pylons.)
      , { back: false });
      const G = vtFace(K, P, 0); sbFlat(G, 0, G.L, -(P.n1 - P.n0), 0, y, shade(c, 0.7), -1); sbWall(G, 0, -(P.n1 - P.n0), G.L, -(P.n1 - P.n0), 0, -1, y, yt, c); vtGreen(K, P, yt + 0.02, { trees: i === g - 1 ? 1 : 0, h: 5, hedge: 1.3, sides: [0], hang: 1, v: i }); y = yt;
    }
  } else if (kind === 2) {
    const T = vtInset(R, 1.5, 1.2), [tw] = vtSpan(T), cw = Math.max(4, tw * 0.3), c0 = tw * (0.5 + (M(6) - 0.5) * 0.12) - cw / 2, C: SbRect = { a0: T.a0 + c0, a1: T.a0 + c0 + cw, n0: T.n0 + 1.6, n1: T.n1 - 1.6 }, g = sbRound(n / 2.4, 3, 6), each = H / g; vtTier(K, C, y1, n + 1, fh, (G, y0, m) => { sbQ(G, 0, G.L, 0, y0, y0 + m * fh, hue); if (G.which !== 3) sbStrip(G, G.L * 0.38, G.L * 0.62, 0.02, y0, fh, m, FACADE.CURTAIN, 4, 124, hue, cell); });
    for (let i = 0; i < g; i++) for (const e of [0, 1]) {   // (an arm each side at every level, a long one across from a short one)
      const long = (i + e) % 2 === 0, reach = (e ? tw - c0 - cw : c0) * (long ? 1 : 0.55), y0 = y1 + each * i + (e ? each * 0.42 : 0.1), h = each * 0.8, P: SbRect = e ? { a0: C.a1, a1: C.a1 + reach, n0: T.n0 + (long ? 0 : 1), n1: T.n1 - (long ? 2 : 0.4) } : { a0: C.a0 - reach, a1: C.a0, n0: T.n0 + (long ? 0 : 1), n1: T.n1 - (long ? 2 : 0.4) }; if (y0 + h > y1 + H + 1 || reach < 1.4) continue;
      const c = tint(i * 5 + e * 3); sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y0, y0 + h, c); const G = vtFace(K, P, 0); { const z = s.mark(); sbFlat(G, 0, G.L, P.n0 - P.n1, 0, y0, shade(c, 0.68), -1); s.fineFrom(z); } const j = sbRound(reach / 3.8, 1, 2); for (let a = 0; a < j; a++) vtPort(G, G.L * (a + 0.5) / j, y0 + h / 2, Math.min(h * 0.3, G.L / j * 0.32), 0.015, c, a + i * 3); const S = vtFace(K, P, e ? 2 : 1); { const z = s.mark(); vtPort(S, S.L * 0.3, y0 + h / 2, h * 0.26, 0.015, c, i, -1); s.fineFrom(z); }
      if (long) { gnHedge(G, 0.2, G.L - 0.2, y0 + h, 1.1, -0.15, -1.2, i * 5 + e, reach / 2); }
    }
    for (const [u, h] of [[0.2, 6], [0.62, 3.4]]) sbBlock(b, s, C.a0 + cw * u, C.a0 + cw * (u + 0.22), C.n0 + 0.5, C.n0 + 2, y1 + H + fh, y1 + H + fh + h, white);
  } else {
    const T = vtInset(R, 1.2, w > 18 ? 1.25 : 0), [tw] = vtSpan(T), cols = sbRound(tw / 5.2, 3, 5), pw = tw / cols, rh = Math.max(3.8, H / 7, pw * 0.72), F = vtFace(K, T, 0), tall = Array.from({ length: cols }, (_, i) => { const u = flip ? 1 - (i + 0.5) / cols : (i + 0.5) / cols; return Math.max(1, Math.round(Math.max(1, Math.round((H / rh) * Math.min(1, 0.32 + 0.8 * u + 0.16 * (M(30 + i) - 0.5)))) * rh / fh)); }); let base = y1 + H;   // (`tall`: the storeys of each stack)
    for (let i = 0; i < cols; i++) {
      const ch = tall[i], P = { ...T, a0: T.a0 + pw * i, a1: T.a0 + pw * (i + 1), n0: T.n0 + 0.17 * (i % 2) + 0.35 * Math.floor(2 * M(40 + i)) }, yt = vtTier(K, P, y1, ch, fh, (G, y0, m) => sbQ(G, 0, G.L, 0, y0, y0 + m * fh, G.which ? white : dim), { party: white }), G = vtFace(K, P, 0), rr = Math.max(1, Math.round(ch * fh / rh)), r1 = ch * fh / rr;
      for (let r = 0; r < rr; r++) { const e = (M(600 + i * 20 + r) - 0.5) * 0.7, over = (j: number) => tall[j] * fh >= r1 * (r + 1) - 0.1; pod(G, Math.max(over(i - 1) ? -0.3 : 0.04, 0.12 + e), Math.min(over(i + 1) ? pw + 0.3 : pw - 0.04, pw - 0.12 + e),   // (A box reaches past its stack only over a neighbour as tall.)
        y1 + r1 * r + 0.1, y1 + r1 * (r + 1) - 0.1, 0.5 + 0.35 * ((i + r) % 3), tint(i * 11 + r), r + i); }
      vtGreen(K, P, yt + 0.02, { trees: i === 1 ? 1 : 0, h: 3.4, hedge: 1.2, sides: [0], hang: 0.8, v: i }); if (i === (flip ? 0 : cols - 1)) base = Math.min(base, yt);
    }
    const t = flip ? pw * 0.5 : tw - pw * 0.5; core(F, t, -6, 1.5, base, y1 + H + 4.5, hue);
  }
};

// ---- 1966 to 1985: deep frames -----------------------------------------------------------------------------------
// Pale concrete cast in deep frames that shade every window. Its model picks splayed piers under a heavy crown, a front that flares out at its foot
// and its head, stacks of canted bays, or solid corner shafts that carry blocks of windows with a garden between.
export const vtGridSlab: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, hue, cell } = K, kind = Mi(1, 4), stone = lerpColor(b.wall, white, 0.3), gh = 5.4, y1 = vtGround(K, { gh, head: 4.2, c: stone, pitch: [5.6, 4.4, 6.8][Mi(8, 3)], pw: 1, arch: kind === 1 || M(9) < 0.3 }), n = b.floors - 1, fh = sbStorey(3.4, y1, n, VT_MAX - 5), T = vtInset(R, 1.1, w > 19 ? 1.3 + w * 0.04 * M(2) : 0), [tw] = vtSpan(T), top = y1 + n * fh, dark = shade(stone, 0.78);
  // Piers with splayed sides between openings, and a sloped sill at each storey.
  const splay = (F: SbFace, y0: number, m: number, k: number, deep: number, pw: number, row = 1) => {
    const L = F.L, p = L / k, o = Math.min(deep, F.high), sp = Math.min(p * 0.17, 0.6), yt = y0 + m * fh;
    for (let i = 0; i <= k; i++) { const t = p * i, a = Math.max(0.02, t - pw / 2), z = Math.min(L - 0.02, t + pw / 2); sbQ(F, a, z, o, y0, yt, stone); if (i) sbWall(F, a, o, Math.max(0.02, a - sp), 0.02, -1, 0.5, y0, yt, shade(stone, 0.93)); if (i < k) sbWall(F, z, o, Math.min(L - 0.02, z + sp), 0.02, 1, 0.5, y0, yt, shade(stone, 0.93)); }
    for (const [t, e] of [[0.02, -1], [L - 0.02, 1]]) sbWall(F, t, 0, t, o, e, 0, y0, yt, stone);
    for (let f = 0; f < m; f += row) { const y = y0 + fh * f; sbQ(F, 0.03, L - 0.03, o - 0.03, y - 0.12, y + 0.38, stone); sbSlope(F, [0.03, o - 0.03, y + 0.38], [L - 0.03, o - 0.03, y + 0.38], [L - 0.03, 0.02, y + 0.9], [0.03, 0.02, y + 0.9], [0, 0.4, 1], shade(stone, 1.04)); if (m < 13) { const z = s.mark(); sbFlat(F, 0.03, L - 0.03, 0.02, o - 0.03, y - 0.12, shade(stone, 0.68), -1); s.fineFrom(z); } }
  };
  const glass = [FACADE.CURTAIN, sbVar(FACADE.OFFICE, 3), sbVar(FACADE.CURTAIN, 3)][Mi(3, 3)], end = (F: SbFace, y0: number, m: number) => { sbSkin(F, y0, y0 + m * fh, stone, "concrete"); sbStrip(F, F.L * 0.4, F.L * 0.6, 0.02, y0, fh, m, sbVar(FACADE.BRUTALIST, 1), 20, 108, stone, 4); };
  const front = (f: (F: SbFace, y0: number, m: number) => void): VtSkin => (F, y0, m) => (F.which && !K.fr.includes(F.which) ? end(F, y0, m) : f(F, y0, m));
  const crown = (P: SbRect, y: number, h: number, o: number, slots: number) => { for (const q of [0, 1, 2, 3]) { const F = vtFace(K, P, q); if (q % 3 && vtFlush(b, P, q - 1)) { sbQ(F, 0, F.L, -0.02, y, y + h, stone); continue; } vtBar(F, 0, F.L, y, y + h, o, stone, -0.4); const k = q % 3 ? 0 : slots, m = s.mark(); for (let i = 0; i < k; i++) sbQ(F, F.L * (i + 0.18) / k, F.L * (i + 0.82) / k, Math.min(o, F.high) + 0.015, y + h * 0.28, y + h * 0.72, VT_SHADE); if (q) s.fineFrom(m); } };
  if (kind === 0) {
    const k = sbRound(tw / [3.4, 4.4, 5.4][Mi(4, 3)], 3, 10); vtTier(K, T, y1, n, fh, front((F, y0, m) => { const j = F.which ? sbRound(F.L / 4, 2, 5) : k; sbTiled(F, 0, F.L, 0, y0, fh, m, glass, 0xffffff, j, cell); splay(F, y0, m, j, 0.95, 0.4); })); crown(T, top, 3.4, 0.84, sbRound(tw / 4, 3, 8)); vtHouse(K, T, top + 1, 4, dark);
  } else if (kind === 1) {
    // Ribs that lean out to a wide foot and a wide head.
    const k = sbRound(tw / 4, 3, 9), Q = { ...T, n0: T.n0 + 1.9 }; vtTier(K, Q, y1, n, fh, front((F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 2), stone, F.which ? 3 : k, cell); if (F.which) splay(F, y0, m, 3, 0.6, 0.5); })); const F = vtFace(K, Q, 0), o = Math.min(2.9, F.high), prof: [number, number][] = [[y1, o], [y1 + fh * 2, 0.6], [top - fh * 2.6, 0.6], [top + 0.6, o]];
    for (let i = 0; i <= k; i++) { const t = 0.32 + (tw - 0.64) * i / k; for (let j = 0; j < 3; j++) { const [ya, oa] = prof[j], [yb, ob] = prof[j + 1], lo = j === 0 ? -0.6 : j === 2 ? -0.6 : 0; sbSlope(F, [t - 0.3, oa, ya], [t + 0.3, oa, ya], [t + 0.3, ob, yb], [t - 0.3, ob, yb], [0, 1, lo], white); const m = s.mark(); for (const e of [-1, 1]) sbSlope(F, [t + e * 0.3, 0, ya], [t + e * 0.3, oa, ya], [t + e * 0.3, ob, yb], [t + e * 0.3, 0, yb], [e, 0, 0], shade(white, 0.86)); s.fineFrom(m); } }
    crown({ ...Q, n0: Q.n0 - o + 0.1 }, top + 0.6, 2.2, 0.1, 0); sbFlat(F, 0, tw, 0, o, top + 0.6, shade(stone, 0.72), -1); for (let f = 1; f < n; f++) { const m = s.mark(); sbBar(F, 0.4, tw - 0.4, y1 + fh * f - 0.1, y1 + fh * f + 0.1, 0.3, stone, 0, "f"); s.fineFrom(m); } vtGreen(K, { ...T, n0: T.n0 + 2, n1: T.n1 - 2 }, top + 2.4, { trees: 2, hedge: 1.2, sides: [0] });
  } else if (kind === 2) {
    const k = sbRound(tw / 6.6, 2, 6), p = tw / k, bw = p * 0.76, o = 1.25; vtTier(K, T, y1, n, fh, front((F, y0, m) => { if (F.which) { sbTiled(F, 0, F.L, 0, y0, fh, m, glass, 0xffffff, 3, cell); splay(F, y0, m, 3, 0.7, 0.5); } else sbSkin(F, y0, y0 + m * fh, lerpColor(hue, stone, 0.55), "concrete"); })); const F = vtFace(K, T, 0);
    for (let i = 0; i < k; i++) {   // (some bays stop short of the top or start high)
      const c = p * (i + 0.5), lo = M(5) < 0.5 && i % 2 ? 1 : 0, hi = n - (i % 2 === (M(5) < 0.5 ? 1 : 0) ? 0 : Math.max(1, Math.min(4, n >> 2))), y0 = y1 + lo * fh + 0.1, yt = y1 + hi * fh, t0 = c - bw / 2, t1 = c + bw / 2, sp = bw * 0.27, oo = Math.min(o, F.high), m = hi - lo, tile = sbVar(FACADE.OFFICE, 3); sbWall(F, t0, 0, t0 + sp, oo, -1, 0.7, y0, yt, stone, tile, cell + i, 1, 0, m); sbWall(F, t1 - sp, oo, t1, 0, 1, 0.7, y0, yt, stone, tile, cell + i + 4, 1, 0, m); sbQ(F, t0 + sp, t1 - sp, oo, y0, yt, stone); sbStrip(F, t0 + sp + 0.12, t1 - sp - 0.12, oo + 0.015, y0, (yt - y0) / m, m, tile, 6, 122, stone, cell + i + 2);
      for (const [y, u, col] of [[y0, -1, dark], [yt, 1, white]] as const) { sbTri(F, [t0, 0, y], [t0 + sp, oo, y], [t1 - sp, oo, y], [0, 0, u], col); sbTri(F, [t0, 0, y], [t1 - sp, oo, y], [t1, 0, y], [0, 0, u], col); } if (hi < n) gnHedge(F, t0 + sp, t1 - sp, yt, 0.9, oo - 0.1, 0.2, i, 1.4);
    } crown(T, top, 2, 0.5, 0); vtHouse(K, T, top, 4.4, dark);
  } else {
    const e = Math.max(2.4, tw * 0.13), k = Math.max(3, Math.round(n * 0.45)), gap = 1, B = { ...T, n0: T.n0 + 0.9, a0: T.a0 + e, a1: T.a1 - e }; vtTier(K, { ...T, n0: T.n0 + 3 }, y1, n, fh, front((F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, glass, 0xffffff, sbRound(F.L / 4, 1), cell); if (F.which) { splay(F, y0, m, 3, 0.4, 0.5); vtBar(F, 0.03, F.L, top - 0.3, top + 0.2, 0.42, stone, -0.3); } }));   // (A coping closes the piers' tops.)
    for (const u of [0, 1]) { const P = { ...T, a0: u ? T.a1 - e : T.a0, a1: u ? T.a1 : T.a0 + e, n1: T.n0 + 3 }, G = vtFace(K, P, 0); vtTier(K, P, y1, n + 1, fh, (F, y0, m) => sbSkin(F, y0, y0 + m * fh, stone, "concrete"), { back: false }); const m = s.mark(); for (let f = 1; f < n; f += 2) sbQ(G, e / 2 - 0.25, e / 2 + 0.25, 0.015, y1 + fh * f, y1 + fh * f + 1.8, VT_SHADE); s.fineFrom(m); }
    const j = sbRound((tw - 2 * e) / 3.6, 2, 8); for (const [f0, m] of [[0, k], [k + gap, n - k - gap]]) { const P = { ...B, n1: T.n0 + 3 }, y0 = y1 + f0 * fh; if (m < 1) continue; vtTier(K, P, y0, m, fh, (F, ya, q) => { sbTiled(F, 0, F.L, 0, ya, fh, q, glass, 0xffffff, j, cell); if (!F.which) splay(F, ya, q, j, 0.8, 0.4); }, { back: false }); if (f0) { const G = vtFace(K, P, 0); sbFlat(G, 0, G.L, -2.1, 0, y0, shade(stone, 0.7), -1); } else vtGreen(K, P, y0 + m * fh, { trees: 0, hedge: 1.4, sides: [0], hang: 1.4 }); }
    { const F = vtFace(K, T, 0), y = y1 + k * fh; for (const u of [0.3, 0.7]) gnTree(b, s, T.a0 + tw * u, T.n0 + 2, y, fh * 0.95, u * 9); vtBar(F, 0.03, tw - 0.03, top, top + 2.4, 0.3, stone, -0.5); } vtHouse(K, T, top, 4.4, hue);
  }
};

// ---- 1987 to 2023: sky gardens --------------------------------------------------------------------------------------
// Storeys whose front part is cut away in places. A cut is a stretch (0 to 1) of the front, open `deep` back to a glass wall, with a garden on its floor.
interface VtZone { n: number; cuts: readonly (readonly [number, number])[] }
function vtCarve(K: VtKit, T: SbRect, y0: number, fh: number, zones: readonly VtZone[], deep: number, skin: VtSkin, edge: number): number {
  const { b, s } = K, [tw] = vtSpan(T), n = zones.reduce((a, z) => a + z.n, 0), Q = { ...T, n1: T.n0 + deep }, F = vtFace(K, T, 0); let nth = 0; vtTier(K, { ...T, n0: T.n0 + deep }, y0, n, fh, (G, a, m, h) => (G.which ? skin(G, a, m, h) : sbTiled(G, 0, G.L, 0, a, h, m, sbVar(FACADE.CURTAIN, 3), 0xffffff, sbRound(G.L / 3.4, 1), K.cell))); let y = y0;
  zones.forEach((Z, i) => {
    let u = 0; const solid: [number, number][] = []; for (const [a, z] of Z.cuts) { if (a - u > 0.02) solid.push([u, a]); u = z; } if (1 - u > 0.02) solid.push([u, 1]); const yt = y + Z.n * fh, cuts = Z.cuts;
    for (const [a, z] of solid) vtTier(K, vtPart(Q, a, z), y, Z.n, fh, skin, { back: false, roof: false, inner: [...(a > 0.01 ? [1] : []), ...(z < 0.99 ? [2] : [])], bare: (G, ya, m, h) => sbTiled(G, 0, G.L, 0, ya, h, m, sbVar(FACADE.CURTAIN, 3), 0xffffff, 1, K.cell) });
    for (const [a, z] of cuts) {
      const P = vtPart(Q, a, z), t0 = tw * a, t1 = tw * z; vtGreen(K, P, y + 0.03, { trees: 0, hedge: 1.3, sides: [0, ...(a < 0.01 ? [1] : []), ...(z > 0.99 ? [2] : [])], hang: 1.3, v: i * 3 }); const c = (t1 - t0) > 15 && zones.length < 7 ? 2 : 1; for (let j = 0; j < c; j++) { const m = s.mark(); gnTree(b, s, P.a0 + (P.a1 - P.a0) * (j + 0.5) / c, T.n0 + deep * 0.5, y, Math.min(Z.n * fh * 0.85, 6.4, (t1 - t0) / c * 1.35) * (j % 2 ? 0.8 : 1), i * 5 + j); if (j || nth++ % 2) s.fineFrom(m); }
      sbFlat(F, t0, t1, -deep, 0, yt, shade(edge, 0.8), -1); for (const [t, h] of [[t0, 1], [t1, -1]]) if (t > 0.1 && t < tw - 0.1) { const m = s.mark(); vtBar(F, h > 0 ? t - 0.3 : t, h > 0 ? t : t + 0.3, y, yt, 0.08, edge, 0, "f"); s.fineFrom(m); }
    }
    if (i) sbBar(F, 0, tw, y - 0.2, y + 0.2, 0.1, edge, 0, "f"); y = yt;
  });
  sbFlat(F, 0, tw, -deep, 0, y + 0.01, b.roof); return y;
}
// A low base the size of the lot, with a garden on its roof. It returns its top and the storeys left for the tower.
function vtPodium(K: VtKit, G: VtGround, pf: number, fh: number, skin: VtSkin, trees = 2, clear?: SbRect): number {
  const y1 = vtGround(K, G), y = pf ? vtTier(K, K.R, y1, pf, fh, skin) : y1, R = K.R; vtGreen(K, clear ? { ...R, n1: clear.n0 + 0.3 } : R, y + 0.02, { trees, h: 3.2, hedge: 1, hang: 0.9 }); return y;
}
// Pale glass, with planted openings. Its model picks blocks parted by whole open floors, corners cut away by turns, a tall opening through the middle, or
// openings that climb across the front like a stair.
export const vtSkyGarden: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, flip, cell } = K, kind = Mi(1, 4), frame = lerpColor(b.wall, VT_WHITE, 0.6), T = vtInset(R, 2 + 1.2 * M(2), w > 17 ? 1.4 + w * 0.04 : 0, 0.8), [tw, td] = vtSpan(T), pf = Mi(3, 3), G: VtGround = { gh: 5.2, head: 4.2, c: frame, pitch: 5.4, pw: 0.45 }, n = b.floors - 1 - pf, fh = sbStorey(3.45, SB_G + G.gh + pf * 3.45, n, VT_MAX - 2), tile = [vtPale(FACADE.CURTAIN, 3), vtPale(FACADE.CURTAIN, 0), vtPale(FACADE.OFFICE, 3), vtPale(FACADE.CURTAIN, 1)][Mi(4, 4)], bay = [3.4, 2.4, 4.2][Mi(5, 3)], line = Mi(6, 3);
  const skin: VtSkin = (F, y0, m, h) => { sbTiled(F, 0, F.L, 0, y0, h, m, tile, frame, sbRound(F.L / bay, 1), cell + F.which * 9); if (F.which === 3 || F.L < 2) return; const z = s.mark(); if (line === 0) for (let f = 1; f < m; f += F.which ? 2 : 1) sbBar(F, 0, F.L, y0 + f * h - 0.1, y0 + f * h + 0.1, 0.16, white, 0, "f"); else if (line === 1) { const k = sbRound(F.L / 3.4, 1, F.which ? 1 : 8); for (let i = 0; i <= k; i++) { const t = 0.07 + (F.L - 0.14) * i / k; sbBar(F, t - 0.07, t + 0.07, y0, y0 + m * h, 0.35, white, 0, F.which || (F.L < tw * 0.9 && i > 0 && i < k) ? "f" : "fe"); }
    if (line === 1 && F.which) { sbWall(F, 0.14, 0, 0.14, 0.35, 1, 0, y0, y0 + m * h, white); for (const e of [-1, 1]) sbWall(F, F.L - (e < 0 ? 0.14 : 0.002), 0, F.L - (e < 0 ? 0.14 : 0.002), 0.35, e, 0, y0, y0 + m * h, white); if (F.n > T.n0 + 1) { sbWall(F, -0.35, 0, -0.35, 0.35, -1, 0, y0, y0 + m * h, white); sbWall(F, -0.35, 0, 0, 0, 0, -1, y0, y0 + m * h, white); } }   // (The corner fin's other sides. One set back behind an opening shows its front too.)
    } s.fineFrom(z); if (m > 2 && line === 2) for (let f = 2; f < m; f += 2) sbBar(F, 0, F.L, y0 + f * h - 0.2, y0 + f * h + 0.2, 0.05, white, 0, "f"); };
  const y0 = vtPodium(K, G, pf, 3.45, skin, 0, T), deep = Math.min(3.6, td * 0.3), zones: VtZone[] = [];
  if (kind === 0) {   // whole open floors
    const g = n > 17 ? 4 : n > 10 ? 3 : 2, each = Math.floor((n - (g - 1) * 2) / g); for (let i = 0; i < g; i++) { zones.push({ n: i === g - 1 ? n - (each + 2) * (g - 1) : each, cuts: [] }); if (i < g - 1) zones.push({ n: 2, cuts: [[0, 1]] }); }
  } else if (kind === 1) {   // corners by turns
    const m = Math.max(3, Math.ceil(n / 4)); let left = n, i = 0; while (left > 0) { const k = left < m * 1.6 ? left : m, c = 0.3 + 0.12 * M(20 + i), l = (i % 2 === 0) === flip; zones.push({ n: k, cuts: [l ? [0, c] : [1 - c, 1]] }); left -= k; i++; if (left > 2 && M(7) < 0.5) { zones.push({ n: 1, cuts: [] }); left--; } }
  } else if (kind === 2) {   // a tall window through the middle
    const c = 0.34 + 0.1 * M(7), a = (1 - c) / 2 + (M(8) - 0.5) * 0.14, lo = Math.max(1, Math.round(n * 0.22)), hi = Math.max(2, Math.round(n * 0.2)), mid = n - lo - hi, h = Math.max(2, Math.round(mid / Math.max(1, Math.min(3, Math.round(mid / 4))))); zones.push({ n: lo, cuts: [] }); let left = mid; while (left > 0) { const k = left < h * 1.6 ? left : h; zones.push({ n: k, cuts: [[a, a + c]] }); left -= k; } zones.push({ n: hi, cuts: [] });
  } else {   // a stair of openings
    const g = Math.max(3, Math.min(4, Math.round(n / 3))), c = Math.max(0.24, 1 / g + 0.06); let left = n; for (let i = 0; i < g; i++) { const k = i === g - 1 ? left : Math.round(left / (g - i)), u = (1 - c) * (flip ? 1 - i / (g - 1) : i / (g - 1)); zones.push({ n: k, cuts: [[u, u + c]] }); left -= k; }
  }
  const y = vtCarve(K, T, y0, fh, zones, deep, skin, white), F = vtFace(K, T, 0);
  if (M(9) < 0.5) { for (const q of [0, 1, 2, 3]) if (!(q % 3) || !vtFlush(b, T, q - 1)) { const H = vtFace(K, T, q); vtBar(H, 0, H.L, y, y + 2.2, 0.06, white, -0.2); if (!q) sbTiled(H, 0.3, H.L - 0.3, 0.075, y + 0.3, 1.6, 1, tile, frame, sbRound(H.L / bay, 1), 3); } const B = vtInset(T, 1, 1, 1); sbBlock(b, s, B.a0, B.a1, B.n0, B.n1, y, y + 1.18, white); vtGreen(K, B, y + 1.2, { trees: 2, h: 5, hedge: 1.6, sides: [0] }); }
  else { vtGreen(K, T, y + 0.02, { trees: 1, h: 3.9, hedge: 1.3, hang: 1, deep: td * 0.4 }); vtPlate(F, tw * 0.18, tw * 0.82, -td * 0.8, -1, y + 4.4, y + 4.75, white, true); vtHouse(K, T, y, 4.4, frame); }
};

// ---- 1990 to 2023: planted terraces -------------------------------------------------------------------------------------
// White floors with planted edges. Its model picks blocks that step down to one side, bands that shift so that a terrace winds up round the tower,
// long balconies of uneven length, or a front that steps back from the street.
export const vtTerraceTower: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, d, white, flip, cell } = K, kind = Mi(1, 4), wall = lerpColor(b.wall, white, 0.35), G: VtGround = { gh: 5, head: 4, c: white, pitch: 5, pw: 0.6, round: M(2) < 0.4 }, tile = [vtPale(FACADE.PUNCHED, 2), vtPale(FACADE.OFFICE, 3), vtPale(FACADE.CURTAIN, 3), vtPale(FACADE.RIBBON, 1)][Mi(3, 4)], y1 = SB_G + G.gh, n = b.floors - 1, fh = sbStorey(3.3, y1, n, VT_MAX - 3), bay = [3.2, 4][Mi(4, 2)], out = 0.4 + 0.45 * M(5);
  // Glass behind white floor edges, with planting on some of them.
  const skin = (plants: number, o = out): VtSkin => (F, y0, m, h) => {
    sbTiled(F, 0, F.L, 0, y0, h, m, tile, wall, sbRound(F.L / bay, 1), cell + F.which * 9); if (F.which === 3) return; for (let f = 0; f <= m; f += F.which && m > 4 ? 3 : 1) vtBar(F, 0, F.L, y0 + f * h - 0.2, y0 + f * h + 0.22, o, white, 0, F.which || y0 + f * h > VT_HIGH ? "f" : "ftu", F.which > 0 || (f % (m > 6 ? 3 : 2) > 0 && m > 3)); { const q = Math.min(o, F.high), z = s.mark(); for (let f = 0; f <= m; f += F.which && m > 4 ? 3 : 1) { const ya = y0 + f * h - 0.2, yb = ya + 0.42; if (F.which && kind === 2) { sbWall(F, -q, 0, -q, q, -1, 0, ya, yb, white); sbWall(F, -q, 0, 0, 0, 0, -1, ya, yb, shade(white, 0.85)); } if (!F.which && kind % 3 === 0 && m > 4 && f % 3) for (const [c, t0, t1, e] of [[F.c0, -q, 0, -q], [F.c1, F.L, F.L + q, F.L + q]] as const) if (c) { sbWall(F, t0, 0, t1, 0, 0, -1, ya, yb, shade(white, 0.85)); if (ya > VT_HIGH) sbWall(F, e, 0, e, q, e < 0 ? -1 : 1, 0, ya, yb, white); } } s.fineFrom(z); } if (F.which && !K.fr.includes(F.which)) return;
    let left = F.which ? 0 : kind ? 2 : 1; for (let f = 1; f < m && plants; f++) { const r = M(700 + f * 3 + F.which * 50 + Math.round(y0)), l = F.L * (0.2 + 0.25 * M(730 + f)), t = (F.L - l) * r; if (r * 97 % 1 < plants && left-- > 0) gnHedge(F, Math.max(0.05, t), t + l, y0 + f * h + 0.2, 0.95, Math.min(o, F.high) - 0.05, 0.02, f * 3, l); }
  };
  if (kind === 0) {
    vtGround(K, G); const g = w > 24 ? 4 : 3, sh = [1, 0.74, 0.5, 0.3, 0.16].slice(0, g), us = Array.from({ length: g }, (_, i) => 0.24 - 0.02 * g + 0.05 * (g - i)), sum = us.reduce((a, x) => a + x, 0); let u = 0;
    for (let i = 0; i < g; i++) { const u1 = u + us[i] / sum, P = vtPart({ ...R, n0: R.n0 + 0.6 + 0.7 * (i % 2) }, u, u1, flip), k = Math.max(1, Math.round(n * (sh[i] + 0.08 * (M(20 + i) - 0.5) * (i ? 1 : 0)))), y = vtTier(K, P, y1, Math.min(n, k), fh, skin(0.35)); vtGreen(K, P, y + 0.23, { lift: true, trees: i && i < 3 ? 1 : 0, h: 4.6, hedge: 1.3, hang: i < 2 ? 1.3 : 0, v: i * 4, near: i > 0 }); if (!i) vtPergola(K, vtInset(P, 2.5, Math.max(0.6, (P.a1 - P.a0) * 0.18), Math.max(2, d - 8)), y + 0.2, 2.8, white, 4); u = u1; }
  } else if (kind === 1) {
    vtGround(K, G); vtGreen(K, { ...R, n1: R.n0 + Math.min(d, 9) }, y1 + 0.02, { hedge: 1 }); const T = vtInset(R, 0.8, w > 17 ? 1.2 : 0), [tw, td] = vtSpan(T), m = n > 16 ? 4 : n > 9 ? 3 : 2, g = Math.max(2, Math.round(n / m)), e = Math.max(1.7, Math.min(4, tw * 0.15)), z = Math.min(2.6, td * 0.16); let y = y1, left = n; const boxes: [SbRect, number, number][] = [];
    for (let i = 0; i < g; i++) { const k = i === g - 1 ? left : m, a = (i + (flip ? 2 : 0)) % 4, P = { a0: T.a0 + (a === 1 || a === 2 ? e : 0), a1: T.a1 - (a === 3 || a === 0 ? e : 0), n0: T.n0 + (a === 2 || a === 3 ? z : 0), n1: T.n1 - (a === 0 || a === 1 ? z : 0) }; boxes.push([P, y, k]); left -= k; y += k * fh; }
    boxes.forEach(([P, y0, k], i) => { vtTier(K, P, y0, k, fh, skin(0)); const N = boxes[i + 1]?.[0], F = sbFace(b, s, P, 0), yt = y0 + k * fh + 0.23; if (i) { sbFlat(F, 0, F.L, P.n0 - P.n1, 0, y0 - 0.02, shade(white, 0.75), -1); sbWall(F, 0, 0, F.L, 0, 0, -1, y0 - 0.2, y0 - 0.02, shade(white, 0.85)); } if (!N) { vtGreen(K, P, yt, { lift: true, trees: 2, h: 5, hedge: 1.4, hang: 1 }); return; }
      const v = i * 5; if (N.n0 > P.n0 + 0.5) vtGreen(K, { ...P, n1: N.n0 }, yt, { hedge: 1.6, sides: [0], hang: 1.2, v }); if (N.a0 > P.a0 + 0.5) vtGreen(K, { ...P, n0: Math.max(P.n0, N.n0), a1: N.a0 }, yt, { lift: true, trees: 1, h: 4.2, hedge: 1.2, sides: [0], hang: 1.2, v: v + 1, near: i > 0 }); if (N.a1 < P.a1 - 0.5) vtGreen(K, { ...P, n0: Math.max(P.n0, N.n0), a0: N.a1 }, yt, { lift: true, trees: 1, h: 4.2, hedge: 1.2, sides: [0], hang: 1.2, v: v + 2, near: i > 0 }); });
  } else if (kind === 2) {
    const T = vtInset(R, 1.7, w > 17 ? 1.4 : 0), [tw] = vtSpan(T), y0 = vtPodium(K, G, 0, fh, skin(0), 0, T), F = vtFace(K, T, 0), o1 = Math.min(2.3, F.high), y = vtTier(K, T, y0, n, fh, (H, a, m, h) => (H.which ? skin(0.3, 0.7)(H, a, m, h) : sbTiled(H, 0, H.L, 0, a, h, m, tile, wall, sbRound(H.L / bay, 1), cell)));
    for (let f = 1; f <= n; f++) {   // a balcony with cut corners at each floor, and shrubs in its longer end
      const yy = y0 + fh * f, a = f % 3 === 0, r = M(40 + f), t0 = f === n ? 0.05 : tw * (a ? 0.02 : 0.24 * r), t1 = f === n ? tw - 0.05 : tw * (a ? 0.76 + 0.2 * r : 0.98 - 0.1 * r), o = f === n ? 1.2 : o1 * (0.62 + 0.38 * M(80 + f)), cut = 0.9; sbWall(F, t0, 0.02, t0 + cut, o, -1, 0.8, yy - 0.2, yy + 0.24, white); sbQ(F, t0 + cut, t1 - cut, o, yy - 0.2, yy + 0.24, white); sbWall(F, t1 - cut, o, t1, 0.02, 1, 0.8, yy - 0.2, yy + 0.24, white);
      const m = s.mark(); sbSlope(F, [t0 + cut, o, yy - 0.2], [t1 - cut, o, yy - 0.2], [t1, 0, yy - 0.2], [t0, 0, yy - 0.2], [0, 0, -1], shade(white, 0.72)); sbSlope(F, [t0 + cut, o, yy + 0.24], [t1 - cut, o, yy + 0.24], [t1, 0, yy + 0.24], [t0, 0, yy + 0.24], [0, 0, 1], shade(white, 0.94)); s.fineFrom(m); const l = (t1 - t0) * (0.3 + 0.25 * M(60 + f)), s0 = r < 0.5 ? t0 + cut : t1 - cut - l; if (f < n) { const m2 = s.mark(); gnHedge(F, s0, s0 + l, yy + 0.2, 1.25, o - 0.05, o - 0.9, f * 7, l); if (f % 2) s.fineFrom(m2); if (f % 2 && yy < VT_HIGH) { const z = s.mark(); gnHang(F, s0, s0 + l, yy + 0.1, o + 0.03, 1.1, f, 1.9); s.fineFrom(z); } }
    }
    vtGreen(K, T, y + 0.25, { lift: true, trees: 2, h: 5, hedge: 1.4 });
  } else {
    vtGround(K, G); const g = Math.max(3, Math.min(5, Math.round(n / 3), Math.floor((d - 6) / 1.9))), st = Math.min(2.6, (d - 7) / g), x = w > 20 ? 1.3 : 0; let y = y1, left = n, P = { ...R, n0: R.n0 + 0.5 };
    for (let i = 0; i < g; i++) { const k = i === g - 1 ? left : Math.max(1, Math.round(n / g * (i ? 1 : 0.8))), yt = vtTier(K, P, y, k, fh, skin(i === g - 1 ? 0.2 : 0, 0.35)), N = { ...P, n0: P.n0 + st, a0: P.a0 + (i % 2 === (flip ? 1 : 0) ? x * 1.4 : 0), a1: P.a1 - (i % 2 === (flip ? 0 : 1) ? x * 1.4 : 0) }; left -= k; if (i === g - 1) { vtGreen(K, P, yt + 0.23, { lift: true, trees: 1, h: 5, hedge: 1.2, hang: 1 }); break; } vtGreen(K, { ...P, n1: N.n0 }, yt + 0.23, { lift: true, trees: i < 3 ? 1 : 0, h: 3.6, hedge: 1.4, sides: [0], hang: 1.6, v: i * 3, near: i > 0 }); for (const e of [0, 1]) if (e ? P.a1 - N.a1 > 1 : N.a0 - P.a0 > 1) { const Q = e ? { ...P, a0: N.a1, n0: N.n0 } : { ...P, a1: N.a0, n0: N.n0 }; vtGreen(K, Q, yt + 0.23, { hedge: 1.1, sides: [e + 1], v: i }); } y = yt; P = N; }
  }
};

// ---- 1987 to 2015: sails ---------------------------------------------------------------------------------------------------
// Walls of glass on R whose tops follow `h` (metres over y0 at 0 to 1 across), closed by a glass roof.
function vtSail(K: VtKit, T: SbRect, y0: number, fh: number, m: number, h: (u: number) => number, tile: number, frame: number, lean = 0) {
  const { b, s } = K, [tw, td] = vtSpan(T), F = vtFace(K, T, 0), B = sbFace(b, s, T, 3), low = Math.min(h(0), h(1)); { const z = s.mark(); gnBody(b, s, T, y0, y0 + low + Math.min(0, lean), frame, [0, 1, 2, 3], 0.06); s.fineFrom(z); }
  for (let i = 0; i < m; i++) {
    const u0 = i / m, u1 = (i + 1) / m, h0 = h(u0), h1 = h(u1);
    for (const [G, dy] of [[F, 0], [B, lean]] as const) { const f = Math.max(1, Math.floor((Math.min(h0, h1) + dy) / fh + 0.02)), y = y0 + f * fh; sbTiled(G, tw * u0, tw * u1, 0, y0, fh, f, tile, frame, sbRound(tw / m / 3.2, 1), K.cell + i * 2); if (Math.max(h0, h1) - f * fh + dy > 0.05) sbSlope(G, [tw * u0, 0, y], [tw * u1, 0, y], [tw * u1, 0, Math.max(y, y0 + h1 + dy)], [tw * u0, 0, Math.max(y, y0 + h0 + dy)], [0, 1, 0], VT_PANE); }
    sbSlope(F, [tw * u0, 0, y0 + h0], [tw * u1, 0, y0 + h1], [tw * u1, -td, y0 + h1 + lean], [tw * u0, -td, y0 + h0 + lean], [h0 - h1, 0, tw / m], lerpColor(VT_PANE, VT_WHITE, 0.35));
    const up = 0.025 * Math.hypot(1, (h1 - h0) * m / tw);   // (The cap stands clear of the glass, however steep.)
    sbSlope(F, [tw * u0, 0.3, y0 + h0 + up], [tw * u1, 0.3, y0 + h1 + up], [tw * u1, 0.3, y0 + h1 - 0.6], [tw * u0, 0.3, y0 + h0 - 0.6], [0, 1, 0], VT_WHITE); const z = s.mark(); sbSlope(F, [tw * u0, 0.3, y0 + h0 + up], [tw * u1, 0.3, y0 + h1 + up], [tw * u1, -0.3, y0 + h1 + up], [tw * u0, -0.3, y0 + h0 + up], [h0 - h1, 0, tw / m], VT_WHITE); sbSlope(F, [tw * u0, 0.3, y0 + h0 - 0.6], [tw * u1, 0.3, y0 + h1 - 0.6], [tw * u1, 0, y0 + h1 - 0.6], [tw * u0, 0, y0 + h0 - 0.6], [h1 - h0, 0, -tw / m], shade(VT_WHITE, 0.78)); for (const [j, u, y, e] of [[0, u0, h0, -1], [m - 1, u1, h1, 1]]) if (i === j) sbWall(F, tw * u, 0, tw * u, 0.3, e, 0, y0 + y - 0.6, y0 + y, VT_WHITE); s.fineFrom(z);
  }
  for (const [q, u] of [[1, 0], [2, 1]]) { const G = vtFace(K, T, q), plain = vtFlush(b, T, q - 1), f = Math.max(1, Math.floor((h(u) + Math.min(0, lean)) / fh + 0.02)), y = y0 + f * fh; if (plain) sbQ(G, 0, G.L, 0, y0, y, shade(frame, 0.96)); else sbTiled(G, 0, G.L, 0, y0, fh, f, tile, frame, sbRound(G.L / 3.2, 1), K.cell + q * 9); sbSlope(G, [0, 0, y], [G.L, 0, y], [G.L, 0, Math.max(y, y0 + h(u) + lean)], [0, 0, Math.max(y, y0 + h(u))], [0, 1, 0], plain ? shade(frame, 0.96) : VT_PANE); }   // (A side's top follows the roof back.)
}
// Glass with a white mast or fins over a planted base. Its model picks a top cut on one slope, the curve of a filled sail, a bowed front that rises to
// its middle between fins, or two blades that lean apart about a mast.
export const vtSailTower: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, flip, cell } = K, kind = Mi(1, 4), frame = lerpColor(b.wall, VT_WHITE, 0.55), T = vtInset(R, 2.2, w > 17 ? 1.5 + w * 0.05 * M(2) : 0.02, 0.8), [tw, td] = vtSpan(T), pf = Mi(3, 3), base = Mi(7, 3), tile = [vtPale(FACADE.CURTAIN, 3), vtPale(FACADE.CURTAIN, 1), vtPale(FACADE.RIBBON, 1), vtPale(FACADE.CURTAIN, 0)][Mi(4, 4)];
  const y0 = vtPodium(K, { gh: 5.2, head: 4.2, c: white, pitch: 5.6, pw: 0.45, round: base !== 2, arch: base === 2 }, pf, 3.6, (G, a, m, h) => { vtPlain(K, base === 2 ? vtPale(FACADE.RIBBON, 1) : vtPale(FACADE.OFFICE, 3), base === 1 ? K.hue : white, base === 2 ? 5 : 3.6, base === 1 ? 0 : 1)(G, a, m, h); if (base === 1 && G.which < 3) vtCrate(G, a, m, h, { k: sbRound(G.L / 2.2, 2, 14), out: 0.4, fin: 0.2, slab: 0, c: white, near: 2 }); }, 3, T), n = b.floors - 1 - pf, fh = sbStorey(3.45, y0, n, VT_MAX - 4), H = n * fh, F = vtFace(K, T, 0), U = (u: number) => (flip ? 1 - u : u);
  const lines = (h: (u: number) => number, G = F) => { const L = G.L, z = s.mark(); for (let f = 2; f < n; f += 2) { const y = f * fh; let a = 0, e = 1; for (let i = 0; i <= 24; i++) if (h(i / 24) > y + 0.6) { a = i / 24; break; } for (let i = 24; i >= 0; i--) if (h(i / 24) > y + 0.6) { e = i / 24; break; } if (e - a > 0.08) sbBar(G, a ? L * a : 0, e < 1 ? L * e : L, y0 + y - 0.12, y0 + y + 0.12, 0.18, white, 0, "f"); } s.fineFrom(z); };
  const mast = (t: number, o: number, y: number, h: number) => { const [x, z] = sbPt(F, t, o); s.tubeSeg(x, y + h / 2, z, 0.22, h, white, 5); };
  if (kind === 0) {
    const lo = 0.6 + 0.12 * M(5), h = (u: number) => H * (lo + (1 - lo) * U(u)); vtSail(K, T, y0, fh, tw > 24 ? 5 : 4, h, tile, frame, M(6) < 0.5 ? -2.5 : 0); lines(h); const t = flip ? 0.35 : tw - 0.35; vtBar(F, t - 0.35, t + 0.35, y0, y0 + H + 1, 0.75, white, 0, "fetb"); mast(t, 0.2, y0 + H, 9);
    const m = s.mark(); for (let i = 1; i < 4; i++) { const u = flip ? 1 - i * 0.22 : i * 0.22; vtBar(F, tw * u - 0.1, tw * u + 0.1, y0, y0 + h(u), 0.4, white, 0, "fe"); } s.fineFrom(m);
  } else if (kind === 1) {
    const lo = 0.3 + 0.12 * M(5), h = (u: number) => H * (lo + (1 - lo) * Math.sqrt(Math.max(0, 1 - (1 - U(u)) ** 2.2))); vtSail(K, T, y0, fh, tw > 24 ? 9 : 7, h, tile, frame); lines(h); const t = flip ? 0.25 : tw - 0.25; vtBar(F, t - 0.25, t + 0.25, y0, y0 + H, 0.7, white, 0, "feb"); mast(t, 0.1, y0 + H - 0.5, 7);
    const m = s.mark(); for (const v of [0.35, 0.68]) for (let i = 0; i < 5; i++) { const g = (u: number) => { const x = flip ? 1 - u : u; return [0.25 + (tw - 0.5) * x, y0 + h(x) * v] as const; }; vtBeam(F, g(i / 5), g((i + 1) / 5), 0.35, 0.02, 0.25, white); } s.fineFrom(m);
  } else if (kind === 2) {
    const k = tw > 24 ? 8 : 6, bow = Math.min(2.6, td * 0.2), P: [number, number][] = []; for (let i = 0; i <= k; i++) { const u = i / k; P.push([tw * u, -bow * (2 * u - 1) ** 2]); } const back: [number, number][] = [[tw, -td], [0, -td]], all = [...P, ...back], top = y0 + H; { const z = s.mark(); gnBody(b, s, { a0: T.a0 + 0.05, a1: T.a1 - 0.05, n0: T.n0 + bow + 0.1, n1: T.n1 - 0.06 }, y0, top, frame, [], 0); s.fineFrom(z); }
    vtRing(F, all, y0, top, frame, tile, 3.2, n, cell); vtCap(F, all, top, b.roof); const cr = 4 + tw * 0.2, rise = (u: number) => 1.2 + cr * (M(5) < 0.6 ? Math.sin(Math.PI * u) : U(u));
    for (let i = 0; i < k; i++) { const [t0, o0] = P[i], [t1, o1] = P[i + 1], r0 = top + rise(i / k), r1 = top + rise((i + 1) / k); for (const [e, c] of [[1, VT_PANE], [-1, shade(VT_PANE, 0.85)]]) sbSlope(F, [t0, o0 - (e < 0 ? 0.12 : 0), top], [t1, o1 - (e < 0 ? 0.12 : 0), top], [t1, o1 - (e < 0 ? 0.12 : 0), r1], [t0, o0 - (e < 0 ? 0.12 : 0), r0], [0, e, 0], c); sbSlope(F, [t0, o0 + 0.05, r0], [t1, o1 + 0.05, r1], [t1, o1 + 0.05, r1 - 0.5], [t0, o0 + 0.05, r0 - 0.5], [0, 1, 0], white); sbSlope(F, [t0, o0 + 0.05, r0], [t1, o1 + 0.05, r1], [t1, o1 - 0.3, r1], [t0, o0 - 0.3, r0], [0, 0, 1], white); }
    for (let i = 0; i <= k; i++) { const [t, o] = P[i], a = Math.max(0.03, t - 0.13), z = Math.min(tw - 0.03, t + 0.13), y = top + rise(i / k) + 0.8; sbQ(F, a, z, o + 0.6, y0, y, white); const m = s.mark(); sbWall(F, a, o - 0.2, a, o + 0.6, -1, 0, y0, y, shade(white, 0.92)); sbWall(F, z, o - 0.2, z, o + 0.6, 1, 0, y0, y, shade(white, 0.92)); sbWall(F, a, o - 0.2, z, o - 0.2, 0, -1, top, y, shade(white, 0.85)); s.fineFrom(m); }
    { const z = s.mark(); for (let f = 1; f < n; f += 2) for (let i = 0; i < k; i++) sbWall(F, P[i][0], P[i][1] + 0.06, P[i + 1][0], P[i + 1][1] + 0.06, 0, 1, y0 + f * fh - 0.15, y0 + f * fh + 0.15, white); s.fineFrom(z); } vtHouse(K, vtInset(T, 3, 1.5), top, 3, frame);
  } else {
    const c = 0.52 + 0.06 * M(5), g = Math.min(1.6, tw * 0.07) / tw, A = vtPart(T, 0, c - g / 2, flip), B = { ...vtPart(T, c + g / 2, 1, flip), n0: T.n0 + 1.4 }, hA = (u: number) => H * (0.78 + 0.22 * (flip ? 1 - u : u)), hB = (u: number) => H * (0.44 + 0.3 * (flip ? u : 1 - u)); vtSail(K, A, y0, fh, 3, hA, tile, frame); vtSail(K, B, y0, fh, 3, hB, vtPale(FACADE.RIBBON, 3), frame);
    const C = vtPart({ ...T, n0: T.n0 + 2.4 }, c - g / 2, c + g / 2, flip), t = C.a0 - T.a0 + (C.a1 - C.a0) / 2; sbBlock(b, s, C.a0, C.a1, C.n0, C.n1, y0, y0 + H * 0.72, white); mast(t, -0.6, y0, H + 10); for (let i = 1; i < 6; i++) { const y = y0 + H * 0.13 * i; sbQ(F, t - g * tw / 2, t + g * tw / 2, -0.5, y - 0.15, y + 0.15, white); } lines(hA, vtFace(K, A, 0));
    const G = vtFace(K, B, 0); for (let f = 1; f * fh < H * 0.42; f += 3) { sbBar(G, 0.2, G.L - 0.2, y0 + f * fh - 0.2, y0 + f * fh + 0.02, 0.75, white, 0, "feut"); gnHedge(G, 0.2, G.L - 0.2, y0 + f * fh, 1, 0.7, 0.02, f, 2.2); }
  }
};

// ---- 2010 to 2023: timber ------------------------------------------------------------------------------------------------------
// Honey timber over pale glass, with a green roof. Its model picks a frame of posts and beams with gardens in some bays, long braces that cross the
// front, boxes shifted over each other, or a row of gables behind timber slats.
export const vtTimberTower: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, flip, cell } = K, kind = Mi(1, 4), wood = b.mat === "wood" && vtLight(b.wall) > 120 ? lerpColor(b.wall, VT_HONEY, 0.75) : VT_HONEY, pale = lerpColor(wood, VT_WHITE, 0.35), tile = [vtPale(FACADE.OFFICE, 2), vtPale(FACADE.OFFICE, 3), vtPale(FACADE.CURTAIN, 3)][Mi(2, 3)], y1 = vtGround(K, { gh: 5, head: 4, c: M(3) < 0.5 ? wood : white, pitch: 4.6, pw: 0.5, inner: shade(pale, 0.9) }), n = b.floors - 1, fh = sbStorey(3.4, y1, n, VT_MAX - 8), glass = (F: SbFace, y0: number, m: number, bay = 3.4) => sbTiled(F, 0, F.L, 0, y0, fh, m, tile, kind === 1 ? white : lerpColor(pale, white, 0.4), sbRound(F.L / bay, 1), cell + F.which * 9);
  const roof = (P: SbRect, y: number, trees = 3) => { for (const q of [0, 1, 2]) if (!q || !vtFlush(b, P, q - 1)) vtBar(vtFace(K, P, q), 0, vtFace(K, P, q).L, y - 0.1, y + 0.4, 0.8, wood, -0.3); vtGreen(K, vtInset(P, 0.35, 0.32, 0.4), y + 0.32, { trees, h: 3.6, hedge: 1.2, sides: [0], edge: 0.12 }); };
  if (kind === 0) {
    const T = vtInset(R, 0.8, w > 19 ? 1.3 : 0), [tw] = vtSpan(T), k = sbRound(tw / [3.6, 4.6][Mi(4, 2)], 2, 8), row = Mi(5, 2) + 1, p = tw / k; const y = vtTier(K, T, y1, n, fh, (F, y0, m) => { glass(F, y0, m); if (F.which === 3) return; vtCrate(F, y0, m, fh, { k: F.which ? sbRound(F.L / 5, 2, 4) : k, out: 0.75, fin: 0.42, slab: 0.4, so: 0.6, c: wood, sc: pale, row: m > 5 ? row : 1 }); }), F = vtFace(K, T, 0);
    let left = 9; for (let f = 0; f < n; f++) for (let i = 0; i < k; i++) { const r = M(800 + i * 19 + f); if (r < Math.min(0.24, 10 / k / n) && left-- > 0) { const t0 = p * i + 0.3, t1 = p * (i + 1) - 0.3, yy = y1 + fh * f; if ((i + f) % 3) gnHedge(F, t0, t1, yy + 0.2, 1.1, 0.5, 0.05, i + f * 3, 2); else sbPic(F, t0, t1, 0.3, yy + 0.2, yy + fh - 0.2, [FACADE.INDUSTRIAL, 4, 40, 124, 126], wood); } } roof(T, y);
  } else if (kind === 1) {
    const T = vtInset(R, 0.9, w > 19 ? 1.4 : 0), H = n * fh, y = vtTier(K, T, y1, n, fh, (F, y0, m) => { glass(F, y0, m); if (F.which === 3) return; const z = s.mark(); for (let f = 1; f < m; f++) sbBar(F, 0, F.L, y0 + f * fh - 0.14, y0 + f * fh + 0.14, 0.12, white, 0, "f"); s.fineFrom(z); const L = F.L, c = F.which ? 1 : Math.max(1, Math.round(L / 11)), v = Math.max(1, Math.min(5, Math.round(H / (L / c) / (0.9 + 0.5 * M(5))))), o = Math.min(0.55, F.high), p = L / c, h = H / v; for (let i = 0; i < c; i++) for (let j = 0; j < v; j++) { const a = [p * i + 0.45, y0 + h * j + 0.2] as const, e = [p * (i + 1) - 0.45, y0 + h * (j + 1) - 0.2] as const; if (M(6) < 0.5 || F.which) { vtBeam(F, a, e, 0.55, 0.02, o, wood); vtBeam(F, [e[0], a[1]], [a[0], e[1]], 0.55, 0.02, o - 0.03, wood); } else { const up = (i + j) % 2 === 0; vtBeam(F, up ? a : [a[0], e[1]], up ? e : [e[0], a[1]], 0.6, 0.02, o, wood); } }
      for (let j = 0; j <= v; j++) vtBar(F, 0, L, y0 + h * j - 0.25, y0 + h * j + 0.25, 0.62, pale, 0, "ftu"); for (const t of [0.02, L - 0.62]) vtBar(F, t, t + 0.6, y0, y0 + H, 0.6, wood, 0, "fe"); }); roof(T, y, 4);
  } else if (kind === 2) {
    const T = vtInset(R, 0.4, w > 17 ? 1.2 : 0), [tw] = vtSpan(T), g = Math.max(2, Math.min(4, Math.round(n / 3))), e = Math.max(1.3, tw * 0.12); let y = y1, left = n; const L: [SbRect, number, number][] = [];
    for (let i = 0; i < g; i++) { const k = i === g - 1 ? left : Math.max(1, Math.round(n / g)), a = (i + (flip ? 1 : 0)) % 2; L.push([{ a0: T.a0 + (a ? e * (1 + 0.8 * M(20 + i)) : 0), a1: T.a1 - (a ? 0 : e * (1 + 0.8 * M(20 + i))), n0: T.n0 + (i % 2 ? 1.9 : 0.3), n1: T.n1 - (i % 2 ? 0 : 1) }, y, k]); left -= k; y += k * fh; }
    L.forEach(([P, y0, k], i) => { const slat = M(30 + i) < 0.6, yt = vtTier(K, P, y0, k, fh, (F, a, m) => { glass(F, a, m, 3); if (F.which === 3) return; for (const yy of [a, a + m * fh - 0.45]) vtBar(F, 0, F.L, yy, yy + 0.45, 0.5, wood, 0, F.which ? "f" : "ftu", F.which > 0); for (const t of [0.02, F.L - 0.4]) vtBar(F, t, t + 0.38, a, a + m * fh, 0.49, wood, 0, F.which && t > 0.1 ? "f" : "fe", F.which > 0); if (F.which && !K.fr.includes(F.which)) return; if (slat || F.which) { const j = sbRound(F.L / (F.which ? 6 : 2), 2, 7); vtCrate(F, a + 0.45, 1, m * fh - 0.9, { k: j, t0: 0.55, t1: F.L - 0.55, out: 0.4, fin: 0.14, slab: 0, c: i % 2 ? pale : wood, near: 2 }); } else for (let f = 1; f < m; f++) vtBar(F, 0.4, F.L - 0.4, a + f * fh - 0.2, a + f * fh + 0.2, 0.35, pale, 0, "ftu"); }), N = L[i + 1]?.[0]; const F = sbFace(b, s, P, 0); if (i) sbFlat(F, 0, F.L, P.n0 - P.n1, 0, y0 - 0.01, shade(pale, 0.8), -1); if (!N) { vtGreen(K, P, yt + 0.02, { trees: 3, hedge: 1.2, hang: 0.9, edge: 0.3 }); return; }
      if (N.n0 > P.n0 + 0.5) vtGreen(K, { ...P, n1: N.n0 }, yt + 0.02, { hedge: 1.1, sides: [0], hang: 1, v: i }); if (N.a0 > P.a0 + 0.5) vtGreen(K, { ...P, n0: Math.max(P.n0, N.n0), a1: N.a0 }, yt + 0.02, { trees: 1, h: 3, hedge: 1.1, sides: [0, 1], v: i + 2 }); if (N.a1 < P.a1 - 0.5) vtGreen(K, { ...P, n0: Math.max(P.n0, N.n0), a0: N.a1 }, yt + 0.02, { trees: 1, h: 3, hedge: 1.1, sides: [0, 2], v: i + 4 }); });
  } else {
    const g = w > 24 ? 4 : w > 15 ? 3 : 2, T = { ...R, n0: R.n0 + 0.6 }; for (let i = 0; i < g; i++) {
      const P = { ...vtPart(T, i / g, (i + 1) / g), n0: T.n0 + (i % 2 ? 1.6 : 0), n1: T.n1 - 0.4 }, k = Math.max(1, n - (g > 2 || n > 4 ? [0, 2, 1, 3][(i + (flip ? 1 : 0) + b.model % 2) % 4] : i)), [pw, pd] = vtSpan(P), yt = vtTier(K, P, y1, k, fh, (F, y0, m) => { glass(F, y0, m, 3); if (F.which === 3) return; for (let f = 0; f <= m; f++) vtBar(F, 0, F.L, y0 + f * fh - 0.18, y0 + f * fh + 0.18, 0.3, pale, 0, F.which ? "f" : "fu", F.which > 0 || f % 2 > 0); if (!F.which) vtCrate(F, y0, m, fh, { k: sbRound(F.L / 1.4, 3, 6), out: 0.45, fin: 0.16, slab: 0, c: wood, near: 2 }); }), F = vtFace(K, P, 0), h = pw * (0.42 + 0.2 * M(7)), o = 0.65, c = i % 2 && M(8) < 0.5 ? 0.05 : 0.5;
      const rg = [pw * c, yt + h] as const; sbTri(F, [0.02, 0, yt], [pw - 0.02, 0, yt], [rg[0], 0, rg[1]], [0, 1, 0], VT_PANE); sbTri(F, [0.02, -pd, yt], [pw - 0.02, -pd, yt], [rg[0], -pd, rg[1]], [0, -1, 0], pale); const m = s.mark(); for (const u of [0.25, 0.5, 0.75]) { const t = pw * u, hh = u < c ? h * u / c : h * (1 - u) / (1 - c); sbQ(F, t - 0.09, t + 0.09, 0.05, yt, yt + hh, wood); } s.fineFrom(m); vtFold(F, [[0.02, yt], rg, [pw - 0.02, yt]], -pd, o, 0.35, i % 2 ? lerpColor(0x6cb84c, wood, 0.15) : wood, pale);
    }
  }
};

// ---- 1984 to 1999: the old port remembered -------------------------------------------------------------------------------------------
// Pastel walls with outsize arches, shutters and stripes, and a pergola on top. Its model picks one great arch over a glazed court, two turrets either side of
// striped galleries, a barrel roof over a loggia, or a stepped gable with a round window.
export const vtPortModern: SbDraw = (b, _g, s, rnd) => {
  const K = vtStart(b, s, rnd), { M, Mi, R, w, white, hue, cell } = K, kind = Mi(1, 4), two = lerpColor(hue, white, 0.35), y1 = vtGround(K, { gh: 5.4, head: 4.4, c: M(2) < 0.5 ? white : two, pitch: [4.2, 5][Mi(3, 2)], pw: 0.85, arch: M(4) < 0.75, line: white }), n = b.floors - 1, fh = sbStorey(3.35, y1, n, VT_MAX - 9), T = vtInset(R, 0.7, w > 18 ? 1.3 : 0), [tw, td] = vtSpan(T), top = y1 + n * fh, win = sbVar(FACADE.PUNCHED, [0, 1, 3, 2][Mi(5, 4)]), bay = [2.9, 3.4][Mi(6, 2)];
  const stripes = (F: SbFace, y0: number, m: number, st: number) => { for (let f = st; f < m; f += st) { const z = s.mark(); sbQ(F, 0.02, F.L - 0.02, 0.025, y0 + fh * f - 0.28, y0 + fh * f + 0.22, two); if (m / st > 7) s.fineFrom(z); } }, body = (F: SbFace, y0: number, m: number, c = b.wall, t0 = 0, t1 = F.L) => { if (t1 - t0 < 1.9) sbQ(F, t0, t1, 0, y0, y0 + m * fh, c); else sbTiled(F, t0, t1, 0, y0, fh, m, win, c, sbRound((t1 - t0) / bay, 1), cell + F.which * 7); };   // (A strip too narrow for a window is blank.)
  const cornice = (P: SbRect, y: number, h: number, o: number, c: number) => { for (const q of [0, 1, 2, 3]) { const F = vtFace(K, P, q); if (q % 3 && vtFlush(b, P, q - 1)) continue; vtBar(F, 0, F.L, y, y + h, o, c, -0.3); } };
  if (kind === 0) {
    const aw = Math.min(tw * 0.62, 13), t0 = (tw - aw) / 2, t1 = t0 + aw, rise = aw / 2, g = 1.7, lo = Math.min(2, n >> 2), ya = y1 + lo * fh, ys = Math.max(ya + 1, top - fh * 0.8 - rise), Q = { ...T, n0: T.n0 + g }; vtTier(K, Q, y1, n, fh, (F, y0, m) => { if (!F.which) sbTiled(F, 0, F.L, 0, y0, fh, m, vtPale(FACADE.CURTAIN, 0), white, sbRound(F.L / 3, 1), cell); else { body(F, y0, m); stripes(F, y0, m, 3); } }); const F = vtFace(K, T, 0);
    if (lo) vtTier(K, { ...T, n1: T.n0 + g }, y1, lo, fh, (G, y0, m) => body(G, y0, m), { back: false });
    for (const [a, z, e] of [[0, t0, 0], [t1, tw, 1]] as const) { sbTiled(F, a, z, 0, ya, fh, n - lo, win, b.wall, sbRound((z - a) / bay, 1), cell + e * 5); const lone = vtFlush(b, T, e), pc = lone ? shade(vtLight(b.wall) > 150 ? b.wall : white, 0.95) : b.wall; sbWall(F, e ? tw : 0, -g, e ? tw : 0, 0, e ? 1 : -1, 0, lone ? y1 : ya, top, pc); if (lone) sbWall(F, e ? tw - 0.02 : 0.02, -g - 0.12, e ? tw - 0.02 : 0.02, -g + 0.05, e ? 1 : -1, 0, y1, top, pc); const m = s.mark(); sbWall(F, e ? t1 : t0, -g, e ? t1 : t0, 0, e ? -1 : 1, 0, ya, ys, shade(b.wall, 0.86)); s.fineFrom(m); }
    sbArch(F, t0, t1, ys, rise, top, 0, b.wall, 10); const m = s.mark(), at = (i: number, k: number, o: number): SbP3 => { const f = Math.PI * i / 10; return [tw / 2 - Math.cos(f) * aw / 2 * k, o, ys + Math.sin(f) * rise * k]; }; for (let i = 0; i < 10; i++) sbSlope(F, at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 1, -g), at(i, 1, -g), [Math.cos(Math.PI * (i + 0.5) / 10), 0, -1], shade(b.wall, 0.75)); s.fineFrom(m);
    for (let i = 0; i < 10; i++) sbSlope(F, at(i, 1, 0.05), at(i + 1, 1, 0.05), at(i + 1, 1.1, 0.05), at(i, 1.1, 0.05), [0, 1, 0], white); vtTrough(F, t0, t1, ya, 0, white, 5, { hang: 1.5, wall: 0.7, h: 1.4 }); sbFlat(F, 0, tw, -g, 0, top + 0.01, b.roof); cornice(T, top, 0.9, 0.55, white); vtGreen(K, { ...T, n0: T.n0 + 0.3 }, top + 0.05, { hedge: 0, sides: [] }); vtPergola(K, { a0: T.a0 + tw * 0.16, a1: T.a1 - tw * 0.16, n0: T.n0 + 1.2, n1: T.n0 + Math.min(td - 1, 6) }, top, 3.8, white, b.model % 31);
  } else if (kind === 1) {
    const e = Math.max(3, Math.min(5.4, tw * 0.24)), up = 1, C = { ...T, a0: T.a0 + e, a1: T.a1 - e, n0: T.n0 + 0.8 }, cw = tw - 2 * e, k = sbRound(cw / 3.2, 1, 6), y = vtGallery(K, C, y1, n, fh, { g: 1.6, k, pw: 0.4, post: white, rail: two, slab: white, wall: (F, y0, m) => sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.APARTMENT, 1), lerpColor(hue, white, 0.2), k, cell), side: (F, y0, m) => body(F, y0, m), plants: 1, ends: white });
    for (const u of [0, 1]) { const P = { ...T, a0: u ? T.a1 - e : T.a0, a1: u ? T.a1 : T.a0 + e }, yt = vtTier(K, P, y1, n + up, fh, (F, y0, m) => { body(F, y0, m); stripes(F, y0, m, 2); }), Q = { ...P, n1: P.n0 + Math.min(td, e + 1) }; cornice(P, yt, 0.5, 0.4, white); sbBlock(b, s, Q.a0 + 0.5, Q.a1 - 0.5, Q.n0 + 0.5, Q.n1 - 0.5, yt, yt + 2.2, two); sbHip(b, s, { a0: Q.a0 + 0.15, a1: Q.a1 - 0.15, n0: Q.n0 + 0.15, n1: Q.n1 - 0.15 }, yt + 2.2, e * 0.55, b.roof); } vtPergola(K, { ...C, a0: C.a0 + 0.35, a1: C.a1 - 0.35, n0: C.n0 + 0.3, n1: C.n0 + 5 }, y, 3, white, b.model % 31);
  } else if (kind === 2) {
    const yl = vtTier(K, T, y1, n - 1, fh, (F, y0, m) => { const c = F.L / 2, mw = Math.min(5.5, F.L * 0.3), mid = F.L > 9 && !F.which; if (mid) { body(F, y0, m, b.wall, 0, c - mw / 2 - 0.25); body(F, y0, m, b.wall, c + mw / 2 + 0.25); } else body(F, y0, m); if (F.which === 3) return; stripes(F, y0, m, 4); if (mid) { sbTiled(F, c - mw / 2, c + mw / 2, 0.05, y0, fh, m, vtPale(FACADE.OFFICE, 3), white, sbRound(mw / 2.7, 1), cell); for (const e of [-1, 1]) vtBar(F, c + e * mw / 2 - 0.3, c + e * mw / 2 + 0.3, y0, y0 + m * fh, 0.35, white, 0, "fe"); } }, { roof: false }), lh = fh * 1.25; vtGallery(K, T, yl, 1, lh, { g: 1.9, k: sbRound(tw / 3, 2, 9), pw: 0.5, post: white, rail: two, slab: white, wall: vtPlain(K, vtPale(FACADE.CURTAIN, 0), white, 3), arch: true, plants: 3 });
    const y = yl + lh, F = vtFace(K, T, 0), r = Math.min(tw * 0.5, 9), P: [number, number][] = []; cornice(T, y, 0.6, 0.6, white); for (let i = 0; i <= 8; i++) P.push([tw / 2 - Math.cos(Math.PI * i / 8) * r * 0.9, y + 0.6 + Math.sin(Math.PI * i / 8) * r * 0.62]); vtFold(F, P, -td + 0.6, 0.2, 0.35, lerpColor(b.roof, hue, 0.4)); for (const [o, e] of [[-0.5, 1], [-td + 1, -1]]) for (let i = 0; i < 8; i++) sbSlope(F, [P[i][0], o, y], [P[i + 1][0], o, y], [P[i + 1][0], o, P[i + 1][1] + 0.05], [P[i][0], o, P[i][1] + 0.05], [0, e, 0], VT_PANE); for (const [i, e] of [[0, -1], [8, 1]]) sbWall(F, P[i][0], -td + 1, P[i][0], -0.5, e, 0, y, y + 0.6, VT_PANE); const m = s.mark(); for (let i = 1; i < 8; i++) sbQ(F, P[i][0] - 0.12, P[i][0] + 0.12, -0.44, y + 0.6, P[i][1], white); s.fineFrom(m);
  } else {
    const k = Math.max(2, Math.round(n * 0.28)), yk = vtTier(K, T, y1, n - k, fh, (F, y0, m) => { body(F, y0, m); if (F.which !== 3) stripes(F, y0, m, 1 + Mi(7, 2)); }); cornice(T, yk, 0.7, 0.45, white); const e = tw * 0.2, U = { ...T, a0: T.a0 + e, a1: T.a1 - e, n0: T.n0 + 0.5 }; for (const u of [0, 1]) { const P = { ...T, a0: u ? U.a1 : T.a0, a1: u ? T.a1 : U.a0, n1: T.n0 + Math.min(td, 6) }; vtGreen(K, vtInset(P, 0.3, 0.05, 0), yk + 0.05, { trees: e > 2.9 ? 0 : 1, h: 3.4, hedge: 0.9, sides: [0] }); if (e > 2.9) vtPergola(K, vtInset(P, 1.2, 0.4, 0.8), yk, 2.8, white, u * 7 + 3); }
    const yt = vtTier(K, U, yk, k, fh, (F, y0, m) => { if (F.which) { body(F, y0, m, two); return; } sbSkin(F, y0, y0 + m * fh, two, "stucco"); sbTiled(F, 0, F.L, 0.012, y0, fh, m, win, two, sbRound(F.L / bay, 1), cell); }, { party: two }), F = vtFace(K, U, 0), uw = tw - 2 * e, gh = Math.min(7, uw * 0.5), c = uw / 2; let z = yt; for (const [f, h] of [[1, 0.24], [0.76, 0.3], [0.48, 0.34]]) { vtPlate(F, c - c * f + 0.02, c + c * f - 0.02, -1.4, 0.12 + (1 - f) * 0.08, z, z + gh * h, two); const m = s.mark(); vtPlate(F, c - c * f - 0.1 + (f === 1 ? 0.16 : 0), c + c * f + 0.1 - (f === 1 ? 0.16 : 0), -1.5, 0.3 + (1 - f) * 0.08, z + gh * h - 0.02, z + gh * h + 0.26, white); s.fineFrom(m); z += gh * h; }
    const r = Math.min(gh * 0.3, 1.9), ky = yt + gh * 0.36, disk = (q: number, o: number, col: number) => { const P = vtOct(0, 0, q); for (let i = 1; i < 7; i++) sbTri(F, [c + P[0][0], o, ky + P[0][1]], [c + P[i][0], o, ky + P[i][1]], [c + P[i + 1][0], o, ky + P[i + 1][1]], [0, 1, 0], col); }; disk(r * 1.25, 0.22, white); disk(r, 0.24, VT_SHADE); const m = s.mark(); sbQ(F, c - 0.07, c + 0.07, 0.26, ky - r, ky + r, white); sbQ(F, c - r, c + r, 0.262, ky - 0.07, ky + 0.07, white); s.fineFrom(m);
  }
};

// An entrance in an arcade's back wall is a recess as deep as the arcade (vtGround).
const vtArc = (look: number, w: number, y?: [number, number]) => [{ e: [ENTRY.recess, look, 0, 2], w, y }, { e: [ENTRY.recess, look, 0, 1.7], w: w * 0.7, y }];
const VT_OLD = [...vtArc(5, 5), ...vtArc(2, 2), { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 1], w: 1 }];
const VT_MID = [...vtArc(4, 5), { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }, { e: [ENTRY.flush, 1], w: 1 }];
const VT_NEW = [...vtArc(4, 3), ...vtArc(1, 1), { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 1 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }];
const vtType = (draw: SbDraw, years: [number, number], width: [number, number], floors: [number, number], mats: BuildingType["mats"], entries: BuildingType["entries"], depth: [number, number] = [13, 21]): BuildingType => ({ draw, years, width, depth, floors, mats, shop: "may", corner: "may", mid: true, entries, done: [] });
export const GARDENTOWER_TYPES: Record<string, BuildingType> = {
  harborhouse: vtType(vtHarborHouse, [1889, 1935], [9, 26], [3, 6], ["stucco", "stone", "tile"], VT_OLD, [13, 20]),
  boardoffice: vtType(vtBoardOffice, [1936, 1964], [12, 42], [6, 16], ["concrete", "stone", "tile"], VT_MID),
  shadehotel: vtType(vtShadeHotel, [1950, 1975], [14, 42], [7, 18], ["concrete", "tile"], VT_MID),
  capsuletower: vtType(vtCapsule, [1966, 1985], [12, 36], [8, 20], ["concrete", "metal"], VT_MID),
  gridslab: vtType(vtGridSlab, [1966, 1985], [16, 42], [8, 20], ["concrete", "glass"], VT_MID),
  skygarden: vtType(vtSkyGarden, [1987, 2023], [14, 42], [9, 28], ["glass", "metal"], VT_NEW),
  terracetower: vtType(vtTerraceTower, [1990, 2023], [14, 42], [8, 24], ["glass", "concrete", "stucco"], VT_NEW),
  sailtower: vtType(vtSailTower, [1987, 2015], [14, 40], [10, 28], ["glass", "metal"], VT_NEW),
  timbertower: vtType(vtTimberTower, [2010, 2023], [10, 34], [5, 16], ["wood", "glass"], VT_NEW),
  portmodern: vtType(vtPortModern, [1984, 1999], [12, 36], [6, 18], ["stucco", "stone", "glass"], VT_NEW),
};
