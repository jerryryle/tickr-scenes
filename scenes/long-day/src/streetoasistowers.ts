// Building types: Palm Vista's hotels, offices and halls (docs/long-day-histories.md). What tells one from the next is its roof, which is
// a thin plate that folds, vaults, dips or floats, and how it keeps the sun off its glass.
//
// They are put together with the kits of streetblocks.ts and streetoasis.ts. This file adds a ground floor behind an arcade (oatArcade), a block
// of storeys with a skin on each side (oatTier), a bent roof with the wall under it (oatRoof), storeys of balconies (oatDecks), and palms for
// decks (oatPalm).
//
// What stays past Batch.fineFrom's distance is the walls with their tiled windows, the balconies' edges, the big screens and the roofs.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { ENTRY, entryOf } from "./streetdoors.ts";
import { oacArc, oacBreeze, oacFolds, oacPlant, oacStone } from "./streetoasis.ts";
import {
  SB_G, SB_GLASS, SB_LOW, SB_OVER, sbArch, sbBar, sbBase, sbBlock, sbFace, sbFlat, sbFronts, sbGround, sbHip, sbLot, sbModel, sbPic,
  sbPt, sbQ, sbRoof, sbRound, sbShopGlass, sbSkin, sbSkirt, sbSlope, sbStorey, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const OAT_MAX = 58;   // m: no top storey passes it
const OAT_WHITE = 0xfcf8ee, OAT_SAND = 0xd9a878, OAT_EARTH = 0xc48a5c, OAT_PANE = 0x6d9bb0, OAT_DARK = 0x34465a;
// The colours a roof's edge shines in after dark, and the cream of a lamplit ceiling.
const OAT_LIT = [0xf2583c, 0x10a3a6, 0xf8c42c, 0xff7f9f, 0x4fb4ea], OAT_CREAM = 0xffe2b0;
const oatPale = (kind: number, v: number) => sbVar(kind, v) + FACADE_PALE_GLASS;

interface OatKit {
  b: Building;     // the building, its roof colour paled for flat roofs
  s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  white: number;   // its roofs, slabs and trim
  hue: number;     // its accent
  soft: number;    // a pastel between the two
  stone: number;   // its desert stone
  tile: number;    // its clay tiles
  lit: number;     // what the edge of its roof shines in after dark (0: it has no light)
  lamp: boolean;   // whether its arcade, its porch and its open rooms are lamplit after dark
  flip: boolean;   // whether a lopsided design is turned round
}
const oatLight = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
// (`lit` and `lamp`: the shares of a type's designs that have each light. R stands 1.5 cm inside the lot at a neighbour's side, clear of their wall.)
function oatStart(b: Building, s: Batch, rnd: Rand, lit: number, lamp = lit): OatKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), R = { ...L, a0: L.a0 + (b.flank[0] === "street" ? 0 : 0.015), a1: L.a1 - (b.flank[1] === "street" ? 0 : 0.015) }, white = lerpColor(oatLight(b.trim) > 190 ? b.trim : OAT_WHITE, OAT_WHITE, 0.5), hue = lerpColor(b.accent, b.wall, 0.15);
  return { b: { ...b, roof: lerpColor(b.roof, OAT_WHITE, 0.7) }, tile: b.roof, s, M, Mi, R, w: R.a1 - R.a0, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), white, hue, soft: lerpColor(hue, white, 0.5), stone: lerpColor(b.wall, OAT_SAND, 0.65), lit: M(95) >= lit ? 0 : M(96) < 0.35 && oatLight(b.accent) > 100 ? b.accent : OAT_LIT[Mi(97, 5)], lamp: M(95) < lamp, flip: b.flank[0] === "street" ? true : b.flank[1] === "street" ? false : M(98) < 0.5 };
}

// The tags a face carries for the dark (facade.ts, aux.z): it shines in its own colour, or as a warm lamp. A wall takes one as its tile, and these take
// it as they are: a triangle, a sloped quad, and a level quad seen from below.
const OAT_SHINE = -6, OAT_LAMP = -2, oatTag = (on: unknown, tag: number) => (on ? tag : -1);
function oatTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag: number) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), S = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], S[0], r[2], S[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const oatSlope = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag: number) => { oatTri(F, p, q, r, h, c, tag); oatTri(F, p, r, v, h, c, tag); };
// An underside's colour: nearly white, since little of the day's light reaches one.
const oatUnder = (c: number) => lerpColor(c, 0xffffff, 0.65);
const oatDown = (F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number, tag: number) => oatSlope(F, [t0, o0, y], [t1, o0, y], [t1, o1, y], [t0, o1, y], [0, 0, -1], c, tag);

// ---- faces and boxes ------------------------------------------------------------------------------------
// Whether P stands against a neighbour's side of the lot at end k.
const oatFlush = (b: Building, P: SbRect, k: number) => b.flank[k] !== "street" && (k ? b.a1 - P.a1 : P.a0 - b.a0) < 1.1;
// A face of a box, whose bars turn each corner that is clear of a neighbour.
function oatFace({ b, s }: OatKit, P: SbRect, q: number): SbFace { const F = sbFace(b, s, P, q); if (q % 3 === 0) { F.c0 = !oatFlush(b, P, 0); F.c1 = !oatFlush(b, P, 1); } return F; }
const oatSpan = (P: SbRect) => [P.a1 - P.a0, P.n1 - P.n0] as const;
const oatInset = (P: SbRect, f: number, x: number, bk = 0.5): SbRect => ({ a0: P.a0 + x, a1: P.a1 - x, n0: P.n0 + f, n1: P.n1 - bk });
// The stretch u0 to u1 (0 to 1) of P's width, counted from its other end when `flip` is set.
const oatPart = (P: SbRect, u0: number, u1: number, flip = false): SbRect => { const w = P.a1 - P.a0, [p, q] = flip ? [1 - u1, 1 - u0] : [u0, u1]; return { ...P, a0: P.a0 + w * p, a1: P.a0 + w * q }; };
// Where a roof `over` wider than P starts and ends along P's front: it keeps inside the lot at a neighbour's side.
function oatEnds({ b }: OatKit, P: SbRect, over: number): [number, number] {
  const room = (k: 0 | 1) => (k ? b.a1 - P.a1 : P.a0 - b.a0) + (b.flank[k] === "street" ? SB_OVER : -0.03); return [-Math.min(over, room(0)), P.a1 - P.a0 + Math.min(over, room(1))];
}
// sbBar, of which only the front stays afar (or nothing, `near`).
function oatBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu", near = false) {
  if (back < 0) { if (t0 < 0.02 && !F.c0) t0 = 0.035; if (t1 > F.L - 0.02 && !F.c1) t1 = F.L - 0.035; }   // (A parapet's ends stand clear of the party wall's.)
  const m0 = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const m = near ? m0 : F.s.mark(), rest = parts.replace("f", "");
  if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); if (back < 0) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.85)); F.s.fineFrom(m);
}
// A slab standing free, over t0..t1 and o0..o1, whose edge shines in `lit`. Its underside stays afar, since it is what a street sees of a high roof.
function oatPlate(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, under = shade(c, 0.94), lit = 0) {
  const tag = oatTag(lit, OAT_SHINE); sbQ(F, t0, t1, o1, y0, y1, lit || c, tag); for (const [t, e] of [[t0, -1], [t1, 1]]) sbWall(F, t, o0, t, o1, e, 0, y0, y1, lit || shade(c, 0.95), tag); sbFlat(F, t0, t1, o0, o1, y0, oatUnder(under), -1);
  const m = F.s.mark(); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.9)); sbFlat(F, t0, t1, o0, o1, y1, c); F.s.fineFrom(m);
}
type OatSkin = (F: SbFace, y0: number, n: number, fh: number) => void;
// `n` storeys over P from y0, with `skin` on each side that shows and a plain wall on a lot line. It returns its top.
function oatTier(K: OatKit, P: SbRect, y0: number, n: number, fh: number, skin: OatSkin, o: { back?: boolean; roof?: boolean; bare?: number } = {}): number {
  const { b, s } = K, y1 = y0 + n * fh, bare = o.bare ?? b.wall; if (n < 1 || P.a1 - P.a0 < 0.5 || P.n1 - P.n0 < 0.5) return y0;
  for (const q of [0, 1, 2, 3]) {
    const F = oatFace(K, P, q);
    if (q === 3) { if (o.back !== false) sbTiled(F, 0, F.L, 0, y0, fh, n, FACADE.PUNCHED, bare, sbRound(F.L / 3.6, 1), K.cell + 7); }
    else if (q && oatFlush(b, P, q - 1)) { sbSkin(F, y0, y1, shade(bare, 0.96), "stucco"); if (n > 3 && F.L > 8) { const t = F.L * (0.2 + 0.35 * K.M(60 + q)), c = lerpColor(K.soft, bare, 0.45); sbQ(F, t, t + F.L * 0.16, 0.006, y0, y1, c); sbQ(F, t + F.L * 0.2, t + F.L * 0.25, 0.006, y0, y1, c); } }   // (A tall one carries a painted stripe.)
    else skin(F, y0, n, fh);
  }
  if (o.roof !== false) sbRoof(b, s, P, y1, 0, b.wall); return y1;
}
// A parapet round the sides of P that show.
const oatParapet = (K: OatKit, P: SbRect, y: number, h: number, o: number, c: number) => { for (const q of [0, 1, 2, 3]) if (!(q % 3) || !oatFlush(K.b, P, q - 1)) { const F = oatFace(K, P, q); oatBar(F, 0, F.L, y, y + h, q === 3 ? 0.015 : o, c, -0.25, "fet", q === 3); } };
// The lifts' house on a roof. It stops under the roof whose underside is the line `under`.
const oatHouse = (K: OatKit, P: SbRect, y: number, h: number, c: number, under?: OatLine) => { const [w, d] = oatSpan(P); if (w < 6 || d < 7) return; const x = w * (0.26 + 0.12 * K.M(90)), u = (K.M(91) - 0.5) * x; if (under) h = Math.min(h, Math.min(...oatClip(under, x + u, w - x + u).map(([, v]) => v)) + 0.1 - y); sbBlock(K.b, K.s, P.a0 + x + u, P.a1 - x + u, P.n0 + d * 0.45, P.n1 - d * 0.16, y, y + h, c); };

// ---- roofs ------------------------------------------------------------------------------------------------
type OatLine = readonly (readonly [t: number, y: number])[];
const oatAt = (line: OatLine, t: number) => { let i = 1; while (i < line.length - 1 && line[i][0] < t) i++; const [a, p] = line[i - 1], [b, q] = line[i]; return b - a < 1e-6 ? q : p + (q - p) * Math.max(0, Math.min(1, (t - a) / (b - a))); };
const oatClip = (line: OatLine, t0: number, t1: number): [number, number][] => [[t0, oatAt(line, t0)], ...line.filter(([t]) => t > t0 + 0.02 && t < t1 - 0.02).map(([t, y]) => [t, y] as [number, number]), [t1, oatAt(line, t1)]];
// n vaults side by side from t0 to t1, `rise` tall over y.
const oatVaults = (t0: number, t1: number, y: number, rise: number, n: number, seg = 4): [number, number][] => Array.from({ length: n }, (_, i) => oacArc(t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n, y, rise, seg)).flat();
// A thin roof bent along the front: `line` is its underside, and it runs from `back` (a negative o) out to `out`. With `fill`, a wall in that colour stands
// under it from `base` up, `set` behind the face, over in0..in1 of the front. Its edge shines in `lit`, and with `lamp` its underside is a warm lamp.
interface OatRoof { out: number; th?: number; c: number; edge?: number; under?: number; fill?: number; base?: number; set?: number; in0?: number; in1?: number; lit?: number; lamp?: boolean }
function oatRoof(F: SbFace, line: OatLine, back: number, o: OatRoof) {
  const th = o.th ?? 0.28, edge = o.edge ?? o.c, rim = o.lit || edge, under = o.lamp ? OAT_CREAM : oatUnder(o.under ?? edge), set = -(o.set ?? 0), out = Math.min(o.out, F.high), late: (() => void)[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, p] = line[i - 1], [b, q] = line[i]; if (b - a < 0.01) continue; const h: SbP3 = [p - q, 0, b - a], z = o.fill === undefined ? back : set;
    sbSlope(F, [a, back, p + th], [b, back, q + th], [b, out, q + th], [a, out, p + th], h, o.c); oatSlope(F, [a, out, p], [b, out, q], [b, out, q + th], [a, out, p + th], [0, 1, 0], rim, oatTag(o.lit, OAT_SHINE)); const below = () => oatSlope(F, [a, z, p], [b, z, q], [b, out, q], [a, out, p], [-h[0], 0, -h[2]], under, oatTag(o.lamp, OAT_LAMP)); if (o.fill === undefined) below(); else late.push(below);
    late.push(() => sbSlope(F, [a, back, p], [b, back, q], [b, back, q + th], [a, back, p + th], [0, -1, 0], edge));
  }
  if (o.fill !== undefined) {
    const base = o.base ?? 0, W = oatClip(line, o.in0 ?? line[0][0], o.in1 ?? line[line.length - 1][0]), c = o.fill, bk = back + 0.3, top = (y: number) => Math.max(base, y);
    for (let i = 1; i < W.length; i++) { const [a, p] = W[i - 1], [b, q] = W[i]; if (b - a < 0.01 || Math.max(p, q) < base + 0.03) continue; sbSlope(F, [a, set, base], [b, set, base], [b, set, top(q)], [a, set, top(p)], [0, 1, 0], c); late.push(() => sbSlope(F, [a, bk, base], [b, bk, base], [b, bk, top(q)], [a, bk, top(p)], [0, -1, 0], shade(c, 0.92))); }
    for (const [k, [t, y]] of [[-1, W[0]], [1, W[W.length - 1]]] as const) if (y > base + 0.03) sbWall(F, t, bk, t, set, k, 0, base, y, shade(c, 0.95));
    // (The wall's foot, and the roof's underside where it goes further back and to the side than the wall.)
    late.push(() => { sbFlat(F, W[0][0], W[W.length - 1][0], bk, set, base, shade(c, 0.8), -1); for (let i = 1; i < W.length; i++) { const [a, p] = W[i - 1], [b, q] = W[i]; if (b - a > 0.01) oatSlope(F, [a, back, p], [b, back, q], [b, bk, q], [a, bk, p], [q - p, 0, a - b], under, oatTag(o.lamp, OAT_LAMP)); } for (const [t0, t1] of [[line[0][0], W[0][0]], [W[W.length - 1][0], line[line.length - 1][0]]]) if (t1 - t0 > 0.1) { const V = oatClip(line, t0, t1); for (let i = 1; i < V.length; i++) { const [a, p] = V[i - 1], [b, q] = V[i]; oatSlope(F, [a, back, p], [b, back, q], [b, set, q], [a, set, p], [q - p, 0, a - b], under, oatTag(o.lamp, OAT_LAMP)); } } });
  }
  const m = F.s.mark(); for (const f of late) f(); for (const [k, [t, y]] of [[-1, line[0]], [1, line[line.length - 1]]] as const) sbWall(F, t, back, t, out, k, 0, y, y + th, rim, oatTag(o.lit, OAT_SHINE)); F.s.fineFrom(m);
}
// A hipped roof of tiles over P whose eaves stand out over the street, `f` of it flat on top. It has no eaves at its end `stop`, where a tower stands.
function oatHip(K: OatKit, P: SbRect, y: number, h: number, f = 0, over = 0.7, stop = -1) {
  const { b, s, white, tile } = K, E = oatEnds(K, P, over), e0 = stop === 0 ? 0.01 : E[0], e1 = stop === 1 ? P.a1 - P.a0 - 0.01 : E[1], o = Math.min(over, sbFace(b, s, P, 0).high), Q = { a0: P.a0 + e0, a1: P.a0 + e1, n0: P.n0 - o, n1: P.n1 - 0.02 };
  for (const q of [0, 1, 2, 3]) { const m = s.mark(), G = sbFace(b, s, Q, q); sbQ(G, 0, G.L, 0, y, y + 0.2, white); if (q) s.fineFrom(m); } const G = sbFace(b, s, Q, 0); sbFlat(G, 0, G.L, -(Q.n1 - Q.n0), 0, y, shade(white, 0.92), -1); sbHip(b, s, Q, y + 0.2, h, tile, f); sbFlat(sbFace(b, s, P, 0), 0.004, P.a1 - P.a0 - 0.004, P.n0 - P.n1 + 0.004, -0.004, y - 0.02, white);   // (The walls' tops are closed under the eaves, which start a hair inside the back wall.)
}

// ---- rounds -------------------------------------------------------------------------------------------------
// A closed plan of corners [t, o] in F's frame, its walls of `n` storeys of a tile, and its flat top.
type OatPlan = readonly (readonly [t: number, o: number])[];
function oatRing(F: SbFace, P: OatPlan, y0: number, y1: number, c: number, tile = -1, bay = 3, n = 1, cell = 0) {
  const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length;
  P.forEach(([t0, o0], i) => { const [t1, o1] = P[(i + 1) % P.length], len = Math.hypot(t1 - t0, o1 - o0); let ht = o1 - o0, ho = t0 - t1; if (ht * ((t0 + t1) / 2 - mt) + ho * ((o0 + o1) / 2 - mo) < 0) { ht = -ht; ho = -ho; } if (len > 0.03) sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, tile, cell + i * 3, Math.max(1, Math.round(len / bay)), 0, n); });
}
const oatCap = (F: SbFace, P: OatPlan, y: number, c: number, up = 1) => { for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, up], c); };
const oatOct = (t: number, o: number, r: number, n = 8): OatPlan => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / n; return [t + Math.sin(a) * r, o + Math.cos(a) * r] as const; });
// A dome of flat faces on a ring `r` wide at y, `h` tall.
function oatDome(F: SbFace, t: number, o: number, r: number, y: number, h: number, c: number, n = 8) {
  const at = (i: number, k: number): SbP3 => { const a = (i + 0.5) * 2 * Math.PI / n, f = [1, 0.74, 0][k]; return [t + Math.sin(a) * r * f, o + Math.cos(a) * r * f, y + h * [0, 0.64, 1][k]]; };
  for (let i = 0; i < n; i++) { const a = (i + 1) * 2 * Math.PI / n, H: SbP3 = [Math.sin(a), Math.cos(a), 0.6], k = i % 2 ? shade(c, 0.93) : c; sbSlope(F, at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), H, k); sbTri(F, at(i, 1), at(i + 1, 1), at(i, 2), H, k); }
}
// A flat round roof standing out from under itself: its rim, underside and top.
function oatDisk(F: SbFace, t: number, o: number, r: number, y: number, h: number, c: number, n = 8, lit = 0) { const P = oatOct(t, o, r, n); oatRing(F, P, y, y + h, lit || c, oatTag(lit, OAT_SHINE)); oatCap(F, P, y, shade(c, 0.94), -1); const m = F.s.mark(); oatCap(F, P, y + h, c); F.s.fineFrom(m); }
// A round shaft.
const oatShaft = (F: SbFace, t: number, o: number, r: number, y0: number, y1: number, c: number, n = 8) => { const [x, z] = sbPt(F, t, o); F.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, n); };

// ---- planting -------------------------------------------------------------------------------------------------
// A palm standing at (a, n) of the building's side, its foot at y and h tall. About 20 triangles.
function oatPalm({ b, s, M }: OatKit, a: number, n: number, y: number, h: number, v: number) {
  const F = sbFace(b, s, sbLot(b), 0), t = a - b.a0, o = b.n0 - n, room = (k: 0 | 1) => (b.flank[k] === "street" ? 9 : (k ? b.a1 - a : t) - 0.05), r = Math.min(h * 0.4, room(0), room(1)), [x, z] = sbPt(F, t, o); s.tubeSeg(x, y + h * 0.43, z, h * 0.028 + 0.03, h * 0.86, 0xa8835c, 3);
  for (let i = 0; i < 7; i++) { const g = v * 2 + i * 0.9 + M(940 + i) * 0.3, ct = Math.cos(g), co = Math.sin(g), e = r * 0.24, c = [0x6fa04a, 0x558a42, 0x8ab456][i % 3], mid = (k: number): SbP3 => [t + ct * r * 0.55 - co * e * k, o + co * r * 0.55 + ct * e * k, y + h * 0.95]; for (const u of [1, -1]) { sbTri(F, [t, o, y + h * 0.86], mid(1), mid(-1), [0, 0, u], shade(c, u > 0 ? 1 : 0.7)); sbTri(F, mid(1), mid(-1), [t + ct * r, o + co * r, y + h * 0.72], [ct * 0.3, co * 0.3, u], shade(c, u > 0 ? 0.94 : 0.66)); } }
}
// The strip between the pavement and a front that stands back from it: a low bed of stone with agaves, a cactus and a boulder, clear of the way in.
function oatYard(K: OatKit) {
  const { b, s, M, w, stone } = K, F = sbFace(b, s, K.R, 0), E = entryOf(b), m = s.mark(), half = (E ? E.keep[1] - b.door : 1.3) + 0.5, D = b.door - b.a0; if (b.n0 < 1.3) return;
  if (E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.5) sbFlat(F, D - E.lane, D + E.lane, 0.01, b.n0 - 0.05, SB_G + 0.025, shade(lerpColor(b.wall, 0xc8c0b0, 0.7), 0.86));
  const sides = ([[0.5, D - half], [D + half, w - 0.5]] as const).filter(([p, q]) => q - p > 1.6); sides.forEach(([p, q], i) => {
    const l = Math.min(q - p, 5 + 4 * M(930 + i)), t0 = i ? q - l : p, back = b.n0 * 0.42, o1 = Math.min(b.n0 - 0.3, back + 0.35); if (i === 0 || w > 20) oacStone(F, t0, t0 + l, SB_G, SB_G + 0.5, o1, o1 - 0.35, stone);
    for (let j = 0; j < Math.min(3, Math.floor(l / 1.5)); j++) { const kind = [0, 2, 4, 0, 1, 3][(j + i * 2 + b.model) % 6]; oacPlant(b, s, b.a0 + t0 + l * (j + 0.5) / Math.min(3, Math.floor(l / 1.5)), b.n0 - o1 + 0.35 + Math.min(0.5, (o1 - 0.1) / 2), SB_G, [1.1, 0.8, 2.3, 1.1, 1][kind], kind, b.model + j + i * 5); }
  }); s.fineFrom(m);
}

// ---- balconies ---------------------------------------------------------------------------------------------------
// `n` storeys of rooms over P behind balconies `g` deep: a wall set back, and at each storey a slab, a rail and the partitions between k rooms.
interface OatDecks { g: number; k: number; tile: number; wall: number; slab: number; rail: (i: number, f: number) => number; part?: (i: number) => number; side: OatSkin; ends?: number; posts?: number; roof?: boolean; open?: boolean }
function oatDecks(K: OatKit, P: SbRect, y0: number, n: number, fh: number, o: OatDecks): number {
  const { s } = K, y1 = oatTier(K, { ...P, n0: P.n0 + o.g }, y0, n, fh, (F, y, m, h) => { if (F.which) o.side(F, y, m, h); else sbTiled(F, 0, F.L, 0, y, h, m, o.tile, o.wall, o.k, K.cell); }, { roof: o.roof }), F = oatFace(K, P, 0), L = F.L, e = o.open ? 0.02 : 0.26, ec = o.ends ?? o.slab, p = L / o.k;
  if (!o.open) for (const [t, z, h] of [[0.005, e, 1], [L - 0.005, L - e, -1]]) { sbQ(F, Math.min(t, z), Math.max(t, z), 0, y0, y1, ec); sbWall(F, t, -o.g, t, 0, -h, 0, y0, y1, ec); const m = s.mark(); sbWall(F, z, -o.g, z, 0, h, 0, y0, y1, shade(ec, 0.9)); sbFlat(F, Math.min(t, z), Math.max(t, z), -o.g, 0, y1, ec); s.fineFrom(m); }
  for (let f = 0; f <= n; f++) {
    const y = y0 + f * fh; sbQ(F, e, L - e, 0.02, y - 0.2, y + 0.12, o.slab); const m = s.mark(); if (f) sbFlat(F, e, L - e, -o.g, 0.02, y - 0.2, shade(o.slab, 0.92), -1); sbFlat(F, e, L - e, -o.g - (f === n ? 0.3 : 0), 0.02, y + 0.12, shade(o.slab, 0.85)); if (o.open) for (const [t, h] of [[e, -1], [L - e, 1]]) sbWall(F, t, -o.g, t, 0.02, h, 0, y - 0.2, y + 0.12, shade(o.slab, 0.95)); s.fineFrom(m); if (f === n) break;
    for (let i = 0; i < o.k;) { const c = o.rail(i, f); let j = i + 1; while (j < o.k && o.rail(j, f) === c) j++; if (c >= 0) { const a = Math.max(e, p * i), z = Math.min(L - e, p * j); sbQ(F, a, z, -0.02, y + 0.12, y + 1.05, c); if (o.open) { const m = s.mark(); sbWall(F, a, -0.035, z, -0.035, 0, -1, y + 0.12, y + 1.05, shade(c, 0.86)); s.fineFrom(m); } } i = j; }
  }
  if (o.part) for (let i = 1; i < o.k; i++) { const c = o.part(i), t = p * i; if (c < 0) continue; sbQ(F, t - 0.09, t + 0.09, -0.04, y0 + 0.12, y1 - 0.2, c); const m = s.mark(); for (const h of [-1, 1]) sbWall(F, t + h * 0.09, -o.g, t + h * 0.09, -0.04, h, 0, y0 + 0.12, y1 - 0.2, shade(c, h > 0 ? 1 : 0.9)); s.fineFrom(m); }
  if (o.posts) for (let i = 0; i <= o.k; i++) { const t = Math.max(0.1, Math.min(L - 0.1, p * i)); oatBar(F, t - 0.07, t + 0.07, y0, y1, 0.08, o.posts, 0, "fe"); }
  return y1;
}
// A balcony's edge through points [t, o, lift], `h` tall, with its underside back to the wall.
function oatEdge(F: SbFace, P: readonly (readonly [number, number, number])[], y: number, h: number, c: (i: number) => number, under: number | null, fine: (i: number) => boolean = () => false, lit = 0) {
  for (let i = 0; i + 1 < P.length; i++) { const [t0, o0, l0] = P[i], [t1, o1, l1] = P[i + 1]; if (Math.hypot(t1 - t0, o1 - o0) < 0.02) continue; const z = F.s.mark(); oatSlope(F, [t0, o0, y + l0], [t1, o1, y + l1], [t1, o1, y + l1 + h], [t0, o0, y + l0 + h], [o0 - o1, t1 - t0, 0], lit || c(i), oatTag(lit, OAT_SHINE)); if (fine(i)) F.s.fineFrom(z); if (under !== null && t1 - t0 > 0.05) { const m = F.s.mark(); sbSlope(F, [t0, o0, y + l0], [t1, o1, y + l1], [t1, 0.01, y + l1], [t0, 0.01, y + l0], [0, 0, -1], under); sbSlope(F, [t0, o0, y + l0 + 0.02], [t1, o1, y + l1 + 0.02], [t1, 0.01, y + l1 + 0.02], [t0, 0.01, y + l0 + 0.02], [0, 0, 1], shade(under, 0.92)); sbSlope(F, [t0, o0 - 0.02, y + l0], [t1, o1 - 0.02, y + l1], [t1, o1 - 0.02, y + l1 + h], [t0, o0 - 0.02, y + l0 + h], [o1 - o0, t0 - t1, 0], shade(c(i), 0.86)); F.s.fineFrom(m); } }
}

// ---- ground floors ---------------------------------------------------------------------------------------------------
interface OatGround { gh: number; head: number; c: number; pitch: number; pw: number; arch?: boolean; post?: "round" | "flare" | "stone"; inner?: number; line?: number; tall?: number }
// The ground floor of a whole lot. With a deep recessed entrance the wall stands back behind an arcade on each street, and otherwise in the front's plane.
// It returns its top. `tall` is the tile of a hall's glass, where it is as tall as the building.
function oatGround(K: OatKit, A: OatGround): number {
  const { b, s, R, fr } = K, E = entryOf(b), y1 = SB_G + A.gh, F0 = sbFace(b, s, R, 0); oatYard(K); A = { ...A, pitch: A.pitch * Math.max(1, K.w / 25) };   // (Wide lots have wider bays.)
  const deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.5; if (deep) oatArcade(K, A);
  else {
    const rec = 0.4; sbGround(b, s, R, SB_G, y1, A.c, fr, rec + 0.06);
    for (const q of fr) {
      const F = oatFace(K, R, q), D = b.door - F.a, l = q ? [[rec + 0.1, F.L - 0.4]] : [[0.4, (E ? E.keep[0] - F.a : D - 1.4) - 0.4], [(E ? E.keep[1] - F.a : D + 1.4) + 0.4, F.L - 0.4]];
      for (const [t0, t1] of l) if (t1 - t0 > 0.5) sbQ(F, t0, t1, -rec - 0.03, SB_G + 0.4, SB_G + A.head, OAT_DARK);
      const m = s.mark(); sbBase(b, F, { y1, head: A.head, pitch: A.pitch, pier: Math.max(0.45, A.pw), rec, c: A.c, arch: A.arch, entry: "plain", mat: "stucco", fill: (i) => (b.shop && i % 3 !== 1 && A.head < 5 ? "shop" : "lobby") }); s.fineFrom(m); if (!q && A.tall !== undefined && E && E.top + 1.6 < SB_G + A.head) { const z = s.mark(); sbPic(F, D - E.lane - 0.15, D + E.lane + 0.15, 0.015, E.top + 0.6, SB_G + A.head - 0.05, SB_GLASS, 0xffffff, 3); s.fineFrom(z); }
      sbQ(F, 0.02, F.L - 0.02, 0.012, SB_G + A.head + 0.02, y1, A.c);
      // (sbBase draws half a pier at each end of the front but starts its opening a whole pier in: this is the other half.)
      const d0 = E ? E.keep[0] - F.a - 0.1 : D - 1.25, d1 = E ? E.keep[1] - F.a + 0.1 : D + 1.25;
      for (const [l, e] of q ? [[F.L, 1], [F.L, -1]] : [[d0 < 1.5 ? 0 : d0, 1], [F.L - d1 < 1.5 ? 0 : F.L - d1, -1]]) { if (!l) continue; const pw = Math.min(Math.max(0.45, A.pw), l / sbRound(l / A.pitch, 1, A.arch ? 6 : 8) * 0.4), t = e > 0 ? pw / 2 : F.L - pw; sbQ(F, t, t + pw / 2, 0, SB_G, SB_G + A.head, A.c); }
    }
  }
  if (A.line) for (const q of fr) oatBar(oatFace(K, R, q), 0, q ? K.d : K.w, y1 - 0.18, y1 + 0.14, 0.24, A.line, 0, "ftu");
  { const m = s.mark(); if (A.line) for (const q of fr) { const G = sbFace(b, s, R, q); sbWall(G, 0, -0.004, G.L, -0.004, 0, -1, y1, y1 + 0.14, shade(A.line, 0.85)); } s.fineFrom(m); }
  sbFlat(F0, 0.004, K.w - 0.004, 0.004 - K.d, -0.004, y1 - 0.01, b.roof); for (const k of [1, 2]) if (!fr.includes(k)) sbQ(sbFace(b, s, R, k), deep ? E.n - b.n0 : 0, deep ? K.d : 0.46, 0, SB_G, y1, A.c); return y1;
}
// The back of an sbArch, at `o`.
function oatArchBack(F: SbFace, t0: number, t1: number, ys: number, rise: number, yt: number, o: number, c: number, n: number) {
  const at = (j: number): SbP3 => [(t0 + t1) / 2 - Math.cos(Math.PI * j / n) * (t1 - t0) / 2, o, ys + Math.sin(Math.PI * j / n) * rise]; for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); sbSlope(F, p, q, [q[0], o, yt], [p[0], o, yt], [0, -1, 0], shade(c, 0.86)); }
}
function oatArcade(K: OatKit, A: OatGround) {
  const { b, s, R, fr, stone, white } = K, E = entryOf(b)!, g = E.n - b.n0, D = b.door, y1 = SB_G + A.gh, yh = SB_G + A.head, inner = A.inner ?? shade(A.c, 0.86), floor = shade(lerpColor(A.c, 0xc8c0b0, 0.6), 0.86);
  // (A side street's front has the arcade too, unless the door stands too near that corner.)
  const open = [1, 2].map((k) => fr.includes(k) && (k === 1 ? E.keep[0] - R.a0 : R.a1 - E.keep[1]) > g + 0.15), Q: SbRect = { ...R, n0: R.n0 + g, a0: R.a0 + (open[0] ? g : 0), a1: R.a1 - (open[1] ? g : 0) }, F0 = oatFace(K, R, 0), w = F0.L, pd = 0.45;
  for (const q of [0, 1, 2, 3]) {   // the wall behind, with its windows and door
    const F = sbFace(b, s, Q, q); if (q % 3 && !fr.includes(q)) continue; sbQ(F, 0, F.L, 0, SB_G, y1, inner); if (q === 3) continue;
    const segs = q ? [[0.3, F.L - 0.4]] : [[0.3, E.keep[0] - 0.1 - F.a], [E.keep[1] + 0.1 - F.a, F.L - 0.3]];
    segs.forEach(([t0, t1], j) => { if (t1 - t0 < 0.9) return; const k = sbRound((t1 - t0) / 3.6, 1, 6), p = (t1 - t0) / k; if (A.tall !== undefined) { const f = Math.max(1, Math.round((yh - SB_G) / 3.4)); sbTiled(F, t0, t1, 0.014, SB_G + 0.2, (yh - SB_G - 0.4) / f, f, A.tall, white, k, K.cell + j * 5); return; }
      sbQ(F, t0, t1, 0.012, SB_G + 0.45, yh - 0.45, OAT_DARK); const m = s.mark(); for (let i = 0; i < k; i++) sbPic(F, t0 + p * i + (i ? 0.12 : 0), t0 + p * (i + 1) - (i < k - 1 ? 0.12 : 0), 0.026, SB_G + 0.2, yh - 0.35, b.shop && (i + j) % 3 !== 2 ? sbShopGlass(b.shop + i + j) : SB_GLASS, 0xffffff, i + j * 5); s.fineFrom(m); });
  }
  const m0 = s.mark(); lookDoor(s, { side: b.side, a: D, n: E.n, half: E.half, h: E.h, look: E.look, frame: white, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK);
  sbFlat(F0, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, floor); for (const k of [0, 1]) if (open[k]) sbFlat(F0, k ? w - g : 0, k ? w : g, -K.d, -g, SB_G + 0.014, floor); s.fineFrom(m0);
  const ceiling = K.lamp ? OAT_CREAM : oatUnder(A.c); oatDown(F0, 0, w, -g, 0, yh, ceiling, oatTag(K.lamp, OAT_LAMP));
  for (const k of [0, 1]) if (open[k]) { const t0 = k ? w - g : 0; oatDown(F0, t0, t0 + g, -K.d, -g, yh, ceiling, oatTag(K.lamp, OAT_LAMP)); for (const e of [1, -1]) sbWall(F0, t0 + (k ? 0 : 0.45), -K.d + (e > 0 ? 0.1 : 0), t0 + g - (k ? 0.45 : 0), -K.d + (e > 0 ? 0.1 : 0), 0, e, SB_G, yh, shade(A.c, 0.8)); const m = s.mark(); sbWall(F0, t0, -K.d, t0 + g, -K.d, 0, -1, yh, y1, A.c); s.fineFrom(m); }
  // The ends, and the wall over the openings.
  const lo = D - E.lane - 0.13 - R.a0, hi = R.a1 - D - E.lane - 0.13;
  for (const k of [0, 1]) if (!open[k]) { const cw = Math.min(0.4, k ? hi : lo); if (cw > 0.03) sbBlock(b, s, k ? R.a1 - cw : R.a0, k ? R.a1 : R.a0 + cw, R.n0, R.n0 + g, SB_G, yh, A.post === "stone" ? stone : A.c); sbWall(F0, k ? w : 0, -g, k ? w : 0, 0, k ? 1 : -1, 0, yh, y1, A.c); }
  const post = (F: SbFace, t0: number, t1: number, r0: number, r1: number) => {   // (r0 and r1: how far its head may spread to each side)
    const m = (t0 + t1) / 2, pw = t1 - t0; if (A.post === "round") { oatShaft(F, m, -pw / 2 - 0.02, pw / 2, SB_G, yh, A.c, 6); return; }
    if (A.post === "flare") {   // a slim foot that opens out under the roof
      const yf = Math.max(E.top + 0.6, SB_G + A.head * 0.6), P = [[0.55, SB_G], [0.5, yf], [0.5, yh - (yh - yf) * 0.42], [1, yh]] as const, x = (i: number, e: number) => { const u = [0, 0, 0.3, 1][i], z = pw * P[i][0] / 2; return m + e * (z + (e < 0 ? r0 : r1) * u); };
      for (let i = 0; i < 3; i++) { sbSlope(F, [x(i, -1), 0, P[i][1]], [x(i, 1), 0, P[i][1]], [x(i + 1, 1), 0, P[i + 1][1]], [x(i + 1, -1), 0, P[i + 1][1]], [0, 1, 0], white); const z = s.mark(); for (const e of [-1, 1]) sbSlope(F, [x(i, e), 0, P[i][1]], [x(i, e), -pd, P[i][1]], [x(i + 1, e), -pd, P[i + 1][1]], [x(i + 1, e), 0, P[i + 1][1]], [e, 0, -0.3], shade(white, 0.86)); sbSlope(F, [x(i, -1), -pd, P[i][1]], [x(i, 1), -pd, P[i][1]], [x(i + 1, 1), -pd, P[i + 1][1]], [x(i + 1, -1), -pd, P[i + 1][1]], [0, -1, 0], shade(white, 0.8)); s.fineFrom(z); } return;
    }
    const c = A.post === "stone" ? stone : A.c; if (A.post === "stone") { oacStone(F, t0, t1, SB_G, yh, 0, -pd, c); const z = s.mark(); sbWall(F, t0, -pd, t1, -pd, 0, -1, SB_G, yh, shade(c, 0.9)); s.fineFrom(z); return; }
    sbQ(F, t0, t1, 0, SB_G, yh, c); const m2 = s.mark(); sbWall(F, t0, -pd, t0, 0, -1, 0, SB_G, yh, shade(c, 0.92)); sbWall(F, t1, -pd, t1, 0, 1, 0, SB_G, yh, shade(c, 0.92)); sbWall(F, t0, -pd, t1, -pd, 0, -1, SB_G, yh, shade(c, 0.86)); s.fineFrom(m2);
  };
  for (const q of [0, ...(open[0] ? [1] : []), ...(open[1] ? [2] : [])]) {
    const F = oatFace(K, R, q), L = F.L, bays: [number, number][] = [], posts: [number, number][] = []; sbQ(F, 0, L, 0, yh, y1, A.c);
    const run = (t0: number, t1: number, first: boolean, last: boolean) => {   // openings from t0 to t1, with a post at an end that has none
      const len = t1 - t0; if (len < 0.25) return; const pw = Math.min(A.pw, len * 0.4), a = t0 + (first ? pw : 0), z = t1 - (last ? pw : 0); if (first) posts.push([t0, t0 + pw]); if (last) posts.push([z, t1]); if (z - a < 0.3) return; const k = sbRound((z - a + pw) / A.pitch, 1, 7), p = (z - a + pw) / k;
      for (let i = 0; i < k; i++) { const u = a + p * i; if (i) posts.push([u - pw, u]); bays.push([u, u + p - pw]); }
    };
    if (q) run(A.pw, L, false, true);
    else {
      const e0 = open[0] ? 0 : Math.min(0.4, lo), e1 = open[1] ? L : L - Math.min(0.4, hi), hb = Math.max(E.keep[1] - D, (A.pitch - A.pw) / 2); let d0 = D - R.a0 - hb, d1 = D - R.a0 + hb;
      if (d0 - e0 < A.pw + 1.1) d0 = open[0] || d0 - e0 > A.pw + 0.3 ? D - R.a0 - (E.keep[1] - D) : e0; if (e1 - d1 < A.pw + 1.1) d1 = open[1] || e1 - d1 > A.pw + 0.3 ? D - R.a0 + (E.keep[1] - D) : e1;
      bays.push([d0, d1]); if (d0 > e0) run(e0, d0, open[0], true); if (d1 < e1) run(d1, e1, true, open[1]);
    }
    for (const [t0, t1] of posts) { const gap = (e: number) => { const z = bays.find((v) => Math.abs((e < 0 ? v[1] - t0 : v[0] - t1)) < 0.05); return z ? Math.min(1.5, (z[1] - z[0]) * 0.42) : 0; }; post(F, t0, t1, gap(-1), gap(1)); }
    if (A.arch) for (const [t0, t1] of bays) { const far = s.mark(), r = Math.min((t1 - t0) / 2, yh - E.top - 0.22, 1.7); if (r < 0.2) continue; sbArch(F, t0, t1, yh - r, r, yh, 0, A.c, 5); if (q && Math.abs(t0 - A.pw) < 0.01) sbWall(F, t0, -pd, t0, 0, -1, 0, yh - r, yh, shade(A.c, 0.92)); if (bays.length > 5) { oatArchBack(F, t0, t1, yh - r, r, yh, -0.02, A.c, 5); s.fineFrom(far); continue; } const m = s.mark(); for (let i = 0; i < 5; i++) { const at = (j: number, o: number): SbP3 => { const f = Math.PI * j / 5; return [(t0 + t1) / 2 - Math.cos(f) * (t1 - t0) / 2, o, yh - r + Math.sin(f) * r]; }; sbSlope(F, at(i, 0), at(i + 1, 0), at(i + 1, -pd), at(i, -pd), [Math.cos(Math.PI * (i + 0.5) / 5), 0, -1], shade(A.c, 0.8)); } oatArchBack(F, t0, t1, yh - r, r, yh, -pd, A.c, 5); s.fineFrom(m); }
  }
}
// The roof over a hotel's door, on two posts where the front stands far enough back: folds, a vault, a butterfly, or a slab.
function oatPorch(K: OatKit, kind: number, c: number) {
  const { b, s, w, white } = K, F = oatFace(K, K.R, 0), L = Math.min(5, w * 0.3), t = Math.max(L + 0.1, Math.min(w - L - 0.1, b.door - F.a)), y = SB_LOW + 0.2, out = Math.min(F.high - 0.04, 4.2), line: [number, number][] = kind === 0 ? oacFolds(t - L, t + L, y, 0.9, 3) : kind === 1 ? oacArc(t - L * 0.85, t + L * 0.85, y, 1.05, 5) : kind === 2 ? [[t - L, y + 0.95], [t, y], [t + L, y + 0.95]] : [[t - L * 0.8, y], [t + L * 0.8, y]];
  oatRoof(F, line, 0.03, { out, th: kind === 3 ? 0.5 : 0.2, c, under: white, lit: K.lit, lamp: K.lamp }); const E = entryOf(b), half = (E ? E.lane : 1) + 0.5; if (b.n0 > 1.6 && L * 0.72 > half) { const m = s.mark(); for (const e of [-1, 1]) oatShaft(F, t + e * L * 0.72, Math.min(out - 0.4, b.n0 - 0.25), 0.09, SB_G, oatAt(line, t + e * L * 0.72), white, 4); s.fineFrom(m); }
}

// ---- 1922 to 1941: the winter hotels ---------------------------------------------------------------------------------------
// White walls under clay tiles at several heights, over an arcade. Its model picks a bell tower at one end, gabled wings either side of a loggia, a loggia
// under one long roof with a domed belvedere, three houses that step down along the street, or a wall of bells over the middle.
export const oatWinterHotel: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0, 0.8), { M, Mi, R, w, d, white, hue, flip, cell } = K, kind = Mi(1, 5), wall = lerpColor(b.wall, white, 0.35), n = b.floors - 1, fh = 3.3 + 0.25 * M(2), y1 = oatGround(K, { gh: 4.5, head: 3.7, c: M(3) < 0.5 ? wall : white, pitch: [3.2, 3.8, 4.4][Mi(4, 3)], pw: 0.6, arch: true }), top = y1 + n * fh;
  const plain = [sbVar(FACADE.RESIDENTIAL, Mi(5, 4)), sbVar(FACADE.PUNCHED, 1), sbVar(FACADE.VICT_SASH, 2)][Mi(6, 3)], arched = sbVar(FACADE.VICT_GRAND, 2), bay = [3, 3.5, 4][Mi(7, 3)];
  const skin = (tile = plain, c = wall): OatSkin => (F, y0, m, h) => sbTiled(F, 0, F.L, 0, y0, h, m, tile, c, sbRound(F.L / bay, 1), cell + F.which * 7);
  // Balconies of iron and timber before some windows.
  const balconies = (P: SbRect, y: number, m: number) => { const F = oatFace(K, P, 0), k = sbRound(F.L / bay, 1), p = F.L / k, z = s.mark(); for (let i = 0, left = 4; i < k && left; i++) if (M(200 + i) < 0.45) { const f = Math.floor(M(220 + i) * m); oatBar(F, p * i + p * 0.14, p * (i + 1) - p * 0.14, y + fh * f + 0.12, y + fh * f + 0.95, 0.75, lerpColor(hue, 0x6a4630, 0.5), 0, "feu"); left--; } s.fineFrom(z); };
  const loggia = (P: SbRect, y: number, g: number, c: number) => {   // one storey of arches with a room behind
    const Q = { ...P, n0: P.n0 + g }, yt = oatTier(K, Q, y, 1, fh, skin(arched, shade(wall, 0.8)), { roof: false, bare: wall }), F = oatFace(K, P, 0), k = sbRound(F.L / 2.7, 2, 9), p = F.L / k; sbFlat(F, 0, F.L, -g, 0, y + 0.03, shade(c, 0.85)); oatDown(F, 0, F.L, -g, 0, yt - 0.02, K.lamp ? OAT_CREAM : shade(c, 0.92), oatTag(K.lamp, OAT_LAMP)); sbQ(F, 0, F.L, 0, y, y + 0.8, c); sbQ(F, 0, F.L, 0, yt - 0.35, yt, c);
    for (let i = 0; i <= k; i++) { const a = Math.max(0, p * i - 0.18), z = Math.min(F.L, p * i + 0.18); sbQ(F, a, z, 0, y + 0.8, yt - 0.35, c); } for (const [t, e] of [[0, -1], [F.L, 1]]) sbWall(F, t, -g, t, 0, e, 0, y, yt, c), sbWall(F, t - e * 0.02, -g, t - e * 0.02, -0.004, -e, 0, y, yt, shade(c, 0.9)); for (let i = 0; i < k; i++) sbArch(F, p * i + (i ? 0.18 : 0), p * (i + 1) - (i < k - 1 ? 0.18 : 0), yt - 1.35, 1, yt - 0.35, 0, c, k > 6 ? 2 : 4); return yt;
  };
  const belfry = (P: SbRect, y: number, h: number, dome: boolean) => {   // an open room of arches under a small roof
    for (const q of [0, 1, 2, 3]) { const G = sbFace(b, s, P, q), e = q % 3 ? -0.012 : 0, L = G.L; sbQ(G, 0.01, L - 0.01, e, y, y + 0.8, white); for (const t of [0, L - 0.55]) sbQ(G, t, t + 0.55, e, y + 0.8, y + h, white); sbArch(G, 0.55, L - 0.55, y + h - 1.4, 1.1, y + h, e, white, 4); { const m = s.mark(), i = e - 0.02, c = shade(white, 0.9); sbWall(G, 0.03, i, L - 0.03, i, 0, -1, y, y + 0.8, c); for (const t of [0.03, L - 0.55]) sbWall(G, t, i, t + 0.52, i, 0, -1, y + 0.8, y + h, c); oatArchBack(G, 0.55, L - 0.55, y + h - 1.4, 1.1, y + h, i, white, 4); s.fineFrom(m); } sbWall(G, 0.3, -0.4, L - 0.3, -0.4, 0, -1, y + h - 1.5, y + h - 0.05, shade(white, 0.92), oatTag(K.lamp, OAT_LAMP)); sbQ(G, 0.42, L - 0.42, -0.385, y + h - 1.5, y + h - 0.05, shade(white, 0.92), oatTag(K.lamp, OAT_LAMP)); }
    const F = sbFace(b, s, P, 0), [pw, pd] = oatSpan(P); sbFlat(F, 0, pw, -pd, 0, y + 0.03, shade(white, 0.8)); oatDown(F, 0.05, pw - 0.05, 0.05 - pd, -0.05, y + h - 0.04, OAT_CREAM, oatTag(K.lamp, OAT_LAMP)); if (dome) { sbFlat(F, 0, pw, -pd, 0, y + h, white); oatDome(F, pw / 2, -pd / 2, Math.min(pw, pd) * 0.46, y + h, pw * 0.5, b.roof); oatShaft(F, pw / 2, -pd / 2, 0.06, y + h + pw * 0.5, y + h + pw * 0.5 + 1.2, hue, 4); } else oatHip(K, P, y + h, pw * 0.36, 0, 0.45);
  };
  const gable = (P: SbRect, y: number, over = 0.55) => { const F = oatFace(K, P, 0), [pw, pd] = oatSpan(P), [e0, e1] = oatEnds(K, P, 0.45), h = pw * 0.24; oatRoof(F, [[e0, y - (e0 < -0.1 ? 0.2 : 0)], [pw / 2, y + h], [e1, y - (e1 > pw + 0.1 ? 0.2 : 0)]], -pd + 0.03, { out: over, th: 0.24, c: b.roof, edge: shade(b.roof, 0.86), under: 0xc89c70, fill: wall, base: y, in0: 0.01, in1: pw - 0.01 }); sbQ(F, pw / 2 - 0.35, pw / 2 + 0.35, 0.015, y + h * 0.2, y + h * 0.2 + 0.7, OAT_DARK, oatTag(K.lamp, OAT_LAMP)); };
  if (kind === 0) {
    const tw = Math.max(4, Math.min(6.2, w * 0.3)), T = { ...oatPart(R, 0, tw / w, !flip), n1: R.n0 + Math.min(d, tw) }, W = { ...oatPart(R, tw / w, 1, !flip), n0: R.n0 + 0.8 }, up = M(8) < 0.5 ? 1 : 2; oatTier(K, W, y1, n, fh, skin(), { bare: wall }); oatHip(K, W, top, Math.min(3.4, 1.4 + d * 0.1), 0.45, 0.7, flip ? 0 : 1); balconies(W, y1, n);
    if (T.n1 < R.n1 - 1) { const Q = { ...T, n0: T.n1, n1: R.n1 }; oatTier(K, Q, y1, n, fh, skin(), { bare: wall }); } const yt = oatTier(K, T, y1, n + up - 1, fh, (F, y0, m, h) => { sbSkin(F, y0, y0 + m * h, wall, "stucco"); sbStrip(F, F.L / 2 - 0.9, F.L / 2 + 0.9, 0.015, y0, h, m, arched, 34, 94, wall, 3); }, { bare: wall }); belfry(T, yt, 3.6, M(9) < 0.4);
  } else if (kind === 1) {
    const two = w > 17, ew = Math.max(4.6, Math.min(9, w * (two ? 0.27 : 0.42))), wings = two ? [oatPart(R, 0, ew / w), oatPart(R, 1 - ew / w, 1)] : [oatPart(R, 0, ew / w, flip)], C = { a0: two || !flip ? R.a0 + ew : R.a0, a1: two || flip ? R.a1 - ew : R.a1, n0: R.n0 + 1.1, n1: R.n1 }, yl = n > 1 ? oatTier(K, C, y1, n - 1, fh, skin(), { bare: wall, roof: false }) : y1; loggia(C, yl, 1.5, white);
    { const F = oatFace(K, C, 0), [cw] = oatSpan(C); sbSlope(F, [0, 0.6, top - 0.05], [cw, 0.6, top - 0.05], [cw, -6, top + 2.2], [0, -6, top + 2.2], [0, 0.4, 1], b.roof); sbFlat(F, 0, cw, -1.5, 0.6, top - 0.06, shade(white, 0.92), -1); sbSlope(F, [0, -C.n1 + C.n0, top], [cw, -C.n1 + C.n0, top], [cw, -6, top + 2.2], [0, -6, top + 2.2], [0, -0.4, 1], shade(b.roof, 0.92)); if (!two) for (const [t, e] of [[0, -1], [cw, 1]]) sbSlope(F, [t, 0, top], [t, -C.n1 + C.n0, top], [t, -6, top + 2.2], [t, -6, top + 2.2], [e, 0, 0], wall); }
    wings.forEach((P, i) => { const up = two && i === (flip ? 0 : 1) && M(8) < 0.6 ? 1 : 0, yt = oatTier(K, P, y1, n + up, fh, skin(M(9) < 0.5 ? arched : plain), { bare: wall }); gable(P, yt); if (i === 0) balconies(P, y1, n); });
  } else if (kind === 2) {
    const yl = n > 1 ? oatTier(K, R, y1, n - 1, fh, skin(), { bare: wall, roof: false }) : y1; loggia(R, yl, 1.6, white); const rh = Math.min(3.6, 1.3 + w * 0.08), r = Math.min(2.8, w * 0.12, d * 0.2), t = M(8) < 0.6 ? w / 2 : flip ? w * 0.28 : w * 0.72, F = oatFace(K, R, 0), o = -d * 0.4; oatHip(K, R, top, rh, 0.5); if (n > 1) balconies(R, y1, n - 1);
    oatRing(F, oatOct(t, o, r), top + rh * 0.6, top + rh + 2.8, white, arched, 2.4, 1, cell); if (K.lamp) { const P = oatOct(t, o, r + 0.03); for (const i of [5, 6, 7, 0, 1]) { const [p, q] = [P[i], P[(i + 1) % 8]], at = (u: number) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] as const, [t0, o0] = at(0.26), [t1, o1] = at(0.74); sbWall(F, t0, o0, t1, o1, (t0 + t1) / 2 - t, (o0 + o1) / 2 - o, top + rh + 0.5, top + rh + 2.3, OAT_PANE, OAT_LAMP); } } oatRing(F, oatOct(t, o, r * 1.14), top + rh + 2.8, top + rh + 3.1, white); oatCap(F, oatOct(t, o, r * 1.14), top + rh + 2.8, shade(white, 0.92), -1); oatCap(F, oatOct(t, o, r * 1.14), top + rh + 3.09, white); oatDome(F, t, o, r * 1.1, top + rh + 3.1, r * 0.95, M(9) < 0.5 ? b.roof : hue); oatShaft(F, t, o, 0.06, top + rh + 3 + r, top + rh + 4.4 + r, white, 4);
  } else if (kind === 3) {
    const us = w > 22 ? [0, 0.38, 0.7, 1] : [0, 0.54, 1], k = us.length - 1; for (let i = 0; i < k; i++) { const P = oatPart(R, us[i], us[i + 1], flip), f = Math.max(1, n + (n < 3 ? 1 : 0) - i); P.n0 += [0, 1, 0.3][i]; const yt = oatTier(K, P, y1, f, fh, skin(i === 0 && M(8) < 0.5 ? arched : plain, i === 1 ? lerpColor(b.wall, hue, 0.12) : wall), { bare: wall }); if (i % 2 === (M(9) < 0.5 ? 0 : 1)) gable(P, yt); else oatHip(K, P, yt, Math.min(2.6, (P.a1 - P.a0) * 0.22), 0.3); if (i === 0) balconies(P, y1, f); }
  } else {
    oatTier(K, R, y1, n, fh, skin(), { bare: wall }); balconies(R, y1, n); const F = oatFace(K, R, 0), cw = Math.min(9, w * 0.46), c = w / 2, h = cw * 0.62, t0 = c - cw / 2, t1 = c + cw / 2, y = top; for (const q of K.fr) { const G = oatFace(K, R, q); for (const [p, z] of q ? [[0, G.L]] : [[0, t0], [t1, w]]) sbSkirt(G, p, z, y, 1.2, 0.75, b.roof, 1.4); }
    const P: [number, number][] = [[0, 0.22], [0.12, 0.26], [0.2, 0.62], [0.36, 0.7], [0.42, 0.95], [0.5, 1.04], [0.58, 0.95], [0.64, 0.7], [0.8, 0.62], [0.88, 0.26], [1, 0.22]].map(([u, v]) => [t0 + cw * u, y + v * h]);
    for (const [o, e] of [[0.3, 1], [-0.4, -1]]) for (let i = 0; i + 1 < P.length; i++) sbSlope(F, [P[i][0], o, y - 0.3], [P[i + 1][0], o, y - 0.3], [P[i + 1][0], o, P[i + 1][1]], [P[i][0], o, P[i][1]], [0, e, 0], white); for (let i = 0; i + 1 < P.length; i++) sbSlope(F, [P[i][0], 0.42, P[i][1]], [P[i + 1][0], 0.42, P[i + 1][1]], [P[i + 1][0], -0.5, P[i + 1][1] + 0.02], [P[i][0], -0.5, P[i][1] + 0.02], [P[i][1] - P[i + 1][1], 0, P[i + 1][0] - P[i][0]], b.roof);
    { const m = s.mark(); for (const [t, e] of [[t0, -1], [t1, 1]]) sbWall(F, t, -0.4, t, 0.3, e, 0, y - 0.3, P[0][1], white); sbFlat(F, t0, t1, 0, 0.3, y - 0.3, shade(white, 0.85), -1); s.fineFrom(m); }
    for (const [u, v] of [[0.3, 0.12], [0.5, 0.12], [0.7, 0.12], [0.5, 0.52]]) { const z = cw * 0.06, yy = y + v * h; const tag = oatTag(K.lamp, OAT_LAMP); sbQ(F, t0 + cw * u - z, t0 + cw * u + z, 0.32, yy, yy + h * 0.2, OAT_DARK, tag); oatTri(F, [t0 + cw * u - z, 0.32, yy + h * 0.2], [t0 + cw * u + z, 0.32, yy + h * 0.2], [t0 + cw * u, 0.32, yy + h * 0.29], [0, 1, 0], OAT_DARK, tag); }
  }
};

// ---- 1946 to 1966: the lodges ---------------------------------------------------------------------------------------------------
// Rooms behind long balconies, with a wall of desert stone at one end and often a pierced stair tower. Its model picks the roof: a butterfly, folds, a
// swoop up past the stone, a row of vaults, a plate raised on a strip of glass, or one wide gable with glass under it.
export const oatSunLodge: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0.6), { M, Mi, R, w, d, white, hue, soft, stone, flip, cell } = K, kind = Mi(1, 6), n = b.floors - 1, fh = 3.05, y1 = oatGround(K, { gh: 4.1, head: 3.35, c: M(2) < 0.5 ? white : b.wall, pitch: [3.8, 4.8][Mi(3, 2)], pw: 0.3, post: M(4) < 0.5 ? "round" : undefined }), top = y1 + n * fh, sw = Math.max(1.6, Math.min(4, w * 0.15)), stair = w > 15 && M(5) < 0.6 ? 3 : 0, wood = 0xb8794c;
  const S = oatPart(R, 0, sw / w, flip), B = oatPart(R, sw / w, 1 - stair / w, flip), F = oatFace(K, B, 0), bw = F.L, k = sbRound(bw / [3.6, 4.4][Mi(6, 2)], 2, 9), rail = Mi(7, 4), cols = [white, soft, hue, wood], g = 1.5;
  const side: OatSkin = (G, y0, m, h) => { sbTiled(G, 0, G.L, 0, y0, h, m, sbVar(FACADE.PUNCHED, 2), b.wall, sbRound(G.L / 4, 1), cell); };
  oatDecks(K, B, y1, n, fh, { g, k, tile: sbVar(FACADE.OFFICE, [0, 3][Mi(8, 2)]), wall: lerpColor(b.wall, white, 0.2), slab: white, rail: (i, f) => (M(9) < 0.35 && (i + f) % 3 === 0 ? hue : cols[rail]), part: (i) => (M(10) < 0.5 ? (i % 2 ? hue : soft) : white), side, open: true });
  // The stone wall, taller than the roof except where the roof runs over it.
  const over = kind === 4 || kind === 5, sh = over ? top - 0.02 : top + (kind === 2 ? 2.6 : 1.5); { const G = oatFace(K, S, 0), sd = Math.min(d, 9); oacStone({ ...G, L: sw }, 0.004, sw - 0.004, y1, sh, 0.1, -sd, stone); const z = s.mark(); sbWall(G, 0, -sd, sw, -sd, 0, -1, y1, sh, stone); s.fineFrom(z); if (sd < d - 1) oatTier(K, { ...S, n0: S.n0 + sd }, y1, n, fh, side); if (kind !== 2 && M(11) < 0.5) for (let i = 0; i < 2; i++) sbQ(G, sw * (0.28 + 0.3 * i), sw * (0.28 + 0.3 * i) + 0.22, 0.12, y1 + 0.8, sh - 0.9, OAT_DARK); }
  if (stair) { const Q = oatPart(R, 1 - stair / w, 1, flip), th = over ? n * fh - 0.03 : n * fh + 1.2, G = oatFace(K, Q, 0); for (const q of [1, 2]) { const H = oatFace(K, Q, q); sbQ(H, 0, H.L, 0, y1, y1 + th, white); } sbQ(oatFace(K, Q, 3), 0, stair, 0, y1, y1 + th, white); sbFlat(G, 0, stair, -d, 0, y1 + th, white); sbQ(G, 0, stair, 0, y1, y1 + th, white); oacBreeze(G, 0.35, stair - 0.35, y1 + 0.3, y1 + th - 0.4, 0.02, white, shade(hue, 0.7), Mi(12, 3), 0.78); }
  const [e0, e1] = oatEnds(K, over ? R : B, 0.7), T = over ? oatFace(K, R, 0) : F, L = over ? w : bw, base = { out: 0.8, c: white, edge: white, under: lerpColor(wood, white, 0.35), fill: OAT_PANE, base: top, set: g, in0: 0.004, in1: L - 0.004, lit: K.lit }, back = -d + 0.02;
  if (kind === 0) { const v = flip ? 0.38 : 0.62; oatRoof(T, [[e0, top + 2], [L * v, top + 0.35], [e1, top + 2.2]], back, base); }
  else if (kind === 1) oatRoof(T, oacFolds(0.03, L - 0.03, top + 0.25, 1.5, sbRound(L / 4.2, 2, 8)), back, base);
  else if (kind === 2) { const P: [number, number][] = [0, 0.25, 0.5, 0.75, 1].map((u) => [e0 + (e1 - e0) * u, top + 0.3 + 2.6 * (flip ? u : 1 - u) ** 2.2]); oatRoof(T, P, back, { ...base, under: soft }); }
  else if (kind === 3) oatRoof(T, oatVaults(0.03, L - 0.03, top + 0.2, 1.15, sbRound(L / 4.4, 2, 7)), back, { ...base, c: M(13) < 0.5 ? white : soft });
  else if (kind === 4) { oatPlate(T, e0, e1, back, 0.8, top + 1.15, top + 1.45, white, lerpColor(wood, white, 0.4), K.lit); sbQ(T, 0.4, L - 0.4, -g - 0.02, top, top + 1.15, OAT_PANE); const m = s.mark(), j = sbRound(L / 4, 2, 9); for (const q of [1, 2, 3]) { const H = oatFace(K, oatInset(R, g, 0.4, 0.4), q); sbQ(H, 0, H.L, 0, top, top + 1.15, q === 3 ? white : OAT_PANE); } for (let i = 0; i <= j; i++) oatShaft(T, 0.2 + (L - 0.4) * i / j, -0.15, 0.06, top, top + 1.15, white, 4); s.fineFrom(m); }
  else { const h = Math.min(4.4, w * 0.17); oatRoof(T, [[e0, top + 0.1], [L * (flip ? 0.42 : 0.58), top + h], [e1, top + 0.1]], back, { ...base, th: 0.34, c: lerpColor(b.roof, white, 0.45) }); const m = s.mark(); for (const u of [0.2, 0.4, 0.6, 0.8]) sbQ(T, L * u - 0.08, L * u + 0.08, -g + 0.03, top, oatAt([[e0, top], [L * (flip ? 0.42 : 0.58), top + h], [e1, top]], L * u), white); s.fineFrom(m); }
};

// ---- 1950 to 1974: offices --------------------------------------------------------------------------------------------------------
// A box of glass behind a screen, under a top that floats. Its model picks coloured fins, an egg crate, turned louvres, a chequer of panels, or a sheet
// of pierced blocks, and, by a number of its own, one of four tops.
export const oatFinOffice: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0.6), { M, Mi, R, w, white, hue, soft, stone, flip, cell } = K, kind = Mi(1, 5), topKind = Mi(2, 4), n = b.floors - 1, fh = 3.4, y1 = oatGround(K, { gh: 4.7, head: 3.8, c: M(3) < 0.6 ? white : b.wall, pitch: [3.6, 4.8, 6][Mi(4, 3)], pw: 0.4, post: (["round", undefined, "stone"] as const)[Mi(5, 3)] }), top = y1 + n * fh, wall = lerpColor(b.wall, white, 0.2);
  // Some keep a plain end with the stairs in it, of stone or of colour.
  const ew = w > 14 && M(6) < 0.55 ? Math.min(4.5, w * 0.2) : 0, T = { ...oatPart(R, ew / w, 1, flip), n0: R.n0 + 0.8 }, F = oatFace(K, T, 0), tw = F.L, td = T.n1 - T.n0; if (ew) { const P = oatPart(R, 0, ew / w, flip), c = M(7) < 0.5 ? stone : hue, yt = oatTier(K, { ...P, n0: R.n0 + 0.2 }, y1, n, fh + (topKind === 1 ? 1.6 : 2.1) / n, (G, y0, m, h) => sbSkin(G, y0, y0 + m * h, c, c === stone ? "stone" : "stucco"), { bare: c }); if (M(8) < 0.6) { const G = oatFace(K, { ...P, n0: R.n0 + 0.2 }, 0), m = s.mark(); oacBreeze(G, ew * 0.3, ew * 0.7, y1 + 0.6, yt - 1, 0.02, white, OAT_DARK, Mi(9, 3), ew * 0.4); s.fineFrom(m); } }
  const pal = [hue, white, soft, lerpColor(b.wall, hue, 0.3)], end = (G: SbFace, y0: number, m: number) => { sbSkin(G, y0, y0 + m * fh, wall, "stucco"); sbStrip(G, G.L * 0.4, G.L * 0.6, 0.02, y0, fh, m, FACADE.OFFICE, 6, 122, wall, 3); };
  const front = (f: OatSkin): OatSkin => (G, y0, m, h) => (G.which && !K.fr.includes(G.which) ? end(G, y0, m) : f(G, y0, m, h));
  const slabs = (G: SbFace, y0: number, m: number, o: number, c: number) => { for (let f = 0; f <= m; f++) oatBar(G, 0, G.L, y0 + f * fh - 0.15, y0 + f * fh + 0.15, o, c, 0, "ftu"); const z = s.mark(); sbWall(G, 0, -0.004, G.L, -0.004, 0, -1, y0 + m * fh, y0 + m * fh + 0.15, shade(c, 0.86)); s.fineFrom(z); };
  oatTier(K, T, y1, n, fh, front((G, y0, m) => {
    const L = G.L, yt = y0 + m * fh;
    if (kind === 0) { const k = sbRound(L / 1.35, 4, G.which ? 10 : 24), st = 1 + Mi(10, 3); sbTiled(G, 0, L, 0, y0, fh, m, FACADE.CURTAIN, white, sbRound(L / 3.4, 1), cell); for (let i = 0; i <= k; i++) { const t = 0.14 + (L - 0.28) * i / k, c = pal[Math.floor(i / st) % 4]; oatBar(G, t - 0.1, t + 0.1, y0 + 0.2, yt - 0.1, 0.75, c, 0, "fe"); } oatBar(G, 0, L, y0, y0 + 0.22, 0.8, white, 0, "ftu"); }
    else if (kind === 1) { const k = sbRound(L / [2.4, 3.2][Mi(10, 2)], 2, 14); sbTiled(G, 0, L, 0, y0, fh, m, FACADE.OFFICE, soft, k, cell); slabs(G, y0, m, 0.74, white); for (let i = 0; i <= k; i++) { const t = 0.15 + (L - 0.3) * i / k; oatBar(G, t - 0.12, t + 0.12, y0, yt, 0.8, white, 0, "fe"); } }
    else if (kind === 2) { const k = sbRound(L / 1.9, 3, 16), p = L / k; sbTiled(G, 0, L, 0, y0, fh, m, FACADE.CURTAIN, white, sbRound(L / 3.4, 1), cell); for (let i = 0; i < k; i++) { const e = flip ? 1 : 0, a = p * (i + 0.12), z = p * (i + 0.8), c = (i % 4 === 1 ? hue : i % 4 === 3 ? soft : white); sbWall(G, a, e ? 0.75 : 0.08, z, e ? 0.08 : 0.75, e ? 1 : -1, 1.2, y0 + 0.25, yt - 0.15, c); sbWall(G, a, e ? 0.72 : 0.05, z, e ? 0.05 : 0.72, e ? -1 : 1, -1.2, y0 + 0.25, yt - 0.15, shade(c, 0.75)); } oatBar(G, 0, L, y0, y0 + 0.24, 0.8, white, 0, "ftu"); }
    else if (kind === 3) { const k = sbRound(L / 2.6, 2, 13), p = L / k; sbTiled(G, 0, L, 0, y0, fh, m, sbVar(FACADE.OFFICE, 3), wall, k, cell); slabs(G, y0, m, 0.35, white); for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) { const v = Mi(10, 2) ? (i + 2 * f) % 4 : (i * f + i) % 3; if (v > 1) continue; const c = v ? soft : hue; sbQ(G, p * (i + (v ? 0.04 : 0.5)), p * (i + (v ? 0.5 : 0.96)), 0.2, y0 + fh * f + 0.16, y0 + fh * (f + 1) - 0.16, c); } }
    else { const e = 0.6; sbQ(G, 0, L, 0, y0, yt, OAT_DARK); const area = (L - 2 * e) * (yt - y0 - 1), c = M(10) < 0.5 ? white : lerpColor(soft, white, 0.3); oacBreeze(G, e, L - e, y0 + 0.5, yt - 0.3, 0.45, c, OAT_DARK, Mi(11, 3), Math.max(1.1, Math.sqrt(area / (G.which ? 26 : 64)))); for (const t of [0.02, L - 0.3]) oatBar(G, t, t + 0.28, y0, yt, 0.6, white, 0, "fe"); oatBar(G, 0, L, y0, y0 + 0.3, 0.62, white, 0, "ftu"); }
  }), { bare: wall });
  // (The top stops at the plain end, which stands higher, but for the butterfly, whose wing passes over it. The room under the top ends inside its lowest folds.)
  const E = oatEnds(K, T, 0.8), stop = ew && topKind !== 1 ? (flip ? 1 : 0) : -1, e0 = stop === 0 ? 0.01 : E[0], e1 = stop === 1 ? tw - 0.01 : E[1], hood = Math.max(1.5, tw * 0.1), high = [1.5, 1.5, 1.4, 1.3][topKind]; sbBlock(b, s, T.a0 + hood, T.a1 - hood, T.n0 + 1.6, T.n1 - 1.5, top, top + high, shade(wall, 0.85));
  const line: OatLine = topKind === 0 ? [[e0, top + 1.35], [e1, top + 1.35]] : topKind === 1 ? [[e0, top + 2.8], [tw * (flip ? 0.36 : 0.64), top + 1.3], [e1, top + 3]] : topKind === 2 ? oacFolds(e0, e1, top + 1.2, 1.3, sbRound(tw / 4.5, 2, 8)) : oatVaults(e0, e1, top + 1.1, 1.2, sbRound(tw / 5, 2, 7));
  if (topKind === 0) oatPlate(F, e0, e1, -td + 0.3, 0.8, top + 1.35, top + 1.75, white, soft, K.lit); else oatRoof(F, line, -td + 0.3, { out: 0.8, c: white, under: topKind === 2 ? lerpColor(hue, white, 0.5) : soft, lit: K.lit });
  { const m = s.mark(), j = sbRound(tw / 5, 2, 7); for (let i = 0; i <= j; i++) { const t = 0.3 + (tw - 0.6) * i / j; oatShaft(F, t, 0.1, 0.07, top, oatAt(line, t) + 0.05, white, 4); } s.fineFrom(m); }
};

// ---- 1956 to 1972: resort slabs ------------------------------------------------------------------------------------------------------
// Tall rows of balconies in colours. Its model picks a chequer of coloured rails, stripes that climb between two pierced pylons, saw-tooth balconies,
// or two slabs of different heights either side of a coloured shaft.
export const oatSunSlab: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0.6), { M, Mi, R, w, white, hue, soft, stone, flip, cell } = K, kind = Mi(1, 4), porch = Mi(2, 4), y1 = oatGround(K, { gh: 5.2, head: 3.9, c: M(3) < 0.6 ? white : stone, pitch: [4.4, 5.6][Mi(4, 2)], pw: 0.5, post: M(5) < 0.4 ? "round" : M(5) < 0.7 ? "stone" : undefined }), n = b.floors - 1, fh = sbStorey(3.05, y1, n, OAT_MAX - 5), x = w > 20 ? 1.3 + w * 0.05 * M(6) : 0, T = oatInset(R, 0.5, x), [tw, td] = oatSpan(T), top = y1 + n * fh, F = oatFace(K, T, 0), room = sbVar(FACADE.OFFICE, [0, 3][Mi(7, 2)]), pal = [white, hue, soft, lerpColor(b.wall, hue, 0.25)], wall = lerpColor(b.wall, white, 0.25);
  // An end wall: pierced blocks down the middle, or rows of balconies on a street.
  const side: OatSkin = (G, y0, m, h) => { if (K.fr.includes(G.which)) { sbTiled(G, 0, G.L, 0, y0, h, m, room, wall, sbRound(G.L / 4, 1), cell); for (let f = 0; f < m; f++) oatBar(G, 0.6, G.L - 0.6, y0 + h * f - 0.18, y0 + h * f + 0.95, 0.75, f % 3 === 1 ? soft : white, 0, "fetu"); return; } sbSkin(G, y0, y0 + m * h, white, "stucco"); const z = s.mark(), p = Math.max(1.9, m * h / 10); oacBreeze(G, G.L * 0.36, G.L * 0.36 + 2 * p, y0 + 1, y0 + m * h - 1, 0.02, soft, OAT_DARK, Mi(8, 3), p); s.fineFrom(z); };
  const bar = (P: SbRect, y: number, shape: number, clear = -9) => {   // the lounge on the roof, and its roof, which keeps `clear` of P's ends
    const x = (P.a1 - P.a0) * 0.12, Q = oatInset(P, 1.6, x, 2.5), G = oatFace(K, Q, 0), L = G.L, D = Q.n1 - Q.n0, o = { out: 1.6, c: white, under: soft, lit: K.lit }, [e0, e1] = oatEnds(K, Q, Math.max(0.05, Math.min(1.2, x - clear))); if (L < 3) return; for (const q of [0, 1, 2, 3]) { const H = oatFace(K, Q, q); sbTiled(H, 0, H.L, 0, y, 2.7, 1, sbVar(FACADE.CURTAIN, 3), 0xffffff, sbRound(H.L / 3.4, 1), 2); }
    if (shape === 0) oatRoof(G, oacFolds(e0, e1, y + 2.7, 1.4, sbRound(L / 3.6, 2, 7)), -D - 0.6, { ...o, fill: OAT_PANE, base: y + 2.7, in0: 0, in1: L }); else if (shape === 1) oatRoof(G, oatVaults(e0, e1, y + 2.7, 1.4, sbRound(L / 4.4, 1, 6)), -D - 0.6, { ...o, fill: OAT_PANE, base: y + 2.7, in0: 0, in1: L }); else if (shape === 2) oatRoof(G, [[e0, y + 4.4], [L * (flip ? 0.36 : 0.64), y + 2.75], [e1, y + 4.6]], -D - 0.6, { ...o, fill: OAT_PANE, base: y + 2.7, in0: 0, in1: L }); else oatPlate(G, e0, e1, -D - 0.6, 1.6, y + 2.75, y + 3.1, white, soft, K.lit);
  };
  if (kind === 0) {
    const k = sbRound(tw / [3.4, 4][Mi(9, 2)], 3, Math.max(4, Math.min(9, Math.floor(56 / n)))), pat = Mi(10, 3), group = n > 8 ? 2 : 1; oatDecks(K, T, y1, n, fh, { g: 1.4, k, tile: room, wall, slab: white, rail: (i, f) => { const v = Math.floor(f / group); return pat === 0 ? ((i + v) % 2 ? hue : white) : pat === 1 ? ((i + v) % 3 === 0 ? hue : (i + v) % 3 === 1 ? soft : white) : ((i * 5 + v * 3) % 7 < 2 ? hue : white); }, part: () => white, side }); oatParapet(K, T, top, 0.7, 0.1, white); bar(T, top, porch);
  } else if (kind === 1) {
    const e = Math.max(2.4, Math.min(4, tw * 0.15)), C = { ...T, a0: T.a0 + e, a1: T.a1 - e, n0: T.n0 + 0.5 }, k = sbRound((tw - 2 * e) / 3.8, 2, 6); oatDecks(K, C, y1, n, fh, { g: 1.3, k, tile: room, wall, slab: white, rail: (i, f) => pal[(i + f * (flip ? 1 : 3)) % 4 === 0 ? 1 : (i + f * (flip ? 1 : 3)) % 4 === 1 ? 2 : 0], side, open: true });
    for (const u of [0, 1]) { const P = { ...T, a0: u ? T.a1 - e : T.a0, a1: u ? T.a1 : T.a0 + e }, up = u === (flip ? 0 : 1) ? 4.4 : 2.4, yt = oatTier(K, P, y1, 1, n * fh + up, (G, y0, _m, h) => sbSkin(G, y0, y0 + h, white, "stucco"), { bare: white }), G = oatFace(K, P, 0); oacBreeze(G, e * 0.16, e * 0.84, y1 + 0.8, yt - 0.8, 0.02, lerpColor(soft, white, 0.4), u ? shade(hue, 0.8) : OAT_DARK, Mi(11, 3), Math.max(e * 0.34, n * fh / 14)); } bar(C, top, porch, 0.1);
  } else if (kind === 2) {
    const k = sbRound(tw / 4.4, 2, Math.max(3, Math.floor(46 / n))), p = tw / k, C = { ...T, n0: T.n0 + 1.5 }, G = oatFace(K, C, 0); oatTier(K, C, y1, n, fh, (H, y0, m, h) => { if (H.which) side(H, y0, m, h); else sbTiled(H, 0, H.L, 0, y0, h, m, room, lerpColor(soft, wall, 0.5), k, cell); }); const o1 = Math.min(1.9, G.high), P = Array.from({ length: k }, (_, i) => { const a = Math.max(0.03, p * i), z = Math.min(tw - 0.03, p * (i + 1)); return flip ? [[a, 0.25, 0], [z, o1, 0]] as const : [[a, o1, 0], [z, 0.25, 0]] as const; }).flat();
    for (let f = 0; f <= n; f++) oatEdge(G, P, y1 + fh * f - 0.2, f === n ? 0.5 : 1.15, (i) => (i % 2 ? shade(white, 0.85) : f % 4 === 2 ? soft : white), shade(white, 0.92), (i) => i % 2 > 0); for (let i = 0; i < k; i++) { const t = flip ? Math.min(tw - 0.03, p * (i + 1)) : Math.max(0.03, p * i); for (const e of [-1, 1]) sbWall(G, t + e * 0.03, 0.02, t + e * 0.03, o1 - 0.08, e, 0, y1, top, hue); } bar(C, top, porch);
  } else {
    const c = Math.max(2.6, Math.min(4.4, tw * 0.14)) / tw, u = 0.52 + 0.08 * M(9), A = oatPart(T, 0, u - c / 2, flip), C = oatPart(T, u - c / 2, u + c / 2, flip), B = { ...oatPart(T, u + c / 2, 1, flip), n0: T.n0 + 1.6 }, nb = Math.max(2, Math.round(n * (0.55 + 0.15 * M(10))));
    for (const [P, m, i0] of [[A, n, 0], [B, nb, 1]] as const) { const yt = oatDecks(K, P, y1, m, fh, { g: 1.3, k: sbRound((P.a1 - P.a0) / 3.9, 1, 5), tile: room, wall, slab: white, rail: (_i, f) => ((f + i0) % 3 ? white : i0 ? hue : soft), part: () => white, side }); if (i0) { oatParapet(K, P, yt, 0.9, 0.06, white); oatPalm(K, (P.a0 + P.a1) / 2, P.n0 + 3, yt, 4.6, 2); } else bar(P, yt, porch, 0.6); }
    const yt = oatTier(K, { ...C, n0: T.n0 - 0.3 }, y1, 1, n * fh + 4, (G, y0, _m, h) => sbQ(G, 0, G.L, 0, y0, y0 + h, hue), { bare: hue }), G = oatFace(K, { ...C, n0: T.n0 - 0.3 }, 0); sbStrip(G, G.L * 0.36, G.L * 0.64, 0.02, y1 + 0.4, fh, n, FACADE.CURTAIN, 4, 124, white, cell); oatPlate(G, -0.5, G.L + 0.5, -(C.n1 - C.n0) - 0.28, 0.6, yt + 0.02, yt + 0.35, white);
  } oatPorch(K, porch, M(12) < 0.5 ? white : hue);
};

// ---- 1961 to 1976: round and waved hotels ----------------------------------------------------------------------------------------------
// White concrete in curves. Its model picks balconies that wave in and out, a front of arches on every floor, a round tower of petals beside a low vaulted
// wing, or bowed stacks of rooms under a crown of arches.
export const oatWaveHotel: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0.6), { M, Mi, R, w, d, white, hue, soft, flip, cell } = K, kind = Mi(1, 4), y1 = oatGround(K, { gh: 5.2, head: 4, c: white, pitch: [4.4, 5.4][Mi(2, 2)], pw: 0.5, arch: kind === 1 || kind === 3, post: kind === 0 ? "flare" : kind === 2 ? "round" : undefined }), n = b.floors - 1, fh = sbStorey(3.1, y1, n, OAT_MAX - 6), top = y1 + n * fh, x = w > 20 ? 1.3 + w * 0.05 * M(3) : 0, T = oatInset(R, 1.4, x), [tw, td] = oatSpan(T), F = oatFace(K, T, 0), wall = lerpColor(b.wall, hue, 0.2), room = sbVar(FACADE.OFFICE, [0, 3][Mi(4, 2)]), out = Math.min(2, F.high), under = shade(white, 0.92);
  const side: OatSkin = (G, y0, m, h) => { if (K.fr.includes(G.which)) { sbTiled(G, 0, G.L, 0, y0, h, m, room, wall, sbRound(G.L / 3.8, 1), cell); for (let f = 0; f < m; f++) oatBar(G, 0, G.L, y0 + h * f - 0.2, y0 + h * f + 0.85, 0.7, white, 0, "fu"); } else { sbSkin(G, y0, y0 + m * h, white, "stucco"); sbStrip(G, G.L * 0.4, G.L * 0.6, 0.02, y0, h, m, sbVar(FACADE.PUNCHED, 2), 14, 114, white, 3); } };
  const lounge = (t: number, o: number, r: number, y: number) => { oatRing(F, oatOct(t, o, r), y, y + 2.8, white, sbVar(FACADE.CURTAIN, 3), 2.6, 1, cell); oatDisk(F, t, o, r * 1.28, y + 2.8, 0.4, white, 8, K.lit); oatDome(F, t, o, r * 0.7, y + 3.2, r * 0.3, hue); };
  if (kind === 0) {
    oatTier(K, T, y1, n, fh, (G, y0, m, h) => { if (G.which) side(G, y0, m, h); else sbTiled(G, 0, G.L, 0, y0, h, m, room, wall, sbRound(tw / 3.8, 2), cell); }); const turns = Math.max(1, Math.round(tw / 14)), j = Math.min(turns * 6, Math.max(6, Math.floor(66 / n))), shift = Mi(5, 3) * 0.32;
    for (let f = 0; f <= n; f++) { const P = Array.from({ length: j + 1 }, (_, i) => [0.03 + (tw - 0.06) * i / j, out * (0.6 + 0.4 * Math.sin(i / j * Math.PI * 2 * turns + (flip ? Math.PI : 0) + f * shift)), 0] as const); oatEdge(F, P, y1 + fh * f - 0.2, f === n ? 0.6 : 1.1, () => (f % 4 === 3 ? soft : white), y1 + fh * f < 24 || f === n ? under : null, undefined, f === n ? K.lit : 0); } lounge(tw * (flip ? 0.35 : 0.65), -td * 0.45, Math.min(5, tw * 0.22, td * 0.3), top);
  } else if (kind === 1) {
    const k = sbRound(tw / [3.6, 4.8][Mi(5, 2)], 2, Math.max(3, Math.min(8, Math.floor(46 / n)))), p = tw / k, g = 1.3, P = { ...T, n0: R.n0 + 0.3 }, G = oatFace(K, P, 0); oatDecks(K, P, y1, n, fh, { g, k, tile: room, wall, slab: white, rail: (i, f) => (M(6) < 0.5 || n * k > 24 ? (f % 3 === 1 ? soft : white) : (i + f) % 2 ? soft : white), side, roof: true }); const c = white;
    for (let i = 0; i <= k; i++) { const t = p * i, a = Math.max(0.01, t - 0.2), z = Math.min(tw - 0.01, t + 0.2); sbQ(G, a, z, 0.035, y1, top, c); if (i && i < k) { const m = s.mark(); for (const e of [-1, 1]) sbWall(G, t + e * 0.2, -g, t + e * 0.2, 0.035, e, 0, y1, top, shade(c, 0.88)); s.fineFrom(m); } } const r = Math.min(1.15, p * 0.4);
    for (let f = 1; f <= n; f++) for (let i = 0; i < k; i++) { const a = p * i + 0.2, z = p * (i + 1) - 0.2, y = y1 + fh * f - 0.2; for (const [t, e] of [[a, 1], [z, -1]]) { sbTri(G, [t, 0.03, y], [t + e * r, 0.03, y], [t, 0.03, y - r], [0, 1, 0], c); if (n * k > 26) continue; const m = s.mark(); sbTri(G, [t, 0.031, y - r], [t + e * r * 0.36, 0.031, y - r * 0.36], [t + e * r * 0.02, 0.031, y - r * 1.45], [0, 1, 0], c); s.fineFrom(m); } }
    const [e0, e1] = oatEnds(K, P, 0.4); oatRoof(G, oatVaults(e0, e1, top + 0.4, p * 0.4, k, n > 8 ? 3 : 4), -5, { out: 0.35, c: white, under: hue, lit: K.lit, fill: soft, base: top, set: 1.2, in0: 0.03, in1: tw - 0.03 }); oatHouse(K, T, top, 3.4, shade(white, 0.92));
  } else if (kind === 2) {
    const r2 = Math.min(d / 2 - 0.4, w * 0.34, 9.4), r = r2 - 1.5, c = flip ? r2 + 0.1 : w - r2 - 0.1, G = oatFace(K, R, 0), o = -r2 - 0.05, wing = w - 2 * r2 - 0.8; if (wing > 3) { const W = flip ? { ...R, a0: R.a1 - wing, n0: R.n0 + 1 } : { ...R, a1: R.a0 + wing, n0: R.n0 + 1 }, m = Math.min(2, Math.max(1, n - 3)), H = oatFace(K, W, 0), yt = oatDecks(K, W, y1, m, fh, { g: 1.2, k: sbRound(wing / 3.8, 1, 6), tile: room, wall, slab: white, rail: () => soft, part: () => white, side }); const [e0, e1] = oatEnds(K, W, 0.5); oatRoof(H, oatVaults(e0, e1, yt + 0.25, 1.2, sbRound(wing / 4.6, 1, 4), 3), -(W.n1 - W.n0), { out: 0.7, c: white, under: soft, lit: K.lit, fill: OAT_PANE, base: yt, set: 1.2, in0: 0.03, in1: wing - 0.03 }); }
    const N = 7; oatRing(G, oatOct(c, o, r, N), y1, top, wall, room, 3.4, n, cell); for (let f = 0; f <= n; f++) { const P: [number, number, number][] = [], seen = f === n ? N : 4; for (let i = 0; i <= seen * 2; i++) { const a = (i / 2 - seen / 2 + (f % 2 && M(5) < 0.6 ? 0.25 : 0)) * 2 * Math.PI / N, q = i % 2 ? r2 : r + 0.35; P.push([c + Math.sin(a) * q, o + Math.cos(a) * q, 0]); } const y = y1 + fh * f - 0.2, glow = f === n ? K.lit : 0;
      for (let i = 0; i + 1 < P.length; i++) { const [t0, o0] = P[i], [t1, o1] = P[i + 1]; sbWall(G, t0, o0, t1, o1, (t0 + t1) / 2 - c, (o0 + o1) / 2 - o, y, y + 1.05, glow || (i % 2 ? white : lerpColor(white, soft, 0.3)), oatTag(glow, OAT_SHINE)); if (y < 22 || f === n) { const m = s.mark(); sbTri(G, [t0, o0, y], [t1, o1, y], [c, o, y], [0, 0, -1], under); s.fineFrom(m); } } }
    oatCap(G, oatOct(c, o, r, N), top + 0.02, white); const [px, pz] = [r * 0.62, 2.6]; oatRing(G, oatOct(c, o, px), top, top + pz, white, sbVar(FACADE.CURTAIN, 3), 2.6, 1, cell); oatDisk(G, c, o, r * 0.95, top + pz, 0.35, white, 8, K.lit); oatShaft(G, c, o, 0.1, top + pz, top + pz + 5, white, 4);
  } else {
    const k = sbRound(tw / 6.8, 2, Math.max(3, Math.min(4, Math.floor(30 / n)))), p = tw / k, C = { ...T, n0: T.n0 + 0.5 }, G = oatFace(K, C, 0), bow = Math.min(1.9, G.high), seg = 4; oatTier(K, C, y1, n, fh, (H, y0, m, h) => { if (H.which) side(H, y0, m, h); else sbQ(H, 0, H.L, 0, y0, y0 + m * h, hue); });
    for (let i = 0; i < k; i++) { const c = p * (i + 0.5), hw = p * 0.45, at = (j: number, e: number) => { const u = j / seg * 2 - 1; return [c + u * hw, 0.02 + (bow - 0.45) * (1 - u * u) + e] as const; }; for (let j = 0; j < seg; j++) { const [t0, o0] = at(j, 0), [t1, o1] = at(j + 1, 0); sbWall(G, t0, o0, t1, o1, o0 - o1, t1 - t0, y1, top, wall, room, cell + i * 2 + j, 1, 0, n); }
      for (let f = 0; f <= n; f++) { const m = s.mark(), P = [0, 1, 3, 4].map((j) => [...at(j, j % 4 ? 0.4 : 0.05), 0] as [number, number, number]); oatEdge(G, P, y1 + fh * f - 0.2, f === n ? 0.7 : 0.95, () => (M(5) < 0.5 && f % 3 === i % 3 ? soft : white), f < 3 ? under : null); if (f % 2 && n * k > 15) s.fineFrom(m); } }
    const [e0, e1] = oatEnds(K, C, 0.3); oatRoof(G, oatVaults(e0, e1, top + 1.4, p * 0.36, k, 4), -td + 1.5, { out: Math.min(1.9, G.high), c: white, under: soft, lit: K.lit }); oatHouse(K, T, top, 1.5, wall); for (let i = 0; i <= k; i++) { const t = Math.max(0.25, Math.min(tw - 0.25, p * i)); oatBar(G, t - 0.22, t + 0.22, y1, top + 1.45, 0.5, white, -0.3, "fe"); }
  }
  if (kind !== 1) oatPorch(K, 1 + Mi(7, 2), M(8) < 0.5 ? white : hue);
};

// ---- 1950 to 1978: public halls ------------------------------------------------------------------------------------------------------------
// One tall room of glass under one roof, as high as its storeys. Its model picks a thin slab on flared columns, a row of vaults, a pierced box held over the
// glass, folds, a round hall behind a low porch, or a roof that hangs between two piers of stone.
export const oatCivicPavilion: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0.6), { M, Mi, R, w, d, white, hue, soft, stone, flip, cell } = K, kind = Mi(1, 6), H = [5, 7.4, 10.4][Math.min(3, b.floors) - 1], glass = [sbVar(FACADE.CURTAIN, 3), FACADE.CURTAIN, sbVar(FACADE.OFFICE, 3)][Mi(2, 3)], F = oatFace(K, R, 0), [e0, e1] = oatEnds(K, R, 0.8), gild = M(3) < 0.4 ? 0xe2b04a : hue, back = -d + 0.02;
  // The hall: its columns, its glass and the wall over them, up to H.
  const hall = (h: number, pitch: number, post: OatGround["post"], band = 0.35) => {
    const y = oatGround(K, { gh: h, head: h - band, c: white, pitch, pw: post === "flare" ? 0.7 : 0.4, post, tall: glass, inner: lerpColor(b.wall, white, 0.3) });
    for (const q of [1, 2, 3]) if (!K.fr.includes(q)) { const G = sbFace(b, s, R, q); sbQ(G, 0, G.L, 0, y, y + 0.06, white); } return y;   // (Its blank walls end in front of the foot of the roof, which stands a hair inside them.)
  };
  if (kind === 0) {
    const y = hall(H, [4.2, 5.2, 6.4][Mi(4, 3)], "flare"); oatPlate(F, e0, e1, back, Math.min(1, F.high), y + 0.02, y + 0.42, white, undefined, K.lit); const Q = oatInset(R, 3, Math.max(2, w * 0.18), 3), G = oatFace(K, Q, 0), v = Mi(5, 3); if (v === 0) { for (const q of [0, 1, 2, 3]) { const I = oatFace(K, Q, q); sbTiled(I, 0, I.L, 0, y + 0.42, 1.8, 1, glass, white, sbRound(I.L / 3, 1), cell); } oatPlate(G, -1.2, G.L + 1.2, Q.n0 - Q.n1 - 1, 1.4, y + 2.22, y + 2.5, white); } else if (v === 1) { const r = Math.min(G.L / 2, (Q.n1 - Q.n0) / 2, 6); oatDome(G, G.L / 2, (Q.n0 - Q.n1) / 2, r, y + 0.42, r * 0.62, gild, 10); }
    else oatRoof(G, oatVaults(-0.6, G.L + 0.6, y + 0.9, 1.3, sbRound(G.L / 4, 2, 5)), Q.n0 - Q.n1, { out: 0.8, c: gild === hue ? soft : gild, fill: OAT_PANE, base: y + 0.42, in0: 0, in1: G.L });
  } else if (kind === 1) {
    const k = sbRound(w / [4.6, 5.8, 7][Mi(4, 3)], 2, 7), p = w / k, y = hall(H, p, M(5) < 0.5 ? "flare" : undefined), rise = Math.min(2.2, p * 0.36); oatRoof(F, oatVaults(0.004, w - 0.004, y, rise, k, 5), back, { out: Math.min(1, F.high), c: M(6) < 0.6 ? white : gild, edge: white, under: soft, fill: OAT_PANE, base: y, set: 0.3, lit: K.lit });
  } else if (kind === 2) {
    const box = Math.max(2.6, H * 0.52), y = hall(Math.max(4.2, H - box * 0.5), 5, M(4) < 0.5 ? "round" : undefined, 0.3), yt = y + box, T = { ...R, n0: R.n0 + 0.15 }, c = M(5) < 0.5 ? white : gild, hole = M(5) < 0.5 ? shade(hue, 0.75) : shade(gild, 0.55), o = Math.min(0.6, F.high); for (const q of [0, 1, 2, 3]) { const G = oatFace(K, T, q), f = q && oatFlush(b, T, q - 1); if (q === 3 || f) { sbQ(G, 0, G.L, f ? -0.02 : 0, y, yt, white); continue; } const on = K.fr.includes(q), z = on ? o : 0, L = G.L, a0 = on && G.c0 && !q ? -o : 0.02, a1 = on && G.c1 && !q ? L + o : L - 0.02; const every = Math.max(1, Math.sqrt(L * box / (q ? 40 : 75))); oacBreeze(G, a0, a1, y + 0.2, yt, z, c, hole, Mi(6, 3), every); if (on) for (const [t, e] of [[a0, -1], [a1, 1]]) sbWall(G, t, 0, t, z, e, 0, y + 0.2, yt, c); if (on) sbFlat(G, a0, a1, 0, z, y + 0.2, shade(c, 0.92), -1); }
    sbRoof(K.b, s, T, yt, 0, white); oatPlate(F, e0, e1, back, Math.min(0.9, F.high), yt + 0.02, yt + 0.32, white, undefined, K.lit);
  } else if (kind === 3) {
    const k = sbRound(w / [3.8, 5][Mi(4, 2)], 2, 9), y = hall(H, w / k, M(5) < 0.5 ? "stone" : undefined), hi = Math.min(2.6, w / k * 0.55); oatRoof(F, oacFolds(0.004, w - 0.004, y, hi, k), back, { out: Math.min(1.1, F.high), th: 0.22, c: white, under: M(6) < 0.5 ? soft : lerpColor(hue, white, 0.3), fill: OAT_PANE, base: y, set: 0.3, lit: K.lit });
  } else if (kind === 4) {
    const y = hall(Math.min(H, 5.4), 4.6, M(4) < 0.5 ? "round" : "flare"); oatPlate(F, e0, e1, back, Math.min(0.9, F.high), y + 0.02, y + 0.35, white, undefined, K.lit); const r = Math.min(d / 2 - 0.4, w * 0.4, 9), t = M(5) < 0.5 ? w / 2 : flip ? r + 0.5 : w - r - 0.5, o = -d + r + 0.3, h = 1.8 + (H - 5) * 0.75, N = 10, yh = y + 0.35 + h; oatRing(F, oatOct(t, o, r, N), y + 0.35, yh, lerpColor(b.wall, white, 0.3), M(6) < 0.5 ? glass : -1, 3, 1, cell); oatDisk(F, t, o, r * 1.06, yh, 0.35, white, N, K.lit);
    if (M(7) < 0.5) oatDome(F, t, o, r * 0.98, yh + 0.35, r * 0.4, gild, N); else { const P = oatOct(t, o, r, N), z = yh + 0.35; for (let i = 0; i < N; i++) { const [t0, o0] = P[i], [t1, o1] = P[(i + 1) % N], mt = (t0 + t1) / 2, mo = (o0 + o1) / 2, u: SbP3 = [mt, mo, z + r * 0.34], c: SbP3 = [t, o, z + r * 0.12]; sbTri(F, [t0, o0, z], u, c, [t0 - t, o0 - o, 9], white); sbTri(F, [t1, o1, z], u, c, [t1 - t, o1 - o, 9], soft); sbTri(F, [t0, o0, z], [t1, o1, z], u, [mt - t, mo - o, 0], OAT_PANE); } }
  } else {
    const y = hall(H, [4.6, 6][Mi(4, 2)], M(5) < 0.5 ? "round" : undefined), sag = Math.min(3.4, 1.4 + w * 0.06), one = M(6) < 0.45, P: [number, number][] = Array.from({ length: 9 }, (_, i) => { const u = i / 8, v = one ? (flip ? u : 1 - u) ** 2 : (2 * u - 1) ** 2; return [0.004 + (w - 0.008) * u, y + 0.1 + sag * v]; }); oatRoof(F, P, back, { out: Math.min(1.1, F.high), th: 0.32, c: white, under: soft, fill: OAT_PANE, base: y, set: 0.5, lit: K.lit });
    const pw = Math.max(0.9, Math.min(1.8, w * 0.07)), D = b.door - b.a0, E = entryOf(b), clear = (E ? E.keep[1] - b.door : 1.3) + 0.2; for (const u of one ? [flip ? 1 : 0] : [0, 1]) { const t = u ? w - pw - 0.02 : 0.02; if (Math.abs(D - t - pw / 2) < clear + pw / 2) continue; oacStone(F, t, t + pw, SB_G, y + sag + 1.5, Math.min(0.25, Math.max(0.03, b.n0 - 0.05)), -Math.min(3, d * 0.2), stone); sbWall(F, t, -Math.min(3, d * 0.2), t + pw, -Math.min(3, d * 0.2), 0, -1, y, y + sag + 1.5, stone); }
  }
};

// ---- 1968 to 1987: mesas -----------------------------------------------------------------------------------------------------------------------
// Earth-coloured blocks with deep shade between their floors. Its model picks a heap that steps down to both sides, a front that steps back between
// stair drums, floors held between two sloping buttresses, or a long slab between drums under a heavy top.
export const oatMesaBlock: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 0), { M, Mi, R, w, d, white, hue, flip, cell } = K, kind = Mi(1, 4), earth = lerpColor(b.wall, OAT_EARTH, 0.35), dark = shade(earth, 0.84), pale = lerpColor(earth, OAT_WHITE, 0.3), y1 = oatGround(K, { gh: 5, head: 3.9, c: earth, pitch: [4.6, 5.8][Mi(2, 2)], pw: 1, arch: M(3) < 0.35, inner: dark }), n = b.floors - 1, fh = sbStorey(3.25, y1, n, OAT_MAX - 4), top = y1 + n * fh, tile = sbVar(FACADE.RIBBON, Mi(4, 4)), lean = M(5) < 0.5 ? 0.45 : 0;
  // A floor's edge: a deep band of earth, leaning out at its top or upright, over a strip of glass in its shade.
  const bands = (o = 0.8, alone = false): OatSkin => (F, y0, m, h) => { const on = !F.which || K.fr.includes(F.which); sbTiled(F, 0, F.L, 0, y0, h, m, tile, dark, sbRound(F.L / 4.4, 1), cell + F.which * 5); if (F.which === 3 || F.L < 1.2) return; const z = Math.min(o, F.high); for (let f = 0; f < m; f++) { const y = y0 + h * f; if (!on) { if (z > 0.1 && !(f % 2)) oatBar(F, 0, F.L, y - 0.1, y + 1, Math.min(0.4, z), earth, 0, "f", f % 4 > 0); continue; } const a = F.c0 ? -z : 0.04, e = F.c1 ? F.L + z : F.L - 0.04; sbSlope(F, [a + (F.c0 ? lean : 0), z - lean, y - 0.12], [e - (F.c1 ? lean : 0), z - lean, y - 0.12], [e, z, y + 1.05], [a, z, y + 1.05], [0, 1, -0.3], f % 2 && M(6) < 0.4 ? pale : earth); const q = s.mark(); sbFlat(F, a + (F.c0 ? lean : 0), e - (F.c1 ? lean : 0), 0, z - lean, y - 0.12, lerpColor(earth, OAT_WHITE, 0.4), -1); sbFlat(F, a, e, 0, z, y + 1.05, pale); if (!F.c0) sbSlope(F, [a, 0, y - 0.12], [a, z - lean, y - 0.12], [a, z, y + 1.05], [a, 0, y + 1.05], [-1, 0, 0], dark); if (!F.c1) sbSlope(F, [e, 0, y - 0.12], [e, z - lean, y - 0.12], [e, z, y + 1.05], [e, 0, y + 1.05], [1, 0, 0], dark);
    if (!F.which) for (const [k, t, u, v, on2] of [[-1, a, a + lean, 0, F.c0], [1, e, e - lean, F.L, F.c1]] as const) if (on2 && (alone || !K.fr.includes(k < 0 ? 1 : 2))) { sbSlope(F, [u, 0, y - 0.12], [u, z - lean, y - 0.12], [t, z, y + 1.05], [t, 0, y + 1.05], [k, 0, 0], dark); sbSlope(F, [v, 0, y - 0.12], [u, 0, y - 0.12], [t, 0, y + 1.05], [v, 0, y + 1.05], [0, -1, 0], dark); }   // (Where no band goes on round the corner.)
    s.fineFrom(q); } };
  const crown = (P: SbRect, y: number, h: number, o: number) => oatParapet(K, P, y, h, o, earth), green = (P: SbRect, y: number, v: number) => { const m = s.mark(), [pw, pd] = oatSpan(P); if (pw > 1.5 && pd > 1) { oacPlant(b, s, P.a0 + pw * 0.3, P.n0 + 0.7, y, 1.2, 0, v); if (pw > 4 && v < 3) oacPlant(b, s, P.a0 + pw * 0.7, P.n0 + 0.8, y, 2.4, 2, v + 1); } s.fineFrom(m); };
  if (kind === 0) {
    const k = w > 28 ? 5 : 3, peak = M(7) < 0.6 ? k >> 1 : flip ? 1 : k - 2, T = { ...R, n0: R.n0 + 0.8 }; let u = 0; const ws = Array.from({ length: k }, (_, i) => (i === peak ? 1.5 : 1)), sum = ws.reduce((a, v) => a + v, 0);
    for (let i = 0; i < k; i++) { const P = oatPart(T, u, u + ws[i] / sum), f = Math.max(1, Math.round(n * (1 - 0.3 * Math.abs(i - peak)) - (i === peak ? 0 : 0.4))); u += ws[i] / sum; P.n0 += 0.95 * Math.abs(i - peak); const yt = oatTier(K, P, y1, f, fh, (F, y0, m, h) => { if (i === peak && !F.which) bands(0.8, true)(F, y0, m, h); else { if (F.which) { sbTiled(F, 0, F.L, 0, y0, h, m, tile, earth, sbRound(F.L / 4.4, 1), cell); return; } const j = sbRound(F.L / 3.4, 1, 4); sbTiled(F, 0, F.L, 0, y0, h, m, FACADE.BRUTALIST + 32 * 1, earth, j, cell); for (let q = 0; q <= j; q++) { const t = Math.max(0.2, Math.min(F.L - 0.2, F.L * q / j)); oatBar(F, t - 0.18, t + 0.18, y0, y0 + m * h, 0.55, pale, 0, "fe"); } } }, { bare: earth }); crown(P, yt, 1.1, 0.12, ); if (i !== peak) green(oatInset(P, 0.4, 0.3), yt, i * 3); else oatHouse(K, P, yt, 2.8, dark); }
  } else if (kind === 1) {
    const g = Math.max(2, Math.min(4, n, Math.floor((d - 7) / 1.7))), st = Math.min(2.5, (d - 6.5) / g), r = Math.min(1.9, w * 0.085), x = 2 * r + 0.1; let P: SbRect = { a0: R.a0 + (flip || w > 20 ? x : 0), a1: R.a1 - (!flip || w > 20 ? x : 0), n0: R.n0 + 0.8, n1: R.n1 }, y = y1, left = n; const F = oatFace(K, R, 0);
    for (let i = 0; i < g; i++) { const m = i === g - 1 ? left : Math.max(1, Math.round(n / g)); y = oatTier(K, P, y, m, fh, bands(0.75), { bare: earth }); crown(P, y, 0.9, 0.15); left -= m; if (i < g - 1) green({ ...P, n1: P.n0 + st }, y, i * 5); P = { ...P, n0: P.n0 + st }; } oatHouse(K, P, y, 2.6, dark);
    for (const u of [0, 1]) if (w > 20 || (u ? !flip : flip)) { const t = u ? w - r - 0.04 : r + 0.04, h = top + (u === (flip ? 0 : 1) ? 3 : 0.4), Q = u ? { ...R, a0: R.a1 - x } : { ...R, a1: R.a0 + x }; oatShaft(F, t, -r - 0.3, r, y1, h, pale, 10); oatCap(F, oatOct(t, -r - 0.3, r, 10), h + 0.01, earth); oatTier(K, { ...Q, n0: R.n0 + r + 1 }, y1, 1, n * fh - 1.5, (G, y0, _m, z) => sbQ(G, 0, G.L, 0, y0, y0 + z, earth), { bare: earth }); const m = s.mark(); for (let f = 0; f < n; f++) sbQ(F, t - 0.3, t + 0.3, -0.28, y1 + fh * f + 1.2, y1 + fh * f + 2.4, OAT_DARK); s.fineFrom(m); }
  } else if (kind === 2) {
    const bw = Math.min(w * 0.26, 8.5), tk = 0.12, C = { a0: R.a0 + bw * 0.62, a1: R.a1 - bw * 0.62, n0: R.n0 + 1.1, n1: R.n1 }, F = oatFace(K, R, 0), h = n * fh; oatTier(K, C, y1, n, fh, bands(0.7), { bare: earth }); crown(C, top, 1, 0.3); oatHouse(K, C, top, 3, dark);
    for (const [u, e] of [[0, 1], [1, -1]]) for (const [o0, o1] of [[-d + 0.008, -d + 2.4], [-2.6, 0]]) { const X = (v: number) => (u ? w - v : v), t0 = X(0.02), t1 = X(bw * tk + bw * 0.78), t2 = X(bw), yk = y1 + h * 0.18; for (const [o, z] of [[o1, 1], [o0, -1]]) { sbSlope(F, [t0, o, y1], [t2, o, y1], [t2, o, top + 1.8], [t1, o, top + 1.8], [0, z, 0], earth); sbTri(F, [t0, o, y1], [t1, o, top + 1.8], [X(0.02), o, yk], [0, z, 0], earth); } sbSlope(F, [t0, o0, yk], [t0, o1, yk], [t1, o1, top + 1.8], [t1, o0, top + 1.8], [-e, 0, 0.3], pale); sbSlope(F, [t0, o0, y1], [t0, o1, y1], [t0, o1, yk], [t0, o0, yk], [-e, 0, 0], dark); sbWall(F, t2, o0, t2, o1, e, 0, y1, top + 1.8, dark); sbFlat(F, Math.min(t1, t2), Math.max(t1, t2), o0, o1, top + 1.8, pale); }
    for (let i = 0; i < Math.min(3, n - 1); i++) for (const u of [0, 1]) { const f = Math.max(1, Math.round(n * (0.25 + 0.25 * i))), v = bw * 0.8 * (f - 0.3) / n, P = { a0: u ? C.a1 : R.a0 + v, a1: u ? R.a1 - v : C.a0, n0: R.n0 + 2.7, n1: R.n1 - 2.5 }; if (P.a1 - P.a0 > 0.8 && !i) oatTier(K, P, y1, Math.max(1, Math.floor(n * 0.45)), fh, (G, y0, m, z) => sbTiled(G, 0, G.L, 0, y0, z, m, tile, dark, sbRound(G.L / 4, 1), cell), { bare: earth }); }
  } else {
    const r = Math.min(2.4, w * 0.1), T = { ...R, n0: R.n0 + 1.2, a0: R.a0 + r, a1: R.a1 - r }, F = oatFace(K, R, 0), m = Math.max(1, n - (n > 4 ? 2 : 1)); const y = oatTier(K, T, y1, m, fh, bands(1.05), { bare: earth }), U = { ...R, n0: R.n0 + 0.25 }; oatTier(K, U, y, n - m, fh, (G, y0, q, h) => { if (G.which === 3) return; const j = sbRound(G.L / [3, 4.2][Mi(8, 2)], 1, 12), p = G.L / j; sbSkin(G, y0, y0 + q * h, earth, "concrete"); for (let i = 0; i < j; i++) { sbStrip(G, p * (i + 0.18), p * (i + 0.82), 0.015, y0, h, q, FACADE.CURTAIN, 4, 124, 0xffffff, i); } }, { bare: earth }); sbFlat(F, 0, w, -d, -0.25, y, lerpColor(earth, OAT_WHITE, 0.4), -1); crown(U, top, 1.4, 0.35); oatHouse(K, U, top, 3, dark);
    for (const t of [r + 0.04, w - r - 0.04]) { oatShaft(F, t, -r - 0.32, r, y1, y, pale, 10); const Q = { a0: t < r + 1 ? R.a0 : R.a1 - r, a1: t < r + 1 ? R.a0 + r : R.a1, n0: R.n0 + r + 0.6, n1: R.n1 }; oatTier(K, Q, y1, 1, m * fh, (G, y0, _q, h) => sbQ(G, 0, G.L, 0, y0, y0 + h, earth), { bare: earth, roof: false }); }
    if (M(9) < 0.6) { const c = flip ? w * 0.3 : w * 0.7; oatShaft(F, c, -1.3, 1.5, y1, top + 2.6, lerpColor(earth, hue, 0.25), 8); oatCap(F, oatOct(c, -1.3, 1.5), top + 2.61, pale); }
  }
  };

// ---- 1986 to 2006: the Roof Register's towers -------------------------------------------------------------------------------------------------------
// Pastel walls in two tones over a wide arcade, with a roof that the Register asked for. Its model picks a barrel vault with a fan of glass, a butterfly held
// over a roof terrace, two tiled pavilions with arches between them, or shoulders that step up to a dome.
export const oatRevivalTower: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 1, 0.5), { M, Mi, R, w, white, hue, soft, stone, flip, cell } = K, kind = Mi(1, 4), two = lerpColor(soft, b.wall, 0.4), low = M(2) < 0.5 ? stone : two, y1 = oatGround(K, { gh: 5.3, head: 4.3, c: low, pitch: [4.4, 5.4][Mi(3, 2)], pw: 0.9, arch: M(4) < 0.75, line: white }), n = b.floors - 1, fh = sbStorey(3.35, y1, n, OAT_MAX - 7), T = oatInset(R, 0.8, w > 19 ? 1.3 : 0), [tw, td] = oatSpan(T), top = y1 + n * fh, F = oatFace(K, T, 0), win = [sbVar(FACADE.PUNCHED, 2), sbVar(FACADE.PUNCHED, 3), FACADE.PUNCHED][Mi(5, 3)], bay = [3.2, 3.8][Mi(6, 2)];
  const body = (c = b.wall, st = 0): OatSkin => (G, y0, m, h) => { sbTiled(G, 0, G.L, 0, y0, h, m, win, c, sbRound(G.L / bay, 1), cell + G.which * 7); if (st && G.which !== 3) for (let f = st; f < m; f += st) { const z = s.mark(); sbQ(G, 0.02, G.L - 0.02, 0.02, y0 + h * f - 0.28, y0 + h * f + 0.2, white); if (f % (2 * st)) s.fineFrom(z); } };
  // A centre bay of glass and balconies, `cw` wide.
  const centre = (P: SbRect, y: number, m: number, cw: number, c: number) => { const G = oatFace(K, P, 0), t = G.L / 2, k = sbRound(cw / 3, 1); sbTiled(G, t - cw / 2, t + cw / 2, 0.03, y, fh, m, oatPale(FACADE.CURTAIN, 3), white, k, cell); for (const e of [-1, 1]) oatBar(G, t + e * cw / 2 - 0.35, t + e * cw / 2 + 0.35, y, y + m * fh, 0.45, c, 0, "fe"); for (let f = 1; f < m; f++) oatBar(G, t - cw / 2 + 0.36, t + cw / 2 - 0.36, y + fh * f - 0.15, y + fh * f + 0.85, Math.min(1.1, G.high), f % 2 ? c : white, 0, "ftu"); };
  if (kind === 0) {
    oatTier(K, T, y1, n, fh, body(b.wall, 2)); const r = Math.min(tw / 2, 9), c = tw / 2, rise = Math.min(r * 0.75, 6.5), cw = Math.min(tw * 0.42, 11), arc: [number, number][] = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [c - Math.cos(a) * r, top + 0.3 + Math.sin(a) * rise]; }); centre(T, y1, n, cw, two); oatParapet(K, T, top, 0.7, 0.3, white);
    oatRoof(F, arc, -td + 0.3, { out: 0.7, th: 0.4, c: hue, edge: white, under: white, lit: K.lit, fill: OAT_PANE, base: top, set: 0.5 }); const m = s.mark(); for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) sbSlope(F, [c - 0.1, -0.46, top + 0.6], [c + 0.1, -0.46, top + 0.6], [c + u * r * 1.25 + 0.1, -0.46, oatAt(arc, c + u * r * 1.25)], [c + u * r * 1.25 - 0.1, -0.46, oatAt(arc, c + u * r * 1.25)], [0, 1, 0], white); s.fineFrom(m);
  } else if (kind === 1) {
    // A pale frame before a wall of the second tone, and the roof on tall posts.
    const g = Math.max(1, n >> 2), e = Math.min(4.5, tw * 0.2), P = { ...T, n0: T.n0 + 0.9 }; oatTier(K, P, y1, n, fh, (G, y0, m, h) => (G.which ? body()(G, y0, m, h) : sbTiled(G, 0, G.L, 0, y0, h, m, oatPale(FACADE.OFFICE, 3), two, sbRound(tw / 3.4, 1), cell)));
    for (const [a, z, y0, m] of [[0, e, y1, n], [tw - e, tw, y1, n], [e, tw - e, top - g * fh, g]] as const) { const y = y0 + m * fh; sbTiled(F, a, z, 0, y0, fh, m, win, b.wall, sbRound((z - a) / bay, 1), cell + a); const q = s.mark(); if (a === e) sbFlat(F, a, z, -0.9, 0, y0, shade(b.wall, 0.92), -1); else sbWall(F, a ? a : z, -0.9, a ? a : z, 0, a ? -1 : 1, 0, y0, top - g * fh, shade(b.wall, 0.86)); s.fineFrom(q); if (a !== e) sbWall(F, a ? z : a, -0.9, a ? z : a, 0, a ? 1 : -1, 0, y0, y, shade(b.wall, 0.95)); }
    for (let f = 1; f < n - g + 1; f++) { const y = y1 + fh * f; sbQ(F, e, tw - e, -0.35, y - 0.2, y + 0.85, f % 3 === 1 ? hue : white); const q = s.mark(); sbFlat(F, e, tw - e, -0.9, -0.35, y - 0.2, shade(white, 0.92), -1); s.fineFrom(q); } sbFlat(F, 0, tw, -0.88, 0, top + 0.02, white); oatParapet(K, T, top, 0.9, 0.12, white); const [e0, e1] = oatEnds(K, T, 0.8), v = tw * (flip ? 0.38 : 0.62);
    const wing: OatLine = [[e0, top + 5.6], [v, top + 3.6], [e1, top + 5.9]]; oatRoof(F, wing, -td + 0.4, { out: 0.8, th: 0.36, c: white, under: lerpColor(hue, white, 0.35), lit: K.lit }); sbBlock(b, s, T.a0 + tw * 0.28, T.a1 - tw * 0.28, T.n0 + td * 0.35, T.n1 - 1.5, top, top + 3.5, two); for (const u of [0.04, 0.35, 0.65, 0.96]) oatShaft(F, tw * u, -0.9, 0.16, top, oatAt(wing, tw * u) + 0.1, white, 5); for (const u of [0.15, 0.85]) oatPalm(K, T.a0 + tw * u, T.n0 + 3, top, 3.6, u * 7);
  } else if (kind === 2) {
    const e = Math.max(4, Math.min(7.5, tw * 0.27)), C = { ...T, a0: T.a0 + e, a1: T.a1 - e, n0: T.n0 + 1 }, cw = tw - 2 * e, k = sbRound(cw / 3.6, 1, 6); const y = oatDecks(K, C, y1, n, fh, { g: 1.3, k, tile: sbVar(FACADE.OFFICE, 3), wall: two, slab: white, rail: (_i, f) => (f % 2 ? soft : white), side: body(), open: true, posts: white }), G = oatFace(K, C, 0), p = cw / k;
    for (const o of [0, -3]) { const m = s.mark(); for (let i = 0; i <= k; i++) { const t = Math.max(0.2, Math.min(cw - 0.2, p * i)); sbQ(G, t - 0.2, t + 0.2, o, y, y + 3.6, white); } for (let i = 0; i < k; i++) sbArch(G, Math.max(0.4, p * i + 0.2), Math.min(cw - 0.4, p * (i + 1) - 0.2), y + 2.3, Math.min(1.1, p * 0.4), y + 3.6, o, white, 4); const m2 = s.mark(); for (let i = 0; i <= k; i++) { const t = Math.max(0.2, Math.min(cw - 0.2, p * i)); sbWall(G, t - 0.2, o - 0.02, t + 0.2, o - 0.02, 0, -1, y, y + 3.6, shade(white, 0.86)); } for (let i = 0; i < k; i++) oatArchBack(G, Math.max(0.4, p * i + 0.2), Math.min(cw - 0.4, p * (i + 1) - 0.2), y + 2.3, Math.min(1.1, p * 0.4), y + 3.6, o - 0.02, white, 4); s.fineFrom(o ? m : m2); } oatPlate(G, 0, cw, -3.2, 0.25, y + 3.6, y + 3.95, white, undefined, K.lit);
    for (const u of [0, 1]) { const P = { ...T, a0: u ? T.a1 - e : T.a0, a1: u ? T.a1 : T.a0 + e }, up = u === (flip ? 0 : 1) ? 2 : 1, yt = oatTier(K, P, y1, n + up, fh, body(b.wall, 3)), Q = { ...P, n1: P.n0 + Math.min(td, e + 1.5) }, q = oatInset(Q, 0.35, 0.35, 0.35); oatParapet(K, P, yt, 0.4, 0.3, white); for (const f of [0, 1, 2, 3]) { const H = oatFace(K, q, f); sbTiled(H, 0, H.L, 0, yt + 0.3, 2.6, 1, sbVar(FACADE.VICT_GRAND, 2), two, sbRound(H.L / 2.2, 1), cell); } oatHip(K, q, yt + 2.9, e * 0.34, 0, 0.7); }
  } else {
    const a = Math.max(1, Math.round(n * 0.62)), e = tw * 0.21, ya = oatTier(K, T, y1, a, fh, body(b.wall, 2)), U = { ...T, a0: T.a0 + e, a1: T.a1 - e, n0: T.n0 + 0.6, n1: T.n1 - 1 }; oatParapet(K, T, ya, 0.8, 0.3, white); const yb = oatTier(K, U, ya, n - a, fh, body(two)), G = oatFace(K, U, 0), uw = tw - 2 * e, r = Math.min(uw * 0.42, (U.n1 - U.n0) * 0.4, 6), o = -r - 0.7, h = r * 0.5 + 1.2; oatParapet(K, U, Math.max(ya, yb), 0.7, 0.25, white); centre(T, y1, a, Math.min(uw * 0.8, 9), two); const y = Math.max(ya, yb);
    oatRing(G, oatOct(uw / 2, o, r), y, y + h, white, sbVar(FACADE.VICT_GRAND, 2), 2.4, 1, cell); oatRing(G, oatOct(uw / 2, o, r * 1.1), y + h, y + h + 0.4, K.lit || white, oatTag(K.lit, OAT_SHINE)); oatCap(G, oatOct(uw / 2, o, r * 1.1), y + h, shade(white, 0.92), -1); oatCap(G, oatOct(uw / 2, o, r * 1.1), y + h + 0.39, white); oatDome(G, uw / 2, o, r * 1.06, y + h + 0.4, r * 0.95, hue); oatShaft(G, uw / 2, o, 0.09, y + h + r * 0.95 + 0.3, y + h + r * 1.35 + 2, white, 4);
    for (const u of [0, 1]) { const t = u ? T.a1 - e / 2 : T.a0 + e / 2; if (M(7) < 0.5 && e > 3) { const q = Math.min(1.7, e * 0.36), x = t - T.a0; oatRing(F, oatOct(x, -q - 0.8, q), ya, ya + 2.4, two); oatDome(F, x, -q - 0.8, q * 1.12, ya + 2.4, q, b.roof); } else oatPalm(K, t, T.n0 + 2, ya, 4.4, u * 5 + 1); }
  }
};

// ---- 2003 to 2023: glass in the shade -----------------------------------------------------------------------------------------------------------------
// Pale glass beside walls of rammed earth, under a wide roof that shades it. Its model picks a plate on tall posts over a deck of palms, a patterned metal
// screen with a gap for a deck, blocks that slide over each other, or fins that swell and thin across the front under folds.
export const oatMirageTower: SbDraw = (b, _g, s, rnd) => {
  const K = oatStart(b, s, rnd, 1, 0.5), { M, Mi, R, w, white, hue, soft, flip, cell } = K, kind = Mi(1, 4), earth = lerpColor(b.wall, OAT_EARTH, 0.6), pale = lerpColor(earth, OAT_WHITE, 0.35), y1 = oatGround(K, { gh: 5.3, head: 4.3, c: M(2) < 0.5 ? white : earth, pitch: [5, 6.2][Mi(3, 2)], pw: 0.45, post: M(4) < 0.4 ? "stone" : undefined, inner: pale }), n = b.floors - 1, fh = sbStorey(3.4, y1, n, OAT_MAX - 7), top = y1 + n * fh, T = oatInset(R, 1, w > 18 ? 1.3 + w * 0.03 : 0), [tw, td] = oatSpan(T), F = oatFace(K, T, 0), tile = [oatPale(FACADE.CURTAIN, 3), oatPale(FACADE.OFFICE, 3), oatPale(FACADE.CURTAIN, 1)][Mi(5, 3)], bay = [3.2, 4][Mi(6, 2)];
  const glass = (line = 1, o = 0.5): OatSkin => (G, y0, m, h) => { sbTiled(G, 0, G.L, 0, y0, h, m, tile, white, sbRound(G.L / bay, 1), cell + G.which * 9); if (G.which === 3 || !line) return; for (let f = 0; f <= m; f += line) oatBar(G, 0, G.L, y0 + h * f - 0.14, y0 + h * f + 0.14, o, white, 0, (G.which ? "f" : "fu") + (f === m ? "t" : ""), G.which > 0 && !K.fr.includes(G.which) || f % 2 > 0 && (G.which > 0 || m > 7)); const z = s.mark(); if (G.which) for (let f = 0; f <= m; f += line) sbWall(G, G.L - 0.015, 0, G.L - 0.015, o, 1, 0, y0 + h * f - 0.14, y0 + h * f + 0.14, shade(white, 0.95)); sbWall(G, 0, -0.004, G.L, -0.004, 0, -1, y0 + h * m, y0 + h * m + 0.14, shade(white, 0.86)); s.fineFrom(z); };
  // A wall of rammed earth: bands of a few near colours.
  const rammed = (G: SbFace, y0: number, y2: number) => { sbQ(G, 0, G.L, 0, y0, y2, earth); if (G.which === 3) return; const m = s.mark(), k = Math.max(3, Math.round((y2 - y0) / 4)); for (let i = 0; i < k; i++) { const y = y0 + (y2 - y0) * (i + 0.2 + 0.4 * M(300 + i)) / k; sbQ(G, 0.01, G.L - 0.01, 0.012, y, y + 0.35 + 0.8 * M(320 + i), i % 2 ? pale : shade(earth, 0.88)); } if (G.which) s.fineFrom(m); };
  const palms = (P: SbRect, y: number, k: number, h: number) => { const [pw] = oatSpan(P); for (let i = 0; i < k; i++) { const m = s.mark(); oatPalm(K, P.a0 + pw * (i + 0.3 + 0.4 * M(340 + i)) / k, P.n0 + 1.9 + M(350 + i) * 1.4, y, h * (0.8 + 0.2 * M(360 + i)), i * 3 + b.model); if (i) s.fineFrom(m); } };
  // (`under`: the underside of the roof they carry, in the frame of a face that starts `t0` before this one.)
  const posts = (G: SbFace, L: number, y: number, h: number, k: number, under?: OatLine, t0 = 0) => { for (let i = 0; i <= k; i++) { const t = 0.3 + (L - 0.6) * i / k; oatShaft(G, t, -0.35, 0.13, y, under ? oatAt(under, t + t0) + 0.1 : y + h, white, 4); } };
  // The room behind the palms on its deck is a lamp after dark on some, and the edge of the roof shines on the rest.
  const [e0, e1] = oatEnds(K, T, 1.4), deck = !(kind % 3) && M(94) < 0.45, lit = deck ? 0 : K.lit;
  if (kind === 0) {
    const e = Math.max(2.6, Math.min(6, tw * 0.22)), A = { ...oatPart(T, 0, e / tw, flip), n0: T.n0 - 0.5 }, B = oatPart(T, e / tw, 1, flip), G = oatFace(K, B, 0), L = G.L; oatTier(K, B, y1, n, fh, glass(1, 0.7)); const ya = oatTier(K, A, y1, 1, n * fh + 3.2, (H, y0, _m, h) => rammed(H, y0, y0 + h), { bare: earth }); { const H = oatFace(K, A, 0), m = s.mark(); for (let f = 1; f < n; f += 2) sbQ(H, e * 0.4, e * 0.62, 0.02, y1 + fh * f, y1 + fh * f + 2.1, OAT_DARK); s.fineFrom(m); }
    const h = Math.max(4.6, 3.6 + tw * 0.05), k = sbRound(L / 5, 2, 5); posts(G, L, top, h, k); oatParapet(K, B, top, 0.9, 0.1, soft); palms(B, top, L > 16 ? 3 : 2, h * 0.9); s.aux.set(0, 0, oatTag(deck, OAT_LAMP)); sbBlock(b, s, B.a0 + L * 0.2, B.a1 - L * 0.2, B.n0 + td * 0.42, B.n1 - 1.5, top, top + h - 0.5, pale); s.aux.set(0, 0, -1); oatPlate(F, e0, e1, -td + 0.2, 1.6, Math.max(top + h, ya + 0.02), Math.max(top + h, ya + 0.02) + 0.4, white, lerpColor(hue, white, 0.45), lit);
  } else if (kind === 1) {
    const C = { ...T, n0: T.n0 + 0.5 }, g = n > 5 ? 2 : 1, lo = Math.max(1, Math.round((n - g) * (0.4 + 0.2 * M(7)))), c = M(8) < 0.5 ? lerpColor(hue, white, 0.35) : lerpColor(0xb8683c, earth, 0.3), G = oatFace(K, C, 0), z = 1; oatTier(K, C, y1, n, fh, glass(1, 0.3));
    for (const [f0, m] of [[0, lo], [lo + g, n - lo - g]]) { if (m < 1) continue; const y = y1 + fh * f0 + 0.15, y2 = y1 + fh * (f0 + m) - 0.05, u0 = f0 ? 0 : flip ? 0 : 0.24, u1 = f0 ? 1 : flip ? 0.76 : 1, t0 = tw * u0 + 0.03, t1 = tw * u1 - 0.03; oacBreeze(G, t0, t1, y, y2, z, c, OAT_PANE, 2 + 3 * Mi(9, 2) - (M(9) < 0.5 ? 0 : 2), Math.max(1.5, Math.sqrt((t1 - t0) * (y2 - y) / 34))); for (const [t, e] of [[t0, -1], [t1, 1]]) sbWall(G, t, 0, t, z, e, 0, y, y2, shade(c, 0.85)); sbFlat(G, t0, t1, 0, z, y, oatUnder(c), -1); const m2 = s.mark(); sbFlat(G, t0, t1, 0, z, y2, c); sbWall(G, t0, z - 0.02, t1, z - 0.02, 0, -1, y, y2, shade(c, 0.7)); s.fineFrom(m2); }
    oatPalm(K, C.a0 + tw * 0.3, C.n0 - 0.55, y1 + fh * lo + 0.2, Math.min(3, g * fh * 0.85), 3); const P: [number, number][] = Array.from({ length: 7 }, (_, i) => [e0 + (e1 - e0) * i / 6, top + 2.4 + 1.5 * Math.sin(i / 6 * Math.PI * 1.5 + (flip ? 1.6 : 0))]); posts(G, tw, top, 1.6, 4, P); oatHouse(K, C, top, 2, earth, P); oatRoof(F, P, -td + 0.2, { out: 1.6, th: 0.32, c: white, under: soft, lit });
  } else if (kind === 2) {
    const g = Math.max(2, Math.min(4, Math.round(n / 3))), e = Math.max(1.4, tw * 0.13), dk = n > 5 ? 0.9 : 0; let y = y1, left = n, last = T; const cw = Math.max(2.6, tw * 0.17), c0 = tw * (flip ? 0.3 : 0.7) - cw / 2, C = { a0: T.a0 + c0, a1: T.a0 + c0 + cw, n0: T.n0 + 0.4, n1: T.n1 - 1.4 };
    for (let i = 0; i < g; i++) { const m = i === g - 1 ? left : Math.max(1, Math.round(n / g)), a = (i + (flip ? 1 : 0)) % 2, gap = i ? dk * 1.6 : 0, P = { a0: T.a0 + (a ? e * 1.3 : 0), a1: T.a1 - (a ? 0 : e * 1.3), n0: T.n0 + (i % 2 ? 1.5 : 0.2), n1: T.n1 - (i % 2 ? 0 : 1) }, yb = y + gap, h = (m * fh - gap) / m, yt = oatTier(K, P, yb, m, h, glass(1, 0.45)), H = oatFace(K, P, 0), [p0, p1] = oatEnds(K, P, 0.6); last = P; if (i) sbFlat(H, 0, H.L, P.n0 - P.n1, 0, yb + 0.015, oatUnder(pale), -1); if (i < g - 1) { oatPlate(H, p0, p1, P.n0 - P.n1, Math.min(0.8, H.high), yt, yt + 0.3, i % 2 ? hue : white); palms(oatInset(P, -0.4, 1, 0), yt + 0.3, 1, dk ? 2.2 : 1.6); } y += m * fh; left -= m; }
    const yc = oatTier(K, C, y1, 1, n * fh + 3, (G, y0, _m, h) => rammed(G, y0, y0 + h), { bare: earth }), G = oatFace(K, { ...C, n0: T.n0 - 0.75 }, 0); sbQ(G, 0, cw, 0, y1, yc, earth); for (const q of [1, 2]) { const H = sbFace(b, s, { ...C, n0: T.n0 - 0.75 }, q); sbQ(H, 0, H.L, 0.005, y1, yc, shade(earth, 0.94)); } rammed(G, y1, yc); const v = flip ? 1 : 0, wing: OatLine = [[e0, yc + (v ? 0 : 1.6)], [tw * 0.5, yc + 0.35], [e1, yc + (v ? 1.6 : 0)]]; oatRoof(F, wing, -td + 0.2, { out: 1.6, th: 0.36, c: white, under: lerpColor(hue, white, 0.35), lit }); posts(oatFace(K, last, 0), last.a1 - last.a0, top, 3.1, 3, wing, last.a0 - T.a0);
  } else {
    const C = { ...T, n0: T.n0 + 0.6 }, G = oatFace(K, C, 0), k = sbRound(tw / 1.5, 6, 18), ph = M(7) * 6; oatTier(K, C, y1, n, fh, (H, y0, m, h) => { if (H.which && H.which !== 3 && !K.fr.includes(H.which)) rammed(H, y0, y0 + m * h); else glass(H.which ? 1 : 2, 0.2)(H, y0, m, h); });
    for (let i = 0; i <= k; i++) { const t = 0.12 + (tw - 0.24) * i / k, o = Math.min(G.high, 0.45 + 1.1 * (0.5 + 0.5 * Math.sin(i / k * Math.PI * 2.4 + ph))), c = i % 5 === 2 ? hue : white, hi = y1 + fh * n * (0.86 + 0.14 * Math.sin(i / k * Math.PI * 2.4 + ph + 1)); oatBar(G, t - 0.09, t + 0.09, y1 + 0.2, hi, o, c, 0, "fe"); }
    oatParapet(K, C, top, 0.9, 0.1, soft); palms(C, top, tw > 18 ? 3 : 2, 3.6); const folds = oacFolds(e0, e1, top + 3.8, 1.5, sbRound(tw / 6, 2, 6)); posts(G, tw, top, 3.9, sbRound(tw / 6, 2, 5), folds); oatRoof(F, folds, -td + 0.2, { out: 1.6, th: 0.3, c: white, under: lerpColor(hue, white, 0.5), lit }); s.aux.set(0, 0, oatTag(deck, OAT_LAMP)); sbBlock(b, s, C.a0 + tw * 0.25, C.a1 - tw * 0.25, C.n0 + td * 0.45, C.n1 - 1, top, top + 3.6, pale); s.aux.set(0, 0, -1);
  }
};

// An entrance in an arcade's back wall is a recess as deep as the arcade (oatGround).
const oatArc = (look: number, w: number): NonNullable<BuildingType["entries"]> => [{ e: [ENTRY.recess, look, 0, 2.2], w }, { e: [ENTRY.recess, look, 0, 1.8], w: w * 0.7 }];
const OAT_OLD: BuildingType["entries"] = [...oatArc(5, 5), ...oatArc(2, 2), { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 1], w: 1 }];
const OAT_MID: BuildingType["entries"] = [...oatArc(4, 6), { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }, { e: [ENTRY.flush, 1], w: 1 }];
const OAT_HALL: BuildingType["entries"] = [...oatArc(4, 6), { e: [ENTRY.recess, 4, 0, 2.8], w: 3 }, { e: [ENTRY.recess, 5, 0, 1.8], w: 1.5 }, { e: [ENTRY.flush, 4], w: 0.8 }];   // (a hall is mostly its colonnade)
const OAT_NEW: BuildingType["entries"] = [...oatArc(4, 4), ...oatArc(1, 1), { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }];
const oatType = (draw: SbDraw, years: [number, number], width: [number, number], floors: [number, number], mats: BuildingType["mats"], entries: BuildingType["entries"], depth: [number, number] = [13, 20]): BuildingType => ({ draw, years, width, depth, floors, mats, shop: "may", corner: "may", mid: true, entries, done: [] });
export const OASISTOWER_TYPES: Record<string, BuildingType> = {
  winterhotel: oatType(oatWinterHotel, [1922, 1941], [12, 42], [2, 6], ["stucco"], OAT_OLD, [12, 20]),
  sunlodge: oatType(oatSunLodge, [1946, 1966], [12, 42], [2, 3], ["stucco", "stone", "wood"], OAT_MID, [12, 20]),
  finoffice: oatType(oatFinOffice, [1950, 1974], [10, 42], [2, 6], ["concrete", "stucco", "tile", "glass"], OAT_MID, [12, 20]),
  sunslab: oatType(oatSunSlab, [1956, 1972], [16, 42], [6, 13], ["concrete", "stucco"], OAT_MID),
  wavehotel: oatType(oatWaveHotel, [1961, 1976], [16, 42], [5, 12], ["concrete", "stucco"], OAT_MID),
  civicpavilion: oatType(oatCivicPavilion, [1950, 1978], [12, 42], [1, 3], ["stone", "concrete"], OAT_HALL),
  mesablock: oatType(oatMesaBlock, [1968, 1987], [14, 42], [4, 11], ["concrete", "stone"], OAT_MID),
  revivaltower: oatType(oatRevivalTower, [1986, 2006], [14, 42], [4, 12], ["stucco", "stone"], OAT_NEW),
  miragetower: oatType(oatMirageTower, [2003, 2023], [14, 42], [5, 14], ["glass", "metal", "stone"], OAT_NEW),
};
