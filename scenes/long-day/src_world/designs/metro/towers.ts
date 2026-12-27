// Towers and big offices of a dense city, on street fronts (streetbuild.ts), each a stack of solid boxes with a skin on
// every face that shows, as streetblocks.ts draws its own: a skyline of the zoning laws. The 1916 law gave the wedding
// cake and the crowned shaft, the 1961 one the slab behind a plaza and later the arcade, and the theatre district's its
// tower over a playhouse. A tower's sides stand on its lot lines against a neighbour as plain party walls, and get
// windows where it is drawn in from them.
import type { Batch } from "../../../src/geom.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../../../src/streetblocks.ts";
import type { Building, BuildingType, Material } from "../../../src/streetbuild.ts";
import type { SbDraw } from "../common/blocks.ts";
import { frontRect } from "../../../src/citykit.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { towerSpan } from "../../../src/kit/tower.ts";
import { SB_ARCHED, SB_DARK, SB_G, SB_GLASS, SB_STEEL, SB_THREE, sbArch, sbBar, sbBase, sbBlock, sbBody, sbEntry, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbOwnEntry, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSkin, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbWall } from "../../../src/streetblocks.ts";
import { ENTRY, entryCut, entryOf } from "../../../src/streetdoors.ts";
import { sbCornice, sbHip, sbIn, sbMast, sbOpen, sbStorey, sbVault } from "../common/blocks.ts";

const MT_MAX = 112;   // m: no tower's top storey passes it
const MT_LEAF = 0x4d7a40, MT_COPPER = 0x5f8f7c, MT_SLATE = 0x474c56, MT_BRONZE = 0x3a3029;

// ---- pieces ------------------------------------------------------------------------------------------
// A wall on the lot line: the common brick or the panels a neighbour was meant to hide, with a column of lot-line
// windows on some.
function mtParty(b: Building, F: SbFace, y0: number, n: number, fh: number, c: number, mat: Material) {
  const { M } = sbModel(b), old = b.year < 1946, col = old && mat !== "brick" ? lerpColor(c, 0x8d6a55, 0.55) : shade(c, 0.9);
  sbSkin(F, y0 < SB_G + 7 ? y0 - 0.1 : y0, y0 + n * fh, col, old ? "brick" : mat, -0.025);   // (on the ground floor it starts under that wall's top)
  if (n > 2 && M(60 + F.which) < 0.6) { const t = F.L * (0.25 + 0.5 * M(62 + F.which)); sbStrip(F, t - 0.7, t + 0.7, -0.005, y0, fh, n, old ? FACADE.BRICK : FACADE.PUNCHED, 36, 92, col, F.which * 5); }
}
// `n` storeys over R from y0: the solid box, `skin` on each face with windows and a party wall on the others. It returns its top.
type MtSkin = (F: SbFace, y0: number, n: number) => void;
function mtTier(b: Building, s: Batch, R: SbRect, y0: number, n: number, fh: number, c: number, mat: Material, skin: MtSkin, rec = 0.06): number {
  const y1 = y0 + n * fh, open = sbOpen(b, R); sbBody(b, s, R, y0, y1, c, [0, 1, 2, 3], rec);
  for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, R, q); if (open.includes(q)) skin(F, y0, n); else mtParty(b, F, y0, n, fh, c, mat); }
  return y1;
}
// R drawn in by `f` at the front and at a street on a side, `bk` at the back and `x` at the other sides.
const mtIn = (b: Building, R: SbRect, f: number, bk: number, x: number): SbRect => ({ a0: R.a0 + (b.flank[0] === "street" ? Math.max(f, x) : x), a1: R.a1 - (b.flank[1] === "street" ? Math.max(f, x) : x), n0: R.n0 + f, n1: R.n1 - bk });
// Piers at every `every`-th of a face's k bays, `pw` wide, and `ew` wide at its ends, from y0 to `end` over y1. One that
// rises more than `rim` over y1, the height of what stands behind it there, has a back.
function mtPiers(F: SbFace, k: number, every: number, pw: number, ew: number, y0: number, y1: number, end: number, out: number, c: number, parts = "fet", rim = 9) {
  const pier = (t0: number, t1: number, over: number) => { sbBar(F, t0, t1, y0, y1 + over, out, c, 0, parts); if (over > rim + 0.02) sbWall(F, t0, -0.005, t1, -0.005, 0, -1, y1, y1 + over, shade(c, 0.85)); };
  if (ew) for (const t of [0.015, F.L - ew]) pier(t, t + ew - 0.015, end);
  for (let i = every; i < k; i += every) pier(F.L * i / k - pw / 2, F.L * i / k + pw / 2, end * 0.7);
}
// A free-standing square within R, `by` smaller than its lesser side.
const mtSquare = (R: SbRect, by: number): SbRect => { const [w, d] = towerSpan(R), q = Math.max(2, Math.min(w, d) - by), a = (R.a0 + R.a1) / 2, n = (R.n0 + R.n1) / 2; return { a0: a - q / 2, a1: a + q / 2, n0: n - q / 2, n1: n + q / 2 }; };
// The faces of something up on a roof, well inside the lot, whose bars may stand out as they like.
const mtFaces = (b: Building, s: Batch, R: SbRect, qs: readonly number[] = [0, 1, 2, 3]) => qs.map((q) => { const F = sbFace(b, s, R, q); F.high = Math.max(F.high, 0.6); return F; });
// A block on a roof with a picture on each side.
function mtHouse(b: Building, s: Batch, R: SbRect, y: number, h: number, c: number, crop: SbCrop | null, k = 1) {
  sbBlock(b, s, R.a0, R.a1, R.n0, R.n1, y, y + h, c);
  if (crop) for (const F of mtFaces(b, s, R)) for (let i = 0; i < k; i++) sbPic(F, F.L * (i + 0.18) / k, F.L * (i + 0.82) / k, 0.03, y + h * 0.12, y + h * 0.86, crop, c, 9 + F.which + i * 3);
}
// A tree in a planter's earth.
function mtTree(b: Building, s: Batch, F: SbFace, t: number, o: number, y: number, h: number, c = MT_LEAF) {
  const [x, z] = sbPt(F, t, o); s.tubeSeg(x, y + h * 0.25, z, 0.09, h * 0.5, 0x6a5540, 4); s.ico(x, y + h * 0.68, z, h * 0.34, c, 1.15, b.model + t);
}
// A quad by its corners [t, o, y] in order round it, of a tile `u` across and `v` up from the first corner, facing roughly h.
function mtFacet(F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tile = -1, uLen = 1, vLen = 1) {
  const P = (e: SbP3): [number, number, number] => { const [x, z] = sbPt(F, e[0], e[1]); return [x, e[2], z]; }, A = P(p), B = P(q), C = P(r), D = P(v), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  if (n[0] * (H[0] - O[0]) + n[1] * h[2] + n[2] * (H[1] - O[1]) >= 0) F.s.quad(A, B, C, D, c, tile, uLen, vLen); else F.s.quad(B, A, D, C, c, tile, uLen, vLen);
}
// Walls round a plan of corners [t, o] in F's frame, `n` storeys of a tile from y0, each side as many bays as fit. They face
// outwards, or inwards with `turn` -1, for the inside of a parapet.
type MtPlan = readonly (readonly [t: number, o: number])[];
function mtWalls(F: SbFace, P: MtPlan, y0: number, y1: number, c: number, tile = -1, bay = 3, n = 1, cell = 0, turn = 1) {
  const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length;
  P.forEach(([t0, o0], i) => {
    const [t1, o1] = P[(i + 1) % P.length], len = Math.hypot(t1 - t0, o1 - o0); let ht = o1 - o0, ho = t0 - t1; if (ht * ((t0 + t1) / 2 - mt) + ho * ((o0 + o1) / 2 - mo) < 0 !== turn < 0) { ht = -ht; ho = -ho; }
    if (len > 0.05) sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, tile, cell + i * 7, sbRound(len / bay, 1), 0, n);
  });
}
const mtCap = (F: SbFace, P: MtPlan, y: number, c: number) => { for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y], [P[i][0], P[i][1], y], [P[i + 1][0], P[i + 1][1], y], [0, 0, 1], c); };
// A barrel roof `D` deep whose ends face the way F does, over the whole of F.
function mtBarrel(F: SbFace, D: number, y: number, h: number, c: number, wall: number, n = 6) {
  const r = F.L / 2, at = (i: number) => [r - Math.cos(Math.PI * i / n) * r, y + Math.sin(Math.PI * i / n) * h];
  for (let i = 0; i < n; i++) { const [t0, h0] = at(i), [t1, h1] = at(i + 1); sbSlope(F, [t0, 0, h0], [t1, 0, h1], [t1, -D, h1], [t0, -D, h0], [h0 - h1, 0, t1 - t0], c); for (const [o, k] of [[0, 1], [-D, -1]]) sbTri(F, [r, o, y], [t0, o, h0], [t1, o, h1], [0, k, 0], wall); }
}
// The paving before a tower, from the pavement to n1, but for the hole a recessed entrance fills.
function mtPave(b: Building, g: Batch, R: SbRect, n1: number, c: number) {
  const C = entryCut(b), pave = (a0: number, a1: number, n0: number) => { const r = frontRect(b.side, a0, a1, n0, n1); g.boxTop((r.x0 + r.x1) / 2, SB_G + 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0, c); };
  if (C) { pave(R.a0, C.a0, R.n0); pave(C.a1, R.a1, R.n0); pave(C.a0, C.a1, R.n0 + C.d + 0.06); } else pave(R.a0, R.a1, R.n0);
}
// An arcade along a face: glass `rec` back from the front between free-standing posts `pw` wide, under a wall from `head` over
// the ground to y1, with the door's bay out at the front. It wants a body rec + 0.06 back.
function mtArcade(b: Building, F: SbFace, K: { y1: number; head: number; pitch: number; pw: number; rec: number; c: number; post: number; arch?: boolean }) {
  const L = F.L, yh = SB_G + K.head, o = -K.rec, front = !F.which, E = front ? entryOf(b) : null, D = b.door - F.a, corner = (k: 0 | 1) => b.flank[k] === "street", g0 = front ? (corner(0) ? K.rec : 0) : K.rec, g1 = front && corner(1) ? L - K.rec : L;
  const d0 = front ? Math.max(0, E ? E.keep[0] - F.a - 0.15 : D - 1.6) : -9, d1 = front ? Math.min(L, E ? E.keep[1] - F.a + 0.15 : D + 1.6) : -9, n = sbRound(L / K.pitch, 2, 9), p = (L - K.pw - 0.06) / n;
  sbQ(F, 0, L, 0, yh, K.y1, K.c); sbFlat(F, 0, L, o, 0, yh, shade(K.c, 0.6), -1);
  const m = sbRound((g1 - g0) / 4, 1); for (let i = 0; i < m; i++) sbPic(F, g0 + (g1 - g0) * i / m, g0 + (g1 - g0) * (i + 1) / m, o, SB_G, yh, b.shop && i % 3 !== 1 ? sbShopGlass(b.shop + (i >> 1)) : SB_GLASS, 0xffffff, i + F.which * 5);
  const at = (i: number) => 0.03 + p * i, clear = (t: number) => t + K.pw < d0 - 0.3 || t > d1 + 0.3;
  for (let i = 0; i <= n; i++) { const t = at(i), u = t + K.pw; if (!clear(t) || (!front && !i)) continue; sbQ(F, t, u, 0, SB_G, yh, K.post); sbWall(F, t, -K.pw, u, -K.pw, 0, -1, SB_G, yh, K.post); sbWall(F, t, -K.pw, t, 0, -1, 0, SB_G, yh, K.post); sbWall(F, u, -K.pw, u, 0, 1, 0, SB_G, yh, K.post); }
  if (K.arch) for (let i = 0; i < n; i++) if (clear(at(i)) && clear(at(i + 1))) { const h = Math.min(1.7, p * 0.42); sbArch(F, at(i) + K.pw, at(i + 1), yh - h, h, yh, 0, K.c); }
  for (const [k, t] of [[0, 0.005], [1, L - 0.005]] as const) if (front ? !corner(k) : k) for (const e of [-1, 1]) sbWall(F, t, o, t, 0, e, 0, SB_G, K.y1, shade(K.c, 0.8));   // (what shuts it off from the lots beside)
  if (!front) return;
  if (E) sbOwnEntry(b, F, d0, d1, yh, K.post, "plain"); else { sbQ(F, d0, d1, 0, SB_G, yh, K.post); sbEntry(b, F, D, "plain", yh); }
  for (const [t, e] of [[d0, -1], [d1, 1]]) { sbWall(F, t, o, t, 0, e, 0, SB_G, yh, shade(K.post, 0.9)); sbWall(F, t + e * 0.015, o + 0.02, t + e * 0.015, -0.2, e, 0, SB_G + 0.15, yh - 0.5, 0xffffff, SB_GLASS[0], 0, 1, 0, 1); }
}

// ---- 1917 to 1940: the zoning law's wedding cakes --------------------------------------------------
// Sheer to the height of the street wall, then back in terraces on the streets and behind, in brick or stone with piers up
// its face. Its model picks its steps: many small ones, two or three deep ones, a tower at one end over a low wing, a bay
// that goes straight up through the terraces, or two shoulders either side of a deep court.
const mtZiggurat: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 5.2, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.4 + M(1) * 0.25, y1, n, MT_MAX - 6), rec = 0.35, cell = Math.floor(rnd() * 40);
  const kind = w < 19 ? [0, 1, 3][Mi(2, 3)] : Mi(2, 5), brick = b.mat === "brick", p = sbRound(n * (0.3 + 0.18 * M(3)), 4, n - 4), run = Math.min(8, d - 7.5), flip = M(4) < 0.5;
  const [tile, bay] = (brick ? [[FACADE.VICT_SASH, 2.6], [FACADE.BRICK, 2.8], [sbVar(FACADE.BRICK, 2), 3.7], [sbVar(FACADE.VICT_SASH, 1), 2.5]] : [[sbVar(FACADE.VICT_SASH, 3), 2.6], [FACADE.PUNCHED, 2.7], [sbVar(FACADE.PUNCHED, 2), 3.7], [sbVar(FACADE.PUNCHED, 1), 2.3]])[Mi(5, 4)];
  const every = [1, 2, 3][Mi(6, 3)], pc = M(7) < 0.35 ? lerpColor(b.wall, b.trim, 0.6) : shade(b.wall, 1.1), band = M(8) < 0.6 ? b.trim : shade(b.wall, 0.75), back = M(9) < 0.4 ? shade(b.wall, 0.82) : b.wall;
  const skin = (first: boolean): MtSkin => (F, y0, m) => {
    const k = sbRound(F.L / bay, 1), y = y0 + m * fh; sbTiled(F, 0, F.L, 0, y0, fh, m, tile, back, k, cell + F.which * 11);
    if (F.which !== 3) mtPiers(F, k, Math.max(every, Math.ceil(k / 9)) * (F.which && !fr.includes(F.which) ? 2 : 1), 0.6, F.L > 5 ? 1.1 : 0.5, y0 + (first ? 0.3 : 0), y, first ? 0.4 : 1, 0.24, pc, m > 2 ? "fet" : "ft", 0.8);
    sbBar(F, 0, F.L, y - 0.55, y + 0.8, F.high < 0 ? -0.04 : 0.14, band, -0.25, "ftub");
  };
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: 4.1, pitch: Math.max(4, bay * 2), pier: 0.9, rec, c: M(10) < 0.6 ? band : shade(b.wall, 0.8), entry: M(11) < 0.5 ? "stone" : "deco", hw: 1.8, sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop && i % 4 !== 2 ? (i % 2 ? "oldshop" : "shop") : "lobby") }); sbBar(F, 0, F.L, y1 - 0.12, y1 + 0.3, 0.26, band); }
  // The blocks over it: each a part of the lot, and the storeys it runs between.
  const blocks: [SbRect, number, number][] = [[R, 0, p]], rise = n - p, at = (f: number) => p + Math.round(rise * f);
  const cake = (m: number, from: number, share: number, side: (i: number) => number) => { for (let i = 1; i <= m; i++) { const T = mtIn(b, R, run * 0.66 * i / m, run * 0.34 * i / m, side(i)), [tw] = towerSpan(T); if (tw < 6) break; blocks.push([T, from + Math.round((n - from) * share * (i - 1) / m), i === m ? n : from + Math.round((n - from) * share * i / m)]); } };
  if (kind === 0) cake(sbRound(rise / 2.4, 3, 6), p, 1, (i) => (i > 2 ? 1.2 + (i - 3) * Math.min(1.8, w * 0.05) : 0));
  else if (kind === 1) cake(w > 30 ? 3 : 2, p, 0.82, (i) => (w > 17 ? 1.2 + (i - 1) * w * 0.1 : i > 1 ? 1.6 : 0));
  else if (kind === 2) {   // a tower at one end
    const c = w * (0.42 + 0.12 * M(12)), T: SbRect = { ...R, n0: R.n0 + 1.2, n1: R.n1 - 0.8 }, tower = flip ? { ...T, a1: R.a0 + c } : { ...T, a0: R.a1 - c }, m = 3;
    for (let i = 1; i <= m; i++) { const f = 1.2 + run * 0.7 * i / m, x = (i - 1) * 2, L = flip ? { ...R, a0: R.a0 + c, a1: R.a1 - x } : { ...R, a0: R.a0 + x, a1: R.a1 - c }; blocks.push([{ ...L, n0: R.n0 + f, n1: R.n1 - run * 0.3 }, at(0.16 * (i - 1)), at(0.16 * i)]); }
    blocks.push([tower, p, at(0.8)], [sbIn(tower, 1.4, 1.3, 1), at(0.8), n]);
  } else if (kind === 3) {   // a bay up the middle through the terraces
    const c = w * (0.3 + 0.12 * M(12)), a = (R.a0 + R.a1) / 2; cake(4, p, 0.72, (i) => i * Math.min(2, w * 0.055)); blocks.push([{ a0: a - c / 2, a1: a + c / 2, n0: R.n0 + 0.02, n1: R.n0 + run * 0.66 + 1 }, p, at(0.56)]);
  } else {   // two shoulders and a court
    const c = w * (0.29 + 0.05 * M(12)), deep = d * 0.46;
    for (const k of [0, 1]) { const W: SbRect = { ...R, ...(k ? { a0: R.a1 - c } : { a1: R.a0 + c }), n1: R.n0 + deep }, h = k === +flip ? 0.42 : 0.3; blocks.push([W, p, at(h)], [{ ...W, n0: W.n0 + 1.7, a0: W.a0 + (k ? 1.2 : 0), a1: W.a1 - (k ? 0 : 1.2) }, at(h), at(h + 0.2)]); }
    for (const q of [1, 2]) if (b.flank[q - 1] !== "street") sbSkin(sbFace(b, s, R, q), y1 + p * fh, y1 + at(q - 1 === +flip ? 0.42 : 0.3) * fh, b.mat !== "brick" ? lerpColor(b.wall, 0x8d6a55, 0.55) : shade(b.wall, 0.9), "brick", -0.01, deep - 0.3, deep + 0.05);   // (over the seam where a shoulder meets the back)
    blocks.push([{ ...R, n0: R.n0 + deep, n1: R.n1 - 0.8 }, p, at(0.76)], [{ a0: R.a0 + w * 0.17, a1: R.a1 - w * 0.17, n0: R.n0 + deep + 1.2, n1: R.n1 - 1.6 }, at(0.76), n]);
  }
  let P = R, top = 0;
  for (const [T, f0, f1] of blocks) if (f1 > f0) { const y = mtTier(b, s, T, y1 + f0 * fh, f1 - f0, fh, b.wall, b.mat, skin(!f0)); sbRoof(b, s, T, y, 0, b.wall); if (y > top) { top = y; P = T; } }
  // The lift house on top, with a cap of its own, and the water tank.
  const [pw, pd] = towerSpan(P), H = sbIn(P, Math.max(1, pd * 0.22), Math.max(1, pw * (0.18 + 0.1 * M(13))), 0.8), hh = 3.4 + M(14) * 2.4;
  sbBlock(b, s, H.a0, H.a1, H.n0, H.n1, top, top + hh, shade(b.wall, 0.94));
  for (const F of mtFaces(b, s, H)) { sbBar(F, 0, F.L, top + hh - 0.5, top + hh + 0.4, 0.14, band, -0.3, "ftub"); if (!F.which) { const k = sbRound(F.L / 2.2, 2, 6); for (let i = 0; i < k; i++) sbPic(F, F.L * (i + 0.25) / k, F.L * (i + 0.75) / k, 0.02, top + 0.9, top + hh - 0.9, M(15) < 0.5 ? SB_ARCHED : SB_STEEL, b.wall, i); } }
  sbRoofTop(b, s, P, top, rnd, { tank: true });
};

// ---- 1925 to 1941: the crowned shafts ----------------------------------------------------------------
// Unbroken piers with dark panels and windows between them, up a slim shaft over a base on the whole lot, to a crown. Its
// model picks a plain shaft, one with a broad bay rising past its shoulders or one with its corners cut away, and the
// crown: stepped blocks, a ring of fins, a copper pyramid, a glazed lantern or metal arches.
const mtDecoTower: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, fr = sbFronts(b), gh = 6, y1 = SB_G + gh, n = b.floors - 1, fh = sbStorey(3.5, y1, n, MT_MAX - 14), rec = 0.45, cell = Math.floor(rnd() * 40);
  const bay = 1.9 + 0.35 * Mi(1, 3), pc = M(2) < 0.6 ? b.wall : lerpColor(b.wall, b.trim, 0.7), dark = [MT_BRONZE, 0x2c3a3c, lerpColor(b.accent, 0x241f1c, 0.62), shade(b.wall, 0.5)][Mi(3, 4)], gold = [b.trim, 0xb8954c, b.accent][Mi(4, 3)], v = [0, 1, 3][Mi(5, 3)], wide = M(6) < 0.4;
  const skin = (end: number, k0 = 0): MtSkin => (F, y0, m) => {
    const k = k0 || sbRound(F.L / bay, 2), y = y0 + m * fh, side = F.which > 0; sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.DECO, v), dark, k, cell + F.which * 11);
    if (F.which === 3) { sbBar(F, 0, F.L, y - 0.3, y + 0.7, 0.08, pc, -0.25, "ftb"); return; }
    const e = Math.max(side && !fr.includes(F.which) ? 2 : 1, Math.ceil(k / 9), wide ? 2 : 1); mtPiers(F, k, e, wide ? 0.95 : 0.62, Math.min(1.4, F.L * 0.14), y0 + (y0 === y1 ? 0.2 : 0), y, end, 0.42, pc, "fet", 0.35);
    sbBar(F, 0, F.L, y - 0.7, y + 0.35, F.high < 0 ? -0.04 : 0.16, gold, -0.25, "ftb");
  };
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: 4.9, pitch: bay * 2, pier: 0.8, rec, c: M(7) < 0.45 ? shade(b.wall, 0.35) : pc, entry: "deco", hw: 1.9, sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop && i % 3 !== 1 ? "shop" : "tall") }); sbBar(F, 0, F.L, y1 - 0.2, y1 + 0.2, 0.2, gold); }
  const pf = sbRound(n * (0.16 + 0.12 * M(8)), 2), x = w < 16 ? 0 : Math.max(1.25, w * (0.07 + 0.08 * M(9))), S = mtIn(b, R, 1.1 + M(10) * 1.2, 0.8, x), [sw, sd] = towerSpan(S), form = Mi(11, 3), up = n - pf;
  const yb = mtTier(b, s, R, y1, pf, fh, b.wall, b.mat, skin(0.8)); sbRoof(b, s, R, yb, 0, b.wall);
  let P = S, y = yb;
  if (form === 0) y = mtTier(b, s, S, yb, up, fh, b.wall, b.mat, skin(1.6));
  else if (form === 1) {   // a bay past its shoulders
    const k = Math.round(up * (0.72 + 0.12 * M(12))), c = sw * 0.21; sbRoof(b, s, S, mtTier(b, s, S, yb, k, fh, b.wall, b.mat, skin(1.2)), 0, b.wall);
    P = { a0: S.a0 + c, a1: S.a1 - c, n0: S.n0 - 0.75, n1: S.n1 - 1.2 }; y = mtTier(b, s, P, yb, up, fh, b.wall, b.mat, skin(1.6));
  } else {   // its corners cut away
    const k = Math.round(up * (0.6 + 0.2 * M(12))), c = Math.min(2.2, sw * 0.12), A = sbIn(S, c, 0, c), B = sbIn(S, 0, c, 0);
    sbRoof(b, s, A, mtTier(b, s, A, yb, k, fh, b.wall, b.mat, skin(1.2)), 0, b.wall); P = B; y = mtTier(b, s, B, yb, up, fh, b.wall, b.mat, skin(1.6));
  }
  sbRoof(b, s, P, y, 0, b.wall);
  // The crown.
  const Q = mtSquare(P, 0.7), [q] = towerSpan(Q), crown = Mi(13, 5), copper = [MT_COPPER, b.roof, gold][Mi(14, 3)], big = Math.min(1.5, Math.max(0.95, Math.min(sw, sd) / 9));
  const ribs = (T: SbRect, y0: number, h: number, k: number, over: number, c: number) => { for (const F of mtFaces(b, s, T)) for (let i = 0; i <= k; i++) sbBar(F, i ? F.L * i / k - (i === k ? 0.5 : 0.25) : 0.015, i === k ? F.L - 0.015 : F.L * i / k + (i ? 0.25 : 0.5), y0, y0 + h + (i && i < k ? over : 0), 0.3, c, 0, i && i < k ? "fetb" : "fet"); };
  if (crown === 0) {
    let T: SbRect = sbIn(P, 1, 1); for (let i = 0; i < 4; i++) { const [tw, td] = towerSpan(T), h = (2.2 + i * 0.7) * big; if (Math.min(tw, td) < 1.6) break; sbBlock(b, s, T.a0, T.a1, T.n0, T.n1, y, y + h, i % 2 ? pc : shade(b.wall, 0.94)); if (i < 3) ribs(T, y, h, 2, 0.8, i ? gold : pc); y += h; T = sbIn(T, td * 0.15, tw * 0.15); } sbMast(b, s, T, y, 7 * big);
  } else if (crown === 1) {
    const h = 6.5 * big; mtHouse(b, s, sbIn(P, 1.6, 1.6), y, h * 0.62, dark, SB_STEEL, 3); const T = sbIn(P, 0.35, 0.35);
    for (const F of mtFaces(b, s, T)) { const k = sbRound(F.L / 1.9, 3, 7); for (let i = 0; i <= k; i++) { const m = 0.3 + (F.L - 0.6) * i / k, c = Math.abs(i / k - 0.5); sbBar(F, m - 0.25, m + 0.25, y, y + h * (1.05 - c * 0.7), 0.05, pc, -1.1, "fetb"); } }
    sbMast(b, s, P, y + h * 0.6, h * 0.95);
  } else if (crown === 2) {
    mtHouse(b, s, Q, y, 2.6, pc, SB_THREE, 2); ribs(Q, y, 2.6, 2, 0.6, pc); const h = q * 1.15; sbHip(b, s, sbIn(Q, -0.25, -0.25), y + 2.6, h, copper, 0.14);
    for (const F of mtFaces(b, s, Q)) sbSlope(F, [q / 2 - 0.8, -h * 0.02, y + 2.6], [q / 2 + 0.8, -h * 0.02, y + 2.6], [q / 2 + 0.3, -q * 0.17, y + 2.6 + h * 0.42], [q / 2 - 0.3, -q * 0.17, y + 2.6 + h * 0.42], [0, 1, 0.3], shade(copper, 0.75));
    const L = mtSquare(P, 1.6 + q * 0.84); sbBlock(b, s, L.a0, L.a1, L.n0, L.n1, y + 2.6 + h, y + 4.8 + h, gold); sbMast(b, s, P, y + 4.8 + h, 5);
  } else if (crown === 3) {
    const F = sbFace(b, s, P, 0), [x0, z0] = sbPt(F, F.L / 2, -(P.n1 - P.n0) / 2), r = q * 0.36, h = 5.4 * big; sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + 2.2, pc); ribs(Q, y, 2.2, 3, 0.7, gold);
    const oct: MtPlan = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4; return [F.L / 2 + Math.cos(a) * r, -(P.n1 - P.n0) / 2 + Math.sin(a) * r] as const; }); mtWalls(F, oct, y + 2.2, y + 2.2 + h, gold, sbVar(FACADE.VICT_GRAND, 2), 9, 1, cell);
    s.cyl(x0, y + 2.4 + h, z0, r * 1.12, 0.5, gold, 8, 0, 0, Math.PI / 8); s.cone(x0, y + 2.65 + h + r * 0.75, z0, r * 0.98, r * 1.5, copper, 8, 0, Math.PI / 8); sbMast(b, s, P, y + 2.6 + h + r * 1.4, 4.5);
  } else {
    let T = Q, z = y; const metal = 0xaeb3b6;
    for (let i = 0; i < 3; i++) {
      const [tw] = towerSpan(T), h = tw * 0.62; if (tw < 1.5) break;
      sbBlock(b, s, T.a0, T.a1, T.n0, T.n1, z, z + 1.3, i ? metal : gold);
      for (const q2 of [0, 1]) mtBarrel(sbFace(b, s, T, q2), tw, z + 1.3, h, shade(metal, 0.86), metal);
      // (Pointed windows fan out round each arch.)
      for (const E of mtFaces(b, s, T, [0, 1, 2])) for (let j = 1; j < 4; j++) { const a = Math.PI * j / 4, at = (r: number, k: number): SbP3 => [tw / 2 + Math.cos(a + k) * r * tw / 2, 0.04, z + 1.3 + Math.sin(a + k) * r * h]; sbTri(E, at(0.9, 0), at(0.45, 0.28), at(0.45, -0.28), [0, 1, 0], 0x2f3c4a); }
      z += 1.3 + h * 0.6; T = sbIn(T, tw * 0.16, tw * 0.16);
    }
    sbMast(b, s, P, z, 9 * big, 0xc9cdd0);
  }
};

// ---- 1905 to 1931: the gothic skyscrapers ------------------------------------------------------------
// A slender tower in three parts: a base of pointed windows, a shaft of close-set shafts and sashes, and an arcade two
// storeys tall under its top. Its model picks the bays and what stands on it: a pierced parapet with pinnacles, a steep
// copper or slate roof with dormers, a spire, a gable to the street or a turret at one corner.
const mtGothicOffice: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 4.8, base = b.floors > 12 ? 2 : 1, cap = b.floors > 15 ? 3 : 2, shaft = b.floors - 1 - base - cap, cell = Math.floor(rnd() * 40), cream = b.trim;
  const y1 = SB_G + gh, y2 = y1 + base * 3.7, fh = sbStorey(3.5, y2, shaft + cap, MT_MAX - 16), y3 = y2 + shaft * fh, top = y3 + cap * fh, kind = w < 16 ? [0, 1, 2, 2, 0, 3, 1][Mi(1, 7)] : [0, 1, 4, 2, 3, 1, 4][Mi(1, 7)], bay = [2.5, 3.1, 4][Mi(2, 3)], pair = bay > 3.5 || M(3) < 0.35, stone = M(4) < 0.45 ? cream : shade(b.wall, 0.92), rib = M(5) < 0.5 ? cream : shade(b.wall, 1.1), cu = [MT_COPPER, MT_SLATE, MT_COPPER, b.roof][Mi(6, 4)], rec = 0.4, over = M(7) < 0.5;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, rec + 0.06); mtTier(b, s, R, y1, base, 3.7, b.wall, b.mat, () => {}, rec + 0.06); mtTier(b, s, R, y2, shaft, fh, b.wall, b.mat, () => {}, 0.2); mtTier(b, s, R, y3, cap, fh, b.wall, b.mat, () => {}, rec + 0.06);
  // A row of pointed windows from y0 to y4 between piers.
  const arcade = (F: SbFace, k: number, y0: number, y4: number, c: number, glass: SbCrop) => {
    const p = F.L / k, pw = Math.min(0.8, p * 0.24); sbBar(F, 0, F.L, y0, y0 + 0.5, 0, c, -rec, "ft");
    for (let i = 0; i < k; i++) {
      const t0 = p * i + (i ? pw / 2 : pw), t1 = p * (i + 1) - (i === k - 1 ? pw : pw / 2), m = (t0 + t1) / 2, rise = (t1 - t0) * 0.75, ys = y4 - 0.55 - rise;
      sbPic(F, t0, t1, -rec, y0 + 0.5, y4 - 0.5, glass, 0xffffff, cell + i); sbQ(F, m - 0.09, m + 0.09, -rec + 0.05, y0 + 0.5, ys + rise * 0.8, c);
      for (const e of [-1, 1]) { const x0 = e < 0 ? t0 : t1, x1 = x0 - e * (t1 - t0) * 0.16, o = 0; sbSlope(F, [x0, o, ys], [x1, o, ys + rise * 0.62], [x1, o, y4], [x0, o, y4], [0, 1, 0], c); sbSlope(F, [x1, o, ys + rise * 0.62], [m, o, ys + rise], [m, o, y4], [x1, o, y4], [0, 1, 0], c); }
    }
    for (let i = 0; i <= k; i++) { const t0 = i ? p * i - (i === k ? pw : pw / 2) : 0, t1 = i === k ? F.L : p * i + (i ? pw / 2 : pw); sbQ(F, t0, t1, 0, y0 + 0.5, y4, c); if (i) sbWall(F, t0, -rec, t0, 0, -1, 0, y0 + 0.5, y4, c); if (i < k) sbWall(F, t1, -rec, t1, 0, 1, 0, y0 + 0.5, y4, c); }
  };
  const open = sbOpen(b, R), win = sbVar(FACADE.VICT_SASH, 3);
  for (const q of open) {
    const F = sbFace(b, s, R, q), L = F.L, k = sbRound(L / bay, 2), kb = Math.max(2, Math.ceil(k / 2)), p = L / k, plain = !fr.includes(q);
    if (!plain) {
      sbBase(b, F, { y1, head: 3.75, pitch: L / kb, pier: 0.95, rec, c: stone, entry: "arch", hw: 1.5, sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop ? (i % 2 ? "oldshop" : "shop") : "tall") }); sbBar(F, 0, L, y1 - 0.15, y1 + 0.25, 0.18, cream);
      arcade(F, kb * Math.ceil(L / kb / ((y2 - y1) * 0.62)), y1 + 0.25, y2, stone, SB_STEEL); sbBar(F, 0, L, y2 - 0.12, y2 + 0.35, 0.3, cream);
    } else sbSkin(F, y1, y2, b.wall, b.mat);
    // The shaft: windows between shafts that run up it unbroken, and a slimmer one between each pair of sashes.
    sbSkin(F, y2, y3, b.wall, b.mat, -0.12);
    for (let i = 0; i < k; i++) { const t0 = p * i + 0.32, t1 = p * (i + 1) - 0.32, m = (t0 + t1) / 2; if (pair) { sbStrip(F, t0, m - 0.06, -0.1, y2, fh, shaft, win, 38, 90, shade(b.wall, 0.8), cell + i * 2); sbStrip(F, m + 0.06, t1, -0.1, y2, fh, shaft, win, 38, 90, shade(b.wall, 0.8), cell + i * 2 + 1); } else sbStrip(F, Math.max(t0, m - 0.95), Math.min(t1, m + 0.95), -0.1, y2, fh, shaft, win, 34, 94, shade(b.wall, 0.8), cell + i); }
    if (plain) { sbSkin(F, y3, top, b.wall, b.mat); sbTiled(F, 0, L, 0.02, y3, fh, cap, win, b.wall, k); continue; }
    mtPiers(F, k, 1, 0.42, 0.7, y2 + 0.35, y3 - 0.2, 0, 0.16, rib, "fe");
    for (const [t, e] of [[0.004, -1], [L - 0.004, 1]]) sbWall(F, t, -0.2, t, 0, e, 0, y2, y3, b.wall);
    sbBar(F, 0, L, y3 - 0.2, y3 + 0.35, 0.34, cream); arcade(F, kb > 3 && !pair ? kb : k > 6 ? kb : k, y3 + 0.35, top, M(8) < 0.6 ? cream : stone, over ? SB_THREE : SB_STEEL);
    sbCornice(F, top + 0.5, 0.9, kind === 0 ? 0.8 : 0.5, cream);
  }
  for (const q of [1, 2, 3]) if (!fr.includes(q)) { const F = sbFace(b, s, R, q); sbQ(F, 0, F.L, -0.025, top, top + 0.5, shade(b.wall, 0.85)); }   // (the cornice's height, on the sides without one)
  // (A pinnacle, its foot at y.)
  const pin = (F: SbFace, t: number, o: number, y: number, h: number, r = 0.42) => { const [x, z] = sbPt(F, t, o), c = shade(cream, 0.96); s.boxOpen(3, x, y + h * 0.2, z, r * 1.5, h * 0.4, r * 1.5, c); s.cone(x, y + h * 0.7, z, r, h * 0.6, c, 4, 0, Math.PI / 4); };
  const y = top + 0.5, F0 = sbFace(b, s, R, 0), kp = sbRound(w / 4.4, 2, 4), green = cu;
  const dormers = (F: SbFace, k: number, y0: number, h: number, set: number, taken = [0, 0]) => {   // (none stands in the stretch that a turret has taken)
    const r = Math.min(1.1, F.L / k * 0.32), m = Math.max(F.L * 0.16 + r + 0.1, F.L * 0.29 * (0.55 + r * 1.7 / h));   // (how near the hip one may stand and still end inside the roof)
    if (k > 1) k = Math.min(k, 1 + Math.max(0, Math.floor((F.L - 2 * m) / (2 * r + 0.3))));
    for (let i = 0; i < k; i++) { const t = k > 1 ? m + (F.L - 2 * m) * i / (k - 1) : F.L / 2, dn = -h * 0.42 - set; if (t + r + 0.2 > taken[0] && t - r - 0.2 < taken[1]) continue; mtFacet(F, [t - r, -set, y0], [t + r, -set, y0], [t + r, -set, y0 + h * 0.55], [t - r, -set, y0 + h * 0.55], [0, 1, 0], cream); sbPic(F, t - r * 0.6, t + r * 0.6, -set + 0.02, y0 + 0.35, y0 + h * 0.5, SB_ARCHED, cream, i); sbTri(F, [t - r - 0.1, -set + 0.01, y0 + h * 0.55], [t + r + 0.1, -set + 0.01, y0 + h * 0.55], [t, -set + 0.01, y0 + h * 0.55 + r * 1.7], [0, 1, 0], cream); for (const e of [-1, 1]) { sbSlope(F, [t + e * (r + 0.1), -set, y0 + h * 0.55], [t, -set, y0 + h * 0.55 + r * 1.7], [t, dn - 1, y0 + h * 0.55 + r * 1.7], [t + e * (r + 0.1), dn - 1, y0 + h * 0.55], [e, 0, 0.6], shade(green, 0.85)); sbWall(F, t + e * r, -set, t + e * r, dn, e, 0, y0, y0 + h * 0.55, shade(cream, 0.9)); }
    sbWall(F, t - r, dn, t + r, dn, 0, -1, y0, y0 + h * 0.55, shade(cream, 0.8)); sbTri(F, [t - r - 0.1, dn - 1, y0 + h * 0.55], [t + r + 0.1, dn - 1, y0 + h * 0.55], [t, dn - 1, y0 + h * 0.55 + r * 1.7], [0, -1, 0], shade(cream, 0.8)); sbFlat(F, t - r - 0.1, t + r + 0.1, dn - 1, dn, y0 + h * 0.55, shade(cream, 0.7), -1); } };
  const parapet = () => { for (const q of open) if (fr.includes(q)) { const F = sbFace(b, s, R, q), k = q ? 3 : kp; sbBar(F, 0, F.L, y, y + 0.75, 0.05, cream, -0.24, "ftb"); for (let i = 0; i <= k; i++) pin(F, Math.max(0.5, Math.min(F.L - 0.5, F.L * i / k)), -0.4, y, i % k ? 2.6 : 3.8); } };
  if (kind === 0) {   // a pierced parapet, its middle raised in a gable
    sbRoof(b, s, R, y - 0.02, 0.6, b.wall); parapet(); const c = w / 2, r = w * 0.17; sbSlope(F0, [c - r, 0.07, y], [c + r, 0.07, y], [c + r * 0.55, 0.07, y + 2.3], [c - r * 0.55, 0.07, y + 2.3], [0, 1, 0], cream); sbTri(F0, [c - r * 0.55, 0.07, y + 2.3], [c + r * 0.55, 0.07, y + 2.3], [c, 0.07, y + 4], [0, 1, 0], cream); sbPic(F0, c - r * 0.4, c + r * 0.4, 0.09, y + 0.5, y + 2.3, SB_ARCHED, cream); sbTri(F0, [c - r, 0.05, y], [c + r, 0.05, y], [c, 0.05, y + 4], [0, -1, 0], shade(cream, 0.8));
    sbRoofTop(b, s, sbIn(R, 1, 0.5), y, rnd, { house: true, tank: true });
  } else if (kind === 1 || kind === 4) {   // a steep roof cut off flat, with dormers
    const h = Math.min(9, Math.min(w, d) * 0.62) * (kind === 4 ? 0.8 : 1), T = sbIn(R, 0.5, 0.35); sbFlat(F0, 0, w, -d, 0, y, b.roof); sbHip(b, s, T, y, h, green, 0.42);
    const right = b.flank[1] === "street" || (b.flank[0] !== "street" && b.door < (R.a0 + R.a1) / 2), tw = Math.min(5.4, w * 0.3), T2: SbRect = { a0: right ? R.a1 - tw - 0.05 : R.a0 + 0.05, a1: right ? R.a1 - 0.05 : R.a0 + tw + 0.05, n0: R.n0 + 0.02, n1: R.n0 + tw + 0.02 };
    for (const q of open) if (q !== 3) { const F = sbFace(b, s, T, q); dormers(F, q ? 2 : kp, y, h, 0.35, kind !== 4 ? [0, 0] : q === 0 ? [T2.a0 - T.a0, T2.a1 - T.a0] : q === (right ? 2 : 1) ? [0, T2.n1 - T.n0] : [0, 0]); }
    for (const e of [0, 1]) pin(F0, e ? w - 0.6 : 0.6, -0.6, y, 3.4); const C = sbIn(T, h * 0.3 + d * 0.08, w * 0.31); sbBlock(b, s, C.a0, C.a1, C.n0, C.n1, y + h * 0.7, y + h + 0.5, shade(green, 0.8));
    if (kind === 4) {   // a turret on the corner, or at the end away from the door
      const th = 7.6;
      sbBlock(b, s, T2.a0, T2.a1, T2.n0, T2.n1, y, y + th, stone); for (const F of mtFaces(b, s, T2)) for (const i of [0, 1]) sbPic(F, F.L * (0.14 + 0.4 * i), F.L * (0.46 + 0.4 * i), 0.03, y + 1.4, y + th - 1, SB_ARCHED, stone, i);
      sbBlock(b, s, T2.a0 - 0.01, T2.a1 + 0.01, T2.n0 - 0.2, T2.n1 + 0.2, y + th, y + th + 0.5, cream); sbHip(b, s, T2, y + th + 0.5, tw * 1.9, green); const G = sbFace(b, s, T2, 0); for (const [t, o] of [[0.45, -0.45], [tw - 0.45, -0.45], [0.45, 0.45 - tw], [tw - 0.45, 0.45 - tw]]) pin(G, t, o, y + th + 0.5, 3);
    }
  } else if (kind === 2) {   // a spire
    const Q = mtSquare(R, 1.2), [q] = towerSpan(Q); sbRoof(b, s, R, y - 0.02, 0, b.wall); parapet(); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, y, y + 4.4, stone); for (const F of mtFaces(b, s, Q)) { const k = sbRound(q / 2, 2, 4); for (let i = 0; i < k; i++) sbPic(F, q * (i + 0.2) / k, q * (i + 0.8) / k, 0.03, y + 1, y + 3.9, SB_ARCHED, stone, i); sbBar(F, 0, q, y + 4.1, y + 4.6, 0.16, cream, 0, "ftu"); }
    const G = sbFace(b, s, Q, 0), h = Math.min(15, q * 1.45); sbHip(b, s, Q, y + 4.6, h * 0.42, green, 0.62); const U = sbIn(Q, q * 0.19, q * 0.19); sbHip(b, s, U, y + 4.6 + h * 0.42, h * 0.6, green, 0.06); for (const [t, o] of [[0.4, -0.4], [q - 0.4, -0.4], [0.4, 0.4 - q], [q - 0.4, 0.4 - q]]) pin(G, t, o, y + 4.6, 3.6, 0.5);
    dormers(sbFace(b, s, sbIn(Q, 0.3, 0), 0), 1, y + 4.6, h * 0.42, 0.1);
  } else {   // a gable to the street
    const h = Math.min(11, w * 0.82), T: SbRect = { ...R, n0: R.n0 + 0.3, a0: R.a0 + 0.02, a1: R.a1 - 0.02 }; sbVault(b, s, T, y, h, green, stone, false); const steps = 5, c = w / 2;
    for (let i = 0; i < steps; i++) { const r = (w / 2 - 0.02) * (1 - i / steps), z0 = y + h * i / steps; sbQ(F0, c - r, c + r, -0.05, z0, z0 + h / steps + 0.7, stone); sbWall(F0, c - r, -0.35, c + r, -0.35, 0, -1, z0, z0 + h / steps + 0.7, shade(stone, 0.8)); for (const e of [-1, 1]) { sbWall(F0, c + e * r, -0.35, c + e * r, -0.05, e, 0, z0, z0 + h / steps + 0.7, stone); sbFlat(F0, Math.min(c + e * r, c + e * r * (1 - 1 / (steps - i))), Math.max(c + e * r, c + e * r * (1 - 1 / (steps - i))), -0.35, -0.05, z0 + h / steps + 0.7, cream); } }
    const k = w > 13 ? 3 : 2; for (let i = 0; i < k; i++) { const m = c + (i - (k - 1) / 2) * w * 0.2; sbPic(F0, m - w * 0.07, m + w * 0.07, -0.03, y + 0.8, y + h * 0.42, SB_ARCHED, stone, i); } sbPic(F0, c - w * 0.07, c + w * 0.07, -0.03, y + h * 0.5, y + h * 0.76, SB_ARCHED, stone, 7); pin(F0, c, -0.2, y + h + 0.6, 3);
  }
};

// ---- 1950 to 1968: the slab off its podium -----------------------------------------------------------
// A thin slab of glass and coloured panels standing to one side of a two-storey podium, which has the whole lot, on posts
// over a recessed glass front or on a glass base. Its model picks the slab end-on to the street or along it, its panels and its posts.
const mtLeverSlab: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 4.5, y1 = SB_G + gh, y2 = y1 + 4, posts = M(1) < 0.65, rec = posts ? 2.3 : 0.3, n = b.floors - 2, waist = M(2) < 0.6 ? 2.6 : 0, fh = sbStorey(3.45, y2 + waist, n, MT_MAX - 5), top = y2 + waist + n * fh, cell = Math.floor(rnd() * 40);
  const metal = [0xc4c9ca, 0xb8b4a4, 0x4a4f52][Mi(3, 3)], panel = [0x2f6f68, 0x3a5f86, 0x6f9a8c, lerpColor(b.accent, 0x6c7a80, 0.35), shade(b.wall, 1.1)][Mi(4, 5)], solid = b.mat === "metal" ? 0xc9c8c0 : shade(b.wall, 1.05), along = w > 24 && M(5) < 0.42;
  sbGround(b, s, R, SB_G, y1, shade(b.wall, 0.7), fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); if (posts) mtArcade(b, F, { y1, head: gh - 0.4, pitch: 5.6, pw: 0.42, rec, c: metal, post: M(13) < 0.5 ? metal : solid }); else sbBase(b, F, { y1, head: gh - 0.35, pitch: 4.4, pier: 0.16, rec, c: shade(metal, 0.8), entry: "glass", hw: 1.7, sign: b.shop > 0, mat: "metal", fill: (i) => (b.shop && i % 2 ? "shop" : "lobby") }); }
  // The podium's upper floor: one long ribbon in a pale frame.
  const v = Mi(6, 4);
  mtTier(b, s, R, y1, 1, y2 - y1, solid, b.mat, (F, y0) => { sbQ(F, 0, F.L, 0, y0, y2 + 0.5, F.which === 3 ? solid : metal); sbWall(F, 0, -0.015, F.L, -0.015, 0, -1, y2, y2 + 0.5, shade(solid, 0.85)); if (F.which !== 3) sbQ(F, 0.35, F.L - 0.35, 0.02, y0 + 0.6, y2 - 0.35, panel, sbVar(FACADE.OFFICE, v), cell, sbRound(F.L / 2, 2), 0, 1); });
  sbRoof(b, s, R, y2, 0, solid);
  // The slab.
  const flip = b.flank[1] === "street" ? false : b.flank[0] === "street" ? true : M(7) < 0.5, sw = Math.max(8, w * (0.36 + 0.12 * M(8))), inset = M(9) < 0.5 ? 0.02 : 1.3;
  const T: SbRect = along ? { a0: R.a0 + (flip ? 1.3 : w * 0.16), a1: R.a1 - (flip ? w * 0.16 : 1.3), n0: R.n1 - Math.min(9, d - 5) - 0.6, n1: R.n1 - 0.6 } : flip ? { a0: R.a1 - inset - sw, a1: R.a1 - inset, n0: R.n0 + 1, n1: R.n1 - 0.6 } : { a0: R.a0 + inset, a1: R.a0 + inset + sw, n0: R.n0 + 1, n1: R.n1 - 0.6 };
  const blank = along ? [1, 2] : M(10) < 0.25 ? [0] : [], y0 = y2 + waist;
  if (waist) { const C = sbIn(T, 1.4, along ? 1.4 : 1.1, 1.4); mtTier(b, s, C, y2, 1, waist, SB_DARK, b.mat, (F) => sbPic(F, 0, F.L, 0, y2, y0, SB_GLASS, 0xffffff, cell + F.which)); const F = sbFace(b, s, T, 0), k = sbRound(F.L / 5, 1); for (let i = 0; i <= k; i++) sbBlock(b, s, T.a0 + 0.35 + (F.L - 1.1) * i / k, T.a0 + 0.75 + (F.L - 1.1) * i / k, T.n0 + 0.3, T.n0 + 0.7, y2, y0, metal); sbFlat(F, 0, F.L, -(T.n1 - T.n0), 0, y0, 0x8f918c, -1); }
  mtTier(b, s, T, y0, n, fh, solid, b.mat, (F) => {
    const L = F.L, k = sbRound(L / 1.75, 2);
    if (blank.includes(F.which)) { sbSkin(F, y0, top + 1.6, solid, "concrete"); if (!F.which || M(11) < 0.6) sbStrip(F, L * 0.36, L * 0.64, 0.02, y0, fh, n, sbVar(FACADE.OFFICE, v), 6, 122, panel, cell); return; }
    sbTiled(F, 0, L, 0, y0, fh, n, sbVar(FACADE.RIBBON, v), panel, k >> 1 || 1, cell + F.which * 13);
    if (F.which !== 3) mtPiers(F, k, Math.max(2, Math.ceil(k / 9)), 0.13, 0.22, y0, top, 1.5, 0.15, metal, "f");
    sbQ(F, 0, L, 0.02, top, top + 1.6, metal); sbQ(F, 0.6, L - 0.6, 0.03, top + 0.4, top + 1.3, shade(metal, 0.6)); sbQ(F, 0, L, 0.025, y0 - 0.05, y0 + 0.3, metal);
  });
  for (const q of [0, 1, 2, 3]) if (!sbOpen(b, T).includes(q)) { const F = sbFace(b, s, T, q); sbQ(F, 0, F.L, -0.025, top, top + 1.58, shade(solid, 0.9)); }   // (the parapet over a party wall)
  sbRoof(b, s, T, top + 1.58, 0, solid); const [tw, td] = towerSpan(T); sbBlock(b, s, T.a0 + tw * 0.2, T.a0 + tw * 0.65, T.n0 + td * 0.3, T.n1 - td * 0.15, top + 1.58, top + 4.6, shade(solid, 0.8));
  // The garden on the podium's roof.
  const F = sbFace(b, s, R, 0), g0 = along ? 1.2 : flip ? 1.2 : T.a1 - R.a0 + 1.4, g1 = along ? w - 1.2 : flip ? T.a0 - R.a0 - 1.4 : w - 1.2;
  if (g1 - g0 > 3) { sbBlock(b, s, R.a0 + g0, R.a0 + g1, R.n0 + 1, R.n0 + 2.2, y2, y2 + 1, MT_LEAF); if (M(12) < 0.6) for (const f of [0.25, 0.7]) mtTree(b, s, F, g0 + (g1 - g0) * f, along ? -3 : -4.4, y2, 3.6); }
};

// ---- 1961 to 1978: the slab behind its plaza ---------------------------------------------------------
// The lobby on the pavement round the door, which the crews walk to, before a tower set back from it: a glass box, or a roof on
// two walls. Its box is W, `lh` tall.
function mtPavilion(b: Building, s: Batch, W: SbRect, lh: number, c: number, roof: number) {
  const own = entryOf(b), y = SB_G + lh; sbGround(b, s, W, SB_G, y, c, [0, 1, 2], 0.06);
  for (const q of [0, 1, 2]) {
    const F = sbFace(b, s, W, q);
    if (!q && own) { sbOwnEntry(b, F, 0, F.L, y, c, "plain"); for (const [t0, t1] of [[0.18, own.keep[0] - F.a - 0.05], [own.keep[1] - F.a + 0.05, F.L - 0.18]]) if (t1 - t0 > 0.35) sbPic(F, t0, t1, 0.012, SB_G + 0.12, y - 0.4, SB_GLASS, 0xffffff, 2); continue; }
    sbQ(F, 0, F.L, 0, SB_G, y, c); if (q || !own) sbPic(F, 0.18, F.L - 0.18, 0.012, SB_G + 0.12, y - 0.4, SB_GLASS, 0xffffff, q); if (!q) sbEntry(b, F, b.door - W.a0, "plain", y);
  }
  const F = sbFace(b, s, W, 0), D = W.n1 - W.n0; sbFlat(F, 0, F.L, -D, 0, y, roof);
}
// A dark or a pale slab well back from the street behind a paved plaza, with a glass pavilion or a covered way out to the pavement.
// Its model picks its skin (bronze mullions, travertine piers, a deep concrete grid or a slab with blank ends) and what
// stands in the plaza.
const mtPlazaSlab: SbDraw = (b, g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, set = Math.max(3.4, Math.min(6, d - 8.5, 3.6 + M(1) * 3)), gh = 6.4, y1 = SB_G + gh, n = b.floors - 2, fh = sbStorey(3.6, y1, n, MT_MAX - 5), top = y1 + n * fh, cell = Math.floor(rnd() * 40), kind = b.mat === "metal" ? Mi(2, 2) * 3 : b.mat === "concrete" ? 2 - Mi(2, 2) : 1 + Mi(2, 2);
  const pave = [0xb8b1a2, 0x9c958c, 0xc9c0ae][Mi(3, 3)], stone = kind === 1 ? lerpColor(b.wall, 0xe2dac6, 0.6) : kind === 2 ? lerpColor(b.wall, 0xb9b3a6, 0.4) : MT_BRONZE, glass = [MT_BRONZE, 0x2a2f33, 0x3d342a][Mi(4, 3)];
  const T = mtIn(b, R, set, 0.6, Math.max(1.3, w * (0.04 + 0.05 * M(5)))), [tw, td] = towerSpan(T), core = sbIn(T, 1.9, 1.6, 0.6);
  sbBody(b, s, core, SB_G, y1, SB_DARK, [0, 1, 2, 3]); for (const q of [0, 1, 2, 3]) { const F = sbFace(b, s, core, q); sbTiled(F, 0, F.L, 0, SB_G, gh, 1, sbVar(FACADE.LOBBY, 2 * Mi(6, 2)), 0xffffff, sbRound(F.L / 4, 1), q); }
  const every = kind === 1 ? 2.3 : kind === 2 ? 3 : 1.7;
  mtTier(b, s, T, y1, n, fh, stone, b.mat, (F) => {
    const L = F.L, side = F.which === 1 || F.which === 2, k = sbRound(L / every, 2);
    if (kind === 3 && side) { sbSkin(F, y1, top + 2, stone, "concrete"); sbQ(F, L * 0.44, L * 0.56, 0.02, y1, top, shade(stone, 0.6)); return; }
    if (kind === 0 || kind === 3) { sbTiled(F, 0, L, 0, y1, fh, n, sbVar(FACADE.DECO, 0), glass, k, cell + F.which * 9); if (F.which !== 3) mtPiers(F, k, side ? 2 : 1, 0.2, 0.5, y1, top, 2, 0.24, shade(glass, 1.5), "fe"); }
    else if (kind === 1) { sbTiled(F, 0, L, 0, y1, fh, n, sbVar(FACADE.CURTAIN, 2), glass, k, cell + F.which * 9); if (F.which !== 3) mtPiers(F, k, side ? 2 : 1, 0.95, 1.2, y1, top, 2, 0.42, stone, "fe"); else sbTiled(F, 0, L, 0.02, y1, fh, n, sbVar(FACADE.BRUTALIST, 1), stone, k); }
    else { sbTiled(F, 0, L, 0, y1, fh, n, sbVar(FACADE.CURTAIN, 0), 0xffffff, k, cell + F.which * 9); if (F.which !== 3) { mtPiers(F, k, 1, 0.42, 0.6, y1, top, 0, 0.5, stone, "fe"); for (let f = 0; f <= n; f++) { const y = y1 + f * fh; sbBar(F, 0.02, L - 0.02, y - 0.35, y + 0.5, 0.45, shade(stone, 0.96), 0, side && f ? "f" : "ftu"); } } else sbTiled(F, 0, L, 0.02, y1, fh, n, sbVar(FACADE.BRUTALIST, 0), stone, k); }
    if (kind !== 2) { sbQ(F, 0, L, 0.03, y1 - 0.02, y1 + 0.6, stone); sbQ(F, 0, L, 0.05, top, top + 2, kind === 1 ? stone : SB_DARK); } else sbQ(F, 0, L, 0.05, top, top + 1.5, stone);
  });
  { const F = sbFace(b, s, T, 0), k = kind === 2 ? 3 : sbRound(tw / 6, 3, 6); sbFlat(F, 0, tw, -td, 0, y1, shade(stone, 0.9), -1); for (let i = 0; i <= k; i++) { const t = 0.02 + (tw - 1.04) * i / k; for (const o of [0.1, td - 1.2]) if (o < 1 || i % k === 0) sbBlock(b, s, T.a0 + t, T.a0 + t + 1, T.n0 + o, T.n0 + o + 1, SB_G, y1, kind === 1 || kind === 2 ? stone : shade(glass, 1.2)); } }
  const yr = top + (kind === 2 ? 1.5 : 2) - 0.02; sbRoof(b, s, T, yr, 0, stone); if (M(7) < 0.6) sbBlock(b, s, T.a0 + tw * 0.16, T.a1 - tw * 0.16, T.n0 + 1.6, T.n1 - 1.6, yr, yr + 3, kind === 1 ? stone : SB_DARK);
  // The way in: a pavilion on the pavement, and a covered way from it to the lobby.
  const E = entryOf(b), D = b.door - R.a0, lw = Math.max(5, E ? E.keep[1] - E.keep[0] + 1.6 : 0) + M(8) * 1.6, l0 = Math.max(0.02, Math.min(w - lw - 0.02, D - lw / 2)), short = M(9) < 0.45 && set > 4.4, frame = kind === 1 || kind === 2 ? stone : shade(glass, 1.25);
  const W: SbRect = { a0: R.a0 + l0, a1: R.a0 + l0 + lw, n0: R.n0, n1: short ? R.n0 + 2.6 : core.n0 }; mtPavilion(b, s, W, 3.5, frame, shade(frame, 0.85));
  if (short) { sbBlock(b, s, W.a0 + 0.7, W.a1 - 0.7, W.n1 - 0.4, core.n0, SB_G + 3.02, SB_G + 3.3, frame); for (const a of [W.a0 + 0.9, W.a1 - 1.05]) sbBlock(b, s, a, a + 0.15, T.n0 - 0.4, T.n0 - 0.25, SB_G, SB_G + 3.02, frame); }
  mtPave(b, g, R, T.n1, pave);
  // The plaza: what stands in it either side of the pavilion, the larger side first.
  const F = sbFace(b, s, R, 0), sides = [[0.8, l0 - 1], [l0 + lw + 1, w - 0.8]].filter(([p, q]) => q - p > 2.4).sort((p, q) => q[1] - q[0] - p[1] + p[0]), mid = -set * 0.52, art = Mi(10, 5), wall = kind === 1 || kind === 2 ? shade(stone, 0.95) : 0x8d8a84;
  sides.forEach(([p, q], i) => {
    const m = (p + q) / 2, [x, z] = sbPt(F, m, mid), y = SB_G + 0.02;
    if (!i && art === 0) { s.boxR(x, y + 1.9, z, 2.1, 2.1, 2.1, 0xb8321f, 0.62, 0.4, 0.62); }   // a cube on its corner
    else if (!i && art === 1) { for (const [e, o] of [[-1, 0], [1, 0.3], [0.1, -0.9]]) mtFacet(F, [m + e * 1.7, mid + o, y], [m + e * 1.2, mid + o, y], [m + 0.15, mid, y + 4.4], [m - 0.25, mid, y + 3.2], [0, 1, 0], 0xc23a22); for (const [e, o] of [[-1, 0], [1, 0.3], [0.1, -0.9]]) mtFacet(F, [m + e * 1.7, mid + o - 0.02, y], [m + e * 1.2, mid + o - 0.02, y], [m + 0.15, mid - 0.02, y + 4.4], [m - 0.25, mid - 0.02, y + 3.2], [0, -1, 0], 0x8c2818); }   // a stabile on three legs
    else if (!i && art === 2) { s.boxR(x, y + 2.3, z, 0.55, 4.4, 0.55, 0xb08a4a, 0.2, b.model, 0.3); s.boxR(x, y + 2.4, z, 0.5, 3.4, 0.5, 0x8e6c38, -0.45, b.model + 1, -0.4); s.boxR(x, y + 3.6, z, 0.45, 2.6, 0.45, 0xc9a45c, 1.2, b.model + 2, 0.3); }
    else if (!i && art === 3) { sbBlock(b, s, R.a0 + p, R.a0 + q, R.n0 - mid - 1, R.n0 - mid + 1, SB_G, y + 0.42, wall); sbFlat(F, p + 0.3, q - 0.3, mid - 0.7, mid + 0.7, y + 0.44, 0x4f8fa6); }   // a pool
    else { sbBlock(b, s, R.a0 + p, R.a0 + q, R.n0 - mid - 0.9, R.n0 - mid + 0.7, SB_G, y + 0.5, wall); sbBlock(b, s, R.a0 + p + 0.2, R.a0 + q - 0.2, R.n0 - mid - 0.7, R.n0 - mid + 0.5, y + 0.5, y + 0.85, MT_LEAF); const k = sbRound((q - p) / 3.6, 1, 3); for (let j = 0; j < k; j++) mtTree(b, s, F, p + (q - p) * (j + 0.5) / k, mid + 0.1, y + 0.5, 4.2); }
    // (A low wall to sit on along the pavement.)
    if (M(11) < 0.6 && i) sbBlock(b, s, R.a0 + p, R.a0 + q, R.n0 + 0.1, R.n0 + 0.5, SB_G, SB_G + 0.5, wall);
  });
};

// ---- 1978 to 1994: the cut shafts -------------------------------------------------------------------
// Bands of granite and mirror glass over an arcade on the pavement. Its model picks how the shaft is cut: sliced to a slope
// towards the street or across it, notched at a corner, chamfered at all four or bowed at the front.
const mtSlipTower: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 6.2, y1 = SB_G + gh, pf = Mi(1, 3), n = b.floors - 2 - pf, fh = sbStorey(3.6, y1, n + pf, MT_MAX - 2), rec = 2.1, cell = Math.floor(rnd() * 40), flip = M(2) < 0.5;
  const stone = b.wall, two = M(3) < 0.5 ? b.trim : shade(b.wall, 0.7), look = Mi(4, 4), v = Mi(5, 4), tile = [sbVar(FACADE.RIBBON, v), sbVar(FACADE.RIBBON, v), sbVar(FACADE.OFFICE, v), sbVar(FACADE.CURTAIN, [0, 1, 3, 3][v])][look], bay = [5, 5, 2.4, 3][look], every = look === 3 ? 3 : look === 1 ? 5 : 0, mirror = [0x34506e, 0x2f5a5a, 0x3d4a58][Mi(6, 3)];
  sbGround(b, s, R, SB_G, y1, shade(b.wall, 0.6), fr, rec + 0.06);
  for (const q of fr) { const F = sbFace(b, s, R, q); mtArcade(b, F, { y1, head: gh - 1.1, pitch: 4.8, pw: 0.95, rec, c: M(7) < 0.5 ? two : stone, post: M(7) < 0.5 ? two : stone, arch: M(8) < 0.4 }); }
  const yb = pf ? mtTier(b, s, R, y1, pf, fh, stone, b.mat, (F, y0) => sbTiled(F, 0, F.L, 0, y0, fh, pf, tile, stone, sbRound(F.L / bay, 2), cell + F.which * 7)) : y1; sbRoof(b, s, R, yb, 0, stone);
  for (const q of fr) sbBar(sbFace(b, s, R, q), 0, q ? d : w, yb - 0.3, yb + 0.5, 0.12, two, -0.2, "fetub");
  const T = mtIn(b, R, 0.5 + M(9) * 1.2, 0.8, Math.max(1.25, w * 0.05)), [tw, td] = towerSpan(T), F = sbFace(b, s, T, 0), rect: MtPlan = [[0, 0], [tw, 0], [tw, -td], [0, -td]], kind = Mi(10, 5);
  // A length of shaft on a plan: its glass and stone, and the stone bands on it, a little proud.
  const shaft = (P: MtPlan, y0: number, m: number) => {
    mtWalls(F, P, y0, y0 + m * fh, look === 3 ? 0xffffff : stone, tile, bay, m, cell); const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length, Q = P.map(([t, o]) => [t + Math.sign(t - mt) * 0.03, o + Math.sign(o - mo) * 0.03] as const);
    if (every) for (let f = every; f < m; f += every) mtWalls(F, Q, y0 + f * fh - 0.5, y0 + f * fh + 0.6, two);
    mtWalls(F, Q, y0 + m * fh - 0.4, y0 + m * fh + 0.02, two);
  };
  const solid = (Q: SbRect, y0: number, y2: number) => sbBody(b, s, Q, y0, y2, SB_DARK, [0, 1, 2, 3], 0.12), top = yb + n * fh;
  if (kind < 2) {   // sliced: a slope of glass from `lo` up to the top, over the depth or over the width
    const deep = kind === 0, k = sbRound((deep ? td * 1.05 : tw * 0.62) / fh, 2, Math.floor(n * 0.45)), lo = yb + (n - k) * fh, h = k * fh; solid(T, yb, lo); shaft(rect, yb, n - k);
    const pt = (u: number, x: number): [number, number] => (deep ? [x * tw, -u * td] : [flip ? u * tw : tw - u * tw, -x * td]), at = (u: number, x: number, y: number): SbP3 => { const [t, o] = pt(u, x); return [t, o, y]; }, hint = (u: number, x: number, y: number): SbP3 => { const p = pt(u, x), z = pt(0, 0); return [p[0] - z[0], p[1] - z[1], y]; };
    const face = Math.round((deep ? tw : td) / 1.8); mtFacet(F, at(0, 0, lo), at(0, 1, lo), at(1, 1, top), at(1, 0, top), hint(-0.5, 0, 8), 0xffffff, sbVar(FACADE.CURTAIN, [0, 3][Mi(11, 2)]), face, k * 1.4);
    mtFacet(F, at(1, 0, lo), at(1, 1, lo), at(1, 1, top), at(1, 0, top), hint(1, 0, 0), stone, tile, sbRound((deep ? tw : td) / bay, 1), k);
    for (const x of [0, 1]) {   // its two sides, with the storeys' windows as far as the slope lets them run
      const e = x ? 0.02 / (deep ? tw : td) : -0.02 / (deep ? tw : td); mtFacet(F, at(0, x, lo), at(1, x, lo), at(1, x, top), at(0, x, lo + 0.01), hint(0, x ? 1 : -1, 0), stone);
      for (let f = 0; f < k; f++) { const u = (f + 1.15) / k; if (u < 0.93) { const y = lo + f * fh + fh * 0.28; mtFacet(F, at(u, x + e, y), at(0.985, x + e, y), at(0.985, x + e, y + fh * 0.5), at(u, x + e, y + fh * 0.5), hint(0, x ? 1 : -1, 0), mirror); } }
    }
    const rim = 0.5; for (const x of [0, 1]) mtFacet(F, at(0, x - (x ? rim / tw : 0), lo + 0.06), at(0, x + (x ? 0 : rim / tw), lo + 0.06), at(1, x + (x ? 0 : rim / tw), top + 0.06), at(1, x - (x ? rim / tw : 0), top + 0.06), hint(-0.5, 0, 8), two);   // (a stone edge down each side of the slope)
  } else if (kind === 2) {   // a corner notched away, deeper at each of three heights
    const c0 = Math.min(tw, td) * 0.145, C = (j: number) => c0 * j, L = (c: number): MtPlan => (c ? (flip ? [[c, -c], [c, 0], [tw, 0], [tw, -td], [0, -td], [0, -c]] : [[tw - c, -c], [tw, -c], [tw, -td], [0, -td], [0, 0], [tw - c, 0]]) : rect), cut = [0, 0.5 + 0.1 * M(12), 0.7 + 0.06 * M(12), 0.87, 1].map((f) => Math.round(n * f));
    for (let j = 0; j < 4; j++) { const c = C(j); if (cut[j + 1] > cut[j]) { solid(flip ? { ...T, a0: T.a0 + c } : { ...T, a1: T.a1 - c }, yb + cut[j] * fh, yb + cut[j + 1] * fh); if (c) solid({ ...T, n0: T.n0 + c }, yb + cut[j] * fh, yb + cut[j + 1] * fh); shaft(L(c), yb + cut[j] * fh, cut[j + 1] - cut[j]); mtCap(F, L(c), yb + cut[j + 1] * fh, b.roof); } }
    mtWalls(F, L(C(3)), top, top + 1.5, two); mtCap(F, L(C(3)), top + 1.5, b.roof);
  } else {   // chamfered corners, or a bowed front
    const c = Math.min(3.4, Math.min(tw, td) * 0.24), oct = (x: number, k = c): MtPlan => [[x + k, -x], [tw - x - k, -x], [tw - x, -x - k], [tw - x, -td + x + k], [tw - x - k, -td + x], [x + k, -td + x], [x, -td + x + k], [x, -x - k]], bow = Math.min(3, td * 0.24), curve = (x: number): MtPlan => [...Array.from({ length: 8 }, (_, i) => { const f = i / 7, e = 2 * f - 1; return [x + (tw - 2 * x) * f, -x - bow * e * e] as const; }), [tw - x, -td + x], [x, -td + x]];
    const plan = kind === 3 ? oct : curve; solid(kind === 3 ? sbIn(T, 0.05, c) : { ...T, n0: T.n0 + bow }, yb, top); if (kind === 3) solid(sbIn(T, c, 0.05, c), yb, top); shaft(plan(0), yb, n); mtCap(F, plan(0), top, b.roof);
    if (kind === 3) { let y = top; for (let i = 1; i < 4; i++) { const h = [0, 2.6, 2.2, 3.2][i], x = i * c * 0.42, P = oct(x, Math.min(c, td / 2 - x - 0.02)); if (tw - 2 * i * c * 0.42 - 2 * c < 0.6) break; mtWalls(F, P, y, y + h, i % 2 ? mirror : two); mtCap(F, P, y + h, i === 3 ? two : b.roof); y += h; } }
    else { const m = tw * (0.3 + 0.1 * M(12)); mtWalls(F, plan(0), top, top + 1.6, two); mtCap(F, plan(0), top + 1.6, b.roof); const Q = sbIn(T, bow + 1, m * 0.4, 1.5); sbBlock(b, s, Q.a0, Q.a1, Q.n0, Q.n1, top + 1.6, top + 5.4, mirror); }
  }
};

// ---- 1969 to 1990: the towers over a theatre ---------------------------------------------------------
// An office or a hotel slab over the broad, nearly blank box that holds a playhouse, standing clear of it on posts over a
// dark storey. The box's front is flat and its ground floor plain, since the theatre's signs hang there (city-metro/
// src_world/designs/dress/metro-midtown.ts midFront). Its model picks the box's panels and the slab: a sawtooth of angled windows, ribbons
// round curved corners, two slabs of different heights or a frame of broad concrete piers.
const mtTheatreTower: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), g1 = SB_G + 4.35, py = SB_G + 12.2 + Mi(1, 4) * 0.9, waist = 3.6, y2 = py + waist, n = b.floors - 4, fh = sbStorey(3.3 + M(2) * 0.3, y2, n, MT_MAX - 5), top = y2 + n * fh, cell = Math.floor(rnd() * 40), pod = M(3) < 0.5 ? b.wall : lerpColor(b.wall, b.trim, 0.6), wall = M(4) < 0.6 ? b.wall : shade(b.wall, 1.15), face = Mi(5, 4);
  sbGround(b, s, R, SB_G, g1, SB_DARK, fr, 0.36); sbBody(b, s, R, g1, py, pod, fr, 0.06);
  for (const q of fr) {
    const F = sbFace(b, s, R, q), L = F.L; sbBase(b, F, { y1: g1, head: 3.8, pitch: 4.2, pier: 0.5, rec: 0.3, c: shade(pod, 0.42), entry: "plain", hw: 1.5, mat: "metal", fill: () => "lobby" });
    sbSkin(F, g1, py, pod, "concrete"); const y0 = SB_G + 5.1, h = py - y0;
    if (face === 0) { const k = sbRound(L / 1.5, 6, 26); for (let i = 0; i < k; i++) sbQ(F, L * (i + 0.3) / k, L * (i + 0.7) / k, 0.025, y0, py - 0.9, shade(pod, 0.82)); }   // fluted
    else if (face === 1) { const k = sbRound(L / 4, 3, 10); for (let i = 0; i < k; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) sbQ(F, L * i / k + 0.03, L * (i + 1) / k - 0.03, 0.02, y0 + h * j / 2, y0 + h * (j + 1) / 2 - 0.06, shade(pod, 0.88)); }   // chequered
    else if (face === 2) for (let j = 0; j < 4; j++) sbQ(F, 0.02, L - 0.02, 0.02, y0 + h * j / 4, y0 + h * (j + 0.5) / 4, shade(pod, 0.86));   // banded
    else { sbTiled(F, 1, L - 1, 0.02, y0 + 0.4, h - 1.6, 1, sbVar(FACADE.CURTAIN, 3), 0xffffff, sbRound(L / 3.4, 3), cell); }   // a dark glass foyer
  }
  for (const q of [1, 2]) if (b.flank[q - 1] !== "street") mtParty(b, sbFace(b, s, R, q), g1, 2, (py - g1) / 2, pod, "concrete");
  sbRoof(b, s, R, py, 0.9, shade(pod, 0.9));
  const T = mtIn(b, R, Math.min(4, 1.8 + M(6) * 2.4, d - 9.5), 1, Math.max(1.4, w * (0.05 + 0.05 * M(7)))), [tw, td] = towerSpan(T), C = sbIn(T, 1.8, 2, 0.8), form = Mi(8, 4), flip = M(9) < 0.5, F = sbFace(b, s, T, 0);
  mtTier(b, s, C, py, 1, waist, SB_DARK, b.mat, (E) => sbTiled(E, 0, E.L, 0, py, waist, 1, sbVar(FACADE.CURTAIN, 3), 0xffffff, sbRound(E.L / 4, 1), cell));
  const posts = sbRound(tw / 6.5, 2, 6); const past = form === 2 ? tw * (0.5 + (M(11) - 0.5) * 0.14) : flip ? tw : 0;   // (of two slabs, the one in front stands on them)
  for (let i = 0; i <= posts; i++) if (flip ? (tw - 1.5) * i / posts + 1.2 < past + 0.01 || past === tw : (tw - 1.5) * i / posts + 0.3 > past) sbBlock(b, s, T.a0 + 0.3 + (tw - 1.5) * i / posts, T.a0 + 1.2 + (tw - 1.5) * i / posts, T.n0 + 0.9, T.n0 + 1.8, py, y2, wall);
  const under = (Q: SbRect) => { const E = sbFace(b, s, Q, 0); sbFlat(E, 0, E.L, -(Q.n1 - Q.n0), 0, y2, shade(wall, 0.8), -1); }, plant = (Q: SbRect, y: number) => { const [a, e] = towerSpan(Q); sbBlock(b, s, Q.a0 + a * 0.18, Q.a1 - a * 0.18, Q.n0 + e * 0.25, Q.n1 - e * 0.15, y, y + 3.4, shade(wall, 0.72)); };
  if (form === 0) {   // a sawtooth of angled bays, each looking up the street
    const z = 1, B = { ...T, n0: T.n0 + z }, k = sbRound(tw / 3.7, 4, 10); under(B); const tile = sbVar(FACADE.PUNCHED, 3);
    mtTier(b, s, B, y2, n, fh, wall, b.mat, (E) => { if (E.which) { sbSkin(E, y2, top + 1.4, wall, "concrete"); if (E.which === 3) sbTiled(E, 0, E.L, 0.02, y2, fh, n, tile, wall, k, cell); else sbStrip(E, E.L * 0.4, E.L * 0.6, 0.02, y2, fh, n, sbVar(FACADE.OFFICE, 0), 10, 118, wall, cell); } });
    for (let i = 0; i < k; i++) { const p = tw * i / k, q = tw * (i + 1) / k, [t0, t1] = flip ? [p, q] : [q, p]; sbWall(F, t0, -z, t1, 0, 0, 1, y2, top, wall, sbVar(FACADE.OFFICE, Mi(10, 4)), cell + i, 1, 0, n); sbWall(F, t1, 0, t1, -z, t1 - t0, 0, y2, top + 1.4, shade(wall, 1.08)); sbWall(F, t0, -z, t1, 0, 0, 1, top, top + 1.4, wall); sbTri(F, [t0, -z, top + 1.38], [t1, 0, top + 1.38], [t1, -z, top + 1.38], [0, 0, 1], b.roof); sbTri(F, [t0, -z, y2], [t1, 0, y2], [t1, -z, y2], [0, 0, -1], shade(wall, 0.8)); }
    sbRoof(b, s, B, top + 1.38, 0, wall); plant(B, top + 1.38);
  } else if (form === 1) {   // ribbons round curved corners
    const r = Math.min(3, td * 0.3), P: [number, number][] = []; for (const [ct, co, a] of [[tw - r, -r, 0], [tw - r, r - td, 1], [r, r - td, 2], [r, -r, 3]]) for (let i = 0; i < 4; i++) { const e = Math.PI / 2 * (1 - a - i / 3); P.push([ct + Math.cos(e) * r, co + Math.sin(e) * r]); }
    sbBody(b, s, sbIn(T, 0, r, 0), y2, top, SB_DARK, [0, 1, 2, 3], 0.1); sbBody(b, s, sbIn(T, r, 0, r), y2, top, SB_DARK, [0, 1, 2, 3], 0.1); mtWalls(F, P, y2, top, wall, sbVar(FACADE.RIBBON, Mi(10, 4)), 5, n, cell); mtWalls(F, P, top, top + 2.2, wall); mtCap(F, P, top + 2.2, b.roof); { const m = P.length; for (let i = 1; i < m - 1; i++) sbTri(F, [P[0][0], P[0][1], y2], [P[i][0], P[i][1], y2], [P[i + 1][0], P[i + 1][1], y2], [0, 0, -1], shade(wall, 0.8)); } plant(T, top + 2.2);
  } else if (form === 2) {   // two slabs passing each other
    const c = tw * (0.5 + (M(11) - 0.5) * 0.14), k = Math.round(n * (0.62 + 0.16 * M(12))), H: SbRect = flip ? { ...T, a1: T.a0 + c, n1: T.n1 - 1.6 } : { ...T, a0: T.a0 + c, n1: T.n1 - 1.6 }, W: SbRect = flip ? { ...T, a0: T.a0 + c, n0: T.n0 + 2.4 } : { ...T, a1: T.a0 + c, n0: T.n0 + 2.4 };
    { const E = sbFace(b, s, C, 0); sbFlat(E, 0, E.L, -(C.n1 - C.n0), 0, y2 - 0.01, shade(wall, 0.7)); }   // (the dark storey runs out past both slabs)
    for (const [Q, m, e] of [[H, n, 0], [W, k, 1]] as const) { under(Q); const y = mtTier(b, s, Q, y2, m, fh, wall, b.mat, (E) => { const j = sbRound(E.L / (e ? 5 : 2.5), 1); sbTiled(E, 0, E.L, 0, y2, fh, m, e ? sbVar(FACADE.RIBBON, 1) : sbVar(FACADE.BRUTALIST, 2 * Mi(10, 2)), e ? shade(wall, 0.78) : wall, j, cell + E.which * 5); if (E.which === 0 || (E.which < 3 && !e)) for (const t of [0.015, E.L - 0.9]) sbBar(E, t, t + 0.885, y2, y2 + m * fh + 1.5, 0.3, wall, 0, e ? "feb" : "fe"); sbQ(E, 0, E.L, 0.02, y2 + m * fh, y2 + m * fh + 1.5, wall); }); sbRoof(b, s, Q, y + 1.48, 0, wall); plant(Q, y + 1.48); }
  } else {   // broad piers with the windows sunk between them, under a deep blank band
    under(T); mtTier(b, s, T, y2, n, fh, wall, b.mat, (E) => { const k = sbRound(E.L / 4.4, 2); sbTiled(E, 0, E.L, 0, y2, fh, n, sbVar(FACADE.OFFICE, [0, 3][Mi(10, 2)]), shade(wall, 0.62), k, cell + E.which * 5); if (E.which !== 3) mtPiers(E, k, E.which ? 2 : 1, 1.25, 1.5, y2, top, 0, 0.6, wall, "fe"); sbBar(E, 0, E.L, top, top + 4.4, E.which === 3 ? 0.05 : 0.7, wall, -0.3, "ftueb"); sbBar(E, 0, E.L, y2 - 0.02, y2 + 0.8, E.which === 3 ? 0.05 : 0.7, wall, 0, "ftue"); });
    sbRoof(b, s, T, top + 3.4, 0, wall); plant(T, top + 3.4);
  }
};

// ---- 2004 to 2023: the pencil towers -----------------------------------------------------------------
// A very slender shaft over a small base as tall as the street wall, with open storeys for the wind to blow through. Its model
// picks a white square grid, terracotta fins that feather away in steps, floors of glass between white slabs with planted
// terraces at the top, or a dark glass shaft with an open frame for a crown.
const mtPencil: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 5, y1 = SB_G + gh, pf = Math.min(3 + Mi(1, 4), b.floors - 14), n = b.floors - 1 - pf, yb = y1 + pf * 3.6, fh = sbStorey(3.7, yb, n + 2, MT_MAX - 3), cell = Math.floor(rnd() * 40), kind = Mi(2, 4), old = M(3) < 0.5;
  const white = lerpColor(b.wall, 0xe6e4dc, 0.72), terra = lerpColor(b.wall, 0xb98a5e, 0.6), dark = MT_BRONZE, main = [white, terra, white, dark][kind], base = old ? b.wall : main, trim = kind === 3 ? 0xa38a5c : main;
  sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.41);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: 4, pitch: 4, pier: 0.6, rec: 0.35, c: shade(base, 0.8), entry: "glass", hw: 1.4, sign: b.shop > 0, mat: "stone", fill: (i) => (b.shop && i % 2 === 0 ? "shop" : "tall") }); }
  sbRoof(b, s, R, mtTier(b, s, R, y1, pf, 3.6, base, b.mat, (F, y0) => { const k = sbRound(F.L / 2.7, 2); if (F.which === 3) { sbTiled(F, 0, F.L, 0, y0, 3.6, pf, FACADE.PUNCHED, base, k, cell); return; } sbTiled(F, 0, F.L, 0, y0, 3.6, pf, sbVar(FACADE.OFFICE, old ? 0 : 2), shade(base, 0.7), k, cell); mtPiers(F, k, 1, old ? 0.8 : 0.3, 0.9, y0, y0 + pf * 3.6 - 0.5, 0, 0.22, base, "fe"); sbBar(F, 0, F.L, y0 + pf * 3.6 - 0.5, y0 + pf * 3.6 + 0.9, 0.3, trim, -0.25); }), 0, base);
  const pw = Math.min(w - 2.3, 10.5), pd = Math.min(d - 2.6, 12), slack = w - pw - 2.3, a0 = R.a0 + (b.flank[1] === "street" ? slack + 1.15 : b.flank[0] === "street" ? 1.15 : 1.15 + slack * [0.5, 0, 1][Mi(4, 3)]), T: SbRect = { a0, a1: a0 + pw, n0: R.n0 + 1.4 + M(5) * 0.6, n1: R.n0 + 2 + pd };
  // The shaft in lengths between its open storeys, each a storey and a half of posts round a dark core.
  const gaps = kind === 1 ? 0 : kind === 2 ? 1 : n > 20 ? 3 : 2, len = Math.floor((n - gaps) / (gaps + 1)); let y = yb, left = n, P = T;
  const open = (Q: SbRect, h: number, c: number) => { const C = sbIn(Q, 1.5, 1.5); sbBody(b, s, C, y, y + h, SB_DARK, [], 0); for (const e of [0, 1]) for (const f of [0, 1]) sbBlock(b, s, e ? Q.a1 - 0.62 : Q.a0 + 0.02, e ? Q.a1 - 0.02 : Q.a0 + 0.62, f ? Q.n1 - 0.62 : Q.n0 + 0.02, f ? Q.n1 - 0.02 : Q.n0 + 0.62, y, y + h, c); const F = sbFace(b, s, Q, 0); sbFlat(F, 0, F.L, -(Q.n1 - Q.n0), 0, y, shade(c, 0.7)); y += h; sbFlat(F, 0, F.L, -(Q.n1 - Q.n0), 0, y, shade(c, 0.6), -1); };
  const run = (Q: SbRect, m: number, skin: MtSkin, c = main) => { y = mtTier(b, s, Q, y, m, fh, c, b.mat, skin); left -= m; };
  if (kind === 0 || kind === 3) {
    const k = kind ? 2 : pw > 8 ? 3 : 2, skin: MtSkin = (F, y0, m) => {
      const j = kind ? sbRound(F.L / 1.6, 3) : F.which % 3 ? sbRound(F.L / (pw / k), 2) : k; sbTiled(F, 0, F.L, 0, y0, fh, m, kind ? sbVar(FACADE.CURTAIN, 2) : FACADE.CURTAIN, 0xffffff, j, cell + F.which * 5); const yt = y0 + m * fh;
      if (kind === 0) { mtPiers(F, j, 1, 0.75, 0.7, y0, yt, 0, 0.3, white, "fe"); for (let f = 0; f <= m; f++) sbBar(F, 0.02, F.L - 0.02, Math.max(y0, y0 + f * fh - 0.42), Math.min(yt, y0 + f * fh + 0.42), 0.28, white, 0, "f"); }
      else { mtPiers(F, j, F.which ? 2 : 1, 0.14, 0.5, y0, yt, 0, 0.22, trim, "fe"); sbQ(F, 0, F.L, 0.03, yt - 0.5, yt, trim); }
    };
    for (let i = 0; i <= gaps; i++) { run(T, i === gaps ? left : len, skin); if (i < gaps) { left--; open(T, fh, main); } }
    if (kind === 0) { sbRoof(b, s, T, y, 0, white); } else { sbRoof(b, s, T, y, 0, dark); open(sbIn(T, 0.3, 0.3), fh * 1.9, trim); for (const E of mtFaces(b, s, T)) { sbBar(E, 0, E.L, y - 0.5, y + 0.25, 0.06, trim, -0.5, "ftu"); for (let i = 1; i < 4; i++) sbQ(E, E.L * i / 4 - 0.12, E.L * i / 4 + 0.12, 0, y - fh * 1.9, y - 0.5, trim); } }
  } else if (kind === 1) {   // fins, feathering back from the front in steps
    const m = 5, first = Math.round(n * (0.42 + 0.12 * M(6))), back = M(7) < 0.5; for (let i = 0; i <= m; i++) { const k = i === m ? left : i ? Math.max(1, Math.round((n - first) / (m + 1))) : first, e = i * (pd - 3) / (m + 1); if (k < 1) break; P = back ? { ...T, n1: T.n1 - e } : { ...T, n0: T.n0 + e };
      run(P, k, (F, y0, q) => { const j = sbRound(F.L / 1.25, 2); if (F.which === 1 || F.which === 2) { sbSkin(F, y0, y0 + q * fh, white, "stone"); if (F.L > 3) sbStrip(F, F.L * 0.42, F.L * 0.42 + 1.4, 0.02, y0, fh, q, FACADE.PUNCHED, 34, 94, white, cell); return; } sbTiled(F, 0, F.L, 0, y0, fh, q, sbVar(FACADE.DECO, 0), dark, j, cell); if (F.which === 0) mtPiers(F, j, 1, 0.42, 0.55, y0, y0 + q * fh, 1.2, 0.4, terra, "fet"); }); sbRoof(b, s, P, y, 0, b.roof); }
    for (const E of mtFaces(b, s, sbIn(P, 0.2, 0.2))) sbQ(E, 0, E.L, 0, y, y + 4.2, E.which % 3 ? white : dark);
  } else {   // glass between white slabs, and terraces
    const skin: MtSkin = (F, y0, m) => { sbTiled(F, 0, F.L, 0, y0, fh, m, sbVar(FACADE.CURTAIN, 3), 0xffffff, sbRound(F.L / 2.4, 2), cell + F.which * 5); if (F.which !== 3) for (let f = 0; f <= m; f++) sbBar(F, 0, F.L, y0 + f * fh - 0.16, y0 + f * fh + 0.24, F.which ? 0.35 : f % 4 < 2 ? 0.8 : 0.4, white, 0, F.which ? "f" : "ftu"); };
    run(T, len, skin); left--; open(T, fh, white); const low = Math.max(3, Math.round(left * 0.42)); run(T, low, skin); const steps = 3;
    for (let i = 1; i <= steps; i++) { const Q = { ...P, n0: P.n0 + 1.7, ...(i % 2 === Mi(8, 2) ? { a0: P.a0 + 1.1 } : { a1: P.a1 - 1.1 }) }; sbRoof(b, s, P, y, 0, 0xa9a294); sbBlock(b, s, P.a0 + 0.35, P.a1 - 0.35, P.n0 + 0.35, P.n0 + 1.05, y, y + 1.1, MT_LEAF); if (i < 3) mtTree(b, s, sbFace(b, s, P, 0), i % 2 ? 1.2 : P.a1 - P.a0 - 1.2, -0.9, y, 3); P = Q; run(P, i === steps ? left : Math.max(1, Math.round(left / (steps + 1 - i))), skin); }
    sbRoof(b, s, P, y, 0.9, white); sbBlock(b, s, P.a0 + 1, P.a1 - 1.5, P.n0 + 2, P.n1 - 1, y, y + 2.6, white);
  }
};

// ---- 2000 to 2023: glass with gardens ----------------------------------------------------------------
// Glass volumes over a finned podium as tall as the street wall, with planted terraces. Its model picks a tower that winds up
// in planted steps, one folded into tall facets, two volumes turned against each other, or a gap for a garden half way up.
const mtGreenGlass: SbDraw = (b, _g, s, rnd) => {
  const { M, Mi } = sbModel(b), R = sbLot(b), w = R.a1 - R.a0, d = b.d, fr = sbFronts(b), gh = 5.2, y1 = SB_G + gh, pf = Math.min(2 + Mi(1, 4), b.floors - 8), n = b.floors - 1 - pf, yb = y1 + pf * 3.8, fh = sbStorey(3.7, yb, n + 2, MT_MAX - 3), cell = Math.floor(rnd() * 40), kind = Mi(2, 4), flip = M(3) < 0.5;
  const pale = lerpColor(b.wall, 0xe4e6e2, 0.6), warm = lerpColor(b.accent, 0xa8794e, 0.75), fin = [pale, warm, 0x3d454b][Mi(4, 3)], glass = [sbVar(FACADE.CURTAIN, 1), sbVar(FACADE.CURTAIN, 3), FACADE.CURTAIN][Mi(5, 3)], tint = 0xffffff, pod = M(6) < 0.4 ? warm : M(6) < 0.7 ? pale : shade(b.wall, 0.85), pave = 0xa9a294;
  sbGround(b, s, R, SB_G, y1, pod, fr, 0.56);
  for (const q of fr) { const F = sbFace(b, s, R, q); sbBase(b, F, { y1, head: 4.5, pitch: 5.4, pier: 0.4, rec: 0.5, c: pod, entry: "glass", hw: 1.7, sign: b.shop > 0, mat: "metal", fill: (i) => (b.shop && i % 2 === 0 ? "shop" : "tall") }); }
  const ribs = Mi(7, 3);
  mtTier(b, s, R, y1, pf, 3.8, pod, b.mat, (F, y0) => { const k = sbRound(F.L / 2.6, 2); sbTiled(F, 0, F.L, 0, y0, 3.8, pf, F.which === 3 ? sbVar(FACADE.RIBBON, 0) : glass, F.which === 3 ? pod : tint, k, cell); if (F.which === 3) return; if (ribs < 2) mtPiers(F, ribs ? k : Math.min(22, k * 2), 1, ribs ? 0.5 : 0.16, 0.4, y0, yb, 0, 0.42, pod, "fe"); else for (let f = 0; f < pf; f++) sbBar(F, 0, F.L, y0 + f * 3.8 - 0.3, y0 + f * 3.8 + 0.8, 0.3, pod); sbBar(F, 0, F.L, yb - 0.4, yb + 0.7, 0.44, pod, -0.25, "fetub"); });
  sbRoof(b, s, R, yb, 0, pave);
  // A hedge along the front of a terrace, and trees behind it.
  const garden = (Q: SbRect, y: number, t0: number, t1: number, k: number, deep = 0.8) => { if (t1 - t0 < 1.2) return; sbBlock(b, s, Q.a0 + t0, Q.a0 + t1, Q.n0 + 0.45, Q.n0 + 0.45 + deep, y, y + 1.15, MT_LEAF); const F = sbFace(b, s, Q, 0); for (let i = 0; i < k; i++) mtTree(b, s, F, t0 + (t1 - t0) * (i + 0.5) / k, -1.1 - deep * 0.5, y, 3.2, i % 2 ? 0x5a8a48 : MT_LEAF); };
  const T = mtIn(b, R, 2.4 + M(8) * 0.8, 0.8, Math.max(1.3, w * 0.05)), [tw, td] = towerSpan(T), F = sbFace(b, s, T, 0), top = yb + n * fh; garden(R, yb, 0.6, w - 0.6, sbRound(w / 9, 1, 4));
  const skin: MtSkin = (E, y0, m) => { const k = sbRound(E.L / 3, 2), y = y0 + m * fh; sbTiled(E, 0, E.L, 0, y0, fh, m, glass, tint, k, cell + E.which * 7); if (E.which !== 3) mtPiers(E, k, Math.max(1, Math.ceil(k / (E.which ? 3 : 6))), 0.13, 0.16, y0, y, 1, 0.3, fin, "fet"); sbQ(E, 0, E.L, 0.03, y - 0.25, y + 1, fin); sbWall(E, 0, 0.01, E.L, 0.01, 0, -1, y, y + 1, shade(fin, 0.8)); };
  if (kind === 0) {   // winding up: each length steps in from the front and from one side, and then the other
    const m = n > 14 ? 5 : 4; let P = T, y = yb; for (let i = 0; i < m; i++) { const k = Math.round(n * (i + 1) / m) - Math.round(n * i / m); y = mtTier(b, s, P, y, k, fh, b.wall, b.mat, skin); sbRoof(b, s, P, y, 0, pave); if (i === m - 1) break; const x = Math.min(3, tw * 0.13), f = Math.min(1.7, (td - 7) / m), left = i % 2 === +flip, Q = { ...P, n0: P.n0 + f, ...(left ? { a0: P.a0 + x } : { a1: P.a1 - x }) }, pw = P.a1 - P.a0; garden(P, y, 0.4, pw - 0.4, 0, Math.max(0.4, f - 0.9)); const E = sbFace(b, s, P, 0); mtTree(b, s, E, left ? x / 2 : pw - x / 2, -1.6, y, 3.6); mtTree(b, s, E, left ? x / 2 : pw - x / 2, -td * 0.45, y, 3.2, 0x5a8a48); P = Q; }
    const [a, e] = towerSpan(P); sbBlock(b, s, P.a0 + a * 0.2, P.a1 - a * 0.2, P.n0 + e * 0.3, P.n1 - 0.6, y, y + 3, fin);
  } else if (kind === 1) {   // folded: the corners cut back more and more as they rise
    const c = Math.min(tw * 0.36, td * 0.42) * (0.8 + 0.2 * M(9)), e = [c * (flip ? 1 : 0.35), c * (flip ? 0.35 : 1)], h = top + 1.6, half = c * 0.3, K = sbIn(T, Math.max(...e) * 0.52, Math.max(...e) * 0.5, 0.6); sbBody(b, s, K, yb, top - 0.5, SB_DARK, [0, 1, 2, 3], 0.1);
    const q = (p: SbP3, p2: SbP3, r: SbP3, v: SbP3, hint: SbP3, col: number, u: number) => mtFacet(F, p, p2, r, v, hint, col, glass, u, n), bay = (l: number) => sbRound(l / 3, 1);
    q([0, 0, yb], [tw, 0, yb], [tw - e[1], 0, h], [e[0], 0, h], [0, 1, 0], tint, bay(tw)); q([0, -td, yb], [0, 0, yb], [0, -e[0], h], [0, -td + half, h], [-1, 0, 0], tint, bay(td)); q([tw, 0, yb], [tw, -td, yb], [tw, -td + half, h], [tw, -e[1], h], [1, 0, 0], tint, bay(td)); q([tw, -td, yb], [0, -td, yb], [half, -td, h], [tw - half, -td, h], [0, -1, 0], tint, bay(tw));
    // (Each fold is a tall triangle of paler glass, its point at the podium.)
    for (const [t, o, x, z, k, g] of [[0, 0, 1, -1, e[0], 1], [tw, 0, -1, -1, e[1], 1], [0, -td, 1, 1, half, 0], [tw, -td, -1, 1, half, 0]] as const) { sbTri(F, [t, o, yb], [t + x * k, o, h], [t, o + z * k, h], [-x, -z, 0], g ? 0x7f9db4 : 0x56707f); if (g) for (let i = 2; i < 8; i++) { const f = i / 8, y = yb + (h - yb) * f; mtFacet(F, [t + x * k * f - x * 0.02, o - z * 0.02, y], [t - x * 0.02, o + z * k * f - z * 0.02, y], [t - x * 0.02, o + z * k * f - z * 0.02, y + 0.35], [t + x * k * f - x * 0.02, o - z * 0.02, y + 0.35], [-x, -z, 0], 0x4a6275); } }
    const Z: MtPlan = [[e[0], 0], [tw - e[1], 0], [tw, -e[1]], [tw, -td + half], [tw - half, -td], [half, -td], [0, -td + half], [0, -e[0]]]; mtCap(F, Z, top + 0.4, b.roof); mtWalls(F, Z, top + 0.4, h, shade(tint, 0.35), -1, 3, 1, 0, -1); sbBlock(b, s, K.a0 + 1, K.a1 - 1, K.n0 + 1, K.n1 - 1, top + 0.4, top + 3.6, fin);
  } else if (kind === 2) {   // two volumes, their fronts turned against each other, with a garden between
    const k = Math.round(n * (0.4 + 0.14 * M(9))), z = Math.min(3.2, td * 0.26), A: MtPlan = [[0, flip ? -z : 0], [tw, flip ? 0 : -z], [tw, -td], [0, -td]], B: MtPlan = [[0, flip ? 0 : -z], [tw, flip ? -z : 0], [tw, -td], [0, -td]], ym = yb + k * fh, yu = ym + fh * 0.9, K = sbIn(T, z + 0.4, 0.4); sbBody(b, s, K, yb, top, SB_DARK, [0, 1, 2, 3], 0.1);
    const vol = (P: MtPlan, y0: number, y2: number, m: number) => { mtWalls(F, P, y0, y2, tint, glass, 3, m, cell); const [[t0, o0], [t1, o1]] = P, j = sbRound(tw / 3, 3, 12); for (let i = 0; i <= j; i++) { const f = i / j, t = t0 + (t1 - t0) * f, o = o0 + (o1 - o0) * f, x = Math.max(0.12, Math.min(tw - 0.12, t)); for (const e of [-1, 1]) sbWall(F, x + e * 0.06, o, x + e * 0.06, o + 0.45, e, 0, y0, y2, fin); sbQ(F, x - 0.06, x + 0.06, o + 0.45, y0, y2, fin); } mtWalls(F, P.map(([t, o]) => [t + Math.sign(t - tw / 2) * 0.03, o + (o > -td / 2 ? 0.03 : -0.03)] as const), y2 - 0.3, y2 + 0.9, fin); mtWalls(F, P, y2, y2 + 0.9, shade(fin, 0.8), -1, 3, 1, 0, -1); };
    vol(A, yb, ym, k); mtCap(F, A, ym, pave); vol(B, yu, top, n - k - 1); { const P = B; for (let i = 1; i < 3; i++) sbTri(F, [P[0][0], P[0][1], yu], [P[i][0], P[i][1], yu], [P[i + 1][0], P[i + 1][1], yu], [0, 0, -1], shade(fin, 0.8)); } mtCap(F, B, top, b.roof);
    for (const f of [0.2, 0.5, 0.8]) mtTree(b, s, F, tw * f, -z - 0.1, ym, 2.8); sbBlock(b, s, T.a0 + tw * 0.25, T.a1 - tw * 0.3, T.n0 + z + 1.5, T.n1 - 1.5, top, top + 3.2, fin);
  } else {   // a garden half way up, and another skin over it
    const k = Math.round(n * (0.36 + 0.24 * M(9))), g2 = 2, Q = mtIn(b, T, flip ? 0 : 1.6, 0, 0), y2 = mtTier(b, s, T, yb, k, fh, b.wall, b.mat, skin), yu = y2 + g2 * fh, m = n - k - g2, C = sbIn(T, 3, 3, 1.5); sbRoof(b, s, T, y2, 0, pave); sbBody(b, s, C, y2, yu, SB_DARK, [0, 1, 2, 3], 0.06); for (const E of mtFaces(b, s, C)) sbTiled(E, 0, E.L, 0, y2, fh, g2, glass, tint, sbRound(E.L / 3, 1), cell);
    const j = sbRound(tw / 5, 2, 5); for (let i = 0; i <= j; i++) sbBlock(b, s, T.a0 + 0.3 + (tw - 1) * i / j, T.a0 + 0.7 + (tw - 1) * i / j, Q.n0 + 0.4, Q.n0 + 0.8, y2, yu, fin); for (let i = 0; i < j; i++) mtTree(b, s, F, 0.5 + (tw - 1) * (i + 0.5) / j, -1.9, y2, 4.6, i % 2 ? 0x5a8a48 : MT_LEAF); { const E = sbFace(b, s, Q, 0); sbFlat(E, 0, E.L, -(Q.n1 - Q.n0), 0, yu, shade(fin, 0.85), -1); }
    const t2 = mtTier(b, s, Q, yu, m, fh, b.wall, b.mat, (E, y0) => { sbTiled(E, 0, E.L, 0, y0, fh, m, sbVar(FACADE.RIBBON, 1), fin, sbRound(E.L / 5, 1), cell); if (E.which !== 3) for (let f = 0; f <= m; f += 2) sbBar(E, 0, E.L, y0 + f * fh - 0.1, y0 + f * fh + 0.3, 0.45, fin, 0, "ftu"); sbQ(E, 0, E.L, 0.02, y0 + m * fh, y0 + m * fh + 1, fin); }); sbRoof(b, s, Q, t2 + 0.98, 0, fin); garden(Q, t2 + 0.98, 0.5, Q.a1 - Q.a0 - 0.5, 2);
  }
};
const MT_OLD = [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 2 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 1 }];
const MT_NEW = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 1 }];
export const METROTOWER_TYPES: Record<string, BuildingType> = {
  ziggurat: { draw: mtZiggurat, years: [1917, 1940], width: [14, 42], depth: [13, 21], floors: [12, 28], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true, entries: MT_OLD, done: ["awning"] },
  decotower: { draw: mtDecoTower, years: [1925, 1941], width: [14, 32], depth: [13, 21], floors: [16, 32], mats: ["stone", "brick", "tile"], shop: "may", corner: "may", mid: true, entries: [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 4, 1, 1.2], w: 1 }, { e: [ENTRY.flush, 5], w: 1 }], done: ["awning"] },
  gothicoffice: { draw: mtGothicOffice, years: [1905, 1931], width: [9, 24], depth: [13, 21], floors: [9, 24], mats: ["tile", "stone", "brick"], shop: "may", corner: "may", mid: true, entries: [...MT_OLD, { e: [ENTRY.stoop, 5, 2, 0.35], w: 1, y: [1905, 1916] }], done: ["awning"] },
  leverslab: { draw: mtLeverSlab, years: [1950, 1968], width: [18, 42], depth: [13, 21], floors: [10, 24], mats: ["metal", "glass", "concrete"], shop: "may", corner: "may", mid: true, entries: MT_NEW, done: [] },
  plazaslab: { draw: mtPlazaSlab, years: [1961, 1978], width: [22, 42], depth: [13, 21], floors: [14, 30], mats: ["metal", "stone", "concrete"], shop: "never", corner: "may", mid: true, entries: MT_NEW, done: [] },
  sliptower: { draw: mtSlipTower, years: [1978, 1994], width: [16, 42], depth: [13, 21], floors: [14, 30], mats: ["stone", "tile", "metal"], shop: "may", corner: "may", mid: true, entries: MT_NEW, done: [] },
  theatretower: { draw: mtTheatreTower, years: [1969, 1990], width: [24, 42], depth: [13, 21], floors: [14, 28], mats: ["concrete", "stone", "brick"], shop: "never", corner: "may", mid: true, entries: MT_NEW, done: [] },
  pencil: { draw: mtPencil, years: [2004, 2023], width: [9, 18], depth: [13, 21], floors: [18, 32], mats: ["stone", "metal", "tile"], shop: "may", corner: "may", mid: true, entries: MT_NEW, done: ["awning"] },
  greenglass: { draw: mtGreenGlass, years: [2000, 2023], width: [18, 42], depth: [13, 21], floors: [12, 28], mats: ["glass", "metal"], shop: "may", corner: "may", mid: true, entries: MT_NEW, done: ["awning"] },
};
