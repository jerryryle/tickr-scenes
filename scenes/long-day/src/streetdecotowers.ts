// The offices, hotels and towers of an Art Deco city, on street fronts (streetbuild.ts). What tells one from the next is its
// massing and its head: a crest of steps, a fan of rays, a cone, a ring of fins, an open lantern.
//
// They are put together with the kit of streetblocks.ts. This file adds a wall of piers with window bays between them (ptWall),
// a storey block with such a wall on each side that shows (ptTier), a slab standing free on a roof (ptPlate) and the stepped
// crests made of them (ptCrest), fans (ptFan), and walls round a plan with rounded or cut corners (ptRing).
//
// What stays past Batch.fineFrom's distance is the walls with their tiled windows, the broad piers, the crests and the crowns.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbBase, SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import {
  SB_ARCHED, SB_DARK, SB_FOUR, SB_G, SB_GLASS, SB_STEEL, SB_THREE, sbArch, sbBar, sbBase, sbBay, sbBlock, sbBody, sbFace, sbFlat, sbFronts, sbGround, sbIn,
  sbLot, sbMast, sbModel, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbSkin, sbSlope, sbStorey, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const PT_MAX = 96;           // m: no tower's top storey passes it
const PT_GOLD = 0xd8a93a, PT_IVORY = 0xf2ead6, PT_BLACK = 0x2f3138;
const PT_GLOW = -6, PT_WARM = -2;   // the tiles that shine after dark, in their own colour and in lamplight

interface PtKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  pale: number; dark: number;   // the lighter and the darker of the building's masonry colours
  gold: number;                 // its gilding, tinted by its accent
  glow: number;                 // what its lit line shines in
  flip: boolean;                // whether a lopsided design is turned round
}
const ptHue = (c: number) => Math.max(c >> 16 & 255, c >> 8 & 255, c & 255) - Math.min(c >> 16 & 255, c >> 8 & 255, c & 255);   // how far a colour is from grey
const ptLight = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function ptStart(b: Building, s: Batch, rnd: Rand): PtKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), light = ptLight(b.wall) > 110, tl = ptLight(b.trim), corner = b.flank[0] === "street" ? true : b.flank[1] === "street" ? false : null;
  return { b, s, rnd, M, Mi, R, w: R.a1 - R.a0, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), pale: light ? b.wall : tl > 150 && ptHue(b.trim) < 60 ? b.trim : lerpColor(b.wall, PT_IVORY, 0.85), dark: light ? (tl < 90 && ptHue(b.trim) < 40 ? b.trim : lerpColor(b.wall, PT_BLACK, 0.85)) : b.wall,
    gold: lerpColor(PT_GOLD, b.accent, 0.12), glow: [0xffc04a, 0x3fe0c8, 0xff7a4c][Mi(97, 3)], flip: corner ?? M(98) < 0.5 };
}

// ---- pieces ------------------------------------------------------------------------------------------
// sbBar, of which only a broad front stays afar. One with its back in from the wall's face is a parapet, and has an inner side.
function ptBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  if (back < 0) { if (t0 < 0.02 && !F.c0) t0 = 0.03; if (t1 > F.L - 0.02 && !F.c1) t1 = F.L - 0.03; }   // (Its ends stand clear of the party wall's.)
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(y1 - y0, t1 - t0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); if (back < 0 && rest.includes("t")) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.85)); F.s.fineFrom(n);
}
// Whether R stands against a neighbour's side of the lot at end k.
const ptFlush = (b: Building, R: SbRect, k: number) => b.flank[k] !== "street" && (k ? b.a1 - R.a1 : R.a0 - b.a0) < 1.1;
// A face of a box, whose bars turn each corner that is clear of a neighbour.
function ptFace({ b, s }: PtKit, R: SbRect, q: number): SbFace {
  const F = sbFace(b, s, R, q); if (q === 0 || q === 3) { F.c0 = !ptFlush(b, R, 0); F.c1 = !ptFlush(b, R, 1); } return F;
}
const ptSpan = (R: SbRect) => [R.a1 - R.a0, R.n1 - R.n0] as const;
// R drawn in by `f` at the front, `bk` at the back and `x` at each side.
const ptInset = (R: SbRect, f: number, x: number, bk = 0.6): SbRect => ({ a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + f, n1: R.n1 - bk });
// A rectangle in the middle of R, at most `w` by `d`.
const ptMid = (R: SbRect, w: number, d = w): SbRect => { const a = (R.a0 + R.a1) / 2, n = (R.n0 + R.n1) / 2, [rw, rd] = ptSpan(R), x = Math.min(w, rw) / 2, z = Math.min(d, rd) / 2; return { a0: a - x, a1: a + x, n0: n - z, n1: n + z }; };
// A slab standing free on a roof, over t0..t1 and o0..o1: its front and back stay afar.
function ptPlate(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, near = false) {
  const m0 = F.s.mark(); sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92)); const m = near ? m0 : F.s.mark();
  sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c); sbFlat(F, t0, t1, o0, o1, y1, c); F.s.fineFrom(m);
}
// A crest: slabs piled over [t0, t1] from y, each drawn in by `x` from its ends and rising `h`, its front a little before the last one's.
type PtStep = readonly [x: number, h: number, c: number];
function ptCrest(F: SbFace, t0: number, t1: number, y: number, steps: readonly PtStep[], o = 0.1, th = 0.5): number {
  steps.forEach(([x, h, c], i) => { if (t1 - t0 - 2 * x > 0.3) ptPlate(F, t0 + x, t1 - x, o - th - i * 0.03, o + i * 0.04, y, y + h, c); y += h; }); return y;
}
// A half-round fan of n rays, `th` thick, its middle at (t, y): every other ray is `alt` as long.
function ptFan(F: SbFace, t: number, y: number, r: number, n: number, o: number, th: number, cols: readonly number[], alt = 1, tall = 1) {
  const at = (i: number, k: number, z: number): SbP3 => [t - Math.cos(Math.PI * i / n) * k, z, y + Math.sin(Math.PI * i / n) * k * tall], len = (i: number) => (i % 2 ? r * alt : r);
  for (let i = 0; i < n; i++) { const c = cols[i % cols.length], k = len(i); sbTri(F, [t, o, y], at(i, k, o), at(i + 1, k, o), [0, 1, 0], c); if (th) sbTri(F, [t, o - th, y], at(i, k, o - th), at(i + 1, k, o - th), [0, -1, 0], shade(c, 0.92)); }
  if (!th) return; const m = F.s.mark();
  for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n, k = len(i), c = cols[i % cols.length]; sbSlope(F, at(i, k, o), at(i + 1, k, o), at(i + 1, k, o - th), at(i, k, o - th), [-Math.cos(a), 0, Math.sin(a)], c); }
  if (alt < 1) for (let i = 1; i < n; i++) { const a = Math.PI * i / n, e = i % 2 ? 1 : -1; sbSlope(F, at(i, r * alt, o), at(i, r, o), at(i, r, o - th), at(i, r * alt, o - th), [Math.sin(a) * e, 0, Math.cos(a) * e], shade(cols[0], 0.85)); }
  F.s.fineFrom(m);
}
// A closed plan of corners [t, o] in F's frame, in order round it.
type PtPlan = readonly (readonly [t: number, o: number])[];
// Walls round a plan, `n` storeys of a tile, each side as many bays as fit. `plain` says which sides are bare.
function ptRing(F: SbFace, P: PtPlan, y0: number, y1: number, c: number, tile = -1, bay = 3, n = 1, cell = 0, plain?: (i: number) => boolean) {
  const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length;
  P.forEach(([t0, o0], i) => {
    const [t1, o1] = P[(i + 1) % P.length], len = Math.hypot(t1 - t0, o1 - o0); let ht = o1 - o0, ho = t0 - t1; if (ht * ((t0 + t1) / 2 - mt) + ho * ((o0 + o1) / 2 - mo) < 0) { ht = -ht; ho = -ho; }
    if (len > 0.03) { const bare = plain?.(i); sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, bare ? shade(c, 0.9) : c, bare ? -1 : tile, cell + i * 3, Math.max(len < bay * 0.8 ? len / bay : 1, Math.round(len / bay)), 0, n); }
  });
}
const ptCap = (F: SbFace, P: PtPlan, y: number, c: number, up = 1) => { for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, up], c); };
// A plan moved out from its middle by `e` at every corner, sideways and to and fro.
const ptGrow = (P: PtPlan, e: number): PtPlan => { const t = (Math.min(...P.map((p) => p[0])) + Math.max(...P.map((p) => p[0]))) / 2, o = (Math.min(...P.map((p) => p[1])) + Math.max(...P.map((p) => p[1]))) / 2; return P.map(([x, z]) => [x + Math.sign(x - t) * e, z + Math.sign(z - o) * e] as const); };
// Eight sides round [t, o], `r` to the middle of a side.
const ptOct = (t: number, o: number, r: number): PtPlan => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4, k = r / Math.cos(Math.PI / 8); return [t + Math.cos(a) * k, o + Math.sin(a) * k] as const; });
// A cone of sixteen flutes from a ring `r` wide at y.
function ptFlute(F: SbFace, t: number, o: number, r: number, y: number, h: number, c: number, c2: number, n = 8) {
  const at = (i: number): SbP3 => { const a = Math.PI * i / n, k = i % 2 ? r * 0.8 : r; return [t + Math.cos(a) * k, o + Math.sin(a) * k, y]; };
  for (let i = 0; i < 2 * n; i++) { const a = Math.PI * (i + 0.5) / n; sbTri(F, at(i), at(i + 1), [t, o, y + h], [Math.cos(a), Math.sin(a), 0.3], i % 2 ? c2 : c); }
}
// A thin line of light on a face, close to its top.
const ptLine = (F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, warm = false) => sbQ(F, t0, t1, o, y0, y1, c, warm ? PT_WARM : PT_GLOW);

// ---- walls -------------------------------------------------------------------------------------------
interface PtWall {
  bay: number; tile: number; back: number;   // m: a window bay; its tile, and the colour of the wall in it
  c: number; pier: number; end: number; out: number;   // the piers' colour, how wide they are between bays and at the ends, and how proud
  every?: number;                            // bays between two piers
  over?: number | ((u: number) => number);   // how far a pier rises past the parapet, by its place (0 the middle, 1 an end)
  tip?: number;                              // the colour of the piers' tips
  cap?: number; bc?: number;                 // the parapet's height and colour
}
type PtSkin = (F: SbFace, y0: number, n: number, fh: number) => void;
// The stretches of a wall that hold windows: each has a row of whole ones, so that nothing beside it cuts through a window.
type PtLay = readonly (readonly [t0: number, t1: number])[];
// `n` storeys of a tile's windows in each stretch of `lay` that is wide enough for one, and bare wall in the rest of from..to.
function ptWindows(F: SbFace, lay: PtLay, y0: number, fh: number, n: number, tile: number, c: number, bays: (len: number) => number, cell: number, from = 0, to = F.L) {
  const [x0, x1] = tile % FACADE_KINDS === FACADE.DECO ? [12, 22] : [1, 5], bare = (a: number, z: number) => { if (z - a > 0.02) sbStrip(F, a, z, 0, y0, fh, n, tile, x0, x1, c); }; let at = from;
  for (const [a, z] of lay) if (z - a > 1.1) { bare(at, a); sbTiled(F, a, z, 0, y0, fh, n, tile, c, bays(z - a), cell); at = z; }
  bare(at, to);
}
// `lay` gives a face's stretches where something stands against it. The piers keep to them too.
const ptWall = (K: PtKit, S: PtWall, lay?: (F: SbFace) => PtLay): PtSkin => (F, y0, n, fh) => {
  const L = F.L, y1 = y0 + n * fh, street = K.fr.includes(F.which), cap = S.cap ?? 0.7;
  const e = Math.max(S.every ?? 1, Math.ceil(L / S.bay / (!F.which ? 6 : street ? 3 : 1))), ew = Math.min(S.end, L * 0.2);
  const spans = (lay?.(F) ?? [[0, L]]).map(([a, z]) => [Math.max(a, ew), Math.min(z, L - ew)] as const), bays = (len: number) => (Math.round(len / S.bay / e) || 0) * e || Math.max(1, Math.round(len / S.bay));
  ptWindows(F, spans, y0, fh, n, S.tile, S.back, bays, K.cell + F.which * 11, S.pier ? ew : 0, S.pier ? L - ew : L);
  if (S.pier) {
    const put = (t0: number, t1: number, u: number) => {
      const up = cap + (typeof S.over === "function" ? S.over(u) : S.over ?? 0), y = y1 + up; const wrap = (t0 < 0.02 && F.c0) || (t1 > L - 0.02 && F.c1), out = Math.min(S.out, F.high), top = up > cap + 0.02 ? "t" : "";
      ptBar(F, t0, t1, y0, y, S.out, S.c, 0, (wrap || t0 < 0.02 || t1 > L - 0.02 ? "f" : "fe") + top); const end = t0 < 0.02 || t1 > L - 0.02, m = F.s.mark(); if (wrap) { const t = t0 < 0.02 ? t1 : t0, h = t0 < 0.02 ? 1 : -1; sbWall(F, t, 0, t, out, h, 0, y0, y, S.c); } else if (end) for (const [t, h] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, 0, t, S.out, h, 0, y0, y, S.c); const m1 = end ? F.s.mark() : m;   // (An end pier keeps its two sides afar, where the gap behind its face would show. Round a corner the next face's pier is its other end.)
      if (up > cap + 1) { sbQ(F, Math.max(0.02, t0), Math.min(L - 0.02, t1), -0.02, y1, y, S.c); sbWall(F, Math.max(0.02, t0), -0.04, Math.min(L - 0.02, t1), -0.04, 0, -1, y1, y, S.c); } else if (top) sbWall(F, Math.max(0.02, t0), -0.015, Math.min(L - 0.02, t1), -0.015, 0, -1, y1 + cap - 0.02, y, shade(S.c, 0.85));
      F.s.fineFrom(m1); if (S.tip !== undefined) { const z = F.s.mark(); sbBar(F, t0, t1, y - 1.7, y + 0.04, S.out + 0.03, S.tip, -0.04, F.which && !street ? "f" : "ft"); if (F.which || (u < 1 && up <= cap + 1.5)) F.s.fineFrom(z); }
    };
    put(0, ew, 1); put(L - ew, L, 1); for (const [a, z] of spans) if (z - a > 1.1) for (let k = bays(z - a), i = e; i < k; i += e) { const t = a + (z - a) * i / k; put(t - S.pier / 2, t + S.pier / 2, Math.abs(t / L - 0.5) * 2); }
  }
  const m2 = F.s.mark(); sbBar(F, 0, L, y1 - 0.45, y1 + cap, Math.min(0.12, S.out * 0.5), S.bc ?? S.c, 0, "f"); const m3 = F.s.mark(); sbWall(F, 0.02, -0.3, L - 0.02, -0.3, 0, -1, y1, y1 + cap, shade(S.bc ?? S.c, 0.85)); sbFlat(F, 0.02, L - 0.02, -0.3, Math.min(0.12, S.out * 0.5), y1 + cap - 0.01, S.bc ?? S.c); for (const [t, d] of F.which ? [[L - 0.02, 1]] : [[0.0175, -1], [L - 0.0175, 1]]) if (F.which || !(d < 0 ? F.c0 : F.c1)) sbWall(F, t, -0.3, t, Math.min(0.12, S.out * 0.5), d, 0, y1, y1 + cap, S.bc ?? S.c); F.s.fineFrom(cap < 0.6 ? m2 : m3);
};
// The common wall on a lot line, with a column of windows on some.
function ptParty(K: PtKit, F: SbFace, y0: number, n: number, fh: number) {
  const { b, M } = K, c = b.mat === "brick" ? shade(b.wall, 0.92) : lerpColor(b.wall, 0x9a8c78, 0.35), old = b.year < 1950;
  sbSkin(F, y0, y0 + n * fh, c, old ? "brick" : b.mat === "glass" || b.mat === "metal" ? "concrete" : b.mat, -0.02); if (n < 3 || F.L < 3 || M(60 + F.which) > 0.65) return;
  const m = F.s.mark(), t = F.L * (0.25 + 0.5 * M(62 + F.which)); sbStrip(F, t - 0.7, t + 0.7, 0, y0, fh, n, FACADE.PUNCHED, 36, 92, c, F.which * 5); F.s.fineFrom(m);
}
// `n` storeys over R from y0, with `skin` on each side that shows, a party wall on a lot line, rows of plain windows behind,
// and a flat roof. It returns its top.
function ptTier(K: PtKit, R: SbRect, y0: number, n: number, fh: number, skin: PtSkin, o: { back?: false | PtLay; roof?: boolean; front?: boolean } = {}): number {
  const { b, s } = K, y1 = y0 + n * fh, m = s.mark(); if (n < 1 || R.a1 - R.a0 < 1 || R.n1 - R.n0 < 1) return y0; sbBody(b, s, R, y0, y1, b.wall, [0, 1, 2, 3], 0.06); s.fineFrom(m);   // (Afar the skins close it.)
  for (const q of [0, 1, 2, 3]) {
    const F = ptFace(K, R, q);
    if (q === 3) { if (o.back !== false) ptWindows(F, o.back ?? [[0, F.L]], y0, fh, n, FACADE.PUNCHED, shade(b.wall, 0.94), (len) => sbRound(len / 3.4, 1), K.cell + 7); }
    else if (q && ptFlush(b, R, q - 1)) ptParty(K, F, y0, n, fh); else if (q || o.front !== false) skin(F, y0, n, fh);
  }
  if (o.roof !== false) sbRoof(b, s, R, y1, 0, b.wall); return y1;
}
// The ground floor of a whole lot, up to y1: sbBase on each front, over a strip of glass that is all of it that shows afar.
function ptGround(K: PtKit, A: Omit<SbBase, "fill"> & { fill?: SbBase["fill"] }, band = 0.5, bc = K.pale) {
  const { b, s, R } = K; sbGround(b, s, R, SB_G, A.y1, A.c, K.fr, A.rec + 0.06);
  for (const q of K.fr) {
    const F = ptFace(K, R, q), E = q ? null : entryOf(b), D = b.door - F.a, nib = A.rec + 0.07 > A.pier, x = nib ? A.rec + 0.07 : 0.4, l = q ? [[A.rec + 0.1, F.L - 0.4]] : [[F.c0 ? Math.max(0.4, x) : 0.4, (E ? E.keep[0] - F.a : D - 1.4) - 0.4], [(E ? E.keep[1] - F.a : D + 1.4) + 0.4, F.L - (F.c1 ? Math.max(0.4, x) : 0.4)]];
    for (const [t0, t1] of l) if (t1 - t0 > 0.5) sbQ(F, t0, t1, -A.rec - 0.03, SB_G + 0.5, SB_G + A.head, 0x35475c); const m = s.mark();
    for (const [on, t, h] of [[F.c0, 0, -1], [F.c1, F.L, 1]] as const) if (!on && !F.which) sbWall(F, t, -A.rec - 0.06, t, -A.rec, h, 0, SB_G, A.y1, A.c);   // (the end of the box's wall, up to the shop front's; on a side street its back wall reaches that far)
    if (nib) for (const [on, t0, t1] of [[F.c0, 0.02, x], [F.c1, F.L - x, F.L - 0.02]] as const) if (on) sbWall(F, t0, -A.rec - 0.04, t1, -A.rec - 0.04, 0, -1, SB_G, A.y1, shade(A.c, 0.8));   // (the back of the glass where it runs on past the box to the corner)
    sbBase(b, F, { sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop && i % 3 !== 1 ? (b.year < 1940 && i % 2 ? "oldshop" : "shop") : "tall"), ...A });
    if (band) sbBar(F, F.c0 ? 0 : 0.03, F.c1 ? F.L : F.L - 0.03, A.y1 - band * 0.35, A.y1 + band * 0.65, 0.23, bc); s.fineFrom(m);
  }
  sbFlat(sbFace(b, s, R, 0), 0, K.w, -K.d, 0, A.y1 - 0.004, b.roof);
}
// The lifts' and tanks' house on a roof.
const ptHouse = (K: PtKit, R: SbRect, y: number, h: number, c: number) => { const [w, d] = ptSpan(R); if (w < 4 || d < 5) return; const x = w * (0.22 + 0.1 * K.M(90)); sbBlock(K.b, K.s, R.a0 + x, R.a1 - x, R.n0 + d * 0.4, R.n1 - d * 0.14, y, y + h, c); };

// ---- 1899 to 1923: the ferry town's offices --------------------------------------------------------
// A block of ivory brick or stone with wide windows of three lights between plain piers. Its model picks arches under a deep
// cornice, a tall stepped parapet over banded walls, pavilions at its ends, columns of bays under a curved parapet, or a
// loggia under broad eaves.
export const ptClayOffice: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, fr, cell } = K, gh = 4.7, y1 = SB_G + gh, n = b.floors - 1, fh = 3.35 + 0.3 * M(1), top = y1 + n * fh, kind = Mi(2, 5);
  const inlay = b.accent, stone = ptLight(b.wall) > 110 ? shade(b.wall, 1.07) : lerpColor(b.wall, K.pale, 0.55), win = [sbVar(FACADE.OFFICE, 2), sbVar(FACADE.OFFICE, 3), sbVar(FACADE.OFFICE, 2), sbVar(FACADE.PUNCHED, 2)][Mi(3, 4)], bay = [3.3, 4.1, 3.7][Mi(4, 3)];
  ptGround(K, { y1, head: 3.6, pitch: bay, pier: 0.7, rec: 0.35, c: M(5) < 0.5 ? stone : shade(b.wall, 0.8), entry: M(6) < 0.5 ? "stone" : "arch" }, 0.45, stone);
  const quiet = (F: SbFace, y0: number, m: number, lay: PtLay = [[0, F.L]]) => ptWindows(F, lay, y0, fh, m, win, b.wall, (len) => sbRound(len / bay, 1), cell + F.which * 7);
  // A cornice whose top is at y, with a shallower band under it and a back to its parapet.
  const cornice = (F: SbFace, y: number, h: number, out: number, c: number, blocks = 0) => {
    ptBar(F, 0, F.L, y - h * 0.5, y, out, c, -0.35); ptBar(F, 0, F.L, y - h, y - h * 0.5, out * 0.4, shade(c, 0.9), 0, "fe"); const m = s.mark(); if (y - h * 0.5 > top + 0.02) sbWall(F, F.c0 ? 0 : 0.03, -0.35, F.c1 ? F.L : F.L - 0.03, -0.35, 0, -1, top, y - h * 0.5, shade(c, 0.78));
    if (blocks) for (let k = sbRound(F.L / blocks, 2, 8), i = 0; i <= k; i++) { const t = 0.35 + (F.L - 0.7) * i / k; sbBar(F, t - 0.16, t + 0.16, y - h * 1.05, y - h * 0.5, out * 0.8, c, 0, "feu"); } s.fineFrom(m);
  };
  ptTier(K, R, y1, n, fh, (F, y0, m) => {
    const L = F.L, k = sbRound(L / bay, 1), p = L / k, street = fr.includes(F.which); if (!street) { quiet(F, y0, m); ptBar(F, 0, L, top - 0.3, top + 0.8, 0.1, stone, -0.3, "ft"); return; }
    if (n > 4 && kind !== 3) ptBar(F, 0, L, y0 + fh - 0.14, y0 + fh + 0.16, 0.17, stone, 0, "ftu");
    if (kind === 0) {   // piers that end in arches
      quiet(F, y0, n, Array.from({ length: k }, (_, i) => [p * i + 0.4, p * (i + 1) - 0.4] as const));
      for (let i = 0; i <= k; i++) ptBar(F, i ? p * i - 0.4 : 0, i < k ? p * i + 0.4 : L, y0, top - 1.5, 0.3, b.wall, 0, "fe");
      const m = s.mark(); for (let i = 0; i < k; i++) sbArch(F, p * i + 0.4, p * (i + 1) - 0.4, top - 1.5, 1.2, top + 0.1, 0.3, b.wall, 4); for (let i = 0; i <= k; i++) sbQ(F, i ? p * i - 0.4 : 0.015, i < k ? p * i + 0.4 : L - 0.015, 0.3, top - 1.5, top + 0.1, b.wall);
      for (let i = 1; i < k; i++) sbQ(F, p * i - 0.24, p * i + 0.24, 0.32, top - 1.3, top - 0.7, inlay); s.fineFrom(m); cornice(F, top + 1.2, 1.1, 0.82, stone, 1.9);
    } else if (kind === 1) {   // bands, and a stepped parapet
      quiet(F, y0, m, [[0.9, L - 0.9]]); const m1 = s.mark(); for (let f = 1; f < m; f++) sbQ(F, 0.02, L - 0.02, 0.04, y0 + fh * f - 0.2, y0 + fh * f + 0.08, stone); s.fineFrom(m1);
      const h = Math.min(4.2, 1.6 + w * 0.14), c = L / 2, r = L * (0.16 + 0.05 * M(7)); for (const t of [0, L - 0.9]) ptBar(F, t, t + 0.9, y0, top, 0.22, b.wall, 0, "fe");
      const y = ptCrest(F, 0.035, L - 0.035, top - 0.1, [[0, 1.1, b.wall], [L * 0.17, h * 0.36, b.wall], [c - r, h * 0.36, stone]], 0.22, 0.6); const m2 = s.mark();
      sbBar(F, c - r * 0.62, c + r * 0.62, y - h * 0.62, y - h * 0.2, 0.36, inlay, 0.2, "f"); for (const e of [-1, 1]) { sbQ(F, c + e * L * 0.27 - 0.5, c + e * L * 0.27 + 0.5, 0.29, top + 1.15, top + 0.9 + h * 0.32, inlay); } sbQ(F, 0.3, L - 0.3, 0.24, top + 0.55, top + 0.8, stone); s.fineFrom(m2);
    } else if (kind === 2) {   // pavilions at its ends, each under a head of its own
      const e = Math.min(4.6, L * 0.27); quiet(F, y0, m, [[e, L - e]]);
      for (const t of [0, L - e]) {
        ptBar(F, t, t + e, y0 + 0.1, top + 0.6, 0.55, b.wall, 0, "feu"); sbStrip(F, t + e / 2 - Math.min(1.5, e * 0.36), t + e / 2 + Math.min(1.5, e * 0.36), 0.57, y0 + 0.1, (top - y0 - 0.1) / m, m, win, win === sbVar(FACADE.PUNCHED, 2) ? 14 : 4, win === sbVar(FACADE.PUNCHED, 2) ? 114 : 124, b.wall, cell + (t ? 3 : 0));
        const a = Math.max(0.035, t), z = Math.min(L - 0.035, t + e); ptCrest(F, a, z, top + 0.6, [[0, 1.5, b.wall], [e * 0.2, 1, stone]], 0.55, 0.95); const m2 = s.mark(); sbWall(F, a, 0, z, 0, 0, -1, top, top + 0.6, shade(b.wall, 0.85)); sbQ(F, (a + z) / 2 - e * 0.18, (a + z) / 2 + e * 0.18, 0.57, top + 0.9, top + 1.8, inlay); s.fineFrom(m2);
      }
      ptBar(F, e, L - e, top - 0.1, top + 0.8, 0.45, stone, -0.35); const m2 = s.mark(); for (let i = 1, j = sbRound((L - 2 * e) / bay, 1); i < j; i++) sbBar(F, e + (L - 2 * e) * i / j - 0.15, e + (L - 2 * e) * i / j + 0.15, y0 + 0.4, top - 0.1, 0.1, b.wall, 0, "fe"); s.fineFrom(m2);
    } else if (kind === 3) {   // columns of bays under a curved parapet
      const j = L > 15 ? 3 : L > 10.5 ? 2 : 1, bw = Math.min(3.8, L / j - 1.6), tall = m - (m > 3 ? 1 : 0); quiet(F, y0, tall, Array.from({ length: j + 1 }, (_, i) => [i ? L * (i - 0.5) / j + bw / 2 : 0, i < j ? L * (i + 0.5) / j - bw / 2 : L] as const)); if (tall < m) quiet(F, y0 + tall * fh, 1); for (let i = 0; i < j; i++) sbBay(F, L * (i + 0.5) / j, bw, y0 + 0.5, fh, tall, stone, stone, [FACADE.OFFICE, 6, 122, 1.6], cell + i * 3);
      ptBar(F, 0, L, top - 0.35, top + 0.05, 0.4, stone, 0); const r = L * 0.24, hump = 1.5 + r * 0.42; ptPlate(F, 0.02, L / 2 - r, -0.35, 0.12, top + 0.05, top + 1.1, b.wall); ptPlate(F, L / 2 + r, L - 0.02, -0.35, 0.12, top + 0.05, top + 1.1, b.wall); ptPlate(F, L / 2 - r, L / 2 + r, -0.35, 0.12, top + 0.05, top + 1.1, b.wall);
      ptFan(F, L / 2, top + 1.1, r, 6, 0.12, 0.47, [b.wall], 1, hump / r * 0.8); const m2 = s.mark(); ptFan(F, L / 2, top + 1.1, r * 0.62, 6, 0.15, 0, [inlay, stone], 1, hump / r * 0.8); s.fineFrom(m2);
    } else {   // a loggia under broad eaves
      quiet(F, y0, m, [[1, L - 1]]); const yl = top - fh, j = sbRound(L / 2.6, 3, 9); sbQ(F, 0.02, L - 0.02, 0.03, yl + 0.1, top, shade(b.wall, 0.42)); sbBar(F, 0, L, yl - 0.35, yl + 0.35, 0.4, stone, 0);
      for (let i = 0; i <= j; i++) { const t = 0.5 + (L - 1) * i / j; ptBar(F, t - 0.28, t + 0.28, yl + 0.35, top, 0.3, stone, 0, "fe"); }
      for (const t of [0, L - 1]) ptBar(F, t, t + 1, y0, yl - 0.35, 0.2, shade(b.wall, 0.92), 0, "fe"); ptBar(F, 0, L, top, top + 0.55, 0.85, b.wall, -0.4); ptBar(F, 0, L, top + 0.55, top + 1.05, 0.3, inlay, -0.4, "fet");
    }
  });
  if (kind === 1 || kind === 3) ptBar(ptFace(K, R, 3), 0, w, top - 0.2, top + 0.7, 0.05, b.wall, -0.3, "ft");
  sbRoofTop(b, s, sbIn(R, 1.4, 0.8), top, rnd, { house: w > 11, tank: true });
};

// ---- 1925 to 1934: black shafts under gold ---------------------------------------------------------
// A shaft of charcoal brick whose piers end in gold. Its model picks a shaft that steps in to a gilded gable on each side, a slab
// under a comb of gold fins, a tower at one end beside a low wing under an eight-sided cap, or a shaft with its corners cut
// away under a pile of gold blocks.
export const ptBlackGold: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, gold, flip } = K, gh = 5.6, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.5, y1, n, PT_MAX - 6), ink = ptLight(b.wall) > 95 ? lerpColor(b.wall, PT_BLACK, 0.82) : b.wall, kind = Mi(1, 4), lit = M(2) < 0.72;
  K.b = { ...b, wall: ink }; const bay = [2, 2.4, 2.9][Mi(3, 3)], every = Mi(4, 2) + 1, tile = sbVar(FACADE.DECO, [0, 1, 3][Mi(5, 3)]), back = [shade(ink, 0.8), lerpColor(ink, b.accent, 0.3), lerpColor(ink, gold, 0.18)][Mi(6, 3)], pc = shade(ink, 1.25);
  const S: PtWall = { bay, tile, back, c: pc, pier: 0.6, end: 1.15, out: 0.4, every, cap: 0.8, bc: M(12) < 0.4 ? gold : ink };
  ptGround(K, { y1, head: 4.4, pitch: bay * 2, pier: 0.8, rec: 0.4, c: M(7) < 0.5 ? ink : shade(ink, 0.75), entry: "deco", hw: 1.8 }, 0.5, gold);
  const pf = sbRound(n * (0.18 + 0.12 * M(8)), 2, 6), yb = ptTier(K, R, y1, pf, fh, ptWall(K, { ...S, over: 0.6 })), x = w > 17 ? 1.3 + w * 0.05 : w > 15 ? 1.15 : 0, up = n - pf;
  if (kind === 0) {   // stepping in to gables
    const a = Math.round(up * (0.5 + 0.12 * M(9))), c = Math.round(up * 0.3), A = ptInset(R, 1.2, x), ya = ptTier(K, A, yb, a, fh, ptWall(K, { ...S, over: 1.4, tip: gold })), B = ptInset(A, 1, Math.max(1.2, w * 0.07), 0.8), yc = ptTier(K, B, ya, c, fh, ptWall(K, { ...S, over: 1.2, tip: gold }));
    const C = ptInset(B, 0.9, Math.max(1, w * 0.05), 0.8), y = ptTier(K, C, yc, up - a - c, fh, ptWall(K, { ...S, cap: 0.2 })), [cw] = ptSpan(C), h = Math.min(8, 3.4 + cw * 0.3);
    for (const q of [0, 1, 2, 3]) { const F = ptFace(K, C, q), L = F.L, e = q % 3 ? 0.03 : 0.01; ptCrest(F, e, L - e, y + 0.2, [[0, h * 0.24, gold], [L * 0.14, h * 0.28, ink], [L * 0.27, h * 0.28, gold], [L * 0.39, h * 0.3, gold]], 0.02, 0.5); if (!q) { const m = s.mark(); for (const u of [-1, 0, 1]) sbQ(F, L / 2 + u * L * 0.11 - L * 0.025, L / 2 + u * L * 0.11 + L * 0.025, 0.12, y + h * 0.3, y + h * (u ? 0.62 : 0.86), u ? gold : ink); s.fineFrom(m); } }
    sbBlock(b, s, C.a0 + 0.9, C.a1 - 0.9, C.n0 + 0.9, C.n1 - 0.9, y, y + h * 0.55, ink); if (lit) for (const q of [0, 1, 2]) { const F = ptFace(K, C, q); ptLine(F, F.L * 0.14, F.L * 0.86, 0.09, y + 0.2 + h * 0.24, y + 0.42 + h * 0.24, K.glow); }
  } else if (kind === 1) {   // a slab under a comb of fins, between lower shoulders
    const k = Math.round(up * (0.62 + 0.14 * M(9))), A = ptInset(R, 1.6, x, 1.4), q0 = (A.a1 - A.a0) * 0.2; ptTier(K, A, yb, k, fh, ptWall(K, { ...S, over: 0.8, tip: gold }, (F) => (F.which ? [[0, F.L]] : [[0, q0], [F.L - q0, F.L]])));
    const B: SbRect = { ...A, a0: A.a0 + q0, a1: A.a1 - q0, n0: A.n0 - 0.9, n1: A.n1 - 0.4 }, y = ptTier(K, B, yb, up, fh, ptWall(K, { ...S, every: 1, cap: 0.3, pier: 0.5 })), T = sbIn(B, 0.3, 0.3), h = 7 + 3 * M(10);
    for (const q of [0, 1, 2, 3]) { const F = ptFace(K, T, q), j = q % 3 ? 4 : sbRound(F.L / 1.7, 4, 7); for (let i = q % 3 ? 1 : 0; i <= (q % 3 ? j - 1 : j); i++) { const t = 0.28 + (F.L - 0.56) * i / j; ptPlate(F, t - 0.27, t + 0.27, -1, 0.02, y, y + h * (1 - Math.abs(i / j - 0.5) * 1.1), gold); } }
    const C = sbIn(B, 1.5, 1.5); sbBlock(b, s, C.a0, C.a1, C.n0, C.n1, y, y + h * 0.5, lerpColor(ink, gold, 0.3)); if (lit) for (const q of [0, 3]) { const F = ptFace(K, C, q); ptLine(F, 0.1, F.L - 0.1, 0.04, y + 0.6, y + 1.1, 0xffd9a0, true); }
  } else if (kind === 2) {   // a tower at one end, beside a wing
    const c = Math.max(8.5, w * 0.5), k = sbRound(up * (0.24 + 0.16 * M(9)), 1), T: SbRect = flip ? { ...R, a1: R.a0 + c } : { ...R, a0: R.a1 - c }, W: SbRect = flip ? { ...R, a0: R.a0 + c } : { ...R, a1: R.a1 - c }; T.n0 += 0.4; T.n1 -= 1.2; W.n0 += 2; ptTier(K, W, yb, k, fh, ptWall(K, { ...S, over: 0.6, tip: gold }));
    const a = Math.round(up * 0.78), ya = ptTier(K, T, yb, a, fh, ptWall(K, { ...S, end: 1.6, over: 0.8, tip: gold })), B = sbIn(T, 1.3, 1.3), y = ptTier(K, B, ya, up - a, fh, ptWall(K, { ...S, over: 0.5, tip: gold })), F = sbFace(K.b, s, B, 0), [bw, bd] = ptSpan(B), r = Math.min(bw, bd) / 2 - 0.3, m: [number, number] = [bw / 2, -bd / 2];
    ptRing(F, ptOct(...m, r), y, y + 3.4, gold, sbVar(FACADE.DECO, 2), 3, 1, cell); ptCap(F, ptOct(...m, r), y + 3.4, gold); ptRing(F, ptOct(...m, r * 0.76), y + 3.4, y + 5.6, ink); ptCap(F, ptOct(...m, r * 0.76), y + 5.6, ink); ptRing(F, ptOct(...m, r * 0.5), y + 5.6, y + 8, gold); ptCap(F, ptOct(...m, r * 0.5), y + 8, gold); sbMast(b, s, B, y + 8, 5, gold);
    if (lit) { const P = ptOct(...m, r + 0.05); ptRing(F, P, y + 3, y + 3.25, K.glow, PT_GLOW); }
  } else {   // corners cut away, under a pile of gold blocks
    const A = ptInset(R, 1.3, x), [aw, ad] = ptSpan(A), c = Math.min(2.4, aw * 0.13), k = Math.round(up * 0.86), B = { ...A, a0: A.a0 + c, a1: A.a1 - c }, C = { ...A, n0: A.n0 + c, n1: A.n1 - c }; ptTier(K, C, yb, k, fh, ptWall(K, { ...S, over: 0.5, tip: gold }, (F) => (F.which ? [[0, F.L]] : [[0, c], [aw - c, aw]])), { back: [[0, c], [aw - c, aw]] });
    const y = ptTier(K, B, yb, up, fh, ptWall(K, { ...S, end: 0.9, over: 0.9, tip: gold }, (F) => (F.which ? [[0, c], [c, ad - c], [ad - c, ad]] : [[0, F.L]]))), q = Math.min(aw - 2 * c, ad) - 1.4; let z = y; [[1, 2.4], [0.78, 2.6], [0.55, 2.8], [0.3, 3.2]].forEach(([f, h], i) => { const P = ptMid(B, q * f * (aw > ad ? 1.25 : 1), q * f); sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, z, z + h, i % 2 ? gold : ink); if (i < 3) for (const j of [0, 1, 2, 3]) { const F = ptFace(K, P, j); if (i % 2 === 0) { const m = s.mark(); for (const u of [0.25, 0.5, 0.75]) sbQ(F, F.L * u - F.L * 0.06, F.L * u + F.L * 0.06, 0.03, z + 0.4, z + h - 0.4, gold); s.fineFrom(m); } if (lit && i === 1) ptLine(F, 0.15, F.L - 0.15, 0.04, z + h - 0.5, z + h - 0.2, K.glow); } z += h; });
  }
  sbRoofTop(b, s, { ...R, n0: R.n1 - 4 }, yb, rnd, {});
};

// ---- 1924 to 1939: ivory ribs, climbing ------------------------------------------------------------
// Unbroken ribs over the whole of a front, and wings that climb to a slim middle. Its model picks shoulders in three heights either
// side of the middle, two low wings round a court with the tower behind, a stair of blocks climbing to one end, or ribs that rise
// past the roof as an organ's pipes do.
export const ptWingTower: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, pale, flip } = K, gh = 5.8, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.5, y1, n, PT_MAX), kind = Mi(1, 4), lit = M(2) < 0.72, rib = lerpColor(b.wall, pale, ptLight(b.wall) > 110 ? 0.35 : 0.8), bay = [1.7, 2.1, 2.6][Mi(3, 3)];
  const back = [shade(b.wall, 0.7), lerpColor(b.accent, b.wall, 0.45), lerpColor(K.dark, b.wall, 0.3)][Mi(4, 3)], S: PtWall = { bay, tile: sbVar(FACADE.DECO, [0, 3, 0][Mi(5, 3)]), back, c: shade(rib, 1.05), pier: 0.55, end: 1.3, out: 0.42, every: 1 + Mi(6, 2), cap: 0.5 };
  ptGround(K, { y1, head: 4.6, pitch: 4.2, pier: 1, rec: 0.45, c: M(7) < 0.6 ? rib : K.dark, entry: "deco", hw: 1.9 }, 0.4, rib);
  const pf = sbRound(n * (0.12 + 0.1 * M(8)), 1, 5), up = n - pf, yb = ptTier(K, R, y1, pf, fh, ptWall(K, { ...S, over: 0.3 })), at = (f: number) => Math.max(1, Math.round(up * f));
  // The plain ribbed head of the tallest block: slabs in steps behind its parapet.
  const head = (P: SbRect, y: number, k: number) => { const [pw, pd] = ptSpan(P); let z = y; for (let i = 0; i < k; i++) { const Q = ptMid(P, pw * (0.8 - i * 0.2), pd * (0.74 - i * 0.18)), h = 2.5 - i * 0.35; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, z, z + h, i % 2 ? back : S.c); const F = ptFace(K, Q, 0), m = s.mark(); for (const u of [0.2, 0.5, 0.8]) sbQ(F, F.L * u - 0.3, F.L * u + 0.3, 0.03, z + 0.3, z + h - 0.3, i % 2 ? S.c : back); s.fineFrom(m); if (lit && i === k - 1) for (const q of [0, 1, 2, 3]) { const G = ptFace(K, Q, q); ptLine(G, 0.1, G.L - 0.1, 0.04, z + h - 0.35, z + h - 0.1, K.glow); } z += h; } };
  if (kind === 0) {
    const g = w > 24 ? 3 : 2, f = [0.4 + 0.1 * M(9), 0.68 + 0.08 * M(10), 1].slice(3 - g), mid = Math.max(6.5, w * (0.3 + 0.08 * M(11))), x0 = w > 19 ? 1.2 : 0; let y = yb, P = R;
    for (let i = 0; i < g; i++) { const u = i / (g - 1), half = (w / 2 - x0) * (1 - u) + mid / 2 * u, c = (R.a0 + R.a1) / 2, next = i < g - 1 ? (w / 2 - x0) * (1 - (i + 1) / (g - 1)) + mid / 2 * (i + 1) / (g - 1) : 0; P = { a0: c - half, a1: c + half, n0: R.n0 + 1.2 + (g - 1 - i) * 1.1, n1: R.n1 - 1 - i * 0.8 }; y = ptTier(K, P, yb, at(f[i]), fh, ptWall(K, { ...S, end: i === g - 1 ? 1.5 : 1.2, over: i === g - 1 ? 1.2 : 0.8 }, (F) => (next && !F.which ? [[0, half - next], [half + next, F.L]] : [[0, F.L]]))); }
    head(P, y, 3);
  } else if (kind === 1) {   // two wings round a court
    const c = Math.max(4.8, w * (0.24 + 0.05 * M(9))), deep = d * 0.42, h = at(0.3 + 0.12 * M(10)), h2 = at(0.18), tw = Math.max(7, w * 0.44), m = (R.a0 + R.a1) / 2;
    for (const k of [0, 1]) { const W: SbRect = { ...R, ...(k ? { a0: R.a1 - c } : { a1: R.a0 + c }), n0: R.n0 + 0.4 }, y = ptTier(K, W, yb, h, fh, ptWall(K, { ...S, over: 0.9 }, (F) => (F.which === 2 - k ? [[0, deep - 0.4]] : [[0, F.L]]))), V: SbRect = { ...W, n0: W.n0 + 2.2, n1: W.n1 - 1, ...(k ? { a0: W.a0 + 0.9 } : { a1: W.a1 - 0.9 }) }; ptTier(K, V, y, h2, fh, ptWall(K, { ...S, over: 0.5 })); }
    const T: SbRect = { a0: m - tw / 2, a1: m + tw / 2, n0: R.n0 + deep, n1: R.n1 - 0.6 }, L: SbRect = { a0: R.a0 + c, a1: R.a1 - c, n0: R.n0 + deep + 0.9, n1: R.n1 - 1.2 }; if (tw < w - 2 * c - 1) ptTier(K, L, yb, at(0.55), fh, ptWall(K, S, (F) => (F.which ? [[0, F.L]] : [[0, T.a0 - L.a0], [T.a1 - L.a0, F.L]]))); head(T, ptTier(K, T, yb, up, fh, ptWall(K, { ...S, over: 1.4 })), 2);
  } else if (kind === 2) {   // a stair of blocks to one end
    const g = w > 26 ? 4 : 3, f = [[0.34, 0.62, 1], [0.24, 0.44, 0.7, 1]][g - 3], ws = g === 3 ? [0.28, 0.27, 0.45] : [0.2, 0.2, 0.22, 0.38]; let u = 0, y = yb, P = R;
    for (let i = 0; i < g; i++) { const v = u + ws[i], a = (z: number) => R.a0 + w * (flip ? 1 - z : z); P = { a0: Math.min(a(u), a(v)), a1: Math.max(a(u), a(v)), n0: R.n0 + 0.5 + (g - 1 - i) * 0.9, n1: R.n1 - 0.5 - i * 0.3 }; y = ptTier(K, P, yb, at(f[i]), fh, ptWall(K, { ...S, over: i === g - 1 ? 1.6 : 0.8 })); u = v; }
    head(P, y, 2);
  } else {   // an organ's pipes
    const x = w > 20 ? w * 0.13 : w > 17 ? 1.3 : 0, A = ptInset(R, 2.08, x > 3 ? 1.2 : 0, 1.4), T = ptInset(R, 1, x, 1), deep = 6 + 3.5 * M(9); if (x > 2.6) { const aw = A.a1 - A.a0, l: PtLay = [[0, x - 1.2], [aw - x + 1.2, aw]]; ptTier(K, A, yb, at(0.62), fh, ptWall(K, { ...S, over: 0.8 }, (F) => (F.which ? [[0, F.L]] : l)), { back: l }); }
    const y = ptTier(K, T, yb, up, fh, ptWall(K, { ...S, every: 1, pier: 0.7, over: (u) => deep * (1 - u) * (1 - u * 0.25) })), [tw, td] = ptSpan(T), Q = ptMid(T, tw * 0.62, td - 1.2), Q2 = ptMid(T, tw * 0.3, td - 1.2);
    sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + deep * 0.36, back); sbBlock(b, s, Q2.a0, Q2.a1, Q2.n0, Q2.n1, y + deep * 0.36, y + deep * 0.74, back); if (lit) { const F = ptFace(K, Q, 0); ptLine(F, 0.1, F.L - 0.1, 0.05, y + deep * 0.36 - 0.4, y + deep * 0.36 - 0.05, K.glow); }
  }
};

// ---- 1927 to 1936: heads of rays ----------------------------------------------------------------------
// A shaft with one broad bay of windows up its middle, and a crown of rays. Its model picks a great half sun over the street, a
// fluted cone on a drum, arches one inside another from front to back, or a tent of rays.
export const ptRayCrown: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, gold } = K, gh = 5.6, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.5, y1, n, PT_MAX - 10), kind = Mi(1, 4), lit = M(2) < 0.72, pc = shade(b.wall, ptLight(b.wall) > 110 ? 1.06 : 1.3), ray = kind === 0 ? [gold, b.accent, gold][Mi(3, 3)] : ptLight(b.wall) < 125 && (b.mat === "metal" || Mi(3, 3) === 1) ? 0xc3c8ca : gold, ray2 = ptLight(b.wall) > 110 ? K.dark : K.pale;
  const back = [shade(b.wall, 0.74), lerpColor(b.wall, b.accent, 0.18)][Mi(4, 2)], bay = [2.6, 3.1][Mi(5, 2)], S: PtWall = { bay, tile: [sbVar(FACADE.PUNCHED, 1), sbVar(FACADE.DECO, 1), FACADE.PUNCHED][Mi(6, 3)], back: M(7) < 0.5 ? b.wall : back, c: pc, pier: 0.8, end: 1.7, out: 0.3, every: 2, cap: 0.8, bc: ray };
  ptGround(K, { y1, head: 4.2, pitch: 4.4, pier: 1.1, rec: 0.4, c: M(8) < 0.5 ? K.dark : b.wall, entry: "deco", hw: 1.8 }, 0.5, ray);
  const pf = sbRound(n * (0.2 + 0.14 * M(9)), 2, 7), yb = ptTier(K, R, y1, pf, fh, ptWall(K, S)), up = n - pf, x = w > 15.5 ? 1.2 + w * 0.045 : 0, A = ptInset(R, 1.2 + M(10), x, 1);
  // The shaft, with its middle bay dark between two ribs, and a shallow top step on some.
  const steps = M(11) < 0.5, k = steps ? Math.round(up * 0.8) : up, shaft = (P: SbRect, y0: number, m: number): number => ptTier(K, P, y0, m, fh, (F, y, j, h) => {
    const L = F.L, mw = Math.min(6, L * 0.32), c = L / 2, plain = F.which > 0 && L < 9; ptWall(K, S, () => (plain ? [[0, L]] : [[0, c - mw / 2 - 0.45], [c + mw / 2 + 0.45, L]]))(F, y, j, h); if (plain) return;
    ptBar(F, c - mw / 2 - 0.45, c + mw / 2 + 0.45, y, y + j * h + 0.8, 0.45, pc, 0, "fet"); sbTiled(F, c - mw / 2, c + mw / 2, 0.47, y, h, j, sbVar(FACADE.OFFICE, 0), back, sbRound(mw / 2.4, 1), cell + 3);
    const m1 = s.mark(); for (const u of [-1, 1]) sbBar(F, c + u * (mw / 2 + 0.22) - 0.22, c + u * (mw / 2 + 0.22) + 0.22, y, y + j * h + 1.4, 0.75, ray, 0.45, "fet"); s.fineFrom(m1);
  });
  let P = A, y = shaft(A, yb, k); if (steps) { P = ptInset(A, 1.1, Math.max(1.1, w * 0.06), 0.9); y = shaft(P, y, up - k); }
  const [pw, pd] = ptSpan(P), F = ptFace(K, P, 0), q = Math.min(pw, pd);
  if (kind === 0) {   // a half sun
    const r = Math.min(9.5, pw * 0.44), h0 = 2.6; ptCrest(F, 0.04, pw - 0.04, y, [[0, h0, b.wall]], 0.14, 1.3); ptFan(F, pw / 2, y + h0 - 0.1, r, 11, 0.05, 1.1, [ray, ray2], 0.84); ptFan(F, pw / 2, y + h0 - 0.1, r * 0.42, 7, 0.17, 0, [ray2, b.wall]); { const m = s.mark(); ptFan(F, pw / 2, y + h0 - 0.1, r * 0.42, 7, -1.2, 0, [ray2]); s.fineFrom(m); }
    for (const e of [0, 1]) { const t = e ? pw - pw * 0.05 - 0.6 : pw * 0.05; ptPlate(F, t, t + 0.6, -1.1, 0.1, y + h0, y + h0 + 2.4, pc); } if (lit) ptLine(F, 0.4, pw - 0.4, 0.17, y + h0 - 0.55, y + h0 - 0.25, K.glow); ptHouse(K, P, y, 3, shade(b.wall, 0.85));
  } else if (kind === 1) {   // a fluted cone on a drum
    const t = pw / 2, o = -pd / 2, r = q * 0.4, dh = 4.4, ch = r * (2.3 + M(12)); sbBlock(b, s, P.a0 + pw / 2 - q * 0.46, P.a0 + pw / 2 + q * 0.46, P.n0 + pd / 2 - q * 0.46, P.n0 + pd / 2 + q * 0.46, y, y + 1.8, pc); ptRing(F, ptOct(t, o, r), y + 1.8, y + 1.8 + dh, pc, sbVar(FACADE.VICT_GRAND, 2), 3, 1, cell); ptCap(F, ptOct(t, o, r * 1.1), y + 2.2 + dh, ray); ptCap(F, ptOct(t, o, r * 1.1), y + 1.8 + dh, shade(ray, 0.7), -1); ptRing(F, ptOct(t, o, r * 1.1), y + 1.8 + dh, y + 2.2 + dh, ray, lit ? PT_GLOW : -1);
    ptFlute(F, t, o, r * 1.02, y + 2.2 + dh, ch, ray, lerpColor(ray, ray2, 0.55)); sbMast(b, s, P, y + 2.2 + dh + ch * 0.94, 4, ray);
    const m = s.mark(); for (const i of [0, 1, 2, 3]) { const [a, z] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i], [px, pz] = sbPt(F, t + a * q * 0.4, o + z * q * 0.4); s.cone(px, y + 3.6, pz, 0.7, 3.6, ray, 4, 0, Math.PI / 4); } s.fineFrom(m);
  } else if (kind === 2) {   // arches, one inside another
    const cols = [ray, b.wall, ray2]; let r = Math.min(pw * 0.48, 9); const tall = 1.15, seg = 6;
    sbBlock(b, s, P.a0 + 0.3, P.a1 - 0.3, P.n0 + 0.3, P.n1 - 0.3, y, y + 1.4, pc);
    for (let i = 0; i < 4; i++) {   // (the nearest to the street is the smallest)
      const u = 0.5 + 1.0 * i, o0 = -u - 0.2, o1 = -pd + u + 0.2, rr = r * (0.46 + 0.18 * i), pt = (j: number, o: number): SbP3 => [pw / 2 - Math.cos(Math.PI * j / seg) * rr, o, y + 1.4 + Math.sin(Math.PI * j / seg) * rr * tall], c = i % 2 ? cols[1] : cols[0];
      if (o0 - o1 < 1) break; for (let j = 1; j < seg; j++) for (const [o, h] of [[o0, 1], [o1, -1]]) if (h > 0 || i === 3) sbTri(F, pt(0, o), pt(j, o), pt(j + 1, o), [0, h, 0], c);
      const near = i < 3, m = s.mark(), z = near ? -u - 1.25 : o1; for (let j = 0; j < seg; j++) { const a = Math.PI * (j + 0.5) / seg; sbSlope(F, pt(j, o0), pt(j + 1, o0), pt(j + 1, z), pt(j, z), [-Math.cos(a), 0, Math.sin(a)], shade(c, 0.94)); } if (near) s.fineFrom(m);
    }
    const m = s.mark(); for (let i = 0; i < 5; i++) { const a = Math.PI * (i + 0.5) / 5, e = 0.14, at = (k: number, g: number): SbP3 => [pw / 2 - Math.cos(a + g) * k * r, -0.67, y + 1.4 + Math.sin(a + g) * k * r * tall]; sbTri(F, at(0.41, 0), at(0.14, e * 1.6), at(0.14, -e * 1.6), [0, 1, 0], cols[2], ); } s.fineFrom(m); if (lit) ptLine(ptFace(K, sbIn(P, 0.3, 0.3), 0), 0.2, pw - 0.8, 0.04, y + 0.9, y + 1.15, K.glow);
  } else {   // a tent of rays
    const Q = ptMid(P, q - 0.8 + Math.max(0, pw - pd) * 0.4, q - 0.8), [qw, qd] = ptSpan(Q), h = q * 0.98, z = y + 1.8; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, z, pc);
    for (const e of [0, 1, 2, 3]) { const G = ptFace(K, Q, e), L = G.L, deep = (e % 3 ? qw : qd) / 2, hip = (v: number, k: number): SbP3 => [L / 2 + k * (1 - v) * L / 2, -v * deep, z + v * h], v = [0, 0.2, 0.42, 0.68, 1]; for (const k of [-1, 1]) for (let i = 0; i < 4; i++) sbTri(G, [L / 2, 0, z], hip(v[i], k), hip(v[i + 1], k), [0, 1, 0.3], i % 2 ? lerpColor(ray, K.dark, 0.45) : ray); if (lit) ptLine(G, 0.2, L - 0.2, 0.04, z - 0.45, z - 0.15, K.glow); }
    sbMast(b, s, Q, z + h * 0.97, 4.5, ray); const m = s.mark(); for (const e of [0, 1, 2]) { const G = ptFace(K, Q, e); ptFan(G, G.L / 2, z + 0.02, Math.min(2.4, G.L * 0.2), 5, 0.06, 0.3, [ray2, b.wall]); } s.fineFrom(m);
  }
};

// ---- 1933 to 1952: bands and curves -----------------------------------------------------------------
// Long bands of windows on a smooth block with a rounded corner. Its model picks a curve at one end against a tall stair of glass
// block, a half-round bow up the middle, decks that step back round their curves, or a straight front with a pylon through it.
export const ptModerneBlock: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, flip } = K, gh = 4.6, y1 = SB_G + gh, n = b.floors - 1, fh = 3.35, top = y1 + n * fh, kind = Mi(1, 4), band = [b.trim, b.accent, K.dark][Mi(2, 3)], tile = [sbVar(FACADE.RIBBON, 0), sbVar(FACADE.RIBBON, 1), sbVar(FACADE.RIBBON, 3), sbVar(FACADE.OFFICE, 3)][Mi(3, 4)], bay = [4.6, 4, 5][Mi(4, 3)], F = ptFace(K, R, 0), block = 0xbfd6cf;
  ptGround(K, { y1, head: 3.5, pitch: 4.6, pier: 0.5, rec: 0.35, c: M(5) < 0.5 ? K.dark : shade(b.wall, 0.85), entry: "glass" }, 0.45, band);
  // A plan with its front corners rounded by r0 and r1, its front `f` back and its sides x0 and x1 in.
  const round = (f: number, x0: number, x1: number, r0: number, r1: number, bk = 0): PtPlan => { const P: [number, number][] = [], arc = (t: number, r: number, e: number) => { for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 * i / 5; P.push(e < 0 ? [t + r - Math.cos(a) * r, -f - r + Math.sin(a) * r] : [t - r + Math.sin(a) * r, -f - r + Math.cos(a) * r]); } }; if (r0) arc(x0, r0, -1); else P.push([x0, -f]); if (r1) arc(w - x1, r1, 1); else P.push([w - x1, -f]); P.push([w - x1, -d + bk], [x0, -d + bk]); return P; };
  // `m` storeys over a plan, with ledges at every other floor and a band round the top.
  // Its box is `inn` inside it, clear of its curves.
  const storeys = (P: PtPlan, y0: number, m: number, inn: number, cap: number, ledge = 2) => {
    const y = y0 + m * fh, t0 = Math.min(...P.map((p) => p[0])), t1 = Math.max(...P.map((p) => p[0])), o0 = Math.min(...P.map((p) => p[1])), o1 = Math.max(...P.map((p) => p[1])), m0 = s.mark();
    sbBody(b, s, { a0: R.a0 + t0 + 0.05 + inn, a1: R.a0 + t1 - 0.05 - inn, n0: R.n0 - o1 + 0.06 + inn, n1: R.n0 - o0 - 0.05 }, y0, y, b.wall, [], 0); s.fineFrom(m0);
    const side = (i: number) => { const [a, c] = [P[i], P[(i + 1) % P.length]]; return Math.abs(a[0] - c[0]) < 0.01 && Math.abs(a[1] - c[1]) > 3 && (a[0] < 1.1 ? b.flank[0] !== "street" : a[0] > w - 1.1 && b.flank[1] !== "street"); };
    ptRing(F, P, y0, y, b.wall, tile, bay, m, cell, side); const out = (i: number) => !side(i) && Math.min(P[i][1], P[(i + 1) % P.length][1]) > o0 + 0.01 || (!side(i) && P[i][0] !== P[(i + 1) % P.length][0] && P[i][1] > o0 + 0.01) || (!side(i) && Math.abs(P[i][0] - P[(i + 1) % P.length][0]) < 0.01);
    const edge = (Q: PtPlan, i: number, ya: number, yb2: number, c: number) => { const [ta, oa] = Q[i], [tb, ob] = Q[(i + 1) % Q.length], ht = ob - oa, ho = ta - tb, sg = ht * ((ta + tb) / 2 - (t0 + t1) / 2) + ho * ((oa + ob) / 2 - (o0 + o1) / 2) < 0 ? -1 : 1; sbWall(F, ta, oa, tb, ob, ht * sg, ho * sg, ya, yb2, c); };
    const rim = (ya: number, yb2: number, e: number, c: number, far: boolean) => { const Q = ptGrow(P, e).map(([t, o]) => [Math.max(b.flank[0] === "street" ? -0.8 : 0.015, Math.min(w - (b.flank[1] === "street" ? -0.8 : 0.015), t)), Math.max(o, -d)] as const), mk = s.mark(); P.forEach((_, i) => { if (out(i)) edge(Q, i, ya, yb2, c); }); if (!far) s.fineFrom(mk); const m2 = s.mark(); ptCap(F, Q, yb2, c); ptCap(F, Q, ya, shade(c, 0.75), -1); s.fineFrom(m2); };
    if (ledge) for (let f = ledge; f < m; f += ledge) rim(y0 + f * fh - 0.12, y0 + f * fh + 0.12, 0.4, band, false);
    rim(y - 0.02, y + cap, 0.12, b.wall, true); P.forEach((_, i) => { if (!out(i)) edge(P, i, y, y + cap + 0.03, b.wall); }); ptCap(F, P, y + cap + 0.03, b.roof); return y + cap + 0.03;
  };
  // A stair tower's slab over t0..t1, a column of glass block up it, rising past the roof.
  const stair = (t0: number, t1: number, o: number, y: number, c: number) => { const c0 = (t0 + t1) / 2, g = (t1 - t0) * 0.24, a = Math.max(0.02, t0), z = Math.min(w - 0.02, t1); ptPlate(F, a, z, -4, o, y1 + 0.35, y, c); sbQ(F, c0 - g, c0 + g, o + 0.02, y1 + 1, y - 1.4, block, sbVar(FACADE.CURTAIN, 3), 0, 1, 0, n * 2); const m = s.mark(); for (let i = 1; i < n * 1; i++) sbQ(F, c0 - g, c0 + g, o + 0.035, y1 + 1 + (y - y1 - 2.4) * i / n - 0.07, y1 + 1 + (y - y1 - 2.4) * i / n + 0.07, block); s.fineFrom(m); };
  const lines = (t0: number, t1: number, o: number, y: number) => { const m = s.mark(); for (const i of [0, 1, 2]) sbQ(F, t0, t1, o, y - 0.35 - i * 0.45, y - 0.15 - i * 0.45, band); s.fineFrom(m); };
  if (kind === 0) {
    const r = Math.min(5.5, w * 0.34, d * 0.4), sw = Math.min(4.2, w * 0.24), y = storeys(round(0.05, 0, 0, flip ? r : 0, flip ? 0 : r), y1, n, r * 0.33, 0.9); stair(flip ? w - sw : 0, flip ? w : sw, 0.55, y + 3.2 + 2 * M(6), M(7) < 0.5 ? band : K.pale); lines(flip ? w - sw + 0.3 : 0.3, flip ? w - 0.3 : sw - 0.3, 0.58, y + 2.9 + 2 * M(6));
    ptHouse(K, R, y, 2.8, shade(b.wall, 0.85));
  } else if (kind === 1) {   // a bow up the middle
    const f = Math.min(3.4, d * 0.2), bw = Math.min(w * 0.46, 11), y = storeys(round(f, 0, 0, 0, 0), y1, n - 1, 0, 0.7), hf = f + 0.55, P: PtPlan = [...Array.from({ length: 7 }, (_, i) => { const a = Math.PI * i / 6; return [w / 2 - Math.cos(a) * bw / 2, -f - 0.3 + Math.sin(a) * hf] as const; }), [w / 2 + bw / 2, -d * 0.6], [w / 2 - bw / 2, -d * 0.6]], y2 = storeys(P, y1, n, Math.max(bw * 0.2, hf * 0.42), 1.4, 0);
    { const m = s.mark(); for (let i = 0; i < 6; i++) { const [a, c] = [P[i], P[i + 1]]; for (const z of [y2 - 0.45, y2 - 0.95]) sbWall(F, w / 2 + (a[0] - w / 2) * 1.05, a[1] + 0.2, w / 2 + (c[0] - w / 2) * 1.05, c[1] + 0.2, (a[0] + c[0]) / 2 - w / 2, 1, z, z + 0.22, band); } s.fineFrom(m); }
    const Q = P.map(([t, o]) => [w / 2 + (t - w / 2) * 0.6, -f - 0.3 + (o + f + 0.3) * 0.6 - 0.8] as const); ptRing(F, Q, y2, y2 + 2.6, K.pale, sbVar(FACADE.CURTAIN, 3), 3, 1, cell); ptRing(F, Q, y2 + 2.6, y2 + 3, band); ptCap(F, Q, y2 + 3, band); const x = w * (0.18 + 0.05 * M(90)); sbBlock(b, s, R.a0 + x, R.a1 - x, R.n0 + d * 0.4, R.n1 - d * 0.14, y, y + 2.4, shade(b.wall, 0.85));   // (The house on the roof is wider than the bow.)
  } else if (kind === 2) {   // decks stepping back round their curves
    const g = n > 5 ? 3 : 2, cut = [Math.max(1, n - (n > 7 ? 4 : 2)), n > 7 ? 2 : 1, n > 7 ? 2 : 1], both = b.flank[0] === "party" && b.flank[1] === "party" && w > 20; let y = y1, m = n;
    for (let i = 0; i < g; i++) { const k = i === g - 1 ? m : Math.min(m, cut[i]), r = Math.min(4.6, w * 0.26), x = i * Math.min(3, w * 0.12), P = round(0.05 + i * 2.1, flip || both ? x : 0, !flip || both ? x : 0, flip || both ? r : 0, !flip || both ? r : 0, i * 0.8); y = storeys(P, y, k, r * 0.33, i === g - 1 ? 0.7 : 0.35); m -= k;
      if (i < g - 1) { const mk = s.mark(), Q = ptGrow(P, -0.35); Q.forEach(([t, o], j) => { const [t2, o2] = Q[(j + 1) % Q.length]; if (Math.min(o, o2) < -d * 0.7) return; for (const h of [0.45, 0.85]) for (const e of [-1, 1]) sbWall(F, t, o, t2, o2, (o2 - o) * e, (t - t2) * e, y + h, y + h + 0.08, 0xe8e6de); if (o > -d * 0.7) for (const e of [1, -1]) sbWall(F, t - 0.04, o, t + 0.04, o, 0, e, y, y + 0.93, 0xe8e6de); }); s.fineFrom(mk); } }
    const c = flip ? w * 0.74 : w * 0.26, h = 4.6; ptPlate(F, c - 1.6, c + 1.6, -d * 0.62 - 1.6, -d * 0.62 + 1.6, y, y + h, K.pale); lines(c - 1.6, c + 1.6, -d * 0.62 + 1.63, y + h);
  } else {   // a straight front, and a pylon through it
    const y = storeys(round(0.05, 0, 0, 0, 0), y1, n, 0, 1, 1), t = flip ? w * 0.3 : w * 0.7, pw = Math.min(3.6, w * 0.2), h = 5 + 3 * M(6), c = M(7) < 0.5 ? K.dark : band; stair(t - pw / 2, t + pw / 2, 0.7, y + h, c);
    for (const [e, k] of [[-1, 0.62], [1, 0.62], [-1, 0.3], [1, 0.3]] as const) { const x = k > 0.5 ? 0.2 : 0.65, a = t + e * (pw / 2 + x); if (a > 0.3 && a < w - 0.3) ptPlate(F, a - 0.2, a + 0.2, -2.4, 0.5, y1 + 0.35, y + h * k, K.pale, k < 0.5); } ptHouse(K, R, y, 2.6, shade(b.wall, 0.85));
  }
};

// ---- 1924 to 1941: the hotels --------------------------------------------------------------------------
// Rows of paired windows over a tall public floor, cut by light courts. Its model picks two wings round a court, three wings and two
// courts, a court bridged high up by an arch, or one slab that ends in terraces, and the pavilion on its roof.
export const ptSkyHotel: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, gold } = K, gh = 5.8, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.3, y1, n, PT_MAX - 20), top = y1 + n * fh, kind = w > 27 ? Mi(1, 4) : [0, 2, 3][Mi(1, 3)], lit = M(2) < 0.72, base = M(3) < 0.55 ? K.pale : shade(b.wall, 0.75), trim = [gold, b.accent, K.pale][Mi(4, 3)];
  const v = Mi(5, 4), S: PtWall = { bay: [3.1, 2.5, 3.4, 2.8][v], tile: [sbVar(FACADE.PUNCHED, 2), FACADE.VICT_SASH, sbVar(FACADE.BRICK, 2), sbVar(FACADE.PUNCHED, 3)][v], back: b.wall, c: shade(b.wall, 1.1), pier: 0, end: 0, out: 0.24, cap: 0.9, bc: base };
  ptGround(K, { y1, head: 4.5, pitch: 4.8, pier: 1.2, rec: 0.45, c: base, entry: "deco", hw: 2, arch: M(6) < 0.3 && w < 26 }, 0.5, trim);
  // A wing's wall: windows between two broad corner piers with fluted tips, and a tall panel of colour in the top storeys.
  const wing = (tip: number, inner = 0): PtSkin => (F, y0, m, h) => {   // (`inner` is the side by an arched court, whose windows start behind the arch)
    const L = F.L, y = y0 + m * h, e = Math.min(1.1, L * 0.16); ptWall(K, { ...S, end: e }, () => [[inner && F.which === inner ? 2.8 : 0, L]])(F, y0, m, h); if (F.which === 3 || (F.which && !K.fr.includes(F.which))) return; for (const t of [0, L - e]) ptBar(F, t, t + e, y0, y + 0.9 + tip, 0.3, S.c, 0, "fet");
    const z = s.mark(), out = Math.min(0.3, F.high); if (tip) for (const [t, u] of [[F.c0 ? 0 : 0.02, e], [L - e, F.c1 ? L : L - 0.02]]) sbWall(F, t, 0, u, 0, 0, -1, y + 0.88, y + 0.9 + tip, shade(S.c, 0.85));
    if (F.c0 && !F.which && !K.fr.includes(1)) sbWall(F, -out, 0, 0, 0, 0, -1, y0, y + 0.9 + tip, shade(S.c, 0.85)); if (F.c1 && (F.which || !K.fr.includes(2))) sbWall(F, L, 0, L + out, 0, 0, -1, y0, y + 0.9 + tip, shade(S.c, 0.85)); s.fineFrom(z);   // (the back of a pier that runs on past a corner where the next wall has none)
    if (tip) { const c = L / 2, r = Math.min(L * 0.3, 3); ptCrest(F, e, L - e, y + 0.9, [[0, tip * 0.6, base], [c - e - r * 0.55, tip, trim]], 0.14, 0.45); } const m1 = s.mark(); if (m > 6) sbBar(F, 0, L, y - 2 * h - 0.2, y - 2 * h + 0.15, 0.16, base, 0, "ftu"); if (tip) { const k = Math.max(1, Math.round((L - 2 * e) / S.bay)), i0 = Math.max(1, Math.round(k / 4)); for (const i of new Set([i0, k % 2 ? i0 : k / 2, k - i0])) if (i < k) { const t = e + (L - 2 * e) * i / k; sbQ(F, t - 0.2, t + 0.2, 0.05, y - h * 1.9, y - 0.6, trim); } } s.fineFrom(m1);   // (Its stripes run up between the windows.)
  };
  // The pavilion: a glazed hall with a crest.
  const pavilion = (P: SbRect, y: number, h: number, k: number) => {
    sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y, y + h, base); for (const q of [0, 1, 2]) { const F = ptFace(K, P, q), j = q ? 2 : k; for (let i = 0; i < j; i++) sbPic(F, F.L * (i + 0.14) / j, F.L * (i + 0.86) / j, 0.03, y + 0.5, y + h - 0.8, M(7) < 0.5 ? SB_ARCHED : SB_STEEL, base, i); if (lit) ptLine(F, 0.1, F.L - 0.1, 0.05, y + h - 0.5, y + h - 0.2, K.glow); }
    const F = ptFace(K, P, 0), D = P.n1 - P.n0; for (const [f, z, c] of [[0.76, 1.3, trim], [0.46, 1.6, base]] as const) { const Q = ptMid(P, F.L * f, D * f), y0 = z === 1.3 ? y + h : y + h + 1.3; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y0, y0 + z, c); }
  };
  const deep = Math.min(d * 0.45, 7.5), sill = 1 + (n > 9 ? Mi(8, 2) : 0), yb = ptTier(K, R, y1, sill, fh, (F, y0, m, h) => { ptWall(K, { ...S, cap: 0.35 })(F, y0, m, h); }), up = n - sill;
  if (kind < 3) {
    const cuts: [number, number][] = kind === 1 ? [[0.24, 0.38], [0.62, 0.76]] : [[0.5 - 0.13 - 0.05 * M(9), 0.5 + 0.13 + 0.05 * M(9)]], ends = [0, ...cuts.flat(), 1], back: SbRect = { ...R, n0: R.n0 + deep }, low = kind === 0 && M(10) < 0.4 ? 2 : 0;
    ptTier(K, back, yb, up, fh, ptWall(K, { ...S, back: shade(b.wall, 0.84), cap: 0.7 }, (F) => (F.which ? [[0, F.L]] : ends.slice(1).map((e, i) => [w * ends[i], w * e] as const))));
    for (let i = 0; i < ends.length; i += 2) { const mid = kind === 1 && i === 2, A: SbRect = { a0: R.a0 + w * ends[i], a1: R.a0 + w * ends[i + 1], n0: R.n0 + (mid ? 0.7 : 0.03), n1: R.n0 + deep }; ptTier(K, A, yb, up - (mid ? 0 : low) - (kind === 1 && !mid ? 2 : 0), fh, wing(mid || kind !== 1 ? 1.5 + M(11) : 0, kind === 2 ? (i ? 1 : 2) : 0), { back: false }); }
    if (kind === 2) {   // the arch between the wings
      const F = ptFace(K, R, 0), [t0, t1] = [w * cuts[0][0] - 0.02, w * cuts[0][1] + 0.02], h = Math.min(2 * fh, (t1 - t0) * 0.5 + fh), ya = top - h, rise = (t1 - t0) * 0.4, o = -1.1; sbArch(F, t0, t1, ya, rise, top + 0.4, o, base, 6); { const at = (i: number, z: number): SbP3 => [(t0 + t1) / 2 - Math.cos(Math.PI * i / 6) * (t1 - t0) / 2, z, ya + Math.sin(Math.PI * i / 6) * rise], m = s.mark(); for (let i = 0; i < 6; i++) sbSlope(F, at(i, o), at(i + 1, o), at(i + 1, o - 1.6), at(i, o - 1.6), [Math.cos(Math.PI * (i + 0.5) / 6), 0, -1], shade(base, 0.7)); s.fineFrom(m); }
      sbFlat(F, t0, t1, o - 1.6, o, top + 0.4, base); sbWall(F, t0, o - 1.6, t1, o - 1.6, 0, -1, ya + rise, top + 0.4, base); ptCrest(F, t0 + 0.3, t1 - 0.3, top + 0.4, [[0, 1, trim], [(t1 - t0) * 0.25, 1.3, base]], o, 0.7);
    }
    const c = (R.a0 + R.a1) / 2, P: SbRect = { a0: c - Math.min(7, w * 0.27), a1: c + Math.min(7, w * 0.27), n0: R.n0 + deep + 1, n1: R.n1 - 1.4 }; pavilion(P, top, 4.6, 3);
  } else {   // a slab ending in terraces
    const k = Math.max(1, Math.round(up * 0.6)), a = Math.max(1, Math.round(up * 0.22)), W: PtWall = { ...S, pier: 0.7, end: 1.4, every: 2, over: 0.9 }, A = ptInset(R, 0.4, 0, 0), ya = ptTier(K, A, yb, k, fh, ptWall(K, W)), B = ptInset(A, 1.7, Math.max(1.4, w * 0.09), 1), y2 = ptTier(K, B, ya, a, fh, ptWall(K, W)), C = ptInset(B, 1.6, Math.max(1.4, w * 0.09), 1), y = ptTier(K, C, y2, up - k - a, fh, ptWall(K, { ...W, over: 0.4 })), [cw, cd] = ptSpan(C); pavilion(ptMid(C, cw * 0.72, cd * 0.7), y, 4.2, 3);
  }
};

// ---- 1922 to 1938: clubs and lodges -----------------------------------------------------------------
// A blank base, the tall windows of a hall over it, and bedrooms. Its model picks a loggia under wide eaves, a high middle block
// between low wings, pylons striped in colour under a stepped attic, or an eight-sided lantern on a windowless cube.
export const ptClubHouse: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, fr, cell, gold } = K, gh = 4.9, y1 = SB_G + gh, n = b.floors - 1, fh = 3.4, top = y1 + n * fh, kind = Mi(1, 4), stone = shade(b.wall, ptLight(b.wall) > 110 ? 0.9 : 1.35), trim = [b.trim, b.accent, gold][Mi(2, 3)], hall = Math.min(2, n - 1), yh = y1 + hall * fh, round = M(3) < 0.5, F0 = ptFace(K, R, 0);
  ptGround(K, { y1, head: 3.3, pitch: 5, pier: 2.2, rec: 0.3, c: stone, entry: round ? "arch" : "stone", ...(b.shop ? {} : { fill: () => "window" as const }) }, 0.4, trim);
  // The hall's tall windows over t0..t1, k of them, from y0 to y4.
  const tall = (F: SbFace, t0: number, t1: number, k: number, y0: number, y4: number, o = 0) => { const p = (t1 - t0) / k, r = Math.min(1.35, p * 0.34); for (let i = 0; i < k; i++) { const c = t0 + p * (i + 0.5); if (round) sbPic(F, c - r * 1.15, c + r * 1.15, o + 0.03, y0 + 0.5, y4 - 0.4, SB_ARCHED, b.wall, cell + i); else { ptBar(F, c - r - 0.3, c + r + 0.3, y0 + 0.4, y4 - 0.3, o + 0.12, trim, o, "f"); sbPic(F, c - r, c + r, o + 0.14, y0 + 0.65, y4 - 0.6, SB_FOUR, 0xffffff, cell + i); } const m = s.mark(); sbBar(F, c - r - 0.4, c + r + 0.4, y0 + 0.2, y0 + 0.45, o + 0.3, trim, o, "ftu"); s.fineFrom(m); } };
  const rooms = (F: SbFace, t0: number, t1: number, y0: number, m: number, o = 0) => { if (m > 0) sbTiled(F, t0, t1, o + 0.02, y0, fh, m, M(4) < 0.5 ? sbVar(FACADE.PUNCHED, 1) : FACADE.VICT_SASH, b.wall, sbRound((t1 - t0) / 2.7, 1), cell); };
  const bare: PtSkin = (F, y0, m) => sbSkin(F, y0, y0 + m * fh, b.wall, b.mat);
  const street = (F: SbFace) => fr.includes(F.which);
  if (kind === 0) {   // a loggia under eaves
    ptTier(K, R, y1, n, fh, (F, y0, m) => {
      bare(F, y0, m, fh); const L = F.L, k = sbRound(L / 4.2, 2, 5); if (!street(F)) { rooms(F, 0, L, y0, m); ptBar(F, 0, L, top - 0.2, top + 0.5, 0.05, trim, -0.3, "ft"); return; } tall(F, L * 0.05, L * 0.95, k, y0, yh); rooms(F, L * 0.04, L * 0.96, yh, n - hall - 1);
      const yl = top - fh, j = k * 2; sbQ(F, 0.6, L - 0.6, 0.03, yl + 0.3, top - 0.2, shade(b.wall, 0.4)); ptBar(F, 0, L, yl - 0.1, yl + 0.35, 0.35, trim, 0); for (let i = 0; i <= j; i++) { const t = 0.8 + (L - 1.6) * i / j; ptBar(F, t - 0.24, t + 0.24, yl + 0.35, top - 0.2, 0.26, stone, 0, "fe"); }
    });
    { const e = 0.8, F = F0, a = b.flank[0] === "street" ? -e : 0.035, z = b.flank[1] === "street" ? w + e : w - 0.035; sbQ(F, a, z, e, top, top + 0.45, trim); sbFlat(F, a, z, -d, e, top, shade(trim, 0.6), -1); sbSlope(F, [a, e, top + 0.45], [z, e, top + 0.45], [z - w * 0.1, -d * 0.3, top + 2.2], [a + w * 0.1, -d * 0.3, top + 2.2], [0, 0.3, 1], b.roof); sbSlope(F, [a, -d, top + 0.45], [z, -d, top + 0.45], [z - w * 0.1, -d * 0.7, top + 2.2], [a + w * 0.1, -d * 0.7, top + 2.2], [0, -0.3, 1], b.roof); for (const [x, u, h] of [[a, 1, -1], [z, -1, 1]]) { sbSlope(F, [x, e, top + 0.45], [x, -d, top + 0.45], [x + u * w * 0.1, -d * 0.7, top + 2.2], [x + u * w * 0.1, -d * 0.3, top + 2.2], [h * 0.3, 0, 1], b.roof); sbWall(F, x, -d, x, e, h, 0, top, top + 0.45, trim); } sbWall(F, a, -d, z, -d, 0, -1, top, top + 0.45, trim); sbFlat(F, a + w * 0.1, z - w * 0.1, -d * 0.7, -d * 0.3, top + 2.2, shade(b.roof, 0.9)); }
  } else if (kind === 1) {   // a high middle between low wings
    const low = Math.max(1, Math.min(hall, n - 2)), x = w * (0.2 + 0.05 * M(5)), T: SbRect = { ...R, a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + 0.03, n1: R.n1 - 1 }, W = { ...R, n0: R.n0 + 1.1 }, yl = y1 + low * fh;
    ptTier(K, W, y1, low, fh, (F, y0, m) => { bare(F, y0, m, fh); if (street(F) && F.which) tall(F, 1, F.L - 1, sbRound(F.L / 5, 2), y0, y0 + m * fh); else if (F.which) rooms(F, 0, F.L, y0, m); else for (const t of [x / 2, F.L - x / 2]) tall(F, t - x * 0.42, t + x * 0.42, 1, y0, y0 + m * fh); ptBar(F, 0, F.L, y0 + m * fh - 0.2, y0 + m * fh + 0.8, 0.12, trim, -0.3, "fet"); });
    const y = ptTier(K, T, y1, n, fh, (F, y0, m) => { bare(F, y0, m, fh); const L = F.L; if (F.which) { rooms(F, 0, L, yl, n - low); ptBar(F, 0, L, top - 0.2, top + 0.7, 0.1, stone, -0.3, "ft"); const z = s.mark(); sbWall(F, L - 0.03, -0.3, L - 0.03, 0.1, 1, 0, top - 0.2, top + 0.7, stone); s.fineFrom(z); return; } tall(F, L * 0.1, L * 0.9, sbRound(L / 4, 1, 3), y0, yh + 0.4); rooms(F, L * 0.16, L * 0.84, yh + 0.4, n - hall - 1); for (const t of [0, L - L * 0.13]) ptBar(F, t, t + L * 0.13, y0, top + 0.6, 0.45, stone, 0, "fet"); const z = s.mark(), e = Math.min(0.45, F.high); for (const [on, t] of [[F.c0, -e], [F.c1, L]] as const) if (on) sbWall(F, t, 0, t + e, 0, 0, -1, y0, top + 0.6, shade(stone, 0.85)); for (const t of [0.02, L - L * 0.13]) sbWall(F, t, 0, t + L * 0.13 - 0.02, 0, 0, -1, top, top + 0.6, shade(stone, 0.85)); s.fineFrom(z); });
    const F = ptFace(K, T, 0), L = F.L; ptCrest(F, 0.05, L - 0.05, y, [[L * 0.12, 1.5, b.wall], [L * 0.22, 1.2, trim], [L * 0.33, 1.4, b.wall]], 0.2, 0.9); ptHouse(K, T, y, 2.4, stone);
  } else if (kind === 2) {   // striped pylons, and an attic in steps
    ptTier(K, R, y1, n, fh, (F, y0, m) => {
      bare(F, y0, m, fh); const L = F.L, e = Math.min(3, L * 0.2); if (!street(F)) { rooms(F, 0, L, y0, m); return; } tall(F, e, L - e, sbRound((L - 2 * e) / 3.6, 1, 4), y0, yh); rooms(F, e, L - e, yh, n - hall);
      for (const t of [0, L - e]) { ptBar(F, t, t + e, y0 + 0.05, top + 1.8, 0.6, b.wall, 0, "fetu"); ptPlate(F, Math.max(0.03, t + 0.01), Math.min(L - 0.03, t + e - 0.01), -0.8, 0.59, top + 1.8, top + 2.6, trim); const m1 = s.mark(); for (const u of [0.24, 0.5, 0.76]) sbQ(F, t + e * u - e * 0.06, t + e * u + e * 0.06, 0.62, y0 + 1, top + (u === 0.5 ? 1.4 : 0.6), trim); s.fineFrom(m1); sbWall(F, t + 0.05, -0.8, t + e - 0.05, -0.8, 0, -1, top, top + 1.8, b.wall); for (const [z, h] of [[t + 0.03, -1], [t + e - 0.03, 1]]) sbWall(F, z, -0.8, z, 0, h, 0, top, top + 1.8, b.wall); }
      ptBar(F, e, L - e, top - 0.3, top + 0.7, 0.3, stone, -0.3, "ftu");
    });
    const A = ptInset(R, 1.6, Math.max(1.2, w * 0.17), 3), [aw, ad] = ptSpan(A), B = ptMid(A, aw * 0.66, ad * 0.66); sbBlock(b, s, A.a0, A.a1, A.n0, A.n1, top, top + 2.6, stone); sbBlock(b, s, B.a0, B.a1, B.n0, B.n1, top + 2.6, top + 4.6, b.wall); const F = ptFace(K, A, 0), m = s.mark(); for (let k = sbRound(aw / 1.6, 3, 8), i = 0; i < k; i++) sbQ(F, aw * (i + 0.3) / k, aw * (i + 0.7) / k, 0.03, top + 0.6, top + 2.1, trim); s.fineFrom(m);
  } else {   // a lantern on a cube
    const cut = Math.max(1, n - 1); ptTier(K, R, y1, cut, fh, (F, y0, m) => { bare(F, y0, m, fh); const L = F.L; if (!street(F)) { rooms(F, 0, L, y0, m); ptBar(F, 0, L, y0 + m * fh - 0.2, y0 + m * fh + 0.6, 0.05, stone, -0.3, "ft"); return; } const k = sbRound(L / 5, 2, 4), y4 = y0 + m * fh; tall(F, L * 0.12, L * 0.88, k, y0, Math.min(yh, y4 - 0.2)); if (m > hall) rooms(F, L * 0.12, L * 0.88, yh, m - hall);
      for (const t of [0, L - 1.3]) ptBar(F, t, t + 1.3, y0, y4 + 0.3, 0.3, stone, 0, "fe"); ptBar(F, 0, L, y4 - 0.35, y4 + 0.5, 0.45, trim, -0.4); ptBar(F, 0, L, y4 + 0.5, y4 + 1.1, 0.2, b.wall, -0.4, "fet"); });
    const y = y1 + cut * fh, r = Math.min(w, d) * 0.36, t = w / 2, o = -Math.min(d / 2, r + 1.4); ptRing(F0, ptOct(t, o, r), y, y + fh + 0.8, b.wall, sbVar(FACADE.VICT_GRAND, 2), 3.4, 1, cell); ptRing(F0, ptOct(t, o, r + 0.25), y + fh + 0.8, y + fh + 1.4, trim); ptCap(F0, ptOct(t, o, r + 0.25), y + fh + 1.4, b.roof); ptCap(F0, ptOct(t, o, r + 0.25), y + fh + 0.8, shade(trim, 0.6), -1);
    ptRing(F0, ptOct(t, o, r * 0.62), y + fh + 1.4, y + fh + 2.8, stone); ptCap(F0, ptOct(t, o, r * 0.62), y + fh + 2.8, stone); ptRing(F0, ptOct(t, o, r * 0.3), y + fh + 2.8, y + fh + 4.2, trim); ptCap(F0, ptOct(t, o, r * 0.3), y + fh + 4.2, trim);
  }
};

// ---- 1954 to 1979: slabs with fins --------------------------------------------------------------------
// A plain slab over a glazed ground floor, with its front in relief. Its model picks close fins from end to end, a front folded like
// paper, two blank pylons with bands of glass between, or fins in three lengths, and a low wing on some.
export const ptFinSlab: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, flip } = K, gh = 5, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.4, y1, n, PT_MAX - 6), top = y1 + n * fh, kind = Mi(1, 4), deck = kind === 2 || w < 22 ? 0 : M(2) < 0.5 ? 2 : 0, fin = M(3) < 0.6 ? K.pale : lerpColor(b.wall, K.pale, 0.5), hue0 = [b.wall, lerpColor(b.accent, b.wall, 0.55), K.dark][Mi(4, 3)], hue = Math.abs(ptLight(hue0) - ptLight(fin)) < 45 ? K.dark : hue0;
  ptGround(K, { y1, head: 4, pitch: 5.2, pier: 0.5, rec: 0.6, c: M(5) < 0.5 ? K.dark : shade(b.wall, 0.8), entry: "glass" }, 0.3, fin);
  const yb = deck ? ptTier(K, R, y1, deck, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 1), fin, sbRound(F.L / 5, 1), cell); ptBar(F, 0, F.L, y0 + m * fh - 0.3, y0 + m * fh + 0.9, 0.3, fin, -0.3); }) : y1, m = n - deck;
  const c = Math.max(12, w * 0.62), T0 = deck ? (flip ? { ...R, a1: R.a0 + c } : { ...R, a0: R.a1 - c }) : R, T: SbRect = { ...T0, n0: R.n0 + (deck ? 1.5 : 0.03), n1: R.n1 - 0.6 };
  const blank: PtSkin = (F, y0, k) => { sbSkin(F, y0, y0 + k * fh, shade(b.wall, 0.95), "concrete"); if (F.L > 6) sbStrip(F, F.L * 0.42, F.L * 0.42 + 1.5, 0.02, y0, fh, k, FACADE.PUNCHED, 34, 94, shade(b.wall, 0.95), cell); };
  const cap = (F: SbFace, y: number, h: number, out: number, q: number) => { ptBar(F, 0, F.L, y - 0.4, y + h, out, q, -0.4); };
  const windows = (F: SbFace, y0: number, k: number, tile: number, bay: number, q: number) => sbTiled(F, 0, F.L, 0, y0, fh, k, tile, q, sbRound(F.L / bay, 2), cell + F.which * 5);
  // A bay of windows between each two of j + 1 fins, the first and the last `e` from the ends.
  const between = (F: SbFace, y0: number, k: number, tile: number, j: number, e: number, q: number) => sbQ(F, 0, F.L, 0, y0, y0 + k * fh, q, tile, cell + F.which * 5 - e * j / (F.L - 2 * e), F.L * j / (F.L - 2 * e), 0, k);
  const front = (F: SbFace) => K.fr.includes(F.which);
  if (kind === 0) {   // fins from end to end
    const over = 1.6 + 2 * M(6); ptTier(K, T, yb, m, fh, (F, y0, k) => { if (!front(F)) { blank(F, y0, k, fh); cap(F, y0 + k * fh, 0.8, 0.05, fin); return; } const j = sbRound(F.L / 1.9, 5, F.which ? 8 : 13); between(F, y0, k, FACADE.OFFICE, j, 0.2, hue); for (let i = 0; i <= j; i++) { const t = 0.2 + (F.L - 0.4) * i / j, z = s.mark(); sbQ(F, t - 0.13, t + 0.13, 0.62, y0 + 0.4, y0 + k * fh + over, fin); if (i % 2 || F.which) s.fineFrom(z); const z2 = s.mark(); for (const e of [-1, 1]) sbWall(F, t + e * 0.13, 0, t + e * 0.13, 0.62, e, 0, y0 + 0.4, y0 + k * fh + over, shade(fin, 0.92)); sbWall(F, t - 0.13, -0.02, t + 0.13, -0.02, 0, -1, y0 + k * fh, y0 + k * fh + over, fin); s.fineFrom(z2); } ptBar(F, 0, F.L, y0 + k * fh - 0.3, y0 + k * fh + 0.5, 0.3, fin, -0.3, "ft"); });
    const Q = ptInset(T, 2, 2.5, 2); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, top + 3.2, K.dark);
  } else if (kind === 1) {   // folded like paper
    ptTier(K, T, yb, m, fh, (F, y0, k) => {
      if (!front(F)) { blank(F, y0, k, fh); cap(F, y0 + k * fh, 1.4, 0.04, fin); return; } const L = F.L, j = sbRound(L / 3.6, 3, F.which ? 6 : 10), p = L / j, o0 = 0.04, o1 = 0.8, y4 = y0 + k * fh + 1.6, e = M(7) < 0.5 ? 0.5 : 0.78;
      sbQ(F, 0, L, 0, y0, y4, hue); for (let i = 0; i < j; i++) { const a = p * i + (i ? 0 : 0.02), q = p * (i + e), z = p * (i + 1) - (i === j - 1 ? 0.02 : 0); sbWall(F, a, o0, q, o1, -0.4, 1, y0 + 0.4, y4, hue, sbVar(FACADE.OFFICE, 2), cell + i, 1, 0, k + 0.4); sbWall(F, q, o1, z, o0, 0.4, 1, y0 + 0.4, y4, fin); const z2 = s.mark(); sbTri(F, [a, o0, y4], [q, o1, y4], [z, o0, y4], [0, 0, 1], fin); sbTri(F, [a, o0, y0 + 0.4], [q, o1, y0 + 0.4], [z, o0, y0 + 0.4], [0, 0, -1], shade(fin, 0.6)); s.fineFrom(z2); }
      const z3 = s.mark(); sbWall(F, 0.02, -0.3, L - 0.02, -0.3, 0, -1, y4 - 1.6, y4, shade(hue, 0.8)); sbFlat(F, 0.02, L - 0.02, -0.3, o0, y4 - 0.01, fin); s.fineFrom(z3);
    }); ptHouse(K, T, top, 3.6, K.dark);
  } else if (kind === 2) {   // pylons, and glass between
    const g = w > 30 ? [0.05, 0.36, 0.72] : [0.1, 0.66], pw = Math.min(4.6, w * 0.17), over = 3 + 2 * M(6); ptTier(K, T, yb, m, fh, (F, y0, k) => { if (!front(F)) { blank(F, y0, k, fh); cap(F, y0 + k * fh, 0.8, 0.05, fin); return; } windows(F, y0, k, sbVar(FACADE.RIBBON, 1), 5, fin); cap(F, y0 + k * fh, 0.9, 0.18, fin); if (F.which) for (const t of [0, F.L - 2.6]) ptBar(F, t, t + 2.6, y0 + 0.1, y0 + k * fh + 0.9, 0.5, hue, 0, "feu"); });
    const F = ptFace(K, T, 0); g.forEach((u, i) => { const t = w * (flip ? 1 - u : u) - (flip ? pw : 0), h = top + over * (i === 1 ? 1 : 0.5); ptPlate(F, Math.max(0.03, t), Math.min(w - 0.03, t + pw), -3.5, 0.75, yb + 0.35, h, hue); const z = s.mark(); for (const v of [0.33, 0.67]) sbQ(F, t + pw * v - 0.09, t + pw * v + 0.09, 0.77, yb + 1, h - 0.8, fin); s.fineFrom(z); });
  } else {   // fins in three lengths
    ptTier(K, T, yb, m, fh, (F, y0, k) => { if (!front(F)) { blank(F, y0, k, fh); cap(F, y0 + k * fh, 0.8, 0.05, fin); return; } const j = sbRound(F.L / 3.1, 4, F.which ? 5 : 9), H = k * fh; between(F, y0, k, sbVar(FACADE.BRUTALIST, 1), j, 0.35, hue); for (let i = 0; i <= j; i++) { const t = 0.35 + (F.L - 0.7) * i / j, u = (i * 2 + Mi(8, 3)) % 3; ptBar(F, t - 0.3, t + 0.3, y0 + H * [0.05, 0.3, 0.55][u], y0 + H + [0.4, 1.4, 2.6][u], 0.7, fin, -0.05); } cap(F, y0 + H, 0.7, 0.2, hue); });
    const Q = ptInset(T, 2.4, 3, 2); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top, top + 3, K.dark);
  }
  if (deck) { const m1 = s.mark(), F = ptFace(K, R, 0), t = flip ? (c + w) / 2 : (w - c) / 2; ptPlate(F, t - (w - c) * 0.3, t + (w - c) * 0.3, -d * 0.7, -d * 0.4, yb, yb + 2.6, hue); s.fineFrom(m1); }
};

// ---- 1981 to 2003: the crest law's revival ------------------------------------------------------------
// Smooth stone and tinted glass in steps under a crown, as the law of 1980 asks. Its model picks eight sides that shrink to a glass
// drum, a glass bow between stone shoulders, a head that steps outwards, or twin gables with a slot of glass between them.
export const ptCrownTower: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell } = K, gh = 6, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.6, y1, n, PT_MAX - 10), kind = Mi(1, 4), lit = M(2) < 0.72, two = [b.trim, b.accent, K.dark][Mi(3, 3)], glass = [sbVar(FACADE.CURTAIN, 1), FACADE.CURTAIN, sbVar(FACADE.CURTAIN, 3)][Mi(4, 3)], tile = b.mat === "glass" ? sbVar(FACADE.RIBBON, 1) : [FACADE.PUNCHED, sbVar(FACADE.PUNCHED, 3), sbVar(FACADE.OFFICE, 0)][Mi(5, 3)], bay = [2.7, 3.2][Mi(6, 2)];
  ptGround(K, { y1, head: 4.8, pitch: 5, pier: 1.2, rec: 0.6, c: M(7) < 0.5 ? two : shade(b.wall, 0.85), entry: "glass", hw: 2 }, 0.5, two);
  // Square windows with a stripe of the second colour at every third floor, and a glass middle on a broad face.
  const skin = (mid: number, cap = 0.8, lay?: (F: SbFace) => PtLay): PtSkin => (F, y0, m, h) => {
    const L = F.L, y = y0 + m * h, r0 = L * mid / 2 + 0.3, all = lay?.(F) ?? [[0, L] as const], l = mid && L > 9 ? all.flatMap(([a, z]) => [[a, Math.min(z, L / 2 - r0)], [Math.max(a, L / 2 + r0), z]] as const) : all;
    ptWindows(F, l, y0, h, m, tile, b.wall, (len) => sbRound(len / bay, 1), cell + F.which * 7); if (F.which === 3) return;
    const z = s.mark(); if (!F.which || K.fr.includes(F.which)) for (let f = 3; f < m; f += 3) sbQ(F, 0, L, 0.025, y0 + f * h - 0.16, y0 + f * h + 0.2, two); s.fineFrom(z);
    if (mid && L > 9) { const r = L * mid / 2; sbTiled(F, L / 2 - r, L / 2 + r, 0.05, y0, h, m, glass, 0xffffff, sbRound(r, 1), cell + 3); const z2 = s.mark(); for (const e of [-1, 1]) sbBar(F, L / 2 + e * (r + 0.2) - 0.22, L / 2 + e * (r + 0.2) + 0.22, y0, y + cap, 0.35, two, 0, "fet"); s.fineFrom(z2); }
    ptBar(F, 0, L, y - 0.4, y + cap, 0.14, two, -0.3, "ft"); if (F.which) { const z2 = s.mark(); sbWall(F, L - 0.03, -0.3, L - 0.03, 0.14, 1, 0, y - 0.4, y + cap, two); s.fineFrom(z2); }
  };
  const pf = sbRound(n * 0.16, 1, 4), yb = ptTier(K, R, y1, pf, fh, skin(0)), up = n - pf, x = Math.max(1.3, w * 0.06);
  if (kind === 0) {   // eight sides, shrinking
    const A = ptInset(R, 1.4, x, 1), [aw, ad] = ptSpan(A), F = ptFace(K, A, 0), cut = (e: number, c: number): PtPlan => [[e, -e - c], [e + c, -e], [aw - e - c, -e], [aw - e, -e - c], [aw - e, -ad + e + c], [aw - e - c, -ad + e], [e + c, -ad + e], [e, -ad + e + c]];
    let y = yb, m = up; const c = Math.min(aw, ad) * 0.2; [0, 1, 2].forEach((i) => { const k = i === 2 ? m : Math.round(up * [0.5, 0.3][i]), e = i * Math.min(1.7, aw * 0.07), P = cut(e, c), z = s.mark(), Q = ptInset(A, e + c * 0.52, e + c * 0.52, e + c * 0.52); sbBody(b, s, Q, y, y + k * fh, b.wall, [], 0); sbFlat(sbFace(b, s, Q, 0), 0, Q.a1 - Q.a0, Q.n0 - Q.n1, 0, y + k * fh, b.wall); s.fineFrom(z); ptRing(F, P, y, y + k * fh, b.wall, tile, bay, k, cell); ptRing(F, ptGrow(P, 0.12), y + k * fh - 0.3, y + k * fh + 0.7, two); ptCap(F, ptGrow(P, 0.12), y + k * fh + 0.69, b.roof); y += k * fh + 0.68; m -= k; if (lit && i) ptRing(F, ptGrow(P, 0.15), y - 0.35, y - 0.12, K.glow, PT_GLOW); });
    const r = Math.min(aw, ad) * 0.27; let z = y; for (const [f, h, t] of [[1, 3.6, 1], [0.72, 2.8, 1], [0.42, 2.4, 0]] as const) { const P = ptOct(aw / 2, -ad / 2, r * f); ptRing(F, P, z, z + h, t ? 0xffffff : two, t ? glass : -1, 2.2, 1, cell); ptCap(F, P, z + h, two); if (t) { const q = s.mark(); ptRing(F, ptOct(aw / 2, -ad / 2, r * f + 0.12), z + h - 0.35, z + h + 0.02, two); s.fineFrom(q); } z += h; } sbMast(b, s, A, z, 6);
  } else if (kind === 1) {   // a glass bow between shoulders
    const A = ptInset(R, 2.6, x, 1), k = Math.round(up * (0.7 + 0.1 * M(8))), [aw, ad] = ptSpan(A), B = ptInset(A, 0.9, aw * 0.13, 0.8), r = Math.min(aw * 0.27, 6), beside = (F: SbFace): PtLay => (F.which ? [[0, F.L]] : [[0, F.L / 2 - r], [F.L / 2 + r, F.L]]), ya = ptTier(K, A, yb, k, fh, skin(0, 0.8, beside)), y = ptTier(K, B, ya, up - k, fh, skin(0, 0.8, beside)), F = ptFace(K, A, 0), dp = 2, P: PtPlan = [...Array.from({ length: 6 }, (_, i) => { const a = Math.PI * i / 5; return [aw / 2 - Math.cos(a) * r, Math.sin(a) * dp] as const; }), [aw / 2 + r, -ad * 0.5], [aw / 2 - r, -ad * 0.5]], yt = y + 2.4;
    ptRing(F, P, yb, yt, 0xffffff, glass, 2.6, up + 1, cell); ptCap(F, P, yt, b.roof); { const z = s.mark(); for (let i = 0; i < 6; i++) { const [t, o] = P[i]; sbQ(F, t - 0.09, t + 0.09, o + 0.16, yb, yt, two); if (i % 5 === 0) sbWall(F, t - 0.09, o + 0.16, t + 0.09, o + 0.16, 0, -1, yb, yt, two); } s.fineFrom(z); }
    let z = yt; for (const [f, h, c] of [[1.04, 0.8, two], [0.8, 1.5, b.wall], [0.56, 1.6, two], [0.3, 2, b.wall]] as const) { const Q = P.map(([t, o]) => [aw / 2 + (t - aw / 2) * f, (o + ad * 0.25) * f - ad * 0.25] as const); ptRing(F, Q, z, z + h, c); ptCap(F, Q, z + h, c); if (lit && f === 0.8) ptRing(F, P.map(([t, o]) => [aw / 2 + (t - aw / 2) * (f + 0.015), (o + ad * 0.25) * (f + 0.01) - ad * 0.25] as const), z + h - 0.4, z + h - 0.12, K.glow, PT_GLOW); z += h; }
  } else if (kind === 2) {   // a head that steps outwards
    const e = Math.min(0.6, w * 0.025), A = ptInset(R, 1.4 + 3 * e, Math.max(x, 1.2 + 3 * e), 0.6 + 3 * e), k = up - 3, y0 = ptTier(K, A, yb, k, fh, skin(0.34, 0)), wide = (i: number): SbRect => ({ a0: A.a0 - e * i, a1: A.a1 + e * i, n0: A.n0 - e * i, n1: A.n1 + e * i }); let y = y0;
    for (const i of [1, 2, 3]) { const P = wide(i), F = ptFace(K, P, 0); sbFlat(F, 0, F.L, -(P.n1 - P.n0), 0, y, shade(two, 0.7), -1); y = ptTier(K, P, y, 1, fh, skin(0.34, i === 3 ? 1 : 0), { roof: i === 3 }); }
    const P = wide(3), T = ptInset(P, 1.4, 1.4, 1.4), [tw, td] = ptSpan(T); let z = y; for (const [f, h] of [[1, 1.6], [0.66, 1.8], [0.34, 2.2]]) { const Q = ptMid(T, tw * f, td * f); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, z, z + h, f === 0.66 ? two : b.wall); if (lit) for (const q of [0, 1, 2, 3]) if (f === 0.66) { const F = ptFace(K, Q, q); ptLine(F, 0.1, F.L - 0.1, 0.04, z + h - 0.45, z + h - 0.15, K.glow); } z += h; }
  } else {   // twin gables, and a slot between
    const A = ptInset(R, 1.6, x, 1), [aw, ad] = ptSpan(A), g = Math.max(2.2, aw * 0.15), h2 = Math.round(up * (M(8) < 0.5 ? 0.82 : 1)), S0: SbRect = { ...A, a0: A.a0 + (aw - g) / 2 - 0.05, a1: A.a1 - (aw - g) / 2 + 0.05, n0: A.n0 + 1.3, n1: A.n1 - 0.6 }; ptTier(K, S0, yb, Math.max(1, h2 - 1), fh, (F, y0, m, h) => { sbTiled(F, 0, F.L, 0, y0, h, m, glass, 0xffffff, sbRound(F.L / 2.4, 1), cell); });
    for (const i of [0, 1]) { const T: SbRect = i ? { ...A, a0: A.a1 - (aw - g) / 2 } : { ...A, a1: A.a0 + (aw - g) / 2 }, k = i === +K.flip ? up : h2, y = ptTier(K, T, yb, k, fh, skin(0.36, 0.3, (F) => (F.which === 2 - i ? [[1.4, F.L - 0.7]] : [[0, F.L]]))), F = ptFace(K, T, 0), L = F.L; let z = y + 0.3, q = 0;
      for (const [f, h] of [[0.86, 1.7], [0.6, 1.8], [0.32, 2.2]]) { sbBlock(b, s, T.a0 + L * (1 - f) / 2, T.a1 - L * (1 - f) / 2, T.n0 + 0.3 + q * 0.5, T.n1 - 0.3 - q * 0.5, z - 0.32, z + h, q % 2 ? two : b.wall); if (lit && q === 2) ptLine(F, L * 0.36, L * 0.64, -0.3 - q * 0.5 + 0.04, z + h - 0.5, z + h - 0.2, K.glow); z += h; q++; } }
  }
};

// ---- 2002 to 2023: glass and lanterns ------------------------------------------------------------------
// A glass shaft whose bright fins run on past its roof as an open lantern. Its model picks a square lantern, fins cut on a slope,
// a glass box standing proud of another, or a shaft that draws in to its lantern.
export const ptLanternTower: SbDraw = (b, _g, s, rnd) => {
  const K = ptStart(b, s, rnd), { M, Mi, R, w, d, cell, flip } = K, gh = 5.4, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.6, y1, n, PT_MAX - 4), kind = Mi(1, 4), lit = M(2) < 0.72, fin = [K.pale, lerpColor(K.gold, K.pale, 0.35), lerpColor(b.accent, K.pale, 0.4)][Mi(3, 3)], glass = [sbVar(FACADE.CURTAIN, 1), sbVar(FACADE.CURTAIN, 3), FACADE.CURTAIN][Mi(4, 3)], pod = M(5) < 0.5 ? K.dark : K.pale, bay = 2.8, dense = [2.2, 3, 4][Mi(6, 3)];
  ptGround(K, { y1, head: 4.4, pitch: 5, pier: 0.4, rec: 0.5, c: pod, entry: "glass", hw: 1.7 }, 0.35, fin);
  const pf = sbRound(n * 0.14, 1, 4), yb = ptTier(K, R, y1, pf, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 1), pod, sbRound(F.L / 5, 1), cell); ptBar(F, 0, F.L, y0 + m * fh - 0.3, y0 + m * fh + 0.8, 0.2, pod, -0.3); }), up = n - pf;
  const count = (L: number, side: boolean) => sbRound(L / dense, 2, side ? 3 : 6);
  // Glass with fins up it, of which the front's stay afar. `run` gives how far past the roof the fin at u (0 to 1 along) goes.
  const skin = (run: (u: number, q: number) => number): PtSkin => (F, y0, m) => {
    const L = F.L, y = y0 + m * fh, j = count(L, F.which > 0); sbTiled(F, 0, L, 0, y0, fh, m, glass, 0xffffff, sbRound(L / bay / j, 1) * j, cell + F.which * 5);
    for (let i = 0; i <= j; i++) { const t = 0.16 + (L - 0.32) * i / j, h = run(i / j, F.which), o = Math.min(0.5, F.high), z = s.mark(); sbQ(F, t - 0.16, t + 0.16, o, y0, y + h, fin); if (h > 1) sbWall(F, t - 0.16, -0.12, t + 0.16, -0.12, 0, -1, y, y + h, fin); if (F.which && i && i < j) s.fineFrom(z); const z2 = s.mark(); for (const e of [-1, 1]) { sbWall(F, t + e * 0.16, 0, t + e * 0.16, o, e, 0, y0, y, shade(fin, 0.9)); if (h > 0.1) sbWall(F, t + e * 0.16, -0.12, t + e * 0.16, o, e, 0, y, y + h, shade(fin, 0.9)); } s.fineFrom(z2); }
    const z3 = s.mark(); sbQ(F, 0, L, 0.03, y - 0.4, y + 0.02, fin); s.fineFrom(z3);
  };
  // The lantern's glass heart, and a beam round the tips of its fins at y.
  const heart = (P: SbRect, y: number, h: number, inn: number) => { const Q = ptInset(P, inn, inn, inn); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + h, lerpColor(fin, 0x9fc4c4, 0.5)); for (const q of [0, 1, 2, 3]) { const F = ptFace(K, Q, q); if (lit) ptLine(F, 0.1, F.L - 0.1, 0.06, y + h - 0.9, y + h - 0.3, 0xffe2b0, true); sbTiled(F, 0.1, F.L - 0.1, 0.04, y + 0.2, h - 0.4, 1, glass, 0xffffff, sbRound(F.L / 2.6, 1), cell); } };
  const beam = (P: SbRect, y: number, h = 0.45) => { for (const q of [0, 1, 2, 3]) { const F = ptFace(K, P, q), e = q % 3 ? 0.03 : 0; ptPlate(F, e, F.L - e, -0.4, q % 3 ? -0.02 : 0.02, y, y + h, fin); } };
  const x = Math.max(1.25, w * 0.05), T = ptInset(R, 1.8 + M(7) * 1.4, x, 1), [tw, td] = ptSpan(T);
  if (kind === 0) {   // a square lantern on a shaft with one step
    const k = Math.round(up * (0.55 + 0.2 * M(8))), ya = ptTier(K, T, yb, k, fh, skin(() => 0.9)), P = ptInset(T, 1.3, Math.max(1.3, tw * 0.1), 1.2), h = 7 + 3 * M(9), y = ptTier(K, P, ya, up - k, fh, (F, y0, m, f) => skin(() => h)(F, y0, m, f)), B = ptFace(K, P, 3); for (const i of [0, 1, 2]) ptPlate(B, 0.02 + (B.L - 0.36) * i / 2, 0.34 + (B.L - 0.36) * i / 2, -0.12, 0.2, y, y + h, fin); heart(P, y, h * 0.62, 1.4); beam(P, y + h - 0.6); beam(P, y + h * 0.5, 0.25);
  } else if (kind === 1) {   // fins cut on a slope
    const h = 6 + tw * 0.28, run = (u: number, q: number) => (q === 0 ? 1.2 + h * (flip ? 1 - u : u) : (q === 1) === flip ? 1.2 + h * (1 - u * 0.3) : 1.2); const y = ptTier(K, T, yb, up, fh, skin(run)), F = ptFace(K, T, 0), m = 4; for (let i = 0; i < m; i++) { const a = i / m, z = 1, hh = 0.6 + h * (i + 0.35) / m * 0.72, t = (u: number) => T.a0 + 0.8 + (tw - 1.6) * (flip ? 1 - u : u); sbBlock(b, s, Math.min(t(a), t(z)), Math.max(t(a), t(z)), T.n0 + 0.9 + i * 0.25, T.n1 - 0.9 - i * 0.25, i ? y + 0.6 + h * (i - 0.65) / m * 0.72 : y, y + hh, i % 2 ? lerpColor(fin, 0x7fa9ad, 0.6) : lerpColor(fin, 0x9fc4c4, 0.5)); if (lit && i === m - 1) { const G = F, u0 = Math.min(t(a), t(z)) - T.a0, u1 = Math.max(t(a), t(z)) - T.a0; ptLine(G, u0 + 0.1, u1 - 0.1, -0.86 - i * 0.25, y + hh - 0.8, y + hh - 0.25, 0xffe2b0, true); } }
    const t0 = flip ? 0 : tw, z = y + 1.2; sbSlope(F, [tw - t0, 0.55, z - 0.3], [t0, 0.55, z + h - 0.3], [t0, 0.55, z + h + 0.15], [tw - t0, 0.55, z + 0.15], [0, 1, 0], fin); sbSlope(F, [tw - t0, -0.16, z - 0.3], [t0, -0.16, z + h - 0.3], [t0, -0.16, z + h + 0.15], [tw - t0, -0.16, z + 0.15], [0, -1, 0], fin); sbSlope(F, [tw - t0, 0.55, z + 0.15], [t0, 0.55, z + h + 0.15], [t0, -0.16, z + h + 0.15], [tw - t0, -0.16, z + 0.15], [0, 0, 1], fin); sbSlope(F, [tw - t0, 0.55, z - 0.3], [t0, 0.55, z + h - 0.3], [t0, -0.16, z + h - 0.3], [tw - t0, -0.16, z - 0.3], [0, 0, -1], shade(fin, 0.75));
  } else if (kind === 2) {   // one box proud of another
    const c = tw * (0.5 + 0.08 * M(8)), k = Math.round(up * (0.6 + 0.16 * M(9))), H: SbRect = flip ? { ...T, a1: T.a0 + c, n0: T.n0 - 1.1 } : { ...T, a0: T.a1 - c, n0: T.n0 - 1.1 }, L: SbRect = flip ? { ...T, a0: T.a0 + c, n0: T.n0 + 0.6 } : { ...T, a1: T.a1 - c, n0: T.n0 + 0.6 }, h = 6 + 2 * M(10); L.n1 -= 1;
    ptTier(K, L, yb, k, fh, (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 1), pod, sbRound(F.L / 5, 1), cell); ptBar(F, 0, F.L, y0 + m * fh - 0.3, y0 + m * fh + 1, 0.2, fin, -0.3); }); const y = ptTier(K, H, yb, up, fh, skin(() => h)), B = ptFace(K, H, 3); for (const i of [0, 1, 2]) ptPlate(B, 0.02 + (B.L - 0.36) * i / 2, 0.34 + (B.L - 0.36) * i / 2, -0.12, 0.2, y, y + h, fin); heart(H, y, h * 0.5, 1.2); beam(H, y + h - 0.5); ptHouse(K, L, yb + k * fh, 2.6, pod);
  } else {   // drawn in to its lantern
    const k = Math.round(up * 0.62), y0 = ptTier(K, T, yb, k, fh, skin(() => 0.5)), F = ptFace(K, T, 0), H = (up - k) * fh, e = Math.min(3.4, tw * 0.17, td * 0.2), P = ptInset(T, e, e, e), yt = y0 + H; const z = s.mark(); sbBody(b, s, P, y0, yt, b.wall, [], 0); s.fineFrom(z);
    for (const q of [0, 1, 2, 3]) {   // (sloped glass between fins that lean with it)
      const G = q ? ptFace(K, T, q) : F, L = G.L, j = q === 3 ? 0 : count(L, q > 0), at = (u: number, v: number, o = 0): SbP3 => [L * u + (0.5 - u) * 2 * e * v, o - e * v, y0 + H * v], pt = (p: SbP3): [number, number, number] => { const [px, pz] = sbPt(G, p[0], p[1]); return [px, p[2], pz]; }, A = pt(at(0, 0)), B = pt(at(1, 0)), C = pt(at(1, 1)), D = pt(at(0, 1)), [ox, oz] = sbPt(G, L / 2, 0), [hx, hz] = sbPt(G, L / 2, 1), nx = -(B[2] - A[2]), nz = B[0] - A[0], ku = sbRound(L / bay, 1); if (nx * (hx - ox) + nz * (hz - oz) > 0) s.quad(A, B, C, D, 0xffffff, glass, ku, up - k); else s.quad(B, A, D, C, 0xffffff, glass, ku, up - k);
      for (let i = 0; i <= j && j; i++) { const u = i / j, m = s.mark(), a = at(u, 0, 0.4), c = at(u, 1, 0.4); sbSlope(G, [a[0] - 0.16, a[1], a[2]], [a[0] + 0.16, a[1], a[2]], [c[0] + 0.16, c[1], c[2]], [c[0] - 0.16, c[1], c[2]], [0, 1, 0], fin); if (q && i && i < j) s.fineFrom(m); const m2 = s.mark(); for (const g of [-1, 1]) sbSlope(G, [a[0] + g * 0.16, a[1], a[2]], [c[0] + g * 0.16, c[1], c[2]], [c[0] + g * 0.16, c[1] - 0.4, c[2]], [a[0] + g * 0.16, a[1] - 0.4, a[2]], [g, 0, 0], shade(fin, 0.9)); s.fineFrom(m2); }
    }
    sbRoof(b, s, P, yt, 0, b.wall); const [pw, pd] = ptSpan(P), h = 6.5, Q = ptMid(P, pw - 0.6, pd - 0.6); for (const q of [0, 1, 2, 3]) { const G = ptFace(K, Q, q), j = q % 3 ? 2 : count(G.L, false); for (let i = q % 3 ? 1 : 0; i <= (q % 3 ? j - 1 : j); i++) { const t = 0.16 + (G.L - 0.32) * i / j; ptPlate(G, t - 0.16, t + 0.16, -0.4, 0, yt, yt + h, fin); } } heart(Q, yt, h * 0.7, 1.1); beam(Q, yt + h); sbMast(b, s, Q, yt + h * 0.7, h * 0.3 + 7, fin);
  }
};

const PT_OLD = [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 2 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 1 }];
const PT_DECO = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 4, 1, 1.2], w: 1 }, { e: [ENTRY.flush, 5], w: 1 }];
const PT_NEW = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 1 }];
export const DECOTOWER_TYPES: Record<string, BuildingType> = {
  clayoffice: { draw: ptClayOffice, years: [1899, 1923], width: [9, 26], depth: [13, 21], floors: [4, 11], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: [...PT_OLD, { e: [ENTRY.stoop, 5, 2, 0.35], w: 1, y: [1899, 1914] }], done: ["awning"] },
  blackgold: { draw: ptBlackGold, years: [1925, 1934], width: [14, 34], depth: [13, 21], floors: [12, 30], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: PT_DECO, done: ["awning"] },
  wingtower: { draw: ptWingTower, years: [1924, 1939], width: [16, 42], depth: [13, 21], floors: [12, 30], mats: ["stone"], shop: "may", corner: "may", mid: true, entries: PT_DECO, done: ["awning"] },
  raycrown: { draw: ptRayCrown, years: [1927, 1936], width: [14, 34], depth: [13, 21], floors: [12, 28], mats: ["stone", "brick", "metal"], shop: "may", corner: "may", mid: true, entries: PT_DECO, done: ["awning"] },
  moderneblock: { draw: ptModerneBlock, years: [1933, 1952], width: [12, 40], depth: [13, 21], floors: [5, 12], mats: ["stone", "concrete", "tile"], shop: "may", corner: "may", mid: true, entries: [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 3 }], done: ["awning"] },
  skyhotel: { draw: ptSkyHotel, years: [1924, 1941], width: [16, 42], depth: [13, 21], floors: [8, 18], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: PT_DECO, done: ["awning"] },
  clubhouse: { draw: ptClubHouse, years: [1922, 1938], width: [10, 22], depth: [13, 20], floors: [4, 8], mats: ["stone", "brick"], shop: "may", corner: "may", mid: true, entries: [...PT_OLD, { e: [ENTRY.stoop, 5, 2, 0.35], w: 2 }], done: [] },
  finslab: { draw: ptFinSlab, years: [1954, 1979], width: [18, 42], depth: [13, 21], floors: [8, 24], mats: ["concrete", "metal", "glass"], shop: "may", corner: "may", mid: true, entries: PT_NEW, done: [] },
  crowntower: { draw: ptCrownTower, years: [1981, 2003], width: [16, 42], depth: [13, 21], floors: [9, 26], mats: ["stone", "glass"], shop: "may", corner: "may", mid: true, entries: PT_NEW, done: ["awning"] },
  lanterntower: { draw: ptLanternTower, years: [2002, 2023], width: [14, 42], depth: [13, 21], floors: [10, 30], mats: ["glass", "metal"], shop: "may", corner: "may", mid: true, entries: PT_NEW, done: ["awning"] },
};
